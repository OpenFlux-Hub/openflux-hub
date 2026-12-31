import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');
const WORKER_DIR = path.join(REPO_ROOT, 'tools/cf-api-proxy');
const WORKER_PATH = path.join(WORKER_DIR, 'worker.js');
const SERVER_AFDIAN_PATH = path.join(REPO_ROOT, 'server-afdian/afdian-server.mjs');
const HAS_CF_WORKER = fs.existsSync(WORKER_PATH);
const HAS_SERVER_AFDIAN = fs.existsSync(SERVER_AFDIAN_PATH);

const workerMod = HAS_CF_WORKER ? await import(pathToFileURL(WORKER_PATH).href) : null;
const serverMod = HAS_SERVER_AFDIAN ? await import(pathToFileURL(SERVER_AFDIAN_PATH).href) : null;
const worker = workerMod?.default;
const {
  AFDIAN_QUERY_SPONSOR_URL,
  AFDIAN_PING_URL,
  PROBE_MAX_BYTES,
  md5Hex,
  buildAfdianSign,
  constantTimeEqual,
  normalizeAfdianSponsors,
  normalizeManualSponsors,
  mergeSponsors,
  deepSanitizeProbePayload,
  isValidReportId,
  resetWorkerRateLimits,
} = workerMod || {};
const serverBuildAfdianSign = serverMod?.buildAfdianSign;

const EMOJI_RE = /\p{Extended_Pictographic}/u;

function createMockKv() {
  const store = new Map();
  const metaStore = new Map();
  return {
    store,
    async get(key, type = 'text') {
      if (!store.has(key)) return null;
      const val = store.get(key);
      if (type === 'arrayBuffer') {
        if (val instanceof ArrayBuffer) return val;
        if (ArrayBuffer.isView(val)) {
          return val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength);
        }
        return new TextEncoder().encode(String(val)).buffer;
      }
      return typeof val === 'string' ? val : new TextDecoder().decode(val);
    },
    async getWithMetadata(key, type = 'text') {
      const value = await this.get(key, type);
      return { value, metadata: metaStore.get(key) || null };
    },
    async put(key, value, options = {}) {
      store.set(key, value);
      if (options?.metadata) metaStore.set(key, options.metadata);
    },
    async delete(key) {
      store.delete(key);
      metaStore.delete(key);
    },
  };
}

function makeEnv(overrides = {}) {
  return {
    OPENFLUX_KV: createMockKv(),
    AFDIAN_USER_ID: 'uid_test_001',
    AFDIAN_TOKEN: 'tok_test_secret_xyz',
    ADMIN_SECRET: 'adm_strong_secret_999',
    AFDIAN_CREATOR_URL: 'https://afdian.com/a/openflux-test',
    CACHE_TTL_SEC: '1800',
    PROBE_MAX_STORED_REPORTS: '500',
    PROBE_RATE_LIMIT_PER_HOUR: '10',
    ...overrides,
  };
}

function req(urlPath, { method = 'GET', headers = {}, body } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (!init.headers['Content-Type'] && !init.headers['content-type']) {
      init.headers['Content-Type'] = 'application/json';
    }
  }
  return new Request(`https://api.openflux.work${urlPath}`, init);
}

test('md5Hex and buildAfdianSign match Node crypto and server-afdian byte-for-byte', { skip: !(HAS_CF_WORKER && HAS_SERVER_AFDIAN) ? 'cf-api-proxy or server-afdian not included in public repo' : false }, () => {
  const vectors = [
    '',
    'a',
    'abc',
    'message digest',
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    'OpenFlux Hub 爱发电同步测试 日本語',
    JSON.stringify({ page: 1, note: '赞助者' }),
  ];

  for (const input of vectors) {
    const expected = crypto.createHash('md5').update(input, 'utf8').digest('hex');
    assert.equal(md5Hex(input), expected, `MD5 mismatch for vector: ${input}`);
  }

  const signCases = [
    { token: 'abc123', userId: 'u_01', params: { page: 1 }, ts: 1735600000 },
    { token: '令牌_秘密', userId: '用户_88', params: '{"page":2,"tag":"测试"}', ts: 1735603600 },
  ];
  for (const c of signCases) {
    assert.equal(buildAfdianSign(c), serverBuildAfdianSign(c));
  }

  assert.equal(constantTimeEqual('secret-1', 'secret-1'), true);
  assert.equal(constantTimeEqual('secret-1', 'secret-2'), false);
  assert.equal(constantTimeEqual('short', 'much-longer'), false);
});

test('Afdian sync, manual sponsors, avatar upload/serve, ETag 304, and webhook idempotency', { skip: !HAS_CF_WORKER ? 'cf-api-proxy not included in public repo' : false }, async () => {
  resetWorkerRateLimits();
  let afdianQueryCalls = 0;
  let afdianPingCalls = 0;

  const mockFetch = async (url, init) => {
    const body = JSON.parse(init.body || '{}');
    assert.equal(body.user_id, 'uid_test_001');
    const expectedSign = buildAfdianSign({
      token: 'tok_test_secret_xyz',
      userId: 'uid_test_001',
      params: body.params,
      ts: body.ts,
    });
    assert.equal(body.sign, expectedSign);

    if (url === AFDIAN_QUERY_SPONSOR_URL) {
      afdianQueryCalls += 1;
      return new Response(
        JSON.stringify({
          ec: 200,
          em: '',
          data: {
            total_page: 1,
            list: [
              {
                user: {
                  user_id: 'afd_u1',
                  name: 'Alice',
                  avatar: 'https://pic1.afdiancdn.com/alice.png',
                },
                sponsor_plans: [{ name: '月度支持' }],
                all_sum_amount: '30.50',
                last_pay_time: 1735600000,
                sponsor_count: 2,
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url === AFDIAN_PING_URL) {
      afdianPingCalls += 1;
      return new Response(JSON.stringify({ ec: 200, em: '' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    throw new Error(`Unexpected upstream URL: ${url}`);
  };

  const env = makeEnv({ __FETCH_IMPL: mockFetch });

  // 1. Initial GET /api/sponsors fetches Afdian once and returns ETag
  const r1 = await worker.fetch(req('/api/sponsors'), env);
  assert.equal(r1.status, 200);
  const etag1 = r1.headers.get('etag');
  assert.match(etag1 || '', /^"[a-f0-9]{16}"$/);
  const d1 = await r1.json();
  assert.equal(d1.status, 'live');
  assert.equal(d1.totalCount, 1);
  assert.equal(d1.counts.afdian, 1);
  assert.equal(d1.sponsors[0].name, 'Alice');
  assert.equal(afdianQueryCalls, 1);

  // 2. Cached call hits KV without extra upstream query and honors If-None-Match -> 304
  const r304 = await worker.fetch(
    req('/api/sponsors', { headers: { 'If-None-Match': etag1 } }),
    env
  );
  assert.equal(r304.status, 304);
  assert.equal(afdianQueryCalls, 1);

  // 3. Upload valid PNG avatar with admin secret
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  const pngDataUrl = `data:image/png;base64,${Buffer.from(pngBytes).toString('base64')}`;
  const avRes = await worker.fetch(
    req('/api/manual-avatars', {
      method: 'POST',
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
      body: { dataUrl: pngDataUrl },
    }),
    env
  );
  assert.equal(avRes.status, 200);
  const avJson = await avRes.json();
  assert.match(avJson.avatar, /^\/avatars\/[a-f0-9]{16}\.png$/);

  const avGet = await worker.fetch(req(avJson.avatar), env);
  assert.equal(avGet.status, 200);
  assert.equal(avGet.headers.get('content-type'), 'image/png');
  assert.equal(new Uint8Array(await avGet.arrayBuffer()).length, pngBytes.length);

  // Reject bad magic bytes
  const fakePng = `data:image/png;base64,${Buffer.from('not-a-real-png-at-all').toString('base64')}`;
  const badAvRes = await worker.fetch(
    req('/api/manual-avatars', {
      method: 'POST',
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
      body: { dataUrl: fakePng },
    }),
    env
  );
  assert.equal(badAvRes.status, 400);

  // 4. Add manual sponsor with relative avatar -> expanded to full https://api.openflux.work/avatars/...
  const addRes = await worker.fetch(
    req('/api/manual-sponsors', {
      method: 'POST',
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
      body: {
        name: 'Bob',
        channel: 'wechat',
        planName: '微信赞赏',
        amount: 66,
        pinned: true,
        avatar: avJson.avatar,
      },
    }),
    env
  );
  assert.equal(addRes.status, 200);
  const addJson = await addRes.json();
  assert.equal(addJson.manualCount, 1);
  assert.equal(addJson.totalCount, 2);

  const r2 = await worker.fetch(req('/api/sponsors'), env);
  const d2 = await r2.json();
  assert.equal(d2.totalCount, 2);
  assert.equal(d2.counts.wechat, 1);
  assert.equal(d2.sponsors[0].name, 'Bob');
  assert.equal(d2.sponsors[0].avatar, `https://api.openflux.work${avJson.avatar}`);

  // 5. Delete manual sponsor
  const delRes = await worker.fetch(
    req(`/api/manual-sponsors/${encodeURIComponent(addJson.sponsor.id)}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
    }),
    env
  );
  assert.equal(delRes.status, 200);
  const delJson = await delRes.json();
  assert.equal(delJson.manualCount, 0);

  // 6. Webhook idempotency: first order refreshes once, duplicate order does not refresh again
  const waitTasks = [];
  const ctx = { waitUntil: (p) => waitTasks.push(p) };
  const wh1 = await worker.fetch(
    req('/api/afdian-webhook', {
      method: 'POST',
      body: { data: { order: { out_trade_no: 'ORD-001' } } },
    }),
    env,
    ctx
  );
  assert.equal(wh1.status, 200);
  assert.deepEqual(await wh1.json(), { ec: 200, em: '' });
  await Promise.all(waitTasks.splice(0));
  assert.equal(afdianQueryCalls, 2);

  const wh2 = await worker.fetch(
    req('/api/afdian-webhook', {
      method: 'POST',
      body: { data: { order: { out_trade_no: 'ORD-001' } } },
    }),
    env,
    ctx
  );
  assert.equal(wh2.status, 200);
  assert.deepEqual(await wh2.json(), { ec: 200, em: '' });
  await Promise.all(waitTasks.splice(0));
  assert.equal(afdianQueryCalls, 2);

  // 7. Unified /api/health?ping=1
  const hRes = await worker.fetch(req('/api/health?ping=1'), env);
  assert.equal(hRes.status, 200);
  const hJson = await hRes.json();
  assert.equal(hJson.ok, true);
  assert.equal(hJson.service, 'openflux-probe-relay');
  assert.equal(hJson.provider, 'afdian');
  assert.equal(hJson.kvBound, true);
  assert.equal(hJson.webhookHits, 2);
  assert.equal(hJson.duplicateHits, 1);
  assert.equal(hJson.ping.ok, true);
  assert.equal(afdianPingCalls, 1);

  // Helper parity check
  const merged = mergeSponsors(
    normalizeAfdianSponsors([{ user: { user_id: '1', name: 'A' }, all_sum_amount: 10 }]),
    normalizeManualSponsors([{ name: 'B', channel: 'alipay', amount: 20 }])
  );
  assert.equal(merged[0].name, 'B');
  assert.equal(merged[1].name, 'A');
});

test('Admin endpoints fail closed with 403 when ADMIN_SECRET is missing or wrong', { skip: !HAS_CF_WORKER ? 'cf-api-proxy not included in public repo' : false }, async () => {
  resetWorkerRateLimits();
  const protectedCalls = [
    () => req('/api/manual-sponsors', { method: 'POST', body: { name: 'X' } }),
    () => req('/api/manual-sponsors/manual_abc', { method: 'DELETE' }),
    () => req('/api/manual-avatars', { method: 'POST', body: { dataUrl: '' } }),
    () => req('/api/probe-reports'),
    () => req('/api/probe-reports/OF-20261230-ABCD'),
    () => req('/api/probe-reports/OF-20261230-ABCD', { method: 'DELETE' }),
    () => req('/api/probe-reports/batch-delete', { method: 'POST', body: { ids: [] } }),
  ];

  // Missing ADMIN_SECRET
  const envNoSecret = makeEnv({ ADMIN_SECRET: '' });
  for (const makeReq of protectedCalls) {
    const res = await worker.fetch(makeReq(), envNoSecret);
    assert.equal(res.status, 403);
  }

  // Wrong ADMIN_SECRET
  const envWithSecret = makeEnv();
  for (const makeReq of protectedCalls) {
    const r = makeReq();
    const res = await worker.fetch(
      new Request(r.url, {
        method: r.method,
        headers: {
          ...Object.fromEntries(r.headers.entries()),
          'X-Admin-Secret': 'wrong-secret',
        },
        body: r.method === 'GET' || r.method === 'DELETE' ? undefined : await r.text(),
      }),
      envWithSecret
    );
    assert.equal(res.status, 403);
  }
});

test('Hardware probe upload sanitization, 512KB cap, FIFO rotation, search, and deletion', { skip: !HAS_CF_WORKER ? 'cf-api-proxy not included in public repo' : false }, async () => {
  resetWorkerRateLimits();
  const env = makeEnv({ PROBE_MAX_STORED_REPORTS: '2', PROBE_RATE_LIMIT_PER_HOUR: '20' });

  // Pure helper sanitization check
  const dirty = deepSanitizeProbePayload({
    serialNumber: 'REAL-SN-12345',
    rawSerial: 'RAW-999',
    notes: 'saved at C:\\Users\\Alice\\Desktop\\dump.json and /Users/alice/test.log',
    nested: { sn: 'HIDDEN', ok: true },
  });
  assert.equal('serialNumber' in dirty, false);
  assert.equal('rawSerial' in dirty, false);
  assert.equal('sn' in dirty.nested, false);
  assert.equal(dirty.nested.ok, true);
  assert.ok(!dirty.notes.includes('Alice'));
  assert.ok(dirty.notes.includes('[REDACTED_PATH]'));

  assert.equal(isValidReportId('OF-20261230-ABCD'), true);
  assert.equal(isValidReportId('../etc/passwd'), false);

  // Oversized payload > 512 KB returns 413
  const oversized = JSON.stringify({ blob: 'x'.repeat(PROBE_MAX_BYTES + 100) });
  const r413 = await worker.fetch(
    req('/api/probe-reports', { method: 'POST', body: oversized }),
    env
  );
  assert.equal(r413.status, 413);

  // Upload 3 reports with maxStoredReports=2 -> oldest evicted via FIFO
  const uploadedIds = [];
  for (let i = 1; i <= 3; i += 1) {
    const res = await worker.fetch(
      req('/api/probe-reports', {
        method: 'POST',
        headers: { 'cf-connecting-ip': '203.0.113.10' },
        body: {
          reportKind: i === 2 ? 'bug-feedback' : 'generic-hid',
          reportedBrand: i === 3 ? 'Keychron' : 'MCHOSE',
          reportedModel: `Model-${i}`,
          serialNumber: `SECRET-SN-${i}`,
          fingerprint: { devices: [{ vendorId: 0x3837, productId: 0x3020 + i }] },
          hardwareChecklist: { notes: `C:\\Users\\Dev\\report-${i}.json` },
        },
      }),
      env
    );
    assert.equal(res.status, 201);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.equal(isValidReportId(json.reportId), true);
    assert.ok(json.storedCount <= 2);
    uploadedIds.push(json.reportId);
  }

  // First report evicted from KV and index
  const evicted = await worker.fetch(
    req(`/api/probe-reports/${uploadedIds[0]}`, {
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
    }),
    env
  );
  assert.equal(evicted.status, 404);

  // Admin list returns newest-first (Model-3, Model-2)
  const listRes = await worker.fetch(
    req('/api/probe-reports', { headers: { 'X-Admin-Secret': env.ADMIN_SECRET } }),
    env
  );
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json();
  assert.equal(listJson.total, 2);
  assert.equal(listJson.reports[0].reportedModel, 'Model-3');
  assert.equal(listJson.reports[1].reportedModel, 'Model-2');

  // Filter by feedbackOnly and search query q
  const fbRes = await worker.fetch(
    req('/api/probe-reports?feedbackOnly=1', { headers: { 'X-Admin-Secret': env.ADMIN_SECRET } }),
    env
  );
  const fbJson = await fbRes.json();
  assert.equal(fbJson.count, 1);
  assert.equal(fbJson.reports[0].reportId, uploadedIds[1]);

  const qRes = await worker.fetch(
    req('/api/probe-reports?q=keychron', { headers: { 'X-Admin-Secret': env.ADMIN_SECRET } }),
    env
  );
  const qJson = await qRes.json();
  assert.equal(qJson.count, 1);
  assert.equal(qJson.reports[0].reportId, uploadedIds[2]);

  // Stored detail has SN and local path scrubbed
  const detailRes = await worker.fetch(
    req(`/api/probe-reports/${uploadedIds[2]}`, {
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
    }),
    env
  );
  assert.equal(detailRes.status, 200);
  const detailJson = await detailRes.json();
  assert.equal('serialNumber' in detailJson, false);
  assert.equal(detailJson.hardwareChecklist.notes, '[REDACTED_PATH]');

  // Batch delete removes one valid report and skips invalid ID
  const batchRes = await worker.fetch(
    req('/api/probe-reports/batch-delete', {
      method: 'POST',
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
      body: { ids: [uploadedIds[1], '../bad'] },
    }),
    env
  );
  assert.equal(batchRes.status, 200);
  const batchJson = await batchRes.json();
  assert.deepEqual(batchJson.deletedIds, [uploadedIds[1]]);
  assert.deepEqual(batchJson.skippedIds, ['../bad']);
  assert.equal(batchJson.total, 1);

  // Single DELETE removes final report
  const delRes = await worker.fetch(
    req(`/api/probe-reports/${uploadedIds[2]}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Secret': env.ADMIN_SECRET },
    }),
    env
  );
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).total, 0);

  // Dashboard HTML renders cleanly
  const htmlRes = await worker.fetch(req('/'), env);
  assert.equal(htmlRes.status, 200);
  assert.match(htmlRes.headers.get('content-type') || '', /text\/html/i);
  const html = await htmlRes.text();
  assert.ok(html.includes('OpenFlux Hub Serverless API'));
  assert.ok(html.includes('https://api.openflux.work/api/sponsors'));
});

test('Static hygiene gate: zero hardcoded IP and zero emojis in tools/cf-api-proxy', { skip: !HAS_CF_WORKER ? 'cf-api-proxy not included in public repo' : false }, () => {
  const files = ['worker.js', 'README.md', 'wrangler.toml'];
  const PUBLIC_IPV4_URL_RE = /\bhttps?:\/\/(?!127\.0\.0\.1\b|0\.0\.0\.0\b|10\.\d+\.\d+\.\d+\b|192\.168\.\d+\.\d+\b|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+\b)\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/;
  for (const name of files) {
    const content = fs.readFileSync(path.join(WORKER_DIR, name), 'utf8');
    assert.doesNotMatch(content, PUBLIC_IPV4_URL_RE, `${name} must not hardcode public VPS IP`);
    assert.equal(EMOJI_RE.test(content), false, `${name} must contain zero emojis`);
  }
});
