import {
  ALLOWED_GLASS_OVERLAY_MODES,
  ALLOWED_NAV_POSITIONS,
  BASE_THEME_MANIFEST,
  SYSTEM_FONT_PREFIX,
  extractSystemFontFamily,
  sanitizeCssColor,
  sanitizeThemeCustomCss,
  validateAndNormalizeTheme,
} from './themeSchema.js';
import { FONT_STACKS } from './defaultThemes.js';

function isAllowedBlobUrl(trimmed) {
  if (!/^blob:/i.test(trimmed)) return false;
  const inner = trimmed.slice(5);
  if (!inner || /[\s"'()\\;]/.test(inner)) return false;

  const hasWindowOrigin =
    typeof window !== 'undefined' &&
    window.location &&
    typeof window.location.origin === 'string' &&
    window.location.origin.length > 0;

  const isBlobNull = /^null\/[a-z0-9._-]+$/i.test(inner);

  if (hasWindowOrigin) {
    const pageOrigin = window.location.origin;
    if (pageOrigin === 'null' || window.location.protocol === 'file:') {
      if (isBlobNull) return true;
      try {
        const parsed = new URL(inner);
        return parsed.protocol === 'file:' && /^file:\/\/\//i.test(inner);
      } catch {
        return false;
      }
    }
    try {
      const parsed = new URL(inner);
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.origin === pageOrigin;
    } catch {
      return false;
    }
  }

  // Non-browser (Node unit test) fallback: allow local/file/null blob origins, reject third-party hosts
  if (isBlobNull) return true;
  try {
    const parsed = new URL(inner);
    if (parsed.protocol === 'file:' && /^file:\/\/\//i.test(inner)) {
      return true;
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      const host = parsed.hostname.toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    }
    return false;
  } catch {
    return false;
  }
}

export function safeCssUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return 'none';
  if (/[\u0000-\u001F\u007F]/.test(rawUrl)) return 'none';
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'none';

  // GAP-7: Strict MIME subtype boundary — data:image/pnghtml,... must NOT pass
  if (/^data:image\/(?:png|jpeg|webp|avif|svg\+xml)(?:[;,])/i.test(trimmed)) {
    // Valid data: URL with correct MIME boundary
  } else if (/^blob:/i.test(trimmed)) {
    // GAP-7: Enforce same-origin / local-origin validation on blob: URLs
    if (!isAllowedBlobUrl(trimmed)) {
      return 'none';
    }
  } else {
    return 'none';
  }

  const escaped = trimmed.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `url("${escaped}")`;
}

function hslToRgb(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(100, Math.max(0, s)) / 100;
  const light = Math.min(100, Math.max(0, l)) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function parseCssColorToRgba(cssColor) {
  if (typeof cssColor !== 'string') return null;
  const s = cssColor.trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      return [r, g, b, a];
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return [r, g, b, a];
    }
    return null;
  }
  const rgbMatch = s.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i
  );
  if (rgbMatch) {
    return [
      Number(rgbMatch[1]),
      Number(rgbMatch[2]),
      Number(rgbMatch[3]),
      rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1,
    ];
  }
  const hslMatch = s.match(
    /^hsla?\(\s*(\d+)(?:deg)?\s*,\s*(\d+)%\s*,\s*(\d+)%(?:\s*,\s*([0-9.]+))?\s*\)$/i
  );
  if (hslMatch) {
    const [r, g, b] = hslToRgb(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
    return [r, g, b, hslMatch[4] !== undefined ? Number(hslMatch[4]) : 1];
  }
  return null;
}

function relativeLuminance(r, g, b) {
  const linearize = (v) => {
    const c = Math.min(255, Math.max(0, v)) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function computeAccessibleAccentText(cssColor, backdropIsDark = false) {
  const parsed = parseCssColorToRgba(cssColor);
  if (!parsed) return '#FFFFFF';
  const [rawR, rawG, rawB, rawA] = parsed;
  const alpha = Number.isFinite(rawA) ? Math.min(1, Math.max(0, rawA)) : 1;
  const bg = backdropIsDark ? [28, 28, 31] : [255, 255, 255];
  const r = rawR * alpha + bg[0] * (1 - alpha);
  const g = rawG * alpha + bg[1] * (1 - alpha);
  const b = rawB * alpha + bg[2] * (1 - alpha);

  const lum = relativeLuminance(r, g, b);
  const darkTextLum = relativeLuminance(17, 24, 39); // #111827
  const whiteTextLum = 1.0; // #FFFFFF
  const contrastWhite = (whiteTextLum + 0.05) / (lum + 0.05);
  const contrastDark = (Math.max(lum, darkTextLum) + 0.05) / (Math.min(lum, darkTextLum) + 0.05);
  return contrastDark > contrastWhite ? '#111827' : '#FFFFFF';
}

const RADIUS_SCALE_MAP = {
  apple: {
    modal: '28px',
    window: '16px',
    panel: '22px',
    card: '18px',
    subcard: '16px',
    control: '12px',
    controlInner: '8px',
    btn: '12px',
    input: '12px',
    stage: '18px',
    keycap: '10px',
    pill: '9999px',
  },
  sharp: {
    modal: '8px',
    window: '8px',
    panel: '6px',
    card: '6px',
    subcard: '4px',
    control: '4px',
    controlInner: '3px',
    btn: '6px',
    input: '6px',
    stage: '6px',
    keycap: '4px',
    pill: '9999px',
  },
  pill: {
    modal: '32px',
    window: '20px',
    panel: '26px',
    card: '24px',
    subcard: '20px',
    control: '16px',
    controlInner: '12px',
    btn: '999px',
    input: '999px',
    stage: '24px',
    keycap: '14px',
    pill: '9999px',
  },
};

const COMPACT_RADIUS_OVERRIDE = {
  modal: '20px',
  window: '12px',
  panel: '16px',
  card: '14px',
  subcard: '10px',
  control: '8px',
  controlInner: '4px',
  btn: '8px',
  input: '8px',
  stage: '12px',
  keycap: '6px',
  pill: '9999px',
};

const LG3_INLINE_VAR_KEYS = [
  '--lg3-r-shell',
  '--lg3-r-modal',
  '--lg3-r-card',
  '--lg3-r-input',
  '--lg3-r-control',
  '--lg3-r-item',
  '--lg3-r-full',
  '--lg3-ctrl-xs',
  '--lg3-ctrl-sm',
  '--lg3-ctrl-md',
  '--lg3-ctrl-lg',
  '--lg3-accent-blue',
  '--lg3-accent-emerald',
  '--lg3-accent-emerald-glass-tint',
  '--lg3-accent-emerald-solid',
  '--lg3-accent-amber',
  '--lg3-accent-violet',
  '--lg3-accent-cyan',
  '--lg3-accent-coral',
  '--lg3-dot-neutral',
  '--lg3-inset-bg',
  '--lg3-inset-bg-reduced',
  '--lg3-input-bg',
  '--lg3-status-pill-bg',
  '--lg3-segment-track-bg',
  '--lg3-hairline',
  '--lg3-card-border',
  '--lg3-focus-ring',
  '--lg3-high-contrast-stroke',
  '--lg3-scrim-top',
  '--lg3-scrim-bottom',
  '--lg3-ink-primary',
  '--lg3-ink-secondary',
  '--lg3-ink-tertiary',
  '--lg3-on-primary-btn',
  '--lg3-on-primary-btn-disabled',
  '--lg3-glass-text-shadow',
  '--lg3-group-spacing',
];

const MINIMAL_OPTICS_INLINE_VAR_KEYS = [
  '--mo-surface-l0',
  '--mo-surface-l1',
  '--mo-surface-l2',
  '--mo-surface-l2-soft',
  '--mo-card-shadow',
  '--mo-card-shadow-hover',
  '--mo-capsule-shadow',
  '--mo-capsule-backdrop',
  '--mo-capsule-bg',
  '--mo-tab-inactive-bg',
  '--mo-tab-inactive-hover-bg',
  '--mo-tab-inactive-shadow',
  '--mo-frosted-backdrop',
  '--mo-frosted-bg',
  '--mo-solid-gradient',
  '--mo-inset-border',
];

const LG2_INLINE_VAR_KEYS = [
  '--af-lg2-panel-bg',
  '--af-lg2-card-bg',
  '--af-lg2-subcard-bg',
  '--af-lg2-capsule-bg',
  '--af-lg2-tab-inactive-bg',
  '--af-lg2-tab-inactive-hover-bg',
];

const MINIMAL_OPTICS_SCOPED_CSS = `
/* 极简光学 · 高性能模式：顶栏胶囊、侧栏与一级卡片启用微磨砂玻璃 + 顶亮底深轻渐变 + 轻柔阴影托底，零双层边框 */
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-lg-panel,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) [data-glass="panel"],
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-modal-card,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-select-dropdown,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .home-device-card,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .sidebar,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .panel-operation:not(.panel-keyboard--dark),
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .panel-keyboard-stage:not(.panel-keyboard--dark),
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-card,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-lg-card {
  background: var(--mo-frosted-bg, var(--mo-surface-l1, var(--surface-card))) !important;
  -webkit-backdrop-filter: var(--mo-frosted-backdrop, none) !important;
  backdrop-filter: var(--mo-frosted-backdrop, none) !important;
  box-shadow: var(--mo-card-shadow, var(--comp-card-shadow)) !important;
}
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) :is(.af-lg-panel, [data-glass="panel"], .af-modal-card, .af-select-dropdown, .home-device-card, .sidebar, .panel-operation:not(.panel-keyboard--dark), .panel-keyboard-stage:not(.panel-keyboard--dark), .af-card, .af-lg-card):not([data-card-selected="true"]):not(.af-tooltip-surface):not(.af-lg-popover) {
  border-color: transparent !important;
  border-width: 0 !important;
}
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) :is(.home-device-card, .af-lg-interactive):hover {
  box-shadow: var(--mo-card-shadow-hover, var(--mo-card-shadow, var(--comp-card-shadow))) !important;
}
/* 嵌套防重绘红线与内嵌子层：已模糊容器内部零二次 backdrop-filter（悬浮浮层 .af-tooltip-surface / .af-lg-popover 例外，保留独立磨砂与阴影层级） */
html[data-theme-style="minimal-optics"] :is(.sidebar, .panel-operation, .panel-keyboard-stage, .af-lg-panel, .af-modal-card, .home-device-card, .af-card, .af-lg-card) :is(.af-card, .af-lg-panel, .af-lg-card, .af-lg-subcard, [data-glass="subcard"], .af-lg-inset, .af-segmented-capsule):not([data-card-selected="true"]):not(.af-tooltip-surface):not(.af-lg-popover) {
  background: var(--mo-surface-l2-soft, var(--mo-surface-l2, var(--surface-elevated))) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  border: 1px solid var(--mo-inset-border, var(--border-hairline)) !important;
  box-shadow: none !important;
}
/* 极简光学 · 简洁模式：完全关闭毛玻璃模糊与外阴影，纯净微渐变实色零 GPU 模糊开销 */
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-lg-panel,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] [data-glass="panel"],
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-card,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-lg-card,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-modal-card,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-select-dropdown,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .home-device-card,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .sidebar,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .panel-operation:not(.panel-keyboard--dark),
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .panel-keyboard-stage:not(.panel-keyboard--dark) {
  background: var(--mo-solid-gradient, var(--mo-surface-l1, var(--surface-card))) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  border: 1px solid var(--mo-inset-border, var(--border-hairline)) !important;
  box-shadow: none !important;
}
html[data-theme-style="minimal-optics"] .af-lg-subcard:not(.af-card),
html[data-theme-style="minimal-optics"] [data-glass="subcard"]:not(.af-card),
html[data-theme-style="minimal-optics"] .af-lg-inset,
html[data-theme-style="minimal-optics"] .af-segmented-capsule {
  background: var(--mo-surface-l2-soft, var(--mo-surface-l2, var(--surface-elevated))) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  border: 1px solid var(--mo-inset-border, var(--border-hairline)) !important;
  box-shadow: none !important;
}
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-lg-capsule,
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) [data-glass="capsule"] {
  background: var(--mo-capsule-bg, var(--surface-card)) !important;
  -webkit-backdrop-filter: var(--mo-capsule-backdrop, none) !important;
  backdrop-filter: var(--mo-capsule-backdrop, none) !important;
  border: 0 !important;
  box-shadow: var(--mo-capsule-shadow, var(--mo-card-shadow, var(--comp-card-shadow))) !important;
}
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-topbar-tab {
  background: var(--mo-tab-inactive-bg, var(--surface-elevated)) !important;
  -webkit-backdrop-filter: var(--mo-capsule-backdrop, none) !important;
  backdrop-filter: var(--mo-capsule-backdrop, none) !important;
  border: 0 !important;
  box-shadow: var(--mo-tab-inactive-shadow, var(--mo-capsule-shadow)) !important;
}
html[data-theme-style="minimal-optics"]:not([data-performance-mode="concise"]) .af-topbar-tab:hover {
  background: var(--mo-tab-inactive-hover-bg, var(--mo-capsule-bg)) !important;
}
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-lg-capsule,
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] [data-glass="capsule"] {
  background: var(--mo-surface-l1, var(--surface-card)) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  border: 1px solid var(--mo-inset-border, var(--border-hairline)) !important;
  box-shadow: none !important;
}
html[data-theme-style="minimal-optics"][data-performance-mode="concise"] .af-topbar-tab {
  background: var(--mo-surface-l2, var(--surface-elevated)) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  border: 1px solid var(--mo-inset-border, var(--border-hairline)) !important;
  box-shadow: none !important;
}
html[data-theme-style="minimal-optics"] .af-lg-capsule::before,
html[data-theme-style="minimal-optics"] .af-lg-capsule::after,
html[data-theme-style="minimal-optics"] .af-lg-card::before,
html[data-theme-style="minimal-optics"] .af-lg-card::after,
html[data-theme-style="minimal-optics"] .af-lg-panel::after,
html[data-theme-style="minimal-optics"] .af-squircle::after,
html[data-theme-style="minimal-optics"] .af-squircle-shadow-host::before {
  display: none !important;
}
html[data-theme-style="minimal-optics"] .af-squircle {
  --squircle-rim-color: transparent;
}
html[data-theme-style="minimal-optics"]:not([data-comp-tabs-variant="underline"]) .af-segmented-pill {
  background: var(--mo-surface-l1, var(--surface-card)) !important;
  border: 1px solid var(--border-hairline) !important;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05) !important;
}
html[data-theme="dark"][data-theme-style="minimal-optics"]:not([data-comp-tabs-variant="underline"]) .af-segmented-pill {
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35) !important;
}
/* 极简光学侧边栏选中态：白底卡片上使用清晰的冷灰墨层次反差，深色下使用高亮雾灰 */
html[data-theme-style="minimal-optics"] .af-liquid-pill,
html[data-theme-style="minimal-optics"] .nav-item.active:not(.sidebar-scroll:has(.af-liquid-pill) .nav-item.active) {
  background: rgba(15, 23, 42, 0.085) !important;
  border: 1px solid rgba(15, 23, 42, 0.11) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 1px 2px rgba(15, 23, 42, 0.05) !important;
}
html[data-theme-style="minimal-optics"] .sidebar .af-sidebar-item:hover:not([data-active="true"]),
html[data-theme-style="minimal-optics"] .sidebar .nav-item:hover:not(.active) {
  background: rgba(15, 23, 42, 0.045) !important;
}
html[data-theme="dark"][data-theme-style="minimal-optics"] .af-liquid-pill,
html[data-theme="dark"][data-theme-style="minimal-optics"] .nav-item.active:not(.sidebar-scroll:has(.af-liquid-pill) .nav-item.active) {
  background: rgba(255, 255, 255, 0.13) !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 2px 6px rgba(0, 0, 0, 0.32) !important;
}
html[data-theme="dark"][data-theme-style="minimal-optics"] .sidebar .af-sidebar-item:hover:not([data-active="true"]),
html[data-theme="dark"][data-theme-style="minimal-optics"] .sidebar .nav-item:hover:not(.active) {
  background: rgba(255, 255, 255, 0.06) !important;
}
`.trim();

const LG3_RADIUS_OVERRIDE = {
  modal: '22px',
  window: '24px',
  panel: '24px',
  card: '14px',
  subcard: '14px',
  control: '10px',
  controlInner: '8px',
  btn: '14px',
  input: '12px',
  stage: '22px',
  keycap: '8px',
  pill: '9999px',
};

function resolveFontStack(fontId, fallbackKey = 'noto-sans') {
  if (typeof fontId === 'string' && fontId.startsWith(SYSTEM_FONT_PREFIX)) {
    const family = extractSystemFontFamily(fontId);
    if (family) {
      const escaped = family.replace(/["\\]/g, '');
      return `"${escaped}", ${FONT_STACKS[fallbackKey] || FONT_STACKS['noto-sans']}`;
    }
  }
  return FONT_STACKS[fontId] || FONT_STACKS[fallbackKey];
}

function resolveButtonTokens(comp, palette, radii, isDark) {
  const radius =
    comp.button.radiusMode === 'pill'
      ? radii.pill
      : comp.button.radiusMode === 'sharp'
      ? '6px'
      : radii.btn;

  if (comp.button.variant === 'soft') {
    return {
      radius,
      bg: `color-mix(in srgb, ${palette.accent} ${isDark ? '20%' : '12%'}, transparent)`,
      text: palette.accent,
      border: `color-mix(in srgb, ${palette.accent} 26%, transparent)`,
    };
  }
  if (comp.button.variant === 'outline') {
    return {
      radius,
      bg: 'transparent',
      text: palette.accent,
      border: `color-mix(in srgb, ${palette.accent} 52%, ${palette.borderHairline})`,
    };
  }
  return {
    radius,
    bg: palette.accent,
    text: palette.accentText,
    border: 'transparent',
  };
}

function resolveCardTokens(comp, style, palette, radii, isConcise, hasWallpaper, isDark, glassOptics = 'balanced') {
  const borderWidth = comp.card.borderStyle === 'none' || style.borderStyle === 'none' ? 0 : style.borderWidth;
  const borderColor =
    borderWidth === 0
      ? 'transparent'
      : comp.card.borderStyle === 'solid' || style.borderStyle === 'solid'
      ? palette.textMuted
      : palette.borderHairline;

  const isGlassStyle =
    style.preset === 'apple-glass' ||
    style.preset === 'liquid-glass-2' ||
    style.preset === 'liquid-glass-3';
  const shouldGlass = !isConcise && comp.card.elevation === 'glass' && isGlassStyle;
  const isCrystal = glassOptics === 'crystal';
  const alpha = shouldGlass
    ? isCrystal
      ? hasWallpaper
        ? Math.min(0.34, Math.max(0.24, style.glassOpacity * 0.48))
        : Math.min(0.42, Math.max(0.30, style.glassOpacity * 0.56))
      : hasWallpaper
      ? Math.min(0.48, Math.max(0.36, style.glassOpacity * 0.7))
      : Math.min(0.58, Math.max(0.44, style.glassOpacity * 0.76))
    : 1;
  const cardBg = shouldGlass
    ? `color-mix(in srgb, ${palette.surfaceCard} ${Math.round(alpha * 100)}%, transparent)`
    : palette.surfaceCard;

  const shadow =
    isConcise || comp.card.elevation === 'flat'
      ? 'none'
      : style.preset === 'minimal-optics'
      ? isDark
        ? '0 0 0 1px rgba(255, 255, 255, 0.105), 0 3px 8px -1px rgba(0, 0, 0, 0.52), 0 14px 32px -10px rgba(0, 0, 0, 0.60), 0 18px 36px -14px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.11), inset 0 -1px 0 rgba(0, 0, 0, 0.36)'
        : '0 0 0 1px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.085), 0 10px 26px -10px rgba(15, 23, 42, 0.12), 0 15px 30px -12px rgba(15, 23, 42, 0.11), inset 0 1px 0 rgba(255, 255, 255, 0.94), inset 0 -1px 0 rgba(15, 23, 42, 0.05)'
      : isDark
      ? '0 0 0 1px rgba(255, 255, 255, 0.075), 0 8px 24px -10px rgba(0, 0, 0, 0.48)'
      : '0 0 0 1px rgba(15, 23, 42, 0.065), 0 4px 16px -6px rgba(15, 23, 42, 0.10)';

  return {
    radius: radii.card,
    bg: cardBg,
    border: `${borderWidth}px solid ${borderColor}`,
    shadow,
  };
}

function resolvePanelTokens(comp, style, palette, radii, isConcise, hasWallpaper, glassOptics = 'balanced') {
  const isGlassStyle =
    style.preset === 'apple-glass' ||
    style.preset === 'liquid-glass-2' ||
    style.preset === 'liquid-glass-3';
  const shouldGlass = !isConcise && comp.panel.variant === 'glass' && isGlassStyle;
  const isCrystal = glassOptics === 'crystal';
  const alpha = shouldGlass
    ? isCrystal
      ? hasWallpaper
        ? Math.min(0.34, Math.max(0.24, style.glassOpacity * 0.48))
        : Math.min(0.42, Math.max(0.30, style.glassOpacity * 0.56))
      : hasWallpaper
      ? Math.min(0.48, Math.max(0.36, style.glassOpacity * 0.7))
      : Math.min(0.58, Math.max(0.44, style.glassOpacity * 0.76))
    : 1;
  const bg = shouldGlass
    ? `color-mix(in srgb, ${palette.surfaceCard} ${Math.round(alpha * 100)}%, transparent)`
    : palette.surfaceCard;

  const border =
    comp.panel.variant === 'bordered'
      ? `1px solid ${palette.borderHairline}`
      : style.borderStyle === 'none'
      ? '0px solid transparent'
      : `${style.borderWidth}px solid ${palette.borderHairline}`;

  return {
    radius: radii.panel,
    bg,
    border,
  };
}

function resolveSidebarTokens(comp, palette, radii, isDark) {
  if (comp.sidebar.activeIndicator === 'left-bar') {
    return {
      radius: radii.control,
      activeBg: `color-mix(in srgb, ${palette.accent} ${isDark ? '14%' : '10%'}, transparent)`,
      activeText: palette.textPrimary,
    };
  }
  if (comp.sidebar.activeIndicator === 'soft-pill') {
    return {
      radius: radii.pill,
      activeBg: `color-mix(in srgb, ${palette.accent} ${isDark ? '18%' : '12%'}, transparent)`,
      activeText: palette.accent,
    };
  }
  return {
    radius: 'var(--radius-in-panel-12, 10px)',
    activeBg: isDark ? 'rgba(255, 255, 255, 0.09)' : palette.surfaceCard,
    activeText: palette.textPrimary,
  };
}

function resolveKeycapTokens(comp, radii, isDark) {
  if (comp.keycap.style === 'mechanical-bevel') {
    return {
      radius: radii.keycap,
      shadow: isDark
        ? '0 3px 0 0 #090A0D, 0 4px 10px -2px rgba(0, 0, 0, 0.6)'
        : '0 3px 0 0 rgba(26, 28, 31, 0.22), 0 3px 6px -2px rgba(15, 23, 42, 0.14)',
    };
  }
  if (comp.keycap.style === 'flat') {
    return {
      radius: radii.keycap,
      shadow: 'none',
    };
  }
  return {
    radius: radii.keycap,
    shadow: isDark ? '0 1px 0 0 rgba(0, 0, 0, 0.45)' : '0 1px 2px rgba(15, 23, 42, 0.08)',
  };
}

const NEUTRAL_TEXT_SET = new Set([
  '#0F172A', '#111827', '#1E293B', '#090D16', '#020617', '#1A1C1F',
  '#F8FAFC', '#F1F5F9', '#FFFFFF', '#E2E8F0', '#EDEDEF',
]);

function resolveTextContrastTokens(palette, isDark, textContrast) {
  const mode = textContrast === 'standard' || textContrast === 'high' ? textContrast : 'enhanced';
  const targets = isDark
    ? {
        standard: { primary: '#F8FAFC', secondary: '#CBD5E1', tertiary: '#94A3B8', muted: '#7E8FA6' },
        enhanced: { primary: '#FFFFFF', secondary: '#E2E8F0', tertiary: '#CBD5E1', muted: '#94A3B8' },
        high: { primary: '#FFFFFF', secondary: '#F1F5F9', tertiary: '#E2E8F0', muted: '#CBD5E1' },
      }[mode]
    : {
        standard: { primary: '#0F172A', secondary: '#334155', tertiary: '#475569', muted: '#64748B' },
        enhanced: { primary: '#090D16', secondary: '#1E293B', tertiary: '#334155', muted: '#475569' },
        high: { primary: '#020617', secondary: '#0F172A', tertiary: '#1E293B', muted: '#334155' },
      }[mode];

  const rawPrimary = String(palette?.textPrimary || '').trim().toUpperCase();
  if (!rawPrimary || NEUTRAL_TEXT_SET.has(rawPrimary)) {
    return targets;
  }

  // Preserve warm/tinted theme hue while deepening contrast across levels
  const mixPct = mode === 'high' ? 58 : mode === 'enhanced' ? 32 : 0;
  if (mixPct === 0) {
    return {
      primary: palette.textPrimary,
      secondary: palette.textSecondary,
      tertiary: palette.textMuted,
      muted: palette.textMuted,
    };
  }
  const anchor = isDark ? '#FFFFFF' : '#020617';
  return {
    primary: `color-mix(in srgb, ${palette.textPrimary} ${100 - mixPct}%, ${anchor})`,
    secondary: `color-mix(in srgb, ${palette.textSecondary} ${100 - mixPct}%, ${anchor})`,
    tertiary: `color-mix(in srgb, ${palette.textMuted} ${100 - mixPct}%, ${palette.textSecondary})`,
    muted: `color-mix(in srgb, ${palette.textMuted} ${100 - mixPct}%, ${palette.textSecondary})`,
  };
}

export function computeThemeTokens(rawManifest, options = {}) {
  const { manifest } = validateAndNormalizeTheme(rawManifest || BASE_THEME_MANIFEST, BASE_THEME_MANIFEST);
  const resolvedColorMode = options.resolvedColorMode === 'dark' ? 'dark' : 'light';
  const isDark = resolvedColorMode === 'dark';
  const performanceMode = options.performanceMode === 'concise' ? 'concise' : 'high';
  const isConcise = performanceMode === 'concise';
  const wallpaper = options.wallpaper || null;
  const isTransitioning = Boolean(options.isTransitioning) && !isConcise;

  const palette = isDark ? manifest.palette.dark : manifest.palette.light;
  const style = manifest.style;
  const comp = manifest.components;

  const baseRadii =
    style.preset === 'compact-pro' && style.radiusScale === 'apple'
      ? COMPACT_RADIUS_OVERRIDE
      : style.preset === 'liquid-glass-3' && style.radiusScale === 'apple'
      ? LG3_RADIUS_OVERRIDE
      : RADIUS_SCALE_MAP[style.radiusScale] || RADIUS_SCALE_MAP.apple;

  const isSolidWallpaper = wallpaper?.engine === 'solid';
  const solidCanvasColor = isSolidWallpaper
    ? sanitizeCssColor(wallpaper?.color || wallpaper?.bgHex, null)
    : null;
  const effectiveSurfaceCanvas = solidCanvasColor || palette.surfaceCanvas;

  const wallpaperUrl = isSolidWallpaper ? null : wallpaper?.objectUrl || wallpaper?.url || null;
  const hasWallpaper = Boolean(wallpaperUrl);
  const rawWallpaperBlur = Number.isFinite(Number(wallpaper?.blurPx)) ? Number(wallpaper.blurPx) : 0;
  const rawWallpaperBrightness = Number.isFinite(Number(wallpaper?.brightnessPct))
    ? Number(wallpaper.brightnessPct)
    : 100;

  const glassOptics = manifest.surfaces?.glassOptics === 'crystal' ? 'crystal' : 'balanced';
  const isCrystal = glassOptics === 'crystal';
  const isMinimalOptics = style.preset === 'minimal-optics';
  const isLiquidGlass2 = style.preset === 'liquid-glass-2';
  const isLiquidGlass3 = false;
  const isLiquidGlass = isLiquidGlass2;
  const isGlassStyle = style.preset === 'apple-glass' || isLiquidGlass;
  const rawGlassBlur = Number.isFinite(Number(style.glassBlur)) ? Number(style.glassBlur) : 12;
  const moFrostedBlur = isConcise ? 0 : Math.max(0, Math.min(32, rawGlassBlur));
  const moCapsuleBlur = isConcise
    ? 0
    : moFrostedBlur <= 0
    ? 0
    : Math.max(1, Math.min(28, Math.round(moFrostedBlur * 0.9)));
  const moRawOpacity = Number.isFinite(Number(style.glassOpacity))
    ? Math.min(1, Math.max(0.35, Number(style.glassOpacity)))
    : 0.80;
  const moTopPct = Math.round(Math.min(100, moRawOpacity * 100 + (moRawOpacity < 0.96 ? 4 : 0)));
  const moBotPct = Math.round(Math.max(30, moRawOpacity * 100 - (moRawOpacity < 0.98 ? 4 : 0)));
  const moCapPct = Math.round(Math.min(100, moRawOpacity * 100 + 2));
  const moSaturatePct = 118 + Math.round(moFrostedBlur * 1.3);
  const moFrostedBackdrop =
    isConcise || moFrostedBlur <= 0 ? 'none' : `blur(${moFrostedBlur}px) saturate(${moSaturatePct}%)`;
  const moCapsuleBackdrop =
    isConcise || moCapsuleBlur <= 0 ? 'none' : `blur(${moCapsuleBlur}px) saturate(${moSaturatePct}%)`;
  const moFrostedBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 90%, #FFFFFF) ${moTopPct}%, transparent) 0%, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 82%, #000000) ${moBotPct}%, transparent) 100%)`
    : `linear-gradient(180deg, color-mix(in srgb, ${palette.surfaceCard} ${moTopPct}%, transparent) 0%, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 84%, #CBD5E1) ${moBotPct}%, transparent) 100%)`;
  const moSolidGradient = isDark
    ? `linear-gradient(180deg, color-mix(in srgb, ${palette.surfaceCard} 92%, #FFFFFF) 0%, color-mix(in srgb, ${palette.surfaceCard} 86%, #000000) 100%)`
    : `linear-gradient(180deg, ${palette.surfaceCard} 0%, color-mix(in srgb, ${palette.surfaceCard} 88%, #CBD5E1) 100%)`;
  const moCapsuleBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 90%, #FFFFFF) ${moCapPct}%, transparent) 0%, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 82%, #000000) ${Math.max(35, moCapPct - 4)}%, transparent) 100%)`
    : `linear-gradient(180deg, color-mix(in srgb, ${palette.surfaceCard} ${Math.min(100, moCapPct + 4)}%, transparent) 0%, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 85%, #CBD5E1) ${Math.max(35, moCapPct - 4)}%, transparent) 100%)`;
  const moTabInactivePct = Math.round(Math.max(28, Math.min(82, moRawOpacity * 66)));
  const moTabInactiveHoverPct = Math.round(Math.max(40, Math.min(92, moTabInactivePct + 14)));
  const moTabInactiveBg = isConcise
    ? palette.surfaceElevated
    : isDark
    ? `linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceElevated} 92%, #FFFFFF) ${moTabInactivePct}%, transparent) 0%, color-mix(in srgb, ${palette.surfaceElevated} ${Math.max(22, moTabInactivePct - 6)}%, transparent) 100%)`
    : `linear-gradient(180deg, color-mix(in srgb, ${palette.surfaceCard} ${moTabInactivePct}%, transparent) 0%, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 86%, #CBD5E1) ${Math.max(22, moTabInactivePct - 6)}%, transparent) 100%)`;
  const moTabInactiveHoverBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `linear-gradient(180deg, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceElevated} 92%, #FFFFFF) ${moTabInactiveHoverPct}%, transparent) 0%, color-mix(in srgb, ${palette.surfaceElevated} ${Math.max(30, moTabInactiveHoverPct - 6)}%, transparent) 100%)`
    : `linear-gradient(180deg, color-mix(in srgb, ${palette.surfaceCard} ${moTabInactiveHoverPct}%, transparent) 0%, color-mix(in srgb, color-mix(in srgb, ${palette.surfaceCard} 86%, #CBD5E1) ${Math.max(30, moTabInactiveHoverPct - 6)}%, transparent) 100%)`;

  // Liquid Glass 2.0 responsive surface alpha (links style.glassOpacity 35%..100% live across panels/cards/capsules/tabs)
  const lg2OpacityRaw = Number.isFinite(Number(style.glassOpacity))
    ? Math.min(1, Math.max(0.35, Number(style.glassOpacity)))
    : 1.0;
  const lg2T = (lg2OpacityRaw - 0.35) / 0.65;
  const lerpAlpha = (lo, hi) => (lo + (hi - lo) * lg2T).toFixed(3);
  const lg2LightRgb = '255, 255, 255';
  const lg2DarkRgb = '24, 26, 34';
  const lg2PanelBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `rgba(${lg2DarkRgb}, ${isCrystal ? lerpAlpha(0.16, 0.46) : lerpAlpha(0.24, 0.66)})`
    : `rgba(${lg2LightRgb}, ${isCrystal ? lerpAlpha(0.10, 0.38) : lerpAlpha(0.16, 0.60)})`;
  const lg2CardBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `rgba(${lg2DarkRgb}, ${isCrystal ? lerpAlpha(0.14, 0.44) : lerpAlpha(0.22, 0.62)})`
    : `rgba(${lg2LightRgb}, ${isCrystal ? lerpAlpha(0.12, 0.42) : lerpAlpha(0.18, 0.64)})`;
  const lg2SubcardBg = isConcise
    ? palette.surfaceElevated
    : isDark
    ? `rgba(${lg2DarkRgb}, ${isCrystal ? lerpAlpha(0.12, 0.36) : lerpAlpha(0.18, 0.54)})`
    : `rgba(${lg2LightRgb}, ${isCrystal ? lerpAlpha(0.10, 0.36) : lerpAlpha(0.15, 0.56)})`;
  const lg2CapsuleBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `rgba(28, 31, 42, ${isCrystal ? lerpAlpha(0.20, 0.52) : lerpAlpha(0.28, 0.72)})`
    : `rgba(${lg2LightRgb}, ${isCrystal ? lerpAlpha(0.14, 0.46) : lerpAlpha(0.20, 0.70)})`;
  const lg2TabInactiveBg = isConcise
    ? palette.surfaceElevated
    : isDark
    ? `rgba(${lg2DarkRgb}, ${isCrystal ? lerpAlpha(0.12, 0.30) : lerpAlpha(0.16, 0.42)})`
    : `rgba(${lg2LightRgb}, ${isCrystal ? lerpAlpha(0.08, 0.26) : lerpAlpha(0.12, 0.42)})`;
  const lg2TabInactiveHoverBg = isConcise
    ? palette.surfaceCard
    : isDark
    ? `rgba(28, 31, 42, ${isCrystal ? lerpAlpha(0.18, 0.42) : lerpAlpha(0.24, 0.58)})`
    : `rgba(${lg2LightRgb}, ${isCrystal ? lerpAlpha(0.13, 0.38) : lerpAlpha(0.18, 0.56)})`;
  const effectiveGlassBlur = isConcise
    ? 0
    : isMinimalOptics
    ? moFrostedBlur
    : !isGlassStyle
    ? 0
    : style.glassBlur;
  const effectiveCapsuleBlur = isConcise
    ? 0
    : isMinimalOptics
    ? moCapsuleBlur
    : !isGlassStyle
    ? 0
    : effectiveGlassBlur <= 0
    ? 0
    : Math.max(1, Math.min(24, Math.round(effectiveGlassBlur * 0.78)));
  const effectiveGlassAlpha = isConcise
    ? 1
    : isGlassStyle
    ? isCrystal
      ? hasWallpaper
        ? Math.min(0.32, Math.max(0.22, style.glassOpacity * 0.44))
        : Math.min(0.40, Math.max(0.28, style.glassOpacity * 0.52))
      : hasWallpaper
      ? Math.min(0.46, Math.max(0.34, style.glassOpacity * 0.66))
      : Math.min(0.56, Math.max(0.42, style.glassOpacity * 0.74))
    : 1;
  const glassBackdrop =
    isConcise || !isGlassStyle
      ? 'none'
      : effectiveGlassBlur > 0
      ? isLiquidGlass
        ? `blur(${effectiveGlassBlur}px) saturate(${isCrystal ? 210 : 185}%) brightness(${isDark ? 1.06 : 1.04})`
        : `blur(${effectiveGlassBlur}px) saturate(${isCrystal ? 225 : 200}%)`
      : isLiquidGlass
      ? `blur(0px) saturate(${isCrystal ? 210 : 185}%) brightness(${isDark ? 1.06 : 1.04})`
      : 'none';

  const effectiveWallpaperBlur = isConcise ? 0 : Math.min(32, Math.max(0, rawWallpaperBlur));
  const effectiveWallpaperBrightness = Math.min(1.5, Math.max(0.3, rawWallpaperBrightness / 100));
  const windowAlpha = isConcise ? 1 : hasWallpaper ? Math.min(0.94, Math.max(0.48, style.glassOpacity)) : 1;

  const surfaceGlass = isConcise
    ? effectiveSurfaceCanvas
    : hasWallpaper
    ? `color-mix(in srgb, ${effectiveSurfaceCanvas} ${Math.round(windowAlpha * 100)}%, transparent)`
    : effectiveSurfaceCanvas;

  const surfaceGlassCard = isConcise
    ? palette.surfaceCard
    : `color-mix(in srgb, ${palette.surfaceCard} ${Math.round(effectiveGlassAlpha * 100)}%, transparent)`;

  const modalAlpha = isConcise
    ? 1
    : isGlassStyle
    ? isCrystal
      ? hasWallpaper
        ? Math.min(0.36, Math.max(0.26, style.glassOpacity * 0.48))
        : Math.min(0.44, Math.max(0.32, style.glassOpacity * 0.56))
      : hasWallpaper
      ? Math.min(0.48, Math.max(0.38, style.glassOpacity * 0.68))
      : Math.min(0.58, Math.max(0.46, style.glassOpacity * 0.76))
    : 1;
  const surfaceGlassModal =
    isConcise || !isGlassStyle
      ? palette.surfaceCard
      : `color-mix(in srgb, ${palette.surfaceCard} ${Math.round(modalAlpha * 100)}%, transparent)`;

  const surfaceGlassSubcard =
    isConcise || !isGlassStyle
      ? palette.surfaceElevated
      : isDark
      ? 'rgba(255, 255, 255, 0.055)'
      : `color-mix(in srgb, ${palette.surfaceElevated} ${hasWallpaper ? 38 : 58}%, transparent)`;

  const motionActive = !isConcise && manifest.motion.enabled;
  const motionDurations = motionActive
    ? {
        press: '90ms',
        fast: '160ms',
        base: '220ms',
        page: manifest.motion.pageTransition === 'none' ? '0ms' : '440ms',
        theme: '260ms',
        pageDistance: manifest.motion.pageTransition === 'slide-fade' ? '24px' : '0px',
      }
    : {
        press: '0ms',
        fast: '0ms',
        base: '0ms',
        page: '0ms',
        theme: '0ms',
        pageDistance: '0px',
      };

  const btnTokens = resolveButtonTokens(comp, palette, baseRadii, isDark);
  const cardTokens = resolveCardTokens(comp, style, palette, baseRadii, isConcise, hasWallpaper, isDark, glassOptics);
  const panelTokens = resolvePanelTokens(comp, style, palette, baseRadii, isConcise, hasWallpaper, glassOptics);
  const sidebarTokens = resolveSidebarTokens(comp, palette, baseRadii, isDark);
  const keycapTokens = resolveKeycapTokens(comp, baseRadii, isDark);

  const sliderThumbTokens =
    comp.slider.thumbStyle === 'pill'
      ? { width: '18px', height: '12px', radius: '9999px' }
      : { width: '14px', height: '14px', radius: '9999px' };

  const modalBackdropFilter =
    !isConcise && comp.modal.backdropStyle === 'blur'
      ? hasWallpaper && isGlassStyle
        ? 'blur(8px) saturate(150%)'
        : 'blur(10px) saturate(140%)'
      : 'none';

  const modalBackdropBg =
    !isConcise && comp.modal.backdropStyle === 'blur'
      ? isGlassStyle
        ? isDark
          ? 'rgba(6, 12, 22, 0.28)'
          : hasWallpaper
          ? 'rgba(15, 23, 42, 0.14)'
          : 'rgba(15, 23, 42, 0.18)'
        : isDark
        ? 'rgba(0, 0, 0, 0.45)'
        : 'rgba(15, 23, 42, 0.35)'
      : 'rgba(0, 0, 0, 0.55)';

  const cssWallpaperUrl = safeCssUrl(wallpaperUrl);
  const textContrast =
    manifest.typography?.textContrast === 'standard' || manifest.typography?.textContrast === 'high'
      ? manifest.typography.textContrast
      : 'enhanced';
  const textTokens = resolveTextContrastTokens(palette, isDark, textContrast);

  const attributes = {
    'data-theme': resolvedColorMode,
    'data-performance-mode': performanceMode,
    'data-theme-style': style.preset,
    'data-radius-preset': style.radiusScale,
    'data-theme-id': manifest.meta.id,
    'data-theme-transitioning': isTransitioning ? 'true' : 'false',
    'data-wallpaper-active': hasWallpaper ? 'true' : 'false',
    'data-sidebar-indicator': comp.sidebar.activeIndicator,
    'data-sidebar-density': comp.sidebar.density,
    'data-switch-style': comp.switch.trackStyle,
    'data-slider-thumb': comp.slider.thumbStyle,
    'data-badge-style': comp.badge.variant,
    'data-modal-backdrop': comp.modal.backdropStyle,
    'data-keycap-style': comp.keycap.style,
    'data-page-transition': manifest.motion.pageTransition,
    'data-motion-enabled': motionActive ? 'true' : 'false',
    'data-motion-entrance': manifest.motion.componentEntrance ? 'true' : 'false',
    'data-motion-press': manifest.motion.pressFeedback ? 'true' : 'false',
    'data-motion-sidebar-slide': manifest.motion.sidebarSlide ? 'true' : 'false',
    'data-motion-hover-lift': manifest.motion.hoverLift ? 'true' : 'false',
    'data-switch-svg-style': manifest.switchSvgStyle,
    'data-switch-dot-grid': manifest.switchDotGrid ? 'true' : 'false',
    'data-switch-magnetic-lines': manifest.switchMagneticLines ? 'true' : 'false',
    ...(isLiquidGlass3 ? { 'data-style-preset': style.preset } : {}),
  };

  const variables = {
    // Radii
    '--radius-modal': baseRadii.modal,
    '--radius-window': baseRadii.window,
    '--radius-panel': baseRadii.panel,
    '--radius-card': baseRadii.card,
    '--radius-subcard': baseRadii.subcard,
    '--radius-control': baseRadii.control,
    '--radius-control-inner': baseRadii.controlInner,
    '--radius-btn': baseRadii.btn,
    '--radius-input': baseRadii.input,
    '--radius-stage': baseRadii.stage,
    '--radius-keycap': baseRadii.keycap,
    '--radius-pill': baseRadii.pill,

    // Semantic Surfaces (glass-aware when in apple-glass / liquid-glass-2 + glass card mode)
    '--surface-canvas': effectiveSurfaceCanvas,
    '--surface-card':
      isGlassStyle && !isConcise && comp.card.elevation === 'glass'
        ? surfaceGlassCard
        : palette.surfaceCard,
    '--surface-elevated':
      isGlassStyle && !isConcise && comp.card.elevation === 'glass'
        ? surfaceGlassSubcard
        : palette.surfaceElevated,
    '--surface-glass': surfaceGlass,
    '--surface-glass-card': surfaceGlassCard,
    '--surface-glass-modal': surfaceGlassModal,
    '--surface-glass-subcard': surfaceGlassSubcard,
    '--surface-solid-primary': effectiveSurfaceCanvas,
    '--surface-solid-secondary': palette.surfaceCard,

    // Semantic Text
    '--text-primary': textTokens.primary,
    '--text-secondary': textTokens.secondary,
    '--text-tertiary': textTokens.tertiary,
    '--text-muted': textTokens.muted,
    '--text-disabled': isDark ? 'rgba(255, 255, 255, 0.34)' : 'rgba(26, 28, 31, 0.38)',

    // Semantic Borders
    '--border-hairline': palette.borderHairline,
    '--border-subtle': isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(26, 28, 31, 0.06)',

    // Accent
    '--accent-color': palette.accent,
    '--accent-hover': palette.accentHover,
    '--accent-soft': `color-mix(in srgb, ${palette.accent} ${isDark ? '18%' : '12%'}, transparent)`,
    '--accent-text': palette.accentText,

    // Typography
    '--font-sans': resolveFontStack(manifest.typography.uiFont, 'noto-sans'),
    '--font-title': resolveFontStack(manifest.typography.titleFont, 'noto-sans'),
    '--font-display': resolveFontStack(manifest.typography.titleFont, 'pangmen'),
    '--font-mono': resolveFontStack(manifest.typography.monoFont, 'jetbrains-mono'),
    '--font-size-scale': String(manifest.typography.baseSizeScale),

    // Glass
    '--glass-blur': `${effectiveGlassBlur}px`,
    '--glass-capsule-blur': `${effectiveCapsuleBlur}px`,
    '--glass-alpha': String(effectiveGlassAlpha),
    '--glass-backdrop': glassBackdrop,

    // Wallpaper
    '--wallpaper-image': cssWallpaperUrl,
    '--wallpaper-blur': `${effectiveWallpaperBlur}px`,
    '--wallpaper-brightness': String(effectiveWallpaperBrightness),
    '--window-background-alpha': String(windowAlpha),
    '--wallpaper-surface-primary': hasWallpaper && !isConcise ? surfaceGlass : effectiveSurfaceCanvas,
    '--wallpaper-surface-secondary': hasWallpaper && !isConcise ? surfaceGlassCard : palette.surfaceCard,

    // Component Tokens
    '--comp-btn-radius': btnTokens.radius,
    '--comp-btn-bg': btnTokens.bg,
    '--comp-btn-text': btnTokens.text,
    '--comp-btn-border': btnTokens.border,
    '--comp-card-radius': cardTokens.radius,
    '--comp-card-bg': cardTokens.bg,
    '--comp-card-border': cardTokens.border,
    '--comp-card-shadow': cardTokens.shadow,
    '--comp-panel-radius': panelTokens.radius,
    '--comp-panel-bg': panelTokens.bg,
    '--comp-panel-border': panelTokens.border,
    '--comp-input-radius': baseRadii.input,
    '--comp-input-bg': comp.input.variant === 'outlined' ? 'transparent' : palette.surfaceElevated,
    '--comp-input-border': palette.borderHairline,
    '--comp-sidebar-radius': sidebarTokens.radius,
    '--comp-sidebar-active-bg': sidebarTokens.activeBg,
    '--comp-sidebar-active-text': sidebarTokens.activeText,
    '--comp-switch-radius': comp.switch.trackStyle === 'square-toggle' ? '6px' : baseRadii.pill,
    '--comp-switch-bg-on': palette.accent,
    '--comp-switch-bg-off': isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(26, 28, 31, 0.16)',
    '--comp-slider-track': isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(26, 28, 31, 0.12)',
    '--comp-slider-fill': palette.accent,
    '--comp-slider-thumb': '#FFFFFF',
    '--comp-slider-thumb-width': sliderThumbTokens.width,
    '--comp-slider-thumb-height': sliderThumbTokens.height,
    '--comp-slider-thumb-radius': sliderThumbTokens.radius,
    '--comp-badge-radius': style.radiusScale === 'sharp' ? '6px' : baseRadii.pill,
    '--comp-modal-radius': baseRadii.modal,
    '--comp-modal-backdrop-filter': modalBackdropFilter,
    '--comp-modal-backdrop-bg': modalBackdropBg,
    '--comp-tabs-radius': baseRadii.control,
    '--comp-keycap-radius': keycapTokens.radius,
    '--comp-keycap-shadow': keycapTokens.shadow,

    // Motion
    '--motion-duration-press': motionDurations.press,
    '--motion-duration-fast': motionDurations.fast,
    '--motion-duration-base': motionDurations.base,
    '--motion-duration-page': motionDurations.page,
    '--motion-duration-theme': motionDurations.theme,
    '--motion-distance-page': motionDurations.pageDistance,

    // Magnetic Switch SVG Visuals
    '--switch-svg-style': manifest.switchSvgStyle,
    '--switch-dot-grid': manifest.switchDotGrid ? '1' : '0',
    '--switch-magnetic-lines': manifest.switchMagneticLines ? '1' : '0',

    // Legacy Bridge Variables (for existing views in M1-M4)
    '--bg-primary': hasWallpaper && !isConcise ? surfaceGlass : effectiveSurfaceCanvas,
    '--bg-secondary': hasWallpaper && !isConcise ? surfaceGlassCard : palette.surfaceCard,
    '--bg-tertiary': palette.surfaceElevated,
    '--primary-color': palette.accent,
    '--primary-color-hover': palette.accentHover,
    '--info-color': palette.accent,
    '--border-color': palette.borderHairline,
    '--line-color': isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(26, 28, 31, 0.08)',
    '--col-divider-color': isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(26, 28, 31, 0.18)',
    '--modal-bg-color': palette.surfaceCard,
    '--menu-bg-color': palette.surfaceElevated,
    '--btn-primary-bg': palette.accent,
    '--btn-primary-text': palette.accentText,
    '--btn-secondary-bg': palette.surfaceElevated,
    '--btn-secondary-text': palette.textPrimary,
    '--switch-bg-on': palette.accent,
    '--switch-bg-off': palette.surfaceElevated,

    // Minimal Optics 3-Tier Luminance + Responsive Frosted Glass & Subtle Vertical Gradient (High) / Zero-Blur Solid (Concise)
    ...(isMinimalOptics
      ? {
          '--mo-surface-l0': effectiveSurfaceCanvas,
          '--mo-surface-l1': palette.surfaceCard,
          '--mo-surface-l2': palette.surfaceElevated,
          '--mo-surface-l2-soft': isConcise
            ? palette.surfaceElevated
            : isDark
            ? `color-mix(in srgb, ${palette.surfaceElevated} 76%, transparent)`
            : `color-mix(in srgb, ${palette.surfaceElevated} 74%, transparent)`,
          '--mo-inset-border': isDark
            ? 'rgba(255, 255, 255, 0.085)'
            : 'rgba(15, 23, 42, 0.075)',
          '--mo-card-shadow': isConcise
            ? 'none'
            : isDark
            ? '0 0 0 1px rgba(255, 255, 255, 0.085), 0 1px 3px rgba(0, 0, 0, 0.34), 0 6px 14px -6px rgba(0, 0, 0, 0.48), 0 12px 22px -12px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.08), inset 0 -1px 0 rgba(0, 0, 0, 0.32)'
            : '0 0 0 1px rgba(15, 23, 42, 0.075), 0 1px 2px rgba(15, 23, 42, 0.045), 0 6px 14px -6px rgba(15, 23, 42, 0.09), 0 12px 22px -12px rgba(15, 23, 42, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.88), inset 0 -1px 0 rgba(15, 23, 42, 0.04)',
          '--mo-card-shadow-hover': isConcise
            ? 'none'
            : isDark
            ? '0 0 0 1px rgba(255, 255, 255, 0.14), 0 3px 10px -2px rgba(0, 0, 0, 0.48), 0 12px 24px -10px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.12)'
            : '0 0 0 1px rgba(15, 23, 42, 0.105), 0 3px 8px -2px rgba(15, 23, 42, 0.075), 0 12px 24px -10px rgba(15, 23, 42, 0.13), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
          '--mo-capsule-shadow': isConcise
            ? 'none'
            : isDark
            ? '0 0 0 1px rgba(255, 255, 255, 0.11), 0 3px 10px -2px rgba(0, 0, 0, 0.48), 0 12px 24px -10px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.10), inset 0 -1px 0 rgba(0, 0, 0, 0.32)'
            : '0 0 0 1px rgba(15, 23, 42, 0.085), 0 3px 7px -2px rgba(15, 23, 42, 0.09), 0 10px 22px -10px rgba(15, 23, 42, 0.145), inset 0 1px 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 rgba(15, 23, 42, 0.045)',
          '--mo-capsule-backdrop': moCapsuleBackdrop,
          '--mo-capsule-bg': moCapsuleBg,
          '--mo-tab-inactive-bg': moTabInactiveBg,
          '--mo-tab-inactive-hover-bg': moTabInactiveHoverBg,
          '--mo-tab-inactive-shadow': isConcise
            ? 'none'
            : isDark
            ? '0 0 0 1px rgba(255, 255, 255, 0.065), 0 2px 6px -1px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.06)'
            : '0 0 0 1px rgba(15, 23, 42, 0.055), 0 2px 5px -1px rgba(15, 23, 42, 0.065), inset 0 1px 0 rgba(255, 255, 255, 0.72)',
          '--mo-frosted-backdrop': moFrostedBackdrop,
          '--mo-frosted-bg': moFrostedBg,
          '--mo-solid-gradient': moSolidGradient,
        }
      : {}),

    // Liquid Glass 2.0 Responsive Surface Opacity Tokens (bound live to style.glassOpacity)
    ...(isLiquidGlass
      ? {
          '--af-lg2-panel-bg': lg2PanelBg,
          '--af-lg2-card-bg': lg2CardBg,
          '--af-lg2-subcard-bg': lg2SubcardBg,
          '--af-lg2-capsule-bg': lg2CapsuleBg,
          '--af-lg2-tab-inactive-bg': lg2TabInactiveBg,
          '--af-lg2-tab-inactive-hover-bg': lg2TabInactiveHoverBg,
        }
      : {}),

    // Liquid Glass 3.0 Converged Optical & Concentric Tokens (Duoasa/Liquid-Glass-Design-Spec)
    ...(isLiquidGlass3
      ? {
          '--lg3-r-shell': '24px',
          '--lg3-r-modal': '22px',
          '--lg3-r-card': '14px',
          '--lg3-r-input': '12px',
          '--lg3-r-control': '10px',
          '--lg3-r-item': '8px',
          '--lg3-r-full': '9999px',
          '--lg3-ctrl-xs': '20px',
          '--lg3-ctrl-sm': '28px',
          '--lg3-ctrl-md': '36px',
          '--lg3-ctrl-lg': '44px',
          '--lg3-accent-blue': isDark ? '#5C94FA' : '#3B76F6',
          '--lg3-accent-emerald': isDark ? '#4CDB90' : '#10B981',
          '--lg3-accent-emerald-glass-tint': 'rgba(46, 219, 122, 0.40)',
          '--lg3-accent-emerald-solid': '#29B86B',
          '--lg3-accent-amber': isDark ? '#FABE52' : '#D97706',
          '--lg3-accent-violet': isDark ? '#AD8FFF' : '#7C3AED',
          '--lg3-accent-cyan': isDark ? '#52D1EB' : '#0891B2',
          '--lg3-accent-coral': isDark ? '#FF7A75' : '#EF4444',
          '--lg3-dot-neutral': isDark ? 'rgba(255, 255, 255, 0.45)' : 'rgba(100, 116, 139, 0.65)',
          '--lg3-inset-bg': isDark ? 'rgba(0, 0, 0, 0.22)' : 'rgba(255, 255, 255, 0.72)',
          '--lg3-inset-bg-reduced': isDark ? 'rgba(0, 0, 0, 0.40)' : 'rgba(255, 255, 255, 0.94)',
          '--lg3-input-bg': isDark ? 'rgba(0, 0, 0, 0.36)' : 'rgba(15, 23, 42, 0.045)',
          '--lg3-status-pill-bg': isDark ? 'rgba(0, 0, 0, 0.24)' : 'rgba(255, 255, 255, 0.72)',
          '--lg3-segment-track-bg': isDark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(15, 23, 42, 0.06)',
          '--lg3-hairline': isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.08)',
          '--lg3-card-border': isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.08)',
          '--lg3-focus-ring': isDark ? 'rgba(255, 255, 255, 0.38)' : 'rgba(59, 118, 246, 0.42)',
          '--lg3-high-contrast-stroke': isDark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(15, 23, 42, 0.36)',
          '--lg3-scrim-top': isDark ? 'rgba(16, 16, 16, 0.84)' : 'rgba(246, 248, 252, 0.86)',
          '--lg3-scrim-bottom': isDark ? 'rgba(20, 20, 20, 0.90)' : 'rgba(238, 241, 248, 0.92)',
          '--lg3-ink-primary': isDark ? 'rgba(255, 255, 255, 0.96)' : 'rgba(15, 23, 42, 0.94)',
          '--lg3-ink-secondary': isDark ? 'rgba(255, 255, 255, 0.62)' : 'rgba(51, 65, 85, 0.78)',
          '--lg3-ink-tertiary': isDark ? 'rgba(255, 255, 255, 0.46)' : 'rgba(100, 116, 139, 0.72)',
          '--lg3-on-primary-btn': isDark ? '#0F0F0F' : '#FFFFFF',
          '--lg3-on-primary-btn-disabled': isDark ? '#424242' : 'rgba(255, 255, 255, 0.56)',
          '--lg3-glass-text-shadow': isConcise
            ? 'none'
            : isDark
            ? '0 0.5px 2px rgba(0, 0, 0, 0.32)'
            : '0 0.5px 2px rgba(255, 255, 255, 0.45)',
          '--lg3-group-spacing': '10px',
        }
      : {}),
  };

  return { attributes, variables };
}

export function applyThemeToDom(manifest, options = {}, targetDoc = typeof document !== 'undefined' ? document : null) {
  const result = computeThemeTokens(manifest, options);
  if (!targetDoc || !targetDoc.documentElement) {
    return result;
  }

  const root = targetDoc.documentElement;
  const resolvedMode = result.attributes['data-theme'];
  const normalizedManifest = validateAndNormalizeTheme(manifest || BASE_THEME_MANIFEST, BASE_THEME_MANIFEST).manifest;
  const effectiveGlassOverlayMode = ALLOWED_GLASS_OVERLAY_MODES.includes(normalizedManifest.surfaces?.glassOverlayMode)
    ? normalizedManifest.surfaces.glassOverlayMode
    : 'liquid';
  const effectiveNavPosition = ALLOWED_NAV_POSITIONS.includes(normalizedManifest.layout?.navPosition)
    ? normalizedManifest.layout.navPosition
    : 'left';

  for (const [attr, val] of Object.entries(result.attributes)) {
    root.setAttribute(attr, val);
  }
  root.setAttribute('data-style-preset', normalizedManifest.style.preset);
  root.setAttribute('data-glass-overlay', effectiveGlassOverlayMode);
  root.setAttribute('data-nav-position', effectiveNavPosition);

  if (root.dataset) {
    const normalizedComp = normalizedManifest.components;
    const contrast = manifest?.typography?.textContrast;
    root.dataset.textContrast =
      contrast === 'standard' || contrast === 'high' ? contrast : 'enhanced';
    const optics = manifest?.surfaces?.glassOptics;
    root.dataset.glassOptics = optics === 'crystal' ? 'crystal' : 'balanced';
    root.dataset.glassOverlay = effectiveGlassOverlayMode;
    root.dataset.navPosition = effectiveNavPosition;
    root.dataset.radiusPreset = result.attributes['data-radius-preset'] || 'apple';
    root.dataset.stylePreset = result.attributes['data-style-preset'] || normalizedManifest.style.preset;

    // All 11 component preset DOM dataset hooks for live visual overrides
    root.dataset.compButtonVariant = normalizedComp.button.variant;
    root.dataset.compButtonRadius = normalizedComp.button.radiusMode;
    root.dataset.compCardVariant = normalizedComp.card.elevation;
    root.dataset.compCardBorder = normalizedComp.card.borderStyle;
    root.dataset.compPanelVariant = normalizedComp.panel.variant;
    root.dataset.compSidebarActive = normalizedComp.sidebar.activeIndicator;
    root.dataset.compSidebarDensity = normalizedComp.sidebar.density;
    root.dataset.compInputVariant = normalizedComp.input.variant;
    root.dataset.compTabsVariant = normalizedComp.tabs.variant;
    root.dataset.compSwitchVariant = normalizedComp.switch.trackStyle;
    root.dataset.compKeycapVariant = normalizedComp.keycap.style;
    root.dataset.compSliderThumb = normalizedComp.slider.thumbStyle;
    root.dataset.compBadgeVariant = normalizedComp.badge.variant;
    root.dataset.compModalBackdrop = normalizedComp.modal.backdropStyle;
  }

  if (root.classList) {
    if (resolvedMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }

  root.style.colorScheme = resolvedMode;
  for (const [prop, val] of Object.entries(result.variables)) {
    root.style.setProperty(prop, val);
  }
  if (normalizedManifest.style.preset !== 'liquid-glass-3' && typeof root.style.removeProperty === 'function') {
    for (const prop of LG3_INLINE_VAR_KEYS) {
      root.style.removeProperty(prop);
    }
  }
  if (normalizedManifest.style.preset !== 'minimal-optics' && typeof root.style.removeProperty === 'function') {
    for (const prop of MINIMAL_OPTICS_INLINE_VAR_KEYS) {
      root.style.removeProperty(prop);
    }
  }
  if (normalizedManifest.style.preset !== 'liquid-glass-2' && typeof root.style.removeProperty === 'function') {
    for (const prop of LG2_INLINE_VAR_KEYS) {
      root.style.removeProperty(prop);
    }
  }

  // Inject or clear scoped Minimal Optics stylesheet (<style id="af-minimal-optics-style">)
  if (targetDoc.head && typeof targetDoc.createElement === 'function' && typeof targetDoc.getElementById === 'function') {
    const MO_STYLE_ID = 'af-minimal-optics-style';
    let moStyleEl = targetDoc.getElementById(MO_STYLE_ID);
    if (normalizedManifest.style.preset === 'minimal-optics') {
      if (!moStyleEl) {
        moStyleEl = targetDoc.createElement('style');
        moStyleEl.id = MO_STYLE_ID;
        targetDoc.head.appendChild(moStyleEl);
      }
      if (moStyleEl.textContent !== MINIMAL_OPTICS_SCOPED_CSS) {
        moStyleEl.textContent = MINIMAL_OPTICS_SCOPED_CSS;
      }
    } else if (moStyleEl && moStyleEl.textContent) {
      moStyleEl.textContent = '';
    }
  }

  // Inject or clear developer-bundled scoped customCss (<style id="af-theme-custom-css">)
  if (targetDoc.head && typeof targetDoc.createElement === 'function' && typeof targetDoc.getElementById === 'function') {
    const STYLE_ID = 'af-theme-custom-css';
    let styleEl = targetDoc.getElementById(STYLE_ID);
    const rawCss = normalizedManifest.customCss ? sanitizeThemeCustomCss(normalizedManifest.customCss) : '';
    if (rawCss) {
      if (!styleEl) {
        styleEl = targetDoc.createElement('style');
        styleEl.id = STYLE_ID;
        targetDoc.head.appendChild(styleEl);
      }
      const themeRootSelector = `html[data-theme-id="${normalizedManifest.meta.id}"]`;
      const expandedCss = rawCss.replace(/\{\{\s*THEME_ROOT\s*\}\}/g, themeRootSelector);
      if (styleEl.textContent !== expandedCss) {
        styleEl.textContent = expandedCss;
      }
    } else if (styleEl && styleEl.textContent) {
      styleEl.textContent = '';
    }
  }

  return result;
}
