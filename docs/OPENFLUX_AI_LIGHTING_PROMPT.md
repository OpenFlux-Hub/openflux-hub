# OpenFlux FX v1 — AI 灯效配方与外部 Agent MCP 接入指南

本文档定义 OpenFlux Hub 的两套声明式 AI 灯效配方格式（`OpenFlux FX v1`）以及内建本地 MCP Server 的接入方式。全部配方均为 **100% 纯声明式 JSON**，严禁 `eval` 或任意 JS 脚本执行。

## 一、神光同步多叠层配方 (`kind: "rgb-sync-scene"`)

适用于跨键盘、鼠标、灯条、主板、水冷、风扇的 2D 空间叠加灯效。

```json
{
  "openflux": "fx",
  "v": 1,
  "kind": "rgb-sync-scene",
  "meta": { "name": "赛博雨夜双层", "author": "作者名", "description": "深紫星云底色叠加青电斜向流星" },
  "mode": "replace",
  "layers": [
    {
      "name": "深紫星云底",
      "effectId": "nebula",
      "blendMode": "normal",
      "opacity": 100,
      "brightness": 74,
      "speed": 2,
      "direction": "right",
      "colorMode": "multi",
      "colors": ["#1E1B4B", "#6D28D9", "#EC4899"],
      "rect": { "x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0, "rotation": 0 }
    },
    {
      "name": "青电斜向流星",
      "effectId": "meteor",
      "blendMode": "screen",
      "opacity": 92,
      "brightness": 100,
      "speed": 4,
      "direction": "right",
      "colorMode": "multi",
      "colors": ["#00E5FF", "#38BDF8", "#F472B6"],
      "rect": { "x": 0.04, "y": 0.04, "w": 0.92, "h": 0.92, "rotation": 0 }
    }
  ]
}
```

- **可用特效 (`effectId`, 27 款)**：`steady` / `breathing` / `aurora` / `expansion` / `wave` / `rainbow` / `time-cycle` / `music` / `screen` / `cyber-neon` / `lava` / `nebula` / `meteor` / `starfield` / `fire` / `rain-ripple` / `radar` / `custom-shader` / `sakura-drift` / `heartbeat-bloom` / `ink-jiangnan` / `frost-tide` / `dual-slash` / `prism-triangle` / `blue-rose` / `ember-cat` / `ai-procedural`
- **混合模式 (`blendMode`, 5 种)**：`normal` / `screen` / `lighten` / `overlay` / `multiply`
- **图层数量上限**：`10` 层
- **纯声明式安全校验**：仅接受 OpenFlux FX v1 纯数据 JSON；任何包含可执行脚本字段（`kind: "script"` / `code` / `eval`）的输入都会被自动拦截并提示改写为纯声明式 `rgb-sync-layer`。

## 一点五、单图层自创动效配方 (`kind: "rgb-sync-layer"`)

当内置动效不够惊艳时，可通过 `effectId: "ai-procedural"` + `proceduralSpec` 在**单个图层内**叠加 1~12 个确定性原语（`wave` / `orb` / `ring` / `beam` / `stripe` / `vortex` / `heart` / `star` / `sparkle` / `field`），支持 `background`、`post` 后处理及 `audioMod`（`none` / `bass` / `mid` / `treble` / `beat`），零 `eval` / 零 JS 脚本执行。

- **`mode: "add"`**：新增一个独立单图层，不覆盖画布上其他图层。
- **`mode: "update-active"`**：原地替换当前选中的单个图层。
- **MCP 专用工具**：`create_custom_layer_effect`（配合 `get_lighting_prompt_guide(target="rgb-layer")` 使用）。

## 二、GIF 逐键像素帧配方 (`kind: "gif-keyframe-animation"`)

适用于键盘「GIF 实时灯效」编辑器，支持导入后逐键手动微调每一帧。

```json
{
  "openflux": "fx",
  "v": 1,
  "kind": "gif-keyframe-animation",
  "meta": { "name": "赛博心跳爱心", "author": "作者名" },
  "fps": 10,
  "loop": true,
  "tweenSteps": 2,
  "palette": { ".": "#0D0722", "h": "#EC4899", "c": "#FFF0F8" },
  "frames": [
    { "grid": ["....hh.hh....", "...hchhhch...", "....hhhhh....", ".....hhh.....", "......h......"] },
    { "grid": ["...hhh.hhh...", "..hcchhhcch..", "...hhhhhhh...", "....hhhhh....", ".....hhh....."] }
  ]
}
```

- **`fill`**：整板底色 `#RRGGBB`
- **`grid` + `palette`**：2D 字符像素画，自动按物理键帽 `(u, v)` 坐标映射，适配 60%~104 键任意配列
- **`keys`**：按标准键名与常用别名精准着色（如 `WASD`、`SPACE`、`ENTER`、`ESC`、方向键）
- **`tweenSteps`**：`0~4` 帧间自动线性补间（总编译上限 `48` 帧）

## 三、外部 Agent / 本地 MCP Server 接入

在 **神光同步 → AI 创作 → 外部 Agent / MCP 直控** 中开启本地 MCP 服务：

- **默认监听地址**：严格仅绑定 `http://127.0.0.1:17420/mcp`（Bearer Token 鉴权，默认关闭）
- **Stdio 零依赖代理**：开启后自动释放至用户数据目录 `userData/mcp/openflux-mcp-server.mjs`，可直接接入 Cursor、Antigravity、Claude Desktop、Windsurf、Cline 等客户端
- **暴露的 8 个工具**：
  1. `get_lighting_state` — 读取当前神光同步画布/叠层/设备与 GIF 编辑器状态
  2. `apply_rgb_sync_recipe` — 应用多叠层或单层自创动效 JSON 配方
  3. `create_custom_layer_effect` — 创建或原地更新单个程序化自创动态灯效图层（`ai-procedural`）
  4. `add_or_update_rgb_layer` — 新增或更新单个灯效层参数（含 `proceduralSpec`）
  5. `remove_rgb_layer` — 删除指定灯效层
  6. `apply_gif_keyframe_animation` — 生成并导入 GIF 逐键像素帧序列
  7. `paint_gif_frame` — 在 GIF 编辑器指定帧上绘制底色、像素网格或键名
  8. `get_lighting_prompt_guide` — 获取完整 AI 提示词与 JSON 规范（`target`: `rgb-layer` / `rgb-sync` / `gif`）
- **暴露的 Resource**：`openflux://guide/lighting-prompt`
