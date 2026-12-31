import { useContext, useEffect, useRef } from 'react';
import ThemeContext from '../../theme/ThemeContext.jsx';

export function clampTilt(deg, maxTilt = 4) {
  const safeMax = Math.min(4, Math.max(0, Number.isFinite(Number(maxTilt)) ? Math.abs(Number(maxTilt)) : 4));
  const val = Number.isFinite(Number(deg)) ? Number(deg) : 0;
  return Math.max(-safeMax, Math.min(safeMax, val));
}

export function computeTiltAndSpot(clientX, clientY, rect, maxTilt = 3.2) {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !rect ||
    !Number.isFinite(rect.left) ||
    !Number.isFinite(rect.top) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return { spotX: '50%', spotY: '50%', tiltX: 0, tiltY: 0 };
  }
  const safeMax = Math.min(4, Math.max(0, Number.isFinite(Number(maxTilt)) ? Math.abs(Number(maxTilt)) : 3.2));
  const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
  const normX = relX * 2 - 1; // -1 .. 1
  const normY = relY * 2 - 1; // -1 .. 1
  const tiltX = clampTilt(-normY * safeMax, safeMax);
  const tiltY = clampTilt(normX * safeMax, safeMax);
  return {
    spotX: `${Math.round(relX * 1000) / 10}%`,
    spotY: `${Math.round(relY * 1000) / 10}%`,
    tiltX,
    tiltY,
  };
}

function isConciseMode(themeCtx) {
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    if (root.getAttribute('data-performance-mode') === 'concise') return true;
    if (root.getAttribute('data-motion-enabled') === 'false') return true;
  }
  return false;
}

export function useGlassTiltSpotlight({ maxTilt = 3.2, spotSize = 260, disabled = false, externalRef = null } = {}) {
  const themeCtx = useContext(ThemeContext);
  const internalRef = useRef(null);
  const cardRef = externalRef || internalRef;
  const rafRef = useRef(null);
  const latestEventRef = useRef(null);

  const isConcise = isConciseMode(themeCtx);
  const effectiveDisabled = Boolean(disabled || isConcise);
  const clampedMaxTilt = Math.min(4, Math.max(0, Number.isFinite(Number(maxTilt)) ? Math.abs(Number(maxTilt)) : 3.2));

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;

    const resetStyles = () => {
      if (el.style?.setProperty) {
        el.style.setProperty('--spot-x', '50%');
        el.style.setProperty('--spot-y', '50%');
        el.style.setProperty('--mx', '50%');
        el.style.setProperty('--my', '50%');
        el.style.setProperty('--spot-size', `${spotSize}px`);
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
        el.style.transform = '';
        el.style.willChange = '';
      }
      el.classList?.remove('is-lit');
    };

    if (effectiveDisabled) {
      if (rafRef.current && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      resetStyles();
      return undefined;
    }

    if (el.style?.setProperty) {
      el.style.setProperty('--spot-size', `${spotSize}px`);
    }

    const flushFrame = () => {
      rafRef.current = null;
      const ev = latestEventRef.current;
      if (!ev || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const { spotX, spotY, tiltX, tiltY } = computeTiltAndSpot(
        ev.clientX,
        ev.clientY,
        rect,
        clampedMaxTilt
      );
      const mxPx =
        Number.isFinite(ev.clientX) && Number.isFinite(rect?.left)
          ? `${(ev.clientX - rect.left).toFixed(1)}px`
          : '50%';
      const myPx =
        Number.isFinite(ev.clientY) && Number.isFinite(rect?.top)
          ? `${(ev.clientY - rect.top).toFixed(1)}px`
          : '50%';
      cardRef.current.style.setProperty('--spot-x', spotX);
      cardRef.current.style.setProperty('--spot-y', spotY);
      cardRef.current.style.setProperty('--mx', mxPx);
      cardRef.current.style.setProperty('--my', myPx);
      cardRef.current.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
      cardRef.current.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
      cardRef.current.classList?.add('is-lit');
    };

    const handlePointerMove = (e) => {
      latestEventRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (!rafRef.current && typeof requestAnimationFrame === 'function') {
        rafRef.current = requestAnimationFrame(flushFrame);
      }
    };

    const handlePointerLeave = () => {
      latestEventRef.current = null;
      if (rafRef.current && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      resetStyles();
    };

    el.addEventListener('pointermove', handlePointerMove, { passive: true });
    el.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      el.removeEventListener('pointermove', handlePointerMove);
      el.removeEventListener('pointerleave', handlePointerLeave);
      if (rafRef.current && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      resetStyles();
    };
  }, [effectiveDisabled, clampedMaxTilt, spotSize]);

  return {
    cardRef,
    isActive: !effectiveDisabled,
  };
}
