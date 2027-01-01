/**
 * GIF 实时灯效物理配列几何解析、空间采样与逐帧绘制纯函数库
 *
 * 零外部业务依赖，确保 feat-gif-lighting 可作为独立 .afext 扩展包通过 6 项安全门禁。
 * 兼容三种宿主配列形态：
 *   1. VIA / QMK 对象: { keys: [{ row, col, x, y, w, h, label? }], width, height, label?, source? }
 *   2. 星闪 / 迈从二维行数组: Array<Array<{ id?, label?, width?/w?, height?/h?, x?, y?, gapBefore?, row?, col?, keyIndex?/index? }>>
 *   3. 扁平按键数组: Array<{ x, y, w/width, h/height, label?, row?, col?, ledIndex?/keyIndex?/index? }>
 */

const ANSI_60_SPEC = Object.freeze([
  [['Esc', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Bksp', 2]],
  [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5]],
  [['Caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['Enter', 2.25]],
  [['LShift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['RShift', 2.75]],
  [['LCtrl', 1.25], ['Win', 1.25], ['LAlt', 1.25], ['Space', 6.25], ['RAlt', 1.25], ['Win', 1.25], ['Menu', 1.25], ['RCtrl', 1.25]],
]);

const ANSI_65_SPEC = Object.freeze([
  [['Esc', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Bksp', 2], ['Home', 1]],
  [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5], ['PgUp', 1]],
  [['Caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['Enter', 2.25], ['PgDn', 1]],
  [['LShift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['RShift', 1.75], ['Up', 1], ['End', 1]],
  [['LCtrl', 1.25], ['Win', 1.25], ['LAlt', 1.25], ['Space', 6.25], ['RAlt', 1], ['Fn', 1], ['RCtrl', 1], ['Left', 1], ['Down', 1], ['Right', 1]],
]);

const ANSI_75_SPEC = Object.freeze([
  [['Esc', 1], ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], ['Prt', 1], ['Pause', 1], ['Del', 1]],
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Bksp', 2], ['Home', 1]],
  [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5], ['PgUp', 1]],
  [['Caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['Enter', 2.25], ['PgDn', 1]],
  [['LShift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['RShift', 1.75], ['Up', 1], ['End', 1]],
  [['LCtrl', 1.25], ['Win', 1.25], ['LAlt', 1.25], ['Space', 6.25], ['RAlt', 1], ['Fn', 1], ['RCtrl', 1], ['Left', 1], ['Down', 1], ['Right', 1]],
]);

const TKL_80_SPEC = Object.freeze([
  [['Esc', 1], ['F1', 1, 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1, 0.5], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1, 0.5], ['F10', 1], ['F11', 1], ['F12', 1], ['Prt', 1, 0.25], ['Scr', 1], ['Pau', 1]],
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Bksp', 2], ['Ins', 1, 0.25], ['Hom', 1], ['PgU', 1]],
  [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5], ['Del', 1, 0.25], ['End', 1], ['PgD', 1]],
  [['Caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['Enter', 2.25]],
  [['LShift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['RShift', 2.75], ['Up', 1, 1.25]],
  [['LCtrl', 1.25], ['Win', 1.25], ['LAlt', 1.25], ['Space', 6.25], ['RAlt', 1.25], ['Win', 1.25], ['Fn', 1.25], ['RCtrl', 1.25], ['Left', 1, 0.25], ['Down', 1], ['Right', 1]],
]);

const FULL_100_SPEC = Object.freeze([
  [['Esc', 1], ['F1', 1, 1], ['F2', 1], ['F3', 1], ['F4', 1], ['F5', 1, 0.5], ['F6', 1], ['F7', 1], ['F8', 1], ['F9', 1, 0.5], ['F10', 1], ['F11', 1], ['F12', 1], ['Prt', 1, 0.25], ['Scr', 1], ['Pau', 1]],
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Bksp', 2], ['Ins', 1, 0.25], ['Hom', 1], ['PgU', 1], ['Num', 1, 0.25], ['/', 1], ['*', 1], ['-', 1]],
  [['Tab', 1.5], ['Q', 1], ['W', 1], ['E', 1], ['R', 1], ['T', 1], ['Y', 1], ['U', 1], ['I', 1], ['O', 1], ['P', 1], ['[', 1], [']', 1], ['\\', 1.5], ['Del', 1, 0.25], ['End', 1], ['PgD', 1], ['7', 1, 0.25], ['8', 1], ['9', 1], ['+', 1, 0, 2]],
  [['Caps', 1.75], ['A', 1], ['S', 1], ['D', 1], ['F', 1], ['G', 1], ['H', 1], ['J', 1], ['K', 1], ['L', 1], [';', 1], ["'", 1], ['Enter', 2.25], ['4', 1, 3.5], ['5', 1], ['6', 1]],
  [['LShift', 2.25], ['Z', 1], ['X', 1], ['C', 1], ['V', 1], ['B', 1], ['N', 1], ['M', 1], [',', 1], ['.', 1], ['/', 1], ['RShift', 2.75], ['Up', 1, 1.25], ['1', 1, 1.25], ['2', 1], ['3', 1], ['Ent', 1, 0, 2]],
  [['LCtrl', 1.25], ['Win', 1.25], ['LAlt', 1.25], ['Space', 6.25], ['RAlt', 1.25], ['Win', 1.25], ['Fn', 1.25], ['RCtrl', 1.25], ['Left', 1, 0.25], ['Down', 1], ['Right', 1], ['0', 2, 0.25], ['.', 1]],
]);

function buildPresetFromSpec(specRows, id, label) {
  const keys = [];
  let maxX = 0;
  let maxY = 0;
  let idx = 0;
  for (let r = 0; r < specRows.length; r += 1) {
    let x = 0;
    const row = specRows[r];
    for (let c = 0; c < row.length; c += 1) {
      const entry = row[c];
      const text = entry[0];
      const w = Number(entry[1]) || 1;
      const gapX = Number(entry[2]) || 0;
      const h = Number(entry[3]) || 1;
      x += gapX;
      keys.push({
        index: idx,
        ledIndex: idx,
        id: `${id}_${r}_${c}_${text}`,
        label: text,
        row: r,
        col: c,
        x: Number(x.toFixed(3)),
        y: r,
        w,
        h,
      });
      idx += 1;
      x += w;
      if (x > maxX) maxX = x;
      if (r + h > maxY) maxY = r + h;
    }
  }
  return {
    formFactor: id,
    label,
    source: 'preset',
    width: Math.max(1, Number(maxX.toFixed(3))),
    height: Math.max(1, Number(maxY.toFixed(3))),
    keys,
  };
}

export const GIF_LAYOUT_PRESETS = Object.freeze([
  Object.freeze({ id: 'auto', label: '自动检测', shortLabel: '自动', spec: null }),
  Object.freeze({ id: 'ansi60', label: '60% ANSI (61键)', shortLabel: '60%', spec: ANSI_60_SPEC }),
  Object.freeze({ id: 'ansi65', label: '65% ANSI (68键)', shortLabel: '65%', spec: ANSI_65_SPEC }),
  Object.freeze({ id: 'ansi75', label: '75% ANSI (84键)', shortLabel: '75%', spec: ANSI_75_SPEC }),
  Object.freeze({ id: 'tkl80', label: '80% TKL (87键)', shortLabel: '80%', spec: TKL_80_SPEC }),
  Object.freeze({ id: 'full100', label: '100% 全尺寸 (104键)', shortLabel: '100%', spec: FULL_100_SPEC }),
]);

export function getPresetPhysicalLayout(presetId) {
  const found = GIF_LAYOUT_PRESETS.find((item) => item.id === presetId && item.spec);
  if (!found) return null;
  return buildPresetFromSpec(found.spec, found.id, found.label);
}

export function inferPresetIdFromKeyCount(keyCount) {
  const count = Math.max(1, Math.trunc(Number(keyCount) || 68));
  if (count <= 63) return 'ansi60';
  if (count <= 71) return 'ansi65';
  if (count <= 85) return 'ansi75';
  if (count <= 92) return 'tkl80';
  return 'full100';
}

function lookupMatrixLabel(matrixData, row, col, fallback) {
  if (!Array.isArray(matrixData)) return fallback;
  // VIA 二维矩阵: matrixData[row][col].label
  if (Array.isArray(matrixData[row]) && matrixData[row][col]) {
    const cell = matrixData[row][col];
    if (typeof cell.label === 'string' && cell.label.trim()) return cell.label.trim();
  }
  return fallback;
}

function normalizeRawKeyObjects(rawKeys, sourceLabel, formFactor, sourceType, matrixData) {
  const keys = [];
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < rawKeys.length; i += 1) {
    const k = rawKeys[i];
    if (!k || k.isSpacer || k.gap) continue;
    const x = Number.isFinite(Number(k.x)) ? Number(k.x) : 0;
    const y = Number.isFinite(Number(k.y)) ? Number(k.y) : 0;
    const w = Number.isFinite(Number(k.w ?? k.width)) && Number(k.w ?? k.width) > 0 ? Number(k.w ?? k.width) : 1;
    const h = Number.isFinite(Number(k.h ?? k.height)) && Number(k.h ?? k.height) > 0 ? Number(k.h ?? k.height) : 1;
    const row = Number.isInteger(k.row) ? k.row : Math.round(y);
    const col = Number.isInteger(k.col) ? k.col : i;
    const rawLabel =
      (typeof k.label === 'string' && k.label.trim()) ||
      (typeof k.name === 'string' && k.name.trim()) ||
      '';
    const label = rawLabel || lookupMatrixLabel(matrixData, row, col, '');
    const keyIdx = Number.isInteger(k.ledIndex)
      ? k.ledIndex
      : Number.isInteger(k.keyIndex)
        ? k.keyIndex
        : Number.isInteger(k.index)
          ? k.index
          : i;

    keys.push({
      index: keys.length,
      ledIndex: keyIdx,
      id: k.id || k.keyId || `k_${row}_${col}_${keys.length}`,
      label,
      row,
      col,
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3)),
      w: Number(w.toFixed(3)),
      h: Number(h.toFixed(3)),
    });

    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
  }

  if (keys.length === 0) return null;

  return {
    keys,
    width: Math.max(1, Number(maxX.toFixed(3))),
    height: Math.max(1, Number(maxY.toFixed(3))),
    formFactor: formFactor || 'host',
    label: sourceLabel || `已检测配列 (${keys.length}键)`,
    source: sourceType || 'host-detected',
  };
}

/**
 * 将包含多灯珠空格的物理配列按真实 LED 灯珠拆分展开（如 GT 75 / 星闪 空格 5 颗灯珠 S1..S5）
 * - 非空格键保存 origFlatIndex，确保 split-space 机型打包回硬件帧时 100% 精准无偏移
 */
export function expandLayoutSpaceLeds(layout, { spaceLedIndices = [], spaceLedCount = 0 } = {}) {
  if (!layout || !Array.isArray(layout.keys) || layout.keys.length === 0) return layout;
  const providedIndices = Array.isArray(spaceLedIndices)
    ? spaceLedIndices.filter((n) => Number.isInteger(n))
    : [];
  const count = Math.max(providedIndices.length, Math.trunc(Number(spaceLedCount) || 0));
  const origKeys = layout.keys;

  if (count < 2) {
    return {
      ...layout,
      primaryKeyCount: origKeys.length,
      ledCount: origKeys.length,
      spaceKeyFlatIndex: -1,
      spaceSubLedFlatIndices: [],
      spaceLedIndices: [],
      spaceLedCount: 0,
    };
  }

  // 先识别分裂空格（Space_1..3），再回退到整空格（Space / isSpace / 宽键 >= 4.5U）
  const splitIdx = [];
  for (let i = 0; i < origKeys.length; i += 1) {
    const k = origKeys[i];
    if (k && /^space_[1-9]$/i.test(String(k.id || ''))) {
      splitIdx.push(i);
    }
  }

  let spaceIndices = splitIdx;
  if (spaceIndices.length === 0) {
    const singleIdx = origKeys.findIndex(
      (k) =>
        k &&
        (k.isSpace === true ||
          /^space$/i.test(String(k.id || '')) ||
          /^space$/i.test(String(k.label || '')) ||
          Number(k.w) >= 4.5)
    );
    if (singleIdx >= 0) spaceIndices = [singleIdx];
  }

  if (spaceIndices.length === 0) {
    return {
      ...layout,
      primaryKeyCount: origKeys.length,
      ledCount: origKeys.length,
      spaceKeyFlatIndex: -1,
      spaceSubLedFlatIndices: [],
      spaceLedIndices: [],
      spaceLedCount: 0,
    };
  }

  const anchorOrigIdx = spaceIndices[0];
  const anchorKey = origKeys[anchorOrigIdx];
  const spanStart = Math.min(...spaceIndices.map((idx) => Number(origKeys[idx].x) || 0));
  const spanEnd = Math.max(
    ...spaceIndices.map((idx) => (Number(origKeys[idx].x) || 0) + (Number(origKeys[idx].w) || 1))
  );
  const segW = Math.max(0.25, (spanEnd - spanStart) / count);
  const spaceSet = new Set(spaceIndices);

  const expandedKeys = [];
  const spaceSubLedFlatIndices = [];

  for (let i = 0; i < origKeys.length; i += 1) {
    const k = origKeys[i];
    if (i === anchorOrigIdx) {
      for (let s = 0; s < count; s += 1) {
        const flatIdx = expandedKeys.length;
        spaceSubLedFlatIndices.push(flatIdx);
        expandedKeys.push({
          ...k,
          index: flatIdx,
          origFlatIndex: anchorOrigIdx,
          ledIndex: Number.isInteger(providedIndices[s])
            ? providedIndices[s]
            : (k.ledIndex ?? k.index ?? i),
          id: `${k.id || 'Space'}_led_${s + 1}`,
          label: `S${s + 1}`,
          x: Number((spanStart + s * segW).toFixed(3)),
          y: Number(anchorKey.y) || 0,
          w: Number(segW.toFixed(3)),
          h: Number(anchorKey.h) || 1,
          isSpace: true,
          isSpaceSubLed: true,
          spaceSubLedPos: s,
          spaceSubLedCount: count,
          parentKeyFlatIndex: anchorOrigIdx,
        });
      }
      continue;
    }
    if (spaceSet.has(i)) continue;
    expandedKeys.push({
      ...k,
      index: expandedKeys.length,
      origFlatIndex: i,
    });
  }

  return {
    ...layout,
    keys: expandedKeys,
    primaryKeyCount: origKeys.length,
    ledCount: expandedKeys.length,
    spaceKeyFlatIndex: anchorOrigIdx,
    spaceSubLedFlatIndices,
    spaceLedIndices: providedIndices,
    spaceLedCount: count,
    label: `${layout.label} · 空格${count}灯珠`,
  };
}

/**
 * 将按真实灯珠（含空格多灯珠展开）编辑的帧数据打包回硬件 cap:rgb.live-frame@1 载荷：
 * - 主键区 Uint8Array 长度保持 hardwareKeyCount * 3（兼容旧驱动）
 * - 额外挂载 .subLedFrame (length = spaceLedCount * 3) 与 .spaceLedIndices
 */
export function packLayoutFrameForHardware(layoutRgb, layoutMeta, hardwareKeyCount) {
  const safeHwCount = Math.max(1, Math.trunc(Number(hardwareKeyCount || layoutMeta?.primaryKeyCount) || 1));
  if (!(layoutRgb instanceof Uint8Array)) {
    return new Uint8Array(safeHwCount * 3);
  }
  const subIndices = layoutMeta?.spaceSubLedFlatIndices;
  const spaceKeyFlatIndex = layoutMeta?.spaceKeyFlatIndex;
  const primaryKeyCount = Math.trunc(Number(layoutMeta?.primaryKeyCount) || 0);

  if (
    !Array.isArray(subIndices) ||
    subIndices.length < 2 ||
    !Number.isInteger(spaceKeyFlatIndex) ||
    spaceKeyFlatIndex < 0
  ) {
    return resizeRgbFrame(layoutRgb, safeHwCount);
  }

  const mainFrame = new Uint8Array(safeHwCount * 3);
  const subLedFrame = new Uint8Array(subIndices.length * 3);
  const subSet = new Set(subIndices);
  const totalLayoutLeds = Math.floor(layoutRgb.length / 3);

  // 1. 提取空格全部独立子灯珠 RGB
  let summaryR = 0;
  let summaryG = 0;
  let summaryB = 0;
  const centerPos = Math.floor(subIndices.length / 2);
  let hasLitSummary = false;
  for (let s = 0; s < subIndices.length; s += 1) {
    const srcFlat = subIndices[s];
    if (srcFlat >= 0 && srcFlat < totalLayoutLeds) {
      const srcOff = srcFlat * 3;
      const r = layoutRgb[srcOff];
      const g = layoutRgb[srcOff + 1];
      const b = layoutRgb[srcOff + 2];
      subLedFrame[s * 3] = r;
      subLedFrame[s * 3 + 1] = g;
      subLedFrame[s * 3 + 2] = b;
      if (s === centerPos && (r > 0 || g > 0 || b > 0)) {
        summaryR = r;
        summaryG = g;
        summaryB = b;
        hasLitSummary = true;
      } else if (!hasLitSummary && (r > 0 || g > 0 || b > 0)) {
        summaryR = r;
        summaryG = g;
        summaryB = b;
        hasLitSummary = true;
      }
    }
  }

  // 2. 将非空格键精准回填至硬件原始索引（兼容分裂空格多键折叠为 5 颗灯珠）
  const origIndices = Array.isArray(layoutMeta?.nonSpaceOrigIndices)
    ? layoutMeta.nonSpaceOrigIndices
    : null;
  let nonSpaceCursor = 0;
  let hwCursor = 0;
  const maxOrig = primaryKeyCount > 0 ? primaryKeyCount : safeHwCount;
  for (let layoutIdx = 0; layoutIdx < totalLayoutLeds; layoutIdx += 1) {
    if (subSet.has(layoutIdx)) {
      if (layoutIdx === subIndices[0] && spaceKeyFlatIndex < safeHwCount) {
        const spOff = spaceKeyFlatIndex * 3;
        mainFrame[spOff] = summaryR;
        mainFrame[spOff + 1] = summaryG;
        mainFrame[spOff + 2] = summaryB;
      }
      continue;
    }
    let dstIdx;
    if (origIndices && nonSpaceCursor < origIndices.length) {
      dstIdx = origIndices[nonSpaceCursor];
      nonSpaceCursor += 1;
    } else {
      while (hwCursor === spaceKeyFlatIndex) hwCursor += 1;
      dstIdx = hwCursor;
      hwCursor += 1;
    }
    if (dstIdx >= 0 && dstIdx < safeHwCount && dstIdx < maxOrig) {
      const srcOff = layoutIdx * 3;
      const dstOff = dstIdx * 3;
      mainFrame[dstOff] = layoutRgb[srcOff];
      mainFrame[dstOff + 1] = layoutRgb[srcOff + 1];
      mainFrame[dstOff + 2] = layoutRgb[srcOff + 2];
    }
  }

  mainFrame.subLedFrame = subLedFrame;
  if (Array.isArray(layoutMeta?.spaceLedIndices) && layoutMeta.spaceLedIndices.length > 0) {
    mainFrame.spaceLedIndices = [...layoutMeta.spaceLedIndices];
  }
  return mainFrame;
}

/**
 * 统一归一化宿主物理配列（或回退到预设/自动推断配列）。
 *
 * @param {object | Array | null | undefined} rawLayout 宿主传入的物理配列
 * @param {object} [options]
 * @param {number} [options.keyCount=68] 键数回退提示
 * @param {string} [options.overrideId='auto'] 手动选择的预设覆盖 ('auto' | 'ansi60' | ...)
 * @param {Array} [options.matrixData] 可选 VIA 矩阵，用于补全键帽字符
 * @param {Array<number>} [options.spaceLedIndices] 空格多灯珠真实 LED 索引表
 * @param {number} [options.spaceLedCount=0] 空格多灯珠数量（无索引表时可用）
 * @returns {{ keys: Array, width: number, height: number, formFactor: string, label: string, source: string }}
 */
export function normalizePhysicalLayout(
  rawLayout,
  { keyCount = 68, overrideId = 'auto', matrixData = null, spaceLedIndices = [], spaceLedCount = 0 } = {}
) {
  const maybeExpand = (resolved) => {
    if (
      (Array.isArray(spaceLedIndices) && spaceLedIndices.length >= 2) ||
      Number(spaceLedCount) >= 2
    ) {
      return expandLayoutSpaceLeds(resolved, { spaceLedIndices, spaceLedCount });
    }
    return resolved;
  };

  if (overrideId && overrideId !== 'auto') {
    const manualPreset = getPresetPhysicalLayout(overrideId);
    if (manualPreset) {
      return maybeExpand({ ...manualPreset, source: 'manual-override' });
    }
  }

  // 1) VIA/QMK 或预归一化对象: { keys: [{ x, y, w, h, ... }], width, height }
  if (rawLayout && typeof rawLayout === 'object' && !Array.isArray(rawLayout) && Array.isArray(rawLayout.keys)) {
    const normalized = normalizeRawKeyObjects(
      rawLayout.keys,
      rawLayout.label || `已检测配列 (${rawLayout.keys.length}键)`,
      rawLayout.formFactor || 'host',
      rawLayout.source || 'host-detected',
      matrixData
    );
    if (normalized) {
      if (Number(rawLayout.width) > normalized.width) {
        normalized.width = Number(rawLayout.width);
      }
      if (Number(rawLayout.height) > normalized.height) {
        normalized.height = Number(rawLayout.height);
      }
      return maybeExpand(normalized);
    }
  }

  // 2) 星闪 / 迈从 二维行数组: Array<Array<KeyObj>>
  if (Array.isArray(rawLayout) && rawLayout.length > 0 && Array.isArray(rawLayout[0])) {
    const flat = [];
    for (let rIdx = 0; rIdx < rawLayout.length; rIdx += 1) {
      const row = rawLayout[rIdx];
      if (!Array.isArray(row)) continue;
      let cursorX = 0;
      for (let cIdx = 0; cIdx < row.length; cIdx += 1) {
        const k = row[cIdx];
        if (!k || k.isSpacer || k.gap) continue;
        const w = Number.isFinite(Number(k.w ?? k.width)) && Number(k.w ?? k.width) > 0 ? Number(k.w ?? k.width) : 1;
        const h = Number.isFinite(Number(k.h ?? k.height)) && Number(k.h ?? k.height) > 0 ? Number(k.h ?? k.height) : 1;
        const x = Number.isFinite(Number(k.x))
          ? Number(k.x)
          : cursorX + (Number(k.gapBefore ?? k.marginLeft ?? 0) || 0);
        const y = Number.isFinite(Number(k.y)) ? Number(k.y) : rIdx;
        cursorX = x + w;
        flat.push({
          ...k,
          x,
          y,
          w,
          h,
          row: Number.isInteger(k.row) ? k.row : rIdx,
          col: Number.isInteger(k.col) ? k.col : cIdx,
        });
      }
    }
    const normalized = normalizeRawKeyObjects(
      flat,
      `已检测物理配列 (${flat.length}键)`,
      inferPresetIdFromKeyCount(flat.length),
      'host-detected',
      matrixData
    );
    if (normalized) return maybeExpand(normalized);
  }

  // 3) 扁平按键数组
  if (Array.isArray(rawLayout) && rawLayout.length > 0 && typeof rawLayout[0] === 'object') {
    const normalized = normalizeRawKeyObjects(
      rawLayout,
      `已检测物理配列 (${rawLayout.length}键)`,
      inferPresetIdFromKeyCount(rawLayout.length),
      'host-detected',
      matrixData
    );
    if (normalized) return maybeExpand(normalized);
  }

  // 4) 回退：依据键数自动匹配标准 ANSI 物理配列
  const guessedId = inferPresetIdFromKeyCount(keyCount);
  const guessed = getPresetPhysicalLayout(guessedId) || getPresetPhysicalLayout('ansi65');
  return maybeExpand({
    ...guessed,
    source: 'auto-inferred',
    label: `自动识别: ${guessed.label}`,
  });
}

// --- 颜色与帧编辑纯函数 ---

function clampByte(value) {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

function clampUnit(value) {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function rgbToHex(r, g, b) {
  return `#${[r, g, b]
    .map((v) => clampByte(Number(v)).toString(16).padStart(2, '0'))
    .join('')}`.toUpperCase();
}

export function hexToRgb(hex) {
  if (typeof hex !== 'string') return [0, 0, 0];
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16) || 0,
      parseInt(cleaned[1] + cleaned[1], 16) || 0,
      parseInt(cleaned[2] + cleaned[2], 16) || 0,
    ];
  }
  if (cleaned.length !== 6) return [0, 0, 0];
  return [
    parseInt(cleaned.slice(0, 2), 16) || 0,
    parseInt(cleaned.slice(2, 4), 16) || 0,
    parseInt(cleaned.slice(4, 6), 16) || 0,
  ];
}

function hsvToRgbLocal(h, s, v) {
  const hue = ((h % 360) + 360) % 360;
  const sat = clampUnit(s);
  const val = clampUnit(v);
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  return [
    clampByte((r + m) * 255),
    clampByte((g + m) * 255),
    clampByte((b + m) * 255),
  ];
}

/**
 * 基于真实物理配列坐标 (x, y, w, h) 采样 RGBA 图像缓冲，确保空格、Enter、方向键等宽键严格对齐。
 */
export function sampleRgbaToLayoutRgb(
  rgbaPixels,
  width,
  height,
  layout,
  brightness = 100
) {
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];
  const safeKeyCount = keys.length;
  const output = new Uint8Array(safeKeyCount * 3);
  const safeW = Math.trunc(Number(width) || 0);
  const safeH = Math.trunc(Number(height) || 0);

  if (
    safeKeyCount === 0 ||
    safeW <= 0 ||
    safeH <= 0 ||
    !rgbaPixels ||
    typeof rgbaPixels.length !== 'number' ||
    rgbaPixels.length < 4
  ) {
    return output;
  }

  const brightnessNum = Number.isFinite(Number(brightness)) ? Number(brightness) : 100;
  const gain = Math.max(0, Math.min(100, brightnessNum)) / 100;
  if (gain <= 0) return output;

  const totalW = Math.max(1, Number(layout.width) || 1);
  const totalH = Math.max(1, Number(layout.height) || 1);
  const pixelTotal = Math.floor(rgbaPixels.length / 4);

  for (let i = 0; i < safeKeyCount; i += 1) {
    const k = keys[i];
    const x0 = Math.max(0, Math.min(safeW - 1, Math.floor((k.x / totalW) * safeW)));
    const x1 = Math.max(x0 + 1, Math.min(safeW, Math.ceil(((k.x + k.w) / totalW) * safeW)));
    const y0 = Math.max(0, Math.min(safeH - 1, Math.floor((k.y / totalH) * safeH)));
    const y1 = Math.max(y0 + 1, Math.min(safeH, Math.ceil(((k.y + k.h) / totalH) * safeH)));

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let samples = 0;

    const stepX = Math.max(1, Math.floor((x1 - x0) / 8));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 6));

    for (let y = y0; y < y1; y += stepY) {
      for (let x = x0; x < x1; x += stepX) {
        const pxIndex = y * safeW + x;
        if (pxIndex >= pixelTotal) continue;
        const p = pxIndex * 4;
        const alpha = (Number(rgbaPixels[p + 3]) || 0) / 255;
        sumR += (Number(rgbaPixels[p]) || 0) * alpha;
        sumG += (Number(rgbaPixels[p + 1]) || 0) * alpha;
        sumB += (Number(rgbaPixels[p + 2]) || 0) * alpha;
        samples += 1;
      }
    }

    const offset = i * 3;
    if (samples > 0) {
      output[offset] = clampByte((sumR / samples) * gain);
      output[offset + 1] = clampByte((sumG / samples) * gain);
      output[offset + 2] = clampByte((sumB / samples) * gain);
    }
  }

  return output;
}

const HEARTBEAT_ECG_ORDER_IDS = Object.freeze({
  capslock: 0,
  keya: 1,
  keyz: 2,
  altleft: 3,
  keyx: 4,
  keyd: 5,
  keyr: 6,
  digit5: 7,
  keyt: 8,
  keyg: 9,
  keyh: 10,
  enter: 11,
});

const HEARTBEAT_ECG_LABEL_ALIASES = Object.freeze({
  caps: 'capslock',
  capslock: 'capslock',
  a: 'keya',
  z: 'keyz',
  alt: 'altleft',
  lalt: 'altleft',
  x: 'keyx',
  d: 'keyd',
  r: 'keyr',
  '5': 'digit5',
  t: 'keyt',
  g: 'keyg',
  h: 'keyh',
  enter: 'enter',
  return: 'enter',
  '8': 'digit8',
  '9': 'digit9',
  '-': 'minus',
  '=': 'equal',
  u: 'keyu',
  i: 'keyi',
  o: 'keyo',
  p: 'keyp',
  '[': 'bracketleft',
  ']': 'bracketright',
  j: 'keyj',
  k: 'keyk',
  l: 'keyl',
  ';': 'semicolon',
  "'": 'quote',
  m: 'keym',
  ',': 'comma',
  '.': 'period',
  '/': 'slash',
  '5%': 'digit5',
  '8*': 'digit8',
  '9(': 'digit9',
  '-_': 'minus',
  '=+': 'equal',
  '[{': 'bracketleft',
  ']}': 'bracketright',
  ';:': 'semicolon',
  '\'"': 'quote',
  ',<': 'comma',
  '.>': 'period',
  '/?': 'slash',
});

const HEARTBEAT_HEART_INNER = new Set(['keyi', 'keyo', 'keyp', 'keyj', 'keyk', 'keyl', 'comma', 'period']);
const HEARTBEAT_HEART_OUTER = new Set([
  'digit8',
  'digit9',
  'minus',
  'equal',
  'keyu',
  'bracketleft',
  'bracketright',
  'semicolon',
  'quote',
  'keym',
  'slash',
]);

function normalizeKeyTokenForEcg(keyObj) {
  if (!keyObj || keyObj.isSpaceSubLed) return '';
  const idLower = String(keyObj.id || '').trim().toLowerCase();
  if (idLower in HEARTBEAT_ECG_ORDER_IDS || HEARTBEAT_HEART_INNER.has(idLower) || HEARTBEAT_HEART_OUTER.has(idLower)) {
    return idLower;
  }
  const lblLower = String(keyObj.label || '').trim().toLowerCase();
  if (HEARTBEAT_ECG_LABEL_ALIASES[lblLower]) return HEARTBEAT_ECG_LABEL_ALIASES[lblLower];
  return idLower;
}

/**
 * 生成主字母数字区「心电图」默认动画帧：
 * - 左侧流动跳动的红色心电折线（Caps -> A -> Z -> Alt -> X -> D -> R -> 5 -> T -> G -> H -> Enter）
 * - 右侧随脉冲同步双拍呼吸律动的粉红爱心（8/9/-/+ -> U..[ ] -> J..' -> M../ -> 心尖）
 * - 严格限定在主字母数字区（截止至 Enter / 右 Shift，绝不点亮 F 区、导航列或小键盘）
 */
function generateHeartbeatEcgFramesForLayout(layout, safeFrameCount = 20) {
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];
  const totalW = Math.max(1, Number(layout?.width) || 15);
  const totalH = Math.max(1, Number(layout?.height) || 5);
  const frameCount = Math.max(1, Math.trunc(Number(safeFrameCount) || 20));

  const tokenByIdx = new Array(keys.length).fill('');
  const ecgIndices = new Map();
  const heartInnerIndices = [];
  const heartOuterIndices = [];
  let rightShiftEnd = 15;
  let commaCenterX = null;
  let periodCenterX = null;
  let bottomRowY = -Infinity;
  let enterCy = null;
  let enterRightEdge = null;
  let maxEcgOrder = 11;

  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    if (!k) continue;
    const tok = normalizeKeyTokenForEcg(k);
    tokenByIdx[i] = tok;
    const cx = (Number(k.x) || 0) + (Number(k.w) || 1) * 0.5;
    const cy = (Number(k.y) || 0) + (Number(k.h) || 1) * 0.5;
    const idLower = String(k.id || '').trim().toLowerCase();
    if (idLower === 'shiftright' || idLower === 'enter') {
      const edge = (Number(k.x) || 0) + (Number(k.w) || 1);
      if (edge > 12 && edge < 16.5) rightShiftEnd = Math.max(rightShiftEnd, edge);
    }
    if (cy > bottomRowY) bottomRowY = cy;
    if (tok === 'comma') commaCenterX = cx;
    if (tok === 'period') periodCenterX = cx;

    if (tok in HEARTBEAT_ECG_ORDER_IDS) {
      // 避免右侧 AltRight 或小键盘 NumpadEnter 被误判为主区路径键
      if (tok === 'altleft' && cx > 6) continue;
      if (tok === 'enter' && (cx > 16 || idLower === 'numpadenter')) continue;
      ecgIndices.set(i, HEARTBEAT_ECG_ORDER_IDS[tok]);
      if (tok === 'enter') {
        enterCy = cy;
        enterRightEdge = (Number(k.x) || 0) + (Number(k.w) || 1);
      }
    } else if (HEARTBEAT_HEART_INNER.has(tok) && cx < 16) {
      heartInnerIndices.push(i);
    } else if (HEARTBEAT_HEART_OUTER.has(tok) && cx < 16) {
      heartOuterIndices.push(i);
    }
  }

  // 若紧邻 Enter 右侧同一行存在导航键（如 75%/65% 配列的 PgDn），串联为心电图右侧贯通尾波
  if (enterCy !== null && enterRightEdge !== null) {
    const rightTailCandidates = [];
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (!k || ecgIndices.has(i) || k.isSpaceSubLed) continue;
      const idLower = String(k.id || '').trim().toLowerCase();
      if (idLower === 'numpad4' || idLower === 'numpad5' || idLower === 'numpad6') continue;
      const kx = Number(k.x) || 0;
      const cy = (Number(k.y) || 0) + (Number(k.h) || 1) * 0.5;
      if (Math.abs(cy - enterCy) <= 0.45 && kx >= enterRightEdge - 0.15 && kx <= enterRightEdge + 0.65) {
        rightTailCandidates.push({ idx: i, x: kx });
      }
    }
    rightTailCandidates.sort((a, b) => a.x - b.x);
    for (const tail of rightTailCandidates) {
      maxEcgOrder += 1;
      ecgIndices.set(tail.idx, maxEcgOrder);
    }
  }

  // 精准识别单颗心尖键：取底行中距离 Comma 与 Period 中心均值最近的一颗非空格键（避免同时点亮 Fn 与右 Ctrl）
  const heartTipIndices = [];
  if (commaCenterX !== null && periodCenterX !== null) {
    const targetTipX = (commaCenterX + periodCenterX) * 0.5;
    let bestTipIdx = -1;
    let bestTipDist = Infinity;
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (!k || k.isSpaceSubLed) continue;
      const tok = tokenByIdx[i];
      if (tok === 'space' || tok.startsWith('space_')) continue;
      const cx = (Number(k.x) || 0) + (Number(k.w) || 1) * 0.5;
      const cy = (Number(k.y) || 0) + (Number(k.h) || 1) * 0.5;
      if (Math.abs(cy - bottomRowY) <= 0.65 && cx <= rightShiftEnd) {
        const dist = Math.abs(cx - targetTipX);
        if (dist <= 0.9 && dist < bestTipDist) {
          bestTipDist = dist;
          bestTipIdx = i;
        }
      }
    }
    if (bestTipIdx >= 0) {
      heartTipIndices.push(bestTipIdx);
    }
  }

  const semanticHits = ecgIndices.size + heartInnerIndices.length + heartOuterIndices.length;
  const useSemantic = semanticHits >= 10;
  const pathLength = maxEcgOrder + 1;

  const frames = [];
  for (let f = 0; f < frameCount; f += 1) {
    const progress = f / frameCount;
    const phase = progress * Math.PI * 2;
    const span = pathLength + 4;
    // 红色心电脉冲从左向右循环扫过整条路径，保留明确熄灭留白窗口
    const head = progress * span;
    const lub = Math.exp(-Math.pow((progress - 0.52) / 0.09, 2));
    const dub = Math.exp(-Math.pow((progress - 0.68) / 0.07, 2)) * 0.65;
    const beat = Math.min(1, 0.25 + lub * 0.75 + dub * 0.55 + 0.06 * Math.sin(phase));

    const rgb = new Uint8Array(keys.length * 3);

    if (useSemantic) {
      for (const [keyIdx, order] of ecgIndices.entries()) {
        // 环绕距离 delta = head - order
        let delta = head - order;
        if (delta < -span / 2) delta += span;
        if (delta > span / 2) delta -= span;

        if (delta >= -0.8 && delta <= 2.4) {
          // 核心经过区：高饱和纯红
          const off = keyIdx * 3;
          rgb[off] = 255;
          rgb[off + 1] = 18;
          rgb[off + 2] = 32;
        } else if (delta > 2.4 && delta <= 4.4) {
          // 波尾柔和过渡：纯红 -> 明亮浅粉红（不发暗发褐）
          const t = (delta - 2.4) / 2.0;
          const off = keyIdx * 3;
          rgb[off] = 255;
          rgb[off + 1] = clampByte(70 + t * 116);
          rgb[off + 2] = clampByte(84 + t * 112);
        } else if (delta < -0.8 && delta >= -2.2) {
          // 波前柔和预亮：浅粉红 -> 纯红
          const t = (delta + 2.2) / 1.4;
          const off = keyIdx * 3;
          rgb[off] = 255;
          rgb[off + 1] = clampByte(178 - t * 118);
          rgb[off + 2] = clampByte(188 - t * 116);
        }
        // 未经过节点严格保持 RGB(0,0,0)（无颜色 / 预览洁白 / 神光混合透明）
      }

      // 粉红爱心保持通透明亮的亮粉红，随心电波抵达轻微呼吸律动
      const heartPulse = 0.88 + beat * 0.12;
      for (const keyIdx of heartOuterIndices) {
        const off = keyIdx * 3;
        rgb[off] = clampByte(255 * heartPulse);
        rgb[off + 1] = clampByte(56 + beat * 26);
        rgb[off + 2] = clampByte(156 + beat * 24);
      }

      for (const keyIdx of heartInnerIndices) {
        const off = keyIdx * 3;
        rgb[off] = 255;
        rgb[off + 1] = clampByte(78 + beat * 28);
        rgb[off + 2] = clampByte(172 + beat * 22);
      }

      for (const keyIdx of heartTipIndices) {
        const off = keyIdx * 3;
        rgb[off] = clampByte(255 * heartPulse);
        rgb[off + 1] = clampByte(52 + beat * 24);
        rgb[off + 2] = clampByte(152 + beat * 24);
      }
    } else {
      // 未标注键名的纯矩阵兜底：限定主字母数字等效宽度 [0, min(totalW, 15)]
      const mainW = Math.min(totalW, 15);
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        const cx = (Number(k.x) || 0) + (Number(k.w) || 1) * 0.5;
        const cy = (Number(k.y) || 0) + (Number(k.h) || 1) * 0.5;
        if (cx > mainW) continue;
        const nx = clampUnit(cx / mainW);
        const ny = clampUnit(cy / totalH);
        if (nx <= 0.52) {
          const waveY = 0.56 - Math.sin(nx * Math.PI * 3.8) * 0.28;
          if (Math.abs(ny - waveY) <= 0.14) {
            const dist = Math.abs(nx * 12 - (head % 12));
            if (dist < 1.8) {
              const off = i * 3;
              rgb[off] = 255;
              rgb[off + 1] = 18;
              rgb[off + 2] = 32;
            } else if (dist < 3.1) {
              const off = i * 3;
              rgb[off] = 255;
              rgb[off + 1] = 148;
              rgb[off + 2] = 160;
            }
          }
        } else if (nx <= 0.96 && ny >= 0.18 && ny <= 0.92) {
          const hx = (nx - 0.74) / 0.2;
          const hy = (ny - 0.54) / 0.34;
          if (hx * hx + hy * hy <= 1) {
            const off = i * 3;
            rgb[off] = 255;
            rgb[off + 1] = clampByte(66 + beat * 24);
            rgb[off + 2] = clampByte(162 + beat * 22);
          }
        }
      }
    }

    frames.push(rgb);
  }

  return frames;
}

/**
 * 基于真实物理配列坐标生成内置预设动画帧（默认「心电图」精准对齐主字母数字区）。
 */
export function generatePresetFramesForLayout(presetId, layout, frameCount = 20) {
  if (presetId === 'heartbeat-ecg') {
    return generateHeartbeatEcgFramesForLayout(layout, frameCount);
  }
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];
  const totalW = Math.max(1, Number(layout?.width) || 1);
  const totalH = Math.max(1, Number(layout?.height) || 1);
  const safeFrameCount = Math.max(1, Math.trunc(Number(frameCount) || 24));
  const frames = [];

  for (let f = 0; f < safeFrameCount; f += 1) {
    const phase = (f / safeFrameCount) * Math.PI * 2;
    const rgb = new Uint8Array(keys.length * 3);

    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      const nx = clampUnit((k.x + k.w * 0.5) / totalW);
      const ny = clampUnit((k.y + k.h * 0.5) / totalH);

      let r = 0;
      let g = 0;
      let b = 0;

      if (presetId === 'starflow-pulse') {
        const dx = (nx - 0.5) * 1.85;
        const dy = (ny - 0.5) * 1.15;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const pulse = 0.5 + 0.5 * Math.cos(dist * 6.5 - phase * 2);
        const shimmer = 0.5 + 0.5 * Math.sin(nx * 10 + ny * 6 + phase);
        [r, g, b] = hsvToRgbLocal(195 + pulse * 55 + shimmer * 18, 0.72 + pulse * 0.25, 0.24 + pulse * 0.62 + shimmer * 0.14);
      } else if (presetId === 'esports-spectrum') {
        const bandPhase = nx * Math.PI * 3.5;
        const barHeight =
          0.28 +
          0.34 * (0.5 + 0.5 * Math.sin(bandPhase + phase)) +
          0.34 * (0.5 + 0.5 * Math.cos(bandPhase * 1.7 - phase * 2));
        const yFromBottom = 1 - ny;
        const energy = clampUnit(1.12 - Math.max(0, yFromBottom - barHeight) * 2.6);
        const hue =
          yFromBottom > 0.68
            ? 345 - yFromBottom * 22 + Math.sin(phase) * 12
            : 192 + nx * 135 + Math.cos(phase) * 18;
        [r, g, b] = hsvToRgbLocal(hue, 0.86, 0.14 + energy * 0.86);
      } else {
        const wave = 0.5 + 0.5 * Math.sin(nx * Math.PI * 2.2 - phase + ny * 1.4);
        const secondary = 0.5 + 0.5 * Math.cos(nx * Math.PI * 1.4 + phase * 1.5 - ny * 2.0);
        [r, g, b] = hsvToRgbLocal(152 + wave * 112 + secondary * 28, 0.74 + secondary * 0.2, 0.32 + wave * 0.54 + secondary * 0.14);
      }

      const offset = i * 3;
      rgb[offset] = r;
      rgb[offset + 1] = g;
      rgb[offset + 2] = b;
    }
    frames.push(rgb);
  }
  return frames;
}

/**
 * 将按物理配列排布的帧数据重映射至硬件所需 keyCount 长度（保持安全对齐）
 */
export function resizeRgbFrame(frameRgb, targetKeyCount) {
  const safeCount = Math.max(0, Math.trunc(Number(targetKeyCount) || 0));
  if (!(frameRgb instanceof Uint8Array)) return new Uint8Array(safeCount * 3);
  if (frameRgb.length === safeCount * 3) return new Uint8Array(frameRgb);
  const out = new Uint8Array(safeCount * 3);
  const copyLen = Math.min(frameRgb.length, out.length);
  out.set(frameRgb.subarray(0, copyLen));
  return out;
}

export function createBlankFrame(keyCount, hexColor = '') {
  const safeCount = Math.max(1, Math.trunc(Number(keyCount) || 1));
  const frame = new Uint8Array(safeCount * 3);
  if (hexColor && typeof hexColor === 'string') {
    const [r, g, b] = hexToRgb(hexColor);
    for (let i = 0; i < safeCount; i += 1) {
      frame[i * 3] = r;
      frame[i * 3 + 1] = g;
      frame[i * 3 + 2] = b;
    }
  }
  return frame;
}

export function fillFrameColor(frameRgb, hexColor) {
  const count = Math.floor((frameRgb?.length || 0) / 3);
  return createBlankFrame(Math.max(1, count), hexColor);
}

export function paintKeyInFrame(frameRgb, keyIndex, hexColor) {
  if (!(frameRgb instanceof Uint8Array)) return new Uint8Array(0);
  const idx = Math.trunc(Number(keyIndex));
  const offset = idx * 3;
  if (idx < 0 || offset + 2 >= frameRgb.length) return frameRgb;
  const [r, g, b] = hexColor ? hexToRgb(hexColor) : [0, 0, 0];
  if (frameRgb[offset] === r && frameRgb[offset + 1] === g && frameRgb[offset + 2] === b) {
    return frameRgb;
  }
  const next = new Uint8Array(frameRgb);
  next[offset] = r;
  next[offset + 1] = g;
  next[offset + 2] = b;
  return next;
}

export function duplicateFrameAt(frames, index) {
  if (!Array.isArray(frames) || frames.length === 0) return { frames: [], nextIndex: 0 };
  const safeIdx = Math.max(0, Math.min(frames.length - 1, Math.trunc(index)));
  const clone = new Uint8Array(frames[safeIdx]);
  const next = [...frames.slice(0, safeIdx + 1), clone, ...frames.slice(safeIdx + 1)];
  return { frames: next, nextIndex: safeIdx + 1 };
}

export function deleteFrameAt(frames, index) {
  if (!Array.isArray(frames) || frames.length <= 1) {
    return { frames: frames || [], nextIndex: 0 };
  }
  const safeIdx = Math.max(0, Math.min(frames.length - 1, Math.trunc(index)));
  const next = [...frames.slice(0, safeIdx), ...frames.slice(safeIdx + 1)];
  return { frames: next, nextIndex: Math.min(safeIdx, next.length - 1) };
}

export function moveFrame(frames, fromIndex, toIndex) {
  if (!Array.isArray(frames) || frames.length <= 1) {
    return { frames: frames || [], nextIndex: 0 };
  }
  const from = Math.max(0, Math.min(frames.length - 1, Math.trunc(fromIndex)));
  const to = Math.max(0, Math.min(frames.length - 1, Math.trunc(toIndex)));
  if (from === to) return { frames, nextIndex: from };
  const next = [...frames];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return { frames: next, nextIndex: to };
}

function escapeXmlText(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 基于真实物理配列生成透明背景 SVG 键盘蒙版模板（供 PS / AE / Figma / 剪映等直接套图对齐）
 *
 * @param {object} layout 归一化后的物理配列对象
 * @param {object} [options]
 * @param {'mask' | 'wireframe'} [options.mode='mask'] 'mask' 为纯色键帽蒙版，'wireframe' 为带键名线框参考图
 * @param {boolean} [options.showLabels=true]
 * @param {number} [options.unitPx=100]
 * @param {number} [options.paddingPx=36]
 * @param {number} [options.gapPx=8]
 * @returns {string}
 */
export function generateLayoutMaskSvg(
  layout,
  {
    mode = 'mask',
    showLabels = true,
    unitPx = 100,
    paddingPx = 36,
    gapPx = 8,
  } = {}
) {
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];
  const totalW = Math.max(1, Number(layout?.width) || 15);
  const totalH = Math.max(1, Number(layout?.height) || 5);
  const svgW = Math.round(totalW * unitPx + paddingPx * 2);
  const svgH = Math.round(totalH * unitPx + paddingPx * 2);
  const isWireframe = mode === 'wireframe';

  const rects = keys.map((k) => {
    const x = Number((paddingPx + k.x * unitPx + gapPx * 0.5).toFixed(2));
    const y = Number((paddingPx + k.y * unitPx + gapPx * 0.5).toFixed(2));
    const w = Number(Math.max(10, k.w * unitPx - gapPx).toFixed(2));
    const h = Number(Math.max(10, k.h * unitPx - gapPx).toFixed(2));
    const rx = Math.round(Math.min(w, h) * 0.14);

    const rectTag = isWireframe
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="rgba(24,24,27,0.06)" stroke="rgba(24,24,27,0.85)" stroke-width="3" />`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="rgba(15,23,42,1)" />`;

    if (!isWireframe || !showLabels || !k.label) {
      return rectTag;
    }

    const label = escapeXmlText(k.label);
    const fontSize = Math.max(14, Math.min(24, Math.round(unitPx * 0.22)));
    const cx = Number((x + w * 0.5).toFixed(2));
    const cy = Number((y + h * 0.5).toFixed(2));
    return `${rectTag}<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="system-ui, -apple-system, sans-serif" font-size="${fontSize}" font-weight="600" fill="rgba(15,23,42,0.9)">${label}</text>`;
  });

  const frameBorder = isWireframe
    ? `<rect x="4" y="4" width="${svgW - 8}" height="${svgH - 8}" rx="20" fill="none" stroke="rgba(15,23,42,0.28)" stroke-width="3" stroke-dasharray="12 8" />`
    : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">`,
    frameBorder,
    ...rects,
    '</svg>',
  ]
    .filter(Boolean)
    .join('');
}

/**
 * 在浏览器端将 SVG 蒙版模板导出下载为 .svg 文件
 */
export function downloadLayoutTemplateSvg(layout, filenameBase, options = {}) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
  const svg = generateLayoutMaskSvg(layout, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const suffix = options.mode === 'wireframe' ? 'guide' : 'mask';
  const safeBase = String(filenameBase || layout?.formFactor || 'keyboard').replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeBase}_${suffix}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

/**
 * 在浏览器端使用 Canvas 2D 直接绘制高分透明背景 PNG 蒙版模板并下载
 */
export function downloadLayoutTemplatePng(
  layout,
  filenameBase,
  { mode = 'mask', showLabels = true, unitPx = 100, paddingPx = 36, gapPx = 8 } = {}
) {
  if (typeof document === 'undefined') return false;
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];
  if (keys.length === 0) return false;

  const totalW = Math.max(1, Number(layout?.width) || 15);
  const totalH = Math.max(1, Number(layout?.height) || 5);
  const width = Math.round(totalW * unitPx + paddingPx * 2);
  const height = Math.round(totalH * unitPx + paddingPx * 2);
  const isWireframe = mode === 'wireframe';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.clearRect(0, 0, width, height);

  const drawRoundRect = (x, y, w, h, r) => {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  if (isWireframe) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    drawRoundRect(4, 4, width - 8, height - 8, 20);
    ctx.stroke();
    ctx.restore();
  }

  for (const k of keys) {
    const x = paddingPx + k.x * unitPx + gapPx * 0.5;
    const y = paddingPx + k.y * unitPx + gapPx * 0.5;
    const w = Math.max(10, k.w * unitPx - gapPx);
    const h = Math.max(10, k.h * unitPx - gapPx);
    const rx = Math.round(Math.min(w, h) * 0.14);

    drawRoundRect(x, y, w, h, rx);
    if (isWireframe) {
      ctx.fillStyle = 'rgba(24, 24, 27, 0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 27, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (showLabels && k.label) {
        const fontSize = Math.max(14, Math.min(24, Math.round(unitPx * 0.22)));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(k.label), x + w * 0.5, y + h * 0.5, w - 10);
      }
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 1)';
      ctx.fill();
    }
  }

  const suffix = isWireframe ? 'guide' : 'mask';
  const safeBase = String(filenameBase || layout?.formFactor || 'keyboard').replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${safeBase}_${suffix}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}
