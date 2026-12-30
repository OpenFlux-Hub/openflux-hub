# OpenFlux Hub 仓库开发与设备前端统一规则

本文件由 Antigravity 自动发现并在本仓库及其子目录下常驻生效。所有新增或修改设备驱动、键盘/外设工作台与功能扩展的任务均须严格遵循以下规则。

## 一、设备与键盘前端界面统一规范（强制）

### 1.1 星闪布局基准与硬件能力驱动

- 新增或迭代键盘/外设工作台界面，优先参考星闪键盘前端（`source/src/App.jsx` 键盘页与 `source/src/modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx`）的视觉层级与布局结构：
  - **左侧同心悬浮导航栏**：`aside.sidebar.af-lg-panel.af-squircle`，顶部嵌 `device-card af-lg-subcard` 展示设备名、厂商/协议/固件徽章、真实连接状态与回报率（或真实电量）；中部为 `sidebar-scroll` 一级功能导航列表；底部按硬件真实能力挂载板载配置切换。
  - **右侧主内容区**：上方为等比按键/外设可视化舞台，下方为配置卡片 Deck。
- 严格按目标设备的真实协议能力裁剪或扩展模块：
  - 硬件不支持的功能严禁渲染假开关或无效调节项；
  - 纯有线或未读取到真实电量上报的设备，必须返回 `hasBattery: false, batteryPercent: null`，严禁伪造或估算电量百分比。

### 1.2 协议特化页面的统一基座约束

当目标设备协议交互形态与星闪差异较大（如矩阵式层改键 VIA/Vial、动态宏 / Tap Dance / Combo 槽位、ZMK Studio Behavior 编排等），无法直接照搬星闪逐页结构时，**必须保留同一套软件基座风格**：

- **统一左侧边栏导航**：一级页面切换必须放在左侧边栏（使用 `DriverWorkspaceShell` 的 `tabs` 左侧栏，或与星闪/迈从一致的 `aside.sidebar` + `SidebarItem`），禁止另起一套孤立的顶部平铺标签栏替代主导航；
- **统一设备摘要卡与滚动容器**：侧边栏顶部统一承载设备摘要状态卡；右侧主内容区统一使用 `flex-1 min-h-0 overflow-y-auto custom-scrollbar`，确保在宿主 `overflow-hidden` 容器内顺畅滚动、底部内容不被截断；
- **统一圆角、边框与阴影留白**：外层容器必须预留内边距（padding），避免卡片阴影被 `overflow-hidden` 切割或产生视觉断层。

### 1.3 全局组件强制复用与主题令牌解耦

- **禁止浏览器原生表单控件**：严禁使用系统原生 `<input type="range">` 与 `<select>`；
- **滑块统一复用**：水平滑块复用 `@astraflux/ui-kit` / `source/src/components/ui/Slider.jsx`，垂直行程滑块复用 `VerticalTravelSlider.jsx`；
- **下拉与模式选择统一复用**：单选下拉复用 `Select.jsx`；灯效模式、长列表选项优先采用 3~4 列卡片网格 + 2D 调色板或快捷选择区，避免超长下拉菜单与大片留白；
- **其余控件统一复用 `@astraflux/ui-kit`**：`Switch`、`ToggleSetting`、`Button`、`Badge`、`Card`、`Panel`、`SegmentedPill`、`OptionChipGroup`、`SettingGroup`、`SettingRow`、`Input`、`Modal`、`BatteryPill`、`SidebarItem`；
- **主题 CSS 变量解耦**：所有背景、边框、文字与圆角严格使用 CSS 设计令牌（`--surface-card`、`--surface-glass-card`、`--surface-elevated`、`--border-hairline`、`--text-primary`、`--text-secondary`、`--text-muted`、`--accent-color`、`--accent-soft`、`--radius-panel`、`--radius-card`、`--radius-control`、`--radius-in-panel-12`），禁止写死 `#FFFFFF` / `#000000` 页面底色，必须同时兼容浅色/深色与极简光学/液态玻璃 2.0/3.0 主题。

### 1.4 空间密度、演示配列与交互纪律

- 避免大面积空白区域与过窄 `max-h` 截断列表；槽位列表、条目列表须预留充足可视高度并配备 `custom-scrollbar`；
- 模拟预览（Mock）键盘默认采用大众熟悉的常规 65% 或 75% 标准配列（小众分体或异形配列仅作为可选切换项），1U 按键保持 1:1 正方形比例；
- 禁止调用浏览器原生弹窗（`alert` / `confirm` / `prompt`），统一使用 `host.toast` 或 `@astraflux/ui-kit` 的 `Modal`。

### 1.5 后台轻量化与原生守护进程分层原则

- **UI 与后台严格分层**：WebView 渲染层仅承担配置界面、可视化预览与交互编辑；凡涉及持续后台轮询、音频/屏幕采集、系统事件监听及离窗灯效推流的能力，优先归口至宿主单一轻量化原生守护进程（`openflux-daemon.exe`，推荐 Rust 实现，见 `docs/NATIVE_DAEMON_ARCHITECTURE.md`）。
- **开窗按需回传，离窗零渲染开销**：守护进程仅在主窗口可见时向渲染层推送高频可视化数据（频谱/预览帧）；窗口最小化或隐藏至托盘时自动降频或断流前端回传。
- **不打破插件安全红线**：原生二进制仅允许作为官方宿主签名的核心守护进程随 `resources/bin/` 分发；第三方扩展插件继续保持纯 JS 沙盒、禁止携带 `.exe`/`.dll`/`.node`，只能通过声明式能力契约调用宿主能力。
- **反作弊与本机通信红线**：守护进程同样严格遵守零内存读写、零 DLL 注入、零内核驱动/DMA；本机 IPC 限定当前用户命名管道，HTTP 接口严格绑定 `127.0.0.1` 并鉴权。

### 1.6 响应式桌面布局规范（禁止窗口等比放大）

- **严格保持 `1:1` 组件物理尺寸**：严禁在主进程 `resize` / `maximize` 回调中调用 `webContents.setZoomFactor` 随窗口尺寸放大整页；仅保留用户在「设置 -> 外观」中主动配置的手动界面缩放偏好。
- **三档桌面断点行为**：
  - 窄屏分屏（`1024px-1180px`）：侧栏收窄至 `188px`，顶栏次要胶囊文案通过 `.af-topbar-collapse-label` 自动精简为图标+提示，确保主工作区与标签条不裁切；
  - 标准桌面（`1180px-1600px`，含 `1366×860`）：保持基准布局与 5:5 黄金分割；
  - 宽屏/高屏最大化（`>= 1600px` 或高度 `>= 980px`）：仅扩展可用工作区列数与画布空间（首页 4 列、下方配置区吸收多余纵向高度、键盘舞台居中通过 `.af-stage-max-width` 封顶不过度放大键帽）。

## 二、仓库红线与安全约束

- **只读保护目录与组件**：严禁修改 `source/src/components/ui/Slider.jsx`、`source/src/components/VerticalTravelSlider.jsx`、`d:\Apps\XsEngine`、`参考/`、`pcb-probe/`（滑块组件只读复用，严禁改动其物理手感与手势实现）；
- **零 Emoji 约束**：全仓库源码、配置、文档、规则、测试与提交信息严格零 Emoji；
- **Git 推送限制**：未获用户明确指令，严禁执行 `git push`；
- **扩展安全边界**：禁止在扩展中引入 `.node` / `.exe` / `.dll` 原生二进制、`eval` / `new Function`，禁止接入 DFU、固件刷写或出厂霍尔校准擦除指令；
- **通信稳健性**：HID/串口读写必须遵循严格串行队列与超时熔断（`<= 1200ms`）；设备唯一标识必须使用 `buildStableDeviceKey()`，严禁直接使用 USB `serialNumber` 作为全局主键。

## 三、构建、协作与验收门禁

- 修改 `source/src` 后须执行 `npx vite build && node repack.js`；
- 新增或修改扩展须通过 `node source/tools/verify-ext.mjs <extension-dir>` 全部 6 项门禁及对应单元测试；
- 新增或重构设备前端页面须在标准桌面视口（1366×860）完成回归检查，确认左侧边栏、全局滑块/控件样式、滚动完整度、阴影无截断与浅深主题切换正常；
- 每次完成功能/修复后须同步在根目录 `CHANGELOG.md` 的 `## [Unreleased]` 下记账；准备提交、PR 或发版时先运行 `node source/tools/check-push-ready.mjs`，并遵循 `.agents/skills/openflux-release-flow/SKILL.md`、`docs/RELEASE_AND_PUSH_STANDARD.md` 与 `CONTRIBUTING.md`（未获明确指令严禁执行 `git push`）。
