/**
 * 游戏安全联动扩展功能插件 (SDK v1 Feature Extension · 神光同步子插件)
 *
 * 设计原则：
 * - 作为 feat-rgb-sync 的独立可选子插件，支持在扩展中心独立安装、启用、停用、更新与卸载
 * - 100% 零读/写内存、零 DLL 注入、零 DMA，全部官方遥测接口严格仅监听 127.0.0.1
 * - 停用或卸载时立即关闭全部 5 路本机遥测监听端口与模拟演练（零后台占用）
 * - 预留同仓按需扩展位，便于后续新增 Minecraft / 欧卡 2 / Elite Dangerous 等开源合规协议
 */

import { rgbSyncEngine } from '../../services/rgbSyncEngine.js';

export const RGB_LIVE_CAPABILITY_ID = 'cap:rgb.live-frame@1';

export const PLANNED_OPEN_GAME_PROTOCOLS = Object.freeze([
  Object.freeze({
    id: 'minecraft',
    label: 'Minecraft',
    protocol: 'Fabric / Forge Mod (Loopback)',
    status: 'planned',
    note: '开源 Mod 本地事件推送，零内存读写',
  }),
  Object.freeze({
    id: 'ets2-ats',
    label: '欧卡 2 / 美卡',
    protocol: 'Official scs-sdk-plugin',
    status: 'planned',
    note: 'SCS 官方遥测 SDK，读取车速/转向灯/转速',
  }),
  Object.freeze({
    id: 'elite-dangerous',
    label: 'Elite Dangerous',
    protocol: 'Local JSONL Journal',
    status: 'planned',
    note: '监听游戏官方本地日志流，读取护盾/跃迁状态',
  }),
]);

export const manifest = Object.freeze({
  id: 'feat-game-linkage',
  type: 'feature',
  name: '游戏安全联动扩展',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  parentExtensionId: 'feat-rgb-sync',
  entry: './index.js',
  requires: Object.freeze([RGB_LIVE_CAPABILITY_ID]),
  contributes: Object.freeze({
    slots: Object.freeze([]),
  }),
  permissions: Object.freeze(['storage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 动态兼容性判定：只要具备实时 RGB 灯帧能力即可作为神光同步子插件协同工作
 */
export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has(RGB_LIVE_CAPABILITY_ID)) return true;
    } else if (
      deviceSummary?.deviceKey &&
      capClient.has(deviceSummary.deviceKey, RGB_LIVE_CAPABILITY_ID)
    ) {
      return true;
    }
  }
  return Boolean(
    deviceSummary?.category === 'keyboard' ||
      (Array.isArray(deviceSummary?.capabilities) &&
        deviceSummary.capabilities.includes(RGB_LIVE_CAPABILITY_ID))
  );
}

function stopAllGameLinkageListeners() {
  try {
    rgbSyncEngine.setGameLinkagePluginEnabled(false);
  } catch {
    // ignore cleanup errors
  }
  try {
    if (typeof window !== 'undefined' && typeof window.electronAPI?.gameLinkConfigure === 'function') {
      Promise.resolve(
        window.electronAPI.gameLinkConfigure({
          cs2Enabled: false,
          dota2Enabled: false,
          lolEnabled: false,
          warthunderEnabled: false,
          forzaEnabled: false,
        })
      ).catch(() => {});
    }
  } catch {
    // ignore IPC errors
  }
}

/**
 * 插件生命周期激活：返回清理函数，禁用/卸载时立即停止模拟并关闭全部回环监听端口
 */
export function activate() {
  try {
    rgbSyncEngine.setGameLinkagePluginEnabled(true);
  } catch {
    // ignore init error
  }
  return () => {
    stopAllGameLinkageListeners();
  };
}

const featGameLinkageModule = {
  manifest,
  isCompatibleWith,
  activate,
  PLANNED_OPEN_GAME_PROTOCOLS,
};

export default featGameLinkageModule;
