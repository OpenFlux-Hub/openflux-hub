import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearDeviceGifOverlaySource,
  getDeviceGifOverlayMeta,
  sampleDeviceGifOverlayFrame,
  setDeviceGifOverlaySource,
} from '../../src/modules/feat-gif-lighting/index.js';
import {
  DEFAULT_GIF_OVERLAY_OPTIONS,
  compositeGifTopOverlay,
  normalizeGifOverlayOptions,
  rgbSyncEngine,
  sampleDeviceMatrixFrame,
} from '../../src/services/rgbSyncEngine.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '../../..');

test('compositeGifTopOverlay keeps blank keys transparent and protects multi-LED spacebar', () => {
  const keyCount = 5;
  const sideCount = 2;
  const base = new Uint8Array([
    10, 20, 30,
    40, 50, 60,
    70, 80, 90,   // spacebar key idx 2
    100, 110, 120,
    130, 140, 150,
    200, 210, 220, // side LED 0
    230, 240, 250, // side LED 1
  ]);
  base.subLedFrame = new Uint8Array([
    1, 2, 3,
    4, 5, 6,
    7, 8, 9,
    10, 11, 12,
    13, 14, 15,
  ]);
  base.spaceLedIndices = [10, 11, 12, 13, 14];

  // Case A: only key 1 painted red; spacebar (idx 2) left blank (0,0,0)
  const gifA = new Uint8Array(keyCount * 3);
  gifA[3] = 244;
  gifA[4] = 63;
  gifA[5] = 94;

  const outA = compositeGifTopOverlay(base, gifA, keyCount, 2);
  assert.deepEqual([...outA.slice(0, 3)], [10, 20, 30], 'blank key 0 must pass through RGB Sync background');
  assert.deepEqual([...outA.slice(3, 6)], [244, 63, 94], 'painted key 1 must override top layer');
  assert.deepEqual([...outA.slice(6, 9)], [70, 80, 90], 'blank spacebar keeps base color');
  assert.deepEqual([...outA.subLedFrame], [...base.subLedFrame], 'blank spacebar preserves all 5 sub-LEDs');
  assert.deepEqual([...outA.slice(15, 21)], [200, 210, 220, 230, 240, 250], 'side LEDs remain untouched');

  // Case B: spacebar painted cyan (0, 229, 255)
  const gifB = new Uint8Array(keyCount * 3);
  gifB[6] = 0;
  gifB[7] = 229;
  gifB[8] = 255;

  const outB = compositeGifTopOverlay(base, gifB, keyCount, 2);
  assert.deepEqual([...outB.slice(6, 9)], [0, 229, 255]);
  assert.deepEqual(
    [...outB.subLedFrame],
    [0, 229, 255, 0, 229, 255, 0, 229, 255, 0, 229, 255, 0, 229, 255],
    'painted spacebar must propagate color to all 5 sub-LEDs'
  );
  assert.deepEqual([...outB.spaceLedIndices], [10, 11, 12, 13, 14]);

  // Case C: per-bead GIF subLedFrame paints ONLY S1 (red) and S5 (blue), leaving S2..S4 blank -> pass through RGB Sync gradient!
  const gifC = new Uint8Array(keyCount * 3);
  gifC[6] = 255; // spacebar summary lit
  gifC.subLedFrame = new Uint8Array([
    255, 0, 0,   // S1 red
    0, 0, 0,     // S2 blank
    0, 0, 0,     // S3 blank
    0, 0, 0,     // S4 blank
    0, 0, 255,   // S5 blue
  ]);
  const outC = compositeGifTopOverlay(base, gifC, keyCount, 2);
  assert.deepEqual([...outC.subLedFrame.slice(0, 3)], [255, 0, 0], 'S1 overridden by GIF red');
  assert.deepEqual([...outC.subLedFrame.slice(3, 6)], [4, 5, 6], 'S2 passes through base');
  assert.deepEqual([...outC.subLedFrame.slice(6, 9)], [7, 8, 9], 'S3 passes through base');
  assert.deepEqual([...outC.subLedFrame.slice(9, 12)], [10, 11, 12], 'S4 passes through base');
  assert.deepEqual([...outC.subLedFrame.slice(12, 15)], [0, 0, 255], 'S5 overridden by GIF blue');
});

test('setDeviceGifOverlaySource integrates with sampleDeviceMatrixFrame and respects plugin gate', () => {
  const testKey = 'test:mchose-gt75-gif-blend';
  const keyCount = 81;
  const heartFrame = new Uint8Array(keyCount * 3);
  // Paint key index 5 pure rose red; leave rest blank (0,0,0)
  heartFrame[5 * 3] = 255;
  heartFrame[5 * 3 + 1] = 20;
  heartFrame[5 * 3 + 2] = 100;

  try {
    setDeviceGifOverlaySource(testKey, {
      frames: [heartFrame],
      fps: 10,
      brightness: 100,
      loop: true,
      assetLabel: '爱心置顶测试',
      presetId: 'custom',
      keyCount,
    });

    const meta = getDeviceGifOverlayMeta(testKey);
    assert.equal(meta.hasCustom, true);
    assert.equal(meta.assetLabel, '爱心置顶测试');
    assert.equal(meta.frameCount, 1);

    const sampled = sampleDeviceGifOverlayFrame(testKey, 0.2, keyCount);
    assert.deepEqual([...sampled.slice(5 * 3, 5 * 3 + 3)], [255, 20, 100]);
    assert.deepEqual([...sampled.slice(0, 3)], [0, 0, 0]);

    const config = {
      effectLayers: [
        {
          id: 'bg-blue',
          effectId: 'steady',
          colorMode: 'solid',
          colors: ['#0066FF'],
          blendMode: 'normal',
          opacity: 100,
          brightness: 100,
          speed: 3,
          visible: true,
          rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
        },
      ],
      layerVisibility: { backdrop: true, effect: true, devices: true },
      effectLayerOpacity: 100,
    };

    const dev = {
      id: testKey,
      deviceKey: testKey,
      name: 'MCHOSE GT 75',
      brand: 'MCHOSE',
      category: 'keyboard',
      layoutKey: '75',
      includeSideLights: true,
      sideLightCount: 20,
      spaceLedCount: 5,
      gifOverlayEnabled: true,
      rect: { x: 0.2, y: 0.2, w: 0.6, h: 0.5, rotation: 0 },
    };

    // Plugin enabled -> key 5 overridden by heart red, key 0 keeps blue background
    const blended = sampleDeviceMatrixFrame(dev, 0.2, config, { gifPluginEnabled: true });
    assert.deepEqual([...blended.slice(5 * 3, 5 * 3 + 3)], [255, 20, 100]);
    assert.ok(blended[2] > 180 && blended[0] < 30, 'blank key 0 should show blue RGB Sync background');

    // Plugin disabled -> GIF overlay ignored completely
    const disabledFrame = sampleDeviceMatrixFrame(dev, 0.2, config, { gifPluginEnabled: false });
    assert.ok(disabledFrame[5 * 3 + 2] > 180 && disabledFrame[5 * 3] < 30, 'disabled plugin must ignore GIF overlay');

    rgbSyncEngine.setGifPluginEnabled(false);
    assert.equal(rgbSyncEngine.isGifPluginEnabled(), false);
    rgbSyncEngine.setGifPluginEnabled(true);
    assert.equal(rgbSyncEngine.isGifPluginEnabled(), true);
  } finally {
    clearDeviceGifOverlaySource(testKey);
    rgbSyncEngine.setGifPluginEnabled(false);
  }
});

test('compositeGifTopOverlay supports blend modes, blank-layer strategies, dark matte threshold, invert mask, and spacebar mode', () => {
  const keyCount = 3;
  // Base RGB Sync frame: warm orange/blue/white
  const base = new Uint8Array([
    100, 100, 100, // key 0 (blank)
    100, 50, 200,  // key 1 (painted)
    80, 120, 160,  // key 2 (spacebar)
  ]);
  base.subLedFrame = new Uint8Array([
    10, 20, 30,
    40, 50, 60,
    70, 80, 90,
    100, 110, 120,
    130, 140, 150,
  ]);
  base.spaceLedIndices = [10, 11, 12, 13, 14];

  const gif = new Uint8Array([
    12, 10, 14,    // key 0: near-black gray (should be treated as blank when threshold=20)
    200, 100, 50,  // key 1: painted
    0, 200, 255,   // key 2: spacebar painted
  ]);

  // Screen blend @ 50% opacity + dim-rgb-sync + blankThreshold=20
  const screened = compositeGifTopOverlay(base, gif, keyCount, 2, {
    blendMode: 'screen',
    opacity: 50,
    blankLayerMode: 'dim-rgb-sync',
    bgBrightness: 100,
    blankThreshold: 20,
  });
  // key 0 treated as blank & dimmed (100 * 0.38 = 38)
  assert.deepEqual([...screened.slice(0, 3)], [38, 38, 38]);
  // key 1 blended over dimmed base (dst != raw base, brighter than dimmed base)
  assert.ok(screened[3] > 38 && screened[3] < 220);

  // Lighten blend
  const lightened = compositeGifTopOverlay(base, gif, keyCount, 2, {
    blendMode: 'lighten',
    opacity: 100,
    blankLayerMode: 'rgb-sync',
    blankThreshold: 20,
  });
  assert.deepEqual([...lightened.slice(3, 6)], [200, 100, 200]);

  // Multiply blend
  const multiplied = compositeGifTopOverlay(base, gif, keyCount, 2, {
    blendMode: 'multiply',
    opacity: 100,
    blankLayerMode: 'rgb-sync',
  });
  assert.deepEqual([...multiplied.slice(3, 6)], [78, 20, 39]);

  // Overlay blend
  const overlayed = compositeGifTopOverlay(base, gif, keyCount, 2, {
    blendMode: 'overlay',
    opacity: 100,
    blankLayerMode: 'rgb-sync',
  });
  assert.ok(overlayed[3] > 100 && overlayed[4] < 60);

  // Black blank layer mode
  const blackBg = compositeGifTopOverlay(base, gif, keyCount, 2, {
    blankLayerMode: 'black',
    blankThreshold: 20,
  });
  assert.deepEqual([...blackBg.slice(0, 3)], [0, 0, 0]);
  assert.deepEqual([...blackBg.slice(3, 6)], [200, 100, 50]);

  // Custom color blank layer mode
  const customBg = compositeGifTopOverlay(base, gif, keyCount, 2, {
    blankLayerMode: 'custom-color',
    blankColor: '#102030',
    blankThreshold: 20,
  });
  assert.deepEqual([...customBg.slice(0, 3)], [0x10, 0x20, 0x30]);

  // Invert cutout mask reveals RGB Sync ONLY on painted keys
  const inverted = compositeGifTopOverlay(base, gif, keyCount, 2, {
    invertMask: true,
    blankThreshold: 20,
    opacity: 100,
  });
  assert.deepEqual([...inverted.slice(0, 3)], [0, 0, 0]);
  assert.deepEqual([...inverted.slice(3, 6)], [100, 50, 200]);

  // Spacebar keep-bg preserves all 5 sub-LEDs even when spacebar key is painted
  const keepSpace = compositeGifTopOverlay(base, gif, keyCount, 2, {
    spacebarMode: 'keep-bg',
    blankLayerMode: 'rgb-sync',
    bgBrightness: 100,
  });
  assert.deepEqual([...keepSpace.subLedFrame], [...base.subLedFrame]);

  // Normalization clamps invalid inputs cleanly
  const norm = normalizeGifOverlayOptions({
    blendMode: 'bogus',
    opacity: 2,
    blankThreshold: 999,
    playbackRate: 9,
    blankColor: 'invalid',
  });
  assert.equal(norm.blendMode, DEFAULT_GIF_OVERLAY_OPTIONS.blendMode);
  assert.equal(norm.opacity, 10);
  assert.equal(norm.blankThreshold, 60);
  assert.equal(norm.playbackRate, 3.0);
  assert.equal(norm.blankColor, DEFAULT_GIF_OVERLAY_OPTIONS.blankColor);

  // updateDevicePref merges & normalizes gifOverlayOptions
  const devId = 'unit-test-gif-opts-dev';
  rgbSyncEngine.updateDevicePref(devId, {
    gifOverlayOptions: { blendMode: 'screen', opacity: 65, blankLayerMode: 'dim-rgb-sync' },
  });
  const saved = rgbSyncEngine.getLiveConfig().devicePrefs[devId].gifOverlayOptions;
  assert.equal(saved.blendMode, 'screen');
  assert.equal(saved.opacity, 65);
  assert.equal(saved.blankLayerMode, 'dim-rgb-sync');
  rgbSyncEngine.updateDevicePref(devId, {
    gifOverlayOptions: { ...DEFAULT_GIF_OVERLAY_OPTIONS },
  });
});

test('RGB Sync and GIF panel enforce zero-emoji hygiene and plugin-gated rendering', () => {
  const files = [
    'source/src/modules/feat-gif-lighting/index.js',
    'source/src/modules/feat-gif-lighting/GifLightingPanel.jsx',
    'source/src/components/RgbSyncWorkspace.jsx',
    'source/src/services/rgbSyncEngine.js',
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), `${rel} must contain zero emojis`);
  }
  const rgbWs = fs.readFileSync(path.join(ROOT_DIR, 'source/src/components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.ok(rgbWs.includes('data-testid="rgb-sync-gif-tab-panel"'));
  assert.ok(rgbWs.includes('data-testid="rgb-sync-gif-select-prompt"'), 'GIF tab must gate controls until a keyboard is selected');
  assert.ok(!rgbWs.includes('selectedGifDeviceId'), 'GIF tab must bind directly to canvas/bottom-tray selection');
  assert.ok(!rgbWs.includes('目标键盘'), 'Duplicate target keyboard selector must be removed from GIF tab');
  assert.ok(rgbWs.includes('gif-overlay-blend-'));
  assert.ok(rgbWs.includes('gif-overlay-blank-mode-'));
  assert.ok(rgbWs.includes('data-testid="gif-overlay-invert-mask-toggle"'));
  assert.ok(rgbWs.includes('device-gif-overlay-toggle-'));
  assert.ok(rgbWs.includes('device-gif-edit-btn-'));
  assert.ok(!rgbWs.includes('GIF 置顶: '), 'Bottom device cards must not render legacy GIF toggle button');

  const gifPanel = fs.readFileSync(path.join(ROOT_DIR, 'source/src/modules/feat-gif-lighting/GifLightingPanel.jsx'), 'utf8');
  assert.ok(gifPanel.includes('gif-rgb-sync-blend-bar'), 'RGB Sync blend bar must live in top control row');
  assert.ok(gifPanel.includes('gif-rgb-sync-blend-toggle'));
  assert.ok(gifPanel.includes('gif-open-rgb-sync-btn'));
  assert.ok(gifPanel.includes('__openfluxPendingRgbSyncTarget'));
  assert.ok(gifPanel.includes('setDeviceGifOverlaySource'));
  assert.ok(rgbWs.includes('__openfluxPendingRgbSyncTarget'), 'RgbSyncWorkspace must consume pending GIF tab deep link');
  assert.ok(gifPanel.indexOf('gif-rgb-sync-blend-bar') < gifPanel.indexOf('gif-stream-toggle-btn'), 'Blend bar must appear in top header row before action buttons');
});
