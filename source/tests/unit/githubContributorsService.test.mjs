import test from 'node:test';
import assert from 'node:assert/strict';

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CLOUD_CONTRIBUTORS_API_URL,
  aggregateOrgContributors,
  fetchGithubContributors,
  getCachedContributors,
  normalizeCloudContributorsPayload,
  normalizeGithubContributors,
  optimizeGithubAvatarUrl,
  resetContributorsSessionValidation,
  sanitizeContributorHtmlUrl,
} from '../../src/services/githubContributorsService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function installMemoryLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
  return store;
}

test('normalizeGithubContributors and aggregateOrgContributors merge across org repos, filter bots, and sort descending', () => {
  const single = normalizeGithubContributors([
    { id: 1, login: 'dependabot[bot]', type: 'Bot', avatar_url: 'https://avatars.githubusercontent.com/u/1', contributions: 99 },
    { id: 2, login: 'bob', type: 'User', avatar_url: 'http://insecure.example.com/bob.png', html_url: 'javascript:alert(1)', contributions: 12 },
  ]);
  assert.equal(single.length, 1);
  assert.equal(single[0].avatarUrl, '');
  assert.equal(single[0].htmlUrl, 'https://github.com/bob');

  const merged = aggregateOrgContributors([
    {
      repoName: 'openflux-hub',
      contributors: [
        { id: 10, login: 'Kutaze', type: 'User', avatar_url: 'https://avatars.githubusercontent.com/u/10?v=4', html_url: 'https://github.com/Kutaze', contributions: 20 },
        { id: 11, login: 'alice', type: 'User', avatar_url: 'https://avatars.githubusercontent.com/u/11?v=4', html_url: 'https://github.com/alice', contributions: 3 },
        { id: 1, login: 'github-actions[bot]', type: 'Bot', contributions: 100 },
      ],
    },
    {
      repoName: 'ext-via-keyboard',
      contributors: [
        { id: 11, login: 'Alice', type: 'User', avatar_url: 'https://avatars.githubusercontent.com/u/11?v=4', contributions: 7 },
      ],
    },
    {
      repoName: 'feat-rgb-sync',
      contributors: [
        { id: 10, login: 'Kutaze', type: 'User', avatar_url: 'https://avatars.githubusercontent.com/u/10?v=4', contributions: 5 },
      ],
    },
  ]);

  assert.equal(merged.length, 2);
  assert.equal(merged[0].login, 'Kutaze');
  assert.equal(merged[0].contributions, 25);
  assert.equal(merged[0].repoCount, 2);
  assert.deepEqual(merged[0].repos, ['openflux-hub', 'feat-rgb-sync']);
  assert.equal(merged[0].avatarUrl, 'https://avatars.githubusercontent.com/u/10?v=4&s=80');

  assert.equal(merged[1].login, 'alice');
  assert.equal(merged[1].contributions, 10);
  assert.equal(merged[1].repoCount, 2);
  assert.deepEqual(merged[1].repos, ['openflux-hub', 'ext-via-keyboard']);
});

test('fetchGithubContributors aggregates org repos, persists org ETag, and revalidates 304 in 1 request', async () => {
  installMemoryLocalStorage();
  resetContributorsSessionValidation();

  const calls = [];
  const firstResult = await fetchGithubContributors({
    bypassCooldown: true,
    cloudApiUrl: '',
    fetchImpl: async (url, init) => {
      calls.push({ url, headers: init.headers });
      if (url.includes('/orgs/OpenFlux-Hub/repos')) {
        return {
          ok: true,
          status: 200,
          headers: { get: (k) => (k.toLowerCase() === 'etag' ? 'W/"org-repos-v2"' : null) },
          json: async () => [
            { name: 'openflux-hub', fork: false, size: 100 },
            { name: 'ext-via-keyboard', fork: false, size: 20 },
            { name: 'some-fork', fork: true, size: 50 },
            { name: 'empty-repo', fork: false, size: 0 },
          ],
        };
      }
      if (url.includes('/repos/OpenFlux-Hub/openflux-hub/contributors')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => [
            { id: 10, login: 'Kutaze', type: 'User', avatar_url: 'https://avatars.githubusercontent.com/u/10?v=4', contributions: 42 },
          ],
        };
      }
      if (url.includes('/repos/OpenFlux-Hub/ext-via-keyboard/contributors')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => [
            { id: 10, login: 'Kutaze', type: 'User', contributions: 8 },
            { id: 12, login: 'via-helper', type: 'User', contributions: 4 },
          ],
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  assert.equal(calls.length, 3);
  assert.equal(firstResult.status, 'live');
  assert.equal(firstResult.scope, 'org');
  assert.equal(firstResult.repoCount, 2);
  assert.equal(firstResult.totalCount, 2);
  assert.equal(firstResult.contributors[0].contributions, 50);
  assert.equal(firstResult.contributors[0].repoCount, 2);
  assert.equal(getCachedContributors().etag, 'W/"org-repos-v2"');

  // 新会话携带 ETag，返回 304 时只发起 1 次请求并保留聚合数据
  resetContributorsSessionValidation();
  calls.length = 0;
  const secondResult = await fetchGithubContributors({
    bypassCooldown: true,
    cloudApiUrl: '',
    fetchImpl: async (url, init) => {
      calls.push({ url, headers: init.headers });
      return { ok: false, status: 304, headers: { get: () => null } };
    },
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers['If-None-Match'], 'W/"org-repos-v2"');
  assert.equal(secondResult.status, 'live');
  assert.equal(secondResult.repoCount, 2);
  assert.equal(secondResult.totalCount, 2);
});

test('fetchGithubContributors trips rate-limit circuit breaker and degrades gracefully offline', async () => {
  installMemoryLocalStorage();
  resetContributorsSessionValidation();

  // 无缓存遇 403 返回 rate_limited
  const rateLimitedEmpty = await fetchGithubContributors({
    forceRefresh: true,
    bypassCooldown: true,
    cloudApiUrl: '',
    fetchImpl: async () => ({ ok: false, status: 403, headers: { get: () => null } }),
  });
  assert.equal(rateLimitedEmpty.status, 'rate_limited');
  assert.equal(rateLimitedEmpty.contributors.length, 0);

  // 首批仓库遇到 403 立即熔断后续批次
  let batch2Called = false;
  const repos = Array.from({ length: 6 }, (_, i) => ({ name: `repo-${i + 1}`, fork: false, size: 10 }));
  const partialRateLimit = await fetchGithubContributors({
    forceRefresh: true,
    bypassCooldown: true,
    cloudApiUrl: '',
    fetchImpl: async (url) => {
      if (url.includes('/orgs/OpenFlux-Hub/repos')) {
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => repos };
      }
      if (url.includes('repo-5') || url.includes('repo-6')) {
        batch2Called = true;
      }
      return { ok: false, status: 403, headers: { get: () => null } };
    },
  });
  assert.equal(batch2Called, false);
  assert.equal(partialRateLimit.status, 'rate_limited');

  // 写入缓存后遇断网应优雅回退 cached
  await fetchGithubContributors({
    forceRefresh: true,
    bypassCooldown: true,
    cloudApiUrl: '',
    fetchImpl: async (url) => {
      if (url.includes('/orgs/OpenFlux-Hub/repos')) {
        return { ok: true, status: 200, headers: { get: () => '"v3"' }, json: async () => [{ name: 'openflux-hub', fork: false, size: 10 }] };
      }
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => [{ id: 1, login: 'Kutaze', type: 'User', contributions: 10 }] };
    },
  });

  resetContributorsSessionValidation();
  const cachedAfterErr = await fetchGithubContributors({
    bypassCooldown: true,
    fetchImpl: async () => {
      throw new Error('network down');
    },
  });
  assert.equal(cachedAfterErr.status, 'cached');
  assert.equal(cachedAfterErr.contributors[0].login, 'Kutaze');
});

test('fetchGithubContributors prefers Cloudflare Workers endpoint in 1 request, validates URLs, and falls back to GitHub API and cache', async () => {
  installMemoryLocalStorage();
  resetContributorsSessionValidation();

  // 头像代理 URL 与个人主页 URL 白名单校验
  assert.equal(
    optimizeGithubAvatarUrl('https://api.openflux.work/v1/contributors/avatar/347344715'),
    'https://api.openflux.work/v1/contributors/avatar/347344715'
  );
  assert.equal(
    optimizeGithubAvatarUrl('https://avatars.githubusercontent.com/u/347344715?v=4'),
    'https://avatars.githubusercontent.com/u/347344715?v=4&s=80'
  );
  assert.equal(optimizeGithubAvatarUrl('https://evil.example.com/avatar.png'), '');
  assert.equal(optimizeGithubAvatarUrl('https://api.openflux.work/api/admin'), '');
  assert.equal(sanitizeContributorHtmlUrl('https://github.com/onekuta', 'onekuta'), 'https://github.com/onekuta');
  assert.equal(sanitizeContributorHtmlUrl('https://evil.example.com/onekuta', 'onekuta'), 'https://github.com/onekuta');

  // 1. 首选命中 Cloudflare Workers 接口，仅发起 1 次请求
  const calls = [];
  const cloudResult = await fetchGithubContributors({
    bypassCooldown: true,
    fetchImpl: async (url) => {
      calls.push(url);
      assert.equal(url, CLOUD_CONTRIBUTORS_API_URL);
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          schemaVersion: 2,
          org: 'OpenFlux-Hub',
          scope: 'org',
          repoCount: 11,
          updatedAt: '2026-12-31T13:28:49.162Z',
          contributors: [
            {
              id: '372259642',
              login: 'estrellakuta',
              avatarUrl: 'https://api.openflux.work/v1/contributors/avatar/372259642',
              htmlUrl: 'https://github.com/estrellakuta',
              contributions: 114,
              repoCount: 11,
              repos: ['openflux-hub'],
            },
            {
              id: '347344715',
              login: 'onekuta',
              avatarUrl: 'https://api.openflux.work/v1/contributors/avatar/347344715',
              htmlUrl: 'https://github.com/onekuta',
              contributions: 12,
              repoCount: 1,
              repos: ['openflux-hub'],
            },
          ],
        }),
      };
    },
  });

  assert.equal(calls.length, 1);
  assert.equal(cloudResult.status, 'live');
  assert.equal(cloudResult.repoCount, 11);
  assert.equal(cloudResult.totalCount, 2);
  assert.equal(cloudResult.contributors[0].avatarUrl, 'https://api.openflux.work/v1/contributors/avatar/372259642');
  assert.equal(cloudResult.contributors[1].htmlUrl, 'https://github.com/onekuta');

  // 2. 空列表应回退 GitHub API
  assert.equal(normalizeCloudContributorsPayload({ contributors: [] }), null);
  resetContributorsSessionValidation();
  const fallbackCalls = [];
  const fallbackRes = await fetchGithubContributors({
    bypassCooldown: true,
    fetchImpl: async (url) => {
      fallbackCalls.push(url);
      if (url === CLOUD_CONTRIBUTORS_API_URL) {
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ contributors: [] }) };
      }
      if (url.includes('/orgs/OpenFlux-Hub/repos')) {
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => [{ name: 'openflux-hub', fork: false, size: 10 }] };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => [{ id: 347344715, login: 'onekuta', type: 'User', contributions: 15 }],
      };
    },
  });
  assert.equal(fallbackCalls[0], CLOUD_CONTRIBUTORS_API_URL);
  assert.ok(fallbackCalls.some((u) => u.includes('api.github.com/orgs/OpenFlux-Hub/repos')));
  assert.equal(fallbackRes.status, 'live');
  assert.equal(fallbackRes.contributors[0].login, 'onekuta');

  // 3. 首选与 GitHub API 全部失败时自动回退本地缓存
  resetContributorsSessionValidation();
  const cachedRes = await fetchGithubContributors({
    bypassCooldown: true,
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(cachedRes.status, 'cached');
  assert.equal(cachedRes.contributors[0].login, 'onekuta');
});

test('GlobalSettingsModal sponsors thank-you note, author @onekuta handle, auto-sync contributors, and zero emoji', () => {
  const modalSrc = fs.readFileSync(
    path.resolve(__dirname, '../../src/components/GlobalSettingsModal.jsx'),
    'utf8'
  );
  assert.match(modalSrc, /data-testid="sponsors-thank-you"/);
  assert.match(modalSrc, /感谢每一份支持，OpenFlux Hub 因你们而更好/);
  assert.match(modalSrc, /https:\/\/github\.com\/onekuta/);
  assert.match(modalSrc, /@onekuta/);
  assert.match(modalSrc, /Kutaze/);
  assert.doesNotMatch(modalSrc, /刷新 GitHub 贡献者列表/);
  assert.match(modalSrc, /contributorsFeed\.contributors\.length <= 6/);
  assert.match(modalSrc, /@\$\{c\.login\} · \$\{c\.contributions\} 次提交 · \$\{c\.repoCount\} 仓/);
});
