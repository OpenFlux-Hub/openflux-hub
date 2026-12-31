import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MCHOSE_EXTENDED_KEYCODE_GROUPS,
  MCHOSE_WIN_SHORTCUT_KEYCODES,
  OPENFLUX_WAKE_TRIPLET,
  encodeGlwKey,
  decodeGlwKey,
  formatGlwKeybindLabel,
  getMchoseExtendedKeyById,
  getMchoseExtendedKeyByTriplet,
} from '../../src/modules/mchose-keyboard/services/mchoseKeycodeMapper.js';
import {
  GT75_SIDE_KEYS,
  GT75_EXTRA_KEYS,
  G87V3_EXTRA_KEYS,
  getMchoseLayoutMeta,
  detectMchoseSpecialControlsFromMatrix,
} from '../../src/modules/mchose-keyboard/constants/mchoseLayouts.js';
import {
  buildAiReadyProbeReport,
  buildMockMchoseSpecialKeyProbeResult,
  isMchoseKeyboardProbeTarget,
} from '../../src/services/hidProbeService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');

test('KC_OpenHub labels as M HUB and KC_TG_GUNLUN round-trips', () => {
  const openHub = getMchoseExtendedKeyById('KC_OpenHub');
  assert.ok(openHub);
  assert.equal(openHub.label, '打开 M HUB');
  assert.deepEqual([...encodeGlwKey('KC_OpenHub')], [0xf0, 0x56, 0x00]);
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0xf0, 0x56, 0x00)), 'M HUB');

  const wheelToggle = getMchoseExtendedKeyById('KC_TG_GUNLUN');
  assert.ok(wheelToggle);
  assert.deepEqual([...encodeGlwKey('KC_TG_GUNLUN')], [0x42, 0x00, 0x00]);
  assert.equal(formatGlwKeybindLabel(decodeGlwKey(0x42, 0x00, 0x00)), '滚轮模式');
});

test('All MCHOSE Windows shortcut extended keycodes round-trip cleanly', () => {
  assert.ok(MCHOSE_WIN_SHORTCUT_KEYCODES.length >= 37);
  assert.equal(MCHOSE_EXTENDED_KEYCODE_GROUPS.shortcut.length, MCHOSE_WIN_SHORTCUT_KEYCODES.length);

  for (const item of MCHOSE_WIN_SHORTCUT_KEYCODES) {
    const encoded = encodeGlwKey(item.id);
    assert.deepEqual(encoded, [...item.triplet], `${item.id} triplet mismatch`);
    const found = getMchoseExtendedKeyByTriplet(encoded[0], encoded[1], encoded[2]);
    assert.ok(found, `${item.id} lookup by triplet failed`);
    const decoded = decodeGlwKey(encoded[0], encoded[1], encoded[2]);
    const label = formatGlwKeybindLabel(decoded);
    assert.ok(label.length > 0, `${item.id} formatted label empty`);
  }

  // Spot check key OS shortcuts
  assert.deepEqual([...encodeGlwKey('KC_SHORTCUT_LOCK_COMPUTER')], [0x10, 0x08, 0x0f]);
  assert.deepEqual([...encodeGlwKey('KC_SHORTCUT_SCREENSHOT')], [0x10, 0x0a, 0x16]);
  assert.deepEqual([...encodeGlwKey('KC_SHORTCUT_FILE_EXPLORER')], [0x10, 0x08, 0x08]);
  assert.deepEqual([...encodeGlwKey('KC_SHORTCUT_COPY')], [0x10, 0x01, 0x06]);
});

test('GT 75 defines dual-click specialControl (97 single + 98 double OpenFlux Hub) and G87/K87 expose sideKeys', () => {
  const rt = GT75_SIDE_KEYS.find((k) => k.id === 'MchoseRTKey');
  assert.ok(rt && rt.specialControl);
  assert.equal(rt.specialControl.kind, 'dual-click');
  assert.equal(rt.specialControl.slots.length, 2);
  assert.equal(rt.specialControl.slots[0].keyIndex, 97);
  assert.deepEqual([...rt.specialControl.slots[0].defaultTriplet], [0xf0, 0xfa, 0x00]);
  assert.equal(rt.specialControl.slots[1].keyIndex, 98);
  assert.deepEqual([...rt.specialControl.slots[1].defaultTriplet], [0xf0, 0x56, 0x00]);
  assert.equal(rt.specialControl.slots[1].defaultFunctionLabel, '打开 M HUB');

  const dbl = GT75_EXTRA_KEYS.find((k) => k.keyIndex === 98);
  assert.ok(dbl);
  assert.deepEqual([...dbl.defaultTriplet], [0xf0, 0x56, 0x00]);
  assert.equal(dbl.defaultFunctionId, 'KC_OpenHub');

  const g87Meta = getMchoseLayoutMeta('g87v3');
  assert.equal(g87Meta.sideKeys.length, G87V3_EXTRA_KEYS.length);
  assert.equal(g87Meta.sideKeys[0].specialControl.kind, 'roller-button');
  assert.equal(g87Meta.sideKeys[1].specialControl.kind, 'single-function');
});

test('detectMchoseSpecialControlsFromMatrix detects dual-click, 3-slot knob, and deduplicates existing keys', () => {
  const raw = new Uint8Array(128 * 3);
  // Dual-click multi-func key at 97 + 98
  raw.set([0xf0, 0xfa, 0x00], 97 * 3);
  raw.set([0xf0, 0x56, 0x00], 98 * 3);
  // 3-slot knob at 102 (Vol-), 103 (Vol+), 104 (Mute)
  raw.set([0x30, 0xea, 0x00], 102 * 3);
  raw.set([0x30, 0xe9, 0x00], 103 * 3);
  raw.set([0x30, 0xe2, 0x00], 104 * 3);
  // Wheel mode toggle at 107
  raw.set([0x42, 0x00, 0x00], 107 * 3);

  const detectedAll = detectMchoseSpecialControlsFromMatrix(raw, [], new Set());
  assert.equal(detectedAll.length, 3);
  const mf = detectedAll.find((d) => d.specialControl.kind === 'dual-click');
  assert.ok(mf);
  assert.equal(mf.specialControl.slots.length, 2);
  assert.equal(mf.specialControl.slots[1].defaultFunctionId, 'KC_OpenHub');

  const knob = detectedAll.find((d) => d.specialControl.kind === 'knob');
  assert.ok(knob);
  assert.equal(knob.specialControl.slots.length, 3);
  assert.deepEqual(
    knob.specialControl.slots.map((s) => s.id),
    ['ccw', 'cw', 'press']
  );

  // Deduplicating GT75_EXTRA_KEYS skips 97 & 98
  const deduped = detectMchoseSpecialControlsFromMatrix(raw, GT75_EXTRA_KEYS, new Set());
  assert.ok(!deduped.some((d) => d.keyIndex === 97));
  assert.ok(deduped.some((d) => d.specialControl.kind === 'knob'));
});

test('HID probe identifies MCHOSE targets and sanitizes specialHardwareControls in report payload', () => {
  const glwDev = {
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'MCHOSE GT 75',
    triage: { tier: 'L1', matchedProtocol: 'mchose-glw' },
  };
  const qhwDev = {
    vendorId: 0x3837,
    productId: 0x2029,
    productName: 'MCHOSE G87 V3',
    triage: { tier: 'L1', matchedProtocol: 'mchose-qhw' },
  };
  assert.equal(isMchoseKeyboardProbeTarget(glwDev), true);
  assert.equal(isMchoseKeyboardProbeTarget(qhwDev), true);

  const mockProbe = buildMockMchoseSpecialKeyProbeResult(glwDev);
  assert.equal(mockProbe.supported, true);
  assert.equal(mockProbe.detectedControls.length, 2);

  const qhwMock = buildMockMchoseSpecialKeyProbeResult(qhwDev);
  assert.equal(qhwMock.supported, false);

  const report = buildAiReadyProbeReport({
    devices: [glwDev],
    mchoseSpecialProbe: mockProbe,
    specialHardwareDeclaration: {
      controlTypes: ['dual-click-side-key', 'volume-knob'],
      locationNote: '左侧边键位置测试 C:\\Users\\Alice\\Desktop\\secret.txt',
    },
  });
  assert.ok(report.specialHardwareControls);
  assert.equal(report.specialHardwareControls.autoProbe.supported, true);
  assert.deepEqual(report.specialHardwareControls.userDeclaration.controlTypes, [
    'dual-click-side-key',
    'volume-knob',
  ]);
  assert.ok(
    !report.specialHardwareControls.userDeclaration.locationNote.includes('Alice'),
    'Local user path must be stripped from declaration note'
  );
});

test('Modified MCHOSE UI files contain zero native <select> or <input type=range>', () => {
  const filesToCheck = [
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseKeybindsTab.jsx'),
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseSpecialKeyPanel.jsx'),
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseKeyboardCanvas.jsx'),
  ];
  for (const fp of filesToCheck) {
    const content = fs.readFileSync(fp, 'utf8');
    assert.ok(!/<select\b/.test(content), `${path.basename(fp)} must not use native <select>`);
    assert.ok(!/type=["']range["']/.test(content), `${path.basename(fp)} must not use native range input`);
  }
});

test('KC_OPENFLUX_HUB maps to Ctrl+Shift+Alt+F24 and main process registers globalShortcut wakeup', () => {
  const wakeKey = getMchoseExtendedKeyById('KC_OPENFLUX_HUB');
  assert.ok(wakeKey);
  assert.equal(wakeKey.label, '打开 OpenFlux Hub');
  assert.equal(wakeKey.shortLabel, 'OpenFlux');
  assert.deepEqual([...OPENFLUX_WAKE_TRIPLET], [0x10, 0x07, 0x73]);
  assert.deepEqual([...encodeGlwKey('KC_OPENFLUX_HUB')], [0x10, 0x07, 0x73]);

  const decoded = decodeGlwKey(0x10, 0x07, 0x73);
  assert.equal(decoded.extendedId, 'KC_OPENFLUX_HUB');
  assert.equal(decoded.label, '打开 OpenFlux Hub');
  assert.equal(decoded.shortLabel, 'OpenFlux');
  assert.equal(decoded.webCode, 'F24');
  assert.equal(formatGlwKeybindLabel(decoded), 'OpenFlux');

  const nativeOpenHub = getMchoseExtendedKeyById('KC_OpenHub');
  assert.ok(nativeOpenHub);
  assert.deepEqual([...encodeGlwKey('KC_OpenHub')], [0xf0, 0x56, 0x00]);
  assert.equal(nativeOpenHub.label, '打开 M HUB');

  const mainSrc = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/main.js'), 'utf8');
  assert.ok(mainSrc.includes("'CommandOrControl+Alt+Shift+F24'"));
  assert.ok(mainSrc.includes('globalShortcut.register'));
  assert.ok(mainSrc.includes('globalShortcut?.unregisterAll?.()'));
});

test('AdvancedKeyDemoStage covers all 8 modes, obeys theme tokens, and wires into both MCHOSE and StarFlash', () => {
  const stagePath = path.join(SRC_ROOT, 'components/AdvancedKeyDemoStage.jsx');
  const stageSrc = fs.readFileSync(stagePath, 'utf8');
  for (const mode of ['SOCD', 'RS', 'LT', 'DKS', 'MT', 'TGL', 'MPT', 'END']) {
    assert.ok(new RegExp(`\\b${mode}:\\s*Object\\.freeze`).test(stageSrc), `missing scenario for ${mode}`);
  }
  assert.ok(!/<select\b/.test(stageSrc));
  assert.ok(!/type=["']range["']/.test(stageSrc));
  assert.ok(!/#ffffff|#000000/i.test(stageSrc), 'must use CSS theme tokens');
  assert.ok(!/MCHOSE|M HUB|Lumo/i.test(stageSrc), 'must stay original and vendor-neutral');

  const mchoseAdvSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseAdvancedTab.jsx'),
    'utf8'
  );
  assert.ok(mchoseAdvSrc.includes('<AdvancedKeyDemoStage mode={hoveredTypeDef.id} />'));
  assert.ok(mchoseAdvSrc.includes('单键反向急停 (LT)'));
  assert.ok(mchoseAdvSrc.includes('HostOverlayPortal'));

  const sparkAdvSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/AdvancedTab.jsx'), 'utf8');
  assert.ok(sparkAdvSrc.includes('<AdvancedKeyDemoStage mode={hoveredPrinciple.modeId} />'));
});
