/**
 * GIF 实时灯效引擎功能插件 (SDK v1 Feature Extension)
 *
 * 通过消费标准独占能力 `cap:rgb.live-frame@1`，零耦合跨品牌同时赋能
 * 星闪键盘 (sparklink-keyboard)、迈从键盘/鼠标 (mchose-keyboard / mchose-mouse) 及所有开放实时 RGB 帧流能力的外设。
 */

import React from 'react';
import {
  GIF_LAYOUT_PRESETS,
  createBlankFrame,
  deleteFrameAt,
  downloadLayoutTemplatePng,
  downloadLayoutTemplateSvg,
  duplicateFrameAt,
  expandLayoutSpaceLeds,
  fillFrameColor,
  generateLayoutMaskSvg,
  generatePresetFramesForLayout,
  getPresetPhysicalLayout,
  hexToRgb,
  inferPresetIdFromKeyCount,
  moveFrame,
  normalizePhysicalLayout,
  packLayoutFrameForHardware,
  paintKeyInFrame,
  resizeRgbFrame,
  rgbToHex,
  sampleRgbaToLayoutRgb,
} from './layoutGeometry.js';

export {
  GIF_LAYOUT_PRESETS,
  createBlankFrame,
  deleteFrameAt,
  downloadLayoutTemplatePng,
  downloadLayoutTemplateSvg,
  duplicateFrameAt,
  expandLayoutSpaceLeds,
  fillFrameColor,
  generateLayoutMaskSvg,
  generatePresetFramesForLayout,
  getPresetPhysicalLayout,
  hexToRgb,
  inferPresetIdFromKeyCount,
  moveFrame,
  normalizePhysicalLayout,
  packLayoutFrameForHardware,
  paintKeyInFrame,
  resizeRgbFrame,
  rgbToHex,
  sampleRgbaToLayoutRgb,
};

export const RGB_LIVE_CAPABILITY_ID = 'cap:rgb.live-frame@1';

export const manifest = Object.freeze({
  id: 'feat-gif-lighting',
  type: 'feature',
  name: 'GIF 实时灯效',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  requires: Object.freeze([RGB_LIVE_CAPABILITY_ID]),
  contributes: Object.freeze({
    slots: Object.freeze([
      Object.freeze({
        slot: 'device.lighting.subtab',
        id: 'gif-lighting',
        label: 'GIF 灯效',
        icon: 'Film',
        order: 50,
      }),
      Object.freeze({
        slot: 'device.stage.overlay',
        id: 'gif-stream-badge',
        label: 'GIF 实时输出',
        order: 50,
      }),
    ]),
  }),
  permissions: Object.freeze(['storage', 'blobStorage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 单设备可保存的 GIF 灯效序列上限（对齐主流外设驱动 30 槽位）
 */
export const MAX_GIF_SEQUENCES = 30;

/**
 * 默认内置动画预设元数据（仅保留「心电图」，用户可自由增删改名最多 30 套序列）
 */
export const GIF_LIGHTING_PRESETS = Object.freeze([
  Object.freeze({
    id: 'heartbeat-ecg',
    label: '心电图',
    sublabel: '20帧',
    frameCount: 20,
    defaultFps: 12,
    description: '主字母数字区红色心电波流动跳动与粉红爱心律动，截止至右 Shift / Enter，适配 60%~104% 主流配列',
  }),
]);

// --- 模块级实时流状态与后台常驻推流控制器（切换页面或最小化后台不中断推流） ---
const streamStates = new Map();
const streamListeners = new Set();
const activeStreamRuntimes = new Map();

export function getGifStreamState(deviceKey) {
  const key = deviceKey || '__default__';
  return (
    streamStates.get(key) || {
      streaming: false,
      presetId: 'heartbeat-ecg',
      assetLabel: '心电图',
      frameIndex: 0,
      frameCount: 20,
      fps: 12,
      brightness: 85,
      loop: true,
      previewFrame: null,
      revokedReason: null,
      stopFn: null,
    }
  );
}

export function setGifStreamState(deviceKey, patch) {
  const key = deviceKey || '__default__';
  const prev = getGifStreamState(key);
  const next = { ...prev, ...patch };
  streamStates.set(key, next);
  for (const listener of [...streamListeners]) {
    try {
      listener(key, next);
    } catch {
      // Isolate UI subscriber errors
    }
  }
  return next;
}

export function subscribeGifStreamState(listener) {
  if (typeof listener !== 'function') return () => {};
  streamListeners.add(listener);
  return () => {
    streamListeners.delete(listener);
  };
}

// --- AI / MCP 活跃 GIF 编辑器控制器注册表 ---
const gifAiControllers = new Map();
let pendingGifAiRecipe = null;

export function registerGifLightingAiController(deviceKey, controller) {
  const key = deviceKey || '__default__';
  if (!controller || typeof controller !== 'object') return () => {};
  gifAiControllers.set(key, controller);
  return () => {
    if (gifAiControllers.get(key) === controller) {
      gifAiControllers.delete(key);
    }
  };
}

export function getActiveGifLightingAiController(deviceKey = null) {
  if (deviceKey && gifAiControllers.has(deviceKey)) {
    return gifAiControllers.get(deviceKey);
  }
  const entries = [...gifAiControllers.values()];
  return entries.length > 0 ? entries[entries.length - 1] : null;
}

export function setPendingGifAiRecipe(recipe) {
  pendingGifAiRecipe = recipe || null;
}

export function consumePendingGifAiRecipe() {
  const next = pendingGifAiRecipe;
  pendingGifAiRecipe = null;
  return next;
}

// --- 单设备 GIF 置顶层共享注册表（供神光同步透明背景混合实时采样） ---
const GIF_OVERLAY_STORAGE_PREFIX = 'openflux_gif_overlay_v1_';
const MAX_OVERLAY_PERSIST_BYTES = 180 * 1024;
const deviceGifOverlays = new Map();
const overlayListeners = new Set();

function persistOverlayToStorage(deviceKey, source) {
  if (typeof window === 'undefined' || !window.localStorage || !deviceKey || !source) return;
  try {
    const frames = Array.isArray(source.frames) ? source.frames : [];
    const safeFrames = [];
    let totalBytes = 0;
    for (let i = 0; i < frames.length; i += 1) {
      const fr = frames[i];
      if (!(fr instanceof Uint8Array) || fr.length === 0) continue;
      totalBytes += fr.length;
      if (totalBytes > MAX_OVERLAY_PERSIST_BYTES) break;
      safeFrames.push(Array.from(fr));
    }
    const payload = JSON.stringify({
      version: 1,
      assetLabel: source.assetLabel || 'GIF 置顶层',
      presetId: source.presetId || 'custom',
      fps: source.fps || 16,
      brightness: source.brightness ?? 85,
      loop: source.loop !== false,
      keyCount: source.keyCount || 68,
      layoutMeta: source.layoutMeta || null,
      frames: totalBytes <= MAX_OVERLAY_PERSIST_BYTES ? safeFrames : [],
      updatedAt: source.updatedAt || Date.now(),
    });
    window.localStorage.setItem(`${GIF_OVERLAY_STORAGE_PREFIX}${deviceKey}`, payload);
  } catch {
    // 忽略配额或序列化异常
  }
}

function hydrateOverlayFromStorage(deviceKey) {
  if (typeof window === 'undefined' || !window.localStorage || !deviceKey) return null;
  try {
    const raw = window.localStorage.getItem(`${GIF_OVERLAY_STORAGE_PREFIX}${deviceKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const frames = Array.isArray(parsed.frames)
      ? parsed.frames
          .filter((arr) => Array.isArray(arr) && arr.length > 0)
          .map((arr) => Uint8Array.from(arr))
      : [];
    const entry = {
      frames,
      fps: Math.max(1, Math.min(60, Number(parsed.fps) || 16)),
      brightness: Number.isFinite(Number(parsed.brightness)) ? Math.max(0, Math.min(100, Number(parsed.brightness))) : 85,
      loop: parsed.loop !== false,
      assetLabel: typeof parsed.assetLabel === 'string' && parsed.assetLabel ? parsed.assetLabel : 'GIF 置顶层',
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'heartbeat-ecg',
      keyCount: Math.max(1, Math.trunc(Number(parsed.keyCount) || 68)),
      layoutMeta: parsed.layoutMeta && typeof parsed.layoutMeta === 'object' ? parsed.layoutMeta : null,
      updatedAt: Number(parsed.updatedAt) || 0,
    };
    deviceGifOverlays.set(deviceKey, entry);
    return entry;
  } catch {
    return null;
  }
}

export function setDeviceGifOverlaySource(deviceKey, source = {}) {
  const key = deviceKey || '__default__';
  const frames = Array.isArray(source.frames)
    ? source.frames.filter((f) => f instanceof Uint8Array && f.length > 0)
    : [];
  const entry = {
    frames,
    fps: Math.max(1, Math.min(60, Number(source.fps) || 16)),
    brightness: Number.isFinite(Number(source.brightness))
      ? Math.max(0, Math.min(100, Number(source.brightness)))
      : 85,
    loop: source.loop !== false,
    assetLabel: typeof source.assetLabel === 'string' && source.assetLabel ? source.assetLabel : 'GIF 置顶层',
    presetId: typeof source.presetId === 'string' ? source.presetId : 'custom',
    keyCount: Math.max(1, Math.trunc(Number(source.keyCount) || (frames[0] ? Math.floor(frames[0].length / 3) : 68))),
    layoutMeta: source.layoutMeta && typeof source.layoutMeta === 'object' ? source.layoutMeta : null,
    updatedAt: Date.now(),
  };
  deviceGifOverlays.set(key, entry);
  persistOverlayToStorage(key, entry);
  for (const listener of [...overlayListeners]) {
    try {
      listener(key, entry);
    } catch {
      // Isolate subscriber errors
    }
  }
  return entry;
}

export function clearDeviceGifOverlaySource(deviceKey) {
  const key = deviceKey || '__default__';
  deviceGifOverlays.delete(key);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(`${GIF_OVERLAY_STORAGE_PREFIX}${key}`);
    } catch {
      // Ignore storage errors
    }
  }
  for (const listener of [...overlayListeners]) {
    try {
      listener(key, null);
    } catch {
      // Isolate subscriber errors
    }
  }
}

export function getDeviceGifOverlayMeta(deviceKey) {
  const key = deviceKey || '__default__';
  const entry = deviceGifOverlays.get(key) || hydrateOverlayFromStorage(key);
  if (!entry) {
    return {
      hasCustom: false,
      assetLabel: '心电图',
      presetId: 'heartbeat-ecg',
      frameCount: 20,
      fps: 12,
      brightness: 85,
      keyCount: 68,
    };
  }
  return {
    hasCustom: entry.frames.length > 0,
    assetLabel: entry.assetLabel,
    presetId: entry.presetId,
    frameCount: entry.frames.length,
    fps: entry.fps,
    brightness: entry.brightness,
    keyCount: entry.keyCount,
  };
}

export function subscribeDeviceGifOverlay(listener) {
  if (typeof listener !== 'function') return () => {};
  overlayListeners.add(listener);
  return () => {
    overlayListeners.delete(listener);
  };
}

/**
 * 采样指定设备在当前时间戳下的 GIF 置顶逐键 RGB 帧（未绘制键位保持 RGB(0,0,0) 透明穿透）
 */
export function sampleDeviceGifOverlayFrame(deviceKey, timeSec = 0, targetKeyCount = 68) {
  const safeKeyCount = Math.max(1, Math.trunc(Number(targetKeyCount) || 68));
  const key = deviceKey || '__default__';
  let entry = deviceGifOverlays.get(key) || hydrateOverlayFromStorage(key);

  if (!entry || !Array.isArray(entry.frames) || entry.frames.length === 0) {
    const fallbackId = entry?.presetId || 'heartbeat-ecg';
    const fallbackFrames = generatePresetFrames(fallbackId, safeKeyCount);
    entry = {
      frames: fallbackFrames,
      fps: entry?.fps || 12,
      brightness: entry?.brightness ?? 85,
      loop: true,
      assetLabel: entry?.assetLabel || '心电图',
      presetId: fallbackId,
      keyCount: safeKeyCount,
    };
    if (!deviceGifOverlays.has(key)) {
      deviceGifOverlays.set(key, entry);
    }
  }

  const frames = entry.frames;
  if (frames.length === 0) return new Uint8Array(safeKeyCount * 3);
  const fps = Math.max(1, Math.min(60, Number(entry.fps) || 16));
  const rawIndex = Math.max(0, Math.floor(Math.max(0, Number(timeSec) || 0) * fps));
  const idx = entry.loop ? rawIndex % frames.length : Math.min(frames.length - 1, rawIndex);
  const scaled = applyBrightnessToRgbFrame(frames[idx], entry.brightness ?? 85);
  return packLayoutFrameForHardware(scaled, entry.layoutMeta, safeKeyCount);
}

/**
 * 停止指定设备的后台常驻推流并释放独占租约（自动触发硬件恢复板载灯效）
 */
export function stopPersistentGifStream(deviceKey, { skipRelease = false, notice = null } = {}) {
  const key = deviceKey || '__default__';
  const runtime = activeStreamRuntimes.get(key);
  activeStreamRuntimes.delete(key);

  if (runtime) {
    if (runtime.timerId !== null) {
      clearInterval(runtime.timerId);
      runtime.timerId = null;
    }
    if (!skipRelease && runtime.lease && typeof runtime.lease.release === 'function') {
      try {
        runtime.lease.release();
      } catch {
        // Ignore release errors on disconnected device
      }
    }
    runtime.lease = null;
  }

  return setGifStreamState(key, {
    streaming: false,
    revokedReason: notice?.message || null,
    stopFn: null,
  });
}

function scheduleRuntimeInterval(key, runtime) {
  if (runtime.timerId !== null) {
    clearInterval(runtime.timerId);
    runtime.timerId = null;
  }

  const fpsValue = Math.max(1, Math.min(60, Math.round(Number(runtime.fps) || 12)));
  const intervalMs = Math.max(16, Math.round(1000 / fpsValue));

  const emitOneFrame = () => {
    if (activeStreamRuntimes.get(key) !== runtime) {
      if (runtime.timerId !== null) {
        clearInterval(runtime.timerId);
        runtime.timerId = null;
      }
      return;
    }
    if (typeof runtime.lease?.isActive === 'function' && !runtime.lease.isActive()) {
      stopPersistentGifStream(key, { skipRelease: true });
      return;
    }

    const frames = runtime.frames;
    if (!Array.isArray(frames) || frames.length === 0) return;

    const idx = runtime.frameCursor % frames.length;
    const scaledRgb = applyBrightnessToRgbFrame(frames[idx], runtime.brightness);
    const hwPayload = packLayoutFrameForHardware(scaledRgb, runtime.layoutMeta, runtime.hardwareKeyCount);

    setGifStreamState(key, {
      streaming: true,
      presetId: runtime.presetId,
      assetLabel: runtime.assetLabel,
      frameIndex: idx,
      frameCount: frames.length,
      fps: fpsValue,
      brightness: runtime.brightness,
      loop: runtime.loop,
      previewFrame: scaledRgb,
      stopFn: runtime.stop,
    });

    if (typeof runtime.lease?.provider?.writeLiveRgbFrame === 'function' && !runtime.inFlight) {
      runtime.inFlight = true;
      Promise.resolve(runtime.lease.provider.writeLiveRgbFrame(hwPayload))
        .then(() => {
          runtime.consecutiveErrors = 0;
        })
        .catch((err) => {
          runtime.consecutiveErrors += 1;
          if (runtime.consecutiveErrors === 3 && typeof runtime.onError === 'function') {
            runtime.onError(err);
          }
        })
        .finally(() => {
          runtime.inFlight = false;
        });
    }

    const nextCursor = idx + 1;
    if (nextCursor >= frames.length) {
      if (runtime.loop) {
        runtime.frameCursor = 0;
      } else {
        stopPersistentGifStream(key, {
          notice: { type: 'info', message: '播放完成，已恢复硬件板载灯效' },
        });
      }
    } else {
      runtime.frameCursor = nextCursor;
    }
  };

  emitOneFrame();
  if (activeStreamRuntimes.get(key) === runtime) {
    runtime.timerId = setInterval(emitOneFrame, intervalMs);
  }
}

/**
 * 启动模块级常驻推流：组件卸载、切页或窗口最小化后台都不会中止推流
 */
export function startPersistentGifStream(deviceKey, config) {
  const key = deviceKey || '__default__';
  if (activeStreamRuntimes.has(key)) {
    stopPersistentGifStream(key, { skipRelease: false });
  }

  const runtime = {
    lease: config.lease,
    frames: Array.isArray(config.frames) ? config.frames : [],
    frameCursor: Math.max(0, Math.trunc(Number(config.startIndex) || 0)),
    fps: Math.max(1, Math.min(60, Math.round(Number(config.fps) || 12))),
    brightness: Number.isFinite(Number(config.brightness)) ? Number(config.brightness) : 85,
    loop: config.loop !== false,
    hardwareKeyCount: Math.max(1, Math.trunc(Number(config.hardwareKeyCount) || 68)),
    layoutMeta: config.layoutMeta && typeof config.layoutMeta === 'object' ? config.layoutMeta : null,
    presetId: config.presetId || 'heartbeat-ecg',
    assetLabel: config.assetLabel || 'GIF 实时输出',
    onError: typeof config.onError === 'function' ? config.onError : null,
    timerId: null,
    inFlight: false,
    consecutiveErrors: 0,
    stop: () => stopPersistentGifStream(key),
  };

  activeStreamRuntimes.set(key, runtime);
  scheduleRuntimeInterval(key, runtime);
  return runtime;
}

/**
 * 在不停流的前提下实时热更新正在运行的推流参数（倍速/亮度/帧序列/循环/标签）
 */
export function updatePersistentGifStream(deviceKey, patch = {}) {
  const key = deviceKey || '__default__';
  const runtime = activeStreamRuntimes.get(key);
  if (!runtime) return false;

  const prevFps = runtime.fps;
  if (Array.isArray(patch.frames) && patch.frames.length > 0) {
    runtime.frames = patch.frames;
    if (runtime.frameCursor >= patch.frames.length) {
      runtime.frameCursor = 0;
    }
  }
  if (Number.isFinite(Number(patch.fps))) {
    runtime.fps = Math.max(1, Math.min(60, Math.round(Number(patch.fps))));
  }
  if (Number.isFinite(Number(patch.brightness))) {
    runtime.brightness = Math.max(0, Math.min(100, Number(patch.brightness)));
  }
  if (typeof patch.loop === 'boolean') {
    runtime.loop = patch.loop;
  }
  if (Number.isFinite(Number(patch.hardwareKeyCount)) && Number(patch.hardwareKeyCount) > 0) {
    runtime.hardwareKeyCount = Math.trunc(Number(patch.hardwareKeyCount));
  }
  if (patch.layoutMeta && typeof patch.layoutMeta === 'object') {
    runtime.layoutMeta = patch.layoutMeta;
  }
  if (typeof patch.presetId === 'string') {
    runtime.presetId = patch.presetId;
  }
  if (typeof patch.assetLabel === 'string') {
    runtime.assetLabel = patch.assetLabel;
  }

  if (runtime.fps !== prevFps) {
    scheduleRuntimeInterval(key, runtime);
  }
  return true;
}

export function stopAllPersistentGifStreams() {
  for (const key of [...activeStreamRuntimes.keys()]) {
    stopPersistentGifStream(key);
  }
}

// --- 纯数学与像素采样辅助函数 ---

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

function hsvToRgb(h, s, v) {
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
 * 推导目标键数的虚拟灯珠矩阵行列结构
 * @param {number} keyCount
 * @returns {{ rows: number, cols: number }}
 */
export function resolveVirtualMatrixGrid(keyCount) {
  const safeCount = Math.max(1, Math.trunc(Number(keyCount) || 1));
  if (safeCount <= 6) {
    return { rows: 1, cols: safeCount };
  }
  if (safeCount <= 24) {
    const rows = 3;
    return { rows, cols: Math.ceil(safeCount / rows) };
  }
  const rows = safeCount >= 75 ? 6 : 5;
  return { rows, cols: Math.ceil(safeCount / rows) };
}

const LEGACY_PRESET_META = Object.freeze({
  'heartbeat-ecg': Object.freeze({ id: 'heartbeat-ecg', frameCount: 20, defaultFps: 12 }),
  'aurora-wave': Object.freeze({ id: 'aurora-wave', frameCount: 24, defaultFps: 16 }),
  'starflow-pulse': Object.freeze({ id: 'starflow-pulse', frameCount: 20, defaultFps: 14 }),
  'esports-spectrum': Object.freeze({ id: 'esports-spectrum', frameCount: 16, defaultFps: 18 }),
});

/**
 * 生成内置预设 RGB 帧序列（纯函数，输出每帧 Uint8Array(keyCount * 3)）
 * 默认目录仅保留「心电图」；仍兼容显式传入历史预设 ID 用于单测与旧资产渲染
 *
 * @param {'heartbeat-ecg' | 'esports-spectrum' | 'aurora-wave' | 'starflow-pulse' | string} presetId
 * @param {number} [keyCount=68]
 * @returns {Uint8Array[]}
 */
export function generatePresetFrames(presetId = 'heartbeat-ecg', keyCount = 68, physicalLayout = null) {
  const safeKeyCount = Math.max(1, Math.trunc(Number(keyCount) || 68));
  const preset =
    GIF_LIGHTING_PRESETS.find((item) => item.id === presetId) ||
    LEGACY_PRESET_META[presetId] ||
    GIF_LIGHTING_PRESETS[0];
  if (physicalLayout && Array.isArray(physicalLayout.keys) && physicalLayout.keys.length > 0) {
    return generatePresetFramesForLayout(preset.id, physicalLayout, preset.frameCount);
  }
  const { rows, cols } = resolveVirtualMatrixGrid(safeKeyCount);
  const frameCount = preset.frameCount;
  const frames = [];

  for (let f = 0; f < frameCount; f += 1) {
    const progress = f / frameCount;
    const phase = progress * Math.PI * 2;
    const rgb = new Uint8Array(safeKeyCount * 3);

    for (let k = 0; k < safeKeyCount; k += 1) {
      const row = Math.floor(k / cols);
      const col = k % cols;
      const nx = cols > 1 ? col / (cols - 1) : 0.5;
      const ny = rows > 1 ? row / (rows - 1) : 0.5;

      let r = 0;
      let g = 0;
      let b = 0;

      if (preset.id === 'heartbeat-ecg') {
        const lub = Math.exp(-Math.pow((progress - 0.52) / 0.09, 2));
        const dub = Math.exp(-Math.pow((progress - 0.68) / 0.07, 2)) * 0.65;
        const beat = Math.min(1, 0.25 + lub * 0.75 + dub * 0.55);
        if (nx <= 0.54) {
          const waveY = 0.52 - Math.sin(nx * Math.PI * 3.8 + phase * 0.3) * 0.3;
          const distY = Math.abs(ny - waveY);
          if (distY <= 0.24 || safeKeyCount <= 6) {
            const head = progress * 0.66;
            const d = Math.abs(nx - (head % 0.54));
            if (d < 0.14) {
              r = 255;
              g = 18;
              b = 32;
            } else if (d < 0.24) {
              r = 255;
              g = 148;
              b = 160;
            }
          }
        } else if (nx <= 0.96) {
          const hx = (nx - 0.75) / 0.2;
          const hy = (ny - 0.52) / 0.36;
          if (hx * hx + hy * hy <= 1) {
            r = 255;
            g = clampByte(66 + beat * 24);
            b = clampByte(162 + beat * 22);
          }
        }
      } else if (preset.id === 'starflow-pulse') {
        const dx = (nx - 0.5) * 1.85;
        const dy = (ny - 0.5) * 1.15;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const pulse = 0.5 + 0.5 * Math.cos(dist * 6.5 - phase * 2);
        const shimmer = 0.5 + 0.5 * Math.sin(nx * 10 + ny * 6 + phase);
        const hue = 195 + pulse * 55 + shimmer * 18;
        const sat = 0.72 + pulse * 0.25;
        const val = 0.24 + pulse * 0.62 + shimmer * 0.14;
        [r, g, b] = hsvToRgb(hue, sat, val);
      } else if (preset.id === 'esports-spectrum') {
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
        const sat = 0.86;
        const val = 0.14 + energy * 0.86;
        [r, g, b] = hsvToRgb(hue, sat, val);
      } else {
        // aurora-wave (default)
        const wave = 0.5 + 0.5 * Math.sin(nx * Math.PI * 2.2 - phase + ny * 1.4);
        const secondary = 0.5 + 0.5 * Math.cos(nx * Math.PI * 1.4 + phase * 1.5 - ny * 2.0);
        const hue = 152 + wave * 112 + secondary * 28;
        const sat = 0.74 + secondary * 0.2;
        const val = 0.32 + wave * 0.54 + secondary * 0.14;
        [r, g, b] = hsvToRgb(hue, sat, val);
      }

      const offset = k * 3;
      rgb[offset] = r;
      rgb[offset + 1] = g;
      rgb[offset + 2] = b;
    }

    frames.push(rgb);
  }

  return frames;
}

/**
 * 将 RGBA 像素缓冲按灯珠矩阵区域采样为 RGB Uint8Array(keyCount * 3)（纯函数）
 *
 * @param {Uint8ClampedArray | Uint8Array | ArrayLike<number>} rgbaPixels
 * @param {number} width
 * @param {number} height
 * @param {number} keyCount
 * @param {number} [brightness=100] 0..100 亮度百分比
 * @returns {Uint8Array}
 */
export function sampleRgbaToKeyRgb(
  rgbaPixels,
  width,
  height,
  keyCount,
  brightness = 100,
  physicalLayout = null
) {
  if (physicalLayout && Array.isArray(physicalLayout.keys) && physicalLayout.keys.length > 0) {
    return sampleRgbaToLayoutRgb(rgbaPixels, width, height, physicalLayout, brightness);
  }
  const safeKeyCount = Math.max(0, Math.trunc(Number(keyCount) || 0));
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
  if (gain <= 0) {
    return output;
  }

  const { rows, cols } = resolveVirtualMatrixGrid(safeKeyCount);
  const pixelTotal = Math.floor(rgbaPixels.length / 4);

  for (let k = 0; k < safeKeyCount; k += 1) {
    const row = Math.floor(k / cols);
    const col = k % cols;

    const x0 = Math.min(safeW - 1, Math.floor((col * safeW) / cols));
    const x1 = Math.max(x0 + 1, Math.min(safeW, Math.ceil(((col + 1) * safeW) / cols)));
    const y0 = Math.min(safeH - 1, Math.floor((row * safeH) / rows));
    const y1 = Math.max(y0 + 1, Math.min(safeH, Math.ceil(((row + 1) * safeH) / rows)));

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let samples = 0;

    // 针对大图做均匀步进采样，保证高分辨率图也能毫秒级完成
    const stepX = Math.max(1, Math.floor((x1 - x0) / 8));
    const stepY = Math.max(1, Math.floor((y1 - y0) / 8));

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

    const offset = k * 3;
    if (samples > 0) {
      output[offset] = clampByte((sumR / samples) * gain);
      output[offset + 1] = clampByte((sumG / samples) * gain);
      output[offset + 2] = clampByte((sumB / samples) * gain);
    }
  }

  return output;
}

/**
 * 按亮度百分比缩放已有 RGB 帧（不修改原数组）
 * @param {Uint8Array} frameRgb
 * @param {number} brightness 0..100
 * @returns {Uint8Array}
 */
export function applyBrightnessToRgbFrame(frameRgb, brightness = 100) {
  if (!(frameRgb instanceof Uint8Array)) {
    return new Uint8Array(0);
  }
  const gain = Math.max(0, Math.min(100, Number.isFinite(Number(brightness)) ? Number(brightness) : 100)) / 100;
  if (gain >= 0.999) {
    return new Uint8Array(frameRgb);
  }
  const out = new Uint8Array(frameRgb.length);
  if (gain <= 0) return out;
  for (let i = 0; i < frameRgb.length; i += 1) {
    out[i] = clampByte(frameRgb[i] * gain);
  }
  return out;
}

/**
 * 动态兼容性判定：只要设备具备 `cap:rgb.live-frame@1` 即跨品牌自动激活
 * @param {object} deviceSummary
 * @param {object} capClient
 * @returns {boolean}
 */
export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has(RGB_LIVE_CAPABILITY_ID)) {
        return true;
      }
    } else if (
      deviceSummary?.deviceKey &&
      capClient.has(deviceSummary.deviceKey, RGB_LIVE_CAPABILITY_ID)
    ) {
      return true;
    }
  }
  return (
    Array.isArray(deviceSummary?.capabilities) &&
    deviceSummary.capabilities.includes(RGB_LIVE_CAPABILITY_ID)
  );
}

/**
 * 可选后台激活钩子：返回无副作用的清理函数
 * @param {object} _host
 * @returns {() => void}
 */
function registerSelfInHostGifRuntime() {
  globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__ = {
    ...(globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__ || {}),
    getActiveGifLightingAiController,
    setPendingGifAiRecipe,
    consumePendingGifAiRecipe,
    getDeviceGifOverlayMeta,
    sampleDeviceGifOverlayFrame,
    stopPersistentGifStream,
  };
}
registerSelfInHostGifRuntime();

export function activate(_host) {
  registerSelfInHostGifRuntime();
  return () => {
    stopAllPersistentGifStreams();
    for (const [key, state] of [...streamStates.entries()]) {
      if (state.streaming && typeof state.stopFn === 'function') {
        try {
          state.stopFn();
        } catch {
          // Ignore cleanup errors
        }
      }
      streamStates.delete(key);
    }
  };
}

// 使用 React.lazy + Suspense 包装 JSX 组件，确保纯 Node 单元测试可无损导入入口，同时 Vite 正常打包
const LazyGifLightingPanel = React.lazy(() => import('./GifLightingPanel.jsx'));
const LazyGifStreamBadge = React.lazy(() =>
  import('./GifLightingPanel.jsx').then((mod) => ({
    default: mod.GifStreamStageBadge || mod.default,
  }))
);

export function GifLightingPanelSlot(props) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazyGifLightingPanel, props)
  );
}

export function GifStreamStageBadgeSlot(props) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazyGifStreamBadge, props)
  );
}

export const slotComponents = Object.freeze({
  'gif-lighting': GifLightingPanelSlot,
  'gif-stream-badge': GifStreamStageBadgeSlot,
});

export const DEFAULT_GIF_SEED_VERSION = 2;

export function createCustomGifSequence({
  id = '',
  name = '自定义灯效',
  fps = 8,
  keyCount = 68,
  frames = null,
  isDefaultSeed = false,
  edited = false,
  seedVersion = 0,
} = {}) {
  const safeKeyCount = Math.max(1, Math.trunc(Number(keyCount) || 68));
  const safeId =
    typeof id === 'string' && id.trim()
      ? id.trim()
      : `gif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const safeName =
    typeof name === 'string' && name.trim() ? name.trim().slice(0, 24) : '自定义灯效';
  const safeFps = Math.max(1, Math.min(60, Math.round(Number(fps) || 8)));
  const resolvedFrames =
    Array.isArray(frames) && frames.length > 0
      ? frames.map((fr) => {
          const bytes = fr instanceof Uint8Array ? fr : new Uint8Array(fr);
          return resizeRgbFrame(bytes, safeKeyCount);
        })
      : [createBlankFrame(safeKeyCount)];
  return {
    id: safeId,
    name: safeName,
    fps: safeFps,
    keyCount: safeKeyCount,
    frames: resolvedFrames,
    isDefaultSeed: Boolean(isDefaultSeed),
    edited: Boolean(edited),
    seedVersion: Number(seedVersion) || (isDefaultSeed ? DEFAULT_GIF_SEED_VERSION : 0),
    updatedAt: Date.now(),
  };
}

export function createDefaultGifLibrary(keyCount = 68, physicalLayout = null) {
  const safeKeyCount = Math.max(1, Math.trunc(Number(keyCount) || 68));
  const preset = GIF_LIGHTING_PRESETS[0];
  return [
    createCustomGifSequence({
      id: preset.id,
      name: preset.label,
      fps: preset.defaultFps,
      keyCount: safeKeyCount,
      frames: generatePresetFrames(preset.id, safeKeyCount, physicalLayout),
      isDefaultSeed: true,
      edited: false,
      seedVersion: DEFAULT_GIF_SEED_VERSION,
    }),
  ];
}

export function serializeGifLibraryForBlob(library = []) {
  const safeList = Array.isArray(library) ? library.slice(0, MAX_GIF_SEQUENCES) : [];
  return {
    version: 3,
    initialized: true,
    updatedAt: Date.now(),
    items: safeList.map((item) => ({
      id: item.id,
      name: item.name,
      fps: item.fps,
      keyCount: item.keyCount,
      isDefaultSeed: Boolean(item.isDefaultSeed),
      edited: Boolean(item.edited),
      seedVersion: Number(item.seedVersion) || (item.isDefaultSeed ? DEFAULT_GIF_SEED_VERSION : 0),
      updatedAt: Number(item.updatedAt) || Date.now(),
      frames: (Array.isArray(item.frames) ? item.frames : []).map((frame) => Array.from(frame)),
    })),
  };
}

export function deserializeGifLibraryFromBlob(raw, fallbackKeyCount = 68, physicalLayout = null) {
  const safeKeyCount = Math.max(1, Math.trunc(Number(fallbackKeyCount) || 68));
  if (!raw || typeof raw !== 'object') return null;

  // v3 多序列库（支持用户主动删除全部序列后持久化为空数组 []）
  if (raw.version === 3 && Array.isArray(raw.items)) {
    const items = [];
    for (const entry of raw.items.slice(0, MAX_GIF_SEQUENCES)) {
      if (!entry || typeof entry !== 'object' || !Array.isArray(entry.frames) || entry.frames.length === 0) {
        continue;
      }
      const frames = entry.frames
        .map((arr) => resizeRgbFrame(arr instanceof Uint8Array ? arr : new Uint8Array(arr), safeKeyCount))
        .filter((f) => f.length === safeKeyCount * 3);
      if (frames.length === 0) continue;
      const isSeed = Boolean(entry.isDefaultSeed);
      const isEdited = Boolean(entry.edited);
      const seedVer = Number(entry.seedVersion) || 1;
      // 未手绘编辑过的默认心电图若为旧种子版本，自动刷新为最新精确版（纯红流动+熄灭留白+单键心尖+PgDn贯通）
      if (isSeed && !isEdited && entry.id === 'heartbeat-ecg' && seedVer < DEFAULT_GIF_SEED_VERSION) {
        items.push(
          createCustomGifSequence({
            id: 'heartbeat-ecg',
            name: '心电图',
            fps: GIF_LIGHTING_PRESETS[0].defaultFps,
            keyCount: safeKeyCount,
            frames: generatePresetFrames('heartbeat-ecg', safeKeyCount, physicalLayout),
            isDefaultSeed: true,
            edited: false,
            seedVersion: DEFAULT_GIF_SEED_VERSION,
          })
        );
        continue;
      }
      items.push({
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id.trim()
            : `gif_${Date.now().toString(36)}_${items.length}`,
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim().slice(0, 24)
            : `自定义灯效 ${items.length + 1}`,
        fps: typeof entry.fps === 'number' && entry.fps >= 1 ? Math.min(60, Math.round(entry.fps)) : 8,
        keyCount: safeKeyCount,
        frames,
        isDefaultSeed: isSeed,
        edited: isEdited,
        seedVersion: seedVer,
        updatedAt: Number(entry.updatedAt) || Date.now(),
      });
    }
    // 自动将未手绘修改过的旧默认「电竞频谱」种子无缝升级为新默认「心电图」
    if (
      items.length === 1 &&
      items[0].isDefaultSeed &&
      items[0].id === 'esports-spectrum' &&
      !items[0].edited
    ) {
      return createDefaultGifLibrary(safeKeyCount, physicalLayout);
    }
    return items;
  }

  // 向下兼容旧版 v2 单条自定义资产：迁移为 [默认心电图, 旧自定义灯效]
  if (Array.isArray(raw.frames) && raw.frames.length > 0) {
    const legacyFrames = raw.frames
      .map((arr) => resizeRgbFrame(arr instanceof Uint8Array ? arr : new Uint8Array(arr), safeKeyCount))
      .filter((f) => f.length === safeKeyCount * 3);
    if (legacyFrames.length > 0) {
      return [
        ...createDefaultGifLibrary(safeKeyCount, physicalLayout),
        createCustomGifSequence({
          id: 'migrated_custom_1',
          name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 24) : '旧版自定义灯效',
          fps: typeof raw.fps === 'number' && raw.fps >= 1 ? raw.fps : 10,
          keyCount: safeKeyCount,
          frames: legacyFrames,
          isDefaultSeed: false,
          edited: true,
        }),
      ];
    }
  }
  return null;
}

const featGifLightingModule = {
  manifest,
  isCompatibleWith,
  activate,
  slotComponents,
  generatePresetFrames,
  sampleRgbaToKeyRgb,
  applyBrightnessToRgbFrame,
  GIF_LIGHTING_PRESETS,
  MAX_GIF_SEQUENCES,
  DEFAULT_GIF_SEED_VERSION,
  createCustomGifSequence,
  createDefaultGifLibrary,
  serializeGifLibraryForBlob,
  deserializeGifLibraryFromBlob,
};

export default featGifLightingModule;
