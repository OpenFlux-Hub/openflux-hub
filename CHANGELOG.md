# Changelog

本文件记录 **OpenFlux Hub** 的所有重要变更。

- 每次合入 PR 或完成一项功能/修复时，先在顶部的 `## [Unreleased]` 下按分类追加一行记录；
- 正式打版本号发版时，将 `## [Unreleased]` 归档为对应版本条目，并同步更新 `software/更新日志.md`。

格式参考 Keep a Changelog（零 Emoji）。

---

## [Unreleased]

（暂无未归档条目）

---

## [1.3.2] - 2027-01-01

构建码：`27.01.01`（Beta 候选测试包：`beta0.27.01.01`）· 完整安装包信息与 SHA-256 见 [software/更新日志.md](./software/更新日志.md) 与 [software(beta)/更新日志.md](./software(beta)/更新日志.md)。

### 新增
- 新增受控原生 HID 通信通道（`host.nativeHid` / `permissions: ["nativeHid"]` / 精确 `nativeHidFilters`）：在官方 Rust 守护进程 `openflux-daemon.exe` 中新增零新增 Cargo 依赖的 `src/hid.rs`（动态加载 `hid.dll` / `setupapi.dll` / `kernel32.dll`），接通 `nativeDaemonManager.js`、`main.js`（策略白名单与 IPC）、`preload.js`、`ModuleRegistry.getAggregatedNativeHidPolicies()`、`HostServices.nativeHid` 与 `verify-ext.mjs` 6 项门禁；对系统键鼠集合强制仅开放 `dwDesiredAccess = 0` 的 Feature Report 收发并硬拒绝 `ReadFile` / `WriteFile`，使雷蛇 Viper V3 Pro 等纯桌面驱动外设可作为纯 JS `.afext` 插件免改本体接入，并同步更新公开开发文档。
- 新增紧凑 75% 84 键配列 `LAYOUT_75_84`（`16+15+15+14+14+10 = 84` 键，每行 16U 全对齐，兼容 `EXXGamma75 Pro` 等星闪 75% 84 键机型），同步注册至 `SUPPORTED_KEYBOARD_LAYOUTS`、`resolveLayoutForProfile()` 与神光同步几何 `rgbDeviceLayouts.js`。
- 在 `source/src/modules/_template/` 新增极简零业务 UI 工作区骨架模板 `KeyboardWorkspaceTemplate.jsx`（65%/75% 等比舞台与 RT 机型独有扩展位示例）与 `MouseWorkspaceTemplate.jsx`（俯视/底视 SVG 占位与 DPI/按键/宏/休眠模板），并在 `_template/README.md` 补充复用指南。
- 新增公开开发者规范 [DEVICE_ACCEPTANCE_CHECKLIST.md](./docs/extension-sdk/DEVICE_ACCEPTANCE_CHECKLIST.md)（双向回读真写入验证、20~40 轮接力进度账本、基础 8 + 可扩展自定义模块验收表、同协议多阵列检测、前后端解耦及自定义设备外观接口）。

### 修复
- 修复本地导入的 `.afext` 扩展点击刷新或触发 60 秒自动静默刷新后从「我的扩展」列表消失（但设备仍可识别）的问题：新增 `mergeLocalInstalledIntoRegistry()` 在远端目录合并后保留已安装本地/外部扩展条目，并在 `syncExternalExtensions()` 显式标记 `source: 'local-dev'` 与保留既有启用态、卸载时同步清理本地条目；同时在 `ALLOWED_SDK_V1_PERMISSIONS` 补齐 `webserial` / `webbluetooth` / `nativeHid`。
- 修复星闪键盘实时灯效推流（`cap:rgb.live-frame@1` / `writeLiveRgbFrame`）未调用 `findHwCoords()` 而直接使用视觉占位坐标 `row/col` 的问题，解决 `FLASH75 Pro` 等机型在 GIF 心电图灯位错位与神光同步部分按键（如 `Right Alt` / `ArrowUp`）熄灭的问题；同时补全空格多灯珠写入标识（`isSpaceLamp`）、分裂空格 `Space_1..5` 跳过与隐藏逻辑，以及 `layoutGeometry.js` 分裂空格识别正则（`space_[1-3]` -> `space_[1-9]`）。
- 修复正式版切换至 Beta 通道时 `compareAppVersions()` 无条件提示更新导致的误推送降级问题：云端为非 `beta0.*` 版本需更高语义版本或同版更新构建码，云端为 `beta0.*` 版本需构建时间码严格大于本地正式版才提示升级，否则提示暂无更新的 Beta 测试版。

### 优化
- 公开开发者文档深度打磨：新增 [AI_DEVICE_ADAPTER_GUIDE.md](./docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)（6 步闭环、无硬件 Mock 联调、一键总提示词、可运行最小示例与 `host.nativeHid` 接入说明）与 [docs/llms.txt](./docs/llms.txt) AI 检索索引；同步升级 `tools/ai-adapter-kit/`（含修复 `hid-fingerprint.html` 指向旧路线图链接）；清理 `docs/README.md`、`README.md`、`EXTENSION_SDK_V1.md` 与 `COMMUNITY_ORG_GUIDE.md` 中对内部历史路线图的引用，并突出 `NATIVE_DAEMON_ARCHITECTURE.md` 安全边界。
- 升级「关于驱动 -> 代码与方案贡献者」数据源：首选单次拉取 Cloudflare Workers 聚合接口（`https://api.openflux.work/v1/contributors.json`，支持头像代理），失败自动回退 GitHub API 与本地 12 小时缓存；隐藏手动刷新按钮改为自动静默同步，核心作者维护账号更新为 `@onekuta`（保留英文名 `Kutaze`），并在赞助者名录底部新增感谢词。
- 优化「软件更新」页信息行改为左对齐固定标签列；关于驱动「开发者与联系」卡片新增官方网站入口（`https://openflux.work`）并补齐三语词条；软件更新页与关于页发行版入口补齐 GitHub Releases 跳转按钮，与 CNB Releases 双通道并排展示。

---

## [1.3.1] - 2026-12-31

构建码：`26.12.31` · 完整安装包信息与 SHA-256 见 [software/更新日志.md](./software/更新日志.md)。

### 新增
- 补齐社区治理与安全规范套件：新增 `SECURITY.md`、`CONTRIBUTING.md`、`.github/CODEOWNERS`、Bug/PR 模板、陈旧 Issue 自动清理工作流（`.github/workflows/stale.yml`）、本地推送前安全自检脚本（`source/tools/check-push-ready.mjs`）与 `.githooks/pre-push` 钩子。

### 修复
- 修复新用户从扩展市场安装插件报错 `Redirect was cancelled` 的问题：Electron 主进程改用 `createElectronManualRedirectFetch`（基于 `net.request({ redirect: 'manual' })`），在完整保留 Windows 系统代理与逐跳 SSRF / 防降级校验的同时正确处理 GitHub 与 CNB Releases 的 `302` 重定向。
- 扩展中心自定义仓库源查重覆盖全部内置官方镜像地址（避免重复添加 GitHub / CNB 官方源）。
- 补齐 `source/package.json` 与 `source/package-lock.json` 中缺失的运行时依赖 `jszip`（`^3.10.2`），修复干净 `npm install` 后 `customDeviceRegistry.js` 与 `updaterService.js` 报 `Cannot find package 'jszip'` 的 15 项 CI 失败。
- 移除 `source/electron/extensionManager.js` 远端下载超时器中冗余的 `timer.unref()`（`finally` 已有 `clearTimeout(timer)`），修复 Node 22 CI 上 `remoteExtensionStore.test.mjs` 超时测试事件循环提前退出导致的取消。
- 修复 `remoteExtensionStore.test.mjs` 本地 HTTP 测试服务关闭时未释放 keep-alive 连接导致 Node 22 取消后续 3 个用例的问题，并将 `rgbSyncAndTooltip.test.mjs` OpenRGB 回环包断言由固定 `30ms` 等待改为轮询等待（含 socket 清理）。
- 修复云端 CI 与隔离 worktree 下的 8 项测试失败：`nativeDaemonAndAudio`、`pollingFlickerAnd16kDrivers`、`rtStabilityAndDedup` 在缺失本地忽略产物（`openflux-daemon.exe`、`public/exe/*.exe`、`source/device_database/`）或非 Windows 平台时优雅跳过且保留全部静态断言；同步 `appVersion`（对齐 `software/manifest.json` 的 `buildTimeCode`）、`buildAfextPipeline`（`mchose-keyboard@1.0.1`）、`advancedMacroSidebarParity`（迈从两栏快捷指令库工作台）、`concentricSquircleCorners`（注册表驱动预加载）与 `m1LiquidGlassMotion`（`Modal` Portal 挂载到 `document.body`）。
- 微调神光同步底部「同步设备」卡片缩略图顶部间距，修复 MagDock 预览图略微压住 L2 徽标的问题。

### 优化
- 瘦身 `app.asar` 与安装包：`source/repack.js` 改为从 `dist/ + electron/ + package.json` 纯净直打并清理历史残留的 `node_modules/`、重复 `device_db.json` 与 `app.asar.unpacked/`（`rolldown` / `lightningcss`），显著降低安装包与解压后磁盘占用（安装包 `99.21 MB`）。
- 扩展市场官方索引与 `.afext` 下载默认优先走腾讯云 CNB 国内高速源，失败时自动回退 GitHub 源。
- 升级「关于驱动」10 项对称开源项目与核心依赖鸣谢卡并同步 `v1.3.1` 更新记录至应用内弹窗、`package-release.cjs` 与 `software/更新日志.md`。
- 清理 `source/` 根目录与 `source/tools/` 下的历史遗留与调试脚本，保留运行时必需文件。
- 适配 7 个引用仓库外私有或归档目录的单元测试（`afdianSponsorSync`、`cfApiWorker`、`probeCloudUpload`、`pcbProbeHardening`、`hidProbeService`、`themeEngine`、`extReposMultiPack`），在公开仓缺失外部目录时优雅跳过，保障云端 `Verify Extension PR` 工作流兼容。
- 彻底解耦主仓对 `source/src/modules/` 的跨模块硬依赖（抽离共享几何、键盘配列、鼠标模具与调色器组件，新增 `gifLightingBridge.js` 与探针运行时适配器桥接，并将空闲预加载改为注册表驱动），新增 `moduleDecoupling.test.mjs` 静态架构门禁测试，为纯净 `source/` 上云做好准备。
- 清理 `afdianSponsorSync.test.mjs` 中已废弃的 `sync-afdian-sponsors.yml` 存在性断言。
- 移除已废弃的 `.github/workflows/sync-afdian-sponsors.yml` 定时工作流（爱发电赞助名录已迁至 Cloudflare Workers `api.openflux.work`），消除无效定时报错邮件。

### 安全
- 清理保留源码中全部 26 个文件的 Emoji 与门禁命中符号（保留 `source/` 文本文件零命中，`check-push-ready.mjs` 保持 `FAIL=0`）。
- 调整前端开发者实验室（DevLab）内置调试解锁口令为独立值，彻底与云端管理密钥隔离。
- 脱敏单元测试中的历史公网 IP 字面量，升级为通用公网 IPv4 静态防泄漏门禁，并在 `.gitignore` 中排除 `source/electron/bin/*.exe` 编译产物。

---

## [1.3.0] - 2026-12-31

构建码：`26.12.31` · 完整安装包信息与 SHA-256 见 [software/更新日志.md](./software/更新日志.md)。

### 新增
- **Rust 原生守护进程**：`openflux-daemon.exe` 统一接管前台监测、WASAPI 按软件内录、DXGI/GDI 原生屏幕取色、离窗 OpenRGB 推流与无线电量缓存。
- **神光同步与画布轮播**：支持单图层/画布轮播、音乐节拍切段与延迟校准、蓝框自由变换、5 灯珠空格寻址；修复幽灵真机键盘显示并移除未适配的 K20 GT 模拟设备。
- **多协议扩展生态**：拆分 8 个独立 `.afext` 扩展包与官方扩展市场索引（星闪 / 迈从键鼠 / VIA / ZMK / 自动切板载 / GIF 灯效 / 神光同步），新增可选桥接插件。
- **多游戏安全联动与防护**：新增欧卡 2/美卡官方遥测联动（`RenCloud/scs-sdk-plugin`）；严格零内存读写、零注入；游戏防护默认放行自动切板载，程序清单默认折叠。

### 修复与优化
- 修复迈从 GLW 休眠时长同步与 3 槽板载切槽回弹（`mchose-keyboard@1.0.1`），重构快捷指令库与板载宏槽位分配。
- 修复运行时 `build-info.json` 版本同步，接入 `OpenFlux-Hub` 组织全仓贡献者头像墙、精简托盘电量参考为 `Octans`、提供 12 家 AI MCP 客户端预设。
- 爱发电赞助名录与硬件探测回传默认接口迁至 Cloudflare Workers 域名 `https://api.openflux.work`；默认更新清单指向腾讯云 CNB 并在 `manifest.json` 中将备用加速节点更新为 `gh-fast.top`。
