import React, { useState, useRef, useEffect, useCallback, useContext } from 'react';
import { 
  Sun, 
  Palette, 
  Sparkles, 
  Sliders, 
  Play, 
  RotateCcw, 
  Check, 
  CheckCircle2,
  Layers,
  Link2,
  Unlink2,
} from 'lucide-react';
import { keyboardService } from '../services/keyboardService';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { Slider, Switch } from './ui';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import { OFFICIAL_LIGHTING_ICONS } from '../constants/officialLightingIcons';
import ThemeContext from '../theme/ThemeContext';
import { HairlineDivider } from './ui/LiquidGlass3Primitives';

// 官方标准 20 种硬件预设灯效模式 (精准对齐星闪官方驱动 Gi 协议: mode 0 ~ 19，L1 ~ L20)
export const SPARK_LIGHT_MODES = [
  { id: 1, mode: 0, label: 'L1', name: '全时恒亮', desc: '全键纯色恒亮或全彩光谱常亮', supportRainbow: true },
  { id: 2, mode: 1, label: 'L2', name: '随波逐流', desc: '七彩波浪横向涌动流淌', supportRainbow: true },
  { id: 3, mode: 2, label: 'L3', name: '潮起潮落', desc: '整行同色上下潮汐般渐变起伏', supportRainbow: true },
  { id: 4, mode: 3, label: 'L4', name: '涟漪清漾', desc: '光波自键盘中心向外层层涟漪扩散', supportRainbow: true },
  { id: 5, mode: 4, label: 'L5', name: '旋转风暴', desc: '螺旋光弧围绕中心高速回旋风暴', supportRainbow: true },
  { id: 6, mode: 5, label: 'L6', name: '幸运彩虹', desc: '全彩光谱围绕中心绚丽风车旋转', supportRainbow: true },
  { id: 7, mode: 6, label: 'L7', name: '彩色漩涡', desc: '中心向两侧对称扩展流转漩涡', supportRainbow: true },
  { id: 8, mode: 7, label: 'L8', name: '闪耀彩虹', desc: '多角星芒单键独立闪烁呼吸', supportRainbow: true },
  { id: 9, mode: 8, label: 'L9', name: '熠熠生辉', desc: '光斑错落滑落闪耀如星雨生辉', supportRainbow: true },
  { id: 10, mode: 9, label: 'L10', name: '移动窗格', desc: '色块左右往复扫掠到尽头切换', supportRainbow: true },
  { id: 11, mode: 10, label: 'L11', name: '行云流水', desc: '斜向彩虹色带交错奔涌如行云流水', supportRainbow: true },
  { id: 12, mode: 11, label: 'L12', name: '正弦曲线', desc: '同轴正弦光环向外波纹扩散', supportRainbow: true },
  { id: 13, mode: 12, label: 'L13', name: '斑斓镶嵌', desc: '多色气旋色块斑斓交织流转', supportRainbow: true },
  { id: 14, mode: 13, label: 'L14', name: '百花争艳', desc: '十字星芒脉冲绽放百花齐放', supportRainbow: true },
  { id: 15, mode: 14, label: 'L15', name: '雨落如注', desc: '穹顶光雨由上而下倾泻流转', supportRainbow: true },
  { id: 16, mode: 15, label: 'L16', name: '移形换影', desc: '灵动光斑穿梭游走并实时变幻色彩', supportRainbow: true },
  { id: 17, mode: 16, label: 'L17', name: '踏雪无痕', desc: '全亮背景按压单键熄灭并渐隐恢复', supportRainbow: true },
  { id: 18, mode: 17, label: 'L18', name: '踏雪寻梅', desc: '按压单键点亮并绽放柔和光晕渐隐', supportRainbow: true },
  { id: 19, mode: 18, label: 'L19', name: '镭射穿云', desc: '按压按键向左右两侧横向激光穿透', supportRainbow: true },
  { id: 20, mode: 19, label: 'L20', name: '水波荡漾', desc: '按压触发同心圆水波向全键波及扩散', supportRainbow: true },
];

// 官方灯带/底灯 专属硬件灯效模式 (精准对齐官方驱动 & 星闪底层协议：mode 0, 1, 2, 3)
export const DECORATE_LIGHT_MODES = [
  { id: 1, mode: 0, label: 'L1', name: '常亮模式', desc: '全灯纯色恒亮/全彩光谱', supportRainbow: true },
  { id: 2, mode: 1, label: 'L2', name: '随波逐流', desc: '七彩波浪横向涌动', supportRainbow: true },
  { id: 3, mode: 2, label: 'L3', name: '呼吸模式', desc: '全灯带柔和呼吸起伏', supportRainbow: true },
  { id: 4, mode: 3, label: 'L4', name: '流光漫延', desc: '柔和多色渐变过渡', supportRainbow: true },
];

// 官方 8 颗标准快捷光效调色板 (0=彩虹不可更改, 1~7=常驻预设颜色可随时由左侧调色板微调定制)
export const DEFAULT_PRESET_COLOR_SWATCHES = [
  { index: 0, name: '炫彩彩虹', color: 'linear-gradient(135deg, #f43f5e, #fbbf24, #10b981, #06b6d4, #8b5cf6)', hex: '', isRainbow: true },
  { index: 1, name: '预设红', color: '#FF3D3D', hex: '#FF3D3D' },
  { index: 2, name: '预设黄', color: '#FFD42B', hex: '#FFD42B' },
  { index: 3, name: '预设绿', color: '#2EE944', hex: '#2EE944' },
  { index: 4, name: '预设青', color: '#00D8E8', hex: '#00D8E8' },
  { index: 5, name: '预设蓝', color: '#2558FF', hex: '#2558FF' },
  { index: 6, name: '预设紫', color: '#E83FD7', hex: '#E83FD7' },
  { index: 7, name: '预设白', color: '#E8E8E8', hex: '#E8E8E8' },
];
export const PRESET_COLOR_SWATCHES = DEFAULT_PRESET_COLOR_SWATCHES;


// 色彩空间转换算法：HSV -> RGB
function hsvToRgb(h, s, v) {
  let r, g, b;
  const i = Math.floor((h / 60) % 6);
  const f = h / 60 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
    default: r = 0; g = 0; b = 0; break;
  }
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

// 色彩空间转换算法：RGB -> HSV
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0, v = max;
  const d = max - min;
  s = max === 0 ? 0 : d / max;
  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s, v };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('').toUpperCase();
}

function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

function hexToHsv(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return { h: 0, s: 1, v: 1 };
  return rgbToHsv(rgb.r, rgb.g, rgb.b);
}

export default function LightingTab({ 
  currentMode: propMode,
  onModeChange,
  selectStaticColor: propSelectStaticColor = 0,
  onSelectStaticColorChange,
  brightness: propBrightness,
  onBrightnessChange,
  speed: propSpeed,
  onSpeedChange,
  lightEnabled: propLightEnabled,
  onLightEnabledChange,
  onCustomColorChange, 
  customKeyColors = {},
  onClearCustomKeyColors,
  lightingAreas = [],
  isDoubleLight = false,
  topLightEnabled = true,
  onTopLightEnabledChange,
  bottomLightEnabled = true,
  onBottomLightEnabledChange,
  lightingLinked = true,
  onLightingLinkedChange,
  decorateColors = [],
  onDecorateColorsChange,
  onSyncDecorate,
  spaceMultiLampEnabled = true,
  onToggleSpaceMultiLamp,
  onSetSpaceLampColor,
  onClearSpaceLamp,
  onSetAllSpaceLamps,
  onRainbowSpaceLamps,
  onClearAllSpaceLamps,
  activeLightingArea = 'keyboard',
  onActiveLightingAreaChange,
  stripMode = 1,
  onStripModeChange,
  stripBrightness = 100,
  onStripBrightnessChange,
  stripSpeed = 50,
  onStripSpeedChange,
  stripDirection = 0,
  onStripDirectionChange,
  lightingDirection = 0,
  onLightingDirectionChange,
  stripLightEnabled = true,
  onStripLightEnabledChange,
  stripStaticColor = 0,
  onStripStaticColorChange,
  onSetAllStrip,
  onRainbowStrip,
  onClearAllStrip,
  decorateConfig = null,
  hasDecorateLighting = true,
  onApplyAllKeyColor,
  bottomLedCount = 34,
  isLiveHwLightingSync = false,
  onToggleLiveHwLightingSync,
  isConnected = false,
  lightingSubTabs = [],
  activeLightingSubTab = 'onboard',
  onActiveLightingSubTabChange,
  renderLightingSubTab,
}) {
  const { addToast } = useToast();
  const { language, t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';

  // 硬件灯光写入节流器
  // * 亮度/速度滑块是 onChange 连续触发，若每格都下发 setLightingBase，一次拖拽就是上百条 HID 报文
  //   （并触发同样次数的 Flash 落盘）。这里统一合并为「最后一次生效」，节流窗口 120ms。
  const lightingWriteTimerRef = useRef(null);
  const queueLightingWrite = useCallback((writeFn, delay = 120) => {
    if (lightingWriteTimerRef.current) clearTimeout(lightingWriteTimerRef.current);
    lightingWriteTimerRef.current = setTimeout(() => {
      lightingWriteTimerRef.current = null;
      try { writeFn(); } catch (e) { /* 单次失败不影响后续 */ }
    }, delay);
  }, []);
  useEffect(() => () => {
    if (lightingWriteTimerRef.current) clearTimeout(lightingWriteTimerRef.current);
  }, []);

  const [activeArea, setActiveArea] = useState('Keyboard'); // 'Keyboard' | 'Decorate'
  const isDecorateArea = (activeLightingArea && activeLightingArea !== 'keyboard') || activeArea === 'Decorate';
  const currentStripModeItem = DECORATE_LIGHT_MODES.find(m => m.mode === stripMode) || DECORATE_LIGHT_MODES[1];

  const [localLightEnabled, setLocalLightEnabled] = useState(true);
  const [localMode, setLocalMode] = useState(1); // 默认 mode: 1 (随波逐流)
  const [optimisticMode, setOptimisticMode] = useState(null);
  const [localSelectStaticColor, setLocalSelectStaticColor] = useState(0); // 默认 0 (炫彩彩虹)
  const [localBrightness, setLocalBrightness] = useState(75);
  const [localSpeed, setLocalSpeed] = useState(50);
  const [localDirection, setLocalDirection] = useState(0);

  useEffect(() => {
    setOptimisticMode(null);
  }, [propMode]);

  const currentMode = optimisticMode !== null ? optimisticMode : (propMode !== undefined ? propMode : localMode);
  const selectStaticColor = propSelectStaticColor !== undefined ? propSelectStaticColor : localSelectStaticColor;
  const brightness = propBrightness !== undefined ? propBrightness : localBrightness;
  const speed = propSpeed !== undefined ? propSpeed : localSpeed;
  const currentDirection = lightingDirection !== undefined ? lightingDirection : localDirection;
  const lightEnabled = propLightEnabled !== undefined ? propLightEnabled : localLightEnabled;

  // 找到当前模式的元数据
  const currentModeItem = SPARK_LIGHT_MODES.find(m => m.mode === currentMode) || SPARK_LIGHT_MODES[1];

  // HSV / RGB / HEX 颜色状态联动
  const [hsv, setHsv] = useState({ h: 0, s: 0.85, v: 0.95 });
  const [rgb, setRgb] = useState({ r: 255, g: 61, b: 61 });
  const [hexColor, setHexColor] = useState('#FF3D3D');

  const paletteRef = useRef(null);
  const hueBarRef = useRef(null);
  const isDraggingPalette = useRef(false);
  const isDraggingHue = useRef(false);

  // 初始化通知
  useEffect(() => {
    if (onCustomColorChange) {
      onCustomColorChange(hexColor);
    }
  }, []);

  // 8 颗标准快捷调色板 (1~7 纯色支持左侧调色板微调定制与持久化)
  const [presetSwatches, setPresetSwatches] = useState(() => {
    try {
      const saved = localStorage.getItem('sparklink_custom_preset_swatches');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 8) {
          return parsed;
        }
      }
    } catch {}
    return DEFAULT_PRESET_COLOR_SWATCHES;
  });

  const lamp = isDoubleLight ? 'DoubleLighting' : 'SingleLighting';

  // 模式色彩记忆机制：记录用户为每个模式单独选择的色彩偏好。未记录的模式一律默认进入炫彩模式 (0)
  const [modeColorRecords, setModeColorRecords] = useState(() => {
    try {
      const saved = localStorage.getItem('sparklink_lighting_mode_color_records');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  const [stripModeColorRecords, setStripModeColorRecords] = useState(() => {
    try {
      const saved = localStorage.getItem('sparklink_strip_mode_color_records');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  const saveModeRecord = useCallback((mode, colorIdx, hex) => {
    setModeColorRecords((prev) => {
      const next = { ...prev, [mode]: { colorIdx, hex } };
      try {
        localStorage.setItem('sparklink_lighting_mode_color_records', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const saveStripModeRecord = useCallback((mode, colorIdx, hex) => {
    setStripModeColorRecords((prev) => {
      const next = { ...prev, [mode]: { colorIdx, hex } };
      try {
        localStorage.setItem('sparklink_strip_mode_color_records', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // 精确计算物理灯效开启状态 (对齐双灯上下独立控制与装饰灯带，切换模式/参数绝不误开物理双灯)
  const getEffectiveOpen = useCallback(() => {
    if (isDecorateArea) {
      return stripLightEnabled ? 'Open' : 'Close';
    }
    if (!lightEnabled) {
      return 'Close';
    }
    if (isDoubleLight) {
      if (topLightEnabled && bottomLightEnabled) return 'Open';
      if (topLightEnabled && !bottomLightEnabled) return 'OpenUp';
      if (!topLightEnabled && bottomLightEnabled) return 'OpenDown';
      return 'Close';
    }
    return 'Open';
  }, [isDecorateArea, stripLightEnabled, lightEnabled, isDoubleLight, topLightEnabled, bottomLightEnabled]);

  // 当用户在左侧调色板微调颜色时，若当前选中的是 1~7 纯色预设，实时更新该预设圆圈的颜色并下发硬件
  const syncColorToActivePreset = useCallback((newHex, newRgb) => {
    const activeIdx = isDecorateArea ? stripStaticColor : selectStaticColor;

    if (activeIdx >= 1 && activeIdx <= 7) {
      const nextSwatches = presetSwatches.map(s => s.index === activeIdx ? { ...s, color: newHex, hex: newHex } : s);
      setPresetSwatches(nextSwatches);
      try {
        localStorage.setItem('sparklink_custom_preset_swatches', JSON.stringify(nextSwatches));
      } catch {}

      if (isDecorateArea) {
        saveStripModeRecord(stripMode, activeIdx, newHex);
      } else {
        saveModeRecord(currentMode, activeIdx, newHex);
      }

      if (keyboardService.connected) {
        const area = isDecorateArea 
          ? (activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1') 
          : (activeArea === 'Keyboard' ? 'Keyboard' : 'Decorate1');
        const mode = isDecorateArea ? stripMode : currentMode;
        const bri = isDecorateArea ? stripBrightness : brightness;
        const spd = isDecorateArea ? stripSpeed : speed;

        // 构造全量 8 颗调色板色值：确保 index 0 与 index 1~7 全部填充有效 HEX
        const full8List = nextSwatches.map((s, i) => (i === 0 ? newHex : s.hex || '#FF3D3D'));

        // 核心硬件控制时序：先更新板载 Palette 调色板内存，再下发 Base 触发硬件重新渲染
        keyboardService.setLightingPalette(area, full8List).then(() => {
          keyboardService.setLightingBase(area, mode, bri, spd, lamp, {
            open: getEffectiveOpen(),
            direction: stripDirection === 0 ? 'Forward' : 'Backward',
            selectStaticColor: activeIdx,
            primaryColor: newRgb || hexToRgb(newHex),
          });
        });
      }
    }
  }, [isDecorateArea, stripStaticColor, selectStaticColor, activeLightingArea, activeArea, stripMode, currentMode, stripBrightness, brightness, stripSpeed, speed, stripDirection, lamp, presetSwatches, saveStripModeRecord, saveModeRecord, getEffectiveOpen]);

  // 更新 HSV 并同步派生 RGB 与 HEX (同时按需更新右侧激活的预设色轮)
  const updateFromHsv = useCallback((newHsv, syncPreset = true) => {
    setHsv(newHsv);
    const newRgb = hsvToRgb(newHsv.h, newHsv.s, newHsv.v);
    setRgb(newRgb);
    const newHex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    setHexColor(newHex);
    if (onCustomColorChange) {
      onCustomColorChange(newHex);
    }
    if (syncPreset) {
      syncColorToActivePreset(newHex, newRgb);
    }
  }, [onCustomColorChange, syncColorToActivePreset]);

  // 从 2D 调色盘位置计算 Saturation 和 Value
  const handlePaletteMove = useCallback((e) => {
    if (!paletteRef.current) return;
    const rect = paletteRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const s = x;
    const v = 1 - y;
    updateFromHsv({ ...hsv, s, v });
  }, [hsv, updateFromHsv]);

  // 从水平彩虹色相条计算 Hue (0 ~ 360)
  const handleHueMove = useCallback((e) => {
    if (!hueBarRef.current) return;
    const rect = hueBarRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const h = Math.round(x * 360);
    updateFromHsv({ ...hsv, h });
  }, [hsv, updateFromHsv]);

  // 监听全局鼠标拖拽释放
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isDraggingPalette.current) {
        handlePaletteMove(e);
      } else if (isDraggingHue.current) {
        handleHueMove(e);
      }
    };

    const handleMouseUp = () => {
      if (isDraggingPalette.current || isDraggingHue.current) {
        isDraggingPalette.current = false;
        isDraggingHue.current = false;
        if (keyboardService.connected) {
          const area = isDecorateArea 
            ? (activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1') 
            : (activeArea === 'Keyboard' ? 'Keyboard' : 'Decorate1');
          const staticHexList = presetSwatches.slice(1).map(s => s.hex);
          keyboardService.setLightingPalette(area, staticHexList);
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handlePaletteMove, handleHueMove, isDecorateArea, activeLightingArea, activeArea, presetSwatches]);

  // 鼠标在 2D 调色盘按下
  const handlePaletteMouseDown = (e) => {
    isDraggingPalette.current = true;
    handlePaletteMove(e);
  };

  // 鼠标在色相滑块按下
  const handleHueMouseDown = (e) => {
    isDraggingHue.current = true;
    handleHueMove(e);
  };

  // 用户手动输入 HEX 文本 (实时同步预设)
  const handleHexChange = (e) => {
    let val = e.target.value;
    setHexColor(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      const parsedRgb = hexToRgb(val);
      if (parsedRgb) {
        setRgb(parsedRgb);
        const parsedHsv = rgbToHsv(parsedRgb.r, parsedRgb.g, parsedRgb.b);
        setHsv(parsedHsv);
        const upperHex = val.toUpperCase();
        if (onCustomColorChange) onCustomColorChange(upperHex);
        syncColorToActivePreset(upperHex, parsedRgb);
      }
    }
  };

  // 用户微调 RGB 单通道数字 (实时同步预设)
  const handleRgbChange = (channel, val) => {
    const num = Math.max(0, Math.min(255, parseInt(val) || 0));
    const nextRgb = { ...rgb, [channel]: num };
    setRgb(nextRgb);
    const nextHex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
    setHexColor(nextHex);
    const nextHsv = rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b);
    setHsv(nextHsv);
    if (onCustomColorChange) onCustomColorChange(nextHex);
    syncColorToActivePreset(nextHex, nextRgb);
  };

  // 点击快捷 8 颗调色板 (0=彩虹, 1~7=单色)
  const handleSelectStaticColor = async (swatch) => {
    const lamp = isDoubleLight ? 'DoubleLighting' : 'SingleLighting';
    const area = activeArea === 'Keyboard' ? 'Keyboard' : 'Decorate1';

    // 记录用户在当前灯效模式下的色彩选择
    saveModeRecord(currentMode, swatch.index, swatch.hex || '');

    // 如果选彩虹
    if (swatch.isRainbow) {
      if (onSelectStaticColorChange) onSelectStaticColorChange(0, '');
      else setLocalSelectStaticColor(0);

      if (keyboardService.connected) {
        await keyboardService.setLightingBase(area, currentMode, brightness, speed, lamp, {
          open: getEffectiveOpen(),
          selectStaticColor: 0,
          direction: currentDirection === 0 ? 'Forward' : 'Backward',
        });
      }
      addToast({ 
        message: currentMode === 0
          ? t('lighting.switchedFullSpectrumToast', '常亮模式已切换为【全彩光谱】')
          : t('lighting.switchedRainbowToast', '已切换为【炫彩彩虹动态】'), 
        type: 'success' 
      });
      return;
    }

    // 如果选 1~7 单色
    if (onSelectStaticColorChange) onSelectStaticColorChange(swatch.index, swatch.hex);
    else setLocalSelectStaticColor(swatch.index);

    // 选中对应单色并联动 2D 调色盘
    const parsedRgb = hexToRgb(swatch.hex);
    if (parsedRgb) {
      setHexColor(swatch.hex);
      setRgb(parsedRgb);
      const parsedHsv = rgbToHsv(parsedRgb.r, parsedRgb.g, parsedRgb.b);
      setHsv(parsedHsv);
      if (onCustomColorChange) onCustomColorChange(swatch.hex);
    }

    if (keyboardService.connected) {
      const full8List = presetSwatches.map((s, i) => (i === 0 ? swatch.hex : (s.index === swatch.index ? swatch.hex : s.hex || '#FF3D3D')));
      await keyboardService.setLightingPalette(area, full8List);
      await keyboardService.setLightingBase(area, currentMode, brightness, speed, lamp, {
        open: getEffectiveOpen(),
        selectStaticColor: swatch.index,
        direction: currentDirection === 0 ? 'Forward' : 'Backward',
        primaryColor: parsedRgb ? { R: parsedRgb.r, G: parsedRgb.g, B: parsedRgb.b } : undefined,
      });
    }
    addToast({
      message: t('lighting.loadedPresetToast', '已载入【预设 #{index}】({hex})，可在左侧调色板实时微调')
        .replace('{index}', swatch.index)
        .replace('{hex}', swatch.hex),
      type: 'success',
    });
  };

  // 装饰灯带/底灯 快捷色彩选择 (0=彩虹, 1~7=单色可定制)
  const handleSelectStripStaticColor = async (swatch) => {
    const area = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';

    // 记录用户在底灯当前模式下的色彩选择
    saveStripModeRecord(stripMode, swatch.index, swatch.hex || '');

    if (swatch.isRainbow) {
      if (onStripStaticColorChange) onStripStaticColorChange(0, '');
      if (keyboardService.connected) {
        await keyboardService.setLightingBase(area, stripMode, stripBrightness, stripSpeed, 'SingleLighting', {
          open: stripLightEnabled ? 'Open' : 'Close',
          direction: stripDirection === 0 ? 'Forward' : 'Backward',
          selectStaticColor: 0,
          primaryColor: { R: rgb.r, G: rgb.g, B: rgb.b },
        });
      }
      addToast({ 
        message: stripMode === 0
          ? t('lighting.stripFullSpectrumToast', '底灯已切换为【全彩光谱常亮】')
          : t('lighting.stripRainbowToast', '底灯已切换为【炫彩彩虹动态】'), 
        type: 'success' 
      });
      return;
    }

    if (onStripStaticColorChange) onStripStaticColorChange(swatch.index, swatch.hex);

    const parsedRgb = hexToRgb(swatch.hex);
    if (parsedRgb) {
      setHexColor(swatch.hex);
      setRgb(parsedRgb);
      const parsedHsv = rgbToHsv(parsedRgb.r, parsedRgb.g, parsedRgb.b);
      setHsv(parsedHsv);
      if (onCustomColorChange) onCustomColorChange(swatch.hex);
    }

    if (keyboardService.connected) {
      const full8List = presetSwatches.map((s, i) => (i === 0 ? swatch.hex : (s.index === swatch.index ? swatch.hex : s.hex || '#FF3D3D')));
      await keyboardService.setLightingPalette(area, full8List);
      await keyboardService.setLightingBase(area, stripMode, stripBrightness, stripSpeed, 'SingleLighting', {
        open: stripLightEnabled ? 'Open' : 'Close',
        direction: stripDirection === 0 ? 'Forward' : 'Backward',
        selectStaticColor: swatch.index,
        primaryColor: parsedRgb ? { R: parsedRgb.r, G: parsedRgb.g, B: parsedRgb.b } : undefined,
      });
    }
    addToast({
      message: t('lighting.stripLoadedPresetToast', '底灯已载入【预设 #{index}】({hex})，可在左侧调色板实时微调')
        .replace('{index}', swatch.index)
        .replace('{hex}', swatch.hex),
      type: 'success',
    });
  };

  // 恢复默认预设调色板
  const handleResetPresets = async () => {
    setPresetSwatches(DEFAULT_PRESET_COLOR_SWATCHES);
    try {
      localStorage.removeItem('sparklink_custom_preset_swatches');
    } catch {}
    if (keyboardService.connected) {
      const area = isDecorateArea 
        ? (activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1') 
        : (activeArea === 'Keyboard' ? 'Keyboard' : 'Decorate1');
      const staticHexList = DEFAULT_PRESET_COLOR_SWATCHES.map(s => s.hex || '#FF3D3D');
      await keyboardService.setLightingPalette(area, staticHexList);
    }
    addToast({ message: t('lighting.presetsResetToast', '已恢复预设颜色为默认色盘'), type: 'info' });
  };

  // 切换官方 L1 ~ L20 模式 (精确下发真实硬件 mode 0~19 或 20)
  const handleApplyMode = async (modeItem) => {
    // 零延迟即时高亮与模式预切换
    setOptimisticMode(modeItem.mode);
    if (onClearCustomKeyColors) {
      onClearCustomKeyColors();
    }

    // 模式色彩策略：
    // 若该模式有显式记录，则恢复该记录；若无记录，默认必须为炫彩彩虹 (selectStaticColor = 0)
    const userRecord = modeColorRecords[modeItem.mode];
    let nextStaticColor = 0;
    let targetHex = '';
    let targetRgb = null;

    if (userRecord && typeof userRecord.colorIdx === 'number') {
      nextStaticColor = userRecord.colorIdx;
      if (nextStaticColor >= 1 && nextStaticColor <= 7) {
        targetHex = userRecord.hex || presetSwatches[nextStaticColor]?.hex || '#FF3D3D';
        targetRgb = hexToRgb(targetHex);
        if (targetRgb) {
          setHexColor(targetHex);
          setRgb(targetRgb);
          setHsv(rgbToHsv(targetRgb.r, targetRgb.g, targetRgb.b));
          if (onCustomColorChange) onCustomColorChange(targetHex);
        }
      }
    } else {
      nextStaticColor = 0; // 无记录，默认炫彩模式
    }

    if (onSelectStaticColorChange) onSelectStaticColorChange(nextStaticColor, targetHex);
    else setLocalSelectStaticColor(nextStaticColor);

    if (onModeChange) onModeChange(modeItem.mode);
    else setLocalMode(modeItem.mode);

    if (keyboardService.connected) {
      const area = activeArea === 'Keyboard' ? 'Keyboard' : 'Decorate1';
      const full8List = presetSwatches.map(s => s.hex || '#FF3D3D');
      await keyboardService.setLightingPalette(area, full8List);
      await keyboardService.setLightingBase(area, modeItem.mode, brightness, speed, lamp, {
        open: getEffectiveOpen(),
        selectStaticColor: nextStaticColor,
        direction: currentDirection === 0 ? 'Forward' : 'Backward',
        primaryColor: targetRgb || { R: rgb.r, G: rgb.g, B: rgb.b },
      });
    }
  };

  // ── 装饰灯带/底灯 硬件指令下发 ──
  const handleApplyStripMode = async (m) => {
    // 检查底灯该模式是否有用户设置的记录
    const userRecord = stripModeColorRecords[m.mode];
    let nextStaticColor = 0;
    let targetHex = '';
    let targetRgb = null;

    if (userRecord && typeof userRecord.colorIdx === 'number') {
      nextStaticColor = userRecord.colorIdx;
      if (nextStaticColor >= 1 && nextStaticColor <= 7) {
        targetHex = userRecord.hex || presetSwatches[nextStaticColor]?.hex || '#FF3D3D';
        targetRgb = hexToRgb(targetHex);
        if (targetRgb) {
          setHexColor(targetHex);
          setRgb(targetRgb);
          setHsv(rgbToHsv(targetRgb.r, targetRgb.g, targetRgb.b));
          if (onCustomColorChange) onCustomColorChange(targetHex);
        }
      }
    } else {
      nextStaticColor = 0; // 无记录，默认炫彩模式
    }

    if (onStripStaticColorChange) onStripStaticColorChange(nextStaticColor, targetHex);
    if (onStripModeChange) onStripModeChange(m.mode);

    if (keyboardService.connected) {
      const area = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
      const full8List = presetSwatches.map(s => s.hex || '#FF3D3D');
      await keyboardService.setLightingPalette(area, full8List);
      await keyboardService.setLightingBase(area, m.mode, stripBrightness, stripSpeed, 'SingleLighting', {
        open: stripLightEnabled ? 'Open' : 'Close',
        direction: stripDirection === 0 ? 'Forward' : 'Backward',
        selectStaticColor: nextStaticColor,
        primaryColor: targetRgb || { R: rgb.r, G: rgb.g, B: rgb.b },
      });
    }
  };

  const handleStripDirection = async (dir) => {
    if (onStripDirectionChange) onStripDirectionChange(dir);
    if (keyboardService.connected) {
      const area = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
      await keyboardService.setLightingBase(area, stripMode, stripBrightness, stripSpeed, 'SingleLighting', {
        open: stripLightEnabled ? 'Open' : 'Close',
        direction: dir === 0 ? 'Forward' : 'Backward',
        selectStaticColor: stripStaticColor,
        primaryColor: { R: rgb.r, G: rgb.g, B: rgb.b },
      });
    }
  };

  const handleStripBrightness = async (val) => {
    if (onStripBrightnessChange) onStripBrightnessChange(val);
    if (keyboardService.connected) {
      const area = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
      // 节流写入，避免装饰灯亮度拖拽时刷屏
      queueLightingWrite(() => keyboardService.setLightingBase(area, stripMode, val, stripSpeed, 'SingleLighting', {
        open: stripLightEnabled ? 'Open' : 'Close',
        direction: stripDirection === 0 ? 'Forward' : 'Backward',
        selectStaticColor: stripStaticColor,
        primaryColor: { R: rgb.r, G: rgb.g, B: rgb.b },
      }));
    }
  };

  const handleStripSpeed = async (val) => {
    if (onStripSpeedChange) onStripSpeedChange(val);
    if (keyboardService.connected) {
      const area = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
      queueLightingWrite(() => keyboardService.setLightingBase(area, stripMode, stripBrightness, val, 'SingleLighting', {
        open: stripLightEnabled ? 'Open' : 'Close',
        direction: stripDirection === 0 ? 'Forward' : 'Backward',
        selectStaticColor: stripStaticColor,
        primaryColor: { R: rgb.r, G: rgb.g, B: rgb.b },
      }));
    }
  };

  const handleStripSwitch = async (checked) => {
    if (onStripLightEnabledChange) onStripLightEnabledChange(checked);
    if (keyboardService.connected) {
      const area = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
      await keyboardService.setLightingBase(area, stripMode, stripBrightness, stripSpeed, 'SingleLighting', {
        open: checked ? 'Open' : 'Close',
        direction: stripDirection === 0 ? 'Forward' : 'Backward',
        selectStaticColor: stripStaticColor,
        primaryColor: { R: rgb.r, G: rgb.g, B: rgb.b },
      });
    }
  };

  // 清除自定义灯效 (保留当前选中的动态灯效，无缝恢复背景流光)
  const handleClearCustom = () => {
    if (isDecorateArea) {
      if (onDecorateColorsChange) onDecorateColorsChange([]);
      if (onClearAllStrip) onClearAllStrip();
      addToast({ message: t('lighting.clearedStripCustomToast', '已清空底灯自定义涂色，恢复动态灯效'), type: 'success' });
    } else {
      if (onClearCustomKeyColors) {
        onClearCustomKeyColors();
      }
      addToast({ message: t('lighting.clearedCustomKeysToast', '已清除按键自定义单键涂色，恢复当前动态动效'), type: 'success' });
    }
  };

  const safeSubTabs = Array.isArray(lightingSubTabs) ? lightingSubTabs : [];
  const activeExtensionSubTab =
    activeLightingSubTab && activeLightingSubTab !== 'onboard'
      ? safeSubTabs.find((sub) => (sub.slotId || sub.id || sub.extensionId) === activeLightingSubTab) || null
      : null;
  const activeTopStripValue = activeExtensionSubTab
    ? `ext:${activeExtensionSubTab.slotId || activeExtensionSubTab.id || activeExtensionSubTab.extensionId}`
    : isDecorateArea
      ? 'onboard:Decorate'
      : 'onboard:Keyboard';

  const topStripOptions = [
    { value: 'onboard:Keyboard', label: t('lighting.mainKeyboard', '主键盘'), dataSubtab: 'onboard-keyboard' },
    ...(hasDecorateLighting
      ? [
          {
            value: 'onboard:Decorate',
            label:
              !decorateConfig?.name || decorateConfig.name === '装饰灯1'
                ? t('lighting.accentLight1', '装饰灯1')
                : decorateConfig.name,
            dataSubtab: 'onboard-decorate',
          },
        ]
      : []),
    ...safeSubTabs.map((sub) => {
      const subId = sub.slotId || sub.id || sub.extensionId;
      return {
        value: `ext:${subId}`,
        label: sub.label || t('lighting.gifLighting', 'GIF 灯效'),
        dataSubtab: subId,
      };
    }),
  ];

  const handleTopStripChange = (nextVal) => {
    if (typeof nextVal === 'string' && nextVal.startsWith('ext:')) {
      const targetSubId = nextVal.slice(4);
      if (onActiveLightingSubTabChange) {
        onActiveLightingSubTabChange(targetSubId);
      }
      return;
    }
    if (onActiveLightingSubTabChange && activeLightingSubTab !== 'onboard') {
      onActiveLightingSubTabChange('onboard');
    }
    const nextArea = nextVal === 'onboard:Decorate' ? 'Decorate' : 'Keyboard';
    setActiveArea(nextArea);
    if (onActiveLightingAreaChange) {
      onActiveLightingAreaChange(nextArea === 'Decorate' ? 'decorate1' : 'keyboard');
    }
  };

  const handleTopStripWheel = (e) => {
    const el = e.currentTarget;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  return (
    <div className="panel-operation-lighting flex flex-col gap-2 flex-1 select-none h-full min-h-0 overflow-hidden">
      {/* 顶部操作与横向滚动分区/实时光效选择栏 */}
      <div className="flex items-center justify-between gap-2 px-1 shrink-0 min-w-0">
        <div
          onWheel={handleTopStripWheel}
          className="flex-1 min-w-0 overflow-x-auto no-scrollbar py-0.5"
        >
          <SegmentedPill
            size="sm"
            className="w-max"
            data-testid="lighting-subtab-strip"
            ariaLabel={t('lighting.zoneAndEffectsSelector', '灯光分区与实时特效选择')}
            value={activeTopStripValue}
            onChange={handleTopStripChange}
            options={topStripOptions}
          />
        </div>

        <div {...lg3GroupProps} className={`flex items-center shrink-0 ${isLg3 ? lg3GroupClass : 'space-x-2'}`}>
          {activeExtensionSubTab ? (
            <div className="px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 text-xs font-semibold flex items-center gap-1.5 shrink-0">
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{t('lighting.realtimeExtensionBadge', '实时光效扩展')}</span>
            </div>
          ) : !isDecorateArea ? (
            <>

              {/* 空格5灯独立切换 */}
              <button
                type="button"
                onClick={onToggleSpaceMultiLamp}
                className={`px-2.5 py-1 rounded-[var(--radius-control)] text-xs font-semibold transition-colors flex items-center space-x-1.5 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                  spaceMultiLampEnabled
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/30'
                    : 'af-lg-capsule bg-[var(--surface-glass-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 hover:text-[var(--text-primary)]'
                }`}
                title={
                  spaceMultiLampEnabled
                    ? t('lighting.space5LedsTip', '当前为独立5灯设置，点击切换为整键联动')
                    : t('lighting.spaceWholeTip', '当前为整键联动，点击展开空格5颗独立灯珠')
                }
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{spaceMultiLampEnabled ? t('lighting.spacebar5Leds', '空格5灯独立') : t('lighting.spacebarWhole', '空格整体')}</span>
                <span className={`w-1.5 h-1.5 rounded-full ${spaceMultiLampEnabled ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'}`}></span>
              </button>

              {/* 全键涂色 */}
              <button
                type="button"
                onClick={() => onApplyAllKeyColor && onApplyAllKeyColor(hexColor)}
                className="px-3 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25 text-xs font-semibold transition-colors flex items-center space-x-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                title={t('lighting.paintAllTitle', '将当前调色板颜色应用至全键盘')}
              >
                <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: hexColor }} />
                <span>{t('lighting.paintAll', '全键涂色')}</span>
              </button>

              {/* 清空涂色 */}
              <button
                type="button"
                onClick={onClearCustomKeyColors}
                className="px-3 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-rose-500/10 text-[var(--text-secondary)] hover:text-rose-500 border border-[var(--border-hairline)] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                title={t('lighting.clearPaintTitle', '清空当前所有按键的自定义涂色')}
              >
                {t('lighting.clearPaint', '清空涂色')}
              </button>
            </>
          ) : (
            <>
              {/* 底灯配置自动识别展示 (不开放用户手动调节，跟随键盘硬件配置自动切换) */}
              {bottomLedCount > 0 && (
                <div 
                  className="flex items-center space-x-1 px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] shadow-2xs"
                  title={t('lighting.bottomLedCountTitle', '底灯数量根据当前键盘硬件配置信息自动识别并适配，无需手动调节')}
                >
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">{t('lighting.bottomLedLabel', '底灯:')}</span>
                  <span className="font-mono tabular-nums font-semibold text-xs text-[var(--accent-color)]">
                    {bottomLedCount}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{t('lighting.ledUnit', '颗')}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onSetAllStrip && onSetAllStrip(hexColor)}
                className="px-3 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25 text-xs font-semibold transition-colors flex items-center space-x-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              >
                <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: hexColor }} />
                <span>{t('lighting.paintStripAll', '整条同色')}</span>
              </button>
              <button
                type="button"
                onClick={() => onClearAllStrip && onClearAllStrip()}
                className="px-3 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-rose-500/10 text-[var(--text-secondary)] hover:text-rose-500 border border-[var(--border-hairline)] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              >
                {t('lighting.clearStrip', '清空灯带')}
              </button>
            </>
          )}
        </div>
      </div>

      {/* 主体工作面板：板载灯效三列区 / 扩展实时光效子面板无缝同层切换 */}
      <div className="panel-operation af-lg-panel af-squircle flex-1 min-h-0 overflow-hidden flex flex-col justify-between !p-3">
        {activeExtensionSubTab && typeof renderLightingSubTab === 'function' ? (
          <div
            key={`lighting-ext-${activeLightingSubTab}`}
            className="af-page-spring-rise flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {renderLightingSubTab(activeExtensionSubTab)}
          </div>
        ) : (
        <div className="operation-columns flex-1 min-h-0 h-full">
        
        {/* 左列：自定义颜色与 2D 调色盘 (LG3: 仅 HSV 拾色井作为聚焦容器 data-lg3-focal="true") */}
        <div className="col flex flex-col justify-between h-full min-h-0 overflow-y-auto pr-1">
          <div>
            <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center mb-1.5">
              <Palette className="w-4 h-4 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              {t('lighting.singleColorFineTune', '单色 / 涂色微调')}
            </h3>

            {/* LG3 聚焦视觉拾色井 (HSV 2D 调色盘 + 色相滑轨 + RGB/HEX) */}
            <div
              data-lg3-surface={isLg3 ? 'inset' : undefined}
              data-lg3-focal={isLg3 ? 'true' : undefined}
              className={isLg3 ? 'lg3-inset-card lg3-focal-inset p-2.5 space-y-2' : ''}
            >
            {/* 2D 色域渐变调色板（独立无边框 -1px 过扫渐变层 + 连续圆角内描边，彻底杜绝 border-box 渐变回绕断层与亚像素渗色） */}
            <div
              ref={paletteRef}
              onMouseDown={handlePaletteMouseDown}
              className="relative w-full h-28 rounded-[var(--radius-control)] overflow-hidden cursor-crosshair select-none isolate"
              style={{
                backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-[1px]"
                style={{
                  backgroundImage: `
                    linear-gradient(to top, #000000 0%, rgba(0, 0, 0, 0) 100%),
                    linear-gradient(to right, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%)
                  `,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '100% 100%',
                }}
              />
              {/* 连续无断层 1px 内描边 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
              />
              {/* 2D 拾色指示圆环 */}
              <div
                className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md transform -translate-x-1/2 -translate-y-1/2 pointer-events-none ring-1 ring-black/30"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                  backgroundColor: hexColor,
                }}
              />
            </div>

            {/* 彩虹色相滑轨条 (Hue Slider：连续内描边 + 滑块边缘防裁切) */}
            <div
              ref={hueBarRef}
              onMouseDown={handleHueMouseDown}
              className="relative w-full h-2.5 rounded-[var(--radius-pill)] cursor-pointer select-none my-2"
              style={{
                background: 'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/12 dark:ring-white/15"
              />
              {/* 色相滑块指示器（首尾 7px 内缩防半圆截断） */}
              <div
                className="absolute top-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md transform -translate-x-1/2 -translate-y-1/2 pointer-events-none ring-1 ring-black/30"
                style={{
                  left: `clamp(7px, ${(hsv.h / 360) * 100}%, calc(100% - 7px))`,
                  backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                }}
              />
            </div>

            {/* RGB / HEX 数值精细调节 */}
            <div
              {...(isLg3 ? {} : lg3InsetProps)}
              className={
                isLg3
                  ? 'space-y-1.5 pt-0.5'
                  : `af-lg-subcard space-y-1.5 bg-[var(--surface-glass-card)] p-2 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] ${lg3InsetClass}`
              }
            >
              <div className="flex items-center space-x-2">
                <span className="text-[12px] font-semibold text-[var(--text-muted)] w-8">RGB</span>
                <div className="grid grid-cols-3 gap-1.5 flex-1 font-mono text-xs">
                  <div className="flex items-center bg-[var(--surface-card)] px-2 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
                    <span className="text-[11px] text-rose-500 font-semibold mr-1">R</span>
                    <input 
                      type="number" 
                      min="0" 
                      max="255" 
                      value={rgb.r} 
                      onChange={(e) => handleRgbChange('r', e.target.value)}
                      className="w-full text-center focus:outline-none bg-transparent font-semibold tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex items-center bg-[var(--surface-card)] px-2 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
                    <span className="text-[11px] text-emerald-500 font-semibold mr-1">G</span>
                    <input 
                      type="number" 
                      min="0" 
                      max="255" 
                      value={rgb.g} 
                      onChange={(e) => handleRgbChange('g', e.target.value)}
                      className="w-full text-center focus:outline-none bg-transparent font-semibold tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex items-center bg-[var(--surface-card)] px-2 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
                    <span className="text-[11px] text-[var(--accent-color)] font-semibold mr-1">B</span>
                    <input 
                      type="number" 
                      min="0" 
                      max="255" 
                      value={rgb.b} 
                      onChange={(e) => handleRgbChange('b', e.target.value)}
                      className="w-full text-center focus:outline-none bg-transparent font-semibold tabular-nums text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-[12px] font-semibold text-[var(--text-muted)] w-8">HEX</span>
                <div className="flex-1 flex items-center bg-[var(--surface-card)] px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
                  <span 
                    className="w-3.5 h-3.5 rounded-[6px] mr-2 border border-[var(--border-hairline)] shrink-0 shadow-xs" 
                    style={{ backgroundColor: hexColor }}
                  />
                  <input 
                    type="text" 
                    value={hexColor} 
                    onChange={handleHexChange}
                    className="w-full font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] focus:outline-none uppercase bg-transparent"
                  />
                </div>
              </div>
            </div>
            </div>

            {/* 仅在装饰灯带/底灯页面时显示快捷批量涂色卡片；主键盘空格多灯设置按用户要求已移至右上角切换开关 */}
            {isDecorateArea && (
              <div
                {...lg3InsetProps}
                className={
                  isLg3
                    ? 'mt-2.5 pt-2 lg3-inset-card'
                    : `af-lg-subcard mt-2.5 p-2 rounded-[var(--radius-subcard)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] ${lg3InsetClass}`
                }
              >
                <span className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)] mr-1.5" strokeWidth={1.75} />
                  {t('lighting.stripQuickPaint', '灯带/底灯 快捷批量涂色')}
                </span>
                <div {...lg3GroupProps} className={isLg3 ? `flex w-full items-center gap-2 text-[10px] font-semibold ${lg3GroupClass}` : 'grid grid-cols-2 gap-1.5 text-[10px] font-semibold'}>
                  <button
                    type="button"
                    onClick={() => onSetAllStrip && onSetAllStrip(hexColor)}
                    className={`${isLg3 ? 'flex-1' : ''} py-1.5 px-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25 transition-colors text-center truncate cursor-pointer`}
                    title={t('lighting.paintStripAllTitle', '将当前选中的颜色应用到全部灯带 LED')}
                  >
                    {t('lighting.paintStripAll', '整条同色')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearAllStrip && onClearAllStrip()}
                    className={`${isLg3 ? 'flex-1' : ''} py-1.5 px-1 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-rose-500/10 text-[var(--text-secondary)] hover:text-rose-500 border border-[var(--border-hairline)] transition-colors text-center truncate cursor-pointer`}
                    title={t('lighting.clearStripTitle', '清空灯带自定义涂色，恢复模式动效')}
                  >
                    {t('lighting.clearStrip', '清空灯带')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleClearCustom}
            className="af-press w-full mt-1.5 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] text-xs font-semibold flex items-center justify-center space-x-1.5 border border-[var(--accent-color)]/25 transition-[background-color,filter,scale] duration-150 shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{isDecorateArea ? t('lighting.clearStripCustomPaint', '清空底灯自定义涂色') : t('lighting.clearCustomLight', '清除自定义灯效')}</span>
          </button>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2 shrink-0" />}

        {/* 中列：灯效模式 (主键盘 20 种 vs 灯带 4 种，对齐图 1 & 图 3) */}
        <div className="col flex flex-col justify-between h-full min-h-0 overflow-y-auto pt-1 pb-1 px-1 -mx-1">
          <div>
            {isDecorateArea ? (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center">
                    <Sparkles className="w-4 h-4 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                    {t('lighting.effectsStripOnly', '灯光效果 (仅 4 种专用灯效)')}
                  </h3>
                  <span className="text-[12px] font-mono tabular-nums font-semibold text-[var(--accent-color)] bg-[var(--accent-soft)] px-2 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--accent-color)]/25">
                    {t(`lighting.decorateModes.${currentStripModeItem.label}.name`, currentStripModeItem.name)} ({currentStripModeItem.label})
                  </span>
                </div>

                {/* 2 x 2 模式大卡片 (对齐图 1、图 3) */}
                <div className="grid grid-cols-2 gap-2.5">
                  {DECORATE_LIGHT_MODES.map((m) => {
                    const isActive = stripMode === m.mode;
                    const modeName = t(`lighting.decorateModes.${m.label}.name`, m.name);
                    const modeDesc = t(`lighting.decorateModes.${m.label}.desc`, m.desc);
                    return (
                      <button
                        key={m.id}
                        data-mode-label={m.label}
                        type="button"
                        onClick={() => handleApplyStripMode(m)}
                        className={`af-hover-card h-16 rounded-[var(--radius-subcard)] border text-center transition-[background-color,border-color,color] duration-150 flex flex-col items-center justify-center relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                          isActive
                            ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)] shadow-sm font-semibold'
                            : 'af-lg-subcard bg-[var(--surface-glass-card)] hover:bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40'
                        }`}
                        title={`${modeName} (${modeDesc})`}
                      >
                        <span className="text-[13px] font-semibold leading-none">{modeName}</span>
                        <span className={`text-[10px] mt-1 font-mono tabular-nums leading-none ${isActive ? 'text-[var(--accent-text)] opacity-85' : 'text-[var(--text-muted)]'}`}>
                          {m.label} · {modeDesc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center">
                    <Sparkles className="w-4 h-4 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                    {t('lighting.lightingMode', '灯效模式')}
                  </h3>
                  <span className="text-[12px] font-mono tabular-nums font-semibold text-[var(--accent-color)] bg-[var(--accent-soft)] px-2 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--accent-color)]/25">
                    {currentModeItem.label}: {t(`lighting.effects.${currentModeItem.label}`, currentModeItem.name)}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {SPARK_LIGHT_MODES.map((m) => {
                    const isActive = currentMode === m.mode;
                    const iconObj = OFFICIAL_LIGHTING_ICONS[m.mode];
                    const svgHtml = iconObj
                      ? (isActive ? iconObj.activeSvg : iconObj.inactiveSvg).replace(/(fill|stroke)=['"]#1A1A1A['"]/gi, '$1="currentColor"')
                      : null;
                    return (
                      <button
                        key={m.id}
                        data-mode-label={m.label}
                        type="button"
                        onClick={() => handleApplyMode(m)}
                        className={`af-hover-card aspect-square rounded-[var(--radius-subcard)] border transition-[background-color,border-color,color] duration-150 flex flex-col items-center justify-center p-1 relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                          isActive
                            ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)] shadow-sm font-semibold'
                            : 'af-lg-subcard bg-[var(--surface-glass-card)] hover:bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40'
                        }`}
                        title={`${m.label}: ${t(`lighting.effects.${m.label}`, m.name)} (${t(`lighting.effectsDesc.${m.label}`, m.desc)})`}
                      >
                        {svgHtml ? (
                          <div 
                            className="w-5 h-5 flex items-center justify-center pointer-events-none"
                            dangerouslySetInnerHTML={{ __html: svgHtml }}
                          />
                        ) : (
                          <Sparkles className="w-4 h-4 pointer-events-none" strokeWidth={1.75} />
                        )}
                        <span className={`text-[10px] font-mono tabular-nums font-semibold leading-none mt-1 pointer-events-none ${
                          isActive ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                        }`}>
                          {m.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div>
            {isLg3 && <HairlineDivider className="mb-1.5" />}
            <div className={`text-[11px] text-[var(--text-muted)] ${isLg3 ? 'pt-0.5' : 'pt-1.5 border-t border-[var(--border-hairline)]'} flex justify-between items-center`}>
              <span>{isDecorateArea ? t('lighting.stripProtocol', '贯穿式 ARGB 漫反射硬件控制协议') : t('lighting.rgbEngineBadge', '星闪双模高速 RGB 渲染引擎')}</span>
              <span className="font-mono text-[var(--accent-color)] font-semibold">
                {isDecorateArea
                  ? (stripStaticColor === 0 ? (stripMode === 0 ? t('lighting.fullSpectrumStatic', '全彩光谱常亮') : t('lighting.rainbowFlow', '炫彩全彩流动')) : (stripMode === 0 ? t('lighting.singleColorStatic', '单色常亮') : t('lighting.pureDynamicFlow', '纯色动态流光')))
                  : (selectStaticColor === 0 ? (currentMode === 0 ? t('lighting.fullSpectrumStatic', '全彩光谱常亮') : t('lighting.rainbowFlowBadge', '炫彩流光模式')) : (currentMode === 0 ? t('lighting.singleColorStatic', '单色常亮') : t('lighting.singleDynamicMode', '单色动态模式')))}
              </span>
            </div>
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2 shrink-0" />}

        {/* 右列：全局开关、亮度、速度与预设色彩环 (支持灯带方向调节，对齐图 1！) */}
        <div className="col flex flex-col justify-between h-full min-h-0 overflow-y-auto pr-1">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center">
                <Sliders className="w-4 h-4 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                {isDecorateArea ? t('lighting.speedAndBrightness', '速度和亮度') : t('lighting.lightingMode', '灯效模式')}
              </h3>

              {/* 单灯开关（非双灯模式或灯带模式） */}
              {(!isDoubleLight || isDecorateArea) && (
                <div className="flex items-center space-x-1.5">
                  <span className="text-[12px] text-[var(--text-muted)] font-medium">{t('lighting.switchLabel', '开关:')}</span>
                  <Switch
                    size="sm"
                    checked={isDecorateArea ? stripLightEnabled : lightEnabled}
                    onChange={(checked) => {
                      if (isDecorateArea) {
                        handleStripSwitch(checked);
                      } else {
                        if (onLightEnabledChange) onLightEnabledChange(checked);
                        else setLocalLightEnabled(checked);
                        if (keyboardService.connected) {
                          keyboardService.setLightingBase(
                            'Keyboard',
                            currentMode,
                            brightness,
                            speed,
                            lamp,
                            { open: checked ? 'Open' : 'Close', selectStaticColor }
                          );
                        }
                      }
                    }}
                  />
                </div>
              )}

              {/* 双灯键盘：标题右侧直接并排提供「上位灯光开关」与「下位灯光开关」及中间联动按钮 */}
              {isDoubleLight && !isDecorateArea && (
                <div {...lg3GroupProps} className={`flex items-center ${isLg3 ? lg3GroupClass : 'space-x-2'}`}>
                  {/* 上位灯开关 */}
                  <div className="flex items-center space-x-1.5" title={t('lighting.upperLamp', '上位灯')}>
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{t('lighting.upperLamp', '上位灯')}:</span>
                    <Switch
                      size="sm"
                      checked={topLightEnabled}
                      onChange={(checked) => {
                        if (onTopLightEnabledChange) onTopLightEnabledChange(checked);
                      }}
                    />
                  </div>

                  {/* 联动按钮 */}
                  <button
                    type="button"
                    onClick={() => {
                      if (onLightingLinkedChange) onLightingLinkedChange(!lightingLinked);
                    }}
                    className={`p-1 rounded-[var(--radius-keycap)] transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                      lightingLinked
                        ? 'text-[var(--accent-color)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/30'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-transparent border border-transparent hover:border-[var(--border-hairline)]'
                    }`}
                    title={lightingLinked ? t('lighting.linkActive', '上下灯联动已开启') : t('lighting.linkInactive', '上下灯独立控制')}
                  >
                    {lightingLinked ? <Link2 className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Unlink2 className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  </button>

                  {/* 下位灯开关 */}
                  <div className="flex items-center space-x-1.5" title={t('lighting.lowerLamp', '下位灯')}>
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{t('lighting.lowerLamp', '下位灯')}:</span>
                    <Switch
                      size="sm"
                      checked={bottomLightEnabled}
                      onChange={(checked) => {
                        if (onBottomLightEnabledChange) onBottomLightEnabledChange(checked);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5 mb-2">
              {/* 亮度调节 */}
              <div {...lg3InsetProps} className={`af-lg-subcard p-1.5 px-2 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] ${lg3InsetClass}`}>
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center">
                    <Sun className="w-3.5 h-3.5 mr-1 text-[var(--accent-color)]" strokeWidth={1.75} />
                    {isDecorateArea ? t('lighting.stripBrightness', '灯光亮度') : t('lighting.brightness', '亮度')}
                  </span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-color)]">
                    {isDecorateArea ? stripBrightness : brightness} %
                  </span>
                </div>
                <Slider
                  variant="hybrid"
                  tone="accent"
                  min={0}
                  max={100}
                  step={1}
                  value={isDecorateArea ? stripBrightness : brightness}
                  aria-label={isDecorateArea ? t('lighting.stripBrightness', '灯光亮度') : t('lighting.brightness', '亮度')}
                  onChange={(val) => {
                    if (isDecorateArea) {
                      handleStripBrightness(val);
                    } else {
                      if (onBrightnessChange) onBrightnessChange(val);
                      else setLocalBrightness(val);
                      if (keyboardService.connected) {
                        // 节流写入：拖拽过程中只下发最后一帧，避免 HID 报文与 Flash 落盘风暴
                        queueLightingWrite(() => keyboardService.setLightingBase('Keyboard', currentMode, val, speed, lamp, {
                          open: getEffectiveOpen(),
                          selectStaticColor,
                          direction: currentDirection === 0 ? 'Forward' : 'Backward',
                        }));
                      }
                    }
                  }}
                  onChangeEnd={(val) => {
                    addToast({
                      message: `${isDecorateArea ? t('lighting.stripBrightness', '灯光亮度') : t('lighting.brightness', '亮度')}: ${val}%`,
                      type: 'success',
                      duration: 1600,
                    });
                  }}
                />
              </div>

              {/* 速度调节 */}
              <div {...lg3InsetProps} className={`af-lg-subcard p-1.5 px-2 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] ${lg3InsetClass}`}>
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center">
                    <Play className="w-3.5 h-3.5 mr-1 text-emerald-500" strokeWidth={1.75} />
                    {isDecorateArea ? t('lighting.stripSpeed', '灯光速率') : t('lighting.speed', '速度')}
                  </span>
                  <span className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    {isDecorateArea ? stripSpeed : speed} %
                  </span>
                </div>
                <Slider
                  variant="hybrid"
                  tone="emerald"
                  min={0}
                  max={100}
                  step={1}
                  value={isDecorateArea ? stripSpeed : speed}
                  aria-label={isDecorateArea ? t('lighting.stripSpeed', '灯光速率') : t('lighting.speed', '速度')}
                  onChange={(val) => {
                    if (isDecorateArea) {
                      handleStripSpeed(val);
                    } else {
                      if (onSpeedChange) onSpeedChange(val);
                      else setLocalSpeed(val);
                      if (keyboardService.connected) {
                        // 节流写入：拖拽过程中只下发最后一帧
                        queueLightingWrite(() => keyboardService.setLightingBase('Keyboard', currentMode, brightness, val, lamp, {
                          open: getEffectiveOpen(),
                          selectStaticColor,
                          direction: currentDirection === 0 ? 'Forward' : 'Backward',
                        }));
                      }
                    }
                  }}
                  onChangeEnd={(val) => {
                    addToast({
                      message: `${isDecorateArea ? t('lighting.stripSpeed', '灯光速率') : t('lighting.speed', '速度')}: ${val}%`,
                      type: 'success',
                      duration: 1600,
                    });
                  }}
                />
              </div>

              {/* 方向选择 (底灯支持顺逆时针；主键盘动态模式支持正反向流动) */}
              {isDecorateArea ? (
                <div {...lg3InsetProps} className={`af-lg-subcard p-1.5 px-2 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 ${lg3InsetClass}`}>
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('lighting.rotationDirection', '旋转方向')}
                  </span>
                  <SegmentedPill
                    size="sm"
                    ariaLabel={t('lighting.rotationDirection', '旋转方向')}
                    value={stripDirection}
                    onChange={(dir) => handleStripDirection(dir)}
                    options={[
                      { value: 0, label: t('lighting.clockwise', '顺时针旋转') },
                      { value: 1, label: t('lighting.counterClockwise', '逆时针旋转') },
                    ]}
                  />
                </div>
              ) : (
                <div {...lg3InsetProps} className={`af-lg-subcard p-1.5 px-2 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] transition-opacity duration-150 ${lg3InsetClass} ${
                  (currentMode !== 0 && currentMode !== 20) ? 'opacity-100' : 'opacity-50'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        {t('lighting.flowDirection', '流动方向')}
                      </span>
                      {(currentMode === 0 || currentMode === 20) && (
                        <span className="text-[10px] text-[var(--text-muted)] font-normal">
                          ({t('lighting.fixedStatic', '常亮无方向')})
                        </span>
                      )}
                    </div>
                    <SegmentedPill
                      size="sm"
                      disabled={currentMode === 0 || currentMode === 20}
                      ariaLabel={t('lighting.flowDirection', '流动方向')}
                      value={currentDirection}
                      onChange={(dir) => {
                        if (onLightingDirectionChange) onLightingDirectionChange(dir);
                        else setLocalDirection(dir);
                        if (keyboardService.connected) {
                          keyboardService.setLightingBase('Keyboard', currentMode, brightness, speed, lamp, {
                            open: getEffectiveOpen(),
                            selectStaticColor,
                            direction: dir === 0 ? 'Forward' : 'Backward',
                          });
                        }
                      }}
                      options={[
                        { value: 0, label: t('lighting.flowForward', '正向流动') },
                        { value: 1, label: t('lighting.flowBackward', '反向流动') },
                      ]}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 8 颗官方标准光效色彩选择 (0=彩虹, 1~7=单色可自由定制) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center space-x-1.5">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)] block">
                    {isDecorateArea 
                      ? `${t('lighting.underglowColor', '底灯色彩')} (${stripStaticColor === 0 ? (stripMode === 0 ? t('lighting.fullSpectrum', '全彩光谱') : t('lighting.swatches.0', '炫彩彩虹')) : t(`lighting.swatches.${stripStaticColor}`, presetSwatches[stripStaticColor]?.name || t('lighting.singleColor', '单色'))})` 
                      : `${t('lighting.effectColor', '灯效色彩')} (${selectStaticColor === 0 ? (currentMode === 0 ? t('lighting.fullSpectrum', '全彩光谱') : t('lighting.swatches.0', '炫彩彩虹')) : t(`lighting.swatches.${selectStaticColor}`, presetSwatches[selectStaticColor]?.name || t('lighting.singleColor', '单色'))})`}:
                  </span>
                  {(isDecorateArea ? stripStaticColor : selectStaticColor) > 0 && (
                    <span className="text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded-[6px] font-medium">
                      {t('lighting.fineTuningLeft', '左侧微调中')}
                    </span>
                  )}
                </div>
                <div {...lg3GroupProps} className={`flex items-center ${isLg3 ? lg3GroupClass : 'space-x-1.5'}`}>
                  <button
                    type="button"
                    onClick={handleResetPresets}
                    className="af-press text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-color)] bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/30 px-2 py-0.5 rounded-[var(--radius-btn)] transition-colors cursor-pointer whitespace-nowrap"
                    title={t('lighting.resetPreset', '重置预设')}
                  >
                    {t('lighting.resetPreset', '重置预设')}
                  </button>
                  <span className="text-[10px] font-semibold text-[var(--accent-color)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/20 px-2 py-0.5 rounded-[var(--radius-btn)] whitespace-nowrap">
                    {(isDecorateArea ? stripStaticColor : selectStaticColor) === 0 
                      ? ((isDecorateArea ? stripMode === 0 : currentMode === 0) ? t('lighting.fullSpectrum', '全彩光谱') : t('lighting.fullColorFlow', '全彩流动')) 
                      : ((isDecorateArea ? stripMode === 0 : currentMode === 0) ? t('lighting.singleColorStatic', '单色常亮') : t('lighting.pureDynamic', '纯色动态'))}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {presetSwatches.map((swatch) => {
                  const currentSelected = isDecorateArea ? stripStaticColor : selectStaticColor;
                  const isSelected = currentSelected === swatch.index;
                  const isDisabled = false;
                  const swatchLabel = t(`lighting.swatches.${swatch.index}`, swatch.name || t('lighting.presetIndex', '预设 #{index}').replace('{index}', swatch.index));

                  return (
                    <button
                      key={swatch.index}
                      data-swatch-index={swatch.index}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (isDecorateArea) {
                          handleSelectStripStaticColor(swatch);
                        } else {
                          handleSelectStaticColor(swatch);
                        }
                      }}
                      style={{ background: swatch.color }}
                      className={`h-6 w-6 mx-auto rounded-full border border-[var(--border-hairline)] shadow-xs transition-[box-shadow,border-color] duration-150 flex items-center justify-center cursor-pointer relative focus-visible:outline-none ${
                        isSelected ? 'ring-2 ring-[var(--accent-color)] ring-offset-2' : 'hover:ring-1 hover:ring-[var(--accent-color)]/50'
                      }`}
                      title={`${swatchLabel} (${swatch.hex || t('lighting.rainbowLabel', '彩虹')})`}
                    >
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-white drop-shadow" strokeWidth={2.5} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="w-full mt-1.5 py-1 px-2.5 rounded-[var(--radius-control)] bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold text-xs flex items-center justify-center space-x-1.5 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.75} />
            <span>{isDecorateArea ? t('lighting.stripSyncedRealtime', '底灯/灯带参数已实时同步生效') : t('lighting.syncedRealtime', '灯效参数已实时同步生效')}</span>
          </div>
        </div>

        </div>
        )}
      </div>
    </div>
  );
}
