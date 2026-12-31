/**
 * 迈从 (MCHOSE) 键盘背光、GT 75 侧翼光剑灯带与预设色盘目录
 */

export const MCHOSE_KB_MAIN_EFFECTS = Object.freeze([
  { id: 0, mode: 0, key: 'custom', name: '自定义单键', supportsColor: true, supportsSpeed: false, supportsDirection: false, isCustomPerKey: true },
  { id: 1, mode: 1, key: 'aurora', name: '极光映射', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 2, mode: 2, key: 'snowTrace', name: '踏雪无痕', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 3, mode: 3, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false, supportsDirection: false },
  { id: 4, mode: 4, key: 'breathing', name: '脉动呼吸', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 5, mode: 5, key: 'disco', name: '迪斯科', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 6, mode: 6, key: 'waveH', name: '横向波浪', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 7, mode: 7, key: 'waveV', name: '纵向波浪', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 8, mode: 8, key: 'centerSpread', name: '中心扩散', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 9, mode: 9, key: 'starTwinkle', name: '星光闪烁', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 10, mode: 10, key: 'centerVortex', name: '中心回旋', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 11, mode: 11, key: 'bottomRise', name: '底部升降', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 12, mode: 12, key: 'bounce', name: '往复回弹', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 13, mode: 13, key: 'keyRipple', name: '按键涟漪', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 14, mode: 14, key: 'staticRipple', name: '常亮涟漪', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 15, mode: 15, key: 'keyTrail', name: '按键残影', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 16, mode: 16, key: 'keyFirework', name: '按键烟花', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 17, mode: 17, key: 'keyBeam', name: '按键光柱', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 18, mode: 18, key: 'diagonalStream', name: '斜向流光', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 19, mode: 19, key: 'laserRain', name: '激光雨', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 20, mode: 20, key: 'sparkle', name: '光点闪烁', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 21, mode: 21, key: 'firework', name: '烟花绽放', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 22, mode: 22, key: 'triangleBounce', name: '三角回弹', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 23, mode: 23, key: 'collabExclusive', name: '联名专属灯效', supportsColor: false, supportsSpeed: true, supportsDirection: false, isCollabExclusive: true },
  { id: 255, mode: 255, key: 'off', name: '关闭灯光', supportsColor: false, supportsSpeed: false, supportsDirection: false },
]);

export const MCHOSE_GT75_SIDE_EFFECTS = Object.freeze([
  { id: 0, mode: 0, key: 'follow', name: '跟随主背光', supportsColor: false, supportsSpeed: false },
  { id: 1, mode: 1, key: 'streamer', name: '流光溢彩', supportsColor: true, supportsSpeed: true },
  { id: 2, mode: 2, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 3, mode: 3, key: 'breathing', name: '呼吸渐变', supportsColor: true, supportsSpeed: true },
  { id: 4, mode: 4, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false },
  { id: 5, mode: 5, key: 'pressureTouch', name: '压感触控', supportsColor: true, supportsSpeed: true, isGt75Exclusive: true },
  { id: 6, mode: 6, key: 'custom', name: '自定义单珠', supportsColor: true, supportsSpeed: false, isCustomPerKey: true },
]);

// God 60 / Ace 75 等标准 GLW 氛围灯带模式（自定义单珠模式 ID 为 5，与 GT 75 的 6 区分）
export const MCHOSE_STD_SIDE_EFFECTS = Object.freeze([
  { id: 0, mode: 0, key: 'follow', name: '跟随主背光', supportsColor: false, supportsSpeed: false },
  { id: 1, mode: 1, key: 'streamer', name: '流光溢彩', supportsColor: true, supportsSpeed: true },
  { id: 2, mode: 2, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 3, mode: 3, key: 'breathing', name: '呼吸渐变', supportsColor: true, supportsSpeed: true },
  { id: 4, mode: 4, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false },
  { id: 5, mode: 5, key: 'custom', name: '自定义单珠', supportsColor: true, supportsSpeed: false, isCustomPerKey: true },
]);

export function getMchoseSideEffects(modelKey = 'gt75', protocolFamily = 'glw') {
  if (String(protocolFamily).toLowerCase() === 'qhw') {
    return MCHOSE_QHW_SIDE_EFFECTS;
  }
  const key = String(modelKey || 'gt75').toLowerCase();
  if (key === 'gt75' || key.includes('gt75')) {
    return MCHOSE_GT75_SIDE_EFFECTS;
  }
  return MCHOSE_STD_SIDE_EFFECTS;
}

// God 60 顶部双分离灯组（topLight，独立控制，e[44..51]）
export const MCHOSE_TOP_LIGHT_EFFECTS = Object.freeze([
  { id: 0, mode: 0, key: 'follow', name: '跟随主背光', supportsColor: false, supportsSpeed: false },
  { id: 1, mode: 1, key: 'streamer', name: '流光溢彩', supportsColor: true, supportsSpeed: true },
  { id: 2, mode: 2, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 3, mode: 3, key: 'breathing', name: '呼吸渐变', supportsColor: true, supportsSpeed: true },
  { id: 4, mode: 4, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false },
]);

// Ace 75 8K Logo 灯（含跟随主背光）
export const MCHOSE_LOGO_LIGHT_EFFECTS = Object.freeze([
  { id: 0, mode: 0, key: 'follow', name: '跟随主背光', supportsColor: false, supportsSpeed: false },
  { id: 1, mode: 1, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 2, mode: 2, key: 'breathing', name: '呼吸渐变', supportsColor: true, supportsSpeed: true },
  { id: 3, mode: 3, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false },
]);

// Ace 75 16K Logo 灯（无跟随模式）
export const MCHOSE_LOGO_LIGHT_EFFECTS_NO_FOLLOW = Object.freeze([
  { id: 0, mode: 0, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 1, mode: 1, key: 'breathing', name: '呼吸渐变', supportsColor: true, supportsSpeed: true },
  { id: 2, mode: 2, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false },
]);

// K99 V3 / K87 V3 第三灯区侧边灯带
export const MCHOSE_SIDE2_STRIP_EFFECTS = Object.freeze([
  { id: 0, mode: 0, key: 'streamer', name: '单色流光', supportsColor: true, supportsSpeed: true },
  { id: 1, mode: 1, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 2, mode: 2, key: 'static', name: '静谧常亮', supportsColor: true, supportsSpeed: false },
  { id: 3, mode: 3, key: 'breathing', name: '呼吸渐变', supportsColor: true, supportsSpeed: true },
]);

export function getMchoseSide2Effects(modelKey = 'god60', protocolFamily = 'glw', side2LightType = 'topLight') {
  const key = String(modelKey || '').toLowerCase();
  if (side2LightType === 'topLight' || key === 'god60' || key.includes('god60')) {
    return MCHOSE_TOP_LIGHT_EFFECTS;
  }
  if (side2LightType === 'logo') {
    return key === 'ace75_16k' ? MCHOSE_LOGO_LIGHT_EFFECTS_NO_FOLLOW : MCHOSE_LOGO_LIGHT_EFFECTS;
  }
  if (side2LightType === 'sideLight' || String(protocolFamily).toLowerCase() === 'qhw') {
    return MCHOSE_SIDE2_STRIP_EFFECTS;
  }
  return MCHOSE_TOP_LIGHT_EFFECTS;
}

export const MCHOSE_QHW_MAIN_EFFECTS = Object.freeze([
  { id: 1, mode: 1, key: 'tidalrhythm', name: '横向波浪', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 2, mode: 2, key: 'surgingtide', name: '纵向波浪', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 3, mode: 3, key: 'colorfulfountain', name: '中心扩散', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 4, mode: 4, key: 'galaxyroaming', name: '星光闪烁', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 5, mode: 5, key: 'pulsation', name: '呼吸', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 6, mode: 6, key: 'auroramapping', name: '七彩循环', supportsColor: false, supportsSpeed: true, supportsDirection: false },
  { id: 7, mode: 7, key: 'flowerdance', name: '迪斯科', supportsColor: false, supportsSpeed: true, supportsDirection: false },
  { id: 8, mode: 8, key: 'iconTranquility', name: '常亮', supportsColor: true, supportsSpeed: false, supportsDirection: false },
  { id: 9, mode: 9, key: 'shadowsteps', name: '线性渐变', supportsColor: true, supportsSpeed: false, supportsDirection: false },
  { id: 10, mode: 10, key: 'surgerhythm', name: '底部升降', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 11, mode: 11, key: 'iconOcean', name: '往复回弹', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 12, mode: 12, key: 'spiral', name: '中心回旋', supportsColor: true, supportsSpeed: true, supportsDirection: true },
  { id: 13, mode: 13, key: 'flowdance', name: '斜向流光', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 14, mode: 14, key: 'iconRaining', name: '激光雨', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 15, mode: 15, key: 'iconStars', name: '光点闪烁', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 16, mode: 16, key: 'iconFireworks', name: '烟花', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 17, mode: 17, key: 'rippleflow', name: '三角回弹', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 18, mode: 18, key: 'ripple', name: '常亮涟漪', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 19, mode: 19, key: 'rippledance', name: '按键涟漪', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 20, mode: 20, key: 'instantflash', name: '按键残影', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 21, mode: 21, key: 'matrixshadows', name: '按键烟花', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 22, mode: 22, key: 'melodypiano', name: '按键光柱', supportsColor: true, supportsSpeed: true, supportsDirection: false },
  { id: 65, mode: 65, key: 'custom', name: '自定义单键', supportsColor: true, supportsSpeed: false, supportsDirection: false, isCustomPerKey: true },
  { id: 255, mode: 255, key: 'off', name: '关闭灯光', supportsColor: false, supportsSpeed: false, supportsDirection: false },
]);

export const MCHOSE_QHW_SIDE_EFFECTS = Object.freeze([
  { id: 1, mode: 1, key: 'streamer', name: '流光', supportsColor: true, supportsSpeed: true },
  { id: 2, mode: 2, key: 'neon', name: '七彩循环', supportsColor: false, supportsSpeed: true },
  { id: 3, mode: 3, key: 'static', name: '常亮', supportsColor: true, supportsSpeed: false },
  { id: 4, mode: 4, key: 'breathing', name: '呼吸', supportsColor: true, supportsSpeed: true },
]);

export const MCHOSE_PRESET_COLORS = Object.freeze([
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#00E5FF',
  '#2962F4',
  '#AF52DE',
  '#F8FAFC',
]);

export function getMchoseCollabEffectName(collabType) {
  if (collabType === 1) return 'Alaya 专属灯效';
  if (collabType === 2) return '猩红深渊';
  return '联名专属灯效';
}
