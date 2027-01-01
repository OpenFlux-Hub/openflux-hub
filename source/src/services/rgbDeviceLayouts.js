/**
 * 神光同步跨品牌真实物理配列与侧翼灯带几何解析模块（纯 JS，零 DOM 依赖）
 *
 * - 复用现有 SparkLink 与 MCHOSE 真实键盘配列定义（60% / 66% / 68% / 75% / 87% / 98% / 104%）
 * - 精确输出每个键帽的归一化外壳坐标 (x, y, w, h) 与中心采样点 (u, v)
 * - 支持左右独立侧翼灯带（如 MCHOSE GT 75 左右各 10 颗共 20 颗侧翼光剑灯带）
 */

import {
  LAYOUT_60,
  LAYOUT_64,
  LAYOUT_66,
  LAYOUT_66_STD,
  LAYOUT_68,
  LAYOUT_75,
  LAYOUT_75_84,
  LAYOUT_87,
  LAYOUT_98,
  LAYOUT_104,
} from '../constants/keyboardLayouts.js';
import {
  GOD60_LAYOUT,
  GT75_LAYOUT,
  ACE60_LAYOUT,
  ACE68_LAYOUT,
  ACE68_TURBO_LAYOUT,
  ACE68_V2_LAYOUT,
  ACE68_AIR2_LAYOUT,
  ACE75_LAYOUT,
  JET75_LAYOUT,
  ZERO75X_LAYOUT,
  MIX87_LAYOUT,
  G75V2_LAYOUT,
  G87V2_LAYOUT,
  K87S_LAYOUT,
  K99V3_LAYOUT,
  G87V3_LAYOUT,
  K87V3_LAYOUT,
  G98V3_LAYOUT,
  GT75_SIDE_LED_LEFT_INDICES,
  GT75_SIDE_LED_RIGHT_INDICES,
  getMchoseLayoutMeta,
} from '../constants/mchoseLayouts.js';

const LAYOUT_KEY_MAP = Object.freeze({
  60: LAYOUT_60,
  64: LAYOUT_64,
  66: LAYOUT_66,
  '66_std': LAYOUT_66_STD,
  68: LAYOUT_68,
  75: LAYOUT_75,
  '75_84': LAYOUT_75_84,
  87: LAYOUT_87,
  98: LAYOUT_98,
  104: LAYOUT_104,
  gt75: GT75_LAYOUT,
  god60: GOD60_LAYOUT,
  ace60: ACE60_LAYOUT,
  ace68: ACE68_LAYOUT,
  ace68_turbo: ACE68_TURBO_LAYOUT,
  ace68_turbo_16k: ACE68_TURBO_LAYOUT,
  ace68_gt: ACE68_TURBO_LAYOUT,
  ace68_v2: ACE68_V2_LAYOUT,
  ace68_air2: ACE68_AIR2_LAYOUT,
  ace75: ACE75_LAYOUT,
  ace75_16k: ACE75_LAYOUT,
  jet75: JET75_LAYOUT,
  zero75x: ZERO75X_LAYOUT,
  mix87: MIX87_LAYOUT,
  g75v2: G75V2_LAYOUT,
  g87v2: G87V2_LAYOUT,
  k87s: K87S_LAYOUT,
  k99v3: K99V3_LAYOUT,
  g87v3: G87V3_LAYOUT,
  k87v3: K87V3_LAYOUT,
  g98v3: G98V3_LAYOUT,
});

function inferLayoutKey(deviceNode = {}) {
  const explicit = String(deviceNode.layoutKey || deviceNode.matrix?.layoutKey || '').trim().toLowerCase();
  if (explicit && LAYOUT_KEY_MAP[explicit]) return explicit;
  if (/god\s*60/.test(explicit)) return 'god60';
  if (/gt\s*75/.test(explicit)) return 'gt75';
  if (/ace\s*75/.test(explicit)) return explicit.includes('16k') ? 'ace75_16k' : 'ace75';
  if (/ace\s*68/.test(explicit)) return 'ace68';
  if (/ace\s*60/.test(explicit)) return 'ace60';
  if (/jet\s*75/.test(explicit)) return 'jet75';
  if (/zero\s*75/.test(explicit)) return 'zero75x';
  if (/mix\s*87/.test(explicit)) return 'mix87';
  if (/75_84|75_compact|gamma\s*75/.test(explicit)) return '75_84';
  if (/75/.test(explicit)) return '75';
  if (/66/.test(explicit)) return '66';
  if (/68|65/.test(explicit)) return '68';
  if (/87|80|tkl/.test(explicit)) return '87';
  if (/98/.test(explicit)) return '98';
  if (/104|full/.test(explicit)) return '104';
  if (/60|61/.test(explicit)) return '60';
  if (/64/.test(explicit)) return '64';

  const name = `${deviceNode.brand || ''} ${deviceNode.name || ''}`.toLowerCase();
  if (name.includes('god 60') || name.includes('god60')) return 'god60';
  if (name.includes('gt 75') || name.includes('gt75')) return 'gt75';
  if (name.includes('ace 75') || name.includes('ace75')) return name.includes('16k') ? 'ace75_16k' : 'ace75';
  if (name.includes('ace 68') || name.includes('ace68')) return 'ace68';
  if (name.includes('ace 60') || name.includes('ace60')) return 'ace60';
  if (name.includes('jet 75') || name.includes('jet75')) return 'jet75';
  if (name.includes('zero 75') || name.includes('zero75')) return 'zero75x';
  if (name.includes('mix 87') || name.includes('mix87')) return 'mix87';
  if (name.includes('g98')) return 'g98v3';
  if (name.includes('g87') && name.includes('v3')) return 'g87v3';
  if (name.includes('k87') && name.includes('v3')) return 'k87v3';
  if (name.includes('k87s')) return 'k87s';
  if (name.includes('k99')) return 'k99v3';
  if (name.includes('su66') || name.includes('66')) return '66';
  if (name.includes('es68') || name.includes('68') || name.includes('65')) return '68';
  if (name.includes('exxgamma') || name.includes('gamma75') || name.includes('gamma 75')) return '75_84';
  if (name.includes('75')) return '75';
  if (name.includes('87')) return '87';
  if (name.includes('98')) return '98';
  if (name.includes('104')) return '104';

  const count = Number(deviceNode.matrix?.keyCount || 0);
  if (count >= 100) return '104';
  if (count >= 92) return '98';
  if (count >= 85) return '87';
  if (count >= 76) return 'gt75';
  if (count === 66) return '66';
  if (count >= 65 && count <= 72) return '68';
  if (count === 64) return '64';
  if (count >= 58 && count <= 63) return '60';
  return '68';
}

export const DEFAULT_SPACE_SUB_LED_COUNT = 5;

function normalizeKeyboardRows(rowsInput, sideLightCount = 0, sideLedSegments = null, options = {}) {
  const rows = Array.isArray(rowsInput) ? rowsInput : [];
  const rawKeys = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  rows.forEach((row, rIdx) => {
    if (!Array.isArray(row)) return;
    let cursorX = 0;
    row.forEach((k) => {
      if (!k || k.hidden || Number(k.width) <= 0) return;
      const w = Number(k.width) || 1;
      const h = Number(k.height) || 1;
      const x = typeof k.x === 'number' ? k.x : cursorX;
      const y = typeof k.y === 'number' ? k.y : rIdx;
      cursorX = x + w;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
      rawKeys.push({
        id: k.id || `k_${rIdx}_${rawKeys.length}`,
        label: String(k.label || ''),
        keyIndex: Number.isInteger(k.keyIndex) ? k.keyIndex : rawKeys.length,
        rx: x,
        ry: y,
        rw: w,
        rh: h,
      });
    });
  });

  if (rawKeys.length === 0 || !Number.isFinite(minX)) {
    return null;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const segList = Array.isArray(sideLedSegments) && sideLedSegments.length > 0 ? sideLedSegments : null;
  const hasExplicitLeft = Boolean(segList?.some((s) => s.side === 'left'));
  const hasExplicitRight = Boolean(segList?.some((s) => s.side === 'right'));
  const hasExplicitBottom = Boolean(segList?.some((s) => s.side === 'bottom'));
  const hasExplicitTop = Boolean(segList?.some((s) => s.side === 'top'));
  const hasSides = Boolean(segList) || Number(sideLightCount) > 0;
  // 按真实灯带方位（左 / 右 / 底 / 顶）动态预留外壳边槽
  const padL = segList ? (hasExplicitLeft ? 0.068 : 0.032) : (hasSides ? 0.068 : 0.032);
  const padR = segList ? (hasExplicitRight ? 0.068 : 0.032) : (hasSides ? 0.068 : 0.032);
  const padT = hasExplicitTop ? 0.125 : 0.085;
  const padB = hasExplicitBottom ? 0.135 : 0.075;
  const innerW = 1 - padL - padR;
  const innerH = 1 - padT - padB;

  const keys = rawKeys.map((k, idx) => {
    const x = padL + ((k.rx - minX) / spanX) * innerW;
    const y = padT + ((k.ry - minY) / spanY) * innerH;
    const w = (k.rw / spanX) * innerW;
    const h = (k.rh / spanY) * innerH;
    return {
      index: idx,
      id: k.id,
      keyIndex: k.keyIndex,
      label: k.label,
      rw: k.rw,
      x,
      y,
      w,
      h,
      u: x + w / 2,
      v: y + h / 2,
    };
  });

  const sideStrips = [];
  if (segList) {
    const leftSegs = segList.filter((s) => s.side === 'left');
    const bottomSegs = segList.filter((s) => s.side === 'bottom');
    const rightSegs = segList.filter((s) => s.side === 'right');
    const topSegs = segList.filter((s) => s.side === 'top');

    const pushEdge = (items, side) => {
      const n = items.length;
      if (n === 0) return;
      if (side === 'left' || side === 'right') {
        const segSpanY = innerH * 0.92;
        const segStartY = padT + innerH * 0.04;
        const segH = segSpanY / n;
        const x = side === 'left' ? 0.019 : 1 - 0.045;
        const u = side === 'left' ? 0.032 : 1 - 0.032;
        items.forEach((item, i) => {
          const y = segStartY + i * segH;
          sideStrips.push({
            index: sideStrips.length,
            side,
            zone: item.zone || 'side',
            ledIndex: item.ledIndex,
            x,
            y: y + segH * 0.08,
            w: 0.026,
            h: segH * 0.84,
            u,
            v: y + segH * 0.5,
          });
        });
      } else if (side === 'top') {
        const leftGroup = items.filter((item) => item.group === 'left');
        const rightGroup = items.filter((item) => item.group === 'right');
        const y = 0.045;
        const h = 0.032;
        if (leftGroup.length > 0 && rightGroup.length > 0) {
          const pushTopPod = (podItems, startFrac, endFrac) => {
            const podStartX = padL + innerW * startFrac;
            const podSpanX = innerW * (endFrac - startFrac);
            const segW = podSpanX / podItems.length;
            podItems.forEach((item, i) => {
              const x = podStartX + i * segW;
              sideStrips.push({
                index: sideStrips.length,
                side: 'top',
                group: item.group,
                zone: item.zone || 'side2',
                ledIndex: item.ledIndex,
                x: x + segW * 0.08,
                y,
                w: Math.max(0.008, segW * 0.84),
                h,
                u: x + segW * 0.5,
                v: y + h * 0.5,
              });
            });
          };
          pushTopPod(leftGroup, 0.04, 0.24);
          pushTopPod(rightGroup, 0.72, 0.96);
        } else {
          const segSpanX = innerW * 0.42;
          const segStartX = padL + (innerW - segSpanX) / 2;
          const segW = segSpanX / n;
          items.forEach((item, i) => {
            const x = segStartX + i * segW;
            sideStrips.push({
              index: sideStrips.length,
              side: 'top',
              group: item.group || 'center',
              zone: item.zone || 'side2',
              ledIndex: item.ledIndex,
              x: x + segW * 0.08,
              y,
              w: Math.max(0.008, segW * 0.84),
              h,
              u: x + segW * 0.5,
              v: y + h * 0.5,
            });
          });
        }
      } else {
        const segSpanX = innerW * 0.94;
        const segStartX = padL + (innerW - segSpanX) / 2;
        const segW = segSpanX / n;
        const y = 1 - 0.072;
        const h = 0.034;
        items.forEach((item, i) => {
          const x = segStartX + i * segW;
          sideStrips.push({
            index: sideStrips.length,
            side,
            zone: item.zone || 'side',
            ledIndex: item.ledIndex,
            x: x + segW * 0.08,
            y,
            w: Math.max(0.008, segW * 0.84),
            h,
            u: x + segW * 0.5,
            v: y + h * 0.5,
          });
        });
      }
    };

    pushEdge(leftSegs, 'left');
    pushEdge(bottomSegs, 'bottom');
    pushEdge(rightSegs, 'right');
    pushEdge(topSegs, 'top');
  } else if (hasSides) {
    const total = Math.max(2, Math.floor(Number(sideLightCount)));
    const perSide = Math.ceil(total / 2);
    const segSpanY = innerH * 0.92;
    const segStartY = padT + innerH * 0.04;
    const segH = segSpanY / perSide;

    // 左侧灯带（自上而下）
    for (let i = 0; i < perSide && sideStrips.length < total; i += 1) {
      const y = segStartY + i * segH;
      sideStrips.push({
        index: sideStrips.length,
        side: 'left',
        zone: 'side',
        ledIndex: GT75_SIDE_LED_LEFT_INDICES[i] ?? 99 + i,
        x: 0.019,
        y: y + segH * 0.08,
        w: 0.026,
        h: segH * 0.84,
        u: 0.032,
        v: y + segH * 0.5,
      });
    }

    // 右侧灯带（自上而下，与左侧对称）
    const rightCount = total - sideStrips.length;
    for (let i = 0; i < rightCount; i += 1) {
      const y = segStartY + i * segH;
      sideStrips.push({
        index: sideStrips.length,
        side: 'right',
        zone: 'side',
        ledIndex: GT75_SIDE_LED_RIGHT_INDICES[i] ?? 118 - i,
        x: 1 - 0.045,
        y: y + segH * 0.08,
        w: 0.026,
        h: segH * 0.84,
        u: 1 - 0.032,
        v: y + segH * 0.5,
      });
    }
  }

  // 空格多灯珠横向独立子灯位（默认 5 灯；迈从等机型直接使用真实硬件 spaceLedIndices）
  const spaceSubLeds = [];
  const spaceKey = keys.find(
    (k) => k.id === 'Space' || String(k.label || '').trim().toLowerCase() === 'space'
  );
  if (spaceKey) {
    const explicitSpaceIds =
      Array.isArray(options?.spaceLedIndices) && options.spaceLedIndices.length >= 2
        ? options.spaceLedIndices
        : null;
    if (explicitSpaceIds) {
      const segW = spaceKey.w / explicitSpaceIds.length;
      explicitSpaceIds.forEach((ledIndex, j) => {
        spaceSubLeds.push({
          index: j,
          keyFlatIndex: spaceKey.index,
          ledIndex,
          isHardware: true,
          x: spaceKey.x + j * segW,
          y: spaceKey.y,
          w: segW,
          h: spaceKey.h,
          u: spaceKey.x + (j + 0.5) * segW,
          v: spaceKey.v,
        });
      });
    } else if (options?.spaceLedCount !== 1 && Number(spaceKey.rw) >= 4.5) {
      const count = Math.max(
        2,
        Math.min(10, Math.round(Number(options?.spaceLedCount) || DEFAULT_SPACE_SUB_LED_COUNT))
      );
      const segW = spaceKey.w / count;
      for (let j = 0; j < count; j += 1) {
        spaceSubLeds.push({
          index: j,
          keyFlatIndex: spaceKey.index,
          ledIndex: null,
          isHardware: false,
          x: spaceKey.x + j * segW,
          y: spaceKey.y,
          w: segW,
          h: spaceKey.h,
          u: spaceKey.x + (j + 0.5) * segW,
          v: spaceKey.v,
        });
      }
    }
  }

  // 保证 1U x 1U 键帽在像素空间严格 1:1 正方形所需的键盘主体宽高比
  const naturalAspect = Number(((spanX / spanY) * (innerH / innerW)).toFixed(4));

  return {
    type: 'keyboard',
    layoutKey: inferLayoutKey({ ...deviceNodeHint(rowsInput) }),
    spanX,
    spanY,
    innerW,
    innerH,
    naturalAspect,
    keys,
    sideStrips,
    spaceSubLeds,
    keyCount: keys.length,
    sideLightCount: sideStrips.length,
    spaceLedCount: spaceSubLeds.length,
  };
}

function deviceNodeHint() {
  return {};
}

const LAYOUT_CACHE = new Map();

/**
 * 解析任意神光同步设备的真实物理几何布局
 */
export function resolveRgbDeviceGeometry(deviceNode = {}) {
  const category = deviceNode.category || 'keyboard';

  // OpenRGB Matrix2D 真实二维灯珠矩阵优先解析
  const matrixMap = deviceNode.matrix?.matrixMap;
  if (
    matrixMap &&
    Number(matrixMap.rows) > 1 &&
    Number(matrixMap.cols) > 1 &&
    Array.isArray(matrixMap.map) &&
    matrixMap.map.length >= Number(matrixMap.rows) * Number(matrixMap.cols)
  ) {
    const rows = Number(matrixMap.rows);
    const cols = Number(matrixMap.cols);
    const count = Math.max(1, Number(deviceNode.matrix?.keyCount) || rows * cols);
    const leds = Array.from({ length: count }, (_, i) => ({
      index: i,
      u: count > 1 ? (i + 0.5) / count : 0.5,
      v: 0.5,
    }));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = Number(matrixMap.map[r * cols + c]);
        if (Number.isInteger(idx) && idx >= 0 && idx < count && idx !== 0xffffffff) {
          leds[idx] = {
            index: idx,
            u: cols > 1 ? (c + 0.5) / cols : 0.5,
            v: rows > 1 ? (r + 0.5) / rows : 0.5,
          };
        }
      }
    }
    return {
      type: category === 'keyboard' ? 'keyboard' : category,
      naturalAspect: Number((cols / rows).toFixed(4)),
      keys: [],
      sideStrips: [],
      leds,
      matrixRows: rows,
      matrixCols: cols,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'dock') {
    const count = Math.max(4, Number(deviceNode.matrix?.keyCount) || 12);
    const leds = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return {
        index: i,
        u: 0.5 + Math.cos(angle) * 0.42,
        v: 0.52 + Math.sin(angle) * 0.41,
      };
    });
    return {
      type: 'dock',
      naturalAspect: 0.62,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'strip') {
    const count = Math.max(4, Number(deviceNode.matrix?.keyCount) || 24);
    const leds = Array.from({ length: count }, (_, i) => ({
      index: i,
      u: count > 1 ? (i + 0.5) / count : 0.5,
      v: 0.5,
    }));
    return {
      type: 'strip',
      naturalAspect: 5.2,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'motherboard') {
    const count = Math.max(4, Number(deviceNode.matrix?.keyCount) || 12);
    const rawZones = Array.isArray(deviceNode.matrix?.zones)
      ? deviceNode.matrix.zones.filter((z) => Number(z?.ledCount) > 0)
      : [];
    const leds = [];

    const placeLine = (n, u0, v0, u1, v1, zoneName) => {
      for (let i = 0; i < n; i += 1) {
        const t = n > 1 ? i / (n - 1) : 0.5;
        leds.push({
          index: leds.length,
          u: u0 + (u1 - u0) * t,
          v: v0 + (v1 - v0) * t,
          zoneName,
        });
      }
    };

    if (rawZones.length >= 2) {
      rawZones.forEach((z, zIdx) => {
        const zn = Math.max(1, Number(z.ledCount) || 1);
        const zName = String(z.name || `Zone ${zIdx + 1}`);
        if (zIdx === 0) {
          placeLine(zn, 0.14, 0.12, 0.14, 0.56, zName);
        } else if (zIdx === 1) {
          placeLine(zn, 0.62, 0.68, 0.84, 0.84, zName);
        } else if (zIdx === 2) {
          placeLine(zn, 0.18, 0.90, 0.82, 0.90, zName);
        } else {
          placeLine(zn, 0.88, 0.14, 0.88, 0.62, zName);
        }
      });
      if (leds.length > count) {
        leds.length = count;
      } else {
        while (leds.length < count) {
          const idx = leds.length;
          const t = count > 1 ? idx / (count - 1) : 0.5;
          leds.push({ index: idx, u: 0.88, v: 0.14 + t * 0.48, zoneName: 'ARGB Header' });
        }
      }
    } else {
      const ioCount = Math.max(1, Math.round(count * 0.4));
      const pchCount = Math.max(1, Math.round(count * 0.25));
      const edgeCount = Math.max(0, count - ioCount - pchCount);
      placeLine(ioCount, 0.14, 0.12, 0.14, 0.56, 'I/O VRM');
      placeLine(pchCount, 0.62, 0.68, 0.84, 0.84, 'PCH');
      if (edgeCount > 0) {
        placeLine(edgeCount, 0.20, 0.90, 0.84, 0.90, 'Edge');
      }
    }

    return {
      type: 'motherboard',
      naturalAspect: 0.84,
      keys: [],
      sideStrips: [],
      leds,
      zones: rawZones,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'cooler') {
    const count = Math.max(4, Number(deviceNode.matrix?.keyCount) || 12);
    const leds = [];
    if (count >= 9) {
      leds.push({ index: 0, u: 0.5, v: 0.5 });
      const ringCount = count - 1;
      for (let i = 0; i < ringCount; i += 1) {
        const angle = (i / ringCount) * Math.PI * 2 - Math.PI / 2;
        leds.push({
          index: i + 1,
          u: 0.5 + Math.cos(angle) * 0.34,
          v: 0.5 + Math.sin(angle) * 0.34,
        });
      }
    } else {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        leds.push({
          index: i,
          u: 0.5 + Math.cos(angle) * 0.34,
          v: 0.5 + Math.sin(angle) * 0.34,
        });
      }
    }
    return {
      type: 'cooler',
      naturalAspect: 1.0,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'fan') {
    const count = Math.max(8, Number(deviceNode.matrix?.keyCount) || 16);
    const leds = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return {
        index: i,
        u: 0.5 + Math.cos(angle) * 0.36,
        v: 0.5 + Math.sin(angle) * 0.36,
      };
    });
    return {
      type: 'fan',
      naturalAspect: 1.0,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'ram') {
    const count = Math.max(4, Number(deviceNode.matrix?.keyCount) || 8);
    const leds = Array.from({ length: count }, (_, i) => ({
      index: i,
      u: 0.5,
      v: count > 1 ? 0.1 + (i / (count - 1)) * 0.8 : 0.5,
    }));
    return {
      type: 'ram',
      naturalAspect: 0.24,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'gpu') {
    const count = Math.max(6, Number(deviceNode.matrix?.keyCount) || 14);
    const leds = Array.from({ length: count }, (_, i) => ({
      index: i,
      u: count > 1 ? 0.08 + (i / (count - 1)) * 0.84 : 0.5,
      v: 0.22,
    }));
    return {
      type: 'gpu',
      naturalAspect: 2.75,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'speaker') {
    const count = Math.max(6, Number(deviceNode.matrix?.keyCount) || 12);
    const leds = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return {
        index: i,
        u: 0.5 + Math.cos(angle) * 0.34,
        v: 0.58 + Math.sin(angle) * 0.28,
      };
    });
    return {
      type: 'speaker',
      naturalAspect: 0.72,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'headset') {
    const count = Math.max(6, Number(deviceNode.matrix?.keyCount) || 12);
    const half = Math.ceil(count / 2);
    const leds = Array.from({ length: count }, (_, i) => {
      const isLeft = i < half;
      const idx = isLeft ? i : i - half;
      const denom = Math.max(1, (isLeft ? half : count - half) - 1);
      return {
        index: i,
        u: isLeft ? 0.16 : 0.84,
        v: 0.42 + (idx / denom) * 0.36,
      };
    });
    return {
      type: 'headset',
      naturalAspect: 0.88,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  if (category === 'mouse') {
    const count = Math.max(4, Number(deviceNode.matrix?.keyCount) || 8);
    const leds = Array.from({ length: count }, (_, i) => {
      if (i === 0) return { index: 0, u: 0.5, v: 0.28 }; // 滚轮灯
      const t = (i - 1) / Math.max(1, count - 2);
      const angle = Math.PI * 0.15 + t * Math.PI * 0.7;
      return {
        index: i,
        u: 0.5 + Math.cos(angle) * 0.32,
        v: 0.62 + Math.sin(angle) * 0.28,
      };
    });
    return {
      type: 'mouse',
      naturalAspect: 0.58,
      keys: [],
      sideStrips: [],
      leds,
      keyCount: count,
      sideLightCount: 0,
    };
  }

  const sideLightCount = Math.max(0, Number(deviceNode.matrix?.sideLightCount || deviceNode.sideLightCount || 0));
  const explicitSideSegs = Array.isArray(deviceNode.matrix?.sideLedSegments) && deviceNode.matrix.sideLedSegments.length > 0
    ? deviceNode.matrix.sideLedSegments
    : null;
  const explicitSpaceIndices =
    Array.isArray(deviceNode.matrix?.spaceLedIndices) && deviceNode.matrix.spaceLedIndices.length >= 2
      ? deviceNode.matrix.spaceLedIndices
      : null;

  // 优先使用外部实时传入的真实配列行（如星闪当前连接键盘 ACTIVE_LAYOUT）
  if (Array.isArray(deviceNode.layoutRows) && deviceNode.layoutRows.length > 0) {
    const customGeo = normalizeKeyboardRows(deviceNode.layoutRows, sideLightCount, explicitSideSegs, {
      spaceLedIndices: explicitSpaceIndices,
      spaceLedCount: Number(deviceNode.matrix?.spaceLedCount || 0) || DEFAULT_SPACE_SUB_LED_COUNT,
    });
    if (customGeo) {
      return { ...customGeo, layoutKey: inferLayoutKey(deviceNode) };
    }
  }

  const layoutKey = inferLayoutKey(deviceNode);
  const mchoseMeta =
    /^(?:gt75|god60|ace60|ace68|ace75|jet75|zero75x|mix87|g75v2|g87v2|k87s|k99v3|g87v3|k87v3|g98v3)/.test(layoutKey)
      ? getMchoseLayoutMeta(layoutKey)
      : null;
  const effectiveSideSegs = explicitSideSegs || (mchoseMeta?.sideLedSegments?.length ? mchoseMeta.sideLedSegments : null);
  const effectiveSideCount = effectiveSideSegs ? effectiveSideSegs.length : sideLightCount;
  const effectiveSpaceIndices =
    explicitSpaceIndices || (mchoseMeta?.spaceLedIndices?.length >= 2 ? mchoseMeta.spaceLedIndices : null);
  const effectiveSpaceCount = effectiveSpaceIndices
    ? effectiveSpaceIndices.length
    : mchoseMeta && mchoseMeta.spaceLedIndices?.length === 0
      ? 1
      : Number(deviceNode.matrix?.spaceLedCount || 0) || DEFAULT_SPACE_SUB_LED_COUNT;
  const cacheKey = `${layoutKey}:${effectiveSideCount}:${effectiveSideSegs ? 'seg' : 'auto'}:${effectiveSpaceCount}:${effectiveSpaceIndices ? effectiveSpaceIndices.join(',') : 'auto'}`;
  if (LAYOUT_CACHE.has(cacheKey)) {
    return LAYOUT_CACHE.get(cacheKey);
  }

  const sourceRows =
    layoutKey === '75' && /mchose|gt/i.test(`${deviceNode.brand || ''} ${deviceNode.name || ''}`)
      ? GT75_LAYOUT
      : LAYOUT_KEY_MAP[layoutKey] || LAYOUT_68;

  const built = normalizeKeyboardRows(sourceRows, effectiveSideCount, effectiveSideSegs, {
    spaceLedIndices: effectiveSpaceIndices,
    spaceLedCount: effectiveSpaceCount,
  });
  if (built) {
    built.layoutKey = layoutKey;
    LAYOUT_CACHE.set(cacheKey, built);
    return built;
  }

  return {
    type: 'keyboard',
    layoutKey,
    spanX: 15,
    spanY: 5,
    innerW: 0.936,
    innerH: 0.84,
    naturalAspect: Number(((15 / 5) * (0.84 / 0.936)).toFixed(4)),
    keys: [],
    sideStrips: [],
    keyCount: Number(deviceNode.matrix?.keyCount) || 68,
    sideLightCount,
  };
}
