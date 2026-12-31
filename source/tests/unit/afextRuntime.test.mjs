import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { ModuleRegistry } from '../../src/shell/ModuleRegistry.js';
import {
  HOST_SHARED_RUNTIME_KEY,
  exposeHostSharedRuntime,
  getHostSharedRuntime,
  loadInstalledExternalExtensions,
  detectRecommendedExtensions,
} from '../../src/shell/ExtensionLoader.js';
import { OFFICIAL_EXTENSION_REGISTRY } from '../../src/constants/extensionRegistrySeed.js';

const require = createRequire(import.meta.url);
const {
  OFFICIAL_ED25519_PUBLIC_KEY_PEM,
  INSTALL_META_FILENAME,
  computeCrc32,
  computeSha256Hex,
  signBufferEd25519,
  createZipBuffer,
  parseZipBuffer,
  scanExtensionBundleSecurity,
  packExtensionDirectory,
  ExtensionManager,
} = require('../../electron/extensionManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');

function makeTempDir(prefix = 'afext-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createSampleDeviceExtensionDir(rootDir, overrides = {}) {
  const extDir = path.join(rootDir, overrides.dirName || 'mchose-keyboard-src');
  fs.mkdirSync(path.join(extDir, 'assets'), { recursive: true });

  const manifest = {
    id: 'mchose-keyboard',
    type: 'device',
    name: 'MCHOSE Keyboard Driver',
    vendor: 'mchose',
    category: 'keyboard',
    version: '1.0.0',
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
  fs.writeFileSync(
    path.join(extDir, 'assets', 'card.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><rect width="100" height="40" rx="8"/></svg>',
    'utf8'
  );

  if (overrides.extraFiles) {
    for (const [rel, content] of Object.entries(overrides.extraFiles)) {
      const dest = path.join(extDir, ...rel.split('/'));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content);
    }
  }

  return { extDir, manifest };
}

/**
 * Helper to synthesize raw (potentially malicious) ZIP buffers for Zip-Slip & forbidden binary tests.
 */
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
    localHeader.writeUInt16LE(0, 8); // Store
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

// ============================================================================
// 1. Pure Node ZIP round-trip (Store=0 & Deflate=8)
// ============================================================================

test('pure Node ZIP packer and unpacker support both Store (0) and Deflate (8)', () => {
  const repeatedPayload = Buffer.from('AstraFlux-HUB-SDK-V1-'.repeat(200), 'utf8');
  const smallPayload = Buffer.from('{"ok":true}', 'utf8');

  const storeZip = createZipBuffer(
    { 'manifest.json': smallPayload, 'data/big.txt': repeatedPayload },
    { compressionMode: 'store' }
  );
  const deflateZip = createZipBuffer(
    { 'manifest.json': smallPayload, 'data/big.txt': repeatedPayload },
    { compressionMode: 'deflate' }
  );

  assert.ok(deflateZip.length < storeZip.length, 'Deflate ZIP should be smaller than Store ZIP');

  const storeOut = parseZipBuffer(storeZip);
  const deflateOut = parseZipBuffer(deflateZip);

  assert.equal(storeOut.get('manifest.json').toString('utf8'), '{"ok":true}');
  assert.equal(storeOut.get('data/big.txt').equals(repeatedPayload), true);
  assert.equal(deflateOut.get('manifest.json').toString('utf8'), '{"ok":true}');
  assert.equal(deflateOut.get('data/big.txt').equals(repeatedPayload), true);
});

// ============================================================================
// 2. Ed25519 pack -> verify -> install -> list -> tamper rejection -> uninstall
// ============================================================================

test('packExtensionDirectory + Ed25519 signature verification + installFromArchive + tamper rejection + uninstall', () => {
  const tmpRoot = makeTempDir('afext-sign-');
  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
    const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

    assert.match(OFFICIAL_ED25519_PUBLIC_KEY_PEM, /BEGIN PUBLIC KEY/);

    const { extDir, manifest } = createSampleDeviceExtensionDir(tmpRoot);
    const outAfextPath = path.join(tmpRoot, 'dist', 'mchose-keyboard-1.0.0.afext');

    const packed = packExtensionDirectory(extDir, outAfextPath, { privateKeyPem });
    assert.equal(packed.outPath, outAfextPath);
    assert.equal(packed.id, manifest.id);
    assert.equal(packed.version, manifest.version);
    assert.ok(packed.sizeBytes > 0);
    assert.match(packed.sha256, /^[a-f0-9]{64}$/);
    assert.ok(typeof packed.signature === 'string' && packed.signature.length > 20);
    assert.equal(fs.existsSync(outAfextPath), true);

    const extensionsDir = path.join(tmpRoot, 'installed-extensions');
    const manager = new ExtensionManager({
      extensionsDir,
      trustedPublicKeys: [publicKeyPem],
    });

    // Valid signed install succeeds
    const installed = manager.installFromArchive(outAfextPath, {
      expectedSha256: packed.sha256,
      signatureBase64: packed.signature,
    });

    assert.equal(installed.id, 'mchose-keyboard');
    assert.equal(installed.meta.verified, true);
    assert.equal(installed.meta.unsigned, false);
    assert.equal(installed.meta.sha256, packed.sha256);
    assert.ok(typeof installed.meta.installedAt === 'string');

    // Verify .install-meta.json persisted on disk
    const metaDiskPath = path.join(extensionsDir, 'mchose-keyboard', INSTALL_META_FILENAME);
    assert.equal(fs.existsSync(metaDiskPath), true);
    const metaDisk = JSON.parse(fs.readFileSync(metaDiskPath, 'utf8'));
    assert.equal(metaDisk.verified, true);
    assert.equal(metaDisk.unsigned, false);
    assert.equal(metaDisk.sha256, packed.sha256);

    // listInstalled returns installed extension metadata
    const listed = manager.listInstalled();
    assert.equal(listed.length, 1);
    assert.equal(listed[0].id, 'mchose-keyboard');
    assert.equal(listed[0].entryUrl, 'af-ext://mchose-keyboard/entry.mjs');
    assert.equal(listed[0].meta.verified, true);

    // Tamper 1 byte in archive -> SHA-256 mismatch rejects
    const originalBuf = fs.readFileSync(outAfextPath);
    const tamperedBuf = Buffer.from(originalBuf);
    tamperedBuf[tamperedBuf.length - 1] ^= 0x01;

    assert.throws(
      () =>
        manager.installFromArchive(tamperedBuf, {
          expectedSha256: packed.sha256,
          signatureBase64: packed.signature,
        }),
      /SHA-256 digest mismatch/i
    );

    // Tamper 1 byte without expectedSha256 -> Ed25519 signature check rejects
    assert.throws(
      () =>
        manager.installFromArchive(tamperedBuf, {
          signatureBase64: packed.signature,
        }),
      /Ed25519 signature verification failed/i
    );

    // Wrong key rejects signature
    const untrustedManager = new ExtensionManager({ extensionsDir });
    assert.throws(
      () =>
        untrustedManager.installFromArchive(outAfextPath, {
          expectedSha256: packed.sha256,
          signatureBase64: packed.signature,
        }),
      /Ed25519 signature verification failed/i
    );

    // Unsigned archive rejected by default, accepted with allowUnsignedDev: true
    assert.throws(
      () => manager.installFromArchive(outAfextPath, { expectedSha256: packed.sha256 }),
      /Missing Ed25519 signature/i
    );

    const devInstalled = manager.installFromArchive(outAfextPath, {
      expectedSha256: packed.sha256,
      allowUnsignedDev: true,
    });
    assert.equal(devInstalled.meta.verified, false);
    assert.equal(devInstalled.meta.unsigned, true);

    // Uninstall prevents traversal and removes valid extId
    assert.throws(() => manager.uninstall('../outside'), /Invalid extension ID/i);
    assert.throws(() => manager.uninstall('a/b'), /Invalid extension ID/i);

    const removed = manager.uninstall('mchose-keyboard');
    assert.deepEqual(removed, { removed: true, id: 'mchose-keyboard' });
    assert.equal(manager.listInstalled().length, 0);
    assert.deepEqual(manager.uninstall('mchose-keyboard'), {
      removed: false,
      id: 'mchose-keyboard',
    });
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 3. Local developer directory install & unsigned tagging
// ============================================================================

test('installFromDirectory installs valid local dev folder and forces verified=false, unsigned=true', () => {
  const tmpRoot = makeTempDir('afext-devdir-');
  try {
    const { extDir } = createSampleDeviceExtensionDir(tmpRoot);
    const extensionsDir = path.join(tmpRoot, 'exts');
    const manager = new ExtensionManager({ extensionsDir });

    assert.throws(
      () => manager.installFromDirectory(extDir, { allowUnsignedDev: false }),
      /allowUnsignedDev/i
    );

    const res = manager.installFromDirectory(extDir);
    assert.equal(res.id, 'mchose-keyboard');
    assert.equal(res.meta.verified, false);
    assert.equal(res.meta.unsigned, true);
    assert.equal(res.meta.source, 'local-dev');
    assert.equal(manager.listInstalled().length, 1);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 4. Zip-Slip, forbidden binaries (.node/.exe/.dll/.bat/.ps1), and static scan
// ============================================================================

test('Zip-Slip paths and forbidden binary extensions (.node/.exe/.dll/.bat/.ps1) are strictly rejected', () => {
  const tmpRoot = makeTempDir('afext-zipslip-');
  try {
    const extensionsDir = path.join(tmpRoot, 'exts');
    const manager = new ExtensionManager({ extensionsDir });
    const validManifest = JSON.stringify({
      id: 'mchose-keyboard',
      type: 'device',
      name: 'Test',
      vendor: 'mchose',
      category: 'keyboard',
      version: '1.0.0',
      sdkApiVersion: 1,
      entry: './entry.mjs',
    });

    const slipPaths = ['../evil.txt', 'sub/../../evil.txt', '/etc/passwd', 'C:/Windows/evil.txt'];
    for (const badPath of slipPaths) {
      const maliciousZip = buildRawZipUnsafe([
        ['manifest.json', validManifest],
        ['entry.mjs', 'export default {};'],
        [badPath, 'pwned'],
      ]);
      assert.throws(
        () => manager.installFromArchive(maliciousZip, { allowUnsignedDev: true }),
        /Unsafe archive entry/i,
        `Should reject Zip-Slip path: ${badPath}`
      );
    }
    assert.equal(fs.existsSync(path.join(tmpRoot, 'evil.txt')), false);

    const forbiddenFiles = [
      'native.node',
      'evil.node.',
      'helper.exe',
      'evil.exe ',
      'hook.dll',
      'run.bat',
      'init.ps1',
      'CON.txt',
      'sub/NUL',
    ];
    for (const badFile of forbiddenFiles) {
      const binZip = buildRawZipUnsafe([
        ['manifest.json', validManifest],
        ['entry.mjs', 'export default {};'],
        [badFile, Buffer.from([0x4d, 0x5a, 0x00])],
      ]);
      assert.throws(
        () => manager.installFromArchive(binZip, { allowUnsignedDev: true }),
        /Forbidden binary or script file|Unsafe archive entry/i,
        `Should reject forbidden/NTFS-unsafe file: ${badFile}`
      );
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('scanExtensionBundleSecurity and installFromArchive reject eval, new Function, fs, child_process, and .node refs', () => {
  const tmpRoot = makeTempDir('afext-scan-');
  try {
    const dangerousSnippets = [
      { label: 'eval', code: 'export const run = () => eval("1+1");' },
      { label: 'new Function', code: 'export const run = () => new Function("return 1")();' },
      { label: 'child_process', code: 'const cp = require("child_process"); export default cp;' },
      { label: 'fs', code: "const fs = require('fs'); export default fs;" },
      { label: 'node:fs import', code: "import fs from 'node:fs'; export default fs;" },
      { label: '.node addon', code: 'const addon = "./native/hid.node"; export default addon;' },
    ];

    for (const item of dangerousSnippets) {
      const scan = scanExtensionBundleSecurity({
        'entry.mjs': item.code,
      });
      assert.equal(scan.safe, false, `Scanner must reject ${item.label}`);
      assert.ok(scan.violations.length > 0);
    }

    // Defense-in-depth: trailing dots/spaces in static scanner keys cannot bypass extension checks
    const ntfsTrailingScan = scanExtensionBundleSecurity({
      'evil.mjs.': 'eval(1);',
      'evil.node.': 'binary',
      'evil.exe ': 'binary',
    });
    assert.equal(ntfsTrailingScan.safe, false);
    assert.equal(ntfsTrailingScan.violations.length, 3);

    const safeScan = scanExtensionBundleSecurity({
      'manifest.json': '{"id":"mchose-keyboard"}',
      'entry.mjs': 'export default { match: () => ({ matched: false }) };',
    });
    assert.equal(safeScan.safe, true);
    assert.deepEqual(safeScan.violations, []);

    // Verify installFromArchive rejects an archive containing eval(
    const evalManifest = JSON.stringify({
      id: 'mchose-keyboard',
      type: 'device',
      name: 'Eval Test',
      vendor: 'mchose',
      category: 'keyboard',
      version: '1.0.0',
      sdkApiVersion: 1,
      entry: './entry.mjs',
    });
    const evalZip = createZipBuffer({
      'manifest.json': evalManifest,
      'entry.mjs': 'export default { run() { return eval("2+2"); } };',
    });

    const manager = new ExtensionManager({ extensionsDir: path.join(tmpRoot, 'exts') });
    assert.throws(
      () => manager.installFromArchive(evalZip, { allowUnsignedDev: true }),
      /static security scan/i
    );

    // Verify installFromArchive rejects invalid sdkApiVersion and invalid extension ID regex
    const badSdkZip = createZipBuffer({
      'manifest.json': JSON.stringify({
        id: 'mchose-keyboard',
        type: 'device',
        name: 'Bad SDK',
        vendor: 'mchose',
        category: 'keyboard',
        version: '1.0.0',
        sdkApiVersion: 2,
        entry: './entry.mjs',
      }),
      'entry.mjs': 'export default {};',
    });
    assert.throws(
      () => manager.installFromArchive(badSdkZip, { allowUnsignedDev: true }),
      /sdkApiVersion must be 1/i
    );

    const badIdZip = createZipBuffer({
      'manifest.json': JSON.stringify({
        id: 'invalid_device_id',
        type: 'device',
        name: 'Bad ID',
        vendor: 'mchose',
        category: 'keyboard',
        version: '1.0.0',
        sdkApiVersion: 1,
        entry: './entry.mjs',
      }),
      'entry.mjs': 'export default {};',
    });
    assert.throws(
      () => manager.installFromArchive(badIdZip, { allowUnsignedDev: true }),
      /Invalid extension manifest/i
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 5. af-ext:// protocol resolver path traversal defense & MIME mapping
// ============================================================================

test('resolveProtocolFile resolves valid extension assets and blocks all path traversal attempts', () => {
  const tmpRoot = makeTempDir('afext-proto-');
  try {
    const { extDir } = createSampleDeviceExtensionDir(tmpRoot);
    const extensionsDir = path.join(tmpRoot, 'exts');
    const manager = new ExtensionManager({ extensionsDir });
    manager.installFromDirectory(extDir);

    // Place a secret file outside the extension directory
    const secretFile = path.join(extensionsDir, 'secret.txt');
    fs.writeFileSync(secretFile, 'TOP_SECRET', 'utf8');

    const entryResolved = manager.resolveProtocolFile('af-ext://mchose-keyboard/entry.mjs');
    assert.equal(entryResolved.mimeType, 'application/javascript; charset=utf-8');
    assert.equal(entryResolved.filePath.endsWith(path.join('mchose-keyboard', 'entry.mjs')), true);

    const svgResolved = manager.resolveProtocolFile('af-ext://mchose-keyboard/assets/card.svg?v=1');
    assert.equal(svgResolved.mimeType, 'image/svg+xml');
    assert.equal(svgResolved.filePath.endsWith(path.join('assets', 'card.svg')), true);

    const attackUrls = [
      'af-ext://mchose-keyboard/../secret.txt',
      'af-ext://mchose-keyboard/%2e%2e/secret.txt',
      'af-ext://mchose-keyboard/assets/../../secret.txt',
      'af-ext://mchose-keyboard/..\\secret.txt',
      'af-ext://../secret.txt',
      'af-ext://mchose-keyboard/.install-meta.json',
      'af-ext://mchose-keyboard/.INSTALL-META.JSON',
      'af-ext://mchose-keyboard/.install-meta.json.',
      'https://mchose-keyboard/entry.mjs',
      'af-ext://mchose-keyboard/C:/Windows/win.ini',
      'af-ext://mchose-keyboard/missing-file.mjs',
    ];

    for (const url of attackUrls) {
      assert.throws(
        () => manager.resolveProtocolFile(url),
        Error,
        `resolveProtocolFile must reject: ${url}`
      );
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 6. ExtensionLoader: shared runtime, crash isolation, and HID recommender
// ============================================================================

test('exposeHostSharedRuntime mounts frozen shared runtime on globalThis.__ASTRAFLUX_HOST_SHARED__', () => {
  const fakeReact = { version: '19.3.0', useState: () => {} };
  const fakeUiKit = { DriverWorkspaceShell: () => null };
  const fakeLucide = { Keyboard: () => null };

  const prev = globalThis[HOST_SHARED_RUNTIME_KEY];
  try {
    const shared = exposeHostSharedRuntime({
      React: fakeReact,
      uiKit: fakeUiKit,
      lucideReact: fakeLucide,
    });

    assert.equal(globalThis[HOST_SHARED_RUNTIME_KEY], shared);
    assert.equal(getHostSharedRuntime(), shared);
    assert.equal(shared.sdkApiVersion, 1);
    assert.equal(shared.React, fakeReact);
    assert.equal(shared.uiKit, fakeUiKit);
    assert.equal(shared.lucideReact, fakeLucide);
    assert.equal(Object.isFrozen(shared), true);
  } finally {
    if (prev === undefined) {
      delete globalThis[HOST_SHARED_RUNTIME_KEY];
    } else {
      globalThis[HOST_SHARED_RUNTIME_KEY] = prev;
    }
  }
});

test('loadInstalledExternalExtensions isolates single-package crashes and sdkApiVersion mismatches', async () => {
  const registry = new ModuleRegistry({ storage: null });

  const installedList = [
    {
      id: 'mchose-keyboard',
      entryUrl: 'af-ext://mchose-keyboard/entry.mjs',
      manifest: {
        id: 'mchose-keyboard',
        type: 'device',
        name: 'MCHOSE Keyboard',
        vendor: 'mchose',
        category: 'keyboard',
        version: '1.0.0',
        sdkApiVersion: 1,
        entry: './entry.mjs',
      },
      meta: { verified: true, unsigned: false, source: 'official' },
    },
    {
      id: 'broken-keyboard',
      entryUrl: 'af-ext://broken-keyboard/entry.mjs',
      manifest: {
        id: 'broken-keyboard',
        type: 'device',
        name: 'Broken Keyboard',
        vendor: 'broken',
        category: 'keyboard',
        version: '1.0.0',
        sdkApiVersion: 1,
        entry: './entry.mjs',
      },
      meta: { verified: false, unsigned: true, source: 'local-dev' },
    },
    {
      id: 'future-keyboard',
      entryUrl: 'af-ext://future-keyboard/entry.mjs',
      manifest: {
        id: 'future-keyboard',
        type: 'device',
        name: 'Future SDK v2 Keyboard',
        vendor: 'future',
        category: 'keyboard',
        version: '2.0.0',
        sdkApiVersion: 2,
        entry: './entry.mjs',
      },
      meta: { verified: true, unsigned: false },
    },
    {
      id: 'feat-gif-lighting',
      entryUrl: 'af-ext://feat-gif-lighting/entry.mjs',
      manifest: {
        id: 'feat-gif-lighting',
        type: 'feature',
        name: 'GIF Lighting',
        version: '1.0.0',
        sdkApiVersion: 1,
        entry: './entry.mjs',
        requires: ['cap:rgb.live-frame@1'],
      },
      meta: { verified: true, unsigned: false, source: 'official' },
    },
  ];

  const fakeImporter = async (url) => {
    if (url.includes('broken-keyboard')) {
      throw new Error('SyntaxError: unexpected token in broken extension');
    }
    if (url.includes('mchose-keyboard')) {
      return {
        default: {
          manifest: installedList[0].manifest,
          match: () => ({ matched: false }),
          mockDevices: [],
        },
      };
    }
    if (url.includes('feat-gif-lighting')) {
      return {
        default: {
          manifest: installedList[3].manifest,
          slotComponents: {},
        },
      };
    }
    throw new Error(`Unexpected import: ${url}`);
  };

  const result = await loadInstalledExternalExtensions(registry, {
    listInstalled: async () => installedList,
    importer: fakeImporter,
  });

  assert.equal(result.loaded.length, 2);
  assert.deepEqual(
    result.loaded.map((x) => x.id),
    ['mchose-keyboard', 'feat-gif-lighting']
  );

  assert.equal(result.failed.length, 2);
  assert.deepEqual(
    result.failed.map((x) => x.id),
    ['broken-keyboard', 'future-keyboard']
  );

  assert.ok(registry.get('mchose-keyboard'));
  assert.ok(registry.get('feat-gif-lighting'));
  assert.equal(registry.get('broken-keyboard'), null);
  assert.equal(registry.get('future-keyboard'), null);
});

test('detectRecommendedExtensions matches uninstalled HID devices read-only and deduplicates interfaces', () => {
  let hidWriteAttempted = false;
  const makeTrappedHidDevice = (vendorId, productId, productName) =>
    Object.freeze({
      vendorId,
      productId,
      productName,
      open() {
        hidWriteAttempted = true;
        throw new Error('HID open() must never be called');
      },
      sendReport() {
        hidWriteAttempted = true;
        throw new Error('HID sendReport() must never be called');
      },
      sendFeatureReport() {
        hidWriteAttempted = true;
        throw new Error('HID sendFeatureReport() must never be called');
      },
    });

  // Plug in:
  // - SparkLink ES68 (already installed -> must be excluded)
  // - MCHOSE GT 75 exposed on 2 HID interfaces (not installed -> recommended once)
  // - MCHOSE A5 V3 Ultra+ mouse (not installed -> recommended once)
  // - Unknown headset VID/PID (must be ignored)
  const scannedDevices = [
    makeTrappedHidDevice(0x1ca6, 0x1c24, 'SparkLink ES68'),
    makeTrappedHidDevice(0x3837, 0x302d, 'MCHOSE GT 75 Interface 0'),
    makeTrappedHidDevice(0x3837, 0x302d, 'MCHOSE GT 75 Interface 1'),
    makeTrappedHidDevice(0x3837, 0x1014, 'MCHOSE A5 V3 Ultra+'),
    makeTrappedHidDevice(0x046d, 0xc099, 'Unknown Headset'),
  ];

  const installedMap = {
    'sparklink-keyboard': { installed: true, enabled: true },
    'mchose-keyboard': { installed: false, enabled: false },
  };

  const recommendations = detectRecommendedExtensions(
    scannedDevices,
    OFFICIAL_EXTENSION_REGISTRY.extensions,
    installedMap
  );

  assert.equal(hidWriteAttempted, false, 'Recommender must be strictly read-only');
  assert.deepEqual(
    recommendations.map((r) => r.extensionId),
    ['mchose-keyboard', 'mchose-mouse']
  );
  assert.equal(recommendations[0].matchedLabel, 'MCHOSE GT 75');
  assert.equal(recommendations[0].matchedHints.length, 1);
  assert.equal(recommendations[1].matchedHints.length, 1);
});

// ============================================================================
// 7. CLI pack-afext.cjs end-to-end & guardrail checks
// ============================================================================

test('tools/pack-afext.cjs packs and signs an extension directory and prints JSON summary', () => {
  const tmpRoot = makeTempDir('afext-cli-');
  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const privateKeyPath = path.join(tmpRoot, 'dev-ed25519.pem');
    fs.writeFileSync(privateKeyPath, privateKey.export({ type: 'pkcs8', format: 'pem' }), 'utf8');

    const { extDir } = createSampleDeviceExtensionDir(tmpRoot);
    const outPath = path.join(tmpRoot, 'cli-out.afext');
    const cliPath = path.join(SOURCE_ROOT, 'tools', 'pack-afext.cjs');

    const stdout = execFileSync(
      process.execPath,
      [cliPath, extDir, outPath, '--key', privateKeyPath],
      { encoding: 'utf8' }
    );
    const summary = JSON.parse(stdout);

    assert.equal(summary.outPath, outPath);
    assert.equal(summary.id, 'mchose-keyboard');
    assert.ok(summary.sizeBytes > 0);
    assert.equal(summary.sha256, computeSha256Hex(fs.readFileSync(outPath)));
    assert.ok(typeof summary.signature === 'string' && summary.signature.length > 20);

    // Verify the CLI output installs cleanly with matching public key
    const manager = new ExtensionManager({
      extensionsDir: path.join(tmpRoot, 'exts'),
      trustedPublicKeys: [publicKey.export({ type: 'spki', format: 'pem' })],
    });
    const res = manager.installFromArchive(outPath, {
      expectedSha256: summary.sha256,
      signatureBase64: summary.signature,
    });
    assert.equal(res.meta.verified, true);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('all authored afext runtime files contain zero Emoji and zero native alert/confirm calls', () => {
  const authoredFiles = [
    path.join(SOURCE_ROOT, 'electron', 'extensionManager.js'),
    path.join(SOURCE_ROOT, 'src', 'shell', 'ExtensionLoader.js'),
    path.join(SOURCE_ROOT, 'tools', 'pack-afext.cjs'),
    path.join(SOURCE_ROOT, 'tests', 'unit', 'afextRuntime.test.mjs'),
  ];

  const emojiRegex = /\p{Extended_Pictographic}/u;
  const dialogCallRegex = /\b(?:window\.)?(?:alert|confirm)\s*\(/;

  for (const filePath of authoredFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      emojiRegex.test(content),
      false,
      `File must contain zero Emoji: ${path.relative(SOURCE_ROOT, filePath)}`
    );
    assert.equal(
      dialogCallRegex.test(content),
      false,
      `File must contain zero alert/confirm calls: ${path.relative(SOURCE_ROOT, filePath)}`
    );
  }
});
