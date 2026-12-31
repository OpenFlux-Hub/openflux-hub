/**
 * OpenFlux Hub 壁纸定义与渲染构建器
 * 包含：
 * - 4 套纯色极简零 GPU 壁纸 (SOLID_WALLPAPERS, engine: 'solid')
 * - 6 套交互式代码涟漪动态壁纸 (engine: 'canvas-ripple')
 * - 4 套 SVG + CSS 动态液态玻璃壁纸 (engine: 'svg')
 * - 4 套 WebGL 光学液态玻璃壁纸 (engine: 'webgl-optics')
 * - 8 套 WebGL 液态玻璃 Logo 壁纸 (engine: 'webgl-logo')
 */

export const DEFAULT_SOLID_LIGHT_WALLPAPER_ID = 'solid-pure-white';
export const DEFAULT_SOLID_DARK_WALLPAPER_ID = 'solid-deep-charcoal';

export const SOLID_WALLPAPERS = [
  {
    id: 'solid-pure-white',
    name: '极简素白',
    shortName: '极简素白',
    engine: 'solid',
    tone: 'light',
    mode: 'light',
    color: '#F4F5F7',
    bgHex: '#F4F5F7',
    tags: '浅色 · 零 GPU 极简素白纯色画布 · 默认工作室底色',
    previewGradient: 'linear-gradient(135deg, #F4F5F7 0%, #F4F5F7 100%)',
  },
  {
    id: 'solid-warm-stone',
    name: '暖砂浅灰',
    shortName: '暖砂浅灰',
    engine: 'solid',
    tone: 'light',
    mode: 'light',
    color: '#F2F1EE',
    bgHex: '#F2F1EE',
    tags: '浅色 · 零 GPU 暖砂浅灰纯色画布 · 温润低眩光纸感底色',
    previewGradient: 'linear-gradient(135deg, #F2F1EE 0%, #F2F1EE 100%)',
  },
  {
    id: 'solid-deep-charcoal',
    name: '深邃素炭',
    shortName: '深邃素炭',
    engine: 'solid',
    tone: 'dark',
    mode: 'dark',
    color: '#111318',
    bgHex: '#111318',
    tags: '深色 · 零 GPU 深邃素炭纯色画布 · 夜间高专注纯炭底',
    previewGradient: 'linear-gradient(135deg, #111318 0%, #111318 100%)',
  },
  {
    id: 'solid-obsidian-matte',
    name: '石墨夜黑',
    shortName: '石墨夜黑',
    engine: 'solid',
    tone: 'dark',
    mode: 'dark',
    color: '#16181D',
    bgHex: '#16181D',
    tags: '深色 · 零 GPU 石墨夜黑纯色画布 · 沉稳哑光暗灰底色',
    previewGradient: 'linear-gradient(135deg, #16181D 0%, #16181D 100%)',
  },
];

export const SOLID_WALLPAPER_MAP = Object.fromEntries(
  SOLID_WALLPAPERS.map((wp) => [wp.id, wp])
);

export const DEFAULT_DYNAMIC_WALLPAPER_PARAMS = {
  refract: 1.0,
  dispersion: 1.0,
  speed: 1.25,
  parallax: 0.4,
  logoSize: 0.92,
  wordmark: null,
  paused: false,
  fontSize: 13,
  contrast: 1.0,
  rippleStrength: 1.0,
  hoverGlow: false,
  easterEggs: true,
};

export const CODE_RIPPLE_GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+-=*/:<>{}[]#$%';
export const CODE_RIPPLE_EASTER_WORDS = ['OPENFLUX', 'SU66MAX', '8000HZ', 'EVERGLIDE', 'KUTAZE', 'HUB', 'FLUX', '8K'];

function clampFinite(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Number(Math.min(max, Math.max(min, n)).toFixed(3));
}

export function normalizeDynamicWallpaperParams(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DYNAMIC_WALLPAPER_PARAMS };
  }
  return {
    refract: clampFinite(raw.refract, 0, 2.5, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.refract),
    dispersion: clampFinite(raw.dispersion, 0, 2.5, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.dispersion),
    speed: clampFinite(raw.speed, 0, 3.0, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.speed),
    parallax: clampFinite(raw.parallax, 0, 1.5, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.parallax),
    logoSize: clampFinite(raw.logoSize, 0.5, 1.4, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.logoSize),
    wordmark: typeof raw.wordmark === 'boolean' ? raw.wordmark : null,
    paused: Boolean(raw.paused),
    fontSize: clampFinite(raw.fontSize, 10, 20, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.fontSize),
    contrast: clampFinite(raw.contrast, 0.5, 1.8, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.contrast),
    rippleStrength: clampFinite(raw.rippleStrength, 0.3, 1.8, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.rippleStrength),
    hoverGlow: typeof raw.hoverGlow === 'boolean' ? raw.hoverGlow : DEFAULT_DYNAMIC_WALLPAPER_PARAMS.hoverGlow,
    easterEggs: typeof raw.easterEggs === 'boolean' ? raw.easterEggs : DEFAULT_DYNAMIC_WALLPAPER_PARAMS.easterEggs,
  };
}

export const VERT_SRC = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

export const GLSL_OPTICS_COMMON = `
  precision highp float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_refract;
  uniform float u_dispersion;
  uniform float u_parallax;

  float dither(vec2 fragCoord) {
    vec3 p3 = fract(vec3(fragCoord.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    float n = fract((p3.x + p3.y) * p3.z);
    return (n - 0.5) / 255.0;
  }

  vec3 spectralGlow(float t) {
    vec3 c = 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
    return c;
  }

  float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
  }
`;

/**
 * Resolves a custom or built-in WebGL fragment shader string.
 * Standalone shaders defining `u_res` or `precision` are preserved verbatim;
 * compact shaders omit boilerplate and automatically inherit `GLSL_OPTICS_COMMON`.
 */
export function resolveWebglFragmentSource(frag) {
  if (typeof frag !== 'string') return '';
  const trimmed = frag.trim();
  if (!trimmed) return '';
  if (/\buniform\s+vec2\s+u_res\b/.test(trimmed) || /\bprecision\s+(highp|mediump|lowp)\s+float\b/.test(trimmed)) {
    return trimmed;
  }
  return `${GLSL_OPTICS_COMMON}\n${trimmed}`;
}

const GLSL_LOGO_COMMON = `
  precision highp float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_refract;
  uniform float u_dispersion;
  uniform float u_logoSize;
  uniform float u_wordmark;
  uniform sampler2D u_wordmarkTex;

  float dither(vec2 fc) {
    vec3 p3 = fract(vec3(fc.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return (fract((p3.x + p3.y) * p3.z) - 0.5) / 255.0;
  }

  vec3 spectralGlow(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  vec3 sdCapsuleData(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    vec2 rel = pa - ba * h;
    return vec3(length(rel) - r, rel / r);
  }

  vec3 sdAstraLogoData(vec2 uv, float t, float scale) {
    vec2 center = vec2(0.055, 0.0);
    vec2 p = (uv - center) / max(scale, 0.25);

    float r = 0.088;
    vec3 c1 = sdCapsuleData(p, vec2(-0.215,  0.118), vec2( 0.075,  0.118), r);
    vec3 c2 = sdCapsuleData(p, vec2(-0.075, -0.118), vec2( 0.215, -0.118), r);
    vec3 res = (c1.x < c2.x) ? c1 : c2;
    return vec3(res.x * scale, res.yz);
  }

  float sdAstraLogo(vec2 uv, float t, float scale) {
    return sdAstraLogoData(uv, t, scale).x;
  }

  vec3 sdAstraLogoTiltedData(vec2 uv, float scale, float angle) {
    vec2 center = vec2(0.02, 0.0);
    vec2 p = (uv - center) / max(scale, 0.25);

    float ca = cos(angle), sa = sin(angle);
    vec2 q = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);

    float r = 0.088;
    vec3 c1 = sdCapsuleData(q, vec2(-0.215,  0.118), vec2( 0.075,  0.118), r);
    vec3 c2 = sdCapsuleData(q, vec2(-0.075, -0.118), vec2( 0.215, -0.118), r);
    vec3 res = (c1.x < c2.x) ? c1 : c2;

    vec2 uLocal = res.yz;
    vec2 uWorld = vec2(uLocal.x * ca - uLocal.y * sa, uLocal.x * sa + uLocal.y * ca);
    return vec3(res.x * scale, uWorld);
  }

  float sampleWordmark(vec2 uv) {
    if (u_wordmark < 0.01) return 0.0;
    vec2 center = vec2(0.055, 0.0);
    vec2 wuv = (uv - center) * vec2(0.56, -0.96) + 0.5;
    if (wuv.x < 0.0 || wuv.x > 1.0 || wuv.y < 0.0 || wuv.y > 1.0) return 0.0;
    return texture2D(u_wordmarkTex, wuv).a * u_wordmark;
  }
`;

const GLSL_LOGO_COMPOSITOR = `
  vec3 renderLogoGlass(
    vec2 uv, float t, float aa,
    vec3 baseCol,
    vec3 bodyTint,
    vec3 rimTintA,
    vec3 rimTintB,
    float bodyOpacity,
    float shadowStrength,
    float specStrength,
    float isDark
  ) {
    vec3 logoData = sdAstraLogoData(uv, t, u_logoSize);
    float d = logoData.x;
    float mask = smoothstep(aa, -aa, d);

    float dShadow = sdAstraLogo(uv - vec2(0.014, -0.024) * u_logoSize, t, u_logoSize);
    float shadow = smoothstep(0.085 * u_logoSize, -0.01, dShadow) * (1.0 - mask);
    vec3 col = baseCol * (1.0 - shadow * shadowStrength);

    if (mask > 0.001) {
      vec2 u = logoData.yz;
      float rho = length(u);
      if (rho > 1.0) {
        u /= rho;
        rho = 1.0;
      }

      float rNorm = 0.088 * u_logoSize;
      float depth = max(-d, 0.0);
      float bevel = exp(-depth / (rNorm * 0.28));
      vec2 nxy = u * (0.34 + 0.66 * bevel);
      float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.05));
      vec3 N = normalize(vec3(nxy, nz));

      float baseShift = (0.022 + 0.072 * bevel) * u_refract * u_logoSize;
      float dispShift = (0.005 + 0.022 * bevel) * u_dispersion * u_logoSize;

      vec3 refr;
      refr.r = evalScene(uv - u * (baseShift + dispShift), t, aa * 1.35).r;
      refr.g = evalScene(uv - u * baseShift, t, aa * 1.35).g;
      refr.b = evalScene(uv - u * (baseShift - dispShift), t, aa * 1.35).b;

      float sweepPos = sin(t * 0.45) * 0.55;
      float sweepBand = exp(-pow((uv.x * 0.85 + uv.y * 0.55 - sweepPos) * 5.2, 2.0));
      float fresnel = pow(1.0 - max(N.z, 0.0), 2.4);

      vec3 L1 = normalize(vec3(-0.55, 0.75, 0.55));
      vec3 L2 = normalize(vec3(0.65, -0.55, 0.45));
      float spec1 = pow(max(dot(N, L1), 0.0), 22.0);
      float spec2 = pow(max(dot(N, L2), 0.0), 14.0);

      vec3 glass = mix(refr, bodyTint, bodyOpacity * (0.45 + 0.55 * (1.0 - bevel)));

      float rimLine = exp(-depth / (rNorm * 0.075));
      float warmMix = smoothstep(-0.6, 0.6, u.x - u.y * 0.5);
      vec3 rimCol = mix(rimTintA, rimTintB, warmMix);

      float angle = atan(u.y, u.x + 1e-6) / 6.28318;
      vec3 prism = spectralGlow(angle + t * 0.06) * bevel * smoothstep(0.10, 0.60, rho) * 0.34 * u_dispersion;

      glass += rimCol * (fresnel * 0.62 + rimLine * 0.72) * specStrength;
      glass += prism * (isDark > 0.5 ? 0.95 : 0.65);
      glass += vec3(1.0) * (spec1 * 0.85 + spec2 * 0.28 + sweepBand * (0.16 + 0.24 * fresnel)) * specStrength;

      if (isDark < 0.5) {
        glass = mix(glass, bodyTint * 0.72, exp(-depth / (rNorm * 0.14)) * 0.24);
      }

      col = mix(col, glass, mask);
    }
    return col;
  }
`;

const GLSL_TILTED_MACRO_COMPOSITOR = `
  vec3 renderTiltedMacroGlass(
    vec2 uv, float t, float aa,
    vec3 baseCol,
    vec3 bodyBright,
    vec3 bodyDeep,
    vec3 rimBright,
    vec3 rimCool,
    float bodyOpacity,
    float shadowStrength,
    float isDark
  ) {
    float angle = 0.5934;
    float macroScale = u_logoSize * 1.38;
    vec3 logoData = sdAstraLogoTiltedData(uv, macroScale, angle);
    float d = logoData.x;
    float mask = smoothstep(aa, -aa, d);

    float dShClose = sdAstraLogoTiltedData(uv - vec2(0.010, -0.018) * macroScale, macroScale, angle).x;
    float dShFar   = sdAstraLogoTiltedData(uv - vec2(0.026, -0.046) * macroScale, macroScale, angle).x;
    float shClose  = smoothstep(0.055 * macroScale, -0.012, dShClose);
    float shFar    = smoothstep(0.155 * macroScale, -0.020, dShFar);
    float shadow   = (shClose * 0.52 + shFar * 0.48) * (1.0 - mask);
    vec3 shTint    = (isDark > 0.5) ? vec3(0.008, 0.014, 0.028) : vec3(0.70, 0.78, 0.88);
    vec3 col       = mix(baseCol, baseCol * (1.0 - shadowStrength) + shTint * (shadowStrength * 0.32), shadow);

    if (mask > 0.001) {
      vec2 u = logoData.yz;
      float rho = length(u);
      if (rho > 1.0) {
        u /= rho;
        rho = 1.0;
      }

      float rNorm = 0.088 * macroScale;
      float depth = max(-d, 0.0);

      float bevel = exp(-depth / (rNorm * 0.24));
      vec2 nxy = u * (0.28 + 0.72 * bevel);
      float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.06));
      vec3 N = normalize(vec3(nxy, nz));

      float baseShift = (0.018 + 0.068 * bevel) * u_refract * macroScale;
      float dispShift = (0.004 + 0.018 * bevel) * u_dispersion * macroScale;

      vec3 refr;
      refr.r = evalScene(uv - u * (baseShift + dispShift), t, aa * 1.35).r;
      refr.g = evalScene(uv - u * baseShift, t, aa * 1.35).g;
      refr.b = evalScene(uv - u * (baseShift - dispShift), t, aa * 1.35).b;

      float diagCoord  = uv.x * 0.829 + uv.y * 0.559;
      float crossCoord = -uv.x * 0.559 + uv.y * 0.829;
      float breath     = 0.5 + 0.5 * sin(t * 0.42);
      float sweepPos   = sin(t * 0.34) * 0.52;
      float sweepGlow  = exp(-pow((diagCoord - sweepPos) * 3.0, 2.0));

      vec3 Lkey  = normalize(vec3(-0.56, 0.72, 0.62));
      vec3 Lfill = normalize(vec3(0.58, -0.62, 0.48));
      float diffKey   = clamp(dot(N, Lkey) * 0.5 + 0.5, 0.0, 1.0);
      float softSpec  = pow(max(dot(N, Lkey), 0.0), 6.2);
      float crispSpec = pow(max(dot(N, Lkey), 0.0), 26.0);
      float backSpec  = pow(max(dot(N, Lfill), 0.0), 10.0);

      float bodyGrad = clamp(diffKey * 0.70 + (0.5 + crossCoord * 0.85) * 0.30, 0.0, 1.0);
      vec3 bodyCol = mix(bodyDeep, bodyBright, smoothstep(0.10, 0.92, bodyGrad));
      vec3 glass = mix(refr, bodyCol, bodyOpacity * (0.55 + 0.45 * (1.0 - bevel * 0.62)));

      if (isDark > 0.5) {
        glass += vec3(0.44, 0.56, 0.72) * softSpec * (0.30 + 0.08 * breath);
        glass += vec3(0.76, 0.88, 1.00) * crispSpec * 0.24;
        glass += vec3(0.30, 0.50, 0.76) * sweepGlow * (0.07 + 0.14 * bevel);
      } else {
        glass = mix(glass, vec3(1.0, 1.0, 1.0), softSpec * (0.54 + 0.10 * breath));
        glass += vec3(1.0, 1.0, 1.0) * crispSpec * 0.32;
        glass += vec3(0.95, 0.98, 1.00) * sweepGlow * (0.08 + 0.12 * bevel);
      }

      float fresnel = pow(1.0 - max(N.z, 0.0), 2.5);
      float outerHairline = exp(-depth / (rNorm * 0.040));
      float innerGlowRim  = exp(-depth / (rNorm * 0.16));
      float rimSide = smoothstep(-0.55, 0.55, u.x - u.y * 0.75);
      vec3 rimCol = mix(rimBright, rimCool, rimSide);

      float ang = atan(u.y, u.x + 1e-6) / 6.28318;
      vec3 prism = spectralGlow(ang + t * 0.05) * bevel * smoothstep(0.25, 0.85, rho) * 0.20 * u_dispersion;

      if (isDark > 0.5) {
        glass += rimCol * (outerHairline * 0.68 + fresnel * 0.32 + innerGlowRim * 0.12);
        glass += vec3(0.35, 0.55, 0.78) * backSpec * 0.18;
        glass += prism * 0.60;
      } else {
        vec3 lightRimEdge = mix(vec3(1.0, 1.0, 1.0), vec3(0.66, 0.80, 0.97), rimSide);
        glass = mix(glass, lightRimEdge, outerHairline * 0.80);
        glass += vec3(1.0) * fresnel * (1.0 - rimSide) * 0.25;
        glass += prism * 0.38;
      }

      col = mix(col, glass, mask);
    }
    return col;
  }
`;

function drawSpacedText(ctx, text, cx, cy, spacing) {
  const chars = text.split('');
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x + widths[i] / 2, cy);
    x += widths[i] + spacing;
  }
}

export function drawWordmarkCanvas(canvas) {
  if (!canvas) return null;
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '800 108px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
  drawSpacedText(ctx, 'OPENFLUX', 512, 224, 14);

  ctx.font = '600 32px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
  drawSpacedText(ctx, 'GAMING HUB', 512, 310, 22);
  return canvas;
}

import { buildRog20thWallpaperSvg } from './rog20thSvg.js';

export function buildSvgWallpaperMarkup(preset, uid = 'af-wp') {
  if (typeof preset?.svgBuilder === 'function') {
    return preset.svgBuilder(uid);
  }
  if (typeof preset?.svgMarkup === 'string' && preset.svgMarkup.trim()) {
    return preset.svgMarkup;
  }
  const c = preset?.colors;
  if (!c) return '';
  return `<svg id="${uid}-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block;">
  <defs>
    <linearGradient id="${uid}-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.bgStart}" />
      <stop offset="52%" stop-color="${c.bgMid}" />
      <stop offset="100%" stop-color="${c.bgEnd}" />
    </linearGradient>
    <radialGradient id="${uid}-orb1" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${c.orb1}" stop-opacity="${c.orb1Op}" />
      <stop offset="55%" stop-color="${c.orb1}" stop-opacity="${(c.orb1Op * 0.35).toFixed(3)}" />
      <stop offset="100%" stop-color="${c.orb1}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="${uid}-orb2" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${c.orb2}" stop-opacity="${c.orb2Op}" />
      <stop offset="60%" stop-color="${c.orb2}" stop-opacity="${(c.orb2Op * 0.3).toFixed(3)}" />
      <stop offset="100%" stop-color="${c.orb2}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="${uid}-orb3" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${c.orb3}" stop-opacity="${c.orb3Op}" />
      <stop offset="65%" stop-color="${c.orb3}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="${uid}-glass-top" x1="8%" y1="5%" x2="92%" y2="95%">
      <stop offset="0%" stop-color="${c.glassTopA}" />
      <stop offset="48%" stop-color="${c.glassTopB}" />
      <stop offset="100%" stop-color="${c.glassTopC}" />
    </linearGradient>
    <linearGradient id="${uid}-glass-bot" x1="12%" y1="8%" x2="88%" y2="92%">
      <stop offset="0%" stop-color="${c.glassBotA}" />
      <stop offset="52%" stop-color="${c.glassBotB}" />
      <stop offset="100%" stop-color="${c.glassBotC}" />
    </linearGradient>
    <linearGradient id="${uid}-rim-a" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.rim1}" stop-opacity="0.95" />
      <stop offset="28%" stop-color="${c.rim2}" stop-opacity="0.65" />
      <stop offset="58%" stop-color="${c.rim3}" />
      <stop offset="85%" stop-color="${c.rim4}" stop-opacity="0.55" />
      <stop offset="100%" stop-color="${c.rim1}" stop-opacity="0.85" />
    </linearGradient>
    <linearGradient id="${uid}-rim-b" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${c.rim4}" stop-opacity="0.88" />
      <stop offset="35%" stop-color="${c.rim3}" />
      <stop offset="72%" stop-color="${c.rim2}" stop-opacity="0.62" />
      <stop offset="100%" stop-color="${c.rim1}" stop-opacity="0.92" />
    </linearGradient>
    <linearGradient id="${uid}-arc-fill" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.arcFillA}" />
      <stop offset="50%" stop-color="${c.arcFillB}" />
      <stop offset="100%" stop-color="${c.arcFillA}" stop-opacity="0.25" />
    </linearGradient>
    <linearGradient id="${uid}-arc-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${c.arcStrokeA}" stop-opacity="0" />
      <stop offset="25%" stop-color="${c.arcStrokeA}" stop-opacity="0.85" />
      <stop offset="65%" stop-color="${c.arcStrokeB}" stop-opacity="0.7" />
      <stop offset="100%" stop-color="${c.arcStrokeA}" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="${uid}-sheen" x1="0%" y1="0%" x2="100%" y2="25%">
      <stop offset="0%" stop-color="${c.sheenColor}" stop-opacity="0" />
      <stop offset="45%" stop-color="${c.sheenColor}" stop-opacity="${c.sheenOp}" />
      <stop offset="55%" stop-color="${c.sheenColor}" stop-opacity="${(c.sheenOp * 0.7).toFixed(3)}" />
      <stop offset="100%" stop-color="${c.sheenColor}" stop-opacity="0" />
    </linearGradient>
    <filter id="${uid}-ao" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="38" stdDeviation="34" flood-color="${c.shadowColor}" flood-opacity="${c.shadowOp}" />
    </filter>
    <filter id="${uid}-soft-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="24" />
    </filter>
    <filter id="${uid}-noise">
      <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <clipPath id="${uid}-clip-top">
      <rect x="280" y="210" width="980" height="310" rx="155" />
    </clipPath>
    <clipPath id="${uid}-clip-bot">
      <rect x="660" y="555" width="980" height="310" rx="155" />
    </clipPath>
  </defs>
  <rect width="1920" height="1080" fill="url(#${uid}-bg)" />
  <g class="af-wp-ambient">
    <ellipse cx="460" cy="280" rx="680" ry="520" fill="url(#${uid}-orb1)" />
    <ellipse cx="1480" cy="780" rx="740" ry="560" fill="url(#${uid}-orb2)" />
    <ellipse cx="1160" cy="240" rx="560" ry="420" fill="url(#${uid}-orb3)" />
  </g>
  <g class="af-wp-arc">
    <path d="M -160 880 C 320 220, 1180 60, 2120 420 L 2120 690 C 1220 340, 420 490, -160 1120 Z" fill="url(#${uid}-arc-fill)" stroke="url(#${uid}-arc-stroke)" stroke-width="2.2" opacity="0.85" />
    <path d="M -120 960 C 380 310, 1210 150, 2080 510" fill="none" stroke="url(#${uid}-arc-stroke)" stroke-width="1.4" opacity="0.7" />
  </g>
  <g transform="rotate(-14 960 540)">
    <g class="af-wp-float-a" filter="url(#${uid}-ao)">
      <rect x="280" y="210" width="980" height="310" rx="155" fill="url(#${uid}-glass-top)" />
      <g clip-path="url(#${uid}-clip-top)">
        <rect class="af-wp-sheen" x="340" y="160" width="420" height="420" rx="180" fill="url(#${uid}-sheen)" transform="rotate(18 550 370)" />
        <rect x="288" y="218" width="964" height="294" rx="147" fill="none" stroke="${c.rim1}" stroke-opacity="0.32" stroke-width="5" filter="url(#${uid}-soft-glow)" />
      </g>
      <rect x="281.5" y="211.5" width="977" height="307" rx="153.5" fill="none" stroke="url(#${uid}-rim-a)" stroke-width="3" />
    </g>
    <g class="af-wp-float-b" filter="url(#${uid}-ao)">
      <rect x="660" y="555" width="980" height="310" rx="155" fill="url(#${uid}-glass-bot)" />
      <g clip-path="url(#${uid}-clip-bot)">
        <rect class="af-wp-sheen" x="920" y="500" width="460" height="420" rx="180" fill="url(#${uid}-sheen)" transform="rotate(-16 1150 710)" />
        <rect x="668" y="563" width="964" height="294" rx="147" fill="none" stroke="${c.rim1}" stroke-opacity="0.28" stroke-width="5" filter="url(#${uid}-soft-glow)" />
      </g>
      <rect x="661.5" y="556.5" width="977" height="307" rx="153.5" fill="none" stroke="url(#${uid}-rim-b)" stroke-width="3" />
    </g>
  </g>
  <g class="af-wp-arc">
    <path d="M -80 260 C 480 680, 1280 920, 2060 720" fill="none" stroke="url(#${uid}-arc-stroke)" stroke-width="2" opacity="0.55" />
  </g>
  <rect width="1920" height="1080" filter="url(#${uid}-noise)" opacity="${c.noiseOp}" style="mix-blend-mode: overlay; pointer-events: none;" />
</svg>`;
}

export const DYNAMIC_WALLPAPERS = [
  // =========================================================================
  // 1. 6 套交互式代码涟漪动态壁纸 (engine: 'canvas-ripple')
  // =========================================================================
  {
    id: 'af-ripple-aurora-mist',
    name: '晨雾极光码',
    shortName: '晨雾极光码',
    engine: 'canvas-ripple',
    mode: 'light',
    bgHex: '#F8FAFF',
    bgTop: '#FCFDFE',
    bgBottom: '#EDF3FF',
    tags: '浅色 · 纯净留白与底部钴蓝极光 · 悬停柔焦虚化 + 点击涟漪',
    previewGradient: 'linear-gradient(135deg, #FFFFFF 0%, #93C5FD 55%, #6366F1 100%)',
    auroras: [
      { x: 0.14, y: 0.96, r: 0.56, inner: 'rgba(59, 130, 246, 0.52)', mid: 'rgba(99, 102, 241, 0.22)' },
      { x: 0.56, y: 1.02, r: 0.62, inner: 'rgba(139, 92, 246, 0.34)', mid: 'rgba(56, 189, 248, 0.14)' },
      { x: 0.92, y: 0.88, r: 0.50, inner: 'rgba(56, 189, 248, 0.36)', mid: 'rgba(168, 85, 247, 0.12)' },
      { x: 0.78, y: 0.42, r: 0.42, inner: 'rgba(199, 210, 254, 0.24)', mid: 'rgba(244, 114, 182, 0.08)' },
    ],
    tiers: [
      { color: '#CBD5E1', weight: 400 },
      { color: '#94A3B8', weight: 500 },
      { color: '#64748B', weight: 500 },
      { color: '#4F46E5', weight: 600 },
      { color: '#C026D3', weight: 600 },
      { color: '#2563EB', weight: 700 },
    ],
    ringStroke: 'rgba(59, 130, 246, 0.32)',
    ringGlow: 'rgba(168, 85, 247, 0.16)',
    hoverHaloInner: 'rgba(59, 130, 246, 0.17)',
    hoverHaloOuter: 'rgba(168, 85, 247, 0.08)',
    baseVisibility: 0.10,
  },
  {
    id: 'af-ripple-obsidian-flux',
    name: '曜石星流码',
    shortName: '曜石星流码',
    engine: 'canvas-ripple',
    mode: 'dark',
    bgHex: '#050814',
    bgTop: '#050814',
    bgBottom: '#0B1228',
    tags: '深色 · 黑曜暗夜底色 · 冰蓝星流与靛紫极光波纹',
    previewGradient: 'linear-gradient(135deg, #090E1D 0%, #2563EB 52%, #38BDF8 100%)',
    auroras: [
      { x: 0.16, y: 0.94, r: 0.58, inner: 'rgba(37, 99, 235, 0.42)', mid: 'rgba(56, 189, 248, 0.14)' },
      { x: 0.62, y: 0.98, r: 0.56, inner: 'rgba(124, 58, 237, 0.34)', mid: 'rgba(37, 99, 235, 0.12)' },
      { x: 0.88, y: 0.72, r: 0.48, inner: 'rgba(14, 165, 233, 0.28)', mid: 'rgba(14, 165, 233, 0.06)' },
    ],
    tiers: [
      { color: '#334155', weight: 400 },
      { color: '#475569', weight: 500 },
      { color: '#60A5FA', weight: 500 },
      { color: '#38BDF8', weight: 600 },
      { color: '#C084FC', weight: 600 },
      { color: '#E0F2FE', weight: 700 },
    ],
    ringStroke: 'rgba(56, 189, 248, 0.42)',
    ringGlow: 'rgba(139, 92, 246, 0.22)',
    hoverHaloInner: 'rgba(56, 189, 248, 0.24)',
    hoverHaloOuter: 'rgba(139, 92, 246, 0.10)',
    baseVisibility: 0.12,
  },
  {
    id: 'af-ripple-glacier-silver',
    name: '冰川凝霜码',
    shortName: '冰川凝霜码',
    engine: 'canvas-ripple',
    mode: 'light',
    bgHex: '#F3F7FC',
    bgTop: '#FAFBFD',
    bgBottom: '#E2ECF7',
    tags: '浅色 · 冷静银雾与冰川青蓝 · 极简工业实验室质感',
    previewGradient: 'linear-gradient(135deg, #F8FAFC 0%, #BAE6FD 54%, #0284C7 100%)',
    auroras: [
      { x: 0.20, y: 0.96, r: 0.56, inner: 'rgba(14, 165, 233, 0.36)', mid: 'rgba(56, 189, 248, 0.14)' },
      { x: 0.72, y: 0.92, r: 0.58, inner: 'rgba(100, 116, 139, 0.22)', mid: 'rgba(186, 230, 253, 0.16)' },
      { x: 0.88, y: 0.45, r: 0.44, inner: 'rgba(125, 211, 252, 0.24)', mid: 'rgba(224, 242, 254, 0.08)' },
    ],
    tiers: [
      { color: '#CBD5E1', weight: 400 },
      { color: '#94A3B8', weight: 500 },
      { color: '#64748B', weight: 500 },
      { color: '#0284C7', weight: 600 },
      { color: '#0EA5E9', weight: 600 },
      { color: '#0369A1', weight: 700 },
    ],
    ringStroke: 'rgba(14, 165, 233, 0.34)',
    ringGlow: 'rgba(56, 189, 248, 0.16)',
    hoverHaloInner: 'rgba(14, 165, 233, 0.16)',
    hoverHaloOuter: 'rgba(56, 189, 248, 0.07)',
    baseVisibility: 0.09,
  },
  {
    id: 'af-ripple-crimson-pulse',
    name: '炽红脉冲码',
    shortName: '炽红脉冲码',
    engine: 'canvas-ripple',
    mode: 'dark',
    bgHex: '#0C0407',
    bgTop: '#0A0406',
    bgBottom: '#1C080E',
    tags: '深色 · 电竞熔岩赤红 · 橙金脉冲与高频乱序解码',
    previewGradient: 'linear-gradient(135deg, #1E070B 0%, #E11D48 54%, #FB923C 100%)',
    auroras: [
      { x: 0.18, y: 0.96, r: 0.56, inner: 'rgba(225, 29, 72, 0.42)', mid: 'rgba(244, 63, 94, 0.15)' },
      { x: 0.66, y: 0.96, r: 0.54, inner: 'rgba(249, 115, 22, 0.34)', mid: 'rgba(225, 29, 72, 0.10)' },
      { x: 0.86, y: 0.62, r: 0.44, inner: 'rgba(190, 24, 93, 0.24)', mid: 'rgba(190, 24, 93, 0.05)' },
    ],
    tiers: [
      { color: '#4C1D28', weight: 400 },
      { color: '#7F1D3A', weight: 500 },
      { color: '#F43F5E', weight: 500 },
      { color: '#FB7185', weight: 600 },
      { color: '#FB923C', weight: 600 },
      { color: '#FFE4E6', weight: 700 },
    ],
    ringStroke: 'rgba(251, 146, 60, 0.44)',
    ringGlow: 'rgba(244, 63, 94, 0.22)',
    hoverHaloInner: 'rgba(251, 146, 60, 0.24)',
    hoverHaloOuter: 'rgba(244, 63, 94, 0.10)',
    baseVisibility: 0.11,
  },
  {
    id: 'af-ripple-sakura-mist',
    name: '樱雾紫韵码',
    shortName: '樱雾紫韵码',
    engine: 'canvas-ripple',
    mode: 'light',
    bgHex: '#FDF8FC',
    bgTop: '#FFFBFD',
    bgBottom: '#F5ECFF',
    tags: '浅色 · 樱花粉雾与薰衣草紫 · 柔和梦幻交互涟漪',
    previewGradient: 'linear-gradient(135deg, #FCE7F3 0%, #DDD6FE 54%, #EC4899 100%)',
    auroras: [
      { x: 0.16, y: 0.94, r: 0.56, inner: 'rgba(236, 72, 153, 0.34)', mid: 'rgba(192, 132, 252, 0.15)' },
      { x: 0.58, y: 0.98, r: 0.60, inner: 'rgba(139, 92, 246, 0.32)', mid: 'rgba(244, 114, 182, 0.12)' },
      { x: 0.90, y: 0.78, r: 0.46, inner: 'rgba(244, 114, 182, 0.28)', mid: 'rgba(167, 139, 250, 0.08)' },
    ],
    tiers: [
      { color: '#D8B4FE', weight: 400 },
      { color: '#C084FC', weight: 500 },
      { color: '#A855F7', weight: 500 },
      { color: '#DB2777', weight: 600 },
      { color: '#7C3AED', weight: 600 },
      { color: '#BE185D', weight: 700 },
    ],
    ringStroke: 'rgba(236, 72, 153, 0.34)',
    ringGlow: 'rgba(139, 92, 246, 0.18)',
    hoverHaloInner: 'rgba(236, 72, 153, 0.16)',
    hoverHaloOuter: 'rgba(139, 92, 246, 0.08)',
    baseVisibility: 0.10,
  },
  {
    id: 'af-ripple-cyber-8k',
    name: '极速 8K 青码',
    shortName: '极速 8K 青码',
    engine: 'canvas-ripple',
    mode: 'dark',
    bgHex: '#040D10',
    bgTop: '#040B0E',
    bgBottom: '#071B22',
    tags: '深色 · 8000Hz 电竞遥测青绿 · 高对比度霓虹字符流',
    previewGradient: 'linear-gradient(135deg, #041318 0%, #10B981 52%, #2DD4BF 100%)',
    auroras: [
      { x: 0.18, y: 0.95, r: 0.56, inner: 'rgba(16, 185, 129, 0.38)', mid: 'rgba(45, 212, 191, 0.14)' },
      { x: 0.68, y: 0.98, r: 0.56, inner: 'rgba(6, 182, 212, 0.34)', mid: 'rgba(16, 185, 129, 0.10)' },
      { x: 0.88, y: 0.64, r: 0.44, inner: 'rgba(56, 189, 248, 0.24)', mid: 'rgba(20, 184, 166, 0.06)' },
    ],
    tiers: [
      { color: '#1E3A3A', weight: 400 },
      { color: '#285E61', weight: 500 },
      { color: '#14B8A6', weight: 500 },
      { color: '#2DD4BF', weight: 600 },
      { color: '#38BDF8', weight: 600 },
      { color: '#CCFBF1', weight: 700 },
    ],
    ringStroke: 'rgba(45, 212, 191, 0.42)',
    ringGlow: 'rgba(16, 185, 129, 0.22)',
    hoverHaloInner: 'rgba(45, 212, 191, 0.24)',
    hoverHaloOuter: 'rgba(56, 189, 248, 0.10)',
    baseVisibility: 0.12,
  },
  // ── 2. 4 套 SVG + CSS 动态液态玻璃壁纸 ──
  {
    id: 'af-svg-frost-liquid',
    name: 'OpenFlux Hub · 凝霜液态',
    shortName: '凝霜液态',
    engine: 'svg',
    mode: 'light',
    bgHex: '#EDF2F8',
    tags: '瓷白与冰川雾蓝基底 · 磨砂白石英双轨雕塑',
    previewGradient: 'linear-gradient(135deg, #EDF2F8 0%, #DCE6F5 55%, #E7EEF8 100%)',
    defaultWordmark: false,
    colors: {
      bgStart: '#EDF2F8',
      bgMid: '#E2EBF7',
      bgEnd: '#D6E2F3',
      orb1: '#FFFFFF',
      orb1Op: 0.92,
      orb2: '#7DD3FC',
      orb2Op: 0.34,
      orb3: '#C4B5FD',
      orb3Op: 0.22,
      glassTopA: 'rgba(255,255,255,0.88)',
      glassTopB: 'rgba(232,241,252,0.68)',
      glassTopC: 'rgba(206,223,246,0.45)',
      glassBotA: 'rgba(255,255,255,0.82)',
      glassBotB: 'rgba(222,235,250,0.62)',
      glassBotC: 'rgba(196,216,242,0.48)',
      rim1: '#FFFFFF',
      rim2: '#7DD3FC',
      rim3: 'rgba(255,255,255,0.18)',
      rim4: '#E0F2FE',
      arcFillA: 'rgba(255,255,255,0.52)',
      arcFillB: 'rgba(186,230,253,0.18)',
      arcStrokeA: '#FFFFFF',
      arcStrokeB: '#7DD3FC',
      shadowColor: '#647C9E',
      shadowOp: 0.24,
      sheenColor: '#FFFFFF',
      sheenOp: 0.55,
      noiseOp: 0.025,
    },
  },
  {
    id: 'af-svg-obsidian-liquid',
    name: 'OpenFlux Hub · 曜石液态',
    shortName: '曜石液态',
    engine: 'svg',
    mode: 'dark',
    bgHex: '#0B0E14',
    tags: '烟熏曜石与航天钛灰 · 液态银白与深冰蓝反光',
    previewGradient: 'linear-gradient(135deg, #0B0E14 0%, #171E2C 55%, #0D121B 100%)',
    defaultWordmark: false,
    colors: {
      bgStart: '#0B0E14',
      bgMid: '#121824',
      bgEnd: '#171E2C',
      orb1: '#38BDF8',
      orb1Op: 0.16,
      orb2: '#64748B',
      orb2Op: 0.22,
      orb3: '#1E293B',
      orb3Op: 0.55,
      glassTopA: 'rgba(42,52,70,0.72)',
      glassTopB: 'rgba(22,29,42,0.78)',
      glassTopC: 'rgba(11,15,23,0.88)',
      glassBotA: 'rgba(36,46,64,0.68)',
      glassBotB: 'rgba(18,24,36,0.82)',
      glassBotC: 'rgba(9,12,18,0.92)',
      rim1: '#F8FAFC',
      rim2: '#7DD3FC',
      rim3: 'rgba(148,163,184,0.12)',
      rim4: '#CBD5E1',
      arcFillA: 'rgba(148,163,184,0.14)',
      arcFillB: 'rgba(56,189,248,0.04)',
      arcStrokeA: '#E2E8F0',
      arcStrokeB: '#38BDF8',
      shadowColor: '#000000',
      shadowOp: 0.62,
      sheenColor: '#E2E8F0',
      sheenOp: 0.22,
      noiseOp: 0.03,
    },
  },
  {
    id: 'af-svg-aurora-prism',
    name: 'OpenFlux Hub · 极光棱镜',
    shortName: '极光棱镜',
    engine: 'svg',
    mode: 'dark',
    bgHex: '#060A16',
    tags: '深空靛蓝极光光带 · 磨砂星轨棱镜柔焦色散',
    previewGradient: 'linear-gradient(135deg, #070B19 0%, #112240 48%, #241744 100%)',
    defaultWordmark: false,
    colors: {
      bgStart: '#060A16',
      bgMid: '#0D1730',
      bgEnd: '#161130',
      orb1: '#2DD4BF',
      orb1Op: 0.32,
      orb2: '#818CF8',
      orb2Op: 0.34,
      orb3: '#38BDF8',
      orb3Op: 0.28,
      glassTopA: 'rgba(45,212,191,0.22)',
      glassTopB: 'rgba(30,41,78,0.68)',
      glassTopC: 'rgba(14,18,38,0.84)',
      glassBotA: 'rgba(129,140,248,0.24)',
      glassBotB: 'rgba(24,30,62,0.72)',
      glassBotC: 'rgba(10,14,32,0.88)',
      rim1: '#A5F3FC',
      rim2: '#818CF8',
      rim3: 'rgba(45,212,191,0.12)',
      rim4: '#5EEAD4',
      arcFillA: 'rgba(94,234,212,0.14)',
      arcFillB: 'rgba(129,140,248,0.08)',
      arcStrokeA: '#67E8F9',
      arcStrokeB: '#A78BFA',
      shadowColor: '#02040A',
      shadowOp: 0.65,
      sheenColor: '#A5F3FC',
      sheenOp: 0.28,
      noiseOp: 0.028,
    },
  },
  {
    id: 'af-svg-crimson-orbit',
    name: 'OpenFlux Hub · 炽红星轨',
    shortName: '炽红星轨',
    engine: 'svg',
    mode: 'dark',
    bgHex: '#0C0809',
    tags: '烟熏黑曜石双轨 · 熔岩琥珀与炽红克制辉光',
    previewGradient: 'linear-gradient(135deg, #0E090B 0%, #261012 55%, #120B0D 100%)',
    defaultWordmark: false,
    colors: {
      bgStart: '#0C0809',
      bgMid: '#180C0E',
      bgEnd: '#12090B',
      orb1: '#F97316',
      orb1Op: 0.28,
      orb2: '#EF4444',
      orb2Op: 0.26,
      orb3: '#991B1B',
      orb3Op: 0.34,
      glassTopA: 'rgba(62,32,34,0.66)',
      glassTopB: 'rgba(28,16,18,0.82)',
      glassTopC: 'rgba(14,9,10,0.92)',
      glassBotA: 'rgba(54,28,26,0.68)',
      glassBotB: 'rgba(24,13,15,0.84)',
      glassBotC: 'rgba(12,8,9,0.94)',
      rim1: '#FED7AA',
      rim2: '#FB7185',
      rim3: 'rgba(249,115,22,0.12)',
      rim4: '#F97316',
      arcFillA: 'rgba(251,146,60,0.12)',
      arcFillB: 'rgba(239,68,68,0.05)',
      arcStrokeA: '#FDBA74',
      arcStrokeB: '#F43F5E',
      shadowColor: '#000000',
      shadowOp: 0.7,
      sheenColor: '#FDBA74',
      sheenOp: 0.24,
      noiseOp: 0.03,
    },
  },
  {
    id: 'af-svg-rog-20th',
    name: 'ROG 20周年 · 黑金纪元',
    shortName: 'ROG 20周年',
    engine: 'svg',
    mode: 'dark',
    bgHex: '#09090B',
    tags: '曜石碳黑斜纹 · 香槟金 20 周年刀锋斜切与机械大眼睛水印',
    previewGradient: 'linear-gradient(135deg, #070709 0%, #17140E 52%, #DFB96A 100%)',
    defaultWordmark: false,
    svgBuilder: (uid) => buildRog20thWallpaperSvg(uid),
  },

  // ── 2. 6 套 WebGL 光学液态玻璃壁纸 ──
  {
    id: 'af-gl-silver-prism',
    name: '星银棱镜波',
    shortName: '星银棱镜波',
    engine: 'webgl-optics',
    mode: 'light',
    bgHex: '#E8EEF5',
    tags: 'iMac 银雾曲面 · 边缘光学折射 · 彩虹棱镜色散',
    previewGradient: 'linear-gradient(135deg, #F6F9FC 0%, #CFDCEB 52%, #9FB6D4 100%)',
    defaultWordmark: false,
    frag: GLSL_OPTICS_COMMON + `
      float wave1(vec2 p, float t, vec2 m) {
        float x = p.x + m.x * 0.05;
        return (p.y + m.y * 0.04) - (-0.18 + 0.36 * sin(x * 1.15 - 0.4 + t * 0.18) + 0.14 * x);
      }
      float wave2(vec2 p, float t, vec2 m) {
        float x = p.x + m.x * 0.11;
        return (p.y + m.y * 0.09) - (0.08 + 0.42 * sin(x * 0.95 + 0.65 - t * 0.14) - 0.22 * x);
      }
      float wave3(vec2 p, float t, vec2 m) {
        float x = p.x + m.x * 0.19;
        return (p.y + m.y * 0.15) - (-0.28 + 0.48 * cos(x * 0.85 - 0.55 + t * 0.12) + 0.34 * x);
      }
      vec3 evalRearLayers(vec2 p, float t, vec2 m, float aa) {
        vec3 bg = mix(vec3(0.84, 0.88, 0.94), vec3(0.95, 0.97, 0.995), smoothstep(-0.8, 0.9, p.y - p.x * 0.25));
        bg += vec3(0.05, 0.06, 0.08) * exp(-dot(p - vec2(-0.5, 0.4), p - vec2(-0.5, 0.4)) * 1.2);

        float d1 = wave1(p, t, m);
        float mask1 = smoothstep(aa, -aa, d1);
        float body1 = exp(-max(-d1, 0.0) * 2.2);
        vec3 col1 = mix(vec3(0.76, 0.82, 0.90), vec3(0.98, 0.99, 1.0), 0.35 + 0.65 * body1);
        float darkRim1 = exp(-max(-d1, 0.0) * 26.0);
        col1 = mix(col1, vec3(0.46, 0.53, 0.64), darkRim1 * 0.45);
        col1 += vec3(1.0) * exp(-abs(d1 + 0.018) * 95.0) * 0.55;
        vec3 res = mix(bg, col1, mask1);

        float d2 = wave2(p, t, m);
        float mask2 = smoothstep(aa, -aa, d2);
        if (mask2 > 0.001) {
          float edge2 = exp(-max(-d2, 0.0) * 14.0);
          vec2 grad2 = normalize(vec2(-0.42 * 0.95 * cos(p.x * 0.95 + 0.65 - t * 0.14) + 0.22, 1.0));
          vec2 rp = p - grad2 * edge2 * 0.045 * u_refract;
          float d1r = wave1(rp, t, m);
          float m1r = smoothstep(aa * 1.5, -aa * 1.5, d1r);
          vec3 under = mix(bg, col1, m1r);

          float body2 = exp(-max(-d2, 0.0) * 1.9);
          vec3 glass2 = mix(vec3(0.82, 0.87, 0.94), vec3(0.99, 0.995, 1.0), 0.3 + 0.7 * body2);
          glass2 = mix(under * 0.94, glass2, 0.68);
          glass2 = mix(glass2, vec3(0.42, 0.48, 0.58), exp(-max(-d2, 0.0) * 32.0) * 0.52);
          glass2 += vec3(1.0, 0.99, 0.98) * exp(-abs(d2 + 0.014) * 110.0) * 0.65;
          res = mix(res, glass2, mask2);
        }
        return res;
      }
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec2 m = u_mouse * u_parallax;

        vec3 rear = evalRearLayers(uv, u_time, m, aa);
        float d3 = wave3(uv, u_time, m);
        float mask3 = smoothstep(aa, -aa, d3);

        vec3 col = rear;
        float shadow3 = smoothstep(0.18, 0.0, d3) * (1.0 - mask3);
        col *= (1.0 - shadow3 * 0.14);

        if (mask3 > 0.001) {
          float depth = max(-d3, 0.0);
          float rimCurve = exp(-depth * 11.5);
          float eps = 0.004;
          vec2 grad3 = normalize(vec2(
            wave3(uv + vec2(eps, 0.0), u_time, m) - wave3(uv - vec2(eps, 0.0), u_time, m),
            wave3(uv + vec2(0.0, eps), u_time, m) - wave3(uv - vec2(0.0, eps), u_time, m)
          ));

          float baseShift = rimCurve * 0.075 * u_refract;
          float dispShift = rimCurve * 0.022 * u_dispersion;

          vec3 refr;
          refr.r = evalRearLayers(uv - grad3 * (baseShift + dispShift), u_time, m, aa * 1.4).r;
          refr.g = evalRearLayers(uv - grad3 * baseShift, u_time, m, aa * 1.4).g;
          refr.b = evalRearLayers(uv - grad3 * (baseShift - dispShift), u_time, m, aa * 1.4).b;

          float vol = exp(-depth * 1.55);
          vec3 bodyCol = mix(vec3(0.84, 0.88, 0.95), vec3(0.99, 0.995, 1.0), 0.25 + 0.75 * vol);
          bodyCol += vec3(0.04, 0.06, 0.10) * smoothstep(0.5, -0.5, uv.x);

          vec3 glass3 = mix(refr, bodyCol, 0.56);

          float prismBand = exp(-abs(depth - 0.014) * 95.0);
          float warmEdge = exp(-abs(depth - 0.007) * 140.0);
          float coolEdge = exp(-abs(depth - 0.024) * 115.0);
          vec3 prismTint = vec3(1.0, 0.62, 0.22) * warmEdge * 0.55
                         + vec3(0.24, 0.78, 1.0) * coolEdge * 0.52
                         + spectralGlow(uv.x * 0.45 + 0.15 + m.x * 0.25) * prismBand * 0.22;
          glass3 += prismTint * u_dispersion * 0.85;

          glass3 = mix(glass3, vec3(0.38, 0.45, 0.56), exp(-depth * 42.0) * 0.48);
          glass3 += vec3(1.0) * exp(-abs(depth - 0.004) * 210.0) * 0.72;

          col = mix(col, glass3, mask3);
        }

        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-gl-midnight-cobalt',
    name: '午夜极光折带',
    shortName: '午夜极光折带',
    engine: 'webgl-optics',
    mode: 'dark',
    bgHex: '#03060E',
    tags: 'MacBook 暗夜折带 · 钴蓝体积光 · 暖金掠射色差',
    previewGradient: 'linear-gradient(135deg, #030712 0%, #1D4ED8 55%, #F59E0B 100%)',
    defaultWordmark: false,
    frag: GLSL_OPTICS_COMMON + `
      float fold1(vec2 p, float t, vec2 m) {
        vec2 q = p + m * vec2(0.06, 0.04);
        return (q.y + 0.28) - (0.55 * sin(q.x * 0.92 - 0.75 + t * 0.12) + 0.48 * q.x);
      }
      float fold2(vec2 p, float t, vec2 m) {
        vec2 q = p + m * vec2(0.13, 0.09);
        return (q.x + 0.18) - (0.42 * sin(q.y * 1.15 + 0.35 - t * 0.14) - 0.52 * q.y);
      }
      float fold3(vec2 p, float t, vec2 m) {
        vec2 q = p + m * vec2(0.20, 0.14);
        return (q.y - 0.12) - (-0.48 * cos(q.x * 0.95 + 0.3 + t * 0.1) + 0.62 * q.x);
      }
      vec3 evalCobaltRear(vec2 p, float t, vec2 m, float aa) {
        vec3 col = vec3(0.010, 0.015, 0.028);

        float d1 = fold1(p, t, m);
        float m1 = smoothstep(aa, -aa, d1);
        float glow1 = exp(-max(-d1, 0.0) * 3.2);
        vec3 c1 = mix(vec3(0.012, 0.025, 0.065), vec3(0.10, 0.38, 0.96), pow(glow1, 1.35));
        c1 += vec3(0.32, 0.78, 1.0) * pow(glow1, 4.5) * 0.85;
        c1 += vec3(1.0, 0.76, 0.45) * exp(-max(-d1, 0.0) * 42.0) * (0.65 + 0.35 * u_dispersion);
        col = mix(col, c1, m1);

        float d2 = fold2(p, t, m);
        float m2 = smoothstep(aa, -aa, d2);
        float glow2 = exp(-max(-d2, 0.0) * 3.8);
        vec3 c2 = mix(vec3(0.008, 0.018, 0.048), vec3(0.08, 0.32, 0.92), pow(glow2, 1.25));
        c2 += vec3(0.45, 0.82, 1.0) * pow(glow2, 4.0) * 0.9;
        c2 += vec3(0.75, 0.92, 1.0) * exp(-max(-d2, 0.0) * 58.0) * 0.9;
        col = mix(col, c2, m2);

        return col;
      }
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec2 m = u_mouse * u_parallax;

        vec3 rear = evalCobaltRear(uv, u_time, m, aa);
        float d3 = fold3(uv, u_time, m);
        float m3 = smoothstep(aa, -aa, d3);

        vec3 col = rear;
        float drop = smoothstep(0.22, 0.0, d3) * (1.0 - m3);
        col *= (1.0 - drop * 0.78);

        if (m3 > 0.001) {
          float depth = max(-d3, 0.0);
          float rimCurve = exp(-depth * 9.5);
          float eps = 0.004;
          vec2 grad3 = normalize(vec2(
            fold3(uv + vec2(eps, 0.0), u_time, m) - fold3(uv - vec2(eps, 0.0), u_time, m),
            fold3(uv + vec2(0.0, eps), u_time, m) - fold3(uv - vec2(0.0, eps), u_time, m)
          ));

          float shift = rimCurve * 0.085 * u_refract;
          float disp  = rimCurve * 0.026 * u_dispersion;
          vec3 refr;
          refr.r = evalCobaltRear(uv - grad3 * (shift + disp), u_time, m, aa * 1.4).r;
          refr.g = evalCobaltRear(uv - grad3 * shift, u_time, m, aa * 1.4).g;
          refr.b = evalCobaltRear(uv - grad3 * (shift - disp), u_time, m, aa * 1.4).b;

          float vol = exp(-depth * 2.8);
          vec3 body = mix(vec3(0.008, 0.014, 0.032), vec3(0.09, 0.28, 0.72), pow(vol, 1.5));
          vec3 glass3 = mix(body, refr, 0.42 + 0.35 * rimCurve);

          float sharpRim = exp(-depth * 55.0);
          float warmFresnel = exp(-abs(depth - 0.012) * 85.0);
          glass3 += vec3(0.65, 0.88, 1.0) * sharpRim * 0.95;
          glass3 += vec3(1.0, 0.68, 0.35) * warmFresnel * 0.42 * u_dispersion;

          col = mix(col, glass3, m3);
        }

        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-gl-crimson-obsidian',
    name: '绯红熔光曲幕',
    shortName: '绯红熔光曲幕',
    engine: 'webgl-optics',
    mode: 'dark',
    bgHex: '#070204',
    tags: '暗红宝石玻璃 · 薰衣草紫高光 · 激光朱红折边',
    previewGradient: 'linear-gradient(135deg, #090204 0%, #991B1B 52%, #C084FC 100%)',
    defaultWordmark: false,
    frag: GLSL_OPTICS_COMMON + `
      float sheet1(vec2 p, float t, vec2 m) {
        vec2 q = p + m * vec2(0.06, 0.05);
        return (q.x + 0.32) - (0.38 * sin(q.y * 1.15 - 0.4 + t * 0.13) - 0.46 * q.y);
      }
      float sheet2(vec2 p, float t, vec2 m) {
        vec2 q = p + m * vec2(0.14, 0.10);
        return (q.y + 0.18) - (-0.42 * sin(q.x * 1.05 + 0.6 - t * 0.11) + 0.56 * q.x);
      }
      float sheet3(vec2 p, float t, vec2 m) {
        vec2 q = p + m * vec2(0.21, 0.15);
        return (q.x - 0.24) - (-0.46 * cos(q.y * 1.12 - 0.2 + t * 0.12) + 0.38 * q.y);
      }
      vec3 evalCrimsonRear(vec2 p, float t, vec2 m, float aa) {
        vec3 col = vec3(0.016, 0.006, 0.010);

        float d1 = sheet1(p, t, m);
        float m1 = smoothstep(aa, -aa, d1);
        float g1 = exp(-max(-d1, 0.0) * 2.6);
        vec3 c1 = mix(vec3(0.04, 0.008, 0.018), vec3(0.56, 0.06, 0.16), pow(g1, 1.3));
        c1 += vec3(1.0, 0.42, 0.52) * pow(g1, 5.0) * 0.75;
        col = mix(col, c1, m1);

        float d2 = sheet2(p, t, m);
        float m2 = smoothstep(aa, -aa, d2);
        float g2 = exp(-max(-d2, 0.0) * 3.1);
        vec3 c2 = mix(vec3(0.025, 0.006, 0.015), vec3(0.48, 0.05, 0.18), pow(g2, 1.25));
        c2 += vec3(0.76, 0.52, 0.98) * pow(g2, 3.8) * 0.62;
        c2 += vec3(1.0, 0.22, 0.28) * exp(-max(-d2, 0.0) * 65.0) * 0.95;
        col = mix(col, c2, m2);

        return col;
      }
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec2 m = u_mouse * u_parallax;

        vec3 rear = evalCrimsonRear(uv, u_time, m, aa);
        float d3 = sheet3(uv, u_time, m);
        float m3 = smoothstep(aa, -aa, d3);

        vec3 col = rear;
        float shadow = smoothstep(0.24, 0.0, d3) * (1.0 - m3);
        col *= (1.0 - shadow * 0.82);

        if (m3 > 0.001) {
          float depth = max(-d3, 0.0);
          float rimCurve = exp(-depth * 9.0);
          float eps = 0.004;
          vec2 grad3 = normalize(vec2(
            sheet3(uv + vec2(eps, 0.0), u_time, m) - sheet3(uv - vec2(eps, 0.0), u_time, m),
            sheet3(uv + vec2(0.0, eps), u_time, m) - sheet3(uv - vec2(0.0, eps), u_time, m)
          ));

          float shift = rimCurve * 0.08 * u_refract;
          float disp  = rimCurve * 0.025 * u_dispersion;
          vec3 refr;
          refr.r = evalCrimsonRear(uv - grad3 * (shift + disp), u_time, m, aa * 1.4).r;
          refr.g = evalCrimsonRear(uv - grad3 * shift, u_time, m, aa * 1.4).g;
          refr.b = evalCrimsonRear(uv - grad3 * (shift - disp), u_time, m, aa * 1.4).b;

          float vol = exp(-depth * 2.5);
          vec3 body = mix(vec3(0.03, 0.006, 0.014), vec3(0.42, 0.08, 0.16), pow(vol, 1.4));
          body += vec3(0.72, 0.58, 0.96) * pow(vol, 3.2) * 0.55;
          vec3 glass3 = mix(body, refr, 0.38 + 0.38 * rimCurve);

          glass3 += vec3(1.0, 0.24, 0.26) * exp(-depth * 62.0) * 1.05;
          glass3 += vec3(1.0, 0.72, 0.48) * exp(-abs(depth - 0.016) * 80.0) * 0.45 * u_dispersion;

          col = mix(col, glass3, m3);
        }

        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-gl-spectral-fluted',
    name: '折光长虹流韵',
    shortName: '折光长虹流韵',
    engine: 'webgl-optics',
    mode: 'dark',
    bgHex: '#071124',
    tags: '建筑长虹玻璃圆柱透镜 · 律动光学拉伸 · 棱镜色差',
    previewGradient: 'linear-gradient(135deg, #0C4A6E 0%, #38BDF8 50%, #FB7185 100%)',
    defaultWordmark: false,
    frag: GLSL_OPTICS_COMMON + `
      vec3 evalSilkBack(vec2 p, float t) {
        vec3 col = mix(vec3(0.025, 0.055, 0.13), vec3(0.07, 0.12, 0.26), smoothstep(-0.7, 0.7, p.y));

        float s1 = exp(-abs(p.y - 0.34 * sin(p.x * 1.15 + t * 0.22) + 0.12) * 3.0);
        float s2 = exp(-abs(p.y + 0.38 * cos(p.x * 0.95 - t * 0.18) - 0.08) * 3.2);
        float s3 = exp(-abs(p.y - 0.28 * sin(p.x * 1.65 - t * 0.25) - 0.26) * 4.2);

        col += vec3(0.14, 0.58, 1.0) * s1 * 0.95;
        col += vec3(1.0, 0.44, 0.48) * s2 * 0.78;
        col += vec3(0.88, 0.94, 1.0) * s3 * 0.72;
        return col;
      }
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        vec2 m = u_mouse * u_parallax;

        float ang = -0.175;
        float ca = cos(ang), sa = sin(ang);
        vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);

        float fluteCount = 15.0;
        float phase = (ruv.x + m.x * 0.12) * fluteCount;
        float f = fract(phase) * 2.0 - 1.0;

        float cylNormalX = f * (0.55 + 0.45 * f * f);
        float refractAmt = cylNormalX * 0.085 * u_refract;
        float dispAmt    = cylNormalX * 0.026 * u_dispersion;

        vec2 dir = vec2(ca, -sa);
        vec2 baseP = uv + m * vec2(0.08, 0.05);

        vec3 col;
        col.r = evalSilkBack(baseP - dir * (refractAmt + dispAmt), u_time).r;
        col.g = evalSilkBack(baseP - dir * refractAmt, u_time).g;
        col.b = evalSilkBack(baseP - dir * (refractAmt - dispAmt), u_time).b;

        float spec = pow(max(1.0 - abs(f + 0.35), 0.0), 7.0) * 0.36;
        float groove = smoothstep(0.86, 1.0, abs(f));
        col += vec3(0.88, 0.95, 1.0) * spec;
        col *= (1.0 - groove * 0.48);

        col += vec3(0.32, 0.82, 1.0) * smoothstep(0.78, 0.96, f) * 0.18 * u_dispersion;
        col += vec3(1.0, 0.56, 0.42) * smoothstep(0.78, 0.96, -f) * 0.16 * u_dispersion;

        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },

  // ── 3. 8 套 WebGL 液态玻璃 Logo 壁纸 ──
  {
    id: 'af-logo-silver-crystal',
    name: '星银水晶标',
    shortName: '星银水晶标',
    engine: 'webgl-logo',
    mode: 'light',
    bgHex: '#E8EEF5',
    tags: '浅色 · iMac 银雾折光 · 高透水晶双胶囊与彩虹棱镜色散',
    previewGradient: 'linear-gradient(135deg, #F8FAFC 0%, #CBD5E1 52%, #60A5FA 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      float wave1(vec2 p, float t) {
        return p.y - (-0.16 + 0.32 * sin(p.x * 1.1 - 0.35 + t * 0.16) + 0.14 * p.x);
      }
      float wave2(vec2 p, float t) {
        return p.y - (0.12 + 0.36 * cos(p.x * 0.9 + 0.55 - t * 0.13) - 0.24 * p.x);
      }
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 bg = mix(vec3(0.84, 0.88, 0.94), vec3(0.96, 0.98, 1.0), smoothstep(-0.8, 0.85, p.y - p.x * 0.25));
        bg += vec3(0.04, 0.06, 0.09) * exp(-dot(p - vec2(-0.45, 0.35), p - vec2(-0.45, 0.35)) * 1.1);

        float d1 = wave1(p, t);
        float m1 = smoothstep(aa, -aa, d1);
        float b1 = exp(-max(-d1, 0.0) * 2.1);
        vec3 c1 = mix(vec3(0.77, 0.83, 0.91), vec3(0.98, 0.99, 1.0), 0.35 + 0.65 * b1);
        c1 = mix(c1, vec3(0.48, 0.55, 0.66), exp(-max(-d1, 0.0) * 28.0) * 0.38);
        c1 += vec3(1.0) * exp(-abs(d1 + 0.015) * 105.0) * 0.55;
        vec3 col = mix(bg, c1, m1);

        float d2 = wave2(p, t);
        float m2 = smoothstep(aa, -aa, d2);
        if (m2 > 0.001) {
          float b2 = exp(-max(-d2, 0.0) * 1.85);
          vec3 c2 = mix(vec3(0.82, 0.87, 0.94), vec3(0.99, 0.995, 1.0), 0.3 + 0.7 * b2);
          c2 = mix(col * 0.95, c2, 0.64);
          c2 += vec3(1.0, 0.68, 0.32) * exp(-abs(d2 + 0.010) * 120.0) * 0.32 * u_dispersion;
          c2 += vec3(0.28, 0.78, 1.0) * exp(-abs(d2 + 0.022) * 110.0) * 0.32 * u_dispersion;
          c2 += vec3(1.0) * exp(-abs(d2 + 0.005) * 180.0) * 0.62;
          col = mix(col, c2, m2);
        }

        float wm = sampleWordmark(p);
        col = mix(col, vec3(0.28, 0.36, 0.48), wm * 0.14);
        return col;
      }
    ` + GLSL_LOGO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderLogoGlass(
          uv, u_time, aa, scene,
          vec3(0.95, 0.97, 1.0),
          vec3(0.55, 0.82, 1.0),
          vec3(1.0, 0.92, 0.85),
          0.24, 0.16, 0.92, 0.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-midnight-cobalt',
    name: '午夜钴蓝徽',
    shortName: '午夜钴蓝徽',
    engine: 'webgl-logo',
    mode: 'dark',
    bgHex: '#03060E',
    tags: '深色 · MacBook Pro 极光折带 · 暗色烟熏双胶囊与冷蓝/暖金高光',
    previewGradient: 'linear-gradient(135deg, #030712 0%, #1D4ED8 55%, #F59E0B 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      float fold1(vec2 p, float t) {
        return (p.y + 0.25) - (0.50 * sin(p.x * 0.92 - 0.7 + t * 0.13) + 0.45 * p.x);
      }
      float fold2(vec2 p, float t) {
        return (p.x + 0.16) - (0.38 * sin(p.y * 1.12 + 0.3 - t * 0.15) - 0.48 * p.y);
      }
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 col = vec3(0.010, 0.015, 0.030);

        float d1 = fold1(p, t);
        float m1 = smoothstep(aa, -aa, d1);
        float g1 = exp(-max(-d1, 0.0) * 3.1);
        vec3 c1 = mix(vec3(0.012, 0.025, 0.068), vec3(0.10, 0.38, 0.96), pow(g1, 1.35));
        c1 += vec3(0.32, 0.78, 1.0) * pow(g1, 4.5) * 0.82;
        c1 += vec3(1.0, 0.76, 0.45) * exp(-max(-d1, 0.0) * 44.0) * (0.62 + 0.3 * u_dispersion);
        col = mix(col, c1, m1);

        float d2 = fold2(p, t);
        float m2 = smoothstep(aa, -aa, d2);
        float g2 = exp(-max(-d2, 0.0) * 3.6);
        vec3 c2 = mix(vec3(0.008, 0.018, 0.050), vec3(0.08, 0.32, 0.92), pow(g2, 1.25));
        c2 += vec3(0.45, 0.84, 1.0) * pow(g2, 4.0) * 0.88;
        c2 += vec3(0.76, 0.92, 1.0) * exp(-max(-d2, 0.0) * 58.0) * 0.85;
        col = mix(col, c2, m2);

        float wm = sampleWordmark(p);
        col += vec3(0.42, 0.68, 1.0) * wm * 0.18;
        return col;
      }
    ` + GLSL_LOGO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderLogoGlass(
          uv, u_time, aa, scene,
          vec3(0.03, 0.07, 0.16),
          vec3(0.30, 0.72, 1.0),
          vec3(1.0, 0.76, 0.42),
          0.30, 0.58, 1.05, 1.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-crimson-horizon',
    name: '绯红地平线',
    shortName: '绯红地平线',
    engine: 'webgl-logo',
    mode: 'dark',
    bgHex: '#080203',
    tags: '深色 · 炽红熔光曲幕 · 熔岩琉璃双胶囊与激光朱红折射',
    previewGradient: 'linear-gradient(135deg, #180305 0%, #DC2626 52%, #FB923C 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      float sheet1(vec2 p, float t) {
        return (p.y + 0.34) - (0.28 * sin(p.x * 1.15 - 0.3 + t * 0.14) + 0.16 * p.x);
      }
      float sheet2(vec2 p, float t) {
        return (p.x - 0.22) - (-0.42 * cos(p.y * 1.1 + 0.2 - t * 0.12) + 0.42 * p.y);
      }
      vec3 evalScene(vec2 p, float t, float aa) {
        float horizon = exp(-pow((p.y + 0.48) * 2.2, 2.0));
        vec3 col = vec3(0.022, 0.005, 0.008) + vec3(0.75, 0.14, 0.04) * horizon * 0.65;
        col += vec3(1.0, 0.48, 0.14) * exp(-pow((p.y + 0.52) * 5.2, 2.0)) * 0.55;

        float d1 = sheet1(p, t);
        float m1 = smoothstep(aa, -aa, d1);
        float g1 = exp(-max(-d1, 0.0) * 3.0);
        vec3 c1 = mix(vec3(0.05, 0.008, 0.012), vec3(0.68, 0.10, 0.12), pow(g1, 1.3));
        c1 += vec3(1.0, 0.46, 0.22) * pow(g1, 4.2) * 0.85;
        col = mix(col, c1, m1);

        float d2 = sheet2(p, t);
        float m2 = smoothstep(aa, -aa, d2);
        float g2 = exp(-max(-d2, 0.0) * 3.2);
        vec3 c2 = mix(vec3(0.03, 0.006, 0.014), vec3(0.52, 0.06, 0.22), pow(g2, 1.3));
        c2 += vec3(0.86, 0.42, 0.82) * pow(g2, 3.8) * 0.52;
        c2 += vec3(1.0, 0.24, 0.24) * exp(-max(-d2, 0.0) * 60.0) * 0.92;
        col = mix(col, c2, m2);

        float wm = sampleWordmark(p);
        col += vec3(1.0, 0.48, 0.32) * wm * 0.20;
        return col;
      }
    ` + GLSL_LOGO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderLogoGlass(
          uv, u_time, aa, scene,
          vec3(0.14, 0.02, 0.03),
          vec3(1.0, 0.26, 0.28),
          vec3(1.0, 0.72, 0.42),
          0.28, 0.62, 1.05, 1.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-lavender-sheets',
    name: '薰衣草薄片',
    shortName: '薰衣草薄片',
    engine: 'webgl-logo',
    mode: 'light',
    bgHex: '#F3EEFF',
    tags: '浅色 · iMac 2021 透明紫韵 · 水滴棱镜双胶囊与青/品红色差',
    previewGradient: 'linear-gradient(135deg, #FCE7F3 0%, #C4B5FD 50%, #6366F1 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      float bandDist(vec2 p, float ang, float off, float amp, float w, float t) {
        float c = cos(ang), s = sin(ang);
        vec2 r = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
        return abs(r.y - (off + amp * sin(r.x * 0.85 + t * 0.15))) - w;
      }
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 col = mix(vec3(0.96, 0.94, 1.0), vec3(0.92, 0.95, 1.0), smoothstep(-0.7, 0.8, p.x + p.y * 0.4));

        float d1 = bandDist(p, 0.56, -0.14, 0.16, 0.32, t);
        float m1 = smoothstep(aa, -aa, d1);
        if (m1 > 0.001) {
          float e1 = exp(-max(-d1, 0.0) * 14.0);
          vec3 t1 = mix(vec3(0.99, 0.93, 1.0), vec3(0.44, 0.30, 0.96), pow(e1, 1.3) * 0.85);
          col = mix(col, mix(col, t1, 0.58 + 0.36 * e1), m1);
        }

        float d2 = bandDist(p, -0.48, 0.15, 0.20, 0.28, -t * 0.85);
        float m2 = smoothstep(aa, -aa, d2);
        if (m2 > 0.001) {
          float e2 = exp(-max(-d2, 0.0) * 15.0);
          vec3 t2 = mix(vec3(0.95, 0.94, 1.0), vec3(0.32, 0.35, 0.98), pow(e2, 1.25) * 0.90);
          col = mix(col, mix(col, t2, 0.56 + 0.38 * e2), m2);
        }

        float wm = sampleWordmark(p);
        col = mix(col, vec3(0.32, 0.25, 0.72), wm * 0.15);
        return col;
      }
    ` + GLSL_LOGO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderLogoGlass(
          uv, u_time, aa, scene,
          vec3(0.96, 0.94, 1.0),
          vec3(0.28, 0.82, 1.0),
          vec3(0.88, 0.42, 0.98),
          0.22, 0.14, 0.95, 0.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-titanium-mercury',
    name: '钛银液态印',
    shortName: '钛银液态印',
    engine: 'webgl-logo',
    mode: 'light',
    bgHex: '#DFE4EB',
    tags: '浅灰 · 阳极钛银水银波纹 · 磨砂石英与镀铬高光双胶囊',
    previewGradient: 'linear-gradient(135deg, #F1F5F9 0%, #94A3B8 55%, #475569 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 col = mix(vec3(0.79, 0.82, 0.86), vec3(0.92, 0.94, 0.96), smoothstep(-0.75, 0.85, p.y - p.x * 0.35));

        float diag = p.x * 0.72 + p.y * 0.68;
        float ripple = sin(diag * 4.5 - t * 0.32 + sin(p.y * 2.4 + t * 0.2) * 0.6);
        float sheen = smoothstep(-0.4, 0.95, ripple);
        col = mix(col, vec3(0.96, 0.97, 0.99), sheen * 0.28);

        float distC = length(p - vec2(0.055, 0.0));
        float ring1 = exp(-abs(distC - (0.46 + 0.02 * sin(t * 0.35))) * 18.0);
        float ring2 = exp(-abs(distC - (0.72 + 0.025 * cos(t * 0.28))) * 14.0);
        col += vec3(1.0) * ring1 * 0.22;
        col -= vec3(0.14, 0.16, 0.20) * ring2 * 0.12;

        float wm = sampleWordmark(p);
        col = mix(col, vec3(0.24, 0.28, 0.34), wm * 0.16);
        return col;
      }
    ` + GLSL_LOGO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderLogoGlass(
          uv, u_time, aa, scene,
          vec3(0.88, 0.90, 0.93),
          vec3(1.0, 1.0, 1.0),
          vec3(0.68, 0.76, 0.86),
          0.38, 0.20, 1.0, 0.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-obsidian-holo',
    name: '暗夜全息晶',
    shortName: '暗夜全息晶',
    engine: 'webgl-logo',
    mode: 'dark',
    bgHex: '#04060A',
    tags: '深色 · 默认开启全息字标 · 长虹折光束与炫彩极光水晶标',
    previewGradient: 'linear-gradient(135deg, #090D16 0%, #38BDF8 50%, #C084FC 100%)',
    defaultWordmark: true,
    frag: GLSL_LOGO_COMMON + `
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 col = vec3(0.014, 0.018, 0.028);

        float ang = -0.32;
        float ca = cos(ang), sa = sin(ang);
        vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

        float flute = fract(rp.x * 14.0 + t * 0.05) * 2.0 - 1.0;
        float beam1 = exp(-pow((rp.y - 0.12 * sin(rp.x * 1.4 + t * 0.25)) * 3.2, 2.0));
        float beam2 = exp(-pow((rp.y + 0.18 * cos(rp.x * 1.2 - t * 0.22)) * 3.8, 2.0));

        vec3 aurora = vec3(0.08, 0.56, 1.0) * beam1 * 0.52
                    + vec3(0.62, 0.26, 0.98) * beam2 * 0.44;
        aurora *= (0.72 + 0.28 * pow(max(1.0 - abs(flute), 0.0), 2.0));
        col += aurora;

        float wm = sampleWordmark(p);
        vec3 wmCol = mix(vec3(0.55, 0.72, 0.95), vec3(0.92, 0.96, 1.0), beam1 + beam2 * 0.6);
        col += wmCol * wm * 0.32;
        return col;
      }
    ` + GLSL_LOGO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderLogoGlass(
          uv, u_time, aa, scene,
          vec3(0.06, 0.10, 0.18),
          vec3(0.28, 0.86, 1.0),
          vec3(0.84, 0.46, 1.0),
          0.20, 0.55, 1.15, 1.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-tilted-porcelain',
    name: '凝白微距斜标',
    shortName: '凝白微距斜标',
    engine: 'webgl-logo',
    mode: 'light',
    bgHex: '#EDF2F9',
    tags: '浅色 · 34° 斜向微距双胶囊 · 冰瓷柔光穹顶与冰蓝发丝折边',
    previewGradient: 'linear-gradient(135deg, #FFFFFF 0%, #E2EBF6 58%, #93C5FD 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 col = mix(vec3(0.855, 0.895, 0.948), vec3(0.972, 0.984, 0.998), smoothstep(-0.75, 0.85, p.y - p.x * 0.42));

        float crossAxis = -p.x * 0.559 + p.y * 0.829;
        float alongAxis =  p.x * 0.829 + p.y * 0.559;
        float rib1 = exp(-pow((crossAxis - 0.28 + 0.04 * sin(t * 0.28)) * 3.6, 2.0));
        float rib2 = exp(-pow((crossAxis + 0.34 - 0.04 * cos(t * 0.24)) * 3.2, 2.0));
        float sheen = 0.5 + 0.5 * sin(alongAxis * 2.2 - t * 0.36);

        col += vec3(0.032, 0.036, 0.045) * rib1 * (0.65 + 0.35 * sheen);
        col -= vec3(0.032, 0.026, 0.015) * rib2 * 0.45;
        col += vec3(0.035, 0.040, 0.050) * exp(-dot(p - vec2(-0.55, 0.48), p - vec2(-0.55, 0.48)) * 1.1);

        float wm = sampleWordmark(p);
        col = mix(col, vec3(0.32, 0.42, 0.56), wm * 0.13);
        return col;
      }
    ` + GLSL_TILTED_MACRO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderTiltedMacroGlass(
          uv, u_time, aa, scene,
          vec3(0.992, 0.996, 1.000),
          vec3(0.845, 0.892, 0.955),
          vec3(1.000, 1.000, 1.000),
          vec3(0.650, 0.800, 0.980),
          0.72, 0.14, 0.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
  {
    id: 'af-logo-tilted-obsidian',
    name: '黑曜微距斜标',
    shortName: '黑曜微距斜标',
    engine: 'webgl-logo',
    mode: 'dark',
    bgHex: '#0A0F17',
    tags: '深色 · 34° 暗夜黑曜微距双胶囊 · 烟熏柔光面与冷银发丝切边',
    previewGradient: 'linear-gradient(135deg, #243244 0%, #0D141F 55%, #64748B 100%)',
    defaultWordmark: false,
    frag: GLSL_LOGO_COMMON + `
      vec3 evalScene(vec2 p, float t, float aa) {
        vec3 col = mix(vec3(0.016, 0.022, 0.032), vec3(0.088, 0.128, 0.178), smoothstep(-0.78, 0.88, p.y - p.x * 0.45));

        float crossAxis = -p.x * 0.559 + p.y * 0.829;
        float alongAxis =  p.x * 0.829 + p.y * 0.559;
        float rib1 = exp(-pow((crossAxis - 0.24 + 0.04 * sin(t * 0.26)) * 3.5, 2.0));
        float rib2 = exp(-pow((crossAxis + 0.32 - 0.04 * cos(t * 0.22)) * 3.1, 2.0));
        float sheen = 0.5 + 0.5 * sin(alongAxis * 2.0 - t * 0.34);

        col += vec3(0.055, 0.090, 0.140) * rib1 * (0.55 + 0.45 * sheen);
        col += vec3(0.030, 0.052, 0.088) * rib2 * 0.48;

        float wm = sampleWordmark(p);
        col += vec3(0.45, 0.62, 0.85) * wm * 0.16;
        return col;
      }
    ` + GLSL_TILTED_MACRO_COMPOSITOR + `
      void main() {
        float scaleBase = min(u_res.y, u_res.x / 1.68);
        vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / scaleBase;
        float aa = 1.6 / scaleBase;
        vec3 scene = evalScene(uv, u_time, aa);
        vec3 col = renderTiltedMacroGlass(
          uv, u_time, aa, scene,
          vec3(0.165, 0.220, 0.295),
          vec3(0.028, 0.040, 0.060),
          vec3(0.680, 0.800, 0.940),
          vec3(0.360, 0.540, 0.740),
          0.70, 0.56, 1.0
        );
        col += dither(gl_FragCoord.xy);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  },
];

export const DYNAMIC_WALLPAPER_MAP = Object.fromEntries(
  DYNAMIC_WALLPAPERS.map((wp) => [wp.id, wp])
);

export const ALL_BUILTIN_WALLPAPERS = [...SOLID_WALLPAPERS, ...DYNAMIC_WALLPAPERS];

export const ALL_BUILTIN_WALLPAPER_MAP = Object.fromEntries(
  ALL_BUILTIN_WALLPAPERS.map((wp) => [wp.id, wp])
);

export function getBuiltinWallpaperById(id) {
  if (!id || typeof id !== 'string') return null;
  return SOLID_WALLPAPER_MAP[id] || DYNAMIC_WALLPAPER_MAP[id] || null;
}

export default DYNAMIC_WALLPAPERS;
