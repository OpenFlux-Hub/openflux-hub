import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';
import LiquidMenuPortal from './LiquidMenuPortal.jsx';

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = '请选择',
  disabled = false,
  size = 'md',
  className = '',
  dropdownClassName = '',
  width = 'w-36',
  searchable = false,
  searchPlaceholder = '搜索...',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuPos, setMenuPos] = useState({
    top: 0,
    bottom: undefined,
    left: 0,
    minWidth: 140,
    maxHeight: 256,
    openUpward: false,
  });
  const containerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const q = searchQuery.trim().toLowerCase();
    return options.filter((opt) => {
      const l = String(opt.label || '').toLowerCase();
      const s = String(opt.subLabel || '').toLowerCase();
      const v = String(opt.value || '').toLowerCase();
      return l.includes(q) || s.includes(q) || v.includes(q);
    });
  }, [options, searchable, searchQuery]);

  const updatePosition = useCallback(() => {
    if (!containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const gap = 6;
    const viewportMargin = 8;
    const estimatedHeight = Math.min(264, Math.max(44, options.length * 32 + 12));
    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - gap - viewportMargin);
    const spaceAbove = Math.max(0, rect.top - gap - viewportMargin);
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(112, Math.min(256, openUpward ? spaceAbove : spaceBelow));
    const minWidth = Math.max(140, rect.width);
    const maxLeft = Math.max(viewportMargin, window.innerWidth - minWidth - viewportMargin);
    const left = Math.min(Math.max(viewportMargin, rect.left), maxLeft);
    const top = openUpward
      ? undefined
      : Math.min(window.innerHeight - viewportMargin, rect.bottom + gap);
    const bottom = openUpward
      ? Math.max(viewportMargin, window.innerHeight - rect.top + gap)
      : undefined;

    setMenuPos({
      top,
      bottom,
      left,
      minWidth,
      maxHeight,
      openUpward,
    });
  }, [options.length]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      return undefined;
    }
    updatePosition();
    const rafId = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => {
          updatePosition();
          if (searchable && searchInputRef.current) {
            try {
              searchInputRef.current.focus({ preventScroll: true });
            } catch {}
          }
        })
      : null;

    const handleClickOutside = (e) => {
      const inTrigger = containerRef.current && containerRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inTrigger && !inMenu) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);

    let ro = null;
    if (typeof ResizeObserver === 'function' && containerRef.current) {
      ro = new ResizeObserver(handleReposition);
      ro.observe(containerRef.current);
    }

    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (ro) ro.disconnect();
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isOpen, updatePosition]);

  const selectedOption = options.find((opt) => opt.value === value);
  const triggerSizeClass = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'px-3 py-1.5 text-xs';
  const activeThemeStyle =
    typeof document !== 'undefined'
      ? document.documentElement?.dataset?.themeStyle || document.documentElement?.dataset?.stylePreset
      : '';
  const isLg2 =
    typeof document !== 'undefined' &&
    (activeThemeStyle === 'liquid-glass-2' || activeThemeStyle === 'liquid-glass-3') &&
    document.documentElement?.dataset?.performanceMode !== 'concise';

  return (
    <div
      ref={containerRef}
      className={`relative inline-block text-left select-none ${width} ${className}`}
    >
      {/* 触发按钮 */}
      <button
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`af-select-trigger af-press w-full flex items-center justify-between ${triggerSizeClass} font-semibold border transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
          isOpen
            ? 'border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20 text-[var(--text-primary)]'
            : 'hover:bg-[var(--surface-card)] text-[var(--text-primary)]'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        style={{
          borderRadius: 'var(--comp-input-radius, var(--radius-input, 12px))',
          backgroundColor: 'var(--comp-input-bg, var(--surface-elevated, var(--bg-secondary)))',
          borderColor: isOpen
            ? 'var(--accent-color)'
            : 'var(--comp-input-border, var(--border-hairline, var(--border-color)))',
        }}
      >
        <span
          className="truncate"
          style={selectedOption?.previewFontFamily ? { fontFamily: selectedOption.previewFontFamily } : undefined}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] ml-1.5 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[var(--accent-color)]' : ''
          }`}
          strokeWidth={1.75}
        />
      </button>

      {/* 下拉悬浮菜单（液态玻璃 2.0 启用 Metaball 融球滴落形变与可逆倒放，其余模式平滑降级） */}
      <LiquidMenuPortal
        isOpen={isOpen && !disabled}
        anchorRef={containerRef}
        menuRef={menuRef}
        openUpward={menuPos.openUpward}
        role="listbox"
        menuClassName={`af-select-dropdown af-lg-panel af-squircle ${isLg2 ? '' : 'af-popover-enter'} fixed z-[9999] bg-[var(--surface-glass-modal,var(--surface-glass-card))] shadow-xl overflow-hidden ${dropdownClassName}`}
        menuStyle={{
          top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
          bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
          left: `${menuPos.left}px`,
          minWidth: `${menuPos.minWidth}px`,
          borderRadius: 'var(--radius-control, 12px)',
          '--squircle-radius': 'var(--radius-control, 12px)',
          backdropFilter: 'var(--glass-backdrop, none)',
          WebkitBackdropFilter: 'var(--glass-backdrop, none)',
        }}
      >
        {searchable && (
          <div className="p-1 border-b border-[var(--border-hairline)]">
            <div className="relative flex items-center">
              <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-7 pl-6 pr-2 text-[11px] bg-[var(--surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent-color)]"
                style={{ borderRadius: 'var(--radius-in-control-4, 8px)' }}
              />
            </div>
          </div>
        )}
        <div className="max-h-64 overflow-y-auto p-1" style={{ maxHeight: `${menuPos.maxHeight}px` }}>
          {filteredOptions.length === 0 ? (
            <div className="px-2.5 py-3 text-[11px] text-center text-[var(--text-muted)]">
              未找到匹配项
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-left transition-colors duration-100 cursor-pointer ${
                    isSelected
                      ? 'font-semibold text-[var(--accent-color)] bg-[var(--accent-soft)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]'
                  }`}
                  style={{
                    borderRadius: 'var(--radius-in-control-4, 8px)',
                  }}
                >
                  <div className="flex flex-col min-w-0">
                    <span
                      className="truncate"
                      style={opt.previewFontFamily ? { fontFamily: opt.previewFontFamily } : undefined}
                    >
                      {opt.label}
                    </span>
                    {opt.subLabel && (
                      <span className="text-[10px] text-[var(--text-muted)] font-normal truncate">{opt.subLabel}</span>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 ml-2" strokeWidth={2} />
                  )}
                </button>
              );
            })
          )}
        </div>
      </LiquidMenuPortal>
    </div>
  );
}
