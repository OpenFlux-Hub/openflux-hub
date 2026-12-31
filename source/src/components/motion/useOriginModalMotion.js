import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

const ModalOriginContext = createContext(null);

const INTERACTIVE_SELECTOR =
  'button, [role="button"], [role="tab"], [role="menuitem"], a, input, select, [tabindex]';

function isValidRect(rect) {
  return Boolean(
    rect &&
    Number.isFinite(rect.left) &&
    Number.isFinite(rect.top) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0
  );
}

export function computeFlipTransform(originRect, targetRect, minScale = 0.25) {
  if (!isValidRect(originRect) || !isValidRect(targetRect)) {
    return { dx: 0, dy: 0, sx: 0.94, sy: 0.94, hasOrigin: false };
  }
  const safeMin = Number.isFinite(minScale) && minScale > 0 && minScale <= 1 ? minScale : 0.25;
  const originCx = originRect.left + originRect.width / 2;
  const originCy = originRect.top + originRect.height / 2;
  const targetCx = targetRect.left + targetRect.width / 2;
  const targetCy = targetRect.top + targetRect.height / 2;
  const dx = originCx - targetCx;
  const dy = originCy - targetCy;
  const rawSx = originRect.width / targetRect.width;
  const rawSy = originRect.height / targetRect.height;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(rawSx) || !Number.isFinite(rawSy)) {
    return { dx: 0, dy: 0, sx: 0.94, sy: 0.94, hasOrigin: false };
  }
  const sx = Math.max(safeMin, Math.min(1, rawSx));
  const sy = Math.max(safeMin, Math.min(1, rawSy));
  return { dx, dy, sx, sy, hasOrigin: true };
}

export function restoreModalFocus(triggerEl, closingCardEl = null, doc = typeof document !== 'undefined' ? document : null) {
  if (!triggerEl || !triggerEl.isConnected || typeof triggerEl.focus !== 'function') {
    return false;
  }
  const active = doc?.activeElement || null;
  const activeDialog = active?.closest?.('[role="dialog"]') || null;
  if (activeDialog && (!closingCardEl || !activeDialog.contains(closingCardEl))) {
    // Another newer dialog owns focus; do not steal it back.
    return false;
  }
  try {
    triggerEl.focus({ preventScroll: true });
    return true;
  } catch {
    try {
      triggerEl.focus();
      return true;
    } catch {
      return false;
    }
  }
}

function isConciseOrReduced(themeCtx) {
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    if (root.getAttribute('data-performance-mode') === 'concise') return true;
    if (root.getAttribute('data-motion-enabled') === 'false') return true;
    if (root.getAttribute('data-motion-entrance') === 'false') return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch {}
  }
  return false;
}

export function ModalOriginProvider({ children }) {
  const lastOriginRef = useRef(null);

  const captureOrigin = useCallback((el) => {
    if (!el || typeof el.getBoundingClientRect !== 'function') return;
    try {
      lastOriginRef.current = {
        el,
        rect: el.getBoundingClientRect(),
        timestamp: Date.now(),
      };
    } catch {}
  }, []);

  const getLastOrigin = useCallback((maxAgeMs = 800) => {
    const entry = lastOriginRef.current;
    if (!entry) return null;
    if (Date.now() - entry.timestamp > maxAgeMs) return null;
    return entry;
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const handlePointerDown = (e) => {
      const target = e.target;
      const interactive = target?.closest?.(INTERACTIVE_SELECTOR);
      if (interactive) captureOrigin(interactive);
    };

    const handleKeyDown = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target;
      const interactive = target?.closest?.(INTERACTIVE_SELECTOR);
      if (interactive) captureOrigin(interactive);
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [captureOrigin]);

  const value = useMemo(() => ({ captureOrigin, getLastOrigin }), [captureOrigin, getLastOrigin]);
  return React.createElement(ModalOriginContext.Provider, { value }, children);
}

export function useModalOrigin() {
  const ctx = useContext(ModalOriginContext);
  if (!ctx) {
    return {
      getLastOrigin: () => null,
      captureOrigin: () => {},
    };
  }
  return ctx;
}

export function useOriginModalMotion(open, cardRef, options = {}) {
  const { originRect: explicitOriginRect = null, triggerRef = null } = options;
  const themeCtx = useContext(ThemeContext);
  const { getLastOrigin } = useModalOrigin();

  const [shouldRender, setShouldRender] = useState(Boolean(open));
  const [isClosing, setIsClosing] = useState(false);

  const prevOpenRef = useRef(false);
  const pendingOpenAnimRef = useRef(false);
  const triggerElRef = useRef(null);
  const originRectRef = useRef(null);
  const animRef = useRef(null);
  const closeTimerRef = useRef(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const clearPendingClose = () => {
    clearCloseTimer();
    if (animRef.current) {
      try {
        animRef.current.onfinish = null;
        animRef.current.cancel();
      } catch {}
      animRef.current = null;
    }
  };

  useLayoutEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = Boolean(open);

    if (open) {
      clearPendingClose();
      setIsClosing(false);
      setShouldRender(true);

      if (!wasOpen) {
        const lastOrigin = getLastOrigin(800);
        const activeEl =
          typeof document !== 'undefined' &&
          document.activeElement &&
          document.activeElement !== document.body &&
          document.activeElement !== document.documentElement
            ? document.activeElement
            : null;

        const resolvedTrigger =
          triggerRef?.current ||
          (lastOrigin?.el?.isConnected ? lastOrigin.el : null) ||
          activeEl;

        let resolvedRect = explicitOriginRect || null;
        if (!resolvedRect && lastOrigin?.rect) {
          resolvedRect = lastOrigin.rect;
        }
        if (!resolvedRect && resolvedTrigger && typeof resolvedTrigger.getBoundingClientRect === 'function') {
          try {
            resolvedRect = resolvedTrigger.getBoundingClientRect();
          } catch {}
        }

        triggerElRef.current = resolvedTrigger;
        originRectRef.current = resolvedRect;
        pendingOpenAnimRef.current = true;
      }
      return undefined;
    }

    // Closing path (open: true -> false)
    pendingOpenAnimRef.current = false;
    if (!wasOpen) {
      setIsClosing(false);
      setShouldRender(false);
      return undefined;
    }

    const cardEl = cardRef?.current;
    const concise = isConciseOrReduced(themeCtx);
    const savedTrigger = triggerElRef.current;

    if (concise || !cardEl || typeof cardEl.animate !== 'function') {
      clearPendingClose();
      setIsClosing(false);
      setShouldRender(false);
      queueMicrotask(() => {
        restoreModalFocus(savedTrigger, cardEl);
      });
      return undefined;
    }

    clearPendingClose();
    setIsClosing(true);
    let finalized = false;
    const finalizeClose = () => {
      if (finalized) return;
      finalized = true;
      clearCloseTimer();
      if (cardEl && cardEl.style) {
        cardEl.style.opacity = '0';
      }
      setIsClosing(false);
      setShouldRender(false);
      queueMicrotask(() => {
        restoreModalFocus(savedTrigger, cardEl);
      });
    };

    try {
      const targetRect = cardEl.getBoundingClientRect();
      let latestOriginRect = originRectRef.current;
      if (savedTrigger?.isConnected && typeof savedTrigger.getBoundingClientRect === 'function') {
        try {
          latestOriginRect = savedTrigger.getBoundingClientRect();
        } catch {}
      }
      const flip = computeFlipTransform(latestOriginRect, targetRect);
      const anim = cardEl.animate(
        [
          {
            transform: 'translate3d(0, 0, 0) scale(1, 1)',
            opacity: 1,
          },
          {
            transform: `translate3d(${flip.dx}px, ${flip.dy}px, 0) scale(${flip.sx}, ${flip.sy})`,
            opacity: 0,
          },
        ],
        {
          duration: 140,
          easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
          fill: 'forwards',
        }
      );
      animRef.current = anim;
      anim.onfinish = finalizeClose;
    } catch {
      finalizeClose();
      return undefined;
    }

    closeTimerRef.current = setTimeout(finalizeClose, 145);
    return undefined;
  }, [open, themeCtx?.performanceMode]);

  useLayoutEffect(() => {
    if (!open || !shouldRender || !pendingOpenAnimRef.current) {
      return undefined;
    }
    const cardEl = cardRef?.current;
    if (!cardEl) {
      return undefined;
    }
    pendingOpenAnimRef.current = false;
    if (cardEl.style && cardEl.style.opacity === '0') {
      cardEl.style.opacity = '';
    }
    const concise = isConciseOrReduced(themeCtx);
    if (!concise && typeof cardEl.animate === 'function') {
      try {
        cardEl.style.willChange = 'transform, opacity';
        const targetRect = cardEl.getBoundingClientRect();
        const flip = computeFlipTransform(originRectRef.current, targetRect);
        const anim = cardEl.animate(
          [
            {
              transform: `translate3d(${flip.dx}px, ${flip.dy}px, 0) scale(${flip.sx}, ${flip.sy})`,
              opacity: flip.hasOrigin ? 0.25 : 0,
            },
            {
              transform: 'translate3d(0, 0, 0) scale(1, 1)',
              opacity: 1,
            },
          ],
          {
            duration: 280,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'both',
          }
        );
        animRef.current = anim;
        const cleanupEnter = () => {
          clearCloseTimer();
          if (animRef.current === anim) {
            animRef.current = null;
          }
          try {
            anim.cancel();
          } catch {}
          if (cardEl.style) {
            cardEl.style.transform = '';
            cardEl.style.opacity = '';
            cardEl.style.willChange = '';
          }
        };
        anim.onfinish = cleanupEnter;
        closeTimerRef.current = setTimeout(cleanupEnter, 310);
      } catch {
        if (cardEl.style) {
          cardEl.style.willChange = '';
        }
      }
    }
    return undefined;
  }, [open, shouldRender]);

  useEffect(() => {
    return () => {
      clearPendingClose();
    };
  }, []);

  return { shouldRender, isClosing };
}
