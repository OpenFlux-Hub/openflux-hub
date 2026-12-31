import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EMPTY_SHELL_STORAGE_KEY,
  resolveInitialEmptyShellMode,
  persistEmptyShellMode,
  createEmptyShellInstalledMap,
  applyEmptyShellModeToRegistry,
} from '../../src/shell/emptyShellState.js';
import { ModuleRegistry, detectRecommendedExtensions } from '../../src/shell/index.js';
import {
  BUILTIN_MODULES,
  registerBuiltinModules,
  registerOptionalStoreModules,
} from '../../src/modules/index.js';
import {
  OFFICIAL_EXTENSION_REGISTRY,
  createDefaultInstalledState,
} from '../../src/constants/extensionRegistrySeed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EMPTY_SHELL_STATE_PATH = path.resolve(__dirname, '../../src/shell/emptyShellState.js');
const DEVICE_HOME_PATH = path.resolve(__dirname, '../../src/components/DeviceHomeView.jsx');
const EXT_CENTER_PATH = path.resolve(__dirname, '../../src/components/ExtensionCenterView.jsx');
const TEST_FILE_PATH = path.resolve(__dirname, './emptyShellMode.test.mjs');

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };
}

test('resolveInitialEmptyShellMode respects ?empty_shell URL priority > localStorage > default false', () => {
  assert.equal(EMPTY_SHELL_STORAGE_KEY, 'astraflux_empty_shell_mode_v1');
  assert.deepEqual(createEmptyShellInstalledMap(), {});

  const storageOff = createMemoryStorage({ [EMPTY_SHELL_STORAGE_KEY]: '0' });
  const storageOn = createMemoryStorage({ [EMPTY_SHELL_STORAGE_KEY]: '1' });
  const storageEmpty = createMemoryStorage();

  // URL parameter has highest priority
  assert.equal(resolveInitialEmptyShellMode({ search: '?empty_shell=1', storage: storageOff }), true);
  assert.equal(resolveInitialEmptyShellMode({ search: '?foo=bar&empty_shell=0', storage: storageOn }), false);
  assert.equal(resolveInitialEmptyShellMode({ search: '?empty_shell=true', storage: storageOff }), true);
  assert.equal(resolveInitialEmptyShellMode({ search: '?empty_shell=false', storage: storageOn }), false);

  // Fallback to localStorage when URL param is absent or invalid
  assert.equal(resolveInitialEmptyShellMode({ search: '', storage: storageOn }), true);
  assert.equal(resolveInitialEmptyShellMode({ search: '?mock_discover=1', storage: storageOff }), false);
  assert.equal(resolveInitialEmptyShellMode({ search: '?empty_shell=invalid', storage: storageOn }), true);

  // Default is false (lossless transition for existing users)
  assert.equal(resolveInitialEmptyShellMode({ search: '', storage: storageEmpty }), false);
  assert.equal(resolveInitialEmptyShellMode(), false);

  // persistEmptyShellMode round-trips cleanly
  persistEmptyShellMode(true, storageEmpty);
  assert.equal(storageEmpty.getItem(EMPTY_SHELL_STORAGE_KEY), '1');
  assert.equal(resolveInitialEmptyShellMode({ search: '', storage: storageEmpty }), true);
  persistEmptyShellMode(false, storageEmpty);
  assert.equal(storageEmpty.getItem(EMPTY_SHELL_STORAGE_KEY), '0');
  assert.equal(resolveInitialEmptyShellMode({ search: '', storage: storageEmpty }), false);
});

test('applyEmptyShellModeToRegistry yields 0 built-in drivers, preserves external .afext, and restores smoothly', () => {
  const registry = new ModuleRegistry({ storage: null });
  registerBuiltinModules(registry);
  registerOptionalStoreModules(registry);
  assert.equal(BUILTIN_MODULES.length, 4);

  const defaultMap = createDefaultInstalledState(OFFICIAL_EXTENSION_REGISTRY);

  // 1. Enable empty shell mode without external packages -> 0 device drivers & 0 HID filters
  const emptyMap = applyEmptyShellModeToRegistry(registry, true, defaultMap);
  assert.deepEqual(emptyMap, {});
  assert.equal(registry.getEnabledDeviceModules().length, 0);
  assert.equal(registry.getAggregatedHidFilters().length, 0);
  for (const id of Object.keys(defaultMap)) {
    assert.equal(registry.isInstalled(id), false, `${id} should be uninstalled in empty shell mode`);
    assert.equal(registry.isEnabled(id), false, `${id} should be disabled in empty shell mode`);
  }

  // 2. Install an external .afext device module (e.g. wooting-keyboard) + external override of mchose-keyboard
  const externalWootingMod = {
    manifest: {
      id: 'wooting-keyboard',
      type: 'device',
      name: 'Wooting 磁轴外部扩展',
      vendor: 'wooting',
      category: 'keyboard',
      version: '1.2.0',
      sdkApiVersion: 1,
      hidFilters: [{ vendorId: 0x31e3, productId: 0x1310, usagePage: 0xff55 }],
      provides: ['cap:rgb.live-frame@1'],
      permissions: ['webhid'],
    },
    entryUrl: 'af-ext://wooting-keyboard/entry.mjs',
    match: () => ({ matched: false }),
  };
  registry.register(externalWootingMod, {
    installed: true,
    enabled: true,
    unsigned: true,
    source: 'unsigned-archive',
    overrideState: true,
  });

  // Also simulate user installing an external .afext version of mchose-keyboard
  registry.install('mchose-keyboard', {
    enabled: true,
    unsigned: false,
    source: 'remote-official',
  });

  // Re-applying empty shell mode must NOT remove either external .afext package
  const afterReapplyEmpty = applyEmptyShellModeToRegistry(registry, true, defaultMap, {
    externalIds: new Set(['wooting-keyboard', 'mchose-keyboard']),
  });
  assert.equal(registry.isInstalled('sparklink-keyboard'), false);
  assert.equal(registry.isInstalled('mchose-mouse'), false);
  assert.equal(registry.isInstalled('feat-auto-switch'), false);
  assert.equal(registry.isInstalled('wooting-keyboard'), true);
  assert.equal(registry.isEnabled('wooting-keyboard'), true);
  assert.equal(registry.isInstalled('mchose-keyboard'), true);
  assert.equal(registry.isEnabled('mchose-keyboard'), true);
  assert.ok(afterReapplyEmpty['wooting-keyboard']?.installed);
  assert.ok(afterReapplyEmpty['mchose-keyboard']?.installed);
  assert.equal(afterReapplyEmpty['sparklink-keyboard'], undefined);

  // 3. Turn off empty shell mode -> smoothly restores built-in transitional defaults without touching external .afext
  const restoredMap = applyEmptyShellModeToRegistry(registry, false, defaultMap, {
    externalIds: new Set(['wooting-keyboard', 'mchose-keyboard']),
    currentInstalledMap: afterReapplyEmpty,
  });
  assert.equal(registry.isInstalled('sparklink-keyboard'), true);
  assert.equal(registry.isEnabled('sparklink-keyboard'), true);
  assert.equal(registry.isInstalled('mchose-mouse'), true);
  assert.equal(registry.isEnabled('mchose-mouse'), true);
  assert.equal(registry.isInstalled('feat-auto-switch'), true);
  assert.equal(registry.isInstalled('wooting-keyboard'), true);
  assert.equal(registry.isEnabled('wooting-keyboard'), true);
  assert.ok(restoredMap['sparklink-keyboard']?.installed);
  assert.ok(restoredMap['mchose-keyboard']?.installed);
  assert.ok(restoredMap['mchose-mouse']?.installed);
  assert.ok(restoredMap['feat-auto-switch']?.installed);
  assert.ok(restoredMap['wooting-keyboard']?.installed);
  assert.equal(registry.getState('mchose-keyboard')?.source, 'remote-official');
});

test('Empty shell mode plug-and-play recommends SparkLink, MCHOSE, and ATK extensions on device scan', () => {
  const emptyInstalledMap = createEmptyShellInstalledMap();
  const scannedHidDevices = [
    { vendorId: 0x1ca6, productId: 0x1c24, productName: 'SparkLink ES68' },
    { vendorId: 0x3837, productId: 0x302d, productName: 'MCHOSE GT 75' },
    { vendorId: 0x3837, productId: 0x1014, productName: 'MCHOSE A5 V3 Ultra+' },
    { vendorId: 0x373b, productId: 0x1064, productName: 'ATK RS7 / Edge 60' },
  ];

  const recs = detectRecommendedExtensions(
    scannedHidDevices,
    OFFICIAL_EXTENSION_REGISTRY.extensions,
    emptyInstalledMap
  );

  const recIds = recs.map((r) => r.extensionId).sort();
  assert.deepEqual(recIds, [
    'atk-keyboard',
    'mchose-keyboard',
    'mchose-mouse',
    'sparklink-keyboard',
  ]);

  const sparklinkRec = recs.find((r) => r.extensionId === 'sparklink-keyboard');
  const mchoseKbRec = recs.find((r) => r.extensionId === 'mchose-keyboard');
  const atkRec = recs.find((r) => r.extensionId === 'atk-keyboard');
  assert.equal(sparklinkRec?.matchedLabel, 'SparkLink ES68');
  assert.equal(mchoseKbRec?.matchedLabel, 'MCHOSE GT 75');
  assert.equal(atkRec?.matchedLabel, 'ATK RS7 / Edge 60');

  // Once SparkLink is installed, it disappears from recommendations immediately
  const afterInstallMap = {
    'sparklink-keyboard': { installed: true, enabled: true, version: '1.0.0' },
  };
  const nextRecs = detectRecommendedExtensions(
    scannedHidDevices,
    OFFICIAL_EXTENSION_REGISTRY.extensions,
    afterInstallMap
  );
  assert.deepEqual(
    nextRecs.map((r) => r.extensionId).sort(),
    ['atk-keyboard', 'mchose-keyboard', 'mchose-mouse']
  );
});

test('Visual & security contract gate on empty shell files (zero Emoji, semantic CSS vars, reduced-motion)', () => {
  const emptyShellSrc = fs.readFileSync(EMPTY_SHELL_STATE_PATH, 'utf8');
  const homeSrc = fs.readFileSync(DEVICE_HOME_PATH, 'utf8');
  const extCenterSrc = fs.readFileSync(EXT_CENTER_PATH, 'utf8');
  const testSrc = fs.readFileSync(TEST_FILE_PATH, 'utf8');

  for (const [label, content] of [
    ['emptyShellState.js', emptyShellSrc],
    ['DeviceHomeView.jsx', homeSrc],
    ['ExtensionCenterView.jsx', extCenterSrc],
    ['emptyShellMode.test.mjs', testSrc],
  ]) {
    assert.equal(EMOJI_RE.test(content), false, `${label} must contain ZERO Emoji characters`);
    assert.doesNotMatch(
      content,
      /#(?:fff|ffffff|000|000000)\b/i,
      `${label} must not hardcode pure white/black hex colors`
    );
  }

  assert.ok(homeSrc.includes('data-testid="empty-shell-stage"'));
  assert.ok(homeSrc.includes('0 已装驱动 · 纯空壳底座'));
  assert.ok(homeSrc.includes('prefers-reduced-motion'));
  assert.ok(homeSrc.includes('导入 .afext'));
  assert.ok(extCenterSrc.includes('data-testid="empty-shell-toggle"'));
  assert.ok(extCenterSrc.includes('纯空壳模式'));
});
