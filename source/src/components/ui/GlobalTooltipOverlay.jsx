import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  findTooltipTrigger,
  getAccessibleName,
  migrateNativeTitle,
} from '../../utils/globalTooltipHelper.js';

export { migrateNativeTitle };

const TOOLTIP_ID = 'af-global-tooltip-popover';
const COLD_SHOW_DELAY_MS = 260;
const WARM_SHOW_DELAY_MS = 55;
const WARM_WINDOW_MS = 420;
const HIDE_GRACE_MS = 95;
const EXIT_ANIM_MS = 140;

function isMotionEnabled() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const root = document.documentElement;
  if (!root) return false;
  if (root.dataset.performanceMode === 'concise') return false;
  if (root.dataset.motionEnabled === 'false') return false;
  if (root.dataset.motionEntrance === 'false') return false;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

/**
 * 全局主题化悬浮提示引擎 (Top-Layer Popover + WCAG 1.4.13)
 *
 * 自动接管全应用所有原生 `title` 与 `data-tooltip` 控件：
 * - 零原生系统方框闪烁：在 pointerover / focusin 捕获阶段抢先迁移 title -> data-tooltip；
 * - 严格跟随当前主题令牌（极简光学 / 液态玻璃 2.0 / 简洁模式 / 明暗双色）；
 * - 支持智能上下翻转、边缘防裁剪、相邻按钮热切换（55ms）、悬停可移入（Hoverable）与 Esc 快关。
 */
export function GlobalTooltipOverlay() {
  const [state, setState] = useState({
    mounted: false,
    visible: false,
    closing: false,
    text: '',
    placement: 'bottom',
    left: 0,
    top: 0,
    arrowLeft: 16,
  });

  const popoverRef = useRef(null);
  const activeTriggerRef = useRef(null);
  const ownedDescribedByElRef = useRef(null);
  const showTimerRef = useRef(null);
  const hideTimerRef = useRef(null);
  const exitTimerRef = useRef(null);
  const lastClosedAtRef = useRef(0);
  const pointerOverTooltipRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const releaseDescribedBy = useCallback(() => {
    const el = ownedDescribedByElRef.current;
    if (el && el.getAttribute?.('aria-describedby') === TOOLTIP_ID) {
      el.removeAttribute('aria-describedby');
    }
    ownedDescribedByElRef.current = null;
  }, []);

  const syncPopoverTopLayer = useCallback((shouldBeOpen) => {
    const el = popoverRef.current;
    if (!el || typeof el.showPopover !== 'function' || typeof el.hidePopover !== 'function') {
      return;
    }
    try {
      const isOpenNow = el.matches?.(':popover-open');
      if (shouldBeOpen && !isOpenNow) {
        el.showPopover();
      } else if (!shouldBeOpen && isOpenNow) {
        el.hidePopover();
      }
    } catch {
      // 安全降级至 fixed z-[99999]
    }
  }, []);

  const computeLayout = useCallback((triggerEl, text) => {
    if (!triggerEl || typeof window === 'undefined') return null;
    const rect = triggerEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 840;
    const pad = 10;
    const gap = 8;

    const tipEl = popoverRef.current;
    const measuredW = tipEl?.offsetWidth || Math.min(280, Math.max(68, text.length * 12 + 24));
    const measuredH = tipEl?.offsetHeight || 30;

    // 顶栏（靠顶部）优先向下弹出；底部区域优先向上弹出；空间不足时自动翻转
    const preferBelow = rect.top < 84;
    const canPlaceBelow = vh - rect.bottom - gap - pad >= measuredH;
    const canPlaceAbove = rect.top - gap - pad >= measuredH;

    let placement = 'top';
    if (preferBelow) {
      placement = canPlaceBelow || !canPlaceAbove ? 'bottom' : 'top';
    } else {
      placement = canPlaceAbove || !canPlaceBelow ? 'top' : 'bottom';
    }

    const triggerCenterX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(pad, Math.min(vw - measuredW - pad, triggerCenterX - measuredW / 2));
    const arrowLeft = Math.max(12, Math.min(measuredW - 12, triggerCenterX - clampedLeft));
    const top = placement === 'bottom' ? rect.bottom + gap : rect.top - gap;

    return {
      left: Math.round(clampedLeft),
      top: Math.round(top),
      placement,
      arrowLeft: Math.round(arrowLeft),
    };
  }, []);

  const hideNow = useCallback(
    (immediate = false) => {
      clearTimers();
      releaseDescribedBy();
      activeTriggerRef.current = null;
      pointerOverTooltipRef.current = false;
      lastClosedAtRef.current = Date.now();

      setState((prev) => {
        if (!prev.mounted) return prev;
        if (immediate || !isMotionEnabled()) {
          return { ...prev, mounted: false, visible: false, closing: false };
        }
        return { ...prev, visible: false, closing: true };
      });

      if (!immediate && isMotionEnabled()) {
        exitTimerRef.current = setTimeout(() => {
          exitTimerRef.current = null;
          setState((prev) =>
            prev.closing ? { ...prev, mounted: false, visible: false, closing: false } : prev
          );
        }, EXIT_ANIM_MS);
      }
    },
    [clearTimers, releaseDescribedBy]
  );

  const openForTrigger = useCallback(
    (triggerEl, text) => {
      if (!triggerEl || !text || !document.contains(triggerEl)) return;
      clearTimers();
      releaseDescribedBy();

      activeTriggerRef.current = triggerEl;

      // 遵循无障碍规范：仅当提示文案与控件自身可访问名称不同时绑定 aria-describedby，避免读屏重复朗读
      const accName = getAccessibleName(triggerEl);
      if (accName !== text && !triggerEl.getAttribute('aria-describedby')) {
        triggerEl.setAttribute('aria-describedby', TOOLTIP_ID);
        ownedDescribedByElRef.current = triggerEl;
      }

      const layout = computeLayout(triggerEl, text);
      if (!layout) return;

      setState({
        mounted: true,
        visible: true,
        closing: false,
        text,
        ...layout,
      });
    },
    [clearTimers, computeLayout, releaseDescribedBy]
  );

  const scheduleShow = useCallback(
    (triggerEl, text, immediate = false) => {
      if (!triggerEl || !text) return;
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }

      if (activeTriggerRef.current === triggerEl && state.visible) {
        if (state.text !== text) {
          openForTrigger(triggerEl, text);
        }
        return;
      }

      if (showTimerRef.current) {
        clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }

      const isWarm =
        state.visible || Date.now() - lastClosedAtRef.current <= WARM_WINDOW_MS;
      const delay = immediate ? 0 : isWarm ? WARM_SHOW_DELAY_MS : COLD_SHOW_DELAY_MS;

      showTimerRef.current = setTimeout(() => {
        showTimerRef.current = null;
        const freshText = migrateNativeTitle(triggerEl) || text;
        if (freshText && document.contains(triggerEl)) {
          openForTrigger(triggerEl, freshText);
        }
      }, delay);
    },
    [openForTrigger, state.text, state.visible]
  );

  const scheduleHide = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      if (!pointerOverTooltipRef.current) {
        hideNow(false);
      }
    }, HIDE_GRACE_MS);
  }, [hideNow]);

  // 挂载后立刻按实际尺寸校准一次水平居中与箭头偏移
  useLayoutEffect(() => {
    if (!state.mounted) {
      syncPopoverTopLayer(false);
      return;
    }
    syncPopoverTopLayer(true);

    const triggerEl = activeTriggerRef.current;
    if (!triggerEl || !state.visible) return;
    const refined = computeLayout(triggerEl, state.text);
    if (!refined) return;
    if (
      refined.left !== state.left ||
      refined.top !== state.top ||
      refined.placement !== state.placement ||
      refined.arrowLeft !== state.arrowLeft
    ) {
      setState((prev) => ({ ...prev, ...refined }));
    }
  }, [
    state.mounted,
    state.visible,
    state.text,
    state.left,
    state.top,
    state.placement,
    state.arrowLeft,
    computeLayout,
    syncPopoverTopLayer,
  ]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    const onPointerOver = (e) => {
      const target = e.target;
      if (popoverRef.current && target instanceof Node && popoverRef.current.contains(target)) {
        pointerOverTooltipRef.current = true;
        if (hideTimerRef.current) {
          clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
        return;
      }

      const found = findTooltipTrigger(target);
      if (found) {
        scheduleShow(found.element, found.text, false);
      } else if (activeTriggerRef.current || showTimerRef.current) {
        scheduleHide();
      }
    };

    const onPointerOut = (e) => {
      const active = activeTriggerRef.current;
      const related = e.relatedTarget;
      if (popoverRef.current && related instanceof Node && popoverRef.current.contains(related)) {
        return;
      }
      if (active && related instanceof Node && active.contains(related)) {
        return;
      }
      if (active || showTimerRef.current) {
        scheduleHide();
      }
    };

    const onPointerMove = (e) => {
      const active = activeTriggerRef.current;
      if (active && active.hasAttribute?.('title')) {
        const updated = migrateNativeTitle(active);
        if (updated) {
          openForTrigger(active, updated);
        }
      } else if (e.target instanceof Element && e.target.hasAttribute?.('title')) {
        migrateNativeTitle(e.target);
      }
    };

    const onFocusIn = (e) => {
      const target = e.target;
      // 仅键盘聚焦可见时展示（避免鼠标点击按钮后留下常驻聚焦提示）
      const isFocusVisible =
        target instanceof Element &&
        typeof target.matches === 'function' &&
        target.matches(':focus-visible');
      if (!isFocusVisible) return;
      const found = findTooltipTrigger(target);
      if (found) {
        scheduleShow(found.element, found.text, true);
      }
    };

    const onFocusOut = () => {
      if (activeTriggerRef.current) {
        hideNow(true);
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && (activeTriggerRef.current || state.mounted)) {
        hideNow(true);
      }
    };

    const onDismissImmediate = () => {
      if (activeTriggerRef.current || showTimerRef.current || state.mounted) {
        hideNow(true);
      }
    };

    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('pointerout', onPointerOut, true);
    document.addEventListener('pointermove', onPointerMove, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    document.addEventListener('pointerdown', onDismissImmediate, true);
    document.addEventListener('scroll', onDismissImmediate, true);
    window.addEventListener('wheel', onDismissImmediate, { passive: true });
    window.addEventListener('blur', onDismissImmediate);
    window.addEventListener('resize', onDismissImmediate);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimers();
      releaseDescribedBy();
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('pointerout', onPointerOut, true);
      document.removeEventListener('pointermove', onPointerMove, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.removeEventListener('pointerdown', onDismissImmediate, true);
      document.removeEventListener('scroll', onDismissImmediate, true);
      window.removeEventListener('wheel', onDismissImmediate);
      window.removeEventListener('blur', onDismissImmediate);
      window.removeEventListener('resize', onDismissImmediate);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    clearTimers,
    hideNow,
    openForTrigger,
    releaseDescribedBy,
    scheduleHide,
    scheduleShow,
    state.mounted,
  ]);

  if (!state.mounted || typeof document === 'undefined' || !document.body) {
    return null;
  }

  const isBottom = state.placement === 'bottom';

  return createPortal(
    <div
      ref={popoverRef}
      id={TOOLTIP_ID}
      role="tooltip"
      popover="manual"
      data-testid="af-global-tooltip"
      data-state={state.closing ? 'closing' : 'open'}
      data-placement={state.placement}
      aria-hidden={state.closing ? 'true' : undefined}
      onPointerEnter={() => {
        pointerOverTooltipRef.current = true;
        if (hideTimerRef.current) {
          clearTimeout(hideTimerRef.current);
          hideTimerRef.current = null;
        }
      }}
      onPointerLeave={() => {
        pointerOverTooltipRef.current = false;
        scheduleHide();
      }}
      className="af-global-tooltip af-tooltip-surface"
      style={{
        left: `${state.left}px`,
        top: `${state.top}px`,
        transform: isBottom ? 'translateY(0)' : 'translateY(-100%)',
        transformOrigin: `${state.arrowLeft}px ${isBottom ? 'top' : 'bottom'}`,
      }}
    >
      <span className="af-global-tooltip__text">{state.text}</span>
      <span
        aria-hidden="true"
        className="af-global-tooltip__arrow"
        style={{
          left: `${state.arrowLeft}px`,
          ...(isBottom ? { top: '-4px' } : { bottom: '-4px' }),
        }}
      />
    </div>,
    document.body
  );
}

export default GlobalTooltipOverlay;
