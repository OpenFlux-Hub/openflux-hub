import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  TRAY_BATTERY_THRESHOLDS,
  resolveBatteryVisualTone,
  selectPrimaryBatteryDevice,
  renderTrayBatteryPngBuffer,
} = require('../../electron/trayBatteryIcon.js');
const {
  computeTrayPopupBounds,
} = require('../../electron/trayMenuManager.js');

import { capabilityBus } from '../../src/shell/CapabilityBus.js';
import {
  DEFAULT_TRAY_BATTERY_CONFIG,
  LOW_BATTERY_COOLDOWN_MS,
  TRAY_BATTERY_CAPABILITY_ID,
  TrayBatteryService,
  evaluateLowBatteryAlert,
  normalizeTrayBatteryConfig,
} from '../../src/services/trayBatteryService.js';
import featTrayBatteryModule from '../../src/modules/feat-tray-battery/index.js';
import { BUILTIN_MODULES, OPTIONAL_STORE_MODULES } from '../../src/modules/index.js';
import { OFFICIAL_EXTENSION_REGISTRY } from '../../src/constants/extensionRegistrySeed.js';
import {
  LOW_BATTERY_CRITICAL_THRESHOLDS,
  LOW_BATTERY_WARN_THRESHOLDS,
  createDefaultSceneLighting,
  evaluateLayeredCanvasColorAt,
  rgbSyncEngine,
} from '../../src/services/rgbSyncEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');
const ELECTRON_ROOT = path.resolve(__dirname, '../../electron');

test('trayBatteryIcon resolves thresholds, filters real non-mock devices, and renders valid 32x32 PNG icons', () => {
  assert.deepEqual(TRAY_BATTERY_THRESHOLDS, { warn: 30, critical: 15 });

  assert.equal(resolveBatteryVisualTone(85, false).level, 'normal');
  assert.equal(resolveBatteryVisualTone(30, false).level, 'warn');
  assert.equal(resolveBatteryVisualTone(30, false).colorHex, '#F97316');
  assert.equal(resolveBatteryVisualTone(15, false).level, 'critical');
  assert.equal(resolveBatteryVisualTone(15, false).colorHex, '#EF4444');
  assert.equal(resolveBatteryVisualTone(12, true).level, 'charging');
  assert.equal(resolveBatteryVisualTone(12, true).colorHex, '#22C55E');

  // Strict hardware truth: ignore mock, wired, null battery, disconnected; pick lowest non-charging first
  const primary = selectPrimaryBatteryDevice([
    { id: 'mock1', isMock: true, connected: true, hasBattery: true, batteryPercent: 5, charging: false },
    { id: 'wired1', isMock: false, connected: true, hasBattery: false, batteryPercent: null, charging: false },
    { id: 'null1', isMock: false, connected: true, hasBattery: true, batteryPercent: null, charging: false },
    { id: 'offline1', isMock: false, connected: false, hasBattery: true, batteryPercent: 8, charging: false },
    { id: 'chg1', isMock: false, connected: true, hasBattery: true, batteryPercent: 10, charging: true },
    { id: 'kb1', isMock: false, connected: true, hasBattery: true, batteryPercent: 62, charging: false },
    { id: 'ms1', isMock: false, connected: true, hasBattery: true, batteryPercent: 24, charging: false },
  ]);
  assert.equal(primary?.id, 'ms1');

  // If only charging real wireless device exists, still display it
  const onlyCharging = selectPrimaryBatteryDevice([
    { id: 'chg1', isMock: false, connected: true, hasBattery: true, batteryPercent: 45, charging: true },
    { id: 'wired1', isMock: false, connected: true, hasBattery: false, batteryPercent: null },
  ]);
  assert.equal(onlyCharging?.id, 'chg1');

  // No real battery device -> null
  assert.equal(selectPrimaryBatteryDevice([
    { id: 'wired1', isMock: false, connected: true, hasBattery: false, batteryPercent: null },
    { id: 'mock1', isMock: true, connected: true, hasBattery: true, batteryPercent: 80 },
  ]), null);

  // PNG encoding validation across states including 100% 3-digit layout
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const normalBuf = renderTrayBatteryPngBuffer({ percent: 84, charging: false, size: 32 });
  const warnBuf = renderTrayBatteryPngBuffer({ percent: 25, charging: false, size: 32 });
  const critBuf = renderTrayBatteryPngBuffer({ percent: 10, charging: false, size: 32 });
  const chgBuf = renderTrayBatteryPngBuffer({ percent: 84, charging: true, size: 32 });
  const fullBuf = renderTrayBatteryPngBuffer({ percent: 100, charging: false, size: 32 });

  for (const buf of [normalBuf, warnBuf, critBuf, chgBuf, fullBuf]) {
    assert.ok(buf instanceof Buffer && buf.length > 64);
    assert.deepEqual(buf.subarray(0, 8), pngSig);
    assert.equal(buf.toString('ascii', 12, 16), 'IHDR');
    assert.equal(buf.readUInt32BE(16), 32);
    assert.equal(buf.readUInt32BE(20), 32);
  }
  assert.notEqual(Buffer.compare(normalBuf, chgBuf), 0, 'Charging bolt must alter rendered PNG');
  assert.notEqual(Buffer.compare(normalBuf, warnBuf), 0, 'Warn tone must alter rendered PNG');
  assert.notEqual(Buffer.compare(warnBuf, critBuf), 0, 'Critical tone must alter rendered PNG');
});

test('trayMenuManager computes safe bounds across taskbar edges and replaces legacy native tray menu', () => {
  const workArea = { x: 0, y: 0, width: 1920, height: 1032 };

  // Bottom taskbar
  const bBottom = computeTrayPopupBounds({
    trayBounds: { x: 1750, y: 1040, width: 32, height: 40 },
    workArea,
    width: 296,
    height: 300,
  });
  assert.ok(bBottom.x + bBottom.width <= workArea.width - 8);
  assert.ok(bBottom.y + bBottom.height <= workArea.height - 8);

  // Top taskbar
  const bTop = computeTrayPopupBounds({
    trayBounds: { x: 1700, y: 0, width: 32, height: 32 },
    workArea: { x: 0, y: 40, width: 1920, height: 1040 },
    width: 296,
    height: 300,
  });
  assert.equal(bTop.y, 48);

  // Left taskbar
  const bLeft = computeTrayPopupBounds({
    trayBounds: { x: 0, y: 900, width: 40, height: 32 },
    workArea: { x: 48, y: 0, width: 1872, height: 1080 },
    width: 296,
    height: 300,
  });
  assert.equal(bLeft.x, 56);

  // Right taskbar
  const bRight = computeTrayPopupBounds({
    trayBounds: { x: 1900, y: 900, width: 20, height: 32 },
    workArea: { x: 0, y: 0, width: 1872, height: 1080 },
    width: 296,
    height: 300,
  });
  assert.equal(bRight.x + bRight.width, 1872 - 8);

  // Verify tray-menu.html mirrors theme tokens & main.js removed native Menu.buildFromTemplate + emojis
  const html = fs.readFileSync(path.join(ELECTRON_ROOT, 'tray-menu.html'), 'utf8');
  assert.ok(html.includes('data-theme="dark"'));
  assert.ok(html.includes('data-style-preset="liquid-glass-2"'));
  assert.ok(html.includes('--accent'));
  assert.equal(/\p{Extended_Pictographic}/u.test(html), false);

  const mainSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'main.js'), 'utf8');
  assert.ok(!mainSrc.includes('Menu.buildFromTemplate'), 'main.js must replace native Menu.buildFromTemplate');
  assert.ok(!mainSrc.includes('\u{1F7E2}') && !mainSrc.includes('\u26AA') && !mainSrc.includes('\u2328\uFE0F'), 'main.js tray menu must not use legacy emojis');
  assert.ok(mainSrc.includes("powerMonitor.on('suspend'") && mainSrc.includes('tray-battery:sync-config'));
});

test('trayBatteryService enforces cooldown, hysteresis, hardware truth, and zero-overhead disable cleanup', async () => {
  const cfg = normalizeTrayBatteryConfig({
    refreshIntervalMin: 5,
    lowBatteryThreshold: 12,
    criticalBatteryThreshold: 10,
  });
  assert.equal(cfg.refreshIntervalMin, 5);
  assert.equal(cfg.lowBatteryThreshold, 15, 'low threshold must stay >= critical + 5');

  const alertMap = new Map();
  const baseTime = 1_700_000_000_000;
  const devs = [
    { id: 'ms-1', name: 'A5 V3 Ultra+', connected: true, hasBattery: true, batteryPercent: 18, charging: false },
    { id: 'wired-1', name: 'GT 75', connected: true, hasBattery: false, batteryPercent: null, charging: false },
    { id: 'mock-1', name: 'Mock MS', connected: true, hasBattery: true, batteryPercent: 5, charging: false, isMock: true },
    { id: 'chg-1', name: 'Charging KB', connected: true, hasBattery: true, batteryPercent: 8, charging: true },
  ];

  // First alert triggers warn for ms-1 only
  const first = evaluateLowBatteryAlert(devs, DEFAULT_TRAY_BATTERY_CONFIG, alertMap, baseTime);
  assert.equal(first.length, 1);
  assert.equal(first[0].deviceId, 'ms-1');
  assert.equal(first[0].severity, 'warn');

  // Within 15-min cooldown -> suppressed
  const suppressed = evaluateLowBatteryAlert(devs, DEFAULT_TRAY_BATTERY_CONFIG, alertMap, baseTime + 60_000);
  assert.equal(suppressed.length, 0);

  // Drop to critical (9%) triggers critical alert immediately
  const criticalDevs = [{ ...devs[0], batteryPercent: 9 }];
  const crit = evaluateLowBatteryAlert(criticalDevs, DEFAULT_TRAY_BATTERY_CONFIG, alertMap, baseTime + 60_000);
  assert.equal(crit.length, 1);
  assert.equal(crit[0].severity, 'critical');

  // After cooldown expires -> warn can fire again when battery is 18%
  const recoveredThenWarn = evaluateLowBatteryAlert(
    [{ ...devs[0], batteryPercent: 28 }],
    DEFAULT_TRAY_BATTERY_CONFIG,
    alertMap,
    baseTime + 120_000
  );
  assert.equal(recoveredThenWarn.length, 0, '28% >= 20+5 hysteresis clears alert state');
  const reTrigger = evaluateLowBatteryAlert(devs, DEFAULT_TRAY_BATTERY_CONFIG, alertMap, baseTime + 180_000);
  assert.equal(reTrigger.length, 1, 'After 5% hysteresis recovery, warn triggers immediately on next drop');

  // Live CapabilityBus polling + zero-overhead cleanup
  const svc = new TrayBatteryService();
  const testKey = 'unit-test:mouse:bat-01';
  let pollCalls = 0;
  capabilityBus.registerDeviceCapabilities(testKey, {
    [TRAY_BATTERY_CAPABILITY_ID]: {
      getBattery: async () => {
        pollCalls += 1;
        return { percent: 17, charging: false, connectionMode: '2.4g' };
      },
    },
  });
  const firedAlerts = [];
  svc.setCallbacks({ onAlert: (a) => firedAlerts.push(a) });
  svc.setBaseDevices([{ id: testKey, deviceKey: testKey, name: 'Test Wireless', connected: true, hasBattery: true, batteryPercent: null }]);
  try {
    svc.setPluginEnabled(true);
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(pollCalls >= 1);
    assert.equal(svc.getBatteryDevicesSnapshot()[0]?.batteryPercent, 17);
    assert.equal(firedAlerts.length, 1);
    assert.equal(firedAlerts[0].severity, 'warn');

    svc.setPluginEnabled(false);
    assert.equal(svc._timerId, null, 'Disabling plugin must clear polling timer');
    assert.equal(svc._capUnsubs.size, 0, 'Disabling plugin must clear capability subscriptions');
  } finally {
    svc.setPluginEnabled(false);
    capabilityBus.unregisterDevice(testKey);
  }
});

test('feat-tray-battery SDK v1 manifest, RGB Sync low-battery lighting, UI hooks, and zero-emoji gate', () => {
  assert.equal(BUILTIN_MODULES.length, 4, 'BUILTIN_MODULES must remain 4');
  assert.ok(OPTIONAL_STORE_MODULES.some((m) => m.manifest.id === 'feat-tray-battery'));

  const regEntry = OFFICIAL_EXTENSION_REGISTRY.extensions.find((e) => e.id === 'feat-tray-battery');
  assert.ok(regEntry, 'Registry seed must include feat-tray-battery');
  assert.equal(regEntry.type, 'feature');
  assert.equal(regEntry.defaultInstalled, false);
  assert.deepEqual(regEntry.requires, ['cap:battery.status@1']);
  assert.equal(featTrayBatteryModule.isCompatibleWith({ hasBattery: true }), true);
  assert.equal(featTrayBatteryModule.isCompatibleWith({ hasBattery: false, capabilities: [] }), false);

  // Verify RGB Sync low-battery scene lighting defaults & overlay tint
  assert.equal(LOW_BATTERY_WARN_THRESHOLDS.length, 4);
  assert.equal(LOW_BATTERY_CRITICAL_THRESHOLDS.length, 3);
  const sl = createDefaultSceneLighting();
  assert.equal(sl.lowBattery.enabled, true);

  const warnRgb = evaluateLayeredCanvasColorAt(
    0.1,
    0.85,
    2.2,
    { effectLayers: [] },
    { lowBatteryPulse: { severity: 'warn', percent: 20, bornAt: 0.4, rgb: [249, 115, 22] } }
  );
  assert.ok(warnRgb[0] > 120 && warnRgb[0] > warnRgb[2], 'Warn low-battery pulse must tint warm orange');

  const critRgb = evaluateLayeredCanvasColorAt(
    0.05,
    0.5,
    1.98,
    { effectLayers: [] },
    { lowBatteryPulse: { severity: 'critical', percent: 8, bornAt: 0, rgb: [239, 68, 68] } }
  );
  assert.ok(critRgb[0] > 120 && critRgb[0] > critRgb[1], 'Critical low-battery pulse must tint alert red');

  const rec = rgbSyncEngine.triggerLowBatteryAlert({ deviceName: 'Demo', percent: 15, severity: 'warn', preview: true });
  assert.equal(rec?.severity, 'warn');
  assert.equal(rgbSyncEngine.getRuntimeContext().lowBatteryPulse?.severity, 'warn');

  // Static UI hooks & zero-emoji gate across all delivered files
  const settingsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');
  const rgbSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');
  for (const marker of [
    'data-testid="settings-tray-battery-card"',
    'data-testid="settings-enable-tray-battery-btn"',
    'data-testid="settings-tray-battery-toggle"',
    'data-testid="settings-tray-battery-refresh-btn"',
  ]) {
    assert.ok(settingsSrc.includes(marker), `GlobalSettingsModal.jsx missing ${marker}`);
  }
  for (const marker of [
    'data-testid="rgb-sync-low-battery-card"',
    'data-testid="rgb-sync-test-low-battery-warn"',
    'data-testid="rgb-sync-test-low-battery-critical"',
  ]) {
    assert.ok(rgbSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }

  const checkFiles = [
    path.join(ELECTRON_ROOT, 'trayBatteryIcon.js'),
    path.join(ELECTRON_ROOT, 'trayMenuManager.js'),
    path.join(ELECTRON_ROOT, 'tray-menu.html'),
    path.join(ELECTRON_ROOT, 'tray-menu-preload.js'),
    path.join(SRC_ROOT, 'services/trayBatteryService.js'),
    path.join(SRC_ROOT, 'modules/feat-tray-battery/index.js'),
  ];
  for (const fp of checkFiles) {
    assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(fp, 'utf8')), false, `Emoji found in ${fp}`);
  }
});

test('trayMenuManager preloads assets at boot and rejects corrupted ASAR slices', () => {
  const { isValidTrayMenuHtml, isValidTrayPreloadScript } = require('../../electron/trayMenuManager.js');
  const html = fs.readFileSync(path.join(ELECTRON_ROOT, 'tray-menu.html'), 'utf8');
  const preload = fs.readFileSync(path.join(ELECTRON_ROOT, 'tray-menu-preload.js'), 'utf8');
  const mgrSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'trayMenuManager.js'), 'utf8');

  assert.equal(isValidTrayMenuHtml(html), true);
  assert.equal(isValidTrayPreloadScript(preload), true);
  assert.equal(
    isValidTrayMenuHtml('16.19-30.93L11.10-30.93 transform="translate(258.348)" fill="rgb(0, 110, 201)"'),
    false,
    'Corrupted SVG slice must be rejected'
  );
  assert.equal(
    isValidTrayMenuHtml("ok: true, platform: process.platform, ipcMain.handle('screen-sync:list-displays')"),
    false,
    'Corrupted main.js slice must be rejected'
  );
  assert.equal(isValidTrayPreloadScript('<html>corrupted</html>'), false);
  assert.ok(mgrSrc.includes('BOOT_TRAY_MENU_HTML'), 'trayMenuManager.js must cache HTML at boot');
  assert.ok(mgrSrc.includes('BOOT_TRAY_MENU_PRELOAD'), 'trayMenuManager.js must cache preload at boot');
  assert.ok(mgrSrc.includes('showFallbackNativeMenu'), 'trayMenuManager.js must fall back to native Menu if corrupted');
  assert.ok(html.includes('viewBox="0 0 100 100"') && html.includes('rx="9" fill="currentColor"'), 'tray-menu.html must use official OpenFlux dual-capsule brand logo');
  assert.ok(!html.includes('stroke-width="2.4"'), 'tray-menu.html must not keep legacy lightning placeholder logo');
});

test('pinned device selection, multi-device tooltip limit, and unlocked low-battery notification UI', () => {
  const { selectPrimaryBatteryDevice, buildTrayBatteryTooltip } = require('../../electron/trayBatteryIcon.js');

  const devs = [
    { id: 'ms1', deviceKey: 'mchose:ms1', name: 'MCHOSE A7', isMock: false, connected: true, hasBattery: true, batteryPercent: 78, charging: false, connectionMode: '2.4g' },
    { id: 'kb1', deviceKey: 'sparklink:kb1', name: '星闪磁轴键盘', isMock: false, connected: true, hasBattery: true, batteryPercent: 22, charging: false, connectionMode: 'ble' },
    { id: 'hs1', deviceKey: 'other:hs1', name: 'Wireless Headset', isMock: false, connected: true, hasBattery: true, batteryPercent: 45, charging: true, connectionMode: '2.4g' },
    { id: 'sl1', deviceKey: 'other:sl1', name: 'Desk Light', isMock: false, connected: true, hasBattery: true, batteryPercent: 60, sleeping: true, connectionMode: '2.4g' },
    { id: 'wired1', deviceKey: 'wired:1', name: 'Wired KB', isMock: false, connected: true, hasBattery: false, batteryPercent: null },
  ];

  // Auto picks lowest non-charging (kb1: 22%)
  assert.equal(selectPrimaryBatteryDevice(devs)?.id, 'kb1');
  // Pinned picks mchose:ms1 (78%) even though kb1 is lower
  assert.equal(selectPrimaryBatteryDevice(devs, 'mchose:ms1')?.id, 'ms1');
  // Offline/nonexistent pin safely falls back to lowest non-charging
  assert.equal(selectPrimaryBatteryDevice(devs, 'missing:dev')?.id, 'kb1');

  const tip = buildTrayBatteryTooltip(devs, 'mchose:ms1');
  assert.ok(tip.startsWith('MCHOSE A7: 78% (2.4G)'), `Pinned device must be first line: ${tip}`);
  assert.ok(tip.includes('星闪磁轴键盘: 22% (BLE)'));
  assert.ok(tip.includes('充电中'));
  assert.ok(tip.includes('休眠'));
  assert.ok(!tip.includes('Wired KB'), 'Wired device must never appear in battery tooltip');
  assert.ok(tip.length <= 120, `Tooltip must stay under Windows 127 char limit, got ${tip.length}`);

  // 6 devices truncated cleanly under 120 chars
  const manyDevs = Array.from({ length: 6 }, (_, i) => ({
    id: `d${i}`,
    deviceKey: `d${i}`,
    name: `VeryLongWirelessPeripheralName_${i}`,
    isMock: false,
    connected: true,
    hasBattery: true,
    batteryPercent: 10 + i * 15,
    connectionMode: '2.4g',
  }));
  const longTip = buildTrayBatteryTooltip(manyDevs);
  assert.ok(longTip.length <= 120);

  // Config normalization persists pinnedDeviceKey
  assert.equal(normalizeTrayBatteryConfig({ pinnedDeviceKey: '  mchose:ms1  ' }).pinnedDeviceKey, 'mchose:ms1');
  assert.equal(normalizeTrayBatteryConfig({ pinnedDeviceKey: '   ' }).pinnedDeviceKey, null);

  // Settings UI unlocked low-battery notification card
  const settingsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');
  assert.ok(settingsSrc.includes('data-testid="notify-low-battery-toggle"'));
  assert.ok(settingsSrc.includes('data-testid="notify-low-battery-test-btn"'));
  assert.ok(!settingsSrc.includes('notifyLowBatteryLockedTip'), 'Legacy locked tip must be removed');
  const notifyCardIdx = settingsSrc.indexOf('data-testid="notify-low-battery-card"');
  assert.ok(notifyCardIdx > 0);
  const notifyCardSlice = settingsSrc.slice(notifyCardIdx, notifyCardIdx + 6000);
  assert.equal(/\p{Extended_Pictographic}/u.test(notifyCardSlice), false, 'Unlocked low-battery card must have zero emojis');
});

test('flicker fixes and tray demo preview isolate preview devices from real alerts and mock filter', () => {
  const { selectPrimaryBatteryDevice, buildTrayBatteryTooltip } = require('../../electron/trayBatteryIcon.js');

  // 1. Flicker-free static checks
  const html = fs.readFileSync(path.join(ELECTRON_ROOT, 'tray-menu.html'), 'utf8');
  assert.ok(!/backdrop-filter\s*:/i.test(html), 'tray-menu.html must not use backdrop-filter on transparent Windows popup');
  assert.ok(!/-webkit-backdrop-filter\s*:/i.test(html), 'tray-menu.html must not use -webkit-backdrop-filter');
  assert.ok(html.includes('lastRenderSig'), 'tray-menu.html must dedupe identical state renders');
  assert.ok(html.includes('demo-pill'), 'tray-menu.html must render demo badge for preview devices');

  const mgrSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'trayMenuManager.js'), 'utf8');
  assert.ok(mgrSrc.includes('lastStateSig') && mgrSrc.includes('lastThemeSig'), 'trayMenuManager.js must dedupe IPC pushes');
  assert.ok(mgrSrc.includes('pendingShow'), 'trayMenuManager.js must defer first show until did-finish-load');
  assert.ok(mgrSrc.includes('lastBoundsSig'), 'trayMenuManager.js must dedupe redundant setBounds calls');

  const mainSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'main.js'), 'utf8');
  assert.ok(mainSrc.includes('lastTrayIconSig') && mainSrc.includes('lastTrayTooltip'), 'main.js must dedupe tray.setImage and tray.setToolTip');

  // 2. Demo preview behavior + hardware truth preservation
  const svc = new TrayBatteryService();
  let lastPushed = [];
  svc.setCallbacks({ onTraySync: (list) => { lastPushed = list; } });
  svc.setPluginEnabled(true);

  svc.setDemoPreview(true, 'critical');
  const snap = svc.getBatteryDevicesSnapshot();
  assert.equal(snap.length, 3);
  assert.ok(snap.every((d) => d.isDemoPreview === true && d.isMock === false));

  // selectPrimaryBatteryDevice accepts demo preview (11%) while still rejecting regular isMock: true (3%)
  const mixed = [
    { id: 'fake-mock', isMock: true, connected: true, hasBattery: true, batteryPercent: 3, charging: false },
    ...lastPushed,
  ];
  const primary = selectPrimaryBatteryDevice(mixed);
  assert.equal(primary?.deviceKey, 'demo-preview:kb');
  assert.equal(primary?.batteryPercent, 11);

  const tip = buildTrayBatteryTooltip(mixed);
  assert.ok(tip.includes('11%') && tip.includes('演示'), `Tooltip must show demo badge: ${tip}`);
  assert.ok(!tip.includes('fake-mock') && !tip.includes('3%'), 'Regular isMock device must remain excluded');

  // Demo preview devices NEVER trigger real low-battery alerts or pollute cooldown map
  const alertMap = new Map();
  const alerts = evaluateLowBatteryAlert(lastPushed, DEFAULT_TRAY_BATTERY_CONFIG, alertMap, Date.now());
  assert.equal(alerts.length, 0);
  assert.equal(alertMap.size, 0);

  // Pinning a demo device works and auto-clears when demo preview is disabled
  svc.updateConfig({ pinnedDeviceKey: 'demo-preview:mouse' });
  assert.equal(selectPrimaryBatteryDevice(lastPushed, svc.getConfig().pinnedDeviceKey)?.deviceKey, 'demo-preview:mouse');

  svc.setDemoPreview(false);
  assert.equal(svc.getBatteryDevicesSnapshot().length, 0);
  assert.equal(svc.getConfig().pinnedDeviceKey, null, 'Disabling demo preview must clear demo pin');

  // Switching plugin off also clears active demo preview
  svc.setDemoPreview(true, 'charging');
  assert.equal(svc.getBatteryDevicesSnapshot().length, 3);
  svc.setPluginEnabled(false);
  assert.equal(svc.getState().demoPreview.enabled, false);
  assert.equal(svc.getBatteryDevicesSnapshot().length, 0);

  // 3. Settings UI hooks + zero-emoji gate
  const settingsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');
  const demoCardIdx = settingsSrc.indexOf('data-testid="settings-tray-battery-demo-card"');
  assert.ok(demoCardIdx > 0, 'GlobalSettingsModal.jsx missing settings-tray-battery-demo-card');
  for (const marker of [
    'data-testid="settings-tray-battery-demo-toggle"',
    'settings-tray-battery-demo-preset-',
  ]) {
    assert.ok(settingsSrc.includes(marker), `GlobalSettingsModal.jsx missing ${marker}`);
  }
  const demoSlice = settingsSrc.slice(demoCardIdx, demoCardIdx + 3500);
  assert.equal(/\p{Extended_Pictographic}/u.test(demoSlice), false, 'Demo preview card must have zero emojis');
});

test('single authoritative tray device publisher prevents periodic popup collapse flicker', () => {
  // 1. App.jsx must not directly invoke window.electronAPI.updateTrayDevices (single writer via trayBatteryService)
  const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
  assert.equal(
    appSrc.includes('window.electronAPI.updateTrayDevices('),
    false,
    'App.jsx must not call window.electronAPI.updateTrayDevices directly'
  );

  // 2. TrayBatteryService deduplicates identical visual payloads (even when updatedAt changes)
  const svc = new TrayBatteryService();
  let syncCalls = 0;
  svc.setCallbacks({ onTraySync: () => { syncCalls += 1; } });
  svc.setBaseDevices([
    { id: 'kb-1', deviceKey: 'kb-1', name: 'GT 75', connected: true, hasBattery: false, updatedAt: 1000 },
  ]);
  assert.equal(syncCalls, 1);
  svc.setBaseDevices([
    { id: 'kb-1', deviceKey: 'kb-1', name: 'GT 75', connected: true, hasBattery: false, updatedAt: 2000 },
  ]);
  assert.equal(syncCalls, 1, 'Duplicate visual payload with only updatedAt changed must not re-sync tray');
  svc.setBaseDevices([
    { id: 'kb-1', deviceKey: 'kb-1', name: 'GT 75', connected: true, hasBattery: true, batteryPercent: 80 },
  ]);
  assert.equal(syncCalls, 2);

  // 3. trayMenuManager strips volatile fields and debounces live resize; tray-menu.html cancels stale rAF
  const mgrSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'trayMenuManager.js'), 'utf8');
  assert.ok(mgrSrc.includes('buildTrayStateVisualSig'), 'trayMenuManager.js must use visual state signature');
  assert.ok(mgrSrc.includes('resizeDebounceTimer'), 'trayMenuManager.js must debounce live popup resize');
  const html = fs.readFileSync(path.join(ELECTRON_ROOT, 'tray-menu.html'), 'utf8');
  assert.ok(html.includes('cancelAnimationFrame(syncHeightRaf)'), 'tray-menu.html must coalesce syncHeight rAF');
});

test('native daemon Phase 5 battery cache enforces real wireless filtering and IPC wiring', () => {
  const batteryRs = fs.readFileSync(path.resolve(ELECTRON_ROOT, '../native/openflux-daemon/src/battery.rs'), 'utf8');
  const svcSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/trayBatteryService.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(ELECTRON_ROOT, 'preload.js'), 'utf8');

  assert.ok(batteryRs.includes('!dev.has_battery') && batteryRs.includes('HYSTERESIS_PCT'));
  assert.ok(svcSrc.includes('hydrateFromNativeCache') && svcSrc.includes('_syncNativeBatteryCache'));
  assert.ok(mainSrc.includes('native-daemon:battery-snapshot') && mainSrc.includes('native-battery-cache.json'));
  assert.ok(preloadSrc.includes('nativeDaemonBatterySnapshot') && preloadSrc.includes('nativeDaemonBatteryUpdate'));
});
