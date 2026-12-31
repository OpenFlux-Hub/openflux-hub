/**
 * OpenFlux Hub — 神光同步 WebGL2 / WebGL1 GPU 着色器离屏渲染器
 *
 * 设计原则：
 * - 零第三方依赖，纯原生 WebGL2 (优先) / WebGL1 (回退) 片元着色器合成。
 * - 使用小尺寸 RGBA UNSIGNED_BYTE 色板纹理 (8x12 与 8x1) 传递多色阶色板，
 *   避免 Windows ANGLE/D3D11 WebGL1 片段 uniform 向量数量超限。
 * - 所有循环边界均为 GLSL ES 1.00 编译期常量，严禁动态循环上限。
 * - 对 headless / 上下文丢失 / 不支持 GPU 的环境平滑返回 null，自动回退 CPU 路径。
 * - 零 Emoji、零闭源竞品名称、零 eval / new Function。
 */

import {
  MAX_PROCEDURAL_PRIMITIVES,
  compileProceduralSpec,
  prepareProceduralFrame,
} from './proceduralEffectEngine.js';

export const GPU_DEFAULT_WIDTH = 192;
export const GPU_DEFAULT_HEIGHT = 120;
export const GPU_PALETTE_TEX_W = 8;
export const GPU_PALETTE_TEX_H = MAX_PROCEDURAL_PRIMITIVES;

const SPEED_MULTIPLIERS = [0.45, 0.72, 1.0, 1.45, 2.0];

export const GPU_SUPPORTED_BUILTIN_EFFECTS = Object.freeze([
  'steady',
  'rainbow',
  'wave',
  'aurora',
  'breathing',
  'expansion',
  'cyber-neon',
  'lava',
  'nebula',
  'fire',
  'starfield',
  'meteor',
  'dual-slash',
  'sakura-drift',
]);

const GPU_BUILTIN_EFFECT_SET = new Set(GPU_SUPPORTED_BUILTIN_EFFECTS);

const BUILTIN_EFFECT_CODE = Object.freeze({
  steady: 0,
  rainbow: 1,
  wave: 2,
  aurora: 3,
  breathing: 4,
  expansion: 5,
  'cyber-neon': 6,
  lava: 7,
  nebula: 8,
  fire: 9,
  starfield: 10,
  meteor: 11,
  'dual-slash': 12,
  'sakura-drift': 13,
});

const DIRECTION_CODE = Object.freeze({
  right: 0,
  left: 1,
  down: 2,
  up: 3,
  outward: 4,
  inward: 5,
});

const COLOR_MODE_CODE = Object.freeze({
  solid: 0,
  multi: 1,
  rainbow: 2,
});

const HEX_CACHE = new Map();

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function clampByte(v) {
  const r = Math.round(v);
  return r < 0 ? 0 : r > 255 ? 255 : r;
}

function parseHexBytes(hex) {
  const key = typeof hex === 'string' ? hex : '';
  const hit = HEX_CACHE.get(key);
  if (hit) return hit;
  const clean = key.replace(/^#/, '').trim();
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  const rgb = Number.isNaN(num)
    ? [0, 229, 255]
    : [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
  if (HEX_CACHE.size >= 512) HEX_CACHE.clear();
  HEX_CACHE.set(key, rgb);
  return rgb;
}

function hashDet(n, seed) {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * 判断图层是否适合走 WebGL GPU 片元着色器渲染
 */
export function canRenderLayerOnGpu(layer) {
  if (!layer || layer.visible === false) return false;
  const effectId = layer.effectId || 'aurora';
  if (effectId === 'ai-procedural') return true;
  return GPU_BUILTIN_EFFECT_SET.has(effectId);
}

export const FULLSCREEN_VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * 单图层程序化动效完整 10 原语片元着色器 (GLSL ES 1.00)
 * 兼容 WebGL1 与 WebGL2（Windows ANGLE/D3D11）。
 * 原语参数通过 12 条 vec4 数组打包传递，色板通过 8x12 RGBA 纹理传递。
 */
export const PROCEDURAL_FRAGMENT_SHADER = `
precision mediump float;
varying vec2 vUv;

uniform int uPrimCount;
uniform vec4 uBg1;
uniform vec4 uBg2;
uniform vec4 uBgGrad;
uniform vec4 uLayerFlags;
uniform vec4 uPostA;
uniform vec4 uPostB;
uniform vec4 uP0[12];
uniform vec4 uP1[12];
uniform vec4 uP2[12];
uniform vec4 uP3[12];
uniform vec4 uP4[12];
uniform sampler2D uPaletteTex;

const float TWO_PI = 6.28318530718;
const float INV_TWO_PI = 0.15915494309;

float hashDet(float n, float seed) {
  return fract(sin(n * 127.1 + seed * 311.7) * 43758.5453123);
}

vec3 samplePal(float rowIdx, float colorCount, float pos01) {
  float cMax = max(1.0, colorCount);
  float clamped = clamp(pos01, 0.0, 1.0);
  float coord = cMax <= 1.5 ? 0.0 : clamped * (cMax - 1.0);
  float u = (coord + 0.5) / 8.0;
  float v = (rowIdx + 0.5) / 12.0;
  return texture2D(uPaletteTex, vec2(u, v)).rgb;
}

vec3 blendRgb(vec3 dst, vec3 src, float a, float mode) {
  float alpha = clamp(a, 0.0, 1.0);
  if (mode > 0.5 && mode < 1.5) {
    return clamp(dst + src * alpha, 0.0, 1.0);
  }
  if (mode >= 1.5 && mode < 2.5) {
    return max(dst, src * alpha);
  }
  if (mode >= 2.5) {
    return mix(dst, src, alpha);
  }
  vec3 s = clamp(src * alpha, 0.0, 1.0);
  return 1.0 - (1.0 - dst) * (1.0 - s);
}

void main() {
  float x = uLayerFlags.x > 0.5 ? (1.0 - vUv.x) : vUv.x;
  float y = uLayerFlags.y > 0.5 ? vUv.y : (1.0 - vUv.y);
  x = clamp(x, 0.0, 1.0);
  y = clamp(y, 0.0, 1.0);

  vec3 col = uBg1.rgb;
  if (uBgGrad.z > 0.5) {
    float gp = clamp((x - 0.5) * uBgGrad.x + (y - 0.5) * uBgGrad.y + 0.5, 0.0, 1.0);
    col = mix(uBg1.rgb, uBg2.rgb, gp);
  }

  for (int i = 0; i < 12; i++) {
    if (i >= uPrimCount) break;
    vec4 p0 = uP0[i];
    vec4 p1 = uP1[i];
    vec4 p2 = uP2[i];
    vec4 p3 = uP3[i];
    vec4 p4 = uP4[i];

    float typeCode = p0.x;
    float blendCode = p0.y;
    float boostedOp = p0.z;
    float colorCount = p0.w;

    float cx = p1.x;
    float cy = p1.y;
    float cosA = p1.z;
    float sinA = p1.w;

    float t = p2.x;
    float size = p2.y;
    float thickness = p2.z;
    float freq = p2.w;

    float count = p3.x;
    float softness = p3.y;
    float audioBoost = p3.z;
    float aux = p3.w;

    float dx = x - cx;
    float dy = y - cy;
    float rx = dx * cosA - dy * sinA;
    float ry = dx * sinA + dy * cosA;

    float intensity = 0.0;
    float colorPos = 0.5;

    if (typeCode < 0.5) {
      // wave
      float waveY = sin(rx * freq * TWO_PI - t * 2.2) * size * 0.5;
      float sigma = max(0.025, thickness * (0.45 + softness * 0.85));
      float d = (ry - waveY) / sigma;
      intensity = exp(-d * d);
      colorPos = fract(rx * 0.8 + 0.5 + t * 0.18);
    } else if (typeCode < 1.5) {
      // orb
      float dist = length(vec2(rx * 1.15, ry));
      float falloff = max(0.04, size * (0.55 + softness * 0.65));
      intensity = exp(-pow(max(0.0, dist / falloff), 1.85));
      colorPos = clamp(dist / max(0.08, size * 1.25), 0.0, 1.0);
    } else if (typeCode < 2.5) {
      // ring
      float dist = length(vec2(rx * 1.12, ry));
      float phase = fract(t * 0.48);
      float maxR = max(0.08, size * 1.2);
      float sigma = max(0.02, thickness * (0.35 + softness * 0.55));
      float rings = clamp(floor(count + 0.5), 1.0, 6.0);
      float best = 0.0;
      float bestPos = 0.0;
      for (int k = 0; k < 6; k++) {
        if (float(k) >= rings) break;
        float cyc = fract(phase + float(k) / rings);
        float d = (dist - cyc * maxR) / sigma;
        float val = exp(-d * d) * (1.0 - cyc * 0.65);
        if (val > best) {
          best = val;
          bestPos = cyc;
        }
      }
      intensity = best;
      colorPos = bestPos;
    } else if (typeCode < 3.5) {
      // beam
      float ang = atan(ry, rx * 1.05);
      float beams = clamp(floor(count + 0.5), 1.0, 8.0);
      float sector = TWO_PI / beams;
      float wrapped = mod(mod(ang - t * 1.35, sector) + sector, sector) - sector * 0.5;
      float width = max(0.06, thickness * 1.6);
      float dist = length(vec2(rx, ry));
      float aw = wrapped / width;
      intensity = exp(-aw * aw) * exp(-pow(max(0.0, dist / max(0.18, size * 2.2)), 1.4));
      colorPos = fract(ang * INV_TWO_PI - t * 0.12);
    } else if (typeCode < 4.5) {
      // stripe
      float sp = fract(rx * freq - t * 0.55);
      float dc = abs(sp - 0.5) * 2.0;
      float duty = clamp(thickness * 1.4, 0.08, 0.92);
      if (softness < 0.25) {
        intensity = dc < duty ? 1.0 : 0.0;
      } else {
        float edge = max(0.06, softness * 0.55);
        intensity = clamp(1.0 - max(0.0, dc - duty * 0.65) / edge, 0.0, 1.0);
      }
      colorPos = fract(rx * 0.5 + 0.5 + t * 0.1);
    } else if (typeCode < 5.5) {
      // vortex
      float dist = length(vec2(rx * 1.1, ry));
      float ang = atan(ry, rx * 1.1);
      float spiral = sin(ang * count + dist * freq * 5.2 - t * 2.4);
      float base = clamp(0.5 + 0.5 * spiral, 0.0, 1.0);
      float mask = exp(-pow(max(0.0, dist / max(0.18, size * 2.1)), 1.6));
      intensity = pow(max(0.0001, base), 1.2 + (1.0 - softness) * 2.2) * mask;
      colorPos = fract(ang * INV_TWO_PI + dist * 0.8 - t * 0.15);
    } else if (typeCode < 6.5) {
      // heart
      float sc = max(0.14, aux);
      float hx = (rx * 1.45) / sc;
      float hy = (-ry * 1.35 + sc * 0.12) / sc;
      float h2 = hx * hx + hy * hy - 0.72;
      float eq = h2 * h2 * h2 - hx * hx * hy * hy * hy;
      if (eq <= 0.0) {
        intensity = clamp(0.95 + eq * 0.18, 0.55, 1.0);
      } else {
        float halo = max(0.15, softness * 2.8);
        intensity = exp(-eq * (3.6 / halo)) * 0.78;
      }
      colorPos = clamp(length(vec2(hx, hy)) * 0.7, 0.0, 1.0);
    } else if (typeCode < 7.5) {
      // star
      float pts = clamp(floor(count + 0.5), 3.0, 12.0);
      float ang = atan(ry, rx) - t * 0.65;
      float dist = length(vec2(rx * 1.08, ry));
      float starR = size * (0.58 + 0.32 * cos(ang * pts));
      float d = dist - starR;
      if (d <= 0.0) {
        intensity = clamp(0.95 + (d / max(0.08, starR)) * 0.25, 0.45, 1.0);
      } else {
        float sigma = max(0.02, thickness * (0.4 + softness * 0.8));
        float sd = d / sigma;
        intensity = exp(-sd * sd);
      }
      colorPos = clamp(dist / max(0.1, size * 1.2), 0.0, 1.0);
    } else if (typeCode < 8.5) {
      // sparkle
      float nDots = clamp(floor(count + 0.5), 2.0, 16.0);
      float best = 0.0;
      float bestIdx = 0.0;
      float fi = float(i);
      for (int k = 0; k < 16; k++) {
        float fk = float(k);
        if (fk >= nDots) break;
        float seed = fi * 31.0 + fk * 13.0 + 7.0;
        float sx = 0.06 + hashDet(fk, seed) * 0.88;
        float sy = 0.08 + hashDet(fk + 5.0, seed + 3.0) * 0.84;
        float twPhase = hashDet(fk + 11.0, seed + 9.0) * TWO_PI;
        float twFreq = 1.8 + hashDet(fk, seed + 17.0) * 2.2;
        float twBase = clamp(0.5 + 0.5 * sin(t * twFreq + twPhase), 0.0, 1.0);
        float tw = pow(max(0.0001, twBase), 3.2);
        float ox = (x - sx) * 1.15;
        float oy = y - sy;
        float rad = max(0.025, size * (0.45 + 0.55 * hashDet(fk + 3.0, seed + 5.0)));
        float val = exp(-(ox * ox + oy * oy) / (rad * rad)) * tw;
        if (val > best) {
          best = val;
          bestIdx = fk;
        }
      }
      intensity = best;
      colorPos = nDots > 1.5 ? bestIdx / (nDots - 1.0) : 0.5;
    } else {
      // field
      float w1 = sin(rx * freq * 3.1 + t * 0.9);
      float w2 = cos(ry * freq * 2.7 - t * 0.72);
      float w3 = sin((rx + ry) * freq * 2.2 + t * 0.61);
      float n = clamp(0.5 + 0.1666666667 * (w1 + w2 + w3), 0.0, 1.0);
      intensity = pow(max(0.0001, n), 1.0 + (1.0 - softness) * 1.8);
      colorPos = n;
    }

    float a = boostedOp * intensity;
    if (a > 0.002) {
      vec3 src = samplePal(p4.x, colorCount, colorPos);
      col = blendRgb(col, src, a, blendCode);
    }
  }

  // Post processing
  float exposure = uPostA.x;
  float contrast = uPostA.y;
  float saturation = uPostA.z;
  float invGamma = uPostA.w;
  float vignette = uPostB.x;

  col = clamp(col * exposure, 0.0, 1.0);
  if (abs(contrast - 1.0) > 0.005) {
    col = clamp((col - 0.5) * contrast + 0.5, 0.0, 1.0);
  }
  if (abs(saturation - 1.0) > 0.005) {
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = clamp(vec3(luma) + (col - vec3(luma)) * saturation, 0.0, 1.0);
  }
  if (abs(invGamma - 1.0) > 0.005) {
    col = pow(max(col, vec3(0.0)), vec3(invGamma));
  }
  if (vignette > 0.005) {
    float dist = length(vec2((x - 0.5) * 1.45, (y - 0.5) * 1.45));
    float vig = clamp(1.0 - vignette * pow(max(0.0, dist), 1.8), 0.15, 1.0);
    col *= vig;
  }

  // 图层级亮度与额外饱和度
  float brightness = uLayerFlags.z;
  float layerSat = uLayerFlags.w;
  col = clamp(col * brightness, 0.0, 1.0);
  if (abs(layerSat - 1.0) > 0.005) {
    float luma2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = clamp(vec3(luma2) + (col - vec3(luma2)) * layerSat, 0.0, 1.0);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * 高频内置灯效 GPU 片元着色器 (GLSL ES 1.00)
 */
export const BUILTIN_FRAGMENT_SHADER = `
precision mediump float;
varying vec2 vUv;

uniform float uEffectCode;
uniform float uTime;
uniform float uColorMode;
uniform float uDirection;
uniform float uColorCount;
uniform vec4 uLayerFlags;
uniform sampler2D uPaletteTex;

const float TWO_PI = 6.28318530718;

vec3 hsvToRgb(float h, float s, float v) {
  float hue = mod(mod(h, 360.0) + 360.0, 360.0) / 60.0;
  float c = v * s;
  float x = c * (1.0 - abs(mod(hue, 2.0) - 1.0));
  float m = v - c;
  vec3 rgb;
  if (hue < 1.0) rgb = vec3(c, x, 0.0);
  else if (hue < 2.0) rgb = vec3(x, c, 0.0);
  else if (hue < 3.0) rgb = vec3(0.0, c, x);
  else if (hue < 4.0) rgb = vec3(0.0, x, c);
  else if (hue < 5.0) rgb = vec3(x, 0.0, c);
  else rgb = vec3(c, 0.0, x);
  return clamp(rgb + vec3(m), 0.0, 1.0);
}

vec3 samplePal(float pos01, float count) {
  float cMax = max(1.0, count);
  float coord = cMax <= 1.5 ? 0.0 : clamp(pos01, 0.0, 1.0) * (cMax - 1.0);
  return texture2D(uPaletteTex, vec2((coord + 0.5) / 8.0, 0.5)).rgb;
}

vec3 samplePalCycle(float pos01) {
  float p = fract(pos01);
  if (uColorCount <= 1.5) return samplePal(0.0, uColorCount);
  float scaled = p * uColorCount;
  float i0 = floor(scaled);
  float i1 = mod(i0 + 1.0, uColorCount);
  float f = scaled - i0;
  vec3 c0 = texture2D(uPaletteTex, vec2((i0 + 0.5) / 8.0, 0.5)).rgb;
  vec3 c1 = texture2D(uPaletteTex, vec2((i1 + 0.5) / 8.0, 0.5)).rgb;
  return mix(c0, c1, f);
}

float axisCoord(float x, float y) {
  if (uDirection > 0.5 && uDirection < 1.5) return 1.0 - x;
  if (uDirection >= 1.5 && uDirection < 2.5) return y;
  if (uDirection >= 2.5 && uDirection < 3.5) return 1.0 - y;
  if (uDirection >= 3.5 && uDirection < 4.5) return length(vec2(x - 0.5, y - 0.5)) * 1.414;
  if (uDirection >= 4.5) return 1.0 - length(vec2(x - 0.5, y - 0.5)) * 1.414;
  return x;
}

void main() {
  float x = uLayerFlags.x > 0.5 ? (1.0 - vUv.x) : vUv.x;
  float y = uLayerFlags.y > 0.5 ? vUv.y : (1.0 - vUv.y);
  x = clamp(x, 0.0, 1.0);
  y = clamp(y, 0.0, 1.0);
  float t = uTime;
  vec3 c0 = samplePal(0.0, uColorCount);
  vec3 col = vec3(0.0, 0.9, 1.0);

  if (uEffectCode < 0.5) {
    // steady
    if (uColorMode < 0.5) col = c0;
    else if (uColorMode > 1.5) col = hsvToRgb(x * 320.0 + y * 40.0, 0.94, 1.0);
    else if (uDirection >= 3.5) col = samplePal(length(vec2(x - 0.5, y - 0.5)) * 1.414, uColorCount);
    else col = samplePal(axisCoord(x, y), uColorCount);
  } else if (uEffectCode < 1.5) {
    // rainbow
    col = hsvToRgb(t * 58.0 + x * 45.0 + y * 25.0, 0.92, 1.0);
  } else if (uEffectCode < 2.5) {
    // wave
    float coord = uDirection > 0.5 && uDirection < 1.5 ? (1.0 - x)
      : uDirection >= 1.5 && uDirection < 2.5 ? y
      : uDirection >= 2.5 && uDirection < 3.5 ? (1.0 - y) : x;
    float phase = fract(coord * 1.15 - t * 0.42);
    if (uColorMode < 0.5) {
      float pulse = 0.25 + 0.75 * (0.5 + 0.5 * sin(phase * TWO_PI));
      col = c0 * pulse;
    } else if (uColorMode < 1.5) {
      col = samplePalCycle(phase);
    } else {
      col = hsvToRgb(phase * 360.0, 0.95, 1.0);
    }
  } else if (uEffectCode < 3.5) {
    // aurora
    float n1 = sin(x * 4.2 + t * 0.95) * 0.5 + 0.5;
    float n2 = cos(y * 3.6 - t * 0.72 + x * 1.8) * 0.5 + 0.5;
    float m = clamp(n1 * 0.55 + n2 * 0.45, 0.0, 1.0);
    if (uColorMode < 0.5) col = c0 * (0.35 + 0.65 * m);
    else if (uColorMode > 1.5) col = hsvToRgb(180.0 + m * 140.0 + t * 22.0, 0.88, 1.0);
    else col = samplePal(m, uColorCount);
  } else if (uEffectCode < 4.5) {
    // breathing
    float wave = 0.14 + 0.86 * (0.5 - 0.5 * cos(t * 1.65));
    if (uColorMode < 0.5) col = c0 * wave;
    else {
      float cyc = fract(t * 0.14);
      vec3 base = uColorMode > 1.5 ? hsvToRgb(cyc * 360.0, 0.92, 1.0) : samplePalCycle(cyc);
      col = base * wave;
    }
  } else if (uEffectCode < 5.5) {
    // expansion
    float dist = length(vec2(x - 0.5, (y - 0.5) * 0.85)) * 1.65;
    float sgn = uDirection >= 4.5 ? 1.0 : -1.0;
    float ring = fract(dist + sgn * t * 0.48);
    if (uColorMode < 0.5) {
      float glow = 0.2 + 0.8 * pow(max(0.0, 0.5 + 0.5 * cos(ring * TWO_PI)), 1.6);
      col = c0 * glow;
    } else if (uColorMode < 1.5) col = samplePalCycle(ring);
    else col = hsvToRgb(ring * 360.0, 0.95, 1.0);
  } else if (uEffectCode < 6.5) {
    // cyber-neon
    float ax = axisCoord(x, y);
    float p1 = pow(max(0.0, 0.5 + 0.5 * sin(ax * 6.8 - t * 2.2)), 2.2);
    float p2 = pow(max(0.0, 0.5 + 0.5 * cos(ax * 4.4 + y * 2.6 + t * 1.5)), 3.0);
    float scan = 0.88 + 0.12 * sin(y * 72.0 + t * 3.0);
    float m = clamp(p1 * 0.65 + p2 * 0.55, 0.0, 1.0);
    vec3 base = uColorMode < 0.5 ? c0
      : uColorMode < 1.5 ? samplePal(m, uColorCount)
      : mix(vec3(1.0, 0.0, 0.5), m < 0.5 ? vec3(0.475, 0.157, 0.792) : vec3(0.0, 0.898, 1.0), m);
    col = base * clamp((0.22 + 0.78 * m + 0.25 * p1 * p2) * scan, 0.0, 1.0);
  } else if (uEffectCode < 7.5) {
    // lava
    float wx = x + 0.16 * sin(y * 5.2 + t * 0.65);
    float wy = y + 0.16 * cos(x * 4.6 - t * 0.55);
    float n1 = sin(wx * 5.4 + t * 0.8) * 0.5 + 0.5;
    float n2 = cos(wy * 6.2 - t * 0.62 + n1 * 2.4) * 0.5 + 0.5;
    float n3 = sin((wx + wy) * 4.2 + n2 * 1.9 - t * 0.45) * 0.5 + 0.5;
    float heat = clamp(pow(max(0.0001, n1 * 0.4 + n2 * 0.35 + n3 * 0.25), 1.35), 0.0, 1.0);
    vec3 base;
    if (uColorMode < 0.5) {
      base = heat < 0.5 ? mix(vec3(0.14, 0.0, 0.0), c0, heat * 2.0) : mix(c0, vec3(1.0, 0.89, 0.71), (heat - 0.5) * 2.0);
    } else if (uColorMode < 1.5) {
      base = samplePal(heat, uColorCount);
    } else {
      base = heat < 0.33 ? mix(vec3(0.17, 0.0, 0.04), vec3(0.725, 0.11, 0.11), heat * 3.0)
        : heat < 0.66 ? mix(vec3(0.725, 0.11, 0.11), vec3(0.976, 0.45, 0.086), (heat - 0.33) * 3.0)
        : mix(vec3(0.976, 0.45, 0.086), vec3(0.992, 0.878, 0.278), (heat - 0.66) * 3.0);
    }
    col = base * (0.25 + 0.75 * heat);
  } else if (uEffectCode < 8.5) {
    // nebula
    vec2 d = vec2(x - 0.5, (y - 0.5) * 0.85);
    float r = length(d) * 2.0;
    float th = atan(d.y, d.x);
    float dirSign = (uDirection > 0.5 && uDirection < 1.5) || uDirection >= 4.5 ? -1.0 : 1.0;
    float spiral = 0.5 + 0.5 * sin(th * 3.0 - r * 7.5 + dirSign * t * 1.4);
    float halo = exp(-pow(max(0.0, r / 1.05), 1.8));
    float core = exp(-pow(max(0.0, r / 0.32), 2.0));
    float vm = clamp(spiral * 0.62 * halo + core * 0.68, 0.0, 1.0);
    vec3 base = uColorMode < 0.5 ? mix(vec3(0.043, 0.024, 0.125), c0, vm)
      : uColorMode < 1.5 ? samplePal(vm, uColorCount)
      : mix(vec3(0.118, 0.106, 0.294), vec3(0.925, 0.282, 0.6), vm);
    col = base * clamp(0.16 + 0.84 * vm + 0.18 * halo, 0.0, 1.0);
  } else if (uEffectCode < 9.5) {
    // fire
    float hi = 1.0 - y;
    float n1 = sin(x * 9.5 + t * 1.8) * 0.5 + 0.5;
    float n2 = cos(x * 15.2 - y * 8.4 + t * 3.4) * 0.5 + 0.5;
    float n3 = sin((x + y * 0.6) * 11.0 + t * 4.6) * 0.5 + 0.5;
    float flame = clamp((hi * 1.25 - 0.12) * (0.55 + 0.85 * (n1 * 0.35 + n2 * 0.4 + n3 * 0.25)), 0.0, 1.0);
    vec3 base = uColorMode < 0.5
      ? (flame < 0.5 ? mix(vec3(0.094, 0.008, 0.0), c0, flame * 2.0) : mix(c0, vec3(1.0, 0.969, 0.8), (flame - 0.5) * 2.0))
      : uColorMode < 1.5 ? samplePal(flame, uColorCount)
      : mix(vec3(0.863, 0.149, 0.149), vec3(0.98, 0.8, 0.082), flame);
    col = base * pow(max(0.0001, flame), 1.15);
  } else if (uEffectCode < 10.5) {
    // starfield
    float glow = 0.0;
    float tm = 0.0;
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float sx = fract(sin(fi * 12.9898 + 1.2) * 43758.5453);
      float sy = fract(sin(fi * 78.233 + 3.7) * 43758.5453);
      float dist = length(vec2(x - (0.08 + sx * 0.84), y - (0.1 + sy * 0.8)));
      float rad = 0.055 + mod(fi, 3.0) * 0.022;
      float tw = pow(max(0.0001, 0.5 + 0.5 * sin(t * (1.8 + mod(fi, 4.0) * 0.55) + fi * 2.1)), 2.4);
      float s = exp(-(dist * dist) / (rad * rad)) * tw;
      if (s > glow) { glow = s; tm = fi / 11.0; }
    }
    vec3 base = uColorMode < 0.5 ? c0 : uColorMode < 1.5 ? samplePal(tm, uColorCount) : hsvToRgb(210.0 + tm * 120.0 + t * 14.0, 0.55, 1.0);
    col = clamp(vec3(0.024, 0.039, 0.094) + base * clamp(glow * 1.15, 0.0, 1.0), 0.0, 1.0);
  } else if (uEffectCode < 11.5) {
    // meteor
    float dir = uDirection > 0.5 && uDirection < 1.5 ? -1.0 : 1.0;
    float vert = uDirection >= 1.5 && uDirection < 3.5 ? 1.0 : 0.0;
    float energy = 0.0;
    float tm = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      float seed = fi * 1.37 + 0.4;
      float sp = 0.42 + mod(fi, 3.0) * 0.14;
      float headU = mod(t * sp + seed, 1.45) - 0.22;
      float laneV = 0.14 + mod(fi * 0.19 + 0.08, 0.72);
      float px = vert > 0.5 ? y : x;
      float py = vert > 0.5 ? x : y;
      float tp = dir > 0.0 ? px : (1.0 - px);
      float slant = vert > 0.5 ? 0.08 : 0.22;
      float cd = abs(py - (laneV + (tp - headU) * slant));
      float along = headU - tp;
      if (cd <= 0.09 && along >= -0.02 && along <= 0.48) {
        float tail = along < 0.0 ? exp(-(along * along) / (0.018 * 0.018)) : exp(-along * 7.5);
        float wm = exp(-(cd * cd) / (0.032 * 0.032));
        float e = tail * wm;
        if (e > energy) { energy = e; tm = fi / 4.0; }
      }
    }
    vec3 base = uColorMode < 0.5 ? c0 : uColorMode < 1.5 ? samplePal(tm, uColorCount) : hsvToRgb(195.0 + tm * 130.0 + t * 22.0, 0.85, 1.0);
    float e = clamp(energy * 1.25, 0.0, 1.0);
    col = clamp(vec3(0.031, 0.047, 0.086) + base * e + vec3(0.47, 0.47, 0.51) * (e * e * e), 0.0, 1.0);
  } else if (uEffectCode < 12.5) {
    // dual-slash
    float dir = uDirection > 0.5 && uDirection < 1.5 ? -1.0 : 1.0;
    float cyc = mod(t * 0.78, 1.4) - 0.2;
    float s1 = dir > 0.0 ? cyc : (1.0 - cyc);
    float d1 = abs((x - s1) * 0.82 + (y - 0.5) * 0.58);
    float d2 = abs((x - (1.0 - s1)) * 0.82 - (y - 0.5) * 0.58);
    float b1 = exp(-(d1 * d1) / (0.055 * 0.055));
    float b2 = exp(-(d2 * d2) / (0.055 * 0.055));
    vec3 c2 = uColorMode < 0.5 ? c0 : samplePal(1.0, uColorCount);
    col = clamp(vec3(0.039, 0.039, 0.094) + c0 * b1 + c2 * b2, 0.0, 1.0);
  } else {
    // sakura-drift
    float petal = 0.0;
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float px = mod(1.15 - mod(t * (0.14 + mod(fi, 3.0) * 0.04) + fi * 0.17, 1.3), 1.3) - 0.1;
      float py = mod(t * (0.18 + mod(fi, 4.0) * 0.03) + fi * 0.23, 1.2) - 0.1 + 0.04 * sin(t * 2.2 + fi);
      float d = length(vec2((x - px) * 1.3, y - py));
      if (d < 0.18) petal = max(petal, exp(-(d * d) / (0.068 * 0.068)));
    }
    float moon = 0.2 + 0.18 * (0.5 + 0.5 * sin(x * 3.1 + y * 2.4 - t * 0.55));
    vec3 base = uColorMode < 0.5 ? mix(vec3(0.149, 0.039, 0.094), c0, clamp(moon + petal * 0.72, 0.0, 1.0))
      : uColorMode < 1.5 ? samplePal(clamp(moon + petal * 0.72, 0.0, 1.0), uColorCount)
      : mix(vec3(0.957, 0.447, 0.714), vec3(0.988, 0.906, 0.953), clamp(moon + petal * 0.72, 0.0, 1.0));
    col = clamp(base * clamp(0.24 + moon * 0.4 + petal * 0.85, 0.0, 1.0), 0.0, 1.0);
  }

  float brightness = uLayerFlags.z;
  float layerSat = uLayerFlags.w;
  col = clamp(col * brightness, 0.0, 1.0);
  if (abs(layerSat - 1.0) > 0.005) {
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = clamp(vec3(luma) + (col - vec3(luma)) * layerSat, 0.0, 1.0);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * 纯函数：将程序化动效单图层打包为 WebGL uniform 数组与 RGBA 色板字节缓冲。
 * 可在 Node.js 单元测试中直接验证打包正确性与数值边界。
 */
export function packProceduralGpuParams(rawSpec, timeSec, runtimeCtx = {}, layer = {}) {
  const frame = prepareProceduralFrame(rawSpec, timeSec, runtimeCtx);
  const compiled = frame.compiled;
  const primCount = Math.min(compiled.primCount, MAX_PROCEDURAL_PRIMITIVES);

  const p0 = new Float32Array(MAX_PROCEDURAL_PRIMITIVES * 4);
  const p1 = new Float32Array(MAX_PROCEDURAL_PRIMITIVES * 4);
  const p2 = new Float32Array(MAX_PROCEDURAL_PRIMITIVES * 4);
  const p3 = new Float32Array(MAX_PROCEDURAL_PRIMITIVES * 4);
  const p4 = new Float32Array(MAX_PROCEDURAL_PRIMITIVES * 4);
  const paletteBytes = new Uint8Array(GPU_PALETTE_TEX_W * GPU_PALETTE_TEX_H * 4);

  for (let i = 0; i < primCount; i += 1) {
    const p = compiled.primitives[i];
    const fp = frame.prims[i];
    const base = i * 4;

    p0[base] = p.typeCode;
    p0[base + 1] = p.blendCode;
    p0[base + 2] = fp.boostedOpacity;
    p0[base + 3] = p.colorCount;

    p1[base] = fp.cx;
    p1[base + 1] = fp.cy;
    p1[base + 2] = p.cosA;
    p1[base + 3] = p.sinA;

    p2[base] = fp.t;
    p2[base + 1] = fp.size;
    p2[base + 2] = p.thickness;
    p2[base + 3] = p.freq;

    p3[base] = p.count;
    p3[base + 1] = p.softness;
    p3[base + 2] = fp.audioBoost;
    p3[base + 3] = p.typeCode === 6 ? fp.heartSc : 0;

    p4[base] = i;

    const rowOffset = i * GPU_PALETTE_TEX_W * 4;
    const cc = Math.min(p.colorCount, GPU_PALETTE_TEX_W);
    for (let c = 0; c < cc; c += 1) {
      const rgb = p.colorsRgb[c];
      const o = rowOffset + c * 4;
      paletteBytes[o] = clampByte(rgb[0] * 255);
      paletteBytes[o + 1] = clampByte(rgb[1] * 255);
      paletteBytes[o + 2] = clampByte(rgb[2] * 255);
      paletteBytes[o + 3] = 255;
    }
    if (cc > 0) {
      const last = p.colorsRgb[cc - 1];
      const lr = clampByte(last[0] * 255);
      const lg = clampByte(last[1] * 255);
      const lb = clampByte(last[2] * 255);
      for (let c = cc; c < GPU_PALETTE_TEX_W; c += 1) {
        const o = rowOffset + c * 4;
        paletteBytes[o] = lr;
        paletteBytes[o + 1] = lg;
        paletteBytes[o + 2] = lb;
        paletteBytes[o + 3] = 255;
      }
    }
  }

  const brightness = clamp(Number(layer?.brightness ?? 100) / 100, 0, 1);
  const layerSat =
    layer?.saturation !== undefined ? clamp(Number(layer.saturation) / 100, 0, 2) : 1;

  return {
    primCount,
    bg1: [compiled.bgColor1[0], compiled.bgColor1[1], compiled.bgColor1[2], 1],
    bg2: [compiled.bgColor2[0], compiled.bgColor2[1], compiled.bgColor2[2], 1],
    bgGrad: [compiled.bgCos, compiled.bgSin, compiled.hasBgGradient ? 1 : 0, 0],
    layerFlags: [layer?.flipX ? 1 : 0, layer?.flipY ? 1 : 0, brightness, layerSat],
    postA: [
      compiled.post.exposure,
      compiled.post.contrast,
      compiled.post.saturation,
      compiled.post.invGamma,
    ],
    postB: [compiled.post.vignette, 0, 0, 0],
    p0,
    p1,
    p2,
    p3,
    p4,
    paletteBytes,
  };
}

function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function createPaletteTexture(gl, width, height) {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(width * height * 4)
  );
  return tex;
}

/**
 * 离屏 WebGL2/WebGL1 图层着色器渲染器
 */
export class RgbGpuLayerRenderer {
  constructor(width = GPU_DEFAULT_WIDTH, height = GPU_DEFAULT_HEIGHT) {
    this.width = width;
    this.height = height;
    this.canvas = null;
    this.gl = null;
    this.backend = 'cpu';
    this.rendererName = '';
    this.lost = false;
    this.procProg = null;
    this.procLoc = null;
    this.procTex = null;
    this.builtinProg = null;
    this.builtinLoc = null;
    this.builtinTex = null;
    this.quadBuf = null;
    this._builtinPaletteBytes = new Uint8Array(GPU_PALETTE_TEX_W * 4);
    this._onContextLost = (e) => {
      e.preventDefault();
      this.lost = true;
    };
    this._onContextRestored = () => {
      this.lost = false;
      this._initResources();
    };
    this._initContext();
  }

  _initContext() {
    if (typeof document === 'undefined') return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      const attrs = {
        alpha: true,
        premultipliedAlpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      };
      let gl = null;
      let backend = 'cpu';
      try {
        gl = canvas.getContext('webgl2', attrs);
        if (gl) backend = 'webgl2';
      } catch {
        gl = null;
      }
      if (!gl) {
        try {
          gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
          if (gl) backend = 'webgl';
        } catch {
          gl = null;
        }
      }
      if (!gl) return;

      this.canvas = canvas;
      this.gl = gl;
      this.backend = backend;
      try {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          this.rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        }
      } catch {
        this.rendererName = '';
      }
      canvas.addEventListener('webglcontextlost', this._onContextLost, false);
      canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
      this._initResources();
    } catch {
      this.gl = null;
      this.backend = 'cpu';
    }
  }

  _initResources() {
    const gl = this.gl;
    if (!gl) return;

    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const procProg = linkProgram(gl, FULLSCREEN_VERTEX_SHADER, PROCEDURAL_FRAGMENT_SHADER);
    if (procProg) {
      this.procProg = procProg;
      this.procTex = createPaletteTexture(gl, GPU_PALETTE_TEX_W, GPU_PALETTE_TEX_H);
      this.procLoc = {
        aPos: gl.getAttribLocation(procProg, 'aPos'),
        uPrimCount: gl.getUniformLocation(procProg, 'uPrimCount'),
        uBg1: gl.getUniformLocation(procProg, 'uBg1'),
        uBg2: gl.getUniformLocation(procProg, 'uBg2'),
        uBgGrad: gl.getUniformLocation(procProg, 'uBgGrad'),
        uLayerFlags: gl.getUniformLocation(procProg, 'uLayerFlags'),
        uPostA: gl.getUniformLocation(procProg, 'uPostA'),
        uPostB: gl.getUniformLocation(procProg, 'uPostB'),
        uP0: gl.getUniformLocation(procProg, 'uP0'),
        uP1: gl.getUniformLocation(procProg, 'uP1'),
        uP2: gl.getUniformLocation(procProg, 'uP2'),
        uP3: gl.getUniformLocation(procProg, 'uP3'),
        uP4: gl.getUniformLocation(procProg, 'uP4'),
        uPaletteTex: gl.getUniformLocation(procProg, 'uPaletteTex'),
      };
    }

    const builtinProg = linkProgram(gl, FULLSCREEN_VERTEX_SHADER, BUILTIN_FRAGMENT_SHADER);
    if (builtinProg) {
      this.builtinProg = builtinProg;
      this.builtinTex = createPaletteTexture(gl, GPU_PALETTE_TEX_W, 1);
      this.builtinLoc = {
        aPos: gl.getAttribLocation(builtinProg, 'aPos'),
        uEffectCode: gl.getUniformLocation(builtinProg, 'uEffectCode'),
        uTime: gl.getUniformLocation(builtinProg, 'uTime'),
        uColorMode: gl.getUniformLocation(builtinProg, 'uColorMode'),
        uDirection: gl.getUniformLocation(builtinProg, 'uDirection'),
        uColorCount: gl.getUniformLocation(builtinProg, 'uColorCount'),
        uLayerFlags: gl.getUniformLocation(builtinProg, 'uLayerFlags'),
        uPaletteTex: gl.getUniformLocation(builtinProg, 'uPaletteTex'),
      };
    }
  }

  isAvailable() {
    return Boolean(this.gl && !this.lost && this.procProg && this.builtinProg && this.canvas);
  }

  getBackendInfo() {
    const active = this.isAvailable();
    return {
      active,
      backend: active ? this.backend : 'cpu',
      renderer: active ? this.rendererName : '',
    };
  }

  renderLayer(layer, timeSec, runtimeCtx = {}) {
    if (!this.isAvailable() || !layer) return null;
    const effectId = layer.effectId || 'aurora';
    const gl = this.gl;

    const speedIdx = clamp(Math.round(Number(layer.speed ?? 3)) - 1, 0, SPEED_MULTIPLIERS.length - 1);
    const speedMul = SPEED_MULTIPLIERS[speedIdx];
    const layerTime = (layer.reverseTime ? -timeSec : timeSec) * speedMul;

    if (effectId === 'ai-procedural') {
      const packed = packProceduralGpuParams(layer.proceduralSpec, layerTime, runtimeCtx, layer);
      const loc = this.procLoc;
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.procProg);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.procTex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        GPU_PALETTE_TEX_W,
        GPU_PALETTE_TEX_H,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        packed.paletteBytes
      );
      gl.uniform1i(loc.uPaletteTex, 0);

      gl.uniform1i(loc.uPrimCount, packed.primCount);
      gl.uniform4f(loc.uBg1, packed.bg1[0], packed.bg1[1], packed.bg1[2], packed.bg1[3]);
      gl.uniform4f(loc.uBg2, packed.bg2[0], packed.bg2[1], packed.bg2[2], packed.bg2[3]);
      gl.uniform4f(loc.uBgGrad, packed.bgGrad[0], packed.bgGrad[1], packed.bgGrad[2], 0);
      gl.uniform4f(
        loc.uLayerFlags,
        packed.layerFlags[0],
        packed.layerFlags[1],
        packed.layerFlags[2],
        packed.layerFlags[3]
      );
      gl.uniform4f(loc.uPostA, packed.postA[0], packed.postA[1], packed.postA[2], packed.postA[3]);
      gl.uniform4f(loc.uPostB, packed.postB[0], 0, 0, 0);
      gl.uniform4fv(loc.uP0, packed.p0);
      gl.uniform4fv(loc.uP1, packed.p1);
      gl.uniform4fv(loc.uP2, packed.p2);
      gl.uniform4fv(loc.uP3, packed.p3);
      gl.uniform4fv(loc.uP4, packed.p4);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return this.canvas;
    }

    const effCode = BUILTIN_EFFECT_CODE[effectId];
    if (effCode === undefined) return null;

    const colors =
      Array.isArray(layer.colors) && layer.colors.length > 0
        ? layer.colors
        : ['#00E5FF', '#3B82F6', '#A855F7'];
    const cc = Math.min(colors.length, GPU_PALETTE_TEX_W);
    const bytes = this._builtinPaletteBytes;
    for (let i = 0; i < cc; i += 1) {
      const rgb = parseHexBytes(colors[i]);
      const o = i * 4;
      bytes[o] = rgb[0];
      bytes[o + 1] = rgb[1];
      bytes[o + 2] = rgb[2];
      bytes[o + 3] = 255;
    }
    const last = parseHexBytes(colors[cc - 1]);
    for (let i = cc; i < GPU_PALETTE_TEX_W; i += 1) {
      const o = i * 4;
      bytes[o] = last[0];
      bytes[o + 1] = last[1];
      bytes[o + 2] = last[2];
      bytes[o + 3] = 255;
    }

    const brightness = clamp(Number(layer?.brightness ?? 100) / 100, 0, 1);
    const layerSat =
      layer?.saturation !== undefined ? clamp(Number(layer.saturation) / 100, 0, 2) : 1;
    const colorModeCode = COLOR_MODE_CODE[layer.colorMode || 'multi'] ?? 1;
    const dirCode = DIRECTION_CODE[layer.direction || 'right'] ?? 0;

    const loc = this.builtinLoc;
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.builtinProg);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.builtinTex);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      GPU_PALETTE_TEX_W,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      bytes
    );
    gl.uniform1i(loc.uPaletteTex, 0);
    gl.uniform1f(loc.uEffectCode, effCode);
    gl.uniform1f(loc.uTime, layerTime);
    gl.uniform1f(loc.uColorMode, colorModeCode);
    gl.uniform1f(loc.uDirection, dirCode);
    gl.uniform1f(loc.uColorCount, cc);
    gl.uniform4f(loc.uLayerFlags, layer.flipX ? 1 : 0, layer.flipY ? 1 : 0, brightness, layerSat);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.canvas;
  }

  dispose() {
    const gl = this.gl;
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this._onContextLost, false);
      this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored, false);
    }
    if (gl) {
      try {
        if (this.procTex) gl.deleteTexture(this.procTex);
        if (this.builtinTex) gl.deleteTexture(this.builtinTex);
        if (this.quadBuf) gl.deleteBuffer(this.quadBuf);
        if (this.procProg) gl.deleteProgram(this.procProg);
        if (this.builtinProg) gl.deleteProgram(this.builtinProg);
      } catch {
        // 忽略上下文已丢失时的清理异常
      }
    }
    this.procTex = null;
    this.builtinTex = null;
    this.quadBuf = null;
    this.procProg = null;
    this.builtinProg = null;
    this.gl = null;
    this.canvas = null;
  }
}
