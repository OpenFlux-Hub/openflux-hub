/**
 * OpenFlux Hub Official Extension Registry Seed & Pure Validation Utilities
 * SDK Contract: docs/extension-sdk/EXTENSION_SDK_V1.md (sdkApiVersion: 1)
 */

export const OFFICIAL_SOURCE_META = Object.freeze({
  id: 'official-astraflux',
  name: 'OpenFlux Hub 官方已验签仓库',
  url: 'https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases/latest/download/registry.json',
  mirrorUrls: Object.freeze([
    'https://github.com/OpenFlux-Hub/extension-registry/releases/latest/download/registry.json',
    'https://raw.githubusercontent.com/OpenFlux-Hub/extension-registry/main/registry.json',
  ]),
  description: '所有扩展包均强制执行 SHA-256 哈希与 Ed25519 官方公钥双校验（主源异常时自动回退镜像）',
  readonly: true,
  verified: true,
});

export const ALLOWED_SDK_V1_PERMISSIONS = Object.freeze([
  'webhid',
  'webserial',
  'webbluetooth',
  'nativeHid',
  'storage',
  'blobStorage',
  'notify',
  'windowWatcher',
  'audioSpectrum',
]);

export const DEVICE_CATEGORIES = Object.freeze(['keyboard', 'mouse', 'pad', 'other']);

export const DEVICE_SUPPORT_MODES = Object.freeze([
  'capability-only',
  'standalone-driver',
  'full-driver',
]);

export const SUPPORT_MODE_META = Object.freeze({
  'capability-only': Object.freeze({
    label: '纯能力桥接',
    description: '免写完整驱动页，仅对接跨品牌功能插件能力',
  }),
  'standalone-driver': Object.freeze({
    label: '纯独立驱动',
    description: '提供完整品牌驱动页，不对接跨品牌功能插件',
  }),
  'full-driver': Object.freeze({
    label: '全栈驱动',
    description: '完整品牌驱动页并按需开放跨品牌插件能力',
  }),
});

/**
 * Resolve a device extension's integration mode from a module object or manifest.
 * @param {object} target Module object `{ manifest, WorkspaceComponent }` or manifest object.
 * @returns {'capability-only' | 'standalone-driver' | 'full-driver' | null}
 */
export function resolveDeviceSupportMode(target) {
  if (!target || typeof target !== 'object') return null;
  const manifest = target.manifest && typeof target.manifest === 'object' ? target.manifest : target;
  if (manifest.type !== 'device') return null;
  if (typeof manifest.supportMode === 'string' && DEVICE_SUPPORT_MODES.includes(manifest.supportMode)) {
    return manifest.supportMode;
  }
  if (manifest.id === 'sparklink-keyboard') return 'full-driver';
  const provides = Array.isArray(manifest.provides) ? manifest.provides : [];
  if (Object.prototype.hasOwnProperty.call(target, 'WorkspaceComponent') && !target.WorkspaceComponent && provides.length > 0) {
    return 'capability-only';
  }
  if (provides.length === 0) return 'standalone-driver';
  return 'full-driver';
}

/**
 * Determine whether a registered device module uses the host built-in Mode A
 * lightweight capability overview workspace (`WorkspaceComponent === null`).
 * Excludes `sparklink-keyboard`, which routes to the built-in SparkLink driver view.
 */
export function isCapabilityOnlyDeviceModule(mod) {
  if (!mod || typeof mod !== 'object') return false;
  const manifest = mod.manifest;
  if (!manifest || manifest.type !== 'device') return false;
  if (manifest.id === 'sparklink-keyboard') return false;
  if (mod.WorkspaceComponent) return false;
  if (manifest.supportMode === 'capability-only') return true;
  return Array.isArray(manifest.provides) && manifest.provides.length > 0;
}

export const CAPABILITY_META = Object.freeze({
  'cap:rgb.live-frame@1': {
    label: '实时 RGB 帧流',
    exclusive: true,
    description: '独占租约写入逐键或区域实时灯光帧，释放后自动恢复硬件板载灯效',
  },
  'cap:profile.slot@1': {
    label: '板载配置槽位',
    exclusive: false,
    description: '读取与切换硬件板载配置方案槽位，支持跨品牌自动切换联动',
  },
  'cap:screen.frame@1': {
    label: '设备屏幕帧流',
    exclusive: true,
    description: '独占租约向带屏外设下发自定义动画帧与时钟同步指令',
  },
  'cap:battery.status@1': {
    label: '无线电量状态',
    exclusive: false,
    description: '只读订阅无线外设真实电池电量与充电状态',
  },
  'cap:key.telemetry@1': {
    label: '按键行程遥测',
    exclusive: false,
    description: '在主动测试模式下只读订阅按键实时物理行程与压感数据',
  },
});

export const OFFICIAL_EXTENSION_REGISTRY = Object.freeze({
  registryVersion: 1,
  updatedAt: '2026-12-27T00:00:00Z',
  officialSourceUrl: OFFICIAL_SOURCE_META.url,
  extensions: [
    {
      id: 'sparklink-keyboard',
      type: 'device',
      supportMode: 'full-driver',
      name: '星闪磁轴键盘驱动',
      vendor: 'sparklink',
      vendorLabel: 'SparkLink 星闪生态',
      category: 'keyboard',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '适配星闪高回报率磁轴键盘方案，完整支持 ES68、Su66 Max、AE64-MAX 等 638+ 款客制化与量产机型，提供触发行程、RT 与板载灯光控制。',
      sizeLabel: '248 KB',
      sizeBytes: 253952,
      sha256: '4a9f3c7e18d2b605c14f8a2e9d7b5c31e0a4f6c8b2d1e9a7c3f5b8d2e6a1c409',
      verified: true,
      updatedAt: '2026-12-22',
      author: 'OpenFlux Hub Core Team',
      license: 'MIT',
      provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1', 'cap:key.telemetry@1'],
      requires: [],
      permissions: ['webhid', 'storage', 'notify'],
      vidPidHints: [
        { vendorId: 0x1ca6, productId: 0x1c24, label: 'SparkLink ES68' },
        { vendorId: 0x1ca6, productId: 0x3009, label: 'SparkLink Su66 Max' },
        { vendorId: 0x1ca6, productId: 0x300d, label: 'Everglide AE64-MAX' },
      ],
      defaultInstalled: true,
    },
    {
      id: 'mchose-keyboard',
      type: 'device',
      supportMode: 'full-driver',
      name: '迈从键盘驱动',
      vendor: 'mchose',
      vendorLabel: 'MCHOSE 迈从',
      category: 'keyboard',
      version: '1.0.1',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '迈从磁轴与机械键盘独立驱动包，支持 GT 75、Ace 60/68/75 等 GLW / QHW 协议机型，内置无 SN 碰撞识别与 8KHz 性能配置。',
      sizeLabel: '196 KB',
      sizeBytes: 200707,
      sha256: '9dd5cda4060746c60148c61ca4ed71047084d128a9625c6541731cd5f22ea1d8',
      verified: true,
      updatedAt: '2026-12-30',
      author: 'OpenFlux Hub Core Team',
      license: 'MIT',
      provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
      requires: [],
      permissions: ['webhid', 'storage', 'notify'],
      vidPidHints: [
        { vendorId: 0x3837, productId: 0x302d, label: 'MCHOSE GT 75' },
        { vendorId: 0x3837, productId: 0x3011, label: 'MCHOSE Ace 60' },
        { vendorId: 0x3837, productId: 0x3012, label: 'MCHOSE Ace 68' },
        { vendorId: 0x3837, productId: 0x3015, label: 'MCHOSE Ace 75' },
      ],
      defaultInstalled: true,
    },
    {
      id: 'mchose-mouse',
      type: 'device',
      supportMode: 'full-driver',
      name: '迈从鼠标驱动',
      vendor: 'mchose',
      vendorLabel: 'MCHOSE 迈从',
      category: 'mouse',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '迈从电竞鼠标专用驱动包，支持 A5 V3 Ultra+ 等无线双模鼠标 DPI、LOD、8KHz 回报率与伴随配件 MagDock 磁吸充电底座灯效联动。',
      sizeLabel: '162 KB',
      sizeBytes: 165888,
      sha256: '9b4d1e7f23a8c605e2f9b4d8a1c7e350f6a2d8c4b9e1f7a3d5c2e8b6a4f0d921',
      verified: true,
      updatedAt: '2026-12-26',
      author: 'OpenFlux Hub Core Team',
      license: 'MIT',
      provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1', 'cap:battery.status@1'],
      requires: [],
      permissions: ['webhid', 'storage', 'notify'],
      vidPidHints: [
        { vendorId: 0x3837, productId: 0x1014, label: 'MCHOSE A5 V3 Ultra+' },
        { vendorId: 0x3837, productId: 0x4026, label: 'MCHOSE A5 V3 2.4G' },
        { vendorId: 0x3837, productId: 0x1012, label: 'MCHOSE MagDock 磁吸底座' },
      ],
      defaultInstalled: true,
    },
    {
      id: 'atk-keyboard',
      type: 'device',
      supportMode: 'full-driver',
      name: 'ATK 磁轴键盘社区预览包',
      vendor: 'atk',
      vendorLabel: 'ATK',
      category: 'keyboard',
      version: '0.9.4',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '社区维护的 ATK 磁轴键盘预览驱动扩展，提供基础行程、RT 参数调节、板载槽位切换与实时灯光流能力接入，可在仓库按需安装。',
      sizeLabel: '128 KB',
      sizeBytes: 131072,
      sha256: '2f8a6c1d94e7b305d8c2a6f1e9b4d703a5c8f2e6b1d9a4c7e3f0b5d8a2c6e134',
      verified: true,
      updatedAt: '2026-12-20',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
      requires: [],
      permissions: ['webhid', 'storage', 'notify'],
      vidPidHints: [
        { vendorId: 0x373b, productId: 0x1028, label: 'ATK68 / ATK75 磁轴键盘' },
        { vendorId: 0x373b, productId: 0x1064, label: 'ATK RS7 / Edge 60' },
      ],
      defaultInstalled: false,
    },
    {
      id: 'via-keyboard',
      type: 'device',
      supportMode: 'full-driver',
      name: 'VIA / Vial 客制化键盘驱动',
      vendor: 'via',
      vendorLabel: 'QMK / VIA / Vial',
      category: 'keyboard',
      version: '0.4.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '适配采用 QMK / VIA / Vial 固件的客制化机械键盘，通过 0xFF60:0x0061 32 字节 Raw HID 提供 Vial LZMA 定义自动解压、动态改键、0x0C..0x0F 动态宏缓冲、Vial 四大动态条目（Tap Dance / Combo / Key Override / Alt Repeat Key）、VIA JSON 持久化、QMK RGB Matrix 写入保存及 20 FPS 神光同步接入。',
      sizeLabel: '168 KB',
      sizeBytes: 172032,
      sha256: '6e4a8c2d91f5b307c8a1e4d6f2b9c703a5d8e1f4b6c2a9d7e3f0b5c8a1d4e629',
      verified: true,
      updatedAt: '2026-12-27',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: ['cap:rgb.live-frame@1'],
      requires: [],
      permissions: ['webhid', 'storage', 'notify'],
      vidPidHints: [
        {
          vendorId: 0x2f5a,
          productId: 0x8104,
          label: 'VIA / Vial 通用客制化键盘 (0xFF60:0x0061)',
        },
      ],
      defaultInstalled: false,
    },
    {
      id: 'zmk-keyboard',
      type: 'device',
      supportMode: 'standalone-driver',
      name: 'ZMK Studio 客制化键盘驱动',
      vendor: 'zmk',
      vendorLabel: 'ZMK / Zephyr RTOS',
      category: 'keyboard',
      version: '0.3.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '面向基于 ZMK 固件的无线分体与矮轴蓝牙客制化键盘，支持 WebSerial 115200 串口与 Web Bluetooth BLE GATT 免插线直连，提供设备握手、物理布局渲染、实时键位/图层/Behavior 编辑器、真实电量读取与 Flash 持久化保存。',
      sizeLabel: '96 KB',
      sizeBytes: 98304,
      sha256: '4b9c2e7f1a8d5036c2e4f8a1b7d9c3e5f0a2b4c6d8e1f3a5b7c9d0e2f4a6b8c1',
      verified: true,
      updatedAt: '2026-12-28',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: [],
      permissions: ['webserial', 'webbluetooth', 'storage', 'notify'],
      vidPidHints: [
        {
          vendorId: 0x1d50,
          productId: 0x615e,
          label: 'ZMK Studio 串口客制化键盘 (WebSerial)',
        },
      ],
      defaultInstalled: false,
    },
    {
      id: 'feat-auto-switch',
      type: 'feature',
      name: '跟随软件自动切板载',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'automation',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '监听前台运行软件与游戏进程，自动为所有提供 cap:profile.slot@1 能力的外设切换对应板载配置槽位，切回桌面自动恢复默认方案。',
      sizeLabel: '92 KB',
      sizeBytes: 94208,
      sha256: '8e3a7d2c56b1f409a2d8e6c3f7b1a504d9c2e8f6a3b7d1c5e9f0a4b2d8c6e358',
      verified: true,
      updatedAt: '2026-12-22',
      author: 'OpenFlux Hub Core Team',
      license: 'MIT',
      provides: [],
      requires: ['cap:profile.slot@1'],
      permissions: ['storage', 'windowWatcher', 'notify'],
      vidPidHints: [],
      defaultInstalled: true,
    },
    {
      id: 'feat-gif-lighting',
      type: 'feature',
      name: 'GIF 实时灯效',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'lighting',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '将本地 GIF 动图实时采样映射至外设灯珠矩阵，通过 cap:rgb.live-frame@1 独占租约低延迟推流，停止后自动还原硬件板载灯效。',
      sizeLabel: '146 KB',
      sizeBytes: 149504,
      sha256: '1c6e9a3f84d2b507e1a9c4f6d8b2e305a7c1f9d4b6e2a8c3f5d0b7e9a1c4f269',
      verified: true,
      updatedAt: '2026-12-21',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage', 'blobStorage', 'notify'],
      vidPidHints: [],
      defaultInstalled: false,
    },
    {
      id: 'feat-rgb-sync',
      type: 'feature',
      name: '多品牌神光同步',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'lighting',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '跨品牌多无限画布神光与声光同步工作台，内置 Windows WASAPI 系统音频内录与 16 频段频谱律动、OpenRGB Direct 桥接、多灯效层叠加与 MagDock 底座联动，关闭或卸载后零后台占用。',
      sizeLabel: '168 KB',
      sizeBytes: 172032,
      sha256: '4d9b2e7f18a5c306e2b7d4a9f1c8e503b6d2a7f4c9e1b8d3a5f0c6e9b2d4a792',
      verified: true,
      updatedAt: '2026-12-26',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage', 'audioSpectrum', 'notify'],
      vidPidHints: [],
      defaultInstalled: false,
    },
    {
      id: 'feat-tray-battery',
      type: 'feature',
      name: '任务栏电量与低电联动',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'automation',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '在系统托盘图标动态显示真实无线外设电量百分比与充电状态，支持统一主题托盘右键电量列表、休眠自动暂停轮询，并可联动桌面提醒与神光同步低电告警灯效。',
      sizeLabel: '48 KB',
      sizeBytes: 49152,
      sha256: '5a8c3e1f7b4d2096a3e5c7b1f9d4a2086c3e5b7d9f1a4c2e8b0d6f4a2c8e1b57',
      verified: true,
      updatedAt: '2026-12-29',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:battery.status@1'],
      permissions: ['storage', 'notify'],
      vidPidHints: [],
      defaultInstalled: false,
    },
    {
      id: 'feat-openrgb-bridge',
      type: 'feature',
      name: 'OpenRGB 机箱神光桥接',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'lighting',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '软件本体零内置。自动检索并连接本机已有 OpenRGB，或按需从官方链接拉取便携版至软件同目录（extensions-runtime/openrgb），统一管理开启/关闭/更新/删除，让主板、内存、显卡、水冷与风扇加入 2D 神光同步画布。',
      sizeLabel: '36 KB',
      sizeBytes: 36864,
      sha256: '7c4e2a9b1f6d3085a2e4c6b8d0f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8',
      verified: true,
      updatedAt: '2026-12-29',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage'],
      vidPidHints: [],
      defaultInstalled: false,
    },
    {
      id: 'feat-game-linkage',
      type: 'feature',
      name: '游戏安全联动扩展',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'lighting',
      parentExtensionId: 'feat-rgb-sync',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '神光同步可选子插件，100% 零读/写内存。支持 CS2 / Dota 2 / LOL / 战雷 / Forza 官方回环遥测与 8 款反作弊安全声光方案，按设备绑定置顶层并与 GIF 置顶互斥，停用即关闭全部监听端口，后续同仓按需扩展更多开源游戏协议。',
      sizeLabel: '42 KB',
      sizeBytes: 43008,
      sha256: '9f2c8b4e1d6a3057c8e4b2a9d1f3c5e7b9a2d4f6c8e0b2a4d6f8c0e2b4a6d8f0',
      verified: true,
      updatedAt: '2026-12-29',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage', 'notify'],
      vidPidHints: [],
      defaultInstalled: false,
    },
    {
      id: 'feat-razer-chroma',
      type: 'feature',
      name: '雷蛇 Chroma 灯光桥接',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'lighting',
      parentExtensionId: 'feat-rgb-sync',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '纯 JS 本机回环 HTTP 客户端，仅访问 127.0.0.1:54235/razer/chromasdk。支持将 2D 神光同步画布映射至雷蛇键盘、鼠标、鼠标垫、耳机与 Chroma Link 外设，停用立即销毁会话。',
      sizeLabel: '18 KB',
      sizeBytes: 18432,
      sha256: '4a7b9c1d3e5f80246813579acebdf0246813579acebdf0246813579acebdf024',
      verified: true,
      updatedAt: '2026-12-30',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage'],
      vidPidHints: [],
      defaultInstalled: false,
    },
    {
      id: 'feat-rgb-network',
      type: 'feature',
      name: '局域网灯具与 DDP/E1.31 桥接',
      vendor: 'astraflux',
      vendorLabel: 'OpenFlux Hub 官方功能',
      category: 'lighting',
      parentExtensionId: 'feat-rgb-sync',
      version: '1.0.0',
      sdkApiVersion: 1,
      minHubVersion: '1.3.0',
      entry: './entry.mjs',
      description:
        '仅限私有局域网 IPv4，支持通过 DDP (WLED)、E1.31 / sACN、Govee 局域网与 Yeelight 局域网协议让桌后灯带与氛围灯加入 2D 神光同步画布。',
      sizeLabel: '24 KB',
      sizeBytes: 24576,
      sha256: '8b6d4f2a0c9e713579bdf0246813579acebdf0246813579acebdf0246813579a',
      verified: true,
      updatedAt: '2026-12-30',
      author: 'OpenFlux Hub Community',
      license: 'MIT',
      provides: [],
      requires: ['cap:rgb.live-frame@1'],
      permissions: ['storage'],
      vidPidHints: [],
      defaultInstalled: false,
    },
  ],
});

const SEMVER_REGEX = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const DEVICE_ID_REGEX = /^[a-z0-9]+-(keyboard|mouse|pad|other)$/;
const FEATURE_ID_REGEX = /^[a-z0-9][a-z0-9-]{2,48}$/;
const CAPABILITY_ID_REGEX = /^cap:[a-z0-9-]+\.[a-z0-9-]+@\d+$/;

/**
 * Compare two SemVer strings. Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a, b) {
  const ma = typeof a === 'string' ? a.trim().match(SEMVER_REGEX) : null;
  const mb = typeof b === 'string' ? b.trim().match(SEMVER_REGEX) : null;
  if (!ma && !mb) return 0;
  if (!ma) return -1;
  if (!mb) return 1;

  for (let i = 1; i <= 3; i += 1) {
    const na = Number(ma[i]);
    const nb = Number(mb[i]);
    if (na > nb) return 1;
    if (na < nb) return -1;
  }

  const preA = ma[4] || '';
  const preB = mb[4] || '';
  if (!preA && preB) return 1;
  if (preA && !preB) return -1;
  if (preA === preB) return 0;
  return preA > preB ? 1 : -1;
}

/**
 * Determine whether an installed extension has a newer version in the registry.
 */
export function isExtensionUpdateAvailable(ext, installedEntry) {
  if (!ext || !installedEntry || !installedEntry.installed) return false;
  if (!ext.version || !installedEntry.version) return false;
  return compareSemver(ext.version, installedEntry.version) > 0;
}

/**
 * Build default installed state map from a registry seed.
 */
export function createDefaultInstalledState(registry = OFFICIAL_EXTENSION_REGISTRY) {
  const result = {};
  const list = Array.isArray(registry?.extensions) ? registry.extensions : [];
  for (const ext of list) {
    if (ext && ext.defaultInstalled) {
      result[ext.id] = {
        installed: true,
        enabled: true,
        version: ext.version,
        installedAt: ext.updatedAt || '2026-12-22',
        source: ext.verified ? 'official' : 'local-dev',
        verified: Boolean(ext.verified),
      };
    }
  }
  return result;
}

/**
 * Merge locally installed / external extension metadata back into a refreshed remote
 * registry list so refreshing cloud sources never hides installed local `.afext` packages.
 */
export function mergeLocalInstalledIntoRegistry(
  remoteExtensions = [],
  previousRegistry = [],
  installedMap = {},
  registeredModules = []
) {
  const byId = new Map();
  for (const item of Array.isArray(remoteExtensions) ? remoteExtensions : []) {
    if (item && item.id) byId.set(item.id, item);
  }

  const prevById = new Map();
  for (const item of Array.isArray(previousRegistry) ? previousRegistry : []) {
    if (item && item.id) prevById.set(item.id, item);
  }

  const modById = new Map();
  for (const mod of Array.isArray(registeredModules) ? registeredModules : []) {
    if (mod?.manifest?.id) modById.set(mod.manifest.id, mod);
  }

  const safeMap = installedMap && typeof installedMap === 'object' ? installedMap : {};
  const today = new Date().toISOString().slice(0, 10);

  for (const [id, st] of Object.entries(safeMap)) {
    if (!id || !st || !st.installed || byId.has(id)) continue;
    const prevItem = prevById.get(id);
    const mod = modById.get(id);
    if (!prevItem && !mod?.manifest) continue;

    const base = prevItem || mod.manifest;
    const verified = Boolean(st.verified ?? prevItem?.verified ?? false);
    const unsigned = Boolean(st.unsigned ?? prevItem?.unsigned ?? !verified);
    byId.set(id, {
      ...base,
      id,
      version: base.version || st.version || '1.0.0',
      verified,
      unsigned,
      source: prevItem?.source || st.source || (verified ? 'official' : 'local-dev'),
      sizeLabel: prevItem?.sizeLabel || '本地包',
      updatedAt: prevItem?.updatedAt || today,
      description:
        prevItem?.description || mod?.manifest?.description || '外部已安装 .afext 扩展包',
    });
  }

  return Array.from(byId.values());
}

/**
 * Multi-dimensional pure filter for extension lists (installed view & store view).
 * @param {Array<object>} list
 * @param {{ query?: string, typeFilter?: string, statusFilter?: string, installedMap?: Record<string, object> }} options
 */
export function filterExtensions(
  list,
  { query = '', typeFilter = 'all', statusFilter = 'all', installedMap = {} } = {}
) {
  if (!Array.isArray(list)) return [];
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const normalizedType = typeof typeFilter === 'string' ? typeFilter.toLowerCase() : 'all';
  const normalizedStatus = typeof statusFilter === 'string' ? statusFilter.toLowerCase() : 'all';
  const safeMap = installedMap && typeof installedMap === 'object' ? installedMap : {};

  return list.filter((ext) => {
    if (!ext || typeof ext !== 'object') return false;

    if (normalizedType !== 'all' && ext.type !== normalizedType) {
      return false;
    }

    const state = safeMap[ext.id];
    const isInstalled = Boolean(state && state.installed);
    const isEnabled = isInstalled && state.enabled !== false;
    const hasUpdate = isExtensionUpdateAvailable(ext, state);

    if (normalizedStatus === 'installed' && !isInstalled) return false;
    if ((normalizedStatus === 'available' || normalizedStatus === 'not_installed') && isInstalled) {
      return false;
    }
    if ((normalizedStatus === 'updatable' || normalizedStatus === 'update') && !hasUpdate) {
      return false;
    }
    if (normalizedStatus === 'enabled' && !isEnabled) return false;
    if (normalizedStatus === 'disabled' && (!isInstalled || isEnabled)) return false;

    if (!normalizedQuery) return true;

    const searchParts = [
      ext.id,
      ext.name,
      ext.vendor,
      ext.vendorLabel,
      ext.category,
      ext.description,
      ext.author,
      ...(Array.isArray(ext.provides) ? ext.provides : []),
      ...(Array.isArray(ext.requires) ? ext.requires : []),
      ...(Array.isArray(ext.vidPidHints) ? ext.vidPidHints.map((h) => h?.label || '') : []),
    ];

    return searchParts.some(
      (part) => typeof part === 'string' && part.toLowerCase().includes(normalizedQuery)
    );
  });
}

function isLocalDevHostname(hostname) {
  if (!hostname) return false;
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
}

/**
 * Validate custom extension repository JSON URL.
 * Requires HTTPS for remote sources; allows HTTP only for localhost / 127.0.0.1 / ::1.
 */
export function validateCustomSourceUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, error: '请输入自定义仓库 JSON 地址' };
  }

  const trimmed = url.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: '仓库地址格式无效，请输入完整的 URL（例如 https://example.com/registry.json）' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: '仓库地址不允许包含内嵌账号密码凭据' };
  }

  const protocol = parsed.protocol.toLowerCase();
  const localDev = isLocalDevHostname(parsed.hostname);

  if (protocol === 'http:') {
    if (!localDev) {
      return {
        valid: false,
        error: '远程自定义仓库必须使用 HTTPS 加密协议（仅本地 localhost / 127.0.0.1 允许 HTTP 调试）',
      };
    }
  } else if (protocol !== 'https:') {
    return {
      valid: false,
      error: `不支持的协议类型 "${protocol}"，仅允许 HTTPS（或本地调试 HTTP）`,
    };
  }

  if (!parsed.hostname) {
    return { valid: false, error: '仓库地址缺少有效主机名' };
  }

  const warnings = [];
  if (localDev) {
    warnings.push('检测到本地开发源地址，请确保仅用于受控本机调试');
  }
  if (!parsed.pathname.toLowerCase().endsWith('.json')) {
    warnings.push('地址路径未以 .json 结尾，请确认服务端返回标准 registry.json 结构');
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    isLocalDev: localDev,
    warnings,
  };
}

/**
 * Validate a local developer extension manifest (JSON string or parsed object)
 * strictly against SDK v1 contract (EXTENSION_SDK_V1.md §2.2, §2.3, §3.3).
 */
export function validateLocalExtensionManifest(json) {
  const errors = [];
  const warnings = [];
  let data = json;

  if (typeof json === 'string') {
    const trimmed = json.trim();
    if (!trimmed) {
      return { valid: false, errors: ['清单内容为空，请提供有效的 manifest.json'], warnings, manifest: null };
    }
    try {
      data = JSON.parse(trimmed);
    } catch (err) {
      return {
        valid: false,
        errors: [`JSON 解析失败：${err?.message || '语法错误'}`],
        warnings,
        manifest: null,
      };
    }
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: ['manifest 必须为标准 JSON 对象'], warnings, manifest: null };
  }

  // type
  const extType = data.type;
  if (extType !== 'device' && extType !== 'feature') {
    errors.push('字段 type 必须为 "device" 或 "feature"');
  }

  // id
  if (typeof data.id !== 'string' || !data.id.trim()) {
    errors.push('缺少必填字段 id');
  } else if (extType === 'device' && !DEVICE_ID_REGEX.test(data.id)) {
    errors.push('设备插件 id 必须符合 ^[a-z0-9]+-(keyboard|mouse|pad|other)$ 命名规范');
  } else if (extType === 'feature' && !FEATURE_ID_REGEX.test(data.id)) {
    errors.push('功能插件 id 必须符合 ^[a-z0-9][a-z0-9-]{2,48}$ 命名规范');
  }

  // name
  if (typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('缺少必填字段 name');
  } else if (data.name.trim().length > 48) {
    errors.push('字段 name 长度不得超过 48 个字符');
  }

  // version
  if (typeof data.version !== 'string' || !SEMVER_REGEX.test(data.version.trim())) {
    errors.push('字段 version 必须为合法的 SemVer 版本号（如 "1.0.0"）');
  }

  // sdkApiVersion
  if (data.sdkApiVersion !== 1) {
    errors.push(`当前基座仅兼容 sdkApiVersion: 1（收到：${String(data.sdkApiVersion)}）`);
  }

  // entry
  const entryPath = data.entry === undefined ? './entry.mjs' : data.entry;
  if (typeof entryPath !== 'string' || !entryPath.trim()) {
    errors.push('字段 entry 必须为非空相对路径（推荐 "./entry.mjs"）');
  } else {
    const cleanEntry = entryPath.trim();
    if (
      cleanEntry.includes('..') ||
      cleanEntry.startsWith('/') ||
      /^[a-zA-Z]+:/.test(cleanEntry)
    ) {
      errors.push('字段 entry 禁止包含路径穿越或绝对/协议路径');
    } else if (cleanEntry.toLowerCase().endsWith('.node')) {
      errors.push('安全红线：SDK v1 严禁加载原生 .node 二进制模块');
    } else if (!cleanEntry.endsWith('.mjs') && !cleanEntry.endsWith('.js')) {
      errors.push('字段 entry 必须指向 .mjs 或 .js 标准 ESM 入口文件');
    }
  }

  if (data.nativeBinary || data.nativeModules) {
    errors.push('安全红线：SDK v1 禁止声明原生二进制模块');
  }

  // type-specific validation
  if (extType === 'device') {
    if (typeof data.vendor !== 'string' || !data.vendor.trim()) {
      errors.push('设备插件缺少必填字段 vendor');
    }
    if (!DEVICE_CATEGORIES.includes(data.category)) {
      errors.push(`设备插件 category 必须为 ${DEVICE_CATEGORIES.join(' / ')} 之一`);
    }
    if (data.supportMode !== undefined && !DEVICE_SUPPORT_MODES.includes(data.supportMode)) {
      errors.push(`设备插件 supportMode 必须为 ${DEVICE_SUPPORT_MODES.join(' / ')} 之一`);
    }
    const perms = Array.isArray(data.permissions) ? data.permissions : [];
    const hasNativeHidPerm = perms.includes('nativeHid');
    const hasNativeHidFilters = Array.isArray(data.nativeHidFilters) && data.nativeHidFilters.length > 0;
    const hasSerialFilters = perms.includes('webserial') && Array.isArray(data.serialFilters) && data.serialFilters.length > 0;
    const hasWebHidFilters = Array.isArray(data.hidFilters) && data.hidFilters.length > 0;

    if (data.nativeHidFilters !== undefined) {
      if (!Array.isArray(data.nativeHidFilters)) {
        errors.push('设备插件 nativeHidFilters 必须为数组');
      } else if (data.nativeHidFilters.length > 0 && !hasNativeHidPerm) {
        errors.push('声明 nativeHidFilters 时必须在 permissions 中显式包含 "nativeHid"');
      } else {
        data.nativeHidFilters.forEach((f, idx) => {
          if (!f || typeof f !== 'object' || Array.isArray(f)) {
            errors.push(`nativeHidFilters[${idx}] 必须为对象`);
            return;
          }
          if (typeof f.vendorId !== 'number' || !Number.isInteger(f.vendorId) || f.vendorId <= 0 || f.vendorId > 0xffff) {
            errors.push(`nativeHidFilters[${idx}] 缺少精确的整数 vendorId (0x0001..0xFFFF)`);
          }
          if (typeof f.productId !== 'number' || !Number.isInteger(f.productId) || f.productId <= 0 || f.productId > 0xffff) {
            errors.push(`nativeHidFilters[${idx}] 缺少精确的整数 productId (0x0001..0xFFFF)`);
          }
          if (f.usagePage !== undefined && (typeof f.usagePage !== 'number' || !Number.isInteger(f.usagePage) || f.usagePage < 0 || f.usagePage > 0xffff)) {
            errors.push(`nativeHidFilters[${idx}].usagePage 必须为 0x0000..0xFFFF 整数`);
          }
          if (f.usage !== undefined && (typeof f.usage !== 'number' || !Number.isInteger(f.usage) || f.usage < 0 || f.usage > 0xffff)) {
            errors.push(`nativeHidFilters[${idx}].usage 必须为 0x0000..0xFFFF 整数`);
          }
          if (f.interfaceNumber !== undefined && (typeof f.interfaceNumber !== 'number' || !Number.isInteger(f.interfaceNumber) || f.interfaceNumber < 0 || f.interfaceNumber > 255)) {
            errors.push(`nativeHidFilters[${idx}].interfaceNumber 必须为 0..255 整数`);
          }
        });
      }
    }

    if (hasNativeHidPerm && !hasNativeHidFilters) {
      errors.push('申请 nativeHid 权限的设备插件必须声明至少一条精确 VID:PID 的 nativeHidFilters 规则');
    }

    if (!hasWebHidFilters && !hasNativeHidFilters && !hasSerialFilters) {
      errors.push('设备插件必须声明至少一条有效的 hidFilters / nativeHidFilters / serialFilters 规则');
    } else if (hasWebHidFilters) {
      data.hidFilters.forEach((f, idx) => {
        if (!f || typeof f !== 'object' || typeof f.vendorId !== 'number' || !Number.isInteger(f.vendorId)) {
          errors.push(`hidFilters[${idx}] 缺少合法的数值型 vendorId`);
          return;
        }
        if (f.usagePage === 0x0001 && (f.usage === 0x0002 || f.usage === 0x0006)) {
          errors.push(`安全红线：hidFilters[${idx}] 禁止申请标准系统键鼠输入采集集合 (0x0001:0x0002 / 0x0006)`);
        }
      });
    }
  }

  // provides & requires
  const validateCapArray = (arr, fieldName) => {
    if (arr === undefined) return;
    if (!Array.isArray(arr)) {
      errors.push(`字段 ${fieldName} 必须为字符串数组`);
      return;
    }
    arr.forEach((cap, idx) => {
      if (typeof cap !== 'string' || !CAPABILITY_ID_REGEX.test(cap)) {
        errors.push(`${fieldName}[${idx}] 能力标识 "${String(cap)}" 不符合 cap:<namespace>.<name>@<major> 规范`);
      }
    });
  };
  validateCapArray(data.provides, 'provides');
  validateCapArray(data.requires, 'requires');

  if (extType === 'feature') {
    const hasRequires = Array.isArray(data.requires) && data.requires.length > 0;
    const hasTargets = Array.isArray(data.targetExtensions) && data.targetExtensions.length > 0;
    if (!hasRequires && !hasTargets) {
      warnings.push('功能插件未声明 requires 或 targetExtensions，将仅作为全局工具可见');
    }
  }

  // permissions
  if (data.permissions !== undefined) {
    if (!Array.isArray(data.permissions)) {
      errors.push('字段 permissions 必须为权限字符串数组');
    } else {
      data.permissions.forEach((perm) => {
        if (!ALLOWED_SDK_V1_PERMISSIONS.includes(perm)) {
          errors.push(`包含未受支持的权限声明："${String(perm)}"`);
        }
      });
    }
  } else {
    warnings.push('未显式声明 permissions，导入后将以最小空权限集合运行');
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, manifest: null };
  }

  const normalized = {
    id: data.id.trim(),
    type: extType,
    ...(extType === 'device'
      ? {
          supportMode: resolveDeviceSupportMode({
            ...data,
            type: 'device',
          }),
        }
      : {}),
    name: data.name.trim(),
    vendor: typeof data.vendor === 'string' && data.vendor.trim() ? data.vendor.trim() : 'local-dev',
    vendorLabel: typeof data.author === 'string' && data.author.trim() ? data.author.trim() : '本地开发源',
    category:
      extType === 'device'
        ? data.category
        : typeof data.category === 'string' && data.category.trim()
          ? data.category.trim()
          : 'custom',
    version: data.version.trim().replace(/^v/, ''),
    sdkApiVersion: 1,
    minHubVersion: typeof data.minHubVersion === 'string' ? data.minHubVersion.trim() : '1.3.0',
    entry: entryPath.trim(),
    description:
      typeof data.description === 'string' && data.description.trim()
        ? data.description.trim()
        : '通过本地开发包导入的未签名扩展模块',
    sizeLabel: typeof data.sizeLabel === 'string' && data.sizeLabel.trim() ? data.sizeLabel.trim() : '本地包',
    sha256: typeof data.sha256 === 'string' && data.sha256.trim() ? data.sha256.trim() : 'unsigned-local-dev',
    verified: false,
    unsigned: true,
    source: 'local-dev',
    updatedAt: new Date().toISOString().slice(0, 10),
    author: typeof data.author === 'string' && data.author.trim() ? data.author.trim() : 'Local Developer',
    license: typeof data.license === 'string' && data.license.trim() ? data.license.trim() : 'UNLICENSED',
    provides: Array.isArray(data.provides) ? [...data.provides] : [],
    requires: Array.isArray(data.requires) ? [...data.requires] : [],
    permissions: Array.isArray(data.permissions) ? [...data.permissions] : [],
    hidFilters: Array.isArray(data.hidFilters) ? data.hidFilters : [],
    nativeHidFilters: Array.isArray(data.nativeHidFilters) ? data.nativeHidFilters : [],
    vidPidHints: Array.isArray(data.vidPidHints)
      ? data.vidPidHints
      : Array.isArray(data.hidFilters) && data.hidFilters.length > 0
        ? data.hidFilters
            .filter((f) => typeof f.vendorId === 'number')
            .map((f) => ({
              vendorId: f.vendorId,
              productId: typeof f.productId === 'number' ? f.productId : 0,
              label: `VID 0x${f.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
            }))
        : Array.isArray(data.nativeHidFilters)
          ? data.nativeHidFilters
              .filter((f) => typeof f.vendorId === 'number')
              .map((f) => ({
                vendorId: f.vendorId,
                productId: typeof f.productId === 'number' ? f.productId : 0,
                label: `VID 0x${f.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
              }))
          : [],
    defaultInstalled: false,
  };

  if (Array.isArray(data.permissions) && data.permissions.includes('nativeHid')) {
    warnings.push(
      '该扩展申请了受控原生 HID 权限（nativeHid），仅限对其声明的精确 VID:PID 发送控制报文，禁止读取原始键鼠输入流'
    );
  }
  warnings.push('该扩展来自未签名本地开发源，未通过官方 Ed25519 公钥验签');

  return {
    valid: true,
    errors: [],
    warnings,
    manifest: normalized,
  };
}
