import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  GAME_REACTIVE_PRESETS,
  getGameBadgeMeta,
  rgbSyncEngine,
  sampleDeviceMatrixFrame,
} from '../../src/services/rgbSyncEngine.js';
import { applyCompiledRgbSyncRecipe } from '../../src/services/aiLightingBridge.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '../../..');

test('applyCompiledRgbSyncRecipe backfills valid rect for layers missing rect (prevents black screen)', () => {
  const prevLayers = rgbSyncEngine.getSnapshot().config.effectLayers;
  try {
    const res = applyCompiledRgbSyncRecipe(
      {
        name: 'missing-rect-test',
        layers: [
          {
            name: 'no-rect-layer',
            effectId: 'steady',
            colorMode: 'solid',
            colors: ['#F97316'],
            blendMode: 'normal',
            opacity: 100,
            brightness: 80,
            speed: 2,
          },
        ],
      },
      'replace'
    );
    assert.equal(res.layerCount, 1);
    const saved = rgbSyncEngine.getSnapshot().config.effectLayers[0];
    assert.ok(saved.rect && Number.isFinite(saved.rect.x) && saved.rect.w > 0 && saved.rect.h > 0);
  } finally {
    rgbSyncEngine.updateConfig({ effectLayers: prevLayers });
  }

  for (const preset of GAME_REACTIVE_PRESETS) {
    assert.ok(preset.badgeColor, `preset ${preset.id} must define badgeColor`);
    for (const l of preset.layers) {
      assert.ok(l.rect && Number.isFinite(l.rect.x) && l.rect.w > 0 && l.rect.h > 0);
    }
  }
  assert.equal(getGameBadgeMeta('cs2').color, '#F97316');
});

test('official game telemetry renders in device-local coordinates only on bound keyboard', () => {
  const blueBgConfig = {
    effectLayers: [
      {
        id: 'bg-blue',
        effectId: 'steady',
        colorMode: 'solid',
        colors: ['#0044FF'],
        blendMode: 'normal',
        opacity: 100,
        brightness: 100,
        speed: 3,
        visible: true,
        rect: { x: 0, y: 0, w: 1, h: 1, rotation: 0 },
      },
    ],
    gameLinkBindings: rgbSyncEngine.getSnapshot().config.gameLinkBindings,
  };

  // Device A sits at bottom-right of canvas (worldV ~ 0.8), yet bound CS2 HP bar must still appear on row 1 (localV <= 0.24)
  const devBound = {
    id: 'kb-bound-cs2',
    deviceKey: 'kb-bound-cs2',
    category: 'keyboard',
    layoutKey: '75',
    boundGameIds: ['cs2'],
    rect: { x: 0.45, y: 0.55, w: 0.45, h: 0.35, rotation: 0 },
  };
  const devUnbound = {
    id: 'kb-unbound',
    deviceKey: 'kb-unbound',
    category: 'keyboard',
    layoutKey: '75',
    boundGameIds: [],
    rect: { x: 0.05, y: 0.05, w: 0.45, h: 0.35, rotation: 0 },
  };

  const cs2State = { game: 'cs2', hp: 100, dead: false };
  const frameBound = sampleDeviceMatrixFrame(devBound, 0.2, blueBgConfig, { gameState: cs2State });
  const frameUnbound = sampleDeviceMatrixFrame(devUnbound, 0.2, blueBgConfig, { gameState: cs2State });

  // Key 0 (Esc, top-left row 1) on bound keyboard should turn CS2 HP green (#22C55E)
  assert.ok(
    frameBound[1] > 170 && frameBound[2] < 120,
    `bound keyboard row 1 must show CS2 green HP bar, got [${frameBound[0]},${frameBound[1]},${frameBound[2]}]`
  );
  // Key 0 on unbound keyboard must remain pure blue background
  assert.ok(
    frameUnbound[2] > 200 && frameUnbound[0] < 30,
    `unbound keyboard must stay unaffected blue, got [${frameUnbound[0]},${frameUnbound[1]},${frameUnbound[2]}]`
  );
});

test('device-bound safe game layer renders locally without modifying global effect layers', () => {
  const beforeLayerCount = rgbSyncEngine.getSnapshot().config.effectLayers.length;
  const devId = 'test-dev-black-myth';

  try {
    const blackMyth = GAME_REACTIVE_PRESETS.find((p) => p.id === 'black-myth');
    const bindRes = rgbSyncEngine.bindDeviceGameLinkage(devId, {
      safeGame: {
        id: blackMyth.id,
        label: blackMyth.label,
        color: '#D97706',
        mode: 'hybrid',
        layers: [
          {
            name: 'local-amber',
            effectId: 'steady',
            colorMode: 'solid',
            colors: ['#F59E0B'],
            blendMode: 'normal',
            opacity: 100,
            brightness: 100,
            speed: 2,
          },
        ],
      },
    });
    assert.equal(bindRes.ok, true);
    assert.equal(
      rgbSyncEngine.getSnapshot().config.effectLayers.length,
      beforeLayerCount,
      'binding safe game to device must not overwrite global canvas layers'
    );

    const pref = rgbSyncEngine.getLiveConfig().devicePrefs[devId];
    const frame = sampleDeviceMatrixFrame(
      { id: devId, category: 'keyboard', layoutKey: '75', boundSafeGame: pref.boundSafeGame },
      0.1,
      { effectLayers: [{ id: 'g', effectId: 'steady', colorMode: 'solid', colors: ['#0044FF'], blendMode: 'normal', opacity: 100, brightness: 100, rect: { x: 0, y: 0, w: 1, h: 1 } }] },
      {}
    );
    assert.ok(frame[0] > 200 && frame[2] < 40, `safe game amber should cover device, got [${frame[0]},${frame[1]},${frame[2]}]`);
  } finally {
    rgbSyncEngine.unbindAllDeviceGames(devId);
  }
});

test('GIF top overlay and game linkage top layer are strictly mutually exclusive per device', () => {
  const devId = 'test-dev-mutex';
  try {
    rgbSyncEngine.updateDevicePref(devId, { gifOverlayEnabled: true });
    assert.equal(rgbSyncEngine.getLiveConfig().devicePrefs[devId].gifOverlayEnabled, true);

    const bindRes = rgbSyncEngine.bindDeviceGameLinkage(devId, { gameId: 'cs2', enabled: true });
    assert.equal(bindRes.clearedGifOverlay, true);
    const afterBind = rgbSyncEngine.getLiveConfig().devicePrefs[devId];
    assert.equal(afterBind.gifOverlayEnabled, false);
    assert.deepEqual(afterBind.boundGameIds, ['cs2']);

    // Turning GIF overlay back on must clear bound games
    rgbSyncEngine.updateDevicePref(devId, { gifOverlayEnabled: true });
    const afterGif = rgbSyncEngine.getLiveConfig().devicePrefs[devId];
    assert.equal(afterGif.gifOverlayEnabled, true);
    assert.deepEqual(afterGif.boundGameIds, []);
    assert.equal(afterGif.boundSafeGame, null);
  } finally {
    rgbSyncEngine.unbindAllDeviceGames(devId);
    rgbSyncEngine.updateDevicePref(devId, { gifOverlayEnabled: false });
  }
});

test('GameLinkagePanel and RgbSyncWorkspace enforce zero-emoji hygiene and floating badge wiring', () => {
  const files = [
    'source/src/components/GameLinkagePanel.jsx',
    'source/src/components/RgbSyncWorkspace.jsx',
    'source/src/services/rgbSyncEngine.js',
    'source/src/services/aiLightingBridge.js',
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), `${rel} must contain zero emojis`);
  }
  const ws = fs.readFileSync(path.join(ROOT_DIR, 'source/src/components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.ok(ws.includes('drawFloatingDeviceGameBadges'));
  assert.ok(ws.includes('device-game-badge-'));
  assert.ok(
    ws.includes("React.lazy(() => retryImport(() => import('./GameLinkagePanel.jsx')))") ||
      ws.includes("React.lazy(() => import('./GameLinkagePanel.jsx'))")
  );
  assert.ok(ws.includes('rgb-sync-game-linkage-plugin-gate'));
});

test('feat-game-linkage is packaged as an optional RGB Sync sub-plugin with clean teardown', async () => {
  const { default: featGameLinkageModule, PLANNED_OPEN_GAME_PROTOCOLS } = await import(
    '../../src/modules/feat-game-linkage/index.js'
  );
  const { BUILTIN_MODULES, OPTIONAL_STORE_MODULES } = await import('../../src/modules/index.js');

  assert.equal(featGameLinkageModule.manifest.id, 'feat-game-linkage');
  assert.equal(featGameLinkageModule.manifest.parentExtensionId, 'feat-rgb-sync');
  assert.equal(BUILTIN_MODULES.some((m) => m.manifest.id === 'feat-game-linkage'), false);
  assert.equal(OPTIONAL_STORE_MODULES.some((m) => m.manifest.id === 'feat-game-linkage'), true);
  assert.ok(PLANNED_OPEN_GAME_PROTOCOLS.some((p) => p.id === 'minecraft'));
  assert.ok(PLANNED_OPEN_GAME_PROTOCOLS.some((p) => p.id === 'ets2-ats'));
  assert.ok(PLANNED_OPEN_GAME_PROTOCOLS.some((p) => p.id === 'elite-dangerous'));

  const devId = 'test-dev-subplugin-gate';
  try {
    rgbSyncEngine.bindDeviceGameLinkage(devId, { gameId: 'cs2', enabled: true });
    const cleanup = featGameLinkageModule.activate();
    assert.equal(typeof cleanup, 'function');
    assert.equal(rgbSyncEngine.isGameLinkagePluginEnabled(), true);
    rgbSyncEngine.startGameDemo('cs2');
    assert.equal(rgbSyncEngine.getRuntimeContext().gameState?.game, 'cs2');

    // Disabling sub-plugin stops demo, hides badges, and skips game overlay
    cleanup();
    assert.equal(rgbSyncEngine.isGameLinkagePluginEnabled(), false);
    assert.equal(rgbSyncEngine.getRuntimeContext().gameState, null);
    assert.equal(rgbSyncEngine.getRuntimeContext().gameLinkagePluginEnabled, false);
    const frame = sampleDeviceMatrixFrame(
      { id: devId, category: 'keyboard', layoutKey: '75', boundGameIds: ['cs2'] },
      0.2,
      { effectLayers: [{ id: 'g', effectId: 'steady', colorMode: 'solid', colors: ['#0044FF'], blendMode: 'normal', opacity: 100, brightness: 100, rect: { x: 0, y: 0, w: 1, h: 1 } }] },
      rgbSyncEngine.getRuntimeContext()
    );
    assert.ok(frame[2] > 200 && frame[0] < 30, 'disabled sub-plugin must skip local game overlay');
  } finally {
    rgbSyncEngine.unbindAllDeviceGames(devId);
    rgbSyncEngine.setGameLinkagePluginEnabled(false);
  }
});
