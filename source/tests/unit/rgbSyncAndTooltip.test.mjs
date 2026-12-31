import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { capabilityBus } from '../../src/shell/CapabilityBus.js';
import {
  CALIBRATION_TEST_COLORS,
  COLOR_CALIBRATION_PRESETS,
  COLOR_CHANNEL_ORDERS,
  CUSTOM_SHADER_PATTERNS,
  GAME_REACTIVE_PRESETS,
  LAYER_BLEND_OPTIONS,
  MAX_CUSTOM_SCENES,
  MAX_EFFECT_LAYERS,
  MUSIC_PROFILE_OPTIONS,
  MUSIC_STYLE_OPTIONS,
  RGB_SYNC_CAPABILITY_ID,
  RGB_SYNC_EFFECTS,
  RGB_SYNC_LEASE_OWNER,
  RGB_SYNC_SCENES,
  SCENE_KEY_EFFECTS,
  DEFAULT_CANVAS_VIEWPORT,
  INFINITE_CANVAS_MAX_ZOOM,
  INFINITE_CANVAS_MIN_ZOOM,
  applyColorCalibration,
  applySaturationToRgb,
  clampPointToRotatedRect,
  computeKeycapSampleOffsets,
  computeLogSpectrumAndBeat,
  computeProportionalResizeRect,
  computeZoomAtCursor,
  deviceLocalToWorld,
  evaluateCanvasColorAt,
  evaluateEffectLayerLocalColor,
  evaluateLayeredCanvasColorAt,
  isFullScreenCrop,
  normalizeKeyTriggerConfig,
  normalizeNotificationLightingConfig,
  normalizeScreenCrop,
  resolveAspectLockedDeviceRect,
  resolveKeyCodeToNormalizedPoint,
  resolveKeyTriggerPoint,
  resolveScreenSampleCoords,
  rgbSyncEngine,
  sampleDeviceMatrixFrame,
  shouldDispatchDeviceFrame,
  shouldAutoCaptureAudio,
  shouldIgnoreKeydownForRgbRipple,
  worldToLayerLocal,
} from '../../src/services/rgbSyncEngine.js';
import {
  MEDIA_IDB_MAX_FILE_BYTES,
  deleteMediaBlobFromStore,
  hydrateMediaAssetFromStore,
  loadMediaBlobFromStore,
  mapMediaUv,
  pruneOrphanMediaBlobs,
  resolveMediaFrameIndex,
  sampleMediaAssetAt,
  saveMediaBlobToStore,
} from '../../src/services/rgbMediaDecoder.js';
import { resolveRgbDeviceGeometry } from '../../src/services/rgbDeviceLayouts.js';
import net from 'node:net';
import dgram from 'node:dgram';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {
  OPENRGB_PKT,
  OPENRGB_TYPE_LABELS,
  OpenRgbClient,
  buildOpenRgbPacket,
  isLoopbackHost,
  mapOpenRgbTypeToCategory,
  parseOpenRgbControllerData,
  parseOpenRgbHeader,
} = require('../../electron/openrgbClient.js');
const {
  OPENRGB_OFFICIAL_RELEASES_URL,
  buildOpenRgbLaunchArgs,
  detectInstalledOpenRgb,
  downloadAndInstallOpenRgb,
  isAllowedOpenRgbDownloadUrl,
  isValidOpenRgbExePath,
  parseOfficialReleasesHtml,
  removeManagedOpenRgbRuntime,
  resolveManagedOpenRgbDir,
  saveCustomOpenRgbPath,
} = require('../../electron/openrgbManager.js');
const {
  CS2_GSI_FILENAME,
  DOTA2_GSI_FILENAME,
  buildCs2GsiConfigText,
  buildDota2GsiConfigText,
  createGameLinkManager,
  installCs2GsiConfig,
  installDota2GsiConfig,
  normalizeCs2GsiPayload,
  normalizeDota2GsiPayload,
  normalizeLolLivePayload,
  normalizeWarThunderPayload,
  parseForzaUdpPacket,
  parseSteamLibraryVdf,
  removeCs2GsiConfig,
  removeDota2GsiConfig,
} = require('../../electron/gameLinkManager.js');
const {
  buildAgentHookSnippets,
  createAiControlBridge,
} = require('../../electron/aiControlBridge.js');
import http from 'node:http';
import os from 'node:os';
import {
  normalizeOpenRgbController,
  resolveOpenRgbBridgeHint,
  validateOpenRgbEndpoint,
} from '../../src/services/openrgbBridge.js';
import { migrateNativeTitle } from '../../src/utils/globalTooltipHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');

const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
const mainSrc = fs.readFileSync(path.join(SRC_ROOT, 'main.jsx'), 'utf8');
const indexCssSrc = fs.readFileSync(path.join(SRC_ROOT, 'index.css'), 'utf8');
const workspaceSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');

test('GlobalTooltipOverlay is mounted at app root and themed CSS replaces native title popups', () => {
  assert.ok(
    mainSrc.includes("import { GlobalTooltipOverlay } from './components/ui/GlobalTooltipOverlay.jsx'") &&
      mainSrc.includes('<GlobalTooltipOverlay />'),
    'main.jsx must mount GlobalTooltipOverlay inside ThemeProvider'
  );
  assert.ok(
    indexCssSrc.includes('.af-global-tooltip[popover]') &&
      indexCssSrc.includes('.af-global-tooltip__arrow') &&
      indexCssSrc.includes('html[data-performance-mode="concise"] .af-global-tooltip'),
    'index.css must style theme-synced global tooltip for both high and concise modes'
  );

  // Verify native title -> data-tooltip migration preserves icon-only button accessible name
  const attrs = new Map([['title', '外观与壁纸中心']]);
  const fakeBtn = {
    textContent: '',
    hasAttribute: (k) => attrs.has(k),
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
  };

  const migrated = migrateNativeTitle(fakeBtn);
  assert.equal(migrated, '外观与壁纸中心');
  assert.equal(attrs.has('title'), false, 'Native title attribute must be removed immediately');
  assert.equal(attrs.get('data-tooltip'), '外观与壁纸中心');
  assert.equal(attrs.get('aria-label'), '外观与壁纸中心');
});

test('Topbar dynamically mounts RGB Sync via global.tool plugin dock and lazy-loads workspace', () => {
  assert.ok(
    appSrc.includes("const RgbSyncWorkspace = React.lazy(() => import('./components/RgbSyncWorkspace.jsx'))") ||
      appSrc.includes("const RgbSyncWorkspace = React.lazy(() => retryImport(() => import('./components/RgbSyncWorkspace.jsx')))"),
    'RgbSyncWorkspace must be lazy-loaded so disabled plugin has zero runtime overhead'
  );
  assert.ok(
    appSrc.includes('data-testid="topbar-plugin-dock"') &&
      appSrc.includes("slot.slotId === 'rgb-sync-studio' && isRgbSyncPluginEnabled") &&
      appSrc.includes("slot.slotId === 'auto-switch-topbar' && isAutoSwitchPluginEnabled"),
    'Topbar plugin dock must dynamically gate both RGB Sync and Auto-Switch pills on plugin state'
  );
  const utilCapsuleIdx = appSrc.indexOf('data-testid="topbar-utility-capsule"');
  const rgbBtnIdx = appSrc.indexOf('data-testid="topbar-rgb-sync-btn"');
  assert.ok(
    rgbBtnIdx > 0 && utilCapsuleIdx > rgbBtnIdx,
    'topbar-rgb-sync-btn must live inside topbar-plugin-dock BEFORE core utility capsule'
  );
  assert.ok(
    appSrc.includes("if (showRgbSyncHub) return 'rgb-sync';") &&
      appSrc.includes('showRgbSyncHub && isRgbSyncPluginEnabled') &&
      appSrc.includes("<RgbSyncWorkspace") &&
      appSrc.includes("onClose={() => returnToPreviousTab('rgb-sync')}"),
    'RgbSyncWorkspace must integrate into full-page utility tab history stack and plugin gating'
  );
  assert.ok(
    appSrc.includes('prev.some((item) => item.id === \'rgb-sync\')') &&
      appSrc.includes('returnToPreviousTabRef.current(\'rgb-sync\')') &&
      !appSrc.includes('[isRgbSyncPluginEnabled, showRgbSyncHub, returnToPreviousTab]'),
    'Plugin cleanup effect must short-circuit setOpenTabs and avoid returnToPreviousTab dependency loop (React #185)'
  );
  assert.ok(
    appSrc.includes('rgbSyncEngine.stop()') && appSrc.includes('rgbSyncEngine.stopRealAudioCapture()'),
    'Disabling feat-rgb-sync must immediately stop RGB engine and audio capture'
  );
  assert.ok(
    workspaceSrc.includes('data-testid="rgb-sync-canvas"') &&
      workspaceSrc.includes('data-testid="rgb-sync-master-toggle"') &&
      workspaceSrc.includes('data-testid="rgb-sync-scene-master"') &&
      workspaceSrc.includes('data-testid="rgb-sync-new-scene"') &&
      workspaceSrc.includes('data-testid="rgb-sync-test-sedentary"'),
    'RgbSyncWorkspace must render 2D sync canvas, master toggle, scene CRUD, and scene lighting panel'
  );
});

test('rgbSyncEngine supports all 28 multi-brand modes, 2D canvas projection, and CapabilityBus exclusive lease lifecycle', async () => {
  assert.equal(RGB_SYNC_EFFECTS.length, 28, 'Should expose 28 sync effect modes');
  assert.ok(RGB_SYNC_SCENES.length >= 5, 'Should expose built-in sync scene presets');

  for (const eff of RGB_SYNC_EFFECTS) {
    const rgb = evaluateCanvasColorAt(0.42, 0.58, 1.25, {
      effectId: eff.id,
      brightness: 90,
      speed: 3,
      colorMode: 'multi',
      colors: ['#00E5FF', '#3B82F6', '#A855F7'],
      direction: 'right',
      musicStyle: 'spectrum',
      screenZone: 'edge',
      followSystemTime: false,
      previewHour: 20,
    });
    assert.equal(rgb.length, 3, `Effect ${eff.id} must return RGB tuple`);
    for (const ch of rgb) {
      assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255, `Channel out of byte range for ${eff.id}`);
    }
  }

  const zeroRgb = evaluateCanvasColorAt(0.5, 0.5, 1.0, { effectId: 'aurora', brightness: 0 });
  assert.deepEqual(zeroRgb, [0, 0, 0], 'Zero brightness must clamp output to black');

  const sampleNode = {
    matrix: { rows: 2, cols: 4, keyCount: 8 },
    rect: { x: 0.1, y: 0.2, w: 0.4, h: 0.3 },
    brightnessScale: 100,
  };
  const frame = sampleDeviceMatrixFrame(sampleNode, 0.5, {
    effectId: 'wave',
    projectionMode: 'canvas',
    brightness: 100,
    speed: 3,
  });
  assert.ok(frame instanceof Uint8Array && frame.length === 24, '8-LED matrix frame must be 24 bytes');

  // Verify real device discovery, exclusive lease acquisition, frame streaming & restore on stop
  const testKey = 'test-brand:keyboard:sync-unit-01';
  let writtenFrames = 0;
  let restoredCount = 0;

  capabilityBus.registerDeviceCapabilities(testKey, {
    [RGB_SYNC_CAPABILITY_ID]: {
      getMatrixMeta: () => ({ rows: 2, cols: 3, keyCount: 6, vendor: 'sparklink' }),
      writeLiveRgbFrame: async (buf) => {
        assert.equal(buf.length, 18);
        writtenFrames += 1;
      },
      restoreHardwareLighting: async () => {
        restoredCount += 1;
        return { restored: true };
      },
    },
  });

  try {
    rgbSyncEngine.start();
    const lease = capabilityBus.getActiveLease(testKey, RGB_SYNC_CAPABILITY_ID);
    assert.equal(lease?.owner, RGB_SYNC_LEASE_OWNER, 'Sync engine must acquire exclusive RGB lease');
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.ok(writtenFrames >= 1, 'Sync engine must push initial RGB frame to real device');

    rgbSyncEngine.stop();
    assert.equal(
      capabilityBus.getActiveLease(testKey, RGB_SYNC_CAPABILITY_ID),
      null,
      'Stopping sync must release exclusive lease'
    );
    assert.equal(restoredCount, 1, 'Stopping sync must restore hardware onboard lighting');
  } finally {
    rgbSyncEngine.stop();
    capabilityBus.unregisterDevice(testKey);
  }
});

test('RGB Sync resolves real 66%/75% keyboard layouts with 20 side-strip LEDs and exposes 3-layer canvas controls', () => {
  const gt75Sample = {
    name: 'MCHOSE GT 75',
    brand: 'MCHOSE',
    category: 'keyboard',
    layoutKey: 'gt75',
    matrix: { rows: 6, cols: 16, keyCount: 81, sideLightCount: 20 },
    rect: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 },
    includeSideLights: true,
    brightnessScale: 100,
  };
  const frameWithSides = sampleDeviceMatrixFrame(gt75Sample, 0.5, {
    effectId: 'wave',
    projectionMode: 'canvas',
    brightness: 100,
    speed: 3,
  });
  // 81 real keys + 20 side-saber LEDs = 101 * 3 = 303 bytes
  assert.equal(frameWithSides.length, 303);

  const frameNoSides = sampleDeviceMatrixFrame(
    { ...gt75Sample, includeSideLights: false },
    0.5,
    { effectId: 'wave', projectionMode: 'canvas', brightness: 100, speed: 3 }
  );
  assert.equal(frameNoSides.length, 81 * 3);

  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-layer-bar"'));
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-upload-backdrop"'));
  assert.ok(workspaceSrc.includes('resolveRgbDeviceGeometry'));
  assert.ok(workspaceSrc.includes('effectBufferCanvasRef'));
  assert.ok(workspaceSrc.includes('-mx-3 -my-3 px-3 py-3'), 'Right panel must reserve all-side shadow clearance');
  assert.ok(!workspaceSrc.includes('onCheckedChange'), 'RgbSyncWorkspace must not pass unsupported onCheckedChange prop');
  assert.ok(!workspaceSrc.includes('--surface-subtle'), 'RgbSyncWorkspace must not reference undefined --surface-subtle');
  assert.ok(!workspaceSrc.includes('--shadow-card'), 'RgbSyncWorkspace must not reference undefined --shadow-card');
  assert.ok(workspaceSrc.includes('sidebar af-lg-panel af-squircle'), 'Left sidebar must use unified sidebar af-lg-panel styling');
  assert.ok(
    /data-testid="rgb-sync-workspace"[\s\S]{0,180}overflow-visible/.test(workspaceSrc) &&
      /<main className="[^"]*overflow-visible/.test(workspaceSrc),
    'RgbSyncWorkspace root and main must not clip drop shadows with overflow-hidden'
  );
  const switchSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/Switch.jsx'), 'utf8');
  assert.ok(
    switchSrc.includes('onCheckedChange') && switchSrc.includes('{...rest}'),
    'Switch.jsx must support onCheckedChange fallback and forward rest props'
  );
});

test('Multi-layer free-transform rotation math, 18 music styles, scene CRUD, and scene lighting triggers work cleanly', () => {
  assert.equal(MUSIC_STYLE_OPTIONS.length, 18, 'Should support all 18 music rhythm styles');
  assert.equal(SCENE_KEY_EFFECTS.length, 4, 'Should support 4 scene key trigger styles');
  assert.equal(MAX_CUSTOM_SCENES, 30);

  // Verify all 18 music styles emit valid byte RGB tuples
  for (const st of MUSIC_STYLE_OPTIONS) {
    const rgb = evaluateCanvasColorAt(0.46, 0.52, 1.1, {
      effectId: 'music',
      musicStyle: st.value,
      colorMode: 'multi',
      colors: ['#EF4444', '#0EA5E9'],
      brightness: 100,
      speed: 3,
    });
    assert.equal(rgb.length, 3);
    for (const ch of rgb) {
      assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255);
    }
  }

  // Verify inverse rotation hit test & forward device rotation round-trip
  const rotatedRect = { x: 0.2, y: 0.2, w: 0.6, h: 0.6, rotation: 30 };
  const [wx, wy] = deviceLocalToWorld(0.75, 0.25, rotatedRect);
  const back = worldToLayerLocal(wx, wy, rotatedRect);
  assert.ok(back, 'Round-trip point inside rotated rect must resolve non-null');
  assert.ok(Math.abs(back[0] - 0.75) < 1e-6 && Math.abs(back[1] - 0.25) < 1e-6);
  assert.equal(worldToLayerLocal(0.01, 0.01, rotatedRect), null, 'Point outside rotated layer must return null');

  // Verify multi-layer screen blending
  const layeredRgb = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.8, {
    effectLayers: [
      {
        id: 'base',
        visible: true,
        blendMode: 'normal',
        opacity: 100,
        rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
        effectId: 'steady',
        colorMode: 'solid',
        colors: ['#400000'],
        brightness: 100,
      },
      {
        id: 'top',
        visible: true,
        blendMode: 'screen',
        opacity: 100,
        rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
        effectId: 'steady',
        colorMode: 'solid',
        colors: ['#0000FF'],
        brightness: 100,
      },
    ],
  });
  assert.deepEqual(layeredRgb, [0x40, 0, 0xff]);

  // Verify notification flash & sedentary wave overlay
  const notifRgb = evaluateLayeredCanvasColorAt(
    0.5,
    0.5,
    0.4,
    { effectLayers: [] },
    { notificationPulse: { bornAt: 0, rgb: [34, 197, 94] } }
  );
  assert.ok(notifRgb[1] > 100, 'Notification flash pulse must tint canvas green');

  const sedRgb = evaluateLayeredCanvasColorAt(
    0.35,
    0.5,
    1.5,
    { effectLayers: [] },
    { sedentaryPulse: { bornAt: 0, rgb: [244, 114, 182] } }
  );
  assert.ok(sedRgb[0] > 80, 'Sedentary reminder wave must tint canvas pink');

  // Verify custom scene CRUD & layer stack CRUD
  const beforeScenes = rgbSyncEngine.getSnapshot().config.scenes.length;
  const createdScene = rgbSyncEngine.createScene('测试叠层场景');
  assert.ok(createdScene);
  assert.equal(rgbSyncEngine.getSnapshot().config.scenes.length, beforeScenes + 1);
  assert.equal(rgbSyncEngine.renameScene(createdScene.id, '重命名场景'), true);
  assert.equal(
    rgbSyncEngine.getSnapshot().config.scenes.find((s) => s.id === createdScene.id)?.name,
    '重命名场景'
  );
  const addedLayer = rgbSyncEngine.addEffectLayer({ name: '临时极光层' });
  assert.ok(addedLayer);
  assert.equal(rgbSyncEngine.removeEffectLayer(addedLayer.id), true);
  assert.equal(rgbSyncEngine.deleteScene(createdScene.id), true);
  assert.equal(rgbSyncEngine.getSnapshot().config.scenes.length, beforeScenes);
});

test('RGB Sync enforces upright defaults, locked device aspect ratio, draggable Z-order layers, and OpenRGB SDK handshake', async () => {
  // 1. All preset scene layers must start square/upright (rotation === 0)
  for (const scene of RGB_SYNC_SCENES) {
    for (const layer of scene.effectLayers || []) {
      assert.equal(Number(layer.rect?.rotation || 0), 0, `Scene ${scene.id} layer ${layer.id} must default to rotation 0`);
    }
  }

  // 2. Proportional device resize strictly preserves aspect ratio across all 4 corners
  const stageW = 1000;
  const stageH = 600;
  const startRect = { x: 0.2, y: 0.3, w: 0.36, h: 0.24, rotation: 0 };
  const metrics = {
    x: startRect.x * stageW,
    y: startRect.y * stageH,
    w: startRect.w * stageW,
    h: startRect.h * stageH,
    cx: (startRect.x + startRect.w / 2) * stageW,
    cy: (startRect.y + startRect.h / 2) * stageH,
    rotRad: 0,
  };
  const origAspect = metrics.w / metrics.h;
  for (const corner of ['tl', 'tr', 'br', 'bl']) {
    const localPt = {
      lx: corner.includes('l') ? -metrics.w * 0.72 : metrics.w * 0.72,
      ly: corner.includes('t') ? -metrics.h * 0.55 : metrics.h * 0.55,
    };
    const next = computeProportionalResizeRect(startRect, localPt, corner, metrics, stageW, stageH);
    const nextAspect = (next.w * stageW) / (next.h * stageH);
    assert.ok(Math.abs(nextAspect - origAspect) < 0.02, `Corner ${corner} must preserve device aspect ratio`);
  }

  // 3. Device Z-order & backdrop layer reordering
  const beforeDevs = rgbSyncEngine.getDevices().map((d) => d.id);
  assert.ok(beforeDevs.length >= 2);
  rgbSyncEngine.moveDeviceOrder(beforeDevs[0], beforeDevs[beforeDevs.length - 1]);
  const afterDevs = rgbSyncEngine.getDevices().map((d) => d.id);
  assert.equal(afterDevs[afterDevs.length - 1], beforeDevs[0]);
  rgbSyncEngine.updateConfig({ deviceOrder: [] });

  const added = rgbSyncEngine.addEffectLayer({ name: '测试背景叠层' });
  assert.ok(added);
  rgbSyncEngine.setBackdropZIndex(1);
  assert.equal(rgbSyncEngine.getSnapshot().config.backdropZIndex, 1);
  rgbSyncEngine.reorderBackdropLayer('down');
  assert.equal(rgbSyncEngine.getSnapshot().config.backdropZIndex, 0);
  rgbSyncEngine.removeEffectLayer(added.id);

  // 4. OpenRGB loopback mock TCP SDK server handshake + controller parsing + updateLeds
  const writeStr = (s) => {
    const b = Buffer.from(`${s}\0`, 'utf8');
    const len = Buffer.alloc(2);
    len.writeUInt16LE(b.length, 0);
    return Buffer.concat([len, b]);
  };
  const buildCtrlData = ({ type, name, vendor, ledCount }) => {
    const typeBuf = Buffer.alloc(4);
    typeBuf.writeInt32LE(type, 0);
    const numModes = Buffer.alloc(2);
    const activeMode = Buffer.alloc(4);
    const numZones = Buffer.alloc(2);
    const numLeds = Buffer.alloc(2);
    numLeds.writeUInt16LE(ledCount, 0);
    const body = Buffer.concat([
      typeBuf,
      writeStr(name),
      writeStr(vendor),
      writeStr('desc'),
      writeStr('1.0'),
      writeStr('SN01'),
      writeStr('LOC01'),
      numModes,
      activeMode,
      numZones,
      numLeds,
    ]);
    const sizeBuf = Buffer.alloc(4);
    sizeBuf.writeUInt32LE(body.length + 4, 0);
    return Buffer.concat([sizeBuf, body]);
  };

  const mockControllers = [
    buildCtrlData({ type: 3, name: 'Case Fan ARGB', vendor: 'LianLi', ledCount: 16 }),
    buildCtrlData({ type: 1, name: 'DDR5 RGB RAM', vendor: 'Corsair', ledCount: 8 }),
  ];

  const receivedPkts = [];
  const sockets = new Set();
  const server = net.createServer((sock) => {
    sockets.add(sock);
    sock.on('close', () => sockets.delete(sock));
    let rx = Buffer.alloc(0);
    sock.on('data', (chunk) => {
      rx = Buffer.concat([rx, chunk]);
      while (rx.length >= 16) {
        const hdr = parseOpenRgbHeader(rx);
        if (!hdr) break;
        const total = 16 + hdr.dataSize;
        if (rx.length < total) break;
        const body = rx.subarray(16, total);
        rx = rx.subarray(total);
        receivedPkts.push({ hdr, body });

        if (hdr.packetId === OPENRGB_PKT.REQUEST_PROTOCOL_VERSION) {
          const out = Buffer.alloc(4);
          out.writeUInt32LE(3, 0);
          sock.write(buildOpenRgbPacket(0, OPENRGB_PKT.REQUEST_PROTOCOL_VERSION, out));
        } else if (hdr.packetId === OPENRGB_PKT.REQUEST_CONTROLLER_COUNT) {
          const out = Buffer.alloc(4);
          out.writeUInt32LE(mockControllers.length, 0);
          sock.write(buildOpenRgbPacket(0, OPENRGB_PKT.REQUEST_CONTROLLER_COUNT, out));
        } else if (hdr.packetId === OPENRGB_PKT.REQUEST_CONTROLLER_DATA) {
          sock.write(buildOpenRgbPacket(hdr.deviceIndex, OPENRGB_PKT.REQUEST_CONTROLLER_DATA, mockControllers[hdr.deviceIndex]));
        }
      }
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const client = new OpenRgbClient();
  try {
    const status = await client.connect({ host: '127.0.0.1', port, timeoutMs: 1500 });
    assert.equal(status.connected, true);
    assert.equal(status.controllers.length, 2);
    assert.equal(status.controllers[0].category, 'fan');
    assert.equal(status.controllers[0].ledCount, 16);
    assert.equal(status.controllers[1].category, 'ram');
    assert.equal(status.controllers[1].ledCount, 8);

    assert.equal(client.setCustomMode(0), true);
    assert.equal(client.updateLeds(0, new Uint8Array(16 * 3).fill(180)), true);
    const waitDeadline = Date.now() + 1000;
    while (Date.now() < waitDeadline) {
      const hasCustom = receivedPkts.some((p) => p.hdr.packetId === OPENRGB_PKT.RGBCONTROLLER_SETCUSTOMMODE);
      const hasLeds = receivedPkts.some((p) => p.hdr.packetId === OPENRGB_PKT.RGBCONTROLLER_UPDATELEDS);
      if (hasCustom && hasLeds) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.ok(receivedPkts.some((p) => p.hdr.packetId === OPENRGB_PKT.RGBCONTROLLER_SETCUSTOMMODE));
    assert.ok(receivedPkts.some((p) => p.hdr.packetId === OPENRGB_PKT.RGBCONTROLLER_UPDATELEDS));
  } finally {
    client.disconnect();
    for (const sock of sockets) {
      sock.destroy();
    }
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Infinite canvas eliminates Ctrl/click blue-box bug, zooms at cursor, supports Space pan, and isolates per-canvas state', () => {
  // 1. Empty effectLayers MUST stay black (never fall back to full-stage aurora blue box)
  const blackOut = evaluateLayeredCanvasColorAt(0.5, 0.5, 1.2, { effectLayers: [] }, { ripples: [] });
  assert.deepEqual(blackOut, [0, 0, 0], 'Empty effectLayers must render pure black instead of aurora fallback');

  // 2. Modifier & navigation keys must never trigger RGB ripple flash
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: 'Control', ctrlKey: true }), true);
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: 'Alt', altKey: true }), true);
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: 'Shift', shiftKey: true }), true);
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: 'Meta', metaKey: true }), true);
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: ' ', code: 'Space' }), true);
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: 'c', ctrlKey: true }), true);
  assert.equal(shouldIgnoreKeydownForRgbRipple({ key: 'a', code: 'KeyA' }), false);

  // 3. Cursor-anchored infinite canvas zoom keeps world point pinned under cursor and clamps to [0.25, 3.0]
  const viewW = 1000;
  const viewH = 600;
  const cursorX = 720;
  const cursorY = 180;
  const vp0 = { zoom: 0.92, panX: 40, panY: -25 };
  const ox0 = viewW / 2 + vp0.panX - (viewW * vp0.zoom) / 2;
  const oy0 = viewH / 2 + vp0.panY - (viewH * vp0.zoom) / 2;
  const wu0 = (cursorX - ox0) / (viewW * vp0.zoom);
  const wv0 = (cursorY - oy0) / (viewH * vp0.zoom);

  const vp1 = computeZoomAtCursor({ viewport: vp0, cursorX, cursorY, viewWidth: viewW, viewHeight: viewH, nextZoom: 1.8 });
  const ox1 = viewW / 2 + vp1.panX - (viewW * vp1.zoom) / 2;
  const oy1 = viewH / 2 + vp1.panY - (viewH * vp1.zoom) / 2;
  const wu1 = (cursorX - ox1) / (viewW * vp1.zoom);
  const wv1 = (cursorY - oy1) / (viewH * vp1.zoom);
  assert.ok(Math.abs(wu1 - wu0) < 1e-3 && Math.abs(wv1 - wv0) < 1e-3, 'Zoom must stay anchored at cursor');

  const clampedMin = computeZoomAtCursor({ viewport: vp0, cursorX, cursorY, viewWidth: viewW, viewHeight: viewH, nextZoom: 0.05 });
  const clampedMax = computeZoomAtCursor({ viewport: vp0, cursorX, cursorY, viewWidth: viewW, viewHeight: viewH, nextZoom: 9.0 });
  assert.equal(clampedMin.zoom, INFINITE_CANVAS_MIN_ZOOM);
  assert.equal(clampedMax.zoom, INFINITE_CANVAS_MAX_ZOOM);

  // 4. Multiple infinite canvases isolate viewport camera and device arrangement per canvas
  const originalSceneId = rgbSyncEngine.getSnapshot().config.activeSceneId;
  const testDevId = rgbSyncEngine.getDevices()[0].id;
  const origVp = { ...(rgbSyncEngine.getSnapshot().config.viewport || DEFAULT_CANVAS_VIEWPORT) };
  rgbSyncEngine.updateViewport({ zoom: 1.15, panX: 30, panY: -20 });
  rgbSyncEngine.updateDevicePref(testDevId, { rect: { x: 0.1, y: 0.1, w: 0.3, h: 0.2, rotation: 0 } });

  const canvas2 = rgbSyncEngine.createScene('测试无限画布 2');
  assert.ok(canvas2);
  rgbSyncEngine.updateViewport({ zoom: 0.65, panX: -140, panY: 95 });
  rgbSyncEngine.updateDevicePref(testDevId, { rect: { x: 0.6, y: 0.5, w: 0.32, h: 0.22, rotation: 0 } });

  // Switch back to canvas 1 and verify isolation
  rgbSyncEngine.applyScene(originalSceneId);
  const c1Snap = rgbSyncEngine.getSnapshot();
  assert.equal(c1Snap.config.viewport.zoom, 1.15);
  assert.equal(c1Snap.config.viewport.panX, 30);
  assert.equal(c1Snap.config.devicePrefs[testDevId].rect.x, 0.1);

  // Switch back to canvas 2 and verify isolation
  rgbSyncEngine.applyScene(canvas2.id);
  const c2Snap = rgbSyncEngine.getSnapshot();
  assert.equal(c2Snap.config.viewport.zoom, 0.65);
  assert.equal(c2Snap.config.viewport.panX, -140);
  assert.equal(c2Snap.config.devicePrefs[testDevId].rect.x, 0.6);

  // Cleanup test canvas & restore original viewport
  rgbSyncEngine.deleteScene(canvas2.id);
  rgbSyncEngine.applyScene(originalSceneId);
  rgbSyncEngine.updateViewport(origVp);

  // 5. Static UI interaction contract checks on RgbSyncWorkspace.jsx
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-canvas-tabs"'), 'Must render multi-canvas tab bar');
  assert.ok(
    /data-testid="rgb-sync-workspace"[\s\S]{0,120}relative z-10/.test(workspaceSrc),
    'RgbSyncWorkspace root must establish relative z-10 above fixed WallpaperLayer'
  );
  assert.ok(workspaceSrc.includes("box.addEventListener('wheel', handleWheel, { passive: false })"), 'Must attach non-passive wheel listener for Alt/Ctrl zoom');
  assert.ok(workspaceSrc.includes("e.code === 'Space'"), 'Must support Space+drag panning');
  assert.ok(workspaceSrc.includes('outline-none focus:outline-none'), 'Canvas container and element must suppress blue focus ring');
  assert.ok(!workspaceSrc.includes('triggerKeyEffect(u, v)'), 'Clicking empty canvas must deselect instead of flashing blue ripple box');
});

test('Keyboard geometries enforce exact 1:1 square 1U keycap proportions across all layouts and stage aspect ratios', () => {
  const layoutSpecs = [
    { name: 'SU66', brand: 'SparkLink', layoutKey: '66', sideLightCount: 0 },
    { name: 'AE68', brand: 'SparkLink', layoutKey: '68', sideLightCount: 0 },
    { name: 'Custom 75', brand: 'Custom', layoutKey: '75', sideLightCount: 0 },
    { name: 'MCHOSE GT 75', brand: 'MCHOSE', layoutKey: 'gt75', sideLightCount: 20 },
    { name: 'TKL 87', brand: 'Custom', layoutKey: '87', sideLightCount: 0 },
    { name: 'K98', brand: 'Custom', layoutKey: '98', sideLightCount: 0 },
    { name: 'Full 104', brand: 'Custom', layoutKey: '104', sideLightCount: 0 },
  ];

  for (const stageAspect of [1.33, 1.6, 2.1]) {
    const stageH = 600;
    const stageW = stageH * stageAspect;
    for (const spec of layoutSpecs) {
      const geo = resolveRgbDeviceGeometry({
        name: spec.name,
        brand: spec.brand,
        category: 'keyboard',
        layoutKey: spec.layoutKey,
        matrix: { sideLightCount: spec.sideLightCount },
      });
      assert.ok(geo.naturalAspect > 1.5, `${spec.layoutKey} must expose positive naturalAspect`);
      // Simulate distorted persisted rect (e.g. legacy 0.36 x 0.28)
      const locked = resolveAspectLockedDeviceRect(
        { x: 0.2, y: 0.3, w: 0.36, h: 0.28, rotation: 0 },
        geo,
        stageAspect
      );
      const bodyW = locked.w * stageW;
      const bodyH = locked.h * stageH;
      const sample1U = geo.keys.find((k) => k.label === 'Q' || k.label === 'A' || k.label === '1');
      assert.ok(sample1U, `${spec.layoutKey} must have a 1U sample key`);
      const keyW = sample1U.w * bodyW;
      const keyH = sample1U.h * bodyH;
      const ratio = keyW / keyH;
      assert.ok(
        Math.abs(ratio - 1) < 0.005,
        `${spec.layoutKey} @ stageAspect=${stageAspect} 1U key ratio must be 1:1, got ${ratio.toFixed(4)}`
      );
    }
  }
});

test('Phase 1 & 2: Log-FFT/AGC/beat DSP, per-device FPS throttle, OpenRGB Direct 1102 + Matrix2D, WASAPI loopback, and VIA roadmap', async () => {
  // 1. Log-FFT maps low-frequency spike to bass bands, normalizes quiet signal via AGC, and detects beat
  const bins = new Uint8Array(256);
  bins[1] = 160; // ~93Hz at 48kHz / 512 FFT
  bins[2] = 180;
  const dsp1 = computeLogSpectrumAndBeat(bins, new Float32Array(16), { peak: 0.28, bassAvg: 0.1 }, {
    bandCount: 16,
    sensitivity: 100,
    sampleRate: 48000,
    fftSize: 512,
  });
  assert.equal(dsp1.bands.length, 16);
  const bassPeak = Math.max(dsp1.bands[0], dsp1.bands[1], dsp1.bands[2], dsp1.bands[3]);
  assert.ok(bassPeak > 0.3 && bassPeak > dsp1.bands[12], 'Bass spike must map to low log bands');
  assert.ok(dsp1.beatPulse > 0, 'Bass spike above rolling avg must emit beatPulse');

  // Quiet signal AGC boost check
  const quiet = new Uint8Array(256);
  quiet[1] = 35;
  const dspQuiet = computeLogSpectrumAndBeat(quiet, new Float32Array(16), { peak: 0.18, bassAvg: 0.05 }, {
    bandCount: 16,
    sensitivity: 100,
    sampleRate: 48000,
    fftSize: 512,
  });
  const quietPeak = Math.max(dspQuiet.bands[0], dspQuiet.bands[1], dspQuiet.bands[2], dspQuiet.bands[3]);
  assert.ok(quietPeak > 0.3, 'AGC must normalize quiet audio signals cleanly');

  // 2. Per-device FPS throttling (15fps dock vs 30fps wired strip)
  assert.equal(shouldDispatchDeviceFrame(1000, 960, 15), false);
  assert.equal(shouldDispatchDeviceFrame(1070, 1000, 15), true);
  assert.equal(shouldDispatchDeviceFrame(1035, 1000, 30), true);

  // 3. OpenRGB modes[] (Direct detection) + Matrix2D zone parsing + setDirectMode (cmd 1102)
  const writeStr = (s) => {
    const b = Buffer.from(`${s}\0`, 'utf8');
    const len = Buffer.alloc(2);
    len.writeUInt16LE(b.length, 0);
    return Buffer.concat([len, b]);
  };
  const modeBuf = (() => {
    const name = writeStr('Direct');
    const ints = Buffer.alloc(12 * 4);
    ints.writeInt32LE(0, 0); // value
    ints.writeUInt32LE(0x20, 4); // flags: HAS_PER_LED_COLOR
    const numColors = Buffer.alloc(2);
    return Buffer.concat([name, ints, numColors]);
  })();
  const numModes = Buffer.alloc(2);
  numModes.writeUInt16LE(1, 0);
  const activeMode = Buffer.alloc(4);
  const numZones = Buffer.alloc(2);
  numZones.writeUInt16LE(1, 0);
  const zoneHeader = Buffer.alloc(16); // type(4)+min(4)+max(4)+count(4)
  zoneHeader.writeUInt32LE(2, 0); // ZONE_TYPE_MATRIX
  zoneHeader.writeUInt32LE(4, 12); // leds_count=4
  const matrixData = Buffer.alloc(8 + 4 * 4);
  matrixData.writeUInt32LE(2, 0); // rows=2
  matrixData.writeUInt32LE(2, 4); // cols=2
  matrixData.writeUInt32LE(0, 8);
  matrixData.writeUInt32LE(1, 12);
  matrixData.writeUInt32LE(3, 16);
  matrixData.writeUInt32LE(2, 20);
  const matrixLen = Buffer.alloc(2);
  matrixLen.writeUInt16LE(matrixData.length, 0);
  const numLeds = Buffer.alloc(2);
  numLeds.writeUInt16LE(4, 0);
  const typeBuf = Buffer.alloc(4);
  typeBuf.writeInt32LE(5, 0); // Keyboard
  const body = Buffer.concat([
    typeBuf,
    writeStr('Matrix KB'),
    writeStr('QMK'),
    writeStr('desc'),
    writeStr('1.0'),
    writeStr('SN'),
    writeStr('LOC'),
    numModes,
    modeBuf,
    activeMode,
    numZones,
    writeStr('Keys'),
    zoneHeader,
    matrixLen,
    matrixData,
    numLeds,
  ]);
  const sizeBuf = Buffer.alloc(4);
  sizeBuf.writeUInt32LE(body.length + 4, 0);
  const ctrlBuf = Buffer.concat([sizeBuf, body]);
  const parsedCtrl = parseOpenRgbControllerData(ctrlBuf, 0, 3);
  assert.equal(parsedCtrl.directModeIndex, 0, 'Must detect Direct mode index 0');
  assert.deepEqual(parsedCtrl.matrixMap, { rows: 2, cols: 2, map: [0, 1, 3, 2] });

  const geo = resolveRgbDeviceGeometry({
    category: 'keyboard',
    matrix: { keyCount: 4, matrixMap: parsedCtrl.matrixMap },
  });
  assert.equal(geo.matrixRows, 2);
  assert.equal(geo.matrixCols, 2);
  assert.ok(geo.leds[2].u > geo.leds[3].u, 'Zigzag matrix map must swap col positions on row 1');

  const rxPkts = [];
  const server = net.createServer((sock) => {
    let rx = Buffer.alloc(0);
    sock.on('data', (chunk) => {
      rx = Buffer.concat([rx, chunk]);
      while (rx.length >= 16) {
        const hdr = parseOpenRgbHeader(rx);
        if (!hdr) break;
        const total = 16 + hdr.dataSize;
        if (rx.length < total) break;
        rx = rx.subarray(total);
        rxPkts.push(hdr.packetId);
        if (hdr.packetId === OPENRGB_PKT.REQUEST_PROTOCOL_VERSION) {
          const out = Buffer.alloc(4);
          out.writeUInt32LE(3, 0);
          sock.write(buildOpenRgbPacket(0, OPENRGB_PKT.REQUEST_PROTOCOL_VERSION, out));
        } else if (hdr.packetId === OPENRGB_PKT.REQUEST_CONTROLLER_COUNT) {
          const out = Buffer.alloc(4);
          out.writeUInt32LE(1, 0);
          sock.write(buildOpenRgbPacket(0, OPENRGB_PKT.REQUEST_CONTROLLER_COUNT, out));
        } else if (hdr.packetId === OPENRGB_PKT.REQUEST_CONTROLLER_DATA) {
          sock.write(buildOpenRgbPacket(0, OPENRGB_PKT.REQUEST_CONTROLLER_DATA, ctrlBuf));
        }
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const client = new OpenRgbClient();
  try {
    await client.connect({ host: '127.0.0.1', port, timeoutMs: 1500 });
    assert.equal(client.setDirectMode(0), true);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.ok(rxPkts.includes(OPENRGB_PKT.RGBCONTROLLER_UPDATEMODE), 'setDirectMode must emit cmd 1102');
  } finally {
    client.disconnect();
    await new Promise((resolve) => server.close(resolve));
  }

  // 4. Static checks: WASAPI loopback in main.js, dual-source UI & meter, zero-emoji VIA roadmap
  const electronMainSrc = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/main.js'), 'utf8');
  assert.ok(
    electronMainSrc.includes('setDisplayMediaRequestHandler') && electronMainSrc.includes("audio: 'loopback'"),
    'main.js must register Windows WASAPI loopback handler'
  );
  assert.ok(
    workspaceSrc.includes('data-testid="rgb-sync-audio-system"') &&
      workspaceSrc.includes('data-testid="rgb-sync-audio-mic"') &&
      workspaceSrc.includes('data-testid="rgb-sync-audio-meter"'),
    'RgbSyncWorkspace must render system/mic audio toggles and 16-band meter'
  );
  const roadmapPath = path.resolve(SRC_ROOT, '../../docs/VIAL_VIA_ROADMAP.md');
  if (fs.existsSync(roadmapPath)) {
    const roadmapText = fs.readFileSync(roadmapPath, 'utf8');
    assert.equal(/\p{Extended_Pictographic}/u.test(roadmapText), false, 'Roadmap doc must contain zero emojis');
  }
});

test('Stage R1: OpenRGB motherboard/cooler zones, loopback guard, bridge diagnostics, and 2D PC hardware canvas', async () => {
  // 1. Category & type label mapping (preserving Case Fan -> 'fan')
  assert.equal(mapOpenRgbTypeToCategory(0), 'motherboard');
  assert.equal(mapOpenRgbTypeToCategory(3, 'NZXT Kraken AIO Pump'), 'cooler');
  assert.equal(mapOpenRgbTypeToCategory(3, 'Case Fan ARGB'), 'fan');
  assert.equal(mapOpenRgbTypeToCategory(3), 'fan');
  assert.equal(OPENRGB_TYPE_LABELS[0], '主板');
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('::1'), true);
  assert.equal(isLoopbackHost('192.168.1.10'), false);

  // 2. Non-loopback host rejection in OpenRgbClient
  const client = new OpenRgbClient();
  await assert.rejects(
    () => client.connect({ host: '192.168.1.10', port: 6742 }),
    /127\.0\.0\.1/
  );

  // 3. Multi-zone Motherboard parsing with startLedIndex & Direct mode detection
  const writeStr = (s) => {
    const b = Buffer.from(`${s}\0`, 'utf8');
    const len = Buffer.alloc(2);
    len.writeUInt16LE(b.length, 0);
    return Buffer.concat([len, b]);
  };
  const writeZone = (name, type, ledCount) => {
    const header = Buffer.alloc(16);
    header.writeInt32LE(type, 0);
    header.writeUInt32LE(0, 4);
    header.writeUInt32LE(ledCount, 8);
    header.writeUInt32LE(ledCount, 12);
    const matrixLen = Buffer.alloc(2);
    return Buffer.concat([writeStr(name), header, matrixLen]);
  };
  const modeBuf = (() => {
    const name = writeStr('Direct');
    const ints = Buffer.alloc(12 * 4);
    ints.writeInt32LE(0, 0);
    ints.writeUInt32LE(0x20, 4);
    return Buffer.concat([name, ints, Buffer.alloc(2)]);
  })();
  const typeBuf = Buffer.alloc(4);
  typeBuf.writeInt32LE(0, 0); // Motherboard
  const numModes = Buffer.alloc(2);
  numModes.writeUInt16LE(1, 0);
  const numZones = Buffer.alloc(2);
  numZones.writeUInt16LE(3, 0);
  const numLeds = Buffer.alloc(2);
  numLeds.writeUInt16LE(14, 0);
  const body = Buffer.concat([
    typeBuf,
    writeStr('ROG STRIX Z790'),
    writeStr('ASUS'),
    writeStr('desc'),
    writeStr('1.0'),
    writeStr('SN'),
    writeStr('SMBus'),
    numModes,
    modeBuf,
    Buffer.alloc(4),
    numZones,
    writeZone('I/O Cover', 1, 5),
    writeZone('PCH Armor', 1, 3),
    writeZone('ARGB Header 1', 1, 6),
    numLeds,
  ]);
  const sizeBuf = Buffer.alloc(4);
  sizeBuf.writeUInt32LE(body.length + 4, 0);
  const parsedMobo = parseOpenRgbControllerData(Buffer.concat([sizeBuf, body]), 2, 3);
  assert.equal(parsedMobo.category, 'motherboard');
  assert.equal(parsedMobo.typeLabel, '主板');
  assert.equal(parsedMobo.directModeSupported, true);
  assert.equal(parsedMobo.zones.length, 3);
  assert.equal(parsedMobo.zones[0].startLedIndex, 0);
  assert.equal(parsedMobo.zones[1].startLedIndex, 5);
  assert.equal(parsedMobo.zones[2].startLedIndex, 8);
  assert.equal(parsedMobo.ledCount, 14);

  // 4. Bridge pure helpers: endpoint validation, normalization & 4 hint states
  assert.equal(validateOpenRgbEndpoint('127.0.0.1', 6742).ok, true);
  assert.equal(validateOpenRgbEndpoint('0.0.0.0', 6742).ok, false);
  assert.equal(validateOpenRgbEndpoint('127.0.0.1', 70000).ok, false);

  const normMobo = normalizeOpenRgbController(parsedMobo);
  assert.equal(normMobo.deviceKey, 'openrgb:2');
  assert.ok(normMobo.protocolLabel.includes('14 LED') && normMobo.protocolLabel.includes('3 区域'));

  assert.equal(resolveOpenRgbBridgeHint({ connected: false, controllers: [], lastError: null }).status, 'disconnected');
  assert.equal(resolveOpenRgbBridgeHint({ connected: false, controllers: [], lastError: 'ECONNREFUSED' }).status, 'error');
  assert.equal(resolveOpenRgbBridgeHint({ connected: true, controllers: [], lastError: null }).status, 'connected_empty');
  assert.equal(resolveOpenRgbBridgeHint({ connected: true, controllers: [normMobo], lastError: null }).status, 'connected');
  assert.equal(resolveOpenRgbBridgeHint({ connected: false, controllers: [], lastError: null }).conflictTips.length, 3);

  // 5. 2D canvas geometry & frame sampling for motherboard & cooler
  const moboGeo = resolveRgbDeviceGeometry({
    category: 'motherboard',
    matrix: { keyCount: 14, zones: parsedMobo.zones },
  });
  assert.equal(moboGeo.type, 'motherboard');
  assert.equal(moboGeo.naturalAspect, 0.84);
  assert.equal(moboGeo.leds.length, 14);
  assert.ok(moboGeo.leds[0].u < 0.3 && moboGeo.leds[5].u > 0.5 && moboGeo.leds[10].v > 0.8);

  const moboFrame = sampleDeviceMatrixFrame(
    { category: 'motherboard', matrix: { keyCount: 14, zones: parsedMobo.zones }, rect: { x: 0.1, y: 0.1, w: 0.25, h: 0.4, rotation: 0 }, brightnessScale: 100 },
    0.5,
    { effectId: 'wave', projectionMode: 'canvas', brightness: 100, speed: 3 }
  );
  assert.equal(moboFrame.length, 14 * 3);

  const coolerGeo = resolveRgbDeviceGeometry({ category: 'cooler', matrix: { keyCount: 12 } });
  assert.equal(coolerGeo.type, 'cooler');
  assert.equal(coolerGeo.naturalAspect, 1.0);
  assert.equal(coolerGeo.leds.length, 12);
  assert.equal(coolerGeo.leds[0].u, 0.5);
  assert.equal(coolerGeo.leds[0].v, 0.5);
  const coolerFrame = sampleDeviceMatrixFrame(
    { category: 'cooler', matrix: { keyCount: 12 }, rect: { x: 0.4, y: 0.2, w: 0.14, h: 0.22, rotation: 0 }, brightnessScale: 100 },
    0.5,
    { effectId: 'rainbow', projectionMode: 'canvas', brightness: 100, speed: 3 }
  );
  assert.equal(coolerFrame.length, 12 * 3);

  // 6. Static UI assertions on RgbSyncWorkspace.jsx (zero emoji + test ids + hardware renderers)
  for (const marker of [
    'data-testid="rgb-sync-openrgb-guide-card"',
    'data-testid="rgb-sync-openrgb-guide-btn"',
    'data-testid="rgb-sync-openrgb-retry-btn"',
    'data-testid="rgb-sync-openrgb-conflict-tips"',
    "dev.category === 'motherboard'",
    "dev.category === 'cooler'",
  ]) {
    assert.ok(workspaceSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }
  const r1Files = [
    path.resolve(SRC_ROOT, '../electron/openrgbClient.js'),
    path.join(SRC_ROOT, 'services/openrgbBridge.js'),
    path.join(SRC_ROOT, 'services/rgbDeviceLayouts.js'),
    path.join(SRC_ROOT, 'services/rgbSyncEngine.js'),
    path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'),
  ];
  const r1Roadmap = path.resolve(SRC_ROOT, '../../docs/RGB_SYNC_ECOSYSTEM_ROADMAP.md');
  if (fs.existsSync(r1Roadmap)) r1Files.push(r1Roadmap);
  for (const fp of r1Files) {
    assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(fp, 'utf8')), false, `Emoji found in ${fp}`);
  }
});

test('RGB Sync v3: enabled-only canvas gating, top/sidebar separation, 5 blend modes, GIF media layer, custom shader, and unique scene naming', () => {
  // 1. Constants & blend mode parity (screen, lighten, normal, overlay, multiply)
  assert.equal(MAX_EFFECT_LAYERS, 10);
  assert.deepEqual(
    LAYER_BLEND_OPTIONS.map((b) => b.value),
    ['screen', 'lighten', 'normal', 'overlay', 'multiply']
  );

  const multiplyOut = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.5, {
    effectLayers: [
      { id: 'b', visible: true, blendMode: 'normal', opacity: 100, rect: { x: 0, y: 0, w: 1, h: 1 }, effectId: 'steady', colorMode: 'solid', colors: ['#808080'], brightness: 100 },
      { id: 't', visible: true, blendMode: 'multiply', opacity: 100, rect: { x: 0, y: 0, w: 1, h: 1 }, effectId: 'steady', colorMode: 'solid', colors: ['#FF0080'], brightness: 100 },
    ],
  });
  assert.ok(multiplyOut[0] >= 126 && multiplyOut[0] <= 129 && multiplyOut[1] === 0 && multiplyOut[2] >= 62 && multiplyOut[2] <= 66);

  const overlayOut = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.5, {
    effectLayers: [
      { id: 'b', visible: true, blendMode: 'normal', opacity: 100, rect: { x: 0, y: 0, w: 1, h: 1 }, effectId: 'steady', colorMode: 'solid', colors: ['#404040'], brightness: 100 },
      { id: 't', visible: true, blendMode: 'overlay', opacity: 100, rect: { x: 0, y: 0, w: 1, h: 1 }, effectId: 'steady', colorMode: 'solid', colors: ['#808080'], brightness: 100 },
    ],
  });
  assert.ok(overlayOut[0] >= 63 && overlayOut[0] <= 66);

  // 2. Custom shader patterns & parameters
  assert.equal(CUSTOM_SHADER_PATTERNS.length, 5);
  for (const pat of CUSTOM_SHADER_PATTERNS) {
    const c = evaluateCanvasColorAt(0.32, 0.64, 0.75, {
      effectId: 'custom-shader',
      customPattern: pat.value,
      customAngle: 45,
      customScale: 2.0,
      customSoftness: 70,
      colorMode: 'multi',
      colors: ['#22D3EE', '#A855F7'],
      brightness: 100,
      speed: 3,
    });
    assert.equal(c.length, 3);
    assert.ok(c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255));
  }

  // 3. Multi-frame GIF/image media layer pure sampling + engine registration + hardware frame output
  const makeSolidRgba = (r, g, b, a = 255) => {
    const arr = new Uint8ClampedArray(2 * 2 * 4);
    for (let i = 0; i < 4; i += 1) {
      arr[i * 4] = r;
      arr[i * 4 + 1] = g;
      arr[i * 4 + 2] = b;
      arr[i * 4 + 3] = a;
    }
    return arr;
  };
  const mockAsset = {
    id: 'unit-gif-01',
    name: 'test.gif',
    width: 2,
    height: 2,
    naturalWidth: 200,
    naturalHeight: 100,
    frameCount: 2,
    totalDurationSec: 0.4,
    frames: [
      { width: 2, height: 2, rgba: makeSolidRgba(255, 0, 0, 255), durationSec: 0.2, startSec: 0.0 },
      { width: 2, height: 2, rgba: makeSolidRgba(0, 0, 255, 255), durationSec: 0.2, startSec: 0.2 },
    ],
  };

  assert.equal(resolveMediaFrameIndex(mockAsset, 0.05, { playing: true, playbackRate: 1 }), 0);
  assert.equal(resolveMediaFrameIndex(mockAsset, 0.25, { playing: true, playbackRate: 1 }), 1);
  assert.equal(resolveMediaFrameIndex(mockAsset, 0.25, { playing: false, playbackRate: 1 }), 0);
  assert.equal(mapMediaUv(0.5, 0.0, { fit: 'contain', naturalAspect: 2.0, layerAspect: 1.0 }), null);
  assert.ok(mapMediaUv(0.5, 0.5, { fit: 'cover', motion: 'pan-x', timeSec: 0.5, naturalAspect: 1.6, layerAspect: 1.6 }));

  assert.deepEqual(sampleMediaAssetAt(mockAsset, 0.5, 0.5, 0.05, { mediaFit: 'stretch', mediaPlaying: true }), [255, 0, 0]);
  assert.deepEqual(sampleMediaAssetAt(mockAsset, 0.5, 0.5, 0.25, { mediaFit: 'stretch', mediaPlaying: true }), [0, 0, 255]);
  assert.deepEqual(sampleMediaAssetAt(mockAsset, 0.5, 0.5, 0.25, { mediaFit: 'stretch', mediaPlaying: false }), [255, 0, 0]);

  rgbSyncEngine.registerMediaAsset(mockAsset.id, mockAsset);
  try {
    const layeredAtT0 = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.05, {
      effectLayers: [
        { id: 'm1', visible: true, blendMode: 'normal', opacity: 100, rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 }, effectId: 'media', mediaId: mockAsset.id, mediaFit: 'stretch', mediaPlaying: true, brightness: 100 },
      ],
    }, rgbSyncEngine.getRuntimeContext());
    assert.deepEqual(layeredAtT0, [255, 0, 0]);

    const hwFrame = sampleDeviceMatrixFrame(
      { matrix: { rows: 1, cols: 2, keyCount: 2 }, rect: { x: 0.2, y: 0.2, w: 0.4, h: 0.4 }, brightnessScale: 100 },
      0.25,
      {
        projectionMode: 'canvas',
        effectLayers: [
          { id: 'm1', visible: true, blendMode: 'normal', opacity: 100, rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 }, effectId: 'media', mediaId: mockAsset.id, mediaFit: 'stretch', mediaPlaying: true, brightness: 100 },
        ],
      },
      rgbSyncEngine.getRuntimeContext()
    );
    assert.deepEqual(Array.from(hwFrame), [0, 0, 255, 0, 0, 255]);
  } finally {
    rgbSyncEngine.unregisterMediaAsset(mockAsset.id);
  }

  // 4. Unique auto-naming on createScene() & duplicateEffectLayer()
  const origSceneId = rgbSyncEngine.getSnapshot().config.activeSceneId;
  const sA = rgbSyncEngine.createScene();
  const sB = rgbSyncEngine.createScene();
  assert.ok(sA && sB);
  assert.notEqual(sA.name, sB.name, 'Consecutive auto-named canvases must be unique');
  rgbSyncEngine.deleteScene(sA.id);
  const sC = rgbSyncEngine.createScene();
  assert.ok(sC);
  const allNames = rgbSyncEngine.getSnapshot().config.scenes.map((s) => s.name);
  assert.equal(new Set(allNames).size, allNames.length, 'Scene names must never collide after deletion + creation');

  const layerCountBefore = rgbSyncEngine.getSnapshot().config.effectLayers.length;
  const cloned = rgbSyncEngine.duplicateEffectLayer(rgbSyncEngine.getSnapshot().config.effectLayers[0].id);
  assert.ok(cloned);
  assert.equal(rgbSyncEngine.getSnapshot().config.effectLayers.length, layerCountBefore + 1);
  rgbSyncEngine.removeEffectLayer(cloned.id);
  rgbSyncEngine.deleteScene(sB.id);
  rgbSyncEngine.deleteScene(sC.id);
  rgbSyncEngine.applyScene(origSceneId);

  // 5. Static UI assertions: no duplicate sidebar canvas list, enabled-only canvas filtering, new layer buttons, zero emoji
  assert.ok(!workspaceSrc.includes('我的画布'), 'Left sidebar must not duplicate 我的画布 list');
  assert.ok(!workspaceSrc.includes('新建无限画布'), 'Left sidebar must not duplicate 新建无限画布 button');
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-new-scene"'), 'Top bar must expose rgb-sync-new-scene');
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-add-effect-layer"'), 'Left sidebar must expose add-effect-layer');
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-add-media-layer"'), 'Left sidebar must expose add-media-layer');
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-open-gallery-btn"'), 'Right inspector must expose effect gallery launcher');
  assert.ok(workspaceSrc.includes('data-testid="rgb-sync-effect-gallery-modal"'), 'Workspace must mount effect gallery modal');
  assert.ok(workspaceSrc.includes('const enabledDevices = cur.devices.filter((dev) => dev.enabled !== false)'), 'Canvas must only render enabled devices');
  assert.ok(workspaceSrc.includes('if (dev.enabled === false) continue;'), 'Canvas hit-test must skip disabled devices');
  const decoderSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/rgbMediaDecoder.js'), 'utf8');
  assert.equal(/\p{Extended_Pictographic}/u.test(decoderSrc), false, 'rgbMediaDecoder.js must contain zero emojis');
});

test('OpenRGB runtime manager: official release URL parsing, local detection, zip download+extract, launch arg guard, and UI download controls', async () => {
  // 1. URL allowlist & official releases HTML parser
  assert.equal(isAllowedOpenRgbDownloadUrl('https://codeberg.org/OpenRGB/OpenRGB/releases/download/release_1.1/OpenRGB_1.1_Windows_64_8e16de2.zip'), true);
  assert.equal(isAllowedOpenRgbDownloadUrl('https://evil.example.com/OpenRGB_1.1_Windows_64.zip'), false);
  assert.equal(isAllowedOpenRgbDownloadUrl('http://127.0.0.1:8080/a.zip'), false);
  assert.equal(isAllowedOpenRgbDownloadUrl('http://127.0.0.1:8080/a.zip', { allowLoopback: true }), true);

  const sampleHtml = `
    <a href="https://codeberg.org/OpenRGB/OpenRGB/releases/download/release_1.1/OpenRGB_1.1_Windows_64_8e16de2.zip">v1.1</a>
    <a href="https://codeberg.org/OpenRGB/OpenRGB/releases/download/release_candidate_1.0rc3/OpenRGB_1.0rc3_Windows_64_6fbcf62.zip">rc</a>
    <a href="https://untrusted.example.org/OpenRGB_9.9_Windows_64_bad.zip">bad</a>
  `;
  const parsedLinks = parseOfficialReleasesHtml(sampleHtml);
  assert.equal(parsedLinks.length, 1);
  assert.equal(parsedLinks[0].version, '1.1');

  // 2. Launch arg validation
  assert.deepEqual(buildOpenRgbLaunchArgs({ port: 6742, minimized: true }), ['--server', '--server-port', '6742', '--startminimized']);
  assert.deepEqual(buildOpenRgbLaunchArgs({ port: 99999, minimized: false }), ['--server', '--server-port', '6742']);

  // 3. Build a minimal valid STORE ZIP containing "OpenRGB Windows 64-bit/OpenRGB.exe"
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      c ^= buf[i];
      for (let b = 0; b < 8; b += 1) {
        c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
      }
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const buildMiniStoreZip = (entryName, contentBuf) => {
    const nameBuf = Buffer.from(entryName, 'utf8');
    const sum = crc32(contentBuf);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 8); // compression = STORE
    localHeader.writeUInt32LE(sum, 14); // crc32
    localHeader.writeUInt32LE(contentBuf.length, 18); // compressed size
    localHeader.writeUInt32LE(contentBuf.length, 22); // uncompressed size
    localHeader.writeUInt16LE(nameBuf.length, 26);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt32LE(sum, 16); // crc32
    centralHeader.writeUInt32LE(contentBuf.length, 20);
    centralHeader.writeUInt32LE(contentBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(0, 42); // offset

    const cdSize = centralHeader.length + nameBuf.length;
    const cdOffset = localHeader.length + nameBuf.length + contentBuf.length;
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(1, 8);
    eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(cdSize, 12);
    eocd.writeUInt32LE(cdOffset, 16);

    return Buffer.concat([localHeader, nameBuf, contentBuf, centralHeader, nameBuf, eocd]);
  };

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-openrgb-mgr-'));
  const zipPayload = buildMiniStoreZip('OpenRGB Windows 64-bit/OpenRGB.exe', Buffer.from('MZ-FAKE-OPENRGB-BIN-1234567890', 'utf8'));
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': zipPayload.length });
    res.end(zipPayload);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const events = [];

  try {
    const installedBefore = detectInstalledOpenRgb({ userDataDir: tmpRoot, extraSearchPaths: [] });
    assert.equal(installedBefore.officialUrl, OPENRGB_OFFICIAL_RELEASES_URL);

    const dlRes = await downloadAndInstallOpenRgb({
      userDataDir: tmpRoot,
      candidates: [{ version: '1.1-test', url: `http://127.0.0.1:${port}/OpenRGB_1.1_Windows_64_test.zip` }],
      minZipBytes: 20,
      allowLoopback: true,
      skipDynamicLookup: true,
      onProgress: (ev) => events.push(ev.phase),
    });

    assert.equal(dlRes.ok, true);
    assert.equal(isValidOpenRgbExePath(dlRes.exePath), true);
    assert.equal(isValidOpenRgbExePath(path.join(tmpRoot, 'not-openrgb.exe')), false);
    assert.ok(events.includes('downloading') && events.includes('extracting') && events.includes('ready'));

    const detected = detectInstalledOpenRgb({ userDataDir: tmpRoot });
    assert.equal(detected.installed, true);
    assert.equal(detected.source, 'managed');
    assert.equal(detected.installedVersion, '1.1-test');

    // Custom path override takes priority over managed
    const customDir = path.join(tmpRoot, 'custom');
    fs.mkdirSync(customDir, { recursive: true });
    const customExe = path.join(customDir, 'OpenRGB.exe');
    fs.writeFileSync(customExe, 'MZ-CUSTOM');
    saveCustomOpenRgbPath(tmpRoot, customExe);
    const detectedCustom = detectInstalledOpenRgb({ userDataDir: tmpRoot });
    assert.equal(detectedCustom.source, 'custom');
    assert.equal(detectedCustom.exePath, customExe);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // 4. Bridge hint messaging when env is missing vs installed
  const missingHint = resolveOpenRgbBridgeHint({ connected: false, controllers: [], lastError: 'ECONNREFUSED', env: { checked: true, installed: false, recommendedVersion: '1.1' } });
  assert.equal(missingHint.status, 'error');
  assert.ok(missingHint.headline.includes('一键拉取'));
  const readyHint = resolveOpenRgbBridgeHint({ connected: false, controllers: [], lastError: null, env: { checked: true, installed: true } });
  assert.equal(readyHint.status, 'disconnected');
  assert.ok(readyHint.detail.includes('启动服务并连接'));

  // 5. Static IPC, UI, and zero-emoji checks
  const mainSrcCheck = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/main.js'), 'utf8');
  const preloadSrcCheck = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/preload.js'), 'utf8');
  const mgrSrcCheck = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/openrgbManager.js'), 'utf8');
  for (const ch of ['openrgb:env-status', 'openrgb:download-install', 'openrgb:launch-server', 'openrgb:pick-exe', 'openrgb:open-folder', 'openrgb:open-official-page']) {
    assert.ok(mainSrcCheck.includes(ch), `main.js missing IPC handler ${ch}`);
    assert.ok(preloadSrcCheck.includes(ch), `preload.js missing IPC invoke ${ch}`);
  }
  for (const marker of [
    'data-testid="rgb-sync-openrgb-runtime-card"',
    'data-testid="rgb-sync-openrgb-download-btn"',
    'data-testid="rgb-sync-openrgb-pick-btn"',
    'data-testid="rgb-sync-openrgb-official-btn"',
    'data-testid="rgb-sync-openrgb-launch-btn"',
  ]) {
    assert.ok(workspaceSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }
  assert.equal(/\p{Extended_Pictographic}/u.test(mgrSrcCheck), false, 'openrgbManager.js must contain zero emojis');
});

test('RGB Sync v4: 28 effects, 18 fixed music styles, color calibration, agent status hook, game linkage & demo, and gallery/calibration UI', async () => {
  // 1. Verify 28 effects, 18 music styles, presets, and right-half music reactivity
  assert.equal(RGB_SYNC_EFFECTS.length, 28);
  assert.equal(MUSIC_STYLE_OPTIONS.length, 18);
  assert.equal(COLOR_CHANNEL_ORDERS.length, 6);
  assert.equal(COLOR_CALIBRATION_PRESETS.length, 5);
  assert.equal(CALIBRATION_TEST_COLORS.length, 6);
  assert.equal(GAME_REACTIVE_PRESETS.length, 8);

  const rightHalfBands = new Float32Array(16).fill(0.85);
  for (const eff of RGB_SYNC_EFFECTS) {
    const rgb = evaluateCanvasColorAt(0.85, 0.5, 1.35, {
      effectId: eff.id,
      brightness: 100,
      speed: 3,
      colorMode: 'multi',
      colors: ['#38BDF8', '#A855F7', '#F472B6'],
      musicStyle: 'mirror-bars',
    }, { audioBands: rightHalfBands, audioPeak: 0.9, beatPulse: 0.7 });
    assert.equal(rgb.length, 3);
    assert.ok(rgb.every((ch) => Number.isInteger(ch) && ch >= 0 && ch <= 255), `Invalid RGB for ${eff.id}`);
  }

  for (const st of MUSIC_STYLE_OPTIONS) {
    const rgbRight = evaluateCanvasColorAt(0.85, 0.5, 1.2, {
      effectId: 'music',
      musicStyle: st.value,
      colorMode: 'multi',
      colors: ['#22D3EE', '#F472B6'],
      brightness: 100,
      speed: 3,
    }, { audioBands: rightHalfBands, audioPeak: 0.9, beatPulse: 0.8 });
    assert.equal(rgbRight.length, 3);
    assert.ok(rgbRight.every((ch) => Number.isInteger(ch) && ch >= 0 && ch <= 255), `Invalid RGB for music ${st.value}`);
    const lum = rgbRight[0] + rgbRight[1] + rgbRight[2];
    assert.ok(lum > 0, `Music style ${st.value} must react across right half (x = 0.85)`);
  }

  // 2. Color calibration pure helper
  const srcRgb = new Uint8Array([200, 100, 50]);
  const expectedByOrder = {
    RGB: [200, 100, 50],
    GRB: [100, 200, 50],
    BGR: [50, 100, 200],
    RBG: [200, 50, 100],
    GBR: [100, 50, 200],
    BRG: [50, 200, 100],
  };
  for (const order of COLOR_CHANNEL_ORDERS) {
    const out = applyColorCalibration(srcRgb, { channelOrder: order, vibrance: 0, rGain: 100, gGain: 100, bGain: 100, darkCorrection: false });
    assert.deepEqual(Array.from(out), expectedByOrder[order], `Channel order ${order} mismatch`);
  }

  // Vibrance preserves pure white
  const whiteOut = applyColorCalibration(new Uint8Array([255, 255, 255]), {
    channelOrder: 'RGB',
    vibrance: 100,
    rGain: 100,
    gGain: 100,
    bGain: 100,
    darkCorrection: false,
  });
  assert.deepEqual(Array.from(whiteOut), [255, 255, 255]);

  // R/G/B gain & darkCorrection gamma crush
  const gainOut = applyColorCalibration(new Uint8Array([100, 100, 100]), {
    channelOrder: 'RGB',
    vibrance: 0,
    rGain: 50,
    gGain: 100,
    bGain: 120,
    darkCorrection: false,
  });
  assert.deepEqual(Array.from(gainOut), [50, 100, 120]);

  const darkOut = applyColorCalibration(new Uint8Array([64, 64, 64]), {
    channelOrder: 'RGB',
    vibrance: 0,
    rGain: 100,
    gGain: 100,
    bGain: 100,
    darkCorrection: true,
  });
  assert.ok(darkOut[0] < 64 && darkOut[0] > 0, 'darkCorrection must lower mid-low luminance');

  // Test color override respects channel order and gains
  const testColorOut = applyColorCalibration(new Uint8Array([10, 20, 30, 40, 50, 60]), {
    channelOrder: 'GRB',
    vibrance: 0,
    rGain: 100,
    gGain: 50,
    bGain: 100,
    darkCorrection: false,
  }, '#FF8000');
  assert.deepEqual(Array.from(testColorOut), [64, 255, 0, 64, 255, 0]);

  // 3. Agent status overlay & game demo lifecycle
  const doneRgb = evaluateLayeredCanvasColorAt(
    0.42,
    0.5,
    1.0,
    { effectLayers: [] },
    { agentStatus: { state: 'done', updatedAt: Date.now() - 1050, source: 'test', preview: true } }
  );
  assert.ok(doneRgb[1] > 80 && doneRgb[1] > doneRgb[0], 'Done agent state must sweep green tint');

  const agentRec = rgbSyncEngine.setAgentStatus('done', 'test', true);
  assert.equal(agentRec.state, 'done');
  assert.equal(rgbSyncEngine.getRuntimeContext().agentStatus.state, 'done');
  rgbSyncEngine.setAgentStatus('idle', 'test', true);

  rgbSyncEngine.startGameDemo('cs2');
  const demoSnap = rgbSyncEngine.getSnapshot();
  assert.equal(demoSnap.gameDemoActive, 'cs2');
  assert.equal(demoSnap.gameState?.game, 'cs2');
  rgbSyncEngine.stopGameDemo();
  assert.equal(rgbSyncEngine.getSnapshot().gameDemoActive, null);
  assert.equal(rgbSyncEngine.getSnapshot().gameState, null);

  // 4. aiControlBridge POST /agent/state/* auth + callback + hook snippets
  const tmpBridgeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-agent-hook-'));
  const agentEvents = [];
  const bridge = createAiControlBridge({
    userDataDir: tmpBridgeDir,
    initialPort: 0,
    initialEnabled: true,
    onAgentState: (ev) => agentEvents.push(ev),
  });
  try {
    const status = await bridge.start();
    const hooks = buildAgentHookSnippets({ host: '127.0.0.1', port: status.port });
    assert.ok(hooks.curlCommand.includes('/agent/state/done'));
    assert.ok(status.agentHooks?.claudeCodeHooksJson?.includes('X-OpenFlux-Agent: 1'));

    const unauth = await fetch(`http://127.0.0.1:${status.port}/agent/state/done`, { method: 'POST' });
    assert.equal(unauth.status, 401);

    const okRes = await fetch(`http://127.0.0.1:${status.port}/agent/state/done?source=unit`, {
      method: 'POST',
      headers: { 'X-OpenFlux-Agent': '1' },
    });
    assert.equal(okRes.status, 200);
    assert.equal(agentEvents.length, 1);
    assert.deepEqual(agentEvents[0], { state: 'done', source: 'unit' });
  } finally {
    await bridge.dispose();
    fs.rmSync(tmpBridgeDir, { recursive: true, force: true });
  }

  // 5. gameLinkManager helpers + CS2 GSI loopback config install/remove
  const libs = parseSteamLibraryVdf('"libraryfolders" { "0" { "path" "C:\\\\Program Files (x86)\\\\Steam" } "1" { "path" "D:\\\\SteamLibrary" } }');
  assert.equal(libs.length, 2);
  assert.equal(libs[1], 'D:\\SteamLibrary');

  const cfgText = buildCs2GsiConfigText(17421);
  assert.ok(cfgText.includes('http://127.0.0.1:17421/gsi/cs2'));

  const tmpCfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-cs2-cfg-'));
  try {
    const inst = installCs2GsiConfig({ cfgDir: tmpCfgDir, port: 17421 });
    assert.equal(inst.ok, true);
    assert.ok(fs.existsSync(path.join(tmpCfgDir, CS2_GSI_FILENAME)));
    const rem = removeCs2GsiConfig({ cfgDir: tmpCfgDir });
    assert.equal(rem.ok, true);
    assert.equal(rem.removed, true);
    assert.equal(fs.existsSync(path.join(tmpCfgDir, CS2_GSI_FILENAME)), false);
  } finally {
    fs.rmSync(tmpCfgDir, { recursive: true, force: true });
  }

  const cs2State = normalizeCs2GsiPayload({
    player: { state: { health: 42, flashed: 128, burning: 1 }, match_stats: { kills: 3 } },
    round: { bomb: 'planted' },
  }, 2);
  assert.equal(cs2State.game, 'cs2');
  assert.equal(cs2State.hp, 42);
  assert.equal(cs2State.burning, true);
  assert.equal(cs2State.bombState, 'planted');
  assert.equal(cs2State.killTriggered, true);

  const lolState = normalizeLolLivePayload({
    activePlayer: { summonerName: 'Tester', championStats: { currentHealth: 500, maxHealth: 1000, resourceValue: 200, resourceMax: 400 } },
    allPlayers: [{ summonerName: 'Tester', isDead: true, respawnTimer: 12.4 }],
  });
  assert.equal(lolState.game, 'lol');
  assert.equal(lolState.hp, 50);
  assert.equal(lolState.mana, 50);
  assert.equal(lolState.dead, true);
  assert.equal(lolState.respawnTimer, 12.4);

  const gameStates = [];
  const glMgr = createGameLinkManager({
    cs2Port: 0,
    onGameState: (st) => { if (st) gameStates.push(st); },
  });
  try {
    const glStatus = await glMgr.configure({ cs2Enabled: true });
    assert.equal(glStatus.cs2.running, true);
    assert.ok(glStatus.cs2.port > 0);
    const gsiRes = await fetch(`http://127.0.0.1:${glStatus.cs2.port}/gsi/cs2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player: { state: { health: 75 }, match_stats: { kills: 1 } } }),
    });
    assert.equal(gsiRes.status, 200);
    assert.equal(gameStates.length, 1);
    assert.equal(gameStates[0].hp, 75);
  } finally {
    await glMgr.dispose();
  }

  // 6. Static UI data-testid & zero-emoji checks across all v4 files
  const gamePanelSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GameLinkagePanel.jsx'), 'utf8');
  for (const marker of [
    'data-testid="rgb-sync-open-gallery-btn"',
    'data-testid="rgb-sync-effect-gallery-modal"',
    'data-testid="rgb-sync-open-calibration-btn"',
    'data-testid="rgb-sync-calibration-modal"',
    'data-testid="rgb-sync-agent-linkage-card"',
  ]) {
    assert.ok(workspaceSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }
  assert.ok(
    workspaceSrc.includes('<LazyGameLinkagePanel') || workspaceSrc.includes('<GameLinkagePanel'),
    'RgbSyncWorkspace.jsx must mount LazyGameLinkagePanel'
  );
  assert.ok(
    workspaceSrc.includes('rgb-sync-game-linkage-plugin-gate'),
    'RgbSyncWorkspace.jsx must gate GameLinkagePanel behind feat-game-linkage sub-plugin'
  );
  for (const marker of [
    'data-testid="rgb-sync-game-linkage-card"',
    'data-testid="rgb-sync-game-selector"',
    'data-testid="rgb-sync-game-config-panel"',
    'data-testid="rgb-sync-game-event-mappings"',
    'data-testid="rgb-sync-game-demo-btn"',
  ]) {
    assert.ok(gamePanelSrc.includes(marker), `GameLinkagePanel.jsx missing ${marker}`);
  }
  assert.equal(/\p{Extended_Pictographic}/u.test(gamePanelSrc), false, 'GameLinkagePanel.jsx must contain zero emojis');
  assert.ok(!gamePanelSrc.includes('<select') && !gamePanelSrc.includes('type="range"'), 'No native range/select allowed');

  const v4Files = [
    path.resolve(SRC_ROOT, '../electron/gameLinkManager.js'),
    path.resolve(SRC_ROOT, '../electron/aiControlBridge.js'),
    path.join(SRC_ROOT, 'services/rgbSyncEngine.js'),
    path.join(SRC_ROOT, 'services/aiLightingRecipe.js'),
    path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'),
  ];
  const v4Roadmap = path.resolve(SRC_ROOT, '../../docs/RGB_SYNC_ECOSYSTEM_ROADMAP.md');
  if (fs.existsSync(v4Roadmap)) v4Files.push(v4Roadmap);
  for (const fp of v4Files) {
    assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(fp, 'utf8')), false, `Emoji found in ${fp}`);
  }
});

test('RGB Sync v5: layer transforms/saturation/solo, music profiles/stereo/floor/auto-switch, key envelope, and favorites/random', () => {
  // 1. Saturation pure helper
  assert.deepEqual(applySaturationToRgb([200, 100, 50], 100), [200, 100, 50]);
  const gray = applySaturationToRgb([200, 100, 50], 0);
  assert.equal(gray[0], gray[1]);
  assert.equal(gray[1], gray[2]);
  const vivid = applySaturationToRgb([180, 120, 100], 150);
  assert.ok(vivid[0] > 180 && vivid[2] < 100, '150% saturation must amplify chroma spread');

  // 2. FlipX / FlipY / ReverseTime / SoloLayerId evaluation
  const gradLayer = {
    id: 'g1',
    visible: true,
    blendMode: 'normal',
    opacity: 100,
    rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
    effectId: 'wave',
    colorMode: 'multi',
    colors: ['#FF0000', '#0000FF'],
    brightness: 100,
    speed: 2,
    direction: 'right',
    saturation: 100,
  };
  const normalLeft = evaluateLayeredCanvasColorAt(0.15, 0.5, 0.5, { effectLayers: [gradLayer] });
  const flipLeft = evaluateLayeredCanvasColorAt(0.15, 0.5, 0.5, { effectLayers: [{ ...gradLayer, flipX: true }] });
  const normalRight = evaluateLayeredCanvasColorAt(0.85, 0.5, 0.5, { effectLayers: [gradLayer] });
  assert.deepEqual(flipLeft, normalRight, 'flipX must mirror horizontal sample coordinate');
  assert.notDeepEqual(normalLeft, flipLeft);

  const solidBase = { ...gradLayer, id: 'base', effectId: 'steady', colorMode: 'solid', colors: ['#FF0000'] };
  const solidTop = { ...gradLayer, id: 'top', effectId: 'steady', colorMode: 'solid', colors: ['#00FF00'] };
  const soloBase = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.5, {
    soloLayerId: 'base',
    effectLayers: [solidBase, solidTop],
  });
  assert.deepEqual(soloBase, [255, 0, 0], 'soloLayerId must render only the targeted layer');

  // 3. Music profiles (soft / standard / intense) & smoothing inertia
  assert.equal(MUSIC_PROFILE_OPTIONS.length, 3);
  const spikeBins = new Uint8Array(256);
  spikeBins[1] = 200;
  spikeBins[2] = 200;
  const softOut = computeLogSpectrumAndBeat(spikeBins, new Float32Array(16), { peak: 0.4, bassAvg: 0.1 }, { profile: 'soft', smoothing: 60 });
  const intenseOut = computeLogSpectrumAndBeat(spikeBins, new Float32Array(16), { peak: 0.4, bassAvg: 0.1 }, { profile: 'intense', smoothing: 10 });
  const softPeak = Math.max(...softOut.bands);
  const intensePeak = Math.max(...intenseOut.bands);
  assert.ok(intensePeak > softPeak, `intense profile must react faster/stronger than soft (${intensePeak} vs ${softPeak})`);

  // 4. Stereo split + music floor + autoMusicSwitch
  const leftBands = new Float32Array(16).fill(0.95);
  const rightBands = new Float32Array(16).fill(0.0);
  const stereoLayer = {
    ...gradLayer,
    id: 'm-stereo',
    effectId: 'music',
    musicStyle: 'bars',
    musicStereoSplit: true,
    colors: ['#00FF00', '#00FFFF'],
  };
  const stereoL = evaluateLayeredCanvasColorAt(0.2, 0.85, 0.5, { effectLayers: [stereoLayer] }, { audioBandsLeft: leftBands, audioBandsRight: rightBands });
  const stereoR = evaluateLayeredCanvasColorAt(0.8, 0.85, 0.5, { effectLayers: [stereoLayer] }, { audioBandsLeft: leftBands, audioBandsRight: rightBands });
  assert.ok((stereoL[0] + stereoL[1] + stereoL[2]) > (stereoR[0] + stereoR[1] + stereoR[2]), 'stereo split must drive left half from left channel');

  const floorRgb = evaluateLayeredCanvasColorAt(0.5, 0.1, 0.5, {
    effectLayers: [{
      ...gradLayer,
      id: 'm-floor',
      effectId: 'music',
      musicStyle: 'bars',
      musicFloorEnabled: true,
      musicFloorColor: '#1E3A8A',
      musicFloorOpacity: 40,
    }],
  }, { audioBands: new Float32Array(16).fill(0) });
  assert.ok(floorRgb[2] > 30, 'music floor must keep non-black ambient glow when silent');

  const autoMusicRgb = evaluateLayeredCanvasColorAt(0.5, 0.8, 0.5, {
    autoMusicSwitch: true,
    effectLayers: [{ ...gradLayer, id: 'bg', effectId: 'steady', colorMode: 'solid', colors: ['#000000'] }],
  }, { audioBands: new Float32Array(16).fill(0.9), autoMusicBlend: 0.9 });
  assert.ok(autoMusicRgb[0] + autoMusicRgb[1] + autoMusicRgb[2] > 10, 'autoMusicSwitch must blend spectrum overlay when audio active');

  // 5. Keypress attack/release/backgroundDim envelope
  const dimmed = evaluateLayeredCanvasColorAt(
    0.98,
    0.98,
    0.1,
    { effectLayers: [{ ...gradLayer, id: 'bg', effectId: 'steady', colorMode: 'solid', colors: ['#646464'] }] },
    { ripples: [{ x: 0.5, y: 0.5, bornAt: 0, style: 'ghost', rgb: [0, 0, 255], attackSec: 0.1, releaseSec: 0.8, backgroundDim: 60 }] }
  );
  assert.ok(dimmed[0] < 90, `backgroundDim must darken base layer outside ripple radius, got ${dimmed[0]}`);

  // 6. Engine CRUD helpers: solo, favorite, random, step, reverse/reset colors
  const firstLayerId = rgbSyncEngine.getSnapshot().config.effectLayers[0].id;
  assert.equal(rgbSyncEngine.toggleSoloLayer(firstLayerId), firstLayerId);
  assert.equal(rgbSyncEngine.toggleSoloLayer(firstLayerId), null);

  rgbSyncEngine.toggleFavoriteEffect('sakura-drift');
  assert.ok(rgbSyncEngine.getSnapshot().config.favoriteEffects.includes('sakura-drift'));
  rgbSyncEngine.toggleFavoriteEffect('sakura-drift');
  assert.equal(rgbSyncEngine.getSnapshot().config.favoriteEffects.includes('sakura-drift'), false);

  const prevEff = rgbSyncEngine.getActiveLayer().effectId;
  const rnd = rgbSyncEngine.pickRandomEffect(firstLayerId);
  assert.ok(rnd && rnd.id !== prevEff && rnd.id !== 'media');
  const stepped = rgbSyncEngine.stepEffect(firstLayerId, 1);
  assert.ok(stepped && stepped.id !== rnd.id);

  rgbSyncEngine.updateEffectLayer(firstLayerId, { colors: ['#111111', '#999999'] });
  rgbSyncEngine.reverseLayerColors(firstLayerId);
  assert.deepEqual(rgbSyncEngine.getActiveLayer().colors, ['#999999', '#111111']);
  rgbSyncEngine.resetLayerColors(firstLayerId);
  assert.deepEqual(rgbSyncEngine.getActiveLayer().colors, ['#00E5FF', '#3B82F6', '#A855F7']);

  // 7. Static UI markers & zero-emoji check on roadmap Section 6/7
  for (const marker of [
    'data-testid="rgb-sync-solo-layer-btn"',
    'data-testid="rgb-sync-favorite-effect-btn"',
    'data-testid="rgb-sync-random-effect-btn"',
    'data-testid="rgb-sync-layer-transforms"',
    'data-testid="rgb-sync-music-profiles"',
    'data-testid="rgb-sync-key-envelope"',
  ]) {
    assert.ok(workspaceSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }
  const roadmapV5Path = path.resolve(SRC_ROOT, '../../docs/RGB_SYNC_ECOSYSTEM_ROADMAP.md');
  if (fs.existsSync(roadmapV5Path)) {
    const roadmapV5 = fs.readFileSync(roadmapV5Path, 'utf8');
    assert.ok(roadmapV5.includes('画布轮播') && roadmapV5.includes('邮箱验证码'));
    assert.equal(/\p{Extended_Pictographic}/u.test(roadmapV5), false, 'Roadmap must remain zero-emoji');
  }
});

test('OpenRGB portable app-dir runtime, deletion/unlink safety, and independent feat-openrgb-bridge plugin gate', async () => {
  const { default: featOpenRgbBridgeModule } = await import('../../src/modules/feat-openrgb-bridge/index.js');
  const { BUILTIN_MODULES, OPTIONAL_STORE_MODULES } = await import('../../src/modules/index.js');

  assert.equal(BUILTIN_MODULES.length, 4, 'BUILTIN_MODULES must remain 4');
  assert.ok(OPTIONAL_STORE_MODULES.some((m) => m.manifest.id === 'feat-openrgb-bridge'));
  assert.equal(featOpenRgbBridgeModule.manifest.type, 'feature');

  const tmpInstall = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-portable-'));
  const tmpUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-userdata-'));
  const tmpExternal = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-external-'));
  try {
    const resolved = resolveManagedOpenRgbDir({ installBaseDir: tmpInstall, userDataDir: tmpUserData });
    assert.equal(resolved.storageLocation, 'portable');
    assert.ok(resolved.managedDir.startsWith(tmpInstall), 'Managed dir must live inside app install dir, not C: AppData');
    assert.ok(resolved.managedDir.includes(path.join('extensions-runtime', 'openrgb')));

    // Simulate downloaded portable OpenRGB.exe inside installBaseDir
    fs.mkdirSync(resolved.managedDir, { recursive: true });
    const portableExe = path.join(resolved.managedDir, 'OpenRGB.exe');
    fs.writeFileSync(portableExe, 'MZ-PORTABLE');
    const detPortable = detectInstalledOpenRgb({ installBaseDir: tmpInstall, userDataDir: tmpUserData, extraSearchPaths: [] });
    assert.equal(detPortable.installed, true);
    assert.equal(detPortable.source, 'managed');
    assert.equal(detPortable.storageLocation, 'portable');

    // Link external OpenRGB.exe, then unlink: external exe MUST remain untouched
    const extExe = path.join(tmpExternal, 'OpenRGB.exe');
    fs.writeFileSync(extExe, 'MZ-SYSTEM');
    saveCustomOpenRgbPath(tmpUserData, extExe, tmpInstall);
    const detCustom = detectInstalledOpenRgb({ installBaseDir: tmpInstall, userDataDir: tmpUserData, extraSearchPaths: [] });
    assert.equal(detCustom.source, 'custom');
    assert.equal(detCustom.exePath, extExe);

    const unlinkRes = removeManagedOpenRgbRuntime({ installBaseDir: tmpInstall, userDataDir: tmpUserData, clearCustomOnly: true });
    assert.equal(unlinkRes.clearedCustom, true);
    assert.equal(fs.existsSync(extExe), true, 'Unlinking must never delete external system OpenRGB.exe');
    assert.equal(fs.existsSync(portableExe), true, 'clearCustomOnly must preserve portable runtime');

    const delRes = removeManagedOpenRgbRuntime({ installBaseDir: tmpInstall, userDataDir: tmpUserData, clearCustomOnly: false });
    assert.equal(delRes.removedManaged, true);
    assert.equal(fs.existsSync(portableExe), false, 'Deleting runtime must remove portable downloaded folder');
    assert.equal(fs.existsSync(extExe), true, 'Deleting runtime must never delete external system OpenRGB.exe');
  } finally {
    fs.rmSync(tmpInstall, { recursive: true, force: true });
    fs.rmSync(tmpUserData, { recursive: true, force: true });
    fs.rmSync(tmpExternal, { recursive: true, force: true });
  }

  // Static UI checks: no misleading 内置 badge, plugin gate + remove button present
  assert.ok(!workspaceSrc.includes('已就绪 · 内置'), 'Must not mislabel OpenRGB as bundled/built-in');
  for (const m of [
    'data-testid="rgb-sync-openrgb-plugin-gate"',
    'data-testid="rgb-sync-enable-openrgb-plugin-btn"',
    'data-testid="rgb-sync-openrgb-remove-btn"',
    'data-testid="rgb-sync-copy-mcp-ai-prompt-btn"',
  ]) {
    assert.ok(workspaceSrc.includes(m), `RgbSyncWorkspace.jsx missing ${m}`);
  }
  assert.equal(/\p{Extended_Pictographic}/u.test(fs.readFileSync(path.join(SRC_ROOT, 'modules/feat-openrgb-bridge/index.js'), 'utf8')), false);
});

test('Interactive screen crop selector: normalizeScreenCrop, coordinate mapping, bilinear quadrant sampling, and UI gate', () => {
  // 1. normalizeScreenCrop clamping & defaults
  assert.deepEqual(normalizeScreenCrop(null), { x: 0, y: 0, w: 1, h: 1 });
  assert.deepEqual(normalizeScreenCrop({ x: 0.95, y: 0.95, w: 0.2, h: 0.2 }), { x: 0.8, y: 0.8, w: 0.2, h: 0.2 });
  assert.deepEqual(normalizeScreenCrop({ x: -0.2, y: -0.1, w: 0.01, h: 0.02 }), { x: 0, y: 0, w: 0.08, h: 0.08 });
  assert.equal(isFullScreenCrop({ x: 0, y: 0, w: 1, h: 1 }), true);
  assert.equal(isFullScreenCrop({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }), false);

  // 2. resolveScreenSampleCoords supports custom crop + legacy screenZone compatibility
  assert.deepEqual(
    resolveScreenSampleCoords(0.5, 0.5, { screenZone: 'custom', screenCrop: { x: 0.25, y: 0.5, w: 0.5, h: 0.5 } }),
    [0.5, 0.75]
  );
  assert.deepEqual(resolveScreenSampleCoords(0.5, 0.5, { screenZone: 'center' }), [0.5, 0.5]);
  assert.deepEqual(resolveScreenSampleCoords(1.0, 0.5, { screenZone: 'left' }), [0.45, 0.5]);
  assert.deepEqual(resolveScreenSampleCoords(0.0, 0.5, { screenZone: 'right' }), [0.55, 0.5]);
  const edgePt = resolveScreenSampleCoords(0.9, 0.5, { screenZone: 'edge' });
  assert.equal(edgePt[0], 0.92);

  // 3. Bilinear quadrant sampling with synthetic 4x4 frame
  // TL = red, TR = green, BL = blue, BR = yellow
  const w = 4;
  const h = 4;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let py = 0; py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const i = (py * w + px) * 4;
      const isRight = px >= 2;
      const isBottom = py >= 2;
      const col = !isBottom
        ? !isRight
          ? [255, 0, 0]
          : [0, 255, 0]
        : !isRight
          ? [0, 0, 255]
          : [255, 255, 0];
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;
    }
  }
  const screenFrame = { width: w, height: h, data };

  const tlRgb = evaluateCanvasColorAt(0.1, 0.1, 0, {
    effectId: 'screen',
    brightness: 100,
    screenZone: 'custom',
    screenCrop: { x: 0, y: 0, w: 0.4, h: 0.4 },
  }, { screenFrame });
  assert.deepEqual(tlRgb, [255, 0, 0]);

  const brRgb = evaluateCanvasColorAt(0.8, 0.8, 0, {
    effectId: 'screen',
    brightness: 100,
    screenZone: 'custom',
    screenCrop: { x: 0.6, y: 0.6, w: 0.4, h: 0.4 },
  }, { screenFrame });
  assert.deepEqual(brRgb, [255, 255, 0]);

  // 4. Engine persistence/mirroring for screenCrop
  const activeId = rgbSyncEngine.getSnapshot().config.activeLayerId;
  const prevLayer = rgbSyncEngine.getSnapshot().config.effectLayers.find((l) => l.id === activeId);
  try {
    rgbSyncEngine.updateEffectLayer(activeId, {
      screenZone: 'custom',
      screenCrop: { x: 0.1, y: 0.2, w: 0.7, h: 0.6 },
    });
    const mirrored = rgbSyncEngine.getSnapshot().config.screenCrop;
    assert.deepEqual(mirrored, { x: 0.1, y: 0.2, w: 0.7, h: 0.6 });
  } finally {
    if (prevLayer) {
      rgbSyncEngine.updateEffectLayer(activeId, {
        screenZone: prevLayer.screenZone,
        screenCrop: prevLayer.screenCrop,
      });
    }
  }

  // 5. Static UI & zero-emoji gate on ScreenCropSelector
  const selectorPath = path.join(SRC_ROOT, 'components/ScreenCropSelector.jsx');
  const workspacePath = path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx');
  const selectorSrc = fs.readFileSync(selectorPath, 'utf8');
  const workspaceSrc = fs.readFileSync(workspacePath, 'utf8');
  assert.equal(/\p{Extended_Pictographic}/u.test(selectorSrc), false, 'Emoji found in ScreenCropSelector.jsx');
  assert.ok(!selectorSrc.includes('<select') && !selectorSrc.includes('type="range"'), 'No native range/select allowed');
  for (const marker of [
    'data-testid="rgb-sync-screen-crop-stage"',
    'data-testid="rgb-sync-screen-crop-box"',
    'data-testid="rgb-sync-screen-crop-presets"',
    'data-testid="rgb-sync-screen-aspect-lock"',
    'data-testid="rgb-sync-screen-mode"',
  ]) {
    assert.ok(selectorSrc.includes(marker), `ScreenCropSelector.jsx missing ${marker}`);
  }
  assert.ok(workspaceSrc.includes('<ScreenCropSelector'), 'RgbSyncWorkspace.jsx must mount ScreenCropSelector');
});

test('Multi-game zero-memory telemetry: Dota 2 GSI, War Thunder HTTP, Forza UDP Dash, concurrent loopback, and custom event bindings', async () => {
  // 1. Dota 2 GSI config install/remove + payload normalization
  const dotaCfg = buildDota2GsiConfigText(17422);
  assert.ok(dotaCfg.includes('http://127.0.0.1:17422/gsi/dota2'));
  const tmpDotaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-dota2-cfg-'));
  try {
    const inst = installDota2GsiConfig({ cfgDir: tmpDotaDir, port: 17422 });
    assert.equal(inst.ok, true);
    assert.ok(fs.existsSync(path.join(tmpDotaDir, 'gamestate_integration', DOTA2_GSI_FILENAME)));
    const rem = removeDota2GsiConfig({ cfgDir: tmpDotaDir });
    assert.equal(rem.ok, true);
    assert.equal(rem.removed, true);
  } finally {
    fs.rmSync(tmpDotaDir, { recursive: true, force: true });
  }
  const dotaState = normalizeDota2GsiPayload({
    hero: { health_percent: 64, mana_percent: 42, alive: true, respawn_seconds: 0 },
    player: { kills: 5 },
    map: { daytime: false, roshan_state: 'alive' },
  }, 4);
  assert.equal(dotaState.game, 'dota2');
  assert.equal(dotaState.hp, 64);
  assert.equal(dotaState.mana, 42);
  assert.equal(dotaState.killTriggered, true);
  assert.equal(dotaState.daytime, false);

  // 2. War Thunder HTTP payload normalization
  assert.equal(normalizeWarThunderPayload({ valid: false }), null);
  const wtState = normalizeWarThunderPayload({
    valid: true,
    'throttle 1, %': 108,
    'RPM 1': 2950,
    'IAS, km/h': 812,
    'water temp 1, C': 112,
    'oil temp 1, C': 95,
  });
  assert.equal(wtState.game, 'warthunder');
  assert.equal(wtState.afterburner, true);
  assert.equal(wtState.overheat, true);
  assert.equal(wtState.speedKmh, 812);

  // 3. Forza Horizon 5 Dash UDP packet (324 bytes)
  const pausedBuf = Buffer.alloc(324);
  assert.equal(parseForzaUdpPacket(pausedBuf), null, 'isRaceOn=0 must return null');
  const forzaBuf = Buffer.alloc(324);
  forzaBuf.writeInt32LE(1, 0);        // isRaceOn
  forzaBuf.writeFloatLE(9000, 8);     // maxRpm
  forzaBuf.writeFloatLE(900, 12);     // idleRpm
  forzaBuf.writeFloatLE(8200, 16);    // currentRpm
  forzaBuf.writeFloatLE(60, 256);     // speed m/s -> 216 km/h
  forzaBuf.writeUInt8(255, 315);      // accel
  forzaBuf.writeUInt8(220, 316);      // brake
  forzaBuf.writeUInt8(4, 319);        // gear
  const parsedForza = parseForzaUdpPacket(forzaBuf);
  assert.equal(parsedForza.game, 'forza');
  assert.equal(parsedForza.redline, true);
  assert.equal(parsedForza.brake, 220);
  assert.equal(parsedForza.gear, 4);
  assert.equal(parsedForza.speedKmh, 216);

  // 4. Concurrent loopback servers: CS2 + Dota 2 + Forza UDP running simultaneously
  const emitted = [];
  const mgr = createGameLinkManager({
    cs2Port: 0,
    dota2Port: 0,
    forzaPort: 0,
    onGameState: (st) => { if (st) emitted.push(st); },
  });
  try {
    const st = await mgr.configure({ cs2Enabled: true, dota2Enabled: true, forzaEnabled: true });
    assert.equal(st.cs2.running, true);
    assert.equal(st.dota2.running, true);
    assert.equal(st.forza.running, true);

    const dotaPost = await fetch(`http://127.0.0.1:${st.dota2.port}/gsi/dota2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hero: { health_percent: 80, mana_percent: 50, alive: true } }),
    });
    assert.equal(dotaPost.status, 200);

    await new Promise((resolve, reject) => {
      const sender = dgram.createSocket('udp4');
      sender.send(forzaBuf, st.forza.port, '127.0.0.1', (err) => {
        sender.close();
        if (err) reject(err);
        else resolve();
      });
    });
    await new Promise((r) => setTimeout(r, 80));

    assert.ok(emitted.some((e) => e.game === 'dota2' && e.hp === 80));
    assert.ok(emitted.some((e) => e.game === 'forza' && e.redline === true));
  } finally {
    await mgr.dispose();
  }

  // 5. Custom event bindings honored by rgbSyncEngine overlay
  const origBindings = JSON.parse(JSON.stringify(rgbSyncEngine.getSnapshot().config.gameLinkBindings || {}));
  try {
    rgbSyncEngine.updateGameLinkBinding('forza', { rpmBar: true, rpmColor: '#0000FF', brake: false });
    const baseCfg = {
      effectLayers: [{ id: 'bg', visible: true, effectId: 'steady', colorMode: 'solid', colors: ['#000000'], brightness: 0, opacity: 100, blendMode: 'normal', rect: { x: 0, y: 0, w: 1, h: 1 } }],
      gameLinkBindings: rgbSyncEngine.getSnapshot().config.gameLinkBindings,
    };
    const topRgb = evaluateLayeredCanvasColorAt(0.2, 0.1, 0, baseCfg, {
      gameState: { game: 'forza', rpmRatio: 0.6, redline: false, brake: 255 },
      gameLinkBindings: baseCfg.gameLinkBindings,
    });
    assert.ok(topRgb[2] > 180, `Forza custom rpmColor blue expected, got ${topRgb}`);
    const brakeRgb = evaluateLayeredCanvasColorAt(0.5, 0.9, 0, baseCfg, {
      gameState: { game: 'forza', rpmRatio: 0.6, redline: false, brake: 255 },
      gameLinkBindings: baseCfg.gameLinkBindings,
    });
    assert.equal(brakeRgb[0], 0, 'Disabled Forza brake overlay must not paint red');
  } finally {
    if (origBindings.forza) rgbSyncEngine.updateGameLinkBinding('forza', origBindings.forza);
  }
});

test('Keyboard LED mapping eliminates Moire black-hole dropouts via continuous LED fields, physical-area supersampling, and layer-transform parity', () => {
  // 1. computeKeycapSampleOffsets scales sample count by physical key width
  const baseW = 0.06;
  const pts1u = computeKeycapSampleOffsets({ u: 0.5, v: 0.5, w: 0.06, h: 0.14 }, baseW);
  const pts2u = computeKeycapSampleOffsets({ u: 0.5, v: 0.5, w: 0.12, h: 0.14 }, baseW);
  const ptsSpace = computeKeycapSampleOffsets({ u: 0.45, v: 0.85, w: 0.375, h: 0.14 }, baseW);
  assert.equal(pts1u.length, 4, '1U key must use 2x2 area samples');
  assert.equal(pts2u.length, 6, '2U key must use 3x2 area samples');
  assert.equal(ptsSpace.length, 10, '6.25U Spacebar must use 5x2 area samples');
  for (const [px, py] of ptsSpace) {
    assert.ok(px >= 0.45 - 0.375 / 2 && px <= 0.45 + 0.375 / 2, 'Sample point must stay inside keycap X bounds');
    assert.ok(py >= 0.85 - 0.14 / 2 && py <= 0.85 + 0.14 / 2, 'Sample point must stay inside keycap Y bounds');
  }

  // 2. Reproduce staggered 65% keyboard under active music spectrum/mirror-bars/vu-meter/matrix
  const kbdNode = {
    id: 'test-kbd-65',
    category: 'keyboard',
    layoutKey: 'ansi65',
    matrix: { rows: 5, cols: 15, keyCount: 68 },
    rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
    brightnessScale: 100,
  };
  const geo = resolveRgbDeviceGeometry(kbdNode);
  assert.ok(geo?.type === 'keyboard' && geo.keys.length >= 60);
  const activeBands = new Float32Array(16).fill(0.85);
  const runtimeCtx = { audioBands: activeBands, audioPeak: 0.9, beatPulse: 0.6, beatStrength: 0.6, stageAspect: geo.naturalAspect };

  for (const musicStyle of ['spectrum', 'mirror-bars', 'vu-meter', 'matrix']) {
    const frame = sampleDeviceMatrixFrame(kbdNode, 1.0, {
      projectionMode: 'canvas',
      effectLayers: [{
        id: 'm1',
        visible: true,
        effectId: 'music',
        musicStyle,
        colorMode: 'multi',
        colors: ['#00E5FF', '#3B82F6', '#A855F7'],
        blendMode: 'normal',
        opacity: 100,
        brightness: 100,
        speed: 3,
        rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
      }],
    }, runtimeCtx);

    const blackHoles = [];
    for (let i = 0; i < geo.keys.length; i += 1) {
      const k = geo.keys[i];
      // Focus on keys squarely inside active audio band region
      const inLitZone =
        musicStyle === 'vu-meter'
          ? k.u <= 0.72
          : musicStyle === 'mirror-bars'
            ? k.v >= 0.25 && k.v <= 0.75
            : k.v >= 0.35;
      if (!inLitZone) continue;
      const lum = frame[i * 3] + frame[i * 3 + 1] + frame[i * 3 + 2];
      if (lum <= 60) {
        blackHoles.push(`${k.label || i}(${k.u.toFixed(2)},${k.v.toFixed(2)})=${lum}`);
      }
    }
    assert.equal(
      blackHoles.length,
      0,
      `Music style ${musicStyle} produced black-hole dropouts on staggered keys: ${blackHoles.join(', ')}`
    );
  }

  // 3. evaluateEffectLayerLocalColor enforces flipX and saturation=0 parity
  const baseLayer = {
    effectId: 'steady',
    colorMode: 'multi',
    colors: ['#FF0000', '#0000FF'],
    brightness: 100,
    speed: 3,
    flipX: false,
    saturation: 100,
  };
  const normalLeft = evaluateEffectLayerLocalColor(0.05, 0.5, 0, baseLayer);
  const flippedLeft = evaluateEffectLayerLocalColor(0.05, 0.5, 0, { ...baseLayer, flipX: true });
  assert.ok(normalLeft[0] > normalLeft[2], 'Left side should be red before flipX');
  assert.ok(flippedLeft[2] > flippedLeft[0], 'Left side should be blue after flipX');

  const gray = evaluateEffectLayerLocalColor(0.05, 0.5, 0, { ...baseLayer, saturation: 0 });
  assert.ok(Math.abs(gray[0] - gray[1]) <= 1 && Math.abs(gray[1] - gray[2]) <= 1, 'saturation=0 must produce grayscale');
});

test('Multi-LED spacebar: independent 5-LED sampling, geometry mapping, and GRB calibration propagation', () => {
  // 1. Geometry: GT 75 exposes 5 hardware spacebar sub-LEDs; generic 65% exposes 5 visual sub-LEDs
  const gt75Node = {
    name: 'MCHOSE GT 75',
    brand: 'MCHOSE',
    category: 'keyboard',
    layoutKey: 'gt75',
    matrix: { rows: 6, cols: 16, keyCount: 81, sideLightCount: 20 },
    rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
    includeSideLights: true,
    brightnessScale: 100,
  };
  const gt75Geo = resolveRgbDeviceGeometry(gt75Node);
  assert.equal(gt75Geo.spaceSubLeds.length, 5);
  assert.deepEqual(
    gt75Geo.spaceSubLeds.map((s) => s.ledIndex),
    [11, 10, 93, 3, 1]
  );

  const generic65Geo = resolveRgbDeviceGeometry({
    category: 'keyboard',
    layoutKey: '68',
    matrix: { rows: 5, cols: 15, keyCount: 68 },
  });
  assert.equal(generic65Geo.spaceSubLeds.length, 5);
  assert.equal(generic65Geo.spaceSubLeds[0].isHardware, false);

  // 2. Under left-to-right red -> blue gradient, each of 5 spacebar sub-LEDs samples its own color
  const gradFrame = sampleDeviceMatrixFrame(gt75Node, 0, {
    projectionMode: 'canvas',
    effectLayers: [{
      id: 'grad',
      visible: true,
      effectId: 'steady',
      colorMode: 'multi',
      colors: ['#FF0000', '#0000FF'],
      direction: 'right',
      brightness: 100,
      speed: 3,
      opacity: 100,
      blendMode: 'normal',
      rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
    }],
  });
  // Backwards-compatible byte length: 81 keys + 20 side LEDs = 303
  assert.equal(gradFrame.length, 303);
  assert.ok(gradFrame.subLedFrame instanceof Uint8Array);
  assert.equal(gradFrame.subLedFrame.length, 15);
  const s0 = [...gradFrame.subLedFrame.slice(0, 3)];
  const s1 = [...gradFrame.subLedFrame.slice(3, 6)];
  const s2 = [...gradFrame.subLedFrame.slice(6, 9)];
  const s3 = [...gradFrame.subLedFrame.slice(9, 12)];
  const s4 = [...gradFrame.subLedFrame.slice(12, 15)];
  assert.ok(s0[0] > s0[2] + 40, `Leftmost spacebar LED should be red-dominant, got ${s0}`);
  assert.ok(s4[2] > s4[0] + 20, `Rightmost spacebar LED should be blue-dominant, got ${s4}`);
  assert.ok(
    s0[0] > s1[0] && s1[0] > s2[0] && s2[0] > s3[0] && s3[0] > s4[0],
    `Spacebar red channel must decrease strictly across all 5 sub-LEDs: ${[s0, s1, s2, s3, s4].map((c) => c[0]).join(' > ')}`
  );
  assert.ok(
    s0[2] < s1[2] && s1[2] < s2[2] && s2[2] < s3[2] && s3[2] < s4[2],
    `Spacebar blue channel must increase strictly across all 5 sub-LEDs: ${[s0, s1, s2, s3, s4].map((c) => c[2]).join(' < ')}`
  );
  assert.ok(Math.abs(s0[0] - s4[0]) > 60, `Left and right spacebar LEDs must differ independently (${s0} vs ${s4})`);

  // 3. Color calibration propagates into subLedFrame (RGB -> GRB swaps R and G)
  const calFrame = applyColorCalibration(gradFrame, {
    channelOrder: 'GRB',
    vibrance: 0,
    rGain: 100,
    gGain: 100,
    bGain: 100,
    darkCorrection: false,
  });
  assert.ok(calFrame.subLedFrame instanceof Uint8Array);
  assert.equal(calFrame.subLedFrame[0], gradFrame.subLedFrame[1]);
  assert.equal(calFrame.subLedFrame[1], gradFrame.subLedFrame[0]);
  assert.equal(calFrame.subLedFrame[2], gradFrame.subLedFrame[2]);
  assert.deepEqual(calFrame.spaceLedIndices, [11, 10, 93, 3, 1]);
});

test('auto audio capture lifecycle, raw music constraints, and capture device selector modal', () => {
  // 1. shouldAutoCaptureAudio rules
  const musicLayer = [{ id: 'm1', visible: true, effectId: 'music' }];
  const hiddenMusicLayer = [{ id: 'm1', visible: false, effectId: 'music' }];
  const staticLayer = [{ id: 's1', visible: true, effectId: 'steady' }];

  assert.equal(shouldAutoCaptureAudio({ audioCaptureAuto: false, effectLayers: musicLayer }, { running: true, workspaceOpen: true }), false);
  assert.equal(shouldAutoCaptureAudio({ audioCaptureAuto: true, effectLayers: musicLayer }, { running: false, workspaceOpen: false }), false);
  assert.equal(shouldAutoCaptureAudio({ audioCaptureAuto: true, effectLayers: musicLayer }, { running: false, workspaceOpen: true }), true);
  assert.equal(shouldAutoCaptureAudio({ audioCaptureAuto: true, effectLayers: hiddenMusicLayer }, { running: true, workspaceOpen: true }), false);
  assert.equal(shouldAutoCaptureAudio({ audioCaptureAuto: true, autoMusicSwitch: true, effectLayers: staticLayer }, { running: true, workspaceOpen: false }), true);

  // 2. Preference persistence
  rgbSyncEngine.setAudioCapturePreference({
    auto: false,
    mode: 'mic',
    deviceId: 'mic-test-123',
    deviceLabel: 'USB 电容麦',
  });
  const cfg = rgbSyncEngine.getLiveConfig();
  assert.equal(cfg.audioCaptureAuto, false);
  assert.equal(cfg.audioCaptureMode, 'mic');
  assert.equal(cfg.audioCaptureDeviceId, 'mic-test-123');
  assert.equal(cfg.audioCaptureDeviceLabel, 'USB 电容麦');

  rgbSyncEngine.setAudioCapturePreference({
    auto: true,
    mode: 'system',
    deviceId: 'default',
    deviceLabel: '默认（跟随系统）',
  });

  // 3. Static checks for music-grade constraints, UI markers, zero-emoji & zero competitor names
  const engSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/rgbSyncEngine.js'), 'utf8');
  const wsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.ok(engSrc.includes('echoCancellation: false') && engSrc.includes('noiseSuppression: false') && engSrc.includes('autoGainControl: false'));
  for (const marker of [
    'data-testid="rgb-sync-audio-capture-card"',
    'data-testid="rgb-sync-audio-auto-toggle"',
    'data-testid="rgb-sync-audio-device-btn"',
    'data-testid="rgb-sync-audio-device-modal"',
    'data-testid="rgb-sync-audio-system"',
    'data-testid="rgb-sync-audio-mic"',
  ]) {
    assert.ok(wsSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }
  assert.equal(/\blumo(fx)?\b|\bechorgb\b/i.test(wsSrc.slice(wsSrc.indexOf('rgb-sync-audio-capture-card'))), false);
});

test('keyTrigger region/origin/multi-stop gradient and notification default 2-flash customization', () => {
  // 1. Key trigger normalization & origin resolution
  const kt = normalizeKeyTriggerConfig({
    colorMode: 'multi',
    colors: ['#00E5FF', '#A855F7', '#F43F5E'],
    speed: 2.0,
    radius: 80,
    originMode: 'center',
    scopeMode: 'region',
    region: { x: 0.1, y: 0.2, w: 0.4, h: 0.5 },
  });
  assert.equal(kt.speed, 2.0);
  assert.equal(kt.radius, 80);
  const centerPt = resolveKeyTriggerPoint(kt);
  assert.ok(Math.abs(centerPt[0] - 0.3) < 1e-6 && Math.abs(centerPt[1] - 0.45) < 1e-6, `Expected [0.3, 0.45], got ${centerPt}`);

  const ktCustom = normalizeKeyTriggerConfig({
    originMode: 'custom',
    originX: 0.9,
    originY: 0.9,
    scopeMode: 'region',
    region: { x: 0.1, y: 0.2, w: 0.4, h: 0.5 },
  });
  assert.deepEqual(resolveKeyTriggerPoint(ktCustom), [0.5, 0.7], 'custom origin clamps inside scoped region');

  // 2. Scoped region prevents ripple bleed outside selected box
  const emptyCfg = { effectLayers: [] };
  const scopedRipple = {
    x: 0.25,
    y: 0.4,
    bornAt: 0,
    style: 'ghost',
    colorMode: 'multi',
    colors: ['#FF0000', '#00FF00', '#0000FF'],
    rgb: [255, 0, 0],
    attackSec: 0.04,
    releaseSec: 1.0,
    speed: 1.0,
    radius: 100,
    scopeMode: 'region',
    region: { x: 0.0, y: 0.0, w: 0.45, h: 1.0 },
  };
  const inside = evaluateLayeredCanvasColorAt(0.25, 0.4, 0.2, emptyCfg, { ripples: [scopedRipple] });
  const outside = evaluateLayeredCanvasColorAt(0.8, 0.4, 0.2, emptyCfg, { ripples: [scopedRipple] });
  assert.ok(inside[0] + inside[1] + inside[2] > 60, `Inside region must light up, got ${inside}`);
  assert.deepEqual(outside, [0, 0, 0], 'Outside scoped region must remain untouched');

  // 3. Notification flash defaults to 2 crisp flashes (peaks at 0.4s & 1.2s, trough at 0.8s, off after 1.6s)
  const notifDef = normalizeNotificationLightingConfig({});
  assert.equal(notifDef.flashCount, 2);
  assert.equal(notifDef.flashSpeed, 1.0);
  assert.equal(notifDef.flashDuration, 1.6);

  const pulse = { bornAt: 0, rgb: [0, 255, 100], flashCount: 2, flashSpeed: 1.0, flashDuration: 1.6 };
  const p1 = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.4, emptyCfg, { notificationPulse: pulse });
  const trough = evaluateLayeredCanvasColorAt(0.5, 0.5, 0.8, emptyCfg, { notificationPulse: pulse });
  const p2 = evaluateLayeredCanvasColorAt(0.5, 0.5, 1.2, emptyCfg, { notificationPulse: pulse });
  const ended = evaluateLayeredCanvasColorAt(0.5, 0.5, 1.65, emptyCfg, { notificationPulse: pulse });
  assert.ok(p1[1] > 180, `First flash peak expected >180, got ${p1}`);
  assert.ok(trough[1] < 20, `Between-flash trough expected <20, got ${trough}`);
  assert.ok(p2[1] > 180, `Second flash peak expected >180, got ${p2}`);
  assert.deepEqual(ended, [0, 0, 0], 'Notification pulse must finish cleanly after 2 flashes');

  // 4. Static UI hooks & zero-emoji gate
  const wsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');
  for (const marker of [
    'ColorPickerPopover',
    'data-testid="rgb-sync-key-color-editor"',
    'data-testid="rgb-sync-key-region-editor"',
    'data-testid="rgb-sync-notif-controls"',
    'rgb-layer-color-stop-',
  ]) {
    assert.ok(wsSrc.includes(marker), `RgbSyncWorkspace.jsx missing ${marker}`);
  }
  assert.equal(/\p{Extended_Pictographic}/u.test(wsSrc), false);
});

test('RGB Sync media IndexedDB persistence, hydration fallback, orphan cleanup, and legacy missing-cache UI', async () => {
  const storeMap = new Map();

  // 1. >240KB binary GIF buffer persists cleanly (previously stripped by localStorage 240KB cap)
  const bigBytes = new Uint8Array(400 * 1024);
  bigBytes[0] = 0x47; // G
  bigBytes[1] = 0x49; // I
  bigBytes[2] = 0x46; // F
  bigBytes[3] = 0x38; // 8
  const savedBig = await saveMediaBlobToStore(
    'media-big-gif',
    bigBytes.buffer,
    { name: 'large-60fps.gif', type: 'image/gif' },
    storeMap
  );
  assert.equal(savedBig, true);

  const loadedBig = await loadMediaBlobFromStore('media-big-gif', storeMap);
  assert.ok(loadedBig);
  assert.equal(loadedBig.size, 400 * 1024);
  assert.equal(loadedBig.type, 'image/gif');
  assert.equal(new Uint8Array(loadedBig.buffer)[0], 0x47);

  // 2. Rejects files exceeding 30MB cap without allocating buffer
  const savedTooBig = await saveMediaBlobToStore(
    'media-huge',
    { size: MEDIA_IDB_MAX_FILE_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(1) },
    { name: 'huge.gif', type: 'image/gif' },
    storeMap
  );
  assert.equal(savedTooBig, false);

  // 3. Delete & orphan pruning preserve referenced IDs only
  await saveMediaBlobToStore('media-keep', new Uint8Array([1, 2, 3, 4]), { name: 'keep.gif' }, storeMap);
  await saveMediaBlobToStore('media-orphan', new Uint8Array([5, 6, 7, 8]), { name: 'orphan.gif' }, storeMap);
  const removed = await pruneOrphanMediaBlobs(['media-big-gif', 'media-keep'], storeMap);
  assert.equal(removed, 1);
  assert.equal(await loadMediaBlobFromStore('media-orphan', storeMap), null);
  assert.ok(await loadMediaBlobFromStore('media-keep', storeMap));
  await deleteMediaBlobFromStore('media-keep', storeMap);
  assert.equal(await loadMediaBlobFromStore('media-keep', storeMap), null);

  // 4. Hydration priority: IDB first (even when mediaDataUrl is empty), then dataUrl fallback, else missing
  const fakeAsset = {
    id: 'media-big-gif',
    name: 'large-60fps.gif',
    frameCount: 60,
    totalDurationSec: 2.0,
    width: 1,
    height: 1,
    frames: [{ width: 1, height: 1, rgba: new Uint8ClampedArray([255, 100, 50, 255]), durationSec: 1.0, startSec: 0 }],
  };
  const idbRes = await hydrateMediaAssetFromStore(
    { mediaId: 'media-big-gif', mediaName: 'large-60fps.gif', mediaDataUrl: '' },
    {
      storageOverride: storeMap,
      decodeBlob: async () => fakeAsset,
    }
  );
  assert.equal(idbRes.status, 'restored');
  assert.equal(idbRes.source, 'idb');
  assert.equal(idbRes.asset.frameCount, 60);

  const fallbackRes = await hydrateMediaAssetFromStore(
    { mediaId: 'media-legacy-small', mediaName: 'small.gif', mediaDataUrl: 'data:image/gif;base64,R0lGODlh' },
    {
      storageOverride: storeMap,
      decodeDataUrl: async () => ({
        ...fakeAsset,
        id: 'media-legacy-small',
        rawBuffer: new Uint8Array([9, 8, 7]).buffer,
        mimeType: 'image/gif',
      }),
    }
  );
  assert.equal(fallbackRes.status, 'restored');
  assert.equal(fallbackRes.source, 'dataUrl');

  const missingRes = await hydrateMediaAssetFromStore(
    { mediaId: 'media-missing-legacy', mediaName: 'gone.gif', mediaDataUrl: '' },
    { storageOverride: storeMap }
  );
  assert.equal(missingRes.status, 'missing');
  assert.equal(missingRes.asset, null);

  // 5. Engine marks missing media layer and clears state upon re-registration
  const missingLayerRes = await rgbSyncEngine.hydrateMediaLayer(
    { effectId: 'media', mediaId: 'media-missing-unit', mediaName: 'gone.gif', mediaDataUrl: '' },
    { storageOverride: storeMap }
  );
  assert.equal(missingLayerRes.status, 'missing');
  assert.equal(rgbSyncEngine.isMediaAssetMissing('media-missing-unit'), true);
  rgbSyncEngine.registerMediaAsset('media-missing-unit', { ...fakeAsset, id: 'media-missing-unit' });
  assert.equal(rgbSyncEngine.isMediaAssetMissing('media-missing-unit'), false);
  rgbSyncEngine.unregisterMediaAsset('media-missing-unit');

  // 6. Static UI integration & zero-emoji gate
  const wsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');
  const decSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/rgbMediaDecoder.js'), 'utf8');
  assert.ok(wsSrc.includes('saveMediaBlobToStore'), 'RgbSyncWorkspace.jsx must persist media blobs on import');
  assert.ok(wsSrc.includes('hydrateActiveMediaAssets'), 'RgbSyncWorkspace.jsx must hydrate media layers via engine');
  assert.ok(wsSrc.includes('data-testid="rgb-sync-media-missing-notice"'), 'Missing legacy GIF must render clear re-import notice');
  assert.ok(wsSrc.includes('旧版缓存缺失 · 请在右侧重新导入'), 'Canvas placeholder must show missing cache hint');
  assert.equal(/\p{Extended_Pictographic}/u.test(decSrc), false, 'rgbMediaDecoder.js must stay zero-emoji');
});

test('layer-show carousel crossfade, offline OFXFX1 share codes, and roadmap doc gates', async () => {
  const {
    normalizeLayerShowConfig,
    resolveLayerShowWeights,
    evaluateLayeredCanvasColorAt,
    encodeOfflineShareCode,
    decodeOfflineShareCode,
  } = await import('../../src/services/rgbSyncEngine.js');

  const norm = normalizeLayerShowConfig({ order: 'invalid', intervalSec: 1, transitionSec: 9 });
  assert.equal(norm.order, 'sequence');
  assert.equal(norm.intervalSec, 2);
  assert.equal(norm.transitionSec, 0.9);

  const layers = [
    {
      id: 'L1',
      name: 'Red Layer',
      visible: true,
      effectId: 'steady',
      colorMode: 'solid',
      colors: ['#FF0000'],
      brightness: 100,
      opacity: 100,
      rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
    },
    {
      id: 'L2',
      name: 'Blue Layer',
      visible: true,
      effectId: 'steady',
      colorMode: 'solid',
      colors: ['#0000FF'],
      brightness: 100,
      opacity: 100,
      rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
    },
    {
      id: 'L3',
      name: 'Green Layer',
      visible: true,
      effectId: 'steady',
      colorMode: 'solid',
      colors: ['#00FF00'],
      brightness: 100,
      opacity: 100,
      rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
    },
  ];

  // Disabled or single layer returns null
  assert.equal(resolveLayerShowWeights(layers, 0, { enabled: false }), null);
  assert.equal(resolveLayerShowWeights([layers[0]], 0, { enabled: true }), null);

  // Sequence steady hold & crossfade weights sum to 1
  const showCfg = { enabled: true, order: 'sequence', intervalSec: 8, transitionSec: 1.2, paused: false };
  const hold0 = resolveLayerShowWeights(layers, 1.0, showCfg);
  assert.equal(hold0.currentLayerId, 'L1');
  assert.equal(hold0.crossfading, false);
  assert.equal(hold0.weights.get('L1'), 1);

  const fade = resolveLayerShowWeights(layers, 7.4, showCfg);
  assert.equal(fade.currentLayerId, 'L1');
  assert.equal(fade.nextLayerId, 'L2');
  assert.equal(fade.crossfading, true);
  assert.ok(Math.abs(fade.weights.get('L1') + fade.weights.get('L2') - 1) < 1e-6);

  const hold2 = resolveLayerShowWeights(layers, 9.0, showCfg);
  assert.equal(hold2.currentLayerId, 'L2');

  // Shuffle mode is deterministic and covers all 3 layers in one cycle
  const shufCfg = { enabled: true, order: 'shuffle', intervalSec: 4, transitionSec: 0, paused: false };
  const sA = resolveLayerShowWeights(layers, 0.5, shufCfg);
  const sB = resolveLayerShowWeights(layers, 0.5, shufCfg);
  assert.equal(sA.currentLayerId, sB.currentLayerId);
  const seen = new Set([
    resolveLayerShowWeights(layers, 0.5, shufCfg).currentLayerId,
    resolveLayerShowWeights(layers, 4.5, shufCfg).currentLayerId,
    resolveLayerShowWeights(layers, 8.5, shufCfg).currentLayerId,
  ]);
  assert.equal(seen.size, 3);

  // Paused + manualOffset
  const paused0 = resolveLayerShowWeights(layers, 19.0, { ...showCfg, paused: true, manualOffset: 1 });
  assert.equal(paused0.currentLayerId, 'L2');
  assert.equal(paused0.crossfading, false);

  // evaluateLayeredCanvasColorAt switches cleanly without dark crossfade dip
  const evalCfg = { effectLayers: layers, layerShow: showCfg, layerVisibility: { effect: true }, effectLayerOpacity: 100 };
  const c1 = evaluateLayeredCanvasColorAt(0.5, 0.5, 1.0, evalCfg);
  assert.ok(c1[0] > 240 && c1[2] < 10);
  const cMid = evaluateLayeredCanvasColorAt(0.5, 0.5, 7.4, evalCfg);
  assert.ok(cMid[0] > 100 && cMid[2] > 100, `Crossfade midpoint must blend red+blue, got ${cMid}`);
  const c2 = evaluateLayeredCanvasColorAt(0.5, 0.5, 9.0, evalCfg);
  assert.ok(c2[2] > 240 && c2[0] < 10);

  // Offline share code encode/decode round-trip and script blocking
  const code = encodeOfflineShareCode({ name: '极光轮播', layerShow: showCfg, layers });
  assert.ok(code.startsWith('OFXFX1:'));
  const decoded = decodeOfflineShareCode(code);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.data.name, '极光轮播');
  assert.equal(decoded.data.layers.length, 3);
  assert.equal(decoded.data.layerShow.enabled, true);
  assert.equal(decodeOfflineShareCode('').ok, false);
  assert.equal(decodeOfflineShareCode('OFXFX1:!!!bad!!!').ok, false);
  assert.equal(decodeOfflineShareCode(JSON.stringify({ kind: 'script', code: 'alert(1)', layers })).ok, false);

  // Static UI & zero-emoji / brand-hygiene gates
  const wsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.equal(wsSrc.includes('灯光秀'), false, 'RgbSyncWorkspace must not contain competitor term 灯光秀');
  for (const marker of [
    'data-testid="rgb-sync-add-carousel-layer"',
    'data-testid="rgb-sync-layer-carousel-card"',
    'data-testid="rgb-sync-layer-carousel-toggle"',
    'data-testid="rgb-sync-add-carousel-item"',
    'data-testid="rgb-sync-canvas-carousel-btn"',
    'data-testid="rgb-sync-canvas-carousel-toggle"',
    'data-testid="rgb-sync-canvas-carousel-popover"',
    'data-testid="rgb-sync-share-code-bar"',
    'data-testid="rgb-sync-share-import-modal"',
    'resolveLayerCarouselState',
  ]) {
    assert.ok(wsSrc.includes(marker), `RgbSyncWorkspace missing ${marker}`);
  }
  const repoRoot = path.resolve(SRC_ROOT, '../..');
  const daemonDoc = fs.readFileSync(path.join(repoRoot, 'docs/NATIVE_DAEMON_ARCHITECTURE.md'), 'utf8');
  const roadmapDocPath = path.join(repoRoot, 'docs/RGB_SYNC_ECOSYSTEM_ROADMAP.md');
  const agentsPath = path.join(repoRoot, 'AGENTS.md');
  const brandTerms = [['lu', 'mo'].join(''), ['lu', 'mofx'].join(''), ['echo', 'rgb'].join('')];
  const brandRe = new RegExp(`\\b(${brandTerms.join('|')})\\b`, 'i');
  const docChecks = [
    ['NATIVE_DAEMON_ARCHITECTURE.md', daemonDoc],
  ];
  if (fs.existsSync(roadmapDocPath)) {
    const roadmapDoc = fs.readFileSync(roadmapDocPath, 'utf8');
    docChecks.push(['RGB_SYNC_ECOSYSTEM_ROADMAP.md', roadmapDoc]);
    assert.ok(roadmapDoc.includes('已立项待推进队列总览'));
  }
  if (fs.existsSync(agentsPath)) {
    docChecks.push(['AGENTS.md', fs.readFileSync(agentsPath, 'utf8')]);
  }
  for (const [label, txt] of docChecks) {
    assert.equal(/\p{Extended_Pictographic}/u.test(txt), false, `Emoji found in ${label}`);
    assert.equal(brandRe.test(txt), false, `Competitor name found in ${label}`);
  }
  assert.ok(daemonDoc.includes('openflux-daemon.exe'));
});

test('fixed-rect single-layer carousel and multi-canvas carousel scheduler', async () => {
  const {
    createDefaultEffectLayer,
    createDefaultCarouselItem,
    resolveLayerCarouselState,
    evaluateEffectLayerLocalColor,
    evaluateLayeredCanvasColorAt,
    encodeOfflineShareCode,
    decodeOfflineShareCode,
    normalizeCanvasCarouselConfig,
    resolveCanvasCarouselEligibleScenes,
    pickNextCanvasCarouselScene,
  } = await import('../../src/services/rgbSyncEngine.js');

  // 1. Single-layer carousel with variable per-item durations inside a fixed rect
  const carouselLayer = createDefaultEffectLayer({
    id: 'cl-1',
    name: '轮播图层 1',
    rect: { x: 0, y: 0, w: 0.5, h: 1, rotation: 0 },
    blendMode: 'normal',
    opacity: 100,
    carousel: {
      enabled: true,
      order: 'sequence',
      transitionSec: 1.0,
      paused: false,
      items: [
        createDefaultCarouselItem({ id: 'ci-1', effectId: 'steady', colorMode: 'solid', colors: ['#FF0000'], durationSec: 4 }),
        createDefaultCarouselItem({ id: 'ci-2', effectId: 'steady', colorMode: 'solid', colors: ['#0000FF'], durationSec: 6 }),
      ],
    },
  });
  const siblingLayer = createDefaultEffectLayer({
    id: 'sib-1',
    name: '固定绿层',
    rect: { x: 0.5, y: 0, w: 0.5, h: 1, rotation: 0 },
    blendMode: 'normal',
    opacity: 100,
    effectId: 'steady',
    colorMode: 'solid',
    colors: ['#00FF00'],
  });

  const s0 = resolveLayerCarouselState(carouselLayer, 1.0);
  assert.equal(s0.currentItem.id, 'ci-1');
  assert.equal(s0.crossfading, false);
  const cLeft0 = evaluateEffectLayerLocalColor(0.5, 0.5, 1.0, carouselLayer);
  assert.ok(cLeft0[0] > 240 && cLeft0[2] < 10);

  const sFade = resolveLayerCarouselState(carouselLayer, 3.5);
  assert.equal(sFade.currentItem.id, 'ci-1');
  assert.equal(sFade.nextItem.id, 'ci-2');
  assert.equal(sFade.crossfading, true);
  const cMid = evaluateEffectLayerLocalColor(0.5, 0.5, 3.5, carouselLayer);
  assert.ok(cMid[0] > 100 && cMid[2] > 100, `Expected smooth red->blue crossfade, got ${cMid}`);

  const s1 = resolveLayerCarouselState(carouselLayer, 5.0);
  assert.equal(s1.currentItem.id, 'ci-2');
  const cLeft1 = evaluateEffectLayerLocalColor(0.5, 0.5, 5.0, carouselLayer);
  assert.ok(cLeft1[2] > 240 && cLeft1[0] < 10);

  // Sibling layer stays 100% visible while carousel layer rotates independently
  const compositeCfg = { effectLayers: [carouselLayer, siblingLayer], layerVisibility: { effect: true }, effectLayerOpacity: 100 };
  const sibAt1 = evaluateLayeredCanvasColorAt(0.75, 0.5, 1.0, compositeCfg);
  const sibAt5 = evaluateLayeredCanvasColorAt(0.75, 0.5, 5.0, compositeCfg);
  assert.ok(sibAt1[1] > 240 && sibAt5[1] > 240, 'Sibling layer must never be hidden by single-layer carousel');

  // Share code preserves carousel items
  const share = encodeOfflineShareCode({ name: '固定框轮播', layers: [carouselLayer] });
  const dec = decodeOfflineShareCode(share);
  assert.equal(dec.ok, true);
  assert.equal(dec.data.layers[0].carousel.enabled, true);
  assert.equal(dec.data.layers[0].carousel.items.length, 2);
  assert.equal(dec.data.layers[0].carousel.items[0].durationSec, 4);
  assert.equal(dec.data.layers[0].carousel.items[1].durationSec, 6);

  // 2. Canvas carousel normalization, eligible scenes, sequence/shuffle picker, and transition blend
  const cc = normalizeCanvasCarouselConfig({ order: 'bad', intervalSec: 1, transitionSec: 99, sceneIds: ['a', 'a', 'b'] });
  assert.equal(cc.order, 'sequence');
  assert.equal(cc.intervalSec, 3);
  assert.equal(cc.transitionSec, 1.35);
  assert.deepEqual(cc.sceneIds, ['a', 'b']);

  const mockScenes = [
    { id: 'a', name: '画布 A' },
    { id: 'b', name: '画布 B' },
    { id: 'c', name: '画布 C' },
  ];
  assert.equal(resolveCanvasCarouselEligibleScenes(mockScenes, { sceneIds: [] }).length, 3);
  assert.equal(resolveCanvasCarouselEligibleScenes(mockScenes, { sceneIds: ['a', 'c'] }).length, 2);
  assert.equal(pickNextCanvasCarouselScene(mockScenes, 'a', { order: 'sequence', sceneIds: ['a', 'c'] }).id, 'c');
  assert.equal(pickNextCanvasCarouselScene(mockScenes, 'c', { order: 'sequence', sceneIds: ['a', 'c'] }).id, 'a');
  assert.equal(pickNextCanvasCarouselScene(mockScenes, 'a', { order: 'sequence', sceneIds: ['a'] }), null);
  const shufNext = pickNextCanvasCarouselScene(mockScenes, 'a', { order: 'shuffle', sceneIds: [] }, 0);
  assert.ok(shufNext && shufNext.id !== 'a');

  // Canvas transition blends outgoing red canvas with incoming blue canvas
  const outCfg = {
    effectLayers: [createDefaultEffectLayer({ effectId: 'steady', colorMode: 'solid', colors: ['#FF0000'], rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 }, blendMode: 'normal', opacity: 100 })],
    layerVisibility: { effect: true },
    effectLayerOpacity: 100,
  };
  const inCfg = {
    effectLayers: [createDefaultEffectLayer({ effectId: 'steady', colorMode: 'solid', colors: ['#0000FF'], rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 }, blendMode: 'normal', opacity: 100 })],
    layerVisibility: { effect: true },
    effectLayerOpacity: 100,
  };
  const mixed = evaluateLayeredCanvasColorAt(0.5, 0.5, 1.0, inCfg, {
    canvasTransition: { active: true, fromConfig: outCfg, weight: 0.5 },
  });
  assert.ok(mixed[0] > 110 && mixed[2] > 110, `Expected canvas crossfade blend, got ${mixed}`);
});

test('carousel layer ignores stale persisted layerShow.enabled and game guard throttles push FPS', async () => {
  const {
    createDefaultEffectLayer,
    createDefaultCarouselItem,
    evaluateLayeredCanvasColorAt,
    resolveEffectiveDevicePushFps,
    rgbSyncEngine,
  } = await import('../../src/services/rgbSyncEngine.js');

  // Even when stale localStorage had layerShow.enabled: true, a canvas containing a carousel layer
  // must NEVER let legacy layerShow hide the carousel layer or its siblings
  const carouselLayer = createDefaultEffectLayer({
    id: 'cl-guard',
    name: '轮播图层 1',
    rect: { x: 0, y: 0, w: 0.5, h: 1, rotation: 0 },
    blendMode: 'normal',
    opacity: 100,
    carousel: {
      enabled: true,
      order: 'sequence',
      transitionSec: 0,
      items: [
        createDefaultCarouselItem({ id: 'a', effectId: 'steady', colorMode: 'solid', colors: ['#FF0000'], durationSec: 8 }),
        createDefaultCarouselItem({ id: 'b', effectId: 'steady', colorMode: 'solid', colors: ['#0000FF'], durationSec: 8 }),
      ],
    },
  });
  const sibling = createDefaultEffectLayer({
    id: 'sib-guard',
    name: '绿层',
    rect: { x: 0.5, y: 0, w: 0.5, h: 1, rotation: 0 },
    blendMode: 'normal',
    opacity: 100,
    effectId: 'steady',
    colorMode: 'solid',
    colors: ['#00FF00'],
  });
  const staleCfg = {
    effectLayers: [carouselLayer, sibling],
    layerShow: { enabled: true, order: 'sequence', intervalSec: 4, transitionSec: 0, paused: false, manualOffset: 1 },
    layerVisibility: { effect: true },
    effectLayerOpacity: 100,
  };
  const left = evaluateLayeredCanvasColorAt(0.25, 0.5, 1.0, staleCfg);
  const right = evaluateLayeredCanvasColorAt(0.75, 0.5, 1.0, staleCfg);
  assert.ok(left[0] > 240, `Carousel layer must stay lit despite stale layerShow, got ${left}`);
  assert.ok(right[1] > 240, `Sibling layer must stay lit despite stale layerShow, got ${right}`);

  // Game guard low-overhead FPS clamping
  assert.equal(resolveEffectiveDevicePushFps(30, { active: false, lowOverhead: true }), 30);
  assert.equal(resolveEffectiveDevicePushFps(30, { active: true, lowOverhead: false }), 30);
  assert.equal(resolveEffectiveDevicePushFps(30, { active: true, lowOverhead: true }), 15);
  assert.equal(resolveEffectiveDevicePushFps(10, { active: true, lowOverhead: true }), 10);

  // setGameGuardState tracks pauseScreenCapture/lowOverhead without blocking in-app key lighting
  rgbSyncEngine.setGameGuardState({ active: true, pauseScreenCapture: true, lowOverhead: true, matchedExe: 'cs2.exe' });
  assert.equal(rgbSyncEngine._gameGuardState.pauseScreenCapture, true);
  assert.equal(rgbSyncEngine._gameGuardState.lowOverhead, true);
  const beforeRipples = rgbSyncEngine._ripples.length;
  rgbSyncEngine.triggerKeyEffect(0.5, 0.5);
  assert.equal(rgbSyncEngine._ripples.length, beforeRipples + 1);
  rgbSyncEngine._ripples = [];
  rgbSyncEngine.setGameGuardState({ active: false, pauseScreenCapture: false, lowOverhead: false, matchedExe: '' });
});

test('keyTrigger supports rotated canvas region transform and keyPosition physical key mapping', () => {
  // 1. Physical KeyboardEvent.code maps to expected keyboard corners and center
  const esc = resolveKeyCodeToNormalizedPoint('Escape');
  const del = resolveKeyCodeToNormalizedPoint('Delete');
  const f12 = resolveKeyCodeToNormalizedPoint('F12');
  const lCtrl = resolveKeyCodeToNormalizedPoint('ControlLeft');
  const rCtrl = resolveKeyCodeToNormalizedPoint('ControlRight');
  const rArrow = resolveKeyCodeToNormalizedPoint('ArrowRight');
  const space = resolveKeyCodeToNormalizedPoint('Space');
  assert.ok(esc && esc[0] < 0.15 && esc[1] < 0.2, `Escape should map top-left, got ${esc}`);
  assert.ok(del && del[0] > 0.8 && del[1] < 0.2, `Delete should map top-right, got ${del}`);
  assert.ok(f12 && f12[0] > 0.8 && f12[1] < 0.2, `F12 should map top-right, got ${f12}`);
  assert.ok(lCtrl && lCtrl[0] < 0.15 && lCtrl[1] > 0.8, `ControlLeft should map bottom-left, got ${lCtrl}`);
  assert.ok(rCtrl && rCtrl[0] > 0.75 && rCtrl[1] > 0.8, `ControlRight should map bottom-right, got ${rCtrl}`);
  assert.ok(rArrow && rArrow[0] > 0.85 && rArrow[1] > 0.8, `ArrowRight should map bottom-right, got ${rArrow}`);
  assert.ok(space && space[0] > 0.3 && space[0] < 0.6 && space[1] > 0.8, `Space should map bottom-center, got ${space}`);

  // 2. normalizeKeyTriggerConfig preserves keyPosition and normalizes rotation to [-180, 180]
  const kt = normalizeKeyTriggerConfig({
    originMode: 'keyPosition',
    scopeMode: 'region',
    region: { x: 0.2, y: 0.2, w: 0.6, h: 0.2, rotation: 270 },
  });
  assert.equal(kt.originMode, 'keyPosition');
  assert.equal(kt.region.rotation, -90);

  // 3. keyPosition projects correctly into a 90-degree rotated region
  const ktRot90 = normalizeKeyTriggerConfig({
    originMode: 'keyPosition',
    scopeMode: 'region',
    region: { x: 0.2, y: 0.4, w: 0.6, h: 0.2, rotation: 90 },
  });
  const escWorld = resolveKeyTriggerPoint(ktRot90, null, null, Math.random, 'Escape');
  const rCtrlWorld = resolveKeyTriggerPoint(ktRot90, null, null, Math.random, 'ControlRight');
  // Center is (0.5, 0.5). Rotating local-top-left (-dx, -dy) by +90deg moves it toward top-right (+, -)
  assert.ok(escWorld[0] > 0.5 && escWorld[1] < 0.5, `Rotated Escape should move to upper-right half, got ${escWorld}`);
  assert.ok(rCtrlWorld[0] < 0.5 && rCtrlWorld[1] > 0.5, `Rotated ControlRight should move to lower-left half, got ${rCtrlWorld}`);

  // 4. keyPosition in global mode maps onto fallbackKeyboardRect
  const ktGlobal = normalizeKeyTriggerConfig({ originMode: 'keyPosition', scopeMode: 'global' });
  const kbRect = { x: 0.1, y: 0.5, w: 0.5, h: 0.3, rotation: 0 };
  const gEsc = resolveKeyTriggerPoint(ktGlobal, null, null, Math.random, 'Escape', kbRect);
  assert.ok(gEsc[0] < 0.2 && gEsc[1] < 0.6, `Global Escape should project near keyboard top-left, got ${gEsc}`);

  // 5. clampPointToRotatedRect keeps exact axis-aligned behavior when rotation=0 and clamps inside rotated box
  assert.deepEqual(clampPointToRotatedRect(0.9, 0.9, { x: 0.1, y: 0.2, w: 0.4, h: 0.5, rotation: 0 }), [0.5, 0.7]);
  const clamped = clampPointToRotatedRect(0.95, 0.5, { x: 0.2, y: 0.4, w: 0.6, h: 0.2, rotation: 90 });
  // Rotated 90deg box has horizontal half-extent = 0.1 -> max x = 0.6
  assert.ok(Math.abs(clamped[0] - 0.6) < 1e-4 && Math.abs(clamped[1] - 0.5) < 1e-4, `Expected [0.6, 0.5], got ${clamped}`);

  // 6. Rotated region clipping in applyInteractiveOverlay lights vertical axis and blocks horizontal axis
  const emptyCfg = { effectLayers: [] };
  const rotRipple = {
    x: 0.5,
    y: 0.5,
    bornAt: 0,
    style: 'ghost',
    colorMode: 'solid',
    colors: ['#22D3EE'],
    rgb: [34, 211, 238],
    attackSec: 0.04,
    releaseSec: 1.0,
    speed: 1.0,
    radius: 150,
    scopeMode: 'region',
    region: { x: 0.2, y: 0.4, w: 0.6, h: 0.2, rotation: 90 },
  };
  const insideVertical = evaluateLayeredCanvasColorAt(0.5, 0.35, 0.2, emptyCfg, { ripples: [rotRipple] });
  const outsideHorizontal = evaluateLayeredCanvasColorAt(0.32, 0.5, 0.2, emptyCfg, { ripples: [rotRipple] });
  assert.ok(insideVertical[2] > 40, `Inside 90-deg rotated region must light up, got ${insideVertical}`);
  assert.deepEqual(outsideHorizontal, [0, 0, 0], `Outside 90-deg rotated region must stay dark, got ${outsideHorizontal}`);

  // 7. Static UI assertions on RgbSyncWorkspace.jsx
  const wsPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/components/RgbSyncWorkspace.jsx');
  const wsSrc = fs.readFileSync(wsPath, 'utf8');
  assert.ok(wsSrc.includes("'keyPosition'") && wsSrc.includes('跟随键位'), 'UI must expose keyPosition 跟随键位 option');
  assert.ok(wsSrc.includes('keyTriggerRegion'), 'UI must support keyTriggerRegion canvas selection');
  assert.ok(wsSrc.includes('updateKeyTriggerRegionTransient'), 'UI must drag/resize/rotate cyan box via transient updater');
  assert.ok(wsSrc.includes('rgb-sync-key-region-select-canvas'), 'UI must provide button to focus cyan box on main canvas');
  assert.equal(/\blumo(fx)?\b|\bechorgb\b/i.test(wsSrc), false, 'UI must not mention closed-source competitors');
});

test('idle power clock dial, wireless sleep throttle, and canvas carousel music sync / countdown work cleanly', async () => {
  const {
    evaluateIdleClockColorAt,
    isDeviceWirelessLike,
    normalizeCanvasCarouselConfig,
    normalizeIdlePowerConfig,
    resolveDelayedAudioSample,
    resolveDeviceIdleBehavior,
    resolveIdlePowerState,
    sampleDeviceMatrixFrame,
    shouldCanvasCarouselAdvance,
  } = await import('../../src/services/rgbSyncEngine.js');

  // 1. Idle power config normalization and state transitions
  const idleCfg = normalizeIdlePowerConfig({
    enabled: true,
    idleMinutes: 5,
    action: 'clock',
    wiredKeepAwake: true,
    pauseIdleOnAudio: true,
    dimBrightnessPct: 20,
  });
  assert.equal(idleCfg.idleMinutes, 5);
  assert.equal(idleCfg.action, 'clock');
  assert.equal(resolveIdlePowerState(idleCfg, 120).active, false);
  assert.equal(resolveIdlePowerState(idleCfg, 305, { audioActive: true }).reason, 'audio-active');
  assert.equal(resolveIdlePowerState(idleCfg, 305).active, true);
  assert.equal(resolveIdlePowerState({ ...idleCfg, enabled: false }, 10, { preview: true }).reason, 'preview');

  // 2. Wireless vs wired device behavior
  const wiredDev = { name: 'GT 75', protocolLabel: 'USB Wired', category: 'keyboard', matrix: { rows: 1, cols: 4, keyCount: 4 } };
  const wirelessDev = { name: 'Wireless KB', hasBattery: true, category: 'keyboard', matrix: { rows: 1, cols: 4, keyCount: 4 } };
  assert.equal(isDeviceWirelessLike(wiredDev), false);
  assert.equal(isDeviceWirelessLike(wirelessDev), true);

  const timeoutSleep = resolveIdlePowerState({ ...idleCfg, action: 'sleep-off' }, 600);
  assert.equal(resolveDeviceIdleBehavior(wiredDev, timeoutSleep, idleCfg).mode, 'normal');
  assert.equal(resolveDeviceIdleBehavior(wirelessDev, timeoutSleep, idleCfg).mode, 'sleep-off');
  assert.equal(
    resolveDeviceIdleBehavior(wiredDev, { active: true, action: 'sleep-off', reason: 'preview' }, idleCfg).mode,
    'sleep-off'
  );

  // 3. sampleDeviceMatrixFrame returns zeroed LEDs on wireless sleep-off
  const sleepFrame = sampleDeviceMatrixFrame(wirelessDev, 1.0, {
    effectLayers: [],
    sceneLighting: { idlePower: { ...idleCfg, action: 'sleep-off' } },
  }, { idleState: timeoutSleep });
  assert.equal(sleepFrame.every((v) => v === 0), true, 'sleep-off frame must be completely dark');

  // 4. Deterministic elliptical clock dial hands (12:00:00 lights top center brighter than bottom)
  const noon = new Date(2026, 0, 1, 12, 0, 0, 0);
  const topPx = evaluateIdleClockColorAt(0.5, 0.25, noon, idleCfg);
  const botPx = evaluateIdleClockColorAt(0.5, 0.85, noon, idleCfg);
  assert.ok(topPx[0] + topPx[1] + topPx[2] > botPx[0] + botPx[1] + botPx[2] + 80, `12:00 clock should light top hand: top=${topPx} bot=${botPx}`);

  // 5. Canvas carousel waitForAudio, beatAdvance, and audioDelayMs ring buffer
  const cc = normalizeCanvasCarouselConfig({
    enabled: true,
    intervalSec: 10,
    waitForAudio: true,
    beatAdvance: true,
    audioDelayMs: 250,
  });
  assert.equal(cc.audioDelayMs, 250);
  assert.equal(shouldCanvasCarouselAdvance(cc, 15000, { audioActive: false }).waitingForAudio, true);
  assert.equal(shouldCanvasCarouselAdvance(cc, 15000, { audioActive: true }).reason, 'interval');
  assert.equal(shouldCanvasCarouselAdvance(cc, 5000, { audioActive: true, beatPulse: 0.85 }).reason, 'beat');
  assert.equal(shouldCanvasCarouselAdvance(cc, 1000, { audioActive: true, beatPulse: 0.95 }).advance, false);

  const ring = [
    { atMs: 1000, beat: 0.1 },
    { atMs: 1200, beat: 0.8 },
    { atMs: 1400, beat: 0.2 },
  ];
  assert.equal(resolveDelayedAudioSample(ring, 1400, 200).beat, 0.8);
  assert.equal(resolveDelayedAudioSample(ring, 1400, 0).beat, 0.2);

  // 6. IPC & UI static wiring checks
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const mainSrc = fs.readFileSync(path.join(rootDir, 'electron/main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(rootDir, 'electron/preload.js'), 'utf8');
  const wsSrc = fs.readFileSync(path.join(rootDir, 'src/components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.ok(mainSrc.includes("system:get-idle-time") && mainSrc.includes('getSystemIdleTime'));
  assert.ok(preloadSrc.includes('getSystemIdleTime'));
  assert.ok(wsSrc.includes('rgb-sync-idle-power-card'));
  assert.ok(wsSrc.includes('rgb-sync-carousel-countdown-btn'));
  assert.ok(wsSrc.includes('waitForAudio') && wsSrc.includes('beatAdvance') && wsSrc.includes('audioDelayMs'));
  assert.equal(wsSrc.includes('灯光秀'), false, 'UI must not use legacy 灯光秀 label');
});

test('native daemon Phase 3 screen capture decodes RGB frames, feeds screen effect, and honors game guard', async () => {
  const { decodeBase64RgbToRgbaFrame, evaluateLayeredCanvasColorAt, rgbSyncEngine } = await import(
    '../../src/services/rgbSyncEngine.js'
  );

  // 1. Pure Base64 RGB -> RGBA decoding
  const b64 = Buffer.from([255, 0, 0, 0, 255, 0]).toString('base64');
  const frame = decodeBase64RgbToRgbaFrame(b64, 2, 1);
  assert.ok(frame);
  assert.equal(frame.width, 2);
  assert.equal(frame.height, 1);
  assert.deepEqual(Array.from(frame.data), [255, 0, 0, 255, 0, 255, 0, 255]);
  assert.equal(decodeBase64RgbToRgbaFrame('', 2, 1), null);
  assert.equal(decodeBase64RgbToRgbaFrame(b64, 4, 4), null);

  // 2. ingestNativeScreenFrame updates live screenFrame & respects Game Guard pauseScreenCapture
  rgbSyncEngine.setGameGuardState({ active: true, pauseScreenCapture: true, lowOverhead: true, matchedExe: 'cs2.exe' });
  assert.equal(rgbSyncEngine.ingestNativeScreenFrame({ backend: 'dxgi', width: 2, height: 1, rgbBase64: b64 }), false);

  rgbSyncEngine.setGameGuardState({ active: true, pauseScreenCapture: false, lowOverhead: true, matchedExe: 'cs2.exe' });
  assert.equal(rgbSyncEngine.ingestNativeScreenFrame({ backend: 'dxgi', width: 2, height: 1, rgbBase64: b64 }), true);
  assert.equal(rgbSyncEngine._screenEngineBackend, 'native-dxgi');

  const sampled = evaluateLayeredCanvasColorAt(
    0.1,
    0.5,
    1.0,
    { effectLayers: [{ id: 's', effectId: 'screen', rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 }, blendMode: 'normal', opacity: 100, brightness: 100, screenZone: 'custom', screenCrop: { x: 0, y: 0, w: 1, h: 1 } }] },
    { screenFrame: rgbSyncEngine._screenFrame }
  );
  assert.ok(sampled[0] > 180 && sampled[1] < 80, `Left screen sample should reflect red pixel, got ${sampled}`);

  rgbSyncEngine.setGameGuardState({ active: false, pauseScreenCapture: false, lowOverhead: false, matchedExe: '' });
  rgbSyncEngine.stopRealScreenCapture();

  // 3. Static wiring checks across daemon, Electron IPC, and crop preview
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const screenRs = fs.readFileSync(path.join(rootDir, 'native/openflux-daemon/src/screen.rs'), 'utf8');
  const daemonMgr = fs.readFileSync(path.join(rootDir, 'electron/nativeDaemonManager.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(rootDir, 'electron/main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(rootDir, 'electron/preload.js'), 'utf8');
  const cropSrc = fs.readFileSync(path.join(rootDir, 'src/components/ScreenCropSelector.jsx'), 'utf8');
  assert.ok(screenRs.includes('DuplicateOutput') && screenRs.includes('StretchBlt'));
  assert.ok(daemonMgr.includes('screen.frame') && daemonMgr.includes('startScreenCapture'));
  assert.ok(mainSrc.includes('native-daemon:screen-start') && mainSrc.includes('displayIndex'));
  assert.ok(preloadSrc.includes('nativeDaemonScreenStart') && preloadSrc.includes('onNativeDaemonScreenFrame'));
  assert.ok(cropSrc.includes('rgb-sync-screen-backend-badge') && cropSrc.includes('getScreenFrame'));
});

test('native daemon Phase 4 headless lighting handoff wires sleep lifecycle and IPC', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const lightingRs = fs.readFileSync(path.join(rootDir, 'native/openflux-daemon/src/lighting.rs'), 'utf8');
  const daemonMgr = fs.readFileSync(path.join(rootDir, 'electron/nativeDaemonManager.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(rootDir, 'electron/main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(rootDir, 'electron/preload.js'), 'utf8');
  const engineSrc = fs.readFileSync(path.join(rootDir, 'src/services/rgbSyncEngine.js'), 'utf8');

  assert.ok(lightingRs.includes('SocketAddr::from(([127, 0, 0, 1], port))'), 'lighting.rs must restrict OpenRGB TCP to loopback');
  assert.ok(daemonMgr.includes('setHeadlessLighting') && daemonMgr.includes('if (!proc) return'), 'setHeadlessLighting must not spawn idle daemon');
  assert.ok(mainSrc.includes('setHeadlessLighting?.(true)') && mainSrc.includes('setHeadlessLighting?.(false)'));
  assert.ok(preloadSrc.includes('nativeDaemonLightingConfigure') && preloadSrc.includes('nativeDaemonLightingSetHeadless'));
  assert.ok(engineSrc.includes('_syncNativeHeadlessLightingConfig'));
});

test('ETS2/ATS official scs-sdk-plugin HTTP telemetry normalizes driving signals and renders overlays', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { normalizeEts2TelemetryPayload, ETS2_DEFAULT_PORT } = req('../../electron/gameLinkManager.js');
  const { OFFICIAL_GAME_CATALOG, evaluateLayeredCanvasColorAt } = await import('../../src/services/rgbSyncEngine.js');

  assert.equal(ETS2_DEFAULT_PORT, 25555);
  assert.ok(OFFICIAL_GAME_CATALOG.some((g) => g.id === 'ets2'));
  assert.equal(normalizeEts2TelemetryPayload({ game: { connected: false }, truck: {} }), null);

  const state = normalizeEts2TelemetryPayload({
    game: { connected: true },
    truck: {
      speed: 84.4,
      engineRpm: 1500,
      engineRpmMax: 2500,
      blinkerLeftOn: true,
      blinkerRightOn: false,
      lightsBrakeOn: true,
      fuel: 40,
      fuelCapacity: 400,
      fuelWarningOn: false,
      wearEngine: 0.08,
      cruiseControlOn: true,
    },
  });
  assert.equal(state.game, 'ets2');
  assert.equal(state.speedKmh, 84);
  assert.equal(state.rpmRatio, 0.6);
  assert.equal(state.blinkerLeft, true);
  assert.equal(state.brake, true);
  assert.equal(state.lowFuel, true);

  // Brake light turns bottom edge red
  const brakePx = evaluateLayeredCanvasColorAt(0.5, 0.9, 0.2, { effectLayers: [] }, { gameState: state });
  assert.ok(brakePx[0] > 170 && brakePx[1] < 80, `ETS2 brake light should glow red, got ${brakePx}`);

  // Left blinker pulses amber on left edge when sin(timeSec * 8) > 0
  const blinkPx = evaluateLayeredCanvasColorAt(0.05, 0.5, 0.2, { effectLayers: [] }, { gameState: state });
  assert.ok(blinkPx[0] > 180 && blinkPx[1] > 100, `ETS2 left blinker should glow amber, got ${blinkPx}`);
});
