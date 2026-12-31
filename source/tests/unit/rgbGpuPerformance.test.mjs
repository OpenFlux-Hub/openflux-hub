import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AI_SINGLE_LAYER_RECIPES,
  VALID_PROCEDURAL_PRIMITIVE_TYPES,
  compileProceduralSpec,
  evaluateProceduralSpecAt,
  prepareProceduralFrame,
} from '../../src/services/proceduralEffectEngine.js';
import {
  BUILTIN_FRAGMENT_SHADER,
  FULLSCREEN_VERTEX_SHADER,
  GPU_PALETTE_TEX_H,
  GPU_PALETTE_TEX_W,
  GPU_SUPPORTED_BUILTIN_EFFECTS,
  PROCEDURAL_FRAGMENT_SHADER,
  RgbGpuLayerRenderer,
  canRenderLayerOnGpu,
  packProceduralGpuParams,
} from '../../src/services/rgbGpuRenderer.js';
import {
  hexToRgb,
  rgbSyncEngine,
  sampleDeviceMatrixFrame,
} from '../../src/services/rgbSyncEngine.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '../../..');

test('compileProceduralSpec caches by reference and evaluates all 10 primitives cleanly', () => {
  const allTenSpec = {
    version: 1,
    background: { color: '#050816', color2: '#111827', angle: 120 },
    primitives: VALID_PROCEDURAL_PRIMITIVE_TYPES.map((type, idx) => ({
      type,
      colors: ['#00E5FF', '#A855F7', '#F43F5E'],
      blend: idx % 4 === 0 ? 'screen' : idx % 4 === 1 ? 'add' : idx % 4 === 2 ? 'max' : 'alpha',
      opacity: 0.85,
      cx: 0.2 + (idx % 5) * 0.15,
      cy: 0.35 + (idx >= 5 ? 0.3 : 0),
      size: 0.28,
      thickness: 0.12,
      speed: 1.0,
      freq: 2.0,
      angle: idx * 18,
      phase: idx * 0.4,
      count: type === 'sparkle' ? 6 : 3,
      softness: 0.55,
      orbitRadius: 0.08,
      orbitSpeed: 0.5,
      audioMod: idx % 2 === 0 ? 'bass' : 'beat',
      audioAmount: 0.5,
    })),
    post: { gamma: 1.1, contrast: 1.15, exposure: 1.05, saturation: 1.1, vignette: 0.25 },
  };

  const c1 = compileProceduralSpec(allTenSpec);
  const c2 = compileProceduralSpec(allTenSpec);
  assert.equal(c1, c2, 'WeakMap cache must return identical compiled instance');
  assert.equal(c1.primCount, 10);

  const runtime = {
    audioBands: [0.8, 0.7, 0.5, 0.4, 0.3, 0.2, 0.6, 0.7],
    beatStrength: 0.65,
  };
  const f1 = prepareProceduralFrame(allTenSpec, 1.25, runtime);
  const f2 = prepareProceduralFrame(allTenSpec, 1.25, runtime);
  assert.equal(f1, f2, 'prepareProceduralFrame must hit single-frame cache');

  for (const [u, v] of [[0, 0], [0.25, 0.5], [0.5, 0.5], [0.75, 0.3], [1, 1]]) {
    const rgb = evaluateProceduralSpecAt(u, v, 1.25, allTenSpec, runtime);
    assert.equal(rgb.length, 3);
    for (const ch of rgb) {
      assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255, `invalid channel value: ${ch}`);
    }
  }
});

test('5-layer ai-procedural sampling on 81-key keyboard meets performance budget', () => {
  const procLayers = AI_SINGLE_LAYER_RECIPES.slice(0, 3).map((item, idx) => ({
    id: `perf-proc-${idx}`,
    name: item.label,
    effectId: 'ai-procedural',
    proceduralSpec: item.recipe.layer.proceduralSpec,
    blendMode: 'screen',
    opacity: 90,
    brightness: 100,
    speed: 3,
    visible: true,
    rect: { x: 0.05 + idx * 0.06, y: 0.08, w: 0.72, h: 0.76, rotation: idx * 5 },
  }));

  const config = {
    effectLayers: [
      ...procLayers,
      {
        id: 'perf-steady',
        effectId: 'steady',
        colorMode: 'multi',
        colors: ['#06B6D4', '#3B82F6', '#8B5CF6'],
        blendMode: 'screen',
        opacity: 85,
        brightness: 100,
        speed: 3,
        visible: true,
        rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
      },
      {
        id: 'perf-aurora',
        effectId: 'aurora',
        colorMode: 'multi',
        colors: ['#10B981', '#22D3EE', '#A855F7'],
        blendMode: 'screen',
        opacity: 80,
        brightness: 100,
        speed: 3,
        visible: true,
        rect: { x: 0.1, y: 0.1, w: 0.8, h: 0.8, rotation: -4 },
      },
    ],
    layerVisibility: { backdrop: true, effect: true, devices: true },
    effectLayerOpacity: 100,
  };

  const device = {
    id: 'mock-gt75-perf',
    name: 'MCHOSE GT 75',
    brand: 'MCHOSE',
    category: 'keyboard',
    layoutKey: '75',
    includeSideLights: true,
    sideLightCount: 20,
    spaceLedCount: 5,
    rect: { x: 0.25, y: 0.25, w: 0.5, h: 0.45, rotation: 0 },
  };
  const runtime = {
    audioBands: [0.6, 0.7, 0.5, 0.4, 0.3, 0.5, 0.4, 0.3],
    beatStrength: 0.5,
  };

  // Warmup
  sampleDeviceMatrixFrame(device, 0.5, config, runtime);

  const runs = 10;
  const start = performance.now();
  let lastFrame = null;
  for (let i = 0; i < runs; i += 1) {
    lastFrame = sampleDeviceMatrixFrame(device, 0.6 + i * 0.04, config, runtime);
  }
  const avgMs = (performance.now() - start) / runs;
  assert.ok(lastFrame instanceof Uint8Array && lastFrame.length > 0);
  assert.ok(avgMs < 25, `5-layer 81-key sampling too slow: ${avgMs.toFixed(2)}ms/frame`);
});

test('packProceduralGpuParams and GLSL shaders follow WebGL1/ANGLE rules', () => {
  const recipe = AI_SINGLE_LAYER_RECIPES[0].recipe.layer.proceduralSpec;
  const packed = packProceduralGpuParams(
    recipe,
    1.5,
    { audioBands: [0.5, 0.6, 0.4, 0.3], beatStrength: 0.4 },
    { flipX: true, flipY: false, brightness: 80, saturation: 110 }
  );

  assert.equal(packed.primCount, recipe.primitives.length);
  assert.equal(packed.paletteBytes.length, GPU_PALETTE_TEX_W * GPU_PALETTE_TEX_H * 4);
  assert.equal(packed.layerFlags[0], 1);
  assert.equal(packed.layerFlags[1], 0);
  assert.ok(Math.abs(packed.layerFlags[2] - 0.8) < 1e-6);
  assert.ok(Math.abs(packed.layerFlags[3] - 1.1) < 1e-6);
  assert.equal(packed.paletteBytes[3], 255);

  for (const src of [FULLSCREEN_VERTEX_SHADER, PROCEDURAL_FRAGMENT_SHADER, BUILTIN_FRAGMENT_SHADER]) {
    assert.ok(src.includes('void main()'));
    assert.ok(!/\beval\b|\bnew Function\b/i.test(src));
  }
  for (const type of VALID_PROCEDURAL_PRIMITIVE_TYPES) {
    assert.ok(
      PROCEDURAL_FRAGMENT_SHADER.includes(`// ${type}`),
      `PROCEDURAL_FRAGMENT_SHADER missing primitive branch comment for ${type}`
    );
  }
  // WebGL1 constant loop bounds check
  assert.ok(PROCEDURAL_FRAGMENT_SHADER.includes('for (int i = 0; i < 12; i++)'));
  assert.ok(PROCEDURAL_FRAGMENT_SHADER.includes('for (int k = 0; k < 6; k++)'));
  assert.ok(PROCEDURAL_FRAGMENT_SHADER.includes('for (int k = 0; k < 16; k++)'));

  // Headless Node fallback check
  const renderer = new RgbGpuLayerRenderer();
  assert.equal(renderer.isAvailable(), false);
  assert.deepEqual(renderer.getBackendInfo(), { active: false, backend: 'cpu', renderer: '' });
  assert.equal(renderer.renderLayer({ effectId: 'aurora' }, 1.0), null);
  renderer.dispose();
});

test('canRenderLayerOnGpu routes procedural & builtin effects to GPU and complex sources to CPU', () => {
  assert.equal(canRenderLayerOnGpu({ effectId: 'ai-procedural', visible: true }), true);
  for (const id of GPU_SUPPORTED_BUILTIN_EFFECTS) {
    assert.equal(canRenderLayerOnGpu({ effectId: id, visible: true }), true, `${id} should be GPU supported`);
  }
  for (const id of ['music', 'screen', 'media', 'custom-shader', 'time-cycle']) {
    assert.equal(canRenderLayerOnGpu({ effectId: id, visible: true }), false, `${id} should stay on CPU`);
  }
  assert.equal(canRenderLayerOnGpu({ effectId: 'aurora', visible: false }), false);
});

test('transient rect updates emit zero React notifications until commitTransientLayout', () => {
  const prevCfg = rgbSyncEngine.getLiveConfig();
  const firstLayer = prevCfg.effectLayers?.[0];
  assert.ok(firstLayer, 'default scene must have at least one effect layer');

  const origLayerRect = { ...firstLayer.rect };
  let emitCount = 0;
  const unsub = rgbSyncEngine.subscribe(() => {
    emitCount += 1;
  });

  try {
    rgbSyncEngine.updateEffectLayerRectTransient(firstLayer.id, { x: 0.33, y: 0.27 });
    rgbSyncEngine.updateDeviceRectTransient('mock-dev-transient', { x: 0.4, y: 0.5, w: 0.3, h: 0.2, rotation: 12 });

    assert.equal(emitCount, 0, 'transient drag updates must not trigger subscribe emits');
    const live = rgbSyncEngine.getLiveConfig();
    const updatedLayer = live.effectLayers.find((l) => l.id === firstLayer.id);
    assert.equal(updatedLayer.rect.x, 0.33);
    assert.equal(updatedLayer.rect.y, 0.27);
    assert.equal(live.devicePrefs['mock-dev-transient'].rect.rotation, 12);

    rgbSyncEngine.commitTransientLayout();
    assert.equal(emitCount, 1, 'commitTransientLayout must trigger exactly one emit');
  } finally {
    // Restore original layer rect and clean temporary device pref
    rgbSyncEngine.updateEffectLayerRectTransient(firstLayer.id, origLayerRect);
    rgbSyncEngine.commitTransientLayout();
    unsub();
  }
});

test('hexToRgb cache returns accurate values and gpu renderer respects zero-emoji hygiene', () => {
  assert.deepEqual(hexToRgb('#FF00AA'), [255, 0, 170]);
  assert.deepEqual(hexToRgb('#0f8'), [0, 255, 136]);
  assert.equal(hexToRgb('#FF00AA'), hexToRgb('#FF00AA'));

  const gpuSrc = fs.readFileSync(path.join(ROOT_DIR, 'source/src/services/rgbGpuRenderer.js'), 'utf8');
  const procSrc = fs.readFileSync(path.join(ROOT_DIR, 'source/src/services/proceduralEffectEngine.js'), 'utf8');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(gpuSrc), 'rgbGpuRenderer.js must contain zero emojis');
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(procSrc), 'proceduralEffectEngine.js must contain zero emojis');
});
