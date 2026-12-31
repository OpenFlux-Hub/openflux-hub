/**
 * QMK / VIA / Vial 只读协议编解码器 (Milestone A)
 *
 * 零外部二进制依赖，全部函数为纯 JS，可直接在 Node.js 单元测试执行。
 */

import { ViaTransport, VIA_HANDSHAKE_TIMEOUT_MS } from './ViaTransport.js';
import { parseVialDefinitionJson } from './ViaLzma.js';
import {
  VIA_MACRO_BYTECODE,
  VIAL_ALT_REPEAT_OPTION,
  VIAL_DYNAMIC_OP,
  VIAL_KEY_OVERRIDE_OPTION,
  VIAL_MOD_BITS,
  createDemoViaAdvancedData,
  decodeViaMacroBuffer,
  encodeViaMacroBuffer,
  encodeVialAltRepeatKeyPayload,
  encodeVialComboPayload,
  encodeVialKeyOverridePayload,
  encodeVialTapDancePayload,
  parseVialAltRepeatKeyEntry,
  parseVialComboEntry,
  parseVialDynamicEntryCounts,
  parseVialKeyOverrideEntry,
  parseVialTapDanceEntry,
} from './ViaAdvancedCodec.js';

export {
  VIA_MACRO_BYTECODE,
  VIAL_ALT_REPEAT_OPTION,
  VIAL_DYNAMIC_OP,
  VIAL_KEY_OVERRIDE_OPTION,
  VIAL_MOD_BITS,
  createDemoViaAdvancedData,
  decodeViaMacroBuffer,
  encodeViaMacroBuffer,
  encodeVialAltRepeatKeyPayload,
  encodeVialComboPayload,
  encodeVialKeyOverridePayload,
  encodeVialTapDancePayload,
  parseVialAltRepeatKeyEntry,
  parseVialComboEntry,
  parseVialDynamicEntryCounts,
  parseVialKeyOverrideEntry,
  parseVialTapDanceEntry,
};

import {
  ALL_QMK_QSIDS,
  QMK_QSID_WIDTH_MAP,
  QMK_SETTINGS_TABS,
  VIAL_QMK_CMD,
  VIA_KB_VALUE,
  createDemoQmkSettingsState,
  decodeQmkSettingValue,
  encodeQmkSettingValue,
  parseQmkSettingsQueryPacket,
  parseSwitchMatrixBitmap,
} from './ViaQmkSettings.js';

export {
  ALL_QMK_QSIDS,
  QMK_QSID_WIDTH_MAP,
  QMK_SETTINGS_TABS,
  VIAL_QMK_CMD,
  VIA_KB_VALUE,
  createDemoQmkSettingsState,
  decodeQmkSettingValue,
  encodeQmkSettingValue,
  parseQmkSettingsQueryPacket,
  parseSwitchMatrixBitmap,
};

import {
  ANSI_60_KLE_LAYOUT,
  ANSI_65_KLE_LAYOUT,
  ANSI_75_KLE_LAYOUT,
  FULL_104_TO_QMK_CODE,
  TKL_80_KLE_LAYOUT,
  VIA_LAYOUT_PRESETS,
  getViaPresetPhysicalLayout,
  inferViaPhysicalLayout,
} from './ViaLayoutDetector.js';

export {
  ANSI_60_KLE_LAYOUT,
  ANSI_65_KLE_LAYOUT,
  ANSI_75_KLE_LAYOUT,
  FULL_104_TO_QMK_CODE,
  TKL_80_KLE_LAYOUT,
  VIA_LAYOUT_PRESETS,
  getViaPresetPhysicalLayout,
  inferViaPhysicalLayout,
};

export const VIA_CMD = Object.freeze({
  GET_PROTOCOL_VERSION: 0x01,
  GET_KEYBOARD_VALUE: 0x02,
  DYNAMIC_KEYMAP_GET_KEYCODE: 0x04,
  DYNAMIC_KEYMAP_SET_KEYCODE: 0x05,
  CUSTOM_SET_VALUE: 0x07,
  CUSTOM_GET_VALUE: 0x08,
  CUSTOM_SAVE: 0x09,
  DYNAMIC_KEYMAP_MACRO_GET_COUNT: 0x0c,
  DYNAMIC_KEYMAP_MACRO_GET_BUFFER_SIZE: 0x0d,
  DYNAMIC_KEYMAP_MACRO_GET_BUFFER: 0x0e,
  DYNAMIC_KEYMAP_MACRO_SET_BUFFER: 0x0f,
  DYNAMIC_KEYMAP_MACRO_RESET: 0x10,
  DYNAMIC_KEYMAP_GET_LAYER_COUNT: 0x11,
  DYNAMIC_KEYMAP_GET_BUFFER: 0x12,
  VIAL_PREFIX: 0xfe,
});

export const VIAL_CMD = Object.freeze({
  GET_KEYBOARD_ID: 0x00,
  GET_SIZE: 0x01,
  GET_DEFINITION: 0x02,
  GET_UNLOCK_STATUS: 0x05,
  QMK_SETTINGS_QUERY: VIAL_QMK_CMD.QUERY,
  QMK_SETTINGS_GET: VIAL_QMK_CMD.GET,
  QMK_SETTINGS_SET: VIAL_QMK_CMD.SET,
  QMK_SETTINGS_RESET: VIAL_QMK_CMD.RESET,
  DYNAMIC_ENTRY_OP: 0x0d,
});

export const VIA_CUSTOM_CHANNEL = Object.freeze({
  QMK_RGB_MATRIX: 0x03,
});

export const VIA_RGB_MATRIX_VALUE = Object.freeze({
  BRIGHTNESS: 0x01,
  EFFECT: 0x02,
  EFFECT_SPEED: 0x03,
  COLOR: 0x04,
});

export const QMK_RGB_MATRIX_EFFECTS = Object.freeze([
  Object.freeze({ id: 0, label: '0 · 关闭灯光' }),
  Object.freeze({ id: 1, label: '1 · 纯色常亮 (Solid)' }),
  Object.freeze({ id: 2, label: '2 · 静态渐变 (Alphas Mods)' }),
  Object.freeze({ id: 3, label: '3 · 水平渐变 (Gradient Up/Down)' }),
  Object.freeze({ id: 4, label: '4 · 垂直渐变 (Gradient L/R)' }),
  Object.freeze({ id: 5, label: '5 · 呼吸灯 (Breathing)' }),
  Object.freeze({ id: 6, label: '6 · 饱和度波浪 (Band Sat)' }),
  Object.freeze({ id: 7, label: '7 · 亮度波浪 (Band Val)' }),
  Object.freeze({ id: 8, label: '8 · 针轮 (Band Pinwheel)' }),
  Object.freeze({ id: 9, label: '9 · 螺旋 (Band Spiral)' }),
  Object.freeze({ id: 10, label: '10 · 循环全彩 (Cycle All)' }),
  Object.freeze({ id: 11, label: '11 · 左右彩虹 (Cycle L/R)' }),
  Object.freeze({ id: 12, label: '12 · 上下彩虹 (Cycle Up/Down)' }),
  Object.freeze({ id: 13, label: '13 · 彩虹瀑布 (Rainbow Moving)' }),
  Object.freeze({ id: 14, label: '14 · 按键涟漪 (Cycle Pinwheel)' }),
  Object.freeze({ id: 15, label: '15 · 单键渐隐 (Cycle Spiral)' }),
]);

function clampByte(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(255, Math.round(num)));
}

export function rgbToQmkHsv(r, g, b) {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : delta / max;
  return {
    hue: clampByte((h / 360) * 255),
    sat: clampByte(s * 255),
    val: clampByte(max * 255),
  };
}

export function qmkHsvToRgb(hue, sat, val) {
  const h = (clampByte(hue) / 255) * 360;
  const s = clampByte(sat) / 255;
  const v = clampByte(val) / 255;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c; g1 = x;
  } else if (h < 120) {
    r1 = x; g1 = c;
  } else if (h < 180) {
    g1 = c; b1 = x;
  } else if (h < 240) {
    g1 = x; b1 = c;
  } else if (h < 300) {
    r1 = x; b1 = c;
  } else {
    r1 = c; b1 = x;
  }
  return {
    r: clampByte((r1 + m) * 255),
    g: clampByte((g1 + m) * 255),
    b: clampByte((b1 + m) * 255),
  };
}

export function averageRgbFrameToQmkHsv(rgbUint8Array) {
  if (!(rgbUint8Array instanceof Uint8Array) || rgbUint8Array.length < 3) {
    return { hue: 0, sat: 0, val: 0 };
  }
  const pixels = Math.floor(rgbUint8Array.length / 3);
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (let i = 0; i < pixels; i += 1) {
    sumR += rgbUint8Array[i * 3];
    sumG += rgbUint8Array[i * 3 + 1];
    sumB += rgbUint8Array[i * 3 + 2];
  }
  return rgbToQmkHsv(sumR / pixels, sumG / pixels, sumB / pixels);
}

const BASIC_KEYCODE_LABELS = Object.freeze({
  0x0000: 'NO',
  0x0001: 'TRNS',
  0x0028: 'Ent',
  0x0029: 'Esc',
  0x002a: 'Bksp',
  0x002b: 'Tab',
  0x002c: 'Spc',
  0x002d: '-',
  0x002e: '=',
  0x002f: '[',
  0x0030: ']',
  0x0031: '\\',
  0x0033: ';',
  0x0034: "'",
  0x0035: '`',
  0x0036: ',',
  0x0037: '.',
  0x0038: '/',
  0x0039: 'Caps',
  0x0046: 'PrSc',
  0x0047: 'ScLk',
  0x0048: 'Paus',
  0x0049: 'Ins',
  0x004a: 'Home',
  0x004b: 'PgUp',
  0x004c: 'Del',
  0x004d: 'End',
  0x004e: 'PgDn',
  0x004f: 'Right',
  0x0050: 'Left',
  0x0051: 'Down',
  0x0052: 'Up',
  0x0053: 'Num',
  0x0054: 'KP/',
  0x0055: 'KP*',
  0x0056: 'KP-',
  0x0057: 'KP+',
  0x0058: 'KPEnt',
  0x0059: 'KP1',
  0x005a: 'KP2',
  0x005b: 'KP3',
  0x005c: 'KP4',
  0x005d: 'KP5',
  0x005e: 'KP6',
  0x005f: 'KP7',
  0x0060: 'KP8',
  0x0061: 'KP9',
  0x0062: 'KP0',
  0x0063: 'KP.',
  0x0065: 'App',
  0x00a8: 'Mute',
  0x00a9: 'Vol+',
  0x00aa: 'Vol-',
  0x00ab: 'Next',
  0x00ac: 'Prev',
  0x00ae: 'Play',
  0x00e0: 'LCtl',
  0x00e1: 'LSft',
  0x00e2: 'LAlt',
  0x00e3: 'LGui',
  0x00e4: 'RCtl',
  0x00e5: 'RSft',
  0x00e6: 'RAlt',
  0x00e7: 'RGui',
  0x7820: 'RGBTog',
  0x7821: 'RGBMod',
  0x7823: 'RGBHui',
  0x7825: 'RGBSai',
  0x7827: 'RGBVai',
  0x7829: 'RGBSpi',
});

export function parseProtocolVersion(pkt) {
  if (!pkt || pkt.length < 3) return 0;
  return ((pkt[1] ?? 0) << 8) | (pkt[2] ?? 0);
}

export function parseLayerCount(pkt) {
  if (!pkt || pkt.length < 2) return 0;
  const n = Number(pkt[1] ?? 0);
  if (!Number.isInteger(n) || n < 1 || n > 16) return 0;
  return n;
}

export function parseMacroCount(pkt) {
  if (!pkt || pkt.length < 2) return 0;
  const n = Number(pkt[1] ?? 0);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

export function parseMacroBufferSize(pkt) {
  if (!pkt || pkt.length < 3) return 0;
  return ((pkt[1] ?? 0) << 8) | (pkt[2] ?? 0);
}

export function parseVialKeyboardId(pkt) {
  if (!pkt || pkt.length < 12) {
    return { isVial: false, vialProtocol: 0, keyboardUidHex: '' };
  }
  // Vial 0xFE 0x00 response: [u32 LE vialProtocol][u64 keyboardUid]
  const vialProtocol =
    ((pkt[0] ?? 0) | ((pkt[1] ?? 0) << 8) | ((pkt[2] ?? 0) << 16) | ((pkt[3] ?? 0) << 24)) >>> 0;
  const isVial = vialProtocol >= 1 && vialProtocol <= 20;
  const uidBytes = pkt.slice ? pkt.slice(4, 12) : [];
  const keyboardUidHex = isVial
    ? Array.from(uidBytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join('')
    : '';
  return {
    isVial,
    vialProtocol: isVial ? vialProtocol : 0,
    keyboardUidHex,
  };
}

export function parseVialUnlockStatus(pkt) {
  if (!pkt || pkt.length < 2) {
    return { unlocked: false, inProgress: false };
  }
  return {
    unlocked: pkt[0] === 1,
    inProgress: pkt[1] === 1,
  };
}

export function parseKeycodeResponse(pkt) {
  if (!pkt || pkt.length < 6) {
    return { layer: 0, row: 0, col: 0, keycode: 0 };
  }
  return {
    layer: pkt[1] ?? 0,
    row: pkt[2] ?? 0,
    col: pkt[3] ?? 0,
    keycode: ((pkt[4] ?? 0) << 8) | (pkt[5] ?? 0),
  };
}

export function parseRgbMatrixState({ brightnessPkt, effectPkt, speedPkt, colorPkt } = {}) {
  return {
    brightness: brightnessPkt ? (brightnessPkt[3] ?? null) : null,
    effect: effectPkt ? (effectPkt[3] ?? null) : null,
    speed: speedPkt ? (speedPkt[3] ?? null) : null,
    hue: colorPkt ? (colorPkt[3] ?? null) : null,
    sat: colorPkt ? (colorPkt[4] ?? null) : null,
  };
}

export function decodeQmkKeycode(code) {
  const kc = Number(code) & 0xffff;
  if (BASIC_KEYCODE_LABELS[kc]) return BASIC_KEYCODE_LABELS[kc];
  if (kc >= 0x0004 && kc <= 0x001d) {
    return String.fromCharCode(65 + (kc - 0x0004));
  }
  if (kc >= 0x001e && kc <= 0x0026) {
    return String(kc - 0x001e + 1);
  }
  if (kc === 0x0027) return '0';
  if (kc >= 0x003a && kc <= 0x0045) {
    return `F${kc - 0x003a + 1}`;
  }
  if (kc >= 0x5220 && kc <= 0x523f) {
    return `MO(${kc & 0x1f})`;
  }
  if (kc >= 0x5260 && kc <= 0x527f) {
    return `TG(${kc & 0x1f})`;
  }
  if (kc === 0x7c79) return 'REP';
  if (kc === 0x7c7a) return 'AREP';
  if (kc >= 0x7700 && kc <= 0x771f) {
    return `M${kc & 0x1f}`;
  }
  if (kc >= 0x5700 && kc <= 0x571f) {
    return `TD(${kc & 0x1f})`;
  }
  if (kc >= 0x4000 && kc <= 0x4fff) {
    const layer = (kc >> 8) & 0x0f;
    const tap = kc & 0xff;
    return `LT(${layer},${decodeQmkKeycode(tap)})`;
  }
  if (kc >= 0x2000 && kc <= 0x3fff) {
    return `MT(0x${kc.toString(16).toUpperCase().padStart(4, '0')})`;
  }
  return `0x${kc.toString(16).toUpperCase().padStart(4, '0')}`;
}

export const QMK_KEYCODE_PRESETS = Object.freeze([
  Object.freeze({
    group: '常用基础',
    keys: Object.freeze([
      'NO', 'TRNS', 'Esc', 'Ent', 'Bksp', 'Tab', 'Spc', 'Caps',
      'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
      'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
      '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
    ]),
  }),
  Object.freeze({
    group: '修饰与功能',
    keys: Object.freeze([
      'LCtl', 'LSft', 'LAlt', 'LGui', 'RCtl', 'RSft', 'RAlt', 'RGui',
      'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12',
    ]),
  }),
  Object.freeze({
    group: '方向与编辑',
    keys: Object.freeze([
      'Up', 'Down', 'Left', 'Right', 'Ins', 'Del', 'Home', 'End', 'PgUp', 'PgDn',
      '-', '=', '[', ']', '\\', ';', "'", '`', ',', '.', '/',
    ]),
  }),
  Object.freeze({
    group: '层切换',
    keys: Object.freeze([
      'MO(0)', 'MO(1)', 'MO(2)', 'MO(3)',
      'TG(0)', 'TG(1)', 'TG(2)', 'TG(3)',
      'LT(1,Spc)', 'LT(2,Ent)',
    ]),
  }),
  Object.freeze({
    group: '宏与 Vial 高级键',
    keys: Object.freeze([
      'M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7',
      'TD(0)', 'TD(1)', 'TD(2)', 'TD(3)', 'TD(4)', 'TD(5)', 'TD(6)', 'TD(7)',
      'REP', 'AREP',
    ]),
  }),
]);

const LABEL_TO_BASIC_KEYCODE = Object.freeze(
  Object.entries(BASIC_KEYCODE_LABELS).reduce((acc, [num, label]) => {
    acc[label.toUpperCase()] = Number(num);
    return acc;
  }, {})
);

export function encodeQmkKeycode(input) {
  if (typeof input === 'number' && Number.isFinite(input)) {
    return input & 0xffff;
  }
  const raw = String(input || '').trim();
  if (!raw) throw new Error('请输入有效的 QMK 键码或键名');

  if (/^0x[0-9a-f]{1,4}$/i.test(raw)) {
    return parseInt(raw, 16) & 0xffff;
  }

  const upper = raw.toUpperCase();
  if (Object.prototype.hasOwnProperty.call(LABEL_TO_BASIC_KEYCODE, upper)) {
    return LABEL_TO_BASIC_KEYCODE[upper];
  }
  if (/^[A-Z]$/.test(upper)) {
    return 0x0004 + (upper.charCodeAt(0) - 65);
  }
  if (/^[1-9]$/.test(upper)) {
    return 0x001e + (Number(upper) - 1);
  }
  if (upper === '0') return 0x0027;

  const fnMatch = upper.match(/^F(1[0-2]|[1-9])$/);
  if (fnMatch) return 0x003a + (Number(fnMatch[1]) - 1);

  if (upper === 'REP') return 0x7c79;
  if (upper === 'AREP') return 0x7c7a;
  const macroMatch = upper.match(/^M(\d{1,2})$/);
  if (macroMatch) {
    const idx = Number(macroMatch[1]);
    if (idx <= 31) return 0x7700 | idx;
  }
  const tdMatch = upper.match(/^TD\((\d{1,2})\)$/);
  if (tdMatch) {
    const idx = Number(tdMatch[1]);
    if (idx <= 31) return 0x5700 | idx;
  }
  const moMatch = upper.match(/^MO\((\d{1,2})\)$/);
  if (moMatch) {
    const layer = Number(moMatch[1]);
    if (layer <= 31) return 0x5220 | layer;
  }
  const tgMatch = upper.match(/^TG\((\d{1,2})\)$/);
  if (tgMatch) {
    const layer = Number(tgMatch[1]);
    if (layer <= 31) return 0x5260 | layer;
  }
  const ltMatch = raw.match(/^LT\((\d{1,2})\s*,\s*([^)]+)\)$/i);
  if (ltMatch) {
    const layer = Number(ltMatch[1]);
    if (layer <= 15) {
      const tapKc = encodeQmkKeycode(ltMatch[2]);
      if (tapKc <= 0xff) return 0x4000 | (layer << 8) | tapKc;
    }
  }

  throw new Error(`无法识别的 QMK 键名: ${raw}`);
}

const VIA_DEF_STORAGE_PREFIX = 'openflux_via_def_v1:';

function getViaDefStorageKey(vendorId, productId) {
  const v = (Number(vendorId) || 0).toString(16).toUpperCase().padStart(4, '0');
  const p = (Number(productId) || 0).toString(16).toUpperCase().padStart(4, '0');
  return `${VIA_DEF_STORAGE_PREFIX}${v}:${p}`;
}

export function saveViaDefinitionForVidPid(
  vendorId,
  productId,
  rawDef,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || typeof storage.setItem !== 'function') return null;
  const summary = parseViaDefinitionSummary(rawDef);
  const record = {
    savedAt: new Date().toISOString(),
    summary,
    rawDef,
  };
  storage.setItem(getViaDefStorageKey(vendorId, productId), JSON.stringify(record));
  return record;
}

export function loadViaDefinitionForVidPid(
  vendorId,
  productId,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(getViaDefStorageKey(vendorId, productId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.rawDef) return null;
    const summary = parseViaDefinitionSummary(parsed.rawDef);
    return {
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      summary,
      rawDef: parsed.rawDef,
    };
  } catch {
    return null;
  }
}

export function clearViaDefinitionForVidPid(
  vendorId,
  productId,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || typeof storage.removeItem !== 'function') return;
  storage.removeItem(getViaDefStorageKey(vendorId, productId));
}

/**
 * 标准 65% ANSI（68 键）KLE 物理配列定义，坐标 (row, col) 与 5x15 矩阵严格对齐
 */
export const DEFAULT_ANSI_65_KLE_LAYOUT = Object.freeze([
  ['0,0', '0,1', '0,2', '0,3', '0,4', '0,5', '0,6', '0,7', '0,8', '0,9', '0,10', '0,11', '0,12', { w: 2 }, '0,13', '0,14'],
  [{ w: 1.5 }, '1,0', '1,1', '1,2', '1,3', '1,4', '1,5', '1,6', '1,7', '1,8', '1,9', '1,10', '1,11', '1,12', { w: 1.5 }, '1,13', '1,14'],
  [{ w: 1.75 }, '2,0', '2,1', '2,2', '2,3', '2,4', '2,5', '2,6', '2,7', '2,8', '2,9', '2,10', '2,11', { w: 2.25 }, '2,13', '2,14'],
  [{ w: 2.25 }, '3,0', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '3,8', '3,9', '3,10', '3,11', { w: 1.75 }, '3,12', '3,13', '3,14'],
  [{ w: 1.25 }, '4,0', { w: 1.25 }, '4,1', { w: 1.25 }, '4,2', { w: 6.25 }, '4,5', '4,8', '4,9', '4,10', '4,11', '4,12', '4,13'],
]);

/**
 * 解析 VIA / Vial 标准 KLE (`layouts.keymap`) 物理配列为可渲染的几何键帽坐标列表。
 */
export function parseKleKeymapLayout(keymapRows) {
  if (!Array.isArray(keymapRows) || keymapRows.length === 0) return null;
  const keys = [];
  let y = 0;
  let maxX = 0;
  let maxY = 0;

  for (const row of keymapRows) {
    if (!Array.isArray(row)) continue;
    let x = 0;
    let w = 1;
    let h = 1;
    let pendingY = 0;

    for (const item of row) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        if (typeof item.x === 'number' && Number.isFinite(item.x)) x += item.x;
        if (typeof item.y === 'number' && Number.isFinite(item.y)) pendingY += item.y;
        if (typeof item.w === 'number' && Number.isFinite(item.w) && item.w > 0) w = item.w;
        if (typeof item.h === 'number' && Number.isFinite(item.h) && item.h > 0) h = item.h;
        continue;
      }

      if (pendingY !== 0) {
        y += pendingY;
        pendingY = 0;
      }

      if (typeof item === 'string') {
        const lines = item.split('\n');
        const firstLine = String(lines[0] || '').trim();
        const isEncoder = lines.some((ln) => ln.trim().toLowerCase() === 'e');
        const match = /^(\d+)\s*,\s*(\d+)$/.exec(firstLine);
        if (match && !isEncoder) {
          const rIdx = Number(match[1]);
          const cIdx = Number(match[2]);
          keys.push({
            row: rIdx,
            col: cIdx,
            x,
            y,
            w,
            h,
          });
        }
      }

      x += w;
      if (x > maxX) maxX = x;
      if (y + h > maxY) maxY = y + h;
      w = 1;
      h = 1;
    }

    y += 1;
    if (y > maxY) maxY = y;
  }

  if (keys.length === 0) return null;
  return {
    keys,
    width: Math.max(1, Number(maxX.toFixed(3))),
    height: Math.max(1, Number(maxY.toFixed(3))),
  };
}

export function parseViaDefinitionSummary(jsonObj) {
  if (!jsonObj || typeof jsonObj !== 'object' || Array.isArray(jsonObj)) {
    throw new Error('VIA 定义 JSON 必须为对象格式');
  }
  const rows = Number(jsonObj?.matrix?.rows);
  const cols = Number(jsonObj?.matrix?.cols);
  if (!Number.isInteger(rows) || rows < 1 || rows > 24 || !Number.isInteger(cols) || cols < 1 || cols > 32) {
    throw new Error('VIA 定义 JSON 缺少有效的 matrix.rows / matrix.cols');
  }
  const rawKeymap = jsonObj?.layouts?.keymap;
  const physicalLayout = Array.isArray(rawKeymap) ? parseKleKeymapLayout(rawKeymap) : null;
  return {
    name: typeof jsonObj.name === 'string' && jsonObj.name.trim() ? jsonObj.name.trim() : 'VIA Keyboard',
    vendorId: typeof jsonObj.vendorId === 'string' ? jsonObj.vendorId.trim() : null,
    productId: typeof jsonObj.productId === 'string' ? jsonObj.productId.trim() : null,
    rows,
    cols,
    lighting: typeof jsonObj.lighting === 'string' ? jsonObj.lighting : null,
    physicalLayout,
  };
}

export class ViaProtocol {
  constructor(hidDevice, options = {}) {
    this._device = hidDevice || null;
    this._transport = options.transport || new ViaTransport(hidDevice);
  }

  async probeHandshake({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const verPkt = await this._transport.sendAndReceive(
      [VIA_CMD.GET_PROTOCOL_VERSION],
      { timeoutMs }
    );
    const protocolVersion = parseProtocolVersion(verPkt);

    const layerPkt = await this._transport.sendAndReceive(
      [VIA_CMD.DYNAMIC_KEYMAP_GET_LAYER_COUNT],
      { timeoutMs }
    );
    const layerCount = parseLayerCount(layerPkt);

    let macroCount = 0;
    let macroBufferSize = 0;
    try {
      const mCountPkt = await this._transport.sendAndReceive(
        [VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_COUNT],
        { timeoutMs }
      );
      macroCount = parseMacroCount(mCountPkt);
      const mSizePkt = await this._transport.sendAndReceive(
        [VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_BUFFER_SIZE],
        { timeoutMs }
      );
      macroBufferSize = parseMacroBufferSize(mSizePkt);
    } catch {
      // Optional macro metadata
    }

    let vialInfo = { isVial: false, vialProtocol: 0, keyboardUidHex: '' };
    let unlockStatus = { unlocked: false, inProgress: false };
    try {
      const vialPkt = await this._transport.sendAndReceive(
        [VIA_CMD.VIAL_PREFIX, VIAL_CMD.GET_KEYBOARD_ID],
        {
          timeoutMs,
          matchResponse: () => true,
        }
      );
      vialInfo = parseVialKeyboardId(vialPkt);
      if (vialInfo.isVial) {
        const unlockPkt = await this._transport.sendAndReceive(
          [VIA_CMD.VIAL_PREFIX, VIAL_CMD.GET_UNLOCK_STATUS],
          {
            timeoutMs,
            matchResponse: () => true,
          }
        );
        unlockStatus = parseVialUnlockStatus(unlockPkt);
      }
    } catch {
      // Non-Vial pure VIA keyboards may ignore 0xFE
    }

    return {
      verified: protocolVersion > 0,
      protocolFamily: vialInfo.isVial ? 'vial' : 'via',
      protocolVersion,
      layerCount,
      macroCount,
      macroBufferSize,
      isVial: vialInfo.isVial,
      vialProtocol: vialInfo.vialProtocol,
      keyboardUidHex: vialInfo.keyboardUidHex,
      unlockStatus,
    };
  }

  async readKeycode(layer, row, col) {
    const pkt = await this._transport.sendAndReceive([
      VIA_CMD.DYNAMIC_KEYMAP_GET_KEYCODE,
      layer & 0xff,
      row & 0xff,
      col & 0xff,
    ]);
    return parseKeycodeResponse(pkt);
  }

  async writeKeycode(layer, row, col, keycode) {
    const kc = encodeQmkKeycode(keycode);
    const pkt = await this._transport.sendAndReceive([
      VIA_CMD.DYNAMIC_KEYMAP_SET_KEYCODE,
      layer & 0xff,
      row & 0xff,
      col & 0xff,
      (kc >> 8) & 0xff,
      kc & 0xff,
    ]);
    return {
      ...parseKeycodeResponse(pkt),
      label: decodeQmkKeycode(kc),
    };
  }

  async readUnlockStatus({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const unlockPkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.GET_UNLOCK_STATUS],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    return parseVialUnlockStatus(unlockPkt);
  }

  async readVialDefinition({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const sizePkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.GET_SIZE],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    const totalSize =
      ((sizePkt[0] ?? 0) |
        ((sizePkt[1] ?? 0) << 8) |
        ((sizePkt[2] ?? 0) << 16) |
        ((sizePkt[3] ?? 0) << 24)) >>>
      0;
    if (totalSize < 13 || totalSize > 128 * 1024) {
      throw new Error(`Vial 固件定义长度异常: ${totalSize} 字节`);
    }

    const compressed = new Uint8Array(totalSize);
    const blockCount = Math.ceil(totalSize / 32);
    for (let blockIdx = 0; blockIdx < blockCount; blockIdx += 1) {
      const pkt = await this._transport.sendAndReceive(
        [
          VIA_CMD.VIAL_PREFIX,
          VIAL_CMD.GET_DEFINITION,
          blockIdx & 0xff,
          (blockIdx >> 8) & 0xff,
          (blockIdx >> 16) & 0xff,
          (blockIdx >> 24) & 0xff,
        ],
        {
          timeoutMs,
          matchResponse: () => true,
        }
      );
      const offset = blockIdx * 32;
      const copyLen = Math.min(32, totalSize - offset);
      compressed.set(pkt.subarray(0, copyLen), offset);
    }

    const rawDef = parseVialDefinitionJson(compressed);
    const summary = parseViaDefinitionSummary(rawDef);
    return { rawDef, summary, compressedBytes: totalSize };
  }

  async readLayerMatrix(layer, rows, cols) {
    const safeLayer = Math.max(0, Math.min(15, Number(layer) || 0));
    const safeRows = Math.max(1, Math.min(24, Number(rows) || 5));
    const safeCols = Math.max(1, Math.min(32, Number(cols) || 15));
    const totalKeys = safeRows * safeCols;
    const totalBytes = totalKeys * 2;
    const baseOffset = safeLayer * totalBytes;

    try {
      const buf = new Uint8Array(totalBytes);
      let cursor = 0;
      while (cursor < totalBytes) {
        const chunkLen = Math.min(28, totalBytes - cursor);
        const absOffset = baseOffset + cursor;
        const pkt = await this._transport.sendAndReceive([
          VIA_CMD.DYNAMIC_KEYMAP_GET_BUFFER,
          (absOffset >> 8) & 0xff,
          absOffset & 0xff,
          chunkLen & 0xff,
        ]);
        buf.set(pkt.subarray(4, 4 + chunkLen), cursor);
        cursor += chunkLen;
      }

      const matrix = [];
      for (let r = 0; r < safeRows; r += 1) {
        const rowArr = [];
        for (let c = 0; c < safeCols; c += 1) {
          const bytePos = (r * safeCols + c) * 2;
          const keycode = ((buf[bytePos] ?? 0) << 8) | (buf[bytePos + 1] ?? 0);
          rowArr.push({
            row: r,
            col: c,
            keycode,
            label: decodeQmkKeycode(keycode),
          });
        }
        matrix.push(rowArr);
      }
      return matrix;
    } catch {
      // Fallback to single-key 0x04 polling if firmware rejects 0x12 buffer read
      const matrix = [];
      for (let r = 0; r < safeRows; r += 1) {
        const rowArr = [];
        for (let c = 0; c < safeCols; c += 1) {
          const entry = await this.readKeycode(safeLayer, r, c);
          rowArr.push({
            row: r,
            col: c,
            keycode: entry.keycode,
            label: decodeQmkKeycode(entry.keycode),
          });
        }
        matrix.push(rowArr);
      }
      return matrix;
    }
  }

  async readRgbMatrixState() {
    const queryValue = async (valId) => {
      try {
        return await this._transport.sendAndReceive([
          VIA_CMD.CUSTOM_GET_VALUE,
          VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX,
          valId,
        ]);
      } catch {
        return null;
      }
    };

    const [brightnessPkt, effectPkt, speedPkt, colorPkt] = await Promise.all([
      queryValue(VIA_RGB_MATRIX_VALUE.BRIGHTNESS),
      queryValue(VIA_RGB_MATRIX_VALUE.EFFECT),
      queryValue(VIA_RGB_MATRIX_VALUE.EFFECT_SPEED),
      queryValue(VIA_RGB_MATRIX_VALUE.COLOR),
    ]);

    return parseRgbMatrixState({ brightnessPkt, effectPkt, speedPkt, colorPkt });
  }

  async writeRgbBrightness(brightness) {
    const val = clampByte(brightness);
    await this._transport.sendAndReceive([
      VIA_CMD.CUSTOM_SET_VALUE,
      VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX,
      VIA_RGB_MATRIX_VALUE.BRIGHTNESS,
      val,
    ]);
    return val;
  }

  async writeRgbEffect(effectId) {
    const val = clampByte(effectId);
    await this._transport.sendAndReceive([
      VIA_CMD.CUSTOM_SET_VALUE,
      VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX,
      VIA_RGB_MATRIX_VALUE.EFFECT,
      val,
    ]);
    return val;
  }

  async writeRgbSpeed(speed) {
    const val = clampByte(speed);
    await this._transport.sendAndReceive([
      VIA_CMD.CUSTOM_SET_VALUE,
      VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX,
      VIA_RGB_MATRIX_VALUE.EFFECT_SPEED,
      val,
    ]);
    return val;
  }

  async writeRgbColor(hue, sat) {
    const h = clampByte(hue);
    const s = clampByte(sat);
    await this._transport.sendAndReceive([
      VIA_CMD.CUSTOM_SET_VALUE,
      VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX,
      VIA_RGB_MATRIX_VALUE.COLOR,
      h,
      s,
    ]);
    return { hue: h, sat: s };
  }

  async saveRgbMatrix() {
    await this._transport.sendAndReceive([
      VIA_CMD.CUSTOM_SAVE,
      VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX,
    ]);
    return true;
  }

  async writeRgbMatrixState({ brightness, effect, speed, hue, sat, save = false } = {}) {
    const applied = {};
    if (effect !== undefined && effect !== null && Number.isFinite(Number(effect))) {
      applied.effect = await this.writeRgbEffect(effect);
    }
    if (brightness !== undefined && brightness !== null && Number.isFinite(Number(brightness))) {
      applied.brightness = await this.writeRgbBrightness(brightness);
    }
    if (speed !== undefined && speed !== null && Number.isFinite(Number(speed))) {
      applied.speed = await this.writeRgbSpeed(speed);
    }
    if (
      hue !== undefined &&
      hue !== null &&
      Number.isFinite(Number(hue)) &&
      sat !== undefined &&
      sat !== null &&
      Number.isFinite(Number(sat))
    ) {
      const c = await this.writeRgbColor(hue, sat);
      applied.hue = c.hue;
      applied.sat = c.sat;
    }
    const saved = save ? await this.saveRgbMatrix() : false;
    return { applied, saved, hardwareSwitchHint: true };
  }

  async writeLiveRgbFrame(rgbUint8Array, { minIntervalMs = 50, nowMs = Date.now() } = {}) {
    if (!(rgbUint8Array instanceof Uint8Array)) {
      throw new TypeError('writeLiveRgbFrame expects Uint8Array');
    }
    const hsv = averageRgbFrameToQmkHsv(rgbUint8Array);
    if (
      this._lastLiveSentAtMs !== undefined &&
      nowMs - this._lastLiveSentAtMs < minIntervalMs
    ) {
      return { sent: false, throttled: true, hsv };
    }

    if (!this._rgbSnapshot) {
      try {
        this._rgbSnapshot = await this.readRgbMatrixState();
      } catch {
        this._rgbSnapshot = { brightness: 180, effect: 12, speed: 128, hue: 140, sat: 255 };
      }
      await this.writeRgbEffect(1); // Solid color for live ambient streaming
      this._lastLiveHsv = null;
    }

    let sent = false;
    if (
      !this._lastLiveHsv ||
      this._lastLiveHsv.hue !== hsv.hue ||
      this._lastLiveHsv.sat !== hsv.sat
    ) {
      await this.writeRgbColor(hsv.hue, hsv.sat);
      sent = true;
    }
    if (!this._lastLiveHsv || this._lastLiveHsv.val !== hsv.val) {
      await this.writeRgbBrightness(hsv.val);
      sent = true;
    }
    this._lastLiveHsv = hsv;
    this._lastLiveSentAtMs = nowMs;
    return { sent, throttled: false, hsv };
  }

  async restoreHardwareLighting() {
    if (!this._rgbSnapshot) {
      return { restored: false };
    }
    const snap = this._rgbSnapshot;
    this._rgbSnapshot = null;
    this._lastLiveHsv = null;
    this._lastLiveSentAtMs = undefined;
    await this.writeRgbMatrixState({
      effect: snap.effect,
      brightness: snap.brightness,
      speed: snap.speed,
      hue: snap.hue,
      sat: snap.sat,
      save: false,
    });
    return { restored: true };
  }

  async readMacroBuffer({ macroCount = 16, macroBufferSize = 512, timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    let count = Number(macroCount) || 0;
    let bufSize = Number(macroBufferSize) || 0;
    if (count <= 0) {
      const mCountPkt = await this._transport.sendAndReceive(
        [VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_COUNT],
        { timeoutMs }
      );
      count = parseMacroCount(mCountPkt);
    }
    if (bufSize <= 0) {
      const mSizePkt = await this._transport.sendAndReceive(
        [VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_BUFFER_SIZE],
        { timeoutMs }
      );
      bufSize = parseMacroBufferSize(mSizePkt);
    }
    if (count <= 0 || bufSize <= 0) {
      return { macros: [], rawBuffer: new Uint8Array(0), usedBytes: 0, bufferSize: bufSize, macroCount: count };
    }

    const rawBuffer = new Uint8Array(bufSize);
    let offset = 0;
    while (offset < bufSize) {
      const chunkLen = Math.min(28, bufSize - offset);
      const pkt = await this._transport.sendAndReceive(
        [
          VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_BUFFER,
          (offset >> 8) & 0xff,
          offset & 0xff,
          chunkLen & 0xff,
        ],
        { timeoutMs }
      );
      rawBuffer.set(pkt.subarray(4, 4 + chunkLen), offset);
      offset += chunkLen;
    }

    const macros = decodeViaMacroBuffer(rawBuffer, count);
    const reencoded = encodeViaMacroBuffer(macros, count, bufSize);
    return {
      macros,
      rawBuffer,
      usedBytes: reencoded.usedBytes,
      bufferSize: bufSize,
      macroCount: count,
    };
  }

  async writeMacroBuffer(
    macrosList,
    { macroCount = 16, macroBufferSize = 512, timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}
  ) {
    const encoded = encodeViaMacroBuffer(macrosList, macroCount, macroBufferSize);
    if (encoded.overflow || !encoded.buffer) {
      throw new Error(
        `宏缓冲超出上限 (${encoded.usedBytes} / ${encoded.bufferSize} 字节)，请删减部分步骤后重试`
      );
    }
    const buf = encoded.buffer;
    let offset = 0;
    while (offset < buf.length) {
      const chunkLen = Math.min(28, buf.length - offset);
      const slice = buf.subarray(offset, offset + chunkLen);
      await this._transport.sendAndReceive(
        [
          VIA_CMD.DYNAMIC_KEYMAP_MACRO_SET_BUFFER,
          (offset >> 8) & 0xff,
          offset & 0xff,
          chunkLen & 0xff,
          ...slice,
        ],
        { timeoutMs }
      );
      offset += chunkLen;
    }
    return {
      ok: true,
      usedBytes: encoded.usedBytes,
      bufferSize: encoded.bufferSize,
    };
  }

  async readVialDynamicEntryCounts({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.DYNAMIC_ENTRY_OP, VIAL_DYNAMIC_OP.GET_NUMBER_OF_ENTRIES],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    return parseVialDynamicEntryCounts(pkt);
  }

  async readTapDanceEntry(index, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.DYNAMIC_ENTRY_OP, VIAL_DYNAMIC_OP.TAP_DANCE_GET, idx],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    return parseVialTapDanceEntry(pkt, idx);
  }

  async writeTapDanceEntry(index, entry = {}, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const normalizeKc = (val) => (val === '' || val === null || val === undefined ? 0 : encodeQmkKeycode(val));
    const normalized = {
      onTap: normalizeKc(entry.onTap),
      onHold: normalizeKc(entry.onHold),
      onDoubleTap: normalizeKc(entry.onDoubleTap),
      onTapHold: normalizeKc(entry.onTapHold),
      tappingTerm: Math.max(0, Math.min(2000, Math.round(Number(entry.tappingTerm) || 200))),
    };
    const payload = encodeVialTapDancePayload(idx, normalized);
    const pkt = await this._transport.sendAndReceive(payload, {
      timeoutMs,
      matchResponse: () => true,
    });
    if (pkt[0] !== 0) {
      throw new Error(`Vial Tap Dance 写入失败 (状态码 ${pkt[0]})`);
    }
    return { index: idx, ...normalized };
  }

  async readComboEntry(index, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.DYNAMIC_ENTRY_OP, VIAL_DYNAMIC_OP.COMBO_GET, idx],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    return parseVialComboEntry(pkt, idx);
  }

  async writeComboEntry(index, entry = {}, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const normalizeKc = (val) => (val === '' || val === null || val === undefined ? 0 : encodeQmkKeycode(val));
    const rawKeys = Array.isArray(entry.keys) ? entry.keys : [];
    const normalized = {
      keys: [
        normalizeKc(rawKeys[0]),
        normalizeKc(rawKeys[1]),
        normalizeKc(rawKeys[2]),
        normalizeKc(rawKeys[3]),
      ],
      output: normalizeKc(entry.output),
    };
    const payload = encodeVialComboPayload(idx, normalized);
    const pkt = await this._transport.sendAndReceive(payload, {
      timeoutMs,
      matchResponse: () => true,
    });
    if (pkt[0] !== 0) {
      throw new Error(`Vial Combo 写入失败 (状态码 ${pkt[0]})`);
    }
    return { index: idx, ...normalized };
  }

  async readKeyOverrideEntry(index, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.DYNAMIC_ENTRY_OP, VIAL_DYNAMIC_OP.KEY_OVERRIDE_GET, idx],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    return parseVialKeyOverrideEntry(pkt, idx);
  }

  async writeKeyOverrideEntry(index, entry = {}, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const normalizeKc = (val) => (val === '' || val === null || val === undefined ? 0 : encodeQmkKeycode(val));
    const normalized = {
      trigger: normalizeKc(entry.trigger),
      replacement: normalizeKc(entry.replacement),
      layers: (Number(entry.layers ?? 0xffff) || 0) & 0xffff,
      triggerMods: (Number(entry.triggerMods) || 0) & 0xff,
      negativeModMask: (Number(entry.negativeModMask) || 0) & 0xff,
      suppressedMods: (Number(entry.suppressedMods) || 0) & 0xff,
      options: (Number(entry.options) || 0) & 0xff,
    };
    const payload = encodeVialKeyOverridePayload(idx, normalized);
    const pkt = await this._transport.sendAndReceive(payload, {
      timeoutMs,
      matchResponse: () => true,
    });
    if (pkt[0] !== 0) {
      throw new Error(`Vial Key Override 写入失败 (状态码 ${pkt[0]})`);
    }
    return { index: idx, ...normalized };
  }

  async readAltRepeatKeyEntry(index, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.DYNAMIC_ENTRY_OP, VIAL_DYNAMIC_OP.ALT_REPEAT_KEY_GET, idx],
      {
        timeoutMs,
        matchResponse: () => true,
      }
    );
    return parseVialAltRepeatKeyEntry(pkt, idx);
  }

  async writeAltRepeatKeyEntry(index, entry = {}, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const idx = Number(index) & 0xff;
    const normalizeKc = (val) => (val === '' || val === null || val === undefined ? 0 : encodeQmkKeycode(val));
    const normalized = {
      keycode: normalizeKc(entry.keycode),
      altKeycode: normalizeKc(entry.altKeycode),
      allowedMods: (Number(entry.allowedMods) || 0) & 0xff,
      options: (Number(entry.options) || 0) & 0xff,
    };
    const payload = encodeVialAltRepeatKeyPayload(idx, normalized);
    const pkt = await this._transport.sendAndReceive(payload, {
      timeoutMs,
      matchResponse: () => true,
    });
    if (pkt[0] !== 0) {
      throw new Error(`Vial Alt Repeat Key 写入失败 (状态码 ${pkt[0]})`);
    }
    return { index: idx, ...normalized };
  }

  async loadVialDynamicEntries({ maxEntries = 32, timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const counts = await this.readVialDynamicEntryCounts({ timeoutMs });
    const tdLimit = Math.min(maxEntries, counts.tapDanceCount);
    const comboLimit = Math.min(maxEntries, counts.comboCount);
    const koLimit = Math.min(maxEntries, counts.keyOverrideCount);
    const arLimit = Math.min(maxEntries, counts.altRepeatKeyCount);
    const tapDances = [];
    const combos = [];
    const keyOverrides = [];
    const altRepeatKeys = [];
    for (let i = 0; i < tdLimit; i += 1) {
      tapDances.push(await this.readTapDanceEntry(i, { timeoutMs }));
    }
    for (let i = 0; i < comboLimit; i += 1) {
      combos.push(await this.readComboEntry(i, { timeoutMs }));
    }
    for (let i = 0; i < koLimit; i += 1) {
      keyOverrides.push(await this.readKeyOverrideEntry(i, { timeoutMs }));
    }
    for (let i = 0; i < arLimit; i += 1) {
      altRepeatKeys.push(await this.readAltRepeatKeyEntry(i, { timeoutMs }));
    }
    return { counts, tapDances, combos, keyOverrides, altRepeatKeys };
  }

  async queryQmkSettings({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const supported = [];
    const seen = new Set();
    let startId = 0;
    for (let page = 0; page < 8; page += 1) {
      const pkt = await this._transport.sendAndReceive(
        [
          VIA_CMD.VIAL_PREFIX,
          VIAL_CMD.QMK_SETTINGS_QUERY,
          startId & 0xff,
          (startId >> 8) & 0xff,
        ],
        { timeoutMs, matchResponse: () => true }
      );
      const ids = parseQmkSettingsQueryPacket(pkt);
      if (ids.length === 0) break;
      let advanced = false;
      for (const qsid of ids) {
        if (!seen.has(qsid)) {
          seen.add(qsid);
          supported.push(qsid);
          advanced = true;
        }
      }
      if (ids.length < 16 || !advanced) break;
      startId = ids[ids.length - 1] + 1;
    }
    return supported;
  }

  async readQmkSetting(qsid, width = 1, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const id = Math.max(0, Number(qsid) || 0);
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.QMK_SETTINGS_GET, id & 0xff, (id >> 8) & 0xff],
      { timeoutMs, matchResponse: () => true }
    );
    if (pkt[0] !== 0) {
      throw new Error(`读取 QMK 设置 #${id} 失败 (状态码 ${pkt[0]})`);
    }
    return decodeQmkSettingValue(pkt, width);
  }

  async writeQmkSetting(qsid, value, width = 1, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const id = Math.max(0, Number(qsid) || 0);
    const encoded = encodeQmkSettingValue(width, value);
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.QMK_SETTINGS_SET, id & 0xff, (id >> 8) & 0xff, ...encoded],
      { timeoutMs, matchResponse: () => true }
    );
    if (pkt[0] !== 0) {
      throw new Error(`写入 QMK 设置 #${id} 失败 (状态码 ${pkt[0]})`);
    }
    return { qsid: id, value };
  }

  async resetQmkSettings({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    await this._transport.sendAndReceive(
      [VIA_CMD.VIAL_PREFIX, VIAL_CMD.QMK_SETTINGS_RESET],
      { timeoutMs, matchResponse: () => true }
    );
    return { reset: true };
  }

  async readAllQmkSettings({ timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const supportedQsids = await this.queryQmkSettings({ timeoutMs });
    const values = {};
    for (const qsid of supportedQsids) {
      const width = QMK_QSID_WIDTH_MAP[qsid];
      if (!width) continue;
      values[qsid] = await this.readQmkSetting(qsid, width, { timeoutMs });
    }
    return { supportedQsids, values };
  }

  async readSwitchMatrixState(rows = 5, cols = 15, { timeoutMs = VIA_HANDSHAKE_TIMEOUT_MS } = {}) {
    const pkt = await this._transport.sendAndReceive(
      [VIA_CMD.GET_KEYBOARD_VALUE, VIA_KB_VALUE.SWITCH_MATRIX_STATE],
      { timeoutMs }
    );
    return parseSwitchMatrixBitmap(pkt, rows, cols);
  }

  async dispose() {
    await this._transport.close();
  }
}

const protocolCache = new WeakMap();

export function getOrCreateViaProtocol(hidDevice) {
  if (!hidDevice || typeof hidDevice !== 'object') return null;
  let existing = protocolCache.get(hidDevice);
  if (!existing) {
    existing = new ViaProtocol(hidDevice);
    protocolCache.set(hidDevice, existing);
  }
  return existing;
}

export async function disposeViaProtocol(hidDevice) {
  if (!hidDevice || typeof hidDevice !== 'object') return;
  const existing = protocolCache.get(hidDevice);
  if (existing) {
    protocolCache.delete(hidDevice);
    await existing.dispose();
  }
}
