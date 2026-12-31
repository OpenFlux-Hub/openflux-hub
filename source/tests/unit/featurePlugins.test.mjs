import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from '../../node_modules/vite/dist/node/index.js';

import featGifLightingModule, {
  GIF_LIGHTING_PRESETS,
  RGB_LIVE_CAPABILITY_ID,
  applyBrightnessToRgbFrame,
  generatePresetFrames,
  isCompatibleWith,
  manifest as gifManifest,
  sampleRgbaToKeyRgb,
  slotComponents as gifSlotComponents,
} from '../../src/modules/feat-gif-lighting/index.js';
import sparklinkKeyboardModule from '../../src/modules/sparklink-keyboard/index.js';
import mchoseKeyboardModule from '../../src/modules/mchose-keyboard/index.js';
import {
  CapabilityBus,
  HostPermissionError,
  ModuleRegistry,
  createHostServices,
  validateManifest,
} from '../../src/shell/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');
const GIF_INDEX_PATH = path.join(SRC_ROOT, 'modules/feat-gif-lighting/index.js');
const GIF_PANEL_PATH = path.join(SRC_ROOT, 'modules/feat-gif-lighting/GifLightingPanel.jsx');
const DISCOVERY_BANNER_PATH = path.join(SRC_ROOT, 'components/ExtensionDiscoveryBanner.jsx');

const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('feat-gif-lighting satisfies SDK v1 feature plugin manifest and slot contribution contract', () => {
  assert.equal(gifManifest.id, 'feat-gif-lighting');
  assert.equal(gifManifest.type, 'feature');
  assert.equal(gifManifest.version, '1.0.0');
  assert.equal(gifManifest.sdkApiVersion, 1);
  assert.deepEqual([...gifManifest.requires], ['cap:rgb.live-frame@1']);
  assert.deepEqual([...gifManifest.permissions], ['storage', 'blobStorage', 'notify']);

  const validation = validateManifest(gifManifest);
  assert.equal(validation.valid, true, `Manifest errors: ${validation.errors.join('; ')}`);

  // 验证 contributes.slots 精确声明 subtab 与 stage.overlay 两个槽位
  const slots = gifManifest.contributes?.slots || [];
  assert.equal(slots.length, 2);

  const subtabSlot = slots.find((s) => s.slot === 'device.lighting.subtab');
  assert.ok(subtabSlot, 'Missing device.lighting.subtab contribution');
  assert.equal(subtabSlot.id, 'gif-lighting');
  assert.equal(subtabSlot.label, 'GIF 灯效');
  assert.equal(subtabSlot.icon, 'Film');
  assert.equal(subtabSlot.order, 50);

  const overlaySlot = slots.find((s) => s.slot === 'device.stage.overlay');
  assert.ok(overlaySlot, 'Missing device.stage.overlay contribution');
  assert.equal(overlaySlot.id, 'gif-stream-badge');
  assert.equal(overlaySlot.label, 'GIF 实时输出');
  assert.equal(overlaySlot.order, 50);

  // 验证 slotComponents 与 manifest 槽位一一对应
  assert.equal(typeof gifSlotComponents['gif-lighting'], 'function');
  assert.equal(typeof gifSlotComponents['gif-stream-badge'], 'function');
  assert.equal(typeof featGifLightingModule.activate, 'function');
  assert.equal(typeof featGifLightingModule.isCompatibleWith, 'function');
});

test('feat-gif-lighting isCompatibleWith works cross-brand across SparkLink, MCHOSE, and Lingbao', () => {
  const capBus = new CapabilityBus();
  const registry = new ModuleRegistry({ storage: null });
  registry.register(featGifLightingModule);

  const sparklinkSummary = {
    deviceKey: 'sparklink-keyboard:keyboard:sparklink-v2:1ca6:1c24:EWEADN ES68 Dawn',
    extensionId: 'sparklink-keyboard',
    vendorName: 'SparkLink',
    displayName: 'EWEADN ES68 Dawn',
    keyCount: 68,
    capabilities: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
  };
  const mchoseSummary = {
    deviceKey: 'mchose-keyboard:keyboard:glw:3837:302d:GT 75',
    extensionId: 'mchose-keyboard',
    vendorName: 'MCHOSE',
    displayName: 'MCHOSE GT 75',
    keyCount: 82,
    capabilities: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
  };
  const lingbaoSummary = {
    deviceKey: 'lingbao-keyboard:keyboard:lingbao-v1:320f:5088:Lingbao K98 Screen',
    extensionId: 'lingbao-keyboard',
    vendorName: 'Lingbao',
    displayName: 'Lingbao K98 Screen',
    keyCount: 98,
    capabilities: ['cap:rgb.live-frame@1', 'cap:profile.slot@1', 'cap:screen.frame@1'],
  };
  const unsupportedSummary = {
    deviceKey: 'generic-pad:pad:hid:1234:5678:NoRgbPad',
    extensionId: 'generic-pad',
    vendorName: 'Generic',
    displayName: 'NoRgbPad',
    capabilities: ['cap:profile.slot@1'],
  };

  capBus.registerDeviceCapabilities(
    sparklinkSummary.deviceKey,
    sparklinkKeyboardModule.createCapabilityProviders({ deviceSummary: sparklinkSummary })
  );
  capBus.registerDeviceCapabilities(
    mchoseSummary.deviceKey,
    mchoseKeyboardModule.createCapabilityProviders({ deviceSummary: mchoseSummary })
  );
  capBus.registerDeviceCapabilities(lingbaoSummary.deviceKey, {
    [RGB_LIVE_CAPABILITY_ID]: {
      getMatrixMeta: () => ({ rows: 6, cols: 18, keyCount: 98 }),
      writeLiveRgbFrame: async () => {},
      restoreHardwareLighting: async () => {},
    },
  });
  capBus.registerDeviceCapabilities(unsupportedSummary.deviceKey, {
    'cap:profile.slot@1': {
      getSlots: async () => [],
      getActiveSlot: async () => 0,
      switchSlot: async () => 0,
    },
  });

  // 跨品牌三家设备全部兼容（支持设备级 capClient、总线级 capBus 与纯 summary 判定）
  for (const summary of [sparklinkSummary, mchoseSummary, lingbaoSummary]) {
    assert.equal(
      isCompatibleWith(summary, capBus.createDeviceClient(summary.deviceKey)),
      true,
      `${summary.vendorName} device client should be compatible`
    );
    assert.equal(
      isCompatibleWith(summary, capBus),
      true,
      `${summary.vendorName} bus client should be compatible`
    );
    assert.equal(
      isCompatibleWith(summary, null),
      true,
      `${summary.vendorName} summary fallback should be compatible`
    );

    // 验证 ModuleRegistry 自动为三家设备注入 subtab 与 stage.overlay 两个槽位
    const subtabs = registry.getContributedSlots('device.lighting.subtab', summary, capBus);
    assert.equal(subtabs.length, 1);
    assert.equal(subtabs[0].extensionId, 'feat-gif-lighting');
    assert.equal(subtabs[0].slotId, 'gif-lighting');

    const overlays = registry.getContributedSlots('device.stage.overlay', summary, capBus);
    assert.equal(overlays.length, 1);
    assert.equal(overlays[0].extensionId, 'feat-gif-lighting');
    assert.equal(overlays[0].slotId, 'gif-stream-badge');
  }

  // 无 cap:rgb.live-frame@1 的设备必须返回不兼容且不注入槽位
  assert.equal(
    isCompatibleWith(unsupportedSummary, capBus.createDeviceClient(unsupportedSummary.deviceKey)),
    false
  );
  assert.equal(isCompatibleWith(unsupportedSummary, capBus), false);
  assert.equal(
    registry.getContributedSlots('device.lighting.subtab', unsupportedSummary, capBus).length,
    0
  );
  assert.equal(
    registry.getContributedSlots('device.stage.overlay', unsupportedSummary, capBus).length,
    0
  );
});

test('CapabilityBus exclusive lease: acquire, preempt onRevoke callback, and final release restoreHardwareLighting', async () => {
  const capBus = new CapabilityBus();
  const deviceKey = 'mchose-keyboard:keyboard:glw:3837:302d:GT 75';
  const writtenFrames = [];
  let restoreCalls = 0;

  capBus.registerDeviceCapabilities(
    deviceKey,
    mchoseKeyboardModule.createCapabilityProviders({
      deviceSummary: { deviceKey, keyCount: 82 },
      onWriteLiveRgbFrame: (frame) => {
        writtenFrames.push(new Uint8Array(frame));
      },
      onRestoreHardwareLighting: () => {
        restoreCalls += 1;
      },
    })
  );

  // 1. GIF 插件通过设备作用域客户端申请独占租约并推流一帧
  const deviceClient = capBus.createDeviceClient(deviceKey);
  const revokeEvents = [];
  const gifLease = deviceClient.acquireLease(RGB_LIVE_CAPABILITY_ID, {
    owner: 'feat-gif-lighting',
    onRevoke: (evt) => {
      revokeEvents.push(evt);
    },
  });

  assert.equal(gifLease.isActive(), true);
  assert.equal(capBus.getActiveLease(deviceKey, RGB_LIVE_CAPABILITY_ID)?.owner, 'feat-gif-lighting');

  const frames = generatePresetFrames('aurora-wave', 82);
  await gifLease.provider.writeLiveRgbFrame(frames[0]);
  assert.equal(writtenFrames.length, 1);
  assert.equal(writtenFrames[0].length, 82 * 3);
  assert.equal(restoreCalls, 0);

  // 2. 另一功能插件（如 feat-audio-sync）抢占同一独占能力，触发 GIF 的 onRevoke
  const audioRevokeEvents = [];
  const audioHost = createHostServices(
    'feat-audio-sync',
    {
      id: 'feat-audio-sync',
      type: 'feature',
      name: '音频律动灯效',
      version: '1.0.0',
      sdkApiVersion: 1,
      permissions: ['storage', 'audioSpectrum', 'notify'],
    },
    { capabilityBus: capBus }
  );

  const audioLease = audioHost.capabilities.acquireLease(deviceKey, RGB_LIVE_CAPABILITY_ID, {
    owner: 'feat-audio-sync',
    onRevoke: (evt) => {
      audioRevokeEvents.push(evt);
    },
  });

  assert.equal(revokeEvents.length, 1, 'Previous owner onRevoke must be called on preemption');
  assert.equal(revokeEvents[0].reason, 'preempted');
  assert.equal(revokeEvents[0].previousOwner, 'feat-gif-lighting');
  assert.equal(revokeEvents[0].nextOwner, 'feat-audio-sync');
  assert.equal(gifLease.isActive(), false, 'Preempted lease must become inactive');
  assert.equal(audioLease.isActive(), true);
  assert.equal(capBus.getActiveLease(deviceKey, RGB_LIVE_CAPABILITY_ID)?.owner, 'feat-audio-sync');
  assert.equal(restoreCalls, 0, 'Preemption handoff must not restore hardware lighting yet');

  // 旧租约重复 release 必须是无副作用幂等操作，绝不能误恢复新持有者的灯效
  assert.equal(gifLease.release(), false);
  assert.equal(restoreCalls, 0);

  // 3. 最后一个持有者释放租约时，自动调用 restoreHardwareLighting 还原硬件板载灯效
  assert.equal(audioLease.release(), true);
  assert.equal(audioLease.isActive(), false);
  assert.equal(audioRevokeEvents.length, 0);
  assert.equal(capBus.getActiveLease(deviceKey, RGB_LIVE_CAPABILITY_ID), null);
  assert.equal(restoreCalls, 1, 'Releasing final active lease must trigger restoreHardwareLighting');

  // 验证 host.blobStorage 权限隔离（feat-gif-lighting 拥有 blobStorage，缺失时抛 HostPermissionError）
  const blobStore = new Map();
  const gifHost = createHostServices(gifManifest.id, gifManifest, {
    blobStore,
    capabilityBus: capBus,
  });
  await gifHost.blobStorage.put('sample', { frames: [Array.from(frames[0])] });
  const loaded = await gifHost.blobStorage.get('sample');
  assert.equal(loaded.frames[0].length, 82 * 3);
  await gifHost.blobStorage.delete('sample');
  assert.equal(await gifHost.blobStorage.get('sample'), null);

  const restrictedHost = createHostServices(
    'feat-no-blob',
    { ...gifManifest, id: 'feat-no-blob', permissions: ['storage'] },
    { blobStore }
  );
  await assert.rejects(
    () => restrictedHost.blobStorage.put('denied', { ok: false }),
    HostPermissionError
  );
});

test('generatePresetFrames outputs accurate Uint8Array(keyCount * 3) frames with heartbeat-ecg as sole default preset', () => {
  assert.equal(GIF_LIGHTING_PRESETS.length, 1);
  assert.equal(GIF_LIGHTING_PRESETS[0].id, 'heartbeat-ecg');
  assert.equal(GIF_LIGHTING_PRESETS[0].label, '心电图');
  const expectedCounts = {
    'heartbeat-ecg': 20,
    'esports-spectrum': 16,
    'aurora-wave': 24,
    'starflow-pulse': 20,
  };

  for (const [presetId, expectedFrames] of Object.entries(expectedCounts)) {
    for (const keyCount of [1, 68, 82, 98]) {
      const frames = generatePresetFrames(presetId, keyCount);
      assert.equal(frames.length, expectedFrames, `${presetId} must generate ${expectedFrames} frames`);
      for (const frame of frames) {
        assert.ok(frame instanceof Uint8Array, `${presetId} frame must be Uint8Array`);
        assert.equal(frame.length, keyCount * 3, `${presetId} frame length must equal keyCount * 3`);
      }

      // 确保多帧之间存在真实的动态变化（非静态复制）
      if (keyCount >= 68) {
        let diffBytes = 0;
        const f0 = frames[0];
        const fMid = frames[Math.floor(frames.length / 2)];
        for (let i = 0; i < f0.length; i += 1) {
          if (f0[i] !== fMid[i]) diffBytes += 1;
        }
        assert.ok(diffBytes > 12, `${presetId} must animate smoothly across frames (got ${diffBytes} diffs)`);
      }
    }
  }

  // 未知预设名安全回退至默认预设（心电图 20 帧）
  const fallback = generatePresetFrames('unknown-preset-id', 68);
  assert.equal(fallback.length, 20);
  assert.equal(fallback[0].length, 68 * 3);
});

test('sampleRgbaToKeyRgb accurately samples RGBA buffers with spatial mapping, alpha, and brightness', () => {
  // 1. 纯色 RGBA 缓冲验证亮度 100% / 50% / 0%
  const w = 16;
  const h = 8;
  const solidRgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    solidRgba[i * 4] = 200;
    solidRgba[i * 4 + 1] = 100;
    solidRgba[i * 4 + 2] = 50;
    solidRgba[i * 4 + 3] = 255;
  }

  const keyCount = 82;
  const full = sampleRgbaToKeyRgb(solidRgba, w, h, keyCount, 100);
  assert.ok(full instanceof Uint8Array);
  assert.equal(full.length, keyCount * 3);
  for (let k = 0; k < keyCount; k += 1) {
    assert.equal(full[k * 3], 200);
    assert.equal(full[k * 3 + 1], 100);
    assert.equal(full[k * 3 + 2], 50);
  }

  const half = sampleRgbaToKeyRgb(solidRgba, w, h, keyCount, 50);
  assert.equal(half.length, keyCount * 3);
  assert.equal(half[0], 100);
  assert.equal(half[1], 50);
  assert.equal(half[2], 25);

  const zero = sampleRgbaToKeyRgb(solidRgba, w, h, keyCount, 0);
  assert.equal(zero.length, keyCount * 3);
  assert.ok(zero.every((v) => v === 0));

  // 2. 左红右蓝分区图验证空间采样映射准确性（1行4键）
  const splitW = 8;
  const splitH = 2;
  const splitRgba = new Uint8ClampedArray(splitW * splitH * 4);
  for (let y = 0; y < splitH; y += 1) {
    for (let x = 0; x < splitW; x += 1) {
      const p = (y * splitW + x) * 4;
      if (x < splitW / 2) {
        splitRgba[p] = 240;
        splitRgba[p + 1] = 20;
        splitRgba[p + 2] = 10;
      } else {
        splitRgba[p] = 10;
        splitRgba[p + 1] = 40;
        splitRgba[p + 2] = 250;
      }
      splitRgba[p + 3] = 255;
    }
  }
  const sampled4 = sampleRgbaToKeyRgb(splitRgba, splitW, splitH, 4, 100);
  assert.equal(sampled4.length, 12);
  // 左侧键偏红，右侧键偏蓝
  assert.equal(sampled4[0], 240);
  assert.equal(sampled4[2], 10);
  assert.equal(sampled4[9], 10);
  assert.equal(sampled4[11], 250);

  // 3. 全透明像素预乘 alpha 归零，不产生白边噪点
  const transparent = new Uint8ClampedArray(4 * 4 * 4);
  for (let i = 0; i < 16; i += 1) {
    transparent[i * 4] = 255;
    transparent[i * 4 + 1] = 255;
    transparent[i * 4 + 2] = 255;
    transparent[i * 4 + 3] = 0;
  }
  const sampledTrans = sampleRgbaToKeyRgb(transparent, 4, 4, 6, 100);
  assert.equal(sampledTrans.length, 18);
  assert.ok(sampledTrans.every((v) => v === 0));

  // 4. applyBrightnessToRgbFrame 与非法参数防御
  const dimmed = applyBrightnessToRgbFrame(new Uint8Array([100, 200, 50]), 50);
  assert.deepEqual([...dimmed], [50, 100, 25]);
  assert.equal(sampleRgbaToKeyRgb(null, 0, 0, 10, 100).length, 30);
});

test('GifLightingPanel.jsx and ExtensionDiscoveryBanner.jsx compile cleanly via Vite/OXC and pass all redlines', async () => {
  const jsxTargets = [
    { label: 'GifLightingPanel.jsx', absPath: GIF_PANEL_PATH },
    { label: 'ExtensionDiscoveryBanner.jsx', absPath: DISCOVERY_BANNER_PATH },
  ];

  for (const { label, absPath } of jsxTargets) {
    assert.equal(fs.existsSync(absPath), true, `Missing JSX component: ${label}`);
    const source = fs.readFileSync(absPath, 'utf8');

    const transformed = await transformWithOxc(source, absPath, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });
    assert.ok(
      transformed.code && transformed.code.length > 0,
      `OXC compilation returned empty code for ${label}`
    );

    // 验证全部相对路径导入真实存在
    for (const match of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const resolved = path.resolve(path.dirname(absPath), match[1]);
      assert.equal(fs.existsSync(resolved), true, `Broken relative import "${match[1]}" in ${label}`);
    }
  }

  // 安全红线、零 Emoji、零硬编码白黑底色与样式纪律检查
  const allOwnedFiles = [
    { label: 'feat-gif-lighting/index.js', absPath: GIF_INDEX_PATH },
    { label: 'feat-gif-lighting/GifLightingPanel.jsx', absPath: GIF_PANEL_PATH },
    { label: 'ExtensionDiscoveryBanner.jsx', absPath: DISCOVERY_BANNER_PATH },
  ];

  for (const { label, absPath } of allOwnedFiles) {
    const source = fs.readFileSync(absPath, 'utf8');
    assert.equal(EMOJI_RE.test(source), false, `${label} must contain zero Emoji characters`);
    assert.doesNotMatch(
      source,
      /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/,
      `${label} must not call native alert/confirm/prompt`
    );
    assert.doesNotMatch(
      source,
      /\beval\s*\(|\bnew\s+Function\s*\(/,
      `${label} must not call eval or new Function`
    );
    assert.doesNotMatch(
      source,
      /#(?:fff|ffffff|000|000000)\b/i,
      `${label} must not hardcode white/black hex colors`
    );
    assert.equal(source.includes('transition-all'), false, `${label} must not use transition-all`);
    assert.equal(source.includes('font-black'), false, `${label} must not use font-black`);
    assert.equal(source.includes('animate-pulse'), false, `${label} must not use animate-pulse`);
    assert.equal(source.includes('animate-ping'), false, `${label} must not use animate-ping`);
  }

  // 验证 GifLightingPanel 使用 ui-kit 语义原语与关键交互元素
  const gifPanelSrc = fs.readFileSync(GIF_PANEL_PATH, 'utf8');
  for (const symbol of [
    'SettingGroup',
    'SettingRow',
    'ToggleSetting',
    'OptionChipGroup',
    'Button',
    'Badge',
    'Slider',
  ]) {
    assert.ok(gifPanelSrc.includes(symbol), `GifLightingPanel.jsx must use ui-kit ${symbol}`);
  }
  const gifIndexSrc = fs.readFileSync(GIF_INDEX_PATH, 'utf8');
  assert.ok(gifPanelSrc.includes('开始实时输出'));
  assert.ok(gifPanelSrc.includes('停止输出'));
  assert.ok(gifPanelSrc.includes('acquireLease'));
  assert.ok(gifPanelSrc.includes('writeLiveRgbFrame') || gifIndexSrc.includes('writeLiveRgbFrame'));
  assert.ok(gifPanelSrc.includes('onRevoke'));
  assert.ok(gifPanelSrc.includes('blobStorage'));

  // 验证 ExtensionDiscoveryBanner 契约与主题 CSS 变量
  const bannerSrc = fs.readFileSync(DISCOVERY_BANNER_PATH, 'utf8');
  for (const requiredToken of [
    'recommendations = []',
    'onInstallOne',
    'onOpenStore',
    'onDismiss',
    'return null;',
    '官方已验签',
    '一键安装',
    '查看扩展仓库',
    '忽略',
    'var(--surface-glass-card)',
    'var(--text-primary)',
    'var(--border-hairline)',
    'var(--accent-color)',
  ]) {
    assert.ok(
      bannerSrc.includes(requiredToken),
      `ExtensionDiscoveryBanner.jsx must include "${requiredToken}"`
    );
  }
});
