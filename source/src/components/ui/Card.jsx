import React from 'react';
import { useGlassTiltSpotlight } from '../motion/useGlassTiltSpotlight.js';

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

export function Card({
  variant = 'default',
  padding = 'md',
  selected = false,
  spotlight = false,
  className = '',
  style = undefined,
  children,
  ...rest
}) {
  const { cardRef } = useGlassTiltSpotlight({ disabled: !spotlight });

  const isGlass = variant === 'glass';
  const isElevated = variant === 'elevated';
  const isInteractive = variant === 'interactive';
  const isBordered = variant === 'bordered';

  const materialClass = isElevated
    ? 'af-lg-subcard af-squircle bg-[var(--surface-glass-subcard,var(--surface-elevated))]'
    : isGlass
    ? 'af-lg-card af-glass af-squircle bg-[var(--surface-glass-card)]'
    : isBordered
    ? 'af-squircle bg-[var(--comp-card-bg,var(--surface-card))]'
    : 'af-lg-card af-squircle bg-[var(--comp-card-bg,var(--surface-card))]';

  const borderClass = selected
    ? 'border border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20'
    : isBordered
    ? 'border border-[var(--border-hairline)]'
    : '';

  const resolvedRadius = 'var(--comp-card-radius, var(--radius-card, 18px))';

  return (
    <div
      ref={spotlight ? cardRef : undefined}
      data-card-selected={selected ? 'true' : undefined}
      className={`af-card relative transition-[background-color,border-color,box-shadow] duration-150 ${materialClass} ${borderClass} ${
        isInteractive
          ? 'af-lg-interactive af-hover-lift cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/60'
          : ''
      } ${spotlight ? 'af-spotlight-card' : ''} ${PADDING_CLASSES[padding] || PADDING_CLASSES.md} ${className}`}
      style={{
        borderRadius: resolvedRadius,
        '--squircle-radius': resolvedRadius,
        border: selected || isBordered ? undefined : 'var(--comp-card-border, 1px solid var(--border-hairline))',
        boxShadow: 'var(--comp-card-shadow, none)',
        ...style,
      }}
      {...rest}
    >
      {spotlight && <span aria-hidden="true" className="af-spotlight-glow" />}
      {children}
    </div>
  );
}

export default Card;
