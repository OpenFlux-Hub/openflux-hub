import React, { useState, useEffect, useContext, useMemo, useRef, useCallback } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Info,
  Check,
  X,
  Edit2,
  ArrowLeftRight,
  Zap,
  MousePointerClick,
  Repeat,
  CornerUpRight,
  Keyboard,
  Sliders,
  Lightbulb,
  HelpCircle,
  AlertTriangle,
  ChevronUp,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import {
  useI18n,
  ThemeContext,
  Modal,
  Slider,
  HostOverlayPortal,
  AdvancedKeyDemoStage,
} from './LocalHostBridge.jsx';
import { webCodeToHidUsage } from '../services/mchoseKeycodeMapper.js';

const ADV_TYPES = [
  {
    id: 'SOCD',
    nameKey: 'mchose.advSocd',
    fallbackName: '设定优先 (SOCD)',
    descKey: 'mchose.advSocdDesc',
    fallbackDesc: '智能处理反向按键冲突，提升竞技急停精度',
    paired: true,
    icon: ArrowLeftRight,
    principle: '同时按下两个反向移动键时按优先级裁决触发',
    features: [
      '后按优先：按住 A 不松再按 D 时自动切换触发 D',
      '支持后按优先、主键优先、配对键优先、中立抵消四种模式',
    ],
    tip: '部分竞技游戏对 SOCD 规则有限制，请结合游戏赛事规范开启。',
  },
  {
    id: 'RS',
    nameKey: 'mchose.advRs',
    fallbackName: '极速切换 (RS)',
    descKey: 'mchose.advRsDesc',
    fallbackDesc: '两个按键中会优先触发按下更深的按键',
    paired: true,
    icon: Zap,
    principle: '实时比较配对双键的磁轴下压深度并优先触发更深者',
    features: [
      '两个按键同时按压时，下压行程更深的按键优先触发',
      '松开更深按键后立即恢复另一个按键，适用于 FPS 急停控制',
    ],
    tip: '建议配对 A/D 或 W/S 等反向方向键使用。',
  },
  {
    id: 'DKS',
    nameKey: 'mchose.advDks',
    fallbackName: '动态键程 (DKS)',
    descKey: 'mchose.advDksDesc',
    fallbackDesc: '单键按压与释放四个行程点位分别映射不同动作',
    paired: false,
    icon: Layers,
    principle: '通过按下两段与抬起两段行程实现单键四阶多重触发',
    features: [
      '可在按下1、按下2、抬起1、抬起2四个行程点绑定多达 4 组目标键',
      '支持轻按静步、深按冲刺或一键组合连招',
    ],
    tip: '合理拉开按下1与按下2的行程间距可减少误触。',
  },
  {
    id: 'MT',
    nameKey: 'mchose.advMt',
    fallbackName: '双作用按键 (MT)',
    descKey: 'mchose.advMtDesc',
    fallbackDesc: '同一按键区分快速单击与长按触发不同键值',
    paired: false,
    icon: MousePointerClick,
    principle: '根据按键持续时间区分单击与长按输出两套键值',
    features: [
      '快速按下松开（小于设定时长）触发单击键值',
      '持续按住超过设定时长（50–800ms）触发长按键值',
    ],
    tip: '常用 180–240ms 阈值兼顾打字响应与长按稳定性。',
  },
  {
    id: 'TGL',
    nameKey: 'mchose.advTgl',
    fallbackName: '切换开关 (TGL)',
    descKey: 'mchose.advTglDesc',
    fallbackDesc: '按压按键一次保持持续触发，再次按压解除锁定',
    paired: false,
    icon: Repeat,
    principle: '将按键变为自锁开关状态，减少长时间按住疲劳',
    features: [
      '点按一次锁定目标键值持续输出',
      '再次点按立即释放目标键值',
    ],
    tip: '适用于持续奔跑、持续静步或辅助锁定场景。',
  },
  {
    id: 'LT',
    nameKey: 'mchose.advLt',
    fallbackName: '单键反向急停 (LT)',
    descKey: 'mchose.advLtDesc',
    fallbackDesc: '选择两个按键，松开其中一个时自动触发另一个',
    paired: true,
    icon: CornerUpRight,
    principle: '选择两个方向键配对，松开其中一个时自动反向点按另一个实现急停',
    features: [
      '向左移动松开 A 键瞬间自动点按 D 键，快速抵消惯性',
      '向右移动松开 D 键瞬间自动点按 A 键，准星立刻收缩',
    ],
    tip: '适用于 CS2 / 无畏契约等需要急停控枪的竞技 FPS 游戏。',
  },
];

const MAX_BINDINGS = 40;
const DKS_MIN_MM = 0.2;
const DKS_MAX_MM = 3.4;
const DKS_SPAN_MM = DKS_MAX_MM - DKS_MIN_MM;
const DEFAULT_DKS_POINTS = [1.0, 2.8, 2.8, 1.0];

const DKS_NODE_COLS = [
  { bit: 0, label: '按下1', stageShort: '初压' },
  { bit: 2, label: '按下2', stageShort: '深压' },
  { bit: 4, label: '抬起1', stageShort: '初放' },
  { bit: 6, label: '抬起2', stageShort: '全放' },
];

const DKS_ROW_STAGE_NAMES = ['初压', '深压', '初放', '全放'];

const DEFAULT_DKS_ROWS = [
  { keyId: '', nodes: [true, false, false, false] },
  { keyId: '', nodes: [false, true, false, false] },
  { keyId: '', nodes: [false, false, false, false] },
  { keyId: '', nodes: [false, false, false, false] },
];

// 与星闪 1:1 统一的右侧 9 列标准字符库矩阵
const BASIC_KEY_MATRIX = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'],
  ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '1!'],
  ['2@', '3#', '4$', '5%', '6^', '7&', '8*', '9(', '0)'],
  ['Space', '-_', '=+', '[{', ']}', '\\|', '#~', ';:', '\'"'],
  ['`~', ',<', '.>', '/?', '→', '←', '↓', '↑', 'Enter'],
  ['Tab', 'Caps', 'Shift', 'Ctrl', 'Win', 'Alt', 'Backspace', 'Del', 'Esc'],
];

const EXTENDED_KEY_MATRIX = [
  ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'],
  ['F9', 'F10', 'F11', 'F12', 'PrtScr', 'Scroll', 'Pause', 'Ins', 'Home'],
  ['PgUp', 'End', 'PgDn', 'R-Shift', 'R-Ctrl', 'R-Alt', 'Menu', 'NumLock', 'Numpad0'],
];

const PALETTE_TOKEN_TO_WEBCODE = {
  '1!': 'Digit1',
  '2@': 'Digit2',
  '3#': 'Digit3',
  '4$': 'Digit4',
  '5%': 'Digit5',
  '6^': 'Digit6',
  '7&': 'Digit7',
  '8*': 'Digit8',
  '9(': 'Digit9',
  '0)': 'Digit0',
  Space: 'Space',
  '-_': 'Minus',
  '=+': 'Equal',
  '[{': 'BracketLeft',
  ']}': 'BracketRight',
  '\\|': 'Backslash',
  '#~': 'Backslash',
  ';:': 'Semicolon',
  '\'"': 'Quote',
  '`~': 'Backquote',
  ',<': 'Comma',
  '.>': 'Period',
  '/?': 'Slash',
  '→': 'ArrowRight',
  '←': 'ArrowLeft',
  '↓': 'ArrowDown',
  '↑': 'ArrowUp',
  Enter: 'Enter',
  Tab: 'Tab',
  Caps: 'CapsLock',
  Shift: 'ShiftLeft',
  Ctrl: 'ControlLeft',
  Win: 'MetaLeft',
  Alt: 'AltLeft',
  'R-Shift': 'ShiftRight',
  'R-Ctrl': 'ControlRight',
  'R-Alt': 'AltRight',
  Backspace: 'Backspace',
  Del: 'Delete',
  Esc: 'Escape',
  PrtScr: 'PrintScreen',
  Scroll: 'ScrollLock',
  Pause: 'Pause',
  Ins: 'Insert',
  Home: 'Home',
  PgUp: 'PageUp',
  End: 'End',
  PgDn: 'PageDown',
  Menu: 'ContextMenu',
  NumLock: 'NumLock',
  Numpad0: 'Numpad0',
};

const WEBCODE_TO_SHORT_LABEL = {
  Space: 'Space',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  Comma: ',',
  Period: '.',
  Slash: '/',
  ArrowRight: '→',
  ArrowLeft: '←',
  ArrowDown: '↓',
  ArrowUp: '↑',
  Enter: 'Enter',
  Tab: 'Tab',
  CapsLock: 'Caps',
  ShiftLeft: 'Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'R-Ctrl',
  MetaLeft: 'Win',
  AltLeft: 'Alt',
  AltRight: 'R-Alt',
  Backspace: 'Bksp',
  Delete: 'Del',
  Escape: 'Esc',
  PrintScreen: 'PrtSc',
  ScrollLock: 'ScrLk',
  Pause: 'Pause',
  Insert: 'Ins',
  Home: 'Home',
  PageUp: 'PgUp',
  End: 'End',
  PageDown: 'PgDn',
  ContextMenu: 'Menu',
  NumLock: 'Num',
  Numpad0: 'Num0',
};

function paletteTokenToWebCode(token) {
  if (!token) return '';
  const str = String(token).trim();
  if (/^[A-Z]$/.test(str)) return `Key${str}`;
  if (/^F([1-9]|1[0-2])$/.test(str)) return str;
  if (PALETTE_TOKEN_TO_WEBCODE[str]) return PALETTE_TOKEN_TO_WEBCODE[str];
  if (/^(Key[A-Z]|Digit\d|F\d+|Arrow|Shift|Control|Alt|Meta|Space|Enter|Tab|Escape|Backspace|Delete)/.test(str)) {
    return str;
  }
  return str;
}

function webCodeToShortLabel(code) {
  if (!code) return '';
  const str = String(code);
  if (str.startsWith('Key')) return str.slice(3);
  if (str.startsWith('Digit')) return str.slice(5);
  return WEBCODE_TO_SHORT_LABEL[str] || str;
}

function renderPaletteKeyLabel(token) {
  const s = String(token || '');
  if (s === 'Backspace') return <span className="text-[9.5px] leading-none">Bksp</span>;
  if (s === 'NumLock') return <span className="text-[8.5px] leading-none">Num</span>;
  if (s.length >= 5) return <span className="text-[9.5px] leading-none">{s}</span>;
  if (s.length >= 3) return <span className="text-[10.5px] leading-none">{s}</span>;
  return <span className="text-[12px] leading-none">{s}</span>;
}

function buildDksActionMask(nodes) {
  let mask = 0;
  DKS_NODE_COLS.forEach((col, idx) => {
    if (nodes[idx]) mask |= 1 << col.bit;
  });
  return mask;
}

function parseDksActionMask(mask) {
  const m = Number(mask) || 0;
  return DKS_NODE_COLS.map(
    (col) => Boolean(m & (1 << col.bit)) || Boolean(m & (1 << (col.bit + 1)))
  );
}

function clampMm(val, min = DKS_MIN_MM, max = DKS_MAX_MM) {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.round(Math.max(min, Math.min(max, num)) * 10) / 10;
}

function formatPhysicalKeyName(e) {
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

/**
 * 弹窗内嵌 2D 霍尔磁轴行程动态剖面（纯 SVG，零外部依赖，与 .afext 扩展沙箱 100% 兼容）
 */
function DksSwitchPreviewSvg({ travel = 1.0, maxTravel = 3.4 }) {
  const depthRatio = Math.max(0, Math.min(1, Number(travel) / Math.max(0.1, maxTravel)));
  const stemOffsetPx = Math.round(depthRatio * 28);
  return (
    <svg width="136" height="156" viewBox="0 0 100 116" fill="none" aria-hidden="true">
      <rect
        x="18"
        y="46"
        width="64"
        height="52"
        rx="10"
        fill="var(--surface-card)"
        stroke="var(--border-hairline)"
        strokeWidth="1.6"
      />
      <rect
        x="26"
        y="52"
        width="48"
        height="40"
        rx="6"
        fill="var(--surface-elevated)"
        stroke="var(--border-hairline)"
        strokeWidth="1"
      />
      <path
        d={`M42 ${56 + Math.round(stemOffsetPx * 0.45)} L58 ${63 + Math.round(stemOffsetPx * 0.35)} L42 ${70 + Math.round(stemOffsetPx * 0.25)} L58 ${77 + Math.round(stemOffsetPx * 0.15)} L42 86`}
        stroke="var(--text-muted)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.65"
      />
      <g
        style={{
          transform: `translateY(${stemOffsetPx}px)`,
          transition: 'transform 85ms ease-out',
        }}
      >
        <rect
          x="30"
          y="12"
          width="40"
          height="32"
          rx="5"
          fill="var(--surface-card)"
          stroke="var(--accent-color)"
          strokeWidth="1.8"
        />
        <rect x="46" y="17" width="8" height="20" rx="2" fill="var(--accent-color)" />
        <rect x="40" y="23" width="20" height="8" rx="2" fill="var(--accent-color)" />
        <rect
          x="41"
          y="44"
          width="18"
          height="11"
          rx="2.5"
          fill="var(--accent-color)"
          opacity="0.9"
        />
      </g>
      <rect
        x="37"
        y="102"
        width="26"
        height="7"
        rx="2.5"
        fill="var(--accent-color)"
        opacity="0.82"
      />
    </svg>
  );
}

export default function MchoseAdvancedTab({
  bindings = [],
  supportedTypes = null,
  selectedKeyIndex = null,
  selectedKeyLabel = '',
  allKeys = [],
  isBusy = false,
  onSelectCanvasKey,
  onAddOrUpdateBinding,
  onDeleteBinding,
  onClearAllBindings,
}) {
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const visibleTypes = useMemo(() => {
    if (!Array.isArray(supportedTypes) || supportedTypes.length === 0) return ADV_TYPES;
    const allowSet = new Set(supportedTypes.map((s) => String(s).toUpperCase()));
    const filtered = ADV_TYPES.filter((item) => allowSet.has(item.id));
    return filtered.length > 0 ? filtered : ADV_TYPES;
  }, [supportedTypes]);

  // 与星闪完全一致的双视图结构：overview（三栏总览） <-> editor（单页编辑 + 右侧基本字符抽屉）
  const [viewMode, setViewMode] = useState('overview');
  const [draftType, setDraftType] = useState(() => visibleTypes[0]?.id || 'SOCD');
  const [editingBindingRef, setEditingBindingRef] = useState(null);
  const [activeSlot, setActiveSlot] = useState(null);
  const [activeAccordion, setActiveAccordion] = useState('basic');

  // 编辑器按键草稿状态
  const [primaryKeyIndex, setPrimaryKeyIndex] = useState(null);
  const [pairKeyIndex, setPairKeyIndex] = useState(null);
  const [socdMode, setSocdMode] = useState('last');
  const [mtClickKeyId, setMtClickKeyId] = useState('');
  const [mtHoldKeyId, setMtHoldKeyId] = useState('');
  const [mtHoldMs, setMtHoldMs] = useState(200);
  const [tglTargetKeyId, setTglTargetKeyId] = useState('');

  // DKS 迈从 4 独立行程档位 [按下1, 按下2, 抬起1, 抬起2] + 4 行动作矩阵 + 行程设置弹窗
  const [dksPoints, setDksPoints] = useState(DEFAULT_DKS_POINTS);
  const [dksRows, setDksRows] = useState(DEFAULT_DKS_ROWS);
  const [showDksTravelModal, setShowDksTravelModal] = useState(false);
  const [dksFocusIdx, setDksFocusIdx] = useState(0);
  const [dksLinkSymmetric, setDksLinkSymmetric] = useState(true);

  // DKS 轨道拖拽连线状态
  const dksDragRef = useRef({ isDown: false, rowIdx: -1, startCol: -1, lastCol: -1, targetVal: true, moved: false });
  const [dksDragUi, setDksDragUi] = useState({ active: false, rowIdx: -1, startCol: -1, currCol: -1 });

  // DKS 垂直标尺双游标拖拽
  const dksRulerRef = useRef(null);
  const dksRulerDragRef = useRef(null);

  // 常驻实时物理按键测试看板（总览页右栏）
  const [pressedKeys, setPressedKeys] = useState(() => new Set());
  const [releasedKeys, setReleasedKeys] = useState([]);

  // 悬停原理说明卡（纯 React 容器内定位，不引入 react-dom）
  const [hoveredPrinciple, setHoveredPrinciple] = useState(null);
  const hoverTimerRef = useRef(null);
  const panelRef = useRef(null);
  const prevCanvasKeyRef = useRef(selectedKeyIndex);

  useEffect(() => {
    if (!visibleTypes.some((item) => item.id === draftType)) {
      setDraftType(visibleTypes[0]?.id || 'SOCD');
    }
  }, [visibleTypes, draftType]);

  const currentTypeDef = visibleTypes.find((item) => item.id === draftType) || visibleTypes[0];

  const resolveKeyMetaByIndex = useCallback(
    (idx) => {
      if (idx === null || idx === undefined) return null;
      return allKeys.find((k) => k.index === idx) || null;
    },
    [allKeys]
  );

  const resolveKeyLabel = useCallback(
    (idx) => {
      if (idx === null || idx === undefined) return '';
      const found = allKeys.find((k) => k.index === idx);
      return found?.label || `#${idx}`;
    },
    [allKeys]
  );

  const findCanvasKeyByWebCode = useCallback(
    (webCode, fallbackToken = '') => {
      if (!allKeys.length) return null;
      const direct = allKeys.find((k) => k.id === webCode);
      if (direct) return direct;
      const shortLbl = webCodeToShortLabel(webCode).toUpperCase();
      const tokUpper = String(fallbackToken || '').toUpperCase();
      return (
        allKeys.find((k) => String(k.label || '').toUpperCase() === shortLbl) ||
        allKeys.find((k) => tokUpper && String(k.label || '').toUpperCase() === tokUpper) ||
        null
      );
    },
    [allKeys]
  );

  // 统一把「右侧字符库 / 拖拽」分配到当前激活槽位
  const assignTokenToSlot = useCallback(
    (rawToken, explicitSlot = null) => {
      const slot = explicitSlot || activeSlot;
      if (!slot) return;
      const webCode = paletteTokenToWebCode(rawToken);
      if (!webCode) return;

      if (slot === 'bind1') {
        const matched = findCanvasKeyByWebCode(webCode, rawToken);
        if (matched) {
          setPrimaryKeyIndex(matched.index);
          onSelectCanvasKey?.(matched.index);
          if (currentTypeDef?.paired && pairKeyIndex === null) {
            setActiveSlot('bind2');
          } else {
            setActiveSlot(null);
          }
        }
        return;
      }
      if (slot === 'bind2') {
        const matched = findCanvasKeyByWebCode(webCode, rawToken);
        if (matched && matched.index !== primaryKeyIndex) {
          setPairKeyIndex(matched.index);
          setActiveSlot(null);
        }
        return;
      }
      if (slot === 'main_bind') {
        const matched = findCanvasKeyByWebCode(webCode, rawToken);
        if (matched) {
          setPrimaryKeyIndex(matched.index);
          onSelectCanvasKey?.(matched.index);
          if (draftType === 'TGL' && !tglTargetKeyId && matched.id) {
            setTglTargetKeyId(matched.id);
          }
          setActiveSlot(null);
        }
        return;
      }
      if (slot === 'mt_tap') {
        setMtClickKeyId(webCode);
        setActiveSlot(mtHoldKeyId ? null : 'mt_hold');
        return;
      }
      if (slot === 'mt_hold') {
        setMtHoldKeyId(webCode);
        setActiveSlot(null);
        return;
      }
      if (slot === 'tgl_target') {
        setTglTargetKeyId(webCode);
        setActiveSlot(null);
        return;
      }
      if (slot.startsWith('dks_row_')) {
        const rowIdx = Number(slot.slice('dks_row_'.length));
        if (Number.isInteger(rowIdx) && rowIdx >= 0 && rowIdx < 4) {
          setDksRows((prev) =>
            prev.map((row, i) => (i === rowIdx ? { ...row, keyId: webCode } : row))
          );
          setActiveSlot(null);
        }
      }
    },
    [
      activeSlot,
      currentTypeDef,
      draftType,
      findCanvasKeyByWebCode,
      mtHoldKeyId,
      onSelectCanvasKey,
      pairKeyIndex,
      primaryKeyIndex,
      tglTargetKeyId,
    ]
  );

  // 当在编辑页点击上方真实键盘画布时，联动填入当前激活的槽位
  useEffect(() => {
    if (viewMode !== 'editor') {
      prevCanvasKeyRef.current = selectedKeyIndex;
      return;
    }
    if (selectedKeyIndex === null || selectedKeyIndex === prevCanvasKeyRef.current) return;
    prevCanvasKeyRef.current = selectedKeyIndex;

    const keyMeta = resolveKeyMetaByIndex(selectedKeyIndex);
    const webCode = keyMeta?.id || '';
    const slot = activeSlot || (currentTypeDef?.paired ? 'bind1' : 'main_bind');

    if (slot === 'bind1') {
      setPrimaryKeyIndex(selectedKeyIndex);
      if (currentTypeDef?.paired && pairKeyIndex === null) {
        setActiveSlot('bind2');
      } else {
        setActiveSlot(null);
      }
    } else if (slot === 'bind2') {
      if (selectedKeyIndex !== primaryKeyIndex) {
        setPairKeyIndex(selectedKeyIndex);
        setActiveSlot(null);
      }
    } else if (slot === 'main_bind') {
      setPrimaryKeyIndex(selectedKeyIndex);
      if (draftType === 'TGL' && !tglTargetKeyId && webCode) {
        setTglTargetKeyId(webCode);
      }
      setActiveSlot(null);
    } else if (webCode) {
      assignTokenToSlot(webCode, slot);
    }
  }, [
    viewMode,
    selectedKeyIndex,
    activeSlot,
    currentTypeDef,
    pairKeyIndex,
    primaryKeyIndex,
    draftType,
    tglTargetKeyId,
    resolveKeyMetaByIndex,
    assignTokenToSlot,
  ]);

  // 实时物理键盘测试监听（失焦自动清空防粘连）
  useEffect(() => {
    const handleKeyDown = (e) => {
      const label = formatPhysicalKeyName(e);
      if (!label) return;
      setPressedKeys((prev) => {
        if (prev.has(label)) return prev;
        const next = new Set(prev);
        next.add(label);
        return next;
      });
    };
    const handleKeyUp = (e) => {
      const label = formatPhysicalKeyName(e);
      if (!label) return;
      setPressedKeys((prev) => {
        if (!prev.has(label)) return prev;
        const next = new Set(prev);
        next.delete(label);
        return next;
      });
      setReleasedKeys((prev) => [label, ...prev.filter((k) => k !== label)].slice(0, 8));
    };
    const handleBlur = () => {
      setPressedKeys(new Set());
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      setHoveredPrinciple(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  // DKS 轨道全局拖拽抬起清理
  useEffect(() => {
    const onMouseUp = () => {
      if (!dksDragRef.current.isDown) return;
      dksDragRef.current.isDown = false;
      setDksDragUi({ active: false, rowIdx: -1, startCol: -1, currCol: -1 });
    };
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  }, []);

  // DKS 行程更新（支持对称联动或 4 点独立微调）
  const updateDksPoint = useCallback(
    (idx, rawValue) => {
      const val = clampMm(rawValue);
      setDksPoints((prev) => {
        const next = [...prev];
        if (dksLinkSymmetric) {
          if (idx === 0 || idx === 3) {
            const safeShallow = Math.min(val, clampMm(next[1] - 0.1));
            next[0] = safeShallow;
            next[3] = safeShallow;
          } else {
            const safeDeep = Math.max(val, clampMm(next[0] + 0.1));
            next[1] = safeDeep;
            next[2] = safeDeep;
          }
        } else {
          next[idx] = val;
          if (idx === 0 && next[0] >= next[1]) {
            next[1] = clampMm(next[0] + 0.1);
          } else if (idx === 1 && next[1] <= next[0]) {
            next[0] = clampMm(next[1] - 0.1);
          } else if (idx === 2 && next[2] <= next[3]) {
            next[3] = clampMm(next[2] - 0.1);
          } else if (idx === 3 && next[3] >= next[2]) {
            next[2] = clampMm(next[3] + 0.1);
          }
        }
        return next;
      });
    },
    [dksLinkSymmetric]
  );

  // DKS 标尺双游标拖动
  useEffect(() => {
    if (!showDksTravelModal) return undefined;
    const handlePointerMove = (e) => {
      const target = dksRulerDragRef.current;
      const track = dksRulerRef.current;
      if (!target || !track) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      const mmVal = clampMm(DKS_MIN_MM + ratio * DKS_SPAN_MM);
      updateDksPoint(target === 'shallow' ? 0 : 1, mmVal);
    };
    const handlePointerUp = () => {
      dksRulerDragRef.current = null;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [showDksTravelModal, updateDksPoint]);

  const handleHoverStart = (modeId, anchorEl) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const delay = hoveredPrinciple ? 80 : 240;
    hoverTimerRef.current = setTimeout(() => {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1366;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 860;
      const popW = 388;
      const popH = 400;
      let left = rect.right + 12;
      if (left + popW > vw - 16) {
        if (rect.left - popW - 12 >= 16) {
          left = rect.left - popW - 12;
        } else {
          left = Math.max(16, vw - popW - 16);
        }
      }
      const top = Math.max(16, Math.min(rect.top - 12, Math.max(16, vh - popH - 16)));
      setHoveredPrinciple({ modeId, coords: { top, left } });
    }, delay);
  };

  const handleHoverEnd = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setHoveredPrinciple(null);
    }, 120);
  };

  const quickPairs = useMemo(() => {
    const findIdx = (id) => allKeys.find((k) => k.id === id)?.index;
    return [
      { label: 'A + D', k1: findIdx('KeyA'), k2: findIdx('KeyD') },
      { label: 'W + S', k1: findIdx('KeyW'), k2: findIdx('KeyS') },
      { label: 'Q + E', k1: findIdx('KeyQ'), k2: findIdx('KeyE') },
    ].filter((p) => p.k1 != null && p.k2 != null);
  }, [allKeys]);

  const handleOpenNewConfig = (typeId) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setHoveredPrinciple(null);
    const typeMeta = visibleTypes.find((item) => item.id === typeId) || visibleTypes[0];
    setDraftType(typeId);
    setEditingBindingRef(null);
    setPrimaryKeyIndex(selectedKeyIndex ?? null);
    setPairKeyIndex(null);
    setSocdMode('last');
    setMtClickKeyId('');
    setMtHoldKeyId('');
    setMtHoldMs(200);
    const initMeta = resolveKeyMetaByIndex(selectedKeyIndex);
    setTglTargetKeyId(initMeta?.id || '');
    setDksPoints([...DEFAULT_DKS_POINTS]);
    setDksRows(DEFAULT_DKS_ROWS.map((r) => ({ keyId: r.keyId, nodes: [...r.nodes] })));
    setDksLinkSymmetric(true);
    setActiveAccordion('basic');
    setActiveSlot(typeMeta?.paired ? (selectedKeyIndex !== null ? 'bind2' : 'bind1') : selectedKeyIndex !== null ? null : 'main_bind');
    setViewMode('editor');
  };

  const handleLoadBindingForEdit = (b) => {
    if (!b) return;
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setHoveredPrinciple(null);
    setDraftType(b.type || 'SOCD');
    setEditingBindingRef(b);
    setPrimaryKeyIndex(b.keyIndex ?? null);
    if (b.keyIndex !== undefined && b.keyIndex !== null) {
      onSelectCanvasKey?.(b.keyIndex);
    }
    setPairKeyIndex(b.pairKeyIndex ?? null);
    setSocdMode(b.socdMode || 'last');
    setMtHoldMs(b.holdTimeMs ? Number(b.holdTimeMs) : 200);
    setMtClickKeyId(b.clickKeyId || '');
    setMtHoldKeyId(b.holdKeyId || '');
    setTglTargetKeyId(b.targetKeyId || '');
    if (Array.isArray(b.points) && b.points.length === 4) {
      setDksPoints(b.points.map((v) => clampMm(v)));
    } else if (Array.isArray(b.dksPoints) && b.dksPoints.length === 4) {
      setDksPoints(b.dksPoints.map((v) => clampMm(v)));
    } else {
      setDksPoints([...DEFAULT_DKS_POINTS]);
    }
    if (Array.isArray(b.actions) && b.actions.length > 0) {
      setDksRows(
        Array.from({ length: 4 }, (_, i) => {
          const act = b.actions[i];
          return {
            keyId: act?.keyId || act?.key?.webCode || '',
            nodes: parseDksActionMask(act?.actionMask ?? 0),
          };
        })
      );
    } else {
      setDksRows(DEFAULT_DKS_ROWS.map((r) => ({ keyId: r.keyId, nodes: [...r.nodes] })));
    }
    setActiveAccordion('basic');
    setActiveSlot(null);
    setViewMode('editor');
  };

  const canConfirmSave = useMemo(() => {
    if (isBusy) return false;
    if (!editingBindingRef && bindings.length >= MAX_BINDINGS) return false;
    if (primaryKeyIndex === null) return false;
    if (currentTypeDef?.paired) {
      return pairKeyIndex !== null && pairKeyIndex !== primaryKeyIndex;
    }
    if (draftType === 'MT') {
      return Boolean(mtClickKeyId || mtHoldKeyId);
    }
    if (draftType === 'DKS') {
      return dksRows.some((r) => Boolean(r.keyId) && r.nodes.some(Boolean));
    }
    return true;
  }, [
    isBusy,
    editingBindingRef,
    bindings.length,
    primaryKeyIndex,
    currentTypeDef,
    pairKeyIndex,
    draftType,
    mtClickKeyId,
    mtHoldKeyId,
    dksRows,
  ]);

  const handleConfirmSave = () => {
    if (!canConfirmSave) return;
    const primaryLabel = resolveKeyLabel(primaryKeyIndex) || selectedKeyLabel;
    const payload = {
      type: draftType,
      keyIndex: primaryKeyIndex,
      keyLabel: primaryLabel,
    };

    if (currentTypeDef.paired) {
      payload.pairKeyIndex = Number(pairKeyIndex);
      payload.pairKeyLabel = resolveKeyLabel(Number(pairKeyIndex));
      if (draftType === 'SOCD') {
        payload.socdMode = socdMode;
        const modeLabels = {
          last: '后按优先',
          key1: '按键1优先',
          key2: '按键2优先',
          neutral: '中立抵消',
        };
        payload.summary = modeLabels[socdMode] || socdMode;
      } else if (draftType === 'RS') {
        payload.summary = '深度优先急停';
      } else if (draftType === 'LT') {
        payload.summary = '单键反向急停';
      }
    } else if (draftType === 'MT') {
      const clickCode = mtClickKeyId || resolveKeyMetaByIndex(primaryKeyIndex)?.id || 'KeyE';
      const holdCode = mtHoldKeyId || clickCode;
      payload.holdTimeMs = mtHoldMs;
      payload.clickKeyId = clickCode;
      payload.holdKeyId = holdCode;
      payload.clickKey = webCodeToHidUsage(clickCode);
      payload.holdKey = webCodeToHidUsage(holdCode);
      payload.summary = `${webCodeToShortLabel(clickCode)} / ${webCodeToShortLabel(holdCode)} (${mtHoldMs}ms)`;
    } else if (draftType === 'TGL') {
      const targetCode = tglTargetKeyId || resolveKeyMetaByIndex(primaryKeyIndex)?.id || 'ShiftLeft';
      payload.targetKeyId = targetCode;
      payload.targetKey = webCodeToHidUsage(targetCode);
      payload.summary = webCodeToShortLabel(targetCode);
    } else if (draftType === 'DKS') {
      payload.dksPoints = [...dksPoints];
      payload.points = [...dksPoints];
      payload.actions = dksRows.map((row) => ({
        keyId: row.keyId || '',
        key: row.keyId ? webCodeToHidUsage(row.keyId) : 0,
        actionMask: row.keyId ? buildDksActionMask(row.nodes) : 0,
      }));
      const activeLabels = dksRows
        .filter((r) => r.keyId)
        .map((r) => webCodeToShortLabel(r.keyId))
        .join('/');
      payload.summary = activeLabels || 'DKS';
    }

    onAddOrUpdateBinding?.(payload);
    setEditingBindingRef(null);
    setActiveSlot(null);
    setViewMode('overview');
  };

  const handleCancelEditor = () => {
    setEditingBindingRef(null);
    setActiveSlot(null);
    setShowDksTravelModal(false);
    setViewMode('overview');
  };

  const handleDeleteCurrentEditing = () => {
    if (editingBindingRef) {
      onDeleteBinding?.(editingBindingRef);
    }
    handleCancelEditor();
  };

  // DKS 轨道点击 / 拖拽连线交互
  const handleDksNodeMouseDown = (rowIdx, colIdx, e) => {
    e.preventDefault();
    const currentVal = Boolean(dksRows[rowIdx]?.nodes?.[colIdx]);
    const targetVal = !currentVal;
    dksDragRef.current = { isDown: true, rowIdx, startCol: colIdx, lastCol: colIdx, targetVal, moved: false };
    setDksDragUi({ active: true, rowIdx, startCol: colIdx, currCol: colIdx });
    setDksRows((prev) =>
      prev.map((row, r) => {
        if (r !== rowIdx) return row;
        const nextNodes = [...row.nodes];
        nextNodes[colIdx] = targetVal;
        return { ...row, nodes: nextNodes };
      })
    );
  };

  const handleDksNodeMouseEnter = (rowIdx, colIdx) => {
    const drag = dksDragRef.current;
    if (!drag.isDown || drag.rowIdx !== rowIdx || drag.lastCol === colIdx) return;
    drag.lastCol = colIdx;
    drag.moved = true;
    setDksDragUi({ active: true, rowIdx, startCol: drag.startCol, currCol: colIdx });
    const lo = Math.min(drag.startCol, colIdx);
    const hi = Math.max(drag.startCol, colIdx);
    setDksRows((prev) =>
      prev.map((row, r) => {
        if (r !== rowIdx) return row;
        const nextNodes = [...row.nodes];
        for (let c = lo; c <= hi; c += 1) {
          nextNodes[c] = drag.targetVal;
        }
        return { ...row, nodes: nextNodes };
      })
    );
  };

  // 渲染小尺寸按键槽（对齐星闪 renderKeySlot）
  const renderKeySlot = (slotId, displayVal, onClear = null, sizeCls = 'w-[34px] h-[30px]') => {
    const isActive = activeSlot === slotId;
    return (
      <div
        data-slot-id={slotId}
        onClick={() => setActiveSlot(isActive ? null : slotId)}
        onContextMenu={(e) => {
          if (onClear && displayVal) {
            e.preventDefault();
            onClear();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          e.preventDefault();
          const tok = e.dataTransfer.getData('text/plain');
          if (tok) assignTokenToSlot(tok, slotId);
        }}
        className={`af-press af-lg-subcard relative ${sizeCls} rounded-[var(--radius-keycap,7px)] flex items-center justify-center font-semibold text-xs cursor-pointer transition-[background-color,border-color,color,box-shadow,transform] duration-150 select-none shrink-0 shadow-2xs ${
          isActive
            ? 'border border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/25'
            : displayVal
            ? 'border border-[var(--accent-color)]/60 bg-[var(--accent-soft)] text-[var(--accent-color)] hover:border-[var(--accent-color)]'
            : 'border border-dashed border-[var(--border-hairline)] bg-[var(--surface-card)]/90 text-[var(--text-muted)] hover:border-[var(--accent-color)]/60 hover:text-[var(--accent-color)]'
        }`}
        title={displayVal && onClear ? '点击切换绑定，右键清空' : '点击后从上方键盘或右侧基本字符选择按键'}
      >
        {displayVal ? (
          <span className="truncate px-1 font-mono text-[11px]">{displayVal}</span>
        ) : (
          <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
        )}
      </div>
    );
  };

  // 渲染双按键大正方形槽位卡片组（完全对齐星闪 SOCD / RS 截图 2 & 3）
  const renderDualBindingCards = () => {
    const cards = [
      { slotId: 'bind1', keyVal: resolveKeyLabel(primaryKeyIndex), label: '按键1' },
      { slotId: 'bind2', keyVal: resolveKeyLabel(pairKeyIndex), label: '按键2' },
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
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
              }}
              onDrop={(e) => {
                e.preventDefault();
                const tok = e.dataTransfer.getData('text/plain');
                if (tok) assignTokenToSlot(tok, slotId);
              }}
              className={`af-press af-lg-subcard w-[96px] h-[96px] rounded-[var(--radius-card)] p-2 flex flex-col items-center justify-between cursor-pointer transition-[background-color,border-color,box-shadow,transform] duration-150 select-none shadow-2xs ${
                isActive
                  ? 'border border-dashed border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25 shadow-xs'
                  : keyVal
                  ? 'border border-[var(--accent-color)]/55 bg-[var(--accent-soft)]/45 hover:border-[var(--accent-color)]'
                  : 'border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:border-[var(--accent-color)]/60 hover:bg-[var(--accent-soft)]/35'
              }`}
            >
              <div className="w-full flex justify-end">
                <div
                  className={`w-3 h-3 rounded-full border flex items-center justify-center transition-colors ${
                    isActive
                      ? 'border-[var(--accent-color)] bg-[var(--accent-color)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                  }`}
                >
                  {isActive && <div className="w-1 h-1 rounded-full bg-[var(--accent-text)]" />}
                </div>
              </div>

              <div
                className={`w-9 h-9 rounded-[var(--radius-control)] aspect-square flex items-center justify-center font-semibold text-xs transition-colors shadow-2xs ${
                  keyVal
                    ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                    : isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-color)]'
                    : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                }`}
              >
                {keyVal ? (
                  <span className="font-mono text-[12px] truncate px-0.5">{keyVal}</span>
                ) : (
                  <Plus className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
                )}
              </div>

              <span
                className={`text-[10.5px] font-semibold truncate max-w-full ${
                  isActive ? 'text-[var(--accent-color)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {keyVal ? `${label}: ${keyVal}` : `请选择${label}`}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  // 渲染单个主绑定大正方形卡片（对齐星闪 MT / TGL）
  const renderSingleBindingCard = (slotId, keyVal, emptyText = '请选择按键') => {
    const isActive = activeSlot === slotId;
    return (
      <div
        data-slot-id={slotId}
        onClick={() => setActiveSlot(isActive ? null : slotId)}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(e) => {
          e.preventDefault();
          const tok = e.dataTransfer.getData('text/plain');
          if (tok) assignTokenToSlot(tok, slotId);
        }}
        className={`af-press af-lg-subcard w-[108px] h-[104px] rounded-[var(--radius-card)] p-2.5 flex flex-col items-center justify-between cursor-pointer transition-[background-color,border-color,box-shadow,transform] duration-150 select-none shadow-2xs ${
          isActive
            ? 'border border-dashed border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/25 shadow-xs'
            : keyVal
            ? 'border border-[var(--accent-color)]/55 bg-[var(--accent-soft)]/45 hover:border-[var(--accent-color)]'
            : 'border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:border-[var(--accent-color)]/60 hover:bg-[var(--accent-soft)]/35'
        }`}
      >
        <div className="w-full flex justify-end">
          <div
            className={`w-3 h-3 rounded-full border flex items-center justify-center transition-colors ${
              isActive
                ? 'border-[var(--accent-color)] bg-[var(--accent-color)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
            }`}
          >
            {isActive && <div className="w-1 h-1 rounded-full bg-[var(--accent-text)]" />}
          </div>
        </div>

        <div
          className={`w-10 h-10 rounded-[var(--radius-control)] aspect-square flex items-center justify-center font-semibold text-xs transition-colors shadow-2xs ${
            keyVal
              ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
              : isActive
              ? 'bg-[var(--accent-soft)] text-[var(--accent-color)]'
              : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
          }`}
        >
          {keyVal ? (
            <span className="font-mono text-[13px] truncate px-0.5">{keyVal}</span>
          ) : (
            <Plus className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.75} />
          )}
        </div>

        <span
          className={`text-[10.5px] font-semibold truncate max-w-full ${
            isActive ? 'text-[var(--accent-color)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          {keyVal ? `已绑定: ${keyVal}` : emptyText}
        </span>
      </div>
    );
  };

  const hoveredTypeDef = hoveredPrinciple
    ? visibleTypes.find((item) => item.id === hoveredPrinciple.modeId)
    : null;

  const activeFocusMm = dksPoints[dksFocusIdx] ?? dksPoints[0];

  return (
    <div
      ref={panelRef}
      data-glass="panel"
      className={`panel-operation af-lg-panel af-squircle panel-operation-bottom flex flex-col w-full flex-1 min-h-0 select-none gap-2 relative overflow-hidden ${
        viewMode === 'editor' ? '!p-2.5' : ''
      }`}
    >
      {viewMode === 'overview' ? (
        /* ─────────────────────────────────────────────────────────── */
        /* 模式一：与星闪一致的 12 列三栏概览工作台                     */
        /* ─────────────────────────────────────────────────────────── */
        <div
          data-testid="mchose-advanced-overview"
          className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full min-h-0 overflow-hidden"
        >
          {/* 1. 左栏：选择高级功能配置 (占 5 列) */}
          <div
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className="af-lg-card af-squircle lg:col-span-5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-in-panel-12)] p-3 flex flex-col justify-between overflow-hidden h-full"
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-hairline)] shrink-0">
                <h3 className="text-[13px] font-semibold text-[var(--text-primary)] tracking-wide">
                  {t('advanced.chooseConfig', '选择高级功能配置')}
                </h3>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {t('advanced.clickForQuickConfig', '点击进入单页快速配置')}
                </span>
              </div>

              <div
                onScroll={() => setHoveredPrinciple(null)}
                className="grid grid-cols-2 gap-1.5 content-start overflow-y-auto custom-scrollbar flex-1 min-h-0 pt-1 pb-1.5 px-1 -mx-1"
              >
                {visibleTypes.map((item) => {
                  const IconComp = item.icon || Zap;
                  const titleText = t(item.nameKey, item.fallbackName);
                  const descText = t(item.descKey, item.fallbackDesc);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-mode-id={item.id}
                      onMouseEnter={(e) => handleHoverStart(item.id, e.currentTarget)}
                      onMouseLeave={handleHoverEnd}
                      onClick={() => handleOpenNewConfig(item.id)}
                      className="af-hover-card af-press relative hover:z-10 px-2.5 py-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/90 hover:bg-[var(--accent-soft)]/80 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/55 flex items-center gap-2 cursor-pointer group text-left transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                    >
                      <div className="w-7 h-7 rounded-[var(--radius-control-inner,8px)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20 flex flex-col items-center justify-center font-semibold font-mono leading-none shrink-0 group-hover:bg-[var(--accent-color)] group-hover:text-[var(--accent-text)] transition-colors">
                        <span className="text-[7.5px] font-semibold tracking-tight">{item.id}</span>
                        <IconComp className="w-3 h-3 mt-0.5" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors truncate leading-snug">
                          {titleText.includes(item.id) ? titleText : `${titleText} (${item.id})`}
                        </div>
                        <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 line-clamp-1 leading-tight">
                          {descText}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--text-secondary)] shrink-0">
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

          {/* 2. 中栏：已配置高级键列表 (占 4 列) */}
          <div
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className="af-lg-card af-squircle lg:col-span-4 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-in-panel-12)] p-3 flex flex-col justify-between overflow-hidden h-full"
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)] shrink-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {t('advanced.configuredKeys', '已配置高级键')}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 font-semibold">
                    {bindings.length}/{MAX_BINDINGS}
                  </span>
                </div>
                {bindings.length > 0 && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onClearAllBindings?.()}
                    className="af-press text-xs text-rose-500 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-40"
                    title={t('mchose.advClearAll', '清空')}
                  >
                    {t('advanced.clearAll', '清空')}
                  </button>
                )}
              </div>

              <div className="space-y-1.5 overflow-y-auto custom-scrollbar flex-1 min-h-0 pt-0.5 pb-1 px-0.5 -mx-0.5 mt-1.5">
                {bindings.length === 0 ? (
                  <div className="h-full min-h-[140px] flex flex-col items-center justify-center text-center text-[var(--text-muted)] space-y-1">
                    <Sliders className="w-6 h-6 opacity-40" strokeWidth={1.75} />
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {t('advanced.noConfiguredKeys', '暂无配置高级键')}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {t('advanced.noConfiguredKeysDesc', '点击左侧卡片直接为按键配置高级功能')}
                    </p>
                  </div>
                ) : (
                  bindings.map((b, idx) => {
                    const typeMeta = visibleTypes.find((item) => item.id === b.type);
                    const keyDisplay =
                      (b.keyLabel || resolveKeyLabel(b.keyIndex)) +
                      (b.pairKeyIndex !== undefined
                        ? `, ${b.pairKeyLabel || resolveKeyLabel(b.pairKeyIndex)}`
                        : '');
                    return (
                      <div
                        key={`${b.type}_${b.keyIndex}_${b.pairKeyIndex ?? ''}_${idx}`}
                        onClick={() => handleLoadBindingForEdit(b)}
                        className="p-2 rounded-[var(--radius-in-card-10)] border border-[var(--border-hairline)] bg-[var(--surface-card)]/90 hover:border-[var(--accent-color)]/55 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--accent-color)] text-[var(--accent-text)] font-mono font-semibold text-xs shrink-0">
                            {b.type}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {typeMeta ? t(typeMeta.nameKey, typeMeta.fallbackName) : b.type}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] truncate">
                              {t('advanced.keyParamLabel', '按键:')}{' '}
                              <span className="font-mono font-semibold text-[var(--accent-color)]">
                                {keyDisplay}
                              </span>
                              {b.summary ? ` · ${b.summary}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLoadBindingForEdit(b);
                            }}
                            className="af-press p-1 rounded-[6px] hover:bg-[var(--accent-soft)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer"
                            title={t('advanced.editTooltip', '修改配置')}
                          >
                            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteBinding?.(b);
                            }}
                            className="af-press p-1 rounded-[6px] hover:bg-rose-500/10 text-[var(--text-secondary)] hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-40"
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

            <div className="pt-2 border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] flex items-center justify-between shrink-0">
              <span>最大支持 {MAX_BINDINGS} 组硬件并发规则</span>
              <span className="font-mono text-emerald-500 font-semibold">
                {t('advanced.onboardReady', '板载就绪')}
              </span>
            </div>
          </div>

          {/* 3. 右栏：实时按键测试看板 (占 3 列) */}
          <div
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className="af-lg-card af-squircle lg:col-span-3 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] rounded-[var(--radius-in-panel-12)] p-3 flex flex-col justify-between h-full overflow-hidden"
          >
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)] shrink-0">
                <span className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Keyboard className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                  {t('advanced.keyTest', '按键测试')}
                </span>
                <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                  {t('advanced.physicalPressDisplay', '物理按压即显')}
                </span>
              </div>

              <div className="mt-2 shrink-0">
                <span className="text-[10.5px] text-[var(--text-muted)]">
                  {t('advanced.currentlyPressed', '当前按下:')}
                </span>
                <div className="min-h-11 flex flex-wrap items-center gap-1.5 p-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/90 border border-[var(--border-hairline)] mt-1">
                  {pressedKeys.size === 0 ? (
                    <span className="text-[10.5px] text-[var(--text-muted)] font-mono">
                      {t('advanced.waitingPress', '等待按键敲击')}
                    </span>
                  ) : (
                    Array.from(pressedKeys).map((k) => (
                      <span
                        key={k}
                        className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-color)] text-[var(--accent-text)] font-mono font-semibold text-xs"
                      >
                        {k}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex-1 min-h-0 flex flex-col">
                <span className="text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {t('advanced.releaseTrajectory', '抬起轨迹:')}
                </span>
                <div className="flex flex-wrap content-start items-start gap-1.5 mt-1 overflow-y-auto custom-scrollbar p-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/85 border border-[var(--border-hairline)] flex-1">
                  {releasedKeys.length === 0 ? (
                    <span className="text-[10.5px] text-[var(--text-muted)] font-mono">
                      {t('advanced.noHistory', '暂无历史')}
                    </span>
                  ) : (
                    releasedKeys.map((k, i) => (
                      <span
                        key={i}
                        className="px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-[10.5px] text-[var(--text-secondary)] shrink-0"
                      >
                        {k}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] text-center shrink-0">
              {t('advanced.antiGhostPassed', '按键物理防冲突检验通过')}
            </div>
          </div>
        </div>
      ) : (
        /* ─────────────────────────────────────────────────────────── */
        /* 模式二：单页编辑器 + 右侧基本字符抽屉（与星闪 1:1 统一风格） */
        /* ─────────────────────────────────────────────────────────── */
        <div
          data-testid="mchose-advanced-editor"
          className="flex-1 flex gap-3 h-full min-h-0 overflow-hidden af-page-crossfade"
        >
          {/* 模块 1：左侧单页专属配置主卡片 */}
          <div
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className="af-lg-card af-squircle flex-1 min-w-0 bg-[var(--surface-glass-card)] rounded-[var(--radius-card)] border border-[var(--border-hairline)] px-3.5 py-2.5 flex flex-col justify-between overflow-hidden"
          >
            {/* 顶栏：模式角标 + 名称 + 原理提示 + DKS 快捷绑定槽 + 等待选键状态胶囊 */}
            <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)] shrink-0 mb-0.5 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  onMouseEnter={(e) => handleHoverStart(draftType, e.currentTarget)}
                  onMouseLeave={handleHoverEnd}
                  className="px-2 py-0.5 rounded-[6px] bg-[var(--accent-color)] text-[var(--accent-text)] font-mono font-semibold text-xs shadow-2xs cursor-help select-none shrink-0"
                >
                  {draftType}
                </span>
                <span
                  onMouseEnter={(e) => handleHoverStart(draftType, e.currentTarget)}
                  onMouseLeave={handleHoverEnd}
                  className="text-xs font-semibold text-[var(--text-primary)] cursor-help select-none flex items-center gap-1.5 truncate"
                >
                  <span className="truncate">{t(currentTypeDef.nameKey, currentTypeDef.fallbackName)}</span>
                  <HelpCircle className="w-3.5 h-3.5 text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors shrink-0" strokeWidth={1.75} />
                  <span className="font-normal text-[var(--text-muted)] shrink-0">
                    {editingBindingRef ? '（编辑配置）' : '（新建配置）'}
                  </span>
                </span>

                {draftType === 'DKS' && (
                  <div className="flex items-center gap-2 pl-2.5 border-l border-[var(--border-hairline)] shrink-0">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">绑定按键</span>
                    {renderKeySlot(
                      'main_bind',
                      resolveKeyLabel(primaryKeyIndex),
                      () => setPrimaryKeyIndex(null),
                      'w-[34px] h-[30px]'
                    )}
                  </div>
                )}
              </div>

              {activeSlot ? (
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] text-[11px] font-semibold shrink-0">
                  <span>正在等待按键选择...</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[11px] font-medium shrink-0">
                  <span>点选槽位后在上方键盘或右侧字符库选键</span>
                </div>
              )}
            </div>

            {/* 卡片主体：各模式专属配置内容 */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col justify-between py-1">
              {/* 1. SOCD 设定优先 */}
              {draftType === 'SOCD' && (
                <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-5 min-h-0 py-0.5">
                  <div className="flex-1 flex flex-col justify-between pr-2 min-h-0 overflow-y-auto custom-scrollbar">
                    <div className="shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">绑定类型</span>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">SOCD</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                        智能处理反向指令冲突
                      </p>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center py-1 min-h-0 gap-2.5">
                      {renderDualBindingCards()}

                      {quickPairs.length > 0 && (
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <span className="text-[10.5px] text-[var(--text-muted)]">快捷配对:</span>
                          {quickPairs.map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => {
                                setPrimaryKeyIndex(p.k1);
                                setPairKeyIndex(p.k2);
                                onSelectCanvasKey?.(p.k1);
                                setActiveSlot(null);
                              }}
                              className="af-press px-2 py-0.5 text-[10.5px] font-mono font-semibold rounded-[var(--radius-pill)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] cursor-pointer transition-colors"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="af-lg-subcard flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] select-none">
                        <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <span>请点击上方键盘或右侧字符库选择按键</span>
                      </div>
                    </div>
                  </div>

                  <div className="w-[272px] shrink-0 flex flex-col justify-between pl-4 min-w-0">
                    <div className="shrink-0 mb-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">触发条件</span>
                      <p className="text-xs text-[var(--text-muted)] leading-snug">
                        选择双键同时按下时的冲突裁决优先级
                      </p>
                    </div>

                    <div className="flex-1 flex flex-col justify-center space-y-1.5 py-0.5 overflow-y-auto custom-scrollbar pr-0.5">
                      {[
                        {
                          id: 'last',
                          title: '最后输入优先级（后覆盖）',
                          desc: '后按键覆盖前按键，后按键释放时前按键自动恢复',
                        },
                        {
                          id: 'key1',
                          title: `绝对优先级（按键1优先）${primaryKeyIndex !== null ? `: ${resolveKeyLabel(primaryKeyIndex)}` : ''}`,
                          desc: '按键1始终优先于按键2触发',
                        },
                        {
                          id: 'key2',
                          title: `绝对优先级（按键2优先）${pairKeyIndex !== null ? `: ${resolveKeyLabel(pairKeyIndex)}` : ''}`,
                          desc: '按键2始终优先于按键1触发',
                        },
                        {
                          id: 'neutral',
                          title: '中立相抵消',
                          desc: '两个按键同时按下时互相抵消均不输出',
                        },
                      ].map((opt) => {
                        const isSelected = socdMode === opt.id;
                        return (
                          <div
                            key={opt.id}
                            onClick={() => setSocdMode(opt.id)}
                            className={`af-press af-lg-subcard p-2 rounded-[var(--radius-subcard)] border transition-colors cursor-pointer flex items-start space-x-2 select-none ${
                              isSelected
                                ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/65 ring-1 ring-[var(--accent-color)]/20 shadow-2xs'
                                : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                            }`}
                          >
                            <div className="mt-0.5 shrink-0">
                              <div
                                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? 'border-[var(--accent-color)] bg-[var(--accent-color)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                                }`}
                              >
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-text)]" />}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div
                                className={`text-xs font-semibold leading-tight ${
                                  isSelected ? 'text-[var(--accent-color)]' : 'text-[var(--text-primary)]'
                                }`}
                              >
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
              )}

              {/* 2. RS 极速切换 */}
              {draftType === 'RS' && (
                <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-5 min-h-0 py-0.5">
                  <div className="flex-1 flex flex-col justify-between pr-2 min-h-0 overflow-y-auto custom-scrollbar">
                    <div className="shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">绑定类型</span>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">极速切换 (RS)</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                        两个按键中会优先触发按下更深的按键
                      </p>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center py-1 min-h-0 gap-2.5">
                      {renderDualBindingCards()}

                      {quickPairs.length > 0 && (
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <span className="text-[10.5px] text-[var(--text-muted)]">快捷配对:</span>
                          {quickPairs.map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => {
                                setPrimaryKeyIndex(p.k1);
                                setPairKeyIndex(p.k2);
                                onSelectCanvasKey?.(p.k1);
                                setActiveSlot(null);
                              }}
                              className="af-press px-2 py-0.5 text-[10.5px] font-mono font-semibold rounded-[var(--radius-pill)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] cursor-pointer transition-colors"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="af-lg-subcard flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] select-none">
                        <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <span>请点击上方键盘或右侧字符库选择按键</span>
                      </div>
                    </div>
                  </div>

                  <div className="w-[272px] shrink-0 flex flex-col justify-between pl-4 min-w-0">
                    <div className="shrink-0 mb-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">硬件触发机制</span>
                      <p className="text-xs text-[var(--text-muted)] leading-snug">
                        迈从磁轴芯片实时比较双键模拟深度
                      </p>
                    </div>

                    <div className="flex-1 flex flex-col justify-center gap-2.5 py-1">
                      <div className="af-lg-subcard p-2.5 rounded-[var(--radius-subcard)] border border-[var(--accent-color)]/45 bg-[var(--accent-soft)]/55 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-color)]">
                          <span className="w-2 h-2 rounded-full bg-[var(--accent-color)]" />
                          <span>深度优先动态裁决</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          双键同时按下时，霍尔传感器直接对比两键实时按压行程，按得更深的按键立刻接管触发。
                        </p>
                      </div>

                      <div className="af-lg-subcard p-2.5 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span>回弹无缝恢复</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          当更深按键开始抬起并浅于另一键时，硬件零延迟切回另一键输出，适合 FPS 高速左右急停。
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. DKS 动态键程（对齐星闪 4 阶动作槽 + 4 节点交互连线矩阵 + 设置行程弹窗） */}
              {draftType === 'DKS' && (
                <div className="flex-1 flex flex-col justify-between min-h-0 select-none">
                  <div className="flex-1 flex gap-3 min-h-0 py-1">
                    {/* 左侧 1/3：动作按键 4 阶功能绑定 */}
                    <div className="af-lg-subcard w-[33%] min-w-[200px] max-w-[260px] flex flex-col justify-between bg-[var(--surface-elevated)]/70 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] p-2.5 shadow-2xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)] shrink-0 h-[44px]">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-3.5 bg-[var(--accent-color)] rounded-full shrink-0" />
                          <span className="text-xs font-semibold text-[var(--text-primary)]">动作按键</span>
                        </div>
                        <span className="text-[10.5px] text-[var(--text-muted)] font-medium">4阶功能绑定</span>
                      </div>

                      <div className="flex-1 flex flex-col justify-between py-1">
                        {dksRows.map((row, rIdx) => (
                          <div
                            key={rIdx}
                            data-dks-row={rIdx}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'copy';
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const tok = e.dataTransfer.getData('text/plain');
                              if (tok) assignTokenToSlot(tok, `dks_row_${rIdx}`);
                            }}
                            className="flex items-center justify-between gap-1.5 px-1.5 py-0.5 rounded-[var(--radius-keycap)] hover:bg-[var(--surface-card)]/70 transition-colors h-[28px]"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-semibold text-[var(--text-primary)] font-mono tabular-nums shrink-0">
                                动作 {rIdx + 1}
                              </span>
                              <span className="text-[10px] text-[var(--text-muted)] font-medium truncate">
                                {DKS_ROW_STAGE_NAMES[rIdx]}
                              </span>
                            </div>
                            {renderKeySlot(
                              `dks_row_${rIdx}`,
                              webCodeToShortLabel(row.keyId),
                              () =>
                                setDksRows((prev) =>
                                  prev.map((item, idx) => (idx === rIdx ? { ...item, keyId: '' } : item))
                                ),
                              'min-w-[58px] px-2 h-[25px]'
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 右侧 2/3：↓ 按键下压 / ↑ 按键释放 4 点交互连线轨道区 */}
                    <div className="af-lg-subcard flex-1 min-w-0 flex flex-col justify-between relative bg-[var(--surface-elevated)]/55 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] p-2.5 shadow-2xs">
                      <div className="relative flex-1 flex flex-col justify-between">
                        {/* 4 列参考竖线 */}
                        <div className="absolute inset-0 pointer-events-none z-0">
                          {[0, 1, 2, 3].map((cIdx) => {
                            const leftExpr =
                              cIdx === 0
                                ? '34px'
                                : cIdx === 3
                                ? 'calc(100% - 34px)'
                                : `calc(34px + ${cIdx} * ((100% - 68px) / 3))`;
                            return (
                              <div
                                key={cIdx}
                                style={{ left: leftExpr }}
                                className="absolute top-[26px] bottom-1 w-[1.5px] bg-[var(--border-hairline)] -translate-x-1/2"
                              />
                            );
                          })}
                        </div>

                        {/* 顶部阶段分组与 4 行程数值气泡 */}
                        <div className="relative h-[44px] shrink-0 z-10">
                          <div
                            style={{ left: 'calc(34px + 0.5 * ((100% - 68px) / 3))', transform: 'translateX(-50%)' }}
                            className="absolute top-0 text-center pointer-events-none"
                          >
                            <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1 whitespace-nowrap">
                              <span className="text-[var(--accent-color)]">↓</span> 按键下压
                            </span>
                          </div>
                          <div
                            style={{ left: 'calc(34px + 2.5 * ((100% - 68px) / 3))', transform: 'translateX(-50%)' }}
                            className="absolute top-0 text-center pointer-events-none"
                          >
                            <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1 whitespace-nowrap">
                              <span className="text-emerald-500">↑</span> 按键释放
                            </span>
                          </div>

                          {[0, 1, 2, 3].map((cIdx) => {
                            const leftExpr =
                              cIdx === 0
                                ? '34px'
                                : cIdx === 3
                                ? 'calc(100% - 34px)'
                                : `calc(34px + ${cIdx} * ((100% - 68px) / 3))`;
                            return (
                              <button
                                key={cIdx}
                                type="button"
                                onClick={() => {
                                  setDksFocusIdx(cIdx);
                                  setShowDksTravelModal(true);
                                }}
                                style={{ left: leftExpr, transform: 'translateX(-50%)' }}
                                className="af-press af-lg-subcard absolute bottom-0 px-2 py-0.5 rounded-[var(--radius-keycap)] border border-[var(--border-hairline)] bg-[var(--surface-glass-card)] hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                                title={`点击调节 ${DKS_NODE_COLS[cIdx].label} 触发深度`}
                              >
                                <span className="text-[11.5px] font-mono tabular-nums font-semibold text-[var(--text-primary)] leading-none">
                                  {dksPoints[cIdx].toFixed(2)}mm
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* 4 条可点击/左右拖拽连线的动作轨道 */}
                        <div className="relative flex-1 flex flex-col justify-between py-1 z-[1]">
                          {dksRows.map((row, rIdx) => (
                            <div
                              key={rIdx}
                              className="relative h-[28px] flex items-center select-none"
                            >
                              {/* 轨道底线 */}
                              <div
                                style={{ left: '34px', right: '34px' }}
                                className="absolute h-[2px] bg-[var(--border-hairline)] top-1/2 -translate-y-1/2 z-0 pointer-events-none"
                              />

                              {/* 相邻激活节点之间的连通线 */}
                              {[0, 1, 2].map((segIdx) => {
                                const isSegActive = row.nodes[segIdx] && row.nodes[segIdx + 1];
                                return (
                                  <div
                                    key={segIdx}
                                    style={{
                                      left: `calc(34px + ${segIdx} * ((100% - 68px) / 3))`,
                                      width: `calc((100% - 68px) / 3)`,
                                    }}
                                    className={`absolute h-[3px] top-1/2 -translate-y-1/2 z-[1] pointer-events-none transition-colors duration-75 ${
                                      isSegActive ? 'bg-[var(--accent-color)]' : 'bg-transparent'
                                    }`}
                                  />
                                );
                              })}

                              {/* 拖拽高亮范围 */}
                              {dksDragUi.active && dksDragUi.rowIdx === rIdx && dksDragUi.startCol !== dksDragUi.currCol && (
                                <div
                                  style={{
                                    left: `calc(34px + ${Math.min(dksDragUi.startCol, dksDragUi.currCol)} * ((100% - 68px) / 3) - 10px)`,
                                    width: `calc(${Math.abs(dksDragUi.currCol - dksDragUi.startCol)} * ((100% - 68px) / 3) + 20px)`,
                                  }}
                                  className="absolute h-5 bg-[var(--accent-soft)] rounded-full top-1/2 -translate-y-1/2 z-[1] pointer-events-none"
                                />
                              )}

                              {/* 4 个交互节点 */}
                              {row.nodes.map((isActive, cIdx) => {
                                const leftExpr =
                                  cIdx === 0
                                    ? '34px'
                                    : cIdx === 3
                                    ? 'calc(100% - 34px)'
                                    : `calc(34px + ${cIdx} * ((100% - 68px) / 3))`;
                                return (
                                  <button
                                    key={cIdx}
                                    type="button"
                                    aria-label={`DKS row ${rIdx + 1} col ${cIdx + 1}`}
                                    onMouseDown={(e) => handleDksNodeMouseDown(rIdx, cIdx, e)}
                                    onMouseEnter={() => handleDksNodeMouseEnter(rIdx, cIdx)}
                                    style={{ left: leftExpr, transform: 'translateX(-50%)' }}
                                    className="absolute top-1/2 -translate-y-1/2 w-[24px] h-[24px] flex items-center justify-center z-[2] cursor-pointer"
                                  >
                                    <span
                                      className={`w-[18px] h-[18px] rounded-full flex items-center justify-center font-semibold text-[10.5px] transition-[background-color,color,box-shadow] duration-75 ${
                                        isActive
                                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                                          : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]'
                                      }`}
                                    >
                                      +
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* DKS 底部提示与设置行程入口按钮 */}
                  <div className="flex items-center justify-between pt-1 mt-auto border-t border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] shrink-0">
                    <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate mr-2">
                      <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                      <span className="truncate">交互支持：点击节点或按住左键左右拖拽可连线 / 擦除触发点位</span>
                    </span>
                    <button
                      type="button"
                      data-testid="mchose-dks-travel-btn"
                      onClick={() => setShowDksTravelModal(true)}
                      className="af-press af-lg-subcard px-2.5 py-1 rounded-[var(--radius-pill)] border border-[var(--accent-color)]/35 bg-[var(--accent-soft)]/75 hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)] text-[var(--accent-color)] flex items-center gap-1.5 text-xs font-semibold tabular-nums cursor-pointer transition-colors shrink-0"
                    >
                      <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>
                        设置行程 ({dksPoints[0].toFixed(2)} / {dksPoints[1].toFixed(2)}mm)
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* 4. MT 双作用按键 */}
              {draftType === 'MT' && (
                <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-5 min-h-0 py-0.5">
                  <div className="w-[38%] flex flex-col justify-between pr-3 min-h-0">
                    <div className="shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">高级按键类型</span>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">双作用按键 (MT)</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                        同一按键区分快速单击与持续长按，触发右侧配置的两套键值
                      </p>
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto py-1 min-h-0">
                      <span className="text-xs text-[var(--text-secondary)] mb-2 font-semibold flex items-center gap-1.5">
                        <span className="w-1.5 h-3 bg-[var(--accent-color)] rounded-full" />
                        绑定按键
                      </span>
                      {renderSingleBindingCard('main_bind', resolveKeyLabel(primaryKeyIndex), '请选择绑定键')}
                      <span className="text-[10.5px] text-[var(--text-muted)] mt-2 select-none">
                        单击或长按此键触发右侧输出
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col justify-between pl-4 min-w-0 min-h-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] mb-1 shrink-0">
                      触发按键配置
                    </div>

                    <div className="flex-1 flex flex-col justify-center gap-2 min-h-0">
                      <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2 px-3 flex items-center gap-4 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors">
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <span className="text-[11px] text-[var(--text-secondary)] font-medium">单击触发</span>
                          {renderKeySlot(
                            'mt_tap',
                            webCodeToShortLabel(mtClickKeyId),
                            () => setMtClickKeyId(''),
                            'w-10 h-10'
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] flex items-center flex-wrap gap-1.5">
                          <span>触发时间小于</span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 text-[var(--accent-color)] font-semibold font-mono tabular-nums">
                            {mtHoldMs}ms
                          </span>
                        </div>
                      </div>

                      <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2 px-3 flex items-center gap-4 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors">
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <span className="text-[11px] text-[var(--text-secondary)] font-medium">长按触发</span>
                          {renderKeySlot(
                            'mt_hold',
                            webCodeToShortLabel(mtHoldKeyId),
                            () => setMtHoldKeyId(''),
                            'w-10 h-10'
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] flex items-center flex-wrap gap-1.5">
                          <span>触发时间大于</span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 text-[var(--accent-color)] font-semibold font-mono tabular-nums">
                            {mtHoldMs}ms
                          </span>
                        </div>
                      </div>

                      <div className="af-lg-subcard bg-[var(--surface-elevated)]/75 rounded-[var(--radius-subcard)] px-3 py-2 border border-[var(--border-hairline)] space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[var(--text-secondary)] font-medium">长按判定时长</span>
                          <span className="font-mono tabular-nums font-semibold text-[var(--accent-color)]">
                            {mtHoldMs} ms
                          </span>
                        </div>
                        <Slider
                          value={mtHoldMs}
                          min={50}
                          max={800}
                          step={10}
                          onChange={(v) => setMtHoldMs(Number(v))}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. TGL 切换开关 */}
              {draftType === 'TGL' && (
                <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-5 min-h-0 py-0.5">
                  <div className="w-[40%] flex flex-col justify-between pr-3 min-h-0">
                    <div className="shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">高级按键类型</span>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">切换开关 (TGL)</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                        按压一次持久保持锁定状态，再次按压立即解除锁定
                      </p>
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto py-1 min-h-0">
                      <span className="text-xs text-[var(--text-secondary)] mb-2 font-semibold flex items-center gap-1.5">
                        <span className="w-1.5 h-3 bg-[var(--accent-color)] rounded-full" />
                        绑定按键
                      </span>
                      {renderSingleBindingCard('main_bind', resolveKeyLabel(primaryKeyIndex), '请选择绑定键')}
                      <span className="text-[10.5px] text-[var(--text-muted)] mt-2 select-none">
                        点击即可切换锁定 / 解除状态
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col justify-between pl-4 min-w-0 min-h-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] mb-1 shrink-0">
                      锁定输出键值与机制
                    </div>

                    <div className="flex-1 flex flex-col justify-center gap-2 min-h-0">
                      <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 border border-[var(--border-hairline)] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)]">持续锁定目标键值</div>
                          <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                            默认锁定绑定按键自身，也可从右侧字符库指定其他输出键
                          </div>
                        </div>
                        {renderKeySlot(
                          'tgl_target',
                          webCodeToShortLabel(tglTargetKeyId || resolveKeyMetaByIndex(primaryKeyIndex)?.id || ''),
                          () => setTglTargetKeyId(''),
                          'w-10 h-10'
                        )}
                      </div>

                      <div className="af-lg-subcard bg-[var(--surface-elevated)]/80 rounded-[var(--radius-subcard)] py-2.5 px-3.5 border border-[var(--border-hairline)]">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="w-2 h-2 rounded-full bg-[var(--accent-color)]" />
                          <span className="text-xs font-semibold text-[var(--text-primary)]">持续锁定 · 再次点击解除</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          点按一次硬件即持续保持该按键按下状态，再次点按立即释放，适合自动奔跑、静步锁定等场景。
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. LT 双触发切层 */}
              {draftType === 'LT' && (
                <div className="flex-1 flex items-stretch divide-x divide-[var(--border-hairline)] gap-5 min-h-0 py-0.5">
                  <div className="flex-1 flex flex-col justify-between pr-2 min-h-0 overflow-y-auto custom-scrollbar">
                    <div className="shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">绑定类型</span>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">双触发切层 (LT)</h3>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                        主键与配对键协同触发高级切层映射
                      </p>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center py-1 min-h-0 gap-2.5">
                      {renderDualBindingCards()}

                      {quickPairs.length > 0 && (
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <span className="text-[10.5px] text-[var(--text-muted)]">快捷配对:</span>
                          {quickPairs.map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => {
                                setPrimaryKeyIndex(p.k1);
                                setPairKeyIndex(p.k2);
                                onSelectCanvasKey?.(p.k1);
                                setActiveSlot(null);
                              }}
                              className="af-press px-2 py-0.5 text-[10.5px] font-mono font-semibold rounded-[var(--radius-pill)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] cursor-pointer transition-colors"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="af-lg-subcard flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] select-none">
                        <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <span>请点击上方键盘或右侧字符库选择按键</span>
                      </div>
                    </div>
                  </div>

                  <div className="w-[272px] shrink-0 flex flex-col justify-between pl-4 min-w-0">
                    <div className="shrink-0 mb-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)] block mb-0.5">板载说明</span>
                      <p className="text-xs text-[var(--text-muted)] leading-snug">
                        双键协同切层规则写入迈从板载内存
                      </p>
                    </div>
                    <div className="flex-1 flex flex-col justify-center gap-2.5 py-1">
                      <div className="af-lg-subcard p-2.5 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                          <span className="w-2 h-2 rounded-full bg-[var(--accent-color)]" />
                          <span>协同切层触发</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          点击左侧两个槽位分别指定主控键与配对切层键，保存后直接写入当前板载方案。
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 统一底部居中操作栏：[OK] 确定 + × 取消（完全对齐星闪截图 2/3/4） */}
            <div className="pt-1.5 mt-0 border-t border-[var(--border-hairline)] flex items-center justify-center gap-4 shrink-0 relative">
              {editingBindingRef && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentEditing}
                  className="af-press absolute left-0 px-3 py-1 rounded-[var(--radius-control)] border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 text-rose-500 font-semibold text-xs transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>删除配置</span>
                </button>
              )}

              <button
                type="button"
                data-testid="mchose-adv-confirm-btn"
                disabled={!canConfirmSave}
                onClick={handleConfirmSave}
                className="af-press min-w-[100px] px-5 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] font-semibold text-xs shadow-xs transition-[filter,scale] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" strokeWidth={2} />
                <span>确定</span>
              </button>
              <button
                type="button"
                data-testid="mchose-adv-cancel-btn"
                onClick={handleCancelEditor}
                className="af-press af-lg-subcard min-w-[100px] px-5 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)]/45 text-[var(--text-primary)] font-semibold text-xs shadow-2xs transition-[background-color,border-color,scale] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={2} />
                <span>取消</span>
              </button>
            </div>
          </div>

          {/* 模块 2：右侧 9 列「基本字符 / 扩展字符」手风琴选键面板（完全对齐星闪截图 2/3/4） */}
          <div
            data-testid="mchose-basic-key-palette"
            className="w-[352px] xl:w-[384px] -mx-2 -my-1.5 px-2 py-1.5 flex flex-col gap-2 min-h-0 shrink-0 overflow-y-auto custom-scrollbar"
          >
            {activeAccordion === 'basic' ? (
              <div className="af-lg-card af-squircle w-full rounded-[var(--radius-card)] border border-[var(--border-hairline)] overflow-hidden bg-[var(--surface-glass-card)] flex flex-col shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveAccordion(null)}
                  className="w-full px-3.5 py-2 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-[var(--accent-soft)]/40 border-b border-[var(--border-hairline)]"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                      <Keyboard className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                    </span>
                    <span>基本字符</span>
                  </span>
                  <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={2} />
                </button>
                <div className="p-2.5">
                  <div className="grid grid-cols-9 gap-1.5">
                    {BASIC_KEY_MATRIX.flat().map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', tok);
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => assignTokenToSlot(tok)}
                        className="af-press af-lg-subcard h-[31px] w-full rounded-[var(--radius-keycap,7px)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/65 text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 cursor-pointer select-none shadow-2xs"
                        title={`点击或拖拽分配 ${tok}`}
                      >
                        {renderPaletteKeyLabel(tok)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveAccordion('basic')}
                className="af-press af-lg-subcard w-full px-3.5 py-2 rounded-[var(--radius-card)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-[var(--text-primary)] font-semibold text-xs flex items-center justify-between cursor-pointer transition-colors shrink-0"
              >
                <span className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                    <Keyboard className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </span>
                  <span>基本字符</span>
                </span>
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={2} />
              </button>
            )}

            {activeAccordion === 'extended' ? (
              <div className="af-lg-card af-squircle w-full rounded-[var(--radius-card)] border border-[var(--border-hairline)] overflow-hidden bg-[var(--surface-glass-card)] flex flex-col shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveAccordion(null)}
                  className="w-full px-3.5 py-2 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-[var(--accent-soft)]/40 border-b border-[var(--border-hairline)]"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                      <Sliders className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                    </span>
                    <span>功能与扩展键</span>
                  </span>
                  <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={2} />
                </button>
                <div className="p-2.5">
                  <div className="grid grid-cols-9 gap-1.5">
                    {EXTENDED_KEY_MATRIX.flat().map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', tok);
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => assignTokenToSlot(tok)}
                        className="af-press af-lg-subcard h-[31px] w-full rounded-[var(--radius-keycap,7px)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/65 text-[var(--text-primary)] hover:text-[var(--accent-color)] font-semibold flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 cursor-pointer select-none shadow-2xs"
                        title={`点击或拖拽分配 ${tok}`}
                      >
                        {renderPaletteKeyLabel(tok)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveAccordion('extended')}
                className="af-press af-lg-subcard w-full px-3.5 py-2 rounded-[var(--radius-card)] bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-[var(--text-primary)] font-semibold text-xs flex items-center justify-between cursor-pointer transition-colors shrink-0"
              >
                <span className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 flex items-center justify-center shrink-0">
                    <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </span>
                  <span>功能与扩展键</span>
                </span>
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 模块 3：DKS「设置行程」三栏弹窗（对齐星闪截图 5，兼容迈从 4 档位 0.2–3.4mm 行程协议） */}
      <Modal
        open={showDksTravelModal}
        onClose={() => setShowDksTravelModal(false)}
        size="lg"
        className="!max-w-[820px]"
        title="设置行程"
        subtitle="配置迈从 DKS 四阶动作触发深度（0.20 ~ 3.40mm，步进 0.10mm）"
        data-testid="mchose-dks-travel-modal"
        footer={
          <div className="w-full flex items-center justify-between gap-4">
            <span className="text-xs text-[var(--text-secondary)]">
              当前行程：
              <b className="text-[var(--text-primary)] font-mono tabular-nums">{dksPoints[0].toFixed(2)}mm</b>
              {' / '}
              <b className="text-[var(--text-primary)] font-mono tabular-nums">{dksPoints[1].toFixed(2)}mm</b>
              {!dksLinkSymmetric && (
                <span className="text-[var(--text-muted)] ml-2 font-mono">
                  (释放 {dksPoints[2].toFixed(2)} / {dksPoints[3].toFixed(2)}mm)
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setShowDksTravelModal(false)}
              className="af-press px-5 py-2 rounded-[var(--radius-btn)] bg-[var(--accent-color)] hover:brightness-110 text-[var(--accent-text)] text-xs font-semibold transition-[filter,transform] shadow-xs cursor-pointer"
            >
              完成设置
            </button>
          </div>
        }
      >
        <div className="flex items-stretch justify-between gap-5">
          {/* 左栏：实时磁轴剖面动态预览 */}
          <div className="af-lg-subcard w-[192px] shrink-0 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 p-3 flex flex-col items-center justify-between gap-2">
            <div className="w-full flex items-center justify-between gap-1.5">
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25">
                {DKS_NODE_COLS[dksFocusIdx]?.label || '按下1'}
              </span>
              <span className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                {activeFocusMm.toFixed(2)}mm
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center py-1">
              <DksSwitchPreviewSvg travel={activeFocusMm} maxTravel={DKS_MAX_MM} />
            </div>
            <div className="text-[11px] text-[var(--text-muted)] text-center select-none">
              动态示意图仅供参考
            </div>
          </div>

          {/* 中栏：垂直标尺与双游标滑块柱 */}
          <div className="flex flex-col items-center justify-between w-[134px] shrink-0 py-1">
            <div className="flex items-stretch h-[232px] gap-2">
              <div className="relative w-10 h-full font-mono text-[10px] text-[var(--text-muted)]">
                {[0.2, 0.6, 1.0, 1.4, 1.8, 2.2, 2.6, 3.0, 3.4].map((mmVal) => {
                  const pct = ((mmVal - DKS_MIN_MM) / DKS_SPAN_MM) * 100;
                  return (
                    <div
                      key={mmVal}
                      style={{ top: `${pct}%` }}
                      className="absolute right-0 -translate-y-1/2 flex items-center justify-end gap-1"
                    >
                      <span className="tabular-nums">{mmVal.toFixed(1)}</span>
                      <div className="h-[1px] w-2 bg-[var(--text-secondary)]" />
                    </div>
                  );
                })}
              </div>

              <div
                ref={dksRulerRef}
                onPointerDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
                  const clickMm = clampMm(DKS_MIN_MM + ratio * DKS_SPAN_MM);
                  const nearShallow = Math.abs(clickMm - dksPoints[0]) <= Math.abs(clickMm - dksPoints[1]);
                  dksRulerDragRef.current = nearShallow ? 'shallow' : 'deep';
                  setDksFocusIdx(nearShallow ? 0 : 1);
                  updateDksPoint(nearShallow ? 0 : 1, clickMm);
                }}
                className="af-lg-subcard relative w-10 h-full bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] rounded-[var(--radius-control)] cursor-ns-resize overflow-visible touch-none select-none"
              >
                <div className="absolute inset-0 rounded-[var(--radius-control)] overflow-hidden pointer-events-none">
                  <div
                    style={{
                      top: `${((dksPoints[0] - DKS_MIN_MM) / DKS_SPAN_MM) * 100}%`,
                      height: `${Math.max(0, ((dksPoints[1] - dksPoints[0]) / DKS_SPAN_MM) * 100)}%`,
                    }}
                    className="absolute inset-x-0 bg-[var(--accent-color)]/25 border-y border-[var(--accent-color)]/45"
                  />
                </div>

                {/* 浅行程游标 */}
                <div
                  style={{ top: `${((dksPoints[0] - DKS_MIN_MM) / DKS_SPAN_MM) * 100}%` }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    dksRulerDragRef.current = 'shallow';
                    setDksFocusIdx(0);
                  }}
                  className="absolute -inset-x-1.5 h-6 -translate-y-1/2 cursor-ns-resize z-10 flex items-center justify-center touch-none select-none group"
                  title="拖动调节：按下1 浅触发行程"
                >
                  <div
                    className={`w-full h-2.5 rounded-full flex items-center justify-center transition-[background-color,box-shadow] duration-100 ${
                      dksFocusIdx === 0 || dksFocusIdx === 3
                        ? 'bg-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/35 shadow-sm'
                        : 'bg-[var(--text-primary)]/75 group-hover:bg-[var(--accent-color)] shadow-2xs'
                    }`}
                  >
                    <span className="w-4 h-[2px] rounded-full bg-[var(--accent-text)]/85 pointer-events-none" />
                  </div>
                </div>

                {/* 深行程游标 */}
                <div
                  style={{ top: `${((dksPoints[1] - DKS_MIN_MM) / DKS_SPAN_MM) * 100}%` }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    dksRulerDragRef.current = 'deep';
                    setDksFocusIdx(1);
                  }}
                  className="absolute -inset-x-1.5 h-6 -translate-y-1/2 cursor-ns-resize z-10 flex items-center justify-center touch-none select-none group"
                  title="拖动调节：按下2 深触发行程"
                >
                  <div
                    className={`w-full h-2.5 rounded-full flex items-center justify-center transition-[background-color,box-shadow] duration-100 ${
                      dksFocusIdx === 1 || dksFocusIdx === 2
                        ? 'bg-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/35 shadow-sm'
                        : 'bg-[var(--text-primary)]/75 group-hover:bg-[var(--accent-color)] shadow-2xs'
                    }`}
                  >
                    <span className="w-4 h-[2px] rounded-full bg-[var(--accent-text)]/85 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full flex flex-col items-center gap-1 mt-3">
              <button
                type="button"
                onClick={() => setDksPoints([...DEFAULT_DKS_POINTS])}
                className="af-press w-full py-1.5 px-2.5 rounded-[var(--radius-pill)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                <span>恢复默认</span>
              </button>
              <span className="text-[10.5px] font-mono text-[var(--text-muted)]">1.00 / 2.80mm</span>
            </div>
          </div>

          {/* 右栏：下压与释放四档位数值卡 + 独立滑条精调 */}
          <div className="af-lg-subcard flex-1 min-w-0 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  行程档位精调（按压起始 / 触底 / 释放）
                </h4>
                <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                  按迈从磁轴 0.1mm 档位设置四阶触发深度
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDksLinkSymmetric((v) => !v)}
                className={`af-press px-2.5 py-1 rounded-[var(--radius-pill)] border text-[11px] font-semibold cursor-pointer transition-colors shrink-0 ${
                  dksLinkSymmetric
                    ? 'border-[var(--accent-color)]/45 bg-[var(--accent-soft)] text-[var(--accent-color)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                }`}
              >
                {dksLinkSymmetric ? '下压/释放联动' : '四点独立调节'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* 按键下压组 */}
              <div className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/90 border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                  <span>
                    <span className="text-[var(--accent-color)] mr-1">↓</span>按键下压
                  </span>
                  <span className="text-[10.5px] font-normal text-[var(--text-muted)]">行程阶段</span>
                </div>
                <div className="space-y-2">
                  {[
                    { idx: 0, label: '按压起始 (按下1)' },
                    { idx: 1, label: '按压触底 (按下2)' },
                  ].map((item) => (
                    <div
                      key={item.idx}
                      onClick={() => setDksFocusIdx(item.idx)}
                      className={`p-2 rounded-[var(--radius-in-card-10)] border transition-colors space-y-1 cursor-pointer ${
                        dksFocusIdx === item.idx
                          ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]/35'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">{item.label}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          {dksPoints[item.idx].toFixed(2)} mm
                        </span>
                      </div>
                      <Slider
                        value={dksPoints[item.idx]}
                        min={DKS_MIN_MM}
                        max={DKS_MAX_MM}
                        step={0.1}
                        onChange={(val) => {
                          setDksFocusIdx(item.idx);
                          updateDksPoint(item.idx, val);
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 按键释放组 */}
              <div className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/90 border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                  <span>
                    <span className="text-emerald-500 mr-1">↑</span>按键释放
                  </span>
                  <span className="text-[10.5px] font-normal text-[var(--text-muted)]">行程阶段</span>
                </div>
                <div className="space-y-2">
                  {[
                    { idx: 2, label: '触底抬起 (抬起1)' },
                    { idx: 3, label: '完全抬起 (抬起2)' },
                  ].map((item) => (
                    <div
                      key={item.idx}
                      onClick={() => setDksFocusIdx(item.idx)}
                      className={`p-2 rounded-[var(--radius-in-card-10)] border transition-colors space-y-1 cursor-pointer ${
                        dksFocusIdx === item.idx
                          ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]/35'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">{item.label}</span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          {dksPoints[item.idx].toFixed(2)} mm
                        </span>
                      </div>
                      <Slider
                        value={dksPoints[item.idx]}
                        min={DKS_MIN_MM}
                        max={DKS_MAX_MM}
                        step={0.1}
                        onChange={(val) => {
                          setDksFocusIdx(item.idx);
                          updateDksPoint(item.idx, val);
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[var(--text-muted)] text-center">
              拖动左侧标尺游标或滑条精调数值；默认开启下压/释放联动，也可切为四点独立调节
            </div>
          </div>
        </div>
      </Modal>

      {/* 悬浮原理说明卡（通过 HostOverlayPortal 全局挂载防底部裁剪，内嵌自研动态演示） */}
      {hoveredPrinciple && hoveredTypeDef && (
        <HostOverlayPortal>
          <div
            onMouseEnter={() => {
              if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
            }}
            onMouseLeave={handleHoverEnd}
            style={{
              top: `${hoveredPrinciple.coords.top}px`,
              left: `${hoveredPrinciple.coords.left}px`,
            }}
            className="af-lg-popover af-lg-panel af-squircle af-popover-enter fixed z-[9999] w-[388px] max-w-[calc(100vw-24px)] p-4 rounded-[var(--radius-card)] bg-[var(--surface-glass-modal,var(--surface-card))] border border-[var(--border-hairline)] shadow-2xl select-none text-left flex flex-col gap-2.5 pointer-events-auto"
          >
            <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-color)]/30 flex items-center justify-center shrink-0">
                  <Info className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                </div>
                <span className="font-title text-[14px] tracking-wide text-[var(--text-primary)] font-semibold">
                  {t(hoveredTypeDef.nameKey, hoveredTypeDef.fallbackName)} 原理说明
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[10.5px] font-mono font-semibold text-[var(--accent-color)] border border-[var(--accent-color)]/25">
                {hoveredTypeDef.id}
              </span>
            </div>

            <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
              {hoveredTypeDef.principle}
            </div>

            <AdvancedKeyDemoStage mode={hoveredTypeDef.id} />

            <div className="p-2 rounded-[var(--radius-in-card-10)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] flex flex-col gap-1">
              {hoveredTypeDef.features.map((ft, i) => (
                <div key={i} className="text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5 leading-snug">
                  <span className="text-[var(--accent-color)] font-semibold leading-none mt-0.5">•</span>
                  <span>{ft}</span>
                </div>
              ))}
            </div>

            {hoveredTypeDef.tip && (
              <div className="text-[11px] text-amber-700 dark:text-amber-400 bg-amber-500/10 p-2 rounded-[var(--radius-in-card-10)] border border-amber-500/30 leading-relaxed flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" strokeWidth={1.75} />
                <span>{hoveredTypeDef.tip}</span>
              </div>
            )}
          </div>
        </HostOverlayPortal>
      )}
    </div>
  );
}
