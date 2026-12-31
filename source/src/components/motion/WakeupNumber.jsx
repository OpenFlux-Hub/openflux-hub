import React, { useContext, useEffect, useRef, useState } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

export function formatWakeupValue(val, decimals = 0) {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val ?? '');
  const d = Math.max(0, Math.min(6, Number(decimals) || 0));
  return d > 0 ? num.toFixed(d) : String(Math.round(num));
}

function shouldSkipWakeup(themeCtx) {
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    if (root.getAttribute('data-performance-mode') === 'concise') return true;
    if (root.getAttribute('data-motion-enabled') === 'false') return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch {}
  }
  return false;
}

export function WakeupNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 420,
  className = '',
  style = undefined,
}) {
  const themeCtx = useContext(ThemeContext);
  const numericTarget = Number(value);
  const canAnimate = Number.isFinite(numericTarget) && !shouldSkipWakeup(themeCtx);

  const [displayValue, setDisplayValue] = useState(() =>
    canAnimate ? 0 : value
  );
  const prevValueRef = useRef(value);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!canAnimate || typeof requestAnimationFrame !== 'function') {
      setDisplayValue(value);
      return undefined;
    }

    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const totalMs = Math.max(120, Number(duration) || 420);

    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - startTime) / totalMs));
      const eased = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplayValue(numericTarget * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDisplayValue(numericTarget);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (Object.is(prevValueRef.current, value)) return;
    prevValueRef.current = value;
    if (rafRef.current && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setDisplayValue(value);
  }, [value]);

  const formatted = Number.isFinite(Number(displayValue))
    ? formatWakeupValue(displayValue, decimals)
    : String(value ?? '');

  return (
    <span
      className={`tabular-nums ${className}`}
      style={{ fontVariantNumeric: 'tabular-nums', ...style }}
    >
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export default WakeupNumber;
