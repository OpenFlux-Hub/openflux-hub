/**
 * 迈从 (MCHOSE) 键盘 WebHID 协议客户端
 *
 * 覆盖：
 * - KB-GLW（磁轴核心，含 GT 75）：0x55/0xAA 帧头 + sum(bytes[4..]) & 0xFF 校验
 *   - 只读握手：0x03 getInfo + 0x04 getBase（内置 1200ms 超时熔断）
 *   - 性能/灯效 Read-Modify-Write：0x05 getFuncConfig / 0x06 setFuncConfig（非改回报率绝不篡改 e[4]/e[38]）
 *   - 板载槽位切换：0x04 getBase -> 0x0E setBase
 *   - 磁轴触发/RT/精度写入：0xA0 / 0xA1（按 chunkSize=8 对齐分包）
 *   - 实时 RGB 流推色：0xDD (COULD_IGNORE 优先级) 与 restoreHardwareLighting 硬件灯效恢复
 * - KB-QHW（三模机械键盘）：0x4D XOR 校验基础只读支持（0x0900 / 0x0901）
 */

import {
  MchoseGlwTransport,
  MchoseQhwTransport,
  GLW_PRIORITY,
  DEFAULT_HANDSHAKE_TIMEOUT_MS,
  buildGlwPacket,
  parseGlwPacket,
  buildQhwFrame,
  parseQhwFrame,
  isLiveWebHidDevice,
  withTimeoutFuse,
} from './MchoseTransport.js';
import {
  GLW_KEY_TYPE,
  encodeGlwKey,
  decodeGlwKey,
  formatGlwKeybindLabel,
} from '../services/mchoseKeycodeMapper.js';

export {
  buildGlwPacket,
  parseGlwPacket,
  buildQhwFrame,
  parseQhwFrame,
  isLiveWebHidDevice,
  withTimeoutFuse,
};

export const GLW_CMD = Object.freeze({
  GET_INFO: 0x03,
  GET_BASE: 0x04,
  GET_FUNC_CONFIG: 0x05,
  SET_FUNC_CONFIG: 0x06,
  GET_DEFAULT_KEY_MATRIX: 0x07,
  GET_USER_KEY_MATRIX: 0x08,
  SET_USER_KEY_MATRIX: 0x09,
  GET_CUSTOM_LIGHT: 0x0a,
  SET_CUSTOM_LIGHT: 0x0b,
  GET_MACRO_BYTES: 0x0c,
  SET_MACRO_BYTES: 0x0d,
  SET_BASE: 0x0e,
  GET_KEY_TRIGGER: 0xa0,
  SET_KEY_TRIGGER: 0xa1,
  GET_DKS: 0xa2,
  SET_DKS: 0xa3,
  GET_MT: 0xa4,
  SET_MT: 0xa5,
  GET_TGL: 0xa6,
  SET_TGL: 0xa7,
  CALIBRATION_START: 0xa8,
  CALIBRATION_END: 0xa9,
  CALIBRATION_RESTART: 0xb1,
  LIVE_RGB_SIDE2: 0xdc,
  LIVE_RGB_MAIN: 0xdd,
  GET_REALTIME_LIGHT: 0xde,
  LIVE_RGB_SIDE: 0xdf,
  RESTORE_FACTORY: 0xee,
  GET_CUSTOM_DATA: 0xf1,
  SET_CUSTOM_DATA: 0xf2,
});

export const QHW_CMD = Object.freeze({
  GET_DEVICE_INFO: 0x0900,
  GET_FW_VERSION: 0x0901,
  GET_BATTERY: 0x0904,
  SWITCH_PROFILE: 0x0906,
});

export const GLW_POLLING_WIRE_TO_HZ = Object.freeze({
  4: 1000,
  3: 2000,
  2: 4000,
  1: 8000,
  0: 16000,
  5: 32000,
});

export const GLW_POLLING_HZ_TO_WIRE = Object.freeze({
  1000: 4,
  2000: 3,
  4000: 2,
  8000: 1,
  16000: 0,
  32000: 5,
});

export const GLW_MAIN_LIGHT_KEY_TO_ID = Object.freeze({
  custom: 0,
  aurora: 1,
  snow: 2,
  static: 3,
  breath: 4,
  wave: 6,
  ripple: 13,
  off: 255,
});

export const GLW_MAIN_LIGHT_ID_TO_KEY = Object.freeze({
  0: 'custom',
  1: 'aurora',
  2: 'snow',
  3: 'static',
  4: 'breath',
  6: 'wave',
  13: 'ripple',
  255: 'off',
});

export const GLW_SIDE_LIGHT_KEY_TO_ID = Object.freeze({
  follow: 0,
  streamer: 1,
  neon: 2,
  breath: 3,
  static: 4,
  pressure: 5,
  custom: 6,
  off: 255,
});

export const GLW_SIDE_LIGHT_ID_TO_KEY = Object.freeze({
  0: 'follow',
  1: 'streamer',
  2: 'neon',
  3: 'breath',
  4: 'static',
  5: 'pressure',
  6: 'custom',
  255: 'off',
});

export const GLW_SIDE2_LIGHT_KEY_TO_ID = Object.freeze({
  follow: 0,
  streamer: 1,
  neon: 2,
  breathing: 3,
  breath: 3,
  static: 4,
  off: 255,
});

export const GLW_SIDE2_LIGHT_ID_TO_KEY = Object.freeze({
  0: 'follow',
  1: 'streamer',
  2: 'neon',
  3: 'breathing',
  4: 'static',
  255: 'off',
});

// ============================================================================
// 纯函数协议编解码器
// ============================================================================

export function parseGlwInfo(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || []);
  const fwRaw = ((b[1] ?? 0) << 8) | (b[0] ?? 0);
  const rfRaw = ((b[3] ?? 0) << 8) | (b[2] ?? 0);
  const flags = b[6] ?? 0;

  let buildDate = '';
  if (b.length > 7) {
    const asciiBytes = [];
    for (let i = 7; i < b.length; i += 1) {
      const ch = b[i];
      if (ch === 0x00 || ch === 0xff) break;
      if (ch >= 0x20 && ch <= 0x7e) asciiBytes.push(ch);
    }
    buildDate = String.fromCharCode(...asciiBytes).trim();
  }

  return {
    firmwareVersion: fwRaw ? fwRaw.toString(16) : '0',
    rffwVersion: rfRaw ? rfRaw.toString(16) : '0',
    collabType: b[2] ?? 255,
    isReportRateEnhanced: Boolean(flags & 0x01),
    isU3Mode: Boolean((flags >> 1) & 0x01),
    buildDate,
    raw: b,
  };
}

export const GLW_CUSTOM_AREA_SIZE = 1024;
export const GLW_PROFILE_NAMES_OFFSET = 336;
export const GLW_PROFILE_NAMES_LEN = 280;

export function getDefaultMchoseProfileName(displayIndex = 0) {
  const idx = Math.max(0, Math.floor(Number(displayIndex) || 0));
  return idx === 0 ? '默认板载' : `默认板载${idx + 1}`;
}

export function decodeGlwCustomJsonBytes(bytes, fallback = []) {
  const arr = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || []);
  if (arr.length === 0) return fallback;
  const decoder = new TextDecoder();
  let searchFrom = 0;
  while (searchFrom < arr.length) {
    const ffIdx = arr.indexOf(0xff, searchFrom);
    if (ffIdx === -1) break;
    if (ffIdx > 0) {
      try {
        return JSON.parse(decoder.decode(arr.subarray(0, ffIdx)));
      } catch {
        // 继续尝试下一个 0xFF 边界（UTF-8 多字节字符不可能含 0xFF，但容错 JSON 内部异常字节）
      }
    }
    searchFrom = ffIdx + 1;
  }
  try {
    return JSON.parse(decoder.decode(arr));
  } catch {
    return fallback;
  }
}

export function encodeGlwCustomJsonBytes(value, maxLen = GLW_PROFILE_NAMES_LEN) {
  const size = Math.max(56, Math.min(GLW_CUSTOM_AREA_SIZE, Number(maxLen) || GLW_PROFILE_NAMES_LEN));
  const buffer = new Uint8Array(size);
  buffer.fill(0xff);
  const utf8 = new TextEncoder().encode(JSON.stringify(value));
  const copyLen = Math.min(size, utf8.length);
  if (copyLen > 0) {
    buffer.set(utf8.subarray(0, copyLen), 0);
  }
  const writeLength = Math.max(56, Math.min(56 * Math.ceil((copyLen + 1) / 56), size));
  return { buffer, writeLength };
}

export const GLW_MAX_UI_PROFILES = 3;

export function parseGlwBase(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || []);
  const rawOrder = [b[2] ?? 0, b[3] ?? 1, b[4] ?? 2, b[5] ?? 3];
  const validOrder = new Set(rawOrder).size === 4 && rawOrder.every((v) => v >= 0 && v <= 3);
  const profileOrder = validOrder ? rawOrder : [0, 1, 2, 3];
  const rawEnabledProfileCount = b[1] >= 1 && b[1] <= 4 ? b[1] : GLW_MAX_UI_PROFILES;
  const enabledProfileCount = Math.max(1, Math.min(GLW_MAX_UI_PROFILES, rawEnabledProfileCount));
  const needsShrinkToThree = rawEnabledProfileCount > GLW_MAX_UI_PROFILES;
  const rawActiveOrderIdx = b[0] ?? 0;
  const activeOrderIdx = Math.max(0, Math.min(enabledProfileCount - 1, rawActiveOrderIdx));
  const activeProfile = profileOrder[activeOrderIdx] ?? 0;
  const activeSlotIndices = profileOrder.slice(0, enabledProfileCount);
  const supportOrderProfile = validOrder;
  const supportMultiProfile = validOrder ? rawActiveOrderIdx < 4 && (b[1] ?? 0) <= 4 : rawActiveOrderIdx < 4;

  return {
    activeOrderIdx,
    rawActiveOrderIdx,
    enabledProfileCount,
    rawEnabledProfileCount,
    needsShrinkToThree,
    maxKeyboardProfileLength: 4,
    profileOrder,
    activeSlotIndices,
    activeProfile,
    supportOrderProfile,
    supportMultiProfile,
    raw: b,
  };
}

export function buildGlwBaseSwitchPatch(origBytes, targetProfileIndex) {
  const out = new Uint8Array(56);
  if (origBytes && origBytes.length > 0) {
    out.set(origBytes.subarray ? origBytes.subarray(0, 56) : origBytes.slice(0, 56), 0);
  }
  const parsed = parseGlwBase(out);
  const enabledCount = Math.max(1, Math.min(GLW_MAX_UI_PROFILES, parsed.enabledProfileCount));
  const clampedTarget = Math.max(0, Math.min(3, Math.round(Number(targetProfileIndex) || 0)));
  const order = [...parsed.profileOrder];
  const targetPos = order.indexOf(clampedTarget);
  const nextOrderIdx =
    targetPos >= 0 && targetPos < enabledCount
      ? targetPos
      : Math.max(0, Math.min(enabledCount - 1, targetPos >= 0 ? targetPos : 0));

  out[0] = nextOrderIdx & 0xff;
  out[1] = enabledCount & 0xff;
  out[2] = order[0] & 0xff;
  out[3] = order[1] & 0xff;
  out[4] = order[2] & 0xff;
  out[5] = order[3] & 0xff;
  return out;
}

export function parseGlwFuncConfig(bytes, activeProfile = 0) {
  const e = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || []);
  const layerByte = (e[1] ?? 0) & 0x0f;
  const macMode = layerByte % 4 >= 2;
  const rateWire = (e[4] ?? 4) & 0x0f;
  const tickRate = ((e[4] ?? 0) >> 4) & 0x0f;
  const pollingRateHz = GLW_POLLING_WIRE_TO_HZ[rateWire] ?? 1000;

  const lockByte = e[6] ?? 0;
  const magByte = e[7] ?? 0;

  const mainEffectId = e[8] ?? 1;
  const mainSpeedWire = Math.min(4, e[10] ?? 2);
  const sideEffectId = e[24] ?? 0;
  const sideSpeedWire = Math.min(4, e[26] ?? 2);
  const sleepTimeWire = (e[35] ?? 0) & 0xff;
  const sleepMode = (e[36] ?? 0) & 0xff;
  const neverSleep = sleepMode === 1;
  const sleepMinutes =
    sleepTimeWire > 0 ? Math.max(1, Math.min(30, Math.round((sleepTimeWire * 30) / 60))) : 0;
  const side2EffectId = e[44] ?? 0;
  const side2SpeedWire = Math.min(4, e[46] ?? 2);

  return {
    activeProfile,
    macMode,
    pollingRateHz,
    reportRateWire: rateWire,
    tickRate,
    lockWin: Boolean(lockByte & 0x01),
    lockAltTab: Boolean(lockByte & 0x02),
    lockAltF4: Boolean(lockByte & 0x04),
    tachyonMode: Boolean(magByte & 0x01),
    bottomrapidtriggerMode: Boolean(magByte & 0x02),
    travelCheck: Boolean(magByte & 0x04),
    debugMode: Boolean(magByte & 0x08),
    debounceLevel: (magByte >> 5) & 0x07,
    rtsmart: e[20] ?? 0,
    sleepTimeWire,
    sleepMode,
    sleepMinutes,
    neverSleep,
    mainLight: {
      effect: mainEffectId,
      modeKey: GLW_MAIN_LIGHT_ID_TO_KEY[mainEffectId] || 'aurora',
      enabled: mainEffectId !== 255,
      brightness: e[9] ?? 80,
      speed: 5 - mainSpeedWire, // 1..5 UI scale
      direction: e[11] ?? 0,
      rainbow: (e[12] ?? 0) === 1,
      rgb: [e[14] ?? 255, e[15] ?? 255, e[16] ?? 255],
    },
    sideLight: {
      effect: sideEffectId,
      modeKey: GLW_SIDE_LIGHT_ID_TO_KEY[sideEffectId] || 'follow',
      enabled: sideEffectId !== 255,
      brightness: e[25] ?? 80,
      speed: 5 - sideSpeedWire,
      rainbow: (e[27] ?? 0) === 1,
      rgb: [e[29] ?? 255, e[30] ?? 255, e[31] ?? 255],
    },
    sideLight2: {
      effect: side2EffectId,
      modeKey: GLW_SIDE2_LIGHT_ID_TO_KEY[side2EffectId] || 'follow',
      enabled: side2EffectId !== 255,
      brightness: e[45] ?? 80,
      speed: 5 - side2SpeedWire,
      rainbow: (e[47] ?? 0) === 1,
      rgb: [e[49] ?? 255, e[50] ?? 255, e[51] ?? 255],
    },
    raw: e,
  };
}

/**
 * FuncConfig 严格 Read-Modify-Write 补丁构造器
 * 铁律：未显式传入 pollingRateHz / reportRateWire 时，绝不篡改 e[4] 与 e[38]！
 */
export function applyGlwFuncConfigPatch(origBytes, patch = {}, activeProfile = 0) {
  const out = new Uint8Array(64);
  if (origBytes && origBytes.length > 0) {
    out.set(origBytes.subarray ? origBytes.subarray(0, 64) : origBytes.slice(0, 64), 0);
  }

  if (patch.macMode !== undefined) {
    const modeNibble = (activeProfile * 4 + (patch.macMode ? 2 : 0)) & 0x0f;
    out[1] = (out[1] & 0xf0) | modeNibble;
    if (patch.macMode) {
      out[6] &= ~0x01;
    }
  }

  if (patch.pollingRateHz !== undefined || patch.reportRateWire !== undefined) {
    const wire =
      patch.reportRateWire !== undefined
        ? patch.reportRateWire & 0x0f
        : (GLW_POLLING_HZ_TO_WIRE[Number(patch.pollingRateHz)] ?? (out[4] & 0x0f));
    out[4] = (out[4] & 0xf0) | (wire & 0x0f);
  }
  if (patch.reportRate24gWire !== undefined) {
    out[38] = patch.reportRate24gWire & 0xff;
  }

  if (patch.lockWin !== undefined) {
    out[6] = patch.lockWin ? out[6] | 0x01 : out[6] & ~0x01;
  }
  if (patch.lockAltTab !== undefined) {
    out[6] = patch.lockAltTab ? out[6] | 0x02 : out[6] & ~0x02;
  }
  if (patch.lockAltF4 !== undefined) {
    out[6] = patch.lockAltF4 ? out[6] | 0x04 : out[6] & ~0x04;
  }

  if (patch.tachyonMode !== undefined) {
    out[7] = patch.tachyonMode ? out[7] | 0x01 : out[7] & ~0x01;
  }
  if (patch.bottomrapidtriggerMode !== undefined) {
    out[7] = patch.bottomrapidtriggerMode ? out[7] | 0x02 : out[7] & ~0x02;
  }
  if (patch.travelCheck !== undefined) {
    out[7] = patch.travelCheck ? out[7] | 0x04 : out[7] & ~0x04;
  }
  if (patch.debugMode !== undefined) {
    out[7] = patch.debugMode ? out[7] | 0x08 : out[7] & ~0x08;
  }
  if (patch.debounceLevel !== undefined) {
    const lv = Math.max(0, Math.min(7, Math.round(Number(patch.debounceLevel) || 0)));
    out[7] = (out[7] & ~0xe0) | ((lv & 0x07) << 5);
  }
  if (patch.rtsmart !== undefined) {
    out[20] = Math.max(0, Math.min(15, Math.round(Number(patch.rtsmart) || 0)));
  }

  // 休眠时长 e[35]（30 秒步进：分钟 * 2）与休眠模式 e[36]（1 = 永不休眠，0 = 开启休眠）
  if (patch.sleepTimeWire !== undefined || patch.sleepMinutes !== undefined) {
    const wire =
      patch.sleepTimeWire !== undefined
        ? Math.max(0, Math.min(255, Math.round(Number(patch.sleepTimeWire) || 0)))
        : Math.max(
            2,
            Math.min(60, Math.round(Math.max(1, Math.min(30, Number(patch.sleepMinutes) || 1)) * 2))
          );
    out[35] = wire & 0xff;
    if (patch.neverSleep === undefined && patch.sleepMode === undefined) {
      out[36] = 0;
    }
  }
  if (patch.neverSleep !== undefined || patch.sleepMode !== undefined) {
    const sm =
      patch.sleepMode !== undefined
        ? Number(patch.sleepMode)
          ? 1
          : 0
        : patch.neverSleep
          ? 1
          : 0;
    out[36] = sm & 0xff;
  }

  if (patch.mainLight) {
    const ml = patch.mainLight;
    if (ml.enabled === false || ml.modeKey === 'off') {
      out[8] = 255;
    } else if (typeof ml.modeKey === 'string' && GLW_MAIN_LIGHT_KEY_TO_ID[ml.modeKey] !== undefined) {
      out[8] = GLW_MAIN_LIGHT_KEY_TO_ID[ml.modeKey];
    } else if (ml.effect !== undefined) {
      out[8] = Number(ml.effect) & 0xff;
    } else if (ml.enabled === true && out[8] === 255) {
      out[8] = 1;
    }
    if (ml.brightness !== undefined) {
      out[9] = Math.max(0, Math.min(100, Math.round(Number(ml.brightness))));
    }
    if (ml.speed !== undefined) {
      // 兼容 UI 1..5 档位 -> 线值 4..0（0最快，4最慢）
      const uiSpeed = Math.max(1, Math.min(5, Math.round(Number(ml.speed))));
      out[10] = 5 - uiSpeed;
    }
    if (ml.direction !== undefined) {
      out[11] = Number(ml.direction) ? 1 : 0;
    }
    if (ml.rainbow !== undefined) {
      out[12] = ml.rainbow ? 1 : 0;
    }
    if (Array.isArray(ml.rgb) && ml.rgb.length >= 3) {
      out[14] = ml.rgb[0] & 0xff;
      out[15] = ml.rgb[1] & 0xff;
      out[16] = ml.rgb[2] & 0xff;
    }
  }

  if (patch.sideLight) {
    const sl = patch.sideLight;
    if (sl.enabled === false || sl.modeKey === 'off') {
      out[24] = 255;
    } else if (typeof sl.modeKey === 'string' && GLW_SIDE_LIGHT_KEY_TO_ID[sl.modeKey] !== undefined) {
      out[24] = GLW_SIDE_LIGHT_KEY_TO_ID[sl.modeKey];
    } else if (sl.effect !== undefined) {
      out[24] = Number(sl.effect) & 0xff;
    } else if (sl.enabled === true && out[24] === 255) {
      out[24] = 0;
    }
    if (sl.brightness !== undefined) {
      out[25] = Math.max(0, Math.min(100, Math.round(Number(sl.brightness))));
    }
    if (sl.speed !== undefined) {
      const uiSpeed = Math.max(1, Math.min(5, Math.round(Number(sl.speed))));
      out[26] = 5 - uiSpeed;
    }
    if (sl.rainbow !== undefined) {
      out[27] = sl.rainbow ? 1 : 0;
    }
    if (Array.isArray(sl.rgb) && sl.rgb.length >= 3) {
      out[29] = sl.rgb[0] & 0xff;
      out[30] = sl.rgb[1] & 0xff;
      out[31] = sl.rgb[2] & 0xff;
    }
  }

  if (patch.sideLight2) {
    const s2 = patch.sideLight2;
    if (s2.enabled === false || s2.modeKey === 'off') {
      out[44] = 255;
    } else if (typeof s2.modeKey === 'string' && GLW_SIDE2_LIGHT_KEY_TO_ID[s2.modeKey] !== undefined) {
      out[44] = GLW_SIDE2_LIGHT_KEY_TO_ID[s2.modeKey];
    } else if (s2.effect !== undefined) {
      out[44] = Number(s2.effect) & 0xff;
    } else if (s2.enabled === true && out[44] === 255) {
      out[44] = 0;
    }
    if (s2.brightness !== undefined) {
      out[45] = Math.max(0, Math.min(100, Math.round(Number(s2.brightness))));
    }
    if (s2.speed !== undefined) {
      const uiSpeed = Math.max(1, Math.min(5, Math.round(Number(s2.speed))));
      out[46] = 5 - uiSpeed;
    }
    if (s2.rainbow !== undefined) {
      out[47] = s2.rainbow ? 1 : 0;
    }
    if (Array.isArray(s2.rgb) && s2.rgb.length >= 3) {
      out[49] = s2.rgb[0] & 0xff;
      out[50] = s2.rgb[1] & 0xff;
      out[51] = s2.rgb[2] & 0xff;
    }
  }

  return out;
}

function precisionMmToWire(precisionMm) {
  if (precisionMm === 0.001 || precisionMm === 2) return 2;
  if (precisionMm === 0.005 || precisionMm === 1) return 1;
  return 0;
}

function precisionWireToBase(precisionWire, switchStepValue = 100) {
  if (precisionWire === 2) return 1000;
  if (precisionWire === 1) return 200;
  return switchStepValue === 50 ? 50 : 100;
}

function chooseRtEncoding(mmValue, { switchStepValue = 100, preferPrecision = null } = {}) {
  const clampedMm = Math.max(0.001, Math.min(3.5, Number(mmValue) || 0.1));
  const scaled1000 = Math.round(clampedMm * 1000);

  if ((preferPrecision === 2 || scaled1000 % 5 !== 0) && scaled1000 <= 500) {
    return { precision: 2, rawValue: Math.max(1, Math.min(500, scaled1000)) };
  }
  if ((preferPrecision === 1 || scaled1000 % 10 === 5) && scaled1000 <= 2500) {
    return { precision: 1, rawValue: Math.max(1, Math.min(500, Math.round(clampedMm * 200))) };
  }
  const base = switchStepValue === 50 ? 50 : 100;
  return {
    precision: 0,
    rawValue: Math.max(1, Math.min(512, Math.round(clampedMm * base))),
  };
}

export function decodeGlwKeyTrigger(bytes8, options = {}) {
  const step = options.switchStepValue ?? 100;
  const switchType = bytes8[0] & 0x0f;
  const priority = (bytes8[1] >> 4) & 0x0f;
  const keyMode = bytes8[1] & 0x0f;

  const actRaw = (bytes8[2] | ((bytes8[3] & 0x01) << 8)) + 1;
  const releasePrecision = (bytes8[3] >> 1) & 0x03;
  const pressPrecision = (bytes8[3] >> 3) & 0x03;

  const rtPressRaw = (bytes8[4] | ((bytes8[5] & 0x01) << 8)) + 1;
  const pressDeadzoneRaw = (bytes8[5] >> 1) & 0x7f;

  const rtReleaseRaw = (bytes8[6] | ((bytes8[7] & 0x01) << 8)) + 1;
  const releaseDeadzoneRaw = (bytes8[7] >> 1) & 0x7f;

  const pressBase = precisionWireToBase(pressPrecision, step);
  const releaseBase = precisionWireToBase(releasePrecision, step);

  return {
    switchType,
    priority,
    keyMode,
    rtEnabled: keyMode === 1 || keyMode === 2,
    continuousRt: keyMode === 2,
    actuationMm: Number((actRaw / step).toFixed(3)),
    rtPressMm: Number((rtPressRaw / pressBase).toFixed(3)),
    rtReleaseMm: Number((rtReleaseRaw / releaseBase).toFixed(3)),
    pressPrecision,
    releasePrecision,
    precisionMm: pressPrecision === 2 ? 0.001 : pressPrecision === 1 ? 0.005 : 0.01,
    topDeadzoneMm: Number((pressDeadzoneRaw / step).toFixed(3)),
    bottomDeadzoneMm: Number((releaseDeadzoneRaw / step).toFixed(3)),
  };
}

export function encodeGlwKeyTrigger(entry = {}, options = {}) {
  const step = options.switchStepValue ?? 100;
  const switchType = (entry.switchType ?? 0) & 0x0f;
  const priority = (entry.priority ?? 0) & 0x0f;
  const keyMode =
    entry.keyMode !== undefined
      ? entry.keyMode & 0x0f
      : entry.continuousRt
        ? 2
        : entry.rtEnabled
          ? 1
          : 0;

  const actRaw = Math.max(1, Math.min(512, Math.round((Number(entry.actuationMm) || 0.5) * step)));
  const actEnc = actRaw - 1;

  const preferPrec =
    entry.precision !== undefined ? precisionMmToWire(entry.precision) : entry.pressPrecision ?? null;
  const pEnc = chooseRtEncoding(entry.rtPressMm ?? 0.1, {
    switchStepValue: step,
    preferPrecision: preferPrec,
  });
  const rEnc = chooseRtEncoding(entry.rtReleaseMm ?? entry.rtPressMm ?? 0.1, {
    switchStepValue: step,
    preferPrecision: preferPrec,
  });

  const rtPressEnc = Math.max(0, Math.min(511, pEnc.rawValue - 1));
  const rtRelEnc = Math.max(0, Math.min(511, rEnc.rawValue - 1));
  const pressDz = Math.max(0, Math.min(127, Math.round((Number(entry.topDeadzoneMm) || 0) * step)));
  const relDz = Math.max(0, Math.min(127, Math.round((Number(entry.bottomDeadzoneMm) || 0) * step)));

  const bytes = new Uint8Array(8);
  bytes[0] = 0xa0 | switchType;
  bytes[1] = (priority << 4) | keyMode;
  bytes[2] = actEnc & 0xff;
  bytes[3] =
    ((actEnc >> 8) & 0x01) |
    ((rEnc.precision & 0x03) << 1) |
    ((pEnc.precision & 0x03) << 3);
  bytes[4] = rtPressEnc & 0xff;
  bytes[5] = ((rtPressEnc >> 8) & 0x01) | ((pressDz & 0x7f) << 1);
  bytes[6] = rtRelEnc & 0xff;
  bytes[7] = ((rtRelEnc >> 8) & 0x01) | ((relDz & 0x7f) << 1);
  return bytes;
}

export function parseQhwDeviceInfo(payload) {
  const p = payload instanceof Uint8Array ? payload : Uint8Array.from(payload || []);
  const vid = (p[0] ?? 0) | ((p[1] ?? 0) << 8);
  const pid = (p[2] ?? 0) | ((p[3] ?? 0) << 8);
  const connectStatus = p[10] ?? 0;
  const chargeStatus = p[11] ?? 0;
  const batteryLevel = p[12] ?? 0;

  return {
    vid,
    pid,
    connectionMode: connectStatus === 2 ? '2.4g' : connectStatus === 3 ? 'bluetooth' : 'wired',
    isCharging: chargeStatus === 1,
    batteryPercent: batteryLevel > 0 ? Math.min(100, batteryLevel) : null,
    raw: p,
  };
}

// ============================================================================
// 迈从键盘 WebHID 协议客户端（支持 KB-GLW 全读写 + KB-QHW 基础只读）
// ============================================================================

export function resolveGlwCalibrationKeyIndex(
  frame,
  {
    defaultKeyMatrixRaw = null,
    allKeys = [],
    extraKeys = [],
    decodeGlwKeyFn = null,
  } = {}
) {
  if (!frame || (frame.type === 0 && frame.code1 === 0 && frame.code2 === 0)) {
    return null;
  }
  const t = Number(frame.type ?? 0) & 0xff;
  const c1 = Number(frame.code1 ?? 0) & 0xff;
  const c2 = Number(frame.code2 ?? 0) & 0xff;

  const validIndexSet = new Set();
  const byHidCode = new Map();
  for (const k of allKeys || []) {
    const idx = k?.index ?? k?.keyIndex;
    if (idx !== undefined && idx !== null) {
      validIndexSet.add(Number(idx));
    }
    const hid = k?.hidCode ?? k?.hidUsage ?? k?.code;
    if (hid !== undefined && hid !== null && Number(hid) > 0 && idx !== undefined && idx !== null) {
      byHidCode.set(Number(hid), Number(idx));
    }
  }
  for (const ek of extraKeys || []) {
    const idx = ek?.keyIndex ?? ek?.index;
    if (idx !== undefined && idx !== null) {
      validIndexSet.add(Number(idx));
    }
  }

  // 1. 优先精确匹配 0x07 出厂默认键阵三元组（100% 对齐 M HUB cizhou）
  if (defaultKeyMatrixRaw && defaultKeyMatrixRaw.length >= 3) {
    const maxSlots = Math.min(128, Math.floor(defaultKeyMatrixRaw.length / 3));
    for (let i = 0; i < maxSlots; i += 1) {
      if (
        defaultKeyMatrixRaw[i * 3] === t &&
        defaultKeyMatrixRaw[i * 3 + 1] === c1 &&
        defaultKeyMatrixRaw[i * 3 + 2] === c2
      ) {
        if (validIndexSet.size === 0 || validIndexSet.has(i)) {
          return i;
        }
      }
    }
  }

  // 2. 匹配扩展/侧边实体键默认三元组（如 GT 75 左侧 RT 键 [0xF0, 0xFA, 0x00]）
  for (const ek of extraKeys || []) {
    const tri = ek?.defaultTriplet;
    if (Array.isArray(tri) && tri.length >= 3) {
      if ((tri[0] & 0xff) === t && (tri[1] & 0xff) === c1 && (tri[2] & 0xff) === c2) {
        const idx = ek?.keyIndex ?? ek?.index;
        if (idx !== undefined && idx !== null) return Number(idx);
      }
    }
  }

  // 3. 标准 HID / 修饰键掩码 / Fn 键解码匹配（支持 GT 75 布局中的 hidCode 字段）
  if (typeof decodeGlwKeyFn === 'function') {
    const decoded = decodeGlwKeyFn(t, c1, c2);
    const decodedHid = Number(decoded?.hidCode ?? 0);
    if (decodedHid > 0 && byHidCode.has(decodedHid)) {
      return byHidCode.get(decodedHid);
    }
  }

  // 4. 直接按 code2 / code1 兜底查表
  if (c2 > 0 && byHidCode.has(c2)) return byHidCode.get(c2);
  if (c1 > 0 && byHidCode.has(c1)) return byHidCode.get(c1);
  return null;
}

export class MchoseKeyboardProtocol {
  constructor(hidDevice, options = {}) {
    this.device = hidDevice;
    this.protocolFamily = options.protocolFamily || 'glw';
    this.timeoutMs = options.timeoutMs ?? DEFAULT_HANDSHAKE_TIMEOUT_MS;
    this.keyCount = options.keyCount ?? 82;

    this._transport =
      this.protocolFamily === 'qhw'
        ? new MchoseQhwTransport(hidDevice, { timeoutMs: this.timeoutMs })
        : new MchoseGlwTransport(hidDevice, { timeoutMs: this.timeoutMs, retries: 1 });

    this._info = null;
    this._base = null;
    this._baseRaw = null;
    this._funcConfigRaw = null;
    this._funcConfig = null;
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

  on(eventName, handler) {
    if (typeof this._transport?.on === 'function') {
      return this._transport.on(eventName, handler);
    }
    return () => {};
  }

  /**
   * 只读轻量握手（带 1200ms 熔断）：
   * - KB-GLW: 0x03 getInfo + 0x04 getBase
   * - KB-QHW: 0x0900 getDeviceInfo
   */
  async probeHandshake({ timeoutMs = this.timeoutMs } = {}) {
    return withTimeoutFuse(
      async () => {
        await this.open();

        if (this.protocolFamily === 'qhw') {
          const infoFrame = await this._transport.sendCommand(QHW_CMD.GET_DEVICE_INFO, [], {
            timeoutMs,
          });
          const qhwInfo = parseQhwDeviceInfo(infoFrame.payload);
          return {
            verified: true,
            protocolFamily: 'qhw',
            firmwareVersion: '',
            activeProfile: 0,
            enabledProfileCount: GLW_MAX_UI_PROFILES,
            batteryPercent: qhwInfo.batteryPercent,
            isCharging: qhwInfo.isCharging,
            connectionMode: qhwInfo.connectionMode,
            info: qhwInfo,
          };
        }

        const infoBytes = await this._transport.readBlock(GLW_CMD.GET_INFO, 0, 56, {
          preserveShortLength: true,
          timeoutMs,
          retries: 0,
        });
        this._info = parseGlwInfo(infoBytes);

        const baseBytes = await this._transport.readBlock(GLW_CMD.GET_BASE, 0, 56, {
          timeoutMs,
          retries: 0,
        });
        this._baseRaw = baseBytes;
        this._base = parseGlwBase(baseBytes);

        // 对齐官方 M HUB：若硬件 EEPROM 的 b[1] > 3，自动缩减回界面支持的最大 3 槽板载
        if (this._base.needsShrinkToThree) {
          try {
            const shrunkBytes = buildGlwBaseSwitchPatch(baseBytes, this._base.activeProfile);
            await this._transport.writeBlock(GLW_CMD.SET_BASE, 0, shrunkBytes, {
              timeoutMs: Math.min(timeoutMs, 800),
              retries: 0,
            });
            this._baseRaw = shrunkBytes;
            this._base = parseGlwBase(shrunkBytes);
          } catch {
            // 非阻塞自愈：设备忙或只读时保持 UI 上限为 3 槽
          }
        }

        return {
          verified: true,
          protocolFamily: 'glw',
          firmwareVersion: this._info.firmwareVersion,
          collabType: this._info.collabType,
          isReportRateEnhanced: this._info.isReportRateEnhanced,
          isU3Mode: this._info.isU3Mode,
          activeProfile: this._base.activeProfile,
          enabledProfileCount: this._base.enabledProfileCount,
          profileOrder: [...this._base.profileOrder],
          activeSlotIndices: [...this._base.activeSlotIndices],
          info: this._info,
          base: this._base,
        };
      },
      timeoutMs,
      `MCHOSE ${this.protocolFamily.toUpperCase()} probeHandshake`
    );
  }

  async getBase() {
    if (this.protocolFamily !== 'glw') {
      return {
        activeProfile: 0,
        enabledProfileCount: GLW_MAX_UI_PROFILES,
        profileOrder: [0, 1, 2, 3],
        activeSlotIndices: [0, 1, 2],
      };
    }
    await this.open();
    const baseBytes = await this._transport.readBlock(GLW_CMD.GET_BASE, 0, 56);
    this._baseRaw = baseBytes;
    this._base = parseGlwBase(baseBytes);
    return this._base;
  }

  async switchProfileSlot(slotIndex, { settleMs = 450 } = {}) {
    const clamped = Math.max(0, Math.min(3, Math.round(Number(slotIndex) || 0)));
    await this.open();

    if (this.protocolFamily === 'qhw') {
      await this._transport.sendCommand(QHW_CMD.SWITCH_PROFILE, [clamped]);
      return clamped;
    }

    // 对齐官方 M HUB setBase：发送 0x0E 前始终重新读取最新 0x04 base 字节
    try {
      await this.getBase();
    } catch (err) {
      if (!this._baseRaw) throw err;
    }

    const nextBaseBytes = buildGlwBaseSwitchPatch(this._baseRaw, clamped);
    const expectedParsed = parseGlwBase(nextBaseBytes);
    const safeSettleMs = Math.max(0, Number(settleMs) || 0);

    let settledResolve = null;
    let settleTimer = null;
    let tailTimer = null;
    let offProfileEvt = null;
    const settlePromise =
      safeSettleMs > 0
        ? new Promise((resolve) => {
            settledResolve = resolve;
            offProfileEvt = this._transport.on('profile', () => {
              if (settleTimer) {
                clearTimeout(settleTimer);
                settleTimer = null;
              }
              if (!tailTimer) {
                tailTimer = setTimeout(() => {
                  tailTimer = null;
                  resolve();
                }, 80);
              }
            });
          })
        : null;

    try {
      await this._transport.writeBlock(GLW_CMD.SET_BASE, 0, nextBaseBytes);
      if (settlePromise) {
        settleTimer = setTimeout(() => {
          settleTimer = null;
          settledResolve?.();
        }, safeSettleMs);
        await settlePromise;
      }
    } finally {
      offProfileEvt?.();
      if (settleTimer) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
      if (tailTimer) {
        clearTimeout(tailTimer);
        tailTimer = null;
      }
    }

    this._baseRaw = nextBaseBytes;
    this._base = expectedParsed;
    this._funcConfigRaw = null;

    // 切换完成后回读真实硬件槽位状态
    try {
      await this.getBase();
    } catch {
      // 若回读短暂失败，保留已确认写入的目标状态
    }
    return this._base.activeProfile;
  }

  /**
   * 读取键盘硬件自定义区存储的真实板载配置名称列表（0xF1，offset = profile * 1024 + 336，len = 280）
   */
  async getProfileNames(profileIndex = 0) {
    if (this.protocolFamily !== 'glw') {
      return ['', '', '', ''];
    }
    await this.open();
    const pIdx = Math.max(0, Math.min(3, Math.round(Number(profileIndex) || 0)));
    const raw = await this._transport.readBlock(
      GLW_CMD.GET_CUSTOM_DATA,
      pIdx * GLW_CUSTOM_AREA_SIZE + GLW_PROFILE_NAMES_OFFSET,
      GLW_PROFILE_NAMES_LEN,
      { maxChunk: 56 }
    );
    const parsed = decodeGlwCustomJsonBytes(raw, []);
    return Array.from({ length: 4 }, (_, i) =>
      Array.isArray(parsed) && typeof parsed[i] === 'string' ? parsed[i] : ''
    );
  }

  /**
   * 将用户手动修改后的板载配置名称写回键盘硬件自定义区（0xF2）
   */
  async setProfileNames(namesArray = [], { syncAllProfiles = true } = {}) {
    const normalized = Array.from({ length: 4 }, (_, i) =>
      typeof namesArray?.[i] === 'string' ? namesArray[i].trim() : ''
    );
    if (this.protocolFamily !== 'glw') {
      return normalized;
    }
    await this.open();
    const { buffer, writeLength } = encodeGlwCustomJsonBytes(normalized, GLW_PROFILE_NAMES_LEN);
    const payload = buffer.subarray(0, writeLength);
    const targets = syncAllProfiles ? [0, 1, 2, 3] : [this._base?.activeProfile ?? 0];
    for (const pIdx of targets) {
      await this._transport.writeBlock(
        GLW_CMD.SET_CUSTOM_DATA,
        pIdx * GLW_CUSTOM_AREA_SIZE + GLW_PROFILE_NAMES_OFFSET,
        payload,
        { maxPayload: 56 }
      );
    }
    return normalized;
  }

  /**
   * 读取指定板载槽位的自定义逐键 RGB 涂色（0x0A，offset = 512 * profile）
   */
  async getPerKeyColors(ledCount = 170, profileIndex = null) {
    if (this.protocolFamily !== 'glw') return {};
    await this.open();
    const profile = Math.max(0, Math.min(3, Number(profileIndex ?? this._base?.activeProfile ?? 0) || 0));
    const count = Math.min(170, Math.max(1, Math.round(Number(ledCount) || 170)));
    const raw = await this._transport.readBlock(
      GLW_CMD.GET_CUSTOM_LIGHT,
      512 * profile,
      count * 3,
      { maxChunk: 54 }
    );
    const out = {};
    const toHex = (v) => Math.max(0, Math.min(255, v & 0xff)).toString(16).padStart(2, '0');
    const maxLeds = Math.min(count, Math.floor(raw.length / 3));
    for (let i = 0; i < maxLeds; i += 1) {
      const r = raw[i * 3] & 0xff;
      const g = raw[i * 3 + 1] & 0xff;
      const b = raw[i * 3 + 2] & 0xff;
      if (r === 0 && g === 0 && b === 0) continue;
      out[i] = `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
    }
    return out;
  }

  async getFuncConfig(profileIndex = null) {
    if (this.protocolFamily !== 'glw') return null;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const raw = await this._transport.readBlock(GLW_CMD.GET_FUNC_CONFIG, 64 * profile, 64);
    this._funcConfigRaw = raw;
    this._funcConfig = parseGlwFuncConfig(raw, profile);
    return this._funcConfig;
  }

  async patchFuncConfig(patch = {}, profileIndex = null) {
    if (this.protocolFamily !== 'glw') return null;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    if (!this._funcConfigRaw) {
      await this.getFuncConfig(profile);
    }
    const nextBytes = applyGlwFuncConfigPatch(this._funcConfigRaw, patch, profile);
    await this._transport.writeBlock(GLW_CMD.SET_FUNC_CONFIG, 64 * profile, nextBytes);
    this._funcConfigRaw = nextBytes;
    this._funcConfig = parseGlwFuncConfig(nextBytes, profile);
    return this._funcConfig;
  }

  async setPollingRate(hz) {
    return this.patchFuncConfig({ pollingRateHz: Number(hz) });
  }

  async setLighting(lightPatch) {
    return this.patchFuncConfig(lightPatch);
  }

  async setSystemFlags(flagsPatch) {
    return this.patchFuncConfig(flagsPatch);
  }

  async getGlobalTriggerSummary(profileIndex = null) {
    if (this.protocolFamily !== 'glw') return null;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const raw8 = await this._transport.readBlock(GLW_CMD.GET_KEY_TRIGGER, 1024 * profile, 8);
    return decodeGlwKeyTrigger(raw8);
  }

  /**
   * 写入全局磁轴触发参数（AP / RT / 精度），按 8B 结构体对齐分包下发 0xA1
   */
  async applyGlobalTrigger(triggerConfig = {}, profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const count = Math.max(1, Math.min(128, Number(triggerConfig.keyCount ?? this.keyCount) || 82));
    const singleKeyBytes = encodeGlwKeyTrigger(triggerConfig);
    const fullBuf = new Uint8Array(count * 8);
    for (let i = 0; i < count; i += 1) {
      fullBuf.set(singleKeyBytes, i * 8);
    }
    await this._transport.writeBlock(GLW_CMD.SET_KEY_TRIGGER, 1024 * profile, fullBuf, {
      chunkSize: 8,
    });
    return true;
  }

  /**
   * 实时 RGB 帧推色（主区 0xDD + 侧/底环绕灯带 0xDF + 副/顶灯带 0xDC，COULD_IGNORE 优先级避免阻塞控制指令）
   * 兼容三种入参：
   * 1) 分段显式指定：writeLiveRgbFrame(mainBuf, { sideRanges: [{ offsetBytes, data }], side2Ranges: [{ offsetBytes, data }], includeSideLights })
   * 2) 单段显式分离：writeLiveRgbFrame(mainBuf, { sideRgb, sideOffset, includeSideLights })
   * 3) 连续全量：writeLiveRgbFrame(fullBuf) 且长度大于 sideOffset（默认 99*3=297）时自动拆分
   */
  async writeLiveRgbFrame(rgbUint8Array, options = {}) {
    if (!(rgbUint8Array instanceof Uint8Array)) {
      throw new TypeError('writeLiveRgbFrame expects Uint8Array');
    }
    if (this.protocolFamily !== 'glw' || rgbUint8Array.length === 0) return false;
    await this.open();

    const sideOffset =
      Number.isInteger(options.sideOffset) && options.sideOffset >= 0
        ? options.sideOffset
        : 99 * 3;
    const includeSideLights = options.includeSideLights !== false;

    let mainSlice = rgbUint8Array;
    const sideRanges = [];
    const side2Ranges = [];

    if (Array.isArray(options.sideRanges) || Array.isArray(options.side2Ranges)) {
      if (includeSideLights && Array.isArray(options.sideRanges)) {
        for (const r of options.sideRanges) {
          if (r && r.data instanceof Uint8Array && r.data.length > 0 && Number.isInteger(r.offsetBytes) && r.offsetBytes >= 0) {
            sideRanges.push({ offsetBytes: r.offsetBytes, data: r.data });
          }
        }
      }
      if (includeSideLights && Array.isArray(options.side2Ranges)) {
        for (const r of options.side2Ranges) {
          if (r && r.data instanceof Uint8Array && r.data.length > 0 && Number.isInteger(r.offsetBytes) && r.offsetBytes >= 0) {
            side2Ranges.push({ offsetBytes: r.offsetBytes, data: r.data });
          }
        }
      }
    } else if (options.sideRgb instanceof Uint8Array) {
      if (includeSideLights && options.sideRgb.length > 0) {
        sideRanges.push({ offsetBytes: sideOffset, data: options.sideRgb });
      }
    } else if (rgbUint8Array.length > sideOffset) {
      mainSlice = rgbUint8Array.subarray(0, sideOffset);
      if (includeSideLights) {
        sideRanges.push({ offsetBytes: sideOffset, data: rgbUint8Array.subarray(sideOffset) });
      }
    }

    if (mainSlice.length > 0) {
      await this._transport.writeBlock(GLW_CMD.LIVE_RGB_MAIN, 0, mainSlice, {
        chunkSize: 3,
        maxPayload: 54,
        priority: GLW_PRIORITY.COULD_IGNORE,
        expectResponse: false,
      });
    }
    for (const seg of sideRanges) {
      await this._transport.writeBlock(GLW_CMD.LIVE_RGB_SIDE, seg.offsetBytes, seg.data, {
        chunkSize: 3,
        maxPayload: 54,
        priority: GLW_PRIORITY.COULD_IGNORE,
        expectResponse: false,
      });
    }
    for (const seg of side2Ranges) {
      await this._transport.writeBlock(GLW_CMD.LIVE_RGB_SIDE2, seg.offsetBytes, seg.data, {
        chunkSize: 3,
        maxPayload: 54,
        priority: GLW_PRIORITY.COULD_IGNORE,
        expectResponse: false,
      });
    }
    return true;
  }

  /**
   * 按键表批量读取每键 8B 磁轴触发结构体（0xA0）
   */
  async readAllKeyTriggers(keyIndices = [], profileIndex = null) {
    if (this.protocolFamily !== 'glw') return {};
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const validIndices = (Array.isArray(keyIndices) ? keyIndices : [])
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n >= 0 && n < 128);
    if (validIndices.length === 0) return {};

    const maxIdx = Math.max(...validIndices);
    const totalBytes = (maxIdx + 1) * 8;
    const block = await this._transport.readBlock(
      GLW_CMD.GET_KEY_TRIGGER,
      1024 * profile,
      totalBytes,
      { chunkSize: 8 }
    );
    const result = {};
    for (const idx of validIndices) {
      const slice = block.subarray(idx * 8, idx * 8 + 8);
      if (slice.length === 8) {
        result[idx] = { keyIndex: idx, ...decodeGlwKeyTrigger(slice) };
      }
    }
    return result;
  }

  /**
   * 按单键批量写入 8B 磁轴触发结构体（0xA1，按相邻区间合并减少 HID 帧数）
   */
  async writeKeyTriggersBatch(entries = [], profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    const list = (Array.isArray(entries) ? entries : [])
      .filter((e) => e && Number.isInteger(Number(e.keyIndex)) && Number(e.keyIndex) >= 0 && Number(e.keyIndex) < 128)
      .sort((a, b) => Number(a.keyIndex) - Number(b.keyIndex));
    if (list.length === 0) return false;

    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;

    // 合并连续 keyIndex 区间，提升整盘写入效率
    let runStart = Number(list[0].keyIndex);
    let runItems = [list[0]];
    const flushRun = async () => {
      const buf = new Uint8Array(runItems.length * 8);
      runItems.forEach((item, offset) => {
        const encoded = encodeGlwKeyTrigger(item.config || item);
        buf.set(encoded, offset * 8);
      });
      await this._transport.writeBlock(
        GLW_CMD.SET_KEY_TRIGGER,
        1024 * profile + runStart * 8,
        buf,
        { chunkSize: 8 }
      );
    };

    for (let i = 1; i < list.length; i += 1) {
      const idx = Number(list[i].keyIndex);
      if (idx === runStart + runItems.length) {
        runItems.push(list[i]);
      } else {
        await flushRun();
        runStart = idx;
        runItems = [list[i]];
      }
    }
    await flushRun();
    return true;
  }

  /**
   * 读取出厂默认键阵（0x07，每键 3B：[type, code1, code2]），用于 0xA0 实时行程与校准帧精确反查 keyIndex
   */
  async readDefaultKeyMatrix(layerIndex = 0, profileIndex = 0, keyCount = 128) {
    if (this.protocolFamily !== 'glw') return new Uint8Array(0);
    await this.open();
    const profile = Math.max(0, Math.min(3, Number(profileIndex) || 0));
    const layer = Math.max(0, Math.min(3, Number(layerIndex) || 0));
    const count = Math.max(1, Math.min(128, Number(keyCount) || 128));
    const offset = 512 * (4 * profile + layer);
    const raw = await this._transport.readBlock(GLW_CMD.GET_DEFAULT_KEY_MATRIX, offset, count * 3, {
      maxChunk: 54,
    });
    if (layer === 0 && profile === 0 && raw && raw.length >= 3) {
      this._defaultKeyMatrixRaw = raw;
    }
    return raw;
  }

  /**
   * 读取当前板载指定层的用户键阵（0x08，每键 3B：[type, code1, code2]）
   */
  async readUserKeyMatrix(layerIndex = 0, profileIndex = null, keyCount = 128) {
    if (this.protocolFamily !== 'glw') return new Uint8Array(0);
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const layer = Math.max(0, Math.min(3, Number(layerIndex) || 0));
    const count = Math.max(1, Math.min(128, Number(keyCount) || 128));
    const offset = 512 * (4 * profile + layer);
    return this._transport.readBlock(GLW_CMD.GET_USER_KEY_MATRIX, offset, count * 3, {
      maxChunk: 54,
    });
  }

  /**
   * 写入单键映射三元组（0x09，[type, code1, code2]）
   */
  async writeKeyMatrixEntry(keyIndex, triplet, layerIndex = 0, profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    const idx = Number(keyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) return false;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const layer = Math.max(0, Math.min(3, Number(layerIndex) || 0));
    const bytes = new Uint8Array([
      Number(triplet?.[0] ?? 0) & 0xff,
      Number(triplet?.[1] ?? 0) & 0xff,
      Number(triplet?.[2] ?? 0) & 0xff,
    ]);
    const offset = 512 * (4 * profile + layer) + idx * 3;
    await this._transport.writeBlock(GLW_CMD.SET_USER_KEY_MATRIX, offset, bytes, { chunkSize: 3 });
    return true;
  }

  /**
   * 恢复单键出厂默认映射（从 0x07 读出厂三元组后写回 0x09）
   */
  async resetKeyMatrixEntry(keyIndex, layerIndex = 0, profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    const idx = Number(keyIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) return false;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const layer = Math.max(0, Math.min(3, Number(layerIndex) || 0));
    const offset = 512 * (4 * profile + layer) + idx * 3;
    const defBytes = await this._transport.readBlock(GLW_CMD.GET_DEFAULT_KEY_MATRIX, offset, 3);
    if (defBytes && defBytes.length >= 3) {
      await this._transport.writeBlock(GLW_CMD.SET_USER_KEY_MATRIX, offset, defBytes.subarray(0, 3), {
        chunkSize: 3,
      });
    }
    return true;
  }

  _getGlwMacroAreaConfig() {
    const shared = this._base?.supportMultiProfile !== false;
    return { shared, size: shared ? 4096 : 2048 };
  }

  /**
   * 读取硬件板载 16 组宏槽位（0x0C GET_MACRO_BYTES，按 56B 分包读取）
   */
  async readHardwareMacros(profileIndex = null) {
    if (this.protocolFamily !== 'glw') return [];
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const { shared, size } = this._getGlwMacroAreaConfig();
    const baseOffset = shared ? 0 : Math.max(0, Math.min(3, Number(profile) || 0)) * size;
    const maxPackets = Math.ceil(size / 56);

    const readPacket = async (pktIdx) => {
      const relOff = pktIdx * 56;
      const readLen = Math.min(56, size - relOff);
      if (readLen <= 0) return new Uint8Array(0);
      return this._transport.readBlock(GLW_CMD.GET_MACRO_BYTES, baseOffset + relOff, readLen);
    };

    const pkt0 = await readPacket(0);
    if (!pkt0 || pkt0.length < 32) {
      return decodeGlwMacrosBuffer(new Uint8Array(GLW_MACRO_HEADER_SIZE));
    }

    const bytes = Array.from(pkt0);
    let maxOffset = GLW_MACRO_HEADER_SIZE;
    for (let i = 0; i < GLW_MACRO_MAX_SLOTS; i += 1) {
      const off = (pkt0[i * 2] & 0xff) | ((pkt0[i * 2 + 1] & 0xff) << 8);
      if (off > maxOffset && off < size) {
        maxOffset = off;
      }
    }

    let pktIdx = 1;
    let cursor = maxOffset;
    let hitEnd = false;
    while (!hitEnd && pktIdx < maxPackets) {
      const chunk = await readPacket(pktIdx);
      pktIdx += 1;
      if (!chunk || chunk.length === 0) break;
      for (let j = 0; j < chunk.length; j += 1) bytes.push(chunk[j]);
      if (bytes.length < cursor) continue;
      while (cursor + 4 <= bytes.length) {
        const recFlags = bytes[cursor + 2] & 0xff;
        cursor += 4;
        if (recFlags & 0x80) {
          hitEnd = true;
          break;
        }
      }
    }

    return decodeGlwMacrosBuffer(Uint8Array.from(bytes));
  }

  /**
   * 写入硬件板载 16 组宏槽位（0x0D SET_MACRO_BYTES）
   */
  async writeHardwareMacros(slots16 = [], profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const { shared, size } = this._getGlwMacroAreaConfig();
    const baseOffset = shared ? 0 : Math.max(0, Math.min(3, Number(profile) || 0)) * size;
    const buf = encodeGlwMacrosBuffer(slots16, size);
    await this._transport.writeBlock(GLW_CMD.SET_MACRO_BYTES, baseOffset, buf);
    return true;
  }

  /**
   * 写入自定义逐键 RGB 涂色（0x0B，offset = 512 * profile + 3 * ledIndex）
   */
  async setPerKeyColors(ledEntries = [], profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    const list = Array.isArray(ledEntries) ? ledEntries : [];
    if (list.length === 0) return false;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const baseOffset = 512 * profile;
    const sorted = list
      .map((item) => {
        const ledIdx = Number(item.ledIndex ?? item.keyIndex);
        // M HUB totalLightAreaSize = 512 bytes (max 170 RGB LEDs per profile, covering God 60 LEDs up to 142)
        if (!Number.isInteger(ledIdx) || ledIdx < 0 || ledIdx >= 170) return null;
        let r = 0;
        let g = 0;
        let b = 0;
        if (Array.isArray(item.rgb) && item.rgb.length >= 3) {
          [r, g, b] = item.rgb.map((v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0))));
        } else if (typeof item.hex === 'string') {
          const clean = item.hex.replace('#', '').trim();
          if (clean.length === 6) {
            r = parseInt(clean.slice(0, 2), 16) || 0;
            g = parseInt(clean.slice(2, 4), 16) || 0;
            b = parseInt(clean.slice(4, 6), 16) || 0;
          }
        }
        return { ledIdx, rgb: [r, g, b] };
      })
      .filter(Boolean)
      .sort((a, b) => a.ledIdx - b.ledIdx);

    if (sorted.length === 0) return false;

    let runStart = sorted[0].ledIdx;
    let runItems = [sorted[0]];
    const flushRun = async () => {
      const buf = new Uint8Array(runItems.length * 3);
      runItems.forEach((entry, i) => {
        buf[i * 3] = entry.rgb[0];
        buf[i * 3 + 1] = entry.rgb[1];
        buf[i * 3 + 2] = entry.rgb[2];
      });
      await this._transport.writeBlock(GLW_CMD.SET_CUSTOM_LIGHT, baseOffset + runStart * 3, buf, {
        chunkSize: 3,
        maxPayload: 54,
      });
    };

    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].ledIdx === runStart + runItems.length) {
        runItems.push(sorted[i]);
      } else {
        await flushRun();
        runStart = sorted[i].ledIdx;
        runItems = [sorted[i]];
      }
    }
    await flushRun();
    return true;
  }

  /**
   * 清除自定义逐键 RGB 涂色（0x0B 写零）
   */
  async clearPerKeyColors(scope = 'main', profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    const profile = profileIndex ?? this._base?.activeProfile ?? 0;
    const baseOffset = 512 * profile;
    const count = scope === 'all' ? 170 : 88;
    const zeroBuf = new Uint8Array(count * 3);
    await this._transport.writeBlock(GLW_CMD.SET_CUSTOM_LIGHT, baseOffset, zeroBuf, {
      chunkSize: 3,
      maxPayload: 54,
    });
    return true;
  }

  /**
   * 霍尔磁轴全键消磁校准控制（严格对齐实测固件：先置 debugMode=1，再发 [0x00] 校准指令）
   */
  async startCalibration() {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    await this.patchFuncConfig({ debugMode: true });
    await this._transport.sendPacket(GLW_CMD.CALIBRATION_START, 0, [0x00]);
    return true;
  }

  async restartCalibration() {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    if (!this._funcConfig?.debugMode) {
      await this.patchFuncConfig({ debugMode: true });
    }
    await this._transport.sendPacket(GLW_CMD.CALIBRATION_END, 0, [0x00]);
    await this._transport.sendPacket(GLW_CMD.CALIBRATION_RESTART, 0, [0x00]);
    await this._transport.sendPacket(GLW_CMD.CALIBRATION_START, 0, [0x00]);
    return true;
  }

  async finishCalibration() {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    await this._transport.sendPacket(GLW_CMD.CALIBRATION_END, 0, [0x00]);
    await this.patchFuncConfig({ debugMode: false });
    return true;
  }

  async emergencyExitCalibration() {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    try {
      await this._transport.sendPacket(GLW_CMD.CALIBRATION_END, 0, [0x00]);
    } finally {
      try {
        await this.patchFuncConfig({ debugMode: false });
      } catch {
        // 尽力恢复按键输入状态
      }
    }
    return true;
  }

  /**
   * 恢复出厂配置（0xEE，严禁固件刷写）
   * 兼容 'Current' / 'current' / 'profile'（仅重置当前槽 0x01）与 'All' / 'all'（全部 4 槽 0x00）
   */
  async restoreFactory(scope = 'all') {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    const norm = String(scope || '').trim().toLowerCase();
    const isCurrentOnly = norm === 'current' || norm === 'profile';
    const scopeCode = isCurrentOnly ? 0x01 : 0x00;
    await this._transport.writeBlock(GLW_CMD.RESTORE_FACTORY, 0, new Uint8Array([scopeCode]));
    this._funcConfigRaw = null;
    this._baseRaw = null;
    return true;
  }

  /**
   * 读取指定板载槽位的高级键共享槽位表（0xA2 DKS / 0xA4 MT / 0xA6 TGL）
   */
  async readAdvancedKeyTables(profileIndex = null) {
    if (this.protocolFamily !== 'glw') {
      return { dksRaw: new Uint8Array(768), mtRaw: new Uint8Array(192), tglRaw: new Uint8Array(96) };
    }
    await this.open();
    const profile = Math.max(0, Math.min(3, Number(profileIndex ?? this._base?.activeProfile ?? 0) || 0));
    const dksRaw = await this._transport.readBlock(GLW_CMD.GET_DKS, 768 * profile, 768, { maxChunk: 48 });
    const mtRaw = await this._transport.readBlock(GLW_CMD.GET_MT, 256 * profile, 192, { maxChunk: 48 });
    const tglRaw = await this._transport.readBlock(GLW_CMD.GET_TGL, 128 * profile, 96, { maxChunk: 48 });
    return { dksRaw, mtRaw, tglRaw };
  }

  /**
   * 写入指定板载槽位的高级键共享槽位表（0xA3 DKS / 0xA5 MT / 0xA7 TGL）
   */
  async writeAdvancedKeyTables({ dksRaw, mtRaw, tglRaw } = {}, profileIndex = null) {
    if (this.protocolFamily !== 'glw') return false;
    await this.open();
    const profile = Math.max(0, Math.min(3, Number(profileIndex ?? this._base?.activeProfile ?? 0) || 0));
    if (dksRaw instanceof Uint8Array && dksRaw.length > 0) {
      await this._transport.writeBlock(GLW_CMD.SET_DKS, 768 * profile, dksRaw, { chunkSize: 24, maxPayload: 48 });
    }
    if (mtRaw instanceof Uint8Array && mtRaw.length > 0) {
      await this._transport.writeBlock(GLW_CMD.SET_MT, 256 * profile, mtRaw, { chunkSize: 6, maxPayload: 48 });
    }
    if (tglRaw instanceof Uint8Array && tglRaw.length > 0) {
      await this._transport.writeBlock(GLW_CMD.SET_TGL, 128 * profile, tglRaw, { chunkSize: 3, maxPayload: 48 });
    }
    return true;
  }

  /**
   * 从硬件回读当前板载槽位全部 4 层的高级键绑定（兼容原厂 M HUB 数据格式）
   */
  async readAdvancedBindings({
    profileIndex = null,
    keyMetaByIndex = {},
    keyTriggers = null,
    userMatricesByLayer = null,
  } = {}) {
    if (this.protocolFamily !== 'glw') return [];
    await this.open();
    const profile = Math.max(0, Math.min(3, Number(profileIndex ?? this._base?.activeProfile ?? 0) || 0));
    const { dksRaw, mtRaw, tglRaw } = await this.readAdvancedKeyTables(profile);
    const seen = new Set();
    const results = [];
    const socdModeLabels = {
      last: '后按优先',
      key1: '按键1优先',
      key2: '按键2优先',
      neutral: '中立抵消',
    };

    const getKeyLabel = (idx) => keyMetaByIndex?.[idx]?.label || `K${idx}`;

    for (let layer = 0; layer < 4; layer += 1) {
      let mat = userMatricesByLayer?.[layer];
      if (!mat || mat.length < 3) {
        mat = await this.readUserKeyMatrix(layer, profile, 128);
      }
      const keyCount = Math.min(128, Math.floor(mat.length / 3));
      for (let idx = 0; idx < keyCount; idx += 1) {
        const t = mat[idx * 3] & 0xff;
        const advType = GLW_CODE_TO_ADV_TYPE[t];
        if (!advType) continue;
        const slot = mat[idx * 3 + 1] & 0xff;
        const extra = mat[idx * 3 + 2] & 0xff;

        if (GLW_PAIRED_ADV_TYPES.has(advType)) {
          const lo = Math.min(idx, extra);
          const hi = Math.max(idx, extra);
          const canon = `${advType}@${layer}@${lo}-${hi}`;
          if (seen.has(canon)) continue;
          seen.add(canon);

          let socdMode = 'last';
          if (advType === 'SOCD') {
            let trig = keyTriggers?.[idx];
            if (!trig) {
              try {
                const raw8 = await this._transport.readBlock(
                  GLW_CMD.GET_KEY_TRIGGER,
                  1024 * profile + idx * 8,
                  8
                );
                trig = decodeGlwKeyTrigger(raw8);
              } catch {
                trig = { priority: 0 };
              }
            }
            socdMode = GLW_PRIORITY_TO_SOCD_MODE[Number(trig?.priority) & 0x03] || 'last';
          }

          results.push({
            type: advType,
            layer,
            keyIndex: idx,
            keyLabel: getKeyLabel(idx),
            pairKeyIndex: extra,
            pairKeyLabel: getKeyLabel(extra),
            ...(advType === 'SOCD' ? { socdMode } : {}),
            summary:
              advType === 'SOCD'
                ? socdModeLabels[socdMode] || socdMode
                : advType === 'RS'
                  ? '深度优先急停'
                  : '单键反向急停',
          });
          continue;
        }

        const canon = `${advType}@${layer}@${idx}`;
        if (seen.has(canon)) continue;
        seen.add(canon);

        if (advType === 'DKS') {
          const decoded = decodeGlwDksSlot(dksRaw.subarray(slot * 24, slot * 24 + 24));
          const activeLabels = decoded.actions
            .filter((a) => a.keyId)
            .map((a) => a.keyId.replace(/^Key/, '').replace(/^Digit/, ''))
            .join('/');
          results.push({
            type: 'DKS',
            layer,
            keyIndex: idx,
            keyLabel: getKeyLabel(idx),
            dksPoints: decoded.dksPoints,
            points: decoded.points,
            actions: decoded.actions,
            summary: activeLabels || 'DKS',
          });
        } else if (advType === 'MT') {
          const decoded = decodeGlwMtSlot(mtRaw.subarray(slot * 6, slot * 6 + 6));
          const holdTimeMs = (extra || 20) * 10;
          const clickLbl = formatGlwKeybindLabel(decoded.clickDecoded, '');
          const holdLbl = formatGlwKeybindLabel(decoded.downDecoded, '');
          results.push({
            type: 'MT',
            layer,
            keyIndex: idx,
            keyLabel: getKeyLabel(idx),
            holdTimeMs,
            clickKeyId: decoded.clickDecoded.webCode || decoded.clickDecoded.extendedId || '',
            holdKeyId: decoded.downDecoded.webCode || decoded.downDecoded.extendedId || '',
            clickKey: decoded.clickDecoded.hidCode || 0,
            holdKey: decoded.downDecoded.hidCode || 0,
            summary: `${clickLbl || '?'} / ${holdLbl || '?'} (${holdTimeMs}ms)`,
          });
        } else if (advType === 'TGL') {
          const decoded = decodeGlwTglSlot(tglRaw.subarray(slot * 3, slot * 3 + 3));
          const lbl = formatGlwKeybindLabel(decoded.decoded, '');
          results.push({
            type: 'TGL',
            layer,
            keyIndex: idx,
            keyLabel: getKeyLabel(idx),
            targetKeyId: decoded.decoded.webCode || decoded.decoded.extendedId || '',
            targetKey: decoded.decoded.hidCode || 0,
            summary: lbl || 'TGL',
          });
        }
      }
    }

    return results;
  }

  /**
   * 将高级键列表完整同步写入 GLW 固件（0xA3 DKS / 0xA5 MT / 0xA7 TGL + 0x09 键阵 + 0xA1 SOCD 优先级）
   */
  async syncAdvancedBindingsToHardware({
    nextBindings = [],
    previousBindings = [],
    profileIndex = null,
    defaultMatricesByLayer = {},
    keyMetaByIndex = {},
    keyPerfMap = {},
  } = {}) {
    if (this.protocolFamily !== 'glw') return nextBindings;
    if (nextBindings.length > 40) {
      throw new Error('高级按键数量超出硬件上限（40 组）');
    }
    await this.open();
    const profile = Math.max(0, Math.min(3, Number(profileIndex ?? this._base?.activeProfile ?? 0) || 0));

    const dksRaw = new Uint8Array(768);
    const mtRaw = new Uint8Array(192);
    const tglRaw = new Uint8Array(96);
    let dksSlot = 0;
    let mtSlot = 0;
    let tglSlot = 0;

    const matrixWrites = [];
    const activeKeySet = new Set();
    const socdTriggerEntries = [];

    for (const b of nextBindings) {
      if (!b || !GLW_ADV_TYPE_TO_CODE[b.type]) continue;
      const layer = Math.max(0, Math.min(3, Number(b.layer ?? 0) || 0));
      const idx1 = Number(b.keyIndex);
      if (!Number.isInteger(idx1) || idx1 < 0 || idx1 >= 128) continue;

      if (b.type === 'DKS') {
        if (dksSlot >= 32) throw new Error('DKS 硬件槽位已满（最多 32 组）');
        dksRaw.set(encodeGlwDksSlot(b), dksSlot * 24);
        matrixWrites.push({ layer, keyIndex: idx1, triplet: [GLW_KEY_TYPE.DKS, dksSlot, 0] });
        activeKeySet.add(`${layer}:${idx1}`);
        dksSlot += 1;
      } else if (b.type === 'TGL') {
        if (tglSlot >= 32) throw new Error('TGL 硬件槽位已满（最多 32 组）');
        const targetSpec =
          b.targetKeyId ||
          b.targetKey ||
          resolveKeyDefaultTriplet(idx1, layer, defaultMatricesByLayer, keyMetaByIndex);
        tglRaw.set(encodeGlwTglSlot(targetSpec), tglSlot * 3);
        matrixWrites.push({ layer, keyIndex: idx1, triplet: [GLW_KEY_TYPE.TGL, tglSlot, 0] });
        activeKeySet.add(`${layer}:${idx1}`);
        tglSlot += 1;
      } else if (b.type === 'MT') {
        if (mtSlot >= 32) throw new Error('MT/SOCD/RS/LT 共享硬件槽位已满（最多 32 项）');
        const clickSpec = b.clickKeyId || b.clickKey || 0;
        const holdSpec = b.holdKeyId || b.holdKey || clickSpec;
        mtRaw.set(encodeGlwMtSlot(clickSpec, holdSpec), mtSlot * 6);
        const delayUnits = Math.max(1, Math.min(255, Math.round((Number(b.holdTimeMs) || 200) / 10)));
        matrixWrites.push({ layer, keyIndex: idx1, triplet: [GLW_KEY_TYPE.MT, mtSlot, delayUnits] });
        activeKeySet.add(`${layer}:${idx1}`);
        mtSlot += 1;
      } else if (GLW_PAIRED_ADV_TYPES.has(b.type)) {
        const idx2 = Number(b.pairKeyIndex);
        if (!Number.isInteger(idx2) || idx2 < 0 || idx2 >= 128 || idx2 === idx1) continue;
        if (mtSlot + 1 >= 32) throw new Error('MT/SOCD/RS/LT 共享硬件槽位已满（最多 32 项）');
        const trip1 = resolveKeyDefaultTriplet(idx1, layer, defaultMatricesByLayer, keyMetaByIndex);
        const trip2 = resolveKeyDefaultTriplet(idx2, layer, defaultMatricesByLayer, keyMetaByIndex);
        const s0 = mtSlot;
        const s1 = mtSlot + 1;
        mtRaw.set(encodeGlwMtSlot(trip1, trip2), s0 * 6);
        mtRaw.set(encodeGlwMtSlot(trip2, trip1), s1 * 6);
        const advCode = GLW_ADV_TYPE_TO_CODE[b.type];
        matrixWrites.push({ layer, keyIndex: idx1, triplet: [advCode, s0, idx2] });
        matrixWrites.push({ layer, keyIndex: idx2, triplet: [advCode, s1, idx1] });
        activeKeySet.add(`${layer}:${idx1}`);
        activeKeySet.add(`${layer}:${idx2}`);
        mtSlot += 2;

        if (b.type === 'SOCD') {
          const p1 = GLW_SOCD_MODE_TO_PRIORITY[b.socdMode] ?? 0;
          const p2 = getGlwPartnerSocdPriority(p1);
          socdTriggerEntries.push({
            keyIndex: idx1,
            config: { ...(keyPerfMap?.[idx1] || {}), priority: p1 },
          });
          socdTriggerEntries.push({
            keyIndex: idx2,
            config: { ...(keyPerfMap?.[idx2] || {}), priority: p2 },
          });
        }
      }
    }

    await this.writeAdvancedKeyTables({ dksRaw, mtRaw, tglRaw }, profile);

    const resetPriorityEntries = [];
    for (const prev of previousBindings) {
      if (!prev) continue;
      const layer = Math.max(0, Math.min(3, Number(prev.layer ?? 0) || 0));
      const candidates = [Number(prev.keyIndex)];
      if (GLW_PAIRED_ADV_TYPES.has(prev.type) && prev.pairKeyIndex !== undefined) {
        candidates.push(Number(prev.pairKeyIndex));
      }
      for (const idx of candidates) {
        if (!Number.isInteger(idx) || idx < 0 || idx >= 128) continue;
        const keyToken = `${layer}:${idx}`;
        if (!activeKeySet.has(keyToken)) {
          await this.resetKeyMatrixEntry(idx, layer, profile);
          if (prev.type === 'SOCD') {
            resetPriorityEntries.push({
              keyIndex: idx,
              config: { ...(keyPerfMap?.[idx] || {}), priority: 0 },
            });
          }
        }
      }
    }

    for (const mw of matrixWrites) {
      await this.writeKeyMatrixEntry(mw.keyIndex, mw.triplet, mw.layer, profile);
    }

    const triggerUpdates = [...resetPriorityEntries, ...socdTriggerEntries];
    if (triggerUpdates.length > 0) {
      await this.writeKeyTriggersBatch(triggerUpdates, profile);
    }

    return nextBindings;
  }

  /**
   * 退出实时 RGB 推色，通过重写当前 FuncConfig 恢复硬件原生灯效
   */
  async restoreHardwareLighting() {
    if (this.protocolFamily !== 'glw') return { restored: true };
    await this.open();
    const profile = this._base?.activeProfile ?? 0;
    if (!this._funcConfigRaw) {
      await this.getFuncConfig(profile);
    }
    if (this._funcConfigRaw) {
      await this._transport.writeBlock(GLW_CMD.SET_FUNC_CONFIG, 64 * profile, this._funcConfigRaw);
    }
    return { restored: true };
  }
}

export const GLW_SOCD_MODE_TO_PRIORITY = Object.freeze({
  last: 0,
  key1: 1,
  key2: 2,
  neutral: 3,
});

export const GLW_PRIORITY_TO_SOCD_MODE = Object.freeze({
  0: 'last',
  1: 'key1',
  2: 'key2',
  3: 'neutral',
});

const GLW_ADV_TYPE_TO_CODE = Object.freeze({
  DKS: GLW_KEY_TYPE.DKS,
  TGL: GLW_KEY_TYPE.TGL,
  MT: GLW_KEY_TYPE.MT,
  RS: GLW_KEY_TYPE.RS,
  SOCD: GLW_KEY_TYPE.SOCD,
  LT: GLW_KEY_TYPE.LT,
});

const GLW_CODE_TO_ADV_TYPE = Object.freeze({
  [GLW_KEY_TYPE.DKS]: 'DKS',
  [GLW_KEY_TYPE.TGL]: 'TGL',
  [GLW_KEY_TYPE.MT]: 'MT',
  [GLW_KEY_TYPE.RS]: 'RS',
  [GLW_KEY_TYPE.SOCD]: 'SOCD',
  [GLW_KEY_TYPE.LT]: 'LT',
});

const GLW_PAIRED_ADV_TYPES = new Set(['RS', 'SOCD', 'LT']);

export function getGlwPartnerSocdPriority(priority) {
  const p = Number(priority) & 0x03;
  if (p === 1) return 2;
  if (p === 2) return 1;
  return p;
}

function normalizeTriplet(spec) {
  if (Array.isArray(spec) && spec.length >= 3) {
    return [spec[0] & 0xff, spec[1] & 0xff, spec[2] & 0xff];
  }
  return encodeGlwKey(spec);
}

function resolveKeyDefaultTriplet(keyIndex, layerIndex, defaultMatricesByLayer, keyMetaByIndex) {
  const mat = defaultMatricesByLayer?.[layerIndex];
  const off = keyIndex * 3;
  if (mat && mat.length > off + 2) {
    const t = mat[off] & 0xff;
    const c1 = mat[off + 1] & 0xff;
    const c2 = mat[off + 2] & 0xff;
    if (t !== 0 || c1 !== 0 || c2 !== 0) {
      return [t, c1, c2];
    }
  }
  const meta = keyMetaByIndex?.[keyIndex];
  if (meta?.hidCode) {
    return encodeGlwKey(meta.hidCode);
  }
  if (meta?.id) {
    return encodeGlwKey(meta.id);
  }
  return [0x00, 0x00, 0x00];
}

function nodesFromActionMask(mask) {
  const m = Number(mask) || 0;
  return [
    Boolean(m & 0x03),
    Boolean(m & 0x0c),
    Boolean(m & 0x30),
    Boolean(m & 0xc0),
  ];
}

export function encodeGlwDksSlot(binding = {}) {
  const out = new Uint8Array(24);
  const rawPts = Array.isArray(binding.dksPoints)
    ? binding.dksPoints
    : Array.isArray(binding.points)
      ? binding.points
      : [1.0, 3.0, 3.0, 1.0];
  const defaults = [10, 30, 30, 10];
  for (let i = 0; i < 4; i += 1) {
    const v = Number(rawPts[i]);
    out[i] = Number.isFinite(v)
      ? Math.max(1, Math.min(40, Math.round(v * 10)))
      : defaults[i];
  }
  const actions = Array.isArray(binding.actions) ? binding.actions : [];
  for (let r = 0; r < 4; r += 1) {
    const row = actions[r];
    if (!row) continue;
    const keySpec = row.keyId || row.key || 0;
    const triplet = normalizeTriplet(keySpec);
    const nodes = Array.isArray(row.nodes)
      ? row.nodes.slice(0, 4).map(Boolean)
      : nodesFromActionMask(row.actionMask);
    const [n0, n1, n2, n3] = nodes;
    let a0 = 0;
    let a1 = 0;
    let a2 = 0;
    const a3 = n3 ? 1 : 0;
    if (n0 && n1 && n2) {
      a0 = 7;
      a1 = 7;
      a2 = 3;
    } else if (n0 && n1 && !n2) {
      a0 = 7;
      a1 = 3;
      a2 = 0;
    } else if (n0 && !n1) {
      a0 = 1;
      a1 = 0;
      a2 = n2 ? 1 : 0;
    } else if (!n0 && n1 && n2) {
      a0 = 0;
      a1 = 7;
      a2 = 3;
    } else if (!n0 && n1 && !n2) {
      a0 = 0;
      a1 = 1;
      a2 = 0;
    } else {
      a0 = 0;
      a1 = 0;
      a2 = n2 ? 1 : 0;
    }
    const mask16 = (a0 & 0x07) | ((a1 & 0x07) << 3) | ((a2 & 0x07) << 6) | ((a3 & 0x01) << 9);
    const base = 4 + r * 5;
    out[base] = triplet[0];
    out[base + 1] = triplet[1];
    out[base + 2] = triplet[2];
    out[base + 3] = mask16 & 0xff;
    out[base + 4] = (mask16 >> 8) & 0xff;
  }
  return out;
}

export function decodeGlwDksSlot(bytes24) {
  const b = bytes24 instanceof Uint8Array ? bytes24 : Uint8Array.from(bytes24 || []);
  const dksPoints = [0, 1, 2, 3].map((i) => Number(((b[i] || (i === 1 || i === 2 ? 30 : 10)) / 10).toFixed(1)));
  const actions = [];
  for (let r = 0; r < 4; r += 1) {
    const base = 4 + r * 5;
    const triplet = [b[base] || 0, b[base + 1] || 0, b[base + 2] || 0];
    const mask16 = (b[base + 3] || 0) | ((b[base + 4] || 0) << 8);
    const a0 = mask16 & 0x07;
    const a1 = (mask16 >> 3) & 0x07;
    const a2 = (mask16 >> 6) & 0x07;
    const a3 = (mask16 >> 9) & 0x01;
    const n0 = a0 !== 0;
    const n1 = a1 !== 0 || Boolean(a0 & 0x04);
    const n2 = a2 !== 0 || Boolean(a1 & 0x04);
    const n3 = a3 !== 0;
    const actionMask = (n0 ? 1 : 0) | (n1 ? 4 : 0) | (n2 ? 16 : 0) | (n3 ? 64 : 0);
    const decoded = decodeGlwKey(triplet[0], triplet[1], triplet[2]);
    actions.push({
      keyId: decoded.webCode || decoded.extendedId || '',
      key: decoded.hidCode || 0,
      triplet,
      nodes: [n0, n1, n2, n3],
      actionMask,
    });
  }
  return { dksPoints, points: [...dksPoints], actions };
}

export function encodeGlwMtSlot(clickTriplet, downTriplet) {
  const c = normalizeTriplet(clickTriplet);
  const d = normalizeTriplet(downTriplet);
  return new Uint8Array([c[0], c[1], c[2], d[0], d[1], d[2]]);
}

export function decodeGlwMtSlot(bytes6) {
  const b = bytes6 instanceof Uint8Array ? bytes6 : Uint8Array.from(bytes6 || []);
  const clickTriplet = [b[0] || 0, b[1] || 0, b[2] || 0];
  const downTriplet = [b[3] || 0, b[4] || 0, b[5] || 0];
  return {
    clickTriplet,
    downTriplet,
    clickDecoded: decodeGlwKey(clickTriplet[0], clickTriplet[1], clickTriplet[2]),
    downDecoded: decodeGlwKey(downTriplet[0], downTriplet[1], downTriplet[2]),
  };
}

export function encodeGlwTglSlot(triplet) {
  const t = normalizeTriplet(triplet);
  return new Uint8Array([t[0], t[1], t[2]]);
}

export function decodeGlwTglSlot(bytes3) {
  const b = bytes3 instanceof Uint8Array ? bytes3 : Uint8Array.from(bytes3 || []);
  const triplet = [b[0] || 0, b[1] || 0, b[2] || 0];
  return {
    triplet,
    decoded: decodeGlwKey(triplet[0], triplet[1], triplet[2]),
  };
}

// ==================== GLW 宏二进制编解码（0x0C / 0x0D） ====================

export const GLW_MACRO_MAX_SLOTS = 16;
export const GLW_MACRO_MIN_DELAY_MS = 5;
export const GLW_MACRO_HEADER_SIZE = 64;
export const GLW_MACRO_CLOUD_INFO_SIZE = 6;
export const GLW_MACRO_MAGIC_HEADER = Object.freeze([0x81, 0x7e]);
export const GLW_MACRO_MAGIC_CLOUD = Object.freeze([0x4d, 0x43]); // 'M', 'C'
export const GLW_MACRO_MODE = Object.freeze({
  ONCE: 1,
  HOLD_LOOP: 0,
  TOGGLE_LOOP: 255,
});

const GLW_MOD_BIT_TO_HID = Object.freeze({
  1: 224,
  2: 225,
  4: 226,
  8: 227,
  16: 228,
  32: 229,
  64: 230,
  128: 231,
});

const GLW_MOD_HID_TO_LABEL = Object.freeze({
  224: 'LCtrl',
  225: 'LShift',
  226: 'LAlt',
  227: 'LWin',
  228: 'RCtrl',
  229: 'RShift',
  230: 'RAlt',
  231: 'RWin',
});

export const GLW_MACRO_MOUSE_LABELS = Object.freeze({
  1: '左键',
  2: '右键',
  4: '中键',
  8: '后退',
  16: '前进',
});

function isMouseMacroStep(step) {
  if (!step || typeof step !== 'object') return false;
  return (
    step.inputType === 'mouse' ||
    step.type === 'mousedown' ||
    step.type === 'mouseup' ||
    step.action === 'mousedown' ||
    step.action === 'mouseup'
  );
}

function isDownMacroStep(step) {
  if (!step || typeof step !== 'object') return false;
  return (
    step.type === 'down' ||
    step.type === 'mousedown' ||
    step.action === 'keydown' ||
    step.action === 'mousedown'
  );
}

function normalizeMacroStep(step) {
  if (!step || typeof step !== 'object') return null;
  if (step.type === 'delay' || step.type === 'time') {
    const ms = Math.round(Number(step.ms ?? step.delay ?? 0));
    if (!Number.isFinite(ms) || ms < GLW_MACRO_MIN_DELAY_MS) return null;
    return { kind: 'delay', ms: Math.min(65535, ms) };
  }
  if (isMouseMacroStep(step)) {
    const btn = Math.round(Number(step.mouseButton ?? step.code ?? step.keyCode ?? 0));
    if (!Number.isFinite(btn) || btn <= 0) return null;
    return {
      kind: 'mouse',
      isDown: isDownMacroStep(step),
      mouseButton: btn & 0xff,
      key: step.key || GLW_MACRO_MOUSE_LABELS[btn & 0xff] || `鼠标 ${btn}`,
    };
  }
  const hid = Math.round(Number(step.keyCode ?? step.code ?? 0));
  if (!Number.isFinite(hid) || hid <= 0 || hid > 255) return null;
  return {
    kind: 'keyboard',
    isDown: isDownMacroStep(step),
    keyCode: hid & 0xff,
    code: step.code || '',
    key: step.key || GLW_MOD_HID_TO_LABEL[hid & 0xff] || '',
  };
}

export function encodeGlwMacroAction4B(step, delayMs = 0, isEnd = false) {
  const numericDelay = Math.round(Number(delayMs) || 0);
  const clampedDelay =
    !numericDelay || numericDelay < GLW_MACRO_MIN_DELAY_MS
      ? GLW_MACRO_MIN_DELAY_MS - 1
      : Math.min(65535, numericDelay);
  const out = new Uint8Array(4);
  out[0] = clampedDelay & 0xff;
  out[1] = (clampedDelay >> 8) & 0xff;

  if (!step || step.kind === 'delay' || step.type === 'delay' || step.type === 'time') {
    out[2] = 0x02 | (isEnd ? 0x80 : 0);
    out[3] = 0x00;
    return out;
  }

  const normalized = step.kind ? step : normalizeMacroStep(step);
  if (!normalized || normalized.kind === 'delay') {
    out[2] = 0x02 | (isEnd ? 0x80 : 0);
    out[3] = 0x00;
    return out;
  }

  const endBit = isEnd ? 0x80 : 0;
  const downBit = normalized.isDown ? 0x40 : 0;

  if (normalized.kind === 'mouse') {
    out[2] = 3 | downBit | endBit;
    out[3] = normalized.mouseButton & 0xff;
    return out;
  }

  const hid = normalized.keyCode & 0xff;
  if (hid >= 224 && hid <= 231) {
    out[2] = 1 | downBit | endBit;
    out[3] = (1 << (hid & 0x0f)) & 0xff;
    return out;
  }
  out[2] = 2 | downBit | endBit;
  out[3] = hid;
  return out;
}

export function decodeGlwMacroAction4B(bytes4) {
  const b = bytes4 instanceof Uint8Array ? bytes4 : Uint8Array.from(bytes4 || []);
  const delay = ((b[0] ?? 0) & 0xff) | (((b[1] ?? 0) & 0xff) << 8);
  const flags = (b[2] ?? 0) & 0xff;
  const isEnd = Boolean(flags & 0x80);
  const isDown = Boolean(flags & 0x40);
  const actionType = flags & 0x3f;
  const codeByte = (b[3] ?? 0) & 0xff;
  const steps = [];

  if (actionType === 3 && codeByte > 0) {
    steps.push({
      type: isDown ? 'down' : 'up',
      inputType: 'mouse',
      mouseButton: codeByte,
      keyCode: codeByte,
      key: GLW_MACRO_MOUSE_LABELS[codeByte] || `鼠标 ${codeByte}`,
    });
  } else if (actionType === 2 && codeByte > 0) {
    const decoded = decodeGlwKey(GLW_KEY_TYPE.HID, 0, codeByte);
    steps.push({
      type: isDown ? 'down' : 'up',
      inputType: 'keyboard',
      keyCode: codeByte,
      code: decoded?.webCode || '',
      key: decoded?.shortLabel || decoded?.label || `HID ${codeByte}`,
    });
  } else if (actionType === 1 && codeByte > 0) {
    const hid = GLW_MOD_BIT_TO_HID[codeByte] ?? 0;
    if (hid > 0) {
      const decoded = decodeGlwKey(GLW_KEY_TYPE.HID, 0, hid);
      steps.push({
        type: isDown ? 'down' : 'up',
        inputType: 'keyboard',
        keyCode: hid,
        code: decoded?.webCode || '',
        key: GLW_MOD_HID_TO_LABEL[hid] || decoded?.shortLabel || `HID ${hid}`,
      });
    }
  }

  if (delay >= GLW_MACRO_MIN_DELAY_MS && actionType !== 0) {
    steps.push({
      type: 'delay',
      ms: delay,
    });
  }

  return { isEnd, steps };
}

export function encodeGlwMacroActionStream(actions = []) {
  const valid = [];
  for (const raw of Array.isArray(actions) ? actions : []) {
    const norm = normalizeMacroStep(raw);
    if (norm) valid.push(norm);
  }
  if (valid.length === 0) {
    return [0, 0, 0x80, 0];
  }

  const out = [];
  for (let i = 0; i < valid.length; i += 1) {
    const cur = valid[i];
    if (cur.kind === 'delay') {
      const isEnd = i === valid.length - 1;
      const rec = encodeGlwMacroAction4B(cur, cur.ms, isEnd);
      out.push(rec[0], rec[1], rec[2], rec[3]);
    } else {
      const next = valid[i + 1]?.kind === 'delay' ? valid[i + 1] : null;
      const isEnd = i === valid.length - 1 || (i === valid.length - 2 && next !== null);
      const rec = encodeGlwMacroAction4B(cur, next ? next.ms : 0, isEnd);
      out.push(rec[0], rec[1], rec[2], rec[3]);
      if (next) i += 1;
    }
  }
  return out;
}

export function encodeGlwMacrosBuffer(slots16 = [], maxBytes = 4096) {
  const offsetTable = new Array(GLW_MACRO_MAX_SLOTS * 2).fill(0);
  const metaHeader = new Array(GLW_MACRO_MAX_SLOTS * 2).fill(0);
  const body = [0, 0, 0x80, 0];
  const dedupeMap = new Map();
  dedupeMap.set('EMPTY', GLW_MACRO_HEADER_SIZE);

  metaHeader[0] = GLW_MACRO_MAGIC_HEADER[0];
  metaHeader[1] = GLW_MACRO_MAGIC_HEADER[1];

  for (let idx = 0; idx < GLW_MACRO_MAX_SLOTS; idx += 1) {
    const slot = Array.isArray(slots16) ? slots16[idx] : null;
    const rawActions = Array.isArray(slot?.actions) ? slot.actions : [];
    const encoded = encodeGlwMacroActionStream(rawActions);
    const isEmpty =
      encoded.length === 4 &&
      encoded[0] === 0 &&
      encoded[1] === 0 &&
      encoded[2] === 0x80 &&
      encoded[3] === 0;
    const key = isEmpty ? 'EMPTY' : encoded.join(',');
    let targetOffset = dedupeMap.get(key);
    if (targetOffset === undefined) {
      targetOffset = GLW_MACRO_HEADER_SIZE + body.length;
      body.push(...encoded);
      dedupeMap.set(key, targetOffset);
    }
    offsetTable[idx * 2] = targetOffset & 0xff;
    offsetTable[idx * 2 + 1] = (targetOffset >> 8) & 0xff;

    const modeVal =
      slot?.mode === 0 || slot?.mode === 1 || slot?.mode === 255
        ? slot.mode
        : GLW_MACRO_MODE.ONCE;
    metaHeader[2 + idx] = modeVal & 0xff;
  }

  metaHeader[GLW_MACRO_MAX_SLOTS + 2] = GLW_MACRO_MAGIC_CLOUD[0];
  metaHeader[GLW_MACRO_MAX_SLOTS + 3] = GLW_MACRO_MAGIC_CLOUD[1];
  const cloudOffset = GLW_MACRO_HEADER_SIZE + body.length;
  metaHeader[GLW_MACRO_MAX_SLOTS + 4] = cloudOffset & 0xff;
  metaHeader[GLW_MACRO_MAX_SLOTS + 5] = (cloudOffset >> 8) & 0xff;

  const trailer = new Array(GLW_MACRO_MAX_SLOTS * GLW_MACRO_CLOUD_INFO_SIZE).fill(0);
  const totalLen = offsetTable.length + metaHeader.length + body.length + trailer.length;
  if (totalLen > maxBytes) {
    throw new Error(`宏数据超出板载容量上限 (${totalLen} / ${maxBytes} 字节)，请精简步骤`);
  }
  const out = new Uint8Array(totalLen);
  out.set(offsetTable, 0);
  out.set(metaHeader, offsetTable.length);
  out.set(body, GLW_MACRO_HEADER_SIZE);
  out.set(trailer, cloudOffset);
  return out;
}

export function decodeGlwMacrosBuffer(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || []);
  const hasHeaderMeta =
    b.length >= GLW_MACRO_HEADER_SIZE &&
    b[GLW_MACRO_MAX_SLOTS * 2] === GLW_MACRO_MAGIC_HEADER[0] &&
    b[GLW_MACRO_MAX_SLOTS * 2 + 1] === GLW_MACRO_MAGIC_HEADER[1];

  const slots = [];
  for (let idx = 0; idx < GLW_MACRO_MAX_SLOTS; idx += 1) {
    const modeByte = hasHeaderMeta ? b[GLW_MACRO_MAX_SLOTS * 2 + 2 + idx] & 0xff : GLW_MACRO_MODE.ONCE;
    const mode =
      modeByte === 0 || modeByte === 1 || modeByte === 255 ? modeByte : GLW_MACRO_MODE.ONCE;
    const actions = [];
    if (b.length >= GLW_MACRO_HEADER_SIZE) {
      const startOff = (b[idx * 2] & 0xff) | ((b[idx * 2 + 1] & 0xff) << 8);
      if (startOff >= GLW_MACRO_HEADER_SIZE && startOff + 4 <= b.length) {
        let cursor = startOff;
        let count = 0;
        while (cursor + 4 <= b.length && count < 512) {
          const { isEnd, steps } = decodeGlwMacroAction4B(b.subarray(cursor, cursor + 4));
          if (steps.length > 0) actions.push(...steps);
          cursor += 4;
          count += 1;
          if (isEnd) break;
        }
      }
    }
    slots.push({
      index: idx,
      id: `M${idx}`,
      name: `M${idx}`,
      mode,
      actions,
      isHardwareSynced: true,
    });
  }
  return slots;
}

/**
 * 迈从键盘协议客户端实例池（WeakMap 防止内存泄漏）
 */
const keyboardProtocolPool = new WeakMap();

export function getOrCreateKeyboardProtocol(hidDevice, options = {}) {
  if (!isLiveWebHidDevice(hidDevice)) return null;
  const existing = keyboardProtocolPool.get(hidDevice);
  if (existing) return existing;
  const created = new MchoseKeyboardProtocol(hidDevice, options);
  keyboardProtocolPool.set(hidDevice, created);
  return created;
}

export function disposeKeyboardProtocol(hidDevice) {
  if (!hidDevice || typeof hidDevice !== 'object') return;
  const existing = keyboardProtocolPool.get(hidDevice);
  if (existing) {
    existing.detach();
    keyboardProtocolPool.delete(hidDevice);
  }
}
