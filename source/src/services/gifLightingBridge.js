/**
 * GIF 实时灯效运行时解耦桥接层 (Host <-> feat-gif-lighting)
 *
 * 设计目标：
 * - 宿主核心服务与 UI 组件仅依赖本文件，严禁反向静态导入 source/src/modules/feat-gif-lighting/
 * - 当 feat-gif-lighting 未安装或未加载时，全部 API 安全降级为空操作 / null，零崩溃
 * - 当 feat-gif-lighting 加载或激活时，将其运行时处理器注册到 globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__
 */

const RUNTIME_SLOT_KEY = '__OPENFLUX_GIF_LIGHTING_RUNTIME__';
let fallbackPendingRecipe = null;

function getRuntime() {
  const slot = globalThis[RUNTIME_SLOT_KEY];
  return slot && typeof slot === 'object' ? slot : null;
}

export function registerGifLightingRuntime(handlers) {
  if (!handlers || typeof handlers !== 'object') return () => {};
  const prev = getRuntime();
  globalThis[RUNTIME_SLOT_KEY] = { ...(prev || {}), ...handlers };
  // 将扩展加载前暂存的 AI 配方无缝移交到真实扩展队列
  if (fallbackPendingRecipe !== null && typeof handlers.setPendingGifAiRecipe === 'function') {
    const queued = fallbackPendingRecipe;
    fallbackPendingRecipe = null;
    try {
      handlers.setPendingGifAiRecipe(queued);
    } catch {
      fallbackPendingRecipe = queued;
    }
  }
  return () => {
    if (getRuntime() === globalThis[RUNTIME_SLOT_KEY]) {
      delete globalThis[RUNTIME_SLOT_KEY];
    }
  };
}

export function getActiveGifLightingAiController(deviceKey = null) {
  const rt = getRuntime();
  if (typeof rt?.getActiveGifLightingAiController === 'function') {
    return rt.getActiveGifLightingAiController(deviceKey);
  }
  return null;
}

export function setPendingGifAiRecipe(recipe) {
  const rt = getRuntime();
  if (typeof rt?.setPendingGifAiRecipe === 'function') {
    rt.setPendingGifAiRecipe(recipe);
    return;
  }
  fallbackPendingRecipe = recipe || null;
}

export function consumePendingGifAiRecipe() {
  const rt = getRuntime();
  if (typeof rt?.consumePendingGifAiRecipe === 'function') {
    return rt.consumePendingGifAiRecipe();
  }
  const next = fallbackPendingRecipe;
  fallbackPendingRecipe = null;
  return next;
}

export function getDeviceGifOverlayMeta(deviceKey) {
  const rt = getRuntime();
  if (typeof rt?.getDeviceGifOverlayMeta === 'function') {
    return rt.getDeviceGifOverlayMeta(deviceKey);
  }
  return null;
}

export function sampleDeviceGifOverlayFrame(deviceKey, timeSec = 0, targetKeyCount = 68) {
  const rt = getRuntime();
  if (typeof rt?.sampleDeviceGifOverlayFrame === 'function') {
    return rt.sampleDeviceGifOverlayFrame(deviceKey, timeSec, targetKeyCount);
  }
  return null;
}

export function stopPersistentGifStream(deviceKey, opts = {}) {
  const rt = getRuntime();
  if (typeof rt?.stopPersistentGifStream === 'function') {
    return rt.stopPersistentGifStream(deviceKey, opts);
  }
  return null;
}
