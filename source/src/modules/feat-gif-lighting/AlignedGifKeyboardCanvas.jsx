import React, { useEffect, useRef, useState } from 'react';
import { rgbToHex } from './layoutGeometry.js';

/**
 * 与真实物理键盘配列 1:1 对齐的 GIF 帧预览与逐键绘制画布
 * - 1U 按键严格保持 1:1 正方形比例
 * - 空格 (6.25U)、Enter (2.25U)、Shift、方向键与间距与真实键盘严格对齐
 * - 支持左键点按/拖拽上色、右键快速擦除、吸管取色
 */
function formatCompactKeyLabel(label, unitPx) {
  const text = String(label || '').trim();
  if (!text || unitPx >= 36) return text;
  const map = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Left: '←',
    Right: '→',
    Up: '↑',
    Down: '↓',
    Space: 'Spc',
    Backspace: 'BS',
    Bksp: 'BS',
    Enter: 'Ent',
    LShift: 'LS',
    RShift: 'RS',
    LSft: 'LS',
    RSft: 'RS',
    LCtrl: 'LC',
    RCtrl: 'RC',
    LCtl: 'LC',
    RCtl: 'RC',
    LAlt: 'LA',
    RAlt: 'RA',
    LGui: 'LG',
    RGui: 'RG',
    CapsLock: 'Cap',
    Caps: 'Cap',
    Home: unitPx < 28 ? 'Hm' : 'Home',
    PgUp: unitPx < 28 ? 'PU' : 'PgUp',
    PgDn: unitPx < 28 ? 'PD' : 'PgDn',
    End: unitPx < 28 ? 'En' : 'End',
    Delete: 'Del',
    Insert: 'Ins',
    'MO(1)': unitPx < 28 ? 'M1' : 'MO1',
  };
  return map[text] || text;
}

export default function AlignedGifKeyboardCanvas({
  layout,
  frameRgb,
  tool = 'paint',
  interactive = true,
  showLabels = true,
  maxUnitPx = 46,
  minUnitPx = 14,
  onPaintKey = null,
  onEraseKey = null,
  onPickColor = null,
  className = '',
  testId = 'gif-aligned-keyboard-canvas',
}) {
  const wrapRef = useRef(null);
  const [unitPx, setUnitPx] = useState(26);
  const isPointerDownRef = useRef(false);
  const pointerButtonRef = useRef(0);
  const lastPaintedIdxRef = useRef(-1);

  const totalW = Math.max(1, Number(layout?.width) || 15);
  const totalH = Math.max(1, Number(layout?.height) || 5);
  const keys = Array.isArray(layout?.keys) ? layout.keys : [];

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;

    const recalc = () => {
      const w = el.clientWidth || el.getBoundingClientRect().width;
      const h = el.clientHeight || el.getBoundingClientRect().height;
      if (w <= 0 || h <= 0) return;
      const availW = Math.max(120, w - 16);
      const availH = Math.max(68, h - 16);
      const fit = Math.min(availW / totalW, availH / totalH);
      setUnitPx(Math.max(minUnitPx, Math.min(maxUnitPx, Math.floor(fit * 10) / 10)));
    };

    recalc();
    const rafId = requestAnimationFrame(recalc);
    const tId = setTimeout(recalc, 180);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(recalc);
      ro.observe(el);
      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(tId);
        ro.disconnect();
      };
    }
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(tId);
    };
  }, [totalW, totalH, maxUnitPx, minUnitPx]);

  useEffect(() => {
    const handleGlobalUp = () => {
      isPointerDownRef.current = false;
      lastPaintedIdxRef.current = -1;
    };
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
    };
  }, []);

  const applyToolAt = (keyIdx, isRightButton) => {
    if (!interactive) return;
    if (isRightButton || tool === 'erase') {
      if (typeof onEraseKey === 'function') onEraseKey(keyIdx);
      return;
    }
    if (tool === 'eyedropper') {
      if (typeof onPickColor === 'function' && frameRgb instanceof Uint8Array) {
        const offset = keyIdx * 3;
        const hex = rgbToHex(frameRgb[offset] || 0, frameRgb[offset + 1] || 0, frameRgb[offset + 2] || 0);
        onPickColor(hex);
      }
      return;
    }
    if (typeof onPaintKey === 'function') {
      onPaintKey(keyIdx);
    }
  };

  if (keys.length === 0) {
    return null;
  }

  const gap = unitPx >= 32 ? 3 : unitPx >= 20 ? 2 : 1.5;
  const boardW = Math.round(totalW * unitPx);
  const boardH = Math.round(totalH * unitPx);
  const radius = Math.max(3, Math.min(8, Math.round(unitPx * 0.18)));
  const renderLabel = showLabels && unitPx >= 18;

  return (
    <div
      ref={wrapRef}
      data-testid={testId}
      className={`w-full h-full flex-1 min-h-0 flex items-center justify-center p-1.5 overflow-hidden border border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] select-none ${className}`}
      style={{ borderRadius: 'var(--radius-control, 10px)' }}
      onContextMenu={(e) => {
        if (interactive) e.preventDefault();
      }}
    >
      <div
        className="relative shrink-0 touch-none"
        style={{ width: `${boardW}px`, height: `${boardH}px` }}
      >
        {keys.map((k, idx) => {
          const offset = idx * 3;
          const r = frameRgb instanceof Uint8Array ? frameRgb[offset] || 0 : 0;
          const g = frameRgb instanceof Uint8Array ? frameRgb[offset + 1] || 0 : 0;
          const b = frameRgb instanceof Uint8Array ? frameRgb[offset + 2] || 0 : 0;
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
          const isLit = r + g + b > 18;
          const intensity = (r + g + b) / 765;

          const leftPx = Math.round(k.x * unitPx);
          const topPx = Math.round(k.y * unitPx);
          const widthPx = Math.max(8, Math.round(Math.max(0.5, k.w) * unitPx - gap));
          const heightPx = Math.max(8, Math.round(Math.max(0.5, k.h) * unitPx - gap));
          const fontSize = Math.max(7, Math.min(11, Math.round(unitPx * 0.24)));

          return (
            <div
              key={k.id || `${k.row}-${k.col}-${idx}`}
              role={interactive ? 'button' : undefined}
              tabIndex={-1}
              data-key-index={idx}
              title={
                interactive
                  ? `${k.isSpaceSubLed ? `空格灯珠 ${k.label}` : (k.label || `K${idx + 1}`)} · RGB(${r},${g},${b}) · 左键绘制 / 右键擦除`
                  : `${k.isSpaceSubLed ? `空格灯珠 ${k.label}` : (k.label || `K${idx + 1}`)} · RGB(${r},${g},${b})`
              }
              onPointerDown={(e) => {
                if (!interactive) return;
                e.preventDefault();
                isPointerDownRef.current = true;
                pointerButtonRef.current = e.button;
                lastPaintedIdxRef.current = idx;
                applyToolAt(idx, e.button === 2);
              }}
              onPointerEnter={() => {
                if (!interactive || !isPointerDownRef.current) return;
                if (tool === 'eyedropper') return;
                if (lastPaintedIdxRef.current === idx) return;
                lastPaintedIdxRef.current = idx;
                applyToolAt(idx, pointerButtonRef.current === 2);
              }}
              className={`absolute border flex items-center justify-center overflow-hidden transition-[background-color,border-color,box-shadow] duration-75 ${
                interactive
                  ? tool === 'eyedropper'
                    ? 'cursor-crosshair'
                    : tool === 'erase'
                      ? 'cursor-cell'
                      : 'cursor-pointer hover:brightness-110'
                  : 'cursor-default'
              }`}
              style={{
                left: `${leftPx}px`,
                top: `${topPx}px`,
                width: `${widthPx}px`,
                height: `${heightPx}px`,
                borderRadius: `${radius}px`,
                backgroundColor: isLit ? `rgb(${r}, ${g}, ${b})` : 'var(--surface-card)',
                borderColor: isLit
                  ? `rgba(${r}, ${g}, ${b}, 0.85)`
                  : 'var(--border-hairline)',
                boxShadow:
                  intensity > 0.22
                    ? `0 0 ${Math.round(4 + intensity * 7)}px rgba(${r}, ${g}, ${b}, ${(intensity * 0.42).toFixed(2)})`
                    : 'none',
                color: isLit
                  ? luminance > 152
                    ? 'rgba(24, 24, 27, 0.9)'
                    : 'rgba(248, 250, 252, 0.94)'
                  : 'var(--text-muted)',
              }}
            >
              {renderLabel && k.label ? (
                <span
                  className="font-mono font-semibold truncate px-0 leading-none pointer-events-none"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {formatCompactKeyLabel(k.label, unitPx)}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
