/**
 * OpenRGB 机箱神光桥接功能插件 (SDK v1 Feature Extension)
 *
 * 设计原则：
 * - 零内置二进制：软件本体保持纯空壳，仅按需连接本机已有 OpenRGB 或从官方源拉取便携版至软件同目录
 * - 独立可插拔：可在扩展中心统一安装、启用、停用与卸载
 * - 停用或卸载时立即断开本机 127.0.0.1:6742 TCP 桥接，释放全部控制器租约（零后台占用）
 */

import { disconnectOpenRgb } from '../../services/openrgbBridge.js';

export const RGB_LIVE_CAPABILITY_ID = 'cap:rgb.live-frame@1';

export const manifest = Object.freeze({
  id: 'feat-openrgb-bridge',
  type: 'feature',
  name: 'OpenRGB 机箱神光桥接',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  requires: Object.freeze([RGB_LIVE_CAPABILITY_ID]),
  contributes: Object.freeze({
    slots: Object.freeze([]),
  }),
  permissions: Object.freeze(['storage']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 动态兼容性判定：作为跨品牌桌面神光同步扩展，只要具备实时灯帧能力即可协同工作
 * @param {object} deviceSummary
 * @param {object} capClient
 * @returns {boolean}
 */
export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has(RGB_LIVE_CAPABILITY_ID)) return true;
    } else if (deviceSummary?.deviceKey && capClient.has(deviceSummary.deviceKey, RGB_LIVE_CAPABILITY_ID)) {
      return true;
    }
  }
  return Boolean(
    deviceSummary?.category === 'motherboard' ||
      deviceSummary?.category === 'cooler' ||
      deviceSummary?.category === 'fan' ||
      (Array.isArray(deviceSummary?.capabilities) &&
        deviceSummary.capabilities.includes(RGB_LIVE_CAPABILITY_ID))
  );
}

/**
 * 插件生命周期激活：返回清理函数，禁用/卸载时立即断连 OpenRGB SDK Server
 * @returns {() => void}
 */
export function activate() {
  return () => {
    try {
      Promise.resolve(disconnectOpenRgb()).catch(() => {});
    } catch {
      // ignore cleanup error
    }
  };
}

const featOpenRgbBridgeModule = {
  manifest,
  isCompatibleWith,
  activate,
};

export default featOpenRgbBridgeModule;
