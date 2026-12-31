/**
 * 迈从 (MCHOSE) 键盘双向键码映射表
 *
 * 1. Web KeyboardEvent.code <-> USB HID Usage 双向映射
 * 2. KB-GLW 3 字节键位编码 [type, code1, code2]（标准键/修饰键/组合键/媒体/鼠标/高级键引用/Fn）
 */

const HID_TO_WEB_CODE = Object.freeze({
  4: 'KeyA', 5: 'KeyB', 6: 'KeyC', 7: 'KeyD', 8: 'KeyE', 9: 'KeyF', 10: 'KeyG',
  11: 'KeyH', 12: 'KeyI', 13: 'KeyJ', 14: 'KeyK', 15: 'KeyL', 16: 'KeyM', 17: 'KeyN',
  18: 'KeyO', 19: 'KeyP', 20: 'KeyQ', 21: 'KeyR', 22: 'KeyS', 23: 'KeyT', 24: 'KeyU',
  25: 'KeyV', 26: 'KeyW', 27: 'KeyX', 28: 'KeyY', 29: 'KeyZ',
  30: 'Digit1', 31: 'Digit2', 32: 'Digit3', 33: 'Digit4', 34: 'Digit5',
  35: 'Digit6', 36: 'Digit7', 37: 'Digit8', 38: 'Digit9', 39: 'Digit0',
  40: 'Enter', 41: 'Escape', 42: 'Backspace', 43: 'Tab', 44: 'Space',
  45: 'Minus', 46: 'Equal', 47: 'BracketLeft', 48: 'BracketRight', 49: 'Backslash',
  51: 'Semicolon', 52: 'Quote', 53: 'Backquote', 54: 'Comma', 55: 'Period', 56: 'Slash',
  57: 'CapsLock',
  58: 'F1', 59: 'F2', 60: 'F3', 61: 'F4', 62: 'F5', 63: 'F6',
  64: 'F7', 65: 'F8', 66: 'F9', 67: 'F10', 68: 'F11', 69: 'F12',
  70: 'PrintScreen', 71: 'ScrollLock', 72: 'Pause', 73: 'Insert',
  74: 'Home', 75: 'PageUp', 76: 'Delete', 77: 'End', 78: 'PageDown',
  79: 'ArrowRight', 80: 'ArrowLeft', 81: 'ArrowDown', 82: 'ArrowUp',
  83: 'NumLock', 84: 'NumpadDivide', 85: 'NumpadMultiply', 86: 'NumpadSubtract',
  87: 'NumpadAdd', 88: 'NumpadEnter',
  89: 'Numpad1', 90: 'Numpad2', 91: 'Numpad3', 92: 'Numpad4', 93: 'Numpad5',
  94: 'Numpad6', 95: 'Numpad7', 96: 'Numpad8', 97: 'Numpad9', 98: 'Numpad0',
  99: 'NumpadDecimal', 101: 'ContextMenu',
  104: 'F13', 105: 'F14', 106: 'F15', 107: 'F16', 108: 'F17', 109: 'F18',
  110: 'F19', 111: 'F20', 112: 'F21', 113: 'F22', 114: 'F23', 115: 'F24',
  224: 'ControlLeft', 225: 'ShiftLeft', 226: 'AltLeft', 227: 'MetaLeft',
  228: 'ControlRight', 229: 'ShiftRight', 230: 'AltRight', 231: 'MetaRight',
  255: 'Fn',
});

const WEB_CODE_TO_HID = Object.freeze(
  Object.fromEntries(Object.entries(HID_TO_WEB_CODE).map(([hid, web]) => [web, Number(hid)]))
);

const MOD_USAGE_TO_MASK = Object.freeze({
  224: 0x01,
  225: 0x02,
  226: 0x04,
  227: 0x08,
  228: 0x10,
  229: 0x20,
  230: 0x40,
  231: 0x80,
});

const MOD_MASK_TO_USAGE = Object.freeze({
  0x01: 224,
  0x02: 225,
  0x04: 226,
  0x08: 227,
  0x10: 228,
  0x20: 229,
  0x40: 230,
  0x80: 231,
});

export function hidUsageToWebCode(usage) {
  return HID_TO_WEB_CODE[Number(usage)] || null;
}

export function webCodeToHidUsage(webCode) {
  if (typeof webCode === 'number') return webCode;
  return WEB_CODE_TO_HID[String(webCode)] ?? 0;
}

export const GLW_KEY_TYPE = Object.freeze({
  EMPTY: 0x00,
  HID: 0x10,
  MOUSE: 0x20,
  MOUSE_WHEEL: 0x21,
  MEDIA: 0x30,
  POWER: 0x40,
  MACRO: 0x70,
  SYSTEM: 0x80,
  DKS: 0x90,
  TGL: 0x91,
  MT: 0x92,
  RS: 0x93,
  SOCD: 0x94,
  LT: 0x95,
  INTERNAL_FN: 0xf0,
  INHERIT: 0xff,
});

function extKey(id, label, shortLabel, category, type, code1, code2, desc = '') {
  return Object.freeze({
    id,
    label,
    shortLabel,
    category,
    type,
    code1,
    code2,
    code24: ((type & 0xff) << 16) | ((code1 & 0xff) << 8) | (code2 & 0xff),
    triplet: Object.freeze([type & 0xff, code1 & 0xff, code2 & 0xff]),
    ...(desc ? { desc } : {}),
  });
}

export const OPENFLUX_WAKE_TRIPLET = Object.freeze([0x10, 0x07, 0x73]);

export const MCHOSE_EXTENDED_KEYCODES = Object.freeze([
  // 扩展功能
  extKey('KC_SwitchProfile', '切换板载配置', '切配置', 'extended', 0xf0, 0xfa, 0x00),
  extKey(
    'KC_OPENFLUX_HUB',
    '打开 OpenFlux Hub',
    'OpenFlux',
    'extended',
    0x10,
    0x07,
    0x73,
    '写入专属组合键 Ctrl+Shift+Alt+F24 避开原厂后台；因软件不留常驻后台进程，彻底退出后不会自动冷启动，仅在软件运行或最小化到托盘时可一键唤起。'
  ),
  extKey('KC_OpenHub', '打开 M HUB', 'M HUB', 'extended', 0xf0, 0x56, 0x00),
  extKey('KC_TG_GUNLUN', '切换滚轮模式', '滚轮模式', 'extended', 0x42, 0x00, 0x00),
  extKey('KC_Forbid', '禁用按键', '禁用', 'extended', 0x10, 0x00, 0x00),
  extKey('KC_LockWin', '锁定 Win 键', '锁Win', 'extended', 0xf0, 0x02, 0x00),
  extKey('KC_WinMode', '切换 Win 模式', 'Win', 'extended', 0xf0, 0x04, 0x00),
  extKey('KC_MacMode', '切换 Mac 模式', 'Mac', 'extended', 0xf0, 0x05, 0x00),
  extKey('KC_RestoreFactory', '恢复出厂设置', '重置', 'extended', 0xf0, 0x08, 0x00),
  extKey('KC_ViewBattery', '查看电量', '电量', 'extended', 0xf0, 0x0b, 0x00),
  extKey('KC_BackHome', '返回桌面', '桌面', 'extended', 0xf0, 0x1e, 0x00),
  extKey('KC_SwitchApp', '切换窗口', '切窗', 'extended', 0xf0, 0x47, 0x00),
  extKey('KC_MacSearch', 'Mac 搜索', '搜索', 'extended', 0xf0, 0x51, 0x00),
  extKey('KC_MacScreenshot', 'Mac 截屏', '截屏', 'extended', 0xf0, 0x53, 0x00),
  extKey('KC_WIN_FILE_EXPLORER', '文件资源管理器', '文件', 'extended', 0xf0, 0x46, 0x00),
  extKey('KC_MAC_SHOW_DESKTOP', 'Mac 显示桌面', '桌面', 'extended', 0xf0, 0x45, 0x00),
  extKey('KC_BT_PAIRING', '蓝牙配对', '配对', 'extended', 0xf0, 0x1f, 0x00),
  extKey('KC_BT1', '蓝牙 1', 'BT1', 'extended', 0xf0, 0x1f, 0x01),
  extKey('KC_BT2', '蓝牙 2', 'BT2', 'extended', 0xf0, 0x1f, 0x02),
  extKey('KC_BT3', '蓝牙 3', 'BT3', 'extended', 0xf0, 0x1f, 0x03),
  extKey('KC_FN0', 'Win 默认层', 'Win 默认', 'extended', 0xf0, 0xff, 0x00),
  extKey('KC_FN1', 'Win Fn', 'Win Fn', 'extended', 0xf0, 0xff, 0x01),
  extKey('KC_FN2', 'Mac 默认层', 'Mac 默认', 'extended', 0xf0, 0xff, 0x02),
  extKey('KC_FN3', 'Mac Fn', 'Mac Fn', 'extended', 0xf0, 0xff, 0x03),

  // 灯光控制
  extKey('KC_LIGHT_TOGGLE_ALL', '总灯光开关', '灯开关', 'lighting', 0xf0, 0x35, 0x00),
  extKey('KC_LIGHTU', '主灯效 +', '灯效+', 'lighting', 0xf0, 0x2f, 0x00),
  extKey('KC_LIGHTD', '主灯效 -', '灯效-', 'lighting', 0xf0, 0x2e, 0x00),
  extKey('KC_BRIU', '背光亮度 +', '亮度+', 'lighting', 0xf0, 0x32, 0x00),
  extKey('KC_BRID', '背光亮度 -', '亮度-', 'lighting', 0xf0, 0x33, 0x00),
  extKey('KC_SPEEDU', '灯效速度 +', '速度+', 'lighting', 0xf0, 0x36, 0x00),
  extKey('KC_SPEEDD', '灯效速度 -', '速度-', 'lighting', 0xf0, 0x37, 0x00),
  extKey('KC_SPEED_LOOP', '灯效速度循环', '速循环', 'lighting', 0xf0, 0x38, 0x00),
  extKey('KC_BRI_LOOP', '背光亮度循环', '亮循环', 'lighting', 0xff, 0xff, 0x00),
  extKey('KC_COLORU', '灯光颜色 +', '颜色+', 'lighting', 0xf0, 0x3d, 0x00),
  extKey('KC_COLORU_ALT', '灯光颜色 +', '颜色+', 'lighting', 0xf0, 0x3e, 0x00),
  extKey('KC_COLORD', '灯光颜色 -', '颜色-', 'lighting', 0xf0, 0x3c, 0x00),
  extKey('KC_LIGHT_WAY', '切换灯效方向', '灯方向', 'lighting', 0xf0, 0x3f, 0x00),
  extKey('KC_TG_CHARGING', '状态灯效开关', '状态灯', 'lighting', 0xf0, 0x49, 0x00),
  extKey('KC_LC_LIGHT_ADD', '灯效切换', '灯效+', 'lighting', 0xf0, 0x81, 0x00),
  extKey('KC_LC_BRIGHTNESS_ADD', '背光亮度 +', '亮度+', 'lighting', 0xf0, 0x82, 0x00),
  extKey('KC_LC_BRIGHTNESS_SUBTRACT', '背光亮度 -', '亮度-', 'lighting', 0xf0, 0x83, 0x00),
  extKey('KC_LC_SPEED_ADD', '灯效速度 +', '速度+', 'lighting', 0xf0, 0x84, 0x00),
  extKey('KC_LC_SPEED_SUBTRACT', '灯效速度 -', '速度-', 'lighting', 0xf0, 0x85, 0x00),
  extKey('KC_LC_COLOR_ADD', '灯光颜色 +', '颜色+', 'lighting', 0xf0, 0x86, 0x00),
  extKey('KC_LC_SPEED_LOOP', '灯效速度循环', '速循环', 'lighting', 0xf0, 0x87, 0x00),
  extKey('KC_LC_BRIGHTNESS_LOOP', '背光亮度循环', '亮循环', 'lighting', 0xf0, 0x88, 0x00),
  extKey('KC_SIDE_LIGHTU', '侧灯模式切换', '侧灯效', 'lighting', 0xf0, 0xa0, 0x00),
  extKey('KC_SIDE_BRIU', '侧灯亮度 +', '侧亮+', 'lighting', 0xf0, 0x15, 0x00),
  extKey('KC_SIDE_BRID', '侧灯亮度 -', '侧亮-', 'lighting', 0xf0, 0x16, 0x00),
  extKey('KC_SIDE_SPEEDU', '侧灯速度 +', '侧速+', 'lighting', 0xf0, 0x18, 0x00),
  extKey('KC_SIDE_SPEEDD', '侧灯速度 -', '侧速-', 'lighting', 0xf0, 0x17, 0x00),
  extKey('KC_SIDE_SPEED_LOOP', '侧灯速度循环', '侧速环', 'lighting', 0xf0, 0x19, 0x00),
  extKey('KC_SIDE_COLORU', '侧灯颜色切换', '侧颜色', 'lighting', 0xf0, 0x1a, 0x00),
  extKey('KC_SIDE_TOGGLE', '侧灯开关', '侧灯关', 'lighting', 0xf0, 0x1c, 0x00),
  extKey('KC_SIDE2_LIGHTU', '侧灯2模式切换', '侧灯2效', 'lighting', 0xf0, 0xb0, 0x00),
  extKey('KC_SIDE2_BRIU', '侧灯2亮度 +', '侧灯2亮+', 'lighting', 0xf0, 0x65, 0x00),
  extKey('KC_SIDE2_BRID', '侧灯2亮度 -', '侧灯2亮-', 'lighting', 0xf0, 0x66, 0x00),
  extKey('KC_SIDE2_SPEEDD', '侧灯2速度 -', '侧灯2速-', 'lighting', 0xf0, 0x67, 0x00),
  extKey('KC_SIDE2_SPEEDU', '侧灯2速度 +', '侧灯2速+', 'lighting', 0xf0, 0x68, 0x00),
  extKey('KC_SIDE2_SPEED_LOOP', '侧灯2速度循环', '侧灯2速环', 'lighting', 0xf0, 0x69, 0x00),
  extKey('KC_SIDE2_COLORU', '侧灯2颜色切换', '侧灯2色', 'lighting', 0xf0, 0x6a, 0x00),
  extKey('KC_SIDE2_TOGGLE', '侧灯2开关', '侧灯2开关', 'lighting', 0xf0, 0x6c, 0x00),

  // 多媒体控制
  extKey('KC_AUDIO_VOLUME_MUTE', '静音', '静音', 'media', 0x30, 0xe2, 0x00),
  extKey('KC_AUDIO_VOLUME_UP', '音量 +', '音量+', 'media', 0x30, 0xe9, 0x00),
  extKey('KC_AUDIO_VOLUME_DOWN', '音量 -', '音量-', 'media', 0x30, 0xea, 0x00),
  extKey('KC_MEDIA_PLAY_PAUSE', '播放 / 暂停', '播/停', 'media', 0x30, 0xcd, 0x00),
  extKey('KC_MEDIA_STOP', '停止播放', '停止', 'media', 0x30, 0xb7, 0x00),
  extKey('KC_MEDIA_TRACK_PREV', '上一曲', '上一曲', 'media', 0x30, 0xb6, 0x00),
  extKey('KC_MEDIA_TRACK_NEXT', '下一曲', '下一曲', 'media', 0x30, 0xb5, 0x00),
  extKey('KC_MEDIA_BRIGHTNESS_ADD', '屏幕亮度 +', '屏亮+', 'media', 0x30, 0x6f, 0x00),
  extKey('KC_MEDIA_BRIGHTNESS_SUBTRACT', '屏幕亮度 -', '屏亮-', 'media', 0x30, 0x70, 0x00),
  extKey('KC_MEDIA_SIRI', 'Siri', 'Siri', 'media', 0x30, 0xcf, 0x00),
  extKey('KC_MEDIA_MISSION_CONTROL', '任务中心', '任务中心', 'media', 0x30, 0x9f, 0x02),
  extKey('KC_MEDIA_CALCULATOR', '计算器', '计算器', 'media', 0x30, 0x92, 0x01),
  extKey('KC_MEDIA_COMPUTER', '我的电脑', '电脑', 'media', 0x30, 0x94, 0x01),
  extKey('KC_MEDIA_EMAIL', '邮箱', '邮箱', 'media', 0x30, 0x8a, 0x01),
  extKey('KC_MEDIA_WEB_HOME', '浏览器主页', '主页', 'media', 0x30, 0x23, 0x02),
  extKey('KC_MEDIA_WEB_SEARCH', '网页搜索', '搜索', 'media', 0x30, 0x21, 0x02),
  extKey('KC_MEDIA_WEB_REFRESH', '刷新网页', '刷新', 'media', 0x30, 0x27, 0x02),
  extKey('KC_MEDIA_WEB_BACK', '网页后退', '后退', 'media', 0x30, 0x24, 0x02),
  extKey('KC_MEDIA_WEB_FORWARD', '网页前进', '前进', 'media', 0x30, 0x25, 0x02),
  extKey('KC_MEDIA_WEB_FAVORITE', '收藏夹', '收藏', 'media', 0x30, 0x2a, 0x02),

  // 鼠标模拟
  extKey('KC_MOUSE_LEFT', '鼠标左键', '鼠左', 'mouse', 0x20, 0x01, 0x00),
  extKey('KC_MOUSE_RIGHT', '鼠标右键', '鼠右', 'mouse', 0x20, 0x02, 0x00),
  extKey('KC_MOUSE_MIDDLE', '鼠标中键', '鼠中', 'mouse', 0x20, 0x04, 0x00),
  extKey('KC_MOUSE_BACK', '鼠标后退', '鼠退', 'mouse', 0x20, 0x08, 0x00),
  extKey('KC_MOUSE_FORWARD', '鼠标前进', '鼠进', 'mouse', 0x20, 0x10, 0x00),
  extKey('KC_MOUSE_WHEEL_UP', '滚轮上滚', '滚轮↑', 'mouse', 0x21, 0x00, 0x01),
  extKey('KC_MOUSE_WHEEL_DOWN', '滚轮下滚', '滚轮↓', 'mouse', 0x21, 0x00, 0xff),

  // 系统控制
  extKey('KC_PWR', '系统电源', '电源', 'system', 0x40, 0x01, 0x00),
  extKey('KC_SLEP', '系统休眠', '休眠', 'system', 0x40, 0x02, 0x00),
  extKey('KC_TASK_MANAGER', '任务管理器', '任务管', 'system', 0x10, 0x03, 0x29),
  extKey('KC_WIN_SECURITY', 'Windows 安全选项', '安全项', 'system', 0x10, 0x05, 0x4c),
]);

function shortcutKey(id, label, shortLabel, type, code1, code2, desc) {
  return Object.freeze({
    id,
    label,
    shortLabel,
    desc,
    category: 'shortcut',
    type,
    code1,
    code2,
    code24: ((type & 0xff) << 16) | ((code1 & 0xff) << 8) | (code2 & 0xff),
    triplet: Object.freeze([type & 0xff, code1 & 0xff, code2 & 0xff]),
  });
}

export const MCHOSE_WIN_SHORTCUT_KEYCODES = Object.freeze([
  // 编辑与视图（实机三元组）
  shortcutKey('KC_SHORTCUT_ZOOM_OUT', '缩小视图', '缩小', 0x10, 0x01, 0x2d, 'Ctrl + -'),
  shortcutKey('KC_SHORTCUT_ZOOM_IN', '放大视图', '放大', 0x10, 0x01, 0x2e, 'Ctrl + ='),
  shortcutKey('KC_SHORTCUT_RESETTING', '重置缩放', '重置缩放', 0x10, 0x01, 0x27, 'Ctrl + 0'),
  shortcutKey('KC_SHORTCUT_RECOVER', '重做', '重做', 0x10, 0x01, 0x1c, 'Ctrl + Y'),
  shortcutKey('KC_SHORTCUT_REPEAL', '撤销', '撤销', 0x10, 0x01, 0x1d, 'Ctrl + Z'),
  shortcutKey('KC_SHORTCUT_SELECT_ALL', '全选', '全选', 0x10, 0x01, 0x04, 'Ctrl + A'),
  shortcutKey('KC_SHORTCUT_NEW', '新建窗口/文件', '新建', 0x10, 0x01, 0x11, 'Ctrl + N'),
  shortcutKey('KC_SHORTCUT_COPY', '复制', '复制', 0x10, 0x01, 0x06, 'Ctrl + C'),
  shortcutKey('KC_SHORTCUT_CUT', '剪切', '剪切', 0x10, 0x01, 0x1b, 'Ctrl + X'),
  shortcutKey('KC_SHORTCUT_PASTE', '粘贴', '粘贴', 0x10, 0x01, 0x19, 'Ctrl + V'),
  shortcutKey('KC_SHORTCUT_SAVE', '保存', '保存', 0x10, 0x01, 0x16, 'Ctrl + S'),
  shortcutKey('KC_SHORTCUT_OPEN', '打开文件', '打开', 0x10, 0x01, 0x12, 'Ctrl + O'),
  shortcutKey('KC_SHORTCUT_NEW_ITEM', '新建标签页', '新标签', 0x10, 0x01, 0x17, 'Ctrl + T'),
  shortcutKey('KC_SHORTCUT_CLOSE_ITEM', '关闭标签页', '关标签', 0x10, 0x01, 0x1a, 'Ctrl + W'),
  shortcutKey('KC_SHORTCUT_BACKWARD', '后退', '后退', 0x10, 0x04, 0x50, 'Alt + ←'),
  shortcutKey('KC_SHORTCUT_FORWARD', '前进', '前进', 0x10, 0x04, 0x4f, 'Alt + →'),

  // Windows 系统导航（实机三元组）
  shortcutKey('KC_SHORTCUT_CONV_OR_SWITCH', '任务视图', '任务视图', 0x10, 0x08, 0x2b, 'Win + Tab'),
  shortcutKey('KC_SHORTCUT_SHOW_DESKTOP', '显示桌面', '显示桌面', 0x10, 0x08, 0x07, 'Win + D'),
  shortcutKey('KC_SHORTCUT_OPEN_NARRATIVE', '讲述人', '讲述人', 0x10, 0x09, 0x58, 'Win + Ctrl + Enter'),
  shortcutKey('KC_SHORTCUT_NEW_OR_LOOP', '任务栏切换', '任务栏', 0x10, 0x08, 0x17, 'Win + T'),
  shortcutKey('KC_SHORTCUT_ACTION_CENTER', '快捷操作中心', '操作中心', 0x10, 0x08, 0x04, 'Win + A'),
  shortcutKey('KC_SHORTCUT_FILE_EXPLORER', '文件管理器', '文件管理', 0x10, 0x08, 0x08, 'Win + E'),
  shortcutKey('KC_SHORTCUT_WIN_SETTINGS', '系统设置', '系统设置', 0x10, 0x08, 0x0c, 'Win + I'),
  shortcutKey('KC_SHORTCUT_LOCK_COMPUTER', '锁定电脑', '锁屏', 0x10, 0x08, 0x0f, 'Win + L'),
  shortcutKey('KC_SHORTCUT_PROJECT_SCREEN', '无线投影', '投影', 0x10, 0x08, 0x0e, 'Win + K'),
  shortcutKey('KC_SHORTCUT_JUMP_TO_TRAY', '聚焦托盘', '聚焦托盘', 0x10, 0x08, 0x05, 'Win + B'),
  shortcutKey('KC_SHORTCUT_XBOX_GAME_BAR', '游戏栏', '游戏栏', 0x10, 0x08, 0x0a, 'Win + G'),
  shortcutKey('KC_SHORTCUT_RUN_DIALOG', '运行命令', '运行', 0x10, 0x08, 0x15, 'Win + R'),
  shortcutKey('KC_SHORTCUT_WIN_SEARCH', '系统搜索', '系统搜索', 0x10, 0x08, 0x16, 'Win + S'),
  shortcutKey('KC_SHORTCUT_ACCESSIBILITY', '辅助功能', '辅助功能', 0x10, 0x08, 0x18, 'Win + U'),
  shortcutKey('KC_SHORTCUT_QUICK_LINK', '快捷菜单', '快捷菜单', 0x10, 0x08, 0x1b, 'Win + X'),
  shortcutKey('KC_SHORTCUT_EMOJI_BOX', '表情符号', '表情面板', 0x10, 0x08, 0x37, 'Win + .'),
  shortcutKey('KC_SHORTCUT_START_MENU', '开始菜单', '开始菜单', 0x10, 0x01, 0x29, 'Ctrl + Esc'),
  shortcutKey('KC_SHORTCUT_ALT_TAB', '切换窗口', '切换窗口', 0x10, 0x04, 0x2b, 'Alt + Tab'),
  shortcutKey('KC_SHORTCUT_CLOSE_WINDOW', '关闭窗口', '关窗口', 0x10, 0x04, 0x3d, 'Alt + F4'),
  shortcutKey('KC_SHORTCUT_NEXT_APP', '下一窗口', '下个窗口', 0x10, 0x04, 0x29, 'Alt + Esc'),
  shortcutKey('KC_SHORTCUT_SCREENSHOT', '区域截屏', '区域截屏', 0x10, 0x0a, 0x16, 'Win + Shift + S'),
]);

const ALL_EXTENDED_KEYCODES = Object.freeze([
  ...MCHOSE_EXTENDED_KEYCODES,
  ...MCHOSE_WIN_SHORTCUT_KEYCODES,
]);

const EXTENDED_BY_ID = Object.freeze(
  Object.fromEntries(ALL_EXTENDED_KEYCODES.map((item) => [item.id, item]))
);

const EXTENDED_BY_CODE24 = Object.freeze(
  Object.fromEntries(ALL_EXTENDED_KEYCODES.map((item) => [item.code24, item]))
);

export const MCHOSE_EXTENDED_KEYCODE_GROUPS = Object.freeze({
  extended: Object.freeze(MCHOSE_EXTENDED_KEYCODES.filter((k) => k.category === 'extended')),
  lighting: Object.freeze(MCHOSE_EXTENDED_KEYCODES.filter((k) => k.category === 'lighting')),
  media: Object.freeze(MCHOSE_EXTENDED_KEYCODES.filter((k) => k.category === 'media')),
  mouse: Object.freeze(MCHOSE_EXTENDED_KEYCODES.filter((k) => k.category === 'mouse')),
  system: Object.freeze(MCHOSE_EXTENDED_KEYCODES.filter((k) => k.category === 'system')),
  shortcut: MCHOSE_WIN_SHORTCUT_KEYCODES,
});

export function getMchoseExtendedKeyById(id) {
  return EXTENDED_BY_ID[String(id)] || null;
}

export function getMchoseExtendedKeyByTriplet(type, code1, code2) {
  const code24 = ((type & 0xff) << 16) | ((code1 & 0xff) << 8) | (code2 & 0xff);
  return EXTENDED_BY_CODE24[code24] || null;
}

export function encodeGlwKey(keySpec) {
  if (keySpec === null || keySpec === undefined) {
    return [0x00, 0x00, 0x00];
  }
  if (Array.isArray(keySpec) && keySpec.length >= 3) {
    return [keySpec[0] & 0xff, keySpec[1] & 0xff, keySpec[2] & 0xff];
  }
  if (typeof keySpec === 'string' && EXTENDED_BY_ID[keySpec]) {
    const ext = EXTENDED_BY_ID[keySpec];
    return [ext.type, ext.code1, ext.code2];
  }
  if (typeof keySpec === 'object') {
    if (typeof keySpec.extendedId === 'string' && EXTENDED_BY_ID[keySpec.extendedId]) {
      const ext = EXTENDED_BY_ID[keySpec.extendedId];
      return [ext.type, ext.code1, ext.code2];
    }
    if (typeof keySpec.id === 'string' && EXTENDED_BY_ID[keySpec.id]) {
      const ext = EXTENDED_BY_ID[keySpec.id];
      return [ext.type, ext.code1, ext.code2];
    }
    if (typeof keySpec.type === 'number') {
      return [keySpec.type & 0xff, (keySpec.code1 ?? 0) & 0xff, (keySpec.code2 ?? 0) & 0xff];
    }
    if (typeof keySpec.code24 === 'number' && keySpec.code24 > 0xffff) {
      return [
        (keySpec.code24 >> 16) & 0xff,
        (keySpec.code24 >> 8) & 0xff,
        keySpec.code24 & 0xff,
      ];
    }
  }
  if (typeof keySpec === 'number' && keySpec > 0xffff) {
    return [(keySpec >> 16) & 0xff, (keySpec >> 8) & 0xff, keySpec & 0xff];
  }

  const usage =
    typeof keySpec === 'number'
      ? keySpec
      : typeof keySpec === 'string'
        ? webCodeToHidUsage(keySpec)
        : Number(keySpec?.hidCode ?? keySpec?.keycode ?? 0);

  if (usage === 0) return [0x00, 0x00, 0x00];
  if (usage === 255) return [GLW_KEY_TYPE.INTERNAL_FN, 0xff, 0x01];
  if (MOD_USAGE_TO_MASK[usage]) {
    return [GLW_KEY_TYPE.HID, MOD_USAGE_TO_MASK[usage], 0x00];
  }
  if (typeof keySpec === 'object' && keySpec.modifiers) {
    return [GLW_KEY_TYPE.HID, keySpec.modifiers & 0xff, usage & 0xff];
  }
  return [GLW_KEY_TYPE.HID, 0x00, usage & 0xff];
}

export function decodeGlwKey(type, code1, code2) {
  const t = type & 0xff;
  const c1 = code1 & 0xff;
  const c2 = code2 & 0xff;
  const code24 = (t << 16) | (c1 << 8) | c2;
  const extMatch = EXTENDED_BY_CODE24[code24] || null;

  if (t === GLW_KEY_TYPE.EMPTY) {
    return { type: t, code1: c1, code2: c2, code24, kind: 'empty', hidCode: 0, webCode: null };
  }
  if (t === GLW_KEY_TYPE.INHERIT) {
    if (c1 === 0xff && c2 === 0x00 && extMatch) {
      return {
        type: t,
        code1: c1,
        code2: c2,
        code24,
        kind: 'lighting',
        extendedId: extMatch.id,
        label: extMatch.label,
        shortLabel: extMatch.shortLabel,
        category: extMatch.category,
        hidCode: 0,
        webCode: null,
      };
    }
    return { type: t, code1: c1, code2: c2, code24, kind: 'inherit', hidCode: 0, webCode: null };
  }
  if (t === GLW_KEY_TYPE.HID) {
    if (c1 === 0 && c2 === 0) {
      return {
        type: t,
        code1: c1,
        code2: c2,
        code24,
        kind: 'disabled',
        extendedId: 'KC_Forbid',
        label: '禁用按键',
        shortLabel: '禁用',
        category: 'extended',
        hidCode: 0,
        webCode: null,
      };
    }
    if (c1 > 0 && c2 === 0 && MOD_MASK_TO_USAGE[c1]) {
      const hidCode = MOD_MASK_TO_USAGE[c1];
      return {
        type: t,
        code1: c1,
        code2: c2,
        code24,
        kind: 'modifier',
        hidCode,
        webCode: hidUsageToWebCode(hidCode),
      };
    }
    if (c1 > 0 && c2 > 0) {
      return {
        type: t,
        code1: c1,
        code2: c2,
        code24,
        kind: 'combo',
        modifiers: c1,
        hidCode: c2,
        webCode: hidUsageToWebCode(c2),
        ...(extMatch
          ? {
              extendedId: extMatch.id,
              label: extMatch.label,
              shortLabel: extMatch.shortLabel,
              category: extMatch.category,
            }
          : {}),
      };
    }
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'key',
      hidCode: c2,
      webCode: hidUsageToWebCode(c2),
    };
  }
  if (t >= GLW_KEY_TYPE.DKS && t <= GLW_KEY_TYPE.LT) {
    const advMap = {
      [GLW_KEY_TYPE.DKS]: 'DKS',
      [GLW_KEY_TYPE.TGL]: 'TGL',
      [GLW_KEY_TYPE.MT]: 'MT',
      [GLW_KEY_TYPE.RS]: 'RS',
      [GLW_KEY_TYPE.SOCD]: 'SOCD',
      [GLW_KEY_TYPE.LT]: 'LT',
    };
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'advanced',
      advancedType: advMap[t],
      slot: c1,
      extra: c2,
      hidCode: 0,
      webCode: null,
    };
  }
  if (t === GLW_KEY_TYPE.INTERNAL_FN && c1 === 0xff) {
    const layerMod = c2 & 0x03;
    const layerMetaMap = {
      0: { extendedId: 'KC_FN0', label: 'Win 默认层', shortLabel: 'Win 默认', hidCode: 0, webCode: null },
      1: { extendedId: 'KC_FN1', label: 'Win Fn', shortLabel: 'Win Fn', hidCode: 255, webCode: 'Fn' },
      2: { extendedId: 'KC_FN2', label: 'Mac 默认层', shortLabel: 'Mac 默认', hidCode: 0, webCode: null },
      3: { extendedId: 'KC_FN3', label: 'Mac Fn', shortLabel: 'Mac Fn', hidCode: 255, webCode: 'Fn' },
    };
    const meta = layerMetaMap[layerMod] || {
      extendedId: `KC_FN${c2}`,
      label: `FN${c2}`,
      shortLabel: `FN${c2}`,
      hidCode: 0,
      webCode: null,
    };
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'fn',
      layerMod,
      profileIndex: c2 >> 2,
      extendedId: meta.extendedId,
      label: meta.label,
      shortLabel: meta.shortLabel,
      category: 'extended',
      hidCode: meta.hidCode,
      webCode: meta.webCode,
    };
  }
  if (t === GLW_KEY_TYPE.MEDIA) {
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'media',
      mediaCode: c1 | (c2 << 8),
      extendedId: extMatch?.id || null,
      label: extMatch?.label || `媒体键 0x${(c1 | (c2 << 8)).toString(16)}`,
      shortLabel: extMatch?.shortLabel || 'Media',
      category: 'media',
      hidCode: 0,
      webCode: null,
    };
  }
  if (t === GLW_KEY_TYPE.MACRO) {
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'macro',
      macroIndex: c1,
      label: `宏 M${c1}`,
      shortLabel: `M${c1}`,
      hidCode: 0,
      webCode: null,
    };
  }
  if (t === GLW_KEY_TYPE.MOUSE || t === GLW_KEY_TYPE.MOUSE_WHEEL) {
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'mouse',
      extendedId: extMatch?.id || null,
      label: extMatch?.label || '鼠标按键',
      shortLabel: extMatch?.shortLabel || 'Mouse',
      category: 'mouse',
      hidCode: 0,
      webCode: null,
    };
  }
  if (t === GLW_KEY_TYPE.POWER) {
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: 'system',
      extendedId: extMatch?.id || null,
      label: extMatch?.label || '系统控制',
      shortLabel: extMatch?.shortLabel || 'Sys',
      category: 'system',
      hidCode: 0,
      webCode: null,
    };
  }
  if (extMatch) {
    return {
      type: t,
      code1: c1,
      code2: c2,
      code24,
      kind: extMatch.category === 'lighting' ? 'lighting' : 'extended',
      extendedId: extMatch.id,
      label: extMatch.label,
      shortLabel: extMatch.shortLabel,
      category: extMatch.category,
      hidCode: 0,
      webCode: null,
    };
  }
  return {
    type: t,
    code1: c1,
    code2: c2,
    code24,
    kind: 'special',
    label: `功能 0x${code24.toString(16).toUpperCase()}`,
    shortLabel: 'FN',
    hidCode: 0,
    webCode: null,
  };
}

const WEB_CODE_SHORT_LABEL_MAP = Object.freeze({
  Escape: 'Esc',
  Backspace: 'Bksp',
  CapsLock: 'Caps',
  PrintScreen: 'PrSc',
  ScrollLock: 'ScLk',
  Pause: 'Pause',
  Insert: 'Ins',
  Delete: 'Del',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ControlLeft: 'LCtrl',
  ControlRight: 'RCtrl',
  ShiftLeft: 'LShift',
  ShiftRight: 'RShift',
  AltLeft: 'LAlt',
  AltRight: 'RAlt',
  MetaLeft: 'LWin',
  MetaRight: 'RWin',
  ContextMenu: 'App',
  NumLock: 'Num',
  NumpadDivide: 'Num/',
  NumpadMultiply: 'Num*',
  NumpadSubtract: 'Num-',
  NumpadAdd: 'Num+',
  NumpadEnter: 'NumEnt',
  NumpadDecimal: 'Num.',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
});

function shortLabelForWebCode(webCode) {
  if (!webCode) return '';
  if (WEB_CODE_SHORT_LABEL_MAP[webCode]) return WEB_CODE_SHORT_LABEL_MAP[webCode];
  if (webCode.startsWith('Key')) return webCode.slice(3);
  if (webCode.startsWith('Digit')) return webCode.slice(5);
  if (webCode.startsWith('Numpad')) return webCode.slice(6);
  return webCode;
}

/**
 * 将 decodeGlwKey 解码结果转换为界面可显示的友好中文/键帽短标签
 */
export function formatGlwKeybindLabel(decoded, fallbackLabel = '', options = {}) {
  if (!decoded || typeof decoded !== 'object') return fallbackLabel || '';
  const isMacLayer = Boolean(options?.isMacLayer);
  if (decoded.kind === 'empty') return '';
  if (decoded.kind === 'inherit') return '△';
  if (isMacLayer && decoded.kind === 'modifier') {
    if (decoded.webCode === 'AltLeft') return 'Opt';
    if (decoded.webCode === 'AltRight') return 'ROpt';
    if (decoded.webCode === 'MetaLeft') return 'Cmd';
    if (decoded.webCode === 'MetaRight') return 'RCmd';
  }
  if (decoded.shortLabel) return decoded.shortLabel;
  if (decoded.label) return decoded.label;
  if (decoded.kind === 'combo') {
    const mod = Number(decoded.modifiers || decoded.code1 || 0);
    const parts = [];
    if (mod & 0x11) parts.push('Ctrl');
    if (mod & 0x22) parts.push('Shift');
    if (mod & 0x44) parts.push(isMacLayer ? 'Opt' : 'Alt');
    if (mod & 0x88) parts.push(isMacLayer ? 'Cmd' : 'Win');
    const keyLbl = shortLabelForWebCode(decoded.webCode);
    if (keyLbl) parts.push(keyLbl);
    return parts.join('+') || fallbackLabel || '组合键';
  }
  if (decoded.kind === 'key' || decoded.kind === 'modifier') {
    return shortLabelForWebCode(decoded.webCode) || fallbackLabel || '';
  }
  if (decoded.kind === 'advanced') {
    return decoded.advancedType || 'ADV';
  }
  return fallbackLabel || '';
}
