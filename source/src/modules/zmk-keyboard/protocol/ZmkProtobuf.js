/**
 * ZMK Studio Minimal Protobuf v3 Wire Codec (pure JS, zero dependencies)
 *
 * Wire tags and field types verified against `@zmkfirmware/zmk-studio-ts-client@0.0.18`:
 * - zmk.studio.Request (request_id=1, core=3, behaviors=4, keymap=5)
 * - zmk.studio.Response (request_response=1, notification=2)
 * - zmk.studio.RequestResponse (request_id=1, meta=2, core=3, behaviors=4, keymap=5)
 * - zmk.studio.Notification (core=2, keymap=5)
 * - zmk.core.Request (get_device_info=1, get_lock_state=2)
 * - zmk.core.Response (get_device_info=1, get_lock_state=2)
 * - zmk.core.Notification (lock_state_changed=1)
 * - zmk.behaviors.Request (list_all_behaviors=1, get_behavior_details=2)
 * - zmk.behaviors.Response (list_all_behaviors=1, get_behavior_details=2)
 * - zmk.keymap.Request (get_keymap=1, set_layer_binding=2, check_unsaved_changes=3,
 *     save_changes=4, discard_changes=5, get_physical_layouts=6,
 *     set_active_physical_layout=7, set_layer_props=12)
 * - zmk.keymap.Response (same tags as Request)
 * - zmk.keymap.Notification (unsaved_changes_status_changed=1)
 *
 * Note: BehaviorBinding.behavior_id and all KeyPhysicalAttrs fields use ZigZag sint32.
 * Privacy guarantee: raw serial_number bytes are strictly redacted during decode.
 */

export const ZMK_LOCK_STATE = Object.freeze({
  LOCKED: 0,
  UNLOCKED: 1,
});

export const ZMK_META_ERROR = Object.freeze({
  GENERIC: 0,
  MSG_NOT_SUPPORTED: 1,
  MSG_FAILED_TO_DECODE: 2,
  MSG_NOT_ALLOWED_WHILE_LOCKED: 3,
});

export const ZMK_SET_BINDING_RESULT = Object.freeze({
  OK: 0,
  INVALID_LOCATION: 1,
  INVALID_BEHAVIOR: 2,
  INVALID_PARAMETERS: 3,
});

export const ZMK_SAVE_CHANGES_ERROR = Object.freeze({
  OK: 0,
  GENERIC: 1,
  NOT_SUPPORTED: 2,
  NO_SPACE: 3,
});

export const ZMK_SET_LAYER_PROPS_RESULT = Object.freeze({
  OK: 0,
  ERR_GENERIC: 1,
  ERR_INVALID_ID: 2,
});

const META_ERROR_LABELS = Object.freeze({
  [ZMK_META_ERROR.GENERIC]: '通用协议错误',
  [ZMK_META_ERROR.MSG_NOT_SUPPORTED]: '当前固件不支持该指令',
  [ZMK_META_ERROR.MSG_FAILED_TO_DECODE]: '指令解码失败',
  [ZMK_META_ERROR.MSG_NOT_ALLOWED_WHILE_LOCKED]: '设备处于锁定状态，请先按下 &studio_unlock 解锁',
});

const SET_BINDING_RESULT_LABELS = Object.freeze({
  [ZMK_SET_BINDING_RESULT.OK]: '写入成功',
  [ZMK_SET_BINDING_RESULT.INVALID_LOCATION]: '无效的图层或按键位置',
  [ZMK_SET_BINDING_RESULT.INVALID_BEHAVIOR]: '固件不存在指定的 Behavior',
  [ZMK_SET_BINDING_RESULT.INVALID_PARAMETERS]: 'Behavior 参数超出有效范围',
});

const SAVE_CHANGES_ERROR_LABELS = Object.freeze({
  [ZMK_SAVE_CHANGES_ERROR.OK]: '保存成功',
  [ZMK_SAVE_CHANGES_ERROR.GENERIC]: '固件保存失败',
  [ZMK_SAVE_CHANGES_ERROR.NOT_SUPPORTED]: '当前固件不支持持久化保存',
  [ZMK_SAVE_CHANGES_ERROR.NO_SPACE]: '板载存储空间不足',
});

const SET_LAYER_PROPS_RESULT_LABELS = Object.freeze({
  [ZMK_SET_LAYER_PROPS_RESULT.OK]: '图层属性更新成功',
  [ZMK_SET_LAYER_PROPS_RESULT.ERR_GENERIC]: '图层属性更新失败',
  [ZMK_SET_LAYER_PROPS_RESULT.ERR_INVALID_ID]: '无效的图层 ID',
});

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: false });

export function concatBytes(chunks) {
  let total = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    total += chunks[i].length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    out.set(chunks[i], offset);
    offset += chunks[i].length;
  }
  return out;
}

export function encodeVarint(value) {
  let n = BigInt(value);
  if (n < 0n) {
    n = BigInt.asUintN(64, n);
  }
  const out = [];
  while (n >= 0x80n) {
    out.push(Number((n & 0x7fn) | 0x80n));
    n >>= 7n;
  }
  out.push(Number(n));
  return Uint8Array.from(out);
}

export function decodeVarint(bytes, offset = 0) {
  let result = 0n;
  let shift = 0n;
  let pos = offset;

  while (pos < bytes.length) {
    const b = bytes[pos++];
    result |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return {
        value: result <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(result) : result,
        nextOffset: pos,
      };
    }
    shift += 7n;
    if (shift > 70n) {
      throw new RangeError('Protobuf varint overflow');
    }
  }
  throw new RangeError('Truncated Protobuf varint');
}

export function encodeSint32(value) {
  const v = Math.trunc(Number(value) || 0) | 0;
  return (((v << 1) ^ (v >> 31)) >>> 0);
}

export function decodeSint32(unsignedValue) {
  const v = Number(unsignedValue) >>> 0;
  return (v >>> 1) ^ -(v & 1);
}

export function decodePackedVarints(bytes) {
  const out = [];
  let pos = 0;
  while (pos < bytes.length) {
    const res = decodeVarint(bytes, pos);
    out.push(Number(res.value));
    pos = res.nextOffset;
  }
  return out;
}

export function encodeTag(fieldNumber, wireType) {
  return encodeVarint((fieldNumber << 3) | (wireType & 0x07));
}

export function encodeFieldVarint(fieldNumber, value) {
  return concatBytes([encodeTag(fieldNumber, 0), encodeVarint(value)]);
}

export function encodeFieldSint32(fieldNumber, value) {
  return encodeFieldVarint(fieldNumber, encodeSint32(value));
}

export function encodeFieldBytes(fieldNumber, rawBytes) {
  const payload = rawBytes instanceof Uint8Array ? rawBytes : Uint8Array.from(rawBytes || []);
  return concatBytes([encodeTag(fieldNumber, 2), encodeVarint(payload.length), payload]);
}

export function encodeFieldString(fieldNumber, str) {
  return encodeFieldBytes(fieldNumber, textEncoder.encode(String(str ?? '')));
}

export function decodeFields(rawBytes) {
  const bytes =
    rawBytes instanceof Uint8Array
      ? rawBytes
      : Uint8Array.from(Array.isArray(rawBytes) ? rawBytes : []);
  const fields = [];
  let pos = 0;

  while (pos < bytes.length) {
    const tagRes = decodeVarint(bytes, pos);
    pos = tagRes.nextOffset;
    const tagNum = Number(tagRes.value);
    const fieldNumber = tagNum >>> 3;
    const wireType = tagNum & 0x07;

    if (fieldNumber <= 0) {
      throw new RangeError('Invalid Protobuf field number 0');
    }

    if (wireType === 0) {
      const valRes = decodeVarint(bytes, pos);
      pos = valRes.nextOffset;
      fields.push({ fieldNumber, wireType, value: valRes.value });
    } else if (wireType === 1) {
      if (pos + 8 > bytes.length) throw new RangeError('Truncated 64-bit field');
      fields.push({ fieldNumber, wireType, value: bytes.subarray(pos, pos + 8) });
      pos += 8;
    } else if (wireType === 2) {
      const lenRes = decodeVarint(bytes, pos);
      pos = lenRes.nextOffset;
      const len = Number(lenRes.value);
      if (len < 0 || pos + len > bytes.length) throw new RangeError('Truncated length-delimited field');
      fields.push({ fieldNumber, wireType, value: bytes.subarray(pos, pos + len) });
      pos += len;
    } else if (wireType === 5) {
      if (pos + 4 > bytes.length) throw new RangeError('Truncated 32-bit field');
      fields.push({ fieldNumber, wireType, value: bytes.subarray(pos, pos + 4) });
      pos += 4;
    } else {
      throw new RangeError(`Unsupported Protobuf wireType ${wireType}`);
    }
  }
  return fields;
}

function lockStateEnumToLabel(val) {
  return Number(val) === ZMK_LOCK_STATE.UNLOCKED ? 'unlocked' : 'locked';
}

function encodeBehaviorBinding(binding = {}) {
  const parts = [];
  const behaviorId = Math.trunc(Number(binding.behaviorId) || 0);
  const param1 = (Number(binding.param1) || 0) >>> 0;
  const param2 = (Number(binding.param2) || 0) >>> 0;
  if (behaviorId !== 0) parts.push(encodeFieldSint32(1, behaviorId));
  if (param1 !== 0) parts.push(encodeFieldVarint(2, param1));
  if (param2 !== 0) parts.push(encodeFieldVarint(3, param2));
  return concatBytes(parts);
}

function decodeBehaviorBinding(bytes) {
  const fields = decodeFields(bytes);
  let behaviorId = 0;
  let param1 = 0;
  let param2 = 0;
  for (const f of fields) {
    if (f.fieldNumber === 1 && f.wireType === 0) behaviorId = decodeSint32(f.value);
    else if (f.fieldNumber === 2 && f.wireType === 0) param1 = Number(f.value) >>> 0;
    else if (f.fieldNumber === 3 && f.wireType === 0) param2 = Number(f.value) >>> 0;
  }
  return { behaviorId, param1, param2 };
}

function encodeLayer(layer = {}) {
  const parts = [];
  const id = Math.trunc(Number(layer.id) || 0);
  if (id !== 0) parts.push(encodeFieldVarint(1, id));
  if (layer.name) parts.push(encodeFieldString(2, layer.name));
  const bindings = Array.isArray(layer.bindings) ? layer.bindings : [];
  for (const b of bindings) {
    parts.push(encodeFieldBytes(3, encodeBehaviorBinding(b)));
  }
  return concatBytes(parts);
}

function decodeLayer(bytes) {
  const fields = decodeFields(bytes);
  let id = 0;
  let name = '';
  const bindings = [];
  for (const f of fields) {
    if (f.fieldNumber === 1 && f.wireType === 0) id = Number(f.value);
    else if (f.fieldNumber === 2 && f.wireType === 2) name = textDecoder.decode(f.value);
    else if (f.fieldNumber === 3 && f.wireType === 2) bindings.push(decodeBehaviorBinding(f.value));
  }
  return { id, name, bindings };
}

function encodeKeymap(keymap = {}) {
  const parts = [];
  const layers = Array.isArray(keymap.layers) ? keymap.layers : [];
  for (const layer of layers) {
    parts.push(encodeFieldBytes(1, encodeLayer(layer)));
  }
  const availableLayers = Math.trunc(Number(keymap.availableLayers) || 0);
  const maxLayerNameLength = Math.trunc(Number(keymap.maxLayerNameLength) || 0);
  if (availableLayers !== 0) parts.push(encodeFieldVarint(2, availableLayers));
  if (maxLayerNameLength !== 0) parts.push(encodeFieldVarint(3, maxLayerNameLength));
  return concatBytes(parts);
}

function decodeKeymap(bytes) {
  const fields = decodeFields(bytes);
  const layers = [];
  let availableLayers = 0;
  let maxLayerNameLength = 0;
  for (const f of fields) {
    if (f.fieldNumber === 1 && f.wireType === 2) layers.push(decodeLayer(f.value));
    else if (f.fieldNumber === 2 && f.wireType === 0) availableLayers = Number(f.value);
    else if (f.fieldNumber === 3 && f.wireType === 0) maxLayerNameLength = Number(f.value);
  }
  return { layers, availableLayers, maxLayerNameLength };
}

function encodeKeyPhysicalAttrs(key = {}) {
  const parts = [];
  const fields = [
    [1, key.width],
    [2, key.height],
    [3, key.x],
    [4, key.y],
    [5, key.r],
    [6, key.rx],
    [7, key.ry],
  ];
  for (const [num, val] of fields) {
    const n = Math.trunc(Number(val) || 0);
    if (n !== 0) parts.push(encodeFieldSint32(num, n));
  }
  return concatBytes(parts);
}

function decodeKeyPhysicalAttrs(bytes) {
  const fields = decodeFields(bytes);
  const out = { width: 0, height: 0, x: 0, y: 0, r: 0, rx: 0, ry: 0 };
  for (const f of fields) {
    if (f.wireType !== 0) continue;
    const v = decodeSint32(f.value);
    if (f.fieldNumber === 1) out.width = v;
    else if (f.fieldNumber === 2) out.height = v;
    else if (f.fieldNumber === 3) out.x = v;
    else if (f.fieldNumber === 4) out.y = v;
    else if (f.fieldNumber === 5) out.r = v;
    else if (f.fieldNumber === 6) out.rx = v;
    else if (f.fieldNumber === 7) out.ry = v;
  }
  return out;
}

function encodePhysicalLayouts(pl = {}) {
  const parts = [];
  const activeLayoutIndex = Math.trunc(Number(pl.activeLayoutIndex) || 0);
  if (activeLayoutIndex !== 0) parts.push(encodeFieldVarint(1, activeLayoutIndex));
  const layouts = Array.isArray(pl.layouts) ? pl.layouts : [];
  for (const layout of layouts) {
    const layoutParts = [];
    if (layout.name) layoutParts.push(encodeFieldString(1, layout.name));
    const keys = Array.isArray(layout.keys) ? layout.keys : [];
    for (const k of keys) {
      layoutParts.push(encodeFieldBytes(2, encodeKeyPhysicalAttrs(k)));
    }
    parts.push(encodeFieldBytes(2, concatBytes(layoutParts)));
  }
  return concatBytes(parts);
}

function decodePhysicalLayouts(bytes) {
  const fields = decodeFields(bytes);
  let activeLayoutIndex = 0;
  const layouts = [];
  for (const f of fields) {
    if (f.fieldNumber === 1 && f.wireType === 0) {
      activeLayoutIndex = Number(f.value);
    } else if (f.fieldNumber === 2 && f.wireType === 2) {
      const inner = decodeFields(f.value);
      let name = '';
      const keys = [];
      for (const lf of inner) {
        if (lf.fieldNumber === 1 && lf.wireType === 2) name = textDecoder.decode(lf.value);
        else if (lf.fieldNumber === 2 && lf.wireType === 2) keys.push(decodeKeyPhysicalAttrs(lf.value));
      }
      layouts.push({ name, keys });
    }
  }
  return { activeLayoutIndex, layouts };
}

function encodeBehaviorParamDesc(desc = {}) {
  const parts = [];
  if (desc.name) parts.push(encodeFieldString(1, desc.name));
  if (desc.nil !== undefined) {
    parts.push(encodeFieldBytes(2, new Uint8Array(0)));
  } else if (desc.constant !== undefined) {
    parts.push(encodeFieldVarint(3, Number(desc.constant) >>> 0));
  } else if (desc.range) {
    const rp = [];
    const min = Math.trunc(Number(desc.range.min) || 0);
    const max = Math.trunc(Number(desc.range.max) || 0);
    if (min !== 0) rp.push(encodeFieldVarint(1, min));
    if (max !== 0) rp.push(encodeFieldVarint(2, max));
    parts.push(encodeFieldBytes(4, concatBytes(rp)));
  } else if (desc.hidUsage) {
    const hp = [];
    const kMax = (Number(desc.hidUsage.keyboardMax) || 0) >>> 0;
    const cMax = (Number(desc.hidUsage.consumerMax) || 0) >>> 0;
    if (kMax !== 0) hp.push(encodeFieldVarint(1, kMax));
    if (cMax !== 0) hp.push(encodeFieldVarint(2, cMax));
    parts.push(encodeFieldBytes(5, concatBytes(hp)));
  } else if (desc.layerId !== undefined) {
    parts.push(encodeFieldBytes(6, new Uint8Array(0)));
  }
  return concatBytes(parts);
}

function decodeBehaviorParamDesc(bytes) {
  const fields = decodeFields(bytes);
  const out = { name: '' };
  for (const f of fields) {
    if (f.fieldNumber === 1 && f.wireType === 2) {
      out.name = textDecoder.decode(f.value);
    } else if (f.fieldNumber === 2 && f.wireType === 2) {
      out.nil = {};
    } else if (f.fieldNumber === 3 && f.wireType === 0) {
      out.constant = Number(f.value) >>> 0;
    } else if (f.fieldNumber === 4 && f.wireType === 2) {
      const rf = decodeFields(f.value);
      let min = 0;
      let max = 0;
      for (const r of rf) {
        if (r.fieldNumber === 1 && r.wireType === 0) min = Number(r.value) | 0;
        else if (r.fieldNumber === 2 && r.wireType === 0) max = Number(r.value) | 0;
      }
      out.range = { min, max };
    } else if (f.fieldNumber === 5 && f.wireType === 2) {
      const hf = decodeFields(f.value);
      let keyboardMax = 0;
      let consumerMax = 0;
      for (const h of hf) {
        if (h.fieldNumber === 1 && h.wireType === 0) keyboardMax = Number(h.value) >>> 0;
        else if (h.fieldNumber === 2 && h.wireType === 0) consumerMax = Number(h.value) >>> 0;
      }
      out.hidUsage = { keyboardMax, consumerMax };
    } else if (f.fieldNumber === 6 && f.wireType === 2) {
      out.layerId = {};
    }
  }
  return out;
}

function encodeBehaviorDetails(details = {}) {
  const parts = [];
  const id = (Number(details.id) || 0) >>> 0;
  if (id !== 0) parts.push(encodeFieldVarint(1, id));
  if (details.displayName) parts.push(encodeFieldString(2, details.displayName));
  const metadata = Array.isArray(details.metadata) ? details.metadata : [];
  for (const m of metadata) {
    const mp = [];
    for (const p1 of m.param1 || []) mp.push(encodeFieldBytes(1, encodeBehaviorParamDesc(p1)));
    for (const p2 of m.param2 || []) mp.push(encodeFieldBytes(2, encodeBehaviorParamDesc(p2)));
    parts.push(encodeFieldBytes(3, concatBytes(mp)));
  }
  return concatBytes(parts);
}

function decodeBehaviorDetails(bytes) {
  const fields = decodeFields(bytes);
  let id = 0;
  let displayName = '';
  const metadata = [];
  for (const f of fields) {
    if (f.fieldNumber === 1 && f.wireType === 0) {
      id = Number(f.value) >>> 0;
    } else if (f.fieldNumber === 2 && f.wireType === 2) {
      displayName = textDecoder.decode(f.value);
    } else if (f.fieldNumber === 3 && f.wireType === 2) {
      const mf = decodeFields(f.value);
      const param1 = [];
      const param2 = [];
      for (const m of mf) {
        if (m.fieldNumber === 1 && m.wireType === 2) param1.push(decodeBehaviorParamDesc(m.value));
        else if (m.fieldNumber === 2 && m.wireType === 2) param2.push(decodeBehaviorParamDesc(m.value));
      }
      metadata.push({ param1, param2 });
    }
  }
  return { id, displayName, metadata };
}

/**
 * Encode a `zmk.studio.Request` targeting the `zmk.core` subsystem.
 */
export function encodeStudioCoreRequest({ requestId, command }) {
  const reqId = Math.max(1, Math.trunc(Number(requestId) || 1));
  let corePayload;
  if (command === 'get_device_info') {
    corePayload = encodeFieldVarint(1, 1);
  } else if (command === 'get_lock_state') {
    corePayload = encodeFieldVarint(2, 1);
  } else {
    throw new Error(`Unsupported ZMK core command: ${String(command)}`);
  }

  return concatBytes([
    encodeFieldVarint(1, reqId),
    encodeFieldBytes(3, corePayload),
  ]);
}

/**
 * Encode a `zmk.studio.Request` targeting the `zmk.behaviors` subsystem.
 */
export function encodeStudioBehaviorsRequest({ requestId, command, behaviorId = 0 }) {
  const reqId = Math.max(1, Math.trunc(Number(requestId) || 1));
  let behaviorsPayload;
  if (command === 'list_all_behaviors') {
    behaviorsPayload = encodeFieldVarint(1, 1);
  } else if (command === 'get_behavior_details') {
    const id = (Number(behaviorId) || 0) >>> 0;
    const inner = id !== 0 ? encodeFieldVarint(1, id) : new Uint8Array(0);
    behaviorsPayload = encodeFieldBytes(2, inner);
  } else {
    throw new Error(`Unsupported ZMK behaviors command: ${String(command)}`);
  }

  return concatBytes([
    encodeFieldVarint(1, reqId),
    encodeFieldBytes(4, behaviorsPayload),
  ]);
}

/**
 * Encode a `zmk.studio.Request` targeting the `zmk.keymap` subsystem.
 */
export function encodeStudioKeymapRequest({
  requestId,
  command,
  layerId = 0,
  keyPosition = 0,
  binding = null,
  layoutIndex = 0,
  name = '',
}) {
  const reqId = Math.max(1, Math.trunc(Number(requestId) || 1));
  let keymapPayload;

  if (command === 'get_keymap') {
    keymapPayload = encodeFieldVarint(1, 1);
  } else if (command === 'set_layer_binding') {
    const innerParts = [];
    const lid = (Number(layerId) || 0) >>> 0;
    const kpos = Math.trunc(Number(keyPosition) || 0);
    if (lid !== 0) innerParts.push(encodeFieldVarint(1, lid));
    if (kpos !== 0) innerParts.push(encodeFieldVarint(2, kpos));
    innerParts.push(encodeFieldBytes(3, encodeBehaviorBinding(binding || {})));
    keymapPayload = encodeFieldBytes(2, concatBytes(innerParts));
  } else if (command === 'check_unsaved_changes') {
    keymapPayload = encodeFieldVarint(3, 1);
  } else if (command === 'save_changes') {
    keymapPayload = encodeFieldVarint(4, 1);
  } else if (command === 'discard_changes') {
    keymapPayload = encodeFieldVarint(5, 1);
  } else if (command === 'get_physical_layouts') {
    keymapPayload = encodeFieldVarint(6, 1);
  } else if (command === 'set_active_physical_layout') {
    keymapPayload = encodeFieldVarint(7, (Number(layoutIndex) || 0) >>> 0);
  } else if (command === 'set_layer_props') {
    const innerParts = [];
    const lid = (Number(layerId) || 0) >>> 0;
    if (lid !== 0) innerParts.push(encodeFieldVarint(1, lid));
    if (name) innerParts.push(encodeFieldString(2, name));
    keymapPayload = encodeFieldBytes(12, concatBytes(innerParts));
  } else {
    throw new Error(`Unsupported ZMK keymap command: ${String(command)}`);
  }

  return concatBytes([
    encodeFieldVarint(1, reqId),
    encodeFieldBytes(5, keymapPayload),
  ]);
}

/**
 * Decode a `zmk.studio.Request` payload (used by mock tests and loopback diagnostics).
 */
export function decodeStudioRequest(payloadBytes) {
  const fields = decodeFields(payloadBytes);
  const reqIdField = fields.find((f) => f.fieldNumber === 1 && f.wireType === 0);
  const requestId = reqIdField ? Number(reqIdField.value) : 0;

  const coreField = fields.find((f) => f.fieldNumber === 3 && f.wireType === 2);
  if (coreField) {
    const inner = decodeFields(coreField.value);
    if (inner.find((f) => f.fieldNumber === 1)) return { requestId, subsystem: 'core', command: 'get_device_info' };
    if (inner.find((f) => f.fieldNumber === 2)) return { requestId, subsystem: 'core', command: 'get_lock_state' };
  }

  const behaviorsField = fields.find((f) => f.fieldNumber === 4 && f.wireType === 2);
  if (behaviorsField) {
    const inner = decodeFields(behaviorsField.value);
    if (inner.find((f) => f.fieldNumber === 1)) {
      return { requestId, subsystem: 'behaviors', command: 'list_all_behaviors' };
    }
    const detailsField = inner.find((f) => f.fieldNumber === 2 && f.wireType === 2);
    if (detailsField) {
      const df = decodeFields(detailsField.value);
      const idField = df.find((f) => f.fieldNumber === 1 && f.wireType === 0);
      return {
        requestId,
        subsystem: 'behaviors',
        command: 'get_behavior_details',
        behaviorId: idField ? Number(idField.value) >>> 0 : 0,
      };
    }
  }

  const keymapField = fields.find((f) => f.fieldNumber === 5 && f.wireType === 2);
  if (keymapField) {
    const inner = decodeFields(keymapField.value);
    if (inner.find((f) => f.fieldNumber === 1)) return { requestId, subsystem: 'keymap', command: 'get_keymap' };
    const setBindingField = inner.find((f) => f.fieldNumber === 2 && f.wireType === 2);
    if (setBindingField) {
      const sf = decodeFields(setBindingField.value);
      const lid = sf.find((f) => f.fieldNumber === 1 && f.wireType === 0);
      const kpos = sf.find((f) => f.fieldNumber === 2 && f.wireType === 0);
      const bField = sf.find((f) => f.fieldNumber === 3 && f.wireType === 2);
      return {
        requestId,
        subsystem: 'keymap',
        command: 'set_layer_binding',
        layerId: lid ? Number(lid.value) >>> 0 : 0,
        keyPosition: kpos ? Number(kpos.value) | 0 : 0,
        binding: bField ? decodeBehaviorBinding(bField.value) : { behaviorId: 0, param1: 0, param2: 0 },
      };
    }
    if (inner.find((f) => f.fieldNumber === 3)) return { requestId, subsystem: 'keymap', command: 'check_unsaved_changes' };
    if (inner.find((f) => f.fieldNumber === 4)) return { requestId, subsystem: 'keymap', command: 'save_changes' };
    if (inner.find((f) => f.fieldNumber === 5)) return { requestId, subsystem: 'keymap', command: 'discard_changes' };
    if (inner.find((f) => f.fieldNumber === 6)) return { requestId, subsystem: 'keymap', command: 'get_physical_layouts' };
    const setLayout = inner.find((f) => f.fieldNumber === 7 && f.wireType === 0);
    if (setLayout) {
      return {
        requestId,
        subsystem: 'keymap',
        command: 'set_active_physical_layout',
        layoutIndex: Number(setLayout.value) >>> 0,
      };
    }
    const setProps = inner.find((f) => f.fieldNumber === 12 && f.wireType === 2);
    if (setProps) {
      const pf = decodeFields(setProps.value);
      const lid = pf.find((f) => f.fieldNumber === 1 && f.wireType === 0);
      const nameF = pf.find((f) => f.fieldNumber === 2 && f.wireType === 2);
      return {
        requestId,
        subsystem: 'keymap',
        command: 'set_layer_props',
        layerId: lid ? Number(lid.value) >>> 0 : 0,
        name: nameF ? textDecoder.decode(nameF.value) : '',
      };
    }
  }

  return { requestId, subsystem: 'unknown', command: 'unknown' };
}

/**
 * Decode a `zmk.studio.Response` payload.
 * Strictly strips raw `serial_number` bytes to prevent serial leakage.
 */
export function decodeStudioResponse(payloadBytes) {
  const topFields = decodeFields(payloadBytes);
  const reqRespField = topFields.find((f) => f.fieldNumber === 1 && f.wireType === 2);
  const notifField = topFields.find((f) => f.fieldNumber === 2 && f.wireType === 2);

  if (reqRespField) {
    const inner = decodeFields(reqRespField.value);
    const reqIdField = inner.find((f) => f.fieldNumber === 1 && f.wireType === 0);
    const metaField = inner.find((f) => f.fieldNumber === 2 && f.wireType === 2);
    const coreField = inner.find((f) => f.fieldNumber === 3 && f.wireType === 2);
    const behaviorsField = inner.find((f) => f.fieldNumber === 4 && f.wireType === 2);
    const keymapField = inner.find((f) => f.fieldNumber === 5 && f.wireType === 2);
    const requestId = reqIdField ? Number(reqIdField.value) : 0;

    if (metaField) {
      const metaInner = decodeFields(metaField.value);
      const errField = metaInner.find((f) => f.fieldNumber === 1 && f.wireType === 0);
      const code = errField ? Number(errField.value) : ZMK_META_ERROR.GENERIC;
      return {
        kind: 'request_response',
        requestId,
        subsystem: 'meta',
        metaError: {
          code,
          label: META_ERROR_LABELS[code] || `协议错误 (${code})`,
        },
      };
    }

    if (coreField) {
      const coreInner = decodeFields(coreField.value);
      const infoField = coreInner.find((f) => f.fieldNumber === 1 && f.wireType === 2);
      const lockField = coreInner.find((f) => f.fieldNumber === 2 && f.wireType === 0);

      if (infoField) {
        const infoInner = decodeFields(infoField.value);
        const nameField = infoInner.find((f) => f.fieldNumber === 1 && f.wireType === 2);
        const snField = infoInner.find((f) => f.fieldNumber === 2 && f.wireType === 2);
        const serialLength = snField ? snField.value.length : 0;
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'core',
          deviceInfo: {
            name: nameField ? textDecoder.decode(nameField.value).trim() : 'ZMK Keyboard',
            serialPresent: serialLength > 0,
            serialLength,
          },
        };
      }

      if (lockField) {
        const lockState = lockStateEnumToLabel(lockField.value);
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'core',
          lockState,
          unlocked: lockState === 'unlocked',
        };
      }
    }

    if (behaviorsField) {
      const bInner = decodeFields(behaviorsField.value);
      const listField = bInner.find((f) => f.fieldNumber === 1 && f.wireType === 2);
      const detailsField = bInner.find((f) => f.fieldNumber === 2 && f.wireType === 2);

      if (listField) {
        const lf = decodeFields(listField.value);
        const behaviors = [];
        for (const item of lf) {
          if (item.fieldNumber !== 1) continue;
          if (item.wireType === 2) {
            behaviors.push(...decodePackedVarints(item.value));
          } else if (item.wireType === 0) {
            behaviors.push(Number(item.value) >>> 0);
          }
        }
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'behaviors',
          command: 'list_all_behaviors',
          behaviors,
        };
      }

      if (detailsField) {
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'behaviors',
          command: 'get_behavior_details',
          behaviorDetails: decodeBehaviorDetails(detailsField.value),
        };
      }
    }

    if (keymapField) {
      const kInner = decodeFields(keymapField.value);
      const kmField = kInner.find((f) => f.fieldNumber === 1 && f.wireType === 2);
      const setBindingField = kInner.find((f) => f.fieldNumber === 2 && f.wireType === 0);
      const checkUnsavedField = kInner.find((f) => f.fieldNumber === 3 && f.wireType === 0);
      const saveChangesField = kInner.find((f) => f.fieldNumber === 4 && f.wireType === 2);
      const discardField = kInner.find((f) => f.fieldNumber === 5 && f.wireType === 0);
      const physLayoutsField = kInner.find((f) => f.fieldNumber === 6 && f.wireType === 2);
      const setActiveLayoutField = kInner.find((f) => f.fieldNumber === 7 && f.wireType === 2);
      const setLayerPropsField = kInner.find((f) => f.fieldNumber === 12 && f.wireType === 0);

      if (kmField) {
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'get_keymap',
          keymap: decodeKeymap(kmField.value),
        };
      }

      if (setBindingField) {
        const resultCode = Number(setBindingField.value) | 0;
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'set_layer_binding',
          resultCode,
          ok: resultCode === ZMK_SET_BINDING_RESULT.OK,
          resultLabel: SET_BINDING_RESULT_LABELS[resultCode] || `写入失败 (${resultCode})`,
        };
      }

      if (checkUnsavedField) {
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'check_unsaved_changes',
          hasUnsavedChanges: Boolean(Number(checkUnsavedField.value)),
        };
      }

      if (saveChangesField) {
        const sf = decodeFields(saveChangesField.value);
        const okField = sf.find((f) => f.fieldNumber === 1 && f.wireType === 0);
        const errField = sf.find((f) => f.fieldNumber === 2 && f.wireType === 0);
        const ok = okField ? Boolean(Number(okField.value)) : !errField;
        const errorCode = errField ? Number(errField.value) | 0 : ZMK_SAVE_CHANGES_ERROR.OK;
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'save_changes',
          ok: ok && !errField,
          errorCode,
          errorLabel: SAVE_CHANGES_ERROR_LABELS[errorCode] || `保存失败 (${errorCode})`,
        };
      }

      if (discardField) {
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'discard_changes',
          discarded: Boolean(Number(discardField.value)),
        };
      }

      if (physLayoutsField) {
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'get_physical_layouts',
          physicalLayouts: decodePhysicalLayouts(physLayoutsField.value),
        };
      }

      if (setActiveLayoutField) {
        const af = decodeFields(setActiveLayoutField.value);
        const okKm = af.find((f) => f.fieldNumber === 1 && f.wireType === 2);
        const errF = af.find((f) => f.fieldNumber === 2 && f.wireType === 0);
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'set_active_physical_layout',
          ok: Boolean(okKm && !errF),
          keymap: okKm ? decodeKeymap(okKm.value) : null,
          errorCode: errF ? Number(errF.value) | 0 : 0,
        };
      }

      if (setLayerPropsField) {
        const resultCode = Number(setLayerPropsField.value) | 0;
        return {
          kind: 'request_response',
          requestId,
          subsystem: 'keymap',
          command: 'set_layer_props',
          resultCode,
          ok: resultCode === ZMK_SET_LAYER_PROPS_RESULT.OK,
          resultLabel: SET_LAYER_PROPS_RESULT_LABELS[resultCode] || `图层属性更新失败 (${resultCode})`,
        };
      }
    }

    return {
      kind: 'request_response',
      requestId,
      subsystem: 'unknown',
    };
  }

  if (notifField) {
    const inner = decodeFields(notifField.value);
    const coreField = inner.find((f) => f.fieldNumber === 2 && f.wireType === 2);
    const keymapField = inner.find((f) => f.fieldNumber === 5 && f.wireType === 2);

    if (coreField) {
      const coreInner = decodeFields(coreField.value);
      const lockChanged = coreInner.find((f) => f.fieldNumber === 1 && f.wireType === 0);
      if (lockChanged) {
        const lockState = lockStateEnumToLabel(lockChanged.value);
        return {
          kind: 'notification',
          subsystem: 'core',
          event: 'lock_state_changed',
          lockState,
          unlocked: lockState === 'unlocked',
        };
      }
    }

    if (keymapField) {
      const kmInner = decodeFields(keymapField.value);
      const unsavedChanged = kmInner.find((f) => f.fieldNumber === 1 && f.wireType === 0);
      if (unsavedChanged) {
        return {
          kind: 'notification',
          subsystem: 'keymap',
          event: 'unsaved_changes_status_changed',
          hasUnsavedChanges: Boolean(Number(unsavedChanged.value)),
        };
      }
      return {
        kind: 'notification',
        subsystem: 'keymap',
        event: 'unknown',
      };
    }

    return {
      kind: 'notification',
      subsystem: 'unknown',
      event: 'unknown',
    };
  }

  return { kind: 'unknown' };
}

/**
 * Helper to synthesize valid `zmk.studio.Response` payloads for mock preview and unit tests.
 */
export function encodeStudioResponseForTest(spec = {}) {
  if (spec.kind === 'notification') {
    if (spec.event === 'unsaved_changes_status_changed' || spec.hasUnsavedChanges !== undefined) {
      const kmNotif = encodeFieldVarint(1, spec.hasUnsavedChanges ? 1 : 0);
      return encodeFieldBytes(2, encodeFieldBytes(5, kmNotif));
    }
    const coreNotif = encodeFieldVarint(
      1,
      spec.lockState === 'unlocked' || spec.lockState === ZMK_LOCK_STATE.UNLOCKED
        ? ZMK_LOCK_STATE.UNLOCKED
        : ZMK_LOCK_STATE.LOCKED
    );
    const notif = encodeFieldBytes(2, coreNotif);
    return encodeFieldBytes(2, notif);
  }

  const parts = [encodeFieldVarint(1, spec.requestId || 1)];

  if (spec.metaError !== undefined) {
    const metaPayload = encodeFieldVarint(1, Number(spec.metaError) || 0);
    parts.push(encodeFieldBytes(2, metaPayload));
  } else if (spec.deviceInfo) {
    const infoParts = [];
    if (spec.deviceInfo.name) infoParts.push(encodeFieldString(1, spec.deviceInfo.name));
    if (spec.deviceInfo.serialNumberBytes) {
      infoParts.push(encodeFieldBytes(2, spec.deviceInfo.serialNumberBytes));
    } else if (spec.deviceInfo.serialNumber) {
      infoParts.push(encodeFieldString(2, spec.deviceInfo.serialNumber));
    }
    const corePayload = encodeFieldBytes(1, concatBytes(infoParts));
    parts.push(encodeFieldBytes(3, corePayload));
  } else if (spec.lockState !== undefined) {
    const val =
      spec.lockState === 'unlocked' || spec.lockState === ZMK_LOCK_STATE.UNLOCKED
        ? ZMK_LOCK_STATE.UNLOCKED
        : ZMK_LOCK_STATE.LOCKED;
    const corePayload = encodeFieldVarint(2, val);
    parts.push(encodeFieldBytes(3, corePayload));
  } else if (spec.listAllBehaviors !== undefined) {
    const ids = Array.isArray(spec.listAllBehaviors) ? spec.listAllBehaviors : [];
    const listPayload = spec.unpacked
      ? concatBytes(ids.map((id) => encodeFieldVarint(1, id)))
      : encodeFieldBytes(1, concatBytes(ids.map((id) => encodeVarint(id))));
    parts.push(encodeFieldBytes(4, encodeFieldBytes(1, listPayload)));
  } else if (spec.behaviorDetails) {
    parts.push(encodeFieldBytes(4, encodeFieldBytes(2, encodeBehaviorDetails(spec.behaviorDetails))));
  } else if (spec.keymap) {
    parts.push(encodeFieldBytes(5, encodeFieldBytes(1, encodeKeymap(spec.keymap))));
  } else if (spec.setLayerBinding !== undefined) {
    parts.push(encodeFieldBytes(5, encodeFieldVarint(2, Number(spec.setLayerBinding) || 0)));
  } else if (spec.checkUnsavedChanges !== undefined) {
    parts.push(encodeFieldBytes(5, encodeFieldVarint(3, spec.checkUnsavedChanges ? 1 : 0)));
  } else if (spec.saveChanges !== undefined) {
    const savePayload =
      typeof spec.saveChanges === 'object' && spec.saveChanges.err !== undefined
        ? encodeFieldVarint(2, Number(spec.saveChanges.err) || 0)
        : encodeFieldVarint(1, spec.saveChanges === false ? 0 : 1);
    parts.push(encodeFieldBytes(5, encodeFieldBytes(4, savePayload)));
  } else if (spec.discardChanges !== undefined) {
    parts.push(encodeFieldBytes(5, encodeFieldVarint(5, spec.discardChanges ? 1 : 0)));
  } else if (spec.physicalLayouts) {
    parts.push(encodeFieldBytes(5, encodeFieldBytes(6, encodePhysicalLayouts(spec.physicalLayouts))));
  } else if (spec.setLayerProps !== undefined) {
    parts.push(encodeFieldBytes(5, encodeFieldVarint(12, Number(spec.setLayerProps) || 0)));
  }

  return encodeFieldBytes(1, concatBytes(parts));
}
