/**
 * 跟随软件自动切板载功能插件 (SDK v1 Feature Extension)
 *
 * 通过消费标准能力 `cap:profile.slot@1`，零耦合跨品牌同时赋能
 * 星闪键盘 (sparklink-keyboard)、迈从键盘 (mchose-keyboard) 及所有提供板载槽位能力的设备。
 */

import React, { useCallback, useEffect, useState } from 'react';

export const manifest = Object.freeze({
  id: 'feat-auto-switch',
  type: 'feature',
  name: '跟随软件自动切板载',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  requires: Object.freeze(['cap:profile.slot@1']),
  contributes: Object.freeze({
    slots: Object.freeze([
      Object.freeze({
        slot: 'device.topbar.badge',
        id: 'auto-switch-badge',
        label: '自动切板载',
        icon: 'Layers',
        order: 20,
      }),
      Object.freeze({
        slot: 'global.tool',
        id: 'auto-switch-topbar',
        label: '自动切板载',
        icon: 'AppWindow',
        order: 10,
      }),
    ]),
  }),
  permissions: Object.freeze(['storage', 'notify', 'windowWatcher']),
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

/**
 * 动态兼容性判定：只要当前设备具备 `cap:profile.slot@1` 即自动激活
 * @param {object} deviceSummary
 * @param {object} capClient
 * @returns {boolean}
 */
export function isCompatibleWith(deviceSummary, capClient) {
  if (typeof capClient?.has === 'function') {
    if (capClient.has.length <= 1) {
      if (capClient.has('cap:profile.slot@1')) {
        return true;
      }
    } else if (deviceSummary?.deviceKey && capClient.has(deviceSummary.deviceKey, 'cap:profile.slot@1')) {
      return true;
    }
  }
  return Array.isArray(deviceSummary?.capabilities) && deviceSummary.capabilities.includes('cap:profile.slot@1');
}

/**
 * 后台生命周期激活：优先调用 HostServices 标准 windowWatcher.subscribe(listener)
 * （兼容回退 onForegroundChange），触发权限校验并返回标准清理函数。
 * @param {object} host
 * @returns {() => void}
 */
export function activate(host) {
  const onForegroundChange = async () => {
    // 前台规则匹配由宿主配置或扩展存储规则驱动
  };

  let unsubscribe = null;
  if (typeof host?.windowWatcher?.subscribe === 'function') {
    unsubscribe = host.windowWatcher.subscribe(onForegroundChange);
  } else if (typeof host?.windowWatcher?.onForegroundChange === 'function') {
    unsubscribe = host.windowWatcher.onForegroundChange(onForegroundChange);
  }

  return () => {
    if (typeof unsubscribe === 'function') {
      unsubscribe();
    }
  };
}

/**
 * 顶栏右侧「自动切板载」状态胶囊（纯 React.createElement，零硬编码白黑底色、零 Emoji）
 */
export function AutoSwitchTopbarBadge({ deviceSummary, host, capClient, capabilityBus }) {
  const [activeSlot, setActiveSlot] = useState(0);
  const [slotCount, setSlotCount] = useState(4);
  const [switching, setSwitching] = useState(false);

  const deviceKey = deviceSummary?.deviceKey;

  const resolveSlotProvider = useCallback(() => {
    const bus = capClient || capabilityBus || host?.capabilities;
    if (!bus || typeof bus.getProvider !== 'function') return null;
    if (bus.getProvider.length <= 1) {
      return bus.getProvider('cap:profile.slot@1');
    }
    if (deviceKey) {
      return bus.getProvider(deviceKey, 'cap:profile.slot@1');
    }
    return null;
  }, [capClient, capabilityBus, host, deviceKey]);

  useEffect(() => {
    let alive = true;
    const provider = resolveSlotProvider();
    if (!provider) return undefined;

    Promise.all([
      typeof provider.getActiveSlot === 'function' ? provider.getActiveSlot() : 0,
      typeof provider.getSlots === 'function' ? provider.getSlots() : [],
    ])
      .then(([current, list]) => {
        if (!alive) return;
        if (Number.isInteger(current)) setActiveSlot(current);
        if (Array.isArray(list) && list.length > 0) setSlotCount(list.length);
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [resolveSlotProvider]);

  const handleClick = useCallback(async () => {
    // 优先触发宿主自动切板载规则弹窗
    const openModal = host?.navigation?.openAutoSwitchModal || host?.openAutoSwitchModal;
    if (typeof openModal === 'function') {
      openModal({
        deviceKey,
        deviceSummary,
        activeSlot,
      });
      return;
    }

    // 未挂载宿主弹窗回调时，直接调用 cap:profile.slot@1 循环切换板载槽位
    const provider = resolveSlotProvider();
    if (!provider || typeof provider.switchSlot !== 'function') return;

    const nextSlot = (activeSlot + 1) % Math.max(1, slotCount);
    setSwitching(true);
    try {
      const updated = await provider.switchSlot(nextSlot);
      const resolvedSlot = Number.isInteger(updated) ? updated : nextSlot;
      setActiveSlot(resolvedSlot);
      host?.toast?.info?.(`已切换至板载配置 ${resolvedSlot + 1}`);
    } catch {
      host?.toast?.error?.('切换板载配置失败');
    } finally {
      setSwitching(false);
    }
  }, [host, deviceKey, deviceSummary, activeSlot, slotCount, resolveSlotProvider]);

  return React.createElement(
    'button',
    {
      type: 'button',
      onClick: handleClick,
      disabled: switching,
      'data-testid': 'feat-auto-switch-badge',
      'data-device-key': deviceKey || '',
      title: '自动切板载规则与快捷切换',
      className:
        'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium select-none cursor-pointer transition-[background-color,border-color,color,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40',
      style: {
        borderRadius: 'var(--radius-pill, 9999px)',
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent-color)',
        border: '1px solid var(--border-hairline)',
        opacity: switching ? 0.65 : 1,
      },
    },
    React.createElement('span', {
      'aria-hidden': 'true',
      className: 'w-1.5 h-1.5 rounded-full shrink-0',
      style: { backgroundColor: 'var(--accent-color)' },
    }),
    React.createElement('span', null, `自动切板载 · 配置 ${activeSlot + 1}`)
  );
}

export const slotComponents = Object.freeze({
  'auto-switch-badge': AutoSwitchTopbarBadge,
});

const featAutoSwitchModule = {
  manifest,
  isCompatibleWith,
  activate,
  slotComponents,
};

export default featAutoSwitchModule;
