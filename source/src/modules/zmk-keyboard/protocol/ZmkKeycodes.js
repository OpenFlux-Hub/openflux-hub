/**
 * ZMK HID Usage Keycodes, Behavior Formatting Helpers & Mock Corne 42-Key Data
 *
 * Pure JavaScript, zero dependencies, zero native binaries.
 * Strictly free of emojis and banned global UI functions.
 */

export const ZMK_HID_USAGE_PAGE = Object.freeze({
  KEYBOARD: 0x07,
  CONSUMER: 0x0c,
});

export function encodeZmkHidUsage(page, id) {
  const p = Number(page) & 0xffff;
  const k = Number(id) & 0xffff;
  return (((p << 16) | k) >>> 0);
}

export function decodeZmkHidUsage(value) {
  const raw = Number(value) >>> 0;
  return {
    page: (raw >>> 16) & 0xffff,
    id: raw & 0xffff,
    raw,
  };
}

function kb(id, label, shortLabel = label) {
  return Object.freeze({
    value: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, id),
    page: ZMK_HID_USAGE_PAGE.KEYBOARD,
    id,
    label,
    shortLabel,
  });
}

function consumer(id, label, shortLabel = label) {
  return Object.freeze({
    value: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.CONSUMER, id),
    page: ZMK_HID_USAGE_PAGE.CONSUMER,
    id,
    label,
    shortLabel,
  });
}

export const ZMK_KEYCODE_GROUPS = Object.freeze([
  Object.freeze({
    id: 'letters',
    label: '字母',
    keys: Object.freeze([
      kb(0x04, 'A'),
      kb(0x05, 'B'),
      kb(0x06, 'C'),
      kb(0x07, 'D'),
      kb(0x08, 'E'),
      kb(0x09, 'F'),
      kb(0x0a, 'G'),
      kb(0x0b, 'H'),
      kb(0x0c, 'I'),
      kb(0x0d, 'J'),
      kb(0x0e, 'K'),
      kb(0x0f, 'L'),
      kb(0x10, 'M'),
      kb(0x11, 'N'),
      kb(0x12, 'O'),
      kb(0x13, 'P'),
      kb(0x14, 'Q'),
      kb(0x15, 'R'),
      kb(0x16, 'S'),
      kb(0x17, 'T'),
      kb(0x18, 'U'),
      kb(0x19, 'V'),
      kb(0x1a, 'W'),
      kb(0x1b, 'X'),
      kb(0x1c, 'Y'),
      kb(0x1d, 'Z'),
    ]),
  }),
  Object.freeze({
    id: 'numbers_symbols',
    label: '数字与符号',
    keys: Object.freeze([
      kb(0x1e, '1'),
      kb(0x1f, '2'),
      kb(0x20, '3'),
      kb(0x21, '4'),
      kb(0x22, '5'),
      kb(0x23, '6'),
      kb(0x24, '7'),
      kb(0x25, '8'),
      kb(0x26, '9'),
      kb(0x27, '0'),
      kb(0x2d, '-'),
      kb(0x2e, '='),
      kb(0x2f, '['),
      kb(0x30, ']'),
      kb(0x31, '\\'),
      kb(0x33, ';'),
      kb(0x34, "'"),
      kb(0x35, '`'),
      kb(0x36, ','),
      kb(0x37, '.'),
      kb(0x38, '/'),
    ]),
  }),
  Object.freeze({
    id: 'function_nav',
    label: '功能与导航',
    keys: Object.freeze([
      kb(0x29, 'Esc'),
      kb(0x2b, 'Tab'),
      kb(0x39, 'Caps'),
      kb(0x28, 'Enter', 'Ent'),
      kb(0x2c, 'Space', 'Spc'),
      kb(0x2a, 'Bksp', 'Bsp'),
      kb(0x4c, 'Del'),
      kb(0x49, 'Ins'),
      kb(0x4a, 'Home'),
      kb(0x4d, 'End'),
      kb(0x4b, 'PgUp'),
      kb(0x4e, 'PgDn'),
      kb(0x52, 'Up'),
      kb(0x51, 'Down', 'Dn'),
      kb(0x50, 'Left', 'Lft'),
      kb(0x4f, 'Right', 'Rgt'),
      kb(0x3a, 'F1'),
      kb(0x3b, 'F2'),
      kb(0x3c, 'F3'),
      kb(0x3d, 'F4'),
      kb(0x3e, 'F5'),
      kb(0x3f, 'F6'),
      kb(0x40, 'F7'),
      kb(0x41, 'F8'),
      kb(0x42, 'F9'),
      kb(0x43, 'F10'),
      kb(0x44, 'F11'),
      kb(0x45, 'F12'),
      kb(0x46, 'PrSc'),
      kb(0x47, 'ScLk'),
      kb(0x48, 'Paus'),
      kb(0x65, 'App'),
      kb(0x53, 'Num'),
      kb(0x54, 'KP/'),
      kb(0x55, 'KP*'),
      kb(0x56, 'KP-'),
      kb(0x57, 'KP+'),
      kb(0x58, 'KPEnt'),
      kb(0x59, 'KP1'),
      kb(0x5a, 'KP2'),
      kb(0x5b, 'KP3'),
      kb(0x5c, 'KP4'),
      kb(0x5d, 'KP5'),
      kb(0x5e, 'KP6'),
      kb(0x5f, 'KP7'),
      kb(0x60, 'KP8'),
      kb(0x61, 'KP9'),
      kb(0x62, 'KP0'),
      kb(0x63, 'KP.'),
    ]),
  }),
  Object.freeze({
    id: 'modifiers',
    label: '修饰键',
    keys: Object.freeze([
      kb(0xe0, 'LCtrl', 'LCtl'),
      kb(0xe1, 'LShift', 'LSft'),
      kb(0xe2, 'LAlt', 'LAlt'),
      kb(0xe3, 'LGui', 'LGui'),
      kb(0xe4, 'RCtrl', 'RCtl'),
      kb(0xe5, 'RShift', 'RSft'),
      kb(0xe6, 'RAlt', 'RAlt'),
      kb(0xe7, 'RGui', 'RGui'),
    ]),
  }),
  Object.freeze({
    id: 'media',
    label: '媒体控制',
    keys: Object.freeze([
      consumer(0xcd, 'Play/Pause', 'Play'),
      consumer(0xb5, 'Next'),
      consumer(0xb6, 'Prev'),
      consumer(0xe2, 'Mute'),
      consumer(0xe9, 'Vol+'),
      consumer(0xea, 'Vol-'),
    ]),
  }),
]);

export const ZMK_KEYCODE_BY_VALUE = Object.freeze(
  ZMK_KEYCODE_GROUPS.reduce((acc, group) => {
    for (const item of group.keys) {
      acc[item.value] = item;
    }
    return acc;
  }, {})
);

export function formatZmkHidUsage(value, { short = false } = {}) {
  const raw = Number(value) >>> 0;
  const known = ZMK_KEYCODE_BY_VALUE[raw];
  if (known) {
    return short ? known.shortLabel : known.label;
  }
  const { page, id } = decodeZmkHidUsage(raw);
  const pageHex = page.toString(16).toUpperCase().padStart(2, '0');
  const idHex = id.toString(16).toUpperCase().padStart(4, '0');
  return `0x${pageHex}:${idHex}`;
}

export function getZmkHidUsageHex(value) {
  const raw = Number(value) >>> 0;
  return `0x${raw.toString(16).toUpperCase().padStart(8, '0')}`;
}

export function parseZmkHidUsageHex(input) {
  const trimmed = String(input ?? '').trim();
  if (!trimmed) return null;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => p.trim());
    if (parts.length !== 2) return null;
    const page = Number.parseInt(parts[0].replace(/^0x/i, ''), 16);
    const id = Number.parseInt(parts[1].replace(/^0x/i, ''), 16);
    if (!Number.isFinite(page) || !Number.isFinite(id)) return null;
    return encodeZmkHidUsage(page, id);
  }

  const parsed = /^0x/i.test(trimmed)
    ? Number.parseInt(trimmed.slice(2), 16)
    : Number.parseInt(trimmed, 16);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed >>> 0;
}

function classifyParamDescriptions(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return { kind: 'nil', name: '无参数', options: [] };
  }
  const first = list[0];
  if (first.hidUsage) {
    return { kind: 'hid_usage', name: first.name || 'HID 键值', options: list };
  }
  if (first.layerId) {
    return { kind: 'layer_id', name: first.name || '目标图层', options: list };
  }
  if (first.range) {
    return {
      kind: 'range',
      name: first.name || '数值范围',
      min: first.range.min ?? 0,
      max: first.range.max ?? 0,
      options: list,
    };
  }
  if (first.constant !== undefined) {
    return { kind: 'constant', name: first.name || '常量选项', options: list };
  }
  return { kind: 'nil', name: first.name || '无参数', options: list };
}

function normalizeBehaviorKind(displayName = '') {
  const lower = String(displayName).toLowerCase();
  if (lower.includes('key press') || lower === 'kp' || lower === '&kp') return 'kp';
  if (lower.includes('momentary') || lower === 'mo' || lower === '&mo') return 'mo';
  if (lower.includes('layer-tap') || lower.includes('layer tap') || lower === 'lt' || lower === '&lt') return 'lt';
  if (lower.includes('mod-tap') || lower.includes('mod tap') || lower === 'mt' || lower === '&mt') return 'mt';
  if (lower.includes('toggle layer') || lower === 'tog' || lower === '&tog') return 'tog';
  if (lower === 'to layer' || lower === 'to' || lower === '&to') return 'to';
  if (lower.includes('transparent') || lower === 'trans' || lower === '&trans') return 'trans';
  if (lower === 'none' || lower === '&none') return 'none';
  if (lower.includes('studio unlock') || lower.includes('studio_unlock')) return 'studio_unlock';
  return 'generic';
}

export function inferBehaviorParamSlots(behaviorDetail) {
  if (!behaviorDetail || typeof behaviorDetail !== 'object') {
    return {
      kind: 'generic',
      param1: { kind: 'nil', name: '参数 1', options: [] },
      param2: { kind: 'nil', name: '参数 2', options: [] },
    };
  }

  const kind = normalizeBehaviorKind(behaviorDetail.displayName);
  const meta0 = Array.isArray(behaviorDetail.metadata) && behaviorDetail.metadata.length > 0
    ? behaviorDetail.metadata[0]
    : null;

  if (meta0 && ((meta0.param1 && meta0.param1.length > 0) || (meta0.param2 && meta0.param2.length > 0))) {
    return {
      kind,
      param1: classifyParamDescriptions(meta0.param1),
      param2: classifyParamDescriptions(meta0.param2),
    };
  }

  if (kind === 'kp') {
    return {
      kind,
      param1: { kind: 'hid_usage', name: '按键键值', options: [] },
      param2: { kind: 'nil', name: '无参数', options: [] },
    };
  }
  if (kind === 'mo' || kind === 'to' || kind === 'tog') {
    return {
      kind,
      param1: { kind: 'layer_id', name: '目标图层', options: [] },
      param2: { kind: 'nil', name: '无参数', options: [] },
    };
  }
  if (kind === 'lt') {
    return {
      kind,
      param1: { kind: 'layer_id', name: '长按切层', options: [] },
      param2: { kind: 'hid_usage', name: '短按键值', options: [] },
    };
  }
  if (kind === 'mt') {
    return {
      kind,
      param1: { kind: 'hid_usage', name: '长按修饰键', options: [] },
      param2: { kind: 'hid_usage', name: '短按键值', options: [] },
    };
  }
  if (kind === 'trans' || kind === 'none' || kind === 'studio_unlock') {
    return {
      kind,
      param1: { kind: 'nil', name: '无参数', options: [] },
      param2: { kind: 'nil', name: '无参数', options: [] },
    };
  }

  return {
    kind: 'generic',
    param1: { kind: 'range', name: '参数 1', min: 0, max: 0xffffffff, options: [] },
    param2: { kind: 'range', name: '参数 2', min: 0, max: 0xffffffff, options: [] },
  };
}

function resolveLayerLabel(layerId, layersList) {
  if (!Array.isArray(layersList)) return `L${layerId}`;
  const found = layersList.find((l) => Number(l.id) === Number(layerId));
  return found?.name ? found.name : `L${layerId}`;
}

export function formatZmkBinding(binding, behaviorsMap, layersList = []) {
  if (!binding || typeof binding !== 'object') {
    return { primary: '---', secondary: '', title: '未绑定' };
  }
  const behaviorId = Number(binding.behaviorId) || 0;
  const param1 = Number(binding.param1) >>> 0;
  const param2 = Number(binding.param2) >>> 0;
  const detail =
    behaviorsMap instanceof Map
      ? behaviorsMap.get(behaviorId)
      : behaviorsMap && typeof behaviorsMap === 'object'
        ? behaviorsMap[behaviorId]
        : null;

  const displayName = detail?.displayName || `Behavior #${behaviorId}`;
  const kind = normalizeBehaviorKind(displayName);

  if (kind === 'kp') {
    const full = formatZmkHidUsage(param1, { short: false });
    const short = formatZmkHidUsage(param1, { short: true });
    return { primary: short, secondary: '', title: `&kp ${full}` };
  }
  if (kind === 'mo') {
    const layerName = resolveLayerLabel(param1, layersList);
    return { primary: `MO(${param1})`, secondary: layerName, title: `&mo ${param1} (${layerName})` };
  }
  if (kind === 'to') {
    const layerName = resolveLayerLabel(param1, layersList);
    return { primary: `TO(${param1})`, secondary: layerName, title: `&to ${param1} (${layerName})` };
  }
  if (kind === 'tog') {
    const layerName = resolveLayerLabel(param1, layersList);
    return { primary: `TG(${param1})`, secondary: layerName, title: `&tog ${param1} (${layerName})` };
  }
  if (kind === 'lt') {
    const full = formatZmkHidUsage(param2, { short: false });
    const short = formatZmkHidUsage(param2, { short: true });
    const layerName = resolveLayerLabel(param1, layersList);
    return { primary: short, secondary: `LT${param1}`, title: `&lt ${param1}(${layerName}) ${full}` };
  }
  if (kind === 'mt') {
    const modShort = formatZmkHidUsage(param1, { short: true });
    const keyShort = formatZmkHidUsage(param2, { short: true });
    const modFull = formatZmkHidUsage(param1, { short: false });
    const keyFull = formatZmkHidUsage(param2, { short: false });
    return { primary: keyShort, secondary: `MT(${modShort})`, title: `&mt ${modFull} ${keyFull}` };
  }
  if (kind === 'trans') {
    return { primary: '---', secondary: 'TRANS', title: '&trans (透明继承下层)' };
  }
  if (kind === 'none') {
    return { primary: 'NONE', secondary: '', title: '&none (禁用)' };
  }
  if (kind === 'studio_unlock') {
    return { primary: 'UNLOCK', secondary: 'STUDIO', title: '&studio_unlock (物理按键解锁)' };
  }

  return {
    primary: displayName.slice(0, 8),
    secondary: param1 ? `${param1}` : '',
    title: `${displayName} (${param1}, ${param2})`,
  };
}

function makeKeyAttrs(x, y, width = 100, height = 100, r = 0, rx = x, ry = y) {
  return { width, height, x, y, r, rx, ry };
}

function buildStandard65PhysicalLayout() {
  const keys = [];
  const pushRow = (y, widths) => {
    let x = 0;
    for (const w of widths) {
      keys.push(makeKeyAttrs(x, y, w, 100));
      x += w;
    }
  };
  // Row 0: Esc, 1..0, -, =, Bksp(2U), Home -> 15 keys, total 16U
  pushRow(0, [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 200, 100]);
  // Row 1: Tab(1.5U), Q..P, [, ], \(1.5U), PgUp -> 15 keys, total 16U
  pushRow(100, [150, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 150, 100]);
  // Row 2: Caps(1.75U), A..L, ;, ', Enter(2.25U), PgDn -> 14 keys, total 16U
  pushRow(200, [175, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 225, 100]);
  // Row 3: LShift(2.25U), Z../, RShift(1.75U), Up, End -> 14 keys, total 16U
  pushRow(300, [225, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 175, 100, 100]);
  // Row 4: LCtrl, LGui, LAlt, Space(6.25U), RAlt, Fn, RCtrl, Left, Down, Right -> 10 keys, total 16U
  pushRow(400, [125, 125, 125, 625, 100, 100, 100, 100, 100, 100]);

  return {
    activeLayoutIndex: 0,
    layouts: [
      {
        name: '65% Standard ANSI (68 Keys)',
        keys,
      },
    ],
  };
}

function buildCorne42PhysicalLayout() {
  const keys = [];
  const leftCols = [0, 100, 200, 300, 400, 500];
  const rightCols = [760, 860, 960, 1060, 1160, 1260];
  const stagger = [38, 38, 12, 0, 12, 24];

  for (let row = 0; row < 3; row += 1) {
    for (let c = 0; c < 6; c += 1) {
      keys.push(makeKeyAttrs(leftCols[c], row * 100 + stagger[c]));
    }
    for (let c = 0; c < 6; c += 1) {
      keys.push(makeKeyAttrs(rightCols[c], row * 100 + stagger[5 - c]));
    }
  }

  // Left thumb cluster (3 keys)
  keys.push(makeKeyAttrs(350, 342));
  keys.push(makeKeyAttrs(455, 355, 100, 100, 1200, 505, 405));
  keys.push(makeKeyAttrs(560, 382, 100, 150, 2400, 610, 457));

  // Right thumb cluster (3 keys)
  keys.push(makeKeyAttrs(700, 382, 100, 150, -2400, 750, 457));
  keys.push(makeKeyAttrs(805, 355, 100, 100, -1200, 855, 405));
  keys.push(makeKeyAttrs(910, 342));

  return {
    activeLayoutIndex: 0,
    layouts: [
      {
        name: 'Corne 42-Key Split',
        keys,
      },
    ],
  };
}

function buildStandard60PhysicalLayout() {
  const keys = [];
  const pushRow = (y, widths) => {
    let x = 0;
    for (const w of widths) {
      keys.push(makeKeyAttrs(x, y, w, 100));
      x += w;
    }
  };
  pushRow(0, [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 200]);
  pushRow(100, [150, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 150]);
  pushRow(200, [175, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 225]);
  pushRow(300, [225, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 275]);
  pushRow(400, [125, 125, 125, 625, 125, 125, 125, 125]);
  return {
    activeLayoutIndex: 0,
    layouts: [
      {
        name: '60% Standard ANSI (61 Keys)',
        keys,
      },
    ],
  };
}

function buildStandard75PhysicalLayout() {
  const keys = [];
  const pushRow = (y, widths) => {
    let x = 0;
    for (const w of widths) {
      keys.push(makeKeyAttrs(x, y, w, 100));
      x += w;
    }
  };
  // Row 0: Esc + F1..F12 + Del + Home + End (16 keys, 16U)
  pushRow(0, Array(16).fill(100));
  // Row 1..5: 65% ANSI rows
  pushRow(100, [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 200, 100]);
  pushRow(200, [150, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 150, 100]);
  pushRow(300, [175, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 225, 100]);
  pushRow(400, [225, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 175, 100, 100]);
  pushRow(500, [125, 125, 125, 625, 100, 100, 100, 100, 100, 100]);
  return {
    activeLayoutIndex: 0,
    layouts: [
      {
        name: '75% Compact ANSI (84 Keys)',
        keys,
      },
    ],
  };
}

function inferZmkKeyWidthCenti(binding) {
  if (!binding) return 100;
  const p = decodeZmkHidUsage(binding.param1 || binding.param2 || 0);
  if (p.page !== ZMK_HID_USAGE_PAGE.KEYBOARD) return 100;
  if (p.id === 0x2a) return 200; // Bksp
  if (p.id === 0x2b || p.id === 0x31) return 150; // Tab / Backslash
  if (p.id === 0x39) return 175; // Caps
  if (p.id === 0x28 || p.id === 0xe1) return 225; // Enter / LShift
  if (p.id === 0xe5) return 175; // RShift
  if (p.id === 0x2c) return 625; // Space
  if (p.id === 0xe0 || p.id === 0xe2 || p.id === 0xe3) return 125;
  return 100;
}

export function inferZmkPhysicalLayout(bindings = [], keyCount = 0) {
  const count = Math.max(0, Number(keyCount) || (Array.isArray(bindings) ? bindings.length : 0));
  if (count === 0) return null;

  if (count === 42) {
    const base = buildCorne42PhysicalLayout().layouts[0];
    return {
      ...base,
      name: '分体 Corne (自动识别)',
      formFactor: 'corne42',
      label: '分体 Corne (自动识别)',
      source: 'auto-detected',
    };
  }
  if (count === 68) {
    const base = buildStandard65PhysicalLayout().layouts[0];
    return {
      ...base,
      name: '65% ANSI (自动识别)',
      formFactor: 'ansi65',
      label: '65% ANSI (自动识别)',
      source: 'auto-detected',
    };
  }
  if (count === 61) {
    const base = buildStandard60PhysicalLayout().layouts[0];
    return {
      ...base,
      name: '60% ANSI (自动识别)',
      formFactor: 'ansi60',
      label: '60% ANSI (自动识别)',
      source: 'auto-detected',
    };
  }
  if (count === 84) {
    const base = buildStandard75PhysicalLayout().layouts[0];
    return {
      ...base,
      name: '75% ANSI (自动识别)',
      formFactor: 'ansi75',
      label: '75% ANSI (自动识别)',
      source: 'auto-detected',
    };
  }

  // Generic keycode-driven row wrapping around 15U width
  const keys = [];
  let x = 0;
  let y = 0;
  const maxRowW = 1550;
  for (let i = 0; i < count; i += 1) {
    const w = inferZmkKeyWidthCenti(bindings[i]);
    if (x > 0 && x + w > maxRowW) {
      x = 0;
      y += 100;
    }
    keys.push(makeKeyAttrs(x, y, w, 100));
    x += w;
  }
  return {
    name: `自动识别配列 (${count} 键)`,
    formFactor: 'custom',
    label: `自动识别配列 (${count} 键)`,
    source: 'auto-detected',
    keys,
  };
}

export const FULL_104_TO_ZMK_USAGE = Object.freeze({
  Escape: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x29),
  F1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x3a),
  F2: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x3b),
  F3: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x3c),
  F4: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x3d),
  F5: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x3e),
  F6: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x3f),
  F7: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x40),
  F8: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x41),
  F9: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x42),
  F10: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x43),
  F11: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x44),
  F12: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x45),
  PrintScreen: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x46),
  ScrollLock: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x47),
  Pause: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x48),
  Backquote: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x35),
  Digit1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1e),
  Digit2: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1f),
  Digit3: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x20),
  Digit4: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x21),
  Digit5: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x22),
  Digit6: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x23),
  Digit7: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x24),
  Digit8: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x25),
  Digit9: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x26),
  Digit0: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x27),
  Minus: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x2d),
  Equal: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x2e),
  Backspace: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x2a),
  Insert: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x49),
  Home: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x4a),
  PageUp: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x4b),
  NumLock: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x53),
  NumpadDivide: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x54),
  NumpadMultiply: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x55),
  NumpadSubtract: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x56),
  Tab: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x2b),
  KeyQ: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x14),
  KeyW: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1a),
  KeyE: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x08),
  KeyR: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x15),
  KeyT: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x17),
  KeyY: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1c),
  KeyU: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x18),
  KeyI: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x0c),
  KeyO: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x12),
  KeyP: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x13),
  BracketLeft: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x2f),
  BracketRight: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x30),
  Backslash: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x31),
  Delete: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x4c),
  End: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x4d),
  PageDown: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x4e),
  Numpad7: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x5f),
  Numpad8: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x60),
  Numpad9: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x61),
  NumpadAdd: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x57),
  CapsLock: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x39),
  KeyA: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x04),
  KeyS: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x16),
  KeyD: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x07),
  KeyF: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x09),
  KeyG: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x0a),
  KeyH: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x0b),
  KeyJ: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x0d),
  KeyK: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x0e),
  KeyL: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x0f),
  Semicolon: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x33),
  Quote: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x34),
  Enter: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x28),
  Numpad4: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x5c),
  Numpad5: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x5d),
  Numpad6: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x5e),
  ShiftLeft: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe1),
  KeyZ: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1d),
  KeyX: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x1b),
  KeyC: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x06),
  KeyV: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x19),
  KeyB: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x05),
  KeyN: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x11),
  KeyM: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x10),
  Comma: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x36),
  Period: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x37),
  Slash: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x38),
  ShiftRight: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe5),
  ArrowUp: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x52),
  Numpad1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x59),
  Numpad2: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x5a),
  Numpad3: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x5b),
  NumpadEnter: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x58),
  ControlLeft: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe0),
  MetaLeft: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe3),
  AltLeft: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe2),
  Space: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x2c),
  AltRight: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe6),
  MetaRight: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe7),
  ContextMenu: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x65),
  ControlRight: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0xe4),
  ArrowLeft: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x50),
  ArrowDown: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x51),
  ArrowRight: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x4f),
  Numpad0: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x62),
  NumpadDecimal: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, 0x63),
});

function kp(id) {
  return { behaviorId: 1, param1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, id), param2: 0 };
}

function media(id) {
  return { behaviorId: 1, param1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.CONSUMER, id), param2: 0 };
}

function mo(layerId) {
  return { behaviorId: 2, param1: layerId, param2: 0 };
}

function lt(layerId, id) {
  return {
    behaviorId: 3,
    param1: layerId,
    param2: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, id),
  };
}

function mt(modId, id) {
  return {
    behaviorId: 4,
    param1: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, modId),
    param2: encodeZmkHidUsage(ZMK_HID_USAGE_PAGE.KEYBOARD, id),
  };
}

const trans = () => ({ behaviorId: 7, param1: 0, param2: 0 });
const none = () => ({ behaviorId: 8, param1: 0, param2: 0 });
const unlock = () => ({ behaviorId: 9, param1: 0, param2: 0 });

export function createMockZmkWorkspaceData(preset = 'ansi65') {
  const behaviors = [
    {
      id: 1,
      displayName: 'Key Press',
      metadata: [
        {
          param1: [{ name: 'Keycode', hidUsage: { keyboardMax: 0xe7, consumerMax: 0x02ff } }],
          param2: [],
        },
      ],
    },
    {
      id: 2,
      displayName: 'Momentary Layer',
      metadata: [
        {
          param1: [{ name: 'Layer', layerId: {} }],
          param2: [],
        },
      ],
    },
    {
      id: 3,
      displayName: 'Layer-Tap',
      metadata: [
        {
          param1: [{ name: 'Hold Layer', layerId: {} }],
          param2: [{ name: 'Tap Key', hidUsage: { keyboardMax: 0xe7, consumerMax: 0x02ff } }],
        },
      ],
    },
    {
      id: 4,
      displayName: 'Mod-Tap',
      metadata: [
        {
          param1: [{ name: 'Hold Mod', hidUsage: { keyboardMax: 0xe7, consumerMax: 0 } }],
          param2: [{ name: 'Tap Key', hidUsage: { keyboardMax: 0xe7, consumerMax: 0 } }],
        },
      ],
    },
    {
      id: 5,
      displayName: 'To Layer',
      metadata: [
        {
          param1: [{ name: 'Layer', layerId: {} }],
          param2: [],
        },
      ],
    },
    {
      id: 6,
      displayName: 'Toggle Layer',
      metadata: [
        {
          param1: [{ name: 'Layer', layerId: {} }],
          param2: [],
        },
      ],
    },
    {
      id: 7,
      displayName: 'Transparent',
      metadata: [{ param1: [], param2: [] }],
    },
    {
      id: 8,
      displayName: 'None',
      metadata: [{ param1: [], param2: [] }],
    },
    {
      id: 9,
      displayName: 'Studio Unlock',
      metadata: [{ param1: [], param2: [] }],
    },
  ];

  const behaviorsMap = new Map(behaviors.map((b) => [b.id, b]));

  if (preset === 'corne42') {
    const defaultLayer = [
      // Row 0
      kp(0x2b), kp(0x14), kp(0x1a), kp(0x08), kp(0x15), kp(0x17),
      kp(0x1c), kp(0x18), kp(0x0c), kp(0x12), kp(0x13), kp(0x2a),
      // Row 1
      kp(0xe0), mt(0xe3, 0x04), mt(0xe2, 0x16), mt(0xe1, 0x07), mt(0xe0, 0x09), kp(0x0a),
      kp(0x0b), mt(0xe4, 0x0d), mt(0xe5, 0x0e), mt(0xe6, 0x0f), mt(0xe7, 0x33), kp(0x34),
      // Row 2
      kp(0xe1), kp(0x1d), kp(0x1b), kp(0x06), kp(0x19), kp(0x05),
      kp(0x11), kp(0x10), kp(0x36), kp(0x37), kp(0x38), kp(0x29),
      // Thumbs (6)
      kp(0xe3), mo(1), lt(1, 0x2c), kp(0x28), mo(2), kp(0xe6),
    ];

    const lowerLayer = [
      // Row 0
      kp(0x2b), kp(0x1e), kp(0x1f), kp(0x20), kp(0x21), kp(0x22),
      kp(0x23), kp(0x24), kp(0x25), kp(0x26), kp(0x27), kp(0x4c),
      // Row 1
      kp(0x35), kp(0x3a), kp(0x3b), kp(0x3c), kp(0x3d), kp(0x3e),
      kp(0x50), kp(0x51), kp(0x52), kp(0x4f), kp(0x4a), kp(0x4d),
      // Row 2
      trans(), kp(0x3f), kp(0x40), kp(0x41), kp(0x42), kp(0x43),
      media(0xb6), media(0xcd), media(0xb5), media(0xea), media(0xe9), media(0xe2),
      // Thumbs (6)
      trans(), trans(), trans(), kp(0x28), mo(2), kp(0xe6),
    ];

    const raiseLayer = [
      // Row 0
      kp(0x2b), kp(0x2d), kp(0x2e), kp(0x2f), kp(0x30), kp(0x31),
      kp(0x44), kp(0x45), kp(0x4b), kp(0x4e), none(), unlock(),
      // Row 1
      trans(), trans(), trans(), trans(), trans(), trans(),
      kp(0x2d), kp(0x2e), kp(0x2f), kp(0x30), kp(0x31), kp(0x35),
      // Row 2
      trans(), trans(), trans(), trans(), trans(), trans(),
      none(), none(), none(), none(), none(), unlock(),
      // Thumbs (6)
      trans(), mo(1), kp(0x2c), trans(), trans(), trans(),
    ];

    return {
      keymap: {
        layers: [
          { id: 0, name: 'DEFAULT', bindings: defaultLayer },
          { id: 1, name: 'LOWER', bindings: lowerLayer },
          { id: 2, name: 'RAISE', bindings: raiseLayer },
        ],
        availableLayers: 6,
        maxLayerNameLength: 16,
      },
      physicalLayouts: buildCorne42PhysicalLayout(),
      behaviors,
      behaviorsMap,
      hasUnsavedChanges: false,
    };
  }

  // Default: Standard 65% ANSI (68 keys)
  const ansiDefault = [
    // Row 0 (15)
    kp(0x29), kp(0x1e), kp(0x1f), kp(0x20), kp(0x21), kp(0x22), kp(0x23), kp(0x24), kp(0x25), kp(0x26), kp(0x27), kp(0x2d), kp(0x2e), kp(0x2a), kp(0x4a),
    // Row 1 (15)
    kp(0x2b), kp(0x14), kp(0x1a), kp(0x08), kp(0x15), kp(0x17), kp(0x1c), kp(0x18), kp(0x0c), kp(0x12), kp(0x13), kp(0x2f), kp(0x30), kp(0x31), kp(0x4b),
    // Row 2 (14)
    kp(0x39), kp(0x04), kp(0x16), kp(0x07), kp(0x09), kp(0x0a), kp(0x0b), kp(0x0d), kp(0x0e), kp(0x0f), kp(0x33), kp(0x34), kp(0x28), kp(0x4e),
    // Row 3 (14)
    kp(0xe1), kp(0x1d), kp(0x1b), kp(0x06), kp(0x19), kp(0x05), kp(0x11), kp(0x10), kp(0x36), kp(0x37), kp(0x38), kp(0xe5), kp(0x52), kp(0x4d),
    // Row 4 (10)
    kp(0xe0), kp(0xe3), kp(0xe2), kp(0x2c), kp(0xe6), mo(1), kp(0xe4), kp(0x50), kp(0x51), kp(0x4f),
  ];

  const ansiFn = [
    // Row 0 (15)
    kp(0x35), kp(0x3a), kp(0x3b), kp(0x3c), kp(0x3d), kp(0x3e), kp(0x3f), kp(0x40), kp(0x41), kp(0x42), kp(0x43), kp(0x44), kp(0x45), kp(0x4c), unlock(),
    // Row 1 (15)
    trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), kp(0x49),
    // Row 2 (14)
    trans(), trans(), trans(), trans(), trans(), trans(), kp(0x50), kp(0x51), kp(0x52), kp(0x4f), trans(), trans(), trans(), trans(),
    // Row 3 (14)
    trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), kp(0x4b), mo(2),
    // Row 4 (10)
    trans(), trans(), trans(), trans(), trans(), trans(), trans(), kp(0x4a), kp(0x4e), kp(0x4d),
  ];

  const ansiMedia = [
    // Row 0 (15)
    trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), media(0xea), media(0xe9), media(0xe2), unlock(),
    // Row 1 (15)
    trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(),
    // Row 2 (14)
    trans(), trans(), trans(), trans(), trans(), trans(), media(0xb6), media(0xcd), media(0xb5), trans(), trans(), trans(), trans(), trans(),
    // Row 3 (14)
    trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(), trans(),
    // Row 4 (10)
    trans(), trans(), trans(), media(0xcd), trans(), mo(1), trans(), media(0xb6), media(0xea), media(0xb5),
  ];

  return {
    keymap: {
      layers: [
        { id: 0, name: 'DEFAULT', bindings: ansiDefault },
        { id: 1, name: 'FN', bindings: ansiFn },
        { id: 2, name: 'MEDIA', bindings: ansiMedia },
      ],
      availableLayers: 6,
      maxLayerNameLength: 16,
    },
    physicalLayouts: buildStandard65PhysicalLayout(),
    behaviors,
    behaviorsMap,
    hasUnsavedChanges: false,
  };
}
