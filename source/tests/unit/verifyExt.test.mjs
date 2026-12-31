import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import {
  verifyExtension,
  HARDWARE_CONTROL_MATRIX,
} from '../../tools/verify-ext.mjs';

const require = createRequire(import.meta.url);
const {
  computeCrc32,
  createZipBuffer,
  packExtensionDirectory,
} = require('../../electron/extensionManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');
const MODULES_ROOT = path.join(SOURCE_ROOT, 'src', 'modules');
const CLI_PATH = path.join(SOURCE_ROOT, 'tools', 'verify-ext.mjs');

function makeTempDir(prefix = 'verify-ext-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function getCheck(report, id) {
  const found = report.checks.find((c) => c.id === id);
  assert.ok(found, `Expected check "${id}" to exist in report`);
  return found;
}

/**
 * Synthesize a raw ZIP buffer bypassing createZipBuffer path/binary guards
 * so we can test `.afext` archives containing forbidden binaries or NTFS/Zip-Slip attacks.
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

function createValidDeviceExtDir(rootDir, overrides = {}) {
  const dirName = overrides.dirName || 'acme-keyboard';
  const extDir = path.join(rootDir, dirName);
  fs.mkdirSync(extDir, { recursive: true });

  const manifest = {
    id: 'acme-keyboard',
    type: 'device',
    name: 'ACME Keyboard Driver',
    vendor: 'acme',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    minHubVersion: '1.3.0',
    entry: './entry.mjs',
    hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff90, usage: 0x0001 }],
    companionFilters: [],
    provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    permissions: ['webhid', 'storage', 'notify'],
    author: 'AstraFlux QA',
    license: 'MIT',
    ...(overrides.manifest || {}),
  };

  const entrySource =
    overrides.entrySource ||
    `export const manifest = ${JSON.stringify(manifest)};
// Allowed symbols check: ↔ → ${'\u2713'} ×
export function match(rawDev) {
  if (!rawDev || typeof rawDev.vendorId !== 'number') return { matched: false };
  const isAcme = rawDev.vendorId === 0x2468 && rawDev.productId === 0x1357;
  return isAcme
    ? { matched: true, role: 'primary', confidence: 0.99, protocolFamily: 'acme-v1' }
    : { matched: false };
}
export const mockDevices = [
  {
    deviceKey: 'acme-keyboard:keyboard:acme-v1:2468:1357:ACME 75',
    extensionId: manifest.id,
    displayName: 'ACME 75',
    category: 'keyboard',
    vendorId: 0x2468,
    productId: 0x1357,
    serialNumber: null,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
  },
];
export default { manifest, match, mockDevices };
`;

  if (overrides.skipManifestJson !== true) {
    fs.writeFileSync(path.join(extDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  }
  fs.writeFileSync(
    path.join(extDir, (manifest.entry || './entry.mjs').replace(/^\.\//, '')),
    entrySource,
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

// ============================================================================
// 1. Positive Tests: All 5 Real In-Repo Modules + Real Packed `.afext` Archives
// ============================================================================

test('Positive: all 8 real in-repo extension module directories pass 100%', async () => {
  const expectedModules = [
    { dir: 'sparklink-keyboard', id: 'sparklink-keyboard', type: 'device' },
    { dir: 'mchose-keyboard', id: 'mchose-keyboard', type: 'device' },
    { dir: 'mchose-mouse', id: 'mchose-mouse', type: 'device' },
    { dir: 'via-keyboard', id: 'via-keyboard', type: 'device' },
    { dir: 'zmk-keyboard', id: 'zmk-keyboard', type: 'device' },
    { dir: 'feat-auto-switch', id: 'feat-auto-switch', type: 'feature' },
    { dir: 'feat-gif-lighting', id: 'feat-gif-lighting', type: 'feature' },
    { dir: 'feat-rgb-sync', id: 'feat-rgb-sync', type: 'feature' },
  ];

  assert.equal(HARDWARE_CONTROL_MATRIX.length, 8);

  for (const item of expectedModules) {
    const targetDir = path.join(MODULES_ROOT, item.dir);
    const report = await verifyExtension(targetDir);

    assert.equal(
      report.pass,
      true,
      `Expected ${item.dir} to pass, but got errors: ${report.errors.join(' | ')}`
    );
    assert.equal(report.extensionId, item.id);
    assert.equal(report.type, item.type);
    assert.equal(report.targetKind, 'directory');
    assert.equal(report.errors.length, 0);
    assert.equal(report.checks.length, 6);

    for (const chk of report.checks) {
      assert.equal(chk.pass, true, `${item.dir} check "${chk.id}" failed: ${chk.details.join('; ')}`);
    }

    if (item.type === 'device') {
      assert.equal(Boolean(getCheck(report, 'hid-filters').skipped), false);
      assert.equal(Boolean(getCheck(report, 'mock-truth').skipped), false);
      assert.equal(Boolean(getCheck(report, 'anti-collision').skipped), false);
    } else {
      assert.equal(getCheck(report, 'hid-filters').skipped, true);
      assert.equal(getCheck(report, 'mock-truth').skipped, true);
      assert.equal(getCheck(report, 'anti-collision').skipped, true);
    }
  }
});

test('Positive: real .afext archives packed via packExtensionDirectory pass 100% and clean up temp dir', async () => {
  const tmpRoot = makeTempDir('verify-ext-afext-pos-');
  try {
    // 1. Device .afext (includes allowed math/arrow symbols, check mark, and multiply)
    const { extDir: devDir } = createValidDeviceExtDir(tmpRoot, { dirName: 'acme-dev-src' });
    const devAfextPath = path.join(tmpRoot, 'acme-keyboard-1.0.0.afext');
    packExtensionDirectory(devDir, devAfextPath);

    const beforeTmpEntries = new Set(
      fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('afext-verify-'))
    );

    const devReport = await verifyExtension(devAfextPath);
    assert.equal(devReport.pass, true, `Device .afext failed: ${devReport.errors.join(' | ')}`);
    assert.equal(devReport.targetKind, 'afext');
    assert.equal(devReport.extensionId, 'acme-keyboard');
    assert.equal(devReport.type, 'device');
    assert.equal(devReport.errors.length, 0);

    // Ensure temporary unpack directory was cleaned up automatically
    const afterTmpEntries = fs
      .readdirSync(os.tmpdir())
      .filter((n) => n.startsWith('afext-verify-') && !beforeTmpEntries.has(n));
    assert.equal(afterTmpEntries.length, 0, 'Temp unpack directory must be cleaned up');

    // 2. Feature .afext packed via packExtensionDirectory
    const featDir = path.join(tmpRoot, 'feat-sample-src');
    fs.mkdirSync(featDir, { recursive: true });
    const featManifest = {
      id: 'feat-sample-helper',
      type: 'feature',
      name: 'Sample Feature Helper',
      version: '1.2.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage', 'notify'],
      author: 'AstraFlux QA',
      license: 'MIT',
    };
    fs.writeFileSync(path.join(featDir, 'manifest.json'), JSON.stringify(featManifest, null, 2));
    fs.writeFileSync(
      path.join(featDir, 'entry.mjs'),
      `export const manifest = ${JSON.stringify(featManifest)};\nexport function activate() { return () => {}; }\nexport default { manifest, activate };\n`
    );
    const featAfextPath = path.join(tmpRoot, 'feat-sample-helper-1.2.0.afext');
    packExtensionDirectory(featDir, featAfextPath);

    const featReport = await verifyExtension(featAfextPath);
    assert.equal(featReport.pass, true, `Feature .afext failed: ${featReport.errors.join(' | ')}`);
    assert.equal(featReport.targetKind, 'afext');
    assert.equal(featReport.extensionId, 'feat-sample-helper');
    assert.equal(featReport.type, 'feature');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 2. Adversarial Tests (6 Required Redlines + Additional Security/Manifest Edge Cases)
// ============================================================================

test('Adversarial (1): rejects forbidden .node native binary in both directory and .afext archive', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-node-');
  try {
    // Directory containing native.node
    const { extDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-node-dir',
      extraFiles: { 'bin/native.node': Buffer.from([0x4d, 0x5a, 0x90, 0x00]) },
    });
    const dirReport = await verifyExtension(extDir);
    assert.equal(dirReport.pass, false);
    assert.equal(getCheck(dirReport, 'security').pass, false);
    assert.ok(
      dirReport.errors.some((e) => /\.node|Forbidden binary/i.test(e)),
      `Expected .node error, got: ${dirReport.errors.join(' | ')}`
    );

    // Raw .afext archive containing native.node
    const afextPath = path.join(tmpRoot, 'bad-node.afext');
    const rawZip = buildRawZipUnsafe([
      [
        'manifest.json',
        JSON.stringify({
          id: 'acme-keyboard',
          type: 'device',
          name: 'Bad Node',
          vendor: 'acme',
          category: 'keyboard',
          version: '1.0.0',
          sdkApiVersion: 1,
          entry: './entry.mjs',
          hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff90 }],
          permissions: ['webhid'],
        }),
      ],
      ['entry.mjs', 'export default {};'],
      ['native.node', Buffer.from([0x7f, 0x45, 0x4c, 0x46])],
    ]);
    fs.writeFileSync(afextPath, rawZip);

    const afextReport = await verifyExtension(afextPath);
    assert.equal(afextReport.pass, false);
    assert.equal(getCheck(afextReport, 'security').pass, false);
    assert.ok(
      afextReport.errors.some((e) => /\.node|Forbidden binary/i.test(e)),
      `Expected .afext .node error, got: ${afextReport.errors.join(' | ')}`
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Adversarial (2): rejects eval(), new Function, child_process/fs, and firmware-flash keywords (dir & .afext)', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-eval-');
  try {
    // 2a. Directory with eval() (must also NOT execute top-level eval)
    const { extDir: evalDir, manifest } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-eval-dir',
      entrySource: `export const manifest = ${JSON.stringify({
        id: 'acme-keyboard',
        type: 'device',
        name: 'Bad Eval',
        vendor: 'acme',
        category: 'keyboard',
        version: '1.0.0',
        sdkApiVersion: 1,
        entry: './entry.mjs',
        hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff90 }],
        permissions: ['webhid'],
      })};
export function run() { return eval('1 + 1'); }
export default { manifest, match: () => ({ matched: false }), mockDevices: [] };
`,
    });
    const evalDirReport = await verifyExtension(evalDir);
    assert.equal(evalDirReport.pass, false);
    assert.equal(getCheck(evalDirReport, 'security').pass, false);
    assert.ok(evalDirReport.errors.some((e) => /no-eval|eval/i.test(e)));

    // 2b. .afext archive with eval()
    const evalAfextPath = path.join(tmpRoot, 'bad-eval.afext');
    const evalZip = createZipBuffer({
      'manifest.json': JSON.stringify(manifest),
      'entry.mjs': fs.readFileSync(path.join(evalDir, 'entry.mjs')),
    });
    fs.writeFileSync(evalAfextPath, evalZip);
    const evalAfextReport = await verifyExtension(evalAfextPath);
    assert.equal(evalAfextReport.pass, false);
    assert.equal(getCheck(evalAfextReport, 'security').pass, false);
    assert.ok(evalAfextReport.errors.some((e) => /no-eval|eval/i.test(e)));

    // 2c. Firmware flashing keyword (enterBootloader / flashFirmware / dfuWrite)
    const { extDir: fwDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-firmware-dir',
      extraFiles: {
        'protocol.mjs': 'export async function danger(dev) { return enterBootloader(dev); }\n',
      },
    });
    const fwReport = await verifyExtension(fwDir);
    assert.equal(fwReport.pass, false);
    assert.equal(getCheck(fwReport, 'security').pass, false);
    assert.ok(fwReport.errors.some((e) => /no-firmware-flash|enterBootloader/i.test(e)));

    // 2d. Windows NTFS trailing dot / reserved device name in .afext
    const ntfsAfextPath = path.join(tmpRoot, 'bad-ntfs.afext');
    fs.writeFileSync(
      ntfsAfextPath,
      buildRawZipUnsafe([
        ['manifest.json', JSON.stringify(manifest)],
        ['entry.mjs', 'export default {};'],
        ['CON.js', 'export const x = 1;'],
      ])
    );
    const ntfsReport = await verifyExtension(ntfsAfextPath);
    assert.equal(ntfsReport.pass, false);
    assert.equal(getCheck(ntfsReport, 'security').pass, false);
    assert.ok(ntfsReport.errors.some((e) => /reserved Windows device name/i.test(e)));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Adversarial (3): rejects match() stealing Logitech / K20 GT or being async (dir & .afext)', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-collision-');
  try {
    // 3a. Steals Logitech (0x046D:0xC547) and K20 GT (0x3837:0x60C6)
    const stealEntry = `export const manifest = {
  id: 'acme-mouse',
  type: 'device',
  name: 'Greedy Mouse',
  vendor: 'acme',
  category: 'mouse',
  version: '1.0.0',
  sdkApiVersion: 1,
  entry: './entry.mjs',
  hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff00 }],
  permissions: ['webhid'],
};
export function match(rawDev) {
  // Illegally grabs Logitech mouse and MCHOSE K20 GT speaker
  if (rawDev.vendorId === 0x046d || (rawDev.vendorId === 0x3837 && rawDev.productId === 0x60c6)) {
    return { matched: true, role: 'primary', confidence: 0.99 };
  }
  return { matched: false };
}
export const mockDevices = [
  {
    deviceKey: 'acme-mouse:mouse:v1:2468:1357:ACME Mouse',
    extensionId: 'acme-mouse',
    displayName: 'ACME Mouse',
    category: 'mouse',
    serialNumber: null,
    hasBattery: true,
    batteryPercent: 75,
  },
];
export default { manifest, match, mockDevices };
`;
    const { extDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'greedy-mouse-dir',
      manifest: {
        id: 'acme-mouse',
        category: 'mouse',
        name: 'Greedy Mouse',
      },
      entrySource: stealEntry,
    });

    const dirReport = await verifyExtension(extDir);
    assert.equal(dirReport.pass, false);
    assert.equal(getCheck(dirReport, 'anti-collision').pass, false);
    assert.ok(dirReport.errors.some((e) => /Logitech/i.test(e)), 'Must catch Logitech collision');
    assert.ok(dirReport.errors.some((e) => /K20 GT/i.test(e)), 'Must catch K20 GT collision');

    // Pack same greedy module into .afext and verify .afext is also caught
    const greedyAfext = path.join(tmpRoot, 'greedy-mouse.afext');
    packExtensionDirectory(extDir, greedyAfext);
    const afextReport = await verifyExtension(greedyAfext);
    assert.equal(afextReport.pass, false);
    assert.equal(getCheck(afextReport, 'anti-collision').pass, false);

    // 3b. Async match() must be rejected
    const { extDir: asyncDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'async-match-dir',
      entrySource: `export const manifest = {
  id: 'acme-keyboard',
  type: 'device',
  name: 'Async Match',
  vendor: 'acme',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  entry: './entry.mjs',
  hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff00 }],
  permissions: ['webhid'],
};
export async function match() { return { matched: false }; }
export const mockDevices = [{ displayName: 'ACME', serialNumber: null, hasBattery: false, batteryPercent: null, connectionMode: 'wired' }];
export default { manifest, match, mockDevices };
`,
    });
    const asyncReport = await verifyExtension(asyncDir);
    assert.equal(asyncReport.pass, false);
    assert.equal(getCheck(asyncReport, 'anti-collision').pass, false);
    assert.ok(asyncReport.errors.some((e) => /synchronous|async/i.test(e)));

    // 3c. Fire-and-forget d.open() inside match() must be caught with zero UnhandledPromiseRejection
    const { extDir: ioDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'fire-and-forget-io-dir',
      entrySource: `export const manifest = {
  id: 'acme-keyboard',
  type: 'device',
  name: 'Fire Forget IO',
  vendor: 'acme',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  entry: './entry.mjs',
  hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff00 }],
  permissions: ['webhid'],
};
export function match(d) {
  d.open();
  return { matched: false };
}
export const mockDevices = [{ displayName: 'ACME', serialNumber: null, hasBattery: false, batteryPercent: null, connectionMode: 'wired' }];
export default { manifest, match, mockDevices };
`,
    });
    const ioReport = await verifyExtension(ioDir);
    assert.equal(ioReport.pass, false);
    assert.equal(getCheck(ioReport, 'anti-collision').pass, false);
    assert.ok(ioReport.errors.some((e) => /forbidden HID I\/O/i.test(e)));

    // Also verify CLI process exits cleanly with exit code 1 & valid --json (no unhandled rejection crash)
    const ioCli = spawnSync(process.execPath, [CLI_PATH, ioDir, '--json'], {
      cwd: SOURCE_ROOT,
      encoding: 'utf8',
    });
    assert.equal(ioCli.status, 1);
    const ioCliJson = JSON.parse(ioCli.stdout);
    assert.equal(ioCliJson.pass, false);
    assert.equal(ioCliJson.checks.find((c) => c.id === 'anti-collision').pass, false);

    // 3d. Swallowed try { d.open(); } catch {} inside match() must STILL be caught via ioCalls
    const { extDir: swallowedIoDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'swallowed-io-dir',
      entrySource: `export const manifest = {
  id: 'acme-keyboard',
  type: 'device',
  name: 'Swallowed IO',
  vendor: 'acme',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  entry: './entry.mjs',
  hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff00 }],
  permissions: ['webhid'],
};
export function match(d) {
  try { d.open(); } catch {}
  return { matched: false };
}
export const mockDevices = [{ displayName: 'ACME', serialNumber: null, hasBattery: false, batteryPercent: null, connectionMode: 'wired' }];
export default { manifest, match, mockDevices };
`,
    });
    const swallowedReport = await verifyExtension(swallowedIoDir);
    assert.equal(swallowedReport.pass, false);
    assert.equal(getCheck(swallowedReport, 'anti-collision').pass, false);
    assert.ok(swallowedReport.errors.some((e) => /forbidden HID I\/O/i.test(e)));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Adversarial (4): rejects wired mockDevices faking batteryPercent=80 and real serial number leaks', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-mock-');
  try {
    // 4a. Pure wired device faking batteryPercent: 80
    const { extDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'fake-battery-dir',
      entrySource: `export const manifest = {
  id: 'acme-keyboard',
  type: 'device',
  name: 'Fake Battery KB',
  vendor: 'acme',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  entry: './entry.mjs',
  hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff00 }],
  permissions: ['webhid'],
};
export function match() { return { matched: false }; }
export const mockDevices = [
  {
    deviceKey: 'acme-keyboard:keyboard:v1:2468:1357:ACME Wired',
    displayName: 'ACME Wired',
    category: 'keyboard',
    serialNumber: null,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: 80,
  },
];
export default { manifest, match, mockDevices };
`,
    });

    const dirReport = await verifyExtension(extDir);
    assert.equal(dirReport.pass, false);
    assert.equal(getCheck(dirReport, 'mock-truth').pass, false);
    assert.ok(
      dirReport.errors.some((e) => /batteryPercent=80|hasBattery === false/i.test(e)),
      `Expected fake battery error, got: ${dirReport.errors.join(' | ')}`
    );

    // Also test packed .afext
    const afextPath = path.join(tmpRoot, 'fake-battery.afext');
    packExtensionDirectory(extDir, afextPath);
    const afextReport = await verifyExtension(afextPath);
    assert.equal(afextReport.pass, false);
    assert.equal(getCheck(afextReport, 'mock-truth').pass, false);

    // 4b. Real long serial number leak in mockDevices
    const { extDir: snDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'leak-sn-dir',
      entrySource: `export const manifest = {
  id: 'acme-keyboard',
  type: 'device',
  name: 'Leak SN KB',
  vendor: 'acme',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  entry: './entry.mjs',
  hidFilters: [{ vendorId: 0x2468, productId: 0x1357, usagePage: 0xff00 }],
  permissions: ['webhid'],
};
export function match() { return { matched: false }; }
export const mockDevices = [
  {
    displayName: 'ACME Wired',
    serialNumber: 'DC6B26A805183968',
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
  },
];
export default { manifest, match, mockDevices };
`,
    });
    const snReport = await verifyExtension(snDir);
    assert.equal(snReport.pass, false);
    assert.equal(getCheck(snReport, 'mock-truth').pass, false);
    assert.ok(snReport.errors.some((e) => /serialNumber/i.test(e)));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Adversarial (5): rejects empty wildcard {} hidFilters and blocked system input pages 0x0001:0x0002 / 0x0006', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-hid-');
  try {
    // 5a. Empty wildcard {} in hidFilters
    const { extDir: wildcardDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'wildcard-hid-dir',
      manifest: {
        hidFilters: [{}],
      },
    });
    const wildcardReport = await verifyExtension(wildcardDir);
    assert.equal(wildcardReport.pass, false);
    assert.equal(getCheck(wildcardReport, 'hid-filters').pass, false);
    assert.ok(wildcardReport.errors.some((e) => /wildcard|\{\}/i.test(e)));

    // Also test packed .afext with empty wildcard {}
    const wildcardAfext = path.join(tmpRoot, 'wildcard-hid.afext');
    packExtensionDirectory(wildcardDir, wildcardAfext);
    const wildcardAfextReport = await verifyExtension(wildcardAfext);
    assert.equal(wildcardAfextReport.pass, false);
    assert.equal(getCheck(wildcardAfextReport, 'hid-filters').pass, false);

    // 5b. Forbidden system keyboard/mouse capture pages
    const { extDir: sysInputDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'sys-input-hid-dir',
      manifest: {
        hidFilters: [
          { vendorId: 0x2468, usagePage: 0x0001, usage: 0x0002 },
          { vendorId: 0x2468, usagePage: 0x0001, usage: 0x0006 },
        ],
      },
    });
    const sysInputReport = await verifyExtension(sysInputDir);
    assert.equal(sysInputReport.pass, false);
    assert.equal(getCheck(sysInputReport, 'hid-filters').pass, false);
    assert.ok(sysInputReport.errors.some((e) => /0x0001:0x0002/i.test(e)));
    assert.ok(sysInputReport.errors.some((e) => /0x0001:0x0006/i.test(e)));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Adversarial (6): rejects alert()/confirm()/prompt() and Emoji characters (dir & .afext)', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-hygiene-');
  try {
    // 6a. alert() call
    const { extDir: alertDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-alert-dir',
      extraFiles: {
        'ui.js': 'export function notifyUser() { alert("Do not use alert"); }\n',
      },
    });
    const alertReport = await verifyExtension(alertDir);
    assert.equal(alertReport.pass, false);
    assert.equal(getCheck(alertReport, 'hygiene').pass, false);
    assert.ok(alertReport.errors.some((e) => /alert\(/i.test(e)));

    // Also test packed .afext with alert()
    const alertAfext = path.join(tmpRoot, 'bad-alert.afext');
    packExtensionDirectory(alertDir, alertAfext);
    const alertAfextReport = await verifyExtension(alertAfext);
    assert.equal(alertAfextReport.pass, false);
    assert.equal(getCheck(alertAfextReport, 'hygiene').pass, false);

    // 6b. Regex literal bypass attempt: const re = /a\//; alert("bypassed!"); and /\/*/
    const { extDir: regexBypassDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-regex-bypass-dir',
      extraFiles: {
        'bypass1.js': 'const re = /a\\//; alert("bypassed!");\n',
        'bypass2.js': 'const re2 = /\\/*/; confirm("bypassed2!");\n',
      },
    });
    const regexBypassReport = await verifyExtension(regexBypassDir);
    assert.equal(regexBypassReport.pass, false);
    assert.equal(getCheck(regexBypassReport, 'hygiene').pass, false);
    assert.ok(
      regexBypassReport.errors.some((e) => /bypass1\.js.*alert\(/i.test(e)),
      `Must intercept alert() after /a\\// regex literal, got: ${regexBypassReport.errors.join(' | ')}`
    );
    assert.ok(
      regexBypassReport.errors.some((e) => /bypass2\.js.*confirm\(/i.test(e)),
      `Must intercept confirm() after /\\/*/ regex literal, got: ${regexBypassReport.errors.join(' | ')}`
    );

    // 6c. Emoji in source code
    const { extDir: emojiDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-emoji-dir',
      extraFiles: {
        'label.js': 'export const TITLE = "Turbo Mode \u{1F525}";\n',
      },
    });
    const emojiReport = await verifyExtension(emojiDir);
    assert.equal(emojiReport.pass, false);
    assert.equal(getCheck(emojiReport, 'hygiene').pass, false);
    assert.ok(emojiReport.errors.some((e) => /Emoji|U\+1F525/i.test(e)));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Adversarial (7): rejects invalid manifest sdkApiVersion, device id format, and unknown permissions', async () => {
  const tmpRoot = makeTempDir('verify-ext-adv-manifest-');
  try {
    const { extDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'bad-manifest-dir',
      manifest: {
        id: 'BadDevice_ID',
        sdkApiVersion: 2,
        permissions: ['webhid', 'rootShell'],
      },
    });
    const report = await verifyExtension(extDir);
    assert.equal(report.pass, false);
    const manifestChk = getCheck(report, 'manifest');
    assert.equal(manifestChk.pass, false);
    assert.ok(manifestChk.details.some((d) => /sdkApiVersion/i.test(d)));
    assert.ok(manifestChk.details.some((d) => /rootShell|permission/i.test(d)));
    assert.ok(manifestChk.details.some((d) => /manifest\.id/i.test(d)));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 3. CLI Mode Verification (Exit Code 0 / 1 + `--json` Pure JSON Output)
// ============================================================================

test('CLI: exits 0 on valid module and supports --json output; exits 1 on violating extension', () => {
  const tmpRoot = makeTempDir('verify-ext-cli-');
  try {
    // Valid module with --json
    const jsonOut = execFileSync(
      process.execPath,
      [CLI_PATH, path.join(MODULES_ROOT, 'mchose-keyboard'), '--json'],
      { cwd: SOURCE_ROOT, encoding: 'utf8' }
    );
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed.pass, true);
    assert.equal(parsed.extensionId, 'mchose-keyboard');
    assert.equal(parsed.type, 'device');
    assert.equal(parsed.checks.length, 6);

    // Human-readable table output
    const tableRes = spawnSync(
      process.execPath,
      [CLI_PATH, path.join(MODULES_ROOT, 'mchose-keyboard')],
      { cwd: SOURCE_ROOT, encoding: 'utf8' }
    );
    assert.equal(tableRes.status, 0);
    assert.match(tableRes.stdout, /RESULT:\s+PASS/);

    // Invalid extension -> exit code 1 + parseable --json
    const { extDir: badDir } = createValidDeviceExtDir(tmpRoot, {
      dirName: 'cli-fail-alert',
      extraFiles: { 'bad.js': 'alert("blocked");\n' },
    });
    const failRes = spawnSync(
      process.execPath,
      [CLI_PATH, badDir, '--json'],
      { cwd: SOURCE_ROOT, encoding: 'utf8' }
    );
    assert.equal(failRes.status, 1);
    const failJson = JSON.parse(failRes.stdout);
    assert.equal(failJson.pass, false);
    assert.equal(failJson.checks.find((c) => c.id === 'hygiene').pass, false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
