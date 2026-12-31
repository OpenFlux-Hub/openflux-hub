/**
 * 爱发电 (Afdian) 赞助者名录客户端拉取与本地低开销缓存服务
 *
 * 省流降载策略（适配 https://api.openflux.work Cloudflare Workers + KV Serverless API）：
 * - 仅在用户主动打开「设置 -> 关于」页时触发检查，启动软件/主页/键鼠页 0 请求
 * - 默认策略：每次启动软件后首次进入「设置 -> 关于」做 1 次 ETag 轻量校验（无变更返回 304 零字节正文）
 * - 同一运行会话内缓存 3 小时（缓存期内切换页面 0 网络请求）
 * - 客户端绝不内置/请求任何 AFDIAN_TOKEN 私有凭据
 */

const CACHE_KEY = 'openflux_afdian_sponsors_cache_v1';
const CUSTOM_ENDPOINT_KEY = 'openflux_afdian_sponsors_endpoint_v1';
export const SPONSOR_CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 小时
export const SPONSOR_MANUAL_COOLDOWN_MS = 30 * 1000; // 30 秒防连点
const FETCH_TIMEOUT_MS = 5000;

export const DEFAULT_CLOUD_SPONSOR_URL = 'https://api.openflux.work/api/sponsors';

export const DEFAULT_SPONSOR_FEED_URLS = Object.freeze([
  DEFAULT_CLOUD_SPONSOR_URL,
  'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/software/sponsors.json',
  'https://raw.githubusercontent.com/onekuta/AstraFlux-Hub/main/software/sponsors.json',
  'https://gitee.com/Kutaze/astra-flux-hub/raw/main/software/sponsors.json',
]);

let lastManualFetchAtMs = 0;
let inFlightFetch = null;
let validatedInCurrentSession = false;

export function resetSponsorSessionValidation() {
  validatedInCurrentSession = false;
  lastManualFetchAtMs = 0;
  inFlightFetch = null;
}

export function getActiveSponsorEndpoint() {
  return getCustomSponsorEndpoint() || DEFAULT_CLOUD_SPONSOR_URL;
}

export function deriveWebhookUrlFromSponsorEndpoint(endpointUrl = '') {
  const clean = String(endpointUrl || DEFAULT_CLOUD_SPONSOR_URL).trim();
  if (!clean) return 'https://api.openflux.work/api/afdian-webhook';
  if (/\/api\/sponsors\/?(?:\?.*)?$/i.test(clean)) {
    return clean.replace(/\/api\/sponsors\/?(?:\?.*)?$/i, '/api/afdian-webhook');
  }
  return `${clean.replace(/\/+$/, '')}/api/afdian-webhook`;
}

export function getDefaultSponsorState() {
  return {
    schemaVersion: 1,
    provider: 'afdian',
    status: 'pending_config', // 'live' | 'empty' | 'pending_config' | 'offline'
    creatorUrl: 'https://afdian.com',
    updatedAt: null,
    totalCount: 0,
    counts: { total: 0, afdian: 0, manual: 0, wechat: 0 },
    sponsors: [],
  };
}

export function normalizeSponsorFeed(raw) {
  if (!raw || typeof raw !== 'object') return getDefaultSponsorState();
  const rawList = Array.isArray(raw.sponsors) ? raw.sponsors : [];
  const validChannels = new Set(['afdian', 'wechat', 'alipay', 'manual']);
  const defaultPlans = {
    afdian: '发电支持',
    wechat: '微信赞赏',
    alipay: '支付宝赞赏',
    manual: '赞赏支持',
  };
  const sponsors = rawList
    .filter((item) => item && typeof item === 'object' && item.name)
    .map((item, idx) => {
      const rawCh = String(item.channel || 'afdian').trim().toLowerCase();
      const channel = validChannels.has(rawCh) ? rawCh : 'afdian';
      return {
        id: String(item.id || `sp_${idx + 1}`),
        name: String(item.name).trim().slice(0, 32),
        avatar: typeof item.avatar === 'string' && /^https?:\/\//i.test(item.avatar) ? item.avatar : '',
        channel,
        planName: String(item.planName || defaultPlans[channel] || '发电支持').trim().slice(0, 24),
        allSumAmount: Number.isFinite(Number(item.allSumAmount)) ? Number(item.allSumAmount) : 0,
        lastPayTime: Number.isFinite(Number(item.lastPayTime)) ? Number(item.lastPayTime) : 0,
        sponsorCount: Math.max(1, Number(item.sponsorCount || 1) || 1),
        pinned: Boolean(item.pinned),
      };
    });

  const counts = {
    total: sponsors.length,
    afdian: sponsors.filter((sp) => sp.channel === 'afdian').length,
    manual: sponsors.filter((sp) => sp.channel !== 'afdian').length,
    wechat: sponsors.filter((sp) => sp.channel === 'wechat').length,
  };

  const creatorUrl =
    typeof raw.creatorUrl === 'string' && /^https?:\/\//i.test(raw.creatorUrl)
      ? raw.creatorUrl
      : 'https://afdian.com';

  let status = String(raw.status || '').trim();
  if (!['live', 'empty', 'pending_config', 'offline'].includes(status)) {
    status = sponsors.length > 0 ? 'live' : 'pending_config';
  }
  if (status === 'live' && sponsors.length === 0) {
    status = 'empty';
  }

  return {
    schemaVersion: Number(raw.schemaVersion || 1),
    provider: 'afdian',
    status,
    creatorUrl,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    totalCount: sponsors.length,
    counts,
    sponsors,
  };
}

function isPrivateOrLoopbackIpv4(hostname = '') {
  const m = String(hostname || '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export function isLegacyPublicSponsorIpEndpoint(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'http:') return false;
    if (u.port !== '3210') return false;
    if (!/\/api\/sponsors\/?$/i.test(u.pathname)) return false;
    const isIpv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(u.hostname);
    return isIpv4 && !isPrivateOrLoopbackIpv4(u.hostname);
  } catch {
    return false;
  }
}

export function getCustomSponsorEndpoint() {
  try {
    if (typeof localStorage === 'undefined') return '';
    const saved = String(localStorage.getItem(CUSTOM_ENDPOINT_KEY) || '').trim();
    if (isLegacyPublicSponsorIpEndpoint(saved)) {
      localStorage.removeItem(CUSTOM_ENDPOINT_KEY);
      return '';
    }
    return saved;
  } catch {
    return '';
  }
}

export function setCustomSponsorEndpoint(url) {
  try {
    if (typeof localStorage === 'undefined') return;
    const clean = String(url || '').trim();
    if (!clean) {
      localStorage.removeItem(CUSTOM_ENDPOINT_KEY);
    } else if (/^https?:\/\//i.test(clean)) {
      localStorage.setItem(CUSTOM_ENDPOINT_KEY, clean);
    }
  } catch {
    // ignore storage errors
  }
}

export function getCachedSponsors() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      data: normalizeSponsorFeed(parsed.data),
      savedAt: Number(parsed.savedAt || 0),
      etag: typeof parsed.etag === 'string' ? parsed.etag : '',
      sourceUrl: typeof parsed.sourceUrl === 'string' ? parsed.sourceUrl : '',
    };
  } catch {
    return null;
  }
}

function saveCachedSponsors(data, { etag = '', sourceUrl = '' } = {}) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ data, savedAt: Date.now(), etag, sourceUrl })
    );
  } catch {
    // ignore quota errors
  }
}

export function getSponsorManualCooldownLeftSec() {
  const elapsed = Date.now() - lastManualFetchAtMs;
  if (elapsed >= SPONSOR_MANUAL_COOLDOWN_MS) return 0;
  return Math.max(1, Math.ceil((SPONSOR_MANUAL_COOLDOWN_MS - elapsed) / 1000));
}

async function fetchSponsorWithEtag(url, ifNoneMatch = '', timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const headers = {};
    if (ifNoneMatch) headers['If-None-Match'] = ifNoneMatch;
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers,
      signal: controller?.signal,
    });
    if (res.status === 304) {
      return { notModified: true, etag: res.headers?.get?.('etag') || ifNoneMatch };
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const etag = res.headers?.get?.('etag') || '';
    return { notModified: false, json, etag };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

export async function fetchAfdianSponsors({
  forceRefresh = false,
  bypassCooldown = false,
  customEndpoint = '',
} = {}) {
  const cached = getCachedSponsors();
  const now = Date.now();

  // 1. 常规进入「关于」页：本会话已完成过首次 ETag 校验且 3 小时内直接命中本地缓存（0 网络请求）
  if (
    !forceRefresh &&
    validatedInCurrentSession &&
    cached &&
    now - cached.savedAt < SPONSOR_CACHE_TTL_MS
  ) {
    return { ...cached.data, sourceUrl: cached.sourceUrl || '', fromCache: true };
  }

  // 2. 手动点击「刷新」：30 秒防连点冷却保护
  if (forceRefresh && !bypassCooldown) {
    const cooldownLeft = getSponsorManualCooldownLeftSec();
    if (cooldownLeft > 0 && cached?.data) {
      return {
        ...cached.data,
        sourceUrl: cached.sourceUrl || '',
        fromCache: true,
        throttled: true,
        cooldownLeftSec: cooldownLeft,
      };
    }
  }

  // 3. 并发请求去重（避免快速切页重复打向服务器）
  if (inFlightFetch && !bypassCooldown) {
    return inFlightFetch;
  }

  if (forceRefresh && !bypassCooldown) {
    lastManualFetchAtMs = now;
  }

  const endpoint = String(customEndpoint || getCustomSponsorEndpoint() || '').trim();
  const candidates = endpoint
    ? [endpoint, ...DEFAULT_SPONSOR_FEED_URLS.filter((u) => u !== endpoint)]
    : [...DEFAULT_SPONSOR_FEED_URLS];

  const run = (async () => {
    for (const url of candidates) {
      try {
        const shouldSendEtag = Boolean(
          cached?.etag && cached?.sourceUrl === url && !bypassCooldown
        );
        const result = await fetchSponsorWithEtag(url, shouldSendEtag ? cached.etag : '');
        if (result.notModified && cached?.data) {
          validatedInCurrentSession = true;
          saveCachedSponsors(cached.data, { etag: result.etag, sourceUrl: url });
          return { ...cached.data, sourceUrl: url, fromCache: true, notModified: true };
        }
        const normalized = normalizeSponsorFeed(result.json);
        validatedInCurrentSession = true;
        saveCachedSponsors(normalized, { etag: result.etag, sourceUrl: url });
        return { ...normalized, sourceUrl: url, fromCache: false };
      } catch {
        // try next mirror
      }
    }

    if (cached?.data) {
      return {
        ...cached.data,
        sourceUrl: cached.sourceUrl || '',
        fromCache: true,
        stale: true,
      };
    }
    return { ...getDefaultSponsorState(), status: 'offline', fromCache: false };
  })();

  if (!bypassCooldown) {
    inFlightFetch = run;
  }
  try {
    return await run;
  } finally {
    if (inFlightFetch === run) {
      inFlightFetch = null;
    }
  }
}
