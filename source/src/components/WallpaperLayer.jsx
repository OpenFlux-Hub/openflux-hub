import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../theme/ThemeContext.jsx';
import { safeCssUrl } from '../theme/themeEngine.js';
import {
  DYNAMIC_WALLPAPER_MAP,
  SOLID_WALLPAPER_MAP,
  VERT_SRC,
  buildSvgWallpaperMarkup,
  drawWordmarkCanvas,
  resolveWebglFragmentSource,
  CODE_RIPPLE_GLYPHS,
  CODE_RIPPLE_EASTER_WORDS,
} from '../theme/dynamicWallpapers.js';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function SolidWallpaperCanvas({ preset, brightness, performanceMode, isConcise }) {
  const bgColor = preset?.color || preset?.bgHex || '#F4F5F7';
  const tone = preset?.tone || preset?.mode || 'light';

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-id={preset?.id || 'solid-pure-white'}
      data-wallpaper-engine="solid"
      data-wallpaper-tone={tone}
      data-wallpaper-color={bgColor}
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: bgColor,
        transition: isConcise ? 'none' : 'background-color 280ms ease',
        filter: brightness !== 1 ? `brightness(${brightness})` : undefined,
      }}
    />
  );
}

function DefaultLiquidCanvas({ isDark, isConcise, brightness, performanceMode, wallpaperId }) {
  const baseBg = isDark
    ? 'linear-gradient(140deg, #0A0D14 0%, #111723 52%, #0B0F18 100%)'
    : 'linear-gradient(140deg, #EDF1F7 0%, #E3E9F2 52%, #EAEFF6 100%)';

  const ambientWash = isConcise
    ? undefined
    : isDark
    ? [
        'radial-gradient(circle at 18% 22%, rgba(59, 130, 246, 0.20) 0%, transparent 48%)',
        'radial-gradient(circle at 82% 28%, rgba(129, 140, 248, 0.16) 0%, transparent 46%)',
        'radial-gradient(circle at 30% 82%, rgba(34, 211, 238, 0.14) 0%, transparent 48%)',
        'radial-gradient(circle at 78% 78%, rgba(99, 102, 241, 0.12) 0%, transparent 44%)',
      ].join(', ')
    : [
        'radial-gradient(circle at 18% 22%, rgba(96, 165, 250, 0.22) 0%, transparent 48%)',
        'radial-gradient(circle at 82% 26%, rgba(167, 139, 250, 0.16) 0%, transparent 46%)',
        'radial-gradient(circle at 28% 82%, rgba(56, 189, 248, 0.16) 0%, transparent 48%)',
        'radial-gradient(circle at 80% 78%, rgba(129, 140, 248, 0.12) 0%, transparent 44%)',
      ].join(', ');

  return (
    <div
      aria-hidden="true"
      data-default-canvas="true"
      data-wallpaper-id={wallpaperId || 'default'}
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none flex items-center justify-center"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        background: baseBg,
        filter: brightness !== 1 ? `brightness(${brightness})` : undefined,
      }}
    >
      {ambientWash && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: ambientWash,
          }}
        />
      )}

      {/* Centerpiece: sculpted 3D embossed metallic OpenFlux Hub Logo */}
      <svg
        viewBox="0 0 240 240"
        className="relative w-[min(50vw,480px)] h-[min(50vw,480px)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="afDefaultBarGrad" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={isDark ? '#2D3546' : '#F4F7FB'} />
            <stop offset="52%" stopColor={isDark ? '#1F2633' : '#DCE3EE'} />
            <stop offset="100%" stopColor={isDark ? '#151A24' : '#C5CFDCE0'} />
          </linearGradient>

          <linearGradient id="afDefaultRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isDark ? 'rgba(226,232,240,0.34)' : 'rgba(255,255,255,0.95)'} />
            <stop offset="55%" stopColor={isDark ? 'rgba(148,163,184,0.10)' : 'rgba(255,255,255,0.35)'} />
            <stop offset="100%" stopColor={isDark ? 'rgba(15,23,42,0.45)' : 'rgba(148,163,184,0.32)'} />
          </linearGradient>

          {!isConcise && (
            <filter id="afDefaultEmbossShadow" x="-18%" y="-18%" width="136%" height="142%">
              <feDropShadow
                dx="0"
                dy={isDark ? '12' : '10'}
                stdDeviation={isDark ? '14' : '12'}
                floodColor={isDark ? '#020409' : '#64748B'}
                floodOpacity={isDark ? '0.65' : '0.24'}
              />
              <feDropShadow
                dx="-3"
                dy="-3"
                stdDeviation="5"
                floodColor={isDark ? '#94A3B8' : '#FFFFFF'}
                floodOpacity={isDark ? '0.08' : '0.75'}
              />
            </filter>
          )}
        </defs>

        {/* Sculpted Twin Velocity Glide bars */}
        <g filter={!isConcise ? 'url(#afDefaultEmbossShadow)' : undefined}>
          {/* Upper bar */}
          <rect
            x="36"
            y="68"
            width="140"
            height="42"
            rx="21"
            fill="url(#afDefaultBarGrad)"
            stroke="url(#afDefaultRimGrad)"
            strokeWidth="1.75"
          />

          {/* Lower bar */}
          <rect
            x="64"
            y="130"
            width="140"
            height="42"
            rx="21"
            fill="url(#afDefaultBarGrad)"
            stroke="url(#afDefaultRimGrad)"
            strokeWidth="1.75"
          />
        </g>
      </svg>
    </div>
  );
}

function compileWebglShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function WebglWallpaperCanvas({
  preset,
  isConcise,
  blurPx,
  brightness,
  performanceMode,
  dynamicParams,
  isBackgroundHidden = false,
}) {
  const canvasRef = useRef(null);
  const paramsRef = useRef(dynamicParams || {});
  const bgHiddenRef = useRef(Boolean(isBackgroundHidden));
  const syncLoopRef = useRef(null);
  const drawFrameRef = useRef(null);
  const simTimeRef = useRef(0);
  const mouseRef = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });
  const [webglFailed, setWebglFailed] = useState(false);

  paramsRef.current = dynamicParams || {};
  bgHiddenRef.current = Boolean(isBackgroundHidden);

  useEffect(() => {
    syncLoopRef.current?.();
  }, [isBackgroundHidden]);

  useEffect(() => {
    if (isConcise && typeof drawFrameRef.current === 'function') {
      drawFrameRef.current(0.0);
    }
  }, [isConcise, dynamicParams]);

  useEffect(() => {
    setWebglFailed(false);
    simTimeRef.current = 0;
    const canvas = canvasRef.current;
    if (!canvas || !preset?.frag) return undefined;

    let gl = null;
    try {
      gl =
        canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false }) ||
        canvas.getContext('experimental-webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    } catch {
      gl = null;
    }

    if (!gl) {
      setWebglFailed(true);
      return undefined;
    }

    const vs = compileWebglShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileWebglShader(gl, gl.FRAGMENT_SHADER, resolveWebglFragmentSource(preset.frag));
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      setWebglFailed(true);
      return undefined;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setWebglFailed(true);
      return undefined;
    }
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    let wordmarkTex = null;
    if (preset.engine === 'webgl-logo' && typeof document !== 'undefined') {
      const wmCanvas = document.createElement('canvas');
      wmCanvas.width = 1024;
      wmCanvas.height = 512;
      drawWordmarkCanvas(wmCanvas);
      wordmarkTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, wordmarkTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wmCanvas);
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

    const resizeCanvas = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round((rect.width || window.innerWidth) * dpr));
      const h = Math.max(1, Math.round((rect.height || window.innerHeight) * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resizeCanvas();

    const drawFrame = (tSec) => {
      const p = paramsRef.current || {};
      const refract = Number.isFinite(Number(p.refract)) ? Number(p.refract) : 1.0;
      const dispersion = Number.isFinite(Number(p.dispersion)) ? Number(p.dispersion) : 1.0;
      const parallax = Number.isFinite(Number(p.parallax)) ? Number(p.parallax) : 0.65;
      const logoSize = Number.isFinite(Number(p.logoSize)) ? Number(p.logoSize) : 1.0;
      const wordmarkOn =
        typeof p.wordmark === 'boolean' ? p.wordmark : Boolean(preset.defaultWordmark);

      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, tSec);
      if (uMouse) {
        const ms = mouseRef.current;
        ms.x += (ms.tx - ms.x) * 0.08;
        ms.y += (ms.ty - ms.y) * 0.08;
        const driftX = 0.08 * Math.sin(tSec * 0.42);
        const driftY = 0.06 * Math.cos(tSec * 0.35);
        gl.uniform2f(uMouse, ms.x + driftX, ms.y + driftY);
      }
      if (uRefract) gl.uniform1f(uRefract, refract);
      if (uDispersion) gl.uniform1f(uDispersion, dispersion);
      if (uParallax) gl.uniform1f(uParallax, parallax);
      if (uLogoSize) gl.uniform1f(uLogoSize, logoSize);
      if (uWordmark) gl.uniform1f(uWordmark, wordmarkOn ? 1.0 : 0.0);
      if (uWordmarkTex && wordmarkTex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, wordmarkTex);
        gl.uniform1i(uWordmarkTex, 0);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    drawFrameRef.current = drawFrame;

    let rafId = 0;
    let disposed = false;
    let windowFocused = typeof document !== 'undefined' ? document.hasFocus() : true;
    let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let lastDrawTs = 0;

    // 限频 30 FPS（失焦降频至 8 FPS），防止高刷屏满速重绘底层壁纸迫使上层所有毛玻璃卡片高频重采样
    const renderLoop = (now) => {
      if (disposed || bgHiddenRef.current || document.hidden) {
        rafId = 0;
        return;
      }
      const minFrameMs = windowFocused ? 33 : 125;
      if (lastDrawTs > 0 && now - lastDrawTs < minFrameMs) {
        rafId = requestAnimationFrame(renderLoop);
        return;
      }
      const dt = Math.min(0.16, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      lastDrawTs = now;
      const p = paramsRef.current || {};
      const speed = Number.isFinite(Number(p.speed)) ? Math.max(0, Math.min(2.5, Number(p.speed))) : 1.0;
      simTimeRef.current = (simTimeRef.current + dt * speed) % 3600;
      drawFrame(simTimeRef.current);
      rafId = requestAnimationFrame(renderLoop);
    };

    const handleWindowFocus = () => {
      windowFocused = true;
    };
    const handleWindowBlur = () => {
      windowFocused = false;
    };

    const syncLoop = () => {
      if (disposed) return;
      if (isConcise || bgHiddenRef.current || document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (!rafId) {
        lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        rafId = requestAnimationFrame(renderLoop);
      }
    };
    syncLoopRef.current = syncLoop;

    const handleResize = () => {
      resizeCanvas();
      if (isConcise) {
        drawFrame(0.0);
      }
    };

    const handleVisibility = () => {
      syncLoop();
    };

    const handleMouseMove = (e) => {
      if (isConcise || bgHiddenRef.current) return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      mouseRef.current.tx = Math.max(0, Math.min(1, e.clientX / w));
      mouseRef.current.ty = Math.max(0, Math.min(1, 1 - e.clientY / h));
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('focus', handleWindowFocus, { passive: true });
    window.addEventListener('blur', handleWindowBlur, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    if (isConcise) {
      drawFrame(0.0);
    } else {
      drawFrame(0.0);
      syncLoop();
    }

    return () => {
      disposed = true;
      syncLoopRef.current = null;
      drawFrameRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wordmarkTex) gl.deleteTexture(wordmarkTex);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
    };
  }, [preset, isConcise]);

  const filterValue = isConcise
    ? brightness !== 1
      ? `brightness(${brightness})`
      : undefined
    : blurPx > 0
    ? `blur(${blurPx}px) brightness(${brightness})`
    : brightness !== 1
    ? `brightness(${brightness})`
    : undefined;

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-id={preset.id}
      data-wallpaper-engine={preset.engine}
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        background: preset.previewGradient || preset.bgHex || '#0B0F17',
      }}
    >
      {!webglFailed && (
        <canvas
          ref={canvasRef}
          className="af-wallpaper-img block"
          style={{
            position: 'absolute',
            inset: isConcise ? 0 : 'calc(-1 * var(--wallpaper-edge-bleed, 48px))',
            width: isConcise ? '100%' : 'calc(100% + 2 * var(--wallpaper-edge-bleed, 48px))',
            height: isConcise ? '100%' : 'calc(100% + 2 * var(--wallpaper-edge-bleed, 48px))',
            filter: filterValue,
          }}
        />
      )}
    </div>
  );
}

function SvgDynamicWallpaper({
  preset,
  isConcise,
  blurPx,
  brightness,
  performanceMode,
  dynamicParams,
  isBackgroundHidden = false,
}) {
  const markup = useMemo(() => buildSvgWallpaperMarkup(preset, 'af-wp'), [preset]);
  const filterValue = isConcise
    ? `brightness(${brightness})`
    : blurPx > 0
    ? `blur(${blurPx}px) brightness(${brightness})`
    : `brightness(${brightness})`;
  const speed = Number.isFinite(Number(dynamicParams?.speed))
    ? Math.max(0.2, Math.min(2.5, Number(dynamicParams.speed)))
    : 1.0;
  const paused = Boolean(dynamicParams?.paused) || isConcise || Boolean(isBackgroundHidden);
  const useBleed = !isConcise && blurPx > 0;

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-id={preset.id}
      data-wallpaper-engine="svg"
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: preset.bgHex || '#0B0F17',
      }}
    >
      <style>{`
        #af-wp-svg { width: 100%; height: 100%; display: block; }
        #af-wp-svg .af-wp-float-a { animation-duration: calc(24s / var(--anim-speed, 1)); animation-play-state: var(--play-state, running); }
        #af-wp-svg .af-wp-float-b { animation-duration: calc(28s / var(--anim-speed, 1)); animation-play-state: var(--play-state, running); }
        #af-wp-svg .af-wp-arc { animation-duration: calc(32s / var(--anim-speed, 1)); animation-play-state: var(--play-state, running); }
        #af-wp-svg .af-wp-ambient { animation-duration: calc(22s / var(--anim-speed, 1)); animation-play-state: var(--play-state, running); }
        #af-wp-svg .af-wp-sheen { animation-duration: calc(19s / var(--anim-speed, 1)); animation-play-state: var(--play-state, running); }
      `}</style>
      <div
        className="af-wallpaper-img"
        style={{
          position: 'absolute',
          inset: useBleed ? 'calc(-1 * var(--wallpaper-edge-bleed, 48px))' : 0,
          width: useBleed ? 'calc(100% + 2 * var(--wallpaper-edge-bleed, 48px))' : '100%',
          height: useBleed ? 'calc(100% + 2 * var(--wallpaper-edge-bleed, 48px))' : '100%',
          backgroundColor: preset.bgHex || '#0B0F17',
          filter: filterValue,
          '--anim-speed': String(speed),
          '--play-state': paused ? 'paused' : 'running',
        }}
        dangerouslySetInnerHTML={{ __html: markup }}
      />
    </div>
  );
}

function CodeRippleWallpaperCanvas({
  preset,
  isConcise,
  blurPx,
  brightness,
  performanceMode,
  dynamicParams,
  isBackgroundHidden = false,
}) {
  const canvasRef = useRef(null);
  const paramsRef = useRef(dynamicParams || {});
  const bgHiddenRef = useRef(Boolean(isBackgroundHidden));
  const syncLoopRef = useRef(null);

  useEffect(() => {
    paramsRef.current = dynamicParams || {};
  }, [dynamicParams]);

  bgHiddenRef.current = Boolean(isBackgroundHidden);
  useEffect(() => {
    syncLoopRef.current?.();
  }, [isBackgroundHidden]);

  const fontSizeParam = Math.min(20, Math.max(10, Math.round(Number(dynamicParams?.fontSize) || 13)));
  const easterEggsParam = dynamicParams?.easterEggs !== false;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined' || !preset) return undefined;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return undefined;

    const bgCanvas = document.createElement('canvas');
    const bgCtx = bgCanvas.getContext('2d');
    const atlasCanvas = document.createElement('canvas');
    const atlasCtx = atlasCanvas.getContext('2d');
    if (!bgCtx || !atlasCtx) return undefined;

    let vw = 0;
    let vh = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let cellW = 10;
    let cellH = 18;
    let atlasCellW = 24;
    let atlasCellH = 36;
    let gridChars = new Uint8Array(0);
    let gridSeed = new Float32Array(0);
    let gridRate = new Float32Array(0);
    let gridLock = new Uint8Array(0);

    const ripples = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let smoothX = -9999;
    let smoothY = -9999;
    let pointerActive = false;
    let hoverIntensity = 0;
    let animTime = 1.6;
    let lastTime = performance.now();
    let rafId = null;

    const glyphs = CODE_RIPPLE_GLYPHS;
    const tiers = preset.tiers || [];
    const isDark = preset.mode === 'dark';

    const buildGlyphAtlas = () => {
      const fs = fontSizeParam;
      cellW = Math.round(fs * 0.78);
      cellH = Math.round(fs * 1.38);
      atlasCellW = Math.ceil((cellW + 12) * dpr);
      atlasCellH = Math.ceil((cellH + 12) * dpr);

      atlasCanvas.width = glyphs.length * atlasCellW;
      atlasCanvas.height = (tiers.length + 1) * atlasCellH;
      atlasCtx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
      atlasCtx.textAlign = 'center';
      atlasCtx.textBaseline = 'middle';

      const fontStack = 'ui-monospace, "SF Mono", Menlo, Monaco, Consolas, "Liberation Mono", monospace';
      for (let t = 0; t < tiers.length; t++) {
        const tier = tiers[t];
        atlasCtx.font = `${tier.weight} ${Math.round(fs * dpr)}px ${fontStack}`;
        atlasCtx.fillStyle = tier.color;
        const cy = t * atlasCellH + atlasCellH * 0.52;
        for (let g = 0; g < glyphs.length; g++) {
          atlasCtx.fillText(glyphs[g], g * atlasCellW + atlasCellW * 0.5, cy);
        }
      }

      // 7th tier: pre-baked soft optical blur halo glyphs for hover
      const blurRow = tiers.length;
      const blurPxAmt = Math.max(1.6, fs * 0.19 * dpr);
      atlasCtx.save();
      atlasCtx.font = `700 ${Math.round(fs * dpr)}px ${fontStack}`;
      atlasCtx.fillStyle = tiers[5]?.color || '#38BDF8';
      if ('filter' in atlasCtx) {
        atlasCtx.filter = `blur(${blurPxAmt.toFixed(1)}px)`;
        atlasCtx.shadowColor = tiers[4]?.color || '#60A5FA';
        atlasCtx.shadowBlur = blurPxAmt * 1.6;
      } else {
        atlasCtx.shadowColor = tiers[5]?.color || '#38BDF8';
        atlasCtx.shadowBlur = blurPxAmt * 2.5;
        atlasCtx.globalAlpha = 0.72;
      }
      const blurCy = blurRow * atlasCellH + atlasCellH * 0.52;
      for (let g = 0; g < glyphs.length; g++) {
        atlasCtx.fillText(glyphs[g], g * atlasCellW + atlasCellW * 0.5, blurCy);
      }
      atlasCtx.restore();
    };

    const buildAuroraBackdrop = () => {
      bgCanvas.width = Math.max(1, Math.floor(vw * dpr));
      bgCanvas.height = Math.max(1, Math.floor(vh * dpr));
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const baseGrad = bgCtx.createLinearGradient(0, 0, 0, vh);
      baseGrad.addColorStop(0, preset.bgTop || preset.bgHex || '#050814');
      baseGrad.addColorStop(1, preset.bgBottom || preset.bgHex || '#0B1228');
      bgCtx.fillStyle = baseGrad;
      bgCtx.fillRect(0, 0, vw, vh);

      const maxDim = Math.max(vw, vh);
      const auroras = preset.auroras || [];
      for (let i = 0; i < auroras.length; i++) {
        const a = auroras[i];
        const cx = a.x * vw;
        const cy = a.y * vh;
        const rad = a.r * maxDim;
        const g = bgCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, a.inner);
        g.addColorStop(0.45, a.mid);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        bgCtx.fillStyle = g;
        bgCtx.fillRect(0, 0, vw, vh);
      }
    };

    const buildGrid = () => {
      cols = Math.ceil(vw / cellW) + 1;
      rows = Math.ceil(vh / cellH) + 1;
      const total = cols * rows;
      gridChars = new Uint8Array(total);
      gridSeed = new Float32Array(total);
      gridRate = new Float32Array(total);
      gridLock = new Uint8Array(total);

      const glyphLen = glyphs.length;
      for (let i = 0; i < total; i++) {
        gridChars[i] = Math.floor(Math.random() * glyphLen);
        gridSeed[i] = Math.random() * 1000;
        gridRate[i] = 1.6 + Math.random() * 3.6;
        gridLock[i] = 0;
      }

      if (easterEggsParam && cols > 18 && rows > 8) {
        const wordCount = Math.min(28, Math.max(8, Math.floor((cols * rows) / 240)));
        for (let k = 0; k < wordCount; k++) {
          const word = CODE_RIPPLE_EASTER_WORDS[k % CODE_RIPPLE_EASTER_WORDS.length];
          const r = Math.floor((0.18 + Math.random() * 0.76) * rows);
          const cStart = Math.floor((0.08 + Math.random() * 0.80) * Math.max(1, cols - word.length - 1));
          for (let j = 0; j < word.length; j++) {
            const idx = r * cols + cStart + j;
            const chIdx = glyphs.indexOf(word[j]);
            if (idx < total && chIdx >= 0) {
              gridChars[idx] = chIdx;
              gridLock[idx] = 1;
            }
          }
        }
      }
    };

    const spawnClickRipple = (x, y, power = 1.0) => {
      const diag = Math.hypot(vw, vh);
      const strength = (Number(paramsRef.current?.rippleStrength) || 1.0) * power;
      ripples.push({
        x, y, r: 8,
        maxR: Math.min(diag * 0.78, 760) * (0.85 + 0.15 * strength),
        speed: 360 * (0.88 + 0.18 * strength),
        band: 62,
        amp: 1.15 * strength,
        ringAlpha: 0.92,
      });
      ripples.push({
        x, y, r: -36,
        maxR: Math.min(diag * 0.60, 560) * (0.85 + 0.15 * strength),
        speed: 255 * (0.88 + 0.18 * strength),
        band: 46,
        amp: 0.72 * strength,
        ringAlpha: 0.56,
      });
      if (ripples.length > 20) ripples.splice(0, ripples.length - 20);
    };

    const resizeAll = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      buildGlyphAtlas();
      buildAuroraBackdrop();
      buildGrid();
    };

    let disposed = false;
    let windowFocused = typeof document !== 'undefined' ? document.hasFocus() : true;
    let lastDrawTime = 0;
    let lastInteractionTime = 0;

    // 自适应智能限频：交互/涟漪期 30 FPS，静态阅读态自动降至 18 FPS，失焦降至 6 FPS，大幅减少 GPU 与毛玻璃重采样占用
    const renderFrame = (now) => {
      if (disposed || bgHiddenRef.current || document.hidden) {
        rafId = null;
        return;
      }
      const isInteractiveBurst = ripples.length > 0 || now - lastInteractionTime < 1200;
      const minFrameMs = !windowFocused ? 166 : isInteractiveBurst ? 33 : 55;
      if (lastDrawTime > 0 && now - lastDrawTime < minFrameMs) {
        if (!isConcise && !bgHiddenRef.current && !document.hidden) {
          rafId = requestAnimationFrame(renderFrame);
        } else {
          rafId = null;
        }
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.16);
      lastTime = now;
      lastDrawTime = now;
      const curParams = paramsRef.current || {};
      const speedVal = Number.isFinite(Number(curParams.speed)) ? Number(curParams.speed) : 1.0;
      const contrastVal = Number.isFinite(Number(curParams.contrast)) ? Number(curParams.contrast) : 1.0;
      const hoverGlowOn = curParams.hoverGlow !== false;

      if (!isConcise && !curParams.paused) {
        animTime += dt * speedVal;
      }

      const targetHover = !isConcise && pointerActive && hoverGlowOn ? 1.0 : 0.0;
      hoverIntensity += (targetHover - hoverIntensity) * (1 - Math.exp(-dt * 9.5));
      if (pointerX > -9000) {
        const follow = 1 - Math.exp(-dt * 18);
        smoothX += (pointerX - smoothX) * follow;
        smoothY += (pointerY - smoothY) * follow;
      }
      const hoverRadius = Math.max(136, Math.min(vw, vh) * 0.19);

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const decayFactor = Math.max(0.32, 1 - (Math.max(0, rp.r) / rp.maxR) * 0.38);
        rp.r += rp.speed * decayFactor * dt;
        if (rp.r > rp.maxR + rp.band * 1.4) ripples.splice(i, 1);
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(bgCanvas, 0, 0);

      if (hoverIntensity > 0.01 && smoothX > -9000) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const haloR = hoverRadius * (1.72 + 0.07 * Math.sin(animTime * 2.1));
        const haloGrad = ctx.createRadialGradient(smoothX, smoothY, 0, smoothX, smoothY, haloR);
        haloGrad.addColorStop(0, preset.hoverHaloInner);
        haloGrad.addColorStop(0.38, preset.hoverHaloOuter);
        haloGrad.addColorStop(0.76, 'rgba(0, 0, 0, 0)');
        haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = hoverIntensity;
        ctx.fillStyle = haloGrad;
        ctx.fillRect(smoothX - haloR, smoothY - haloR, haloR * 2, haloR * 2);
        ctx.restore();
      }

      if (ripples.length > 0) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          if (rp.r <= 4) continue;
          const life = Math.max(0, 1 - rp.r / rp.maxR);
          if (life <= 0.01) continue;
          const glowInner = Math.max(0, rp.r - rp.band * 0.9);
          const glowOuter = rp.r + rp.band * 0.9;
          const rg = ctx.createRadialGradient(rp.x, rp.y, glowInner, rp.x, rp.y, glowOuter);
          rg.addColorStop(0, 'rgba(0, 0, 0, 0)');
          rg.addColorStop(0.5, preset.ringGlow);
          rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.globalAlpha = life * life * rp.ringAlpha;
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, glowOuter, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = life * 0.65 * rp.ringAlpha;
          ctx.strokeStyle = preset.ringStroke;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const t = animTime;
      const baseVis = preset.baseVisibility || 0.1;
      const drawW = atlasCellW;
      const drawH = atlasCellH;
      const halfPad = 6 * dpr;
      const blurSy = tiers.length * drawH;
      const glyphCount = glyphs.length;
      const rippleCount = ripples.length;

      const w1x = vw * (0.74 + 0.08 * Math.sin(t * 0.24));
      const w1y = vh * (0.50 + 0.09 * Math.cos(t * 0.19));
      const w2x = vw * (0.36 + 0.07 * Math.cos(t * 0.17));
      const w2y = vh * (0.86 + 0.06 * Math.sin(t * 0.21));
      const maxDim = Math.max(vw, vh);

      for (let r = 0; r < rows; r++) {
        const y = r * cellH;
        const ny = y / vh;
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const x = c * cellW;
          const nx = x / vw;
          const idx = rowOffset + c;

          const zoneWeight = Math.min(1.0, Math.max(0.08, nx * 0.62 + ny * 0.72 - 0.18));
          const d1 = Math.hypot(x - w1x, y - w1y);
          const d2 = Math.hypot(x - w2x, y - w2y);
          const crestA = Math.pow(0.5 + 0.5 * Math.sin(d1 * 0.022 - t * 1.45), 3.4);
          const crestB = Math.pow(0.5 + 0.5 * Math.sin(d2 * 0.020 - t * 1.18 + 1.2), 3.2);
          const env1 = Math.exp(-d1 / (maxDim * 0.58));
          const env2 = Math.exp(-d2 / (maxDim * 0.62));
          const ambientEnergy = (crestA * env1 * 0.74 + crestB * env2 * 0.58) * (0.28 + 0.72 * zoneWeight);
          let warmBias = crestA * env1;

          let clickEnergy = 0;
          let scrambleBoost = 0;
          let dispX = 0;
          let dispY = 0;

          for (let k = 0; k < rippleCount; k++) {
            const rp = ripples[k];
            if (rp.r <= 0) continue;
            const dx = x - rp.x;
            const dy = y - rp.y;
            const reach = rp.r + rp.band * 1.5;
            if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
            const dist = Math.hypot(dx, dy);
            const delta = dist - rp.r;
            if (Math.abs(delta) < rp.band * 1.5) {
              const life = Math.max(0, 1 - rp.r / rp.maxR);
              const wave = Math.exp(-(delta * delta) / (rp.band * rp.band * 0.46)) * life * rp.amp;
              if (wave > 0.01) {
                clickEnergy += wave;
                scrambleBoost += wave;
                warmBias += wave * 0.65;
                if (dist > 0.5) {
                  const push = wave * 7.5;
                  dispX += (dx / dist) * push;
                  dispY += (dy / dist) * push;
                }
              }
            }
          }

          let hoverEnergy = 0;
          let hoverDirX = 0;
          let hoverDirY = 0;
          if (hoverIntensity > 0.01) {
            const hdx = x - smoothX;
            const hdy = y - smoothY;
            if (Math.abs(hdx) <= hoverRadius && Math.abs(hdy) <= hoverRadius) {
              const hDist = Math.hypot(hdx, hdy);
              if (hDist < hoverRadius) {
                const normD = hDist / hoverRadius;
                const edgeFade = 1 - normD * normD;
                hoverEnergy = Math.exp(-normD * normD * 3.1) * edgeFade * hoverIntensity;
                if (hDist > 0.5) {
                  hoverDirX = hdx / hDist;
                  hoverDirY = hdy / hDist;
                  const diffusePush = hoverEnergy * (1.0 - hoverEnergy * 0.52) * 5.2;
                  dispX += hoverDirX * diffusePush;
                  dispY += hoverDirY * diffusePush;
                }
              }
            }
          }

          const totalEnergy = (ambientEnergy + clickEnergy * 1.28) * contrastVal;
          let alpha =
            baseVis * (0.45 + 0.55 * zoneWeight) +
            totalEnergy * (isDark ? 0.88 : 0.78) +
            hoverEnergy * (isDark ? 0.72 : 0.66);
          if (alpha < 0.025) continue;
          if (alpha > 0.98) alpha = 0.98;

          let tierIdx = 0;
          if (clickEnergy > 0.42) {
            tierIdx = warmBias > 0.72 ? 4 : 5;
          } else if (totalEnergy > 0.52) {
            tierIdx = warmBias > 0.56 ? 4 : 3;
          } else if (totalEnergy > 0.28) {
            tierIdx = 2;
          } else if (totalEnergy > 0.12) {
            tierIdx = 1;
          }
          if (hoverEnergy > 0.42) tierIdx = 5;
          else if (hoverEnergy > 0.18) tierIdx = Math.max(tierIdx, 4);
          else if (hoverEnergy > 0.055) tierIdx = Math.max(tierIdx, 3);

          let charIdx = gridChars[idx];
          if (scrambleBoost > 0.22) {
            const fastStep = Math.floor(t * 18 + gridSeed[idx]);
            let h = ((idx * 374761393) ^ (fastStep * 668265263)) >>> 0;
            h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
            charIdx = ((h ^ (h >>> 16)) >>> 0) % glyphCount;
          } else if (gridLock[idx] === 0) {
            const randStep = Math.floor(t * gridRate[idx] + gridSeed[idx]);
            let h = ((idx * 374761393) ^ (randStep * 668265263)) >>> 0;
            h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
            charIdx = ((h ^ (h >>> 16)) >>> 0) % glyphCount;
          }

          const sx = charIdx * drawW;
          const sy = tierIdx * drawH;
          const px = Math.round((x + dispX) * dpr - halfPad);
          const py = Math.round((y + dispY) * dpr - halfPad);

          if (hoverEnergy > 0.025) {
            const bpx = Math.round((x + dispX + hoverDirX * 1.4 * hoverEnergy) * dpr - halfPad);
            const bpy = Math.round((y + dispY + hoverDirY * 1.4 * hoverEnergy) * dpr - halfPad);
            ctx.globalAlpha = Math.min(0.92, hoverEnergy * (isDark ? 0.90 : 0.78));
            ctx.drawImage(atlasCanvas, sx, blurSy, drawW, drawH, bpx, bpy, drawW, drawH);

            ctx.globalAlpha = alpha * (1.0 - hoverEnergy * 0.44);
            ctx.drawImage(atlasCanvas, sx, sy, drawW, drawH, px, py, drawW, drawH);
          } else {
            ctx.globalAlpha = alpha;
            ctx.drawImage(atlasCanvas, sx, sy, drawW, drawH, px, py, drawW, drawH);
          }
        }
      }

      if (!isConcise && !bgHiddenRef.current && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const syncLoop = () => {
      if (disposed) return;
      if (bgHiddenRef.current || document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        return;
      }
      if (!isConcise && rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    syncLoopRef.current = syncLoop;

    const handleVisibility = () => {
      syncLoop();
    };

    const handlePointerMove = (e) => {
      if (bgHiddenRef.current) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActive = true;
      lastInteractionTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (smoothX < -9000) {
        smoothX = pointerX;
        smoothY = pointerY;
      }
    };
    const handlePointerLeave = () => {
      pointerActive = false;
    };
    const handlePointerDown = (e) => {
      if (isConcise || bgHiddenRef.current) return;
      lastInteractionTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      spawnClickRipple(e.clientX, e.clientY, 1.0);
    };
    const handleWindowFocus = () => {
      windowFocused = true;
      lastInteractionTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    };
    const handleWindowBlur = () => {
      windowFocused = false;
    };

    resizeAll();
    if (!isConcise) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerdown', handlePointerDown, { passive: true });
      document.addEventListener('mouseleave', handlePointerLeave, { passive: true });
    }
    window.addEventListener('focus', handleWindowFocus, { passive: true });
    window.addEventListener('blur', handleWindowBlur, { passive: true });
    window.addEventListener('resize', resizeAll);
    document.addEventListener('visibilitychange', handleVisibility);

    if (!bgHiddenRef.current && !document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      disposed = true;
      syncLoopRef.current = null;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('resize', resizeAll);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [preset, isConcise, fontSizeParam, easterEggsParam]);

  const filterValue = isConcise
    ? brightness !== 1
      ? `brightness(${brightness})`
      : undefined
    : blurPx > 0
    ? `blur(${blurPx}px) brightness(${brightness})`
    : brightness !== 1
    ? `brightness(${brightness})`
    : undefined;

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-id={preset.id}
      data-wallpaper-engine="canvas-ripple"
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: preset.bgHex || '#050814',
      }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        style={{
          width: '100%',
          height: '100%',
          filter: filterValue,
          transform: !isConcise && blurPx > 0 ? 'scale(1.04)' : undefined,
        }}
      />
    </div>
  );
}

function InteractiveHtmlWallpaperCanvas({
  preset,
  colorMode,
  isConcise,
  blurPx,
  brightness,
  performanceMode,
  dynamicParams,
  isBackgroundHidden = false,
}) {
  const iframeRef = useRef(null);
  const speed = Number.isFinite(Number(dynamicParams?.speed))
    ? Math.max(0, Math.min(2.5, Number(dynamicParams.speed)))
    : 1.0;
  const paused = Boolean(dynamicParams?.paused) || isConcise || Boolean(isBackgroundHidden);

  const postConfig = React.useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        {
          type: 'af-wallpaper-config',
          colorMode,
          blurPx,
          brightness,
          performanceMode,
          speed,
          paused,
        },
        '*'
      );
    } catch {}
  }, [colorMode, blurPx, brightness, performanceMode, speed, paused]);

  useEffect(() => {
    postConfig();
  }, [postConfig]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const forwardPointer = (click) => (e) => {
      if (paused) return;
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      try {
        win.postMessage(
          {
            type: 'af-pointer',
            x: e.clientX,
            y: e.clientY,
            nx: Math.max(0, Math.min(1, e.clientX / w)),
            ny: Math.max(0, Math.min(1, e.clientY / h)),
            pressed: Boolean(e.buttons & 1),
            click,
          },
          '*'
        );
      } catch {}
    };
    const onMove = forwardPointer(false);
    const onDown = forwardPointer(true);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
    };
  }, [paused]);

  const filterValue = isConcise
    ? `brightness(${brightness})`
    : blurPx > 0
    ? `blur(${blurPx}px) brightness(${brightness})`
    : `brightness(${brightness})`;
  const useBleed = !isConcise && blurPx > 0;

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-id={preset.id}
      data-wallpaper-engine="interactive-html"
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        width: '100vw',
        height: '100vh',
        background: preset.previewGradient || preset.bgHex || '#0B0F17',
      }}
    >
      <iframe
        ref={iframeRef}
        title={preset.name || 'Interactive Wallpaper'}
        sandbox="allow-scripts"
        srcDoc={preset.html}
        onLoad={postConfig}
        className="af-wallpaper-img border-0 block pointer-events-none"
        style={{
          position: 'absolute',
          inset: useBleed ? 'calc(-1 * var(--wallpaper-edge-bleed, 48px))' : 0,
          width: useBleed ? 'calc(100% + 2 * var(--wallpaper-edge-bleed, 48px))' : '100%',
          height: useBleed ? 'calc(100% + 2 * var(--wallpaper-edge-bleed, 48px))' : '100%',
          filter: filterValue,
          background: 'transparent',
        }}
      />
    </div>
  );
}

function VideoWallpaperCanvas({
  src,
  posterUrl,
  isDark,
  isConcise,
  blurPx,
  brightness,
  performanceMode,
  dynamicParams,
  isBackgroundHidden = false,
  wallpaperId,
}) {
  const videoRef = useRef(null);
  const paused = Boolean(dynamicParams?.paused);
  const rawSpeed = Number(dynamicParams?.speed);
  const playbackRate = Number.isFinite(rawSpeed) ? Math.min(2.5, Math.max(0.25, rawSpeed)) : 1.0;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    try {
      el.playbackRate = playbackRate;
    } catch {}
  }, [playbackRate, src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return undefined;

    const syncPlayback = () => {
      const docHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const shouldPause = isConcise || paused || isBackgroundHidden || docHidden || reducedMotion;
      try {
        if (shouldPause) {
          el.pause();
        } else {
          el.playbackRate = playbackRate;
          const p = el.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch {}
    };

    syncPlayback();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', syncPlayback);
      return () => document.removeEventListener('visibilitychange', syncPlayback);
    }
    return undefined;
  }, [src, isConcise, paused, isBackgroundHidden, playbackRate]);

  const filterValue = isConcise
    ? brightness !== 1
      ? `brightness(${brightness})`
      : undefined
    : blurPx > 0
    ? `blur(${blurPx}px) brightness(${brightness})`
    : brightness !== 1
    ? `brightness(${brightness})`
    : undefined;

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-engine="video"
      data-wallpaper-id={wallpaperId || 'video'}
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{ position: 'fixed', inset: 0, zIndex: 0, width: '100vw', height: '100vh' }}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          inset: 'calc(-1 * var(--wallpaper-edge-bleed, 48px))',
          filter: filterValue,
          transform: 'translateZ(0)',
        }}
      >
        <video
          ref={videoRef}
          key={src}
          src={src}
          poster={posterUrl || undefined}
          muted
          loop
          playsInline
          autoPlay={!isConcise && !paused && !isBackgroundHidden}
          preload="auto"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Contrast scrim so foreground text stays legible over bright or dark videos */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: isDark ? 'rgba(10, 12, 16, 0.34)' : 'rgba(255, 255, 255, 0.16)',
        }}
      />
    </div>
  );
}

export function WallpaperLayer() {
  const { wallpaper, resolvedColorMode, performanceMode } = useTheme();
  const [isBackgroundHidden, setIsBackgroundHidden] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.electronAPI?.onBackgroundState !== 'function') {
      return undefined;
    }
    const unsub = window.electronAPI.onBackgroundState((state) => {
      setIsBackgroundHidden(Boolean(state?.hidden));
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const solidPreset = useMemo(() => {
    if (wallpaper?.id && SOLID_WALLPAPER_MAP[wallpaper.id]) {
      return SOLID_WALLPAPER_MAP[wallpaper.id];
    }
    if (wallpaper?.engine === 'solid') {
      return {
        id: wallpaper.id || 'solid-custom',
        engine: 'solid',
        tone: wallpaper.tone || resolvedColorMode,
        mode: wallpaper.tone || resolvedColorMode,
        color: wallpaper.color || wallpaper.bgHex || (resolvedColorMode === 'dark' ? '#111318' : '#F4F5F7'),
        bgHex: wallpaper.bgHex || wallpaper.color || (resolvedColorMode === 'dark' ? '#111318' : '#F4F5F7'),
      };
    }
    return null;
  }, [wallpaper, resolvedColorMode]);

  const dynamicPreset = solidPreset
    ? null
    : wallpaper?.id
    ? DYNAMIC_WALLPAPER_MAP[wallpaper.id] || wallpaper?.customPreset || null
    : null;
  const activeUrl = solidPreset || dynamicPreset ? null : wallpaper?.objectUrl || wallpaper?.dataUrl || wallpaper?.url || null;
  const isConcise = performanceMode === 'concise';
  const isDark = resolvedColorMode === 'dark';

  const [prevUrl, setPrevUrl] = useState(null);
  const [isCrossfading, setIsCrossfading] = useState(false);
  const [fadingIn, setFadingIn] = useState(false);
  const lastUrlRef = useRef(activeUrl);

  useIsomorphicLayoutEffect(() => {
    if (lastUrlRef.current !== activeUrl) {
      const oldUrl = lastUrlRef.current;
      lastUrlRef.current = activeUrl;
      if (!isConcise && (oldUrl || activeUrl)) {
        setPrevUrl(oldUrl || null);
        setIsCrossfading(true);
        setFadingIn(false);

        let raf1 = 0;
        let raf2 = 0;
        if (typeof requestAnimationFrame === 'function') {
          raf1 = requestAnimationFrame(() => {
            raf2 = requestAnimationFrame(() => {
              setFadingIn(true);
            });
          });
        } else {
          setFadingIn(true);
        }

        const timer = setTimeout(() => {
          setPrevUrl(null);
          setIsCrossfading(false);
          setFadingIn(false);
        }, 300);

        return () => {
          if (typeof cancelAnimationFrame === 'function') {
            if (raf1) cancelAnimationFrame(raf1);
            if (raf2) cancelAnimationFrame(raf2);
          }
          clearTimeout(timer);
        };
      }
      setPrevUrl(null);
      setIsCrossfading(false);
      setFadingIn(false);
    }
    return undefined;
  }, [activeUrl, isConcise]);

  const blurPx = isConcise ? 0 : Math.min(32, Math.max(0, Number(wallpaper?.blurPx) || 0));
  const brightness = Math.min(1.5, Math.max(0.3, (Number(wallpaper?.brightnessPct) || 100) / 100));

  if (solidPreset || dynamicPreset?.engine === 'solid') {
    const activeSolidPreset = solidPreset || dynamicPreset;
    return (
      <SolidWallpaperCanvas
        key={activeSolidPreset?.tone || resolvedColorMode}
        preset={activeSolidPreset}
        brightness={brightness}
        performanceMode={performanceMode}
        isConcise={isConcise}
      />
    );
  }

  if (dynamicPreset) {
    if (dynamicPreset.engine === 'interactive-html') {
      return (
        <InteractiveHtmlWallpaperCanvas
          preset={dynamicPreset}
          colorMode={resolvedColorMode}
          isConcise={isConcise}
          blurPx={blurPx}
          brightness={brightness}
          performanceMode={performanceMode}
          dynamicParams={wallpaper?.dynamicParams}
          isBackgroundHidden={isBackgroundHidden}
        />
      );
    }
    if (dynamicPreset.engine === 'svg') {
      return (
        <SvgDynamicWallpaper
          preset={dynamicPreset}
          isConcise={isConcise}
          blurPx={blurPx}
          brightness={brightness}
          performanceMode={performanceMode}
          dynamicParams={wallpaper?.dynamicParams}
          isBackgroundHidden={isBackgroundHidden}
        />
      );
    }
    if (dynamicPreset.engine === 'canvas-ripple') {
      return (
        <CodeRippleWallpaperCanvas
          preset={dynamicPreset}
          isConcise={isConcise}
          blurPx={blurPx}
          brightness={brightness}
          performanceMode={performanceMode}
          dynamicParams={wallpaper?.dynamicParams}
          isBackgroundHidden={isBackgroundHidden}
        />
      );
    }
    return (
      <WebglWallpaperCanvas
        preset={dynamicPreset}
        isConcise={isConcise}
        blurPx={blurPx}
        brightness={brightness}
        performanceMode={performanceMode}
        dynamicParams={wallpaper?.dynamicParams}
        isBackgroundHidden={isBackgroundHidden}
      />
    );
  }

  if (wallpaper?.engine === 'video' && activeUrl) {
    return (
      <VideoWallpaperCanvas
        src={activeUrl}
        posterUrl={wallpaper?.posterDataUrl || null}
        isDark={isDark}
        isConcise={isConcise}
        blurPx={blurPx}
        brightness={brightness}
        performanceMode={performanceMode}
        dynamicParams={wallpaper?.dynamicParams}
        isBackgroundHidden={isBackgroundHidden}
        wallpaperId={wallpaper?.id}
      />
    );
  }

  if (!activeUrl && !prevUrl) {
    return (
      <DefaultLiquidCanvas
        isDark={isDark}
        isConcise={isConcise}
        brightness={brightness}
        performanceMode={performanceMode}
        wallpaperId={wallpaper?.id}
      />
    );
  }

  const filterValue = isConcise
    ? brightness !== 1
      ? `brightness(${brightness})`
      : undefined
    : blurPx > 0
    ? `blur(${blurPx}px) brightness(${brightness})`
    : brightness !== 1
    ? `brightness(${brightness})`
    : undefined;
  const activeOpacity = !isConcise && isCrossfading && !fadingIn ? 0 : 1;
  const prevOpacity = !activeUrl && !isConcise && isCrossfading && fadingIn ? 0 : 1;

  return (
    <div
      aria-hidden="true"
      data-wallpaper-layer="true"
      data-wallpaper-id={wallpaper?.id || 'default'}
      data-performance-mode={performanceMode}
      className="w-screen h-screen pointer-events-none overflow-hidden select-none"
      style={{ position: 'fixed', inset: 0, zIndex: 0, width: '100vw', height: '100vh' }}
    >
      {prevUrl && !isConcise && (
        <div
          className="af-wallpaper-img absolute bg-cover bg-center transition-opacity duration-300 ease-out"
          style={{
            inset: 'calc(-1 * var(--wallpaper-edge-bleed, 48px))',
            backgroundImage: safeCssUrl(prevUrl),
            filter: filterValue,
            opacity: prevOpacity,
            transform: 'translateZ(0)',
          }}
        />
      )}

      {activeUrl && (
        <div
          key={activeUrl}
          className={`af-wallpaper-img absolute bg-cover bg-center ${
            isConcise ? '' : 'transition-opacity duration-300 ease-out'
          }`}
          style={{
            inset: 'calc(-1 * var(--wallpaper-edge-bleed, 48px))',
            backgroundImage: safeCssUrl(activeUrl),
            filter: filterValue,
            opacity: activeOpacity,
            transform: 'translateZ(0)',
          }}
        />
      )}

      {/* Contrast scrim so foreground text stays legible over bright or dark images */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: isDark ? 'rgba(10, 12, 16, 0.34)' : 'rgba(255, 255, 255, 0.16)',
        }}
      />
    </div>
  );
}

export default WallpaperLayer;
