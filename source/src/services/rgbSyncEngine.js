/**
 * OpenFlux Hub 多品牌神光同步引擎 (Multi-Brand RGB Sync Engine v2)
 *
 * 架构设计：
 * - 跨品牌统一抽象层 + 2D 虚拟桌面空间坐标采样（支持可选接入开源 OpenRGB SDK Server）
 * - 常驻多图层自由变换（拖拽 / 缩放 / 旋转）+ 场景联动提醒 + 独占租约与退出自动恢复板载
 * - 灯光聚合叠加、18 种音乐律动光场与低延迟统一播控
 *
 * 能力接入：
 * - 自动发现并接管 CapabilityBus 上注册了 `cap:rgb.live-frame@1` 的全部真机外设（星闪 / 迈从 / 后续社区品牌）
 * - 内置多品牌模拟外设适配器（GT 75 / MagDock 底座），并按已启用生态插件动态追加 OpenRGB / Chroma / WLED 演示外设
 */

import { capabilityBus } from '../shell/CapabilityBus.js';
import { resolveRgbDeviceGeometry } from './rgbDeviceLayouts.js';
import {
  MEDIA_FIT_OPTIONS,
  MEDIA_MOTION_OPTIONS,
  MEDIA_PERSIST_MAX_DATAURL_LEN,
  hydrateMediaAssetFromStore,
  pruneOrphanMediaBlobs,
  sampleMediaAssetAt,
} from './rgbMediaDecoder.js';
import {
  evaluateProceduralSpecAt,
  sanitizeProceduralSpec,
} from './proceduralEffectEngine.js';
import {
  getDeviceGifOverlayMeta,
  sampleDeviceGifOverlayFrame,
} from './gifLightingBridge.js';

export { MEDIA_FIT_OPTIONS, MEDIA_MOTION_OPTIONS };

export const RGB_SYNC_CAPABILITY_ID = 'cap:rgb.live-frame@1';
export const RGB_SYNC_LEASE_OWNER = 'hub-rgb-sync';
export const MAX_CUSTOM_SCENES = 30;
export const MAX_COLOR_STOPS = 7;
export const MAX_EFFECT_LAYERS = 10;
export const INFINITE_CANVAS_MIN_ZOOM = 0.25;
export const INFINITE_CANVAS_MAX_ZOOM = 3.0;
export const DEFAULT_CANVAS_VIEWPORT = Object.freeze({ zoom: 0.92, panX: 0, panY: 0 });
const STORAGE_KEY = 'openflux_rgb_sync_state_v2';
const LEGACY_STORAGE_KEY = 'openflux_rgb_sync_state_v1';

/**
 * 归一化无限画布视角参数（缩放 0.25~3.0，平移有限浮点像素）
 */
export function normalizeCanvasViewport(raw = null) {
  const zRaw = Number(raw?.zoom);
  const pxRaw = Number(raw?.panX);
  const pyRaw = Number(raw?.panY);
  return {
    zoom: Number(
      clamp(Number.isFinite(zRaw) ? zRaw : DEFAULT_CANVAS_VIEWPORT.zoom, INFINITE_CANVAS_MIN_ZOOM, INFINITE_CANVAS_MAX_ZOOM).toFixed(4)
    ),
    panX: Number((Number.isFinite(pxRaw) ? pxRaw : 0).toFixed(2)),
    panY: Number((Number.isFinite(pyRaw) ? pyRaw : 0).toFixed(2)),
  };
}

/**
 * 以指定鼠标像素坐标为锚点计算无限画布缩放后的新视角
 */
export function computeZoomAtCursor({ viewport, cursorX, cursorY, viewWidth, viewHeight, nextZoom }) {
  const safeW = Math.max(1, Number(viewWidth) || 1);
  const safeH = Math.max(1, Number(viewHeight) || 1);
  const z0 = clamp(
    Number.isFinite(Number(viewport?.zoom)) ? Number(viewport.zoom) : DEFAULT_CANVAS_VIEWPORT.zoom,
    INFINITE_CANVAS_MIN_ZOOM,
    INFINITE_CANVAS_MAX_ZOOM
  );
  const panX0 = Number.isFinite(Number(viewport?.panX)) ? Number(viewport.panX) : 0;
  const panY0 = Number.isFinite(Number(viewport?.panY)) ? Number(viewport.panY) : 0;
  const z1 = clamp(
    Number.isFinite(Number(nextZoom)) ? Number(nextZoom) : z0,
    INFINITE_CANVAS_MIN_ZOOM,
    INFINITE_CANVAS_MAX_ZOOM
  );

  const originX0 = safeW / 2 + panX0 - (safeW * z0) / 2;
  const originY0 = safeH / 2 + panY0 - (safeH * z0) / 2;
  const cx = Number.isFinite(Number(cursorX)) ? Number(cursorX) : safeW / 2;
  const cy = Number.isFinite(Number(cursorY)) ? Number(cursorY) : safeH / 2;

  const wu = (cx - originX0) / Math.max(1, safeW * z0);
  const wv = (cy - originY0) / Math.max(1, safeH * z0);

  return {
    zoom: Number(z1.toFixed(4)),
    panX: Number((cx - safeW / 2 + (0.5 - wu) * (safeW * z1)).toFixed(2)),
    panY: Number((cy - safeH / 2 + (0.5 - wv) * (safeH * z1)).toFixed(2)),
  };
}

/**
 * 对数频带 FFT + 滑动 AGC 自动增益 + 低频鼓点瞬态检测（纯函数，可直接单测）
 */
export function computeLogSpectrumAndBeat(rawBins, prevBands, agcState = null, options = {}) {
  const bandCount = Math.max(4, Number(options.bandCount) || (prevBands?.length || 16));
  const sens = clamp(Number(options.sensitivity ?? 100) / 100, 0.3, 2.5);
  const sampleRate = Math.max(8000, Number(options.sampleRate) || 48000);
  const binLen = rawBins && rawBins.length ? rawBins.length : 0;
  const fftSize = Math.max(2, Number(options.fftSize) || binLen * 2);
  const hzPerBin = sampleRate / fftSize;

  const out = new Float32Array(bandCount);
  if (binLen === 0) {
    return {
      bands: out,
      beatPulse: 0,
      agcState: { peak: 0.28, bassAvg: 0.14 },
    };
  }

  const fMin = 40;
  const fMax = Math.min(14000, sampleRate * 0.45);
  const logRatio = fMax / fMin;
  const rawEnergies = new Float32Array(bandCount);
  let framePeak = 0;

  for (let b = 0; b < bandCount; b += 1) {
    const f0 = fMin * Math.pow(logRatio, b / bandCount);
    const f1 = fMin * Math.pow(logRatio, (b + 1) / bandCount);
    const i0 = clamp(Math.floor(f0 / hzPerBin), 0, binLen - 1);
    const i1 = clamp(Math.max(i0 + 1, Math.ceil(f1 / hzPerBin)), i0 + 1, binLen);
    let sum = 0;
    for (let k = i0; k < i1; k += 1) {
      sum += rawBins[k] || 0;
    }
    const e = sum / Math.max(1, i1 - i0) / 255;
    rawEnergies[b] = e;
    if (e > framePeak) framePeak = e;
  }

  const prevPeak = Number.isFinite(Number(agcState?.peak)) ? Number(agcState.peak) : 0.28;
  const profile = options.profile === 'soft' || options.profile === 'intense' ? options.profile : 'standard';
  const smoothingPct = clamp(Number(options.smoothing ?? 45), 0, 95) / 100;
  const peakDecay = profile === 'intense' ? 0.972 : profile === 'soft' ? 0.992 : 0.985;
  const nextPeak = Math.max(0.18, framePeak, prevPeak * peakDecay);
  const curveExp = profile === 'intense' ? 1.35 : profile === 'soft' ? 0.78 : 1.0;
  const baseAttack = profile === 'intense' ? 0.88 : profile === 'soft' ? 0.48 : 0.78;
  const baseRelease = profile === 'intense' ? 0.42 : profile === 'soft' ? 0.14 : 0.24;
  const inertia = 1 - smoothingPct * 0.65;
  const attack = clamp(baseAttack * inertia, 0.12, 0.95);
  const release = clamp(baseRelease * inertia, 0.05, 0.8);
  const beatMult = profile === 'intense' ? 1.16 : profile === 'soft' ? 1.48 : 1.28;
  const beatGain = profile === 'intense' ? 2.6 : profile === 'soft' ? 1.4 : 2.1;

  let bassNow = 0;
  const bassBins = Math.min(4, bandCount);

  for (let b = 0; b < bandCount; b += 1) {
    const rawNorm = clamp((rawEnergies[b] / nextPeak) * sens, 0, 1);
    const normalized = Math.pow(rawNorm, curveExp);
    const prev = prevBands && b < prevBands.length ? Number(prevBands[b]) || 0 : 0;
    const rate = normalized > prev ? attack : release;
    out[b] = prev * (1 - rate) + normalized * rate;
    if (b < bassBins) bassNow += normalized;
  }
  bassNow /= Math.max(1, bassBins);

  const prevBassAvg = Number.isFinite(Number(agcState?.bassAvg)) ? Number(agcState.bassAvg) : 0.14;
  const nextBassAvg = prevBassAvg * 0.92 + bassNow * 0.08;
  const beatPulse = bassNow > Math.max(0.22, nextBassAvg * beatMult)
    ? clamp((bassNow - nextBassAvg) * beatGain, 0, 1)
    : 0;

  return {
    bands: out,
    beatPulse,
    agcState: { peak: nextPeak, bassAvg: nextBassAvg },
  };
}

/**
 * 按设备 maxFps 独立判断是否到达下一次推流时间窗（避免 2.4G 设备阻塞有线/OpenRGB 设备）
 */
export function shouldDispatchDeviceFrame(nowMs, lastPushMs, maxFps) {
  const safeFps = clamp(Number(maxFps) || 24, 5, 60);
  const minIntervalMs = Math.max(16, Math.round(1000 / safeFps));
  const elapsed = (Number(nowMs) || 0) - (Number(lastPushMs) || 0);
  return elapsed >= minIntervalMs;
}

export function resolveEffectiveDevicePushFps(deviceMaxFps, gameGuardState) {
  const base = Math.max(1, Number(deviceMaxFps) || 24);
  if (gameGuardState?.active && gameGuardState?.lowOverhead) {
    return Math.min(base, 15);
  }
  return base;
}

/**
 * 依据几何真实长宽比（naturalAspect）锁定设备矩形，保证 1U 键帽恒为 1:1 正方形
 */
export function resolveAspectLockedDeviceRect(rect, geo, stageAspect = 1.6) {
  if (!rect || typeof rect !== 'object') {
    return { x: 0.2, y: 0.3, w: 0.38, h: 0.24, rotation: 0 };
  }
  const natAspect = Number(geo?.naturalAspect);
  if (!(natAspect > 0)) {
    return { rotation: 0, ...rect };
  }
  const safeStageAspect = clamp(Number(stageAspect) || 1.6, 0.4, 4.0);
  const w = Math.max(0.04, Number(rect.w) || 0.36);
  const h0 = Math.max(0.02, Number(rect.h) || 0.24);
  const cx = (Number(rect.x) || 0) + w / 2;
  const cy = (Number(rect.y) || 0) + h0 / 2;
  const h = Number(((w * safeStageAspect) / natAspect).toFixed(4));
  return {
    rotation: 0,
    ...rect,
    x: Number((cx - w / 2).toFixed(4)),
    y: Number((cy - h / 2).toFixed(4)),
    w: Number(w.toFixed(4)),
    h,
  };
}

/**
 * 过滤不应触发按键光效涟漪的修饰键、控制键与空格抓手键
 */
export function shouldIgnoreKeydownForRgbRipple(event) {
  if (!event) return true;
  if (event.ctrlKey || event.altKey || event.metaKey) return true;
  const key = String(event.key || '');
  if (['Control', 'Alt', 'Shift', 'Meta', 'Escape', 'Tab', 'CapsLock', ' '].includes(key)) {
    return true;
  }
  if (event.code === 'Space') return true;
  return false;
}

function extractDeviceRectMap(devicePrefs = {}) {
  const out = {};
  if (!devicePrefs || typeof devicePrefs !== 'object') return out;
  for (const [id, pref] of Object.entries(devicePrefs)) {
    if (pref && pref.rect && typeof pref.rect === 'object') {
      out[id] = { rotation: 0, ...pref.rect };
    }
  }
  return out;
}

function applySceneDeviceRects(currentPrefs = {}, sceneDeviceRects = null) {
  const nextPrefs = {};
  const sourcePrefs = currentPrefs && typeof currentPrefs === 'object' ? currentPrefs : {};
  const hasSavedMap = sceneDeviceRects && typeof sceneDeviceRects === 'object';
  for (const [id, pref] of Object.entries(sourcePrefs)) {
    if (!pref || typeof pref !== 'object') continue;
    const cleaned = { ...pref };
    if (hasSavedMap) {
      if (sceneDeviceRects[id]) {
        cleaned.rect = { rotation: 0, ...sceneDeviceRects[id] };
      } else {
        delete cleaned.rect;
      }
    }
    nextPrefs[id] = cleaned;
  }
  if (hasSavedMap) {
    for (const [id, rect] of Object.entries(sceneDeviceRects)) {
      if (!nextPrefs[id] && rect && typeof rect === 'object') {
        nextPrefs[id] = { rect: { rotation: 0, ...rect } };
      }
    }
  }
  return nextPrefs;
}

export const CUSTOM_SHADER_PATTERNS = Object.freeze([
  { value: 'linear', label: '线性流光' },
  { value: 'radial', label: '径向脉冲' },
  { value: 'conic', label: '旋涡光轮' },
  { value: 'plasma', label: '流体波纹' },
  { value: 'checker', label: '霓虹光格' },
]);

export const RGB_SYNC_EFFECTS = Object.freeze([
  {
    id: 'steady',
    label: '常亮',
    shortLabel: '常亮',
    category: 'resident',
    group: 'basic',
    description: '纯色恒亮、线性渐变或径向渐变静态氛围光',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: false,
  },
  {
    id: 'breathing',
    label: '呼吸',
    shortLabel: '呼吸',
    category: 'resident',
    group: 'basic',
    description: '舒缓正弦呼吸明暗交替，支持单色、多色与七彩循环',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'aurora',
    label: '极光',
    shortLabel: '极光',
    category: 'resident',
    group: 'vivid',
    description: '二维流体干涉渐变极光，柔和过渡适合长时间桌面氛围',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'expansion',
    label: '中心扩散',
    shortLabel: '扩散',
    category: 'resident',
    group: 'basic',
    description: '自图层中心向外或向内放射同心光环，跨外设连贯传递',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'wave',
    label: '波浪',
    shortLabel: '波浪',
    category: 'resident',
    group: 'basic',
    description: '跨设备 2D 空间连续流淌的多彩光浪，支持多方向与自定义色带',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'rainbow',
    label: '七彩循环',
    shortLabel: '七彩',
    category: 'resident',
    group: 'basic',
    description: '全设备同频光谱色相平滑旋转循环',
    supportsDirection: false,
    supportsColorMode: false,
    supportsSpeed: true,
  },
  {
    id: 'time-cycle',
    label: '时间循环',
    shortLabel: '时序',
    category: 'resident',
    group: 'basic',
    description: '随系统时间或 0-23 时轴平滑演变晨曦、日间、黄昏与深空光色',
    supportsDirection: false,
    supportsColorMode: false,
    supportsSpeed: false,
  },
  {
    id: 'music',
    label: '音乐律动',
    shortLabel: '律动',
    category: 'resident',
    group: 'creative',
    description: '14 种对数频谱能量光场，支持真实系统音频或内置模拟律动',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'screen',
    label: '屏幕取样',
    shortLabel: '屏光',
    category: 'resident',
    group: 'creative',
    description: '实时采集屏幕画面色彩投射至多品牌桌面外设，支持 5 种取色区域',
    supportsDirection: false,
    supportsColorMode: false,
    supportsSpeed: false,
  },
  {
    id: 'cyber-neon',
    label: '赛博霓虹',
    shortLabel: '霓虹',
    category: 'resident',
    group: 'vivid',
    description: '双波峰霓虹洋红/青电扫描光带，叠加细密复古扫描线质感',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'lava',
    label: '熔岩流动',
    shortLabel: '熔岩',
    category: 'resident',
    group: 'vivid',
    description: '三阶域扭曲有机流体岩浆光场，呈现缓慢沸腾的炽热脉络',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'nebula',
    label: '星云涡旋',
    shortLabel: '星云',
    category: 'resident',
    group: 'vivid',
    description: '极坐标三臂旋涡星云光晕，中心柔亮向外深邃渐变',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'meteor',
    label: '流星雨',
    shortLabel: '流星',
    category: 'resident',
    group: 'vivid',
    description: '多道斜向/水平高速光轨与指数渐隐尾迹，适合叠加作亮点层',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'starfield',
    label: '星空闪烁',
    shortLabel: '星空',
    category: 'resident',
    group: 'vivid',
    description: '低照度深空底色上随机错相呼吸闪烁的星辰光点',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'fire',
    label: '烈焰跃动',
    shortLabel: '烈焰',
    category: 'resident',
    group: 'vivid',
    description: '自下而上升腾跃动的火焰湍流光场，底部炽亮顶部渐隐',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'rain-ripple',
    label: '雨滴涟漪',
    shortLabel: '雨滴',
    category: 'resident',
    group: 'vivid',
    description: '错落周期性雨滴在画布激起的同心柔和涟漪波环',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'radar',
    label: '雷达扫描',
    shortLabel: '雷达',
    category: 'resident',
    group: 'vivid',
    description: '旋转光束扇面配渐隐余晖与微弱同心刻度环',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'custom-shader',
    label: '自定义特效',
    shortLabel: '自定义',
    category: 'resident',
    group: 'creative',
    description: '自由组合形态、角度、密度、柔和度与 2-7 色标构建专属叠加层',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'media',
    label: '动图 / 图片',
    shortLabel: '媒体',
    category: 'resident',
    group: 'creative',
    description: '导入 GIF 动图或静态图片作为动态特效叠加层，实时同步至真机 LED',
    supportsDirection: false,
    supportsColorMode: false,
    supportsSpeed: false,
  },
  {
    id: 'sakura-drift',
    label: '随樱花起舞',
    shortLabel: '樱花',
    category: 'resident',
    group: 'art',
    description: '暗玫瑰夜色上斜向飘落的粉白花瓣光晕与柔和月光底色',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'heartbeat-bloom',
    label: '心动序曲',
    shortLabel: '心动',
    category: 'resident',
    group: 'art',
    description: '自中心向外双搏绽放的柔粉暖金心形脉动光环',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'ink-jiangnan',
    label: '墨染江南',
    shortLabel: '江南',
    category: 'resident',
    group: 'art',
    description: '水墨晕染般缓缓流动的天青、月白与云雾层次光感',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'frost-tide',
    label: '霜境寒潮',
    shortLabel: '霜境',
    category: 'resident',
    group: 'art',
    description: '冰川裂纹质感与冷蓝寒霜波浪交错流淌的清透光场',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'dual-slash',
    label: '裂空双斩',
    shortLabel: '双斩',
    category: 'resident',
    group: 'art',
    description: '交叉斜贯画布的青蓝与洋红双色刀锋弧光轨迹',
    supportsDirection: true,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'prism-triangle',
    label: '疾速三角',
    shortLabel: '三角',
    category: 'resident',
    group: 'art',
    description: '蓝紫霓虹空间中高速穿梭脉动的几何三角光环',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'blue-rose',
    label: '蓝色蔷薇',
    shortLabel: '蔷薇',
    category: 'resident',
    group: 'art',
    description: '极坐标层叠花瓣般缓慢旋开绽放的深邃蔚蓝蔷薇光晕',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'ember-cat',
    label: '灵焰暖炉',
    shortLabel: '暖炉',
    category: 'resident',
    group: 'art',
    description: '壁炉炭火般温暖跃动的赤金余烬与柔和闪烁光斑',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
  {
    id: 'ai-procedural',
    label: 'AI 自创动效',
    shortLabel: 'AI动效',
    category: 'resident',
    group: 'creative',
    description: '由 AI 或 MCP 以纯声明式原语组合生成的自定义单图层动态灯效',
    supportsDirection: false,
    supportsColorMode: true,
    supportsSpeed: true,
  },
]);

export const RGB_EFFECT_PREVIEW_GRADIENTS = Object.freeze({
  steady: 'linear-gradient(135deg,#0EA5E9,#38BDF8,#BAE6FD)',
  breathing: 'linear-gradient(135deg,#1E1B4B,#6366F1,#A5B4FC)',
  aurora: 'linear-gradient(135deg,#020617,#10B981,#3B82F6,#A855F7)',
  expansion: 'radial-gradient(circle,#F472B6,#6366F1,#0F172A)',
  wave: 'linear-gradient(90deg,#FF3B30,#FFD42B,#22C55E,#00E5FF,#A855F7)',
  rainbow: 'linear-gradient(135deg,#EF4444,#F59E0B,#22C55E,#0EA5E9,#A855F7)',
  'time-cycle': 'linear-gradient(135deg,#1E3A8A,#FB7185,#F97316,#38BDF8)',
  music: 'linear-gradient(0deg,#EF4444,#A855F7,#0EA5E9)',
  screen: 'linear-gradient(135deg,#0F172A,#06B6D4,#22C55E,#F59E0B)',
  'cyber-neon': 'linear-gradient(135deg,#FF0080,#7928CA,#00E5FF)',
  lava: 'linear-gradient(135deg,#2B000A,#DC2626,#F97316,#FDE047)',
  nebula: 'linear-gradient(135deg,#1E1B4B,#7C3AED,#EC4899,#38BDF8)',
  meteor: 'linear-gradient(135deg,#020617,#0EA5E9,#C4B5FD)',
  starfield: 'radial-gradient(circle,#BAE6FD,#1E1B4B,#020617)',
  fire: 'linear-gradient(0deg,#FEF9C3,#F97316,#B91C1C,#1A0200)',
  'rain-ripple': 'linear-gradient(135deg,#020617,#0284C7,#67E8F9)',
  radar: 'conic-gradient(#064E3B,#10B981,#6EE7B7,#064E3B)',
  'custom-shader': 'linear-gradient(135deg,#22D3EE,#8B5CF6,#EC4899)',
  media: 'linear-gradient(135deg,#334155,#6366F1,#EC4899)',
  'sakura-drift': 'linear-gradient(135deg,#2E0B1F,#F472B6,#FCE7F3)',
  'heartbeat-bloom': 'linear-gradient(135deg,#2A0A1E,#FB7185,#FDE047)',
  'ink-jiangnan': 'linear-gradient(135deg,#082F49,#38BDF8,#E0F2FE)',
  'frost-tide': 'linear-gradient(135deg,#0B172A,#0EA5E9,#E0F2FE)',
  'dual-slash': 'linear-gradient(135deg,#00E5FF,#1E1B4B,#EC4899)',
  'prism-triangle': 'linear-gradient(135deg,#1D4ED8,#38BDF8,#A855F7)',
  'blue-rose': 'linear-gradient(135deg,#020617,#1D4ED8,#60A5FA)',
  'ember-cat': 'linear-gradient(135deg,#2B0900,#EA580C,#FACC15)',
  'ai-procedural': 'linear-gradient(135deg,#0B1026,#06B6D4,#8B5CF6,#EC4899)',
});

export const MUSIC_STYLE_OPTIONS = Object.freeze([
  { value: 'mirror-bars', label: '居中镜像' },
  { value: 'vu-meter', label: '电平表' },
  { value: 'bass-fire', label: '低音烈焰' },
  { value: 'aurora-audio', label: '声浪极光' },
  { value: 'spectrum', label: '频谱' },
  { value: 'expand', label: '膨胀' },
  { value: 'heart', label: '爱心' },
  { value: 'star', label: '星星' },
  { value: 'ripple', label: '涟漪' },
  { value: 'wave', label: '波动' },
  { value: 'current', label: '电流' },
  { value: 'laser', label: '激光' },
  { value: 'neon', label: '霓虹' },
  { value: 'pulse', label: '律动' },
  { value: 'track', label: '跑道' },
  { value: 'stream', label: '流光' },
  { value: 'spotlight', label: '聚光' },
  { value: 'matrix', label: '矩阵' },
]);

export const MUSIC_PROFILE_OPTIONS = Object.freeze([
  { value: 'soft', label: '柔和' },
  { value: 'standard', label: '标准' },
  { value: 'intense', label: '强烈' },
]);

/**
 * 纯函数单层饱和度调节（0% 灰度 / 100% 原色 / 150% 高饱和）
 */
export function applySaturationToRgb(rgb, saturationPct = 100) {
  if (!Array.isArray(rgb) || rgb.length < 3) return [0, 0, 0];
  const sat = clamp(Number(saturationPct ?? 100), 0, 150) / 100;
  if (Math.abs(sat - 1) < 0.005) return [clampByte(rgb[0]), clampByte(rgb[1]), clampByte(rgb[2])];
  const luma = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return [
    clampByte(luma + (rgb[0] - luma) * sat),
    clampByte(luma + (rgb[1] - luma) * sat),
    clampByte(luma + (rgb[2] - luma) * sat),
  ];
}

export const COLOR_CHANNEL_ORDERS = Object.freeze(['RGB', 'GRB', 'BGR', 'RBG', 'GBR', 'BRG']);

export const COLOR_CALIBRATION_PRESETS = Object.freeze([
  { id: 'default', label: '默认', vibrance: 0, rGain: 100, gGain: 100, bGain: 100, darkCorrection: false },
  { id: 'vivid', label: '更鲜艳', vibrance: 45, rGain: 100, gGain: 100, bGain: 100, darkCorrection: true },
  { id: 'warm', label: '偏暖', vibrance: 10, rGain: 100, gGain: 92, bGain: 78, darkCorrection: false },
  { id: 'cool', label: '偏冷', vibrance: 10, rGain: 84, gGain: 96, bGain: 100, darkCorrection: false },
  { id: 'eye-care', label: '护眼暖光', vibrance: 0, rGain: 100, gGain: 86, bGain: 66, darkCorrection: true },
]);

export const CALIBRATION_TEST_COLORS = Object.freeze([
  { id: 'white', label: '白', hex: '#FFFFFF' },
  { id: 'red', label: '红', hex: '#FF0000' },
  { id: 'green', label: '绿', hex: '#00FF00' },
  { id: 'blue', label: '蓝', hex: '#0000FF' },
  { id: 'yellow', label: '黄', hex: '#FFFF00' },
  { id: 'purple', label: '紫', hex: '#FF00FF' },
]);

export function createDefaultColorCalibration() {
  return {
    channelOrder: 'RGB',
    vibrance: 0,
    rGain: 100,
    gGain: 100,
    bGain: 100,
    darkCorrection: false,
  };
}

/**
 * 纯函数颜色校正（Gamma 暗部压制 + 鲜艳度保护白平衡 + R/G/B 增益 + 通道重排 + 推纯色校色覆盖）
 */
export function applyColorCalibration(rgbFrame, calibration = null, testColorHex = null) {
  if (!(rgbFrame instanceof Uint8Array) || rgbFrame.length === 0) return rgbFrame;
  const cal = calibration || createDefaultColorCalibration();
  const order = COLOR_CHANNEL_ORDERS.includes(cal.channelOrder) ? cal.channelOrder : 'RGB';
  const vibrance = clamp(Number(cal.vibrance ?? 0), 0, 100) / 100;
  const rGain = clamp(Number(cal.rGain ?? 100), 0, 150) / 100;
  const gGain = clamp(Number(cal.gGain ?? 100), 0, 150) / 100;
  const bGain = clamp(Number(cal.bGain ?? 100), 0, 150) / 100;
  const darkCorrection = Boolean(cal.darkCorrection);
  const testRgb =
    typeof testColorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(testColorHex)
      ? hexToRgb(testColorHex)
      : null;

  const isIdentity =
    !testRgb &&
    order === 'RGB' &&
    vibrance === 0 &&
    rGain === 1 &&
    gGain === 1 &&
    bGain === 1 &&
    !darkCorrection;
  if (isIdentity) return rgbFrame;

  const out = new Uint8Array(rgbFrame.length);
  for (let i = 0; i + 2 < rgbFrame.length; i += 3) {
    let r = testRgb ? testRgb[0] : rgbFrame[i];
    let g = testRgb ? testRgb[1] : rgbFrame[i + 1];
    let b = testRgb ? testRgb[2] : rgbFrame[i + 2];

    if (darkCorrection && !testRgb) {
      r = Math.pow(r / 255, 1.85) * 255;
      g = Math.pow(g / 255, 1.85) * 255;
      b = Math.pow(b / 255, 1.85) * 255;
    }

    if (vibrance > 0 && !testRgb) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC > minC) {
        const avg = (r + g + b) / 3;
        const sat = (maxC - minC) / Math.max(1, maxC);
        const boost = 1 + vibrance * (1 - sat * 0.5) * 0.75;
        r = avg + (r - avg) * boost;
        g = avg + (g - avg) * boost;
        b = avg + (b - avg) * boost;
      }
    }

    r = clampByte(r * rGain);
    g = clampByte(g * gGain);
    b = clampByte(b * bGain);

    if (order === 'GRB') {
      out[i] = g; out[i + 1] = r; out[i + 2] = b;
    } else if (order === 'BGR') {
      out[i] = b; out[i + 1] = g; out[i + 2] = r;
    } else if (order === 'RBG') {
      out[i] = r; out[i + 1] = b; out[i + 2] = g;
    } else if (order === 'GBR') {
      out[i] = g; out[i + 1] = b; out[i + 2] = r;
    } else if (order === 'BRG') {
      out[i] = b; out[i + 1] = r; out[i + 2] = g;
    } else {
      out[i] = r; out[i + 1] = g; out[i + 2] = b;
    }
  }
  if (rgbFrame.subLedFrame instanceof Uint8Array && rgbFrame.subLedFrame.length > 0) {
    out.subLedFrame = applyColorCalibration(rgbFrame.subLedFrame, calibration, testColorHex);
    if (Array.isArray(rgbFrame.spaceLedIndices)) {
      out.spaceLedIndices = rgbFrame.spaceLedIndices;
    }
  }
  return out;
}

export const OFFICIAL_GAME_CATALOG = Object.freeze([
  {
    id: 'cs2',
    label: 'CS2',
    shortLabel: 'CS2',
    badgeColor: '#F97316',
    protocol: 'Valve GSI HTTP',
    defaultPort: 17421,
    needsInstall: true,
    events: [
      { key: 'hpBar', label: '顶部血条', colorKey: 'hpColor' },
      { key: 'flashed', label: '闪光致盲', colorKey: 'flashColor' },
      { key: 'burning', label: '燃烧边缘', colorKey: 'burnColor' },
      { key: 'bomb', label: 'C4 倒计时', colorKey: 'bombColor' },
      { key: 'kill', label: '击杀波纹', colorKey: 'killColor' },
      { key: 'dead', label: '阵亡压暗', colorKey: null },
    ],
  },
  {
    id: 'dota2',
    label: 'Dota 2',
    shortLabel: 'Dota 2',
    badgeColor: '#EF4444',
    protocol: 'Valve GSI HTTP',
    defaultPort: 17422,
    needsInstall: true,
    launchArg: '-gamestateintegration',
    events: [
      { key: 'hpBar', label: '顶部血条', colorKey: 'hpColor' },
      { key: 'manaBar', label: '底部蓝条', colorKey: 'manaColor' },
      { key: 'kill', label: '击杀波纹', colorKey: 'killColor' },
      { key: 'dead', label: '阵亡复活条', colorKey: 'respawnColor' },
    ],
  },
  {
    id: 'lol',
    label: '英雄联盟',
    shortLabel: 'LOL',
    badgeColor: '#0EA5E9',
    protocol: 'Riot Live API',
    defaultPort: 2999,
    needsInstall: false,
    events: [
      { key: 'hpBar', label: '顶部血条', colorKey: 'hpColor' },
      { key: 'manaBar', label: '底部蓝条', colorKey: 'manaColor' },
      { key: 'dead', label: '阵亡复活条', colorKey: 'respawnColor' },
    ],
  },
  {
    id: 'warthunder',
    label: '战争雷霆',
    shortLabel: '战雷',
    badgeColor: '#D97706',
    protocol: 'Gaijin HTTP',
    defaultPort: 8111,
    needsInstall: false,
    events: [
      { key: 'rpmBar', label: '油门/转速条', colorKey: 'rpmColor' },
      { key: 'overheat', label: '引擎过热警告', colorKey: 'overheatColor' },
      { key: 'afterburner', label: '加力燃烧光效', colorKey: 'afterburnerColor' },
    ],
  },
  {
    id: 'forza',
    label: '地平线 5 / Forza',
    shortLabel: 'Forza',
    badgeColor: '#10B981',
    protocol: 'UDP Data Out',
    defaultPort: 17423,
    needsInstall: false,
    events: [
      { key: 'rpmBar', label: 'F1 换挡转速条', colorKey: 'rpmColor' },
      { key: 'brake', label: '底部刹车尾灯', colorKey: 'brakeColor' },
    ],
  },
  {
    id: 'ets2',
    label: '欧卡 2 / 美卡',
    shortLabel: 'ETS2',
    badgeColor: '#F59E0B',
    protocol: 'SCS Telemetry HTTP',
    defaultPort: 25555,
    needsInstall: false,
    events: [
      { key: 'rpmBar', label: '引擎转速条', colorKey: 'rpmColor' },
      { key: 'blinker', label: '左右转向闪烁', colorKey: 'blinkerColor' },
      { key: 'brake', label: '底部刹车尾灯', colorKey: 'brakeColor' },
      { key: 'lowFuel', label: '低油量警示', colorKey: 'lowFuelColor' },
    ],
  },
]);

export function createDefaultGameLinkBindings() {
  return {
    cs2: {
      hpBar: true,
      hpColor: '#22C55E',
      lowHpColor: '#EF4444',
      flashed: true,
      flashColor: '#FFFFFF',
      burning: true,
      burnColor: '#F97316',
      bomb: true,
      bombColor: '#EF4444',
      kill: true,
      killColor: '#FACC15',
      dead: true,
    },
    dota2: {
      hpBar: true,
      hpColor: '#22C55E',
      lowHpColor: '#EF4444',
      manaBar: true,
      manaColor: '#0EA5E9',
      kill: true,
      killColor: '#FACC15',
      dead: true,
      respawnColor: '#38BDF8',
    },
    lol: {
      hpBar: true,
      hpColor: '#22C55E',
      lowHpColor: '#EF4444',
      manaBar: true,
      manaColor: '#0EA5E9',
      dead: true,
      respawnColor: '#38BDF8',
    },
    warthunder: {
      rpmBar: true,
      rpmColor: '#22D3EE',
      overheat: true,
      overheatColor: '#EF4444',
      afterburner: true,
      afterburnerColor: '#F97316',
    },
    forza: {
      rpmBar: true,
      rpmColor: '#22C55E',
      redlineColor: '#EF4444',
      brake: true,
      brakeColor: '#DC2626',
    },
    ets2: {
      rpmBar: true,
      rpmColor: '#22C55E',
      blinker: true,
      blinkerColor: '#F59E0B',
      brake: true,
      brakeColor: '#DC2626',
      lowFuel: true,
      lowFuelColor: '#EF4444',
    },
  };
}

const DEFAULT_FULL_LAYER_RECT = Object.freeze({ x: 0.06, y: 0.06, w: 0.88, h: 0.88, rotation: 0 });

export const GAME_REACTIVE_PRESETS = Object.freeze([
  {
    id: 'valorant',
    label: 'Valorant',
    badgeColor: '#E11D48',
    description: '枪火金红脉冲 + 战术低音律动（纯音频安全方案）',
    defaultMode: 'audio',
    primaryColor: '#E11D48',
    accentColor: '#22D3EE',
    layers: [
      { name: '战术暗紫底', effectId: 'cyber-neon', blendMode: 'normal', opacity: 100, brightness: 65, speed: 2, colorMode: 'multi', colors: ['#111827', '#E11D48', '#22D3EE'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '枪声低音烈焰', effectId: 'music', musicStyle: 'bass-fire', blendMode: 'screen', opacity: 90, brightness: 100, speed: 4, colorMode: 'multi', colors: ['#F97316', '#FACC15', '#EF4444'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'delta-force',
    label: '三角洲行动',
    badgeColor: '#10B981',
    description: '青绿雷达扫描 + 爆炸声浪共振（纯音频安全方案）',
    defaultMode: 'audio',
    primaryColor: '#10B981',
    accentColor: '#FDE047',
    layers: [
      { name: '战术雷达底', effectId: 'radar', blendMode: 'normal', opacity: 100, brightness: 72, speed: 3, colorMode: 'multi', colors: ['#022C22', '#10B981', '#34D399'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '战局居中镜像', effectId: 'music', musicStyle: 'mirror-bars', blendMode: 'screen', opacity: 85, brightness: 100, speed: 3, colorMode: 'multi', colors: ['#10B981', '#FDE047', '#EF4444'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'pubg',
    label: 'PUBG',
    badgeColor: '#D97706',
    description: '黄昏战区渐变 + 脚步电平脉冲（纯音频安全方案）',
    defaultMode: 'audio',
    primaryColor: '#D97706',
    accentColor: '#22C55E',
    layers: [
      { name: '黄昏战区底', effectId: 'frost-tide', blendMode: 'normal', opacity: 100, brightness: 62, speed: 2, colorMode: 'multi', colors: ['#1F2937', '#D97706', '#F59E0B'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '声响电平表', effectId: 'music', musicStyle: 'vu-meter', blendMode: 'screen', opacity: 88, brightness: 100, speed: 4, colorMode: 'multi', colors: ['#22C55E', '#FACC15', '#EF4444'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'apex',
    label: 'Apex Legends',
    badgeColor: '#EF4444',
    description: '赤红电弧低音律动 + 疾速三角光环（纯音频安全方案）',
    defaultMode: 'audio',
    primaryColor: '#EF4444',
    accentColor: '#38BDF8',
    layers: [
      { name: '能量护盾底', effectId: 'prism-triangle', blendMode: 'normal', opacity: 100, brightness: 70, speed: 3, colorMode: 'multi', colors: ['#1E1B4B', '#EF4444', '#38BDF8'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '交火镜像律动', effectId: 'music', musicStyle: 'mirror-bars', blendMode: 'screen', opacity: 88, brightness: 100, speed: 4, colorMode: 'multi', colors: ['#EF4444', '#F97316', '#38BDF8'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'genshin',
    label: '原神',
    badgeColor: '#38BDF8',
    description: '提瓦特屏幕氛围采色 + 柔和星光点缀',
    defaultMode: 'hybrid',
    primaryColor: '#38BDF8',
    accentColor: '#A78BFA',
    layers: [
      { name: '提瓦特屏光', effectId: 'screen', screenZone: 'custom', screenCrop: { x: 0, y: 0, w: 1, h: 1 }, blendMode: 'normal', opacity: 100, brightness: 86, speed: 2, colorMode: 'multi', colors: ['#38BDF8', '#A78BFA'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '元素星芒', effectId: 'starfield', blendMode: 'screen', opacity: 64, brightness: 92, speed: 2, colorMode: 'multi', colors: ['#BAE6FD', '#FDE68A', '#F9A8D4'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'wuthering-waves',
    label: '鸣潮',
    badgeColor: '#0EA5E9',
    description: '冷冽蔚蓝屏幕采色 + 裂空双斩光效',
    defaultMode: 'hybrid',
    primaryColor: '#0EA5E9',
    accentColor: '#F472B6',
    layers: [
      { name: '共鸣屏光', effectId: 'screen', screenZone: 'custom', screenCrop: { x: 0, y: 0, w: 1, h: 1 }, blendMode: 'normal', opacity: 100, brightness: 82, speed: 2, colorMode: 'multi', colors: ['#0EA5E9', '#6366F1'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '裂空双斩', effectId: 'dual-slash', blendMode: 'screen', opacity: 68, brightness: 96, speed: 3, colorMode: 'multi', colors: ['#38BDF8', '#F472B6'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'naraka',
    label: '永劫无间',
    badgeColor: '#B91C1C',
    description: '水墨江湖底韵 + 赤金双斩挥砍氛围',
    defaultMode: 'hybrid',
    primaryColor: '#B91C1C',
    accentColor: '#F59E0B',
    layers: [
      { name: '墨染江南底', effectId: 'ink-jiangnan', blendMode: 'normal', opacity: 100, brightness: 74, speed: 2, colorMode: 'multi', colors: ['#1C1917', '#B91C1C', '#F59E0B'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '寒刃双斩', effectId: 'dual-slash', blendMode: 'lighten', opacity: 82, brightness: 100, speed: 4, colorMode: 'multi', colors: ['#F97316', '#FEF08A', '#EF4444'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
  {
    id: 'black-myth',
    label: '黑神话：悟空',
    badgeColor: '#D97706',
    description: '金箍熔岩暖辉 + 低音重击火浪（纯声光安全方案）',
    defaultMode: 'hybrid',
    primaryColor: '#D97706',
    accentColor: '#DC2626',
    layers: [
      { name: '禅火余烬底', effectId: 'ember-cat', blendMode: 'normal', opacity: 100, brightness: 74, speed: 2, colorMode: 'multi', colors: ['#1C1917', '#B91C1C', '#F59E0B'], rect: DEFAULT_FULL_LAYER_RECT },
      { name: '棍势重击烈焰', effectId: 'music', musicStyle: 'bass-fire', blendMode: 'screen', opacity: 82, brightness: 96, speed: 3, colorMode: 'multi', colors: ['#DC2626', '#F59E0B', '#FEF08A'], rect: DEFAULT_FULL_LAYER_RECT },
    ],
  },
]);

export function getGameBadgeMeta(gameId) {
  const official = OFFICIAL_GAME_CATALOG.find((g) => g.id === gameId);
  if (official) {
    return {
      id: official.id,
      label: official.shortLabel || official.label,
      color: official.badgeColor || '#F97316',
      kind: 'official',
    };
  }
  const safe = GAME_REACTIVE_PRESETS.find((g) => g.id === gameId);
  if (safe) {
    return {
      id: safe.id,
      label: safe.label,
      color: safe.badgeColor || safe.primaryColor || '#38BDF8',
      kind: 'safe',
    };
  }
  return {
    id: String(gameId || 'game'),
    label: String(gameId || '游戏'),
    color: '#F97316',
    kind: 'official',
  };
}

export const LAYER_BLEND_OPTIONS = Object.freeze([
  { value: 'screen', label: '滤色' },
  { value: 'lighten', label: '变亮' },
  { value: 'normal', label: '正常' },
  { value: 'overlay', label: '叠加' },
  { value: 'multiply', label: '正片叠底' },
]);

export const GIF_BLANK_LAYER_OPTIONS = Object.freeze([
  { value: 'rgb-sync', label: '神光背景', description: '空白键位透明穿透显示神光底图' },
  { value: 'dim-rgb-sync', label: '压暗背景', description: '空白键位压暗底图以突出前景图案' },
  { value: 'black', label: '纯黑熄灭', description: '空白键位关闭背光，仅显示 GIF 区域' },
  { value: 'custom-color', label: '纯色底图', description: '空白键位填充自定义纯色背景' },
]);

export const GIF_SPACEBAR_MODE_OPTIONS = Object.freeze([
  { value: 'sync', label: '智能同步' },
  { value: 'keep-bg', label: '保留渐变' },
]);

export const DEFAULT_GIF_OVERLAY_OPTIONS = Object.freeze({
  blendMode: 'normal',
  opacity: 100,
  blankLayerMode: 'rgb-sync',
  blankColor: '#0F172A',
  blankThreshold: 0,
  bgBrightness: 100,
  playbackRate: 1.0,
  invertMask: false,
  spacebarMode: 'sync',
});

const VALID_GIF_BLEND_MODES = ['normal', 'screen', 'lighten', 'overlay', 'multiply'];
const VALID_GIF_BLANK_MODES = ['rgb-sync', 'dim-rgb-sync', 'black', 'custom-color'];
const VALID_GIF_SPACEBAR_MODES = ['sync', 'keep-bg'];

export function normalizeGifOverlayOptions(raw = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const blendMode = VALID_GIF_BLEND_MODES.includes(src.blendMode)
    ? src.blendMode
    : DEFAULT_GIF_OVERLAY_OPTIONS.blendMode;
  const blankLayerMode = VALID_GIF_BLANK_MODES.includes(src.blankLayerMode)
    ? src.blankLayerMode
    : DEFAULT_GIF_OVERLAY_OPTIONS.blankLayerMode;
  const spacebarMode = VALID_GIF_SPACEBAR_MODES.includes(src.spacebarMode)
    ? src.spacebarMode
    : DEFAULT_GIF_OVERLAY_OPTIONS.spacebarMode;
  const opacityNum = Number(src.opacity);
  const opacity = Number.isFinite(opacityNum)
    ? Math.max(10, Math.min(100, Math.round(opacityNum)))
    : DEFAULT_GIF_OVERLAY_OPTIONS.opacity;
  const thresholdNum = Number(src.blankThreshold);
  const blankThreshold = Number.isFinite(thresholdNum)
    ? Math.max(0, Math.min(60, Math.round(thresholdNum)))
    : DEFAULT_GIF_OVERLAY_OPTIONS.blankThreshold;
  const bgBrightNum = Number(src.bgBrightness);
  const bgBrightness = Number.isFinite(bgBrightNum)
    ? Math.max(10, Math.min(100, Math.round(bgBrightNum)))
    : DEFAULT_GIF_OVERLAY_OPTIONS.bgBrightness;
  const rateNum = Number(src.playbackRate);
  const playbackRate = Number.isFinite(rateNum)
    ? Math.round(Math.max(0.25, Math.min(3.0, rateNum)) * 100) / 100
    : DEFAULT_GIF_OVERLAY_OPTIONS.playbackRate;
  const blankColor =
    typeof src.blankColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.blankColor.trim())
      ? src.blankColor.trim().toUpperCase()
      : DEFAULT_GIF_OVERLAY_OPTIONS.blankColor;
  return {
    blendMode,
    opacity,
    blankLayerMode,
    blankColor,
    blankThreshold,
    bgBrightness,
    playbackRate,
    invertMask: Boolean(src.invertMask),
    spacebarMode,
  };
}

export const SCENE_KEY_EFFECTS = Object.freeze([
  { id: 'ripple', label: '按键涟漪', description: '以敲击点为中心向外扩散柔光波环' },
  { id: 'ghost', label: '幽灵残影', description: '键位周边留下柔和渐隐光晕拖尾' },
  { id: 'aurora-touch', label: '极光触控', description: '触控区域绽放双色流动极光斑块' },
  { id: 'heartbeat', label: '心跳呼吸', description: '双搏节奏脉冲由中心传递至周边键位' },
]);

export const NOTIFICATION_APP_DEFAULTS = Object.freeze([
  { id: 'wechat', label: '微信', color: '#22C55E', enabled: true },
  { id: 'qq', label: 'QQ', color: '#F59E0B', enabled: true },
  { id: 'feishu', label: '飞书', color: '#D946EF', enabled: true },
  { id: 'dingtalk', label: '钉钉', color: '#06B6D4', enabled: true },
]);

export const SEDENTARY_INTERVALS = Object.freeze([30, 45, 60]);
export const LOW_BATTERY_WARN_THRESHOLDS = Object.freeze([15, 20, 25, 30]);
export const LOW_BATTERY_CRITICAL_THRESHOLDS = Object.freeze([5, 10, 15]);

export const SCREEN_ZONE_OPTIONS = Object.freeze([
  { value: 'custom', label: '自定义区域' },
  { value: 'full', label: '全屏采样' },
  { value: 'edge', label: '四周边缘' },
  { value: 'center', label: '中心聚焦' },
  { value: 'left', label: '左侧屏区' },
  { value: 'right', label: '右侧屏区' },
]);

export const DEFAULT_SCREEN_CROP = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });
export const SCREEN_CROP_MIN_SIZE = 0.08;

export const SCREEN_CROP_PRESETS = Object.freeze([
  { id: 'full', label: '全屏', crop: { x: 0, y: 0, w: 1, h: 1 } },
  { id: 'cinema-21-9', label: '21:9 去黑边', crop: { x: 0, y: 0.125, w: 1, h: 0.75 } },
  { id: 'center', label: '中心画幅', crop: { x: 0.2, y: 0.2, w: 0.6, h: 0.6 } },
  { id: 'bottom', label: '底部条带', crop: { x: 0, y: 0.62, w: 1, h: 0.38 } },
  { id: 'top', label: '顶部条带', crop: { x: 0, y: 0, w: 1, h: 0.38 } },
  { id: 'left', label: '左半屏', crop: { x: 0, y: 0, w: 0.5, h: 1 } },
  { id: 'right', label: '右半屏', crop: { x: 0.5, y: 0, w: 0.5, h: 1 } },
]);

export const SCREEN_ASPECT_RATIOS = Object.freeze([
  { id: 'free', label: '自由', ratio: null },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '21:9', label: '21:9', ratio: 21 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '1:1', label: '1:1', ratio: 1 },
]);

export function normalizeScreenCrop(raw) {
  if (!raw || typeof raw !== 'object') {
    return { x: 0, y: 0, w: 1, h: 1 };
  }
  const wRaw = Number(raw.w);
  const hRaw = Number(raw.h);
  const xRaw = Number(raw.x);
  const yRaw = Number(raw.y);
  const w = clamp(Number.isFinite(wRaw) ? wRaw : 1, SCREEN_CROP_MIN_SIZE, 1);
  const h = clamp(Number.isFinite(hRaw) ? hRaw : 1, SCREEN_CROP_MIN_SIZE, 1);
  const x = clamp(Number.isFinite(xRaw) ? xRaw : 0, 0, Math.max(0, 1 - w));
  const y = clamp(Number.isFinite(yRaw) ? yRaw : 0, 0, Math.max(0, 1 - h));
  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
  };
}

export function isFullScreenCrop(crop) {
  const c = normalizeScreenCrop(crop);
  return c.x <= 0.005 && c.y <= 0.005 && c.w >= 0.995 && c.h >= 0.995;
}

export function resolveScreenSampleCoords(x, y, config) {
  const zone = config?.screenZone;
  const legacyZones = ['edge', 'center', 'left', 'right'];
  if (zone === 'custom' || (config?.screenCrop && typeof config.screenCrop === 'object' && !legacyZones.includes(zone))) {
    const crop = normalizeScreenCrop(config?.screenCrop);
    return [clamp(crop.x + x * crop.w, 0, 1), clamp(crop.y + y * crop.h, 0, 1)];
  }
  let sx = x;
  let sy = y;
  if (zone === 'center') {
    sx = 0.25 + x * 0.5;
    sy = 0.25 + y * 0.5;
  } else if (zone === 'left') {
    sx = x * 0.45;
  } else if (zone === 'right') {
    sx = 0.55 + x * 0.45;
  } else if (zone === 'edge') {
    const dx = x - 0.5;
    const dy = y - 0.5;
    if (Math.abs(dx) >= Math.abs(dy)) {
      sx = dx >= 0 ? 0.92 : 0.08;
      sy = y;
    } else {
      sx = x;
      sy = dy >= 0 ? 0.9 : 0.1;
    }
  }
  return [clamp(sx, 0, 1), clamp(sy, 0, 1)];
}

export const DIRECTION_OPTIONS = Object.freeze([
  { value: 'right', label: '从左向右' },
  { value: 'left', label: '从右向左' },
  { value: 'down', label: '从上向下' },
  { value: 'up', label: '从下向上' },
  { value: 'outward', label: '向外扩散' },
  { value: 'inward', label: '向内汇聚' },
]);

export const DEFAULT_KEY_TRIGGER_REGION = Object.freeze({ x: 0.12, y: 0.15, w: 0.76, h: 0.7, rotation: 0 });

export const KEY_CODE_NORMALIZED_POSITIONS = Object.freeze({
  // Row 0: Function & Esc row
  Escape: [0.04, 0.08],
  F1: [0.13, 0.08],
  F2: [0.20, 0.08],
  F3: [0.26, 0.08],
  F4: [0.33, 0.08],
  F5: [0.41, 0.08],
  F6: [0.47, 0.08],
  F7: [0.54, 0.08],
  F8: [0.60, 0.08],
  F9: [0.67, 0.08],
  F10: [0.73, 0.08],
  F11: [0.80, 0.08],
  F12: [0.86, 0.08],
  PrintScreen: [0.90, 0.08],
  Insert: [0.90, 0.08],
  Delete: [0.93, 0.08],
  Home: [0.97, 0.08],
  ScrollLock: [0.97, 0.08],
  Pause: [0.97, 0.08],
  // Row 1: Number row
  Backquote: [0.04, 0.24],
  Digit1: [0.10, 0.24],
  Digit2: [0.17, 0.24],
  Digit3: [0.23, 0.24],
  Digit4: [0.29, 0.24],
  Digit5: [0.36, 0.24],
  Digit6: [0.42, 0.24],
  Digit7: [0.48, 0.24],
  Digit8: [0.55, 0.24],
  Digit9: [0.61, 0.24],
  Digit0: [0.67, 0.24],
  Minus: [0.73, 0.24],
  Equal: [0.79, 0.24],
  Backspace: [0.88, 0.24],
  End: [0.97, 0.24],
  // Row 2: Top alpha row
  Tab: [0.05, 0.41],
  KeyQ: [0.13, 0.41],
  KeyW: [0.19, 0.41],
  KeyE: [0.25, 0.41],
  KeyR: [0.32, 0.41],
  KeyT: [0.38, 0.41],
  KeyY: [0.44, 0.41],
  KeyU: [0.51, 0.41],
  KeyI: [0.57, 0.41],
  KeyO: [0.63, 0.41],
  KeyP: [0.70, 0.41],
  BracketLeft: [0.76, 0.41],
  BracketRight: [0.82, 0.41],
  Backslash: [0.89, 0.41],
  PageUp: [0.97, 0.41],
  // Row 3: Home row
  CapsLock: [0.06, 0.58],
  KeyA: [0.15, 0.58],
  KeyS: [0.21, 0.58],
  KeyD: [0.27, 0.58],
  KeyF: [0.34, 0.58],
  KeyG: [0.40, 0.58],
  KeyH: [0.46, 0.58],
  KeyJ: [0.53, 0.58],
  KeyK: [0.59, 0.58],
  KeyL: [0.65, 0.58],
  Semicolon: [0.72, 0.58],
  Quote: [0.78, 0.58],
  Enter: [0.87, 0.58],
  PageDown: [0.97, 0.58],
  // Row 4: Bottom alpha row
  ShiftLeft: [0.07, 0.75],
  IntlBackslash: [0.12, 0.75],
  KeyZ: [0.18, 0.75],
  KeyX: [0.24, 0.75],
  KeyC: [0.30, 0.75],
  KeyV: [0.37, 0.75],
  KeyB: [0.43, 0.75],
  KeyN: [0.49, 0.75],
  KeyM: [0.56, 0.75],
  Comma: [0.62, 0.75],
  Period: [0.68, 0.75],
  Slash: [0.74, 0.75],
  ShiftRight: [0.83, 0.75],
  ArrowUp: [0.91, 0.75],
  // Row 5: Modifier & Space row
  ControlLeft: [0.04, 0.92],
  MetaLeft: [0.12, 0.92],
  AltLeft: [0.20, 0.92],
  Space: [0.43, 0.92],
  AltRight: [0.67, 0.92],
  MetaRight: [0.73, 0.92],
  ContextMenu: [0.73, 0.92],
  ControlRight: [0.80, 0.92],
  ArrowLeft: [0.85, 0.92],
  ArrowDown: [0.91, 0.92],
  ArrowRight: [0.97, 0.92],
  // Numpad
  NumLock: [0.80, 0.24],
  NumpadDivide: [0.86, 0.24],
  NumpadMultiply: [0.91, 0.24],
  NumpadSubtract: [0.97, 0.24],
  Numpad7: [0.80, 0.41],
  Numpad8: [0.86, 0.41],
  Numpad9: [0.91, 0.41],
  NumpadAdd: [0.97, 0.50],
  Numpad4: [0.80, 0.58],
  Numpad5: [0.86, 0.58],
  Numpad6: [0.91, 0.58],
  Numpad1: [0.80, 0.75],
  Numpad2: [0.86, 0.75],
  Numpad3: [0.91, 0.75],
  NumpadEnter: [0.97, 0.84],
  Numpad0: [0.83, 0.92],
  NumpadDecimal: [0.91, 0.92],
});

/**
 * 将物理键盘 KeyboardEvent.code 映射为标准配列归一化坐标 [ku, kv]（范围 0..1）
 */
export function resolveKeyCodeToNormalizedPoint(code) {
  if (!code || typeof code !== 'string') return null;
  const hit = KEY_CODE_NORMALIZED_POSITIONS[code];
  return hit ? [hit[0], hit[1]] : null;
}

/**
 * 将世界归一化坐标裁剪到任意（可旋转）矩形内部
 */
export function clampPointToRotatedRect(wx, wy, rect) {
  if (!rect || typeof rect !== 'object') return [clamp(wx, -2, 3), clamp(wy, -2, 3)];
  const x = Number(rect.x) || 0;
  const y = Number(rect.y) || 0;
  const w = Math.max(0.01, Number(rect.w) || 0.01);
  const h = Math.max(0.01, Number(rect.h) || 0.01);
  const rot = Number(rect.rotation) || 0;
  if (!rot) {
    return [clamp(wx, x, x + w), clamp(wy, y, y + h)];
  }
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const [lx, ly] = rotatePoint(wx - cx, wy - cy, -rot);
  const clx = clamp(lx, -w * 0.5, w * 0.5);
  const cly = clamp(ly, -h * 0.5, h * 0.5);
  const [rx, ry] = rotatePoint(clx, cly, rot);
  return [cx + rx, cy + ry];
}

function normalizeRotationDeg(rawDeg) {
  let rot = Number(rawDeg);
  if (!Number.isFinite(rot)) return 0;
  while (rot > 180) rot -= 360;
  while (rot < -180) rot += 360;
  return Math.round(rot * 10) / 10;
}

export function normalizeKeyTriggerConfig(raw = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const colorMode = ['rainbow', 'solid', 'multi'].includes(src.colorMode) ? src.colorMode : 'rainbow';
  const colors = Array.isArray(src.colors) && src.colors.length > 0
    ? src.colors
        .filter((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.trim()))
        .map((c) => c.trim().toUpperCase())
        .slice(0, MAX_COLOR_STOPS)
    : [];
  const safeColors = colors.length > 0 ? colors : ['#00E5FF', '#A855F7', '#F43F5E'];
  const originMode = ['random', 'center', 'keyPosition', 'custom'].includes(src.originMode) ? src.originMode : 'random';
  const scopeMode = src.scopeMode === 'region' ? 'region' : 'global';
  const rawR = src.region && typeof src.region === 'object' ? src.region : DEFAULT_KEY_TRIGGER_REGION;
  const rw = clamp(Number(rawR.w ?? DEFAULT_KEY_TRIGGER_REGION.w) || 0.76, 0.1, 3.5);
  const rh = clamp(Number(rawR.h ?? DEFAULT_KEY_TRIGGER_REGION.h) || 0.7, 0.1, 3.5);
  const rx = clamp(Number(rawR.x ?? DEFAULT_KEY_TRIGGER_REGION.x) || 0, -2.0, 3.0);
  const ry = clamp(Number(rawR.y ?? DEFAULT_KEY_TRIGGER_REGION.y) || 0, -2.0, 3.0);
  const rotation = normalizeRotationDeg(rawR.rotation ?? DEFAULT_KEY_TRIGGER_REGION.rotation);

  return {
    enabled: src.enabled !== undefined ? Boolean(src.enabled) : true,
    style: ['ripple', 'ghost', 'aurora-touch', 'heartbeat'].includes(src.style) ? src.style : 'ripple',
    colorMode,
    colors: safeColors,
    attackSec: clamp(Number(src.attackSec ?? 0.08), 0.02, 0.4),
    releaseSec: clamp(Number(src.releaseSec ?? 0.65), 0.2, 2.0),
    backgroundDim: clamp(Math.round(Number(src.backgroundDim ?? 0)), 0, 80),
    speed: Math.round(clamp(Number(src.speed ?? 1.0), 0.4, 2.5) * 100) / 100,
    radius: Math.round(clamp(Number(src.radius ?? 100), 20, 150)),
    originMode,
    originX: Math.round(clamp(Number(src.originX ?? 0.5), -2.0, 3.0) * 1000) / 1000,
    originY: Math.round(clamp(Number(src.originY ?? 0.52), -2.0, 3.0) * 1000) / 1000,
    scopeMode,
    region: {
      x: Math.round(rx * 1000) / 1000,
      y: Math.round(ry * 1000) / 1000,
      w: Math.round(rw * 1000) / 1000,
      h: Math.round(rh * 1000) / 1000,
      rotation,
    },
  };
}

export function normalizeNotificationLightingConfig(raw = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const flashCount = clamp(Math.round(Number(src.flashCount ?? 2)), 1, 5);
  const flashSpeed = Math.round(clamp(Number(src.flashSpeed ?? 1.0), 0.5, 2.5) * 100) / 100;
  const flashDuration = Math.round(clamp(Number(src.flashDuration ?? 1.6), 0.6, 5.0) * 100) / 100;
  return {
    enabled: src.enabled !== undefined ? Boolean(src.enabled) : true,
    flashCount,
    flashSpeed,
    flashDuration,
    apps: Array.isArray(src.apps)
      ? src.apps.map((a) => ({ ...a }))
      : NOTIFICATION_APP_DEFAULTS.map((app) => ({ ...app })),
  };
}

export function resolveKeyTriggerPoint(
  keyTrigger,
  explicitX = null,
  explicitY = null,
  randFn = Math.random,
  keyCode = null,
  fallbackKeyboardRect = null
) {
  const kt = normalizeKeyTriggerConfig(keyTrigger);
  const inRegion = kt.scopeMode === 'region';
  const r = kt.region;
  const box = inRegion ? r : { x: 0.18, y: 0.22, w: 0.64, h: 0.56, rotation: 0 };

  if (Number.isFinite(explicitX) && Number.isFinite(explicitY)) {
    return inRegion
      ? clampPointToRotatedRect(explicitX, explicitY, r)
      : [clamp(explicitX, -2, 3), clamp(explicitY, -2, 3)];
  }
  if (kt.originMode === 'center') {
    return inRegion ? [r.x + r.w * 0.5, r.y + r.h * 0.5] : [0.5, 0.5];
  }
  if (kt.originMode === 'custom') {
    return inRegion
      ? clampPointToRotatedRect(kt.originX, kt.originY, r)
      : [clamp(kt.originX, -2, 3), clamp(kt.originY, -2, 3)];
  }
  if (kt.originMode === 'keyPosition') {
    const [ku, kv] = resolveKeyCodeToNormalizedPoint(keyCode) || [0.5, 0.5];
    if (inRegion) {
      return deviceLocalToWorld(ku, kv, r);
    }
    const targetRect =
      fallbackKeyboardRect && fallbackKeyboardRect.w > 0 && fallbackKeyboardRect.h > 0
        ? fallbackKeyboardRect
        : { x: 0.12, y: 0.18, w: 0.76, h: 0.64, rotation: 0 };
    return deviceLocalToWorld(ku, kv, targetRect);
  }
  if (inRegion) {
    return deviceLocalToWorld(randFn(), randFn(), r);
  }
  return [
    clamp(box.x + randFn() * box.w, 0, 1),
    clamp(box.y + randFn() * box.h, 0, 1),
  ];
}

export const IDLE_TIMEOUT_OPTIONS = Object.freeze([1, 3, 5, 10, 15, 30]);

export const IDLE_ACTION_OPTIONS = Object.freeze([
  { id: 'dim-throttle', label: '降亮降频' },
  { id: 'clock', label: '表盘时钟' },
  { id: 'sleep-off', label: '息灯休眠' },
]);

export function normalizeIdlePowerConfig(raw = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validHex = (val, fallback) =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())
      ? val.trim().toUpperCase()
      : fallback;
  return {
    enabled: Boolean(src.enabled),
    idleMinutes: clamp(Math.round(Number(src.idleMinutes ?? 5)), 1, 120),
    action: ['dim-throttle', 'clock', 'sleep-off'].includes(src.action) ? src.action : 'dim-throttle',
    wiredKeepAwake: src.wiredKeepAwake !== undefined ? Boolean(src.wiredKeepAwake) : true,
    pauseIdleOnAudio: src.pauseIdleOnAudio !== undefined ? Boolean(src.pauseIdleOnAudio) : true,
    dimBrightnessPct: clamp(Math.round(Number(src.dimBrightnessPct ?? 25)), 5, 60),
    clockHourColor: validHex(src.clockHourColor, '#F59E0B'),
    clockMinuteColor: validHex(src.clockMinuteColor, '#38BDF8'),
    clockSecondColor: validHex(src.clockSecondColor, '#F43F5E'),
  };
}

export function isDeviceWirelessLike(deviceNode) {
  if (!deviceNode || typeof deviceNode !== 'object') return false;
  if (deviceNode.isWireless === true || deviceNode.hasBattery === true) return true;
  const text = `${deviceNode.connectionMode || ''} ${deviceNode.protocolLabel || ''} ${deviceNode.name || ''}`;
  return /2\.4g|wireless|无线|蓝牙|ble|dongle/i.test(text);
}

export function resolveIdlePowerState(idlePowerConfig, idleSeconds = 0, { audioActive = false, preview = false } = {}) {
  const cfg = normalizeIdlePowerConfig(idlePowerConfig);
  const secs = Math.max(0, Number(idleSeconds) || 0);
  if (preview) {
    return { active: true, action: cfg.action, reason: 'preview', idleSeconds: secs };
  }
  if (!cfg.enabled) {
    return { active: false, action: 'none', reason: 'disabled', idleSeconds: secs };
  }
  if (cfg.pauseIdleOnAudio && audioActive) {
    return { active: false, action: 'none', reason: 'audio-active', idleSeconds: secs };
  }
  if (secs >= cfg.idleMinutes * 60) {
    return { active: true, action: cfg.action, reason: 'idle-timeout', idleSeconds: secs };
  }
  return { active: false, action: 'none', reason: 'awake', idleSeconds: secs };
}

export function resolveDeviceIdleBehavior(deviceNode, idleState, idlePowerConfig = null) {
  if (!idleState?.active) {
    return { mode: 'normal', brightnessMultiplier: 1, maxFpsCap: null };
  }
  const cfg = normalizeIdlePowerConfig(idlePowerConfig);
  if (idleState.reason !== 'preview' && cfg.wiredKeepAwake && !isDeviceWirelessLike(deviceNode)) {
    return { mode: 'normal', brightnessMultiplier: 1, maxFpsCap: null };
  }
  if (idleState.action === 'sleep-off') {
    return { mode: 'sleep-off', brightnessMultiplier: 0, maxFpsCap: 2 };
  }
  if (idleState.action === 'dim-throttle') {
    return {
      mode: 'dim-throttle',
      brightnessMultiplier: clamp(cfg.dimBrightnessPct / 100, 0.05, 0.6),
      maxFpsCap: 5,
    };
  }
  if (idleState.action === 'clock') {
    return { mode: 'clock', brightnessMultiplier: 1, maxFpsCap: 12 };
  }
  return { mode: 'normal', brightnessMultiplier: 1, maxFpsCap: null };
}

export function evaluateIdleClockColorAt(u, v, dateOrMs = Date.now(), idlePowerConfig = null) {
  const cfg = normalizeIdlePowerConfig(idlePowerConfig);
  const dt = dateOrMs instanceof Date ? dateOrMs : new Date(Number(dateOrMs) || Date.now());
  const h = dt.getHours();
  const m = dt.getMinutes();
  const s = dt.getSeconds();
  const ms = dt.getMilliseconds();

  const nx = (clamp(Number(u) || 0, 0, 1) - 0.5) * 2;
  const ny = (clamp(Number(v) || 0, 0, 1) - 0.5) * 2;
  const r = Math.hypot(nx, ny);
  const angle = (Math.atan2(nx, -ny) + Math.PI * 2) % (Math.PI * 2);

  const twoPi = Math.PI * 2;
  const secAngle = ((s + ms / 1000) / 60) * twoPi;
  const minAngle = ((m + s / 60) / 60) * twoPi;
  const hourAngle = (((h % 12) + m / 60) / 12) * twoPi;

  const angDist = (a, b) => Math.abs(((a - b + Math.PI * 3) % twoPi) - Math.PI);

  // Subtle dark-slate dial background + 12 elliptical bezel tick marks
  let outR = 6;
  let outG = 10;
  let outB = 18;

  if (r >= 0.72 && r <= 1.05) {
    for (let i = 0; i < 12; i += 1) {
      const tickAngle = (i / 12) * twoPi;
      const d = angDist(angle, tickAngle);
      const isQuarter = i % 3 === 0;
      const width = isQuarter ? 0.14 : 0.08;
      if (d < width) {
        const k = (1 - d / width) * (isQuarter ? 0.65 : 0.28);
        outR += 180 * k;
        outG += 205 * k;
        outB += 240 * k;
      }
    }
  }

  const blendHand = (targetAngle, maxLen, halfWidth, hex, weight = 1) => {
    if (r > maxLen) return;
    const d = angDist(angle, targetAngle);
    const effectiveW = halfWidth * (r < 0.22 ? 1.55 : 1);
    if (d < effectiveW) {
      const k = Math.pow(1 - d / effectiveW, 0.75) * weight;
      const rgb = hexToRgb(hex);
      outR = outR * (1 - k) + rgb[0] * k;
      outG = outG * (1 - k) + rgb[1] * k;
      outB = outB * (1 - k) + rgb[2] * k;
    }
  };

  blendHand(hourAngle, 0.62, 0.30, cfg.clockHourColor, 0.95);
  blendHand(minAngle, 0.86, 0.22, cfg.clockMinuteColor, 0.92);
  blendHand(secAngle, 0.98, 0.16, cfg.clockSecondColor, 0.88);

  if (r < 0.16) {
    const hubK = 1 - r / 0.16;
    outR = outR * (1 - hubK) + 235 * hubK;
    outG = outG * (1 - hubK) + 245 * hubK;
    outB = outB * (1 - hubK) + 255 * hubK;
  }

  return [clampByte(outR), clampByte(outG), clampByte(outB)];
}

export function createDefaultSceneLighting() {
  return {
    enabled: false,
    keyTrigger: normalizeKeyTriggerConfig({}),
    notifications: normalizeNotificationLightingConfig({}),
    sedentary: {
      enabled: false,
      intervalMin: 60,
      color: '#F472B6',
    },
    lowBattery: {
      enabled: true,
      warnThreshold: 20,
      criticalThreshold: 10,
      warnColor: '#F97316',
      criticalColor: '#EF4444',
    },
    idlePower: normalizeIdlePowerConfig({}),
  };
}

let layerSeq = 1;
/**
 * 单图层轮播默认配置与时间线条目规范化
 * 固定图层框体、位置、旋转、混合模式与设备覆盖范围，仅按顺序/随机切换框内特效内容。
 */
export const MAX_LAYER_CAROUSEL_ITEMS = 12;

export const DEFAULT_LAYER_CAROUSEL = Object.freeze({
  enabled: false,
  order: 'sequence', // 'sequence' | 'shuffle'
  transitionSec: 1.0,
  paused: false,
  manualOffset: 0,
  items: [],
});

const CAROUSEL_COMPLEMENTARY_POOL = Object.freeze([
  'aurora',
  'neon',
  'wave',
  'sakura',
  'cyber',
  'flame',
  'ocean',
  'prism',
]);

let carouselItemSeq = 1;

export function createDefaultCarouselItem(overrides = {}, fallbackLayer = null) {
  const src = overrides && typeof overrides === 'object' ? overrides : {};
  const fb = fallbackLayer && typeof fallbackLayer === 'object' ? fallbackLayer : {};
  const rawEff = src.effectId ?? fb.effectId ?? 'aurora';
  const effectId = !rawEff || rawEff === 'media' ? 'wave' : rawEff;
  const effMeta = RGB_SYNC_EFFECTS.find((e) => e.id === effectId);
  const rawName = String(src.name || '').trim();
  const durRaw = Number(src.durationSec);
  const durationSec = Number.isFinite(durRaw)
    ? clamp(Number(durRaw.toFixed(1)), 2, 120)
    : 8;
  const rawColors = Array.isArray(src.colors) && src.colors.length > 0
    ? src.colors
    : Array.isArray(fb.colors) && fb.colors.length > 0
      ? fb.colors
      : ['#00E5FF', '#A855F7'];
  const rawProfile = src.musicProfile ?? fb.musicProfile;
  const rawFloorColor = src.musicFloorColor ?? fb.musicFloorColor;
  const rawSpec = src.proceduralSpec !== undefined ? src.proceduralSpec : fb.proceduralSpec;
  return {
    id: src.id || `citem-${Date.now().toString(36)}-${(carouselItemSeq++).toString(36)}`,
    name: (rawName || effMeta?.label || '特效').slice(0, 24),
    durationSec,
    effectId,
    colorMode: src.colorMode || fb.colorMode || 'rainbow',
    colors: rawColors.slice(0, MAX_COLOR_STOPS),
    brightness: clamp(Number(src.brightness ?? fb.brightness ?? 100), 0, 100),
    speed: clamp(Math.round(Number(src.speed ?? fb.speed ?? 3)), 1, 5),
    direction: src.direction || fb.direction || 'right',
    saturation: clamp(Number(src.saturation ?? fb.saturation ?? 100), 0, 150),
    musicStyle: src.musicStyle || fb.musicStyle || 'spectrum',
    musicSensitivity: clamp(Number(src.musicSensitivity ?? fb.musicSensitivity ?? 100), 30, 220),
    musicProfile: ['soft', 'standard', 'intense'].includes(rawProfile) ? rawProfile : 'standard',
    musicSmoothing: clamp(Number(src.musicSmoothing ?? fb.musicSmoothing ?? 45), 0, 95),
    musicStereoSplit: Boolean(src.musicStereoSplit ?? fb.musicStereoSplit),
    musicFloorEnabled: Boolean(src.musicFloorEnabled ?? fb.musicFloorEnabled),
    musicFloorColor:
      typeof rawFloorColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawFloorColor)
        ? rawFloorColor
        : '#1E3A8A',
    musicFloorOpacity: clamp(Number(src.musicFloorOpacity ?? fb.musicFloorOpacity ?? 25), 0, 70),
    screenZone: src.screenZone || fb.screenZone || 'custom',
    screenCrop: normalizeScreenCrop(src.screenCrop || fb.screenCrop),
    followSystemTime:
      src.followSystemTime !== undefined
        ? Boolean(src.followSystemTime)
        : fb.followSystemTime !== undefined
          ? Boolean(fb.followSystemTime)
          : true,
    previewHour: clamp(Number(src.previewHour ?? fb.previewHour ?? 19), 0, 23),
    customPattern: src.customPattern || fb.customPattern || 'linear',
    customAngle: clamp(Number(src.customAngle ?? fb.customAngle ?? 35), 0, 360),
    customScale: clamp(Number(src.customScale ?? fb.customScale ?? 1.4), 0.5, 4.0),
    customSoftness: clamp(Number(src.customSoftness ?? fb.customSoftness ?? 60), 0, 100),
    proceduralSpec: rawSpec ? sanitizeProceduralSpec(rawSpec) : null,
  };
}

export function normalizeLayerCarouselConfig(raw = {}, fallbackLayer = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const transRaw = Number(src.transitionSec);
  const transitionSec = Number.isFinite(transRaw)
    ? clamp(Number(transRaw.toFixed(2)), 0, 4)
    : DEFAULT_LAYER_CAROUSEL.transitionSec;
  const offsetRaw = Math.trunc(Number(src.manualOffset) || 0);
  const rawItems = Array.isArray(src.items) ? src.items : [];
  const items = rawItems
    .filter((it) => it && typeof it === 'object')
    .slice(0, MAX_LAYER_CAROUSEL_ITEMS)
    .map((it) => createDefaultCarouselItem(it, fallbackLayer));
  return {
    enabled: Boolean(src.enabled),
    order: src.order === 'shuffle' ? 'shuffle' : 'sequence',
    transitionSec,
    paused: Boolean(src.paused),
    manualOffset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
    items,
  };
}

export function buildLayerFromCarouselItem(layer, item) {
  if (!layer || !item) return layer;
  return {
    ...layer,
    effectId: item.effectId || layer.effectId || 'aurora',
    colorMode: item.colorMode || 'rainbow',
    colors: Array.isArray(item.colors) && item.colors.length > 0 ? item.colors : ['#00E5FF', '#A855F7'],
    brightness: item.brightness ?? 100,
    speed: item.speed ?? 3,
    direction: item.direction || 'right',
    saturation: item.saturation ?? 100,
    musicStyle: item.musicStyle || 'spectrum',
    musicSensitivity: item.musicSensitivity ?? 100,
    musicProfile: item.musicProfile || 'standard',
    musicSmoothing: item.musicSmoothing ?? 45,
    musicStereoSplit: Boolean(item.musicStereoSplit),
    musicFloorEnabled: Boolean(item.musicFloorEnabled),
    musicFloorColor: item.musicFloorColor || '#1E3A8A',
    musicFloorOpacity: item.musicFloorOpacity ?? 25,
    screenZone: item.screenZone || 'custom',
    screenCrop: normalizeScreenCrop(item.screenCrop),
    followSystemTime: item.followSystemTime !== false,
    previewHour: item.previewHour ?? 19,
    customPattern: item.customPattern || 'linear',
    customAngle: item.customAngle ?? 35,
    customScale: item.customScale ?? 1.4,
    customSoftness: item.customSoftness ?? 60,
    proceduralSpec: item.proceduralSpec || null,
    carousel: { ...DEFAULT_LAYER_CAROUSEL, enabled: false },
  };
}

/**
 * 画布轮播默认配置：在多张独立画布之间按顺序/随机自动平滑切换
 */
export const DEFAULT_CANVAS_CAROUSEL = Object.freeze({
  enabled: false,
  order: 'sequence', // 'sequence' | 'shuffle'
  intervalSec: 12,
  transitionSec: 1.0,
  paused: false,
  sceneIds: [], // 空数组表示全部画布参与
  manualOffset: 0,
  waitForAudio: false,
  beatAdvance: false,
  audioDelayMs: 0,
});

export function normalizeCanvasCarouselConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const intervalRaw = Number(src.intervalSec);
  const intervalSec = Number.isFinite(intervalRaw)
    ? clamp(Number(intervalRaw.toFixed(1)), 3, 120)
    : DEFAULT_CANVAS_CAROUSEL.intervalSec;
  const maxTransition = Math.min(3, Number((intervalSec * 0.45).toFixed(2)));
  const transitionRaw = Number(src.transitionSec);
  const transitionSec = Number.isFinite(transitionRaw)
    ? clamp(Number(transitionRaw.toFixed(2)), 0, maxTransition)
    : Math.min(DEFAULT_CANVAS_CAROUSEL.transitionSec, maxTransition);
  const seen = new Set();
  const sceneIds = [];
  if (Array.isArray(src.sceneIds)) {
    for (const id of src.sceneIds) {
      const clean = typeof id === 'string' ? id.trim() : '';
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      sceneIds.push(clean);
    }
  }
  const offsetRaw = Math.trunc(Number(src.manualOffset) || 0);
  const delayRaw = Math.round(Number(src.audioDelayMs));
  return {
    enabled: Boolean(src.enabled),
    order: src.order === 'shuffle' ? 'shuffle' : 'sequence',
    intervalSec,
    transitionSec,
    paused: Boolean(src.paused),
    sceneIds,
    manualOffset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
    waitForAudio: Boolean(src.waitForAudio),
    beatAdvance: Boolean(src.beatAdvance),
    audioDelayMs: Number.isFinite(delayRaw) ? clamp(delayRaw, -1000, 1000) : 0,
  };
}

export function resolveDelayedAudioSample(ringBuffer, nowMs, delayMs = 0) {
  if (!Array.isArray(ringBuffer) || ringBuffer.length === 0) return null;
  if (!(Number(delayMs) > 0)) return ringBuffer[ringBuffer.length - 1];
  const targetMs = Number(nowMs) - Number(delayMs);
  let best = ringBuffer[ringBuffer.length - 1];
  let bestDiff = Infinity;
  for (let i = ringBuffer.length - 1; i >= 0; i -= 1) {
    const entry = ringBuffer[i];
    if (!entry) continue;
    const diff = Math.abs(Number(entry.atMs) - targetMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = entry;
    }
  }
  return best;
}

export function shouldCanvasCarouselAdvance(
  canvasCarousel,
  elapsedMs,
  { audioActive = false, beatPulse = 0 } = {}
) {
  const cfg = normalizeCanvasCarouselConfig(canvasCarousel);
  if (!cfg.enabled || cfg.paused) {
    return { advance: false, waitingForAudio: false, reason: 'inactive' };
  }
  if (cfg.waitForAudio && !audioActive) {
    return { advance: false, waitingForAudio: true, reason: 'waiting-audio' };
  }
  const safeElapsed = Math.max(0, Number(elapsedMs) || 0);
  const minBeatDwellMs = Math.max(2000, cfg.intervalSec * 400);
  if (cfg.beatAdvance && audioActive && Number(beatPulse) >= 0.72 && safeElapsed >= minBeatDwellMs) {
    return { advance: true, waitingForAudio: false, reason: 'beat' };
  }
  if (safeElapsed >= cfg.intervalSec * 1000) {
    return { advance: true, waitingForAudio: false, reason: 'interval' };
  }
  return { advance: false, waitingForAudio: false, reason: 'holding' };
}

export function resolveCanvasCarouselEligibleScenes(scenes = [], canvasCarousel = null) {
  const list = Array.isArray(scenes) ? scenes.filter((s) => s && s.id) : [];
  const cfg = normalizeCanvasCarouselConfig(canvasCarousel);
  if (cfg.sceneIds.length === 0) return list;
  const allowed = new Set(cfg.sceneIds);
  return list.filter((s) => allowed.has(s.id));
}

export function pickNextCanvasCarouselScene(scenes, activeSceneId, canvasCarousel, stepCount = 0) {
  const cfg = normalizeCanvasCarouselConfig(canvasCarousel);
  const eligible = resolveCanvasCarouselEligibleScenes(scenes, cfg);
  if (eligible.length < 2) return null;
  if (cfg.order === 'shuffle') {
    const order = buildDeterministicOrder(eligible.length, stepCount + 1, 'shuffle');
    for (let i = 0; i < order.length; i += 1) {
      const cand = eligible[order[i]];
      if (cand && cand.id !== activeSceneId) return cand;
    }
    return eligible[0];
  }
  const curIdx = eligible.findIndex((s) => s.id === activeSceneId);
  const nextIdx = curIdx === -1 ? 0 : (curIdx + 1) % eligible.length;
  return eligible[nextIdx];
}

export function createDefaultEffectLayer(overrides = {}) {
  const id = overrides.id || `layer-${Date.now().toString(36)}-${(layerSeq++).toString(36)}`;
  return {
    id,
    name: overrides.name || '灯效层',
    visible: overrides.visible !== undefined ? Boolean(overrides.visible) : true,
    blendMode: overrides.blendMode || 'screen',
    opacity: clamp(Number(overrides.opacity ?? 100), 0, 100),
    rect: {
      x: Number(overrides.rect?.x ?? 0.14),
      y: Number(overrides.rect?.y ?? 0.12),
      w: Number(overrides.rect?.w ?? 0.72),
      h: Number(overrides.rect?.h ?? 0.76),
      rotation: Number(overrides.rect?.rotation ?? 0),
    },
    effectId: overrides.effectId || 'wave',
    colorMode: overrides.colorMode || 'rainbow',
    colors: Array.isArray(overrides.colors) && overrides.colors.length > 0
      ? overrides.colors.slice(0, MAX_COLOR_STOPS)
      : ['#FF3B30', '#0EA5E9'],
    brightness: clamp(Number(overrides.brightness ?? 100), 0, 100),
    speed: clamp(Math.round(Number(overrides.speed ?? 3)), 1, 5),
    direction: overrides.direction || 'right',
    musicStyle: overrides.musicStyle || 'spectrum',
    musicSensitivity: clamp(Number(overrides.musicSensitivity ?? 100), 30, 220),
    musicProfile: ['soft', 'standard', 'intense'].includes(overrides.musicProfile) ? overrides.musicProfile : 'standard',
    musicSmoothing: clamp(Number(overrides.musicSmoothing ?? 45), 0, 95),
    musicStereoSplit: Boolean(overrides.musicStereoSplit),
    musicFloorEnabled: Boolean(overrides.musicFloorEnabled),
    musicFloorColor:
      typeof overrides.musicFloorColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(overrides.musicFloorColor)
        ? overrides.musicFloorColor
        : '#1E3A8A',
    musicFloorOpacity: clamp(Number(overrides.musicFloorOpacity ?? 25), 0, 70),
    flipX: Boolean(overrides.flipX),
    flipY: Boolean(overrides.flipY),
    reverseTime: Boolean(overrides.reverseTime),
    saturation: clamp(Number(overrides.saturation ?? 100), 0, 150),
    screenZone: overrides.screenZone || 'custom',
    screenCrop: normalizeScreenCrop(overrides.screenCrop),
    followSystemTime: overrides.followSystemTime !== undefined ? Boolean(overrides.followSystemTime) : true,
    previewHour: clamp(Number(overrides.previewHour ?? 19), 0, 23),
    customPattern: overrides.customPattern || 'linear',
    customAngle: clamp(Number(overrides.customAngle ?? 35), 0, 360),
    customScale: clamp(Number(overrides.customScale ?? 1.4), 0.5, 4.0),
    customSoftness: clamp(Number(overrides.customSoftness ?? 60), 0, 100),
    mediaId: typeof overrides.mediaId === 'string' ? overrides.mediaId : '',
    mediaName: typeof overrides.mediaName === 'string' ? overrides.mediaName : '',
    mediaFit: overrides.mediaFit || 'cover',
    mediaPlaying: overrides.mediaPlaying !== undefined ? Boolean(overrides.mediaPlaying) : true,
    mediaPlaybackRate: clamp(Number(overrides.mediaPlaybackRate ?? 1.0), 0.25, 3.0),
    mediaStaticMotion: overrides.mediaStaticMotion || 'none',
    mediaDataUrl: typeof overrides.mediaDataUrl === 'string' ? overrides.mediaDataUrl : '',
    mediaThumbnailUrl: typeof overrides.mediaThumbnailUrl === 'string' ? overrides.mediaThumbnailUrl : '',
    mediaFrameCount: Math.max(0, Math.round(Number(overrides.mediaFrameCount ?? 0))),
    proceduralSpec: overrides.proceduralSpec ? sanitizeProceduralSpec(overrides.proceduralSpec) : null,
    carousel: normalizeLayerCarouselConfig(overrides.carousel, overrides),
  };
}

export const RGB_SYNC_SCENES = Object.freeze([
  {
    id: 'global-wave',
    name: '全局流光',
    effectId: 'wave',
    projectionMode: 'canvas',
    colorMode: 'rainbow',
    colors: ['#FF3B30', '#FFD42B', '#00E5FF'],
    brightness: 100,
    speed: 3,
    direction: 'right',
    keypressRipple: true,
    effectLayers: [
      {
        id: 'layer-wave-main',
        name: '彩虹波浪主层',
        visible: true,
        blendMode: 'screen',
        opacity: 100,
        rect: { x: 0.16, y: 0.12, w: 0.68, h: 0.76, rotation: 0 },
        effectId: 'wave',
        colorMode: 'rainbow',
        colors: ['#FF3B30', '#FFD42B', '#00E5FF'],
        brightness: 100,
        speed: 3,
        direction: 'right',
        musicStyle: 'spectrum',
        musicSensitivity: 100,
        screenZone: 'edge',
        followSystemTime: true,
        previewHour: 19,
      },
    ],
  },
  {
    id: 'aurora-esports',
    name: '极光叠层',
    effectId: 'aurora',
    projectionMode: 'canvas',
    colorMode: 'multi',
    colors: ['#00E5FF', '#3B82F6', '#A855F7'],
    brightness: 90,
    speed: 3,
    direction: 'right',
    keypressRipple: true,
    effectLayers: [
      {
        id: 'layer-aurora-base',
        name: '极光底场',
        visible: true,
        blendMode: 'normal',
        opacity: 95,
        rect: { x: 0.10, y: 0.10, w: 0.80, h: 0.80, rotation: 0 },
        effectId: 'aurora',
        colorMode: 'multi',
        colors: ['#00E5FF', '#3B82F6', '#A855F7'],
        brightness: 90,
        speed: 3,
        direction: 'right',
        musicStyle: 'spectrum',
        musicSensitivity: 100,
        screenZone: 'edge',
        followSystemTime: true,
        previewHour: 19,
      },
      {
        id: 'layer-aurora-ring',
        name: '中心扩散层',
        visible: true,
        blendMode: 'screen',
        opacity: 72,
        rect: { x: 0.25, y: 0.22, w: 0.50, h: 0.56, rotation: 0 },
        effectId: 'expansion',
        colorMode: 'multi',
        colors: ['#F43F5E', '#A855F7', '#38BDF8'],
        brightness: 85,
        speed: 3,
        direction: 'outward',
        musicStyle: 'spectrum',
        musicSensitivity: 100,
        screenZone: 'edge',
        followSystemTime: true,
        previewHour: 19,
      },
    ],
  },
  {
    id: 'cyber-audio',
    name: '音乐频谱',
    effectId: 'music',
    projectionMode: 'canvas',
    colorMode: 'multi',
    colors: ['#EF4444', '#0EA5E9'],
    brightness: 96,
    speed: 3,
    musicStyle: 'spectrum',
    keypressRipple: true,
    effectLayers: [
      {
        id: 'layer-music-main',
        name: '律动频谱层',
        visible: true,
        blendMode: 'screen',
        opacity: 100,
        rect: { x: 0.18, y: 0.10, w: 0.64, h: 0.78, rotation: 0 },
        effectId: 'music',
        colorMode: 'multi',
        colors: ['#EF4444', '#0EA5E9'],
        brightness: 96,
        speed: 3,
        direction: 'right',
        musicStyle: 'spectrum',
        musicSensitivity: 110,
        screenZone: 'edge',
        followSystemTime: true,
        previewHour: 19,
      },
    ],
  },
  {
    id: 'cinema-ambilight',
    name: '影院屏光',
    effectId: 'screen',
    projectionMode: 'canvas',
    screenZone: 'edge',
    brightness: 85,
    speed: 3,
    keypressRipple: false,
    effectLayers: [
      {
        id: 'layer-screen-main',
        name: '屏幕氛围层',
        visible: true,
        blendMode: 'normal',
        opacity: 100,
        rect: { x: 0.10, y: 0.10, w: 0.80, h: 0.80, rotation: 0 },
        effectId: 'screen',
        colorMode: 'rainbow',
        colors: ['#06B6D4', '#3B82F6', '#A855F7'],
        brightness: 85,
        speed: 3,
        direction: 'right',
        musicStyle: 'spectrum',
        musicSensitivity: 100,
        screenZone: 'edge',
        followSystemTime: true,
        previewHour: 19,
      },
    ],
  },
  {
    id: 'minimal-daylight',
    name: '昼夜护眼',
    effectId: 'time-cycle',
    projectionMode: 'canvas',
    followSystemTime: true,
    brightness: 74,
    speed: 2,
    keypressRipple: false,
    effectLayers: [
      {
        id: 'layer-daylight-main',
        name: '昼夜时序层',
        visible: true,
        blendMode: 'normal',
        opacity: 100,
        rect: { x: 0.12, y: 0.12, w: 0.76, h: 0.76, rotation: 0 },
        effectId: 'time-cycle',
        colorMode: 'multi',
        colors: ['#FF9E64', '#FDE047', '#38BDF8'],
        brightness: 74,
        speed: 2,
        direction: 'right',
        musicStyle: 'spectrum',
        musicSensitivity: 100,
        screenZone: 'edge',
        followSystemTime: true,
        previewHour: 19,
      },
    ],
  },
]);

export const DEFAULT_SIMULATED_DEVICES = Object.freeze([
  {
    id: 'sim:mchose:gt75',
    deviceKey: 'sim:mchose:gt75',
    name: 'GT 75',
    brand: 'MCHOSE',
    protocolLabel: 'MCHOSE GLW · 含侧翼灯带',
    category: 'keyboard',
    layoutKey: 'gt75',
    isSimulated: true,
    matrix: { rows: 6, cols: 16, keyCount: 81, sideLightCount: 20 },
    defaultRect: { x: 0.30, y: 0.48, w: 0.40, h: 0.247, rotation: 0 },
    maxFps: 25,
  },
  {
    id: 'sim:mchose:magdock',
    deviceKey: 'sim:mchose:magdock',
    name: 'MagDock',
    brand: 'MCHOSE',
    protocolLabel: 'MagDock 0x29 (12 LED)',
    category: 'dock',
    isSimulated: true,
    matrix: { rows: 3, cols: 4, keyCount: 12, sideLightCount: 0 },
    defaultRect: { x: 0.71, y: 0.16, w: 0.095, h: 0.27, rotation: 0 },
    maxFps: 20,
  },
]);

export const PLUGIN_SIMULATED_DEVICES = Object.freeze({
  openRgb: Object.freeze([
    {
      id: 'sim:plugin:openrgb:mobo',
      deviceKey: 'sim:plugin:openrgb:mobo',
      name: 'OpenRGB 主板 ARGB',
      brand: 'OpenRGB',
      protocolLabel: 'OpenRGB 模拟 · 主板 ARGB (:6742)',
      pluginSource: 'openrgb',
      category: 'motherboard',
      isSimulated: true,
      matrix: { rows: 4, cols: 5, keyCount: 20, sideLightCount: 0 },
      defaultRect: { x: 0.05, y: 0.10, w: 0.21, h: 0.36, rotation: 0 },
      maxFps: 25,
    },
    {
      id: 'sim:plugin:openrgb:ram',
      deviceKey: 'sim:plugin:openrgb:ram',
      name: 'OpenRGB 幻光内存',
      brand: 'OpenRGB',
      protocolLabel: 'OpenRGB 模拟 · 内存灯条 (:6742)',
      pluginSource: 'openrgb',
      category: 'ram',
      isSimulated: true,
      matrix: { rows: 8, cols: 1, keyCount: 8, sideLightCount: 0 },
      defaultRect: { x: 0.28, y: 0.12, w: 0.065, h: 0.28, rotation: 0 },
      maxFps: 25,
    },
    {
      id: 'sim:plugin:openrgb:fan',
      deviceKey: 'sim:plugin:openrgb:fan',
      name: 'OpenRGB 机箱风扇',
      brand: 'OpenRGB',
      protocolLabel: 'OpenRGB 模拟 · ARGB 风扇 (:6742)',
      pluginSource: 'openrgb',
      category: 'fan',
      isSimulated: true,
      matrix: { rows: 3, cols: 4, keyCount: 12, sideLightCount: 0 },
      defaultRect: { x: 0.37, y: 0.12, w: 0.15, h: 0.24, rotation: 0 },
      maxFps: 25,
    },
    {
      id: 'sim:plugin:openrgb:cooler',
      deviceKey: 'sim:plugin:openrgb:cooler',
      name: 'OpenRGB 水冷冷头',
      brand: 'OpenRGB',
      protocolLabel: 'OpenRGB 模拟 · 水冷冷头 (:6742)',
      pluginSource: 'openrgb',
      category: 'cooler',
      isSimulated: true,
      matrix: { rows: 4, cols: 4, keyCount: 16, sideLightCount: 0 },
      defaultRect: { x: 0.55, y: 0.12, w: 0.13, h: 0.22, rotation: 0 },
      maxFps: 25,
    },
  ]),
  razerChroma: Object.freeze([
    {
      id: 'sim:plugin:chroma:mouse',
      deviceKey: 'sim:plugin:chroma:mouse',
      name: 'Chroma 模拟鼠标',
      brand: 'Razer Chroma',
      protocolLabel: 'Chroma REST 模拟 (:54235)',
      pluginSource: 'razer-chroma',
      category: 'mouse',
      isSimulated: true,
      matrix: { rows: 4, cols: 2, keyCount: 8, sideLightCount: 0 },
      defaultRect: { x: 0.74, y: 0.48, w: 0.10, h: 0.24, rotation: 0 },
      maxFps: 25,
    },
  ]),
  rgbNetwork: Object.freeze([
    {
      id: 'sim:plugin:network:wled',
      deviceKey: 'sim:plugin:network:wled',
      name: 'WLED 桌面氛围灯带',
      brand: 'WLED / DDP',
      protocolLabel: 'DDP / E1.31 局域网模拟',
      pluginSource: 'rgb-network',
      category: 'strip',
      isSimulated: true,
      matrix: { rows: 1, cols: 24, keyCount: 24, sideLightCount: 0 },
      defaultRect: { x: 0.26, y: 0.03, w: 0.36, h: 0.065, rotation: 0 },
      maxFps: 30,
    },
  ]),
});

const SPEED_MULTIPLIERS = [0.45, 0.72, 1.0, 1.48, 2.1];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function clampByte(v) {
  if (!Number.isFinite(v) || v <= 0) return 0;
  if (v >= 255) return 255;
  return Math.round(v);
}

function smoothstep(edge0, edge1, val) {
  if (edge0 === edge1) return val >= edge1 ? 1 : 0;
  const t = clamp((val - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const HEX_RGB_CACHE = new Map();
const MAX_HEX_RGB_CACHE = 512;

export function hexToRgb(hex) {
  const key = typeof hex === 'string' ? hex : '';
  const cached = HEX_RGB_CACHE.get(key);
  if (cached) return cached;
  const clean = (key || '#00E5FF').replace(/^#/, '').trim();
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  const rgb = Number.isNaN(num)
    ? [0, 229, 255]
    : [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
  if (HEX_RGB_CACHE.size >= MAX_HEX_RGB_CACHE) {
    HEX_RGB_CACHE.clear();
  }
  HEX_RGB_CACHE.set(key, rgb);
  return rgb;
}

export function hsvToRgb(h, s, v) {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 1);
  const val = clamp(v, 0, 1);
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [clampByte((r + m) * 255), clampByte((g + m) * 255), clampByte((b + m) * 255)];
}

function samplePaletteGradient(colors, t) {
  const list = Array.isArray(colors) && colors.length > 0 ? colors : ['#00E5FF', '#3B82F6', '#A855F7'];
  if (list.length === 1) return hexToRgb(list[0]);
  const wrapped = ((t % 1) + 1) % 1;
  const scaled = wrapped * (list.length - 1);
  const idx = Math.min(list.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const [r1, g1, b1] = hexToRgb(list[idx]);
  const [r2, g2, b2] = hexToRgb(list[idx + 1]);
  return [
    clampByte(r1 + (r2 - r1) * frac),
    clampByte(g1 + (g2 - g1) * frac),
    clampByte(b1 + (b2 - b1) * frac),
  ];
}

function getTimeCyclePalette(hour) {
  const h = ((Number(hour) || 0) % 24 + 24) % 24;
  if (h >= 6 && h < 11) return ['#FF9E64', '#FDE047', '#38BDF8'];
  if (h >= 11 && h < 17) return ['#38BDF8', '#E0F2FE', '#60A5FA'];
  if (h >= 17 && h < 21) return ['#FB7185', '#F97316', '#8B5CF6'];
  return ['#1D4ED8', '#6D28D9', '#0EA5E9'];
}

function blendPixel(dst, src, mode, alpha) {
  const a = clamp(alpha, 0, 1);
  if (a <= 0.001) return dst;
  let br;
  let bg;
  let bb;
  if (mode === 'screen') {
    br = 255 - ((255 - dst[0]) * (255 - src[0])) / 255;
    bg = 255 - ((255 - dst[1]) * (255 - src[1])) / 255;
    bb = 255 - ((255 - dst[2]) * (255 - src[2])) / 255;
  } else if (mode === 'lighten') {
    br = Math.max(dst[0], src[0]);
    bg = Math.max(dst[1], src[1]);
    bb = Math.max(dst[2], src[2]);
  } else if (mode === 'multiply') {
    br = (dst[0] * src[0]) / 255;
    bg = (dst[1] * src[1]) / 255;
    bb = (dst[2] * src[2]) / 255;
  } else if (mode === 'overlay') {
    const ch = (d, s) => (d < 128 ? (2 * d * s) / 255 : 255 - (2 * (255 - d) * (255 - s)) / 255);
    br = ch(dst[0], src[0]);
    bg = ch(dst[1], src[1]);
    bb = ch(dst[2], src[2]);
  } else {
    br = src[0];
    bg = src[1];
    bb = src[2];
  }
  return [
    clampByte(dst[0] + (br - dst[0]) * a),
    clampByte(dst[1] + (bg - dst[1]) * a),
    clampByte(dst[2] + (bb - dst[2]) * a),
  ];
}

function rotatePoint(dx, dy, deg) {
  if (!deg) return [dx, dy];
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [dx * cos - dy * sin, dx * sin + dy * cos];
}

/**
 * 将世界归一化坐标 (worldU, worldV) 逆变换到指定矩形图层的局部 [0,1]^2 坐标
 * 返回 null 表示点落在该图层旋转矩形外部
 */
export function worldToLayerLocal(worldU, worldV, rect) {
  if (!rect || !rect.w || !rect.h) return null;
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const [lx, ly] = rotatePoint(worldU - cx, worldV - cy, -(Number(rect.rotation) || 0));
  const u = lx / rect.w + 0.5;
  const v = ly / rect.h + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return [u, v];
}

/**
 * 将设备局部归一化坐标 (localU, localV) 经旋转缩放映射回桌面画布世界坐标
 */
export function deviceLocalToWorld(localU, localV, rect) {
  if (!rect) return [localU, localV];
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const dx = (localU - 0.5) * rect.w;
  const dy = (localV - 0.5) * rect.h;
  const [rx, ry] = rotatePoint(dx, dy, Number(rect.rotation) || 0);
  return [cx + rx, cy + ry];
}

/**
 * 计算 18 种音乐律动子风格在 (x, y) 处的能量强度 [0, 1]
 * - 当 extra.forDeviceLed 为真（向真实键盘/外设灯珠矩阵映射）时，去掉人为竖/横黑缝摩尔纹，
 *   并对高度阈值做 smoothstep 羽化，避免错位配列（如 QWERTY 65%/75%）键帽中心掉进暗缝形成“包裹空洞”。
 */
function evaluateMusicStyleIntensity(style, x, y, t, energy, beat, bandCount, extra = null) {
  const cx = (x - 0.5) * 2;
  const cy = (y - 0.5) * 2;
  const dist = Math.hypot(cx, cy);
  const angle = Math.atan2(cy, cx);
  const bass = extra?.bassEnergy ?? energy;
  const overall = extra?.overallEnergy ?? energy;
  const bandAt = extra?.bandAt || (() => energy);
  const forLed = Boolean(extra?.forDeviceLed);

  if (style === 'mirror-bars') {
    const mirrorPos = Math.abs(x - 0.5) * 2;
    const e = clamp(bandAt(mirrorPos), 0, 1);
    const vDist = Math.abs(y - 0.5) * 2;
    const frac = (mirrorPos * 10) % 1;
    const edgeDist = Math.min(frac, 1 - frac);
    const barMask = forLed ? 1.0 : 0.34 + 0.66 * smoothstep(0.03, 0.16, edgeDist);
    const reach = e * 1.08;
    const fill = smoothstep(reach + 0.09, reach - 0.07, vDist);
    const grad = 0.5 + 0.5 * (1 - clamp(vDist / Math.max(0.12, reach), 0, 1));
    return clamp(0.05 + fill * barMask * grad * 0.95, 0.05, 1);
  }
  if (style === 'vu-meter') {
    const level = clamp(overall * 0.65 + bass * 0.45 + beat * 0.22, 0, 1);
    const segs = 12;
    const frac = (x * segs) % 1;
    const edgeDist = Math.min(frac, 1 - frac);
    const mask = forLed ? 1.0 : 0.32 + 0.68 * smoothstep(0.03, 0.16, edgeDist);
    const fill = smoothstep(level + 0.06, level - 0.04, x);
    const vGrad = 0.68 + 0.32 * (1 - Math.abs(y - 0.5));
    return clamp(0.06 + fill * mask * vGrad * 0.94, 0.06, 1);
  }
  if (style === 'bass-fire') {
    const heightInv = 1 - y;
    const flicker = 0.5 + 0.5 * Math.sin(x * 13 + t * 5.2 + Math.cos(y * 7 - t * 3.8));
    const reach = 0.22 + bass * 0.78 + beat * 0.24;
    const fill = smoothstep(reach + 0.1, reach - 0.08, heightInv);
    const grad = 0.45 + 0.55 * clamp(heightInv / Math.max(0.12, reach), 0, 1);
    return clamp((0.04 + fill * grad * 0.96) * (0.62 + 0.55 * flicker), 0.03, 1);
  }
  if (style === 'aurora-audio') {
    const wave1 = 0.5 + 0.5 * Math.sin(x * 4.6 + t * 1.8 + Math.cos(y * 3.4 - t * 1.2));
    const wave2 = 0.5 + 0.5 * Math.cos(y * 4.2 - t * 1.4 + x * 2.1);
    const flow = clamp(wave1 * 0.55 + wave2 * 0.45, 0, 1);
    return clamp(0.14 + flow * (0.36 + overall * 0.65) + beat * 0.22, 0.08, 1);
  }

  if (style === 'expand') {
    const reach = 0.25 + (bass * 0.6 + overall * 0.4) * 1.15;
    const fill = smoothstep(reach + 0.14, reach - 0.08, dist);
    const core = 1 - clamp(dist / Math.max(0.12, reach), 0, 1) * 0.42;
    return clamp(0.04 + fill * core * 0.96, 0.04, 1);
  }
  if (style === 'heart') {
    const scale = 0.62 + beat * 0.34 + bass * 0.22;
    const hx = cx / scale;
    const hy = (-cy + 0.12) / scale;
    const eq = Math.pow(hx * hx + hy * hy - 0.65, 3) - hx * hx * hy * hy * hy;
    return eq <= 0 ? clamp(0.88 - Math.abs(eq) * 0.25, 0.3, 1) : clamp(Math.exp(-eq * 3.5) * 0.55, 0, 0.6);
  }
  if (style === 'star') {
    const rays = Math.pow(Math.max(0, Math.cos(angle * 5 - t * 2.2)), 4);
    const core = Math.exp(-Math.pow(dist / (0.35 + energy * 0.72), 2));
    return clamp(core * (0.45 + 0.65 * rays) + beat * 0.16 * rays, 0.04, 1);
  }
  if (style === 'ripple') {
    return clamp(Math.pow(0.5 + 0.5 * Math.sin(dist * 7.5 - t * 6.5), 2.2) * (0.28 + energy * 0.78), 0.04, 1);
  }
  if (style === 'wave') {
    const waveY = 0.5 + Math.sin(x * Math.PI * 3.2 - t * 4.5) * (0.14 + energy * 0.32);
    const d = Math.abs(y - waveY);
    const sigma = forLed ? 0.19 : 0.15;
    return clamp(Math.exp(-Math.pow(d / sigma, 2)) * (0.45 + energy * 0.6), 0.04, 1);
  }
  if (style === 'current') {
    const arcY = 0.5 + Math.sin(x * 16 + t * 14) * 0.1 * energy + Math.cos(x * 29 - t * 19) * 0.08 * beat;
    const d = Math.abs(y - arcY);
    const sigma = forLed ? 0.095 + energy * 0.07 : 0.045 + energy * 0.06;
    return clamp(Math.exp(-Math.pow(d / sigma, 2)) * (0.65 + beat * 0.35), 0.03, 1);
  }
  if (style === 'laser') {
    const sweep = 0.5 + 0.42 * Math.sin(t * 2.9);
    const d1 = Math.abs((x - sweep) * 0.9 + (y - 0.5) * 0.35);
    const d2 = Math.abs((x - (1 - sweep)) * 0.85 - (y - 0.5) * 0.4);
    const sigma = forLed ? 0.115 : 0.07;
    const beam = Math.exp(-Math.pow(d1 / sigma, 2)) + Math.exp(-Math.pow(d2 / sigma, 2));
    return clamp(beam * (0.4 + energy * 0.65), 0.04, 1);
  }
  if (style === 'neon') {
    const glow = clamp(0.18 + energy * 0.62 + beat * 0.3 * (1 - Math.abs(y - 0.5) * 0.9), 0.06, 1);
    return glow;
  }
  if (style === 'pulse') {
    const sideGlow = 1 - Math.min(1, Math.abs(cx) * 0.72);
    return clamp(0.14 + beat * 0.55 * sideGlow + energy * 0.45, 0.05, 1);
  }
  if (style === 'track') {
    const boxDist = Math.max(Math.abs(cx), Math.abs(cy));
    const band = Math.exp(-Math.pow((boxDist - 0.78) / 0.16, 2));
    const chase = Math.pow(0.5 + 0.5 * Math.sin(angle * 2 - t * 6.0), 1.6);
    return clamp(band * (0.28 + 0.72 * chase) * (0.45 + energy * 0.6), 0.03, 1);
  }
  if (style === 'stream') {
    const flow = Math.pow(0.5 + 0.5 * Math.sin(x * 7.5 - t * 5.2 + Math.cos(y * 3.1) * 1.1), 2);
    return clamp(0.12 + flow * (0.45 + energy * 0.55), 0.05, 1);
  }
  if (style === 'spotlight') {
    const sx = 0.5 + 0.3 * Math.cos(t * 1.8);
    const sy = 0.5 + 0.25 * Math.sin(t * 2.4);
    const sd = Math.hypot(x - sx, y - sy);
    return clamp(Math.exp(-Math.pow(sd / (0.22 + energy * 0.36), 2)) * (0.65 + beat * 0.35), 0.04, 1);
  }
  if (style === 'matrix') {
    if (forLed) {
      const rowLevels = 5;
      const rowCenter = (Math.floor(clamp(1 - y, 0, 0.999) * rowLevels) + 0.5) / rowLevels;
      const fill = smoothstep(energy + 0.1, energy - 0.06, rowCenter);
      const grad = 0.46 + 0.54 * clamp(rowCenter / Math.max(0.12, energy), 0, 1);
      return clamp(0.03 + fill * grad * 0.97, 0.03, 1);
    }
    const cols = Math.max(8, bandCount);
    const colFrac = (x * cols) % 1;
    const colEdge = Math.min(colFrac, 1 - colFrac);
    const gapMask = 0.26 + 0.74 * smoothstep(0.04, 0.18, colEdge);
    const rowStep = Math.floor((1 - y) * 8) / 8;
    const rowGap = ((1 - y) * 8) % 1;
    const rowEdge = Math.min(rowGap, 1 - rowGap);
    const yMask = 0.26 + 0.74 * smoothstep(0.05, 0.2, rowEdge);
    const fill = smoothstep(energy + 0.08, energy - 0.05, rowStep);
    const grad = 0.42 + 0.58 * clamp(rowStep / Math.max(0.1, energy), 0, 1);
    return clamp(0.03 + fill * grad * gapMask * yMask * 0.97, 0.03, 1);
  }

  // 默认 spectrum 柱状频谱（LED 去暗缝连续光场 + 画布柔和微缝羽化）
  const cols = Math.max(10, bandCount);
  const colFrac = (x * cols) % 1;
  const edgeDist = Math.min(colFrac, 1 - colFrac);
  const colMask = forLed ? 1.0 : 0.34 + 0.66 * smoothstep(0.03, 0.16, edgeDist);
  const heightFromBottom = 1 - y;
  if (energy <= 0.02) return 0;
  const barFill = smoothstep(energy + 0.09, energy - 0.06, heightFromBottom);
  if (barFill <= 0.004) return 0;
  const grad = 0.52 + 0.48 * clamp(heightFromBottom / Math.max(0.12, energy), 0, 1);
  return clamp(barFill * colMask * grad, 0, 1);
}

/**
 * 在归一化 2D 虚拟画布 `(u, v) ∈ [0, 1]^2` 上计算单个图层/采样点 RGB
 * 供 2D 舞台预览与真机矩阵推流共用同一套数学管线（100% 所见即所得）
 */
export function evaluateCanvasColorAt(u, v, timeSec, config, runtimeCtx = {}) {
  const x = clamp(u, 0, 1);
  const y = clamp(v, 0, 1);
  const speedIdx = clamp(Math.round(Number(config?.speed ?? 3)) - 1, 0, SPEED_MULTIPLIERS.length - 1);
  const speedMul = SPEED_MULTIPLIERS[speedIdx];
  const t = timeSec * speedMul;
  const effectId = config?.effectId || 'aurora';
  const colorMode = config?.colorMode || 'multi';
  const colors = Array.isArray(config?.colors) && config.colors.length > 0
    ? config.colors
    : ['#00E5FF', '#3B82F6', '#A855F7'];
  const direction = config?.direction || 'right';

  let rgb = [0, 229, 255];

  if (effectId === 'steady') {
    if (colorMode === 'solid') {
      rgb = hexToRgb(colors[0]);
    } else if (colorMode === 'rainbow') {
      rgb = hsvToRgb((x * 320 + y * 40) % 360, 0.94, 1.0);
    } else if (direction === 'outward' || direction === 'inward') {
      const dist = Math.hypot(x - 0.5, y - 0.5) * 1.414;
      rgb = samplePaletteGradient(colors, clamp(dist, 0, 1));
    } else {
      const axis = direction === 'down' ? y : direction === 'up' ? 1 - y : direction === 'left' ? 1 - x : x;
      rgb = samplePaletteGradient(colors, axis);
    }
  } else if (effectId === 'rainbow') {
    const hue = (t * 58 + x * 45 + y * 25) % 360;
    rgb = hsvToRgb(hue, 0.92, 1.0);
  } else if (effectId === 'wave') {
    let coord = x;
    if (direction === 'left') coord = 1 - x;
    else if (direction === 'down') coord = y;
    else if (direction === 'up') coord = 1 - y;
    const phase = (coord * 1.15 - t * 0.42) % 1;
    if (colorMode === 'solid') {
      const [br, bg, bb] = hexToRgb(colors[0]);
      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2));
      rgb = [clampByte(br * pulse), clampByte(bg * pulse), clampByte(bb * pulse)];
    } else if (colorMode === 'multi') {
      rgb = samplePaletteGradient([...colors, colors[0]], ((phase % 1) + 1) % 1);
    } else {
      rgb = hsvToRgb((((phase % 1) + 1) % 1) * 360, 0.95, 1.0);
    }
  } else if (effectId === 'expansion') {
    const dist = Math.hypot(x - 0.5, (y - 0.5) * 0.85) * 1.65;
    const sign = direction === 'inward' ? 1 : -1;
    const ring = ((dist + sign * t * 0.48) % 1 + 1) % 1;
    if (colorMode === 'solid') {
      const [br, bg, bb] = hexToRgb(colors[0]);
      const glow = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.cos(ring * Math.PI * 2), 1.6);
      rgb = [clampByte(br * glow), clampByte(bg * glow), clampByte(bb * glow)];
    } else if (colorMode === 'multi') {
      rgb = samplePaletteGradient([...colors, colors[0]], ring);
    } else {
      rgb = hsvToRgb(ring * 360, 0.95, 1.0);
    }
  } else if (effectId === 'breathing') {
    const wave = 0.14 + 0.86 * (0.5 - 0.5 * Math.cos(t * 1.65));
    if (colorMode === 'solid') {
      const [br, bg, bb] = hexToRgb(colors[0]);
      rgb = [clampByte(br * wave), clampByte(bg * wave), clampByte(bb * wave)];
    } else {
      const cycle = ((t * 0.14) % 1 + 1) % 1;
      const [br, bg, bb] = colorMode === 'rainbow'
        ? hsvToRgb(cycle * 360, 0.92, 1)
        : samplePaletteGradient([...colors, colors[0]], cycle);
      rgb = [clampByte(br * wave), clampByte(bg * wave), clampByte(bb * wave)];
    }
  } else if (effectId === 'time-cycle') {
    const activeHour = config?.followSystemTime === false
      ? Number(config?.previewHour ?? 18)
      : new Date().getHours() + new Date().getMinutes() / 60;
    const palette = getTimeCyclePalette(activeHour);
    const drift = 0.5 + 0.5 * Math.sin(x * Math.PI * 1.2 + y * 0.9 + timeSec * 0.35);
    rgb = samplePaletteGradient(palette, drift);
  } else if (effectId === 'music') {
    const bands = runtimeCtx.audioBands;
    const bandCount = bands && bands.length > 0 ? bands.length : 16;
    const sampleBand = (pos01) => {
      const p = clamp(pos01, 0, 1);
      if (bands && bands.length > 0) {
        const f = p * (bands.length - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(bands.length - 1, i0 + 1);
        const frac = f - i0;
        return clamp(bands[i0] + (bands[i1] - bands[i0]) * frac, 0, 1);
      }
      const waveA = 0.42 + 0.38 * Math.sin(t * 2.8 + p * Math.PI * 2.6);
      const waveB = 0.2 + 0.26 * Math.max(0, Math.sin(t * 5.2 - Math.abs(p - 0.5) * 5.0));
      return clamp(waveA + waveB, 0, 1);
    };
    const bassEnergy = clamp((sampleBand(0.05) + sampleBand(0.12) + sampleBand(0.2)) / 3, 0, 1);
    const midEnergy = clamp((sampleBand(0.35) + sampleBand(0.5) + sampleBand(0.62)) / 3, 0, 1);
    const trebleEnergy = clamp((sampleBand(0.75) + sampleBand(0.86) + sampleBand(0.95)) / 3, 0, 1);
    const overallEnergy = clamp(bassEnergy * 0.46 + midEnergy * 0.34 + trebleEnergy * 0.2, 0, 1);
    const energy = sampleBand(x);
    const beat =
      runtimeCtx.beatStrength ??
      (runtimeCtx.beatPulse > 0
        ? clamp(runtimeCtx.beatPulse, 0, 1)
        : Math.max(0, Math.sin(t * 4.2)));
    const style = config?.musicStyle || 'spectrum';
    const intensity = evaluateMusicStyleIntensity(style, x, y, t, energy, beat, bandCount, {
      bassEnergy,
      midEnergy,
      trebleEnergy,
      overallEnergy,
      bandAt: sampleBand,
      forDeviceLed: Boolean(runtimeCtx.forDeviceLed),
    });
    const gradAxis = style === 'spectrum' || style === 'matrix' || style === 'bass-fire'
      ? 1 - y
      : style === 'vu-meter'
        ? x
        : style === 'mirror-bars'
          ? Math.abs(x - 0.5) * 2
          : x;
    const baseColor = colorMode === 'solid'
      ? hexToRgb(colors[0])
      : colorMode === 'rainbow'
        ? hsvToRgb((gradAxis * 300 + t * 50) % 360, 0.94, 1)
        : samplePaletteGradient(colors, gradAxis);
    rgb = [
      clampByte(baseColor[0] * intensity),
      clampByte(baseColor[1] * intensity),
      clampByte(baseColor[2] * intensity),
    ];
  } else if (effectId === 'screen') {
    const screenFrame = runtimeCtx.screenFrame;
    const [sx, sy] = resolveScreenSampleCoords(x, y, config);

    if (screenFrame && screenFrame.data && screenFrame.width > 0 && screenFrame.height > 0) {
      const fw = screenFrame.width;
      const fh = screenFrame.height;
      const fx = clamp(sx, 0, 1) * Math.max(0, fw - 1);
      const fy = clamp(sy, 0, 1) * Math.max(0, fh - 1);
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const x1 = Math.min(fw - 1, x0 + 1);
      const y1 = Math.min(fh - 1, y0 + 1);
      const tx = fx - x0;
      const ty = fy - y0;
      const i00 = (y0 * fw + x0) * 4;
      const i10 = (y0 * fw + x1) * 4;
      const i01 = (y1 * fw + x0) * 4;
      const i11 = (y1 * fw + x1) * 4;
      const d = screenFrame.data;
      const r0 = d[i00] + (d[i10] - d[i00]) * tx;
      const r1 = d[i01] + (d[i11] - d[i01]) * tx;
      const g0 = d[i00 + 1] + (d[i10 + 1] - d[i00 + 1]) * tx;
      const g1 = d[i01 + 1] + (d[i11 + 1] - d[i01 + 1]) * tx;
      const b0 = d[i00 + 2] + (d[i10 + 2] - d[i00 + 2]) * tx;
      const b1 = d[i01 + 2] + (d[i11 + 2] - d[i01 + 2]) * tx;
      rgb = [
        clampByte(r0 + (r1 - r0) * ty),
        clampByte(g0 + (g1 - g0) * ty),
        clampByte(b0 + (b1 - b0) * ty),
      ];
    } else {
      const w1 = Math.sin(sx * 3.4 + timeSec * 0.65) * 0.5 + 0.5;
      const w2 = Math.cos(sy * 2.9 - timeSec * 0.48) * 0.5 + 0.5;
      const hue = (195 + w1 * 125 + w2 * 55 + timeSec * 12) % 360;
      rgb = hsvToRgb(hue, 0.84, 0.78 + 0.22 * w2);
    }
  } else if (effectId === 'cyber-neon') {
    const axis =
      direction === 'left'
        ? 1 - x
        : direction === 'down'
          ? y
          : direction === 'up'
            ? 1 - y
            : direction === 'outward'
              ? Math.hypot(x - 0.5, y - 0.5) * 1.5
              : direction === 'inward'
                ? 1 - Math.hypot(x - 0.5, y - 0.5) * 1.5
                : x;
    const p1 = Math.pow(0.5 + 0.5 * Math.sin(axis * 6.8 - t * 2.2), 2.2);
    const p2 = Math.pow(0.5 + 0.5 * Math.cos(axis * 4.4 + y * 2.6 + t * 1.5), 3.0);
    const scanline = 0.88 + 0.12 * Math.sin(y * 72 + t * 3.0);
    const mix = clamp(p1 * 0.65 + p2 * 0.55, 0, 1);
    const base =
      colorMode === 'solid'
        ? hexToRgb(colors[0])
        : colorMode === 'multi'
          ? samplePaletteGradient(colors, mix)
          : samplePaletteGradient(['#FF0080', '#7928CA', '#00E5FF'], mix);
    const glow = clamp((0.22 + 0.78 * mix + 0.25 * p1 * p2) * scanline, 0, 1);
    rgb = [clampByte(base[0] * glow), clampByte(base[1] * glow), clampByte(base[2] * glow)];
  } else if (effectId === 'lava') {
    const wx = x + 0.16 * Math.sin(y * 5.2 + t * 0.65);
    const wy = y + 0.16 * Math.cos(x * 4.6 - t * 0.55);
    const n1 = Math.sin(wx * 5.4 + t * 0.8) * 0.5 + 0.5;
    const n2 = Math.cos(wy * 6.2 - t * 0.62 + n1 * 2.4) * 0.5 + 0.5;
    const n3 = Math.sin((wx + wy) * 4.2 + n2 * 1.9 - t * 0.45) * 0.5 + 0.5;
    const heat = clamp(Math.pow(n1 * 0.4 + n2 * 0.35 + n3 * 0.25, 1.35), 0, 1);
    const palette =
      colorMode === 'solid'
        ? ['#240000', colors[0], '#FFE4B5']
        : colorMode === 'multi'
          ? colors
          : ['#2B000A', '#B91C1C', '#F97316', '#FDE047'];
    const c = samplePaletteGradient(palette, heat);
    const mul = 0.25 + 0.75 * heat;
    rgb = [clampByte(c[0] * mul), clampByte(c[1] * mul), clampByte(c[2] * mul)];
  } else if (effectId === 'nebula') {
    const dx = x - 0.5;
    const dy = (y - 0.5) * 0.85;
    const r = Math.hypot(dx, dy) * 2.0;
    const theta = Math.atan2(dy, dx);
    const dirSign = direction === 'left' || direction === 'inward' ? -1 : 1;
    const spiral = 0.5 + 0.5 * Math.sin(theta * 3 - r * 7.5 + dirSign * t * 1.4);
    const halo = Math.exp(-Math.pow(r / 1.05, 1.8));
    const core = Math.exp(-Math.pow(r / 0.32, 2.0));
    const vMix = clamp(spiral * 0.62 * halo + core * 0.68, 0, 1);
    const palette =
      colorMode === 'solid'
        ? ['#0B0620', colors[0]]
        : colorMode === 'multi'
          ? colors
          : ['#1E1B4B', '#7C3AED', '#EC4899', '#38BDF8'];
    const base = samplePaletteGradient(palette, vMix);
    const lum = clamp(0.16 + 0.84 * vMix + 0.18 * halo, 0, 1);
    rgb = [clampByte(base[0] * lum), clampByte(base[1] * lum), clampByte(base[2] * lum)];
  } else if (effectId === 'meteor') {
    const dir = direction === 'left' ? -1 : 1;
    let energy = 0;
    let tintMix = 0;
    const streakCount = 5;
    for (let i = 0; i < streakCount; i += 1) {
      const seed = i * 1.37 + 0.4;
      const speedVar = 0.42 + (i % 3) * 0.14;
      const headU = ((t * speedVar + seed) % 1.45) - 0.22;
      const laneV = 0.14 + ((i * 0.19 + 0.08) % 0.72);
      const px = direction === 'down' || direction === 'up' ? y : x;
      const py = direction === 'down' || direction === 'up' ? x : y;
      const targetPos = dir > 0 ? px : 1 - px;
      const slant = direction === 'down' || direction === 'up' ? 0.08 : 0.22;
      const expectedV = laneV + (targetPos - headU) * slant;
      const crossDist = Math.abs(py - expectedV);
      if (crossDist > 0.09) continue;
      const along = headU - targetPos;
      if (along < -0.02 || along > 0.48) continue;
      const tail = along < 0 ? Math.exp(-Math.pow(along / 0.018, 2)) : Math.exp(-along * 7.5);
      const widthMask = Math.exp(-Math.pow(crossDist / 0.032, 2));
      const e = tail * widthMask;
      if (e > energy) {
        energy = e;
        tintMix = i / (streakCount - 1);
      }
    }
    const base =
      colorMode === 'solid'
        ? hexToRgb(colors[0])
        : colorMode === 'multi'
          ? samplePaletteGradient(colors, tintMix)
          : hsvToRgb((195 + tintMix * 130 + t * 22) % 360, 0.85, 1);
    const e = clamp(energy * 1.25, 0, 1);
    rgb = [
      clampByte(8 + base[0] * e + 120 * Math.pow(e, 3)),
      clampByte(12 + base[1] * e + 120 * Math.pow(e, 3)),
      clampByte(22 + base[2] * e + 130 * Math.pow(e, 3)),
    ];
  } else if (effectId === 'starfield') {
    let glow = 0;
    let tintMix = 0;
    const starCount = 12;
    for (let i = 0; i < starCount; i += 1) {
      const sx = (((Math.sin(i * 12.9898 + 1.2) * 43758.5453) % 1) + 1) % 1;
      const sy = (((Math.sin(i * 78.233 + 3.7) * 43758.5453) % 1) + 1) % 1;
      const dist = Math.hypot(x - (0.08 + sx * 0.84), y - (0.1 + sy * 0.8));
      const radius = 0.055 + (i % 3) * 0.022;
      if (dist > radius * 2.2) continue;
      const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * (1.8 + (i % 4) * 0.55) + i * 2.1), 2.4);
      const s = Math.exp(-Math.pow(dist / radius, 2)) * twinkle;
      if (s > glow) {
        glow = s;
        tintMix = i / (starCount - 1);
      }
    }
    const base =
      colorMode === 'solid'
        ? hexToRgb(colors[0])
        : colorMode === 'multi'
          ? samplePaletteGradient(colors, tintMix)
          : hsvToRgb((210 + tintMix * 120 + t * 14) % 360, 0.55, 1);
    const g = clamp(glow * 1.15, 0, 1);
    rgb = [
      clampByte(6 + base[0] * g),
      clampByte(10 + base[1] * g),
      clampByte(24 + base[2] * g),
    ];
  } else if (effectId === 'fire') {
    const heightInv = 1 - y;
    const n1 = Math.sin(x * 9.5 + t * 1.8) * 0.5 + 0.5;
    const n2 = Math.cos(x * 15.2 - y * 8.4 + t * 3.4) * 0.5 + 0.5;
    const n3 = Math.sin((x + y * 0.6) * 11.0 + t * 4.6) * 0.5 + 0.5;
    const turb = n1 * 0.35 + n2 * 0.4 + n3 * 0.25;
    const flame = clamp((heightInv * 1.25 - 0.12) * (0.55 + 0.85 * turb), 0, 1);
    const palette =
      colorMode === 'solid'
        ? ['#180200', colors[0], '#FFF7CC']
        : colorMode === 'multi'
          ? colors
          : ['#1A0200', '#DC2626', '#F97316', '#FACC15', '#FEF9C3'];
    const c = samplePaletteGradient(palette, flame);
    const alpha = Math.pow(flame, 1.15);
    rgb = [clampByte(c[0] * alpha), clampByte(c[1] * alpha), clampByte(c[2] * alpha)];
  } else if (effectId === 'rain-ripple') {
    let rippleEnergy = 0;
    let tintMix = 0;
    const drops = 5;
    for (let i = 0; i < drops; i += 1) {
      const cycle = ((t * 0.48 + i * 0.21) % 1 + 1) % 1;
      const cx = 0.16 + (((Math.sin(i * 41.7 + Math.floor(t * 0.48 + i * 0.21) * 17.3) * 43758.5) % 1 + 1) % 1) * 0.68;
      const cy = 0.18 + (((Math.cos(i * 29.1 + Math.floor(t * 0.48 + i * 0.21) * 11.9) * 23421.3) % 1 + 1) % 1) * 0.64;
      const dist = Math.hypot((x - cx) * 1.25, y - cy);
      const ringR = cycle * 0.62;
      const fade = Math.pow(1 - cycle, 1.3);
      const ring = Math.exp(-Math.pow((dist - ringR) / 0.048, 2)) * fade;
      if (ring > rippleEnergy) {
        rippleEnergy = ring;
        tintMix = i / (drops - 1);
      }
    }
    const base =
      colorMode === 'solid'
        ? hexToRgb(colors[0])
        : colorMode === 'multi'
          ? samplePaletteGradient(colors, tintMix)
          : hsvToRgb((190 + tintMix * 90 + t * 20) % 360, 0.88, 1);
    const re = clamp(rippleEnergy * 1.2, 0, 1);
    rgb = [
      clampByte(6 + base[0] * re),
      clampByte(12 + base[1] * re),
      clampByte(20 + base[2] * re),
    ];
  } else if (effectId === 'radar') {
    const dx = x - 0.5;
    const dy = (y - 0.5) * 0.85;
    const dist = Math.hypot(dx, dy) * 2.0;
    const angle = Math.atan2(dy, dx);
    const dirSign = direction === 'left' || direction === 'inward' ? -1 : 1;
    const beamAngle = dirSign * t * 1.9;
    let delta = ((beamAngle - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const sweep = Math.exp(-delta * 3.8);
    const rings = Math.pow(0.5 + 0.5 * Math.cos(dist * Math.PI * 5.0), 10) * 0.25;
    const mask = dist <= 1.25 ? 1 : Math.max(0, 1 - (dist - 1.25) * 2.5);
    const power = clamp((sweep * 0.92 + rings) * mask, 0, 1);
    const base =
      colorMode === 'solid'
        ? hexToRgb(colors[0])
        : colorMode === 'multi'
          ? samplePaletteGradient(colors, clamp(1 - delta / (Math.PI * 2), 0, 1))
          : samplePaletteGradient(['#064E3B', '#10B981', '#6EE7B7'], power);
    rgb = [clampByte(base[0] * power), clampByte(base[1] * power), clampByte(base[2] * power)];
  } else if (effectId === 'custom-shader') {
    const pattern = config?.customPattern || 'linear';
    const angleRad = ((Number(config?.customAngle ?? 35) || 0) * Math.PI) / 180;
    const scale = clamp(Number(config?.customScale ?? 1.4), 0.5, 4.0);
    const softness = clamp(Number(config?.customSoftness ?? 60) / 100, 0, 1);
    const dx = x - 0.5;
    const dy = y - 0.5;
    const rx = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
    const ry = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);

    let wave = 0;
    if (pattern === 'radial') {
      const dist = Math.hypot(dx, dy) * 2.0 * scale;
      wave = 0.5 + 0.5 * Math.sin(dist * Math.PI - t * 2.2);
    } else if (pattern === 'conic') {
      const ang = Math.atan2(ry, rx);
      wave = (((ang / (Math.PI * 2)) * scale - t * 0.35) % 1 + 1) % 1;
    } else if (pattern === 'plasma') {
      const p1 = Math.sin(rx * 5.2 * scale + t * 1.4);
      const p2 = Math.cos(ry * 4.8 * scale - t * 1.1);
      const p3 = Math.sin((rx + ry) * 3.8 * scale + t * 0.9);
      wave = 0.5 + 0.5 * ((p1 + p2 + p3) / 3);
    } else if (pattern === 'checker') {
      const cx = Math.floor((rx + 2) * scale * 2.4 + t * 0.5);
      const cy = Math.floor((ry + 2) * scale * 2.4);
      wave = Math.abs(cx + cy) % 2 === 0 ? 0.92 : 0.14;
    } else {
      wave = ((rx * scale + 0.5 - t * 0.38) % 1 + 1) % 1;
    }

    const sharp = wave >= 0.5 ? 1 : 0.12;
    const shaped = clamp(sharp + (wave - sharp) * softness, 0, 1);
    if (colorMode === 'solid') {
      const [br, bg, bb] = hexToRgb(colors[0]);
      rgb = [clampByte(br * shaped), clampByte(bg * shaped), clampByte(bb * shaped)];
    } else if (colorMode === 'rainbow') {
      rgb = hsvToRgb(((shaped * 360 + t * 28) % 360 + 360) % 360, 0.92, 0.25 + 0.75 * shaped);
    } else {
      rgb = samplePaletteGradient(colors, shaped);
    }
  } else if (effectId === 'media') {
    const asset =
      runtimeCtx.mediaAssets?.get(config?.mediaId) ||
      (typeof rgbSyncEngine !== 'undefined' ? rgbSyncEngine.getMediaAsset?.(config?.mediaId) : null);
    if (asset) {
      rgb = sampleMediaAssetAt(asset, x, y, timeSec, {
        ...config,
        stageAspect: runtimeCtx.stageAspect || 1.6,
      });
    } else {
      const shimmer = Math.round(24 + 14 * (0.5 + 0.5 * Math.sin((x + y) * 14 - timeSec * 2.2)));
      rgb = [shimmer, shimmer + 2, shimmer + 8];
    }
  } else if (effectId === 'sakura-drift') {
    let petal = 0;
    for (let i = 0; i < 8; i += 1) {
      const px = ((1.15 - (t * (0.14 + (i % 3) * 0.04) + i * 0.17) % 1.3) + 1.3) % 1.3 - 0.1;
      const py = (((t * (0.18 + (i % 4) * 0.03) + i * 0.23) % 1.2) - 0.1) + 0.04 * Math.sin(t * 2.2 + i);
      const d = Math.hypot((x - px) * 1.3, y - py);
      if (d < 0.18) petal = Math.max(petal, Math.exp(-Math.pow(d / 0.068, 2)));
    }
    const moon = 0.2 + 0.18 * (0.5 + 0.5 * Math.sin(x * 3.1 + y * 2.4 - t * 0.55));
    const palette = colorMode === 'solid'
      ? ['#260A18', colors[0]]
      : colorMode === 'multi'
        ? colors
        : ['#260A18', '#F472B6', '#FCE7F3'];
    const base = samplePaletteGradient(palette, clamp(moon + petal * 0.72, 0, 1));
    const lum = clamp(0.24 + moon * 0.4 + petal * 0.85, 0, 1);
    rgb = [clampByte(base[0] * lum), clampByte(base[1] * lum), clampByte(base[2] * lum)];
  } else if (effectId === 'heartbeat-bloom') {
    const cycle = ((t * 0.65) % 1 + 1) % 1;
    const b1 = Math.exp(-Math.pow((cycle - 0.14) / 0.075, 2));
    const b2 = Math.exp(-Math.pow((cycle - 0.34) / 0.095, 2)) * 0.78;
    const beat = Math.max(b1, b2);
    const scale = 0.62 + beat * 0.24;
    const hx = ((x - 0.5) * 2.3) / scale;
    const hy = (-(y - 0.5) * 2.1 + 0.1) / scale;
    const eq = Math.pow(hx * hx + hy * hy - 0.65, 3) - hx * hx * hy * hy * hy;
    const heart = eq <= 0 ? clamp(0.88 - Math.abs(eq) * 0.2, 0.35, 1) : clamp(Math.exp(-eq * 3.2) * 0.55, 0, 0.55);
    const ring = Math.exp(-Math.pow((Math.hypot(x - 0.5, y - 0.5) - cycle * 0.75) / 0.09, 2)) * (1 - cycle) * 0.48;
    const v = clamp(heart * (0.45 + 0.6 * beat) + ring, 0, 1);
    const palette = colorMode === 'solid'
      ? ['#240718', colors[0]]
      : colorMode === 'multi'
        ? colors
        : ['#240718', '#FB7185', '#FDE047'];
    const c = samplePaletteGradient(palette, v);
    rgb = [clampByte(c[0] * (0.18 + 0.82 * v)), clampByte(c[1] * (0.18 + 0.82 * v)), clampByte(c[2] * (0.18 + 0.82 * v))];
  } else if (effectId === 'ink-jiangnan') {
    const w1 = Math.sin(x * 3.6 + t * 0.55 + 0.7 * Math.cos(y * 3.2 - t * 0.4));
    const w2 = Math.cos(y * 4.4 - t * 0.48 + 0.8 * Math.sin(x * 2.8 + t * 0.35));
    const ink = clamp(0.5 + 0.28 * w1 + 0.22 * w2, 0, 1);
    const palette = colorMode === 'solid'
      ? ['#071D2E', colors[0], '#E0F2FE']
      : colorMode === 'multi'
        ? colors
        : ['#082F49', '#0284C7', '#BAE6FD', '#F0F9FF'];
    const c = samplePaletteGradient(palette, ink);
    const lum = 0.26 + 0.74 * Math.pow(ink, 0.9);
    rgb = [clampByte(c[0] * lum), clampByte(c[1] * lum), clampByte(c[2] * lum)];
  } else if (effectId === 'frost-tide') {
    const ridge1 = Math.pow(0.5 + 0.5 * Math.sin(x * 7.2 - y * 4.2 - t * 1.1), 4);
    const ridge2 = Math.pow(0.5 + 0.5 * Math.cos(x * 5.6 + y * 6.8 + t * 0.85), 3);
    const frost = clamp(ridge1 * 0.65 + ridge2 * 0.52, 0, 1);
    const palette = colorMode === 'solid'
      ? ['#081426', colors[0], '#E0F2FE']
      : colorMode === 'multi'
        ? colors
        : ['#0B172A', '#0EA5E9', '#7DD3FC', '#F0F9FF'];
    const c = samplePaletteGradient(palette, frost);
    const lum = 0.22 + 0.78 * frost;
    rgb = [clampByte(c[0] * lum), clampByte(c[1] * lum), clampByte(c[2] * lum)];
  } else if (effectId === 'dual-slash') {
    const dir = direction === 'left' ? -1 : 1;
    const cyc = ((t * 0.78) % 1.4 + 1.4) % 1.4 - 0.2;
    const s1Pos = dir > 0 ? cyc : 1 - cyc;
    const d1 = Math.abs((x - s1Pos) * 0.82 + (y - 0.5) * 0.58);
    const d2 = Math.abs((x - (1 - s1Pos)) * 0.82 - (y - 0.5) * 0.58);
    const b1 = Math.exp(-Math.pow(d1 / 0.055, 2));
    const b2 = Math.exp(-Math.pow(d2 / 0.055, 2));
    const c1 = colorMode === 'solid' ? hexToRgb(colors[0]) : hexToRgb(colors[0] || '#00E5FF');
    const c2 = colorMode === 'solid' ? hexToRgb(colors[0]) : hexToRgb(colors[colors.length - 1] || '#EC4899');
    rgb = [
      clampByte(10 + c1[0] * b1 + c2[0] * b2),
      clampByte(10 + c1[1] * b1 + c2[1] * b2),
      clampByte(24 + c1[2] * b1 + c2[2] * b2),
    ];
  } else if (effectId === 'prism-triangle') {
    const dx = (x - 0.5) * 2.0;
    const dy = (y - 0.56) * 2.1;
    const rot = t * 0.45;
    const rx = dx * Math.cos(rot) - dy * Math.sin(rot);
    const ry = dx * Math.sin(rot) + dy * Math.cos(rot);
    const triDist = Math.max(Math.abs(rx) * 0.866 + ry * 0.5, -ry);
    const pulse = ((triDist * 1.45 - t * 0.85) % 1 + 1) % 1;
    const edge = Math.exp(-Math.pow((pulse - 0.5) / 0.14, 2));
    const palette = colorMode === 'solid'
      ? ['#0B1026', colors[0]]
      : colorMode === 'multi'
        ? colors
        : ['#1E1B4B', '#3B82F6', '#38BDF8', '#C084FC'];
    const c = samplePaletteGradient(palette, clamp(edge + triDist * 0.25, 0, 1));
    const lum = 0.18 + 0.82 * edge;
    rgb = [clampByte(c[0] * lum), clampByte(c[1] * lum), clampByte(c[2] * lum)];
  } else if (effectId === 'blue-rose') {
    const dx = x - 0.5;
    const dy = (y - 0.5) * 0.85;
    const r = Math.hypot(dx, dy) * 2.0;
    const ang = Math.atan2(dy, dx);
    const petals = 0.5 + 0.5 * Math.cos(ang * 5 - r * 5.2 + t * 0.9);
    const layers = 0.5 + 0.5 * Math.sin(r * 7.5 - t * 1.1);
    const bloom = clamp((petals * 0.62 + layers * 0.38) * Math.exp(-Math.pow(r / 1.15, 1.8)), 0, 1);
    const palette = colorMode === 'solid'
      ? ['#020617', colors[0]]
      : colorMode === 'multi'
        ? colors
        : ['#020617', '#1D4ED8', '#38BDF8', '#DBEAFE'];
    const c = samplePaletteGradient(palette, bloom);
    rgb = [clampByte(c[0] * (0.14 + 0.86 * bloom)), clampByte(c[1] * (0.14 + 0.86 * bloom)), clampByte(c[2] * (0.14 + 0.86 * bloom))];
  } else if (effectId === 'ember-cat') {
    const hearth = Math.exp(-Math.pow((x - 0.5) / 0.42, 2)) * (0.45 + 0.55 * (1 - y));
    const flicker = 0.65 + 0.35 * Math.sin(t * 4.2 + x * 9.0 + Math.cos(t * 2.7 + y * 6.0));
    const spark = Math.pow(0.5 + 0.5 * Math.sin(x * 19 - t * 3.1) * Math.cos(y * 14 + t * 2.4), 6) * 0.5;
    const heat = clamp(hearth * flicker + spark, 0, 1);
    const palette = colorMode === 'solid'
      ? ['#1F0700', colors[0], '#FEF08A']
      : colorMode === 'multi'
        ? colors
        : ['#2B0900', '#DC2626', '#EA580C', '#FACC15'];
    const c = samplePaletteGradient(palette, heat);
    rgb = [clampByte(c[0] * (0.18 + 0.82 * heat)), clampByte(c[1] * (0.18 + 0.82 * heat)), clampByte(c[2] * (0.18 + 0.82 * heat))];
  } else if (effectId === 'ai-procedural') {
    rgb = evaluateProceduralSpecAt(x, y, t, config?.proceduralSpec, runtimeCtx);
  } else {
    // 默认 aurora 极光星云
    const n1 = Math.sin(x * 4.2 + t * 0.95) * 0.5 + 0.5;
    const n2 = Math.cos(y * 3.6 - t * 0.72 + x * 1.8) * 0.5 + 0.5;
    const mix = clamp(n1 * 0.55 + n2 * 0.45, 0, 1);
    if (colorMode === 'solid') {
      const [br, bg, bb] = hexToRgb(colors[0]);
      const shade = 0.35 + 0.65 * mix;
      rgb = [clampByte(br * shade), clampByte(bg * shade), clampByte(bb * shade)];
    } else if (colorMode === 'rainbow') {
      rgb = hsvToRgb((mix * 280 + t * 28) % 360, 0.9, 0.95);
    } else {
      rgb = samplePaletteGradient(colors, mix);
    }
  }

  // 叠加独立调用时的旧版涟漪
  const ripples = runtimeCtx.ripples;
  if (Array.isArray(ripples) && ripples.length > 0) {
    rgb = applyInteractiveOverlay(rgb, x, y, timeSec, ripples, null, null);
  }

  const globalBright = clamp(Number(config?.brightness ?? 85) / 100, 0, 1);
  return [
    clampByte(rgb[0] * globalBright),
    clampByte(rgb[1] * globalBright),
    clampByte(rgb[2] * globalBright),
  ];
}

function applyInteractiveOverlay(baseRgb, x, y, timeSec, ripples, notificationPulse, sedentaryPulse) {
  let outR = baseRgb[0];
  let outG = baseRgb[1];
  let outB = baseRgb[2];

  // 1. 按键互动粒子层（4 种风格 + 亮起/熄灭拖尾包络 + 可选触发压暗底层）
  if (Array.isArray(ripples) && ripples.length > 0) {
    let maxDimFactor = 0;
    let addR = 0;
    let addG = 0;
    let addB = 0;
    for (let i = 0; i < ripples.length; i += 1) {
      const rp = ripples[i];
      const age = timeSec - rp.bornAt;
      const attackSec = clamp(Number(rp.attackSec ?? 0.06), 0.01, 0.5);
      const releaseSec = clamp(Number(rp.releaseSec ?? 1.25), 0.15, 2.5);
      const speed = clamp(Number(rp.speed ?? 1.0), 0.4, 2.5);
      const radiusScale = clamp(Number(rp.radius ?? 100), 20, 150) / 100;
      const totalDur = (attackSec + releaseSec) / Math.max(0.4, speed * 0.7 + 0.3);
      if (age < 0 || age > totalDur) continue;

      // 区域框选过滤（支持任意旋转矩形，仅作用在选定区域内，多设备互不串扰）
      let regionMask = 1;
      if (rp.scopeMode === 'region' && rp.region && typeof rp.region === 'object') {
        const rg = rp.region;
        const rot = Number(rg.rotation) || 0;
        let dxIn;
        let dyIn;
        if (rot) {
          const cx = rg.x + rg.w * 0.5;
          const cy = rg.y + rg.h * 0.5;
          const [lx, ly] = rotatePoint(x - cx, y - cy, -rot);
          dxIn = rg.w * 0.5 - Math.abs(lx);
          dyIn = rg.h * 0.5 - Math.abs(ly);
        } else {
          dxIn = Math.min(x - rg.x, rg.x + rg.w - x);
          dyIn = Math.min(y - rg.y, rg.y + rg.h - y);
        }
        const minEdge = Math.min(dxIn, dyIn);
        if (minEdge <= -0.015) continue;
        regionMask = minEdge < 0.015 ? clamp((minEdge + 0.015) / 0.03, 0, 1) : 1;
      }

      const scaledAge = age * speed;
      const env = scaledAge < attackSec
        ? scaledAge / attackSec
        : Math.max(0, 1 - (scaledAge - attackSec) / Math.max(0.15, releaseSec));
      const dimPct = clamp(Number(rp.backgroundDim ?? 0), 0, 80) / 100;
      if (dimPct > 0 && env * dimPct * regionMask > maxDimFactor) {
        maxDimFactor = env * dimPct * regionMask;
      }

      const style = rp.style || 'ripple';
      const dist = Math.hypot(x - rp.x, y - rp.y);
      let strength = 0;

      if (style === 'ghost') {
        strength = Math.exp(-Math.pow(dist / Math.max(0.04, 0.14 * radiusScale), 2)) * env * env * 0.95;
      } else if (style === 'aurora-touch') {
        const radius = (0.08 + scaledAge * 0.45) * radiusScale;
        const swirl = 0.5 + 0.5 * Math.sin(Math.atan2(y - rp.y, x - rp.x) * 3 + scaledAge * 5.2);
        strength = Math.exp(-Math.pow((dist - radius) / Math.max(0.04, 0.12 * radiusScale), 2)) * (0.45 + 0.55 * swirl) * env;
      } else if (style === 'heartbeat') {
        const beat1 = Math.exp(-Math.pow((scaledAge - 0.14) / 0.1, 2));
        const beat2 = Math.exp(-Math.pow((scaledAge - 0.38) / 0.12, 2)) * 0.85;
        const envelope = Math.max(beat1, beat2, env * 0.38);
        strength = Math.exp(-Math.pow(dist / Math.max(0.05, (0.18 + scaledAge * 0.55) * radiusScale), 2)) * envelope * env;
      } else {
        // ripple 默认按键涟漪
        const radius = (scaledAge / Math.max(0.35, attackSec + releaseSec)) * 1.15 * radiusScale;
        strength = Math.exp(-Math.pow((dist - radius) / Math.max(0.035, 0.09 * radiusScale), 2)) * env * 0.95;
      }

      strength *= regionMask;
      if (strength > 0.015) {
        let colorRgb = rp.rgb;
        if (rp.colorMode === 'multi' && Array.isArray(rp.colors) && rp.colors.length >= 2) {
          const gradT = ((dist / Math.max(0.18, 0.65 * radiusScale)) + scaledAge * 0.25) % 1;
          colorRgb = samplePaletteGradient(rp.colors, clamp(gradT, 0, 1));
        } else if (rp.colorMode === 'rainbow') {
          const seed = Number.isFinite(Number(rp.hueSeed)) ? Number(rp.hueSeed) : 180;
          colorRgb = hsvToRgb((seed + dist * 220 + scaledAge * 140) % 360, 0.92, 1);
        }
        addR += colorRgb[0] * strength;
        addG += colorRgb[1] * strength;
        addB += colorRgb[2] * strength;
      }
    }
    if (maxDimFactor > 0.005) {
      const keep = 1 - clamp(maxDimFactor, 0, 0.82);
      outR *= keep;
      outG *= keep;
      outB *= keep;
    }
    outR += addR;
    outG += addG;
    outB += addB;
  }

  // 2. 消息通知全幅脉冲闪烁（默认清晰闪烁 2 下，次数/速度/时长可自定义）
  if (notificationPulse && notificationPulse.bornAt !== undefined) {
    const age = timeSec - notificationPulse.bornAt;
    const flashCount = clamp(Math.round(Number(notificationPulse.flashCount ?? 2)), 1, 5);
    const flashSpeed = clamp(Number(notificationPulse.flashSpeed ?? 1.0), 0.5, 2.5);
    const flashDuration = clamp(Number(notificationPulse.flashDuration ?? 1.6), 0.6, 5.0);
    const effectiveDur = clamp(flashDuration / flashSpeed, 0.35, 6.0);
    if (age >= 0 && age <= effectiveDur) {
      const phase = (age / effectiveDur) * Math.PI * flashCount;
      const pulse = Math.pow(Math.abs(Math.sin(phase)), 1.5);
      const alpha = clamp(pulse * 0.9, 0, 0.92);
      const nr = notificationPulse.rgb[0];
      const ng = notificationPulse.rgb[1];
      const nb = notificationPulse.rgb[2];
      outR = outR + (nr - outR) * alpha;
      outG = outG + (ng - outG) * alpha;
      outB = outB + (nb - outB) * alpha;
    }
  }

  // 3. 久坐提醒柔和双波浪扫屏
  if (sedentaryPulse && sedentaryPulse.bornAt !== undefined) {
    const age = timeSec - sedentaryPulse.bornAt;
    if (age >= 0 && age <= 4.0) {
      const progress = age / 4.0;
      const waveCenter = progress * 1.4 - 0.2;
      const band1 = Math.exp(-Math.pow((x - waveCenter) / 0.14, 2));
      const band2 = Math.exp(-Math.pow((x - (waveCenter - 0.36)) / 0.11, 2)) * 0.65;
      const fade = Math.sin(progress * Math.PI);
      const alpha = clamp((band1 + band2) * fade * 0.9, 0, 0.95);
      const sr = sedentaryPulse.rgb[0];
      const sg = sedentaryPulse.rgb[1];
      const sb = sedentaryPulse.rgb[2];
      outR = outR + (sr - outR) * alpha;
      outG = outG + (sg - outG) * alpha;
      outB = outB + (sb - outB) * alpha;
    }
  }

  return [clampByte(outR), clampByte(outG), clampByte(outB)];
}

function applyLowBatteryOverlay(baseRgb, x, y, timeSec, lowBatteryPulse) {
  if (!lowBatteryPulse || lowBatteryPulse.bornAt === undefined) return baseRgb;
  const age = timeSec - lowBatteryPulse.bornAt;
  const isCritical = lowBatteryPulse.severity === 'critical';
  const duration = isCritical ? 4.4 : 3.6;
  if (age < 0 || age > duration) return baseRgb;

  let [r, g, b] = baseRgb;
  const [cr, cg, cb] = Array.isArray(lowBatteryPulse.rgb)
    ? lowBatteryPulse.rgb
    : isCritical
      ? [239, 68, 68]
      : [249, 115, 22];

  const edgeDist = Math.min(x, 1 - x, y, 1 - y);
  const edgeMask = clamp(1 - edgeDist / 0.28, 0, 1);
  const env = Math.sin((age / duration) * Math.PI);

  if (isCritical) {
    // 极低电双心跳红光脉冲：边框强烈警示 + 全盘呼吸闪烁
    const phase = (age * 2.1) % 1;
    const beat1 = Math.exp(-Math.pow((phase - 0.16) / 0.08, 2));
    const beat2 = 0.78 * Math.exp(-Math.pow((phase - 0.38) / 0.09, 2));
    const pulse = Math.max(beat1, beat2);
    const alpha = clamp((0.28 + 0.72 * edgeMask) * pulse * env * 0.92, 0, 0.94);
    r += (cr - r) * alpha;
    g += (cg - g) * alpha;
    b += (cb - b) * alpha;
  } else {
    // 低电提醒柔和橙波：左侧电量进度提示 + 全盘柔和暖橙呼吸
    const pct = clamp(Number(lowBatteryPulse.percent ?? 20) / 100, 0.06, 0.45);
    const breath = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(age * 4.2));
    const levelZone = x <= pct && y >= 0.65 ? 0.92 : 0.45 + 0.35 * edgeMask;
    const alpha = clamp(levelZone * breath * env * 0.85, 0, 0.9);
    r += (cr - r) * alpha;
    g += (cg - g) * alpha;
    b += (cb - b) * alpha;
  }
  return [clampByte(r), clampByte(g), clampByte(b)];
}

function applyAgentStatusOverlay(baseRgb, x, y, timeSec, agentStatus) {
  if (!agentStatus || !agentStatus.state || agentStatus.state === 'idle') return baseRgb;
  const age = Math.max(0, (Date.now() - Number(agentStatus.updatedAt || 0)) / 1000);
  let [r, g, b] = baseRgb;
  const edgeDist = Math.min(x, 1 - x, y, 1 - y);

  if (agentStatus.state === 'working') {
    if (agentStatus.preview && age > 8) return baseRgb;
    const edgeMask = clamp(1 - edgeDist / 0.22, 0, 1);
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 2.4));
    const a = edgeMask * pulse * 0.78;
    r += (56 - r) * a;
    g += (189 - g) * a;
    b += (248 - b) * a;
  } else if (agentStatus.state === 'waiting') {
    if (agentStatus.preview && age > 8) return baseRgb;
    const pulse = 0.28 + 0.48 * (0.5 + 0.5 * Math.sin(timeSec * 3.8));
    const a = pulse * 0.7;
    r += (245 - r) * a;
    g += (158 - g) * a;
    b += (11 - b) * a;
  } else if (agentStatus.state === 'done') {
    if (age > 2.4) return baseRgb;
    const sweepPos = (age / 2.4) * 1.4 - 0.2;
    const band = Math.exp(-Math.pow((x - sweepPos) / 0.16, 2));
    const fade = Math.sin((age / 2.4) * Math.PI);
    const a = clamp(band * fade * 0.92, 0, 0.95);
    r += (16 - r) * a;
    g += (185 - g) * a;
    b += (129 - b) * a;
  } else if (agentStatus.state === 'error') {
    if (age > 1.8) return baseRgb;
    const flash = Math.pow(Math.max(0, Math.sin((age / 1.8) * Math.PI * 2)), 1.5);
    const a = clamp(flash * 0.85, 0, 0.9);
    r += (239 - r) * a;
    g += (68 - g) * a;
    b += (68 - b) * a;
  }
  return [clampByte(r), clampByte(g), clampByte(b)];
}

function applyGameStateOverlay(baseRgb, x, y, timeSec, gameState, bindings = null) {
  if (!gameState || !gameState.game) return baseRgb;
  const defaultMap = createDefaultGameLinkBindings();
  const def = defaultMap[gameState.game] || {};
  const b = { ...def, ...(bindings?.[gameState.game] || {}) };
  let [r, g, bCh] = baseRgb;

  // 死亡状态：暗蓝紫压暗 + 可选复活进度扫光
  if (gameState.dead && b.dead !== false) {
    const dim = 0.24;
    r = r * dim + 18;
    g = g * dim + 14;
    bCh = bCh * dim + 38;
    if (Number(gameState.respawnTimer) > 0) {
      const progress = clamp(1 - Number(gameState.respawnTimer) / 15, 0, 1);
      if (y > 0.78 && x <= progress) {
        const [rr, rg, rb] = hexToRgb(b.respawnColor || '#38BDF8');
        r = rr; g = rg; bCh = rb;
      }
    }
    return [clampByte(r), clampByte(g), clampByte(bCh)];
  }

  // CS2 / Dota 2 / 英雄联盟：顶部血条
  if (
    ['cs2', 'dota2', 'lol'].includes(gameState.game) &&
    b.hpBar !== false &&
    Number.isFinite(Number(gameState.hp)) &&
    y <= 0.24
  ) {
    const hpRatio = clamp(Number(gameState.hp) / 100, 0, 1);
    if (x <= hpRatio) {
      if (hpRatio > 0.5) {
        const [hr, hg, hb] = hexToRgb(b.hpColor || '#22C55E');
        r = hr; g = hg; bCh = hb;
      } else if (hpRatio > 0.25) {
        r = 245; g = 158; bCh = 11;
      } else {
        const blink = 0.55 + 0.45 * Math.sin(timeSec * 8.0);
        const [lr, lg, lb] = hexToRgb(b.lowHpColor || '#EF4444');
        r = lr * blink; g = lg * blink; bCh = lb * blink;
      }
    } else {
      r *= 0.25; g *= 0.25; bCh *= 0.25;
    }
  }

  // Dota 2 / 英雄联盟：底部蓝条
  if (
    (gameState.game === 'lol' || gameState.game === 'dota2') &&
    b.manaBar !== false &&
    Number.isFinite(Number(gameState.mana)) &&
    y >= 0.84
  ) {
    const manaRatio = clamp(Number(gameState.mana) / 100, 0, 1);
    if (x <= manaRatio) {
      const [mr, mg, mb] = hexToRgb(b.manaColor || '#0EA5E9');
      r = mr; g = mg; bCh = mb;
    } else {
      r *= 0.3; g *= 0.3; bCh *= 0.3;
    }
  }

  // CS2 燃烧边缘闪烁
  if (gameState.game === 'cs2' && b.burning !== false && gameState.burning) {
    const edge = clamp(1 - Math.min(x, 1 - x, y, 1 - y) / 0.28, 0, 1);
    const fl = 0.5 + 0.5 * Math.sin(timeSec * 9.5 + x * 12);
    const a = edge * fl * 0.85;
    const [fr, fg, fb] = hexToRgb(b.burnColor || '#F97316');
    r += (fr - r) * a;
    g += (fg - g) * a;
    bCh += (fb - bCh) * a;
  }

  // CS2 C4 倒计时中心脉动
  if (gameState.game === 'cs2' && b.bomb !== false && gameState.bombState === 'planted') {
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(timeSec * 7.2), 2);
    const center = Math.exp(-Math.pow(Math.hypot(x - 0.5, y - 0.5) / 0.42, 2));
    const a = pulse * center * 0.8;
    const [br, bg, bb] = hexToRgb(b.bombColor || '#EF4444');
    r += (br - r) * a;
    g += (bg - g) * a;
    bCh += (bb - bCh) * a;
  }

  // CS2 / Dota 2 击杀波纹
  if (b.kill !== false && Number.isFinite(Number(gameState.killBornAt))) {
    const age = (Date.now() - Number(gameState.killBornAt)) / 1000;
    if (age >= 0 && age <= 1.2) {
      const ringR = age * 0.9;
      const dist = Math.hypot(x - 0.5, y - 0.5);
      const ring = Math.exp(-Math.pow((dist - ringR) / 0.1, 2)) * (1 - age / 1.2);
      const [kr, kg, kb] = hexToRgb(b.killColor || '#FACC15');
      r += kr * ring;
      g += kg * ring;
      bCh += kb * ring;
    }
  }

  // CS2 闪光弹白屏
  if (gameState.game === 'cs2' && b.flashed !== false && Number(gameState.flashed) > 0.02) {
    const fa = clamp(Number(gameState.flashed), 0, 0.92);
    const [flr, flg, flb] = hexToRgb(b.flashColor || '#FFFFFF');
    r += (flr - r) * fa;
    g += (flg - g) * fa;
    bCh += (flb - bCh) * fa;
  }

  // 战争雷霆：顶部油门/转速条 + 引擎过热脉冲 + 加力尾焰
  if (gameState.game === 'warthunder') {
    const ratio = clamp(Number(gameState.rpmRatio ?? (Number(gameState.throttle) || 0) / 100), 0, 1);
    if (b.rpmBar !== false && y <= 0.24) {
      if (x <= ratio) {
        const [tr, tg, tb] = hexToRgb(b.rpmColor || '#22D3EE');
        r = tr; g = tg; bCh = tb;
      } else {
        r *= 0.28; g *= 0.28; bCh *= 0.28;
      }
    }
    if (b.overheat !== false && gameState.overheat) {
      const edge = clamp(1 - Math.min(x, 1 - x, y, 1 - y) / 0.26, 0, 1);
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 9.0);
      const a = edge * pulse * 0.85;
      const [or, og, ob] = hexToRgb(b.overheatColor || '#EF4444');
      r += (or - r) * a; g += (og - g) * a; bCh += (ob - bCh) * a;
    }
    if (b.afterburner !== false && gameState.afterburner) {
      const glow = Math.exp(-Math.pow((x - 0.5) / 0.36, 2)) * clamp((y - 0.45) / 0.55, 0, 1) * 0.82;
      const [ar, ag, ab] = hexToRgb(b.afterburnerColor || '#F97316');
      r += (ar - r) * glow; g += (ag - g) * glow; bCh += (ab - bCh) * glow;
    }
  }

  // Forza：顶部 F1 换挡转速条 + 红线闪烁 + 底部刹车尾灯
  if (gameState.game === 'forza') {
    const ratio = clamp(Number(gameState.rpmRatio) || 0, 0, 1);
    if (b.rpmBar !== false && y <= 0.26) {
      if (x <= ratio) {
        const [gr, gg, gb] = hexToRgb(b.rpmColor || '#22C55E');
        const [rr, rg, rb] = hexToRgb(b.redlineColor || '#EF4444');
        const mix = clamp((x - 0.55) / 0.35, 0, 1);
        r = gr + (rr - gr) * mix;
        g = gg + (rg - gg) * mix;
        bCh = gb + (rb - gb) * mix;
      } else {
        r *= 0.25; g *= 0.25; bCh *= 0.25;
      }
      if (gameState.redline) {
        const flash = 0.5 + 0.5 * Math.sin(timeSec * 18.0);
        const [rr, rg, rb] = hexToRgb(b.redlineColor || '#EF4444');
        r += (rr - r) * flash * 0.7;
        g += (rg - g) * flash * 0.7;
        bCh += (rb - bCh) * flash * 0.7;
      }
    }
    if (b.brake !== false && Number(gameState.brake) > 25 && y >= 0.78) {
      const ba = clamp(Number(gameState.brake) / 255, 0, 1) * 0.9;
      const [bkr, bkg, bkb] = hexToRgb(b.brakeColor || '#DC2626');
      r += (bkr - r) * ba;
      g += (bkg - g) * ba;
      bCh += (bkb - bCh) * ba;
    }
  }

  // 欧卡 2 / 美卡（ETS2 / ATS）：顶部转速条 + 左右转向灯脉冲 + 底部刹车尾灯 + 低油量角标提示
  if (gameState.game === 'ets2') {
    const ratio = clamp(Number(gameState.rpmRatio) || 0, 0, 1);
    if (b.rpmBar !== false && y <= 0.26) {
      if (x <= ratio) {
        const [gr, gg, gb] = hexToRgb(b.rpmColor || '#22C55E');
        const mix = clamp((x - 0.65) / 0.3, 0, 1);
        r = gr + (245 - gr) * mix;
        g = gg + (158 - gg) * mix;
        bCh = gb + (11 - gb) * mix;
      } else {
        r *= 0.25; g *= 0.25; bCh *= 0.25;
      }
    }
    const blinkOn = Math.sin(timeSec * 8.0) > 0;
    if (b.blinker !== false && blinkOn) {
      const [blr, blg, blb] = hexToRgb(b.blinkerColor || '#F59E0B');
      if (gameState.blinkerLeft && x <= 0.16) {
        r = r * 0.12 + blr * 0.88;
        g = g * 0.12 + blg * 0.88;
        bCh = bCh * 0.12 + blb * 0.88;
      }
      if (gameState.blinkerRight && x >= 0.84) {
        r = r * 0.12 + blr * 0.88;
        g = g * 0.12 + blg * 0.88;
        bCh = bCh * 0.12 + blb * 0.88;
      }
    }
    if (b.brake !== false && gameState.brake && y >= 0.78) {
      const [bkr, bkg, bkb] = hexToRgb(b.brakeColor || '#DC2626');
      r = r * 0.15 + bkr * 0.85;
      g = g * 0.15 + bkg * 0.85;
      bCh = bCh * 0.15 + bkb * 0.85;
    }
    if (b.lowFuel !== false && gameState.lowFuel && x >= 0.82 && y <= 0.28) {
      const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 6.0));
      const [fr, fg, fb] = hexToRgb(b.lowFuelColor || '#EF4444');
      r += (fr - r) * pulse * 0.85;
      g += (fg - g) * pulse * 0.85;
      bCh += (fb - bCh) * pulse * 0.85;
    }
  }

  return [clampByte(r), clampByte(g), clampByte(bCh)];
}

/**
 * 统一计算单个灯效层在局部归一化坐标 (localU, localV) 下的最终 RGB
 * （包含 flipX / flipY / reverseTime / 左右声道分频 / 音乐底色 / 单层饱和度），
 * 供 2D 画布预览与真机矩阵超采样共用同一套单源数学逻辑。
 */
export function evaluateEffectLayerLocalColor(localU, localV, timeSec, layer, runtimeCtx = {}) {
  if (!layer) return [0, 0, 0];

  if (layer.carousel?.enabled && Array.isArray(layer.carousel.items) && layer.carousel.items.length > 0) {
    const st = resolveLayerCarouselState(layer, timeSec);
    if (st?.active && st.currentItem) {
      const curRgb = evaluateEffectLayerLocalColor(
        localU,
        localV,
        timeSec,
        buildLayerFromCarouselItem(layer, st.currentItem),
        runtimeCtx
      );
      if (st.crossfading && st.nextItem && st.blendWeight > 0.001) {
        const nextRgb = evaluateEffectLayerLocalColor(
          localU,
          localV,
          timeSec,
          buildLayerFromCarouselItem(layer, st.nextItem),
          runtimeCtx
        );
        const w = clamp(st.blendWeight, 0, 1);
        return [
          clampByte(curRgb[0] * (1 - w) + nextRgb[0] * w),
          clampByte(curRgb[1] * (1 - w) + nextRgb[1] * w),
          clampByte(curRgb[2] * (1 - w) + nextRgb[2] * w),
        ];
      }
      return curRgb;
    }
  }

  const lu = layer.flipX ? 1 - localU : localU;
  const lv = layer.flipY ? 1 - localV : localV;
  const layerTime = layer.reverseTime ? -timeSec : timeSec;

  const needStereoSplit =
    layer.effectId === 'music' &&
    layer.musicStereoSplit &&
    runtimeCtx.audioBandsLeft &&
    runtimeCtx.audioBandsRight;
  const hasRipples = Boolean(runtimeCtx.ripples);
  let layerCtx = runtimeCtx;
  if (needStereoSplit) {
    layerCtx = {
      ...runtimeCtx,
      ripples: null,
      audioBands: lu < 0.5 ? runtimeCtx.audioBandsLeft : runtimeCtx.audioBandsRight,
    };
  } else if (hasRipples) {
    layerCtx = { ...runtimeCtx, ripples: null };
  }

  let sample = evaluateCanvasColorAt(lu, lv, layerTime, layer, layerCtx);

  if (layer.effectId === 'music' && layer.musicFloorEnabled && Number(layer.musicFloorOpacity) > 0) {
    const floorRgb = hexToRgb(layer.musicFloorColor || '#1E3A8A');
    const floorAlpha = clamp(Number(layer.musicFloorOpacity ?? 25) / 100, 0, 0.7);
    sample = [
      clampByte(Math.max(sample[0], floorRgb[0] * floorAlpha)),
      clampByte(Math.max(sample[1], floorRgb[1] * floorAlpha)),
      clampByte(Math.max(sample[2], floorRgb[2] * floorAlpha)),
    ];
  }

  if (layer.saturation !== undefined && Number(layer.saturation) !== 100) {
    sample = applySaturationToRgb(sample, layer.saturation);
  }

  return sample;
}

/**
 * 解析单图层轮播（固定框体内按条目时长轮播多款特效）的当前状态与淡变权重
 */
export function resolveLayerCarouselState(layer, timeSec) {
  const rawCarousel = layer?.carousel;
  if (!rawCarousel || !rawCarousel.enabled) return null;
  const items = Array.isArray(rawCarousel.items) ? rawCarousel.items.filter(Boolean) : [];
  const n = items.length;
  if (n === 0) return null;
  const cfg = normalizeLayerCarouselConfig(rawCarousel, layer);
  if (n === 1) {
    const only = items[0];
    return {
      active: true,
      currentItem: only,
      nextItem: null,
      currentIndex: 0,
      totalCount: 1,
      progress: 0,
      remainingSec: Math.max(2, Number(only.durationSec) || 8),
      crossfading: false,
      blendWeight: 0,
    };
  }

  if (cfg.paused) {
    const wrappedIdx = ((cfg.manualOffset % n) + n) % n;
    const cur = items[wrappedIdx];
    return {
      active: true,
      currentItem: cur,
      nextItem: items[(wrappedIdx + 1) % n],
      currentIndex: wrappedIdx,
      totalCount: n,
      progress: 0,
      remainingSec: Math.max(2, Number(cur.durationSec) || 8),
      crossfading: false,
      blendWeight: 0,
    };
  }

  const effTime = Math.max(0, Number(timeSec) || 0);
  const totalDur = items.reduce((sum, it) => sum + Math.max(2, Number(it.durationSec) || 8), 0);
  const safeTotal = Math.max(2, totalDur);
  const cycleIdx = Math.floor(effTime / safeTotal);
  const tInCycle = effTime - cycleIdx * safeTotal;

  let orderArr;
  if (cfg.order === 'shuffle') {
    orderArr = buildDeterministicOrder(n, cycleIdx + cfg.manualOffset, 'shuffle');
  } else {
    const shift = ((cfg.manualOffset % n) + n) % n;
    orderArr = Array.from({ length: n }, (_, k) => (k + shift) % n);
  }

  let acc = 0;
  let slotPos = 0;
  let curIdx = orderArr[0];
  let slotDur = Math.max(2, Number(items[curIdx].durationSec) || 8);
  for (let p = 0; p < n; p += 1) {
    const candidateIdx = orderArr[p];
    const d = Math.max(2, Number(items[candidateIdx].durationSec) || 8);
    if (tInCycle < acc + d || p === n - 1) {
      slotPos = p;
      curIdx = candidateIdx;
      slotDur = d;
      break;
    }
    acc += d;
  }

  const slotElapsed = Math.max(0, tInCycle - acc);
  let nextIdx;
  if (slotPos + 1 < n) {
    nextIdx = orderArr[slotPos + 1];
  } else if (cfg.order === 'shuffle') {
    const nextOrder = buildDeterministicOrder(n, cycleIdx + cfg.manualOffset + 1, 'shuffle');
    nextIdx = nextOrder[0] === curIdx && n > 1 ? nextOrder[1] : nextOrder[0];
  } else {
    nextIdx = orderArr[0];
  }

  const fadeDur = Math.min(cfg.transitionSec, Math.max(0, slotDur * 0.45));
  let crossfading = false;
  let blendWeight = 0;
  if (fadeDur > 0 && slotElapsed >= slotDur - fadeDur) {
    const frac = clamp((slotElapsed - (slotDur - fadeDur)) / fadeDur, 0, 1);
    blendWeight = 0.5 - 0.5 * Math.cos(Math.PI * frac);
    crossfading = true;
  }

  return {
    active: true,
    currentItem: items[curIdx],
    nextItem: items[nextIdx],
    currentIndex: curIdx,
    totalCount: n,
    progress: clamp(slotElapsed / slotDur, 0, 1),
    remainingSec: Math.max(0, slotDur - slotElapsed),
    crossfading,
    blendWeight,
  };
}

/**
 * 兼容旧版图层轮播权重配置与离线分享码工具
 */
export const DEFAULT_LAYER_SHOW = Object.freeze({
  enabled: false,
  order: 'sequence', // 'sequence' | 'shuffle'
  intervalSec: 8,
  transitionSec: 1.2,
  paused: false,
  manualOffset: 0,
});

export function normalizeLayerShowConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const intervalRaw = Number(src.intervalSec);
  const intervalSec = Number.isFinite(intervalRaw)
    ? Math.max(2, Math.min(60, Number(intervalRaw.toFixed(1))))
    : DEFAULT_LAYER_SHOW.intervalSec;
  const maxTransition = Math.min(5, Number((intervalSec * 0.45).toFixed(2)));
  const transitionRaw = Number(src.transitionSec);
  const transitionSec = Number.isFinite(transitionRaw)
    ? Math.max(0, Math.min(maxTransition, Number(transitionRaw.toFixed(2))))
    : Math.min(DEFAULT_LAYER_SHOW.transitionSec, maxTransition);
  const offsetRaw = Math.trunc(Number(src.manualOffset) || 0);
  return {
    enabled: Boolean(src.enabled),
    order: src.order === 'shuffle' ? 'shuffle' : 'sequence',
    intervalSec,
    transitionSec,
    paused: Boolean(src.paused),
    manualOffset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
  };
}

function buildDeterministicOrder(count, cycleIndex, orderMode) {
  const arr = Array.from({ length: count }, (_, i) => i);
  if (orderMode !== 'shuffle' || count <= 1) return arr;
  let seed = ((Math.trunc(cycleIndex) + 1) * 2654435761) >>> 0;
  for (let i = count - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 解析当前时刻灯效图层轮播的权重分布（支持顺序/随机 + 余弦平滑交叉淡变）
 * 返回 null 表示轮播未开启或可见层数不足 2 层（回退到常规多图层叠加）
 */
export function resolveLayerShowWeights(layers, timeSec, layerShow) {
  const cfg = normalizeLayerShowConfig(layerShow);
  if (!cfg.enabled) return null;
  const eligible = (Array.isArray(layers) ? layers : []).filter((l) => l && l.visible !== false);
  const n = eligible.length;
  if (n <= 1) return null;

  const effTime = cfg.paused ? 0 : Math.max(0, Number(timeSec) || 0);
  const slotFloat = effTime / cfg.intervalSec;
  const rawSlot = Math.floor(slotFloat) + cfg.manualOffset;
  const wrappedSlot = ((rawSlot % n) + n) % n;
  const cycleIdx = Math.floor(rawSlot / n);

  const curOrder = buildDeterministicOrder(n, cycleIdx, cfg.order);
  const curIdxInEligible = curOrder[wrappedSlot];
  const curLayer = eligible[curIdxInEligible];

  let nextIdxInEligible;
  if (wrappedSlot + 1 < n) {
    nextIdxInEligible = curOrder[wrappedSlot + 1];
  } else {
    const nextOrder = buildDeterministicOrder(n, cycleIdx + 1, cfg.order);
    nextIdxInEligible = nextOrder[0];
    if (nextIdxInEligible === curIdxInEligible && n > 1) {
      nextIdxInEligible = nextOrder[1];
    }
  }
  const nextLayer = eligible[nextIdxInEligible];

  const slotElapsed = cfg.paused ? 0 : effTime - Math.floor(slotFloat) * cfg.intervalSec;
  const progress = clamp(slotElapsed / cfg.intervalSec, 0, 1);

  const weights = new Map();
  let crossfading = false;
  if (!cfg.paused && cfg.transitionSec > 0 && slotElapsed >= cfg.intervalSec - cfg.transitionSec) {
    const p = clamp(
      (slotElapsed - (cfg.intervalSec - cfg.transitionSec)) / cfg.transitionSec,
      0,
      1
    );
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * p);
    weights.set(curLayer.id, 1 - ease);
    weights.set(nextLayer.id, ease);
    crossfading = true;
  } else {
    weights.set(curLayer.id, 1);
  }

  return {
    active: true,
    currentLayerId: curLayer.id,
    nextLayerId: nextLayer.id,
    currentIndex: wrappedSlot,
    totalCount: n,
    progress,
    crossfading,
    weights,
  };
}

const SHARE_CODE_PREFIX = 'OFXFX1:';
const SHARE_LAYER_FIELDS = Object.freeze([
  'name',
  'effectId',
  'blendMode',
  'opacity',
  'brightness',
  'speed',
  'direction',
  'colorMode',
  'colors',
  'musicStyle',
  'musicSensitivity',
  'musicFloorEnabled',
  'musicFloorColor',
  'musicFloorOpacity',
  'screenZone',
  'screenCrop',
  'followSystemTime',
  'previewHour',
  'customPattern',
  'customAngle',
  'customScale',
  'customSoftness',
  'proceduralSpec',
  'rect',
  'flipX',
  'flipY',
  'reverseTime',
  'saturation',
  'visible',
  'carousel',
]);

function utf8ToBase64Url(str) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64url) {
  const std = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = std + '='.repeat((4 - (std.length % 4)) % 4);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf8');
  }
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export function encodeOfflineShareCode(payload = {}) {
  const rawLayers = Array.isArray(payload.layers) ? payload.layers : [];
  const cleanLayers = rawLayers
    .filter((l) => l && typeof l === 'object' && l.effectId !== 'media')
    .slice(0, MAX_EFFECT_LAYERS)
    .map((layer) => {
      const picked = {};
      for (const field of SHARE_LAYER_FIELDS) {
        if (layer[field] !== undefined) {
          picked[field] = layer[field];
        }
      }
      return picked;
    });
  if (cleanLayers.length === 0) {
    throw new Error('当前画布没有可导出的纯灯效层（GIF/图片本地媒体层不包含在离线分享码内）');
  }
  const envelope = {
    openflux: 'share',
    v: 1,
    name: String(payload.name || '画布方案').trim().slice(0, 28) || '画布方案',
    layerShow: normalizeLayerShowConfig(payload.layerShow),
    layers: cleanLayers,
  };
  return `${SHARE_CODE_PREFIX}${utf8ToBase64Url(JSON.stringify(envelope))}`;
}

export function decodeOfflineShareCode(rawCode) {
  const trimmed = String(rawCode || '').trim();
  if (!trimmed) {
    return { ok: false, error: '请输入 OFXFX1 离线分享码或声明式 JSON 内容' };
  }
  let jsonText = trimmed;
  if (trimmed.startsWith(SHARE_CODE_PREFIX)) {
    try {
      jsonText = base64UrlToUtf8(trimmed.slice(SHARE_CODE_PREFIX.length).replace(/\s+/g, ''));
    } catch {
      return { ok: false, error: '分享码 Base64 解码失败，请确认复制完整' };
    }
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: '分享码 JSON 格式无效，请检查是否被截断' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '分享码结构无效' };
  }
  const rawStr = JSON.stringify(parsed);
  if (
    parsed.kind === 'script' ||
    typeof parsed.code === 'string' ||
    /\b(eval\s*\(|new\s+Function\s*\()/i.test(rawStr)
  ) {
    return { ok: false, error: '安全拦截：离线分享码禁止包含可执行 JS 脚本' };
  }
  const rawLayers = Array.isArray(parsed.layers)
    ? parsed.layers
    : Array.isArray(parsed.effectLayers)
      ? parsed.effectLayers
      : [];
  if (rawLayers.length === 0) {
    return { ok: false, error: '分享码中未包含任何灯效层数据' };
  }
  const validEffectIds = new Set(RGB_SYNC_EFFECTS.map((e) => e.id));
  const sanitizedLayers = rawLayers.slice(0, MAX_EFFECT_LAYERS).map((raw, idx) => {
    const safe = {};
    for (const field of SHARE_LAYER_FIELDS) {
      if (raw && raw[field] !== undefined) safe[field] = raw[field];
    }
    if (!validEffectIds.has(safe.effectId) || safe.effectId === 'media') {
      safe.effectId = 'wave';
    }
    safe.id = `share-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
    safe.visible = safe.visible !== false;
    return createDefaultEffectLayer(safe);
  });
  return {
    ok: true,
    data: {
      name: String(parsed.name || parsed.meta?.name || '导入灯效方案').trim().slice(0, 28) || '导入灯效方案',
      layerShow: normalizeLayerShowConfig(parsed.layerShow),
      layers: sanitizedLayers,
    },
  };
}

/**
 * 多图层自由变换空间合成采样函数
 * - 若开启灯效图层轮播（layerShow），按顺序/随机与平滑余弦交叉淡变调度可见图层
 * - 否则按顺序采样所有可见灯效层（含各自位置、宽高、旋转角逆变换、混合模式、不透明度）
 * - 最终统一叠加一次场景联动光效（按键灯效 + 消息通知脉冲 + 久坐提醒波浪）
 */
export function evaluateLayeredCanvasColorAt(worldU, worldV, timeSec, config, runtimeCtx = {}) {
  if (
    runtimeCtx?.idleState?.active &&
    runtimeCtx.idleState.action === 'clock' &&
    (runtimeCtx.idleState.reason === 'preview' || !config?.sceneLighting?.idlePower?.wiredKeepAwake)
  ) {
    return evaluateIdleClockColorAt(
      worldU,
      worldV,
      runtimeCtx.clockNowMs || Date.now(),
      config?.sceneLighting?.idlePower
    );
  }
  const hasExplicitLayers = Array.isArray(config?.effectLayers);
  let rgb = [0, 0, 0];

  if (hasExplicitLayers) {
    const layers = config.effectLayers;
    const layerVisibleGlobal = config?.layerVisibility?.effect !== false;
    const soloId = config?.soloLayerId || null;
    const hasSoloMatch = Boolean(soloId && layers.some((l) => l && l.id === soloId));
    const hasCarouselLayer = layers.some(
      (l) => l && l.visible !== false && l.carousel?.enabled && Array.isArray(l.carousel.items) && l.carousel.items.length > 0
    );
    const showState =
      !hasSoloMatch && !hasCarouselLayer && config?.layerShow?.enabled
        ? resolveLayerShowWeights(layers, timeSec, config.layerShow)
        : null;
    let hasVisibleMusicLayer = false;

    if (layerVisibleGlobal && layers.length > 0) {
      const globalOpacity = clamp(Number(config?.effectLayerOpacity ?? 100) / 100, 0, 1);
      for (let i = 0; i < layers.length; i += 1) {
        const layer = layers[i];
        if (!layer) continue;
        if (hasSoloMatch) {
          if (layer.id !== soloId) continue;
        } else if (layer.visible === false) {
          continue;
        }
        const showWeight = showState?.active ? (showState.weights.get(layer.id) || 0) : 1;
        if (showState?.active && showWeight <= 0.001) continue;
        if (layer.effectId === 'music') hasVisibleMusicLayer = true;
        const local = worldToLayerLocal(worldU, worldV, layer.rect);
        if (!local) continue;

        const sample = evaluateEffectLayerLocalColor(local[0], local[1], timeSec, layer, runtimeCtx);

        if (showState?.active) {
          const alpha = clamp((Number(layer.opacity ?? 100) / 100) * globalOpacity * showWeight, 0, 1);
          rgb = [
            clampByte(rgb[0] + sample[0] * alpha),
            clampByte(rgb[1] + sample[1] * alpha),
            clampByte(rgb[2] + sample[2] * alpha),
          ];
        } else {
          const alpha = hasSoloMatch ? 1 : clamp((Number(layer.opacity ?? 100) / 100) * globalOpacity, 0, 1);
          rgb = blendPixel(rgb, sample, hasSoloMatch ? 'normal' : (layer.blendMode || 'screen'), alpha);
        }
      }
    }

    // 放音乐自动切入：有声时平滑叠入频谱层，静音后退回原氛围层
    if (
      !hasSoloMatch &&
      !hasVisibleMusicLayer &&
      config?.autoMusicSwitch &&
      Number(runtimeCtx.autoMusicBlend) > 0.02
    ) {
      const musicSample = evaluateCanvasColorAt(worldU, worldV, timeSec, {
        ...config,
        effectId: 'music',
        musicStyle: config.musicStyle || 'mirror-bars',
        brightness: 100,
      }, { ...runtimeCtx, ripples: null });
      rgb = blendPixel(rgb, musicSample, 'screen', clamp(Number(runtimeCtx.autoMusicBlend), 0, 1));
    }
  } else {
    rgb = evaluateCanvasColorAt(worldU, worldV, timeSec, config, {
      ...runtimeCtx,
      ripples: null,
    });
  }

  if (
    runtimeCtx?.canvasTransition?.active &&
    runtimeCtx.canvasTransition.fromConfig &&
    !runtimeCtx._skipCanvasTransition
  ) {
    const w = clamp(Number(runtimeCtx.canvasTransition.weight) || 0, 0, 1);
    const fromRgb = evaluateLayeredCanvasColorAt(
      worldU,
      worldV,
      timeSec,
      runtimeCtx.canvasTransition.fromConfig,
      { ...runtimeCtx, _skipCanvasTransition: true, canvasTransition: null, ripples: null }
    );
    rgb = [
      clampByte(fromRgb[0] * (1 - w) + rgb[0] * w),
      clampByte(fromRgb[1] * (1 - w) + rgb[1] * w),
      clampByte(fromRgb[2] * (1 - w) + rgb[2] * w),
    ];
  }

  rgb = applyInteractiveOverlay(
    rgb,
    worldU,
    worldV,
    timeSec,
    runtimeCtx.ripples,
    runtimeCtx.notificationPulse,
    runtimeCtx.sedentaryPulse
  );
  rgb = applyLowBatteryOverlay(rgb, worldU, worldV, timeSec, runtimeCtx.lowBatteryPulse);
  rgb = applyAgentStatusOverlay(rgb, worldU, worldV, timeSec, runtimeCtx.agentStatus);
  if (!runtimeCtx.skipGlobalGameOverlay) {
    rgb = applyGameStateOverlay(
      rgb,
      worldU,
      worldV,
      timeSec,
      runtimeCtx.gameState,
      runtimeCtx.gameLinkBindings || config?.gameLinkBindings
    );
  }

  return rgb;
}

/**
 * 根据键帽物理面积（宽度/高度）生成均匀超采样点列表，
 * 消除单点零面积采样导致的频谱暗缝、细光束闪烁与空格大键错位。
 */
export function computeKeycapSampleOffsets(key, baseKeyW = 0.06) {
  if (!key || !Number.isFinite(key.w) || !Number.isFinite(key.h) || key.w <= 0 || key.h <= 0) {
    return [[key?.u ?? 0.5, key?.v ?? 0.5]];
  }
  const safeBase = clamp(Number(baseKeyW) || 0.06, 0.02, 0.2);
  const widthRatio = key.w / safeBase;
  const nx = clamp(Math.round(widthRatio * 1.35), 2, 5);
  const ny = 2;
  const spanX = key.w * 0.72;
  const spanY = key.h * 0.66;
  const pts = [];
  for (let iy = 0; iy < ny; iy += 1) {
    const fy = ny > 1 ? iy / (ny - 1) - 0.5 : 0;
    const py = clamp(key.v + fy * spanY, 0, 1);
    for (let ix = 0; ix < nx; ix += 1) {
      const fx = nx > 1 ? ix / (nx - 1) - 0.5 : 0;
      const px = clamp(key.u + fx * spanX, 0, 1);
      pts.push([px, py]);
    }
  }
  return pts;
}

/**
 * 将单设备 GIF 逐键置顶帧与神光同步背景帧合成：
 * - GIF 中未绘制的空白键位 RGB(0,0,0) 透明穿透，保留神光同步动态背景；
 * - GIF 中已上色的键位 (r>0 || g>0 || b>0) 置顶覆盖；
 * - 空格多灯珠保护：空格为空白时保留 subLedFrame 渐变；空格上色时同步覆盖全部空格子灯；
 * - 侧翼灯带 (index >= keyCount) 保持神光同步自然渲染。
 */
export function compositeGifTopOverlay(baseFrame, gifFrame, keyCount, spaceKeyIdx = -1, options = null) {
  if (!(baseFrame instanceof Uint8Array) || !(gifFrame instanceof Uint8Array)) {
    return baseFrame;
  }
  const count = Math.max(0, Math.min(keyCount, Math.floor(baseFrame.length / 3), Math.floor(gifFrame.length / 3)));
  if (count === 0) return baseFrame;

  const opts = normalizeGifOverlayOptions(options);
  const alpha = opts.opacity / 100;
  const bgScale =
    opts.blankLayerMode === 'dim-rgb-sync'
      ? (opts.bgBrightness / 100) * 0.38
      : opts.bgBrightness / 100;
  const customBlankRgb = hexToRgb(opts.blankColor);

  const resolveBlankRgb = (br, bg, bb) => {
    if (opts.blankLayerMode === 'black') return [0, 0, 0];
    if (opts.blankLayerMode === 'custom-color') return customBlankRgb;
    return [clampByte(br * bgScale), clampByte(bg * bgScale), clampByte(bb * bgScale)];
  };

  const resolveLayerRgb = (br, bg, bb, gr, gg, gb, isBlank) => {
    if (opts.invertMask) {
      if (isBlank) {
        return opts.blankLayerMode === 'custom-color' ? customBlankRgb : [0, 0, 0];
      }
      return [clampByte(br * alpha), clampByte(bg * alpha), clampByte(bb * alpha)];
    }
    if (isBlank) {
      return resolveBlankRgb(br, bg, bb);
    }
    const dst =
      opts.blankLayerMode === 'black'
        ? [0, 0, 0]
        : opts.blankLayerMode === 'custom-color'
          ? customBlankRgb
          : [clampByte(br * bgScale), clampByte(bg * bgScale), clampByte(bb * bgScale)];
    return blendPixel(dst, [gr, gg, gb], opts.blendMode, alpha);
  };

  const out = new Uint8Array(baseFrame);
  const hasSubLed =
    baseFrame.subLedFrame instanceof Uint8Array &&
    baseFrame.subLedFrame.length >= 3 &&
    spaceKeyIdx >= 0 &&
    spaceKeyIdx < count;
  let nextSubLed = hasSubLed ? new Uint8Array(baseFrame.subLedFrame) : null;
  const gifSubLed =
    nextSubLed &&
    gifFrame.subLedFrame instanceof Uint8Array &&
    gifFrame.subLedFrame.length >= nextSubLed.length
      ? gifFrame.subLedFrame
      : null;

  for (let i = 0; i < count; i += 1) {
    const o = i * 3;
    const br = baseFrame[o];
    const bg = baseFrame[o + 1];
    const bb = baseFrame[o + 2];
    const gr = gifFrame[o];
    const gg = gifFrame[o + 1];
    const gb = gifFrame[o + 2];
    const isBlank = Math.max(gr, gg, gb) <= opts.blankThreshold;

    const [or, og, ob] = resolveLayerRgb(br, bg, bb, gr, gg, gb, isBlank);
    out[o] = or;
    out[o + 1] = og;
    out[o + 2] = ob;

    if (nextSubLed && i === spaceKeyIdx) {
      if (opts.spacebarMode === 'keep-bg') {
        for (let j = 0; j < nextSubLed.length; j += 3) {
          nextSubLed[j] = clampByte(baseFrame.subLedFrame[j] * bgScale);
          nextSubLed[j + 1] = clampByte(baseFrame.subLedFrame[j + 1] * bgScale);
          nextSubLed[j + 2] = clampByte(baseFrame.subLedFrame[j + 2] * bgScale);
        }
      } else {
        for (let j = 0; j < nextSubLed.length; j += 3) {
          const sgr = gifSubLed ? gifSubLed[j] : gr;
          const sgg = gifSubLed ? gifSubLed[j + 1] : gg;
          const sgb = gifSubLed ? gifSubLed[j + 2] : gb;
          const subIsBlank = gifSubLed ? Math.max(sgr, sgg, sgb) <= opts.blankThreshold : isBlank;
          const [sr, sg, sb] = resolveLayerRgb(
            baseFrame.subLedFrame[j],
            baseFrame.subLedFrame[j + 1],
            baseFrame.subLedFrame[j + 2],
            sgr,
            sgg,
            sgb,
            subIsBlank
          );
          nextSubLed[j] = sr;
          nextSubLed[j + 1] = sg;
          nextSubLed[j + 2] = sb;
        }
      }
    }
  }

  if (nextSubLed) {
    out.subLedFrame = nextSubLed;
  }
  if (baseFrame.spaceLedIndices) {
    out.spaceLedIndices = baseFrame.spaceLedIndices;
  }
  return out;
}

/**
 * 为单台设备采样真实物理配列按键 + 可选侧翼灯带的 RGB Uint8Array
 * - 支持设备自身自由旋转角度 (rect.rotation) 与多图层逆旋转空间采样
 * - 键盘按键采用基于物理面积的多点超采样 + LED 连续光场（去人为黑缝摩尔纹）
 */
export function sampleDeviceMatrixFrame(deviceNode, timeSec, config, runtimeCtx = {}) {
  const rows = Math.max(1, Number(deviceNode?.matrix?.rows) || 1);
  const cols = Math.max(1, Number(deviceNode?.matrix?.cols) || 1);
  const declaredKeyCount = Math.max(1, Number(deviceNode?.matrix?.keyCount) || rows * cols);
  const declaredSideCount =
    deviceNode?.includeSideLights === false
      ? 0
      : Math.max(0, Number(deviceNode?.matrix?.sideLightCount || deviceNode?.sideLightCount || 0));

  const useRealLayout = Boolean(
    deviceNode?.layoutKey ||
      deviceNode?.matrix?.layoutKey ||
      (Array.isArray(deviceNode?.layoutRows) && deviceNode.layoutRows.length > 0) ||
      ['dock', 'strip', 'motherboard', 'cooler', 'fan', 'ram', 'gpu', 'speaker', 'headset', 'mouse'].includes(
        deviceNode?.category
      )
  );
  const geo = useRealLayout ? resolveRgbDeviceGeometry(deviceNode) : null;
  const keyCount =
    geo?.type === 'keyboard' && geo.keys.length > 0 ? geo.keys.length : declaredKeyCount;
  const sideCount =
    geo?.type === 'keyboard' && declaredSideCount > 0
      ? Math.min(declaredSideCount, geo.sideStrips.length || declaredSideCount)
      : 0;

  const out = new Uint8Array((keyCount + sideCount) * 3);
  const idleBehavior = resolveDeviceIdleBehavior(
    deviceNode,
    runtimeCtx?.idleState,
    config?.sceneLighting?.idlePower
  );
  if (idleBehavior.mode === 'sleep-off') {
    return out;
  }
  const isCanvasMode = (config?.projectionMode || 'canvas') === 'canvas';
  const rect = deviceNode?.rect || deviceNode?.defaultRect || { x: 0.1, y: 0.2, w: 0.5, h: 0.4, rotation: 0 };
  const effectiveRect =
    geo?.naturalAspect > 0
      ? resolveAspectLockedDeviceRect(rect, geo, runtimeCtx?.stageAspect ?? 1.6)
      : rect;
  const devBright = clamp(
    (Number(deviceNode?.brightnessScale ?? 100) / 100) * idleBehavior.brightnessMultiplier,
    0,
    1
  );
  const ledRuntimeCtx = { ...runtimeCtx, forDeviceLed: true, skipGlobalGameOverlay: true };
  const boundGameIds =
    runtimeCtx?.gameLinkagePluginEnabled !== false && Array.isArray(deviceNode?.boundGameIds)
      ? deviceNode.boundGameIds
      : [];
  const boundSafeGame =
    runtimeCtx?.gameLinkagePluginEnabled !== false &&
    deviceNode?.boundSafeGame &&
    Array.isArray(deviceNode.boundSafeGame.layers) &&
    deviceNode.boundSafeGame.layers.length > 0
      ? deviceNode.boundSafeGame
      : null;
  const activeGameId = runtimeCtx?.gameState?.game || null;
  const hasBoundActiveOfficialGame = Boolean(activeGameId && boundGameIds.includes(activeGameId));
  const bindings = runtimeCtx?.gameLinkBindings || config?.gameLinkBindings;

  const sampleAtLocal = (localU, localV) => {
    if (idleBehavior.mode === 'clock') {
      return evaluateIdleClockColorAt(
        localU,
        localV,
        runtimeCtx?.clockNowMs || Date.now(),
        config?.sceneLighting?.idlePower
      );
    }
    const [u, v] = isCanvasMode ? deviceLocalToWorld(localU, localV, effectiveRect) : [localU, localV];
    let rgb = evaluateLayeredCanvasColorAt(u, v, timeSec, config, ledRuntimeCtx);
    // 若该设备绑定了纯声光/屏光游戏安全方案，则直接在设备局部坐标上渲染为该设备顶层
    if (boundSafeGame) {
      let gameRgb = [0, 0, 0];
      const gLayers = boundSafeGame.layers;
      for (let gi = 0; gi < gLayers.length; gi += 1) {
        const gl = gLayers[gi];
        if (!gl || gl.visible === false) continue;
        const sample = evaluateEffectLayerLocalColor(localU, localV, timeSec, gl, ledRuntimeCtx);
        gameRgb = blendPixel(gameRgb, sample, gl.blendMode || (gi === 0 ? 'normal' : 'screen'), clamp(Number(gl.opacity ?? 100) / 100, 0, 1));
      }
      rgb = gameRgb;
    }
    // 若该设备绑定了当前活跃的官方遥测游戏，直接在设备局部坐标 (localU, localV) 上精准叠加血条/蓝条/脉冲
    if (hasBoundActiveOfficialGame) {
      rgb = applyGameStateOverlay(rgb, localU, localV, timeSec, runtimeCtx.gameState, bindings);
    }
    return rgb;
  };

  if (geo?.type === 'keyboard' && geo.keys.length > 0) {
    const widths = geo.keys
      .map((k) => Number(k?.w))
      .filter((w) => Number.isFinite(w) && w > 0)
      .sort((a, b) => a - b);
    const baseKeyW = widths.length > 0 ? widths[Math.floor(widths.length / 2)] : 0.06;
    const spaceSubLeds =
      Array.isArray(geo.spaceSubLeds) && geo.spaceSubLeds.length >= 2 ? geo.spaceSubLeds : null;
    const spaceKeyIdx = spaceSubLeds ? spaceSubLeds[0].keyFlatIndex : -1;

    for (let i = 0; i < keyCount; i += 1) {
      if (i === spaceKeyIdx) continue;
      const k = geo.keys[i];
      const offsets = computeKeycapSampleOffsets(k, baseKeyW);
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let j = 0; j < offsets.length; j += 1) {
        const [cr, cg, cb] = sampleAtLocal(offsets[j][0], offsets[j][1]);
        sr += cr;
        sg += cg;
        sb += cb;
      }
      const n = Math.max(1, offsets.length);
      out[i * 3] = clampByte((sr / n) * devBright);
      out[i * 3 + 1] = clampByte((sg / n) * devBright);
      out[i * 3 + 2] = clampByte((sb / n) * devBright);
    }

    if (spaceSubLeds && spaceKeyIdx >= 0 && spaceKeyIdx < keyCount) {
      const subLedFrame = new Uint8Array(spaceSubLeds.length * 3);
      for (let j = 0; j < spaceSubLeds.length; j += 1) {
        const sub = spaceSubLeds[j];
        const offsets = computeKeycapSampleOffsets(sub, sub.w);
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let p = 0; p < offsets.length; p += 1) {
          const [cr, cg, cb] = sampleAtLocal(offsets[p][0], offsets[p][1]);
          sr += cr;
          sg += cg;
          sb += cb;
        }
        const n = Math.max(1, offsets.length);
        subLedFrame[j * 3] = clampByte((sr / n) * devBright);
        subLedFrame[j * 3 + 1] = clampByte((sg / n) * devBright);
        subLedFrame[j * 3 + 2] = clampByte((sb / n) * devBright);
      }
      const mid = Math.floor(spaceSubLeds.length / 2);
      out[spaceKeyIdx * 3] = subLedFrame[mid * 3];
      out[spaceKeyIdx * 3 + 1] = subLedFrame[mid * 3 + 1];
      out[spaceKeyIdx * 3 + 2] = subLedFrame[mid * 3 + 2];
      out.subLedFrame = subLedFrame;
      out.spaceLedIndices = spaceSubLeds.map((s) => s.ledIndex);
    }
    for (let s = 0; s < sideCount; s += 1) {
      const seg = geo.sideStrips[s];
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let count = 1;
      if (seg && Number.isFinite(seg.w) && Number.isFinite(seg.h) && seg.w > 0 && seg.h > 0) {
        const pts =
          seg.w >= seg.h
            ? [
                [clamp(seg.u - seg.w * 0.24, 0, 1), seg.v],
                [clamp(seg.u + seg.w * 0.24, 0, 1), seg.v],
              ]
            : [
                [seg.u, clamp(seg.v - seg.h * 0.24, 0, 1)],
                [seg.u, clamp(seg.v + seg.h * 0.24, 0, 1)],
              ];
        count = pts.length;
        for (let j = 0; j < pts.length; j += 1) {
          const [cr, cg, cb] = sampleAtLocal(pts[j][0], pts[j][1]);
          sr += cr;
          sg += cg;
          sb += cb;
        }
      } else {
        const [cr, cg, cb] = sampleAtLocal(seg.u, seg.v);
        sr = cr;
        sg = cg;
        sb = cb;
      }
      const offset = (keyCount + s) * 3;
      out[offset] = clampByte((sr / count) * devBright);
      out[offset + 1] = clampByte((sg / count) * devBright);
      out[offset + 2] = clampByte((sb / count) * devBright);
    }
    if (
      runtimeCtx?.gifPluginEnabled !== false &&
      deviceNode?.category === 'keyboard' &&
      deviceNode?.gifOverlayEnabled === true
    ) {
      const gifOpts = normalizeGifOverlayOptions(deviceNode?.gifOverlayOptions);
      const gifFrame =
        runtimeCtx?.gifOverlayFrame instanceof Uint8Array
          ? runtimeCtx.gifOverlayFrame
          : sampleDeviceGifOverlayFrame(
              deviceNode.deviceKey || deviceNode.id,
              timeSec * gifOpts.playbackRate,
              keyCount
            );
      return compositeGifTopOverlay(out, gifFrame, keyCount, spaceKeyIdx, gifOpts);
    }
    return out;
  }

  for (let i = 0; i < keyCount; i += 1) {
    let localU;
    let localV;
    if (geo?.leds?.[i]) {
      localU = geo.leds[i].u;
      localV = geo.leds[i].v;
    } else {
      const r = Math.floor(i / cols);
      const c = i % cols;
      localU = cols > 1 ? c / (cols - 1) : 0.5;
      localV = rows > 1 ? r / (rows - 1) : 0.5;
    }
    const [cr, cg, cb] = sampleAtLocal(localU, localV);
    out[i * 3] = clampByte(cr * devBright);
    out[i * 3 + 1] = clampByte(cg * devBright);
    out[i * 3 + 2] = clampByte(cb * devBright);
  }
  return out;
}

function cloneLayers(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return [createDefaultEffectLayer({ name: '彩虹波浪主层' })];
  }
  return list.map((item) => createDefaultEffectLayer(item));
}

function buildDefaultScenes() {
  return RGB_SYNC_SCENES.map((scene) => ({
    id: scene.id,
    name: scene.name,
    isPreset: true,
    projectionMode: scene.projectionMode || 'canvas',
    viewport: { ...DEFAULT_CANVAS_VIEWPORT },
    deviceRects: {},
    backdropImageUrl: '',
    backdropOpacity: 72,
    backdropZIndex: 0,
    layerShow: { ...DEFAULT_LAYER_SHOW },
    effectLayers: cloneLayers(scene.effectLayers),
    sceneLighting: createDefaultSceneLighting(),
  }));
}

function loadPersistedConfig() {
  const defaultScenes = buildDefaultScenes();
  const initialScene = defaultScenes[0];
  const initialLayer = initialScene.effectLayers[0];
  const defaults = {
    activeSceneId: initialScene.id,
    activeLayerId: initialLayer.id,
    scenes: defaultScenes,
    effectLayers: cloneLayers(initialScene.effectLayers),
    layerShow: { ...DEFAULT_LAYER_SHOW },
    canvasCarousel: { ...DEFAULT_CANVAS_CAROUSEL },
    viewport: { ...DEFAULT_CANVAS_VIEWPORT },
    effectId: initialLayer.effectId,
    projectionMode: 'canvas',
    colorMode: initialLayer.colorMode,
    colors: [...initialLayer.colors],
    brightness: initialLayer.brightness,
    speed: initialLayer.speed,
    direction: initialLayer.direction,
    fpsCap: 24,
    asyncDispatch: true,
    colorCalibration: createDefaultColorCalibration(),
    agentLinkEnabled: false,
    gameLinkBindings: createDefaultGameLinkBindings(),
    soloLayerId: null,
    favoriteEffects: [],
    autoMusicSwitch: false,
    audioCaptureAuto: true,
    audioCaptureMode: 'system',
    audioCaptureDeviceId: 'default',
    audioCaptureDeviceLabel: '默认（跟随系统）',
    audioCaptureTargetPid: 0,
    audioCaptureTargetApp: '',
    musicStyle: initialLayer.musicStyle,
    musicSensitivity: initialLayer.musicSensitivity,
    screenZone: initialLayer.screenZone,
    screenCrop: normalizeScreenCrop(initialLayer.screenCrop),
    followSystemTime: initialLayer.followSystemTime,
    previewHour: initialLayer.previewHour,
    keypressRipple: true,
    rippleColor: '#FFFFFF',
    sceneLighting: createDefaultSceneLighting(),
    showSimulatedDevices: true,
    backdropStyle: 'studio-dark',
    backdropImageUrl: '',
    backdropOpacity: 72,
    backdropZIndex: 0,
    deviceOrder: [],
    effectLayerOpacity: 100,
    layerVisibility: { backdrop: true, effect: true, devices: true },
    devicePrefs: {},
  };

  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const mergedScenes = Array.isArray(parsed?.scenes) && parsed.scenes.length > 0
      ? parsed.scenes.slice(0, MAX_CUSTOM_SCENES).map((sc) => ({
          ...sc,
          viewport: normalizeCanvasViewport(sc.viewport),
          deviceRects: sc.deviceRects && typeof sc.deviceRects === 'object' ? sc.deviceRects : {},
          backdropImageUrl: typeof sc.backdropImageUrl === 'string' ? sc.backdropImageUrl : '',
          backdropOpacity: Number.isFinite(Number(sc.backdropOpacity)) ? Number(sc.backdropOpacity) : 72,
          backdropZIndex: Number.isFinite(Number(sc.backdropZIndex)) ? Number(sc.backdropZIndex) : 0,
          layerShow: { ...DEFAULT_LAYER_SHOW, enabled: false },
          effectLayers: cloneLayers(sc.effectLayers),
          sceneLighting: {
            ...createDefaultSceneLighting(),
            ...(sc.sceneLighting || {}),
            keyTrigger: normalizeKeyTriggerConfig(sc.sceneLighting?.keyTrigger),
            notifications: normalizeNotificationLightingConfig(sc.sceneLighting?.notifications),
            sedentary: {
              ...createDefaultSceneLighting().sedentary,
              ...(sc.sceneLighting?.sedentary || {}),
            },
            lowBattery: {
              ...createDefaultSceneLighting().lowBattery,
              ...(sc.sceneLighting?.lowBattery || {}),
            },
          },
        }))
      : defaultScenes;
    const mergedLayers = Array.isArray(parsed?.effectLayers) && parsed.effectLayers.length > 0
      ? cloneLayers(parsed.effectLayers)
      : cloneLayers(mergedScenes[0].effectLayers);
    const activeLayer = mergedLayers.find((l) => l.id === parsed?.activeLayerId) || mergedLayers[0];

    return {
      ...defaults,
      ...parsed,
      audioCaptureAuto: parsed?.audioCaptureAuto !== false,
      audioCaptureMode: ['system', 'mic', 'app'].includes(parsed?.audioCaptureMode) ? parsed.audioCaptureMode : 'system',
      audioCaptureDeviceId:
        typeof parsed?.audioCaptureDeviceId === 'string' && parsed.audioCaptureDeviceId.trim()
          ? parsed.audioCaptureDeviceId.trim()
          : 'default',
      audioCaptureDeviceLabel:
        typeof parsed?.audioCaptureDeviceLabel === 'string' && parsed.audioCaptureDeviceLabel.trim()
          ? parsed.audioCaptureDeviceLabel.trim()
          : '默认（跟随系统）',
      audioCaptureTargetPid: Math.max(0, Math.trunc(Number(parsed?.audioCaptureTargetPid) || 0)),
      audioCaptureTargetApp:
        typeof parsed?.audioCaptureTargetApp === 'string' ? parsed.audioCaptureTargetApp.trim() : '',
      scenes: mergedScenes,
      effectLayers: mergedLayers,
      layerShow: { ...DEFAULT_LAYER_SHOW, enabled: false },
      canvasCarousel: normalizeCanvasCarouselConfig(parsed?.canvasCarousel),
      viewport: normalizeCanvasViewport(parsed?.viewport || mergedScenes[0]?.viewport),
      activeLayerId: activeLayer.id,
      effectId: activeLayer.effectId,
      colorMode: activeLayer.colorMode,
      colors: [...activeLayer.colors],
      brightness: activeLayer.brightness,
      speed: activeLayer.speed,
      direction: activeLayer.direction,
      musicStyle: activeLayer.musicStyle,
      musicSensitivity: activeLayer.musicSensitivity,
      screenZone: activeLayer.screenZone,
      screenCrop: normalizeScreenCrop(activeLayer.screenCrop),
      followSystemTime: activeLayer.followSystemTime,
      previewHour: activeLayer.previewHour,
      sceneLighting: {
        ...createDefaultSceneLighting(),
        ...(parsed?.sceneLighting || {}),
        keyTrigger: normalizeKeyTriggerConfig(parsed?.sceneLighting?.keyTrigger),
        notifications: normalizeNotificationLightingConfig(parsed?.sceneLighting?.notifications),
        sedentary: {
          ...createDefaultSceneLighting().sedentary,
          ...(parsed?.sceneLighting?.sedentary || {}),
        },
        lowBattery: {
          ...createDefaultSceneLighting().lowBattery,
          ...(parsed?.sceneLighting?.lowBattery || {}),
        },
        idlePower: normalizeIdlePowerConfig(parsed?.sceneLighting?.idlePower),
      },
      devicePrefs: parsed?.devicePrefs || {},
      gameLinkBindings: (() => {
        const defs = createDefaultGameLinkBindings();
        const saved = parsed?.gameLinkBindings && typeof parsed.gameLinkBindings === 'object' ? parsed.gameLinkBindings : {};
        const merged = {};
        for (const gid of Object.keys(defs)) {
          merged[gid] = { ...defs[gid], ...(saved[gid] || {}) };
        }
        return merged;
      })(),
    };
  } catch {
    return defaults;
  }
}

function sanitizeLayerForPersistence(layer, stripAllMedia = false) {
  if (!layer || typeof layer !== 'object') return layer;
  const copy = { ...layer };
  if (
    stripAllMedia ||
    (typeof copy.mediaDataUrl === 'string' && copy.mediaDataUrl.length > MEDIA_PERSIST_MAX_DATAURL_LEN)
  ) {
    copy.mediaDataUrl = '';
  }
  return copy;
}

function buildPersistableConfigSnapshot(config, stripHeavyAssets = false) {
  const scenes = Array.isArray(config?.scenes)
    ? config.scenes.map((sc) => ({
        ...sc,
        backdropImageUrl: stripHeavyAssets ? '' : sc.backdropImageUrl,
        effectLayers: Array.isArray(sc.effectLayers)
          ? sc.effectLayers.map((l) => sanitizeLayerForPersistence(l, stripHeavyAssets))
          : [],
      }))
    : [];
  const effectLayers = Array.isArray(config?.effectLayers)
    ? config.effectLayers.map((l) => sanitizeLayerForPersistence(l, stripHeavyAssets))
    : [];
  return {
    ...config,
    backdropImageUrl: stripHeavyAssets ? '' : config?.backdropImageUrl,
    scenes,
    effectLayers,
  };
}

function collectReferencedMediaIds(config) {
  const ids = new Set();
  if (Array.isArray(config?.effectLayers)) {
    for (const l of config.effectLayers) {
      if (l?.mediaId) ids.add(l.mediaId);
    }
  }
  if (Array.isArray(config?.scenes)) {
    for (const sc of config.scenes) {
      if (!Array.isArray(sc?.effectLayers)) continue;
      for (const l of sc.effectLayers) {
        if (l?.mediaId) ids.add(l.mediaId);
      }
    }
  }
  return [...ids];
}

function savePersistedConfig(config) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(buildPersistableConfigSnapshot(config, false)));
  } catch {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(buildPersistableConfigSnapshot(config, true)));
    } catch {
      // 忽略配额错误
    }
  }
}

const LAYER_MIRROR_FIELDS = [
  'effectId',
  'colorMode',
  'colors',
  'brightness',
  'speed',
  'direction',
  'musicStyle',
  'musicSensitivity',
  'screenZone',
  'screenCrop',
  'followSystemTime',
  'previewHour',
];

export function shouldAutoCaptureAudio(config, { running = false, workspaceOpen = false } = {}) {
  if (!config || config.audioCaptureAuto === false) return false;
  if (!running && !workspaceOpen) return false;
  const hasVisibleMusicLayer =
    Array.isArray(config.effectLayers) &&
    config.effectLayers.some((l) => l && l.visible !== false && l.effectId === 'music');
  return Boolean(hasVisibleMusicLayer || config.autoMusicSwitch === true);
}

class MultiBrandRgbSyncEngine {
  constructor() {
    this._running = false;
    this._config = loadPersistedConfig();
    this._stageAspect = 1.6;
    this._listeners = new Set();
    this._activeLeases = new Map();
    this._inFlight = new Set();
    this._realDeviceMeta = new Map();
    this._externalDeviceMeta = new Map();
    this._latestDeviceFrames = new Map();
    this._mediaAssets = new Map();
    this._mediaHydrating = new Map();
    this._missingMediaIds = new Set();
    this._ripples = [];
    this._notificationPulse = null;
    this._sedentaryPulse = null;
    this._lowBatteryPulse = null;
    this._sedentaryTimerId = null;
    this._canvasCarouselTimerId = null;
    this._canvasCarouselSlotStartedAtMs = Date.now();
    this._canvasCarouselStep = 0;
    this._canvasTransition = null;
    this._carouselCountdownSec = 0;
    this._carouselCountdownTimerId = null;
    this._idleSeconds = 0;
    this._idlePreviewActive = false;
    this._lastLocalInputAtMs = Date.now();
    this._idlePollTimerId = null;
    this._idleSleepBlackoutSent = new Set();
    this._audioDelayRing = [];
    this._timerId = null;
    this._startedAt = 0;
    this._tickCount = 0;
    this._realAudioActive = false;
    this._audioEngineBackend = 'none'; // 'native-wasapi' | 'webrtc' | 'none'
    this._nativeAudioUnsub = null;
    this._audioSourceMode = 'none';
    this._audioDeviceId = this._config.audioCaptureDeviceId || 'default';
    this._audioDeviceLabel = this._config.audioCaptureDeviceLabel || '默认（跟随系统）';
    this._audioTargetPid = Number(this._config.audioCaptureTargetPid) || 0;
    this._audioTargetApp = this._config.audioCaptureTargetApp || '';
    this._audioCaptureError = '';
    this._audioStartingPromise = null;
    this._audioAutoFailedSig = '';
    this._workspaceOpen = false;
    this._audioBeatPulse = 0;
    this._agcState = { peak: 0.28, bassAvg: 0.14 };
    this._lastDevicePushAt = new Map();
    this._realScreenActive = false;
    this._audioStream = null;
    this._audioCtx = null;
    this._audioAnalyser = null;
    this._audioAnalyserLeft = null;
    this._audioAnalyserRight = null;
    this._audioBins = null;
    this._audioBinsLeft = null;
    this._audioBinsRight = null;
    this._audioBands = new Float32Array(16);
    this._audioBandsLeft = new Float32Array(16);
    this._audioBandsRight = new Float32Array(16);
    this._autoMusicBlend = 0;
    this._screenStream = null;
    this._screenVideo = null;
    this._screenCanvas = null;
    this._screenCtx = null;
    this._screenFrame = null;
    this._screenEngineBackend = 'none'; // 'native-dxgi' | 'native-gdi' | 'webrtc' | 'none'
    this._nativeScreenUnsub = null;
    this._screenDisplayIndex = 0;
    this._lastNativeLightingSig = '';
    this._busUnsub = null;
    this._keydownHandler = null;
    this._calibrationTestColor = null;
    this._agentStatus = { state: 'idle', updatedAt: 0, source: '', preview: false };
    this._gameState = null;
    this._gameDemoTimerId = null;
    this._gameDemoActive = null;
    this._gameGuardState = { active: false, pauseScreenCapture: false, lowOverhead: false, matchedExe: '' };
    this._persistTimerId = null;
    this._persistDirty = false;
    this._gifPluginEnabled = false;
    this._gameLinkagePluginEnabled = false;
    this._ecosystemPlugins = { openRgb: false, razerChroma: false, rgbNetwork: false };
    this._hasRealCatalogSync = false;

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      this._unloadFlushHandler = () => this.flushPersistence();
      window.addEventListener('beforeunload', this._unloadFlushHandler);
      window.addEventListener('pagehide', this._unloadFlushHandler);
    }

    if (typeof document !== 'undefined' && typeof queueMicrotask === 'function') {
      queueMicrotask(() => {
        this.hydrateActiveMediaAssets().catch(() => {});
        this._reconcileCanvasCarouselTimer();
      });
    }

    if (typeof capabilityBus?.subscribe === 'function') {
      this._busUnsub = capabilityBus.subscribe((ev) => {
        if (ev?.type === 'device-registered' || ev?.type === 'device-unregistered') {
          if (this._running) {
            this._reconcileLeases();
          }
          this._emit();
        }
      });
    }
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const fn of [...this._listeners]) {
      try {
        fn(snap);
      } catch {
        // 隔离订阅者异常
      }
    }
  }

  _syncActiveSceneSnapshot() {
    const scenes = Array.isArray(this._config.scenes) ? [...this._config.scenes] : [];
    const idx = scenes.findIndex((s) => s.id === this._config.activeSceneId);
    if (idx !== -1) {
      scenes[idx] = {
        ...scenes[idx],
        projectionMode: this._config.projectionMode || 'canvas',
        viewport: normalizeCanvasViewport(this._config.viewport),
        deviceRects: extractDeviceRectMap(this._config.devicePrefs),
        backdropImageUrl: typeof this._config.backdropImageUrl === 'string' ? this._config.backdropImageUrl : '',
        backdropOpacity: Number.isFinite(Number(this._config.backdropOpacity)) ? Number(this._config.backdropOpacity) : 72,
        backdropZIndex: Number.isFinite(Number(this._config.backdropZIndex)) ? Number(this._config.backdropZIndex) : 0,
        layerShow: { ...DEFAULT_LAYER_SHOW, enabled: false },
        effectLayers: cloneLayers(this._config.effectLayers),
        sceneLighting: JSON.parse(JSON.stringify(this._config.sceneLighting || createDefaultSceneLighting())),
      };
      this._config = { ...this._config, scenes };
    }
  }

  _schedulePersist(immediate = false) {
    if (immediate) {
      this.flushPersistence();
      return;
    }
    this._persistDirty = true;
    if (this._persistTimerId !== null) return;
    this._persistTimerId = setTimeout(() => {
      this._persistTimerId = null;
      if (this._persistDirty) {
        this._persistDirty = false;
        savePersistedConfig(this._config);
      }
    }, 260);
    if (this._persistTimerId && typeof this._persistTimerId.unref === 'function') {
      this._persistTimerId.unref();
    }
  }

  flushPersistence() {
    if (this._persistTimerId !== null) {
      clearTimeout(this._persistTimerId);
      this._persistTimerId = null;
    }
    this._persistDirty = false;
    savePersistedConfig(this._config);
  }

  getLiveConfig() {
    return this._config;
  }

  /**
   * 拖拽/缩放/旋转图层时的零重渲染瞬态更新（不写 localStorage、不序列化场景快照、不 emit React）
   */
  updateEffectLayerRectTransient(layerId, rect) {
    if (!layerId || !rect) return;
    const layers = this._config.effectLayers;
    if (!Array.isArray(layers)) return;
    const idx = layers.findIndex((l) => l && l.id === layerId);
    if (idx === -1) return;
    const prev = layers[idx];
    const nextLayers = layers.slice();
    nextLayers[idx] = {
      ...prev,
      rect: { ...(prev.rect || {}), ...rect },
    };
    this._config = {
      ...this._config,
      effectLayers: nextLayers,
    };
  }

  /**
   * 拖拽/缩放/旋转设备时的零重渲染瞬态更新（不写 localStorage、不序列化场景快照、不 emit React）
   */
  updateDeviceRectTransient(deviceId, rect) {
    if (!deviceId || !rect) return;
    const prevPrefs = this._config.devicePrefs || {};
    const curPref = prevPrefs[deviceId] || {};
    this._config = {
      ...this._config,
      devicePrefs: {
        ...prevPrefs,
        [deviceId]: {
          ...curPref,
          rect: { ...(curPref.rect || {}), ...rect },
        },
      },
    };
  }

  /**
   * 拖拽/缩放/旋转「按键连击范围」蓝框时的零重渲染瞬态更新
   */
  updateKeyTriggerRegionTransient(rect) {
    if (!rect || typeof rect !== 'object') return;
    const prevSl = this._config.sceneLighting || createDefaultSceneLighting();
    const prevKt = normalizeKeyTriggerConfig(prevSl.keyTrigger);
    const nextKt = normalizeKeyTriggerConfig({
      ...prevKt,
      region: { ...prevKt.region, ...rect },
    });
    this._config = {
      ...this._config,
      sceneLighting: {
        ...prevSl,
        keyTrigger: nextKt,
      },
    };
  }

  /**
   * 拖拽「自定义触发起点」圆点时的零重渲染瞬态更新
   */
  updateKeyTriggerOriginTransient(originX, originY) {
    const prevSl = this._config.sceneLighting || createDefaultSceneLighting();
    const prevKt = normalizeKeyTriggerConfig(prevSl.keyTrigger);
    const nextKt = normalizeKeyTriggerConfig({
      ...prevKt,
      originX,
      originY,
    });
    this._config = {
      ...this._config,
      sceneLighting: {
        ...prevSl,
        keyTrigger: nextKt,
      },
    };
  }

  _getPrimaryEnabledKeyboardRect() {
    try {
      const devices = this.getDevices();
      const enabled = devices.filter((d) => d && d.enabled !== false && d.rect && d.rect.w > 0 && d.rect.h > 0);
      if (enabled.length === 0) return null;
      const kb = enabled.find((d) => d.category === 'keyboard') || enabled[0];
      return { rotation: 0, ...kb.rect };
    } catch {
      return null;
    }
  }

  /**
   * 拖拽结束后一次性提交场景快照、触发防抖落盘与 React 同步
   */
  commitTransientLayout() {
    this._syncActiveSceneSnapshot();
    this._schedulePersist(false);
    this._emit();
  }

  _syncNativeHeadlessLightingConfig() {
    if (
      typeof window === 'undefined' ||
      typeof window.electronAPI?.nativeDaemonLightingConfigure !== 'function'
    ) {
      return;
    }
    const activeLayer = this.getActiveLayer() || {};
    const openRgb = this._config.openRgbBridge || {};
    const crop = normalizeScreenCrop(activeLayer.screenCrop || this._config.screenCrop);
    const payload = {
      enabled: Boolean(this._running),
      effectId: String(activeLayer.effectId || this._config.effectId || 'rainbow-wave'),
      colorMode: String(activeLayer.colorMode || this._config.colorMode || 'rainbow'),
      colors: Array.isArray(activeLayer.colors) && activeLayer.colors.length > 0
        ? activeLayer.colors.slice(0, 6)
        : ['#00E5FF', '#A855F7'],
      speed: clamp(Number(activeLayer.speed ?? this._config.speed ?? 2), 0.4, 5),
      brightness: clamp(Math.round(Number(activeLayer.brightness ?? this._config.brightness ?? 100)), 0, 100),
      fps: clamp(Number(this._config.fpsCap) || 20, 5, 30),
      lowOverhead: Boolean(this._gameGuardState?.active && this._gameGuardState?.lowOverhead),
      openRgbEnabled: Boolean(openRgb.enabled),
      openRgbPort: Number(openRgb.port) || 6742,
      screenCrop: [crop.x, crop.y, crop.w, crop.h],
    };
    const sig = JSON.stringify(payload);
    if (sig === this._lastNativeLightingSig) return;
    this._lastNativeLightingSig = sig;
    window.electronAPI.nativeDaemonLightingConfigure(payload).catch(() => {});
  }

  _commitConfig(nextConfig, immediatePersist = false) {
    this._config = nextConfig;
    this._syncActiveSceneSnapshot();
    this._schedulePersist(immediatePersist);
    if (this._running) {
      this._reconcileLeases();
      this._restartTimerIfNeeded();
      this._restartSedentaryTimer();
      this._syncNativeHeadlessLightingConfig();
    }
    this._reconcileAutoAudioCapture();
    this._emit();
  }

  syncRealDeviceCatalog(entries = []) {
    this._hasRealCatalogSync = true;
    let changed = false;
    const nextKeys = new Set();
    for (const item of entries) {
      if (!item?.deviceKey) continue;
      nextKeys.add(item.deviceKey);
      const prev = this._realDeviceMeta.get(item.deviceKey);
      if (
        !prev ||
        prev.name !== item.name ||
        prev.brand !== item.brand ||
        prev.connected !== Boolean(item.connected) ||
        prev.isMock !== Boolean(item.isMock) ||
        prev.layoutKey !== item.layoutKey ||
        prev.layoutRows !== item.layoutRows ||
        prev.sideLightCount !== item.sideLightCount
      ) {
        this._realDeviceMeta.set(item.deviceKey, {
          name: item.name || item.displayName || item.deviceKey,
          brand: item.brand || item.vendorName || 'OpenFlux',
          category: item.category || 'keyboard',
          connected: Boolean(item.connected),
          isMock: Boolean(item.isMock),
          layoutKey: item.layoutKey || null,
          layoutRows: Array.isArray(item.layoutRows) ? item.layoutRows : null,
          sideLightCount: Number(item.sideLightCount || 0),
        });
        changed = true;
      }
    }
    for (const key of [...this._realDeviceMeta.keys()]) {
      if (!nextKeys.has(key)) {
        this._realDeviceMeta.delete(key);
        changed = true;
      }
    }
    if (changed) {
      this._emit();
    }
  }

  syncExternalDeviceCatalog(entries = []) {
    this.setExternalDeviceCatalogBySource('openrgb', entries);
  }

  setExternalDeviceCatalogBySource(source, entries = []) {
    const srcKey = String(source || 'openrgb');
    if (!this._externalDeviceMetaBySource) {
      this._externalDeviceMetaBySource = new Map();
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      this._externalDeviceMetaBySource.delete(srcKey);
    } else {
      this._externalDeviceMetaBySource.set(srcKey, entries);
    }
    this._externalDeviceMeta.clear();
    for (const list of this._externalDeviceMetaBySource.values()) {
      for (const item of list) {
        if (!item?.deviceKey) continue;
        this._externalDeviceMeta.set(item.deviceKey, {
          name: item.name || item.deviceKey,
          brand: item.brand || 'OpenRGB',
          category: item.category || 'strip',
          connected: item.connected !== false,
          layoutKey: item.layoutKey || item.category || 'strip',
          layoutRows: Array.isArray(item.layoutRows) ? item.layoutRows : null,
          sideLightCount: Number(item.sideLightCount || 0),
          matrixMap: item.matrixMap || null,
          zones: Array.isArray(item.zones) ? item.zones : [],
          openRgbType: item.openRgbType ?? null,
          openRgbTypeLabel: item.openRgbTypeLabel || null,
          directModeSupported: Boolean(item.directModeSupported),
          protocolLabel: item.protocolLabel || 'OpenRGB SDK',
        });
      }
    }
    this._emit();
  }

  getDevices() {
    const devices = [];
    const prefs = this._config.devicePrefs || {};

    const defaultRectForCategory = (category, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      if (category === 'motherboard') {
        return { x: 0.08 + col * 0.26, y: 0.12, w: 0.22, h: 0.38, rotation: 0 };
      }
      if (category === 'cooler') {
        return { x: 0.36 + col * 0.16, y: 0.14 + row * 0.24, w: 0.14, h: 0.22, rotation: 0 };
      }
      if (category === 'fan') {
        return { x: 0.12 + col * 0.22, y: 0.14 + row * 0.28, w: 0.16, h: 0.24, rotation: 0 };
      }
      if (category === 'ram') {
        return { x: 0.14 + col * 0.10, y: 0.16 + row * 0.30, w: 0.065, h: 0.28, rotation: 0 };
      }
      if (category === 'gpu') {
        return { x: 0.22, y: 0.16 + row * 0.20, w: 0.34, h: 0.14, rotation: 0 };
      }
      if (category === 'speaker') {
        return { x: 0.10 + col * 0.24, y: 0.42, w: 0.14, h: 0.24, rotation: 0 };
      }
      if (category === 'headset') {
        return { x: 0.72, y: 0.40, w: 0.16, h: 0.26, rotation: 0 };
      }
      if (category === 'mouse') {
        return { x: 0.68 + (idx % 2) * 0.12, y: 0.46, w: 0.10, h: 0.24, rotation: 0 };
      }
      if (category === 'dock') {
        return { x: 0.72, y: 0.16, w: 0.095, h: 0.27, rotation: 0 };
      }
      if (category === 'strip') {
        return { x: 0.24, y: 0.14 + row * 0.12, w: 0.30, h: 0.075, rotation: 0 };
      }
      return {
        x: 0.08 + (idx % 2) * 0.45,
        y: 0.40 + Math.floor(idx / 2) * 0.30,
        w: 0.42,
        h: 0.234,
        rotation: 0,
      };
    };

    const busKeys =
      typeof capabilityBus?.listDevicesWithCapability === 'function'
        ? capabilityBus.listDevicesWithCapability(RGB_SYNC_CAPABILITY_ID)
        : [];

    busKeys.forEach((deviceKey, idx) => {
      const provider = capabilityBus.getProvider(deviceKey, RGB_SYNC_CAPABILITY_ID);
      const meta = typeof provider?.getMatrixMeta === 'function' ? provider.getMatrixMeta() || {} : {};
      const realCatalog = this._realDeviceMeta.get(deviceKey);
      const extCatalog = this._externalDeviceMeta.get(deviceKey);
      if (realCatalog && (realCatalog.connected === false || realCatalog.isMock)) return;
      if (meta?.isMock === true) return;
      if (!realCatalog && !extCatalog && this._hasRealCatalogSync) return;
      const catalog = realCatalog || extCatalog;
      const vendor = String(meta.vendor || catalog?.brand || 'SparkLink');
      const brandLabel =
        vendor.toLowerCase() === 'mchose'
          ? 'MCHOSE'
          : vendor.toLowerCase() === 'sparklink'
            ? 'SparkLink'
            : vendor;
      const category = meta.category || catalog?.category || 'keyboard';
      const defaultRect = defaultRectForCategory(category, idx);
      const pref = prefs[deviceKey] || {};
        const buildGameBadges = (bIds, bSafe) => {
          const badges = [];
          for (const gid of bIds) {
            badges.push(getGameBadgeMeta(gid));
          }
          if (bSafe && bSafe.id) {
            const base = getGameBadgeMeta(bSafe.id);
            badges.push({
              id: bSafe.id,
              label: bSafe.label || base.label,
              color: bSafe.color || bSafe.primaryColor || base.color,
              kind: 'safe',
            });
          }
          return badges;
        };
        const boundGameIds = Array.isArray(pref.boundGameIds) ? pref.boundGameIds : [];
        const boundSafeGame = pref.boundSafeGame || null;
        devices.push({
        id: deviceKey,
        deviceKey,
        name: catalog?.name || (brandLabel === 'MCHOSE' ? 'MCHOSE 键盘' : '星闪磁轴键盘'),
        brand: brandLabel,
        protocolLabel: catalog?.protocolLabel || `${brandLabel} · cap:rgb.live-frame@1`,
        category,
        layoutKey: meta.layoutKey || catalog?.layoutKey || null,
        layoutRows: meta.layoutRows || catalog?.layoutRows || null,
        zones: Array.isArray(meta.zones) ? meta.zones : catalog?.zones || [],
        openRgbType: meta.openRgbType ?? catalog?.openRgbType ?? null,
        openRgbTypeLabel: meta.openRgbTypeLabel || catalog?.openRgbTypeLabel || null,
        directModeSupported: Boolean(meta.directModeSupported ?? catalog?.directModeSupported),
        isSimulated: false,
        connected: catalog?.connected ?? true,
        isWireless: Boolean(catalog?.isWireless),
        hasBattery: Boolean(catalog?.hasBattery),
        matrix: {
          rows: Number(meta.rows) || 5,
          cols: Number(meta.cols) || 15,
          keyCount: Number(meta.keyCount) || 68,
          sideLightCount: Number(meta.sideLightCount ?? catalog?.sideLightCount ?? 0),
          sideLedSegments: Array.isArray(meta.sideLedSegments) ? meta.sideLedSegments : null,
          spaceLedIndices: Array.isArray(meta.spaceLedIndices) ? meta.spaceLedIndices : null,
          spaceLedCount: Number(meta.spaceLedCount || 0),
          layoutKey: meta.layoutKey || catalog?.layoutKey || null,
          matrixMap: meta.matrixMap || catalog?.matrixMap || null,
          zones: Array.isArray(meta.zones) ? meta.zones : catalog?.zones || [],
        },
        maxFps: Math.min(30, Number(meta.recommendedMaxFps) || 25),
        defaultRect,
        rect: pref.rect ? { rotation: 0, ...pref.rect } : defaultRect,
        enabled: pref.enabled !== undefined ? Boolean(pref.enabled) : true,
        includeSideLights: pref.includeSideLights !== undefined ? Boolean(pref.includeSideLights) : true,
        brightnessScale: pref.brightnessScale ?? 100,
        colorCalibration: pref.colorCalibration || null,
        gifOverlayEnabled: Boolean(pref.gifOverlayEnabled),
        gifOverlayOptions: normalizeGifOverlayOptions(pref.gifOverlayOptions),
        gifOverlayLabel:
          this._gifPluginEnabled && category === 'keyboard'
            ? getDeviceGifOverlayMeta(deviceKey).assetLabel
            : '',
        boundGameIds,
        boundSafeGame,
        gameBadges: this._gameLinkagePluginEnabled ? buildGameBadges(boundGameIds, boundSafeGame) : [],
        hasActiveLease: this._activeLeases.has(deviceKey),
      });
    });

    if (this._config.showSimulatedDevices) {
      const simList = [
        ...DEFAULT_SIMULATED_DEVICES,
        ...(this._ecosystemPlugins?.openRgb ? PLUGIN_SIMULATED_DEVICES.openRgb : []),
        ...(this._ecosystemPlugins?.razerChroma ? PLUGIN_SIMULATED_DEVICES.razerChroma : []),
        ...(this._ecosystemPlugins?.rgbNetwork ? PLUGIN_SIMULATED_DEVICES.rgbNetwork : []),
      ];
      for (const sim of simList) {
        const pref = prefs[sim.id] || {};
        const boundGameIds = Array.isArray(pref.boundGameIds) ? pref.boundGameIds : [];
        const boundSafeGame = pref.boundSafeGame || null;
        const gameBadges = [
          ...boundGameIds.map((gid) => getGameBadgeMeta(gid)),
          ...(boundSafeGame?.id
            ? [{
                id: boundSafeGame.id,
                label: boundSafeGame.label || getGameBadgeMeta(boundSafeGame.id).label,
                color: boundSafeGame.color || boundSafeGame.primaryColor || getGameBadgeMeta(boundSafeGame.id).color,
                kind: 'safe',
              }]
            : []),
        ];
        devices.push({
          ...sim,
          connected: true,
          rect: pref.rect ? { rotation: 0, ...pref.rect } : { ...sim.defaultRect },
          enabled: pref.enabled !== undefined ? Boolean(pref.enabled) : true,
          includeSideLights: pref.includeSideLights !== undefined ? Boolean(pref.includeSideLights) : true,
          brightnessScale: pref.brightnessScale ?? 100,
          colorCalibration: pref.colorCalibration || null,
          gifOverlayEnabled: Boolean(pref.gifOverlayEnabled),
          gifOverlayOptions: normalizeGifOverlayOptions(pref.gifOverlayOptions),
          gifOverlayLabel:
            this._gifPluginEnabled && sim.category === 'keyboard'
              ? getDeviceGifOverlayMeta(sim.id).assetLabel
              : '',
          boundGameIds,
          boundSafeGame,
          gameBadges: this._gameLinkagePluginEnabled ? gameBadges : [],
          hasActiveLease: false,
        });
      }
    }

    // 按 deviceOrder 排序（数组靠后者在画布 Z-order 最上层）
    const order = Array.isArray(this._config.deviceOrder) ? this._config.deviceOrder : [];
    if (order.length > 0) {
      const rank = new Map();
      order.forEach((id, i) => rank.set(id, i));
      devices.sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
        const rb = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
        return ra - rb;
      });
    }

    return devices;
  }

  getSnapshot() {
    const devices = this.getDevices();
    const enabledCount = devices.filter((d) => d.enabled).length;
    const realEnabledCount = devices.filter((d) => !d.isSimulated && d.enabled).length;
    return {
      running: this._running,
      config: this._config,
      devices,
      enabledCount,
      realEnabledCount,
      activeLeaseCount: this._activeLeases.size,
      realAudioActive: this._realAudioActive,
      audioEngineBackend: this._audioEngineBackend,
      audioSourceMode: this._audioSourceMode,
      audioDeviceId: this._audioDeviceId,
      audioDeviceLabel: this._audioDeviceLabel,
      audioTargetPid: this._audioTargetPid,
      audioTargetApp: this._audioTargetApp,
      audioCaptureError: this._audioCaptureError,
      audioBeatPulse: this._audioBeatPulse,
      realScreenActive: this._realScreenActive,
      screenEngineBackend: this._screenEngineBackend,
      calibrationTestColor: this._calibrationTestColor,
      agentStatus: this._agentStatus,
      gameState: this._gameState,
      gameDemoActive: this._gameDemoActive,
      idlePowerRuntime: this.getIdlePowerRuntimeState(),
    };
  }

  getLatestDeviceFrame(deviceId) {
    return this._latestDeviceFrames.get(deviceId) || null;
  }

  registerMediaAsset(mediaId, asset) {
    if (!mediaId || !asset) return;
    this._missingMediaIds.delete(mediaId);
    this._mediaAssets.set(mediaId, asset);
    this._emit();
  }

  getMediaAsset(mediaId) {
    if (!mediaId) return null;
    return this._mediaAssets.get(mediaId) || null;
  }

  isMediaAssetMissing(mediaId) {
    if (!mediaId) return false;
    return this._missingMediaIds.has(mediaId) && !this._mediaAssets.has(mediaId);
  }

  unregisterMediaAsset(mediaId) {
    if (!mediaId) return;
    this._mediaAssets.delete(mediaId);
    this._missingMediaIds.delete(mediaId);
  }

  async hydrateMediaLayer(layer, options = {}) {
    if (!layer || layer.effectId !== 'media' || !layer.mediaId) {
      return { status: 'none', source: 'none', asset: null };
    }
    const mediaId = layer.mediaId;
    if (this._mediaAssets.has(mediaId)) {
      return { status: 'cached', source: 'memory', asset: this._mediaAssets.get(mediaId) };
    }
    if (this._mediaHydrating.has(mediaId)) {
      return this._mediaHydrating.get(mediaId);
    }
    const promise = (async () => {
      try {
        const res = await hydrateMediaAssetFromStore(layer, options);
        if (res.status === 'restored' && res.asset) {
          this.registerMediaAsset(mediaId, res.asset);
        } else if (res.status === 'missing') {
          this._missingMediaIds.add(mediaId);
          this._emit();
        }
        return res;
      } finally {
        this._mediaHydrating.delete(mediaId);
      }
    })();
    this._mediaHydrating.set(mediaId, promise);
    return promise;
  }

  async hydrateActiveMediaAssets(layers = this._config.effectLayers, options = {}) {
    const list = Array.isArray(layers) ? layers : [];
    const mediaLayers = list.filter((l) => l && l.effectId === 'media' && l.mediaId);
    if (mediaLayers.length === 0) return [];
    return Promise.all(mediaLayers.map((layer) => this.hydrateMediaLayer(layer, options)));
  }

  async pruneUnusedMediaAssets(storageOverride = null) {
    const referenced = new Set(collectReferencedMediaIds(this._config));
    for (const key of [...this._mediaAssets.keys()]) {
      if (!referenced.has(key)) {
        this._mediaAssets.delete(key);
      }
    }
    for (const key of [...this._missingMediaIds.values()]) {
      if (!referenced.has(key)) {
        this._missingMediaIds.delete(key);
      }
    }
    return pruneOrphanMediaBlobs([...referenced], storageOverride);
  }

  setStageAspect(aspect) {
    const next = Number(aspect);
    if (Number.isFinite(next) && next > 0) {
      this._stageAspect = clamp(next, 0.4, 4.0);
    }
  }

  setGifPluginEnabled(enabled) {
    const next = Boolean(enabled);
    if (this._gifPluginEnabled === next) return;
    this._gifPluginEnabled = next;
    this._emit();
  }

  isGifPluginEnabled() {
    return this._gifPluginEnabled;
  }

  setGameLinkagePluginEnabled(enabled) {
    const next = Boolean(enabled);
    if (this._gameLinkagePluginEnabled === next) return;
    this._gameLinkagePluginEnabled = next;
    if (!next) {
      this.stopGameDemo();
      this._gameState = null;
    }
    this._emit();
  }

  isGameLinkagePluginEnabled() {
    return this._gameLinkagePluginEnabled;
  }

  setEcosystemPluginsEnabled({ openRgb, razerChroma, rgbNetwork } = {}) {
    const prev = this._ecosystemPlugins || { openRgb: false, razerChroma: false, rgbNetwork: false };
    const next = {
      openRgb: openRgb !== undefined ? Boolean(openRgb) : prev.openRgb,
      razerChroma: razerChroma !== undefined ? Boolean(razerChroma) : prev.razerChroma,
      rgbNetwork: rgbNetwork !== undefined ? Boolean(rgbNetwork) : prev.rgbNetwork,
    };
    if (
      prev.openRgb === next.openRgb &&
      prev.razerChroma === next.razerChroma &&
      prev.rgbNetwork === next.rgbNetwork
    ) {
      return;
    }
    this._ecosystemPlugins = next;
    this._emit();
  }

  getEcosystemPluginsEnabled() {
    return { ...(this._ecosystemPlugins || { openRgb: false, razerChroma: false, rgbNetwork: false }) };
  }

  getIdlePowerRuntimeState() {
    const cfg = normalizeIdlePowerConfig(this._config.sceneLighting?.idlePower);
    const audioActive = Boolean(this._realAudioActive && this._autoMusicBlend > 0.15);
    return {
      ...resolveIdlePowerState(cfg, this._idleSeconds, {
        audioActive,
        preview: this._idlePreviewActive,
      }),
      preview: this._idlePreviewActive,
    };
  }

  setIdlePowerPreview(active) {
    const next = Boolean(active);
    if (this._idlePreviewActive === next) return this.getIdlePowerRuntimeState();
    this._idlePreviewActive = next;
    this._idleSleepBlackoutSent.clear();
    this._emit();
    return this.getIdlePowerRuntimeState();
  }

  _pushAudioDelaySample() {
    const nowMs = Date.now();
    this._audioDelayRing.push({
      atMs: nowMs,
      bands: new Float32Array(this._audioBands),
      left: new Float32Array(this._audioBandsLeft),
      right: new Float32Array(this._audioBandsRight),
      beat: this._audioBeatPulse,
    });
    if (this._audioDelayRing.length > 48) {
      this._audioDelayRing.splice(0, this._audioDelayRing.length - 48);
    }
  }

  getRuntimeContext() {
    const cc = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    const delayMs = cc.audioDelayMs;
    const delayed =
      this._realAudioActive && delayMs > 0
        ? resolveDelayedAudioSample(this._audioDelayRing, Date.now(), delayMs)
        : null;
    const rawBeat = delayed ? delayed.beat : this._audioBeatPulse;
    const beatPulse = this._realAudioActive
      ? clamp(delayMs < 0 ? rawBeat * (1 + Math.min(0.6, Math.abs(delayMs) / 1000)) : rawBeat, 0, 1)
      : 0;
    const idleState = this.getIdlePowerRuntimeState();
    return {
      audioBands: this._realAudioActive ? (delayed ? delayed.bands : this._audioBands) : null,
      audioBandsLeft: this._realAudioActive ? (delayed ? delayed.left : this._audioBandsLeft) : null,
      audioBandsRight: this._realAudioActive ? (delayed ? delayed.right : this._audioBandsRight) : null,
      autoMusicBlend: this._realAudioActive ? this._autoMusicBlend : 0,
      beatPulse,
      screenFrame: this._realScreenActive ? this._screenFrame : null,
      ripples: this._ripples,
      notificationPulse: this._notificationPulse,
      sedentaryPulse: this._sedentaryPulse,
      lowBatteryPulse: this._lowBatteryPulse,
      stageAspect: this._stageAspect,
      mediaAssets: this._mediaAssets,
      agentStatus: this._agentStatus,
      gameState: this._gameLinkagePluginEnabled ? this._gameState : null,
      gameLinkBindings: this._config.gameLinkBindings || createDefaultGameLinkBindings(),
      gifPluginEnabled: this._gifPluginEnabled,
      gameLinkagePluginEnabled: this._gameLinkagePluginEnabled,
      canvasTransition: this.getCanvasTransitionState(this._getTimeSec()),
      idleState,
      idlePowerConfig: normalizeIdlePowerConfig(this._config.sceneLighting?.idlePower),
      clockNowMs: Date.now(),
    };
  }

  sampleLiveSourcesNow() {
    this._sampleLiveSources();
  }

  updateColorCalibration(patch = {}, deviceId = null) {
    if (deviceId) {
      const prevPref = this._config.devicePrefs?.[deviceId] || {};
      const nextCal = {
        ...createDefaultColorCalibration(),
        ...(prevPref.colorCalibration || {}),
        ...patch,
      };
      this.updateDevicePref(deviceId, { colorCalibration: nextCal });
      return nextCal;
    }
    const nextCal = {
      ...createDefaultColorCalibration(),
      ...(this._config.colorCalibration || {}),
      ...patch,
    };
    this._commitConfig({ ...this._config, colorCalibration: nextCal });
    return nextCal;
  }

  setCalibrationTestColor(hexOrNull) {
    const valid =
      typeof hexOrNull === 'string' && /^#[0-9a-fA-F]{6}$/.test(hexOrNull)
        ? hexOrNull.toUpperCase()
        : null;
    this._calibrationTestColor = valid;
    this._emit();
  }

  setAgentStatus(state = 'idle', source = 'agent', preview = false) {
    const allowed = ['idle', 'working', 'waiting', 'done', 'error'];
    const safeState = allowed.includes(state) ? state : 'idle';
    if (!preview && this._config.agentLinkEnabled === false) return this._agentStatus;
    this._agentStatus = {
      state: safeState,
      updatedAt: Date.now(),
      source: String(source || 'agent'),
      preview: Boolean(preview),
    };
    this._emit();
    return this._agentStatus;
  }

  updateGameLinkBinding(gameId, patch = {}) {
    const defs = createDefaultGameLinkBindings();
    if (!defs[gameId]) return;
    const prevAll = this._config.gameLinkBindings || defs;
    const nextGame = { ...defs[gameId], ...(prevAll[gameId] || {}), ...patch };
    this._commitConfig({
      ...this._config,
      gameLinkBindings: {
        ...prevAll,
        [gameId]: nextGame,
      },
    });
  }

  setGameState(nextState) {
    this._gameState = nextState ? { ...nextState } : null;
    this._emit();
  }

  stopGameDemo() {
    if (this._gameDemoTimerId) {
      clearInterval(this._gameDemoTimerId);
      this._gameDemoTimerId = null;
    }
    this._gameDemoActive = null;
    this._gameState = null;
    this._emit();
  }

  startGameDemo(game = 'cs2') {
    this.stopGameDemo();
    const valid = ['cs2', 'dota2', 'lol', 'warthunder', 'forza', 'ets2'];
    const target = valid.includes(game) ? game : 'cs2';
    this._gameDemoActive = target;
    const startedAt = Date.now();
    const applyStep = () => {
      const elapsed = (Date.now() - startedAt) / 1000;
      if (elapsed >= 25) {
        this.stopGameDemo();
        return;
      }
      if (target === 'lol' || target === 'dota2') {
        if (elapsed < 5) {
          this._gameState = { game: target, hp: 100 - elapsed * 8, mana: 90 - elapsed * 6, dead: false };
        } else if (elapsed < 10) {
          this._gameState = {
            game: target,
            hp: 60 - (elapsed - 5) * 9,
            mana: 55 - (elapsed - 5) * 7,
            killBornAt: target === 'dota2' && elapsed >= 6.5 ? startedAt + 6500 : undefined,
            dead: false,
          };
        } else if (elapsed < 14) {
          this._gameState = { game: target, hp: 15, mana: 20, dead: false };
        } else if (elapsed < 22) {
          this._gameState = { game: target, hp: 0, mana: 0, dead: true, respawnTimer: Math.max(0, 22 - elapsed) };
        } else {
          this._gameState = { game: target, hp: 100, mana: 100, dead: false };
        }
      } else if (target === 'warthunder') {
        if (elapsed < 7) {
          const thr = Math.min(100, 35 + elapsed * 10);
          this._gameState = { game: 'warthunder', throttle: thr, rpmRatio: thr / 110, overheat: false, afterburner: false, dead: false };
        } else if (elapsed < 14) {
          this._gameState = { game: 'warthunder', throttle: 108, rpmRatio: 0.98, overheat: false, afterburner: true, dead: false };
        } else if (elapsed < 21) {
          this._gameState = { game: 'warthunder', throttle: 105, rpmRatio: 0.95, overheat: true, afterburner: true, dead: false };
        } else {
          this._gameState = { game: 'warthunder', throttle: 40, rpmRatio: 0.36, overheat: false, afterburner: false, dead: false };
        }
      } else if (target === 'forza') {
        const cycle = (elapsed % 6) / 6;
        if (cycle < 0.72) {
          const r = 0.25 + (cycle / 0.72) * 0.74;
          this._gameState = { game: 'forza', rpmRatio: r, redline: r >= 0.88, brake: 0, dead: false };
        } else {
          this._gameState = { game: 'forza', rpmRatio: 0.38, redline: false, brake: 230, dead: false };
        }
      } else if (target === 'ets2') {
        if (elapsed < 6) {
          this._gameState = { game: 'ets2', speedKmh: 85, rpmRatio: 0.52, blinkerLeft: false, blinkerRight: false, brake: false, lowFuel: false, dead: false };
        } else if (elapsed < 12) {
          this._gameState = { game: 'ets2', speedKmh: 62, rpmRatio: 0.45, blinkerLeft: true, blinkerRight: false, brake: false, lowFuel: false, dead: false };
        } else if (elapsed < 18) {
          this._gameState = { game: 'ets2', speedKmh: 30, rpmRatio: 0.34, blinkerLeft: false, blinkerRight: true, brake: true, lowFuel: false, dead: false };
        } else {
          this._gameState = { game: 'ets2', speedKmh: 75, rpmRatio: 0.76, blinkerLeft: false, blinkerRight: false, brake: false, lowFuel: true, dead: false };
        }
      } else {
        if (elapsed < 4) {
          this._gameState = { game: 'cs2', hp: 100 - elapsed * 12, flashed: 0, burning: false, dead: false };
        } else if (elapsed < 7) {
          this._gameState = { game: 'cs2', hp: 52, flashed: Math.max(0, 1 - (elapsed - 4) / 3), burning: false, dead: false };
        } else if (elapsed < 11) {
          this._gameState = { game: 'cs2', hp: 38, flashed: 0, burning: true, killBornAt: startedAt + 7200, dead: false };
        } else if (elapsed < 17) {
          this._gameState = { game: 'cs2', hp: 22, flashed: 0, burning: false, bombState: 'planted', dead: false };
        } else if (elapsed < 22) {
          this._gameState = { game: 'cs2', hp: 0, dead: true, respawnTimer: 0 };
        } else {
          this._gameState = { game: 'cs2', hp: 100, flashed: 0, burning: false, bombState: null, dead: false };
        }
      }
    };
    applyStep();
    this._emit();
    this._gameDemoTimerId = setInterval(applyStep, 120);
  }

  getActiveLayer() {
    const layers = Array.isArray(this._config.effectLayers) ? this._config.effectLayers : [];
    return layers.find((l) => l.id === this._config.activeLayerId) || layers[0] || null;
  }

  updateConfig(patch = {}) {
    const next = {
      ...this._config,
      ...patch,
      devicePrefs: patch.devicePrefs
        ? { ...(this._config.devicePrefs || {}), ...patch.devicePrefs }
        : this._config.devicePrefs || {},
    };

    // 若直接修改了顶层灯光参数（兼容旧调用），同步写回当前活跃灯效层
    const hasLayerField = LAYER_MIRROR_FIELDS.some((k) => patch[k] !== undefined);
    if (hasLayerField && !patch.effectLayers && Array.isArray(next.effectLayers) && next.effectLayers.length > 0) {
      const targetId = next.activeLayerId || next.effectLayers[0].id;
      next.effectLayers = next.effectLayers.map((layer) => {
        if (layer.id !== targetId) return layer;
        const lp = {};
        for (const k of LAYER_MIRROR_FIELDS) {
          if (patch[k] !== undefined) {
            lp[k] = k === 'colors' && Array.isArray(patch[k]) ? patch[k].slice(0, MAX_COLOR_STOPS) : patch[k];
          }
        }
        return { ...layer, ...lp };
      });
    }

    this._commitConfig(next);
  }

  // --- 多灯效层 CRUD ---
  setActiveLayer(layerId) {
    const layers = Array.isArray(this._config.effectLayers) ? this._config.effectLayers : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return;
    this._commitConfig({
      ...this._config,
      activeLayerId: target.id,
      effectId: target.effectId,
      colorMode: target.colorMode,
      colors: [...target.colors],
      brightness: target.brightness,
      speed: target.speed,
      direction: target.direction,
      musicStyle: target.musicStyle,
      musicSensitivity: target.musicSensitivity,
      screenZone: target.screenZone,
      screenCrop: normalizeScreenCrop(target.screenCrop),
      followSystemTime: target.followSystemTime,
      previewHour: target.previewHour,
    });
  }

  addEffectLayer(overrides = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    if (layers.length >= MAX_EFFECT_LAYERS) return null;
    const offset = (layers.length % 3) * 0.04;
    const newLayer = createDefaultEffectLayer({
      name: overrides.name || `叠加灯效层 ${layers.length + 1}`,
      blendMode: overrides.blendMode || 'screen',
      opacity: overrides.opacity ?? 82,
      effectId: overrides.effectId || 'aurora',
      colorMode: overrides.colorMode || 'multi',
      colors: overrides.colors || ['#00E5FF', '#A855F7'],
      rect: overrides.rect || {
        x: 0.20 + offset,
        y: 0.16 + offset,
        w: 0.54,
        h: 0.62,
        rotation: 0,
      },
      ...overrides,
    });
    layers.push(newLayer);
    this._commitConfig(
      {
        ...this._config,
        effectLayers: layers,
        activeLayerId: newLayer.id,
        effectId: newLayer.effectId,
        colorMode: newLayer.colorMode,
        colors: [...newLayer.colors],
        brightness: newLayer.brightness,
        speed: newLayer.speed,
        direction: newLayer.direction,
        musicStyle: newLayer.musicStyle,
        musicSensitivity: newLayer.musicSensitivity,
        screenZone: newLayer.screenZone,
        screenCrop: normalizeScreenCrop(newLayer.screenCrop),
        followSystemTime: newLayer.followSystemTime,
        previewHour: newLayer.previewHour,
      },
      Boolean(overrides?.mediaId)
    );
    return newLayer;
  }

  updateEffectLayer(layerId, patch = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const idx = layers.findIndex((l) => l.id === layerId);
    if (idx === -1) return;
    const prev = layers[idx];
    const nextLayer = {
      ...prev,
      ...patch,
      rect: patch.rect ? { ...prev.rect, ...patch.rect } : prev.rect,
      screenCrop: patch.screenCrop
        ? normalizeScreenCrop({ ...prev.screenCrop, ...patch.screenCrop })
        : normalizeScreenCrop(prev.screenCrop),
      colors: Array.isArray(patch.colors) ? patch.colors.slice(0, MAX_COLOR_STOPS) : prev.colors,
      carousel: patch.carousel !== undefined
        ? normalizeLayerCarouselConfig(patch.carousel, { ...prev, ...patch })
        : normalizeLayerCarouselConfig(prev.carousel, prev),
    };
    layers[idx] = nextLayer;

    const mirror =
      this._config.activeLayerId === layerId
        ? {
            effectId: nextLayer.effectId,
            colorMode: nextLayer.colorMode,
            colors: [...nextLayer.colors],
            brightness: nextLayer.brightness,
            speed: nextLayer.speed,
            direction: nextLayer.direction,
            musicStyle: nextLayer.musicStyle,
            musicSensitivity: nextLayer.musicSensitivity,
            screenZone: nextLayer.screenZone,
            screenCrop: normalizeScreenCrop(nextLayer.screenCrop),
            followSystemTime: nextLayer.followSystemTime,
            previewHour: nextLayer.previewHour,
          }
        : {};

    const mediaChanged =
      (prev.mediaId && prev.mediaId !== nextLayer.mediaId) ||
      (prev.effectId === 'media' && nextLayer.effectId !== 'media');

    this._commitConfig(
      {
        ...this._config,
        ...mirror,
        effectLayers: layers,
      },
      Boolean(patch?.mediaId)
    );
    if (mediaChanged) {
      this.pruneUnusedMediaAssets().catch(() => {});
    }
  }

  removeEffectLayer(layerId) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    if (layers.length <= 1) return false;
    const nextLayers = layers.filter((l) => l.id !== layerId);
    if (nextLayers.length === layers.length) return false;
    const activeLayer =
      nextLayers.find((l) => l.id === this._config.activeLayerId) || nextLayers[nextLayers.length - 1];
    this._commitConfig({
      ...this._config,
      soloLayerId: this._config.soloLayerId === layerId ? null : this._config.soloLayerId,
      effectLayers: nextLayers,
      activeLayerId: activeLayer.id,
      effectId: activeLayer.effectId,
      colorMode: activeLayer.colorMode,
      colors: [...activeLayer.colors],
      brightness: activeLayer.brightness,
      speed: activeLayer.speed,
      direction: activeLayer.direction,
      musicStyle: activeLayer.musicStyle,
      musicSensitivity: activeLayer.musicSensitivity,
      screenZone: activeLayer.screenZone,
      screenCrop: normalizeScreenCrop(activeLayer.screenCrop),
      followSystemTime: activeLayer.followSystemTime,
      previewHour: activeLayer.previewHour,
    });
    this.pruneUnusedMediaAssets().catch(() => {});
    return true;
  }

  duplicateEffectLayer(layerId) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    if (layers.length >= MAX_EFFECT_LAYERS) return null;
    const srcIdx = layers.findIndex((l) => l.id === layerId);
    if (srcIdx === -1) return null;
    const src = layers[srcIdx];
    const cloned = createDefaultEffectLayer({
      ...src,
      id: undefined,
      name: `${src.name} 副本`.slice(0, 24),
      rect: {
        ...(src.rect || { x: 0.14, y: 0.12, w: 0.72, h: 0.76, rotation: 0 }),
        x: Number(((src.rect?.x ?? 0.14) + 0.03).toFixed(4)),
        y: Number(((src.rect?.y ?? 0.12) + 0.03).toFixed(4)),
      },
    });
    layers.splice(srcIdx + 1, 0, cloned);
    this._commitConfig({
      ...this._config,
      effectLayers: layers,
      activeLayerId: cloned.id,
      effectId: cloned.effectId,
      colorMode: cloned.colorMode,
      colors: [...cloned.colors],
      brightness: cloned.brightness,
      speed: cloned.speed,
      direction: cloned.direction,
      musicStyle: cloned.musicStyle,
      musicSensitivity: cloned.musicSensitivity,
      screenZone: cloned.screenZone,
      screenCrop: normalizeScreenCrop(cloned.screenCrop),
      followSystemTime: cloned.followSystemTime,
      previewHour: cloned.previewHour,
    });
    return cloned;
  }

  reorderEffectLayer(layerId, direction = 'up') {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const idx = layers.findIndex((l) => l.id === layerId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= layers.length) return;
    const [item] = layers.splice(idx, 1);
    layers.splice(targetIdx, 0, item);
    this._commitConfig({ ...this._config, effectLayers: layers });
  }

  moveEffectLayer(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const fromIdx = layers.findIndex((l) => l.id === fromId);
    const toIdx = layers.findIndex((l) => l.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [item] = layers.splice(fromIdx, 1);
    layers.splice(toIdx, 0, item);
    this._commitConfig({ ...this._config, effectLayers: layers });
  }

  setBackdropZIndex(zIndex) {
    const layers = Array.isArray(this._config.effectLayers) ? this._config.effectLayers : [];
    const next = clamp(Math.round(Number(zIndex) || 0), 0, layers.length);
    this._commitConfig({ ...this._config, backdropZIndex: next });
  }

  reorderBackdropLayer(direction = 'up') {
    const layers = Array.isArray(this._config.effectLayers) ? this._config.effectLayers : [];
    const cur = clamp(Number(this._config.backdropZIndex ?? 0), 0, layers.length);
    const next = direction === 'up' ? Math.min(layers.length, cur + 1) : Math.max(0, cur - 1);
    if (next === cur) return;
    this._commitConfig({ ...this._config, backdropZIndex: next });
  }

  reorderDevice(deviceId, direction = 'up') {
    const ids = this.getDevices().map((d) => d.id);
    const idx = ids.indexOf(deviceId);
    if (idx === -1) return;
    const delta = direction === 'up' || direction === 'right' ? 1 : -1;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= ids.length) return;
    const [item] = ids.splice(idx, 1);
    ids.splice(targetIdx, 0, item);
    this._commitConfig({ ...this._config, deviceOrder: ids });
  }

  moveDeviceOrder(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    const ids = this.getDevices().map((d) => d.id);
    const fromIdx = ids.indexOf(fromId);
    const toIdx = ids.indexOf(toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [item] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, item);
    this._commitConfig({ ...this._config, deviceOrder: ids });
  }

  // --- 自定义画布/场景 CRUD（上限 30，独立保存视角、设备排布、底图与图层栈） ---
  updateViewport(patch = {}) {
    const nextViewport = normalizeCanvasViewport({
      ...(this._config.viewport || DEFAULT_CANVAS_VIEWPORT),
      ...patch,
    });
    this._config = { ...this._config, viewport: nextViewport };
    this._syncActiveSceneSnapshot();
    this._schedulePersist(false);
    return nextViewport;
  }

  createScene(name = '') {
    const scenes = Array.isArray(this._config.scenes) ? [...this._config.scenes] : [];
    if (scenes.length >= MAX_CUSTOM_SCENES) return null;
    this._syncActiveSceneSnapshot();
    const id = `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const layers = cloneLayers(this._config.effectLayers);
    let finalName = String(name || '').trim();
    if (!finalName) {
      const existingNames = new Set(scenes.map((s) => s.name));
      let n = 1;
      while (existingNames.has(`画布 ${n}`)) {
        n += 1;
      }
      finalName = `画布 ${n}`;
    }
    const created = {
      id,
      name: finalName,
      isPreset: false,
      projectionMode: this._config.projectionMode || 'canvas',
      viewport: normalizeCanvasViewport(this._config.viewport),
      deviceRects: extractDeviceRectMap(this._config.devicePrefs),
      backdropImageUrl: typeof this._config.backdropImageUrl === 'string' ? this._config.backdropImageUrl : '',
      backdropOpacity: Number.isFinite(Number(this._config.backdropOpacity)) ? Number(this._config.backdropOpacity) : 72,
      backdropZIndex: Number.isFinite(Number(this._config.backdropZIndex)) ? Number(this._config.backdropZIndex) : 0,
      layerShow: { ...DEFAULT_LAYER_SHOW, enabled: false },
      effectLayers: layers,
      sceneLighting: JSON.parse(JSON.stringify(this._config.sceneLighting || createDefaultSceneLighting())),
    };
    const nextScenes = [...(this._config.scenes || scenes), created];
    const activeLayer = layers[0];
    this._commitConfig({
      ...this._config,
      scenes: nextScenes,
      activeSceneId: created.id,
      activeLayerId: activeLayer.id,
      viewport: normalizeCanvasViewport(created.viewport),
      effectLayers: layers,
      effectId: activeLayer.effectId,
      colorMode: activeLayer.colorMode,
      colors: [...activeLayer.colors],
      brightness: activeLayer.brightness,
      speed: activeLayer.speed,
      direction: activeLayer.direction,
      musicStyle: activeLayer.musicStyle,
      musicSensitivity: activeLayer.musicSensitivity,
      screenZone: activeLayer.screenZone,
      screenCrop: normalizeScreenCrop(activeLayer.screenCrop),
      followSystemTime: activeLayer.followSystemTime,
      previewHour: activeLayer.previewHour,
    });
    return created;
  }

  renameScene(sceneId, newName) {
    const clean = String(newName || '').trim();
    if (!clean) return false;
    const scenes = Array.isArray(this._config.scenes) ? [...this._config.scenes] : [];
    const idx = scenes.findIndex((s) => s.id === sceneId);
    if (idx === -1) return false;
    scenes[idx] = { ...scenes[idx], name: clean.slice(0, 28) };
    this._config = { ...this._config, scenes };
    savePersistedConfig(this._config);
    this._emit();
    return true;
  }

  duplicateScene(sceneId) {
    const scenes = Array.isArray(this._config.scenes) ? [...this._config.scenes] : [];
    if (scenes.length >= MAX_CUSTOM_SCENES) return null;
    const src = scenes.find((s) => s.id === sceneId);
    if (!src) return null;
    const id = `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const copy = {
      ...src,
      id,
      name: `${src.name} 副本`.slice(0, 28),
      isPreset: false,
      viewport: normalizeCanvasViewport(src.viewport),
      deviceRects: src.deviceRects ? JSON.parse(JSON.stringify(src.deviceRects)) : {},
      backdropImageUrl: typeof src.backdropImageUrl === 'string' ? src.backdropImageUrl : '',
      backdropOpacity: Number.isFinite(Number(src.backdropOpacity)) ? Number(src.backdropOpacity) : 72,
      backdropZIndex: Number.isFinite(Number(src.backdropZIndex)) ? Number(src.backdropZIndex) : 0,
      effectLayers: cloneLayers(src.effectLayers),
      sceneLighting: JSON.parse(JSON.stringify(src.sceneLighting || createDefaultSceneLighting())),
    };
    scenes.push(copy);
    this._config = { ...this._config, scenes };
    savePersistedConfig(this._config);
    this._emit();
    return copy;
  }

  addCarouselLayer(overrides = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const existingNames = new Set(layers.map((l) => l?.name));
    let n = 1;
    while (existingNames.has(`轮播图层 ${n}`)) n += 1;
    const defaultItems = [
      createDefaultCarouselItem({
        effectId: 'aurora',
        durationSec: 8,
        colorMode: 'multi',
        colors: ['#00E5FF', '#3B82F6', '#A855F7'],
      }),
      createDefaultCarouselItem({
        effectId: 'neon',
        durationSec: 8,
        colorMode: 'multi',
        colors: ['#F43F5E', '#A855F7', '#38BDF8'],
      }),
      createDefaultCarouselItem({
        effectId: 'wave',
        durationSec: 8,
        colorMode: 'rainbow',
        colors: ['#FF3B30', '#FFD42B', '#00E5FF'],
      }),
    ];
    return this.addEffectLayer({
      name: overrides.name || `轮播图层 ${n}`,
      effectId: overrides.effectId || 'aurora',
      blendMode: overrides.blendMode || 'screen',
      opacity: overrides.opacity ?? 92,
      colorMode: 'multi',
      colors: ['#00E5FF', '#3B82F6', '#A855F7'],
      ...overrides,
      carousel: normalizeLayerCarouselConfig(
        overrides.carousel || {
          enabled: true,
          order: 'sequence',
          transitionSec: 1.0,
          paused: false,
          items: defaultItems,
        },
        overrides
      ),
    });
  }

  updateLayerCarousel(layerId, patch = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return null;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    let nextItems = patch.items !== undefined ? patch.items : cur.items;
    if (patch.enabled === true && (!Array.isArray(nextItems) || nextItems.length === 0)) {
      const seedEff1 = target.effectId && target.effectId !== 'media' ? target.effectId : 'aurora';
      const seedEff2 = CAROUSEL_COMPLEMENTARY_POOL.find((id) => id !== seedEff1) || 'neon';
      nextItems = [
        createDefaultCarouselItem({ ...target, id: undefined, effectId: seedEff1, durationSec: 8 }, target),
        createDefaultCarouselItem(
          {
            effectId: seedEff2,
            durationSec: 8,
            colorMode: 'multi',
            colors: seedEff2 === 'neon' ? ['#F43F5E', '#A855F7', '#38BDF8'] : ['#00E5FF', '#3B82F6', '#A855F7'],
          },
          target
        ),
      ];
    }
    const nextCarousel = normalizeLayerCarouselConfig({ ...cur, ...patch, items: nextItems }, target);
    this.updateEffectLayer(layerId, { carousel: nextCarousel });
    return nextCarousel;
  }

  addLayerCarouselItem(layerId, overrides = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return null;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    if (cur.items.length >= MAX_LAYER_CAROUSEL_ITEMS) return null;
    const lastEff = cur.items[cur.items.length - 1]?.effectId || target.effectId;
    const fallbackEff =
      CAROUSEL_COMPLEMENTARY_POOL.find((id) => id !== lastEff) || 'aurora';
    const pickedEff =
      overrides.effectId && overrides.effectId !== 'media' ? overrides.effectId : fallbackEff;
    const item = createDefaultCarouselItem({ effectId: pickedEff, durationSec: 8, ...overrides }, target);
    const nextCarousel = normalizeLayerCarouselConfig({ ...cur, items: [...cur.items, item] }, target);
    this.updateEffectLayer(layerId, { carousel: nextCarousel });
    return item;
  }

  updateLayerCarouselItem(layerId, itemId, patch = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return null;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    const idx = cur.items.findIndex((it) => it.id === itemId);
    if (idx === -1) return null;
    const prev = cur.items[idx];
    const prevMeta = RGB_SYNC_EFFECTS.find((e) => e.id === prev.effectId);
    const nextEffId =
      patch.effectId && patch.effectId !== 'media' ? patch.effectId : prev.effectId;
    const nextMeta = RGB_SYNC_EFFECTS.find((e) => e.id === nextEffId);
    let nextName = patch.name !== undefined ? patch.name : prev.name;
    if (
      patch.name === undefined &&
      patch.effectId &&
      patch.effectId !== prev.effectId &&
      (!prev.name || prev.name === prevMeta?.label || prev.name === '特效')
    ) {
      nextName = nextMeta?.label || prev.name;
    }
    const updated = createDefaultCarouselItem({ ...prev, ...patch, id: prev.id, effectId: nextEffId, name: nextName }, prev);
    const items = [...cur.items];
    items[idx] = updated;
    const nextCarousel = normalizeLayerCarouselConfig({ ...cur, items }, target);
    this.updateEffectLayer(layerId, { carousel: nextCarousel });
    return updated;
  }

  removeLayerCarouselItem(layerId, itemId) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return false;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    if (cur.items.length <= 1) return false;
    const items = cur.items.filter((it) => it.id !== itemId);
    if (items.length === cur.items.length) return false;
    const nextCarousel = normalizeLayerCarouselConfig({ ...cur, items }, target);
    this.updateEffectLayer(layerId, { carousel: nextCarousel });
    return true;
  }

  moveLayerCarouselItem(layerId, itemId, delta = 0) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return false;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    const idx = cur.items.findIndex((it) => it.id === itemId);
    const nextIdx = idx + Math.trunc(Number(delta) || 0);
    if (idx === -1 || nextIdx < 0 || nextIdx >= cur.items.length || nextIdx === idx) return false;
    const items = [...cur.items];
    const [moved] = items.splice(idx, 1);
    items.splice(nextIdx, 0, moved);
    this.updateEffectLayer(layerId, { carousel: { ...cur, items } });
    return true;
  }

  advanceLayerCarousel(layerId, delta = 1) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return null;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    const nextCarousel = normalizeLayerCarouselConfig(
      { ...cur, manualOffset: cur.manualOffset + Math.trunc(Number(delta) || 0) },
      target
    );
    this.updateEffectLayer(layerId, { carousel: nextCarousel });
    return nextCarousel;
  }

  jumpLayerCarouselToIndex(layerId, index = 0, { pause = true } = {}) {
    const layers = Array.isArray(this._config.effectLayers) ? [...this._config.effectLayers] : [];
    const target = layers.find((l) => l.id === layerId);
    if (!target) return null;
    const cur = normalizeLayerCarouselConfig(target.carousel, target);
    if (cur.items.length === 0) return null;
    const safeIdx = ((Math.trunc(Number(index) || 0) % cur.items.length) + cur.items.length) % cur.items.length;
    const nextCarousel = normalizeLayerCarouselConfig(
      { ...cur, manualOffset: safeIdx, paused: Boolean(pause) },
      target
    );
    this.updateEffectLayer(layerId, { carousel: nextCarousel });
    return nextCarousel;
  }

  _reconcileCanvasCarouselTimer() {
    if (this._canvasCarouselTimerId) {
      clearInterval(this._canvasCarouselTimerId);
      this._canvasCarouselTimerId = null;
    }
    const cfg = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    const eligible = resolveCanvasCarouselEligibleScenes(this._config.scenes, cfg);
    if (!cfg.enabled || cfg.paused || eligible.length < 2) {
      return;
    }
    this._canvasCarouselTimerId = setInterval(() => {
      const curCfg = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
      const curEligible = resolveCanvasCarouselEligibleScenes(this._config.scenes, curCfg);
      if (!curCfg.enabled || curCfg.paused || curEligible.length < 2) {
        this._reconcileCanvasCarouselTimer();
        return;
      }
      const audioActive = Boolean(this._realAudioActive && this._autoMusicBlend > 0.15);
      const elapsedMs = Date.now() - this._canvasCarouselSlotStartedAtMs;
      const decision = shouldCanvasCarouselAdvance(curCfg, elapsedMs, {
        audioActive,
        beatPulse: this._audioBeatPulse,
      });
      if (decision.waitingForAudio) {
        this._canvasCarouselSlotStartedAtMs = Date.now();
        return;
      }
      if (decision.advance) {
        this.advanceCanvasCarousel(1);
      }
    }, 250);
  }

  updateCanvasCarousel(patch = {}) {
    const prev = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    const next = normalizeCanvasCarouselConfig({ ...prev, ...patch });
    if ((patch.enabled === true && !prev.enabled) || (patch.paused === false && prev.paused)) {
      this._canvasCarouselSlotStartedAtMs = Date.now();
    }
    this._commitConfig({ ...this._config, canvasCarousel: next });
    this._reconcileCanvasCarouselTimer();
    return next;
  }

  toggleCanvasCarouselScene(sceneId) {
    if (!sceneId) return null;
    const allIds = (Array.isArray(this._config.scenes) ? this._config.scenes : [])
      .map((s) => s?.id)
      .filter(Boolean);
    const cur = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    let nextIds;
    if (cur.sceneIds.length === 0) {
      nextIds = allIds.filter((id) => id !== sceneId);
    } else if (cur.sceneIds.includes(sceneId)) {
      nextIds = cur.sceneIds.filter((id) => id !== sceneId);
    } else {
      nextIds = [...cur.sceneIds, sceneId];
      if (allIds.length > 0 && allIds.every((id) => nextIds.includes(id))) {
        nextIds = [];
      }
    }
    return this.updateCanvasCarousel({ sceneIds: nextIds });
  }

  advanceCanvasCarousel(delta = 1) {
    const cfg = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    const eligible = resolveCanvasCarouselEligibleScenes(this._config.scenes, cfg);
    if (eligible.length < 2) return null;
    let nextScene = null;
    if (delta < 0 && cfg.order === 'sequence') {
      const curIdx = eligible.findIndex((s) => s.id === this._config.activeSceneId);
      const prevIdx = curIdx === -1 ? eligible.length - 1 : (curIdx - 1 + eligible.length) % eligible.length;
      nextScene = eligible[prevIdx];
    } else {
      nextScene = pickNextCanvasCarouselScene(
        this._config.scenes,
        this._config.activeSceneId,
        cfg,
        this._canvasCarouselStep
      );
    }
    if (!nextScene) return null;
    if (cfg.transitionSec > 0) {
      this._canvasTransition = {
        fromConfig: {
          effectLayers: cloneLayers(this._config.effectLayers),
          layerVisibility: { ...(this._config.layerVisibility || { effect: true }) },
          effectLayerOpacity: this._config.effectLayerOpacity ?? 100,
        },
        startedAtSec: this._getTimeSec(),
        durationSec: cfg.transitionSec,
      };
    } else {
      this._canvasTransition = null;
    }
    this._canvasCarouselStep += 1;
    this._canvasCarouselSlotStartedAtMs = Date.now();
    this.applyScene(nextScene.id, { fromCarousel: true });
    return nextScene;
  }

  getCanvasTransitionState(timeSec) {
    if (!this._canvasTransition) return null;
    const nowSec = Number.isFinite(Number(timeSec)) ? Number(timeSec) : this._getTimeSec();
    const elapsed = nowSec - this._canvasTransition.startedAtSec;
    if (elapsed < 0) return { active: true, fromConfig: this._canvasTransition.fromConfig, weight: 0 };
    if (elapsed >= this._canvasTransition.durationSec) {
      this._canvasTransition = null;
      return null;
    }
    const p = clamp(elapsed / Math.max(0.05, this._canvasTransition.durationSec), 0, 1);
    const weight = 0.5 - 0.5 * Math.cos(Math.PI * p);
    return { active: true, fromConfig: this._canvasTransition.fromConfig, weight };
  }

  getCanvasCarouselRuntimeStatus() {
    const cfg = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    const eligible = resolveCanvasCarouselEligibleScenes(this._config.scenes, cfg);
    const audioActive = Boolean(this._realAudioActive && this._autoMusicBlend > 0.15);
    const waitingForAudio = Boolean(cfg.enabled && !cfg.paused && cfg.waitForAudio && !audioActive);
    const elapsedSec = Math.max(0, (Date.now() - this._canvasCarouselSlotStartedAtMs) / 1000);
    const remainingSec = cfg.paused || waitingForAudio
      ? cfg.intervalSec
      : Math.max(0, cfg.intervalSec - elapsedSec);
    return {
      enabled: cfg.enabled,
      paused: cfg.paused,
      eligibleCount: eligible.length,
      remainingSec: Math.ceil(remainingSec),
      activeSceneId: this._config.activeSceneId,
      waitingForAudio,
      countdownSec: this._carouselCountdownSec,
    };
  }

  cancelCanvasCarouselCountdown() {
    if (this._carouselCountdownTimerId) {
      clearInterval(this._carouselCountdownTimerId);
      this._carouselCountdownTimerId = null;
    }
    if (this._carouselCountdownSec !== 0) {
      this._carouselCountdownSec = 0;
      this._emit();
    }
  }

  triggerCanvasCarouselSyncStart(seconds = 3) {
    this.cancelCanvasCarouselCountdown();
    const total = clamp(Math.round(Number(seconds) || 3), 1, 10);
    this._carouselCountdownSec = total;
    this._emit();
    this._carouselCountdownTimerId = setInterval(() => {
      if (this._carouselCountdownSec <= 1) {
        if (this._carouselCountdownTimerId) {
          clearInterval(this._carouselCountdownTimerId);
          this._carouselCountdownTimerId = null;
        }
        this._carouselCountdownSec = 0;
        this._startedAt = Date.now();
        this._canvasCarouselSlotStartedAtMs = Date.now();
        const cfg = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
        const eligible = resolveCanvasCarouselEligibleScenes(this._config.scenes, cfg);
        if (eligible.length >= 2) {
          this.updateCanvasCarousel({ enabled: true, paused: false });
        } else {
          this._emit();
        }
        return;
      }
      this._carouselCountdownSec -= 1;
      this._emit();
    }, 1000);
  }

  deleteScene(sceneId) {
    const scenes = Array.isArray(this._config.scenes) ? [...this._config.scenes] : [];
    if (scenes.length <= 1) return false;
    const nextScenes = scenes.filter((s) => s.id !== sceneId);
    if (nextScenes.length === scenes.length) return false;
    const curCarousel = normalizeCanvasCarouselConfig(this._config.canvasCarousel);
    const nextCarouselIds = curCarousel.sceneIds.filter((id) => id !== sceneId);
    const nextCanvasCarousel =
      nextCarouselIds.length !== curCarousel.sceneIds.length
        ? { ...curCarousel, sceneIds: nextCarouselIds }
        : curCarousel;
    if (this._config.activeSceneId === sceneId) {
      const fallback = nextScenes[0];
      const layers = cloneLayers(fallback.effectLayers);
      const firstLayer = layers[0];
      this._commitConfig({
        ...this._config,
        scenes: nextScenes,
        canvasCarousel: nextCanvasCarousel,
        activeSceneId: fallback.id,
        activeLayerId: firstLayer.id,
        viewport: normalizeCanvasViewport(fallback.viewport),
        devicePrefs: applySceneDeviceRects(this._config.devicePrefs, fallback.deviceRects || {}),
        backdropImageUrl: typeof fallback.backdropImageUrl === 'string' ? fallback.backdropImageUrl : '',
        backdropOpacity: Number.isFinite(Number(fallback.backdropOpacity)) ? Number(fallback.backdropOpacity) : 72,
        backdropZIndex: Number.isFinite(Number(fallback.backdropZIndex)) ? Number(fallback.backdropZIndex) : 0,
        effectLayers: layers,
        sceneLighting: JSON.parse(JSON.stringify(fallback.sceneLighting || createDefaultSceneLighting())),
        effectId: firstLayer.effectId,
        colorMode: firstLayer.colorMode,
        colors: [...firstLayer.colors],
        brightness: firstLayer.brightness,
        speed: firstLayer.speed,
        direction: firstLayer.direction,
        musicStyle: firstLayer.musicStyle,
        musicSensitivity: firstLayer.musicSensitivity,
        screenZone: firstLayer.screenZone,
        screenCrop: normalizeScreenCrop(firstLayer.screenCrop),
        followSystemTime: firstLayer.followSystemTime,
        previewHour: firstLayer.previewHour,
      });
      this.hydrateActiveMediaAssets().catch(() => {});
    } else {
      this._config = { ...this._config, scenes: nextScenes, canvasCarousel: nextCanvasCarousel };
      savePersistedConfig(this._config);
      this._emit();
    }
    this._reconcileCanvasCarouselTimer();
    this.pruneUnusedMediaAssets().catch(() => {});
    return true;
  }

  applyScene(sceneId, options = {}) {
    if (!options?.fromCarousel) {
      this._canvasCarouselSlotStartedAtMs = Date.now();
      this._canvasTransition = null;
    }
    this._syncActiveSceneSnapshot();
    const userScene = (this._config.scenes || []).find((s) => s.id === sceneId);
    if (userScene) {
      const layers = cloneLayers(userScene.effectLayers);
      const firstLayer = layers[0];
      this._config = {
        ...this._config,
        activeSceneId: userScene.id,
        activeLayerId: firstLayer.id,
        projectionMode: userScene.projectionMode || 'canvas',
        viewport: normalizeCanvasViewport(userScene.viewport),
        devicePrefs: applySceneDeviceRects(this._config.devicePrefs, userScene.deviceRects || {}),
        backdropImageUrl: typeof userScene.backdropImageUrl === 'string' ? userScene.backdropImageUrl : '',
        backdropOpacity: Number.isFinite(Number(userScene.backdropOpacity)) ? Number(userScene.backdropOpacity) : 72,
        backdropZIndex: Number.isFinite(Number(userScene.backdropZIndex)) ? Number(userScene.backdropZIndex) : 0,
        layerShow: { ...DEFAULT_LAYER_SHOW, enabled: false },
        effectLayers: layers,
        sceneLighting: JSON.parse(JSON.stringify(userScene.sceneLighting || createDefaultSceneLighting())),
        effectId: firstLayer.effectId,
        colorMode: firstLayer.colorMode,
        colors: [...firstLayer.colors],
        brightness: firstLayer.brightness,
        speed: firstLayer.speed,
        direction: firstLayer.direction,
        musicStyle: firstLayer.musicStyle,
        musicSensitivity: firstLayer.musicSensitivity,
        screenZone: firstLayer.screenZone,
        screenCrop: normalizeScreenCrop(firstLayer.screenCrop),
        followSystemTime: firstLayer.followSystemTime,
        previewHour: firstLayer.previewHour,
      };
      savePersistedConfig(this._config);
      this._emit();
      this.hydrateActiveMediaAssets().catch(() => {});
      this._reconcileAutoAudioCapture();
      return;
    }

    const preset = RGB_SYNC_SCENES.find((s) => s.id === sceneId);
    if (!preset) return;
    const layers = cloneLayers(preset.effectLayers);
    const firstLayer = layers[0];
    this._commitConfig({
      ...this._config,
      activeSceneId: preset.id,
      activeLayerId: firstLayer.id,
      projectionMode: preset.projectionMode || 'canvas',
      effectLayers: layers,
      effectId: firstLayer.effectId,
      colorMode: firstLayer.colorMode,
      colors: [...firstLayer.colors],
      brightness: firstLayer.brightness,
      speed: firstLayer.speed,
      direction: firstLayer.direction,
      musicStyle: firstLayer.musicStyle,
      screenZone: firstLayer.screenZone,
        screenCrop: normalizeScreenCrop(firstLayer.screenCrop),
      followSystemTime: firstLayer.followSystemTime,
      previewHour: firstLayer.previewHour,
    });
  }

  // --- 场景联动灯光（按键 / 通知 / 久坐提醒） ---
  updateSceneLighting(patch = {}) {
    const prev = this._config.sceneLighting || createDefaultSceneLighting();
    const next = {
      ...prev,
      ...patch,
      keyTrigger: patch.keyTrigger
        ? { ...prev.keyTrigger, ...patch.keyTrigger }
        : prev.keyTrigger,
      notifications: patch.notifications
        ? {
            ...prev.notifications,
            ...patch.notifications,
            apps: Array.isArray(patch.notifications.apps)
              ? patch.notifications.apps
              : prev.notifications.apps,
          }
        : prev.notifications,
      sedentary: patch.sedentary
        ? { ...prev.sedentary, ...patch.sedentary }
        : prev.sedentary,
      lowBattery: patch.lowBattery
        ? { ...prev.lowBattery, ...patch.lowBattery }
        : prev.lowBattery,
      idlePower: patch.idlePower
        ? normalizeIdlePowerConfig({ ...(prev.idlePower || {}), ...patch.idlePower })
        : normalizeIdlePowerConfig(prev.idlePower),
    };
    this._idleSleepBlackoutSent.clear();
    this._commitConfig({
      ...this._config,
      sceneLighting: next,
      keypressRipple: Boolean(next.enabled && next.keyTrigger.enabled),
    });
  }

  toggleSoloLayer(layerId) {
    const nextSolo = this._config.soloLayerId === layerId ? null : (layerId || null);
    this._commitConfig({ ...this._config, soloLayerId: nextSolo });
    return nextSolo;
  }

  updateLayerShow(patch = {}) {
    const nextShow = normalizeLayerShowConfig({
      ...(this._config.layerShow || DEFAULT_LAYER_SHOW),
      ...patch,
    });
    this._commitConfig({ ...this._config, layerShow: nextShow });
    return nextShow;
  }

  advanceLayerShow(delta = 1) {
    const cur = normalizeLayerShowConfig(this._config.layerShow);
    const nextShow = normalizeLayerShowConfig({
      ...cur,
      manualOffset: cur.manualOffset + Math.trunc(Number(delta) || 0),
    });
    this._commitConfig({ ...this._config, layerShow: nextShow });
    return nextShow;
  }

  exportActiveSceneShareCode() {
    const scenes = Array.isArray(this._config.scenes) ? this._config.scenes : [];
    const activeScene = scenes.find((s) => s.id === this._config.activeSceneId);
    return encodeOfflineShareCode({
      name: activeScene?.name || '画布方案',
      layerShow: this._config.layerShow,
      layers: this._config.effectLayers,
    });
  }

  importOfflineShareCode(codeStr, { createNewScene = true } = {}) {
    const decoded = decodeOfflineShareCode(codeStr);
    if (!decoded.ok) return { ok: false, error: decoded.error };
    const { name, layers, layerShow } = decoded.data;
    const cloned = cloneLayers(layers);
    const first = cloned[0];
    let sceneId = this._config.activeSceneId;
    let sceneName = name;
    if (createNewScene) {
      const created = this.createScene(name);
      if (created) {
        sceneId = created.id;
        sceneName = created.name;
      }
    }
    this._commitConfig({
      ...this._config,
      activeSceneId: sceneId,
      activeLayerId: first.id,
      effectLayers: cloned,
      layerShow: { ...DEFAULT_LAYER_SHOW, enabled: false },
      soloLayerId: null,
      effectId: first.effectId,
      colorMode: first.colorMode,
      colors: [...first.colors],
      brightness: first.brightness,
      speed: first.speed,
      direction: first.direction,
    });
    return {
      ok: true,
      sceneId,
      sceneName,
      layerCount: cloned.length,
      layerShowEnabled: Boolean(layerShow.enabled),
    };
  }

  toggleFavoriteEffect(effectId) {
    if (!effectId) return [];
    const cur = Array.isArray(this._config.favoriteEffects) ? [...this._config.favoriteEffects] : [];
    const idx = cur.indexOf(effectId);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(effectId);
    this._commitConfig({ ...this._config, favoriteEffects: cur });
    return cur;
  }

  pickRandomEffect(layerId = null) {
    const targetId = layerId || this._config.activeLayerId;
    const targetLayer = (this._config.effectLayers || []).find((l) => l.id === targetId);
    const currentId = targetLayer?.effectId || this._config.effectId;
    const pool = RGB_SYNC_EFFECTS.filter((e) => e.id !== 'media' && e.id !== currentId);
    if (pool.length === 0) return null;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (targetId) {
      this.updateEffectLayer(targetId, { effectId: picked.id });
    }
    return picked;
  }

  stepEffect(layerId = null, delta = 1) {
    const targetId = layerId || this._config.activeLayerId;
    const targetLayer = (this._config.effectLayers || []).find((l) => l.id === targetId);
    const currentId = targetLayer?.effectId || this._config.effectId;
    const pool = RGB_SYNC_EFFECTS.filter((e) => e.id !== 'media');
    if (pool.length === 0) return null;
    const idx = Math.max(0, pool.findIndex((e) => e.id === currentId));
    const nextIdx = (idx + delta + pool.length) % pool.length;
    const picked = pool[nextIdx];
    if (targetId) {
      this.updateEffectLayer(targetId, { effectId: picked.id });
    }
    return picked;
  }

  reverseLayerColors(layerId = null) {
    const targetId = layerId || this._config.activeLayerId;
    const targetLayer = (this._config.effectLayers || []).find((l) => l.id === targetId);
    const colors = Array.isArray(targetLayer?.colors) ? [...targetLayer.colors] : [];
    if (colors.length < 2) return colors;
    colors.reverse();
    this.updateEffectLayer(targetId, { colors });
    return colors;
  }

  resetLayerColors(layerId = null) {
    const targetId = layerId || this._config.activeLayerId;
    const fallbackColors = ['#00E5FF', '#3B82F6', '#A855F7'];
    this.updateEffectLayer(targetId, { colors: fallbackColors });
    return fallbackColors;
  }

  setGameGuardState({ active = false, pauseScreenCapture = true, lowOverhead = false, matchedExe = '' } = {}) {
    const next = {
      active: Boolean(active),
      pauseScreenCapture: Boolean(active && pauseScreenCapture),
      lowOverhead: Boolean(lowOverhead),
      matchedExe: typeof matchedExe === 'string' ? matchedExe : '',
    };
    const prev = this._gameGuardState || { active: false, pauseScreenCapture: false, lowOverhead: false, matchedExe: '' };
    if (
      prev.active === next.active &&
      prev.pauseScreenCapture === next.pauseScreenCapture &&
      prev.lowOverhead === next.lowOverhead &&
      prev.matchedExe === next.matchedExe
    ) {
      return next;
    }
    this._gameGuardState = next;
    this._emit();
    return next;
  }

  triggerKeyEffect(x = null, y = null, styleOverride = null, keyCode = null) {
    const timeSec = this._getTimeSec();
    const kt = normalizeKeyTriggerConfig(this._config.sceneLighting?.keyTrigger);
    const fallbackRect = kt.originMode === 'keyPosition' && kt.scopeMode !== 'region'
      ? this._getPrimaryEnabledKeyboardRect()
      : null;
    const [rx, ry] = resolveKeyTriggerPoint(kt, x, y, Math.random, keyCode, fallbackRect);
    const mode = kt.colorMode;
    const colors = kt.colors;
    const hueSeed = (timeSec * 140 + Math.random() * 80) % 360;
    const rgb =
      mode === 'solid'
        ? hexToRgb(colors[0])
        : mode === 'multi'
          ? samplePaletteGradient(colors, 0)
          : hsvToRgb(hueSeed, 0.92, 1);

    this._ripples.push({
      x: rx,
      y: ry,
      bornAt: timeSec,
      style: styleOverride || kt.style || 'ripple',
      colorMode: mode,
      colors: [...colors],
      hueSeed,
      rgb,
      attackSec: kt.attackSec,
      releaseSec: kt.releaseSec,
      backgroundDim: kt.backgroundDim,
      speed: kt.speed,
      radius: kt.radius,
      scopeMode: kt.scopeMode,
      region: { ...kt.region },
      totalDuration: (kt.attackSec + kt.releaseSec) / Math.max(0.4, kt.speed * 0.7 + 0.3) + 0.1,
    });
    if (this._ripples.length > 10) {
      this._ripples.splice(0, this._ripples.length - 10);
    }
  }

  triggerRipple(x = 0.35, y = 0.55, colorHex = null) {
    if (colorHex) {
      const timeSec = this._getTimeSec();
      this._ripples.push({
        x: clamp(x, 0, 1),
        y: clamp(y, 0, 1),
        bornAt: timeSec,
        style: 'ripple',
        rgb: hexToRgb(colorHex),
      });
      if (this._ripples.length > 10) this._ripples.splice(0, this._ripples.length - 10);
      return;
    }
    this.triggerKeyEffect(x, y, 'ripple');
  }

  triggerNotificationFlash(appId = 'wechat') {
    const notifCfg = normalizeNotificationLightingConfig(this._config.sceneLighting?.notifications);
    const apps = notifCfg.apps || NOTIFICATION_APP_DEFAULTS;
    const target = apps.find((a) => a.id === appId) || apps[0] || { id: appId, label: appId, color: '#22C55E' };
    this._notificationPulse = {
      appId: target.id,
      label: target.label,
      bornAt: this._getTimeSec(),
      rgb: hexToRgb(target.color),
      flashCount: notifCfg.flashCount,
      flashSpeed: notifCfg.flashSpeed,
      flashDuration: notifCfg.flashDuration,
    };
    this._emit();
  }

  triggerSedentaryWave(colorHex = null) {
    const color = colorHex || this._config.sceneLighting?.sedentary?.color || '#F472B6';
    this._sedentaryPulse = {
      bornAt: this._getTimeSec(),
      rgb: hexToRgb(color),
    };
    this._emit();
  }

  triggerLowBatteryAlert({
    deviceName = '无线外设',
    percent = 15,
    severity = 'warn',
    colorHex = null,
    preview = false,
  } = {}) {
    const sl = this._config.sceneLighting || createDefaultSceneLighting();
    const lb = sl.lowBattery || createDefaultSceneLighting().lowBattery;
    if (!preview && (!sl.enabled || lb.enabled === false)) {
      return null;
    }
    const safeSeverity = severity === 'critical' ? 'critical' : 'warn';
    const fallbackColor = safeSeverity === 'critical'
      ? (lb.criticalColor || '#EF4444')
      : (lb.warnColor || '#F97316');
    const resolvedHex = colorHex || fallbackColor;
    this._lowBatteryPulse = {
      deviceName: String(deviceName || '无线外设'),
      percent: Math.max(0, Math.min(100, Math.round(Number(percent) || 15))),
      severity: safeSeverity,
      bornAt: this._getTimeSec(),
      rgb: hexToRgb(resolvedHex),
      preview: Boolean(preview),
    };
    this._emit();
    return this._lowBatteryPulse;
  }

  updateDevicePref(deviceId, patch = {}) {
    if (!deviceId) return;
    const prevPrefs = this._config.devicePrefs || {};
    const current = prevPrefs[deviceId] || {};
    const next = { ...current, ...patch };
    if (patch.gifOverlayOptions && typeof patch.gifOverlayOptions === 'object') {
      next.gifOverlayOptions = normalizeGifOverlayOptions({
        ...(current.gifOverlayOptions || {}),
        ...patch.gifOverlayOptions,
      });
    }

    // 单设备置顶层互斥不变量：GIF 置顶层与游戏联动置顶层不能同时开启
    if (patch.gifOverlayEnabled === true) {
      next.boundGameIds = [];
      next.boundSafeGame = null;
    } else if (
      (Array.isArray(patch.boundGameIds) && patch.boundGameIds.length > 0) ||
      Boolean(patch.boundSafeGame)
    ) {
      next.gifOverlayEnabled = false;
    }

    this.updateConfig({
      devicePrefs: {
        ...prevPrefs,
        [deviceId]: next,
      },
    });
  }

  /**
   * 绑定或解绑单设备的游戏联动置顶层（官方遥测 / 纯声光安全方案），自动与 GIF 置顶互斥
   */
  bindDeviceGameLinkage(deviceId, { gameId = null, enabled = true, safeGame = undefined } = {}) {
    if (!deviceId) return { ok: false, clearedGifOverlay: false, deviceId: null };
    const prevPrefs = this._config.devicePrefs || {};
    const current = prevPrefs[deviceId] || {};
    let nextBoundIds = Array.isArray(current.boundGameIds) ? [...current.boundGameIds] : [];
    let nextSafeGame = current.boundSafeGame || null;

    if (typeof gameId === 'string' && gameId.trim()) {
      const cleanId = gameId.trim();
      if (enabled) {
        if (!nextBoundIds.includes(cleanId)) nextBoundIds.push(cleanId);
      } else {
        nextBoundIds = nextBoundIds.filter((id) => id !== cleanId);
      }
    }

    if (safeGame !== undefined) {
      if (safeGame && typeof safeGame === 'object' && Array.isArray(safeGame.layers)) {
        const meta = getGameBadgeMeta(safeGame.id);
        nextSafeGame = {
          ...safeGame,
          color: safeGame.color || safeGame.primaryColor || meta.color,
          label: safeGame.label || meta.label,
          layers: safeGame.layers.map((l) => ({
            ...l,
            rect:
              l?.rect && Number.isFinite(Number(l.rect.x))
                ? { rotation: 0, ...l.rect }
                : { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
            visible: l?.visible !== false,
            direction: l?.direction || 'right',
            colors:
              Array.isArray(l?.colors) && l.colors.length > 0
                ? [...l.colors]
                : ['#00E5FF', '#A855F7'],
          })),
        };
      } else {
        nextSafeGame = null;
      }
    }

    const hasAnyBinding = nextBoundIds.length > 0 || Boolean(nextSafeGame);
    const clearedGifOverlay = Boolean(hasAnyBinding && current.gifOverlayEnabled);
    this.updateDevicePref(deviceId, {
      enabled: hasAnyBinding ? true : current.enabled !== false,
      boundGameIds: nextBoundIds,
      boundSafeGame: nextSafeGame,
      ...(hasAnyBinding ? { gifOverlayEnabled: false } : {}),
    });
    return { ok: true, clearedGifOverlay, deviceId };
  }

  unbindAllDeviceGames(deviceId) {
    if (!deviceId) return;
    this.updateDevicePref(deviceId, { boundGameIds: [], boundSafeGame: null });
  }

  resetLayout() {
    const prevPrefs = { ...(this._config.devicePrefs || {}) };
    for (const key of Object.keys(prevPrefs)) {
      if (prevPrefs[key] && prevPrefs[key].rect) {
        const next = { ...prevPrefs[key] };
        delete next.rect;
        prevPrefs[key] = next;
      }
    }
    const layers = Array.isArray(this._config.effectLayers) ? this._config.effectLayers : [];
    const nextLayers = layers.map((layer, i) => ({
      ...layer,
      rect: {
        x: 0.16 + (i % 3) * 0.04,
        y: 0.12 + (i % 3) * 0.04,
        w: Math.max(0.48, 0.68 - i * 0.08),
        h: Math.max(0.52, 0.76 - i * 0.08),
        rotation: 0,
      },
    }));
    this._commitConfig({
      ...this._config,
      viewport: { ...DEFAULT_CANVAS_VIEWPORT },
      devicePrefs: prevPrefs,
      effectLayers: nextLayers,
    });
  }

  _getTimeSec() {
    if (!this._startedAt) this._startedAt = Date.now();
    return (Date.now() - this._startedAt) / 1000;
  }

  _reconcileLeases() {
    const devices = this.getDevices();
    const wantedRealKeys = new Set(
      devices.filter((d) => !d.isSimulated && d.enabled).map((d) => d.deviceKey)
    );

    for (const [key, lease] of [...this._activeLeases.entries()]) {
      if (!wantedRealKeys.has(key)) {
        try {
          lease.release();
        } catch {
          // 忽略释放异常
        }
        this._activeLeases.delete(key);
        this._inFlight.delete(key);
      }
    }

    for (const key of wantedRealKeys) {
      if (this._activeLeases.has(key)) continue;
      if (!capabilityBus.has(key, RGB_SYNC_CAPABILITY_ID)) continue;
      try {
        const lease = capabilityBus.acquireLease(key, RGB_SYNC_CAPABILITY_ID, {
          owner: RGB_SYNC_LEASE_OWNER,
          onRevoke: () => {
            this._activeLeases.delete(key);
            this._inFlight.delete(key);
            this._emit();
          },
        });
        this._activeLeases.set(key, lease);
      } catch {
        // 设备未就绪时保持降级，不中断其余设备同步
      }
    }
  }

  _sampleLiveSources() {
    if (this._realAudioActive && this._audioAnalyser && this._audioBins) {
      try {
        const activeLayer = this.getActiveLayer();
        const opts = {
          bandCount: this._audioBands.length,
          sensitivity: Number(activeLayer?.musicSensitivity ?? this._config.musicSensitivity ?? 100),
          profile: activeLayer?.musicProfile || 'standard',
          smoothing: Number(activeLayer?.musicSmoothing ?? 45),
          sampleRate: this._audioCtx?.sampleRate || 48000,
          fftSize: this._audioAnalyser.fftSize || this._audioBins.length * 2,
        };
        this._audioAnalyser.getByteFrequencyData(this._audioBins);
        const res = computeLogSpectrumAndBeat(this._audioBins, this._audioBands, this._agcState, opts);
        this._audioBands = res.bands;
        this._audioBeatPulse = res.beatPulse;
        this._agcState = res.agcState;

        if (this._audioAnalyserLeft && this._audioBinsLeft) {
          this._audioAnalyserLeft.getByteFrequencyData(this._audioBinsLeft);
          const lRes = computeLogSpectrumAndBeat(this._audioBinsLeft, this._audioBandsLeft, this._agcState, opts);
          this._audioBandsLeft = lRes.bands;
        }
        if (this._audioAnalyserRight && this._audioBinsRight) {
          this._audioAnalyserRight.getByteFrequencyData(this._audioBinsRight);
          const rRes = computeLogSpectrumAndBeat(this._audioBinsRight, this._audioBandsRight, this._agcState, opts);
          this._audioBandsRight = rRes.bands;
        }

        // 平滑计算「放音乐自动切入」混合权重
        let energySum = 0;
        for (let i = 0; i < this._audioBands.length; i += 1) energySum += this._audioBands[i];
        const avgEnergy = energySum / Math.max(1, this._audioBands.length);
        const targetBlend = avgEnergy > 0.08 ? 0.92 : 0;
        this._autoMusicBlend =
          targetBlend > this._autoMusicBlend
            ? this._autoMusicBlend * 0.8 + targetBlend * 0.2
            : this._autoMusicBlend * 0.92;
        this._pushAudioDelaySample();
      } catch {
        // 忽略音频采样异常
      }
    }

    if (
      !(this._gameGuardState?.active && this._gameGuardState?.pauseScreenCapture) &&
      this._realScreenActive &&
      this._screenVideo &&
      this._screenCtx &&
      this._screenVideo.readyState >= 2
    ) {
      try {
        const w = this._screenCanvas.width;
        const h = this._screenCanvas.height;
        this._screenCtx.drawImage(this._screenVideo, 0, 0, w, h);
        this._screenFrame = this._screenCtx.getImageData(0, 0, w, h);
      } catch {
        // 忽略画面捕获异常
      }
    }
  }

  _tick() {
    if (!this._running) return;
    this._tickCount += 1;
    const timeSec = this._getTimeSec();

    if (this._ripples.length > 0) {
      this._ripples = this._ripples.filter((rp) => timeSec - rp.bornAt <= (Number(rp.totalDuration) || 1.7));
    }
    if (this._notificationPulse && timeSec - this._notificationPulse.bornAt > 2.7) {
      this._notificationPulse = null;
    }
    if (this._sedentaryPulse && timeSec - this._sedentaryPulse.bornAt > 4.1) {
      this._sedentaryPulse = null;
    }
    if (this._lowBatteryPulse && timeSec - this._lowBatteryPulse.bornAt > 4.5) {
      this._lowBatteryPulse = null;
    }

    this._sampleLiveSources();

    const runtimeCtx = this.getRuntimeContext();
    const devices = this.getDevices();

    for (const dev of devices) {
      if (!dev.enabled) continue;
      const frame = sampleDeviceMatrixFrame(dev, timeSec, this._config, runtimeCtx);
      this._latestDeviceFrames.set(dev.id, frame);

      if (!dev.isSimulated) {
        const lease = this._activeLeases.get(dev.deviceKey);
        if (!lease || !lease.isActive() || this._inFlight.has(dev.deviceKey)) continue;
        const provider = lease.provider;
        if (typeof provider?.writeLiveRgbFrame !== 'function') continue;

        const nowMs = Date.now();
        const lastPushMs = this._lastDevicePushAt.get(dev.deviceKey) || 0;
        const idleBehavior = resolveDeviceIdleBehavior(
          dev,
          runtimeCtx.idleState,
          this._config.sceneLighting?.idlePower
        );
        if (idleBehavior.mode === 'sleep-off') {
          if (this._idleSleepBlackoutSent.has(dev.deviceKey)) continue;
          this._idleSleepBlackoutSent.add(dev.deviceKey);
        } else {
          this._idleSleepBlackoutSent.delete(dev.deviceKey);
        }
        let effectiveFps = resolveEffectiveDevicePushFps(dev.maxFps, this._gameGuardState);
        if (idleBehavior.maxFpsCap) {
          effectiveFps = Math.min(effectiveFps, idleBehavior.maxFpsCap);
        }
        if (idleBehavior.mode !== 'sleep-off' && !shouldDispatchDeviceFrame(nowMs, lastPushMs, effectiveFps)) continue;
        this._lastDevicePushAt.set(dev.deviceKey, nowMs);

        const cal = dev.colorCalibration || this._config.colorCalibration || createDefaultColorCalibration();
        const outboundFrame = applyColorCalibration(frame, cal, this._calibrationTestColor);

        this._inFlight.add(dev.deviceKey);
        Promise.resolve()
          .then(() => provider.writeLiveRgbFrame(outboundFrame))
          .catch(() => {
            // 单帧失败不中断整个同步循环
          })
          .finally(() => {
            this._inFlight.delete(dev.deviceKey);
          });
      }
    }
  }

  _restartTimerIfNeeded() {
    if (!this._running) return;
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
    const fps = clamp(Number(this._config.fpsCap) || 24, 10, 30);
    this._timerId = setInterval(() => this._tick(), Math.round(1000 / fps));
  }

  _restartSedentaryTimer() {
    if (this._sedentaryTimerId) {
      clearInterval(this._sedentaryTimerId);
      this._sedentaryTimerId = null;
    }
    const sl = this._config.sceneLighting;
    if (this._running && sl?.enabled && sl?.sedentary?.enabled) {
      const minutes = Math.max(15, Number(sl.sedentary.intervalMin) || 60);
      this._sedentaryTimerId = setInterval(() => {
        this.triggerSedentaryWave();
      }, minutes * 60 * 1000);
    }
  }

  start() {
    if (this._running) return this.getSnapshot();
    this._running = true;
    this._startedAt = Date.now();
    this.hydrateActiveMediaAssets().catch(() => {});
    this._reconcileLeases();
    this._restartTimerIfNeeded();
    this._restartSedentaryTimer();

    if (typeof window !== 'undefined' && !this._keydownHandler) {
      this._keydownHandler = (event) => {
        this._lastLocalInputAtMs = Date.now();
        const target = event?.target;
        const tag = target && typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
          return;
        }
        const sl = this._config.sceneLighting;
        const active = sl?.enabled && sl?.keyTrigger?.enabled;
        if (!this._running || !active) return;
        const code = String(event?.code || '');
        if (sl.keyTrigger.originMode === 'keyPosition') {
          const isModifierKey = ['Control', 'Alt', 'Shift', 'Meta'].includes(String(event?.key || ''));
          if ((isModifierKey || code === 'Space') && event?.repeat) return;
          if (!isModifierKey && (event?.ctrlKey || event?.altKey || event?.metaKey)) return;
          this.triggerKeyEffect(null, null, null, code || null);
          return;
        }
        if (shouldIgnoreKeydownForRgbRipple(event)) return;
        this.triggerKeyEffect(null, null, null, code || null);
      };
      window.addEventListener('keydown', this._keydownHandler, { passive: true });
    }

    if (!this._idlePollTimerId) {
      this._idlePollTimerId = setInterval(async () => {
        const prevActive = this.getIdlePowerRuntimeState().active;
        try {
          if (typeof window !== 'undefined' && typeof window.electronAPI?.getSystemIdleTime === 'function') {
            this._idleSeconds = Math.max(0, Number(await window.electronAPI.getSystemIdleTime()) || 0);
          } else {
            this._idleSeconds = Math.max(0, Math.floor((Date.now() - this._lastLocalInputAtMs) / 1000));
          }
        } catch {
          this._idleSeconds = Math.max(0, Math.floor((Date.now() - this._lastLocalInputAtMs) / 1000));
        }
        if (prevActive !== this.getIdlePowerRuntimeState().active) {
          this._idleSleepBlackoutSent.clear();
          this._emit();
        }
      }, 2000);
    }

    this._tick();
    this._reconcileAutoAudioCapture();
    this._syncNativeHeadlessLightingConfig();
    this._emit();
    return this.getSnapshot();
  }

  stop() {
    if (!this._running) return this.getSnapshot();
    this._running = false;
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
    if (this._sedentaryTimerId) {
      clearInterval(this._sedentaryTimerId);
      this._sedentaryTimerId = null;
    }
    if (this._idlePollTimerId) {
      clearInterval(this._idlePollTimerId);
      this._idlePollTimerId = null;
    }
    this.cancelCanvasCarouselCountdown();
    this._idleSleepBlackoutSent.clear();
    this._lastNativeLightingSig = '';
    if (
      typeof window !== 'undefined' &&
      typeof window.electronAPI?.nativeDaemonLightingStop === 'function'
    ) {
      window.electronAPI.nativeDaemonLightingStop().catch(() => {});
    }
    if (typeof window !== 'undefined' && this._keydownHandler) {
      window.removeEventListener('keydown', this._keydownHandler);
      this._keydownHandler = null;
    }
    this._ripples = [];
    this._notificationPulse = null;
    this._sedentaryPulse = null;

    for (const [key, lease] of [...this._activeLeases.entries()]) {
      try {
        lease.release();
      } catch {
        // 忽略释放异常
      }
      this._activeLeases.delete(key);
      this._inFlight.delete(key);
    }
    this._lastDevicePushAt.clear();
    this._reconcileAutoAudioCapture();

    this._emit();
    return this.getSnapshot();
  }

  setWorkspaceOpen(open) {
    const next = Boolean(open);
    if (this._workspaceOpen === next) return;
    this._workspaceOpen = next;
    this._reconcileAutoAudioCapture();
  }

  setAudioCapturePreference({ auto, mode, deviceId, deviceLabel, targetPid, targetApp } = {}) {
    const patch = {};
    if (typeof auto === 'boolean') patch.audioCaptureAuto = auto;
    if (mode === 'system' || mode === 'mic' || mode === 'app') patch.audioCaptureMode = mode;
    if (typeof deviceId === 'string' && deviceId.trim()) patch.audioCaptureDeviceId = deviceId.trim();
    if (typeof deviceLabel === 'string' && deviceLabel.trim()) patch.audioCaptureDeviceLabel = deviceLabel.trim();
    if (targetPid !== undefined) patch.audioCaptureTargetPid = Math.max(0, Math.trunc(Number(targetPid) || 0));
    if (typeof targetApp === 'string') patch.audioCaptureTargetApp = targetApp.trim();
    this._audioAutoFailedSig = '';
    this._audioCaptureError = '';
    if (Object.keys(patch).length > 0) {
      this._config = { ...this._config, ...patch };
      this._audioDeviceId = this._config.audioCaptureDeviceId || 'default';
      this._audioDeviceLabel = this._config.audioCaptureDeviceLabel || '默认（跟随系统）';
      this._audioTargetPid = Number(this._config.audioCaptureTargetPid) || 0;
      this._audioTargetApp = this._config.audioCaptureTargetApp || '';
      this._schedulePersist(true);
    }
    this._reconcileAutoAudioCapture();
    this._emit();
  }

  ingestNativeAudioSpectrum(packet = {}) {
    if (!packet || !Array.isArray(packet.bands)) return false;
    const len = 16;
    if (!this._audioBands || this._audioBands.length !== len) {
      this._audioBands = new Float32Array(len);
    }
    if (!this._audioBandsLeft || this._audioBandsLeft.length !== len) {
      this._audioBandsLeft = new Float32Array(len);
    }
    if (!this._audioBandsRight || this._audioBandsRight.length !== len) {
      this._audioBandsRight = new Float32Array(len);
    }
    for (let i = 0; i < len; i += 1) {
      const b = Number(packet.bands[i]);
      const l = Array.isArray(packet.left) ? Number(packet.left[i]) : b;
      const r = Array.isArray(packet.right) ? Number(packet.right[i]) : b;
      this._audioBands[i] = Number.isFinite(b) ? Math.max(0, Math.min(1, b)) : 0;
      this._audioBandsLeft[i] = Number.isFinite(l) ? Math.max(0, Math.min(1, l)) : this._audioBands[i];
      this._audioBandsRight[i] = Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : this._audioBands[i];
    }
    const beat = Number(packet.beat);
    this._audioBeatPulse = Number.isFinite(beat) ? Math.max(0, Math.min(1, beat)) : 0;
    const energy = Number(packet.energy);
    const activeEnergy = Number.isFinite(energy) ? energy : 0;
    if (activeEnergy > 0.045) {
      this._autoMusicBlend = Math.min(1, (this._autoMusicBlend || 0) + 0.16);
    } else {
      this._autoMusicBlend = Math.max(0, (this._autoMusicBlend || 0) - 0.06);
    }
    this._pushAudioDelaySample();
    return true;
  }

  retryAutoAudioCapture() {
    this._audioAutoFailedSig = '';
    this._audioCaptureError = '';
    return this._reconcileAutoAudioCapture({ force: true });
  }

  _reconcileAutoAudioCapture({ force = false } = {}) {
    const needed = shouldAutoCaptureAudio(this._config, {
      running: this._running,
      workspaceOpen: this._workspaceOpen,
    });
    if (!needed) {
      if (this._realAudioActive) {
        this.stopRealAudioCapture();
      }
      return Promise.resolve(false);
    }

    const mode = ['system', 'mic', 'app'].includes(this._config.audioCaptureMode)
      ? this._config.audioCaptureMode
      : 'system';
    const deviceId = this._config.audioCaptureDeviceId || 'default';
    const targetPid = Number(this._config.audioCaptureTargetPid) || 0;
    const targetApp = this._config.audioCaptureTargetApp || '';
    const deviceLabel =
      this._config.audioCaptureDeviceLabel ||
      (mode === 'app'
        ? targetApp || `PID ${targetPid}`
        : mode === 'system'
          ? '默认（跟随系统）'
          : '默认麦克风');

    if (
      this._realAudioActive &&
      this._audioSourceMode === mode &&
      this._audioDeviceId === deviceId &&
      this._audioTargetPid === targetPid
    ) {
      return Promise.resolve(true);
    }

    if (!force && (typeof window === 'undefined' || !window.electronAPI)) {
      return Promise.resolve(false);
    }

    const sig = `${mode}:${deviceId}:${targetPid}`;
    if (!force && this._audioAutoFailedSig === sig) {
      return Promise.resolve(false);
    }

    return this.startRealAudioCapture({ mode, deviceId, deviceLabel, targetPid, targetApp })
      .then(() => true)
      .catch((err) => {
        this._audioAutoFailedSig = sig;
        this._audioCaptureError = err?.message || '音频采集未就绪，点击重试';
        this._emit();
        return false;
      });
  }

  toggle() {
    return this._running ? this.stop() : this.start();
  }

  async startRealAudioCapture(modeOrOptions = 'system') {
    const isObj = modeOrOptions && typeof modeOrOptions === 'object';
    const rawMode = isObj ? modeOrOptions.mode : modeOrOptions;
    const requestedMode = rawMode === 'mic' ? 'mic' : rawMode === 'app' ? 'app' : 'system';
    const requestedDeviceId =
      isObj && typeof modeOrOptions.deviceId === 'string' && modeOrOptions.deviceId.trim()
        ? modeOrOptions.deviceId.trim()
        : this._config.audioCaptureDeviceId || 'default';
    const requestedPid =
      isObj && modeOrOptions.targetPid !== undefined
        ? Math.max(0, Math.trunc(Number(modeOrOptions.targetPid) || 0))
        : Number(this._config.audioCaptureTargetPid) || 0;
    const requestedApp =
      isObj && typeof modeOrOptions.targetApp === 'string'
        ? modeOrOptions.targetApp.trim()
        : this._config.audioCaptureTargetApp || '';
    const requestedLabel =
      isObj && typeof modeOrOptions.deviceLabel === 'string' && modeOrOptions.deviceLabel.trim()
        ? modeOrOptions.deviceLabel.trim()
        : requestedMode === 'app'
          ? requestedApp || `PID ${requestedPid}`
          : requestedMode === 'system'
            ? '默认（跟随系统）'
            : '默认麦克风';

    if (this._audioStartingPromise) {
      return this._audioStartingPromise;
    }

    this._audioStartingPromise = (async () => {
      this.stopRealAudioCapture();

      // 优先走统一轻量化 Rust 原生 WASAPI 引擎（支持任意输出设备与按软件 PID 单独内录，零 WebRTC 开销）
      const api = typeof window !== 'undefined' ? window.electronAPI : null;
      if (
        typeof api?.nativeDaemonAudioStart === 'function' &&
        typeof api?.onNativeDaemonAudioSpectrum === 'function'
      ) {
        const nativeMode =
          requestedMode === 'app'
            ? 'process_loopback'
            : requestedMode === 'mic'
              ? 'capture'
              : 'render_loopback';
        const unsub = api.onNativeDaemonAudioSpectrum((pkt) => {
          this.ingestNativeAudioSpectrum(pkt);
        });
        try {
          const res = await api.nativeDaemonAudioStart({
            mode: nativeMode,
            deviceId: requestedMode === 'app' ? 'default' : requestedDeviceId,
            pid: requestedMode === 'app' ? requestedPid : 0,
            fps: 30,
          });
          if (res?.ok) {
            this._nativeAudioUnsub = unsub;
            this._audioBands = new Float32Array(16);
            this._audioBandsLeft = new Float32Array(16);
            this._audioBandsRight = new Float32Array(16);
            this._audioBeatPulse = 0;
            this._autoMusicBlend = 0;
            this._audioSourceMode = requestedMode;
            this._audioEngineBackend = 'native-wasapi';
            this._audioDeviceId = requestedDeviceId;
            this._audioDeviceLabel = requestedLabel;
            this._audioTargetPid = requestedPid;
            this._audioTargetApp = requestedApp;
            this._audioCaptureError = '';
            this._audioAutoFailedSig = '';
            this._realAudioActive = true;
            this._emit();
            return;
          }
          unsub?.();
          if (requestedMode === 'app') {
            throw new Error(res?.error || '按软件 PID 内录启动失败（请确认该软件仍在运行且处于 Win10 2004+ / Win11）');
          }
        } catch (nativeErr) {
          unsub?.();
          if (requestedMode === 'app') {
            throw nativeErr;
          }
          // system / mic seamlessly fall back to Chromium WebRTC below
        }
      } else if (requestedMode === 'app') {
        throw new Error('按软件单独内录需要桌面端 Rust 原生守护进程支持');
      }

      if (typeof navigator === 'undefined') {
        throw new Error('当前环境不支持浏览器音频采集接口');
      }

      let stream = null;
      let activeMode = requestedMode;
      let activeDeviceId = requestedDeviceId;
      let activeLabel = requestedLabel;

      if (requestedMode === 'system') {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          throw new Error('当前环境不支持系统音频内录 (WASAPI Loopback)');
        }
        stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true });
        for (const vTrack of stream.getVideoTracks()) {
          vTrack.stop();
        }
        if (stream.getAudioTracks().length === 0) {
          stream.getTracks().forEach((tr) => tr.stop());
          throw new Error('未获取到系统播放音频轨，请确认系统音频输出正常或改用麦克风模式');
        }
        activeDeviceId = 'default';
        activeLabel = '默认（跟随系统）';
      } else {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('当前环境不支持麦克风采集接口');
        }
        const buildMicConstraint = (devId) => ({
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          ...(devId && devId !== 'default' ? { deviceId: { exact: devId } } : {}),
        });
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: buildMicConstraint(requestedDeviceId),
            video: false,
          });
        } catch (err) {
          const isMissingDevice =
            requestedDeviceId !== 'default' &&
            (err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError');
          if (!isMissingDevice) throw err;
          // 已保存的麦克风已拔出：自动回退至默认麦克风
          stream = await navigator.mediaDevices.getUserMedia({
            audio: buildMicConstraint('default'),
            video: false,
          });
          activeDeviceId = 'default';
          activeLabel = '默认麦克风（原设备已断开）';
        }
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      let analyserLeft = null;
      let analyserRight = null;
      try {
        if (typeof ctx.createChannelSplitter === 'function') {
          const splitter = ctx.createChannelSplitter(2);
          analyserLeft = ctx.createAnalyser();
          analyserRight = ctx.createAnalyser();
          analyserLeft.fftSize = 512;
          analyserRight.fftSize = 512;
          analyserLeft.smoothingTimeConstant = 0.65;
          analyserRight.smoothingTimeConstant = 0.65;
          source.connect(splitter);
          splitter.connect(analyserLeft, 0);
          splitter.connect(analyserRight, 1);
        }
      } catch {
        analyserLeft = null;
        analyserRight = null;
      }

      const [audioTrack] = stream.getAudioTracks();
      if (audioTrack) {
        audioTrack.addEventListener('ended', () => {
          if (this._audioStream === stream) {
            this.stopRealAudioCapture();
          }
        });
      }

      this._audioStream = stream;
      this._audioCtx = ctx;
      this._audioAnalyser = analyser;
      this._audioAnalyserLeft = analyserLeft;
      this._audioAnalyserRight = analyserRight;
      this._audioBins = new Uint8Array(analyser.frequencyBinCount);
      this._audioBinsLeft = analyserLeft ? new Uint8Array(analyserLeft.frequencyBinCount) : null;
      this._audioBinsRight = analyserRight ? new Uint8Array(analyserRight.frequencyBinCount) : null;
      this._audioBands = new Float32Array(16);
      this._audioBandsLeft = new Float32Array(16);
      this._audioBandsRight = new Float32Array(16);
      this._autoMusicBlend = 0;
      this._audioBeatPulse = 0;
      this._agcState = { peak: 0.28, bassAvg: 0.14 };
      this._audioSourceMode = activeMode;
      this._audioEngineBackend = 'webrtc';
      this._audioDeviceId = activeDeviceId;
      this._audioDeviceLabel = activeLabel;
      this._audioCaptureError = '';
      this._audioAutoFailedSig = '';
      this._realAudioActive = true;
      this._emit();
    })();

    try {
      return await this._audioStartingPromise;
    } finally {
      this._audioStartingPromise = null;
    }
  }

  stopRealAudioCapture() {
    if (this._nativeAudioUnsub) {
      try {
        this._nativeAudioUnsub();
      } catch {
        // ignore
      }
      this._nativeAudioUnsub = null;
    }
    try {
      if (typeof window !== 'undefined' && typeof window.electronAPI?.nativeDaemonAudioStop === 'function') {
        window.electronAPI.nativeDaemonAudioStop().catch(() => {});
      }
    } catch {
      // ignore
    }
    if (this._audioStream) {
      this._audioStream.getTracks().forEach((tr) => tr.stop());
      this._audioStream = null;
    }
    if (this._audioCtx) {
      this._audioCtx.close().catch(() => {});
      this._audioCtx = null;
    }
    this._audioAnalyser = null;
    this._audioAnalyserLeft = null;
    this._audioAnalyserRight = null;
    this._audioBins = null;
    this._audioBinsLeft = null;
    this._audioBinsRight = null;
    this._audioBeatPulse = 0;
    this._autoMusicBlend = 0;
    this._audioSourceMode = 'none';
    this._audioEngineBackend = 'none';
    this._realAudioActive = false;
    this._emit();
  }

  setScreenDisplayIndex(index) {
    const parsed = Number(index);
    this._screenDisplayIndex = Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
  }

  ingestNativeScreenFrame(packet = {}) {
    if (this._gameGuardState?.active && this._gameGuardState?.pauseScreenCapture) {
      return false;
    }
    const frame = decodeBase64RgbToRgbaFrame(packet?.rgbBase64, packet?.width, packet?.height);
    if (!frame) return false;
    this._screenFrame = frame;
    this._screenEngineBackend = packet.backend === 'dxgi' ? 'native-dxgi' : 'native-gdi';
    return true;
  }

  getScreenVideoElement() {
    return this._realScreenActive ? this._screenVideo : null;
  }

  getScreenFrame() {
    return this._realScreenActive ? this._screenFrame : null;
  }

  async startRealScreenCapture(opts = {}) {
    if (Number.isFinite(Number(opts?.displayIndex))) {
      this._screenDisplayIndex = Math.max(0, Math.trunc(Number(opts.displayIndex)));
    }
    this.stopRealScreenCapture();

    // 优先尝试 Rust 原生守护进程 DXGI / GDI 屏光采样（低占用、零录屏边框）
    if (
      typeof window !== 'undefined' &&
      typeof window.electronAPI?.nativeDaemonScreenStart === 'function'
    ) {
      try {
        if (typeof window.electronAPI.onNativeDaemonScreenFrame === 'function') {
          this._nativeScreenUnsub = window.electronAPI.onNativeDaemonScreenFrame((pkt) => {
            this.ingestNativeScreenFrame(pkt);
          });
        }
        const res = await window.electronAPI.nativeDaemonScreenStart({
          displayIndex: this._screenDisplayIndex,
          fps: 20,
          width: 32,
          height: 18,
        });
        if (res?.ok) {
          this._screenEngineBackend = res.state?.backend === 'dxgi' ? 'native-dxgi' : 'native-gdi';
          this._realScreenActive = true;
          this._emit();
          return;
        }
      } catch {
        // 原生链路不可用时自动平滑回退至 WebRTC
      }
      if (this._nativeScreenUnsub) {
        try {
          this._nativeScreenUnsub();
        } catch {
          // ignore
        }
        this._nativeScreenUnsub = null;
      }
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      throw new Error('当前环境不支持实时屏幕画面采集接口');
    }
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { width: 320, height: 180, frameRate: 20 },
      audio: false,
    });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const [videoTrack] = stream.getVideoTracks();
    if (videoTrack) {
      videoTrack.addEventListener('ended', () => this.stopRealScreenCapture());
    }

    this._screenStream = stream;
    this._screenVideo = video;
    this._screenCanvas = canvas;
    this._screenCtx = ctx;
    this._screenEngineBackend = 'webrtc';
    this._realScreenActive = true;
    this._emit();
  }

  stopRealScreenCapture() {
    if (this._nativeScreenUnsub) {
      try {
        this._nativeScreenUnsub();
      } catch {
        // ignore
      }
      this._nativeScreenUnsub = null;
    }
    const wasNative =
      this._screenEngineBackend === 'native-dxgi' || this._screenEngineBackend === 'native-gdi';
    if (
      wasNative &&
      typeof window !== 'undefined' &&
      typeof window.electronAPI?.nativeDaemonScreenStop === 'function'
    ) {
      window.electronAPI.nativeDaemonScreenStop().catch(() => {});
    }
    if (this._screenStream) {
      this._screenStream.getTracks().forEach((tr) => tr.stop());
      this._screenStream = null;
    }
    if (this._screenVideo) {
      this._screenVideo.srcObject = null;
      this._screenVideo = null;
    }
    this._screenCanvas = null;
    this._screenCtx = null;
    this._screenFrame = null;
    this._screenEngineBackend = 'none';
    this._realScreenActive = false;
    this._emit();
  }
}

/**
 * 将 Rust 守护进程下发的 Base64 RGB 帧解码为 Canvas/采样通用 RGBA 帧对象
 */
export function decodeBase64RgbToRgbaFrame(rgbBase64, width, height) {
  const w = Math.max(0, Math.trunc(Number(width) || 0));
  const h = Math.max(0, Math.trunc(Number(height) || 0));
  if (typeof rgbBase64 !== 'string' || !rgbBase64 || w <= 0 || h <= 0) return null;
  const expectedRgb = w * h * 3;
  let bytes;
  try {
    if (typeof Buffer !== 'undefined') {
      bytes = Buffer.from(rgbBase64, 'base64');
    } else if (typeof atob === 'function') {
      const bin = atob(rgbBase64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    } else {
      return null;
    }
  } catch {
    return null;
  }
  if (!bytes || bytes.length < expectedRgb) return null;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    data[i * 4] = bytes[i * 3];
    data[i * 4 + 1] = bytes[i * 3 + 1];
    data[i * 4 + 2] = bytes[i * 3 + 2];
    data[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data };
}

/**
 * 设备等比缩放计算（锁定宽高比，围绕对角锚点平滑缩放）
 */
export function computeProportionalResizeRect(startRect, localPt, corner, metrics, stageW, stageH) {
  const safeStageW = Math.max(1, Number(stageW) || 1);
  const safeStageH = Math.max(1, Number(stageH) || 1);
  const hw0 = metrics.w / 2;
  const hh0 = metrics.h / 2;
  const aspect = Math.max(0.15, metrics.w / Math.max(1, metrics.h));

  const anchorX = corner.includes('l') ? hw0 : -hw0;
  const anchorY = corner.includes('t') ? hh0 : -hh0;

  const rawW = corner.includes('l') ? anchorX - localPt.lx : localPt.lx - anchorX;
  const rawH = corner.includes('t') ? anchorY - localPt.ly : localPt.ly - anchorY;

  // 以变化主导轴推导统一等比缩放因子
  const scaleByW = rawW / Math.max(1, metrics.w);
  const scaleByH = rawH / Math.max(1, metrics.h);
  const chosenScale =
    Math.abs(scaleByW - 1) >= Math.abs(scaleByH - 1) ? scaleByW : scaleByH;

  const minWPx = Math.max(0.065 * safeStageW, 0.055 * safeStageH * aspect);
  const maxWPx = Math.min(3.5 * safeStageW, 3.5 * safeStageH * aspect);
  const newWPx = clamp(metrics.w * chosenScale, minWPx, Math.max(minWPx, maxWPx));
  const newHPx = newWPx / aspect;

  const nextCenterLocalX = corner.includes('l') ? anchorX - newWPx / 2 : anchorX + newWPx / 2;
  const nextCenterLocalY = corner.includes('t') ? anchorY - newHPx / 2 : anchorY + newHPx / 2;
  const rotRad = Number(metrics.rotRad) || 0;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  const worldCenterX = metrics.cx + (nextCenterLocalX * cos - nextCenterLocalY * sin);
  const worldCenterY = metrics.cy + (nextCenterLocalX * sin + nextCenterLocalY * cos);

  const newW = newWPx / safeStageW;
  const newH = newHPx / safeStageH;
  return {
    ...startRect,
    x: Number((worldCenterX / safeStageW - newW / 2).toFixed(4)),
    y: Number((worldCenterY / safeStageH - newH / 2).toFixed(4)),
    w: Number(newW.toFixed(4)),
    h: Number(newH.toFixed(4)),
  };
}

export const rgbSyncEngine = new MultiBrandRgbSyncEngine();
if (typeof globalThis !== 'undefined') {
  globalThis.__OPENFLUX_RGB_SYNC_ENGINE__ = rgbSyncEngine;
}
export default rgbSyncEngine;
