/**
 * 迈从 (MCHOSE) 鼠标设备扩展模块 (SDK v1)
 *
 * 支持：
 * - 主设备：MS-NewV3 无线/有线双模鼠标（A5 V3 Ultra+ 等，VID=0x3837 + UP=0xFF01 且 outputReports 含 reportId=0x4D）-> role: 'primary'
 * - 伴随配件：MagDock 磁吸灯效底座（0x3837:0x1012, UP=0xFF00）-> role: 'companion'（不占首页独立卡片，挂载至主设备工作区）
 *
 * 隔离红线与硬件真实性铁律：
 * - 严禁误命中迈从键盘（GT 75 等）、K20 GT 音箱（0x3837:0x60C6）与星闪/罗技/VGN 鼠标！
 * - 使用 buildStableDeviceKey 规避 "0123456789" 硬编码占位 SN 碰撞。
 * - 真机未读到 0x0900 合法电量前 batteryPercent 必须严格为 null，仅 mockDevices 保留 84。
 */

import React from 'react';
import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';
import {
  MchoseMouseProtocol,
  getOrCreateMouseProtocol,
  disposeMouseProtocol,
  isLiveWebHidDevice,
} from './protocol/MchoseMouseProtocol.js';
import {
  MchoseDockProtocol,
  getOrCreateDockProtocol,
  disposeDockProtocol,
  isLiveDockHidDevice,
} from './protocol/MchoseDockProtocol.js';

export const MCHOSE_VID = 0x3837;
export const MCHOSE_MAGDOCK_PID = 0x1012;
export const MCHOSE_MS_NEW_V3_USAGE_PAGE = 0xff01;
export const MCHOSE_MS_NEW_V3_REPORT_ID = 0x4d;

// MS-NewV3 已知无线接收器与有线鼠标 PID 集合（VID=0x3837）
export const MCHOSE_MS_NEW_V3_PIDS = new Set([
  0x1014, // 8K 通用接收器 (A5 V3 Ultra+ 实测)
  0x1018, // 1K 通用接收器
  0x101c, // K5 V2 接收器
  0x1016, // WCH V7 接收器
  0x101d, // WCH V7 Pro / G3 V3 接收器
  0x4026, // A5 V3 Ultra+ 有线
  0x4034, // A5 V3 Ultra+ (3955)
  0x4042, // A5 V3 Ultra
  0x4035, // A5 V3 Pro
  0x403b, // K7 V2 Pro
  0x4027, // K7 V2 Pro+
  0x403c, // K7 V2 Ultra
  0x4028, // K7 V2 Ultra+
  0x4030, // A7 V3
  0x4031, // A7 V3 Pro
  0x4032, // A7 V3 Pro+
  0x403d, // A7 V3 Ultra
  0x4033, // A7 V3 Ultra+
  0x403a, // A7 V3 X
  0x403f, // A7 Magnetic
  0x4040, // K5 V2
  0x4037, // K5 V2 Pro
  0x4038, // K5 V2 Ultra
  0x4036, // R7 Ultra
  0x402a, // V7
  0x403e, // V7 Pro
  0x4029, // G3 V3
  0x4041, // G3 S
]);

const MCHOSE_WIRELESS_MOUSE_RECEIVER_PIDS = new Set([0x1014, 0x1018, 0x101c, 0x1016, 0x101d]);

// 强制排除的同 VID 非鼠标 PID（键盘与音箱）
const MCHOSE_EXCLUDED_NON_MOUSE_PIDS = new Set([
  0x60c6, // K20 GT 音箱
  0x302d, // GT 75 键盘
  0x1015, // KB-QHW 键盘接收器
  0x3033, // KB-GLW 键盘接收器
]);

export const manifest = Object.freeze({
  id: 'mchose-mouse',
  type: 'device',
  name: 'MCHOSE 迈从鼠标驱动',
  vendor: 'mchose',
  category: 'mouse',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  hidFilters: Object.freeze([
    { vendorId: MCHOSE_VID, productId: 0x1014, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
    { vendorId: MCHOSE_VID, productId: 0x4026, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
    { vendorId: MCHOSE_VID, productId: 0x1018, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
    { vendorId: MCHOSE_VID, productId: 0x4034, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
    { vendorId: MCHOSE_VID, productId: 0x4042, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
    { vendorId: MCHOSE_VID, productId: 0x4035, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
    { vendorId: MCHOSE_VID, usagePage: MCHOSE_MS_NEW_V3_USAGE_PAGE },
  ]),
  companionFilters: Object.freeze([
    { vendorId: MCHOSE_VID, productId: MCHOSE_MAGDOCK_PID, usagePage: 0xff00, role: 'dock' },
  ]),
  // 鼠标与磁吸底座不具备多键矩阵逐帧 GIF 推流能力，仅暴露真实板载槽位与电量能力
  provides: Object.freeze(['cap:profile.slot@1', 'cap:battery.status@1']),
  permissions: Object.freeze(['webhid', 'storage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

function isExcludedNonMousePid(productId) {
  if (MCHOSE_EXCLUDED_NON_MOUSE_PIDS.has(productId)) return true;
  if (productId >= 0x2000 && productId <= 0x3fff) return true; // 键盘 PID 段
  if (productId >= 0x6000 && productId <= 0x60ff) return true; // 音频/音箱 PID 段
  return false;
}

function hasMsNewV3ControlCollection(collections) {
  return collections.some(
    (col) =>
      col &&
      col.usagePage === MCHOSE_MS_NEW_V3_USAGE_PAGE &&
      Array.isArray(col.outputReports) &&
      col.outputReports.some((report) => report && report.reportId === MCHOSE_MS_NEW_V3_REPORT_ID)
  );
}

function hasMagDockCollection(collections) {
  return collections.some((col) => col && col.usagePage === 0xff00);
}

/**
 * 纯同步静态匹配（严禁 async / open / sendReport）
 * @param {HIDDevice} rawDev
 * @returns {{ matched: boolean, role?: 'primary' | 'companion', companionRole?: string, confidence?: number, protocolFamily?: string }}
 */
export function match(rawDev) {
  if (!rawDev || typeof rawDev.vendorId !== 'number' || typeof rawDev.productId !== 'number') {
    return { matched: false };
  }

  const { vendorId, productId, collections } = rawDev;

  // 1. 仅接受迈从主 VID (0x3837)
  if (vendorId !== MCHOSE_VID) {
    return { matched: false };
  }

  if (!Array.isArray(collections) || collections.length === 0) {
    return { matched: false };
  }

  // 2. 伴随配件匹配：MagDock 磁吸灯效底座 (0x3837:0x1012, UP=0xFF00)
  if (productId === MCHOSE_MAGDOCK_PID && hasMagDockCollection(collections)) {
    return {
      matched: true,
      role: 'companion',
      companionRole: 'dock',
      confidence: 0.99,
      protocolFamily: 'magdock',
    };
  }

  // 3. 拦截键盘与 K20 GT 音箱等非鼠标 PID
  if (isExcludedNonMousePid(productId)) {
    return { matched: false };
  }

  // 4. 主设备匹配：MS-NewV3 (UP=0xFF01 且 outputReports 含 reportId=0x4D)
  if (hasMsNewV3ControlCollection(collections)) {
    const knownMouse = MCHOSE_MS_NEW_V3_PIDS.has(productId);
    return {
      matched: true,
      role: 'primary',
      confidence: knownMouse ? 0.99 : 0.92,
      protocolFamily: 'new-v3',
    };
  }

  return { matched: false };
}

function normalizeMouseProductName(name) {
  const cleaned = String(name || '')
    .replace(/^(?:RealTek|YJX-CHIP)\s*/i, '')
    .trim();
  return cleaned || 'MCHOSE A5 V3 Ultra+';
}

function findDockCompanionHidDevice(session = {}) {
  const list = Array.isArray(session.companions) && session.companions.length > 0
    ? session.companions
    : Array.isArray(session?.deviceSummary?.companions)
      ? session.deviceSummary.companions
      : [];
  const dock = list.find(
    (item) =>
      item &&
      (item.productId === MCHOSE_MAGDOCK_PID ||
        item.protocolFamily === 'magdock' ||
        item.companionRole === 'dock')
  );
  return dock?.hidDevice || dock?.rawDevice || null;
}

/**
 * 伴随设备 MagDock 只读轻量握手（带 1200ms 熔断）
 */
export async function probeCompanion(rawDev, _host) {
  const matched = match(rawDev);
  if (!matched.matched || matched.role !== 'companion') return null;

  const dockName = (rawDev.productName || '').trim() || 'MCHOSE MagDock';
  const serialNumber = isPlaceholderSerialNumber(rawDev.serialNumber) ? null : rawDev.serialNumber || null;
  const liveDock = isLiveDockHidDevice(rawDev);
  let dockLighting = null;

  if (liveDock) {
    const protocol = getOrCreateDockProtocol(rawDev, { timeoutMs: 1200 });
    try {
      dockLighting = await protocol.readGlobalInfo({ timeoutMs: 1200 });
    } catch {
      dockLighting = null;
    }
  }

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'dock',
      protocolFamily: 'magdock',
      vendorId: rawDev.vendorId,
      productId: rawDev.productId,
      productName: dockName,
    }),
    extensionId: manifest.id,
    vendorName: 'MCHOSE',
    displayName: dockName,
    category: 'dock',
    role: 'companion',
    companionRole: 'dock',
    protocolFamily: 'magdock',
    vendorId: rawDev.vendorId,
    productId: rawDev.productId,
    serialNumber,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    dockLighting,
    hidDevice: liveDock ? rawDev : null,
    capabilities: [],
  };
}

/**
 * 只读轻量握手摘要（使用 buildStableDeviceKey 规避 "0123456789" 占位 SN 碰撞）
 * 严格遵守硬件真实性铁律：未读到 0x0900 合法电量前 batteryPercent 必须为 null！
 * @param {HIDDevice} rawDev
 * @param {object} host
 */
export async function probe(rawDev, host) {
  const matched = match(rawDev);
  if (!matched.matched) return null;

  if (matched.role === 'companion') {
    return probeCompanion(rawDev, host);
  }

  const vendorId = rawDev.vendorId;
  const productId = rawDev.productId;
  const serialNumber = isPlaceholderSerialNumber(rawDev.serialNumber) ? null : rawDev.serialNumber || null;
  const displayName = normalizeMouseProductName(rawDev.productName);
  const isWirelessReceiver = MCHOSE_WIRELESS_MOUSE_RECEIVER_PIDS.has(productId);
  const liveHandle = isLiveWebHidDevice(rawDev);

  // 硬件真实性铁律：默认电量严格为 null，仅读到真实 0x0900 报文后才填入
  let batteryPercent = null;
  let charging = false;
  let connectionMode = isWirelessReceiver ? '2.4g' : 'wired';
  let maxConfigNum = 4;
  let activeProfile = 0;
  let pollingRate = null;
  let dpiStages = null;
  let activeDpiIndex = null;
  let protocolVerified = false;

  if (liveHandle) {
    const protocol = getOrCreateMouseProtocol(rawDev, { timeoutMs: 1500 });
    try {
      const handshake = await protocol.probeHandshake({
        timeoutMs: 1500,
        readPerformance: true,
        readDpi: true,
      });
      protocolVerified = Boolean(handshake?.verified);
      if (typeof handshake?.batteryPercent === 'number' && handshake.batteryPercent > 0) {
        batteryPercent = Math.min(100, handshake.batteryPercent);
      } else {
        batteryPercent = null;
      }
      charging = Boolean(handshake?.isCharging);
      if (handshake?.connectionMode) {
        connectionMode = handshake.connectionMode;
      }
      if (typeof handshake?.maxConfigNum === 'number' && handshake.maxConfigNum > 0) {
        maxConfigNum = handshake.maxConfigNum;
      }
      if (typeof handshake?.activeProfile === 'number') {
        activeProfile = handshake.activeProfile;
      }
      if (handshake?.performance) {
        pollingRate = handshake.performance.pollingRateHz;
      }
      if (handshake?.dpi) {
        dpiStages = handshake.dpi.values;
        activeDpiIndex = handshake.dpi.activeIndex;
      }
    } catch {
      // 超时或读取失败时严格保持 batteryPercent: null
      batteryPercent = null;
      protocolVerified = false;
    }
  } else if (typeof rawDev.batteryPercent === 'number') {
    batteryPercent = rawDev.batteryPercent;
    charging = Boolean(rawDev.charging);
  }

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily: matched.protocolFamily,
      vendorId,
      productId,
      productName: displayName,
    }),
    extensionId: manifest.id,
    vendorName: 'MCHOSE',
    displayName,
    category: 'mouse',
    role: 'primary',
    protocolFamily: matched.protocolFamily,
    vendorId,
    productId,
    serialNumber,
    connected: true,
    connectionMode,
    hasBattery: true,
    batteryPercent,
    charging,
    maxPollingRate: 8000,
    maxConfigNum,
    activeProfile,
    pollingRate,
    dpiStages,
    activeDpiIndex,
    protocolVerified,
    hidDevice: liveHandle ? rawDev : null,
    layoutLabel: '6键 · PAW3950',
    capabilities: [...manifest.provides],
  };
}

/**
 * 能力总线提供者工厂：暴露 cap:profile.slot@1 / cap:battery.status@1
 * @param {object} session
 * @param {object} _host
 */
export function createCapabilityProviders(session = {}, _host) {
  const slotCount = Math.max(1, Math.min(4, Number(session?.deviceSummary?.maxConfigNum) || 3));
  const slots = Array.from({ length: slotCount }, (_, idx) => ({
    index: idx,
    name: `板载配置 ${idx + 1}`,
  }));

  const hidDevice =
    session?.hidDevice ||
    session?.rawDevice ||
    session?.deviceSummary?.hidDevice ||
    session?.deviceSummary?.rawDevice ||
    null;
  const isLive = isLiveWebHidDevice(hidDevice) && !session?.deviceSummary?.isMock;

  const getMouseProtocol = () => (isLive ? getOrCreateMouseProtocol(hidDevice) : null);

  let activeSlot = Number.isInteger(session.initialSlot)
    ? session.initialSlot
    : Number.isInteger(session?.deviceSummary?.activeProfile)
      ? session.deviceSummary.activeProfile
      : 0;

  let batteryState = {
    percent: typeof session?.deviceSummary?.batteryPercent === 'number' ? session.deviceSummary.batteryPercent : null,
    charging: Boolean(session?.deviceSummary?.charging),
    connectionMode: session?.deviceSummary?.connectionMode || '2.4g',
  };
  const batteryListeners = new Set();

  const companions = Array.isArray(session?.companions)
    ? session.companions
    : Array.isArray(session?.deviceSummary?.companions)
      ? session.deviceSummary.companions
      : [];
  const dockCompanion = companions.find(
    (c) => c && (c.companionRole === 'dock' || c.productId === MCHOSE_MAGDOCK_PID)
  );
  const dockHid = dockCompanion?.hidDevice || dockCompanion?.rawDevice || null;
  const liveDock = dockHid && isLiveDockHidDevice(dockHid) && !session?.deviceSummary?.isMock;
  let lastDockRgb = null;
  let savedDockLighting = null;

  const providers = {
    'cap:profile.slot@1': {
      getSlots: async () => slots.map((s) => ({ ...s })),
      getActiveSlot: async () => activeSlot,
      switchSlot: async (slotIndex) => {
        const nextIndex = Math.max(0, Math.min(slots.length - 1, Number(slotIndex) || 0));
        const protocol = getMouseProtocol();
        if (protocol) {
          await protocol.switchProfileSlot(nextIndex);
        }
        activeSlot = nextIndex;
        if (typeof session.onSwitchSlot === 'function') {
          await session.onSwitchSlot(nextIndex);
        }
        return activeSlot;
      },
    },
    'cap:battery.status@1': {
      getBattery: async () => {
        const protocol = getMouseProtocol();
        if (protocol) {
          try {
            const liveStatus = await protocol.readBatteryStatus();
            batteryState = {
              percent: liveStatus.percent,
              charging: liveStatus.charging,
              connectionMode: liveStatus.connectionMode || batteryState.connectionMode,
            };
          } catch {
            // 读取失败保留真实状态（未读到则为 null）
          }
        }
        return { ...batteryState };
      },
      onBatteryChange: (cb) => {
        if (typeof cb !== 'function') return () => {};
        batteryListeners.add(cb);
        const protocol = getMouseProtocol();
        let unsubMonitor = null;
        if (protocol) {
          unsubMonitor = protocol.onMonitor((evt) => {
            if (evt.hasBattery || evt.hasCharge) {
              batteryState = {
                ...batteryState,
                percent: evt.hasBattery ? (evt.isOffline ? null : evt.batteryPercent) : batteryState.percent,
                charging: evt.hasCharge && evt.isCharging !== null ? evt.isCharging : batteryState.charging,
              };
              cb({ ...batteryState });
            }
          });
        }
        return () => {
          batteryListeners.delete(cb);
          if (typeof unsubMonitor === 'function') unsubMonitor();
        };
      },
    },
  };

  if (dockCompanion && liveDock) {
    providers['cap:rgb.live-frame@1'] = {
      getMatrixMeta: () => ({
        vendor: 'MCHOSE',
        category: 'dock',
        layoutKey: 'dock',
        rows: 3,
        cols: 4,
        keyCount: 12,
        sideLightCount: 0,
        recommendedMaxFps: 15,
      }),
      writeLiveRgbFrame: async (rgbUint8Array) => {
        if (!(rgbUint8Array instanceof Uint8Array) || rgbUint8Array.length < 3) return;
        const dockProto = getOrCreateDockProtocol(dockHid);
        if (!dockProto) return;
        if (!savedDockLighting) {
          savedDockLighting = dockCompanion.dockLighting
            ? { ...dockCompanion.dockLighting }
            : { enabled: true, mode: 'streamer', brightnessPercent: 80, speed: 3, rgb: [64, 158, 255] };
        }
        const count = Math.floor(rgbUint8Array.length / 3);
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let i = 0; i < count; i += 1) {
          sr += rgbUint8Array[i * 3];
          sg += rgbUint8Array[i * 3 + 1];
          sb += rgbUint8Array[i * 3 + 2];
        }
        const r = Math.round(sr / count);
        const g = Math.round(sg / count);
        const b = Math.round(sb / count);
        if (
          lastDockRgb &&
          Math.abs(r - lastDockRgb[0]) < 3 &&
          Math.abs(g - lastDockRgb[1]) < 3 &&
          Math.abs(b - lastDockRgb[2]) < 3
        ) {
          return;
        }
        lastDockRgb = [r, g, b];
        const brightnessPercent = Math.max(20, Math.min(100, Math.round((Math.max(r, g, b) / 255) * 100)));
        await dockProto.setLighting({
          enabled: true,
          mode: 'static',
          brightnessPercent,
          rgb: [r, g, b],
        });
      },
      restoreHardwareLighting: async () => {
        const dockProto = getOrCreateDockProtocol(dockHid);
        if (dockProto && savedDockLighting) {
          await dockProto.setLighting({
            enabled: savedDockLighting.enabled !== false,
            mode: savedDockLighting.modeKey || savedDockLighting.mode || 'streamer',
            brightnessPercent: savedDockLighting.brightnessPercent ?? 80,
            speed: savedDockLighting.speed ?? 3,
            rgb: savedDockLighting.rgb || [64, 158, 255],
          });
        }
        lastDockRgb = null;
        savedDockLighting = null;
        return { restored: true };
      },
    };
  }

  return providers;
}

// 使用 React.lazy + Suspense 封装 JSX 工作区，确保 Node 单元测试可直接导入本文件
const LazyMchoseMouseWorkspace = React.lazy(() => import('./MchoseMouseWorkspace.jsx'));

export function WorkspaceComponent(props) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazyMchoseMouseWorkspace, props)
  );
}

export async function dispose(session) {
  const hidDevice =
    session?.hidDevice ||
    session?.rawDevice ||
    session?.deviceSummary?.hidDevice ||
    session?.deviceSummary?.rawDevice ||
    null;
  if (hidDevice) {
    disposeMouseProtocol(hidDevice);
  }
  const dockHidDevice = findDockCompanionHidDevice(session);
  if (dockHidDevice) {
    disposeDockProtocol(dockHidDevice);
  }
}

/**
 * 脱敏模拟设备列表（MCHOSE A5 V3 Ultra+ 无线双模鼠标 + MagDock 伴随磁吸底座）
 * 注：仅模拟预览数据保留演示电量 84，真机未读到 0x0900 前严格为 null。
 */
export const mockDevices = Object.freeze([
  Object.freeze({
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'mouse',
      protocolFamily: 'new-v3',
      vendorId: MCHOSE_VID,
      productId: 0x1014,
      productName: 'MCHOSE A5 V3 Ultra+',
    }),
    extensionId: manifest.id,
    vendorName: 'MCHOSE',
    displayName: 'MCHOSE A5 V3 Ultra+',
    category: 'mouse',
    role: 'primary',
    protocolFamily: 'new-v3',
    vendorId: MCHOSE_VID,
    productId: 0x1014,
    serialNumber: null,
    connected: true,
    connectionMode: '2.4g',
    hasBattery: true,
    batteryPercent: 84,
    charging: false,
    maxPollingRate: 8000,
    layoutLabel: '6键 · PAW3950',
    cardVisual: Object.freeze({
      type: 'svg',
      variant: 'mchose-a5-v3-ultra-plus',
    }),
    capabilities: Object.freeze(['cap:profile.slot@1', 'cap:battery.status@1']),
    companions: Object.freeze([
      Object.freeze({
        deviceKey: buildStableDeviceKey({
          extensionId: manifest.id,
          category: 'dock',
          protocolFamily: 'magdock',
          vendorId: MCHOSE_VID,
          productId: MCHOSE_MAGDOCK_PID,
          productName: 'MCHOSE MagDock',
        }),
        extensionId: manifest.id,
        vendorName: 'MCHOSE',
        displayName: 'MCHOSE MagDock',
        category: 'dock',
        role: 'companion',
        companionRole: 'dock',
        protocolFamily: 'magdock',
        vendorId: MCHOSE_VID,
        productId: MCHOSE_MAGDOCK_PID,
        connected: true,
        hasBattery: false,
        batteryPercent: null,
      }),
    ]),
    isMock: true,
  }),
]);

const mchoseMouseModule = {
  manifest,
  match,
  probe,
  probeCompanion,
  createCapabilityProviders,
  WorkspaceComponent,
  preloadWorkspace: () => {
    void import('./MchoseMouseWorkspace.jsx').catch(() => {});
  },
  dispose,
  mockDevices,
};

export default mchoseMouseModule;
