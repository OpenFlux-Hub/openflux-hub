import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  buildAfdianSign,
  normalizeAfdianSponsors,
} from '../../tools/sync-afdian-sponsors.mjs';
import {
  DEFAULT_CLOUD_SPONSOR_URL,
  DEFAULT_SPONSOR_FEED_URLS,
  SPONSOR_CACHE_TTL_MS,
  SPONSOR_MANUAL_COOLDOWN_MS,
  deriveWebhookUrlFromSponsorEndpoint,
  fetchAfdianSponsors,
  getActiveSponsorEndpoint,
  getCustomSponsorEndpoint,
  getDefaultSponsorState,
  isLegacyPublicSponsorIpEndpoint,
  normalizeSponsorFeed,
  resetSponsorSessionValidation,
} from '../../src/services/sponsorService.js';
import os from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');
const REPO_ROOT = path.resolve(__dirname, '../../..');
const SERVER_AFDIAN_PATH = path.join(REPO_ROOT, 'server-afdian/afdian-server.mjs');
const HAS_SERVER_AFDIAN = fs.existsSync(SERVER_AFDIAN_PATH);
const serverAfdianMod = HAS_SERVER_AFDIAN
  ? await import(pathToFileURL(SERVER_AFDIAN_PATH).href)
  : null;
const {
  createAfdianServer,
  mergeSponsors,
  normalizeManualSponsors,
  parseEnvFile,
} = serverAfdianMod || {};

test('buildAfdianSign matches official Afdian MD5 signature formula', () => {
  const token = 'test_token_123';
  const userId = 'user_abc';
  const params = '{"page":1}';
  const ts = 1710000000;
  const expected = crypto
    .createHash('md5')
    .update(`${token}params${params}ts${ts}user_id${userId}`, 'utf8')
    .digest('hex');

  assert.equal(buildAfdianSign({ token, userId, params, ts }), expected);
});

test('normalizeAfdianSponsors strips private fields and sorts by contribution then time', () => {
  const normalized = normalizeAfdianSponsors([
    {
      user: {
        user_id: 'u1',
        name: '支持者A',
        avatar: 'https://example.com/a.png',
        phone: '13800000000',
        email: 'secret@example.com',
      },
      sponsor_plans: [{ name: '咖啡支持' }],
      all_sum_amount: '25.00',
      last_pay_time: 1700000100,
      sponsor_count: 1,
    },
    {
      user: {
        user_id: 'u2',
        name: '支持者B',
        avatar: 'javascript:alert(1)',
      },
      sponsor_plans: [{ name: '长期发电' }],
      all_sum_amount: '100.50',
      last_pay_time: 1700000050,
      sponsor_count: 3,
    },
  ]);

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].id, 'u2');
  assert.equal(normalized[0].avatar, '', 'Unsafe non-http avatar URLs must be stripped');
  assert.equal(normalized[0].allSumAmount, 100.5);
  assert.equal(normalized[1].id, 'u1');
  assert.equal('phone' in normalized[1], false);
  assert.equal('email' in normalized[1], false);
});

test('sponsorService normalizes public feed safely and contains zero hardcoded API token', () => {
  const serviceSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/sponsorService.js'), 'utf8');
  assert.doesNotMatch(serviceSrc, /AFDIAN_TOKEN\s*=/);
  assert.doesNotMatch(serviceSrc, /afdian\.com\/api\/open\/query-sponsor/);

  const fallback = getDefaultSponsorState();
  assert.equal(fallback.provider, 'afdian');
  assert.equal(fallback.status, 'pending_config');

  const live = normalizeSponsorFeed({
    schemaVersion: 1,
    status: 'live',
    creatorUrl: 'https://afdian.com/a/kutaze',
    sponsors: [{ id: 's1', name: '极客玩家', planName: '长期发电', sponsorCount: 2 }],
  });
  assert.equal(live.status, 'live');
  assert.equal(live.totalCount, 1);
  assert.equal(live.creatorUrl, 'https://afdian.com/a/kutaze');

  const seedJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'software/sponsors.json'), 'utf8'));
  assert.equal(seedJson.provider, 'afdian');
  assert.ok(Array.isArray(seedJson.sponsors));
});

test('GlobalSettingsModal About page uses independent 2-column layout and mounts Afdian sponsors section', () => {
  const modalSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');
  assert.match(modalSrc, /lg:grid-cols-12 gap-4 items-start/);
  assert.match(modalSrc, /data-testid="afdian-sponsors-section"/);
  assert.match(modalSrc, /fetchAfdianSponsors/);
  assert.match(modalSrc, /模块化扩展底座/);
  assert.equal(
    fs.existsSync(path.join(REPO_ROOT, '.github/workflows/sync-afdian-sponsors.yml')),
    false,
    'Deprecated sync-afdian-sponsors.yml workflow must remain removed'
  );
  assert.equal(
    fs.existsSync(path.join(REPO_ROOT, 'source/tools/afdian-worker.js')),
    true
  );
  if (HAS_SERVER_AFDIAN) {
    assert.equal(
      fs.existsSync(path.join(REPO_ROOT, 'server-afdian/afdian-server.mjs')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(REPO_ROOT, 'server-afdian/启动爱发电同步服务.bat')),
      true
    );
    assert.equal(
      fs.existsSync(path.join(REPO_ROOT, 'server-afdian/重启后台服务.bat')),
      true
    );
  }
  assert.match(modalSrc, /import HidProbeWorkspace from '\.\/HidProbeWorkspace\.jsx'/);
  assert.match(modalSrc, /class ProbeWorkspaceErrorBoundary/);
  assert.match(modalSrc, /function SponsorAvatar/);
  assert.doesNotMatch(
    modalSrc,
    /手动同步最新赞助者名录/,
    'Manual sponsor refresh button should be removed in favor of silent auto-refresh'
  );
  assert.doesNotMatch(
    modalSrc,
    /sponsorCooldownSec/,
    'Manual refresh cooldown UI state should be removed'
  );
  assert.equal(DEFAULT_SPONSOR_FEED_URLS[0], DEFAULT_CLOUD_SPONSOR_URL);
  assert.equal(DEFAULT_CLOUD_SPONSOR_URL, 'https://api.openflux.work/api/sponsors');
  assert.equal(
    deriveWebhookUrlFromSponsorEndpoint(DEFAULT_CLOUD_SPONSOR_URL),
    'https://api.openflux.work/api/afdian-webhook'
  );
  const PUBLIC_IPV4_URL_RE = /\bhttps?:\/\/(?!127\.0\.0\.1\b|0\.0\.0\.0\b|10\.\d+\.\d+\.\d+\b|192\.168\.\d+\.\d+\b|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+\b)\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/;
  const sponsorSvcSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/sponsorService.js'), 'utf8');
  assert.doesNotMatch(sponsorSvcSrc, PUBLIC_IPV4_URL_RE, 'sponsorService.js must not hardcode public VPS IP');

  const devLabSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/DevLabModal.jsx'), 'utf8');
  assert.doesNotMatch(devLabSrc, PUBLIC_IPV4_URL_RE, 'DevLabModal.jsx must not hardcode public VPS IP');
  assert.match(devLabSrc, /data-testid="devlab-sponsor-endpoint-input"/);
  assert.match(devLabSrc, /data-testid="devlab-sponsor-test-btn"/);
  assert.match(modalSrc, /openflux-sponsor-endpoint-updated/);
  const activeSecDeclIdx = modalSrc.indexOf('const [activeSection, setActiveSection]');
  const activeSecUseIdx = modalSrc.indexOf("if (isOpen && activeSection === 'about')");
  assert.ok(
    activeSecDeclIdx > 0 && activeSecUseIdx > activeSecDeclIdx,
    'activeSection state must be declared before sponsor refresh useEffect to avoid TDZ crash'
  );
  assert.match(modalSrc, /data-testid="about-ecosystem-card"/);
  assert.match(modalSrc, /const copyTextSafely = React\.useCallback/);
  assert.match(modalSrc, /Duoasa\/QuotaView/);
  assert.match(modalSrc, /sparklinkplayjoy\/keyboard-docs/);
  assert.match(modalSrc, /CalcProgrammer1\/OpenRGB/);
  assert.match(modalSrc, /keycheck\.online/);
  const ecoCardSlice = modalSrc.slice(modalSrc.indexOf('data-testid="about-ecosystem-card"'), modalSrc.indexOf('data-testid="about-ecosystem-card"') + 2400);
  assert.doesNotMatch(ecoCardSlice, /GT 75|MagDock|迈从|ATK/);
  assert.doesNotMatch(modalSrc, /`AFDIAN_TOKEN`/);
  assert.doesNotMatch(modalSrc, /仅支持兼容相关星闪悦动方案/);
  const zhSrc = fs.readFileSync(path.join(SRC_ROOT, 'i18n/locales/zh-CN.js'), 'utf8');
  assert.match(zhSrc, /与任何外设品牌厂商及其官方驱动均无/);
  assert.doesNotMatch(zhSrc, /仅支持兼容相关星闪悦动方案/);
});

test('getCustomSponsorEndpoint auto-migrates legacy public IPv4 :3210 endpoints while preserving local and custom URLs', () => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  try {
    assert.equal(isLegacyPublicSponsorIpEndpoint('http://198.51.100.25:3210/api/sponsors'), true);
    assert.equal(isLegacyPublicSponsorIpEndpoint('http://127.0.0.1:3210/api/sponsors'), false);
    assert.equal(isLegacyPublicSponsorIpEndpoint('https://custom.example.com/api/sponsors'), false);

    store.set('openflux_afdian_sponsors_endpoint_v1', 'http://198.51.100.25:3210/api/sponsors');
    assert.equal(getCustomSponsorEndpoint(), '');
    assert.equal(store.has('openflux_afdian_sponsors_endpoint_v1'), false);
    assert.equal(getActiveSponsorEndpoint(), DEFAULT_CLOUD_SPONSOR_URL);

    store.set('openflux_afdian_sponsors_endpoint_v1', 'http://127.0.0.1:3210/api/sponsors');
    assert.equal(getActiveSponsorEndpoint(), 'http://127.0.0.1:3210/api/sponsors');

    store.set('openflux_afdian_sponsors_endpoint_v1', 'https://custom.example.com/api/sponsors');
    assert.equal(getActiveSponsorEndpoint(), 'https://custom.example.com/api/sponsors');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test('server-afdian parses Windows config.env and serves sponsors, webhook dedupe, and health endpoints', { skip: !HAS_SERVER_AFDIAN ? 'server-afdian not included in public repo' : false }, async () => {
  const parsed = parseEnvFile('\uFEFF# comment\r\nPORT=3210\r\nAFDIAN_USER_ID="u_demo"\r\nAFDIAN_TOKEN=\'t_demo\'\r\n');
  assert.deepEqual(parsed, {
    PORT: '3210',
    AFDIAN_USER_ID: 'u_demo',
    AFDIAN_TOKEN: 't_demo',
  });

  assert.equal(SPONSOR_CACHE_TTL_MS, 3 * 60 * 60 * 1000);
  assert.equal(SPONSOR_MANUAL_COOLDOWN_MS, 30 * 1000);

  const app = createAfdianServer({
    envPath: null,
    cachePath: null,
    disableBackgroundTimer: true,
    PORT: 0,
    BIND_HOST: '127.0.0.1',
    PUBLIC_HOST: '203.0.113.10',
    AFDIAN_USER_ID: '',
    AFDIAN_TOKEN: '',
    RATE_LIMIT_PER_MIN: 3,
  });

  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. 首次请求（带 gzip）校验预压缩与 ETag
    const sponsorsRes = await fetch(`${baseUrl}/api/sponsors`, {
      headers: { 'Accept-Encoding': 'gzip' },
    });
    assert.equal(sponsorsRes.status, 200);
    assert.equal(sponsorsRes.headers.get('access-control-allow-origin'), '*');
    const etag = sponsorsRes.headers.get('etag');
    assert.ok(etag && etag.startsWith('"'), 'Response must include strong ETag header');
    const sponsorsJson = await sponsorsRes.json();
    assert.equal(sponsorsJson.status, 'pending_config');
    assert.equal(sponsorsJson.provider, 'afdian');

    // 2. 携带 If-None-Match 必须返回 HTTP 304 零字节正文
    const notModRes = await fetch(`${baseUrl}/api/sponsors`, {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(notModRes.status, 304);
    assert.equal(await notModRes.text(), '');

    // 3. 核验 raw http 返回真实 gzip 字节流可正确解压（避免 fetch 自动解压掩盖）
    const httpMod = await import('node:http');
    const rawGzip = await new Promise((resolve, reject) => {
      const req = httpMod.request(
        { hostname: '127.0.0.1', port, path: '/api/sponsors', headers: { 'Accept-Encoding': 'gzip' } },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(rawGzip.headers['content-encoding'], 'gzip');
    const inflated = JSON.parse(zlib.gunzipSync(rawGzip.body).toString('utf8'));
    assert.equal(inflated.provider, 'afdian');

    // 4. 第 4 次同 IP 请求必须触发 429 限流保护
    const limitedRes = await fetch(`${baseUrl}/api/sponsors`);
    assert.equal(limitedRes.status, 429);
    assert.ok(Number(limitedRes.headers.get('retry-after')) >= 1);

    const hookPayload = { data: { type: 'order', order: { out_trade_no: 'ORD_TEST_001' } } };
    const hook1 = await fetch(`${baseUrl}/api/afdian-webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hookPayload),
    });
    assert.deepEqual(await hook1.json(), { ec: 200, em: '' });

    const hook2 = await fetch(`${baseUrl}/api/afdian-webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hookPayload),
    });
    assert.deepEqual(await hook2.json(), { ec: 200, em: '' });

    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.configured, false);
    assert.equal(healthJson.webhookHits, 2);
    assert.equal(healthJson.duplicateHits, 1);

    const statusPageRes = await fetch(`${baseUrl}/`);
    assert.equal(statusPageRes.status, 200);
    const html = await statusPageRes.text();
    assert.match(html, /OpenFlux Hub 爱发电同步服务/);
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
  }
});

test('manual avatar upload, static immutable serving, full URL expansion, and session ETag refresh', { skip: !HAS_SERVER_AFDIAN ? 'server-afdian not included in public repo' : false }, async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-avatar-'));
  const manualPath = path.join(tmpDir, 'manual-sponsors.json');
  const avatarsDir = path.join(tmpDir, 'avatars');
  fs.writeFileSync(manualPath, JSON.stringify({ sponsors: [] }, null, 2), 'utf8');

  const app = createAfdianServer({
    envPath: null,
    cachePath: null,
    manualPath,
    avatarsDir,
    disableBackgroundTimer: true,
    PORT: 0,
    BIND_HOST: '127.0.0.1',
    PUBLIC_HOST: '127.0.0.1',
    AFDIAN_USER_ID: '',
    AFDIAN_TOKEN: '',
    ADMIN_SECRET: 'avatar-secret',
    RATE_LIMIT_PER_MIN: 50,
  });

  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Valid minimal 1x1 PNG
  const tinyPngB64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const tinyPngDataUrl = `data:image/png;base64,${tinyPngB64}`;

  try {
    // 1. Unauthorized upload -> 403
    const denied = await fetch(`${baseUrl}/api/manual-avatars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.5' },
      body: JSON.stringify({ dataUrl: tinyPngDataUrl }),
    });
    assert.equal(denied.status, 403);

    // 2. Forged magic bytes -> 400
    const badMagic = await fetch(`${baseUrl}/api/manual-avatars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'avatar-secret' },
      body: JSON.stringify({ dataUrl: 'data:image/png;base64,bm90LWEtcG5nLWZpbGUtYXQtYWxs' }),
    });
    assert.equal(badMagic.status, 400);

    // 3. Oversize > 64KB -> 413
    const hugeBuf = Buffer.alloc(66 * 1024, 0xaa);
    hugeBuf[0] = 0x89; hugeBuf[1] = 0x50; hugeBuf[2] = 0x4e; hugeBuf[3] = 0x47;
    const oversize = await fetch(`${baseUrl}/api/manual-avatars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'avatar-secret' },
      body: JSON.stringify({ dataUrl: `data:image/png;base64,${hugeBuf.toString('base64')}` }),
    });
    assert.equal(oversize.status, 413);

    // 4. Valid upload -> 200 and immutable static read
    const up = await fetch(`${baseUrl}/api/manual-avatars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'avatar-secret' },
      body: JSON.stringify({ dataUrl: tinyPngDataUrl }),
    });
    assert.equal(up.status, 200);
    const upJson = await up.json();
    assert.equal(upJson.ok, true);
    assert.match(upJson.avatar, /^\/avatars\/[a-f0-9]{16}\.png$/);

    const badGet = await fetch(`${baseUrl}/avatars/..%2Fmanual-sponsors.json`);
    assert.equal(badGet.status, 400);

    const imgGet = await fetch(`${baseUrl}${upJson.avatar}`);
    assert.equal(imgGet.status, 200);
    assert.equal(imgGet.headers.get('content-type'), 'image/png');
    assert.match(imgGet.headers.get('cache-control') || '', /max-age=31536000/);

    // 5. Save manual sponsor with relative avatar path -> /api/sponsors expands full URL
    const saveRes = await fetch(`${baseUrl}/api/manual-sponsors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': 'avatar-secret' },
      body: JSON.stringify({
        name: '江湾',
        channel: 'manual',
        planName: '产品支持(SU66MAX)',
        avatar: upJson.avatar,
      }),
    });
    assert.equal(saveRes.status, 200);

    const feedRes = await fetch(`${baseUrl}/api/sponsors`);
    const feedJson = await feedRes.json();
    assert.equal(feedJson.sponsors[0].avatar, `http://127.0.0.1:${port}${upJson.avatar}`);

    // 6. Verify session ETag validation: first call hits network, second call hits cache
    const prevStorage = globalThis.localStorage;
    const prevFetch = globalThis.fetch;
    const mem = new Map();
    globalThis.localStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    };
    let fetchCalls = 0;
    globalThis.fetch = async (url, init) => {
      fetchCalls += 1;
      if (init?.headers?.['If-None-Match'] === '"etag-1"') {
        return { status: 304, ok: false, headers: { get: () => '"etag-1"' } };
      }
      return {
        status: 200,
        ok: true,
        headers: { get: () => '"etag-1"' },
        json: async () => ({ schemaVersion: 1, status: 'live', sponsors: [{ id: 's1', name: '江湾' }] }),
      };
    };
    try {
      resetSponsorSessionValidation();
      const c1 = await fetchAfdianSponsors({ customEndpoint: 'https://mock.local/api/sponsors' });
      assert.equal(c1.fromCache, false);
      assert.equal(fetchCalls, 1);

      // Same session within 3h -> 0 network requests
      const c2 = await fetchAfdianSponsors({ customEndpoint: 'https://mock.local/api/sponsors' });
      assert.equal(c2.fromCache, true);
      assert.equal(fetchCalls, 1);

      // Simulated app restart -> 1 ETag check returning 304
      resetSponsorSessionValidation();
      const c3 = await fetchAfdianSponsors({ customEndpoint: 'https://mock.local/api/sponsors' });
      assert.equal(c3.notModified, true);
      assert.equal(fetchCalls, 2);
    } finally {
      globalThis.localStorage = prevStorage;
      globalThis.fetch = prevFetch;
      resetSponsorSessionValidation();
    }
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('server-afdian Windows batch and vbs scripts are pure ASCII with strict CRLF line endings', { skip: !HAS_SERVER_AFDIAN ? 'server-afdian not included in public repo' : false }, () => {
  const serverDir = path.join(REPO_ROOT, 'server-afdian');
  const scriptFiles = fs
    .readdirSync(serverDir)
    .filter((name) => name.endsWith('.bat') || name.endsWith('.vbs'));
  assert.ok(scriptFiles.length >= 4, 'Expected Windows launcher scripts in server-afdian');

  for (const name of scriptFiles) {
    const raw = fs.readFileSync(path.join(serverDir, name), 'utf8');
    assert.doesNotMatch(raw, /[^\x00-\x7F]/, `${name} must be pure ASCII to avoid Windows cmd.exe GBK corruption`);
    assert.doesNotMatch(raw, /(?<!\r)\n/, `${name} must use Windows CRLF line endings`);
  }
});

test('manual/WeChat sponsors normalize, merge, hot-reload from disk, and respect admin auth', { skip: !HAS_SERVER_AFDIAN ? 'server-afdian not included in public repo' : false }, async () => {
  const normalizedManual = normalizeManualSponsors({
    sponsors: [
      { name: '微信好友A', channel: 'wechat', amount: 20, date: '2026-12-20', avatar: 'javascript:bad()' },
      { name: '置顶老铁', channel: 'alipay', planName: '大力支持', amount: 5, pinned: true },
      { name: '   ' },
    ],
  });
  assert.equal(normalizedManual.length, 2);
  assert.equal(normalizedManual[0].channel, 'wechat');
  assert.equal(normalizedManual[0].planName, '微信赞赏');
  assert.equal(normalizedManual[0].avatar, '');
  assert.equal(normalizedManual[1].channel, 'alipay');
  assert.equal(normalizedManual[1].pinned, true);

  const merged = mergeSponsors(
    [
      { id: 'u1', name: '爱发电大佬', channel: 'afdian', planName: '发电支持', allSumAmount: 100, lastPayTime: 1700000000, sponsorCount: 1, pinned: false },
    ],
    normalizedManual
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0].name, '置顶老铁', 'Pinned manual sponsor sorts first');
  assert.equal(merged[1].name, '爱发电大佬', 'Higher amount sorts next');
  assert.equal(merged[2].name, '微信好友A');

  const clientNorm = normalizeSponsorFeed({
    schemaVersion: 1,
    status: 'live',
    sponsors: merged,
  });
  assert.equal(clientNorm.counts.total, 3);
  assert.equal(clientNorm.counts.afdian, 1);
  assert.equal(clientNorm.counts.manual, 2);
  assert.equal(clientNorm.counts.wechat, 1);
  assert.equal(clientNorm.sponsors[0].channel, 'alipay');
  assert.equal(clientNorm.sponsors[0].pinned, true);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-manual-sponsors-'));
  const manualPath = path.join(tmpDir, 'manual-sponsors.json');
  fs.writeFileSync(manualPath, JSON.stringify({ sponsors: [] }, null, 2), 'utf8');

  const app = createAfdianServer({
    envPath: null,
    cachePath: null,
    manualPath,
    disableBackgroundTimer: true,
    PORT: 0,
    BIND_HOST: '127.0.0.1',
    PUBLIC_HOST: '203.0.113.10',
    AFDIAN_USER_ID: '',
    AFDIAN_TOKEN: '',
    ADMIN_SECRET: 'test-secret-xyz',
    RATE_LIMIT_PER_MIN: 50,
  });

  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const r0 = await fetch(`${baseUrl}/api/sponsors`);
    const etag0 = r0.headers.get('etag');
    const j0 = await r0.json();
    assert.equal(j0.totalCount, 0);

    // 1. 直接修改磁盘 manual-sponsors.json 验证免重启热加载 + ETag 变更
    fs.writeFileSync(
      manualPath,
      JSON.stringify({ sponsors: [{ name: '磁盘热更新用户', channel: 'wechat', amount: 18.88 }] }, null, 2),
      'utf8'
    );
    const future = new Date(Date.now() + 2000);
    fs.utimesSync(manualPath, future, future);

    const r1 = await fetch(`${baseUrl}/api/sponsors`);
    const etag1 = r1.headers.get('etag');
    const j1 = await r1.json();
    assert.notEqual(etag1, etag0, 'ETag must change after manual-sponsors.json edit');
    assert.equal(j1.status, 'live');
    assert.equal(j1.totalCount, 1);
    assert.equal(j1.sponsors[0].name, '磁盘热更新用户');
    assert.equal(j1.sponsors[0].channel, 'wechat');

    // 2. 模拟远程 IP 未带口令必须返回 403
    const denied = await fetch(`${baseUrl}/api/manual-sponsors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10',
      },
      body: JSON.stringify({ name: '非法远程写入', channel: 'wechat' }),
    });
    assert.equal(denied.status, 403);

    // 3. 远程 IP 携带正确 X-Admin-Secret 允许写入
    const allowedRemote = await fetch(`${baseUrl}/api/manual-sponsors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10',
        'X-Admin-Secret': 'test-secret-xyz',
      },
      body: JSON.stringify({ name: '远程新增好友', channel: 'alipay', amount: 66 }),
    });
    assert.equal(allowedRemote.status, 200);
    const addedJson = await allowedRemote.json();
    assert.equal(addedJson.ok, true);
    assert.equal(addedJson.totalCount, 2);

    // 4. 服务器本机（127.0.0.1）免口令可删除
    const delRes = await fetch(`${baseUrl}/api/manual-sponsors/${encodeURIComponent(addedJson.sponsor.id)}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
    const delJson = await delRes.json();
    assert.equal(delJson.totalCount, 1);

    const statusHtml = await (await fetch(`${baseUrl}/`)).text();
    assert.match(statusHtml, /微信 \/ 手动赞赏名单管理/);
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
