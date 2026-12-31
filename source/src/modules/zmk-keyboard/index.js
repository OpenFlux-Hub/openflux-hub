/**
 * ZMK Studio 无线/分体客制化键盘设备扩展模块 (SDK v1 · Milestone ZMK-C)
 *
 * 定位：
 * - 模式 B（standalone-driver）：支持 WebSerial 串口 (115200) 与 Web Bluetooth BLE GATT 无线直连
 * - 能力边界：仅聚焦按键 / 图层 / Behavior 动态配置，不支持高帧率逐键神光推流
 * - 真实数据准则：未收到真实电量上报时严格保持 hasBattery: false / batteryPercent: null
 * - 可选商店包（defaultInstalled: false），与所有 WebHID 设备零重叠隔离
 */

import React from 'react';
import { buildStableDeviceKey } from '../../shell/DeviceHubManager.js';
import { isLiveWebSerialPort } from './protocol/ZmkTransport.js';
import { isLiveWebBluetoothDevice } from './protocol/ZmkBleTransport.js';
import {
  disposeZmkBleProtocol,
  disposeZmkProtocol,
  getOrCreateZmkBleProtocol,
  getOrCreateZmkProtocol,
} from './protocol/ZmkProtocol.js';

const EXCLUDED_VIDS = new Set([
  0x1ca6, // SparkLink
  0x3837, // MCHOSE
  0x046d, // Logitech
  0x391d, // VGN
]);

export const manifest = Object.freeze({
  id: 'zmk-keyboard',
  type: 'device',
  supportMode: 'standalone-driver',
  name: 'ZMK Studio 客制化键盘驱动',
  vendor: 'zmk',
  category: 'keyboard',
  version: '0.3.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  hidFilters: Object.freeze([]),
  serialFilters: Object.freeze([{ usbVendorId: 0x1d50, usbProductId: 0x615e }]),
  companionFilters: Object.freeze([]),
  provides: Object.freeze([]),
  permissions: Object.freeze(['webserial', 'webbluetooth', 'storage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 纯同步静态匹配（严禁 async / open / I/O）
 * 严格隔离所有 WebHID 描述符，仅匹配 WebSerial / ZMK Studio 候选对象。
 */
export function match(rawDev) {
  if (!rawDev || typeof rawDev !== 'object') {
    return { matched: false };
  }

  // Reject any WebHID descriptor so ZMK never collides with HID keyboards/mice
  if (Array.isArray(rawDev.collections) && rawDev.transport !== 'webserial') {
    return { matched: false };
  }

  const vid = Number(rawDev.usbVendorId ?? rawDev.vendorId);
  const pid = Number(rawDev.usbProductId ?? rawDev.productId);
  if (Number.isFinite(vid) && EXCLUDED_VIDS.has(vid)) {
    return { matched: false };
  }

  if (
    rawDev.transport === 'webserial' ||
    rawDev.isZmkCandidate === true ||
    (vid === 0x1d50 && pid === 0x615e)
  ) {
    return {
      matched: true,
      role: 'primary',
      confidence: 0.9,
      protocolFamily: 'zmk-studio',
    };
  }

  return { matched: false };
}

export async function probe(portOrDesc, matchInfo = {}) {
  const info =
    portOrDesc && typeof portOrDesc.getInfo === 'function'
      ? portOrDesc.getInfo() || {}
      : portOrDesc || {};
  const vendorId = Number(info.usbVendorId ?? info.vendorId ?? 0x1d50) || 0;
  const productId = Number(info.usbProductId ?? info.productId ?? 0x615e) || 0;
  let productName = String(portOrDesc?.productName || 'ZMK Studio Keyboard').trim();

  let handshake = {
    verified: false,
    deviceName: productName,
    serialPresent: false,
    serialLength: 0,
    lockState: 'locked',
    unlocked: false,
    transport: 'webserial',
    rpcLatencyMs: 0,
  };

  let realBattery = null;
  const isBle = isLiveWebBluetoothDevice(portOrDesc);
  if (isLiveWebSerialPort(portOrDesc)) {
    try {
      const proto = getOrCreateZmkProtocol(portOrDesc);
      handshake = await proto.probeHandshake();
      if (handshake.deviceName) productName = handshake.deviceName;
    } catch {
      // Non-fatal: UI keeps summary and shows retry & physical unlock guidance
    }
  } else if (isBle) {
    try {
      const proto = getOrCreateZmkBleProtocol(portOrDesc);
      handshake = await proto.probeHandshake();
      realBattery = await proto.readBatteryLevel().catch(() => null);
      if (handshake.deviceName) productName = handshake.deviceName;
    } catch {
      // Non-fatal: UI keeps summary and shows retry & physical unlock guidance
    }
  }

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: matchInfo.protocolFamily || 'zmk-studio',
      vendorId,
      productId,
      productName,
    }),
    extensionId: manifest.id,
    vendorName: 'ZMK Studio',
    displayName: productName,
    category: 'keyboard',
    role: 'primary',
    protocolFamily: matchInfo.protocolFamily || 'zmk-studio',
    vendorId,
    productId,
    serialNumber: null,
    connected: true,
    connectionMode: isBle ? 'ble' : 'wired',
    hasBattery: realBattery !== null,
    batteryPercent: realBattery,
    serialPort: isLiveWebSerialPort(portOrDesc) ? portOrDesc : null,
    bleDevice: isBle ? portOrDesc : null,
    capabilities: [],
    isMock: false,
    ...handshake,
  };
}

const LazyZmkKeyboardWorkspace = React.lazy(() => import('./ZmkKeyboardWorkspace.jsx'));

export function WorkspaceComponent(props) {
  return React.createElement(
    React.Suspense,
    { fallback: null },
    React.createElement(LazyZmkKeyboardWorkspace, props)
  );
}

export async function dispose(session) {
  const port =
    session?.serialPort ||
    session?.deviceSummary?.serialPort ||
    null;
  if (port) {
    await disposeZmkProtocol(port);
  }
  const ble =
    session?.bleDevice ||
    session?.deviceSummary?.bleDevice ||
    null;
  if (ble) {
    await disposeZmkBleProtocol(ble);
  }
}

export const mockDevices = Object.freeze([
  Object.freeze({
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: 'zmk-studio',
      vendorId: 0x1d50,
      productId: 0x615e,
      productName: 'ZMK 65 Wireless (ZMK Studio Sample)',
    }),
    extensionId: manifest.id,
    vendorName: 'ZMK Studio',
    displayName: 'ZMK 65 Wireless (ZMK Studio Sample)',
    category: 'keyboard',
    role: 'primary',
    protocolFamily: 'zmk-studio',
    vendorId: 0x1d50,
    productId: 0x615e,
    serialNumber: null,
    connected: true,
    connectionMode: 'wired',
    connectionLabel: 'WebSerial / BLE 无线',
    layoutLabel: '65% 68键 · ZMK Studio',
    maxPollingRate: 0,
    hasBattery: false,
    batteryPercent: null,
    capabilities: [],
    isMock: true,
    verified: true,
    deviceName: 'ZMK 65 Wireless',
    serialPresent: true,
    serialLength: 16,
    lockState: 'locked',
    unlocked: false,
    transport: 'webserial',
    rpcLatencyMs: 6,
  }),
]);

export default {
  manifest,
  match,
  probe,
  WorkspaceComponent,
  dispose,
  mockDevices,
};
