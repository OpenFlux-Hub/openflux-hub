/**
 * 内置扩展模块注册入口 (SDK v1)
 *
 * 包含双品牌设备模块（星闪键盘、迈从键盘、迈从鼠标）与跨品牌功能插件（自动切板载）。
 * 所有内置模块均遵循完全对等的 SDK v1 契约，不依赖任何基座特权 API。
 */

import sparklinkKeyboardModule from './sparklink-keyboard/index.js';
import mchoseKeyboardModule from './mchose-keyboard/index.js';
import mchoseMouseModule from './mchose-mouse/index.js';
import featAutoSwitchModule from './feat-auto-switch/index.js';
import featGifLightingModule from './feat-gif-lighting/index.js';
import featRgbSyncModule from './feat-rgb-sync/index.js';
import featTrayBatteryModule from './feat-tray-battery/index.js';
import featOpenRgbBridgeModule from './feat-openrgb-bridge/index.js';
import featGameLinkageModule from './feat-game-linkage/index.js';
import featRazerChromaModule from './feat-razer-chroma/index.js';
import featRgbNetworkModule from './feat-rgb-network/index.js';
import viaKeyboardModule from './via-keyboard/index.js';
import zmkKeyboardModule from './zmk-keyboard/index.js';

export {
  sparklinkKeyboardModule,
  mchoseKeyboardModule,
  mchoseMouseModule,
  featAutoSwitchModule,
  featGifLightingModule,
  featRgbSyncModule,
  featTrayBatteryModule,
  featOpenRgbBridgeModule,
  featGameLinkageModule,
  featRazerChromaModule,
  featRgbNetworkModule,
  viaKeyboardModule,
  zmkKeyboardModule,
};

export const BUILTIN_MODULES = Object.freeze([
  sparklinkKeyboardModule,
  mchoseKeyboardModule,
  mchoseMouseModule,
  featAutoSwitchModule,
]);

export const OPTIONAL_STORE_MODULES = Object.freeze([
  featGifLightingModule,
  featRgbSyncModule,
  featTrayBatteryModule,
  featOpenRgbBridgeModule,
  featGameLinkageModule,
  featRazerChromaModule,
  featRgbNetworkModule,
  viaKeyboardModule,
  zmkKeyboardModule,
]);

export function registerOptionalStoreModules(registry) {
  if (!registry || typeof registry.register !== 'function') {
    throw new TypeError('registerOptionalStoreModules requires a registry with register(module)');
  }
  for (const mod of OPTIONAL_STORE_MODULES) {
    if (!registry.get || !registry.get(mod.manifest.id)) {
      registry.register(mod, { installed: false, enabled: false });
    }
  }
  return [...OPTIONAL_STORE_MODULES];
}

/**
 * 将所有内置 SDK v1 扩展模块注册到 ModuleRegistry 实例
 * @param {object} registry - 具备 register(module) 方法的 ModuleRegistry 实例
 * @returns {Array<object>} 已注册的模块列表
 */
export function registerBuiltinModules(registry) {
  if (!registry || typeof registry.register !== 'function') {
    throw new TypeError('registerBuiltinModules requires a registry with register(module)');
  }
  for (const mod of BUILTIN_MODULES) {
    registry.register(mod);
  }
  return [...BUILTIN_MODULES];
}

export default BUILTIN_MODULES;
