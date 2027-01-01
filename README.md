<div align="center">
  <img src="docs/assets/readme-banner.png" alt="OpenFlux Hub — 开源跨品牌模块化外设驱动底座" width="100%" />

  <p>
    <a href="https://openflux.work/">官方网站</a> ·
    <a href="https://docs.openflux.work/">开发者文档</a> ·
    <a href="#界面预览">界面预览</a> ·
    <a href="#核心特性">核心特性</a> ·
    <a href="#架构总览">架构总览</a> ·
    <a href="#扩展生态与多仓结构">扩展生态</a> ·
    <a href="#下载与安装">下载与安装</a> ·
    <a href="#社区交流">社区交流</a> ·
    <a href="#赞赏与支持">赞赏与支持</a>
  </p>

  <p>
    <a href="https://github.com/OpenFlux-Hub/openflux-hub/releases/latest"><img src="https://img.shields.io/github/v/release/OpenFlux-Hub/openflux-hub?style=flat-square&color=111318&label=Release" height="20" alt="Latest Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-16a34a?style=flat-square" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows_10_%7C_11-475569?style=flat-square" height="20" alt="Windows 10 | 11" />
    <img src="https://img.shields.io/badge/Hardware-WebHID_%7C_NativeHID-0284c7?style=flat-square" height="20" alt="WebHID and NativeHID" />
    <a href="docs/extension-sdk/EXTENSION_SDK_V1.md"><img src="https://img.shields.io/badge/Extension_SDK-v1-0d9488?style=flat-square" height="20" alt="Extension SDK v1" /></a>
    <a href="https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI"><img src="https://img.shields.io/badge/QQ群-1131310645-12b7f5?style=flat-square" height="20" alt="QQ 群 1131310645" /></a>
  </p>

  <p>面向多品牌磁轴键盘与电竞外设打造的轻量开源桌面基座：设备驱动与进阶功能全面插件化按需分发，即装即用、独立启停、卸载零残留。</p>

  <p>
    <strong>简体中文</strong> ·
    <a href="README.zh-TW.md">繁體中文</a> ·
    <a href="README.en.md">English</a> ·
    <a href="README.ja.md">日本語</a>
  </p>

  <p>
    <img src="docs/assets/readme-hero-poster.png" alt="OpenFlux Hub 实机界面宣传海报（扩展仓库 / 磁轴触发 / 多品牌神光同步）" width="100%" />
  </p>
</div>

> [!TIP]
> **绿色纯净底座 · 零全家桶冗余**：OpenFlux Hub 主程序仅作为 **「0 内置驱动」轻量底座**，专注底座运行时、主题渲染、安全验签与软件本体更新；所有品牌的硬件设备支持与跨品牌进阶玩法均以独立 `.afext` 插件扩展包按需分发——插上什么设备装什么扩展，即装即用、独立启停、卸载零残留。

---

## 界面预览

<table>
  <tr>
    <th width="50%">主界面（浅色液态玻璃）</th>
    <th width="50%">主界面（深色曜石极客）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-home-light.png" alt="OpenFlux Hub 浅色液态玻璃主界面" width="100%" />
      <p>默认浅色液态玻璃 2.0 光学材质，呈现纯净底座空态引导、已挂载设备概览与全局状态坞。</p>
    </td>
    <td>
      <img src="docs/assets/v2-home-dark.png" alt="OpenFlux Hub 深色曜石极客主界面" width="100%" />
      <p>深浅双模主题与动态壁纸独立联动切换，兼顾低光暗场沉浸调校与清晰可读性。</p>
    </td>
  </tr>
  <tr>
    <th>扩展仓库 · 按需一键安装</th>
    <th>扩展管理 · 绿色插拔与独立启停</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-ext-market.png" alt="OpenFlux Hub 扩展仓库一键安装" width="100%" />
      <p>从官方已验签仓库按需发现并安装设备扩展与功能扩展，支持镜像加速与安全签名核验。</p>
    </td>
    <td>
      <img src="docs/assets/v2-ext-center.png" alt="OpenFlux Hub 扩展管理与启停控制" width="100%" />
      <p>集中管理已安装的 `.afext` 扩展包，支持单独启用、停用、卸载与本地开发包导入。</p>
    </td>
  </tr>
  <tr>
    <th>多品牌神光同步（浅色画布）</th>
    <th>多品牌神光同步（深色暗场）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-rgb-sync-light.png" alt="多品牌神光同步无限画布浅色界面" width="100%" />
      <p>通过功能扩展提供多图层无限画布，跨品牌统一编排外设灯效、屏幕取色与音频律动。</p>
    </td>
    <td>
      <img src="docs/assets/v2-rgb-sync-dark.png" alt="多品牌神光同步无限画布深色界面" width="100%" />
      <p>按需启停且停用即释放硬件租约与采集流，后台零常驻性能开销。</p>
    </td>
  </tr>
  <tr>
    <th>设备扩展实景 · 磁轴键盘</th>
    <th>设备扩展实景 · 无线鼠标与磁吸座</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-trigger-light.png" alt="磁轴键盘设备扩展实景" width="100%" />
      <p>设备扩展接入统一语义组件与主题引擎，实时呈现精细行程标定与工作区交互。</p>
    </td>
    <td>
      <img src="docs/assets/v2-mouse-light.png" alt="无线鼠标与磁吸底座设备扩展实景" width="100%" />
      <p>支持键鼠及伴随底座等多品类扩展隔离挂载，彼此独立升级、互不干扰。</p>
    </td>
  </tr>
</table>

---

## 核心特性

| 特性 | 说明 |
| :--- | :--- |
| **0 内置驱动纯净底座** | 主程序轻量化迭代，与具体外设协议彻底解耦，硬件支持统一通过 `.afext` 扩展包按需分发与热加载 |
| **双类型插件与能力总线** | 设备扩展（`ext-*`）与跨品牌功能扩展（`feat-*`）通过 Capability Bus 互通，独占流通道由单租约互斥仲裁防冲突 |
| **严格安全门禁与签名校验** | 官方扩展强制 `SHA-256 + Ed25519` 验签，通过 6 项 `verify-ext` 安全门禁，严禁 `.node` 原生二进制与刷固件指令 |
| **液态玻璃 2.0 与外观中心** | 超椭圆光学材质、深浅双模自动切换与动态/视频壁纸库，UI 语义与皮肤引擎解耦（`@openflux/ui-kit`） |
| **WebHID / NativeHID 直连与真实性铁律** | 免装系统内核驱动，拒绝虚构电量、假开关与虚假品牌套用，异常超时自动熔断 |
| **社区 AI 协同适配流水线** | 配套零安装硬件指纹探针与 5 步 AI 适配规范，降低社区新增外设扩展的开发门槛 |

---

## 架构总览

OpenFlux Hub 将**硬件协议**、**跨品牌功能**与**桌面底座运行时**彻底解耦，并通过能力总线实现按需协同：

```mermaid
flowchart LR
  HW["外设硬件 (WebHID / NativeHID)"] <--> EXT["设备扩展 (ext-*)"]
  EXT <-->|"注册/暴露能力"| BUS["Capability Bus 能力总线"]
  BUS <-->|"单租约互斥仲裁"| FEAT["功能扩展 (feat-*)"]

  subgraph HOST["OpenFlux Hub 纯净底座 (0 内置驱动)"]
    UI["@openflux/ui-kit 与主题引擎"]
    RT["af-ext:// 只读沙箱与 Ed25519 验签"]
  end

  EXT -.-> HOST
  FEAT -.-> HOST

  DIST["分发层：GitHub Releases · 腾讯云 CNB · 轻量 JSON 缓存"] -->|"按需拉取 .afext"| RT
```

**安全与硬件真实性底线：**
- **签名与 6 项门禁**：官方扩展强制 `SHA-256 + Ed25519` 公钥验签，入库前必须通过 `verify-ext.mjs` 全量 6 项安全与防串包门禁。
- **纯净运行时边界**：SDK v1 严禁打包 `.node` / `.exe` / `.dll` 原生二进制，严禁包含固件刷写与工厂校准命令。
- **硬件真实性铁律**：纯有线设备绝不伪造电量或无线状态，未接入真实协议的选项绝不渲染假开关，杜绝虚假品牌套用。
- **故障隔离**：所有设备工作区与功能扩展挂载槽均由独立 `ErrorBoundary` 包裹，单扩展异常不会拖垮主程序底座。

---

## 扩展生态与多仓结构

OpenFlux Hub 采用**核心底座 + 独立扩展分仓**拓扑，各品牌设备与跨品牌功能扩展均在 `OpenFlux-Hub` 组织下独立维护：

| 仓库 | 类型 | 职责说明 |
| :--- | :--- | :--- |
| [`openflux-hub`](https://github.com/OpenFlux-Hub/openflux-hub) | 核心底座 | 0 内置驱动桌面主程序、主题引擎、`af-ext://` 运行时与 Ed25519 验签 |
| [`extension-registry`](https://github.com/OpenFlux-Hub/extension-registry) | 扩展商店索引 | 官方已验签 `registry.json` 与 `.afext` 扩展包分发清单 |
| [`ext-sparklink-keyboard`](https://github.com/OpenFlux-Hub/ext-sparklink-keyboard) | 设备扩展 | 星闪悦动（SparkLink）方案磁轴键盘 WebHID 驱动插件 |
| [`ext-mchose-keyboard`](https://github.com/OpenFlux-Hub/ext-mchose-keyboard) | 设备扩展 | 迈从（MCHOSE）系列键盘 WebHID 驱动插件 |
| [`ext-mchose-mouse`](https://github.com/OpenFlux-Hub/ext-mchose-mouse) | 设备扩展 | 迈从（MCHOSE）无线鼠标与磁吸底座 WebHID 驱动插件 |
| [`feat-auto-switch`](https://github.com/OpenFlux-Hub/feat-auto-switch) | 功能扩展 | 跨品牌跟随前台软件自动切换板载配置槽位插件 |
| [`feat-gif-lighting`](https://github.com/OpenFlux-Hub/feat-gif-lighting) | 功能扩展 | 跨品牌 GIF / 图像实时灯效推流插件 |
| [`feat-rgb-sync`](https://github.com/OpenFlux-Hub/feat-rgb-sync) | 功能扩展 | 多品牌神光同步无限画布、屏幕取色与 WASAPI 音频律动插件 |

> 相关文档：[组织分仓与社区发包指南](docs/COMMUNITY_ORG_GUIDE.md) · [Extension SDK v1 规范](docs/extension-sdk/EXTENSION_SDK_V1.md) · [AI 一键适配新设备手册](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)

---

## 下载与安装

主程序底座安装包与完整更新日志均统一发布至 **Releases** 页面。

| 分发通道 | 适用环境 | 说明 |
| :--- | :--- | :--- |
| **[GitHub Releases（Latest）](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest)** | 全球网络 | 官方正式版主程序底座安装包与完整版本更新日志 |
| **国内高速镜像（腾讯云 CNB）** | 国内网络 | [CNB 主程序镜像](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) · [CNB 扩展包镜像](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) — 大体积安装包与 `.afext` 扩展包经由 **腾讯云 CNB（`cnb.cool`）** 分发，轻量 JSON 索引清单通过边缘缓存加速 |

### 1. 安装主程序底座（Windows 10 / 11）

#### 方式一：使用安装向导（推荐）
1. 前往 [GitHub Releases](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest) 或 [CNB 主程序镜像](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) 下载最新正式版安装包（`OpenFlux-Hub_Setup_v*.exe`）。
2. 双击运行安装向导，按提示选择安装目录并完成安装。
3. 启动 **OpenFlux Hub**，即可进入「0 内置驱动」纯净底座主界面。

#### 方式二：使用绿色免安装便携版
1. 在 Releases 页面下载对应的便携版 `.zip` 压缩包（如有提供）。
2. 解压至本地任意目录（建议避免包含特殊权限的 `C:\Program Files\`）。
3. 直接双击运行其中的 `OpenFlux Hub.exe`，无需安装步骤，删除目录即可移除主程序。

> [!NOTE]
> **Windows SmartScreen 提示**：本项目为个人/社区开源构建，暂未购买商业代码签名证书。首次运行时若弹出「Windows 已保护你的电脑」，点击**「更多信息」→「仍要运行」**即可；全部正式发布包均随附 `SHA-256` 校验哈希供核对完整性。

---

### 2. 安装设备与功能扩展包（`.afext`）

#### 方式一：应用内「扩展仓库」一键安装（推荐）
1. 打开 **OpenFlux Hub**，点击导航中的**「扩展仓库」**（或连接外设后根据首页提示一键跳转）。
2. 按你手头的外设或所需进阶玩法，点击对应设备扩展（`ext-*`）或功能扩展（`feat-*`）的安装按钮。
3. 底座会自动完成下载、**`SHA-256 + Ed25519` 公钥验签**并热加载生效，**无需重启主程序**。

#### 方式二：离线导入本地 `.afext` 扩展包
1. 从 [extension-registry Releases](https://github.com/OpenFlux-Hub/extension-registry/releases) 或 [CNB 扩展包镜像](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) 下载所需的 `.afext` 扩展包文件。
2. 打开主程序**「扩展管理」**，点击**「导入本地扩展」**并选中已下载的 `.afext` 文件即可完成离线安装。

> [!TIP]
> **绿色插拔与零残留**：所有扩展均支持单独启用、停用与卸载。停用功能扩展后立即释放硬件租约与后台采集流，零常驻性能开销。从官方仓库以外获取的本地/自定义源扩展包会显式标注未签名风险，请仅安装来源可信的扩展包。

---

### 3. 更新与纯净卸载

- **分离式更新**：主程序底座与各 `.afext` 扩展包互不耦合、各自独立更新。顶栏更新胶囊仅在你主动点击或检测时检查新版本，**零后台静默下载**。
- **纯净卸载**：
  - 安装版可在 Windows「设置 → 应用 → 已安装的应用」中找到 **OpenFlux Hub** 一键卸载；
  - 便携版直接删除解压目录即可完成卸载；
  - 单个外设驱动或功能扩展无需重装主程序，在「扩展管理」内随时一键移除。

---

## 开发者指南

> 以下内容面向开发者、扩展作者或希望自行从源码编译与验证的用户。完整在线文档亦可访问 [docs.openflux.work](https://docs.openflux.work/)。

### 目录结构

```text
source/
  electron/            Electron 主进程、af-ext:// 沙盒协议、Ed25519 验签、IPC 与 OpenRGB / MCP 桥接
  src/                 React 19 + Tailwind CSS v4 前端工作台、主题引擎、UI-Kit 与设备能力总线
    modules/           各品牌设备协议与跨品牌功能扩展模块源码及脚手架 (_template)
  native/              Rust 轻量化原生守护进程 (openflux-daemon) 与前台窗口监听器 (astraflux-watcher)
  tests/               550+ 项单元与主题回归测试 (tests/unit/*.test.mjs & tests/theme/*.test.mjs)
  tools/               扩展 6 项门禁体检 (verify-ext.mjs)、.afext 打包、推送前安全自检与安装脚本
docs/                  Extension SDK v1、Theme SDK、Rust 守护进程架构、MCP 指南与社区分仓规范
tools/ai-adapter-kit/  零安装 WebHID 设备指纹探针与非开发者 5 步 AI 协同适配提示词
software/              正式版 OTA 更新清单 (manifest.json) 与版本更新日志
release-links/         多渠道下载链接与 SHA-256 哈希汇总索引
```

### 从源码构建与运行测试

前置环境：`Windows 10 / 11 (x64)`、`Node.js 22+`（可选：编译原生守护进程需 `Rust stable` 工具链；打包安装向导需 `Inno Setup 6`）。

```powershell
# 1. 进入主程序源码目录并安装依赖
cd source
npm install

# 2. 启动前端开发调试服务 / 生产构建
npm run dev
npm run build

# 3. 运行 550+ 项单元与主题回归测试（与 GitHub Actions CI 一致）
npm test
```

```powershell
# 对单个扩展源码目录或 .afext 归档执行 6 项安全与防串包门禁体检
npm run verify:ext -- src/modules/mchose-keyboard

# 编译单个扩展为单文件 ESM 并打包为 .afext（默认开启 verify-ext 门禁）
node tools/build-afext.mjs src/modules/mchose-keyboard

# 可选：启用仓库本地 pre-push 安全自检钩子（在仓库根目录执行）
git config --local core.hooksPath .githooks
```

<details>
<summary><b>可选：从源码编译 Rust 原生守护进程</b></summary>

```powershell
# 首次编译需联网拉取 Cargo 依赖（产物位于 target/release/openflux-daemon.exe）
cd source/native/openflux-daemon
cargo build --release

# 如本地已有离线 crate 缓存，也可直接运行一键编译并同步至 source/electron/bin/
node source/tools/build-native-daemon.mjs
```

</details>

### 专题规范与贡献入口

| 专题文档 | 适用对象与内容概要 |
| :--- | :--- |
| **[贡献指南](CONTRIBUTING.md)** | 社区分仓协作、分支与 PR 流程、代码自检与提交红线 |
| **[安全政策](SECURITY.md)** | 安全漏洞私密上报通道、版本支持范围与沙盒安全边界 |
| **[AI 一键适配新设备手册](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)** | 端到端 6 步适配闭环、无硬件 Mock 联调、一键总提示词与最小示例 |
| **[多模块验收清单与视觉规范](docs/extension-sdk/DEVICE_ACCEPTANCE_CHECKLIST.md)** | 双向回读真写入验证、同协议多阵列检测、前后端解耦与自定义设备外观规范 |
| **[AI 检索索引 (`docs/llms.txt`)](docs/llms.txt)** | 面向 AI 编程助手的精简文档地图、CLI 命令与安全红线 |
| **[Extension SDK v1 规范](docs/extension-sdk/EXTENSION_SDK_V1.md)** | 扩展清单、Capability Bus 能力总线、UI Slots 与生命周期契约 |
| **[组织分仓与社区发包指南](docs/COMMUNITY_ORG_GUIDE.md)** | 多仓协作拓扑、PR 6 项门禁与腾讯云 CNB 签名发包流水线 |
| **[AI 协同适配工具箱](tools/ai-adapter-kit/README.md)** | 零安装硬件指纹探针与非开发者 5 步 AI 协同适配流程 |
| **[Theme SDK 规范](docs/theme-sdk/THEME_SDK_SPEC.md)** | 语义组件与皮肤解耦、主题令牌及 `.af-theme.json` 规范 |
| **[Rust 原生守护进程架构](docs/NATIVE_DAEMON_ARCHITECTURE.md)** | 前台监测、WASAPI 内录、屏幕取色与低开销本机通信分层 |
| **[AI MCP 接入指南](docs/MCP_INTEGRATION_GUIDE.md)** | 12 家 AI 客户端预设配置与离线安全控灯协议说明 |

---

## 社区交流

- **QQ 交流群**：**`1131310645`**（[点击一键唤起 QQ 加群](https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI)）
- **社区讨论与想法征集**：[GitHub Discussions](https://github.com/OpenFlux-Hub/openflux-hub/discussions)
- **问题反馈与功能建议**：[GitHub Issues](https://github.com/OpenFlux-Hub/openflux-hub/issues)
- **官方联系邮箱（商务合作 / 安全反馈 / 组织联络）**：[`contact@openflux.work`](mailto:contact@openflux.work)

---

## 赞赏与支持

如果 **OpenFlux Hub** 为你带来了纯净高效的外设使用体验，欢迎支持项目持续维护与生态扩展：

<div align="center">

| 微信赞赏 | 爱发电 (Afdian) |
| :---: | :---: |
| <img src="logo/wechat_sponsor.png" alt="微信赞赏码" width="200" /> | <a href="https://afdian.com/a/Kutaze" target="_blank" rel="noopener noreferrer"><img src="docs/assets/afdian-card-kutaze.png" alt="爱发电官方创作者卡片 - Kutaze" width="256" /></a> |
| **一分钱也是爱 · 乐禾泽** | [点击卡片前往爱发电主页 (`afdian.com/a/Kutaze`)](https://afdian.com/a/Kutaze) |

</div>

> 本项目为纯粹的开源非盈利社区项目，无需购买任何激活码。官方交流渠道仅为上述 **QQ 群（1131310645）**、GitHub Issues / Discussions 与官方邮箱 **`contact@openflux.work`**，请注意甄别。

### 赞助致谢

感谢每一位支持 OpenFlux Hub 持续维护的赞助者，点击下方头像墙前往官网查看[完整赞助者名录](https://openflux.work/zh-hans/#/sponsor)。

<div align="center">
  <a href="https://openflux.work/zh-hans/#/sponsor" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/sponsors.svg" alt="OpenFlux Hub Sponsors" />
  </a>
</div>

---

## 鸣谢与协议

- **协议与视觉参考**：[sparklinkplayjoy/keyboard-docs](https://github.com/sparklinkplayjoy/keyboard-docs) · [Octans](https://github.com/s0ng1v/Octans) · [OpenRGB](https://gitlab.com/CalcProgrammer1/OpenRGB) · [Duoasa/QuotaView](https://github.com/Duoasa/QuotaView)
- **基础技术栈与工具**：React · Vite · Electron · Rust · Tailwind CSS · Lucide Icons · [KeyCheck](https://keycheck.online/)
- **开源协议**：本项目基于 [MIT License](LICENSE) 开源。
- **品牌与视觉说明**：项目名称 `OpenFlux Hub`、Logo 及品牌视觉资产归属项目维护团队；社区二次分发或衍生构建请使用独立名称与图标，避免与官方发行版混淆。
- **免责声明**：本项目为第三方社区开源项目，与任何外设商业品牌或联盟均无官方隶属或授权关系；文中品牌与商标仅用于客观兼容性描述，请在硬件额定规格内合理使用。

---

## Star History

<div align="center">
  <a href="https://star-history.com/#OpenFlux-Hub/openflux-hub&Date" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date" />
    </picture>
  </a>
</div>

---

## 代码贡献者 (Contributors)

感谢每一位向 [OpenFlux-Hub](https://github.com/OpenFlux-Hub) 全组织仓库贡献代码的开发者。

<div align="center">
  <a href="https://github.com/OpenFlux-Hub" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/contributors.svg" alt="OpenFlux-Hub Organization Contributors" />
  </a>
</div>
