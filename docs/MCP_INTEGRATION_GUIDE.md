# OpenFlux Hub 本地灯光 MCP 接入指南

本文档面向 **Cursor、Antigravity、Claude Desktop、Claude Code、Windsurf、Cline** 等支持 MCP（Model Context Protocol）的 AI Agent 工具，说明如何在纯本地安全前提下接入 **OpenFlux Hub** 的神光同步与 GIF 逐帧灯光控制能力。

---

## 1. 安全边界与设计原则

- **默认关闭**：本地 MCP 服务默认不启动，仅在用户于 **「软件设置 -> AI 与 MCP」** 或 **「神光同步 -> AI 创作」** 手动打开开关后运行（两处实时同步，全软件共用同一服务）。
- **严格回环地址**：仅监听 `127.0.0.1`（默认端口 `17420`），绝不监听 `0.0.0.0` 或对外网暴露。
- **鉴权保护**：`/mcp` 端点强制校验 `Authorization: Bearer <TOKEN>`（恒定时间比较防时序攻击）；`/agent/state/*` 状态回调端点校验 `X-OpenFlux-Agent: 1` 或 Bearer Token。
- **声明式安全**：仅接受 OpenFlux FX v1 声明式 JSON 配方与像素网格数据，严禁 `eval` / `new Function` 或执行任何 JS 脚本。

---

## 2. 最快方式：一键发给 AI 自动接入

1. 打开 OpenFlux Hub 客户端，进入 **软件设置 -> AI 与 MCP**（或 **神光同步 -> AI 创作**）。
2. 开启 **启用全软件本地 MCP 服务** 开关。
3. 在「MCP 客户端 / 厂商接入配置」中选择 Antigravity / OpenAI Codex / Cursor / Claude Code / Claude Desktop / Gemini CLI / Windsurf / VS Code / Cherry Studio，点击复制对应配置，或点击 **「一键复制发给 AI（自动接入）」**。

![设置 AI 与 MCP 本地服务与客户端配置](./assets/guide-v1.3/04-ai-mcp-settings.png)

::: warning 保护你的本地访问密钥
截图中的 `of_mcp_YOUR_TOKEN_HERE` 为脱敏占位示例。你的本机 Bearer Token 仅在本地生效，不要粘贴到公开仓库或发给不可信第三方；若意外泄漏，点击界面上的 **「重置」** 即可立即作废旧密钥。
:::

### 通用提示词模板（手动使用）

```text
请帮我把本地运行的 OpenFlux Hub 灯光 MCP 服务接入你当前的 MCP 配置中，并在接入完成后调用 get_lighting_state 验证连通性。

服务信息：
- 监听地址：http://127.0.0.1:17420/mcp（仅本机回环）
- 鉴权方式：Authorization: Bearer <你的本地 Token，在软件「AI 创作」卡片查看>

方式一（HTTP Streamable / SSE MCP 客户端，推荐）：
{
  "mcpServers": {
    "openflux-lighting": {
      "url": "http://127.0.0.1:17420/mcp",
      "headers": {
        "Authorization": "Bearer <OPENFLUX_MCP_TOKEN>"
      }
    }
  }
}

方式二（Stdio MCP 客户端，例如 Claude Desktop）：
{
  "mcpServers": {
    "openflux-lighting": {
      "command": "node",
      "args": ["<openflux-mcp-server.mjs 完整路径>"],
      "env": {
        "OPENFLUX_MCP_URL": "http://127.0.0.1:17420/mcp",
        "OPENFLUX_MCP_TOKEN": "<OPENFLUX_MCP_TOKEN>"
      }
    }
  }
}

可用工具（11 个）：
1. list_connected_devices - 列出 OpenFlux Hub 当前全部已连接硬件与神光同步设备
2. set_keyboard_color - 直接设置已连接键盘（或神光同步主层）的静态配色、亮度与可选逐键高亮
3. set_rgb_sync_control - 控制神光同步启停、场景切换、主层亮度/速度与 Agent 状态灯效
4. get_lighting_state - 查询神光同步运行状态、画布图层、在线设备与当前键盘配列
5. apply_rgb_sync_recipe - 应用 OpenFlux FX v1 多图层配方 (rgb-sync-scene) 或单层自创动效 (rgb-sync-layer)
6. create_custom_layer_effect - 创建或原地更新单个程序化自创动态灯效图层（ai-procedural，10 种纯声明式原语，零 eval）
7. add_or_update_rgb_layer - 在当前画布新增或更新单个灯效层（28 款特效含 ai-procedural）
8. remove_rgb_layer - 删除指定 ID 的灯效层
9. apply_gif_keyframe_animation - 生成并应用 GIF 逐键像素关键帧动画
10. paint_gif_frame - 在指定 GIF 帧上逐键上色绘制
11. get_lighting_prompt_guide - 读取完整 OpenFlux FX v1 规范文档（target: rgb-layer | rgb-sync | gif）
```

---

## 3. 各客户端配置位置参考

| 客户端 | 配置文件路径 / 方式 | 推荐模式 |
| :--- | :--- | :--- |
| Antigravity | `~/.gemini/antigravity/mcp_config.json` | HTTP |
| OpenAI Codex | `~/.codex/config.toml`（`[mcp_servers.openflux-lighting]`） | TOML / HTTP |
| Cursor | `~/.cursor/mcp.json` 或工作区 `.cursor/mcp.json` | HTTP |
| Claude Code | `claude mcp add --transport http openflux-hub ...` | CLI / HTTP |
| Claude Desktop | `%APPDATA%\Claude\claude_desktop_config.json` | Stdio |
| Gemini CLI | `~/.gemini/settings.json`（`httpUrl`） | HTTP |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` | HTTP |
| VS Code / Copilot | `.vscode/mcp.json` | HTTP |
| Trae / Cline / Roo | IDE 插件 MCP 设置面板 | HTTP |
| OpenCode | `opencode.json`（`type: remote`） | HTTP |
| Cherry Studio / DeepSeek | Cherry Studio / Chatbox -> MCP -> Streamable HTTP | HTTP |
| Agent Harness / 通用 | DeepSeek Harness / MCP SDK / 自建 Agent | Stdio / HTTP |

> 提示：在 OpenFlux Hub 客户端内点击「复制 HTTP 配置」或「复制 Stdio 配置」即可自动填入本机真实端口、Token 与代理脚本路径，无需手填占位符。

---

## 4. AI Agent 状态联动钩子（非破坏性叠层提示）

当 Agent 正在执行任务、等待确认、已完成或出错时，可在本地直接 POST 状态至 OpenFlux Hub，在当前灯效上方叠加呼吸/扫光提醒（不覆盖你的主灯效）：

```text
POST http://127.0.0.1:17420/agent/state/{idle|working|waiting|done|error}?source=claude
Header: X-OpenFlux-Agent: 1
```

Windows PowerShell / CMD 示例（任务完成绿光扫屏）：

```bat
curl.exe -s -o NUL -m 1 -X POST -H "X-OpenFlux-Agent: 1" "http://127.0.0.1:17420/agent/state/done?source=claude"
```

在「神光同步 -> 场景 -> Agent 状态联动」卡片中可直接一键复制完整 Claude Code `hooks` JSON 配置。

---

## 5. 常见问题

- **连接返回 `401 Unauthorized`**：说明 Bearer Token 不匹配或已在软件中点击「重置密钥」，请在软件内重新复制最新配置。
- **连接被拒绝（Connection Refused）**：确认 OpenFlux Hub 客户端正在运行，且「外部 Agent / MCP 直控」开关已开启。
- **没有连接实体键盘也能调试吗**：可以。神光同步画布内默认提供模拟外设舞台，接入 MCP 后可直接看到多图层灯光与 GIF 逐帧预览变化。
