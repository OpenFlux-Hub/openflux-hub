import { useState, useEffect, useCallback } from 'react';

export const MOUSE_MOLD_STORAGE_KEY = 'astraflux_mouse_mold_v1';
export const MOUSE_MOLD_CHANGE_EVENT = 'astraflux:mouse-mold-change';
export const DEFAULT_MOUSE_MOLD_ID = 'gpw';

/**
 * 鼠标表面视觉主题令牌（冰川珍珠白立体展示模 + 主题自适应类线稿交互模）
 * 注意：零纯白/纯黑硬编码，线稿态通过主题 CSS 变量自然融入极简光学浅/深色与液态玻璃主题。
 */
export const MOUSE_SURFACE_THEMES = {
  white: {
    id: 'white',
    wire: false,
    baseTop: '#f8fafc',
    baseMid: '#f1f5f9',
    baseLow: '#e8eef6',
    baseBot: '#dce3ee',
    cylEdge: '#8b9bb0',
    cylRim: '#f8fafc',
    cylMid: '#cbd5e1',
    crownHl: '#f8fafc',
    crownOp: 0.88,
    btnHl: '#f8fafc',
    btnOp: 0.62,
    sideBtn: ['#d5dde8', '#f8fafc', '#cbd5e1'],
    wheelRing: ['#e2e8f0', '#94a3b8', '#475569', '#1e293b'],
    wheelRubber: ['#1e293b', '#334155', '#475569', '#1e293b', '#0f172a'],
    grooveDark: '#0b0f17',
    grooveLight: '#cbd5e1',
    stroke: '#b6c2d3',
    seam: '#1e293b',
    seamBevel: '#f8fafc',
    seamBevelOp: 0.92,
    rimLight: '#f8fafc',
    rimOp: 0.85,
    shadowOp: 0.24,
  },
  lineart: {
    id: 'lineart',
    wire: true,
    baseTop: 'var(--surface-card, #f8fafc)',
    baseMid: 'var(--surface-card, #f8fafc)',
    baseLow: 'var(--surface-elevated, #f1f5f9)',
    baseBot: 'var(--surface-elevated, #f1f5f9)',
    cylEdge: 'var(--surface-card, #f8fafc)',
    cylRim: 'var(--surface-card, #f8fafc)',
    cylMid: 'var(--surface-card, #f8fafc)',
    crownHl: 'var(--surface-card, #f8fafc)',
    crownOp: 0,
    btnHl: 'var(--surface-card, #f8fafc)',
    btnOp: 0,
    sideBtn: [
      'var(--surface-elevated, #f1f5f9)',
      'var(--surface-card, #f8fafc)',
      'var(--surface-elevated, #e2e8f0)',
    ],
    wheelRing: [
      'var(--surface-card, #f8fafc)',
      'var(--surface-elevated, #f1f5f9)',
      'var(--surface-elevated, #e2e8f0)',
      'var(--border-hairline, #cbd5e1)',
    ],
    wheelRubber: [
      'var(--surface-elevated, #f1f5f9)',
      'var(--surface-card, #f8fafc)',
      'var(--surface-card, #f8fafc)',
      'var(--surface-elevated, #f1f5f9)',
      'var(--surface-elevated, #e2e8f0)',
    ],
    grooveDark: 'var(--text-secondary, #475569)',
    grooveLight: 'var(--text-muted, #94a3b8)',
    stroke: 'var(--text-secondary, #334155)',
    seam: 'var(--text-secondary, #334155)',
    seamBevel: 'transparent',
    seamBevelOp: 0,
    rimLight: 'transparent',
    rimOp: 0,
    shadowOp: 0,
  },
};

/**
 * 通用双模无标对称鼠标 SVG 几何定义（统一 viewBox="0 0 320 510"，严格左右镜像对称 cx = 160）
 * - M01 gpw: 圆润对称模（类 GPW）
 * - M02 viper: 锋锐对称模（类毒蝰）
 */
export const MOUSE_MOLDS = {
  gpw: {
    id: 'gpw',
    code: 'M01',
    nameKey: 'mouse.moldGpwName',
    shortNameKey: 'mouse.moldGpwShort',
    descKey: 'mouse.moldGpwDesc',
    defaultName: '圆润对称模 (类 GPW)',
    defaultShortName: '圆润对称模',
    defaultDesc: '经典圆润穹顶前弧、独立分体左右键与光滑饱满的底部圆弧曲线，通用对称形态。',
    viewBox: '0 0 320 510',
    outlinePath:
      'M 160,32 C 214,32 258,58 262,110 C 264,158 260,204 260,240 C 260,276 264,314 264,358 C 264,424 218,464 160,464 C 102,464 56,424 56,358 C 56,314 60,276 60,240 C 60,204 56,158 58,110 C 62,58 106,32 160,32 Z',
    lmbPath:
      'M 158.8,32.2 C 110,32.8 72,53 64,86 C 62,128 64,178 66,216 C 66.6,224 71,228 79,228 L 158.8,228 L 158.8,162 C 146,162 143,155 143,145 L 143,97 C 143,87 146,80 158.8,80 Z',
    rmbPath:
      'M 161.2,32.2 C 210,32.8 248,53 256,86 C 258,128 256,178 254,216 C 253.4,224 249,228 241,228 L 161.2,228 L 161.2,162 C 174,162 177,155 177,145 L 177,97 C 177,87 174,80 161.2,80 Z',
    splitBevel: 'M 75,229.4 L 245,229.4',
    seams: [
      'M 64,86 C 62,128 64,178 66,216 C 66.6,224 71,228 79,228 L 241,228 C 249,228 253.4,224 254,216 C 256,178 258,128 256,86',
      'M 160,32.2 L 160,80',
      'M 160,162 L 160,228',
    ],
    outerRimLines: [
      'M 59.5,88 C 58,130 60,178 62.5,218',
      'M 260.5,88 C 262,130 260,178 257.5,218',
    ],
    bridge: null,
    wheel: { x: 146, y: 88, w: 28, h: 66, rx: 14, wellW: 34, wellH: 74, ribs: 16 },
    dpiButton: { x: 151, y: 184, w: 18, h: 30, rx: 9 },
    sideButtons: {
      side_fwd:
        'M 58.6,172 L 54.4,174.4 C 53,175.4 52.8,177.8 53,181.5 L 54.6,218 C 55,221.8 56.4,223.8 58.8,225 L 60,225.5 Z',
      side_back:
        'M 60.2,238 L 55.2,240 C 53.8,241 53.5,243.4 53.8,247.2 L 54.0,286 C 54.2,289.8 55.6,292 58.0,293.2 L 59.5,293.5 Z',
    },
    anchors: {
      lmb: { x: 108, y: 138 },
      rmb: { x: 212, y: 138 },
      middle: { x: 160, y: 121 },
      dpi: { x: 160, y: 199 },
      wheel: { x: 160, y: 192 },
      side_fwd: { x: 56, y: 198 },
      side_back: { x: 57, y: 266 },
    },
  },
  viper: {
    id: 'viper',
    code: 'M02',
    nameKey: 'mouse.moldViperName',
    shortNameKey: 'mouse.moldViperShort',
    descKey: 'mouse.moldViperDesc',
    defaultName: '锋锐对称模 (类毒蝰)',
    defaultShortName: '锋锐对称模',
    defaultDesc: '标志性居中内凹桥槽、斜切锋锐前肩与均衡收腰，干净利落的低趴对称竞技轮廓。',
    viewBox: '0 0 320 510',
    outlinePath:
      'M 160,44 L 171,44 C 173,44 174.5,42 175,36.5 C 175.5,35 176.8,35 178.5,35.8 C 206,43 236,54 256,66 C 261,69 264,74 264,84 C 264,136 259,192 259,240 C 259,278 265,312 265,354 C 265,422 220,464 160,464 C 100,464 55,422 55,354 C 55,312 61,278 61,240 C 61,192 56,136 56,84 C 56,74 59,69 64,66 C 84,54 114,43 141.5,35.8 C 143.2,35 144.5,35 145,36.5 C 145.5,42 147,44 149,44 Z',
    lmbPath:
      'M 144,36.2 C 115,43.5 85,54.5 65,66.5 C 61,70 61,80 61,96 C 61,142 64,188 66,216 C 66.8,224 71.5,228 79,228 L 158.8,228 L 158.8,168 C 146,168 143,161 143,151 L 143,100 C 143,90 146,86 148,86 L 148,44 Z',
    rmbPath:
      'M 176,36.2 C 205,43.5 235,54.5 255,66.5 C 259,70 259,80 259,96 C 259,142 256,188 254,216 C 253.2,224 248.5,228 241,228 L 161.2,228 L 161.2,168 C 174,168 177,161 177,151 L 177,100 C 177,90 174,86 172,86 L 172,44 Z',
    splitBevel: 'M 75,229.4 L 245,229.4',
    seams: [
      'M 61,74 C 61,132 64,188 66,216 C 66.8,224 71.5,228 79,228 L 241,228 C 248.5,228 253.2,224 254,216 C 256,188 259,132 259,74',
      'M 148,44 L 148,86',
      'M 172,44 L 172,86',
      'M 160,168 L 160,228',
    ],
    outerRimLines: [
      'M 58.2,78 C 58.2,134 61.5,188 63.8,218',
      'M 261.8,78 C 261.8,134 258.5,188 256.2,218',
    ],
    bridge: { x: 148.8, y: 44.5, w: 22.4, h: 41.5, rx: 3 },
    wheel: { x: 146, y: 92, w: 28, h: 72, rx: 14, wellW: 34, wellH: 80, ribs: 18 },
    dpiButton: { x: 151, y: 186, w: 18, h: 28, rx: 9 },
    sideButtons: {
      side_fwd:
        'M 59.5,174 L 55,176 C 53.8,177 53.5,179.4 53.8,183 L 55.6,220 C 56,223.5 57.5,225.2 59.8,226 L 61,226 Z',
      side_back:
        'M 61.2,238 L 56.2,240 C 55,241 54.8,243.4 55,247 L 54.2,286 C 54.4,289.5 56,291.5 58.4,292.5 L 59.8,292.8 Z',
    },
    anchors: {
      lmb: { x: 104, y: 142 },
      rmb: { x: 216, y: 142 },
      middle: { x: 160, y: 128 },
      dpi: { x: 160, y: 200 },
      wheel: { x: 160, y: 196 },
      side_fwd: { x: 57, y: 200 },
      side_back: { x: 58, y: 266 },
    },
  },
};

export const MOUSE_MOLD_LIST = [MOUSE_MOLDS.gpw, MOUSE_MOLDS.viper];

/**
 * 型号专属展示模具映射表（支持按产品名关键词与常见 PID 自动匹配对应模具轮廓）
 * - A5 / A7 / G3 系列 -> gpw (M01 圆润对称模)
 * - K7 / K5 / R7 / V7 / L7 / M7 系列 -> viper (M02 锋锐对称模)
 */
export const MODEL_MOUSE_VISUAL_OVERRIDES = {
  // GPW 圆润对称模系列
  'a5 v3 ultra+': { moldId: 'gpw' },
  'a5 v3 ultra': { moldId: 'gpw' },
  'a5 v3 pro': { moldId: 'gpw' },
  'a5 v3': { moldId: 'gpw' },
  'a5 ultra': { moldId: 'gpw' },
  'a5 pro': { moldId: 'gpw' },
  a5: { moldId: 'gpw' },
  'a7 v3': { moldId: 'gpw' },
  'a7 magnetic': { moldId: 'gpw' },
  a7: { moldId: 'gpw' },
  'g3 v3': { moldId: 'gpw' },
  'g3 s': { moldId: 'gpw' },
  g3: { moldId: 'gpw' },
  // 锋锐对称模系列（类毒蝰）
  'k7 v2 ultra+': { moldId: 'viper' },
  'k7 v2 ultra': { moldId: 'viper' },
  'k7 v2 pro': { moldId: 'viper' },
  k7: { moldId: 'viper' },
  'k5 v2': { moldId: 'viper' },
  k5: { moldId: 'viper' },
  'r7 ultra': { moldId: 'viper' },
  r7: { moldId: 'viper' },
  'v7 pro': { moldId: 'viper' },
  v7: { moldId: 'viper' },
  l7: { moldId: 'viper' },
  m7: { moldId: 'viper' },
};

export const MOUSE_PID_TO_MOLD = {
  0x1014: 'gpw', // A5 V3 Ultra+ 8K 接收器
  0x1018: 'gpw',
  0x4026: 'gpw', // A5 V3 Ultra+ 有线
  0x4034: 'gpw',
  0x4042: 'gpw',
  0x4035: 'gpw',
  0x4030: 'gpw', // A7 V3 系列
  0x4031: 'gpw',
  0x4032: 'gpw',
  0x403d: 'gpw',
  0x4033: 'gpw',
  0x403a: 'gpw',
  0x403f: 'gpw',
  0x4029: 'gpw', // G3 V3 / G3 S
  0x4041: 'gpw',
  0x101c: 'viper', // K5 V2 接收器
  0x1016: 'viper', // V7 接收器
  0x403b: 'viper', // K7 V2 系列
  0x4027: 'viper',
  0x403c: 'viper',
  0x4028: 'viper',
  0x4040: 'viper', // K5 V2 系列
  0x4037: 'viper',
  0x4038: 'viper',
  0x4036: 'viper', // R7 Ultra
  0x402a: 'viper', // V7 / V7 Pro
  0x403e: 'viper',
};

export function normalizeMouseMoldId(rawId) {
  if (rawId && Object.prototype.hasOwnProperty.call(MOUSE_MOLDS, rawId)) {
    return rawId;
  }
  return DEFAULT_MOUSE_MOLD_ID;
}

export function getStoredMouseMoldOverride() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved = window.localStorage.getItem(MOUSE_MOLD_STORAGE_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(MOUSE_MOLDS, saved)) {
      return saved;
    }
    return null;
  } catch {
    return null;
  }
}

export function getSelectedMouseMoldId() {
  return getStoredMouseMoldOverride() || DEFAULT_MOUSE_MOLD_ID;
}

export function setSelectedMouseMoldId(moldId) {
  const normalized = normalizeMouseMoldId(moldId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MOUSE_MOLD_STORAGE_KEY, normalized);
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent(MOUSE_MOLD_CHANGE_EVENT, { detail: { moldId: normalized } })
      );
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
  return normalized;
}

export function inferDefaultMoldForMouse({ modelId = null, productName = '', productId = null } = {}) {
  const normModelKey = String(modelId || '').trim().toLowerCase();
  const normProd = String(productName || '').trim().toLowerCase();

  // 按键长降序匹配，避免短前缀抢先命中
  const entries = Object.entries(MODEL_MOUSE_VISUAL_OVERRIDES).sort(
    (a, b) => b[0].length - a[0].length
  );

  if (normModelKey && MODEL_MOUSE_VISUAL_OVERRIDES[normModelKey]) {
    return MODEL_MOUSE_VISUAL_OVERRIDES[normModelKey];
  }
  for (const [k, val] of entries) {
    const tokenRe = new RegExp(`(?:^|[\\s_-])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[\\s_+\\-])`, 'i');
    if ((normProd && tokenRe.test(normProd)) || (normModelKey && tokenRe.test(normModelKey))) {
      return val;
    }
  }
  const numericPid = typeof productId === 'number' ? productId : Number(productId);
  if (Number.isFinite(numericPid) && MOUSE_PID_TO_MOLD[numericPid]) {
    return { moldId: MOUSE_PID_TO_MOLD[numericPid] };
  }
  return null;
}

export function resolveMouseVisual({
  modelId = null,
  productName = '',
  productId = null,
  selectedMoldId = null,
} = {}) {
  const override = inferDefaultMoldForMouse({ modelId, productName, productId });
  const storedOverride = getStoredMouseMoldOverride();

  const resolvedMoldId = normalizeMouseMoldId(
    selectedMoldId || storedOverride || override?.moldId || DEFAULT_MOUSE_MOLD_ID
  );

  return {
    moldId: resolvedMoldId,
    mold: MOUSE_MOLDS[resolvedMoldId] || MOUSE_MOLDS[DEFAULT_MOUSE_MOLD_ID],
    modelDefaultMoldId: normalizeMouseMoldId(override?.moldId || DEFAULT_MOUSE_MOLD_ID),
    showcaseImageUrl: override?.showcaseImageUrl || null,
    lineartImageUrl: override?.lineartImageUrl || null,
    hasModelOverride: Boolean(override),
  };
}

export function useMouseMoldPreference({ modelId = null, productName = '', productId = null } = {}) {
  const modelDefault = inferDefaultMoldForMouse({ modelId, productName, productId })?.moldId || DEFAULT_MOUSE_MOLD_ID;
  const [storedMoldId, setStoredMoldId] = useState(() => getStoredMouseMoldOverride());

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onCustomChange = (evt) => {
      const next = evt?.detail?.moldId ?? getStoredMouseMoldOverride();
      setStoredMoldId(next && Object.prototype.hasOwnProperty.call(MOUSE_MOLDS, next) ? next : null);
    };
    const onStorage = (evt) => {
      if (evt.key === MOUSE_MOLD_STORAGE_KEY) {
        const next = evt.newValue;
        setStoredMoldId(next && Object.prototype.hasOwnProperty.call(MOUSE_MOLDS, next) ? next : null);
      }
    };
    window.addEventListener(MOUSE_MOLD_CHANGE_EVENT, onCustomChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(MOUSE_MOLD_CHANGE_EVENT, onCustomChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setMoldId = useCallback((nextId) => {
    const normalized = setSelectedMouseMoldId(nextId);
    setStoredMoldId(normalized);
  }, []);

  const effectiveMoldId = normalizeMouseMoldId(storedMoldId || modelDefault);

  return {
    moldId: effectiveMoldId,
    isUserOverridden: Boolean(storedMoldId),
    modelDefaultMoldId: normalizeMouseMoldId(modelDefault),
    mold: MOUSE_MOLDS[effectiveMoldId] || MOUSE_MOLDS[DEFAULT_MOUSE_MOLD_ID],
    molds: MOUSE_MOLD_LIST,
    setMoldId,
  };
}

export const MOUSE_BUTTON_INDEX_TO_ZONE = {
  0: 'lmb',
  1: 'rmb',
  2: 'middle',
  3: 'side_fwd',
  4: 'side_back',
  5: 'dpi',
};

export const MOUSE_ZONE_TO_BUTTON_INDEX = {
  lmb: 0,
  rmb: 1,
  middle: 2,
  side_fwd: 3,
  side_back: 4,
  dpi: 5,
};
