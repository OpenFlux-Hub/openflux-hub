# OpenFlux Hub · AI 一键适配新设备实战手册（SDK v1 · v1.3.1）

> **适用对象**：想用 AI 编程助手（Cursor、Claude Code、Codex、Antigravity、Gemini CLI 等）零基础或高效为 OpenFlux Hub 适配新品牌外设的开发者与玩家。
>
> **基准版本**：`OpenFlux Hub v1.3.1`（`sdkApiVersion: 1`） · **权威规范**：本文档与 [EXTENSION_SDK_V1.md](./EXTENSION_SDK_V1.md) 配套使用；面向 AI 检索的精简索引见 [docs/llms.txt](../llms.txt)。
>
> **向后兼容约定**：SDK v1 运行时内部共享键 `globalThis.__ASTRAFLUX_HOST_SHARED__`、外部组件模块名 `@astraflux/ui-kit`、`af-ext://` 只读协议及 `.afext` 包后缀均保持稳定不变。

---

## 0. 一页速查与 AI 检索入口

### AI 开工必读文件清单（按优先级）

| 顺序 | 文件路径 | 作用 |
| :---: | :--- | :--- |
| 1 | `docs/llms.txt` | AI 检索总入口：权威文档清单、CLI 命令与禁碰红线 |
| 2 | `docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md` | 本文档：6 步适配闭环、Mock 联调、总提示词与最小示例 |
| 3 | `docs/extension-sdk/EXTENSION_SDK_V1.md` | 完整契约：`manifest.json` 字段、Capability Bus、UI Slots、`HostServices` |
| 4 | `docs/extension-sdk/UI_KIT_CATALOG.md` | `@astraflux/ui-kit` 组件清单与主题 CSS 令牌（写界面必读） |
| 5 | `docs/extension-sdk/EXTENSION_QUALITY_METRICS.md` | 性能功耗、WebHID 串行稳健性与 6 项门禁 PR 验收清单 |
| 6 | `source/src/modules/_template/index.js` | 可直接复制的设备扩展标准模板（另有 `mode-a-capability-only.js` / `mode-b-standalone-driver.js`） |
| 7 | `docs/NATIVE_DAEMON_ARCHITECTURE.md` | 宿主原生守护进程安全边界（仅当插件需要前台窗口监测/音频频谱能力时阅读） |

### 6 条不可触碰的强制红线

1. **纯 WebHID 沙盒边界**：禁止在扩展中引入 `.node` / `.exe` / `.dll` / `.bat` / `.ps1` / `.cmd` / `.so` / `.dylib`，禁止 `eval`、`new Function`、`child_process`、`fs`。
2. **严禁固件刷写与校准擦除**：禁止任何 DFU、Bootloader、固件升级或出厂霍尔校准 Flash 擦除指令。
3. **系统输入页永久黑名单**：`hidFilters` 与 `match()` 严禁包含 `0x0001:0x0002`（系统鼠标）、`0x0001:0x0006`（系统键盘）以及空对象通配符 `{}`。
4. **纯同步零 I/O `match()`**：严禁 `async match()`，严禁在 `match()` 中调用 `open()`、`sendReport()` 或 `sendFeatureReport()`。
5. **硬件真实性与无 SN 碰撞**：纯有线设备必须返回 `hasBattery: false, batteryPercent: null`；无线设备未收到真实电量包前 `batteryPercent` 必须为 `null`；必须调用 `buildStableDeviceKey()` 并过滤占位序列号。
6. **主题解耦与卫生纪律**：禁止原生弹窗（`alert` / `confirm` / `prompt`）、原生 `<input type="range">` 与 `<select>`；禁止硬编码 `#FFFFFF` / `#000000` 页面底色；全仓库源码与文档严格零 Emoji。

### 常用真实 CLI 命令（在仓库根目录执行）

```bash
# 1. 6 项强制合规门禁体检（目录或 .afext 归档均可）
node source/tools/verify-ext.mjs source/src/modules/<ext-id>
node source/tools/verify-ext.mjs dist-ext/<ext-id>-<version>.afext

# 2. 编译为单文件 ESM、自动执行 6 项门禁并打包为 .afext（推荐）
node source/tools/build-afext.mjs source/src/modules/<ext-id> --out-dir dist-ext

# 3. 轻量直接打包现有目录为 .afext（无 Vite 编译，适合纯 JS 扩展）
node source/tools/pack-afext.cjs source/src/modules/<ext-id> dist-ext/<extId>-<version>.afext

# 4. 可选：使用本地开发者私钥对 .afext 进行 Ed25519 签名（正式版由云端 CI 签名）
node source/tools/build-afext.mjs source/src/modules/<ext-id> --out-dir dist-ext --key <private-key.pem>
```

---

## 1. 完整 6 步适配闭环

```mermaid
flowchart LR
    S1["步骤 1<br/>采集指纹<br/>hid-fingerprint.html"] --> S2["步骤 2<br/>抓包差分<br/>webhid-recorder.js"]
    S2 --> S3["步骤 3<br/>生成骨架<br/>manifest + entry"]
    S3 --> S4["步骤 4<br/>无硬件 Mock<br/>演示与联调"]
    S4 --> S5["步骤 5<br/>6 项门禁<br/>verify-ext.mjs"]
    S5 --> S6["步骤 6<br/>打包 .afext<br/>与提交 PR"]
```

### 步骤 1：准备环境与采集设备指纹（`01_fingerprint.json`）

1. 使用 Chrome 或 Edge 浏览器打开 `tools/ai-adapter-kit/hid-fingerprint.html`（纯前端只读页面，零写包、无需安装 Node）。
2. 点击「连接设备扫描」，选中目标外设并导出 `01_fingerprint.json`（文件仅含 VID/PID、UsagePage/Usage、Report 长度与脱敏名称）。
3. 按输出自动分流：
   - **L1（已有协议族）**：如命中星闪（`0x1CA6` + `0xFFB0`）、迈从 GLW/QHW/MS-NewV3/MagDock（`0x3837`）或标准 VIA/Vial Raw HID（`0xFF60:0x0061`），优先在对应已有扩展中增量补充型号元数据，不要重复造轮子。
   - **L2（纯 WebHID 新品牌）**：存在私有控制集合（`UsagePage >= 0xFF00` 或合法非系统 Output/Feature 通道），进入步骤 2。
   - **L3（纯音频/纯系统输入页）**：仅暴露 `0x000C` 媒体控制或标准键鼠页，停止生成 WebHID 驱动，仅记录排除规则。

> 提示：如果你没有开发环境，可直接在 `hid-fingerprint.html` 中脱敏上报指纹协助社区收录；完整工具说明见 [tools/ai-adapter-kit/README.md](../../tools/ai-adapter-kit/README.md)。

![在线 WebHID 指纹探针实机扫描与拓扑识别](../assets/guide-v1.3/dev-02-webhid-fingerprint.png)

::: tip 桌面端内置只读硬件探测
除了浏览器打开 `hid-fingerprint.html`，你也可以直接在 OpenFlux Hub 桌面端进入 **「设置 -> 硬件探测」**，点击 **「扫描 WebHID」** 采集真实描述符或点击 **「HID 模拟样本」** 预览 7 台典型外设的分流结构：
:::

![桌面端内置硬件探测模拟样本界面](../assets/guide-v1.3/dev-01-hid-probe.png)

### 步骤 2：原厂网页驱动抓包差分（`02_action_trace.json`）

1. 若目标设备提供官方网页驱动（WebHID），打开后按 `F12` 进入 Console。
2. 复制 `tools/ai-adapter-kit/webhid-recorder.js` 全文粘贴到 Console 并回车。
3. 按页面顶部悬浮胶囊条的 5 个步骤逐项操作：
   - `init`：连接与只读状态读取（型号、固件、电量、当前配置）
   - `polling`：切换回报率（如 1K / 2K / 4K / 8K）
   - `travel`：调整触发行程 / RT / 死区（仅磁轴键盘）
   - `lighting`：切换灯效、颜色、亮度
   - `profile`：切换板载配置槽位
4. 点击导出 `02_action_trace.json`。
5. 配合 [prompts/02-protocol-diff.md](../../tools/ai-adapter-kit/prompts/02-protocol-diff.md) 提取纯函数编解码器 `protocol/<Vendor>Codec.js` 并编写 Node 单元测试：
   - **绝对反幻觉原则**：每条指令必须能回溯到抓包中的真实 `seq` 编号；未出现或未确认的字节一律标为 `UNVERIFIED` 并禁止暴露写入入口。
   - 所有校验和算法必须经至少 2 帧真实报文验算一致。
   - 自动丢弃任何混入的 DFU / 固件升级 / 出厂校准写入帧。

### 步骤 3：生成合规扩展骨架（`manifest.json` + `entry.mjs` / `index.js`）

1. 先选定集成模式（三种模式均受官方一等支持）：
   - **Mode A（`capability-only`）**：不想写完整前端页，只提供 `cap:rgb.live-frame@1` / `cap:profile.slot@1` / `cap:battery.status@1` 等标准能力，直接复用宿主内置轻量能力概览页（参考 `source/src/modules/_template/mode-a-capability-only.js`）。
   - **Mode B（`standalone-driver`）**：提供本品牌完整独立工作区，不接入跨品牌插件（参考 `mode-b-standalone-driver.js`）。
   - **Mode C（`full-driver`）**：既有完整工作区，又通过 `provides` 开放标准能力，自动兼容神光同步、GIF 灯效、自动切板载等跨品牌插件（参考 `source/src/modules/_template/index.js`）。
2. 在 `source/src/modules/<vendor>-<category>/` 下创建模块（独立分仓命名推荐 `ext-<vendor>-<category>`），确保：
   - 设备扩展 `id` 严格匹配 `^[a-z0-9]+-(keyboard|mouse|pad|headset|speaker|controller|lighting|other)$`；
   - 功能扩展 `id` 严格匹配 `^[a-z0-9][a-z0-9-]{2,48}$`；
   - `sdkApiVersion: 1`，`permissions` 仅申请最小必需项（白名单：`webhid`、`storage`、`blobStorage`、`notify`、`windowWatcher`、`audioSpectrum`）；
   - `match(rawHidDevice)` 为纯同步静态函数，明确过滤掉同 VID 下的其他品类 PID；
   - `probe(rawHidDevice, host)` 所有 HID 握手必须带 `<= 1200ms` 超时熔断，并使用严格串行队列避免并发串包。
3. 先只落地只读握手与状态回读（参考 `prompts/03-readonly-handshake.md`），确认插拔识别准确、关闭软件后硬件正常使用，再按风险梯度逐步接入写入功能（灯光 -> 回报率/切槽 -> 行程/RT -> 改键/宏，参考 `prompts/04-graduated-write-ui.md`）。

### 步骤 4：无硬件 Mock 演示与联调

在没有真机、或需要把扩展分享给维护者/其他开发者评审 UI 时，必须提供完整、诚实的脱敏 `mockDevices`：

1. **脱敏与真实性要求**：
   - 严禁包含真实硬件序列号（`serialNumber` 必须省略或置为 `null`）；
   - 纯有线模拟设备：`connectionMode: 'wired'`、`hasBattery: false`、`batteryPercent: null`；
   - 无线模拟设备：可提供合理演示电量（如 `batteryPercent: 78`），并标注为模拟预览；
   - Mock 键盘默认采用大众熟悉的 65% 或 75% 标准配列（1U 按键保持 `1:1` 正方形比例）。
2. **在无真机环境直接预览与联调**：
   - **本地开发预览**：在主仓 `source/` 目录执行 `npm run dev` 或打包后在桌面端打开，确认「扩展管理 -> 本地导入 / 开发模式」可加载你的扩展包，首页在无真机时可通过模拟设备预览入口展示完整卡片与工作区；
   - **共享给别人演示**：打包出 `.afext` 文件（见步骤 6）发给对方，对方只需在 **OpenFlux Hub -> 设置 -> 扩展管理 -> 我的扩展 -> + 导入** 中选中 `.afext`（或添加你的自定义仓库源 URL），无需插真机即可预览 `mockDevices`、能力总线联动与界面交互；

![桌面端扩展管理本地导入入口](../assets/guide-v1.3/dev-03-ext-installed.png)
   - **UI 回归必查项**（标准桌面视口 `1366x860`）：
     - 以 `<DriverWorkspaceShell>` 为根容器，保留统一左侧同心悬浮导航栏 + 右侧主内容滚动容器（`flex-1 min-h-0 overflow-y-auto custom-scrollbar`）；
     - 滑块复用 `@astraflux/ui-kit` 的 `Slider` / `VerticalTravelSlider`，下拉复用 `Select`，弹窗复用 `Modal` / `host.toast`；
     - 切换浅色 / 深色 / 极简光学 / 液态玻璃主题无硬编码 `#FFFFFF` / `#000000` 底色穿帮，阴影无裁切。

> **多语言（i18n）提示**：OpenFlux Hub 宿主支持 `zh-CN` / `en-US` / `ja-JP`。若你的扩展暂未翻译英文/日文界面，请在 `manifest.json` 中显式声明 `i18n: { defaultLocale: "zh-CN", supportedLocales: ["zh-CN"] }`，宿主会自动向非中文用户展示非阻塞说明条（详见 [EXTENSION_SDK_V1.md](./EXTENSION_SDK_V1.md) 第 11 节）。

### 步骤 5：运行 6 项强制合规门禁（`verify-ext.mjs`）

在仓库根目录执行：

```bash
node source/tools/verify-ext.mjs source/src/modules/<ext-id>
```

以下 6 项门禁必须全部输出 `PASS`（退出码 `0`）：

| 门禁 ID | 检查名称 | 强制通过标准 |
| :--- | :--- | :--- |
| `manifest` | Manifest & SDK v1 Contract | `sdkApiVersion === 1`、`id`/`type`/`version`/`permissions` 全部合规 |
| `security` | Security & Static Redlines | 零禁止二进制/脚本、零 NTFS 违规文件名、零 `eval`/`new Function`/`child_process`/`fs`/固件刷写关键字 |
| `hygiene` | UI Hygiene | 零 `alert`/`confirm`/`prompt`，全扩展文件零 Emoji |
| `hid-filters` | WebHID Static Filters | 过滤表非空、无 `{}` 通配符、无 `0x0001:0x0002` / `0x0001:0x0006` |
| `mock-truth` | Mock Devices Hardware Truth | `mockDevices` 非空、无真实 SN 泄漏、有线设备无虚假电量 |
| `anti-collision` | 8-Device Anti-Collision Matrix | 同步 `match()` 实跑 8 台对照组设备（星闪 ES68 / Su66 Max、迈从 GT 75 / A5 V3 Ultra+ / MagDock / K20 GT、VGN 鼠标、罗技鼠标），零异常、零 Promise、零跨品牌/跨品类误命中 |

### 步骤 6：打包 `.afext`、复检与提交 PR

```bash
# 推荐：使用 Vite/Rolldown 编译单文件 ESM + 自动执行 verify-ext 门禁 + 打包归档
node source/tools/build-afext.mjs source/src/modules/<ext-id> --out-dir dist-ext

# 备选：纯 JS/MJS 扩展无需打包编译时，直接归档为 .afext
node source/tools/pack-afext.cjs source/src/modules/<ext-id> dist-ext/<extId>-<version>.afext

# 必须对最终生成的 .afext 归档再跑一次 6 项门禁复检
node source/tools/verify-ext.mjs dist-ext/<extId>-<version>.afext
```

提交 PR 前自证清单：
- 扩展 ID、适配机型清单（十六进制 `VID:PID`）、支持的集成模式（A / B / C）与 `i18n` 状态；
- 协议来源说明（脱敏 `01_fingerprint.json` + 抓包 `seq` 证据表）；
- `verify-ext.mjs` 对源码目录与 `.afext` 归档双 `PASS` 输出摘要；
- 无硬件 `mockDevices` 浅/深色 `1366x860` 界面验收截图；
- 真机 15 秒操作录屏核对项：插拔识别 -> 核心设置生效 -> 退出软件后硬件输入与板载状态正常；
- `.afext` 单包体积建议不超过 `2 MB`（官方公钥签名由组织 CI 流水线在发版时完成，PR 中严禁提交任何 `.pem` 私钥）。

### 独立扩展仓（`ext-*`） vs 主仓内开发，以及如何提交上架

1. **新设备开发者不要往 `OpenFlux-Hub/openflux-hub` 提 PR**：
   - 在**你自己的 GitHub 账号**下新建独立仓库（推荐命名 `ext-<vendor>-<category>`）；
   - 开发阶段直接用主仓提供的 `node source/tools/verify-ext.mjs <ext-dir>` 与 `build-afext.mjs` 体检和打包 `.afext`，通过桌面端「扩展管理 -> 导入本地扩展」离线实测。
2. **上线与分发的两种正规路径**：
   - **路径 A · 自托管第三方仓库源**：在自己的仓库 Release 发布 `.afext` 与 `registry.json`，用户在桌面端「扩展仓库 -> 自定义仓库源」直接订阅安装；
   - **路径 B · 申请收录进官方 `OpenFlux-Hub` 商店**：向 **`https://github.com/OpenFlux-Hub/extension-registry`** 提交 Issue / PR，附上独立仓库 URL、[DEVICE_ACCEPTANCE_CHECKLIST.md](./DEVICE_ACCEPTANCE_CHECKLIST.md) 验收表与 `verify-ext.mjs` 双 6/6 `PASS` 输出；维护者安全复核后，可迁入 `OpenFlux-Hub` 组织并由官方 CI 用 Ed25519 私钥签名上架。
   - *（只有修复底座 Bug、核心工具或公开文档时，才向 `OpenFlux-Hub/openflux-hub` 提 PR。）*
   - 完整的 3 档外部开发者上架与入驻权限说明见 [COMMUNITY_ORG_GUIDE.md](../COMMUNITY_ORG_GUIDE.md)。

### 核心入参签名速查（无需翻完完整 SDK 规范）

| 入口 / 对象 | 关键签名 / 字段 | 说明 |
| :--- | :--- | :--- |
| `match(rawHidDevice)` | `(HIDDevice) => { matched, role?, confidence?, protocolFamily? }` | 必须纯同步零 I/O，严禁 `async` 或调用 `open()` |
| `probe(rawHidDevice, host)` | `async (HIDDevice, HostServices) => DeviceSummary \| null` | 仅需读取描述符或发只读握手时再检查 `if (!rawHidDevice.opened) await rawHidDevice.open()`，必须带 `<= 1200ms` 超时熔断 |
| `WorkspaceComponent` | `({ session, deviceSummary, featureSlots, onBackHome }) => ReactNode` | 透传给 `<DriverWorkspaceShell>`，严禁在 React 组件内直接调 `sendReport()` |
| `host.storage` / `host.toast` | `manifest.permissions` 须声明 `'storage'` / `'notify'` | `host.storage` 按扩展隔离命名空间；`host.toast` 替代原生 `alert` / `confirm` |
| `manifest.json` | 扩展根目录**必须**存在独立 `manifest.json` 文件 | `verify-ext.mjs` 对 `.afext` 归档强制校验根目录独立 `manifest.json`（JS 入口可同时导出同名 `manifest` 常量） |

### 独立扩展仓自包含工具函数（替代 `../../shell/DeviceHubManager.js`）

在主仓外开发 `ext-*` 时，无法导入 `../../shell/DeviceHubManager.js`，请在你的扩展仓新建 `utils/deviceKey.js`（与宿主算法完全一致，仅 20 行）：

```js
const PLACEHOLDER_SN = new Set(['', '0123456789', '00000000', '12345678', '123123123', '9999', 'unknown']);

export function isPlaceholderSerialNumber(sn) {
  if (sn === null || sn === undefined) return true;
  return PLACEHOLDER_SN.has(String(sn).trim().toLowerCase());
}

export function buildStableDeviceKey({
  extensionId = 'unknown',
  category = 'other',
  protocolFamily = 'default',
  vendorId = 0,
  productId = 0,
  productName = 'Unknown Device',
} = {}) {
  const hex4 = (v) => {
    const n = typeof v === 'number' ? v : Number.parseInt(String(v || '0').replace(/^0x/i, ''), 16);
    return (Number.isFinite(n) && n >= 0 ? Math.trunc(n) : 0).toString(16).padStart(4, '0').toLowerCase();
  };
  const name = String(productName || 'Unknown Device').replace(/[\u0000-\u001F\u007F]/g, '').replace(/:/g, '-').replace(/\s+/g, ' ').trim() || 'Unknown Device';
  return `${extensionId}:${category}:${protocolFamily}:${hex4(vendorId)}:${hex4(productId)}:${name}`;
}
```

> UI 组件导入差异：在主仓内临时测试模板时使用 `'../../ui-kit/index.js'`；在**独立扩展仓（`ext-*`）**内务必改为 `import { ... } from '@astraflux/ui-kit';`。

---

## 2. 一键复制：AI 一键适配总提示词

将下面整段复制给任意 AI 编程助手，并在末尾附上你的 `01_fingerprint.json`（及可选 `02_action_trace.json`）即可启动端到端适配：

```text
你是 OpenFlux Hub (v1.3.1 / Extension SDK v1) 外设扩展开发工程师。请先阅读仓库内以下权威文档后再动手：
1. docs/llms.txt
2. docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md
3. docs/extension-sdk/EXTENSION_SDK_V1.md
4. docs/extension-sdk/UI_KIT_CATALOG.md
5. source/src/modules/_template/index.js

【本次任务目标】
请基于我提供的设备资料，为新设备完成合规的 SDK v1 设备扩展开发（先确认所属 L1/L2/L3 分流与 Mode A/B/C 集成模式）：
- 场景支持：磁轴键盘 / 常规机械键盘 / 无线鼠标 / VIA Raw HID / 跨品牌灯效与能力桥接。
- 输入物：见下方附带的 `01_fingerprint.json`（以及可选的 `02_action_trace.json` 或协议文档）。

【强制安全与工程红线（违反即停止）】
1. 纯 WebHID 沙盒：禁止引入 .node/.exe/.dll/.bat/.ps1/.cmd，禁止 eval / new Function / child_process / fs。
2. 严禁固件刷写、Bootloader、DFU 或出厂霍尔校准 Flash 擦除指令。
3. hidFilters 与 match() 严禁包含 0x0001:0x0002、0x0001:0x0006 或空对象 {}。
4. match() 必须纯同步零 I/O，严禁 async、open()、sendReport()、sendFeatureReport()；probe() 握手必须 <= 1200ms 超时熔断且读写严格串行。
5. 严禁脑补未验证协议字节：所有指令必须来自真实抓包证据（标明 seq）或官方公开规范；未知字段一律标为 UNVERIFIED 且不暴露写入入口。
6. 硬件真实性：纯有线设备必须 hasBattery: false、batteryPercent: null；无线设备未收到真实电量前 batteryPercent 为 null；使用 buildStableDeviceKey() 并过滤占位 SN。
7. UI 规范：若实现工作区，根容器使用 <DriverWorkspaceShell>，滑块/下拉/开关/弹窗强制复用 @astraflux/ui-kit，严禁原生 <input type="range">、<select>、alert/confirm/prompt；仅使用主题 CSS 变量，禁止硬编码 #FFFFFF/#000000 页面底色；全文件零 Emoji。

【交付与自检步骤】
1. 输出 L1/L2/L3 分流结论与 Mode A/B/C 选型建议；
2. 若为 L2 新设备：在你自己的独立扩展仓 `ext-<vendor>-<category>`（或在主仓本地测试目录 `source/src/modules/<vendor>-<category>/`）生成**独立的 `manifest.json` 文件**（`.afext` 强制要求根目录存在该文件）、自包含 `utils/deviceKey.js`（独立仓勿引 `../../shell/DeviceHubManager.js`）、纯函数编解码器 `protocol/*Codec.js`（附 Node 单元测试）、`entry.mjs` / `index.js`（含 `match`、`probe`、`createCapabilityProviders`、`dispose` 与脱敏 `mockDevices`）；
   - 复制 `source/src/modules/_template/` 时，务必将空的 `hidFilters: []` 与 `mockDevices: []` 填为真实目标设备；独立扩展仓 UI 统一从 `@astraflux/ui-kit` 导入；
3. 导出完整无硬件 mockDevices，说明如何通过本地导入 .afext 在无真机下预览演示；
4. 运行以下命令并逐项修复直至全部 exit 0：
   - node source/tools/verify-ext.mjs source/src/modules/<ext-id>
   - node source/tools/build-afext.mjs source/src/modules/<ext-id> --out-dir dist-ext
   - node source/tools/verify-ext.mjs dist-ext/<ext-id>-<version>.afext
   - （如有编解码单测）node --test <codec-test-file>
5. 最终按清单汇报：变更文件列表、已验证/UNVERIFIED 指令表、verify-ext 6 项门禁输出、mockDevices 验收说明与 PR 描述模板。未经我明确指示严禁执行 git push。

【附：我的设备指纹与抓包资料】
（在此粘贴 01_fingerprint.json、02_action_trace.json 或设备型号/场景说明）
```

---

## 3. 可运行最小示例对照（与 v1.3.1 源码一致）

### 3.1 最小 `manifest.json`（Mode A/C 通用）

```json
{
  "id": "demo-keyboard",
  "type": "device",
  "supportMode": "full-driver",
  "name": "Demo Keyboard Extension",
  "vendor": "demo",
  "category": "keyboard",
  "version": "1.0.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.0",
  "entry": "./entry.mjs",
  "hidFilters": [
    { "vendorId": 4660, "productId": 22136, "usagePage": 65280, "usage": 1 }
  ],
  "companionFilters": [],
  "provides": ["cap:rgb.live-frame@1", "cap:profile.slot@1"],
  "permissions": ["webhid", "storage", "notify"],
  "i18n": {
    "defaultLocale": "zh-CN",
    "supportedLocales": ["zh-CN"]
  },
  "author": "OpenFlux Hub Community",
  "license": "MIT"
}
```

### 3.2 最小合规 `entry.mjs`（可通过 `verify-ext.mjs`）

```js
import { buildStableDeviceKey, isPlaceholderSerialNumber } from '../../shell/DeviceHubManager.js';

export const manifest = Object.freeze({
  id: 'demo-keyboard',
  type: 'device',
  supportMode: 'full-driver',
  name: 'Demo Keyboard Extension',
  vendor: 'demo',
  category: 'keyboard',
  version: '1.0.0',
  sdkApiVersion: 1,
  minHubVersion: '1.3.0',
  entry: './entry.mjs',
  hidFilters: [
    { vendorId: 0x1234, productId: 0x5678, usagePage: 0xff00, usage: 0x0001 },
  ],
  companionFilters: [],
  provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
  permissions: ['webhid', 'storage', 'notify'],
  author: 'OpenFlux Hub Community',
  license: 'MIT',
});

const DEMO_VID = 0x1234;
const DEMO_PID = 0x5678;
const DEMO_USAGE_PAGE = 0xff00;

export function match(rawHidDevice) {
  if (!rawHidDevice || rawHidDevice.vendorId !== DEMO_VID || rawHidDevice.productId !== DEMO_PID) {
    return { matched: false };
  }
  const cols = Array.isArray(rawHidDevice.collections) ? rawHidDevice.collections : [];
  if (cols.length > 0 && !cols.some((c) => c && c.usagePage === DEMO_USAGE_PAGE)) {
    return { matched: false };
  }
  return { matched: true, role: 'primary', confidence: 0.99, protocolFamily: 'demo-v1' };
}

export async function probe(rawHidDevice) {
  const productName = rawHidDevice?.productName || 'Demo 75 Keyboard';
  const serialNumber = isPlaceholderSerialNumber(rawHidDevice?.serialNumber)
    ? null
    : rawHidDevice?.serialNumber || null;

  return {
    deviceKey: buildStableDeviceKey({
      extensionId: manifest.id,
      category: manifest.category,
      protocolFamily: 'demo-v1',
      vendorId: DEMO_VID,
      productId: DEMO_PID,
      productName,
    }),
    extensionId: manifest.id,
    vendorName: 'Demo',
    displayName: productName,
    category: manifest.category,
    protocolFamily: 'demo-v1',
    vendorId: DEMO_VID,
    productId: DEMO_PID,
    serialNumber,
    connected: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 1000,
    layoutLabel: '75% 82 keys',
    capabilities: [...manifest.provides],
  };
}

export function createCapabilityProviders(session) {
  let activeSlot = 0;
  const slots = [
    { index: 0, name: 'Profile 1' },
    { index: 1, name: 'Profile 2' },
    { index: 2, name: 'Profile 3' },
  ];

  return {
    'cap:rgb.live-frame@1': {
      getMatrixMeta: () => ({ rows: 6, cols: 16, keyCount: 82 }),
      writeLiveRgbFrame: async (rgbUint8Array) => {
        await session?.onWriteLiveRgbFrame?.(rgbUint8Array);
      },
      restoreHardwareLighting: async () => {
        await session?.onRestoreHardwareLighting?.();
      },
    },
    'cap:profile.slot@1': {
      getSlots: async () => slots.map((s) => ({ ...s })),
      getActiveSlot: async () => activeSlot,
      switchSlot: async (slotIndex) => {
        activeSlot = Math.max(0, Math.min(slots.length - 1, Number(slotIndex) || 0));
        await session?.onSwitchSlot?.(activeSlot);
        return activeSlot;
      },
    },
  };
}

export const WorkspaceComponent = null;

export async function dispose() {}

export const mockDevices = Object.freeze([
  {
    deviceKey: 'demo-keyboard:keyboard:demo-v1:1234:5678:demo-75',
    extensionId: manifest.id,
    vendorName: 'Demo',
    displayName: 'Demo 75 (Mock)',
    category: 'keyboard',
    protocolFamily: 'demo-v1',
    vendorId: DEMO_VID,
    productId: DEMO_PID,
    serialNumber: null,
    connected: true,
    isMock: true,
    connectionMode: 'wired',
    hasBattery: false,
    batteryPercent: null,
    maxPollingRate: 1000,
    layoutLabel: '75% 82 keys',
    capabilities: [...manifest.provides],
  },
]);

export default {
  manifest,
  match,
  probe,
  createCapabilityProviders,
  WorkspaceComponent,
  dispose,
  mockDevices,
};
```

> 说明：若扩展独立于宿主仓库编译，使用 `node source/tools/build-afext.mjs <extDir> --out-dir dist-ext` 会自动外置 React 与 `@astraflux/ui-kit` 共享运行时依赖，并生成符合 `af-ext://` 加载规范的单文件 `entry.mjs` 与 `.afext` 压缩包。

---

## 4. 常见排障速查

| 现象 | 原因 | 解决方法 |
| :--- | :--- | :--- |
| `verify-ext` 报 `anti-collision` 失败 | `match()` 未检查 `productId` 或私有 `usagePage`，误命中对照组设备 | 收紧 `hidFilters` 与 `match()` 中的 `vendorId` + `productId`/`usagePage` 校验 |
| `verify-ext` 报 `mock-truth` 失败 | `mockDevices` 为空、含真实 SN、或有线设备设置了非 `null` 电量（`_template` 默认留空防误抢占） | 复制模板后必须填入真实 `hidFilters` 与脱敏 `mockDevices`；有线设备显式设 `hasBattery: false, batteryPercent: null`，`serialNumber: null` |
| 独立扩展仓报找不到 `DeviceHubManager.js` | 照抄了主仓内相对路径 `../../shell/DeviceHubManager.js` | 在独立扩展仓内新建本文档第 1 节提供的自包含 `utils/deviceKey.js`；UI 导入改为 `@astraflux/ui-kit` |
| `.afext` 归档报 `missing required manifest.json` | 仅在 JS 中内联导出了 `manifest`，未放独立文件 | 在扩展根目录提供独立 `manifest.json` 文件后重新打包 |
| `build-afext.mjs` 找不到入口 | 扩展目录缺少 `manifest.json` 或 `index.js` / `entry.mjs` | 确认 `manifest.entry` 指向的文件存在且位于扩展根目录内 |
| 桌面端导入 `.afext` 显示未签名 | 本地打包未传入官方私钥 | 属正常预期；本地开发可按风险提示测试加载，合并 PR 后由组织 CI 使用官方私钥签发 |
| 非中文界面缺少翻译 | 扩展仅提供中文文案 | 在 `manifest.i18n` 声明 `supportedLocales: ["zh-CN"]`，宿主会自动提示用户 |

---

## 5. 无网页驱动的纯桌面外设接入（`host.nativeHid`，v1.3.2+）

对于没有官方网页驱动、配置报文挂在标准键鼠集合（如 `0x0001:0x0002`）`Feature Report` 上的外设（例如雷蛇 Viper V3 Pro 等，浏览器 WebHID 会被内核拦截），**无需修改 OpenFlux 本体，也严禁在插件中携带 `.node`/`.exe`**，直接声明受控 `nativeHid` 权限即可复用官方 Rust 守护进程 `openflux-daemon.exe` 的零权限用户态 `HidD_SetFeature` / `HidD_GetFeature` 通道：

```json
{
  "id": "razer-mouse",
  "type": "device",
  "supportMode": "standalone-driver",
  "name": "Razer Viper V3 Pro",
  "vendor": "razer",
  "category": "mouse",
  "version": "0.1.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.2",
  "entry": "./entry.mjs",
  "permissions": ["nativeHid", "storage", "notify"],
  "nativeHidFilters": [
    { "vendorId": 5426, "productId": 192, "usagePage": 1, "usage": 2 }
  ]
}
```

关键约束：
- `nativeHidFilters` 必须同时填写精确非零 `vendorId` 与 `productId`（严禁通配符或仅填 VID）；
- `host.nativeHid` 枚举出的设备会附加 `transport: "native-hid"` 与 `path` 字段，传入 `session.nativeHidDevice`；
- 对系统键鼠集合，守护进程仅允许 `dwDesiredAccess = 0` 的 `sendFeatureReport` / `getFeatureReport` / `exchangeFeatureReport`，`ReadFile`/`WriteFile` 会被硬拒绝，防键盘记录且零内核驱动/零 WinUSB 冲突；
- 运行前请确保原厂桌面驱动（如雷云）已完全退出，避免独占抢占控制报文；
- 校验同样执行 `node source/tools/verify-ext.mjs <ext-dir>`（6 项门禁已原生支持精确 `nativeHidFilters`）。
