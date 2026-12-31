import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_SIMULATED_DEVICES,
  PLUGIN_SIMULATED_DEVICES,
  rgbSyncEngine,
} from '../../src/services/rgbSyncEngine.js';
import { capabilityBus } from '../../src/shell/CapabilityBus.js';

const CAP_RGB = 'cap:rgb.live-frame@1';

test('DEFAULT_SIMULATED_DEVICES removes K20 GT and keeps GT 75 and MagDock', () => {
  const names = DEFAULT_SIMULATED_DEVICES.map((d) => d.name);
  assert.equal(names.some((n) => /k20\s*gt/i.test(n)), false, 'K20 GT must not remain in DEFAULT_SIMULATED_DEVICES');
  assert.equal(names.includes('GT 75'), true);
  assert.equal(names.includes('MagDock'), true);
});

test('getDevices filters out disconnected, mock, and stale capabilityBus ghost keyboards after catalog sync', () => {
  const realKey = 'mchose-keyboard:keyboard:glw:3837:302d:MCHOSE GT 75';
  const disconnectedKey = 'sparklink-keyboard:keyboard:sparklink:stale-unconnected';
  const mockKey = 'via-keyboard:keyboard:via:demo-mock';
  const ghostBusKey = 'sparklink-keyboard:keyboard:sparklink:old-scope-ghost';

  const makeProvider = (isMock = false) => ({
    getMatrixMeta: () => ({ rows: 5, cols: 15, keyCount: 81, vendor: 'MCHOSE', category: 'keyboard', isMock }),
    writeLiveRgbFrame: async () => {},
    restoreHardwareLighting: async () => ({ restored: true }),
  });

  const prevSim = rgbSyncEngine.getLiveConfig().showSimulatedDevices;
  const prevPlugins = rgbSyncEngine.getEcosystemPluginsEnabled();
  try {
    rgbSyncEngine.updateConfig({ showSimulatedDevices: false });
    rgbSyncEngine.setEcosystemPluginsEnabled({ openRgb: false, razerChroma: false, rgbNetwork: false });

    capabilityBus.registerDeviceCapabilities(realKey, { [CAP_RGB]: makeProvider(false) });
    capabilityBus.registerDeviceCapabilities(disconnectedKey, { [CAP_RGB]: makeProvider(false) });
    capabilityBus.registerDeviceCapabilities(mockKey, { [CAP_RGB]: makeProvider(true) });
    capabilityBus.registerDeviceCapabilities(ghostBusKey, { [CAP_RGB]: makeProvider(false) });

    rgbSyncEngine.syncRealDeviceCatalog([
      { deviceKey: realKey, name: 'MCHOSE GT 75', brand: 'MCHOSE', category: 'keyboard', connected: true, isMock: false },
      { deviceKey: disconnectedKey, name: '未连接星闪', brand: 'SparkLink', category: 'keyboard', connected: false, isMock: false },
      { deviceKey: mockKey, name: 'Mock VIA', brand: 'VIA', category: 'keyboard', connected: true, isMock: true },
    ]);

    const visibleKeys = rgbSyncEngine.getDevices().map((d) => d.deviceKey);
    assert.deepEqual(visibleKeys, [realKey]);
  } finally {
    capabilityBus.unregisterDevice(realKey);
    capabilityBus.unregisterDevice(disconnectedKey);
    capabilityBus.unregisterDevice(mockKey);
    capabilityBus.unregisterDevice(ghostBusKey);
    rgbSyncEngine.syncRealDeviceCatalog([]);
    rgbSyncEngine.setEcosystemPluginsEnabled(prevPlugins);
    rgbSyncEngine.updateConfig({ showSimulatedDevices: prevSim });
  }
});

test('ecosystem plugin simulated devices appear only when showSimulatedDevices and plugin are both enabled', () => {
  const prevSim = rgbSyncEngine.getLiveConfig().showSimulatedDevices;
  const prevPlugins = rgbSyncEngine.getEcosystemPluginsEnabled();
  try {
    rgbSyncEngine.syncRealDeviceCatalog([]);
    rgbSyncEngine.updateConfig({ showSimulatedDevices: true });
    rgbSyncEngine.setEcosystemPluginsEnabled({ openRgb: false, razerChroma: false, rgbNetwork: false });

    let simNames = rgbSyncEngine.getDevices().map((d) => d.name);
    assert.deepEqual(simNames, ['GT 75', 'MagDock']);

    // 开启 OpenRGB 插件后应追加主板、内存、风扇、水冷 4 件模拟生态外设
    rgbSyncEngine.setEcosystemPluginsEnabled({ openRgb: true });
    const openRgbIds = PLUGIN_SIMULATED_DEVICES.openRgb.map((d) => d.id);
    let currentIds = rgbSyncEngine.getDevices().map((d) => d.id);
    for (const id of openRgbIds) assert.equal(currentIds.includes(id), true);

    // 开启 Chroma 与局域网灯具插件
    rgbSyncEngine.setEcosystemPluginsEnabled({ razerChroma: true, rgbNetwork: true });
    currentIds = rgbSyncEngine.getDevices().map((d) => d.id);
    assert.equal(currentIds.includes('sim:plugin:chroma:mouse'), true);
    assert.equal(currentIds.includes('sim:plugin:network:wled'), true);

    // 关闭模拟演示外设后，所有模拟设备应全部隐藏
    rgbSyncEngine.updateConfig({ showSimulatedDevices: false });
    assert.equal(rgbSyncEngine.getDevices().length, 0);

    // 重新开启模拟演示但关闭 OpenRGB，OpenRGB 模拟外设不再出现
    rgbSyncEngine.setEcosystemPluginsEnabled({ openRgb: false, razerChroma: false, rgbNetwork: false });
    rgbSyncEngine.updateConfig({ showSimulatedDevices: true });
    simNames = rgbSyncEngine.getDevices().map((d) => d.name);
    assert.deepEqual(simNames, ['GT 75', 'MagDock']);
  } finally {
    rgbSyncEngine.setEcosystemPluginsEnabled(prevPlugins);
    rgbSyncEngine.updateConfig({ showSimulatedDevices: prevSim });
  }
});
