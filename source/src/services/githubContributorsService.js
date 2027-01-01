/**
 * GitHub 组织全仓库代码贡献者聚合与本地低开销缓存服务
 *
 * 策略：
 * - 聚合 OpenFlux-Hub 组织下全部公开非 fork 仓库（主仓 + 扩展市场 + 各驱动/功能插件仓）
 * - 仅在用户主动打开「设置 -> 关于驱动」页时按需请求，启动软件与常规设备页 0 网络请求
 * - 组织仓库列表携带 ETag / If-None-Match 轻量校验（无变更返回 304，仅耗 1 次请求零正文）
 * - 会话缓存 12 小时，分批并发限制（最多 4 并发），遇到 403/429 限流立即熔断并优雅回退至缓存或空态
 */

const CACHE_KEY = 'openflux_github_org_contributors_cache_v2';
export const CONTRIBUTORS_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 小时
export const CONTRIBUTORS_MANUAL_COOLDOWN_MS = 60 * 1000; // 60 秒防连点
const FETCH_TIMEOUT_MS = 5000;
const MAX_ORG_REPOS = 15;
const CONCURRENCY_LIMIT = 4;

export const GITHUB_ORG_NAME = 'OpenFlux-Hub';
export const GITHUB_REPO_SLUG = `${GITHUB_ORG_NAME}/openflux-hub`;
export const CLOUD_CONTRIBUTORS_API_URL = 'https://api.openflux.work/v1/contributors.json';
export const GITHUB_ORG_REPOS_API_URL = `https://api.github.com/orgs/${GITHUB_ORG_NAME}/repos?type=public&sort=pushed&per_page=30`;
export const GITHUB_ORG_PAGE_URL = `https://github.com/${GITHUB_ORG_NAME}`;
export const GITHUB_CONTRIBUTORS_PAGE_URL = `https://github.com/${GITHUB_REPO_SLUG}/graphs/contributors`;
export const GITHUB_PULLS_PAGE_URL = `https://github.com/${GITHUB_REPO_SLUG}/pulls`;

const BOT_LOGIN_RE = /\[bot\]$/i;
const BOT_PREFIX_RE = /^(dependabot|github-actions|renovate)/i;

let lastManualFetchAtMs = 0;
let inFlightFetch = null;
let validatedInCurrentSession = false;

export function resetContributorsSessionValidation() {
  validatedInCurrentSession = false;
  lastManualFetchAtMs = 0;
  inFlightFetch = null;
}

export function getDefaultContributorsState() {
  return {
    schemaVersion: 2,
    org: GITHUB_ORG_NAME,
    scope: 'org',
    repoCount: 0,
    status: 'idle', // 'idle' | 'live' | 'cached' | 'empty' | 'rate_limited' | 'offline'
    updatedAt: null,
    totalCount: 0,
    contributors: [],
  };
}

export function optimizeGithubAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!/^https:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'api.openflux.work' && parsed.pathname.startsWith('/v1/contributors/avatar/')) {
      return parsed.toString();
    }
    if (host === 'avatars.githubusercontent.com') {
      parsed.searchParams.set('s', '80');
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeContributorHtmlUrl(rawUrl, login) {
  const fallback = `https://github.com/${encodeURIComponent(login)}`;
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!/^https:\/\//i.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'github.com') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function normalizeGithubContributors(rawList) {
  if (!Array.isArray(rawList)) return [];
  const normalized = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const login = typeof item.login === 'string' ? item.login.trim() : '';
    if (!login) continue;
    if (item.type === 'Bot' || BOT_LOGIN_RE.test(login) || BOT_PREFIX_RE.test(login)) {
      continue;
    }
    const htmlUrl = sanitizeContributorHtmlUrl(item.html_url || item.htmlUrl, login);
    const avatarUrl = optimizeGithubAvatarUrl(item.avatar_url || item.avatarUrl || '');
    const contributions = Math.max(0, Number.parseInt(item.contributions, 10) || 0);
    normalized.push({
      id: item.id != null ? String(item.id) : login.toLowerCase(),
      login,
      avatarUrl,
      htmlUrl,
      contributions,
    });
  }
  normalized.sort((a, b) => b.contributions - a.contributions || a.login.localeCompare(b.login));
  return normalized;
}

export function normalizeCloudContributorsPayload(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.contributors)) {
    return null;
  }
  const byLogin = new Map();
  for (const item of payload.contributors) {
    if (!item || typeof item !== 'object') continue;
    const login = typeof item.login === 'string' ? item.login.trim() : '';
    if (!login) continue;
    if (item.type === 'Bot' || BOT_LOGIN_RE.test(login) || BOT_PREFIX_RE.test(login)) {
      continue;
    }
    const key = login.toLowerCase();
    const avatarUrl =
      optimizeGithubAvatarUrl(item.avatarUrl || item.avatar_url || '') ||
      optimizeGithubAvatarUrl(item.githubAvatarUrl || '');
    const htmlUrl = sanitizeContributorHtmlUrl(item.htmlUrl || item.html_url, login);
    const contributions = Math.max(0, Number.parseInt(item.contributions, 10) || 0);
    const repos = Array.isArray(item.repos)
      ? item.repos
          .map((r) => (typeof r === 'string' ? r.trim() : ''))
          .filter(Boolean)
      : [];
    const parsedRepoCount = Number.parseInt(item.repoCount, 10);
    const repoCount = Number.isFinite(parsedRepoCount) && parsedRepoCount > 0
      ? Math.max(parsedRepoCount, repos.length)
      : repos.length;
    if (!byLogin.has(key)) {
      byLogin.set(key, {
        id: item.id != null ? String(item.id) : key,
        login,
        avatarUrl,
        htmlUrl,
        contributions,
        repos,
        repoCount,
      });
    } else {
      const existing = byLogin.get(key);
      existing.contributions = Math.max(existing.contributions, contributions);
      if (!existing.avatarUrl && avatarUrl) existing.avatarUrl = avatarUrl;
      if (!existing.htmlUrl && htmlUrl) existing.htmlUrl = htmlUrl;
      for (const r of repos) {
        if (!existing.repos.includes(r)) existing.repos.push(r);
      }
      existing.repoCount = Math.max(existing.repoCount, existing.repos.length, repoCount);
    }
  }
  const merged = Array.from(byLogin.values());
  if (merged.length === 0) return null;
  merged.sort(
    (a, b) =>
      b.contributions - a.contributions ||
      b.repoCount - a.repoCount ||
      a.login.localeCompare(b.login)
  );
  const parsedTotalRepos = Number.parseInt(payload.repoCount, 10);
  return {
    schemaVersion: 2,
    org: typeof payload.org === 'string' && payload.org.trim() ? payload.org.trim() : GITHUB_ORG_NAME,
    scope: typeof payload.scope === 'string' && payload.scope.trim() ? payload.scope.trim() : 'org',
    repoCount: Number.isFinite(parsedTotalRepos) && parsedTotalRepos >= 0 ? parsedTotalRepos : 0,
    status: 'live',
    updatedAt: typeof payload.updatedAt === 'string' && payload.updatedAt.trim() ? payload.updatedAt.trim() : new Date().toISOString(),
    totalCount: merged.length,
    contributors: merged,
  };
}

export function aggregateOrgContributors(repoResults) {
  if (!Array.isArray(repoResults)) return [];
  const byLogin = new Map();

  for (const entry of repoResults) {
    if (!entry || typeof entry !== 'object') continue;
    const repoName = typeof entry.repoName === 'string' ? entry.repoName.trim() : '';
    const list = normalizeGithubContributors(entry.contributors);
    for (const c of list) {
      const key = c.login.toLowerCase();
      if (!byLogin.has(key)) {
        byLogin.set(key, {
          id: c.id,
          login: c.login,
          avatarUrl: c.avatarUrl,
          htmlUrl: c.htmlUrl,
          contributions: c.contributions,
          repos: repoName ? [repoName] : [],
          repoCount: repoName ? 1 : 0,
        });
      } else {
        const existing = byLogin.get(key);
        existing.contributions += c.contributions;
        if (!existing.avatarUrl && c.avatarUrl) existing.avatarUrl = c.avatarUrl;
        if (!existing.htmlUrl && c.htmlUrl) existing.htmlUrl = c.htmlUrl;
        if (repoName && !existing.repos.includes(repoName)) {
          existing.repos.push(repoName);
          existing.repoCount = existing.repos.length;
        }
      }
    }
  }

  const merged = Array.from(byLogin.values());
  merged.sort(
    (a, b) =>
      b.contributions - a.contributions ||
      b.repoCount - a.repoCount ||
      a.login.localeCompare(b.login)
  );
  return merged;
}

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // 忽略无存储权限环境
  }
  return null;
}

export function getCachedContributors() {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
    const contributors = Array.isArray(parsed.data.contributors) ? parsed.data.contributors : [];
    return {
      data: {
        ...getDefaultContributorsState(),
        ...parsed.data,
        contributors,
        totalCount: contributors.length,
      },
      etag: typeof parsed.etag === 'string' ? parsed.etag : null,
      fetchedAt: Number.isFinite(Number(parsed.fetchedAt)) ? Number(parsed.fetchedAt) : 0,
    };
  } catch {
    return null;
  }
}

function saveCachedContributors(entry) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // 忽略配额超限
  }
}

function buildFallbackFromCache(cached, fallbackStatus) {
  if (cached && cached.data && Array.isArray(cached.data.contributors) && cached.data.contributors.length > 0) {
    return {
      ...cached.data,
      status: 'cached',
    };
  }
  return {
    ...getDefaultContributorsState(),
    status: fallbackStatus,
  };
}

async function fetchWithTimeout(fetchImpl, url, headers) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
  try {
    return await fetchImpl(url, {
      method: 'GET',
      headers,
      signal: controller?.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchGithubContributors({
  forceRefresh = false,
  bypassCooldown = false,
  fetchImpl = globalThis.fetch,
  cloudApiUrl = CLOUD_CONTRIBUTORS_API_URL,
} = {}) {
  const now = Date.now();
  const cached = getCachedContributors();

  if (!forceRefresh && cached && validatedInCurrentSession && now - cached.fetchedAt < CONTRIBUTORS_CACHE_TTL_MS) {
    return {
      ...cached.data,
      status: cached.data.contributors.length > 0 ? 'live' : 'empty',
    };
  }

  if (forceRefresh && !bypassCooldown && now - lastManualFetchAtMs < CONTRIBUTORS_MANUAL_COOLDOWN_MS) {
    return cached ? { ...cached.data } : getDefaultContributorsState();
  }

  if (inFlightFetch) {
    return inFlightFetch;
  }

  if (typeof fetchImpl !== 'function') {
    return buildFallbackFromCache(cached, 'offline');
  }

  if (forceRefresh) {
    lastManualFetchAtMs = now;
  }

  const baseHeaders = {
    Accept: 'application/vnd.github+json',
  };
  const orgHeaders = cached?.etag && !forceRefresh
    ? { ...baseHeaders, 'If-None-Match': cached.etag }
    : baseHeaders;

  inFlightFetch = (async () => {
    try {
      // 1. 首选 Cloudflare Workers 全组织聚合接口（单次请求、6 小时 KV 缓存，国内直连不撞限流）
      if (typeof cloudApiUrl === 'string' && cloudApiUrl.trim()) {
        try {
          const cloudResponse = await fetchWithTimeout(fetchImpl, cloudApiUrl.trim(), {
            Accept: 'application/json',
          });
          if (cloudResponse && cloudResponse.ok) {
            const cloudPayload = await cloudResponse.json();
            const normalizedCloud = normalizeCloudContributorsPayload(cloudPayload);
            if (normalizedCloud && normalizedCloud.contributors.length > 0) {
              validatedInCurrentSession = true;
              saveCachedContributors({
                data: normalizedCloud,
                etag: cached?.etag || null,
                fetchedAt: Date.now(),
              });
              return normalizedCloud;
            }
          }
        } catch {
          // 首选聚合接口失败或超时时静默回退 GitHub API
        }
      }

      // 2. 回退至 GitHub 官方组织 API 逐仓聚合（支持 ETag 304 与限流熔断）
      const orgResponse = await fetchWithTimeout(fetchImpl, GITHUB_ORG_REPOS_API_URL, orgHeaders);

      if (orgResponse.status === 304 && cached?.data) {
        validatedInCurrentSession = true;
        const nextData = {
          ...cached.data,
          status: cached.data.contributors.length > 0 ? 'live' : 'empty',
        };
        saveCachedContributors({
          data: nextData,
          etag: cached.etag,
          fetchedAt: Date.now(),
        });
        return nextData;
      }

      if (orgResponse.status === 403 || orgResponse.status === 429) {
        return buildFallbackFromCache(cached, 'rate_limited');
      }

      if (!orgResponse.ok) {
        return buildFallbackFromCache(cached, 'offline');
      }

      const orgReposPayload = await orgResponse.json();
      const orgReposEtag =
        typeof orgResponse.headers?.get === 'function' ? orgResponse.headers.get('etag') : null;

      const activeRepos = Array.isArray(orgReposPayload)
        ? orgReposPayload
            .filter((r) => r && typeof r === 'object' && !r.fork && (r.size == null || r.size > 0) && typeof r.name === 'string' && r.name.trim())
            .slice(0, MAX_ORG_REPOS)
        : [];

      if (activeRepos.length === 0) {
        const emptyData = {
          ...getDefaultContributorsState(),
          status: 'empty',
          repoCount: 0,
          updatedAt: new Date().toISOString(),
        };
        validatedInCurrentSession = true;
        saveCachedContributors({
          data: emptyData,
          etag: orgReposEtag || null,
          fetchedAt: Date.now(),
        });
        return emptyData;
      }

      const repoResults = [];
      let hitRateLimit = false;

      for (let i = 0; i < activeRepos.length; i += CONCURRENCY_LIMIT) {
        if (hitRateLimit) break;
        const batch = activeRepos.slice(i, i + CONCURRENCY_LIMIT);
        const batchResults = await Promise.all(
          batch.map(async (repo) => {
            const repoName = repo.name.trim();
            const repoUrl = `https://api.github.com/repos/${GITHUB_ORG_NAME}/${encodeURIComponent(repoName)}/contributors?per_page=30`;
            try {
              const res = await fetchWithTimeout(fetchImpl, repoUrl, baseHeaders);
              if (res.status === 403 || res.status === 429) {
                hitRateLimit = true;
                return { repoName, contributors: [] };
              }
              if (res.status === 204 || res.status === 404 || !res.ok) {
                return { repoName, contributors: [] };
              }
              const list = await res.json();
              return { repoName, contributors: Array.isArray(list) ? list : [] };
            } catch {
              return { repoName, contributors: [] };
            }
          })
        );
        repoResults.push(...batchResults);
      }

      const merged = aggregateOrgContributors(repoResults);
      if (hitRateLimit && merged.length === 0) {
        return buildFallbackFromCache(cached, 'rate_limited');
      }

      const nextData = {
        schemaVersion: 2,
        org: GITHUB_ORG_NAME,
        scope: 'org',
        repoCount: activeRepos.length,
        status: hitRateLimit
          ? 'cached'
          : merged.length > 0
            ? 'live'
            : 'empty',
        updatedAt: new Date().toISOString(),
        totalCount: merged.length,
        contributors: merged,
      };

      if (!hitRateLimit) {
        validatedInCurrentSession = true;
        saveCachedContributors({
          data: nextData,
          etag: orgReposEtag || null,
          fetchedAt: Date.now(),
        });
      } else if (cached?.data?.contributors?.length > 0) {
        return {
          ...cached.data,
          status: 'cached',
        };
      }

      return nextData;
    } catch {
      return buildFallbackFromCache(cached, 'offline');
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}
