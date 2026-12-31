import { getLayoutByKey, LAYOUT_68 } from '../constants/keyboardLayouts.js';

const WASD_IDS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);

function resolveRows(layout, layoutKey) {
  if (Array.isArray(layout) && layout.length > 0) {
    return Array.isArray(layout[0]) ? layout : [layout];
  }
  if (layout && typeof layout === 'object') {
    if (Array.isArray(layout.rows) && layout.rows.length > 0) return layout.rows;
    if (Array.isArray(layout.layout) && layout.layout.length > 0) return layout.layout;
  }
  if (layoutKey) {
    const resolved = getLayoutByKey(layoutKey);
    if (Array.isArray(resolved) && resolved.length > 0) return resolved;
  }
  return LAYOUT_68;
}

function toFiniteNumber(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Pure geometry calculator for MiniKeyboardSvg (zero React/JSX/DOM deps).
 * Computes exact physical proportions, viewBox, chassis rect, and key rects.
 */
export function computeMiniKeyboardGeometry(
  layout,
  {
    layoutKey = null,
    unit = 16,
    gap = 2.4,
    padX = 8,
    padY = 8,
    keyRadius = 2.6,
    chassisRadius = 8,
  } = {}
) {
  const rows = resolveRows(layout, layoutKey);
  const rawKeys = [];

  rows.forEach((row, rowIdx) => {
    if (!Array.isArray(row)) return;
    let cursorX = 0;

    row.forEach((key, colIdx) => {
      if (!key || typeof key !== 'object') return;
      if (key.hidden === true) return;

      const wU = toFiniteNumber(key.width ?? key.w, 1);
      const hU = toFiniteNumber(key.height ?? key.h, 1);
      if (wU <= 0 || hU <= 0) return;

      const xU = key.x !== undefined && key.x !== null ? toFiniteNumber(key.x, cursorX) : cursorX;
      const yU = key.y !== undefined && key.y !== null ? toFiniteNumber(key.y, rowIdx) : rowIdx;
      cursorX = xU + wU;

      const id = String(key.id || `k_${rowIdx}_${colIdx}`);
      const isWasd = WASD_IDS.has(id);
      const isSpace =
        id === 'Space' ||
        id.startsWith('Space_') ||
        Boolean(key.spaceIndex) ||
        Boolean(key.isWholeSpace);
      const isAccentEdge = id === 'Escape' || id === 'Enter';

      rawKeys.push({
        id,
        xU,
        yU,
        wU,
        hU,
        isWasd,
        isSpace,
        isAccentEdge,
        isArrow: Boolean(key.isArrow),
      });
    });
  });

  if (rawKeys.length === 0) {
    return {
      width: 240,
      height: 88,
      viewBox: '0 0 240 88',
      chassisRadius,
      keys: [],
      spaceCount: 0,
      boundsU: { minX: 0, minY: 0, maxX: 15, maxY: 5 },
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const k of rawKeys) {
    if (k.xU < minX) minX = k.xU;
    if (k.yU < minY) minY = k.yU;
    if (k.xU + k.wU > maxX) maxX = k.xU + k.wU;
    if (k.yU + k.hU > maxY) maxY = k.yU + k.hU;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const contentW = spanX * unit;
  const contentH = spanY * unit;
  const width = Number((contentW + padX * 2).toFixed(2));
  const height = Number((contentH + padY * 2).toFixed(2));

  let spaceCount = 0;
  const keys = rawKeys.map((k) => {
    if (k.isSpace) spaceCount += 1;
    const x = Number((padX + (k.xU - minX) * unit + gap / 2).toFixed(2));
    const y = Number((padY + (k.yU - minY) * unit + gap / 2).toFixed(2));
    const w = Number(Math.max(2, k.wU * unit - gap).toFixed(2));
    const h = Number(Math.max(2, k.hU * unit - gap).toFixed(2));
    return {
      id: k.id,
      x,
      y,
      w,
      h,
      rx: keyRadius,
      isWasd: k.isWasd,
      isSpace: k.isSpace,
      isAccentEdge: k.isAccentEdge,
      isArrow: k.isArrow,
    };
  });

  return {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    chassisRadius,
    keys,
    spaceCount,
    boundsU: { minX, minY, maxX, maxY },
  };
}
