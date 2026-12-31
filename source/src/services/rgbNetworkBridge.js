/**
 * 局域网灯具与 DDP / E1.31 渲染端桥接服务
 *
 * 支持将 WLED (DDP / E1.31)、Govee 局域网氛围灯与 Yeelight 局域网灯具
 * 作为标准 cap:rgb.live-frame@1 节点接入 2D 神光同步画布。
 */

import { capabilityBus } from '../shell/CapabilityBus.js';
import { RGB_SYNC_CAPABILITY_ID, rgbSyncEngine } from './rgbSyncEngine.js';

export const RGB_NETWORK_STORAGE_KEY = 'openflux_rgb_network_targets_v1';

export const RGB_NETWORK_PROTOCOLS = Object.freeze([
  Object.freeze({ id: 'ddp', label: 'DDP (WLED)', defaultPort: 4048, multiLed: true }),
  Object.freeze({ id: 'e131', label: 'E1.31 / sACN', defaultPort: 5568, multiLed: true }),
  Object.freeze({ id: 'govee', label: 'Govee 局域网', defaultPort: 4003, multiLed: false }),
  Object.freeze({ id: 'yeelight', label: 'Yeelight', defaultPort: 55443, multiLed: false }),
]);

const PRIVATE_IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function isValidPrivateLanIp(host) {
  const s = String(host || '').trim();
  const m = s.match(PRIVATE_IPV4_RE);
  if (!m) return false;
  const octets = m.slice(1).map((n) => Number(n));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

export function validateRgbNetworkTarget(raw = {}) {
  const protoMeta =
    RGB_NETWORK_PROTOCOLS.find((p) => p.id === String(raw.protocol || 'ddp').toLowerCase()) ||
    RGB_NETWORK_PROTOCOLS[0];
  const host = String(raw.host || '').trim();
  if (!isValidPrivateLanIp(host)) {
    return { ok: false, error: '请输入有效的私有局域网或本机 IPv4 地址（如 192.168.1.50）' };
  }
  const rawPort = raw.port === '' || raw.port === undefined || raw.port === null ? protoMeta.defaultPort : Number(raw.port);
  if (!Number.isInteger(rawPort) || rawPort < 1 || rawPort > 65535) {
    return { ok: false, error: '端口号须为 1 至 65535 之间的整数' };
  }
  const ledCount = protoMeta.multiLed
    ? Math.max(1, Math.min(170, Math.round(Number(raw.ledCount) || 30)))
    : 1;
  const universe = Math.max(1, Math.min(63999, Math.round(Number(raw.universe) || 1)));
  const name = String(raw.name || '').trim().slice(0, 32) || `${protoMeta.label} (${host})`;
  return {
    ok: true,
    target: {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `net-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      protocol: protoMeta.id,
      host,
      port: rawPort,
      ledCount,
      universe,
      enabled: raw.enabled !== false,
    },
  };
}

function readStoredTargets() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RGB_NETWORK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out = [];
    for (const item of parsed) {
      const check = validateRgbNetworkTarget(item);
      if (check.ok) out.push(check.target);
    }
    return out;
  } catch {
    return [];
  }
}

function writeStoredTargets(list) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RGB_NETWORK_STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore storage errors
  }
}

let targets = readStoredTargets();
let activeError = null;
const listeners = new Set();
const registeredKeys = new Set();
const inFlightKeys = new Set();

function emit() {
  const snap = getRgbNetworkState();
  for (const fn of [...listeners]) {
    try {
      fn(snap);
    } catch {
      // isolate listener error
    }
  }
}

export function getRgbNetworkState() {
  return {
    targets: targets.map((t) => ({ ...t })),
    activeCount: targets.filter((t) => t.enabled).length,
    lastError: activeError,
  };
}

export function subscribeRgbNetwork(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function syncRgbNetworkDevices() {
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

  const catalogEntries = [];
  for (const tgt of targets) {
    if (!tgt.enabled) continue;
    const deviceKey = `netrgb:${tgt.id}`;
    const protoMeta = RGB_NETWORK_PROTOCOLS.find((p) => p.id === tgt.protocol) || RGB_NETWORK_PROTOCOLS[0];
    registeredKeys.add(deviceKey);
    catalogEntries.push({
      deviceKey,
      name: tgt.name,
      brand: protoMeta.label,
      category: 'strip',
      connected: true,
      layoutKey: 'strip',
      sideLightCount: 0,
      directModeSupported: true,
      protocolLabel: `${protoMeta.label} · ${tgt.host}:${tgt.port}`,
    });

    capabilityBus.registerDeviceCapabilities(deviceKey, {
      [RGB_SYNC_CAPABILITY_ID]: {
        getMatrixMeta: () => ({
          vendor: protoMeta.label,
          rows: 1,
          cols: tgt.ledCount,
          keyCount: tgt.ledCount,
          category: 'strip',
          layoutKey: 'strip',
          directModeSupported: true,
          recommendedMaxFps: tgt.protocol === 'yeelight' || tgt.protocol === 'govee' ? 8 : 24,
        }),
        writeLiveRgbFrame: async (rgbUint8Array) => {
          const api = typeof window !== 'undefined' ? window.electronAPI : null;
          if (!api || typeof api.rgbNetworkSendFrame !== 'function' || inFlightKeys.has(deviceKey)) return;
          inFlightKeys.add(deviceKey);
          try {
            await api.rgbNetworkSendFrame({
              protocol: tgt.protocol,
              host: tgt.host,
              port: tgt.port,
              universe: tgt.universe,
              rgb: Array.from(rgbUint8Array),
            });
          } finally {
            inFlightKeys.delete(deviceKey);
          }
        },
        restoreHardwareLighting: async () => ({ restored: true }),
      },
    });
  }

  if (typeof rgbSyncEngine.setExternalDeviceCatalogBySource === 'function') {
    rgbSyncEngine.setExternalDeviceCatalogBySource('rgb-network', catalogEntries);
  }
  emit();
}

export function addRgbNetworkTarget(raw = {}) {
  const checked = validateRgbNetworkTarget(raw);
  if (!checked.ok) {
    activeError = checked.error;
    emit();
    return checked;
  }
  activeError = null;
  targets = [...targets, checked.target];
  writeStoredTargets(targets);
  syncRgbNetworkDevices();
  return checked;
}

export function removeRgbNetworkTarget(id) {
  const next = targets.filter((t) => t.id !== id);
  if (next.length === targets.length) return false;
  targets = next;
  writeStoredTargets(targets);
  syncRgbNetworkDevices();
  return true;
}

export function toggleRgbNetworkTarget(id, enabled) {
  targets = targets.map((t) => (t.id === id ? { ...t, enabled: Boolean(enabled) } : t));
  writeStoredTargets(targets);
  syncRgbNetworkDevices();
  return true;
}

export function disconnectAllRgbNetwork() {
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
  inFlightKeys.clear();
  if (typeof rgbSyncEngine.setExternalDeviceCatalogBySource === 'function') {
    rgbSyncEngine.setExternalDeviceCatalogBySource('rgb-network', []);
  }
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (api && typeof api.rgbNetworkStopAll === 'function') {
    api.rgbNetworkStopAll().catch?.(() => {});
  }
  emit();
}
