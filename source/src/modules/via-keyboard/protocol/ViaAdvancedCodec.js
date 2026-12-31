/**
 * VIA Dynamic Macro Buffer (0x0E/0x0F) & Vial Dynamic Entry (0xFE 0x0D) Codec
 *
 * Pure JavaScript, zero dependencies, zero native binaries.
 * Strictly free of emojis and banned global UI functions.
 */

export const VIA_MACRO_BYTECODE = Object.freeze({
  PREFIX: 0x01,
  TAP: 0x01,
  DOWN: 0x02,
  UP: 0x03,
  DELAY: 0x04,
  TAP_EXT: 0x05,
  DOWN_EXT: 0x06,
  UP_EXT: 0x07,
});

export const VIAL_DYNAMIC_OP = Object.freeze({
  GET_NUMBER_OF_ENTRIES: 0x00,
  TAP_DANCE_GET: 0x01,
  TAP_DANCE_SET: 0x02,
  COMBO_GET: 0x03,
  COMBO_SET: 0x04,
  KEY_OVERRIDE_GET: 0x05,
  KEY_OVERRIDE_SET: 0x06,
  ALT_REPEAT_KEY_GET: 0x07,
  ALT_REPEAT_KEY_SET: 0x08,
});

export const VIAL_MOD_BITS = Object.freeze([
  Object.freeze({ bit: 0x01, label: 'LCtl' }),
  Object.freeze({ bit: 0x02, label: 'LSft' }),
  Object.freeze({ bit: 0x04, label: 'LAlt' }),
  Object.freeze({ bit: 0x08, label: 'LGui' }),
  Object.freeze({ bit: 0x10, label: 'RCtl' }),
  Object.freeze({ bit: 0x20, label: 'RSft' }),
  Object.freeze({ bit: 0x40, label: 'RAlt' }),
  Object.freeze({ bit: 0x80, label: 'RGui' }),
]);

export const VIAL_KEY_OVERRIDE_OPTION = Object.freeze({
  ACTIVATION_TRIGGER_DOWN: 0x01,
  ACTIVATION_REQUIRED_MOD_DOWN: 0x02,
  ACTIVATION_NEGATIVE_MOD_UP: 0x04,
  ONE_MOD: 0x08,
  NO_REREGISTER_TRIGGER: 0x10,
  NO_UNREGISTER_ON_OTHER_KEY_DOWN: 0x20,
  ENABLED: 0x80,
});

export const VIAL_ALT_REPEAT_OPTION = Object.freeze({
  DEFAULT_TO_THIS_ALT_KEY: 0x01,
  BIDIRECTIONAL: 0x02,
  IGNORE_MOD_HANDEDNESS: 0x04,
  ENABLED: 0x08,
});

export const VIAL_PREFIX_BYTE = 0xfe;
export const VIAL_DYNAMIC_ENTRY_CMD = 0x0d;

function readU16LE(bytes, offset) {
  return ((bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8)) & 0xffff;
}

function writeU16LE(value) {
  const v = Number(value) & 0xffff;
  return [v & 0xff, (v >> 8) & 0xff];
}

/**
 * Decode a raw VIA/Vial macro EEPROM buffer into `macroCount` action lists.
 * Macros are separated by 0x00 bytes. Delays follow Vial's NUL-free encoding:
 *   ms = (d1 - 1) + (d2 - 1) * 255
 */
export function decodeViaMacroBuffer(rawBytes, macroCount = 16) {
  const bytes =
    rawBytes instanceof Uint8Array
      ? rawBytes
      : Uint8Array.from(Array.isArray(rawBytes) ? rawBytes : []);
  const count = Math.max(0, Math.min(64, Math.trunc(Number(macroCount) || 0)));
  const macros = Array.from({ length: count }, () => []);

  let macroIdx = 0;
  let pos = 0;
  let textBuf = '';

  const flushText = () => {
    if (textBuf.length > 0 && macroIdx < count) {
      macros[macroIdx].push({ type: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (pos < bytes.length && macroIdx < count) {
    const b = bytes[pos];
    if (b === 0x00) {
      flushText();
      macroIdx += 1;
      pos += 1;
      continue;
    }

    if (b === VIA_MACRO_BYTECODE.PREFIX && pos + 1 < bytes.length) {
      flushText();
      const op = bytes[pos + 1];
      if (
        (op === VIA_MACRO_BYTECODE.TAP ||
          op === VIA_MACRO_BYTECODE.DOWN ||
          op === VIA_MACRO_BYTECODE.UP) &&
        pos + 2 < bytes.length
      ) {
        const keycode = bytes[pos + 2] & 0xff;
        const type =
          op === VIA_MACRO_BYTECODE.TAP
            ? 'tap'
            : op === VIA_MACRO_BYTECODE.DOWN
              ? 'down'
              : 'up';
        macros[macroIdx].push({ type, keycode });
        pos += 3;
        continue;
      }

      if (op === VIA_MACRO_BYTECODE.DELAY && pos + 3 < bytes.length) {
        const d1 = bytes[pos + 2];
        const d2 = bytes[pos + 3];
        const ms = Math.max(0, (Math.max(1, d1) - 1) + (Math.max(1, d2) - 1) * 255);
        macros[macroIdx].push({ type: 'delay', ms });
        pos += 4;
        continue;
      }

      if (
        (op === VIA_MACRO_BYTECODE.TAP_EXT ||
          op === VIA_MACRO_BYTECODE.DOWN_EXT ||
          op === VIA_MACRO_BYTECODE.UP_EXT) &&
        pos + 3 < bytes.length
      ) {
        const keycode = readU16LE(bytes, pos + 2);
        const type =
          op === VIA_MACRO_BYTECODE.TAP_EXT
            ? 'tap'
            : op === VIA_MACRO_BYTECODE.DOWN_EXT
              ? 'down'
              : 'up';
        macros[macroIdx].push({ type, keycode });
        pos += 4;
        continue;
      }

      // Malformed/truncated prefix sequence: advance past prefix
      pos += 1;
      continue;
    }

    if (b >= 0x20 && b <= 0x7e) {
      textBuf += String.fromCharCode(b);
    }
    pos += 1;
  }

  flushText();
  return macros;
}

/**
 * Encode `macrosList` into a fixed-size `bufferSize` Uint8Array.
 * Returns `{ overflow, usedBytes, bufferSize, buffer }`.
 */
export function encodeViaMacroBuffer(macrosList, macroCount = 16, bufferSize = 512) {
  const count = Math.max(0, Math.min(64, Math.trunc(Number(macroCount) || 0)));
  const maxBytes = Math.max(0, Math.trunc(Number(bufferSize) || 0));
  const list = Array.isArray(macrosList) ? macrosList : [];
  const out = [];

  for (let i = 0; i < count; i += 1) {
    const actions = Array.isArray(list[i]) ? list[i] : [];
    for (const action of actions) {
      if (!action || typeof action !== 'object') continue;
      if (action.type === 'text') {
        const str = String(action.value ?? '');
        for (let c = 0; c < str.length; c += 1) {
          const code = str.charCodeAt(c);
          if (code >= 0x20 && code <= 0x7e) {
            out.push(code);
          }
        }
      } else if (action.type === 'tap' || action.type === 'down' || action.type === 'up') {
        const kc = Number(action.keycode) & 0xffff;
        if (kc === 0) continue;
        if (kc <= 0xff) {
          const op =
            action.type === 'tap'
              ? VIA_MACRO_BYTECODE.TAP
              : action.type === 'down'
                ? VIA_MACRO_BYTECODE.DOWN
                : VIA_MACRO_BYTECODE.UP;
          out.push(VIA_MACRO_BYTECODE.PREFIX, op, kc);
        } else {
          const opExt =
            action.type === 'tap'
              ? VIA_MACRO_BYTECODE.TAP_EXT
              : action.type === 'down'
                ? VIA_MACRO_BYTECODE.DOWN_EXT
                : VIA_MACRO_BYTECODE.UP_EXT;
          out.push(VIA_MACRO_BYTECODE.PREFIX, opExt, kc & 0xff, (kc >> 8) & 0xff);
        }
      } else if (action.type === 'delay') {
        const ms = Math.max(0, Math.min(65024, Math.round(Number(action.ms) || 0)));
        const d1 = (ms % 255) + 1;
        const d2 = Math.floor(ms / 255) + 1;
        out.push(VIA_MACRO_BYTECODE.PREFIX, VIA_MACRO_BYTECODE.DELAY, d1, d2);
      }
    }
    out.push(0x00);
  }

  const usedBytes = out.length;
  if (usedBytes > maxBytes) {
    return {
      overflow: true,
      usedBytes,
      bufferSize: maxBytes,
      buffer: null,
    };
  }

  const buffer = new Uint8Array(maxBytes);
  buffer.set(out, 0);
  return {
    overflow: false,
    usedBytes,
    bufferSize: maxBytes,
    buffer,
  };
}

export function parseVialDynamicEntryCounts(pkt) {
  const bytes = pkt instanceof Uint8Array ? pkt : Uint8Array.from(Array.isArray(pkt) ? pkt : []);
  const featureFlags = bytes.length >= 32 ? bytes[31] : 0;
  return {
    tapDanceCount: bytes[0] ?? 0,
    comboCount: bytes[1] ?? 0,
    keyOverrideCount: bytes[2] ?? 0,
    altRepeatKeyCount: bytes[3] ?? 0,
    capsWordSupported: Boolean(featureFlags & 0x01),
    layerLockSupported: Boolean(featureFlags & 0x02),
  };
}

export function parseVialTapDanceEntry(pkt, index = 0) {
  const bytes = pkt instanceof Uint8Array ? pkt : Uint8Array.from(Array.isArray(pkt) ? pkt : []);
  if (bytes.length < 11) {
    throw new Error('Vial Tap Dance 响应长度不足');
  }
  if (bytes[0] !== 0) {
    throw new Error(`Vial Tap Dance 读取失败 (状态码 ${bytes[0]})`);
  }
  return {
    index: Number(index) || 0,
    onTap: readU16LE(bytes, 1),
    onHold: readU16LE(bytes, 3),
    onDoubleTap: readU16LE(bytes, 5),
    onTapHold: readU16LE(bytes, 7),
    tappingTerm: readU16LE(bytes, 9),
  };
}

export function encodeVialTapDancePayload(index, entry = {}) {
  const tappingTerm = Math.max(0, Math.min(2000, Math.round(Number(entry.tappingTerm) || 200)));
  return [
    VIAL_PREFIX_BYTE,
    VIAL_DYNAMIC_ENTRY_CMD,
    VIAL_DYNAMIC_OP.TAP_DANCE_SET,
    Number(index) & 0xff,
    ...writeU16LE(entry.onTap ?? 0),
    ...writeU16LE(entry.onHold ?? 0),
    ...writeU16LE(entry.onDoubleTap ?? 0),
    ...writeU16LE(entry.onTapHold ?? 0),
    ...writeU16LE(tappingTerm),
  ];
}

export function parseVialComboEntry(pkt, index = 0) {
  const bytes = pkt instanceof Uint8Array ? pkt : Uint8Array.from(Array.isArray(pkt) ? pkt : []);
  if (bytes.length < 11) {
    throw new Error('Vial Combo 响应长度不足');
  }
  if (bytes[0] !== 0) {
    throw new Error(`Vial Combo 读取失败 (状态码 ${bytes[0]})`);
  }
  return {
    index: Number(index) || 0,
    keys: [
      readU16LE(bytes, 1),
      readU16LE(bytes, 3),
      readU16LE(bytes, 5),
      readU16LE(bytes, 7),
    ],
    output: readU16LE(bytes, 9),
  };
}

export function encodeVialComboPayload(index, entry = {}) {
  const keys = Array.isArray(entry.keys) ? entry.keys : [];
  return [
    VIAL_PREFIX_BYTE,
    VIAL_DYNAMIC_ENTRY_CMD,
    VIAL_DYNAMIC_OP.COMBO_SET,
    Number(index) & 0xff,
    ...writeU16LE(keys[0] ?? 0),
    ...writeU16LE(keys[1] ?? 0),
    ...writeU16LE(keys[2] ?? 0),
    ...writeU16LE(keys[3] ?? 0),
    ...writeU16LE(entry.output ?? 0),
  ];
}

export function parseVialKeyOverrideEntry(pkt, index = 0) {
  const bytes = pkt instanceof Uint8Array ? pkt : Uint8Array.from(Array.isArray(pkt) ? pkt : []);
  if (bytes.length < 11) {
    throw new Error('Vial Key Override 响应长度不足');
  }
  if (bytes[0] !== 0) {
    throw new Error(`Vial Key Override 读取失败 (状态码 ${bytes[0]})`);
  }
  return {
    index: Number(index) || 0,
    trigger: readU16LE(bytes, 1),
    replacement: readU16LE(bytes, 3),
    layers: readU16LE(bytes, 5),
    triggerMods: bytes[7] & 0xff,
    negativeModMask: bytes[8] & 0xff,
    suppressedMods: bytes[9] & 0xff,
    options: bytes[10] & 0xff,
  };
}

export function encodeVialKeyOverridePayload(index, entry = {}) {
  return [
    VIAL_PREFIX_BYTE,
    VIAL_DYNAMIC_ENTRY_CMD,
    VIAL_DYNAMIC_OP.KEY_OVERRIDE_SET,
    Number(index) & 0xff,
    ...writeU16LE(entry.trigger ?? 0),
    ...writeU16LE(entry.replacement ?? 0),
    ...writeU16LE(entry.layers ?? 0xffff),
    (Number(entry.triggerMods) || 0) & 0xff,
    (Number(entry.negativeModMask) || 0) & 0xff,
    (Number(entry.suppressedMods) || 0) & 0xff,
    (Number(entry.options) || 0) & 0xff,
  ];
}

export function parseVialAltRepeatKeyEntry(pkt, index = 0) {
  const bytes = pkt instanceof Uint8Array ? pkt : Uint8Array.from(Array.isArray(pkt) ? pkt : []);
  if (bytes.length < 7) {
    throw new Error('Vial Alt Repeat Key 响应长度不足');
  }
  if (bytes[0] !== 0) {
    throw new Error(`Vial Alt Repeat Key 读取失败 (状态码 ${bytes[0]})`);
  }
  return {
    index: Number(index) || 0,
    keycode: readU16LE(bytes, 1),
    altKeycode: readU16LE(bytes, 3),
    allowedMods: bytes[5] & 0xff,
    options: bytes[6] & 0xff,
  };
}

export function encodeVialAltRepeatKeyPayload(index, entry = {}) {
  return [
    VIAL_PREFIX_BYTE,
    VIAL_DYNAMIC_ENTRY_CMD,
    VIAL_DYNAMIC_OP.ALT_REPEAT_KEY_SET,
    Number(index) & 0xff,
    ...writeU16LE(entry.keycode ?? 0),
    ...writeU16LE(entry.altKeycode ?? 0),
    (Number(entry.allowedMods) || 0) & 0xff,
    (Number(entry.options) || 0) & 0xff,
  ];
}

export function createDemoViaAdvancedData(macroCount = 16, macroBufferSize = 512) {
  const safeMacroCount = Math.max(2, Math.min(32, Math.trunc(Number(macroCount) || 16)));
  const macros = Array.from({ length: safeMacroCount }, () => []);
  macros[0] = [
    { type: 'text', value: 'OpenFlux' },
    { type: 'tap', keycode: 0x0028 }, // Ent
  ];
  macros[1] = [
    { type: 'down', keycode: 0x00e0 }, // LCtl
    { type: 'tap', keycode: 0x0006 }, // C
    { type: 'up', keycode: 0x00e0 }, // LCtl
    { type: 'delay', ms: 50 },
  ];

  const encoded = encodeViaMacroBuffer(macros, safeMacroCount, macroBufferSize);

  const tapDances = Array.from({ length: 8 }, (_, index) => ({
    index,
    onTap: 0,
    onHold: 0,
    onDoubleTap: 0,
    onTapHold: 0,
    tappingTerm: 200,
  }));
  tapDances[0] = {
    index: 0,
    onTap: 0x0029, // Esc
    onHold: 0x00e0, // LCtl
    onDoubleTap: 0x0039, // Caps
    onTapHold: 0x0000,
    tappingTerm: 200,
  };
  tapDances[1] = {
    index: 1,
    onTap: 0x002b, // Tab
    onHold: 0x5221, // MO(1)
    onDoubleTap: 0x0000,
    onTapHold: 0x0000,
    tappingTerm: 180,
  };

  const combos = Array.from({ length: 8 }, (_, index) => ({
    index,
    keys: [0, 0, 0, 0],
    output: 0,
  }));
  combos[0] = {
    index: 0,
    keys: [0x000d, 0x000e, 0, 0], // J + K -> Esc
    output: 0x0029,
  };
  combos[1] = {
    index: 1,
    keys: [0x0007, 0x0009, 0, 0], // D + F -> Ent
    output: 0x0028,
  };

  const keyOverrides = Array.from({ length: 4 }, (_, index) => ({
    index,
    trigger: 0,
    replacement: 0,
    layers: 0xffff,
    triggerMods: 0,
    negativeModMask: 0,
    suppressedMods: 0,
    options: 0x07,
  }));
  keyOverrides[0] = {
    index: 0,
    trigger: 0x002a, // Bksp
    replacement: 0x004c, // Del
    layers: 0xffff,
    triggerMods: 0x02, // LSft
    negativeModMask: 0x00,
    suppressedMods: 0x02, // LSft
    options: 0x87, // ENABLED | default activation flags
  };

  const altRepeatKeys = Array.from({ length: 4 }, (_, index) => ({
    index,
    keycode: 0,
    altKeycode: 0,
    allowedMods: 0,
    options: 0,
  }));
  altRepeatKeys[0] = {
    index: 0,
    keycode: 0x004f, // Right
    altKeycode: 0x0050, // Left
    allowedMods: 0x00,
    options: 0x0a, // ENABLED | BIDIRECTIONAL
  };

  return {
    macros,
    usedBytes: encoded.usedBytes,
    macroBufferSize,
    counts: {
      tapDanceCount: tapDances.length,
      comboCount: combos.length,
      keyOverrideCount: keyOverrides.length,
      altRepeatKeyCount: altRepeatKeys.length,
      capsWordSupported: true,
      layerLockSupported: true,
    },
    tapDances,
    combos,
    keyOverrides,
    altRepeatKeys,
  };
}
