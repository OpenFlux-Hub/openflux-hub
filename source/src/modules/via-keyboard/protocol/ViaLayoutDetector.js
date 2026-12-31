/**
 * VIA / QMK 自动物理配列检测与 104 键 QMK 映射表
 *
 * 纯 JS、零依赖。当设备未提供 VIA JSON 或 Vial LZMA 物理配列定义时，
 * 依据 Layer 0 矩阵键位与行列尺寸自动推断等比物理配列。
 */

import { decodeQmkKeycode } from './ViaProtocol.js';

export const ANSI_60_KLE_LAYOUT = Object.freeze([
  ['0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '0,7', '0,8', '0,9', '0,10', '0,11', '0,12', { w: 2 }, '0,13'],
  [{ w: 1.5 }, '1,0', '1,1', '1,2', '1,3', '1,4', '1,5', '1,6', '1,7', '1,8', '1,9', '1,10', '1,11', '1,12', { w: 1.5 }, '1,13'],
  [{ w: 1.75 }, '2,0', '2,1', '2,2', '2,3', '2,4', '2,5', '2,6', '2,7', '2,8', '2,9', '2,10', '2,11', { w: 2.25 }, '2,13'],
  [{ w: 2.25 }, '3,0', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '3,8', '3,9', '3,10', '3,11', { w: 2.75 }, '3,12'],
  [{ w: 1.25 }, '4,0', { w: 1.25 }, '4,1', { w: 1.25 }, '4,2', { w: 6.25 }, '4,5', { w: 1.25 }, '4,8', { w: 1.25 }, '4,9', { w: 1.25 }, '4,10', { w: 1.25 }, '4,11'],
]);

export const ANSI_65_KLE_LAYOUT = Object.freeze([
  ['0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '0,7', '0,8', '0,9', '0,10', '0,11', '0,12', { w: 2 }, '0,13', '0,14'],
  [{ w: 1.5 }, '1,0', '1,1', '1,2', '1,3', '1,4', '1,5', '1,6', '1,7', '1,8', '1,9', '1,10', '1,11', '1,12', { w: 1.5 }, '1,13', '1,14'],
  [{ w: 1.75 }, '2,0', '2,1', '2,2', '2,3', '2,4', '2,5', '2,6', '2,7', '2,8', '2,9', '2,10', '2,11', { w: 2.25 }, '2,13', '2,14'],
  [{ w: 2.25 }, '3,0', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '3,8', '3,9', '3,10', '3,11', { w: 1.75 }, '3,12', '3,13', '3,14'],
  [{ w: 1.25 }, '4,0', { w: 1.25 }, '4,1', { w: 1.25 }, '4,2', { w: 6.25 }, '4,5', '4,8', '4,9', '4,10', '4,11', '4,12', '4,13'],
]);

export const ANSI_75_KLE_LAYOUT = Object.freeze([
  ['0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '0,7', '0,8', '0,9', '0,10', '0,11', '0,12', '0,13', '0,14', '0,15'],
  ['1,0', '1,1', '1,2', '1,3', '1,4', '1,5', '1,6', '1,7', '1,8', '1,9', '1,10', '1,11', '1,12', { w: 2 }, '1,13', '1,15'],
  [{ w: 1.5 }, '2,0', '2,1', '2,2', '2,3', '2,4', '2,5', '2,6', '2,7', '2,8', '2,9', '2,10', '2,11', '2,12', { w: 1.5 }, '2,13', '2,15'],
  [{ w: 1.75 }, '3,0', '3,1', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '3,8', '3,9', '3,10', '3,11', { w: 2.25 }, '3,13', '3,15'],
  [{ w: 2.25 }, '4,0', '4,2', '4,3', '4,4', '4,5', '4,6', '4,7', '4,8', '4,9', '4,10', '4,11', { w: 1.75 }, '4,12', '4,14', '4,15'],
  [{ w: 1.25 }, '5,0', { w: 1.25 }, '5,1', { w: 1.25 }, '5,2', { w: 6.25 }, '5,5', '5,9', '5,10', '5,11', '5,13', '5,14', '5,15'],
]);

export const TKL_80_KLE_LAYOUT = Object.freeze([
  ['0,0', { x: 1 }, '0,1', '0,2', '0,3', '0,4', { x: 0.5 }, '0,5', '0,6', '0,7', '0,8', { x: 0.5 }, '0,9', '0,10', '0,11', '0,12', { x: 0.25 }, '0,14', '0,15', '0,16'],
  ['1,0', '1,1', '1,2', '1,3', '1,4', '1,5', '1,6', '1,7', '1,8', '1,9', '1,10', '1,11', '1,12', { w: 2 }, '1,13', { x: 0.25 }, '1,14', '1,15', '1,16'],
  [{ w: 1.5 }, '2,0', '2,1', '2,2', '2,3', '2,4', '2,5', '2,6', '2,7', '2,8', '2,9', '2,10', '2,11', '2,12', { w: 1.5 }, '2,13', { x: 0.25 }, '2,14', '2,15', '2,16'],
  [{ w: 1.75 }, '3,0', '3,1', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '3,8', '3,9', '3,10', '3,11', { w: 2.25 }, '3,13'],
  [{ w: 2.25 }, '4,0', '4,2', '4,3', '4,4', '4,5', '4,6', '4,7', '4,8', '4,9', '4,10', '4,11', { w: 2.75 }, '4,13', { x: 1.25 }, '4,15'],
  [{ w: 1.25 }, '5,0', { w: 1.25 }, '5,1', { w: 1.25 }, '5,2', { w: 6.25 }, '5,5', { w: 1.25 }, '5,8', { w: 1.25 }, '5,9', { w: 1.25 }, '5,10', { w: 1.25 }, '5,11', { x: 0.25 }, '5,14', '5,15', '5,16'],
]);

function parseKleRowsInternal(keymapRows) {
  if (!Array.isArray(keymapRows) || keymapRows.length === 0) return null;
  const keys = [];
  let y = 0;
  let maxX = 0;
  let maxY = 0;

  for (const row of keymapRows) {
    if (!Array.isArray(row)) continue;
    let x = 0;
    let w = 1;
    let h = 1;
    let pendingY = 0;
    for (const item of row) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        if (typeof item.x === 'number' && Number.isFinite(item.x)) x += item.x;
        if (typeof item.y === 'number' && Number.isFinite(item.y)) pendingY += item.y;
        if (typeof item.w === 'number' && Number.isFinite(item.w) && item.w > 0) w = item.w;
        if (typeof item.h === 'number' && Number.isFinite(item.h) && item.h > 0) h = item.h;
        continue;
      }
      if (pendingY !== 0) {
        y += pendingY;
        pendingY = 0;
      }
      if (typeof item === 'string') {
        const firstLine = String(item.split('\n')[0] || '').trim();
        const match = /^(\d+)\s*,\s*(\d+)$/.exec(firstLine);
        if (match) {
          keys.push({ row: Number(match[1]), col: Number(match[2]), x, y, w, h });
        }
      }
      x += w;
      if (x > maxX) maxX = x;
      if (y + h > maxY) maxY = y + h;
      w = 1;
      h = 1;
    }
    y += 1;
    if (y > maxY) maxY = y;
  }

  if (keys.length === 0) return null;
  return {
    keys,
    width: Math.max(1, Number(maxX.toFixed(3))),
    height: Math.max(1, Number(maxY.toFixed(3))),
  };
}

export const VIA_LAYOUT_PRESETS = Object.freeze([
  Object.freeze({ id: 'auto', label: '自动检测', rows: 0, cols: 0, keymap: null }),
  Object.freeze({ id: 'ansi60', label: '60% ANSI (61键)', rows: 5, cols: 14, keymap: ANSI_60_KLE_LAYOUT }),
  Object.freeze({ id: 'ansi65', label: '65% ANSI (68键)', rows: 5, cols: 15, keymap: ANSI_65_KLE_LAYOUT }),
  Object.freeze({ id: 'ansi75', label: '75% ANSI (84键)', rows: 6, cols: 16, keymap: ANSI_75_KLE_LAYOUT }),
  Object.freeze({ id: 'tkl80', label: '80% TKL (87键)', rows: 6, cols: 17, keymap: TKL_80_KLE_LAYOUT }),
]);

export function getViaPresetPhysicalLayout(presetId) {
  const preset = VIA_LAYOUT_PRESETS.find((p) => p.id === presetId && p.keymap);
  if (!preset) return null;
  const parsed = parseKleRowsInternal(preset.keymap);
  if (!parsed) return null;
  return {
    ...parsed,
    formFactor: preset.id,
    label: preset.label,
    source: 'preset',
    activeKeyCount: parsed.keys.length,
  };
}

function inferKeyWidthFromKeycode(kc, { hasArrows = false } = {}) {
  const code = Number(kc) & 0xffff;
  if (code === 0x002a) return 2; // Bksp
  if (code === 0x002b) return 1.5; // Tab
  if (code === 0x0031) return 1.5; // Backslash
  if (code === 0x0039) return 1.75; // Caps
  if (code === 0x0028) return 2.25; // Enter
  if (code === 0x00e1) return 2.25; // LShift
  if (code === 0x00e5) return hasArrows ? 1.75 : 2.75; // RShift
  if (code === 0x002c) return 6.25; // Space
  if (code === 0x00e0 || code === 0x00e2 || code === 0x00e3) return 1.25; // Left mods
  if (code === 0x00e4 || code === 0x00e6 || code === 0x00e7) return 1.25; // Right mods
  return 1;
}

/**
 * 根据 Layer 0 矩阵键位与行列数自动推断 VIA/QMK 键盘物理配列。
 * 优先匹配标准 KLE 模板（要求活跃键位零丢失或覆盖率 >= 92%）；
 * 若厂商布线为自定义非标矩阵，则按真实键码语义宽度构建等比几何配列。
 */
export function inferViaPhysicalLayout(matrixData, rows = 0, cols = 0) {
  if (!Array.isArray(matrixData) || matrixData.length === 0) return null;
  const activeCells = [];
  let hasFRow = false;
  let hasNumpad = false;
  let hasRightNav = false;
  let hasArrows = false;

  const actualRows = matrixData.length;
  let actualCols = 0;

  for (let r = 0; r < actualRows; r += 1) {
    const row = matrixData[r];
    if (!Array.isArray(row)) continue;
    if (row.length > actualCols) actualCols = row.length;
    for (let c = 0; c < row.length; c += 1) {
      const cell = row[c];
      const kc = Number(cell?.keycode) & 0xffff;
      if (kc === 0) continue;
      activeCells.push({ row: r, col: c, keycode: kc, label: cell?.label || decodeQmkKeycode(kc) });
      if (kc >= 0x003a && kc <= 0x0045) hasFRow = true;
      if (kc >= 0x0053 && kc <= 0x0063) hasNumpad = true;
      if (kc === 0x004a || kc === 0x004b || kc === 0x004d || kc === 0x004e) hasRightNav = true;
      if (kc >= 0x004f && kc <= 0x0052) hasArrows = true;
    }
  }

  if (activeCells.length === 0) return null;

  const normRows = Math.max(actualRows, Number(rows) || 0);
  const normCols = Math.max(actualCols, Number(cols) || 0);

  // Strategy A: Template fit scoring
  const candidates = VIA_LAYOUT_PRESETS.filter((p) => p.keymap).map((preset) => {
    const parsed = parseKleRowsInternal(preset.keymap);
    if (!parsed) return null;
    const coordSet = new Set(parsed.keys.map((k) => `${k.row},${k.col}`));
    let matched = 0;
    const missing = [];
    for (const cell of activeCells) {
      if (coordSet.has(`${cell.row},${cell.col}`)) matched += 1;
      else missing.push(cell);
    }
    const coverage = matched / activeCells.length;
    const dimPenalty = Math.abs(preset.rows - normRows) * 0.08 + Math.abs(preset.cols - normCols) * 0.03;
    const sizeFit = 1 - Math.abs(parsed.keys.length - activeCells.length) / Math.max(parsed.keys.length, activeCells.length, 1);
    let formBonus = 0;
    if (hasFRow && (preset.id === 'ansi75' || preset.id === 'tkl80')) formBonus += 0.1;
    if (!hasFRow && (preset.id === 'ansi60' || preset.id === 'ansi65')) formBonus += 0.1;
    if (hasRightNav && preset.id === 'ansi65' && !hasFRow) formBonus += 0.08;
    if (!hasRightNav && !hasArrows && preset.id === 'ansi60') formBonus += 0.1;
    const score = coverage * 1.6 + sizeFit * 0.35 + formBonus - dimPenalty;
    return { preset, parsed, matched, missing, coverage, score };
  }).filter(Boolean);

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];

  if (best && !hasNumpad && (best.missing.length === 0 || best.coverage >= 0.92)) {
    const mergedKeys = [...best.parsed.keys];
    let maxW = best.parsed.width;
    let maxH = best.parsed.height;
    if (best.missing.length > 0) {
      let extraX = 0;
      const extraY = Number((maxH + 0.35).toFixed(3));
      for (const cell of best.missing) {
        mergedKeys.push({ row: cell.row, col: cell.col, x: extraX, y: extraY, w: 1, h: 1 });
        extraX += 1;
      }
      if (extraX > maxW) maxW = extraX;
      maxH = Number((extraY + 1).toFixed(3));
    }
    return {
      keys: mergedKeys,
      width: Math.max(1, Number(maxW.toFixed(3))),
      height: Math.max(1, Number(maxH.toFixed(3))),
      formFactor: best.preset.id,
      label: best.preset.label,
      source: 'auto-detected',
      activeKeyCount: activeCells.length,
    };
  }

  // Strategy B: Keycode-width-faithful matrix layout (preserves 100% of active keys)
  const keys = [];
  let maxX = 0;
  let y = 0;
  for (let r = 0; r < actualRows; r += 1) {
    const row = Array.isArray(matrixData[r]) ? matrixData[r] : [];
    const rowActive = [];
    for (let c = 0; c < row.length; c += 1) {
      const kc = Number(row[c]?.keycode) & 0xffff;
      if (kc !== 0) rowActive.push({ row: r, col: c, keycode: kc });
    }
    if (rowActive.length === 0) continue;
    let x = 0;
    for (const item of rowActive) {
      const w = inferKeyWidthFromKeycode(item.keycode, { hasArrows });
      keys.push({ row: item.row, col: item.col, x: Number(x.toFixed(3)), y, w, h: 1 });
      x += w;
    }
    if (x > maxX) maxX = x;
    y += 1;
  }

  const formLabel = hasNumpad
    ? `全配列矩阵 (${activeCells.length}键)`
    : hasFRow
      ? `紧凑 F 区配列 (${activeCells.length}键)`
      : `自动识别矩阵 (${activeCells.length}键)`;

  return {
    keys,
    width: Math.max(1, Number(maxX.toFixed(3))),
    height: Math.max(1, y),
    formFactor: hasNumpad ? 'full100' : 'custom',
    label: formLabel,
    source: 'auto-detected',
    activeKeyCount: activeCells.length,
  };
}

/**
 * 公共 104 键全配列 id -> QMK 16-bit 键码映射
 */
export const FULL_104_TO_QMK_CODE = Object.freeze({
  Escape: 0x0029,
  F1: 0x003a, F2: 0x003b, F3: 0x003c, F4: 0x003d,
  F5: 0x003e, F6: 0x003f, F7: 0x0040, F8: 0x0041,
  F9: 0x0042, F10: 0x0043, F11: 0x0044, F12: 0x0045,
  PrintScreen: 0x0046, ScrollLock: 0x0047, Pause: 0x0048,
  Backquote: 0x0035,
  Digit1: 0x001e, Digit2: 0x001f, Digit3: 0x0020, Digit4: 0x0021, Digit5: 0x0022,
  Digit6: 0x0023, Digit7: 0x0024, Digit8: 0x0025, Digit9: 0x0026, Digit0: 0x0027,
  Minus: 0x002d, Equal: 0x002e, Backspace: 0x002a,
  Insert: 0x0049, Home: 0x004a, PageUp: 0x004b,
  NumLock: 0x0053, NumpadDivide: 0x0054, NumpadMultiply: 0x0055, NumpadSubtract: 0x0056,
  Tab: 0x002b,
  KeyQ: 0x0014, KeyW: 0x001a, KeyE: 0x0008, KeyR: 0x0015, KeyT: 0x0017,
  KeyY: 0x001c, KeyU: 0x0018, KeyI: 0x000c, KeyO: 0x0012, KeyP: 0x0013,
  BracketLeft: 0x002f, BracketRight: 0x0030, Backslash: 0x0031,
  Delete: 0x004c, End: 0x004d, PageDown: 0x004e,
  Numpad7: 0x005f, Numpad8: 0x0060, Numpad9: 0x0061, NumpadAdd: 0x0057,
  CapsLock: 0x0039,
  KeyA: 0x0004, KeyS: 0x0016, KeyD: 0x0007, KeyF: 0x0009, KeyG: 0x000a,
  KeyH: 0x000b, KeyJ: 0x000d, KeyK: 0x000e, KeyL: 0x000f,
  Semicolon: 0x0033, Quote: 0x0034, Enter: 0x0028,
  Numpad4: 0x005c, Numpad5: 0x005d, Numpad6: 0x005e,
  ShiftLeft: 0x00e1,
  KeyZ: 0x001d, KeyX: 0x001b, KeyC: 0x0006, KeyV: 0x0019, KeyB: 0x0005,
  KeyN: 0x0011, KeyM: 0x0010,
  Comma: 0x0036, Period: 0x0037, Slash: 0x0038, ShiftRight: 0x00e5,
  ArrowUp: 0x0052,
  Numpad1: 0x0059, Numpad2: 0x005a, Numpad3: 0x005b, NumpadEnter: 0x0058,
  ControlLeft: 0x00e0, MetaLeft: 0x00e3, AltLeft: 0x00e2,
  Space: 0x002c,
  AltRight: 0x00e6, MetaRight: 0x00e7, ContextMenu: 0x0065, ControlRight: 0x00e4,
  ArrowLeft: 0x0050, ArrowDown: 0x0051, ArrowRight: 0x004f,
  Numpad0: 0x0062, NumpadDecimal: 0x0063,
});
