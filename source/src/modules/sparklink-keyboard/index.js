/**
 * 星闪悦动键盘设备扩展模块 (SDK v1)
 *
 * 严格按「品牌 x 品类」拆包：仅匹配星闪受支持磁轴/电竞键盘，
 * 严禁误命中鼠标（如 0x391D VGN 蜻蜓、0x046D 罗技、0x3CA3 星闪鼠标）、
 * 迈从（0x3837）或非键盘音频/耳机外设。
 */

import {
  SPARKLINK_DEVICE_LIST,
  SPARKLINK_DEVICE_MAP,
  getSparklinkDeviceMeta,
  isMouseDevice,
} from '../../constants/sparklinkDevices.js';
import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';

export const SPARKLINK_PRIMARY_VID = 0x1ca6;
export const SPARKLINK_PRIMARY_USAGE_PAGE = 0xffb0;
export const SPARKLINK_PRIMARY_USAGE = 0x01;

// 星闪键盘合法私有控制通道集合（严禁包含 0x0001:0x0002 / 0x0001:0x0006 / 0x000C）
const SPARKLINK_KEYBOARD_VENDOR_PAGES = new Set([0xffb0, 0xff00, 0xffa0, 0xff60]);

// 严禁被星闪键盘模块抢占的外部/非键盘 VID 黑名单
const EXCLUDED_VIDS = new Set([
  0xcafe, // SN61 等非星闪自定义固件设备
  0x3837, // 迈从 (MCHOSE) 独立域
  0x046d, // 罗技
  0x3ca3, // 星闪电竞鼠标 VID
]);

const NON_KEYBOARD_NAME_RE = /\b(mouse|headset|headphone|earphone|speaker|audio|dock)\b|鼠标|耳机|音箱|底座/i;

// 聚合官方星闪键盘 VID（过滤掉鼠标专用 VID，确保 Electron 动态白名单精准）
const SPARKLINK_KEYBOARD_VIDS = Array.from(
  new Set(
    SPARKLINK_DEVICE_LIST.filter(
      (item) =>
        item &&
        item.driver !== 'mouse' &&
        item.targetId === null &&
        !isMouseDevice(item.vendorId, item.productId) &&
        !EXCLUDED_VIDS.has(item.vendorId)
    ).map((item) => item.vendorId)
  )
);

export const manifest = Object.freeze({
  id: 'sparklink-keyboard',
  type: 'device',
  name: '星闪悦动磁轴键盘驱动',
  vendor: 'sparklink',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  hidFilters: Object.freeze([
    { vendorId: SPARKLINK_PRIMARY_VID, usagePage: SPARKLINK_PRIMARY_USAGE_PAGE, usage: SPARKLINK_PRIMARY_USAGE },
    ...SPARKLINK_KEYBOARD_VIDS.filter((vid) => vid !== SPARKLINK_PRIMARY_VID).map((vendorId) => ({
      vendorId,
      usagePage: SPARKLINK_PRIMARY_USAGE_PAGE,
      usage: SPARKLINK_PRIMARY_USAGE,
    })),
  ]),
  companionFilters: Object.freeze([]),
  provides: Object.freeze(['cap:rgb.live-frame@1', 'cap:profile.slot@1']),
  permissions: Object.freeze(['webhid', 'storage', 'notify']),
  author: 'OpenFlux Hub Core',
  license: 'MIT',
});

function hasSparklinkVendorCollection(collections) {
  if (!Array.isArray(collections) || collections.length === 0) return false;
  return collections.some(
    (col) => col && typeof col.usagePage === 'number' && SPARKLINK_KEYBOARD_VENDOR_PAGES.has(col.usagePage)
  );
}

/**
 * 纯同步静态匹配（严禁 async / open / sendReport）
 * @param {HIDDevice} rawDev
 * @returns {{ matched: boolean, role?: 'primary', confidence?: number, protocolFamily?: string }}
 */
export function match(rawDev) {
  if (!rawDev || typeof rawDev.vendorId !== 'number' || typeof rawDev.productId !== 'number') {
    return { matched: false };
  }

  const { vendorId, productId, collections, productName = '' } = rawDev;

  // 1. 强拦截黑名单 VID 与星闪鼠标
  if (EXCLUDED_VIDS.has(vendorId)) return { matched: false };
  if (isMouseDevice(vendorId, productId)) return { matched: false };

  // 2. 若描述符携带 collections，必须包含星闪键盘私有通道（排除纯音频 0x000C 与标准键鼠通道）
  const hasCollections = Array.isArray(collections) && collections.length > 0;
  if (hasCollections && !hasSparklinkVendorCollection(collections)) {
    return { matched: false };
  }

  // 3. 精确查询星闪官方键盘目录
  const meta = getSparklinkDeviceMeta(vendorId, productId);
  if (meta) {
    if (meta.driver === 'mouse' || meta.targetId !== null) {
      return { matched: false };
    }
    const protocolFamily = meta.protocol === 'v3' || meta.driver === 'keyboardv3' ? 'sparklink-v3' : 'sparklink-v2';
    return {
      matched: true,
      role: 'primary',
      confidence: 0.99,
      protocolFamily,
    };
  }

  // 4. 非官方目录设备：仅放行星闪主 VID (0x1CA6) 键盘且产品名不含鼠标/耳机特征
  if (vendorId === SPARKLINK_PRIMARY_VID) {
    if (productName && NON_KEYBOARD_NAME_RE.test(productName)) {
      return { matched: false };
    }
    return {
      matched: true,
      role: 'primary',
      confidence: 0.92,
      protocolFamily: 'sparklink-v2',
    };
  }

  return { matched: false };
}

/**
 * 只读轻量握手摘要（纯有线磁轴键盘，hasBattery 严格为 false）
 * @param {HIDDevice} rawDev
 * @param {object} _host
 */
export async function probe(rawDev, _host) {
  const matched = match(rawDev);
  if (!matched.matched) return null;

  const vendorId = rawDev.vendorId;
  const productId = rawDev.productId;
  const meta = getSparklinkDeviceMeta(vendorId, productId);
  const displayName =
    rawDev.productName?.trim() ||
    meta?.model ||
    meta?.productName ||
    `SparkLink Keyboard (0x${productId.toString(16).toUpperCase().padStart(4, '0')})`;

  const layoutLabel = meta?.totalKeyCount ? `${meta.totalKeyCount}键 磁轴` : '磁轴键盘';
  const protocolFamily = matched.protocolFamily || 'sparklink-v2';
  const serialNumber = isPlaceholderSerialNumber(rawDev.serialNumber) ? null : rawDev.serialNumber || null;

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily,
      vendorId,
      productId,
      productName: displayName,
    }),
    extensionId: manifest.id,
    vendorName: meta?.brand || 'SparkLink',
    displayName,
    category: 'keyboard',
    protocolFamily,
    vendorId,
    productId,
    serialNumber,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 8000,
    layoutLabel,
    capabilities: [...manifest.provides],
  };
}

/**
 * 能力总线提供者工厂：暴露标准 cap:profile.slot@1 与 cap:rgb.live-frame@1
 * @param {object} session
 * @param {object} _host
 */
export function createCapabilityProviders(session = {}, _host) {
  const defaultSlots = [
    { index: 0, name: '板载配置 1' },
    { index: 1, name: '板载配置 2' },
    { index: 2, name: '板载配置 3' },
    { index: 3, name: '板载配置 4' },
  ];

  let activeSlot = Number.isInteger(session.initialSlot) ? session.initialSlot : 0;
  let lastLiveFrame = null;
  let hardwareLightingRestored = false;

  const keyCount = session?.deviceSummary?.keyCount || 68;

  return {
    'cap:profile.slot@1': {
      getSlots: async () => {
        if (typeof session.getSlots === 'function') {
          return session.getSlots();
        }
        return defaultSlots.map((slot) => ({ ...slot }));
      },
      getActiveSlot: async () => {
        if (typeof session.getActiveSlot === 'function') {
          return session.getActiveSlot();
        }
        return activeSlot;
      },
      switchSlot: async (slotIndex) => {
        const normalized = Math.max(0, Math.min(defaultSlots.length - 1, Number(slotIndex) || 0));
        activeSlot = normalized;
        if (typeof session.onSwitchSlot === 'function') {
          await session.onSwitchSlot(normalized);
        } else if (typeof session.switchProfile === 'function') {
          await session.switchProfile(normalized);
        }
        return activeSlot;
      },
    },
    'cap:rgb.live-frame@1': {
      getMatrixMeta: () => ({
        rows: 5,
        cols: 15,
        keyCount,
        vendor: 'sparklink',
      }),
      writeLiveRgbFrame: async (rgbUint8Array) => {
        if (!(rgbUint8Array instanceof Uint8Array)) {
          throw new TypeError('writeLiveRgbFrame expects Uint8Array');
        }
        lastLiveFrame = new Uint8Array(rgbUint8Array);
        hardwareLightingRestored = false;
        if (typeof session.onWriteLiveRgbFrame === 'function') {
          await session.onWriteLiveRgbFrame(lastLiveFrame);
        }
      },
      restoreHardwareLighting: async () => {
        hardwareLightingRestored = true;
        if (typeof session.onRestoreHardwareLighting === 'function') {
          await session.onRestoreHardwareLighting();
        }
        return { restored: hardwareLightingRestored };
      },
    },
  };
}

/**
 * 星闪键盘工作区由基座现有星闪驱动视图承接（WorkspaceComponent 保留为 null 表示沿用宿主标准键盘工作区）
 */
export const WorkspaceComponent = null;

export async function dispose(_session) {}

/**
 * 脱敏模拟设备列表（纯有线磁轴键盘，hasBattery 严格为 false）
 */
export const mockDevices = Object.freeze([
  Object.freeze({
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: 'sparklink-v2',
      vendorId: 0x1ca6,
      productId: 0x1c24,
      productName: 'EWEADN ES68 Dawn',
    }),
    extensionId: manifest.id,
    vendorName: '前行者 EWEADN',
    displayName: 'EWEADN ES68 Dawn',
    category: 'keyboard',
    protocolFamily: 'sparklink-v2',
    vendorId: 0x1ca6,
    productId: 0x1c24,
    serialNumber: null,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 8000,
    layoutLabel: '68键 磁轴',
    keyCount: 68,
    capabilities: Object.freeze(['cap:rgb.live-frame@1', 'cap:profile.slot@1']),
    isMock: true,
  }),
  Object.freeze({
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: 'keyboard',
      protocolFamily: 'sparklink-v2',
      vendorId: 0x1ca6,
      productId: 0x3009,
      productName: 'Su66 Max',
    }),
    extensionId: manifest.id,
    vendorName: 'SparkLink',
    displayName: 'Su66 Max',
    category: 'keyboard',
    protocolFamily: 'sparklink-v2',
    vendorId: 0x1ca6,
    productId: 0x3009,
    serialNumber: null,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 8000,
    layoutLabel: '66键 磁轴',
    keyCount: 66,
    capabilities: Object.freeze(['cap:rgb.live-frame@1', 'cap:profile.slot@1']),
    isMock: true,
  }),
]);

export const SPARKLINK_KEYBOARD_CATALOG_COUNT = SPARKLINK_DEVICE_MAP.size;

const sparklinkKeyboardModule = {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  dispose,
  mockDevices,
};

export default sparklinkKeyboardModule;
