/**
 * 迈从 (MCHOSE) 鼠标 WebHID 协议客户端 — MS-NewV3 (含 A5 V3 Ultra+)
 *
 * 严格遵循：
 * - ReportID=0x4D, 63B 报文, XOR(buf[2..7+len]) 即 XOR(frame[1..6+len]) 校验
 * - 串行队列锁 + 0xFF 无线忙重试 + 1200ms 握手熔断 + 0x0600 实时状态推送
 * - 硬件真实性铁律：未读到合法电量报文或 batteryLevel===0 时，batteryPercent 严格保持 null
 * - 回报率线值跳过 1：0=125, 2=500, 3=1000, 4=2000, 5=4000, 6=8000
 * - 0x0002 -> 0x0102 严格 Read-Modify-Write 保留尾部 b[9..18]
 * - 0x0003 (读) vs 0x0103 (写) 字节顺序差异精确对齐
 */

export const NEW_V3_REPORT_ID = 0x4d;
export const NEW_V3_FRAME_SIZE = 63;
export const DEFAULT_MOUSE_TIMEOUT_MS = 1600;

export const NEW_V3_CMD = Object.freeze({
  GET_BUTTONS: 0x0001,
  GET_PERFORMANCE: 0x0002,
  GET_DPI: 0x0003,
  GET_LOD_3955: 0x0009,
  GET_POWERSAVE_RATE: 0x000a,
  SET_BUTTONS: 0x0101,
  SET_PERFORMANCE: 0x0102,
  SET_DPI_ALL: 0x0103,
  SET_DPI_SINGLE: 0x0104,
  RESTORE_FACTORY: 0x0105,
  SET_LOD_3955: 0x0109,
  SET_POWERSAVE_RATE: 0x010a,
  GET_DEVICE_INFO: 0x0900,
  GET_FW_VERSION: 0x0901,
  GET_PROFILE_NAME: 0x0905,
  SWITCH_PROFILE: 0x0906,
  SET_PROFILE_NAME: 0x0910,
});

export const NEW_V3_POLLING_WIRE_TO_HZ = Object.freeze({
  0: 125,
  2: 500,
  3: 1000,
  4: 2000,
  5: 4000,
  6: 8000,
});

export const NEW_V3_POLLING_HZ_TO_WIRE = Object.freeze({
  125: 0,
  500: 2,
  1000: 3,
  2000: 4,
  4000: 5,
  8000: 6,
});

const LOD_3950_MM = Object.freeze([0.7, 1.0, 2.0]);

function toUint8Array(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof DataView) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (Array.isArray(data)) {
    return Uint8Array.from(data, (b) => Number(b) & 0xff);
  }
  return new Uint8Array(0);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isLiveWebHidDevice(rawDev) {
  return Boolean(
    rawDev &&
      typeof rawDev === 'object' &&
      typeof rawDev.open === 'function' &&
      typeof rawDev.sendReport === 'function' &&
      typeof rawDev.addEventListener === 'function' &&
      typeof rawDev.removeEventListener === 'function'
  );
}

export function withTimeoutFuse(taskOrPromise, timeoutMs = DEFAULT_MOUSE_TIMEOUT_MS, label = 'Mouse HID') {
  const safeTimeout = Math.max(50, Number(timeoutMs) || DEFAULT_MOUSE_TIMEOUT_MS);
  let timer = null;
  const fuse = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${safeTimeout}ms`));
    }, safeTimeout);
  });

  let work;
  try {
    work = Promise.resolve(typeof taskOrPromise === 'function' ? taskOrPromise() : taskOrPromise);
  } catch (err) {
    clearTimeout(timer);
    return Promise.reject(err);
  }

  return Promise.race([work, fuse]).finally(() => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  });
}

// ============================================================================
// 1. MS-NewV3 帧编解码（63B, ReportID=0x4D, XOR(buf[2..7+len])）
// ============================================================================

/**
 * 构造 MS-NewV3 63 字节请求帧（通过 sendReport(0x4D, frame) 发送）
 * 注意：含 ReportID 的完整报文为 buf[0]=0x4D, buf[1..63]=frame[0..62]
 * 因此 XOR(buf[2..7+len]) === XOR(frame[1..6+len])，写入 frame[7+len]
 */
export function buildNewV3Frame(cmdId, payloadInput = [], options = {}) {
  const flags = (options.flags ?? 0x01) & 0xff;
  const frameSize = options.frameSize ?? NEW_V3_FRAME_SIZE;
  const payload = toUint8Array(payloadInput);
  const maxPayload = frameSize - 8;

  if (payload.length > maxPayload) {
    throw new RangeError(`NewV3 frame payload exceeds ${maxPayload} bytes: ${payload.length}`);
  }

  const frame = new Uint8Array(frameSize);
  frame[0] = 0x01;
  frame[1] = flags;
  frame[2] = payload.length & 0xff;
  frame[3] = Number(cmdId) & 0xff;
  frame[4] = (Number(cmdId) >> 8) & 0xff;
  frame[5] = 0x00;
  frame[6] = 0x00;
  if (payload.length > 0) {
    frame.set(payload, 7);
  }

  let xor = 0;
  for (let i = 1; i < 7 + payload.length; i += 1) {
    xor ^= frame[i];
  }
  frame[7 + payload.length] = xor & 0xff;
  return frame;
}

/**
 * 解析 MS-NewV3 响应帧（不含 ReportID 0x4D 的 63B 数据）
 * 注意：部分接收器固件（如 0x0901 [0x01]）省略尾部 XOR，ok 仅校验结构合法，checksumValid 作为诊断透出
 */
export function parseNewV3Frame(rawInput) {
  const raw = toUint8Array(rawInput);
  if (raw.length < 7) {
    return {
      ok: false,
      version: raw[0] ?? 0,
      flags: raw[1] ?? 0,
      length: 0,
      cmdId: 0,
      payload: new Uint8Array(0),
      checksum: 0,
      expectedChecksum: 0,
      checksumValid: false,
      raw,
    };
  }

  const version = raw[0];
  const flags = raw[1];
  const length = raw[2];
  const cmdId = raw[3] | (raw[4] << 8);
  const safeLen = Math.min(length, Math.max(0, raw.length - 7));
  const payload = raw.slice(7, 7 + safeLen);

  let xor = 0;
  for (let i = 1; i < 7 + safeLen; i += 1) {
    xor ^= raw[i];
  }
  const checksumIndex = 7 + safeLen;
  const checksum = checksumIndex < raw.length ? raw[checksumIndex] : 0;

  return {
    ok: raw.length >= 7 + safeLen,
    version,
    flags,
    length,
    cmdId,
    payload,
    checksum,
    expectedChecksum: xor & 0xff,
    checksumValid: checksum === (xor & 0xff),
    raw,
  };
}

export function parseNewV3MonitorPayload(payloadInput) {
  const p = toUint8Array(payloadInput);
  const hasDpi = Boolean((p[0] ?? 0) & 0x01);
  const hasBattery = Boolean((p[0] ?? 0) & 0x02);
  const hasProfile = Boolean((p[0] ?? 0) & 0x08);
  const hasCharge = Boolean((p[1] ?? 0) & 0x02);
  const batteryRaw = p[3] ?? 0;

  return {
    hasDpi,
    dpiIndex: hasDpi ? (p[2] ?? 0) : null,
    hasBattery,
    batteryPercent: hasBattery && batteryRaw > 0 ? Math.min(100, batteryRaw) : null,
    isOffline: hasBattery && batteryRaw === 0,
    hasProfile,
    profileIndex: hasProfile ? (p[6] ?? 0) : null,
    hasCharge,
    isCharging: hasCharge ? (p[12] ?? 0) === 1 : null,
    raw: p,
  };
}

// ============================================================================
// 2. 指令载荷编解码器（0x0900 / 0x0002 / 0x0102 / 0x0003 / 0x0103 / 0x0104）
// ============================================================================

export function parseNewV3DeviceInfo(payload) {
  const p = toUint8Array(payload);
  const vid = (p[0] ?? 0) | ((p[1] ?? 0) << 8);
  const pid = (p[2] ?? 0) | ((p[3] ?? 0) << 8);
  const maxConfigNum = p[4] || 4;
  const connectStatus = p[10] ?? 0;
  const chargeStatus = p[11] ?? 0;
  const batteryLevel = p[12] ?? 0;
  const gameMode = p[13] ?? 0;

  let connectionMode = 'wired';
  if (connectStatus === 2) connectionMode = '2.4g';
  else if (connectStatus === 3) connectionMode = 'bluetooth';

  return {
    vid,
    pid,
    maxConfigNum,
    connectStatus,
    connectionMode,
    isCharging: chargeStatus === 1,
    // 硬件真实性铁律：batteryLevel <= 0 表示未在线/未读到电量，严格返回 null
    batteryPercent: batteryLevel > 0 ? Math.min(100, batteryLevel) : null,
    gameMode,
    raw: p,
  };
}

export function parseNewV3FirmwareVersion(payload) {
  const p = toUint8Array(payload);
  if (p.length < 2) return '';
  const hex2 = (n) => (n & 0xff).toString(16).padStart(2, '0');
  const joined = `${hex2(p[0])}${hex2(p[1])}`.replace(/^0+/, '');
  return joined || '0';
}

function decodeSignedAngle(byteVal) {
  const v = byteVal & 0xff;
  return v > 127 ? v - 256 : v;
}

function encodeSignedAngle(deg) {
  const clamped = Math.max(-30, Math.min(30, Math.round(Number(deg) || 0)));
  return clamped >= 0 ? clamped : (256 + clamped) & 0xff;
}

function decodeLodMm(lodBits) {
  return LOD_3950_MM[lodBits] ?? 1.0;
}

function encodeLodBits(lodMm) {
  const val = Number(lodMm);
  if (val <= 0.85) return 0;
  if (val <= 1.5) return 1;
  return 2;
}

export function parseNewV3Performance(payload) {
  const b = toUint8Array(payload);
  const profileIndex = b[0] ?? 0;
  const usbDpiIndex = (b[1] ?? 0) & 0x0f;
  const usbRateWire = ((b[1] ?? 0) >> 4) & 0x0f;
  const gDpiIndex = (b[2] ?? 0) & 0x0f;
  const gRateWire = ((b[2] ?? 0) >> 4) & 0x0f;

  const sleepMinutes = b[3] ?? 3;
  const neverSleep = Boolean((b[4] ?? 0) & 0x01);

  const sensor = b[5] ?? 0;
  const sensorMode = sensor & 0x03;
  const rippleControl = Boolean(sensor & 0x04);
  const angleSnapping = Boolean(sensor & 0x08);
  const motionSync = Boolean(sensor & 0x10);
  const lodBits = (sensor >> 5) & 0x03;
  const glassMode = Boolean(sensor & 0x80);

  return {
    profileIndex,
    activeDpiIndex: gDpiIndex ?? usbDpiIndex,
    usbPollingRateHz: NEW_V3_POLLING_WIRE_TO_HZ[usbRateWire] ?? 1000,
    wirelessPollingRateHz: NEW_V3_POLLING_WIRE_TO_HZ[gRateWire] ?? 1000,
    pollingRateHz:
      NEW_V3_POLLING_WIRE_TO_HZ[gRateWire] ?? NEW_V3_POLLING_WIRE_TO_HZ[usbRateWire] ?? 1000,
    sleepMinutes,
    neverSleep,
    sensorMode,
    rippleControl,
    angleSnapping,
    motionSync,
    lodBits,
    lodMm: decodeLodMm(lodBits),
    glassMode,
    rotateVal: decodeSignedAngle(b[6] ?? 0),
    leftDebounceMs: b[7] ?? 3,
    rightDebounceMs: b[8] ?? 3,
    raw: b,
  };
}

/**
 * 构造 0x0102 19B 写载荷（严格 Read-Modify-Write 保留尾部 b[9..18]）
 */
export function buildNewV3PerformanceWrite(origPayload, patch = {}) {
  const out = new Uint8Array(19);
  if (origPayload && origPayload.length > 0) {
    const copyLen = Math.min(19, origPayload.length);
    out.set(origPayload.subarray ? origPayload.subarray(0, copyLen) : origPayload.slice(0, copyLen), 0);
  }

  if (patch.profileIndex !== undefined) {
    out[0] = Number(patch.profileIndex) & 0xff;
  }

  const curDpiIdx =
    patch.activeDpiIndex !== undefined ? patch.activeDpiIndex & 0x0f : out[1] & 0x0f;
  const curUsbWire = (out[1] >> 4) & 0x0f;
  const curGWire = (out[2] >> 4) & 0x0f;

  const nextUsbWire =
    patch.usbPollingRateHz !== undefined
      ? (NEW_V3_POLLING_HZ_TO_WIRE[Number(patch.usbPollingRateHz)] ?? curUsbWire)
      : patch.pollingRateHz !== undefined
        ? (NEW_V3_POLLING_HZ_TO_WIRE[Number(patch.pollingRateHz)] ?? curUsbWire)
        : curUsbWire;

  const nextGWire =
    patch.wirelessPollingRateHz !== undefined
      ? (NEW_V3_POLLING_HZ_TO_WIRE[Number(patch.wirelessPollingRateHz)] ?? curGWire)
      : patch.pollingRateHz !== undefined
        ? (NEW_V3_POLLING_HZ_TO_WIRE[Number(patch.pollingRateHz)] ?? curGWire)
        : curGWire;

  out[1] = ((nextUsbWire & 0x0f) << 4) | (curDpiIdx & 0x0f);
  out[2] = ((nextGWire & 0x0f) << 4) | (curDpiIdx & 0x0f);

  if (patch.sleepMinutes !== undefined) {
    out[3] = Math.max(0, Math.min(100, Math.round(Number(patch.sleepMinutes))));
  }
  if (patch.neverSleep !== undefined) {
    out[4] = patch.neverSleep ? out[4] | 0x01 : out[4] & ~0x01;
  }

  let sensor = out[5];
  if (patch.sensorMode !== undefined) {
    sensor = (sensor & ~0x03) | (Number(patch.sensorMode) & 0x03);
  }
  if (patch.rippleControl !== undefined) {
    sensor = patch.rippleControl ? sensor | 0x04 : sensor & ~0x04;
  }
  if (patch.angleSnapping !== undefined) {
    sensor = patch.angleSnapping ? sensor | 0x08 : sensor & ~0x08;
  }
  if (patch.motionSync !== undefined) {
    sensor = patch.motionSync ? sensor | 0x10 : sensor & ~0x10;
  }
  if (patch.lodMm !== undefined) {
    const lodBits = encodeLodBits(patch.lodMm);
    sensor = (sensor & ~0x60) | ((lodBits & 0x03) << 5);
  }
  if (patch.glassMode !== undefined) {
    if (patch.glassMode) {
      sensor |= 0x80;
      sensor = (sensor & ~0x60) | (2 << 5);
    } else {
      sensor &= ~0x80;
    }
  }
  out[5] = sensor & 0xff;

  if (patch.rotateVal !== undefined) {
    out[6] = encodeSignedAngle(patch.rotateVal);
  }
  if (patch.leftDebounceMs !== undefined || patch.debounceMs !== undefined) {
    out[7] = Math.max(1, Math.min(20, Math.round(Number(patch.leftDebounceMs ?? patch.debounceMs))));
  }
  if (patch.rightDebounceMs !== undefined || patch.debounceMs !== undefined) {
    out[8] = Math.max(1, Math.min(20, Math.round(Number(patch.rightDebounceMs ?? patch.debounceMs))));
  }

  return out;
}

/**
 * 解析 0x0003 DPI 读响应（17B）：[profile, dir, dpiSum, activeIdx, dpiHasY, ...6×u16LE]
 */
export function parseNewV3DpiResponse(payload) {
  const p = toUint8Array(payload);
  const profileIndex = p[0] ?? 0;
  const dir = p[1] ?? 0;
  const dpiSum = Math.max(1, Math.min(6, p[2] || 6));
  const activeIndex = Math.max(0, Math.min(5, p[3] ?? 0));
  const dpiHasY = (p[4] ?? 0) === 1;
  const values = [];
  for (let i = 0; i < 6; i += 1) {
    const off = 5 + i * 2;
    const val = (p[off] ?? 0) | ((p[off + 1] ?? 0) << 8);
    values.push(val || 800);
  }
  return { profileIndex, dir, dpiSum, activeIndex, dpiHasY, values };
}

/**
 * 构造 0x0103 DPI 全量写载荷（17B）：
 * 注意与 0x0003 读响应的字节序差异：[profile, dir, dpiHasY, dpiSum, activeIdx, ...6×u16LE]
 */
export function buildNewV3DpiWrite({
  profileIndex = 0,
  dir = 0,
  dpiHasY = false,
  dpiSum = 6,
  activeIndex = 0,
  values = [],
} = {}) {
  const out = new Uint8Array(17);
  out[0] = profileIndex & 0xff;
  out[1] = dir & 0xff;
  out[2] = dpiHasY ? 1 : 0;
  out[3] = Math.max(1, Math.min(6, Number(dpiSum) || 6)) & 0xff;
  out[4] = Math.max(0, Math.min(5, Number(activeIndex) || 0)) & 0xff;

  for (let i = 0; i < 6; i += 1) {
    const dpi = Math.max(50, Math.min(65000, Math.round(Number(values[i]) || 800)));
    out[5 + i * 2] = dpi & 0xff;
    out[5 + i * 2 + 1] = (dpi >> 8) & 0xff;
  }
  return out;
}

/**
 * 构造 0x0104 单档 DPI 写/切换载荷（5B）：[profile, dpiIdx, dir, dpiLo, dpiHi]
 */
export function buildNewV3SingleDpiWrite(profileIndex, dpiIndex, dir, dpiValue) {
  const dpi = Math.max(50, Math.min(65000, Math.round(Number(dpiValue) || 800)));
  return Uint8Array.from([
    profileIndex & 0xff,
    dpiIndex & 0xff,
    dir & 0xff,
    dpi & 0xff,
    (dpi >> 8) & 0xff,
  ]);
}

// ============================================================================
// 2.1 MS-NewV3 鼠标按键重映射编解码（0x13/0x16 大端，其余小端）
// ============================================================================

export const NEW_V3_BTN_TYPE = Object.freeze({
  MOUSE: 0x00,
  DPI: 0x01,
  SCROLL: 0x05,
  KEYBOARD: 0x11,
  SHORTCUT: 0x13,
  MEDIA: 0x14,
  SYSTEM_EDIT: 0x16,
  MACRO: 0x21,
  PROFILE: 0x33,
  DISABLE: 0xfe,
  NONE: 0xff,
});

const STRING_ACTION_TYPE_MAP = Object.freeze({
  mouse: NEW_V3_BTN_TYPE.MOUSE,
  dpi: NEW_V3_BTN_TYPE.DPI,
  scroll: NEW_V3_BTN_TYPE.SCROLL,
  keyboard: NEW_V3_BTN_TYPE.KEYBOARD,
  combo: NEW_V3_BTN_TYPE.SYSTEM_EDIT,
  shortcut: NEW_V3_BTN_TYPE.SHORTCUT,
  media: NEW_V3_BTN_TYPE.MEDIA,
  profile: NEW_V3_BTN_TYPE.PROFILE,
  disable: NEW_V3_BTN_TYPE.DISABLE,
});

export const MOUSE_BUTTON_SLOT_IDS = Object.freeze(['lmb', 'rmb', 'middle', 'side_fwd', 'side_back', 'dpi']);

export function encodeNewV3MouseButton(action) {
  if (!action || typeof action !== 'object') return [NEW_V3_BTN_TYPE.DISABLE, 0x00, 0x00];
  if (Array.isArray(action.rawBytes) && action.rawBytes.length >= 3) {
    return action.rawBytes.map((b) => Number(b) & 0xff);
  }

  const resolvedType =
    typeof action.type === 'string'
      ? (STRING_ACTION_TYPE_MAP[action.type] ?? NEW_V3_BTN_TYPE.DISABLE)
      : Number(action.type ?? NEW_V3_BTN_TYPE.DISABLE) & 0xff;

  if (resolvedType === NEW_V3_BTN_TYPE.SHORTCUT || resolvedType === NEW_V3_BTN_TYPE.SYSTEM_EDIT) {
    const mod = Number(action.modifier ?? action.modifiers ?? ((action.value ?? 0) >> 8)) & 0xff;
    const hid = Number(action.hidCode ?? action.code ?? action.value ?? 0) & 0xff;
    return [resolvedType, mod, hid];
  }

  if (resolvedType === NEW_V3_BTN_TYPE.DPI || resolvedType === 0x22) {
    const val = Number(action.value ?? action.code ?? 0) & 0xffff;
    const extra = Number(action.extra ?? 0) & 0xff;
    return [resolvedType, val & 0xff, (val >> 8) & 0xff, extra];
  }

  if (resolvedType === NEW_V3_BTN_TYPE.KEYBOARD) {
    const hid = Number(action.hidCode ?? action.code ?? action.value ?? 0) & 0xff;
    return [resolvedType, hid, 0x00];
  }

  const val = Number(action.value ?? action.code ?? 0) & 0xffff;
  return [resolvedType, val & 0xff, (val >> 8) & 0xff];
}

export function decodeNewV3MouseButtons(bytesInput, maxButtons = 6) {
  const bytes = toUint8Array(bytesInput);
  const result = [];
  let offset = 0;

  for (let i = 0; i < maxButtons && offset < bytes.length; i += 1) {
    const type = bytes[offset] & 0xff;
    if (type === NEW_V3_BTN_TYPE.NONE) {
      result.push({
        buttonIndex: i,
        buttonId: MOUSE_BUTTON_SLOT_IDS[i] || `btn_${i}`,
        type: 0xff,
        id: 'none',
        label: '未配置',
        rawBytes: [0xff],
      });
      offset += 1;
      continue;
    }

    const byteLen =
      type === NEW_V3_BTN_TYPE.DPI || type === 0x22
        ? 4
        : type === 0x23 || type === 0x24
          ? 8
          : 3;
    if (offset + byteLen > bytes.length) break;

    const rawBytes = Array.from(bytes.slice(offset, offset + byteLen));
    offset += byteLen;

    let decoded = { type, id: 'custom', label: `0x${type.toString(16).toUpperCase()}` };
    if (type === NEW_V3_BTN_TYPE.SHORTCUT || type === NEW_V3_BTN_TYPE.SYSTEM_EDIT) {
      const mod = rawBytes[1] & 0xff;
      const hid = rawBytes[2] & 0xff;
      if (mod === 0x01 && hid === 0x06) decoded = { type, id: 'kb_copy', label: 'Ctrl + C' };
      else if (mod === 0x01 && hid === 0x19) decoded = { type, id: 'kb_paste', label: 'Ctrl + V' };
      else decoded = { type, id: 'shortcut', label: `Combo 0x${hid.toString(16).toUpperCase()}` };
    } else {
      const value = (rawBytes[1] & 0xff) | ((rawBytes[2] & 0xff) << 8);
      if (type === NEW_V3_BTN_TYPE.MOUSE) {
        const m = {
          0x0001: ['mouse_left', '左键'],
          0x0002: ['mouse_right', '右键'],
          0x0004: ['mouse_middle', '中键'],
          0x0008: ['mouse_back', '后退'],
          0x0010: ['mouse_forward', '前进'],
        };
        const pair = m[value] || ['mouse_custom', `鼠标 0x${value.toString(16)}`];
        decoded = { type, id: pair[0], label: pair[1], value };
      } else if (type === NEW_V3_BTN_TYPE.DPI) {
        const m = {
          0x0000: ['dpi_cycle', 'DPI 循环'],
          0x0002: ['dpi_up', 'DPI +'],
          0x0003: ['dpi_down', 'DPI -'],
        };
        const pair = m[value] || ['dpi_custom', `DPI (${value})`];
        decoded = { type, id: pair[0], label: pair[1], value };
      } else if (type === NEW_V3_BTN_TYPE.SCROLL) {
        decoded =
          value === 0
            ? { type, id: 'scroll_up', label: '滚轮向上', value }
            : { type, id: 'scroll_down', label: '滚轮向下', value };
      } else if (type === NEW_V3_BTN_TYPE.MEDIA) {
        const m = {
          0x00e9: ['media_vol_up', '音量 +'],
          0x00ea: ['media_vol_down', '音量 -'],
          0x00e2: ['media_mute', '静音'],
          0x00cd: ['media_play', '播放/暂停'],
        };
        const pair = m[value] || ['media_custom', `媒体 0x${value.toString(16)}`];
        decoded = { type, id: pair[0], label: pair[1], value };
      } else if (type === NEW_V3_BTN_TYPE.PROFILE) {
        decoded = {
          type,
          id: value === 0xff ? 'profile_cycle' : `profile_${value}`,
          label: value === 0xff ? '切换板载' : `配置 ${value + 1}`,
          value,
        };
      } else if (type === NEW_V3_BTN_TYPE.KEYBOARD) {
        const hid = value & 0xff;
        const km = {
          0x2c: ['kb_space', 'Space'],
          0x28: ['kb_enter', 'Enter'],
          0x29: ['kb_esc', 'Esc'],
          0xe1: ['kb_shift', 'LShift'],
          0xe0: ['kb_ctrl', 'LCtrl'],
          0x09: ['kb_f', 'F'],
          0x15: ['kb_r', 'R'],
        };
        const pair = km[hid] || ['keyboard_key', `Key 0x${hid.toString(16).toUpperCase()}`];
        decoded = { type, id: pair[0], label: pair[1], value };
      } else if (type === NEW_V3_BTN_TYPE.DISABLE) {
        decoded = { type, id: 'disabled', label: '禁用按键', value: 0 };
      }
    }

    result.push({
      buttonIndex: i,
      buttonId: MOUSE_BUTTON_SLOT_IDS[i] || `btn_${i}`,
      ...decoded,
      rawBytes,
    });
  }

  return result;
}

// ============================================================================
// 3. MS-NewV3 串行队列锁传输器
// ============================================================================

export class MchoseNewV3Transport {
  constructor(hidDevice, options = {}) {
    this.device = hidDevice;
    this.defaultTimeoutMs = options.timeoutMs ?? DEFAULT_MOUSE_TIMEOUT_MS;
    this.busyRetries = options.busyRetries ?? 5;
    this.busyDelayMs = options.busyDelayMs ?? 30;
    this.timeoutRetries = options.timeoutRetries ?? 1;
    this.timeoutRetryDelayMs = options.timeoutRetryDelayMs ?? 160;
    this.frameSize = options.frameSize ?? NEW_V3_FRAME_SIZE;

    this._queue = [];
    this._running = false;
    this._pending = null;
    this._listeners = new Map();
    this._boundOnInputReport = (event) => this._handleInputReport(event);
    this._attached = false;
    this._openingPromise = null;
  }

  async open() {
    if (!this.device) throw new Error('MchoseNewV3Transport: missing HIDDevice');
    if (this.device.opened) {
      this._attachListener();
      return;
    }
    if (this._openingPromise) {
      await this._openingPromise;
      this._attachListener();
      return;
    }
    this._openingPromise = (async () => {
      try {
        if (!this.device.opened) {
          await this.device.open();
        }
      } finally {
        this._openingPromise = null;
      }
    })();
    await this._openingPromise;
    this._attachListener();
  }

  async close() {
    this._detachListener();
    this._rejectAll(new Error('MchoseNewV3Transport closed'));
    if (this.device && this.device.opened && typeof this.device.close === 'function') {
      try {
        await this.device.close();
      } catch {
        // ignore close error
      }
    }
  }

  detach() {
    this._detachListener();
    this._rejectAll(new Error('MchoseNewV3Transport detached'));
  }

  on(eventName, handler) {
    if (!this._listeners.has(eventName)) this._listeners.set(eventName, new Set());
    this._listeners.get(eventName).add(handler);
    return () => {
      const set = this._listeners.get(eventName);
      if (set) set.delete(handler);
    };
  }

  _emit(eventName, payload) {
    const set = this._listeners.get(eventName);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  _attachListener() {
    if (this._attached || !this.device) return;
    this.device.addEventListener('inputreport', this._boundOnInputReport);
    this._attached = true;
  }

  _detachListener() {
    if (!this._attached || !this.device) return;
    this.device.removeEventListener('inputreport', this._boundOnInputReport);
    this._attached = false;
  }

  _rejectAll(err) {
    if (this._pending) {
      const p = this._pending;
      this._pending = null;
      clearTimeout(p.timer);
      p.reject(err);
    }
    while (this._queue.length > 0) {
      const task = this._queue.shift();
      task.reject(err);
    }
    this._running = false;
  }

  _handleInputReport(event) {
    if (event?.reportId !== NEW_V3_REPORT_ID) return;
    const raw = toUint8Array(event?.data);
    if (raw.length < 7) return;

    const frame = parseNewV3Frame(raw);
    if (!frame.ok) return;

    if (frame.cmdId === 0x0600) {
      this._emit('monitor', parseNewV3MonitorPayload(frame.payload));
      return;
    }

    if (this._pending && frame.cmdId === this._pending.cmdId) {
      const p = this._pending;
      this._pending = null;
      clearTimeout(p.timer);
      p.resolve(frame);
    }
  }

  sendCommand(cmdId, payload = [], options = {}) {
    return new Promise((resolve, reject) => {
      this._queue.push({
        cmdId,
        payload,
        flags: options.flags ?? 0x01,
        frameSize: options.frameSize ?? this.frameSize,
        timeoutMs: options.timeoutMs ?? this.defaultTimeoutMs,
        busyRetries: options.busyRetries ?? this.busyRetries,
        busyDelayMs: options.busyDelayMs ?? this.busyDelayMs,
        timeoutRetries: options.timeoutRetries ?? this.timeoutRetries,
        expectResponse: options.expectResponse !== false,
        resolve,
        reject,
      });
      this._drain();
    });
  }

  async _drain() {
    if (this._running) return;
    this._running = true;
    try {
      while (this._queue.length > 0) {
        const task = this._queue.shift();
        try {
          const result = await this._executeTask(task);
          task.resolve(result);
        } catch (err) {
          task.reject(err);
        }
      }
    } finally {
      this._running = false;
    }
  }

  async _executeTask(task) {
    this._attachListener();
    const frame = buildNewV3Frame(task.cmdId, task.payload, {
      flags: task.flags,
      frameSize: task.frameSize,
    });

    let remainingTimeoutRetries = Math.max(0, Number(task.timeoutRetries) || 0);
    let busyAttempt = 0;

    while (busyAttempt <= task.busyRetries) {
      if (!this.device || !this.device.opened) {
        if (remainingTimeoutRetries > 0 && this.device) {
          remainingTimeoutRetries -= 1;
          await this.open();
        } else {
          throw new Error('NewV3 HIDDevice is not open');
        }
      }

      if (!task.expectResponse) {
        await this.device.sendReport(NEW_V3_REPORT_ID, frame);
        return { ok: true, cmdId: task.cmdId, payload: new Uint8Array(0), checksumValid: true };
      }

      let response;
      try {
        response = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            if (this._pending && this._pending.resolve === resolve) {
              this._pending = null;
            }
            reject(new Error(`NewV3 timeout cmd=0x${task.cmdId.toString(16).padStart(4, '0')}`));
          }, task.timeoutMs);

          this._pending = { cmdId: task.cmdId, resolve, reject, timer };
          Promise.resolve(this.device.sendReport(NEW_V3_REPORT_ID, frame)).catch((sendErr) => {
            if (this._pending && this._pending.resolve === resolve) {
              this._pending = null;
              clearTimeout(timer);
            }
            reject(sendErr);
          });
        });
      } catch (err) {
        if (remainingTimeoutRetries > 0) {
          remainingTimeoutRetries -= 1;
          if (this._pending) {
            clearTimeout(this._pending.timer);
            this._pending = null;
          }
          if (!this.device?.opened) {
            try {
              await this.open();
            } catch {
              // ignore reopen failure before retry
            }
          }
          await delay(this.timeoutRetryDelayMs);
          continue;
        }
        throw err;
      }

      if (
        response.payload.length > 0 &&
        response.payload[0] === 0xff &&
        busyAttempt < task.busyRetries
      ) {
        busyAttempt += 1;
        await delay(task.busyDelayMs);
        continue;
      }

      return response;
    }

    throw new Error(`NewV3 device busy after retries: 0x${task.cmdId.toString(16)}`);
  }
}

// ============================================================================
// 4. 迈从鼠标 MS-NewV3 协议客户端
// ============================================================================

export class MchoseMouseProtocol {
  constructor(hidDevice, options = {}) {
    this.device = hidDevice;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_MOUSE_TIMEOUT_MS;
    this._transport = new MchoseNewV3Transport(hidDevice, { timeoutMs: this.timeoutMs });

    this._deviceInfo = null;
    this._perfRaw = null;
    this._perf = null;
    this._dpi = null;
    this._activeProfile = 0;
  }

  async open() {
    await this._transport.open();
  }

  detach() {
    this._transport.detach();
  }

  async close() {
    await this._transport.close();
  }

  onMonitor(handler) {
    return this._transport.on('monitor', (evt) => {
      if (evt.hasBattery && this._deviceInfo) {
        this._deviceInfo = {
          ...this._deviceInfo,
          batteryPercent: evt.isOffline ? null : evt.batteryPercent,
        };
      }
      if (evt.hasCharge && evt.isCharging !== null && this._deviceInfo) {
        this._deviceInfo = { ...this._deviceInfo, isCharging: evt.isCharging };
      }
      if (evt.hasProfile && evt.profileIndex !== null) {
        this._activeProfile = evt.profileIndex;
      }
      handler(evt);
    });
  }

  /**
   * 只读握手（0x0900 读取真实电量/连接模式/板载槽数 + 可选读取 0x0002 性能与 0x0003 DPI）
   */
  async probeHandshake({ timeoutMs = this.timeoutMs, readPerformance = true, readDpi = true } = {}) {
    const fuseMs = Math.max(timeoutMs * 2.5, 3600);
    const subTimeoutMs = Math.max(900, Math.min(timeoutMs, 1500));
    return withTimeoutFuse(
      async () => {
        await this.open();

        const infoFrame = await this._transport.sendCommand(NEW_V3_CMD.GET_DEVICE_INFO, [], {
          timeoutMs,
          timeoutRetries: 1,
        });
        this._deviceInfo = parseNewV3DeviceInfo(infoFrame.payload);

        if (readPerformance) {
          try {
            const perfFrame = await this._transport.sendCommand(NEW_V3_CMD.GET_PERFORMANCE, [], {
              timeoutMs: subTimeoutMs,
              timeoutRetries: 1,
            });
            this._perfRaw = perfFrame.payload;
            this._perf = parseNewV3Performance(perfFrame.payload);
            this._activeProfile = this._perf.profileIndex;
          } catch {
            // 仅 0x0900 为必需握手，性能包超时不阻断基础识别
          }
        }

        if (readDpi) {
          try {
            const dpiFrame = await this._transport.sendCommand(
              NEW_V3_CMD.GET_DPI,
              [this._activeProfile, 0],
              { timeoutMs: subTimeoutMs, timeoutRetries: 1 }
            );
            this._dpi = parseNewV3DpiResponse(dpiFrame.payload);
          } catch {
            // DPI 读取失败不阻断基础识别
          }
        }

        return {
          verified: this._deviceInfo.pid !== 0,
          deviceInfo: this._deviceInfo,
          batteryPercent: this._deviceInfo.batteryPercent,
          isCharging: this._deviceInfo.isCharging,
          connectionMode: this._deviceInfo.connectionMode,
          maxConfigNum: this._deviceInfo.maxConfigNum,
          activeProfile: this._activeProfile,
          performance: this._perf,
          dpi: this._dpi,
        };
      },
      fuseMs,
      'MCHOSE MS-NewV3 probeHandshake'
    );
  }

  async readBatteryStatus() {
    await this.open();
    const frame = await this._transport.sendCommand(NEW_V3_CMD.GET_DEVICE_INFO, []);
    this._deviceInfo = parseNewV3DeviceInfo(frame.payload);
    return {
      percent: this._deviceInfo.batteryPercent,
      charging: this._deviceInfo.isCharging,
      connectionMode: this._deviceInfo.connectionMode,
    };
  }

  async getPerformance(options = {}) {
    await this.open();
    const frame = await this._transport.sendCommand(NEW_V3_CMD.GET_PERFORMANCE, [], {
      timeoutRetries: options.timeoutRetries ?? 1,
    });
    this._perfRaw = frame.payload;
    this._perf = parseNewV3Performance(frame.payload);
    this._activeProfile = this._perf.profileIndex;
    return this._perf;
  }

  async setPerformance(patch = {}) {
    await this.open();
    if (!this._perfRaw) {
      try {
        await this.getPerformance({ timeoutRetries: 2 });
      } catch {
        // 若首次因 2.4G 鼠标休眠超时，先发轻量 0x0900 唤醒探测后再重试读取 0x0002
        try {
          const infoFrame = await this._transport.sendCommand(NEW_V3_CMD.GET_DEVICE_INFO, [], {
            timeoutMs: 1200,
            timeoutRetries: 0,
          });
          this._deviceInfo = parseNewV3DeviceInfo(infoFrame.payload);
        } catch {
          // ignore wakeup probe failure before final retry
        }
        await this.getPerformance({ timeoutRetries: 1 });
      }
    }
    const writePayload = buildNewV3PerformanceWrite(this._perfRaw, patch);
    await this._transport.sendCommand(NEW_V3_CMD.SET_PERFORMANCE, writePayload);
    this._perfRaw = writePayload;
    this._perf = parseNewV3Performance(writePayload);
    return this._perf;
  }

  async setPollingRate(hz) {
    return this.setPerformance({ pollingRateHz: Number(hz) });
  }

  async getDpiConfig(profileIndex = null) {
    await this.open();
    const profile = profileIndex ?? this._activeProfile;
    const frame = await this._transport.sendCommand(NEW_V3_CMD.GET_DPI, [profile, 0]);
    this._dpi = parseNewV3DpiResponse(frame.payload);
    return this._dpi;
  }

  async getDpiFull(profileIndex = null) {
    await this.open();
    const profile = profileIndex ?? this._activeProfile;
    const xFrame = await this._transport.sendCommand(NEW_V3_CMD.GET_DPI, [profile, 0]);
    const xData = parseNewV3DpiResponse(xFrame.payload);
    let yValues = [...xData.values];
    if (xData.dpiHasY) {
      try {
        const yFrame = await this._transport.sendCommand(NEW_V3_CMD.GET_DPI, [profile, 1]);
        const yData = parseNewV3DpiResponse(yFrame.payload);
        yValues = yData.values;
      } catch {
        // fallback to X values
      }
    }
    this._dpi = xData;
    return {
      profileIndex: profile,
      stageCount: xData.dpiSum,
      activeStage: xData.activeIndex,
      xyIndependent: xData.dpiHasY,
      dpiX: xData.values,
      dpiY: yValues,
    };
  }

  async setDpiAll({
    profileIndex = null,
    dir = 0,
    dpiHasY = false,
    dpiSum = 6,
    activeIndex = 0,
    values = [],
  } = {}) {
    await this.open();
    const profile = profileIndex ?? this._activeProfile;
    const payload = buildNewV3DpiWrite({
      profileIndex: profile,
      dir,
      dpiHasY,
      dpiSum,
      activeIndex,
      values,
    });
    await this._transport.sendCommand(NEW_V3_CMD.SET_DPI_ALL, payload);
    this._dpi = { profileIndex: profile, dir, dpiHasY, dpiSum, activeIndex, values: [...values] };
    return this._dpi;
  }

  async setDpiConfigFull({
    profileIndex = null,
    xyIndependent = false,
    stageCount = 6,
    activeStage = 0,
    stages = [],
  } = {}) {
    const profile = profileIndex ?? this._activeProfile;
    const xValues = Array.from({ length: 6 }, (_, i) => Number(stages[i]?.x ?? 800));
    const yValues = Array.from({ length: 6 }, (_, i) =>
      xyIndependent ? Number(stages[i]?.y ?? xValues[i]) : xValues[i]
    );
    await this.setDpiAll({
      profileIndex: profile,
      dir: 0,
      dpiHasY: xyIndependent,
      dpiSum: stageCount,
      activeIndex: activeStage,
      values: xValues,
    });
    if (xyIndependent) {
      await this.setDpiAll({
        profileIndex: profile,
        dir: 1,
        dpiHasY: true,
        dpiSum: stageCount,
        activeIndex: activeStage,
        values: yValues,
      });
    }
    return true;
  }

  async setDpiSingle(dpiIndex, dpiValue, profileIndex = null, dir = 0) {
    await this.open();
    const profile = profileIndex ?? this._activeProfile;
    const payload = buildNewV3SingleDpiWrite(profile, dpiIndex, dir, dpiValue);
    await this._transport.sendCommand(NEW_V3_CMD.SET_DPI_SINGLE, payload);
    return true;
  }

  async getFirmwareVersions() {
    await this.open();
    let firmwareVersion = '';
    let receiverFirmwareVersion = '';
    try {
      const mFw = await this._transport.sendCommand(NEW_V3_CMD.GET_FW_VERSION, [0x00]);
      firmwareVersion = parseNewV3FirmwareVersion(mFw.payload);
    } catch {
      // optional
    }
    try {
      const rFw = await this._transport.sendCommand(NEW_V3_CMD.GET_FW_VERSION, [0x01]);
      receiverFirmwareVersion = parseNewV3FirmwareVersion(rFw.payload);
    } catch {
      // wired mode may have no receiver FW
    }
    return { firmwareVersion, receiverFirmwareVersion };
  }

  async getButtonMappings(maxButtons = 6) {
    await this.open();
    const frame = await this._transport.sendCommand(NEW_V3_CMD.GET_BUTTONS, [
      this._activeProfile,
      0,
      maxButtons,
    ]);
    const list = decodeNewV3MouseButtons(frame.payload, maxButtons);
    const map = {};
    for (const item of list) {
      map[item.buttonIndex] = item;
      map[item.buttonId] = item;
    }
    return map;
  }

  async setButtonMapping(buttonIndex, action) {
    await this.open();
    const idx = Math.max(0, Math.min(5, Number(buttonIndex) || 0));
    const encoded = encodeNewV3MouseButton(action);
    const ctrlByte = (1 << 3) | 0x03;
    await this._transport.sendCommand(NEW_V3_CMD.SET_BUTTONS, [
      this._activeProfile,
      idx,
      ctrlByte,
      ...encoded,
    ]);
    return true;
  }

  async resetButtonMappings() {
    await this.open();
    const mask = 1 << this._activeProfile;
    const flags = [0, 0, 0, 0];
    flags[this._activeProfile] = 0x01;
    await this._transport.sendCommand(NEW_V3_CMD.RESTORE_FACTORY, [mask, ...flags]);
    return true;
  }

  async restoreFactory(scope = 'All') {
    await this.open();
    const count = Math.max(1, Math.min(4, this._deviceInfo?.maxConfigNum ?? 4));
    if (scope === 'All') {
      const allMask = (1 << count) - 1;
      await this._transport.sendCommand(NEW_V3_CMD.RESTORE_FACTORY, [
        allMask,
        0xff,
        0xff,
        0xff,
        0xff,
      ]);
    } else {
      const mask = 1 << this._activeProfile;
      const flags = [0, 0, 0, 0];
      flags[this._activeProfile] = scope === 'Layout' ? 0x01 : 0xff;
      await this._transport.sendCommand(NEW_V3_CMD.RESTORE_FACTORY, [mask, ...flags]);
    }
    this._perfRaw = null;
    this._dpi = null;
    return true;
  }

  async switchProfileSlot(slotIndex) {
    await this.open();
    const maxSlots = Math.max(1, this._deviceInfo?.maxConfigNum ?? 4);
    const clamped = Math.max(0, Math.min(maxSlots - 1, Math.round(Number(slotIndex) || 0)));
    await this._transport.sendCommand(NEW_V3_CMD.SWITCH_PROFILE, [clamped]);
    this._activeProfile = clamped;
    this._perfRaw = null;
    this._dpi = null;
    return clamped;
  }
}

const mouseProtocolPool = new WeakMap();

export function getOrCreateMouseProtocol(hidDevice, options = {}) {
  if (!isLiveWebHidDevice(hidDevice)) return null;
  const existing = mouseProtocolPool.get(hidDevice);
  if (existing) return existing;
  const created = new MchoseMouseProtocol(hidDevice, options);
  mouseProtocolPool.set(hidDevice, created);
  return created;
}

export function disposeMouseProtocol(hidDevice) {
  if (!hidDevice || typeof hidDevice !== 'object') return;
  const existing = mouseProtocolPool.get(hidDevice);
  if (existing) {
    existing.detach();
    mouseProtocolPool.delete(hidDevice);
  }
}
