import React from 'react';

const DOT_COLOR_MAP = {
  blue: 'var(--lg3-accent-blue, #5C94FA)',
  emerald: 'var(--lg3-accent-emerald, #4CDB90)',
  amber: 'var(--lg3-accent-amber, #FABE52)',
  neutral: 'var(--lg3-dot-neutral, rgba(100, 116, 139, 0.65))',
};

/**
 * Optical grouping container for adjacent Liquid Glass 3.0 interactive controls.
 * Mirrors macOS 26+ `GlassEffectContainer(spacing: 8-10)` so neighboring glass
 * controls share a unified refraction spacing rhythm.
 */
export function GlassEffectContainer({
  children,
  spacing = 10,
  className = '',
  style,
  ...props
}) {
  const resolvedGap = typeof spacing === 'number' ? `${spacing}px` : spacing;
  return (
    <div
      data-glass-group="true"
      className={`lg3-glass-group ${className}`.trim()}
      style={{
        gap: resolvedGap,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Liquid Glass 3.0 interactive button primitive.
 * - `primary`: white-tinted clear glass CTA (dark) / luminous accent glass CTA (light)
 * - `secondary`: subtle clear glass action button
 * - `icon`: 28x28 circular glass icon button (`motion.iconHover` 1.04 / `motion.iconPress` 0.96)
 */
export function GlassButton({
  variant = 'primary',
  size = 'lg',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const variantClass =
    variant === 'icon'
      ? 'lg3-glass-icon-btn'
      : variant === 'secondary'
      ? 'lg3-glass-btn-secondary'
      : 'lg3-glass-btn-primary';

  return (
    <button
      type={type}
      data-lg3-variant={variant}
      data-lg3-size={size}
      className={`${variantClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Liquid Glass 3.0 section & focal inset surface primitive.
 * - Default (`focal = false`): Open, de-boxed transparent canvas section under LG3
 *   (separated by whitespace and 0.5px hairlines — zero box-in-box clutter).
 * - Focal (`focal = true`): Single-layer matte inset card (14px radius, 0.5px subtle border,
 *   ZERO backdrop-filter) reserved exclusively for high-value focal cards (device status,
 *   live preview well, color-picker well, About summary).
 */
export function InsetCard({
  children,
  className = '',
  padding = 'p-4',
  focal = false,
  ...props
}) {
  const classes = ['lg3-inset-card', focal ? 'lg3-focal-inset' : '', padding, className]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      data-lg3-surface="inset"
      data-lg3-focal={focal ? 'true' : undefined}
      className={classes}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * 0.5px hairline divider (horizontal or vertical) with optional 10px inset.
 */
export function HairlineDivider({
  className = '',
  inset = true,
  orientation = 'horizontal',
  ...props
}) {
  const isVertical = orientation === 'vertical';
  const baseClass = isVertical ? 'lg3-hairline-v' : 'lg3-hairline';
  const insetClass = inset ? (isVertical ? 'lg3-hairline-v--inset' : 'lg3-hairline--inset') : '';
  const classes = [baseClass, insetClass, className].filter(Boolean).join(' ');
  return (
    <div
      role="separator"
      aria-orientation={isVertical ? 'vertical' : 'horizontal'}
      className={classes}
      {...props}
    />
  );
}

/**
 * 28px-high, 10px-radius status & version pill with a 6x6 semantic luminous dot
 * and tabular numeric typography.
 */
export function StatusVersionPill({
  dotColor = 'blue',
  children,
  className = '',
  ...props
}) {
  const resolvedDotColor = DOT_COLOR_MAP[dotColor] || DOT_COLOR_MAP.blue;
  return (
    <span
      data-lg3-dot={dotColor}
      className={`lg3-status-pill tabular-nums ${className}`.trim()}
      {...props}
    >
      <span
        aria-hidden="true"
        className="lg3-status-pill-dot"
        style={{ '--lg3-dot-color': resolvedDotColor }}
      />
      <span className="truncate">{children}</span>
    </span>
  );
}

/**
 * 20px-high capsule luminous glass micro-badge (`Primary`, `Connected`, etc.).
 * Automatically degrades to solid semantic fill under reduced-transparency / concise mode.
 */
export function LuminousMicroBadge({
  tone = 'emerald',
  children,
  className = '',
  ...props
}) {
  return (
    <span
      data-lg3-tone={tone}
      className={`lg3-micro-badge ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}

/**
 * 3-up visual thumbnail choice tile (`components.md` §7):
 * 52px preview canvas, 7px inner radius, 3px inset padding, 10px concentric selected ring.
 */
export function VisualChoiceTile({
  selected = false,
  label,
  preview,
  onClick,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      aria-pressed={Boolean(selected)}
      data-selected={selected ? 'true' : 'false'}
      onClick={onClick}
      className={`lg3-visual-tile ${className}`.trim()}
      {...props}
    >
      <span className="lg3-visual-tile-frame">
        <span className="lg3-visual-tile-preview">{preview}</span>
      </span>
      {label !== undefined && label !== null && (
        <span className="lg3-visual-tile-label">{label}</span>
      )}
    </button>
  );
}

export default {
  GlassEffectContainer,
  GlassButton,
  InsetCard,
  HairlineDivider,
  StatusVersionPill,
  LuminousMicroBadge,
  VisualChoiceTile,
};
