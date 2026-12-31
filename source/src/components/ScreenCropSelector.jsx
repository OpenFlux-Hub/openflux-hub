/**
 * OpenFlux Hub — 交互式显示器采样范围框选器 (ScreenCropSelector)
 *
 * 设计特点：
 * - 真实缩略图 / 15fps 实时画面预览（仿显示器外框 + 底座剪影）
 * - 支持框内拖拽平移、8 方向手柄缩放、框外直接拉框重绘、双击重置全屏
 * - 支持画幅比例锁定（自由 / 16:9 / 21:9 / 4:3 / 1:1）与一键预设（全屏 / 21:9 去黑边 / 中心 / 上下左右半屏）
 * - 严格复用全局 CSS 设计令牌，零原生 range/select，零 Emoji
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Monitor, RefreshCw, Crop } from 'lucide-react';
import {
  SCREEN_ASPECT_RATIOS,
  SCREEN_CROP_MIN_SIZE,
  SCREEN_CROP_PRESETS,
  isFullScreenCrop,
  normalizeScreenCrop,
  rgbSyncEngine,
} from '../services/rgbSyncEngine.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function cropMatches(a, b, tol = 0.015) {
  return (
    Math.abs(a.x - b.x) <= tol &&
    Math.abs(a.y - b.y) <= tol &&
    Math.abs(a.w - b.w) <= tol &&
    Math.abs(a.h - b.h) <= tol
  );
}

function fitCenteredAspectCrop(targetRatio, stageAspect) {
  if (!targetRatio || !Number.isFinite(targetRatio)) {
    return { x: 0.15, y: 0.15, w: 0.7, h: 0.7 };
  }
  const safeStage = Math.max(0.8, Math.min(3.5, Number(stageAspect) || 16 / 9));
  // targetRatio = (w * safeStage) / h  =>  w / h = targetRatio / safeStage
  const normRatio = targetRatio / safeStage;
  let w = 0.86;
  let h = w / normRatio;
  if (h > 0.86) {
    h = 0.86;
    w = h * normRatio;
  }
  if (w > 1) {
    w = 1;
    h = w / normRatio;
  }
  if (h > 1) {
    h = 1;
    w = h * normRatio;
  }
  return normalizeScreenCrop({
    x: (1 - w) / 2,
    y: (1 - h) / 2,
    w,
    h,
  });
}

function resolveLegacyCropFallback(screenZone) {
  if (screenZone === 'center') return { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
  if (screenZone === 'left') return { x: 0, y: 0, w: 0.45, h: 1 };
  if (screenZone === 'right') return { x: 0.55, y: 0, w: 0.45, h: 1 };
  return { x: 0, y: 0, w: 1, h: 1 };
}

const HANDLES = [
  { id: 'nw', className: '-top-1 -left-1 w-2.5 h-2.5 rounded-full cursor-nwse-resize' },
  { id: 'ne', className: '-top-1 -right-1 w-2.5 h-2.5 rounded-full cursor-nesw-resize' },
  { id: 'sw', className: '-bottom-1 -left-1 w-2.5 h-2.5 rounded-full cursor-nesw-resize' },
  { id: 'se', className: '-bottom-1 -right-1 w-2.5 h-2.5 rounded-full cursor-nwse-resize' },
  { id: 'n', className: '-top-0.5 left-1/2 -translate-x-1/2 w-5 h-1.5 rounded-full cursor-ns-resize' },
  { id: 's', className: '-bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-1.5 rounded-full cursor-ns-resize' },
  { id: 'w', className: 'top-1/2 -left-0.5 -translate-y-1/2 w-1.5 h-5 rounded-full cursor-ew-resize' },
  { id: 'e', className: 'top-1/2 -right-0.5 -translate-y-1/2 w-1.5 h-5 rounded-full cursor-ew-resize' },
];

export default function ScreenCropSelector({
  crop,
  screenZone = 'custom',
  displays = [],
  selectedDisplayId = null,
  realScreenActive = false,
  screenEngineBackend = 'none',
  onChangeCrop,
  onSelectDisplay,
  onRefreshDisplays,
  onToggleCapture,
}) {
  const stageRef = useRef(null);
  const liveCanvasRef = useRef(null);
  const lastCustomCropRef = useRef({ x: 0.15, y: 0.15, w: 0.7, h: 0.7 });
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [aspectLock, setAspectLock] = useState('free');

  const activeDisplay = useMemo(
    () => displays.find((d) => d.id === selectedDisplayId) || displays[0] || null,
    [displays, selectedDisplayId]
  );

  const stageAspect = useMemo(() => {
    const raw = Number(activeDisplay?.aspect);
    if (Number.isFinite(raw) && raw > 0) return clamp(raw, 1.33, 2.4);
    return 16 / 9;
  }, [activeDisplay?.aspect]);

  const effectiveCrop = useMemo(() => {
    const normalized = normalizeScreenCrop(crop);
    if (screenZone !== 'custom' && isFullScreenCrop(normalized) && ['center', 'left', 'right'].includes(screenZone)) {
      return resolveLegacyCropFallback(screenZone);
    }
    return normalized;
  }, [crop, screenZone]);

  useEffect(() => {
    if (!isFullScreenCrop(effectiveCrop)) {
      lastCustomCropRef.current = effectiveCrop;
    }
  }, [effectiveCrop]);

  const isFull = isFullScreenCrop(effectiveCrop);

  // Live preview loop throttled to ~15fps (supports WebRTC video and native DXGI/GDI RGB frames)
  useEffect(() => {
    if (!realScreenActive) return undefined;
    let rafId = 0;
    let lastDraw = 0;
    let offCanvas = null;
    let offCtx = null;
    const renderLoop = (now) => {
      if (now - lastDraw >= 66) {
        lastDraw = now;
        const canvas = liveCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
          const video = rgbSyncEngine.getScreenVideoElement?.();
          if (video && video.readyState >= 2) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          } else {
            const frame = rgbSyncEngine.getScreenFrame?.();
            if (frame && frame.data && frame.width > 0 && frame.height > 0 && typeof ImageData !== 'undefined') {
              if (!offCanvas || offCanvas.width !== frame.width || offCanvas.height !== frame.height) {
                offCanvas = document.createElement('canvas');
                offCanvas.width = frame.width;
                offCanvas.height = frame.height;
                offCtx = offCanvas.getContext('2d');
              }
              if (offCtx) {
                offCtx.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
                ctx.imageSmoothingEnabled = true;
                ctx.drawImage(offCanvas, 0, 0, canvas.width, canvas.height);
              }
            }
          }
        }
      }
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [realScreenActive]);

  const getLockedNormRatio = useCallback(() => {
    const found = SCREEN_ASPECT_RATIOS.find((item) => item.id === aspectLock);
    if (!found || !found.ratio) return null;
    return found.ratio / stageAspect;
  }, [aspectLock, stageAspect]);

  const beginDrag = useCallback(
    (e, kind, handle = null) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const stageEl = stageRef.current;
      if (!stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 4 || rect.height <= 4) return;
      e.preventDefault();
      e.stopPropagation();

      const startPtX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const startPtY = clamp((e.clientY - rect.top) / rect.height, 0, 1);

      dragRef.current = {
        kind,
        handle,
        rect,
        startPtX,
        startPtY,
        startCrop: { ...effectiveCrop },
        lockedNormRatio: getLockedNormRatio(),
      };
      setDragging(true);

      const onMove = (ev) => {
        const d = dragRef.current;
        if (!d) return;
        const curX = clamp((ev.clientX - d.rect.left) / d.rect.width, 0, 1);
        const curY = clamp((ev.clientY - d.rect.top) / d.rect.height, 0, 1);
        const dx = curX - d.startPtX;
        const dy = curY - d.startPtY;
        const sc = d.startCrop;
        const min = SCREEN_CROP_MIN_SIZE;

        if (d.kind === 'move') {
          onChangeCrop?.(
            normalizeScreenCrop({
              x: clamp(sc.x + dx, 0, Math.max(0, 1 - sc.w)),
              y: clamp(sc.y + dy, 0, Math.max(0, 1 - sc.h)),
              w: sc.w,
              h: sc.h,
            })
          );
          return;
        }

        if (d.kind === 'draw') {
          let x0 = Math.min(d.startPtX, curX);
          let y0 = Math.min(d.startPtY, curY);
          let w = Math.max(min, Math.abs(curX - d.startPtX));
          let h = Math.max(min, Math.abs(curY - d.startPtY));
          if (d.lockedNormRatio) {
            h = clamp(w / d.lockedNormRatio, min, 1);
            w = clamp(h * d.lockedNormRatio, min, 1);
          }
          if (curX < d.startPtX) x0 = Math.max(0, d.startPtX - w);
          if (curY < d.startPtY) y0 = Math.max(0, d.startPtY - h);
          onChangeCrop?.(normalizeScreenCrop({ x: x0, y: y0, w, h }));
          return;
        }

        // resize handle
        let left = sc.x;
        let right = sc.x + sc.w;
        let top = sc.y;
        let bottom = sc.y + sc.h;
        const hd = d.handle || '';

        if (hd.includes('w')) left = clamp(sc.x + dx, 0, right - min);
        if (hd.includes('e')) right = clamp(sc.x + sc.w + dx, left + min, 1);
        if (hd.includes('n')) top = clamp(sc.y + dy, 0, bottom - min);
        if (hd.includes('s')) bottom = clamp(sc.y + sc.h + dy, top + min, 1);

        let w = right - left;
        let h = bottom - top;

        if (d.lockedNormRatio && hd.length === 2) {
          const desiredH = w / d.lockedNormRatio;
          if (desiredH <= 1 && desiredH >= min) {
            h = desiredH;
            if (hd.includes('n')) {
              top = clamp(bottom - h, 0, 1 - h);
            } else {
              bottom = top + h;
              if (bottom > 1) {
                bottom = 1;
                h = bottom - top;
                w = h * d.lockedNormRatio;
                if (hd.includes('w')) left = Math.max(0, right - w);
              }
            }
          } else {
            w = clamp(h * d.lockedNormRatio, min, 1);
            if (hd.includes('w')) left = clamp(right - w, 0, 1 - w);
          }
        }

        onChangeCrop?.(normalizeScreenCrop({ x: left, y: top, w, h }));
      };

      const onUp = () => {
        dragRef.current = null;
        setDragging(false);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [effectiveCrop, getLockedNormRatio, onChangeCrop]
  );

  const widthPct = Math.round(effectiveCrop.w * 100);
  const heightPct = Math.round(effectiveCrop.h * 100);
  const offsetXPct = Math.round(effectiveCrop.x * 100);
  const offsetYPct = Math.round(effectiveCrop.y * 100);

  return (
    <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
      {/* 采集显示器选择栏 */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-medium text-[var(--text-secondary)]">采集显示器</span>
          {typeof onRefreshDisplays === 'function' && (
            <button
              type="button"
              data-testid="rgb-sync-screen-refresh-btn"
              onClick={onRefreshDisplays}
              title="刷新显示器列表与缩略图"
              className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
        </div>
        {displays.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {displays.map((disp) => {
              const active = (activeDisplay?.id || selectedDisplayId) === disp.id;
              return (
                <button
                  key={disp.id}
                  type="button"
                  onClick={() => onSelectDisplay?.(disp.id)}
                  className={`px-2 py-1 rounded-[var(--radius-pill)] text-[10px] font-medium cursor-pointer truncate max-w-[148px] transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/35'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {disp.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 全屏 / 自定义区域切换 + 实时坐标尺寸读数 */}
      <div className="flex items-center justify-between gap-2">
        <div
          data-testid="rgb-sync-screen-mode"
          className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex-1"
        >
          <button
            type="button"
            data-testid="rgb-sync-screen-mode-full"
            onClick={() => onChangeCrop?.({ x: 0, y: 0, w: 1, h: 1 })}
            className={`h-6 rounded-[calc(var(--radius-control)-2px)] text-[10.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              isFull
                ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            <span>全屏采样</span>
          </button>
          <button
            type="button"
            data-testid="rgb-sync-screen-mode-custom"
            onClick={() => {
              if (isFull) {
                const fallback = isFullScreenCrop(lastCustomCropRef.current)
                  ? { x: 0.15, y: 0.15, w: 0.7, h: 0.7 }
                  : lastCustomCropRef.current;
                onChangeCrop?.(fallback);
              }
            }}
            className={`h-6 rounded-[calc(var(--radius-control)-2px)] text-[10.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              !isFull
                ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Crop className="w-3 h-3" />
            <span>自定义区域</span>
          </button>
        </div>
        <span
          data-testid="rgb-sync-screen-crop-readout"
          title={`偏移 (${offsetXPct}%, ${offsetYPct}%)`}
          className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0"
        >
          {widthPct}% × {heightPct}%
        </span>
      </div>

      {/* 可视化显示器框选预览舞台 */}
      <div className="flex flex-col items-center">
        <div className="w-full rounded-[10px] border border-[var(--border-hairline)] bg-[#090D16] p-1.5 shadow-sm">
          <div
            ref={stageRef}
            data-testid="rgb-sync-screen-crop-stage"
            onPointerDown={(e) => beginDrag(e, 'draw')}
            onDoubleClick={() => onChangeCrop?.({ x: 0, y: 0, w: 1, h: 1 })}
            style={{ aspectRatio: `${stageAspect} / 1` }}
            className="relative w-full overflow-hidden rounded-[6px] select-none touch-none cursor-crosshair bg-[#0F172A]"
          >
            {/* 画面底图：实时流 > 静态缩略图 > 优雅暗色模拟屏 */}
            {realScreenActive ? (
              <canvas
                ref={liveCanvasRef}
                width={320}
                height={180}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
            ) : activeDisplay?.thumbnailUrl ? (
              <img
                src={activeDisplay.thumbnailUrl}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 28% 35%, rgba(14,165,233,0.42), transparent 55%), radial-gradient(circle at 75% 60%, rgba(168,85,247,0.38), transparent 55%), linear-gradient(135deg, #0B1220 0%, #111A2E 100%)',
                }}
              >
                <div className="absolute inset-0 opacity-20 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border-[0.5px] border-white/25" />
                  ))}
                </div>
                <div className="absolute left-0 right-0 bottom-0 h-2.5 bg-black/45 border-t border-white/10" />
              </div>
            )}

            {realScreenActive && screenEngineBackend && screenEngineBackend !== 'none' && (
              <span
                data-testid="rgb-sync-screen-backend-badge"
                className="pointer-events-none absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/65 backdrop-blur-sm border border-white/15 text-[9px] font-medium text-emerald-300 z-10"
              >
                {screenEngineBackend === 'native-dxgi'
                  ? '原生 DXGI'
                  : screenEngineBackend === 'native-gdi'
                    ? '原生 GDI'
                    : 'WebRTC'}
              </span>
            )}

            {/* 可拖拽 / 8 向缩放采样选框 */}
            <div
              data-testid="rgb-sync-screen-crop-box"
              onPointerDown={(e) => beginDrag(e, 'move')}
              style={{
                left: `${effectiveCrop.x * 100}%`,
                top: `${effectiveCrop.y * 100}%`,
                width: `${effectiveCrop.w * 100}%`,
                height: `${effectiveCrop.h * 100}%`,
                boxShadow: isFull
                  ? 'inset 0 0 0 1px rgba(255,255,255,0.22)'
                  : '0 0 0 9999px rgba(0, 0, 0, 0.56)',
              }}
              className="absolute border-[1.5px] border-[var(--accent-color)] rounded-[3px] cursor-move"
            >
              {(dragging || !isFull) && (
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-45">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border-[0.5px] border-white/35" />
                  ))}
                </div>
              )}

              {!isFull && (
                <span className="absolute top-1 left-1 px-1 py-0.5 rounded-[3px] bg-black/65 text-[9px] font-mono tabular-nums text-white/90 pointer-events-none leading-none">
                  {widthPct}×{heightPct}%
                </span>
              )}

              {/* 8 方向缩放手柄 */}
              {HANDLES.map((h) => (
                <div
                  key={h.id}
                  onPointerDown={(e) => beginDrag(e, 'resize', h.id)}
                  className={`absolute bg-[var(--accent-color)] border border-white/90 shadow-sm ${h.className}`}
                />
              ))}
            </div>
          </div>
        </div>
        {/* 显示器支架底座剪影 */}
        <div className="w-8 h-1.5 bg-[var(--border-hairline)] rounded-b-[2px] opacity-80" />
        <div className="w-14 h-1 bg-[var(--border-hairline)] rounded-full opacity-65" />
      </div>

      {/* 常用采样区域预设 */}
      <div data-testid="rgb-sync-screen-crop-presets" className="flex flex-wrap gap-1">
        {SCREEN_CROP_PRESETS.map((preset) => {
          const active = cropMatches(effectiveCrop, preset.crop);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeCrop?.(preset.crop)}
              className={`px-2 py-1 rounded-[var(--radius-pill)] text-[10px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                  : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* 画幅比例锁定 */}
      <div data-testid="rgb-sync-screen-aspect-lock" className="space-y-1">
        <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
          <span>画幅比例</span>
          <span className="font-mono">拖动框选 / 双击全屏</span>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {SCREEN_ASPECT_RATIOS.map((opt) => {
            const active = aspectLock === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAspectLock(opt.id);
                  if (opt.ratio) {
                    onChangeCrop?.(fitCenteredAspectCrop(opt.ratio, stageAspect));
                  }
                }}
                className={`h-6 rounded-[var(--radius-control)] text-[10px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/40'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 开启 / 停止实时屏采 */}
      <button
        type="button"
        onClick={onToggleCapture}
        className={`w-full h-8 rounded-[var(--radius-control)] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
          realScreenActive
            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500'
            : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)]'
        }`}
      >
        <Monitor className="w-3.5 h-3.5" />
        <span>{realScreenActive ? '停止实时屏采' : '开启实时屏幕取样'}</span>
      </button>
    </div>
  );
}
