/**
 * OpenRGB 渲染端桥接器：将本机 OpenRGB SDK Server (TCP 127.0.0.1:6742)
 * 发现的风扇、冷头、内存、显卡、音箱、耳机等 PC 硬件统一注册进 CapabilityBus。
 */

import { capabilityBus } from '../shell/CapabilityBus.js';
import { RGB_SYNC_CAPABILITY_ID, rgbSyncEngine } from './rgbSyncEngine.js';

const AUTOCONNECT_KEY = 'openflux_openrgb_autoconnect_v1';

const CONFLICT_TIPS = Object.freeze([
  Object.freeze({
    id: 'smbus',
    title: '排查 SMBus / I2C 总线占用',
    detail: '退出或停用华硕 Armoury Crate（奥创）、海盗船 iCUE、微星 Mystic Light、技嘉 GCC 等厂商后台灯控服务后再重新扫描。',
  }),
  Object.freeze({
    id: 'admin',
    title: '以管理员权限完成首次扫描',
    detail: '右键「以管理员身份运行」OpenRGB 完成主板与内存控制器初始化，并在 SDK Server 页点击 Start Server。',
  }),
  Object.freeze({
    id: 'direct',
    title: '确认 Direct 逐灯模式',
    detail: '在 OpenRGB 设备页确认硬件支持 Direct 模式；不支持 Direct 的控制器可能仅支持整区同步。',
  }),
]);

const FALLBACK_TYPE_LABELS = Object.freeze({
  motherboard: '主板',
  ram: '内存',
  gpu: '显卡',
  cooler: '水冷头',
  fan: '散热风扇',
  strip: 'LED 灯带',
  keyboard: '键盘',
  mouse: '鼠标',
  headset: '耳机',
  speaker: '音箱',
});

export function validateOpenRgbEndpoint(host = '127.0.0.1', port = 6742) {
  const safeHost = String(host ?? '127.0.0.1').trim() || '127.0.0.1';
  const lower = safeHost.toLowerCase();
  if (lower !== '127.0.0.1' && lower !== 'localhost' && lower !== '::1') {
    return {
      ok: false,
      host: safeHost,
      port: Number(port) || 6742,
      error: '出于安全限制，OpenRGB SDK 仅允许连接本机回环地址 (127.0.0.1 / localhost / ::1)',
    };
  }
  const numPort = Number(port);
  if (!Number.isInteger(numPort) || numPort < 1 || numPort > 65535) {
    return {
      ok: false,
      host: safeHost,
      port: 6742,
      error: '端口号须为 1 至 65535 之间的整数（默认 6742）',
    };
  }
  return { ok: true, host: safeHost, port: numPort, error: null };
}

export function normalizeOpenRgbController(ctrl = {}) {
  const index = Number.isInteger(Number(ctrl.index)) ? Number(ctrl.index) : 0;
  const ledCount = Math.max(1, Number(ctrl.ledCount) || 1);
  const category = ctrl.category || 'strip';
  const typeLabel = ctrl.typeLabel || FALLBACK_TYPE_LABELS[category] || 'RGB 设备';
  const zones = Array.isArray(ctrl.zones)
    ? ctrl.zones.map((z, zIdx) => ({
        index: Number.isInteger(z?.index) ? z.index : zIdx,
        name: String(z?.name || `Zone ${zIdx + 1}`),
        type: Number.isFinite(Number(z?.type)) ? Number(z.type) : 1,
        typeLabel: z?.typeLabel || (z?.type === 2 ? 'Matrix' : z?.type === 1 ? 'Linear' : 'Single'),
        ledCount: Math.max(0, Number(z?.ledCount) || 0),
        startLedIndex: Math.max(0, Number(z?.startLedIndex) || 0),
      }))
    : [];
  const directModeSupported = Boolean(
    ctrl.directModeSupported || (Number.isInteger(ctrl.directModeIndex) && ctrl.directModeIndex >= 0)
  );
  const protocolLabel = `OpenRGB SDK · ${ledCount} LED${zones.length > 0 ? ` · ${zones.length} 区域` : ''}`;
  return {
    index,
    deviceKey: `openrgb:${index}`,
    name: ctrl.name || `OpenRGB #${index}`,
    vendor: ctrl.vendor || 'OpenRGB',
    type: Number.isFinite(Number(ctrl.type)) ? Number(ctrl.type) : 4,
    typeLabel,
    category,
    ledCount,
    zones,
    directModeSupported,
    matrixMap: ctrl.matrixMap || null,
    protocolLabel,
  };
}

export function resolveOpenRgbBridgeHint(state = getOpenRgbBridgeState()) {
  const connected = Boolean(state?.connected);
  const controllers = Array.isArray(state?.controllers) ? state.controllers : [];
  const host = state?.host || '127.0.0.1';
  const port = state?.port || 6742;
  const lastError = state?.lastError ? String(state.lastError) : '';

  if (connected && controllers.length > 0) {
    return {
      status: 'connected',
      headline: `已连接 OpenRGB (${host}:${port})`,
      detail: `已发现 ${controllers.length} 台机箱/桌面硬件，可直接拖拽至 2D 画布参与联动。`,
      showConflictTips: false,
      conflictTips: CONFLICT_TIPS,
    };
  }
  if (connected && controllers.length === 0) {
    return {
      status: 'connected_empty',
      headline: '已连接 OpenRGB，但未枚举到任何 RGB 设备',
      detail: '通常是因为厂商灯控驻留服务占用了主板 SMBus/I2C 总线，或 OpenRGB 未使用管理员权限完成首次硬件扫描。',
      showConflictTips: true,
      conflictTips: CONFLICT_TIPS,
    };
  }
  if (lastError) {
    const isRefusedOrTimeout = /ECONNREFUSED|超时|timeout|refused/i.test(lastError);
    if (isRefusedOrTimeout && state?.env?.checked && !state.env.installed) {
      return {
        status: 'error',
        headline: '未检测到本机 OpenRGB，可一键拉取官方版',
        detail: `软件本体零内置。点击下方「一键下载官方 v${state.env.recommendedVersion || '1.1'}」将从官网拉取便携版至软件同目录，或直接关联电脑中已有的 OpenRGB.exe。`,
        showConflictTips: true,
        conflictTips: CONFLICT_TIPS,
      };
    }
    if (isRefusedOrTimeout && state?.env?.installed) {
      return {
        status: 'error',
        headline: 'OpenRGB 服务尚未启动',
        detail: `已检测到本机 OpenRGB，点击下方「启动服务并连接」即可自动在后台开启 SDK Server (${host}:${port}) 并连接。`,
        showConflictTips: true,
        conflictTips: CONFLICT_TIPS,
      };
    }
    return {
      status: 'error',
      headline: '无法连接到 OpenRGB SDK Server',
      detail: isRefusedOrTimeout
        ? `请确认已启动 OpenRGB，并在 SDK Server 页点击 Start Server（默认 ${host}:${port}）。`
        : lastError,
      showConflictTips: true,
      conflictTips: CONFLICT_TIPS,
    };
  }
  if (state?.env?.checked && !state.env.installed) {
    return {
      status: 'disconnected',
      headline: '未检测到本机 OpenRGB，可一键拉取官方版',
      detail: `软件本体零内置。点击下方「一键下载官方 v${state.env.recommendedVersion || '1.1'}」将从官网拉取便携版至软件同目录，或直接关联电脑中已有的 OpenRGB.exe。`,
      showConflictTips: true,
      conflictTips: CONFLICT_TIPS,
    };
  }
  if (state?.env?.installed) {
    return {
      status: 'disconnected',
      headline: 'OpenRGB 已就绪，等待启动服务',
      detail: `点击下方「启动服务并连接」即可在后台自动开启 SDK Server (${host}:${port})，无需手动切换页面点 Start Server。`,
      showConflictTips: true,
      conflictTips: CONFLICT_TIPS,
    };
  }
  return {
    status: 'disconnected',
    headline: '未连接本机 OpenRGB SDK Server',
    detail: `安装并启动 OpenRGB 并打开 SDK Server（默认 ${host}:${port}），即可自动发现主板 / 内存 / 显卡 / 水冷 / 风扇并投射至 2D 画布。`,
    showConflictTips: true,
    conflictTips: CONFLICT_TIPS,
  };
}

const DEFAULT_DOWNLOAD_STATE = Object.freeze({
  phase: 'idle',
  percent: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  version: '',
  error: null,
});

let envState = {
  checked: false,
  installed: false,
  exePath: null,
  installDir: null,
  source: null,
  storageLocation: null,
  managedDir: null,
  installedVersion: null,
  recommendedVersion: '1.1',
  officialUrl: 'https://openrgb.org/releases.html',
  downloadState: { ...DEFAULT_DOWNLOAD_STATE },
};

let bridgeState = {
  connected: false,
  host: '127.0.0.1',
  port: 6742,
  controllers: [],
  lastError: null,
};

const registeredKeys = new Set();
const customModeInitialized = new Set();
const listeners = new Set();
let autoReconnectAttempted = false;
let progressSubscribed = false;

function ensureDownloadProgressListener() {
  if (progressSubscribed) return;
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.onOpenRgbDownloadProgress === 'function') {
    progressSubscribed = true;
    api.onOpenRgbDownloadProgress((nextDl) => {
      if (!nextDl || typeof nextDl !== 'object') return;
      envState = {
        ...envState,
        downloadState: { ...envState.downloadState, ...nextDl },
      };
      emit();
    });
  }
}

function applyEnvPayload(payload) {
  if (!payload || typeof payload !== 'object') return;
  envState = {
    ...envState,
    checked: true,
    installed: Boolean(payload.installed),
    exePath: payload.exePath || null,
    installDir: payload.installDir || null,
    source: payload.source || null,
    storageLocation: payload.storageLocation || null,
    managedDir: payload.managedDir || null,
    installedVersion: payload.installedVersion || null,
    recommendedVersion: payload.recommendedVersion || envState.recommendedVersion || '1.1',
    officialUrl: payload.officialUrl || envState.officialUrl || 'https://openrgb.org/releases.html',
    downloadState: payload.downloadState
      ? { ...envState.downloadState, ...payload.downloadState }
      : envState.downloadState,
  };
}

function emit() {
  const snap = getOpenRgbBridgeState();
  for (const fn of [...listeners]) {
    try {
      fn(snap);
    } catch {
      // isolate subscriber error
    }
  }
}

function clearRegisteredControllers() {
  for (const key of registeredKeys) {
    try {
      capabilityBus.unregisterDevice(key);
    } catch {
      // ignore
    }
  }
  registeredKeys.clear();
  customModeInitialized.clear();
  rgbSyncEngine.syncExternalDeviceCatalog([]);
}

function registerControllers(controllers = []) {
  clearRegisteredControllers();
  const catalogEntries = [];

  for (const rawCtrl of controllers) {
    const ctrl = normalizeOpenRgbController(rawCtrl);
    const { deviceKey, ledCount, category } = ctrl;
    registeredKeys.add(deviceKey);

    catalogEntries.push({
      deviceKey,
      name: ctrl.name,
      brand: ctrl.vendor,
      category,
      connected: true,
      layoutKey: category,
      sideLightCount: 0,
      matrixMap: ctrl.matrixMap,
      zones: ctrl.zones,
      openRgbType: ctrl.type,
      openRgbTypeLabel: ctrl.typeLabel,
      directModeSupported: ctrl.directModeSupported,
      protocolLabel: ctrl.protocolLabel,
    });

    capabilityBus.registerDeviceCapabilities(deviceKey, {
      [RGB_SYNC_CAPABILITY_ID]: {
        getMatrixMeta: () => ({
          vendor: ctrl.vendor,
          rows: ctrl.matrixMap?.rows || (category === 'fan' || category === 'cooler' ? 4 : category === 'ram' ? ledCount : 1),
          cols: ctrl.matrixMap?.cols || (category === 'ram' ? 1 : ledCount),
          keyCount: ledCount,
          category,
          layoutKey: category,
          matrixMap: ctrl.matrixMap,
          zones: ctrl.zones,
          openRgbType: ctrl.type,
          openRgbTypeLabel: ctrl.typeLabel,
          directModeSupported: ctrl.directModeSupported,
          recommendedMaxFps: 24,
        }),
        writeLiveRgbFrame: async (rgbUint8Array) => {
          const api = typeof window !== 'undefined' ? window.electronAPI : null;
          if (!api?.openRgbUpdateLeds) return;
          if (!customModeInitialized.has(ctrl.index)) {
            customModeInitialized.add(ctrl.index);
            try {
              if (typeof api.openRgbSetDirectMode === 'function') {
                await api.openRgbSetDirectMode(ctrl.index);
              } else {
                await api.openRgbSetCustomMode?.(ctrl.index);
              }
            } catch {
              // ignore
            }
          }
          await api.openRgbUpdateLeds({
            deviceIndex: ctrl.index,
            rgb: Array.from(rgbUint8Array),
          });
        },
        restoreHardwareLighting: async () => {
          customModeInitialized.delete(ctrl.index);
          return { restored: true };
        },
      },
    });
  }

  rgbSyncEngine.syncExternalDeviceCatalog(catalogEntries);
}

export function getOpenRgbBridgeState() {
  return {
    ...bridgeState,
    controllers: bridgeState.controllers.map((c) => ({ ...c })),
    env: {
      ...envState,
      downloadState: { ...envState.downloadState },
    },
  };
}

export async function refreshOpenRgbEnv() {
  ensureDownloadProgressListener();
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbEnvStatus !== 'function') {
    envState = {
      ...envState,
      checked: true,
    };
    emit();
    return getOpenRgbBridgeState().env;
  }
  try {
    const res = await api.openRgbEnvStatus();
    if (res?.ok !== false) {
      applyEnvPayload(res);
      emit();
    }
  } catch {
    envState = { ...envState, checked: true };
    emit();
  }
  return getOpenRgbBridgeState().env;
}

export async function downloadOpenRgbRuntime() {
  ensureDownloadProgressListener();
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbDownloadInstall !== 'function') {
    throw new Error('当前环境不支持桌面端自动下载 OpenRGB，请点击「打开官网下载」手动获取');
  }
  envState = {
    ...envState,
    downloadState: {
      phase: 'downloading',
      percent: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      version: envState.recommendedVersion || '1.1',
      error: null,
    },
  };
  emit();
  const res = await api.openRgbDownloadInstall();
  if (res?.env) {
    applyEnvPayload(res.env);
  }
  if (!res?.ok) {
    const msg = res?.error || '自动下载 OpenRGB 失败';
    envState = {
      ...envState,
      downloadState: { ...envState.downloadState, phase: 'error', error: msg },
    };
    emit();
    throw new Error(msg);
  }
  envState = {
    ...envState,
    downloadState: {
      ...envState.downloadState,
      phase: 'ready',
      percent: 100,
      error: null,
    },
  };
  emit();
  return res;
}

export async function launchAndConnectOpenRgb({ host = '127.0.0.1', port = 6742, asAdmin = false } = {}) {
  const endpoint = validateOpenRgbEndpoint(host, port);
  if (!endpoint.ok) {
    throw new Error(endpoint.error);
  }
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbLaunchServer !== 'function') {
    throw new Error('当前环境不支持自动拉起 OpenRGB，请在桌面客户端内使用');
  }
  const launchRes = await api.openRgbLaunchServer({
    port: endpoint.port,
    asAdmin: Boolean(asAdmin),
    minimized: true,
  });
  if (!launchRes?.ok) {
    const err = new Error(launchRes?.error || '启动 OpenRGB 失败');
    if (launchRes?.needsInstall) err.needsInstall = true;
    throw err;
  }
  if (launchRes.env) {
    applyEnvPayload(launchRes.env);
    emit();
  }

  // 等待 OpenRGB 初始化并开启 TCP SDK Server，最多轮询 8 次
  await new Promise((resolve) => setTimeout(resolve, 700));
  let lastErr = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      return await connectOpenRgb({ host: endpoint.host, port: endpoint.port });
    } catch (err) {
      lastErr = err;
      if (attempt < 7) {
        await new Promise((resolve) => setTimeout(resolve, 900));
      }
    }
  }
  throw new Error(
    `OpenRGB 已启动，但端口 ${endpoint.port} 尚未响应，请确认其 SDK Server 页已开启 Start Server 后点击重试。${lastErr?.message ? ` (${lastErr.message})` : ''}`
  );
}

export async function pickLocalOpenRgbExe() {
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbPickExe !== 'function') {
    throw new Error('当前环境不支持选择本地程序');
  }
  const res = await api.openRgbPickExe();
  if (res?.env) {
    applyEnvPayload(res.env);
    emit();
  }
  if (!res?.ok) {
    throw new Error(res?.error || '所选文件无效');
  }
  return res;
}

export async function openOpenRgbOfficialPage() {
  const url = envState.officialUrl || 'https://openrgb.org/releases.html';
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbOpenOfficialPage === 'function') {
    return api.openRgbOpenOfficialPage();
  }
  if (typeof api?.openExternalUrl === 'function') {
    return api.openExternalUrl(url);
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return { ok: true, url };
}

export async function openOpenRgbInstallFolder() {
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbOpenFolder !== 'function') {
    return { ok: false, error: '当前环境不支持打开本地目录' };
  }
  return api.openRgbOpenFolder();
}

export async function removeOpenRgbRuntime({ clearCustomOnly = false } = {}) {
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.openRgbRemoveRuntime !== 'function') {
    return { ok: false, error: '当前环境不支持移除 OpenRGB 运行包' };
  }
  if (bridgeState.connected) {
    await disconnectOpenRgb();
  }
  const res = await api.openRgbRemoveRuntime({ clearCustomOnly: Boolean(clearCustomOnly) });
  if (res?.env) {
    applyEnvPayload(res.env);
  }
  envState = {
    ...envState,
    downloadState: { ...DEFAULT_DOWNLOAD_STATE },
  };
  emit();
  return res;
}

export function subscribeOpenRgbBridge(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function connectOpenRgb({ host = '127.0.0.1', port = 6742 } = {}) {
  const endpoint = validateOpenRgbEndpoint(host, port);
  if (!endpoint.ok) {
    bridgeState = {
      ...bridgeState,
      connected: false,
      controllers: [],
      lastError: endpoint.error,
    };
    clearRegisteredControllers();
    emit();
    throw new Error(endpoint.error);
  }
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (!api?.openRgbConnect) {
    const msg = '当前环境不支持桌面 OpenRGB TCP 桥接（请在 OpenFlux Hub 客户端内使用）';
    bridgeState = {
      ...bridgeState,
      connected: false,
      controllers: [],
      lastError: msg,
    };
    clearRegisteredControllers();
    emit();
    throw new Error(msg);
  }
  const res = await api.openRgbConnect({ host: endpoint.host, port: endpoint.port });
  if (!res?.ok) {
    bridgeState = {
      ...bridgeState,
      connected: false,
      controllers: [],
      lastError: res?.error || '连接 OpenRGB 失败',
    };
    clearRegisteredControllers();
    emit();
    throw new Error(bridgeState.lastError);
  }
  const controllers = Array.isArray(res.controllers)
    ? res.controllers.map((c) => normalizeOpenRgbController(c))
    : [];
  bridgeState = {
    connected: true,
    host: res.host || endpoint.host,
    port: res.port || endpoint.port,
    controllers,
    lastError: null,
  };
  registerControllers(controllers);
  try {
    window.localStorage?.setItem(AUTOCONNECT_KEY, JSON.stringify({ enabled: true, host: bridgeState.host, port: bridgeState.port }));
  } catch {
    // ignore storage errors
  }
  emit();
  return getOpenRgbBridgeState();
}

export async function disconnectOpenRgb() {
  try {
    window.localStorage?.removeItem(AUTOCONNECT_KEY);
  } catch {
    // ignore storage errors
  }
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (api?.openRgbDisconnect) {
    try {
      await api.openRgbDisconnect();
    } catch {
      // ignore
    }
  }
  bridgeState = {
    ...bridgeState,
    connected: false,
    controllers: [],
    lastError: null,
  };
  clearRegisteredControllers();
  emit();
  return getOpenRgbBridgeState();
}

export async function tryAutoReconnectOpenRgb() {
  if (bridgeState.connected || autoReconnectAttempted) return false;
  autoReconnectAttempted = true;
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage?.getItem(AUTOCONNECT_KEY) : null;
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved?.enabled) return false;
    await connectOpenRgb({ host: saved.host || '127.0.0.1', port: Number(saved.port) || 6742 });
    return true;
  } catch {
    return false;
  }
}
