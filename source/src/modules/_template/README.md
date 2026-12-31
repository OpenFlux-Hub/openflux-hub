# OpenFlux Hub 设备扩展三模式开发模板

复制对应模板到 `source/src/modules/<vendor>-<category>/`（或独立分仓 `ext-<vendor>-<category>`）即可开始开发。完整规范请参考 [EXTENSION_SDK_V1.md](../../../../docs/extension-sdk/EXTENSION_SDK_V1.md) 与 [EXTENSION_QUALITY_METRICS.md](../../../../docs/extension-sdk/EXTENSION_QUALITY_METRICS.md)。

## 30 秒选型

| 模板文件 | 模式 | `supportMode` | 适用场景 |
| :--- | :--- | :--- | :--- |
| `mode-a-capability-only.js` | 模式 A：纯能力桥接 | `"capability-only"` | 不想写完整驱动 UI，只想接入「自动切板载」「神光同步」「真实电量」等 1~N 项跨品牌能力（自动使用宿主内置概览页） |
| `mode-b-standalone-driver.js` | 模式 B：纯独立驱动 | `"standalone-driver"` | 专注打磨本品牌完整驱动页，不需要对接跨品牌功能插件（`provides: []`） |
| `index.js` | 模式 C：全栈驱动 | `"full-driver"` | 既有完整驱动页，又按需增量开放跨品牌插件能力 |
| `KeyboardWorkspaceTemplate.jsx` | UI 骨架：键盘 | 配合模式 B / C | 基于 `DriverWorkspaceShell` 的 65%/75% 键盘工作区极简模板（含 RT 卡片与机型独有扩展位示例） |
| `MouseWorkspaceTemplate.jsx` | UI 骨架：鼠标 | 配合模式 B / C | 基于 `DriverWorkspaceShell` 的鼠标俯视/底视 SVG 舞台与 DPI/按键/宏/休眠模板 |

## 工作区 UI 骨架复用方式

1. 复制 `KeyboardWorkspaceTemplate.jsx` 或 `MouseWorkspaceTemplate.jsx` 到 `source/src/modules/<vendor>-<category>/`（或独立扩展仓 `ext-<vendor>-<category>`）。
2. 在插件入口 `index.js` 中直接导入并导出：`export const WorkspaceComponent = KeyboardWorkspaceTemplate;`（或 `MouseWorkspaceTemplate`）。
3. **导入路径差异**：模板默认使用 `'../../ui-kit/index.js'`，以便在主仓内直接运行 `vite build` 与相对路径单测；若复制到独立扩展仓（`ext-*`），请改为 `import { ... } from '@astraflux/ui-kit';`。
4. **替换舞台与接入协议**：将鼠标占位 SVG 替换为 `assets/mouse-top.svg` / `assets/mouse-bottom.svg`；按硬件真实能力裁剪或追加配置项（如 RT 卡片内的「高精度 RT」示例区），不支持的功能必须隐藏。
5. **保留统一滚动与主题变量**：保留 `flex-1 min-h-0 overflow-y-auto custom-scrollbar` 防截断容器，严禁改用原生 `<input type="range">` / `<select>` 或硬编码 `#FFFFFF` / `#000000` 底色。

## 本地体检与打包命令

```powershell
# 1. 运行 6 项自动门禁体检
node source/tools/verify-ext.mjs source/src/modules/<your-ext-id>

# 2. 单文件编译并打包签名 .afext（可选）
node source/tools/build-afext.mjs source/src/modules/<your-ext-id>
```

## 安全与质量红线
- 严禁携带 `.node` / `.exe` / `.dll` 原生模块，严禁固件刷写与出厂校准擦除指令。
- 严禁声明系统标准键鼠输入页（`0x0001:0x0002` / `0x0001:0x0006`）。
- 严禁调用原生 `alert` / `confirm` / `prompt`，全文件零 Emoji。
- `match()` 必须纯同步、零 I/O；WebHID 读写必须严格串行。
