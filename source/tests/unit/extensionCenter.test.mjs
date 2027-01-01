import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  OFFICIAL_EXTENSION_REGISTRY,
  OFFICIAL_SOURCE_META,
  CAPABILITY_META,
  DEVICE_SUPPORT_MODES,
  SUPPORT_MODE_META,
  resolveDeviceSupportMode,
  isCapabilityOnlyDeviceModule,
  compareSemver,
  isExtensionUpdateAvailable,
  createDefaultInstalledState,
  filterExtensions,
  validateCustomSourceUrl,
  validateLocalExtensionManifest,
  mergeLocalInstalledIntoRegistry,
} from '../../src/constants/extensionRegistrySeed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_FILE_PATH = path.resolve(__dirname, '../../src/constants/extensionRegistrySeed.js');
const VIEW_FILE_PATH = path.resolve(__dirname, '../../src/components/ExtensionCenterView.jsx');
const TEST_FILE_PATH = path.resolve(__dirname, './extensionCenter.test.mjs');

const DEVICE_ID_RE = /^[a-z0-9]+-(keyboard|mouse|pad|other)$/;
const FEATURE_ID_RE = /^[a-z0-9][a-z0-9-]{2,48}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const CAP_ID_RE = /^cap:[a-z0-9-]+\.[a-z0-9-]+@\d+$/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('OFFICIAL_EXTENSION_REGISTRY matches SDK v1 schema and includes all 14 active extensions', () => {
  assert.equal(OFFICIAL_EXTENSION_REGISTRY.registryVersion, 1);
  assert.ok(Array.isArray(OFFICIAL_EXTENSION_REGISTRY.extensions));
  assert.equal(OFFICIAL_EXTENSION_REGISTRY.extensions.length, 14);
  assert.equal(OFFICIAL_SOURCE_META.readonly, true);
  assert.equal(OFFICIAL_SOURCE_META.verified, true);
  assert.ok(
    OFFICIAL_SOURCE_META.url.startsWith('https://cnb.cool/OpenFlux-Hub/extension-registry/'),
    'OFFICIAL_SOURCE_META.url must prioritize CNB fast-path'
  );
  assert.ok(
    Array.isArray(OFFICIAL_SOURCE_META.mirrorUrls) &&
      OFFICIAL_SOURCE_META.mirrorUrls.includes(
        'https://github.com/OpenFlux-Hub/extension-registry/releases/latest/download/registry.json'
      ),
    'OFFICIAL_SOURCE_META.mirrorUrls must include GitHub fallback'
  );

  const byId = new Map(OFFICIAL_EXTENSION_REGISTRY.extensions.map((e) => [e.id, e]));
  assert.equal(byId.size, 14, 'All extension IDs must be unique');
  assert.equal(byId.has('lingbao-keyboard'), false, 'lingbao-keyboard preview package must be removed');
  assert.equal(byId.has('feat-audio-sync'), false, 'feat-audio-sync is merged into feat-rgb-sync');
  assert.equal(byId.has('feat-screen-studio'), false, 'feat-screen-studio should be hidden until a screen device exists');

  const expectedDeviceIds = [
    'sparklink-keyboard',
    'mchose-keyboard',
    'mchose-mouse',
    'atk-keyboard',
    'via-keyboard',
    'zmk-keyboard',
  ];
  const expectedFeatureIds = [
    'feat-auto-switch',
    'feat-gif-lighting',
    'feat-rgb-sync',
    'feat-tray-battery',
    'feat-openrgb-bridge',
    'feat-game-linkage',
    'feat-razer-chroma',
    'feat-rgb-network',
  ];

  for (const id of expectedDeviceIds) {
    const ext = byId.get(id);
    assert.ok(ext, `Missing required device extension: ${id}`);
    assert.equal(ext.type, 'device');
    assert.match(ext.id, DEVICE_ID_RE);
    assert.ok(DEVICE_SUPPORT_MODES.includes(ext.supportMode), `${id} should declare a valid supportMode`);
    assert.ok(Array.isArray(ext.provides), `${id} provides must be an array`);
    if (ext.supportMode !== 'standalone-driver') {
      assert.ok(ext.provides.length > 0, `${id} should provide capabilities`);
    }
    assert.ok(Array.isArray(ext.vidPidHints) && ext.vidPidHints.length > 0, `${id} should declare vidPidHints`);
  }

  for (const id of expectedFeatureIds) {
    const ext = byId.get(id);
    assert.ok(ext, `Missing required feature extension: ${id}`);
    assert.equal(ext.type, 'feature');
    assert.match(ext.id, FEATURE_ID_RE);
    assert.ok(Array.isArray(ext.requires) && ext.requires.length > 0, `${id} should declare requires`);
  }

  // Verify specific cross-plugin capability pairing
  assert.ok(byId.get('feat-auto-switch').requires.includes('cap:profile.slot@1'));
  assert.ok(byId.get('feat-gif-lighting').requires.includes('cap:rgb.live-frame@1'));
  assert.ok(byId.get('feat-rgb-sync').requires.includes('cap:rgb.live-frame@1'));
  assert.ok(byId.get('feat-tray-battery').requires.includes('cap:battery.status@1'));
  assert.ok(byId.get('feat-openrgb-bridge').requires.includes('cap:rgb.live-frame@1'));
  assert.ok(byId.get('feat-game-linkage').requires.includes('cap:rgb.live-frame@1'));
  assert.equal(byId.get('feat-game-linkage').parentExtensionId, 'feat-rgb-sync');
  assert.ok(byId.get('mchose-mouse').provides.includes('cap:rgb.live-frame@1'));
  assert.ok(byId.get('mchose-mouse').provides.includes('cap:battery.status@1'));

  // Verify universal metadata invariants
  for (const ext of OFFICIAL_EXTENSION_REGISTRY.extensions) {
    assert.equal(ext.sdkApiVersion, 1, `${ext.id} must target sdkApiVersion: 1`);
    assert.equal(ext.verified, true, `${ext.id} in official registry must be verified: true`);
    assert.match(ext.version, SEMVER_RE, `${ext.id} version must be valid SemVer`);
    assert.match(ext.sha256, SHA256_RE, `${ext.id} sha256 must be 64-char hex`);
    assert.ok(typeof ext.name === 'string' && ext.name.length >= 2 && ext.name.length <= 48);
    assert.ok(typeof ext.vendor === 'string' && ext.vendor.length > 0);
    assert.ok(typeof ext.category === 'string' && ext.category.length > 0);
    assert.ok(typeof ext.description === 'string' && ext.description.length > 10);
    assert.ok(typeof ext.sizeLabel === 'string' && ext.sizeLabel.length > 0);
    assert.ok(typeof ext.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ext.updatedAt));
    assert.equal(typeof ext.defaultInstalled, 'boolean');

    for (const cap of [...(ext.provides || []), ...(ext.requires || [])]) {
      assert.match(cap, CAP_ID_RE, `Invalid capability ID "${cap}" on ${ext.id}`);
      assert.ok(CAPABILITY_META[cap], `Missing CAPABILITY_META for ${cap}`);
    }
  }

  // Verify defaultInstalled split: built-in ready modules installed, extra store packages available
  assert.equal(byId.get('sparklink-keyboard').defaultInstalled, true);
  assert.equal(byId.get('mchose-keyboard').defaultInstalled, true);
  assert.equal(byId.get('mchose-mouse').defaultInstalled, true);
  assert.equal(byId.get('feat-auto-switch').defaultInstalled, true);
  assert.equal(byId.get('atk-keyboard').defaultInstalled, false);
  assert.equal(byId.get('via-keyboard').defaultInstalled, false);
  assert.equal(byId.get('via-keyboard').supportMode, 'full-driver');
  assert.ok(byId.get('via-keyboard').provides.includes('cap:rgb.live-frame@1'));
  assert.equal(byId.get('zmk-keyboard').defaultInstalled, false);
  assert.equal(byId.get('zmk-keyboard').supportMode, 'standalone-driver');
  assert.equal(byId.get('feat-gif-lighting').defaultInstalled, false);
  assert.equal(byId.get('feat-rgb-sync').defaultInstalled, false);
  assert.equal(byId.get('feat-tray-battery').defaultInstalled, false);
  assert.equal(byId.get('feat-openrgb-bridge').defaultInstalled, false);
  assert.equal(byId.get('feat-game-linkage').defaultInstalled, false);
  assert.equal(byId.get('feat-razer-chroma').defaultInstalled, false);
  assert.equal(byId.get('feat-rgb-network').defaultInstalled, false);
});

test('compareSemver, isExtensionUpdateAvailable, and createDefaultInstalledState work accurately', () => {
  assert.equal(compareSemver('1.2.0', '1.1.9'), 1);
  assert.equal(compareSemver('1.0.0', '1.0.0'), 0);
  assert.equal(compareSemver('0.9.4', '1.0.0'), -1);
  assert.equal(compareSemver('1.0.0', '1.0.0-beta.1'), 1);
  assert.equal(compareSemver('v2.0.0', '1.9.9'), 1);

  const defaults = createDefaultInstalledState(OFFICIAL_EXTENSION_REGISTRY);
  assert.deepEqual(
    Object.keys(defaults).sort(),
    ['feat-auto-switch', 'mchose-keyboard', 'mchose-mouse', 'sparklink-keyboard']
  );

  const mchoseKb = OFFICIAL_EXTENSION_REGISTRY.extensions.find((e) => e.id === 'mchose-keyboard');
  assert.equal(isExtensionUpdateAvailable(mchoseKb, defaults['mchose-keyboard']), false);
  assert.equal(
    isExtensionUpdateAvailable(mchoseKb, { installed: true, enabled: true, version: '0.9.0' }),
    true
  );
  assert.equal(isExtensionUpdateAvailable(mchoseKb, null), false);
});

test('filterExtensions supports multi-dimensional filtering (query, typeFilter, statusFilter)', () => {
  const list = OFFICIAL_EXTENSION_REGISTRY.extensions;
  const installedMap = {
    'sparklink-keyboard': { installed: true, enabled: true, version: '0.9.0' }, // updatable
    'mchose-keyboard': { installed: true, enabled: false, version: '1.0.1' }, // disabled
    'mchose-mouse': { installed: true, enabled: true, version: '1.0.0' },
    'feat-auto-switch': { installed: true, enabled: true, version: '1.0.0' },
  };

  // Type filtering
  const devices = filterExtensions(list, { typeFilter: 'device', installedMap });
  assert.equal(devices.length, 6);
  assert.ok(devices.every((e) => e.type === 'device'));

  const features = filterExtensions(list, { typeFilter: 'feature', installedMap });
  assert.equal(features.length, 8);
  assert.ok(features.every((e) => e.type === 'feature'));

  // Status filtering
  const installed = filterExtensions(list, { statusFilter: 'installed', installedMap });
  assert.equal(installed.length, 4);

  const available = filterExtensions(list, { statusFilter: 'available', installedMap });
  assert.equal(available.length, 10);

  const updatable = filterExtensions(list, { statusFilter: 'updatable', installedMap });
  assert.deepEqual(
    updatable.map((e) => e.id),
    ['sparklink-keyboard']
  );

  const disabled = filterExtensions(list, { statusFilter: 'disabled', installedMap });
  assert.deepEqual(
    disabled.map((e) => e.id),
    ['mchose-keyboard']
  );

  const enabled = filterExtensions(list, { statusFilter: 'enabled', installedMap });
  assert.equal(enabled.length, 3);

  // Query filtering (name, capability ID, VID/PID model label, case-insensitive)
  const profileMatches = filterExtensions(list, { query: 'cap:profile.slot@1', installedMap });
  assert.deepEqual(
    profileMatches.map((e) => e.id).sort(),
    ['atk-keyboard', 'feat-auto-switch', 'mchose-keyboard', 'mchose-mouse', 'sparklink-keyboard']
  );

  const dockMatches = filterExtensions(list, { query: 'magdock', installedMap });
  assert.deepEqual(
    dockMatches.map((e) => e.id).sort(),
    ['feat-rgb-sync', 'mchose-mouse']
  );

  // Combined filters
  const combined = filterExtensions(list, {
    query: 'mchose',
    typeFilter: 'device',
    statusFilter: 'enabled',
    installedMap,
  });
  assert.deepEqual(
    combined.map((e) => e.id),
    ['mchose-mouse']
  );

  // Defensive handling
  assert.deepEqual(filterExtensions(null, { query: 'abc' }), []);
});

test('validateCustomSourceUrl enforces HTTPS security while allowing localhost dev URLs', () => {
  const validHttps = validateCustomSourceUrl('https://community.example.com/ext/registry.json');
  assert.equal(validHttps.valid, true);
  assert.equal(validHttps.isLocalDev, false);
  assert.equal(validHttps.normalizedUrl, 'https://community.example.com/ext/registry.json');
  assert.equal(validHttps.warnings.length, 0);

  const validLocalhost = validateCustomSourceUrl('http://localhost:8787/registry.json');
  assert.equal(validLocalhost.valid, true);
  assert.equal(validLocalhost.isLocalDev, true);
  assert.ok(validLocalhost.warnings.length > 0);

  const validLoopback = validateCustomSourceUrl('http://127.0.0.1:3000/api/registry');
  assert.equal(validLoopback.valid, true);
  assert.equal(validLoopback.isLocalDev, true);

  // Rejected cases
  assert.equal(validateCustomSourceUrl('').valid, false);
  assert.equal(validateCustomSourceUrl('   ').valid, false);
  assert.equal(validateCustomSourceUrl('not-a-valid-url').valid, false);
  assert.equal(validateCustomSourceUrl('http://untrusted.example.com/registry.json').valid, false);
  assert.equal(validateCustomSourceUrl('javascript:void(0)').valid, false);
  assert.equal(validateCustomSourceUrl('file:///C:/Users/test/registry.json').valid, false);
  assert.equal(validateCustomSourceUrl('data:application/json,{}').valid, false);
  assert.equal(validateCustomSourceUrl('https://user:pass@example.com/registry.json').valid, false);
});

test('validateLocalExtensionManifest validates SDK v1 device and feature manifests and enforces safety redlines', () => {
  // Valid device manifest (JSON string)
  const validDeviceJson = JSON.stringify({
    id: 'wooting-keyboard',
    type: 'device',
    name: 'Wooting 磁轴测试驱动',
    vendor: 'wooting',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    entry: './entry.mjs',
    hidFilters: [{ vendorId: 0x31e3, productId: 0x1310, usagePage: 0xff55 }],
    provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    permissions: ['webhid', 'storage'],
    author: 'Community Dev',
  });
  const resDev = validateLocalExtensionManifest(validDeviceJson);
  assert.equal(resDev.valid, true);
  assert.equal(resDev.errors.length, 0);
  assert.equal(resDev.manifest.id, 'wooting-keyboard');
  assert.equal(resDev.manifest.verified, false);
  assert.equal(resDev.manifest.unsigned, true);
  assert.equal(resDev.manifest.source, 'local-dev');

  // Valid feature manifest (plain object)
  const resFeat = validateLocalExtensionManifest({
    id: 'feat-pomodoro-led',
    type: 'feature',
    name: '番茄钟灯光提醒',
    version: '0.2.1',
    sdkApiVersion: 1,
    requires: ['cap:rgb.live-frame@1'],
    permissions: ['storage', 'notify'],
  });
  assert.equal(resFeat.valid, true);
  assert.equal(resFeat.manifest.type, 'feature');
  assert.equal(resFeat.manifest.verified, false);

  // Reject wrong sdkApiVersion
  const badApi = validateLocalExtensionManifest({
    id: 'feat-test-api',
    type: 'feature',
    name: 'Test API',
    version: '1.0.0',
    sdkApiVersion: 2,
  });
  assert.equal(badApi.valid, false);
  assert.ok(badApi.errors.some((e) => e.includes('sdkApiVersion')));

  // Reject invalid device ID naming
  const badDevId = validateLocalExtensionManifest({
    id: 'MyInvalidDevice',
    type: 'device',
    name: 'Bad Device',
    vendor: 'demo',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    hidFilters: [{ vendorId: 0x1234 }],
  });
  assert.equal(badDevId.valid, false);

  // Reject forbidden standard system keyboard/mouse HID input collection (0x0001:0x0006 & 0x0001:0x0002)
  const forbiddenHid = validateLocalExtensionManifest({
    id: 'evil-keyboard',
    type: 'device',
    name: 'Evil Keylogger',
    vendor: 'evil',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    hidFilters: [{ vendorId: 0x1234, usagePage: 0x0001, usage: 0x0006 }],
  });
  assert.equal(forbiddenHid.valid, false);
  assert.ok(forbiddenHid.errors.some((e) => e.includes('0x0001:0x0002')));

  // Reject .node native binary & path traversal
  const nativeEntry = validateLocalExtensionManifest({
    id: 'feat-native-bad',
    type: 'feature',
    name: 'Native Bad',
    version: '1.0.0',
    sdkApiVersion: 1,
    entry: './addon.node',
  });
  assert.equal(nativeEntry.valid, false);
  assert.ok(nativeEntry.errors.some((e) => e.includes('.node')));

  const traversalEntry = validateLocalExtensionManifest({
    id: 'feat-traversal-bad',
    type: 'feature',
    name: 'Traversal Bad',
    version: '1.0.0',
    sdkApiVersion: 1,
    entry: '../escape.mjs',
  });
  assert.equal(traversalEntry.valid, false);

  // Reject invalid capability format and unknown permission
  const badCapAndPerm = validateLocalExtensionManifest({
    id: 'feat-bad-caps',
    type: 'feature',
    name: 'Bad Caps',
    version: '1.0.0',
    sdkApiVersion: 1,
    requires: ['invalid-cap-name'],
    permissions: ['child_process'],
  });
  assert.equal(badCapAndPerm.valid, false);
  assert.equal(badCapAndPerm.errors.length, 2);

  // Reject malformed JSON string
  const badJson = validateLocalExtensionManifest('{broken-json');
  assert.equal(badJson.valid, false);

  // Support Mode A (capability-only) & Mode B (standalone-driver with empty provides)
  const modeA = validateLocalExtensionManifest({
    id: 'lite-keyboard',
    type: 'device',
    supportMode: 'capability-only',
    name: 'Lite Bridge Keyboard',
    vendor: 'lite',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    hidFilters: [{ vendorId: 0x1234, usagePage: 0xff00 }],
    provides: ['cap:profile.slot@1'],
  });
  assert.equal(modeA.valid, true);
  assert.equal(modeA.manifest.supportMode, 'capability-only');

  const modeB = validateLocalExtensionManifest({
    id: 'solo-keyboard',
    type: 'device',
    supportMode: 'standalone-driver',
    name: 'Standalone Keyboard',
    vendor: 'solo',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    hidFilters: [{ vendorId: 0x1234, usagePage: 0xff00 }],
    provides: [],
  });
  assert.equal(modeB.valid, true);
  assert.equal(modeB.manifest.supportMode, 'standalone-driver');

  const badMode = validateLocalExtensionManifest({
    id: 'badmode-keyboard',
    type: 'device',
    supportMode: 'invalid-mode',
    name: 'Invalid Mode Keyboard',
    vendor: 'demo',
    category: 'keyboard',
    version: '1.0.0',
    sdkApiVersion: 1,
    hidFilters: [{ vendorId: 0x1234, usagePage: 0xff00 }],
  });
  assert.equal(badMode.valid, false);
  assert.ok(badMode.errors.some((e) => e.includes('supportMode')));
});

test('supportMode helpers cleanly distinguish Mode A, Mode B, Mode C, and sparklink-keyboard', () => {
  for (const mode of DEVICE_SUPPORT_MODES) {
    assert.ok(SUPPORT_MODE_META[mode]?.label);
    assert.ok(SUPPORT_MODE_META[mode]?.description);
  }

  const modeAMod = {
    manifest: {
      id: 'lite-keyboard',
      type: 'device',
      supportMode: 'capability-only',
      provides: ['cap:profile.slot@1'],
    },
    WorkspaceComponent: null,
  };
  assert.equal(resolveDeviceSupportMode(modeAMod), 'capability-only');
  assert.equal(isCapabilityOnlyDeviceModule(modeAMod), true);

  const inferredModeAMod = {
    manifest: {
      id: 'inferred-keyboard',
      type: 'device',
      provides: ['cap:rgb.live-frame@1'],
    },
    WorkspaceComponent: null,
  };
  assert.equal(resolveDeviceSupportMode(inferredModeAMod), 'capability-only');
  assert.equal(isCapabilityOnlyDeviceModule(inferredModeAMod), true);

  const modeBMod = {
    manifest: {
      id: 'solo-keyboard',
      type: 'device',
      provides: [],
    },
    WorkspaceComponent: () => null,
  };
  assert.equal(resolveDeviceSupportMode(modeBMod), 'standalone-driver');
  assert.equal(isCapabilityOnlyDeviceModule(modeBMod), false);

  const modeCMod = {
    manifest: {
      id: 'mchose-keyboard',
      type: 'device',
      provides: ['cap:rgb.live-frame@1'],
    },
    WorkspaceComponent: () => null,
  };
  assert.equal(resolveDeviceSupportMode(modeCMod), 'full-driver');
  assert.equal(isCapabilityOnlyDeviceModule(modeCMod), false);

  // Critical guard: sparklink-keyboard uses WorkspaceComponent = null for built-in driver view
  const sparklinkMod = {
    manifest: {
      id: 'sparklink-keyboard',
      type: 'device',
      provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    },
    WorkspaceComponent: null,
  };
  assert.equal(resolveDeviceSupportMode(sparklinkMod), 'full-driver');
  assert.equal(isCapabilityOnlyDeviceModule(sparklinkMod), false);
});

test('Zero-Emoji, security redlines, and theme variable contract gate on all owned files', () => {
  const seedSource = fs.readFileSync(SEED_FILE_PATH, 'utf8');
  const viewSource = fs.readFileSync(VIEW_FILE_PATH, 'utf8');
  const testSource = fs.readFileSync(TEST_FILE_PATH, 'utf8');

  for (const [label, content] of [
    ['extensionRegistrySeed.js', seedSource],
    ['ExtensionCenterView.jsx', viewSource],
    ['extensionCenter.test.mjs', testSource],
  ]) {
    assert.equal(
      EMOJI_RE.test(content),
      false,
      `${label} must contain ZERO Emoji characters`
    );
    assert.doesNotMatch(
      content,
      /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/,
      `${label} must not call native alert/confirm/prompt`
    );
    assert.doesNotMatch(
      content,
      /\beval\s*\(|\bnew\s+Function\s*\(/,
      `${label} must not use eval or new Function`
    );
  }

  // Required CSS theme variables in ExtensionCenterView.jsx
  for (const cssVar of [
    'var(--surface-glass-card)',
    'var(--surface-elevated)',
    'var(--text-primary)',
    'var(--text-secondary)',
    'var(--text-muted)',
    'var(--border-hairline)',
    'var(--accent-color)',
  ]) {
    assert.ok(
      viewSource.includes(cssVar),
      `ExtensionCenterView.jsx must use theme CSS variable ${cssVar}`
    );
  }

  // Must not hardcode #ffffff / #000000 page backgrounds
  assert.doesNotMatch(viewSource, /#(?:fff|ffffff|000|000000)\b/i);

  // Key UI structures & warning copy presence
  assert.ok(viewSource.includes('我的扩展'));
  assert.ok(viewSource.includes('扩展仓库'));
  assert.ok(viewSource.includes('自定义仓库源'));
  assert.ok(viewSource.includes('第三方未签名仓库安全警示'));
  assert.ok(viewSource.includes('未签名开发源'));
});

test('mergeLocalInstalledIntoRegistry preserves locally imported extensions across remote registry refreshes', () => {
  const official = [
    { id: 'sparklink-keyboard', type: 'device', name: 'SparkLink', version: '1.0.0', verified: true, source: 'official' },
  ];
  const localDevEntry = {
    id: 'razer-mouse',
    type: 'device',
    name: 'Razer Viper Local Dev',
    version: '0.1.0',
    verified: false,
    unsigned: true,
    source: 'local-dev',
    sizeLabel: '本地包',
  };
  const installedMap = {
    'sparklink-keyboard': { installed: true, enabled: true, version: '1.0.0', verified: true, source: 'official' },
    'razer-mouse': { installed: true, enabled: true, version: '0.1.0', verified: false, unsigned: true, source: 'local-dev' },
  };
  const merged = mergeLocalInstalledIntoRegistry(official, [...official, localDevEntry], installedMap, []);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((e) => e.id === 'razer-mouse')?.source, 'local-dev');

  // Recovers metadata from registeredModules if previousRegistry was cleared
  const recovered = mergeLocalInstalledIntoRegistry(official, official, installedMap, [
    { manifest: { id: 'razer-mouse', type: 'device', name: 'Razer Viper', version: '0.1.0' } },
  ]);
  assert.equal(recovered.length, 2);
  assert.equal(recovered.find((e) => e.id === 'razer-mouse')?.unsigned, true);

  // Does not keep uninstalled local-dev entries
  const afterUninstall = mergeLocalInstalledIntoRegistry(official, [...official, localDevEntry], {
    'sparklink-keyboard': installedMap['sparklink-keyboard'],
  }, []);
  assert.equal(afterUninstall.length, 1);

  // Never lets local copy override a verified official entry with same id
  const noOverride = mergeLocalInstalledIntoRegistry(official, [...official, { ...official[0], name: 'Fake Local' }], installedMap, []);
  assert.equal(noOverride.find((e) => e.id === 'sparklink-keyboard')?.name, 'SparkLink');
});

test('validateLocalExtensionManifest enforces exact VID:PID nativeHidFilters while keeping WebHID blocks', () => {
  const okNative = validateLocalExtensionManifest({
    id: 'razer-mouse',
    type: 'device',
    name: 'Razer Viper V3 Pro',
    vendor: 'razer',
    category: 'mouse',
    version: '0.1.0',
    sdkApiVersion: 1,
    permissions: ['nativeHid', 'storage'],
    nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0, usagePage: 0x0001, usage: 0x0002 }],
  });
  assert.equal(okNative.valid, true);
  assert.equal(okNative.manifest.nativeHidFilters.length, 1);
  assert.ok(okNative.warnings.some((w) => w.includes('nativeHid')));

  const missingPid = validateLocalExtensionManifest({
    id: 'razer-mouse',
    type: 'device',
    name: 'Razer Wildcard',
    vendor: 'razer',
    category: 'mouse',
    version: '0.1.0',
    sdkApiVersion: 1,
    permissions: ['nativeHid'],
    nativeHidFilters: [{ vendorId: 0x1532 }],
  });
  assert.equal(missingPid.valid, false);
  assert.ok(missingPid.errors.some((e) => e.includes('productId')));

  const missingPerm = validateLocalExtensionManifest({
    id: 'razer-mouse',
    type: 'device',
    name: 'Razer Missing Perm',
    vendor: 'razer',
    category: 'mouse',
    version: '0.1.0',
    sdkApiVersion: 1,
    permissions: ['storage'],
    nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0 }],
  });
  assert.equal(missingPerm.valid, false);
  assert.ok(missingPerm.errors.some((e) => e.includes('nativeHid')));

  const blockedWebHid = validateLocalExtensionManifest({
    id: 'razer-mouse',
    type: 'device',
    name: 'Razer Bad WebHID',
    vendor: 'razer',
    category: 'mouse',
    version: '0.1.0',
    sdkApiVersion: 1,
    permissions: ['webhid', 'nativeHid'],
    hidFilters: [{ vendorId: 0x1532, productId: 0x00c0, usagePage: 0x0001, usage: 0x0002 }],
    nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0 }],
  });
  assert.equal(blockedWebHid.valid, false);
  assert.ok(blockedWebHid.errors.some((e) => e.includes('hidFilters[0]')));
});
