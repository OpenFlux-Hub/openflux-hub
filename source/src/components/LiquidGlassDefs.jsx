import React, { useEffect, useMemo } from 'react';
import { useTheme } from '../theme/ThemeContext.jsx';

function buildFallbackBevelSvg(size = 128, bevelWidth = 18) {
  const edge = Math.min(size / 2, bevelWidth);
  const edgePct = ((edge / size) * 100).toFixed(2);
  const invEdgePct = (100 - (edge / size) * 100).toFixed(2);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    '<defs>',
    '<linearGradient id="lgX" x1="0%" y1="0%" x2="100%" y2="0%">',
    '<stop offset="0%" stop-color="rgb(245,0,0)" />',
    `<stop offset="${edgePct}%" stop-color="rgb(128,0,0)" />`,
    `<stop offset="${invEdgePct}%" stop-color="rgb(128,0,0)" />`,
    '<stop offset="100%" stop-color="rgb(11,0,0)" />',
    '</linearGradient>',
    '<linearGradient id="lgY" x1="0%" y1="0%" x2="0%" y2="100%">',
    '<stop offset="0%" stop-color="rgb(0,245,0)" />',
    `<stop offset="${edgePct}%" stop-color="rgb(0,128,0)" />`,
    `<stop offset="${invEdgePct}%" stop-color="rgb(0,128,0)" />`,
    '<stop offset="100%" stop-color="rgb(0,11,0)" />',
    '</linearGradient>',
    '</defs>',
    `<rect width="${size}" height="${size}" fill="url(#lgX)" />`,
    `<rect width="${size}" height="${size}" fill="url(#lgY)" style="mix-blend-mode:screen" />`,
    '</svg>',
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates a 2D Snell's-law convex squircle normal/displacement map DataURL
 * using an offscreen canvas (cached once in memory, zero per-frame cost).
 */
function buildOpticalDisplacementMap({ size = 128, cornerRatio = 0.4, bevelRatio = 0.28, power = 2.6, fallbackBevel = 18 }) {
  if (typeof document === 'undefined') {
    return buildFallbackBevelSvg(size, fallbackBevel);
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return buildFallbackBevelSvg(size, fallbackBevel);
    }

    const img = ctx.createImageData(size, size);
    const data = img.data;
    const r = Math.max(0.05, Math.min(0.95, cornerRatio));
    const bevel = Math.max(0.04, bevelRatio);

    for (let y = 0; y < size; y++) {
      const v = ((y + 0.5) / size) * 2 - 1;
      const absV = Math.abs(v);
      const qy = absV - (1 - r);

      for (let x = 0; x < size; x++) {
        const u = ((x + 0.5) / size) * 2 - 1;
        const absU = Math.abs(u);
        const qx = absU - (1 - r);

        let distFromEdge = 0;
        let outX = 0;
        let outY = 0;

        if (qx > 0 && qy > 0) {
          const cornerDist = Math.hypot(qx, qy);
          distFromEdge = r - cornerDist;
          if (cornerDist > 1e-5) {
            outX = (u >= 0 ? 1 : -1) * (qx / cornerDist);
            outY = (v >= 0 ? 1 : -1) * (qy / cornerDist);
          }
        } else {
          const dx = 1 - absU;
          const dy = 1 - absV;
          distFromEdge = Math.min(dx, dy);
          if (dx < dy) {
            outX = u >= 0 ? 1 : -1;
          } else {
            outY = v >= 0 ? 1 : -1;
          }
        }

        let rVal = 128;
        let gVal = 128;

        if (distFromEdge > 0 && distFromEdge < bevel) {
          const t = distFromEdge / bevel;
          const mag = Math.pow(1 - t, power);
          rVal = Math.max(0, Math.min(255, Math.round(128 + mag * -outX * 127)));
          gVal = Math.max(0, Math.min(255, Math.round(128 + mag * -outY * 127)));
        }

        const idx = (y * size + x) * 4;
        data[idx] = rVal;
        data[idx + 1] = gVal;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return buildFallbackBevelSvg(size, fallbackBevel);
  }
}

/**
 * Liquid Glass 2.0 analytical smooth convex normal displacement map.
 * Uses L4 superellipse (Apple squircle, u=4) corner contours + analytical C2
 * continuous normals with QuotaView meniscus curvature (power=2.55) so fallback
 * SVG refraction matches the WebGL superellipse pipeline.
 */
function buildAnalyticalConvexMap({
  size = 256,
  cornerRatio = 0.46,
  bevelRatio = 0.28,
  power = 2.55,
  fallbackBevel = 22,
}) {
  if (typeof document === 'undefined') {
    return buildFallbackBevelSvg(size, fallbackBevel);
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return buildFallbackBevelSvg(size, fallbackBevel);

    const img = ctx.createImageData(size, size);
    const data = img.data;
    const r = Math.max(0.08, Math.min(0.92, cornerRatio));
    const inner = 1 - r;
    const bevel = Math.max(0.06, Math.min(0.9, bevelRatio));

    for (let y = 0; y < size; y++) {
      const v = ((y + 0.5) / size) * 2 - 1;
      const sy = Math.max(-inner, Math.min(inner, v));
      const ry = v - sy;
      const ay = Math.abs(ry);

      for (let x = 0; x < size; x++) {
        const u = ((x + 0.5) / size) * 2 - 1;
        const sx = Math.max(-inner, Math.min(inner, u));
        const rx = u - sx;
        const ax = Math.abs(rx);

        let distFromEdge = 0;
        let nx = 0;
        let ny = 0;

        if (ax > 1e-6 && ay > 1e-6) {
          // L4 superellipse corner distance & analytical C2-continuous gradient
          const ux = ax / r;
          const vy = ay / r;
          const l4 = Math.pow(ux * ux * ux * ux + vy * vy * vy * vy, 0.25) * r;
          distFromEdge = r - l4;
          const gx = (rx >= 0 ? 1 : -1) * ax * ax * ax;
          const gy = (ry >= 0 ? 1 : -1) * ay * ay * ay;
          const glen = Math.hypot(gx, gy);
          if (glen > 1e-9) {
            nx = gx / glen;
            ny = gy / glen;
          }
        } else {
          const straightDist = Math.hypot(rx, ry);
          distFromEdge = r - straightDist;
          if (straightDist > 1e-6) {
            nx = rx / straightDist;
            ny = ry / straightDist;
          }
        }

        let rVal = 128;
        let gVal = 128;

        if (distFromEdge > 0 && distFromEdge < bevel && (nx !== 0 || ny !== 0)) {
          // Steep convex meniscus slope + tight outer edge taper (zero OOB tearing)
          const t = distFromEdge / bevel;
          const smooth = 1 - t;
          const edgeTaper = Math.min(1, distFromEdge / 0.008);
          const mag = Math.pow(smooth, power) * edgeTaper;
          rVal = Math.max(0, Math.min(255, Math.round(128 + mag * -nx * 127)));
          gVal = Math.max(0, Math.min(255, Math.round(128 + mag * -ny * 127)));
        }

        const idx = (y * size + x) * 4;
        data[idx] = rVal;
        data[idx + 1] = gVal;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return buildFallbackBevelSvg(size, fallbackBevel);
  }
}

let cachedOpticalMaps = null;

function getOpticalMaps() {
  if (!cachedOpticalMaps) {
    cachedOpticalMaps = {
      capsule: buildOpticalDisplacementMap({
        size: 128,
        cornerRatio: 0.44,
        bevelRatio: 0.22,
        power: 2.2,
        fallbackBevel: 22,
      }),
      surface: buildOpticalDisplacementMap({
        size: 128,
        cornerRatio: 0.18,
        bevelRatio: 0.14,
        power: 2.6,
        fallbackBevel: 12,
      }),
      capsuleV2: buildAnalyticalConvexMap({
        size: 256,
        cornerRatio: 0.46,
        bevelRatio: 0.28,
        power: 2.55,
        fallbackBevel: 22,
      }),
      panelV2: buildAnalyticalConvexMap({
        size: 256,
        cornerRatio: 0.22,
        bevelRatio: 0.20,
        power: 2.55,
        fallbackBevel: 16,
      }),
    };
  }
  return cachedOpticalMaps;
}

export function LiquidGlassDefs() {
  const { performanceMode } = useTheme();

  const maps = useMemo(() => getOpticalMaps(), []);

  useEffect(() => {
    if (performanceMode !== 'high' || typeof document === 'undefined') {
      return undefined;
    }

    let activeCap = null;
    let rafId = null;
    let latestEv = null;

    const clearCap = () => {
      if (activeCap) {
        activeCap.classList.remove('is-cap-lit');
        activeCap = null;
      }
    };

    const flushPointer = () => {
      rafId = null;
      const ev = latestEv;
      if (!ev) return;

      const target = ev.target;
      const cap =
        target && typeof target.closest === 'function'
          ? target.closest('.af-lg-capsule, [data-glass="capsule"], .af-segmented-capsule, .af-lg-card, .af-lg-interactive')
          : null;

      if (activeCap && activeCap !== cap) {
        activeCap.classList.remove('is-cap-lit');
        activeCap = null;
      }

      if (cap) {
        const rect = cap.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const x = ev.clientX - rect.left;
          const y = ev.clientY - rect.top;
          cap.style.setProperty('--cap-x', `${x.toFixed(1)}px`);
          cap.style.setProperty('--cap-y', `${y.toFixed(1)}px`);
          if (!cap.classList.contains('is-cap-lit')) {
            cap.classList.add('is-cap-lit');
          }
          activeCap = cap;
        }
      }
    };

    const handlePointerMove = (e) => {
      latestEv = { target: e.target, clientX: e.clientX, clientY: e.clientY };
      if (!rafId && typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(flushPointer);
      }
    };

    const handlePointerLeave = () => {
      latestEv = null;
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      clearCap();
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('blur', handlePointerLeave);

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      clearCap();
      document.querySelectorAll('.is-cap-lit').forEach((el) => el.classList.remove('is-cap-lit'));
    };
  }, [performanceMode]);

  if (performanceMode !== 'high') {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <filter id="af-lg-capsule" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.capsule}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgCapsuleMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lgCapsuleMap"
            scale="8"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="af-lg-surface" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.surface}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgSurfaceMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lgSurfaceMap"
            scale="7"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="af-lg-capsule-crystal" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.capsule}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgCapsuleCrystalMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lgCapsuleCrystalMap"
            scale="11"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="af-lg-surface-crystal" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.surface}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgSurfaceCrystalMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lgSurfaceCrystalMap"
            scale="10"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        {/* Liquid Glass 2.0: 256x256 analytical L4 superellipse fallback lenses (screen-blended RGB in crystal mode, zero gray arithmetic) */}
        <filter id="af-lg-capsule-v2" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.capsuleV2}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgCapV2Map"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lgCapV2Map"
            scale="8"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="af-lg-capsule-v2-crystal" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.capsuleV2}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgCapV2CrysMap"
          />
          <feDisplacementMap in="SourceGraphic" in2="lgCapV2CrysMap" scale="11" xChannelSelector="R" yChannelSelector="G" result="capDispR" />
          <feColorMatrix in="capDispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="capR" />
          <feDisplacementMap in="SourceGraphic" in2="lgCapV2CrysMap" scale="10" xChannelSelector="R" yChannelSelector="G" result="capDispG" />
          <feColorMatrix in="capDispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="capG" />
          <feDisplacementMap in="SourceGraphic" in2="lgCapV2CrysMap" scale="9" xChannelSelector="R" yChannelSelector="G" result="capDispB" />
          <feColorMatrix in="capDispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="capB" />
          <feBlend in="capR" in2="capG" mode="screen" result="capRG" />
          <feBlend in="capRG" in2="capB" mode="screen" />
        </filter>

        <filter id="af-lg-panel-v2" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.panelV2}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgPanelV2Map"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lgPanelV2Map"
            scale="14"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="af-lg-panel-v2-crystal" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage
            href={maps.panelV2}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="lgPanelV2CrysMap"
          />
          <feDisplacementMap in="SourceGraphic" in2="lgPanelV2CrysMap" scale="20" xChannelSelector="R" yChannelSelector="G" result="panDispR" />
          <feColorMatrix in="panDispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="panR" />
          <feDisplacementMap in="SourceGraphic" in2="lgPanelV2CrysMap" scale="18" xChannelSelector="R" yChannelSelector="G" result="panDispG" />
          <feColorMatrix in="panDispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="panG" />
          <feDisplacementMap in="SourceGraphic" in2="lgPanelV2CrysMap" scale="16" xChannelSelector="R" yChannelSelector="G" result="panDispB" />
          <feColorMatrix in="panDispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="panB" />
          <feBlend in="panR" in2="panG" mode="screen" result="panRG" />
          <feBlend in="panRG" in2="panB" mode="screen" />
        </filter>

        {/* Liquid Glass 2.0 Metaball / Smooth-Minimum (smin) Neck Fusion Filter for Droplet Menus */}
        <filter id="af-lg-metaball" x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7.5" result="mbBlur" />
          <feColorMatrix
            in="mbBlur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
            result="mbGoo"
          />
          <feComposite in="SourceGraphic" in2="mbGoo" operator="atop" />
        </filter>
      </defs>
    </svg>
  );
}

export default LiquidGlassDefs;
