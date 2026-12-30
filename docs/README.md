# OpenFlux Hub 开发者文档总索引

> **English Quick Navigation**
> All normative specs are currently maintained in Simplified Chinese with standard English API/JSON/schema identifiers. Pull requests adding English or Japanese documentation translations are welcome.
> - Extension SDK v1 (Core Contract & Multi-Category Devices): [`extension-sdk/EXTENSION_SDK_V1.md`](./extension-sdk/EXTENSION_SDK_V1.md)
> - Shared UI-Kit Quick Reference (`@astraflux/ui-kit`): [`extension-sdk/UI_KIT_CATALOG.md`](./extension-sdk/UI_KIT_CATALOG.md)
> - Theme SDK & Bottom-Dock Layout: [`theme-sdk/THEME_SDK_SPEC.md`](./theme-sdk/THEME_SDK_SPEC.md) · Example: [`theme-sdk/examples/bottom-dock-minimal.af-theme.json`](./theme-sdk/examples/bottom-dock-minimal.af-theme.json)
> - Local AI / MCP Integration: [`MCP_INTEGRATION_GUIDE.md`](./MCP_INTEGRATION_GUIDE.md) · Lighting Prompt: [`OPENFLUX_AI_LIGHTING_PROMPT.md`](./OPENFLUX_AI_LIGHTING_PROMPT.md)
> - Native Rust Daemon Architecture: [`NATIVE_DAEMON_ARCHITECTURE.md`](./NATIVE_DAEMON_ARCHITECTURE.md)

---

## 一、扩展开发 SDK v1（设备驱动 & 功能插件）

| 文档 | 内容摘要 | 适合人群 |
| :--- | :--- | :--- |
| [EXTENSION_SDK_V1.md](./extension-sdk/EXTENSION_SDK_V1.md) | 0 内置驱动空壳底座、`manifest.json` 契约、8 类外设支持、能力总线与互斥租约、i18n 备注提醒、键盘矩阵/GIF/耳机音箱示例、布局解耦与 10 分钟 Quickstart | 所有扩展与 AI 开发者 |
| [UI_KIT_CATALOG.md](./extension-sdk/UI_KIT_CATALOG.md) | `@astraflux/ui-kit` 壳层、语义容器、受控外设组件与主题 CSS 令牌速查 | 编写前端界面的扩展作者 |
| [EXTENSION_QUALITY_METRICS.md](./extension-sdk/EXTENSION_QUALITY_METRICS.md) | 性能功耗、WebHID 串行稳健性、硬件真实性、主题解耦与 6 项门禁 PR 验收清单 | 扩展提交者 / 维护者 |
| [OPEN_RGB_AND_PROTOCOL_PORTING_GUIDE.md](./extension-sdk/OPEN_RGB_AND_PROTOCOL_PORTING_GUIDE.md) | 跨品牌灯光协议移植、`cap:rgb.live-frame@1` 能力实现与多灯珠大键坐标规范 | 灯光协议贡献者 |
| [COMMUNITY_ORG_GUIDE.md](./COMMUNITY_ORG_GUIDE.md) | 社区组织架构、多仓库协作流程与提交流程指南 | 社区协作者 |

---

## 二、主题与布局开发

| 文档 / 示例 | 内容摘要 |
| :--- | :--- |
| [THEME_SDK_SPEC.md](./theme-sdk/THEME_SDK_SPEC.md) | 单文件 `.af-theme.json` 完整规范、色彩/字体/光学参数、组件预设与 `layout.navPosition`（`left \| bottom \| top`）布局切换 |
| [bottom-dock-minimal.af-theme.json](./theme-sdk/examples/bottom-dock-minimal.af-theme.json) | 可直接导入的底部居中悬浮 Dock 布局最小主题示例 |
| [starter-theme.af-theme.json](../source/src/theme/templates/starter-theme.af-theme.json) | 标准入门单文件主题模板 |

---

## 三、AI Agent / MCP 与灯效创作

| 文档 | 内容摘要 |
| :--- | :--- |
| [MCP_INTEGRATION_GUIDE.md](./MCP_INTEGRATION_GUIDE.md) | 本地回环 MCP 服务安全边界、11 个控制工具、12 类客户端配置路径与 Agent 状态钩子 |
| [OPENFLUX_AI_LIGHTING_PROMPT.md](./OPENFLUX_AI_LIGHTING_PROMPT.md) | OpenFlux FX v1 声明式单图层动效、多图层配方与 GIF 逐帧灯效提示词规范 |
| [AI 适配工具包 README](../tools/ai-adapter-kit/README.md) | 面向非开发者与 AI 辅助适配设备的提示词工具包说明 |

---

## 四、核心架构与路线图

| 文档 | 内容摘要 |
| :--- | :--- |
| [NATIVE_DAEMON_ARCHITECTURE.md](./NATIVE_DAEMON_ARCHITECTURE.md) | Rust 轻量化守护进程 `openflux-daemon.exe` 分层架构与反作弊安全红线 |
| [ROADMAP_HUB_ARCHITECTURE.md](./ROADMAP_HUB_ARCHITECTURE.md) | 纯空壳多品牌 Hub 整体架构演进路线图 |
| [RGB_SYNC_ECOSYSTEM_ROADMAP.md](./RGB_SYNC_ECOSYSTEM_ROADMAP.md) | 神光同步、OpenRGB、游戏安全联动与局域网灯具生态路线图 |
| [VIAL_VIA_ROADMAP.md](./VIAL_VIA_ROADMAP.md) | QMK / VIA / Vial 客制化键盘协议适配与演进路线图 |

---

## 门禁与校验命令（仓库根目录执行）

```bash
# 1. 校验单个扩展包（6 项安全与合规门禁）
node source/tools/verify-ext.mjs <extension-dir-or-afext>

# 2. 编译并生成全部 8 个官方扩展包与 registry.json
node source/tools/build-afext.mjs --all --out-dir source/dist-extensions

# 3. 同步并验证全部 9 个独立子仓库
node source/tools/bootstrap-ext-repos.mjs
```
