import React, { useMemo } from 'react';
import { computeMiniKeyboardGeometry } from './miniKeyboardGeometry.js';

export { computeMiniKeyboardGeometry };

export function MiniKeyboardSvg({
  layout = null,
  layoutKey = null,
  className = '',
  highlightWasd = true,
  accentColor = null,
  ariaLabel = 'Keyboard layout preview',
  ...rest
}) {
  const geo = useMemo(
    () => computeMiniKeyboardGeometry(layout, { layoutKey }),
    [layout, layoutKey]
  );

  const resolvedAccent = accentColor || 'var(--accent-color, #3C61F2)';

  return (
    <svg
      viewBox={geo.viewBox}
      role="img"
      aria-label={ariaLabel}
      data-testid="mini-keyboard-svg"
      data-key-count={geo.keys.length}
      data-space-count={geo.spaceCount}
      className={`block select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...rest}
    >
      {/* Outer keyboard chassis */}
      <rect
        x="1"
        y="1"
        width={Math.max(0, geo.width - 2)}
        height={Math.max(0, geo.height - 2)}
        rx={geo.chassisRadius}
        fill="var(--surface-elevated, rgba(148, 163, 184, 0.14))"
        fillOpacity="0.9"
        stroke="var(--border-hairline, rgba(148, 163, 184, 0.28))"
        strokeWidth="1.2"
      />
      {/* Recessed switch plate */}
      <rect
        x="4.5"
        y="4.5"
        width={Math.max(0, geo.width - 9)}
        height={Math.max(0, geo.height - 9)}
        rx={Math.max(3, geo.chassisRadius - 3)}
        fill="var(--text-primary, #1A1C1F)"
        fillOpacity="0.06"
      />
      {/* Keycap matrix */}
      {geo.keys.map((k) => {
        const isLit = highlightWasd && k.isWasd;
        const fill = isLit
          ? resolvedAccent
          : k.isAccentEdge
          ? resolvedAccent
          : 'var(--surface-card, #FFFFFF)';
        const fillOpacity = isLit ? 0.88 : k.isAccentEdge ? 0.24 : 0.92;
        const stroke = isLit
          ? resolvedAccent
          : 'var(--border-hairline, rgba(148, 163, 184, 0.35))';

        return (
          <rect
            key={k.id}
            data-key-id={k.id}
            x={k.x}
            y={k.y}
            width={k.w}
            height={k.h}
            rx={k.rx}
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth="0.7"
          />
        );
      })}
    </svg>
  );
}

export default MiniKeyboardSvg;
