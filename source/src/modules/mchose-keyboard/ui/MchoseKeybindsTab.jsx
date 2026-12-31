import React, { useState, useMemo, useContext, useRef, useEffect, useCallback } from 'react';
import {
  Layers,
  Volume2,
  MousePointerClick,
  Lightbulb,
  Monitor,
  Sparkles,
  Search,
  X,
  RotateCcw,
  Plus,
  Cpu,
  ExternalLink,
  Ban,
  Shield,
  Keyboard as KeyboardIcon,
  Command,
} from 'lucide-react';
import {
  useI18n,
  ThemeContext,
  Button,
  Badge,
  SegmentedPill,
  Select,
} from './LocalHostBridge.jsx';
import {
  webCodeToHidUsage,
  encodeGlwKey,
  GLW_KEY_TYPE,
  MCHOSE_EXTENDED_KEYCODE_GROUPS,
  getMchoseExtendedKeyById,
} from '../services/mchoseKeycodeMapper.js';

export const MCHOSE_FULL_104_KEYS = [
  { id: 'Escape', label: 'Esc', x: 0, w: 1, row: 0 },
  { id: 'F1', label: 'F1', x: 2, w: 1, row: 0 },
  { id: 'F2', label: 'F2', x: 3, w: 1, row: 0 },
  { id: 'F3', label: 'F3', x: 4, w: 1, row: 0 },
  { id: 'F4', label: 'F4', x: 5, w: 1, row: 0 },
  { id: 'F5', label: 'F5', x: 6.5, w: 1, row: 0 },
  { id: 'F6', label: 'F6', x: 7.5, w: 1, row: 0 },
  { id: 'F7', label: 'F7', x: 8.5, w: 1, row: 0 },
  { id: 'F8', label: 'F8', x: 9.5, w: 1, row: 0 },
  { id: 'F9', label: 'F9', x: 11, w: 1, row: 0 },
  { id: 'F10', label: 'F10', x: 12, w: 1, row: 0 },
  { id: 'F11', label: 'F11', x: 13, w: 1, row: 0 },
  { id: 'F12', label: 'F12', x: 14, w: 1, row: 0 },
  { id: 'PrintScreen', label: 'PrSc', x: 15.5, w: 1, row: 0 },
  { id: 'ScrollLock', label: 'ScLk', x: 16.5, w: 1, row: 0 },
  { id: 'Pause', label: 'Paus', x: 17.5, w: 1, row: 0 },

  { id: 'Backquote', label: '`', x: 0, w: 1, row: 1 },
  { id: 'Digit1', label: '1', x: 1, w: 1, row: 1 },
  { id: 'Digit2', label: '2', x: 2, w: 1, row: 1 },
  { id: 'Digit3', label: '3', x: 3, w: 1, row: 1 },
  { id: 'Digit4', label: '4', x: 4, w: 1, row: 1 },
  { id: 'Digit5', label: '5', x: 5, w: 1, row: 1 },
  { id: 'Digit6', label: '6', x: 6, w: 1, row: 1 },
  { id: 'Digit7', label: '7', x: 7, w: 1, row: 1 },
  { id: 'Digit8', label: '8', x: 8, w: 1, row: 1 },
  { id: 'Digit9', label: '9', x: 9, w: 1, row: 1 },
  { id: 'Digit0', label: '0', x: 10, w: 1, row: 1 },
  { id: 'Minus', label: '-', x: 11, w: 1, row: 1 },
  { id: 'Equal', label: '=', x: 12, w: 1, row: 1 },
  { id: 'Backspace', label: 'Bksp', x: 13, w: 2, row: 1 },
  { id: 'Insert', label: 'Ins', x: 15.5, w: 1, row: 1 },
  { id: 'Home', label: 'Home', x: 16.5, w: 1, row: 1 },
  { id: 'PageUp', label: 'PgUp', x: 17.5, w: 1, row: 1 },
  { id: 'NumLock', label: 'Num', x: 19, w: 1, row: 1 },
  { id: 'NumpadDivide', label: '/', x: 20, w: 1, row: 1 },
  { id: 'NumpadMultiply', label: '*', x: 21, w: 1, row: 1 },
  { id: 'NumpadSubtract', label: '-', x: 22, w: 1, row: 1 },

  { id: 'Tab', label: 'Tab', x: 0, w: 1.5, row: 2 },
  { id: 'KeyQ', label: 'Q', x: 1.5, w: 1, row: 2 },
  { id: 'KeyW', label: 'W', x: 2.5, w: 1, row: 2 },
  { id: 'KeyE', label: 'E', x: 3.5, w: 1, row: 2 },
  { id: 'KeyR', label: 'R', x: 4.5, w: 1, row: 2 },
  { id: 'KeyT', label: 'T', x: 5.5, w: 1, row: 2 },
  { id: 'KeyY', label: 'Y', x: 6.5, w: 1, row: 2 },
  { id: 'KeyU', label: 'U', x: 7.5, w: 1, row: 2 },
  { id: 'KeyI', label: 'I', x: 8.5, w: 1, row: 2 },
  { id: 'KeyO', label: 'O', x: 9.5, w: 1, row: 2 },
  { id: 'KeyP', label: 'P', x: 10.5, w: 1, row: 2 },
  { id: 'BracketLeft', label: '[', x: 11.5, w: 1, row: 2 },
  { id: 'BracketRight', label: ']', x: 12.5, w: 1, row: 2 },
  { id: 'Backslash', label: '\\', x: 13.5, w: 1.5, row: 2 },
  { id: 'Delete', label: 'Del', x: 15.5, w: 1, row: 2 },
  { id: 'End', label: 'End', x: 16.5, w: 1, row: 2 },
  { id: 'PageDown', label: 'PgDn', x: 17.5, w: 1, row: 2 },
  { id: 'Numpad7', label: '7', x: 19, w: 1, row: 2 },
  { id: 'Numpad8', label: '8', x: 20, w: 1, row: 2 },
  { id: 'Numpad9', label: '9', x: 21, w: 1, row: 2 },
  { id: 'NumpadAdd', label: '+', x: 22, w: 1, h: 2, row: 2 },

  { id: 'CapsLock', label: 'Caps', x: 0, w: 1.75, row: 3 },
  { id: 'KeyA', label: 'A', x: 1.75, w: 1, row: 3 },
  { id: 'KeyS', label: 'S', x: 2.75, w: 1, row: 3 },
  { id: 'KeyD', label: 'D', x: 3.75, w: 1, row: 3 },
  { id: 'KeyF', label: 'F', x: 4.75, w: 1, row: 3 },
  { id: 'KeyG', label: 'G', x: 5.75, w: 1, row: 3 },
  { id: 'KeyH', label: 'H', x: 6.75, w: 1, row: 3 },
  { id: 'KeyJ', label: 'J', x: 7.75, w: 1, row: 3 },
  { id: 'KeyK', label: 'K', x: 8.75, w: 1, row: 3 },
  { id: 'KeyL', label: 'L', x: 9.75, w: 1, row: 3 },
  { id: 'Semicolon', label: ';', x: 10.75, w: 1, row: 3 },
  { id: 'Quote', label: "'", x: 11.75, w: 1, row: 3 },
  { id: 'Enter', label: 'Enter', x: 12.75, w: 2.25, row: 3 },
  { id: 'Numpad4', label: '4', x: 19, w: 1, row: 3 },
  { id: 'Numpad5', label: '5', x: 20, w: 1, row: 3 },
  { id: 'Numpad6', label: '6', x: 21, w: 1, row: 3 },

  { id: 'ShiftLeft', label: 'LShift', x: 0, w: 2.25, row: 4 },
  { id: 'KeyZ', label: 'Z', x: 2.25, w: 1, row: 4 },
  { id: 'KeyX', label: 'X', x: 3.25, w: 1, row: 4 },
  { id: 'KeyC', label: 'C', x: 4.25, w: 1, row: 4 },
  { id: 'KeyV', label: 'V', x: 5.25, w: 1, row: 4 },
  { id: 'KeyB', label: 'B', x: 6.25, w: 1, row: 4 },
  { id: 'KeyN', label: 'N', x: 7.25, w: 1, row: 4 },
  { id: 'KeyM', label: 'M', x: 8.25, w: 1, row: 4 },
  { id: 'Comma', label: ',', x: 9.25, w: 1, row: 4 },
  { id: 'Period', label: '.', x: 10.25, w: 1, row: 4 },
  { id: 'Slash', label: '/', x: 11.25, w: 1, row: 4 },
  { id: 'ShiftRight', label: 'RShift', x: 12.25, w: 2.75, row: 4 },
  { id: 'ArrowUp', label: '↑', x: 16.5, w: 1, row: 4 },
  { id: 'Numpad1', label: '1', x: 19, w: 1, row: 4 },
  { id: 'Numpad2', label: '2', x: 20, w: 1, row: 4 },
  { id: 'Numpad3', label: '3', x: 21, w: 1, row: 4 },
  { id: 'NumpadEnter', label: 'Ent', x: 22, w: 1, h: 2, row: 4 },

  { id: 'ControlLeft', label: 'LCtrl', x: 0, w: 1.25, row: 5 },
  { id: 'MetaLeft', label: 'LWin', x: 1.25, w: 1.25, row: 5 },
  { id: 'AltLeft', label: 'LAlt', x: 2.5, w: 1.25, row: 5 },
  { id: 'Space', label: 'Space', x: 3.75, w: 6.25, row: 5 },
  { id: 'AltRight', label: 'RAlt', x: 10.0, w: 1.25, row: 5 },
  { id: 'MetaRight', label: 'RWin', x: 11.25, w: 1.25, row: 5 },
  { id: 'ContextMenu', label: 'App', x: 12.5, w: 1.25, row: 5 },
  { id: 'ControlRight', label: 'RCtrl', x: 13.75, w: 1.25, row: 5 },
  { id: 'ArrowLeft', label: '←', x: 15.5, w: 1, row: 5 },
  { id: 'ArrowDown', label: '↓', x: 16.5, w: 1, row: 5 },
  { id: 'ArrowRight', label: '→', x: 17.5, w: 1, row: 5 },
  { id: 'Numpad0', label: '0', x: 19, w: 2, row: 5 },
  { id: 'NumpadDecimal', label: '.', x: 21, w: 1, row: 5 },
];

const CORE_EXTENDED_KEYS = [
  { id: 'Inherit', label: '穿透继承 (△)', shortLabel: '△', type: GLW_KEY_TYPE.INHERIT, code1: 0xff, code2: 0xff, desc: '恢复继承默认层键值' },
  { id: 'Fn', label: 'Fn 切层键', shortLabel: 'Fn', type: GLW_KEY_TYPE.INTERNAL_FN, code1: 0xff, code2: 0x01, desc: '按住进入 Fn 扩展层' },
  ...MCHOSE_EXTENDED_KEYCODE_GROUPS.extended.map((k) => ({
    ...k,
    desc: `迈从板载/系统 · ${k.shortLabel}`,
  })),
  ...MCHOSE_EXTENDED_KEYCODE_GROUPS.system.map((k) => ({
    ...k,
    desc: `系统电源与安全 · ${k.shortLabel}`,
  })),
];

const SHORTCUT_KEYS = MCHOSE_EXTENDED_KEYCODE_GROUPS.shortcut || [];
const MOUSE_KEYS = MCHOSE_EXTENDED_KEYCODE_GROUPS.mouse;
const MEDIA_KEYS = MCHOSE_EXTENDED_KEYCODE_GROUPS.media;
const LIGHTING_CTRL_KEYS = MCHOSE_EXTENDED_KEYCODE_GROUPS.lighting;

const COMBO_TARGET_KEYS = MCHOSE_FULL_104_KEYS.filter(
  (k) =>
    ![
      'ControlLeft',
      'ControlRight',
      'ShiftLeft',
      'ShiftRight',
      'AltLeft',
      'AltRight',
      'MetaLeft',
      'MetaRight',
    ].includes(k.id)
);

const COMBO_SELECT_OPTIONS = COMBO_TARGET_KEYS.map((k) => ({
  value: k.id,
  label: `${k.label} (${k.id})`,
}));

const MOD_FLAGS = [
  { id: 'ctrl', label: 'Ctrl', mask: 0x01 },
  { id: 'shift', label: 'Shift', mask: 0x02 },
  { id: 'alt', label: 'Alt', mask: 0x04 },
  { id: 'win', label: 'Win', mask: 0x08 },
];

const RECOMMENDED_DEFAULT_IDS = [
  'KC_Forbid',
  'KC_FN1',
  'KC_MEDIA_PLAY_PAUSE',
  'KC_AUDIO_VOLUME_MUTE',
  'KC_AUDIO_VOLUME_UP',
  'KC_AUDIO_VOLUME_DOWN',
  'KC_MEDIA_BRIGHTNESS_ADD',
  'KC_MEDIA_BRIGHTNESS_SUBTRACT',
];

const RECOMMENDED_SPECIAL_IDS = [
  'KC_SwitchProfile',
  'KC_OPENFLUX_HUB',
  'KC_OpenHub',
  'KC_Forbid',
  'KC_TG_GUNLUN',
  'KC_MEDIA_PLAY_PAUSE',
  'KC_AUDIO_VOLUME_MUTE',
  'KC_AUDIO_VOLUME_UP',
];

function renderExtItemIcon(id) {
  if (id === 'KC_SwitchProfile') return Cpu;
  if (id === 'KC_OPENFLUX_HUB' || id === 'KC_OpenHub') return ExternalLink;
  if (id === 'KC_Forbid') return Ban;
  if (id === 'KC_WIN_SECURITY' || id === 'KC_LockWin') return Shield;
  if (id.startsWith('KC_FN') || id === 'Fn') return KeyboardIcon;
  return Command;
}

export default function MchoseKeybindsTab({
  selectedKeyIndex = null,
  selectedKeyLabel = '',
  currentMappedLabel = '',
  isSpecialControlMode = false,
  macros = [],
  macroLibrary = [],
  isBusy = false,
  onAssignKeycode,
  onAssignMacroToKey,
  onOpenMacroManager,
  onResetKey,
}) {
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const [activeCategory, setActiveCategory] = useState('basic');
  const [searchQuery, setSearchQuery] = useState('');
  const [comboMods, setComboMods] = useState({ ctrl: true, shift: false, alt: false, win: false });
  const [comboKeyId, setComboKeyId] = useState('KeyC');
  const [recentKeys, setRecentKeys] = useState([]);
  const basicStageRef = useRef(null);
  const [basicStageSize, setBasicStageSize] = useState({ width: 860, height: 270 });

  useEffect(() => {
    if (activeCategory !== 'basic') return undefined;
    const el = basicStageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 240 && rect.height > 120) {
        setBasicStageSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeCategory]);

  const macroModeLabel = (mode) => {
    if (mode === 0) return '按住循环';
    if (mode === 255) return '切换循环';
    return '执行一次';
  };

  const assignedHwSlotsCount = useMemo(() => {
    const linked = new Set();
    for (const item of Array.isArray(macroLibrary) ? macroLibrary : []) {
      if (Number.isInteger(item?.hardwareSlot) && item.hardwareSlot >= 0 && item.hardwareSlot < 16) {
        linked.add(item.hardwareSlot);
      }
    }
    for (const hw of Array.isArray(macros) ? macros : []) {
      if (Array.isArray(hw?.actions) && hw.actions.length > 0 && Number.isInteger(hw.index)) {
        linked.add(hw.index);
      }
    }
    return linked.size;
  }, [macroLibrary, macros]);

  const libraryMacroKeys = useMemo(
    () =>
      (Array.isArray(macroLibrary) ? macroLibrary : []).map((m) => {
        const stepCount = Array.isArray(m?.actions) ? m.actions.length : 0;
        const isBound =
          Number.isInteger(m?.hardwareSlot) && m.hardwareSlot >= 0 && m.hardwareSlot < 16;
        return {
          id: m.id,
          isLibraryMacro: true,
          macroId: m.id,
          label: m.name || '未命名快捷指令',
          shortLabel: m.name || '未命名快捷指令',
          subLabel: `${stepCount > 0 ? `${stepCount} 步` : '未编排'} · ${macroModeLabel(m.mode)}`,
          hardwareSlot: isBound ? m.hardwareSlot : null,
          hasData: stepCount > 0,
        };
      }),
    [macroLibrary]
  );

  const buildStandardKeyPayload = (k) => {
    const [type, code1, code2] = encodeGlwKey(k.id);
    return { id: k.id, label: k.label, shortLabel: k.label, type, code1, code2 };
  };

  const emitAssignKeycode = useCallback(
    (item) => {
      if (selectedKeyIndex === null || !item) return;
      if (item.isLibraryMacro && item.macroId) {
        onAssignMacroToKey?.(selectedKeyIndex, item.macroId);
        return;
      }
      const dedupeId = item.id || `${item.type}:${item.code1}:${item.code2}:${item.label}`;
      setRecentKeys((prev) => {
        const filtered = prev.filter((x) => (x.id || x.label) !== dedupeId);
        return [{ ...item, id: dedupeId }, ...filtered].slice(0, 6);
      });
      onAssignKeycode?.(selectedKeyIndex, item);
    },
    [selectedKeyIndex, onAssignKeycode, onAssignMacroToKey]
  );

  const recommendedItems = useMemo(() => {
    const ids = isSpecialControlMode ? RECOMMENDED_SPECIAL_IDS : RECOMMENDED_DEFAULT_IDS;
    return ids.map((id) => getMchoseExtendedKeyById(id)).filter(Boolean);
  }, [isSpecialControlMode]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const pool = [
      ...MCHOSE_FULL_104_KEYS.map((k) => ({
        ...buildStandardKeyPayload(k),
        catLabel: t('mchose.keyCatBasic', '基础按键'),
      })),
      ...MOUSE_KEYS.map((k) => ({ ...k, catLabel: t('mchose.keyCatMouse', '鼠标功能') })),
      ...MEDIA_KEYS.map((k) => ({ ...k, catLabel: t('mchose.keyCatMedia', '媒体功能') })),
      ...LIGHTING_CTRL_KEYS.map((k) => ({ ...k, catLabel: t('mchose.keyCatLighting', '灯效功能') })),
      ...CORE_EXTENDED_KEYS.map((k) => ({ ...k, catLabel: t('mchose.keyCatExtended', '扩展功能') })),
      ...SHORTCUT_KEYS.map((k) => ({ ...k, catLabel: t('mchose.keyCatShortcut', '系统快捷') })),
      ...libraryMacroKeys.map((k) => ({ ...k, catLabel: t('mchose.keyCatMacro', '快捷指令') })),
    ];
    return pool.filter(
      (item) =>
        String(item.label || '').toLowerCase().includes(q) ||
        String(item.shortLabel || '').toLowerCase().includes(q) ||
        String(item.id || '').toLowerCase().includes(q) ||
        String(item.desc || '').toLowerCase().includes(q) ||
        String(item.catLabel || '').toLowerCase().includes(q)
    );
  }, [searchQuery, libraryMacroKeys, t]);

  const handleAssignCombo = () => {
    if (selectedKeyIndex === null) return;
    let modMask = 0;
    const parts = [];
    MOD_FLAGS.forEach((m) => {
      if (comboMods[m.id]) {
        modMask |= m.mask;
        parts.push(m.label);
      }
    });
    const hid = webCodeToHidUsage(comboKeyId);
    const targetObj = COMBO_TARGET_KEYS.find((k) => k.id === comboKeyId);
    parts.push(targetObj?.label || comboKeyId);
    const label = parts.join('+');
    emitAssignKeycode({
      id: `combo:${modMask}:${hid & 0xff}`,
      label,
      shortLabel: label,
      type: GLW_KEY_TYPE.HID,
      code1: modMask,
      code2: hid & 0xff,
    });
  };

  const categoryOptions = useMemo(
    () => [
      { value: 'basic', label: t('mchose.keyCatBasic', '基础按键') },
      { value: 'mouse', label: t('mchose.keyCatMouse', '鼠标功能') },
      { value: 'media', label: t('mchose.keyCatMedia', '媒体功能') },
      { value: 'lighting', label: t('mchose.keyCatLighting', '灯效功能') },
      { value: 'extended', label: t('mchose.keyCatExtended', '扩展功能') },
      { value: 'macro', label: t('mchose.keyCatMacro', '快捷指令') },
    ],
    [t]
  );

  const vGap = 4;
  const availW = Math.max(760, basicStageSize.width - 14);
  const availH = Math.max(196, basicStageSize.height - 10);
  const unitByW = availW / 23;
  const rowHByH = (availH - 5 * vGap) / 6;
  const vUnit = Math.max(36, Math.min(54, Math.floor(Math.min(unitByW, rowHByH * 1.14))));
  const vRowH = Math.max(32, Math.min(48, Math.floor(Math.min(rowHByH, vUnit * 0.94))));
  const vBoardW = Math.round(23 * vUnit);
  const vBoardH = Math.round(6 * vRowH + 5 * vGap);
  const vFontPx = vUnit >= 46 ? 12 : vUnit >= 40 ? 11 : 10.5;

  const disabledAssign = isBusy || selectedKeyIndex === null;

  return (
    <div
      data-glass="panel"
      className="panel-operation panel-operation-bottom af-lg-panel flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 mb-2 shrink-0 flex-wrap">
        <SegmentedPill
          size="sm"
          ariaLabel={t('mchose.keyCatSelector', '目标键值分类')}
          value={activeCategory}
          onChange={(val) => {
            setActiveCategory(val);
            setSearchQuery('');
          }}
          className="[&_button]:!px-2 [&_button]:!text-[11px] shrink-0"
          options={categoryOptions}
        />

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative w-36">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('mchose.searchKeyPlaceholder', '搜索键名/功能...')}
              className="w-full pl-7 pr-6 py-1 text-xs rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-disabled)] outline-none focus:border-[var(--accent-color)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                aria-label={t('common.clearSearch', '清空搜索')}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {selectedKeyIndex !== null ? (
            <div className="flex items-center gap-1.5">
              <Badge variant="accent" size="sm">
                {selectedKeyLabel || `#${selectedKeyIndex}`} →{' '}
                {currentMappedLabel || selectedKeyLabel}
              </Badge>
              <Button
                variant="secondary"
                size="sm"
                disabled={isBusy}
                onClick={() => onResetKey?.(selectedKeyIndex)}
                icon={<RotateCcw className="w-3 h-3" />}
              >
                {t('common.restoreDefault', '恢复默认')}
              </Button>
            </div>
          ) : (
            <Badge variant="neutral" size="sm">
              {t('mchose.pickKeyOnCanvasHint', '请先在上方键盘点击一个按键')}
            </Badge>
          )}
        </div>
      </div>

      <div
        data-lg3-surface={isLg3 ? 'inset' : undefined}
        className={`${
          isLg3 ? 'lg3-inset-card' : 'af-lg-card border border-[var(--border-hairline)]'
        } p-3 flex-1 min-h-0 flex gap-3 overflow-hidden`}
        style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
      >
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto custom-scrollbar pr-0.5">
          {searchQuery.trim() ? (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                {t('mchose.searchKeyResults', '搜索结果')}: {searchResults.length}
              </div>
              {searchResults.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  {t('mchose.noKeyFound', '未找到匹配键值')}
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-1.5">
                  {searchResults.map((item, idx) => (
                    <button
                      key={`${item.id}_${idx}`}
                      type="button"
                      disabled={disabledAssign}
                      onClick={() => emitAssignKeycode(item)}
                      title={item.desc || item.label}
                      className="af-press p-2 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-left cursor-pointer transition-colors disabled:opacity-45"
                    >
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {item.shortLabel || item.label}
                      </div>
                      <div className="text-[9.5px] text-[var(--text-muted)] truncate">
                        {item.catLabel}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : activeCategory === 'basic' ? (
            <div
              ref={basicStageRef}
              data-testid="mchose-keybinds-104-stage"
              className="flex flex-col items-center justify-center flex-1 min-h-0 w-full overflow-x-auto overflow-y-hidden"
            >
              <div className="relative shrink-0" style={{ width: `${vBoardW}px`, height: `${vBoardH}px` }}>
                {MCHOSE_FULL_104_KEYS.map((k) => {
                  const left = Math.round(k.x * vUnit);
                  const top = Math.round(k.row * (vRowH + vGap));
                  const width = Math.round(k.w * vUnit - vGap);
                  const height = Math.round((k.h || 1) * vRowH + ((k.h || 1) - 1) * vGap);
                  return (
                    <button
                      key={k.id}
                      type="button"
                      disabled={disabledAssign}
                      onClick={() => emitAssignKeycode(buildStandardKeyPayload(k))}
                      style={{
                        position: 'absolute',
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${width}px`,
                        height: `${height}px`,
                        fontSize: `${vFontPx}px`,
                      }}
                      className="af-press rounded-[7px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] font-mono font-semibold flex items-center justify-center truncate px-0.5 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                      title={k.id}
                    >
                      {k.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : activeCategory === 'extended' ? (
            <div className="space-y-3" data-testid="mchose-keybinds-extended-panel">
              {/* 1. 系统与板载核心 */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  系统与板载核心
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
                  {CORE_EXTENDED_KEYS.map((item) => {
                    const IconComp = renderExtItemIcon(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabledAssign}
                        onClick={() => emitAssignKeycode(item)}
                        title={`${item.label}${item.desc ? ` - ${item.desc}` : ''}`}
                        className="af-press p-2 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-left cursor-pointer transition-colors disabled:opacity-45"
                      >
                        <div className="text-[11.5px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5 min-w-0">
                          <IconComp className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                          <span className="truncate">{item.shortLabel || item.label}</span>
                        </div>
                        <div className="text-[9.5px] text-[var(--text-muted)] truncate mt-0.5">
                          {item.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 常用系统与办公快捷指令（实机验证 37 项三元组） */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Windows 常用快捷指令 ({SHORTCUT_KEYS.length})
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                  {SHORTCUT_KEYS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabledAssign}
                      onClick={() => emitAssignKeycode(item)}
                      title={`${item.label} (${item.desc})`}
                      className="af-press px-2 py-1.5 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-left cursor-pointer transition-colors disabled:opacity-45"
                    >
                      <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                        {item.shortLabel}
                      </div>
                      <div className="text-[9px] font-mono text-[var(--text-muted)] truncate">
                        {item.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. 自定义修饰键组合编辑器（UI-Kit Select，零原生 select） */}
              <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                    {t('mchose.comboBuilderTitle', '自定义组合键:')}
                  </span>
                  {MOD_FLAGS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setComboMods((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}
                      className={`px-2 py-1 text-xs font-mono font-semibold rounded-[var(--radius-control-inner,8px)] border cursor-pointer transition-colors ${
                        comboMods[m.id]
                          ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <span className="text-xs font-mono text-[var(--text-muted)]">+</span>
                  <div className="w-40">
                    <Select
                      size="sm"
                      value={comboKeyId}
                      onChange={(val) => setComboKeyId(val)}
                      options={COMBO_SELECT_OPTIONS}
                      ariaLabel="组合键目标按键"
                    />
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={disabledAssign}
                  onClick={handleAssignCombo}
                  icon={<Plus className="w-3.5 h-3.5" />}
                >
                  {t('mchose.applyComboBtn', '写入组合键')}
                </Button>
              </div>
            </div>
          ) : activeCategory === 'mouse' ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {MOUSE_KEYS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabledAssign}
                  onClick={() => emitAssignKeycode(item)}
                  className="af-press p-2.5 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45"
                >
                  <MousePointerClick className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          ) : activeCategory === 'media' ? (
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
              {MEDIA_KEYS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabledAssign}
                  onClick={() => emitAssignKeycode(item)}
                  className="af-press p-2.5 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          ) : activeCategory === 'lighting' ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {LIGHTING_CTRL_KEYS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabledAssign}
                  onClick={() => emitAssignKeycode(item)}
                  className="af-press p-2.5 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 flex-1 min-h-0" data-testid="mchose-keybinds-macro-panel">
              <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    我创建的 ({libraryMacroKeys.length}/30)
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                    板载已分配 {assignedHwSlotsCount}/16
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenMacroManager?.()}
                  >
                    管理指令库
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onOpenMacroManager?.({ createNew: true })}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    新建快捷指令
                  </Button>
                </div>
              </div>

              {libraryMacroKeys.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-[var(--radius-control)] border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/40 text-[var(--text-muted)]">
                  <Sparkles className="w-8 h-8 opacity-40 mb-2" />
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    尚未创建快捷指令
                  </div>
                  <div className="text-[11px] mt-1 mb-3">
                    请先在快捷指令页面新建并编程动作，再返回此处分配给键盘按键
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onOpenMacroManager?.({ createNew: true })}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    前往新建快捷指令
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {libraryMacroKeys.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabledAssign}
                      onClick={() => emitAssignKeycode(item)}
                      title={
                        item.hasData
                          ? `点击将「${item.label}」分配至当前选中按键`
                          : '该指令暂无动作步骤，请先前往指令库编辑'
                      }
                      className={`af-press p-2.5 rounded-[var(--radius-control-inner,8px)] border text-left cursor-pointer transition-colors disabled:opacity-45 ${
                        item.hasData
                          ? 'border-[var(--accent-color)]/45 bg-[var(--accent-soft)]/70 hover:border-[var(--accent-color)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:border-[var(--accent-color)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 min-w-0">
                          <Sparkles className="w-3 h-3 text-[var(--accent-color)] shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.hardwareSlot !== null && (
                          <span className="shrink-0 px-1 py-0.5 rounded-[4px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono text-[9px] font-semibold">
                            #M{item.hardwareSlot + 1}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5 font-mono">
                        {item.subLabel}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 右侧紧凑推荐与最近使用快捷栏 */}
        <aside
          data-testid="mchose-keybinds-quick-rail"
          className="w-[168px] shrink-0 hidden lg:flex flex-col gap-2.5 pl-3 border-l border-[var(--border-hairline)] overflow-y-auto custom-scrollbar"
        >
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold text-[var(--text-muted)] flex items-center gap-1">
              <Monitor className="w-3 h-3 text-[var(--accent-color)]" />
              <span>{isSpecialControlMode ? '特殊键推荐' : '常用推荐'}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {recommendedItems.map((item) => (
                <button
                  key={`rec-${item.id}`}
                  type="button"
                  disabled={disabledAssign}
                  onClick={() => emitAssignKeycode(item)}
                  title={`${item.label}${item.desc ? ` - ${item.desc}` : ''}`}
                  className="af-press px-1.5 py-2 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-[10.5px] font-semibold text-[var(--text-primary)] text-center truncate cursor-pointer transition-colors disabled:opacity-45"
                >
                  {item.shortLabel || item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
            <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">
              最近使用
            </div>
            {recentKeys.length === 0 ? (
              <div className="text-[10px] text-[var(--text-disabled)] leading-relaxed">
                点击任意键值写入后将记录于此
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {recentKeys.map((item) => (
                  <button
                    key={`recent-${item.id}`}
                    type="button"
                    disabled={disabledAssign}
                    onClick={() => emitAssignKeycode(item)}
                    title={item.label}
                    className="af-press px-2 py-1 rounded-[var(--radius-control-inner,8px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/80 hover:border-[var(--accent-color)] hover:bg-[var(--accent-soft)] text-[10.5px] font-mono font-semibold text-[var(--text-primary)] truncate max-w-full cursor-pointer transition-colors disabled:opacity-45"
                  >
                    {item.shortLabel || item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
