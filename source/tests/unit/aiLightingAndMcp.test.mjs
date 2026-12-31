import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import {
  AI_GIF_KEYFRAME_RECIPES,
  AI_RGB_SYNC_RECIPES,
  AI_SINGLE_LAYER_RECIPES,
  MAX_AI_GIF_FRAMES,
  VALID_EFFECT_IDS,
  buildGifKeyframeAiPrompt,
  buildRgbSyncAiPrompt,
  buildRgbSyncLayerAiPrompt,
  extractJsonFromAiReply,
  resolveKeyIndexMap,
  validateAndCompileGifKeyframeRecipe,
  validateAndCompileRgbSyncLayerRecipe,
  validateAndCompileRgbSyncRecipe,
} from '../../src/services/aiLightingRecipe.js';
import {
  VALID_PROCEDURAL_PRIMITIVE_TYPES,
  evaluateProceduralSpecAt,
  normalizeProceduralSpec,
} from '../../src/services/proceduralEffectEngine.js';
import {
  applyCompiledRgbSyncRecipe,
  executeAiLightingTool,
} from '../../src/services/aiLightingBridge.js';
import { rgbSyncEngine } from '../../src/services/rgbSyncEngine.js';
import { capabilityBus } from '../../src/shell/CapabilityBus.js';
import { getPresetPhysicalLayout } from '../../src/modules/feat-gif-lighting/layoutGeometry.js';

const require = createRequire(import.meta.url);
const {
  AI_MCP_TOOLS,
  buildAiMcpSetupPrompt,
  buildMcpVendorConfigs,
  createAiControlBridge,
} = require('../../electron/aiControlBridge.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');
const REPO_ROOT = path.resolve(__dirname, '../../..');

test('extractJsonFromAiReply handles fenced code blocks, surrounding prose, BOM, and errors', () => {
  const fenced = extractJsonFromAiReply('\uFEFF好的，这是配方：\n```json\n{"kind":"rgb-sync-scene","layers":[]}\n```\n请查收。');
  assert.equal(fenced.ok, true);
  assert.equal(fenced.data.kind, 'rgb-sync-scene');

  const raw = extractJsonFromAiReply('prefix {"a":1,"nested":{"b":"}"}} suffix');
  assert.equal(raw.ok, true);
  assert.deepEqual(raw.data, { a: 1, nested: { b: '}' } });

  assert.equal(extractJsonFromAiReply('no json here').ok, false);
  assert.equal(extractJsonFromAiReply('{bad json').ok, false);
});

test('validateAndCompileRgbSyncRecipe validates OpenFlux FX v1 and blocks JS scripts', () => {
  for (const sample of AI_RGB_SYNC_RECIPES) {
    const res = validateAndCompileRgbSyncRecipe(sample.recipe);
    assert.equal(res.ok, true, `Sample ${sample.id} must validate: ${res.errors.join('; ')}`);
    assert.ok(res.recipe.layers.length >= 2);
  }

  const bad = validateAndCompileRgbSyncRecipe({
    kind: 'rgb-sync-scene',
    layers: [{ effectId: 'not-real', blendMode: 'bad', colors: ['#XYZ'] }],
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 1);

  const scriptPayload = validateAndCompileRgbSyncRecipe({
    kind: 'script',
    meta: { name: 'Unsafe Script' },
    code: 'function render(ctx,out){out.set(0,1,0,0);}',
  });
  assert.equal(scriptPayload.ok, false);
  assert.ok(scriptPayload.errors[0].includes('禁止执行任意 JS 脚本'));
});

test('validateAndCompileGifKeyframeRecipe supports fill, ASCII grid, key aliases, indices, and tweenSteps across 65%/75% layouts', () => {
  const layout65 = getPresetPhysicalLayout('ansi65');
  const layout75 = getPresetPhysicalLayout('ansi75');
  assert.ok(layout65?.keys?.length > 0 && layout75?.keys?.length > 0);

  for (const sample of AI_GIF_KEYFRAME_RECIPES) {
    const res = validateAndCompileGifKeyframeRecipe(sample.recipe, layout75);
    assert.equal(res.ok, true, `GIF sample ${sample.id} must validate: ${res.errors.join('; ')}`);
    assert.ok(res.asset.frames.length >= 4 && res.asset.frames.length <= MAX_AI_GIF_FRAMES);
    assert.equal(res.asset.frames[0].length, layout75.keys.length * 3);
  }

  const labelMap = resolveKeyIndexMap(layout65);
  assert.ok((labelMap.get('SPACE') || labelMap.get('SPC') || []).length >= 1);

  const custom = validateAndCompileGifKeyframeRecipe(
    {
      kind: 'gif-keyframe-animation',
      meta: { name: '测试补间' },
      fps: 12,
      loop: false,
      tweenSteps: 1,
      frames: [
        { fill: '#000000', keys: { ESC: '#FF0000' }, indices: { 1: '#00FF00' } },
        { fill: '#000000', keys: { ESC: '#0000FF' }, indices: { 1: '#00FF00' } },
      ],
    },
    layout65
  );
  assert.equal(custom.ok, true);
  assert.equal(custom.asset.frames.length, 3); // frame0 + 1 tween + frame1
  const escIdx = (labelMap.get('ESC') || [])[0];
  assert.equal(custom.asset.frames[0][escIdx * 3], 255);
  assert.ok(custom.asset.frames[1][escIdx * 3] >= 126 && custom.asset.frames[1][escIdx * 3] <= 129);
  assert.ok(custom.asset.frames[1][escIdx * 3 + 2] >= 126 && custom.asset.frames[1][escIdx * 3 + 2] <= 129);
  assert.equal(custom.asset.frames[0][1 * 3 + 1], 255);
});

test('Prompt builders inject current keyboard layout labels and contain zero emojis', () => {
  const layout75 = getPresetPhysicalLayout('ansi75');
  const rgbPrompt = buildRgbSyncAiPrompt('冰川赛博');
  const layerPrompt = buildRgbSyncLayerAiPrompt('双轨极光波纹');
  const gifPrompt = buildGifKeyframeAiPrompt('像素心跳', layout75);

  assert.equal(VALID_EFFECT_IDS.length, 27);
  assert.ok(VALID_EFFECT_IDS.includes('ai-procedural'));
  assert.ok(rgbPrompt.includes('冰川赛博') && rgbPrompt.includes('rgb-sync-scene') && rgbPrompt.includes('ai-procedural'));
  assert.ok(layerPrompt.includes('双轨极光波纹') && layerPrompt.includes('rgb-sync-layer') && layerPrompt.includes('create_custom_layer_effect'));
  for (const primType of VALID_PROCEDURAL_PRIMITIVE_TYPES) {
    assert.ok(layerPrompt.includes(`\`${primType}\``), `Layer prompt missing primitive ${primType}`);
  }
  assert.ok(gifPrompt.includes('像素心跳') && gifPrompt.includes(`${layout75.keys.length} 键`));
  assert.equal(/\p{Extended_Pictographic}/u.test(rgbPrompt), false);
  assert.equal(/\p{Extended_Pictographic}/u.test(layerPrompt), false);
  assert.equal(/\p{Extended_Pictographic}/u.test(gifPrompt), false);
});

test('proceduralEffectEngine validates specs, blocks unsafe code, evaluates all 10 primitives deterministically, and reacts to audio', () => {
  assert.equal(VALID_PROCEDURAL_PRIMITIVE_TYPES.length, 10);

  // Reject unsafe code / script payloads
  assert.equal(normalizeProceduralSpec({ primitives: [{ type: 'wave', note: 'eval(1)' }] }).ok, false);
  assert.equal(normalizeProceduralSpec({ code: 'function render(){}', primitives: [{ type: 'wave' }] }).ok, false);
  assert.equal(normalizeProceduralSpec({ primitives: [] }).ok, false);
  assert.equal(normalizeProceduralSpec({ primitives: [{ type: 'unknown-shape' }] }).ok, false);
  assert.equal(normalizeProceduralSpec({ background: { color: 'red' }, primitives: [{ type: 'wave' }] }).ok, false);

  // Evaluate every primitive type deterministically
  for (const type of VALID_PROCEDURAL_PRIMITIVE_TYPES) {
    const norm = normalizeProceduralSpec({
      background: { color: '#040814', color2: '#0B1633', angle: 90 },
      primitives: [
        {
          type,
          colors: ['#00E5FF', '#A855F7', '#F472B6'],
          blend: 'screen',
          opacity: 0.9,
          size: 0.42,
          thickness: 0.14,
          freq: 2.0,
          speed: 1.0,
          count: 4,
          orbitRadius: type === 'orb' ? 0.2 : 0,
          audioMod: 'bass',
          audioAmount: 0.8,
        },
      ],
      post: { exposure: 1.05, contrast: 1.05, saturation: 1.1, gamma: 1.0, vignette: 0.1 },
    });
    assert.equal(norm.ok, true, `Primitive ${type} must normalize: ${norm.errors.join('; ')}`);
    const a = evaluateProceduralSpecAt(0.45, 0.5, 1.25, norm.spec);
    const b = evaluateProceduralSpecAt(0.45, 0.5, 1.25, norm.spec);
    assert.deepEqual(a, b, `Primitive ${type} must be deterministic`);
    assert.equal(a.length, 3);
    assert.ok(a.every((c) => Number.isInteger(c) && c >= 0 && c <= 255));
  }

  // Audio modulation increases brightness vs silence
  const audioSpec = normalizeProceduralSpec({
    background: { color: '#000000' },
    primitives: [{ type: 'orb', colors: ['#FFFFFF'], blend: 'add', opacity: 0.5, size: 0.2, audioMod: 'bass', audioAmount: 1.4 }],
  }).spec;
  const silent = evaluateProceduralSpecAt(0.5, 0.5, 0, audioSpec, { audioBands: [0, 0, 0, 0, 0, 0, 0, 0] });
  const loud = evaluateProceduralSpecAt(0.5, 0.5, 0, audioSpec, { audioBands: [1, 1, 1, 1, 0, 0, 0, 0] });
  assert.ok(loud[0] > silent[0], `Expected audio boost (${loud[0]} > ${silent[0]})`);
});

test('Single-layer recipe compilation, delegation, add/update-active application, and MCP tool dispatch', async () => {
  assert.equal(AI_SINGLE_LAYER_RECIPES.length, 4);
  for (const sample of AI_SINGLE_LAYER_RECIPES) {
    const res1 = validateAndCompileRgbSyncLayerRecipe(sample.recipe);
    assert.equal(res1.ok, true, `Single-layer sample ${sample.id} failed: ${res1.errors.join('; ')}`);
    assert.equal(res1.recipe.kind, 'rgb-sync-layer');
    assert.equal(res1.recipe.layer.effectId, 'ai-procedural');
    assert.ok(res1.recipe.layer.proceduralSpec.primitives.length >= 3);

    // Auto-delegation from validateAndCompileRgbSyncRecipe
    const res2 = validateAndCompileRgbSyncRecipe(JSON.stringify(sample.recipe));
    assert.equal(res2.ok, true);
    assert.equal(res2.recipe.kind, 'rgb-sync-layer');
  }

  // Flat shape support + v5 layer fields
  const flat = validateAndCompileRgbSyncLayerRecipe({
    kind: 'rgb-sync-layer',
    name: '扁平测试层',
    effectId: 'ai-procedural',
    flipX: true,
    reverseTime: true,
    saturation: 130,
    musicProfile: 'intense',
    musicStereoSplit: true,
    proceduralSpec: { primitives: [{ type: 'wave', colors: ['#00E5FF', '#3B82F6'] }] },
  });
  assert.equal(flat.ok, true);
  assert.equal(flat.recipe.layer.flipX, true);
  assert.equal(flat.recipe.layer.reverseTime, true);
  assert.equal(flat.recipe.layer.saturation, 130);
  assert.equal(flat.recipe.layer.musicProfile, 'intense');
  assert.equal(flat.recipe.layer.musicStereoSplit, true);

  // Missing proceduralSpec fails cleanly
  const missingSpec = validateAndCompileRgbSyncLayerRecipe({
    kind: 'rgb-sync-layer',
    layer: { name: '空规范', effectId: 'ai-procedural' },
  });
  assert.equal(missingSpec.ok, false);

  // Save & restore rgbSyncEngine state around live add / update-active / MCP tool checks
  const origLayers = rgbSyncEngine.getSnapshot().config.effectLayers.map((l) => ({ ...l }));
  const origActive = rgbSyncEngine.getSnapshot().config.activeLayerId;
  try {
    const startCount = origLayers.length;
    const siblingId = origLayers[0]?.id;

    // add preserves existing sibling layers
    const addRes = await executeAiLightingTool('create_custom_layer_effect', {
      mode: 'add',
      recipe: AI_SINGLE_LAYER_RECIPES[0].recipe,
    });
    assert.equal(addRes.mode, 'add');
    const afterAdd = rgbSyncEngine.getSnapshot().config.effectLayers;
    assert.equal(afterAdd.length, startCount + 1);
    assert.ok(afterAdd.some((l) => l.id === siblingId), 'Sibling layer must be preserved');

    // update-active updates active layer in place without changing count
    const updRes = applyCompiledRgbSyncRecipe(
      validateAndCompileRgbSyncLayerRecipe(AI_SINGLE_LAYER_RECIPES[1].recipe).recipe,
      'update-active'
    );
    assert.equal(updRes.mode, 'update-active');
    assert.equal(rgbSyncEngine.getSnapshot().config.effectLayers.length, startCount + 1);
    const activeLayer = rgbSyncEngine.getSnapshot().config.effectLayers.find((l) => l.id === addRes.layerId);
    assert.equal(activeLayer.effectId, 'ai-procedural');
    assert.equal(activeLayer.name, '双轨星环光球');

    // get_lighting_prompt_guide supports target="rgb-layer"
    const guide = await executeAiLightingTool('get_lighting_prompt_guide', { target: 'rgb-layer', styleHint: '极光测试' });
    assert.ok(guide.includes('rgb-sync-layer') && guide.includes('极光测试'));

    // add_or_update_rgb_layer rejects unsafe proceduralSpec
    await assert.rejects(() =>
      executeAiLightingTool('add_or_update_rgb_layer', {
        effectId: 'ai-procedural',
        proceduralSpec: { primitives: [{ type: 'wave', note: 'new Function("x")' }] },
      })
    );
  } finally {
    rgbSyncEngine.updateConfig({ effectLayers: origLayers, activeLayerId: origActive });
  }
});

test('aiControlBridge HTTP MCP server + stdio proxy enforce loopback/Bearer auth and dispatch all 11 tools', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-ai-mcp-'));
  const dispatched = [];
  const bridge = createAiControlBridge({
    userDataDir: tmpDir,
    initialPort: 0,
    initialEnabled: true,
    executeRendererCommand: async (tool, args) => {
      dispatched.push({ tool, args });
      return { summary: `mock:${tool}`, ok: true, echo: args };
    },
    getPromptGuide: () => '# OpenFlux FX v1 Guide',
  });

  try {
    const status = await bridge.start();
    assert.equal(status.running, true);
    assert.equal(status.host, '127.0.0.1');
    assert.equal(AI_MCP_TOOLS.length, 11);
    assert.ok(AI_MCP_TOOLS.some((t) => t.name === 'create_custom_layer_effect'));
    assert.ok(AI_MCP_TOOLS.some((t) => t.name === 'list_connected_devices'));
    assert.ok(AI_MCP_TOOLS.some((t) => t.name === 'set_keyboard_color'));
    assert.ok(AI_MCP_TOOLS.some((t) => t.name === 'set_rgb_sync_control'));
    assert.ok(fs.existsSync(status.stdioScriptPath), 'Stdio proxy must be deployed to userData/mcp');

    // /health works without auth
    const health = await fetch(`http://127.0.0.1:${status.port}/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.toolCount, 11);

    // /mcp rejects missing or invalid Bearer token
    const unauth = await fetch(status.endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.equal(unauth.status, 401);

    const postMcp = async (body) =>
      fetch(status.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${status.token}`,
        },
        body: JSON.stringify(body),
      }).then((r) => r.json());

    const initResp = await postMcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    assert.equal(initResp.result.serverInfo.name, 'openflux-lighting-mcp');

    const toolsResp = await postMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    assert.equal(toolsResp.result.tools.length, 11);

    const callResp = await postMcp({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'paint_gif_frame', arguments: { frameIndex: 0, fill: '#00E5FF' } },
    });
    assert.equal(callResp.result.isError, false);
    assert.equal(dispatched[0].tool, 'paint_gif_frame');

    const resResp = await postMcp({
      jsonrpc: '2.0',
      id: 4,
      method: 'resources/read',
      params: { uri: 'openflux://guide/lighting-prompt' },
    });
    assert.ok(resResp.result.contents[0].text.includes('OpenFlux FX v1 Guide'));

    // Spawn standalone stdio proxy process and verify real JSON-RPC round-trip
    const proxyOut = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [status.stdioScriptPath], {
        env: {
          ...process.env,
          OPENFLUX_MCP_URL: status.endpointUrl,
          OPENFLUX_MCP_TOKEN: status.token,
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error(`Stdio proxy timeout. stderr=${stderr}`));
      }, 5000);
      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString('utf8');
        if (stdout.includes('\n')) {
          clearTimeout(timer);
          child.kill();
          resolve(stdout.trim());
        }
      });
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString('utf8');
      });
      child.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' })}\n`);
    });
    const parsedProxy = JSON.parse(proxyOut);
    assert.equal(parsedProxy.id, 9);
    assert.equal(parsedProxy.result.tools.length, 11);
  } finally {
    await bridge.dispose();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildMcpVendorConfigs generates 12 valid vendor presets including Antigravity, Codex, Gemini CLI, and Agent Harness', () => {
  const vendors = buildMcpVendorConfigs({
    host: '127.0.0.1',
    port: 17420,
    token: 'of_mcp_test_secret',
    stdioScriptPath: 'C:/OpenFlux/openflux-mcp-server.mjs',
  });
  const ids = vendors.map((v) => v.id);
  assert.deepEqual(ids, [
    'antigravity',
    'codex',
    'cursor',
    'claude-code',
    'claude-desktop',
    'gemini-cli',
    'windsurf',
    'vscode',
    'trae-cline',
    'opencode',
    'cherry-studio',
    'agent-harness',
  ]);

  for (const v of vendors) {
    assert.ok(v.snippet.includes('127.0.0.1:17420/mcp'));
    assert.ok(v.snippet.includes('of_mcp_test_secret'));
    if (v.transport === 'toml') {
      assert.ok(v.snippet.includes('[mcp_servers.openflux-lighting]'));
      assert.ok(v.snippet.includes('http_headers'));
    } else if (v.transport === 'cli') {
      assert.ok(v.snippet.includes('claude mcp add'));
    } else {
      assert.doesNotThrow(() => JSON.parse(v.snippet), `${v.id} snippet must be valid JSON`);
    }
    assert.equal(/\p{Extended_Pictographic}/u.test(JSON.stringify(v)), false);
  }
});

test('whole-software MCP tools: list_connected_devices, set_keyboard_color (per-key + 5-LED spacebar + fallback), and set_rgb_sync_control', async () => {
  const origLayers = structuredClone(rgbSyncEngine.getSnapshot().config.effectLayers);
  const origActive = rgbSyncEngine.getSnapshot().config.activeLayerId;
  const origRunning = rgbSyncEngine.getSnapshot().running;
  const mockKey = 'mock:mchose:gt75-mcp-test';
  const writtenFrames = [];

  capabilityBus.registerDeviceCapabilities(mockKey, {
    'cap:rgb.live-frame@1': {
      getMatrixMeta: () => ({
        vendor: 'mchose',
        keyCount: 81,
        sideLightCount: 0,
        spaceLedCount: 5,
        layoutKey: '75',
      }),
      writeLiveRgbFrame: async (buf) => {
        writtenFrames.push({
          buf: new Uint8Array(buf),
          subLedFrame: buf.subLedFrame ? new Uint8Array(buf.subLedFrame) : null,
        });
      },
    },
  });

  try {
    const devRes = await executeAiLightingTool('list_connected_devices', {});
    assert.ok(devRes.hardwareDevices.some((d) => d.deviceKey === mockKey && d.spaceLedCount === 5));
    assert.ok(Array.isArray(devRes.rgbSyncDevices));

    // Reject invalid hex color
    await assert.rejects(() => executeAiLightingTool('set_keyboard_color', { color: '#ZZZ' }));

    // Push live color + per-key override + 5-LED spacebar
    const liveRes = await executeAiLightingTool('set_keyboard_color', {
      color: '#00E5FF',
      brightness: 50,
      deviceId: mockKey,
      mode: 'live',
      keyColors: { 0: '#FF0000', SPACE: '#00FF00' },
    });
    assert.equal(liveRes.color, '#00E5FF');
    assert.equal(liveRes.brightness, 50);
    assert.ok(liveRes.appliedTargets.includes(mockKey));
    assert.equal(writtenFrames.length, 1);
    const frame0 = writtenFrames[0];
    // key 0 overridden to red at 50% brightness (~128, 0, 0)
    assert.ok(frame0.buf[0] >= 127 && frame0.buf[0] <= 128);
    assert.equal(frame0.buf[1], 0);
    // key 1 keeps base cyan at 50% brightness (0, 115, 128)
    assert.equal(frame0.buf[3], 0);
    assert.ok(frame0.buf[4] >= 114 && frame0.buf[4] <= 115);
    // 5-LED spacebar subLedFrame filled with green at 50% brightness
    assert.ok(frame0.subLedFrame && frame0.subLedFrame.length === 15);
    assert.ok(frame0.subLedFrame[1] >= 127 && frame0.subLedFrame[1] <= 128);
    assert.ok(frame0.subLedFrame[13] >= 127 && frame0.subLedFrame[13] <= 128);

    // Fallback to rgb-sync active layer
    const syncColorRes = await executeAiLightingTool('set_keyboard_color', {
      color: '#A855F7',
      brightness: 80,
      mode: 'rgb-sync',
    });
    assert.deepEqual(syncColorRes.appliedTargets, ['rgb-sync:active-layer']);
    const afterLayer = rgbSyncEngine.getSnapshot().config.effectLayers.find(
      (l) => l.id === rgbSyncEngine.getSnapshot().config.activeLayerId
    );
    assert.equal(afterLayer.effectId, 'steady');
    assert.equal(afterLayer.colorMode, 'solid');
    assert.equal(afterLayer.colors[0], '#A855F7');
    assert.equal(afterLayer.brightness, 80);

    // Control RGB Sync parameters, scene switching & Agent status
    const firstSceneName = rgbSyncEngine.getSnapshot().config.scenes?.[0]?.name || '';
    const ctrlRes = await executeAiLightingTool('set_rgb_sync_control', {
      sceneName: firstSceneName,
      brightness: 65,
      speed: 4,
      agentState: 'working',
    });
    assert.equal(ctrlRes.brightness, 65);
    assert.equal(ctrlRes.speed, 4);
    assert.equal(ctrlRes.agentState, 'working');
  } finally {
    if (typeof capabilityBus.unregisterDevice === 'function') {
      capabilityBus.unregisterDevice(mockKey);
    }
    rgbSyncEngine.updateConfig({ effectLayers: origLayers, activeLayerId: origActive });
    rgbSyncEngine.setAgentStatus('idle', 'mcp', false);
    if (origRunning && !rgbSyncEngine.getSnapshot().running) {
      rgbSyncEngine.start();
    } else if (!origRunning && rgbSyncEngine.getSnapshot().running) {
      rgbSyncEngine.stop();
    }
  }
});

test('Static wiring, zero-emoji & brand-hygiene gate across AI studio and MCP integration files', () => {
  const brandLeakRe = /\blumo\b|lumofx|echorgb/i;
  const files = [
    path.join(REPO_ROOT, 'docs/OPENFLUX_AI_LIGHTING_PROMPT.md'),
    path.join(REPO_ROOT, 'docs/MCP_INTEGRATION_GUIDE.md'),
    path.resolve(SRC_ROOT, '../electron/aiControlBridge.js'),
    path.resolve(SRC_ROOT, '../electron/openflux-mcp-server.mjs'),
    path.join(SRC_ROOT, 'services/proceduralEffectEngine.js'),
    path.join(SRC_ROOT, 'services/aiLightingRecipe.js'),
    path.join(SRC_ROOT, 'services/aiLightingBridge.js'),
    path.join(SRC_ROOT, 'services/rgbSyncEngine.js'),
    path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'),
    path.join(SRC_ROOT, 'components/HidProbeWorkspace.jsx'),
    path.join(SRC_ROOT, 'modules/feat-gif-lighting/index.js'),
    path.join(SRC_ROOT, 'modules/feat-gif-lighting/GifLightingPanel.jsx'),
  ];
  for (const fp of files) {
    assert.ok(fs.existsSync(fp), `Missing file: ${fp}`);
    const content = fs.readFileSync(fp, 'utf8');
    assert.equal(/\p{Extended_Pictographic}/u.test(content), false, `Emoji found in ${fp}`);
    assert.equal(brandLeakRe.test(content), false, `Closed-source competitor reference found in ${fp}`);
  }
  assert.equal(brandLeakRe.test(JSON.stringify(AI_MCP_TOOLS)), false, 'AI_MCP_TOOLS must not mention closed-source brands');
  assert.equal(brandLeakRe.test(buildRgbSyncAiPrompt('test')), false);
  assert.equal(brandLeakRe.test(buildRgbSyncLayerAiPrompt('test')), false);
  assert.equal(brandLeakRe.test(buildGifKeyframeAiPrompt('test')), false);

  const mainSrc = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.resolve(SRC_ROOT, '../electron/preload.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
  const rgbSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/RgbSyncWorkspace.jsx'), 'utf8');
  const gifSrc = fs.readFileSync(path.join(SRC_ROOT, 'modules/feat-gif-lighting/GifLightingPanel.jsx'), 'utf8');

  assert.ok(mainSrc.includes('registerAiMcpIpc()') && mainSrc.includes('ai-mcp:configure'));
  assert.ok(preloadSrc.includes('aiMcpStatus') && preloadSrc.includes('aiMcpConfigure') && preloadSrc.includes('onAiBridgeCommand'));
  const settingsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');
  assert.ok(appSrc.includes('initAiLightingBridge()') && appSrc.includes('handleOpenMcpSettings'));
  assert.ok(rgbSrc.includes('onOpenMcpSettings'));
  for (const m of [
    "id: 'ai-mcp'",
    'data-testid="settings-ai-mcp-page"',
    'data-testid="settings-mcp-master-card"',
    'data-testid="settings-mcp-toggle"',
    'data-testid="settings-mcp-vendors-card"',
    'data-testid="settings-mcp-tools-card"',
    'data-testid="settings-mcp-audit-card"',
    'configureAiMcp',
  ]) {
    assert.ok(settingsSrc.includes(m), `GlobalSettingsModal missing ${m}`);
  }
  const aiMcpBlockStart = settingsSrc.indexOf("activeSection === 'ai-mcp' &&");
  const aiMcpBlockEnd = settingsSrc.indexOf("activeSection === 'probe' &&", aiMcpBlockStart);
  const aiMcpBlock = settingsSrc.slice(aiMcpBlockStart, aiMcpBlockEnd);
  assert.equal(/\p{Extended_Pictographic}/u.test(aiMcpBlock), false, 'Emoji found in ai-mcp settings section');
  assert.equal(brandLeakRe.test(aiMcpBlock), false, 'Competitor name found in ai-mcp settings section');
  for (const m of [
    'data-testid="rgb-sync-ai-panel"',
    'data-testid="rgb-sync-ai-prompt-mode"',
    'data-testid="rgb-sync-procedural-summary"',
    'rgb-sync-ai-apply-mode-${m.id}',
    'rgb-sync-ai-mode-${tab.id}',
    'data-testid="rgb-sync-copy-ai-prompt-btn"',
    'data-testid="rgb-sync-apply-ai-json-btn"',
    'data-testid="rgb-sync-mcp-toggle"',
  ]) {
    assert.ok(rgbSrc.includes(m), `RgbSyncWorkspace missing ${m}`);
  }
  for (const m of ['data-testid="gif-ai-studio-btn"', 'data-testid="gif-ai-studio-modal"', 'data-testid="gif-copy-ai-prompt-btn"', 'data-testid="gif-apply-ai-json-btn"']) {
    assert.ok(gifSrc.includes(m), `GifLightingPanel missing ${m}`);
  }

  const aiPrompt = buildAiMcpSetupPrompt({
    host: '127.0.0.1',
    port: 17420,
    token: 'tok-test-123',
    stdioScriptPath: 'C:/tmp/openflux-mcp-server.mjs',
    httpConfigJson: '{"mcpServers":{}}',
    stdioConfigJson: '{"mcpServers":{}}',
  });
  assert.ok(aiPrompt.includes('127.0.0.1:17420/mcp'));
  assert.ok(aiPrompt.includes('Bearer tok-test-123'));
  assert.ok(aiPrompt.includes('get_lighting_state') && aiPrompt.includes('apply_gif_keyframe_animation'));
  assert.equal(/\p{Extended_Pictographic}/u.test(aiPrompt), false, 'AI MCP prompt must contain zero emojis');
});
