/**
 * 任务栏电量与低电联动功能插件 (SDK v1 Feature Extension)
 *
 * 通过消费标准能力 `cap:battery.status@1`，在不侵染宿主核心与非无线设备的前提下：
 * - 在 Windows 系统托盘图标动态渲染真实电量百分比与充电闪电角标
 * - 在统一 OpenFlux Hub 主题托盘右键菜单中展示各外设真实电量与刷新状态
 * - 低电量 / 极低电量时自动联动桌面提醒与神光同步场景告警灯效
 * - 停用或卸载时立即清理全部轮询定时器、订阅并还原默认托盘图标（零后台占用）
 */

import { trayBatteryService } from '../../services/trayBatteryService.js';

export const BATTERY_STATUS_CAPABILITY_ID = 'cap:battery.status@1';

export const manifest = Object.freeze({
  id: 'feat-tray-battery',
  type: 'feature',
  name: '任务栏电量与低电联动',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  requires: Object.freeze([BATTERY_STATUS_CAPABILITY_ID]),
  contributes: Object.freeze({
    slots: Object.freeze([]),
  }),
  permissions: Object.freeze(['storage', 'notify']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 动态兼容性判定：设备具备 `cap:battery.status@1` 能力或真实电池上报时激活
 * @param {object} deviceSummary
 * @param {object} capClient
 * @returns {boolean}
 */
export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has(BATTERY_STATUS_CAPABILITY_ID)) return true;
    } else if (deviceSummary?.deviceKey && capClient.has(deviceSummary.deviceKey, BATTERY_STATUS_CAPABILITY_ID)) {
      return true;
    }
  }
  return Boolean(
    deviceSummary?.hasBattery === true ||
      (Array.isArray(deviceSummary?.capabilities) &&
        deviceSummary.capabilities.includes(BATTERY_STATUS_CAPABILITY_ID))
  );
}

/**
 * 插件生命周期激活：返回清理函数，禁用/卸载时彻底停表并还原默认托盘图标
 * @param {object} [host]
 * @returns {() => void}
 */
export function activate(host) {
  const svc = host?.trayBatteryService || trayBatteryService;
  try {
    svc?.setPluginEnabled?.(true);
  } catch {
    // ignore activation error
  }
  return () => {
    try {
      svc?.setPluginEnabled?.(false);
    } catch {
      // ignore cleanup error
    }
  };
}

const featTrayBatteryModule = {
  manifest,
  isCompatibleWith,
  activate,
};

export default featTrayBatteryModule;
