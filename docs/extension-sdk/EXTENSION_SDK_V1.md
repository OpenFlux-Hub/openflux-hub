# OpenFlux Hub 扩展开发 SDK 完整规范 (v1.0 · 双插件互通、全品类接入与布局自由化底座)

> **Language Notice / 多语言说明**：本文档当前以**简体中文**为权威规范版本，所有 API 名称、字段键名、协议 ID 与 JSON 示例均为英文标准标识符。客户端本体支持 `zh-CN` / `en-US` / `ja-JP` 三语；若第三方扩展暂未提供英文或日文界面，须在 `manifest.i18n` 中显式声明，宿主会自动向非中文用户展示非阻塞备注提示（详见第 11 节）。欢迎社区提交英文/日文文档翻译 PR。
>
> 规范版本：`sdkApiVersion: 1`（`1.0.0`）  
> 适用对象：OpenFlux Hub 核心基座开发者、第三方设备扩展作者（键鼠/耳机/音箱/手柄/灯具）、社区功能插件作者、外部 AI 编程助手  
> 配套指南：[AI_DEVICE_ADAPTER_GUIDE.md](./AI_DEVICE_ADAPTER_GUIDE.md) · 主题规范：[THEME_SDK_SPEC.md](../theme-sdk/THEME_SDK_SPEC.md) · AI 索引：[llms.txt](../llms.txt)
> 向后兼容约定：SDK v1 内部运行时共享键 `globalThis.__ASTRAFLUX_HOST_SHARED__`、外部模块名 `@astraflux/ui-kit`、`af-ext://` 只读协议、`.afext` 扩展包后缀与原生监测组件 `astraflux-watcher.exe` 均保持向后兼容不变。

本规范定义 **OpenFlux Hub**「0 内置驱动纯空壳基座」下的完整扩展开发契约。整个生态由两类完全解耦、通过标准能力总线双向互通的插件构成：

1. **设备插件（`type: "device"`）**：按「**品牌 × 品类**」拆包（如 `sparklink-keyboard`、`mchose-keyboard`、`mchose-mouse`）。负责纯 WebHID 协议通信、产品专属 SVG/样式图卡片、基础硬件设置（调光、板载、触发行程、改键、DPI 等），并向总线声明本硬件开放的能力（`provides`）。
2. **功能插件（`type: "feature"`）**：跨品牌或定向扩展高级玩法（如「跟随软件自动切板载」「GIF 灯光导入」「音频同步/音乐律动」「神光同步」「屏幕动画编辑器」）。通过声明消费的能力（`requires`）与界面挂载槽（`contributes.slots`），自动赋能所有具备对应能力的设备，无需基座提前硬编码入口。

```mermaid
flowchart TB
    subgraph Host["OpenFlux Hub 0 内置驱动纯空壳基座"]
        HID["Electron 动态 WebHID 权限网关"]
        Proto["af-ext:// 只读协议加载器 + Ed25519/SHA-256 验签"]
        Bus["Capability Bus 能力总线 + 单租约互斥锁"]
        Slots["UI Slots 界面挂载槽"]
        UIKit["@astraflux/ui-kit 语义功能组件层（与主题皮肤解耦）"]
        Theme["Theme Engine（液态玻璃 2.0/3.0 · 实色 · 社区主题）"]
    end

    subgraph Dev["设备插件 type: device（按 品牌 × 品类 拆分）"]
        D1["sparklink-keyboard.afext<br/>provides: rgb.live-frame, profile.slot"]
        D2["mchose-keyboard.afext<br/>provides: rgb.live-frame, profile.slot"]
        D3["mchose-mouse.afext（含 MagDock）<br/>provides: rgb.live-frame, battery.status"]
        D4["via-keyboard / zmk-keyboard<br/>provides: profile.slot / battery.status 等按需暴露"]
    end

    subgraph Feat["功能插件 type: feature（独立上架插件市场）"]
        F1["auto-switch-profile<br/>requires: profile.slot"]
        F2["gif-lighting / audio-sync / ambient-sync<br/>requires: rgb.live-frame"]
        F3["screen-studio<br/>requires: screen.frame"]
    end

    HID --> D1 & D2 & D3 & D4
    Proto --> Dev & Feat
    Dev -->|"暴露硬件能力 (provides)"| Bus
    Feat -->|"申请能力租约 (requires)"| Bus
    Feat -->|"注入 Tab / SubTab / Topbar / 全局页"| Slots
    Dev & Feat --> UIKit
    Theme -->|"统一皮肤渲染"| UIKit
```

---

## 1. 设计边界与六条安全铁律（SDK v1 Scope）

### 1.1 能力边界
- **纯 JS 插件沙盒 + 受控传输层**：`sdkApiVersion: 1` 支持标准浏览器 WebHID / WebSerial / WebBluetooth，并在 `v1.3.2` 起额外提供经官方 `openflux-daemon.exe` 托管的受控 **`host.nativeHid` 通道**（专为仅支持桌面端 Feature Report 的外设设计，如雷蛇 Viper V3 Pro 等）。**严禁**插件自行携带 Windows 原生 `.node` 二进制模块、DLL 或可执行文件，也严禁使用 WinUSB 替换驱动。
- **按「品牌 × 品类」拆包**：同一品牌的键盘、鼠标拆分为独立扩展包；伴随附属配件（如迈从 `MagDock` 磁吸灯效底座）归属其宿主主设备所在品类扩展包，不占首页独立主卡片。
- **0 内置驱动纯空壳终态**：包括星闪（`sparklink-keyboard`）在内的所有品牌均遵循完全对等的 SDK v1 契约，不设任何特权私有 API。

### 1.2 所有扩展必须遵守的硬件与安全铁律
1. **纯净硬件真实性**：无电池纯有线设备严禁渲染虚假电量百分比或无线状态。
2. **杜绝假开关**：严禁放置未实际下发硬件协议的开关或虚构参数。
3. **禁止固件刷写与工厂校准写入**：社区扩展与 AI 生成包一律禁止包含 DFU / Bootloader 刷写、擦除出厂霍尔校准 Flash 等高危指令。
4. **严禁跨设备盲发探测包**：静态 `match()` 中绝对禁止调用 `open()`、`sendReport()` 或 `sendFeatureReport()`；探测握手仅能对基座分流后的专属句柄执行。
5. **弹窗防御规约**：严禁调用原生 `alert()` / `confirm()` / `prompt()`，统一使用 `host.toast`、`host.notify` 或 `@astraflux/ui-kit` 的 `Modal`。
6. **主题与皮肤解耦纪律**：扩展组件不得写死 `#FFFFFF` / `#000000` 等硬编码页面底色与毛玻璃参数，必须通过 `@astraflux/ui-kit` 语义组件及主题 CSS 变量（`--text-primary`、`--accent-color`、`--border-hairline` 等）渲染。

### 1.3 开发者三种自由接入模式（按需组合、零强制耦合）

OpenFlux Hub 不强制所有设备扩展采用“大而全”的单一模板，开发者可根据精力、协议掌握程度与目标场景在三种模式中自由选择，且后期可平滑演进：

| 模式 | `supportMode` 标识 | 适用场景与开发者画像 | `WorkspaceComponent` | `manifest.provides` | 宿主与功能插件行为 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **模式 A：纯能力桥接包** | `"capability-only"` | 不想写完整驱动页面，只想快速接入「跟随软件自动切板载」「神光同步」或「真实电量显示」等 1~N 项跨品牌能力 | `null`（免写 UI） | 必填 1 项或多项（如 `["cap:profile.slot@1"]` 或 `["cap:rgb.live-frame@1"]`） | 点击设备卡进入宿主提供的通用「轻量能力概览页」，展示已接入能力状态并直达对应功能插件（待宿主端补齐兜底视图） |
| **模式 B：纯独立驱动包** | `"standalone-driver"` | 专注打磨本品牌的触发、高级键、校准、改键与板载灯光等完整功能，不想额外适配任何跨品牌功能插件 | 完整自定义 React 工作区 | 可省略或为空数组 `[]` | 正常挂载独立设备页；跨品牌功能插件（神光同步、自动切板载等）自动静默跳过该设备，零报错、零强制耦合 |
| **模式 C：全栈驱动包** | `"full-driver"` | 既有完整独立工作区，又按需增量开放部分或全部跨品牌能力（如星闪、迈从键鼠） | 完整自定义 React 工作区 | 按实际支持逐项声明 | 同时支持深度设备页与对应功能插件联动，可从模式 A 或模式 B 平滑升级，无需推翻重构 |

> 运行时兼容性说明：现有 `ModuleRegistry.js` 与 `verify-ext.mjs` 已原生放行模式 B（`provides: []` 或省略）；模式 A 只需宿主端为 `WorkspaceComponent === null` 的设备扩展补齐内置「轻量能力概览页」兜底视图即可完整闭环。

---

## 2. `.afext` 扩展包封装与 `manifest.json` 规范

### 2.1 包格式与本地目录
- **分发归档**：标准 ZIP 文件，后缀名为 `.afext`（向后兼容不变，建议单包体积 <= `2 MB`，其中逻辑代码通常 `50 KB ~ 500 KB`）。
- **解压运行目录**：`%APPDATA%/astraflux-hub/extensions/<extId>/`（OpenFlux Hub 沿用 `astraflux-hub` 数据目录名以保障老用户配置与已装扩展零丢失）
- **目录结构**：
  ```text
  <extId>/
  ├── manifest.json          # 必填：扩展清单
  ├── entry.mjs              # 必填：ESM 标准入口（react 与 @astraflux/ui-kit 设为 external）
  ├── assets/                # 可选：产品 SVG、透明渲染图、图标、配色变体
  └── devices/               # 可选：该品牌品类下的机型/配列/轴体离线 JSON 档案
  ```

### 2.2 命名规范
- **设备插件 ID**：强制满足 `^[a-z0-9]+-(keyboard|mouse|pad|headset|speaker|controller|lighting|other)$`
  - 示例：`sparklink-keyboard`、`mchose-keyboard`、`mchose-mouse`、`atk-keyboard`、`via-keyboard`、`zmk-keyboard`、`acme-headset`、`acme-speaker`、`acme-controller`、`acme-lighting`
- **功能插件 ID**：强制满足 `^[a-z0-9][a-z0-9-]{2,48}$`（推荐带功能域前缀）
  - 示例：`feat-auto-switch`、`feat-gif-lighting`、`feat-audio-sync`、`feat-ambient-sync`、`feat-screen-studio`

### 2.3 `manifest.json` 完整字段表

| 字段 | 类型 | 适用类型 | 必填 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | 全部 | 是 | 全球唯一扩展 ID，遵循 2.2 命名规范 |
| `type` | `"device" \| "feature"` | 全部 | 是 | 扩展类型：设备驱动插件 或 功能扩展插件 |
| `name` | `string` | 全部 | 是 | 展示名称（1–48 字符） |
| `version` | `string` | 全部 | 是 | SemVer 版本号（如 `"1.0.0"`） |
| `sdkApiVersion` | `number` | 全部 | 是 | 当前固定为 `1`；主程序启动时校验兼容性 |
| `minHubVersion` | `string` | 全部 | 是 | 最低兼容主程序版本（如 `"1.3.0"`） |
| `entry` | `string` | 全部 | 是 | 相对入口文件路径，固定推荐 `"./entry.mjs"` |
| `vendor` | `string` | `device` | 是 | 品牌标识（如 `"sparklink"`、`"mchose"`、`"atk"`） |
| `category` | `"keyboard" \| "mouse" \| "pad" \| "headset" \| "speaker" \| "controller" \| "lighting" \| "other"` | `device` | 是 | 主设备品类（决定首页品类筛选归属，现已原生支持耳机、音箱、手柄、灯具等非键盘外设） |
| `i18n` | `{ locales: string[], fallback?: string }` | 全部 | 否 | 声明扩展实际已适配的界面语言（如 `{ "locales": ["zh-CN", "en-US", "ja-JP"] }`）；若未声明或缺少当前系统语言，`verify-ext.mjs` 会给出非阻塞提醒，且宿主会在非中文界面自动显示「此扩展仅提供简体中文界面」备注徽标 |
| `hidFilters` | `HidFilter[]` | `device` | 条件 | 主设备 WebHID 静态过滤表（纯 `nativeHid` 或纯 `webserial` 设备可省略；仍严禁 `0x0001:0x0002` / `0x0001:0x0006`） |
| `nativeHidFilters` | `NativeHidFilter[]` | `device` | 条件 | 仅限声明 `permissions: ["nativeHid"]` 时使用，必须同时指定精确非零 `vendorId` 与 `productId`（可选 `usagePage` / `usage` / `interfaceNumber`） |
| `companionFilters` | `CompanionHidFilter[]` | `device` | 否 | 附属配件过滤表（如 `{ vendorId, productId, usagePage, role: "dock" }`） |
| `provides` | `string[]` | `device` | 否 | 声明向能力总线提供的能力 ID 列表（如 `["cap:rgb.live-frame@1"]`）；允许省略或为空数组 `[]`（模式 B 纯独立驱动完全合法，不强制对接任何跨品牌插件） |
| `supportMode` | `"capability-only" \| "standalone-driver" \| "full-driver"` | `device` | 否 | 可选展示标签：用于商店标注支持等级，并引导宿主为 `capability-only` 扩展渲染通用轻量能力概览页；省略时按是否存在 `WorkspaceComponent` 与 `provides` 自动推导 |
| `requires` | `string[]` | `feature` | 否 | 声明依赖的标准或自定义能力 ID 列表（满足任一或全部由 `matchMode` 控制） |
| `targetExtensions` | `string[]` | `feature` | 否 | 可选：仅绑定到特定设备扩展 ID（定向专属插件） |
| `contributes` | `ContributesSpec` | `feature` | 否 | 声明要注入的界面挂载槽（见第 6 节） |
| `permissions` | `Permission[]` | 全部 | 是 | 最小权限声明：`webhid`、`webserial`、`webbluetooth`、`nativeHid`、`storage`、`blobStorage`、`notify`、`windowWatcher`、`audioSpectrum` |
| `author` | `string` | 全部 | 是 | 作者或维护团队名称 |
| `license` | `string` | 全部 | 是 | SPDX 开源协议标识（推荐 `"MIT"`） |

#### 设备插件 `manifest.json` 示例（`mchose-mouse`）
```json
{
  "id": "mchose-mouse",
  "type": "device",
  "name": "MCHOSE 迈从鼠标驱动",
  "vendor": "mchose",
  "category": "mouse",
  "version": "1.0.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.0",
  "entry": "./entry.mjs",
  "hidFilters": [
    { "vendorId": 14391, "productId": 4116, "usagePage": 65281 },
    { "vendorId": 14391, "productId": 16422, "usagePage": 65281 }
  ],
  "companionFilters": [
    { "vendorId": 14391, "productId": 4114, "usagePage": 65280, "role": "dock" }
  ],
  "provides": [
    "cap:rgb.live-frame@1",
    "cap:profile.slot@1",
    "cap:battery.status@1"
  ],
  "permissions": ["webhid", "storage", "notify"],
  "author": "OpenFlux-Hub Community",
  "license": "MIT"
}
```

#### 功能插件 `manifest.json` 示例（`feat-gif-lighting`）
```json
{
  "id": "feat-gif-lighting",
  "type": "feature",
  "name": "GIF 实时灯效引擎",
  "version": "1.0.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.0",
  "entry": "./entry.mjs",
  "requires": ["cap:rgb.live-frame@1"],
  "contributes": {
    "slots": [
      {
        "slot": "device.lighting.subtab",
        "id": "gif-lighting",
        "label": "GIF 灯效",
        "icon": "Film",
        "order": 50
      }
    ]
  },
  "permissions": ["storage", "blobStorage", "notify"],
  "author": "OpenFlux-Hub Community",
  "license": "MIT"
}
```

---

## 3. 设备唯一标识、静态分流与 Electron 动态权限网关

### 3.1 无 SN 碰撞稳定设备标识（`DeviceIdentity`）
大量市售外设（如迈从 GT 75 与 A5 V3 Ultra+）的 USB `SerialNumber` 为硬编码占位串 `"0123456789"`。基座禁止将 USB SN 作为全局唯一主键：
- **占位 SN 黑名单**：`""`、`"0123456789"`、`"00000000"`、`"12345678"`、`"123123123"`、`"9999"`、`"unknown"`。
- **标准 `deviceKey` 格式**：
  ```text
  <extId>:<category>:<protocolFamily>:<vidHex>:<pidHex>:<normalizedProductName>
  ```
  - 示例：`mchose-keyboard:keyboard:glw:3837:302d:GT 75`
  - 示例：`mchose-mouse:mouse:new-v3:3837:1014:MCHOSE A5 V3 Ultra+`
- **多同款并插区分**：若同一 `deviceKey` 存在多台物理句柄，基座自动附加会话句柄序号或 `deviceId` 后缀；双模有线 + 2.4G 同时在线时由设备插件在 `dedupeDevices()` 中优先保留有线通道。

### 3.2 `DeviceHubManager` 静态分流与排他锁
1. **纯静态匹配（`match`）**：基座枚举已授权 `HIDDevice` 列表后，依次调用各已启用设备插件的同步函数 `match(rawHidDevice)`。
   - 必须精确匹配 `vendorId` +（明确 `productId` 白名单 **或** 精确 `usagePage + usage + reportId` 特征），**严禁仅凭 `vendorId` 模糊吞并同品牌不同品类设备**。
   - **支持合法非 `0xFFxx` 通道**：如迈从 GLW 磁轴键盘使用 `usagePage: 0x0001, usage: 0x0000`（Chromium WebHID 放行该组合），基座不再硬编码过滤 `usagePage >= 0xFF00`。
2. **排他归属**：同一物理 `HIDDevice` 仅路由给置信度最高且唯一匹配的设备插件，杜绝多扩展并发发包冲突。
3. **伴随配件绑定**：`match()` 返回 `role: "companion"` 的设备（如 MagDock 底座）不生成首页主卡片，由 `DeviceHubManager` 随主设备上下文传入对应主设备的 `WorkspaceComponent`。

### 3.3 Electron 主进程动态白名单 IPC（`main.js`）
主进程取消原有的硬编码“仅放行键盘、拒绝鼠标”，改为由渲染进程同步动态白名单：
- **IPC 通道**：`ext:sync-hid-filters`
- **聚合来源**：
  1. 所有**已启用本地扩展**声明的 `hidFilters` + `companionFilters`；
  2. 云端 `registry.json` 的**只读型号识别表（`vidPidHints`）**（仅用于识别“用户插上了尚未安装扩展包的已知设备”并触发安装推荐弹窗，不会向其发送任何写入报文）。
- **永久安全黑名单**：无论扩展如何声明，主进程永久禁止扩展申请标准系统键盘/鼠标输入采集集合（`0x0001:0x0002` 与 `0x0001:0x0006`），杜绝输入监听风险。

---

## 4. 插件代码入口契约（`entry.mjs`）

### 4.1 设备插件导出对象（`DeviceExtensionModule`）
```js
export default {
  manifest,

  /**
   * 1. 纯同步静态匹配（严禁 async、严禁调用 open/sendReport）
   * @param {HIDDevice} rawHidDevice
   * @returns {{ matched: boolean, role?: 'primary' | 'companion', confidence?: number, protocolFamily?: string }}
   */
  match(rawHidDevice) {
    return { matched: false };
  },

  /**
   * 2. 只读轻量握手，返回首页设备卡片摘要（必须内置超时熔断 <= 1200ms）
   * @param {HIDDevice} rawHidDevice
   * @param {HostServices} host
   * @returns {Promise<DeviceSummary | null>}
   */
  async probe(rawHidDevice, host) {
    return {
      deviceKey: 'mchose-keyboard:keyboard:glw:3837:302d:GT 75',
      extensionId: manifest.id,
      vendorName: 'MCHOSE',
      displayName: 'MCHOSE GT 75',
      category: 'keyboard',
      connected: true,
      connectionMode: 'wired',           // 'wired' | '2.4g' | 'bluetooth'
      hasBattery: false,                 // 纯有线必须为 false
      batteryPercent: null,
      maxPollingRate: 8000,
      layoutLabel: '75% 82键',
      // 产品卡片专属视觉（可选：优先渲染自定义 SVG 或图片，否则使用通用品类图标）
      cardVisual: {
        type: 'svg-url',                 // 'svg-url' | 'image-url' | 'mini-keyboard' | 'component'
        src: 'af-ext://mchose-keyboard/assets/gt75-card.svg',
        variants: [                      // 可选：多配色外观切换
          { id: 'glacier-blue', label: '晴山蓝', swatch: '#5B8FF9', src: '...' }
        ]
      },
      capabilities: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    };
  },

  /**
   * 3. 能力总线提供者工厂：为当前设备实例暴露标准/自定义 Capability 实现
   * @param {DeviceSession} session
   * @param {HostServices} host
   * @returns {Record<string, object>}
   */
  createCapabilityProviders(session, host) {
    return {
      'cap:rgb.live-frame@1': {
        getMatrixMeta: () => ({ rows: 6, cols: 16, keyCount: 82, coords: [...] }),
        writeLiveRgbFrame: async (rgbUint8Array) => { /* 分片下发 */ },
        restoreHardwareLighting: async () => { /* 释放租约时恢复板载灯效 */ },
      },
      'cap:profile.slot@1': {
        getSlots: async () => ([{ index: 0, name: '配置 1' }, { index: 1, name: '配置 2' }]),
        getActiveSlot: async () => 0,
        switchSlot: async (slotIndex) => { /* 下发切槽指令 */ },
      },
    };
  },

  /**
   * 4. 独立工作区页面（必须以 @astraflux/ui-kit 的 DriverWorkspaceShell 为根容器）
   * props: { session, companions, host, uiKit, slots }
   */
  WorkspaceComponent,

  /**
   * 5. 断开/卸载清理钩子
   */
  async dispose(session) {},

  /**
   * 6. 必填：不含真实 SN 的脱敏模拟设备列表（供维护者无真机验收 UI 与能力互通）
   */
  mockDevices: [],
};
```

### 4.2 功能插件导出对象（`FeatureExtensionModule`）
```js
export default {
  manifest,

  /**
   * 可选：动态判断当前设备是否兼容本功能插件（在静态 requires 命中后调用）
   * @param {DeviceSummary} deviceSummary
   * @param {CapabilityClient} capClient
   * @returns {boolean}
   */
  isCompatibleWith(deviceSummary, capClient) {
    return capClient.has('cap:rgb.live-frame@1');
  },

  /**
   * 可选：后台激活生命周期（例如自动切板载监听前台窗口变化）
   * @param {HostServices} host
   * @returns {() => void} dispose 函数
   */
  activate(host) {
    return () => {};
  },

  /**
   * 渲染对应 contributes.slots 声明的界面组件
   * key 为 manifest.contributes.slots[i].id
   */
  slotComponents: {
    'gif-lighting': GifLightingPanel,
  },
};
```

---

## 5. 双向能力总线（Capability Bus）与互斥租约（Capability Lease）

### 5.1 首批官方标准能力协议（v1）

| 能力 ID | 互斥级别 | 核心方法签名 | 典型消费功能插件 |
| :--- | :--- | :--- | :--- |
| `cap:rgb.live-frame@1` | **独占租约** | `getMatrixMeta()`, `writeLiveRgbFrame(Uint8Array)`, `restoreHardwareLighting()` | GIF 灯光、音频同步、神光同步、游戏血量联动 |
| `cap:profile.slot@1` | 共享可写 | `getSlots()`, `getActiveSlot()`, `switchSlot(index)` | 跟随软件自动切板载、快捷切换胶囊 |
| `cap:screen.frame@1` | **独占租约** | `getScreenSpec()`, `writeScreenFrames(frames, opts)`, `syncClock(date)` | 屏幕动画编辑器、系统状态监控小屏 |
| `cap:battery.status@1` | 只读共享 | `getBattery()`, `onBatteryChange(cb)` | 低电量桌面通知、托盘电量显示 |
| `cap:key.telemetry@1` | 只读共享 | `subscribeKeyTravel(cb)`（仅在用户主动测试页启用） | 实时行程波形图、轴体压感可视化 |

### 5.2 社区自定义能力命名规范
任何开发者可自定义扩展能力，无需修改基座代码：
- 格式：`cap:<namespace>.<capabilityName>@<majorVersion>`（如 `cap:lingbao.knob-dial@1`、`cap:community.pomodoro-led@1`）。
- 只要设备插件在 `provides` 中提供、功能插件在 `requires` 中消费，基座总线即自动完成撮合。

### 5.3 单租约互斥仲裁机制（防止多插件抢包闪烁）
对于标注「**独占租约**」的实时流能力（`cap:rgb.live-frame@1`、`cap:screen.frame@1`）：
1. 功能插件写入前必须先调用 `const lease = await capClient.acquireLease(deviceKey, 'cap:rgb.live-frame@1', { owner: manifest.id, onRevoke })`。
2. 同一台设备的同一独占能力，任意时刻仅允许 1 个持有者。
3. 当用户启动新插件（例如从「GIF 灯光」切换到「音频同步」）时，基座自动：
   - 触发旧持有者的 `onRevoke()`，停止旧定时帧发送；
   - 将租约移交新持有者；
   - 所有插件均释放租约后，自动调用设备插件的 `restoreHardwareLighting()` 恢复键盘板载原生灯效。

---

## 6. 界面挂载槽（UI Contribution Slots）与产品卡片视觉

功能插件无需修改设备插件源码，只需在 `manifest.contributes.slots` 声明挂载点，基座在渲染时自动完成筛选与注入：

| 槽位名称 (`slot`) | 挂载位置 | 触发显示条件 | 典型用途 |
| :--- | :--- | :--- | :--- |
| `device.tab` | 设备驱动页主导航（侧边栏或底部胶囊） | 当前设备满足 `requires` 或命中 `targetExtensions` | 屏幕动画编辑器、旋钮配置、高级联动页 |
| `device.lighting.subtab` | 设备「灯光配置」页内二级子标签 | 当前设备具备灯光页且满足 `requires` | GIF 灯效、音频同步、逐键高级涂色 |
| `device.topbar.badge` | 设备页顶栏右侧快捷胶囊区 | 当前设备满足 `requires` | 跟随软件切板载开关、实时流输出状态 |
| `device.stage.overlay` | 设备舞台右上/右侧悬浮状态卡 | 当前激活 Tab 或功能运行中 | 帧进度条 +「下发到屏幕 / 开始实时输出」 |
| `global.tool` | 主页 / 顶栏全局跨设备工具入口 | 安装即显示（可同时读写多台设备能力） | 全桌面神光同步、跨设备宏库、统一自动切槽规则管理 |

---

## 7. `@astraflux/ui-kit` 语义功能组件层（与主题皮肤彻底解耦）

为确保「**主程序主题不断迭代（液态玻璃 2.0 → 3.0 → 纯净实色 → 未来 4.0 或社区主题），而所有第三方扩展零修改自动适配且功能 100% 正常对应**」，`@astraflux/ui-kit` 严格按**语义功能层**设计，分 3 档向所有扩展共享暴露（构建时设为 `external`）：

### 第 1 档：统一外壳（强制使用，1 个）
- **`<DriverWorkspaceShell>`**：
  - 接收 `tabs`、`activeTabId`、`onTabChange`、`deviceSummary`、以及 **4 个可插拔渲染插槽**：
    - `stage`：主舞台（常规放通用键盘矩阵/鼠标图，切到屏幕动画时可自由切换为屏幕+旋钮特写放大视角）
    - `stageOverlay`：舞台悬浮状态与快捷动作卡（自动承接 `device.stage.overlay` 槽位）
    - `subTabs`：二级功能胶囊条（自动合并 `device.lighting.subtab` 等功能插件注入项）
    - `panel`：下方多列配置舱
  - 自动处理导航形态（左侧栏 / 液态玻璃 3.0 悬浮栏 / 未来底部胶囊）、背景动态壁纸透传、主题变量注入与独立 `ErrorBoundary` 崩溃保护。

### 第 2 档：语义基础原语（直接基于现有 `source/src/components/ui/` 规范导出）
- 布局与容器：`SettingGroup`、`SettingRow`、`Card`、`Panel`、`Modal`
- 表单与交互：`Button`、`ToggleSetting`（封装 `Switch`）、`SliderSetting`（外层组合封装 `Slider`，严禁破坏底层物理手感）、`Select`、`Input`、`SegmentedPill`、`OptionChipGroup`、`Tabs`、`Badge`、`FloatingTooltip`

### 第 3 档：高频外设功能积木（纯受控组件，零 HID 耦合）
- **`<KeyboardMatrixWidget>`**：通用键位矩阵渲染、单选/框选、行程标签、逐键 RGB 预览，内置右上角硬件模块扩展位（可嵌 OLED 小屏或旋钮组件）。
- **`<TravelSliderWidget>`**：高精度（0.01mm / 0.005mm / 0.001mm）行程与死区刻度滑块。
- **`<ColorPicker2DWidget>`**：2D HSV 色盘 + 色相滑块 + RGB/HEX + 预设色块。
- **`<PollingRateControl>`**：多档回报率选择器（支持 USB 3.0 锁定态提示）。
- **`<BatteryPill>`**：无线设备电量与充电态胶囊（纯有线设备自动不渲染）。

### 开发者配套
- 开发模式（`npm run dev`）内置轻量 **UI-Kit Playground 预览页**，可一键切换浅/深色与液态玻璃 2.0/3.0 查看全部组件真实效果；
- 配套提供 `docs/extension-sdk/UI_KIT_CATALOG.md` 速查表，方便外部开发者及 AI 精准调用 Props。

---

## 8. 基座注入服务（`HostServices`）

基座向每个扩展注入受控且权限隔离的 `host` 对象（未在 `manifest.permissions` 中声明的服务返回受限错误）：

| 服务命名空间 | 所需权限 | 提供的核心能力 |
| :--- | :--- | :--- |
| `host.storage` | `storage` | 自动命名空间隔离的异步 KV 配置存储（前缀 `ext:<extId>:*`），卸载自动清理 |
| `host.blobStorage` | `blobStorage` | 隔离的 IndexedDB 二进制素材库（用于存放 GIF 多帧、屏幕动画图层、自定义产品图等 >5MB 素材） |
| `host.toast` / `host.notify` | `notify` | 复用主程序无焦液态玻璃桌面通知与全屏防挤出 OSD |
| `host.theme` | 默认开放 | 只读当前明暗模式、材质风格、强调色与动态壁纸状态（带订阅监听） |
| `host.i18n` | 默认开放 | 读取当前语言（`zh-CN` / `en-US` / `ja-JP`），支持扩展注册本地多语言词条 |
| `host.capabilities` | 默认开放 | 能力总线客户端：查询设备能力、跨设备检索、申请/释放独占能力租约 |
| `host.windowWatcher` | `windowWatcher` | 只读订阅 Rust `astraflux-watcher.exe` 上报的前台进程名与已安装应用列表（供自动切板载插件使用） |
| `host.audioSpectrum` | `audioSpectrum` | 订阅宿主经由 Rust `openflux-daemon.exe`（WASAPI 按软件内录）或 WebAudio 提供的 FFT 频谱能量数组（仅 32/64 段能量值，绝不暴露原始音频流） |
| `host.nativeHid` | `nativeHid` | 经官方 Rust `openflux-daemon.exe` 受控代理纯用户态 HID 通信（零内核驱动、零 WinUSB），适用于无官方网页驱动、依赖 Feature Report 的外设（如雷蛇 Viper V3 Pro）。必须同时声明精确 `vendorId + productId` 的 `nativeHidFilters`；对系统键鼠集合（`0x0001:0x0002`/`0x0004`/`0x0005`/`0x0006`）**强制仅开放零权限（`dwDesiredAccess = 0`）Feature Report 收发，物理级禁止 `ReadFile`/`WriteFile` 原始输入流**。提供：`isAvailable()`、`enumerate(filters?)`、`sendFeatureReport(path, reportId, data)`、`getFeatureReport(path, reportId, length?)`、`exchangeFeatureReport(path, reportId, data, delayMs?)`、`sendOutputReport(path, reportId, data, timeoutMs?)`、`readInputReport(path, timeoutMs?)`（串行队列，`<= 1200ms` 超时熔断）。 |
| `host.navigation` | 默认开放 | 返回首页、跳转到扩展管理/扩展仓库、打开指定设备驱动页 |

---

## 9. 插件市场、空壳首开体验与安全验签

### 9.1 交互结构（对标 Kazumi 体验并融入液态玻璃）
- **设置中心 → 扩展管理（我的扩展）**：按「设备插件 / 功能插件」或「全部 / 已安装 / 可更新」筛选，支持一键更新全部、启用/禁用、查看所提供/消费的能力列表、安全卸载与 `+ 导入本地开发包`。
- **设置中心 → 扩展仓库（发现更多）**：拉取云端 `registry.json`，按品类与品牌搜索，支持一键 `+ 安装`、热加载免重启生效。右上角提供「自定义仓库源」管理入口。
- **0 内置纯空壳双重引导**：
  1. 首页无已装扩展时，展示清晰空态卡片与「前往扩展仓库」直达按钮；
  2. 用户插上任何命中云端 `registry.json` 的 `vidPidHints` 的外设时，自动弹出提示卡「检测到 `<品牌 型号>`，是否一键安装官方扩展包（约 200 KB）？」，点击后自动下载验签并热加载进入首页。

### 9.2 安全验签与故障隔离
- **官方源强制双校验**：下载 `.afext` 后，Electron 主进程必须验证 `SHA-256` 哈希与基座内置的 **Ed25519 官方公钥签名**，任意一项不通过直接拒装。
- **自定义源与本地开发包**：明确标记「未签名第三方/开发源」，首次启用需二次确认，且默认禁止申请高敏感权限；运行期依然受 `af-ext://` 只读协议与 WebHID 白名单限制。
- **故障绝对隔离**：每个设备工作区与每个功能插件挂载槽均套独立 `ErrorBoundary`，任一扩展抛出运行时异常仅影响自身卡片，提供「重试 / 禁用该扩展 / 回退版本」，绝不导致主程序白屏。

### 9.3 云端 `registry.json` 索引条目示例
```json
{
  "registryVersion": 1,
  "updatedAt": "2026-12-22T00:00:00Z",
  "extensions": [
    {
      "id": "mchose-keyboard",
      "type": "device",
      "name": "MCHOSE 迈从键盘驱动",
      "vendor": "mchose",
      "category": "keyboard",
      "version": "1.0.0",
      "sdkApiVersion": 1,
      "minHubVersion": "1.3.0",
      "sizeBytes": 184320,
      "sha256": "<64-hex>",
      "signature": "<base64-ed25519>",
      "downloadUrl": "https://github.com/OpenFlux-Hub/ext-mchose-keyboard/releases/download/v1.0.0/mchose-keyboard-1.0.0.afext",
      "mirrorUrl": "https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases/latest/download/mchose-keyboard-1.0.1.afext",
      "vidPidHints": [{ "vendorId": 14391, "productId": 12333, "label": "MCHOSE GT 75" }],
      "provides": ["cap:rgb.live-frame@1", "cap:profile.slot@1"],
      "updatedAt": "2026-12-22"
    }
  ]
}
```

---

## 10. 面向社区开发者与非开发者 AI 协作的准入门禁

所有提交至官方仓库的设备/功能扩展包必须通过 `verify-ext.mjs` 自动体检脚本：
1. **静态红线检查**：扫描 `entry.mjs` 及源码，拦截 `eval` / `new Function` / 非白名单外网请求 / `require('fs' | 'child_process')` / 原生 `.node` 引用 / 疑似固件刷写命令。
2. **契约结构检查**：校验 `manifest.json` 必填字段、ID 命名规范、`sdkApiVersion === 1`、必填脱敏 `mockDevices`（确保不含真实序列号 SN）。
3. **跨品牌跨品类防串包矩阵测试**：使用基座内置的真实设备描述符测试库（星闪键盘、迈从 GT 75、迈从 A5 V3 Ultra+、MagDock、K20 GT、罗技/VGN 鼠标、普通 USB 耳机）批量测试 `match()`，严禁误命中任何非归属设备。
4. **PR 真机自证清单**：新设备插件 PR 须附带脱敏模拟预览验收结果与 15 秒实机操作录屏（插拔识别、基础设置生效、关闭软件后硬件输入正常）。

---

## 11. 多语言（i18n）适配规范与未适配备注机制

OpenFlux Hub 客户端本体支持 `zh-CN` / `en-US` / `ja-JP` 三套界面语言。为了兼顾国内快速开发与海外用户清晰预期，第三方扩展按如下机制处理多语言：

1. **推荐做法：在 `manifest.json` 声明 `i18n.locales`**：
   ```json
   {
     "i18n": {
       "locales": ["zh-CN", "en-US", "ja-JP"],
       "fallback": "zh-CN"
     }
   }
   ```
2. **运行时读取语言**：扩展可通过 `host.i18n`、`globalThis.__OPENFLUX_LANGUAGE__` 或监听 `document.documentElement.lang` 实时切换自身文案。
3. **未适配多语言时的优雅提醒（零报错、不拦审）**：
   - `verify-ext.mjs` 会检查 `manifest.i18n.locales`：若未声明或缺少 `en-US` / `ja-JP`，仅输出 **非阻塞 Warning 备注**，不会导致 6 项安全门禁失败；
   - 当用户把客户端切换为英文或日文，而该扩展的 `i18nLocales` 不包含当前语言时，`<DriverWorkspaceShell>` 顶部会自动展示轻量备注徽标：**`此扩展仅提供简体中文界面`**（在英文/日文环境下自动显示 `Chinese UI only` / `中国語 UI のみ`）；
   - 同时宿主内置的增量词典引擎会尽量兜底翻译通用术语（如连接状态、亮度、速度、开关等），但不替代扩展自身完整翻译。

---

## 12. 完整对接实战指南（键盘矩阵/灯光/GIF + 耳机/音箱自定义设备）

OpenFlux Hub 定位为**开放的纯空壳外设底座**。开发者只需接入「设备识别 + 协议读写 + 能力回传」即可自动复用神光同步、GIF 灯效、音频律动、游戏联动、自动切板载、主题皮肤与权限沙盒。

### 12.1 键盘类设备：回传矩阵坐标、多灯珠空格与实时 RGB / GIF 帧

要让一把新键盘自动接入 **神光同步**、**GIF 逐键灯效**、**音乐律动** 与 **游戏安全联动**，只需在 `createCapabilityProviders(session, host)` 中实现 `cap:rgb.live-frame@1`：

```js
createCapabilityProviders(session, host) {
  return {
    'cap:rgb.live-frame@1': {
      // 1) 回传真实键盘物理矩阵与归一化坐标（支持多灯珠大键，如 5 灯珠空格）
      getMatrixMeta: () => ({
        rows: 6,
        cols: 16,
        keyCount: 82,
        ledCount: 86, // 若空格占 5 颗灯珠，总灯珠数 = 82 - 1 + 5
        coords: [
          { id: 'ESC', row: 0, col: 0, x: 0.0, y: 0.0, w: 1, h: 1, ledIndices: [0] },
          // 示例：5 颗独立灯珠的空格键（横向排布，神光同步与 GIF 会逐颗采样渲染）
          {
            id: 'SPACE',
            row: 5,
            col: 3,
            x: 0.25,
            y: 0.85,
            w: 6.25,
            h: 1,
            ledIndices: [71, 72, 73, 74, 75],
          },
        ],
      }),

      // 2) 接收宿主推流的连续 RGB 帧（长度 = ledCount * 3，按 R,G,B 排列）
      writeLiveRgbFrame: async (rgbUint8Array) => {
        // 将 rgbUint8Array 按你设备的 HID 协议分片下发至硬件灯效缓冲区
        await session.protocol.sendDirectRgbFrame(rgbUint8Array);
      },

      // 3) 当用户关闭神光同步 / GIF 或退出租约时，恢复键盘原生板载灯效
      restoreHardwareLighting: async () => {
        await session.protocol.restoreOnboardLighting();
      },
    },

    // 4) 可选：接入「跟随软件自动切板载」
    'cap:profile.slot@1': {
      getSlots: async () => [
        { index: 0, name: '默认板载' },
        { index: 1, name: 'FPS 配置' },
        { index: 2, name: '办公配置' },
      ],
      getActiveSlot: async () => session.activeSlot,
      switchSlot: async (slotIndex) => {
        await session.protocol.setProfileSlot(slotIndex);
      },
    },
  };
}
```

### 12.2 非键盘外设（耳机 / 音箱 / 手柄 / 灯具）：底座托管 + 自定义前端页

当你接入**耳机（`headset`）**、**音箱（`speaker`）**、**手柄（`controller`）** 或 **桌面灯具（`lighting`）** 等非键盘外设时：
- **宿主提供底座能力**：WebHID 动态白名单、`.afext` 沙盒验签、`host.storage` 隔离存储、`host.toast` 通知、任务栏真实电量（若实现 `cap:battery.status@1`）、统一标题栏与主题布局切换；
- **开发者自带专属页面**：在 `WorkspaceComponent` 中自行编写 EQ 均衡器、7.1 环绕声、麦克风降噪/侧音、低音增强或音箱氛围灯等任意业务界面，只需外层包裹 `<DriverWorkspaceShell>` 并复用 `@astraflux/ui-kit` 语义组件（`SettingGroup` / `ToggleSetting` / `SliderSetting` / `Select`），即可无痛融入浅/深双色与未来所有布局主题。

```json
{
  "id": "acme-headset",
  "type": "device",
  "name": "Acme 无线电竞耳机驱动",
  "vendor": "acme",
  "category": "headset",
  "supportMode": "full-driver",
  "version": "1.0.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.0",
  "entry": "./entry.mjs",
  "hidFilters": [{ "vendorId": 4660, "productId": 22136, "usagePage": 65280 }],
  "provides": ["cap:battery.status@1", "cap:rgb.live-frame@1"],
  "i18n": { "locales": ["zh-CN"] },
  "permissions": ["webhid", "storage", "notify"],
  "author": "Community Developer",
  "license": "MIT"
}
```

> 提醒：音箱/耳机若暂未开放灯效协议，可将 `provides` 设为空数组 `[]`（或仅声明 `["cap:battery.status@1"]`），依然是完全合法的 `standalone-driver` 或 `full-driver` 扩展。

---

## 13. 布局解耦与主题驱动导航（侧边栏 <-> 底栏 Dock / 顶栏自由切换）

OpenFlux Hub 的 UI 骨架**并非硬写死**。主应用与所有遵循 SDK v1 的扩展共享同一个主题布局属性：

- **主题声明字段**：`layout.navPosition`（允许值：`"left"` | `"bottom"` | `"top"`，默认 `"left"`）
- **运行时根属性**：`html[data-nav-position="left | bottom | top"]`
- **工作区自动响应机制**：
  1. `<DriverWorkspaceShell>` 内部内置 `useHostNavPosition()` 监听器，**零 Coupling、零改动扩展源码**：
     - `"left"`（默认）：左侧同心悬浮导航栏 + 右侧舞台与配置区；
     - `"bottom"`：上方全宽舞台与内容区 + 底部居中悬浮横向 **Dock 导航栏**；
     - `"top"`：顶部居中横向胶囊导航栏 + 下方全宽舞台与内容区。
  2. 主程序内置工作区同样通过 CSS 响应 `html[data-nav-position="bottom" | "top"]`，将 `.app-body` 与 `.sidebar` 平滑重排为横向底栏/顶栏，功能与状态 100% 保持不变。
- **对扩展开发者的要求**：切勿在扩展内部写死 `position: fixed; left: 0; width: 220px` 的私有侧边栏；始终将 `tabs` 交给 `<DriverWorkspaceShell>` 托管，这样未来无论是官方改版还是社区主题把侧边栏改到底部、顶部，你的扩展都能**零代码修改自动跟随**。
- **官方风格、专属工作台与第三方自由风格的共存原则**：
  - 核心团队维护的复杂编辑工作台（如神光同步三栏画布编辑器、自动切板载规则器）保持专属布局，不强行压缩为单行底部 Dock；
  - 第三方设备/主题作者既可复用 OpenFlux Hub 官方光学风格，也可通过 `.af-theme.json` 自定义配色/圆角/字体与 `layout.navPosition`，或在 `standalone-driver` / `full-driver` 中编写自己偏好的界面风格（只需严守安全沙盒与主题 CSS 变量规范）；
  - 现有 4 个内置大工作区（星闪、迈从键鼠、VIA、ZMK）将在 **v1.4.0** 统一迁出透传模式，升级为 `deviceSummary` + `tabs` + `profileSwitcher` + `stage/panel` 四插槽无损布局架构。

---

## 14. 10 分钟从 0 到 1 快速上手与常见排障（Quickstart & Troubleshooting）

### 14.1 端到端创建、校验与热加载
1. **新建扩展目录**：复制 `source/src/modules/_template/` 作为起点，填好 `manifest.json`（含 `id`, `type`, `category`, `sdkApiVersion: 1`, `hidFilters`, `permissions`, `i18n`）与 `entry.mjs`。
2. **执行 6 项安全与合规门禁**：
   ```bash
   node source/tools/verify-ext.mjs <extension-dir>
   ```
3. **打包 `.afext` 文件**：
   ```bash
   node source/tools/build-afext.mjs <extension-dir> --out-dir ./out
   ```
4. **在客户端本地热加载调试**：启动 OpenFlux Hub -> 进入 **设置 -> 扩展管理** -> 点击 **导入本地包** -> 选择生成的 `.afext` 文件即可免重启热加载；若无实体设备，可在 `mockDevices` 中提供脱敏模拟设备直接验收 UI。

### 14.2 常见报错与排查速查
| 现象 / 报错 | 原因与解决方法 |
| :--- | :--- |
| `E_HOST_PERMISSION_DENIED` | 调用了未在 `manifest.permissions` 声明的宿主服务（如 `storage` / `notify` / `webhid`），补齐权限后重新打包 |
| `Unknown or forbidden permission "hid"` | 权限名须为 **`webhid`**（串口为 `webserial`，蓝牙为 `webbluetooth`，受控原生 HID 为 `nativeHid`），不是 `hid` |
| `hid-filters` 门禁拦截 | 不可使用空通配 `{}`，也不可申请系统键鼠输入采集页 `0x0001:0x0002` 或 `0x0001:0x0006` |
| `mock-truth` 门禁拦截 | `mockDevices` 不得包含真实 USB 序列号；纯有线设备必须声明 `hasBattery: false, batteryPercent: null` |
| `anti-collision` 门禁拦截 | `match()` 必须纯同步且不得误命中 `HARDWARE_CONTROL_MATRIX` 中的他牌设备描述符 |
| 切换英文/日文出现「Chinese UI only」 | 说明扩展在 `manifest.i18n.locales` 中未声明当前语言；属正常非阻塞提醒，补齐多语言词条即可消除 |
