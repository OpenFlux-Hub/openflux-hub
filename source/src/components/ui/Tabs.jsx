import React, { useRef } from 'react';
import { useLiquidPill } from '../motion/useLiquidPill.js';

const SIZE_CLASSES = {
  sm: 'px-2.5 py-1 text-xs',
  md: 'px-3.5 py-1.5 text-[13px]',
};

export function Tabs({
  variant = 'pill',
  items = [],
  value,
  onChange,
  size = 'sm',
  className = '',
}) {
  const isUnderline = variant === 'underline';
  const tablistRef = useRef(null);
  const { pillStyle, pillRef, rect } = useLiquidPill(value, tablistRef, {
    enabled: !isUnderline,
    axis: 'horizontal',
    itemSelector: '[aria-selected="true"]',
  });

  if (isUnderline) {
    return (
      <div
        role="tablist"
        className={`flex items-center gap-5 border-b border-[var(--border-hairline)] ${className}`}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => !item.disabled && onChange?.(item.id)}
              className={`af-press relative pb-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
                active
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              } ${item.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 -bottom-px h-0.5 bg-[var(--accent-color)] rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      ref={tablistRef}
      role="tablist"
      className={`relative inline-flex items-center gap-1 p-1 bg-[var(--surface-glass-subcard,var(--surface-elevated))] border border-[var(--border-hairline)] ${className}`}
      style={{
        borderRadius: 'var(--comp-tabs-radius, var(--radius-control, 10px))',
      }}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className="af-liquid-pill"
        style={{
          ...pillStyle,
          borderRadius: 'var(--radius-control-inner, 6px)',
        }}
      />
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => !item.disabled && onChange?.(item.id)}
            className={`af-press relative z-10 inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
              SIZE_CLASSES[size] || SIZE_CLASSES.sm
            } ${
              active
                ? `${!rect ? 'bg-[var(--surface-card)] shadow-xs ' : ''}text-[var(--text-primary)] font-semibold`
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            } ${item.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
            style={{
              borderRadius: 'var(--radius-control-inner, 6px)',
            }}
          >
            {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
