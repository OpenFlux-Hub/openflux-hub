/**
 * OpenFlux FX v1 — 声明式 AI 灯效配方规范、校验器、编译器与提示词生成器
 *
 * 安全设计：
 * - 100% 纯声明式 JSON，严禁 eval / new Function / 任意脚本执行
 * - 100% 零 DOM 依赖，可在 Node 单测与浏览器/Electron 渲染端直接复用
 * - 统一支持 OpenFlux 三种声明式灯效格式：
 *   1) kind: "rgb-sync-layer"（单图层自创原语动效：10 种可组合原语 / 音频调制 / 后处理）
 *   2) kind: "rgb-sync-scene"（神光同步：多叠层 / 28 款特效 / 5 种混合模式 / 自定义波形）
 *   3) kind: "gif-keyframe-animation"（GIF 逐键灯效：底色 / 2D ASCII 像素画 / 键名映射 / 关键帧补间）
 * - 对包含可执行脚本字段（kind: "script" / code / eval）的输入执行安全拦截
 */

import {
  AI_SINGLE_LAYER_RECIPES,
  normalizeProceduralSpec,
} from './proceduralEffectEngine.js';

export { AI_SINGLE_LAYER_RECIPES };

export const OPENFLUX_FX_VERSION = 1;
export const MAX_AI_RGB_LAYERS = 10;
export const MAX_AI_GIF_FRAMES = 48;

export const VALID_EFFECT_IDS = Object.freeze([
  'steady',
  'breathing',
  'aurora',
  'expansion',
  'wave',
  'rainbow',
  'time-cycle',
  'music',
  'screen',
  'cyber-neon',
  'lava',
  'nebula',
  'meteor',
  'starfield',
  'fire',
  'rain-ripple',
  'radar',
  'custom-shader',
  'sakura-drift',
  'heartbeat-bloom',
  'ink-jiangnan',
  'frost-tide',
  'dual-slash',
  'prism-triangle',
  'blue-rose',
  'ember-cat',
  'ai-procedural',
]);

export const VALID_BLEND_MODES = Object.freeze([
  'screen',
  'lighten',
  'normal',
  'overlay',
  'multiply',
]);

export const VALID_CUSTOM_PATTERNS = Object.freeze([
  'linear',
  'radial',
  'conic',
  'plasma',
  'checker',
]);

export const VALID_DIRECTIONS = Object.freeze([
  'right',
  'left',
  'down',
  'up',
  'outward',
  'inward',
]);

export const VALID_COLOR_MODES = Object.freeze(['rainbow', 'multi', 'solid']);

export const VALID_MUSIC_STYLES = Object.freeze([
  'mirror-bars',
  'vu-meter',
  'bass-fire',
  'aurora-audio',
  'spectrum',
  'expand',
  'heart',
  'star',
  'ripple',
  'wave',
  'current',
  'laser',
  'neon',
  'pulse',
  'track',
  'stream',
  'spotlight',
  'matrix',
]);

export const VALID_MUSIC_PROFILES = Object.freeze(['soft', 'standard', 'intense']);

const KEY_ALIAS_GROUPS = [
  ['SPACE', 'SPC', 'SPACEBAR'],
  ['ENTER', 'ENT', 'RETURN'],
  ['BACKSPACE', 'BKSP', 'BS'],
  ['ESC', 'ESCAPE'],
  ['UP', 'ARROWUP'],
  ['DOWN', 'ARROWDOWN'],
  ['LEFT', 'ARROWLEFT'],
  ['RIGHT', 'ARROWRIGHT'],
  ['SHIFT', 'LSHIFT', 'LSFT'],
  ['RSHIFT', 'RSFT'],
  ['CTRL', 'LCTRL', 'LCTL', 'CONTROL'],
  ['RCTRL', 'RCTL'],
  ['ALT', 'LALT'],
  ['RALT'],
  ['WIN', 'LGUI', 'GUI', 'SUPER', 'META'],
  ['CAPS', 'CAPSLOCK'],
  ['TAB'],
  ['DEL', 'DELETE'],
  ['INS', 'INSERT'],
  ['HOME', 'HM'],
  ['END', 'EN'],
  ['PGUP', 'PAGEUP', 'PU'],
  ['PGDN', 'PAGEDOWN', 'PD'],
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function hexToRgbTuple(hex) {
  const clean = String(hex || '').trim();
  if (!HEX_COLOR_RE.test(clean)) return null;
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function normalizeHexColor(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`;
  return null;
}

function normalizeKeyToken(label) {
  return String(label || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .trim();
}

/**
 * 从 AI 回复文本中安全提取 JSON 对象（兼容 markdown 代码块与前导 BOM）
 */
export function extractJsonFromAiReply(rawText) {
  if (typeof rawText !== 'string') {
    return { ok: false, data: null, error: '请输入或粘贴 AI 生成的 JSON 内容' };
  }
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { ok: false, data: null, error: '输入内容为空，请粘贴 JSON 代码块' };
  }

  let candidate = '';
  const fencedMatch = cleaned.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fencedMatch && fencedMatch[1]) {
    candidate = fencedMatch[1].trim();
  } else {
    const firstBrace = cleaned.indexOf('{');
    if (firstBrace === -1) {
      return { ok: false, data: null, error: '未找到有效的 JSON 对象（缺少 { }）' };
    }
    let depth = 0;
    let inString = false;
    let escaped = false;
    let endBrace = -1;
    for (let i = firstBrace; i < cleaned.length; i += 1) {
      const ch = cleaned[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          endBrace = i;
          break;
        }
      }
    }
    candidate = endBrace !== -1 ? cleaned.slice(firstBrace, endBrace + 1) : cleaned.slice(firstBrace);
  }

  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, data: null, error: '顶层 JSON 必须是一个对象 { ... }' };
    }
    return { ok: true, data: parsed, error: null };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `JSON 解析失败：${err?.message || '请检查引号、逗号与括号是否闭合'}`,
    };
  }
}

function compileSingleLayer(raw, label, errors, warnings) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push(`${label} 必须是对象`);
    return null;
  }
  const effectId = String(raw.effectId || (raw.proceduralSpec ? 'ai-procedural' : 'aurora')).trim();
  if (!VALID_EFFECT_IDS.includes(effectId)) {
    errors.push(
      `${label}.effectId "${effectId}" 不支持，可选：${VALID_EFFECT_IDS.join(', ')}`
    );
    return null;
  }
  const blendMode = String(raw.blendMode || 'screen').trim();
  if (!VALID_BLEND_MODES.includes(blendMode)) {
    errors.push(
      `${label}.blendMode "${blendMode}" 不支持，可选：${VALID_BLEND_MODES.join(', ')}`
    );
    return null;
  }
  const colorMode = String(raw.colorMode || 'multi').trim();
  if (!VALID_COLOR_MODES.includes(colorMode)) {
    errors.push(
      `${label}.colorMode "${colorMode}" 不支持，可选：${VALID_COLOR_MODES.join(', ')}`
    );
    return null;
  }

  let colors = ['#00E5FF', '#A855F7'];
  if (Array.isArray(raw.colors) && raw.colors.length > 0) {
    const parsedColors = [];
    for (const c of raw.colors.slice(0, 7)) {
      const norm = normalizeHexColor(c);
      if (!norm) {
        errors.push(`${label}.colors 包含无效颜色 "${c}"（须为 #RRGGBB）`);
      } else {
        parsedColors.push(norm);
      }
    }
    if (parsedColors.length > 0) colors = parsedColors;
  }

  let proceduralSpec = null;
  if (raw.proceduralSpec !== undefined && raw.proceduralSpec !== null) {
    const proc = normalizeProceduralSpec(raw.proceduralSpec);
    if (!proc.ok) {
      for (const e of proc.errors) errors.push(`${label}: ${e}`);
      return null;
    }
    for (const w of proc.warnings) warnings.push(`${label}: ${w}`);
    proceduralSpec = proc.spec;
  } else if (effectId === 'ai-procedural') {
    errors.push(`${label} 使用 effectId "ai-procedural" 时必须提供有效的 proceduralSpec 对象（含 1~12 个 primitives 原语）`);
    return null;
  }

  const direction = VALID_DIRECTIONS.includes(raw.direction) ? raw.direction : 'right';
  const musicStyle = VALID_MUSIC_STYLES.includes(raw.musicStyle) ? raw.musicStyle : 'spectrum';
  const musicProfile = VALID_MUSIC_PROFILES.includes(raw.musicProfile) ? raw.musicProfile : 'standard';
  const customPattern = VALID_CUSTOM_PATTERNS.includes(raw.customPattern)
    ? raw.customPattern
    : 'linear';
  const musicFloorColor = normalizeHexColor(raw.musicFloorColor) || '#1E3A8A';

  const rectRaw = raw.rect && typeof raw.rect === 'object' ? raw.rect : {};
  const rect = {
    x: clamp(Number.isFinite(Number(rectRaw.x)) ? Number(rectRaw.x) : 0.0, -1, 1.5),
    y: clamp(Number.isFinite(Number(rectRaw.y)) ? Number(rectRaw.y) : 0.0, -1, 1.5),
    w: clamp(Number.isFinite(Number(rectRaw.w)) ? Number(rectRaw.w) : 1.0, 0.1, 2.5),
    h: clamp(Number.isFinite(Number(rectRaw.h)) ? Number(rectRaw.h) : 1.0, 0.1, 2.5),
    rotation: clamp(Number.isFinite(Number(rectRaw.rotation)) ? Number(rectRaw.rotation) : 0, -180, 180),
  };

  return {
    name: String(raw.name || 'AI 灯效层').trim().slice(0, 24),
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    effectId,
    blendMode,
    opacity: clamp(Math.round(Number(raw.opacity ?? 92)), 10, 100),
    brightness: clamp(Math.round(Number(raw.brightness ?? 100)), 0, 100),
    speed: clamp(Math.round(Number(raw.speed ?? 3)), 1, 5),
    direction,
    colorMode,
    colors,
    flipX: Boolean(raw.flipX),
    flipY: Boolean(raw.flipY),
    reverseTime: Boolean(raw.reverseTime),
    saturation: clamp(Math.round(Number(raw.saturation ?? 100)), 0, 150),
    musicStyle,
    musicProfile,
    musicSmoothing: clamp(Math.round(Number(raw.musicSmoothing ?? 45)), 0, 95),
    musicStereoSplit: Boolean(raw.musicStereoSplit),
    musicFloorEnabled: Boolean(raw.musicFloorEnabled),
    musicFloorColor,
    musicFloorOpacity: clamp(Math.round(Number(raw.musicFloorOpacity ?? 25)), 0, 70),
    customPattern,
    customAngle: clamp(Math.round(Number(raw.customAngle ?? 35)), 0, 360),
    customScale: clamp(Number(raw.customScale ?? 1.4), 0.5, 4.0),
    customSoftness: clamp(Math.round(Number(raw.customSoftness ?? 60)), 0, 100),
    rect,
    ...(proceduralSpec ? { proceduralSpec } : {}),
  };
}

/**
 * 校验并编译 AI 单图层自创动效配方（kind: "rgb-sync-layer"）
 */
export function validateAndCompileRgbSyncLayerRecipe(input) {
  let obj = input;
  if (typeof input === 'string') {
    const extracted = extractJsonFromAiReply(input);
    if (!extracted.ok) {
      return { ok: false, errors: [extracted.error], warnings: [], recipe: null };
    }
    obj = extracted.data;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, errors: ['单图层配方必须是一个 JSON 对象'], warnings: [], recipe: null };
  }
  if (obj.kind === 'script' || typeof obj.code === 'string') {
    return {
      ok: false,
      errors: [
        '检测到可执行脚本字段 (kind: "script" / code)：出于安全规范 OpenFlux Hub 禁止执行任意 JS 脚本 (eval)。请使用 OpenFlux FX v1 纯声明式单图层 proceduralSpec（10 种可组合原语）。',
      ],
      warnings: [],
      recipe: null,
    };
  }
  if (obj.kind && obj.kind !== 'rgb-sync-layer') {
    return {
      ok: false,
      errors: [`单图层配方 kind 应为 "rgb-sync-layer"，当前为 "${obj.kind}"`],
      warnings: [],
      recipe: null,
    };
  }

  const errors = [];
  const warnings = [];
  const rawLayer =
    obj.layer && typeof obj.layer === 'object' && !Array.isArray(obj.layer) ? obj.layer : obj;
  const compiled = compileSingleLayer(rawLayer, 'layer', errors, warnings);
  if (errors.length > 0 || !compiled) {
    return { ok: false, errors, warnings, recipe: null };
  }

  const rawName = String(obj.meta?.name || compiled.name || obj.name || '').trim();
  const name = rawName ? rawName.slice(0, 28) : 'AI 单层动效';
  const modeRaw = String(obj.mode || 'add').toLowerCase();
  const mode = ['add', 'update-active', 'replace', 'new-canvas'].includes(modeRaw)
    ? modeRaw
    : 'add';

  return {
    ok: true,
    errors: [],
    warnings,
    recipe: {
      kind: 'rgb-sync-layer',
      name,
      author: String(obj.meta?.author || '').trim().slice(0, 24),
      description: String(obj.meta?.description || '').trim().slice(0, 120),
      mode,
      layer: compiled,
      layers: [compiled],
    },
  };
}

/**
 * 校验并编译神光同步多叠层或单图层 AI 配方（纯声明式 JSON，拦截脚本字段）
 */
export function validateAndCompileRgbSyncRecipe(input) {
  let obj = input;
  if (typeof input === 'string') {
    const extracted = extractJsonFromAiReply(input);
    if (!extracted.ok) {
      return { ok: false, errors: [extracted.error], warnings: [], recipe: null };
    }
    obj = extracted.data;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, errors: ['配方必须是一个 JSON 对象'], warnings: [], recipe: null };
  }
  if (obj.kind === 'script' || typeof obj.code === 'string') {
    return {
      ok: false,
      errors: [
        '检测到可执行脚本字段 (kind: "script" / code)：出于安全规范 OpenFlux Hub 禁止执行任意 JS 脚本 (eval)。请点击「复制 AI 单层动效提示词」生成 OpenFlux FX v1 纯声明式 JSON。',
      ],
      warnings: [],
      recipe: null,
    };
  }
  if (obj.kind === 'rgb-sync-layer') {
    return validateAndCompileRgbSyncLayerRecipe(obj);
  }

  const errors = [];
  const warnings = [];

  if (obj.kind && obj.kind !== 'rgb-sync-scene') {
    errors.push(`配方 kind 应为 "rgb-sync-scene" 或 "rgb-sync-layer"，当前为 "${obj.kind}"`);
  }
  if (!Array.isArray(obj.layers) || obj.layers.length === 0) {
    errors.push('缺少有效的 layers 数组（至少需要 1 个灯效层；若创建单图层自创动效请使用 kind: "rgb-sync-layer"）');
  }

  const rawName = String(obj.meta?.name || obj.name || '').trim();
  const name = rawName ? rawName.slice(0, 28) : 'AI 灯效配方';
  if (!rawName) {
    warnings.push('未提供 meta.name，已自动命名为「AI 灯效配方」');
  }

  const modeRaw = String(obj.mode || 'replace').toLowerCase();
  const mode = ['replace', 'append', 'new-canvas', 'add', 'update-active'].includes(modeRaw)
    ? modeRaw
    : 'replace';

  const compiledLayers = [];
  if (Array.isArray(obj.layers)) {
    if (obj.layers.length > MAX_AI_RGB_LAYERS) {
      warnings.push(`layers 超过上限 ${MAX_AI_RGB_LAYERS} 层，已自动保留前 ${MAX_AI_RGB_LAYERS} 层`);
    }
    const slice = obj.layers.slice(0, MAX_AI_RGB_LAYERS);
    slice.forEach((raw, idx) => {
      const compiled = compileSingleLayer(raw, `layers[${idx}]`, errors, warnings);
      if (compiled) compiledLayers.push(compiled);
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings, recipe: null };
  }

  return {
    ok: true,
    errors: [],
    warnings,
    recipe: {
      kind: 'rgb-sync-scene',
      name,
      author: String(obj.meta?.author || '').trim().slice(0, 24),
      description: String(obj.meta?.description || '').trim().slice(0, 120),
      mode,
      layers: compiledLayers,
    },
  };
}

/**
 * 为物理键盘配列建立键帽标签（含常用别名）到键位下标的映射表
 */
export function resolveKeyIndexMap(physicalLayout) {
  const keys = Array.isArray(physicalLayout?.keys) ? physicalLayout.keys : [];
  const aliasToCanon = new Map();
  for (const group of KEY_ALIAS_GROUPS) {
    const canon = group[0];
    for (const token of group) {
      aliasToCanon.set(token, canon);
    }
  }
  const map = new Map();
  const addKey = (token, idx) => {
    if (!token) return;
    if (!map.has(token)) map.set(token, []);
    const list = map.get(token);
    if (!list.includes(idx)) list.push(idx);
  };

  for (let i = 0; i < keys.length; i += 1) {
    const rawLabel = keys[i]?.label || keys[i]?.name || '';
    const norm = normalizeKeyToken(rawLabel);
    addKey(norm, i);
    const canon = aliasToCanon.get(norm);
    if (canon) {
      addKey(canon, i);
      const group = KEY_ALIAS_GROUPS.find((g) => g[0] === canon);
      if (group) {
        for (const alt of group) addKey(alt, i);
      }
    }
  }
  return map;
}

/**
 * 将单帧声明式描述编译为长度 keyCount * 3 的 Uint8Array RGB 缓冲区
 */
export function compileGifFrameSpec(frameSpec, physicalLayout, rootPalette = {}) {
  const keys = Array.isArray(physicalLayout?.keys) ? physicalLayout.keys : [];
  const keyCount = Math.max(1, keys.length);
  const out = new Uint8Array(keyCount * 3);

  // 1. 整板底色填充
  if (frameSpec?.fill) {
    const fillRgb = hexToRgbTuple(frameSpec.fill);
    if (fillRgb) {
      for (let i = 0; i < keyCount; i += 1) {
        out[i * 3] = fillRgb[0];
        out[i * 3 + 1] = fillRgb[1];
        out[i * 3 + 2] = fillRgb[2];
      }
    }
  }

  // 2. 2D 字符像素画网格（按真实物理归一化坐标 (u, v) 映射，适配 60%~104 键任意配列）
  if (Array.isArray(frameSpec?.grid) && frameSpec.grid.length > 0) {
    const mergedPalette = {
      ...(rootPalette && typeof rootPalette === 'object' ? rootPalette : {}),
      ...(frameSpec.palette && typeof frameSpec.palette === 'object' ? frameSpec.palette : {}),
    };
    const rows = frameSpec.grid.length;
    const cols = Math.max(1, ...frameSpec.grid.map((r) => String(r || '').length));
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < keys.length; i += 1) {
      const ku = Number(keys[i]?.u ?? keys[i]?.x ?? 0);
      const kv = Number(keys[i]?.v ?? keys[i]?.y ?? 0);
      if (ku < minU) minU = ku;
      if (ku > maxU) maxU = ku;
      if (kv < minV) minV = kv;
      if (kv > maxV) maxV = kv;
    }
    const spanU = Math.max(1e-4, maxU - minU);
    const spanV = Math.max(1e-4, maxV - minV);

    for (let i = 0; i < keys.length; i += 1) {
      const ku = Number(keys[i]?.u ?? keys[i]?.x ?? 0);
      const kv = Number(keys[i]?.v ?? keys[i]?.y ?? 0);
      const nu = clamp((ku - minU) / spanU, 0, 1);
      const nv = clamp((kv - minV) / spanV, 0, 1);
      const rowIdx = Math.min(rows - 1, Math.floor(nv * rows));
      const rowStr = String(frameSpec.grid[rowIdx] || '');
      const colIdx = Math.min(Math.max(0, rowStr.length - 1), Math.floor(nu * cols));
      const ch = rowStr[colIdx];
      if (!ch || ch === '.' || ch === ' ') {
        if (mergedPalette[ch]) {
          const rgb = hexToRgbTuple(mergedPalette[ch]);
          if (rgb) {
            out[i * 3] = rgb[0];
            out[i * 3 + 1] = rgb[1];
            out[i * 3 + 2] = rgb[2];
          }
        }
        continue;
      }
      const rgb = hexToRgbTuple(mergedPalette[ch]);
      if (rgb) {
        out[i * 3] = rgb[0];
        out[i * 3 + 1] = rgb[1];
        out[i * 3 + 2] = rgb[2];
      }
    }
  }

  // 3. 键名映射高亮（支持常用别名）
  if (frameSpec?.keys && typeof frameSpec.keys === 'object' && !Array.isArray(frameSpec.keys)) {
    const labelMap = resolveKeyIndexMap(physicalLayout);
    for (const [label, hex] of Object.entries(frameSpec.keys)) {
      const rgb = hexToRgbTuple(hex);
      if (!rgb) continue;
      const targets = labelMap.get(normalizeKeyToken(label));
      if (!targets) continue;
      for (const idx of targets) {
        out[idx * 3] = rgb[0];
        out[idx * 3 + 1] = rgb[1];
        out[idx * 3 + 2] = rgb[2];
      }
    }
  }

  // 4. 精确键下标覆盖
  if (frameSpec?.indices && typeof frameSpec.indices === 'object' && !Array.isArray(frameSpec.indices)) {
    for (const [rawIdx, hex] of Object.entries(frameSpec.indices)) {
      const idx = Number(rawIdx);
      const rgb = hexToRgbTuple(hex);
      if (!rgb || !Number.isInteger(idx) || idx < 0 || idx >= keyCount) continue;
      out[idx * 3] = rgb[0];
      out[idx * 3 + 1] = rgb[1];
      out[idx * 3 + 2] = rgb[2];
    }
  }

  return out;
}

/**
 * 校验并编译 GIF 逐键像素帧 AI 配方（支持可选 tweenSteps 线性补间）
 */
export function validateAndCompileGifKeyframeRecipe(input, physicalLayout) {
  let obj = input;
  if (typeof input === 'string') {
    const extracted = extractJsonFromAiReply(input);
    if (!extracted.ok) {
      return { ok: false, errors: [extracted.error], warnings: [], asset: null };
    }
    obj = extracted.data;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, errors: ['配方必须是一个 JSON 对象'], warnings: [], asset: null };
  }

  const errors = [];
  const warnings = [];
  const keyCount = Math.max(1, Array.isArray(physicalLayout?.keys) ? physicalLayout.keys.length : 68);

  if (obj.kind && obj.kind !== 'gif-keyframe-animation') {
    errors.push(`配方 kind 应为 "gif-keyframe-animation"，当前为 "${obj.kind}"`);
  }
  if (!Array.isArray(obj.frames) || obj.frames.length === 0) {
    errors.push('缺少有效的 frames 数组（至少需要 1 帧）');
  }

  const fps = clamp(Math.round(Number(obj.fps ?? 12)), 4, 30);
  const loop = obj.loop !== undefined ? Boolean(obj.loop) : true;
  const tweenSteps = clamp(Math.round(Number(obj.tweenSteps ?? 0)), 0, 4);
  const rootPalette = obj.palette && typeof obj.palette === 'object' ? obj.palette : {};

  for (const [ch, hex] of Object.entries(rootPalette)) {
    if (!hexToRgbTuple(hex)) {
      errors.push(`palette["${ch}"] 颜色 "${hex}" 无效（须为 #RRGGBB）`);
    }
  }

  const keyframes = [];
  if (Array.isArray(obj.frames)) {
    if (obj.frames.length > MAX_AI_GIF_FRAMES) {
      warnings.push(`frames 超过上限 ${MAX_AI_GIF_FRAMES} 帧，已自动保留前 ${MAX_AI_GIF_FRAMES} 帧`);
    }
    obj.frames.slice(0, MAX_AI_GIF_FRAMES).forEach((spec, idx) => {
      if (!spec || typeof spec !== 'object') {
        errors.push(`frames[${idx}] 必须是对象`);
        return;
      }
      if (spec.fill && !hexToRgbTuple(spec.fill)) {
        errors.push(`frames[${idx}].fill "${spec.fill}" 无效（须为 #RRGGBB）`);
        return;
      }
      keyframes.push(compileGifFrameSpec(spec, physicalLayout, rootPalette));
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings, asset: null };
  }

  let finalFrames = keyframes;
  if (tweenSteps > 0 && keyframes.length >= 2) {
    const interpolated = [];
    for (let i = 0; i < keyframes.length; i += 1) {
      const a = keyframes[i];
      const b = keyframes[(i + 1) % keyframes.length];
      interpolated.push(a);
      if (!loop && i === keyframes.length - 1) break;
      for (let s = 1; s <= tweenSteps; s += 1) {
        if (interpolated.length >= MAX_AI_GIF_FRAMES) break;
        const frac = s / (tweenSteps + 1);
        const mid = new Uint8Array(keyCount * 3);
        for (let p = 0; p < mid.length; p += 1) {
          mid[p] = clampByte(a[p] + (b[p] - a[p]) * frac);
        }
        interpolated.push(mid);
      }
      if (interpolated.length >= MAX_AI_GIF_FRAMES) break;
    }
    finalFrames = interpolated;
  }

  return {
    ok: true,
    errors: [],
    warnings,
    asset: {
      name: String(obj.meta?.name || obj.name || 'AI 逐键动画').trim().slice(0, 24),
      author: String(obj.meta?.author || '').trim().slice(0, 24),
      description: String(obj.meta?.description || '').trim().slice(0, 120),
      fps,
      loop,
      keyCount,
      frames: finalFrames,
    },
  };
}

/**
 * 构建单图层程序化自创动效 AI 提示词（kind: "rgb-sync-layer"，10 种纯声明式原语，零 JS / 零 eval）
 */
export function buildRgbSyncLayerAiPrompt(styleHint = '') {
  const hintBlock = styleHint
    ? `\n用户期望的单个图层动效主题：**${String(styleHint).trim()}**\n`
    : '\n收到灯效需求后，直接按以下规范输出唯一一个 ```json 代码块，不要附加多余解释。\n';

  return `# OpenFlux FX v1 — 单图层自创动态灯效 AI 编写说明

你是 OpenFlux Hub 的首席灯光着色器设计师。当内置波浪/极光等单层动效不够惊艳时，请使用 **纯声明式原语引擎（effectId: "ai-procedural"）** 在 **单个图层内部** 自由叠加最多 12 个几何/光场原语、音频调制与后处理，直接创造一个全新的单图层动态灯效。

安全铁律：**严禁输出 JS 代码、eval、new Function 或 script 字段**；仅输出纯数据 JSON，引擎以确定性数学公式实时渲染到键盘、鼠标、灯条及 OpenRGB 硬件。
${hintBlock}
## 一、每次回复格式
- 只输出 **一个** \`\`\`json 代码块，前后不写解释。
- 顶层 \`kind\` 固定为 \`"rgb-sync-layer"\`，\`mode\` 为 \`"add"\`（新增独立单层，不覆盖其他图层）或 \`"update-active"\`（直接原地替换用户当前选中的单个图层）。
- 通过 **MCP** 接入时，请直接调用工具 \`create_custom_layer_effect\` 并传入该 JSON 对象。

## 二、完整 JSON 骨架
\`\`\`json
{
  "openflux": "fx",
  "v": 1,
  "kind": "rgb-sync-layer",
  "meta": {
    "name": "极光丝绸双波",
    "author": "AI Designer",
    "description": "翠绿与青紫双股丝带交错起伏，伴随碎星与轻微音频呼吸"
  },
  "mode": "add",
  "layer": {
    "name": "极光丝绸双波",
    "effectId": "ai-procedural",
    "blendMode": "screen",
    "opacity": 100,
    "brightness": 100,
    "speed": 3,
    "colorMode": "multi",
    "colors": ["#10B981", "#22D3EE", "#818CF8"],
    "flipX": false,
    "flipY": false,
    "reverseTime": false,
    "saturation": 100,
    "rect": { "x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0, "rotation": 0 },
    "proceduralSpec": {
      "background": { "color": "#030816", "color2": "#0B1730", "angle": 120 },
      "primitives": [
        { "type": "field", "colors": ["#042F2E", "#0F766E", "#1E3A8A"], "blend": "alpha", "opacity": 0.65, "freq": 1.2, "speed": 0.5, "softness": 0.85 },
        { "type": "wave", "colors": ["#10B981", "#22D3EE", "#818CF8"], "blend": "screen", "opacity": 0.92, "cy": 0.36, "size": 0.24, "thickness": 0.16, "freq": 2.0, "speed": 0.95, "softness": 0.72, "audioMod": "mid", "audioAmount": 0.45 },
        { "type": "wave", "colors": ["#38BDF8", "#A855F7", "#F472B6"], "blend": "add", "opacity": 0.78, "cy": 0.64, "size": 0.22, "thickness": 0.15, "freq": 1.6, "speed": -0.8, "phase": 1.8, "angle": 8, "softness": 0.7, "audioMod": "bass", "audioAmount": 0.5 },
        { "type": "sparkle", "colors": ["#E0F2FE", "#67E8F9", "#C4B5FD"], "blend": "add", "opacity": 0.86, "count": 10, "size": 0.08, "speed": 1.2, "audioMod": "treble", "audioAmount": 0.55 }
      ],
      "post": { "exposure": 1.08, "contrast": 1.06, "saturation": 1.1, "gamma": 1.0, "vignette": 0.1 }
    }
  }
}
\`\`\`

## 三、10 种可组合原语（proceduralSpec.primitives，1~12 个）
所有原语都在归一化画布 \`(u, v) ∈ [0, 1]^2\` 内渲染（左上 \`0,0\`，中心 \`0.5,0.5\`，右下 \`1,1\`）：

| type | 视觉效果 | 关键参数 |
| :--- | :--- | :--- |
| \`wave\` | 正弦丝绸光带/流体波纹 | \`cy\`, \`size\`(振幅), \`thickness\`(带宽), \`freq\`, \`speed\`, \`angle\`, \`softness\` |
| \`orb\` | 柔和发光能量球/公转光点 | \`cx\`, \`cy\`, \`size\`(半径), \`orbitRadius\`, \`orbitSpeed\`, \`phase\`, \`softness\` |
| \`ring\` | 同心扩散脉冲星环/涟漪 | \`cx\`, \`cy\`, \`size\`(最大半径), \`thickness\`, \`count\`(环数 1~6), \`speed\` |
| \`beam\` | 旋转探照光束/灯塔扫光 | \`cx\`, \`cy\`, \`count\`(束数 1~8), \`size\`, \`thickness\`(张角), \`speed\` |
| \`stripe\` | 斜向/横向流动光栅条纹 | \`angle\`, \`freq\`(密度), \`thickness\`(占空比), \`speed\`, \`softness\` |
| \`vortex\` | 螺旋星云旋涡 | \`cx\`, \`cy\`, \`count\`(旋臂数), \`freq\`(缠绕紧度), \`size\`, \`speed\` |
| \`heart\` | 居中脉动爱心（带光晕） | \`cx\`, \`cy\`, \`size\`, \`speed\`(心跳节拍), \`softness\`, \`orbitRadius\` |
| \`star\` | 旋转多角星芒（默认 5 角） | \`cx\`, \`cy\`, \`count\`(角数 3~12), \`size\`, \`thickness\`, \`speed\` |
| \`sparkle\` | 确定性星尘/萤火错相闪烁 | \`count\`(点数 2~16), \`size\`, \`speed\`, \`phase\` |
| \`field\` | 平滑等离子/雾气光场底纹 | \`freq\`, \`speed\`, \`softness\`, \`angle\` |

通用原语字段：
- \`colors\`：1~6 个 \`#RRGGBB\` 渐变色标（必须带 \`#\` 的标准 6 位十六进制）。
- \`blend\`：\`"screen"\`（推荐叠加，不发白）/ \`"add"\`（高光点缀）/ \`"alpha"\`（覆盖底层）/ \`"max"\`（取亮）。
- \`opacity\`：\`0 ~ 1\` 小数（如 \`0.85\`）。
- \`cx\`, \`cy\`：\`-0.5 ~ 1.5\`；\`angle\`：\`-360 ~ 360\` 度；\`speed\`：\`-4 ~ 4\`（负数反向流动）。
- \`audioMod\`：可选 \`"none"\` / \`"bass"\` / \`"mid"\` / \`"treble"\` / \`"beat"\`；\`audioAmount\`：\`0 ~ 2\`（没有音乐时自动保持优雅常驻动画，播放音乐时自动随频段放大呼吸）。

背景与后处理：
- \`background\`：\`{ "color": "#030816", "color2": "#0B1730", "angle": 120 }\`（带色相深色底，避免纯黑死板或灰白脏色）。
- \`post\`：\`exposure\`(0.2~2.5)、\`contrast\`(0.5~2.0)、\`saturation\`(0~1.8)、\`gamma\`(0.5~2.2)、\`vignette\`(0~1)。

## 四、图层级通用字段（layer.*）
- \`blendMode\`：\`"screen"\` / \`"lighten"\` / \`"normal"\` / \`"overlay"\` / \`"multiply"\`
- \`opacity\`：10~100；\`brightness\`：0~100；\`speed\`：1~5 整数
- \`flipX\` / \`flipY\` / \`reverseTime\`：布尔变换开关；\`saturation\`：0~150
- \`rect\`：\`{ "x": 0, "y": 0, "w": 1, "h": 1, "rotation": 0 }\`

## 五、精选参考示例

### 示例 A：双轨星环光球（赛博/科技）
\`\`\`json
{
  "openflux": "fx", "v": 1, "kind": "rgb-sync-layer",
  "meta": { "name": "双轨星环光球", "author": "OpenFlux AI" },
  "mode": "add",
  "layer": {
    "name": "双轨星环光球", "effectId": "ai-procedural", "blendMode": "screen", "opacity": 100, "brightness": 100, "speed": 3, "colorMode": "multi", "colors": ["#00E5FF", "#3B82F6", "#EC4899"],
    "proceduralSpec": {
      "background": { "color": "#050819", "color2": "#130D2E", "angle": 90 },
      "primitives": [
        { "type": "ring", "colors": ["#0EA5E9", "#38BDF8", "#A5F3FC"], "blend": "screen", "opacity": 0.88, "size": 0.62, "thickness": 0.09, "count": 3, "speed": 0.75, "audioMod": "beat", "audioAmount": 0.6 },
        { "type": "orb", "colors": ["#00E5FF", "#3B82F6"], "blend": "add", "opacity": 0.95, "size": 0.24, "orbitRadius": 0.28, "orbitSpeed": 1.05, "phase": 0, "softness": 0.78 },
        { "type": "orb", "colors": ["#F472B6", "#A855F7"], "blend": "add", "opacity": 0.92, "size": 0.22, "orbitRadius": 0.28, "orbitSpeed": -1.05, "phase": 3.14, "softness": 0.78 }
      ],
      "post": { "exposure": 1.06, "contrast": 1.08, "saturation": 1.12, "vignette": 0.14 }
    }
  }
}
\`\`\`

### 示例 B：霓虹心跳星尘（氛围/浪漫）
\`\`\`json
{
  "openflux": "fx", "v": 1, "kind": "rgb-sync-layer",
  "meta": { "name": "霓虹心跳星尘", "author": "OpenFlux AI" },
  "mode": "add",
  "layer": {
    "name": "霓虹心跳星尘", "effectId": "ai-procedural", "blendMode": "screen", "opacity": 100, "brightness": 100, "speed": 3, "colorMode": "multi", "colors": ["#FB7185", "#EC4899", "#FDE68A"],
    "proceduralSpec": {
      "background": { "color": "#1B0617", "color2": "#2D0B28", "angle": 160 },
      "primitives": [
        { "type": "ring", "colors": ["#FB7185", "#F472B6"], "blend": "screen", "opacity": 0.68, "size": 0.7, "thickness": 0.08, "count": 2, "speed": 0.68, "audioMod": "beat", "audioAmount": 0.55 },
        { "type": "heart", "colors": ["#FFF1F2", "#FB7185", "#EC4899"], "blend": "screen", "opacity": 0.98, "size": 0.44, "speed": 1.0, "softness": 0.68, "audioMod": "bass", "audioAmount": 0.4 },
        { "type": "sparkle", "colors": ["#FDE68A", "#FBCFE8", "#FFFFFF"], "blend": "add", "opacity": 0.85, "count": 11, "size": 0.075, "speed": 1.15 }
      ],
      "post": { "exposure": 1.06, "contrast": 1.05, "saturation": 1.12, "vignette": 0.16 }
    }
  }
}
\`\`\`

### 示例 C：量子旋涡光束（电竞/张力）
\`\`\`json
{
  "openflux": "fx", "v": 1, "kind": "rgb-sync-layer",
  "meta": { "name": "量子旋涡光束", "author": "OpenFlux AI" },
  "mode": "add",
  "layer": {
    "name": "量子旋涡光束", "effectId": "ai-procedural", "blendMode": "screen", "opacity": 100, "brightness": 100, "speed": 3, "colorMode": "multi", "colors": ["#22D3EE", "#7C3AED", "#F59E0B"],
    "proceduralSpec": {
      "background": { "color": "#030712", "color2": "#1E1B4B", "angle": 45 },
      "primitives": [
        { "type": "vortex", "colors": ["#06B6D4", "#6366F1", "#A855F7"], "blend": "screen", "opacity": 0.9, "count": 4, "size": 0.56, "freq": 1.9, "speed": 1.0, "softness": 0.62 },
        { "type": "beam", "colors": ["#67E8F9", "#FDE047"], "blend": "add", "opacity": 0.72, "count": 2, "size": 0.62, "thickness": 0.1, "speed": -0.9, "audioMod": "mid", "audioAmount": 0.45 },
        { "type": "orb", "colors": ["#FFFFFF", "#67E8F9"], "blend": "add", "opacity": 0.85, "size": 0.14, "softness": 0.82, "audioMod": "beat", "audioAmount": 0.5 }
      ],
      "post": { "exposure": 1.08, "contrast": 1.12, "saturation": 1.14, "vignette": 0.14 }
    }
  }
}
\`\`\`

## 六、8 组推荐高质感配色板
- 极光青紫：\`#030816\` 底 + \`#10B981 / #22D3EE / #818CF8\`
- 赛博雨夜：\`#09051A\` 底 + \`#FF0080 / #7928CA / #00E5FF\`
- 冰川寒潮：\`#061426\` 底 + \`#0EA5E9 / #7DD3FC / #F0F9FF\`
- 赤焰熔岩：\`#240603\` 底 + \`#DC2626 / #F97316 / #FDE047\`
- 落樱暮粉：\`#210918\` 底 + \`#F472B6 / #FB7185 / #FCE7F3\`
- 墨染青岚：\`#071A26\` 底 + \`#0D9488 / #38BDF8 / #E0F2FE\`
- 黑金爵士：\`#14110D\` 底 + \`#B45309 / #F59E0B / #FDE68A\`
- 森野萤火：\`#052014\` 底 + \`#10B981 / #A3E635 / #FEF9C3\`

## 七、输出前自检
- [ ] 只输出一个合法 \`\`\`json 代码块，不含 JS / eval / script 字段
- [ ] \`kind\` 为 \`"rgb-sync-layer"\`，\`layer.effectId\` 为 \`"ai-procedural"\`
- [ ] \`primitives\` 数量在 1~12 之间，建议 3~5 个原语做「暗底雾场 + 主体流动 + 点缀高光」
- [ ] 所有颜色均为标准 6 位 \`#RRGGBB\`，暗底带色相不发灰
- [ ] 速度有快慢层次，不整板刺眼频闪

## 云端规范文档参考
- OpenFlux FX v1 完整规范：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md
- 本地 MCP 接入指南：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md
`;
}

/**
 * 构建神光同步多叠层 AI 提示词（对标高阶审美与完整 27 款特效/18 款律动规范）
 */
export function buildRgbSyncAiPrompt(styleHint = '') {
  const hintBlock = styleHint
    ? `\n用户期望的风格方向：**${String(styleHint).trim()}**\n`
    : '\n收到灯效描述后，直接按下面规范输出唯一一个 ```json 代码块，不要解释。\n';

  return `# OpenFlux FX v1 — 神光同步多叠层灯效 AI 编写说明

你是 OpenFlux Hub 多品牌神光同步引擎的灯效设计师。你的 JSON 会直接导入软件，在键盘、鼠标、灯条、主板、水冷、风扇上同步叠加播放。目标：**一次输出通过校验、层次高级、零脚本安全风险**。

> 提示：如果你想「新建一个全新的单个动态灯效」（而不是只组合内置特效），请改用 \`kind: "rgb-sync-layer"\` + \`effectId: "ai-procedural"\`，或点击界面里的「单层自创动效」模式 / 调用 MCP 工具 \`create_custom_layer_effect\`。
${hintBlock}
## 一、输出格式（只允许声明式 JSON，严禁输出 JS 代码）
- 只输出 **一个** \`\`\`json 代码块，代码块前后不要额外解释。
- 根结构：
\`\`\`json
{
  "openflux": "fx",
  "v": 1,
  "kind": "rgb-sync-scene",
  "meta": { "name": "赛博雨夜双层", "author": "作者名", "description": "深紫蓝星云底色叠加青电斜向流星" },
  "mode": "replace",
  "layers": [
    {
      "name": "深紫星云底",
      "effectId": "nebula",
      "blendMode": "normal",
      "opacity": 100,
      "brightness": 78,
      "speed": 2,
      "direction": "right",
      "colorMode": "multi",
      "colors": ["#1E1B4B", "#6D28D9", "#EC4899"],
      "flipX": false,
      "flipY": false,
      "reverseTime": false,
      "saturation": 100,
      "rect": { "x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0, "rotation": 0 }
    },
    {
      "name": "青电斜向流星",
      "effectId": "meteor",
      "blendMode": "screen",
      "opacity": 90,
      "brightness": 100,
      "speed": 4,
      "direction": "right",
      "colorMode": "multi",
      "colors": ["#00E5FF", "#38BDF8", "#F472B6"],
      "rect": { "x": 0.05, "y": 0.05, "w": 0.9, "h": 0.9, "rotation": 0 }
    }
  ]
}
\`\`\`

## 二、可用字段与取值
- \`layers\`：1~10 层，从下往上叠加合成。
- \`effectId\`（27 款）：\`steady\`(常亮) / \`breathing\`(呼吸) / \`aurora\`(极光) / \`expansion\`(中心扩散) / \`wave\`(波浪) / \`rainbow\`(七彩循环) / \`time-cycle\`(时间循环) / \`music\`(音乐律动) / \`screen\`(屏幕取样) / \`cyber-neon\`(赛博霓虹) / \`lava\`(熔岩流动) / \`nebula\`(星云涡旋) / \`meteor\`(流星雨) / \`starfield\`(星空闪烁) / \`fire\`(烈焰跃动) / \`rain-ripple\`(雨滴涟漪) / \`radar\`(雷达扫描) / \`custom-shader\`(自定义波形) / \`sakura-drift\`(随樱花起舞) / \`heartbeat-bloom\`(心动序曲) / \`ink-jiangnan\`(墨染江南) / \`frost-tide\`(霜境寒潮) / \`dual-slash\`(裂空双斩) / \`prism-triangle\`(疾速三角) / \`blue-rose\`(蓝色蔷薇) / \`ember-cat\`(灵焰暖炉) / \`ai-procedural\`(AI 自创单层原语动效，需附带 \`proceduralSpec\`)。
- \`blendMode\`（5 种）：\`normal\` / \`screen\`(推荐高亮叠层) / \`lighten\` / \`overlay\` / \`multiply\`。
- \`colorMode\`：\`multi\`(多色渐变，2~7 个 \`#RRGGBB\`) / \`solid\`(单色) / \`rainbow\`(全光谱)。
- \`direction\`：\`right\` / \`left\` / \`down\` / \`up\` / \`outward\` / \`inward\`。
- \`opacity\`：10~100；\`brightness\`：0~100；\`speed\`：1~5 整数；\`saturation\`：0~150。
- 单层变换：\`flipX\` / \`flipY\` / \`reverseTime\`（布尔值）。
- 当 \`effectId\` 为 \`music\` 时，可指定：
  - \`musicStyle\`（18 款）：\`mirror-bars\` / \`vu-meter\` / \`bass-fire\` / \`aurora-audio\` / \`spectrum\` / \`expand\` / \`heart\` / \`star\` / \`ripple\` / \`wave\` / \`current\` / \`laser\` / \`neon\` / \`pulse\` / \`track\` / \`stream\` / \`spotlight\` / \`matrix\`。
  - \`musicProfile\`：\`soft\` / \`standard\` / \`intense\`；\`musicSmoothing\`：0~95；\`musicStereoSplit\`：布尔；\`musicFloorEnabled\` / \`musicFloorColor\` / \`musicFloorOpacity\`(0~70)。
- 当 \`effectId\` 为 \`custom-shader\` 时，可额外指定：
  - \`customPattern\`：\`linear\` / \`radial\` / \`conic\` / \`plasma\` / \`checker\`
  - \`customAngle\`：0~360；\`customScale\`：0.5~4.0；\`customSoftness\`：0~100。
- \`rect\`：\`{ "x": 0, "y": 0, "w": 1, "h": 1, "rotation": 0 }\`（保持默认正正方方 \`rotation: 0\` 更耐看）。

## 三、8 组精选配色板与审美黄金准则
- 极光青紫 \`#030816 / #10B981 / #22D3EE / #818CF8\` · 赛博雨夜 \`#09051A / #FF0080 / #7928CA / #00E5FF\`
- 冰川寒潮 \`#061426 / #0EA5E9 / #7DD3FC / #F0F9FF\` · 赤焰熔岩 \`#240603 / #DC2626 / #F97316 / #FDE047\`
- 落樱暮粉 \`#210918 / #F472B6 / #FB7185 / #FCE7F3\` · 墨染青岚 \`#071A26 / #0D9488 / #38BDF8 / #E0F2FE\`
- 黑金爵士 \`#14110D / #B45309 / #F59E0B / #FDE68A\` · 森野萤火 \`#052014 / #10B981 / #A3E635 / #FEF9C3\`

1. **克制用色**：整套方案不超过 1 个深色底 + 1 个主色 + 1 个点缀色；彩虹仅在用户明确要求时使用。
2. **暗部带色相不发灰**：底色避免纯灰，选深蓝、深紫、暗酒红、深绿等带色相暗调。
3. **明暗分层**：建议 2~4 层叠加（底层 \`normal\` 暗色流动，中/上层 \`screen\` 或 \`lighten\` 放流星、星光、雨滴、雷达或 \`ai-procedural\` 自定义原语层）。
4. **柔和不频闪**：避免所有层同时高速高亮，速度错开（如底层 1~2 档，亮点层 3~4 档）。

## 四、输出前自检
- [ ] 仅输出一个合法 JSON 代码块，不含 eval/JS 代码
- [ ] 所有 colors 均为标准 6 位 \`#RRGGBB\`
- [ ] 所有 effectId / blendMode / direction / musicStyle 均在上方白名单内
- [ ] 若某层使用了 \`ai-procedural\`，已同时提供合法的 \`proceduralSpec.primitives\`

## 云端规范文档参考
- OpenFlux FX v1 完整规范：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md
- 本地 MCP 接入指南：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md
`;
}

/**
 * 构建 GIF 逐键像素帧 AI 提示词（自动注入用户当前检测的物理键盘配列）
 */
export function buildGifKeyframeAiPrompt(styleHint = '', physicalLayout = null) {
  const hintBlock = styleHint
    ? `\n用户期望的像素动画主题：**${String(styleHint).trim()}**\n`
    : '\n收到动画描述后，直接按下面规范输出唯一一个 ```json 代码块，不要解释。\n';

  let layoutBlock = '';
  if (physicalLayout && Array.isArray(physicalLayout.keys) && physicalLayout.keys.length > 0) {
    const rowBuckets = new Map();
    for (const k of physicalLayout.keys) {
      const r = Number.isFinite(Number(k.row)) ? Number(k.row) : Math.round(Number(k.v ?? 0) * 5);
      if (!rowBuckets.has(r)) rowBuckets.set(r, []);
      rowBuckets.get(r).push(String(k.label || '').trim() || '?');
    }
    const sortedRows = [...rowBuckets.entries()]
      .sort((a, b) => a[0] - b[0])
      .slice(0, 7)
      .map(([r, labels]) => `Row ${r}: ${labels.join(' ')}`);
    layoutBlock = `\n## 当前目标键盘物理配列（已自动检测）\n- 配列名称：${physicalLayout.label || '标准配列'}（共 ${physicalLayout.keys.length} 键）\n- 各行键帽参考：\n${sortedRows.map((s) => `  - ${s}`).join('\n')}\n`;
  }

  return `# OpenFlux FX v1 — GIF 逐键像素帧 AI 编写说明

你是 OpenFlux Hub 的键盘像素动画师。你的 JSON 会导入「GIF 实时灯效」编辑器，直接生成可逐格手动微调的多帧键帽动画。
${hintBlock}${layoutBlock}
## 一、输出格式（只允许声明式 JSON，仅输出一个代码块）
\`\`\`json
{
  "openflux": "fx",
  "v": 1,
  "kind": "gif-keyframe-animation",
  "meta": { "name": "赛博心跳爱心", "author": "作者名", "description": "深紫底上双搏脉动爱心" },
  "fps": 10,
  "loop": true,
  "tweenSteps": 2,
  "palette": {
    ".": "#0B0820",
    "h": "#EC4899",
    "c": "#FFFFFF"
  },
  "frames": [
    {
      "grid": [
        "....hh.hh....",
        "...hchhhch...",
        "....hhhhh....",
        ".....hhh.....",
        "......h......"
      ]
    },
    {
      "grid": [
        "...hhh.hhh...",
        "..hcchhhcch..",
        "...hhhhhhh...",
        "....hhhhh....",
        ".....hhh....."
      ]
    }
  ]
}
\`\`\`

## 二、每帧绘制语法（可自由组合）
- \`fill\`：整板填充色 \`"#0B0820"\`（推荐先用带色相的暗色铺底）。
- \`grid\` + \`palette\`：2D 字符像素画（建议 5~6 行 × 12~16 列），引擎会自动按真实键帽坐标等比映射，适配 60%~104 键任意配列。\`.\` 默认留底色。
- \`keys\`：按标准键名精准着色（如 \`{ "W": "#00E5FF", "A": "#00E5FF", "S": "#00E5FF", "D": "#00E5FF", "SPACE": "#F43F5E" }\`），支持常用别名 \`ESC/ENTER/SPACE/SHIFT/CTRL/ALT/WIN/UP/DOWN/LEFT/RIGHT\`。
- \`indices\`：按键位下标微调（可选）。
- \`tweenSteps\`（0~4）：关键帧之间自动线性补间过渡帧，写 3~6 个关键帧即可得到丝滑的 12~24 帧动画（编译总上限 48 帧）。
- \`fps\`：4~30（推荐 8~16）。

## 三、审美准则
1. **留黑突出主角**：底色暗且带色相，主体图形清晰居中，同一帧高亮键不超过一半。
2. **关键帧动作明确**：用 2~6 个对比清晰的关键帧配合 \`tweenSteps: 1~3\` 做出呼吸、扫光、心跳、雨落等连贯动作。
3. **颜色克制**：palette 建议 2~5 个高协调度颜色，全部使用标准 \`#RRGGBB\`。

## 云端规范文档参考
- OpenFlux FX v1 完整规范：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/OPENFLUX_AI_LIGHTING_PROMPT.md
- 本地 MCP 接入指南：https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/MCP_INTEGRATION_GUIDE.md
`;
}

/**
 * 内置 AI 灵感样板 — 神光同步多叠层配方
 */
export const AI_RGB_SYNC_RECIPES = Object.freeze([
  {
    id: 'ai-cyber-rain-night',
    label: '赛博雨夜双层',
    description: '深紫星云底色叠加青电斜向流星，夜间耐看有层次',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-scene',
      meta: { name: '赛博雨夜双层', author: 'OpenFlux AI', description: '深紫星云底 + 青电流星' },
      mode: 'replace',
      layers: [
        {
          name: '深紫星云底',
          effectId: 'nebula',
          blendMode: 'normal',
          opacity: 100,
          brightness: 74,
          speed: 2,
          direction: 'right',
          colorMode: 'multi',
          colors: ['#1E1B4B', '#6D28D9', '#EC4899'],
          rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
        },
        {
          name: '青电斜向流星',
          effectId: 'meteor',
          blendMode: 'screen',
          opacity: 92,
          brightness: 100,
          speed: 4,
          direction: 'right',
          colorMode: 'multi',
          colors: ['#00E5FF', '#38BDF8', '#F472B6'],
          rect: { x: 0.04, y: 0.04, w: 0.92, h: 0.92, rotation: 0 },
        },
      ],
    },
  },
  {
    id: 'ai-nebula-starfield',
    label: '深空极光星海',
    description: '静谧夜蓝极光叠加错相闪烁星光与柔和涟漪',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-scene',
      meta: { name: '深空极光星海', author: 'OpenFlux AI', description: '极光 + 星空 + 涟漪三层叠加' },
      mode: 'replace',
      layers: [
        {
          name: '夜蓝极光底',
          effectId: 'aurora',
          blendMode: 'normal',
          opacity: 100,
          brightness: 72,
          speed: 1,
          direction: 'right',
          colorMode: 'multi',
          colors: ['#020617', '#0F766E', '#1D4ED8'],
          rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
        },
        {
          name: '深空星芒',
          effectId: 'starfield',
          blendMode: 'screen',
          opacity: 88,
          brightness: 100,
          speed: 2,
          direction: 'right',
          colorMode: 'multi',
          colors: ['#BAE6FD', '#C4B5FD', '#FFFFFF'],
          rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
        },
        {
          name: '微光涟漪',
          effectId: 'rain-ripple',
          blendMode: 'lighten',
          opacity: 68,
          brightness: 95,
          speed: 2,
          direction: 'outward',
          colorMode: 'multi',
          colors: ['#22D3EE', '#818CF8'],
          rect: { x: 0.1, y: 0.1, w: 0.8, h: 0.8, rotation: 0 },
        },
      ],
    },
  },
  {
    id: 'ai-lava-radar',
    label: '赤焰雷达战术',
    description: '暗红熔岩流体底纹叠加定制斜向扫描波束',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'rgb-sync-scene',
      meta: { name: '赤焰雷达战术', author: 'OpenFlux AI', description: '熔岩底 + 战术雷达 + 自定义流光' },
      mode: 'replace',
      layers: [
        {
          name: '暗红熔岩底',
          effectId: 'lava',
          blendMode: 'normal',
          opacity: 100,
          brightness: 70,
          speed: 2,
          direction: 'right',
          colorMode: 'multi',
          colors: ['#2B000A', '#B91C1C', '#F97316'],
          rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
        },
        {
          name: '琥珀雷达扫束',
          effectId: 'radar',
          blendMode: 'screen',
          opacity: 82,
          brightness: 100,
          speed: 3,
          direction: 'right',
          colorMode: 'multi',
          colors: ['#F59E0B', '#FDE047'],
          rect: { x: 0.12, y: 0.08, w: 0.76, h: 0.84, rotation: 0 },
        },
        {
          name: '定制斜纹光泽',
          effectId: 'custom-shader',
          blendMode: 'overlay',
          opacity: 52,
          brightness: 90,
          speed: 2,
          colorMode: 'multi',
          colors: ['#FF3D3D', '#FDE047'],
          customPattern: 'linear',
          customAngle: 35,
          customScale: 1.8,
          customSoftness: 75,
          rect: { x: 0.0, y: 0.0, w: 1.0, h: 1.0, rotation: 0 },
        },
      ],
    },
  },
]);

/**
 * 内置 AI 像素帧样板 — GIF 逐键自定义灯效
 */
export const AI_GIF_KEYFRAME_RECIPES = Object.freeze([
  {
    id: 'gif-ai-cyber-heart',
    label: '赛博心跳爱心',
    description: '深紫底色 + 居中双搏脉动爱心（自动补间丝滑过渡）',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'gif-keyframe-animation',
      meta: { name: '赛博心跳爱心', author: 'OpenFlux AI' },
      fps: 10,
      loop: true,
      tweenSteps: 2,
      palette: { '.': '#0D0722', h: '#EC4899', c: '#FFF0F8', b: '#38BDF8' },
      frames: [
        { grid: ['....hh.hh....', '...hchhhch...', '....hhhhh....', '.....hhh.....', '......h......'] },
        { grid: ['...hhh.hhh...', '..hcchhhcch..', '...hhhhhhh...', '....hhhhh....', '.....hhh.....'] },
        { grid: ['b...hh.hh...b', '...hchhhch...', '....hhhhh....', '.....hhh.....', '......h......'] },
        { grid: ['....hh.hh....', '....hhhhh....', '.....hhh.....', '......h......', '.............'] },
      ],
    },
  },
  {
    id: 'gif-ai-sakura-fall',
    label: '樱花斜落逐帧',
    description: '暗玫瑰夜色上斜向飘落的樱粉花瓣序列',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'gif-keyframe-animation',
      meta: { name: '樱花斜落逐帧', author: 'OpenFlux AI' },
      fps: 10,
      loop: true,
      tweenSteps: 2,
      palette: { '.': '#1F0814', p: '#F472B6', w: '#FCE7F3' },
      frames: [
        { grid: ['..p....w....p..', '.......p.......', '....w.......p..', '...............', '..........w....'] },
        { grid: ['...p....w....p.', '........p......', '.....w.......p.', '...............', '...........w...'] },
        { grid: ['............w..', '...p....w......', '........p....p.', '.....w.........', '...............'] },
        { grid: ['w..............', '............w..', '...p....p......', '........p....p.', '.....w.........'] },
      ],
    },
  },
  {
    id: 'gif-ai-fps-tactical',
    label: 'FPS 战备扫描',
    description: '常亮高亮 WASD / 方向键 / 空格，伴随青色雷达横扫',
    recipe: {
      openflux: 'fx',
      v: 1,
      kind: 'gif-keyframe-animation',
      meta: { name: 'FPS 战备扫描', author: 'OpenFlux AI' },
      fps: 12,
      loop: true,
      tweenSteps: 1,
      palette: { '.': '#07131F', s: '#0EA5E9' },
      frames: [
        {
          grid: ['s.............', 's.............', 's.............', 's.............', 's.............'],
          keys: { W: '#22D3EE', A: '#22D3EE', S: '#22D3EE', D: '#22D3EE', SPACE: '#F43F5E', ESC: '#F59E0B' },
        },
        {
          grid: ['....s.........', '....s.........', '....s.........', '....s.........', '....s.........'],
          keys: { W: '#67E8F9', A: '#67E8F9', S: '#67E8F9', D: '#67E8F9', SPACE: '#FB7185', ESC: '#F59E0B' },
        },
        {
          grid: ['........s.....', '........s.....', '........s.....', '........s.....', '........s.....'],
          keys: { W: '#22D3EE', A: '#22D3EE', S: '#22D3EE', D: '#22D3EE', SPACE: '#F43F5E', UP: '#22D3EE', DOWN: '#22D3EE', LEFT: '#22D3EE', RIGHT: '#22D3EE' },
        },
        {
          grid: ['............s.', '............s.', '............s.', '............s.', '............s.'],
          keys: { W: '#67E8F9', A: '#67E8F9', S: '#67E8F9', D: '#67E8F9', SPACE: '#F43F5E', ENTER: '#38BDF8' },
        },
      ],
    },
  },
]);
