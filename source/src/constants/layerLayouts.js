// 键盘 4 层配置体系 (对齐前行者 EWEADN / 星闪官方协议)
// Layer 0: Win Base (win_default)
// Layer 1: Win Fn (win_fn) - 对齐截图 media_1791893825095_8fbe1eb7.png
// Layer 2: Mac Base (mac_default) - 对齐截图 media_1791893815976_3b3cf5d9.png
// Layer 3: Mac Fn (mac_fn)

export const LAYER_DEFINITIONS = [
  { id: 'win_default', label: 'Win Base', layerIndex: 0, desc: 'Windows 基础按键层' },
  { id: 'win_fn', label: 'Win Fn', layerIndex: 1, desc: 'Windows Fn 扩展组合层' },
  { id: 'mac_default', label: 'Mac Base', layerIndex: 2, desc: 'macOS 基础按键层 (Option ⌥ / Command ⌘)' },
  { id: 'mac_fn', label: 'Mac Fn', layerIndex: 3, desc: 'macOS Fn 多媒体扩展层' },
];

// Mac Base 层默认修饰键映射 (与 Win Base 的差异，对齐截屏 media_1791893815976_3b3cf5d9.png)
export const MAC_BASE_DEFAULTS = {
  ControlLeft: { label: 'L-Ctrl', isSwapped: true },
  MetaLeft: { label: 'L-Alt', isSwapped: true }, // Option ⌥ (粉橙色换位按键)
  AltLeft: { label: 'Win', isSwapped: false },    // Command ⌘
  AltRight: { label: 'R-Win', isSwapped: false },  // Command ⌘
  ContextMenu: { label: 'R-Ctrl', isSwapped: false },
};

// Win Fn 层出厂默认映射 (100% 对齐官方 AE64-MAX 与星闪 64 配列真实出厂按键)
export const WIN_FN_DEFAULTS = {
  // 数字行 -> ~ , F1 ~ F12, 计算器
  Escape: { label: '~', id: 'Backquote', keycode: 0x0035 },
  Backquote: { label: '~', id: 'Backquote', keycode: 0x0035 },
  Digit1: { label: 'F1', id: 'F1', keycode: 0x003a },
  Digit2: { label: 'F2', id: 'F2', keycode: 0x003b },
  Digit3: { label: 'F3', id: 'F3', keycode: 0x003c },
  Digit4: { label: 'F4', id: 'F4', keycode: 0x003d },
  Digit5: { label: 'F5', id: 'F5', keycode: 0x003e },
  Digit6: { label: 'F6', id: 'F6', keycode: 0x003f },
  Digit7: { label: 'F7', id: 'F7', keycode: 0x0040 },
  Digit8: { label: 'F8', id: 'F8', keycode: 0x0041 },
  Digit9: { label: 'F9', id: 'F9', keycode: 0x0042 },
  Digit0: { label: 'F10', id: 'F10', keycode: 0x0043 },
  Minus: { label: 'F11', id: 'F11', keycode: 0x0044 },
  Equal: { label: 'F12', id: 'F12', keycode: 0x0045 },
  Backspace: { label: '计算器', id: 'Calculator', icon: 'Calculator', keycode: 0x2192 },
  Delete: { label: 'Del', id: 'Delete', keycode: 0x004c },

  // QWERTY 行
  Tab: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyQ: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyW: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyE: { label: '背光开关', id: 'LightToggle', icon: 'LightToggle', keycode: 0xf307 },
  KeyR: { label: '灯效+', id: 'LightBrightUp', icon: 'LightBrightUp', keycode: 0xf302 },
  KeyT: { label: '颜色', id: 'LightColorCycle', icon: 'LightColorCycle', keycode: 0xf301 },
  KeyY: { label: '底灯开', id: 'UnderglowToggle', icon: 'UnderglowToggle', keycode: 0xf317 },
  KeyU: { label: '底灯模', id: 'UnderglowModeNext', icon: 'UnderglowModeNext', keycode: 0xf310 },
  KeyI: { label: '底灯颜', id: 'UnderglowColor', icon: 'UnderglowColor', keycode: 0xf311 },
  KeyO: { label: '恢复出厂', id: 'ResetFactory', icon: 'ResetFactory', keycode: 0xf200 },
  KeyP: { label: 'PrtScr', id: 'PrintScreen', keycode: 0x0046 },
  BracketLeft: { label: 'Scroll', id: 'ScrollLock', keycode: 0x0047 },
  BracketRight: { label: 'Pause', id: 'Pause', keycode: 0x0048 },
  Backslash: { label: '△', isPassThrough: true, keycode: 0x0001 },

  // ASDF 行
  CapsLock: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyA: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyS: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyD: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyF: { label: '上一曲', id: 'MediaPrev', icon: 'MediaPrev', keycode: 0x20b6 },
  KeyG: { label: '配置 1', id: 'Profile1', keycode: 0xf205 },
  KeyH: { label: '配置 2', id: 'Profile2', keycode: 0xf206 },
  KeyJ: { label: '配置 3', id: 'Profile3', keycode: 0xf207 },
  KeyK: { label: '配置 4', id: 'Profile4', keycode: 0xf208 },
  KeyL: { label: 'Ins', id: 'Insert', keycode: 0x0049 },
  Semicolon: { label: 'Home', id: 'Home', keycode: 0x004a },
  Quote: { label: 'End', id: 'End', keycode: 0x004d },
  Enter: { label: '△', isPassThrough: true, keycode: 0x0001 },

  // ZXCV 行
  ShiftLeft: { label: '△', isPassThrough: true, keycode: 0x0001 },
  KeyZ: { label: '音量+', id: 'VolumeUp', icon: 'VolumeUp', keycode: 0x20e9 },
  KeyX: { label: '音量-', id: 'VolumeDown', icon: 'VolumeDown', keycode: 0x20ea },
  KeyC: { label: '静音', id: 'VolumeMute', icon: 'VolumeMute', keycode: 0x20e2 },
  KeyV: { label: '下一曲', id: 'MediaNext', icon: 'MediaNext', keycode: 0x20b5 },
  KeyB: { label: '循环模式', id: 'LoopMode', keycode: 0xf20a },
  KeyN: { label: '播/暂', id: 'MediaPlayPause', icon: 'MediaPlayPause', keycode: 0x20cd },
  KeyM: { label: 'Mac模式', id: 'SystemMac', keycode: 0xf202 },
  Comma: { label: 'Win模式', id: 'SystemWin', keycode: 0xf201 },
  Period: { label: 'PgUp', id: 'PageUp', keycode: 0x004b },
  Slash: { label: 'PgDn', id: 'PageDown', keycode: 0x004e },
  ShiftRight: { label: '△', isPassThrough: true, keycode: 0x0001 },
  ArrowUp: { label: '亮度+', id: 'LightBrightUp', icon: 'LightBrightUp', keycode: 0xf302 },

  // 底行 (无特殊Fn绑定的键显示 △ 透传)
  ControlLeft: { label: '△', isPassThrough: true, keycode: 0x0001 },
  MetaLeft: { label: '锁Win', id: 'WinLock', icon: 'WinLock', keycode: 0xf209 },
  AltLeft: { label: '△', isPassThrough: true, keycode: 0x0001 },
  Space: { label: '△', isPassThrough: true, keycode: 0x0001 },
  AltRight: { label: '△', isPassThrough: true, keycode: 0x0001 },
  Fn: { label: '△', isPassThrough: true, keycode: 0x0001 },
  ControlRight: { label: '△', isPassThrough: true, keycode: 0x0001 },
  ArrowLeft: { label: '速度-', id: 'LightSpeedDown', icon: 'LightSpeedDown', keycode: 0xf305 },
  ArrowDown: { label: '亮度-', id: 'LightBrightDown', icon: 'LightBrightDown', keycode: 0xf303 },
  ArrowRight: { label: '速度+', id: 'LightSpeedUp', icon: 'LightSpeedUp', keycode: 0xf304 },
};

// Mac Fn 层出厂默认映射 (对齐 Mac 原生多媒体系统键)
export const MAC_FN_DEFAULTS = {
  Backquote: { label: '` ~' },
  Digit1: { label: '亮度 -', id: 'BrightnessDown' },
  Digit2: { label: '亮度 +', id: 'BrightnessUp' },
  Digit3: { label: '任务控制', id: 'TaskView' },
  Digit4: { label: '启动台', id: 'Calculator' },
  Digit5: { label: 'F5', id: 'F5' },
  Digit6: { label: 'F6', id: 'F6' },
  Digit7: { label: '上一曲', id: 'MediaPrev' },
  Digit8: { label: '播/暂', id: 'MediaPlayPause' },
  Digit9: { label: '下一曲', id: 'MediaNext' },
  Digit0: { label: '静音', id: 'VolumeMute' },
  Minus: { label: '音量 -', id: 'VolumeDown' },
  Equal: { label: '音量 +', id: 'VolumeUp' },
  Backspace: { label: '灯效开关', id: 'LightToggle' },
  Delete: { label: 'PrtScr', id: 'PrintScreen' },
  Home: { label: 'PrtScr', id: 'PrintScreen' },

  Tab: { label: 'Tab' },
  KeyQ: { label: '▵', isPassThrough: true },
  KeyW: { label: '▵', isPassThrough: true },
  KeyE: { label: '▵', isPassThrough: true },
  KeyR: { label: '▵', isPassThrough: true },
  KeyT: { label: '▵', isPassThrough: true },
  KeyY: { label: '▵', isPassThrough: true },
  KeyU: { label: '▵', isPassThrough: true },
  KeyI: { label: '▵', isPassThrough: true },
  KeyO: { label: '▵', isPassThrough: true },
  KeyP: { label: '背光亮度-', id: 'LightBrightDown' },
  BracketLeft: { label: '速度-', id: 'LightSpeedDown' },
  BracketRight: { label: '速度+', id: 'LightSpeedUp' },
  Backslash: { label: '模式顺切', id: 'LightModeNext' },
  End: { label: 'Insert', id: 'Insert' },

  CapsLock: { label: 'Caps' },
  KeyA: { label: '我的电脑', id: 'MyComputer' },
  KeyS: { label: 'Win模式', id: 'SystemWin' },
  KeyD: { label: 'Mac模式', id: 'SystemMac' },
  KeyF: { label: '▵', isPassThrough: true },
  KeyG: { label: '▵', isPassThrough: true },
  KeyH: { label: '▵', isPassThrough: true },
  KeyJ: { label: '▵', isPassThrough: true },
  KeyK: { label: '▵', isPassThrough: true },
  KeyL: { label: '▵', isPassThrough: true },
  Semicolon: { label: '▵', isPassThrough: true },
  Quote: { label: '▵', isPassThrough: true },
  Enter: { label: 'Enter' },
  PageUp: { label: 'ScrLk', id: 'ScrollLock' },

  ShiftLeft: { label: 'Shift' },
  KeyZ: { label: '▵', isPassThrough: true },
  KeyX: { label: '▵', isPassThrough: true },
  KeyC: { label: '▵', isPassThrough: true },
  KeyV: { label: '▵', isPassThrough: true },
  KeyB: { label: '▵', isPassThrough: true },
  KeyN: { label: '▵', isPassThrough: true },
  KeyM: { label: '▵', isPassThrough: true },
  Comma: { label: '▵', isPassThrough: true },
  Period: { label: '▵', isPassThrough: true },
  Slash: { label: '▵', isPassThrough: true },
  ShiftRight: { label: 'Shift' },
  ArrowUp: { label: '背光亮度+', id: 'LightBrightUp' },
  PageDown: { label: 'Pause', id: 'Pause' },

  ControlLeft: { label: '▵', isPassThrough: true },
  MetaLeft: { label: 'WinLock', id: 'WinLock' },
  AltLeft: { label: '▵', isPassThrough: true },
  Space: { label: '▵', isPassThrough: true },
  AltRight: { label: '▵', isPassThrough: true },
  Fn: { label: '▵', isPassThrough: true },
  ControlRight: { label: '▵', isPassThrough: true },
  ArrowLeft: { label: '色彩切换', id: 'LightColorCycle' },
  ArrowDown: { label: '背光亮度-', id: 'LightBrightDown' },
  ArrowRight: { label: '流动速度+', id: 'LightSpeedUp' },
};

export const LAYER_DEFAULT_MAPPINGS = {
  win_default: {}, // 基础层使用物理键自身 label
  win_fn: WIN_FN_DEFAULTS,
  mac_default: MAC_BASE_DEFAULTS,
  mac_fn: MAC_FN_DEFAULTS,
};

/**
 * 获取指定层中特定按键的生效配置 (自定义改键 > 该层出厂预设 > 物理基础键)
 */
export function resolveKeyForLayer(activeLayer, keyObj, customKeyMappings = {}) {
  const layerDefaults = LAYER_DEFAULT_MAPPINGS[activeLayer] || {};
  const defaultEntry = layerDefaults[keyObj.id];

  const userMapped = customKeyMappings[activeLayer]?.[keyObj.id];
  if (userMapped) {
    // 检查是否与该层出厂预设相同：相同则视为出厂默认而非改键
    const isSameAsDefault = defaultEntry && (
      (userMapped.keycode && defaultEntry.keycode && userMapped.keycode === defaultEntry.keycode) ||
      (userMapped.id && defaultEntry.id && userMapped.id === defaultEntry.id) ||
      (userMapped.label && defaultEntry.label && userMapped.label === defaultEntry.label)
    );
    if (!isSameAsDefault) {
      const isPass = userMapped.id === 'PassThrough' || userMapped.isPassThrough || userMapped.label === '△' || userMapped.label === '▵';
      return {
        label: isPass ? '△' : userMapped.label,
        isReplaced: !isPass,
        isSwapped: false,
        isPassThrough: isPass,
        rawItem: userMapped,
      };
    }
  }

  if (defaultEntry) {
    const isPass = !!defaultEntry.isPassThrough || defaultEntry.label === '△' || defaultEntry.label === '▵';
    return {
      label: isPass ? '△' : defaultEntry.label,
      isReplaced: false,
      isSwapped: !!defaultEntry.isSwapped,
      isPassThrough: isPass,
      rawItem: defaultEntry,
    };
  }

  // 基础兜底 (Fn 层未特别定义的按键默认透传 △，Base 层默认物理按键)
  const isFnLayer = activeLayer === 'win_fn' || activeLayer === 'mac_fn';
  if (isFnLayer) {
    return {
      label: '△',
      isReplaced: false,
      isSwapped: false,
      isPassThrough: true,
      rawItem: { label: '△', isPassThrough: true, keycode: 0x0001 },
    };
  }

  return {
    label: keyObj.label,
    isReplaced: false,
    isSwapped: false,
    isPassThrough: false,
    rawItem: keyObj,
  };
}
