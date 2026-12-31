import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ANSI_60_KLE_LAYOUT,
  ANSI_65_KLE_LAYOUT,
  ANSI_75_KLE_LAYOUT,
  FULL_104_TO_QMK_CODE,
  TKL_80_KLE_LAYOUT,
  decodeQmkKeycode,
  encodeQmkKeycode,
  getViaPresetPhysicalLayout,
  inferViaPhysicalLayout,
  parseKleKeymapLayout,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import {
  FULL_104_TO_ZMK_USAGE,
  formatZmkHidUsage,
  inferZmkPhysicalLayout,
} from '../../src/modules/zmk-keyboard/protocol/ZmkKeycodes.js';

function buildMatrixFromKle(kleRows, rows, cols) {
  const layout = parseKleKeymapLayout(kleRows);
  const grid = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (__, c) => ({
      row: r,
      col: c,
      keycode: 0,
      label: 'NO',
    }))
  );
  layout.keys.forEach((k, idx) => {
    if (grid[k.row] && grid[k.row][k.col]) {
      const kc = 0x0004 + (idx % 26);
      grid[k.row][k.col] = {
        row: k.row,
        col: k.col,
        keycode: kc,
        label: decodeQmkKeycode(kc),
      };
    }
  });
  return grid;
}

test('inferViaPhysicalLayout matches 60%, 65%, 75%, and TKL standard templates accurately', () => {
  const m60 = buildMatrixFromKle(ANSI_60_KLE_LAYOUT, 5, 14);
  const r60 = inferViaPhysicalLayout(m60, 5, 14);
  assert.equal(r60.source, 'auto-detected');
  assert.equal(r60.formFactor, 'ansi60');
  assert.equal(r60.keys.length, 61);

  const m65 = buildMatrixFromKle(ANSI_65_KLE_LAYOUT, 5, 15);
  const r65 = inferViaPhysicalLayout(m65, 5, 15);
  assert.equal(r65.source, 'auto-detected');
  assert.equal(r65.formFactor, 'ansi65');
  assert.equal(r65.keys.length, 68);

  const m75 = buildMatrixFromKle(ANSI_75_KLE_LAYOUT, 6, 16);
  const r75 = inferViaPhysicalLayout(m75, 6, 16);
  assert.equal(r75.source, 'auto-detected');
  assert.equal(r75.formFactor, 'ansi75');
  assert.equal(r75.keys.length, 84);

  const m80 = buildMatrixFromKle(TKL_80_KLE_LAYOUT, 6, 17);
  const r80 = inferViaPhysicalLayout(m80, 6, 17);
  assert.equal(r80.source, 'auto-detected');
  assert.equal(r80.formFactor, 'tkl80');
  assert.equal(r80.keys.length, 87);

  assert.equal(getViaPresetPhysicalLayout('ansi65').keys.length, 68);
});

test('inferViaPhysicalLayout preserves 100% of active keys on custom numpad matrix', () => {
  const custom = [
    [
      { row: 0, col: 0, keycode: 0x0029, label: 'Esc' },
      { row: 0, col: 1, keycode: 0x0004, label: 'A' },
      { row: 0, col: 2, keycode: 0x0053, label: 'Num' },
      { row: 0, col: 3, keycode: 0x005f, label: 'KP7' },
    ],
    [
      { row: 1, col: 0, keycode: 0x002b, label: 'Tab' },
      { row: 1, col: 1, keycode: 0x002c, label: 'Spc' },
      { row: 1, col: 2, keycode: 0x0028, label: 'Ent' },
      { row: 1, col: 3, keycode: 0x0000, label: 'NO' },
    ],
  ];
  const res = inferViaPhysicalLayout(custom, 2, 4);
  assert.equal(res.source, 'auto-detected');
  assert.equal(res.formFactor, 'full100');
  assert.equal(res.keys.length, 7);
  assert.equal(res.keys.find((k) => k.row === 1 && k.col === 1).w, 6.25);
  assert.equal(res.keys.find((k) => k.row === 1 && k.col === 2).w, 2.25);
});

test('FULL_104_TO_QMK_CODE and FULL_104_TO_ZMK_USAGE cover all 104 ANSI keys cleanly', () => {
  const qmkEntries = Object.entries(FULL_104_TO_QMK_CODE);
  const zmkEntries = Object.entries(FULL_104_TO_ZMK_USAGE);
  assert.equal(qmkEntries.length, 104);
  assert.equal(zmkEntries.length, 104);

  for (const [id, code] of qmkEntries) {
    const label = decodeQmkKeycode(code);
    assert.ok(label && !label.startsWith('0x'), `QMK key ${id} decoded cleanly as ${label}`);
    assert.equal(encodeQmkKeycode(label), code, `QMK round-trip failed for ${id} (${label})`);
  }

  for (const [id, usage] of zmkEntries) {
    const label = formatZmkHidUsage(usage);
    assert.ok(label && !label.startsWith('0x'), `ZMK key ${id} decoded cleanly as ${label}`);
  }
});

test('inferZmkPhysicalLayout detects Corne 42, 60%, 65%, 75%, and custom counts', () => {
  assert.equal(inferZmkPhysicalLayout([], 42).formFactor, 'corne42');
  assert.equal(inferZmkPhysicalLayout([], 42).keys.length, 42);
  assert.equal(inferZmkPhysicalLayout([], 61).formFactor, 'ansi60');
  assert.equal(inferZmkPhysicalLayout([], 68).formFactor, 'ansi65');
  assert.equal(inferZmkPhysicalLayout([], 84).formFactor, 'ansi75');
  const customBindings = Array.from({ length: 18 }, (_, i) => ({
    behaviorId: 1,
    param1: i === 5 ? 0x0007002c : 0x00070004,
    param2: 0,
  }));
  const custom = inferZmkPhysicalLayout(customBindings, 18);
  assert.equal(custom.formFactor, 'custom');
  assert.equal(custom.source, 'auto-detected');
  assert.equal(custom.keys.length, 18);
  assert.equal(custom.keys[5].width, 625);
});
