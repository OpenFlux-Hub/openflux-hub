// 多机型视觉配列库
// 全面支持星闪方案所有主流键盘配列：60% / 64 / 68 / 75% / 87 TKL / 98 / 104
// 基于工业级物理坐标网格 (x, y, width, height) 建模，彻底杜绝 flex 累积误差与错位

import { DV63_LAYOUT as LEGACY_DV63 } from './dv63Layout.js';

// ── 1. 经典 60% 配列 (61 Keys, 15u) ──
export const LAYOUT_60 = [
  [
    { id: 'Escape', label: 'Esc', sub: '~', width: 1, x: 0, y: 0, row: 1, col: 0 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, x: 1, y: 0, row: 1, col: 1 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, x: 2, y: 0, row: 1, col: 2 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, x: 3, y: 0, row: 1, col: 3 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, x: 4, y: 0, row: 1, col: 4 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, x: 5, y: 0, row: 1, col: 5 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, x: 6, y: 0, row: 1, col: 6 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, x: 7, y: 0, row: 1, col: 7 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, x: 8, y: 0, row: 1, col: 8 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, x: 9, y: 0, row: 1, col: 9 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, x: 10, y: 0, row: 1, col: 10 },
    { id: 'Minus', label: '-', sub: '_', width: 1, x: 11, y: 0, row: 1, col: 11 },
    { id: 'Equal', label: '=', sub: '+', width: 1, x: 12, y: 0, row: 1, col: 12 },
    { id: 'Backspace', label: 'Backspace', sub: '⌫', width: 2, x: 13, y: 0, row: 1, col: 13 },
  ],
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, x: 0, y: 1, row: 2, col: 0 },
    { id: 'KeyQ', label: 'Q', width: 1, x: 1.5, y: 1, row: 2, col: 1 },
    { id: 'KeyW', label: 'W', width: 1, x: 2.5, y: 1, row: 2, col: 2 },
    { id: 'KeyE', label: 'E', width: 1, x: 3.5, y: 1, row: 2, col: 3 },
    { id: 'KeyR', label: 'R', width: 1, x: 4.5, y: 1, row: 2, col: 4 },
    { id: 'KeyT', label: 'T', width: 1, x: 5.5, y: 1, row: 2, col: 5 },
    { id: 'KeyY', label: 'Y', width: 1, x: 6.5, y: 1, row: 2, col: 6 },
    { id: 'KeyU', label: 'U', width: 1, x: 7.5, y: 1, row: 2, col: 7 },
    { id: 'KeyI', label: 'I', width: 1, x: 8.5, y: 1, row: 2, col: 8 },
    { id: 'KeyO', label: 'O', width: 1, x: 9.5, y: 1, row: 2, col: 9 },
    { id: 'KeyP', label: 'P', width: 1, x: 10.5, y: 1, row: 2, col: 10 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, x: 11.5, y: 1, row: 2, col: 11 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, x: 12.5, y: 1, row: 2, col: 12 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, x: 13.5, y: 1, row: 2, col: 13 },
  ],
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, x: 0, y: 2, row: 3, col: 0 },
    { id: 'KeyA', label: 'A', width: 1, x: 1.75, y: 2, row: 3, col: 1 },
    { id: 'KeyS', label: 'S', width: 1, x: 2.75, y: 2, row: 3, col: 2 },
    { id: 'KeyD', label: 'D', width: 1, x: 3.75, y: 2, row: 3, col: 3 },
    { id: 'KeyF', label: 'F', width: 1, x: 4.75, y: 2, row: 3, col: 4 },
    { id: 'KeyG', label: 'G', width: 1, x: 5.75, y: 2, row: 3, col: 5 },
    { id: 'KeyH', label: 'H', width: 1, x: 6.75, y: 2, row: 3, col: 6 },
    { id: 'KeyJ', label: 'J', width: 1, x: 7.75, y: 2, row: 3, col: 7 },
    { id: 'KeyK', label: 'K', width: 1, x: 8.75, y: 2, row: 3, col: 8 },
    { id: 'KeyL', label: 'L', width: 1, x: 9.75, y: 2, row: 3, col: 9 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, x: 10.75, y: 2, row: 3, col: 10 },
    { id: 'Quote', label: "'", sub: '"', width: 1, x: 11.75, y: 2, row: 3, col: 11 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, x: 12.75, y: 2, row: 3, col: 13 },
  ],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, x: 0, y: 3, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 3, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 3, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 3, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 3, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 3, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 3, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 3, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 3, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 3, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 3, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 2.75, x: 12.25, y: 3, row: 4, col: 12 },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 4, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 4, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 4, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 4, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1.25, x: 10, y: 4, row: 5, col: 9 },
    { id: 'MetaRight', label: 'Win', width: 1.25, x: 11.25, y: 4, row: 5, col: 10 },
    { id: 'ContextMenu', label: 'App', width: 1.25, x: 12.5, y: 4, row: 5, col: 11 },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, x: 13.75, y: 4, row: 5, col: 12 },
  ],
];

// ── 2. 左移 64 配列 (64 Keys, 15u) ──
export const LAYOUT_64 = [
  LAYOUT_60[0],
  LAYOUT_60[1],
  LAYOUT_60[2],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2, x: 0, y: 3, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2, y: 3, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3, y: 3, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4, y: 3, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5, y: 3, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6, y: 3, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7, y: 3, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8, y: 3, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9, y: 3, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10, y: 3, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11, y: 3, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 1, x: 12, y: 3, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 13, y: 3, row: 4, col: 13, isArrow: true },
    { id: 'Delete', label: 'Del', width: 1, x: 14, y: 3, row: 4, col: 14, isNav: true },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 4, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 4, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 4, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 4, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1, x: 10, y: 4, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn', width: 1, x: 11, y: 4, row: 5, col: 10 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 12, y: 4, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 13, y: 4, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 14, y: 4, row: 5, col: 14, isArrow: true },
  ],
];

// ── 3.1 66% 分裂空格版 (66 Keys) ──
// 硬件实测(Su66 Max, 0x1CA6:0x3009)：5 行 14/14/13/14/11 = 66。
// 前 4 行与 64 配列完全一致，仅最后一行把 6.25U 空格拆成 3 个独立电气位：
//   矩阵列 4 / 6 / 8 → Space_1(左) / Space_2(中) / Space_3(右)
// 三个空格铺满原 3.75U~10U 区间（2.75 + 0.75 + 2.75 = 6.25U），右侧 RAlt 仍从 10U 起，与硬件视觉坐标一一对应。
export const LAYOUT_66 = [
  LAYOUT_64[0],
  LAYOUT_64[1],
  LAYOUT_64[2],
  LAYOUT_64[3],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 4, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 4, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 4, row: 5, col: 2 },
    // 中间空格做成 1U 正方形（左右两侧各压 0.125U 补给中间），三段合计仍为 6.25U，右侧 RAlt 依旧从 10U 起
    { id: 'Space_1', label: 'Space', width: 2.625, x: 3.75, y: 4, row: 5, col: 4, spaceIndex: 1 },
    { id: 'Space_2', label: 'Space', width: 1, x: 6.375, y: 4, row: 5, col: 6, spaceIndex: 2 },
    { id: 'Space_3', label: 'Space', width: 2.625, x: 7.375, y: 4, row: 5, col: 8, spaceIndex: 3 },
    { id: 'AltRight', label: 'Alt', width: 1, x: 10, y: 4, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn', width: 1, x: 11, y: 4, row: 5, col: 10 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 12, y: 4, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 13, y: 4, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 14, y: 4, row: 5, col: 14, isArrow: true },
  ],
];

// ── 3.2 66% 标准整空格版 (66 电气位，视觉只画 1 个 6.25U 空格) ──
// 关键：装上整块 7U 空格后，硬件仍然有 3 个电气位；为了让「视觉键 i ↔ 矩阵第 i 位」的
// 顺序映射不错位，这里保留 SpaceL / SpaceR 两个 hidden 占位键（不渲染，但占据矩阵序号）。
export const LAYOUT_66_STD = [
  LAYOUT_64[0],
  LAYOUT_64[1],
  LAYOUT_64[2],
  LAYOUT_64[3],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 4, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 4, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 4, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 4, row: 5, col: 4, isWholeSpace: true },
    { id: 'SpaceL', label: '', width: 0, x: 0, y: 4, row: 5, col: 6, hidden: true, spaceIndex: 2 },
    { id: 'SpaceR', label: '', width: 0, x: 0, y: 4, row: 5, col: 8, hidden: true, spaceIndex: 3 },
    { id: 'AltRight', label: 'Alt', width: 1, x: 10, y: 4, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn', width: 1, x: 11, y: 4, row: 5, col: 10 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 12, y: 4, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 13, y: 4, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 14, y: 4, row: 5, col: 14, isArrow: true },
  ],
];

/**
 * 通用「分裂空格」生成器：把基础布局里最宽的那个键（空格）按段数拆开。
 * 这样 64 / 68 / 75 等任意配列，只要硬件矩阵的空格行严格比基础布局在空格行多出 N 个键，就能自动适配。
 * @param {Array} baseLayout 基础布局（二维数组）
 * @param {number} segments  空格分段数（>=2 才有意义）
 * @param {'split'|'standard'} mode
 * @param {number[]|null} spaceCols 可选的物理空格各段矩阵列号（默认 2 段 [4, 8]，3 段 [4, 6, 8]）
 */
export function buildSplitSpaceLayout(baseLayout, segments, mode = 'split', spaceCols = null) {
  if (!Array.isArray(baseLayout) || segments < 2) return baseLayout;

  // 1. 找到最宽的键（空格）
  let target = null;
  let targetRow = -1;
  let targetIdx = -1;
  baseLayout.forEach((row, ri) => {
    (row || []).forEach((k, ki) => {
      if (k && k.id && (k.width || 1) >= 3 && (!target || k.width > target.width)) {
        target = k; targetRow = ri; targetIdx = ki;
      }
    });
  });
  if (!target) return baseLayout;

  const totalW = target.width || 6.25;
  const startX = target.x || 0;

  // 2. 各段宽度：2 段对半；3 段按 3:1:3；其余等分
  let ratios;
  if (segments === 2) ratios = [0.5, 0.5];
  else if (segments === 3) ratios = [3 / 7, 1 / 7, 3 / 7];
  else ratios = Array.from({ length: segments }, () => 1 / segments);

  // 3. 各段物理矩阵列号：优先使用传入 spaceCols，否则按硬件典型传感列推算（绝不全部克隆 target.col）
  let cols;
  if (Array.isArray(spaceCols) && spaceCols.length >= segments && spaceCols.slice(0, segments).every((c) => Number.isFinite(Number(c)))) {
    cols = spaceCols.slice(0, segments).map((c) => Math.round(Number(c)));
  } else if (segments === 2) {
    cols = [4, 8];
  } else if (segments === 3) {
    cols = [4, 6, 8];
  } else {
    const baseCol = Number.isFinite(Number(target.col)) ? Number(target.col) : 4;
    cols = Array.from({ length: segments }, (_, i) => baseCol + i * 2);
  }

  const newKeys = [];
  let cursor = startX;
  ratios.forEach((r, i) => {
    const w = Number((totalW * r).toFixed(3));
    const segCol = cols[i];
    if (mode === 'standard') {
      // 整空格模式：只画 1 个，其余用 hidden 占位吃掉矩阵序号（兼容 3 段 SpaceL/SpaceR）
      if (i === 0) {
        newKeys.push({
          ...target,
          id: 'Space',
          label: target.label || 'Space',
          width: Number(totalW.toFixed(3)),
          x: startX,
          col: segCol,
          isWholeSpace: true,
        });
      } else {
        const placeholderId = i === 1 ? 'SpaceL' : (i === 2 ? 'SpaceR' : `SpaceH${i}`);
        newKeys.push({
          ...target,
          id: placeholderId,
          label: '',
          width: 0,
          x: 0,
          col: segCol,
          hidden: true,
          spaceIndex: i + 1,
        });
      }
    } else {
      newKeys.push({
        ...target,
        id: `Space_${i + 1}`,
        label: target.label || 'Space',
        width: w,
        x: Number(cursor.toFixed(3)),
        col: segCol,
        spaceIndex: i + 1,
      });
    }
    cursor += w;
  });

  return baseLayout.map((row, ri) => {
    if (ri !== targetRow) return row;
    const copy = [...row];
    copy.splice(targetIdx, 1, ...newKeys);
    return copy;
  });
}

/**
 * 精准检测硬件物理矩阵是否为基于 baseLayout 的分裂空格键盘。
 * 铁律：除空格所在行外，其余所有行的按键数量必须严格一致，绝不允许用 68 键错拼 66 键矩阵！
 */
export function detectSplitSpaceSegments(baseLayout, physicalKeys) {
  if (baseLayout === LAYOUT_66 || baseLayout === LAYOUT_66_STD) return 3;
  if (!Array.isArray(baseLayout) || !Array.isArray(physicalKeys) || physicalKeys.length === 0) {
    return 0;
  }

  const baseRows = baseLayout.map((r) => (r || []).filter((k) => k && k.id).length);
  const byRow = new Map();
  for (const k of physicalKeys) {
    const r = Number(k?.row);
    if (!Number.isNaN(r)) {
      byRow.set(r, (byRow.get(r) || 0) + 1);
    }
  }
  const hwRows = [...byRow.keys()].sort((a, b) => a - b).map((r) => byRow.get(r));
  if (hwRows.length !== baseRows.length) return 0;

  let spaceRowIdx = -1;
  let widestW = 0;
  baseLayout.forEach((row, ri) => {
    (row || []).forEach((k) => {
      if (k && k.id && (k.width || 1) >= 3 && (k.width || 1) > widestW) {
        widestW = k.width || 1;
        spaceRowIdx = ri;
      }
    });
  });
  if (spaceRowIdx < 0) return 0;

  for (let i = 0; i < baseRows.length; i++) {
    if (i !== spaceRowIdx && hwRows[i] !== baseRows[i]) {
      return 0;
    }
  }

  if (hwRows[spaceRowIdx] > baseRows[spaceRowIdx]) {
    return Math.min(5, hwRows[spaceRowIdx] - baseRows[spaceRowIdx] + 1);
  }
  return 0;
}

/**
 * 从硬件 physicalKeys 的空格行提取与分裂空格对应的真实传感列号数组。
 */
export function extractSplitSpaceCols(baseLayout, physicalKeys, segments) {
  if (!Array.isArray(baseLayout) || !Array.isArray(physicalKeys) || segments < 2) return null;
  let spaceRowIdx = -1;
  let targetIdx = -1;
  let widestW = 0;
  baseLayout.forEach((row, ri) => {
    (row || []).forEach((k, ki) => {
      if (k && k.id && (k.width || 1) >= 3 && (k.width || 1) > widestW) {
        widestW = k.width || 1;
        spaceRowIdx = ri;
        targetIdx = ki;
      }
    });
  });
  if (spaceRowIdx < 0 || targetIdx < 0) return null;

  const byRow = new Map();
  for (const k of physicalKeys) {
    const r = Number(k?.row);
    if (!Number.isNaN(r)) {
      if (!byRow.has(r)) byRow.set(r, []);
      byRow.get(r).push(k);
    }
  }
  const sortedRows = [...byRow.keys()].sort((a, b) => a - b);
  const hwRowKey = sortedRows[spaceRowIdx];
  if (hwRowKey === undefined) return null;
  const hwSpaceRow = [...(byRow.get(hwRowKey) || [])].sort((a, b) => Number(a?.col ?? 0) - Number(b?.col ?? 0));
  const slice = hwSpaceRow.slice(targetIdx, targetIdx + segments);
  if (slice.length !== segments) return null;
  const cols = slice.map((k) => Number(k?.col));
  return cols.every((c) => Number.isFinite(c)) ? cols.map((c) => Math.round(c)) : null;
}

// 按「空格模式」取 66 配列的两种变体；非 66 配列原样返回
export function withSpaceMode(layout, spaceMode) {
  if (!layout) return layout;
  const is66 = layout === LAYOUT_66 || layout === LAYOUT_66_STD;
  if (!is66) return layout;
  return spaceMode === 'standard' ? LAYOUT_66_STD : LAYOUT_66;
}

// ── 3.0 65% 门牙隔离版 (67 Keys, 16u, 1.25u 底键 + 0.5u 门牙阻隔) ──
export const LAYOUT_65_BLOCKER = [
  [
    ...LAYOUT_60[0],
    { id: 'Delete', label: 'Del', width: 1, x: 15, y: 0, row: 1, col: 14, isNav: true },
  ],
  [
    ...LAYOUT_60[1],
    { id: 'PageUp', label: 'PgUp', width: 1, x: 15, y: 1, row: 2, col: 14, isNav: true },
  ],
  [
    ...LAYOUT_60[2],
    { id: 'PageDown', label: 'PgDn', width: 1, x: 15, y: 2, row: 3, col: 14, isNav: true },
  ],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, x: 0, y: 3, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 3, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 3, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 3, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 3, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 3, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 3, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 3, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 3, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 3, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 3, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 1.75, x: 12.25, y: 3, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 14, y: 3, row: 4, col: 13, isArrow: true },
    { id: 'End', label: 'End', width: 1, x: 15, y: 3, row: 4, col: 14, isNav: true },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 4, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 4, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 4, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 4, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1.25, x: 10.0, y: 4, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn', width: 1.25, x: 11.25, y: 4, row: 5, col: 10 },
    { id: 'Blocker65', isSpacer: true, isBlocker: true, width: 0.5, x: 12.5, y: 4, label: '▪' },
    { id: 'ArrowLeft', label: '←', width: 1, x: 13, y: 4, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 14, y: 4, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 15, y: 4, row: 5, col: 14, isArrow: true },
  ],
];

// ── 3. 紧凑 68 配列 (68 Keys, 16u) ──
export const LAYOUT_68 = [
  [
    ...LAYOUT_60[0],
    { id: 'Delete', label: 'Del', width: 1, x: 15, y: 0, row: 1, col: 14, isNav: true },
  ],
  [
    ...LAYOUT_60[1],
    { id: 'Home', label: 'Home', width: 1, x: 15, y: 1, row: 2, col: 14, isNav: true },
  ],
  [
    ...LAYOUT_60[2],
    { id: 'PageUp', label: 'PgUp', width: 1, x: 15, y: 2, row: 3, col: 14, isNav: true },
  ],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, x: 0, y: 3, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 3, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 3, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 3, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 3, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 3, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 3, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 3, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 3, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 3, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 3, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 1.75, x: 12.25, y: 3, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 14, y: 3, row: 4, col: 13, isArrow: true },
    { id: 'PageDown', label: 'PgDn', width: 1, x: 15, y: 3, row: 4, col: 14, isNav: true },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 4, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 4, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 4, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 5.5, x: 3.75, y: 4, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1.25, x: 9.25, y: 4, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn', width: 1.25, x: 10.5, y: 4, row: 5, col: 10 },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, x: 11.75, y: 4, row: 5, col: 11 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 13, y: 4, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 14, y: 4, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 15, y: 4, row: 5, col: 14, isArrow: true },
  ],
];

// ── 4. 75% 主流标准电竞磁轴配列 (81 Keys, 16u, 主流 75 磁轴行业黄金标准: PrtSc+Del, Ins, PgUp, PgDn, 100% 对齐出厂真机) ──
export const LAYOUT_75 = [
  // F 区 (15键：Esc + F1-F12 + PrtSc + Delete，严格对齐图6黑色标准真机)
  [
    { id: 'Escape', label: 'Esc', width: 1, x: 0, y: 0, row: 0, col: 0 },
    { id: 'F1', label: 'F1', width: 1, x: 1.5, y: 0, row: 0, col: 1 },
    { id: 'F2', label: 'F2', width: 1, x: 2.5, y: 0, row: 0, col: 2 },
    { id: 'F3', label: 'F3', width: 1, x: 3.5, y: 0, row: 0, col: 3 },
    { id: 'F4', label: 'F4', width: 1, x: 4.5, y: 0, row: 0, col: 4 },
    { id: 'F5', label: 'F5', width: 1, x: 5.75, y: 0, row: 0, col: 5 },
    { id: 'F6', label: 'F6', width: 1, x: 6.75, y: 0, row: 0, col: 6 },
    { id: 'F7', label: 'F7', width: 1, x: 7.75, y: 0, row: 0, col: 7 },
    { id: 'F8', label: 'F8', width: 1, x: 8.75, y: 0, row: 0, col: 8 },
    { id: 'F9', label: 'F9', width: 1, x: 10, y: 0, row: 0, col: 9 },
    { id: 'F10', label: 'F10', width: 1, x: 11, y: 0, row: 0, col: 10 },
    { id: 'F11', label: 'F11', width: 1, x: 12, y: 0, row: 0, col: 11 },
    { id: 'F12', label: 'F12', width: 1, x: 13, y: 0, row: 0, col: 12 },
    { id: 'PrintScreen', label: 'Print Screen', sub: 'PrtSc', width: 1, x: 14.0, y: 0, row: 0, col: 13, isNav: true },
    { id: 'Delete', label: 'Del', width: 1, x: 15.0, y: 0, row: 0, col: 14, isNav: true },
  ],
  // 数字行 + Insert (15键)
  [
    { id: 'Backquote', label: '`', sub: '~', width: 1, x: 0, y: 1.15, row: 1, col: 0 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, x: 1, y: 1.15, row: 1, col: 1 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, x: 2, y: 1.15, row: 1, col: 2 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, x: 3, y: 1.15, row: 1, col: 3 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, x: 4, y: 1.15, row: 1, col: 4 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, x: 5, y: 1.15, row: 1, col: 5 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, x: 6, y: 1.15, row: 1, col: 6 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, x: 7, y: 1.15, row: 1, col: 7 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, x: 8, y: 1.15, row: 1, col: 8 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, x: 9, y: 1.15, row: 1, col: 9 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, x: 10, y: 1.15, row: 1, col: 10 },
    { id: 'Minus', label: '-', sub: '_', width: 1, x: 11, y: 1.15, row: 1, col: 11 },
    { id: 'Equal', label: '=', sub: '+', width: 1, x: 12, y: 1.15, row: 1, col: 12 },
    { id: 'Backspace', label: 'Backspace', sub: '⌫', width: 2, x: 13, y: 1.15, row: 1, col: 13 },
    { id: 'Insert', label: 'Insert', sub: 'Ins', width: 1, x: 15, y: 1.15, row: 1, col: 14, isNav: true },
  ],
  // Tab 行 + PgUp (15键)
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, x: 0, y: 2.15, row: 2, col: 0 },
    { id: 'KeyQ', label: 'Q', width: 1, x: 1.5, y: 2.15, row: 2, col: 1 },
    { id: 'KeyW', label: 'W', width: 1, x: 2.5, y: 2.15, row: 2, col: 2 },
    { id: 'KeyE', label: 'E', width: 1, x: 3.5, y: 2.15, row: 2, col: 3 },
    { id: 'KeyR', label: 'R', width: 1, x: 4.5, y: 2.15, row: 2, col: 4 },
    { id: 'KeyT', label: 'T', width: 1, x: 5.5, y: 2.15, row: 2, col: 5 },
    { id: 'KeyY', label: 'Y', width: 1, x: 6.5, y: 2.15, row: 2, col: 6 },
    { id: 'KeyU', label: 'U', width: 1, x: 7.5, y: 2.15, row: 2, col: 7 },
    { id: 'KeyI', label: 'I', width: 1, x: 8.5, y: 2.15, row: 2, col: 8 },
    { id: 'KeyO', label: 'O', width: 1, x: 9.5, y: 2.15, row: 2, col: 9 },
    { id: 'KeyP', label: 'P', width: 1, x: 10.5, y: 2.15, row: 2, col: 10 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, x: 11.5, y: 2.15, row: 2, col: 11 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, x: 12.5, y: 2.15, row: 2, col: 12 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, x: 13.5, y: 2.15, row: 2, col: 13 },
    { id: 'PageUp', label: 'PgUp', width: 1, x: 15, y: 2.15, row: 2, col: 14, isNav: true },
  ],
  // Caps 行 + PgDn (14键)
  [
    { id: 'CapsLock', label: 'Caps Lock', sub: '⇪', width: 1.75, x: 0, y: 3.15, row: 3, col: 0 },
    { id: 'KeyA', label: 'A', width: 1, x: 1.75, y: 3.15, row: 3, col: 1 },
    { id: 'KeyS', label: 'S', width: 1, x: 2.75, y: 3.15, row: 3, col: 2 },
    { id: 'KeyD', label: 'D', width: 1, x: 3.75, y: 3.15, row: 3, col: 3 },
    { id: 'KeyF', label: 'F', width: 1, x: 4.75, y: 3.15, row: 3, col: 4 },
    { id: 'KeyG', label: 'G', width: 1, x: 5.75, y: 3.15, row: 3, col: 5 },
    { id: 'KeyH', label: 'H', width: 1, x: 6.75, y: 3.15, row: 3, col: 6 },
    { id: 'KeyJ', label: 'J', width: 1, x: 7.75, y: 3.15, row: 3, col: 7 },
    { id: 'KeyK', label: 'K', width: 1, x: 8.75, y: 3.15, row: 3, col: 8 },
    { id: 'KeyL', label: 'L', width: 1, x: 9.75, y: 3.15, row: 3, col: 9 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, x: 10.75, y: 3.15, row: 3, col: 10 },
    { id: 'Quote', label: "'", sub: '"', width: 1, x: 11.75, y: 3.15, row: 3, col: 11 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, x: 12.75, y: 3.15, row: 3, col: 13 },
    { id: 'PageDown', label: 'PgDn', width: 1, x: 15, y: 3.15, row: 3, col: 14, isNav: true },
  ],
  // Shift 行 + 方向上键 (13键，无多余铭牌/LOGO占位，100% 对齐出厂物理硬件)
  [
    { id: 'ShiftLeft', label: 'Left Shift', width: 2.25, x: 0, y: 4.15, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 4.15, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 4.15, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 4.15, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 4.15, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 4.15, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 4.15, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 4.15, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 4.15, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 4.15, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 4.15, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Right Shift', width: 1.75, x: 12.25, y: 4.15, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 14, y: 4.15, row: 4, col: 13, isArrow: true },
  ],
  // 底行 (9键: 3个 1.25u 修饰键 + 6.25u 空格 + RAlt + Fn + 独立三向键，100% 对齐出厂物理硬件)
  [
    { id: 'ControlLeft', label: 'Left Ctrl', width: 1.25, x: 0, y: 5.15, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Left Win', width: 1.25, x: 1.25, y: 5.15, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Left Alt', width: 1.25, x: 2.5, y: 5.15, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 5.15, row: 5, col: 6 },
    { id: 'AltRight', label: 'Right Alt', width: 1, x: 10.0, y: 5.15, row: 5, col: 10 },
    { id: 'Fn', label: 'Fn', width: 1, x: 11.0, y: 5.15, row: 5, col: 11 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 13, y: 5.15, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 14, y: 5.15, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 15, y: 5.15, row: 5, col: 14, isArrow: true },
  ],
];

// 75% 铭牌/标准 81 键完全统一对齐黄金标准 LAYOUT_75
export const LAYOUT_75_BADGE = LAYOUT_75;

// ── 4.1 紧凑 75% 配列 (84 Keys, 16u 全对齐零门牙，兼容 EXXGamma75 Pro 等机型) ──
export const LAYOUT_75_84 = [
  // F 区 + PrtSc / Scroll / Ins (16键, 合计 16U)
  [
    { id: 'Escape', label: 'Esc', width: 1, x: 0, y: 0, row: 0, col: 0 },
    { id: 'F1', label: 'F1', width: 1, x: 1, y: 0, row: 0, col: 1 },
    { id: 'F2', label: 'F2', width: 1, x: 2, y: 0, row: 0, col: 2 },
    { id: 'F3', label: 'F3', width: 1, x: 3, y: 0, row: 0, col: 3 },
    { id: 'F4', label: 'F4', width: 1, x: 4, y: 0, row: 0, col: 4 },
    { id: 'F5', label: 'F5', width: 1, x: 5, y: 0, row: 0, col: 5 },
    { id: 'F6', label: 'F6', width: 1, x: 6, y: 0, row: 0, col: 6 },
    { id: 'F7', label: 'F7', width: 1, x: 7, y: 0, row: 0, col: 7 },
    { id: 'F8', label: 'F8', width: 1, x: 8, y: 0, row: 0, col: 8 },
    { id: 'F9', label: 'F9', width: 1, x: 9, y: 0, row: 0, col: 9 },
    { id: 'F10', label: 'F10', width: 1, x: 10, y: 0, row: 0, col: 10 },
    { id: 'F11', label: 'F11', width: 1, x: 11, y: 0, row: 0, col: 11 },
    { id: 'F12', label: 'F12', width: 1, x: 12, y: 0, row: 0, col: 12 },
    { id: 'PrintScreen', label: 'PrtScr', width: 1, x: 13, y: 0, row: 0, col: 13, isNav: true },
    { id: 'ScrollLock', label: 'Scroll', width: 1, x: 14, y: 0, row: 0, col: 14, isNav: true },
    { id: 'Insert', label: 'Insert', width: 1, x: 15, y: 0, row: 0, col: 15, isNav: true },
  ],
  // 数字行 + Home (15键, 合计 16U)
  [
    { id: 'Backquote', label: '`', sub: '~', width: 1, x: 0, y: 1, row: 1, col: 0 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, x: 1, y: 1, row: 1, col: 1 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, x: 2, y: 1, row: 1, col: 2 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, x: 3, y: 1, row: 1, col: 3 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, x: 4, y: 1, row: 1, col: 4 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, x: 5, y: 1, row: 1, col: 5 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, x: 6, y: 1, row: 1, col: 6 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, x: 7, y: 1, row: 1, col: 7 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, x: 8, y: 1, row: 1, col: 8 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, x: 9, y: 1, row: 1, col: 9 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, x: 10, y: 1, row: 1, col: 10 },
    { id: 'Minus', label: '-', sub: '_', width: 1, x: 11, y: 1, row: 1, col: 11 },
    { id: 'Equal', label: '=', sub: '+', width: 1, x: 12, y: 1, row: 1, col: 12 },
    { id: 'Backspace', label: 'Backspace', width: 2, x: 13, y: 1, row: 1, col: 13 },
    { id: 'Home', label: 'Home', width: 1, x: 15, y: 1, row: 1, col: 14, isNav: true },
  ],
  // Tab 行 + Delete (15键, 合计 16U)
  [
    { id: 'Tab', label: 'Tab', width: 1.5, x: 0, y: 2, row: 2, col: 0 },
    { id: 'KeyQ', label: 'Q', width: 1, x: 1.5, y: 2, row: 2, col: 1 },
    { id: 'KeyW', label: 'W', width: 1, x: 2.5, y: 2, row: 2, col: 2 },
    { id: 'KeyE', label: 'E', width: 1, x: 3.5, y: 2, row: 2, col: 3 },
    { id: 'KeyR', label: 'R', width: 1, x: 4.5, y: 2, row: 2, col: 4 },
    { id: 'KeyT', label: 'T', width: 1, x: 5.5, y: 2, row: 2, col: 5 },
    { id: 'KeyY', label: 'Y', width: 1, x: 6.5, y: 2, row: 2, col: 6 },
    { id: 'KeyU', label: 'U', width: 1, x: 7.5, y: 2, row: 2, col: 7 },
    { id: 'KeyI', label: 'I', width: 1, x: 8.5, y: 2, row: 2, col: 8 },
    { id: 'KeyO', label: 'O', width: 1, x: 9.5, y: 2, row: 2, col: 9 },
    { id: 'KeyP', label: 'P', width: 1, x: 10.5, y: 2, row: 2, col: 10 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, x: 11.5, y: 2, row: 2, col: 11 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, x: 12.5, y: 2, row: 2, col: 12 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, x: 13.5, y: 2, row: 2, col: 13 },
    { id: 'Delete', label: 'Delete', width: 1, x: 15, y: 2, row: 2, col: 14, isNav: true },
  ],
  // Caps 行 + PgUp (14键, 合计 16U)
  [
    { id: 'CapsLock', label: 'Caps', width: 1.75, x: 0, y: 3, row: 3, col: 0 },
    { id: 'KeyA', label: 'A', width: 1, x: 1.75, y: 3, row: 3, col: 1 },
    { id: 'KeyS', label: 'S', width: 1, x: 2.75, y: 3, row: 3, col: 2 },
    { id: 'KeyD', label: 'D', width: 1, x: 3.75, y: 3, row: 3, col: 3 },
    { id: 'KeyF', label: 'F', width: 1, x: 4.75, y: 3, row: 3, col: 4 },
    { id: 'KeyG', label: 'G', width: 1, x: 5.75, y: 3, row: 3, col: 5 },
    { id: 'KeyH', label: 'H', width: 1, x: 6.75, y: 3, row: 3, col: 6 },
    { id: 'KeyJ', label: 'J', width: 1, x: 7.75, y: 3, row: 3, col: 7 },
    { id: 'KeyK', label: 'K', width: 1, x: 8.75, y: 3, row: 3, col: 8 },
    { id: 'KeyL', label: 'L', width: 1, x: 9.75, y: 3, row: 3, col: 9 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, x: 10.75, y: 3, row: 3, col: 10 },
    { id: 'Quote', label: "'", sub: '"', width: 1, x: 11.75, y: 3, row: 3, col: 11 },
    { id: 'Enter', label: 'Enter', width: 2.25, x: 12.75, y: 3, row: 3, col: 13 },
    { id: 'PageUp', label: 'PgUp', width: 1, x: 15, y: 3, row: 3, col: 14, isNav: true },
  ],
  // Shift 行 + 上方向 + PgDn (14键, 合计 16U)
  [
    { id: 'ShiftLeft', label: 'L-Shift', width: 2.25, x: 0, y: 4, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 4, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 4, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 4, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 4, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 4, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 4, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 4, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 4, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 4, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 4, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'R-Shift', width: 1.75, x: 12.25, y: 4, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 14, y: 4, row: 4, col: 13, isArrow: true },
    { id: 'PageDown', label: 'PgDn', width: 1, x: 15, y: 4, row: 4, col: 14, isNav: true },
  ],
  // 底行 (10键, 合计 16U)
  [
    { id: 'ControlLeft', label: 'L-Ctrl', width: 1.25, x: 0, y: 5, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'L-Win', width: 1.25, x: 1.25, y: 5, row: 5, col: 1 },
    { id: 'AltLeft', label: 'L-Alt', width: 1.25, x: 2.5, y: 5, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 5, row: 5, col: 6 },
    { id: 'AltRight', label: 'R-Alt', width: 1, x: 10, y: 5, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn1', width: 1, x: 11, y: 5, row: 5, col: 10 },
    { id: 'ControlRight', label: 'R-Ctrl', width: 1, x: 12, y: 5, row: 5, col: 11 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 13, y: 5, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 14, y: 5, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 15, y: 5, row: 5, col: 14, isArrow: true },
  ],
];

// ── 4.2 田字 80 配列 (84 Keys, 17.5u, 2x2田字导航区 + 全长2.75u右Shift) ──
export const LAYOUT_80_TIANZI = [
  // F 区 (16键：Esc + F1-F12 + Mode + PrtSc + Pause)
  [
    { id: 'Escape', label: 'Esc', width: 1, x: 0, y: 0, row: 0, col: 0 },
    { id: 'F1', label: 'F1', width: 1, x: 1.5, y: 0, row: 0, col: 1 },
    { id: 'F2', label: 'F2', width: 1, x: 2.5, y: 0, row: 0, col: 2 },
    { id: 'F3', label: 'F3', width: 1, x: 3.5, y: 0, row: 0, col: 3 },
    { id: 'F4', label: 'F4', width: 1, x: 4.5, y: 0, row: 0, col: 4 },
    { id: 'F5', label: 'F5', width: 1, x: 5.75, y: 0, row: 0, col: 5 },
    { id: 'F6', label: 'F6', width: 1, x: 6.75, y: 0, row: 0, col: 6 },
    { id: 'F7', label: 'F7', width: 1, x: 7.75, y: 0, row: 0, col: 7 },
    { id: 'F8', label: 'F8', width: 1, x: 8.75, y: 0, row: 0, col: 8 },
    { id: 'F9', label: 'F9', width: 1, x: 10, y: 0, row: 0, col: 9 },
    { id: 'F10', label: 'F10', width: 1, x: 11, y: 0, row: 0, col: 10 },
    { id: 'F11', label: 'F11', width: 1, x: 12, y: 0, row: 0, col: 11 },
    { id: 'F12', label: 'F12', width: 1, x: 13, y: 0, row: 0, col: 12 },
    { id: 'ModeKey', label: 'Mode', width: 1, x: 14.15, y: 0, row: 0, col: 13, isSpecial: true },
    { id: 'PrintScreen', label: 'PrtSc', width: 1, x: 15.5, y: 0, row: 0, col: 14, isNav: true },
    { id: 'Pause', label: 'Pause', width: 1, x: 16.5, y: 0, row: 0, col: 15, isNav: true },
  ],
  // 数字行 + Ins + PgUp (16键)
  [
    { id: 'Backquote', label: '`', sub: '~', width: 1, x: 0, y: 1.15, row: 1, col: 0 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, x: 1, y: 1.15, row: 1, col: 1 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, x: 2, y: 1.15, row: 1, col: 2 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, x: 3, y: 1.15, row: 1, col: 3 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, x: 4, y: 1.15, row: 1, col: 4 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, x: 5, y: 1.15, row: 1, col: 5 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, x: 6, y: 1.15, row: 1, col: 6 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, x: 7, y: 1.15, row: 1, col: 7 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, x: 8, y: 1.15, row: 1, col: 8 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, x: 9, y: 1.15, row: 1, col: 9 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, x: 10, y: 1.15, row: 1, col: 10 },
    { id: 'Minus', label: '-', sub: '_', width: 1, x: 11, y: 1.15, row: 1, col: 11 },
    { id: 'Equal', label: '=', sub: '+', width: 1, x: 12, y: 1.15, row: 1, col: 12 },
    { id: 'Backspace', label: 'Backspace', sub: '⌫', width: 2, x: 13, y: 1.15, row: 1, col: 13 },
    { id: 'Insert', label: 'Ins', width: 1, x: 15.5, y: 1.15, row: 1, col: 14, isNav: true },
    { id: 'PageUp', label: 'PgUp', width: 1, x: 16.5, y: 1.15, row: 1, col: 15, isNav: true },
  ],
  // Tab 行 + Del + PgDn (16键)
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, x: 0, y: 2.15, row: 2, col: 0 },
    { id: 'KeyQ', label: 'Q', width: 1, x: 1.5, y: 2.15, row: 2, col: 1 },
    { id: 'KeyW', label: 'W', width: 1, x: 2.5, y: 2.15, row: 2, col: 2 },
    { id: 'KeyE', label: 'E', width: 1, x: 3.5, y: 2.15, row: 2, col: 3 },
    { id: 'KeyR', label: 'R', width: 1, x: 4.5, y: 2.15, row: 2, col: 4 },
    { id: 'KeyT', label: 'T', width: 1, x: 5.5, y: 2.15, row: 2, col: 5 },
    { id: 'KeyY', label: 'Y', width: 1, x: 6.5, y: 2.15, row: 2, col: 6 },
    { id: 'KeyU', label: 'U', width: 1, x: 7.5, y: 2.15, row: 2, col: 7 },
    { id: 'KeyI', label: 'I', width: 1, x: 8.5, y: 2.15, row: 2, col: 8 },
    { id: 'KeyO', label: 'O', width: 1, x: 9.5, y: 2.15, row: 2, col: 9 },
    { id: 'KeyP', label: 'P', width: 1, x: 10.5, y: 2.15, row: 2, col: 10 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, x: 11.5, y: 2.15, row: 2, col: 11 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, x: 12.5, y: 2.15, row: 2, col: 12 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, x: 13.5, y: 2.15, row: 2, col: 13 },
    { id: 'Delete', label: 'Del', width: 1, x: 15.5, y: 2.15, row: 2, col: 14, isNav: true },
    { id: 'PageDown', label: 'PgDn', width: 1, x: 16.5, y: 2.15, row: 2, col: 15, isNav: true },
  ],
  // Caps 行 (13键 + 贯穿灯条)
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, x: 0, y: 3.15, row: 3, col: 0 },
    { id: 'KeyA', label: 'A', width: 1, x: 1.75, y: 3.15, row: 3, col: 1 },
    { id: 'KeyS', label: 'S', width: 1, x: 2.75, y: 3.15, row: 3, col: 2 },
    { id: 'KeyD', label: 'D', width: 1, x: 3.75, y: 3.15, row: 3, col: 3 },
    { id: 'KeyF', label: 'F', width: 1, x: 4.75, y: 3.15, row: 3, col: 4 },
    { id: 'KeyG', label: 'G', width: 1, x: 5.75, y: 3.15, row: 3, col: 5 },
    { id: 'KeyH', label: 'H', width: 1, x: 6.75, y: 3.15, row: 3, col: 6 },
    { id: 'KeyJ', label: 'J', width: 1, x: 7.75, y: 3.15, row: 3, col: 7 },
    { id: 'KeyK', label: 'K', width: 1, x: 8.75, y: 3.15, row: 3, col: 8 },
    { id: 'KeyL', label: 'L', width: 1, x: 9.75, y: 3.15, row: 3, col: 9 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, x: 10.75, y: 3.15, row: 3, col: 10 },
    { id: 'Quote', label: "'", sub: '"', width: 1, x: 11.75, y: 3.15, row: 3, col: 11 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, x: 12.75, y: 3.15, row: 3, col: 13 },
  ],
  // Shift 行 (12键 + 全长2.75u右Shift + 独立下沉方向键上)
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, x: 0, y: 4.15, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 4.15, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 4.15, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 4.15, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 4.15, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 4.15, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 4.15, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 4.15, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 4.15, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 4.15, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 4.15, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 2.75, x: 12.25, y: 4.15, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 15.5, y: 4.15, row: 4, col: 13, isArrow: true },
  ],
  // 底行 (10键: 3+1+3 + 独立方向键)
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 5.15, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 5.15, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 5.15, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 5.15, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1.25, x: 10.0, y: 5.15, row: 5, col: 9 },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, x: 11.25, y: 5.15, row: 5, col: 10 },
    { id: 'Fn', label: 'Fn', width: 1.25, x: 12.5, y: 5.15, row: 5, col: 11 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 14.5, y: 5.15, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 15.5, y: 5.15, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 16.5, y: 5.15, row: 5, col: 14, isArrow: true },
  ],
];

// ── 5. 87 键 TKL 配列 (87 Keys, 18.5u) ──
export const LAYOUT_87 = [
  // F 区 + 三键 (16键)
  [
    { id: 'Escape', label: 'Esc', width: 1, x: 0, y: 0, row: 0, col: 0 },
    { id: 'F1', label: 'F1', width: 1, x: 2, y: 0, row: 0, col: 1 },
    { id: 'F2', label: 'F2', width: 1, x: 3, y: 0, row: 0, col: 2 },
    { id: 'F3', label: 'F3', width: 1, x: 4, y: 0, row: 0, col: 3 },
    { id: 'F4', label: 'F4', width: 1, x: 5, y: 0, row: 0, col: 4 },
    { id: 'F5', label: 'F5', width: 1, x: 6.5, y: 0, row: 0, col: 5 },
    { id: 'F6', label: 'F6', width: 1, x: 7.5, y: 0, row: 0, col: 6 },
    { id: 'F7', label: 'F7', width: 1, x: 8.5, y: 0, row: 0, col: 7 },
    { id: 'F8', label: 'F8', width: 1, x: 9.5, y: 0, row: 0, col: 8 },
    { id: 'F9', label: 'F9', width: 1, x: 11, y: 0, row: 0, col: 9 },
    { id: 'F10', label: 'F10', width: 1, x: 12, y: 0, row: 0, col: 10 },
    { id: 'F11', label: 'F11', width: 1, x: 13, y: 0, row: 0, col: 11 },
    { id: 'F12', label: 'F12', width: 1, x: 14, y: 0, row: 0, col: 12 },
    { id: 'PrintScreen', label: 'PrSc', width: 1, x: 15.5, y: 0, row: 0, col: 13, isNav: true },
    { id: 'ScrollLock', label: 'ScLk', width: 1, x: 16.5, y: 0, row: 0, col: 14, isNav: true },
    { id: 'Pause', label: 'Paus', width: 1, x: 17.5, y: 0, row: 0, col: 15, isNav: true },
  ],
  // 数字行 + 编辑区 (17键)
  [
    { id: 'Backquote', label: '`', sub: '~', width: 1, x: 0, y: 1.15, row: 1, col: 0 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, x: 1, y: 1.15, row: 1, col: 1 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, x: 2, y: 1.15, row: 1, col: 2 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, x: 3, y: 1.15, row: 1, col: 3 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, x: 4, y: 1.15, row: 1, col: 4 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, x: 5, y: 1.15, row: 1, col: 5 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, x: 6, y: 1.15, row: 1, col: 6 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, x: 7, y: 1.15, row: 1, col: 7 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, x: 8, y: 1.15, row: 1, col: 8 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, x: 9, y: 1.15, row: 1, col: 9 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, x: 10, y: 1.15, row: 1, col: 10 },
    { id: 'Minus', label: '-', sub: '_', width: 1, x: 11, y: 1.15, row: 1, col: 11 },
    { id: 'Equal', label: '=', sub: '+', width: 1, x: 12, y: 1.15, row: 1, col: 12 },
    { id: 'Backspace', label: 'Backspace', sub: '⌫', width: 2, x: 13, y: 1.15, row: 1, col: 13 },
    { id: 'Insert', label: 'Ins', width: 1, x: 15.5, y: 1.15, row: 1, col: 14, isNav: true },
    { id: 'Home', label: 'Home', width: 1, x: 16.5, y: 1.15, row: 1, col: 15, isNav: true },
    { id: 'PageUp', label: 'PgUp', width: 1, x: 17.5, y: 1.15, row: 1, col: 16, isNav: true },
  ],
  // Tab 行 + 编辑区 (17键)
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, x: 0, y: 2.15, row: 2, col: 0 },
    { id: 'KeyQ', label: 'Q', width: 1, x: 1.5, y: 2.15, row: 2, col: 1 },
    { id: 'KeyW', label: 'W', width: 1, x: 2.5, y: 2.15, row: 2, col: 2 },
    { id: 'KeyE', label: 'E', width: 1, x: 3.5, y: 2.15, row: 2, col: 3 },
    { id: 'KeyR', label: 'R', width: 1, x: 4.5, y: 2.15, row: 2, col: 4 },
    { id: 'KeyT', label: 'T', width: 1, x: 5.5, y: 2.15, row: 2, col: 5 },
    { id: 'KeyY', label: 'Y', width: 1, x: 6.5, y: 2.15, row: 2, col: 6 },
    { id: 'KeyU', label: 'U', width: 1, x: 7.5, y: 2.15, row: 2, col: 7 },
    { id: 'KeyI', label: 'I', width: 1, x: 8.5, y: 2.15, row: 2, col: 8 },
    { id: 'KeyO', label: 'O', width: 1, x: 9.5, y: 2.15, row: 2, col: 9 },
    { id: 'KeyP', label: 'P', width: 1, x: 10.5, y: 2.15, row: 2, col: 10 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, x: 11.5, y: 2.15, row: 2, col: 11 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, x: 12.5, y: 2.15, row: 2, col: 12 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, x: 13.5, y: 2.15, row: 2, col: 13 },
    { id: 'Delete', label: 'Del', width: 1, x: 15.5, y: 2.15, row: 2, col: 14, isNav: true },
    { id: 'End', label: 'End', width: 1, x: 16.5, y: 2.15, row: 2, col: 15, isNav: true },
    { id: 'PageDown', label: 'PgDn', width: 1, x: 17.5, y: 2.15, row: 2, col: 16, isNav: true },
  ],
  // Caps 行 (13键)
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, x: 0, y: 3.15, row: 3, col: 0 },
    { id: 'KeyA', label: 'A', width: 1, x: 1.75, y: 3.15, row: 3, col: 1 },
    { id: 'KeyS', label: 'S', width: 1, x: 2.75, y: 3.15, row: 3, col: 2 },
    { id: 'KeyD', label: 'D', width: 1, x: 3.75, y: 3.15, row: 3, col: 3 },
    { id: 'KeyF', label: 'F', width: 1, x: 4.75, y: 3.15, row: 3, col: 4 },
    { id: 'KeyG', label: 'G', width: 1, x: 5.75, y: 3.15, row: 3, col: 5 },
    { id: 'KeyH', label: 'H', width: 1, x: 6.75, y: 3.15, row: 3, col: 6 },
    { id: 'KeyJ', label: 'J', width: 1, x: 7.75, y: 3.15, row: 3, col: 7 },
    { id: 'KeyK', label: 'K', width: 1, x: 8.75, y: 3.15, row: 3, col: 8 },
    { id: 'KeyL', label: 'L', width: 1, x: 9.75, y: 3.15, row: 3, col: 9 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, x: 10.75, y: 3.15, row: 3, col: 10 },
    { id: 'Quote', label: "'", sub: '"', width: 1, x: 11.75, y: 3.15, row: 3, col: 11 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, x: 12.75, y: 3.15, row: 3, col: 13 },
  ],
  // Shift 行 + 方向键上 (13键)
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, x: 0, y: 4.15, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 4.15, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 4.15, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 4.15, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 4.15, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 4.15, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 4.15, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 4.15, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 4.15, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 4.15, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 4.15, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 2.75, x: 12.25, y: 4.15, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 16.5, y: 4.15, row: 4, col: 14, isArrow: true },
  ],
  // 底行 + 方向键左下右 (11键)
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 5.15, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 5.15, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 5.15, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 5.15, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1.25, x: 10, y: 5.15, row: 5, col: 9 },
    { id: 'MetaRight', label: 'Win', width: 1.25, x: 11.25, y: 5.15, row: 5, col: 10 },
    { id: 'ContextMenu', label: 'App', width: 1.25, x: 12.5, y: 5.15, row: 5, col: 11 },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, x: 13.75, y: 5.15, row: 5, col: 12 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 15.5, y: 5.15, row: 5, col: 13, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 16.5, y: 5.15, row: 5, col: 14, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 17.5, y: 5.15, row: 5, col: 15, isArrow: true },
  ],
];

// ── 6. 104 键 全尺寸配列 (104 Keys, 23u) ──
export const LAYOUT_104 = [
  // F 区 + 三键 (16键)
  LAYOUT_87[0],
  // 数字行 + 编辑区 + 小键盘顶行 (21键)
  [
    ...LAYOUT_87[1],
    { id: 'NumLock', label: 'Num', width: 1, x: 19, y: 1.15, row: 1, col: 17 },
    { id: 'NumpadDivide', label: '/', width: 1, x: 20, y: 1.15, row: 1, col: 18 },
    { id: 'NumpadMultiply', label: '*', width: 1, x: 21, y: 1.15, row: 1, col: 19 },
    { id: 'NumpadSubtract', label: '-', width: 1, x: 22, y: 1.15, row: 1, col: 20 },
  ],
  // Tab 行 + 编辑区 + 789+ (21键)
  [
    ...LAYOUT_87[2],
    { id: 'Numpad7', label: '7', width: 1, x: 19, y: 2.15, row: 2, col: 17 },
    { id: 'Numpad8', label: '8', width: 1, x: 20, y: 2.15, row: 2, col: 18 },
    { id: 'Numpad9', label: '9', width: 1, x: 21, y: 2.15, row: 2, col: 19 },
    { id: 'NumpadAdd', label: '+', width: 1, height: 2, x: 22, y: 2.15, row: 2, col: 20 },
  ],
  // Caps 行 + 456 (16键)
  [
    ...LAYOUT_87[3],
    { id: 'Numpad4', label: '4', width: 1, x: 19, y: 3.15, row: 3, col: 14 },
    { id: 'Numpad5', label: '5', width: 1, x: 20, y: 3.15, row: 3, col: 15 },
    { id: 'Numpad6', label: '6', width: 1, x: 21, y: 3.15, row: 3, col: 16 },
  ],
  // Shift 行 + ↑ + 123Ent (17键)
  [
    ...LAYOUT_87[4],
    { id: 'Numpad1', label: '1', width: 1, x: 19, y: 4.15, row: 4, col: 15 },
    { id: 'Numpad2', label: '2', width: 1, x: 20, y: 4.15, row: 4, col: 16 },
    { id: 'Numpad3', label: '3', width: 1, x: 21, y: 4.15, row: 4, col: 17 },
    { id: 'NumpadEnter', label: 'Ent', width: 1, height: 2, x: 22, y: 4.15, row: 4, col: 18 },
  ],
  // 底行 + 方向键 + 0. (13键)
  [
    ...LAYOUT_87[5],
    { id: 'Numpad0', label: '0', width: 2, x: 19, y: 5.15, row: 5, col: 16 },
    { id: 'NumpadDecimal', label: '.', width: 1, x: 21, y: 5.15, row: 5, col: 17 },
  ],
];

// ── 7. 98 键 1800 紧凑配列 (95/98 Keys, 19.3u) ──
export const LAYOUT_98 = [
  // F 区 + Del + Num/*- (18键)
  [
    { id: 'Escape', label: 'Esc', width: 1, x: 0, y: 0, row: 0, col: 0 },
    { id: 'F1', label: 'F1', width: 1, x: 1.5, y: 0, row: 0, col: 1 },
    { id: 'F2', label: 'F2', width: 1, x: 2.5, y: 0, row: 0, col: 2 },
    { id: 'F3', label: 'F3', width: 1, x: 3.5, y: 0, row: 0, col: 3 },
    { id: 'F4', label: 'F4', width: 1, x: 4.5, y: 0, row: 0, col: 4 },
    { id: 'F5', label: 'F5', width: 1, x: 5.75, y: 0, row: 0, col: 5 },
    { id: 'F6', label: 'F6', width: 1, x: 6.75, y: 0, row: 0, col: 6 },
    { id: 'F7', label: 'F7', width: 1, x: 7.75, y: 0, row: 0, col: 7 },
    { id: 'F8', label: 'F8', width: 1, x: 8.75, y: 0, row: 0, col: 8 },
    { id: 'F9', label: 'F9', width: 1, x: 10, y: 0, row: 0, col: 9 },
    { id: 'F10', label: 'F10', width: 1, x: 11, y: 0, row: 0, col: 10 },
    { id: 'F11', label: 'F11', width: 1, x: 12, y: 0, row: 0, col: 11 },
    { id: 'F12', label: 'F12', width: 1, x: 13, y: 0, row: 0, col: 12 },
    { id: 'Delete', label: 'Del', width: 1, x: 14.15, y: 0, row: 0, col: 13, isNav: true },
    { id: 'NumLock', label: 'Num', width: 1, x: 15.3, y: 0, row: 0, col: 14 },
    { id: 'NumpadDivide', label: '/', width: 1, x: 16.3, y: 0, row: 0, col: 15 },
    { id: 'NumpadMultiply', label: '*', width: 1, x: 17.3, y: 0, row: 0, col: 16 },
    { id: 'NumpadSubtract', label: '-', width: 1, x: 18.3, y: 0, row: 0, col: 17 },
  ],
  // 数字行 + 789+ (18键)
  [
    { id: 'Backquote', label: '`', sub: '~', width: 1, x: 0, y: 1.15, row: 1, col: 0 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, x: 1, y: 1.15, row: 1, col: 1 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, x: 2, y: 1.15, row: 1, col: 2 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, x: 3, y: 1.15, row: 1, col: 3 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, x: 4, y: 1.15, row: 1, col: 4 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, x: 5, y: 1.15, row: 1, col: 5 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, x: 6, y: 1.15, row: 1, col: 6 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, x: 7, y: 1.15, row: 1, col: 7 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, x: 8, y: 1.15, row: 1, col: 8 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, x: 9, y: 1.15, row: 1, col: 9 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, x: 10, y: 1.15, row: 1, col: 10 },
    { id: 'Minus', label: '-', sub: '_', width: 1, x: 11, y: 1.15, row: 1, col: 11 },
    { id: 'Equal', label: '=', sub: '+', width: 1, x: 12, y: 1.15, row: 1, col: 12 },
    { id: 'Backspace', label: 'Backspace', sub: '⌫', width: 2, x: 13, y: 1.15, row: 1, col: 13 },
    { id: 'Numpad7', label: '7', width: 1, x: 15.3, y: 1.15, row: 1, col: 14 },
    { id: 'Numpad8', label: '8', width: 1, x: 16.3, y: 1.15, row: 1, col: 15 },
    { id: 'Numpad9', label: '9', width: 1, x: 17.3, y: 1.15, row: 1, col: 16 },
    { id: 'NumpadAdd', label: '+', width: 1, height: 2, x: 18.3, y: 1.15, row: 1, col: 17 },
  ],
  // Tab 行 + 456 (17键)
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, x: 0, y: 2.15, row: 2, col: 0 },
    { id: 'KeyQ', label: 'Q', width: 1, x: 1.5, y: 2.15, row: 2, col: 1 },
    { id: 'KeyW', label: 'W', width: 1, x: 2.5, y: 2.15, row: 2, col: 2 },
    { id: 'KeyE', label: 'E', width: 1, x: 3.5, y: 2.15, row: 2, col: 3 },
    { id: 'KeyR', label: 'R', width: 1, x: 4.5, y: 2.15, row: 2, col: 4 },
    { id: 'KeyT', label: 'T', width: 1, x: 5.5, y: 2.15, row: 2, col: 5 },
    { id: 'KeyY', label: 'Y', width: 1, x: 6.5, y: 2.15, row: 2, col: 6 },
    { id: 'KeyU', label: 'U', width: 1, x: 7.5, y: 2.15, row: 2, col: 7 },
    { id: 'KeyI', label: 'I', width: 1, x: 8.5, y: 2.15, row: 2, col: 8 },
    { id: 'KeyO', label: 'O', width: 1, x: 9.5, y: 2.15, row: 2, col: 9 },
    { id: 'KeyP', label: 'P', width: 1, x: 10.5, y: 2.15, row: 2, col: 10 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, x: 11.5, y: 2.15, row: 2, col: 11 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, x: 12.5, y: 2.15, row: 2, col: 12 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, x: 13.5, y: 2.15, row: 2, col: 13 },
    { id: 'Numpad4', label: '4', width: 1, x: 15.3, y: 2.15, row: 2, col: 14 },
    { id: 'Numpad5', label: '5', width: 1, x: 16.3, y: 2.15, row: 2, col: 15 },
    { id: 'Numpad6', label: '6', width: 1, x: 17.3, y: 2.15, row: 2, col: 16 },
  ],
  // Caps 行 + 123Ent (17键)
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, x: 0, y: 3.15, row: 3, col: 0 },
    { id: 'KeyA', label: 'A', width: 1, x: 1.75, y: 3.15, row: 3, col: 1 },
    { id: 'KeyS', label: 'S', width: 1, x: 2.75, y: 3.15, row: 3, col: 2 },
    { id: 'KeyD', label: 'D', width: 1, x: 3.75, y: 3.15, row: 3, col: 3 },
    { id: 'KeyF', label: 'F', width: 1, x: 4.75, y: 3.15, row: 3, col: 4 },
    { id: 'KeyG', label: 'G', width: 1, x: 5.75, y: 3.15, row: 3, col: 5 },
    { id: 'KeyH', label: 'H', width: 1, x: 6.75, y: 3.15, row: 3, col: 6 },
    { id: 'KeyJ', label: 'J', width: 1, x: 7.75, y: 3.15, row: 3, col: 7 },
    { id: 'KeyK', label: 'K', width: 1, x: 8.75, y: 3.15, row: 3, col: 8 },
    { id: 'KeyL', label: 'L', width: 1, x: 9.75, y: 3.15, row: 3, col: 9 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, x: 10.75, y: 3.15, row: 3, col: 10 },
    { id: 'Quote', label: "'", sub: '"', width: 1, x: 11.75, y: 3.15, row: 3, col: 11 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, x: 12.75, y: 3.15, row: 3, col: 13 },
    { id: 'Numpad1', label: '1', width: 1, x: 15.3, y: 3.15, row: 3, col: 14 },
    { id: 'Numpad2', label: '2', width: 1, x: 16.3, y: 3.15, row: 3, col: 15 },
    { id: 'Numpad3', label: '3', width: 1, x: 17.3, y: 3.15, row: 3, col: 16 },
    { id: 'NumpadEnter', label: 'Ent', width: 1, height: 2, x: 18.3, y: 3.15, row: 3, col: 17 },
  ],
  // Shift 行 + 沉降↑ + 0. (15键)
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, x: 0, y: 4.15, row: 4, col: 0 },
    { id: 'KeyZ', label: 'Z', width: 1, x: 2.25, y: 4.15, row: 4, col: 2 },
    { id: 'KeyX', label: 'X', width: 1, x: 3.25, y: 4.15, row: 4, col: 3 },
    { id: 'KeyC', label: 'C', width: 1, x: 4.25, y: 4.15, row: 4, col: 4 },
    { id: 'KeyV', label: 'V', width: 1, x: 5.25, y: 4.15, row: 4, col: 5 },
    { id: 'KeyB', label: 'B', width: 1, x: 6.25, y: 4.15, row: 4, col: 6 },
    { id: 'KeyN', label: 'N', width: 1, x: 7.25, y: 4.15, row: 4, col: 7 },
    { id: 'KeyM', label: 'M', width: 1, x: 8.25, y: 4.15, row: 4, col: 8 },
    { id: 'Comma', label: ',', sub: '<', width: 1, x: 9.25, y: 4.15, row: 4, col: 9 },
    { id: 'Period', label: '.', sub: '>', width: 1, x: 10.25, y: 4.15, row: 4, col: 10 },
    { id: 'Slash', label: '/', sub: '?', width: 1, x: 11.25, y: 4.15, row: 4, col: 11 },
    { id: 'ShiftRight', label: 'Shift', width: 1.75, x: 12.25, y: 4.15, row: 4, col: 12 },
    { id: 'ArrowUp', label: '↑', width: 1, x: 14.15, y: 4.3, row: 4, col: 13, isArrow: true },
    { id: 'Numpad0', label: '0', width: 2, x: 15.3, y: 4.15, row: 4, col: 14 },
    { id: 'NumpadDecimal', label: '.', width: 1, x: 17.3, y: 4.15, row: 4, col: 15 },
  ],
  // 底行 + 沉降←↓→ (10键)
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, x: 0, y: 5.15, row: 5, col: 0 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, x: 1.25, y: 5.15, row: 5, col: 1 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, x: 2.5, y: 5.15, row: 5, col: 2 },
    { id: 'Space', label: 'Space', width: 6.25, x: 3.75, y: 5.15, row: 5, col: 6 },
    { id: 'AltRight', label: 'Alt', width: 1, x: 10, y: 5.15, row: 5, col: 9 },
    { id: 'Fn', label: 'Fn', width: 1, x: 11, y: 5.15, row: 5, col: 10 },
    { id: 'ControlRight', label: 'Ctrl', width: 1, x: 12, y: 5.15, row: 5, col: 11 },
    { id: 'ArrowLeft', label: '←', width: 1, x: 13.15, y: 5.3, row: 5, col: 12, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, x: 14.15, y: 5.3, row: 5, col: 13, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, x: 15.15, y: 5.3, row: 5, col: 14, isArrow: true },
  ],
];

export const SUPPORTED_KEYBOARD_LAYOUTS = [
  { id: '60', key: '60', name: '60% 经典配列 (61键)', nameEn: '60% Classic (61 Keys)', keyCount: 61, layout: LAYOUT_60, widthUnits: 15, heightUnits: 5 },
  { id: '64', key: '64', name: '左移 64 配列 (64键)', nameEn: '64-Key Left Shift (64 Keys)', keyCount: 64, layout: LAYOUT_64, widthUnits: 15, heightUnits: 5 },
  { id: '66', key: '66', name: '66 配列 · 分裂空格 (66键)', nameEn: '66-Key Split Space (66 Keys)', keyCount: 66, layout: LAYOUT_66, widthUnits: 15, heightUnits: 5 },
  { id: '65', key: '65', name: '65% 门牙隔离版 (67键)', nameEn: '65% Blocker (67 Keys)', keyCount: 67, layout: LAYOUT_65_BLOCKER, widthUnits: 16, heightUnits: 5 },
  { id: '68', key: '68', name: '紧凑 68 配列 (68键)', nameEn: 'Compact 68 (68 Keys)', keyCount: 68, layout: LAYOUT_68, widthUnits: 16, heightUnits: 5 },
  { id: '75', key: '75', name: '75% 主流标准配列 (81键)', nameEn: '75% Standard (81 Keys)', keyCount: 81, layout: LAYOUT_75, widthUnits: 16, heightUnits: 6.15 },
  { id: '75_badge', key: '75_badge', name: '75% 铭牌隔离版 (81键)', nameEn: '75% Badge Blocker (81 Keys)', keyCount: 81, layout: LAYOUT_75_BADGE, widthUnits: 16, heightUnits: 6.15 },
  { id: '75_84', key: '75_84', name: '75% 紧凑配列 (84键)', nameEn: '75% Compact (84 Keys)', keyCount: 84, layout: LAYOUT_75_84, widthUnits: 16, heightUnits: 6 },
  { id: '80_tianzi', key: '80_tianzi', name: '田字 80 紧凑版 (84键)', nameEn: '80% Compact (84 Keys)', keyCount: 84, layout: LAYOUT_80_TIANZI, widthUnits: 17.5, heightUnits: 6.15 },
  { id: '87', key: '87', name: '87 键 TKL 配列 (87键)', nameEn: '87-Key TKL (87 Keys)', keyCount: 87, layout: LAYOUT_87, widthUnits: 18.5, heightUnits: 6.15 },
  { id: '98', key: '98', name: '98 紧凑小键盘 (95键)', nameEn: '98-Key Compact (95 Keys)', keyCount: 95, layout: LAYOUT_98, widthUnits: 19.3, heightUnits: 6.3 },
  { id: '104', key: '104', name: '104 全尺寸配列 (104键)', nameEn: '104-Key Full Size (104 Keys)', keyCount: 104, layout: LAYOUT_104, widthUnits: 23, heightUnits: 6.15 },
];

export function getKeyCountForLayout(layout) {
  if (!layout) return 0;
  return layout.flat().filter((k) => k && !k.isSpacer && !k.gap && k.id).length;
}

export function getLayoutBounds(layout) {
  let maxX = 16;
  let maxY = 5;
  if (!layout) return { widthUnits: maxX, heightUnits: maxY };
  layout.flat().forEach(k => {
    if (k && !k.isSpacer && !k.gap) {
      if (k.x != null && k.width != null) maxX = Math.max(maxX, k.x + k.width);
      if (k.y != null) maxY = Math.max(maxY, k.y + (k.height || 1));
    }
  });
  return { widthUnits: maxX, heightUnits: maxY };
}

export function getLayoutDisplayName(layout, isEn = false) {
  if (layout === LAYOUT_75_84) return isEn ? '75% Compact (84 Keys)' : '75% 紧凑配列 (84键)';
  const count = getKeyCountForLayout(layout);
  if (isEn) {
    if (count === 61 || count === 60) return '60% Classic (61 Keys)';
    if (count === 64) return '64-Key Left Shift (64 Keys)';
    if (count === 67) return '65% Blocker (67 Keys)';
    if (count === 68) return 'Compact 68 (68 Keys)';
    if (count === 81 || count === 82) return '75% Standard (81 Keys)';
    if (count === 83 || count === 84) return '80% Compact (84 Keys)';
    if (count === 87) return '87-Key TKL (87 Keys)';
    if (count >= 95 && count <= 98) return '98-Key Compact (95 Keys)';
    if (count >= 104) return '104-Key Full Size (104 Keys)';
    const found = SUPPORTED_KEYBOARD_LAYOUTS.find((item) => item.keyCount === count);
    if (found) return found.nameEn || found.name;
    return `Custom Layout (${count} Keys)`;
  }
  if (count === 61 || count === 60) return '60% 经典配列 (61键)';
  if (count === 64) return '左移 64 配列 (64键)';
  if (count === 67) return '65% 门牙隔离版 (67键)';
  if (count === 68) return '紧凑 68 配列 (68键)';
  if (count === 81 || count === 82) return '75% 主流标准配列 (81键)';
  if (count === 83 || count === 84) return '田字 80 紧凑版 (84键)';
  if (count === 87) return '87 键 TKL 配列 (87键)';
  if (count >= 95 && count <= 98) return '98 紧凑小键盘 (95键)';
  if (count >= 104) return '104 全尺寸配列 (104键)';
  const found = SUPPORTED_KEYBOARD_LAYOUTS.find((item) => item.keyCount === count);
  if (found) return found.name;
  return `自定义配列 (${count}键)`;
}

export function getLayoutByKey(key) {
  const rawStr = String(key || '').toLowerCase();
  const kStr = rawStr.replace(/keys$/, '');
  if (kStr === '61' || kStr === '60') return LAYOUT_60;
  if (kStr === '64') return LAYOUT_64;
  if (kStr === '66') return LAYOUT_66;
  if (kStr === '65' || kStr === '67' || kStr.includes('blocker')) return LAYOUT_65_BLOCKER;
  if (kStr === '68') return LAYOUT_68;
  if (kStr === '75_84' || kStr === '75_compact' || kStr.includes('gamma75')) return LAYOUT_75_84;
  if (kStr === '75_badge' || kStr === '81' || kStr.includes('badge')) return LAYOUT_75_BADGE;
  if (kStr === '75' || kStr === '82') return LAYOUT_75;
  if (kStr === '80' || kStr === '80_tianzi' || kStr === '84' || kStr.includes('tianzi')) return LAYOUT_80_TIANZI;
  if (kStr === '87') return LAYOUT_87;
  if (kStr === '98') return LAYOUT_98;
  if (kStr === '104') return LAYOUT_104;
  const item = SUPPORTED_KEYBOARD_LAYOUTS.find((l) => l.key === kStr || l.id === kStr || l.key === rawStr || l.id === rawStr);
  return item ? item.layout : LAYOUT_68;
}

// 统计硬件矩阵每行键数（按 row 升序）
function getMatrixRowCounts(profile) {
  const pk = profile?.matrixLayout?.physicalKeys;
  if (!Array.isArray(pk) || pk.length === 0) return null;
  const byRow = new Map();
  pk.forEach((k) => {
    if (!k || k.row === undefined || k.row === null) return;
    const r = Number(k.row);
    byRow.set(r, (byRow.get(r) || 0) + 1);
  });
  return [...byRow.keys()].sort((a, b) => a - b).map((r) => byRow.get(r));
}

/**
 * 是否为「分裂空格」机型（物理空格由多个独立电气位组成）。
 * 判定依据（任一成立即可）：
 *   1) 硬件矩阵行骨架 = 14/14/13/14/11（空格行含 3 个独立空格位，合计 66 键）；
 *   2) 总键数恰好 66（左移 66 配列的典型值）。
 * 说明：这是「能否套用 LAYOUT_66 几何」的判定，行骨架不符的机型（如 68 键分裂空格）
 * 需要单独做一套布局，不能硬套 66 的 14/14/13/14/11。
 */
export function isSplitSpaceProfile(profile) {
  const counts = getMatrixRowCounts(profile);
  if (counts && counts.length === 5) {
    const head = counts.slice(0, 4).join(',');
    // 空格行必须是 11 键（3 空格 + 8 键），合计正好 66；只校验 >9 会把 65 键机型误判成 66
    if (head === '14,14,13,14' && counts[4] === 11) return true;
  }
  const kc = Number(
    profile?.totalKeyCount || profile?.totalKeys || profile?.keyCount ||
    profile?.matrixLayout?.totalKeys || 0
  );
  return kc === 66;
}

export function resolveLayoutForProfile(profile) {
  if (!profile) return LAYOUT_68;
  const lKey = (profile.layout || profile.layoutCategory || profile.layoutVariant || '').toLowerCase().replace(/keys$/, '');
  const mName = (profile.model || profile.name || '').toUpperCase();
  const keyCount = Number(
    profile.totalKeyCount ||
    profile.totalKeys ||
    profile.keyCount ||
    profile.matrixLayout?.totalKeys ||
    (Array.isArray(profile.matrixLayout?.physicalKeys) ? profile.matrixLayout.physicalKeys.length : 0) ||
    profile._hardwareDetails?.totalKeys ||
    0
  );

  // 1. 优先按 61 键/60 键核心强特征精确识别 (解决各类 61 键适配文件或硬件上报失效被回落至 68 键的致命 Bug)
  if (
    keyCount === 61 ||
    keyCount === 60 ||
    lKey === '60' ||
    lKey === '61' ||
    mName.includes('AE61') ||
    mName.includes('CHASE 61') ||
    mName.includes('61 PRO') ||
    mName.includes('61KEY') ||
    mName.includes('MK60') ||
    mName.includes('XS60') ||
    mName.includes('NEXUS 61') ||
    /\b61\b/.test(mName) ||
    /\b60\b/.test(mName)
  ) {
    return LAYOUT_60;
  }

  // 2. 按精准总键数硬件真实数值判定
  // * 66 键（分裂空格机型，如 Su66 Max）：必须在 64/68 判定之前拦下，
  //   否则 66 键会穿透所有分支落到兜底 LAYOUT_68，导致视觉 68 键 vs 硬件 66 键整体错位。
  if (keyCount === 66 || lKey === '66' || mName.includes('SU66') || isSplitSpaceProfile(profile)) return LAYOUT_66;
  if (keyCount === 63 || keyCount === 64) return LAYOUT_64;
  if (keyCount === 67) return LAYOUT_65_BLOCKER;
  if (keyCount === 68 || (keyCount >= 69 && keyCount <= 71)) return LAYOUT_68;
  if (keyCount === 81 || keyCount === 82) return LAYOUT_75;
  if (keyCount === 83 || keyCount === 84) {
    const rowCounts = getMatrixRowCounts(profile);
    if (
      (Array.isArray(rowCounts) && rowCounts.join(',') === '16,15,15,14,14,10') ||
      lKey === '75_84' ||
      lKey === '75_compact' ||
      mName.includes('EXXGAMMA') ||
      mName.includes('GAMMA75') ||
      (mName.includes('75') && !mName.includes('TIANZI'))
    ) {
      return LAYOUT_75_84;
    }
    return LAYOUT_80_TIANZI;
  }
  if (keyCount >= 87 && keyCount <= 89) return LAYOUT_87;
  if (keyCount >= 95 && keyCount <= 100) return LAYOUT_98;
  if (keyCount >= 104) return LAYOUT_104;

  // 3. 按型号名和 layout 关键词精确判定
  if (lKey.includes('104') || mName.includes('104') || mName.includes('108')) return LAYOUT_104;
  if (lKey.includes('98') || mName.includes('98') || mName.includes('980') || mName.includes('100')) return LAYOUT_98;
  if (mName.includes('TIANZI') || mName.includes('HALO80') || mName.includes('CYCLE80') || mName.includes('SPACE80') || mName.includes('RAINY80') || lKey.includes('80') || mName.includes('80') || mName.includes('HE72') || mName.includes('F13')) return LAYOUT_80_TIANZI;
  if (lKey.includes('87') || mName.includes('87') || mName.includes('TKL')) return LAYOUT_87;
  if (lKey.includes('75') || lKey.includes('81') || mName.includes('75') || mName.includes('81') || mName.includes('MARS75') || mName.includes('AG75') || mName.includes('SU75') || mName.includes('NEON75') || mName.includes('FLASH KEYBOARD')) return LAYOUT_75;
  if (lKey.includes('65') || mName.includes('65') || mName.includes('NEO65') || mName.includes('ZOOM65') || mName.includes('QK65')) return LAYOUT_65_BLOCKER;
  if (lKey.includes('68') || mName.includes('68') || mName.includes('ES68') || mName.includes('SE68')) return LAYOUT_68;
  if (lKey.includes('64') || mName.includes('64') || mName.includes('DV63') || mName.includes('AE64') || mName.includes('SU64') || mName.includes('SF60')) return LAYOUT_64;

  // 4. 兜底保护
  if (keyCount > 0 && keyCount <= 61) return LAYOUT_60;
  if (keyCount > 0 && keyCount <= 65) return LAYOUT_64;
  if (keyCount >= 75 && keyCount <= 82) return LAYOUT_75;
  if (keyCount >= 83 && keyCount <= 86) return LAYOUT_80_TIANZI;

  return LAYOUT_68;
}

/**
 * 判定历史本地缓存的配列覆写是否与当前真机矩阵冲突且标准入库配列刚好 100% 匹配真机。
 * 当结果为 true 时，应自动自愈清除过期覆写（例如 Su66 Max 被旧缓存错锁为 '68'）。
 */
export function shouldAutoHealStaleLayoutOverride(savedOverrideKey, deviceProfile, hwKeyCount) {
  if (!savedOverrideKey) return false;
  const hwCount = Number(hwKeyCount) || 0;
  if (hwCount <= 0) return false;
  const overrideCount = getKeyCountForLayout(getLayoutByKey(savedOverrideKey));
  const standardCount = getKeyCountForLayout(resolveLayoutForProfile(deviceProfile));
  return overrideCount !== hwCount && standardCount === hwCount;
}
