/**
 * Razer Chroma REST 本机回环桥接服务（仅访问 127.0.0.1 / localhost）
 *
 * 严格遵循安全边界：
 * - 仅允许 http://127.0.0.1 或 http://localhost（防 SSRF，绝不连接公网）
 * - 单设备串行写入 + 1200ms 超时熔断
 * - 插件停用或断开时立即停止心跳、发送 DELETE 会话并注销全部 chroma:* 虚拟设备
 */

import { capabilityBus } from '../shell/CapabilityBus.js';
import { RGB_SYNC_CAPABILITY_ID, rgbSyncEngine } from './rgbSyncEngine.js';

export const RAZER_CHROMA_DEFAULT_ENDPOINT = 'http://127.0.0.1:54235/razer/chromasdk';
const CHROMA_REQUEST_TIMEOUT_MS = 1200;
const CHROMA_HEARTBEAT_INTERVAL_MS = 5000;

export const RAZER_CHROMA_DEVICE_TYPES = Object.freeze([
  Object.freeze({ id: 'keyboard', label: '雷蛇键盘', category: 'keyboard', rows: 6, cols: 22, keyCount: 132 }),
  Object.freeze({ id: 'mouse', label: '雷蛇鼠标', category: 'mouse', rows: 9, cols: 7, keyCount: 63 }),
  Object.freeze({ id: 'mousepad', label: '雷蛇鼠标垫', category: 'strip', rows: 1, cols: 15, keyCount: 15 }),
  Object.freeze({ id: 'headset', label: '雷蛇耳机', category: 'headset', rows: 1, cols: 5, keyCount: 5 }),
  Object.freeze({ id: 'chromalink', label: 'Chroma Link 外设', category: 'strip', rows: 1, cols: 5, keyCount: 5 }),
]);

const DEFAULT_SELECTED_TYPES = ['keyboard', 'mouse', 'mousepad'];

const state = {
  connected: false,
  connecting: false,
  endpoint: RAZER_CHROMA_DEFAULT_ENDPOINT,
  sessionUri: '',
  deviceTypes: [...DEFAULT_SELECTED_TYPES],
  lastError: null,
};

const listeners = new Set();
const registeredKeys = new Set();
const inFlightByType = new Set();
let heartbeatTimer = null;

function emit() {
  const snap = getRazerChromaState();
  for (const fn of [...listeners]) {
    try {
      fn(snap);
    } catch {
      // isolate listener error
    }
  }
}

export function getRazerChromaState() {
  return {
    ...state,
    deviceTypes: [...state.deviceTypes],
  };
}

export function subscribeRazerChroma(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setRazerChromaDeviceTypes(types = []) {
  const valid = new Set(RAZER_CHROMA_DEVICE_TYPES.map((d) => d.id));
  const next = Array.isArray(types) ? types.filter((t) => valid.has(t)) : [];
  state.deviceTypes = next.length > 0 ? Array.from(new Set(next)) : ['keyboard'];
  emit();
  return [...state.deviceTypes];
}

export function isChromaLoopbackUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:') return false;
    const host = String(parsed.hostname || '').toLowerCase();
    return host === '127.0.0.1' || host === 'localhost';
  } catch {
    return false;
  }
}

export function rgbToChromaBgrInt(r, g, b) {
  return ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
}

export function packRgbFrameToChromaPayload(deviceType, rgbBytes) {
  const meta = RAZER_CHROMA_DEVICE_TYPES.find((d) => d.id === deviceType);
  if (!meta) return null;
  const src = rgbBytes && rgbBytes.length >= 3 ? rgbBytes : new Uint8Array(meta.keyCount * 3);
  const sampleBgr = (idx) => {
    const totalPixels = Math.max(1, Math.floor(src.length / 3));
    const safeIdx = Math.min(idx, totalPixels - 1);
    const off = safeIdx * 3;
    return rgbToChromaBgrInt(src[off] || 0, src[off + 1] || 0, src[off + 2] || 0);
  };

  if (deviceType === 'keyboard') {
    const rows = [];
    for (let r = 0; r < meta.rows; r += 1) {
      const row = [];
      for (let c = 0; c < meta.cols; c += 1) {
        row.push(sampleBgr(r * meta.cols + c));
      }
      rows.push(row);
    }
    return { effect: 'CHROMA_CUSTOM', param: rows };
  }

  if (deviceType === 'mouse') {
    const rows = [];
    for (let r = 0; r < meta.rows; r += 1) {
      const row = [];
      for (let c = 0; c < meta.cols; c += 1) {
        row.push(sampleBgr(r * meta.cols + c));
      }
      rows.push(row);
    }
    return { effect: 'CHROMA_CUSTOM2', param: rows };
  }

  const line = [];
  for (let i = 0; i < meta.keyCount; i += 1) {
    line.push(sampleBgr(i));
  }
  return { effect: 'CHROMA_CUSTOM', param: line };
}

async function fetchWithTimeout(fetchFn, url, init = {}, timeoutMs = CHROMA_REQUEST_TIMEOUT_MS) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    return await fetchFn(url, { ...init, signal: ctrl ? ctrl.signal : undefined });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function unregisterChromaDevices() {
  for (const key of registeredKeys) {
    try {
      if (typeof capabilityBus.unregisterDevice === 'function') {
        capabilityBus.unregisterDevice(key);
      }
    } catch {
      // ignore
    }
  }
  registeredKeys.clear();
  if (typeof rgbSyncEngine.setExternalDeviceCatalogBySource === 'function') {
    rgbSyncEngine.setExternalDeviceCatalogBySource('razer-chroma', []);
  }
}

function registerChromaDevices(deviceTypes, sessionUri, fetchFn) {
  unregisterChromaDevices();
  const catalogEntries = [];
  for (const typeId of deviceTypes) {
    const meta = RAZER_CHROMA_DEVICE_TYPES.find((d) => d.id === typeId);
    if (!meta) continue;
    const deviceKey = `chroma:${typeId}`;
    registeredKeys.add(deviceKey);
    catalogEntries.push({
      deviceKey,
      name: meta.label,
      brand: 'Razer',
      category: meta.category,
      connected: true,
      layoutKey: meta.category,
      sideLightCount: 0,
      directModeSupported: true,
      protocolLabel: 'Razer Chroma REST',
    });

    capabilityBus.registerDeviceCapabilities(deviceKey, {
      [RGB_SYNC_CAPABILITY_ID]: {
        getMatrixMeta: () => ({
          vendor: 'Razer',
          rows: meta.rows,
          cols: meta.cols,
          keyCount: meta.keyCount,
          category: meta.category,
          layoutKey: meta.category,
          directModeSupported: true,
          recommendedMaxFps: 20,
        }),
        writeLiveRgbFrame: async (rgbUint8Array) => {
          if (!state.connected || !state.sessionUri || inFlightByType.has(typeId)) return;
          const payload = packRgbFrameToChromaPayload(typeId, rgbUint8Array);
          if (!payload) return;
          inFlightByType.add(typeId);
          try {
            await fetchWithTimeout(fetchFn, `${sessionUri}/${typeId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
          } finally {
            inFlightByType.delete(typeId);
          }
        },
        restoreHardwareLighting: async () => ({ restored: true }),
      },
    });
  }

  if (typeof rgbSyncEngine.setExternalDeviceCatalogBySource === 'function') {
    rgbSyncEngine.setExternalDeviceCatalogBySource('razer-chroma', catalogEntries);
  }
}

export async function connectRazerChroma({
  endpoint = state.endpoint || RAZER_CHROMA_DEFAULT_ENDPOINT,
  deviceTypes = state.deviceTypes,
  fetchImpl = null,
} = {}) {
  const fetchFn = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (!fetchFn) {
    state.lastError = '当前环境不支持 HTTP 请求';
    emit();
    return { ok: false, error: state.lastError };
  }
  const cleanEndpoint = String(endpoint || RAZER_CHROMA_DEFAULT_ENDPOINT).trim();
  if (!isChromaLoopbackUrl(cleanEndpoint)) {
    state.lastError = '出于安全限制，Chroma REST 仅允许本机回环地址 (127.0.0.1 / localhost)';
    emit();
    return { ok: false, error: state.lastError };
  }

  await disconnectRazerChroma({ fetchImpl: fetchFn });
  state.connecting = true;
  state.endpoint = cleanEndpoint;
  state.lastError = null;
  const chosenTypes = setRazerChromaDeviceTypes(deviceTypes);
  emit();

  try {
    const res = await fetchWithTimeout(fetchFn, cleanEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'OpenFlux Hub',
        description: 'OpenFlux Hub cross-brand RGB sync bridge',
        author: { name: 'OpenFlux Hub', contact: 'https://github.com/OpenFlux-Hub/openflux-hub' },
        device_supported: chosenTypes,
        category: 'application',
      }),
    });
    if (!res || !res.ok) {
      throw new Error(`Chroma 服务返回 HTTP ${res?.status ?? 'error'}`);
    }
    const data = await res.json();
    const sessionUri = String(data?.uri || '').trim().replace(/\/+$/, '');
    if (!isChromaLoopbackUrl(sessionUri)) {
      throw new Error('Chroma 返回了非本机回环会话地址，已拒绝连接');
    }

    state.connected = true;
    state.connecting = false;
    state.sessionUri = sessionUri;
    state.lastError = null;
    registerChromaDevices(chosenTypes, sessionUri, fetchFn);

    heartbeatTimer = setInterval(() => {
      if (!state.connected || !state.sessionUri) return;
      fetchWithTimeout(fetchFn, `${state.sessionUri}/heartbeat`, { method: 'PUT' }).catch(() => {
        // 心跳偶发失败由下一次心跳或断开重试处理
      });
    }, CHROMA_HEARTBEAT_INTERVAL_MS);

    emit();
    return { ok: true, sessionUri, deviceTypes: chosenTypes };
  } catch (err) {
    state.connected = false;
    state.connecting = false;
    state.sessionUri = '';
    state.lastError = err?.message || '无法连接本机 Razer Chroma REST 服务（请确认已启动雷云与 Chroma SDK）';
    emit();
    return { ok: false, error: state.lastError };
  }
}

export async function disconnectRazerChroma({ fetchImpl = null } = {}) {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  const prevUri = state.sessionUri;
  state.connected = false;
  state.connecting = false;
  state.sessionUri = '';
  inFlightByType.clear();
  unregisterChromaDevices();

  const fetchFn = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  if (prevUri && isChromaLoopbackUrl(prevUri) && fetchFn) {
    try {
      await fetchWithTimeout(fetchFn, prevUri, { method: 'DELETE' }, 800);
    } catch {
      // ignore teardown errors
    }
  }
  emit();
  return { ok: true };
}
