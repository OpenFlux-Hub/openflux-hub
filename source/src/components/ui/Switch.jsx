import React, { useId } from 'react';

export function Switch({
  checked = false,
  onChange,
  onCheckedChange,
  disabled = false,
  size = 'md',
  label,
  description,
  id,
  className = '',
  ...rest
}) {
  const generatedId = useId();
  const switchId = id || generatedId;
  const isSm = size === 'sm';
  const trackSize = isSm ? 'w-9 h-5' : 'w-11 h-6';
  const thumbSize = isSm ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const thumbTranslate = checked
    ? isSm
      ? 'translate-x-4'
      : 'translate-x-5'
    : 'translate-x-0.5';

  const handleToggle = () => {
    if (disabled) return;
    const cb = typeof onChange === 'function' ? onChange : onCheckedChange;
    if (typeof cb === 'function') {
      cb(!checked);
    }
  };

  const buttonNode = (
    <button
      {...rest}
      id={switchId}
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      disabled={disabled}
      onClick={handleToggle}
      className={`af-press af-switch-track relative inline-flex items-center shrink-0 transition-[background-color,opacity,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45 ${trackSize} ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${!label && !description ? className : ''}`}
      style={{
        borderRadius: 'var(--comp-switch-radius, var(--radius-pill, 9999px))',
        backgroundColor: checked
          ? 'var(--comp-switch-bg-on, var(--accent-color))'
          : 'var(--comp-switch-bg-off, rgba(128,128,128,0.22))',
        boxShadow: checked
          ? 'inset 0 1.5px 0 rgba(255, 255, 255, 0.42), inset 0 -1px 1px rgba(0, 0, 0, 0.12)'
          : 'inset 0 1px 2px rgba(15, 23, 42, 0.14), inset 0 -1px 0 rgba(255, 255, 255, 0.24)',
      }}
    >
      <span
        className={`af-switch-thumb inline-block bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] ${thumbSize} ${thumbTranslate}`}
        style={{
          borderRadius: 'var(--comp-switch-radius, var(--radius-pill, 9999px))',
          boxShadow: '0 2px 5px rgba(15, 23, 42, 0.24), inset 0 1.5px 0 rgba(255, 255, 255, 0.96)',
        }}
      />
    </button>
  );

  if (!label && !description) {
    return buttonNode;
  }

  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        {label && (
          <label
            htmlFor={switchId}
            className="block text-[13px] font-medium text-[var(--text-primary)] cursor-pointer select-none"
          >
            {label}
          </label>
        )}
        {description && (
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{description}</p>
        )}
      </div>
      {buttonNode}
    </div>
  );
}

export default Switch;
