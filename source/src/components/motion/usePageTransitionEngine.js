import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

export function computeTransitionDirection(fromId, toId, pageOrder = []) {
  if (!Array.isArray(pageOrder) || pageOrder.length === 0) return 1;
  const fromIdx = pageOrder.indexOf(fromId);
  const toIdx = pageOrder.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1) return 1;
  return toIdx >= fromIdx ? 1 : -1;
}

export function resetPageLayerStyles(layer) {
  if (!layer) return;
  if (layer.style) {
    layer.style.transition = 'none';
    layer.style.transform = '';
    layer.style.opacity = '';
    layer.style.filter = '';
    layer.style.clipPath = '';
    layer.style.zIndex = '';
    layer.style.willChange = '';
  }
  layer.classList?.remove(
    'is-exiting',
    'is-entering',
    'stagger-prep',
    'stagger-run',
    'stagger-out'
  );
}

function isTransitionDisabled(themeCtx, disabled) {
  if (disabled) return true;
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    if (root.getAttribute('data-performance-mode') === 'concise') return true;
    if (root.getAttribute('data-motion-enabled') === 'false') return true;
    if (root.getAttribute('data-motion-entrance') === 'false') return true;
    if (root.getAttribute('data-page-transition') === 'none') return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch {}
  }
  return false;
}

function resolveLayerEl(layerRefs, key) {
  if (!layerRefs || !key) return null;
  const map = layerRefs.current ?? layerRefs;
  if (map instanceof Map) return map.get(key) || null;
  return map[key] || null;
}

function getAllLayers(layerRefs) {
  const map = layerRefs?.current ?? layerRefs;
  if (!map) return [];
  if (map instanceof Map) return Array.from(map.values()).filter(Boolean);
  return Object.values(map).filter(Boolean);
}

export function usePageTransitionEngine({
  activePage,
  layerRefs,
  stageRef = null,
  veilRef = null,
  sheenRef = null,
  pattern = 'directional-push',
  pageOrder = [],
  duration = 440,
  disabled = false,
} = {}) {
  const themeCtx = useContext(ThemeContext);
  const transitionSeqRef = useRef(0);
  const cleanupHandlesRef = useRef([]);
  const prevPageRef = useRef(activePage);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [direction, setDirection] = useState(1);

  const cancelTransitions = useCallback(() => {
    const handles = cleanupHandlesRef.current;
    cleanupHandlesRef.current = [];
    for (const fn of handles) {
      try {
        fn();
      } catch {}
    }
    veilRef?.current?.classList?.remove('is-active');
    const sheenEl = sheenRef?.current;
    if (sheenEl?.style) {
      sheenEl.style.transition = 'none';
      sheenEl.style.opacity = '0';
    }
  }, [veilRef, sheenRef]);

  const runTransition = useCallback(
    (fromId, toId, opts = {}) => {
      const toEl = resolveLayerEl(layerRefs, toId);
      const fromEl = fromId && fromId !== toId ? resolveLayerEl(layerRefs, fromId) : null;
      const allLayers = getAllLayers(layerRefs);

      const seq = ++transitionSeqRef.current;
      cancelTransitions();

      const dir = opts.direction ?? computeTransitionDirection(fromId, toId, pageOrder);
      setDirection(dir);

      const resolvedPattern = opts.pattern || pattern;
      const instant = isTransitionDisabled(themeCtx, disabled) || resolvedPattern === 'none';

      for (const layer of allLayers) {
        resetPageLayerStyles(layer);
        layer.classList?.remove('is-current');
      }

      if (instant || !fromEl || !toEl || typeof requestAnimationFrame !== 'function') {
        if (toEl) {
          resetPageLayerStyles(toEl);
          toEl.classList?.add('is-current');
        }
        setIsTransitioning(false);
        return;
      }

      setIsTransitioning(true);

      const finish = () => {
        if (seq !== transitionSeqRef.current) return;
        resetPageLayerStyles(fromEl);
        fromEl.classList?.remove('is-current');
        resetPageLayerStyles(toEl);
        toEl.classList?.add('is-current');
        cancelTransitions();
        setIsTransitioning(false);
      };

      const schedule = (fn, ms) => {
        const id = setTimeout(() => {
          if (seq !== transitionSeqRef.current) return;
          fn();
        }, ms);
        cleanupHandlesRef.current.push(() => clearTimeout(id));
      };

      fromEl.classList?.add('is-exiting');
      toEl.classList?.add('is-entering');

      const sheenEl = sheenRef?.current;
      const veilEl = veilRef?.current;

      if (resolvedPattern === 'crossfade') {
        fromEl.style.opacity = '1';
        fromEl.style.transform = 'translate3d(0, 0, 0)';
        toEl.style.opacity = '0';
        toEl.style.transform = 'translate3d(0, 6px, 0)';
        void toEl.offsetHeight;

        const rafId = requestAnimationFrame(() => {
          if (seq !== transitionSeqRef.current) return;
          fromEl.style.transition = `opacity ${Math.round(duration * 0.58)}ms cubic-bezier(0.22, 1, 0.36, 1)`;
          fromEl.style.opacity = '0';
          toEl.style.transition = `opacity ${Math.round(duration * 0.88)}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${Math.round(duration * 0.92)}ms cubic-bezier(0.22, 1, 0.36, 1)`;
          toEl.style.opacity = '1';
          toEl.style.transform = 'translate3d(0, 0, 0)';
        });
        cleanupHandlesRef.current.push(() => {
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        });
        schedule(finish, duration);
        return;
      }

      if (resolvedPattern === 'hero-blur') {
        toEl.classList?.add('stagger-prep');
        fromEl.style.opacity = '1';
        fromEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        toEl.style.opacity = '0';
        toEl.style.transform = 'translate3d(0, 8px, 0) scale(0.975)';
        void toEl.offsetHeight;

        const rafId = requestAnimationFrame(() => {
          if (seq !== transitionSeqRef.current) return;
          veilEl?.classList?.add('is-active');
          fromEl.style.transition = `opacity ${Math.round(duration * 0.56)}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1)), transform ${Math.round(duration * 0.65)}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1))`;
          fromEl.style.opacity = '0';
          fromEl.style.transform = 'translate3d(0, -6px, 0) scale(0.96)';

          schedule(() => {
            veilEl?.classList?.remove('is-active');
            toEl.style.transition = `opacity ${Math.round(duration * 0.72)}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1)), transform ${Math.round(duration * 0.78)}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1))`;
            toEl.style.opacity = '1';
            toEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
            toEl.classList?.remove('stagger-prep');
            toEl.classList?.add('stagger-run');
          }, Math.round(duration * 0.36));
        });
        cleanupHandlesRef.current.push(() => {
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        });
        schedule(finish, Math.max(duration, 500));
        return;
      }

      if (resolvedPattern === 'depth-sheet') {
        fromEl.style.opacity = '1';
        fromEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        toEl.style.opacity = '0';
        toEl.style.transform = 'translate3d(0, 48px, 0) scale(0.985)';
        void toEl.offsetHeight;

        const rafId = requestAnimationFrame(() => {
          if (seq !== transitionSeqRef.current) return;
          fromEl.style.transition = `transform ${duration}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1)), opacity ${duration}ms ease`;
          fromEl.style.transform = 'translate3d(0, -10px, 0) scale(0.95)';
          fromEl.style.opacity = '0.45';

          toEl.style.transition = `transform ${duration + 40}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1)), opacity ${Math.round(duration * 0.72)}ms ease`;
          toEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
          toEl.style.opacity = '1';
        });
        cleanupHandlesRef.current.push(() => {
          if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
        });
        schedule(finish, duration + 60);
        return;
      }

      // Default: directional-push / slide-fade (pure GPU transform + opacity, zero per-frame filter blur)
      toEl.classList?.add('stagger-prep');
      fromEl.style.opacity = '1';
      fromEl.style.transform = 'translate3d(0, 0, 0) scale(1)';

      toEl.style.opacity = '0';
      toEl.style.transform = `translate3d(${dir * 22}%, 0, 0) scale(0.985)`;

      if (sheenEl?.style) {
        sheenEl.style.transition = 'none';
        sheenEl.style.opacity = '0.68';
        sheenEl.style.transform = `translateX(${dir > 0 ? '90%' : '-90%'})`;
      }

      void toEl.offsetHeight;

      const rafId = requestAnimationFrame(() => {
        if (seq !== transitionSeqRef.current) return;
        fromEl.style.transition = `transform ${duration}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1)), opacity ${Math.round(duration * 0.8)}ms ease`;
        fromEl.style.transform = `translate3d(${-dir * 16}%, 0, 0) scale(0.97)`;
        fromEl.style.opacity = '0';

        toEl.style.transition = `transform ${duration + 20}ms var(--motion-easing-apple, cubic-bezier(0.22, 1, 0.36, 1)), opacity ${Math.round(duration * 0.78)}ms var(--motion-easing-apple, ease)`;
        toEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
        toEl.style.opacity = '1';
        toEl.classList?.remove('stagger-prep');
        toEl.classList?.add('stagger-run');

        if (sheenEl?.style) {
          sheenEl.style.transition = `transform ${duration}ms var(--motion-easing-apple, ease), opacity ${duration}ms ease`;
          sheenEl.style.transform = `translateX(${dir > 0 ? '-110%' : '110%'})`;
          sheenEl.style.opacity = '0';
        }
      });

      cleanupHandlesRef.current.push(() => {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      });
      schedule(finish, duration + 60);
    },
    [cancelTransitions, disabled, duration, layerRefs, pageOrder, pattern, sheenRef, themeCtx, veilRef]
  );

  useLayoutEffect(() => {
    const prev = prevPageRef.current;
    prevPageRef.current = activePage;
    if (prev === activePage) {
      if (isTransitionDisabled(themeCtx, disabled)) {
        transitionSeqRef.current += 1;
        cancelTransitions();
        const allLayers = getAllLayers(layerRefs);
        for (const layer of allLayers) {
          resetPageLayerStyles(layer);
          layer.classList?.remove('is-current');
        }
        const toEl = resolveLayerEl(layerRefs, activePage);
        if (toEl) {
          resetPageLayerStyles(toEl);
          toEl.classList?.add('is-current');
        }
        setIsTransitioning(false);
        return;
      }
      const el = resolveLayerEl(layerRefs, activePage);
      if (el && !el.classList?.contains('is-current')) {
        el.classList?.add('is-current');
      }
      return;
    }
    runTransition(prev, activePage);
  }, [activePage, cancelTransitions, disabled, layerRefs, runTransition, themeCtx]);

  useEffect(() => {
    return () => {
      transitionSeqRef.current += 1;
      cancelTransitions();
    };
  }, [cancelTransitions]);

  return {
    currentPage: activePage,
    direction,
    isTransitioning,
    triggerTransition: runTransition,
    cancelTransitions,
    stageRef,
  };
}

export default usePageTransitionEngine;
