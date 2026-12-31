/**
 * 局域网灯具与 DDP / E1.31 桥接功能插件 (SDK v1 Feature Extension)
 *
 * - 零内置二进制，仅允许私有局域网 IPv4 (127.0.0.1 / 10.x / 172.16-31.x / 192.168.x)
 * - 支持 WLED (DDP / E1.31)、Govee 与 Yeelight 局域网灯具接入 2D 神光同步画布
 * - 停用或卸载时立即释放全部 UDP/TCP 套接字与虚拟设备节点
 */

import { disconnectAllRgbNetwork, syncRgbNetworkDevices } from '../../services/rgbNetworkBridge.js';

export const RGB_LIVE_CAPABILITY_ID = 'cap:rgb.live-frame@1';

export const manifest = Object.freeze({
  id: 'feat-rgb-network',
  type: 'feature',
  name: '局域网灯具与 DDP/E1.31 桥接',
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

export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has(RGB_LIVE_CAPABILITY_ID)) return true;
    } else if (deviceSummary?.deviceKey && capClient.has(deviceSummary.deviceKey, RGB_LIVE_CAPABILITY_ID)) {
      return true;
    }
  }
  return Boolean(
    Array.isArray(deviceSummary?.capabilities) &&
      deviceSummary.capabilities.includes(RGB_LIVE_CAPABILITY_ID)
  );
}

export function activate() {
  try {
    syncRgbNetworkDevices();
  } catch {
    // ignore startup errors
  }
  return () => {
    try {
      disconnectAllRgbNetwork();
    } catch {
      // ignore cleanup error
    }
  };
}

const featRgbNetworkModule = {
  manifest,
  isCompatibleWith,
  activate,
};

export default featRgbNetworkModule;
