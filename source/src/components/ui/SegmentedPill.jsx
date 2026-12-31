import React, { useCallback, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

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

const SIZE_CLASSES = {
  sm: 'px-2.5 py-1 text-[11px]',
  md: 'px-3 py-1.5 text-xs',
  lg: 'px-4 py-2 text-sm',
};

export function SegmentedPill({
  options = [],
  value,
  onChange,
  size = 'md',
  disabled = false,
  className = '',
  pillClassName = '',
  ariaLabel,
  'data-testid': dataTestId,
}) {
  const themeCtx = useContext(ThemeContext);
  const isConcise = resolveIsConcise(themeCtx);

  const trackRef = useRef(null);
  const pillRef = useRef(null);
  const btnRefs = useRef(new Map());
  const prevLeftRef = useRef(null);
  const prevWidthRef = useRef(null);
  const wasHiddenRef = useRef(true);
  const animRef = useRef(null);
  const timerRef = useRef(null);

  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const getOptionValue = (rawOpt) =>
    typeof rawOpt === 'object' && rawOpt !== null
      ? (rawOpt.value !== undefined ? rawOpt.value : rawOpt.id)
      : rawOpt;

  const optionsKey = options.map((o) => String(getOptionValue(o))).join('|');

  const syncPill = useCallback(
    (animateStretch = false) => {
      const pill = pillRef.current;
      const activeBtn = btnRefs.current.get(value);
      if (!pill || !activeBtn) {
        if (pill) {
          pill.style.opacity = '0';
        }
        wasHiddenRef.current = true;
        return;
      }

      const nextLeft = activeBtn.offsetLeft;
      const nextWidth = activeBtn.offsetWidth;

      if (nextWidth <= 0) {
        pill.style.opacity = '0';
        wasHiddenRef.current = true;
        return;
      }

      const wasHidden = wasHiddenRef.current;
      const prevLeft = prevLeftRef.current ?? nextLeft;
      const prevWidth = prevWidthRef.current ?? nextWidth;

      if (nextLeft === prevLeft && nextWidth === prevWidth && !wasHidden) {
        return;
      }

      wasHiddenRef.current = false;
      prevLeftRef.current = nextLeft;
      prevWidthRef.current = nextWidth;

      pill.style.opacity = '1';
      pill.style.transition = 'none';
      pill.style.width = `${nextWidth}px`;
      pill.style.transform = `translateX(${nextLeft}px)`;

      if (isConcise || wasHidden || !animateStretch) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (animRef.current) {
          try { animRef.current.cancel(); } catch {}
          animRef.current = null;
        }
        return;
      }

      const delta = Math.abs(nextLeft - prevLeft);
      if (delta > 2 && typeof pill.animate === 'function') {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (animRef.current) {
          try { animRef.current.cancel(); } catch {}
          animRef.current = null;
        }

        const extra = delta > 8 ? Math.min(24, delta * 0.24) : 0;
        const midLeft = prevLeft + (nextLeft - prevLeft) * 0.45;
        const midWidth = (prevWidth + nextWidth) * 0.5 + extra;

        try {
          const anim = pill.animate(
            [
              { transform: `translateX(${prevLeft}px)`, width: `${prevWidth}px` },
              { transform: `translateX(${midLeft}px)`, width: `${midWidth}px`, offset: 0.42 },
              { transform: `translateX(${nextLeft}px)`, width: `${nextWidth}px` },
            ],
            {
              duration: 260,
              easing: 'cubic-bezier(0.34, 1.32, 0.64, 1)',
            }
          );
          animRef.current = anim;
          timerRef.current = setTimeout(() => {
            timerRef.current = null;
            if (animRef.current === anim && anim.playState === 'running') {
              try { anim.finish(); } catch {}
            }
          }, 280);
        } catch {}
      }
    },
    [value, isConcise]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (animRef.current) {
        try { animRef.current.cancel(); } catch {}
        animRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    syncPill(prevLeftRef.current !== null && !wasHiddenRef.current);
  }, [syncPill, optionsKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let cancelled = false;
    const handleResize = () => syncPill(false);
    window.addEventListener('resize', handleResize);

    let ro = null;
    if (typeof ResizeObserver === 'function' && trackRef.current) {
      ro = new ResizeObserver(() => syncPill(false));
      ro.observe(trackRef.current);
      btnRefs.current.forEach((btn) => {
        if (btn) ro.observe(btn);
      });
    }

    let io = null;
    if (typeof IntersectionObserver === 'function' && trackRef.current) {
      io = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          syncPill(false);
        }
      });
      io.observe(trackRef.current);
    }

    const handleAncestorSettle = (e) => {
      if (
        e.target !== pillRef.current &&
        e.target instanceof Node &&
        trackRef.current &&
        e.target.contains(trackRef.current)
      ) {
        syncPill(false);
      }
    };
    document.addEventListener('animationend', handleAncestorSettle, true);
    document.addEventListener('transitionend', handleAncestorSettle, true);

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => {
        if (!cancelled) syncPill(false);
      });
    }

    const rafId = window.requestAnimationFrame(() => {
      if (!cancelled) syncPill(false);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('animationend', handleAncestorSettle, true);
      document.removeEventListener('transitionend', handleAncestorSettle, true);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
    };
  }, [syncPill, optionsKey]);

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      data-testid={dataTestId}
      data-performance-mode={isConcise ? 'concise' : 'high'}
      className={`af-segmented-capsule select-none ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}
    >
      <div
        ref={pillRef}
        className={`af-segmented-pill ${pillClassName}`.trim()}
        aria-hidden="true"
      />
      {options.map((rawOpt) => {
        const optValue = getOptionValue(rawOpt);
        const opt =
          typeof rawOpt === 'object' && rawOpt !== null
            ? { ...rawOpt, value: optValue }
            : { value: optValue, label: String(rawOpt) };
        const isActive = opt.value === value;
        const isOptDisabled = disabled || Boolean(opt.disabled);

        return (
          <button
            key={opt.value}
            {...(opt.buttonProps || {})}
            {...(opt.dataSubtab !== undefined ? { 'data-subtab': opt.dataSubtab } : {})}
            ref={(el) => {
              if (el) btnRefs.current.set(opt.value, el);
              else btnRefs.current.delete(opt.value);
            }}
            type="button"
            role="radio"
            aria-checked={isActive}
            disabled={isOptDisabled}
            onClick={(e) => {
              if (!isOptDisabled && typeof onChange === 'function' && opt.value !== value) {
                if (typeof e.currentTarget?.scrollIntoView === 'function') {
                  try {
                    e.currentTarget.scrollIntoView({
                      behavior: isConcise ? 'auto' : 'smooth',
                      block: 'nearest',
                      inline: 'nearest',
                    });
                  } catch {}
                }
                onChange(opt.value);
              }
            }}
            title={opt.title}
            className={`relative z-[2] inline-flex items-center justify-center gap-1.5 rounded-[inherit] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 ${sizeCls} ${
              isActive
                ? 'font-semibold text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            } ${isOptDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedPill;
