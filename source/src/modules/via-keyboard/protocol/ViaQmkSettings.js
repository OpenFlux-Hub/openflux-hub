/**
 * Vial QMK Settings (0xFE 0x09..0x0C) 与 VIA 矩阵通断检测 (0x02 0x03) 编解码器
 *
 * 零外部二进制依赖，全部为纯 JS 函数，可在 Node.js 单元测试中直接运行。
 */

export const VIAL_QMK_CMD = Object.freeze({
  QUERY: 0x09,
  GET: 0x0a,
  SET: 0x0b,
  RESET: 0x0c,
});

export const VIA_KB_VALUE = Object.freeze({
  UPTIME: 0x01,
  LAYOUT_OPTIONS: 0x02,
  SWITCH_MATRIX_STATE: 0x03,
  FIRMWARE_VERSION: 0x04,
});

export const QMK_SETTINGS_TABS = Object.freeze([
  Object.freeze({
    id: 'magic',
    label: 'Magic 功能',
    description: '底层键位交换、GUI 锁定与全键无冲等启动配置（QSID 21）',
    items: Object.freeze([
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 0, label: '交换 Caps Lock 与左 Ctrl' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 1, label: '将 Caps Lock 用作 Ctrl' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 2, label: '交换左 Alt 与 GUI' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 3, label: '交换右 Alt 与 GUI' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 4, label: '禁用 GUI 键（防误触）' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 5, label: '交换 ` 与 Escape' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 6, label: '交换 \\ 与 Backspace' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 7, label: '启用全键无冲（N-key rollover）' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 8, label: '交换左 Ctrl 与 GUI' }),
      Object.freeze({ kind: 'bool', qsid: 21, width: 2, bit: 9, label: '交换右 Ctrl 与 GUI' }),
    ]),
  }),
  Object.freeze({
    id: 'grave_escape',
    label: 'Grave Escape 转义',
    description: '定义按住修饰键时 Esc 输出波浪号（~ / `）的规则（QSID 1）',
    items: Object.freeze([
      Object.freeze({ kind: 'bool', qsid: 1, width: 1, bit: 0, label: '左 Shift + Esc 输出 ~' }),
      Object.freeze({ kind: 'bool', qsid: 1, width: 1, bit: 1, label: '右 Shift + Esc 输出 ~' }),
      Object.freeze({ kind: 'bool', qsid: 1, width: 1, bit: 2, label: '左 GUI + Esc 输出 `' }),
      Object.freeze({ kind: 'bool', qsid: 1, width: 1, bit: 3, label: '右 GUI + Esc 输出 `' }),
    ]),
  }),
  Object.freeze({
    id: 'tap_hold',
    label: '点按与按住',
    description: '调节短按/长按判定阈值及 Mod-Tap / Layer-Tap 行为（QSID 6 / 7 / 18）',
    items: Object.freeze([
      Object.freeze({ kind: 'int', qsid: 7, width: 2, min: 50, max: 1000, step: 5, unit: 'ms', label: 'Tapping Term 判定阈值' }),
      Object.freeze({ kind: 'bool', qsid: 6, width: 1, bit: 0, label: 'Permissive Hold（宽容长按）' }),
      Object.freeze({ kind: 'bool', qsid: 6, width: 1, bit: 1, label: 'Ignore Mod Tap Interrupt' }),
      Object.freeze({ kind: 'bool', qsid: 6, width: 1, bit: 2, label: 'Tapping Force Hold' }),
      Object.freeze({ kind: 'bool', qsid: 6, width: 1, bit: 3, label: 'Retro Tapping（松开补发短按）' }),
      Object.freeze({ kind: 'int', qsid: 18, width: 2, min: 0, max: 1000, step: 10, unit: 'ms', label: 'Tap Code 保持时长' }),
    ]),
  }),
  Object.freeze({
    id: 'auto_shift',
    label: '自动 Shift',
    description: '长按字符自动输出大写或上档符号，无需配合 Shift（QSID 3 / 4）',
    items: Object.freeze([
      Object.freeze({ kind: 'bool', qsid: 3, width: 1, bit: 0, label: '启用 Auto Shift' }),
      Object.freeze({ kind: 'bool', qsid: 3, width: 1, bit: 1, label: '排除数字键（NO_AUTO_SHIFT_NUMERIC）' }),
      Object.freeze({ kind: 'bool', qsid: 3, width: 1, bit: 2, label: '排除字母键（NO_AUTO_SHIFT_ALPHA）' }),
      Object.freeze({ kind: 'bool', qsid: 3, width: 1, bit: 3, label: '排除符号键（NO_AUTO_SHIFT_SPECIAL）' }),
      Object.freeze({ kind: 'bool', qsid: 3, width: 1, bit: 4, label: '启用长按重复输出（Auto Shift Repeat）' }),
      Object.freeze({ kind: 'int', qsid: 4, width: 2, min: 80, max: 500, step: 5, unit: 'ms', label: 'Auto Shift 超时阈值' }),
    ]),
  }),
  Object.freeze({
    id: 'combo',
    label: '组合键 (Combo)',
    description: '设置多键同时按下的判定窗口时长（QSID 2）',
    items: Object.freeze([
      Object.freeze({ kind: 'int', qsid: 2, width: 2, min: 10, max: 500, step: 5, unit: 'ms', label: 'Combo Term 判定窗口' }),
    ]),
  }),
  Object.freeze({
    id: 'mouse_keys',
    label: '鼠标键',
    description: '微调键盘模拟鼠标光标移动及滚轮加速度参数（QSID 9 / 10 / 11 / 12 / 14）',
    items: Object.freeze([
      Object.freeze({ kind: 'int', qsid: 9, width: 2, min: 0, max: 500, step: 5, unit: 'ms', label: '光标启动延迟（Delay）' }),
      Object.freeze({ kind: 'int', qsid: 10, width: 2, min: 1, max: 100, step: 1, unit: 'ms', label: '移动间隔（Interval）' }),
      Object.freeze({ kind: 'int', qsid: 11, width: 2, min: 1, max: 50, step: 1, unit: '', label: '最大速度（Max Speed）' }),
      Object.freeze({ kind: 'int', qsid: 12, width: 2, min: 1, max: 200, step: 1, unit: '', label: '加速爬升时间（Time To Max）' }),
      Object.freeze({ kind: 'int', qsid: 14, width: 2, min: 1, max: 20, step: 1, unit: '', label: '滚轮最大速度（Wheel Max）' }),
    ]),
  }),
]);

export const ALL_QMK_QSIDS = Object.freeze([
  1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 14, 18, 21,
]);

export const QMK_QSID_WIDTH_MAP = Object.freeze({
  1: 1,
  2: 2,
  3: 1,
  4: 2,
  6: 1,
  7: 2,
  9: 2,
  10: 2,
  11: 2,
  12: 2,
  14: 2,
  18: 2,
  21: 2,
});

export function parseQmkSettingsQueryPacket(pkt) {
  if (!pkt || pkt.length < 2) return [];
  const out = [];
  for (let i = 0; i + 1 < pkt.length; i += 2) {
    const qsid = (pkt[i] ?? 0) | ((pkt[i + 1] ?? 0) << 8);
    if (qsid === 0xffff || qsid === 0) break;
    out.push(qsid);
  }
  return out;
}

export function decodeQmkSettingValue(pkt, width = 1) {
  if (!pkt || pkt.length < 2) return 0;
  // Vial 0xFE 0x0A reply: byte[0] is status (0 = ok), value starts at byte[1] LE
  if (width >= 2) {
    return ((pkt[1] ?? 0) | ((pkt[2] ?? 0) << 8)) >>> 0;
  }
  return (pkt[1] ?? 0) & 0xff;
}

export function encodeQmkSettingValue(width = 1, value = 0) {
  const num = Math.max(0, Math.round(Number(value) || 0));
  if (width >= 2) {
    return [num & 0xff, (num >> 8) & 0xff];
  }
  return [num & 0xff];
}

export function createDemoQmkSettingsState() {
  return {
    1: 0x00,   // Grave Escape
    2: 50,     // Combo Term (ms)
    3: 0x01,   // Auto Shift flags (enabled)
    4: 175,    // Auto Shift timeout (ms)
    6: 0x01,   // Tap-Hold flags (permissive hold)
    7: 200,    // Tapping Term (ms)
    9: 100,    // Mouse key delay
    10: 20,    // Mouse key interval
    11: 10,    // Mouse key max speed
    12: 64,    // Mouse key time to max
    14: 8,     // Mouse wheel max speed
    18: 0,     // Tap code delay
    21: 0x80,  // Magic flags (NKRO enabled by default)
  };
}

/**
 * 解析 QMK/VIA `id_get_keyboard_value (0x02) / id_switch_matrix_state (0x03)` 位图。
 * 遵循 QMK quantum/via.c 协议布局：
 * - byte[0] = 0x02, byte[1] = 0x03
 * - 每行占用 `rowBytes = Math.ceil(cols / 8)` 字节，行内大端字节序存储列位。
 */
export function parseSwitchMatrixBitmap(pkt, rows = 5, cols = 15) {
  const active = new Set();
  if (!pkt || pkt.length < 3) return active;
  const rCount = Math.max(1, Number(rows) || 1);
  const cCount = Math.max(1, Number(cols) || 1);
  const rowBytes = Math.ceil(cCount / 8);

  for (let r = 0; r < rCount; r += 1) {
    for (let c = 0; c < cCount; c += 1) {
      const byteOffsetInRow = rowBytes - 1 - Math.floor(c / 8);
      const idx = 2 + r * rowBytes + byteOffsetInRow;
      if (idx >= pkt.length) continue;
      if (((pkt[idx] ?? 0) & (1 << (c % 8))) !== 0) {
        active.add(`${r},${c}`);
      }
    }
  }
  return active;
}
