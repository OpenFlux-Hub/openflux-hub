import React from 'react';

export function SidebarItem({
  active = false,
  icon = null,
  label,
  badge = null,
  disabled = false,
  onClick,
  className = '',
  ...rest
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
        onClick?.(e);
      }}
      data-active={active ? 'true' : 'false'}
      className={`af-sidebar-item af-press relative w-full flex items-center justify-between gap-2.5 px-3 py-2 text-[13px] font-medium transition-[background-color,color,border-color] duration-150 select-none focus:outline-none focus-visible:outline-none ${
        active
          ? 'text-[var(--comp-sidebar-active-text,var(--text-primary))] border border-[var(--border-hairline)]'
          : 'text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]'
      } ${disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
      style={{
        borderRadius: 'var(--comp-sidebar-radius, var(--radius-in-panel-12, 10px))',
        backgroundColor: active
          ? 'var(--comp-sidebar-active-bg, var(--surface-elevated))'
          : undefined,
      }}
      {...rest}
    >
      {active && (
        <span
          aria-hidden="true"
          className="af-sidebar-leftbar hidden absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--accent-color)]"
        />
      )}
      <span className="flex items-center gap-2.5 min-w-0">
        {icon && (
          <span className="w-4 h-4 inline-flex items-center justify-center shrink-0 text-[var(--text-secondary)]">
            {icon}
          </span>
        )}
        <span className="truncate">{label}</span>
      </span>
      {badge !== null && badge !== undefined && (
        <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
          {badge}
        </span>
      )}
    </button>
  );
}

export default SidebarItem;
