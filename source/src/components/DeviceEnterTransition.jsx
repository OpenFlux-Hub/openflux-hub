import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import MiniKeyboardSvg, { computeMiniKeyboardGeometry } from './MiniKeyboardSvg';
import MiniMouseSvg from './MiniMouseSvg.jsx';

/**
 * Evaluate a 1D cubic-bezier(x1, y1, x2, y2) timing curve at progress u in [0, 1].
 */
function cubicBezierEase(u, x1, y1, x2, y2) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  // Newton-Raphson solve for parameter t where Bx(t) = u
  let t = u;
  for (let i = 0; i < 6; i++) {
    const mt = 1 - t;
    const bx = 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t;
    const dbx = 3 * mt * mt * x1 + 6 * mt * t * (x2 - x1) + 3 * t * t * (1 - x2);
    if (Math.abs(dbx) < 1e-6) break;
    t = Math.max(0, Math.min(1, t - (bx - u) / dbx));
  }
  const mt = 1 - t;
  return 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t;
}

/**
 * Quadratic Bezier 2D point interpolation for graceful curved motion paths.
 */
function quadBezier(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

/**
 * Cinema-grade continuous enter-device transition:
 *  - Dynamic frosted veil: smoothly ramps blur 0px -> 24px as we leave Home, holds focus
 *    around the hero showcase keyboard, then continuously de-blurs 24px -> 0px while fading
 *    clear to reveal the live config page underneath (no double-vision blur pop).
 *  - Uniform-aspect showcase keyboard: glides from Home card -> centered hero pose -> zooms
 *    smoothly toward the exact center & width of [data-keyboard-keygrid="true"], then melts
 *    transparently (opacity 1 -> 0 with gentle optical dissolve) into the real live keyboard
 *    with zero misaligned double-keycap ghosting and zero end-of-transition page bounce.
 *
 * Strictly non-blocking (`pointer-events: none`), uses inline `position: fixed; inset: 0`
 * (never `fixed inset-0` in className) to stay E2E-safe.
 */
export function DeviceEnterTransition({ transitionData, onComplete }) {
  const kbWrapRef = useRef(null);
  const veilRef = useRef(null);
  const doneRef = useRef(false);

  const transitionId = transitionData?.id;
  const isMouse = transitionData?.category === 'mouse';

  const geo = useMemo(
    () =>
      transitionData
        ? isMouse
          ? { width: 320, height: 510 }
          : computeMiniKeyboardGeometry(transitionData.layout, {
              layoutKey: transitionData.layoutKey,
            })
        : null,
    [transitionData, isMouse]
  );

  useLayoutEffect(() => {
    if (!transitionData || !geo) return undefined;
    doneRef.current = false;

    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onComplete?.(transitionId);
    };

    const kbEl = kbWrapRef.current;
    const veilEl = veilRef.current;
    const originRect = transitionData.originRect;
    const isDark = document.documentElement?.dataset?.theme === 'dark';
    const baseShadow = isDark
      ? 'drop-shadow(0 18px 38px rgba(0, 0, 0, 0.46))'
      : 'drop-shadow(0 18px 34px rgba(15, 23, 42, 0.16))';
    const safetyTimer = setTimeout(finish, 1100);

    let initRaf = null;
    let loopRaf = null;

    const startChoreography = () => {
      if (doneRef.current || !kbEl) {
        finish();
        return;
      }

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      const aspect = geo.height / Math.max(1, geo.width);

      // Measure the real interactive device visual center & uniform width (never warp aspect ratio)
      const measureTargetBox = () => {
        if (isMouse) {
          const heroEl =
            document.querySelector('[data-mouse-hero-target="true"]') ||
            document.querySelector('[data-testid="mouse-visual-canvas"] svg[data-mold]');
          const heroRect = heroEl?.getBoundingClientRect();
          if (heroRect && heroRect.width > 40 && heroRect.height > 60) {
            const width = heroRect.width;
            const height = width * aspect;
            const cx = heroRect.left + heroRect.width / 2;
            const cy = heroRect.top + heroRect.height / 2;
            return {
              left: cx - width / 2,
              top: cy - height / 2,
              width,
              height,
            };
          }
          const fallbackH = Math.min(340, vh * 0.44);
          const fallbackW = fallbackH / aspect;
          return {
            left: Math.max(280, vw * 0.34) - fallbackW / 2,
            top: vh * 0.5 - fallbackH / 2,
            width: fallbackW,
            height: fallbackH,
          };
        }

        const gridEl = document.querySelector('[data-keyboard-keygrid="true"]');
        const gridRect = gridEl?.getBoundingClientRect();
        if (gridRect && gridRect.width > 120 && gridRect.height > 40) {
          const innerRatio = Math.max(0.5, (geo.width - 16) / Math.max(1, geo.width));
          const width = gridRect.width / innerRatio;
          const height = width * aspect;
          const cx = gridRect.left + gridRect.width / 2;
          const cy = gridRect.top + gridRect.height / 2;
          return {
            left: cx - width / 2,
            top: cy - height / 2,
            width,
            height,
          };
        }
        const fallbackW = Math.min(720, vw * 0.56);
        const fallbackH = fallbackW * aspect;
        return {
          left: (vw - fallbackW) / 2,
          top: Math.max(88, vh * 0.26 - fallbackH / 2),
          width: fallbackW,
          height: fallbackH,
        };
      };

      let targetBox = measureTargetBox();
      let targetCenter = {
        x: targetBox.left + targetBox.width / 2,
        y: targetBox.top + targetBox.height / 2,
      };

      const applyTargetBoxAnchor = (box) => {
        kbEl.style.left = `${box.left}px`;
        kbEl.style.top = `${box.top}px`;
        kbEl.style.width = `${box.width}px`;
        kbEl.style.height = `${box.height}px`;
      };

      applyTargetBoxAnchor(targetBox);

      // Origin point (Home card MiniKeyboardSvg)
      const originCenter =
        originRect && originRect.width > 0 && originRect.height > 0
          ? { x: originRect.left + originRect.width / 2, y: originRect.top + originRect.height / 2 }
          : { x: vw * 0.25, y: vh * 0.36 };
      const originW = originRect && originRect.width > 0 ? originRect.width : targetBox.width * 0.34;

      // Mid-stage centered hero pose (mouse uses balanced vertical showcase proportion)
      const midWidth = isMouse
        ? Math.min(220, (Math.min(340, vh * 0.44)) / aspect)
        : Math.min(380, vw * 0.52);
      const midCenter = { x: vw * 0.5, y: vh * 0.48 };

      // Arc 1 (Home Card -> Screen Center): gentle upward bow
      const ctrl1 = {
        x: (originCenter.x + midCenter.x) * 0.5 + (midCenter.x - originCenter.x) * 0.1,
        y: Math.min(originCenter.y, midCenter.y) - Math.min(56, Math.abs(midCenter.x - originCenter.x) * 0.16 + 18),
      };

      const makeCtrl2 = (tCenter) => ({
        x: midCenter.x + (tCenter.x - midCenter.x) * 0.65,
        y: (midCenter.y + tCenter.y) * 0.5 + 14,
      });
      let ctrl2 = makeCtrl2(targetCenter);
      let remeasuredTarget = false;

      kbEl.style.willChange = 'transform, opacity';

      const TOTAL_MS = 820;
      const P1_END = 0.32;   // 0..32%: Home card -> Centered hero + backdrop ramps blur 0 -> 24px
      const HOLD_END = 0.45; // 32..45%: Poised center beat with frosted bokeh backdrop
      const P2_END = 0.86;   // 45..86%: Uniform zoom toward real keyboard center + smooth transparent fade-out
      const MAX_BLUR = 24;
      const INITIAL_VEIL_OPACITY = 0.65;
      const INITIAL_VEIL_BLUR = 12;
      const startTime = performance.now();

      const applyFrame = (u) => {
        // Re-measure real keycap grid once right before Phase 2 launch (after ResizeObserver settles kbUnit)
        if (!remeasuredTarget && u >= HOLD_END) {
          remeasuredTarget = true;
          const freshBox = measureTargetBox();
          targetBox = freshBox;
          targetCenter = {
            x: freshBox.left + freshBox.width / 2,
            y: freshBox.top + freshBox.height / 2,
          };
          ctrl2 = makeCtrl2(targetCenter);
          applyTargetBoxAnchor(freshBox);
        }

        const originScale = Math.max(0.18, Math.min(1.4, originW / Math.max(1, targetBox.width)));
        const midScale = isMouse
          ? Math.max(0.55, Math.min(1.22, midWidth / Math.max(1, targetBox.width)))
          : Math.max(0.32, Math.min(0.92, midWidth / Math.max(1, targetBox.width)));

        let pos;
        let scale;
        let kbOpacity = 1;
        let kbDissolveBlur = 0;
        let veilOpacity = INITIAL_VEIL_OPACITY;
        let veilBlur = INITIAL_VEIL_BLUR;

        if (u < P1_END) {
          const t = cubicBezierEase(u / P1_END, 0.22, 1, 0.36, 1);
          pos = quadBezier(originCenter, ctrl1, midCenter, t);
          scale = originScale + (midScale - originScale) * t;
          const veilIn = cubicBezierEase(Math.min(1, u / 0.22), 0.16, 1, 0.3, 1);
          veilOpacity = INITIAL_VEIL_OPACITY + (1 - INITIAL_VEIL_OPACITY) * veilIn;
          veilBlur = INITIAL_VEIL_BLUR + (MAX_BLUR - INITIAL_VEIL_BLUR) * veilIn;
        } else if (u < HOLD_END) {
          const holdT = (u - P1_END) / (HOLD_END - P1_END);
          const breathe = Math.sin(holdT * Math.PI) * 0.015;
          pos = midCenter;
          scale = midScale * (1 + breathe);
          veilOpacity = 1;
          veilBlur = MAX_BLUR;
        } else {
          // 45% -> 86%: glide smoothly onto real keyboard center & zoom cleanly to 1.0x
          const moveRaw = Math.min(1, (u - HOLD_END) / (P2_END - HOLD_END));
          const moveT = cubicBezierEase(moveRaw, 0.22, 0.94, 0.28, 1);
          pos = quadBezier(midCenter, ctrl2, targetCenter, moveT);
          scale = midScale + (1.0 - midScale) * moveT;

          // Showcase keyboard smoothly becomes transparent as it docks (54% -> 86%)
          // so it hands off seamlessly to the live keyboard underneath with zero misalignment ghost
          const fadeRaw = Math.max(0, Math.min(1, (u - 0.54) / 0.32));
          const fadeT = cubicBezierEase(fadeRaw, 0.32, 0, 0.2, 1);
          kbOpacity = 1 - fadeT;
          kbDissolveBlur = fadeT * 2.5;

          // 先平滑归零模糊半径 (0.48 -> 0.88)，再于 opacity <= 0.015 (u >= 0.94) 后卸载 backdropFilter
          const blurRaw = Math.max(0, Math.min(1, (u - 0.48) / 0.4));
          const blurT = cubicBezierEase(blurRaw, 0.25, 0.85, 0.32, 1);
          veilBlur = MAX_BLUR * (1 - blurT);

          const clearRaw = Math.max(0, Math.min(1, (u - 0.48) / 0.52));
          const clearT = cubicBezierEase(clearRaw, 0.25, 0.85, 0.32, 1);
          veilOpacity = 1 - clearT;
        }

        const dx = pos.x - targetCenter.x;
        const dy = pos.y - targetCenter.y;
        kbEl.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        kbEl.style.opacity = `${Math.max(0, Math.min(1, kbOpacity)).toFixed(3)}`;
        kbEl.style.filter =
          kbDissolveBlur > 0.05
            ? `${baseShadow} blur(${kbDissolveBlur.toFixed(2)}px)`
            : baseShadow;

        if (veilEl) {
          const clampedOpacity = Math.max(0, Math.min(1, veilOpacity));
          const clampedBlur = Math.max(0, veilBlur);
          veilEl.style.opacity = `${clampedOpacity.toFixed(3)}`;
          const shouldDropFilter = u >= 0.94 || clampedOpacity <= 0.015;
          const filterVal = shouldDropFilter
            ? 'none'
            : `blur(${clampedBlur.toFixed(2)}px) saturate(${Math.round(100 + 38 * clampedOpacity)}%)`;
          veilEl.style.backdropFilter = filterVal;
          veilEl.style.webkitBackdropFilter = filterVal;
        }
      };

      const tick = (now) => {
        if (doneRef.current) return;
        const u = Math.min(1, Math.max(0, (now - startTime) / TOTAL_MS));
        applyFrame(u);

        if (u < 1) {
          loopRaf = requestAnimationFrame(tick);
        } else {
          if (kbEl) kbEl.style.willChange = '';
          finish();
        }
      };

      // Apply Frame 0 SYNCHRONOUSLY right after anchoring targetBox so kbEl never flashes at full target size
      applyFrame(0);
      loopRaf = requestAnimationFrame(tick);
    };

    if (typeof requestAnimationFrame === 'function') {
      initRaf = requestAnimationFrame(startChoreography);
    } else {
      startChoreography();
    }

    return () => {
      clearTimeout(safetyTimer);
      if (initRaf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(initRaf);
      if (loopRaf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(loopRaf);
      if (kbEl) kbEl.style.willChange = '';
    };
  }, [transitionId, transitionData, geo, isMouse, onComplete]);

  useEffect(() => {
    return () => {
      doneRef.current = true;
    };
  }, []);

  if (!transitionData || typeof document === 'undefined' || !document.body) {
    return null;
  }

  const isDark = document.documentElement?.dataset?.theme === 'dark';

  return createPortal(
    <div
      data-testid="device-enter-transition"
      data-transition-category={isMouse ? 'mouse' : 'keyboard'}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        pointerEvents: 'none',
      }}
    >
      {/* Dynamic frosted bokeh veil: mounts already frosted to avoid frame-0 flash, then smoothly clears */}
      <div
        ref={veilRef}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          opacity: 0.65,
          background: isDark
            ? 'radial-gradient(circle at 50% 48%, rgba(12, 18, 34, 0.42) 0%, rgba(6, 10, 20, 0.64) 100%)'
            : 'radial-gradient(circle at 50% 48%, rgba(255, 255, 255, 0.44) 0%, rgba(241, 245, 255, 0.66) 100%)',
          backdropFilter: 'blur(12px) saturate(112%)',
          WebkitBackdropFilter: 'blur(12px) saturate(112%)',
        }}
      />

      {/* Uniform-aspect showcase keyboard / mouse gliding & dissolving cleanly into live stage */}
      <div
        ref={kbWrapRef}
        data-transition-category={isMouse ? 'mouse' : 'keyboard'}
        style={{
          position: 'absolute',
          left: transitionData.originRect ? `${transitionData.originRect.left}px` : 0,
          top: transitionData.originRect ? `${transitionData.originRect.top}px` : 0,
          width: transitionData.originRect ? `${transitionData.originRect.width}px` : undefined,
          height: transitionData.originRect ? `${transitionData.originRect.height}px` : undefined,
          transformOrigin: 'center center',
          pointerEvents: 'none',
          filter: isDark
            ? 'drop-shadow(0 18px 38px rgba(0, 0, 0, 0.46))'
            : 'drop-shadow(0 18px 34px rgba(15, 23, 42, 0.16))',
        }}
      >
        {isMouse ? (
          <MiniMouseSvg
            modelId={transitionData.modelId || null}
            productId={transitionData.productId ?? null}
            productName={transitionData.deviceName || ''}
            hasDock={false}
            highlightAccent
            className="w-full h-full"
            ariaLabel={transitionData.deviceName || 'Mouse'}
          />
        ) : (
          <MiniKeyboardSvg
            layout={transitionData.layout}
            layoutKey={transitionData.layoutKey}
            highlightWasd
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full text-[var(--text-primary)]"
          />
        )}
      </div>
    </div>,
    document.body
  );
}

export default DeviceEnterTransition;
