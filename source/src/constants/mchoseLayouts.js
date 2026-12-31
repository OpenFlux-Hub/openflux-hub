/**
 * 迈从 (MCHOSE) 键盘物理配列与按键矩阵索引映射库
 *
 * GT 75 82 键 keyIndex 与 HID Usage 精确对齐硬件矩阵：
 * - 例如 W=0, Esc=29, F1=89, Quote(')=46, FN=70, Space=93, Mute=96, RT=97
 * - 空格 5 颗独立子灯珠 LED 索引（左至右，含空格中心主灯 93）：[11, 10, 93, 3, 1]
 * - 左右侧翼光剑灯带 20 颗 LED 索引：左侧 99..108，右侧 118..109
 */

export const GT75_SPACE_LED_INDICES = Object.freeze([11, 10, 93, 3, 1]);
export const GT75_SIDE_LIGHT_START_INDEX = 99;
export const GT75_SIDE_LED_LEFT_INDICES = Object.freeze([99, 100, 101, 102, 103, 104, 105, 106, 107, 108]);
export const GT75_SIDE_LED_RIGHT_INDICES = Object.freeze([118, 117, 116, 115, 114, 113, 112, 111, 110, 109]);
export const GT75_SIDE_LED_INDICES = Object.freeze([
  ...GT75_SIDE_LED_LEFT_INDICES,
  ...GT75_SIDE_LED_RIGHT_INDICES,
]);

export const GT75_SIDE_KEYS = Object.freeze([
  Object.freeze({
    id: 'MchoseRTKey',
    label: 'RT',
    displayName: '多功能键 (RT)',
    shortLabel: 'RT',
    keyIndex: 97,
    doubleClickIndex: 98,
    doubleClickId: 'MchoseRTDoubleClick',
    hidCode: 252,
    keyType: 0xf0,
    defaultTriplet: Object.freeze([0xf0, 0xfa, 0x00]),
    defaultFunctionId: 'KC_SwitchProfile',
    defaultFunctionLabel: '切换板载配置',
    isGlobalKey: true,
    isSideKey: true,
    isExtra: true,
    position: 'left-edge',
    x: 0.095,
    y: 1.167,
    width: 0.36,
    height: 0.9,
    specialControl: Object.freeze({
      kind: 'dual-click',
      title: '侧边多功能键 (RT)',
      placement: 'left-edge',
      isGlobalKey: true,
      description: '支持分别自定义单击与双击触发功能；默认双击为固件原生「打开 M HUB」（会触发原厂后台），选中「双击时」后点选下方「打开 OpenFlux Hub」即可将板载改写为专属组合键（Ctrl+Shift+Alt+F24）避开原厂后台。注意：因 OpenFlux Hub 不留常驻后台进程，彻底退出软件后按下该组合键不会自动冷启动，仅在软件运行或最小化到托盘时可一键唤起。',
      slots: Object.freeze([
        Object.freeze({
          id: 'single',
          label: '单击时',
          keyIndex: 97,
          defaultFunctionId: 'KC_SwitchProfile',
          defaultFunctionLabel: '切换板载配置',
          defaultTriplet: Object.freeze([0xf0, 0xfa, 0x00]),
        }),
        Object.freeze({
          id: 'double',
          label: '双击时',
          keyIndex: 98,
          defaultFunctionId: 'KC_OpenHub',
          defaultFunctionLabel: '打开 M HUB',
          defaultTriplet: Object.freeze([0xf0, 0x56, 0x00]),
        }),
      ]),
    }),
  }),
]);

export const GT75_EXTRA_KEYS = Object.freeze([
  Object.freeze({
    id: 'AudioVolumeMute',
    label: 'Mute',
    displayName: '静音键',
    keyIndex: 96,
    hidCode: 0x00e2,
    keyType: 0x30,
    defaultTriplet: Object.freeze([0x30, 0xe2, 0x00]),
    defaultFunctionId: 'KC_AUDIO_VOLUME_MUTE',
    defaultFunctionLabel: '静音',
    isGlobalKey: false,
    isExtra: true,
  }),
  ...GT75_SIDE_KEYS,
  Object.freeze({
    id: 'MchoseRTDoubleClick',
    label: 'RT 双击',
    displayName: '多功能键 (双击)',
    keyIndex: 98,
    hidCode: 0,
    keyType: 0xf0,
    defaultTriplet: Object.freeze([0xf0, 0x56, 0x00]),
    defaultFunctionId: 'KC_OpenHub',
    defaultFunctionLabel: '打开 M HUB',
    isGlobalKey: true,
    isSideKey: true,
    isDoubleClickSlot: true,
    isExtra: true,
    parentKeyId: 'MchoseRTKey',
    hiddenInMainGrid: true,
  }),
]);

/**
 * MCHOSE GT 75 (0x3837:0x302D) 精确 81+1 键 75% 物理配列
 */
export const GT75_LAYOUT = Object.freeze([
  // Row 0: F 功能区 + Del / Home (15 键)
  Object.freeze([
    { id: 'Escape', label: 'Esc', width: 1, height: 1, x: 0, y: 0, row: 0, col: 0, keyIndex: 29, hidCode: 41 },
    { id: 'F1', label: 'F1', width: 1, height: 1, x: 1.25, y: 0, row: 0, col: 1, keyIndex: 89, hidCode: 58 },
    { id: 'F2', label: 'F2', width: 1, height: 1, x: 2.25, y: 0, row: 0, col: 2, keyIndex: 65, hidCode: 59 },
    { id: 'F3', label: 'F3', width: 1, height: 1, x: 3.25, y: 0, row: 0, col: 3, keyIndex: 24, hidCode: 60 },
    { id: 'F4', label: 'F4', width: 1, height: 1, x: 4.25, y: 0, row: 0, col: 4, keyIndex: 72, hidCode: 61 },
    { id: 'F5', label: 'F5', width: 1, height: 1, x: 5.5, y: 0, row: 0, col: 5, keyIndex: 84, hidCode: 62 },
    { id: 'F6', label: 'F6', width: 1, height: 1, x: 6.5, y: 0, row: 0, col: 6, keyIndex: 74, hidCode: 63 },
    { id: 'F7', label: 'F7', width: 1, height: 1, x: 7.5, y: 0, row: 0, col: 7, keyIndex: 86, hidCode: 64 },
    { id: 'F8', label: 'F8', width: 1, height: 1, x: 8.5, y: 0, row: 0, col: 8, keyIndex: 30, hidCode: 65 },
    { id: 'F9', label: 'F9', width: 1, height: 1, x: 9.75, y: 0, row: 0, col: 9, keyIndex: 54, hidCode: 66 },
    { id: 'F10', label: 'F10', width: 1, height: 1, x: 10.75, y: 0, row: 0, col: 10, keyIndex: 78, hidCode: 67 },
    { id: 'F11', label: 'F11', width: 1, height: 1, x: 11.75, y: 0, row: 0, col: 11, keyIndex: 44, hidCode: 68 },
    { id: 'F12', label: 'F12', width: 1, height: 1, x: 12.75, y: 0, row: 0, col: 12, keyIndex: 8, hidCode: 69 },
    { id: 'Delete', label: 'Del', width: 1, height: 1, x: 14, y: 0, row: 0, col: 13, keyIndex: 20, hidCode: 76, isNav: true },
    { id: 'Home', label: 'Home', width: 1, height: 1, x: 15, y: 0, row: 0, col: 14, keyIndex: 15, hidCode: 74, isNav: true },
  ]),
  // Row 1: 数字行 + Backspace + End (15 键)
  Object.freeze([
    { id: 'Backquote', label: '`', sub: '~', width: 1, height: 1, x: 0, y: 1.25, row: 1, col: 0, keyIndex: 17, hidCode: 53 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, height: 1, x: 1, y: 1.25, row: 1, col: 1, keyIndex: 53, hidCode: 30 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, height: 1, x: 2, y: 1.25, row: 1, col: 2, keyIndex: 77, hidCode: 31 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, height: 1, x: 3, y: 1.25, row: 1, col: 3, keyIndex: 60, hidCode: 32 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, height: 1, x: 4, y: 1.25, row: 1, col: 4, keyIndex: 12, hidCode: 33 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, height: 1, x: 5, y: 1.25, row: 1, col: 5, keyIndex: 48, hidCode: 34 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, height: 1, x: 6, y: 1.25, row: 1, col: 6, keyIndex: 50, hidCode: 35 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, height: 1, x: 7, y: 1.25, row: 1, col: 7, keyIndex: 62, hidCode: 36 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, height: 1, x: 8, y: 1.25, row: 1, col: 8, keyIndex: 6, hidCode: 37 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, height: 1, x: 9, y: 1.25, row: 1, col: 9, keyIndex: 18, hidCode: 38 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, height: 1, x: 10, y: 1.25, row: 1, col: 10, keyIndex: 90, hidCode: 39 },
    { id: 'Minus', label: '-', sub: '_', width: 1, height: 1, x: 11, y: 1.25, row: 1, col: 11, keyIndex: 32, hidCode: 45 },
    { id: 'Equal', label: '=', sub: '+', width: 1, height: 1, x: 12, y: 1.25, row: 1, col: 12, keyIndex: 56, hidCode: 46 },
    { id: 'Backspace', label: 'Bksp', sub: '⌫', width: 2, height: 1, x: 13, y: 1.25, row: 1, col: 13, keyIndex: 80, hidCode: 42 },
    { id: 'End', label: 'End', width: 1, height: 1, x: 15, y: 1.25, row: 1, col: 14, keyIndex: 27, hidCode: 77, isNav: true },
  ]),
  // Row 2: QWERTY + PgUp (15 键)
  Object.freeze([
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, height: 1, x: 0, y: 2.25, row: 2, col: 0, keyIndex: 5, hidCode: 43 },
    { id: 'KeyQ', label: 'Q', width: 1, height: 1, x: 1.5, y: 2.25, row: 2, col: 1, keyIndex: 41, hidCode: 20 },
    { id: 'KeyW', label: 'W', width: 1, height: 1, x: 2.5, y: 2.25, row: 2, col: 2, keyIndex: 0, hidCode: 26 },
    { id: 'KeyE', label: 'E', width: 1, height: 1, x: 3.5, y: 2.25, row: 2, col: 3, keyIndex: 36, hidCode: 8 },
    { id: 'KeyR', label: 'R', width: 1, height: 1, x: 4.5, y: 2.25, row: 2, col: 4, keyIndex: 2, hidCode: 21 },
    { id: 'KeyT', label: 'T', width: 1, height: 1, x: 5.5, y: 2.25, row: 2, col: 5, keyIndex: 38, hidCode: 23 },
    { id: 'KeyY', label: 'Y', width: 1, height: 1, x: 6.5, y: 2.25, row: 2, col: 6, keyIndex: 26, hidCode: 28 },
    { id: 'KeyU', label: 'U', width: 1, height: 1, x: 7.5, y: 2.25, row: 2, col: 7, keyIndex: 14, hidCode: 24 },
    { id: 'KeyI', label: 'I', width: 1, height: 1, x: 8.5, y: 2.25, row: 2, col: 8, keyIndex: 42, hidCode: 12 },
    { id: 'KeyO', label: 'O', width: 1, height: 1, x: 9.5, y: 2.25, row: 2, col: 9, keyIndex: 66, hidCode: 18 },
    { id: 'KeyP', label: 'P', width: 1, height: 1, x: 10.5, y: 2.25, row: 2, col: 10, keyIndex: 68, hidCode: 19 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, height: 1, x: 11.5, y: 2.25, row: 2, col: 11, keyIndex: 92, hidCode: 47 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, height: 1, x: 12.5, y: 2.25, row: 2, col: 12, keyIndex: 13, hidCode: 48 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, height: 1, x: 13.5, y: 2.25, row: 2, col: 13, keyIndex: 25, hidCode: 49 },
    { id: 'PageUp', label: 'PgUp', width: 1, height: 1, x: 15, y: 2.25, row: 2, col: 14, keyIndex: 39, hidCode: 75, isNav: true },
  ]),
  // Row 3: ASDF + Enter + PgDn (14 键)
  Object.freeze([
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, height: 1, x: 0, y: 3.25, row: 3, col: 0, keyIndex: 79, hidCode: 57 },
    { id: 'KeyA', label: 'A', width: 1, height: 1, x: 1.75, y: 3.25, row: 3, col: 1, keyIndex: 55, hidCode: 4 },
    { id: 'KeyS', label: 'S', width: 1, height: 1, x: 2.75, y: 3.25, row: 3, col: 2, keyIndex: 21, hidCode: 22 },
    { id: 'KeyD', label: 'D', width: 1, height: 1, x: 3.75, y: 3.25, row: 3, col: 3, keyIndex: 45, hidCode: 7 },
    { id: 'KeyF', label: 'F', width: 1, height: 1, x: 4.75, y: 3.25, row: 3, col: 4, keyIndex: 33, hidCode: 9 },
    { id: 'KeyG', label: 'G', width: 1, height: 1, x: 5.75, y: 3.25, row: 3, col: 5, keyIndex: 57, hidCode: 10 },
    { id: 'KeyH', label: 'H', width: 1, height: 1, x: 6.75, y: 3.25, row: 3, col: 6, keyIndex: 40, hidCode: 11 },
    { id: 'KeyJ', label: 'J', width: 1, height: 1, x: 7.75, y: 3.25, row: 3, col: 7, keyIndex: 52, hidCode: 13 },
    { id: 'KeyK', label: 'K', width: 1, height: 1, x: 8.75, y: 3.25, row: 3, col: 8, keyIndex: 76, hidCode: 14 },
    { id: 'KeyL', label: 'L', width: 1, height: 1, x: 9.75, y: 3.25, row: 3, col: 9, keyIndex: 88, hidCode: 15 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, height: 1, x: 10.75, y: 3.25, row: 3, col: 10, keyIndex: 34, hidCode: 51 },
    { id: 'Quote', label: "'", sub: '"', width: 1, height: 1, x: 11.75, y: 3.25, row: 3, col: 11, keyIndex: 46, hidCode: 52 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, height: 1, x: 12.75, y: 3.25, row: 3, col: 13, keyIndex: 58, hidCode: 40 },
    { id: 'PageDown', label: 'PgDn', width: 1, height: 1, x: 15, y: 3.25, row: 3, col: 14, keyIndex: 63, hidCode: 78, isNav: true },
  ]),
  // Row 4: ZXCV + RShift + Up (13 键)
  Object.freeze([
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, height: 1, x: 0, y: 4.25, row: 4, col: 0, keyIndex: 31, hidCode: 225 },
    { id: 'KeyZ', label: 'Z', width: 1, height: 1, x: 2.25, y: 4.25, row: 4, col: 2, keyIndex: 43, hidCode: 29 },
    { id: 'KeyX', label: 'X', width: 1, height: 1, x: 3.25, y: 4.25, row: 4, col: 3, keyIndex: 9, hidCode: 27 },
    { id: 'KeyC', label: 'C', width: 1, height: 1, x: 4.25, y: 4.25, row: 4, col: 4, keyIndex: 69, hidCode: 6 },
    { id: 'KeyV', label: 'V', width: 1, height: 1, x: 5.25, y: 4.25, row: 4, col: 5, keyIndex: 81, hidCode: 25 },
    { id: 'KeyB', label: 'B', width: 1, height: 1, x: 6.25, y: 4.25, row: 4, col: 6, keyIndex: 28, hidCode: 5 },
    { id: 'KeyN', label: 'N', width: 1, height: 1, x: 7.25, y: 4.25, row: 4, col: 7, keyIndex: 16, hidCode: 17 },
    { id: 'KeyM', label: 'M', width: 1, height: 1, x: 8.25, y: 4.25, row: 4, col: 8, keyIndex: 4, hidCode: 16 },
    { id: 'Comma', label: ',', sub: '<', width: 1, height: 1, x: 9.25, y: 4.25, row: 4, col: 9, keyIndex: 64, hidCode: 54 },
    { id: 'Period', label: '.', sub: '>', width: 1, height: 1, x: 10.25, y: 4.25, row: 4, col: 10, keyIndex: 22, hidCode: 55 },
    { id: 'Slash', label: '/', sub: '?', width: 1, height: 1, x: 11.25, y: 4.25, row: 4, col: 11, keyIndex: 94, hidCode: 56 },
    { id: 'ShiftRight', label: 'Shift', width: 1.75, height: 1, x: 12.25, y: 4.25, row: 4, col: 12, keyIndex: 82, hidCode: 229 },
    { id: 'ArrowUp', label: '↑', width: 1, height: 1, x: 14, y: 4.25, row: 4, col: 13, keyIndex: 85, hidCode: 82, isArrow: true },
  ]),
  // Row 5: 底行 + 方向键 (9 键)
  Object.freeze([
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, height: 1, x: 0, y: 5.25, row: 5, col: 0, keyIndex: 19, hidCode: 224 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, height: 1, x: 1.25, y: 5.25, row: 5, col: 1, keyIndex: 7, hidCode: 227 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, height: 1, x: 2.5, y: 5.25, row: 5, col: 2, keyIndex: 67, hidCode: 226 },
    { id: 'Space', label: 'Space', width: 6.25, height: 1, x: 3.75, y: 5.25, row: 5, col: 6, keyIndex: 93, hidCode: 44 },
    { id: 'Fn', label: 'Fn', width: 1.25, height: 1, x: 10, y: 5.25, row: 5, col: 9, keyIndex: 70, hidCode: 255, isFn: true },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, height: 1, x: 11.25, y: 5.25, row: 5, col: 10, keyIndex: 37, hidCode: 228 },
    { id: 'ArrowLeft', label: '←', width: 1, height: 1, x: 13, y: 5.25, row: 5, col: 12, keyIndex: 61, hidCode: 80, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, height: 1, x: 14, y: 5.25, row: 5, col: 13, keyIndex: 73, hidCode: 81, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, height: 1, x: 15, y: 5.25, row: 5, col: 14, keyIndex: 49, hidCode: 79, isArrow: true },
  ]),
]);

// ============================================================================
// 官方验证硬件 keyIndex 映射表（hidCode -> keyIndex，源自原厂默认按键矩阵）
// ============================================================================

const KM_ACE60 = Object.freeze({
  4: 8, 5: 29, 6: 13, 7: 9, 8: 1, 9: 50, 10: 10, 11: 18, 12: 35, 13: 38, 14: 22, 15: 39,
  16: 46, 17: 54, 18: 11, 19: 19, 20: 0, 21: 17, 22: 49, 23: 34, 24: 51, 25: 5, 26: 57, 27: 21,
  28: 2, 29: 16, 30: 24, 31: 41, 32: 33, 33: 25, 34: 42, 35: 58, 36: 26, 37: 43, 38: 59, 39: 27,
  40: 4, 41: 40, 42: 36, 43: 56, 44: 62, 45: 3, 46: 44, 47: 60, 48: 52, 49: 28, 51: 55, 52: 63,
  54: 14, 55: 6, 56: 47, 57: 48, 101: 15, 224: 37, 225: 32, 226: 45, 227: 61, 228: 31, 229: 23, 230: 30,
  255: 7,
});
const KM_ACE68 = Object.freeze({
  4: 10, 5: 35, 6: 15, 7: 11, 8: 1, 9: 62, 10: 12, 11: 22, 12: 43, 13: 46, 14: 26, 15: 47,
  16: 56, 17: 66, 18: 13, 19: 23, 20: 0, 21: 21, 22: 61, 23: 42, 24: 63, 25: 5, 26: 71, 27: 25,
  28: 2, 29: 20, 30: 30, 31: 51, 32: 41, 33: 31, 34: 52, 35: 72, 36: 32, 37: 53, 38: 73, 39: 33,
  40: 48, 41: 50, 42: 44, 43: 70, 44: 76, 45: 3, 46: 54, 47: 64, 48: 74, 49: 14, 51: 67, 52: 77,
  54: 16, 55: 6, 56: 57, 57: 60, 73: 34, 75: 24, 76: 4, 78: 28, 79: 18, 80: 58, 81: 78, 82: 68,
  135: 17, 224: 45, 225: 40, 226: 55, 227: 75, 228: 37, 229: 27, 230: 36, 255: 7,
});
const KM_ACE68_TURBO = Object.freeze({
  4: 14, 5: 66, 6: 46, 7: 34, 8: 32, 9: 44, 10: 54, 11: 64, 12: 3, 13: 74, 14: 5, 15: 15,
  16: 7, 17: 76, 18: 13, 19: 23, 20: 12, 21: 42, 22: 24, 23: 52, 24: 72, 25: 56, 26: 22, 27: 36,
  28: 62, 29: 26, 30: 10, 31: 20, 32: 30, 33: 40, 34: 50, 35: 60, 36: 70, 37: 1, 38: 11, 39: 21,
  40: 45, 41: 0, 42: 51, 43: 2, 44: 38, 45: 31, 46: 41, 47: 33, 48: 43, 49: 53, 51: 25, 52: 35,
  54: 17, 55: 27, 56: 37, 57: 4, 73: 71, 75: 55, 76: 63, 78: 65, 79: 77, 80: 78, 81: 67, 82: 57,
  224: 8, 225: 6, 226: 28, 227: 18, 228: 68, 229: 47, 230: 48, 252: 80, 255: 58, 3809: 81,
});
const KM_ACE68_V2 = Object.freeze({
  4: 81, 5: 69, 6: 29, 7: 82, 8: 0, 9: 58, 10: 36, 11: 56, 12: 7, 13: 3, 14: 41, 15: 12,
  16: 23, 17: 43, 18: 25, 19: 45, 20: 4, 21: 40, 22: 80, 23: 18, 24: 47, 25: 9, 26: 83, 27: 49,
  28: 16, 29: 44, 30: 64, 31: 22, 32: 2, 33: 60, 34: 38, 35: 78, 36: 76, 37: 27, 38: 67, 39: 65,
  40: 34, 41: 26, 42: 8, 43: 66, 44: 63, 45: 5, 46: 28, 47: 68, 48: 48, 49: 30, 51: 52, 52: 72,
  54: 21, 55: 1, 56: 32, 57: 46, 73: 55, 75: 10, 76: 70, 78: 50, 79: 13, 80: 33, 81: 73, 82: 53,
  224: 11, 225: 6, 226: 31, 227: 71, 228: 74, 229: 54, 230: 61, 252: 84, 255: 14,
});
const KM_ACE68_AIR2 = Object.freeze({
  4: 72, 5: 66, 6: 30, 7: 75, 8: 6, 9: 44, 10: 19, 11: 37, 12: 3, 13: 16, 14: 50, 15: 11,
  16: 34, 17: 52, 18: 23, 19: 41, 20: 2, 21: 42, 22: 73, 23: 8, 24: 39, 25: 12, 26: 74, 27: 48,
  28: 1, 29: 38, 30: 56, 31: 22, 32: 4, 33: 60, 34: 26, 35: 62, 36: 55, 37: 21, 38: 57, 39: 59,
  40: 31, 41: 18, 42: 7, 43: 54, 44: 70, 45: 5, 46: 25, 47: 61, 48: 43, 49: 27, 51: 47, 52: 65,
  54: 32, 55: 14, 56: 29, 57: 36, 73: 53, 75: 9, 76: 63, 78: 45, 79: 15, 80: 33, 81: 69, 82: 51,
  224: 10, 225: 0, 226: 28, 227: 64, 228: 67, 229: 49, 230: 68, 252: 76, 255: 13,
});
const KM_ACE75 = Object.freeze({
  4: 88, 5: 37, 6: 16, 7: 91, 8: 56, 9: 35, 10: 57, 11: 81, 12: 5, 13: 15, 14: 83, 15: 39,
  16: 17, 17: 59, 18: 29, 19: 48, 20: 9, 21: 63, 22: 89, 23: 19, 24: 43, 25: 79, 26: 90, 27: 82,
  28: 65, 29: 86, 30: 11, 31: 55, 32: 34, 33: 14, 34: 80, 35: 85, 36: 87, 37: 49, 38: 51, 39: 73,
  40: 46, 41: 31, 42: 50, 43: 53, 44: 13, 45: 70, 46: 28, 47: 4, 48: 45, 49: 1, 51: 44, 52: 0,
  53: 75, 54: 61, 55: 66, 56: 2, 57: 18, 58: 77, 59: 33, 60: 78, 61: 58, 62: 36, 63: 41, 64: 21,
  65: 27, 66: 71, 67: 7, 68: 26, 69: 6, 74: 69, 75: 74, 76: 8, 77: 67, 78: 30, 79: 54, 80: 68,
  81: 32, 82: 10, 224: 40, 225: 62, 226: 20, 227: 84, 228: 52, 229: 24, 252: 93, 255: 22, 3809: 92,
});
const KM_JET75 = Object.freeze({
  4: 37, 5: 53, 6: 51, 7: 39, 8: 27, 9: 40, 10: 41, 11: 42, 12: 32, 13: 43, 14: 44, 15: 45,
  16: 55, 17: 54, 18: 33, 19: 34, 20: 25, 21: 28, 22: 38, 23: 29, 24: 31, 25: 52, 26: 26, 27: 50,
  28: 30, 29: 49, 30: 13, 31: 14, 32: 15, 33: 16, 34: 17, 35: 18, 36: 19, 37: 20, 38: 21, 39: 22,
  40: 71, 41: 0, 42: 74, 43: 24, 44: 63, 45: 23, 46: 73, 47: 35, 48: 76, 49: 77, 51: 46, 52: 47,
  53: 12, 54: 56, 55: 57, 56: 58, 57: 36, 58: 1, 59: 2, 60: 3, 61: 4, 62: 5, 63: 6, 64: 7,
  65: 8, 66: 9, 67: 10, 68: 11, 69: 72, 74: 79, 75: 80, 76: 78, 78: 81, 79: 70, 80: 67, 81: 68,
  82: 69, 224: 60, 225: 48, 226: 62, 227: 61, 228: 65, 229: 59, 255: 64,
});
const KM_MIX87 = Object.freeze({
  4: 37, 5: 53, 6: 51, 7: 39, 8: 27, 9: 40, 10: 41, 11: 42, 12: 32, 13: 43, 14: 44, 15: 45,
  16: 55, 17: 54, 18: 33, 19: 34, 20: 25, 21: 28, 22: 38, 23: 29, 24: 31, 25: 52, 26: 26, 27: 50,
  28: 30, 29: 49, 30: 13, 31: 14, 32: 15, 33: 16, 34: 17, 35: 18, 36: 19, 37: 20, 38: 21, 39: 22,
  40: 71, 41: 0, 42: 74, 43: 24, 44: 63, 45: 23, 46: 73, 47: 35, 48: 76, 49: 77, 51: 46, 52: 47,
  53: 12, 54: 56, 55: 57, 56: 58, 57: 36, 58: 1, 59: 2, 60: 3, 61: 4, 62: 5, 63: 6, 64: 7,
  65: 8, 66: 9, 67: 10, 68: 11, 69: 72, 70: 75, 71: 78, 72: 79, 73: 80, 74: 81, 75: 82, 76: 83,
  77: 84, 78: 85, 79: 70, 80: 67, 81: 68, 82: 69, 101: 86, 224: 60, 225: 48, 226: 62, 227: 61, 228: 66,
  229: 59, 230: 64, 251: 89, 252: 88, 253: 87, 255: 65, 3809: 90,
});
const KM_ZERO75X = Object.freeze({
  4: 10, 5: 26, 6: 6, 7: 11, 8: 1, 9: 62, 10: 12, 11: 22, 12: 43, 13: 47, 14: 27, 15: 48,
  16: 57, 17: 67, 18: 13, 19: 23, 20: 0, 21: 21, 22: 61, 23: 42, 24: 63, 25: 36, 26: 71, 27: 16,
  28: 2, 29: 20, 30: 30, 31: 51, 32: 41, 33: 31, 34: 52, 35: 72, 36: 32, 37: 53, 38: 73, 39: 33,
  40: 4, 41: 50, 42: 44, 43: 70, 44: 77, 45: 3, 46: 54, 47: 74, 48: 64, 49: 34, 51: 68, 52: 78,
  53: 40, 54: 17, 55: 7, 56: 58, 57: 60, 58: 65, 59: 75, 60: 55, 61: 25, 62: 15, 63: 5, 64: 35,
  65: 45, 66: 69, 67: 79, 68: 59, 69: 49, 74: 19, 75: 14, 76: 9, 78: 24, 79: 39, 80: 8, 81: 29,
  82: 18, 224: 46, 225: 66, 226: 56, 227: 76, 228: 38, 229: 28, 255: 37,
});
const KM_K87S = Object.freeze({
  4: 11, 5: 52, 6: 36, 7: 27, 8: 26, 9: 35, 10: 43, 11: 51, 12: 66, 13: 59, 14: 67, 15: 75,
  16: 68, 17: 60, 18: 74, 19: 82, 20: 10, 21: 34, 22: 19, 23: 42, 24: 58, 25: 44, 26: 18, 27: 28,
  28: 50, 29: 20, 30: 9, 31: 17, 32: 25, 33: 33, 34: 41, 35: 49, 36: 57, 37: 65, 38: 73, 39: 81,
  40: 107, 41: 0, 42: 105, 43: 2, 44: 53, 45: 89, 46: 97, 47: 90, 48: 98, 49: 106, 50: 46, 51: 83,
  52: 91, 53: 1, 54: 76, 55: 84, 56: 92, 57: 3, 58: 8, 59: 16, 60: 24, 61: 32, 62: 40, 63: 48,
  64: 56, 65: 64, 66: 72, 67: 80, 68: 88, 69: 96, 70: 104, 71: 7, 72: 47, 73: 39, 74: 14, 75: 30,
  76: 6, 77: 22, 78: 38, 79: 95, 80: 109, 81: 87, 82: 86, 83: 15, 84: 23, 85: 31, 86: 78, 87: 79,
  89: 94, 90: 102, 91: 110, 92: 55, 93: 63, 94: 71, 95: 54, 96: 62, 97: 70, 98: 103, 99: 111, 101: 93,
  104: 99, 135: 100, 224: 5, 225: 4, 226: 21, 227: 13, 228: 101, 229: 108, 230: 77, 255: 85, 3809: 37,
});
const KM_K99V3 = Object.freeze({
  4: 88, 5: 37, 6: 16, 7: 91, 8: 56, 9: 35, 10: 57, 11: 81, 12: 5, 13: 15, 14: 83, 15: 39,
  16: 17, 17: 59, 18: 29, 19: 48, 20: 9, 21: 63, 22: 89, 23: 19, 24: 43, 25: 79, 26: 90, 27: 82,
  28: 65, 29: 86, 30: 11, 31: 55, 32: 34, 33: 14, 34: 80, 35: 85, 36: 87, 37: 49, 38: 51, 39: 73,
  40: 46, 41: 31, 42: 50, 43: 53, 44: 13, 45: 70, 46: 28, 47: 4, 48: 45, 49: 1, 51: 44, 52: 0,
  53: 75, 54: 61, 55: 66, 56: 2, 57: 18, 58: 77, 59: 33, 60: 78, 61: 58, 62: 36, 63: 41, 64: 21,
  65: 27, 66: 71, 67: 7, 68: 26, 69: 6, 73: 69, 74: 67, 75: 74, 76: 8, 78: 30, 79: 54, 80: 68,
  81: 32, 82: 10, 224: 40, 225: 62, 226: 20, 227: 84, 228: 52, 229: 24, 252: 93, 255: 22, 3809: 92,
});

function makeRangeIndices(start, endExclusive) {
  const arr = [];
  for (let i = start; i < endExclusive; i += 1) arr.push(i);
  return Object.freeze(arr);
}

function applyKeyMap(baseRows, keyMap) {
  return Object.freeze(
    baseRows.map((row) =>
      Object.freeze(
        row.map((k) => {
          const mapped = keyMap[k.hidCode];
          return Object.freeze({
            ...k,
            keyIndex: typeof mapped === 'number' ? mapped : k.keyIndex,
          });
        })
      )
    )
  );
}

// 标准 ANSI 60% 61 键几何模板（God 60 / Ace 60）
const ANSI_60_BASE_ROWS = [
  [
    { id: 'Escape', label: 'Esc', width: 1, height: 1, x: 0, y: 0, row: 0, col: 0, hidCode: 41 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, height: 1, x: 1, y: 0, row: 0, col: 1, hidCode: 30 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, height: 1, x: 2, y: 0, row: 0, col: 2, hidCode: 31 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, height: 1, x: 3, y: 0, row: 0, col: 3, hidCode: 32 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, height: 1, x: 4, y: 0, row: 0, col: 4, hidCode: 33 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, height: 1, x: 5, y: 0, row: 0, col: 5, hidCode: 34 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, height: 1, x: 6, y: 0, row: 0, col: 6, hidCode: 35 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, height: 1, x: 7, y: 0, row: 0, col: 7, hidCode: 36 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, height: 1, x: 8, y: 0, row: 0, col: 8, hidCode: 37 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, height: 1, x: 9, y: 0, row: 0, col: 9, hidCode: 38 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, height: 1, x: 10, y: 0, row: 0, col: 10, hidCode: 39 },
    { id: 'Minus', label: '-', sub: '_', width: 1, height: 1, x: 11, y: 0, row: 0, col: 11, hidCode: 45 },
    { id: 'Equal', label: '=', sub: '+', width: 1, height: 1, x: 12, y: 0, row: 0, col: 12, hidCode: 46 },
    { id: 'Backspace', label: 'Bksp', sub: '⌫', width: 2, height: 1, x: 13, y: 0, row: 0, col: 13, hidCode: 42 },
  ],
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, height: 1, x: 0, y: 1, row: 1, col: 0, hidCode: 43 },
    { id: 'KeyQ', label: 'Q', width: 1, height: 1, x: 1.5, y: 1, row: 1, col: 1, hidCode: 20 },
    { id: 'KeyW', label: 'W', width: 1, height: 1, x: 2.5, y: 1, row: 1, col: 2, hidCode: 26 },
    { id: 'KeyE', label: 'E', width: 1, height: 1, x: 3.5, y: 1, row: 1, col: 3, hidCode: 8 },
    { id: 'KeyR', label: 'R', width: 1, height: 1, x: 4.5, y: 1, row: 1, col: 4, hidCode: 21 },
    { id: 'KeyT', label: 'T', width: 1, height: 1, x: 5.5, y: 1, row: 1, col: 5, hidCode: 23 },
    { id: 'KeyY', label: 'Y', width: 1, height: 1, x: 6.5, y: 1, row: 1, col: 6, hidCode: 28 },
    { id: 'KeyU', label: 'U', width: 1, height: 1, x: 7.5, y: 1, row: 1, col: 7, hidCode: 24 },
    { id: 'KeyI', label: 'I', width: 1, height: 1, x: 8.5, y: 1, row: 1, col: 8, hidCode: 12 },
    { id: 'KeyO', label: 'O', width: 1, height: 1, x: 9.5, y: 1, row: 1, col: 9, hidCode: 18 },
    { id: 'KeyP', label: 'P', width: 1, height: 1, x: 10.5, y: 1, row: 1, col: 10, hidCode: 19 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, height: 1, x: 11.5, y: 1, row: 1, col: 11, hidCode: 47 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, height: 1, x: 12.5, y: 1, row: 1, col: 12, hidCode: 48 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, height: 1, x: 13.5, y: 1, row: 1, col: 13, hidCode: 49 },
  ],
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, height: 1, x: 0, y: 2, row: 2, col: 0, hidCode: 57 },
    { id: 'KeyA', label: 'A', width: 1, height: 1, x: 1.75, y: 2, row: 2, col: 1, hidCode: 4 },
    { id: 'KeyS', label: 'S', width: 1, height: 1, x: 2.75, y: 2, row: 2, col: 2, hidCode: 22 },
    { id: 'KeyD', label: 'D', width: 1, height: 1, x: 3.75, y: 2, row: 2, col: 3, hidCode: 7 },
    { id: 'KeyF', label: 'F', width: 1, height: 1, x: 4.75, y: 2, row: 2, col: 4, hidCode: 9 },
    { id: 'KeyG', label: 'G', width: 1, height: 1, x: 5.75, y: 2, row: 2, col: 5, hidCode: 10 },
    { id: 'KeyH', label: 'H', width: 1, height: 1, x: 6.75, y: 2, row: 2, col: 6, hidCode: 11 },
    { id: 'KeyJ', label: 'J', width: 1, height: 1, x: 7.75, y: 2, row: 2, col: 7, hidCode: 13 },
    { id: 'KeyK', label: 'K', width: 1, height: 1, x: 8.75, y: 2, row: 2, col: 8, hidCode: 14 },
    { id: 'KeyL', label: 'L', width: 1, height: 1, x: 9.75, y: 2, row: 2, col: 9, hidCode: 15 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, height: 1, x: 10.75, y: 2, row: 2, col: 10, hidCode: 51 },
    { id: 'Quote', label: "'", sub: '"', width: 1, height: 1, x: 11.75, y: 2, row: 2, col: 11, hidCode: 52 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, height: 1, x: 12.75, y: 2, row: 2, col: 12, hidCode: 40 },
  ],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, height: 1, x: 0, y: 3, row: 3, col: 0, hidCode: 225 },
    { id: 'KeyZ', label: 'Z', width: 1, height: 1, x: 2.25, y: 3, row: 3, col: 1, hidCode: 29 },
    { id: 'KeyX', label: 'X', width: 1, height: 1, x: 3.25, y: 3, row: 3, col: 2, hidCode: 27 },
    { id: 'KeyC', label: 'C', width: 1, height: 1, x: 4.25, y: 3, row: 3, col: 3, hidCode: 6 },
    { id: 'KeyV', label: 'V', width: 1, height: 1, x: 5.25, y: 3, row: 3, col: 4, hidCode: 25 },
    { id: 'KeyB', label: 'B', width: 1, height: 1, x: 6.25, y: 3, row: 3, col: 5, hidCode: 5 },
    { id: 'KeyN', label: 'N', width: 1, height: 1, x: 7.25, y: 3, row: 3, col: 6, hidCode: 17 },
    { id: 'KeyM', label: 'M', width: 1, height: 1, x: 8.25, y: 3, row: 3, col: 7, hidCode: 16 },
    { id: 'Comma', label: ',', sub: '<', width: 1, height: 1, x: 9.25, y: 3, row: 3, col: 8, hidCode: 54 },
    { id: 'Period', label: '.', sub: '>', width: 1, height: 1, x: 10.25, y: 3, row: 3, col: 9, hidCode: 55 },
    { id: 'Slash', label: '/', sub: '?', width: 1, height: 1, x: 11.25, y: 3, row: 3, col: 10, hidCode: 56 },
    { id: 'ShiftRight', label: 'Shift', width: 2.75, height: 1, x: 12.25, y: 3, row: 3, col: 11, hidCode: 229 },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, height: 1, x: 0, y: 4, row: 4, col: 0, hidCode: 224 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, height: 1, x: 1.25, y: 4, row: 4, col: 1, hidCode: 227 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, height: 1, x: 2.5, y: 4, row: 4, col: 2, hidCode: 226 },
    { id: 'Space', label: 'Space', width: 6.25, height: 1, x: 3.75, y: 4, row: 4, col: 3, hidCode: 44 },
    { id: 'AltRight', label: 'Alt', width: 1.25, height: 1, x: 10, y: 4, row: 4, col: 4, hidCode: 230 },
    { id: 'ContextMenu', label: 'Menu', width: 1.25, height: 1, x: 11.25, y: 4, row: 4, col: 5, hidCode: 101 },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, height: 1, x: 12.5, y: 4, row: 4, col: 6, hidCode: 228 },
    { id: 'Fn', label: 'Fn', width: 1.25, height: 1, x: 13.75, y: 4, row: 4, col: 7, hidCode: 255, isFn: true },
  ],
];

// 标准 65% 68 键几何模板（Ace 68 全系）
const ANSI_68_BASE_ROWS = [
  [
    { id: 'Escape', label: 'Esc', width: 1, height: 1, x: 0, y: 0, row: 0, col: 0, hidCode: 41 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, height: 1, x: 1, y: 0, row: 0, col: 1, hidCode: 30 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, height: 1, x: 2, y: 0, row: 0, col: 2, hidCode: 31 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, height: 1, x: 3, y: 0, row: 0, col: 3, hidCode: 32 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, height: 1, x: 4, y: 0, row: 0, col: 4, hidCode: 33 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, height: 1, x: 5, y: 0, row: 0, col: 5, hidCode: 34 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, height: 1, x: 6, y: 0, row: 0, col: 6, hidCode: 35 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, height: 1, x: 7, y: 0, row: 0, col: 7, hidCode: 36 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, height: 1, x: 8, y: 0, row: 0, col: 8, hidCode: 37 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, height: 1, x: 9, y: 0, row: 0, col: 9, hidCode: 38 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, height: 1, x: 10, y: 0, row: 0, col: 10, hidCode: 39 },
    { id: 'Minus', label: '-', sub: '_', width: 1, height: 1, x: 11, y: 0, row: 0, col: 11, hidCode: 45 },
    { id: 'Equal', label: '=', sub: '+', width: 1, height: 1, x: 12, y: 0, row: 0, col: 12, hidCode: 46 },
    { id: 'Backspace', label: 'Bksp', sub: '⌫', width: 2, height: 1, x: 13, y: 0, row: 0, col: 13, hidCode: 42 },
    { id: 'Insert', label: 'Ins', width: 1, height: 1, x: 15, y: 0, row: 0, col: 14, hidCode: 73, isNav: true },
  ],
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, height: 1, x: 0, y: 1, row: 1, col: 0, hidCode: 43 },
    { id: 'KeyQ', label: 'Q', width: 1, height: 1, x: 1.5, y: 1, row: 1, col: 1, hidCode: 20 },
    { id: 'KeyW', label: 'W', width: 1, height: 1, x: 2.5, y: 1, row: 1, col: 2, hidCode: 26 },
    { id: 'KeyE', label: 'E', width: 1, height: 1, x: 3.5, y: 1, row: 1, col: 3, hidCode: 8 },
    { id: 'KeyR', label: 'R', width: 1, height: 1, x: 4.5, y: 1, row: 1, col: 4, hidCode: 21 },
    { id: 'KeyT', label: 'T', width: 1, height: 1, x: 5.5, y: 1, row: 1, col: 5, hidCode: 23 },
    { id: 'KeyY', label: 'Y', width: 1, height: 1, x: 6.5, y: 1, row: 1, col: 6, hidCode: 28 },
    { id: 'KeyU', label: 'U', width: 1, height: 1, x: 7.5, y: 1, row: 1, col: 7, hidCode: 24 },
    { id: 'KeyI', label: 'I', width: 1, height: 1, x: 8.5, y: 1, row: 1, col: 8, hidCode: 12 },
    { id: 'KeyO', label: 'O', width: 1, height: 1, x: 9.5, y: 1, row: 1, col: 9, hidCode: 18 },
    { id: 'KeyP', label: 'P', width: 1, height: 1, x: 10.5, y: 1, row: 1, col: 10, hidCode: 19 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, height: 1, x: 11.5, y: 1, row: 1, col: 11, hidCode: 47 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, height: 1, x: 12.5, y: 1, row: 1, col: 12, hidCode: 48 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, height: 1, x: 13.5, y: 1, row: 1, col: 13, hidCode: 49 },
    { id: 'Delete', label: 'Del', width: 1, height: 1, x: 15, y: 1, row: 1, col: 14, hidCode: 76, isNav: true },
  ],
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, height: 1, x: 0, y: 2, row: 2, col: 0, hidCode: 57 },
    { id: 'KeyA', label: 'A', width: 1, height: 1, x: 1.75, y: 2, row: 2, col: 1, hidCode: 4 },
    { id: 'KeyS', label: 'S', width: 1, height: 1, x: 2.75, y: 2, row: 2, col: 2, hidCode: 22 },
    { id: 'KeyD', label: 'D', width: 1, height: 1, x: 3.75, y: 2, row: 2, col: 3, hidCode: 7 },
    { id: 'KeyF', label: 'F', width: 1, height: 1, x: 4.75, y: 2, row: 2, col: 4, hidCode: 9 },
    { id: 'KeyG', label: 'G', width: 1, height: 1, x: 5.75, y: 2, row: 2, col: 5, hidCode: 10 },
    { id: 'KeyH', label: 'H', width: 1, height: 1, x: 6.75, y: 2, row: 2, col: 6, hidCode: 11 },
    { id: 'KeyJ', label: 'J', width: 1, height: 1, x: 7.75, y: 2, row: 2, col: 7, hidCode: 13 },
    { id: 'KeyK', label: 'K', width: 1, height: 1, x: 8.75, y: 2, row: 2, col: 8, hidCode: 14 },
    { id: 'KeyL', label: 'L', width: 1, height: 1, x: 9.75, y: 2, row: 2, col: 9, hidCode: 15 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, height: 1, x: 10.75, y: 2, row: 2, col: 10, hidCode: 51 },
    { id: 'Quote', label: "'", sub: '"', width: 1, height: 1, x: 11.75, y: 2, row: 2, col: 11, hidCode: 52 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, height: 1, x: 12.75, y: 2, row: 2, col: 12, hidCode: 40 },
    { id: 'PageUp', label: 'PgUp', width: 1, height: 1, x: 15, y: 2, row: 2, col: 13, hidCode: 75, isNav: true },
  ],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, height: 1, x: 0, y: 3, row: 3, col: 0, hidCode: 225 },
    { id: 'KeyZ', label: 'Z', width: 1, height: 1, x: 2.25, y: 3, row: 3, col: 1, hidCode: 29 },
    { id: 'KeyX', label: 'X', width: 1, height: 1, x: 3.25, y: 3, row: 3, col: 2, hidCode: 27 },
    { id: 'KeyC', label: 'C', width: 1, height: 1, x: 4.25, y: 3, row: 3, col: 3, hidCode: 6 },
    { id: 'KeyV', label: 'V', width: 1, height: 1, x: 5.25, y: 3, row: 3, col: 4, hidCode: 25 },
    { id: 'KeyB', label: 'B', width: 1, height: 1, x: 6.25, y: 3, row: 3, col: 5, hidCode: 5 },
    { id: 'KeyN', label: 'N', width: 1, height: 1, x: 7.25, y: 3, row: 3, col: 6, hidCode: 17 },
    { id: 'KeyM', label: 'M', width: 1, height: 1, x: 8.25, y: 3, row: 3, col: 7, hidCode: 16 },
    { id: 'Comma', label: ',', sub: '<', width: 1, height: 1, x: 9.25, y: 3, row: 3, col: 8, hidCode: 54 },
    { id: 'Period', label: '.', sub: '>', width: 1, height: 1, x: 10.25, y: 3, row: 3, col: 9, hidCode: 55 },
    { id: 'Slash', label: '/', sub: '?', width: 1, height: 1, x: 11.25, y: 3, row: 3, col: 10, hidCode: 56 },
    { id: 'ShiftRight', label: 'Shift', width: 1.75, height: 1, x: 12.25, y: 3, row: 3, col: 11, hidCode: 229 },
    { id: 'ArrowUp', label: '↑', width: 1, height: 1, x: 14, y: 3, row: 3, col: 12, hidCode: 82, isArrow: true },
    { id: 'PageDown', label: 'PgDn', width: 1, height: 1, x: 15, y: 3, row: 3, col: 13, hidCode: 78, isNav: true },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, height: 1, x: 0, y: 4, row: 4, col: 0, hidCode: 224 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, height: 1, x: 1.25, y: 4, row: 4, col: 1, hidCode: 227 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, height: 1, x: 2.5, y: 4, row: 4, col: 2, hidCode: 226 },
    { id: 'Space', label: 'Space', width: 6.25, height: 1, x: 3.75, y: 4, row: 4, col: 3, hidCode: 44 },
    { id: 'AltRight', label: 'Alt', width: 1, height: 1, x: 10, y: 4, row: 4, col: 4, hidCode: 230 },
    { id: 'Fn', label: 'Fn', width: 1, height: 1, x: 11, y: 4, row: 4, col: 5, hidCode: 255, isFn: true },
    { id: 'ControlRight', label: 'Ctrl', width: 1, height: 1, x: 12, y: 4, row: 4, col: 6, hidCode: 228 },
    { id: 'ArrowLeft', label: '←', width: 1, height: 1, x: 13, y: 4, row: 4, col: 7, hidCode: 80, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, height: 1, x: 14, y: 4, row: 4, col: 8, hidCode: 81, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, height: 1, x: 15, y: 4, row: 4, col: 9, hidCode: 79, isArrow: true },
  ],
];

// 标准 75% 81 键几何模板（Ace 75 / Jet 75 / Zero 75X）
const ANSI_75_BASE_ROWS = [
  [
    { id: 'Escape', label: 'Esc', width: 1, height: 1, x: 0, y: 0, row: 0, col: 0, hidCode: 41 },
    { id: 'F1', label: 'F1', width: 1, height: 1, x: 1.25, y: 0, row: 0, col: 1, hidCode: 58 },
    { id: 'F2', label: 'F2', width: 1, height: 1, x: 2.25, y: 0, row: 0, col: 2, hidCode: 59 },
    { id: 'F3', label: 'F3', width: 1, height: 1, x: 3.25, y: 0, row: 0, col: 3, hidCode: 60 },
    { id: 'F4', label: 'F4', width: 1, height: 1, x: 4.25, y: 0, row: 0, col: 4, hidCode: 61 },
    { id: 'F5', label: 'F5', width: 1, height: 1, x: 5.5, y: 0, row: 0, col: 5, hidCode: 62 },
    { id: 'F6', label: 'F6', width: 1, height: 1, x: 6.5, y: 0, row: 0, col: 6, hidCode: 63 },
    { id: 'F7', label: 'F7', width: 1, height: 1, x: 7.5, y: 0, row: 0, col: 7, hidCode: 64 },
    { id: 'F8', label: 'F8', width: 1, height: 1, x: 8.5, y: 0, row: 0, col: 8, hidCode: 65 },
    { id: 'F9', label: 'F9', width: 1, height: 1, x: 9.75, y: 0, row: 0, col: 9, hidCode: 66 },
    { id: 'F10', label: 'F10', width: 1, height: 1, x: 10.75, y: 0, row: 0, col: 10, hidCode: 67 },
    { id: 'F11', label: 'F11', width: 1, height: 1, x: 11.75, y: 0, row: 0, col: 11, hidCode: 68 },
    { id: 'F12', label: 'F12', width: 1, height: 1, x: 12.75, y: 0, row: 0, col: 12, hidCode: 69 },
    { id: 'Delete', label: 'Del', width: 1, height: 1, x: 14, y: 0, row: 0, col: 13, hidCode: 76, isNav: true },
  ],
  [
    { id: 'Backquote', label: '`', sub: '~', width: 1, height: 1, x: 0, y: 1.25, row: 1, col: 0, hidCode: 53 },
    { id: 'Digit1', label: '1', sub: '!', width: 1, height: 1, x: 1, y: 1.25, row: 1, col: 1, hidCode: 30 },
    { id: 'Digit2', label: '2', sub: '@', width: 1, height: 1, x: 2, y: 1.25, row: 1, col: 2, hidCode: 31 },
    { id: 'Digit3', label: '3', sub: '#', width: 1, height: 1, x: 3, y: 1.25, row: 1, col: 3, hidCode: 32 },
    { id: 'Digit4', label: '4', sub: '$', width: 1, height: 1, x: 4, y: 1.25, row: 1, col: 4, hidCode: 33 },
    { id: 'Digit5', label: '5', sub: '%', width: 1, height: 1, x: 5, y: 1.25, row: 1, col: 5, hidCode: 34 },
    { id: 'Digit6', label: '6', sub: '^', width: 1, height: 1, x: 6, y: 1.25, row: 1, col: 6, hidCode: 35 },
    { id: 'Digit7', label: '7', sub: '&', width: 1, height: 1, x: 7, y: 1.25, row: 1, col: 7, hidCode: 36 },
    { id: 'Digit8', label: '8', sub: '*', width: 1, height: 1, x: 8, y: 1.25, row: 1, col: 8, hidCode: 37 },
    { id: 'Digit9', label: '9', sub: '(', width: 1, height: 1, x: 9, y: 1.25, row: 1, col: 9, hidCode: 38 },
    { id: 'Digit0', label: '0', sub: ')', width: 1, height: 1, x: 10, y: 1.25, row: 1, col: 10, hidCode: 39 },
    { id: 'Minus', label: '-', sub: '_', width: 1, height: 1, x: 11, y: 1.25, row: 1, col: 11, hidCode: 45 },
    { id: 'Equal', label: '=', sub: '+', width: 1, height: 1, x: 12, y: 1.25, row: 1, col: 12, hidCode: 46 },
    { id: 'Backspace', label: 'Bksp', sub: '⌫', width: 2, height: 1, x: 13, y: 1.25, row: 1, col: 13, hidCode: 42 },
    { id: 'Home', label: 'Home', width: 1, height: 1, x: 15, y: 1.25, row: 1, col: 14, hidCode: 74, isNav: true },
  ],
  [
    { id: 'Tab', label: 'Tab', sub: '⇥', width: 1.5, height: 1, x: 0, y: 2.25, row: 2, col: 0, hidCode: 43 },
    { id: 'KeyQ', label: 'Q', width: 1, height: 1, x: 1.5, y: 2.25, row: 2, col: 1, hidCode: 20 },
    { id: 'KeyW', label: 'W', width: 1, height: 1, x: 2.5, y: 2.25, row: 2, col: 2, hidCode: 26 },
    { id: 'KeyE', label: 'E', width: 1, height: 1, x: 3.5, y: 2.25, row: 2, col: 3, hidCode: 8 },
    { id: 'KeyR', label: 'R', width: 1, height: 1, x: 4.5, y: 2.25, row: 2, col: 4, hidCode: 21 },
    { id: 'KeyT', label: 'T', width: 1, height: 1, x: 5.5, y: 2.25, row: 2, col: 5, hidCode: 23 },
    { id: 'KeyY', label: 'Y', width: 1, height: 1, x: 6.5, y: 2.25, row: 2, col: 6, hidCode: 28 },
    { id: 'KeyU', label: 'U', width: 1, height: 1, x: 7.5, y: 2.25, row: 2, col: 7, hidCode: 24 },
    { id: 'KeyI', label: 'I', width: 1, height: 1, x: 8.5, y: 2.25, row: 2, col: 8, hidCode: 12 },
    { id: 'KeyO', label: 'O', width: 1, height: 1, x: 9.5, y: 2.25, row: 2, col: 9, hidCode: 18 },
    { id: 'KeyP', label: 'P', width: 1, height: 1, x: 10.5, y: 2.25, row: 2, col: 10, hidCode: 19 },
    { id: 'BracketLeft', label: '[', sub: '{', width: 1, height: 1, x: 11.5, y: 2.25, row: 2, col: 11, hidCode: 47 },
    { id: 'BracketRight', label: ']', sub: '}', width: 1, height: 1, x: 12.5, y: 2.25, row: 2, col: 12, hidCode: 48 },
    { id: 'Backslash', label: '\\', sub: '|', width: 1.5, height: 1, x: 13.5, y: 2.25, row: 2, col: 13, hidCode: 49 },
    { id: 'PageUp', label: 'PgUp', width: 1, height: 1, x: 15, y: 2.25, row: 2, col: 14, hidCode: 75, isNav: true },
  ],
  [
    { id: 'CapsLock', label: 'Caps', sub: '⇪', width: 1.75, height: 1, x: 0, y: 3.25, row: 3, col: 0, hidCode: 57 },
    { id: 'KeyA', label: 'A', width: 1, height: 1, x: 1.75, y: 3.25, row: 3, col: 1, hidCode: 4 },
    { id: 'KeyS', label: 'S', width: 1, height: 1, x: 2.75, y: 3.25, row: 3, col: 2, hidCode: 22 },
    { id: 'KeyD', label: 'D', width: 1, height: 1, x: 3.75, y: 3.25, row: 3, col: 3, hidCode: 7 },
    { id: 'KeyF', label: 'F', width: 1, height: 1, x: 4.75, y: 3.25, row: 3, col: 4, hidCode: 9 },
    { id: 'KeyG', label: 'G', width: 1, height: 1, x: 5.75, y: 3.25, row: 3, col: 5, hidCode: 10 },
    { id: 'KeyH', label: 'H', width: 1, height: 1, x: 6.75, y: 3.25, row: 3, col: 6, hidCode: 11 },
    { id: 'KeyJ', label: 'J', width: 1, height: 1, x: 7.75, y: 3.25, row: 3, col: 7, hidCode: 13 },
    { id: 'KeyK', label: 'K', width: 1, height: 1, x: 8.75, y: 3.25, row: 3, col: 8, hidCode: 14 },
    { id: 'KeyL', label: 'L', width: 1, height: 1, x: 9.75, y: 3.25, row: 3, col: 9, hidCode: 15 },
    { id: 'Semicolon', label: ';', sub: ':', width: 1, height: 1, x: 10.75, y: 3.25, row: 3, col: 10, hidCode: 51 },
    { id: 'Quote', label: "'", sub: '"', width: 1, height: 1, x: 11.75, y: 3.25, row: 3, col: 11, hidCode: 52 },
    { id: 'Enter', label: 'Enter', sub: '↵', width: 2.25, height: 1, x: 12.75, y: 3.25, row: 3, col: 12, hidCode: 40 },
    { id: 'PageDown', label: 'PgDn', width: 1, height: 1, x: 15, y: 3.25, row: 3, col: 13, hidCode: 78, isNav: true },
  ],
  [
    { id: 'ShiftLeft', label: 'Shift', width: 2.25, height: 1, x: 0, y: 4.25, row: 4, col: 0, hidCode: 225 },
    { id: 'KeyZ', label: 'Z', width: 1, height: 1, x: 2.25, y: 4.25, row: 4, col: 1, hidCode: 29 },
    { id: 'KeyX', label: 'X', width: 1, height: 1, x: 3.25, y: 4.25, row: 4, col: 2, hidCode: 27 },
    { id: 'KeyC', label: 'C', width: 1, height: 1, x: 4.25, y: 4.25, row: 4, col: 3, hidCode: 6 },
    { id: 'KeyV', label: 'V', width: 1, height: 1, x: 5.25, y: 4.25, row: 4, col: 4, hidCode: 25 },
    { id: 'KeyB', label: 'B', width: 1, height: 1, x: 6.25, y: 4.25, row: 4, col: 5, hidCode: 5 },
    { id: 'KeyN', label: 'N', width: 1, height: 1, x: 7.25, y: 4.25, row: 4, col: 6, hidCode: 17 },
    { id: 'KeyM', label: 'M', width: 1, height: 1, x: 8.25, y: 4.25, row: 4, col: 7, hidCode: 16 },
    { id: 'Comma', label: ',', sub: '<', width: 1, height: 1, x: 9.25, y: 4.25, row: 4, col: 8, hidCode: 54 },
    { id: 'Period', label: '.', sub: '>', width: 1, height: 1, x: 10.25, y: 4.25, row: 4, col: 9, hidCode: 55 },
    { id: 'Slash', label: '/', sub: '?', width: 1, height: 1, x: 11.25, y: 4.25, row: 4, col: 10, hidCode: 56 },
    { id: 'ShiftRight', label: 'Shift', width: 1.75, height: 1, x: 12.25, y: 4.25, row: 4, col: 11, hidCode: 229 },
    { id: 'ArrowUp', label: '↑', width: 1, height: 1, x: 14, y: 4.25, row: 4, col: 12, hidCode: 82, isArrow: true },
  ],
  [
    { id: 'ControlLeft', label: 'Ctrl', width: 1.25, height: 1, x: 0, y: 5.25, row: 5, col: 0, hidCode: 224 },
    { id: 'MetaLeft', label: 'Win', width: 1.25, height: 1, x: 1.25, y: 5.25, row: 5, col: 1, hidCode: 227 },
    { id: 'AltLeft', label: 'Alt', width: 1.25, height: 1, x: 2.5, y: 5.25, row: 5, col: 2, hidCode: 226 },
    { id: 'Space', label: 'Space', width: 6.25, height: 1, x: 3.75, y: 5.25, row: 5, col: 3, hidCode: 44 },
    { id: 'Fn', label: 'Fn', width: 1.25, height: 1, x: 10, y: 5.25, row: 5, col: 4, hidCode: 255, isFn: true },
    { id: 'ControlRight', label: 'Ctrl', width: 1.25, height: 1, x: 11.25, y: 5.25, row: 5, col: 5, hidCode: 228 },
    { id: 'ArrowLeft', label: '←', width: 1, height: 1, x: 13, y: 5.25, row: 5, col: 6, hidCode: 80, isArrow: true },
    { id: 'ArrowDown', label: '↓', width: 1, height: 1, x: 14, y: 5.25, row: 5, col: 7, hidCode: 81, isArrow: true },
    { id: 'ArrowRight', label: '→', width: 1, height: 1, x: 15, y: 5.25, row: 5, col: 8, hidCode: 79, isArrow: true },
  ],
];

// God 60 环绕灯带常量（主 0..82，side2 83..85 与 138..142，side 86..137，总计 60 颗）
export const GOD60_SPACE_LED_INDICES = Object.freeze([16, 19, 62, 29, 39]);
export const GOD60_SIDE_LIGHT_START_INDEX = 83;
export const GOD60_SIDE_LIGHT_COUNT = 60;
export const GOD60_SIDE_LED_LEFT_INDICES = makeRangeIndices(86, 98);
export const GOD60_SIDE_LED_BOTTOM_INDICES = makeRangeIndices(98, 127);
export const GOD60_SIDE_LED_RIGHT_INDICES = makeRangeIndices(127, 138);
export const GOD60_SIDE2_LED_LEFT_INDICES = Object.freeze([83, 84, 85]);
export const GOD60_SIDE2_LED_RIGHT_INDICES = Object.freeze([142, 141, 140, 139, 138]);
export const GOD60_SIDE_LED_TOP_INDICES = Object.freeze([
  ...GOD60_SIDE2_LED_LEFT_INDICES,
  ...GOD60_SIDE2_LED_RIGHT_INDICES,
]);
export const GOD60_SIDE_LED_INDICES = Object.freeze([
  ...GOD60_SIDE_LED_LEFT_INDICES,
  ...GOD60_SIDE_LED_BOTTOM_INDICES,
  ...GOD60_SIDE_LED_RIGHT_INDICES,
]);

// Ace 75 侧翼灯带常量（8K: 95..122 共 28 颗；16K: 98..125 共 28 颗）
export const ACE75_SPACE_LED_INDICES = Object.freeze([25, 23, 13, 12, 3]);
export const ACE75_16K_SPACE_LED_INDICES = Object.freeze([1, 3, 13, 10, 11]);
export const ACE75_SIDE_LED_LEFT_INDICES = makeRangeIndices(95, 109);
export const ACE75_SIDE_LED_RIGHT_INDICES = Object.freeze([...makeRangeIndices(109, 123)].reverse());
export const ACE75_16K_SIDE_LED_LEFT_INDICES = makeRangeIndices(98, 112);
export const ACE75_16K_SIDE_LED_RIGHT_INDICES = Object.freeze([...makeRangeIndices(112, 126)].reverse());

export const GOD60_LAYOUT = applyKeyMap(ANSI_60_BASE_ROWS, KM_ACE60);
export const ACE60_LAYOUT = GOD60_LAYOUT;
export const ACE68_LAYOUT = applyKeyMap(ANSI_68_BASE_ROWS, KM_ACE68);
export const ACE68_TURBO_LAYOUT = applyKeyMap(ANSI_68_BASE_ROWS, KM_ACE68_TURBO);
export const ACE68_V2_LAYOUT = applyKeyMap(ANSI_68_BASE_ROWS, KM_ACE68_V2);
export const ACE68_AIR2_LAYOUT = applyKeyMap(ANSI_68_BASE_ROWS, KM_ACE68_AIR2);
export const ACE75_LAYOUT = applyKeyMap(ANSI_75_BASE_ROWS, KM_ACE75);
export const ACE75_16K_LAYOUT = ACE75_LAYOUT;
export const JET75_LAYOUT = applyKeyMap(ANSI_75_BASE_ROWS, KM_JET75);
export const ZERO75X_LAYOUT = applyKeyMap(ANSI_75_BASE_ROWS, KM_ZERO75X);

export const MCHOSE_GENERIC_60_LAYOUT = GOD60_LAYOUT;
export const MCHOSE_GENERIC_68_LAYOUT = ACE68_LAYOUT;

const qhwKey = (id, label, x, y, row, col, hidCode, extra = {}) =>
  Object.freeze({
    id,
    label,
    width: extra.width ?? 1,
    height: extra.height ?? 1,
    x,
    y,
    row,
    col,
    keyIndex: row * 18 + col,
    matrixRC: (row & 0x07) | ((col & 0x1f) << 3),
    hidCode,
    ...extra,
  });

export const G87V3_SPACE_LED_INDICES = Object.freeze([93, 97]);

export const G87V3_EXTRA_KEYS = Object.freeze([
  Object.freeze({
    id: 'AudioVolumeMute',
    label: '滚轮',
    displayName: '多媒体滚轮按键',
    shortLabel: '滚轮',
    row: 3,
    col: 17,
    keyIndex: 3 * 18 + 17,
    matrixRC: (3 & 0x07) | ((17 & 0x1f) << 3),
    hidCode: 3809,
    keyType: 0x14,
    defaultTriplet: Object.freeze([0x14, 0xe2, 0x00]),
    defaultFunctionId: 'KC_AUDIO_VOLUME_MUTE',
    defaultFunctionLabel: '静音',
    isGlobalKey: false,
    isExtra: true,
    specialControl: Object.freeze({
      kind: 'roller-button',
      title: '多媒体滚轮按键',
      placement: 'right-top',
      isGlobalKey: false,
      description: '配置滚轮按下时触发的默认功能，默认执行静音切换。',
      slots: Object.freeze([
        Object.freeze({
          id: 'press',
          label: '按下时',
          keyIndex: 3 * 18 + 17,
          defaultFunctionId: 'KC_AUDIO_VOLUME_MUTE',
          defaultFunctionLabel: '静音',
          defaultTriplet: Object.freeze([0x14, 0xe2, 0x00]),
        }),
      ]),
    }),
  }),
  Object.freeze({
    id: 'MchoseWheelToggle',
    label: 'M',
    displayName: '多功能侧键 (M)',
    shortLabel: 'M',
    row: 5,
    col: 17,
    keyIndex: 5 * 18 + 17,
    matrixRC: (5 & 0x07) | ((17 & 0x1f) << 3),
    hidCode: 3808,
    keyType: 0x42,
    defaultTriplet: Object.freeze([0x42, 0x00, 0x00]),
    defaultFunctionId: 'KC_TG_GUNLUN',
    defaultFunctionLabel: '切换滚轮模式',
    isGlobalKey: true,
    isSideKey: true,
    isExtra: true,
    specialControl: Object.freeze({
      kind: 'single-function',
      title: '多功能侧键 (M)',
      placement: 'right-edge',
      isGlobalKey: true,
      description: '配置侧边 M 键触发功能，默认用于切换多媒体滚轮控制模式。',
      slots: Object.freeze([
        Object.freeze({
          id: 'single',
          label: '单击时',
          keyIndex: 5 * 18 + 17,
          defaultFunctionId: 'KC_TG_GUNLUN',
          defaultFunctionLabel: '切换滚轮模式',
          defaultTriplet: Object.freeze([0x42, 0x00, 0x00]),
        }),
      ]),
    }),
  }),
]);

export const G87V3_LAYOUT = Object.freeze([
  Object.freeze([
    qhwKey('Escape', 'Esc', 0, 0, 0, 0, 41),
    qhwKey('F1', 'F1', 2, 0, 0, 1, 58),
    qhwKey('F2', 'F2', 3, 0, 0, 2, 59),
    qhwKey('F3', 'F3', 4, 0, 0, 3, 60),
    qhwKey('F4', 'F4', 5, 0, 0, 4, 61),
    qhwKey('F5', 'F5', 6.5, 0, 0, 5, 62),
    qhwKey('F6', 'F6', 7.5, 0, 0, 6, 63),
    qhwKey('F7', 'F7', 8.5, 0, 0, 7, 64),
    qhwKey('F8', 'F8', 9.5, 0, 0, 8, 65),
    qhwKey('F9', 'F9', 11, 0, 0, 9, 66),
    qhwKey('F10', 'F10', 12, 0, 0, 10, 67),
    qhwKey('F11', 'F11', 13, 0, 0, 11, 68),
    qhwKey('F12', 'F12', 14, 0, 0, 12, 69),
    qhwKey('PrintScreen', 'PrtSc', 15.25, 0, 0, 13, 70, { isNav: true }),
    qhwKey('ScrollLock', 'ScrLk', 16.25, 0, 0, 14, 71, { isNav: true }),
    qhwKey('Pause', 'Pause', 17.25, 0, 0, 15, 72, { isNav: true }),
  ]),
  Object.freeze([
    qhwKey('Backquote', '`', 0, 1.25, 1, 0, 53, { sub: '~' }),
    qhwKey('Digit1', '1', 1, 1.25, 1, 1, 30, { sub: '!' }),
    qhwKey('Digit2', '2', 2, 1.25, 1, 2, 31, { sub: '@' }),
    qhwKey('Digit3', '3', 3, 1.25, 1, 3, 32, { sub: '#' }),
    qhwKey('Digit4', '4', 4, 1.25, 1, 4, 33, { sub: '$' }),
    qhwKey('Digit5', '5', 5, 1.25, 1, 5, 34, { sub: '%' }),
    qhwKey('Digit6', '6', 6, 1.25, 1, 6, 35, { sub: '^' }),
    qhwKey('Digit7', '7', 7, 1.25, 1, 7, 36, { sub: '&' }),
    qhwKey('Digit8', '8', 8, 1.25, 1, 8, 37, { sub: '*' }),
    qhwKey('Digit9', '9', 9, 1.25, 1, 9, 38, { sub: '(' }),
    qhwKey('Digit0', '0', 10, 1.25, 1, 10, 39, { sub: ')' }),
    qhwKey('Minus', '-', 11, 1.25, 1, 11, 45, { sub: '_' }),
    qhwKey('Equal', '=', 12, 1.25, 1, 12, 46, { sub: '+' }),
    qhwKey('Backspace', 'Bksp', 13, 1.25, 1, 13, 42, { width: 2, sub: '⌫' }),
    qhwKey('Insert', 'Ins', 15.25, 1.25, 1, 14, 73, { isNav: true }),
    qhwKey('Home', 'Home', 16.25, 1.25, 1, 15, 74, { isNav: true }),
    qhwKey('PageUp', 'PgUp', 17.25, 1.25, 1, 16, 75, { isNav: true }),
  ]),
  Object.freeze([
    qhwKey('Tab', 'Tab', 0, 2.25, 2, 0, 43, { width: 1.5, sub: '⇥' }),
    qhwKey('KeyQ', 'Q', 1.5, 2.25, 2, 1, 20),
    qhwKey('KeyW', 'W', 2.5, 2.25, 2, 2, 26),
    qhwKey('KeyE', 'E', 3.5, 2.25, 2, 3, 8),
    qhwKey('KeyR', 'R', 4.5, 2.25, 2, 4, 21),
    qhwKey('KeyT', 'T', 5.5, 2.25, 2, 5, 23),
    qhwKey('KeyY', 'Y', 6.5, 2.25, 2, 6, 28),
    qhwKey('KeyU', 'U', 7.5, 2.25, 2, 7, 24),
    qhwKey('KeyI', 'I', 8.5, 2.25, 2, 8, 12),
    qhwKey('KeyO', 'O', 9.5, 2.25, 2, 9, 18),
    qhwKey('KeyP', 'P', 10.5, 2.25, 2, 10, 19),
    qhwKey('BracketLeft', '[', 11.5, 2.25, 2, 11, 47, { sub: '{' }),
    qhwKey('BracketRight', ']', 12.5, 2.25, 2, 12, 48, { sub: '}' }),
    qhwKey('Backslash', '\\', 13.5, 2.25, 2, 13, 49, { width: 1.5, sub: '|' }),
    qhwKey('Delete', 'Del', 15.25, 2.25, 2, 14, 76, { isNav: true }),
    qhwKey('End', 'End', 16.25, 2.25, 2, 15, 77, { isNav: true }),
    qhwKey('PageDown', 'PgDn', 17.25, 2.25, 2, 16, 78, { isNav: true }),
  ]),
  Object.freeze([
    qhwKey('CapsLock', 'Caps', 0, 3.25, 3, 0, 57, { width: 1.75, sub: '⇪' }),
    qhwKey('KeyA', 'A', 1.75, 3.25, 3, 1, 4),
    qhwKey('KeyS', 'S', 2.75, 3.25, 3, 2, 22),
    qhwKey('KeyD', 'D', 3.75, 3.25, 3, 3, 7),
    qhwKey('KeyF', 'F', 4.75, 3.25, 3, 4, 9),
    qhwKey('KeyG', 'G', 5.75, 3.25, 3, 5, 10),
    qhwKey('KeyH', 'H', 6.75, 3.25, 3, 6, 11),
    qhwKey('KeyJ', 'J', 7.75, 3.25, 3, 7, 13),
    qhwKey('KeyK', 'K', 8.75, 3.25, 3, 8, 14),
    qhwKey('KeyL', 'L', 9.75, 3.25, 3, 9, 15),
    qhwKey('Semicolon', ';', 10.75, 3.25, 3, 10, 51, { sub: ':' }),
    qhwKey('Quote', "'", 11.75, 3.25, 3, 11, 52, { sub: '"' }),
    qhwKey('Enter', 'Enter', 12.75, 3.25, 3, 13, 40, { width: 2.25, sub: '↵' }),
  ]),
  Object.freeze([
    qhwKey('ShiftLeft', 'Shift', 0, 4.25, 4, 0, 225, { width: 2.25 }),
    qhwKey('KeyZ', 'Z', 2.25, 4.25, 4, 2, 29),
    qhwKey('KeyX', 'X', 3.25, 4.25, 4, 3, 27),
    qhwKey('KeyC', 'C', 4.25, 4.25, 4, 4, 6),
    qhwKey('KeyV', 'V', 5.25, 4.25, 4, 5, 25),
    qhwKey('KeyB', 'B', 6.25, 4.25, 4, 6, 5),
    qhwKey('KeyN', 'N', 7.25, 4.25, 4, 7, 17),
    qhwKey('KeyM', 'M', 8.25, 4.25, 4, 8, 16),
    qhwKey('Comma', ',', 9.25, 4.25, 4, 9, 54, { sub: '<' }),
    qhwKey('Period', '.', 10.25, 4.25, 4, 10, 55, { sub: '>' }),
    qhwKey('Slash', '/', 11.25, 4.25, 4, 11, 56, { sub: '?' }),
    qhwKey('ShiftRight', 'Shift', 12.25, 4.25, 4, 12, 229, { width: 2.75 }),
    qhwKey('ArrowUp', '↑', 16.25, 4.25, 4, 13, 82, { isArrow: true }),
  ]),
  Object.freeze([
    qhwKey('ControlLeft', 'Ctrl', 0, 5.25, 5, 0, 224, { width: 1.25 }),
    qhwKey('MetaLeft', 'Win', 1.25, 5.25, 5, 1, 227, { width: 1.25 }),
    qhwKey('AltLeft', 'Alt', 2.5, 5.25, 5, 2, 226, { width: 1.25 }),
    qhwKey('Space', 'Space', 3.75, 5.25, 5, 6, 44, { width: 6.25 }),
    qhwKey('AltRight', 'Alt', 10, 5.25, 5, 8, 230, { width: 1.25 }),
    qhwKey('Fn', 'Fn', 11.25, 5.25, 5, 9, 1, { width: 1.25, isFn: true }),
    qhwKey('ContextMenu', 'App', 12.5, 5.25, 5, 10, 101, { width: 1.25 }),
    qhwKey('ControlRight', 'Ctrl', 13.75, 5.25, 5, 11, 228, { width: 1.25 }),
    qhwKey('ArrowLeft', '←', 15.25, 5.25, 5, 12, 80, { isArrow: true }),
    qhwKey('ArrowDown', '↓', 16.25, 5.25, 5, 13, 81, { isArrow: true }),
    qhwKey('ArrowRight', '→', 17.25, 5.25, 5, 14, 79, { isArrow: true }),
  ]),
]);

export const K87V3_LAYOUT = G87V3_LAYOUT;

export const G98V3_LAYOUT = Object.freeze([
  Object.freeze([
    qhwKey('Escape', 'Esc', 0, 0, 0, 0, 41),
    qhwKey('F1', 'F1', 1.75, 0, 0, 1, 58),
    qhwKey('F2', 'F2', 2.75, 0, 0, 2, 59),
    qhwKey('F3', 'F3', 3.75, 0, 0, 3, 60),
    qhwKey('F4', 'F4', 4.75, 0, 0, 4, 61),
    qhwKey('F5', 'F5', 6, 0, 0, 5, 62),
    qhwKey('F6', 'F6', 7, 0, 0, 6, 63),
    qhwKey('F7', 'F7', 8, 0, 0, 7, 64),
    qhwKey('F8', 'F8', 9, 0, 0, 8, 65),
    qhwKey('F9', 'F9', 10.25, 0, 0, 9, 66),
    qhwKey('F10', 'F10', 11.25, 0, 0, 10, 67),
    qhwKey('F11', 'F11', 12.25, 0, 0, 11, 68),
    qhwKey('F12', 'F12', 13.25, 0, 0, 12, 69),
    qhwKey('Delete', 'Del', 14.5, 0, 0, 13, 76, { isNav: true }),
    qhwKey('Home', 'Home', 15.75, 0, 0, 14, 74, { isNav: true }),
    qhwKey('End', 'End', 16.75, 0, 0, 15, 77, { isNav: true }),
    qhwKey('PageUp', 'PgUp', 17.75, 0, 0, 16, 75, { isNav: true }),
    qhwKey('PageDown', 'PgDn', 18.75, 0, 0, 17, 78, { isNav: true }),
  ]),
  Object.freeze([
    ...G87V3_LAYOUT[1].slice(0, 14),
    qhwKey('NumLock', 'Num', 15.75, 1.25, 1, 14, 83, { isNumpad: true }),
    qhwKey('NumpadDivide', '/', 16.75, 1.25, 1, 15, 84, { isNumpad: true }),
    qhwKey('NumpadMultiply', '*', 17.75, 1.25, 1, 16, 85, { isNumpad: true }),
    qhwKey('NumpadSubtract', '-', 18.75, 1.25, 1, 17, 86, { isNumpad: true }),
  ]),
  Object.freeze([
    ...G87V3_LAYOUT[2].slice(0, 14),
    qhwKey('Numpad7', '7', 15.75, 2.25, 2, 14, 95, { isNumpad: true }),
    qhwKey('Numpad8', '8', 16.75, 2.25, 2, 15, 96, { isNumpad: true }),
    qhwKey('Numpad9', '9', 17.75, 2.25, 2, 16, 97, { isNumpad: true }),
    qhwKey('NumpadAdd', '+', 18.75, 2.25, 2, 17, 87, { height: 2, isNumpad: true }),
  ]),
  Object.freeze([
    ...G87V3_LAYOUT[3].slice(0, 13),
    qhwKey('Numpad4', '4', 15.75, 3.25, 3, 14, 92, { isNumpad: true }),
    qhwKey('Numpad5', '5', 16.75, 3.25, 3, 15, 93, { isNumpad: true }),
    qhwKey('Numpad6', '6', 17.75, 3.25, 3, 16, 94, { isNumpad: true }),
  ]),
  Object.freeze([
    ...G87V3_LAYOUT[4].slice(0, 11),
    qhwKey('ShiftRight', 'Shift', 12.25, 4.25, 4, 12, 229, { width: 1.75 }),
    qhwKey('ArrowUp', '↑', 14.25, 4.25, 4, 13, 82, { isArrow: true }),
    qhwKey('Numpad1', '1', 15.75, 4.25, 4, 14, 89, { isNumpad: true }),
    qhwKey('Numpad2', '2', 16.75, 4.25, 4, 15, 90, { isNumpad: true }),
    qhwKey('Numpad3', '3', 17.75, 4.25, 4, 16, 91, { isNumpad: true }),
    qhwKey('NumpadEnter', 'Ent', 18.75, 4.25, 4, 17, 88, { height: 2, isNumpad: true }),
  ]),
  Object.freeze([
    qhwKey('ControlLeft', 'Ctrl', 0, 5.25, 5, 0, 224, { width: 1.25 }),
    qhwKey('MetaLeft', 'Win', 1.25, 5.25, 5, 1, 227, { width: 1.25 }),
    qhwKey('AltLeft', 'Alt', 2.5, 5.25, 5, 2, 226, { width: 1.25 }),
    qhwKey('Space', 'Space', 3.75, 5.25, 5, 6, 44, { width: 6.25 }),
    qhwKey('AltRight', 'Alt', 10, 5.25, 5, 9, 230, { width: 1 }),
    qhwKey('Fn', 'Fn', 11, 5.25, 5, 10, 1, { width: 1, isFn: true }),
    qhwKey('ControlRight', 'Ctrl', 12, 5.25, 5, 11, 228, { width: 1 }),
    qhwKey('ArrowLeft', '←', 13.25, 5.25, 5, 12, 80, { isArrow: true }),
    qhwKey('ArrowDown', '↓', 14.25, 5.25, 5, 13, 81, { isArrow: true }),
    qhwKey('ArrowRight', '→', 15.25, 5.25, 5, 14, 79, { isArrow: true }),
    qhwKey('Numpad0', '0', 16.25, 5.25, 5, 15, 98, { width: 1.5, isNumpad: true }),
    qhwKey('NumpadDecimal', '.', 17.75, 5.25, 5, 16, 99, { isNumpad: true }),
  ]),
]);

export const MIX87_LAYOUT = applyKeyMap(G87V3_LAYOUT, KM_MIX87);
export const G87V2_LAYOUT = applyKeyMap(G87V3_LAYOUT, KM_K87S);
export const K87S_LAYOUT = G87V2_LAYOUT;
export const G75V2_LAYOUT = applyKeyMap(ANSI_75_BASE_ROWS, KM_K87S);
export const K99V3_LAYOUT = applyKeyMap(ANSI_75_BASE_ROWS, KM_K99V3);

export const MCHOSE_GENERIC_75_LAYOUT = GT75_LAYOUT;
export const MCHOSE_GENERIC_87_LAYOUT = G87V3_LAYOUT;

// ============================================================================
// PID -> 机型标识 与 全系硬件元信息目录
// ============================================================================

export const MCHOSE_PID_TO_MODEL_KEY = Object.freeze({
  // KB-GLW (VID 0x3837)
  0x302d: 'gt75',
  0x3020: 'god60',
  0x301d: 'ace75_16k',
  0x303c: 'ace75',
  0x3007: 'ace68_gt',
  0x3026: 'ace68_turbo_16k',
  0x3028: 'ace68_turbo',
  0x3024: 'ace68_v2',
  0x300a: 'ace68_air2',
  0x3003: 'ace68',
  0x3040: 'ace60',
  0x3002: 'ace60',
  0x3008: 'zero75x',
  0x300d: 'mix87',
  0x2021: 'g75v2',
  0x2015: 'g87v2',
  0x200e: 'k87s',
  0x2020: 'k99v3',
  // Legacy GLW (VID 0x41E4)
  0x2101: 'ace60',
  0x2103: 'ace60',
  0x2112: 'ace60',
  0x2126: 'ace60',
  0x2114: 'ace68',
  0x2116: 'ace68',
  0x2120: 'ace68',
  0x2132: 'ace68',
  0x2118: 'jet75',
  0x211a: 'jet75',
  0x211c: 'zero75x',
  0x2122: 'mix87',
  // KB-QHW (VID 0x3837)
  0x2025: 'g98v3',
  0x2023: 'k87v3',
  0x2029: 'g87v3',
});

function buildSideSegments({ left = [], bottom = [], right = [], top = [], topLeft = [], topRight = [] }) {
  const segs = [];
  for (const idx of left) segs.push(Object.freeze({ ledIndex: idx, side: 'left', zone: 'side' }));
  for (const idx of bottom) segs.push(Object.freeze({ ledIndex: idx, side: 'bottom', zone: 'side' }));
  for (const idx of right) segs.push(Object.freeze({ ledIndex: idx, side: 'right', zone: 'side' }));
  for (const idx of topLeft) segs.push(Object.freeze({ ledIndex: idx, side: 'top', zone: 'side2', group: 'left' }));
  for (const idx of topRight) segs.push(Object.freeze({ ledIndex: idx, side: 'top', zone: 'side2', group: 'right' }));
  for (const idx of top) segs.push(Object.freeze({ ledIndex: idx, side: 'top', zone: 'side2', group: 'center' }));
  return Object.freeze(segs);
}

const GT75_SIDE_SEGMENTS = buildSideSegments({
  left: GT75_SIDE_LED_LEFT_INDICES,
  right: GT75_SIDE_LED_RIGHT_INDICES,
});

const GOD60_SIDE_SEGMENTS = buildSideSegments({
  left: GOD60_SIDE_LED_LEFT_INDICES,
  bottom: GOD60_SIDE_LED_BOTTOM_INDICES,
  right: GOD60_SIDE_LED_RIGHT_INDICES,
  topLeft: GOD60_SIDE2_LED_LEFT_INDICES,
  topRight: GOD60_SIDE2_LED_RIGHT_INDICES,
});

const ACE75_SIDE_SEGMENTS = buildSideSegments({
  left: ACE75_SIDE_LED_LEFT_INDICES,
  right: ACE75_SIDE_LED_RIGHT_INDICES,
});

const ACE75_16K_SIDE_SEGMENTS = buildSideSegments({
  left: ACE75_16K_SIDE_LED_LEFT_INDICES,
  right: ACE75_16K_SIDE_LED_RIGHT_INDICES,
});

const EMPTY_LIST = Object.freeze([]);

function defineModelMeta(overrides) {
  return Object.freeze({
    protocolFamily: 'glw',
    hasBattery: false,
    connectionMode: 'wired',
    maxPollingRate: 8000,
    mainLightLimit: 88,
    maxLightKeyCount: 128,
    spaceLedIndices: EMPTY_LIST,
    sideLedLeftIndices: EMPTY_LIST,
    sideLedRightIndices: EMPTY_LIST,
    sideLedBottomIndices: EMPTY_LIST,
    sideLedTopIndices: EMPTY_LIST,
    side2LedLeftIndices: EMPTY_LIST,
    side2LedRightIndices: EMPTY_LIST,
    sideLedSegments: EMPTY_LIST,
    sideLightRanges: EMPTY_LIST,
    side2LightRanges: EMPTY_LIST,
    sideLightCustomEffectId: 5,
    sideLightLabel: '侧翼氛围灯',
    hasSide2Light: false,
    side2LightType: null,
    side2LightLabel: '顶部灯',
    side2LightCustomEffectId: -1,
    side2LightFollowEffectId: 0,
    sideKeys: EMPTY_LIST,
    extraKeys: EMPTY_LIST,
    ...overrides,
  });
}

export const MCHOSE_MODEL_CATALOG = Object.freeze({
  gt75: defineModelMeta({
    modelKey: 'gt75',
    displayName: 'MCHOSE GT 75',
    layoutLabel: '75% 81键',
    maxPollingRate: 16000,
    mainLightLimit: 99,
    spaceLedIndices: GT75_SPACE_LED_INDICES,
    sideLedLeftIndices: GT75_SIDE_LED_LEFT_INDICES,
    sideLedRightIndices: GT75_SIDE_LED_RIGHT_INDICES,
    sideLedSegments: GT75_SIDE_SEGMENTS,
    sideLightRanges: Object.freeze([Object.freeze({ start: 99, end: 119 })]),
    sideLightCustomEffectId: 6,
    sideLightLabel: '侧翼光剑氛围灯',
    sideKeys: GT75_SIDE_KEYS,
    extraKeys: GT75_EXTRA_KEYS,
  }),
  god60: defineModelMeta({
    modelKey: 'god60',
    displayName: 'MCHOSE God 60',
    layoutLabel: '60% 61键',
    maxPollingRate: 16000,
    mainLightLimit: 83,
    maxLightKeyCount: 143,
    spaceLedIndices: GOD60_SPACE_LED_INDICES,
    sideLedLeftIndices: GOD60_SIDE_LED_LEFT_INDICES,
    sideLedRightIndices: GOD60_SIDE_LED_RIGHT_INDICES,
    sideLedBottomIndices: GOD60_SIDE_LED_BOTTOM_INDICES,
    sideLedTopIndices: GOD60_SIDE_LED_TOP_INDICES,
    side2LedLeftIndices: GOD60_SIDE2_LED_LEFT_INDICES,
    side2LedRightIndices: GOD60_SIDE2_LED_RIGHT_INDICES,
    sideLedSegments: GOD60_SIDE_SEGMENTS,
    sideLightRanges: Object.freeze([Object.freeze({ start: 86, end: 138 })]),
    side2LightRanges: Object.freeze([
      Object.freeze({ start: 83, end: 86 }),
      Object.freeze({ start: 138, end: 143 }),
    ]),
    sideLightCustomEffectId: 5,
    sideLightLabel: '环绕灯',
    hasSide2Light: true,
    side2LightType: 'topLight',
    side2LightLabel: '顶部灯',
    side2LightCustomEffectId: -1,
    side2LightFollowEffectId: 0,
  }),
  ace60: defineModelMeta({
    modelKey: 'ace60',
    displayName: 'MCHOSE Ace 60',
    layoutLabel: '60% 61键',
  }),
  ace68: defineModelMeta({
    modelKey: 'ace68',
    displayName: 'MCHOSE Ace 68',
    layoutLabel: '65% 68键',
  }),
  ace68_turbo: defineModelMeta({
    modelKey: 'ace68_turbo',
    displayName: 'MCHOSE Ace 68 Turbo',
    layoutLabel: '65% 68键',
    maxPollingRate: 16000,
    mainLightLimit: 90,
    spaceLedIndices: Object.freeze([19, 39, 38, 59, 79]),
  }),
  ace68_turbo_16k: defineModelMeta({
    modelKey: 'ace68_turbo_16k',
    displayName: 'MCHOSE Ace 68 Turbo 16K',
    layoutLabel: '65% 68键',
    maxPollingRate: 16000,
    mainLightLimit: 90,
    spaceLedIndices: Object.freeze([82, 83, 38, 84, 85]),
  }),
  ace68_gt: defineModelMeta({
    modelKey: 'ace68_gt',
    displayName: 'MCHOSE Ace 68 GT',
    layoutLabel: '65% 68键',
    maxPollingRate: 16000,
    mainLightLimit: 90,
    spaceLedIndices: Object.freeze([82, 83, 38, 84, 85]),
  }),
  ace68_v2: defineModelMeta({
    modelKey: 'ace68_v2',
    displayName: 'MCHOSE Ace 68 V2',
    layoutLabel: '65% 68键',
    mainLightLimit: 90,
    spaceLedIndices: Object.freeze([19, 39, 63, 59, 79]),
  }),
  ace68_air2: defineModelMeta({
    modelKey: 'ace68_air2',
    displayName: 'MCHOSE Ace 68 Air 2',
    layoutLabel: '65% 68键',
    mainLightLimit: 90,
    spaceLedIndices: Object.freeze([17, 20, 70, 24, 35]),
  }),
  ace75: defineModelMeta({
    modelKey: 'ace75',
    displayName: 'MCHOSE Ace 75 8K',
    layoutLabel: '75% 81键',
    mainLightLimit: 95,
    spaceLedIndices: ACE75_SPACE_LED_INDICES,
    sideLedLeftIndices: ACE75_SIDE_LED_LEFT_INDICES,
    sideLedRightIndices: ACE75_SIDE_LED_RIGHT_INDICES,
    sideLedSegments: ACE75_SIDE_SEGMENTS,
    sideLightRanges: Object.freeze([Object.freeze({ start: 95, end: 123 })]),
    side2LightRanges: Object.freeze([Object.freeze({ start: 123, end: 124 })]),
    sideLightLabel: '环绕灯',
    hasSide2Light: true,
    side2LightType: 'logo',
    side2LightLabel: 'Logo 灯',
    side2LightCustomEffectId: -1,
    side2LightFollowEffectId: 0,
  }),
  ace75_16k: defineModelMeta({
    modelKey: 'ace75_16k',
    displayName: 'MCHOSE Ace 75 16K',
    layoutLabel: '75% 81键',
    maxPollingRate: 16000,
    mainLightLimit: 98,
    spaceLedIndices: ACE75_16K_SPACE_LED_INDICES,
    sideLedLeftIndices: ACE75_16K_SIDE_LED_LEFT_INDICES,
    sideLedRightIndices: ACE75_16K_SIDE_LED_RIGHT_INDICES,
    sideLedSegments: ACE75_16K_SIDE_SEGMENTS,
    sideLightRanges: Object.freeze([Object.freeze({ start: 98, end: 126 })]),
    sideLightLabel: '环绕灯',
    hasSide2Light: true,
    side2LightType: 'logo',
    side2LightLabel: 'Logo 灯',
    side2LightCustomEffectId: -1,
    side2LightFollowEffectId: -1,
  }),
  jet75: defineModelMeta({
    modelKey: 'jet75',
    displayName: 'MCHOSE Jet 75',
    layoutLabel: '75% 81键',
  }),
  zero75x: defineModelMeta({
    modelKey: 'zero75x',
    displayName: 'MCHOSE Zero 75X',
    layoutLabel: '75% 81键',
  }),
  mix87: defineModelMeta({
    modelKey: 'mix87',
    displayName: 'MCHOSE Mix 87',
    layoutLabel: '80% 87键',
    mainLightLimit: 96,
  }),
  g75v2: defineModelMeta({
    modelKey: 'g75v2',
    displayName: 'MCHOSE G75 V2',
    layoutLabel: '75% 81键',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 112,
    spaceLedIndices: Object.freeze([45, 53, 61]),
  }),
  g87v2: defineModelMeta({
    modelKey: 'g87v2',
    displayName: 'MCHOSE G87 V2',
    layoutLabel: '80% 87键',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 112,
    spaceLedIndices: Object.freeze([45, 53, 61]),
  }),
  k87s: defineModelMeta({
    modelKey: 'k87s',
    displayName: 'MCHOSE K87S',
    layoutLabel: '80% 87键',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 112,
    spaceLedIndices: Object.freeze([29, 45, 53, 61, 69]),
  }),
  k99v3: defineModelMeta({
    modelKey: 'k99v3',
    displayName: 'MCHOSE K99 V3',
    layoutLabel: '75% 81键',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 112,
    spaceLedIndices: Object.freeze([61, 13, 37]),
    hasSide2Light: true,
    side2LightType: 'sideLight',
    side2LightLabel: '侧边灯',
    side2LightCustomEffectId: -1,
    side2LightFollowEffectId: -1,
  }),
  g87v3: defineModelMeta({
    modelKey: 'g87v3',
    displayName: 'MCHOSE G87 V3',
    layoutLabel: '80% 87键',
    protocolFamily: 'qhw',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 128,
    spaceLedIndices: G87V3_SPACE_LED_INDICES,
    sideKeys: G87V3_EXTRA_KEYS,
    extraKeys: G87V3_EXTRA_KEYS,
  }),
  k87v3: defineModelMeta({
    modelKey: 'k87v3',
    displayName: 'MCHOSE K87 V3',
    layoutLabel: '80% 87键',
    protocolFamily: 'qhw',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 128,
    spaceLedIndices: G87V3_SPACE_LED_INDICES,
    sideKeys: G87V3_EXTRA_KEYS,
    extraKeys: G87V3_EXTRA_KEYS,
    hasSide2Light: true,
    side2LightType: 'sideLight',
    side2LightLabel: '侧边灯',
    side2LightCustomEffectId: -1,
    side2LightFollowEffectId: -1,
  }),
  g98v3: defineModelMeta({
    modelKey: 'g98v3',
    displayName: 'MCHOSE G98 V3',
    layoutLabel: '98% 98键',
    protocolFamily: 'qhw',
    hasBattery: true,
    maxPollingRate: 1000,
    mainLightLimit: 128,
    sideKeys: Object.freeze(G87V3_EXTRA_KEYS.slice(0, 1)),
    extraKeys: G87V3_EXTRA_KEYS.slice(0, 1),
  }),
});

/**
 * 统一解析迈从键盘机型标识（优先 PID 精确匹配 -> 显式 modelKey -> 设备名称归一化 -> 按键数兜底）
 */
export function resolveMchoseModelKey(hint = {}) {
  if (typeof hint === 'string') {
    const s = hint.trim().toLowerCase();
    if (MCHOSE_MODEL_CATALOG[s]) return s;
    if (s.includes('god 60') || s.includes('god60')) return 'god60';
    if (s.includes('gt 75') || s.includes('gt75')) return 'gt75';
    if (s.includes('ace 75') || s.includes('ace75')) return s.includes('16k') ? 'ace75_16k' : 'ace75';
    if (s.includes('ace 68') || s.includes('ace68')) {
      if (s.includes('air')) return 'ace68_air2';
      if (s.includes('v2')) return 'ace68_v2';
      if (s.includes('turbo') && s.includes('16k')) return 'ace68_turbo_16k';
      if (s.includes('turbo')) return 'ace68_turbo';
      if (s.includes('gt')) return 'ace68_gt';
      return 'ace68';
    }
    if (s.includes('ace 60') || s.includes('ace60')) return 'ace60';
    if (s.includes('zero 75') || s.includes('zero75')) return 'zero75x';
    if (s.includes('jet 75') || s.includes('jet75')) return 'jet75';
    if (s.includes('mix 87') || s.includes('mix87')) return 'mix87';
    if (s.includes('g98')) return 'g98v3';
    if (s.includes('k99')) return 'k99v3';
    if (s.includes('k87s')) return 'k87s';
    if (s.includes('k87')) return 'k87v3';
    if (s.includes('g87') && s.includes('v2')) return 'g87v2';
    if (s.includes('g87')) return 'g87v3';
    if (s.includes('g75')) return 'g75v2';
    return 'gt75';
  }

  const obj = hint && typeof hint === 'object' ? hint : {};
  const pid = Number(obj.productId ?? obj.pid);
  if (Number.isInteger(pid) && MCHOSE_PID_TO_MODEL_KEY[pid]) {
    return MCHOSE_PID_TO_MODEL_KEY[pid];
  }

  const explicit = String(obj.modelKey || obj.layoutKey || obj.identity?.modelKey || '').trim().toLowerCase();
  if (explicit && MCHOSE_MODEL_CATALOG[explicit]) return explicit;

  const combinedName = `${obj.displayName || ''} ${obj.productName || ''} ${obj.model || ''} ${obj.name || ''}`.trim();
  if (combinedName) {
    const resolved = resolveMchoseModelKey(combinedName);
    if (resolved !== 'gt75' || /gt\s*75/i.test(combinedName)) return resolved;
  }

  const count = Number(obj.keyCount ?? obj.matrix?.keyCount ?? 0);
  if (count >= 95) return 'g98v3';
  if (count >= 85) return 'g87v3';
  if (count > 0 && count <= 63) return 'god60';
  if (count >= 64 && count <= 72) return 'ace68';
  return 'gt75';
}

export function getMchoseModelMeta(modelKeyOrHint = 'gt75') {
  const key = resolveMchoseModelKey(modelKeyOrHint);
  return MCHOSE_MODEL_CATALOG[key] || MCHOSE_MODEL_CATALOG.gt75;
}

function buildLayoutIndexMaps(layout, extraKeys = []) {
  const keyIndexById = Object.create(null);
  const keyByIndex = Object.create(null);
  const keyIndexByCoord = Object.create(null);
  const keyByHidCode = Object.create(null);
  const extraKeyByTriplet = Object.create(null);
  const globalKeyIndices = new Set();
  let primaryKeyCount = 0;

  for (const row of layout) {
    for (const key of row) {
      primaryKeyCount += 1;
      keyIndexById[key.id] = key.keyIndex;
      keyByIndex[key.keyIndex] = key;
      keyIndexByCoord[`${key.row},${key.col}`] = key.keyIndex;
      if (typeof key.hidCode === 'number') {
        keyByHidCode[key.hidCode] = key;
      }
    }
  }
  for (const ek of extraKeys) {
    keyIndexById[ek.id] = ek.keyIndex;
    keyByIndex[ek.keyIndex] = ek;
    if (typeof ek.row === 'number' && typeof ek.col === 'number') {
      keyIndexByCoord[`${ek.row},${ek.col}`] = ek.keyIndex;
    }
    if (ek.isGlobalKey) {
      globalKeyIndices.add(ek.keyIndex);
    }
    if (Array.isArray(ek.defaultTriplet) && ek.defaultTriplet.length === 3) {
      extraKeyByTriplet[ek.defaultTriplet.join(',')] = ek;
    }
  }
  return {
    keyIndexById,
    keyByIndex,
    keyIndexByCoord,
    keyByHidCode,
    extraKeyByTriplet,
    globalKeyIndices,
    primaryKeyCount,
  };
}

const GT75_MAPS = buildLayoutIndexMaps(GT75_LAYOUT, GT75_EXTRA_KEYS);
const G87V3_MAPS = buildLayoutIndexMaps(G87V3_LAYOUT, G87V3_EXTRA_KEYS);
const G98V3_MAPS = buildLayoutIndexMaps(G98V3_LAYOUT, G87V3_EXTRA_KEYS.slice(0, 1));
const LAYOUT_MAPS_CACHE = new Map([
  ['gt75', GT75_MAPS],
  ['g87v3', G87V3_MAPS],
  ['k87v3', G87V3_MAPS],
  ['g98v3', G98V3_MAPS],
]);

export const GT75_KEY_INDEX_MAP = Object.freeze(GT75_MAPS.keyIndexById);
export const GT75_INDEX_TO_KEY_MAP = Object.freeze(GT75_MAPS.keyByIndex);
export const GT75_COORD_TO_INDEX_MAP = Object.freeze(GT75_MAPS.keyIndexByCoord);

export const G87V3_KEY_INDEX_MAP = Object.freeze(G87V3_MAPS.keyIndexById);
export const G87V3_INDEX_TO_KEY_MAP = Object.freeze(G87V3_MAPS.keyByIndex);
export const G87V3_COORD_TO_INDEX_MAP = Object.freeze(G87V3_MAPS.keyIndexByCoord);

export function getMchoseLayout(modelKey = 'gt75') {
  const key = resolveMchoseModelKey(modelKey);
  switch (key) {
    case 'god60':
      return GOD60_LAYOUT;
    case 'ace60':
      return ACE60_LAYOUT;
    case 'ace68':
      return ACE68_LAYOUT;
    case 'ace68_turbo':
    case 'ace68_turbo_16k':
    case 'ace68_gt':
      return ACE68_TURBO_LAYOUT;
    case 'ace68_v2':
      return ACE68_V2_LAYOUT;
    case 'ace68_air2':
      return ACE68_AIR2_LAYOUT;
    case 'ace75':
    case 'ace75_16k':
      return ACE75_LAYOUT;
    case 'jet75':
      return JET75_LAYOUT;
    case 'zero75x':
      return ZERO75X_LAYOUT;
    case 'mix87':
      return MIX87_LAYOUT;
    case 'g75v2':
      return G75V2_LAYOUT;
    case 'g87v2':
    case 'k87s':
      return G87V2_LAYOUT;
    case 'k99v3':
      return K99V3_LAYOUT;
    case 'g98v3':
      return G98V3_LAYOUT;
    case 'g87v3':
    case 'k87v3':
      return G87V3_LAYOUT;
    case 'gt75':
    default:
      return GT75_LAYOUT;
  }
}

export function getMchoseLayoutMeta(modelKey = 'gt75') {
  const resolvedKey = resolveMchoseModelKey(modelKey);
  const meta = MCHOSE_MODEL_CATALOG[resolvedKey] || MCHOSE_MODEL_CATALOG.gt75;
  const layout = getMchoseLayout(resolvedKey);
  let maps = LAYOUT_MAPS_CACHE.get(resolvedKey);
  if (!maps) {
    maps = buildLayoutIndexMaps(layout, meta.extraKeys);
    LAYOUT_MAPS_CACHE.set(resolvedKey, maps);
  }
  const sideLedIndices = Object.freeze(
    meta.sideLedSegments.filter((s) => s.zone === 'side').map((s) => s.ledIndex)
  );
  const side2LedIndices = Object.freeze(
    meta.sideLedSegments.filter((s) => s.zone === 'side2').map((s) => s.ledIndex)
  );
  const allAmbientLedIndices = Object.freeze(
    meta.sideLedSegments.map((s) => s.ledIndex)
  );
  return {
    ...meta,
    layout,
    rows: layout.length,
    cols: Math.max(...layout.map((r) => r.length)),
    ...maps,
    sideLedIndices,
    side2LedIndices,
    allAmbientLedIndices,
    sideLedCount: sideLedIndices.length,
    side2LedCount: side2LedIndices.length,
    hasSideLight: sideLedIndices.length > 0 || meta.sideLightRanges.length > 0,
    hasSideLight2: Boolean(
      meta.hasSide2Light || meta.side2LightRanges.length > 0 || side2LedIndices.length > 0
    ),
  };
}

function readTripletAt(raw, index) {
  const offset = index * 3;
  if (!raw || offset + 2 >= raw.length) return [0, 0, 0];
  return [raw[offset] & 0xff, raw[offset + 1] & 0xff, raw[offset + 2] & 0xff];
}

function describeDetectedTriplet(triplet) {
  const [t, c1, c2] = triplet;
  if (t === 0xf0 && c1 === 0xfa && c2 === 0x00) return { id: 'KC_SwitchProfile', label: '切换板载配置' };
  if (t === 0x10 && c1 === 0x07 && c2 === 0x73) return { id: 'KC_OPENFLUX_HUB', label: '打开 OpenFlux Hub' };
  if (t === 0xf0 && c1 === 0x56 && c2 === 0x00) return { id: 'KC_OpenHub', label: '打开 M HUB' };
  if (t === 0x42 && c1 === 0x00 && c2 === 0x00) return { id: 'KC_TG_GUNLUN', label: '切换滚轮模式' };
  if ((t === 0x30 || t === 0x14) && c1 === 0xe2 && c2 === 0x00) return { id: 'KC_AUDIO_VOLUME_MUTE', label: '静音' };
  if (t === 0x30 && c1 === 0xe9 && c2 === 0x00) return { id: 'KC_AUDIO_VOLUME_UP', label: '音量 +' };
  if (t === 0x30 && c1 === 0xea && c2 === 0x00) return { id: 'KC_AUDIO_VOLUME_DOWN', label: '音量 -' };
  if (t === 0x10 && c1 === 0x00 && c2 === 0x00) return { id: 'KC_Forbid', label: '禁用按键' };
  const hex = triplet.map((b) => `0x${b.toString(16).padStart(2, '0').toUpperCase()}`).join(',');
  return { id: null, label: `自定义 (${hex})` };
}

/**
 * 从 0x07 出厂默认键阵（128 槽位 * 3B）自动探测主矩阵之外的特殊物理键 / 双槽多功能键 / 旋钮 / 滚轮。
 * 已在 existingExtraKeys 中登记的槽位会自动跳过，避免重复渲染。
 */
export function detectMchoseSpecialControlsFromMatrix(
  defaultMatrixRaw,
  existingExtraKeys = [],
  mainKeyIndexSet = null
) {
  if (!defaultMatrixRaw || defaultMatrixRaw.length < 3) return [];
  const totalSlots = Math.min(128, Math.floor(defaultMatrixRaw.length / 3));
  const reserved = new Set();
  for (const ek of existingExtraKeys || []) {
    if (typeof ek?.keyIndex === 'number') reserved.add(ek.keyIndex);
    if (typeof ek?.doubleClickIndex === 'number') reserved.add(ek.doubleClickIndex);
    for (const s of ek?.specialControl?.slots || []) {
      if (typeof s?.keyIndex === 'number') reserved.add(s.keyIndex);
    }
  }
  const mainSet = mainKeyIndexSet instanceof Set ? mainKeyIndexSet : new Set();
  const consumed = new Set();
  const detected = [];

  // 1. 优先识别双槽多功能键 ([0xF0, 0xFA, 0x00] 切换板载配置)
  for (let idx = 0; idx < totalSlots; idx += 1) {
    if (reserved.has(idx) || consumed.has(idx)) continue;
    const tri = readTripletAt(defaultMatrixRaw, idx);
    if (tri[0] === 0xf0 && tri[1] === 0xfa && tri[2] === 0x00) {
      const slots = [
        {
          id: 'single',
          label: '单击时',
          keyIndex: idx,
          defaultFunctionId: 'KC_SwitchProfile',
          defaultFunctionLabel: '切换板载配置',
          defaultTriplet: tri,
        },
      ];
      consumed.add(idx);
      const nextIdx = idx + 1;
      if (nextIdx < totalSlots && !reserved.has(nextIdx) && !mainSet.has(nextIdx)) {
        const nextTri = readTripletAt(defaultMatrixRaw, nextIdx);
        const nextDesc = describeDetectedTriplet(nextTri);
        slots.push({
          id: 'double',
          label: '双击时',
          keyIndex: nextIdx,
          defaultFunctionId: nextDesc.id || 'KC_Forbid',
          defaultFunctionLabel: nextDesc.label,
          defaultTriplet: nextTri,
        });
        consumed.add(nextIdx);
      }
      detected.push({
        id: `AutoMultiFunc_${idx}`,
        label: slots.length > 1 ? 'MF' : '切配置',
        displayName: `探测多功能键 (#${idx})`,
        shortLabel: slots.length > 1 ? 'MF' : '切配置',
        keyIndex: idx,
        doubleClickIndex: slots[1]?.keyIndex,
        keyType: 0xf0,
        defaultTriplet: tri,
        defaultFunctionId: 'KC_SwitchProfile',
        defaultFunctionLabel: '切换板载配置',
        isGlobalKey: true,
        isSideKey: true,
        isExtra: true,
        autoDetected: true,
        specialControl: {
          kind: slots.length > 1 ? 'dual-click' : 'single-function',
          title: `探测多功能键 (#${idx})`,
          placement: 'unknown',
          isGlobalKey: true,
          autoDetected: true,
          description: '从键盘出厂默认键阵自动识别，实际机身位置请以硬件为准（可通过硬件探测上报精准适配）。',
          slots,
        },
      });
    }
  }

  // 2. 识别滚轮 / 旋钮候选槽位（相邻 Vol- / Vol+ / Mute 合并为 3 槽旋钮）
  const mediaVolDown = [];
  const mediaVolUp = [];
  const mediaMute = [];
  const wheelToggles = [];

  for (let idx = 0; idx < totalSlots; idx += 1) {
    if (reserved.has(idx) || consumed.has(idx) || mainSet.has(idx)) continue;
    const tri = readTripletAt(defaultMatrixRaw, idx);
    if (tri[0] === 0x30 && tri[1] === 0xea && tri[2] === 0x00) {
      mediaVolDown.push({ idx, tri });
    } else if (tri[0] === 0x30 && tri[1] === 0xe9 && tri[2] === 0x00) {
      mediaVolUp.push({ idx, tri });
    } else if ((tri[0] === 0x30 || tri[0] === 0x14) && tri[1] === 0xe2 && tri[2] === 0x00) {
      mediaMute.push({ idx, tri });
    } else if (tri[0] === 0x42 && tri[1] === 0x00 && tri[2] === 0x00) {
      wheelToggles.push({ idx, tri });
    }
  }

  if (mediaVolDown.length > 0 && mediaVolUp.length > 0) {
    const ccw = mediaVolDown.shift();
    const cw = mediaVolUp.shift();
    const press = mediaMute.shift() || null;
    consumed.add(ccw.idx);
    consumed.add(cw.idx);
    if (press) consumed.add(press.idx);
    const slots = [
      {
        id: 'ccw',
        label: '逆时针',
        keyIndex: ccw.idx,
        defaultFunctionId: 'KC_AUDIO_VOLUME_DOWN',
        defaultFunctionLabel: '音量 -',
        defaultTriplet: ccw.tri,
      },
      {
        id: 'cw',
        label: '顺时针',
        keyIndex: cw.idx,
        defaultFunctionId: 'KC_AUDIO_VOLUME_UP',
        defaultFunctionLabel: '音量 +',
        defaultTriplet: cw.tri,
      },
    ];
    if (press) {
      slots.push({
        id: 'press',
        label: '按下时',
        keyIndex: press.idx,
        defaultFunctionId: 'KC_AUDIO_VOLUME_MUTE',
        defaultFunctionLabel: '静音',
        defaultTriplet: press.tri,
      });
    }
    const anchorIdx = press ? press.idx : ccw.idx;
    detected.push({
      id: `AutoKnob_${anchorIdx}`,
      label: '旋钮',
      displayName: `探测音量旋钮 (#${anchorIdx})`,
      shortLabel: '旋钮',
      keyIndex: anchorIdx,
      keyType: 0x30,
      defaultTriplet: press ? press.tri : ccw.tri,
      defaultFunctionId: press ? 'KC_AUDIO_VOLUME_MUTE' : 'KC_AUDIO_VOLUME_DOWN',
      defaultFunctionLabel: press ? '静音' : '音量 -',
      isGlobalKey: false,
      isSideKey: true,
      isExtra: true,
      autoDetected: true,
      specialControl: {
        kind: 'knob',
        title: `探测音量旋钮 (#${anchorIdx})`,
        placement: 'unknown',
        isGlobalKey: false,
        autoDetected: true,
        description: '从出厂默认键阵识别到音量旋钮/滚轮编码器通道，可分别配置旋转与按下功能。',
        slots,
      },
    });
  }

  for (const m of mediaMute) {
    detected.push({
      id: `AutoMute_${m.idx}`,
      label: '静音键',
      displayName: `探测滚轮/静音键 (#${m.idx})`,
      shortLabel: '静音',
      keyIndex: m.idx,
      keyType: m.tri[0],
      defaultTriplet: m.tri,
      defaultFunctionId: 'KC_AUDIO_VOLUME_MUTE',
      defaultFunctionLabel: '静音',
      isGlobalKey: false,
      isSideKey: true,
      isExtra: true,
      autoDetected: true,
      specialControl: {
        kind: 'roller-button',
        title: `探测滚轮/静音键 (#${m.idx})`,
        placement: 'unknown',
        isGlobalKey: false,
        autoDetected: true,
        description: '从出厂默认键阵识别到独立静音/滚轮按键通道。',
        slots: [
          {
            id: 'press',
            label: '按下时',
            keyIndex: m.idx,
            defaultFunctionId: 'KC_AUDIO_VOLUME_MUTE',
            defaultFunctionLabel: '静音',
            defaultTriplet: m.tri,
          },
        ],
      },
    });
  }

  for (const wt of wheelToggles) {
    detected.push({
      id: `AutoWheelToggle_${wt.idx}`,
      label: 'M',
      displayName: `探测滚轮切换键 (#${wt.idx})`,
      shortLabel: 'M',
      keyIndex: wt.idx,
      keyType: 0x42,
      defaultTriplet: wt.tri,
      defaultFunctionId: 'KC_TG_GUNLUN',
      defaultFunctionLabel: '切换滚轮模式',
      isGlobalKey: true,
      isSideKey: true,
      isExtra: true,
      autoDetected: true,
      specialControl: {
        kind: 'single-function',
        title: `探测滚轮切换键 (#${wt.idx})`,
        placement: 'unknown',
        isGlobalKey: true,
        autoDetected: true,
        description: '从出厂默认键阵识别到滚轮模式切换键。',
        slots: [
          {
            id: 'single',
            label: '单击时',
            keyIndex: wt.idx,
            defaultFunctionId: 'KC_TG_GUNLUN',
            defaultFunctionLabel: '切换滚轮模式',
            defaultTriplet: wt.tri,
          },
        ],
      },
    });
  }

  return detected;
}
