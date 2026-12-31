import React from 'react';

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Panel({
  variant = 'default',
  padding = 'md',
  className = '',
  style = undefined,
  children,
  ...rest
}) {
  const isGlass = variant === 'glass' || variant === 'default';
  const isOperation = variant === 'operation';
  const isDarkStage = variant === 'dark-stage';

  const bgClass = isDarkStage
    ? 'af-squircle bg-[#16181D] text-[#EDEDEF]'
    : isOperation
    ? 'af-lg-subcard af-squircle bg-[var(--surface-glass-subcard,var(--surface-elevated))]'
    : 'af-lg-panel af-squircle bg-[var(--comp-panel-bg,var(--surface-card))]';

  const resolvedRadius = isOperation
    ? 'var(--radius-subcard, 16px)'
    : isDarkStage
    ? 'var(--radius-stage, 16px)'
    : 'var(--comp-panel-radius, var(--radius-panel, 22px))';

  return (
    <section
      className={`af-panel relative transition-[background-color,border-color] duration-150 ${bgClass} ${
        PADDING_CLASSES[padding] || PADDING_CLASSES.md
      } ${className}`}
      style={{
        borderRadius: resolvedRadius,
        '--squircle-radius': resolvedRadius,
        border: isDarkStage
          ? '1px solid rgba(255, 255, 255, 0.08)'
          : 'var(--comp-panel-border, 1px solid var(--border-hairline))',
        ...style,
      }}
      {...rest}
    >
      {children}
    </section>
  );
}

export default Panel;
