import React, { forwardRef } from 'react';

const SIZE_CLASSES = {
  sm: 'h-8 px-2.5 text-xs',
  md: 'h-9 px-3 text-[13px]',
};

export const Input = forwardRef(function Input(
  {
    label,
    error,
    prefixIcon = null,
    suffix = null,
    size = 'md',
    disabled = false,
    className = '',
    containerClassName = '',
    style = undefined,
    id,
    ...rest
  },
  ref
) {
  return (
    <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-medium text-[var(--text-secondary)] select-none"
        >
          {label}
        </label>
      )}
      <div
        className={`af-input flex items-center gap-2 transition-[border-color,background-color,box-shadow] duration-150 focus-within:ring-2 focus-within:ring-[var(--accent-color)]/30 ${
          error
            ? 'border-[var(--error-color,#F04248)]'
            : 'focus-within:border-[var(--accent-color)]'
        } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        } ${className}`}
        style={{
          borderRadius: 'var(--comp-input-radius, var(--radius-input, 12px))',
          backgroundColor: 'var(--comp-input-bg, var(--surface-glass-subcard, var(--surface-elevated)))',
          border: error ? undefined : '1px solid var(--comp-input-border, var(--border-hairline))',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2)',
          ...style,
        }}
      >
        {prefixIcon && (
          <span className="text-[var(--text-muted)] shrink-0 inline-flex items-center">
            {prefixIcon}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          disabled={disabled}
          className="w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:cursor-not-allowed"
          {...rest}
        />
        {suffix && (
          <span className="text-xs text-[var(--text-muted)] shrink-0 inline-flex items-center">
            {suffix}
          </span>
        )}
      </div>
      {error && (
        <p className="text-[11px] text-[var(--error-color,#F04248)]">{error}</p>
      )}
    </div>
  );
});

export default Input;
