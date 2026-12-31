import React, { useEffect, useRef, useState } from 'react';
import { qmkHsvToRgb } from '../protocol/ViaProtocol.js';

function computeKeyTint(keyItem, layoutWidth, layoutHeight, rgbPreview) {
  if (!rgbPreview) return null;
  const { effect = 1, hue = 140, sat = 255, brightness = 180 } = rgbPreview;
  if (effect === 0 || brightness <= 2) {
    return null;
  }
  const nx = (keyItem.x + keyItem.w / 2) / Math.max(1, layoutWidth);
  const ny = (keyItem.y + keyItem.h / 2) / Math.max(1, layoutHeight);

  let effHue = hue;
  let effSat = sat;
  let effVal = Math.max(70, brightness);

  if (effect >= 10 && effect <= 15) {
    effHue = (hue + Math.round(nx * 255)) % 256;
    effSat = Math.max(180, sat);
  } else if (effect === 3) {
    effHue = (hue + Math.round(ny * 85)) % 256;
  } else if (effect === 4) {
    effHue = (hue + Math.round(nx * 85)) % 256;
  } else if (effect === 6 || effect === 7) {
    const wave = 0.55 + 0.45 * Math.sin(nx * Math.PI * 2);
    effVal = Math.max(45, Math.round(effVal * wave));
  } else if (effect === 8 || effect === 9) {
    const dx = nx - 0.5;
    const dy = ny - 0.5;
    const angle = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
    effHue = (hue + Math.round(angle * 255)) % 256;
  } else if (effect === 2) {
    effHue = keyItem.w > 1.1 ? (hue + 48) % 256 : hue;
  }

  const { r, g, b } = qmkHsvToRgb(effHue, effSat, effVal);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  const alpha = Math.max(0.28, Math.min(0.88, (brightness / 255) * 0.82));
  return {
    bg: `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`,
    border: `rgba(${r}, ${g}, ${b}, ${Math.min(1, alpha + 0.18).toFixed(3)})`,
    glow: `0 0 12px rgba(${r}, ${g}, ${b}, ${(alpha * 0.45).toFixed(3)})`,
    text: luminance > 158 ? 'rgba(24, 24, 27, 0.92)' : 'rgba(248, 250, 252, 0.95)',
  };
}

function getKeyTopMicroBadge(cell, isRemapMode, selectedLayer) {
  if (!isRemapMode) return null;
  const kc = Number(cell?.keycode) & 0xffff;
  if (kc === 0) return { text: '空键', kind: 'muted' };
  if (kc === 1) return { text: '穿透', kind: 'muted' };
  if (kc >= 0x5220 && kc <= 0x527f) return { text: '切层', kind: 'accent' };
  if (kc >= 0x4000 && kc <= 0x4fff) return { text: 'LT', kind: 'accent' };
  if (kc >= 0x5700 && kc <= 0x571f) return { text: 'TD', kind: 'accent' };
  if (kc >= 0x7700 && kc <= 0x771f) return { text: '宏', kind: 'accent' };
  if (selectedLayer === 0) return { text: '原键', kind: 'subtle' };
  return null;
}

/**
 * 星闪同款自适应物理配列键盘舞台画布（1U 严格 1:1）
 * 统一承载改键（remap）、RGB 实时预览（rgb）与开关矩阵测试（matrix_test）三态。
 */
export default function PhysicalKeyboardCanvas({
  physicalLayout,
  matrixData,
  selectedCell = null,
  selectedLayer = 0,
  onSelectCell = null,
  onResetCell = null,
  rgbPreview = null,
  perKeyRgbFrame = null,
  activeKeySet = null,
  testedKeySet = null,
  mode = null,
  compact = false,
  className = '',
}) {
  const wrapRef = useRef(null);
  const [unitPx, setUnitPx] = useState(compact ? 38 : 48);

  const resolvedMode = mode || (rgbPreview ? 'rgb' : activeKeySet || testedKeySet ? 'matrix_test' : 'remap');
  const isRgbMode = resolvedMode === 'rgb' || Boolean(rgbPreview);
  const isRemapMode = resolvedMode === 'remap';

  const totalW = Math.max(1, Number(physicalLayout?.width) || 1);
  const totalH = Math.max(1, Number(physicalLayout?.height) || 1);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;

    const recalc = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const availW = Math.max(240, rect.width - 18);
      const availH = Math.max(110, rect.height - 18);
      const fit = Math.min(availW / totalW, availH / totalH);
      const next = Math.max(24, Math.min(compact ? 46 : 56, Math.floor(fit)));
      setUnitPx(next);
    };

    recalc();
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(recalc);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [totalW, totalH, compact]);

  if (!physicalLayout || !Array.isArray(physicalLayout.keys) || physicalLayout.keys.length === 0) {
    return null;
  }

  const gap = unitPx >= 42 ? 4 : 3;
  const boardW = Math.round(totalW * unitPx);
  const boardH = Math.round(totalH * unitPx);

  return (
    <div
      ref={wrapRef}
      data-testid={isRgbMode ? 'via-rgb-preview-canvas' : 'via-physical-keyboard-canvas'}
      className={`w-full h-full flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden ${
        isRgbMode
          ? 'panel-keyboard--dark rounded-[var(--radius-control,10px)]'
          : 'af-lg-inset rounded-[var(--radius-control,10px)] transition-[background-color,border-color] duration-150'
      } ${className}`}
    >
      <div
        className="relative shrink-0 select-none"
        style={{ width: `${boardW}px`, height: `${boardH}px` }}
      >
        {physicalLayout.keys.map((k, idx) => {
          const cell = matrixData?.[k.row]?.[k.col] || {
            row: k.row,
            col: k.col,
            keycode: 0,
            label: 'NO',
          };
          const isSelected =
            isRemapMode &&
            selectedCell &&
            selectedCell.row === k.row &&
            selectedCell.col === k.col;
          const posKey = `${k.row},${k.col}`;
          const isPressed = Boolean(activeKeySet && activeKeySet.has(posKey));
          const isTested = Boolean(!isPressed && testedKeySet && testedKeySet.has(posKey));
          let tint = null;
          if (isRgbMode && perKeyRgbFrame instanceof Uint8Array && idx * 3 + 2 < perKeyRgbFrame.length) {
            const rr = perKeyRgbFrame[idx * 3] || 0;
            const gg = perKeyRgbFrame[idx * 3 + 1] || 0;
            const bb = perKeyRgbFrame[idx * 3 + 2] || 0;
            const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb;
            const lit = rr + gg + bb > 18;
            if (lit) {
              tint = {
                bg: `rgb(${rr}, ${gg}, ${bb})`,
                border: `rgba(${rr}, ${gg}, ${bb}, 0.9)`,
                glow: `0 0 12px rgba(${rr}, ${gg}, ${bb}, ${(((rr + gg + bb) / 765) * 0.45).toFixed(2)})`,
                text: lum > 152 ? 'rgba(24, 24, 27, 0.92)' : 'rgba(248, 250, 252, 0.95)',
              };
            }
          } else if (isRgbMode) {
            tint = computeKeyTint(k, totalW, totalH, rgbPreview);
          }
          const badge = getKeyTopMicroBadge(cell, isRemapMode, selectedLayer);
          const hexCode = `0x${(cell.keycode || 0).toString(16).toUpperCase().padStart(4, '0')}`;

          const leftPx = Math.round(k.x * unitPx);
          const topPx = Math.round(k.y * unitPx);
          const widthPx = Math.max(18, Math.round(Math.max(0.5, k.w) * unitPx - gap));
          const heightPx = Math.max(18, Math.round(Math.max(0.5, k.h) * unitPx - gap));

          const labelLen = String(cell.label || '').length;
          const mainFontSize =
            labelLen > 5
              ? Math.max(8, Math.min(10, Math.round(unitPx * 0.19)))
              : labelLen > 3
                ? Math.max(9, Math.min(11, Math.round(unitPx * 0.21)))
                : Math.max(10.5, Math.min(13.5, Math.round(unitPx * 0.26)));

          return (
            <button
              key={`${k.row}-${k.col}-${idx}`}
              type="button"
              disabled={isRgbMode && !onSelectCell}
              onClick={() => {
                if (typeof onSelectCell === 'function') onSelectCell(cell);
              }}
              onContextMenu={(e) => {
                if (typeof onResetCell === 'function') {
                  e.preventDefault();
                  onResetCell(cell);
                }
              }}
              title={`[${k.row},${k.col}] ${cell.label} (${hexCode})${onResetCell ? ' · 右键设为穿透' : ''}`}
              className={`absolute border flex flex-col items-center justify-center p-0.5 leading-none overflow-hidden transition-[background-color,border-color,color,box-shadow,transform] duration-100 select-none ${
                onSelectCell ? 'cursor-pointer' : 'cursor-default'
              } ${isPressed ? 'scale-[0.94] z-20' : ''} ${
                isSelected ? 'z-10' : ''
              } ${
                isTested
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : ''
              }`}
              style={{
                left: `${leftPx}px`,
                top: `${topPx}px`,
                width: `${widthPx}px`,
                height: `${heightPx}px`,
                borderRadius: 'var(--radius-keycap, 8px)',
                background: isPressed
                  ? 'var(--accent-color)'
                  : isTested
                    ? undefined
                    : isSelected
                      ? 'var(--accent-soft)'
                      : tint
                        ? tint.bg
                        : isRgbMode
                          ? 'var(--surface-card)'
                          : 'var(--surface-card)',
                borderColor: isPressed
                  ? 'var(--accent-color)'
                  : isTested
                    ? undefined
                    : isSelected
                      ? 'var(--accent-color)'
                      : tint
                        ? tint.border
                        : isRgbMode
                          ? 'var(--border-hairline)'
                          : 'var(--border-hairline)',
                boxShadow: isPressed
                  ? '0 0 0 2px var(--accent-soft)'
                  : isSelected
                    ? '0 0 0 1.5px var(--accent-color)'
                    : tint
                      ? tint.glow
                      : isRgbMode
                        ? 'none'
                        : '0 1px 0 var(--border-hairline)',
                color: isPressed
                  ? 'var(--accent-text)'
                  : isTested
                    ? undefined
                    : isSelected
                      ? 'var(--accent-color)'
                      : tint
                        ? tint.text
                        : isRgbMode
                          ? 'var(--text-muted)'
                          : 'var(--text-primary)',
              }}
            >
              {badge && unitPx >= 36 && (
                <span
                  className="font-sans leading-none mb-0.5 truncate max-w-full"
                  style={{
                    fontSize: '8.5px',
                    fontWeight: badge.kind === 'accent' ? 700 : 500,
                    color:
                      badge.kind === 'accent'
                        ? 'var(--accent-color)'
                        : isSelected
                          ? 'var(--accent-color)'
                          : 'var(--text-muted)',
                  }}
                >
                  {badge.text}
                </span>
              )}
              <span
                className="font-mono font-semibold tracking-tight truncate max-w-full px-0.5"
                style={{ fontSize: `${mainFontSize}px` }}
              >
                {cell.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
