import React from 'react';
import { Loader2 } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-[13px] gap-2',
  lg: 'h-10 px-5 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon = null,
  iconRight = null,
  className = '',
  style = undefined,
  type = 'button',
  children,
  ...rest
}) {
  const isDisabled = disabled || loading;

  const variantClasses = {
    primary:
      'af-btn-specular bg-[var(--comp-btn-bg,var(--accent-color))] text-[var(--comp-btn-text,var(--accent-text))] border border-[var(--comp-btn-border,transparent)] hover:brightness-110',
    secondary:
      'af-btn-specular bg-[var(--surface-glass-subcard,var(--surface-elevated))] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--surface-card)]',
    soft:
      'bg-[var(--accent-soft)] text-[var(--accent-color)] border border-transparent hover:brightness-95',
    outline:
      'bg-transparent text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--surface-elevated)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]',
    danger:
      'af-btn-specular bg-[var(--error-color,#F04248)] text-white border border-transparent hover:brightness-110',
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`af-btn af-press af-lg-interactive inline-flex items-center justify-center font-medium select-none whitespace-nowrap transition-[background-color,border-color,color,filter,opacity,scale] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${
        SIZE_CLASSES[size] || SIZE_CLASSES.md
      } ${variantClasses[variant] || variantClasses.primary} ${
        isDisabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'
      } ${className}`}
      style={{
        borderRadius: 'var(--comp-btn-radius, var(--radius-btn, 12px))',
        ...style,
      }}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={1.75} />
      ) : icon ? (
        <span className="inline-flex items-center justify-center shrink-0">{icon}</span>
      ) : null}
      {children !== undefined && children !== null && <span>{children}</span>}
      {!loading && iconRight ? (
        <span className="inline-flex items-center justify-center shrink-0">{iconRight}</span>
      ) : null}
    </button>
  );
}

export default Button;
