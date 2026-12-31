import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from '../../node_modules/vite/dist/node/index.js';

import {
  BUILTIN_MODULES,
  registerBuiltinModules,
  sparklinkKeyboardModule,
  mchoseKeyboardModule,
  mchoseMouseModule,
  featAutoSwitchModule,
} from '../../src/modules/index.js';
import templateDeviceModule from '../../src/modules/_template/index.js';
import {
  CapabilityBus,
  ModuleRegistry,
  DeviceHubManager,
  HostPermissionError,
  createHostServices,
  isPlaceholderSerialNumber,
} from '../../src/shell/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODULES_ROOT = path.resolve(__dirname, '../../src/modules');

const DEVICE_MODULES = [sparklinkKeyboardModule, mchoseKeyboardModule, mchoseMouseModule];
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function createSpyHidDevice(spec) {
  const ioCalls = { open: 0, sendReport: 0, sendFeatureReport: 0 };
  return {
    vendorId: spec.vendorId,
    productId: spec.productId,
    productName: spec.productName || '',
    serialNumber: spec.serialNumber ?? '',
    collections: spec.collections || [],
    opened: false,
    ioCalls,
    async open() {
      ioCalls.open += 1;
      throw new Error('match() must never call open()');
    },
    async sendReport() {
      ioCalls.sendReport += 1;
      throw new Error('match() must never call sendReport()');
    },
    async sendFeatureReport() {
      ioCalls.sendFeatureReport += 1;
      throw new Error('match() must never call sendFeatureReport()');
    },
  };
}

// 8 份真实硬件描述符防串包矩阵
const HARDWARE_MATRIX = [
  {
    label: '星闪 ES68 (0x1CA6:0x1C24 UP=0xFFB0)',
    descriptor: {
      vendorId: 0x1ca6,
      productId: 0x1c24,
      productName: 'EWEADN ES68 Dawn',
      serialNumber: 'ES68-SN-001',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
    expectedModuleId: 'sparklink-keyboard',
    expectedRole: 'primary',
    expectedProtocol: 'sparklink-v2',
  },
  {
    label: '星闪 Su66 Max (0x1CA6:0x3009 UP=0xFFB0)',
    descriptor: {
      vendorId: 0x1ca6,
      productId: 0x3009,
      productName: 'Su66 Max',
      serialNumber: 'SU66-SN-001',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
    expectedModuleId: 'sparklink-keyboard',
    expectedRole: 'primary',
    expectedProtocol: 'sparklink-v2',
  },
  {
    label: '迈从 GT 75 (0x3837:0x302D UP=0x0001 U=0x0000)',
    descriptor: {
      vendorId: 0x3837,
      productId: 0x302d,
      productName: 'GT 75',
      serialNumber: '0123456789',
      collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    },
    expectedModuleId: 'mchose-keyboard',
    expectedRole: 'primary',
    expectedProtocol: 'glw',
  },
  {
    label: '迈从 A5 V3 Ultra+ (0x3837:0x1014 UP=0xFF01 RID=0x4D)',
    descriptor: {
      vendorId: 0x3837,
      productId: 0x1014,
      productName: 'MCHOSE A5 V3 Ultra+',
      serialNumber: '0123456789',
      collections: [
        { usagePage: 0xff0b, usage: 0x00c4, outputReports: [{ reportId: 0x2a }] },
        { usagePage: 0xff01, usage: 0x0001, outputReports: [{ reportId: 0x4d }] },
      ],
    },
    expectedModuleId: 'mchose-mouse',
    expectedRole: 'primary',
    expectedProtocol: 'new-v3',
  },
  {
    label: '迈从 MagDock (0x3837:0x1012 UP=0xFF00)',
    descriptor: {
      vendorId: 0x3837,
      productId: 0x1012,
      productName: 'MCHOSE MagDock',
      serialNumber: 'MCHOSEMagDoc001',
      collections: [{ usagePage: 0xff00, usage: 0x0001 }],
    },
    expectedModuleId: 'mchose-mouse',
    expectedRole: 'companion',
    expectedProtocol: 'magdock',
  },
  {
    label: '迈从 K20 GT 音箱 (0x3837:0x60C6 UP=0x000C)',
    descriptor: {
      vendorId: 0x3837,
      productId: 0x60c6,
      productName: 'MCHOSE K20 GT',
      serialNumber: '433137323732382E',
      collections: [{ usagePage: 0x000c, usage: 0x0001 }],
    },
    expectedModuleId: null,
    expectedRole: null,
    expectedProtocol: null,
  },
  {
    label: 'VGN 蜻蜓鼠标 (0x391D:0x1A29)',
    descriptor: {
      vendorId: 0x391d,
      productId: 0x1a29,
      productName: 'VGN Dragonfly Mouse',
      serialNumber: 'DC6B26A805183968',
      collections: [{ usagePage: 0xff00, usage: 0x0001 }],
    },
    expectedModuleId: null,
    expectedRole: null,
    expectedProtocol: null,
  },
  {
    label: '罗技鼠标 (0x046D:0xC547)',
    descriptor: {
      vendorId: 0x046d,
      productId: 0xc547,
      productName: 'Logitech USB Receiver',
      serialNumber: 'LOGI-001',
      collections: [{ usagePage: 0xff00, usage: 0x0001 }],
    },
    expectedModuleId: null,
    expectedRole: null,
    expectedProtocol: null,
  },
];

test('Strict 8-device anti-collision matrix: each device matches at most one module with zero I/O', () => {
  const hubManager = new DeviceHubManager();

  for (const row of HARDWARE_MATRIX) {
    const fakeDev = createSpyHidDevice(row.descriptor);
    const hits = [];

    for (const mod of [...DEVICE_MODULES, templateDeviceModule]) {
      const res = mod.match(fakeDev);
      assert.equal(typeof res?.matched, 'boolean', `${mod.manifest.id}.match must return { matched: boolean }`);
      if (res.matched) {
        hits.push({ id: mod.manifest.id, res });
      }
    }

    // 静态匹配阶段绝对不允许产生任何 HID I/O
    assert.deepEqual(fakeDev.ioCalls, { open: 0, sendReport: 0, sendFeatureReport: 0 }, `${row.label} triggered HID I/O`);

    const classified = hubManager.classifyDevice(fakeDev, DEVICE_MODULES);

    if (row.expectedModuleId === null) {
      assert.equal(hits.length, 0, `Unsupported device "${row.label}" must match 0 modules, got: ${hits.map((h) => h.id).join(', ')}`);
      assert.equal(classified, null, `DeviceHubManager.classifyDevice must return null for "${row.label}"`);
    } else {
      assert.equal(hits.length, 1, `Device "${row.label}" must match exactly 1 module, got: ${hits.map((h) => h.id).join(', ')}`);
      assert.equal(hits[0].id, row.expectedModuleId, `Unexpected module for "${row.label}"`);
      assert.equal(hits[0].res.role, row.expectedRole, `Unexpected role for "${row.label}"`);
      assert.equal(hits[0].res.protocolFamily, row.expectedProtocol, `Unexpected protocolFamily for "${row.label}"`);
      assert.ok(classified && classified.module.manifest.id === row.expectedModuleId);
    }
  }
});

test('Additional protocol boundaries: KB-QHW matches mchose-keyboard; mouse without RID 0x4D is rejected', () => {
  // KB-QHW (UP=0xFF80, U=0x0001)
  const qhwKeyboard = createSpyHidDevice({
    vendorId: 0x3837,
    productId: 0x2025,
    productName: 'MCHOSE G98 V3',
    collections: [{ usagePage: 0xff80, usage: 0x0001 }],
  });
  assert.equal(mchoseKeyboardModule.match(qhwKeyboard).matched, true);
  assert.equal(mchoseKeyboardModule.match(qhwKeyboard).protocolFamily, 'qhw');
  assert.equal(mchoseMouseModule.match(qhwKeyboard).matched, false);
  assert.equal(sparklinkKeyboardModule.match(qhwKeyboard).matched, false);

  // MS-NewV3 错误接口 MI_02&Col01 (UP=0xFF0B 无 0x4D) 与 UP=0xFF01 无 outputReports 必须拒绝
  const mouseWrongCol1 = createSpyHidDevice({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    collections: [{ usagePage: 0xff0b, usage: 0x00c4, outputReports: [{ reportId: 0x2a }] }],
  });
  const mouseNoRid4D = createSpyHidDevice({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    collections: [{ usagePage: 0xff01, usage: 0x0001, outputReports: [{ reportId: 0x11 }] }],
  });
  assert.equal(mchoseMouseModule.match(mouseWrongCol1).matched, false);
  assert.equal(mchoseMouseModule.match(mouseNoRid4D).matched, false);

  // 标准系统键鼠接口 (0x0001:0x0006 / 0x0001:0x0002) 绝对不能被任何模块误匹配
  const stdKb = createSpyHidDevice({
    vendorId: 0x3837,
    productId: 0x302d,
    productName: 'GT 75',
    collections: [{ usagePage: 0x0001, usage: 0x0006 }],
  });
  const stdMouse = createSpyHidDevice({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    collections: [{ usagePage: 0x0001, usage: 0x0002 }],
  });
  for (const mod of DEVICE_MODULES) {
    assert.equal(mod.match(stdKb).matched, false);
    assert.equal(mod.match(stdMouse).matched, false);
  }
});

test('Placeholder SN "0123456789" collision avoidance and MagDock companion attachment via DeviceHubManager', async () => {
  const registry = new ModuleRegistry({ storage: null });
  registerBuiltinModules(registry);
  const hubManager = new DeviceHubManager({ registry });

  assert.equal(isPlaceholderSerialNumber('0123456789'), true);

  const rawDevices = [
    createSpyHidDevice(HARDWARE_MATRIX[2].descriptor), // GT 75 (SN "0123456789")
    createSpyHidDevice(HARDWARE_MATRIX[3].descriptor), // A5 V3 Ultra+ (SN "0123456789")
    createSpyHidDevice(HARDWARE_MATRIX[4].descriptor), // MagDock (companion)
    createSpyHidDevice(HARDWARE_MATRIX[5].descriptor), // K20 GT (ignored)
  ];

  const discovered = await hubManager.discoverDevices(rawDevices);
  assert.equal(discovered.length, 2, 'Only GT 75 and A5 V3 Ultra+ should appear as primary cards (MagDock is companion, K20 GT ignored)');

  const gt75 = discovered.find((d) => d.extensionId === 'mchose-keyboard');
  const a5Mouse = discovered.find((d) => d.extensionId === 'mchose-mouse');
  assert.ok(gt75, 'GT 75 should be discovered');
  assert.ok(a5Mouse, 'A5 V3 Ultra+ should be discovered');

  // 无 SN 碰撞：两款同为 "0123456789" 的设备生成完全不同的稳定 deviceKey 且清除占位 SN
  assert.notEqual(gt75.deviceKey, a5Mouse.deviceKey);
  assert.equal(gt75.deviceKey, 'mchose-keyboard:keyboard:glw:3837:302d:GT 75');
  assert.equal(a5Mouse.deviceKey, 'mchose-mouse:mouse:new-v3:3837:1014:MCHOSE A5 V3 Ultra+');
  assert.equal(gt75.serialNumber, null);
  assert.equal(a5Mouse.serialNumber, null);

  // 硬件真实性：GT 75 纯有线绝无电量，A5 V3 Ultra+ 未读到电量报文前 batteryPercent 必须为 null（不伪造默认值）
  assert.equal(gt75.hasBattery, false);
  assert.equal(gt75.batteryPercent, null);
  assert.equal(a5Mouse.hasBattery, true);
  assert.equal(a5Mouse.batteryPercent, null);

  const unreadMouseProviders = mchoseMouseModule.createCapabilityProviders({ deviceSummary: a5Mouse });
  const unreadBattery = await unreadMouseProviders['cap:battery.status@1'].getBattery();
  assert.equal(unreadBattery.percent, null);

  // MagDock 挂载在 A5 V3 Ultra+ 的 companions 中而非独立主卡片
  assert.equal(Array.isArray(a5Mouse.companions), true);
  assert.equal(a5Mouse.companions.length, 1);
  assert.equal(a5Mouse.companions[0].productId, 0x1012);
  assert.equal(a5Mouse.companions[0].role, 'companion');
});

test('feat-auto-switch works across both sparklink-keyboard and mchose-keyboard via cap:profile.slot@1', async () => {
  const registry = new ModuleRegistry({ storage: null });
  const registered = registerBuiltinModules(registry);
  assert.equal(registered.length, BUILTIN_MODULES.length);
  assert.equal(BUILTIN_MODULES.length, 4);

  const capBus = new CapabilityBus();

  // 分别模拟星闪键盘 ES68 与迈从键盘 GT 75 会话
  const sparklinkSummary = sparklinkKeyboardModule.mockDevices[0];
  const mchoseKbSummary = mchoseKeyboardModule.mockDevices[0];

  const sparklinkSlotLog = [];
  const mchoseSlotLog = [];

  const sparklinkProviders = sparklinkKeyboardModule.createCapabilityProviders({
    deviceSummary: sparklinkSummary,
    onSwitchSlot: (idx) => sparklinkSlotLog.push(idx),
  });
  const mchoseProviders = mchoseKeyboardModule.createCapabilityProviders({
    deviceSummary: mchoseKbSummary,
    onSwitchSlot: (idx) => mchoseSlotLog.push(idx),
  });

  capBus.registerDeviceCapabilities(sparklinkSummary.deviceKey, sparklinkProviders);
  capBus.registerDeviceCapabilities(mchoseKbSummary.deviceKey, mchoseProviders);

  // 同一功能插件 feat-auto-switch 自动注入到星闪键盘与迈从键盘的 device.topbar.badge 槽位
  const sparklinkSlots = registry.getContributedSlots('device.topbar.badge', sparklinkSummary, capBus);
  const mchoseSlots = registry.getContributedSlots('device.topbar.badge', mchoseKbSummary, capBus);

  assert.equal(sparklinkSlots.length, 1);
  assert.equal(sparklinkSlots[0].extensionId, 'feat-auto-switch');
  assert.equal(sparklinkSlots[0].slotId, 'auto-switch-badge');
  assert.equal(typeof sparklinkSlots[0].Component, 'function');

  assert.equal(mchoseSlots.length, 1);
  assert.equal(mchoseSlots[0].extensionId, 'feat-auto-switch');
  assert.equal(mchoseSlots[0].slotId, 'auto-switch-badge');
  assert.equal(typeof mchoseSlots[0].Component, 'function');

  // 通过标准 cap:profile.slot@1 协议切换双品牌板载槽位
  const spProvider = capBus.getProvider(sparklinkSummary.deviceKey, 'cap:profile.slot@1');
  const mcProvider = capBus.getProvider(mchoseKbSummary.deviceKey, 'cap:profile.slot@1');

  await spProvider.switchSlot(2);
  await mcProvider.switchSlot(2);
  assert.equal(await spProvider.getActiveSlot(), 2);
  assert.equal(await mcProvider.getActiveSlot(), 2);
  assert.deepEqual(sparklinkSlotLog, [2]);
  assert.deepEqual(mchoseSlotLog, [2]);
  // GT 75 onboard profile slots are capped at 3 (indices 0..2)
  await mcProvider.switchSlot(3);
  assert.equal(await mcProvider.getActiveSlot(), 2);

  // 独占灯效租约释放时正确调用 restoreHardwareLighting
  let restored = false;
  const leaseBus = new CapabilityBus();
  leaseBus.registerDeviceCapabilities(
    mchoseKbSummary.deviceKey,
    mchoseKeyboardModule.createCapabilityProviders({
      deviceSummary: mchoseKbSummary,
      onRestoreHardwareLighting: () => {
        restored = true;
      },
    })
  );
  const lease = await leaseBus.acquireLease(mchoseKbSummary.deviceKey, 'cap:rgb.live-frame@1', {
    owner: 'feat-test-rgb',
    onRevoke: () => {},
  });
  await lease.provider.writeLiveRgbFrame(new Uint8Array(82 * 3));
  await lease.release();
  assert.equal(restored, true);

  // 无 cap:profile.slot@1 的设备不匹配 feat-auto-switch
  const unsupportedSummary = {
    deviceKey: 'other:other:none:0000:0000:NoSlot',
    extensionId: 'other',
    capabilities: [],
  };
  assert.equal(featAutoSwitchModule.isCompatibleWith(unsupportedSummary, capBus), false);

  // 对接 HostServices：activate(host) 必须走 windowWatcher.subscribe 并受权限校验约束
  let subscribedListener = null;
  let unsubscribed = false;
  const hostWithPerm = createHostServices(
    featAutoSwitchModule.manifest.id,
    featAutoSwitchModule.manifest,
    {
      windowWatcher: {
        subscribe(listener) {
          subscribedListener = listener;
          return () => {
            unsubscribed = true;
          };
        },
      },
    }
  );
  const disposeFeature = featAutoSwitchModule.activate(hostWithPerm);
  assert.equal(typeof subscribedListener, 'function', 'activate(host) must subscribe via host.windowWatcher.subscribe');
  assert.equal(typeof disposeFeature, 'function');
  disposeFeature();
  assert.equal(unsubscribed, true, 'dispose returned by activate(host) must invoke unsubscribe');

  // 缺少 windowWatcher 权限时，activate(host) 必须触发 HostPermissionError（不可绕过权限门禁）
  const hostWithoutPerm = createHostServices(
    featAutoSwitchModule.manifest.id,
    { ...featAutoSwitchModule.manifest, permissions: ['storage'] },
    {
      windowWatcher: {
        subscribe() {
          return () => {};
        },
      },
    }
  );
  assert.throws(() => featAutoSwitchModule.activate(hostWithoutPerm), HostPermissionError);
});

test('Mock devices authenticity & SDK v1 manifest compliance', () => {
  // 星闪键盘模拟设备（ES68 & Su66 Max，纯有线 hasBattery: false）
  assert.equal(sparklinkKeyboardModule.mockDevices.length, 2);
  for (const dev of sparklinkKeyboardModule.mockDevices) {
    assert.equal(dev.hasBattery, false);
    assert.equal(dev.batteryPercent, null);
    assert.equal(dev.serialNumber, null);
    assert.equal(dev.category, 'keyboard');
  }

  // 迈从键盘模拟设备（GT 75，纯有线 hasBattery: false）
  assert.equal(mchoseKeyboardModule.mockDevices.length, 1);
  const gt75Mock = mchoseKeyboardModule.mockDevices[0];
  assert.equal(gt75Mock.displayName, 'MCHOSE GT 75');
  assert.equal(gt75Mock.hasBattery, false);
  assert.equal(gt75Mock.batteryPercent, null);
  assert.equal(gt75Mock.serialNumber, null);

  // 迈从鼠标模拟设备（A5 V3 Ultra+ + MagDock 伴随底座）
  assert.equal(mchoseMouseModule.mockDevices.length, 1);
  const a5Mock = mchoseMouseModule.mockDevices[0];
  assert.equal(a5Mock.displayName, 'MCHOSE A5 V3 Ultra+');
  assert.equal(a5Mock.hasBattery, true);
  assert.equal(a5Mock.serialNumber, null);
  assert.equal(a5Mock.companions.length, 1);
  assert.equal(a5Mock.companions[0].productId, 0x1012);

  // 所有内置模块均满足 sdkApiVersion === 1
  for (const mod of [...BUILTIN_MODULES, templateDeviceModule]) {
    assert.equal(mod.manifest.sdkApiVersion, 1);
  }
});

test('MCHOSE JSX workspaces compile cleanly with OXC and satisfy all security/theme redlines', async () => {
  const jsxFiles = [
    'mchose-keyboard/MchoseKeyboardWorkspace.jsx',
    'mchose-mouse/MchoseMouseWorkspace.jsx',
  ];

  for (const relPath of jsxFiles) {
    const absPath = path.join(MODULES_ROOT, relPath);
    assert.equal(fs.existsSync(absPath), true, `Missing JSX workspace: ${relPath}`);
    const source = fs.readFileSync(absPath, 'utf8');

    const transformed = await transformWithOxc(source, absPath, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });
    assert.ok(transformed.code && transformed.code.length > 0, `Empty OXC output for ${relPath}`);

    // 验证所有相对导入均存在于磁盘
    for (const match of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(absPath), match[1]);
      assert.equal(fs.existsSync(target), true, `Broken relative import "${match[1]}" in ${relPath}`);
    }

    // 必须使用 DriverWorkspaceShell 作为根容器
    assert.match(source, /<DriverWorkspaceShell\b/);
  }

  // 遍历所有 modules 文件执行安全与视觉门禁
  const allFiles = [
    '_template/index.js',
    'sparklink-keyboard/index.js',
    'mchose-keyboard/index.js',
    'mchose-keyboard/MchoseKeyboardWorkspace.jsx',
    'mchose-mouse/index.js',
    'mchose-mouse/MchoseMouseWorkspace.jsx',
    'feat-auto-switch/index.js',
    'index.js',
  ];

  for (const relPath of allFiles) {
    const source = fs.readFileSync(path.join(MODULES_ROOT, relPath), 'utf8');
    assert.equal(EMOJI_RE.test(source), false, `${relPath} must not contain emojis`);
    assert.equal(/\b(?:alert|confirm|prompt)\s*\(/.test(source), false, `${relPath} must not use alert/confirm/prompt`);
    assert.equal(/\beval\s*\(/.test(source), false, `${relPath} must not use eval()`);
    assert.equal(/\.node['"`]/.test(source), false, `${relPath} must not reference native .node modules`);
    assert.equal(/#(?:ffffff|000000)\b/i.test(source), false, `${relPath} must not hardcode #ffffff or #000000`);
    assert.equal(source.includes('transition-all'), false, `${relPath} must not use transition-all`);
    assert.equal(source.includes('font-black'), false, `${relPath} must not use font-black`);
    assert.equal(source.includes('animate-pulse'), false, `${relPath} must not use animate-pulse`);
    assert.equal(source.includes('animate-ping'), false, `${relPath} must not use animate-ping`);
  }
});
