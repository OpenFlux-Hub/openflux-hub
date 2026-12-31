import { HID_KEYCODES } from '../constants/keycodes.js';

// 界面按键标签/别名 -> 标准布局 keyId 映射
const LABEL_TO_KEY_ID = {
  '1!': 'Digit1', '2@': 'Digit2', '3#': 'Digit3', '4$': 'Digit4', '5%': 'Digit5',
  '6^': 'Digit6', '7&': 'Digit7', '8*': 'Digit8', '9(': 'Digit9', '0)': 'Digit0',
  'enter': 'Enter', 'return': 'Enter',
  'esc': 'Escape', 'escape': 'Escape',
  'backspace': 'Backspace', 'back': 'Backspace', '退格': 'Backspace',
  'tab': 'Tab',
  'space': 'Space', '空格': 'Space',
  '-': 'Minus', '-_': 'Minus', 'minus': 'Minus',
  '=': 'Equal', '=+': 'Equal', 'equal': 'Equal',
  '[': 'BracketLeft', '[{': 'BracketLeft', 'bracketleft': 'BracketLeft',
  ']': 'BracketRight', ']}': 'BracketRight', 'bracketright': 'BracketRight',
  '\\': 'Backslash', '\\|': 'Backslash', 'backslash': 'Backslash',
  ';': 'Semicolon', ';:': 'Semicolon', '::': 'Semicolon', 'semicolon': 'Semicolon',
  "'": 'Quote', "'\"": 'Quote', 'quote': 'Quote',
  '`': 'Backquote', '`~': 'Backquote', 'backquote': 'Backquote',
  ',': 'Comma', ',<': 'Comma', 'comma': 'Comma',
  '.': 'Period', '.>': 'Period', 'period': 'Period',
  '/': 'Slash', '/?': 'Slash', 'slash': 'Slash',
  'caps': 'CapsLock', 'capslock': 'CapsLock',
  'ctrl': 'ControlLeft', 'l-ctrl': 'ControlLeft', 'lctrl': 'ControlLeft', 'controlleft': 'ControlLeft',
  'r-ctrl': 'ControlRight', 'rctrl': 'ControlRight', 'controlright': 'ControlRight',
  'shift': 'ShiftLeft', 'l-shift': 'ShiftLeft', 'lshift': 'ShiftLeft', 'shiftleft': 'ShiftLeft',
  'r-shift': 'ShiftRight', 'rshift': 'ShiftRight', 'shiftright': 'ShiftRight',
  'alt': 'AltLeft', 'l-alt': 'AltLeft', 'lalt': 'AltLeft', 'altleft': 'AltLeft',
  'r-alt': 'AltRight', 'ralt': 'AltRight', 'altright': 'AltRight',
  'win': 'MetaLeft', 'l-gui': 'MetaLeft', 'lgui': 'MetaLeft', 'lwin': 'MetaLeft', 'metaleft': 'MetaLeft',
  'r-gui': 'MetaRight', 'rgui': 'MetaRight', 'rwin': 'MetaRight', 'metaright': 'MetaRight',
  'menu': 'ContextMenu', 'apps': 'ContextMenu', 'contextmenu': 'ContextMenu',
  'prtscr': 'PrintScreen', 'print': 'PrintScreen', 'printscreen': 'PrintScreen',
  'scroll': 'ScrollLock', 'scrolllock': 'ScrollLock',
  'pause': 'Pause',
  'ins': 'Insert', 'insert': 'Insert',
  'home': 'Home',
  'pgup': 'PageUp', 'pageup': 'PageUp',
  'del': 'Delete', 'delete': 'Delete',
  'end': 'End',
  'pgdn': 'PageDown', 'pagedown': 'PageDown',
  '→': 'ArrowRight', 'right': 'ArrowRight', 'arrowright': 'ArrowRight',
  '←': 'ArrowLeft', 'left': 'ArrowLeft', 'arrowleft': 'ArrowLeft',
  '↓': 'ArrowDown', 'down': 'ArrowDown', 'arrowdown': 'ArrowDown',
  '↑': 'ArrowUp', 'up': 'ArrowUp', 'arrowup': 'ArrowUp',
  'numlock': 'NumLock', 'num lock': 'NumLock',
  'p/': 'NumpadDivide', 'numpaddivide': 'NumpadDivide',
  'p*': 'NumpadMultiply', 'numpadmultiply': 'NumpadMultiply',
  'p-': 'NumpadSubtract', 'numpadsubtract': 'NumpadSubtract',
  'p+': 'NumpadAdd', 'numpadadd': 'NumpadAdd',
  'penter': 'NumpadEnter', 'numpadenter': 'NumpadEnter',
  'p.': 'NumpadDecimal', 'numpaddecimal': 'NumpadDecimal',
  'fn': 'Fn', 'fn0': 'Fn0', 'fn1': 'Fn1', 'fn2': 'Fn2', 'fn3': 'Fn3',
};

const EXTRA_KEYCODES = {
  '#~': 0x32,
  F13: 0x68, F14: 0x69, F15: 0x6a, F16: 0x6b,
  F17: 0x6c, F18: 0x6d, F19: 0x6e, F20: 0x6f,
  F21: 0x70, F22: 0x71, F23: 0x72, F24: 0x73,
  '音量+': 0x78, '音量-': 0x79, '静音': 0x77,
  '上一曲': 0x73, '下一曲': 0x72, '播放': 0x76, '计算器': 0x7c,
  '鼠标左键': 0xc0, '左键': 0xc0,
  '鼠标右键': 0xc1, '右键': 0xc1,
  '鼠标中键': 0xc2, '中键': 0xc2,
  '前进': 0xc3, '后退': 0xc4,
  '滚轮上': 0xc9, '滚轮下': 0xca,
};

const HID_KEYCODES_LOWER = Object.fromEntries(
  Object.entries(HID_KEYCODES).map(([k, v]) => [k.toLowerCase(), v])
);

const EXTRA_KEYCODES_LOWER = Object.fromEntries(
  Object.entries(EXTRA_KEYCODES).map(([k, v]) => [k.toLowerCase(), v])
);

/**
 * 将任意按键标识或标签归一化为标准布局 keyId（如 'A' -> 'KeyA', '1' -> 'Digit1', 'Space' -> 'Space',
 * 并自动纠正历史遗留的错误前缀如 'KeySpace' -> 'Space', 'Key1' -> 'Digit1', 'Key←' -> 'ArrowLeft'）。
 */
export function normalizeSocdKeyId(keyRef) {
  if (keyRef === undefined || keyRef === null) return null;
  let raw = String(keyRef).trim();
  if (!raw) return null;

  // 修复错误拼接的 `Key...` 前缀（仅当去掉 `Key` 后不是单个 A-Z 字母时）
  if (raw.startsWith('Key') && raw.length > 3) {
    const tail = raw.slice(3);
    if (!/^[A-Za-z]$/.test(tail)) {
      raw = tail;
    }
  }

  // 单字母 A-Z
  if (/^[A-Za-z]$/.test(raw)) {
    return `Key${raw.toUpperCase()}`;
  }
  // 单数字 0-9
  if (/^[0-9]$/.test(raw)) {
    return `Digit${raw}`;
  }
  // 已是标准 KeyX / DigitX
  if (/^key[a-z]$/i.test(raw)) {
    return `Key${raw.slice(3).toUpperCase()}`;
  }
  if (/^digit[0-9]$/i.test(raw)) {
    return `Digit${raw.slice(5)}`;
  }

  // 小键盘 P0-P9
  if (/^p[0-9]$/i.test(raw)) {
    return `Numpad${raw.slice(1)}`;
  }

  // F1-F24
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(raw)) {
    return raw.toUpperCase();
  }

  const lower = raw.toLowerCase();
  if (LABEL_TO_KEY_ID[lower]) {
    return LABEL_TO_KEY_ID[lower];
  }

  // 若直接命中 HID_KEYCODES 的标准键名，保留规范大小写
  for (const k of Object.keys(HID_KEYCODES)) {
    if (k.toLowerCase() === lower) {
      return k;
    }
  }

  return raw;
}

/**
 * 解析按键对应的真实 HID Usage Keycode（返回正整数；仅当完全无法识别时返回 0）。
 */
export function resolveSocdKeycode(keyRef, layoutKey = null) {
  if (typeof keyRef === 'number' && Number.isFinite(keyRef) && keyRef > 0) {
    return Math.round(keyRef);
  }

  const tryLookup = (candidate) => {
    if (candidate === undefined || candidate === null) return 0;
    const str = String(candidate).trim();
    if (!str) return 0;
    if (HID_KEYCODES[str] !== undefined) return Number(HID_KEYCODES[str]) || 0;
    if (EXTRA_KEYCODES[str] !== undefined) return Number(EXTRA_KEYCODES[str]) || 0;
    const lower = str.toLowerCase();
    if (HID_KEYCODES_LOWER[lower] !== undefined) return Number(HID_KEYCODES_LOWER[lower]) || 0;
    if (EXTRA_KEYCODES_LOWER[lower] !== undefined) return Number(EXTRA_KEYCODES_LOWER[lower]) || 0;
    const normalized = normalizeSocdKeyId(str);
    if (normalized) {
      if (HID_KEYCODES[normalized] !== undefined) return Number(HID_KEYCODES[normalized]) || 0;
      const normLower = normalized.toLowerCase();
      if (HID_KEYCODES_LOWER[normLower] !== undefined) return Number(HID_KEYCODES_LOWER[normLower]) || 0;
    }
    return 0;
  };

  const fromRef = tryLookup(keyRef);
  if (fromRef > 0) return fromRef;

  if (layoutKey && typeof layoutKey === 'object') {
    const lkCode = Number(layoutKey.keycode ?? layoutKey.kc ?? layoutKey.hidCode ?? 0);
    if (Number.isFinite(lkCode) && lkCode > 0) return Math.round(lkCode);
    const fromId = tryLookup(layoutKey.id);
    if (fromId > 0) return fromId;
    const fromLabel = tryLookup(layoutKey.label);
    if (fromLabel > 0) return fromLabel;
  }

  return 0;
}

/**
 * 构建下发给 keyboardService.setSocdBinding 的完整 SOCD 负载。
 * 保留调用方指定的 mode（默认 0=后覆盖）与 delay（默认 0），并解析真实 HID keycode。
 */
export function buildSocdBindingPayload({
  keyA,
  keyB,
  coordA,
  coordB,
  layoutKeyA = null,
  layoutKeyB = null,
  mode = 0,
  delay = 0,
  kcs = null,
}) {
  const explicitKcA = Array.isArray(kcs) && Number(kcs[0]) > 0 ? Math.round(Number(kcs[0])) : 0;
  const explicitKcB = Array.isArray(kcs) && Number(kcs[1]) > 0 ? Math.round(Number(kcs[1])) : 0;

  const kcA = explicitKcA || resolveSocdKeycode(keyA, layoutKeyA);
  const kcB = explicitKcB || resolveSocdKeycode(keyB, layoutKeyB);

  const safeMode = Number.isFinite(Number(mode)) ? Number(mode) : 0;
  const safeDelay = Number.isFinite(Number(delay)) ? Math.max(0, Number(delay)) : 0;

  return {
    row: Number(coordA?.row ?? 0),
    col: Number(coordA?.col ?? 0),
    row2: Number(coordB?.row ?? 0),
    col2: Number(coordB?.col ?? 0),
    mode: safeMode,
    delay: safeDelay,
    kcs: [kcA, kcB],
  };
}
