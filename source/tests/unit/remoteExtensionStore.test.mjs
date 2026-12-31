import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const {
  INSTALL_META_FILENAME,
  DEFAULT_MAX_REGISTRY_BYTES,
  DEFAULT_MAX_DOWNLOAD_BYTES,
  computeCrc32,
  computeSha256Hex,
  signBufferEd25519,
  createZipBuffer,
  packExtensionDirectory,
  validateRemoteExtensionUrl,
  createElectronManualRedirectFetch,
  fetchRegistryIndex,
  ExtensionManager,
} = require('../../electron/extensionManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');

function makeTempDir(prefix = 'afext-remote-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createSampleExtensionDir(rootDir, overrides = {}) {
  const extDir = path.join(rootDir, overrides.dirName || 'mchose-keyboard-src');
  fs.mkdirSync(extDir, { recursive: true });

  const manifest = {
    id: 'mchose-keyboard',
    type: 'device',
    name: 'MCHOSE Keyboard Driver',
    vendor: 'mchose',
    category: 'keyboard',
    version: '1.2.0',
    sdkApiVersion: 1,
    minHubVersion: '1.3.0',
    entry: './entry.mjs',
    hidFilters: [{ vendorId: 0x3837, productId: 0x302d, usagePage: 0x0001 }],
    provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    permissions: ['webhid', 'storage', 'notify'],
    author: 'AstraFlux QA',
    license: 'MIT',
    ...(overrides.manifest || {}),
  };

  const entrySource =
    overrides.entrySource ||
    `export const manifest = ${JSON.stringify(manifest)};
export default {
  manifest,
  match(dev) {
    return { matched: dev.vendorId === 0x3837 && dev.productId === 0x302d, role: 'primary', confidence: 100 };
  },
  mockDevices: [],
};
`;

  fs.writeFileSync(path.join(extDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(path.join(extDir, 'entry.mjs'), entrySource, 'utf8');

  return { extDir, manifest };
}

function buildRawZipUnsafe(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [rawName, rawContent] of entries) {
    const nameBuf = Buffer.from(rawName, 'utf8');
    const dataBuf = Buffer.isBuffer(rawContent) ? rawContent : Buffer.from(rawContent, 'utf8');
    const crc = computeCrc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, dataBuf);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function startLocalServer(handler) {
  const server = http.createServer((req, res) => {
    res.setHeader('Connection', 'close');
    handler(req, res);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () =>
      new Promise((resolve) => {
        server.closeIdleConnections?.();
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}

// ============================================================================
// 1. URL validation & SSRF defense
// ============================================================================

test('validateRemoteExtensionUrl accepts HTTPS and canonical localhost (when enabled) and rejects SSRF bypasses', () => {
  const validDefault = [
    'https://registry.astraflux.dev/v1/registry.json',
    'HTTPS://registry.astraflux.dev/v1/mchose-keyboard-1.0.0.afext',
    'http://127.0.0.1:8080/registry.json',
    'http://localhost:3000/pkg.afext',
    'http://[::1]:9000/pkg.afext',
    'https://127.0.0.1/pkg.afext',
  ];
  for (const url of validDefault) {
    const res = validateRemoteExtensionUrl(url, { allowLocalhost: true });
    assert.equal(res.valid, true, `Should allow URL: ${url}`);
    assert.ok(typeof res.url === 'string' && res.url.length > 0);
  }

  // Localhost rejected when allowLocalhost: false
  const blockedWhenNoLocalhost = [
    'http://127.0.0.1:8080/registry.json',
    'http://localhost:3000/pkg.afext',
    'http://[::1]:9000/pkg.afext',
    'https://127.0.0.1/pkg.afext',
    'https://localhost/pkg.afext',
    'https://[::1]/pkg.afext',
  ];
  for (const url of blockedWhenNoLocalhost) {
    assert.throws(
      () => validateRemoteExtensionUrl(url, { allowLocalhost: false }),
      Error,
      `Should block localhost when allowLocalhost=false: ${url}`
    );
  }

  // Strictly blocked protocols, plaintext public HTTP, private/link-local IPs, and SSRF bypasses
  const blockedUrls = [
    '',
    '   ',
    'file:///etc/passwd',
    'FiLe:///C:/Windows/win.ini',
    'javascript:alert(1)',
    'data:application/json,{}',
    'ftp://example.com/a.afext',
    'http://example.com/a.afext',
    'HTTP://example.com/a.afext',
    'http://169.254.169.254/latest',
    'https://169.254.169.254/latest/meta-data/',
    'http://192.168.1.1/a.afext',
    'https://192.168.1.1/a.afext',
    'https://10.0.0.1/a.afext',
    'https://172.16.0.1/a.afext',
    'https://172.31.255.254/a.afext',
    'https://0.0.0.0/a.afext',
    'http://0.0.0.0/a.afext',
    'http://127.0.0.1.evil.com/a.afext',
    'http://localhost.evil.com/a.afext',
    'http://sub.localhost/a.afext',
    'https://sub.localhost/a.afext',
    'http://[::ffff:127.0.0.1]/a.afext',
    'https://[::ffff:127.0.0.1]/a.afext',
    'https://[::ffff:169.254.169.254]/latest',
    'http://[0:0:0:0:0:0:0:1]/a.afext',
    'http://0177.0.0.1/a.afext',
    'https://0177.0.0.1/a.afext',
    'http://2130706433/a.afext',
    'https://2130706433/a.afext',
    'http://0x7f000001/a.afext',
    'http://127.1/a.afext',
    'http://127.0.0.2/a.afext',
    'https://[fe80::1]/a.afext',
    'https://[fc00::1]/a.afext',
    'https://[fd12:3456::1]/a.afext',
    'https://user:pass@registry.astraflux.dev/registry.json',
    'https://registry.astraflux.dev/a.afext\r\nX-Injected: 1',
  ];

  for (const url of blockedUrls) {
    assert.throws(
      () => validateRemoteExtensionUrl(url, { allowLocalhost: true }),
      Error,
      `Should block SSRF/unsafe URL: ${url}`
    );
  }
});

// ============================================================================
// 2. fetchRegistryIndex: valid fetch, dirty item filtering, and size/format rejections
// ============================================================================

test('fetchRegistryIndex fetches valid registry.json from local 127.0.0.1 server and sanitizes dirty entries', async () => {
  const payload = {
    registryVersion: 1,
    updatedAt: '2026-12-22T09:00:00Z',
    extensions: [
      {
        id: 'mchose-keyboard',
        type: 'device',
        name: 'MCHOSE Keyboard Driver',
        vendor: 'mchose',
        category: 'keyboard',
        version: '1.2.0',
        sdkApiVersion: 1,
        downloadUrl: './packages/mchose-keyboard-1.2.0.afext',
        mirrorUrl: './mirrors/mchose-keyboard-1.2.0.afext',
        sha256: 'A'.repeat(64),
        signature: 'sig-base64-placeholder',
        provides: ['cap:rgb.live-frame@1', 123, ''],
      },
      // Dirty entries that must be filtered out
      { id: '', type: 'device', version: '1.0.0' },
      { id: 'missing-type', version: '1.0.0' },
      { id: 'missing-version', type: 'feature' },
      { id: '../bad-id', type: 'feature', version: '1.0.0' },
      { id: 'bad-type', type: 'kernel', version: '1.0.0' },
      null,
      'not-an-object',
      // Duplicate valid ID should be ignored
      {
        id: 'mchose-keyboard',
        type: 'device',
        name: 'Duplicate',
        version: '9.9.9',
      },
      {
        id: 'feat-gif-lighting',
        type: 'feature',
        name: 'GIF Lighting',
        version: '1.0.0',
        requires: ['cap:rgb.live-frame@1'],
      },
    ],
  };

  const srv = await startLocalServer((req, res) => {
    if (req.url === '/v1/registry.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const registry = await fetchRegistryIndex(`${srv.baseUrl}/v1/registry.json`);
    assert.equal(registry.url, `${srv.baseUrl}/v1/registry.json`);
    assert.equal(registry.registryVersion, 1);
    assert.equal(registry.updatedAt, '2026-12-22T09:00:00Z');
    assert.ok(typeof registry.fetchedAt === 'string' && registry.fetchedAt.includes('T'));
    assert.equal(registry.extensions.length, 2);

    assert.equal(registry.extensions[0].id, 'mchose-keyboard');
    assert.equal(
      registry.extensions[0].downloadUrl,
      `${srv.baseUrl}/v1/packages/mchose-keyboard-1.2.0.afext`
    );
    assert.equal(
      registry.extensions[0].mirrorUrl,
      `${srv.baseUrl}/v1/mirrors/mchose-keyboard-1.2.0.afext`
    );
    assert.equal(registry.extensions[0].sha256, 'a'.repeat(64));
    assert.deepEqual(registry.extensions[0].provides, ['cap:rgb.live-frame@1']);

    assert.equal(registry.extensions[1].id, 'feat-gif-lighting');
    assert.equal(registry.extensions[1].type, 'feature');
  } finally {
    await srv.close();
  }
});

test('fetchRegistryIndex rejects >2MB oversized responses (Content-Length & chunked stream) and invalid schemas', async () => {
  // 1. Oversized Content-Length header
  await assert.rejects(
    () =>
      fetchRegistryIndex('https://registry.astraflux.dev/v1/registry.json', {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-length': String(DEFAULT_MAX_REGISTRY_BYTES + 1) }),
          body: new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array(16));
              controller.close();
            },
          }),
        }),
      }),
    /exceeds maximum allowed size/i
  );

  // 2. Oversized chunked stream WITHOUT Content-Length (must cancel stream early)
  let chunksPulled = 0;
  let streamCancelled = false;
  await assert.rejects(
    () =>
      fetchRegistryIndex('https://registry.astraflux.dev/v1/registry.json', {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          headers: new Headers(),
          body: new ReadableStream({
            pull(controller) {
              chunksPulled += 1;
              controller.enqueue(new Uint8Array(512 * 1024));
            },
            cancel() {
              streamCancelled = true;
            },
          }),
        }),
      }),
    /exceeds maximum allowed size/i
  );
  assert.equal(streamCancelled, true, 'Oversized registry stream must be cancelled immediately');
  assert.ok(chunksPulled <= 6, `Expected early cutoff <= 6 chunks, pulled ${chunksPulled}`);

  // 3. Invalid registryVersion
  await assert.rejects(
    () =>
      fetchRegistryIndex('https://registry.astraflux.dev/v1/registry.json', {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => JSON.stringify({ registryVersion: 2, extensions: [] }),
        }),
      }),
    /registryVersion/i
  );

  // 4. Malformed JSON
  await assert.rejects(
    () =>
      fetchRegistryIndex('https://registry.astraflux.dev/v1/registry.json', {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          headers: new Headers(),
          text: async () => '{broken json',
        }),
      }),
    /Invalid extension registry JSON/i
  );
});

// ============================================================================
// 3. End-to-end local 127.0.0.1 HTTP signed download -> verify -> install -> uninstall
// ============================================================================

test('installFromUrl downloads signed .afext from 127.0.0.1, verifies SHA-256 + Ed25519, leaves zero temp residue, and uninstalls cleanly', async () => {
  const tmpRoot = makeTempDir('afext-remote-e2e-');
  const extensionsDir = path.join(tmpRoot, 'installed');
  const dlTempDir = path.join(tmpRoot, 'dl-tmp');
  fs.mkdirSync(dlTempDir, { recursive: true });

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const { extDir } = createSampleExtensionDir(tmpRoot);
  const packedPath = path.join(tmpRoot, 'pkg', 'mchose-keyboard-1.2.0.afext');
  const packed = packExtensionDirectory(extDir, packedPath, { privateKeyPem });
  const archiveBytes = fs.readFileSync(packedPath);

  const srv = await startLocalServer((req, res) => {
    if (req.url === '/redirect-pkg') {
      res.writeHead(302, { Location: '/packages/mchose-keyboard-1.2.0.afext' });
      res.end();
      return;
    }
    if (req.url === '/packages/mchose-keyboard-1.2.0.afext') {
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(archiveBytes.length),
      });
      res.end(archiveBytes);
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  });

  try {
    const manager = new ExtensionManager({
      extensionsDir,
      trustedPublicKeys: [publicKeyPem],
    });

    const installed = await manager.installFromUrl(`${srv.baseUrl}/redirect-pkg`, {
      expectedSha256: packed.sha256,
      signatureBase64: packed.signature,
      tempDir: dlTempDir,
    });

    assert.equal(installed.id, 'mchose-keyboard');
    assert.equal(installed.meta.verified, true);
    assert.equal(installed.meta.unsigned, false);
    assert.equal(installed.meta.sha256, packed.sha256);
    assert.equal(installed.meta.source, 'official');

    // Temp download directory must be completely empty
    assert.deepEqual(fs.readdirSync(dlTempDir), []);

    // Visible in listInstalled()
    const listed = manager.listInstalled();
    assert.equal(listed.length, 1);
    assert.equal(listed[0].id, 'mchose-keyboard');
    assert.equal(listed[0].entryUrl, 'af-ext://mchose-keyboard/entry.mjs');
    assert.equal(listed[0].meta.verified, true);

    // Clean uninstall
    const removed = manager.uninstall('mchose-keyboard');
    assert.deepEqual(removed, { removed: true, id: 'mchose-keyboard' });
    assert.equal(manager.listInstalled().length, 0);
  } finally {
    await srv.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 4. Custom unsigned remote source with allowUnsignedDev: true
// ============================================================================

test('installFromUrl allows unsigned custom remote source only when allowUnsignedDev=true and marks verified=false, unsigned=true', async () => {
  const tmpRoot = makeTempDir('afext-remote-unsigned-');
  const extensionsDir = path.join(tmpRoot, 'installed');
  const dlTempDir = path.join(tmpRoot, 'dl-tmp');
  fs.mkdirSync(dlTempDir, { recursive: true });

  const { extDir } = createSampleExtensionDir(tmpRoot);
  const packedPath = path.join(tmpRoot, 'pkg', 'mchose-keyboard-unsigned.afext');
  const packed = packExtensionDirectory(extDir, packedPath);
  const archiveBytes = fs.readFileSync(packedPath);

  const srv = await startLocalServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    res.end(archiveBytes);
  });

  try {
    const manager = new ExtensionManager({ extensionsDir });

    // Default (official mode, allowUnsignedDev=false) rejects missing signature & sha256
    await assert.rejects(
      () =>
        manager.installFromUrl(`${srv.baseUrl}/unsigned.afext`, {
          tempDir: dlTempDir,
        }),
      /expectedSha256|signature/i
    );
    assert.deepEqual(fs.readdirSync(dlTempDir), []);
    assert.equal(manager.listInstalled().length, 0);

    // Explicit allowUnsignedDev: true installs and records untrusted metadata
    const installed = await manager.installFromUrl(`${srv.baseUrl}/unsigned.afext`, {
      allowUnsignedDev: true,
      source: 'custom-community-repo',
      tempDir: dlTempDir,
    });

    assert.equal(installed.id, 'mchose-keyboard');
    assert.equal(installed.meta.verified, false);
    assert.equal(installed.meta.unsigned, true);
    assert.equal(installed.meta.source, 'custom-community-repo');
    assert.equal(installed.meta.sha256, packed.sha256);

    const diskMeta = JSON.parse(
      fs.readFileSync(path.join(extensionsDir, 'mchose-keyboard', INSTALL_META_FILENAME), 'utf8')
    );
    assert.equal(diskMeta.verified, false);
    assert.equal(diskMeta.unsigned, true);
    assert.equal(diskMeta.source, 'custom-community-repo');
    assert.deepEqual(fs.readdirSync(dlTempDir), []);
  } finally {
    await srv.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 5. Adversarial remote download tests: >20MB cap, redirects, tamper, forged sig, .node, eval()
// ============================================================================

test('installFromUrl enforces 20MB streaming cap (Content-Length & chunked stream) and blocks SSRF redirects', async () => {
  const tmpRoot = makeTempDir('afext-remote-adv-');
  const extensionsDir = path.join(tmpRoot, 'installed');
  const dlTempDir = path.join(tmpRoot, 'dl-tmp');
  fs.mkdirSync(dlTempDir, { recursive: true });

  const manager = new ExtensionManager({ extensionsDir });

  try {
    // 1. Oversized Content-Length > 20MB
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/big.afext', {
          allowUnsignedDev: true,
          tempDir: dlTempDir,
          fetchImpl: async () => ({
            ok: true,
            status: 200,
            headers: new Headers({ 'content-length': String(DEFAULT_MAX_DOWNLOAD_BYTES + 1024) }),
            body: new ReadableStream({
              start(c) {
                c.enqueue(new Uint8Array(16));
                c.close();
              },
            }),
          }),
        }),
      /exceeds maximum allowed size/i
    );

    // 2. Chunked stream > 20MB with NO Content-Length header
    let chunksSent = 0;
    let cancelled = false;
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/chunked-big.afext', {
          allowUnsignedDev: true,
          tempDir: dlTempDir,
          fetchImpl: async () => ({
            ok: true,
            status: 200,
            headers: new Headers(),
            body: new ReadableStream({
              pull(controller) {
                chunksSent += 1;
                controller.enqueue(new Uint8Array(2 * 1024 * 1024));
              },
              cancel() {
                cancelled = true;
              },
            }),
          }),
        }),
      /exceeds maximum allowed size/i
    );
    assert.equal(cancelled, true, 'Chunked stream exceeding 20MB must be cancelled');
    assert.ok(chunksSent <= 12, `Should stop promptly after 20MB, sent ${chunksSent} chunks`);

    // 3. Redirect to file:// blocked
    let followCount = 0;
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/redirect-file.afext', {
          allowUnsignedDev: true,
          tempDir: dlTempDir,
          fetchImpl: async () => {
            followCount += 1;
            return {
              ok: false,
              status: 302,
              headers: new Headers({ location: 'file:///etc/passwd' }),
            };
          },
        }),
      /Unsupported remote extension URL protocol/i
    );
    assert.equal(followCount, 1, 'Must never follow redirect to file://');

    // 4. Redirect to AWS metadata private IP blocked
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/redirect-meta.afext', {
          allowUnsignedDev: true,
          tempDir: dlTempDir,
          fetchImpl: async () => ({
            ok: false,
            status: 302,
            headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' }),
          }),
        }),
      /Private, loopback, or link-local IPv4/i
    );

    // 5. HTTPS -> HTTP downgrade redirect blocked (even to localhost)
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/downgrade.afext', {
          allowUnsignedDev: true,
          tempDir: dlTempDir,
          fetchImpl: async () => ({
            ok: false,
            status: 302,
            headers: new Headers({ location: 'http://127.0.0.1:8080/evil.afext' }),
          }),
        }),
      /protocol downgrade blocked/i
    );

    // 6. Protocol-relative redirect to private IP blocked
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/proto-rel.afext', {
          allowUnsignedDev: true,
          tempDir: dlTempDir,
          fetchImpl: async () => ({
            ok: false,
            status: 302,
            headers: new Headers({ location: '//192.168.1.1/evil.afext' }),
          }),
        }),
      /Private, loopback, or link-local IPv4/i
    );

    // 7. Request timeout triggers AbortController cleanly with zero residue
    let abortSignalled = false;
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/slow.afext', {
          allowUnsignedDev: true,
          timeoutMs: 40,
          tempDir: dlTempDir,
          fetchImpl: (_url, init) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener('abort', () => {
                abortSignalled = true;
                reject(new Error('Aborted'));
              });
            }),
        }),
      /timed out/i
    );
    assert.equal(abortSignalled, true, 'Timeout must signal AbortController');

    // Zero leftover temp files or installed extensions
    assert.deepEqual(fs.readdirSync(dlTempDir), []);
    assert.equal(manager.listInstalled().length, 0);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('installFromUrl rejects tampered SHA-256, forged Ed25519 signature, .node binary, and eval() with zero residue', async () => {
  const tmpRoot = makeTempDir('afext-remote-malware-');
  const extensionsDir = path.join(tmpRoot, 'installed');
  const dlTempDir = path.join(tmpRoot, 'dl-tmp');
  fs.mkdirSync(dlTempDir, { recursive: true });

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const { privateKey: attackerPrivateKey } = crypto.generateKeyPairSync('ed25519');
  const attackerPrivateKeyPem = attackerPrivateKey.export({ type: 'pkcs8', format: 'pem' });

  const { extDir, manifest } = createSampleExtensionDir(tmpRoot);
  const packedPath = path.join(tmpRoot, 'pkg', 'good.afext');
  const packed = packExtensionDirectory(extDir, packedPath, { privateKeyPem });
  const goodBytes = fs.readFileSync(packedPath);

  // Tampered payload (1 byte flipped)
  const tamperedBytes = Buffer.from(goodBytes);
  tamperedBytes[tamperedBytes.length - 1] ^= 0x01;

  // Forged signature (signed with untrusted attacker key)
  const forgedSig = signBufferEd25519(goodBytes, attackerPrivateKeyPem);

  // Signed malicious archive containing a `.node` native binary
  const nodeBinZip = buildRawZipUnsafe([
    ['manifest.json', JSON.stringify(manifest)],
    ['entry.mjs', 'export default {};'],
    ['native/hid.node', Buffer.from([0x4d, 0x5a, 0x90, 0x00])],
  ]);
  const nodeBinSha = computeSha256Hex(nodeBinZip);
  const nodeBinSig = signBufferEd25519(nodeBinZip, privateKeyPem);

  // Signed malicious archive containing `eval()`
  const evalZip = createZipBuffer({
    'manifest.json': JSON.stringify(manifest),
    'entry.mjs': 'export default { run() { return eval("1+1"); } };',
  });
  const evalSha = computeSha256Hex(evalZip);
  const evalSig = signBufferEd25519(evalZip, privateKeyPem);

  const mockResponseFor = (buf) => async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-length': String(buf.length) }),
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  });

  const manager = new ExtensionManager({
    extensionsDir,
    trustedPublicKeys: [publicKeyPem],
  });

  try {
    // 1. Tampered bytes -> SHA-256 mismatch
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/tampered.afext', {
          expectedSha256: packed.sha256,
          signatureBase64: packed.signature,
          tempDir: dlTempDir,
          fetchImpl: mockResponseFor(tamperedBytes),
        }),
      /SHA-256 digest mismatch/i
    );

    // 2. Forged Ed25519 signature
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/forged.afext', {
          expectedSha256: packed.sha256,
          signatureBase64: forgedSig,
          tempDir: dlTempDir,
          fetchImpl: mockResponseFor(goodBytes),
        }),
      /Ed25519 signature verification failed/i
    );

    // 3. Remote signed `.afext` containing `.node` binary
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/node-bin.afext', {
          expectedSha256: nodeBinSha,
          signatureBase64: nodeBinSig,
          tempDir: dlTempDir,
          fetchImpl: mockResponseFor(nodeBinZip),
        }),
      /Forbidden binary or script file/i
    );

    // 4. Remote signed `.afext` containing `eval()`
    await assert.rejects(
      () =>
        manager.installFromUrl('https://registry.astraflux.dev/eval.afext', {
          expectedSha256: evalSha,
          signatureBase64: evalSig,
          tempDir: dlTempDir,
          fetchImpl: mockResponseFor(evalZip),
        }),
      /static security scan/i
    );

    // Confirm zero residue in BOTH temp download folder and extensionsDir
    assert.deepEqual(fs.readdirSync(dlTempDir), []);
    assert.equal(fs.existsSync(extensionsDir), false);
    assert.equal(manager.listInstalled().length, 0);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 6. IPC placement, preload bridge, and zero-Emoji hygiene verification
// ============================================================================

test('main.js places new ext:* IPC handlers inside registerExtensionProtocolAndIpc() and preload.js exposes bridge methods', () => {
  const mainSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron', 'main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron', 'preload.js'), 'utf8');

  const hidIdx = mainSrc.indexOf("ipcMain.handle('get-scanned-hid-devices'");
  const regFnIdx = mainSrc.indexOf('function registerExtensionProtocolAndIpc()');
  const fetchIpcIdx = mainSrc.indexOf("ipcMain.handle('ext:fetch-registry'");
  const dlIpcIdx = mainSrc.indexOf("ipcMain.handle('ext:download-and-install'");
  const whenReadyIdx = mainSrc.indexOf('app.whenReady().then(');

  assert.ok(hidIdx > 0, 'get-scanned-hid-devices IPC must exist');
  assert.ok(regFnIdx > hidIdx, 'registerExtensionProtocolAndIpc must appear after get-scanned-hid-devices');
  assert.ok(
    fetchIpcIdx > regFnIdx && fetchIpcIdx < whenReadyIdx,
    'ext:fetch-registry must be registered inside registerExtensionProtocolAndIpc()'
  );
  assert.ok(
    dlIpcIdx > regFnIdx && dlIpcIdx < whenReadyIdx,
    'ext:download-and-install must be registered inside registerExtensionProtocolAndIpc()'
  );

  assert.ok(preloadSrc.includes("extFetchRegistry:"), 'preload.js must expose extFetchRegistry');
  assert.ok(
    preloadSrc.includes("ipcRenderer.invoke('ext:fetch-registry'"),
    'preload.js must invoke ext:fetch-registry'
  );
  assert.ok(preloadSrc.includes("extDownloadAndInstall:"), 'preload.js must expose extDownloadAndInstall');
  assert.ok(
    preloadSrc.includes("ipcRenderer.invoke('ext:download-and-install'"),
    'preload.js must invoke ext:download-and-install'
  );

  // Zero Emoji check on authored/modified files in this task
  const emojiRegex = /\p{Extended_Pictographic}/u;
  const checkedFiles = [
    path.join(SOURCE_ROOT, 'electron', 'extensionManager.js'),
    path.join(SOURCE_ROOT, 'electron', 'preload.js'),
    path.join(SOURCE_ROOT, 'tests', 'unit', 'remoteExtensionStore.test.mjs'),
  ];
  for (const fp of checkedFiles) {
    assert.equal(
      emojiRegex.test(fs.readFileSync(fp, 'utf8')),
      false,
      `Zero Emoji allowed in ${path.relative(SOURCE_ROOT, fp)}`
    );
  }
});

test('createElectronManualRedirectFetch returns 302 Location manually, streams 200 bodies, and aborts cleanly', async () => {
  const { EventEmitter } = await import('node:events');
  const requests = [];

  const mockNet = {
    request(opts) {
      const req = new EventEmitter();
      req.opts = opts;
      req.headers = {};
      req.aborted = false;
      req.setHeader = (k, v) => {
        req.headers[k] = v;
      };
      req.abort = () => {
        req.aborted = true;
      };
      req.end = () => {
        queueMicrotask(() => {
          if (opts.url.includes('/redirect')) {
            req.emit('redirect', 302, 'GET', 'https://asset.cnb.cool/pkg.afext', {
              location: ['https://asset.cnb.cool/pkg.afext'],
            });
            // Simulate Chromium firing error after aborting redirect
            req.emit('error', new Error('Redirect was cancelled'));
          } else {
            const res = new EventEmitter();
            res.statusCode = 200;
            res.headers = { 'content-length': ['5'] };
            req.emit('response', res);
            queueMicrotask(() => {
              res.emit('data', Buffer.from('hello'));
              res.emit('end');
            });
          }
        });
      };
      requests.push(req);
      return req;
    },
  };

  const fetchImpl = createElectronManualRedirectFetch(mockNet);

  // 1. 302 redirect resolves cleanly with Location instead of throwing Redirect was cancelled
  const hopRes = await fetchImpl('https://cnb.cool/OpenFlux-Hub/redirect', {
    method: 'GET',
    redirect: 'manual',
    headers: { Accept: 'application/json' },
  });
  assert.equal(hopRes.status, 302);
  assert.equal(hopRes.ok, false);
  assert.equal(hopRes.headers.get('location'), 'https://asset.cnb.cool/pkg.afext');
  assert.equal(requests[0].opts.redirect, 'manual');
  assert.equal(requests[0].aborted, true);

  // 2. 200 response streams bytes via ReadableStream
  const okRes = await fetchImpl('https://asset.cnb.cool/pkg.afext', { method: 'GET', redirect: 'manual' });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.ok, true);
  const reader = okRes.body.getReader();
  const { value } = await reader.read();
  assert.equal(Buffer.from(value).toString('utf8'), 'hello');
  const done = await reader.read();
  assert.equal(done.done, true);

  // 3. Fallback when net.request is unavailable
  const sentinel = async () => ({ ok: true });
  assert.equal(createElectronManualRedirectFetch({}, sentinel), sentinel);
});
