import {
  DEFAULT_DYNAMIC_WALLPAPER_PARAMS,
  DEFAULT_SOLID_DARK_WALLPAPER_ID,
  DEFAULT_SOLID_LIGHT_WALLPAPER_ID,
  DYNAMIC_WALLPAPERS,
  SOLID_WALLPAPER_MAP,
  normalizeDynamicWallpaperParams,
} from './dynamicWallpapers.js';

export const WALLPAPER_DB_NAME = 'astraflux_wallpapers_db';
export const WALLPAPER_STORE_NAME = 'wallpapers';
export const WALLPAPER_META_KEY = 'astraflux_wallpaper_meta';
export const WALLPAPER_SLOTS_KEY = 'astraflux_wallpaper_slots_v1';
export const MAX_WALLPAPER_BYTES = 20 * 1024 * 1024;
export const MAX_DYNAMIC_WALLPAPER_BYTES = 2 * 1024 * 1024;
export const MAX_VIDEO_WALLPAPER_BYTES = 120 * 1024 * 1024;
export const ALLOWED_WALLPAPER_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/svg+xml',
];
export const ALLOWED_VIDEO_WALLPAPER_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
];
export const ALLOWED_DYNAMIC_WALLPAPER_ENGINES = [
  'svg',
  'webgl-optics',
  'canvas-ripple',
  'interactive-html',
];

export const DEPRECATED_BUILTIN_WALLPAPER_IDS = new Set([
  'mesh-studio',
  'mesh-cobalt',
  'grid-caliper',
  'prism-aurora',
  'liquid-mercury',
  'deep-crystal',
  'warm-glass-dawn',
  'mono-sculpture',
  'af-snow-peaks',
  'af-crimson-horizon',
  'af-crystal-emblem',
  'af-solar-eclipse',
  'af-chromatic-glitch',
  'af-emerald-prism',
  'af-gl-iris-sheets',
  'af-gl-astraflux-lenses',
]);

export const WALLPAPER_PRESETS = [
  {
    id: 'default',
    name: '默认纯色画布',
    category: 'builtin',
    isDefault: true,
    url: null,
    previewGradient: 'radial-gradient(circle at 22% 24%, rgba(96, 165, 250, 0.24), transparent 52%), radial-gradient(circle at 80% 76%, rgba(167, 139, 250, 0.2), transparent 50%), linear-gradient(135deg, #EEF2F7 0%, #E1E7F0 100%)',
  },
  ...DYNAMIC_WALLPAPERS.map((wp) => ({
    id: wp.id,
    name: wp.name,
    shortName: wp.shortName,
    category: 'builtin',
    engine: wp.engine,
    mode: wp.mode,
    bgHex: wp.bgHex,
    tags: wp.tags,
    defaultWordmark: Boolean(wp.defaultWordmark),
    isDefault: false,
    url: null,
    previewGradient: wp.previewGradient,
  })),
];

export const DEFAULT_WALLPAPER_META = {
  id: 'af-ripple-aurora-mist',
  name: '晨雾极光码',
  isDefault: true,
  blurPx: 0,
  brightnessPct: 97,
  dynamicParams: {
    ...DEFAULT_DYNAMIC_WALLPAPER_PARAMS,
    fontSize: 13,
    contrast: 1.0,
    speed: 1.25,
    rippleStrength: 1.0,
    hoverGlow: false,
    easterEggs: true,
  },
};

export const DEFAULT_DARK_WALLPAPER_META = {
  id: 'af-ripple-obsidian-flux',
  name: '曜石极客流',
  isDefault: true,
  blurPx: 0,
  brightnessPct: 97,
  dynamicParams: {
    ...DEFAULT_DYNAMIC_WALLPAPER_PARAMS,
    fontSize: 13,
    contrast: 1.0,
    speed: 1.25,
    rippleStrength: 1.0,
    hoverGlow: false,
    easterEggs: true,
  },
};

export function getDefaultWallpaperMetaForMode(mode = 'light') {
  const base = mode === 'dark' ? DEFAULT_DARK_WALLPAPER_META : DEFAULT_WALLPAPER_META;
  return {
    ...base,
    dynamicParams: { ...base.dynamicParams },
  };
}

export function clampWallpaperBlur(px) {
  const n = Number(px);
  if (!Number.isFinite(n)) return 0;
  return Math.min(32, Math.max(0, Math.round(n)));
}

export function clampWallpaperBrightness(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return DEFAULT_WALLPAPER_META.brightnessPct;
  return Math.min(150, Math.max(30, Math.round(n)));
}

export function normalizeWallpaperMeta(raw, mode = 'light') {
  const fallback = getDefaultWallpaperMetaForMode(mode);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const rawId = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallback.id;
  const hasCustomData = Boolean(raw.dataUrl || raw.objectUrl || raw.blob);
  const id = DEPRECATED_BUILTIN_WALLPAPER_IDS.has(rawId) && !hasCustomData ? fallback.id : rawId;
  const preset = WALLPAPER_PRESETS.find((p) => p.id === id);
  return {
    id,
    name:
      id === fallback.id && DEPRECATED_BUILTIN_WALLPAPER_IDS.has(rawId)
        ? fallback.name
        : typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim().slice(0, 80)
        : preset?.name || fallback.name,
    isDefault: id === fallback.id || id === 'default',
    blurPx: clampWallpaperBlur(raw.blurPx),
    brightnessPct: clampWallpaperBrightness(raw.brightnessPct),
    dynamicParams: normalizeDynamicWallpaperParams(raw.dynamicParams),
  };
}

export function normalizeWallpaperSlots(rawSlots, legacySingleMeta = null) {
  if (rawSlots && typeof rawSlots === 'object' && (rawSlots.light || rawSlots.dark)) {
    return {
      light: normalizeWallpaperMeta(rawSlots.light, 'light'),
      dark: normalizeWallpaperMeta(rawSlots.dark, 'dark'),
    };
  }

  // Migrate smoothly from legacy single-wallpaper storage
  if (legacySingleMeta && typeof legacySingleMeta === 'object' && legacySingleMeta.id) {
    const normalizedLight = normalizeWallpaperMeta(legacySingleMeta, 'light');
    const solidPreset = SOLID_WALLPAPER_MAP[normalizedLight.id];
    if (solidPreset) {
      const makeSolidMeta = (id) => {
        const target = SOLID_WALLPAPER_MAP[id];
        return target
          ? {
              id: target.id,
              name: target.name,
              isDefault:
                target.id === DEFAULT_SOLID_LIGHT_WALLPAPER_ID ||
                target.id === DEFAULT_SOLID_DARK_WALLPAPER_ID,
              blurPx: 0,
              brightnessPct: 100,
              dynamicParams: { ...DEFAULT_DYNAMIC_WALLPAPER_PARAMS },
            }
          : getDefaultWallpaperMetaForMode(id === DEFAULT_SOLID_DARK_WALLPAPER_ID ? 'dark' : 'light');
      };
      if (solidPreset.mode === 'light') {
        return {
          light: normalizedLight,
          dark: makeSolidMeta(DEFAULT_SOLID_DARK_WALLPAPER_ID),
        };
      }
      if (solidPreset.mode === 'dark') {
        return {
          light: makeSolidMeta(DEFAULT_SOLID_LIGHT_WALLPAPER_ID),
          dark: normalizeWallpaperMeta(legacySingleMeta, 'dark'),
        };
      }
    }
    const preset = WALLPAPER_PRESETS.find((p) => p.id === normalizedLight.id);
    // Built-in default light wallpaper -> pair with matching default dark wallpaper out of box
    if (normalizedLight.id === DEFAULT_WALLPAPER_META.id) {
      return {
        light: normalizedLight,
        dark: getDefaultWallpaperMetaForMode('dark'),
      };
    }
    if (preset?.mode === 'dark') {
      return {
        light: getDefaultWallpaperMetaForMode('light'),
        dark: normalizeWallpaperMeta(legacySingleMeta, 'dark'),
      };
    }
    if (preset?.mode === 'light') {
      return {
        light: normalizedLight,
        dark: getDefaultWallpaperMetaForMode('dark'),
      };
    }
    // Custom uploaded image or neutral default canvas -> preserve across both modes
    return {
      light: normalizedLight,
      dark: normalizeWallpaperMeta(legacySingleMeta, 'dark'),
    };
  }

  return {
    light: getDefaultWallpaperMetaForMode('light'),
    dark: getDefaultWallpaperMetaForMode('dark'),
  };
}

export function sanitizeSvgMarkup(rawSvg) {
  if (typeof rawSvg !== 'string') return '';
  let out = rawSvg.replace(/<\?xml[\s\S]*?\?>/gi, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '').trim();
  if (!/<svg[\s>]/i.test(out)) return '';
  // Strip executable or external-embedding SVG elements & inline event handlers
  out = out
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject\b[^>]*\/>/gi, '')
    .replace(/<(iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed)\b[^>]*\/>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
  // Ensure root <svg> stretches responsively without cropping when mounted full-bleed
  out = out.replace(/<svg\b([^>]*)>/i, (full, attrs) => {
    let nextAttrs = attrs;
    if (!/\bpreserveAspectRatio\s*=/i.test(nextAttrs)) {
      nextAttrs += ' preserveAspectRatio="xMidYMid slice"';
    }
    if (!/\bstyle\s*=/i.test(nextAttrs)) {
      nextAttrs += ' style="width:100%;height:100%;display:block;"';
    }
    return `<svg${nextAttrs}>`;
  });
  return out;
}

function readFileAsText(file) {
  if (typeof file?.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsText(file);
  });
}

function normalizeImportMode(rawMode) {
  return rawMode === 'light' || rawMode === 'dark' ? rawMode : 'dark';
}

function normalizeSafeBgHex(rawHex, mode) {
  if (typeof rawHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(rawHex.trim())) {
    return rawHex.trim();
  }
  return mode === 'light' ? '#EEF2F7' : '#0B0F17';
}

export function parseDynamicWallpaperManifest(rawText, fallbackName = '自定义动态壁纸') {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('壁纸 JSON 格式无效，无法解析');
  }
  const src =
    parsed?.wallpaper && typeof parsed.wallpaper === 'object'
      ? parsed.wallpaper
      : parsed?.customWallpaper && typeof parsed.customWallpaper === 'object'
      ? parsed.customWallpaper
      : parsed;
  if (!src || typeof src !== 'object') {
    throw new Error('壁纸 JSON 内容为空或结构无效');
  }
  const rawEngine = src.engine === 'webgl' ? 'webgl-optics' : String(src.engine || '').trim();
  if (!ALLOWED_DYNAMIC_WALLPAPER_ENGINES.includes(rawEngine)) {
    throw new Error('壁纸 JSON 缺少有效的 engine 字段（支持 svg / webgl-optics / canvas-ripple / interactive-html）');
  }
  const mode = normalizeImportMode(src.mode);
  const bgHex = normalizeSafeBgHex(src.bgHex, mode);
  const name =
    (typeof src.name === 'string' && src.name.trim()) ||
    fallbackName ||
    '自定义动态壁纸';
  const basePreset = {
    name: name.slice(0, 64),
    engine: rawEngine,
    mode,
    bgHex,
    previewGradient:
      typeof src.previewGradient === 'string' && src.previewGradient.trim() && !/url\(|expression|;/i.test(src.previewGradient)
        ? src.previewGradient.trim().slice(0, 240)
        : mode === 'light'
        ? 'linear-gradient(135deg, #EEF2FF 0%, #E0E7FF 100%)'
        : 'linear-gradient(135deg, #090D16 0%, #1E293B 100%)',
  };

  if (rawEngine === 'svg') {
    const svgMarkup = sanitizeSvgMarkup(src.svgMarkup || src.svg || '');
    if (svgMarkup) {
      return { ...basePreset, svgMarkup };
    }
    if (src.colors && typeof src.colors === 'object') {
      return { ...basePreset, colors: src.colors };
    }
    throw new Error('SVG 壁纸 JSON 必须提供有效的 svgMarkup 字段');
  }

  if (rawEngine === 'webgl-optics') {
    const frag = typeof src.frag === 'string' ? src.frag.trim() : '';
    if (!frag || !/\bvoid\s+main\s*\(/.test(frag)) {
      throw new Error('WebGL 壁纸 JSON 必须包含带 void main() 的 frag 片元着色器代码');
    }
    return { ...basePreset, frag };
  }

  if (rawEngine === 'canvas-ripple') {
    if (!Array.isArray(src.tiers) || src.tiers.length === 0) {
      throw new Error('代码涟漪壁纸 JSON 必须包含有效的 tiers 配色数组');
    }
    return {
      ...basePreset,
      bgTop: typeof src.bgTop === 'string' ? src.bgTop : bgHex,
      bgBottom: typeof src.bgBottom === 'string' ? src.bgBottom : bgHex,
      ringGlow: typeof src.ringGlow === 'string' ? src.ringGlow : 'rgba(59,130,246,0.22)',
      ringStroke: typeof src.ringStroke === 'string' ? src.ringStroke : 'rgba(59,130,246,0.40)',
      auroras: Array.isArray(src.auroras) ? src.auroras : [],
      tiers: src.tiers,
    };
  }

  const html = typeof src.html === 'string' ? src.html.trim() : '';
  if (!html) {
    throw new Error('交互 HTML 壁纸 JSON 必须提供非空 html 字段');
  }
  return { ...basePreset, html };
}

export function validateWallpaperFile(file) {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: '未检测到有效壁纸文件' };
  }
  const rawMime = String(file.type || '');
  const mime = rawMime.split(';')[0].trim().toLowerCase();
  const binaryImageMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/avif'];
  const videoMimes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];
  const svgMimes = ['image/svg+xml'];
  const jsonMimes = ['application/json', 'text/json'];
  const htmlMimes = ['text/html', 'application/xhtml+xml'];
  const allowedMimes = [...binaryImageMimes, ...videoMimes, ...svgMimes, ...jsonMimes, ...htmlMimes];
  const hasAllowedMime = allowedMimes.includes(mime);
  const unsupportedMsg = '仅支持 PNG / JPG / WEBP / AVIF / MP4 / WEBM / MOV / SVG / WebGL JSON / 交互 HTML 壁纸';

  const rawName = String(file.name || '');
  if (/[\u0000-\u001F\u007F]/.test(rawName)) {
    return { valid: false, error: unsupportedMsg };
  }
  const trimmedName = rawName.trim().toLowerCase();
  if (/[#?;+]/.test(trimmedName) || trimmedName.endsWith('.')) {
    return { valid: false, error: unsupportedMsg };
  }
  const hasDot = trimmedName.includes('.');
  const isBinaryExt = /\.(png|jpe?g|webp|avif)$/i.test(trimmedName);
  const isVideoExt = /\.(mp4|webm|mov|ogv)$/i.test(trimmedName);
  const isSvgExt = /\.svg$/i.test(trimmedName);
  const isJsonExt = /\.(json|af-wallpaper\.json)$/i.test(trimmedName);
  const isHtmlExt = /\.html?$/i.test(trimmedName);
  const hasAllowedExt = isBinaryExt || isVideoExt || isSvgExt || isJsonExt || isHtmlExt;

  if (hasDot && !hasAllowedExt) {
    return { valid: false, error: unsupportedMsg };
  }
  if (mime && !hasAllowedMime) {
    return { valid: false, error: unsupportedMsg };
  }
  if (!hasAllowedMime && !hasAllowedExt) {
    return { valid: false, error: unsupportedMsg };
  }
  // Enforce MIME/extension family consistency to block spoofed uploads
  if (mime && hasAllowedExt) {
    if (isBinaryExt && !binaryImageMimes.includes(mime)) {
      return { valid: false, error: '图片扩展名与文件 MIME 类型不匹配' };
    }
    if (isVideoExt && !videoMimes.includes(mime)) {
      return { valid: false, error: '视频扩展名与文件 MIME 类型不匹配' };
    }
    if (isSvgExt && !svgMimes.includes(mime)) {
      return { valid: false, error: 'SVG 扩展名与文件 MIME 类型不匹配' };
    }
    if (isJsonExt && !jsonMimes.includes(mime)) {
      return { valid: false, error: 'JSON 扩展名与文件 MIME 类型不匹配' };
    }
    if (isHtmlExt && !htmlMimes.includes(mime)) {
      return { valid: false, error: 'HTML 扩展名与文件 MIME 类型不匹配' };
    }
  }
  if (typeof file.size !== 'number' || !Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: '壁纸文件为空或体积无效' };
  }
  const isVideo = isVideoExt || videoMimes.includes(mime);
  const isDynamicDoc =
    isSvgExt || isJsonExt || isHtmlExt || svgMimes.includes(mime) || jsonMimes.includes(mime) || htmlMimes.includes(mime);
  const maxBytes = isVideo
    ? MAX_VIDEO_WALLPAPER_BYTES
    : isDynamicDoc
    ? MAX_DYNAMIC_WALLPAPER_BYTES
    : MAX_WALLPAPER_BYTES;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: isVideo
        ? '视频壁纸体积超过 120MB 上限'
        : isDynamicDoc
        ? '动态壁纸文件超过 2MB 上限'
        : '图片体积超过 20MB 上限',
    };
  }
  return { valid: true, error: null };
}

export function captureVideoPosterDataUrl(file) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    !file
  ) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    let tempUrl = null;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    const finish = (dataUrl) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {}
      if (tempUrl) {
        try {
          URL.revokeObjectURL(tempUrl);
        } catch {}
      }
      resolve(dataUrl || null);
    };

    const timer = setTimeout(() => finish(null), 3000);

    const captureFrame = () => {
      try {
        const vw = video.videoWidth || 0;
        const vh = video.videoHeight || 0;
        if (!vw || !vh) {
          finish(null);
          return;
        }
        const targetW = Math.min(480, vw);
        const targetH = Math.max(1, Math.round((targetW / vw) * vh));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        finish(dataUrl && dataUrl.startsWith('data:image/') ? dataUrl : null);
      } catch {
        finish(null);
      }
    };

    video.onloadeddata = () => {
      try {
        const seekTo =
          Number.isFinite(video.duration) && video.duration > 0.6
            ? Math.min(0.4, video.duration * 0.1)
            : 0;
        if (seekTo > 0.02) {
          video.onseeked = captureFrame;
          video.currentTime = seekTo;
        } else {
          captureFrame();
        }
      } catch {
        captureFrame();
      }
    };
    video.onerror = () => finish(null);

    try {
      tempUrl = URL.createObjectURL(file);
      video.src = tempUrl;
      video.load();
    } catch {
      finish(null);
    }
  });
}

function isIndexedDbAvailable() {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openWallpaperDb() {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(WALLPAPER_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(WALLPAPER_STORE_NAME)) {
        db.createObjectStore(WALLPAPER_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open wallpaper DB'));
  });
}

function readBlobAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader unavailable'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsDataURL(file);
  });
}

export function createWallpaperObjectUrl(record) {
  if (!record) return null;
  if (record.blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(record.blob);
  }
  if (typeof record.dataUrl === 'string' && record.dataUrl.startsWith('data:image/')) {
    return record.dataUrl;
  }
  return null;
}

export function revokeWallpaperObjectUrl(url) {
  if (typeof url === 'string' && url.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }
}

export async function listCustomWallpapers() {
  if (!isIndexedDbAvailable()) return [];
  try {
    const db = await openWallpaperDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(WALLPAPER_STORE_NAME, 'readonly');
      const store = tx.objectStore(WALLPAPER_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? req.result : [];
        items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function getCustomWallpaperById(id) {
  if (!id || !isIndexedDbAvailable()) return null;
  try {
    const db = await openWallpaperDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(WALLPAPER_STORE_NAME, 'readonly');
      const req = tx.objectStore(WALLPAPER_STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveCustomWallpaperFile(file) {
  const check = validateWallpaperFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const rawName = String(file.name || '自定义壁纸').trim();
  const cleanName = rawName
    .replace(/\.af-wallpaper\.json$/i, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .trim()
    .slice(0, 64) || '自定义壁纸';
  const id = `wp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const lowerName = rawName.toLowerCase();
  const rawMime = String(file.type || '').split(';')[0].trim().toLowerCase();

  let engine = 'image';
  let mimeType = file.type || 'image/png';
  let blobToStore = file;
  let presetData = null;
  let posterDataUrl = null;

  const isVideoFile =
    /\.(mp4|webm|mov|ogv)$/i.test(lowerName) || ALLOWED_VIDEO_WALLPAPER_MIME_TYPES.includes(rawMime);

  if (isVideoFile) {
    engine = 'video';
    mimeType =
      rawMime ||
      (lowerName.endsWith('.webm')
        ? 'video/webm'
        : lowerName.endsWith('.mov')
        ? 'video/quicktime'
        : lowerName.endsWith('.ogv')
        ? 'video/ogg'
        : 'video/mp4');
    posterDataUrl = await captureVideoPosterDataUrl(file);
  } else if (lowerName.endsWith('.svg') || rawMime === 'image/svg+xml') {
    const text = await readFileAsText(file);
    const svgMarkup = sanitizeSvgMarkup(text);
    if (!svgMarkup) {
      throw new Error('SVG 文件内容无效，未包含合法 <svg> 根节点');
    }
    engine = 'svg';
    mimeType = 'image/svg+xml';
    presetData = {
      id,
      name: cleanName,
      engine: 'svg',
      mode: 'dark',
      bgHex: '#0B0F17',
      svgMarkup,
    };
    blobToStore = typeof Blob !== 'undefined' ? new Blob([svgMarkup], { type: 'image/svg+xml' }) : file;
  } else if (lowerName.endsWith('.json') || rawMime === 'application/json' || rawMime === 'text/json') {
    const text = await readFileAsText(file);
    const manifest = parseDynamicWallpaperManifest(text, cleanName);
    engine = manifest.engine;
    mimeType = 'application/json';
    presetData = { ...manifest, id };
    blobToStore = typeof Blob !== 'undefined' ? new Blob([text], { type: 'application/json' }) : null;
  } else if (/\.html?$/i.test(lowerName) || rawMime === 'text/html' || rawMime === 'application/xhtml+xml') {
    const text = (await readFileAsText(file)).trim();
    if (!text) {
      throw new Error('交互 HTML 壁纸内容为空');
    }
    engine = 'interactive-html';
    mimeType = 'text/html';
    presetData = {
      id,
      name: cleanName,
      engine: 'interactive-html',
      mode: 'dark',
      bgHex: '#0B0F17',
      previewGradient: 'linear-gradient(135deg, #090D16 0%, #1E293B 50%, #312E81 100%)',
      html: text,
    };
    blobToStore = typeof Blob !== 'undefined' ? new Blob([text], { type: 'text/html' }) : null;
  }

  const record = {
    id,
    name: presetData?.name || cleanName,
    engine,
    mode: presetData?.mode || null,
    bgHex: presetData?.bgHex || null,
    previewGradient: presetData?.previewGradient || null,
    posterDataUrl,
    presetData,
    mimeType,
    blob: blobToStore,
    createdAt: Date.now(),
  };

  if (isIndexedDbAvailable()) {
    try {
      const db = await openWallpaperDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(WALLPAPER_STORE_NAME, 'readwrite');
        tx.objectStore(WALLPAPER_STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
      });
      return {
        ...record,
        objectUrl:
          engine === 'image' || engine === 'svg' || engine === 'video'
            ? createWallpaperObjectUrl(record)
            : null,
      };
    } catch {
      // Fallback to in-memory/dataUrl below
    }
  }

  if (engine === 'video' && blobToStore) {
    return {
      ...record,
      objectUrl: createWallpaperObjectUrl(record),
    };
  }
  if (engine === 'image' && blobToStore) {
    const dataUrl = await readBlobAsDataUrl(blobToStore);
    return {
      ...record,
      dataUrl,
      objectUrl: dataUrl,
    };
  }
  return {
    ...record,
    objectUrl: null,
  };
}

export async function saveBundledThemeWallpaper(id, bundledWallpaper, fallbackName = '主题内置壁纸') {
  if (!id || !bundledWallpaper || typeof bundledWallpaper !== 'object') return null;
  const wpName = (bundledWallpaper.name || fallbackName || '主题内置壁纸').trim().slice(0, 64);
  const wpMode = bundledWallpaper.mode === 'light' || bundledWallpaper.mode === 'dark' ? bundledWallpaper.mode : 'dark';
  const wpBgHex = normalizeSafeBgHex(bundledWallpaper.bgHex, wpMode);

  let record = null;
  if (typeof bundledWallpaper.svgMarkup === 'string' && bundledWallpaper.svgMarkup.trim()) {
    const svgMarkup = sanitizeSvgMarkup(bundledWallpaper.svgMarkup);
    if (!svgMarkup) return null;
    const blob = typeof Blob !== 'undefined' ? new Blob([svgMarkup], { type: 'image/svg+xml' }) : null;
    record = {
      id,
      name: wpName,
      engine: 'svg',
      mode: wpMode,
      bgHex: wpBgHex,
      previewGradient: null,
      posterDataUrl: null,
      presetData: {
        id,
        name: wpName,
        engine: 'svg',
        mode: wpMode,
        bgHex: wpBgHex,
        svgMarkup,
      },
      mimeType: 'image/svg+xml',
      blob,
      createdAt: Date.now(),
    };
  } else if (typeof bundledWallpaper.dataUrl === 'string' && bundledWallpaper.dataUrl.trim()) {
    const dataUrl = bundledWallpaper.dataUrl.trim();
    const mimeMatch = dataUrl.match(/^data:(image\/[a-z0-9.+-]+)(?:;|,)/i);
    const mimeType = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/png';
    let blob = null;
    try {
      if (typeof Blob !== 'undefined' && typeof atob === 'function' && /;base64,/i.test(dataUrl)) {
        const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        blob = new Blob([bytes], { type: mimeType });
      }
    } catch {
      blob = null;
    }
    record = {
      id,
      name: wpName,
      engine: 'image',
      mode: wpMode,
      bgHex: wpBgHex,
      previewGradient: null,
      posterDataUrl: dataUrl,
      presetData: null,
      mimeType,
      blob,
      dataUrl,
      createdAt: Date.now(),
    };
  }

  if (!record) return null;

  if (isIndexedDbAvailable()) {
    try {
      const db = await openWallpaperDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(WALLPAPER_STORE_NAME, 'readwrite');
        tx.objectStore(WALLPAPER_STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
      });
    } catch {
      // Non-fatal: still return in-memory wallpaper record
    }
  }

  const objectUrl = record.blob ? createWallpaperObjectUrl(record) : record.dataUrl || null;
  return {
    ...record,
    objectUrl: objectUrl || record.dataUrl || null,
  };
}

export async function removeCustomWallpaperById(id) {
  if (!id || !isIndexedDbAvailable()) return false;
  try {
    const db = await openWallpaperDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(WALLPAPER_STORE_NAME, 'readwrite');
      tx.objectStore(WALLPAPER_STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}
