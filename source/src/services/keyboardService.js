import KeyboardSDK from '@sparklinkplayjoy/sdk-keyboard-v2';
import { resolveLayoutForProfile } from '../constants/keyboardLayouts.js';
import {
  analyzeDeviceCapabilities,
  DEVICE_PROFILES,
  RATE_HZ_TO_SDK,
  RATE_SDK_TO_HZ,
  SPARKLINK_DEVICE_LIST,
  SPARKLINK_HID_FILTERS,
  SPARKLINK_VIDS,
  SPARKLINK_PRIMARY_VIDS,
  SPARKLINK_USAGE_PAGE,
  SPARKLINK_USAGE,
  isOfficialSparklinkDevice,
  isSupportedSparklinkDevice,
  isExcludedDevice,
} from '../constants/deviceProfiles.js';
import { customDeviceRegistry } from './customDeviceRegistry.js';
import { cleanHardwareString, resolveHardwareNameOnly } from '../utils/deviceName.js';
import { hasVendorCollection, filterConnectableDevices } from '../utils/deviceFilter.js';

// 已知型号识别关键词（按优先级，越靠前越优先被自动选中）
const MODEL_KEYWORDS = [
  { keyword: 'SU66', profile: 'SU66' },
  { keyword: 'AE64', profile: 'AE64_MAX' },
  { keyword: 'AE61', profile: 'AE61_PRO' },
  { keyword: 'ES68', profile: 'ES68' },
  { keyword: '75', profile: 'SPARKLINK_75' },
  { keyword: '87', profile: 'SPARKLINK_87' },
  { keyword: '98', profile: 'SPARKLINK_98' },
  { keyword: '104', profile: 'SPARKLINK_104' },
  { keyword: 'SF60', profile: 'GENERIC_KEYBOARD' },
  { keyword: '61', profile: 'AE61_PRO' },
  { keyword: '60', profile: 'SPARKLINK_60' },
  { keyword: 'DV63', profile: 'DV63' },
];

// 纯数字型号词使用数字边界匹配，避免把 "G750"、"Mouse 6000" 等非目标设备误判为 75/60 配列
export function matchesModelKeyword(productName, keyword) {
  const upper = String(productName || '').toUpperCase();
  const kw = String(keyword || '').toUpperCase();
  if (!upper || !kw) return false;
  if (/^\d+$/.test(kw)) {
    return new RegExp(`(?<![0-9])${kw}(?![0-9])`).test(upper);
  }
  return upper.includes(kw);
}

/**
 * 校验是否为合法有效的星闪硬件出厂 SN 码
 * 门禁规则：读不出 SN 码（null/undefined/空/--/unknown）或 SN 全为 0（如 00000、00000000、0）的设备走不了星闪通讯，一律视为无效！
 */
export function isValidSparkLinkSN(sn) {
  if (!sn) return false;
  const str = String(sn).replace(/\0/g, '').trim();
  if (!str || str === '--' || str === 'unknown' || str === 'undefined' || str === '[未知/出厂未标定]') {
    return false;
  }
  // 全为 0 (例如 '0', '00000', '00000000' 等)
  if (/^0+$/.test(str)) {
    return false;
  }
  return str.length >= 3;
}

/**
 * 把 navigator.hid.getDevices() 的原始列表归一化为「一台物理设备一条记录」
 * 背景：一台 USB 复合键盘会暴露 MI_00 / MI_01 / MI_02 / MI_03 多个 HID 接口集合，
 *       WebHID 会把每个接口集合当成一台独立设备返回 → 首页出现 3~4 张重复卡片。
 *
 * ① 过滤：只保留驱动真正支持的星闪方案外设（剔除历史授权残留的其它品牌 / 其它型号）
 * ② 去重：按 vendorId:productId 合并，同一物理设备只留一条
 *        （保留接口集合最多的那条，便于后续 SDK 按 id 初始化）
 * ③ 补档：挂上 analyzeDeviceCapabilities 解出的档案（型号名 / 配列 / 回报率）
 * ④ 排序：已知型号（Su66 Max → AE64-MAX → AE61 → ES68）优先，其余按名称稳定排列
 */
export function normalizeDeviceList(rawList = [], allowAll = false, activeDevice = null) {
  const supported = (rawList || []).filter((d) => {
    if (!d) return false;
    // 0. 黑名单/误连设备坚决不放行 (如尼尼克斯 SN61，VID 0xCAFE = 51966)
    if (isExcludedDevice(d.vendorId, d.productId)) {
      return false;
    }

    // 1. 若是官方或主星闪方案设备，确认为键盘并放行
    if (isSupportedSparklinkDevice(d.vendorId, d.productId)) {
      return true;
    }

    // 2. 如果不需要枚举未录入设备，其它设备一律不放行
    if (!allowAll) {
      return false;
    }

    // 3. 在允许未录入设备时（添加设备页面手动拾取）：
    // 严格过滤非键盘设备！绝不能混入鼠标（如蜻蜓 Dragonfly）、耳机（iKF）、USB Hub、触控板（HIDI2C）等！
    const rawName = (d.productName || '').toLowerCase();
    const NON_KEYBOARD_WORDS = [
      'mouse', '鼠标', 'dragonfly',
      'headset', 'headphone', 'audio', 'sound', 'ikf', '耳机',
      'hub', '拓展坞', '集线器',
      'touchpad', 'trackpad', 'hidi2c', 'touch', '触控',
      'gamepad', 'controller', 'joystick', '手柄', '摇杆',
    ];
    if (NON_KEYBOARD_WORDS.some((w) => rawName.includes(w))) {
      return false;
    }

    // 检查是否有键盘接口集合 (usagePage === 1 && usage === 6) 或 厂商配置接口 (usagePage >= 0xff00)
    const collections = d.collections || [];
    if (collections.length > 0) {
      const hasKeyboardUsage = collections.some(
        (c) =>
          (c.usagePage === 1 && c.usage === 6) ||
          c.usagePage === SPARKLINK_USAGE_PAGE ||
          (c.usagePage >= 0xff00 && c.usagePage <= 0xffff)
      );
      const isOnlyMouseOrTouch = collections.every(
        (c) =>
          (c.usagePage === 1 && (c.usage === 1 || c.usage === 2)) ||
          c.usagePage === 0x0d ||
          c.usagePage === 0x0c
      );
      return hasKeyboardUsage && !isOnlyMouseOrTouch;
    }

    return false;
  });

  // ② 按 VID:PID 去重：绝对优先保留具有 0xffb0 (或 0xff00~0xffff) 官方配置通信协议集合且已打开的实例！
  const merged = new Map();
  supported.forEach((d) => {
    const key = `${d.vendorId}:${d.productId}`;
    const prev = merged.get(key);
    const hasVendor = hasVendorCollection(d);
    const prevHasVendor = hasVendorCollection(prev);

    if (!prev) {
      merged.set(key, d);
    } else if (hasVendor && !prevHasVendor) {
      merged.set(key, d);
    } else if (hasVendor === prevHasVendor && d.opened && !prev.opened) {
      merged.set(key, d);
    } else if (
      hasVendor === prevHasVendor &&
      Boolean(d.opened) === Boolean(prev.opened) &&
      (d.collections?.length || 0) > (prev.collections?.length || 0)
    ) {
      merged.set(key, d);
    }
  });

  // ③ 补档 + ④ 排序
  return [...merged.values()]
    .map((d) => {
      const rawName = cleanHardwareString(d.productName);
      const profile = analyzeDeviceCapabilities({
        vendorId: d.vendorId,
        productId: d.productId,
        productName: rawName,
      });
      const priority = MODEL_KEYWORDS.findIndex(({ keyword }) =>
        matchesModelKeyword(rawName, keyword)
      );
      const isOfficial = isOfficialSparklinkDevice(d.vendorId, d.productId);
      const isPrimary = SPARKLINK_PRIMARY_VIDS.includes(d.vendorId);
      const hexVid = '0x' + (d.vendorId || 0).toString(16).toUpperCase();
      const hexPid = '0x' + (d.productId || 0).toString(16).toUpperCase();

      const isConnected = !!(activeDevice && d.vendorId === activeDevice.vendorId && d.productId === activeDevice.productId);

      return {
        // 供 React key / 选中比对使用的稳定标识
        id: `${d.vendorId}:${d.productId}`,
        // 原始 HIDDevice 引用（需要真机 init 时可直接透传给 SDK 前做兜底）
        hidDevice: d,
        vendorId: d.vendorId,
        productId: d.productId,
        usbProductName: rawName,
        hardwareName: rawName,
        hasVendorInterface: hasVendorCollection(d),
        productName: rawName || (isOfficial || isPrimary ? profile.name : `未录入键盘 (${hexVid}:${hexPid})`),
        displayName: rawName || (isOfficial || isPrimary ? profile.name : `未录入键盘 (${hexVid})`),
        profile,
        isOfficial,
        isSupported: isSupportedSparklinkDevice(d.vendorId, d.productId),
        maxRate: profile.maxPollingRate || 8000,
        layoutName: isOfficial || isPrimary ? (profile.layoutName || '标准配列') : '未录入',
        connectionLabel: profile.connectionLabel || 'USB 极速有线',
        interfaceCount: d.collections?.length || 0,
        opened: !!d.opened,
        connected: isConnected,
        _sortWeight: priority < 0 ? MODEL_KEYWORDS.length : priority,
      };
    })
    .sort((a, b) => a._sortWeight - b._sortWeight || a.displayName.localeCompare(b.displayName))
    .map(({ _sortWeight, ...rest }) => rest);
}

export const DEFAULT_KEYBOARD_CONFIG = {
  vendorId: 0x1ca6,
  productId: 0x3009,
  usagePage: 0xffb0,
  usage: 0x01,
};

// 向后兼容保留（不再作为默认回退设备）
export const DV63_CONFIG = {
  vendorId: 0x1ca6,
  productId: 0x7a02,
  usagePage: 0xffb0,
  usage: 0x01,
};

// 依据硬件描述符识别已知型号，未知设备回落通用档案
function identifyProfile(descriptor = {}) {
  const productName = descriptor.productName || '';
  for (const { keyword, profile } of MODEL_KEYWORDS) {
    if (matchesModelKeyword(productName, keyword)) return profile;
  }
  return 'GENERIC_KEYBOARD';
}

class KeyboardService {
  constructor() {
    this.sdk = null;
    this.device = null;
    this.connected = false;
    this.deviceInfo = null;
    this.deviceProfile = { ...DEVICE_PROFILES.GENERIC_KEYBOARD };
    this.listeners = new Set();
    this._cachedWinKeyPos = null;
    this._winLockState = false;
    this._isHardwareWinLock = false;
    // 隐藏式防误触死区保底（mm）：开启稳定性模式时设为 0.10，UI 仍显示用户设置的逻辑死区（如 0.00mm），仅在底层下发硬件时按 max(逻辑死区, floor) 兜底
    this._hiddenDeadzoneFloor = 0;
    // RT 稳定性复合保护档位（1~15 级软件映射：不篡改面板显示，仅在下发硬件时套用死区/RT 灵敏度下限）
    this._rtStabilityProfile = null;
    // 校准态与会话锁
    this._calibrationActive = false;
    this._calibrationEnding = false;
    this._calibrationEndingPromise = null;
    this._calibrationTransitioning = false;
    // 灯光分区合并落盘定时器（防抖，杜绝拖拽滑块时的 Flash Storm）
    this._lightingSaveTimer = null;
    // 性能参数写入串行锁（Promise 链，避免多批次并发交错读写同一坐标）
    this._perfWriteChain = null;
    this.isConnecting = false;
    this._isPerformingConnect = false;
    this.isResettingRate = false;
    this._disconnectEpoch = 0;
    this._lastScanDeferred = false;
    this._activeConnectPromise = null;
    this._activeConnectEpoch = null;
    this._activeClosePromise = null;
    this._connectableScanPromise = null;
    this._pendingAutoConnectTimers = new Map();
  }

  // 初始化 SDK 实例 (注册官方全量 637 个 VID:PID 描述符，覆盖 20 家厂商全部星闪方案外设)
  initSDK(forceNew = false) {
    if (!this.sdk || forceNew) {
      if (this.sdk) {
        try {
          this.sdk.closeDevice?.().catch(() => {});
        } catch (e) {}
      }
      try {
        this.sdk = new KeyboardSDK({
          configs: SPARKLINK_DEVICE_LIST.map((d) => ({
            vendorId: d.vendorId,
            productId: d.productId,
            usagePage: d.usagePage,
            usage: d.usage,
          })),
          usage: [SPARKLINK_USAGE, 0x01, 0x06],
          usagePage: [SPARKLINK_USAGE_PAGE, 0xffb0, 0xffa0, 0xff00, 65456, 1],
        });

        // 核心修复：官方 SDK hidService.reconnection 存在严重缺陷
        // 官方代码仅在 isUpgrading 为 true 时才更新 this.device，普通热插拔/回报率重置时 this.device 保持旧的已关闭句柄，
        // 导致后续 .open() 报错且永远无法自愈重连。此处劫持修复，确保 this.device 始终更新为新接入的 WebHID 句柄，
        // 并增加空指针与热拔断连竞态防护，避免 100ms 等待期间断开导致 this.device 为 null 抛出 TypeError
        if (this.sdk.deviceBase?.hidService) {
          const hidService = this.sdk.deviceBase.hidService;
          const origReconnection = hidService.reconnection;
          const kbdService = this;
          hidService.reconnection = async function(device, id, isUpgrading) {
            if (!device || (!device.id && !id)) {
              return false;
            }
            const startEpoch = kbdService._disconnectEpoch;
            if (typeof navigator !== 'undefined' && navigator.hid?.getDevices) {
              try {
                const currentDevices = await navigator.hid.getDevices();
                const stillConnected = Array.isArray(currentDevices) && currentDevices.some((d) =>
                  d === device ||
                  (device.id && d.id && d.id === device.id) ||
                  (d.vendorId === device.vendorId && d.productId === device.productId)
                );
                if (!stillConnected || kbdService._disconnectEpoch !== startEpoch) {
                  return false;
                }
              } catch (e) {}
            }
            console.log('[SparkLink HID] 拦截并修复 SDK hidService.reconnection: 强制更新 this.device 实例');
            this.device = device;
            this._wrappedReconnectingDevice = device;
            this._wrappedReconnectAborted = false;
            try {
              const result = await origReconnection.call(this, device, id, true);
              if (kbdService._disconnectEpoch !== startEpoch || this._wrappedReconnectAborted) {
                if (this.device === device) {
                  try {
                    await this.closeDevice();
                  } catch (e) {}
                  if (this.device === device) {
                    this.isReconnecting = false;
                    this.isInputReportListenerSetup = false;
                    if (this.inputReportManager) {
                      try { this.inputReportManager.clear(); } catch (e) {}
                      this.inputReportManager = null;
                    }
                    this.device = null;
                    this.hidDevices = {};
                  }
                }
                return false;
              }
              return result;
            } finally {
              if (this._wrappedReconnectingDevice === device) {
                this._wrappedReconnectingDevice = null;
                this._wrappedReconnectAborted = false;
              }
            }
          };
        }

        // 监听系统插拔事件
        this.sdk.on('usbChange', (data) => {
          console.log('[SparkLink HID] USB 插拔事件:', data);
          const eventDev = data?.device?.data || data?.device;
          if (data.type === 'disconnect') {
            this._clearPendingAutoConnectTimers(eventDev);
            const hs = this.sdk?.deviceBase?.hidService;
            if (
              hs?._wrappedReconnectingDevice &&
              (!eventDev ||
                hs._wrappedReconnectingDevice === eventDev ||
                (eventDev.id && hs._wrappedReconnectingDevice.id === eventDev.id) ||
                (eventDev.vendorId === hs._wrappedReconnectingDevice.vendorId &&
                  eventDev.productId === hs._wrappedReconnectingDevice.productId))
            ) {
              hs._wrappedReconnectAborted = true;
            }
            if (
              !eventDev ||
              !this.device ||
              eventDev === this.device ||
              (eventDev.vendorId === this.device.vendorId && eventDev.productId === this.device.productId)
            ) {
              this._resetDeviceHandle();
              this.emitChange();
            }
          } else if (data.type === 'connect') {
            // GAP-1: 仅对受支持的星闪设备响应 usbChange connect，防止鼠标/未知VID外设旁路触发自动连接
            if (
              !this.isResettingRate &&
              eventDev &&
              isSupportedSparklinkDevice(eventDev.vendorId, eventDev.productId)
            ) {
              this.autoConnect();
            }
          }
        });

        // 双层保底：直接监听原生 navigator.hid 设备插拔事件
        if (typeof navigator !== 'undefined' && navigator.hid && !this._hasRegisteredHidListeners) {
          this._hasRegisteredHidListeners = true;
          navigator.hid.addEventListener('connect', (e) => {
            console.log('[SparkLink HID] 侦听到原生 WebHID connect 事件:', e.device?.productName);
            // GAP-1: 只有受支持的星闪设备才触发自动连接，防止鼠标/未知VID设备劫持会话
            if (!this.isResettingRate && e.device &&
                isSupportedSparklinkDevice(e.device.vendorId, e.device.productId)) {
              const dev = e.device;
              const scheduledEpoch = this._disconnectEpoch;
              const timerId = setTimeout(async () => {
                this._pendingAutoConnectTimers.delete(timerId);
                if (this.isResettingRate || this._disconnectEpoch !== scheduledEpoch || !dev) {
                  return;
                }
                try {
                  if (typeof navigator !== 'undefined' && navigator.hid?.getDevices) {
                    const currentDevices = await navigator.hid.getDevices();
                    const stillPresent = Array.isArray(currentDevices) && currentDevices.some((d) =>
                      d === dev ||
                      (dev.id && d.id && d.id === dev.id) ||
                      (d.vendorId === dev.vendorId && d.productId === dev.productId)
                    );
                    if (!stillPresent || this._disconnectEpoch !== scheduledEpoch) {
                      return;
                    }
                  }
                  await this.autoConnect(dev);
                } catch (err) {}
              }, 150);
              this._pendingAutoConnectTimers.set(timerId, { device: dev, epoch: scheduledEpoch });
            }
          });
          navigator.hid.addEventListener('disconnect', (e) => {
            console.log('[SparkLink HID] 侦听到原生 WebHID disconnect 事件:', e.device?.productName);
            this._clearPendingAutoConnectTimers(e?.device);
            const hs = this.sdk?.deviceBase?.hidService;
            if (
              hs?._wrappedReconnectingDevice &&
              (!e?.device ||
                hs._wrappedReconnectingDevice === e.device ||
                (e.device.id && hs._wrappedReconnectingDevice.id === e.device.id) ||
                (e.device.vendorId === hs._wrappedReconnectingDevice.vendorId &&
                  e.device.productId === hs._wrappedReconnectingDevice.productId))
            ) {
              hs._wrappedReconnectAborted = true;
            }
            if (this.device && (this.device === e.device || (this.device.vendorId === e.device?.vendorId && this.device.productId === e.device?.productId))) {
              this._resetDeviceHandle();
              this.emitChange();
            } else if (!this.device) {
              this._resetDeviceHandle();
            }
          });
        }
      } catch (err) {
        console.warn('SDK 初始化提示 (可能在非 WebHID 环境):', err);
      }
    }
    return this.sdk;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emitChange() {
    this.listeners.forEach((fn) =>
      fn({
        connected: this.connected,
        device: this.device,
        info: this.deviceInfo,
        profile: this.deviceProfile,
        deviceFeatures: this.deviceFeatures,
        deviceProtocol: this.deviceProtocol,
        deviceList: this.discoveredDevices || [],
      })
    );
  }

  // 枚举所有已授权的官方星闪外设与自定义PCB (主页多设备平铺或添加设备弹窗用)
  // 一台物理键盘的多个 HID 接口集合会被 WebHID 拆成多条，这里统一归一化为一台设备一条
  async listAuthorizedDevices(allowAll = false) {
    try {
      if (typeof navigator === 'undefined' || !navigator.hid) return [];
      const all = await navigator.hid.getDevices();
      const list = normalizeDeviceList(all, allowAll, this.connected ? this.device : null);
      console.log(
        `[SparkLink HID] 授权设备枚举 (allowAll=${allowAll}): 原始 ${all.length} 条 → 归一化 ${list.length} 台`,
        list.map((d) => `${d.displayName} (0x${d.vendorId.toString(16)}:0x${d.productId.toString(16)})`)
      );
      return list;
    } catch (e) {
      console.warn('枚举已授权设备失败:', e);
      return [];
    }
  }

  // 仅枚举当前真实可连接且可配置的星闪设备（通过原始 WebHID getDeviceInfo 探针验证在线与有效 SN，不污染全局 SDK 单例）
  async listConnectableDevices() {
    if (this._connectableScanPromise) {
      return await this._connectableScanPromise;
    }
    const pendingClose = this._activeClosePromise;
    const pendingConnect = this._activeConnectPromise;
    let scanDeferred = false;
    const scanPromise = (async () => {
      try {
        if (pendingClose) {
          await pendingClose.catch(() => {});
        }
        if (pendingConnect) {
          await pendingConnect.catch(() => {});
        }
        if (typeof navigator === 'undefined' || !navigator.hid) {
          this._lastScanDeferred = false;
          return [];
        }
        const all = await navigator.hid.getDevices();
        const normalized = normalizeDeviceList(all, false, this.connected ? this.device : null);
        const connectableList = await filterConnectableDevices(normalized, {
          activeContext: {
            connected: this.connected,
            device: this.device,
            deviceInfo: this.deviceInfo,
          },
          isBusy: Boolean(
            this._isPerformingConnect ||
            this.isResettingRate ||
            (this.connected && this._calibrationActive)
          ),
          onDeferred: () => {
            scanDeferred = true;
          },
        });
        this._lastScanDeferred = scanDeferred;
        console.log(
          `[SparkLink HID] 可连接设备筛选: 归一化 ${normalized.length} 台 → 真实可连接 ${connectableList.length} 台`,
          connectableList.map((d) => `${d.hardwareName || d.displayName} (0x${d.vendorId.toString(16)}:0x${d.productId.toString(16)})`)
        );
        return connectableList;
      } catch (e) {
        this._lastScanDeferred = false;
        console.warn('筛选真实可连接设备失败:', e);
        return [];
      }
    })();
    this._connectableScanPromise = scanPromise;
    try {
      return await scanPromise;
    } finally {
      if (this._connectableScanPromise === scanPromise) {
        this._connectableScanPromise = null;
      }
    }
  }

  // 清理待执行的自动连接防抖定时器（拔出或主动断开时阻止陈旧句柄触发连接）
  _clearPendingAutoConnectTimers(targetDevice = null) {
    if (!this._pendingAutoConnectTimers) return;
    for (const [timerId, entry] of this._pendingAutoConnectTimers.entries()) {
      const dev = entry?.device;
      const matches =
        !targetDevice ||
        !dev ||
        dev === targetDevice ||
        (dev.id && targetDevice.id && dev.id === targetDevice.id) ||
        (dev.vendorId != null &&
          targetDevice.vendorId != null &&
          dev.vendorId === targetDevice.vendorId &&
          dev.productId === targetDevice.productId);
      if (matches) {
        clearTimeout(timerId);
        this._pendingAutoConnectTimers.delete(timerId);
      }
    }
  }

  // 彻底排空与重置 SDK 内部指令队列，防止硬件掉电/重启时产生死锁毒包
  // 严禁在此处清除 hs.device 或 hs.hidDevices，否则将彻底摧毁握手与通信会话
  _clearAllSdkQueues() {
    try {
      if (this.sdk?.deviceBase) {
        this.sdk.deviceBase.globalCommandQueue = {};
        this.sdk.deviceBase.globalCommandQueueMultiple = {};
        if (this.sdk.deviceBase.commandQueueWrapper) {
          this.sdk.deviceBase.commandQueueWrapper.commandQueue = [];
          this.sdk.deviceBase.commandQueueWrapper.isFlushing = false;
        }
        if (this.sdk.deviceBase.commandQueueWrapperMultiple) {
          this.sdk.deviceBase.commandQueueWrapperMultiple.commandQueue = [];
          this.sdk.deviceBase.commandQueueWrapperMultiple.isFlushing = false;
        }
      }
      if (this.sdk?.deviceBase?.hidService) {
        const hs = this.sdk.deviceBase.hidService;
        if (!hs._wrappedReconnectingDevice) {
          hs.isReconnecting = false;
        }
        if (hs.inputReportManager?.clear) {
          try { hs.inputReportManager.clear(); } catch (e) {}
        }
      }
    } catch (e) {
      console.warn('[SparkLink HID] 清理 SDK 队列异常:', e);
    }
  }

  // 物理拔出或主动断开时的重置流程
  _resetDeviceHandle({ bumpEpoch = true } = {}) {
    if (bumpEpoch) {
      this._disconnectEpoch += 1;
    }
    this._clearPendingAutoConnectTimers();
    this.connected = false;
    this.device = null;
    this.deviceInfo = null;
    this._cachedWinKeyPos = null;
    this._isHardwareWinLock = false;
    this._calibrationActive = false;
    this._calibrationEnding = false;
    this._calibrationEndingPromise = null;
    this._calibrationTransitioning = false;
    this._clearAllSdkQueues();
    if (this.sdk?.deviceBase?.hidService) {
      const hs = this.sdk.deviceBase.hidService;
      if (hs._wrappedReconnectingDevice) {
        hs._wrappedReconnectAborted = true;
      } else {
        hs.isReconnecting = false;
        hs.device = null;
      }
      hs.isInputReportListenerSetup = false;
      if (hs.inputReportManager) {
        try { hs.inputReportManager.clear(); } catch (e) {}
        hs.inputReportManager = null;
      }
      hs.hidDevices = {};
    }
  }

  _isSameConnectedTarget(target) {
    if (!this.connected || !this.device?.opened) return false;
    if (!target) return true;
    const rawTarget = target.hidDevice || target.data || target;
    if (rawTarget === this.device) return true;
    if (
      rawTarget.vendorId != null &&
      rawTarget.productId != null &&
      rawTarget.vendorId === this.device.vendorId &&
      rawTarget.productId === this.device.productId
    ) {
      return true;
    }
    return false;
  }

  // 尝试连接并握手 (可传入指定的 HIDDevice 以连接多设备中的某一台)
  async autoConnect(preferredDevice = null, allowDuringReset = false) {
    // 互斥锁：如果正在回报率重置中 (且非自愈序列显式调用)，直接跳过
    if (this.isResettingRate && !allowDuringReset) return false;

    // 若已经处于连接状态且物理句柄有效，且目标一致（或未指定目标），直接复用当前连接
    if (this._isSameConnectedTarget(preferredDevice)) {
      return true;
    }

    // 非指定目标设备时，若已有未失效的握手在队列/执行中，复用该连接 Promise 避免重复排队
    if (
      !preferredDevice &&
      this._activeConnectPromise &&
      !this._activeClosePromise &&
      this._activeConnectEpoch === this._disconnectEpoch
    ) {
      return await this._activeConnectPromise;
    }

    const prevClose = this._activeClosePromise;
    const prevConnect = this._activeConnectPromise;
    const pendingScan = this._connectableScanPromise;
    const startEpoch = this._disconnectEpoch;

    this.isConnecting = true;
    const runPromise = (async () => {
      if (prevClose) {
        await prevClose.catch(() => {});
      }
      if (prevConnect) {
        await prevConnect.catch(() => {});
      }
      if (pendingScan) {
        await pendingScan.catch(() => {});
      }
      if (this.isResettingRate && !allowDuringReset) {
        return false;
      }
      if (this._disconnectEpoch !== startEpoch) {
        return false;
      }
      if (this._isSameConnectedTarget(preferredDevice)) {
        return true;
      }
      return await this._performAutoConnect(preferredDevice, startEpoch);
    })();
    this._activeConnectPromise = runPromise;
    this._activeConnectEpoch = startEpoch;
    try {
      return await runPromise;
    } finally {
      if (this._activeConnectPromise === runPromise) {
        this._activeConnectPromise = null;
        this._activeConnectEpoch = null;
        this.isConnecting = false;
      }
    }
  }

  async _performAutoConnect(preferredDevice = null, startEpoch = this._disconnectEpoch) {
    this._isPerformingConnect = true;
    const isStale = () => this._disconnectEpoch !== startEpoch;
    let openedDev = null;
    try {
      this.initSDK();
      if (!this.sdk || isStale()) return false;

      // 握手前排空残留队列，保证当前指令通道处于最纯净状态
      this._clearAllSdkQueues();

      // 1. 获取授权设备列表 (直接穿透读取 navigator.hid.getDevices())
      let devices = [];
      if (navigator.hid) {
        try {
          devices = await navigator.hid.getDevices();
        } catch (e) {
          console.warn('[SparkLink HID] navigator.hid.getDevices 异常:', e);
        }
      }
      if (isStale()) return false;
      if (!devices || devices.length === 0) {
        try {
          devices = await this.sdk.getDevices();
        } catch (err) {
          console.warn('[SparkLink HID] sdk.getDevices 异常，降级直取 navigator.hid:', err);
        }
      }
      if (isStale()) return false;
      this.discoveredDevices = (devices || []).filter(d => !isExcludedDevice(d.vendorId, d.productId));
      devices = this.discoveredDevices;
      console.log('[SparkLink HID] 扫描到的设备列表 (已排除黑名单):', devices);

      if (!devices || devices.length === 0) {
        console.log('[SparkLink HID] 当前未检测到已授权的 WebHID 外设');
        return false;
      }

      const isVendorCollection = (c) =>
        c.usagePage === SPARKLINK_USAGE_PAGE || (c.usagePage >= 0xff00 && c.usagePage <= 0xffff);
      const hasVendorCollection = (d) =>
        d.collections?.some(isVendorCollection);

      // 优先从具有 0xffb0 / 0xff00~0xffff 厂商通信集合的设备列表中筛选
      const vendorCandidates = devices.filter(hasVendorCollection);
      const candidates = vendorCandidates.length > 0 ? vendorCandidates : devices;

      // 按优先级收集所有唯一的候选外设
      const candidateMap = new Map();
      const addCandidate = (d) => {
        if (!d) return;
        const key = `${d.vendorId}_${d.productId}`;
        if (!candidateMap.has(key)) {
          candidateMap.set(key, d);
        }
      };

      // 0) 用户指定或主页点击的设备优先
      if (preferredDevice) {
        const pVid = preferredDevice.vendorId;
        const pPid = preferredDevice.productId;
        const matched = candidates.find((d) => pVid && pPid && d.vendorId === pVid && d.productId === pPid) ||
          devices.find((d) => pVid && pPid && d.vendorId === pVid && d.productId === pPid) ||
          candidates.find((d) => preferredDevice.id && d.id === preferredDevice.id);
        if (matched) addCandidate(matched);
      }

      // 1) 优先匹配知名型号关键词 (Su66, AE64, AE61, ES68 等) — GAP-1: 必须同时满足星闪支持白名单
      candidates.forEach((d) => {
        if (
          isSupportedSparklinkDevice(d.vendorId, d.productId) &&
          MODEL_KEYWORDS.some(({ keyword }) => matchesModelKeyword(d.productName, keyword))
        ) {
          addCandidate(d);
        }
      });
      devices.forEach((d) => {
        if (
          isSupportedSparklinkDevice(d.vendorId, d.productId) &&
          MODEL_KEYWORDS.some(({ keyword }) => matchesModelKeyword(d.productName, keyword))
        ) {
          addCandidate(d);
        }
      });

      // 2) 官方星闪数据库精确 VID:PID 匹配
      candidates.forEach((d) => {
        if (
          isSupportedSparklinkDevice(d.vendorId, d.productId) &&
          isOfficialSparklinkDevice(d.vendorId, d.productId)
        ) {
          addCandidate(d);
        }
      });

      // 3) 官方 VID 匹配 — GAP-1: 仅限受支持的星闪设备，防止历史授权/非键盘外设误入
      candidates.forEach((d) => {
        if (
          isSupportedSparklinkDevice(d.vendorId, d.productId) &&
          SPARKLINK_VIDS.includes(d.vendorId)
        ) {
          addCandidate(d);
        }
      });

      // 4) 其余候选设备 — GAP-1: 只纳入受支持的星闪设备，防止 0xFFB0 鼠标等非支持设备混入
      candidates.forEach((d) => {
        if (isSupportedSparklinkDevice(d.vendorId, d.productId)) addCandidate(d);
      });
      devices.forEach((d) => {
        if (isSupportedSparklinkDevice(d.vendorId, d.productId)) addCandidate(d);
      });

      const targetCandidates = Array.from(candidateMap.values());
      console.log(`[SparkLink HID] 待评估候选设备队列 (${targetCandidates.length} 台):`, targetCandidates.map(d => `${d.productName || '未知'} (0x${d.vendorId?.toString(16)}:0x${d.productId?.toString(16)})`));

      const safeQuery = async (fn, timeoutMs = 1200) => {
        try {
          return await Promise.race([
            fn(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
          ]);
        } catch (e) {
          return null;
        }
      };

      let connectedDev = null;

      for (const targetDevice of targetCandidates) {
        const vid = targetDevice.vendorId;
        const pid = targetDevice.productId;
        // 提取该物理外设暴露出的所有 HID 接口集合
        const matchingInterfaces = devices.filter((d) => d.vendorId === vid && d.productId === pid);

        // 关键排序：将 0xffb0 / 0xff00~0xffff 厂商通信集合排在最前，避免误选 Windows 独占锁定的标准键盘集合 (UsagePage 1 / Usage 6)
        const sortedInterfaces = [...matchingInterfaces].sort((a, b) => {
          const aV = hasVendorCollection(a) ? 1 : 0;
          const bV = hasVendorCollection(b) ? 1 : 0;
          return bV - aV;
        });

        // 逐个尝试打开底层句柄，直至找到 Windows 允许通信的 WebHID 物理接口
        let rawDev = sortedInterfaces[0] || targetDevice.data || targetDevice;
        let openSuccess = false;
        for (const cand of sortedInterfaces) {
          if (isStale()) break;
          try {
            if (!cand.opened) {
              await cand.open();
              openedDev = cand;
            }
            rawDev = cand;
            openSuccess = true;
            console.log('[SparkLink HID] 成功打开目标设备 WebHID 物理句柄:', cand.productName, cand.collections);
            break;
          } catch (openErr) {
            console.warn('[SparkLink HID] 当前接口句柄打开受限 (系统独占)，尝试下一集合:', openErr);
          }
        }

        if (isStale()) {
          if (openedDev && openedDev.opened && typeof openedDev.close === 'function') {
            await openedDev.close().catch(() => {});
          }
          this._resetDeviceHandle({ bumpEpoch: false });
          return false;
        }

        if (!openSuccess && !rawDev.opened) {
          continue;
        }

        // 同步注册至 SDK 内部 hidService，保持句柄单例与映射完整
        if (this.sdk?.deviceBase?.hidService) {
          const hs = this.sdk.deviceBase.hidService;
          const devId = targetDevice.id || rawDev.id || `dev_${rawDev.vendorId}_${rawDev.productId}`;
          targetDevice.id = devId;
          rawDev.id = devId;

          const vendorCol = rawDev.collections?.find(isVendorCollection);
          hs.hidDevices[devId] = {
            data: rawDev,
            id: devId,
            usage: hs.usage?.[0] || SPARKLINK_USAGE,
            usagePage: vendorCol?.usagePage || rawDev.collections?.[0]?.usagePage || SPARKLINK_USAGE_PAGE,
            vendorId: rawDev.vendorId,
            productId: rawDev.productId,
            productName: rawDev.productName || '',
            collections: rawDev.collections,
          };
          hs.device = rawDev;
        }

        console.log('[SparkLink HID] 正在初始化与握手设备 ID:', targetDevice.id, rawDev.productName);

        try {
          await this.sdk.init(targetDevice.id);
        } catch (initErr) {
          console.warn('[SparkLink HID] sdk.init 执行捕获:', initErr);
        }

        if (isStale()) {
          if (openedDev && openedDev.opened && typeof openedDev.close === 'function') {
            await openedDev.close().catch(() => {});
          }
          this._resetDeviceHandle({ bumpEpoch: false });
          return false;
        }

        // 严格物理校验：只有底层 HID 句柄真正成功 opened，才继续验证
        const hsDev = this.sdk?.deviceBase?.hidService?.device;
        const isOpened = !!(rawDev.opened || hsDev?.opened);
        if (!isOpened) {
          console.warn('[SparkLink HID] 设备物理句柄打开失败 (opened=false)，尝试下一个候选设备');
          continue;
        }

        // 核心出厂 SN 码与星闪通讯凭证验证门禁：
        // 读不出 SN 码或 SN 为 00000 的设备，走不了星闪通讯，坚决不显示已连接！
        const info = await safeQuery(async () => {
          if (typeof this.sdk.getDevicesInfo === 'function') {
            return await this.sdk.getDevicesInfo();
          } else if (typeof this.sdk.getDeviceInfo === 'function') {
            return await this.sdk.getDeviceInfo();
          }
          return null;
        }, 1200);

        if (isStale()) {
          if (openedDev && openedDev.opened && typeof openedDev.close === 'function') {
            await openedDev.close().catch(() => {});
          }
          this._resetDeviceHandle({ bumpEpoch: false });
          return false;
        }

        const chipUsbName = (targetDevice.productName || rawDev.productName || '').replace(/\0/g, '').trim();
        const candidateSn = (info?.sn || rawDev.serialNumber || targetDevice.serialNumber || '').replace(/\0/g, '').trim();

        if (!isValidSparkLinkSN(candidateSn)) {
          console.warn(`[SparkLink HID] 设备 ${chipUsbName || '未知外设'} (VID:0x${vid.toString(16)}, PID:0x${pid.toString(16)}) 读不出 SN 码或 SN 为 00000 (当前读数: "${candidateSn}")，无法执行星闪通讯，放弃连接`);
          // 关键：必须主动关闭刚才 open 的句柄，否则句柄与 Windows HID 独占锁会持续泄漏，
          // 反复自动重连后会出现“设备管理器正常但驱动再也连不上”的假死状态
          try {
            if (rawDev && rawDev.opened && typeof rawDev.close === 'function') {
              await rawDev.close();
            }
          } catch (closeErr) {
            console.warn('[SparkLink HID] 关闭非星闪设备句柄失败:', closeErr);
          }
          openedDev = null;
          this._resetDeviceHandle({ bumpEpoch: false });
          continue;
        }

        // 成功通过 SN 凭证校验，正式确认连接该星闪外设！
        this.device = rawDev;
        this.connected = true;

        const resolvedHwName = resolveHardwareNameOnly({
          hardwareInfo: info,
          hidDevice: rawDev,
        }) || chipUsbName || '';

        this.deviceInfo = {
          ...(info || {}),
          name: resolvedHwName,
          model: cleanHardwareString(info?.model) || resolvedHwName,
          productName: chipUsbName || resolvedHwName,
          sn: candidateSn,
        };
        this.deviceProfile = analyzeDeviceCapabilities({
          vendorId: targetDevice.vendorId,
          productId: targetDevice.productId,
          productName: chipUsbName || targetDevice.productName || '',
        });

        console.log('[SparkLink HID] 成功校验星闪通信凭证与出厂 SN 码，正式连接设备:', this.deviceInfo);
        this.emitChange();

        connectedDev = targetDevice;

        // 异步后台静默回读芯片其余特性 (features, protocol, rates, axes, usbRes, etc.)
        (async () => {
          try {
            if (isStale()) return;
            // 2. 读取硬件功能特性 (轴体/磁轴/连接方式/灯光等)
            const features = await safeQuery(async () => {
              if (typeof this.sdk.getDeviceFeature === 'function') {
                return await this.sdk.getDeviceFeature();
              }
              return null;
            }, 800);
            if (isStale()) return;
            if (features) {
              this.deviceFeatures = features;
              console.log('[SparkLink HID] 成功读取键盘硬件特性:', this.deviceFeatures);
            }

            // 3. 读取设备协议版本
            const protocol = await safeQuery(async () => {
              if (typeof this.sdk.getDeviceProtocol === 'function') {
                return await this.sdk.getDeviceProtocol();
              }
              return null;
            }, 800);
            if (isStale()) return;
            if (protocol) {
              this.deviceProtocol = protocol;
            }

            // 4. 动态分析设备能力：读取硬件支持的回报率列表
            const rateRes = await safeQuery(async () => {
              if (typeof this.sdk.getRateOfReturnList === 'function') {
                return await this.sdk.getRateOfReturnList();
              }
              return null;
            }, 800);
            if (isStale()) return;
            let sdkRates = null;
            if (rateRes && Array.isArray(rateRes.list)) {
              sdkRates = rateRes.list;
            }

            // 4.1 读取硬件板载支持的轴体列表 (官方 SDK ServiceKeyboard.getAxisList)
            const hwAxisRes = await safeQuery(async () => {
              return await this.getAxisList();
            }, 800);
            if (isStale()) return;
            if (hwAxisRes) {
              this.hardwareAxisList = hwAxisRes;
              console.log('[SparkLink HID] 成功读取键盘硬件板载支持轴体列表:', hwAxisRes);
            }

            // 5. 读取硬件 USB 模式与 3.0 驱动状态
            const usbRes = await safeQuery(async () => {
              if (typeof this.sdk.getUSBModeStatus === 'function') {
                return await this.sdk.getUSBModeStatus();
              }
              return null;
            }, 800);
            if (isStale()) return;
            if (usbRes && typeof usbRes === 'object') {
              this.usbModeStatus = usbRes;
            }

            // 6. 尝试读取物理硬件按键矩阵总键数（用于无损纠正配列与键位数量）
            let matrixKeys = null;
            try {
              matrixKeys = await safeQuery(() => this.getKeyMatrix(), 800);
            } catch (e) {}
            if (isStale()) return;

            const resolvedName = this.deviceInfo?.name || this.deviceInfo?.model || targetDevice.productName || '';
            this.deviceProfile = analyzeDeviceCapabilities({
              vendorId: targetDevice.vendorId,
              productId: targetDevice.productId,
              productName: resolvedName,
              sdkRates,
              keyCount: matrixKeys?.length || undefined,
            });

            this.emitChange();
          } catch (bgErr) {
            console.warn('[SparkLink HID] 异步回读硬件高级特性提示:', bgErr);
          }
        })();

        return true;
      }

      if (!connectedDev) {
        console.warn('[SparkLink HID] 所有候选设备均无法读取有效 SN 码 (走不了星闪通讯)，取消连接显示');
        this._resetDeviceHandle({ bumpEpoch: false });
        if (!isStale()) {
          this.emitChange();
        }
        return false;
      }
    } catch (error) {
      console.error('[SparkLink HID] 连接失败:', error);
      this._clearAllSdkQueues();
    } finally {
      this._isPerformingConnect = false;
    }
    return false;
  }

  // 手动请求浏览器/HID授权（支持官方过滤器与全量自定义PCB模式）
  async requestPermission(allowAll = true) {
    try {
      this.initSDK();
      if (!navigator.hid) return false;
      let approved = null;
      if (allowAll) {
        // 全量放行模式：包含星闪官方过滤器、常见客制化 UsagePage (0xffb0, 0xff00, 0xffa0) 及空过滤器放行任意连接的 HID 设备
        try {
          approved = await navigator.hid.requestDevice({
            filters: [
              ...SPARKLINK_HID_FILTERS,
              { vendorId: 0x1ca6 },
              { vendorId: 0x1ca6, productId: 0x052b },
              { vendorId: 0x1ca6, productId: 1323 },
              { usagePage: SPARKLINK_USAGE_PAGE },
              { usagePage: 0xff00 },
              { usagePage: 0xffa0 },
              { usagePage: 0x0001, usage: 0x0006 },
              { usagePage: 0x0001 },
            ],
          });
        } catch (e1) {
          console.warn('全量 HID 过滤器降级至官方过滤器:', e1);
          approved = await navigator.hid.requestDevice({
            filters: SPARKLINK_HID_FILTERS,
          });
        }
      } else {
        approved = await navigator.hid.requestDevice({
          filters: SPARKLINK_HID_FILTERS,
        });
      }

      if (approved && approved.length > 0) {
        return await this.autoConnect(approved[0]);
      }
    } catch (e) {
      console.error('授权出错:', e);
    }
    return false;
  }

  // 获取指定按键性能/RT设置
  async getPerformance(row, col) {
    if (!this.sdk || !this.connected) return null;
    try {
      return await this.sdk.getPerformance({ row, col });
    } catch (e) {
      console.warn(`获取按键性能 [${row},${col}] 失败:`, e);
      return null;
    }
  }

  // 保存按键性能参数 (读改写合并，避免覆盖硬件已有字段)
  async setPerformance(params) {
    if (!this.sdk || !this.connected) return false;
    try {
      return await this.sdk.setPerformance(params);
    } catch (e) {
      console.error('设置按键性能失败:', e);
      return false;
    }
  }

  // 读取设备真实按键矩阵 (官方 getKeyLayoutStyle 一次返回全部行列坐标)
  // 返回 [{row, col}] 按 row-major 排序；失败返回 null (调用方回落视觉布局)
  // 读取设备真实矩阵坐标 (逐行读取，官方 getKeyLayoutStyle 一次只返回一行的 21 格)
  // 关键：必须遍历每一行！空位是 {row:0,col:0,ratio:0}，有效键位 row>=1。
  // AE64-MAX 实测：row 0 为空行，有效行从 row=1 开始 (14/14/13/14/9 = 64 键)
  // 必须注意：SDK 返回的 k.col 是浮点视觉X偏移(如 3.75, 11.75, 13.5)，真实电气列下标是数组索引 colIndex (0~20)！
  async getKeyMatrix() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getKeyLayoutStyle !== 'function') return null;
      const allKeys = [];
      let emptyStreak = 0;
      for (let row = 0; row < 21; row++) {
        let res;
        try {
          res = await this.sdk.getKeyLayoutStyle({ row });
        } catch (e) {
          break;
        }
        const list = res?.keyLayoutStyle || [];
        let rowKeyCount = 0;
        list.forEach((k, colIndex) => {
          // 有效「按键」判定（这是坐标对齐正确性的前提）：
          // ① 排除旋钮 / 屏幕等非按键槽位：它们 ratio 非 0（12=旋钮，13~15=屏幕），
          //    但 row/col 可能为 0，一旦被当成按键计入，矩阵长度就会虚增
          //    （实测 64 键机型读出 68 条），后续按下标对齐时整排键位会整体错位。
          // ② 排除全 0 空位：真实电气格位至少 row 或 col 非 0。
          const isNonKeySlot = k.type === 'knob' || k.type === 'screen';
          const hasPhysicalCell = Number(k.row) > 0 || Number(k.col) > 0;
          if (!isNonKeySlot && hasPhysicalCell) {
            allKeys.push({
              row,
              col: colIndex,
              visualX: k.col,
              ratio: k.ratio,
            });
            rowKeyCount += 1;
          }
        });
        // 连续 3 行无有效键 → 认为矩阵结束，提前终止
        if (rowKeyCount === 0) {
          emptyStreak += 1;
          if (emptyStreak >= 3) break;
        } else {
          emptyStreak = 0;
        }
      }
      if (!allKeys.length) return null;
      console.log(`[SparkLink HID] 硬件矩阵解析完成: ${allKeys.length} 个物理按键格 (已剔除旋钮/屏幕/空位)`);
      // 按行升序、行内按视觉X坐标升序，保证与视觉布局（从左到右、从上到下）顺序严格一致
      return allKeys.sort((a, b) => a.row - b.row || (a.visualX ?? a.col) - (b.visualX ?? b.col));
    } catch (e) {
      console.warn('读取设备按键矩阵失败，回落视觉布局坐标:', e);
      return null;
    }
  }

  // 只读安全查询：获取指定层（Layer 0 物理默认层）各物理矩阵按键的真实出厂/当前 HID Keycode 映射
  // 严格遵守 SOP：只执行只读报文查询，绝不向键盘发送任何 set / write / save / flash 指令！
  async readHardwareKeyLayout(layer = 0) {
    if (!this.sdk || !this.connected) return null;
    try {
      const rows = [0, 1, 2, 3, 4, 5];
      const resultRows = {};
      const getKeyLayoutFn = (this.sdk.keyController && typeof this.sdk.keyController.getKeyLayout === 'function')
        ? (p) => this.sdk.keyController.getKeyLayout(p)
        : (typeof this.sdk.getKeyLayout === 'function' ? (p) => this.sdk.getKeyLayout(p) : null);
      if (!getKeyLayoutFn) return null;

      for (const row of rows) {
        try {
          const rowData = await this._callWithTimeout(getKeyLayoutFn({ layer, row }), 600);
          if (rowData && Array.isArray(rowData.keyboardLayout)) {
            resultRows[row] = rowData.keyboardLayout;
          }
        } catch (e) {}
        await new Promise((r) => setTimeout(r, 15));
      }
      return Object.keys(resultRows).length > 0 ? resultRows : null;
    } catch (err) {
      return null;
    }
  }

  // 批量回读所有按键的性能配置 (axisV2Id, AP, RT, 死区)
  // 严格串行安全下发 + 2ms 微延时，杜绝 WebHID 单一 FIFO 响应队列错位与单片机丢包
  async readAllPerformance(keys) {
    if (!this.sdk || !this.connected || !Array.isArray(keys) || keys.length === 0) return {};
    const results = {};
    for (const k of keys) {
      try {
        const perf = await this.getPerformance(k.row, k.col);
        if (perf && typeof perf === 'object') {
          results[k.id] = perf;
        }
      } catch (e) {
        // 单键容错
      }
      await new Promise((r) => setTimeout(r, 2));
    }
    return results;
  }

  // 设置/读取隐藏式防误触死区保底（单位 mm，0 表示关闭）
  setHiddenDeadzoneFloor(floorMm = 0) {
    const val = Number(floorMm);
    this._hiddenDeadzoneFloor = Number.isFinite(val) && val > 0 ? Number(val.toFixed(3)) : 0;
    return this._hiddenDeadzoneFloor;
  }

  getHiddenDeadzoneFloor() {
    return this._hiddenDeadzoneFloor || 0;
  }

  // 设置/读取 RT 稳定性 1~15 级软件复合保护配置
  setRtStabilityProfile(profile = null) {
    if (!profile || !profile.enabled) {
      this._rtStabilityProfile = null;
      return null;
    }
    const deadzoneFloor = Number(profile.deadzoneFloor);
    const minRtFloor = Number(profile.minRtFloor);
    this._rtStabilityProfile = {
      enabled: true,
      level: Number(profile.level) || 5,
      deadzoneFloor: Number.isFinite(deadzoneFloor) && deadzoneFloor > 0 ? Number(deadzoneFloor.toFixed(3)) : 0,
      minRtFloor: Number.isFinite(minRtFloor) && minRtFloor > 0 ? Number(minRtFloor.toFixed(3)) : 0,
      shakeOptimization: Boolean(profile.shakeOptimization),
    };
    return this._rtStabilityProfile;
  }

  getRtStabilityProfile() {
    return this._rtStabilityProfile ? { ...this._rtStabilityProfile } : null;
  }

  // 底层下发硬件前套用隐藏式保底死区与 RT 稳定性灵敏度下限（不改动前端逻辑显示值）
  _applyHiddenDeadzoneFloor(merged) {
    if (!merged || typeof merged !== 'object') return merged;
    const rtFloorCfg = this._rtStabilityProfile?.enabled ? this._rtStabilityProfile : null;
    const effDeadzoneFloor = Math.max(
      this._hiddenDeadzoneFloor || 0,
      rtFloorCfg?.deadzoneFloor || 0
    );
    if (effDeadzoneFloor > 0) {
      const rawTop = Number(merged.pressDeadStroke);
      const rawBottom = Number(merged.releaseDeadStroke);
      const effTop = Number(Math.max(Number.isFinite(rawTop) ? rawTop : 0, effDeadzoneFloor).toFixed(3));
      const effBottom = Number(Math.max(Number.isFinite(rawBottom) ? rawBottom : 0, effDeadzoneFloor).toFixed(3));
      merged.pressDeadStroke = effTop;
      merged.releaseDeadStroke = effBottom;
      if ('deadZoneTop' in merged) merged.deadZoneTop = effTop;
      if ('deadZoneBottom' in merged) merged.deadZoneBottom = effBottom;
    }
    const effMinRtFloor = rtFloorCfg?.minRtFloor || 0;
    if (effMinRtFloor > 0 && (merged.mode === 1 || merged.mode === 2)) {
      const rawRtPress = Number(merged.rtPress);
      const rawRtRelease = Number(merged.rtRelease);
      merged.rtPress = Number(Math.max(Number.isFinite(rawRtPress) ? rawRtPress : 0, effMinRtFloor).toFixed(3));
      merged.rtRelease = Number(Math.max(Number.isFinite(rawRtRelease) ? rawRtRelease : 0, effMinRtFloor).toFixed(3));
    }
    return merged;
  }

  // 批量合并写入性能参数 (串行下发 + 落盘，避免 WebHID 队列冲突)
  // entries: [{ row, col, overrides }]
  // * 串行锁：批次之间用 Promise 链排队。原先无锁时，滑块连续拖动会产生两个批次，
  //   它们交错读写同一批坐标、并各自擦写 Axis/Performance 两个扇区，是 Flash 写冲突的成因之一。
  async writePerformanceBatch(entries) {
    if (!this.sdk || !this.connected) return { ok: 0, total: (entries || []).length, saved: false };
    if (!Array.isArray(entries) || entries.length === 0) return { ok: 0, total: 0, saved: false };

    const run = async () => {
      let ok = 0;
      for (const { row, col, overrides } of entries) {
        try {
          const base = await this.getPerformance(row, col);
          const defaultAP = overrides?.normalPress ?? base?.normalPress ?? 0.40;
          const merged = {
            ...(base && typeof base === 'object' ? base : {}),
            row,
            col,
            mode: overrides?.mode ?? base?.mode ?? 1,
            normalPress: defaultAP,
            normalRelease: overrides?.normalRelease ?? base?.normalRelease ?? defaultAP,
            rtFirstTouch: overrides?.rtFirstTouch ?? overrides?.normalPress ?? base?.rtFirstTouch ?? defaultAP,
            rtPress: overrides?.rtPress ?? base?.rtPress ?? 0.005,
            rtRelease: overrides?.rtRelease ?? base?.rtRelease ?? 0.005,
            pressDeadStroke: overrides?.pressDeadStroke ?? base?.pressDeadStroke ?? 0.04,
            releaseDeadStroke: overrides?.releaseDeadStroke ?? base?.releaseDeadStroke ?? 0.05,
            axis: overrides?.axis ?? base?.axis ?? 0,
            // * 校准标志必须“读-改-写”透传，严禁硬编码 0 或 1：
            //   硬写 0 会让未校准键被判定失败，硬写 1 会把真实未校准的键标成已校准，两者都会破坏校准判定
            calibrate: overrides?.calibrate ?? base?.calibrate ?? 1,
            axisV2Id: overrides?.axisV2Id ?? base?.axisV2Id ?? 0,
            axisRangeMax: overrides?.axisRangeMax ?? base?.axisRangeMax ?? 0,
            axisCoefficient: overrides?.axisCoefficient ?? base?.axisCoefficient ?? 0,
            ...overrides,
          };
          if (merged.calibrate === undefined || merged.calibrate === null) {
            merged.calibrate = base?.calibrate ?? 1;
          }
          if (!merged.normalPress || merged.normalPress <= 0) merged.normalPress = 0.40;
          if (!merged.rtFirstTouch || merged.rtFirstTouch <= 0) merged.rtFirstTouch = merged.normalPress;
          if (merged.rtPress === undefined || merged.rtPress === null) merged.rtPress = 0.005;
          if (merged.rtRelease === undefined || merged.rtRelease === null) merged.rtRelease = 0.005;

          this._applyHiddenDeadzoneFloor(merged);
          const res = await this.sdk.setPerformance(merged);
          if (res !== false) ok += 1;
        } catch (e) {
          console.error(`写入按键性能 [${row},${col}] 失败:`, e);
        }
        if (entries.length > 1) {
          await new Promise((r) => setTimeout(r, 10));
        }
      }

      // 全部写入失败时不做任何落盘，避免“写没成功却反复擦扇区”
      if (ok === 0) return { ok: 0, total: entries.length, saved: false };

      // 轴体参数写入后需固化 Axis 分区（仅在有轴体覆盖时）
      const hasAxisOverride = entries.some(
        (e) => e.overrides?.axisV2Id !== undefined || e.overrides?.axis !== undefined
      );
      if (hasAxisOverride) {
        try {
          await this.paramSave('Axis');
          console.log('[SparkLink HID] 已成功提交板载 Axis 轴体配置分区到闪存');
          await new Promise((r) => setTimeout(r, 120));
        } catch (e) {
          console.warn('[SparkLink HID] GFSParamSave(Axis) 提交异常:', e);
        }
      }

      let saved = false;
      try {
        const res = await this.paramSave('Performance');
        saved = res !== false;
      } catch (e) {
        console.warn('GFSParamSave 提交失败:', e);
      }
      return { ok, total: entries.length, saved };
    };

    const prev = this._perfWriteChain || Promise.resolve();
    const next = prev.then(run, run);
    // 队列本身永不 reject，避免一次失败把后续批次全部拖死
    this._perfWriteChain = next.then(() => {}, () => {});
    return next.then((r) => r, () => ({ ok: 0, total: entries.length, saved: false }));
  }

  // 将 AP/RT/死区覆盖值合并写入指定按键 (单个键，含闪存提交)
  async applyKeyPerformance({ row, col }, overrides = {}) {
    if (!this.sdk || !this.connected) return false;
    try {
      const base = await this.getPerformance(row, col);
      const defaultAP = overrides?.normalPress ?? base?.normalPress ?? 0.40;
      const merged = {
        ...(base && typeof base === 'object' ? base : {}),
        row,
        col,
        mode: overrides?.mode ?? base?.mode ?? 1,
        normalPress: defaultAP,
        normalRelease: overrides?.normalRelease ?? base?.normalRelease ?? defaultAP,
        rtFirstTouch: overrides?.rtFirstTouch ?? overrides?.normalPress ?? base?.rtFirstTouch ?? defaultAP,
        rtPress: overrides?.rtPress ?? base?.rtPress ?? 0.005,
        rtRelease: overrides?.rtRelease ?? base?.rtRelease ?? 0.005,
        pressDeadStroke: overrides?.pressDeadStroke ?? base?.pressDeadStroke ?? 0.04,
        releaseDeadStroke: overrides?.releaseDeadStroke ?? base?.releaseDeadStroke ?? 0.05,
        // 校准标志透传读回值，不做硬编码覆盖
        calibrate: overrides?.calibrate ?? base?.calibrate ?? 1,
        ...overrides,
      };
      if (merged.calibrate === undefined || merged.calibrate === null) {
        merged.calibrate = base?.calibrate ?? 1;
      }
      this._applyHiddenDeadzoneFloor(merged);
      const res = await this.sdk.setPerformance(merged);
      if (res === false) return false;
      try {
        // 只有轴体参数变化时才提交 Axis 分区，其余只提交 Performance，减少一次扇区擦写
        if (overrides.axisV2Id !== undefined || overrides.axis !== undefined) {
          await this.paramSave('Axis');
          await new Promise((r) => setTimeout(r, 120));
        }
        await this.paramSave('Performance');
      } catch (e) { /* 提交失败不阻塞单键写入 */ }
      return true;
    } catch (e) {
      console.error(`合并写入按键性能 [${row},${col}] 失败:`, e);
      return false;
    }
  }

  // 设置指定位置按键的编码值 (改键硬件写入)
  async setKeycode({ layer = 0, row, col, keycode }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setKeyCode === 'function') {
        return await this.sdk.setKeyCode({ layer, row, col, keycode });
      }
    } catch (e) {
      console.error(`写入改键 [${row},${col}] 失败:`, e);
    }
    return false;
  }

  // 别名兼容
  async setKeyCode(params) {
    return this.setKeycode(params);
  }

  // 定位当前键盘 Win 键在硬件矩阵中的行列坐标 (row, col)
  // 优先级：先实测当前键盘硬件矩阵（Layer 0 / 出厂 Win / 出厂 FN 0xF209），仅在硬件接口不可用时才回落至显式已验证档案，严禁硬编码兜底
  async findWinKeyCoordinate() {
    if (this._cachedWinKeyPos) {
      return this._cachedWinKeyPos;
    }

    let hardwareLayoutReadable = false;

    // 1. 优先从当前板载 Layer 0 实测寻找 0x00E3 (227, 活跃物理键位)
    try {
      const curLayout = await this.getKeyLayout(0, 6);
      if (Array.isArray(curLayout) && curLayout.some((row) => Array.isArray(row) && row.length > 0)) {
        hardwareLayoutReadable = true;
        for (let r = 0; r < curLayout.length; r++) {
          const rowCodes = curLayout[r];
          if (Array.isArray(rowCodes)) {
            for (let c = 0; c < rowCodes.length; c++) {
              const code = Number(rowCodes[c]);
              if (code === 0x00E3 || code === 227) {
                this._cachedWinKeyPos = { row: r, col: c };
                console.log(`[KeyboardService] 成功从当前板载 Layer 0 定位 Win 键坐标: [row: ${r}, col: ${c}]`);
                return this._cachedWinKeyPos;
              }
            }
          }
        }
      }
    } catch (e) {}

    // 2. 从出厂默认 Win 基础层 (system: 0, fn: 0) 寻找 0x00E3 (227，兼容 Win 键已被置空锁定的情况)
    try {
      const defLayout = await this.getDefaultKeyLayout(0, 0, 6);
      if (Array.isArray(defLayout) && defLayout.some((row) => Array.isArray(row) && row.length > 0)) {
        hardwareLayoutReadable = true;
        for (let r = 0; r < defLayout.length; r++) {
          const rowCodes = defLayout[r];
          if (Array.isArray(rowCodes)) {
            for (let c = 0; c < rowCodes.length; c++) {
              const code = Number(rowCodes[c]);
              if (code === 0x00E3 || code === 227) {
                this._cachedWinKeyPos = { row: r, col: c };
                console.log(`[KeyboardService] 成功从出厂默认布局定位 Win 键坐标: [row: ${r}, col: ${c}]`);
                return this._cachedWinKeyPos;
              }
            }
          }
        }
      }
    } catch (e) {}

    // 3. 尝试从出厂 FN 层 (system: 0, fn: 1) 寻找 0xF209 (61961, 锁Win功能码)
    try {
      const fnLayout = await this.getDefaultKeyLayout(0, 1, 6);
      if (Array.isArray(fnLayout) && fnLayout.some((row) => Array.isArray(row) && row.length > 0)) {
        hardwareLayoutReadable = true;
        for (let r = 0; r < fnLayout.length; r++) {
          const rowCodes = fnLayout[r];
          if (Array.isArray(rowCodes)) {
            for (let c = 0; c < rowCodes.length; c++) {
              const code = Number(rowCodes[c]);
              if (code === 0xF209 || code === 61961) {
                this._cachedWinKeyPos = { row: r, col: c };
                console.log(`[KeyboardService] 成功从出厂 FN 布局定位 Win 键坐标 (0xF209): [row: ${r}, col: ${c}]`);
                return this._cachedWinKeyPos;
              }
            }
          }
        }
      }
    } catch (e) {}

    // 4. 仅当固件未开放键位布局读取接口、且当前设备具备明确实机档案（非通用/未录入兜底）时，才查档案矩阵
    if (!hardwareLayoutReadable && this.deviceProfile && !this.deviceProfile.isGeneric && this.deviceProfile.id !== 'GENERIC_KEYBOARD') {
      try {
        const physicalKeys = this.deviceProfile.matrixLayout?.physicalKeys;
        if (Array.isArray(physicalKeys) && physicalKeys.length > 0) {
          const physWin = physicalKeys.find(
            (k) => k && (k.id === 'MetaLeft' || k.label === 'Win' || Number(k.keycode) === 0x00E3)
          );
          if (physWin && typeof physWin.row === 'number' && typeof physWin.col === 'number') {
            this._cachedWinKeyPos = { row: physWin.row, col: physWin.col };
            console.log(`[KeyboardService] 从设备探针物理矩阵定位 Win 键坐标: [row: ${physWin.row}, col: ${physWin.col}]`);
            return this._cachedWinKeyPos;
          }
        }
      } catch (e) {}
    }

    // 5. 安全红线：未在硬件键位表或显式探针档案中精确定位到 Win 键时，绝不硬编码 { row: 5, col: 1 } 盲锁，
    //    避免在非公版/紧凑/分裂配列上误禁用左 Ctrl、Fn 或空格键。
    console.warn('[KeyboardService] 未能在硬件布局或显式探针档案中定位 Win 键物理坐标，拒绝使用硬编码兜底坐标');
    return null;
  }

  // 探测当前键盘 Win 键是否处于锁定状态 (板载硬件级改键置空判定)
  async getWinLockState() {
    if (!this.sdk || !this.connected) {
      return !!this._winLockState;
    }
    try {
      const pos = await this.findWinKeyCoordinate();
      if (!pos) return !!this._winLockState;
      const curLayout = await this.getKeyLayout(0, pos.row);
      if (curLayout && Array.isArray(curLayout[pos.row])) {
        const code = Number(curLayout[pos.row][pos.col] ?? 0);
        // 如果当前按键已经被置空 (0x0000)，说明处于锁定状态
        if (code === 0x0000) {
          this._winLockState = true;
          return true;
        }
        if (code === 0x00E3 || code === 227) {
          this._winLockState = false;
          return false;
        }
      }
    } catch (e) {
      console.warn('[KeyboardService] 探测 Win 锁状态失败:', e);
    }
    return !!this._winLockState;
  }

  // 安全唤醒并恢复键盘全局动态灯效 (绝不下发任何自定义黑帧，直接通过 setLightingBase 重新激活 Base 模式)
  async resetLightingToNormal(area = 'Keyboard') {
    if (!this.sdk || !this.connected) return false;
    try {
      let mode = 1;
      let luminance = 80;
      let speed = 50;
      try {
        const current = await this.getLightingBase(area, 'Base', 'SingleLighting');
        if (current && typeof current.mode === 'number') {
          mode = current.mode;
          luminance = current.luminance ?? 80;
          speed = current.speed ?? 50;
        }
      } catch (e) {}

      await this.setLightingBase(area, mode, luminance, speed, 'SingleLighting', {
        open: 'Open',
        direction: 'Forward',
        selectStaticColor: 0,
        primaryColor: { R: 255, G: 61, B: 61 },
      });
      try {
        await this.paramSave('Lighting');
      } catch (saveErr) {}
      console.log('[KeyboardService] 已成功向键盘下发 Base 灯效，灯光已唤醒复原');
      return true;
    } catch (e) {
      console.warn('[KeyboardService] 唤醒灯效失败:', e);
      return false;
    }
  }

  // 恢复出厂磁轴校准与打字急救 (救砖复活：重载 ROM 出厂标定基准)
  // * 铁律 2 / 7.2：GFSRestore 会擦除配置扇区并重新载入出厂只读基准，固件随后可能自行软复位。
  //   官方要求应答与内部重置时间 > 200ms，期间严禁发送任何其他 HID 指令。
  //   因此这里统一等待 400ms 静默窗口，并且【绝不在复位后补写 Calibration 分区】。
  async restoreFactoryCalibration() {
    if (!this.sdk || !this.connected) return { success: false, reason: '设备未连接' };
    try {
      console.log('[KeyboardService] 正在执行出厂磁轴校准重载与救砖恢复...');

      // 若当前仍在校准态，先安静退出（calibrationEnd 本身不落盘）
      if (this._calibrationActive) {
        await this.finishCalibration();
        await new Promise((r) => setTimeout(r, 400));
      }

      if (typeof this.sdk.GFSRestore === 'function') {
        await this.sdk.GFSRestore('Calibration');
      } else if (this.sdk.globalSettingController?.GFSRestore) {
        await this.sdk.globalSettingController.GFSRestore('Calibration');
      } else {
        return { success: false, reason: '当前 SDK 不支持 GFSRestore' };
      }

      // 静默窗口：等固件完成扇区擦除与内部重载，期间不发任何指令
      await new Promise((r) => setTimeout(r, 400));

      console.log('[KeyboardService] 出厂磁轴校准数据重载成功，键盘按键触发已恢复！');
      return { success: true };
    } catch (err) {
      console.error('[KeyboardService] 恢复出厂校准失败:', err);
      return { success: false, error: err };
    }
  }

  // 设置 Win 键锁定状态 (仅作用于当前已连接的这一把键盘的板载 Layer 0，不影响电脑上其它键盘)
  async setWinLock(enabled) {
    const prevState = !!this._winLockState;
    const nextState = !!enabled;
    if (!this.sdk || !this.connected) {
      this._winLockState = nextState;
      return { success: true, enabled: this._winLockState, mock: true };
    }

    try {
      // 1. 定位当前键盘 Win 键在硬件矩阵中的物理行列坐标
      const pos = await this.findWinKeyCoordinate();
      if (!pos) {
        this._winLockState = prevState;
        console.warn('[KeyboardService] 未能定位 Win 键物理坐标，已取消锁定以免误锁其它按键');
        return { success: false, enabled: prevState, reason: '未能定位当前键盘 Win 键物理坐标，已取消操作以免误锁其它按键' };
      }

      // 2. 核心刚性生效层：直接向当前键盘板载 Layer 0 物理坐标写入改键 (开启置空 0x0000 禁用，关闭恢复 0x00E3 Win键)
      const targetCode = nextState ? 0x0000 : 0x00E3;
      await this.setKeycode({
        layer: 0,
        row: pos.row,
        col: pos.col,
        keycode: targetCode,
      });

      // 3. 提交板载 Flash 持久化保存
      try {
        await this.paramSave('Layout');
      } catch (saveErr) {
        console.warn('[KeyboardService] 保存改键闪存失败:', saveErr);
      }

      // 4. 辅助通道：尝试下发硬件扩展锦标赛禁键指令（若当前主控固件支持则同步记录为硬件模式）
      let hwExtendedOk = false;
      try {
        if (this.sdk.customController && typeof this.sdk.customController.setEightPlaceTournamentLockDisabledKeys === 'function') {
          const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 300));
          const extRes = await Promise.race([
            this.sdk.customController.setEightPlaceTournamentLockDisabledKeys({ disabledKeys: nextState ? [0x00E3] : [] }),
            timeoutPromise,
          ]);
          if (extRes && extRes.success !== false) {
            hwExtendedOk = true;
          }
        }
      } catch (e) {}

      this._winLockState = nextState;
      this._isHardwareWinLock = hwExtendedOk;
      console.log(`[KeyboardService] Win键锁定已${nextState ? '生效 (0x0000 板载禁用)' : '解除 (0x00E3 恢复)'}，坐标 [row: ${pos.row}, col: ${pos.col}]`);
      return { success: true, enabled: this._winLockState, pos, mode: hwExtendedOk ? 'hardware' : 'remap' };
    } catch (err) {
      this._winLockState = prevState;
      console.error('[KeyboardService] 切换 Win 锁状态失败:', err);
      return { success: false, enabled: prevState, error: err };
    }
  }

  // 返回当前 Win 锁是否为硬件原生模式
  isHardwareWinLock() {
    return !!this._isHardwareWinLock;
  }

  // 逐行回读指定层的键盘布局 (支持 layer 0:Win Base, 1:Win FN, 2:Mac Base, 3:Mac FN)
  // 返回 二维数组 layoutByRow[row] = [keycode, keycode, ...] (每行21格)
  async getKeyLayout(layer = 0, maxRow = 6) {
    if (!this.sdk || !this.connected) return null;
    try {
      const getKeyLayoutFn = (this.sdk.keyController && typeof this.sdk.keyController.getKeyLayout === 'function')
        ? (p) => this.sdk.keyController.getKeyLayout(p)
        : (typeof this.sdk.getKeyLayout === 'function' ? (p) => this.sdk.getKeyLayout(p) : null);
      if (!getKeyLayoutFn) return null;

      const layoutByRow = [];
      let successCount = 0;
      for (let r = 0; r <= maxRow; r++) {
        try {
          const res = await this._callWithTimeout(getKeyLayoutFn({ layer, row: r }), 600);
          if (res && Array.isArray(res.keyboardLayout)) {
            layoutByRow[r] = res.keyboardLayout;
            successCount++;
          }
        } catch (rowErr) {
          // 容错单行通信异常
        }
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      return successCount > 0 ? layoutByRow : null;
    } catch (e) {
      console.warn(`[KeyboardService] 回读层 ${layer} 板载按键布局失败:`, e);
      return null;
    }
  }

  // 读取键盘出厂默认布局 (system: 0=Windows, 1=macOS; fn: 0=基础层, 1=FN层)
  async getDefaultKeyLayout(system = 0, fn = 0, maxRow = 6) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getDefaultKeyLayout !== 'function') return null;
      const layoutByRow = [];
      let successCount = 0;
      for (let r = 0; r <= maxRow; r++) {
        try {
          const res = await this.sdk.getDefaultKeyLayout({ system, fn, row: r });
          if (res && Array.isArray(res.keyCodes)) {
            layoutByRow[r] = res.keyCodes;
            successCount++;
          }
        } catch (rowErr) {}
      }
      return successCount > 0 ? layoutByRow : null;
    } catch (e) {
      console.warn(`[KeyboardService] 读取出厂默认布局失败:`, e);
      return null;
    }
  }

  // 批量下发单键自定义灯光 (RGB 十六进制表 -> ICustomLightingInfo 二维数组)
  // 批量下发单键自定义灯光
  // colorEntries: [{ row, col, hex }] —— row/col 必须是硬件矩阵坐标 (getKeyLayoutStyle 同步)，而非视觉布局坐标！
  async setCustomKeyLighting(colorEntries) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setLightingCustom !== 'function') return false;
      const hexToRgb = (hex) => {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
        if (!m) return { R: 0, G: 0, B: 0, isCustom: false };
        const n = parseInt(m[1], 16);
        return { R: (n >> 16) & 255, G: (n >> 8) & 255, B: n & 255, isCustom: true };
      };
      // 硬件官方固件严格要求 6 行 x 21 列完整二维矩阵
      const data = Array.from({ length: 6 }, () =>
        Array.from({ length: 21 }, () => ({ R: 0, G: 0, B: 0, isCustom: false }))
      );
      // 检查是否有空格独立灯珠指定 (isSpaceLamp || keyId 以 Space_ 开头)
      const hasSpecificSpaceLamps = colorEntries.some((e) => e.isSpaceLamp || (e.keyId && e.keyId.startsWith('Space_')));

      colorEntries.forEach((e) => {
        const row = Math.round(Number(e.row));
        const col = Math.round(Number(e.col));
        if (e.hex && row >= 0 && row < 6 && col >= 0 && col < 21) {
          const rgb = hexToRgb(e.hex);
          data[row][col] = rgb;

          // 硬件物理特性：当且仅当未开启或未单独涂 5 颗独立灯珠时，用户涂整颗 Space 才联动全部 5 颗物理灯珠 (col 4, 5, 6, 7, 8)
          const isFullSpaceBar = e.keyId === 'Space' || (!e.isSpaceLamp && col === 6 && row === 5);
          if (isFullSpaceBar && !hasSpecificSpaceLamps) {
            [4, 5, 6, 7, 8].forEach((c) => {
              data[row][c] = rgb;
            });
          }
        }
      });
      const promises = await this.sdk.setLightingCustom({
        area: 'Keyboard',
        protocol: 'Custom',
        data,
      });

      // 关键！SDK 返回包含 9 个分包的 Promise 数组，必须完整等待全部 9 包发送确认！
      if (Array.isArray(promises)) {
        await Promise.all(promises);
      }

      // 给单片机缓冲时间刷新显示缓冲区
      await new Promise((r) => setTimeout(r, 5));
      return true;
    } catch (e) {
      console.error('下发单键自定义灯光失败:', e);
      return false;
    }
  }

  // 灯光分区合并落盘（防抖 800ms）
  // 背景：亮度/速度滑块是 onChange 连续触发，每次直接擦写 100~500ms 的 Flash 扇区，
  //       一次拖拽即可产生上百次擦写，是看门狗超时与配置区坏块的直接成因。
  _scheduleLightingSave(delay = 800) {
    if (!this.sdk || !this.connected) return;
    if (this._lightingSaveTimer) clearTimeout(this._lightingSaveTimer);
    this._lightingSaveTimer = setTimeout(() => {
      this._lightingSaveTimer = null;
      if (!this.sdk || !this.connected) return;
      // 落盘必须用字符串枚举键
      this.paramSave('Lighting').catch(() => {});
    }, delay);
  }

  // 立即落盘（用于用户明确“保存”的场景，取消待执行的合并任务）
  async saveCustomLighting() {
    if (!this.sdk || !this.connected) return false;
    if (this._lightingSaveTimer) {
      clearTimeout(this._lightingSaveTimer);
      this._lightingSaveTimer = null;
    }
    try {
      const res = await this.paramSave('Lighting');
      return res !== false;
    } catch (e) {
      console.error('保存自定义灯光到闪存失败:', e);
    }
    return false;
  }

  // 实时读取键盘物理灯光矩阵 (通过官方 SDK getLightingCustom 权威读取硬件当前 LED 实际 RGB 矩阵)
  async getLightingCustom(area = 'Keyboard', rows = 6, cols = 21) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getLightingCustom === 'function') {
        const matrix = await this.sdk.getLightingCustom({ area, rows, cols });
        if (Array.isArray(matrix) && Array.isArray(matrix[0])) {
          return matrix;
        }
      }
    } catch (e) {
      // 降低高频轮询时的 warning 噪点
    }
    return null;
  }

  // 实时读取装饰灯带/底灯物理矩阵 (通过官方 SDK getDecorate1Custom 或 getLightingCustom)
  async getDecorateCustom(area = 'Decorate1', rows = 2, cols = 17) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getDecorate1Custom === 'function') {
        const matrix = await this.sdk.getDecorate1Custom({ area, rows, cols });
        if (Array.isArray(matrix) && Array.isArray(matrix[0])) {
          return matrix;
        }
      }
      if (typeof this.sdk.getLightingCustom === 'function') {
        const matrix = await this.sdk.getLightingCustom({ area, rows, cols });
        if (Array.isArray(matrix) && Array.isArray(matrix[0])) {
          return matrix;
        }
      }
    } catch (e) {
      // 降低高频轮询时的 warning 噪点
    }
    return null;
  }

  // 读取指定坐标的高级键配置 (对齐官方 SDK getHigherKey)
  async getHigherKey({ row, col }) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getHigherKey === 'function') {
        const res = await this.sdk.getHigherKey({ row, col });
        return res;
      }
    } catch (e) {
      console.warn(`[SparkLink HID] 读取高级键 (${row}, ${col}) 失败:`, e);
    }
    return null;
  }

  // 批量只读扫描当前键盘所有已配置的高级键 (官方 SDK getHigherKey)
  // keys: [{ id, row, col }]
  // 返回：null = 读取不可用/整体失败；[] = 读取成功但设备上没有高级键；[...] = 有效配置
  // 每个元素的 mode 含义：0=NONE 1=DKS 2=MPT 3=MT 4=TGL 5=END 6=SOCD 7=RS
  async loadAllHigherKeys(keys = []) {
    if (!this.sdk || !this.connected) return null;
    if (typeof this.sdk.getHigherKey !== 'function') return null;
    if (!Array.isArray(keys) || keys.length === 0) return [];

    const result = [];
    const visited = new Set();
    let anySuccess = false;
    let failStreak = 0;

    for (const k of keys) {
      const row = Number(k?.row);
      const col = Number(k?.col);
      if (!Number.isFinite(row) || !Number.isFinite(col)) continue;
      const tag = `${row}-${col}`;
      if (visited.has(tag)) continue;
      visited.add(tag);

      try {
        const res = await this._callWithTimeout(this.sdk.getHigherKey({ row, col }), 450);
        anySuccess = true;
        failStreak = 0;
        if (res && typeof res === 'object' && Number(res.mode) > 0) {
          result.push({ ...res, id: k.id, row, col });
        }
      } catch (e) {
        // 单键容错：部分键位不支持高级键时固件可能不应答
        failStreak += 1;
        // 连续 5 个键都无应答 → 判定该固件不支持高级键查询，立即中止，避免 64×450ms 空转
        if (!anySuccess && failStreak >= 5) {
          console.warn('[SparkLink HID] 连续多次无应答，判定设备不支持高级键回读，中止扫描');
          return null;
        }
      }
      // 4ms 微间隔，避免 64 键连发冲刷 WebHID 响应队列
      await new Promise((r) => setTimeout(r, 4));
    }

    if (!anySuccess) return null;
    return result;
  }

  // 写入 SOCD 对冲绑定 (mode: 0=后覆盖 1=A优先 2=B优先 3=相抵消)
  // 写入 SOCD 对冲绑定 (mode: 0=后覆盖 1=A优先 2=B优先 3=相抵消)
  // 协议规范：SOCD 必须向顶层传 row, col, row2, col2, mode: 'SOCD', socdMode, delay, kcs
  async setSocdBinding({ row, col, row2, col2, mode = 0, delay = 0, kcs = [0, 0] }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeySOCD === 'function') {
        const cleanKcs = [Number(kcs[0] || 0), Number(kcs[1] || 0)];
        const res = await this.sdk.setHigherKeySOCD({
          row: Number(row || 0),
          col: Number(col || 0),
          row2: Number(row2 || 0),
          col2: Number(col2 || 0),
          mode: 'SOCD',
          socdMode: Number(mode || 0),
          delay: Number(delay || 0),
          kcs: cleanKcs
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 SOCD 对冲失败:', e);
    }
    return false;
  }

  // 写入动态键程 (DKS) 硬件配置 (严格对齐星闪官方规范: 4个键码, 4组8-bit位掩码trps, 2个递增行程dbs)
  async setDksBinding({ row, col, kcs = [0, 0, 0, 0], trps = [2, 4, 32, 64], dbs = [1.5, 3.0] }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyDKS === 'function') {
        const cleanKcs = [
          Number(kcs[0] || 0),
          Number(kcs[1] || 0),
          Number(kcs[2] || 0),
          Number(kcs[3] || 0)
        ];
        // 关键门禁：trps 必须是 4 个单字节整数 (0~255)，禁止溢出
        const cleanTrps = [
          Math.min(255, Math.max(0, Number(trps[0]) || 0)),
          Math.min(255, Math.max(0, Number(trps[1]) || 0)),
          Math.min(255, Math.max(0, Number(trps[2]) || 0)),
          Math.min(255, Math.max(0, Number(trps[3]) || 0))
        ];
        const cleanDbs = [
          Number(dbs[0] || 1.5),
          Number(dbs[1] || 3.0)
        ];
        const res = await this.sdk.setHigherKeyDKS({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'DKS',
          data: { kcs: cleanKcs, trps: cleanTrps, dbs: cleanDbs }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 DKS 动态键程失败:', e);
    }
    return false;
  }

  // 写入多段触发 (MPT) 硬件配置 (严格对齐星闪官方: 3个键码, 3个严格递增深度dbs)
  async setMptBinding({ row, col, kcs = [0, 0, 0], dbs = [0.5, 1.0, 1.5] }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyMPT === 'function') {
        const cleanKcs = [
          Number(kcs[0] || 0),
          Number(kcs[1] || 0),
          Number(kcs[2] || 0)
        ];
        let db1 = Number(dbs[0] || 0.5);
        let db2 = Number(dbs[1] || 1.0);
        let db3 = Number(dbs[2] || 1.5);
        // 官方硬件门禁：三个深度必须严格递增
        if (db2 <= db1) db2 = +(db1 + 0.3).toFixed(2);
        if (db3 <= db2) db3 = +(db2 + 0.3).toFixed(2);

        const res = await this.sdk.setHigherKeyMPT({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'MPT',
          data: { kcs: cleanKcs, dbs: [db1, db2, db3] }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 MPT 多段触发失败:', e);
    }
    return false;
  }

  // 写入双效点击 (MT) 硬件配置 (严格对齐官方规范: kcs包含[单击,长按], 字段必须为time)
  async setMtBinding({ row, col, kcs = [0, 0], time = 200, delay = 200 }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyMT === 'function') {
        const cleanKcs = [Number(kcs[0] || 0), Number(kcs[1] || 0)];
        const cleanTime = Number(time || delay || 200);
        const res = await this.sdk.setHigherKeyMT({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'MT',
          data: { kcs: cleanKcs, time: cleanTime, delay: cleanTime }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 MT 双效点击失败:', e);
    }
    return false;
  }

  // 写入火力全开 (TGL) 硬件配置 (严格对齐官方规范: kcs为单数字, 字段必须为time)
  async setTglBind({ row, col, kc = 0, kcs = 0, time = 50, delay = 50 }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyTGL === 'function') {
        const rawKc = kc || kcs || 0;
        const singleKc = Number(Array.isArray(rawKc) ? (rawKc[0] || 0) : rawKc);
        const cleanTime = Number(time || delay || 50);
        const res = await this.sdk.setHigherKeyTGL({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'TGL',
          data: { kcs: singleKc, time: cleanTime, delay: cleanTime }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 TGL 火力开关失败:', e);
    }
    return false;
  }

  // 写入松开触发 (END) 硬件配置 (严格对齐官方规范: kcs包含[按下,松开], 字段为delay)
  async setEndBinding({ row, col, kcs = [0, 0], delay = 0 }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyEND === 'function') {
        const cleanKcs = [Number(kcs[0] || 0), Number(kcs[1] || 0)];
        const cleanDelay = Number(delay || 0);
        const res = await this.sdk.setHigherKeyEND({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'END',
          data: { kcs: cleanKcs, delay: cleanDelay }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 END 松开触发失败:', e);
    }
    return false;
  }

  // 写入迅洁 (RS) 硬件配置 (严格对齐官方规范: 双键深度对冲, 完整下发双包)
  async setRsBinding({ row, col, row2, col2, kcs = [0, 0], delay = 0 }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyRS === 'function') {
        const cleanKcs = [Number(kcs[0] || 0), Number(kcs[1] || 0)];
        const cleanDelay = Number(delay || 0);
        const res = await this.sdk.setHigherKeyRS({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'RS',
          data: {
            row2: Number(row2 || 0),
            col2: Number(col2 || 0),
            kcs: cleanKcs,
            delay: cleanDelay
          }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('写入 RS 迅洁失败:', e);
    }
    return false;
  }

  // 清除指定按键的高级键绑定 (严格对齐星闪官方 SDK setHigherKeyNONE)
  async clearHigherKey({ row, col }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setHigherKeyNONE === 'function') {
        const res = await this.sdk.setHigherKeyNONE({
          row: Number(row || 0),
          col: Number(col || 0),
          mode: 'NONE',
          data: { mode: 0 }
        });
        await this.saveHigherKey();
        return res;
      }
    } catch (e) {
      console.error('清除高级键失败:', e);
    }
    return false;
  }

  // 保存高级键到板载存储 (严格对齐星闪 SDK 字符串参数 'HigherKey')
  async saveHigherKey() {
    return await this.paramSave('HigherKey');
  }

  // 统一持久化参数到板载 Flash 芯片 (与星闪官方协议严格对齐)
  async paramSave(type) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.GFSParamSave === 'function') {
        // SDK 官方协议要求传入直接枚举字符串 (如 'HigherKey', 'Lighting', 'Performance')
        const key = typeof type === 'object' && type ? (type.key || type.type || 'All') : type;
        const res = await this.sdk.GFSParamSave(key);
        console.log(`[SparkLink HID] GFSParamSave(${key}) 成功写入板载 Flash:`, res);
        return res;
      }
    } catch (e) {
      console.warn(`[SparkLink HID] GFSParamSave(${type}) 失败:`, e);
    }
    return false;
  }

  // 防抖/防自显优化开关 (读取硬件真实状态)
  async getShakeOptimization() {
    if (!this.sdk || !this.connected) return true;
    try {
      if (typeof this.sdk.getShakeOptimizationSwitch === 'function') {
        const res = await this.sdk.getShakeOptimizationSwitch();
        if (res && typeof res.enabled === 'boolean') {
          return res.enabled;
        }
      }
    } catch (e) {
      console.warn('[SparkLink HID] 读取防自显状态跳过:', e);
    }
    return true; // 官方固件规范：掉电或默认重置为开启状态
  }

  // 防抖/防自显优化开关 (写入硬件固件并提交闪存)
  async setShakeOptimization(enabled) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setShakeOptimizationSwitch === 'function') {
        const res = await this.sdk.setShakeOptimizationSwitch(enabled ? 1 : 0);
        console.log('[SparkLink HID] 成功设置硬件防自显开关:', res);
        try {
          await this.paramSave('Performance');
        } catch (e) {}
        return res;
      }
    } catch (e) {
      console.error('[SparkLink HID] 设置防自显优化失败:', e);
    }
    return false;
  }

  // ---------- 板载配置切换 (官方 Config1~Config4 四槽位) ----------
  // 读取板载配置列表 { total, list }
  async getBoardConfigList() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getConfigList === 'function') {
        return await this.sdk.getConfigList();
      }
    } catch (e) {
      console.warn('读取板载配置列表失败:', e);
    }
    return null;
  }

  // 读取当前激活的板载配置 (返回 'Config1'~'Config4' 或原始值)
  async getCurrentBoardConfig() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getConfig === 'function') {
        return await this.sdk.getConfig();
      }
    } catch (e) {
      console.warn('读取当前板载配置失败:', e);
    }
    return null;
  }

  // 切换板载配置 (configKey: 'Config1'~'Config4')
  async setBoardConfig(configKey) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setConfig === 'function') {
        const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(false), 1500));
        const res = await Promise.race([this.sdk.setConfig(configKey), timeoutPromise]);
        return res !== false;
      }
    } catch (e) {
      console.error('切换板载配置失败:', e);
    }
    return false;
  }

  // 从键盘硬件读取 4 个板载槽位的名称 (与官网驱动完全互通)
  async getBoardConfigNames() {
    if (!this.sdk || !this.connected) return null;
    const names = {};
    try {
      const getFn = typeof this.sdk.getConfigName === 'function'
        ? this.sdk.getConfigName.bind(this.sdk)
        : (typeof this.sdk?.globalSettingController?.getConfigName === 'function'
            ? this.sdk.globalSettingController.getConfigName.bind(this.sdk.globalSettingController)
            : null);

      if (getFn) {
        for (let i = 0; i < 4; i++) {
          try {
            const rawName = await getFn(i);
            if (typeof rawName === 'string') {
              const clean = rawName.replace(/\0/g, '').trim();
              if (clean) {
                names[`Config${i + 1}`] = clean;
              }
            }
          } catch (err) {
            // 单个槽位读取容错
          }
        }
        return Object.keys(names).length > 0 ? names : null;
      }
    } catch (e) {
      console.warn('读取板载配置名称失败:', e);
    }
    return null;
  }

  // 重命名板载槽位并写入键盘硬件 Flash (官网驱动同步生效)
  async setBoardConfigName(slotKeyOrIndex, name) {
    if (!this.sdk || !this.connected) return false;
    try {
      const index = typeof slotKeyOrIndex === 'number'
        ? slotKeyOrIndex
        : ['Config1', 'Config2', 'Config3', 'Config4'].indexOf(slotKeyOrIndex);
      if (index < 0 || index > 3) return false;
      const cleanName = (name || '').trim();
      if (!cleanName) return false;

      const setFn = typeof this.sdk.setConfigName === 'function'
        ? this.sdk.setConfigName.bind(this.sdk)
        : (typeof this.sdk?.globalSettingController?.setConfigName === 'function'
            ? this.sdk.globalSettingController.setConfigName.bind(this.sdk.globalSettingController)
            : null);

      if (setFn) {
        const res = await setFn(index, cleanName);
        console.log(`[SparkLink HID] 成功将配置槽位 Config${index + 1} 重命名写入键盘板载:`, cleanName, res);
        // setConfigName 内部已直接写入配置名称分区，严禁顺带调用 GFSParamSave('Layout') 磨损全键盘布局 Flash
        return true;
      }
    } catch (e) {
      console.error(`[SparkLink HID] 写入板载配置名称失败:`, e);
    }
    return false;
  }

  // 开始全键校准
  // 安全约束 1：必须带超时，Mars75 等固件对 0x0c 应答存在 2~5ms 时序偏差甚至丢包，
  //             若超时时单片机可能已进入校准态，必须立即回滚结束校准，杜绝按键输入锁死。
  // 安全约束 2：已在校准中则不重复下发 0x0c，且进入前等待任何在途退出校准完成。
  async startCalibration() {
    if (!this.sdk || !this.connected) return false;
    if (this._calibrationEndingPromise) {
      await this._calibrationEndingPromise.catch(() => {});
    }
    if (!this.sdk || !this.connected) return false;
    if (this._calibrationActive) {
      console.log('[SparkLink HID] 已处于校准状态，跳过重复 calibrationStart');
      return true;
    }
    const startEpoch = this._disconnectEpoch;
    this._calibrationTransitioning = true;
    this._calibrationActive = true;
    try {
      const startFn =
        typeof this.sdk.calibrationStart === 'function'
          ? () => this.sdk.calibrationStart()
          : typeof this.sdk.globalSettingController?.GFSCalibration === 'function'
            ? () => this.sdk.globalSettingController.GFSCalibration('Open')
            : null;
      if (!startFn) {
        this._calibrationActive = false;
        return false;
      }
      const res = await this._callWithTimeout(startFn(), 1800);
      if (!this.connected || this._disconnectEpoch !== startEpoch) {
        this._calibrationActive = false;
        return false;
      }
      const ok = res !== false;
      this._calibrationActive = ok;
      return ok ? (res === undefined ? true : res) : false;
    } catch (e) {
      console.error('启动校准失败 (含超时):', e);
      this._calibrationTransitioning = false;
      if (this.connected && this._disconnectEpoch === startEpoch) {
        await this.finishCalibration({ force: true }).catch(() => {});
      } else {
        this._calibrationActive = false;
      }
      return false;
    } finally {
      this._calibrationTransitioning = false;
    }
  }

  async _sendCalibrationEndOnce() {
    if (!this.sdk || !this.connected) return false;
    if (typeof this.sdk.calibrationEnd === 'function') {
      const res = await this._callWithTimeout(this.sdk.calibrationEnd(), 950);
      return res === undefined ? true : res;
    }
    if (typeof this.sdk.globalSettingController?.GFSCalibration === 'function') {
      const res = await this._callWithTimeout(
        this.sdk.globalSettingController.GFSCalibration('Close'),
        950
      );
      return res === undefined ? true : res;
    }
    const v1Stop =
      typeof this.sdk.stopCalibration === 'function'
        ? () => this.sdk.stopCalibration()
        : typeof this.sdk.calibrationStop === 'function'
          ? () => this.sdk.calibrationStop()
          : null;
    if (v1Stop) {
      const res = await this._callWithTimeout(v1Stop(), 950);
      return res === undefined ? true : res;
    }
    return false;
  }

  // 结束全键校准
  // * 铁律：官方 SDK 规范中退出校准严格只下发 calibrationEnd (0x0d) / GFSCalibration('Close')。
  //   严禁在此补充 GFSParamSave('Calibration')：未按完全键时的全 0 / 残缺 ADC 零点
  //   一旦被烧进板载基准扇区，会造成开机自检失败、HardFault 死锁乃至 Code 43 无法识别。
  async finishCalibration(options = {}) {
    if (!this.sdk || !this.connected) {
      this._calibrationActive = false;
      return false;
    }
    if (this._calibrationEndingPromise) {
      return await this._calibrationEndingPromise;
    }

    const maxAttempts = options?.maxAttempts || 2;
    const runExit = async () => {
      this._calibrationEnding = true;
      this._calibrationTransitioning = true;
      let lastErr = null;
      try {
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          if (!this.sdk || !this.connected) {
            this._calibrationActive = false;
            return false;
          }
          try {
            const res = await this._sendCalibrationEndOnce();
            if (res !== false) {
              this._calibrationActive = false;
              return res;
            }
          } catch (err) {
            lastErr = err;
            // 若主接口抛非超时错误，尝试 v2/v1 备用退出接口
            if (err?.message !== 'HID_TIMEOUT') {
              try {
                if (typeof this.sdk.globalSettingController?.GFSCalibration === 'function') {
                  await this._callWithTimeout(
                    this.sdk.globalSettingController.GFSCalibration('Close'),
                    600
                  );
                  this._calibrationActive = false;
                  return true;
                }
              } catch {}
            }
          }
          if (attempt + 1 < maxAttempts && this.connected) {
            await new Promise((r) => setTimeout(r, 40));
          }
        }
        if (lastErr) {
          console.error('结束校准失败 (含超时):', lastErr);
        }
        this._calibrationActive = false;
        return false;
      } finally {
        this._calibrationEnding = false;
        this._calibrationTransitioning = false;
        this._calibrationEndingPromise = null;
      }
    };

    this._calibrationEndingPromise = runExit();
    return await this._calibrationEndingPromise;
  }

  async stopCalibration(options = {}) {
    return await this.finishCalibration(options);
  }

  async exitCalibration(options = {}) {
    return await this.finishCalibration(options);
  }

  // 强制退出校准模式（紧急恢复正常按键输入）
  async forceExitCalibration() {
    return await this.finishCalibration({ force: true, maxAttempts: 2 });
  }

  // 恢复出厂设置 (调用官方 SDK 接口 GFSRestore: 'All' | 'Performance' | 'Layout' | 'Calibration')
  // * 铁律 2 第 2 条：GFSRestore 已在固件侧完成擦除与重载，严禁紧跟一条 GFSParamSave。
  //   'All' / 'Calibration' 一律不再补写；局部复位如需固化，也必须跨过 400ms 静默窗口。
  async restoreFactory(target = 'All') {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.GFSRestore !== 'function') return false;
      const res = await this.sdk.GFSRestore(target);

      // 静默窗口：复位期间禁止任何后续指令
      await new Promise((r) => setTimeout(r, 400));

      // 仅对局部复位做一次延后固化；整机/校准复位由固件自行落盘
      if (target === 'Performance' || target === 'Layout' || target === 'Lighting' || target === 'HigherKey' || target === 'Macro') {
        try {
          await this.paramSave(target);
        } catch (saveErr) {
          console.warn(`[SparkLink HID] 复位后补写 ${target} 分区失败 (可忽略):`, saveErr);
        }
      }

      console.log(`[SparkLink HID] 成功执行恢复出厂设置 (${target}):`, res);
      return true;
    } catch (e) {
      console.error('执行恢复出厂设置失败:', e);
    }
    return false;
  }

  // 一键键盘输入急救（解除按键无法打字 / 校准挂起锁定）
  // * 所有复位指令之间保持 400ms 间隔，杜绝连续复位触发扇区写冲突与看门狗超时
  async emergencyInputRecovery() {
    if (!this.sdk || !this.connected) return false;
    try {
      // 1. 安静退出校准（calibrationEnd 不落盘）
      if (this._calibrationActive || typeof this.sdk.calibrationEnd === 'function') {
        await this.finishCalibration();
        await new Promise((r) => setTimeout(r, 400));
      }

      // 2. 依次恢复性能与布局分区，每条之间留出固件处理时间
      if (typeof this.sdk.GFSRestore === 'function') {
        await this.sdk.GFSRestore('Performance');
        await new Promise((r) => setTimeout(r, 400));
        await this.sdk.GFSRestore('Layout');
        await new Promise((r) => setTimeout(r, 400));
      }
      return true;
    } catch (e) {
      console.error('一键急救执行失败:', e);
      return false;
    }
  }

  // 获取键盘支持的轴体列表 (官方 SDK 硬件探针接口 ServiceKeyboard.getAxisList)
  // 返回 { hasAxisSetting: boolean, axisList: number[] }
  async getAxisList() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getAxisList === 'function') {
        const res = await this.sdk.getAxisList();
        if (res) {
          const list = Array.isArray(res) ? res : (res.axisList || res.list || []);
          return {
            hasAxisSetting: res.hasAxisSetting ?? (list.length > 0),
            axisList: list,
            list: list,
          };
        }
      }
    } catch (e) {
      console.warn('获取键盘硬件轴体列表失败:', e);
    }
    return null;
  }

  // 获取当前默认轴体
  async getDefaultAxis() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getDefaultAxis === 'function') {
        return await this.sdk.getDefaultAxis();
      }
    } catch (e) {
      console.warn('获取默认轴体失败:', e);
    }
    return null;
  }

  // 设置键盘默认轴体并提交板载 Flash
  async setDefaultAxis(axisId) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setDefaultAxis === 'function') {
        const res = await this.sdk.setDefaultAxis(axisId);
        // 仅需固化 Axis 分区；Performance 已由调用方的批量写入统一提交，避免一次操作擦 4 次扇区
        try {
          await this.paramSave('Axis');
        } catch (e) {}
        return res;
      }
    } catch (e) {
      console.error('设置默认轴体失败:', e);
      return false;
    }
  }

  // 安全带超时包装工具函数，杜绝任何单行未响应或挂起导致 HID 轮询通道卡死
  _callWithTimeout(promise, timeoutMs = 200) {
    if (!promise || typeof promise.then !== 'function') return promise;
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('HID_TIMEOUT')), timeoutMs)),
    ]);
  }

  // 获取指定行校准状态 (Calibration，100% 对齐 1.1.4 原生实现)
  async getCalibrationStatus(row = 0) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getCalibrationStatus === 'function') {
        return await this.sdk.getCalibrationStatus({ row });
      }
      if (this.sdk.performanceController && typeof this.sdk.performanceController.getCalibrationStatus === 'function') {
        return await this.sdk.performanceController.getCalibrationStatus({ row });
      }
    } catch (e) {
      return null;
    }
  }

  // 批量获取全键盘硬件校准状态矩阵 (支持 getRm6X21Calibration 或逐行安全采集)
  async getAllCalibrationStatus(rows = [0, 1, 2, 3, 4, 5]) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getRm6X21Calibration === 'function') {
        try {
          const rm = await this.sdk.getRm6X21Calibration();
          if (rm && (rm.calibrations || rm.data)) return rm;
        } catch (e) {}
      }
      const map = {};
      for (const row of rows) {
        try {
          const res = await this.getCalibrationStatus(row);
          if (res && Array.isArray(res.data)) {
            map[row] = res.data;
          }
        } catch (e) {}
        await new Promise((r) => setTimeout(r, 4));
      }
      return map;
    } catch (e) {
      return null;
    }
  }

  // 获取指定行 ADC 霍尔电压原始读数采样
  // * 必须带超时：该校验是校准页 40ms 轮询的核心，单次丢包若无 fallback 会挂死整条轮询链
  async getADCSample(row = 0) {
    if (!this.sdk || !this.connected || this._calibrationTransitioning || this._calibrationEnding) return null;
    try {
      if (typeof this.sdk.getADC === 'function') {
        return await this._callWithTimeout(this.sdk.getADC({ row }), 400);
      }
      if (typeof this.sdk.getADCSample === 'function') {
        return await this._callWithTimeout(this.sdk.getADCSample({ row }), 400);
      }
      if (this.sdk.performanceController && typeof this.sdk.performanceController.getADC === 'function') {
        return await this._callWithTimeout(this.sdk.performanceController.getADC({ row }), 400);
      }
    } catch (e) {
      return null;
    }
  }

  // 获取指定行实时行程读数 (Route)
  async getRoute(row = 0) {
    if (!this.sdk || !this.connected || this._calibrationTransitioning || this._calibrationEnding) return null;
    try {
      if (typeof this.sdk.getRoute === 'function') {
        return await this._callWithTimeout(this.sdk.getRoute({ row }), 400);
      }
      if (this.sdk.performanceController && typeof this.sdk.performanceController.getRoute === 'function') {
        return await this._callWithTimeout(this.sdk.performanceController.getRoute({ row }), 400);
      }
    } catch (e) {
      return null;
    }
  }

  // 获取指定行按键状态
  async getKeyStatus(row = 0) {
    if (!this.sdk || !this.connected || this._calibrationTransitioning || this._calibrationEnding) return null;
    try {
      if (typeof this.sdk.getKeyStatus === 'function') {
        return await this._callWithTimeout(this.sdk.getKeyStatus({ row }), 400);
      }
      if (this.sdk.performanceController && typeof this.sdk.performanceController.getKeyStatus === 'function') {
        return await this._callWithTimeout(this.sdk.performanceController.getKeyStatus({ row }), 400);
      }
    } catch (e) {
      return null;
    }
  }

  // 获取当前灯光参数 (从键盘板载内存读取)
  async getLightingBase(area = 'Keyboard', config = 'Base', lamp = 'SingleLighting') {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getLightingBase === 'function') {
        const res = await this.sdk.getLightingBase({ area, config, lamp });
        if (res && res.data) return res.data;
        return res;
      }
    } catch (e) {
      console.warn('获取当前灯光参数失败:', e);
    }
    return null;
  }

  // 设置灯光模式 (lamp 自动识别单/双灯)
  async setLightingBase(area, mode, luminance, speed, lamp = 'SingleLighting', extra = {}) {
    if (!this.sdk || !this.connected) return false;
    try {
      // 记录双灯状态，杜绝模式切换时丢失上灯或下灯状态被强制全开
      let openVal = extra.open || 'Open';
      if (lamp === 'DoubleLighting') {
        if (openVal === 'OpenUp' || openVal === 'OpenDown' || openVal === 'Open' || openVal === 'Close') {
          this.lastDoubleLightOpen = openVal;
        } else if (openVal === true) {
          openVal = this.lastDoubleLightOpen && this.lastDoubleLightOpen !== 'Close' ? this.lastDoubleLightOpen : 'Open';
        } else if (openVal === false) {
          openVal = 'Close';
        }
      }
      const res = await this.sdk.setLightingBase({
        area: area || 'Keyboard',
        config: 'Base',
        lamp: lamp || 'SingleLighting',
        data: {
          open: openVal,
          mode: mode ?? 0,
          luminance: luminance ?? 80,
          speed: speed ?? 50,
          direction: extra.direction || 'Forward',
          selectStaticColor: extra.selectStaticColor ?? 0,
          primaryColor: extra.primaryColor || { R: 255, G: 61, B: 61 },
        },
      });
      // * 修正：GFSParamSave 只接受枚举字符串（SDK 内部按字符串查表），
      //   传 { key: 'Lighting' } 会取不到枚举而落成 0（= All），造成全分区误擦写。
      //   同时改为合并防抖落盘：亮度/速度滑块连续拖拽只写一次 Flash。
      this._scheduleLightingSave();
      return res;
    } catch (e) {
      console.error('设置灯效失败:', e);
      return false;
    }
  }

  // 设置键盘/装饰灯调色板预设颜色 (固件协议严格要求 8 颗静态色槽位 0~7)
  // staticColors: [{ R, G, B, H }] 或 8 个 (或 7 个) hex 字符串
  async setLightingPalette(area = 'Keyboard', staticColors = []) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setLightingPalette !== 'function') return false;
      const colors8 = Array.isArray(staticColors) ? [...staticColors] : [];
      while (colors8.length < 8) {
        colors8.push(colors8[colors8.length - 1] || '#FF3D3D');
      }
      const formattedColors = colors8.slice(0, 8).map((c, idx) => {
        if (typeof c === 'string') {
          const cleanHex = (c.startsWith('#') ? c.slice(1) : c) || 'FF3D3D';
          const r = parseInt(cleanHex.slice(0, 2), 16) || 0;
          const g = parseInt(cleanHex.slice(2, 4), 16) || 0;
          const b = parseInt(cleanHex.slice(4, 6), 16) || 0;
          return { R: r, G: g, B: b, H: idx };
        }
        return { R: c.R ?? 255, G: c.G ?? 61, B: c.B ?? 61, H: c.H ?? idx };
      });

      const res = await this.sdk.setLightingPalette({
        area: area || 'Keyboard',
        config: 'Palette',
        data: {
          paletteLight: {
            staticColors: formattedColors,
          },
          staticColors: formattedColors,
        },
      });

      // 同上：枚举字符串 + 合并防抖
      this._scheduleLightingSave();

      return res;
    } catch (e) {
      console.error('设置调色板预设失败:', e);
      return false;
    }
  }

  // 探测键盘灯光区域 (主键盘 + 上下装饰灯带)，返回 [{ index, count, rows, cols }]
  async getLightingAreas() {
    if (!this.sdk || !this.connected) return [];
    try {
      if (typeof this.sdk.getLightingArea !== 'function') return [];
      const res = await this.sdk.getLightingArea();
      return (res && Array.isArray(res.areas)) ? res.areas : [];
    } catch (e) {
      console.warn('探测灯光区域失败:', e);
      return [];
    }
  }

  // 探测是否单键双灯设计 (AE64-MAX 为上下双灯珠)
  // 返回 1 = 双灯，0 = 单灯；失败返回 null
  async isDoubleLighting() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getDoubleLighting !== 'function') return null;
      const res = await this.sdk.getDoubleLighting();
      return res?.doubleLighting ?? null;
    } catch (e) {
      console.warn('探测双灯状态失败:', e);
      return null;
    }
  }

  // 设置装饰灯带自定义颜色 (AE64-MAX 上下双灯设计)
  // area 索引对应 Decorate1/2/...，rows/cols 由 getLightingAreas 返回
  // ledEntries: [{ index, hex }]，index 为 0-based LED 序号
  async setDecorateCustom(areaIndex, rows, cols, ledEntries, totalLeds) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setDecorate1Custom !== 'function') return false;
      const hexToRgb = (hex) => {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
        if (!m) return { R: 0, G: 0, B: 0, isCustom: false };
        const n = parseInt(m[1], 16);
        return { R: (n >> 16) & 255, G: (n >> 8) & 255, B: n & 255, isCustom: true };
      };
      const total = totalLeds || (rows * cols);
      const flat = Array.from({ length: Math.max(total, rows * cols) }, () => ({ R: 0, G: 0, B: 0, isCustom: false }));
      ledEntries.forEach((e) => {
        if (e.index >= 0 && e.index < flat.length && e.hex) flat[e.index] = hexToRgb(e.hex);
      });
      // 折叠成一维数组 -> rows 行 x cols 列
      const data = [];
      for (let r = 0; r < rows; r++) {
        data.push(flat.slice(r * cols, (r + 1) * cols));
      }
      const areaName = areaIndex <= 1 ? 'Decorate1' : `Decorate${areaIndex}`;
      return await this.sdk.setDecorate1Custom({
        area: areaName,
        protocol: 'Custom',
        data,
      });
    } catch (e) {
      console.error('设置装饰灯带失败:', e);
      return false;
    }
  }

  // 获取当前回报率 (Hz，如 8000, 4000)
  async getRateOfReturn() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getRateOfReturn === 'function') {
        const res = await this.sdk.getRateOfReturn();
        if (res && res.key) {
          return RATE_SDK_TO_HZ[res.key] || 8000;
        }
      }
    } catch (e) {
      console.warn('获取当前硬件回报率失败:', e);
    }
    return null;
  }

  // 获取硬件 USB 模式状态 (mode: 0=USB2.0, 1=USB3.0_8K, 2=USB3.0_16K, 3=USB3.0_32K; driverStatus: 0=未安装, 1=已安装)
  async getUSBModeStatus() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getUSBModeStatus === 'function') {
        const res = await this.sdk.getUSBModeStatus();
        if (res && typeof res === 'object') {
          this.usbModeStatus = res;
        }
        return res;
      }
    } catch (e) {
      console.warn('获取 USB 模式状态失败:', e);
    }
    return null;
  }

  // 获取板载存储的 USB 模式与回报率
  async getUSBModeStored() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getUSBModeStored === 'function') {
        return await this.sdk.getUSBModeStored();
      }
    } catch (e) {
      console.warn('获取 USB 模式存储信息失败:', e);
    }
    return null;
  }

  // 设置 USB 模式 (例如切换到 USB 3.0 16K/32K)
  async setUSBMode(mode, pollingRateKey) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setUSBMode === 'function') {
        const res = await this.sdk.setUSBMode(mode, pollingRateKey);
        return res;
      }
    } catch (e) {
      console.error('设置 USB 模式失败:', e);
    }
    return false;
  }

  // 关闭当前设备连接
  async closeDevice() {
    const closeEpoch = ++this._disconnectEpoch;
    this._clearPendingAutoConnectTimers();
    const prevClose = this._activeClosePromise;
    const prevConnect = this._activeConnectPromise;
    const pendingScan = this._connectableScanPromise;
    const devToClose = this.device;

    this.connected = false;
    this.device = null;
    this.deviceInfo = null;
    this._cachedWinKeyPos = null;
    this._isHardwareWinLock = false;
    this._calibrationActive = false;
    this._calibrationEnding = false;

    const closePromise = (async () => {
      try {
        if (prevClose) {
          await prevClose.catch(() => {});
        }
        if (prevConnect) {
          await prevConnect.catch(() => {});
        }
        if (pendingScan) {
          await pendingScan.catch(() => {});
        }
        try {
          if (this.sdk?.closeDevice) {
            await this.sdk.closeDevice().catch(() => {});
          }
        } catch (e) {}
        try {
          if (devToClose?.opened && typeof devToClose.close === 'function') {
            await devToClose.close().catch(() => {});
          }
        } catch (e) {}
        if (this._disconnectEpoch === closeEpoch) {
          this._resetDeviceHandle({ bumpEpoch: false });
        }
      } finally {
        this.emitChange();
      }
    })();

    this._activeClosePromise = closePromise;
    try {
      return await closePromise;
    } finally {
      if (this._activeClosePromise === closePromise) {
        this._activeClosePromise = null;
      }
    }
  }

  // 回报率切换自愈重连序列 (处理单片机 HighPollingRateReset 后的物理 USB 重新枚举与握手)
  async handleRateChangeResetSequence(lastDeviceInfo = {}) {
    if (this.isResettingRate) return;
    console.log('[SparkLink HID] 启动回报率切换平滑自愈重连序列...', lastDeviceInfo);
    this.isResettingRate = true;
    const pendingClose = this._activeClosePromise;
    const pendingConnect = this._activeConnectPromise;
    const pendingScan = this._connectableScanPromise;
    this._disconnectEpoch += 1;

    let connectedSuccess = false;
    try {
      if (pendingClose) {
        await pendingClose.catch(() => {});
      }
      if (pendingConnect) {
        await pendingConnect.catch(() => {});
      }
      if (pendingScan) {
        await pendingScan.catch(() => {});
      }

      // 1. 彻底释放旧的死句柄与死锁队列，确保 Windows HID 底层释放句柄
      this._clearAllSdkQueues();
      try {
        if (this.device && this.device.opened) {
          await this.device.close().catch(() => {});
        }
      } catch (e) {}

      this.connected = false;
      this.device = null;
      this._calibrationActive = false;
      this._calibrationEnding = false;
      this.emitChange();

      // 2. 单片机 USB PHY 重启需要物理时间，等待 700ms 避开硬件复位峰值
      await new Promise((r) => setTimeout(r, 700));

      // 3. 递进式探测重连 (多轮递进等待，给予 Windows USB 堆栈充足的重新枚举时间)
      const retryDelays = [400, 600, 800, 1000, 1200, 1500, 2000, 2500];

      for (let attempt = 0; attempt < retryDelays.length; attempt++) {
        if (this.connected && this.device) {
          console.log(`[SparkLink HID] 设备已在第 ${attempt} 轮自动重连成功！`);
          connectedSuccess = true;
          break;
        }

        console.log(`[SparkLink HID] 回报率重连探测 第 ${attempt + 1}/${retryDelays.length} 轮...`);
        try {
          // 先清理所有残留队列，确保本轮尝试处于最纯净的状态
          this._clearAllSdkQueues();

          // 优先使用 listAuthorizedDevices 获取已归一化并筛选出 vendor 接口的设备列表
          const authorizedList = await this.listAuthorizedDevices(true);
          let matchTarget = authorizedList.find((d) => {
            if (lastDeviceInfo.vendorId && d.vendorId === lastDeviceInfo.vendorId) {
              if (!lastDeviceInfo.productId || d.productId === lastDeviceInfo.productId) return true;
            }
            return false;
          }) || authorizedList.find((d) => SPARKLINK_VIDS.includes(d.vendorId));

          // 若归一化列表暂未命中，穿透读取 navigator.hid.getDevices() 并严格优先匹配 vendor usagePage
          if (!matchTarget && typeof navigator !== 'undefined' && navigator.hid) {
            const rawDevices = (await navigator.hid.getDevices()).filter((d) => !isExcludedDevice(d.vendorId, d.productId));
            const targetDevices = rawDevices.filter((d) => {
              if (lastDeviceInfo.vendorId && d.vendorId === lastDeviceInfo.vendorId) {
                if (!lastDeviceInfo.productId || d.productId === lastDeviceInfo.productId) return true;
              }
              return SPARKLINK_VIDS.includes(d.vendorId);
            });

            if (targetDevices.length > 0) {
              // 严格优先选择具有厂商通信集合的 HID 接口
              matchTarget = targetDevices.find((d) =>
                d.collections?.some((c) => c.usagePage === SPARKLINK_USAGE_PAGE || (c.usagePage >= 0xff00 && c.usagePage <= 0xffff))
              ) || targetDevices[0];
            }
          }

          if (matchTarget) {
            const rawDev = matchTarget.hidDevice || matchTarget.data || matchTarget;
            console.log('[SparkLink HID] 发现重连后的新 USB 句柄:', rawDev.productName, rawDev.vendorId, rawDev.productId);

            // 传入 allowDuringReset = true 允许在自愈重连序列中建立物理连接
            const success = await this.autoConnect(rawDev, true);
            if (success && this.connected && this.device) {
              console.log('[SparkLink HID] 回报率切换后自愈重连成功！');
              connectedSuccess = true;
              break;
            }
          }
        } catch (err) {
          console.warn(`[SparkLink HID] 探测重连第 ${attempt + 1} 轮异常:`, err);
        }

        await new Promise((r) => setTimeout(r, retryDelays[attempt]));
      }
    } finally {
      this.isResettingRate = false;
      this.emitChange();
    }

    // 如果自愈序列全部耗尽仍未连上，触发全局刷新作为兜底保底
    if (!connectedSuccess) {
      console.warn('[SparkLink HID] 回报率自愈重连轮次耗尽，触发兜底设备扫描');
      try {
        if (typeof window !== 'undefined' && typeof window.__refreshAuthorizedDevices === 'function') {
          window.__refreshAuthorizedDevices(true);
        }
      } catch (e) {}
    }
  }

  // 设置硬件回报率
  // * 官方规约：USB 3.0 设备只能走 setUSBMode('USB3_0_8K'|'USB3_0_16K'|'USB3_0_32K')，且该模式不接受
  //   pollingRate 参数（合法枚举仅 R8KHz~R125Hz，R16KHz/R32KHz 并不存在）；
  //   USB 2.0 设备才使用 setRateOfReturn('R8KHz'...)。两者不可同时下发。
  async setRateOfReturn(rateHz) {
    if (!this.sdk || !this.connected) return false;
    // 回报率重连序列进行中，拒绝再次切换，避免多条序列互相 close 句柄
    if (this.isResettingRate) {
      console.warn('[SparkLink HID] 回报率自愈重连进行中，忽略新的切换请求');
      return false;
    }
    try {
      const sdkKey = RATE_HZ_TO_SDK[rateHz] || 'R8KHz';
      const lastVendorId = this.device?.vendorId;
      const lastProductId = this.device?.productId;
      const lastProductName = this.device?.productName;

      let applied = false;

      // 16K / 32K 属 USB 3.0 专属档位：只下发 setUSBMode，不传非法 pollingRate，也不再补 setRateOfReturn
      const usb3Mode = rateHz === 32000 ? 'USB3_0_32K' : (rateHz === 16000 ? 'USB3_0_16K' : null);
      if (usb3Mode && typeof this.sdk.setUSBMode === 'function') {
        try {
          await this.sdk.setUSBMode(usb3Mode);
          applied = true;
        } catch (e) {
          console.warn(`下发 setUSBMode ${usb3Mode} 失败，回退 setRateOfReturn:`, e);
        }
      }

      // USB 2.0 及 8K 以下档位：使用 setRateOfReturn（仅当未走 USB3 模式时）
      if (!applied) {
        if (typeof this.sdk.setRateOfReturn !== 'function') return false;
        const res = await this.sdk.setRateOfReturn(sdkKey);
        console.log(`[SparkLink HID] 成功设置回报率为 ${rateHz}Hz (${sdkKey}):`, res);
      } else {
        console.log(`[SparkLink HID] 已通过 setUSBMode 设置回报率 ${rateHz}Hz (${usb3Mode})`);
      }

      // 清理断开可能残留的多余指令
      this._clearAllSdkQueues();

      // 启动自愈重连序列（USB PHY 复位后重新枚举）；内部自带 isResettingRate 互斥
      this.handleRateChangeResetSequence({
        vendorId: lastVendorId,
        productId: lastProductId,
        productName: lastProductName,
        rateHz
      });

      return true;
    } catch (e) {
      console.error('设置硬件回报率失败:', e);
      this._clearAllSdkQueues();
    }
    return false;
  }

  // 获取灯光休眠时间 (分钟)
  async getLightingSleepTime() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getLightingSleepTime === 'function') {
        return await this.sdk.getLightingSleepTime();
      }
    } catch (e) {
      console.warn('获取休眠时间失败:', e);
    }
    return null;
  }

  // 设置灯光休眠时间并提交闪存 (0=永不休眠)
  async setLightingSleepTime(minutes) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setLightingSleepTime === 'function') {
        const res = await this.sdk.setLightingSleepTime(Number(minutes) || 0);
        // 与其它灯光写入合并落盘，避免拖动滑块时反复擦写灯光分区
        this._scheduleLightingSave();
        return res !== undefined;
      }
    } catch (e) {
      console.error('设置休眠时间失败:', e);
    }
    return false;
  }

  // 获取系统模式 ('WIN' | 'MAC')
  async getSystemType() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getSystemType === 'function') {
        return await this.sdk.getSystemType();
      }
    } catch (e) {
      console.warn('获取系统模式失败:', e);
    }
    return null;
  }

  // 设置系统模式 ('WIN' | 'MAC')
  async setSystemType(sys = 'WIN') {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setSystemType === 'function') {
        const res = await this.sdk.setSystemType(sys);
        try {
          await this.paramSave('Layout');
        } catch (e) {}
        return res !== undefined;
      }
    } catch (e) {
      console.error('设置系统模式失败:', e);
    }
    return false;
  }

  // 切换目标星闪键盘外设 (支持用户在顶部/侧栏快捷切换)
  // GAP-2: 同设备直接复用；切换异设备时先关闭旧句柄并立即清理连接态，失败时保持干净的未连接态而非 split-brain
  async switchDevice(targetDevice) {
    if (!targetDevice) return false;
    console.log('[SparkLink HID] 切换目标设备:', targetDevice);
    const rawTarget = targetDevice.hidDevice || targetDevice.data || targetDevice;
    const prevDevice = this.device;

    // 若目标正是当前已连接且物理打开的同一设备句柄，直接复用，不关闭也不清空设备信息
    if (prevDevice && this.connected && prevDevice.opened && prevDevice === rawTarget) {
      return true;
    }

    // 切换设备前若旧设备仍处于校准模式，必须先退出校准，防止离开后旧键盘停留在锁键状态
    if (prevDevice && prevDevice !== rawTarget && this._calibrationActive) {
      await this.finishCalibration({ force: true }).catch(() => {});
    }

    // 切换至新设备前先关闭旧 WebHID 句柄，防止句柄泄漏
    if (prevDevice && prevDevice !== rawTarget && typeof prevDevice.close === 'function') {
      try {
        if (prevDevice.opened) await prevDevice.close();
      } catch (closeErr) {
        console.warn('[SparkLink HID] 关闭旧设备句柄失败 (switchDevice):', closeErr);
      }
    }

    // 一旦开始切换离开旧设备，立即清理连接状态与元数据，防止 close() 抛错时
    // _isSameConnectedTarget 误判或后续失败留下 split-brain 脏状态
    this._resetDeviceHandle({ bumpEpoch: false });
    this.deviceProfile = null;

    try {
      const result = await this.autoConnect(targetDevice);
      if (!result || !this.connected) {
        console.warn('[SparkLink HID] switchDevice 目标设备连接失败，已重置为未连接状态');
        this._resetDeviceHandle({ bumpEpoch: false });
        this.deviceProfile = null;
        this.emitChange();
        return false;
      }
      return result;
    } catch (err) {
      console.error('[SparkLink HID] switchDevice 异常:', err);
      this._resetDeviceHandle({ bumpEpoch: false });
      this.deviceProfile = null;
      this.emitChange();
      return false;
    }
  }

  // 获取完整硬件参数 (含出厂 SN 码、固件版本、PCB 版本、板载 ID、特性)
  async getHardwareInfo() {
    if (this.deviceInfo && (this.deviceInfo.name || this.deviceInfo.sn)) return this.deviceInfo;
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getDevicesInfo === 'function') {
        const info = await this.sdk.getDevicesInfo();
        const chipUsbName = cleanHardwareString(this.device?.productName);
        if (info) {
          const resolvedHwName = resolveHardwareNameOnly({
            hardwareInfo: info,
            hidDevice: this.device,
          }) || chipUsbName || '';
          this.deviceInfo = {
            ...info,
            name: resolvedHwName,
            model: cleanHardwareString(info.model) || resolvedHwName,
            productName: chipUsbName || resolvedHwName,
            sn: info.sn || this.device?.serialNumber || '',
          };
          return this.deviceInfo;
        }
      }
    } catch (e) {
      console.warn('获取硬件信息失败:', e);
    }
    return this.deviceInfo || null;
  }

  // ==================== 快捷指令 (Macro) 硬件单片机通信与板载 Flash 闪存持久化 ====================

  // 获取宏空间信息 (组数与容量)
  async getMacroSpaceInfo() {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getMacroSpaceInfo === 'function') {
        return await this.sdk.getMacroSpaceInfo();
      }
    } catch (e) {
      console.warn('[SparkLink HID] 获取宏空间信息失败:', e);
    }
    return null;
  }

  // 获取单个宏的模式元数据
  async getMacroMode(macroId = 0) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getMacroMode === 'function') {
        return await this.sdk.getMacroMode({ macroId });
      }
    } catch (e) {
      console.warn(`[SparkLink HID] 获取宏 M${macroId} 模式失败:`, e);
    }
    return null;
  }

  // 设置单个宏的模式元数据 (包含 mode 0~5, repNum, actNum, valid)
  async setMacroMode({ macroId, actNum = 0, repNum = 1, mode = 0, valid = 1 }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setMacroMode === 'function') {
        const payload = {
          macroId,
          actNum: Number(actNum) || 0,
          repNum: (mode === 4 || mode === 5) ? 65535 : Math.max(1, Math.min(9999, Number(repNum) || 1)),
          mode: Number(mode) || 0,
          valid: valid ? 1 : 0,
        };
        const res = await this.sdk.setMacroMode(payload);
        return res;
      }
    } catch (e) {
      console.error(`[SparkLink HID] 下发宏 M${macroId} 模式失败:`, e);
    }
    return false;
  }

  // 分包读取宏动作数据 (单包最多 15 个动作)
  async getMacroData({ macroId, offset = 0 }) {
    if (!this.sdk || !this.connected) return null;
    try {
      if (typeof this.sdk.getMacroData === 'function') {
        return await this.sdk.getMacroData({ macroId, offset });
      }
    } catch (e) {
      console.warn(`[SparkLink HID] 读取宏 M${macroId} 动作包 offset=${offset} 失败:`, e);
    }
    return null;
  }

  // 分包写入宏动作数据 (每包 15 个动作，每动作 4 字节 UInt32 小端序)
  async setMacroData({ macroId, actions = [] }) {
    if (!this.sdk || !this.connected) return false;
    try {
      if (typeof this.sdk.setMacroData === 'function') {
        const total = actions.length;
        const chunksCount = Math.ceil(total / 15);
        if (chunksCount === 0) {
          await this.sdk.setMacroData({ macroId, offset: 0, actions: [] });
          return true;
        }
        for (let offset = 0; offset < chunksCount; offset++) {
          const chunk = actions.slice(offset * 15, (offset + 1) * 15);
          await this.sdk.setMacroData({
            macroId,
            offset,
            actions: chunk,
          });
          if (offset < chunksCount - 1) {
            await new Promise((r) => setTimeout(r, 35));
          }
        }
        return true;
      }
    } catch (e) {
      console.error(`[SparkLink HID] 写入宏 M${macroId} 动作失败:`, e);
    }
    return false;
  }

  // 完整下发宏模式与动作，并写入单片机板载 Flash 持久化
  async saveMacroToHardware(macroId, { mode = 0, repNum = 1, actions = [] }) {
    if (!this.sdk || !this.connected) {
      console.warn('[SparkLink HID] 键盘未连接，仅本地暂存宏数据');
      return { success: false, reason: 'disconnected' };
    }
    try {
      console.log(`[SparkLink HID] 开始下发宏 M${macroId} 到单片机: mode=${mode}, repNum=${repNum}, actions=${actions.length}`);

      // 1. 下发宏模式与动作总数
      const modeRes = await this.setMacroMode({
        macroId,
        actNum: actions.length,
        repNum: (mode === 4 || mode === 5) ? 65535 : (repNum || 1),
        mode,
        valid: actions.length > 0 ? 1 : 0,
      });

      // 硬件时序保护：等待单片机 EEPROM / RAM 头信息落锁
      await new Promise((r) => setTimeout(r, 45));

      // 2. 分包下发动作序列 (15 actions/packet)
      const dataRes = await this.setMacroData({
        macroId,
        actions,
      });

      await new Promise((r) => setTimeout(r, 45));

      // 3. 核心：提交板载 Flash 持久化 (GFSParamSave('Macro'))
      let flashSaved = false;
      try {
        const saveRes = await this.paramSave('Macro');
        flashSaved = saveRes !== false;
      } catch (e) {
        console.warn('[SparkLink HID] GFSParamSave(Macro) 提交失败:', e);
      }

      await new Promise((r) => setTimeout(r, 45));

      // 4. 关键：真实硬件回读校验（Verify after Write），对齐官方驱动状态规约
      let verified = false;
      let readBackActNum = 0;
      try {
        const checkMode = await this.sdk.getMacroMode({ macroId });
        readBackActNum = checkMode?.actNum || 0;
        verified = (actions.length === 0) 
          ? (!checkMode?.valid || readBackActNum === 0) 
          : (!!checkMode?.valid && readBackActNum === actions.length);
        console.log(`[SparkLink HID] 宏 M${macroId} 硬件回读校验: verified=${verified}, valid=${checkMode?.valid}, actNum=${readBackActNum}/${actions.length}`);
      } catch (err) {
        console.warn(`[SparkLink HID] 宏 M${macroId} 硬件回读校验跳过:`, err);
      }

      console.log(`[SparkLink HID] 宏 M${macroId} 写入单片机完成: modeRes=${!!modeRes}, dataRes=${!!dataRes}, flashSaved=${flashSaved}, verified=${verified}`);
      return { success: true, flashSaved, verified, actNum: readBackActNum, hardwareActionsCount: actions.length };
    } catch (e) {
      console.error(`[SparkLink HID] 下发宏 M${macroId} 异常:`, e);
      return { success: false, error: e };
    }
  }

  // 清除单个板载宏数据并提交持久化
  async clearMacroHardware(macroId) {
    if (!this.sdk || !this.connected) return false;
    try {
      await this.setMacroMode({
        macroId,
        actNum: 0,
        repNum: 1,
        mode: 0,
        valid: 0,
      });
      await new Promise((r) => setTimeout(r, 40));
      await this.setMacroData({
        macroId,
        actions: [],
      });
      await new Promise((r) => setTimeout(r, 40));
      await this.paramSave('Macro');
      return true;
    } catch (e) {
      console.error(`[SparkLink HID] 清除宏 M${macroId} 失败:`, e);
      return false;
    }
  }

  // 从单片机硬件完整读取全部 M0~M15 宏数据（严格串行 + 时序保护，避免并发导致 WebHID 丢失响应）
  async getMacroAllData(total = 16) {
    if (!this.sdk || !this.connected) return null;
    try {
      console.log(`[SparkLink HID] 正在从单片机串行读取全部 M0~M${total - 1} 快捷指令数据...`);
      const list = [];
      for (let macroId = 0; macroId < total; macroId++) {
        try {
          const modeInfo = await this.sdk.getMacroMode({ macroId });
          const actNum = modeInfo?.actNum || 0;
          const chunksCount = Math.ceil(actNum / 15);
          const rawActions = [];
          if (chunksCount > 0) {
            for (let offset = 0; offset < chunksCount; offset++) {
              const cr = await this.sdk.getMacroData({ macroId, offset });
              if (cr && Array.isArray(cr.macros)) {
                rawActions.push(...cr.macros);
              }
              if (offset < chunksCount - 1) {
                await new Promise((r) => setTimeout(r, 15));
              }
            }
          }
          // 过滤单片机填充空白 (0, 0, 0)
          const actions = rawActions.filter((a) => !(a.keyCode === 0 && a.delay === 0 && a.status === 0));
          list.push({
            macroId,
            name: `M${macroId}`,
            mode: modeInfo?.mode ?? 0,
            valid: !!modeInfo?.valid && actions.length > 0,
            actNum: actions.length,
            repNum: modeInfo?.repNum ?? 1,
            actions,
          });
        } catch (err) {
          console.warn(`[SparkLink HID] 读取宏 M${macroId} 失败:`, err);
          list.push({
            macroId,
            name: `M${macroId}`,
            mode: 0,
            valid: false,
            actNum: 0,
            repNum: 1,
            actions: [],
            readError: true, // 读取失败 ≠ 该槽位为空，调用方不可据此清空本地数据
          });
        }
        await new Promise((r) => setTimeout(r, 15));
      }
      return list;
    } catch (e) {
      console.error('[SparkLink HID] 获取全部宏数据失败:', e);
      return null;
    }
  }
}

export const keyboardService = new KeyboardService();
if (typeof window !== 'undefined') {
  window.__keyboardService = keyboardService;
}
