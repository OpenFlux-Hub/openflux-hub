/**
 * OpenFlux Hub SDK v1 设备扩展最小模板 · 模式 B（纯独立驱动）
 *
 * 适用场景：
 * - 专注打磨本品牌的完整驱动页面（触发、高级键、校准、改键、板载灯光等）；
 * - 不需要适配任何跨品牌功能插件（神光同步、自动切板载等）。
 *
 * 宿主行为：
 * - `provides` 保持空数组 `[]`；
 * - 正常挂载独立 `WorkspaceComponent`；
 * - 跨品牌功能插件会自动静默跳过该设备，零报错、零强制耦合。
 */

import React from 'react';
import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';

export const manifest = Object.freeze({
  id: 'example-standalone-keyboard',
  type: 'device',
  supportMode: 'standalone-driver',
  name: '示例独立驱动包（模式 B）',
  vendor: 'example',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './index.js',
  // 严禁声明标准系统键鼠输入采集页 (0x0001:0x0002 / 0x0001:0x0006)
  hidFilters: [
    // { vendorId: 0x1234, productId: 0x5678, usagePage: 0xff00, usage: 0x0001 },
  ],
  companionFilters: [],
  // 纯独立驱动：完全不暴露跨品牌能力，零插件耦合
  provides: [],
  permissions: ['webhid', 'storage', 'notify'],
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

export function match(rawHidDevice) {
  if (!rawHidDevice || typeof rawHidDevice.vendorId !== 'number') {
    return { matched: false };
  }
  return { matched: false };
}

export async function probe(rawHidDevice, _host) {
  const vendorId = rawHidDevice?.vendorId ?? 0x0000;
  const productId = rawHidDevice?.productId ?? 0x0000;
  const productName = rawHidDevice?.productName || 'Example Standalone Keyboard';
  const serialNumber = isPlaceholderSerialNumber(rawHidDevice?.serialNumber)
    ? null
    : rawHidDevice?.serialNumber || null;

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily: 'example-standalone-v1',
      vendorId,
      productId,
      productName,
    }),
    extensionId: manifest.id,
    vendorName: 'Example',
    displayName: productName,
    category: manifest.category,
    protocolFamily: 'example-standalone-v1',
    vendorId,
    productId,
    serialNumber,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    capabilities: [],
  };
}

export function createCapabilityProviders() {
  return {};
}

export function WorkspaceComponent({ deviceSummary, uiKit, onBackHome }) {
  const Shell = uiKit?.DriverWorkspaceShell;
  const content = React.createElement(
    'div',
    {
      style: {
        padding: '20px',
        color: 'var(--text-primary)',
        background: 'var(--surface-card)',
        border: '1px solid var(--border-hairline)',
        borderRadius: 'var(--radius-card, 20px)',
      },
    },
    React.createElement(
      'h2',
      { style: { fontSize: '16px', fontWeight: 600, marginBottom: '8px' } },
      deviceSummary?.displayName || manifest.name
    ),
    React.createElement(
      'p',
      { style: { fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px' } },
      '纯独立驱动工作区模板（模式 B）：仅使用主题变量与独立协议逻辑，不强制接入跨品牌功能插件。'
    ),
    React.createElement(
      'button',
      {
        type: 'button',
        onClick: onBackHome,
        style: {
          padding: '6px 12px',
          fontSize: '12px',
          borderRadius: 'var(--radius-control, 10px)',
          border: '1px solid var(--border-hairline)',
          background: 'var(--surface-elevated)',
          color: 'var(--text-primary)',
          cursor: 'pointer',
        },
      },
      '返回首页'
    )
  );

  if (!Shell) return content;
  return React.createElement(Shell, { stage: content });
}

export async function dispose(_session) {}

export const mockDevices = Object.freeze([]);

export default {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  dispose,
  mockDevices,
};
