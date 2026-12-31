import React, { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

const TONE_CLASS_MAP = {
  accent: 'af-fill-accent',
  amber: 'af-fill-amber',
  emerald: 'af-fill-emerald',
  obsidian: 'af-fill-obsidian',
};

function resolveIsConcise(themeCtx) {
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    if (document.documentElement.getAttribute('data-performance-mode') === 'concise') return true;
    if (document.documentElement.getAttribute('data-motion-enabled') === 'false') return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch {}
  }
  return false;
}

export function Slider({
  value = 0,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  onChangeEnd,
  label,
  valueDisplay,
  disabled = false,
  className = '',
  id,
  variant = 'hybrid',
  precisionRuler = false,
  ticks: customTicks = null,
  tone = 'accent',
  bubbleMode = 'always',
  zones = null,
  showGlassLens = true,
  'data-testid': dataTestId,
  'aria-label': ariaLabel,
}) {
  const generatedId = useId();
  const sliderId = id || generatedId;
  const themeCtx = useContext(ThemeContext);
  const isConcise = resolveIsConcise(themeCtx);

  const isRuler = variant === 'ruler' || Boolean(precisionRuler);
  const resolvedTone = isRuler && tone === 'accent' ? 'obsidian' : tone;
  const fillToneClass = TONE_CLASS_MAP[resolvedTone] || TONE_CLASS_MAP.accent;

  const safeMin = Number.isFinite(Number(min)) ? Number(min) : 0;
  const safeMax = Number.isFinite(Number(max)) ? Number(max) : 100;
  const hasRange = safeMax > safeMin;
  const span = hasRange ? safeMax - safeMin : 0;

  const hasExplicitValue =
    value !== '' &&
    value !== null &&
    value !== undefined &&
    !(typeof value === 'string' && value.trim() === '') &&
    Number.isFinite(Number(value));
  const rawNumValue = hasExplicitValue ? Number(value) : safeMin;
  const numValue = hasRange ? Math.min(safeMax, Math.max(safeMin, rawNumValue)) : safeMin;
  const ratio = hasRange ? Math.min(1, Math.max(0, (numValue - safeMin) / span)) : 0;

  const [isDragging, setIsDragging] = useState(false);
  const isLensActive = Boolean(!disabled && showGlassLens && !isConcise && isDragging);

  const thumbRef = useRef(null);
  const tipRef = useRef(null);
  const captureTargetRef = useRef(null);
  const capturePointerIdRef = useRef(null);
  const latestValueRef = useRef(numValue);
  latestValueRef.current = numValue;
  const onChangeEndRef = useRef(onChangeEnd);
  onChangeEndRef.current = onChangeEnd;
  const physicsRef = useRef({
    dragging: false,
    hasLastX: false,
    lastX: 0,
    lastT: 0,
    targetVel: 0,
    smoothVel: 0,
    rafId: null,
  });

  const releasePointerCaptureSafe = useCallback(() => {
    if (captureTargetRef.current && capturePointerIdRef.current !== null && capturePointerIdRef.current !== undefined) {
      try {
        captureTargetRef.current.releasePointerCapture?.(capturePointerIdRef.current);
      } catch {}
    }
    captureTargetRef.current = null;
    capturePointerIdRef.current = null;
  }, []);

  const stopPhysics = useCallback(() => {
    const p = physicsRef.current;
    p.dragging = false;
    p.hasLastX = false;
    p.targetVel = 0;
    p.smoothVel = 0;
    if (p.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(p.rafId);
      p.rafId = null;
    }
    if (thumbRef.current?.style) {
      thumbRef.current.style.setProperty('--sx', '1');
      thumbRef.current.style.setProperty('--sy', '1');
      thumbRef.current.style.setProperty('--rot', '0deg');
    }
    if (tipRef.current?.style) {
      tipRef.current.style.setProperty('--tip-tilt', '0deg');
    }
  }, []);

  useEffect(() => {
    if (isConcise || disabled) {
      setIsDragging(false);
      releasePointerCaptureSafe();
      stopPhysics();
    }
  }, [isConcise, disabled, releasePointerCaptureSafe, stopPhysics]);

  useEffect(() => {
    if (!isDragging || typeof window === 'undefined') return undefined;
    const onGlobalPointerEnd = () => {
      setIsDragging(false);
      physicsRef.current.dragging = false;
      physicsRef.current.hasLastX = false;
      releasePointerCaptureSafe();
      onChangeEndRef.current?.(latestValueRef.current);
    };
    window.addEventListener('pointerup', onGlobalPointerEnd);
    window.addEventListener('pointercancel', onGlobalPointerEnd);
    window.addEventListener('blur', onGlobalPointerEnd);
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
      window.removeEventListener('blur', onGlobalPointerEnd);
    };
  }, [isDragging, releasePointerCaptureSafe]);

  useEffect(() => () => {
    releasePointerCaptureSafe();
    stopPhysics();
  }, [releasePointerCaptureSafe, stopPhysics]);

  const physicsTick = useCallback(() => {
    const p = physicsRef.current;
    if (isConcise || !showGlassLens) {
      stopPhysics();
      return;
    }

    if (!Number.isFinite(p.targetVel)) p.targetVel = 0;
    if (!Number.isFinite(p.smoothVel)) p.smoothVel = 0;

    p.smoothVel += (p.targetVel - p.smoothVel) * 0.22;
    p.targetVel *= 0.76;

    const speedNorm = Math.min(1, Math.abs(p.smoothVel) / 1400);
    const sx = 1 + speedNorm * 0.12;
    const sy = 1 - speedNorm * 0.07;
    const rot = Math.max(-9, Math.min(9, (p.smoothVel / 1400) * 9));

    if (thumbRef.current?.style) {
      thumbRef.current.style.setProperty('--sx', sx.toFixed(4));
      thumbRef.current.style.setProperty('--sy', sy.toFixed(4));
      thumbRef.current.style.setProperty('--rot', `${rot.toFixed(2)}deg`);
    }
    if (tipRef.current?.style) {
      tipRef.current.style.setProperty('--tip-tilt', `${(rot * 1.35).toFixed(2)}deg`);
    }

    if ((p.dragging || Math.abs(p.smoothVel) > 6) && typeof requestAnimationFrame === 'function') {
      p.rafId = requestAnimationFrame(physicsTick);
    } else {
      stopPhysics();
    }
  }, [isConcise, showGlassLens, stopPhysics]);

  const handlePointerDown = (e) => {
    if (disabled) return;
    if (e.pointerId !== undefined && e.pointerId !== null) {
      captureTargetRef.current = e.currentTarget;
      capturePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget?.setPointerCapture?.(e.pointerId);
      } catch {}
    }
    setIsDragging(true);
    if (isConcise || !showGlassLens || typeof requestAnimationFrame !== 'function') return;
    const p = physicsRef.current;
    p.dragging = true;
    p.hasLastX = Number.isFinite(e.clientX);
    p.lastX = p.hasLastX ? e.clientX : 0;
    p.lastT = typeof performance !== 'undefined' ? performance.now() : Date.now();
    p.targetVel = 0;
    if (!p.rafId) {
      p.rafId = requestAnimationFrame(physicsTick);
    }
  };

  const handlePointerMove = (e) => {
    const p = physicsRef.current;
    if (!p.dragging || isConcise || !showGlassLens) return;
    if (!Number.isFinite(e.clientX)) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!p.hasLastX) {
      p.lastX = e.clientX;
      p.hasLastX = true;
      p.lastT = now;
      return;
    }
    const dt = Math.max(8, now - p.lastT);
    const vx = ((e.clientX - p.lastX) / dt) * 1000;
    if (!Number.isFinite(vx)) return;
    p.targetVel = Math.max(-2400, Math.min(2400, vx));
    p.lastX = e.clientX;
    p.lastT = now;
  };

  const handlePointerEnd = () => {
    if (isDragging) {
      onChangeEndRef.current?.(latestValueRef.current);
    }
    setIsDragging(false);
    physicsRef.current.dragging = false;
    physicsRef.current.hasLastX = false;
    releasePointerCaptureSafe();
  };

  const handleChange = (e) => {
    if (disabled) return;
    const nextVal = Number(e.target.value);
    latestValueRef.current = nextVal;
    if (typeof onChange === 'function') {
      onChange(nextVal);
    }
  };

  const rulerTicks = useMemo(() => {
    if (!isRuler && !Array.isArray(customTicks)) return [];
    if (Array.isArray(customTicks) && customTicks.length > 0) {
      return customTicks.map((item, idx) => {
        const val = typeof item === 'number' ? item : Number(item?.value ?? safeMin);
        const tickRatio = hasRange ? (val - safeMin) / span : 0;
        const isMajor =
          typeof item === 'object' && item !== null && 'major' in item
            ? Boolean(item.major)
            : idx === 0 || idx === customTicks.length - 1 || val % 5 === 0;
        return {
          val,
          label: typeof item === 'object' && item !== null && item.label !== undefined ? item.label : val,
          pct: Math.min(100, Math.max(0, tickRatio * 100)),
          isMajor,
        };
      });
    }
    if (!hasRange) {
      return [{ val: safeMin, label: safeMin, pct: 0, isMajor: true }];
    }
    const start = Math.round(safeMin);
    const end = Math.round(safeMax);
    const total = end - start;
    if (total <= 0 || total > 30) {
      return [0, 0.25, 0.5, 0.75, 1].map((r, i) => {
        const val = Number((safeMin + r * span).toFixed(2));
        return {
          val,
          label: val,
          pct: r * 100,
          isMajor: i === 0 || i === 4 || i === 2,
        };
      });
    }
    const ticks = [];
    for (let v = start; v <= end; v += 1) {
      const tickRatio = (v - safeMin) / span;
      const isMajor = v === start || v === end || v % 5 === 0;
      ticks.push({
        val: v,
        label: v,
        pct: Math.min(100, Math.max(0, tickRatio * 100)),
        isMajor,
      });
    }
    return ticks;
  }, [isRuler, customTicks, hasRange, safeMin, safeMax, span]);

  const hideIdleTip = isRuler && bubbleMode === 'drag' && !isDragging;

  return (
    <div
      className={`flex flex-col gap-2 select-none ${disabled ? 'opacity-50' : ''} ${className}`}
      data-slider-variant={isRuler ? 'ruler' : 'hybrid'}
      data-slider-tone={resolvedTone}
      data-performance-mode={isConcise ? 'concise' : 'high'}
    >
      {(label !== undefined || valueDisplay !== undefined) && (
        <div className="flex items-center justify-between gap-2">
          {label !== undefined && (
            <label htmlFor={sliderId} className="text-xs font-medium text-[var(--text-secondary)]">
              {label}
            </label>
          )}
          <span className="text-xs font-mono tabular-nums text-[var(--text-primary)]">
            {valueDisplay !== undefined ? valueDisplay : numValue}
          </span>
        </div>
      )}

      <div className={isRuler ? 'pt-11' : ''}>
        <div
          className={`af-hybrid-slider relative ${isLensActive ? 'is-active' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          {isRuler && (
            <div
              className="af-ruler-tip-anchor"
              style={{ left: `calc(13px + ${ratio} * (100% - 26px))` }}
              aria-hidden="true"
            >
              <div
                ref={tipRef}
                className={`af-ruler-tip tabular-nums ${hideIdleTip ? 'is-idle-hidden' : ''}`}
              >
                {valueDisplay !== undefined ? valueDisplay : numValue}
              </div>
            </div>
          )}

          {rulerTicks.length > 0 && (
            <div className="af-ruler-scale" aria-hidden="true">
              {rulerTicks.map((tk) => {
                const isCurrent = Math.abs(numValue - tk.val) < 0.01;
                const isPassed = tk.val <= numValue + 0.001;
                return (
                  <div
                    key={tk.val}
                    className={`af-ruler-tick ${tk.isMajor ? 'is-major' : 'is-minor'} ${
                      isPassed ? 'is-passed' : ''
                    } ${isCurrent ? 'is-current' : ''}`}
                    style={{ left: `${tk.pct}%` }}
                  >
                    {tk.isMajor && <span className="af-ruler-num tabular-nums">{tk.label ?? tk.val}</span>}
                    <span className="af-ruler-mark" />
                  </div>
                );
              })}
            </div>
          )}

          <div className="relative flex items-center w-full">
            <input
              id={sliderId}
              type="range"
              min={safeMin}
              max={safeMax}
              step={step}
              value={numValue}
              data-testid={dataTestId}
              aria-label={ariaLabel || (typeof label === 'string' ? label : undefined)}
              aria-valuetext={valueDisplay !== undefined ? String(valueDisplay) : undefined}
              disabled={disabled}
              onChange={handleChange}
              className="peer absolute inset-0 z-20 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />

            <div className="af-hybrid-track pointer-events-none w-full">
              <div className="af-hybrid-inner">
                <div
                  className={`af-hybrid-fill ${fillToneClass}`}
                  style={{ width: `calc(20px + ${ratio} * (100% - 20px))` }}
                />
              </div>
            </div>

            <div
              ref={thumbRef}
              data-testid={dataTestId ? `${dataTestId}-thumb` : undefined}
              data-lens-active={isLensActive ? 'true' : 'false'}
              className={`af-hybrid-thumb peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-color)] peer-focus-visible:ring-offset-1 ${
                resolvedTone === 'obsidian' ? 'af-hybrid-thumb--obsidian' : ''
              }`}
              style={{
                left: `calc(13px + ${ratio} * (100% - 26px))`,
                width: isLensActive ? '48px' : 'var(--comp-slider-thumb-width, 16px)',
                height: isLensActive ? '30px' : 'var(--comp-slider-thumb-height, 16px)',
                borderRadius: 'var(--comp-slider-thumb-radius, 9999px)',
                backgroundColor: isLensActive ? undefined : 'var(--comp-slider-thumb, #FFFFFF)',
              }}
            />
          </div>
        </div>
      </div>

      {isRuler && Array.isArray(zones) && zones.length > 0 && (
        <div className="af-ruler-zones">
          {zones.map((z, idx) => {
            const item = typeof z === 'string' ? { label: z, active: false } : z;
            return (
              <span
                key={item.label || idx}
                className={`text-xs transition-colors ${
                  item.active
                    ? 'text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] font-medium'
                }`}
              >
                {item.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Slider;
