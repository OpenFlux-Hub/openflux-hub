/**
 * OpenFlux Hub 内置 SDK v1 开发文档、接入规范与一键复制 AI 提示词库
 *
 * 严格约束：零 Emoji、零原生弹窗调用、零硬编码页面底色。
 */

export const OPENFLUX_CLOUD_DOC_URLS = Object.freeze({
  repo: 'https://github.com/OpenFlux-Hub/openflux-hub',
  sdkV1: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/extension-sdk/EXTENSION_SDK_V1.md',
  qualityMetrics: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/extension-sdk/EXTENSION_QUALITY_METRICS.md',
  communityOrg: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/COMMUNITY_ORG_GUIDE.md',
  agents: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/AGENTS.md',
  mcpGuide: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md',
  aiLightingPrompt: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md',
  aiAdapterKit: 'https://github.com/OpenFlux-Hub/openflux-hub/tree/main/tools/ai-adapter-kit',
  vialViaRoadmap: 'https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/VIAL_VIA_ROADMAP.md',
});

export const SDK_ACCESS_MODES = Object.freeze([
  Object.freeze({
    id: 'capability-only',
    badge: '模式 A',
    title: '轻量能力桥接包',
    subtitle: 'capability-only · 免写前端页面',
    summary: '仅实现只读探测与标准能力接口（如神光推流、板载槽切换），无需编写设备工作区 UI，宿主自动提供轻量能力概览页。',
    uiRequired: '无需手写（宿主自动兜底）',
    providesRule: '至少声明 1 项有效能力（如 cap:rgb.live-frame@1）',
    bestFor: '快速让小众键盘/桌灯接入神光同步或自动切板载',
  }),
  Object.freeze({
    id: 'standalone-driver',
    badge: '模式 B',
    title: '独立设备驱动包',
    subtitle: 'standalone-driver · 自建工作台',
    summary: '专注完成目标设备的完整调参工作台，provides 允许留空，不强制对接跨品牌神光同步或自动切板载插件。',
    uiRequired: '必须提供完整 WorkspaceComponent',
    providesRule: 'provides 允许为空数组 []',
    bestFor: 'ZMK Studio、特殊协议外设或先行上线的独立驱动',
  }),
  Object.freeze({
    id: 'full-driver',
    badge: '模式 C',
    title: '完整旗舰驱动包',
    subtitle: 'full-driver · 工作台 + 全生态能力',
    summary: '同时提供完整设备工作区与标准能力总线接口，无缝联动神光同步、GIF 灯光与跟随软件自动切板载等所有功能插件。',
    uiRequired: '必须提供完整 WorkspaceComponent',
    providesRule: '按真实硬件能力暴露（如 profile / rgb / battery）',
    bestFor: '星闪、迈从、VIA/Vial 等主力品牌与高频使用设备',
  }),
]);

export const SDK_ARCHITECTURE_PRINCIPLES = Object.freeze([
  Object.freeze({
    id: 'brand-category',
    title: '品牌 x 品类合并原则',
    description: '按「品牌 x 品类」组织单个扩展包（如 mchose-keyboard、mchose-mouse），同一品牌同品类的多型号共用一套协议与工作区，避免碎片化拆包。',
  }),
  Object.freeze({
    id: 'sparklink-ui-kit',
    title: '统一星闪基座与 @astraflux/ui-kit',
    description: '优先参考星闪键盘双栏布局（左侧同心悬浮导航栏 + 右侧等比舞台）；矩阵/槽位协议同样须保留统一左侧边栏与滚动容器。严禁使用原生 <input type="range"> 和 <select>，滑块统一复用全局 Slider。',
  }),
  Object.freeze({
    id: 'hardware-truth',
    title: '硬件真实性与主题解耦',
    description: '无电池或未读到真实电量上报时必须返回 hasBattery: false, batteryPercent: null；不支持的能力严禁渲染假开关。配色全部使用主题 CSS 变量，严禁写死 #FFFFFF / #000000。',
  }),
  Object.freeze({
    id: 'security-redline',
    title: '安全边界与串行通信稳健性',
    description: '禁止引入 .node / .exe / .dll 原生二进制、eval / new Function 及固件刷写/出厂校准擦除指令。HID/串口必须严格串行队列与 <= 1200ms 超时熔断，唯一键使用 buildStableDeviceKey()。',
  }),
]);

export const SDK_VERIFY_COMMAND = 'node source/tools/verify-ext.mjs <extension-dir>';

export const SDK_VERIFY_GATES = Object.freeze([
  Object.freeze({
    id: 'manifest',
    title: '1. 清单契约（manifest）',
    description: '校验 sdkApiVersion === 1、扩展 ID 命名格式、SemVer 版本号、权限白名单及 supportMode 合法性。',
  }),
  Object.freeze({
    id: 'security',
    title: '2. 安全红线（security）',
    description: '拦截 .node / .exe / .dll 原生二进制、eval / new Function 动态求值、DFU 刷写与出厂校准擦除指令。',
  }),
  Object.freeze({
    id: 'hygiene',
    title: '3. 界面洁净（hygiene）',
    description: '禁止调用原生 alert / confirm / prompt 弹窗，严格保持源码、配置与文档零 Emoji。',
  }),
  Object.freeze({
    id: 'hid-filters',
    title: '4. 过滤白名单（hid-filters）',
    description: '禁止空通配 {}，永久封禁系统键鼠标准输入页 0x0001:0x0002 / 0x0006 防按键劫持。',
  }),
  Object.freeze({
    id: 'mock-truth',
    title: '5. 模拟真实性（mock-truth）',
    description: '脱敏 Mock 样本不得包含真实序列号，纯有线设备严禁返回虚假电量百分比。',
  }),
  Object.freeze({
    id: 'anti-collision',
    title: '6. 防串包矩阵（anti-collision）',
    description: '纯同步 match() 函数必须通过 8 台真实外设描述符矩阵交叉检验，确保零误识别、零串包。',
  }),
]);

export const SDK_MANIFEST_TEMPLATE = `{
  "id": "demo-keyboard",
  "type": "device",
  "supportMode": "full-driver",
  "name": "示例品牌机械/磁轴键盘驱动",
  "vendor": "demo",
  "category": "keyboard",
  "version": "0.1.0",
  "sdkApiVersion": 1,
  "minHubVersion": "1.3.0",
  "entry": "./index.js",
  "hidFilters": [
    { "vendorId": 12345, "usagePage": 65376, "usage": 97 }
  ],
  "companionFilters": [],
  "provides": [
    "cap:rgb.live-frame@1",
    "cap:profile.slot@1"
  ],
  "permissions": ["webhid", "storage", "notify"],
  "author": "OpenFlux Hub Community",
  "license": "MIT"
}`;

export const SDK_AI_PROMPTS = Object.freeze([
  Object.freeze({
    id: 'full-device-driver',
    title: '新品牌外设驱动适配（完整工作流）',
    badge: '最常用',
    summary: '涵盖品牌 x 品类合并、三种接入模式自选、星闪侧栏基座与全局 Slider 规范、风险梯度写入与 6 项门禁自检。',
    prompt: `请作为 OpenFlux Hub SDK v1 扩展开发工程师，为我的目标外设实现符合仓库规范的设备扩展。

云端参考文档：
- Extension SDK v1 规范：${OPENFLUX_CLOUD_DOC_URLS.sdkV1}
- 扩展质量与性能指标：${OPENFLUX_CLOUD_DOC_URLS.qualityMetrics}
- 仓库开发与 UI 统一规则：${OPENFLUX_CLOUD_DOC_URLS.agents}
- AI 协同适配工具箱：${OPENFLUX_CLOUD_DOC_URLS.aiAdapterKit}

前置约束（必须严格遵守）：
1. 按「品牌 x 品类」合并为一个扩展包（如 demo-keyboard / demo-mouse），禁止按单个型号拆包。
2. 先确认接入模式：
   - 模式 A（capability-only）：免写前端，仅暴露标准能力（至少 1 项）；
   - 模式 B（standalone-driver）：独立完整工作台，provides 允许为空；
   - 模式 C（full-driver）：完整工作台 + 按真实硬件能力暴露标准能力。
3. UI 严格遵循 AGENTS.md：
   - 参考星闪键盘前端双栏布局（DriverWorkspaceShell -> .app-body -> 左侧 aside.sidebar.af-lg-panel.af-squircle 含顶部设备摘要卡 + 右侧 main.app-content.custom-scrollbar）；
   - 若为矩阵式/槽位式协议（如 VIA/ZMK），同样必须保留左侧边栏导航与单层可滚动主舞台，严禁孤立顶部标签栏或裁切卡片阴影；
   - 严禁原生 <input type="range"> 和 <select>，强制复用 @astraflux/ui-kit 的 Slider、Select、Switch、Badge、Card、Modal 等组件；
   - 仅使用主题 CSS 变量，严禁写死 #FFFFFF / #000000，兼容浅/深色与液态玻璃主题；
   - Mock 演示键盘默认采用 65% 或 75% 标准配列，1U 按键保持 1:1。
4. 硬件真实性与安全红线：
   - 纯有线或未读到真实电量上报时返回 hasBattery: false, batteryPercent: null；
   - HID/串口通信必须严格串行队列与 <= 1200ms 超时熔断，使用 buildStableDeviceKey() 生成唯一键；
   - 严禁 .node / .exe / .dll、eval / new Function、alert / confirm / prompt、DFU 刷写或出厂校准擦除指令；
   - 全文件严格零 Emoji。
5. 开发顺序：先完成纯同步 match() 防串包与只读 probe() 握手，再按「灯光 -> 回报率/板载 -> 行程/RT -> 改键/宏」风险梯度逐档落地写入。
6. 收尾验收：必须通过 node source/tools/verify-ext.mjs <extension-dir> 全部 6 项门禁及单元测试。`,
  }),
  Object.freeze({
    id: 'capability-bridge',
    title: '轻量能力桥接包（模式 A）',
    badge: '零 UI 负担',
    summary: '适合只想把小众键盘/灯带快速接入神光同步或自动切板载，不需要手写完整驱动页面的场景。',
    prompt: `请为 OpenFlux Hub 开发一个 SDK v1「模式 A（capability-only）」轻量能力桥接设备扩展。

云端参考文档：
- Extension SDK v1 规范：${OPENFLUX_CLOUD_DOC_URLS.sdkV1}
- 组织分仓与发包指南：${OPENFLUX_CLOUD_DOC_URLS.communityOrg}

要求：
1. manifest.supportMode 设为 "capability-only"，WorkspaceComponent 返回 null（宿主自动渲染轻量能力概览页）。
2. manifest.provides 至少声明并实现 1 项标准能力：
   - 若支持逐键/分区实时灯光：实现 cap:rgb.live-frame@1，提供 getMatrixMeta()（准确声明 maxFps）、writeLiveRgbFrame(Uint8Array) 和退出时恢复原灯效的 restoreHardwareLighting()；
   - 若支持板载配置切换：实现 cap:profile.slot@1，提供 getSlots() / getActiveSlot() / switchSlot(index)。
3. match(rawDev) 必须为纯同步函数，严格按 VID/PID 与 Vendor Usage Page 排他匹配，禁止申请 0x0001:0x0002 / 0x0006。
4. 通信严格串行并带 <= 1200ms 超时熔断；提供不含真实 SN 的脱敏 mockDevices。
5. 完成后运行 node source/tools/verify-ext.mjs <extension-dir> 并确保 6 项门禁全部通过，源码零 Emoji。`,
  }),
  Object.freeze({
    id: 'feature-plugin',
    title: '跨品牌功能插件开发',
    badge: '生态联动',
    summary: '通过 CapabilityBus 自动匹配所有兼容外设，并用 4 个 UI 插槽无侵入挂载进设备页或全局工具页。',
    prompt: `请为 OpenFlux Hub 开发一个 SDK v1 跨品牌功能插件（type: "feature"）。

云端参考文档：
- Extension SDK v1 规范：${OPENFLUX_CLOUD_DOC_URLS.sdkV1}
- 扩展质量与性能指标：${OPENFLUX_CLOUD_DOC_URLS.qualityMetrics}
- 仓库开发与 UI 统一规则：${OPENFLUX_CLOUD_DOC_URLS.agents}

要求：
1. 通过 manifest.requires 声明所依赖的标准能力（如 cap:rgb.live-frame@1 或 cap:profile.slot@1），自动适配所有声明该能力的品牌设备。
2. 独占性硬件流操作（如高频灯效推流）必须通过 CapabilityBus 申请/释放单租约互斥锁，并在插件关闭或设备断开时彻底注销定时器、停止推流并调用 restoreHardwareLighting()。
3. 界面通过 UI Slots（device.tab / device.topbar.badge / device.stage.overlay / device.lighting.subtab）挂载，全部使用 @astraflux/ui-kit 组件与主题 CSS 变量，零硬编码底色、零原生滑块/下拉、零 Emoji。
4. 确保空载时后台 0 轮询、0 隐藏 rAF；完成后运行 node source/tools/verify-ext.mjs <extension-dir> 验证通过。`,
  }),
  Object.freeze({
    id: 'gate-audit',
    title: '发版前 6 项门禁与防串包审查',
    badge: 'PR 自检',
    summary: '在提交扩展 PR 或打包 .afext 前，让 AI 协助排查安全红线、串包风险、假电量与主题兼容性。',
    prompt: `请对指定 OpenFlux Hub 扩展目录执行发版前合规与质量审查，逐项核查并列出修复建议：

云端参考文档：
- 扩展质量与性能指标：${OPENFLUX_CLOUD_DOC_URLS.qualityMetrics}
- 仓库开发与 UI 统一规则：${OPENFLUX_CLOUD_DOC_URLS.agents}
- 组织分仓与 CI 门禁说明：${OPENFLUX_CLOUD_DOC_URLS.communityOrg}

检查项：
1. 运行 node source/tools/verify-ext.mjs <extension-dir>，确认 manifest / security / hygiene / hid-filters / mock-truth / anti-collision 全部 0 error。
2. 审查 WebHID / WebSerial 通信：是否严格串行（禁止 Promise.all 并发读写）、是否有 <= 1200ms 超时熔断、是否使用 buildStableDeviceKey() 而非直接依赖 USB serialNumber。
3. 审查 UI 规范（对照 AGENTS.md）：是否复用星闪左侧边栏基座、是否残留原生 <input type="range"> 或 <select>、是否写死 #FFFFFF/#000000、浅深色与液态玻璃主题下是否存在文字裁切或阴影断层。
4. 审查硬件真实性与后台占用：纯有线设备是否返回 hasBattery: false, batteryPercent: null、dispose() 后是否彻底清理定时器/监听/Socket 并在失联时安全恢复。`,
  }),
]);

export default {
  OPENFLUX_CLOUD_DOC_URLS,
  SDK_ACCESS_MODES,
  SDK_ARCHITECTURE_PRINCIPLES,
  SDK_VERIFY_COMMAND,
  SDK_VERIFY_GATES,
  SDK_MANIFEST_TEMPLATE,
  SDK_AI_PROMPTS,
};
