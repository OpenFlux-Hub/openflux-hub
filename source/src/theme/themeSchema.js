export const THEME_SDK_VERSION = '1.0.0';

export const ALLOWED_COLOR_MODES = ['light', 'dark', 'system'];
export const ALLOWED_MODE_TYPES = ['neutral', 'tinted', 'high-contrast'];
export const ALLOWED_STYLE_PRESETS = [
  'minimal-optics',
  'apple-glass',
  'liquid-glass-2',
  'solid-clean',
  'compact-pro',
];
export const ALLOWED_RADIUS_SCALES = ['apple', 'sharp', 'pill'];
export const ALLOWED_BORDER_STYLES = ['hairline', 'solid', 'none'];
export const ALLOWED_NAV_POSITIONS = ['left', 'bottom', 'top'];
export const ALLOWED_FONTS = [
  'misans',
  'misans-medium',
  'misans-semibold',
  'misans-heavy',
  'noto-sans',
  'smiley-sans',
  'pangmen',
  'jetbrains-mono',
  'system-ui',
];
export const SYSTEM_FONT_PREFIX = 'system:';
export const MAX_THEME_CUSTOM_CSS_BYTES = 32 * 1024;
export const MAX_THEME_PREVIEW_SVG_BYTES = 24 * 1024;
export const MAX_THEME_PREVIEW_DATAURL_BYTES = 128 * 1024;
export const MAX_THEME_BUNDLED_SVG_BYTES = 128 * 1024;
export const MAX_THEME_BUNDLED_DATAURL_BYTES = 256 * 1024;
export const ALLOWED_TEXT_CONTRASTS = ['standard', 'enhanced', 'high'];
export const ALLOWED_GLASS_OPTICS = ['balanced', 'crystal'];
export const ALLOWED_GLASS_OVERLAY_MODES = ['liquid', 'translucent', 'frosted'];
export const ALLOWED_PAGE_TRANSITIONS = ['slide-fade', 'crossfade', 'none'];
export const ALLOWED_SWITCH_SVG_STYLES = ['crystal', 'cad', 'glacier'];
export const SWITCH_SVG_STYLE_ALIASES = {
  'ice-crystal': 'crystal',
  'tech-blueprint': 'cad',
  'glacier-edition': 'glacier',
};

export const COMPONENT_ENUMS = {
  button: {
    variant: ['solid', 'soft', 'outline'],
    radiusMode: ['inherit', 'pill', 'sharp'],
  },
  card: {
    elevation: ['glass', 'flat', 'bordered'],
    borderStyle: ['hairline', 'solid', 'none'],
  },
  panel: {
    variant: ['glass', 'solid', 'bordered'],
  },
  sidebar: {
    activeIndicator: ['pill', 'left-bar', 'soft-pill'],
    density: ['comfortable', 'compact'],
  },
  input: {
    variant: ['filled', 'outlined'],
  },
  switch: {
    trackStyle: ['apple-pill', 'square-toggle'],
  },
  slider: {
    thumbStyle: ['circle', 'pill'],
  },
  badge: {
    variant: ['soft', 'outline', 'solid'],
  },
  modal: {
    backdropStyle: ['blur', 'dim'],
  },
  tabs: {
    variant: ['pill', 'underline'],
  },
  keycap: {
    style: ['apple-soft', 'mechanical-bevel', 'flat'],
  },
};

export const BASE_THEME_MANIFEST = {
  sdkVersion: THEME_SDK_VERSION,
  meta: {
    id: 'astraflux-default',
    name: '液态玻璃 2.0 极简光学',
    version: '1.0.0',
    author: 'AstraFlux',
    description: '默认液态玻璃 2.0 光学折射与 Apple 标准圆角主题，搭配晨雾极光码动态画布与增强文字对比度。',
  },
  colorMode: 'light',
  palette: {
    modeType: 'neutral',
    light: {
      accent: '#3C61F2',
      accentHover: '#2E52DF',
      accentText: '#FFFFFF',
      surfaceCanvas: '#EBEDF0',
      surfaceCard: '#FFFFFF',
      surfaceElevated: '#F5F6F8',
      textPrimary: '#1A1C1F',
      textSecondary: '#52565E',
      textMuted: '#7F8590',
      borderHairline: 'rgba(26, 28, 31, 0.10)',
    },
    dark: {
      accent: '#4F74FF',
      accentHover: '#6687FF',
      accentText: '#FFFFFF',
      surfaceCanvas: '#141416',
      surfaceCard: '#1C1C1F',
      surfaceElevated: '#26262A',
      textPrimary: '#EDEDEF',
      textSecondary: '#9EA0A8',
      textMuted: '#757680',
      borderHairline: 'rgba(255, 255, 255, 0.09)',
    },
  },
  typography: {
    uiFont: 'noto-sans',
    titleFont: 'noto-sans',
    monoFont: 'jetbrains-mono',
    baseSizeScale: 1.0,
    textContrast: 'enhanced',
  },
  style: {
    preset: 'liquid-glass-2',
    radiusScale: 'apple',
    glassOpacity: 1.0,
    glassBlur: 0,
    borderStyle: 'hairline',
    borderWidth: 1,
  },
  surfaces: {
    glassOptics: 'balanced',
    glassOverlayMode: 'liquid',
  },
  layout: {
    navPosition: 'left',
  },
  components: {
    button: { variant: 'solid', radiusMode: 'inherit' },
    card: { elevation: 'glass', borderStyle: 'hairline' },
    panel: { variant: 'glass' },
    sidebar: { activeIndicator: 'pill', density: 'comfortable' },
    input: { variant: 'filled' },
    switch: { trackStyle: 'apple-pill' },
    slider: { thumbStyle: 'circle' },
    badge: { variant: 'soft' },
    modal: { backdropStyle: 'blur' },
    tabs: { variant: 'pill' },
    keycap: { style: 'apple-soft' },
  },
  motion: {
    enabled: true,
    pageTransition: 'slide-fade',
    componentEntrance: true,
    pressFeedback: true,
    sidebarSlide: true,
    hoverLift: true,
  },
  switchSvgStyle: 'crystal',
  switchDotGrid: false,
  switchMagneticLines: false,
};

const FORBIDDEN_CSS_PATTERN =
  /(;|{|}|<\/style|@import|javascript:|vbscript:|data:text\/html|expression\s*\(|url\s*\(|\\)/i;

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_COLOR_RE =
  /^rgba?\(\s*(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\s*,\s*(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\s*,\s*(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+))?\s*\)$/;
const HSL_COLOR_RE =
  /^hsla?\(\s*(?:360|3[0-5]\d|[12]\d\d|[1-9]?\d)(?:deg)?\s*,\s*(?:100|[1-9]?\d)%\s*,\s*(?:100|[1-9]?\d)%(?:\s*,\s*(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+))?\s*\)$/;

const SAFE_FONT_NAME_RE = /^[a-zA-Z0-9\u4e00-\u9fa5\u3040-\u30ff\s_-]{1,64}$/;
const SAFE_SYSTEM_FONT_FAMILY_RE = /^[\p{L}\p{N}\s._\-+()]{1,64}$/u;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|webp|avif|svg\+xml)(?:;charset=[a-z0-9-]+)?(?:;base64)?,[a-zA-Z0-9+/=%._~-]+$/i;
const SAFE_PRESET_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/i;
const THEME_ID_RE = /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$|^[a-z0-9]{2}$/;
const SDK_VERSION_RE = /^1\.\d+\.\d+$/;
const POLLUTING_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function extractSystemFontFamily(fontToken) {
  if (typeof fontToken !== 'string') return null;
  const trimmed = fontToken.trim();
  if (!trimmed.startsWith(SYSTEM_FONT_PREFIX)) return null;
  const family = trimmed.slice(SYSTEM_FONT_PREFIX.length).trim();
  if (!family || FORBIDDEN_CSS_PATTERN.test(family) || !SAFE_SYSTEM_FONT_FAMILY_RE.test(family)) {
    return null;
  }
  return family;
}

export function sanitizeThemeSvgMarkup(rawSvg, maxBytes = MAX_THEME_PREVIEW_SVG_BYTES) {
  if (typeof rawSvg !== 'string') return '';
  const trimmed = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();
  if (!trimmed || !/<svg[\s>]/i.test(trimmed)) return '';
  if (trimmed.length > maxBytes) return '';
  let out = trimmed
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject\b[^>]*\/>/gi, '')
    .replace(/<(iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed)\b[^>]*\/>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html):[^"]*"|'\s*(?:javascript|vbscript|data:text\/html):[^']*')/gi, '')
    .replace(/url\(\s*['"]?\s*(?:https?:|file:|\/\/|javascript:|vbscript:)/gi, 'url(blocked:');
  if (!/<svg[\s>]/i.test(out)) return '';
  return out;
}

export function sanitizeThemeDataImageUrl(rawUrl, maxBytes = MAX_THEME_PREVIEW_DATAURL_BYTES) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > maxBytes) return '';
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return '';
  if (!SAFE_DATA_IMAGE_RE.test(trimmed)) return '';
  return trimmed;
}

export function sanitizeThemeCustomCss(rawCss, warnings = null) {
  if (typeof rawCss !== 'string') return '';
  const trimmed = rawCss.trim();
  if (!trimmed) return '';
  let safe = trimmed.slice(0, MAX_THEME_CUSTOM_CSS_BYTES);
  if (trimmed.length > MAX_THEME_CUSTOM_CSS_BYTES && Array.isArray(warnings)) {
    warnings.push(`customCss: truncated to ${MAX_THEME_CUSTOM_CSS_BYTES} chars`);
  }
  const dangerousPatterns = [
    /<\/?style\b[^>]*>/gi,
    /<\/?script\b[^>]*>/gi,
    /@import\b[^;\n]*;?/gi,
    /@charset\b[^;\n]*;?/gi,
    /javascript\s*:/gi,
    /vbscript\s*:/gi,
    /expression\s*\([^)]*\)/gi,
    /behavior\s*:[^;\n}]*/gi,
    /-moz-binding\s*:[^;\n}]*/gi,
  ];
  for (const re of dangerousPatterns) {
    if (re.test(safe)) {
      if (Array.isArray(warnings)) {
        warnings.push('customCss: stripped disallowed CSS directive or script pattern');
      }
      safe = safe.replace(re, '');
    }
  }
  // Block external url(http/https/file/protocol-relative), allow only local #id or safe data:image/*
  safe = safe.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (match, quote, target) => {
    const val = String(target || '').trim();
    if (val.startsWith('#') && /^#[a-zA-Z0-9_-]{1,64}$/.test(val)) {
      return `url(${val})`;
    }
    if (/^data:image\/(?:png|jpeg|webp|avif|svg\+xml)[;,]/i.test(val) && !/javascript:|<script/i.test(val)) {
      return match;
    }
    if (Array.isArray(warnings)) {
      warnings.push(`customCss: blocked external or unsafe url(${val.slice(0, 32)})`);
    }
    return 'none';
  });
  return safe.trim();
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function stripPrototypePollution(value, seen = new WeakSet()) {
  if (Array.isArray(value)) {
    if (seen.has(value)) return [];
    seen.add(value);
    return value.map((item) => stripPrototypePollution(item, seen));
  }
  if (value !== null && typeof value === 'object') {
    if (seen.has(value)) return {};
    seen.add(value);
    const out = {};
    for (const key of Object.keys(value)) {
      if (POLLUTING_KEYS.has(key)) continue;
      out[key] = stripPrototypePollution(value[key], seen);
    }
    return out;
  }
  return value;
}

export function sanitizeCssColor(input, fallback, onReject) {
  if (typeof input !== 'string') {
    if (input !== undefined && onReject) onReject('Non-string color value rejected');
    return fallback;
  }
  const trimmed = input.trim();
  if (!trimmed || FORBIDDEN_CSS_PATTERN.test(trimmed)) {
    if (onReject) onReject(`Unsafe CSS color payload rejected: ${trimmed.slice(0, 48)}`);
    return fallback;
  }
  if (HEX_COLOR_RE.test(trimmed) || RGB_COLOR_RE.test(trimmed) || HSL_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  if (onReject) onReject(`Unsupported color format rejected: ${trimmed.slice(0, 48)}`);
  return fallback;
}

export function sanitizeFontToken(input, fallback, onReject) {
  if (typeof input !== 'string') {
    if (input !== undefined && onReject) onReject('Non-string font token rejected');
    return fallback;
  }
  const trimmed = input.trim();
  if (ALLOWED_FONTS.includes(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith(SYSTEM_FONT_PREFIX)) {
    const family = extractSystemFontFamily(trimmed);
    if (family) {
      return `${SYSTEM_FONT_PREFIX}${family}`;
    }
    if (onReject) onReject(`Unsafe system font token rejected: ${trimmed.slice(0, 48)}`);
    return fallback;
  }
  if (!trimmed || FORBIDDEN_CSS_PATTERN.test(trimmed) || !SAFE_FONT_NAME_RE.test(trimmed)) {
    if (onReject) onReject(`Unsafe font token rejected: ${trimmed.slice(0, 48)}`);
    return fallback;
  }
  if (onReject) onReject(`Unknown font token "${trimmed.slice(0, 48)}" fell back to "${fallback}"`);
  return fallback;
}

export function sanitizeNumber(input, min, max, fallback, onReject) {
  if (input === undefined || input === null || (typeof input === 'string' && !input.trim())) {
    return fallback;
  }
  if (typeof input === 'boolean' || typeof input === 'object') {
    if (onReject) onReject(`Non-numeric value rejected: ${typeof input}`);
    return fallback;
  }
  const num = Number(input);
  if (!Number.isFinite(num)) {
    if (onReject) onReject(`Non-numeric value rejected: ${String(input).slice(0, 24)}`);
    return fallback;
  }
  if (num < min || num > max) {
    if (onReject) onReject(`Numeric value ${num} clamped to [${min}, ${max}]`);
    return Math.min(max, Math.max(min, num));
  }
  return num;
}

export function sanitizePlainText(input, maxLen = 64, fallback = '') {
  if (typeof input !== 'string') return fallback;
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeEnum(input, allowed, fallback, fieldName, warnings) {
  if (input === undefined) return fallback;
  if (typeof input === 'string' && allowed.includes(input)) return input;
  warnings.push(`${fieldName}: invalid value "${String(input)}", using "${fallback}"`);
  return fallback;
}

function sanitizeBoolean(input, fallback) {
  if (typeof input === 'boolean') return input;
  return fallback;
}

function sanitizePaletteScheme(rawScheme, baseScheme, schemeName, warnings) {
  const src = isPlainObject(rawScheme) ? rawScheme : {};
  const keys = [
    'accent',
    'accentHover',
    'accentText',
    'surfaceCanvas',
    'surfaceCard',
    'surfaceElevated',
    'textPrimary',
    'textSecondary',
    'textMuted',
    'borderHairline',
  ];
  const out = {};
  for (const key of keys) {
    out[key] = sanitizeCssColor(
      src[key],
      baseScheme[key],
      src[key] !== undefined ? (msg) => warnings.push(`palette.${schemeName}.${key}: ${msg}`) : undefined
    );
  }
  return out;
}

function sanitizeThemeId(rawId, fallbackId, warnings) {
  if (typeof rawId !== 'string') return fallbackId;
  const normalized = rawId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (!normalized || !THEME_ID_RE.test(normalized)) {
    warnings.push(`meta.id: "${rawId}" normalized to "${fallbackId}"`);
    return fallbackId;
  }
  return normalized;
}

export function safeDeepMergeTheme(baseManifest = BASE_THEME_MANIFEST, partialOverride = {}) {
  const cleanBase = stripPrototypePollution(baseManifest || BASE_THEME_MANIFEST);
  const cleanPatch = stripPrototypePollution(partialOverride || {});
  if (!isPlainObject(cleanPatch)) {
    return validateAndNormalizeTheme(cleanBase, BASE_THEME_MANIFEST).manifest;
  }

  const merged = {
    sdkVersion: cleanPatch.sdkVersion ?? cleanBase.sdkVersion ?? THEME_SDK_VERSION,
    meta: {
      ...(isPlainObject(cleanBase.meta) ? cleanBase.meta : BASE_THEME_MANIFEST.meta),
      ...(isPlainObject(cleanPatch.meta) ? cleanPatch.meta : {}),
    },
    colorMode: cleanPatch.colorMode ?? cleanBase.colorMode,
    palette: {
      modeType: cleanPatch.palette?.modeType ?? cleanBase.palette?.modeType,
      light: {
        ...(isPlainObject(cleanBase.palette?.light) ? cleanBase.palette.light : BASE_THEME_MANIFEST.palette.light),
        ...(isPlainObject(cleanPatch.palette?.light) ? cleanPatch.palette.light : {}),
      },
      dark: {
        ...(isPlainObject(cleanBase.palette?.dark) ? cleanBase.palette.dark : BASE_THEME_MANIFEST.palette.dark),
        ...(isPlainObject(cleanPatch.palette?.dark) ? cleanPatch.palette.dark : {}),
      },
    },
    typography: {
      ...(isPlainObject(cleanBase.typography) ? cleanBase.typography : BASE_THEME_MANIFEST.typography),
      ...(isPlainObject(cleanPatch.typography) ? cleanPatch.typography : {}),
    },
    style: {
      ...(isPlainObject(cleanBase.style) ? cleanBase.style : BASE_THEME_MANIFEST.style),
      ...(isPlainObject(cleanPatch.style) ? cleanPatch.style : {}),
    },
    surfaces: {
      ...(isPlainObject(cleanBase.surfaces) ? cleanBase.surfaces : BASE_THEME_MANIFEST.surfaces),
      ...(isPlainObject(cleanPatch.surfaces) ? cleanPatch.surfaces : {}),
    },
    components: {},
    motion: {
      ...(isPlainObject(cleanBase.motion) ? cleanBase.motion : BASE_THEME_MANIFEST.motion),
      ...(isPlainObject(cleanPatch.motion) ? cleanPatch.motion : {}),
    },
    switchSvgStyle:
      cleanPatch.switchSvgStyle ?? cleanBase.switchSvgStyle ?? BASE_THEME_MANIFEST.switchSvgStyle,
    switchDotGrid:
      cleanPatch.switchDotGrid ?? cleanBase.switchDotGrid ?? BASE_THEME_MANIFEST.switchDotGrid,
    switchMagneticLines:
      cleanPatch.switchMagneticLines ??
      cleanBase.switchMagneticLines ??
      BASE_THEME_MANIFEST.switchMagneticLines,
    preview:
      cleanPatch.preview !== undefined
        ? isPlainObject(cleanPatch.preview)
          ? { ...(isPlainObject(cleanBase.preview) ? cleanBase.preview : {}), ...cleanPatch.preview }
          : undefined
        : cleanBase.preview,
    bundledWallpaper:
      cleanPatch.bundledWallpaper !== undefined
        ? isPlainObject(cleanPatch.bundledWallpaper)
          ? {
              ...(isPlainObject(cleanBase.bundledWallpaper) ? cleanBase.bundledWallpaper : {}),
              ...cleanPatch.bundledWallpaper,
            }
          : undefined
        : cleanBase.bundledWallpaper,
    customCss: cleanPatch.customCss !== undefined ? cleanPatch.customCss : cleanBase.customCss,
  };

  for (const compKey of Object.keys(COMPONENT_ENUMS)) {
    merged.components[compKey] = {
      ...(isPlainObject(cleanBase.components?.[compKey])
        ? cleanBase.components[compKey]
        : BASE_THEME_MANIFEST.components[compKey]),
      ...(isPlainObject(cleanPatch.components?.[compKey]) ? cleanPatch.components[compKey] : {}),
    };
  }

  return validateAndNormalizeTheme(merged, BASE_THEME_MANIFEST).manifest;
}

export function validateAndNormalizeTheme(rawInput, baseManifest = BASE_THEME_MANIFEST, options = {}) {
  const { strict = false } = options;
  const errors = [];
  const warnings = [];
  const base = isPlainObject(baseManifest) ? baseManifest : BASE_THEME_MANIFEST;

  const cleaned = stripPrototypePollution(rawInput);
  if (!isPlainObject(cleaned)) {
    errors.push('Theme manifest must be a JSON object');
    return {
      valid: false,
      manifest: structuredClone(BASE_THEME_MANIFEST),
      errors,
      warnings,
    };
  }

  const rawSdkVersion = cleaned.sdkVersion;
  if (strict && !rawSdkVersion) {
    errors.push('Missing required field "sdkVersion"');
  } else if (rawSdkVersion !== undefined) {
    if (typeof rawSdkVersion !== 'string' || !SDK_VERSION_RE.test(rawSdkVersion.trim())) {
      errors.push(`Unsupported sdkVersion "${String(rawSdkVersion).slice(0, 32)}" (expected 1.x.y)`);
    }
  }

  const rawMeta = isPlainObject(cleaned.meta) ? cleaned.meta : {};
  if (strict) {
    if (typeof rawMeta.id !== 'string' || !rawMeta.id.trim()) {
      errors.push('Missing required field "meta.id"');
    }
    if (typeof rawMeta.name !== 'string' || !rawMeta.name.trim()) {
      errors.push('Missing required field "meta.name"');
    }
  }

  const meta = {
    id: sanitizeThemeId(rawMeta.id, base.meta.id, warnings),
    name: sanitizePlainText(rawMeta.name, 64, base.meta.name),
    version: sanitizePlainText(rawMeta.version, 24, base.meta.version),
    author: sanitizePlainText(rawMeta.author, 64, base.meta.author),
    description: sanitizePlainText(rawMeta.description, 240, ''),
  };

  const colorMode = sanitizeEnum(
    cleaned.colorMode,
    ALLOWED_COLOR_MODES,
    base.colorMode,
    'colorMode',
    warnings
  );

  const rawPalette = isPlainObject(cleaned.palette) ? cleaned.palette : {};
  const palette = {
    modeType: sanitizeEnum(
      rawPalette.modeType,
      ALLOWED_MODE_TYPES,
      base.palette.modeType,
      'palette.modeType',
      warnings
    ),
    light: sanitizePaletteScheme(rawPalette.light, base.palette.light, 'light', warnings),
    dark: sanitizePaletteScheme(rawPalette.dark, base.palette.dark, 'dark', warnings),
  };

  const rawType = isPlainObject(cleaned.typography) ? cleaned.typography : {};
  const typography = {
    uiFont: sanitizeFontToken(
      rawType.uiFont,
      base.typography.uiFont,
      rawType.uiFont !== undefined ? (msg) => warnings.push(`typography.uiFont: ${msg}`) : undefined
    ),
    titleFont: sanitizeFontToken(
      rawType.titleFont,
      base.typography.titleFont,
      rawType.titleFont !== undefined ? (msg) => warnings.push(`typography.titleFont: ${msg}`) : undefined
    ),
    monoFont: sanitizeFontToken(
      rawType.monoFont,
      base.typography.monoFont,
      rawType.monoFont !== undefined ? (msg) => warnings.push(`typography.monoFont: ${msg}`) : undefined
    ),
    baseSizeScale: sanitizeNumber(
      rawType.baseSizeScale,
      0.85,
      1.25,
      base.typography.baseSizeScale,
      (msg) => warnings.push(`typography.baseSizeScale: ${msg}`)
    ),
    textContrast: sanitizeEnum(
      rawType.textContrast,
      ALLOWED_TEXT_CONTRASTS,
      base.typography.textContrast || 'enhanced',
      'typography.textContrast',
      warnings
    ),
  };

  const rawStyle = isPlainObject(cleaned.style) ? cleaned.style : {};
  const migratedStylePreset =
    rawStyle.preset === 'liquid-glass-3' ? 'liquid-glass-2' : rawStyle.preset;
  const style = {
    preset: sanitizeEnum(
      migratedStylePreset,
      ALLOWED_STYLE_PRESETS,
      base.style.preset,
      'style.preset',
      warnings
    ),
    radiusScale: sanitizeEnum(
      rawStyle.radiusScale,
      ALLOWED_RADIUS_SCALES,
      base.style.radiusScale,
      'style.radiusScale',
      warnings
    ),
    glassOpacity: sanitizeNumber(rawStyle.glassOpacity, 0.35, 1.0, base.style.glassOpacity, (msg) =>
      warnings.push(`style.glassOpacity: ${msg}`)
    ),
    glassBlur: sanitizeNumber(rawStyle.glassBlur, 0, 32, base.style.glassBlur, (msg) =>
      warnings.push(`style.glassBlur: ${msg}`)
    ),
    borderStyle: sanitizeEnum(
      rawStyle.borderStyle,
      ALLOWED_BORDER_STYLES,
      base.style.borderStyle,
      'style.borderStyle',
      warnings
    ),
    borderWidth: sanitizeNumber(rawStyle.borderWidth, 0, 2, base.style.borderWidth, (msg) =>
      warnings.push(`style.borderWidth: ${msg}`)
    ),
  };

  const rawComps = isPlainObject(cleaned.components) ? cleaned.components : {};
  const components = {};
  for (const [compKey, propEnums] of Object.entries(COMPONENT_ENUMS)) {
    const rawComp = isPlainObject(rawComps[compKey]) ? rawComps[compKey] : {};
    const baseComp = base.components[compKey] || BASE_THEME_MANIFEST.components[compKey];
    const nextComp = {};
    for (const [propKey, allowed] of Object.entries(propEnums)) {
      nextComp[propKey] = sanitizeEnum(
        rawComp[propKey],
        allowed,
        baseComp[propKey],
        `components.${compKey}.${propKey}`,
        warnings
      );
    }
    components[compKey] = nextComp;
  }

  const rawSurfaces = isPlainObject(cleaned.surfaces) ? cleaned.surfaces : {};
  const surfaces = {
    glassOptics: sanitizeEnum(
      rawSurfaces.glassOptics,
      ALLOWED_GLASS_OPTICS,
      base.surfaces?.glassOptics || 'balanced',
      'surfaces.glassOptics',
      warnings
    ),
    glassOverlayMode: sanitizeEnum(
      rawSurfaces.glassOverlayMode,
      ALLOWED_GLASS_OVERLAY_MODES,
      base.surfaces?.glassOverlayMode || 'liquid',
      'surfaces.glassOverlayMode',
      warnings
    ),
  };

  const rawMotion = isPlainObject(cleaned.motion) ? cleaned.motion : {};
  const motion = {
    enabled: sanitizeBoolean(rawMotion.enabled, base.motion.enabled),
    pageTransition: sanitizeEnum(
      rawMotion.pageTransition,
      ALLOWED_PAGE_TRANSITIONS,
      base.motion.pageTransition,
      'motion.pageTransition',
      warnings
    ),
    componentEntrance: sanitizeBoolean(rawMotion.componentEntrance, base.motion.componentEntrance),
    pressFeedback: sanitizeBoolean(rawMotion.pressFeedback, base.motion.pressFeedback),
    sidebarSlide: sanitizeBoolean(rawMotion.sidebarSlide, base.motion.sidebarSlide),
    hoverLift: sanitizeBoolean(rawMotion.hoverLift, base.motion.hoverLift),
  };

  const rawSwitchSvgStyle =
    typeof cleaned.switchSvgStyle === 'string'
      ? SWITCH_SVG_STYLE_ALIASES[cleaned.switchSvgStyle.trim().toLowerCase()] || cleaned.switchSvgStyle.trim()
      : cleaned.switchSvgStyle;
  const switchSvgStyle = sanitizeEnum(
    rawSwitchSvgStyle,
    ALLOWED_SWITCH_SVG_STYLES,
    base.switchSvgStyle ?? BASE_THEME_MANIFEST.switchSvgStyle,
    'switchSvgStyle',
    warnings
  );
  const switchDotGrid = sanitizeBoolean(
    cleaned.switchDotGrid,
    base.switchDotGrid ?? BASE_THEME_MANIFEST.switchDotGrid
  );
  const switchMagneticLines = sanitizeBoolean(
    cleaned.switchMagneticLines,
    base.switchMagneticLines ?? BASE_THEME_MANIFEST.switchMagneticLines
  );

  const rawLayout = isPlainObject(cleaned.layout) ? cleaned.layout : {};
  const layout = {
    navPosition: sanitizeEnum(
      rawLayout.navPosition,
      ALLOWED_NAV_POSITIONS,
      base.layout?.navPosition || 'left',
      'layout.navPosition',
      warnings
    ),
  };

  const manifest = {
    sdkVersion: THEME_SDK_VERSION,
    meta,
    colorMode,
    palette,
    typography,
    style,
    surfaces,
    layout,
    components,
    motion,
    switchSvgStyle,
    switchDotGrid,
    switchMagneticLines,
  };

  // Optional Developer Bundle: preview thumbnail metadata
  const rawPreview = isPlainObject(cleaned.preview)
    ? cleaned.preview
    : isPlainObject(base.preview)
    ? base.preview
    : null;
  if (rawPreview) {
    const preview = {};
    if (typeof rawPreview.bannerSvg === 'string' && rawPreview.bannerSvg.trim()) {
      const safeSvg = sanitizeThemeSvgMarkup(rawPreview.bannerSvg, MAX_THEME_PREVIEW_SVG_BYTES);
      if (safeSvg) preview.bannerSvg = safeSvg;
      else warnings.push('preview.bannerSvg: invalid or oversized SVG ignored');
    }
    if (typeof rawPreview.bannerDataUrl === 'string' && rawPreview.bannerDataUrl.trim()) {
      const safeUrl = sanitizeThemeDataImageUrl(rawPreview.bannerDataUrl, MAX_THEME_PREVIEW_DATAURL_BYTES);
      if (safeUrl) preview.bannerDataUrl = safeUrl;
      else warnings.push('preview.bannerDataUrl: invalid or oversized data URL ignored');
    }
    const tagline = sanitizePlainText(rawPreview.tagline, 36, '');
    if (tagline) preview.tagline = tagline;
    const badge = sanitizePlainText(rawPreview.badge, 24, '');
    if (badge) preview.badge = badge;
    if (Object.keys(preview).length > 0) {
      manifest.preview = preview;
    }
  }

  // Optional Developer Bundle: single-file bundled wallpaper (presetId / inline SVG / dataUrl)
  const rawBundledWp = isPlainObject(cleaned.bundledWallpaper)
    ? cleaned.bundledWallpaper
    : isPlainObject(base.bundledWallpaper)
    ? base.bundledWallpaper
    : null;
  if (rawBundledWp) {
    const bundledWallpaper = {};
    if (typeof rawBundledWp.presetId === 'string' && rawBundledWp.presetId.trim()) {
      const pid = rawBundledWp.presetId.trim();
      if (SAFE_PRESET_ID_RE.test(pid)) bundledWallpaper.presetId = pid;
      else warnings.push(`bundledWallpaper.presetId: invalid preset id "${pid.slice(0, 32)}"`);
    }
    if (typeof rawBundledWp.svgMarkup === 'string' && rawBundledWp.svgMarkup.trim()) {
      const safeSvg = sanitizeThemeSvgMarkup(rawBundledWp.svgMarkup, MAX_THEME_BUNDLED_SVG_BYTES);
      if (safeSvg) bundledWallpaper.svgMarkup = safeSvg;
      else warnings.push('bundledWallpaper.svgMarkup: invalid or oversized SVG ignored');
    }
    if (typeof rawBundledWp.dataUrl === 'string' && rawBundledWp.dataUrl.trim()) {
      const safeDataUrl = sanitizeThemeDataImageUrl(rawBundledWp.dataUrl, MAX_THEME_BUNDLED_DATAURL_BYTES);
      if (safeDataUrl) bundledWallpaper.dataUrl = safeDataUrl;
      else warnings.push('bundledWallpaper.dataUrl: invalid or oversized image data URL ignored');
    }
    const wpName = sanitizePlainText(rawBundledWp.name, 64, '');
    if (wpName) bundledWallpaper.name = wpName;
    if (rawBundledWp.mode === 'light' || rawBundledWp.mode === 'dark' || rawBundledWp.mode === 'all') {
      bundledWallpaper.mode = rawBundledWp.mode;
    }
    if (rawBundledWp.blurPx !== undefined) {
      bundledWallpaper.blurPx = sanitizeNumber(rawBundledWp.blurPx, 0, 32, 0, (m) =>
        warnings.push(`bundledWallpaper.blurPx: ${m}`)
      );
    }
    if (rawBundledWp.brightnessPct !== undefined) {
      bundledWallpaper.brightnessPct = sanitizeNumber(rawBundledWp.brightnessPct, 30, 150, 98, (m) =>
        warnings.push(`bundledWallpaper.brightnessPct: ${m}`)
      );
    }
    if (typeof rawBundledWp.bgHex === 'string' && rawBundledWp.bgHex.trim()) {
      const safeBg = sanitizeCssColor(rawBundledWp.bgHex, '', (m) =>
        warnings.push(`bundledWallpaper.bgHex: ${m}`)
      );
      if (safeBg) bundledWallpaper.bgHex = safeBg;
    }
    if (bundledWallpaper.presetId || bundledWallpaper.svgMarkup || bundledWallpaper.dataUrl) {
      manifest.bundledWallpaper = bundledWallpaper;
    }
  }

  // Optional Developer Bundle: scoped custom CSS ({{THEME_ROOT}} -> html[data-theme-id="<id>"])
  const rawCustomCss =
    typeof cleaned.customCss === 'string'
      ? cleaned.customCss
      : typeof base.customCss === 'string'
      ? base.customCss
      : '';
  if (rawCustomCss && rawCustomCss.trim()) {
    const safeCss = sanitizeThemeCustomCss(rawCustomCss, warnings);
    if (safeCss) {
      manifest.customCss = safeCss;
    }
  }

  return {
    valid: errors.length === 0,
    manifest,
    errors,
    warnings,
  };
}

export function importThemeJson(jsonStr) {
  if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
    return {
      valid: false,
      manifest: structuredClone(BASE_THEME_MANIFEST),
      errors: ['Empty theme JSON input'],
      warnings: [],
    };
  }
  // GAP-8: Use UTF-8 byte length, not UTF-16 codepoint .length (200K CJK chars = 600KB UTF-8)
  const byteLen = typeof TextEncoder !== 'undefined'
    ? new TextEncoder().encode(jsonStr).byteLength
    : jsonStr.length * 3; // conservative fallback
  if (byteLen > 512 * 1024) {
    return {
      valid: false,
      manifest: structuredClone(BASE_THEME_MANIFEST),
      errors: ['Theme JSON exceeds 512KB size limit'],
      warnings: [],
    };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    return {
      valid: false,
      manifest: structuredClone(BASE_THEME_MANIFEST),
      errors: [`Invalid JSON syntax: ${err.message}`],
      warnings: [],
    };
  }
  return validateAndNormalizeTheme(parsed, BASE_THEME_MANIFEST, { strict: true });
}

export function exportThemeJson(manifest) {
  const { manifest: normalized } = validateAndNormalizeTheme(manifest, BASE_THEME_MANIFEST, { strict: false });
  return JSON.stringify(normalized, null, 2);
}

export const parseThemeJson = importThemeJson;
export const serializeThemeJson = exportThemeJson;
