/**
 * Shared single-context offscreen WebGL static first-frame thumbnail renderer
 * for AstraFlux-HUB dynamic wallpapers (`webgl-optics` & `webgl-logo`).
 *
 * Uses ONE lazily-created offscreen <canvas> (260x146) + in-memory cache so
 * the Wallpaper Library displays authentic first-frame visuals for all 14 WebGL
 * presets with zero continuous animation and zero WebGL context exhaustion.
 */
import { VERT_SRC, drawWordmarkCanvas, CODE_RIPPLE_GLYPHS, resolveWebglFragmentSource } from './dynamicWallpapers.js';

const THUMB_WIDTH = 260;
const THUMB_HEIGHT = 146;

const thumbCache = new Map();
let sharedCanvas = null;
let sharedGl = null;
let sharedVertShader = null;
let sharedQuadBuf = null;
let sharedWordmarkTex = null;
let webglUnavailable = false;

function ensureSharedGl() {
  if (webglUnavailable || typeof document === 'undefined') return null;
  if (sharedGl && !sharedGl.isContextLost?.()) return sharedGl;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const gl =
      canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      }) ||
      canvas.getContext('experimental-webgl', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
      });

    if (!gl) {
      webglUnavailable = true;
      return null;
    }

    const vs = gl.createShader(gl.VERTEX_SHADER);
    if (!vs) {
      webglUnavailable = true;
      return null;
    }
    gl.shaderSource(vs, VERT_SRC);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
      gl.deleteShader(vs);
      webglUnavailable = true;
      return null;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const wmCanvas = document.createElement('canvas');
    wmCanvas.width = 1024;
    wmCanvas.height = 512;
    drawWordmarkCanvas(wmCanvas);
    const wmTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, wmTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wmCanvas);

    sharedCanvas = canvas;
    sharedGl = gl;
    sharedVertShader = vs;
    sharedQuadBuf = buf;
    sharedWordmarkTex = wmTex;
    return sharedGl;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

export function getCachedWallpaperThumb(id) {
  return id ? thumbCache.get(id) || null : null;
}

export function renderCanvasRippleThumb(preset) {
  if (!preset?.id || preset.engine !== 'canvas-ripple' || typeof document === 'undefined') return null;
  const cached = thumbCache.get(preset.id);
  if (cached) return cached;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

    // 1. Aurora backdrop
    const baseGrad = ctx.createLinearGradient(0, 0, 0, THUMB_HEIGHT);
    baseGrad.addColorStop(0, preset.bgTop || preset.bgHex || '#050814');
    baseGrad.addColorStop(1, preset.bgBottom || preset.bgHex || '#0B1228');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

    const maxDim = Math.max(THUMB_WIDTH, THUMB_HEIGHT);
    const auroras = preset.auroras || [];
    for (let i = 0; i < auroras.length; i++) {
      const a = auroras[i];
      const cx = a.x * THUMB_WIDTH;
      const cy = a.y * THUMB_HEIGHT;
      const rad = a.r * maxDim;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, a.inner);
      g.addColorStop(0.45, a.mid);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    }

    // 2. Demo optical ripple ring
    const rx = THUMB_WIDTH * 0.62;
    const ry = THUMB_HEIGHT * 0.56;
    const rr = 42;
    const rg = ctx.createRadialGradient(rx, ry, rr - 14, rx, ry, rr + 14);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.5, preset.ringGlow || 'rgba(59,130,246,0.2)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(rx, ry, rr + 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = preset.ringStroke || 'rgba(59,130,246,0.35)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Static 1-frame code matrix snapshot
    const tiers = preset.tiers || [];
    const glyphs = CODE_RIPPLE_GLYPHS;
    const cellW = 7;
    const cellH = 11;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 8px ui-monospace, Consolas, monospace';

    const cols = Math.ceil(THUMB_WIDTH / cellW);
    const rows = Math.ceil(THUMB_HEIGHT / cellH);
    const isDark = preset.mode === 'dark';

    for (let r = 0; r < rows; r++) {
      const y = r * cellH + 5;
      const ny = y / THUMB_HEIGHT;
      for (let c = 0; c < cols; c++) {
        const x = c * cellW + 3;
        const nx = x / THUMB_WIDTH;
        const zone = Math.min(1, Math.max(0.12, nx * 0.62 + ny * 0.72 - 0.12));
        const d = Math.hypot(x - rx, y - ry);
        const crest = Math.exp(-Math.pow((d - rr) / 14, 2));
        const wave = Math.pow(0.5 + 0.5 * Math.sin(d * 0.14 - 1.6), 3.0) * Math.exp(-d / 160);
        const energy = Math.min(1, wave * 0.8 + crest * 0.95);
        const alpha = Math.min(0.95, 0.14 * zone + energy * (isDark ? 0.82 : 0.72));
        if (alpha < 0.08) continue;

        const tierIdx = crest > 0.45 ? 5 : energy > 0.5 ? 4 : energy > 0.28 ? 3 : energy > 0.15 ? 2 : 1;
        const tier = tiers[Math.min(tiers.length - 1, tierIdx)] || { color: '#60A5FA' };
        ctx.globalAlpha = alpha;
        ctx.fillStyle = tier.color;
        const ch = glyphs[(r * 31 + c * 17) % glyphs.length];
        ctx.fillText(ch, x, y);
      }
    }
    ctx.globalAlpha = 1;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (dataUrl && dataUrl.startsWith('data:image/')) {
      thumbCache.set(preset.id, dataUrl);
      return dataUrl;
    }
    return null;
  } catch {
    return null;
  }
}

export function renderWebglWallpaperThumb(preset) {
  if (!preset?.id) return null;
  if (preset.engine === 'canvas-ripple') {
    return renderCanvasRippleThumb(preset);
  }
  if (!preset?.frag) return null;
  const cached = thumbCache.get(preset.id);
  if (cached) return cached;

  const gl = ensureSharedGl();
  if (!gl || !sharedCanvas || !sharedVertShader || !sharedQuadBuf) return null;

  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!fs) return null;
  gl.shaderSource(fs, resolveWebglFragmentSource(preset.frag));
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, sharedVertShader);
  gl.attachShader(program, fs);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(fs);
    return null;
  }

  try {
    gl.viewport(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, sharedQuadBuf);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    if (aPos >= 0) {
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    }

    const uRes = gl.getUniformLocation(program, 'u_res');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uMouse = gl.getUniformLocation(program, 'u_mouse');
    const uRefract = gl.getUniformLocation(program, 'u_refract');
    const uDispersion = gl.getUniformLocation(program, 'u_dispersion');
    const uParallax = gl.getUniformLocation(program, 'u_parallax');
    const uLogoSize = gl.getUniformLocation(program, 'u_logoSize');
    const uWordmark = gl.getUniformLocation(program, 'u_wordmark');
    const uWordmarkTex = gl.getUniformLocation(program, 'u_wordmarkTex');

    if (uRes) gl.uniform2f(uRes, THUMB_WIDTH, THUMB_HEIGHT);
    if (uTime) gl.uniform1f(uTime, 1.8);
    if (uMouse) gl.uniform2f(uMouse, 0.56, 0.46);
    if (uRefract) gl.uniform1f(uRefract, 1.0);
    if (uDispersion) gl.uniform1f(uDispersion, 1.0);
    if (uParallax) gl.uniform1f(uParallax, 0.65);
    if (uLogoSize) gl.uniform1f(uLogoSize, 1.0);
    if (uWordmark) gl.uniform1f(uWordmark, preset.defaultWordmark ? 1.0 : 0.0);
    if (uWordmarkTex && sharedWordmarkTex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sharedWordmarkTex);
      gl.uniform1i(uWordmarkTex, 0);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.finish();

    const dataUrl = sharedCanvas.toDataURL('image/jpeg', 0.84);
    if (dataUrl && dataUrl.startsWith('data:image/')) {
      thumbCache.set(preset.id, dataUrl);
      return dataUrl;
    }
    return null;
  } catch {
    return null;
  } finally {
    gl.deleteProgram(program);
    gl.deleteShader(fs);
  }
}
