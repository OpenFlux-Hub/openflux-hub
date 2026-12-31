import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Liquid Glass 2.0 — Object-Permanence Metaball Droplet Menu Morph Parameters
 * All key choreography & physics parameters are centralized here for easy tuning.
 */
export const LIQUID_MENU_CONFIG = {
  /** 打开总时长 (ms)：涵盖 鼓起 -> 拉伸脖子 -> 断开 -> 飞行拉长 -> 摊开回弹，建议 340–420ms */
  openDurationMs: 380,
  /** 关闭收回总时长 (ms)：单调丝滑收束回锚点按钮，无外扩反跳，建议 200–260ms */
  closeDurationMs: 230,
  /** 弹簧刚度 stiffness：控制展开速度与 crisp 感，建议 280–420 */
  springStiffness: 350,
  /** 弹簧阻尼 damping：控制到位回弹幅度，建议 20–30 */
  springDamping: 25,
  /** 弹簧质量 mass：模拟玻璃水珠的重量与惯性，建议 0.8–1.2 */
  springMass: 0.9,
  /** 融球脖子断开进度阈值 (0–1)：约 40% 处断开成独立玻璃水珠，建议 0.35–0.45 */
  detachProgress: 0.38,
  /** 飞行阶段 (40–75%) 沿运动方向最大拉长比例，建议 0.08–0.15 */
  flightStretch: 0.12,
  /** 展开形变期间内部文字最大高斯模糊强度 (px)，落定后归零防拉伸糊字 */
  contentMaxBlurPx: 4.5,
  /** 关闭收回期间内部文字最大轻量模糊强度 (px)，避免浅色下出现大面积白糊块 */
  closeMaxBlurPx: 2.2,
};

function isLiquidGlass2MotionEnabled() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const root = document.documentElement;
  if (!root) return false;
  const style = root.dataset.themeStyle || root.dataset.stylePreset;
  if (style !== 'liquid-glass-2' && style !== 'liquid-glass-3') return false;
  if (root.dataset.performanceMode === 'concise') return false;
  if (root.dataset.motionEnabled === 'false') return false;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  return Boolean(document.getElementById('af-lg-metaball'));
}

/**
 * Analytical damped harmonic oscillator response s(t) in [0, 1+] with subtle overshoot.
 */
function evalSpring(tNorm, stiffness, damping, mass) {
  if (tNorm <= 0) return 0;
  if (tNorm >= 1) return 1;
  // Map normalized [0,1] into physical time window (~0.52s)
  const t = tNorm * 0.52;
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega0 * t);
    const val = 1 - decay * (Math.cos(omegaD * t) + (zeta * omega0 / omegaD) * Math.sin(omegaD * t));
    // Smoothly clamp tail near tNorm=1 so it lands cleanly at 1.0
    const settleBlend = tNorm > 0.88 ? (tNorm - 0.88) / 0.12 : 0;
    return val * (1 - settleBlend) + settleBlend;
  }
  const decay = Math.exp(-omega0 * t);
  return 1 - decay * (1 + omega0 * t);
}

/**
 * Reusable Liquid Glass 2.0 Metaball Droplet Menu Portal.
 *
 * When Liquid Glass 2.0 + high performance mode is active:
 * - Renders a single continuous glass droplet emerging from `anchorRef` via SVG `#af-lg-metaball`
 *   smin neck fusion, detaching into a flying glass drop with velocity stretch, expanding via
 *   spring physics into the full menu, and clearing text blur once settled.
 * - Reverses smoothly back into the trigger button when `isOpen` turns `false`.
 *
 * Outside Liquid Glass 2.0 (or in concise / reduced-motion mode):
 * - Renders `children` directly in a portal with zero extra overhead.
 */
export function LiquidMenuPortal({
  isOpen,
  anchorRef,
  menuRef,
  menuStyle = {},
  menuClassName = '',
  openUpward = false,
  role = 'listbox',
  onMouseEnter,
  onMouseLeave,
  onClick,
  children,
}) {
  const [rendered, setRendered] = useState(isOpen);
  const internalMenuRef = useRef(null);
  const contentRef = useRef(null);
  const metaballLayerRef = useRef(null);
  const anchorSeedRef = useRef(null);
  const dropSeedRef = useRef(null);
  const rafRef = useRef(null);
  const prevOpenRef = useRef(isOpen);

  const assignMenuRef = (node) => {
    internalMenuRef.current = node;
    if (typeof menuRef === 'function') {
      menuRef(node);
    } else if (menuRef && typeof menuRef === 'object') {
      menuRef.current = node;
    }
  };

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
    } else if (!isLiquidGlass2MotionEnabled()) {
      setRendered(false);
    }
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!rendered) return undefined;

    const useMetaball = isLiquidGlass2MotionEnabled();
    const menuEl = internalMenuRef.current;
    const contentEl = contentRef.current;
    const mbLayer = metaballLayerRef.current;
    const anchorSeed = anchorSeedRef.current;
    const dropSeed = dropSeedRef.current;

    if (!useMetaball || !menuEl) {
      if (!isOpen) setRendered(false);
      return undefined;
    }

    // Always clear transient transform before measuring resting menu geometry so rapid open/close interrupts never measure a scaled/shifted box
    const prevTransform = menuEl.style.transform;
    menuEl.style.transform = '';
    const anchorRect = anchorRef?.current?.getBoundingClientRect();
    const menuRect = menuEl.getBoundingClientRect();
    if (!anchorRect || anchorRect.width <= 0 || menuRect.width <= 0) {
      menuEl.style.transform = prevTransform;
      if (!isOpen) setRendered(false);
      return undefined;
    }

    // Cancel any in-flight frame
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const opening = isOpen;
    prevOpenRef.current = isOpen;

    const duration = opening
      ? LIQUID_MENU_CONFIG.openDurationMs
      : LIQUID_MENU_CONFIG.closeDurationMs;
    const {
      springStiffness,
      springDamping,
      springMass,
      detachProgress,
      flightStretch,
      contentMaxBlurPx,
      closeMaxBlurPx,
    } = LIQUID_MENU_CONFIG;

    const anchorCx = anchorRect.left + anchorRect.width / 2;
    const anchorCy = anchorRect.top + anchorRect.height / 2;
    const menuCx = menuRect.left + menuRect.width / 2;
    const menuCy = menuRect.top + menuRect.height / 2;
    const dxTotal = anchorCx - menuCx;
    const dyTotal = anchorCy - menuCy;

    const startScaleX = Math.max(0.24, Math.min(0.95, anchorRect.width / menuRect.width));
    const startScaleY = Math.max(0.14, Math.min(0.85, anchorRect.height / menuRect.height));

    // Position the stationary anchor seed inside the metaball SVG layer
    if (anchorSeed) {
      anchorSeed.style.left = `${anchorRect.left}px`;
      anchorSeed.style.top = `${anchorRect.top}px`;
      anchorSeed.style.width = `${anchorRect.width}px`;
      anchorSeed.style.height = `${anchorRect.height}px`;
    }

    menuEl.style.visibility = '';
    menuEl.style.willChange = 'transform, opacity, border-radius';
    // Prevent mid-flight / retreating droplet from stealing hover events and causing oscillation
    menuEl.style.pointerEvents = 'none';
    if (contentEl) contentEl.style.willChange = 'filter, opacity';

    let startTime = null;
    let closeFallbackTimer = null;
    let finished = false;

    const finishAnimation = () => {
      if (finished) return;
      finished = true;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (closeFallbackTimer) {
        clearTimeout(closeFallbackTimer);
        closeFallbackTimer = null;
      }
      if (mbLayer) mbLayer.style.opacity = '0';
      if (opening) {
        // Clear all transient transforms/filters at rest so text is 100% razor-sharp
        menuEl.style.visibility = '';
        menuEl.style.transform = '';
        menuEl.style.opacity = '';
        menuEl.style.borderRadius = menuStyle.borderRadius || '';
        menuEl.style.willChange = '';
        menuEl.style.pointerEvents = '';
        if (contentEl) {
          contentEl.style.filter = '';
          contentEl.style.opacity = '';
          contentEl.style.willChange = '';
        }
      } else {
        // CRITICAL: keep hidden until React unmounts the portal so Chromium NEVER paints a 1-frame opaque flash!
        menuEl.style.opacity = '0';
        menuEl.style.visibility = 'hidden';
        menuEl.style.pointerEvents = 'none';
        menuEl.style.willChange = '';
        if (contentEl) {
          contentEl.style.opacity = '0';
          contentEl.style.willChange = '';
        }
        setRendered(false);
      }
    };

    const applyFrame = (raw) => {
      // p always represents morphological openness in [0 (inside button) -> 1 (full menu)]
      const p = opening ? raw : 1 - raw;

      if (opening) {
        // 1) Metaball fusion bridge (Stage 1–3: bulge -> stretched neck -> snap detach)
        if (mbLayer && dropSeed) {
          if (p < detachProgress + 0.14) {
            const mbVis =
              p <= detachProgress
                ? Math.min(1, p / 0.12)
                : Math.max(0, 1 - (p - detachProgress) / 0.14);
            mbLayer.style.opacity = `${mbVis.toFixed(3)}`;

            const pullT = Math.min(1, p / detachProgress);
            const dirSign = openUpward ? -1 : 1;
            const pullDist = pullT * Math.min(40, Math.abs(dyTotal) * 0.38 + 14);
            const dropW = anchorRect.width * (0.68 - 0.18 * pullT) + 20 * pullT;
            const dropH = Math.max(24, anchorRect.height * (0.92 + 0.32 * pullT));
            const dropX = anchorCx - dropW / 2 - dxTotal * pullT * 0.16;
            const dropY = anchorCy + dirSign * pullDist - dropH / 2;

            dropSeed.style.left = `${dropX}px`;
            dropSeed.style.top = `${dropY}px`;
            dropSeed.style.width = `${dropW}px`;
            dropSeed.style.height = `${dropH}px`;
          } else {
            mbLayer.style.opacity = '0';
          }
        }

        // 2) Continuous single-object glass morph (droplet flight stretch -> spring unfold)
        const morphT = Math.max(0, Math.min(1, (p - 0.16) / 0.84));
        const s = evalSpring(morphT, springStiffness, springDamping, springMass);

        const flightBell = Math.sin(Math.max(0, Math.min(1, (p - 0.32) / 0.48)) * Math.PI);
        const stretchY = 1 + flightStretch * flightBell;
        const stretchX = 1 - flightStretch * 0.42 * flightBell;

        const curX = dxTotal * (1 - s);
        const curY = dyTotal * (1 - s);
        const curScaleX = (startScaleX + (1 - startScaleX) * s) * stretchX;
        const curScaleY = (startScaleY + (1 - startScaleY) * s) * stretchY;

        const radiusLerp = Math.max(0, 1 - s);
        const curRadius = 16 + radiusLerp * 22;
        const shellOpacity = p < 0.22 ? Math.max(0, p / 0.22) * 0.68 : Math.min(1, 0.68 + ((p - 0.22) / 0.24) * 0.32);

        menuEl.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curScaleX.toFixed(4)}, ${curScaleY.toFixed(4)})`;
        menuEl.style.opacity = `${shellOpacity.toFixed(3)}`;
        menuEl.style.borderRadius = `${curRadius.toFixed(1)}px`;

        if (contentEl) {
          const contentClear = Math.max(0, Math.min(1, (p - 0.62) / 0.38));
          const blurPx = contentMaxBlurPx * (1 - contentClear);
          contentEl.style.filter = blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : '';
          contentEl.style.opacity = `${(0.18 + 0.82 * contentClear).toFixed(3)}`;
        }
      } else {
        // Monotonic, crisp Apple retract on close: zero outward spring overshoot, zero muddy blob
        if (mbLayer) mbLayer.style.opacity = '0';

        // Smooth ease-in-out cubic progress from 0 (open) -> 1 (retracted into anchor)
        const closeEase = raw < 0.5
          ? 2 * raw * raw
          : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const remain = 1 - closeEase;

        // Retract gently ~55% of the way toward anchor while scaling down cleanly so it feels anchored without jumping
        const curX = dxTotal * (closeEase * 0.58);
        const curY = dyTotal * (closeEase * 0.58);
        const targetCloseScaleX = Math.max(0.76, startScaleX);
        const targetCloseScaleY = Math.max(0.68, startScaleY);
        const curScaleX = targetCloseScaleX + (1 - targetCloseScaleX) * remain;
        const curScaleY = targetCloseScaleY + (1 - targetCloseScaleY) * remain;

        // Fast, clean opacity fade so closing finishes crisply with zero ghostly smudge
        const shellOpacity = Math.max(0, Math.pow(remain, 1.35));

        menuEl.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${curScaleX.toFixed(4)}, ${curScaleY.toFixed(4)})`;
        menuEl.style.opacity = `${shellOpacity.toFixed(3)}`;

        if (contentEl) {
          const blurPx = closeMaxBlurPx * closeEase;
          contentEl.style.filter = blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : '';
          contentEl.style.opacity = `${Math.max(0, 1 - closeEase * 1.25).toFixed(3)}`;
        }
      }
    };

    // Synchronously paint frame 0 before browser paint so opening NEVER flashes full-size on mount
    applyFrame(0);

    const step = (now) => {
      if (startTime === null) startTime = now;
      const raw = Math.min(1, Math.max(0, (now - startTime) / duration));
      applyFrame(raw);

      if (raw < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        finishAnimation();
      }
    };

    rafRef.current = requestAnimationFrame(step);
    if (!opening) {
      closeFallbackTimer = setTimeout(finishAnimation, duration + 140);
    }

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (closeFallbackTimer) {
        clearTimeout(closeFallbackTimer);
        closeFallbackTimer = null;
      }
      if (menuEl) {
        menuEl.style.willChange = '';
        menuEl.style.pointerEvents = '';
      }
      if (contentEl) {
        contentEl.style.willChange = '';
      }
    };
  }, [isOpen, rendered, openUpward]);

  if (!rendered || typeof document === 'undefined' || !document.body) {
    return null;
  }

  const isDark = document.documentElement?.dataset?.theme === 'dark';
  const seedFill = isDark
    ? 'rgba(148, 197, 255, 0.36)'
    : 'rgba(255, 255, 255, 0.82)';

  return createPortal(
    <>
      {/* SVG Metaball smin liquid bridge layer (active only during Stage 1–3 neck stretch) */}
      <div
        ref={metaballLayerRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99998,
          pointerEvents: 'none',
          opacity: 0,
          filter: 'url(#af-lg-metaball)',
        }}
      >
        <div
          ref={anchorSeedRef}
          style={{
            position: 'fixed',
            borderRadius: '9999px',
            background: seedFill,
          }}
        />
        <div
          ref={dropSeedRef}
          style={{
            position: 'fixed',
            borderRadius: '9999px',
            background: seedFill,
          }}
        />
      </div>

      {/* Continuous Liquid Glass Menu Surface */}
      <div
        ref={assignMenuRef}
        role={role}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onClick={onClick}
        className={menuClassName}
        style={{
          ...menuStyle,
          transformOrigin: 'center center',
        }}
      >
        <div ref={contentRef} className="w-full">
          {children}
        </div>
      </div>
    </>,
    document.body
  );
}

export default LiquidMenuPortal;
