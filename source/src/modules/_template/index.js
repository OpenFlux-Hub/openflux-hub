/**
 * OpenFlux Hub SDK v1 设备扩展标准开发模板（模式 C · 全栈驱动）
 *
 * 复制本目录到 `source/src/modules/<vendor>-<category>/` 即可快速开发新品牌设备插件。
 * 若不需要全栈模板，请直接参考同目录下的：
 * - `mode-a-capability-only.js`：模式 A（纯能力桥接，免写完整驱动 UI）
 * - `mode-b-standalone-driver.js`：模式 B（纯独立驱动，不对接跨品牌插件）
 * - `README.md`：三种接入模式选型与体检/打包指南
 * 规范参考：docs/extension-sdk/EXTENSION_SDK_V1.md (sdkApiVersion: 1)
 *
 * 必须遵守的六条安全与硬件铁律：
 * 1. 纯净硬件真实性：无电池纯有线设备必须设置 hasBattery: false、batteryPercent: null。
 * 2. 杜绝假开关：仅展示可实际映射到硬件协议或明确标注为演示状态的控件。
 * 3. 严禁固件刷写与工厂校准写入：禁止 DFU/Bootloader 刷写或擦除出厂校准 Flash。
 * 4. 严禁跨设备盲发探测包：match() 必须纯同步、零 I/O，严禁调用 open()/sendReport()。
 * 5. 弹窗防御规约：严禁调用原生浏览器弹窗（window.alert / confirm / prompt），统一使用 host.toast / ui-kit Modal。
 * 6. 主题皮肤解耦：Workspace 必须以 DriverWorkspaceShell 为根容器，仅使用主题 CSS 变量。
 */

import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';

export const manifest = Object.freeze({
  id: 'example-keyboard',
  type: 'device',
  supportMode: 'full-driver',
  name: '示例品牌键盘驱动模板',
  vendor: 'example',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  // 主设备 WebHID 静态过滤表（供 Electron 动态白名单聚合，严禁声明 0x0001:0x0002 / 0x0001:0x0006）
  hidFilters: [
    // { vendorId: 0x1234, productId: 0x5678, usagePage: 0xff00, usage: 0x0001 },
  ],
  // 可选：附属伴随配件过滤表（如充电灯效底座，不占首页独立主卡片）
  companionFilters: [],
  // 向 CapabilityBus 开放的标准或自定义能力 ID 列表
  provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
  permissions: ['webhid', 'storage', 'notify'],
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 1. 纯同步静态匹配函数（严禁 async、严禁调用 open/sendReport/sendFeatureReport）
 * @param {HIDDevice} rawHidDevice
 * @returns {{ matched: boolean, role?: 'primary' | 'companion', confidence?: number, protocolFamily?: string }}
 */
export function match(rawHidDevice) {
  if (!rawHidDevice || typeof rawHidDevice.vendorId !== 'number') {
    return { matched: false };
  }
  // 模板默认不匹配任何真实设备，防止被误加载时抢占其他驱动通道
  return { matched: false };
}

/**
 * 2. 只读轻量握手，返回首页设备卡片摘要（必须内置 <= 1200ms 超时熔断）
 * @param {HIDDevice} rawHidDevice
 * @param {object} _host
 */
export async function probe(rawHidDevice, _host) {
  const vendorId = rawHidDevice?.vendorId ?? 0x0000;
  const productId = rawHidDevice?.productId ?? 0x0000;
  const productName = rawHidDevice?.productName || 'Example Keyboard';
  const serialNumber = isPlaceholderSerialNumber(rawHidDevice?.serialNumber)
    ? null
    : rawHidDevice?.serialNumber || null;

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily: 'example-v1',
      vendorId,
      productId,
      productName,
    }),
    extensionId: manifest.id,
    vendorName: 'Example',
    displayName: productName,
    category: manifest.category,
    protocolFamily: 'example-v1',
    vendorId,
    productId,
    serialNumber,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 1000,
    layoutLabel: '75% 82键',
    capabilities: [...manifest.provides],
  };
}

/**
 * 3. 能力总线提供者工厂：为当前设备会话暴露标准能力实现
 * @param {object} session
 * @param {object} _host
 */
export function createCapabilityProviders(session, _host) {
  let activeSlot = session?.initialSlot ?? 0;
  const slots = [
    { index: 0, name: '配置 1' },
    { index: 1, name: '配置 2' },
    { index: 2, name: '配置 3' },
  ];

  return {
    'cap:rgb.live-frame@1': {
      getMatrixMeta: () => ({ rows: 6, cols: 16, keyCount: 82 }),
      writeLiveRgbFrame: async (rgbUint8Array) => {
        if (typeof session?.onWriteLiveRgbFrame === 'function') {
          await session.onWriteLiveRgbFrame(rgbUint8Array);
        }
      },
      restoreHardwareLighting: async () => {
        if (typeof session?.onRestoreHardwareLighting === 'function') {
          await session.onRestoreHardwareLighting();
        }
      },
    },
    'cap:profile.slot@1': {
      getSlots: async () => slots.map((s) => ({ ...s })),
      getActiveSlot: async () => activeSlot,
      switchSlot: async (slotIndex) => {
        const nextIndex = Math.max(0, Math.min(slots.length - 1, Number(slotIndex) || 0));
        activeSlot = nextIndex;
        if (typeof session?.onSwitchSlot === 'function') {
          await session.onSwitchSlot(nextIndex);
        }
        return activeSlot;
      },
    },
  };
}

/**
 * 4. 工作区组件占位（实际扩展请导入独立 .jsx 工作区并以 DriverWorkspaceShell 为根容器）
 */
export const WorkspaceComponent = null;

/**
 * 5. 断开/卸载清理钩子
 */
export async function dispose(_session) {}

/**
 * 6. 不含真实 SN 的脱敏模拟设备列表
 */
export const mockDevices = Object.freeze([]);

const templateDeviceModule = {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  dispose,
  mockDevices,
};

export default templateDeviceModule;
