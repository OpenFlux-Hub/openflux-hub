import React, { useState, useEffect, useMemo, useRef, useCallback, useContext } from 'react';
import { createPortal } from 'react-dom';
import { 
  Info, 
  ChevronDown, 
  ChevronUp, 
  Check, 
  X, 
  RotateCcw, 
  Trash2, 
  Sliders, 
  Zap, 
  HelpCircle,
  Keyboard,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  Plus,
  Edit2,
  Lock,
  Mouse,
  ArrowLeftRight,
  Layers,
  ListOrdered,
  MousePointerClick,
  Repeat,
  CornerUpRight,
  Lightbulb
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { keyboardService } from '../services/keyboardService';
import { LAYOUT_64 } from '../constants/keyboardLayouts';
import { normalizeSocdKeyId, resolveSocdKeycode } from '../utils/socdKeycode';
import { createSafeHoverGuard } from '../utils/safePolygon.js';
import { Modal } from './ui/Modal.jsx';
import { Slider } from './ui/Slider.jsx';
import { MagneticSwitchVisualizer } from './MagneticSwitchVisualizer.jsx';
import AdvancedKeyDemoStage from './AdvancedKeyDemoStage.jsx';
import ThemeContext from '../theme/ThemeContext';
import { HairlineDivider } from './ui/LiquidGlass3Primitives';

export const ADVANCED_MODE_ICONS = {
  SOCD: ArrowLeftRight,
  RS: Zap,
  DKS: Layers,
  MPT: ListOrdered,
  MT: MousePointerClick,
  TGL: Repeat,
  END: CornerUpRight,
};

// 星闪官方 7 大磁轴高级键定义
export const ADVANCED_TABS = [
  { id: 'SOCD', name: '设定优先 (SOCD)', code: 'SOCD', desc: '智能处理反向指令冲突' },
  { id: 'RS', name: '迅洁 (RS)', code: 'RS', desc: '两个按键中会优先触发按下更深的按键' },
  { id: 'DKS', name: '动态键程 (DKS)', code: 'DKS', desc: '模拟一个按键按压深度实现4种功能' },
  { id: 'MPT', name: '多段触发 (MPT)', code: 'MPT', desc: '单次按压过程中分阶段触发不同指令' },
  { id: 'MT', name: '双效点击 (MT)', code: 'MT', desc: '一个按键绑定两种功能，按住为一种功能，单击...' },
  { id: 'TGL', name: '火力全开 (TGL)', code: 'TGL', desc: '按键状态持久化' },
  { id: 'END', name: '松开触发 (END)', code: 'END', desc: '松开按键时触发指定按键或功能' },
];

// 官方 7 大功能详细原理与说明
const MODE_INFOS = {
  SOCD: {
    title: '设定优先 (SOCD)',
    principle: '智能处理反向指令冲突',
    features: [
      '按住A键触发A，不松开A键的同时按住B，触发B',
      '按住A键触发A，不松开A键的同时按住B，触发A',
      '按住A键触发A，不松开A键的同时按住B，触发B',
      '按住A键触发A，不松开A键的同时按住B，AB键都是不触发',
    ],
    tip: '部分竞技游戏(CS2等)已禁用设定优先 (SOCD)功能，使用可能导致封号，请谨慎开启。',
  },
  DKS: {
    title: '动态键程 (DKS)',
    principle: '通过四段压力感应实现单键多重操作',
    features: [
      '一个按键，按下到松开的键程过程中，能触发 4 个按键',
    ],
    tip: '在CS2中可实现一键急停一键跳投功能',
  },
  MPT: {
    title: '多段触发 (MPT)',
    principle: '单次按压过程中分阶段触发不同指令',
    features: [
      '按下过程中可以阶段性触发三个按键，松开过程中逐一取消按键触发',
    ],
    tip: '《赛车计划》中：轻压转向微调/中压常规转向/重压急转',
  },
  MT: {
    title: '双效点击 (MT)',
    principle: '通过单击/长按触发两种独立功能',
    features: [
      '“快速”按压一次触发按键A(500ms内)，“长按”触发按键B(大于500ms)',
    ],
    tip: 'MOBA游戏中可设置智能施法',
  },
  TGL: {
    title: '火力全开 (TGL)',
    principle: '按键状态持久化',
    features: [
      '按压按键一次，按键一直触发，再按压一次，按键取消触发',
    ],
    tip: '火力全开 (TGL)功能可能违反“禁止宏”规则，建议在游戏前关闭。',
  },
  END: {
    title: '松开触发 (END)',
    principle: '按键回弹至设定位置时触发指令',
    features: [
      '按压按键时，触发A键，在松开按键时，瞬间触发一次B键',
    ],
    tip: '《osu!》中实现理论极限BPM，敲击后快速回弹触发',
  },
  RS: {
    title: '迅洁 (RS)',
    principle: '通过按压按键快速触发指令',
    features: [
      '当AB两键同时按压时，A键比B键按压更多，触发A键，当AB键同时触底，AB键都触发',
    ],
    tip: '在无畏契约中可实现急停功能',
  },
};

// 官方 DKS 逆向算法：7 点位布尔数组 -> 8-bit 整型 (0-255)
export const encodeDksTrps = (pts = []) => {
  let val = 0;
  if (pts[0]) val |= 1;
  if (pts[1]) val |= 2;
  if (pts[2]) val |= 4;
  if (pts[3]) { val |= 8; val |= 16; } // 触底 (0x18 = 24)
  if (pts[4]) val |= 32;
  if (pts[5]) val |= 64;
  if (pts[6]) val |= 128;
  return val;
};

// 官方 DKS 逆向算法：8-bit 整型 (0-255) -> 7 点位布尔数组
export const decodeDksTrps = (val = 0) => {
  const z = new Array(8);
  for (let i = 0; i < 8; i++) {
    z[i] = !!(val & (1 << i));
  }
  return [
    z[0],
    z[1],
    z[2],
    z[3] && z[4],
    z[5],
    z[6],
    z[7]
  ];
};

// 按键库矩阵 (9 列标准键帽矩阵 - 1:1 星闪官方布局)
const BASIC_KEY_MATRIX = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'],
  ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '1!'],
  ['2@', '3#', '4$', '5%', '6^', '7&', '8*', '9(', '0)'],
  ['Space', '-_', '=+', '[{', ']}', '\\|', '#~', '::', '\'"'],
  ['`~', ',<', '.>', '/?', '→', '←', '↓', '↑', 'Enter'],
  ['Tab', 'Caps', 'Shift', 'Ctrl', 'Win', 'Alt', 'Backspace', 'Del', 'Esc']
];

const EXTENDED_KEY_MATRIX = [
  ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'],
  ['F9', 'F10', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17'],
  ['F18', 'F19', 'F20', 'F21', 'F22', 'F23', 'F24', 'PrtScr', 'Scroll'],
  ['Pause', 'Insert', 'Home', 'PgUp', 'Delete', 'End', 'PgDn', 'NumLock', 'PEnter'],
  ['音量+', '音量-', '静音', '上一曲', '下一曲', '播放', '计算器']
];

const MOUSE_CONTROL_KEYS = [
  '左键', '右键', '中键', '前进', '后退', '滚轮上', '滚轮下'
];

export const ACCORDION_BASIC_KEYS = BASIC_KEY_MATRIX.flat();
export const ACCORDION_EXTENDED_KEYS = EXTENDED_KEY_MATRIX.flat();
export const ACCORDION_MOUSE_KEYS = MOUSE_CONTROL_KEYS;

function renderKeycapLabel(key) {
  if (key === 'NumLock') {
    return (
      <span className="text-[8px] leading-[9px] text-center font-bold">
        Num<br />Lock
      </span>
    );
  }
  if (key === 'Backspace') {
    return <span className="text-[7.5px] leading-none whitespace-nowrap scale-90">Backspace</span>;
  }
  if (key === 'Delete') {
    return <span className="text-[8.5px] leading-none whitespace-nowrap scale-95">Delete</span>;
  }
  if (key === 'PEnter') {
    return <span className="text-[8.5px] leading-none whitespace-nowrap scale-95">PEnter</span>;
  }
  if (key === 'PrtScr') {
    return <span className="text-[8.5px] leading-none whitespace-nowrap scale-95">PrtScr</span>;
  }
  if (key === 'Scroll') {
    return <span className="text-[8.5px] leading-none whitespace-nowrap scale-95">Scroll</span>;
  }
  if (key === 'Insert' || key === 'Pause') {
    return <span className="text-[8.5px] leading-none whitespace-nowrap scale-95">{key}</span>;
  }
  if (key === 'Space') {
    return <span className="text-[9px] leading-none whitespace-nowrap">Space</span>;
  }
  if (key.length >= 4) {
    return <span className="text-[9px] leading-none whitespace-nowrap scale-95">{key}</span>;
  }
  if (key.length === 3 && /[\u4e00-\u9fa5]/.test(key)) {
    return <span className="text-[9px] leading-none whitespace-nowrap">{key}</span>;
  }
  return <span className="text-xs font-bold leading-none">{key}</span>;
}

const CHAR_TO_KEYCODE = {
  'A': 0x04, 'B': 0x05, 'C': 0x06, 'D': 0x07, 'E': 0x08, 'F': 0x09,
  'G': 0x0a, 'H': 0x0b, 'I': 0x0c, 'J': 0x0d, 'K': 0x0e, 'L': 0x0f,
  'M': 0x10, 'N': 0x11, 'O': 0x12, 'P': 0x13, 'Q': 0x14, 'R': 0x15,
  'S': 0x16, 'T': 0x17, 'U': 0x18, 'V': 0x19, 'W': 0x1a, 'X': 0x1b,
  'Y': 0x1c, 'Z': 0x1d,
  '1': 0x1e, '2': 0x1f, '3': 0x20, '4': 0x21, '5': 0x22,
  '6': 0x23, '7': 0x24, '8': 0x25, '9': 0x26, '0': 0x27,
  '1!': 0x1e, '2@': 0x1f, '3#': 0x20, '4$': 0x21, '5%': 0x22,
  '6^': 0x23, '7&': 0x24, '8*': 0x25, '9(': 0x26, '0)': 0x27,
  'Enter': 0x28, 'Esc': 0x29, 'Backspace': 0x2a, '退格': 0x2a, 'Back': 0x2a, 'Tab': 0x2b, 'Space': 0x2c,
  '-': 0x2d, '-_': 0x2d, '=': 0x2e, '=+': 0x2e, '[': 0x2f, '[{': 0x2f, ']': 0x30, ']}': 0x30, '\\': 0x31, '\\|': 0x31,
  '#~': 0x32, ';': 0x33, '::': 0x33, "'": 0x34, '\'"': 0x34, '`': 0x35, '`~': 0x35,
  ',': 0x36, ',<': 0x36, '.': 0x37, '.>': 0x37, '/': 0x38, '/?': 0x38,
  'Caps': 0x39, 'Shift': 0xe1, 'Ctrl': 0xe0, 'Alt': 0xe2, 'Win': 0xe3,
  'L-Ctrl': 0xe0, 'L-Shift': 0xe1, 'L-Alt': 0xe2, 'L-Gui': 0xe3,
  'R-Ctrl': 0xe4, 'R-Shift': 0xe5, 'R-Alt': 0xe6, 'R-Gui': 0xe7,
  'F1': 0x3a, 'F2': 0x3b, 'F3': 0x3c, 'F4': 0x3d, 'F5': 0x3e, 'F6': 0x3f,
  'F7': 0x40, 'F8': 0x41, 'F9': 0x42, 'F10': 0x43, 'F11': 0x44, 'F12': 0x45,
  'F13': 0x68, 'F14': 0x69, 'F15': 0x6a, 'F16': 0x6b, 'F17': 0x6c, 'F18': 0x6d,
  'F19': 0x6e, 'F20': 0x6f, 'F21': 0x70, 'F22': 0x71, 'F23': 0x72, 'F24': 0x73,
  'PrtScr': 0x46, 'Print': 0x46, 'Scroll': 0x47, 'Pause': 0x48, 'Insert': 0x49, 'Ins': 0x49,
  'Home': 0x4a, 'PgUp': 0x4b, 'Delete': 0x4c, 'Del': 0x4c, 'End': 0x4d, 'PgDn': 0x4e,
  '→': 0x4f, '←': 0x50, '↓': 0x51, '↑': 0x52,
  'Menu': 0x65, 'NumLock': 0x53, 'Num Lock': 0x53, 'PEnter': 0x58,
  '音量+': 0x78, '音量-': 0x79, '静音': 0x77, '上一曲': 0x73, '下一曲': 0x72, '播放': 0x76, '计算器': 0x7c,
  '鼠标左键': 0xc0, '左键': 0xc0,
  '鼠标右键': 0xc1, '右键': 0xc1,
  '鼠标中键': 0xc2, '中键': 0xc2,
  '前进': 0xc3, '后退': 0xc4,
  '滚轮上': 0xc9, '滚轮下': 0xca
};

const KEYCODE_TO_CHAR = Object.fromEntries(
  Object.entries(CHAR_TO_KEYCODE).map(([k, v]) => [v, k])
);

// 反向查表（择优版）：同一个键码可能有多个别名（如 0x1e 同时是 '1' 与 '1!'），
// char→keycode 反查会取到最后一个别名，展示很难看。这里按「单字符字母数字 > ASCII > 其它」优先，
// 同级再取更短的名字，保证高级键回读时显示的是 '1' / 'Back' 而不是 '1!' / '退格'。
const HW_KEYCODE_TO_LABEL = (() => {
  const rank = (s) => {
    if (/^[A-Za-z0-9]$/.test(s)) return 0;
    if (/^[\x20-\x7e]+$/.test(s)) return 1;
    return 2;
  };
  const map = {};
  Object.entries(CHAR_TO_KEYCODE).forEach(([label, code]) => {
    const n = Number(code);
    const cur = map[n];
    if (cur === undefined) { map[n] = label; return; }
    const rNew = rank(label), rCur = rank(cur);
    if (rNew < rCur || (rNew === rCur && String(label).length < String(cur).length)) {
      map[n] = label;
    }
  });
  return map;
})();

function getKeyCode(label) {
  if (!label) return 0;
  if (CHAR_TO_KEYCODE[label] !== undefined) return CHAR_TO_KEYCODE[label];
  const upper = String(label).toUpperCase();
  if (CHAR_TO_KEYCODE[upper] !== undefined) return CHAR_TO_KEYCODE[upper];
  const first = String(label).charAt(0);
  if (CHAR_TO_KEYCODE[first] !== undefined) return CHAR_TO_KEYCODE[first];
  return 0;
}

function formatKeyName(e) {
  if (!e) return '';
  const code = e.code || '';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ControlLeft') return 'L-Ctrl';
  if (code === 'ControlRight') return 'R-Ctrl';
  if (code === 'AltLeft') return 'L-Alt';
  if (code === 'AltRight') return 'R-Alt';
  if (code === 'ShiftLeft') return 'L-Shift';
  if (code === 'ShiftRight') return 'R-Shift';
  if (code === 'MetaLeft' || code === 'MetaRight') return 'Win';
  if (code === 'Space') return 'Space';
  if (code === 'Backspace') return 'Backspace';
  if (code === 'Enter') return 'Enter';
  if (code === 'Tab') return 'Tab';
  if (code === 'Escape') return 'Esc';
  if (code === 'CapsLock') return 'Caps';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return e.key?.toUpperCase() || code;
}

export const OFFICIAL_PRESET_HIGHER_KEYS = [
  { id: 'socd-W-E', type: 'SOCD', name: '设定优先 (SOCD)', keys: ['W', 'E'], desc: '后覆盖 · 0ms延迟', data: { bind1: 'W', bind2: 'E', triggerA: 'W', triggerB: 'E', mode: 0, delay: 0 } },
  { id: 'dks-V', type: 'DKS', name: '动态键程 (DKS - V)', keys: ['V'], desc: '绑定 [V] · 4阶触发行程 1.40 / 3.00mm', data: { bind: 'V', shallow: 1.40, deep: 3.00, rows: [
    { key: 'W', nodes: [false, false, true, true, true, false, false] },
    { key: 'Shift', nodes: [true, true, true, false, false, false, false] },
    { key: '', nodes: [false, false, false, false, false, false, false] },
    { key: '', nodes: [false, false, false, false, false, false, false] }
  ]} },
  { id: 'rs-B-N', type: 'RS', name: '迅洁 (RS)', keys: ['B', 'N'], desc: '双向急停', data: { bind1: 'B', bind2: 'N', triggerA: 'B', triggerB: 'N', delay: 0 } },
  { id: 'end-M', type: 'END', name: '松开触发 (END)', keys: ['M'], desc: '松开回弹瞬发', data: { bind: 'M', downKey: 'M', upKey: 'M', delay: 0 } },
];

/**
 * 具有平滑滑条与支持键盘直接精确输入的数值微调组件 (用于 MPT、MT、END、RS 等)
 */
export function TravelSliderStepper({
  value,
  onChange,
  min = 0.1,
  max = 4.0,
  step = 0.1,
  unit = 'mm',
  precision = 1
}) {
  const { t } = useI18n();
  const [isEditing, setIsEditing] = useState(false);
  const [inputText, setInputText] = useState(() => (value !== undefined && value !== null ? Number(value).toFixed(precision) : String(min)));

  useEffect(() => {
    if (!isEditing && value !== undefined && value !== null) {
      setInputText(Number(value).toFixed(precision));
    }
  }, [value, precision, isEditing]);

  const commitValue = (valStr) => {
    setIsEditing(false);
    const cleaned = String(valStr).replace(/[^\d.-]/g, '');
    const num = parseFloat(cleaned);
    if (!isNaN(num)) {
      const clamped = Math.min(Math.max(num, min), max);
      const rounded = parseFloat(clamped.toFixed(precision));
      onChange(rounded);
      setInputText(rounded.toFixed(precision));
    } else {
      const fallback = typeof value === 'number' ? value : min;
      setInputText(fallback.toFixed(precision));
    }
  };

  const handleMinus = () => {
    const cur = typeof value === 'number' ? value : min;
    const nextVal = Math.max(min, parseFloat((cur - step).toFixed(precision)));
    onChange(nextVal);
  };

  const handlePlus = () => {
    const cur = typeof value === 'number' ? value : min;
    const nextVal = Math.min(max, parseFloat((cur + step).toFixed(precision)));
    onChange(nextVal);
  };

  const currentVal = typeof value === 'number' && !isNaN(value) ? value : min;

  return (
    <div className="flex items-center gap-3 w-full">
      {/* 统一液态玻璃混合滑块 */}
      <div className="flex-1 min-w-0">
        <Slider
          variant="hybrid"
          min={min}
          max={max}
          step={step}
          value={currentVal}
          onChange={(nextVal) => onChange(parseFloat(Number(nextVal).toFixed(precision)))}
          className="w-full"
        />
      </div>

      {/* 精确微调器与支持键盘直接打字的输入框 */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={handleMinus}
          disabled={currentVal <= min}
          className="af-press af-lg-subcard w-6 h-6 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)]/50 border border-[var(--border-hairline)] text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold text-xs flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed select-none"
          title={t('advanced.decreaseVal', '减少数值')}
        >
          -
        </button>

        <div className="relative flex items-center">
          <input
            type="text"
            value={isEditing ? inputText : `${currentVal.toFixed(precision)} ${unit}`}
            onFocus={() => {
              setIsEditing(true);
              setInputText(String(currentVal.toFixed(precision)));
            }}
            onChange={(e) => setInputText(e.target.value)}
            onBlur={(e) => commitValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setIsEditing(false);
                setInputText(currentVal.toFixed(precision));
              }
            }}
            className="af-lg-subcard w-[66px] h-6 px-1 text-center font-mono tabular-nums font-semibold text-[11px] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-input)] focus:border-[var(--accent-color)] focus:ring-2 focus:ring-[var(--accent-color)]/25 focus:outline-none text-[var(--text-primary)] shadow-2xs select-text"
            title={t('advanced.clickToInputVal', '点击可直接使用键盘输入精确数值')}
          />
        </div>

        <button
          type="button"
          onClick={handlePlus}
          disabled={currentVal >= max}
          className="af-press af-lg-subcard w-6 h-6 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)]/50 border border-[var(--border-hairline)] text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold text-xs flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed select-none"
          title={t('advanced.increaseVal', '增加数值')}
        >
          +
        </button>
      </div>
    </div>
  );
}

const MOUSE_LABEL_KEYS = {
  '左键': 'mouseKeys.left',
  '右键': 'mouseKeys.right',
  '中键': 'mouseKeys.middle',
  '鼠标左键': 'mouseKeys.left',
  '鼠标右键': 'mouseKeys.right',
  '鼠标中键': 'mouseKeys.middle',
  '前进': 'mouseKeys.forward',
  '后退': 'mouseKeys.back',
  '滚轮上': 'mouseKeys.scrollUp',
  '滚轮下': 'mouseKeys.scrollDown',
};

const EXTENDED_LABEL_KEYS = {
  '音量+': 'extKeys.volUp',
  '音量-': 'extKeys.volDown',
  '静音': 'extKeys.mute',
  '上一曲': 'extKeys.prevTrack',
  '下一曲': 'extKeys.nextTrack',
  '播放': 'extKeys.playPause',
  '计算器': 'extKeys.calculator',
};

/**
 * 右侧通用手风琴字符库抽屉 (所有高级键通用)
 */
export function KeyPaletteDrawer({
  activeAccordion,
  setActiveAccordion,
  assignKeyToActiveSlot,
  renderKeycapLabel
}) {
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  return (
    <div className="w-[388px] -mx-2 -my-1.5 px-2 py-1.5 flex flex-col gap-2.5 min-h-0 shrink-0 overflow-y-auto custom-scrollbar">
      {/* 1. 基本字符 */}
      {activeAccordion === 'basic' ? (
        <div {...lg3InsetProps} className={`af-lg-card af-squircle w-full rounded-[var(--radius-card)] border border-[var(--accent-color)]/35 overflow-hidden bg-[var(--surface-glass-card)] shadow-xs flex flex-col shrink-0 ${lg3InsetClass}`}>
          <button
            type="button"
            onClick={() => setActiveAccordion(null)}
            className="w-full px-4 py-2.5 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-[var(--accent-soft)]/40 border-b border-[var(--border-hairline)]"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--accent-color)]">
              <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                <Keyboard className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              </span>
              <span>{t('advanced.basicKeys', '基本字符')}</span>
            </span>
            <ChevronUp className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={2} />
          </button>
          <div className="p-3">
            <div className="grid grid-cols-9 gap-1.5">
              {BASIC_KEY_MATRIX.flat().map((ch) => (
                <button
                  key={ch}
                  type="button"
                  draggable={true}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', ch);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => assignKeyToActiveSlot(ch)}
                  className="af-press af-lg-subcard h-[33px] w-full rounded-[var(--radius-keycap,7px)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/65 text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 cursor-grab active:cursor-grabbing select-none shadow-2xs"
                  title={t('advanced.dragOrClickAssign', { key: ch })}
                >
                  {renderKeycapLabel(ch)}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setActiveAccordion('basic')}
          className="af-press af-lg-subcard w-full px-4 py-2.5 rounded-[var(--radius-card)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 hover:bg-[var(--accent-soft)]/45 text-[var(--text-primary)] font-semibold text-sm flex items-center justify-between shadow-2xs cursor-pointer transition-[background-color,border-color,color,transform] duration-150 select-none shrink-0 group"
        >
          <span className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 group-hover:bg-[var(--accent-color)] group-hover:text-[var(--accent-text)] flex items-center justify-center shrink-0 transition-colors">
              <Keyboard className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <span className="group-hover:text-[var(--accent-color)] transition-colors">{t('advanced.basicKeys', '基本字符')}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-color)] transition-colors" strokeWidth={2} />
        </button>
      )}

      {/* 2. 扩展字符 */}
      {activeAccordion === 'extended' ? (
        <div {...lg3InsetProps} className={`af-lg-card af-squircle w-full rounded-[var(--radius-card)] border border-[var(--accent-color)]/35 overflow-hidden bg-[var(--surface-glass-card)] shadow-xs flex flex-col shrink-0 ${lg3InsetClass}`}>
          <button
            type="button"
            onClick={() => setActiveAccordion(null)}
            className="w-full px-4 py-2.5 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-[var(--accent-soft)]/40 border-b border-[var(--border-hairline)]"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--accent-color)]">
              <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                <Sliders className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              </span>
              <span>{t('advanced.extendedKeys', '扩展字符')}</span>
            </span>
            <ChevronUp className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={2} />
          </button>
          <div className="p-3">
            <div className="grid grid-cols-9 gap-1.5">
              {EXTENDED_KEY_MATRIX.flat().map((ch) => {
                const displayLabel = EXTENDED_LABEL_KEYS[ch] ? t(`advanced.${EXTENDED_LABEL_KEYS[ch]}`, ch) : ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', ch);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => assignKeyToActiveSlot(ch)}
                    className="af-press af-lg-subcard h-[33px] w-full rounded-[var(--radius-keycap,7px)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/65 text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 cursor-grab active:cursor-grabbing select-none shadow-2xs"
                    title={t('advanced.dragOrClickAssign', { key: displayLabel })}
                  >
                    {renderKeycapLabel(displayLabel)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setActiveAccordion('extended')}
          className="af-press af-lg-subcard w-full px-4 py-2.5 rounded-[var(--radius-card)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 hover:bg-[var(--accent-soft)]/45 text-[var(--text-primary)] font-semibold text-sm flex items-center justify-between shadow-2xs cursor-pointer transition-[background-color,border-color,color,transform] duration-150 select-none shrink-0 group"
        >
          <span className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 group-hover:bg-[var(--accent-color)] group-hover:text-[var(--accent-text)] flex items-center justify-center shrink-0 transition-colors">
              <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <span className="group-hover:text-[var(--accent-color)] transition-colors">{t('advanced.extendedKeys', '扩展字符')}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-color)] transition-colors" strokeWidth={2} />
        </button>
      )}

      {/* 3. 鼠标控制 */}
      {activeAccordion === 'mouse' ? (
        <div {...lg3InsetProps} className={`af-lg-card af-squircle w-full rounded-[var(--radius-card)] border border-[var(--accent-color)]/35 overflow-hidden bg-[var(--surface-glass-card)] shadow-xs flex flex-col shrink-0 ${lg3InsetClass}`}>
          <button
            type="button"
            onClick={() => setActiveAccordion(null)}
            className="w-full px-4 py-2.5 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-[var(--accent-soft)]/40 border-b border-[var(--border-hairline)]"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--accent-color)]">
              <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                <Mouse className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              </span>
              <span>{t('advanced.mouseControl', '鼠标控制')}</span>
            </span>
            <ChevronUp className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={2} />
          </button>
          <div className="p-3">
            <div className="grid grid-cols-4 gap-2">
              {MOUSE_CONTROL_KEYS.map((mKey) => {
                const displayLabel = MOUSE_LABEL_KEYS[mKey] ? t(`advanced.${MOUSE_LABEL_KEYS[mKey]}`, mKey) : mKey;
                return (
                  <button
                    key={mKey}
                    type="button"
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', mKey);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => assignKeyToActiveSlot(mKey)}
                    className="af-press af-lg-subcard h-[36px] rounded-[var(--radius-keycap,7px)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/65 text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold text-xs flex items-center justify-center gap-1.5 transition-[background-color,border-color,color,transform] duration-150 cursor-grab active:cursor-grabbing select-none shadow-2xs px-1.5"
                    title={t('advanced.dragOrClickAssign', { key: displayLabel })}
                  >
                    <Mouse className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{displayLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setActiveAccordion('mouse')}
          className="af-press af-lg-subcard w-full px-4 py-2.5 rounded-[var(--radius-card)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 hover:bg-[var(--accent-soft)]/45 text-[var(--text-primary)] font-semibold text-sm flex items-center justify-between shadow-2xs cursor-pointer transition-[background-color,border-color,color,transform] duration-150 select-none shrink-0 group"
        >
          <span className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 group-hover:bg-[var(--accent-color)] group-hover:text-[var(--accent-text)] flex items-center justify-center shrink-0 transition-colors">
              <Mouse className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
            <span className="group-hover:text-[var(--accent-color)] transition-colors">{t('advanced.mouseControl', '鼠标控制')}</span>
          </span>
          <ChevronDown className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-color)] transition-colors" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

export default function AdvancedTab({
  deviceScopeKey = 'default',
  socdKeys = { keyA: null, keyB: null },
  onSocdKeysChange,
  layout = LAYOUT_64,
  selectedKeyFromApp = null,
  lastVirtualKeyClick = null,
  onConfiguredKeysChange,
  hwKeyCoords = null,
  findHwCoords: findHwCoordsProp
}) {
  const { addToast } = useToast();
  const { language, t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';

  const localizedTabs = useMemo(() => [
    { id: 'SOCD', name: t('advanced.tabs.SOCD.name', '设定优先 (SOCD)'), code: 'SOCD', desc: t('advanced.tabs.SOCD.desc', '智能处理反向指令冲突') },
    { id: 'RS', name: t('advanced.tabs.RS.name', '迅洁 (RS)'), code: 'RS', desc: t('advanced.tabs.RS.desc', '两个按键中会优先触发按下更深的按键') },
    { id: 'DKS', name: t('advanced.tabs.DKS.name', '动态键程 (DKS)'), code: 'DKS', desc: t('advanced.tabs.DKS.desc', '模拟一个按键按压深度实现4种功能') },
    { id: 'MPT', name: t('advanced.tabs.MPT.name', '多段触发 (MPT)'), code: 'MPT', desc: t('advanced.tabs.MPT.desc', '单次按压过程中分阶段触发不同指令') },
    { id: 'MT', name: t('advanced.tabs.MT.name', '双效点击 (MT)'), code: 'MT', desc: t('advanced.tabs.MT.desc', '一个按键绑定两种功能，按住为一种功能，单击...') },
    { id: 'TGL', name: t('advanced.tabs.TGL.name', '火力全开 (TGL)'), code: 'TGL', desc: t('advanced.tabs.TGL.desc', '按键状态持久化') },
    { id: 'END', name: t('advanced.tabs.END.name', '松开触发 (END)'), code: 'END', desc: t('advanced.tabs.END.desc', '松开按键时触发指定按键或功能') },
  ], [t]);

  const getModeInfo = (modeId) => {
    const raw = MODE_INFOS[modeId];
    if (!raw) return null;
    let featList = raw.features;
    try {
      const translated = t(`advanced.principles.${modeId}.features`, raw.features);
      if (Array.isArray(translated)) {
        featList = translated;
      } else if (typeof translated === 'string' && translated && !translated.startsWith('advanced.principles.')) {
        featList = [translated];
      }
    } catch (e) {
      featList = raw.features;
    }
    if (!Array.isArray(featList)) {
      featList = Array.isArray(raw.features) ? raw.features : [];
    }

    return {
      title: t(`advanced.principles.${modeId}.title`, raw.title),
      principle: t(`advanced.principles.${modeId}.principle`, raw.principle),
      features: featList,
      tip: t(`advanced.principles.${modeId}.tip`, raw.tip),
    };
  };

  // 'overview' (概览列表与功能卡片) | 'editor' (单页直接编辑，不跳转第1/2步)
  const [viewMode, setViewMode] = useState(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('advanced_view');
      if (q === 'editor') return 'editor';
    } catch {}
    return 'overview';
  });
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('advanced_tab');
      if (q) return q.toUpperCase();
    } catch {}
    return 'SOCD';
  }); // 'SOCD' | 'RS' | 'DKS' | 'MPT' | 'MT' | 'TGL' | 'END'
  // 当前是否正在编辑已存在的配置项ID（若为 null 则表示新建模式）
  const [editingItemId, setEditingItemId] = useState(null);

  // 右侧抽屉手风琴折叠状态 ('basic' | 'extended' | 'mouse' | null) 1:1 星闪官方
  const [activeAccordion, setActiveAccordion] = useState('basic');

  // DKS 绑定的物理目标按键
  const [dksBind, setDksBind] = useState('');

  // 鼠标悬停高级键展示功能原理浮窗状态 (支持 url test_hover=SOCD 进行自动化实机验证)
  const [hoveredPrinciple, setHoveredPrinciple] = useState(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('test_hover');
      if (q && MODE_INFOS[q.toUpperCase()]) {
        return {
          modeId: q.toUpperCase(),
          coords: { top: 210, left: 450, placement: 'right' }
        };
      }
    } catch {}
    return null;
  });
  const hoverPrincipleTimerRef = useRef(null);
  const hidePrincipleTimerRef = useRef(null);
  const principleTriggerRef = useRef(null);
  const principlePopoverRef = useRef(null);
  const principleSafeGuardCancelRef = useRef(null);

  const clearPrincipleSafeGuard = () => {
    if (principleSafeGuardCancelRef.current) {
      principleSafeGuardCancelRef.current();
      principleSafeGuardCancelRef.current = null;
    }
  };

  const handleHoverPrincipleStart = (modeId, targetEl) => {
    if (!modeId || !MODE_INFOS[modeId]) return;
    principleTriggerRef.current = targetEl || principleTriggerRef.current;
    clearPrincipleSafeGuard();
    if (hidePrincipleTimerRef.current) {
      clearTimeout(hidePrincipleTimerRef.current);
      hidePrincipleTimerRef.current = null;
    }
    if (hoverPrincipleTimerRef.current) {
      clearTimeout(hoverPrincipleTimerRef.current);
    }
    // 当前如果已有浮窗，切换仅需 80ms；首次触发自然延迟 300ms（防止快速划过误触）
    const delay = hoveredPrinciple ? 80 : 300;
    hoverPrincipleTimerRef.current = setTimeout(() => {
      if (!targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      const popoverWidth = 400;
      const popoverHeight = 420;

      let left = rect.right + 12;
      let placement = 'right';
      if (left + popoverWidth > window.innerWidth - 16) {
        if (rect.left - popoverWidth - 12 > 16) {
          left = rect.left - popoverWidth - 12;
          placement = 'left';
        } else {
          left = Math.max(16, window.innerWidth - popoverWidth - 16);
          placement = 'bottom';
        }
      }

      let top = rect.top - 8;
      if (top + popoverHeight > window.innerHeight - 20) {
        top = Math.max(20, window.innerHeight - popoverHeight - 20);
      }
      if (top < 20) top = 20;

      setHoveredPrinciple({
        modeId,
        coords: { top, left, placement }
      });
    }, delay);
  };

  const handleHoverPrincipleEnd = (e) => {
    if (hoverPrincipleTimerRef.current) {
      clearTimeout(hoverPrincipleTimerRef.current);
      hoverPrincipleTimerRef.current = null;
    }
    clearPrincipleSafeGuard();
    if (hidePrincipleTimerRef.current) {
      clearTimeout(hidePrincipleTimerRef.current);
      hidePrincipleTimerRef.current = null;
    }
    if (principlePopoverRef.current && e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
      principleSafeGuardCancelRef.current = createSafeHoverGuard({
        exitPoint: { x: e.clientX, y: e.clientY },
        getOriginRect: () => principleTriggerRef.current?.getBoundingClientRect() || null,
        getTargetRect: () => principlePopoverRef.current?.getBoundingClientRect() || null,
        originHitSlop: 0,
        targetHitSlop: 0,
        buffer: 12,
        safeDwellMs: 550,
        outsideGraceMs: 120,
        onClose: () => setHoveredPrinciple(null),
      });
      return;
    }
    hidePrincipleTimerRef.current = setTimeout(() => {
      setHoveredPrinciple(null);
    }, 150);
  };

  const handlePopoverMouseEnter = () => {
    clearPrincipleSafeGuard();
    if (hidePrincipleTimerRef.current) {
      clearTimeout(hidePrincipleTimerRef.current);
      hidePrincipleTimerRef.current = null;
    }
  };

  const handlePopoverMouseLeave = (e) => {
    clearPrincipleSafeGuard();
    if (hidePrincipleTimerRef.current) {
      clearTimeout(hidePrincipleTimerRef.current);
      hidePrincipleTimerRef.current = null;
    }
    if (principleTriggerRef.current && e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
      principleSafeGuardCancelRef.current = createSafeHoverGuard({
        exitPoint: { x: e.clientX, y: e.clientY },
        getOriginRect: () => principlePopoverRef.current?.getBoundingClientRect() || null,
        getTargetRect: () => principleTriggerRef.current?.getBoundingClientRect() || null,
        originHitSlop: 0,
        targetHitSlop: 0,
        buffer: 12,
        safeDwellMs: 420,
        outsideGraceMs: 120,
        onClose: () => setHoveredPrinciple(null),
      });
      return;
    }
    hidePrincipleTimerRef.current = setTimeout(() => {
      setHoveredPrinciple(null);
    }, 150);
  };

  useEffect(() => {
    return () => {
      clearPrincipleSafeGuard();
      if (hoverPrincipleTimerRef.current) clearTimeout(hoverPrincipleTimerRef.current);
      if (hidePrincipleTimerRef.current) clearTimeout(hidePrincipleTimerRef.current);
    };
  }, []);

  // 实时按键测试
  const [pressedKeys, setPressedKeys] = useState(new Set());
  const [releasedKeys, setReleasedKeys] = useState([]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const label = formatKeyName(e);
      if (!label) return;
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.add(label);
        return next;
      });
    };

    const handleKeyUp = (e) => {
      const label = formatKeyName(e);
      if (!label) return;
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.delete(label);
        return next;
      });
      setReleasedKeys((prev) => [label, ...prev.filter(k => k !== label)].slice(0, 6));
    };

    const handleBlur = () => {
      setPressedKeys(new Set());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // 已配置的高级键列表 (最大支持 20 个，按键盘设备唯一作用域强隔离)
  const [configuredList, setConfiguredList] = useState(() => {
    try {
      const storageKey = `sparklink_configured_higher_keys_${deviceScopeKey}`;
      const local = localStorage.getItem(storageKey);
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          return parsed.filter(item => item && item.id && !item.id.startsWith('draft-')).slice(0, 20);
        }
      }
    } catch (e) {}
    return [];
  });

  // 设备切换监听：当切换至新键盘设备时，强隔离重载该设备专属的高级键，并清空历史编辑态
  useEffect(() => {
    const storageKey = `sparklink_configured_higher_keys_${deviceScopeKey}`;
    try {
      const local = localStorage.getItem(storageKey);
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          const list = parsed.filter(item => item && item.id && !item.id.startsWith('draft-')).slice(0, 20);
          setConfiguredList(list);
          setSelectedConfigId(null);
          setSelectedChar(null);
          setActiveSlot(null);
          setDksBind('');
          return;
        }
      }
    } catch (e) {}
    setConfiguredList([]);
    setSelectedConfigId(null);
    setSelectedChar(null);
    setActiveSlot(null);
    setDksBind('');
  }, [deviceScopeKey]);

  // 当前聚焦编辑的按键槽位 Slot
  const [activeSlot, setActiveSlot] = useState(null);
  // 当前在概览页选中的配置项与按键（避免强制跳转）
  const [selectedConfigId, setSelectedConfigId] = useState(null);
  const [selectedChar, setSelectedChar] = useState(null);

  // 解析按键的物理硬件行列坐标 (优先传参探针/权威校验，回落布局树检索)
  const resolveKeyHwCoords = (charOrId) => {
    if (!charOrId) return null;
    if (typeof findHwCoordsProp === 'function') {
      const direct = findHwCoordsProp(charOrId);
      if (direct && typeof direct.row === 'number' && typeof direct.col === 'number') {
        return direct;
      }
    }
    const flatLayout = Array.isArray(layout) ? layout.flat() : [];
    const found = flatLayout.find(k => 
      k && (
        k.id === charOrId ||
        k.label === charOrId ||
        k.id === `Key${charOrId}` ||
        k.id === `Digit${charOrId}` ||
        (k.label && k.label.toUpperCase() === String(charOrId).toUpperCase())
      )
    );
    if (found) {
      if (typeof findHwCoordsProp === 'function') {
        const fromProp = findHwCoordsProp(found.id);
        if (fromProp && typeof fromProp.row === 'number' && typeof fromProp.col === 'number') {
          return fromProp;
        }
      }
      if (typeof found.row === 'number' && typeof found.col === 'number') {
        return { row: found.row, col: found.col };
      }
    }
    return null;
  };

  // ── 从键盘硬件只读回读全部高级键配置（官方 SDK getHigherKey）──
  // 背景：SOCD/DKS/MT/TGL/END/RS/MPT 之前只能写不能读，官网配好的规则在本软件里永远看不到。
  // 现在进入本页面会自动扫一遍 64 个键位，把硬件里真实存在的规则还原成列表项。
  const [isSyncingHigherKeysFromHw, setIsSyncingHigherKeysFromHw] = useState(false);
  const hwHigherKeySyncedRef = useRef(false);
  const syncHigherKeysRef = useRef(null);

  // HID 键码 → 界面上的按键字符 (用于短按/长按/触发键展示)
  const keycodeToChar = (kc) => {
    const n = Number(kc);
    if (!n) return '';
    if (HW_KEYCODE_TO_LABEL[n] !== undefined) return HW_KEYCODE_TO_LABEL[n];
    if (KEYCODE_TO_CHAR[n] !== undefined) return KEYCODE_TO_CHAR[n];
    return `#${n}`;
  };

  const syncHigherKeysFromHardware = async (showNotification = true) => {
    if (!keyboardService.connected) return false;
    if (isSyncingHigherKeysFromHw) return false;
    setIsSyncingHigherKeysFromHw(true);
    try {
      // 1. 收集全部物理键位的电气坐标
      const flatLayout = Array.isArray(layout) ? layout.flat().filter(k => k && !k.isSpacer && !k.gap && k.id) : [];
      const coords = [];
      const coordToChar = {};
      flatLayout.forEach((k) => {
        const c = resolveKeyHwCoords(k.id);
        if (!c || typeof c.row !== 'number' || typeof c.col !== 'number') return;
        coords.push({ id: k.id, row: c.row, col: c.col });
        coordToChar[`${c.row}-${c.col}`] = k.label || k.id;
      });
      if (coords.length === 0) return false;

      // 2. 逐键只读查询
      const entries = await keyboardService.loadAllHigherKeys(coords);
      if (entries === null) {
        // SDK 不支持或整体失败：保留本地列表，绝不清空用户数据
        console.warn('[AdvancedTab] 硬件高级键回读不可用，保留本地列表');
        return false;
      }

      // 3. 还原为列表项
      const items = [];
      const seenPair = new Set();
      entries.forEach((e) => {
        const mode = Number(e.mode);
        const d = e.data || {};
        const bindChar = coordToChar[`${e.row}-${e.col}`] || `${e.row},${e.col}`;
        const kcs = Array.isArray(d.kcs) ? d.kcs : [d.kcs];
        const kcChars = kcs.map(keycodeToChar);

        if (mode === 6 || mode === 7) {
          // SOCD / RS：一条规则同时存在于两个键位上，按坐标对去重
          const a = `${e.row}-${e.col}`;
          const b = `${d.row2}-${d.col2}`;
          const pairKey = [a, b].sort().join('|');
          if (seenPair.has(pairKey)) return;
          seenPair.add(pairKey);
          const otherChar = coordToChar[b] || `${d.row2},${d.col2}`;
          if (mode === 6) {
            const socdModeIdx = Number(d.socdMode) || 0;
            items.push({
              id: `socd-${bindChar}-${otherChar}`,
              type: 'SOCD',
              name: `${t('advanced.tabs.SOCD.name', '设定优先 (SOCD)')} (${bindChar} / ${otherChar})`,
              keys: [bindChar, otherChar],
              desc: `${t(`advanced.socdModes.${socdModeIdx}.title`, ['最后输入优先级', '绝对优先级(按键1)', '绝对优先级(按键2)', '中立相抵消'][socdModeIdx] || '后输入优先')} · ${Number(d.delay) || 0}ms`,
              data: {
                bind1: bindChar, bind2: otherChar,
                triggerA: bindChar, triggerB: otherChar,
                mode: socdModeIdx, delay: Number(d.delay) || 0,
              },
              fromHardware: true,
            });
          } else {
            items.push({
              id: `rs-${bindChar}-${otherChar}`,
              type: 'RS',
              name: `${t('advanced.tabs.RS.name', '迅洁 (RS)')} (${bindChar} / ${otherChar})`,
              keys: [bindChar, otherChar],
              desc: `${t('advanced.rsModes.0.title', '相对运动急停')} · ${Number(d.delay) || 0}ms`,
              data: {
                bind1: bindChar, bind2: otherChar,
                triggerA: bindChar, triggerB: otherChar,
                delay: Number(d.delay) || 0,
              },
              fromHardware: true,
            });
          }
          return;
        }

        if (mode === 1) {
          const dbs = Array.isArray(d.dbs) ? d.dbs : [1.5, 3.0];
          items.push({
            id: `dks-${bindChar}`,
            type: 'DKS',
            name: `${t('advanced.tabs.DKS.name', '动态键程 (DKS)')} (${bindChar})`,
            keys: [bindChar],
            desc: `[${bindChar}] · ${Number(dbs[0]).toFixed(2)} / ${Number(dbs[1]).toFixed(2)}mm`,
            data: {
              bind: bindChar,
              shallow: Number(dbs[0]) || 1.5,
              deep: Number(dbs[1]) || 3.0,
              // 4 层键值还原为编辑行 (行程节点由 trps 位掩码决定，这里保留键值由用户按需微调)
              rows: kcChars.map((c, i) => ({
                key: c || '',
                nodes: i === 0 ? [false, false, true, true, true, false, false] : [false, false, false, false, false, false, false],
              })),
            },
            fromHardware: true,
          });
          return;
        }

        if (mode === 2) {
          const dbs = Array.isArray(d.dbs) ? d.dbs : [0.5, 1.0, 1.5];
          items.push({
            id: `mpt-${bindChar}`,
            type: 'MPT',
            name: `${t('advanced.tabs.MPT.name', '多段触发 (MPT)')} (${bindChar})`,
            keys: [bindChar],
            desc: `${kcChars.length} ${t('advanced.stage', '阶段')} · ${dbs.map(v => Number(v).toFixed(2)).join(' / ')}mm`,
            data: {
              bind: bindChar,
              stages: kcChars.map((c, i) => ({
                key: c || '',
                depth: Number(dbs[i]) || [0.5, 1.0, 1.5][i],
              })),
            },
            fromHardware: true,
          });
          return;
        }

        if (mode === 3) {
          items.push({
            id: `mt-${bindChar}`,
            type: 'MT',
            name: t('advanced.tabs.MT.name', '双效点击 (MT)'),
            keys: [bindChar],
            desc: `${t('advanced.tapTrigger', '短按')}[${kcChars[0] || '-'}] ${t('advanced.holdTrigger', '长按')}[${kcChars[1] || '-'}] (${Number(d.time) || 0}ms)`,
            data: {
              bind: bindChar,
              tapKey: kcChars[0] || '',
              holdKey: kcChars[1] || '',
              threshold: Number(d.time) || 200,
            },
            fromHardware: true,
          });
          return;
        }

        if (mode === 4) {
          items.push({
            id: `tgl-${bindChar}`,
            type: 'TGL',
            name: t('advanced.tabs.TGL.name', '火力全开 (TGL)'),
            keys: [bindChar],
            desc: `${t('advanced.continuousLockTrigger', '状态切换锁定')} [${keycodeToChar(d.kcs) || '-'}]`,
            data: { bind: bindChar, triggerKey: keycodeToChar(d.kcs) || '' },
            fromHardware: true,
          });
          return;
        }

        if (mode === 5) {
          items.push({
            id: `end-${bindChar}`,
            type: 'END',
            name: t('advanced.tabs.END.name', '松开触发 (END)'),
            keys: [bindChar],
            desc: `${t('advanced.pressTrigger', '按下')}[${kcChars[0] || '-'}] ${t('advanced.releaseTrigger', '松开')}[${kcChars[1] || '-'}] · ${Number(d.delay) || 0}ms`,
            data: {
              bind: bindChar,
              downKey: kcChars[0] || '',
              upKey: kcChars[1] || '',
              delay: Number(d.delay) || 0,
            },
            fromHardware: true,
          });
        }
      });

      const next = items.slice(0, 20);
      setConfiguredList(next);
      try {
        localStorage.setItem(`sparklink_configured_higher_keys_${deviceScopeKey}`, JSON.stringify(next));
      } catch (e) {}
      onConfiguredKeysChange?.(next);

      if (showNotification) {
        addToast({
          message: next.length > 0
            ? t('advanced.loadedHwConfigsToast', '已从键盘读取到 {count} 组高级键配置').replace('{count}', next.length)
            : t('advanced.noHwConfigsToast', '键盘上没有已配置的高级键'),
          type: next.length > 0 ? 'success' : 'info',
        });
      }
      return true;
    } catch (e) {
      console.warn('[AdvancedTab] 高级键硬件回读失败:', e);
      return false;
    } finally {
      setIsSyncingHigherKeysFromHw(false);
    }
  };
  syncHigherKeysRef.current = syncHigherKeysFromHardware;

  // 进入高级键页面后自动回读一次（等待连接就绪，最多重试 5 秒）
  useEffect(() => {
    if (hwHigherKeySyncedRef.current) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (keyboardService.connected) {
        hwHigherKeySyncedRef.current = true;
        clearInterval(timer);
        syncHigherKeysRef.current?.(false);
      } else if (tries >= 10) {
        clearInterval(timer);
      }
    }, 500);
    return () => clearInterval(timer);
  }, []);


  // 1. SOCD 状态配置
  const [socdState, setSocdState] = useState({
    bind1: '',
    bind2: '',
    triggerA: '',
    triggerB: '',
    mode: 0, // 0=最后激活覆盖, 1=绝对优先级(按键1), 2=绝对优先级(按键2), 3=相抵消
    delay: 0 // ms
  });
  const [showSocdDelayModal, setShowSocdDelayModal] = useState(false);
  const [tempSocdDelay, setTempSocdDelay] = useState(0);

  // 2. RS 状态配置
  const [rsState, setRsState] = useState({
    bind1: '',
    bind2: '',
    triggerA: '',
    triggerB: '',
    delay: 0
  });
  const [showRsDelayModal, setShowRsDelayModal] = useState(false);
  const [tempRsDelay, setTempRsDelay] = useState(0);

  // 3. DKS 动态键程状态配置 (严格对齐星闪官方规范: 浅层 1.40mm, 深层 3.00mm)
  const [dksTravelState, setDksTravelState] = useState({
    shallow: 1.40,
    deep: 3.00,
    focusGroup: 'shallow'
  });

  const [dksRows, setDksRows] = useState([
    { key: '', nodes: [false, false, true, true, true, false, false] },
    { key: '', nodes: [false, false, false, false, false, false, false] },
    { key: '', nodes: [false, false, false, false, false, false, false] },
    { key: '', nodes: [false, false, false, false, false, false, false] }
  ]);

  const [showDksTravelModal, setShowDksTravelModal] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('dks_modal') === 'true';
    } catch {}
    return false;
  });

  // 4. MPT 状态配置
  const [mptState, setMptState] = useState({
    bind: '',
    stages: [
      { key: '', depth: 0.5 },
      { key: '', depth: 1.0 },
      { key: '', depth: 1.5 }
    ]
  });

  // 5. MT 状态配置
  const [mtState, setMtState] = useState({
    bind: '',
    tapKey: '',
    holdKey: '',
    threshold: 200
  });
  const [showMtTimeModal, setShowMtTimeModal] = useState(false);
  const [tempMtThreshold, setTempMtThreshold] = useState(200);

  // 6. TGL 状态配置
  const [tglState, setTglState] = useState({
    bind: '',
    triggerKey: ''
  });

  // 7. END 状态配置
  const [endState, setEndState] = useState({
    bind: '',
    downKey: '',
    upKey: '',
    delay: 0
  });
  const [showEndDelayModal, setShowEndDelayModal] = useState(false);
  const [tempEndDelay, setTempEndDelay] = useState(0);

  // 同步通知外层 App.jsx 以在键盘上实时呈现徽标 (合并已保存列表与当前编辑草稿按键)
  useEffect(() => {
    let effectiveList = [...configuredList];
    if (viewMode === 'editor') {
      const currentEditingKeys = (() => {
        if (activeTab === 'SOCD') return [socdState?.bind1, socdState?.bind2].filter(Boolean);
        if (activeTab === 'RS') return [rsState?.bind1, rsState?.bind2].filter(Boolean);
        if (activeTab === 'DKS') return [dksBind].filter(Boolean);
        if (activeTab === 'MPT') return [mptState?.bind].filter(Boolean);
        if (activeTab === 'MT') return [mtState?.bind].filter(Boolean);
        if (activeTab === 'TGL') return [tglState?.bind].filter(Boolean);
        if (activeTab === 'END') return [endState?.bind].filter(Boolean);
        return [];
      })();

      if (currentEditingKeys.length > 0) {
        const filtered = effectiveList.filter(
          item => !item.keys.some(k => currentEditingKeys.includes(k))
        );
        const draftItem = {
          id: `draft-${activeTab}`,
          type: activeTab,
          keys: currentEditingKeys
        };
        effectiveList = [draftItem, ...filtered];
      }
    }
    onConfiguredKeysChange?.(effectiveList);
  }, [
    configuredList, 
    viewMode, 
    activeTab, 
    socdState?.bind1, 
    socdState?.bind2, 
    rsState?.bind1, 
    rsState?.bind2, 
    dksBind,
    mptState?.bind,
    mtState?.bind,
    tglState?.bind,
    endState?.bind
  ]);

  // 分配字符给当前聚焦槽位 (支持传入显式指定 explicitSlot)
  const assignKeyToActiveSlot = (char, explicitSlot = null) => {
    if (!char) return;
    const targetSlot = explicitSlot || activeSlot;

    if (targetSlot === 'socd_bind1') {
      if (socdState.bind2 && socdState.bind2 === char) {
        setSocdState(p => ({ ...p, bind1: char, bind2: '' }));
      } else {
        setSocdState(p => ({ ...p, bind1: char }));
      }
      if (!socdState.bind2) setActiveSlot('socd_bind2');
      else setActiveSlot(null);
      return;
    }
    if (targetSlot === 'socd_bind2') {
      if (socdState.bind1 && socdState.bind1 === char) {
        addToast({ message: t('advanced.sameKeyWarningToast', '绑定按键2 不能与 按键1 相同'), type: 'warning' });
        return;
      }
      setSocdState(p => ({ ...p, bind2: char }));
      setActiveSlot(null);
      return;
    }
    if (activeTab === 'SOCD' && !explicitSlot) {
      if (!socdState.bind1) {
        setSocdState(p => ({ ...p, bind1: char }));
        setActiveSlot('socd_bind2');
        return;
      }
      if (!socdState.bind2) {
        if (char === socdState.bind1) {
          addToast({ message: t('advanced.diffKeyWarning', '请选择不同的按键绑定为对冲互锁组（如 A 和 D）'), type: 'warning' });
          return;
        }
        setSocdState(p => ({ ...p, bind2: char }));
        setActiveSlot(null);
        return;
      }
      if (char === socdState.bind1) {
        setActiveSlot('socd_bind1');
      } else if (char === socdState.bind2) {
        setActiveSlot('socd_bind2');
      } else {
        setSocdState(p => ({ ...p, bind2: char }));
        setActiveSlot(null);
      }
      return;
    }
    if (targetSlot === 'rs_bind1') {
      if (rsState.bind2 && rsState.bind2 === char) {
        setRsState(p => ({ ...p, bind1: char, bind2: '' }));
      } else {
        setRsState(p => ({ ...p, bind1: char }));
      }
      if (!rsState.bind2) setActiveSlot('rs_bind2');
      else setActiveSlot(null);
      return;
    }
    if (targetSlot === 'rs_bind2') {
      if (rsState.bind1 && rsState.bind1 === char) {
        addToast({ message: t('advanced.sameKeyWarningToast', '绑定按键2 不能与 按键1 相同'), type: 'warning' });
        return;
      }
      setRsState(p => ({ ...p, bind2: char }));
      setActiveSlot(null);
      return;
    }
    if (activeTab === 'RS' && !explicitSlot) {
      if (!rsState.bind1) {
        setRsState(p => ({ ...p, bind1: char }));
        setActiveSlot('rs_bind2');
        return;
      }
      if (!rsState.bind2) {
        if (char === rsState.bind1) {
          addToast({ message: t('advanced.diffKeyRsWarning', '请选择不同的按键绑定为急停互锁组（如 S 和 W）'), type: 'warning' });
          return;
        }
        setRsState(p => ({ ...p, bind2: char }));
        setActiveSlot(null);
        return;
      }
      if (char === rsState.bind1) {
        setActiveSlot('rs_bind1');
      } else if (char === rsState.bind2) {
        setActiveSlot('rs_bind2');
      } else {
        setRsState(p => ({ ...p, bind2: char }));
        setActiveSlot(null);
      }
      return;
    }
    if (targetSlot === 'dks_bind') {
      setDksBind(char);
      setActiveSlot(null);
      return;
    }
    if (targetSlot?.startsWith('dks_row_')) {
      const idx = parseInt(targetSlot.replace('dks_row_', ''), 10);
      setDksRows(prev => {
        const next = [...prev];
        if (next[idx]) next[idx] = { ...next[idx], key: char };
        return next;
      });
      setActiveSlot(null);
      return;
    }
    if (activeTab === 'DKS' && !explicitSlot) {
      if (!dksBind) {
        setDksBind(char);
        return;
      }
      const emptyIdx = dksRows.findIndex(r => !r.key);
      if (emptyIdx >= 0) {
        setDksRows(prev => {
          const next = [...prev];
          next[emptyIdx] = { ...next[emptyIdx], key: char };
          return next;
        });
      }
      return;
    }
    if (activeTab === 'MT') {
      if (targetSlot === 'bind' || targetSlot === 'mt_bind') setMtState(p => ({ ...p, bind: char }));
      else if (targetSlot === 'tap' || targetSlot === 'mt_tap') setMtState(p => ({ ...p, tapKey: char }));
      else if (targetSlot === 'hold' || targetSlot === 'mt_hold') setMtState(p => ({ ...p, holdKey: char }));
      else if (!mtState.bind) setMtState(p => ({ ...p, bind: char }));
      else if (!mtState.tapKey) setMtState(p => ({ ...p, tapKey: char }));
      else if (!mtState.holdKey) setMtState(p => ({ ...p, holdKey: char }));
      setActiveSlot(null);
      return;
    }
    if (activeTab === 'TGL') {
      setTglState(p => ({ ...p, bind: char, triggerKey: char }));
      setActiveSlot(null);
      return;
    }
    if (activeTab === 'END') {
      if (targetSlot === 'bind' || targetSlot === 'end_bind') setEndState(p => ({ ...p, bind: char, downKey: char, upKey: char }));
      else if (targetSlot === 'down' || targetSlot === 'end_down') setEndState(p => ({ ...p, downKey: char }));
      else if (targetSlot === 'up' || targetSlot === 'end_up') setEndState(p => ({ ...p, upKey: char }));
      else if (!endState.bind) setEndState(p => ({ ...p, bind: char, downKey: char, upKey: char }));
      else if (!endState.downKey) setEndState(p => ({ ...p, downKey: char }));
      else if (!endState.upKey) setEndState(p => ({ ...p, upKey: char }));
      setActiveSlot(null);
      return;
    }
    if (activeTab === 'MPT') {
      if (targetSlot === 'bind' || targetSlot === 'mpt_bind') {
        setMptState(p => ({ ...p, bind: char }));
      } else if (targetSlot?.startsWith('stage_')) {
        const sIdx = parseInt(targetSlot.replace('stage_', ''), 10);
        setMptState(p => {
          const nextStages = [...p.stages];
          if (nextStages[sIdx]) nextStages[sIdx] = { ...nextStages[sIdx], key: char };
          return { ...p, stages: nextStages };
        });
      } else if (!mptState.bind) {
        setMptState(p => ({ ...p, bind: char }));
      } else {
        const emptyIdx = mptState.stages.findIndex(s => !s.key);
        if (emptyIdx >= 0) {
          setMptState(p => {
            const nextStages = [...p.stages];
            nextStages[emptyIdx] = { ...nextStages[emptyIdx], key: char };
            return { ...p, stages: nextStages };
          });
        } else {
          setMptState(p => ({ ...p, bind: char }));
        }
      }
      setActiveSlot(null);
      return;
    }
  };

  // 监听上方虚拟键盘点击：在概览模式下不进行强制跳转！
  useEffect(() => {
    if (!lastVirtualKeyClick || !lastVirtualKeyClick.char) return;
    const { char } = lastVirtualKeyClick;

    if (viewMode === 'overview') {
      // 在概览模式下，点击键盘按键仅高亮/选中该按键已配置项，绝不强制跳转编辑！
      const existing = configuredList.find(it => it.keys && it.keys.includes(char));
      if (existing) {
        setSelectedConfigId(existing.id);
        setSelectedChar(char);
        addToast({
          message: t('advanced.keyConfiguredToast', '按键 [{char}] 已配置高级功能: {name}')
            .replace('{char}', char)
            .replace('{name}', t(`advanced.tabs.${existing.type}.name`, existing.name)),
          type: 'info',
        });
      } else {
        setSelectedConfigId(null);
        setSelectedChar(char);
        addToast({
          message: t('advanced.keySelectedOverviewToast', '已选中按键 [{char}]，点击左侧功能卡片可为其配置高级功能').replace('{char}', char),
          type: 'info',
        });
      }
      return;
    }

    // 在 editor 模式下：直接赋值给当前槽位或按规则默认分配
    if (activeSlot) {
      assignKeyToActiveSlot(char);
      addToast({ message: t('advanced.filledKeyToSlotToast', { ch: char }), type: 'info' });
    } else {
      assignKeyToActiveSlot(char);
      addToast({ message: t('advanced.assignedKeyToast', '已分配按键 [{char}]').replace('{char}', char), type: 'info' });
    }
  }, [lastVirtualKeyClick]);

  // 打开特定配置的编辑界面
  const openEditForConfig = (item) => {
    setEditingItemId(item.id);
    setSelectedConfigId(item.id);
    setActiveTab(item.type);
    if (item.type === 'SOCD') {
      const d = item.data || {};
      setSocdState({
        bind1: d.bind1 || item.keys?.[0] || '',
        bind2: d.bind2 || item.keys?.[1] || '',
        triggerA: d.triggerA || item.keys?.[0] || '',
        triggerB: d.triggerB || item.keys?.[1] || '',
        mode: d.mode ?? 0,
        delay: d.delay ?? 0
      });
      setActiveSlot(null);
    } else if (item.type === 'RS') {
      const d = item.data || {};
      setRsState({
        bind1: d.bind1 || item.keys?.[0] || '',
        bind2: d.bind2 || item.keys?.[1] || '',
        triggerA: d.triggerA || item.keys?.[0] || '',
        triggerB: d.triggerB || item.keys?.[1] || '',
        delay: d.delay ?? 0
      });
      setActiveSlot(null);
    } else if (item.type === 'DKS') {
      const d = item.data || {};
      setDksBind(d.bind || item.keys?.[0] || '');
      if (d.shallow !== undefined) setDksTravelState(p => ({ ...p, shallow: d.shallow, deep: d.deep || 3.00 }));
      if (Array.isArray(d.rows)) {
        setDksRows(d.rows.map(r => ({
          key: r?.key || '',
          nodes: Array.isArray(r?.nodes) ? r.nodes : [false, false, false, false, false, false, false]
        })));
      } else {
        setDksRows([
          { key: '', nodes: [false, false, true, true, true, false, false] },
          { key: '', nodes: [false, false, false, false, false, false, false] },
          { key: '', nodes: [false, false, false, false, false, false, false] },
          { key: '', nodes: [false, false, false, false, false, false, false] }
        ]);
      }
      setActiveSlot(null);
    } else if (item.type === 'MT') {
      const d = item.data || {};
      setMtState({
        bind: d.bind || item.keys?.[0] || '',
        tapKey: d.tapKey || '',
        holdKey: d.holdKey || '',
        threshold: d.threshold || 200
      });
      setActiveSlot(null);
    } else if (item.type === 'TGL') {
      const d = item.data || {};
      setTglState({
        bind: d.bind || item.keys?.[0] || '',
        triggerKey: d.triggerKey || ''
      });
      setActiveSlot(null);
    } else if (item.type === 'END') {
      const d = item.data || {};
      setEndState({
        bind: d.bind || item.keys?.[0] || '',
        downKey: d.downKey || '',
        upKey: d.upKey || '',
        delay: d.delay ?? 0
      });
      setActiveSlot(null);
    } else if (item.type === 'MPT') {
      const d = item.data || {};
      setMptState({
        bind: d.bind || item.keys?.[0] || '',
        stages: d.stages || [
          { key: '', depth: 0.5 },
          { key: '', depth: 1.0 },
          { key: '', depth: 1.5 }
        ]
      });
      setActiveSlot(null);
    }
    setViewMode('editor');
  };

  // 启动新配置项创建
  const handleStartNewConfig = (type) => {
    setEditingItemId(null);
    setSelectedConfigId(null);
    setActiveTab(type);
    const initialChar = selectedChar || '';
    if (type === 'SOCD') {
      setSocdState({
        bind1: initialChar,
        bind2: '',
        triggerA: initialChar,
        triggerB: '',
        mode: 0,
        delay: 0
      });
      setActiveSlot(initialChar ? 'socd_bind2' : 'socd_bind1');
    } else if (type === 'RS') {
      setRsState({
        bind1: initialChar,
        bind2: '',
        triggerA: initialChar,
        triggerB: '',
        delay: 0
      });
      setActiveSlot(initialChar ? 'rs_bind2' : 'rs_bind1');
    } else if (type === 'DKS') {
      setDksBind(initialChar || '');
      setDksRows([
        { key: '', nodes: [false, false, true, true, true, false, false] },
        { key: '', nodes: [false, false, false, false, false, false, false] },
        { key: '', nodes: [false, false, false, false, false, false, false] },
        { key: '', nodes: [false, false, false, false, false, false, false] }
      ]);
      setActiveSlot(initialChar ? null : 'dks_bind');
    } else if (type === 'MT') {
      setMtState({ bind: initialChar, tapKey: initialChar, holdKey: initialChar, threshold: 200 });
      setActiveSlot(initialChar ? 'mt_tap' : 'mt_bind');
    } else if (type === 'TGL') {
      setTglState({ bind: initialChar, triggerKey: initialChar });
      setActiveSlot(initialChar ? 'tgl_trigger' : 'tgl_bind');
    } else if (type === 'END') {
      setEndState({ bind: initialChar, downKey: '', upKey: '', delay: 0 });
      setActiveSlot(initialChar ? 'end_down' : 'end_bind');
    } else if (type === 'MPT') {
      setMptState({
        bind: initialChar,
        stages: [
          { key: initialChar, depth: 0.5 },
          { key: '', depth: 1.0 },
          { key: '', depth: 1.5 }
        ]
      });
      setActiveSlot('mpt_bind');
    }
    setViewMode('editor');
  };

  // 取消当前编辑：丢弃临时修改，不保存并返回概览列表
  const handleCancelEdit = () => {
    setActiveSlot(null);
    setEditingItemId(null);
    setSelectedConfigId(null);
    setViewMode('overview');
    addToast({ message: t('advanced.returnedOverviewToast', '已返回高级配置主界面（未保存更改）'), type: 'info' });
  };

  // 删除当前正编辑的高级键配置并清除板载闪存，随后返回概览主界面
  const handleDeleteCurrentEditorItem = async () => {
    if (editingItemId) {
      await handleDeleteConfig(editingItemId);
      setEditingItemId(null);
      setSelectedConfigId(null);
      setViewMode('overview');
      return;
    }
    let bindKeyToClear = null;
    if (activeTab === 'DKS') bindKeyToClear = dksBind;
    else if (activeTab === 'MPT') bindKeyToClear = mptState.bind;
    else if (activeTab === 'MT') bindKeyToClear = mtState.bind;
    else if (activeTab === 'TGL') bindKeyToClear = tglState.bind;
    else if (activeTab === 'END') bindKeyToClear = endState.bind;
    else if (activeTab === 'SOCD') bindKeyToClear = socdState.bind1;
    else if (activeTab === 'RS') bindKeyToClear = rsState.bind1;

    if (bindKeyToClear) {
      const coord = resolveKeyHwCoords(bindKeyToClear);
      if (coord) {
        try {
          await keyboardService.clearHigherKey({ row: coord.row, col: coord.col });
          // clearHigherKey 内部已提交 HigherKey 分区，此处不再重复落盘
        } catch (e) {
          console.warn('清除硬件配置失败:', e);
        }
      }
    }
    handleCancelEdit();
  };
  const handleDeleteCurrentDks = handleDeleteCurrentEditorItem;

  // 获取当前正在编辑的高级按键键名（用于工作台胶囊徽标 [ S ]）
  const getCurrentKeyLabel = () => {
    const defaultPlaceholder = t('advanced.toBeSelected', '待选');
    if (activeTab === 'DKS') return dksBind || selectedChar || defaultPlaceholder;
    if (activeTab === 'MPT') return mptState.bind || selectedChar || defaultPlaceholder;
    if (activeTab === 'TGL') return tglState.bind || selectedChar || defaultPlaceholder;
    if (activeTab === 'MT') return mtState.bind || selectedChar || defaultPlaceholder;
    if (activeTab === 'END') return endState.bind || selectedChar || defaultPlaceholder;
    if (activeTab === 'RS') {
      if (rsState.bind1 && rsState.bind2) return `${rsState.bind1}/${rsState.bind2}`;
      return rsState.bind1 || rsState.bind2 || selectedChar || defaultPlaceholder;
    }
    if (activeTab === 'SOCD') {
      if (socdState.bind1 && socdState.bind2) return `${socdState.bind1}/${socdState.bind2}`;
      return socdState.bind1 || socdState.bind2 || selectedChar || defaultPlaceholder;
    }
    return selectedChar || activeTab;
  };

  // 保存当前模式配置
  const handleSaveCurrentConfig = () => {
    let newItem = null;
    if (activeTab === 'SOCD') {
      if (!socdState.bind1 || !socdState.bind2) {
        addToast({ message: t('advanced.selectTwoSocdKeysToast', '请完整选择两个互锁绑定的按键（例如 A 和 D）'), type: 'warning' });
        return;
      }
      if (socdState.bind1 === socdState.bind2) {
        addToast({ message: t('advanced.bindKeysCannotSameToast', '绑定按键1 与 绑定按键2 不能为同一按键'), type: 'warning' });
        return;
      }
      const b1 = socdState.bind1;
      const b2 = socdState.bind2;
      newItem = {
        id: `socd-${b1}-${b2}`,
        type: 'SOCD',
        name: `${t('advanced.tabs.SOCD.name', '设定优先 (SOCD)')} (${b1} / ${b2})`,
        keys: [b1, b2],
        desc: `${t(`advanced.socdModes.${socdState.mode}.title`, ['最后输入优先级', '绝对优先级(按键1)', '绝对优先级(按键2)', '中立相抵消'][socdState.mode] || '后输入优先')} · ${socdState.delay || 0}ms`,
        data: { ...socdState, bind1: b1, bind2: b2, triggerA: b1, triggerB: b2 }
      };
      const kc1 = resolveSocdKeycode(b1) || getKeyCode(b1);
      const kc2 = resolveSocdKeycode(b2) || getKeyCode(b2);
      const normA = normalizeSocdKeyId(b1) || b1;
      const normB = normalizeSocdKeyId(b2) || b2;
      if (typeof onSocdKeysChange === 'function') {
        onSocdKeysChange({
          keyA: normA,
          keyB: normB,
          mode: socdState.mode,
          delay: socdState.delay,
          kcs: [kc1, kc2],
        });
      } else {
        const c1 = resolveKeyHwCoords(normA) || resolveKeyHwCoords(b1);
        const c2 = resolveKeyHwCoords(normB) || resolveKeyHwCoords(b2);
        if (c1 && c2) {
          keyboardService.setSocdBinding({
            row: c1.row,
            col: c1.col,
            row2: c2.row,
            col2: c2.col,
            kcs: [kc1, kc2],
            mode: socdState.mode,
            delay: socdState.delay
          }).catch(() => {});
        }
      }
    } else if (activeTab === 'RS') {
      if (!rsState.bind1 || !rsState.bind2) {
        addToast({ message: t('advanced.selectTwoRsKeysToast', '请完整选择两个互锁绑定的按键（例如 S 和 W）'), type: 'warning' });
        return;
      }
      if (rsState.bind1 === rsState.bind2) {
        addToast({ message: t('advanced.bindKeysCannotSameToast', '绑定按键1 与 绑定按键2 不能为同一按键'), type: 'warning' });
        return;
      }
      const b1 = rsState.bind1;
      const b2 = rsState.bind2;
      newItem = {
        id: `rs-${b1}-${b2}`,
        type: 'RS',
        name: `${t('advanced.tabs.RS.name', '迅洁 (RS)')} (${b1} / ${b2})`,
        keys: [b1, b2],
        desc: `${t(`advanced.rsModes.${rsState.mode || 0}.title`, ['相对运动急停', '绝对急停(按键1)', '绝对急停(按键2)'][rsState.mode] || '相对运动急停')} · ${rsState.delay || 0}ms`,
        data: { ...rsState, bind1: b1, bind2: b2, triggerA: b1, triggerB: b2 }
      };
      const c1 = resolveKeyHwCoords(b1);
      const c2 = resolveKeyHwCoords(b2);
      if (c1 && c2) {
        const kc1 = getKeyCode(b1);
        const kc2 = getKeyCode(b2);
        keyboardService.setRsBinding({
          row: c1.row,
          col: c1.col,
          row2: c2.row,
          col2: c2.col,
          kcs: [kc1, kc2],
          delay: rsState.delay
        }).catch(() => {});
      }
    } else if (activeTab === 'DKS') {
      if (!dksBind) {
        addToast({ message: t('advanced.bindDksKeyFirstToast', '请先绑定一个按键 (点击上方键盘按键或左上角绑定槽位)'), type: 'warning' });
        setActiveSlot('dks_bind');
        return;
      }
      const activeKeys = dksRows.map(r => r.key).filter(Boolean);
      if (activeKeys.length === 0) {
        addToast({ message: t('advanced.assignOneDksActionToast', '请至少为一个 DKS 动作分配按键'), type: 'warning' });
        return;
      }
      newItem = {
        id: `dks-${dksBind}`,
        type: 'DKS',
        name: `${t('advanced.tabs.DKS.name', '动态键程 (DKS)')} (${dksBind})`,
        keys: [dksBind],
        desc: `[${dksBind}] · ${dksTravelState.shallow.toFixed(2)} / ${dksTravelState.deep.toFixed(2)}mm`,
        data: {
          bind: dksBind,
          shallow: dksTravelState.shallow,
          deep: dksTravelState.deep,
          rows: [...dksRows]
        }
      };

      // 实时向硬件板载写入 DKS
      const coord = resolveKeyHwCoords(dksBind);
      if (coord) {
        const kcs = dksRows.map(r => getKeyCode(r.key));
        const trps = dksRows.map(r => encodeDksTrps(r.nodes));
        const dbs = [Number(dksTravelState.shallow || 1.4), Number(dksTravelState.deep || 3.0)];
        keyboardService.setDksBinding({
          row: coord.row,
          col: coord.col,
          kcs,
          trps,
          dbs
        }).then((ok) => {
          if (ok) {
            addToast({
              message: t('advanced.dksWrittenHwToast', 'DKS 已成功写入物理键盘 [{key}] (行{row}, 列{col})')
                .replace('{key}', dksBind)
                .replace('{row}', coord.row)
                .replace('{col}', coord.col),
              type: 'success',
            });
          }
        }).catch(err => {
          console.warn('写入 DKS 失败:', err);
        });
      } else {
        console.warn('未能识别按键电气行列坐标:', dksBind);
      }
    } else if (activeTab === 'MT') {
      if (!mtState.bind) {
        addToast({ message: t('advanced.selectBoundKeyWarning', '请选择绑定按键'), type: 'warning' });
        return;
      }
      newItem = {
        id: `mt-${mtState.bind}`,
        type: 'MT',
        name: t('advanced.tabs.MT.name', '双效点击 (MT)'),
        keys: [mtState.bind],
        desc: `${t('advanced.tapTrigger', '短按')}[${mtState.tapKey}] ${t('advanced.holdTrigger', '长按')}[${mtState.holdKey}] (${mtState.threshold}ms)`,
        data: { ...mtState }
      };
      const coord = resolveKeyHwCoords(mtState.bind);
      if (coord) {
        const tapKc = getKeyCode(mtState.tapKey || mtState.bind);
        const holdKc = getKeyCode(mtState.holdKey || mtState.bind);
        keyboardService.setMtBinding({
          row: coord.row,
          col: coord.col,
          kcs: [tapKc, holdKc],
          time: mtState.threshold
        }).catch(() => {});
      }
    } else if (activeTab === 'TGL') {
      if (!tglState.bind) {
        addToast({ message: t('advanced.selectBoundKeyWarning', '请选择绑定按键'), type: 'warning' });
        return;
      }
      newItem = {
        id: `tgl-${tglState.bind}`,
        type: 'TGL',
        name: t('advanced.tabs.TGL.name', '火力全开 (TGL)'),
        keys: [tglState.bind],
        desc: `${t('advanced.continuousLockTrigger', '状态切换锁定')} [${tglState.triggerKey}]`,
        data: { ...tglState }
      };
      const coord = resolveKeyHwCoords(tglState.bind);
      if (coord) {
        const kc = getKeyCode(tglState.triggerKey || tglState.bind);
        keyboardService.setTglBind({
          row: coord.row,
          col: coord.col,
          kc
        }).catch(() => {});
      }
    } else if (activeTab === 'END') {
      if (!endState.bind) {
        addToast({ message: t('advanced.selectBoundKeyWarning', '请选择绑定按键'), type: 'warning' });
        return;
      }
      newItem = {
        id: `end-${endState.bind}`,
        type: 'END',
        name: t('advanced.tabs.END.name', '松开触发 (END)'),
        keys: [endState.bind],
        desc: `${t('advanced.pressTrigger', '按下')}[${endState.downKey}] ${t('advanced.releaseTrigger', '松开')}[${endState.upKey}]`,
        data: { ...endState }
      };
      const coord = resolveKeyHwCoords(endState.bind);
      if (coord) {
        const downKc = getKeyCode(endState.downKey || endState.bind);
        const upKc = getKeyCode(endState.upKey || endState.bind);
        keyboardService.setEndBinding({
          row: coord.row,
          col: coord.col,
          kcs: [downKc, upKc],
          delay: endState.delay
        }).catch(() => {});
      }
    } else if (activeTab === 'MPT') {
      if (!mptState.bind) {
        addToast({ message: t('advanced.selectBoundKeyWarningMPT', '请选择绑定按键 (点击上方键盘按键或槽位)'), type: 'warning' });
        return;
      }
      const d0 = Number(mptState.stages?.[0]?.depth ?? 0);
      const d1 = Number(mptState.stages?.[1]?.depth ?? 0);
      const d2 = Number(mptState.stages?.[2]?.depth ?? 0);
      if (!(d0 < d1 && d1 < d2)) {
        addToast({ message: t('advanced.depthMustIncreaseWarning', '三个深度值必须递增，每个值必须比前一个值大'), type: 'warning' });
        return;
      }
      if (mptState.stages?.some(s => !s.key)) {
        addToast({ message: t('advanced.assignAllStagesWarning', '请为所有三个阶段分配触发按键'), type: 'warning' });
        return;
      }
      newItem = {
        id: `mpt-${mptState.bind}`,
        type: 'MPT',
        name: t('advanced.tabs.MPT.name', '多段触发 (MPT)'),
        keys: [mptState.bind],
        desc: `[${d0}mm / ${d1}mm / ${d2}mm]`,
        data: { ...mptState }
      };
      const coord = resolveKeyHwCoords(mptState.bind);
      if (coord) {
        const kcs = mptState.stages.map(s => getKeyCode(s.key));
        const dbs = mptState.stages.map(s => s.depth);
        keyboardService.setMptBinding({
          row: coord.row,
          col: coord.col,
          kcs,
          dbs
        }).catch(() => {});
      }
    }

    if (newItem) {
      // 若是编辑已有项且修改了绑定的按键，清理旧按键的硬件板载配置
      if (editingItemId) {
        const originalItem = configuredList.find(it => it.id === editingItemId);
        if (originalItem && Array.isArray(originalItem.keys)) {
          const keysToClear = originalItem.keys.filter(k => !newItem.keys.includes(k));
          for (const k of keysToClear) {
            const coord = resolveKeyHwCoords(k);
            if (coord) {
              keyboardService.clearHigherKey({ row: coord.row, col: coord.col }).catch(() => {});
            }
          }
        }
      }

      setConfiguredList(prev => {
        const filtered = prev.filter(it => it.id !== (editingItemId || newItem.id) && !it.keys.some(k => newItem.keys.includes(k)));
        const next = [newItem, ...filtered].slice(0, 20);
        try {
          const storageKey = `sparklink_configured_higher_keys_${deviceScopeKey}`;
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch (e) {}
        onConfiguredKeysChange?.(next);
        return next;
      });
      setEditingItemId(null);
      setSelectedConfigId(null);
      addToast({ message: t('advanced.savedConfigToast', { name: newItem.name }), type: 'success' });
      setViewMode('overview');
    }
  };

  // 删除某条配置
  const handleDeleteConfig = async (id) => {
    const item = configuredList.find(it => it.id === id);
    if (item && item.type === 'SOCD') {
      onSocdKeysChange?.({ keyA: null, keyB: null, silent: true });
      try {
        localStorage.removeItem(`sparklink_socd_keys_${deviceScopeKey}`);
      } catch (e) {}
    }
    if (item && Array.isArray(item.keys)) {
      for (const k of item.keys) {
        const coord = resolveKeyHwCoords(k);
        if (coord) {
          try {
            // clearHigherKey 内部已逐个提交闪存，循环结束后无需再整体落盘一次
            await keyboardService.clearHigherKey({ row: coord.row, col: coord.col });
          } catch (e) {}
        }
      }
    }
    setConfiguredList(prev => {
      const next = prev.filter(it => it.id !== id);
      try {
        const storageKey = `sparklink_configured_higher_keys_${deviceScopeKey}`;
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch (e) {}
      onConfiguredKeysChange?.(next);
      return next;
    });
    addToast({ message: t('advanced.deletedConfigToast', '已删除该高级键配置并同步键盘'), type: 'info' });
  };

  // 清空全部
  const handleClearAll = async () => {
    for (const item of configuredList) {
      if (Array.isArray(item.keys)) {
        for (const k of item.keys) {
          const coord = resolveKeyHwCoords(k);
          if (coord) {
            try {
              // clearHigherKey 内部已提交闪存，全部清空后不再补写一次
              await keyboardService.clearHigherKey({ row: coord.row, col: coord.col });
            } catch (e) {}
          }
        }
      }
    }
    onSocdKeysChange?.({ keyA: null, keyB: null, silent: true });
    try {
      localStorage.removeItem(`sparklink_socd_keys_${deviceScopeKey}`);
    } catch (e) {}
    setConfiguredList([]);
    try {
      const storageKey = `sparklink_configured_higher_keys_${deviceScopeKey}`;
      localStorage.removeItem(storageKey);
    } catch (e) {}
    onConfiguredKeysChange?.([]);
    addToast({ message: t('advanced.clearedConfigToast', '已清空当前设备的高级键配置并同步键盘'), type: 'info' });
  };

  // 恢复出厂默认（清空高级键）
  const handleRestoreDefaults = () => {
    onSocdKeysChange?.({ keyA: null, keyB: null, silent: true });
    try {
      localStorage.removeItem(`sparklink_socd_keys_${deviceScopeKey}`);
    } catch (e) {}
    setConfiguredList([]);
    try {
      const storageKey = `sparklink_configured_higher_keys_${deviceScopeKey}`;
      localStorage.removeItem(storageKey);
    } catch (e) {}
    onConfiguredKeysChange?.([]);
    addToast({ message: t('advanced.restoredDefaultToast', '已恢复出厂默认（清空当前设备的高级键配置）'), type: 'info' });
  };

  // -------------------------------------------------------------
  // DKS 四段行程拖拽交互算法
  // -------------------------------------------------------------
  const [dksDrag, setDksDrag] = useState({
    isDown: false,
    hasMoved: false,
    rowIndex: -1,
    startCol: -1,
    currentCol: -1,
    paintMode: true,
    snapshot: []
  });

  const getColFromClientX = (clientX, rect) => {
    const padding = 36;
    const effectiveWidth = rect.width - padding * 2;
    let ratio = (clientX - (rect.left + padding)) / effectiveWidth;
    ratio = Math.max(0, Math.min(1, ratio));
    return Math.round(ratio * 6);
  };

  const handleTrackMouseDown = (e, rIdx) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const startCol = getColFromClientX(e.clientX, rect);
    const snapshot = [...dksRows[rIdx].nodes];

    setDksDrag({
      isDown: true,
      hasMoved: false,
      rowIndex: rIdx,
      trackRect: rect,
      startCol: startCol,
      currentCol: startCol,
      paintMode: !snapshot[startCol],
      snapshot: snapshot
    });
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!dksDrag.isDown) return;
      const targetCol = getColFromClientX(e.clientX, dksDrag.trackRect);
      let nextDrag = { ...dksDrag };
      if (targetCol !== dksDrag.currentCol) {
        nextDrag.hasMoved = true;
        nextDrag.currentCol = targetCol;
      }
      if (nextDrag.hasMoved) {
        const nextNodes = [...dksDrag.snapshot];
        const minC = Math.min(dksDrag.startCol, nextDrag.currentCol);
        const maxC = Math.max(dksDrag.startCol, nextDrag.currentCol);
        for (let i = minC; i <= maxC; i++) {
          nextNodes[i] = dksDrag.paintMode;
        }
        setDksRows(prev => {
          const next = [...prev];
          next[dksDrag.rowIndex] = { ...next[dksDrag.rowIndex], nodes: nextNodes };
          return next;
        });
      }
      setDksDrag(nextDrag);
    };

    const handleMouseUp = () => {
      if (!dksDrag.isDown) return;
      const rIdx = dksDrag.rowIndex;
      const col = dksDrag.startCol;
      const nodes = [...dksRows[rIdx].nodes];

      if (!dksDrag.hasMoved) {
        nodes[col] = !dksDrag.snapshot[col];
        if (col % 2 === 1 && nodes[col]) {
          nodes[col - 1] = true;
          nodes[col + 1] = true;
        } else if (col % 2 === 0 && !nodes[col]) {
          if (col - 1 >= 0) nodes[col - 1] = false;
          if (col + 1 <= 6) nodes[col + 1] = false;
        }
      } else if (dksDrag.paintMode) {
        let minC = Math.min(dksDrag.startCol, dksDrag.currentCol);
        let maxC = Math.max(dksDrag.startCol, dksDrag.currentCol);
        if (minC % 2 === 1 && nodes[minC]) nodes[minC - 1] = true;
        if (maxC % 2 === 1 && nodes[maxC]) nodes[maxC + 1] = true;
      }

      // 清理孤立方块
      [1, 3, 5].forEach(b => {
        if (!nodes[b - 1] || !nodes[b + 1]) nodes[b] = false;
      });

      setDksRows(prev => {
        const next = [...prev];
        next[rIdx] = { ...next[rIdx], nodes };
        return next;
      });

      setDksDrag({
        isDown: false,
        hasMoved: false,
        rowIndex: -1,
        startCol: -1,
        currentCol: -1,
        paintMode: true,
        snapshot: []
      });
    };

    if (dksDrag.isDown) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dksDrag]);

  // 行程标尺弹窗高性能拖拽引擎 (Pointer Capture + 0ms DOM 直驱 + rAF 合帧同步)
  const dksTrackRef = useRef(null);
  const dksFillRef = useRef(null);
  const dksShallowThumbRef = useRef(null);
  const dksDeepThumbRef = useRef(null);
  const dksTravelLatestRef = useRef(dksTravelState);
  dksTravelLatestRef.current = dksTravelState;
  const dksDragSessionRef = useRef({
    active: false,
    target: 'shallow',
    pointerId: null,
    top: 0,
    height: 240,
    rafId: null,
    pendingState: null,
  });

  const applyDksRulerVisual = useCallback((shallowMm, deepMm) => {
    const topPct = ((Math.max(0.1, Math.min(3.3, shallowMm)) - 0.1) / 3.2) * 100;
    const botPct = ((Math.max(0.1, Math.min(3.3, deepMm)) - 0.1) / 3.2) * 100;
    if (dksShallowThumbRef.current) {
      dksShallowThumbRef.current.style.top = `${topPct}%`;
    }
    if (dksDeepThumbRef.current) {
      dksDeepThumbRef.current.style.top = `${botPct}%`;
    }
    if (dksFillRef.current) {
      dksFillRef.current.style.top = `${topPct}%`;
      dksFillRef.current.style.height = `${Math.max(0, botPct - topPct)}%`;
    }
  }, []);

  const computeClampedDksTravel = useCallback((clientY, top, height, target, baseState) => {
    const safeH = height > 0 ? height : 240;
    const ratio = Math.max(0, Math.min(1, (clientY - top) / safeH));
    const rawMm = Math.round((0.1 + ratio * 3.2) * 100) / 100;
    if (target === 'shallow') {
      const nextShallow = Math.min(Math.max(0.10, rawMm), +(baseState.deep - 0.10).toFixed(2));
      return { ...baseState, shallow: nextShallow, focusGroup: 'shallow' };
    }
    const nextDeep = Math.max(Math.min(3.30, rawMm), +(baseState.shallow + 0.10).toFixed(2));
    return { ...baseState, deep: nextDeep, focusGroup: 'deep' };
  }, []);

  const flushDksRulerDragState = useCallback(() => {
    const session = dksDragSessionRef.current;
    if (session.rafId !== null) {
      cancelAnimationFrame(session.rafId);
      session.rafId = null;
    }
    const next = session.pendingState;
    session.pendingState = null;
    if (!next) return;
    setDksTravelState((prev) => {
      if (
        prev.shallow === next.shallow &&
        prev.deep === next.deep &&
        prev.focusGroup === next.focusGroup
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const handleDksRulerPointerMove = useCallback((e) => {
    const session = dksDragSessionRef.current;
    if (!session.active) return;
    if (session.pointerId !== null && e.pointerId !== undefined && e.pointerId !== session.pointerId) {
      return;
    }
    const base = dksTravelLatestRef.current;
    const next = computeClampedDksTravel(e.clientY, session.top, session.height, session.target, base);
    if (
      next.shallow === base.shallow &&
      next.deep === base.deep &&
      next.focusGroup === base.focusGroup
    ) {
      return;
    }
    dksTravelLatestRef.current = next;
    // 0ms direct DOM tracking: cursor stays pixel-locked even on 1000-8000Hz gaming mice
    applyDksRulerVisual(next.shallow, next.deep);
    session.pendingState = next;
    if (session.rafId === null) {
      session.rafId = requestAnimationFrame(flushDksRulerDragState);
    }
  }, [applyDksRulerVisual, computeClampedDksTravel, flushDksRulerDragState]);

  const endDksRulerDrag = useCallback((e) => {
    const session = dksDragSessionRef.current;
    if (!session.active) return;
    if (session.pointerId !== null && e?.pointerId !== undefined && e.pointerId !== session.pointerId) {
      return;
    }
    session.active = false;
    const capturedId = session.pointerId;
    session.pointerId = null;
    if (capturedId !== null && dksTrackRef.current?.hasPointerCapture?.(capturedId)) {
      try {
        dksTrackRef.current.releasePointerCapture(capturedId);
      } catch {}
    }
    flushDksRulerDragState();
    window.removeEventListener('pointermove', handleDksRulerPointerMove);
    window.removeEventListener('pointerup', endDksRulerDrag);
    window.removeEventListener('pointercancel', endDksRulerDrag);
  }, [flushDksRulerDragState, handleDksRulerPointerMove]);

  const startDksRulerDrag = useCallback((e, forcedTarget = null) => {
    const trackEl = dksTrackRef.current;
    if (!trackEl) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const rect = trackEl.getBoundingClientRect();
    const base = dksTravelLatestRef.current;
    const safeH = rect.height > 0 ? rect.height : 240;
    const clickMm = 0.1 + Math.max(0, Math.min(1, (e.clientY - rect.top) / safeH)) * 3.2;
    const target = forcedTarget || (Math.abs(clickMm - base.shallow) <= Math.abs(clickMm - base.deep) ? 'shallow' : 'deep');

    const session = dksDragSessionRef.current;
    session.active = true;
    session.target = target;
    session.pointerId = e.pointerId ?? null;
    session.top = rect.top;
    session.height = safeH;
    session.pendingState = null;

    if (e.pointerId !== undefined && trackEl.setPointerCapture) {
      try {
        trackEl.setPointerCapture(e.pointerId);
      } catch {}
    }

    // Immediate response on track press / thumb grab (zero wait for first move)
    const next = computeClampedDksTravel(e.clientY, rect.top, safeH, target, base);
    dksTravelLatestRef.current = next;
    applyDksRulerVisual(next.shallow, next.deep);
    setDksTravelState((prev) =>
      prev.shallow === next.shallow && prev.deep === next.deep && prev.focusGroup === next.focusGroup
        ? prev
        : next
    );

    window.addEventListener('pointermove', handleDksRulerPointerMove, { passive: true });
    window.addEventListener('pointerup', endDksRulerDrag);
    window.addEventListener('pointercancel', endDksRulerDrag);
  }, [applyDksRulerVisual, computeClampedDksTravel, endDksRulerDrag, handleDksRulerPointerMove]);

  useEffect(() => {
    return () => {
      const session = dksDragSessionRef.current;
      if (session.rafId !== null) {
        cancelAnimationFrame(session.rafId);
        session.rafId = null;
      }
      session.active = false;
      window.removeEventListener('pointermove', handleDksRulerPointerMove);
      window.removeEventListener('pointerup', endDksRulerDrag);
      window.removeEventListener('pointercancel', endDksRulerDrag);
    };
  }, [endDksRulerDrag, handleDksRulerPointerMove]);

  // 渲染槽位 Slot (普通尺寸)
  const renderSlot = (slotId, currentLabel, placeholder = t('advanced.assign', '分配')) => {
    const isActive = activeSlot === slotId;
    return (
      <button
        type="button"
        data-slot-id={slotId}
        onClick={() => setActiveSlot(isActive ? null : slotId)}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          e.preventDefault();
          const ch = e.dataTransfer.getData('text/plain');
          if (ch) {
            assignKeyToActiveSlot(ch, slotId);
            addToast({ message: t('advanced.assignedKeyToSlotToast', { ch }), type: 'info' });
          }
        }}
        className={`w-12 h-12 rounded-[var(--radius-subcard)] flex items-center justify-center font-mono font-semibold text-sm transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer relative select-none shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
          isActive
            ? 'border border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/25 bg-[var(--accent-soft)] text-[var(--accent-color)]'
            : currentLabel
            ? 'border border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:border-[var(--accent-color)]'
            : 'border border-dashed border-[var(--border-hairline)] hover:border-[var(--accent-color)] bg-[var(--surface-elevated)] text-[var(--text-muted)]'
        }`}
        title={t('advanced.clickOrDragKeyHint', '点击后在下方按键库或上方键盘选键，也可直接从上方键盘拖拽')}
      >
        {currentLabel || <span className="text-xs font-normal text-[var(--text-muted)]">{placeholder}</span>}
      </button>
    );
  };

  // 获取当前编辑模式下的绑定按键文本
  const getCurrentBindKey = () => {
    if (activeTab === 'DKS') return dksBind;
    if (activeTab === 'MPT') return mptState?.bind || '';
    if (activeTab === 'MT') return mtState?.bind || '';
    if (activeTab === 'TGL') return tglState?.bind || '';
    if (activeTab === 'END') return endState?.bind || '';
    if (activeTab === 'SOCD') return [socdState?.bind1, socdState?.bind2].filter(Boolean).join(' + ');
    if (activeTab === 'RS') return [rsState?.bind1, rsState?.bind2].filter(Boolean).join(' + ');
    return '';
  };

  // 渲染标准化按键槽位 (支持正方形与矩形圆角风格，统一样式与交互反馈)
  const renderKeySlot = (slotId, keyVal, placeholder = '+', widthClass = 'w-9', heightClass = 'h-9', roundedClass = 'rounded-[var(--radius-control)]', isSquare = true) => {
    const isActive = activeSlot === slotId;
    return (
      <div
        data-slot-id={slotId}
        onClick={() => setActiveSlot(isActive ? null : slotId)}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
        onDrop={(e) => {
          e.preventDefault();
          const ch = e.dataTransfer.getData('text/plain');
          if (ch) {
            assignKeyToActiveSlot(ch, slotId);
            addToast({ message: t('advanced.filledKeyToSlotToast', { ch }), type: 'info' });
          }
        }}
        className={`${widthClass} ${heightClass} ${roundedClass} ${isSquare ? 'aspect-square' : ''} af-press af-lg-subcard flex items-center justify-center font-semibold text-xs cursor-pointer transition-[background-color,border-color,color,box-shadow,transform] duration-150 select-none shrink-0 shadow-2xs ${
          isActive
            ? 'border border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/25 shadow-xs'
            : keyVal
            ? 'border border-solid border-[var(--accent-color)]/65 text-[var(--accent-color)] bg-[var(--accent-soft)] text-sm hover:border-[var(--accent-color)]'
            : 'border border-dashed border-[var(--border-hairline)] bg-[var(--surface-glass-card)] text-[var(--text-muted)] hover:border-[var(--accent-color)]/60 hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)]/70'
        }`}
        title={t('advanced.clickOrDragKeyHint2', '点击后在右侧字符库或上方键盘分配按键，或直接从上方键盘拖拽')}
      >
        {keyVal ? (
          renderKeycapLabel(keyVal)
        ) : placeholder === '' ? null : placeholder === '+' ? (
          <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
        ) : (
          <span className="text-xs text-[var(--text-muted)]">{placeholder}</span>
        )}
      </div>
    );
  };

  // 渲染双按键绑定卡片组 (正方形圆角卡片 + 状态指示圈 + 正方形按键槽)
  const renderDualBindingCards = (slot1Id, key1Val, label1, slot2Id, key2Val, label2) => {
    const cards = [
      { slotId: slot1Id, keyVal: key1Val, label: label1 },
      { slotId: slot2Id, keyVal: key2Val, label: label2 }
    ];
    return (
      <div className="flex items-center justify-center gap-5">
        {cards.map(({ slotId, keyVal, label }) => {
          const isActive = activeSlot === slotId;
          return (
            <div
              key={slotId}
              data-slot-id={slotId}
              onClick={() => setActiveSlot(isActive ? null : slotId)}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
              onDrop={(e) => {
                e.preventDefault();
                const ch = e.dataTransfer.getData('text/plain');
                if (ch) {
                  assignKeyToActiveSlot(ch, slotId);
                  addToast({ message: t('advanced.filledKeyToTargetToast', { ch, label }), type: 'info' });
                }
              }}
              className={`af-press af-lg-subcard w-[96px] h-[96px] rounded-[var(--radius-card)] p-2 flex flex-col items-center justify-between cursor-pointer transition-[background-color,border-color,box-shadow,transform] duration-150 select-none shadow-2xs ${
                isActive
                  ? 'border border-dashed border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25 shadow-xs'
                  : keyVal
                  ? 'border border-[var(--accent-color)]/55 bg-[var(--accent-soft)]/45 hover:border-[var(--accent-color)]'
                  : 'border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 hover:border-[var(--accent-color)]/60 hover:bg-[var(--accent-soft)]/35'
              }`}
            >
              {/* 右上角状态单选圈 */}
              <div className="w-full flex justify-end">
                <div className={`w-3 h-3 rounded-full border flex items-center justify-center transition-colors ${
                  isActive
                    ? 'border-[var(--accent-color)] bg-[var(--accent-color)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                }`}>
                  {isActive && <div className="w-1 h-1 rounded-full bg-[var(--accent-text)]" />}
                </div>
              </div>

              {/* 中间正方形按键槽 */}
              <div className={`w-9 h-9 rounded-[var(--radius-control)] aspect-square flex items-center justify-center font-semibold text-xs transition-colors shadow-2xs ${
                keyVal
                  ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                  : isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-color)]'
                  : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
              }`}>
                {keyVal ? renderKeycapLabel(keyVal) : <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />}
              </div>

              {/* 底部标注 */}
              <span className={`text-[10.5px] font-semibold truncate max-w-full ${
                isActive ? 'text-[var(--accent-color)]' : 'text-[var(--text-secondary)]'
              }`}>
                {keyVal ? `${label}: ${keyVal}` : `${t('advanced.pleaseSelect', '请选择')}${label}`}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  // 渲染单个主绑定按键卡片 (虚线圆角卡片 + 状态指示圈 + 居中按键槽 + 底部说明)
  const renderSingleBindingCard = (slotId, keyVal, defaultLabel = t('advanced.selectKey', '请选择按键')) => {
    const isActive = activeSlot === slotId;
    return (
      <div
        data-slot-id={slotId}
        onClick={() => setActiveSlot(isActive ? null : slotId)}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
        onDrop={(e) => {
          e.preventDefault();
          const ch = e.dataTransfer.getData('text/plain');
          if (ch) {
            assignKeyToActiveSlot(ch, slotId);
            addToast({ message: t('advanced.setAsMainBoundToast', { ch }), type: 'info' });
          }
        }}
        className={`af-press af-lg-subcard w-[104px] h-[104px] rounded-[var(--radius-card)] p-2.5 flex flex-col items-center justify-between cursor-pointer transition-[background-color,border-color,box-shadow,transform] duration-150 select-none shadow-2xs ${
          isActive
            ? 'border border-dashed border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25 shadow-xs'
            : keyVal
            ? 'border border-dashed border-[var(--accent-color)]/60 bg-[var(--accent-soft)]/50 hover:border-[var(--accent-color)]'
            : 'border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 hover:border-[var(--accent-color)]/60 hover:bg-[var(--accent-soft)]/35'
        }`}
      >
        {/* 右上角状态单选圈 */}
        <div className="w-full flex justify-end">
          <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
            isActive || keyVal
              ? 'border-[var(--accent-color)] bg-[var(--accent-color)]'
              : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
          }`}>
            {(isActive || keyVal) && <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-text)]" />}
          </div>
        </div>

        {/* 中间正方形按键槽 */}
        <div className={`w-10 h-10 rounded-[var(--radius-control)] aspect-square flex items-center justify-center font-semibold text-sm transition-colors shadow-2xs ${
          keyVal
            ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
            : isActive
            ? 'bg-[var(--accent-soft)] text-[var(--accent-color)]'
            : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
        }`}>
          {keyVal ? renderKeycapLabel(keyVal) : <Plus className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.75} />}
        </div>

        {/* 底部标注 */}
        <span className={`text-[11px] font-semibold truncate max-w-full leading-none ${
          isActive
            ? 'text-[var(--accent-color)]'
            : keyVal
            ? 'text-[var(--text-primary)]'
            : 'text-[var(--text-muted)]'
        }`}>
          {keyVal ? `${t('advanced.selectedPrefix', '已选: ')}${keyVal}` : defaultLabel}
        </span>
      </div>
    );
  };

  // -------------------------------------------------------------
  // 视图渲染
  // -------------------------------------------------------------
  return (
    <div className={`panel-operation af-lg-panel af-squircle panel-operation-bottom flex flex-col w-full select-none gap-2 relative ${viewMode === 'editor' ? '!p-2.5' : ''}`}>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 模式一：图三 1:1 官方主界面概览模式 */}
      {/* ─────────────────────────────────────────────────────────── */}
      {viewMode === 'overview' ? (
        <div
          className={
            isLg3
              ? 'flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_auto_minmax(0,4fr)_auto_minmax(0,3fr)] gap-4 h-full overflow-hidden'
              : 'flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full overflow-hidden'
          }
        >
          
          {/* ◄ 1. 左栏：选择高级功能配置 (占 5 列) ► */}
          <div
            {...lg3InsetProps}
            className={
              isLg3
                ? 'lg3-inset-card py-2 px-1 flex flex-col justify-between overflow-hidden h-full'
                : 'af-lg-card af-squircle lg:col-span-5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-in-panel-12)] p-3 flex flex-col justify-between shadow-xs overflow-hidden h-full'
            }
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className={`flex items-center justify-between pb-2 ${isLg3 ? 'mb-1.5' : 'mb-2 border-b border-[var(--border-hairline)]'} shrink-0`}>
                <h3 className="text-[13px] font-semibold text-[var(--text-primary)] tracking-wide">
                  {t('advanced.chooseConfig', '选择高级功能配置')}
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {t('advanced.clickForQuickConfig', '点击进入单页快速配置')}
                </span>
              </div>
              {isLg3 && <HairlineDivider inset={false} className="mb-2" />}

              {/* 7 大功能卡片紧凑同心网格：四周留足呼吸垫片，防止第一行悬浮上浮时顶边被滚动容器削平 */}
              <div className="grid grid-cols-2 gap-1.5 content-start overflow-y-auto custom-scrollbar flex-1 min-h-0 pt-1 pb-1.5 px-1 -mx-1">
                {localizedTabs.map((item) => {
                  const IconComp = ADVANCED_MODE_ICONS[item.id] || Zap;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-mode-id={item.id}
                      onMouseEnter={(e) => handleHoverPrincipleStart(item.id, e.currentTarget)}
                      onMouseLeave={handleHoverPrincipleEnd}
                      onClick={() => {
                        clearPrincipleSafeGuard();
                        if (hoverPrincipleTimerRef.current) clearTimeout(hoverPrincipleTimerRef.current);
                        setHoveredPrinciple(null);
                        handleStartNewConfig(item.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'copy';
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const ch = e.dataTransfer.getData('text/plain');
                        if (ch) {
                          setEditingItemId(null);
                          setSelectedConfigId(null);
                          setSelectedChar(ch);
                          setActiveTab(item.id);
                          if (item.id === 'SOCD') {
                            setSocdState({ bind1: ch, bind2: '', triggerA: ch, triggerB: '', mode: 0, delay: 0 });
                            setActiveSlot('socd_bind2');
                          } else if (item.id === 'RS') {
                            setRsState({ bind1: ch, bind2: '', triggerA: ch, triggerB: '', delay: 0 });
                            setActiveSlot('rs_bind2');
                          } else if (item.id === 'DKS') {
                            setDksBind(ch);
                            setDksRows([
                              { key: '', nodes: [false, false, true, true, true, false, false] },
                              { key: '', nodes: [false, false, false, false, false, false, false] },
                              { key: '', nodes: [false, false, false, false, false, false, false] },
                              { key: '', nodes: [false, false, false, false, false, false, false] }
                            ]);
                            setActiveSlot(null);
                          } else if (item.id === 'MT') {
                            setMtState({ bind: ch, tapKey: ch, holdKey: ch, threshold: 200 });
                            setActiveSlot('mt_tap');
                          } else if (item.id === 'TGL') {
                            setTglState({ bind: ch, triggerKey: ch });
                            setActiveSlot(null);
                          } else if (item.id === 'END') {
                            setEndState({ bind: ch, downKey: ch, upKey: ch, delay: 0 });
                            setActiveSlot('end_up');
                          } else if (item.id === 'MPT') {
                            setMptState({
                              bind: ch,
                              stages: [
                                { key: ch, depth: 0.5 },
                                { key: '', depth: 1.0 },
                                { key: '', depth: 1.5 }
                              ]
                            });
                            setActiveSlot('mpt_bind');
                          }
                          setViewMode('editor');
                          addToast({ message: t('advanced.loadedKeyInto', { char: ch, name: item.name }), type: 'info' });
                        }
                      }}
                      className="af-hover-card af-press relative hover:z-10 px-2.5 py-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/90 hover:bg-[var(--accent-soft)]/80 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/55 flex items-center gap-2 cursor-pointer group text-left transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                    >
                      <div className="w-7 h-7 rounded-[var(--radius-control-inner,8px)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20 flex flex-col items-center justify-center font-semibold font-mono leading-none shrink-0 group-hover:bg-[var(--accent-color)] group-hover:text-[var(--accent-text)] transition-colors">
                        <span className="text-[7.5px] font-semibold tracking-tight">{item.code}</span>
                        <IconComp className="w-3 h-3 mt-0.5" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors truncate leading-snug">
                          {item.name}
                        </div>
                        <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 line-clamp-1 leading-tight">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 底栏提示 */}
            {isLg3 && <HairlineDivider inset={false} className="my-1.5" />}
            <div className={`${isLg3 ? 'pt-0.5' : 'pt-2 border-t border-[var(--border-hairline)]'} flex items-center justify-between text-[11px] text-[var(--text-secondary)] shrink-0`}>
              <span className="flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                <span>{t('advanced.footerHintText', '磁轴极速算法 · 板载硬件存储')}</span>
              </span>
              <span className="text-[10.5px] text-[var(--text-muted)] flex items-center gap-1 select-none">
                <HelpCircle className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                {t('advanced.hoverPrincipleHint', '鼠标悬浮高级键查看功能原理')}
              </span>
            </div>
          </div>

          {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="hidden lg:block my-2 shrink-0" />}

          {/* ▼ 2. 中栏：已配置列表 (占 4 列) ▼ */}
          <div
            {...lg3InsetProps}
            className={
              isLg3
                ? 'lg3-inset-card py-2 px-1 flex flex-col justify-between overflow-hidden h-full'
                : 'af-lg-card af-squircle lg:col-span-4 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-in-panel-12)] p-3 flex flex-col justify-between shadow-xs overflow-hidden h-full'
            }
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className={`flex items-center justify-between pb-2 ${isLg3 ? '' : 'border-b border-[var(--border-hairline)]'} shrink-0`}>
                <div className="flex items-center space-x-1.5">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">{t('advanced.configuredKeys', '已配置高级键')}</span>
                  <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 font-semibold">
                    {configuredList.length}/20
                  </span>
                </div>
                {configuredList.length > 0 && (
                  <div {...lg3GroupProps} className={`flex items-center ${isLg3 ? lg3GroupClass : 'space-x-2'}`}>
                    <button
                      type="button"
                      onClick={handleRestoreDefaults}
                      className="af-press text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      title={t('advanced.restoreDefault', '恢复默认')}
                    >
                      {t('advanced.restoreDefault', '恢复默认')}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="af-press text-xs text-rose-500 hover:text-rose-600 transition-colors cursor-pointer"
                      title={t('advanced.clearAll', '清空')}
                    >
                      {t('advanced.clearAll', '清空')}
                    </button>
                  </div>
                )}
              </div>
              {isLg3 && <HairlineDivider inset={false} className="mt-1.5" />}

              {/* 列表滚动容器 */}
              <div className="space-y-1.5 overflow-y-auto custom-scrollbar flex-1 min-h-0 pr-0.5 mt-2">
                {configuredList.length === 0 ? (
                  <div className="h-full min-h-[140px] flex flex-col items-center justify-center text-center text-[var(--text-muted)] space-y-1">
                    <Sliders className="w-6 h-6 opacity-40" strokeWidth={1.75} />
                    <p className="text-xs font-medium text-[var(--text-secondary)]">{t('advanced.noConfiguredKeys', '暂无配置高级键')}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{t('advanced.noConfiguredKeysDesc', '点击左侧卡片直接为按键配置高级功能')}</p>
                  </div>
                ) : (
                  configuredList.map((item) => {
                    const isSelected = selectedConfigId === item.id || (selectedChar && item.keys?.includes(selectedChar));
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedConfigId(item.id);
                          openEditForConfig(item);
                        }}
                        className={`p-2 rounded-[var(--radius-in-card-10)] border transition-colors flex items-center justify-between group cursor-pointer ${
                          isSelected
                            ? 'border-[var(--accent-color)]/65 bg-[var(--accent-soft)] ring-1 ring-[var(--accent-color)]/30'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/90 hover:border-[var(--accent-color)]/55'
                        }`}
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--accent-color)] text-[var(--accent-text)] font-mono font-semibold text-xs shrink-0 shadow-2xs">
                            {item.type}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {t(`advanced.tabs.${item.type}.name`, item.name)}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] truncate">
                              {t('advanced.keyParamLabel', '按键:')} <span className="font-mono font-semibold text-[var(--accent-color)]">{(item.keys || []).join(', ')}</span> · {item.desc}
                            </div>
                          </div>
                        </div>
                        <div {...lg3GroupProps} className={`flex items-center shrink-0 ${isLg3 ? `${lg3GroupClass} !gap-1.5` : 'space-x-1'}`}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditForConfig(item);
                            }}
                            className="af-press p-1 rounded-[6px] hover:bg-[var(--accent-soft)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer"
                            title={t('advanced.editTooltip', '修改配置')}
                          >
                            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteConfig(item.id);
                            }}
                            className="af-press p-1 rounded-[6px] hover:bg-rose-500/10 text-[var(--text-secondary)] hover:text-rose-500 transition-colors cursor-pointer"
                            title={t('advanced.deleteTooltip', '删除')}
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {isLg3 && <HairlineDivider inset={false} className="my-1.5" />}
            <div className={`${isLg3 ? 'pt-0.5' : 'pt-2 border-t border-[var(--border-hairline)]'} text-[10px] text-[var(--text-muted)] flex items-center justify-between`}>
              <span>{t('advanced.maxRules', '最大支持 20 组硬件并发规则')}</span>
              <span className="font-mono text-emerald-500 font-semibold">{t('advanced.onboardReady', '板载就绪')}</span>
            </div>
          </div>

          {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="hidden lg:block my-2 shrink-0" />}

          {/* ► 3. 右栏：实时按键测试看板 (占 3 列) ◄ */}
          <div
            {...lg3InsetProps}
            className={
              isLg3
                ? 'lg3-inset-card py-2 px-1 flex flex-col justify-between h-full overflow-hidden'
                : 'af-lg-card af-squircle lg:col-span-3 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-in-panel-12)] p-3 flex flex-col justify-between shadow-xs h-full overflow-hidden'
            }
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className={`flex items-center justify-between pb-2 ${isLg3 ? '' : 'border-b border-[var(--border-hairline)]'} shrink-0`}>
                <span className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Keyboard className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                  {t('advanced.keyTest', '按键测试')}
                </span>
                <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                  {t('advanced.physicalPressDisplay', '物理按压即显')}
                </span>
              </div>
              {isLg3 && <HairlineDivider inset={false} className="mt-1.5" />}

              {/* 实时按下展示 */}
              <div className="mt-2 shrink-0">
                <span className="text-[10.5px] text-[var(--text-muted)]">{t('advanced.currentlyPressed', '当前按下:')}</span>
                <div className="min-h-11 flex flex-wrap items-center gap-1.5 p-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/90 border border-[var(--border-hairline)] mt-1">
                  {pressedKeys.size === 0 ? (
                    <span className="text-[10.5px] text-[var(--text-muted)] font-mono">{t('advanced.waitingPress', '等待按键敲击')}</span>
                  ) : (
                    Array.from(pressedKeys).map((k) => (
                      <span key={k} className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-color)] text-[var(--accent-text)] font-mono font-semibold text-xs shadow-xs">
                        {k}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* 历史抬起轨迹 */}
              <div className="mt-2.5 flex-1 min-h-0 flex flex-col">
                <span className="text-[10.5px] text-[var(--text-muted)] shrink-0">{t('advanced.releaseTrajectory', '抬起轨迹:')}</span>
                <div className="flex flex-wrap content-start items-start gap-1.5 mt-1 overflow-y-auto custom-scrollbar p-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/85 border border-[var(--border-hairline)] flex-1">
                  {releasedKeys.length === 0 ? (
                    <span className="text-[10.5px] text-[var(--text-muted)] font-mono">{t('advanced.noHistory', '暂无历史')}</span>
                  ) : (
                    releasedKeys.map((k, i) => (
                      <span key={i} className="px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-[10.5px] text-[var(--text-secondary)] shrink-0">
                        {k}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {isLg3 && <HairlineDivider inset={false} className="my-1.5" />}
            <div className={`${isLg3 ? 'pt-0.5' : 'pt-2 border-t border-[var(--border-hairline)]'} text-[10px] text-[var(--text-muted)] text-center shrink-0`}>
              {t('advanced.antiGhostPassed', '按键物理防冲突检验通过')}
            </div>
          </div>

        </div>
      ) : (
        /* ─────────────────────────────────────────────────────────── */
        /* 模式二：单页直达编辑工作台 (所有高级键统一 1:1 专业工作台) */
        /* ─────────────────────────────────────────────────────────── */
        <div className="flex-1 bg-transparent px-1 py-0.5 flex flex-col justify-between min-h-0 overflow-hidden af-page-crossfade">
          
          {/* 核心工作区：左侧功能配置卡片 (LG3: 激活编辑工作台作为聚焦单层内嵌卡 data-lg3-focal="true") + 右侧手风琴字符库抽屉 */}
          <div className="flex items-stretch gap-3 w-full flex-1 min-h-0 overflow-hidden py-0.5">
            {/* 模块 1：左侧配置卡片 */}
            <div
              {...lg3InsetProps}
              data-lg3-focal={isLg3 ? 'true' : undefined}
              className={
                isLg3
                  ? 'lg3-inset-card lg3-focal-inset flex-1 min-w-0 px-3.5 py-2.5 flex flex-col justify-between overflow-hidden'
                  : 'af-lg-card af-squircle flex-1 min-w-0 bg-[var(--surface-glass-card)] rounded-[var(--radius-card)] border border-[var(--border-hairline)] px-3.5 py-2.5 flex flex-col justify-between shadow-xs overflow-hidden'
              }
            >
              {/* 卡片顶栏：模式名称与绑定指示 */}
              <div className={`flex items-center justify-between pb-1.5 ${isLg3 ? '' : 'border-b border-[var(--border-hairline)]'} shrink-0 mb-0.5`}>
                <div className="flex items-center gap-3">
                  <span
                    onMouseEnter={(e) => handleHoverPrincipleStart(activeTab, e.currentTarget)}
                    onMouseLeave={handleHoverPrincipleEnd}
                    className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-color)] text-[var(--accent-text)] font-mono font-semibold text-xs shadow-2xs cursor-help select-none"
                    title={t('advanced.hoverViewPrinciple', '悬停查看原理说明')}
                  >
                    {activeTab}
                  </span>
                  <span
                    onMouseEnter={(e) => handleHoverPrincipleStart(activeTab, e.currentTarget)}
                    onMouseLeave={handleHoverPrincipleEnd}
                    className="text-xs font-semibold text-[var(--text-primary)] cursor-help select-none flex items-center gap-1.5"
                  >
                    <span>{getModeInfo(activeTab)?.title || activeTab}</span>
                    <HelpCircle className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors" strokeWidth={1.75} />
                    <span className="font-normal text-[var(--text-muted)]">{editingItemId ? t('advanced.editingConfig', '（编辑配置）') : t('advanced.newConfig', '（新建配置）')}</span>
                  </span>

                  {/* 针对 DKS 显示快捷绑定槽位 */}
                  {activeTab === 'DKS' && (
                    <div className="flex items-center gap-2 pl-3 border-l border-[var(--border-hairline)]">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">{t('advanced.boundKey', '绑定按键')}</span>
                      {renderKeySlot('dks_bind', dksBind, '+', 'w-[32px]', 'h-[32px]', 'rounded-[var(--radius-keycap)]')}
                    </div>
                  )}

                  {/* 针对 MPT, TGL, MT, END, RS, SOCD 显示模式标志说明 */}
                  {['MPT', 'TGL', 'MT', 'END', 'RS', 'SOCD'].includes(activeTab) && (
                    <div className="flex items-center gap-1.5 pl-3 border-l border-[var(--border-hairline)]">
                      <span className="text-xs text-[var(--text-secondary)]">
                        {activeTab === 'MPT' && t('advanced.tabs.MPT.name', '多段触发 (MPT)')}
                        {activeTab === 'TGL' && t('advanced.tabs.TGL.name', '按键状态锁定 (TGL)')}
                        {activeTab === 'MT' && t('advanced.tabs.MT.name', '双效点击 (MT)')}
                        {activeTab === 'END' && t('advanced.tabs.END.name', '松开触发 (END)')}
                        {activeTab === 'RS' && t('advanced.tabs.RS.name', '深度优先急停 (RS)')}
                        {activeTab === 'SOCD' && t('advanced.tabs.SOCD.name', '设定优先 (SOCD)')}
                      </span>
                    </div>
                  )}
                </div>

                {activeSlot && (
                  <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] text-[11px] font-semibold">
                    <span>{t('advanced.waitingKeySelect', '正在等待按键选择')}</span>
                  </div>
                )}
              </div>
              {isLg3 && <HairlineDivider className="mb-1" />}

              {/* 卡片主体：各种高级模式专属功能设置区域 */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col justify-between py-1">

                {/* 1. DKS 动态键程 */}
                {activeTab === 'DKS' && (
                  <div className="flex-1 flex flex-col justify-between py-0 min-h-0 select-none">
                    {/* 核心工作区：分为左侧 1/3 按键配置框与右侧 2/3 滑块轨道区 */}
                    <div className="flex-1 flex gap-3 min-h-0 select-none py-1">
                      {/* 左侧 1/3 按键配置框 */}
                      <div className="af-lg-subcard w-[32%] min-w-[210px] max-w-[280px] flex flex-col justify-between bg-[var(--surface-elevated)]/70 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] p-2.5 shadow-2xs">
                        {/* 顶部表头 */}
                        <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)] shrink-0 h-[46px]">
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-3.5 bg-[var(--accent-color)] rounded-full shrink-0"></span>
                            <span className="text-xs font-semibold text-[var(--text-primary)]">{t('advanced.actionKey', '动作按键')}</span>
                          </div>
                          <span className="text-[10.5px] text-[var(--text-muted)] font-medium">{t('advanced.fourStageBinding', '4阶功能绑定')}</span>
                        </div>

                        {/* 4 动作按键配置槽位 (与右侧 4 轨道严格 1:1 垂直行对齐) */}
                        <div className="flex-1 flex flex-col justify-between py-1">
                          {dksRows.map((rawRow, rIdx) => {
                            const row = {
                              key: rawRow?.key || '',
                              nodes: Array.isArray(rawRow?.nodes) ? rawRow.nodes : [false, false, false, false, false, false, false]
                            };
                            const stageName = [t('advanced.dksStages.initialPress', '初压'), t('advanced.dksStages.deepPress', '深压'), t('advanced.dksStages.initialRelease', '初放'), t('advanced.dksStages.fullRelease', '全放')][rIdx];
                            return (
                              <div
                                key={rIdx}
                                data-dks-row={rIdx}
                                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const ch = e.dataTransfer.getData('text/plain');
                                  if (ch) {
                                    setDksRows(prev => {
                                      const next = [...prev];
                                      next[rIdx] = { ...next[rIdx], key: ch };
                                      return next;
                                    });
                                    setActiveSlot(null);
                                    addToast({ message: t('advanced.assignedActionToast', { ch, num: rIdx + 1 }), type: 'info' });
                                  }
                                }}
                                className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-[var(--radius-keycap)] hover:bg-[var(--surface-card)]/70 transition-colors h-[28px]"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-semibold text-[var(--text-primary)] font-mono tabular-nums shrink-0">
                                    {t('advanced.action', '动作')} {rIdx + 1}
                                  </span>
                                  <span className="text-[10px] text-[var(--text-muted)] font-medium truncate">
                                    {stageName}
                                  </span>
                                </div>
                                <div className="shrink-0 flex items-center">
                                  {renderKeySlot(`dks_row_${rIdx}`, row.key, '+', 'min-w-[64px] px-2', 'h-[26px]', 'rounded-[6px]', false)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 右侧 2/3 滑条轨道区 */}
                      <div className="af-lg-subcard flex-1 min-w-0 flex flex-col justify-between relative bg-[var(--surface-elevated)]/55 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] p-2.5 shadow-2xs">
                        {/* 整个轨道 + 标头工作区包装器 */}
                        <div className="relative flex-1 flex flex-col justify-between">
                          {/* 4 个分区的浅灰色竖线 */}
                          <div className="absolute inset-0 pointer-events-none z-[0]">
                            {[0, 2, 4, 6].map(cIdx => (
                              <div
                                key={cIdx}
                                style={{
                                  left: cIdx === 0 ? '36px' : cIdx === 6 ? 'calc(100% - 36px)' : `calc(36px + ${cIdx} * ((100% - 72px) / 6))`
                                }}
                                className="absolute top-[28px] bottom-1 w-[1.5px] bg-[var(--border-hairline)] -translate-x-1/2"
                              />
                            ))}
                          </div>

                          {/* 顶部阶段标注与 4 数值气泡对齐区域 */}
                          <div className="relative h-[46px] shrink-0 z-[10]">
                            {/* 顶部分组标题 1: 按键下压 */}
                            <div
                              style={{ left: 'calc(36px + 1 * ((100% - 72px) / 6))', transform: 'translateX(-50%)' }}
                              className="absolute top-0 text-center select-none pointer-events-none"
                            >
                              <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                                <span className="text-[var(--accent-color)] font-semibold">↓</span> {t('advanced.pressDown', '按键下压')}
                              </span>
                            </div>

                            {/* 顶部分组标题 2: 按键释放 */}
                            <div
                              style={{ left: 'calc(36px + 5 * ((100% - 72px) / 6))', transform: 'translateX(-50%)' }}
                              className="absolute top-0 text-center select-none pointer-events-none"
                            >
                              <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                                <span className="text-emerald-500 font-semibold">↑</span> {t('advanced.keyRelease', '按键释放')}
                              </span>
                            </div>

                            {/* Value 1: 按压起始 (Node 0) */}
                            <div
                              style={{ left: '36px', transform: 'translateX(-50%)' }}
                              className="absolute bottom-0 flex flex-col items-center group cursor-pointer"
                              onClick={() => {
                                setDksTravelState(p => ({ ...p, focusGroup: 'shallow' }));
                                setShowDksTravelModal(true);
                              }}
                              title={t('advanced.clickToEditShallow', '点击修改按键下压浅行程 (按压起始)')}
                            >
                              <div className="af-press af-lg-subcard px-2.5 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--border-hairline)] bg-[var(--surface-glass-card)] shadow-2xs group-hover:border-[var(--accent-color)] group-hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center">
                                <span className="text-[12.5px] font-mono tabular-nums font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors select-none leading-none">
                                  {dksTravelState.shallow.toFixed(2)}mm
                                </span>
                              </div>
                            </div>

                            {/* Value 2: 按压触底 (Node 2) */}
                            <div
                              style={{ left: 'calc(36px + 2 * ((100% - 72px) / 6))', transform: 'translateX(-50%)' }}
                              className="absolute bottom-0 flex flex-col items-center group cursor-pointer"
                              onClick={() => {
                                setDksTravelState(p => ({ ...p, focusGroup: 'deep' }));
                                setShowDksTravelModal(true);
                              }}
                              title={t('advanced.clickToEditDeep', '点击修改按键下压深行程 (按压触底)')}
                            >
                              <div className="af-press af-lg-subcard px-2.5 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--border-hairline)] bg-[var(--surface-glass-card)] shadow-2xs group-hover:border-[var(--accent-color)] group-hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center">
                                <span className="text-[12.5px] font-mono tabular-nums font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors select-none leading-none">
                                  {dksTravelState.deep.toFixed(2)}mm
                                </span>
                              </div>
                            </div>

                            {/* Value 3: 触底抬起 (Node 4) */}
                            <div
                              style={{ left: 'calc(36px + 4 * ((100% - 72px) / 6))', transform: 'translateX(-50%)' }}
                              className="absolute bottom-0 flex flex-col items-center group cursor-pointer"
                              onClick={() => {
                                setDksTravelState(p => ({ ...p, focusGroup: 'deep' }));
                                setShowDksTravelModal(true);
                              }}
                              title={t('advanced.clickToEditReleaseDeep', '点击修改按键释放深行程 (触底抬起)')}
                            >
                              <div className="af-press af-lg-subcard px-2.5 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--border-hairline)] bg-[var(--surface-glass-card)] shadow-2xs group-hover:border-[var(--accent-color)] group-hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center">
                                <span className="text-[12.5px] font-mono tabular-nums font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors select-none leading-none">
                                  {dksTravelState.deep.toFixed(2)}mm
                                </span>
                              </div>
                            </div>

                            {/* Value 4: 完全抬起 (Node 6) */}
                            <div
                              style={{ left: 'calc(100% - 36px)', transform: 'translateX(-50%)' }}
                              className="absolute bottom-0 flex flex-col items-center group cursor-pointer"
                              onClick={() => {
                                setDksTravelState(p => ({ ...p, focusGroup: 'shallow' }));
                                setShowDksTravelModal(true);
                              }}
                              title={t('advanced.clickToEditReleaseShallow', '点击修改按键释放浅行程 (完全抬起)')}
                            >
                              <div className="af-press af-lg-subcard px-2.5 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--border-hairline)] bg-[var(--surface-glass-card)] shadow-2xs group-hover:border-[var(--accent-color)] group-hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center">
                                <span className="text-[12.5px] font-mono tabular-nums font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors select-none leading-none">
                                  {dksTravelState.shallow.toFixed(2)}mm
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* 4 条滑块轨道容器 */}
                          <div className="relative flex-1 flex flex-col justify-between py-1 z-[1]">
                            {/* 4 动作轨道 */}
                            {dksRows.map((rawRow, rIdx) => {
                              const row = {
                                key: rawRow?.key || '',
                                nodes: Array.isArray(rawRow?.nodes) ? rawRow.nodes : [false, false, false, false, false, false, false]
                              };
                              return (
                                <div
                                  key={rIdx}
                                  onMouseDown={(e) => handleTrackMouseDown(e, rIdx)}
                                  className="relative h-[28px] flex items-center cursor-pointer select-none"
                                >
                                  {/* 底轨 */}
                                  <div
                                    style={{ left: '36px', right: '36px' }}
                                    className="absolute h-[2px] bg-[var(--border-hairline)] top-1/2 -translate-y-1/2 z-0 pointer-events-none"
                                  />

                                  {/* 连通线 */}
                                  {[0, 1, 2, 3, 4, 5].map((segIdx) => {
                                    const isSegActive = row.nodes[segIdx] && row.nodes[segIdx + 1];
                                    return (
                                      <div
                                        key={segIdx}
                                        style={{
                                          left: `calc(36px + ${segIdx} * ((100% - 72px) / 6))`,
                                          width: `calc((100% - 72px) / 6)`
                                        }}
                                        className={`absolute h-[3px] top-1/2 -translate-y-1/2 z-[1] pointer-events-none transition-colors duration-75 ${
                                          isSegActive ? 'bg-[var(--accent-color)]' : 'bg-transparent'
                                        }`}
                                      />
                                    );
                                  })}

                                  {/* 拖拽高亮预览 */}
                                  {dksDrag.isDown && dksDrag.rowIndex === rIdx && dksDrag.hasMoved && (
                                    <div
                                      style={{
                                        left: `calc(36px + ${Math.min(dksDrag.startCol, dksDrag.currentCol)} * ((100% - 72px) / 6) - 10px)`,
                                        width: `calc(${Math.abs(dksDrag.currentCol - dksDrag.startCol)} * ((100% - 72px) / 6) + 20px)`
                                      }}
                                      className="absolute h-5 bg-[var(--accent-soft)] rounded-full top-1/2 -translate-y-1/2 z-[1] pointer-events-none"
                                    />
                                  )}

                                  {/* 7 个交互节点按钮 (圆/方交替) */}
                                  {row.nodes.map((isActive, cIdx) => {
                                    const isCircle = (cIdx % 2 === 0);
                                    const isAiming = dksDrag.isDown && dksDrag.rowIndex === rIdx && dksDrag.currentCol === cIdx;
                                    return (
                                      <div
                                        key={cIdx}
                                        style={{
                                          left: cIdx === 0 ? '36px' : cIdx === 6 ? 'calc(100% - 36px)' : `calc(36px + ${cIdx} * ((100% - 72px) / 6))`,
                                          transform: 'translateX(-50%)'
                                        }}
                                        className="absolute top-1/2 -translate-y-1/2 w-[22px] h-[22px] flex items-center justify-center shrink-0 z-[2]"
                                      >
                                        <div
                                          className={`flex items-center justify-center font-semibold text-[10.5px] transition-[background-color,color,box-shadow] duration-75 ${
                                            isCircle ? 'w-[18px] h-[18px] rounded-full' : 'w-[16px] h-[16px] rounded-[4px]'
                                          } ${
                                            isActive
                                              ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                                              : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                                          } ${
                                            isAiming ? 'ring-2 ring-[var(--accent-color)]/45' : 'hover:border-[var(--accent-color)]'
                                          }`}
                                        >
                                          +
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 底部功能条 */}
                    <div className="flex items-center justify-between pt-1 mt-auto border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] shrink-0">
                      <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate mr-2">
                        <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{t('advanced.dksHintClean', '交互支持：按住鼠标左键左右拖拽可拉出/擦除连线；直接点击方块可连通')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowDksTravelModal(true)}
                        className="af-press af-lg-subcard px-2.5 py-1 rounded-[var(--radius-pill)] border border-[var(--accent-color)]/35 bg-[var(--accent-soft)]/75 hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)] text-[var(--accent-color)] flex items-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer transition-colors shrink-0 ml-auto"
                      >
                        <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} /> {t('advanced.setTravel', '设置行程')} ({dksTravelState.shallow.toFixed(2)} / {dksTravelState.deep.toFixed(2)}mm)
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. MPT 多段触发 */}
                {activeTab === 'MPT' && (() => {
                  const d0 = Number(mptState.stages?.[0]?.depth ?? 0);
                  const d1 = Number(mptState.stages?.[1]?.depth ?? 0);
                  const d2 = Number(mptState.stages?.[2]?.depth ?? 0);
                  const isIncreasing = d0 < d1 && d1 < d2;

                  return (
                    <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-h-0">
                      <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-6 min-h-0">
                        {/* 左栏：MPT 介绍与绑定按键 */}
                        <div className="w-[34%] flex flex-col justify-between pr-4 min-h-0">
                          <div className="shrink-0">
                            <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.advancedKeyType', '高级按键类型')}</span>
                            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                              {t('advanced.tabs.MPT.name', '多段触发 (MPT)')}
                            </h3>
                            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                              {t('advanced.tabs.MPT.desc', '磁轴高级键，可以通过下压不同深度依次触发不同阶段的按键')}
                            </p>
                          </div>

                          {/* 居中主绑定按键卡片 */}
                          <div className="flex flex-col items-center justify-center my-auto py-1 min-h-0">
                            <span className="text-xs text-[var(--text-secondary)] mb-2 font-semibold flex items-center gap-1.5">
                              <span className="w-1.5 h-3 bg-[var(--accent-color)] rounded-full"></span>
                              {t('advanced.boundKey', '绑定按键')}
                            </span>
                            {renderSingleBindingCard('mpt_bind', mptState.bind, t('advanced.selectKey', '请选择按键'))}
                            <span className="text-[10.5px] text-[var(--text-muted)] mt-2 select-none">
                              {t('advanced.mptSubDesc', '深入下压此键触发各阶段按键')}
                            </span>
                          </div>
                        </div>

                        {/* 右栏：3 阶段触发配置 */}
                        <div className="flex-1 flex flex-col justify-between pl-4 min-w-0 min-h-0">
                          <div className="text-xs font-semibold text-[var(--text-secondary)] flex items-center justify-between gap-3 flex-nowrap pb-1.5 border-b border-[var(--border-hairline)] shrink-0">
                            <span className="truncate min-w-0">{t('advanced.mptTriggerConfig', '分段触发配置 (按压深度递增触发对应阶段按键)')}</span>
                            {!isIncreasing ? (
                              <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-semibold shrink-0 whitespace-nowrap">
                                <AlertTriangle className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                                {t('advanced.depthMustIncrease', '深度值必须递增')}
                              </span>
                            ) : (
                              <span className="text-[10.5px] text-[var(--accent-color)] font-medium shrink-0 whitespace-nowrap">{t('advanced.mmInputSupport', '支持直接用键盘输入精确 mm 数值')}</span>
                            )}
                          </div>

                          <div className="space-y-1.5 flex-1 flex flex-col justify-center min-h-0 py-1">
                            {mptState.stages.map((stg, sIdx) => {
                              const isInvalidStage = (sIdx === 1 && d1 <= d0) || (sIdx === 2 && d2 <= d1);
                              return (
                                <div
                                  key={sIdx}
                                  className={`af-lg-subcard flex items-center gap-2.5 py-1.5 px-3 rounded-[var(--radius-subcard)] border transition-colors ${
                                    isInvalidStage
                                      ? 'bg-amber-500/12 border-amber-500/55 shadow-2xs'
                                      : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                                  }`}
                                >
                                  {/* 阶段按键槽位 */}
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className={`text-xs font-semibold tabular-nums w-11 text-center ${isInvalidStage ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--text-secondary)]'}`}>
                                      {t('advanced.stage', '阶段')} {sIdx + 1}
                                    </span>
                                    {renderKeySlot(`stage_${sIdx}`, stg.key, '+', 'w-[34px]', 'h-[34px]', 'rounded-[var(--radius-keycap)]')}
                                  </div>

                                  {/* 行程滑条与键盘精确微调输入器 */}
                                  <div className="flex-1 min-w-0">
                                    <TravelSliderStepper
                                      value={stg.depth}
                                      onChange={(val) => {
                                        setMptState(prev => {
                                          const nextStages = [...prev.stages];
                                          nextStages[sIdx] = { ...nextStages[sIdx], depth: val };
                                          return { ...prev, stages: nextStages };
                                        });
                                      }}
                                      min={0.1}
                                      max={4.0}
                                      step={0.1}
                                      unit="mm"
                                      precision={1}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] shrink-0">
                            <span>{t('advanced.mptFooterHint', '· 随着按键深入下压，依次触发对应设定的按键')}</span>
                            <span className="text-[var(--accent-color)] tabular-nums">{t('advanced.totalTravelRange', '总键程范围: 0.1mm - 4.0mm')}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 3. MT 双效点击 */}
                {activeTab === 'MT' && (
                  <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-h-0">
                    {/* 上半部分：左右分栏布局 */}
                    <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-6 min-h-0">
                      {/* 左栏：双效点击 (MT) 介绍与绑定按键 */}
                      <div className="w-[38%] flex flex-col justify-between pr-4 min-h-0">
                        <div className="shrink-0">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.advancedKeyType', '高级按键类型')}</span>
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {t('advanced.tabs.MT.name', '双效点击 (MT)')}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                            {t('advanced.tabs.MT.desc', '磁轴高级键，可以通过单击和长按键盘触发不同的效果')}
                          </p>
                        </div>

                        {/* 居中主绑定按键卡片 */}
                        <div className="flex flex-col items-center justify-center my-auto py-1 min-h-0">
                          <span className="text-xs text-[var(--text-secondary)] mb-2 font-semibold flex items-center gap-1.5">
                            <span className="w-1.5 h-3 bg-[var(--accent-color)] rounded-full"></span>
                            {t('advanced.boundKey', '绑定按键')}
                          </span>
                          {renderSingleBindingCard('mt_bind', mtState.bind, t('advanced.selectKey', '请选择按键'))}
                          <span className="text-[10.5px] text-[var(--text-muted)] mt-2 select-none">
                            {t('advanced.mtSubDesc', '单击或长按此键以触发右侧配置')}
                          </span>
                        </div>
                      </div>

                      {/* 右栏：触发按键配置 (单击触发 + 长按触发卡片) */}
                      <div className="flex-1 flex flex-col justify-between pl-4 min-w-0 min-h-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] mb-1.5 shrink-0">
                          {t('advanced.triggerKeyConfig', '触发按键配置')}
                        </div>

                        <div className="flex-1 flex flex-col justify-center gap-2.5 min-h-0">
                          {/* 卡片 1: 单击触发 */}
                          <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 flex items-center gap-5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors shadow-2xs">
                            <div className="flex items-center gap-1 shrink-0 flex-col">
                              <span className="text-[11px] text-[var(--text-secondary)] font-medium">{t('advanced.tapTrigger', '单击触发')}</span>
                              {renderKeySlot('mt_tap', mtState.tapKey, '', 'w-10', 'h-10', 'rounded-[var(--radius-control)]')}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] flex items-center flex-wrap gap-1.5">
                              <span>{t('advanced.triggerTimeLessThan', '触发时间小于')}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setTempMtThreshold(mtState.threshold || 200);
                                  setShowMtTimeModal(true);
                                }}
                                className="af-press af-lg-subcard inline-flex items-center px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 hover:border-[var(--accent-color)] text-[var(--accent-color)] font-semibold font-mono tabular-nums transition-colors cursor-pointer"
                                title={t('advanced.clickToEditTriggerTime', '点击修改触发时间')}
                              >
                                {mtState.threshold || 200}ms
                              </button>
                            </div>
                          </div>

                          {/* 卡片 2: 长按触发 */}
                          <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 flex items-center gap-5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors shadow-2xs">
                            <div className="flex items-center gap-1 shrink-0 flex-col">
                              <span className="text-[11px] text-[var(--text-secondary)] font-medium">{t('advanced.holdTrigger', '长按触发')}</span>
                              {renderKeySlot('mt_hold', mtState.holdKey, '', 'w-10', 'h-10', 'rounded-[var(--radius-control)]')}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] flex items-center flex-wrap gap-1.5">
                              <span>{t('advanced.triggerTimeGreaterThan', '触发时间大于')}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setTempMtThreshold(mtState.threshold || 200);
                                  setShowMtTimeModal(true);
                                }}
                                className="af-press af-lg-subcard inline-flex items-center px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 hover:border-[var(--accent-color)] text-[var(--accent-color)] font-semibold font-mono tabular-nums transition-colors cursor-pointer"
                                title={t('advanced.clickToEditTriggerTime', '点击修改触发时间')}
                              >
                                {mtState.threshold || 200}ms
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. END 松开触发 */}
                {activeTab === 'END' && (
                  <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-h-0">
                    {/* 上半部分：左右分栏布局 */}
                    <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-6 min-h-0">
                      {/* 左栏：松开触发 (END) 介绍与绑定按键 */}
                      <div className="w-[38%] flex flex-col justify-between pr-4 min-h-0">
                        <div className="shrink-0">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.advancedKeyType', '高级按键类型')}</span>
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {t('advanced.tabs.END.name', '松开触发 (END)')}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                            {t('advanced.tabs.END.desc', '磁轴高级键，可以通过按下和松开键盘触发不同的效果')}
                          </p>
                        </div>

                        {/* 居中主绑定按键卡片 */}
                        <div className="flex flex-col items-center justify-center my-auto py-1 min-h-0">
                          <span className="text-xs text-[var(--text-secondary)] mb-2 font-semibold flex items-center gap-1.5">
                            <span className="w-1.5 h-3 bg-[var(--accent-color)] rounded-full"></span>
                            {t('advanced.boundKey', '绑定按键')}
                          </span>
                          {renderSingleBindingCard('end_bind', endState.bind, t('advanced.selectKey', '请选择按键'))}
                          <span className="text-[10.5px] text-[var(--text-muted)] mt-2 select-none">
                            {t('advanced.endSubDesc', '按下与松开此键以分别触发不同按键')}
                          </span>
                        </div>
                      </div>

                      {/* 右栏：触发按键配置 */}
                      <div className="flex-1 flex flex-col justify-between pl-4 min-w-0 min-h-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] mb-1.5 shrink-0">
                          {t('advanced.triggerKeyConfig', '触发按键配置')}
                        </div>

                        <div className="flex-1 flex flex-col justify-center gap-2.5 min-h-0">
                          {/* 卡片 1: 按下触发 (槽位) */}
                          <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 flex items-center gap-5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors shadow-2xs">
                            <div className="flex items-center gap-1 shrink-0 flex-col">
                              <span className="text-[11px] text-[var(--text-secondary)] font-medium">{t('advanced.pressTrigger', '按下触发')}</span>
                              {renderKeySlot('end_down', endState.downKey, '', 'w-10', 'h-10', 'rounded-[var(--radius-control)]')}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)]">
                              {t('advanced.pressTriggerDesc', '按下按键时立即触发对应按键')}
                            </div>
                          </div>

                          {/* 卡片 2: 松开触发 (槽位 + 触发延迟) */}
                          <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 flex items-center gap-5 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors shadow-2xs">
                            <div className="flex items-center gap-1 shrink-0 flex-col">
                              <span className="text-[11px] text-[var(--text-secondary)] font-medium">{t('advanced.releaseTrigger', '松开触发')}</span>
                              {renderKeySlot('end_up', endState.upKey, '', 'w-10', 'h-10', 'rounded-[var(--radius-control)]')}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] flex items-center flex-wrap gap-1.5">
                              <span>{t('advanced.triggerDelay', '触发延迟')}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setTempEndDelay(endState.delay ?? 0);
                                  setShowEndDelayModal(true);
                                }}
                                className="af-press af-lg-subcard inline-flex items-center px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 hover:border-[var(--accent-color)] text-[var(--accent-color)] font-semibold font-mono tabular-nums transition-colors cursor-pointer"
                                title={t('advanced.clickToEditTriggerDelay', '点击修改触发延迟')}
                              >
                                {endState.delay ?? 0}ms
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. RS 迅洁 */}
                {activeTab === 'RS' && (
                  <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-h-0">
                    {/* 上半部分：左右分栏布局 */}
                    <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-6 min-h-0">
                      {/* 左栏：绑定类型 & 仅两个按键绑定槽位 */}
                      <div className="flex-1 flex flex-col justify-between pr-2 min-h-0">
                        <div className="shrink-0">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.bindType', '绑定类型')}</span>
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {t('advanced.tabs.RS.name', '迅洁 (RS)')}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-1 leading-snug">
                            {t('advanced.tabs.RS.desc', '会监听两个已选按键，当相反方向按键激活时立即急停复位，实现毫秒级快速变向与急停操作')}
                          </p>
                        </div>

                        {/* 中部核心区：仅绑定按键1 与 绑定按键2 两个卡片式槽位 */}
                        <div className="flex-1 flex flex-col items-center justify-center my-auto py-1 min-h-0">
                          {renderDualBindingCards('rs_bind1', rsState.bind1, t('advanced.key1', '按键1'), 'rs_bind2', rsState.bind2, t('advanced.key2', '按键2'))}

                          {/* 延迟时间 */}
                          <div className="text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1.5 mt-2">
                            <span>{t('advanced.delayTime', '延迟时间')}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setTempRsDelay(rsState.delay ?? 0);
                                setShowRsDelayModal(true);
                              }}
                              className="af-press af-lg-subcard inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 hover:border-[var(--accent-color)] text-[var(--accent-color)] font-semibold font-mono tabular-nums transition-colors cursor-pointer"
                              title={t('advanced.clickToEditDelayTime', '点击修改延迟时间')}
                            >
                              {rsState.delay ?? 0}ms
                            </button>
                          </div>

                          {/* 提示气泡 */}
                          <div className="af-lg-subcard flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] mt-2 select-none shadow-2xs">
                            <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                            <span>{t('advanced.clickKeyHint', '请点击上方键盘或右侧字符库选择按键')}</span>
                          </div>
                        </div>
                      </div>

                      {/* 右栏：触发条件 */}
                      <div className="w-[280px] shrink-0 flex flex-col justify-between pl-4 min-w-0">
                        <div className="shrink-0 mb-1">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.triggerConditionLabel', '触发条件')}</span>
                          <p className="text-xs text-[var(--text-muted)] leading-snug">
                            {t('advanced.principles.RS.principle', '选择两个键触发时发生的急停互锁规则')}
                          </p>
                        </div>

                        <div className="flex-1 flex flex-col justify-center space-y-2 py-1">
                          {[
                            { id: 0, title: t('advanced.rsModes.0.title', '相对运动急停（双向互相急停）'), desc: t('advanced.rsModes.0.desc', '后按键激活瞬间立即复位前按键，急停零延迟') },
                            { id: 1, title: `${t('advanced.rsModes.1.title', '绝对急停（按键1优先）')}${rsState.bind1 ? `: ${rsState.bind1}` : ''}`, desc: t('advanced.rsModes.1.desc', '按键1激活时强制中断按键2并复位') },
                            { id: 2, title: `${t('advanced.rsModes.2.title', '绝对急停（按键2优先）')}${rsState.bind2 ? `: ${rsState.bind2}` : ''}`, desc: t('advanced.rsModes.2.desc', '按键2激活时强制中断按键1并复位') },
                          ].map((opt) => {
                            const isSelected = (rsState.mode ?? 0) === opt.id;
                            return (
                              <div
                                key={opt.id}
                                onClick={() => setRsState(p => ({ ...p, mode: opt.id }))}
                                className={`af-press af-lg-subcard p-2.5 rounded-[var(--radius-subcard)] border transition-colors cursor-pointer flex items-start space-x-2 select-none ${
                                  isSelected
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/65 ring-1 ring-[var(--accent-color)]/25 shadow-2xs'
                                    : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                                }`}
                              >
                                <div className="mt-0.5 shrink-0">
                                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                                    isSelected ? 'border-[var(--accent-color)] bg-[var(--accent-color)]' : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                                  }`}>
                                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-text)]" />}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className={`text-xs font-semibold leading-tight ${isSelected ? 'text-[var(--accent-color)]' : 'text-[var(--text-primary)]'}`}>
                                    {opt.title}
                                  </div>
                                  <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5 leading-tight">
                                    {opt.desc}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. SOCD 设定优先 */}
                {activeTab === 'SOCD' && (
                  <div className="flex-1 flex flex-col justify-between h-full pt-1.5 pb-0.5 min-h-0">
                    {/* 上半部分：左右分栏布局 */}
                    <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-6 min-h-0">
                      {/* 左栏：SOCD 介绍 + 仅两个绑定槽位 + 延迟时间 */}
                      <div className="flex-1 flex flex-col gap-2 pr-2 pt-1 pb-1 min-h-0 overflow-y-auto custom-scrollbar">
                        {/* 顶部标题与多行说明 */}
                        <div className="shrink-0">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.bindType', '绑定类型')}</span>
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
                            SOCD
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                            {t('advanced.tabs.SOCD.desc', '智能处理反向指令冲突')}
                          </p>
                        </div>

                        {/* 中部核心区：仅绑定按键1 与 绑定按键2 两个卡片式槽位 */}
                        <div className="flex-1 flex flex-col items-center justify-center py-1 min-h-0">
                          {renderDualBindingCards('socd_bind1', socdState.bind1, t('advanced.key1', '按键1'), 'socd_bind2', socdState.bind2, t('advanced.key2', '按键2'))}

                          {/* 延迟时间 */}
                          <div className="text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1.5 mt-2">
                            <span>{t('advanced.delayTime', '延迟时间')}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setTempSocdDelay(socdState.delay ?? 0);
                                setShowSocdDelayModal(true);
                              }}
                              className="af-press af-lg-subcard inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 hover:border-[var(--accent-color)] text-[var(--accent-color)] font-semibold font-mono tabular-nums transition-colors cursor-pointer"
                              title={t('advanced.clickToEditDelayTime', '点击修改延迟时间')}
                            >
                              {socdState.delay ?? 0}ms
                            </button>
                          </div>

                          {/* 提示气泡 */}
                          <div className="af-lg-subcard flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] mt-2 select-none shadow-2xs">
                            <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                            <span>{t('advanced.clickKeyHint', '请点击上方键盘或右侧字符库选择按键')}</span>
                          </div>
                        </div>
                      </div>

                      {/* 右栏：触发条件 */}
                      <div className="w-[280px] shrink-0 flex flex-col justify-between pl-4 min-w-0">
                        <div className="shrink-0 mb-1">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.triggerConditionLabel', '触发条件')}</span>
                          <p className="text-xs text-[var(--text-muted)] leading-snug">
                            {t('advanced.tabs.SOCD.desc', '选择两个键触发时选择一个发生的条件')}
                          </p>
                        </div>

                        <div className="flex-1 flex flex-col justify-center space-y-2 py-1">
                          {[
                            { id: 0, title: t('advanced.socdModes.0.title', '最后输入优先级 (后覆盖)'), desc: t('advanced.socdModes.0.desc', '后按键覆盖前按键，后按键释放时前按键自动恢复') },
                            { id: 1, title: `${t('advanced.socdModes.1.title', '绝对优先级（按键1优先）')}${socdState.bind1 ? `: ${socdState.bind1}` : ''}`, desc: t('advanced.socdModes.1.desc', '按键1始终优先于按键2') },
                            { id: 2, title: `${t('advanced.socdModes.2.title', '绝对优先级（按键2优先）')}${socdState.bind2 ? `: ${socdState.bind2}` : ''}`, desc: t('advanced.socdModes.2.desc', '按键2始终优先于按键1') },
                            { id: 3, title: t('advanced.socdModes.3.title', '中立相抵消'), desc: t('advanced.socdModes.3.desc', '两个按键同时按下时互相抵消') },
                          ].map((opt) => {
                            const isSelected = (socdState.mode ?? 0) === opt.id;
                            return (
                              <div
                                key={opt.id}
                                onClick={() => setSocdState(p => ({ ...p, mode: opt.id }))}
                                className={`af-press af-lg-subcard p-2 rounded-[var(--radius-subcard)] border transition-colors cursor-pointer flex items-start space-x-2 select-none ${
                                  isSelected
                                    ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/65 ring-1 ring-[var(--accent-color)]/25 shadow-2xs'
                                    : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                                }`}
                              >
                                <div className="mt-0.5 shrink-0">
                                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                                    isSelected ? 'border-[var(--accent-color)] bg-[var(--accent-color)]' : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                                  }`}>
                                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-text)]" />}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className={`text-xs font-semibold leading-tight ${isSelected ? 'text-[var(--accent-color)]' : 'text-[var(--text-primary)]'}`}>
                                    {opt.title}
                                  </div>
                                  <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5 leading-tight">
                                    {opt.desc}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. TGL 按键状态锁定 */}
                {activeTab === 'TGL' && (
                  <div className="flex-1 flex flex-col justify-between h-full py-0.5 min-h-0">
                    <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-6 min-h-0">
                      {/* 左栏：TGL 介绍与绑定按键 */}
                      <div className="w-[38%] flex flex-col justify-between pr-4 min-h-0">
                        <div className="shrink-0">
                          <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">{t('advanced.advancedKeyType', '高级按键类型')}</span>
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {t('advanced.tabs.TGL.name', '按键状态锁定 (TGL)')}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                            {t('advanced.tabs.TGL.desc', '按压按键一次持久保持锁定状态（免长按）；再次按压该按键即可解除锁定')}
                          </p>
                        </div>

                        {/* 居中主绑定按键卡片 */}
                        <div className="flex flex-col items-center justify-center my-auto py-1 min-h-0">
                          <span className="text-xs text-[var(--text-secondary)] mb-2 font-semibold flex items-center gap-1.5">
                            <span className="w-1.5 h-3 bg-[var(--accent-color)] rounded-full"></span>
                            {t('advanced.boundKey', '绑定按键')}
                          </span>
                          {renderSingleBindingCard('tgl_bind', tglState.bind, t('advanced.selectKey', '请选择按键'))}
                          <span className="text-[10.5px] text-[var(--text-muted)] mt-2 select-none">
                            {t('advanced.tglSubDesc', '点击按键即可切换锁定 / 解除状态')}
                          </span>
                        </div>
                      </div>

                      {/* 右栏：触发特性说明卡片 */}
                      <div className="flex-1 flex flex-col justify-between pl-4 min-w-0 min-h-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] mb-1.5 shrink-0">
                          {t('advanced.tglScenarios', '触发按键配置与应用场景')}
                        </div>

                        <div className="flex-1 flex flex-col justify-center gap-2.5 min-h-0">
                          <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 border border-[var(--border-hairline)] shadow-2xs">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="w-2 h-2 rounded-full bg-[var(--accent-color)]" />
                              <span className="text-xs font-semibold text-[var(--text-primary)]">{t('advanced.continuousLockTrigger', '持续锁定触发')}</span>
                            </div>
                            <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                              {t('advanced.continuousLockDesc', '按下一次该按键，硬件将持续向主机发送按下信号（等同于物理一直按住不放）。')}
                            </p>
                          </div>

                          <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 border border-[var(--border-hairline)] shadow-2xs">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              <span className="text-xs font-semibold text-[var(--text-primary)]">{t('advanced.clickAgainRelease', '再次点击解除')}</span>
                            </div>
                            <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                              {t('advanced.clickAgainReleaseDesc', '再次按下该按键时，硬件立即释放该按键信号，恢复常态。非常适合射击游戏持续开火、大地图自动奔跑等场景。')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)] shrink-0">
                          <span>{t('advanced.tglFooterHint', '· 适合自动奔跑、持续开火、技能长按等特殊操作')}</span>
                          <span className="text-[var(--accent-color)] font-semibold">{t('advanced.noPhysicalHold', '免物理长按')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>

              {/* 统一卡片底部操作栏 */}
              {isLg3 && <HairlineDivider className="mt-1 mb-1.5" />}
              <div className={`${isLg3 ? 'pt-0.5' : 'pt-1.5 mt-0 border-t border-[var(--border-hairline)]'} flex items-center justify-center gap-4 shrink-0 relative`}>
                {editingItemId && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentEditorItem}
                    className="af-press absolute left-0 px-3 py-1 rounded-[var(--radius-control)] border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 text-rose-500 font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer"
                    title={t('advanced.deleteConfigBtn', '删除配置')}
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} /> {t('advanced.deleteConfigBtn', '删除配置')}
                  </button>
                )}

                <div {...lg3GroupProps} className={`flex items-center ${isLg3 ? lg3GroupClass : 'gap-4'}`}>
                  <button
                    type="button"
                    onClick={handleSaveCurrentConfig}
                    className="af-press min-w-[100px] px-5 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] font-semibold text-xs shadow-xs transition-[filter,scale] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" strokeWidth={2} /> {t('advanced.confirmBtn', '确定')}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="af-press af-lg-subcard min-w-[100px] px-5 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/45 text-[var(--text-primary)] font-semibold text-xs shadow-2xs transition-[background-color,border-color,scale] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={2} /> {t('advanced.cancelBtn', '取消')}
                  </button>
                </div>
              </div>
            </div>

            {/* 模块 2：右侧手风琴字符库抽屉 */}
            {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2 shrink-0" />}
            <KeyPaletteDrawer
              activeAccordion={activeAccordion}
              setActiveAccordion={setActiveAccordion}
              assignKeyToActiveSlot={assignKeyToActiveSlot}
              renderKeycapLabel={renderKeycapLabel}
            />
          </div>

        </div>
      )}

      {/* ============================================================= */}
      {/* 模块 3：“设置行程”双游标标尺弹窗 (Portal Modal) */}
      {/* ============================================================= */}
      {typeof document !== 'undefined' && createPortal(
        <Modal
          open={showDksTravelModal}
          onClose={() => setShowDksTravelModal(false)}
          size="lg"
          className="!max-w-[840px]"
          title={t('advanced.setTravel', '设置行程')}
          subtitle={t('advanced.dksTravelModalSubtitle', '配置 DKS 四阶动作触发深度')}
          data-testid="dks-travel-modal"
          footer={
            <div className="w-full flex items-center justify-between gap-4">
              <span className="text-xs text-[var(--text-secondary)]">
                {t('advanced.currentTravel', '当前行程：')}
                <b className="text-[var(--text-primary)] font-mono tabular-nums">{dksTravelState.shallow.toFixed(2)}mm</b>
                {' / '}
                <b className="text-[var(--text-primary)] font-mono tabular-nums">{dksTravelState.deep.toFixed(2)}mm</b>
              </span>
              <button
                type="button"
                onClick={() => setShowDksTravelModal(false)}
                className="af-press px-5 py-2 rounded-[var(--radius-btn)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] text-xs font-semibold transition-[filter,transform] shadow-xs cursor-pointer"
              >
                {t('advanced.finishSetting', '完成设置')}
              </button>
            </div>
          }
        >
          {/* Modal Content (3 栏布局: 磁轴可视化 / 双游标标尺 / 四框联动卡片) */}
          <div className="flex items-stretch justify-between gap-5">
            {/* 1. 左侧：磁轴实时物理可视化舞台 (LG3: 弹窗核心可视化聚焦井 data-lg3-focal="true") */}
            {(() => {
              const activeMm = dksTravelState.focusGroup === 'shallow' ? dksTravelState.shallow : dksTravelState.deep;
              return (
                <div
                  {...lg3InsetProps}
                  data-lg3-focal={isLg3 ? 'true' : undefined}
                  className={
                    isLg3
                      ? 'lg3-inset-card lg3-focal-inset w-[196px] shrink-0 p-3 flex flex-col items-center justify-between gap-2'
                      : 'af-lg-subcard w-[196px] shrink-0 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 p-3 flex flex-col items-center justify-between gap-2'
                  }
                >
                  <div className="w-full flex items-center justify-between gap-1.5">
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25">
                      {dksTravelState.focusGroup === 'shallow'
                        ? t('advanced.pressStart', '按压起始')
                        : t('advanced.pressBottom', '按压触底')}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeMm.toFixed(2)}mm
                    </span>
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1">
                    <MagneticSwitchVisualizer
                      travel={activeMm}
                      maxTravel={3.5}
                      width={156}
                      height={186}
                    />
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] text-center select-none">
                    {t('advanced.dynamicSchematicNotice', '动态示意图仅供参考')}
                  </div>
                </div>
              );
            })()}

            {/* 2. 中间刻度尺与双游标滑块柱 */}
            <div className="flex flex-col items-center justify-between w-[134px] shrink-0 py-1">
              <div className="flex items-stretch h-[240px] gap-2">
                {/* 刻度列表 */}
                <div className="relative w-11 h-full font-mono text-[10px] text-[var(--text-muted)]">
                  {Array.from({ length: 33 }).map((_, i) => {
                    const mmVal = +(0.1 + i * 0.1).toFixed(1);
                    const isMajor = (i % 4 === 0);
                    const pct = (i / 32) * 100;
                    return (
                      <div
                        key={i}
                        style={{ top: `${pct}%` }}
                        className="absolute right-0 -translate-y-1/2 flex items-center justify-end gap-1"
                      >
                        {isMajor && <span className="tabular-nums">{mmVal.toFixed(1)}</span>}
                        <div className={`h-[1px] ${isMajor ? 'w-2 bg-[var(--text-secondary)]' : 'w-1 bg-[var(--text-muted)]'}`} />
                      </div>
                    );
                  })}
                </div>

                {/* 滑块柱 */}
                <div
                  id="barTrack"
                  ref={dksTrackRef}
                  onPointerDown={(e) => startDksRulerDrag(e, null)}
                  className="af-lg-subcard relative w-10 h-full bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] rounded-[var(--radius-control)] cursor-ns-resize overflow-visible touch-none select-none"
                >
                  {/* 有效行程区间填充块 */}
                  <div className="absolute inset-0 rounded-[var(--radius-control)] overflow-hidden pointer-events-none">
                    {(() => {
                      const topPct = ((dksTravelState.shallow - 0.1) / 3.2) * 100;
                      const botPct = ((dksTravelState.deep - 0.1) / 3.2) * 100;
                      return (
                        <div
                          ref={dksFillRef}
                          style={{
                            top: `${topPct}%`,
                            height: `${Math.max(0, botPct - topPct)}%`
                          }}
                          className="absolute inset-x-0 bg-[var(--accent-color)]/25 border-y border-[var(--accent-color)]/45"
                        />
                      );
                    })()}
                  </div>

                  {/* 浅层把手 (Handle Shallow — 24px 舒适热区 + 零滞后直驱) */}
                  <div
                    ref={dksShallowThumbRef}
                    data-testid="dks-thumb-shallow"
                    style={{ top: `${((dksTravelState.shallow - 0.1) / 3.2) * 100}%` }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      startDksRulerDrag(e, 'shallow');
                    }}
                    className="absolute -inset-x-1.5 h-6 -translate-y-1/2 cursor-ns-resize z-10 flex items-center justify-center touch-none select-none group"
                    title={t('advanced.dragInitialShallow', '拖动调节：按压起始 / 完全抬起')}
                  >
                    <div
                      className={`w-full h-2.5 rounded-full flex items-center justify-center transition-[background-color,box-shadow] duration-100 ${
                        dksTravelState.focusGroup === 'shallow'
                          ? 'bg-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/35 shadow-sm'
                          : 'bg-[var(--text-primary)]/75 group-hover:bg-[var(--accent-color)] shadow-2xs'
                      }`}
                    >
                      <span className="w-4 h-[2px] rounded-full bg-[var(--accent-text)]/85 pointer-events-none" />
                    </div>
                  </div>

                  {/* 深层把手 (Handle Deep — 24px 舒适热区 + 零滞后直驱) */}
                  <div
                    ref={dksDeepThumbRef}
                    data-testid="dks-thumb-deep"
                    style={{ top: `${((dksTravelState.deep - 0.1) / 3.2) * 100}%` }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      startDksRulerDrag(e, 'deep');
                    }}
                    className="absolute -inset-x-1.5 h-6 -translate-y-1/2 cursor-ns-resize z-10 flex items-center justify-center touch-none select-none group"
                    title={t('advanced.dragDeep', '拖动调节：按压触底 / 触底抬起')}
                  >
                    <div
                      className={`w-full h-2.5 rounded-full flex items-center justify-center transition-[background-color,box-shadow] duration-100 ${
                        dksTravelState.focusGroup === 'deep'
                          ? 'bg-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/35 shadow-sm'
                          : 'bg-[var(--text-primary)]/75 group-hover:bg-[var(--accent-color)] shadow-2xs'
                      }`}
                    >
                      <span className="w-4 h-[2px] rounded-full bg-[var(--accent-text)]/85 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>

              {/* 重置按钮 */}
              <div className="w-full flex flex-col items-center gap-1 mt-3">
                <button
                  type="button"
                  onClick={() => {
                    setDksTravelState({
                      shallow: 1.50,
                      deep: 3.00,
                      focusGroup: 'shallow'
                    });
                  }}
                  className="af-press af-lg-subcard w-full py-1.5 px-2 rounded-[var(--radius-control)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--accent-soft)]/50 hover:border-[var(--accent-color)]/50 border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{t('advanced.restoreDefault', '恢复默认')}</span>
                </button>
                <span className="text-[10px] text-[var(--text-muted)] font-mono tabular-nums">1.50 / 3.00mm</span>
              </div>
            </div>

            {/* 3. 右侧两组 4 框联动输入卡片 */}
            <div {...lg3InsetProps} className={`af-lg-subcard flex-1 min-w-0 bg-[var(--surface-elevated)]/70 rounded-[var(--radius-card)] p-4 border border-[var(--border-hairline)] flex flex-col justify-between gap-4 ${lg3InsetClass}`}>
              <div className="text-center pb-1">
                <div className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                  {dksTravelState.focusGroup === 'shallow' ? (
                    <span>{t('advanced.setInitialPress', '设置（按压起始 / 完全抬起）')}</span>
                  ) : (
                    <span>{t('advanced.setDeepPress', '设置（按压触底 / 触底抬起）')}</span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {dksTravelState.focusGroup === 'shallow'
                    ? t('advanced.dksShallowNotice', 'DKS 浅层动作的触发点 (建议 0.20 ~ 2.00mm)')
                    : t('advanced.dksDeepNotice', 'DKS 深层动作的触发点 (建议 2.00 ~ 3.50mm)')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5 my-auto">
                {/* 按键下压组 */}
                <div className="af-lg-subcard p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] shadow-2xs flex flex-col gap-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)]">
                    <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1">
                      <span className="text-[var(--accent-color)] font-semibold">↓</span> {t('advanced.pressDown', '按键下压')}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">{t('advanced.travelStage', '行程阶段')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {/* 按压起始 */}
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-[10.5px] text-[var(--text-secondary)] truncate">{t('advanced.pressStart', '按压起始')}</span>
                      <div
                        onClick={() => setDksTravelState(p => ({ ...p, focusGroup: 'shallow' }))}
                        className={`flex items-center justify-between bg-[var(--surface-elevated)]/85 border rounded-[var(--radius-control)] px-2 py-1.5 transition-colors cursor-pointer ${
                          dksTravelState.focusGroup === 'shallow'
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25'
                            : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50'
                        }`}
                      >
                        <input
                          type="number"
                          step="0.05"
                          min="0.10"
                          max="3.20"
                          value={dksTravelState.shallow}
                          onFocus={() => setDksTravelState(p => ({ ...p, focusGroup: 'shallow' }))}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v)) {
                              setDksTravelState(p => ({
                                ...p,
                                shallow: Math.min(Math.max(0.10, v), +(p.deep - 0.10).toFixed(2))
                              }));
                            }
                          }}
                          className="w-full min-w-0 border-none outline-none text-xs text-center font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="text-[10px] text-[var(--text-muted)] shrink-0 select-none ml-0.5">mm</span>
                      </div>
                    </div>

                    {/* 按压触底 */}
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-[10.5px] text-[var(--text-secondary)] truncate">{t('advanced.pressBottom', '按压触底')}</span>
                      <div
                        onClick={() => setDksTravelState(p => ({ ...p, focusGroup: 'deep' }))}
                        className={`flex items-center justify-between bg-[var(--surface-elevated)]/85 border rounded-[var(--radius-control)] px-2 py-1.5 transition-colors cursor-pointer ${
                          dksTravelState.focusGroup === 'deep'
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25'
                            : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50'
                        }`}
                      >
                        <input
                          type="number"
                          step="0.05"
                          min="0.20"
                          max="3.50"
                          value={dksTravelState.deep}
                          onFocus={() => setDksTravelState(p => ({ ...p, focusGroup: 'deep' }))}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v)) {
                              setDksTravelState(p => ({
                                ...p,
                                deep: Math.max(Math.min(3.50, v), +(p.shallow + 0.10).toFixed(2))
                              }));
                            }
                          }}
                          className="w-full min-w-0 border-none outline-none text-xs text-center font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="text-[10px] text-[var(--text-muted)] shrink-0 select-none ml-0.5">mm</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 按键释放组 */}
                <div className="af-lg-subcard p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] shadow-2xs flex flex-col gap-2.5">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)]">
                    <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1">
                      <span className="text-emerald-500 font-semibold">↑</span> {t('advanced.keyRelease', '按键释放')}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">{t('advanced.travelStage', '行程阶段')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {/* 触底抬起 */}
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-[10.5px] text-[var(--text-secondary)] truncate">{t('advanced.releaseBottom', '触底抬起')}</span>
                      <div
                        onClick={() => setDksTravelState(p => ({ ...p, focusGroup: 'deep' }))}
                        className={`flex items-center justify-between bg-[var(--surface-elevated)]/85 border rounded-[var(--radius-control)] px-2 py-1.5 transition-colors cursor-pointer ${
                          dksTravelState.focusGroup === 'deep'
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25'
                            : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50'
                        }`}
                      >
                        <input
                          type="number"
                          step="0.05"
                          min="0.20"
                          max="3.50"
                          value={dksTravelState.deep}
                          onFocus={() => setDksTravelState(p => ({ ...p, focusGroup: 'deep' }))}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v)) {
                              setDksTravelState(p => ({
                                ...p,
                                deep: Math.max(Math.min(3.50, v), +(p.shallow + 0.10).toFixed(2))
                              }));
                            }
                          }}
                          className="w-full min-w-0 border-none outline-none text-xs text-center font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="text-[10px] text-[var(--text-muted)] shrink-0 select-none ml-0.5">mm</span>
                      </div>
                    </div>

                    {/* 完全抬起 */}
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-[10.5px] text-[var(--text-secondary)] truncate">{t('advanced.releaseFull', '完全抬起')}</span>
                      <div
                        onClick={() => setDksTravelState(p => ({ ...p, focusGroup: 'shallow' }))}
                        className={`flex items-center justify-between bg-[var(--surface-elevated)]/85 border rounded-[var(--radius-control)] px-2 py-1.5 transition-colors cursor-pointer ${
                          dksTravelState.focusGroup === 'shallow'
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25'
                            : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50'
                        }`}
                      >
                        <input
                          type="number"
                          step="0.05"
                          min="0.10"
                          max="3.20"
                          value={dksTravelState.shallow}
                          onFocus={() => setDksTravelState(p => ({ ...p, focusGroup: 'shallow' }))}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v)) {
                              setDksTravelState(p => ({
                                ...p,
                                shallow: Math.min(Math.max(0.10, v), +(p.deep - 0.10).toFixed(2))
                              }));
                            }
                          }}
                          className="w-full min-w-0 border-none outline-none text-xs text-center font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="text-[10px] text-[var(--text-muted)] shrink-0 select-none ml-0.5">mm</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-[var(--text-muted)] text-center pt-1 border-t border-[var(--border-hairline)]">
                {t('advanced.dksLinkedPairHint', '拖动标尺游标或直接输入数值，下压与抬起浅/深行程自动联动')}
              </div>
            </div>
          </div>
        </Modal>,
        document.body
      )}

      {/* MT 触发时间弹窗 (Portal Modal) */}
      {typeof document !== 'undefined' && createPortal(
        <Modal
          open={showMtTimeModal}
          onClose={() => setShowMtTimeModal(false)}
          size="sm"
          className="!max-w-[440px]"
          title={t('advanced.triggerTime', '触发时间')}
          subtitle={t('advanced.mtTimeModalSubtitle', '设置单击与长按的判定阈值 (50ms - 800ms)')}
          data-testid="mt-time-modal"
          footer={
            <div {...lg3GroupProps} className={`flex items-center gap-2.5 ${lg3GroupClass}`}>
              <button
                type="button"
                onClick={() => setShowMtTimeModal(false)}
                className="af-press af-lg-subcard px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/45 border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
              >
                {t('advanced.cancelBtn', '取消')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMtState(p => ({ ...p, threshold: tempMtThreshold }));
                  setShowMtTimeModal(false);
                  addToast({ message: t('advanced.holdThresholdSetToast', { val: tempMtThreshold }), type: 'info' });
                }}
                className="af-press px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] text-xs font-semibold transition-[filter,transform] shadow-xs cursor-pointer"
              >
                {t('advanced.confirmBtn', '确认')}
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <Slider
              variant="hybrid"
              min={50}
              max={800}
              step={10}
              value={tempMtThreshold}
              onChange={(val) => setTempMtThreshold(Math.max(50, Math.min(800, Math.round(Number(val) || 50))))}
              label={t('advanced.triggerTime', '触发时间')}
              valueDisplay={`${tempMtThreshold}ms`}
            />

            <div {...lg3InsetProps} className={`af-lg-subcard flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] ${lg3InsetClass}`}>
              <span className="text-xs text-[var(--text-secondary)]">
                {t('advanced.exactValueLabel', '精确数值')} <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">(50 ~ 800ms)</span>
              </span>
              <div className="flex items-center gap-1.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] px-2.5 py-1 focus-within:border-[var(--accent-color)] focus-within:ring-2 focus-within:ring-[var(--accent-color)]/20 transition-colors shrink-0">
                <input
                  type="number"
                  min={50}
                  max={800}
                  step={10}
                  value={tempMtThreshold}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val)) {
                      setTempMtThreshold(Math.max(50, Math.min(800, val)));
                    } else {
                      setTempMtThreshold(50);
                    }
                  }}
                  className="w-14 text-center text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="text-xs font-semibold text-[var(--text-muted)] select-none">ms</span>
              </div>
            </div>
          </div>
        </Modal>,
        document.body
      )}

      {/* END 触发延迟弹窗 (Portal Modal) */}
      {typeof document !== 'undefined' && createPortal(
        <Modal
          open={showEndDelayModal}
          onClose={() => setShowEndDelayModal(false)}
          size="sm"
          className="!max-w-[440px]"
          title={t('advanced.triggerDelay', '触发延迟')}
          subtitle={t('advanced.endDelayModalSubtitle', '设置松开按键后的触发延迟时间 (0ms - 500ms)')}
          data-testid="end-delay-modal"
          footer={
            <div {...lg3GroupProps} className={`flex items-center gap-2.5 ${lg3GroupClass}`}>
              <button
                type="button"
                onClick={() => setShowEndDelayModal(false)}
                className="af-press af-lg-subcard px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/45 border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
              >
                {t('advanced.cancelBtn', '取消')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEndState(p => ({ ...p, delay: tempEndDelay }));
                  setShowEndDelayModal(false);
                  addToast({ message: t('advanced.releaseDelaySetToast', { val: tempEndDelay }), type: 'info' });
                }}
                className="af-press px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] text-xs font-semibold transition-[filter,transform] shadow-xs cursor-pointer"
              >
                {t('advanced.confirmBtn', '确认')}
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <Slider
              variant="hybrid"
              min={0}
              max={500}
              step={5}
              value={tempEndDelay}
              onChange={(val) => setTempEndDelay(Math.max(0, Math.min(500, Math.round(Number(val) || 0))))}
              label={t('advanced.triggerDelay', '触发延迟')}
              valueDisplay={`${tempEndDelay}ms`}
            />

            <div {...lg3InsetProps} className={`af-lg-subcard flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] ${lg3InsetClass}`}>
              <span className="text-xs text-[var(--text-secondary)]">
                {t('advanced.exactValueLabel', '精确数值')} <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">(0 ~ 500ms)</span>
              </span>
              <div className="flex items-center gap-1.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] px-2.5 py-1 focus-within:border-[var(--accent-color)] focus-within:ring-2 focus-within:ring-[var(--accent-color)]/20 transition-colors shrink-0">
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={tempEndDelay}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val)) {
                      setTempEndDelay(Math.max(0, Math.min(500, val)));
                    } else {
                      setTempEndDelay(0);
                    }
                  }}
                  className="w-14 text-center text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="text-xs font-semibold text-[var(--text-muted)] select-none">ms</span>
              </div>
            </div>
          </div>
        </Modal>,
        document.body
      )}

      {/* RS 延迟时间弹窗 (Portal Modal) */}
      {typeof document !== 'undefined' && createPortal(
        <Modal
          open={showRsDelayModal}
          onClose={() => setShowRsDelayModal(false)}
          size="sm"
          className="!max-w-[440px]"
          title={t('advanced.delayTime', '延迟时间')}
          subtitle={t('advanced.rsDelayModalSubtitle', '设置急停切换时的防抖延迟 (0ms - 500ms)')}
          data-testid="rs-delay-modal"
          footer={
            <div {...lg3GroupProps} className={`flex items-center gap-2.5 ${lg3GroupClass}`}>
              <button
                type="button"
                onClick={() => setShowRsDelayModal(false)}
                className="af-press af-lg-subcard px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/45 border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
              >
                {t('advanced.cancelBtn', '取消')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRsState(p => ({ ...p, delay: tempRsDelay }));
                  setShowRsDelayModal(false);
                  addToast({ message: t('advanced.delayTimeSetToast', { val: tempRsDelay }), type: 'info' });
                }}
                className="af-press px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] text-xs font-semibold transition-[filter,transform] shadow-xs cursor-pointer"
              >
                {t('advanced.confirmBtn', '确认')}
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <Slider
              variant="hybrid"
              min={0}
              max={500}
              step={5}
              value={tempRsDelay}
              onChange={(val) => setTempRsDelay(Math.max(0, Math.min(500, Math.round(Number(val) || 0))))}
              label={t('advanced.delayTime', '延迟时间')}
              valueDisplay={`${tempRsDelay}ms`}
            />

            <div {...lg3InsetProps} className={`af-lg-subcard flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] ${lg3InsetClass}`}>
              <span className="text-xs text-[var(--text-secondary)]">
                {t('advanced.exactValueLabel', '精确数值')} <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">(0 ~ 500ms)</span>
              </span>
              <div className="flex items-center gap-1.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] px-2.5 py-1 focus-within:border-[var(--accent-color)] focus-within:ring-2 focus-within:ring-[var(--accent-color)]/20 transition-colors shrink-0">
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={tempRsDelay}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setTempRsDelay(isNaN(val) ? 0 : Math.max(0, Math.min(500, val)));
                  }}
                  className="w-14 text-center text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="text-xs font-semibold text-[var(--text-muted)] select-none">ms</span>
              </div>
            </div>
          </div>
        </Modal>,
        document.body
      )}

      {/* SOCD 延迟时间弹窗 (Portal Modal) */}
      {typeof document !== 'undefined' && createPortal(
        <Modal
          open={showSocdDelayModal}
          onClose={() => setShowSocdDelayModal(false)}
          size="sm"
          className="!max-w-[440px]"
          title={t('advanced.delayTime', '延迟时间')}
          subtitle={t('advanced.socdDelayModalSubtitle', '设置反向按键冲突切换的防抖延迟 (0ms - 500ms)')}
          data-testid="socd-delay-modal"
          footer={
            <div {...lg3GroupProps} className={`flex items-center gap-2.5 ${lg3GroupClass}`}>
              <button
                type="button"
                onClick={() => setShowSocdDelayModal(false)}
                className="af-press af-lg-subcard px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/45 border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
              >
                {t('advanced.cancelBtn', '取消')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSocdState(p => ({ ...p, delay: tempSocdDelay }));
                  setShowSocdDelayModal(false);
                  addToast({ message: t('advanced.delayTimeSetToast', { val: tempSocdDelay }), type: 'info' });
                }}
                className="af-press px-6 py-2 rounded-[var(--radius-btn)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] text-xs font-semibold transition-[filter,transform] shadow-xs cursor-pointer"
              >
                {t('advanced.confirmBtn', '确认')}
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <Slider
              variant="hybrid"
              min={0}
              max={500}
              step={5}
              value={tempSocdDelay}
              onChange={(val) => setTempSocdDelay(Math.max(0, Math.min(500, Math.round(Number(val) || 0))))}
              label={t('advanced.delayTime', '延迟时间')}
              valueDisplay={`${tempSocdDelay}ms`}
            />

            <div {...lg3InsetProps} className={`af-lg-subcard flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] ${lg3InsetClass}`}>
              <span className="text-xs text-[var(--text-secondary)]">
                {t('advanced.exactValueLabel', '精确数值')} <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">(0 ~ 500ms)</span>
              </span>
              <div className="flex items-center gap-1.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] px-2.5 py-1 focus-within:border-[var(--accent-color)] focus-within:ring-2 focus-within:ring-[var(--accent-color)]/20 transition-colors shrink-0">
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={tempSocdDelay}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setTempSocdDelay(isNaN(val) ? 0 : Math.max(0, Math.min(500, val)));
                  }}
                  className="w-14 text-center text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)] bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="text-xs font-semibold text-[var(--text-muted)] select-none">ms</span>
              </div>
            </div>
          </div>
        </Modal>,
        document.body
      )}

      {/* 高级键功能原理悬浮窗 (使用 createPortal 挂载到 body，遵循 3 档 data-glass-overlay 体系) */}
      {hoveredPrinciple && getModeInfo(hoveredPrinciple.modeId) && typeof document !== 'undefined' && createPortal(
        <div
          ref={principlePopoverRef}
          id="dksPrinciplePopover"
          onMouseEnter={handlePopoverMouseEnter}
          onMouseLeave={handlePopoverMouseLeave}
          style={{
            top: `${hoveredPrinciple.coords.top}px`,
            left: `${hoveredPrinciple.coords.left}px`,
          }}
          className="af-lg-popover af-lg-panel af-squircle af-popover-enter fixed z-[9999] w-[400px] p-4 rounded-[var(--radius-card)] bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-[var(--border-hairline)] shadow-2xl select-none text-left flex flex-col gap-2.5 pointer-events-auto"
        >
          {/* 顶栏：图标 + 标题 */}
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-color)]/30 flex items-center justify-center shrink-0">
                <Info className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
              </div>
              <span className="font-title text-[15px] tracking-wide text-[var(--text-primary)] font-semibold">
                {getModeInfo(hoveredPrinciple.modeId).title} {t('advanced.principleTitleSuffix', '原理说明')}
              </span>
            </div>
            <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[10.5px] font-mono font-semibold text-[var(--accent-color)] border border-[var(--accent-color)]/25">
              {hoveredPrinciple.modeId}
            </span>
          </div>

          {/* 原理副标题 */}
          <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
            {getModeInfo(hoveredPrinciple.modeId).principle}
          </div>

          {/* 统一动态原理演示舞台 */}
          <AdvancedKeyDemoStage mode={hoveredPrinciple.modeId} />

          {/* 功能特性要点列表 */}
          <div {...lg3InsetProps} className={`af-lg-subcard p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] flex flex-col gap-1.5 ${lg3InsetClass}`}>
            {Array.isArray(getModeInfo(hoveredPrinciple.modeId)?.features) && getModeInfo(hoveredPrinciple.modeId).features.map((ft, i) => (
              <div key={i} className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5 leading-snug">
                <span className="text-[var(--accent-color)] font-semibold leading-none select-none mt-0.5">•</span>
                <span>{ft}</span>
              </div>
            ))}
          </div>

          {/* 警告 / 贴士条 */}
          {getModeInfo(hoveredPrinciple.modeId).tip && (
            <div className="text-[11px] text-amber-700 dark:text-amber-400 bg-amber-500/10 p-2.5 rounded-[var(--radius-subcard)] border border-amber-500/30 leading-relaxed flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" strokeWidth={1.75} />
              <span>{getModeInfo(hoveredPrinciple.modeId).tip}</span>
            </div>
          )}
        </div>,
        document.body
      )}

    </div>
  );
}
