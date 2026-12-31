import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Search, X } from 'lucide-react';
import { SegmentedPill } from '../components/ui/SegmentedPill.jsx';

/**
 * 标准 104 键全配列绝对网格坐标字典（总宽 23.0u x 6 行，与星闪 KeybindsTab 严格一致）
 */
export const SPARK_FULL_104_COORDINATES = Object.freeze([
  // Row 0: F-Row (y: 0, 16 keys)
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

  // Row 1: Number Row (y: 1, 21 keys)
  { id: 'Backquote', label: '` ~', x: 0, w: 1, row: 1 },
  { id: 'Digit1', label: '1 !', x: 1, w: 1, row: 1 },
  { id: 'Digit2', label: '2 @', x: 2, w: 1, row: 1 },
  { id: 'Digit3', label: '3 #', x: 3, w: 1, row: 1 },
  { id: 'Digit4', label: '4 $', x: 4, w: 1, row: 1 },
  { id: 'Digit5', label: '5 %', x: 5, w: 1, row: 1 },
  { id: 'Digit6', label: '6 ^', x: 6, w: 1, row: 1 },
  { id: 'Digit7', label: '7 &', x: 7, w: 1, row: 1 },
  { id: 'Digit8', label: '8 *', x: 8, w: 1, row: 1 },
  { id: 'Digit9', label: '9 (', x: 9, w: 1, row: 1 },
  { id: 'Digit0', label: '0 )', x: 10, w: 1, row: 1 },
  { id: 'Minus', label: '- _', x: 11, w: 1, row: 1 },
  { id: 'Equal', label: '= +', x: 12, w: 1, row: 1 },
  { id: 'Backspace', label: 'Back', x: 13, w: 2, row: 1 },
  { id: 'Insert', label: 'Ins', x: 15.5, w: 1, row: 1 },
  { id: 'Home', label: 'Home', x: 16.5, w: 1, row: 1 },
  { id: 'PageUp', label: 'PgUp', x: 17.5, w: 1, row: 1 },
  { id: 'NumLock', label: 'Num', x: 19, w: 1, row: 1 },
  { id: 'NumpadDivide', label: '/', x: 20, w: 1, row: 1 },
  { id: 'NumpadMultiply', label: '*', x: 21, w: 1, row: 1 },
  { id: 'NumpadSubtract', label: '-', x: 22, w: 1, row: 1 },

  // Row 2: QWERTY Row (y: 2, 21 keys)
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
  { id: 'BracketLeft', label: '[ {', x: 11.5, w: 1, row: 2 },
  { id: 'BracketRight', label: '] }', x: 12.5, w: 1, row: 2 },
  { id: 'Backslash', label: '\\ |', x: 13.5, w: 1.5, row: 2 },
  { id: 'Delete', label: 'Del', x: 15.5, w: 1, row: 2 },
  { id: 'End', label: 'End', x: 16.5, w: 1, row: 2 },
  { id: 'PageDown', label: 'PgDn', x: 17.5, w: 1, row: 2 },
  { id: 'Numpad7', label: '7', x: 19, w: 1, row: 2 },
  { id: 'Numpad8', label: '8', x: 20, w: 1, row: 2 },
  { id: 'Numpad9', label: '9', x: 21, w: 1, row: 2 },
  { id: 'NumpadAdd', label: '+', x: 22, w: 1, h: 2, row: 2 },

  // Row 3: ASDF Row (y: 3, 16 keys)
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
  { id: 'Semicolon', label: '; :', x: 10.75, w: 1, row: 3 },
  { id: 'Quote', label: '\' "', x: 11.75, w: 1, row: 3 },
  { id: 'Enter', label: 'Enter', x: 12.75, w: 2.25, row: 3 },
  { id: 'Numpad4', label: '4', x: 19, w: 1, row: 3 },
  { id: 'Numpad5', label: '5', x: 20, w: 1, row: 3 },
  { id: 'Numpad6', label: '6', x: 21, w: 1, row: 3 },

  // Row 4: ZXCV Row (y: 4, 17 keys)
  { id: 'ShiftLeft', label: 'Shift', x: 0, w: 2.25, row: 4 },
  { id: 'KeyZ', label: 'Z', x: 2.25, w: 1, row: 4 },
  { id: 'KeyX', label: 'X', x: 3.25, w: 1, row: 4 },
  { id: 'KeyC', label: 'C', x: 4.25, w: 1, row: 4 },
  { id: 'KeyV', label: 'V', x: 5.25, w: 1, row: 4 },
  { id: 'KeyB', label: 'B', x: 6.25, w: 1, row: 4 },
  { id: 'KeyN', label: 'N', x: 7.25, w: 1, row: 4 },
  { id: 'KeyM', label: 'M', x: 8.25, w: 1, row: 4 },
  { id: 'Comma', label: ', <', x: 9.25, w: 1, row: 4 },
  { id: 'Period', label: '. >', x: 10.25, w: 1, row: 4 },
  { id: 'Slash', label: '/ ?', x: 11.25, w: 1, row: 4 },
  { id: 'ShiftRight', label: 'Shift', x: 12.25, w: 2.75, row: 4 },
  { id: 'ArrowUp', label: '↑', x: 16.5, w: 1, row: 4 },
  { id: 'Numpad1', label: '1', x: 19, w: 1, row: 4 },
  { id: 'Numpad2', label: '2', x: 20, w: 1, row: 4 },
  { id: 'Numpad3', label: '3', x: 21, w: 1, row: 4 },
  { id: 'NumpadEnter', label: 'Ent', x: 22, w: 1, h: 2, row: 4 },

  // Row 5: Bottom Space Row (y: 5, 13 keys)
  { id: 'ControlLeft', label: 'Ctrl', x: 0, w: 1.25, row: 5 },
  { id: 'MetaLeft', label: 'Win', x: 1.25, w: 1.25, row: 5 },
  { id: 'AltLeft', label: 'Alt', x: 2.5, w: 1.25, row: 5 },
  { id: 'Space', label: 'Space', x: 3.75, w: 6.25, row: 5 },
  { id: 'AltRight', label: 'Alt', x: 10.0, w: 1.25, row: 5 },
  { id: 'MetaRight', label: 'Win', x: 11.25, w: 1.25, row: 5 },
  { id: 'ContextMenu', label: 'App', x: 12.5, w: 1.25, row: 5 },
  { id: 'ControlRight', label: 'Ctrl', x: 13.75, w: 1.25, row: 5 },
  { id: 'ArrowLeft', label: '←', x: 15.5, w: 1, row: 5 },
  { id: 'ArrowDown', label: '↓', x: 16.5, w: 1, row: 5 },
  { id: 'ArrowRight', label: '→', x: 17.5, w: 1, row: 5 },
  { id: 'Numpad0', label: '0', x: 19, w: 2, row: 5 },
  { id: 'NumpadDecimal', label: '.', x: 21, w: 1, row: 5 },
]);

/**
 * 星闪风格公共 104 键全配列选键底座组件
 * 供 VIA/Vial 与 ZMK 等多协议键盘工作台复用，保持与 KeybindsTab 100% 一致的视觉语言。
 */
export default function SparkKeyPickerDeck({
  categories = [{ value: 'basic', label: '基础' }],
  categoryItems = {},
  activeCategory: controlledCategory,
  onCategoryChange,
  onSelectBasicKey,
  onSelectCategoryItem,
  activeBasicKeyId = null,
  activeCategoryItemId = null,
  extraHeaderRow = null,
  hintText = '点击下方按键即可即时替换上方选中的目标按键',
  targetSummary = null,
  footerHint = '',
  statusText = '',
  statusVariant = 'success',
  disabled = false,
  searchPlaceholder = '搜索按键或功能...',
  testId = 'spark-key-picker-deck',
}) {
  const [innerCategory, setInnerCategory] = useState(categories[0]?.value || 'basic');
  const activeCategory = controlledCategory !== undefined ? controlledCategory : innerCategory;
  const setCategory = (next) => {
    if (onCategoryChange) onCategoryChange(next);
    if (controlledCategory === undefined) setInnerCategory(next);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [basicPitch, setBasicPitch] = useState(32);
  const basicKbRef = useRef(null);
  const categoryStageRef = useRef(null);
  const prevCategoryRef = useRef(activeCategory);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  useEffect(() => {
    if (activeCategory !== 'basic' || normalizedQuery) return undefined;
    const el = basicKbRef.current;
    if (!el) return undefined;

    const calcPitch = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const availH = Math.max(88, rect.height - 14);
      const availW = Math.max(320, rect.width - 18);
      const pitchByH = availH / 6;
      const pitchByW = availW / 23;
      const next = Math.max(20, Math.min(38, Math.floor(Math.min(pitchByH, pitchByW))));
      setBasicPitch(next);
    };

    calcPitch();
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(calcPitch);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [activeCategory, normalizedQuery]);

  useLayoutEffect(() => {
    const prev = prevCategoryRef.current;
    prevCategoryRef.current = activeCategory;
    if (prev === activeCategory) return undefined;

    const el = categoryStageRef.current;
    if (!el || typeof el.animate !== 'function') return undefined;

    const root = typeof document !== 'undefined' ? document.documentElement : null;
    const isConcise =
      root?.getAttribute('data-performance-mode') === 'concise' ||
      root?.getAttribute('data-motion-enabled') === 'false' ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (isConcise) return undefined;

    const order = categories.map((c) => c.value);
    const dir = order.indexOf(activeCategory) >= order.indexOf(prev) ? 1 : -1;
    const anim = el.animate(
      [
        { opacity: 0, transform: `translate3d(${dir * 16}px, 0, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    const clear = () => {
      el.style.transform = '';
      el.style.opacity = '';
    };
    anim.onfinish = clear;
    anim.oncancel = clear;
    return () => {
      try { anim.cancel(); } catch {}
      clear();
    };
  }, [activeCategory, categories]);

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const results = [];
    for (const k of SPARK_FULL_104_COORDINATES) {
      if (k.id.toLowerCase().includes(normalizedQuery) || k.label.toLowerCase().includes(normalizedQuery)) {
        results.push({ kind: 'basic', item: k, key: `b-${k.id}` });
      }
    }
    for (const [catKey, list] of Object.entries(categoryItems || {})) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const hay = `${item.id || ''} ${item.label || ''} ${item.desc || ''} ${item.badge || ''}`.toLowerCase();
        if (hay.includes(normalizedQuery)) {
          results.push({ kind: 'cat', catKey, item, key: `c-${catKey}-${item.id}` });
        }
      }
    }
    return results;
  }, [normalizedQuery, categoryItems]);

  const activeItems = useMemo(() => {
    const list = categoryItems?.[activeCategory];
    return Array.isArray(list) ? list : [];
  }, [categoryItems, activeCategory]);

  const renderKeyLabel = (k, pitch, isSelected) => {
    if (k.label.includes(' ')) {
      const parts = k.label.split(' ');
      if (parts.length === 2) {
        return (
          <span className="flex flex-col items-center justify-center leading-tight select-none">
            <span className={`${pitch >= 32 ? 'text-[8.5px]' : 'text-[7px]'} font-normal ${isSelected ? 'text-[var(--accent-text)] opacity-80' : 'text-[var(--text-secondary)]'}`}>
              {parts[1]}
            </span>
            <span className={`${pitch >= 32 ? 'text-[10.5px]' : 'text-[8.5px]'} font-semibold ${isSelected ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'}`}>
              {parts[0]}
            </span>
          </span>
        );
      }
    }
    if (['↑', '↓', '←', '→'].includes(k.label)) {
      return <span className={`${pitch >= 32 ? 'text-[12.5px]' : 'text-[10.5px]'} font-semibold select-none`}>{k.label}</span>;
    }
    if (k.label.length >= 4) {
      return <span className={`${pitch >= 32 ? 'text-[9.5px]' : 'text-[8px]'} font-semibold select-none tracking-tight`}>{k.label}</span>;
    }
    return <span className={`${pitch >= 32 ? 'text-[11px]' : 'text-[9px]'} font-semibold select-none`}>{k.label}</span>;
  };

  const renderBasic104Keyboard = () => {
    const pitch = basicPitch;
    const gap = pitch >= 32 ? 3 : 2;
    const totalW = Math.round(23 * pitch);
    const totalH = Math.round(6 * pitch);

    return (
      <div
        className="relative select-none shrink-0 m-auto"
        style={{ width: `${totalW}px`, height: `${totalH}px` }}
      >
        {SPARK_FULL_104_COORDINATES.map((k) => {
          const isSelected = Boolean(activeBasicKeyId && activeBasicKeyId === k.id);
          const cleanLabel = k.label.replace('\n', ' ');
          return (
            <button
              key={k.id}
              type="button"
              disabled={disabled}
              data-104-key={k.id}
              onClick={() => onSelectBasicKey?.(k)}
              title={`点击写入 [${cleanLabel}]`}
              style={{
                position: 'absolute',
                left: `${Math.round(k.x * pitch)}px`,
                top: `${Math.round(k.row * pitch)}px`,
                width: `${Math.round(k.w * pitch - gap)}px`,
                height: `${Math.round((k.h || 1) * pitch - gap)}px`,
              }}
              className={`border rounded-[var(--radius-keycap,7px)] font-mono tabular-nums flex items-center justify-center shadow-2xs transition-[background-color,border-color,color] duration-120 px-0.5 tracking-tight cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                isSelected
                  ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)] shadow-xs z-10'
                  : 'bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] border-[var(--border-hairline)]'
              }`}
            >
              {renderKeyLabel(k, pitch, isSelected)}
            </button>
          );
        })}
      </div>
    );
  };

  const renderCategoryChip = (item, onClick, keyVal) => {
    const IconComp = item.icon;
    const isSelected = Boolean(activeCategoryItemId && activeCategoryItemId === item.id);
    return (
      <button
        key={keyVal || item.id}
        type="button"
        disabled={disabled}
        onClick={onClick}
        title={item.desc || item.label}
        className={`af-press h-11 min-w-[54px] px-2.5 border rounded-[var(--radius-keycap,8px)] flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-[background-color,border-color,color] duration-120 shadow-2xs ${
          isSelected
            ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
            : 'bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] border-[var(--border-hairline)]'
        }`}
      >
        {IconComp ? (
          <IconComp className="w-3.5 h-3.5 shrink-0 opacity-90" strokeWidth={1.75} />
        ) : null}
        <span className="text-[11px] font-mono font-semibold leading-none whitespace-nowrap">
          {item.label}
        </span>
      </button>
    );
  };

  const statusToneClass =
    statusVariant === 'warning'
      ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25'
      : statusVariant === 'neutral'
        ? 'text-[var(--text-secondary)] bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
        : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20';

  return (
    <div
      data-testid={testId}
      className="panel-operation af-lg-panel af-squircle panel-operation-keybinds select-none flex flex-col flex-1 min-h-0 justify-between"
    >
      <div className="flex flex-col flex-1 min-h-0 gap-1.5">
        {/* 第 1 行：星闪同款水平分类胶囊 + 右侧搜索框 */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)] shrink-0 min-w-0">
          <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar">
            <SegmentedPill
              size="sm"
              className="w-max"
              value={activeCategory}
              onChange={setCategory}
              ariaLabel="按键功能分类"
              options={categories}
            />
          </div>

          <div className="relative shrink-0">
            <Search
              className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-7 py-1 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control,10px)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)] w-44 font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* 可选第 2 行：协议扩展控制栏（VIA 键码直写 / ZMK Behavior 与双参数） */}
        {extraHeaderRow && (
          <div className="shrink-0 pb-1.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center gap-2 min-w-0">
            {extraHeaderRow}
          </div>
        )}

        {/* 提示与当前目标键 */}
        <div className="text-[11.5px] text-[var(--text-secondary)] flex items-center justify-between gap-2 shrink-0 min-w-0">
          <span className="truncate">{hintText}</span>
          <div className="font-mono shrink-0">{targetSummary}</div>
        </div>

        {/* 主选键区：基础显示等比 104 全配列，其余分类或搜索显示方帽网格 */}
        <div ref={categoryStageRef} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {normalizedQuery ? (
            <div className="af-lg-subcard flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard,14px)] border border-[var(--border-hairline)]">
              {searchResults.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  未找到匹配「{searchQuery}」的按键或功能
                </div>
              ) : (
                <div className="flex flex-wrap items-start content-start gap-2">
                  {searchResults.map((entry) =>
                    entry.kind === 'basic'
                      ? renderCategoryChip(
                          { id: entry.item.id, label: entry.item.label.split(' ')[0], desc: entry.item.id },
                          () => onSelectBasicKey?.(entry.item),
                          entry.key
                        )
                      : renderCategoryChip(
                          entry.item,
                          () => onSelectCategoryItem?.(entry.item, entry.catKey),
                          entry.key
                        )
                  )}
                </div>
              )}
            </div>
          ) : activeCategory === 'basic' ? (
            <div
              ref={basicKbRef}
              className="af-lg-subcard flex-1 min-h-0 overflow-hidden p-1.5 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard,14px)] border border-[var(--border-hairline)] flex items-center justify-center"
            >
              {renderBasic104Keyboard()}
            </div>
          ) : (
            <div className="af-lg-subcard flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 bg-[var(--surface-glass-card)] rounded-[var(--radius-subcard,14px)] border border-[var(--border-hairline)]">
              {activeItems.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  当前分类暂无可用键码项
                </div>
              ) : (
                <div className="flex flex-wrap items-start content-start gap-2">
                  {activeItems.map((item) =>
                    renderCategoryChip(
                      item,
                      () => onSelectCategoryItem?.(item, activeCategory),
                      item.id
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 底部状态条（严格对齐星闪 KeybindsTab） */}
      <div className="pt-1.5 mt-1 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] shrink-0">
        <span className="truncate">{footerHint}</span>
        {statusText && (
          <div className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill,9999px)] border shrink-0 ${statusToneClass}`}>
            <CheckCircle2 className="w-3 h-3 shrink-0" strokeWidth={1.85} />
            <span>{statusText}</span>
          </div>
        )}
      </div>
    </div>
  );
}
