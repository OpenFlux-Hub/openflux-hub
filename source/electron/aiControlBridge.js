/**
 * OpenFlux Hub — 内建本地回环 MCP Server（Main Process / CommonJS）
 *
 * 安全约束：
 * - 默认关闭，用户显式开启后才监听
 * - 严格仅绑定 127.0.0.1（禁止 0.0.0.0）
 * - 全部 POST /mcp 请求执行恒定时间 Bearer Token 校验
 * - 仅接受受控声明式 JSON 工具调用，绝不暴露文件系统/Shell/eval
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const DEFAULT_AI_MCP_HOST = '127.0.0.1';
const DEFAULT_AI_MCP_PORT = 17420;
const MCP_PROTOCOL_VERSION = '2025-03-26';
const MAX_BODY_BYTES = 256 * 1024;
const MAX_RECENT_CALLS = 12;

const AI_MCP_TOOLS = Object.freeze([
  {
    name: 'list_connected_devices',
    description: '列出 OpenFlux Hub 当前全部已连接硬件与神光同步设备（含星闪磁轴键盘、迈从等 cap:rgb.live-frame@1 设备与画布节点）。',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'set_keyboard_color',
    description: '直接设置已连接键盘（或神光同步主层）的静态配色、亮度与可选逐键高亮（如 WASD 游戏高亮），支持星闪板载/实时帧与多品牌 RGB 键盘。',
    inputSchema: {
      type: 'object',
      properties: {
        color: { type: 'string', description: '整板主色 #RRGGBB（例如 #00E5FF）；仅传 keyColors 时可省略' },
        brightness: { type: 'integer', minimum: 0, maximum: 100, description: '亮度百分比 0..100（默认 100）' },
        deviceId: { type: 'string', description: '可选：目标设备 ID/deviceKey，留空则应用到所有支持设备' },
        mode: { type: 'string', enum: ['auto', 'onboard', 'live', 'rgb-sync'], description: '下发通道：auto 自动匹配，onboard 板载静态，live 实时帧，rgb-sync 仅神光同步' },
        keyColors: { type: 'object', description: '可选：逐键高亮映射（键名或下标 -> #RRGGBB），如 { "W": "#FF3D3D", "A": "#FF3D3D" }' },
      },
    },
  },
  {
    name: 'set_rgb_sync_control',
    description: '控制整个软件的神光同步启停、当前场景切换、主层亮度/速度以及 AI Agent 状态联动提示灯效。',
    inputSchema: {
      type: 'object',
      properties: {
        running: { type: 'boolean', description: 'true 开始推流，false 停止推流' },
        brightness: { type: 'number', minimum: 0, maximum: 100, description: '当前活跃图层亮度' },
        speed: { type: 'integer', minimum: 1, maximum: 5, description: '当前活跃图层速度 1..5' },
        sceneId: { type: 'string', description: '可选：切换目标场景 ID' },
        sceneName: { type: 'string', description: '可选：按名称切换目标场景' },
        agentState: { type: 'string', enum: ['idle', 'working', 'waiting', 'done', 'error'], description: '可选：触发非破坏性 Agent 状态灯效提示' },
      },
    },
  },
  {
    name: 'get_lighting_state',
    description: '读取当前神光同步画布、叠层、已同步设备列表以及 GIF 逐键灯效编辑器状态。',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'apply_rgb_sync_recipe',
    description: '将 OpenFlux FX v1 声明式 JSON 配方（rgb-sync-scene 多图层 或 rgb-sync-layer 单层自创动效）应用到神光同步画布。',
    inputSchema: {
      type: 'object',
      properties: {
        recipe: { type: 'object', description: 'OpenFlux FX v1 rgb-sync-scene / rgb-sync-layer JSON 对象' },
        mode: { type: 'string', enum: ['replace', 'append', 'new-canvas', 'add', 'update-active'], description: '应用模式' },
        startSync: { type: 'boolean', description: '应用后是否立即开始推流（可选）' },
      },
      required: ['recipe'],
    },
  },
  {
    name: 'create_custom_layer_effect',
    description: '创建或原地更新单个程序化自创动态灯效图层（ai-procedural，10 种纯声明式原语组合，零 eval），不影响画布上的其他图层。',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['add', 'update-active'], description: 'add 新增单层；update-active 原地更新当前选中层' },
        recipe: { type: 'object', description: '可选：完整的 OpenFlux FX v1 rgb-sync-layer JSON 对象' },
        name: { type: 'string', description: '自定义单层动效名称' },
        blendMode: { type: 'string', enum: ['screen', 'lighten', 'normal', 'overlay', 'multiply'] },
        opacity: { type: 'number', minimum: 10, maximum: 100 },
        brightness: { type: 'number', minimum: 0, maximum: 100 },
        speed: { type: 'integer', minimum: 1, maximum: 5 },
        colors: { type: 'array', items: { type: 'string' } },
        proceduralSpec: { type: 'object', description: '声明式原语规范（background, primitives[1..12], post）' },
        startSync: { type: 'boolean', description: '应用后是否立即开始推流（可选）' },
      },
    },
  },
  {
    name: 'add_or_update_rgb_layer',
    description: '在当前神光同步画布中新增或修改指定灯效层（28 款特效含 ai-procedural、5 种混合模式、变换/饱和度与自定义波形参数）。',
    inputSchema: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: '留空则新增层，传入已有 layerId 则更新该层' },
        name: { type: 'string' },
        effectId: { type: 'string' },
        blendMode: { type: 'string', enum: ['screen', 'lighten', 'normal', 'overlay', 'multiply'] },
        opacity: { type: 'number', minimum: 10, maximum: 100 },
        brightness: { type: 'number', minimum: 0, maximum: 100 },
        speed: { type: 'integer', minimum: 1, maximum: 5 },
        direction: { type: 'string', enum: ['right', 'left', 'down', 'up', 'outward', 'inward'] },
        colorMode: { type: 'string', enum: ['rainbow', 'multi', 'solid'] },
        colors: { type: 'array', items: { type: 'string' } },
        customPattern: { type: 'string', enum: ['linear', 'radial', 'conic', 'plasma', 'checker'] },
        customAngle: { type: 'number', minimum: 0, maximum: 360 },
        customScale: { type: 'number', minimum: 0.5, maximum: 4.0 },
        customSoftness: { type: 'number', minimum: 0, maximum: 100 },
        proceduralSpec: { type: 'object', description: 'ai-procedural 专用声明式原语规范' },
        rect: { type: 'object' },
      },
    },
  },
  {
    name: 'remove_rgb_layer',
    description: '删除当前神光同步画布中的指定灯效层（至少保留 1 层）。',
    inputSchema: {
      type: 'object',
      properties: {
        layerId: { type: 'string', description: '要删除的图层 ID' },
      },
      required: ['layerId'],
    },
  },
  {
    name: 'apply_gif_keyframe_animation',
    description: '将 OpenFlux FX v1 (gif-keyframe-animation) 逐键像素帧 JSON 导入 GIF 实时灯效编辑器（未打开时会暂存并在打开时自动载入）。',
    inputSchema: {
      type: 'object',
      properties: {
        recipe: { type: 'object', description: 'gif-keyframe-animation JSON 对象' },
      },
      required: ['recipe'],
    },
  },
  {
    name: 'paint_gif_frame',
    description: '在 GIF 实时灯效编辑器的指定帧（或新建帧）上绘制底色、2D 字符像素画或键名高亮。',
    inputSchema: {
      type: 'object',
      properties: {
        frameIndex: { type: 'integer', minimum: 0, description: '目标帧下标；传 -1 或大于当前帧数时新建帧' },
        fill: { type: 'string', description: '整板底色 #RRGGBB' },
        palette: { type: 'object', description: '字符到 #RRGGBB 映射表' },
        grid: { type: 'array', items: { type: 'string' }, description: '2D 字符像素画行数组' },
        keys: { type: 'object', description: '键名到 #RRGGBB 映射表' },
        indices: { type: 'object', description: '键下标到 #RRGGBB 映射表' },
      },
    },
  },
  {
    name: 'get_lighting_prompt_guide',
    description: '获取 OpenFlux FX v1 完整 AI 灯效设计提示词、字段规范与配色准则（支持 rgb-layer 单层自创动效、rgb-sync 多图层与 gif 逐键像素帧）。',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['rgb-layer', 'rgb-sync', 'gif'], description: '目标灯效模式（推荐 rgb-layer 创建全新单层动效）' },
        styleHint: { type: 'string', description: '可选风格关键词' },
      },
    },
  },
]);

function generateToken() {
  return `of_mcp_${crypto.randomBytes(18).toString('hex')}`;
}

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getConfigPath(userDataDir) {
  return path.join(String(userDataDir || ''), 'ai-mcp-bridge.json');
}

function ensureStdioProxyDeployed(userDataDir) {
  const srcPath = path.join(__dirname, 'openflux-mcp-server.mjs');
  if (!userDataDir || !fs.existsSync(srcPath)) return srcPath;
  try {
    const destDir = path.join(userDataDir, 'mcp');
    fs.mkdirSync(destDir, { recursive: true });
    const destPath = path.join(destDir, 'openflux-mcp-server.mjs');
    const srcContent = fs.readFileSync(srcPath);
    let needCopy = true;
    if (fs.existsSync(destPath)) {
      const existing = fs.readFileSync(destPath);
      if (Buffer.compare(srcContent, existing) === 0) needCopy = false;
    }
    if (needCopy) {
      fs.writeFileSync(destPath, srcContent);
    }
    return destPath;
  } catch {
    return srcPath;
  }
}

function loadBridgeConfig(userDataDir) {
  const defaults = {
    enabled: false,
    port: DEFAULT_AI_MCP_PORT,
    token: generateToken(),
  };
  if (!userDataDir) return defaults;
  try {
    const file = getConfigPath(userDataDir);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(userDataDir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(defaults, null, 2), 'utf8');
      return defaults;
    }
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const rawPort = Number(parsed?.port);
    const port = Number.isInteger(rawPort) && rawPort >= 1024 && rawPort <= 65535 ? rawPort : DEFAULT_AI_MCP_PORT;
    const token = typeof parsed?.token === 'string' && parsed.token.length >= 12 ? parsed.token : generateToken();
    return {
      enabled: Boolean(parsed?.enabled),
      port,
      token,
    };
  } catch {
    return defaults;
  }
}

function saveBridgeConfig(userDataDir, cfg) {
  if (!userDataDir) return;
  try {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(getConfigPath(userDataDir), JSON.stringify(cfg, null, 2), 'utf8');
  } catch {
    // ignore persistence errors
  }
}

function buildAiMcpSetupPrompt({
  host = DEFAULT_AI_MCP_HOST,
  port = DEFAULT_AI_MCP_PORT,
  token = '',
  stdioScriptPath = '',
  httpConfigJson = '',
  stdioConfigJson = '',
} = {}) {
  const endpointUrl = `http://${host}:${port}/mcp`;
  const toolLines = AI_MCP_TOOLS.map((t, idx) => `${idx + 1}. ${t.name} - ${t.description}`).join('\n');
  return [
    '请帮我把本地运行的 OpenFlux Hub 全软件 MCP 服务接入你当前的 MCP 配置中，并在接入完成后调用 list_connected_devices 与 get_lighting_state 验证连通性。',
    '',
    '服务信息（严格仅本机回环，可在「软件设置 -> AI 与 MCP」或「神光同步 -> AI 创作」统一开关与管理）：',
    `- 监听地址：${endpointUrl}`,
    `- 鉴权 Token：Bearer ${token || '<请在软件「设置 -> AI 与 MCP」开启服务后重新复制>'}`,
    stdioScriptPath ? `- 本地 Stdio 代理脚本：${stdioScriptPath}` : '',
    '',
    '方式一（HTTP MCP 客户端，推荐 Antigravity / Cursor / Windsurf / VS Code / Gemini CLI / Trae / OpenCode / Cherry Studio / Claude Code）：',
    '```json',
    httpConfigJson || '{}',
    '```',
    '',
    '方式二（OpenAI Codex，写入 ~/.codex/config.toml）：',
    '```toml',
    '[mcp_servers.openflux-lighting]',
    `url = "${endpointUrl}"`,
    '',
    '[mcp_servers.openflux-lighting.http_headers]',
    `Authorization = "Bearer ${token || '<OPENFLUX_MCP_TOKEN>'}"`,
    '```',
    '',
    '方式三（Stdio MCP 客户端，推荐 Claude Desktop / DeepSeek Harness / 自建 Agent 框架）：',
    '```json',
    stdioConfigJson || '{}',
    '```',
    '',
    `可用工具（共 ${AI_MCP_TOOLS.length} 个）：`,
    toolLines,
    '',
    '快捷调色示例：调用 set_keyboard_color(color="#00E5FF", brightness=85) 可直接调整已连接键盘配色；传入 keyColors 可同时高亮指定按键；调用 set_rgb_sync_control 可启停神光同步或切换场景。',
    '可选单层自创动效：若要新建一个全新的单个动态灯效（而非只组合内置预设），请先调用 get_lighting_prompt_guide(target="rgb-layer")，再用 create_custom_layer_effect 传入 pure-declarative proceduralSpec（零 eval）。',
    '',
    '可选 Agent 状态联动钩子（在当前灯效上叠加提示，不覆盖主灯效）：',
    `POST http://${host}:${port}/agent/state/{idle|working|waiting|done|error}?source=agent`,
    'Header: X-OpenFlux-Agent: 1',
    '',
    '完整 MCP 接入文档：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md',
    'OpenFlux FX v1 灯效提示词规范：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md',
  ]
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n');
}

function buildMcpVendorConfigs({
  host = DEFAULT_AI_MCP_HOST,
  port = DEFAULT_AI_MCP_PORT,
  token = '',
  stdioScriptPath = '',
} = {}) {
  const endpointUrl = `http://${host}:${port}/mcp`;
  const effectiveToken = token || '<OPENFLUX_MCP_TOKEN>';
  const effectiveStdio = stdioScriptPath || '<openflux-mcp-server.mjs>';
  const bearerHeader = `Bearer ${effectiveToken}`;

  const antigravitySnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          serverUrl: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const codexSnippet = [
    '[mcp_servers.openflux-lighting]',
    `url = "${endpointUrl}"`,
    '',
    '[mcp_servers.openflux-lighting.http_headers]',
    `Authorization = "${bearerHeader}"`,
  ].join('\n');

  const cursorSnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          url: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const claudeCodeSnippet = `claude mcp add --transport http openflux-hub "${endpointUrl}" --header "Authorization: ${bearerHeader}"`;

  const claudeDesktopSnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          command: 'node',
          args: [effectiveStdio],
          env: {
            OPENFLUX_MCP_URL: endpointUrl,
            OPENFLUX_MCP_TOKEN: effectiveToken,
          },
        },
      },
    },
    null,
    2
  );

  const geminiCliSnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          httpUrl: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const windsurfSnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          serverUrl: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const vscodeSnippet = JSON.stringify(
    {
      servers: {
        'openflux-lighting': {
          type: 'http',
          url: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const traeClineSnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          url: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const opencodeSnippet = JSON.stringify(
    {
      mcp: {
        'openflux-lighting': {
          type: 'remote',
          url: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const cherrySnippet = JSON.stringify(
    {
      mcpServers: {
        'openflux-lighting': {
          type: 'streamableHttp',
          url: endpointUrl,
          headers: { Authorization: bearerHeader },
        },
      },
    },
    null,
    2
  );

  const harnessSnippet = JSON.stringify(
    {
      name: 'openflux-lighting',
      transport: 'stdio',
      command: 'node',
      args: [effectiveStdio],
      env: {
        OPENFLUX_MCP_URL: endpointUrl,
        OPENFLUX_MCP_TOKEN: effectiveToken,
      },
      httpFallback: {
        url: endpointUrl,
        headers: { Authorization: bearerHeader },
      },
    },
    null,
    2
  );

  return [
    {
      id: 'antigravity',
      name: 'Antigravity',
      transport: 'http',
      configPath: '~/.gemini/antigravity/mcp_config.json',
      note: 'Google Antigravity 原生 MCP 配置，粘贴到 mcp_config.json 后刷新即可',
      snippet: antigravitySnippet,
    },
    {
      id: 'codex',
      name: 'OpenAI Codex',
      transport: 'toml',
      configPath: '~/.codex/config.toml',
      note: 'OpenAI Codex CLI / Desktop 专用 TOML 配置段落，直接追加到 config.toml',
      snippet: codexSnippet,
    },
    {
      id: 'cursor',
      name: 'Cursor',
      transport: 'http',
      configPath: '.cursor/mcp.json',
      note: 'Streamable HTTP 直连，粘贴到全局或项目 .cursor/mcp.json',
      snippet: cursorSnippet,
    },
    {
      id: 'claude-code',
      name: 'Claude Code',
      transport: 'cli',
      configPath: '终端 CLI 一行接入',
      note: '在终端执行后即可让 Claude Code 直接控制键盘配色与灯效',
      snippet: claudeCodeSnippet,
    },
    {
      id: 'claude-desktop',
      name: 'Claude Desktop',
      transport: 'stdio',
      configPath: '%APPDATA%\\Claude\\claude_desktop_config.json',
      note: '通过内置本地 Stdio 代理脚本桥接至 127.0.0.1',
      snippet: claudeDesktopSnippet,
    },
    {
      id: 'gemini-cli',
      name: 'Gemini CLI',
      transport: 'http',
      configPath: '~/.gemini/settings.json',
      note: 'Gemini CLI 使用 httpUrl 字段直连本机回环 MCP 服务',
      snippet: geminiCliSnippet,
    },
    {
      id: 'windsurf',
      name: 'Windsurf',
      transport: 'http',
      configPath: '~/.codeium/windsurf/mcp_config.json',
      note: '使用 serverUrl + headers 鉴权直连本机回环',
      snippet: windsurfSnippet,
    },
    {
      id: 'vscode',
      name: 'VS Code / Copilot',
      transport: 'http',
      configPath: '.vscode/mcp.json',
      note: '符合 VS Code MCP servers 规范，支持 Copilot Agent 模式',
      snippet: vscodeSnippet,
    },
    {
      id: 'trae-cline',
      name: 'Trae / Cline / Roo',
      transport: 'http',
      configPath: 'Trae / Cline / Roo Code MCP 设置',
      note: '适用于 Trae、Cline、Roo Code 等 IDE 插件的 HTTP MCP 配置',
      snippet: traeClineSnippet,
    },
    {
      id: 'opencode',
      name: 'OpenCode',
      transport: 'http',
      configPath: 'opencode.json',
      note: 'OpenCode 远程/回环 MCP 配置（type: remote）',
      snippet: opencodeSnippet,
    },
    {
      id: 'cherry-studio',
      name: 'Cherry Studio / DeepSeek',
      transport: 'http',
      configPath: 'Cherry Studio / Chatbox -> MCP -> Streamable HTTP',
      note: '适用于 Cherry Studio、Chatbox 等常搭配 DeepSeek API 使用的桌面端',
      snippet: cherrySnippet,
    },
    {
      id: 'agent-harness',
      name: 'Agent Harness / 通用',
      transport: 'stdio',
      configPath: 'DeepSeek Harness / MCP SDK / 自建 Agent',
      note: '适用于 DeepSeek Harness、OpenAI Agents SDK、LangGraph、MCP Inspector 等通用框架',
      snippet: harnessSnippet,
    },
  ];
}

function buildMcpClientConfigs({ host = DEFAULT_AI_MCP_HOST, port = DEFAULT_AI_MCP_PORT, token = '', stdioScriptPath = '' } = {}) {
  const endpointUrl = `http://${host}:${port}/mcp`;
  const httpConfig = {
    mcpServers: {
      'openflux-lighting': {
        url: endpointUrl,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    },
  };
  const stdioConfig = {
    mcpServers: {
      'openflux-lighting': {
        command: 'node',
        args: [stdioScriptPath],
        env: {
          OPENFLUX_MCP_URL: endpointUrl,
          OPENFLUX_MCP_TOKEN: token,
        },
      },
    },
  };
  const httpConfigJson = JSON.stringify(httpConfig, null, 2);
  const stdioConfigJson = JSON.stringify(stdioConfig, null, 2);
  const vendorConfigs = buildMcpVendorConfigs({
    host,
    port,
    token,
    stdioScriptPath,
  });
  const aiSetupPrompt = buildAiMcpSetupPrompt({
    host,
    port,
    token,
    stdioScriptPath,
    httpConfigJson,
    stdioConfigJson,
  });
  return {
    endpointUrl,
    httpConfigJson,
    stdioConfigJson,
    vendorConfigs,
    aiSetupPrompt,
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function writeJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function buildAgentHookSnippets({ host = DEFAULT_AI_MCP_HOST, port = DEFAULT_AI_MCP_PORT } = {}) {
  const baseUrl = `http://${host}:${port}/agent/state`;
  const curlDone = `curl.exe -s -o NUL -m 1 -X POST -H "X-OpenFlux-Agent: 1" "${baseUrl}/done?source=claude"`;
  const claudeCodeHooks = {
    hooks: {
      UserPromptSubmit: [{ hooks: [{ type: 'command', command: `curl.exe -s -o NUL -m 1 -X POST -H "X-OpenFlux-Agent: 1" "${baseUrl}/working?source=claude"` }] }],
      Notification: [{ hooks: [{ type: 'command', command: `curl.exe -s -o NUL -m 1 -X POST -H "X-OpenFlux-Agent: 1" "${baseUrl}/waiting?source=claude"` }] }],
      Stop: [{ hooks: [{ type: 'command', command: curlDone }] }],
    },
  };
  return {
    baseUrl,
    curlCommand: curlDone,
    claudeCodeHooksJson: JSON.stringify(claudeCodeHooks, null, 2),
  };
}

function createAiControlBridge(options = {}) {
  const {
    userDataDir = '',
    executeRendererCommand = async () => {
      throw new Error('Renderer bridge unavailable');
    },
    getPromptGuide = () => 'OpenFlux FX v1 guide unavailable',
    onStatusChange = null,
    onAgentState = null,
    initialPort = null,
    initialEnabled = null,
  } = options;

  const config = loadBridgeConfig(userDataDir);
  if (Number.isInteger(initialPort) && initialPort >= 0 && initialPort <= 65535) {
    config.port = initialPort;
  }
  if (typeof initialEnabled === 'boolean') {
    config.enabled = initialEnabled;
  }

  let server = null;
  let running = false;
  let boundPort = config.port;
  let lastError = null;
  let recentCalls = [];
  const stdioScriptPath = ensureStdioProxyDeployed(userDataDir);

  const getStatus = () => {
    const effectivePort = running ? boundPort : config.port;
    const configs = buildMcpClientConfigs({
      host: DEFAULT_AI_MCP_HOST,
      port: effectivePort,
      token: config.token,
      stdioScriptPath,
    });
    return {
      enabled: config.enabled,
      running,
      host: DEFAULT_AI_MCP_HOST,
      port: effectivePort,
      endpointUrl: configs.endpointUrl,
      token: config.token,
      stdioScriptPath,
      httpConfigJson: configs.httpConfigJson,
      stdioConfigJson: configs.stdioConfigJson,
      vendorConfigs: configs.vendorConfigs,
      aiSetupPrompt: configs.aiSetupPrompt,
      agentHooks: buildAgentHookSnippets({ host: DEFAULT_AI_MCP_HOST, port: effectivePort }),
      toolCount: AI_MCP_TOOLS.length,
      tools: AI_MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
      recentCalls: recentCalls.slice(),
      lastError,
    };
  };

  const emitStatus = () => {
    if (typeof onStatusChange === 'function') {
      try {
        onStatusChange(getStatus());
      } catch {
        // isolate subscriber error
      }
    }
  };

  const recordCall = (tool, ok, summary = '') => {
    recentCalls.unshift({
      tool,
      ok: Boolean(ok),
      summary: String(summary || '').slice(0, 80),
      at: new Date().toISOString(),
    });
    if (recentCalls.length > MAX_RECENT_CALLS) {
      recentCalls = recentCalls.slice(0, MAX_RECENT_CALLS);
    }
  };

  const handleMcpRequest = async (reqObj) => {
    const { id, method, params } = reqObj || {};
    const hasId = Object.prototype.hasOwnProperty.call(reqObj || {}, 'id') && id !== undefined;

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return { notification: true };
    }
    if (method === 'initialize') {
      return {
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: { listChanged: false },
              resources: { listChanged: false },
            },
            serverInfo: {
              name: 'openflux-lighting-mcp',
              version: '1.0.0',
            },
          },
        },
      };
    }
    if (method === 'ping') {
      return { body: { jsonrpc: '2.0', id, result: {} } };
    }
    if (method === 'tools/list') {
      return { body: { jsonrpc: '2.0', id, result: { tools: AI_MCP_TOOLS } } };
    }
    if (method === 'resources/list') {
      return {
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            resources: [
              {
                uri: 'openflux://guide/lighting-prompt',
                name: 'OpenFlux FX v1 灯效提示词规范',
                mimeType: 'text/markdown',
                description: '神光同步多叠层与 GIF 逐键像素帧完整编写指南',
              },
            ],
          },
        },
      };
    }
    if (method === 'resources/read') {
      const uri = String(params?.uri || '');
      if (uri !== 'openflux://guide/lighting-prompt') {
        return {
          body: { jsonrpc: '2.0', id, error: { code: -32002, message: `Unknown resource: ${uri}` } },
        };
      }
      return {
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'text/markdown',
                text: String(getPromptGuide('all') || ''),
              },
            ],
          },
        },
      };
    }
    if (method === 'tools/call') {
      const toolName = String(params?.name || '');
      const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      if (!AI_MCP_TOOLS.some((t) => t.name === toolName)) {
        return {
          body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } },
        };
      }
      try {
        const result = await executeRendererCommand(toolName, toolArgs);
        const text = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
        recordCall(toolName, true, result?.summary || '执行成功');
        emitStatus();
        return {
          body: {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text }],
              isError: false,
            },
          },
        };
      } catch (err) {
        const msg = err?.message || String(err);
        recordCall(toolName, false, msg);
        emitStatus();
        return {
          body: {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: msg }],
              isError: true,
            },
          },
        };
      }
    }

    if (!hasId) return { notification: true };
    return {
      body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } },
    };
  };

  const start = async () => {
    if (running && server) return getStatus();
    await new Promise((resolve, reject) => {
      const srv = http.createServer(async (req, res) => {
        const urlObj = new URL(req.url || '/', `http://${DEFAULT_AI_MCP_HOST}`);

        if (req.method === 'GET' && urlObj.pathname === '/health') {
          writeJson(res, 200, {
            ok: true,
            service: 'openflux-lighting-mcp',
            version: '1.0.0',
            toolCount: AI_MCP_TOOLS.length,
          });
          return;
        }

        if (req.method === 'POST' && urlObj.pathname.startsWith('/agent/state/')) {
          const match = urlObj.pathname.match(/^\/agent\/state\/(idle|working|waiting|done|error)$/);
          if (!match) {
            writeJson(res, 400, { ok: false, error: 'Invalid agent state' });
            return;
          }
          const authHeader = String(req.headers.authorization || '');
          const provided = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
          const hasAgentHdr = String(req.headers['x-openflux-agent'] || '') === '1';
          if (!hasAgentHdr && !constantTimeEquals(provided, config.token)) {
            writeJson(res, 401, { ok: false, error: 'Unauthorized: provide X-OpenFlux-Agent: 1 or Bearer token' });
            return;
          }
          const state = match[1];
          const source = String(urlObj.searchParams.get('source') || 'agent').slice(0, 24);
          recordCall(`agent:${state}`, true, `source=${source}`);
          if (typeof onAgentState === 'function') {
            try {
              onAgentState({ state, source });
            } catch {
              // ignore callback error
            }
          }
          emitStatus();
          writeJson(res, 200, { ok: true, state, source });
          return;
        }

        if (req.method === 'POST' && urlObj.pathname === '/mcp') {
          const authHeader = String(req.headers.authorization || '');
          const provided = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
          if (!constantTimeEquals(provided, config.token)) {
            writeJson(res, 401, {
              jsonrpc: '2.0',
              id: null,
              error: { code: -32001, message: 'Unauthorized: invalid Bearer token' },
            });
            return;
          }
          let reqObj;
          try {
            reqObj = await readJsonBody(req);
          } catch (err) {
            writeJson(res, 400, {
              jsonrpc: '2.0',
              id: null,
              error: { code: -32700, message: err?.message || 'Invalid JSON' },
            });
            return;
          }
          const outcome = await handleMcpRequest(reqObj);
          if (outcome.notification) {
            res.writeHead(204);
            res.end();
            return;
          }
          writeJson(res, 200, outcome.body);
          return;
        }

        writeJson(res, 404, { ok: false, error: 'Not found' });
      });

      srv.on('error', (err) => {
        lastError = err?.message || String(err);
        running = false;
        server = null;
        emitStatus();
        reject(err);
      });

      srv.listen(config.port, DEFAULT_AI_MCP_HOST, () => {
        const addr = srv.address();
        server = srv;
        running = true;
        boundPort = typeof addr === 'object' && addr ? addr.port : config.port;
        lastError = null;
        emitStatus();
        resolve();
      });
    });
    return getStatus();
  };

  const stop = async () => {
    if (!server) {
      running = false;
      emitStatus();
      return getStatus();
    }
    const srv = server;
    server = null;
    running = false;
    await new Promise((resolve) => srv.close(() => resolve()));
    emitStatus();
    return getStatus();
  };

  const configure = async (patch = {}) => {
    const prevPort = config.port;
    if (patch.rotateToken) {
      config.token = generateToken();
    }
    if (patch.port !== undefined) {
      const nextPort = Number(patch.port);
      if (Number.isInteger(nextPort) && nextPort >= 1024 && nextPort <= 65535) {
        config.port = nextPort;
      }
    }
    if (typeof patch.enabled === 'boolean') {
      config.enabled = patch.enabled;
    }
    saveBridgeConfig(userDataDir, config);

    if (config.enabled) {
      if (running && prevPort !== config.port) {
        await stop();
      }
      try {
        await start();
      } catch (err) {
        lastError = err?.message || String(err);
      }
    } else if (running) {
      await stop();
    }
    emitStatus();
    return getStatus();
  };

  const dispose = async () => {
    await stop();
  };

  return {
    getStatus,
    start,
    stop,
    configure,
    dispose,
  };
}

module.exports = {
  DEFAULT_AI_MCP_HOST,
  DEFAULT_AI_MCP_PORT,
  AI_MCP_TOOLS,
  ensureStdioProxyDeployed,
  buildMcpClientConfigs,
  buildMcpVendorConfigs,
  buildAiMcpSetupPrompt,
  buildAgentHookSnippets,
  createAiControlBridge,
};
