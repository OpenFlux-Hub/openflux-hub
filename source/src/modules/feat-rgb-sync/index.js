/**
 * 多品牌神光同步功能插件 (SDK v1 Feature Extension)
 *
 * 通过消费标准独占能力 `cap:rgb.live-frame@1`，将跨品牌 2D 多图层神光同步
 * 工作台与顶栏状态胶囊彻底从核心宿主解耦：
 * - 未安装或已关闭时，顶栏动态插件坞不渲染入口，后台引擎与采集流零运行、零性能占用
 * - 安装并启用后，顶栏动态生长「神光同步」快捷胶囊并开放全页 3D 创作工作台
 * - 停用或卸载时，立即停止推流、释放全部硬件租约并恢复外设板载灯光
 */

export const RGB_LIVE_CAPABILITY_ID = 'cap:rgb.live-frame@1';

export const manifest = Object.freeze({
  id: 'feat-rgb-sync',
  type: 'feature',
  name: '多品牌神光同步',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  requires: Object.freeze([RGB_LIVE_CAPABILITY_ID]),
  contributes: Object.freeze({
    slots: Object.freeze([
      Object.freeze({
        slot: 'global.tool',
        id: 'rgb-sync-studio',
        label: '神光同步',
        icon: 'Sparkles',
        order: 20,
      }),
    ]),
  }),
  permissions: Object.freeze(['storage', 'audioSpectrum', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 动态兼容性判定：只要目标设备提供 `cap:rgb.live-frame@1` 即可参与跨品牌同步
 * @param {object} deviceSummary
 * @param {object} capClient
 * @returns {boolean}
 */
export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has(RGB_LIVE_CAPABILITY_ID)) {
        return true;
      }
    } else if (deviceSummary?.deviceKey && capClient.has(deviceSummary.deviceKey, RGB_LIVE_CAPABILITY_ID)) {
      return true;
    }
  }
  return (
    Array.isArray(deviceSummary?.capabilities) &&
    deviceSummary.capabilities.includes(RGB_LIVE_CAPABILITY_ID)
  );
}

/**
 * 插件生命周期激活：返回清理函数，禁用/卸载时强制停流并释放采集资源
 * @param {object} [host]
 * @returns {() => void}
 */
export function activate(host) {
  return () => {
    const engine =
      host?.rgbSyncEngine ||
      (typeof globalThis !== 'undefined' ? globalThis.__OPENFLUX_RGB_SYNC_ENGINE__ : null);
    try {
      engine?.stopRealAudioCapture?.();
    } catch {
      // ignore cleanup error
    }
    try {
      engine?.stopRealScreenCapture?.();
    } catch {
      // ignore cleanup error
    }
    try {
      engine?.stop?.();
    } catch {
      // ignore cleanup error
    }
  };
}

const featRgbSyncModule = {
  manifest,
  isCompatibleWith,
  activate,
};

export default featRgbSyncModule;
