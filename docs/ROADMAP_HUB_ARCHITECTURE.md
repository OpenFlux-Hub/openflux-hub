# OpenFlux Hub 演进规划与开源外设基座路线图

> 文档版本：v2.0（同步神光同步、声光同步、线上探测平台与 VIA / Vial / ZMK 规划）  
> 更新日期：2026-12-26  
> 配套契约规范：[EXTENSION_SDK_V1.md](./extension-sdk/EXTENSION_SDK_V1.md) · [THEME_SDK_SPEC.md](./theme-sdk/THEME_SDK_SPEC.md) · [COMMUNITY_ORG_GUIDE.md](./COMMUNITY_ORG_GUIDE.md) · [VIAL_VIA_ROADMAP.md](./VIAL_VIA_ROADMAP.md) · [ONLINE_PROBE_AND_AUDIT_PLAN.md](./ONLINE_PROBE_AND_AUDIT_PLAN.md)

---

## 一、当前项目基线（截至 2026-12-26）

1. **线上正式版（V1.2.0）**：GitHub 主干（`9a25892`）、Gitee 国内 OTA 主干（`ea848ee`）与 GitHub Release `v1.2.0`（94.49 MB 安装包 + SHA-256）已上线。
2. **双插件纯空壳演进主线（`refactor/hub-architecture`）**：已完成阶段 0 基线收口、阶段 1A SDK v1 契约冻结、阶段 1B 双插件基座与多品牌装箱、阶段 2 `.afext` 运行时与真机协议、阶段 3 去文字化精简交互与 AI 适配工具链、阶段 4 核心工具链（`build-afext.mjs`、远程商店安装 IPC、CI 工作流模板）。
3. **近期核心交付（截至本地提交 `a26080e`）**：
   - 品牌全面切换为 **OpenFlux Hub**（`OpenFlux-Hub.exe`），默认字体切换为 MiSans，默认演示机型去除了冷门 DV63；
   - 主题与交互升级：极简光学与液态玻璃 2.0（移除高开销 3.0）、独立功能页工作区与顶部弹性多标签导航、同心圆角体系、恒速无断层流光边框；
   - 迈从真机生态闭环：`mchose-keyboard`（GT 75 侧翼光剑 `0xDF`、空格 5 灯、RT 稳定性与 `0xA0` 校准、DKS/高级键对齐）与 `mchose-mouse`（新版布局、MagDock 底座重构与实时神光同步接入）；
   - 多品牌神光同步与声光同步（`feat-rgb-sync`）：独立可插拔多无限画布（空格平移、Alt/Ctrl 滚轮缩放、1U 严格 `1:1` 比例）、Windows **WASAPI 系统音频内录**（免虚拟声卡）+ 16 频段对数 FFT/AGC/节拍检测、**OpenRGB SDK** Direct 模式（`1102`）/ `Matrix2D` / 自动重连与按设备 `maxFps` 分频节流；
   - 鸣谢赞助服务：爱发电 API/Webhook + 微信赞赏手动名单轻量云端服务（`server-afdian`）。

---

## 二、总体战略目标（已定调）

将 OpenFlux Hub 打造为 **「0 内置驱动纯空壳底座 + 双类型可插拔扩展生态（设备插件 ↔ 功能插件） + 社区 AI 协同适配平台」**：

- **0 内置驱动纯空壳**：最终主程序不包含任何写死品牌驱动（星闪同样以 `sparklink-keyboard.afext` 独立扩展包运行）；通过「首页空态引导 + 插入已知设备按云端索引弹窗一键安装」保证新手零门槛上手。
- **按「品牌 × 品类」拆分设备插件**：`sparklink-keyboard`、`mchose-keyboard`、`mchose-mouse`（含 MagDock 附属底座）等纯 WebHID 扩展包完全物理隔离；支持专属产品 SVG / 样式图卡片与多配色渲染。
- **双插件互通（Capability Bus + UI Slots）**：
  - 设备插件自带基础功能（调光、板载、触发、改键、DPI 等），并向能力总线暴露标准或自定义硬件能力（`cap:rgb.live-frame@1`、`cap:profile.slot@1`、`cap:screen.frame@1` 等）；
  - 功能插件（跟随软件自动切板载、GIF 灯光、音频同步、神光同步、屏幕动画编辑器及未来社区自创功能）通过 `requires` 自动匹配所有兼容设备，并通过 `UI Slots` 自然挂载进设备页或全局工具页，独占流通道由单租约互斥锁仲裁防冲突。
- **功能语义与主题皮肤彻底解耦**：`@astraflux/ui-kit` 对外只暴露稳定的语义功能组件与 4 插槽 `<DriverWorkspaceShell>`，视觉皮肤由主题引擎统一接管，确保未来液态玻璃 3.0/4.0 及社区主题迭代时所有已发布扩展零改动自动兼容。
- **插件市场体验与安全底线**：设置中心内置「扩展管理（我的扩展） + 扩展仓库（发现更多）」（参考 Kazumi 交互），官方源强制 `SHA-256 + Ed25519` 公钥验签，同时保留带警示的自定义仓库源与本地开发包入口；SDK v1 严禁 `.node` 原生代码。

---

## 三、分阶段路线图总览

```mermaid
flowchart LR
    S0["阶段 0~3：基座/SDK/.afext/AI工具<br/>已完成"] --> S4["阶段 4：打包器/CI/0内置发布<br/>工具已完成 · 待建仓推送"]
    S4 --> S5AB["阶段 5A/5B/5E/5F：品牌/主题/迈从/神光同步<br/>已完成"]
    S5AB --> S5G["阶段 5G：线上与内置探测/云回传/安全审计<br/>规划完成 · 待开发"]
    S5G --> S6["阶段 6：开源固件 VIA / Vial / ZMK Studio<br/>规划完成 · 待开发"]
```

| 阶段 | 状态 | 核心目标 | 关键交付物 | 门禁与验收状态 |
| :--- | :--- | :--- | :--- | :--- |
| **阶段 0** | 已完成 | 无损归档杂项、清理测试缓存、锁住 LG3.0 基线并建重构分支 | 本地基线提交 `d50e18f` + `refactor/hub-architecture` 分支 | 已验收：工作区干净，基线单测与主题测试全绿 |
| **阶段 1A** | 已完成 | 冻结双插件与纯空壳架构契约 | `docs/extension-sdk/EXTENSION_SDK_V1.md`（提交 `c6477c4`） | 已验收：SDK v1 契约冻结生效 |
| **阶段 1B** | 已完成 | 主仓内搭好基座骨架并跑通多品牌多品类 + 首个功能插件互通 | `source/src/shell/`（`ModuleRegistry` / `DeviceHubManager` / `CapabilityBus` / `HostServices`）、`source/src/ui-kit/`、`mchose-keyboard`、`mchose-mouse`、`feat-auto-switch`、动态 WebHID 网关（提交 `b376238`） | 已验收：星闪 0 回归，迈从键鼠同屏防串包与自动切板载跨品牌生效 |
| **阶段 2** | 已完成 | 落地 `.afext` 安全解包运行时、Ed25519 验签与真机协议闭环 | `source/electron/extensionManager.js`、`af-ext://` 只读协议、`ExtensionLoader.js`、迈从键鼠/MagDock 真机协议、`feat-gif-lighting`、`pack-afext.cjs`（提交 `a843244`） | 已验收：ZIP Store/Deflate、Zip-Slip/二进制拦截、Ed25519/SHA-256 验签与单包崩溃隔离单测全绿 |
| **阶段 3** | 已完成 | 打通非开发者 AI 协同适配工具链与自动化 6 项体检门禁 | `tools/ai-adapter-kit/hid-fingerprint.html`、`webhid-recorder.js`、`prompts/01~05`、`source/tools/verify-ext.mjs`、紧凑去文字化 UI 升级（提交 `2d00f7c`） | 已验收：`verify-ext.mjs` 6 项门禁与 8 台真机防串包矩阵自动化单测全绿 |
| **阶段 4** | 工具已完成 / 待发版 | 完成 `.afext` 编译打包器、远程商店安装、0 内置空壳体验与 GitHub 组织 CI | `source/tools/build-afext.mjs`、远程拉取安装 IPC、`.github/workflows/*.yml`、`docs/COMMUNITY_ORG_GUIDE.md` | 待完成：补齐 `feat-rgb-sync` 分仓、同步 `ext-repos/`、推送 `OpenFlux-Hub` 并切纯空壳发版 |
| **阶段 5A/5B/5E/5F** | 已完成 | OpenFlux Hub 更名、极简光学与 LG2.0 主题、迈从键鼠/底座真机闭环、多无限画布神光同步、WASAPI 声光同步、OpenRGB Direct 与爱发电服务 | `mchose-keyboard` / `mchose-mouse` / `feat-rgb-sync` / `openrgbClient.js` / `server-afdian` | 已验收：单测全绿并热更新至 Release/Beta `app.asar` |
| **阶段 5G** | 规划完成 / 待开发 | 线上零安装 + 客户端内置通用外设/接收器探测、逐键反馈校验、云端自动回传、AI-Ready JSON 下载与安全/边界审计日志 | [ONLINE_PROBE_AND_AUDIT_PLAN.md](./ONLINE_PROBE_AND_AUDIT_PLAN.md) | 规划冻结，待按 5G-1 -> 5G-2 -> 5G-3 推进 |
| **阶段 6** | 规划完成 / 待开发 | 兼容 QMK / VIA / Vial（WebHID Raw HID）与 ZMK Studio（WebSerial Protobuf RPC + 后续 BLE GATT） | [VIAL_VIA_ROADMAP.md](./VIAL_VIA_ROADMAP.md) | 规划冻结，待灯光与探测链路稳定后启动 |

---

## 四、各阶段重点落地清单

### 阶段 1B：主仓基座骨架、双品牌装箱与能力总线验证（已完成）
1. **已落地 `source/src/shell/` 核心调度层**：
   - `ModuleRegistry.js`：统一管理 `type: "device"` 与 `type: "feature"` 扩展生命周期与 UI Slots 聚合；
   - `DeviceHubManager.js`：统一 WebHID 枚举、静态 `match()` 排他分流、无 SN `deviceKey` 生成与伴随配件（MagDock）挂载；
   - `CapabilityBus.js`：能力提供/消费撮合与 `Capability Lease` 独占单租约互斥仲裁；
   - `HostServices.js`：命名空间 `storage`、`blobStorage`（IndexedDB）、`toast`/`notify`、`theme`、`i18n` 与 `windowWatcher`。
2. **已落地 `source/src/ui-kit/`**：
   - 封装 `<DriverWorkspaceShell>`（`stage` / `stageOverlay` / `subTabs` / `panel` 四插槽）及语义基础原语（保持 `Slider.jsx` 与 `VerticalTravelSlider.jsx` 底层物理手感零改动）；
   - 配套 `docs/ui-kit-playground.html` 离线交互预览页。
3. **已完成主仓内装箱与动态白名单**：
   - 星闪、迈从键盘、迈从鼠标（含 MagDock）、自动切板载与 GIF 实时灯效插件全部按 SDK v1 契约模块化；
   - `source/electron/main.js` 实现 `ext:sync-hid-filters` 动态白名单聚合，永久封禁标准输入劫持页 `0x0001:0x0002 / 0x0006`。

### 阶段 2：`.afext` 动态扩展包运行时与安全验签（已完成）
1. 实现主程序共享 `React` + `@astraflux/ui-kit` + `lucide-react` 挂载至 SDK v1 向后兼容键 `globalThis.__ASTRAFLUX_HOST_SHARED__`。
2. 在 Electron 主进程落地 `af-ext://` 只读协议、`%APPDATA%/astraflux-hub/extensions/`（沿用兼容数据目录保障老用户扩展零丢失）原子化安装器、Ed25519 公钥签名 + SHA-256 校验与静态安全扫描。
3. 在设置中心落地 Kazumi 风格「扩展管理 + 扩展仓库 + 自定义源」，并补齐插拔已知外设只读推荐识别（`detectRecommendedExtensions`）。

### 阶段 3：非开发者 AI 协同适配工具链（已完成）
1. 交付零安装 `tools/ai-adapter-kit/hid-fingerprint.html`、`webhid-recorder.js` 与 `prompts/01~05` 五步门禁提示词库。
2. 交付 `source/tools/verify-ext.mjs` 自动化体检脚本（覆盖清单契约、安全红线、UI 洁净、WebHID 过滤、模拟设备真实性与 8 设备防串包矩阵）。

### 阶段 4：`.afext` 编译打包器、0 内置空壳联调与 GitHub 组织 CI（当前交付）
1. **单文件 ESM 编译打包器（`source/tools/build-afext.mjs`）**：通过 Vite/Rolldown 虚拟插件将 `react`、`react/jsx-runtime`、`lucide-react` 与 `@astraflux/ui-kit` 改写为读取 `globalThis.__ASTRAFLUX_HOST_SHARED__`，自动提取/生成合规 `manifest.json`，强制执行 `verify-ext.mjs` 体检后调用 `packExtensionDirectory` 生成 Ed25519 签名 `.afext` 与 `registry.json`。
2. **远程商店下载安装与 0 内置空壳联调**：Electron 主进程补齐带 SSRF 防护与体积熔断的远程 `registry.json` 拉取及 `.afext` 下载验签安装 IPC；前端打通空壳首页舞台、扩展商店一键安装与本地 `.afext` 导入热加载。
3. **GitHub 组织（`OpenFlux-Hub`）分仓与 CI 自动化**：交付 `.github/workflows/verify-extension-pr.yml`（PR 门禁）、`.github/workflows/release-extensions.yml`（Tag 自动签名发包 + Gitee 国内镜像同步）与 [COMMUNITY_ORG_GUIDE.md](./COMMUNITY_ORG_GUIDE.md)。

---

## 五、全程红线回顾
1. 不做纯 JSON 低代码页面引擎，坚持「语义功能组件 + React 自由拼装 + 主题皮肤层渲染」。
2. SDK v1 严禁第三方 `.node` 原生代码与固件刷写/工厂校准指令。
3. 官方仓库源强制 `SHA-256 + Ed25519` 验签；自定义源与本地开发包显式标注未签名风险。
4. 所有设备工作区与功能插件挂载槽必须强制套独立 `ErrorBoundary`，单包崩溃绝不拖垮主程序。
5. 绝不违背硬件真实性铁律（无电池不显示假电量、无协议不画假开关）。

---

## 六、历史至今剩余待办全景清单

| 优先级 | 分类 | 待办事项 | 说明 |
| :--- | :--- | :--- | :--- |
| P0 | 探测与社区工具 | 线上 + 内置通用外设/接收器探测与云端诊断平台（阶段 5G） | 聚焦 1 分钟 L1/L2/L3 分诊、L1 补录与模式 A 轻量能力验证、2.4G 接收器/售后现场回传、本地 AI-Ready JSON 下载与安全/边界审计记录，详见 [ONLINE_PROBE_AND_AUDIT_PLAN.md](./ONLINE_PROBE_AND_AUDIT_PLAN.md) |
| P0 | 开发规范与门禁 | 社区《扩展质量与性能开发指标》文档 + GitHub Issue/PR 模板 | 补齐帧率/CPU 占用上限、关闭后零后台监听、断连重连恢复规范、三种接入模式模板（`source/src/modules/_template/` 与 `tools/ai-adapter-kit/`）及新设备/接收器提交模板 |
| P1 | 宿主分级接入闭环 | 补齐「轻量能力概览页（Capability Bridge Overview）」兜底视图 | 当前 `App.jsx` 的 `openExtensionWorkspace` 在 `WorkspaceComponent === null` 时直接返回 `false`；补齐后，模式 A（纯能力桥接包，免写完整驱动 UI）点击设备卡即可展示能力状态并直达对应功能插件 |
| P1 | 开源固件生态 | `via-keyboard`（VIA / Vial）与 `zmk-keyboard`（ZMK Studio） | 按 [VIAL_VIA_ROADMAP.md](./VIAL_VIA_ROADMAP.md) 分阶段推进，ZMK 走 WebSerial + Protobuf v3 + 后续 BLE GATT |
| P1 | 商店与现有扩展整理 | 清理商店条目与复核 `feat-gif-lighting` | 决定合并/移除与 `feat-rgb-sync` 重叠的 `feat-audio-sync`、隐藏暂无带屏硬件的 `feat-screen-studio`、为 `mchose-mouse` 补标 `cap:rgb.live-frame@1`，并复核 GIF 时钟/灯效在双品牌上的表现 |
| P1 | 多仓同步与发版 | 同步 `ext-repos/`、补齐 `feat-rgb-sync` 分仓、建仓推送 `OpenFlux-Hub` | 将迈从键鼠最新修复同步至对应独立子仓，完成 GitHub 组织发包与真正「0 内置纯空壳」正式版切换 |
| P2 | 新品牌真机适配 | `atk-keyboard`（ATK 磁轴键盘/鼠标，阶段 5D） | 待接入 ATK 真机后推进协议适配与 Bug 修复 |
| P2 | 神光同步进阶（第三期） | 局域网 WLED / DDP 桌面灯带直连与 OpenRGB SDK Server 反向暴露 | 让 SignalRGB / Artemis 亦可反向将 OpenFlux 外设作为受控节点统一控灯 |
| P3 | 历史遗留收尾项 | 旧品牌残留清理、脚本归档与早期真机回归项 | 清理根目录 `AstraFlux-HUB.exe - 快捷方式.lnk`、`docs/assets/AstraFlux-Logo.*`、`pcb-probe/` 旧名升级；归档 `source/tools/verify_*.cjs` 临时脚本；复核早期遗留的 AE64-MAX 真机混轴断电恢复与 DevLab 第三方轴体 JSON 包导入导出；确认 Windows 云服务器同步最新 `server-afdian` |
