/**
 * VIA / Vial 客制化键盘设备扩展模块 (SDK v1 · v0.4.0)
 *
 * 定位：
 * - 模式 B（standalone-driver）：独立提供只读 Raw HID 握手、矩阵键码预览与 QMK RGB Matrix 状态查询
 * - 零重叠隔离：显式排除 SparkLink (0x1CA6)、MCHOSE (0x3837)、Logitech (0x046D) 与 VGN (0x391D)
 * - 可选商店包（defaultInstalled: false），绝不干扰既有星闪与迈从设备
 */

import React from 'react';
import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';
import { VIA_USAGE, VIA_USAGE_PAGE, isLiveViaHidDevice } from './protocol/ViaTransport.js';
import { disposeViaProtocol, getOrCreateViaProtocol } from './protocol/ViaProtocol.js';

const EXCLUDED_VIDS = new Set([
  0x1ca6, // SparkLink
  0x3837, // MCHOSE
  0x046d, // Logitech
  0x391d, // VGN
]);

export const manifest = Object.freeze({
  id: 'via-keyboard',
  type: 'device',
  supportMode: 'full-driver',
  name: 'VIA / Vial 客制化键盘驱动',
  vendor: 'via',
  category: 'keyboard',
  version: '0.4.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  hidFilters: Object.freeze([{ usagePage: VIA_USAGE_PAGE, usage: VIA_USAGE }]),
  companionFilters: Object.freeze([]),
  provides: Object.freeze(['cap:rgb.live-frame@1']),
  permissions: Object.freeze(['webhid', 'storage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

function hasViaRawHidCollection(collections) {
  return (
    Array.isArray(collections) &&
    collections.some(
      (col) => col && col.usagePage === VIA_USAGE_PAGE && col.usage === VIA_USAGE
    )
  );
}

/**
 * 纯同步静态匹配（严禁 async / open / sendReport）
 */
export function match(rawDev) {
  if (!rawDev || typeof rawDev.vendorId !== 'number' || typeof rawDev.productId !== 'number') {
    return { matched: false };
  }
  if (EXCLUDED_VIDS.has(rawDev.vendorId)) {
    return { matched: false };
  }
  if (!hasViaRawHidCollection(rawDev.collections)) {
    return { matched: false };
  }
  return {
    matched: true,
    role: 'primary',
    confidence: 0.9,
    protocolFamily: 'via',
  };
}

export async function probe(hidDevice, matchInfo = {}) {
  const vendorId = Number(hidDevice?.vendorId) || 0;
  const productId = Number(hidDevice?.productId) || 0;
  const productName = String(hidDevice?.productName || 'VIA / Vial Keyboard').trim();
  const rawSn = hidDevice?.serialNumber;
  const safeSn = isPlaceholderSerialNumber(rawSn) ? null : String(rawSn).trim();

  let handshake = {
    verified: false,
    protocolFamily: matchInfo.protocolFamily || 'via',
    protocolVersion: 0,
    layerCount: 0,
    macroCount: 0,
    macroBufferSize: 0,
    isVial: false,
    vialProtocol: 0,
    keyboardUidHex: '',
    unlockStatus: { unlocked: false, inProgress: false },
  };

  if (isLiveViaHidDevice(hidDevice)) {
    try {
      const proto = getOrCreateViaProtocol(hidDevice);
      handshake = await proto.probeHandshake();
    } catch {
      // Non-fatal fallback: keep summary so UI can show HID exclusive-lock retry hint
    }
  }

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: handshake.protocolFamily,
      vendorId,
      productId,
      productName,
    }),
    extensionId: manifest.id,
    vendorName: handshake.isVial ? 'Vial' : 'VIA',
    displayName: productName,
    category: 'keyboard',
    role: 'primary',
    protocolFamily: handshake.protocolFamily,
    vendorId,
    productId,
    serialNumber: safeSn,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    hidDevice: isLiveViaHidDevice(hidDevice) ? hidDevice : null,
    capabilities: [...manifest.provides],
    isMock: false,
    ...handshake,
  };
}

export function createCapabilityProviders(session = {}) {
  const hidDevice =
    session?.hidDevice ||
    session?.rawDevice ||
    session?.deviceSummary?.hidDevice ||
    session?.deviceSummary?.rawDevice ||
    null;
  const isLive = isLiveViaHidDevice(hidDevice) && !session?.deviceSummary?.isMock;
  let restoredCount = 0;

  return {
    'cap:rgb.live-frame@1': {
      getMatrixMeta: () => ({
        rows: 5,
        cols: 15,
        keyCount: 75,
        maxFps: 20,
        mode: 'ambient-hsv',
        vendor: 'via',
      }),
      writeLiveRgbFrame: async (rgbUint8Array) => {
        if (!(rgbUint8Array instanceof Uint8Array)) {
          throw new TypeError('writeLiveRgbFrame expects Uint8Array');
        }
        if (isLive) {
          const proto = getOrCreateViaProtocol(hidDevice);
          await proto.writeLiveRgbFrame(rgbUint8Array, { minIntervalMs: 50 });
        }
        if (typeof session.onWriteLiveRgbFrame === 'function') {
          await session.onWriteLiveRgbFrame(rgbUint8Array);
        }
      },
      restoreHardwareLighting: async () => {
        restoredCount += 1;
        if (isLive) {
          const proto = getOrCreateViaProtocol(hidDevice);
          await proto.restoreHardwareLighting();
        }
        if (typeof session.onRestoreHardwareLighting === 'function') {
          await session.onRestoreHardwareLighting();
        }
        return { restored: true, restoredCount };
      },
    },
  };
}

const LazyViaKeyboardWorkspace = React.lazy(() => import('./ViaKeyboardWorkspace.jsx'));

export function WorkspaceComponent(props) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazyViaKeyboardWorkspace, props)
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
    await disposeViaProtocol(hidDevice);
  }
}

export const mockDevices = Object.freeze([
  Object.freeze({
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: 'vial',
      vendorId: 0x2f5a,
      productId: 0x8104,
      productName: 'CustomQMK 75 (Vial Demo)',
    }),
    extensionId: manifest.id,
    vendorName: 'Vial',
    displayName: 'CustomQMK 75 (Vial Demo)',
    category: 'keyboard',
    role: 'primary',
    protocolFamily: 'vial',
    vendorId: 0x2f5a,
    productId: 0x8104,
    serialNumber: null,
    connected: true,
    connectionMode: 'wired',
    connectionLabel: 'USB Raw HID',
    maxPollingRate: 1000,
    hasBattery: false,
    batteryPercent: null,
    layoutLabel: '75% · VIA/Vial Raw HID',
    capabilities: Object.freeze(['cap:rgb.live-frame@1']),
    verified: true,
    isVial: true,
    vialProtocol: 6,
    protocolVersion: 12,
    layerCount: 4,
    macroCount: 16,
    macroBufferSize: 512,
    keyboardUidHex: '4A1B2C3D5E6F7788',
    isMock: true,
  }),
]);

const viaKeyboardModule = {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  dispose,
  mockDevices,
};

export default viaKeyboardModule;
