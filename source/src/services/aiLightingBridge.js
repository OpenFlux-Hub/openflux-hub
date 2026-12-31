/**
 * OpenFlux Hub — 渲染端 AI 灯效与本地 MCP 指令调度桥
 *
 * 职责：
 * - 监听主进程 ai-bridge:command，将外部 MCP Agent 的 7 个工具调用实时映射到
 *   rgbSyncEngine 与当前活跃的 GIF 逐键灯效编辑器
 * - 统一封装 getAiMcpStatus / configureAiMcp / subscribeAiMcpStatus 供 UI 面板调用
 */

import { rgbSyncEngine, RGB_SYNC_EFFECTS, LAYER_BLEND_OPTIONS, MAX_EFFECT_LAYERS } from './rgbSyncEngine.js';
import { capabilityBus } from '../shell/CapabilityBus.js';
import { keyboardService } from './keyboardService.js';
import {
  buildGifKeyframeAiPrompt,
  buildRgbSyncAiPrompt,
  buildRgbSyncLayerAiPrompt,
  compileGifFrameSpec,
  validateAndCompileGifKeyframeRecipe,
  validateAndCompileRgbSyncLayerRecipe,
  validateAndCompileRgbSyncRecipe,
} from './aiLightingRecipe.js';
import { normalizeProceduralSpec } from './proceduralEffectEngine.js';
import {
  consumePendingGifAiRecipe,
  getActiveGifLightingAiController,
  setPendingGifAiRecipe,
} from './gifLightingBridge.js';
import { getPresetPhysicalLayout } from './layoutGeometry.js';

const RGB_LIVE_CAP_ID = 'cap:rgb.live-frame@1';
const FALLBACK_MCP_PORT = 17420;
const FALLBACK_MCP_HOST = '127.0.0.1';

const FALLBACK_MCP_TOOLS = Object.freeze([
  { name: 'list_connected_devices', description: '列出 OpenFlux Hub 当前全部已连接硬件与神光同步设备。' },
  { name: 'set_keyboard_color', description: '直接设置已连接键盘（或神光同步主层）的静态配色、亮度与可选逐键高亮。' },
  { name: 'set_rgb_sync_control', description: '控制神光同步启停、场景切换、主层亮度/速度与 Agent 状态灯效。' },
  { name: 'get_lighting_state', description: '读取当前神光同步画布、叠层、已同步设备列表以及 GIF 编辑器状态。' },
  { name: 'apply_rgb_sync_recipe', description: '应用 OpenFlux FX v1 声明式 JSON 配方（多图层或单层自创动效）。' },
  { name: 'create_custom_layer_effect', description: '创建或原地更新单个程序化自创动态灯效图层（零 eval）。' },
  { name: 'add_or_update_rgb_layer', description: '在当前画布新增或修改指定灯效层。' },
  { name: 'remove_rgb_layer', description: '删除当前画布中的指定灯效层（至少保留 1 层）。' },
  { name: 'apply_gif_keyframe_animation', description: '将逐键像素帧 JSON 导入 GIF 实时灯效编辑器。' },
  { name: 'paint_gif_frame', description: '在指定 GIF 帧上绘制底色、2D 像素画或键名高亮。' },
  { name: 'get_lighting_prompt_guide', description: '获取 OpenFlux FX v1 完整 AI 灯效设计提示词与规范。' },
]);

export function parseHexColor(raw, fallback = '#00E5FF') {
  if (raw === undefined || raw === null || raw === '') {
    if (fallback === null) {
      throw new Error('缺少有效的 HEX 颜色值（例如 #00E5FF）');
    }
    return parseHexColor(fallback, null);
  }
  const str = String(raw).trim();
  const match = str.match(/^#?([0-9a-fA-F]{6})$/);
  if (!match) {
    throw new Error(`无效的颜色值 "${str}"，请使用 6 位 HEX 格式（例如 #00E5FF）`);
  }
  const clean = match[1].toUpperCase();
  return {
    hex: `#${clean}`,
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function buildFallbackVendorConfigs(endpointUrl, token = '<OPENFLUX_MCP_TOKEN>', stdioScriptPath = '<openflux-mcp-server.mjs>') {
  const bearerHeader = `Bearer ${token}`;
  return [
    {
      id: 'antigravity',
      name: 'Antigravity',
      transport: 'http',
      configPath: '~/.gemini/antigravity/mcp_config.json',
      note: 'Google Antigravity 原生 MCP 配置，粘贴到 mcp_config.json 后刷新即可',
      snippet: JSON.stringify(
        { mcpServers: { 'openflux-lighting': { serverUrl: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'codex',
      name: 'OpenAI Codex',
      transport: 'toml',
      configPath: '~/.codex/config.toml',
      note: 'OpenAI Codex CLI / Desktop 专用 TOML 配置段落，直接追加到 config.toml',
      snippet: [
        '[mcp_servers.openflux-lighting]',
        `url = "${endpointUrl}"`,
        '',
        '[mcp_servers.openflux-lighting.http_headers]',
        `Authorization = "${bearerHeader}"`,
      ].join('\n'),
    },
    {
      id: 'cursor',
      name: 'Cursor',
      transport: 'http',
      configPath: '.cursor/mcp.json',
      note: 'Streamable HTTP 直连，粘贴到全局或项目 .cursor/mcp.json',
      snippet: JSON.stringify(
        { mcpServers: { 'openflux-lighting': { url: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'claude-code',
      name: 'Claude Code',
      transport: 'cli',
      configPath: '终端 CLI 一行接入',
      note: '在终端执行后即可让 Claude Code 直接控制键盘配色与灯效',
      snippet: `claude mcp add --transport http openflux-hub "${endpointUrl}" --header "Authorization: ${bearerHeader}"`,
    },
    {
      id: 'claude-desktop',
      name: 'Claude Desktop',
      transport: 'stdio',
      configPath: '%APPDATA%\\Claude\\claude_desktop_config.json',
      note: '通过内置本地 Stdio 代理脚本桥接至 127.0.0.1',
      snippet: JSON.stringify(
        {
          mcpServers: {
            'openflux-lighting': {
              command: 'node',
              args: [stdioScriptPath],
              env: { OPENFLUX_MCP_URL: endpointUrl, OPENFLUX_MCP_TOKEN: token },
            },
          },
        },
        null,
        2
      ),
    },
    {
      id: 'gemini-cli',
      name: 'Gemini CLI',
      transport: 'http',
      configPath: '~/.gemini/settings.json',
      note: 'Gemini CLI 使用 httpUrl 字段直连本机回环 MCP 服务',
      snippet: JSON.stringify(
        { mcpServers: { 'openflux-lighting': { httpUrl: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'windsurf',
      name: 'Windsurf',
      transport: 'http',
      configPath: '~/.codeium/windsurf/mcp_config.json',
      note: '使用 serverUrl + headers 鉴权直连本机回环',
      snippet: JSON.stringify(
        { mcpServers: { 'openflux-lighting': { serverUrl: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'vscode',
      name: 'VS Code / Copilot',
      transport: 'http',
      configPath: '.vscode/mcp.json',
      note: '符合 VS Code MCP servers 规范，支持 Copilot Agent 模式',
      snippet: JSON.stringify(
        { servers: { 'openflux-lighting': { type: 'http', url: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'trae-cline',
      name: 'Trae / Cline / Roo',
      transport: 'http',
      configPath: 'Trae / Cline / Roo Code MCP 设置',
      note: '适用于 Trae、Cline、Roo Code 等 IDE 插件的 HTTP MCP 配置',
      snippet: JSON.stringify(
        { mcpServers: { 'openflux-lighting': { url: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'opencode',
      name: 'OpenCode',
      transport: 'http',
      configPath: 'opencode.json',
      note: 'OpenCode 远程/回环 MCP 配置（type: remote）',
      snippet: JSON.stringify(
        { mcp: { 'openflux-lighting': { type: 'remote', url: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'cherry-studio',
      name: 'Cherry Studio / DeepSeek',
      transport: 'http',
      configPath: 'Cherry Studio / Chatbox -> MCP -> Streamable HTTP',
      note: '适用于 Cherry Studio、Chatbox 等常搭配 DeepSeek API 使用的桌面端',
      snippet: JSON.stringify(
        { mcpServers: { 'openflux-lighting': { type: 'streamableHttp', url: endpointUrl, headers: { Authorization: bearerHeader } } } },
        null,
        2
      ),
    },
    {
      id: 'agent-harness',
      name: 'Agent Harness / 通用',
      transport: 'stdio',
      configPath: 'DeepSeek Harness / MCP SDK / 自建 Agent',
      note: '适用于 DeepSeek Harness、OpenAI Agents SDK、LangGraph、MCP Inspector 等通用框架',
      snippet: JSON.stringify(
        {
          name: 'openflux-lighting',
          transport: 'stdio',
          command: 'node',
          args: [stdioScriptPath],
          env: { OPENFLUX_MCP_URL: endpointUrl, OPENFLUX_MCP_TOKEN: token },
          httpFallback: { url: endpointUrl, headers: { Authorization: bearerHeader } },
        },
        null,
        2
      ),
    },
  ];
}

export function buildFallbackMcpStatus() {
  const endpointUrl = `http://${FALLBACK_MCP_HOST}:${FALLBACK_MCP_PORT}/mcp`;
  const vendorConfigs = buildFallbackVendorConfigs(endpointUrl);
  return {
    available: false,
    enabled: false,
    running: false,
    host: FALLBACK_MCP_HOST,
    port: FALLBACK_MCP_PORT,
    endpointUrl,
    token: '',
    stdioScriptPath: '',
    httpConfigJson: vendorConfigs[0].snippet,
    stdioConfigJson: vendorConfigs[1].snippet,
    vendorConfigs,
    aiSetupPrompt: [
      '请帮我把本地运行的 OpenFlux Hub 全软件 MCP 服务接入你当前的 MCP 配置中，并在接入完成后调用 list_connected_devices 与 get_lighting_state 验证连通性。',
      '',
      `监听地址：${endpointUrl}（严格仅本机回环）`,
      '完整 MCP 接入文档：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md',
      'OpenFlux FX v1 灯效提示词规范：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md',
      '（请在 OpenFlux Hub 桌面客户端「设置 -> AI 与 MCP」开启服务后再复制带真实 Token 的完整提示词）',
    ].join('\n'),
    agentHooks: {
      baseUrl: `http://${FALLBACK_MCP_HOST}:${FALLBACK_MCP_PORT}/agent/state`,
      curlCommand: `curl.exe -s -o NUL -m 1 -X POST -H "X-OpenFlux-Agent: 1" "http://${FALLBACK_MCP_HOST}:${FALLBACK_MCP_PORT}/agent/state/done?source=claude"`,
      claudeCodeHooksJson: '',
    },
    toolCount: FALLBACK_MCP_TOOLS.length,
    tools: FALLBACK_MCP_TOOLS.map((t) => ({ ...t })),
    recentCalls: [],
    lastError: null,
  };
}

let initialized = false;
let unsubCommand = null;
let unsubStatus = null;
let cachedStatus = null;
const statusListeners = new Set();

function emitStatus(next) {
  cachedStatus = next;
  for (const fn of [...statusListeners]) {
    try {
      fn(next);
    } catch {
      // isolate subscriber error
    }
  }
}

export function subscribeAiMcpStatus(listener) {
  if (typeof listener !== 'function') return () => {};
  statusListeners.add(listener);
  if (cachedStatus) {
    try {
      listener(cachedStatus);
    } catch {
      // ignore
    }
  }
  return () => statusListeners.delete(listener);
}

export async function getAiMcpStatus() {
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.aiMcpStatus !== 'function') {
    const fallback = buildFallbackMcpStatus();
    emitStatus(fallback);
    return fallback;
  }
  const res = await api.aiMcpStatus();
  const status = { available: true, ...(res || {}) };
  emitStatus(status);
  return status;
}

export async function configureAiMcp(patch = {}) {
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (typeof api?.aiMcpConfigure !== 'function') {
    throw new Error('当前环境不支持桌面端本地 MCP 服务（请在 OpenFlux Hub 客户端内开启）');
  }
  const res = await api.aiMcpConfigure(patch);
  const status = { available: true, ...(res || {}) };
  emitStatus(status);
  return status;
}

function normalizeRecipeLayer(l, idx = 0) {
  const rawRect = l?.rect;
  const hasValidRect =
    rawRect &&
    Number.isFinite(Number(rawRect.x)) &&
    Number.isFinite(Number(rawRect.y)) &&
    Number.isFinite(Number(rawRect.w)) &&
    Number.isFinite(Number(rawRect.h));
  const rect = hasValidRect
    ? {
        x: Number(rawRect.x),
        y: Number(rawRect.y),
        w: Math.max(0.08, Number(rawRect.w)),
        h: Math.max(0.08, Number(rawRect.h)),
        rotation: Number.isFinite(Number(rawRect.rotation)) ? Number(rawRect.rotation) : 0,
      }
    : { x: 0.06, y: 0.06, w: 0.88, h: 0.88, rotation: 0 };
  return {
    ...l,
    id: `ai-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    rect,
    visible: l?.visible !== false,
    direction: l?.direction || 'right',
    colors:
      Array.isArray(l?.colors) && l.colors.length > 0
        ? [...l.colors]
        : ['#00E5FF', '#A855F7'],
  };
}

export function applyCompiledRgbSyncRecipe(recipe, modeOverride = null) {
  const defaultMode = recipe.kind === 'rgb-sync-layer' ? recipe.mode || 'add' : recipe.mode || 'replace';
  const mode = ['replace', 'append', 'new-canvas', 'add', 'update-active'].includes(modeOverride)
    ? modeOverride
    : defaultMode;

  if (mode === 'update-active') {
    const targetLayerData = recipe.layer || (Array.isArray(recipe.layers) ? recipe.layers[0] : null);
    if (!targetLayerData) {
      throw new Error('缺少可更新的单个图层数据');
    }
    const snap = rgbSyncEngine.getSnapshot();
    const layers = snap.config.effectLayers || [];
    const activeId = snap.config.activeLayerId || layers[0]?.id;
    if (!activeId) {
      const created = rgbSyncEngine.addEffectLayer(targetLayerData);
      if (!created) throw new Error(`图层数量已达上限 (${MAX_EFFECT_LAYERS})`);
      return {
        mode: 'add',
        layerId: created.id,
        layerCount: rgbSyncEngine.getSnapshot().config.effectLayers.length,
      };
    }
    const { id: _ignored, ...patch } = targetLayerData;
    rgbSyncEngine.updateEffectLayer(activeId, patch);
    return {
      mode: 'update-active',
      layerId: activeId,
      layerCount: rgbSyncEngine.getSnapshot().config.effectLayers.length,
    };
  }

  if (mode === 'add') {
    const targetLayerData = recipe.layer || (Array.isArray(recipe.layers) ? recipe.layers[0] : null);
    if (!targetLayerData) {
      throw new Error('缺少可新增的单个图层数据');
    }
    const created = rgbSyncEngine.addEffectLayer(targetLayerData);
    if (!created) {
      throw new Error(`当前画布已达最大叠层上限 (${MAX_EFFECT_LAYERS} 层)`);
    }
    rgbSyncEngine.updateConfig({
      activeLayerId: created.id,
      effectId: created.effectId,
      colorMode: created.colorMode,
      colors: [...created.colors],
      brightness: created.brightness,
      speed: created.speed,
      direction: created.direction,
    });
    return {
      mode: 'add',
      layerId: created.id,
      layerCount: rgbSyncEngine.getSnapshot().config.effectLayers.length,
    };
  }

  if (mode === 'new-canvas') {
    const createdScene = rgbSyncEngine.createScene(recipe.name || '');
    if (!createdScene) {
      throw new Error('画布数量已达上限（30），无法继续新建画布');
    }
    const layers = recipe.layers.map((l, idx) => normalizeRecipeLayer(l, idx));
    const first = layers[0];
    rgbSyncEngine.updateConfig({
      effectLayers: layers,
      activeLayerId: first.id,
      effectId: first.effectId,
      colorMode: first.colorMode,
      colors: [...first.colors],
      brightness: first.brightness,
      speed: first.speed,
      direction: first.direction,
    });
    return {
      mode,
      sceneId: createdScene.id,
      sceneName: createdScene.name,
      layerCount: layers.length,
    };
  }

  if (mode === 'append') {
    const existing = rgbSyncEngine.getSnapshot().config.effectLayers || [];
    const remain = Math.max(0, MAX_EFFECT_LAYERS - existing.length);
    if (remain <= 0) {
      throw new Error(`当前画布已达最大叠层上限 (${MAX_EFFECT_LAYERS} 层)`);
    }
    let added = 0;
    for (const l of recipe.layers.slice(0, remain)) {
      const ok = rgbSyncEngine.addEffectLayer(l);
      if (ok) added += 1;
    }
    return {
      mode,
      addedCount: added,
      layerCount: rgbSyncEngine.getSnapshot().config.effectLayers.length,
    };
  }

  // replace
  const layers = recipe.layers.map((l, idx) => normalizeRecipeLayer(l, idx));
  const first = layers[0];
  rgbSyncEngine.updateConfig({
    effectLayers: layers,
    activeLayerId: first.id,
    effectId: first.effectId,
    colorMode: first.colorMode,
    colors: [...first.colors],
    brightness: first.brightness,
    speed: first.speed,
    direction: first.direction,
  });
  return {
    mode: 'replace',
    layerCount: layers.length,
  };
}

/**
 * 统一执行 AI / MCP 工具命令（供主进程 IPC 桥与本地调试直接复用）
 */
export async function executeAiLightingTool(toolName, args = {}) {
  switch (toolName) {
    case 'list_connected_devices': {
      const sparklinkConnected = Boolean(keyboardService?.connected);
      const sparklinkName =
        keyboardService?.deviceName ||
        keyboardService?.modelName ||
        keyboardService?.currentModel ||
        '星闪磁轴键盘';

      const capDeviceKeys =
        typeof capabilityBus?.listDevicesWithCapability === 'function'
          ? capabilityBus.listDevicesWithCapability(RGB_LIVE_CAP_ID)
          : [];
      const hardwareDevices = [];
      for (const deviceKey of capDeviceKeys) {
        const provider = capabilityBus.getProvider?.(deviceKey, RGB_LIVE_CAP_ID);
        let meta = {};
        try {
          meta = typeof provider?.getMatrixMeta === 'function' ? provider.getMatrixMeta() || {} : {};
        } catch {
          meta = {};
        }
        hardwareDevices.push({
          deviceKey,
          vendor: meta.vendor || 'unknown',
          keyCount: Number(meta.keyCount) || 0,
          sideLightCount: Number(meta.sideLightCount) || 0,
          spaceLedCount: Number(meta.spaceLedCount) || 0,
          layoutKey: meta.layoutKey || null,
          supportsLiveFrame: typeof provider?.writeLiveRgbFrame === 'function',
        });
      }

      const snap = rgbSyncEngine.getSnapshot();
      const rgbSyncDevices = (snap.devices || []).map((d) => ({
        id: d.id,
        deviceKey: d.deviceKey || d.id,
        name: d.name,
        category: d.category,
        enabled: d.enabled !== false,
        source: d.source || 'hub',
        isMock: Boolean(d.isMock),
      }));

      const totalDevices = hardwareDevices.length + rgbSyncDevices.length + (sparklinkConnected && !hardwareDevices.some((h) => h.vendor === 'sparklink') ? 1 : 0);
      return {
        summary: `发现 ${hardwareDevices.length} 台硬件 RGB 通道、${rgbSyncDevices.length} 台神光同步设备，星闪直连${sparklinkConnected ? '在线' : '未连接'}`,
        sparklinkConnected,
        sparklinkDevice: sparklinkConnected ? { name: sparklinkName, connected: true } : null,
        hardwareDevices,
        rgbSyncDevices,
        totalDevices,
      };
    }

    case 'set_keyboard_color': {
      const hasColorArg = args?.color !== undefined && args?.color !== null && String(args.color).trim() !== '';
      const rawKeyColors = args?.keyColors && typeof args.keyColors === 'object' && !Array.isArray(args.keyColors) ? args.keyColors : null;
      const keyColorEntries = rawKeyColors ? Object.entries(rawKeyColors) : [];
      if (!hasColorArg && keyColorEntries.length === 0) {
        throw new Error('请至少提供 color（例如 #00E5FF）或非空的 keyColors 逐键配色映射');
      }
      const baseParsed = parseHexColor(hasColorArg ? args.color : '#000000', null);
      const brightness = Math.max(0, Math.min(100, Math.round(Number(args?.brightness ?? 100))));
      const scale = brightness / 100;
      const baseR = Math.round(baseParsed.r * scale);
      const baseG = Math.round(baseParsed.g * scale);
      const baseB = Math.round(baseParsed.b * scale);
      const targetDeviceId = typeof args?.deviceId === 'string' && args.deviceId.trim() ? args.deviceId.trim() : null;
      const mode = ['auto', 'onboard', 'live', 'rgb-sync'].includes(args?.mode) ? args.mode : 'auto';

      const parsedKeyOverrides = keyColorEntries.map(([k, v]) => [String(k).trim(), parseHexColor(v, null)]);
      const appliedTargets = [];

      // 1) 星闪板载静态色直写（无逐键覆写时直接同步硬件板载）
      const sparklinkMatch = !targetDeviceId || /sparklink/i.test(targetDeviceId);
      if (
        keyboardService?.connected &&
        mode !== 'live' &&
        mode !== 'rgb-sync' &&
        parsedKeyOverrides.length === 0 &&
        sparklinkMatch
      ) {
        try {
          if (typeof keyboardService.setLightingPalette === 'function') {
            await keyboardService.setLightingPalette('Keyboard', Array(8).fill(baseParsed.hex));
          }
          if (typeof keyboardService.setLightingBase === 'function') {
            await keyboardService.setLightingBase('Keyboard', 0, brightness, 50, 'SingleLighting', {
              primaryColor: { R: baseParsed.r, G: baseParsed.g, B: baseParsed.b },
              selectStaticColor: 0,
            });
          }
          appliedTargets.push('sparklink:onboard');
        } catch {
          // continue to live / rgb-sync fallback
        }
      }

      // 2) 通用 cap:rgb.live-frame@1 硬件实时帧通道（支持迈从/星闪/全部扩展键盘）
      if (mode === 'auto' || mode === 'live') {
        const capKeys =
          typeof capabilityBus?.listDevicesWithCapability === 'function'
            ? capabilityBus.listDevicesWithCapability(RGB_LIVE_CAP_ID)
            : [];
        for (const deviceKey of capKeys) {
          if (targetDeviceId && deviceKey !== targetDeviceId && !deviceKey.toLowerCase().includes(targetDeviceId.toLowerCase())) {
            continue;
          }
          const provider = capabilityBus.getProvider?.(deviceKey, RGB_LIVE_CAP_ID);
          if (typeof provider?.writeLiveRgbFrame !== 'function') continue;

          let meta = {};
          try {
            meta = typeof provider.getMatrixMeta === 'function' ? provider.getMatrixMeta() || {} : {};
          } catch {
            meta = {};
          }
          const keyCount = Math.max(1, Number(meta.keyCount) || 82);
          const sideCount = Math.max(0, Number(meta.sideLightCount) || 0);
          const frame = new Uint8Array((keyCount + sideCount) * 3);
          for (let i = 0; i < keyCount + sideCount; i += 1) {
            frame[i * 3] = baseR;
            frame[i * 3 + 1] = baseG;
            frame[i * 3 + 2] = baseB;
          }

          let spaceOverride = null;
          if (parsedKeyOverrides.length > 0) {
            const layoutRows = Array.isArray(meta.layoutRows) ? meta.layoutRows : null;
            const labelToIndices = new Map();
            const registerLabel = (label, idx) => {
              if (!label || idx < 0 || idx >= keyCount) return;
              const norm = String(label).trim().toUpperCase();
              if (!norm) return;
              if (!labelToIndices.has(norm)) labelToIndices.set(norm, []);
              labelToIndices.get(norm).push(idx);
            };
            if (layoutRows) {
              const flat = layoutRows.flat().filter(Boolean);
              flat.forEach((k, idx) => {
                registerLabel(k.label, idx);
                registerLabel(k.id, idx);
                registerLabel(k.key, idx);
                registerLabel(k.name, idx);
              });
            } else {
              const fallbackLayout = getPresetPhysicalLayout(
                meta.layoutKey === '65' || keyCount <= 68 ? 'ansi65' : 'ansi75'
              );
              (fallbackLayout?.keys || []).forEach((k, idx) => {
                registerLabel(k.label, idx);
                registerLabel(k.code, idx);
                registerLabel(k.id, idx);
              });
            }

            for (const [kRaw, parsed] of parsedKeyOverrides) {
              const kR = Math.round(parsed.r * scale);
              const kG = Math.round(parsed.g * scale);
              const kB = Math.round(parsed.b * scale);
              const upper = kRaw.toUpperCase();
              if (/^\d+$/.test(kRaw)) {
                const idx = Number(kRaw);
                if (idx >= 0 && idx < keyCount) {
                  frame[idx * 3] = kR;
                  frame[idx * 3 + 1] = kG;
                  frame[idx * 3 + 2] = kB;
                }
                continue;
              }
              const matched =
                labelToIndices.get(upper) ||
                (upper === 'SPACE' ? labelToIndices.get('SPC') : null) ||
                (upper === 'SPC' ? labelToIndices.get('SPACE') : null) ||
                [];
              for (const idx of matched) {
                frame[idx * 3] = kR;
                frame[idx * 3 + 1] = kG;
                frame[idx * 3 + 2] = kB;
              }
              if (upper === 'SPACE' || upper === 'SPC') {
                spaceOverride = [kR, kG, kB];
              }
            }
          }

          const spaceLedCount = Number(meta.spaceLedCount) || 0;
          if (spaceLedCount >= 5) {
            const sub = new Uint8Array(spaceLedCount * 3);
            const [sR, sG, sB] = spaceOverride || [baseR, baseG, baseB];
            for (let i = 0; i < spaceLedCount; i += 1) {
              sub[i * 3] = sR;
              sub[i * 3 + 1] = sG;
              sub[i * 3 + 2] = sB;
            }
            frame.subLedFrame = sub;
          }

          try {
            await provider.writeLiveRgbFrame(frame);
            appliedTargets.push(deviceKey);
          } catch {
            // isolate individual device write error
          }
        }
      }

      // 3) 神光同步主层同步或兜底
      const snap = rgbSyncEngine.getSnapshot();
      if (mode === 'rgb-sync' || snap.running || appliedTargets.length === 0) {
        const layers = snap.config.effectLayers || [];
        const activeId = snap.config.activeLayerId || layers[0]?.id;
        if (activeId) {
          rgbSyncEngine.updateEffectLayer(activeId, {
            effectId: 'steady',
            colorMode: 'solid',
            colors: [baseParsed.hex],
            brightness,
          });
        } else {
          rgbSyncEngine.addEffectLayer({
            name: 'AI 纯色配色',
            effectId: 'steady',
            colorMode: 'solid',
            colors: [baseParsed.hex],
            brightness,
          });
        }
        appliedTargets.push('rgb-sync:active-layer');
      }

      return {
        summary: `已应用配色 ${baseParsed.hex}（亮度 ${brightness}%）到 ${appliedTargets.length} 个目标${parsedKeyOverrides.length > 0 ? `，含 ${parsedKeyOverrides.length} 个逐键高亮` : ''}`,
        color: baseParsed.hex,
        brightness,
        mode,
        appliedTargets,
        perKeyCount: parsedKeyOverrides.length,
      };
    }

    case 'set_rgb_sync_control': {
      const snapBefore = rgbSyncEngine.getSnapshot();
      let activeSceneId = snapBefore.config.activeSceneId;

      if (typeof args?.sceneId === 'string' && args.sceneId.trim()) {
        rgbSyncEngine.applyScene(args.sceneId.trim());
        activeSceneId = rgbSyncEngine.getSnapshot().config.activeSceneId;
      } else if (typeof args?.sceneName === 'string' && args.sceneName.trim()) {
        const needle = args.sceneName.trim().toLowerCase();
        const found = (snapBefore.config.scenes || []).find(
          (s) => String(s?.name || '').toLowerCase().includes(needle)
        );
        if (!found) {
          throw new Error(`未找到名称匹配「${args.sceneName}」的神光同步画布场景`);
        }
        rgbSyncEngine.applyScene(found.id);
        activeSceneId = found.id;
      }

      const snapMid = rgbSyncEngine.getSnapshot();
      const activeLayerId = snapMid.config.activeLayerId || snapMid.config.effectLayers?.[0]?.id || null;
      const layerPatch = {};
      if (args?.brightness !== undefined) {
        layerPatch.brightness = Math.max(0, Math.min(100, Math.round(Number(args.brightness))));
      }
      if (args?.speed !== undefined) {
        layerPatch.speed = Math.max(1, Math.min(5, Math.round(Number(args.speed))));
      }
      if (activeLayerId && Object.keys(layerPatch).length > 0) {
        rgbSyncEngine.updateEffectLayer(activeLayerId, layerPatch);
      }

      if (args?.running === true && !rgbSyncEngine.getSnapshot().running) {
        rgbSyncEngine.start();
      } else if (args?.running === false && rgbSyncEngine.getSnapshot().running) {
        rgbSyncEngine.stop();
      }

      let agentState = null;
      if (typeof args?.agentState === 'string' && ['idle', 'working', 'waiting', 'done', 'error'].includes(args.agentState)) {
        rgbSyncEngine.setAgentStatus(args.agentState, 'mcp', false);
        agentState = args.agentState;
      }

      const finalSnap = rgbSyncEngine.getSnapshot();
      const activeLayer = (finalSnap.config.effectLayers || []).find((l) => l.id === activeLayerId) || null;
      return {
        summary: `神光同步已${finalSnap.running ? '运行' : '停止'}${agentState ? `，Agent 状态=${agentState}` : ''}`,
        running: finalSnap.running,
        activeSceneId: finalSnap.config.activeSceneId || activeSceneId,
        activeLayerId,
        brightness: activeLayer?.brightness ?? finalSnap.config.brightness,
        speed: activeLayer?.speed ?? finalSnap.config.speed,
        agentState,
      };
    }

    case 'get_lighting_state': {
      const snap = rgbSyncEngine.getSnapshot();
      const gifCtrl = getActiveGifLightingAiController();
      const gifState = gifCtrl && typeof gifCtrl.getState === 'function' ? gifCtrl.getState() : null;
      return {
        summary: `神光同步 ${snap.running ? '推流中' : '待机'}，${snap.config.effectLayers.length} 层，GIF 编辑器${gifState ? '已挂载' : '未打开'}`,
        rgbSync: {
          running: snap.running,
          activeSceneId: snap.config.activeSceneId,
          activeLayerId: snap.config.activeLayerId,
          scenes: (snap.config.scenes || []).map((s) => ({ id: s.id, name: s.name })),
          effectLayers: (snap.config.effectLayers || []).map((l) => ({
            id: l.id,
            name: l.name,
            visible: l.visible !== false,
            effectId: l.effectId,
            blendMode: l.blendMode,
            opacity: l.opacity,
            brightness: l.brightness,
            speed: l.speed,
            colorMode: l.colorMode,
            colors: l.colors,
          })),
          enabledDevices: (snap.devices || [])
            .filter((d) => d.enabled !== false)
            .map((d) => ({ id: d.id, name: d.name, category: d.category })),
          availableEffects: RGB_SYNC_EFFECTS.map((e) => ({ id: e.id, label: e.label })),
          availableBlendModes: LAYER_BLEND_OPTIONS.map((b) => b.value),
        },
        gifLighting: gifState
          ? { mounted: true, ...gifState }
          : { mounted: false, note: '打开任意键盘的「灯光配置 -> GIF 灯效」即可直绘逐键帧' },
      };
    }

    case 'apply_rgb_sync_recipe': {
      const compiled = validateAndCompileRgbSyncRecipe(args?.recipe);
      if (!compiled.ok) {
        throw new Error(`配方校验失败:\n- ${compiled.errors.join('\n- ')}`);
      }
      const applied = applyCompiledRgbSyncRecipe(compiled.recipe, args?.mode || null);
      if (args?.startSync === true && !rgbSyncEngine.getSnapshot().running) {
        rgbSyncEngine.start();
      }
      return {
        summary: `已应用配方「${compiled.recipe.name}」(${applied.layerCount} 层)`,
        ...applied,
        warnings: compiled.warnings,
      };
    }

    case 'create_custom_layer_effect': {
      const rawInput =
        args?.recipe && typeof args.recipe === 'object'
          ? args.recipe
          : {
              openflux: 'fx',
              v: 1,
              kind: 'rgb-sync-layer',
              mode: args?.mode || 'add',
              meta: { name: args?.name || 'AI 单层动效' },
              layer: {
                name: args?.name || 'AI 单层动效',
                effectId: 'ai-procedural',
                blendMode: args?.blendMode || 'screen',
                opacity: args?.opacity ?? 100,
                brightness: args?.brightness ?? 100,
                speed: args?.speed ?? 3,
                colorMode: args?.colorMode || 'multi',
                colors: args?.colors,
                flipX: args?.flipX,
                flipY: args?.flipY,
                reverseTime: args?.reverseTime,
                saturation: args?.saturation,
                rect: args?.rect,
                proceduralSpec: args?.proceduralSpec,
              },
            };
      const compiled = validateAndCompileRgbSyncLayerRecipe(rawInput);
      if (!compiled.ok) {
        throw new Error(`单图层自创动效校验失败:\n- ${compiled.errors.join('\n- ')}`);
      }
      const targetMode = ['add', 'update-active'].includes(args?.mode)
        ? args.mode
        : compiled.recipe.mode === 'update-active'
          ? 'update-active'
          : 'add';
      const applied = applyCompiledRgbSyncRecipe(compiled.recipe, targetMode);
      if (args?.startSync === true && !rgbSyncEngine.getSnapshot().running) {
        rgbSyncEngine.start();
      }
      return {
        summary:
          applied.mode === 'update-active'
            ? `已用自创动效「${compiled.recipe.name}」更新当前图层`
            : `已新增单层自创动效「${compiled.recipe.name}」`,
        ...applied,
        primitiveCount: compiled.recipe.layer?.proceduralSpec?.primitives?.length || 0,
        warnings: compiled.warnings,
      };
    }

    case 'add_or_update_rgb_layer': {
      const { layerId, ...rawPatch } = args || {};
      const patch = { ...rawPatch };
      if (patch.proceduralSpec !== undefined && patch.proceduralSpec !== null) {
        const proc = normalizeProceduralSpec(patch.proceduralSpec);
        if (!proc.ok) {
          throw new Error(`proceduralSpec 校验失败:\n- ${proc.errors.join('\n- ')}`);
        }
        patch.proceduralSpec = proc.spec;
      }
      if (layerId) {
        rgbSyncEngine.updateEffectLayer(String(layerId), patch);
        return { summary: `已更新图层 ${layerId}`, layerId };
      }
      const created = rgbSyncEngine.addEffectLayer(patch);
      if (!created) {
        throw new Error(`图层数量已达上限 (${MAX_EFFECT_LAYERS})`);
      }
      return { summary: `已新增图层「${created.name}」`, layerId: created.id, name: created.name };
    }

    case 'remove_rgb_layer': {
      const layerId = String(args?.layerId || '');
      const ok = rgbSyncEngine.removeEffectLayer(layerId);
      if (!ok) {
        throw new Error('删除失败：请确认 layerId 存在且至少保留 1 个灯效层');
      }
      return { summary: `已删除图层 ${layerId}`, layerId };
    }

    case 'apply_gif_keyframe_animation': {
      const gifCtrl = getActiveGifLightingAiController();
      const layout =
        gifCtrl?.getLayout?.() || getPresetPhysicalLayout('ansi75');
      const compiled = validateAndCompileGifKeyframeRecipe(args?.recipe, layout);
      if (!compiled.ok) {
        throw new Error(`GIF 逐键配方校验失败:\n- ${compiled.errors.join('\n- ')}`);
      }
      if (gifCtrl && typeof gifCtrl.applyCompiledAsset === 'function') {
        gifCtrl.applyCompiledAsset(compiled.asset);
        return {
          summary: `已导入「${compiled.asset.name}」(${compiled.asset.frames.length} 帧 / ${compiled.asset.keyCount} 键)`,
          appliedLive: true,
          frameCount: compiled.asset.frames.length,
          fps: compiled.asset.fps,
          warnings: compiled.warnings,
        };
      }
      setPendingGifAiRecipe(args?.recipe);
      return {
        summary: `已暂存「${compiled.asset.name}」(${compiled.asset.frames.length} 帧)，打开 GIF 灯效页后自动载入`,
        appliedLive: false,
        queued: true,
        frameCount: compiled.asset.frames.length,
        warnings: compiled.warnings,
      };
    }

    case 'paint_gif_frame': {
      const gifCtrl = getActiveGifLightingAiController();
      if (!gifCtrl || typeof gifCtrl.paintFrameSpec !== 'function') {
        throw new Error('当前未打开「GIF 实时灯效」编辑器，请先进入键盘「灯光配置 -> GIF 灯效」标签页');
      }
      const layout = gifCtrl.getLayout?.() || getPresetPhysicalLayout('ansi75');
      const rgbFrame = compileGifFrameSpec(args || {}, layout, args?.palette || {});
      const targetIdx = gifCtrl.paintFrameSpec(rgbFrame, Number.isInteger(args?.frameIndex) ? args.frameIndex : -1);
      return {
        summary: `已绘制第 ${targetIdx + 1} 帧 (${layout.keys.length} 键)`,
        frameIndex: targetIdx,
        keyCount: layout.keys.length,
      };
    }

    case 'get_lighting_prompt_guide': {
      const target = String(args?.target || 'rgb-sync').toLowerCase();
      const styleHint = String(args?.styleHint || '');
      if (target === 'gif') {
        const gifCtrl = getActiveGifLightingAiController();
        const layout = gifCtrl?.getLayout?.() || null;
        return buildGifKeyframeAiPrompt(styleHint, layout);
      }
      if (target === 'rgb-layer' || target === 'layer' || target === 'procedural') {
        return buildRgbSyncLayerAiPrompt(styleHint);
      }
      return buildRgbSyncAiPrompt(styleHint);
    }

    default:
      throw new Error(`未知工具: ${toolName}`);
  }
}

export function initAiLightingBridge() {
  if (initialized) return () => {};
  const api = typeof window !== 'undefined' ? window.electronAPI : null;
  if (!api || typeof api.onAiBridgeCommand !== 'function') {
    return () => {};
  }
  initialized = true;

  unsubCommand = api.onAiBridgeCommand(async (payload = {}) => {
    const { reqId, tool, args } = payload;
    if (!reqId) return;
    try {
      const result = await executeAiLightingTool(tool, args || {});
      api.sendAiBridgeResult?.({ reqId, ok: true, result });
    } catch (err) {
      api.sendAiBridgeResult?.({ reqId, ok: false, error: err?.message || String(err) });
    }
  });

  if (typeof api.onAiMcpStatusChange === 'function') {
    unsubStatus = api.onAiMcpStatusChange((status) => {
      emitStatus({ available: true, ...(status || {}) });
    });
  }

  let unsubAgentState = null;
  if (typeof api.onAiAgentState === 'function') {
    unsubAgentState = api.onAiAgentState((payload = {}) => {
      rgbSyncEngine.setAgentStatus(payload.state || 'idle', payload.source || 'agent', false);
    });
  }

  let unsubGameState = null;
  if (typeof api.onGameLinkState === 'function') {
    unsubGameState = api.onGameLinkState((state) => {
      rgbSyncEngine.setGameState(state || null);
    });
  }

  getAiMcpStatus().catch(() => {});

  return () => {
    unsubCommand?.();
    unsubStatus?.();
    unsubAgentState?.();
    unsubGameState?.();
    unsubCommand = null;
    unsubStatus = null;
    initialized = false;
  };
}

export { consumePendingGifAiRecipe };
