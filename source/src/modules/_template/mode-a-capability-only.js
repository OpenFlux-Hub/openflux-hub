/**
 * OpenFlux Hub SDK v1 设备扩展最小模板 · 模式 A（纯能力桥接）
 *
 * 适用场景：
 * - 不想编写完整的品牌驱动 React 工作区；
 * - 只需为外设接入 1~N 项跨品牌标准能力（如跟随软件自动切板载、神光同步、真实电量）。
 *
 * 宿主行为：
 * - `WorkspaceComponent` 保持为 `null`；
 * - 用户在首页点击设备卡后，自动打开宿主内置的「轻量能力概览页」（CapabilityBridgeWorkspace），
 *   展示已声明能力、支持直接切换板载槽位，并提供对应功能插件的快捷入口。
 */

import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';

export const manifest = Object.freeze({
  id: 'example-lite-keyboard',
  type: 'device',
  supportMode: 'capability-only',
  name: '示例键盘能力桥接包（模式 A）',
  vendor: 'example',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  // 严禁声明标准系统键鼠输入采集页 (0x0001:0x0002 / 0x0001:0x0006)
  hidFilters: [
    // { vendorId: 0x1234, productId: 0x5678, usagePage: 0xff00, usage: 0x0001 },
  ],
  companionFilters: [],
  // 只声明你实际实现的能力（可仅填 cap:profile.slot@1 或 cap:rgb.live-frame@1）
  provides: ['cap:profile.slot@1'],
  permissions: ['webhid', 'storage', 'notify'],
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

export function match(rawHidDevice) {
  if (!rawHidDevice || typeof rawHidDevice.vendorId !== 'number') {
    return { matched: false };
  }
  // 模板默认不匹配任何真机，避免误加载冲突
  return { matched: false };
}

export async function probe(rawHidDevice, _host) {
  const vendorId = rawHidDevice?.vendorId ?? 0x0000;
  const productId = rawHidDevice?.productId ?? 0x0000;
  const productName = rawHidDevice?.productName || 'Example Lite Keyboard';
  const serialNumber = isPlaceholderSerialNumber(rawHidDevice?.serialNumber)
    ? null
    : rawHidDevice?.serialNumber || null;

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily: 'example-lite-v1',
      vendorId,
      productId,
      productName,
    }),
    extensionId: manifest.id,
    vendorName: 'Example',
    displayName: productName,
    category: manifest.category,
    protocolFamily: 'example-lite-v1',
    vendorId,
    productId,
    serialNumber,
    connected: true,
    connectionMode: 'wired',
    // 硬件真实性铁律：未实际读取到电池电量的设备必须保持 false / null
    hasBattery: false,
    batteryPercent: null,
    capabilities: [...manifest.provides],
  };
}

export function createCapabilityProviders(session, _host) {
  let activeSlot = 0;
  const slots = [
    { index: 0, name: '配置 1' },
    { index: 1, name: '配置 2' },
  ];

  return {
    'cap:profile.slot@1': {
      getSlots: async () => slots.map((s) => ({ ...s })),
      getActiveSlot: async () => activeSlot,
      switchSlot: async (slotIndex) => {
        const next = Math.max(0, Math.min(slots.length - 1, Number(slotIndex) || 0));
        activeSlot = next;
        if (typeof session?.onSwitchSlot === 'function') {
          await session.onSwitchSlot(next);
        }
        return activeSlot;
      },
    },
  };
}

// 模式 A 免写自定义 UI，留空即自动启用宿主内置「轻量能力概览页」
export const WorkspaceComponent = null;

export async function dispose(_session) {}

export const mockDevices = Object.freeze([]);

export default {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  dispose,
  mockDevices,
};
