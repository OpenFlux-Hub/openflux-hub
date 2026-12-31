import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

function isMotionConcise(themeCtx) {
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    if (root.getAttribute('data-performance-mode') === 'concise') return true;
    if (root.getAttribute('data-motion-enabled') === 'false') return true;
    if (root.getAttribute('data-motion-sidebar-slide') === 'false') return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch {}
  }
  return false;
}

/**
 * Interruptible Spring-Physics Liquid Pill Indicator Hook.
 *
 * Preserves live mid-flight position & velocity across rapid tab switches so the
 * glass pill smoothly redirects/reverses momentum with velocity-coupled liquid
 * stretch — zero teleport, zero restart snap, locked 60/120fps.
 */
export function useLiquidPill(activeKey, containerRef, options = {}) {
  const {
    itemSelector = '[data-active="true"], .active, [aria-selected="true"]',
    axis = 'auto',
    stiffness = 380,
    damping = 30,
    mass = 1.0,
    maxStretch = 0.15,
    enabled = true,
  } = options;

  const themeCtx = useContext(ThemeContext);
  const pillRef = useRef(null);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(0);
  const springRef = useRef(null); // { x, y, w, h, vx, vy, vw, vh, tx, ty, tw, th }
  const settledRectRef = useRef(null);
  const [hasRect, setHasRect] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const stopLoop = () => {
    if (rafRef.current != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const applyDomRect = (x, y, w, h, sx = 1, sy = 1) => {
    const pillEl = pillRef.current;
    if (!pillEl) return;
    pillEl.style.width = `${w.toFixed(2)}px`;
    pillEl.style.height = `${h.toFixed(2)}px`;
    pillEl.style.transform =
      sx === 1 && sy === 1
        ? `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
        : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  };

  const measureActive = () => {
    const container = containerRef?.current;
    if (!container) return null;
    const activeEl = container.querySelector(itemSelector);
    if (!activeEl) return null;
    const contRect = container.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    if (!itemRect.width && !itemRect.height) return null;
    return {
      x: itemRect.left - contRect.left + (container.scrollLeft || 0),
      y: itemRect.top - contRect.top + (container.scrollTop || 0),
      w: itemRect.width,
      h: itemRect.height,
    };
  };

  const startSpringLoop = () => {
    if (rafRef.current != null || typeof requestAnimationFrame !== 'function') return;
    lastTimeRef.current = performance.now();
    setIsAnimating(true);

    const step = (now) => {
      const sp = springRef.current;
      const pillEl = pillRef.current;
      if (!sp || !pillEl) {
        rafRef.current = null;
        setIsAnimating(false);
        return;
      }

      const elapsed = Math.min(Math.max((now - lastTimeRef.current) / 1000, 0.001), 0.25);
      lastTimeRef.current = now;

      // Adaptive semi-implicit Euler substeps so wall-clock settle time holds even under RAF frame drops
      const substeps = Math.max(2, Math.ceil(elapsed / 0.008));
      const subDt = elapsed / substeps;
      for (let i = 0; i < substeps; i++) {
        sp.vx += ((stiffness * (sp.tx - sp.x) - damping * sp.vx) / mass) * subDt;
        sp.vy += ((stiffness * (sp.ty - sp.y) - damping * sp.vy) / mass) * subDt;
        sp.vw += ((stiffness * (sp.tw - sp.w) - damping * sp.vw) / mass) * subDt;
        sp.vh += ((stiffness * (sp.th - sp.h) - damping * sp.vh) / mass) * subDt;

        sp.x += sp.vx * subDt;
        sp.y += sp.vy * subDt;
        sp.w += sp.vw * subDt;
        sp.h += sp.vh * subDt;
      }

      const resolvedAxis =
        axis === 'horizontal' || axis === 'vertical'
          ? axis
          : Math.abs(sp.vx) + Math.abs(sp.tx - sp.x) >= Math.abs(sp.vy) + Math.abs(sp.ty - sp.y)
          ? 'horizontal'
          : 'vertical';

      const speed = resolvedAxis === 'horizontal' ? Math.abs(sp.vx) : Math.abs(sp.vy);
      const stretchAmt = Math.min(maxStretch, (speed / 2000) * maxStretch);
      const sx = resolvedAxis === 'horizontal' ? 1 + stretchAmt : 1 - stretchAmt * 0.36;
      const sy = resolvedAxis === 'vertical' ? 1 + stretchAmt : 1 - stretchAmt * 0.36;

      const settled =
        Math.abs(sp.tx - sp.x) < 0.25 &&
        Math.abs(sp.ty - sp.y) < 0.25 &&
        Math.abs(sp.tw - sp.w) < 0.25 &&
        Math.abs(sp.th - sp.h) < 0.25 &&
        Math.abs(sp.vx) < 4 &&
        Math.abs(sp.vy) < 4 &&
        Math.abs(sp.vw) < 4 &&
        Math.abs(sp.vh) < 4;

      if (settled) {
        sp.x = sp.tx;
        sp.y = sp.ty;
        sp.w = sp.tw;
        sp.h = sp.th;
        sp.vx = 0;
        sp.vy = 0;
        sp.vw = 0;
        sp.vh = 0;
        settledRectRef.current = { x: sp.x, y: sp.y, w: sp.w, h: sp.h };
        applyDomRect(sp.x, sp.y, sp.w, sp.h, 1, 1);
        rafRef.current = null;
        setIsAnimating(false);
        return;
      }

      applyDomRect(sp.x, sp.y, sp.w, sp.h, sx, sy);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  useLayoutEffect(() => {
    if (!enabled) {
      stopLoop();
      springRef.current = null;
      settledRectRef.current = null;
      setHasRect(false);
      setIsAnimating(false);
      return;
    }

    const nextRect = measureActive();
    if (!nextRect) {
      stopLoop();
      springRef.current = null;
      settledRectRef.current = null;
      setHasRect(false);
      setIsAnimating(false);
      return;
    }

    const concise = isMotionConcise(themeCtx);
    const sp = springRef.current;

    if (!sp || concise || typeof requestAnimationFrame !== 'function') {
      stopLoop();
      springRef.current = {
        x: nextRect.x,
        y: nextRect.y,
        w: nextRect.w,
        h: nextRect.h,
        vx: 0,
        vy: 0,
        vw: 0,
        vh: 0,
        tx: nextRect.x,
        ty: nextRect.y,
        tw: nextRect.w,
        th: nextRect.h,
      };
      settledRectRef.current = nextRect;
      setHasRect(true);
      applyDomRect(nextRect.x, nextRect.y, nextRect.w, nextRect.h, 1, 1);
      setIsAnimating(false);
      return;
    }

    const unchanged =
      Math.abs(nextRect.x - sp.tx) <= 0.5 &&
      Math.abs(nextRect.y - sp.ty) <= 0.5 &&
      Math.abs(nextRect.w - sp.tw) <= 0.5 &&
      Math.abs(nextRect.h - sp.th) <= 0.5;
    if (unchanged) {
      return;
    }

    // Interruptible retargeting: keep current (x, y, w, h) & (vx, vy, vw, vh) intact!
    sp.tx = nextRect.x;
    sp.ty = nextRect.y;
    sp.tw = nextRect.w;
    sp.th = nextRect.h;
    settledRectRef.current = nextRect;
    setHasRect(true);
    applyDomRect(sp.x, sp.y, sp.w, sp.h, 1, 1);
    startSpringLoop();
  }, [activeKey, enabled, themeCtx?.performanceMode]);

  // Sync DOM immediately once hasRect mounts the pill element for the very first time
  useLayoutEffect(() => {
    if (!hasRect) return;
    const sp = springRef.current;
    if (sp && rafRef.current == null) {
      applyDomRect(sp.x, sp.y, sp.w, sp.h, 1, 1);
    }
  }, [hasRect]);

  useEffect(() => {
    return () => {
      stopLoop();
    };
  }, []);

  useEffect(() => {
    const container = containerRef?.current;
    if (!enabled || !container || typeof ResizeObserver !== 'function') return undefined;
    const ro = new ResizeObserver(() => {
      const nextRect = measureActive();
      if (!nextRect) return;
      const sp = springRef.current;
      if (!sp) return;
      // Only snap quietly when not actively flying between tabs
      if (rafRef.current == null) {
        sp.x = nextRect.x;
        sp.y = nextRect.y;
        sp.w = nextRect.w;
        sp.h = nextRect.h;
        sp.tx = nextRect.x;
        sp.ty = nextRect.y;
        sp.tw = nextRect.w;
        sp.th = nextRect.h;
        settledRectRef.current = nextRect;
        applyDomRect(nextRect.x, nextRect.y, nextRect.w, nextRect.h, 1, 1);
      } else {
        sp.tx = nextRect.x;
        sp.ty = nextRect.y;
        sp.tw = nextRect.w;
        sp.th = nextRect.h;
      }
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [enabled]);

  const live = springRef.current || settledRectRef.current;
  const pillStyle =
    hasRect && live
      ? {
          position: 'absolute',
          left: 0,
          top: 0,
          width: `${live.w}px`,
          height: `${live.h}px`,
          transform: `translate3d(${live.x}px, ${live.y}px, 0)`,
          pointerEvents: 'none',
          zIndex: 0,
        }
      : {
          display: 'none',
          pointerEvents: 'none',
        };

  return { pillStyle, pillRef, isAnimating, rect: settledRectRef.current };
}
