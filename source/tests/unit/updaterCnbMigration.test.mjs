import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CNB_DEFAULT_REPO_SLUG,
  CNB_RELEASE_FALLBACK_APP_URL,
  CNB_RELEASE_FALLBACK_BETA_APP_URL,
  CNB_RELEASE_FALLBACK_DB_URL,
  CNB_RELEASES_PAGE,
  DEFAULT_APP_URL,
  DEFAULT_BETA_APP_URL,
  DEFAULT_DB_URL,
  GITHUB_FALLBACK_APP_URL,
  GITHUB_FALLBACK_DB_URL,
  LEGACY_GITEE_APP_URL,
  LEGACY_GITEE_BETA_APP_URL,
  LEGACY_GITEE_DB_URL,
  buildCnbChannelUrls,
  buildManifestCandidates,
  fetchJsonWithFallback,
  updaterService,
} from '../../src/services/updaterService.js';
import {
  DEFAULT_CLOUD_SPONSOR_URL,
  DEFAULT_SPONSOR_FEED_URLS,
} from '../../src/services/sponsorService.js';

function withMockLocalStorage(initialMap, fn) {
  const store = new Map(Object.entries(initialMap || {}));
  const prevWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    dispatchEvent: () => true,
  };
  return Promise.resolve()
    .then(() => fn(store))
    .finally(() => {
      globalThis.window = prevWindow;
    });
}

test('buildCnbChannelUrls points to CNB repo root raw manifest files', () => {
  const urls = buildCnbChannelUrls(CNB_DEFAULT_REPO_SLUG);
  assert.equal(urls.dbUrl, 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/database/manifest.json');
  assert.equal(urls.appUrl, 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/software/manifest.json');
  assert.equal(urls.betaAppUrl, 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/software(beta)/manifest.json');
  assert.equal(urls.releasesPage, CNB_RELEASES_PAGE);

  const custom = buildCnbChannelUrls('https://cnb.cool/MyOrg/my-repo/');
  assert.equal(custom.repoSlug, 'MyOrg/my-repo');
  assert.equal(custom.dbUrl, 'https://cnb.cool/MyOrg/my-repo/-/git/raw/main/database/manifest.json');
});

test('loadSettings migrates legacy default Gitee and CNB rolling Release URLs to CNB repo root while preserving custom private URLs', async () => {
  await withMockLocalStorage(
    {
      SPARKLINK_OTA_UPDATER_SETTINGS_V2: JSON.stringify({
        dbUpdateUrl: 'https://gitee.com/Kutaze/astra-flux-hub/raw/master/database/manifest.json',
        appUpdateUrl: LEGACY_GITEE_APP_URL,
        betaAppUpdateUrl: LEGACY_GITEE_BETA_APP_URL,
      }),
    },
    async () => {
      const migrated = updaterService.loadSettings();
      assert.equal(migrated.dbUpdateUrl, DEFAULT_DB_URL);
      assert.equal(migrated.appUpdateUrl, DEFAULT_APP_URL);
      assert.equal(migrated.betaAppUpdateUrl, DEFAULT_BETA_APP_URL);
    }
  );

  await withMockLocalStorage(
    {
      SPARKLINK_OTA_UPDATER_SETTINGS_V2: JSON.stringify({
        dbUpdateUrl: CNB_RELEASE_FALLBACK_DB_URL,
        appUpdateUrl: CNB_RELEASE_FALLBACK_APP_URL,
        betaAppUpdateUrl: CNB_RELEASE_FALLBACK_BETA_APP_URL,
      }),
    },
    async () => {
      const migrated = updaterService.loadSettings();
      assert.equal(migrated.dbUpdateUrl, DEFAULT_DB_URL);
      assert.equal(migrated.appUpdateUrl, DEFAULT_APP_URL);
      assert.equal(migrated.betaAppUpdateUrl, DEFAULT_BETA_APP_URL);
    }
  );

  await withMockLocalStorage(
    {
      SPARKLINK_OTA_UPDATER_SETTINGS_V2: JSON.stringify({
        dbUpdateUrl: 'https://mirror.example.com/custom/db/manifest.json',
        appUpdateUrl: 'https://mirror.example.com/custom/app/manifest.json',
        betaAppUpdateUrl: 'https://mirror.example.com/custom/beta/manifest.json',
      }),
    },
    async () => {
      const kept = updaterService.loadSettings();
      assert.equal(kept.dbUpdateUrl, 'https://mirror.example.com/custom/db/manifest.json');
      assert.equal(kept.appUpdateUrl, 'https://mirror.example.com/custom/app/manifest.json');
      assert.equal(kept.betaAppUpdateUrl, 'https://mirror.example.com/custom/beta/manifest.json');
    }
  );
});

test('buildManifestCandidates isolates private URLs and orders official fallback chain correctly', () => {
  assert.deepEqual(buildManifestCandidates(DEFAULT_DB_URL, 'db'), [
    DEFAULT_DB_URL,
    CNB_RELEASE_FALLBACK_DB_URL,
    GITHUB_FALLBACK_DB_URL,
    LEGACY_GITEE_DB_URL,
  ]);
  assert.deepEqual(buildManifestCandidates(LEGACY_GITEE_APP_URL, 'app'), [
    LEGACY_GITEE_APP_URL,
    DEFAULT_APP_URL,
    CNB_RELEASE_FALLBACK_APP_URL,
    GITHUB_FALLBACK_APP_URL,
  ]);
  assert.deepEqual(buildManifestCandidates('https://private.corp.local/manifest.json', 'app'), [
    'https://private.corp.local/manifest.json',
  ]);
});

test('fetchJsonWithFallback falls back from CNB -> GitHub -> Legacy Gitee seamlessly', async () => {
  const seen = [];
  const fakeFetch = async (url) => {
    seen.push(url);
    if (url.startsWith(DEFAULT_APP_URL)) {
      return { ok: false, status: 503, async json() { return {}; } };
    }
    if (url.startsWith(GITHUB_FALLBACK_APP_URL)) {
      throw new Error('network timeout');
    }
    if (url.startsWith(LEGACY_GITEE_APP_URL)) {
      return { ok: true, status: 200, async json() { return { appVersion: '1.3.0' }; } };
    }
    return { ok: false, status: 404, async json() { return {}; } };
  };

  const res = await fetchJsonWithFallback(
    [DEFAULT_APP_URL, GITHUB_FALLBACK_APP_URL, LEGACY_GITEE_APP_URL],
    fakeFetch
  );
  assert.equal(res.sourceUrl, LEGACY_GITEE_APP_URL);
  assert.equal(res.json.appVersion, '1.3.0');
  assert.equal(seen.length, 3);
});

test('updaterService.checkBothVersions uses CNB primary, falls back on failure, and applyCnbRepoPreset resets URLs', async () => {
  const prevFetch = globalThis.fetch;
  const prevSettings = { ...updaterService.settings };
  try {
    globalThis.fetch = async (url) => {
      if (url.startsWith(DEFAULT_DB_URL)) {
        return { ok: false, status: 404, async json() { return {}; } };
      }
      if (url.startsWith(GITHUB_FALLBACK_DB_URL)) {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              libVersion: '2099.01.01.1',
              libDownloadUrl: 'https://github.com/onekuta/AstraFlux-Hub/raw/main/database/device_database.spkdb',
              totalDevices: 625,
            };
          },
        };
      }
      if (url.startsWith(DEFAULT_APP_URL)) {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              appVersion: '9.9.9',
              buildTimeCode: '99.01.01',
              appDownloadUrl: 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases/download/v9.9.9/OpenFlux-Hub_Setup_v9.9.9.exe',
              appChangelog: 'CNB test release',
            };
          },
        };
      }
      return { ok: false, status: 404, async json() { return {}; } };
    };

    const res = await updaterService.checkBothVersions({
      dbUrl: DEFAULT_DB_URL,
      appUrl: DEFAULT_APP_URL,
    });
    assert.equal(res.libSourceUrl, GITHUB_FALLBACK_DB_URL);
    assert.equal(res.hasLibUpdate, true);
    assert.equal(res.appSourceUrl, DEFAULT_APP_URL);
    assert.equal(res.hasAppUpdate, true);
    assert.ok(res.appDownloadUrl.includes('cnb.cool/OpenFlux-Hub/openflux-hub'));

    await withMockLocalStorage({}, async () => {
      const preset = updaterService.applyCnbRepoPreset('DemoOrg/demo-hub');
      assert.equal(updaterService.getDbUpdateUrl(), preset.dbUrl);
      assert.equal(updaterService.getAppUpdateUrl(), preset.appUrl);
      assert.equal(updaterService.getBetaAppUpdateUrl(), preset.betaAppUrl);
    });
  } finally {
    globalThis.fetch = prevFetch;
    updaterService.settings = prevSettings;
  }
});

test('sponsorService feed order keeps lightweight cloud server first with CNB ahead of GitHub and Gitee', () => {
  assert.equal(DEFAULT_SPONSOR_FEED_URLS[0], DEFAULT_CLOUD_SPONSOR_URL);
  assert.ok(DEFAULT_SPONSOR_FEED_URLS[1].includes('cnb.cool/OpenFlux-Hub/openflux-hub'));
  assert.ok(DEFAULT_SPONSOR_FEED_URLS[2].includes('raw.githubusercontent.com'));
  assert.ok(DEFAULT_SPONSOR_FEED_URLS[3].includes('gitee.com'));
});

test('GlobalSettingsModal exposes both CNB Releases and GitHub Releases navigation buttons', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const modalSrc = fs.readFileSync(path.resolve(dir, '../../src/components/GlobalSettingsModal.jsx'), 'utf8');
  assert.match(modalSrc, /GITHUB_RELEASES_PAGE/);
  assert.match(modalSrc, /data-testid="updates-open-cnb-releases"/);
  assert.match(modalSrc, /data-testid="updates-open-github-releases"/);
  assert.match(modalSrc, /openExternal\(GITHUB_RELEASES_PAGE,/);
  assert.match(modalSrc, /data-testid="about-official-website"/);
  assert.match(modalSrc, /openExternal\('https:\/\/openflux\.work',/);
  assert.match(modalSrc, /data-testid="updates-version-meta-box"/);
  assert.match(modalSrc, /min-w-\[104px\] shrink-0/);
});
