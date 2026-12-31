import { useEffect, useState } from 'react';
import { useTheme } from '../theme/ThemeContext.jsx';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LENS_PROPERTY = '--af-lg-lens';
const LENS_HOST_ATTR = 'data-af-lg2-lens-host';
const MIN_ELEMENT_DIM = 24;
const RESIZE_THROTTLE_MS = 140;
const LRU_MAX_ENTRIES = 48;
const BISECT_STEPS = 14;
const POWER_CURVE = 2.6;

const TOP_LEVEL_SELECTOR = [
  'header .af-lg-capsule',
  'header [data-glass="capsule"]',
  'footer .af-lg-capsule',
  'footer [data-glass="capsule"]',
  '.lg3-sidebar',
  '.lg3-topbar-island',
  '.home-device-card',
  '.home-glass-control',
  '.af-lg-panel:not(.af-modal-card):not(.af-lg-popover):not(.af-popover-enter):not(.af-select-dropdown):not([role="tooltip"]):not([role="menu"]):not(.panel-keyboard--dark):not(.lg3-inset-card)',
  '.panel-operation:not(.panel-keyboard--dark):not(.lg3-inset-card)',
].join(', ');

const FLOATING_OVERLAY_SELECTOR = [
  '.af-lg-popover',
  '.af-select-dropdown',
  '.af-popover-enter.af-lg-panel',
  '[role="tooltip"].af-lg-panel',
  '[role="menu"].af-lg-panel',
].join(', ');

const NESTED_EXCLUSION_SELECTOR = [
  '.af-lg-panel',
  '.panel-operation',
  '.af-modal-card',
  '.af-lg-card',
  '.lg3-inset-card',
  '.af-lg-popover',
  '.af-popover-enter',
  '.af-select-dropdown',
  '[role="dialog"]',
  '[role="tooltip"]',
  '[role="listbox"]',
  '[role="menu"]',
  '.panel-keyboard--dark',
].join(', ');

const BODY_MO_RELEVANT_SELECTOR = [
  TOP_LEVEL_SELECTOR,
  FLOATING_OVERLAY_SELECTOR,
  '[role="tooltip"]',
  '[role="menu"]',
  '.af-popover-enter',
  '.home-device-card',
  '.af-page-stage',
  '.af-page-layer',
].join(', ');

function supportsSvgBackdropFilter() {
  if (typeof window === 'undefined' || typeof CSS === 'undefined' || typeof CSS.supports !== 'function') {
    return false;
  }
  try {
    const supported = CSS.supports('backdrop-filter', 'url(#a)') || CSS.supports('-webkit-backdrop-filter', 'url(#a)');
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    return Boolean(supported && !/Firefox\//.test(ua));
  } catch {
    return false;
  }
}

function clearWebglAttribute() {
  if (typeof document !== 'undefined' && document.documentElement?.hasAttribute('data-lg2-webgl')) {
    document.documentElement.removeAttribute('data-lg2-webgl');
  }
}

function parseCornerExponent(rawShape, isCapsule) {
  const s = String(rawShape || '').trim().toLowerCase();
  if (s === 'round') return 2;
  if (s === 'squircle') return 4;
  const m = /^superellipse\(\s*([^)\s]+)\s*\)$/.exec(s);
  if (m) {
    const k = Number(m[1]);
    if (Number.isFinite(k) && k >= 0) {
      return Math.pow(2, k);
    }
  }
  return isCapsule ? 2 : 4;
}

// QuotaView VM(t, power)
function meniscusCurve(t, power) {
  return t >= 1 ? 0 : Math.pow(1 - Math.max(0, t), power);
}

// QuotaView _S(t, radius, bezel)
function insetCornerRadius(t, radius, bezel) {
  return radius >= bezel
    ? radius - t * bezel
    : (1 - t) * (radius + (bezel - radius) * t * (2 - t));
}

// QuotaView Bh(lx, ty, t, radius, bezel, exp)
function isInsideSuperellipseContour(lx, ty, t, radius, bezel, exp) {
  const h = t * bezel;
  if (lx < h || ty < h) return false;
  const g = insetCornerRadius(t, radius, bezel);
  const p = h + g;
  if (lx >= p || ty >= p) return true;
  if (g <= 1e-6) return false;
  return Math.pow((p - lx) / g, exp) + Math.pow((p - ty) / g, exp) <= 1;
}

// QuotaView jM(lx, ty, radius, bezel, exp, power) with 14-step binary search
function sampleInsetGradient(lx, ty, radius, bezel, exp, power) {
  if (isInsideSuperellipseContour(lx, ty, 1, radius, bezel, exp)) {
    return [0, 0];
  }
  let tVal = 0;
  if (isInsideSuperellipseContour(lx, ty, 0, radius, bezel, exp)) {
    let lo = 0;
    let hi = 1;
    for (let step = 0; step < BISECT_STEPS; step += 1) {
      const mid = (lo + hi) * 0.5;
      if (isInsideSuperellipseContour(lx, ty, mid, radius, bezel, exp)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    tVal = lo;
  }
  const mag = meniscusCurve(tVal, power);
  const g = insetCornerRadius(tVal, radius, bezel);
  const m = tVal * bezel + g;
  if (lx < m && ty < m && g > 0) {
    const vx = Math.pow(Math.max(0, (m - lx) / g), exp - 1);
    const vy = Math.pow(Math.max(0, (m - ty) / g), exp - 1);
    const len = Math.hypot(vx, vy) || 1;
    return [(vx / len) * mag, (vy / len) * mag];
  }
  return lx < ty ? [mag, 0] : [0, mag];
}

// QuotaView qM(x, y, w, h, opts)
function sampleBoxDisplacement(x, y, w, h, radius, bezel, exp, power) {
  const clampedBezel = Math.min(bezel, h * 0.5, w * 0.5);
  const clampedRadius = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
  const [dx, dy] = sampleInsetGradient(
    Math.min(x, w - x),
    Math.min(y, h - y),
    clampedRadius,
    clampedBezel,
    exp,
    power
  );
  if (dx === 0 && dy === 0) return [0, 0];
  return [x < w * 0.5 ? dx : -dx, y < h * 0.5 ? dy : -dy];
}

// QuotaView _m(w, h, size) — 8 non-overlapping 9-slice perimeter tiles
function computeNineSliceTiles(w, h, size) {
  const s = Math.max(1, Math.min(size, Math.floor((w - 1) * 0.5), Math.floor((h - 1) * 0.5)));
  const midW = Math.max(1, w - s * 2);
  const midH = Math.max(1, h - s * 2);
  return [
    [0, 0, s, s],
    [w - s, 0, s, s],
    [0, h - s, s, s],
    [w - s, h - s, s, s],
    [s, 0, midW, s],
    [s, h - s, midW, s],
    [0, s, s, midH],
    [w - s, s, s, midH],
  ];
}

// QuotaView WM + YM: async blob URL PNG tiles pre-decoded via Image.decode(), LRU 48 with safe ref-counted eviction
const tileLruCache = new Map(); // cacheKey -> Promise<{ size, urls, blobUrls }>
const tileSetRefCounts = new Map(); // tileSet -> active lens count
const evictedPendingRevoke = new Set(); // evicted tileSets awaiting refCount === 0

function revokeTileSetUrls(tileSet) {
  if (!tileSet?.blobUrls?.length || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return;
  }
  for (let i = 0; i < tileSet.blobUrls.length; i += 1) {
    try {
      URL.revokeObjectURL(tileSet.blobUrls[i]);
    } catch {
      // Ignore already-revoked object URLs
    }
  }
  tileSet.blobUrls = [];
}

function retainTileSet(tileSet) {
  if (!tileSet) return;
  tileSetRefCounts.set(tileSet, (tileSetRefCounts.get(tileSet) || 0) + 1);
}

function releaseTileSet(tileSet) {
  if (!tileSet) return;
  const next = (tileSetRefCounts.get(tileSet) || 0) - 1;
  if (next > 0) {
    tileSetRefCounts.set(tileSet, next);
    return;
  }
  tileSetRefCounts.delete(tileSet);
  if (evictedPendingRevoke.has(tileSet)) {
    evictedPendingRevoke.delete(tileSet);
    revokeTileSetUrls(tileSet);
  }
}

function encodeAndDecodeTile(rw, rh, pixels) {
  const canvas = document.createElement('canvas');
  canvas.width = rw;
  canvas.height = rh;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return Promise.resolve({ url: '', isBlobUrl: false });
  }
  const imgData = ctx.createImageData(rw, rh);
  imgData.data.set(pixels);
  ctx.putImageData(imgData, 0, 0);

  const blobPromise =
    typeof canvas.toBlob === 'function'
      ? new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      : Promise.resolve(null);

  return blobPromise.then(async (blob) => {
    const canBlobUrl = Boolean(blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function');
    const url = canBlobUrl ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
    const img = new Image();
    img.src = url;
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }
    return { url, isBlobUrl: canBlobUrl };
  });
}

function getNineSliceTileUrls(radius, bezel, exp, power) {
  const cacheKey = `${radius}:${bezel}:${exp.toFixed(3)}:${power.toFixed(3)}`;
  const hit = tileLruCache.get(cacheKey);
  if (hit) {
    tileLruCache.delete(cacheKey);
    tileLruCache.set(cacheKey, hit);
    return hit;
  }

  const size = Math.max(1, Math.ceil(Math.max(radius, bezel)));
  const synthDim = size * 2 + 1;
  const rects = computeNineSliceTiles(synthDim, synthDim, size);

  const tilePromises = rects.map(([rx, ry, rw, rh]) => {
    const pixels = new Uint8ClampedArray(rw * rh * 4);
    for (let py = 0; py < rh; py += 1) {
      for (let px = 0; px < rw; px += 1) {
        const [dx, dy] = sampleBoxDisplacement(
          rx + px + 0.5,
          ry + py + 0.5,
          synthDim,
          synthDim,
          radius,
          bezel,
          exp,
          power
        );
        const idx = (py * rw + px) * 4;
        pixels[idx] = Math.round(128 + dx * 127);
        pixels[idx + 1] = Math.round(128 + dy * 127);
        pixels[idx + 2] = 128;
        pixels[idx + 3] = 255;
      }
    }
    return encodeAndDecodeTile(rw, rh, pixels);
  });

  const entryPromise = Promise.all(tilePromises)
    .then((results) => ({
      size,
      urls: results.map((r) => r.url),
      blobUrls: results.filter((r) => r.isBlobUrl).map((r) => r.url),
    }))
    .catch((err) => {
      tileLruCache.delete(cacheKey);
      throw err;
    });

  tileLruCache.set(cacheKey, entryPromise);
  while (tileLruCache.size > LRU_MAX_ENTRIES) {
    const oldest = tileLruCache.keys().next().value;
    if (oldest === undefined) break;
    const oldestPromise = tileLruCache.get(oldest);
    tileLruCache.delete(oldest);
    if (oldestPromise) {
      oldestPromise
        .then((evictedSet) => {
          if (!evictedSet) return;
          if ((tileSetRefCounts.get(evictedSet) || 0) <= 0) {
            revokeTileSetUrls(evictedSet);
          } else {
            evictedPendingRevoke.add(evictedSet);
          }
        })
        .catch(() => {});
    }
  }
  return entryPromise;
}

function createSvgNode(tag, attrs, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function channelMatrixValues(chIdx) {
  const vals = new Array(20).fill(0);
  vals[chIdx * 6] = 1;
  vals[18] = 1;
  return vals.join(' ');
}

let filterUidCounter = 0;

// QuotaView ZM(): standalone <svg data-af-lg2-lens-host="true"> with direct <filter> child (no shared <defs>)
function buildStandaloneLens(w, h, tileSet, isCapsule, useChromatic) {
  const prefix = isCapsule ? 'af-lg-capsule-lens-' : 'af-lg-panel-lens-';
  const id = `${prefix}${++filterUidCounter}`;
  const hostSvg = createSvgNode('svg', {
    [LENS_HOST_ATTR]: 'true',
    'aria-hidden': 'true',
    width: 0,
    height: 0,
    style: 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none',
  });
  const filterEl = createSvgNode(
    'filter',
    {
      id,
      filterUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB',
      x: 0,
      y: 0,
      width: w,
      height: h,
    },
    hostSvg
  );

  createSvgNode('feFlood', { 'flood-color': 'rgb(128,128,128)', result: 'flat' }, filterEl);

  const rects = computeNineSliceTiles(w, h, tileSet.size);
  const pieces = rects.map(([rx, ry, rw, rh], idx) =>
    createSvgNode(
      'feImage',
      {
        href: tileSet.urls[idx],
        preserveAspectRatio: 'none',
        x: rx,
        y: ry,
        width: rw,
        height: rh,
        result: `t${idx}`,
      },
      filterEl
    )
  );

  const mergeEl = createSvgNode('feMerge', { result: 'map' }, filterEl);
  createSvgNode('feMergeNode', { in: 'flat' }, mergeEl);
  for (let i = 0; i < rects.length; i += 1) {
    createSvgNode('feMergeNode', { in: `t${i}` }, mergeEl);
  }

  const passes = [];
  if (useChromatic) {
    const channels = ['r', 'g', 'b'];
    channels.forEach((ch, idx) => {
      const disp = createSvgNode(
        'feDisplacementMap',
        {
          in: 'SourceGraphic',
          in2: 'map',
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          scale: 0,
          result: `d_${ch}`,
        },
        filterEl
      );
      passes.push(disp);
      createSvgNode(
        'feColorMatrix',
        {
          type: 'matrix',
          in: `d_${ch}`,
          values: channelMatrixValues(idx),
          result: ch,
        },
        filterEl
      );
    });
    createSvgNode('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }, filterEl);
    createSvgNode('feBlend', { in: 'rg', in2: 'b', mode: 'screen' }, filterEl);
  } else {
    const disp = createSvgNode(
      'feDisplacementMap',
      {
        in: 'SourceGraphic',
        in2: 'map',
        xChannelSelector: 'R',
        yChannelSelector: 'G',
        scale: 0,
      },
      filterEl
    );
    passes.push(disp);
  }

  document.body.appendChild(hostSvg);
  retainTileSet(tileSet);

  return { id, hostSvg, filterEl, pieces, passes, tileSet, disposed: false };
}

function disposeStandaloneLens(lens) {
  if (!lens || lens.disposed) return;
  lens.disposed = true;
  if (lens.hostSvg?.isConnected) {
    lens.hostSvg.remove();
  }
  releaseTileSet(lens.tileSet);
}

function updateFilterGeometry(lens, w, h) {
  lens.filterEl.setAttribute('width', String(w));
  lens.filterEl.setAttribute('height', String(h));
  const rects = computeNineSliceTiles(w, h, lens.tileSet.size);
  for (let i = 0; i < rects.length; i += 1) {
    const [rx, ry, rw, rh] = rects[i];
    const piece = lens.pieces[i];
    piece.setAttribute('x', String(rx));
    piece.setAttribute('y', String(ry));
    piece.setAttribute('width', String(rw));
    piece.setAttribute('height', String(rh));
  }
}

function updateFilterScale(lens, bezel, edge, dispersion) {
  const baseScale = 2 * edge * bezel;
  const isMultiPass = lens.passes.length > 1;
  for (let i = 0; i < lens.passes.length; i += 1) {
    const factor = isMultiPass ? 1 + (1 - i) * dispersion : 1;
    lens.passes[i].setAttribute('scale', (baseScale * factor).toFixed(1));
  }
}

function isFloatingOverlayElement(el) {
  if (!el || el.nodeType !== 1) return false;
  return Boolean(el.matches?.(FLOATING_OVERLAY_SELECTOR));
}

function isTopLevelGlassElement(el, allowFloatingOverlays = false, isLg3 = false) {
  if (!el || !el.isConnected) return false;
  if (el.classList?.contains('panel-keyboard--dark')) return false;
  if (el.classList?.contains('af-modal-card')) return false;
  if (el.classList?.contains('lg3-inset-card') || el.closest?.('.lg3-inset-card')) {
    return false;
  }
  if (
    isLg3 &&
    (el.getAttribute?.('data-lg3-surface') === 'inset' || el.closest?.('[data-lg3-surface="inset"]'))
  ) {
    return false;
  }

  const pageLayer = el.closest?.('.af-page-layer');
  if (pageLayer && (pageLayer.classList.contains('is-exiting') || pageLayer.classList.contains('is-entering'))) {
    return false;
  }

  if (isFloatingOverlayElement(el)) {
    if (!allowFloatingOverlays) return false;
    if (el.closest?.('.panel-keyboard--dark')) return false;
    if (el.parentElement?.closest?.(FLOATING_OVERLAY_SELECTOR)) return false;
    return true;
  }

  if (
    el.closest?.(
      '[role="dialog"], [role="tooltip"], [role="listbox"], [role="menu"], .af-lg-popover, .af-popover-enter, .af-select-dropdown, .af-modal-card, .panel-keyboard--dark'
    )
  ) {
    return false;
  }
  if (el.parentElement?.closest?.(NESTED_EXCLUSION_SELECTOR)) {
    return false;
  }
  return true;
}

function isLensHostNode(node) {
  if (!node || node.nodeType !== 1) return false;
  if (node.getAttribute?.(LENS_HOST_ATTR) === 'true') return true;
  return Boolean(node.closest?.(`[${LENS_HOST_ATTR}="true"]`));
}

export function LiquidGlassWebglOverlay() {
  const { activeTheme, performanceMode } = useTheme();
  const [isBgHidden, setIsBgHidden] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.electronAPI?.onBackgroundState !== 'function') {
      return undefined;
    }
    const unsub = window.electronAPI.onBackgroundState((state) => {
      setIsBgHidden(Boolean(state?.hidden));
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const stylePreset = activeTheme?.style?.preset;
  const isLg3 = false;
  const themeOverlayMode = activeTheme?.surfaces?.glassOverlayMode || 'liquid';
  const isEnabled =
    stylePreset === 'liquid-glass-2' &&
    performanceMode !== 'concise' &&
    !isBgHidden;
  const isCrystal = activeTheme?.surfaces?.glassOptics === 'crystal';
  const radiusPreset = activeTheme?.style?.radiusScale || 'apple';

  useEffect(() => {
    clearWebglAttribute();
    if (!isEnabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }
    if (!supportsSvgBackdropFilter()) {
      return undefined;
    }
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-transparency: reduce)').matches
    ) {
      return undefined;
    }

    const resolveOverlayMode = () => {
      const domAttr = document.documentElement?.getAttribute('data-glass-overlay');
      const raw = domAttr || themeOverlayMode || 'liquid';
      return raw === 'translucent' || raw === 'frosted' ? raw : 'liquid';
    };

    const tracked = new Map(); // Element -> { lens, key, width, height, lastBuildTs, throttleTimer }
    const elementGen = new WeakMap(); // Element -> monotonically increasing async guard token
    const liveLenses = new Set(); // All standalone lenses created during this effect (including mid-swap previous lenses)
    let pendingTargets = new Set();
    let syncAllPending = false;
    let rafId = 0;
    let destroyed = false;

    const bumpGen = (el) => {
      const next = (elementGen.get(el) || 0) + 1;
      elementGen.set(el, next);
      return next;
    };

    const destroyLens = (lens) => {
      if (!lens) return;
      liveLenses.delete(lens);
      disposeStandaloneLens(lens);
    };

    const removeLensForElement = (el, state) => {
      bumpGen(el);
      if (state?.throttleTimer) {
        window.clearTimeout(state.throttleTimer);
      }
      if (el?.style) {
        el.style.removeProperty(LENS_PROPERTY);
      }
      if (state?.lens) {
        destroyLens(state.lens);
      }
      tracked.delete(el);
    };

    const syncElement = async (el) => {
      if (destroyed) return;
      const allowFloating = resolveOverlayMode() === 'liquid';
      const existing = tracked.get(el);
      if (!isTopLevelGlassElement(el, allowFloating, isLg3)) {
        if (existing) removeLensForElement(el, existing);
        return;
      }

      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w < MIN_ELEMENT_DIM || h < MIN_ELEMENT_DIM) {
        if (existing) removeLensForElement(el, existing);
        return;
      }

      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') {
        if (existing) removeLensForElement(el, existing);
        return;
      }

      const isFloating = isFloatingOverlayElement(el);
      const isCapsule =
        !isFloating &&
        (el.classList?.contains('af-lg-capsule') ||
          el.classList?.contains('home-glass-control') ||
          el.getAttribute?.('data-glass') === 'capsule');

      const rawRadius =
        Number.parseFloat(cs.borderTopLeftRadius) ||
        Number.parseFloat(cs.borderBottomLeftRadius) ||
        0;
      const maxHalf = Math.max(1, Math.floor(Math.min(w, h) * 0.5));
      const radius = Math.max(0, Math.floor(Math.min(rawRadius, (w - 2) * 0.5, (h - 2) * 0.5)));

      const rimTarget = isFloating ? 26 : isCapsule ? 20 : 38;
      const edgeTarget = isFloating ? 0.96 : isCapsule ? 1.05 : 1.12;
      const dispersion = isFloating ? (isCrystal ? 0.14 : 0.09) : isCrystal ? 0.15 : 0.09;

      const bezel = Math.round(Math.max(4, Math.min(rimTarget, Math.min(w, h) / 3.2, Math.max(4, maxHalf - 1))));
      const shapeProp = cs.getPropertyValue('corner-top-left-shape') || cs.getPropertyValue('corner-shape');
      const exp = parseCornerExponent(shapeProp, isCapsule);
      // 性能优化：大面积面板关闭三通道 RGB 色散（节省 65% SVG feDisplacementMap GPU 像素开销），仅小型胶囊保留细腻色散
      const isLargePanel = !isCapsule && w * h > 55000;
      const useChromatic = dispersion > 0 && !isLargePanel;
      const prefixTag = isCapsule ? 'cap' : isFloating ? 'flt' : 'pan';
      const key = `${prefixTag}:${radius}:${bezel}:${exp.toFixed(3)}:${POWER_CURVE.toFixed(3)}:${useChromatic}`;

      if (existing && existing.key === key) {
        if (existing.width !== w || existing.height !== h) {
          updateFilterGeometry(existing.lens, w, h);
          existing.width = w;
          existing.height = h;
        }
        updateFilterScale(existing.lens, bezel, edgeTarget, dispersion);
        if (el.style.getPropertyValue(LENS_PROPERTY) !== `url(#${existing.lens.id})`) {
          el.style.setProperty(LENS_PROPERTY, `url(#${existing.lens.id})`);
        }
        return;
      }

      const now = performance.now();
      if (existing && now - existing.lastBuildTs < RESIZE_THROTTLE_MS) {
        if (existing.width !== w || existing.height !== h) {
          updateFilterGeometry(existing.lens, w, h);
          existing.width = w;
          existing.height = h;
        }
        updateFilterScale(existing.lens, bezel, edgeTarget, dispersion);
        if (!existing.throttleTimer) {
          existing.throttleTimer = window.setTimeout(() => {
            existing.throttleTimer = 0;
            scheduleTargets([el]);
          }, RESIZE_THROTTLE_MS);
        }
        return;
      }

      if (existing && (existing.width !== w || existing.height !== h)) {
        updateFilterGeometry(existing.lens, w, h);
        existing.width = w;
        existing.height = h;
        updateFilterScale(existing.lens, bezel, edgeTarget, dispersion);
      }

      const gen = bumpGen(el);
      let tileSet;
      try {
        tileSet = await getNineSliceTileUrls(radius, bezel, exp, POWER_CURVE);
      } catch {
        return;
      }
      if (destroyed || elementGen.get(el) !== gen) return;

      const allowFloatingNow = resolveOverlayMode() === 'liquid';
      if (!isTopLevelGlassElement(el, allowFloatingNow)) {
        const cur = tracked.get(el);
        if (cur) removeLensForElement(el, cur);
        return;
      }

      const curW = Math.round(el.offsetWidth);
      const curH = Math.round(el.offsetHeight);
      if (curW < MIN_ELEMENT_DIM || curH < MIN_ELEMENT_DIM) {
        const cur = tracked.get(el);
        if (cur) removeLensForElement(el, cur);
        return;
      }

      const nextLens = buildStandaloneLens(curW, curH, tileSet, isCapsule, useChromatic);
      liveLenses.add(nextLens);
      updateFilterScale(nextLens, bezel, edgeTarget, dispersion);

      const prevState = tracked.get(el);
      const prevLens = prevState?.lens || null;
      if (prevState?.throttleTimer) {
        window.clearTimeout(prevState.throttleTimer);
      }
      tracked.set(el, {
        lens: nextLens,
        key,
        width: curW,
        height: curH,
        lastBuildTs: performance.now(),
        throttleTimer: 0,
      });
      el.style.setProperty(LENS_PROPERTY, `url(#${nextLens.id})`);

      if (prevLens) {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            destroyLens(prevLens);
          });
        });
      }
    };

    const ro =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver((entries) => {
            const els = [];
            for (let i = 0; i < entries.length; i += 1) {
              if (entries[i]?.target) els.push(entries[i].target);
            }
            if (els.length > 0) scheduleTargets(els);
          })
        : null;

    const flushSync = () => {
      rafId = 0;
      if (destroyed) return;

      if (syncAllPending) {
        syncAllPending = false;
        pendingTargets.clear();

        const allowFloating = resolveOverlayMode() === 'liquid';
        const querySelector = allowFloating
          ? `${TOP_LEVEL_SELECTOR}, ${FLOATING_OVERLAY_SELECTOR}`
          : TOP_LEVEL_SELECTOR;

        const candidates = document.querySelectorAll(querySelector);
        const activeSet = new Set();
        for (let i = 0; i < candidates.length; i += 1) {
          const el = candidates[i];
          if (!isTopLevelGlassElement(el, allowFloating)) continue;
          activeSet.add(el);
          if (!tracked.has(el) && ro) {
            ro.observe(el);
          }
          syncElement(el);
        }

        for (const [el, state] of Array.from(tracked.entries())) {
          if (!activeSet.has(el)) {
            if (ro) ro.unobserve(el);
            removeLensForElement(el, state);
          }
        }
        return;
      }

      const targets = Array.from(pendingTargets);
      pendingTargets.clear();
      for (let i = 0; i < targets.length; i += 1) {
        syncElement(targets[i]);
      }
    };

    let fullSyncDebounceTimer = 0;
    function scheduleFullSync() {
      if (destroyed) return;
      syncAllPending = true;
      if (fullSyncDebounceTimer) return;
      fullSyncDebounceTimer = window.setTimeout(() => {
        fullSyncDebounceTimer = 0;
        if (!destroyed && !rafId) {
          rafId = window.requestAnimationFrame(flushSync);
        }
      }, 90);
    }

    function scheduleTargets(els) {
      if (destroyed) return;
      for (let i = 0; i < els.length; i += 1) {
        pendingTargets.add(els[i]);
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(flushSync);
      }
    }

    let observedPageStage = null;
    const pageStageMo =
      typeof MutationObserver === 'function'
        ? new MutationObserver((mutations) => {
            for (let i = 0; i < mutations.length; i += 1) {
              const t = mutations[i].target;
              if (t?.classList?.contains('af-page-layer') || t?.classList?.contains('af-page-stage')) {
                scheduleFullSync();
                return;
              }
            }
          })
        : null;

    const bindPageStageObserver = () => {
      if (!pageStageMo) return;
      const stage = document.querySelector('.af-page-stage');
      if (stage === observedPageStage) return;
      pageStageMo.disconnect();
      observedPageStage = stage;
      if (stage) {
        pageStageMo.observe(stage, {
          subtree: true,
          attributes: true,
          attributeFilter: ['class'],
        });
      }
    };
    bindPageStageObserver();

    const nodeAffectsGlass = (node) => {
      if (!node || node.nodeType !== 1) return false;
      if (isLensHostNode(node)) return false;
      if (node.matches?.(BODY_MO_RELEVANT_SELECTOR)) return true;
      return Boolean(node.querySelector?.(BODY_MO_RELEVANT_SELECTOR));
    };

    const bodyMo =
      typeof MutationObserver === 'function'
        ? new MutationObserver((mutations) => {
            let shouldSync = false;
            for (let i = 0; i < mutations.length; i += 1) {
              const m = mutations[i];
              if (isLensHostNode(m.target)) continue;
              for (let j = 0; j < m.addedNodes.length; j += 1) {
                if (nodeAffectsGlass(m.addedNodes[j])) {
                  shouldSync = true;
                  break;
                }
              }
              if (shouldSync) break;
              for (let j = 0; j < m.removedNodes.length; j += 1) {
                if (nodeAffectsGlass(m.removedNodes[j])) {
                  shouldSync = true;
                  break;
                }
              }
              if (shouldSync) break;
            }
            if (shouldSync) {
              bindPageStageObserver();
              scheduleFullSync();
            }
          })
        : null;
    if (bodyMo && document.body) {
      bodyMo.observe(document.body, { childList: true, subtree: true });
    }

    const rootMo =
      typeof MutationObserver === 'function' && document.documentElement
        ? new MutationObserver(() => {
            scheduleFullSync();
          })
        : null;
    if (rootMo && document.documentElement) {
      rootMo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-radius-preset', 'data-glass-optics', 'data-glass-overlay', 'data-theme', 'data-theme-style', 'data-style-preset'],
      });
    }

    window.addEventListener('resize', scheduleFullSync);
    scheduleFullSync();

    return () => {
      destroyed = true;
      clearWebglAttribute();
      if (fullSyncDebounceTimer) {
        window.clearTimeout(fullSyncDebounceTimer);
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      if (ro) ro.disconnect();
      if (pageStageMo) pageStageMo.disconnect();
      if (bodyMo) bodyMo.disconnect();
      if (rootMo) rootMo.disconnect();
      window.removeEventListener('resize', scheduleFullSync);

      for (const [el, state] of Array.from(tracked.entries())) {
        removeLensForElement(el, state);
      }
      for (const lens of Array.from(liveLenses)) {
        destroyLens(lens);
      }
    };
  }, [isEnabled, isLg3, isCrystal, radiusPreset, themeOverlayMode]);

  return null;
}

export default LiquidGlassWebglOverlay;
