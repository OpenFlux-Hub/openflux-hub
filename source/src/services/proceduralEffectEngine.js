/**
 * OpenFlux Hub — 纯声明式单图层程序化动效引擎 (ai-procedural)
 *
 * 设计目标：
 * - 允许 AI / MCP 不只编排已有图层，还能通过 10 种可组合几何与光场原语、
 *   背景渐变、音频响应调制与后处理参数，从零创造全新的「单图层动态灯效」。
 * - 安全约束：100% 纯数据 JSON 解释执行，零 eval / new Function / JS 脚本执行，
 *   零 Math.random（全确定性伪随机哈希），零 DOM 依赖，可直接在 Node 与渲染端复用。
 */

export const MAX_PROCEDURAL_PRIMITIVES = 12;

export const VALID_PROCEDURAL_PRIMITIVE_TYPES = Object.freeze([
  'wave',
  'orb',
  'ring',
  'beam',
  'stripe',
  'vortex',
  'heart',
  'star',
  'sparkle',
  'field',
]);

export const VALID_PROCEDURAL_BLENDS = Object.freeze([
  'add',
  'screen',
  'alpha',
  'max',
]);

export const VALID_AUDIO_MODS = Object.freeze([
  'none',
  'bass',
  'mid',
  'treble',
  'beat',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const UNSAFE_CODE_RE =
  /\beval\s*\(|\bnew\s+Function\b|\bFunction\s*\(|\brequire\s*\(|\bimport\s*\(|\bsetTimeout\s*\(|\bsetInterval\s*\(|<\s*script\b|javascript:/i;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

const PROCEDURAL_HEX_CACHE = new Map();
const MAX_PROCEDURAL_HEX_CACHE = 512;

const TYPE_TO_CODE = Object.freeze({
  wave: 0,
  orb: 1,
  ring: 2,
  beam: 3,
  stripe: 4,
  vortex: 5,
  heart: 6,
  star: 7,
  sparkle: 8,
  field: 9,
});

const BLEND_TO_CODE = Object.freeze({
  screen: 0,
  add: 1,
  max: 2,
  alpha: 3,
});

const AUDIO_MOD_TO_CODE = Object.freeze({
  none: 0,
  bass: 1,
  mid: 2,
  treble: 3,
  beat: 4,
});

const COMPILED_SPEC_CACHE = new WeakMap();
const FRAME_CACHE_SLOTS = 8;
const _frameCache = [];

function normalizeHex(raw, fallback = null) {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return fallback;
}

function hexToRgb01(hex) {
  const key = typeof hex === 'string' ? hex : '';
  const cached = PROCEDURAL_HEX_CACHE.get(key);
  if (cached) return cached;
  const clean = normalizeHex(key, '#000000');
  const rgb = [
    parseInt(clean.slice(1, 3), 16) / 255,
    parseInt(clean.slice(3, 5), 16) / 255,
    parseInt(clean.slice(5, 7), 16) / 255,
  ];
  if (PROCEDURAL_HEX_CACHE.size >= MAX_PROCEDURAL_HEX_CACHE) {
    PROCEDURAL_HEX_CACHE.clear();
  }
  PROCEDURAL_HEX_CACHE.set(key, rgb);
  return rgb;
}

function samplePaletteCompiled(colorsRgb, pos01) {
  const n = colorsRgb.length;
  if (n === 0) return [0, 0.898, 1];
  if (n === 1) return colorsRgb[0];
  const t = clamp(pos01, 0, 1) * (n - 1);
  const i0 = Math.floor(t);
  const i1 = i0 + 1 < n ? i0 + 1 : n - 1;
  const f = t - i0;
  const c0 = colorsRgb[i0];
  const c1 = colorsRgb[i1];
  return [
    c0[0] + (c1[0] - c0[0]) * f,
    c0[1] + (c1[1] - c0[1]) * f,
    c0[2] + (c1[2] - c0[2]) * f,
  ];
}

function hashDet(n, seed = 1) {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function numOr(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function scanUnsafeString(value, path = 'proceduralSpec', depth = 0) {
  if (depth > 8 || value == null) return null;
  if (typeof value === 'string') {
    if (UNSAFE_CODE_RE.test(value)) {
      return `${path} 包含被禁止的可执行脚本片段（OpenFlux 仅允许纯声明式参数）`;
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < Math.min(value.length, 32); i += 1) {
      const err = scanUnsafeString(value[i], `${path}[${i}]`, depth + 1);
      if (err) return err;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key === 'code' || key === 'script' || key === 'render') {
        if (typeof value[key] === 'string' && value[key].trim().length > 0) {
          return `${path}.${key} 不被允许：单图层自创动效必须使用声明式 primitives 原语而非 JS 脚本`;
        }
      }
      const err = scanUnsafeString(value[key], `${path}.${key}`, depth + 1);
      if (err) return err;
    }
  }
  return null;
}

export const DEFAULT_PROCEDURAL_SPEC = Object.freeze({
  version: 1,
  background: {
    color: '#04091A',
    color2: '#0B1633',
    angle: 135,
  },
  primitives: [
    {
      type: 'wave',
      colors: ['#06B6D4', '#22D3EE', '#6366F1'],
      blend: 'screen',
      opacity: 0.9,
      cx: 0.5,
      cy: 0.36,
      size: 0.24,
      thickness: 0.16,
      speed: 1.0,
      freq: 2.2,
      angle: 0,
      phase: 0,
      count: 1,
      softness: 0.65,
      orbitRadius: 0,
      orbitSpeed: 0,
      audioMod: 'mid',
      audioAmount: 0.4,
    },
    {
      type: 'wave',
      colors: ['#10B981', '#38BDF8', '#A855F7'],
      blend: 'add',
      opacity: 0.72,
      cx: 0.5,
      cy: 0.66,
      size: 0.2,
      thickness: 0.14,
      speed: -0.85,
      freq: 1.8,
      angle: 6,
      phase: 1.7,
      count: 1,
      softness: 0.7,
      orbitRadius: 0,
      orbitSpeed: 0,
      audioMod: 'bass',
      audioAmount: 0.55,
    },
    {
      type: 'sparkle',
      colors: ['#E0F2FE', '#A5F3FC', '#C4B5FD'],
      blend: 'add',
      opacity: 0.85,
      cx: 0.5,
      cy: 0.5,
      size: 0.08,
      thickness: 0.05,
      speed: 1.3,
      freq: 2.4,
      angle: 0,
      phase: 0.4,
      count: 10,
      softness: 0.55,
      orbitRadius: 0,
      orbitSpeed: 0,
      audioMod: 'treble',
      audioAmount: 0.5,
    },
  ],
  post: {
    gamma: 1.0,
    contrast: 1.05,
    exposure: 1.05,
    saturation: 1.08,
    vignette: 0.12,
  },
});

/**
 * 校验并归一化单图层程序化动效规范 (proceduralSpec)
 * 返回 { ok, errors, warnings, spec }
 */
export function normalizeProceduralSpec(raw) {
  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      errors: ['proceduralSpec 必须是 JSON 对象'],
      warnings: [],
      spec: null,
    };
  }

  const unsafeErr = scanUnsafeString(raw);
  if (unsafeErr) {
    return { ok: false, errors: [unsafeErr], warnings: [], spec: null };
  }

  if (!Array.isArray(raw.primitives) || raw.primitives.length === 0) {
    return {
      ok: false,
      errors: ['proceduralSpec.primitives 必须是非空数组（1~12 个原语）'],
      warnings: [],
      spec: null,
    };
  }

  const bgRaw = raw.background && typeof raw.background === 'object' ? raw.background : {};
  let bgColor = '#040814';
  if (bgRaw.color !== undefined) {
    const c = normalizeHex(bgRaw.color);
    if (!c) {
      errors.push(`proceduralSpec.background.color "${bgRaw.color}" 无效（须为 #RRGGBB）`);
    } else {
      bgColor = c;
    }
  }
  let bgColor2 = null;
  if (bgRaw.color2 !== undefined && bgRaw.color2 !== null && bgRaw.color2 !== '') {
    const c2 = normalizeHex(bgRaw.color2);
    if (!c2) {
      warnings.push(`proceduralSpec.background.color2 "${bgRaw.color2}" 无效，已忽略副底色`);
    } else {
      bgColor2 = c2;
    }
  }
  const background = {
    color: bgColor,
    color2: bgColor2,
    angle: clamp(numOr(bgRaw.angle, 0), -360, 360),
  };

  if (raw.primitives.length > MAX_PROCEDURAL_PRIMITIVES) {
    warnings.push(
      `proceduralSpec.primitives 超过上限 ${MAX_PROCEDURAL_PRIMITIVES}，已保留前 ${MAX_PROCEDURAL_PRIMITIVES} 个`
    );
  }

  const primitives = [];
  raw.primitives.slice(0, MAX_PROCEDURAL_PRIMITIVES).forEach((p, idx) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      errors.push(`proceduralSpec.primitives[${idx}] 必须是对象`);
      return;
    }
    const type = String(p.type || '').trim().toLowerCase();
    if (!VALID_PROCEDURAL_PRIMITIVE_TYPES.includes(type)) {
      errors.push(
        `proceduralSpec.primitives[${idx}].type "${p.type}" 不支持，可选：${VALID_PROCEDURAL_PRIMITIVE_TYPES.join(', ')}`
      );
      return;
    }

    const blendRaw = String(p.blend || 'screen').trim().toLowerCase();
    const blend = VALID_PROCEDURAL_BLENDS.includes(blendRaw) ? blendRaw : 'screen';
    if (!VALID_PROCEDURAL_BLENDS.includes(blendRaw)) {
      warnings.push(
        `proceduralSpec.primitives[${idx}].blend "${p.blend}" 未识别，已回退为 screen`
      );
    }

    let colors = ['#00E5FF', '#A855F7'];
    if (Array.isArray(p.colors) && p.colors.length > 0) {
      const parsed = [];
      for (const c of p.colors.slice(0, 6)) {
        const hex = normalizeHex(c);
        if (!hex) {
          errors.push(`proceduralSpec.primitives[${idx}].colors 包含无效颜色 "${c}"（须为 #RRGGBB）`);
        } else {
          parsed.push(hex);
        }
      }
      if (parsed.length > 0) colors = parsed;
    } else if (typeof p.color === 'string') {
      const hex = normalizeHex(p.color);
      if (!hex) {
        errors.push(`proceduralSpec.primitives[${idx}].color "${p.color}" 无效（须为 #RRGGBB）`);
      } else {
        colors = [hex];
      }
    }

    const rawOp = numOr(p.opacity, 0.9);
    const opacity = rawOp > 1 && rawOp <= 100 ? clamp(rawOp / 100, 0, 1) : clamp(rawOp, 0, 1);

    const audioModRaw = String(p.audioMod || 'none').trim().toLowerCase();
    const audioMod = VALID_AUDIO_MODS.includes(audioModRaw) ? audioModRaw : 'none';

    const defaultCount =
      type === 'sparkle' ? 8 : type === 'beam' ? 2 : type === 'stripe' ? 4 : type === 'star' ? 5 : 1;

    primitives.push({
      type,
      colors,
      blend,
      opacity: Number(opacity.toFixed(3)),
      cx: Number(clamp(numOr(p.cx, 0.5), -0.5, 1.5).toFixed(3)),
      cy: Number(clamp(numOr(p.cy, 0.5), -0.5, 1.5).toFixed(3)),
      size: Number(clamp(numOr(p.size, 0.35), 0.03, 2.0).toFixed(3)),
      thickness: Number(clamp(numOr(p.thickness, 0.14), 0.01, 1.0).toFixed(3)),
      speed: Number(clamp(numOr(p.speed, 1.0), -4.0, 4.0).toFixed(3)),
      freq: Number(clamp(numOr(p.freq, 2.0), 0.25, 12.0).toFixed(3)),
      angle: Number(clamp(numOr(p.angle, 0), -360, 360).toFixed(2)),
      phase: Number(clamp(numOr(p.phase, 0), -10, 10).toFixed(3)),
      count: Math.round(clamp(numOr(p.count, defaultCount), 1, 16)),
      softness: Number(clamp(numOr(p.softness, 0.5), 0.02, 1.0).toFixed(3)),
      orbitRadius: Number(clamp(numOr(p.orbitRadius, 0), 0, 0.8).toFixed(3)),
      orbitSpeed: Number(clamp(numOr(p.orbitSpeed, 0.6), -4.0, 4.0).toFixed(3)),
      audioMod,
      audioAmount: Number(clamp(numOr(p.audioAmount, 0.6), 0, 2.0).toFixed(3)),
    });
  });

  const postRaw = raw.post && typeof raw.post === 'object' ? raw.post : {};
  const post = {
    gamma: Number(clamp(numOr(postRaw.gamma, 1.0), 0.5, 2.2).toFixed(3)),
    contrast: Number(clamp(numOr(postRaw.contrast, 1.0), 0.5, 2.0).toFixed(3)),
    exposure: Number(clamp(numOr(postRaw.exposure, 1.0), 0.2, 2.5).toFixed(3)),
    saturation: Number(clamp(numOr(postRaw.saturation, 1.0), 0.0, 1.8).toFixed(3)),
    vignette: Number(clamp(numOr(postRaw.vignette, 0.0), 0.0, 1.0).toFixed(3)),
  };

  if (errors.length > 0 || primitives.length === 0) {
    return {
      ok: false,
      errors: errors.length > 0 ? errors : ['proceduralSpec.primitives 无有效原语'],
      warnings,
      spec: null,
    };
  }

  return {
    ok: true,
    errors: [],
    warnings,
    spec: {
      version: 1,
      background,
      primitives,
      post,
    },
  };
}

/**
 * 静默清理供图层创建与 localStorage 持久化使用
 */
export function sanitizeProceduralSpec(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const res = normalizeProceduralSpec(raw);
  return res.ok ? res.spec : null;
}

function resolveAudioEnergyByCode(audioModCode, runtimeCtx) {
  if (audioModCode === 0) return 0;
  if (audioModCode === 4) {
    return clamp(numOr(runtimeCtx?.beatStrength ?? runtimeCtx?.beatPulse, 0), 0, 1);
  }
  const bands = runtimeCtx?.audioBands;
  if (!bands || typeof bands.length !== 'number' || bands.length === 0) return 0;
  const len = bands.length;
  if (audioModCode === 1) {
    const end = Math.max(1, Math.floor(len * 0.25));
    let s = 0;
    for (let i = 0; i < end; i += 1) s += numOr(bands[i], 0);
    return clamp(s / end, 0, 1);
  }
  if (audioModCode === 2) {
    const start = Math.floor(len * 0.25);
    const end = Math.max(start + 1, Math.floor(len * 0.65));
    let s = 0;
    for (let i = start; i < end; i += 1) s += numOr(bands[i], 0);
    return clamp(s / (end - start), 0, 1);
  }
  const start = Math.floor(len * 0.65);
  let s = 0;
  for (let i = start; i < len; i += 1) s += numOr(bands[i], 0);
  return clamp(s / Math.max(1, len - start), 0, 1);
}

/**
 * 预编译程序化动效规格：
 * - 将全部 hex 色值预解析为 [r,g,b] 浮点数组
 * - 预计算旋转三角函数、后处理开关及 sparkle 确定性坐标/相位
 * - 按 rawSpec 引用进行 WeakMap 缓存，避免每像素重复正则与字符串解析
 */
export function compileProceduralSpec(rawSpec) {
  const spec =
    rawSpec && Array.isArray(rawSpec.primitives) && rawSpec.primitives.length > 0
      ? rawSpec
      : DEFAULT_PROCEDURAL_SPEC;

  const cached = COMPILED_SPEC_CACHE.get(spec);
  if (cached) return cached;

  const bg = spec.background || DEFAULT_PROCEDURAL_SPEC.background;
  const bgColor1 = hexToRgb01(bg.color || '#040814');
  const hasBgGradient = Boolean(bg.color2);
  const bgColor2 = hasBgGradient ? hexToRgb01(bg.color2) : bgColor1;
  const bgRad = (numOr(bg.angle, 0) * Math.PI) / 180;
  const bgCos = Math.cos(bgRad);
  const bgSin = Math.sin(bgRad);

  const srcPrims = spec.primitives;
  const compiledPrims = new Array(Math.min(srcPrims.length, MAX_PROCEDURAL_PRIMITIVES));
  for (let i = 0; i < compiledPrims.length; i += 1) {
    const p = srcPrims[i] || {};
    const type = String(p.type || 'wave').trim().toLowerCase();
    const typeCode = TYPE_TO_CODE[type] ?? 0;
    const blend = String(p.blend || 'screen').trim().toLowerCase();
    const blendCode = BLEND_TO_CODE[blend] ?? 0;
    const audioMod = String(p.audioMod || 'none').trim().toLowerCase();
    const audioModCode = AUDIO_MOD_TO_CODE[audioMod] ?? 0;
    const audioAmount = clamp(numOr(p.audioAmount, 0), 0, 2.0);

    const rawColors = Array.isArray(p.colors) && p.colors.length > 0 ? p.colors : ['#00E5FF'];
    const colorsRgb = new Array(Math.min(rawColors.length, 6));
    for (let ci = 0; ci < colorsRgb.length; ci += 1) {
      colorsRgb[ci] = hexToRgb01(rawColors[ci]);
    }

    const angleRad = (numOr(p.angle, 0) * Math.PI) / 180;
    const count = Math.max(1, Math.min(16, Math.round(numOr(p.count, 1))));
    const baseSize = Math.max(0.03, numOr(p.size, 0.35));
    const softness = clamp(numOr(p.softness, 0.5), 0.02, 1.0);
    const thickness = Math.max(0.015, numOr(p.thickness, 0.14));
    const freq = Math.max(0.25, numOr(p.freq, 2.0));

    let sparkleDots = null;
    if (typeCode === 8) {
      const nDots = clamp(count, 2, 16);
      sparkleDots = new Array(nDots);
      for (let k = 0; k < nDots; k += 1) {
        const seed = i * 31 + k * 13 + 7;
        const sizeFactor = 0.45 + 0.55 * hashDet(k + 3, seed + 5);
        sparkleDots[k] = {
          sx: 0.06 + hashDet(k, seed) * 0.88,
          sy: 0.08 + hashDet(k + 5, seed + 3) * 0.84,
          twinklePhase: hashDet(k + 11, seed + 9) * Math.PI * 2,
          freqMul: 1.8 + hashDet(k, seed + 17) * 2.2,
          sizeFactor,
          colorPos: nDots > 1 ? k / (nDots - 1) : 0.5,
        };
      }
    }

    compiledPrims[i] = {
      type,
      typeCode,
      blend,
      blendCode,
      audioModCode,
      audioAmount,
      colorsRgb,
      colorCount: colorsRgb.length,
      opacity: clamp(numOr(p.opacity, 0.9), 0, 1),
      cx: numOr(p.cx, 0.5),
      cy: numOr(p.cy, 0.5),
      baseSize,
      thickness,
      speed: numOr(p.speed, 1),
      freq,
      cosA: Math.cos(angleRad),
      sinA: Math.sin(angleRad),
      phase: numOr(p.phase, 0),
      count,
      softness,
      orbitRadius: Math.max(0, numOr(p.orbitRadius, 0)),
      orbitSpeed: numOr(p.orbitSpeed, 0.6),
      waveSigma: Math.max(0.025, thickness * (0.45 + softness * 0.85)),
      ringSigma: Math.max(0.02, thickness * (0.35 + softness * 0.55)),
      beamWidth: Math.max(0.06, thickness * 1.6),
      stripeDuty: clamp(thickness * 1.4, 0.08, 0.92),
      stripeEdge: Math.max(0.06, softness * 0.55),
      starSigma: Math.max(0.02, thickness * (0.4 + softness * 0.8)),
      sparkleDots,
      vortexExp: 1.2 + (1 - softness) * 2.2,
      fieldExp: 1.0 + (1 - softness) * 1.8,
      heartHaloScale: 3.6 / Math.max(0.15, softness * 2.8),
    };
  }

  const post = spec.post || DEFAULT_PROCEDURAL_SPEC.post;
  const exposure = clamp(numOr(post.exposure, 1.0), 0.2, 2.5);
  const contrast = clamp(numOr(post.contrast, 1.0), 0.5, 2.0);
  const saturation = clamp(numOr(post.saturation, 1.0), 0.0, 1.8);
  const gamma = clamp(numOr(post.gamma, 1.0), 0.5, 2.2);
  const vignette = clamp(numOr(post.vignette, 0.0), 0.0, 1.0);

  const compiled = {
    source: spec,
    hasBgGradient,
    bgColor1,
    bgColor2,
    bgCos,
    bgSin,
    primitives: compiledPrims,
    primCount: compiledPrims.length,
    post: {
      exposure,
      contrast,
      saturation,
      gamma,
      invGamma: 1 / gamma,
      vignette,
      hasContrast: Math.abs(contrast - 1) > 0.005,
      hasSaturation: Math.abs(saturation - 1) > 0.005,
      hasGamma: Math.abs(gamma - 1) > 0.005,
      hasVignette: vignette > 0.005,
    },
  };

  COMPILED_SPEC_CACHE.set(spec, compiled);
  return compiled;
}

/**
 * 帧级预计算：同一帧内全部像素与按键共享一次音频调制、轨道位置与星尘闪烁计算。
 */
export function prepareProceduralFrame(rawSpec, timeSec, runtimeCtx) {
  const compiled = compileProceduralSpec(rawSpec);
  const bandsRef = runtimeCtx?.audioBands || null;
  const beatVal = numOr(runtimeCtx?.beatStrength ?? runtimeCtx?.beatPulse, 0);
  const safeTime = numOr(timeSec, 0);

  for (let s = 0; s < _frameCache.length; s += 1) {
    const slot = _frameCache[s];
    if (
      slot.compiled === compiled &&
      slot.timeSec === safeTime &&
      slot.bandsRef === bandsRef &&
      slot.beatVal === beatVal
    ) {
      return slot;
    }
  }

  let slot;
  if (_frameCache.length < FRAME_CACHE_SLOTS) {
    slot = {
      compiled: null,
      timeSec: NaN,
      bandsRef: null,
      beatVal: NaN,
      prims: [],
    };
    _frameCache.push(slot);
  } else {
    slot = _frameCache.shift();
    _frameCache.push(slot);
  }

  slot.compiled = compiled;
  slot.timeSec = safeTime;
  slot.bandsRef = bandsRef;
  slot.beatVal = beatVal;

  const prims = compiled.primitives;
  const count = prims.length;
  if (slot.prims.length < count) {
    for (let i = slot.prims.length; i < count; i += 1) {
      slot.prims.push({
        audioBoost: 0,
        t: 0,
        cx: 0.5,
        cy: 0.5,
        size: 0.35,
        boostedOpacity: 0.9,
        orbFalloff: 0.3,
        ringPhase: 0,
        ringMaxR: 0.4,
        beamRadialDenom: 0.5,
        vortexMaskDenom: 0.5,
        heartSc: 0.35,
        sparkleTwinkles: null,
        sparkleInvR: null,
      });
    }
  }

  // 同一帧内 4 类音频通道最多只求值 1 次
  const e1 = resolveAudioEnergyByCode(1, runtimeCtx);
  const e2 = resolveAudioEnergyByCode(2, runtimeCtx);
  const e3 = resolveAudioEnergyByCode(3, runtimeCtx);
  const e4 = clamp(beatVal, 0, 1);

  for (let i = 0; i < count; i += 1) {
    const p = prims[i];
    const fp = slot.prims[i];
    let energy = 0;
    if (p.audioModCode === 1) energy = e1;
    else if (p.audioModCode === 2) energy = e2;
    else if (p.audioModCode === 3) energy = e3;
    else if (p.audioModCode === 4) energy = e4;
    const audioBoost = p.audioAmount > 0 ? energy * p.audioAmount : 0;
    const t = safeTime * p.speed + p.phase;
    const size = Math.max(0.03, p.baseSize * (1 + audioBoost * 0.28));

    let cx = p.cx;
    let cy = p.cy;
    if (p.orbitRadius > 0) {
      const orbitAngle = safeTime * p.orbitSpeed + p.phase;
      cx += Math.cos(orbitAngle) * p.orbitRadius;
      cy += Math.sin(orbitAngle) * p.orbitRadius * 0.72;
    }

    fp.audioBoost = audioBoost;
    fp.t = t;
    fp.cx = cx;
    fp.cy = cy;
    fp.size = size;
    fp.boostedOpacity = p.opacity * (1 + audioBoost * 0.45);
    fp.orbFalloff = Math.max(0.04, size * (0.55 + p.softness * 0.65));
    fp.ringPhase = ((t * 0.48) % 1 + 1) % 1;
    fp.ringMaxR = Math.max(0.08, size * 1.2);
    fp.beamRadialDenom = Math.max(0.18, size * 2.2);
    fp.vortexMaskDenom = Math.max(0.18, size * 2.1);

    if (p.typeCode === 6) {
      const pulse = 1 + 0.12 * Math.pow(Math.max(0, Math.sin(t * 2.6)), 3) + audioBoost * 0.15;
      fp.heartSc = Math.max(0.14, size * pulse);
    }

    if (p.typeCode === 8 && p.sparkleDots) {
      const dots = p.sparkleDots;
      const nDots = dots.length;
      if (!fp.sparkleTwinkles || fp.sparkleTwinkles.length !== nDots) {
        fp.sparkleTwinkles = new Float32Array(nDots);
        fp.sparkleInvR = new Float32Array(nDots);
      }
      for (let k = 0; k < nDots; k += 1) {
        const d = dots[k];
        const s = clamp(0.5 + 0.5 * Math.sin(t * d.freqMul + d.twinklePhase), 0, 1);
        const s2 = s * s;
        fp.sparkleTwinkles[k] = s2 * s * Math.pow(s, 0.2);
        const radius = Math.max(0.025, size * d.sizeFactor);
        fp.sparkleInvR[k] = 1 / (radius * radius);
      }
    }
  }

  return slot;
}

/**
 * 在归一化坐标 (u, v) ∈ [0, 1]^2 上确定性计算程序化单图层 RGB ([0..255])
 * 内部使用预编译规格与单帧缓存快路径，零正则/零字符串色值解析。
 */
export function evaluateProceduralSpecAt(u, v, timeSec, rawSpec, runtimeCtx = {}) {
  const frame = prepareProceduralFrame(rawSpec, timeSec, runtimeCtx);
  const compiled = frame.compiled;
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  const y = v < 0 ? 0 : v > 1 ? 1 : v;

  let r = compiled.bgColor1[0];
  let g = compiled.bgColor1[1];
  let b = compiled.bgColor1[2];
  if (compiled.hasBgGradient) {
    let gradPos = (x - 0.5) * compiled.bgCos + (y - 0.5) * compiled.bgSin + 0.5;
    if (gradPos < 0) gradPos = 0;
    else if (gradPos > 1) gradPos = 1;
    r += (compiled.bgColor2[0] - r) * gradPos;
    g += (compiled.bgColor2[1] - g) * gradPos;
    b += (compiled.bgColor2[2] - b) * gradPos;
  }

  const primitives = compiled.primitives;
  const framePrims = frame.prims;
  const primCount = compiled.primCount;

  for (let i = 0; i < primCount; i += 1) {
    const p = primitives[i];
    const fp = framePrims[i];
    const t = fp.t;
    const dx = x - fp.cx;
    const dy = y - fp.cy;
    const rx = dx * p.cosA - dy * p.sinA;
    const ry = dx * p.sinA + dy * p.cosA;
    const size = fp.size;

    let intensity = 0;
    let colorPos = 0.5;

    switch (p.typeCode) {
      case 0: {
        // wave
        const waveY = Math.sin(rx * p.freq * 6.283185307179586 - t * 2.2) * size * 0.5;
        const dist = (ry - waveY) / p.waveSigma;
        intensity = Math.exp(-dist * dist);
        colorPos = ((rx * 0.8 + 0.5 + t * 0.18) % 1 + 1) % 1;
        break;
      }

      case 1: {
        // orb
        const dist = Math.hypot(rx * 1.15, ry);
        intensity = Math.exp(-Math.pow(dist / fp.orbFalloff, 1.85));
        colorPos = clamp(dist / Math.max(0.08, size * 1.25), 0, 1);
        break;
      }

      case 2: {
        // ring
        const dist = Math.hypot(rx * 1.12, ry);
        const maxR = fp.ringMaxR;
        const phase = fp.ringPhase;
        const invSigma = 1 / p.ringSigma;
        const rings = p.count < 6 ? p.count : 6;
        let best = 0;
        let bestPos = 0;
        for (let k = 0; k < rings; k += 1) {
          const cyc = (phase + k / rings) % 1;
          const d = (dist - cyc * maxR) * invSigma;
          const val = Math.exp(-d * d) * (1 - cyc * 0.65);
          if (val > best) {
            best = val;
            bestPos = cyc;
          }
        }
        intensity = best;
        colorPos = bestPos;
        break;
      }

      case 3: {
        // beam
        const ang = Math.atan2(ry, rx * 1.05);
        const beams = p.count < 8 ? p.count : 8;
        const sector = 6.283185307179586 / beams;
        const wrapped = ((((ang - t * 1.35) % sector) + sector) % sector) - sector * 0.5;
        const aw = wrapped / p.beamWidth;
        const dist = Math.hypot(rx, ry);
        intensity = Math.exp(-aw * aw) * Math.exp(-Math.pow(dist / fp.beamRadialDenom, 1.4));
        colorPos = ((ang * 0.15915494309189535 - t * 0.12) % 1 + 1) % 1;
        break;
      }

      case 4: {
        // stripe
        const stripePos = ((rx * p.freq - t * 0.55) % 1 + 1) % 1;
        const distCenter = Math.abs(stripePos - 0.5) * 2;
        const duty = p.stripeDuty;
        if (p.softness < 0.25) {
          intensity = distCenter < duty ? 1 : 0;
        } else {
          intensity = clamp(1 - Math.max(0, distCenter - duty * 0.65) / p.stripeEdge, 0, 1);
        }
        colorPos = (((rx * 0.5 + 0.5 + t * 0.1) % 1) + 1) % 1;
        break;
      }

      case 5: {
        // vortex
        const dist = Math.hypot(rx * 1.1, ry);
        const ang = Math.atan2(ry, rx * 1.1);
        const spiral = Math.sin(ang * p.count + dist * p.freq * 5.2 - t * 2.4);
        const base = clamp(0.5 + 0.5 * spiral, 0, 1);
        intensity = Math.pow(base, p.vortexExp) * Math.exp(-Math.pow(dist / fp.vortexMaskDenom, 1.6));
        colorPos = (((ang * 0.15915494309189535) + dist * 0.8 - t * 0.15) % 1 + 1) % 1;
        break;
      }

      case 6: {
        // heart
        const sc = fp.heartSc;
        const invSc = 1 / sc;
        const hx = rx * 1.45 * invSc;
        const hy = (-ry * 1.35 + sc * 0.12) * invSc;
        const hx2 = hx * hx;
        const hy2 = hy * hy;
        const term = hx2 + hy2 - 0.72;
        const eq = term * term * term - hx2 * hy2 * hy;
        if (eq <= 0) {
          intensity = clamp(0.95 + eq * 0.18, 0.55, 1);
        } else {
          intensity = Math.exp(-eq * p.heartHaloScale) * 0.78;
        }
        colorPos = clamp(Math.hypot(hx, hy) * 0.7, 0, 1);
        break;
      }

      case 7: {
        // star
        const points = p.count < 3 ? 3 : p.count > 12 ? 12 : p.count;
        const ang = Math.atan2(ry, rx) - t * 0.65;
        const dist = Math.hypot(rx * 1.08, ry);
        const starR = size * (0.58 + 0.32 * Math.cos(ang * points));
        const d = dist - starR;
        if (d <= 0) {
          intensity = clamp(0.95 + (d / Math.max(0.08, starR)) * 0.25, 0.45, 1);
        } else {
          const sd = d / p.starSigma;
          intensity = Math.exp(-sd * sd);
        }
        colorPos = clamp(dist / Math.max(0.1, size * 1.2), 0, 1);
        break;
      }

      case 8: {
        // sparkle
        const dots = p.sparkleDots;
        const twinkles = fp.sparkleTwinkles;
        const invRs = fp.sparkleInvR;
        let best = 0;
        let bestPos = 0.5;
        if (dots) {
          const nDots = dots.length;
          for (let k = 0; k < nDots; k += 1) {
            const tw = twinkles[k];
            if (tw <= 0.002) continue;
            const d = dots[k];
            const ox = (x - d.sx) * 1.15;
            const oy = y - d.sy;
            const val = Math.exp(-(ox * ox + oy * oy) * invRs[k]) * tw;
            if (val > best) {
              best = val;
              bestPos = d.colorPos;
            }
          }
        }
        intensity = best;
        colorPos = bestPos;
        break;
      }

      case 9: {
        // field
        const f = p.freq;
        const w1 = Math.sin(rx * f * 3.1 + t * 0.9);
        const w2 = Math.cos(ry * f * 2.7 - t * 0.72);
        const w3 = Math.sin((rx + ry) * f * 2.2 + t * 0.61);
        const n = clamp(0.5 + 0.16666666666666666 * (w1 + w2 + w3), 0, 1);
        intensity = Math.pow(n, p.fieldExp);
        colorPos = n;
        break;
      }

      default:
        break;
    }

    const alpha = fp.boostedOpacity * intensity;
    if (alpha <= 0.002) continue;
    const a = alpha > 1 ? 1 : alpha;

    let sr;
    let sg;
    let sb;
    if (p.colorCount === 1) {
      const c0 = p.colorsRgb[0];
      sr = c0[0];
      sg = c0[1];
      sb = c0[2];
    } else {
      const scPos = (colorPos < 0 ? 0 : colorPos > 1 ? 1 : colorPos) * (p.colorCount - 1);
      const i0 = Math.floor(scPos);
      const i1 = i0 + 1 < p.colorCount ? i0 + 1 : p.colorCount - 1;
      const frac = scPos - i0;
      const c0 = p.colorsRgb[i0];
      const c1 = p.colorsRgb[i1];
      sr = c0[0] + (c1[0] - c0[0]) * frac;
      sg = c0[1] + (c1[1] - c0[1]) * frac;
      sb = c0[2] + (c1[2] - c0[2]) * frac;
    }

    const bc = p.blendCode;
    if (bc === 1) {
      // add
      r = r + sr * a;
      g = g + sg * a;
      b = b + sb * a;
      if (r > 1) r = 1;
      if (g > 1) g = 1;
      if (b > 1) b = 1;
    } else if (bc === 2) {
      // max
      const vr = sr * a;
      const vg = sg * a;
      const vb = sb * a;
      if (vr > r) r = vr;
      if (vg > g) g = vg;
      if (vb > b) b = vb;
    } else if (bc === 3) {
      // alpha
      const invA = 1 - a;
      r = r * invA + sr * a;
      g = g * invA + sg * a;
      b = b * invA + sb * a;
    } else {
      // screen (default)
      const vr = sr * a > 1 ? 1 : sr * a;
      const vg = sg * a > 1 ? 1 : sg * a;
      const vb = sb * a > 1 ? 1 : sb * a;
      r = 1 - (1 - r) * (1 - vr);
      g = 1 - (1 - g) * (1 - vg);
      b = 1 - (1 - b) * (1 - vb);
    }
  }

  // Post processing
  const post = compiled.post;
  r = clamp(r * post.exposure, 0, 1);
  g = clamp(g * post.exposure, 0, 1);
  b = clamp(b * post.exposure, 0, 1);

  if (post.hasContrast) {
    const c = post.contrast;
    r = clamp((r - 0.5) * c + 0.5, 0, 1);
    g = clamp((g - 0.5) * c + 0.5, 0, 1);
    b = clamp((b - 0.5) * c + 0.5, 0, 1);
  }

  if (post.hasSaturation) {
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const sat = post.saturation;
    r = clamp(luma + (r - luma) * sat, 0, 1);
    g = clamp(luma + (g - luma) * sat, 0, 1);
    b = clamp(luma + (b - luma) * sat, 0, 1);
  }

  if (post.hasGamma) {
    const invG = post.invGamma;
    r = Math.pow(r, invG);
    g = Math.pow(g, invG);
    b = Math.pow(b, invG);
  }

  if (post.hasVignette) {
    const dist = Math.hypot((x - 0.5) * 1.45, (y - 0.5) * 1.45);
    const vig = clamp(1 - post.vignette * Math.pow(dist, 1.8), 0.15, 1);
    r *= vig;
    g *= vig;
    b *= vig;
  }

  return [clampByte(r * 255), clampByte(g * 255), clampByte(b * 255)];
}

/**
 * 4 款内置单图层程序化自创动效样板（kind: "rgb-sync-layer"）
 */
export const AI_SINGLE_LAYER_RECIPES = Object.freeze([
  {
    id: 'layer-aurora-silk-dual-wave',
    label: '极光丝绸双波',
    description: '双股交错极光丝带配合高频碎星与流动雾场',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-layer',
      meta: {
        name: '极光丝绸双波',
        author: 'OpenFlux AI',
        description: '翠绿与靛蓝双波交错并随音频微微起伏',
      },
      mode: 'add',
      layer: {
        name: '极光丝绸双波',
        effectId: 'ai-procedural',
        blendMode: 'screen',
        opacity: 100,
        brightness: 100,
        speed: 3,
        colorMode: 'multi',
        colors: ['#10B981', '#22D3EE', '#6366F1'],
        proceduralSpec: {
          background: { color: '#030816', color2: '#0B1730', angle: 120 },
          primitives: [
            {
              type: 'field',
              colors: ['#042F2E', '#0F766E', '#1E3A8A'],
              blend: 'alpha',
              opacity: 0.65,
              freq: 1.2,
              speed: 0.5,
              softness: 0.85,
            },
            {
              type: 'wave',
              colors: ['#10B981', '#22D3EE', '#818CF8'],
              blend: 'screen',
              opacity: 0.92,
              cy: 0.36,
              size: 0.24,
              thickness: 0.16,
              freq: 2.0,
              speed: 0.95,
              softness: 0.72,
              audioMod: 'mid',
              audioAmount: 0.45,
            },
            {
              type: 'wave',
              colors: ['#38BDF8', '#A855F7', '#F472B6'],
              blend: 'add',
              opacity: 0.78,
              cy: 0.64,
              size: 0.22,
              thickness: 0.15,
              freq: 1.6,
              speed: -0.8,
              phase: 1.8,
              angle: 8,
              softness: 0.7,
              audioMod: 'bass',
              audioAmount: 0.5,
            },
            {
              type: 'sparkle',
              colors: ['#E0F2FE', '#67E8F9', '#C4B5FD'],
              blend: 'add',
              opacity: 0.86,
              count: 10,
              size: 0.08,
              speed: 1.2,
              audioMod: 'treble',
              audioAmount: 0.55,
            },
          ],
          post: { exposure: 1.08, contrast: 1.06, saturation: 1.1, vignette: 0.1 },
        },
      },
    },
  },
  {
    id: 'layer-dual-orbit-ring-orbs',
    label: '双轨星环光球',
    description: '中心扩散脉冲星环叠加两颗反向公转的霓虹光球',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-layer',
      meta: {
        name: '双轨星环光球',
        author: 'OpenFlux AI',
        description: '青蓝脉冲环与双公转能量球',
      },
      mode: 'add',
      layer: {
        name: '双轨星环光球',
        effectId: 'ai-procedural',
        blendMode: 'screen',
        opacity: 100,
        brightness: 100,
        speed: 3,
        colorMode: 'multi',
        colors: ['#00E5FF', '#3B82F6', '#EC4899'],
        proceduralSpec: {
          background: { color: '#050819', color2: '#130D2E', angle: 90 },
          primitives: [
            {
              type: 'ring',
              colors: ['#0EA5E9', '#38BDF8', '#A5F3FC'],
              blend: 'screen',
              opacity: 0.88,
              size: 0.62,
              thickness: 0.09,
              count: 3,
              speed: 0.75,
              softness: 0.65,
              audioMod: 'beat',
              audioAmount: 0.6,
            },
            {
              type: 'orb',
              colors: ['#00E5FF', '#3B82F6'],
              blend: 'add',
              opacity: 0.95,
              size: 0.24,
              orbitRadius: 0.28,
              orbitSpeed: 1.05,
              phase: 0,
              softness: 0.78,
            },
            {
              type: 'orb',
              colors: ['#F472B6', '#A855F7'],
              blend: 'add',
              opacity: 0.92,
              size: 0.22,
              orbitRadius: 0.28,
              orbitSpeed: -1.05,
              phase: 3.14,
              softness: 0.78,
            },
            {
              type: 'sparkle',
              colors: ['#FFFFFF', '#BAE6FD'],
              blend: 'add',
              opacity: 0.72,
              count: 8,
              size: 0.07,
              speed: 1.4,
            },
          ],
          post: { exposure: 1.06, contrast: 1.08, saturation: 1.12, vignette: 0.14 },
        },
      },
    },
  },
  {
    id: 'layer-neon-heartbeat-stardust',
    label: '霓虹心跳星尘',
    description: '居中脉动爱心叠加外扩光环与粉紫星尘氛围',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-layer',
      meta: {
        name: '霓虹心跳星尘',
        author: 'OpenFlux AI',
        description: '柔和浪漫的脉动爱心与星尘余晖',
      },
      mode: 'add',
      layer: {
        name: '霓虹心跳星尘',
        effectId: 'ai-procedural',
        blendMode: 'screen',
        opacity: 100,
        brightness: 100,
        speed: 3,
        colorMode: 'multi',
        colors: ['#FB7185', '#EC4899', '#FDE68A'],
        proceduralSpec: {
          background: { color: '#1B0617', color2: '#2D0B28', angle: 160 },
          primitives: [
            {
              type: 'field',
              colors: ['#3B0764', '#9D174D', '#BE123C'],
              blend: 'alpha',
              opacity: 0.45,
              freq: 1.1,
              speed: 0.4,
              softness: 0.9,
            },
            {
              type: 'ring',
              colors: ['#FB7185', '#F472B6'],
              blend: 'screen',
              opacity: 0.68,
              size: 0.7,
              thickness: 0.08,
              count: 2,
              speed: 0.68,
              softness: 0.7,
              audioMod: 'beat',
              audioAmount: 0.55,
            },
            {
              type: 'heart',
              colors: ['#FFF1F2', '#FB7185', '#EC4899'],
              blend: 'screen',
              opacity: 0.98,
              size: 0.44,
              speed: 1.0,
              softness: 0.68,
              audioMod: 'bass',
              audioAmount: 0.4,
            },
            {
              type: 'sparkle',
              colors: ['#FDE68A', '#FBCFE8', '#FFFFFF'],
              blend: 'add',
              opacity: 0.85,
              count: 11,
              size: 0.075,
              speed: 1.15,
            },
          ],
          post: { exposure: 1.06, contrast: 1.05, saturation: 1.12, vignette: 0.16 },
        },
      },
    },
  },
  {
    id: 'layer-quantum-vortex-beam',
    label: '量子旋涡光束',
    description: '深空青紫螺旋涡流结合扫掠光束与能量条纹',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-layer',
      meta: {
        name: '量子旋涡光束',
        author: 'OpenFlux AI',
        description: '高速旋转能量涡流与高对比斜向光带',
      },
      mode: 'add',
      layer: {
        name: '量子旋涡光束',
        effectId: 'ai-procedural',
        blendMode: 'screen',
        opacity: 100,
        brightness: 100,
        speed: 3,
        colorMode: 'multi',
        colors: ['#22D3EE', '#7C3AED', '#F59E0B'],
        proceduralSpec: {
          background: { color: '#030712', color2: '#1E1B4B', angle: 45 },
          primitives: [
            {
              type: 'vortex',
              colors: ['#06B6D4', '#6366F1', '#A855F7'],
              blend: 'screen',
              opacity: 0.9,
              count: 4,
              size: 0.56,
              freq: 1.9,
              speed: 1.0,
              softness: 0.62,
            },
            {
              type: 'beam',
              colors: ['#67E8F9', '#FDE047'],
              blend: 'add',
              opacity: 0.72,
              count: 2,
              size: 0.62,
              thickness: 0.1,
              speed: -0.9,
              audioMod: 'mid',
              audioAmount: 0.45,
            },
            {
              type: 'stripe',
              colors: ['#38BDF8', '#EC4899'],
              blend: 'add',
              opacity: 0.28,
              angle: 28,
              freq: 3.2,
              thickness: 0.16,
              speed: 0.7,
              softness: 0.65,
            },
            {
              type: 'orb',
              colors: ['#FFFFFF', '#67E8F9'],
              blend: 'add',
              opacity: 0.85,
              size: 0.14,
              softness: 0.82,
              audioMod: 'beat',
              audioAmount: 0.5,
            },
          ],
          post: { exposure: 1.08, contrast: 1.12, saturation: 1.14, vignette: 0.14 },
        },
      },
    },
  },
]);
