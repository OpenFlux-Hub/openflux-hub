import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-9 px-3 text-[13px]',
};

export function Select({
  value,
  onChange,
  options = [],
  placeholder = '请选择',
  disabled = false,
  size = 'md',
  className = '',
  dropdownClassName = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div ref={containerRef} className={`relative inline-block text-left select-none ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`af-select-trigger af-press w-full flex items-center justify-between gap-2 font-medium transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        } ${
          isOpen
            ? 'border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20'
            : 'hover:bg-[var(--surface-card)]'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} text-[var(--text-primary)]`}
        style={{
          borderRadius: 'var(--comp-input-radius, var(--radius-input, 12px))',
          backgroundColor: 'var(--comp-input-bg, var(--surface-elevated))',
          border: isOpen ? undefined : '1px solid var(--comp-input-border, var(--border-hairline))',
        }}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[var(--accent-color)]' : ''
          }`}
          strokeWidth={1.75}
        />
      </button>

      {isOpen && !disabled && (
        <div
          role="listbox"
          className={`af-select-dropdown af-lg-panel af-squircle af-popover-enter absolute right-0 mt-1.5 w-full min-w-[160px] z-50 bg-[var(--surface-glass-modal,var(--surface-glass-card))] shadow-xl overflow-hidden ${dropdownClassName}`}
          style={{
            borderRadius: 'var(--radius-control, 12px)',
            '--squircle-radius': 'var(--radius-control, 12px)',
            backdropFilter: 'var(--glass-backdrop, none)',
            WebkitBackdropFilter: 'var(--glass-backdrop, none)',
          }}
        >
          <div className="max-h-64 overflow-y-auto p-1">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange?.(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-left transition-colors duration-100 cursor-pointer ${
                    isSelected
                      ? 'font-semibold text-[var(--accent-color)] bg-[var(--accent-soft)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]'
                  }`}
                  style={{
                    borderRadius: 'var(--radius-in-control-4, 8px)',
                  }}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="truncate">{opt.label}</span>
                    {opt.subLabel && (
                      <span className="text-[11px] text-[var(--text-muted)] font-normal truncate">
                        {opt.subLabel}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={2} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default Select;
