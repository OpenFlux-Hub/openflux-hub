import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  DEFAULT_PROBE_UPLOAD_ENDPOINT,
  PROBE_UPLOAD_MAX_BYTES,
  buildAiReadyProbeReport,
  buildFeedbackReport,
  buildGitHubFeedbackIssueUrl,
  buildMockProbeDevices,
  deriveProbeHealthUrl,
  deriveProbeUploadEndpointFromSponsor,
  getActiveProbeUploadEndpoint,
  groupProbedFeedbackDevices,
  isLegacyPublicProbeIpEndpoint,
  uploadProbeReport,
} from '../../src/services/hidProbeService.js';
import { buildMockSparklinkDeepProbeResult } from '../../src/services/sparklinkDeepProbeService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');

const SERVER_PROBE_PATH = path.join(REPO_ROOT, 'server-probe/probe-server.mjs');
const SERVER_AFDIAN_PATH = path.join(REPO_ROOT, 'server-afdian/afdian-server.mjs');
const SYNC_CORE_PATH = path.join(REPO_ROOT, 'tools/probe-sync-desktop/probe-sync-core.mjs');
const SYNC_APP_PATH = path.join(REPO_ROOT, 'tools/probe-sync-desktop/probe-sync-app.mjs');
const HAS_EXTERNAL_RELAY =
  fs.existsSync(SERVER_PROBE_PATH) &&
  fs.existsSync(SERVER_AFDIAN_PATH) &&
  fs.existsSync(SYNC_CORE_PATH) &&
  fs.existsSync(SYNC_APP_PATH);

const { createProbeServer } = HAS_EXTERNAL_RELAY ? await import(pathToFileURL(SERVER_PROBE_PATH).href) : {};
const { createAfdianServer } = HAS_EXTERNAL_RELAY ? await import(pathToFileURL(SERVER_AFDIAN_PATH).href) : {};
const {
  buildBundleArchive,
  deleteLocalReport,
  importLocalReport,
  listLocalInbox,
  syncFromCloud,
} = HAS_EXTERNAL_RELAY ? await import(pathToFileURL(SYNC_CORE_PATH).href) : {};
const { createSyncDesktopApp } = HAS_EXTERNAL_RELAY ? await import(pathToFileURL(SYNC_APP_PATH).href) : {};

function makeTempDir(prefix = 'openflux-5g2-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function startProbeServer(tmpDir, overrides = {}) {
  const app = createProbeServer({
    envPath: null,
    port: 0,
    host: '127.0.0.1',
    publicHost: '203.0.113.10',
    adminSecret: 'test-secret-5g2',
    probeReportsDir: path.join(tmpDir, 'probe-reports'),
    probeRateLimitPerHour: 3,
    probeMaxStoredReports: 4,
    ...overrides,
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const addr = app.server.address();
  return { app, baseUrl: `http://127.0.0.1:${addr.port}` };
}

test('probe upload endpoint defaults to unified Serverless API https://api.openflux.work', () => {
  assert.equal(DEFAULT_PROBE_UPLOAD_ENDPOINT, 'https://api.openflux.work/api/probe-reports');
  assert.equal(getActiveProbeUploadEndpoint(), 'https://api.openflux.work/api/probe-reports');
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  try {
    assert.equal(isLegacyPublicProbeIpEndpoint('http://198.51.100.25:3220/api/probe-reports'), true);
    assert.equal(isLegacyPublicProbeIpEndpoint('http://127.0.0.1:3220/api/probe-reports'), false);
    assert.equal(isLegacyPublicProbeIpEndpoint('https://custom.example.com/api/probe-reports'), false);

    store.set('openflux_probe_upload_endpoint_v1', 'http://198.51.100.25:3220/api/probe-reports');
    assert.equal(getActiveProbeUploadEndpoint(), DEFAULT_PROBE_UPLOAD_ENDPOINT);
    assert.equal(store.has('openflux_probe_upload_endpoint_v1'), false);

    store.set('openflux_probe_upload_endpoint_v1', 'http://127.0.0.1:3220/api/probe-reports');
    assert.equal(getActiveProbeUploadEndpoint(), 'http://127.0.0.1:3220/api/probe-reports');

    store.set('openflux_probe_upload_endpoint_v1', 'https://custom.example.com/api/probe-reports');
    assert.equal(getActiveProbeUploadEndpoint(), 'https://custom.example.com/api/probe-reports');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
  assert.equal(
    deriveProbeUploadEndpointFromSponsor('https://example.com/api/sponsors?v=1'),
    'https://example.com/api/probe-reports'
  );
  assert.equal(
    deriveProbeHealthUrl('https://api.openflux.work/api/probe-reports'),
    'https://api.openflux.work/api/health'
  );
  const PUBLIC_IPV4_URL_RE = /\bhttps?:\/\/(?!127\.0\.0\.1\b|0\.0\.0\.0\b|10\.\d+\.\d+\.\d+\b|192\.168\.\d+\.\d+\b|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+\b)\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/;
  for (const rel of [
    'source/src/services/hidProbeService.js',
    'tools/ai-adapter-kit/hid-fingerprint.html',
    'tools/probe-sync-desktop/probe-sync-core.mjs',
    'tools/probe-sync-desktop/probe-sync-app.mjs',
    'tools/probe-sync-desktop/src/Program.cs',
    'tools/probe-sync-desktop/src/ui.html',
  ]) {
    const full = path.join(REPO_ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const content = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(content, PUBLIC_IPV4_URL_RE, `${rel} must not hardcode public VPS IP`);
  }
  assert.equal(
    deriveProbeHealthUrl('https://probe.example.com/api/probe-reports?v=2'),
    'https://probe.example.com/api/health'
  );
  const devLabSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'source/src/components/DevLabModal.jsx'),
    'utf8'
  );
  assert.match(devLabSrc, /data-testid="devlab-probe-endpoint-input"/);
  assert.match(devLabSrc, /data-testid="devlab-probe-test-btn"/);
  assert.match(devLabSrc, /setCustomProbeUploadEndpoint/);
  assert.match(devLabSrc, /openflux-probe-endpoint-updated/);
});

test('uploadProbeReport enforces consent, URL scheme, and 512 KB max size before network', async () => {
  let called = false;
  const fakeFetch = async () => {
    called = true;
    return { ok: true, status: 201, text: async () => '{}' };
  };

  const noConsent = await uploadProbeReport({
    report: { schemaVersion: 'openflux-probe-v1', devices: [] },
    consentConfirmed: false,
    fetchImpl: fakeFetch,
  });
  assert.equal(noConsent.ok, false);
  assert.equal(called, false);

  const badUrl = await uploadProbeReport({
    report: { schemaVersion: 'openflux-probe-v1', devices: [] },
    endpointUrl: 'file:///etc/passwd',
    consentConfirmed: true,
    fetchImpl: fakeFetch,
  });
  assert.equal(badUrl.ok, false);
  assert.equal(called, false);

  assert.equal(PROBE_UPLOAD_MAX_BYTES, 512 * 1024);
  const tooLarge = await uploadProbeReport({
    report: {
      schemaVersion: 'openflux-probe-v1',
      hardwareChecklist: { notes: 'x'.repeat(530 * 1024) },
    },
    endpointUrl: 'https://example.com/api/probe-reports',
    consentConfirmed: true,
    fetchImpl: fakeFetch,
  });
  assert.equal(tooLarge.ok, false);
  assert.equal(tooLarge.status, 413);
  assert.equal(called, false);
});

test('server-probe routes: health, upload, sanitize, 403 auth, 400 traversal, 413, 429, rotation, batch-delete, delete', { skip: !HAS_EXTERNAL_RELAY ? 'server-probe not included in public repo' : false }, async () => {
  const tmpDir = makeTempDir();
  const { app, baseUrl } = await startProbeServer(tmpDir);

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.service, 'openflux-probe-relay');
    assert.equal(healthJson.probeReportCount, 0);

    const mocks = buildMockProbeDevices();
    const report = buildAiReadyProbeReport({
      appVersion: '1.2.0',
      devices: mocks.slice(0, 2),
      submitterName: '江湾测试',
      webDriverMeta: {
        hasOfficialWebDriver: true,
        reportedBrand: 'MCHOSE',
        reportedModel: 'God 60',
        officialWebDriverUrl: 'https://example.com/web-driver',
      },
      hardwareChecklist: { notes: 'debug log at C:\\Users\\Tester\\debug.txt' },
    });
    report.fingerprint.devices[0].serialNumber = 'SERVER-MUST-STRIP-SN';
    report.fingerprint.devices[0].sn = 'SHORT-SN-999';

    // 1. Valid client -> server E2E upload
    const up1 = await uploadProbeReport({
      report,
      endpointUrl: `${baseUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    assert.equal(up1.ok, true, up1.error);
    assert.equal(up1.status, 201);
    assert.match(up1.reportId, /^OF-\d{8}-[A-HJ-NP-Z2-9]{4}$/);

    // 2. Unauthorized GET must return 403
    const unauth = await fetch(`${baseUrl}/api/probe-reports`, {
      headers: { 'X-Forwarded-For': '203.0.113.10' },
    });
    assert.equal(unauth.status, 403);

    // 3. Path traversal / malformed ID must return 400
    const badId = await fetch(`${baseUrl}/api/probe-reports/..%2Findex.json`, {
      headers: { 'X-Admin-Secret': 'test-secret-5g2' },
    });
    assert.equal(badId.status, 400);

    // 4. Admin list + detail confirms sanitization (zero SN, zero local path) & submitter search
    const listRes = await fetch(`${baseUrl}/api/probe-reports?q=${encodeURIComponent('江湾测试')}&webDriverOnly=1`, {
      headers: { 'X-Admin-Secret': 'test-secret-5g2' },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.ok, true);
    assert.equal(listJson.count, 1);
    assert.equal(listJson.reports[0].reportId, up1.reportId);
    assert.equal(listJson.reports[0].submitterName, '江湾测试');
    assert.equal(listJson.reports[0].hasOfficialWebDriver, true);

    const detailRes = await fetch(`${baseUrl}/api/probe-reports/${up1.reportId}`, {
      headers: { 'X-Admin-Secret': 'test-secret-5g2' },
    });
    assert.equal(detailRes.status, 200);
    const detailText = await detailRes.text();
    assert.equal(detailText.includes('SERVER-MUST-STRIP-SN'), false);
    assert.equal(detailText.includes('SHORT-SN-999'), false);
    assert.equal(detailText.includes('C:\\Users\\Tester'), false);
    assert.equal(detailText.includes('serverResanitized'), true);

    // 5. Over-512KB payload returns 413
    const hugeRes = await fetch(`${baseUrl}/api/probe-reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.99',
      },
      body: JSON.stringify({
        schemaVersion: 'openflux-probe-v1',
        pad: 'A'.repeat(530 * 1024),
      }),
    });
    assert.equal(hugeRes.status, 413);

    // 6. Rate limit enforcement: 2 more succeed, 4th returns 429
    const r2 = await fetch(`${baseUrl}/api/probe-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'openflux-probe-v1', devices: [] }),
    });
    const r3 = await fetch(`${baseUrl}/api/probe-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'openflux-probe-v1', devices: [] }),
    });
    const r4 = await fetch(`${baseUrl}/api/probe-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schemaVersion: 'openflux-probe-v1', devices: [] }),
    });
    assert.equal(r2.status, 201);
    assert.equal(r3.status, 201);
    assert.equal(r4.status, 429);
    assert.ok(r4.headers.get('retry-after'));

    // 7. Auto-rotation caps stored report count at probeMaxStoredReports (4)
    const rot1 = await fetch(`${baseUrl}/api/probe-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.1' },
      body: JSON.stringify({ schemaVersion: 'openflux-probe-v1', devices: [] }),
    });
    const rot2 = await fetch(`${baseUrl}/api/probe-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.2' },
      body: JSON.stringify({ schemaVersion: 'openflux-probe-v1', devices: [] }),
    });
    assert.equal(rot1.status, 201);
    assert.equal(rot2.status, 201);

    const afterRot = await (
      await fetch(`${baseUrl}/api/probe-reports`, {
        headers: { 'X-Admin-Secret': 'test-secret-5g2' },
      })
    ).json();
    assert.equal(afterRot.total, 4);

    // 8. Batch delete skips invalid IDs and removes valid IDs
    const batchTarget = afterRot.reports[0].reportId;
    const batchRes = await fetch(`${baseUrl}/api/probe-reports/batch-delete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'test-secret-5g2',
      },
      body: JSON.stringify({ ids: [batchTarget, '../bad'] }),
    });
    assert.equal(batchRes.status, 200);
    const batchJson = await batchRes.json();
    assert.deepEqual(batchJson.deletedIds, [batchTarget]);
    assert.equal(batchJson.skippedIds.length, 1);
    assert.equal(batchJson.total, 3);

    // 9. Single delete removes one more
    const singleTarget = afterRot.reports[1].reportId;
    const delRes = await fetch(`${baseUrl}/api/probe-reports/${singleTarget}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Secret': 'test-secret-5g2' },
    });
    assert.equal(delRes.status, 200);
    const afterDel = await (
      await fetch(`${baseUrl}/api/probe-reports`, {
        headers: { 'X-Admin-Secret': 'test-secret-5g2' },
      })
    ).json();
    assert.equal(afterDel.total, 2);

    // 10. Status HTML renders cleanly without emoji
    const statusHtml = await (await fetch(`${baseUrl}/`)).text();
    assert.match(statusHtml, /OpenFlux Hub 硬件探测暂存服务/);
    assert.doesNotMatch(statusHtml, /\p{Extended_Pictographic}/u);
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('probe-sync-desktop core & local HTTP app: incremental pull, shim generation, cleanup, bundle & import', { skip: !HAS_EXTERNAL_RELAY ? 'probe-sync-desktop not included in public repo' : false }, async () => {
  const tmpDir = makeTempDir('openflux-sync-');
  const inboxDir = path.join(tmpDir, 'probe-inbox');
  const configPath = path.join(tmpDir, 'sync-config.json');
  const { app: relay, baseUrl: relayUrl } = await startProbeServer(tmpDir, {
    probeRateLimitPerHour: 20,
    probeMaxStoredReports: 20,
  });

  const desktop = createSyncDesktopApp({
    configPath,
    defaultInboxDir: inboxDir,
    port: 0,
  });
  await new Promise((resolve) => desktop.server.listen(0, '127.0.0.1', resolve));
  const desktopAddr = desktop.server.address();
  const desktopUrl = `http://127.0.0.1:${desktopAddr.port}`;

  try {
    const mocks = buildMockProbeDevices();
    const reportWithWd = buildAiReadyProbeReport({
      devices: [mocks[0]],
      webDriverMeta: {
        hasOfficialWebDriver: true,
        reportedBrand: 'MCHOSE',
        reportedModel: 'God 60',
        officialWebDriverUrl: 'https://hub.example.com/god60',
      },
    });
    const reportPlain = buildAiReadyProbeReport({
      devices: [mocks[1]],
    });

    const u1 = await uploadProbeReport({
      report: reportWithWd,
      endpointUrl: `${relayUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    const u2 = await uploadProbeReport({
      report: reportPlain,
      endpointUrl: `${relayUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    assert.equal(u1.ok && u2.ok, true);

    // 1. First incremental sync pulls both reports and writes shim script for web-driver report
    const sync1 = await syncFromCloud({
      serverUrl: relayUrl,
      adminSecret: 'test-secret-5g2',
      inboxDir,
      deleteRemoteAfterSync: false,
    });
    assert.equal(sync1.ok, true);
    assert.equal(sync1.newlyDownloaded, 2);
    assert.equal(sync1.skippedExisting, 0);
    assert.equal(sync1.remoteDeleted, 0);
    assert.equal(sync1.localTotal, 2);

    const localItems = listLocalInbox(inboxDir);
    assert.equal(localItems.length, 2);
    const wdItem = localItems.find((it) => it.reportId === u1.reportId);
    assert.ok(wdItem?.shimFileName, 'Web driver report must auto-generate shim script');
    const shimCode = fs.readFileSync(path.join(inboxDir, wdItem.shimFileName), 'utf8');
    assert.doesNotThrow(() => new vm.Script(shimCode), 'Generated shim script must be valid JS');

    // 2. Second sync skips existing files and cleanly deletes remote staging when requested
    const sync2 = await syncFromCloud({
      serverUrl: relayUrl,
      adminSecret: 'test-secret-5g2',
      inboxDir,
      deleteRemoteAfterSync: true,
    });
    assert.equal(sync2.ok, true);
    assert.equal(sync2.newlyDownloaded, 0);
    assert.equal(sync2.skippedExisting, 2);
    assert.equal(sync2.remoteDeleted, 2);

    const remoteAfter = await (
      await fetch(`${relayUrl}/api/probe-reports`, {
        headers: { 'X-Admin-Secret': 'test-secret-5g2' },
      })
    ).json();
    assert.equal(remoteAfter.total, 0);

    // 3. Local bundle export aggregates both reports cleanly
    const bundleRes = buildBundleArchive({ inboxDir });
    assert.equal(bundleRes.ok, true);
    assert.equal(bundleRes.count, 2);
    assert.equal(fs.existsSync(bundleRes.bundlePath), true);

    // 4. Local import & desktop HTTP endpoints work smoothly
    const imp = importLocalReport({
      rawJson: JSON.stringify(buildAiReadyProbeReport({ devices: [mocks[2]] })),
      inboxDir,
    });
    assert.equal(imp.ok, true);
    assert.equal(imp.localTotal, 3);

    const cfgSave = await fetch(`${desktopUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serverUrl: relayUrl, adminSecret: 'test-secret-5g2' }),
    });
    assert.equal(cfgSave.status, 200);

    const statusRes = await (await fetch(`${desktopUrl}/api/status`)).json();
    assert.equal(statusRes.ok, true);
    assert.equal(statusRes.remote.reachable, true);
    assert.equal(statusRes.localItems.length, 3);

    const delLocal = deleteLocalReport({ reportId: imp.item.reportId, inboxDir });
    assert.equal(delLocal.ok, true);
    assert.equal(delLocal.localTotal, 2);

    const desktopHtml = await (await fetch(`${desktopUrl}/`)).text();
    assert.match(desktopHtml, /OpenFlux 硬件探测拉取工作台/);
    assert.doesNotMatch(desktopHtml, /\p{Extended_Pictographic}/u);
    assert.doesNotMatch(desktopHtml, /\b(?:alert|confirm|prompt)\s*\(/);
  } finally {
    await new Promise((resolve) => desktop.server.close(resolve));
    await new Promise((resolve) => relay.server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('standalone OpenFlux-Cloud-Workbench.exe replaces old EXE/bat and passes full probe + sponsor headless E2E', { skip: !HAS_EXTERNAL_RELAY ? 'probe-sync-desktop not included in public repo' : false }, async () => {
  const desktopDir = path.join(REPO_ROOT, 'tools/probe-sync-desktop');
  const exePath = path.join(desktopDir, 'OpenFlux-Cloud-Workbench.exe');
  const oldExePath = path.join(desktopDir, 'OpenFlux-Probe-Sync.exe');
  const legacyBatPath = path.join(desktopDir, '启动探测拉取工作台.bat');

  assert.equal(fs.existsSync(legacyBatPath), false, 'Legacy bat launcher must be removed');
  assert.equal(fs.existsSync(oldExePath), false, 'Old OpenFlux-Probe-Sync.exe must be removed');
  assert.equal(fs.existsSync(exePath), true, 'OpenFlux-Cloud-Workbench.exe must be built');
  const peHeader = fs.readFileSync(exePath).subarray(0, 2).toString('ascii');
  assert.equal(peHeader, 'MZ', 'EXE must start with valid MZ PE header');

  // Verify embedded UI & shim template contain zero emojis and zero native dialogs
  for (const rel of ['src/ui.html', 'src/webdriver-shim.template.js']) {
    const content = fs.readFileSync(path.join(desktopDir, rel), 'utf8');
    assert.doesNotMatch(content, /\p{Extended_Pictographic}/u, `${rel} must contain zero emojis`);
    assert.doesNotMatch(content, /(?<![\w$.])(?:alert|confirm|prompt)\s*\(/, `${rel} must not call alert/confirm/prompt`);
  }

  // Verify portable directory policy: always exeDir\probe-inbox, no AppData config scatter
  const csSrc = fs.readFileSync(path.join(desktopDir, 'src/Program.cs'), 'utf8');
  assert.equal(csSrc.includes('return Path.Combine(exeDir, "probe-inbox");'), true);
  assert.equal(csSrc.includes('SpecialFolder.ApplicationData'), false);
  assert.equal(csSrc.includes('Path.Combine(defaultInboxDir, "sync-config.json")'), true);

  const tmpDir = makeTempDir('openflux-exe-e2e-');
  const inboxDir = path.join(tmpDir, 'probe-inbox');
  const configPath = path.join(tmpDir, 'sync-config.json');
  const { app: relay, baseUrl: relayUrl } = await startProbeServer(tmpDir, {
    probeRateLimitPerHour: 20,
    probeMaxStoredReports: 20,
  });
  const sponsorApp = createAfdianServer({
    envPath: null,
    port: 0,
    host: '127.0.0.1',
    publicHost: '127.0.0.1',
    ADMIN_SECRET: 'sponsor-secret-3210',
    cachePath: path.join(tmpDir, 'sponsors-cache.json'),
    manualPath: path.join(tmpDir, 'manual-sponsors.json'),
    avatarsDir: path.join(tmpDir, 'avatars'),
    disableBackgroundTimer: true,
  });
  await new Promise((resolve) => sponsorApp.server.listen(0, '127.0.0.1', resolve));
  const sponsorUrl = `http://127.0.0.1:${sponsorApp.server.address().port}`;

  // Mock Tencent CNB OpenAPI server (Releases + 3-step pre-signed asset upload)
  const cnbReleases = new Map();
  const cnbUploaded = new Map();
  const cnbConfirmed = [];
  const cnbSawAuthOnPut = [];
  const cnbServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const rawBuf = Buffer.concat(chunks);
      const rawText = rawBuf.toString('utf8');
      const p = reqUrl.pathname;

      const send = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(obj));
      };

      // PUT pre-signed upload target
      if (req.method === 'PUT' && p.startsWith('/upload/')) {
        cnbSawAuthOnPut.push(Boolean(req.headers.authorization));
        const name = decodeURIComponent(p.slice('/upload/'.length));
        cnbUploaded.set(name, rawBuf);
        res.writeHead(200);
        res.end('ok');
        return;
      }

      // POST confirmation endpoint
      if (req.method === 'POST' && p.startsWith('/confirm/')) {
        cnbConfirmed.push(decodeURIComponent(p.slice('/confirm/'.length)));
        send(200, { ok: true });
        return;
      }

      // GET repo metadata
      if (req.method === 'GET' && /^\/[^/]+\/[^/]+$/.test(p)) {
        send(200, { path: p.slice(1), default_branch: 'main' });
        return;
      }

      // GET release by tag
      const getTagMatch = p.match(/^\/(.+)\/-\/releases\/tags\/([^/]+)$/);
      if (req.method === 'GET' && getTagMatch) {
        const tag = decodeURIComponent(getTagMatch[2]);
        if (cnbReleases.has(tag)) {
          send(200, cnbReleases.get(tag));
        } else {
          send(404, { errmsg: 'not found' });
        }
        return;
      }

      // POST create release
      const createRelMatch = p.match(/^\/(.+)\/-\/releases$/);
      if (req.method === 'POST' && createRelMatch) {
        const form = JSON.parse(rawText || '{}');
        const id = `rel-${cnbReleases.size + 1}`;
        const rel = { id, tag_name: form.tag_name, name: form.name, prerelease: Boolean(form.prerelease) };
        cnbReleases.set(form.tag_name, rel);
        send(201, rel);
        return;
      }

      // POST asset-upload-url
      const upUrlMatch = p.match(/^\/(.+)\/-\/releases\/([^/]+)\/asset-upload-url$/);
      if (req.method === 'POST' && upUrlMatch) {
        const form = JSON.parse(rawText || '{}');
        const relId = decodeURIComponent(upUrlMatch[2]);
        const key = `${relId}::${form.asset_name}`;
        const port = cnbServer.address().port;
        send(201, {
          upload_url: `http://127.0.0.1:${port}/upload/${encodeURIComponent(key)}`,
          verify_url: `/confirm/tok/${encodeURIComponent(key)}`,
          expires_in_sec: 300,
        });
        return;
      }

      if (req.method === 'HEAD') {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': '128' });
        res.end();
        return;
      }

      send(404, { errmsg: 'unhandled: ' + p });
    });
  });
  await new Promise((resolve) => cnbServer.listen(0, '127.0.0.1', resolve));
  const cnbUrl = `http://127.0.0.1:${cnbServer.address().port}`;

  // Mock GitHub Contents API server
  const ghFiles = new Map();
  const ghServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const rawText = Buffer.concat(chunks).toString('utf8');
      const p = reqUrl.pathname;
      const send = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(obj));
      };

      if (req.method === 'GET' && /^\/repos\/[^/]+\/[^/]+$/.test(p)) {
        send(200, { full_name: p.slice('/repos/'.length), default_branch: 'main' });
        return;
      }

      const contentMatch = p.match(/^\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/);
      if (contentMatch) {
        const relPath = decodeURIComponent(contentMatch[1]);
        if (req.method === 'GET') {
          if (ghFiles.has(relPath)) {
            send(200, { sha: 'sha-existing-' + relPath.length });
          } else {
            send(404, { message: 'Not Found' });
          }
          return;
        }
        if (req.method === 'PUT') {
          const body = JSON.parse(rawText || '{}');
          ghFiles.set(relPath, Buffer.from(body.content || '', 'base64'));
          send(200, { content: { path: relPath } });
          return;
        }
      }

      send(404, { message: 'unhandled: ' + p });
    });
  });
  await new Promise((resolve) => ghServer.listen(0, '127.0.0.1', resolve));
  const ghUrl = `http://127.0.0.1:${ghServer.address().port}`;

  const child = spawn(
    exePath,
    ['--headless', '--port', '0', '--config', configPath, '--inbox', inboxDir],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const exeUrl = await new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Timed out waiting for OpenFlux-Probe-Sync.exe startup. stdout=${stdout} stderr=${stderr}`));
    }, 8000);
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
      const m = stdout.match(/OPENFLUX_SYNC_URL=(http:\/\/127\.0\.0\.1:\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('exit', (code) => {
      if (!stdout.includes('OPENFLUX_SYNC_URL=')) {
        clearTimeout(timer);
        reject(new Error(`EXE exited prematurely with code ${code}: ${stderr}`));
      }
    });
  });

  const exitPromise = new Promise((resolve) => child.once('exit', (code) => resolve(code)));

  try {
    // 1. Embedded HTML renders cleanly with unified workbench modules (CNB + GitHub)
    const html = await (await fetch(`${exeUrl}/`)).text();
    assert.match(html, /OpenFlux 开发者云端工作台/);
    assert.match(html, /赞助者管理/);
    assert.match(html, /云端发布/);
    assert.match(html, /腾讯云 CNB/);
    assert.match(html, /cnb\.cool/);
    assert.match(html, /更改保存目录/);

    // 2. Seed cloud relay with 2 reports (one with official web driver)
    const mocks = buildMockProbeDevices();
    const u1 = await uploadProbeReport({
      report: buildAiReadyProbeReport({
        devices: [mocks[0]],
        submitterName: '群友阿明',
        webDriverMeta: {
          hasOfficialWebDriver: true,
          reportedBrand: 'MCHOSE',
          reportedModel: 'God 60',
          officialWebDriverUrl: 'https://hub.example.com/god60',
        },
      }),
      endpointUrl: `${relayUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    const u2 = await uploadProbeReport({
      report: buildAiReadyProbeReport({ devices: [mocks[1]] }),
      endpointUrl: `${relayUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    assert.equal(u1.ok && u2.ok, true);

    // 3. Configure EXE via HTTP API
    const cfgRes = await fetch(`${exeUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serverUrl: relayUrl,
        adminSecret: 'test-secret-5g2',
        deleteRemoteAfterSync: false,
      }),
    });
    assert.equal(cfgRes.status, 200);

    const status1 = await (await fetch(`${exeUrl}/api/status`)).json();
    assert.equal(status1.ok, true);
    assert.equal(status1.remote.reachable, true);
    assert.equal(status1.remote.probeReportCount, 2);

    // 4. First incremental sync pulls both reports and generates valid shim script
    const sync1 = await (
      await fetch(`${exeUrl}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
    ).json();
    assert.equal(sync1.ok, true);
    assert.equal(sync1.newlyDownloaded, 2);
    assert.equal(sync1.skippedExisting, 0);
    assert.equal(sync1.remoteDeleted, 0);

    const localDetail = await (await fetch(`${exeUrl}/api/local-reports/${u1.reportId}`)).json();
    assert.equal(localDetail.ok, true);
    assert.equal(localDetail.meta.submitterName, '群友阿明');
    assert.ok(localDetail.shimCode && localDetail.shimCode.includes('__OPENFLUX_MOCK_LOG__'));
    assert.doesNotThrow(() => new vm.Script(localDetail.shimCode), 'EXE-generated shim must be valid JS');

    // 5. Second sync with deleteRemoteAfterSync skips existing and cleans cloud relay
    const sync2 = await (
      await fetch(`${exeUrl}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteRemoteAfterSync: true }),
      })
    ).json();
    assert.equal(sync2.ok, true);
    assert.equal(sync2.newlyDownloaded, 0);
    assert.equal(sync2.skippedExisting, 2);
    assert.equal(sync2.remoteDeleted, 2);

    const remoteAfter = await (
      await fetch(`${relayUrl}/api/probe-reports`, {
        headers: { 'X-Admin-Secret': 'test-secret-5g2' },
      })
    ).json();
    assert.equal(remoteAfter.total, 0);

    // 6. Import, SparkLink deep report auto-unpack, bundle export, and local delete
    const imp = await (
      await fetch(`${exeUrl}/api/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawJson: JSON.stringify(buildAiReadyProbeReport({ devices: [mocks[2]] })),
        }),
      })
    ).json();
    assert.equal(imp.ok, true);
    assert.equal(imp.localTotal, 3);

    const spMock = mocks.find((d) => d.productId === 0x3009);
    const spDeep = buildMockSparklinkDeepProbeResult(spMock);
    const spReport = buildAiReadyProbeReport({
      devices: [spMock],
      submitterName: '星闪测试',
      sparklinkDeepData: spDeep,
    });
    const spUpload = await uploadProbeReport({
      report: spReport,
      endpointUrl: `${relayUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    assert.equal(spUpload.ok, true, spUpload.error);

    const syncSp = await (
      await fetch(`${exeUrl}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteRemoteAfterSync: true }),
      })
    ).json();
    assert.equal(syncSp.ok, true);
    assert.equal(syncSp.newlyDownloaded, 1);

    const spDetail = await (await fetch(`${exeUrl}/api/local-reports/${spUpload.reportId}`)).json();
    assert.equal(spDetail.ok, true);
    assert.equal(spDetail.meta.reportKind, 'sparklink-deep');
    assert.ok(spDetail.meta.pcbFileName.includes('_PCB_'), 'EXE must auto-unpack PCB adapter JSON');
    assert.ok(spDetail.meta.axisFileName.includes('_AXIS_'), 'EXE must auto-unpack AXIS catalog JSON');
    const pcbPath = path.join(inboxDir, spDetail.meta.pcbFileName);
    const axisPath = path.join(inboxDir, spDetail.meta.axisFileName);
    assert.equal(fs.existsSync(pcbPath), true);
    assert.equal(fs.existsSync(axisPath), true);
    const pcbJson = JSON.parse(fs.readFileSync(pcbPath, 'utf8'));
    const axisJson = JSON.parse(fs.readFileSync(axisPath, 'utf8'));
    assert.equal(pcbJson.meta.snIncluded, false);
    assert.equal(axisJson.format, 'sparklink-axis-catalog');
    assert.equal(fs.readFileSync(pcbPath, 'utf8').includes('REAL-SPARKLINK-SN-SECRET'), false);

    // Confirm unpacked *_PCB_* / *_AXIS_* files are NOT double-counted in list
    const listAfterSp = await (await fetch(`${exeUrl}/api/local-reports`)).json();
    assert.equal(listAfterSp.items.length, 4);

    // Deleting the SparkLink report must also remove unpacked PCB/AXIS files
    const delSp = await (
      await fetch(`${exeUrl}/api/local-reports/${spUpload.reportId}`, { method: 'DELETE' })
    ).json();
    assert.equal(delSp.ok, true);
    assert.equal(fs.existsSync(pcbPath), false);
    assert.equal(fs.existsSync(axisPath), false);

    const bundle = await (
      await fetch(`${exeUrl}/api/export-bundle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
    ).json();
    assert.equal(bundle.ok, true);
    assert.equal(bundle.count, 3);
    assert.equal(fs.existsSync(bundle.bundlePath), true);

    const del = await (
      await fetch(`${exeUrl}/api/local-reports/${imp.item.reportId}`, { method: 'DELETE' })
    ).json();
    assert.equal(del.ok, true);
    assert.equal(del.localTotal, 2);

    // 6.5. Unified Sponsor Management E2E via EXE proxy (3210) + CNB config persistence
    const spCfgRes = await fetch(`${exeUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsorServerUrl: sponsorUrl,
        sponsorAdminSecret: 'wrong-secret',
        cnbApiBase: 'https://api.cnb.cool/',
        cnbRepoSlug: 'OpenFlux-Hub/extension-registry',
        cnbBranch: 'main',
        cnbToken: 'cnb-test-token',
      }),
    });
    assert.equal(spCfgRes.status, 200);
    const savedCfg = await (await fetch(`${exeUrl}/api/config`)).json();
    assert.equal(savedCfg.cnbApiBase, 'https://api.cnb.cool');
    assert.equal(savedCfg.cnbRepoSlug, 'OpenFlux-Hub/extension-registry');
    assert.equal(savedCfg.cnbBranch, 'main');
    assert.equal(savedCfg.cnbToken, 'cnb-test-token');

    const statusWithSponsor = await (await fetch(`${exeUrl}/api/status`)).json();
    assert.equal(statusWithSponsor.sponsorRemote.reachable, true);

    const spStatus1 = await (await fetch(`${exeUrl}/api/sponsors/status`)).json();
    assert.equal(spStatus1.ok, true);
    assert.equal(spStatus1.reachable, true);

    const forbiddenRes = await fetch(`${exeUrl}/api/sponsors/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Unauthorized', channel: 'wechat' }),
    });
    assert.equal(forbiddenRes.status, 403);

    // Fix secret and run avatar upload + create + update + delete
    await fetch(`${exeUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsorServerUrl: sponsorUrl,
        sponsorAdminSecret: 'sponsor-secret-3210',
      }),
    });

    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const avRes = await fetch(`${exeUrl}/api/sponsors/avatar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: tinyPngDataUrl }),
    });
    assert.equal(avRes.status, 200);
    const avJson = await avRes.json();
    assert.equal(avJson.ok, true);
    assert.match(avJson.avatar, /^\/avatars\/[a-f0-9]{16}\.png$/);
    const avImgRes = await fetch(avJson.fullUrl);
    assert.equal(avImgRes.status, 200);

    const createSpRes = await fetch(`${exeUrl}/api/sponsors/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '工作台测试赞助者',
        channel: 'wechat',
        planName: '微信赞赏',
        amount: 28.88,
        pinned: false,
        avatar: avJson.avatar,
      }),
    });
    assert.equal(createSpRes.status, 200);
    const createSpJson = await createSpRes.json();
    assert.equal(createSpJson.ok, true);
    const createdId = createSpJson.sponsor.id;
    assert.ok(createdId);

    const spStatus2 = await (await fetch(`${exeUrl}/api/sponsors/status`)).json();
    assert.equal(spStatus2.manualSponsors.length, 1);
    assert.equal(spStatus2.sponsors.length, 1);
    assert.equal(spStatus2.manualSponsors[0].avatar, avJson.avatar);

    const updateSpRes = await fetch(`${exeUrl}/api/sponsors/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: createdId,
        name: '工作台测试赞助者',
        channel: 'wechat',
        planName: '置顶致谢',
        amount: 66.66,
        pinned: true,
        avatar: avJson.avatar,
      }),
    });
    assert.equal(updateSpRes.status, 200);
    const updateSpJson = await updateSpRes.json();
    assert.equal(updateSpJson.sponsor.pinned, true);
    assert.equal(updateSpJson.sponsor.planName, '置顶致谢');

    const delSpRes = await fetch(`${exeUrl}/api/sponsors/manual/${encodeURIComponent(createdId)}`, {
      method: 'DELETE',
    });
    assert.equal(delSpRes.status, 200);
    const delSpJson = await delSpRes.json();
    assert.equal(delSpJson.manualCount, 0);

    // 6.8. Step 2 Cloud Release Center E2E (CNB 3-step upload + GitHub Contents + .spkdb build)
    await fetch(`${exeUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cnbApiBase: cnbUrl,
        cnbRepoSlug: 'OpenFlux-Hub/openflux-hub',
        cnbBranch: 'main',
        cnbToken: 'cnb-e2e-token',
        githubApiBase: ghUrl,
        githubOwner: 'OpenFlux-Hub',
        githubRepo: 'openflux-hub',
        githubToken: 'gh-e2e-token',
      }),
    });

    const repoTest = await (
      await fetch(`${exeUrl}/api/release/test-repos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
    ).json();
    assert.equal(repoTest.ok, true);
    assert.equal(repoTest.cnb.ok, true);
    assert.equal(repoTest.github.ok, true);

    const dbSourceDir = path.join(tmpDir, 'mock_device_db');
    fs.mkdirSync(dbSourceDir, { recursive: true });
    fs.writeFileSync(
      path.join(dbSourceDir, 'Test_KB_0x1CA6_0x3009.json'),
      JSON.stringify({
        meta: { isSparklinkDevice: true },
        hardwareFingerprint: { vendorIdHex: '0x1CA6', productIdHex: '0x3009', vendorIdDec: 0x1ca6, productIdDec: 0x3009, brandName: 'TestBrand' },
        deviceProfile: { model: 'Su66Max', brand: 'TestBrand', vendorId: 0x1ca6, productId: 0x3009 },
      }),
      'utf8'
    );
    const axisSourcePath = path.join(tmpDir, 'axis_database.json');
    fs.writeFileSync(
      axisSourcePath,
      JSON.stringify({
        categories: [{ type_name: '佳达隆', axes: [{ name: '磁玉 Pro' }, { name: '万磁王' }] }],
      }),
      'utf8'
    );

    const spkdbOut = path.join(tmpDir, 'exported.spkdb');
    const expRes = await (
      await fetch(`${exeUrl}/api/release/export-spkdb`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dbSourcePath: dbSourceDir,
          axisSourcePath,
          libVersion: '2026.12.28.1',
          outPath: spkdbOut,
        }),
      })
    ).json();
    assert.equal(expRes.ok, true);
    assert.equal(expRes.totalDevices, 1);
    assert.equal(expRes.totalAxes, 2);
    assert.equal(fs.readFileSync(spkdbOut).subarray(0, 2).toString('ascii'), 'PK');

    const pubDb = await (
      await fetch(`${exeUrl}/api/release/publish-db`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dbSourcePath: dbSourceDir,
          axisSourcePath,
          libVersion: '2026.12.28.1',
          changelog: 'E2E DB publish',
          cnbTag: 'database-latest',
          targets: ['cnb', 'github'],
        }),
      })
    ).json();
    assert.equal(pubDb.ok, true, JSON.stringify(pubDb));
    assert.equal(pubDb.results.cnb.ok, true);
    assert.equal(pubDb.results.github.ok, true);
    assert.equal(cnbSawAuthOnPut.every((v) => v === false), true, 'Pre-signed PUT must NOT send Authorization header');
    assert.equal(ghFiles.has('database/device_database.spkdb'), true);
    assert.equal(ghFiles.has('database/axis_database.json'), true);
    assert.equal(ghFiles.has('database/manifest.json'), true);
    const dbDistManifest = JSON.parse(
      fs.readFileSync(path.join(inboxDir, 'dist_cloud/database/manifest.json'), 'utf8')
    );
    assert.equal(dbDistManifest.libVersion, '2026.12.28.1');
    assert.equal(dbDistManifest.totalDevices, 1);
    assert.equal(dbDistManifest.totalAxes, 2);

    const dummyExe = path.join(tmpDir, 'OpenFlux-Hub_Setup_v1.2.1.exe');
    fs.writeFileSync(dummyExe, Buffer.from('MZ-DUMMY-INSTALLER'));

    const pubRel = await (
      await fetch(`${exeUrl}/api/release/publish-app`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'release',
          appVersion: '1.2.1',
          buildTimeCode: '26.12.28',
          changelog: 'Stable E2E',
          installerPath: dummyExe,
          targets: ['cnb', 'github'],
        }),
      })
    ).json();
    assert.equal(pubRel.ok, true, JSON.stringify(pubRel));
    assert.equal(cnbReleases.has('v1.2.1'), true);
    assert.equal(cnbReleases.has('channel-software'), true);
    assert.equal(ghFiles.has('software/manifest.json'), true);
    assert.match(pubRel.appDownloadUrl, /cnb\.cool\/OpenFlux-Hub\/openflux-hub\/-\/releases\/download\/v1\.2\.1\//);

    const pubBeta = await (
      await fetch(`${exeUrl}/api/release/publish-app`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'beta',
          appVersion: 'beta0.26.12.28',
          buildTimeCode: '26.12.28',
          changelog: 'Beta E2E',
          targets: ['cnb', 'github'],
        }),
      })
    ).json();
    assert.equal(pubBeta.ok, true, JSON.stringify(pubBeta));
    assert.equal(cnbReleases.has('channel-beta'), true);
    assert.equal(ghFiles.has('software(beta)/manifest.json'), true);

    const urlCheck = await (
      await fetch(`${exeUrl}/api/release/test-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: `${cnbUrl}/probe-head` }),
      })
    ).json();
    assert.equal(urlCheck.reachable, true);
    assert.equal(urlCheck.statusCode, 200);
    assert.ok(cnbConfirmed.length >= 6, 'All CNB uploaded assets must be confirmed');

    // 7. Graceful shutdown returns exit code 0
    const shut = await fetch(`${exeUrl}/api/shutdown`, { method: 'POST' });
    assert.equal(shut.status, 200);
    const exitCode = await Promise.race([
      exitPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('EXE failed to exit within 5s')), 5000)),
    ]);
    assert.equal(exitCode, 0);
  } finally {
    if (child.exitCode === null) {
      child.kill();
      await exitPromise.catch(() => {});
    }
    await new Promise((resolve) => ghServer.close(resolve));
    await new Promise((resolve) => cnbServer.close(resolve));
    await new Promise((resolve) => sponsorApp.server.close(resolve));
    await new Promise((resolve) => relay.server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('server-probe Windows scripts are pure ASCII with strict CRLF', { skip: !HAS_EXTERNAL_RELAY ? 'server-probe not included in public repo' : false }, () => {
  const dir = path.join(REPO_ROOT, 'server-probe');
  const scripts = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.bat') || name.endsWith('.vbs'));
  assert.ok(scripts.length >= 1, `Expected launcher scripts in ${dir}`);
  for (const name of scripts) {
    const raw = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.doesNotMatch(raw, /[^\x00-\x7F]/, `${name} must be pure ASCII`);
    assert.doesNotMatch(raw, /(?<!\r)\n/, `${name} must use Windows CRLF`);
  }
});

test('Unified bug & device feedback pipeline: sanitize, cloud upload, feedbackOnly filter, workbench unpacks log+shim, and GitHub URL builder', { skip: !HAS_EXTERNAL_RELAY ? 'server-probe/probe-sync-desktop not included in public repo' : false }, async () => {
  const mocks = buildMockProbeDevices();
  const sampleDev = mocks[0];

  // 1. Driver-only feedback report (no device, with path-laden logs)
  const driverReport = buildFeedbackReport({
    appVersion: 'V1.2.0',
    libVersion: '2026.12.29',
    feedbackCategory: 'driver-ui',
    submitterName: '小明',
    description: '深色模式下弹窗阴影略重 C:\\Users\\Alice\\shot.png',
    diagnosticLogText: 'ERR at C:\\Users\\Alice\\AppData\\app.log\nLine2 ok',
    includeLogs: true,
    includeVirtualMock: true,
  });
  assert.equal(driverReport.reportKind, 'bug-feedback');
  assert.equal(driverReport.feedback.category, 'driver-ui');
  assert.equal(driverReport.feedback.hasLogs, true);
  assert.equal(driverReport.feedback.hasVirtualMock, false);
  assert.equal(JSON.stringify(driverReport).includes('C:\\Users\\Alice'), false);

  // 2. Device-bug feedback report with probed device + virtual mock + logs
  const deviceReport = buildFeedbackReport({
    appVersion: 'V1.2.0',
    libVersion: '2026.12.29',
    feedbackCategory: 'device-bug',
    submitterName: '阿杰',
    deviceModelInput: 'GT 75',
    description: '2.4G 模式下侧灯同步偶发闪烁',
    probedDevices: [sampleDev],
    diagnosticLogText: '[WARN] HID timeout on write\n[INFO] Retry succeeded',
    includeLogs: true,
    includeVirtualMock: true,
  });
  assert.equal(deviceReport.reportKind, 'bug-feedback');
  assert.equal(deviceReport.feedback.category, 'device-bug');
  assert.equal(deviceReport.feedback.deviceModel, 'GT 75');
  assert.equal(deviceReport.feedback.hasVirtualMock, true);
  assert.equal(deviceReport.webDriverSimulation.virtualHidDevices.length, 1);

  // 3. GitHub Issue URL builder includes device table, ticket ID, log excerpt, and caps URL length
  const gh = buildGitHubFeedbackIssueUrl({
    feedbackCategory: 'device-bug',
    description: '2.4G 模式下侧灯同步偶发闪烁',
    deviceModel: 'GT 75',
    probedDevices: [sampleDev],
    reportId: deviceReport.reportId,
    appVersion: 'V1.2.0',
    libVersion: '2026.12.29',
    diagnosticLogText: '[WARN] HID timeout\n'.repeat(20),
    includeLogs: true,
    includeVirtualMock: true,
  });
  assert.ok(gh.title.includes('[设备反馈]') && gh.title.includes('GT 75'));
  assert.ok(gh.body.includes(deviceReport.reportId));
  assert.ok(gh.body.includes(sampleDev.vendorIdHex));
  assert.ok(gh.url.length <= 5600, `GitHub issue URL too long: ${gh.url.length}`);

  const ghLong = buildGitHubFeedbackIssueUrl({
    feedbackCategory: 'driver-ui',
    description: '长描述 '.repeat(600),
    diagnosticLogText: 'ERR log line '.repeat(400),
    includeLogs: true,
  });
  assert.equal(ghLong.truncated, true);
  assert.ok(ghLong.url.length <= 5600);

  // 4. E2E cloud relay upload -> feedbackOnly list -> desktop sync unpacks log + shim
  const tmpDir = makeTempDir('openflux-feedback-');
  const inboxDir = path.join(tmpDir, 'inbox');
  const { app, baseUrl } = await startProbeServer(tmpDir);
  try {
    const upDrv = await uploadProbeReport({
      report: driverReport,
      endpointUrl: `${baseUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    const upDev = await uploadProbeReport({
      report: deviceReport,
      endpointUrl: `${baseUrl}/api/probe-reports`,
      consentConfirmed: true,
    });
    assert.equal(upDrv.ok, true);
    assert.equal(upDev.ok, true);

    const listRes = await fetch(`${baseUrl}/api/probe-reports?feedbackOnly=1&q=${encodeURIComponent('侧灯')}`, {
      headers: { 'X-Admin-Secret': 'test-secret-5g2' },
    });
    const listJson = await listRes.json();
    assert.equal(listJson.ok, true);
    assert.equal(listJson.count, 1);
    assert.equal(listJson.reports[0].reportKind, 'bug-feedback');
    assert.equal(listJson.reports[0].feedbackCategory, 'device-bug');
    assert.equal(listJson.reports[0].hasLogs, true);
    assert.equal(listJson.reports[0].hasVirtualMock, true);

    const syncRes = await syncFromCloud({
      serverUrl: baseUrl,
      adminSecret: 'test-secret-5g2',
      inboxDir,
      deleteRemoteAfterSync: false,
    });
    assert.equal(syncRes.ok, true);
    assert.equal(syncRes.newlyDownloaded, 2);

    const local = listLocalInbox(inboxDir);
    const devMeta = local.find((it) => it.reportId === upDev.reportId);
    assert.ok(devMeta);
    assert.equal(devMeta.feedbackCategory, 'device-bug');
    assert.ok(devMeta.logFileName && fs.existsSync(path.join(inboxDir, devMeta.logFileName)));
    assert.ok(devMeta.shimFileName && fs.existsSync(path.join(inboxDir, devMeta.shimFileName)));

    const drvMeta = local.find((it) => it.reportId === upDrv.reportId);
    assert.ok(drvMeta && drvMeta.fileName.includes('_FEEDBACK_'));
    assert.ok(drvMeta.logFileName && fs.existsSync(path.join(inboxDir, drvMeta.logFileName)));
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 5. Physical-device grouping: merge duplicate interfaces, best tier, peripherals sorted ahead of system/I2C
  const grouped = groupProbedFeedbackDevices([
    {
      vendorId: 0x093a,
      productId: 0x0255,
      vendorIdHex: '0x093A',
      productIdHex: '0x0255',
      productName: 'HIDI2C Device',
      deviceRole: 'primary',
      hasSystemInputOnly: true,
      triage: { tier: 'L2' },
    },
    {
      vendorId: 0x3837,
      productId: 0x302d,
      vendorIdHex: '0x3837',
      productIdHex: '0x302D',
      productName: 'GT 75',
      deviceRole: 'unknown',
      hasSystemInputOnly: false,
      triage: { tier: 'L2' },
    },
    {
      vendorId: 0x3837,
      productId: 0x302d,
      vendorIdHex: '0x3837',
      productIdHex: '0x302D',
      productName: 'GT 75',
      deviceRole: 'primary',
      hasSystemInputOnly: false,
      triage: { tier: 'L1' },
    },
    {
      vendorId: 0xc019,
      productId: 0xb300,
      vendorIdHex: '0xC019',
      productIdHex: '0xB300',
      productName: 'HM HubX',
      deviceRole: 'receiver',
      hasSystemInputOnly: false,
      triage: { tier: 'L2' },
    },
  ]);
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].productName, 'GT 75');
  assert.equal(grouped[0].interfaceCount, 2);
  assert.equal(grouped[0].interfaces.length, 2);
  assert.equal(grouped[0].tier, 'L1');
  assert.equal(grouped[0].deviceRole, 'primary');
  assert.equal(grouped[0].isSystemLike, false);
  assert.equal(grouped[1].productName, 'HM HubX');
  assert.equal(grouped[2].productName, 'HIDI2C Device');
  assert.equal(grouped[2].isSystemLike, true);

  // 6. Static UI assertions: no leaked raw IP, zero emojis, modal picker, no auto-select-all, all test IDs present
  const modalSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/components/GlobalSettingsModal.jsx'), 'utf8');
  const uiHtmlSrc = fs.readFileSync(path.join(REPO_ROOT, 'tools/probe-sync-desktop/src/ui.html'), 'utf8');
  for (const marker of [
    'data-testid="feedback-submit-card"',
    'data-testid="feedback-category-switch"',
    'data-testid="feedback-device-model-input"',
    'data-testid="feedback-scan-hid-btn"',
    'data-testid="feedback-description-textarea"',
    'data-testid="feedback-cloud-submit-btn"',
    'data-testid="feedback-github-submit-btn"',
    'data-testid="feedback-receipt-card"',
    'data-testid="feedback-device-picker-modal"',
  ]) {
    assert.ok(modalSrc.includes(marker), `GlobalSettingsModal.jsx missing ${marker}`);
  }
  assert.equal(modalSrc.includes('setFeedbackSelectedSigs(new Set(merged.map'), false, 'Scan must not auto-select all devices');
  assert.ok(modalSrc.includes('groupProbedFeedbackDevices('), 'Feedback scan must group HID interfaces per physical device');
  const feedbackStart = modalSrc.indexOf("activeSection === 'feedback'");
  const feedbackEnd = modalSrc.indexOf("activeSection === 'updates'", feedbackStart);
  const feedbackBlock = feedbackStart >= 0 ? modalSrc.slice(feedbackStart, feedbackEnd > feedbackStart ? feedbackEnd : feedbackStart + 12000) : '';
  assert.equal(/\p{Extended_Pictographic}/u.test(feedbackBlock), false, 'Feedback block must contain zero emojis');
  assert.doesNotMatch(
    modalSrc,
    /\bhttps?:\/\/(?!127\.0\.0\.1\b|0\.0\.0\.0\b|10\.\d+\.\d+\.\d+\b|192\.168\.\d+\.\d+\b|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+\b)\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/,
    'Client feedback UI must not expose raw public server IP'
  );
  assert.ok(uiHtmlSrc.includes('data-filter="feedback"'));
  assert.ok(uiHtmlSrc.includes('btnCopyDiagLog'));
  assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(path.join(REPO_ROOT, 'server-probe/probe-server.mjs'), 'utf8')), false);
  assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(path.join(REPO_ROOT, 'source/src/services/hidProbeService.js'), 'utf8')), false);
});
