// 真实可连接与可配置星闪设备过滤与轻量非破坏性硬件探针工具
// 严禁在探测非活跃设备时调用 KeyboardSDK / sdk.init()，防止污染全局 DeviceBase / HidService 单例。

import {
  SPARKLINK_USAGE_PAGE,
  isExcludedDevice,
  isMouseDevice,
  isSupportedSparklinkDevice,
} from '../constants/deviceProfiles.js';
import { cleanHardwareString, resolveHardwareNameOnly } from './deviceName.js';

export function hasVendorCollection(device) {
  if (!device || !Array.isArray(device.collections)) return false;
  return device.collections.some(
    (c) =>
      c &&
      (c.usagePage === SPARKLINK_USAGE_PAGE ||
        (c.usagePage >= 0xff00 && c.usagePage <= 0xffff))
  );
}

export function isValidProbeSN(sn) {
  if (!sn) return false;
  const str = cleanHardwareString(sn);
  if (
    !str ||
    str === '--' ||
    str === 'unknown' ||
    str === 'undefined' ||
    str === '[未知/出厂未标定]'
  ) {
    return false;
  }
  if (/^0+$/.test(str)) {
    return false;
  }
  return str.length >= 3;
}

export function isConfigurableCandidate(device, predicates = {}) {
  if (!device || device.vendorId == null || device.productId == null) return false;
  const checkExcluded = predicates.isExcluded || isExcludedDevice;
  const checkMouse = predicates.isMouse || isMouseDevice;
  const checkSupported = predicates.isSupported || isSupportedSparklinkDevice;

  if (checkExcluded(device.vendorId, device.productId)) return false;
  if (checkMouse(device.vendorId, device.productId)) return false;
  if (!checkSupported(device.vendorId, device.productId)) return false;
  if (!hasVendorCollection(device)) return false;
  return true;
}

export function buildGetDeviceInfoPacket() {
  const pkt = new Uint8Array(64);
  pkt[0] = 0x01;
  pkt[1] = 0x02;
  return pkt;
}

function toUint8Array(raw) {
  if (!raw) return null;
  if (raw instanceof Uint8Array) return raw;
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw);
  }
  if (Array.isArray(raw)) {
    return new Uint8Array(raw);
  }
  return null;
}

export function parseDeviceInfoReport(rawDataViewOrBytes, usagePage = SPARKLINK_USAGE_PAGE) {
  let bytes = toUint8Array(rawDataViewOrBytes);
  if (!bytes) return null;

  if (
    usagePage !== 0xffb0 &&
    usagePage !== 0xff80 &&
    bytes.length > 4 &&
    (
      !(bytes[0] === 0x01 && bytes[1] === 0x02) ||
      (bytes.length >= 68 && bytes[4] === 0x01 && bytes[5] === 0x02)
    )
  ) {
    bytes = bytes.slice(4);
  }

  if (bytes.length < 29 || bytes[0] !== 0x01 || bytes[1] !== 0x02) {
    return null;
  }

  const type = bytes[2];
  const subType = bytes[3];
  const boardId =
    ((bytes[7] << 0) | (bytes[6] << 8) | (bytes[5] << 16) | (bytes[4] << 24)) >>> 0;
  const appVersion = Array.from(bytes.slice(8, 12)).join('.');
  const pcbVersion = Array.from(bytes.slice(12, 16)).join('-');
  const runModeVersion = bytes[16];
  const sn = Array.from(bytes.slice(17, 29)).join('');

  return {
    type,
    subType,
    boardId,
    appVersion,
    pcbVersion,
    runModeVersion,
    sn,
  };
}

function isSamePhysicalDevice(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (
    a.vendorId != null &&
    a.productId != null &&
    a.vendorId === b.vendorId &&
    a.productId === b.productId &&
    b.opened
  ) {
    return true;
  }
  return false;
}

function withTimeout(promise, ms, timeoutLabel) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(timeoutLabel)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export async function probeDeviceConnectable(rawDev, options = {}) {
  const {
    activeContext = null,
    isBusy = false,
    openTimeoutMs = 800,
    probeTimeoutMs = 700,
    predicates = {},
  } = options;

  if (!isConfigurableCandidate(rawDev, predicates)) {
    return { connectable: false, reason: 'not_configurable_candidate' };
  }

  // Fast-path: active connected session — NEVER touch open/close/sendReport/listeners
  if (activeContext?.connected && isSamePhysicalDevice(rawDev, activeContext.device)) {
    const activeSn = cleanHardwareString(activeContext.deviceInfo?.sn || rawDev.serialNumber);
    const snValid = isValidProbeSN(activeSn);
    const hardwareName = resolveHardwareNameOnly({
      hardwareInfo: activeContext.deviceInfo,
      hidDevice: rawDev,
    });
    return {
      connectable: snValid,
      connected: snValid,
      sn: snValid ? activeSn : '',
      deviceInfo: activeContext.deviceInfo || null,
      hardwareName,
      reason: snValid ? 'active_session' : 'invalid_sn',
    };
  }

  if (isBusy) {
    return { connectable: false, deferred: true, reason: 'busy' };
  }

  if (typeof rawDev.open !== 'function' || typeof rawDev.sendReport !== 'function') {
    return { connectable: false, reason: 'missing_webhid_io' };
  }

  let openedByProbe = false;
  let listener = null;
  let probeTimer = null;

  try {
    if (!rawDev.opened) {
      let openTimedOut = false;
      const openAttempt = Promise.resolve().then(() => rawDev.open());
      openAttempt.then(
        () => {
          if (
            openTimedOut &&
            rawDev.opened &&
            typeof rawDev.close === 'function' &&
            !isSamePhysicalDevice(rawDev, activeContext?.device)
          ) {
            return rawDev.close().catch(() => {});
          }
        },
        () => {
          // 防止超时后延迟 reject 产生未捕获 Promise 异常
        }
      );
      try {
        await withTimeout(openAttempt, openTimeoutMs, 'open_timeout');
        openedByProbe = true;
      } catch (openErr) {
        if (openErr?.message === 'open_timeout') {
          openTimedOut = true;
        }
        throw openErr;
      }
    }

    if (!rawDev.opened) {
      return { connectable: false, reason: 'not_opened' };
    }

    const vendorCol = rawDev.collections?.find(
      (c) => c && (c.usagePage === SPARKLINK_USAGE_PAGE || (c.usagePage >= 0xff00 && c.usagePage <= 0xffff))
    );
    const usagePage = vendorCol?.usagePage ?? SPARKLINK_USAGE_PAGE;

    const parsed = await new Promise((resolve) => {
      let settled = false;
      const finish = (val) => {
        if (settled) return;
        settled = true;
        if (probeTimer) {
          clearTimeout(probeTimer);
          probeTimer = null;
        }
        if (listener && typeof rawDev.removeEventListener === 'function') {
          try {
            rawDev.removeEventListener('inputreport', listener);
          } catch {}
          listener = null;
        }
        resolve(val);
      };

      listener = (event) => {
        const info = parseDeviceInfoReport(event?.data, usagePage);
        if (info) {
          finish(info);
        }
      };

      if (typeof rawDev.addEventListener === 'function') {
        rawDev.addEventListener('inputreport', listener);
      }

      probeTimer = setTimeout(() => finish(null), probeTimeoutMs);

      Promise.resolve(rawDev.sendReport(0, buildGetDeviceInfoPacket())).catch(() => {
        finish(null);
      });
    });

    if (!parsed) {
      return { connectable: false, reason: 'probe_timeout' };
    }

    const sn = cleanHardwareString(parsed.sn);
    if (!isValidProbeSN(sn)) {
      return { connectable: false, reason: 'invalid_sn' };
    }

    const hardwareName = resolveHardwareNameOnly({
      hardwareInfo: parsed,
      hidDevice: rawDev,
    });

    return {
      connectable: true,
      connected: false,
      sn,
      deviceInfo: parsed,
      hardwareName,
      reason: 'probed_ok',
    };
  } catch (err) {
    return {
      connectable: false,
      reason: err?.message === 'open_timeout' ? 'open_timeout' : 'open_failed',
    };
  } finally {
    if (probeTimer) {
      clearTimeout(probeTimer);
      probeTimer = null;
    }
    if (listener && typeof rawDev.removeEventListener === 'function') {
      try {
        rawDev.removeEventListener('inputreport', listener);
      } catch {}
    }
    if (
      openedByProbe &&
      rawDev.opened &&
      typeof rawDev.close === 'function' &&
      !isSamePhysicalDevice(rawDev, activeContext?.device)
    ) {
      await rawDev.close().catch(() => {});
    }
  }
}

export async function filterConnectableDevices(normalizedList = [], options = {}) {
  const results = [];
  for (const item of normalizedList || []) {
    if (!item) continue;
    const rawDev = item.hidDevice || item;
    const probe = await probeDeviceConnectable(rawDev, options);
    if (!probe.connectable) {
      if (probe?.deferred) {
        options.onDeferred?.(probe, rawDev);
      }
      continue;
    }

    const usbProductName = cleanHardwareString(item.usbProductName ?? rawDev.productName);
    const hardwareName = cleanHardwareString(probe.hardwareName || item.hardwareName);

    results.push({
      ...item,
      connectable: true,
      sn: probe.sn || item.sn || '',
      deviceInfo: probe.deviceInfo || item.deviceInfo || null,
      hardwareInfo: probe.deviceInfo || item.hardwareInfo || null,
      usbProductName,
      hardwareName,
      productName: hardwareName || item.productName,
      displayName: hardwareName || item.displayName,
      connected: Boolean(probe.connected || item.connected),
    });
  }
  return results;
}

export function buildSwitchableDevicesList({
  effectiveIsConnected = false,
  device = null,
  authorizedDevices = [],
  predicates = {},
} = {}) {
  const checkSupported = predicates.isSupported || isSupportedSparklinkDevice;
  const list = [];
  const seen = new Set();
  const add = (d) => {
    if (!d || d.vendorId == null || d.productId == null) return;
    const key = `${d.vendorId}_${d.productId}`;
    if (!seen.has(key)) {
      seen.add(key);
      list.push(d);
    }
  };

  if (effectiveIsConnected && device) {
    add(device);
  }

  for (const d of authorizedDevices || []) {
    if (
      d &&
      d.connectable !== false &&
      checkSupported(d.vendorId, d.productId)
    ) {
      add(d);
    }
  }

  return list;
}
