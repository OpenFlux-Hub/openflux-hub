import React from 'react';

const VARIANT_CLASSES = {
  neutral:
    'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]',
  accent:
    'bg-[var(--accent-soft)] text-[var(--accent-color)] border border-transparent',
  success:
    'bg-[#00C871]/12 text-[#00A85E] dark:text-[#34D399] border border-transparent',
  warning:
    'bg-[#F59E0B]/12 text-[#B45309] dark:text-[#FBBF24] border border-transparent',
  danger:
    'bg-[#F04248]/12 text-[#DC2626] dark:text-[#F87171] border border-transparent',
};

const DOT_COLOR = {
  neutral: 'bg-[var(--text-muted)]',
  accent: 'bg-[var(--accent-color)]',
  success: 'bg-[#00C871]',
  warning: 'bg-[#F59E0B]',
  danger: 'bg-[#F04248]',
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-[11px] gap-1.5',
  md: 'px-2.5 py-1 text-xs gap-1.5',
};

export function Badge({
  variant = 'neutral',
  appearance,
  dot = false,
  size = 'sm',
  className = '',
  style = undefined,
  children,
  ...rest
}) {
  const isStyleAlias = variant === 'soft' || variant === 'outline' || variant === 'solid';
  const resolvedTone = isStyleAlias ? 'neutral' : VARIANT_CLASSES[variant] ? variant : 'neutral';
  const resolvedAppearance = appearance || (isStyleAlias ? variant : undefined);

  return (
    <span
      data-badge-tone={resolvedTone}
      data-badge-appearance={resolvedAppearance}
      className={`af-badge inline-flex items-center font-medium leading-none whitespace-nowrap select-none ${
        SIZE_CLASSES[size] || SIZE_CLASSES.sm
      } ${VARIANT_CLASSES[resolvedTone] || VARIANT_CLASSES.neutral} ${className}`}
      style={{
        borderRadius: 'var(--comp-badge-radius, var(--radius-pill, 9999px))',
        ...style,
      }}
      {...rest}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`af-badge-dot w-1.5 h-1.5 rounded-full shrink-0 ${DOT_COLOR[resolvedTone] || DOT_COLOR.neutral}`}
        />
      )}
      {children}
    </span>
  );
}

export default Badge;
