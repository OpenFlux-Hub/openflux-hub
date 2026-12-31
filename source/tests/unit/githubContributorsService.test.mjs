import test from 'node:test';
import assert from 'node:assert/strict';

import {
  aggregateOrgContributors,
  fetchGithubContributors,
  getCachedContributors,
  normalizeGithubContributors,
  resetContributorsSessionValidation,
} from '../../src/services/githubContributorsService.js';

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
