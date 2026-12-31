import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createSafeHoverGuard } from '../../utils/safePolygon.js';

const TOOLTIP_EXIT_MS = 145;

function isTooltipMotionEnabled() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const root = document.documentElement;
  if (!root) return false;
  if (root.dataset.performanceMode === 'concise') return false;
  if (root.dataset.motionEnabled === 'false') return false;
  if (root.dataset.motionEntrance === 'false') return false;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  return true;
}

/**
 * Portal-based floating tooltip that always renders on the top viewport layer (z-[99999]),
 * preventing clipping inside overflow-y-auto cards and preventing horizontal scrollbar triggers.
 * Features direction-aware spring enter & crisp retract exit animations anchored to the arrow tip.
 */
export function FloatingTooltip({
  children,
  content,
  open: controlledOpen,
  onOpenChange,
  width = 256,
  className = '',
  tooltipProps = {},
  interactive = false,
  hitSlop = 8,
  safeDwellMs = 550,
  outsideGraceMs = 110,
}) {
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const closeTimerRef = useRef(null);
  const safeGuardCancelRef = useRef(null);
  const exitTimerRef = useRef(null);
  const [internalOpen, setInternalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [coords, setCoords] = useState(null);

  const isControlled = typeof controlledOpen === 'boolean';
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const isAutoWidth = width === 'auto' || width === null || width === undefined;
  const normalizedHitSlop = Math.max(0, Number(hitSlop) || 0);

  const clearSafeGuard = useCallback(() => {
    if (safeGuardCancelRef.current) {
      safeGuardCancelRef.current();
      safeGuardCancelRef.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    clearSafeGuard();
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, [clearSafeGuard]);

  const clearExitTimer = useCallback(() => {
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearCloseTimer();
      clearExitTimer();
    };
  }, [clearCloseTimer, clearExitTimer]);

  const setOpen = useCallback(
    (next) => {
      clearCloseTimer();
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [clearCloseTimer, isControlled, onOpenChange]
  );

  // 打开状态按 Escape 键可快速关闭浮窗
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;
    const onKeyDown = (ev) => {
      if (ev.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, setOpen]);

  const handleTriggerMouseLeave = useCallback(
    (e) => {
      clearCloseTimer();
      if (!interactive) {
        setOpen(false);
        return;
      }
      if (tooltipRef.current && e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        safeGuardCancelRef.current = createSafeHoverGuard({
          exitPoint: { x: e.clientX, y: e.clientY },
          getOriginRect: () => triggerRef.current?.getBoundingClientRect() || null,
          getTargetRect: () => tooltipRef.current?.getBoundingClientRect() || null,
          originHitSlop: normalizedHitSlop,
          targetHitSlop: 0,
          buffer: 10,
          safeDwellMs,
          outsideGraceMs,
          onClose: () => setOpen(false),
        });
        return;
      }
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        if (!isControlled) setInternalOpen(false);
        onOpenChange?.(false);
      }, outsideGraceMs);
    },
    [clearCloseTimer, interactive, isControlled, normalizedHitSlop, onOpenChange, outsideGraceMs, safeDwellMs, setOpen]
  );

  const handlePanelMouseLeave = useCallback(
    (e) => {
      clearCloseTimer();
      if (!interactive) {
        setOpen(false);
        return;
      }
      if (triggerRef.current && e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        safeGuardCancelRef.current = createSafeHoverGuard({
          exitPoint: { x: e.clientX, y: e.clientY },
          getOriginRect: () => tooltipRef.current?.getBoundingClientRect() || null,
          getTargetRect: () => triggerRef.current?.getBoundingClientRect() || null,
          originHitSlop: 0,
          targetHitSlop: normalizedHitSlop,
          buffer: 10,
          safeDwellMs,
          outsideGraceMs,
          onClose: () => setOpen(false),
        });
        return;
      }
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        if (!isControlled) setInternalOpen(false);
        onOpenChange?.(false);
      }, outsideGraceMs);
    },
    [clearCloseTimer, interactive, isControlled, normalizedHitSlop, onOpenChange, outsideGraceMs, safeDwellMs, setOpen]
  );

  const handleTriggerBlur = useCallback(
    (e) => {
      const nextTarget = e?.relatedTarget;
      if (nextTarget && (tooltipRef.current?.contains(nextTarget) || triggerRef.current?.contains(nextTarget))) {
        return;
      }
      setOpen(false);
    },
    [setOpen]
  );

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 840;
    const pad = 12;

    const measuredW = tooltipRef.current?.offsetWidth;
    const fallbackW = isAutoWidth ? 160 : Number(width) || 256;
    const maxAllowedW = Math.max(80, vw - pad * 2);
    const tipW = isAutoWidth
      ? Math.min(measuredW || fallbackW, maxAllowedW)
      : Math.min(Number(width) || 256, maxAllowedW);

    const tipHeight = tooltipRef.current?.offsetHeight || 120;
    const spaceAbove = rect.top - 10 - tipHeight;
    const spaceBelow = vh - rect.bottom - 10 - tipHeight;
    const placeBelow = spaceAbove < 64 && spaceBelow >= spaceAbove;

    const idealLeft = rect.left + rect.width / 2 - tipW / 2;
    const clampedLeft = Math.max(pad, Math.min(vw - tipW - pad, idealLeft));
    const arrowLeft = Math.max(14, Math.min(tipW - 14, rect.left + rect.width / 2 - clampedLeft));

    setCoords({
      left: clampedLeft,
      top: placeBelow ? rect.bottom + 8 : rect.top - 8,
      placeBelow,
      width: tipW,
      maxWidth: maxAllowedW,
      arrowLeft,
    });
  }, [isAutoWidth, width]);

  useLayoutEffect(() => {
    clearExitTimer();
    if (isOpen) {
      setMounted(true);
      setIsClosing(false);
      updatePosition();
      const onScrollOrResize = () => updatePosition();
      window.addEventListener('scroll', onScrollOrResize, true);
      window.addEventListener('resize', onScrollOrResize);
      return () => {
        window.removeEventListener('scroll', onScrollOrResize, true);
        window.removeEventListener('resize', onScrollOrResize);
      };
    }

    if (!mounted) {
      setCoords(null);
      return undefined;
    }

    if (!isTooltipMotionEnabled()) {
      setMounted(false);
      setIsClosing(false);
      setCoords(null);
      return undefined;
    }

    setIsClosing(true);
    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null;
      setMounted(false);
      setIsClosing(false);
      setCoords(null);
    }, TOOLTIP_EXIT_MS);

    return () => clearExitTimer();
  }, [isOpen, mounted, updatePosition, clearExitTimer]);

  // Re-measure once the portal tooltip mounts so exact height/width refines placeBelow & horizontal centering
  const hasCoords = Boolean(coords);
  useLayoutEffect(() => {
    if (!isOpen || !hasCoords) return;
    updatePosition();
  }, [isOpen, hasCoords, content, updatePosition]);

  const portalNode =
    mounted && coords && typeof document !== 'undefined' && document.body
      ? createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            aria-hidden={isClosing ? 'true' : undefined}
            data-state={isClosing ? 'closing' : 'open'}
            data-placement={coords.placeBelow ? 'bottom' : 'top'}
            {...tooltipProps}
            className={`af-tooltip-surface af-lg-popover fixed z-[99999] p-3 text-[var(--text-primary)] text-xs rounded-[var(--radius-subcard,14px)] leading-relaxed ${
              interactive && !isClosing ? 'pointer-events-auto' : 'pointer-events-none'
            } ${className}`}
            style={{
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: isAutoWidth ? 'max-content' : `${coords.width}px`,
              maxWidth: `${coords.maxWidth}px`,
              transform: coords.placeBelow ? 'translateY(0)' : 'translateY(-100%)',
              transformOrigin: `${coords.arrowLeft}px ${coords.placeBelow ? 'top' : 'bottom'}`,
            }}
            onMouseEnter={interactive && !isClosing ? () => setOpen(true) : undefined}
            onMouseLeave={interactive && !isClosing ? handlePanelMouseLeave : undefined}
          >
            <div className="relative z-[2]">{content}</div>
            <span
              aria-hidden="true"
              className="af-tooltip-arrow"
              style={{
                left: `${coords.arrowLeft}px`,
                ...(coords.placeBelow ? { top: '-5px' } : { bottom: '-5px' }),
              }}
            />
          </div>,
          document.body
        )
      : null;

  return (
    <span
      ref={triggerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={handleTriggerMouseLeave}
      onFocus={() => setOpen(true)}
      onBlur={handleTriggerBlur}
    >
      {normalizedHitSlop > 0 ? (
        <>
          <span
            aria-hidden="true"
            data-tooltip-hitslop={normalizedHitSlop}
            className="absolute pointer-events-auto"
            style={{
              inset: `-${normalizedHitSlop}px`,
              borderRadius: '9999px',
            }}
          />
          <span className="relative z-[1] inline-flex items-center">
            {children}
          </span>
        </>
      ) : (
        children
      )}
      {portalNode}
    </span>
  );
}

export default FloatingTooltip;
