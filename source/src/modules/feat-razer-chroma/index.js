/**
 * 雷蛇 Chroma 本机 REST 桥接功能插件 (SDK v1 Feature Extension)
 *
 * - 零内置二进制，纯 JS 本机回环 HTTP 客户端（仅访问 127.0.0.1 / localhost）
 * - 默认不安装，停用或卸载时立即停止心跳、销毁会话并注销全部虚拟设备
 */

import { disconnectRazerChroma } from '../../services/razerChromaBridge.js';

export const RGB_LIVE_CAPABILITY_ID = 'cap:rgb.live-frame@1';

export const manifest = Object.freeze({
  id: 'feat-razer-chroma',
  type: 'feature',
  name: '雷蛇 Chroma 灯光桥接',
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
  return () => {
    try {
      Promise.resolve(disconnectRazerChroma()).catch(() => {});
    } catch {
      // ignore cleanup error
    }
  };
}

const featRazerChromaModule = {
  manifest,
  isCompatibleWith,
  activate,
};

export default featRazerChromaModule;
