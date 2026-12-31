import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Palette } from 'lucide-react';
import { Input, LiquidMenuPortal } from '../../ui-kit/index.js';
import { hexToRgb, rgbToHex } from '../../services/layoutGeometry.js';

function rgbToHsv(r, g, b) {
  const rn = Math.max(0, Math.min(255, Number(r) || 0)) / 255;
  const gn = Math.max(0, Math.min(255, Number(g) || 0)) / 255;
  const bn = Math.max(0, Math.min(255, Number(b) || 0)) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h: Math.round(h), s, v: max };
}

function hsvToRgbTuple(h, s, v) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, Number(s) || 0));
  const val = Math.max(0, Math.min(1, Number(v) || 0));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

const POPOVER_SWATCHES = [
  '#38BDF8',
  '#22D3EE',
  '#34D399',
  '#A3E635',
  '#FACC15',
  '#FB923C',
  '#F43F5E',
  '#E879F9',
  '#818CF8',
  '#F4F4F5',
];

/**
 * 点击色块展开的 2D SV + 色相条调色板浮层（复用星闪/VIA 统一边界与指针捕获规范）
 */
export default function ColorPickerPopover({
  color = '#38BDF8',
  onChange,
  compact = false,
  swatches = POPOVER_SWATCHES,
  testId = 'gif-color-picker-trigger',
}) {
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const svRef = useRef(null);
  const hueRef = useRef(null);
  const draggingSvRef = useRef(false);
  const draggingHueRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, openUpward: false });
  const [hexDraft, setHexDraft] = useState(String(color || '#38BDF8').toUpperCase());

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const popW = 264;
    const popH = 262;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < popH + 16 && rect.top > popH + 16;
    const top = openUpward ? Math.max(8, rect.top - popH - 6) : Math.min(window.innerHeight - popH - 8, rect.bottom + 6);
    const idealLeft = compact ? rect.left : rect.right - popW;
    const left = Math.max(8, Math.min(window.innerWidth - popW - 8, idealLeft));
    setMenuPos({ top: Math.round(top), left: Math.round(left), openUpward });
  }, [compact]);

  useEffect(() => {
    if (!open) return undefined;
    updateMenuPosition();
    const handlePointerDown = (ev) => {
      const target = ev.target;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (ev) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  const initialHsv = useMemo(() => {
    const [r, g, b] = hexToRgb(color);
    return rgbToHsv(r, g, b);
  }, []);

  const [hue, setHue] = useState(initialHsv.h);
  const [sat, setSat] = useState(initialHsv.s);
  const [val, setVal] = useState(initialHsv.v);

  // 外部颜色变化时同步内部 HSV（避免拖拽过程中互相抖动）
  useEffect(() => {
    if (draggingSvRef.current || draggingHueRef.current) return;
    const upper = String(color || '#38BDF8').toUpperCase();
    setHexDraft(upper);
    const [r, g, b] = hexToRgb(upper);
    const next = rgbToHsv(r, g, b);
    if (next.s > 0.02 && next.v > 0.02) {
      setHue(next.h);
    }
    setSat(next.s);
    setVal(next.v);
  }, [color]);

  const emitHsv = useCallback(
    (h, s, v) => {
      const [r, g, b] = hsvToRgbTuple(h, s, v);
      const hex = rgbToHex(r, g, b);
      setHexDraft(hex);
      if (typeof onChange === 'function') {
        onChange(hex);
      }
    },
    [onChange]
  );

  const updateSvFromEvent = useCallback(
    (ev) => {
      const el = svRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nextSat = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const nextVal = Math.max(0, Math.min(1, 1 - (ev.clientY - rect.top) / rect.height));
      setSat(nextSat);
      setVal(nextVal);
      emitHsv(hue, nextSat, nextVal);
    },
    [hue, emitHsv]
  );

  const updateHueFromEvent = useCallback(
    (ev) => {
      const el = hueRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const nextHue = Math.round(ratio * 359);
      setHue(nextHue);
      emitHsv(nextHue, sat, val);
    },
    [sat, val, emitHsv]
  );

  const commitHexDraft = useCallback(() => {
    const cleaned = hexDraft.trim().startsWith('#') ? hexDraft.trim() : `#${hexDraft.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
      const upper = cleaned.toUpperCase();
      setHexDraft(upper);
      const [r, g, b] = hexToRgb(upper);
      const next = rgbToHsv(r, g, b);
      setHue(next.h);
      setSat(next.s);
      setVal(next.v);
      if (typeof onChange === 'function') onChange(upper);
    } else {
      setHexDraft(String(color || '#38BDF8').toUpperCase());
    }
  }, [hexDraft, color, onChange]);

  const [rgbR, rgbG, rgbB] = useMemo(() => hexToRgb(color), [color]);
  const pickerX = Math.max(0, Math.min(100, sat * 100));
  const pickerY = Math.max(0, Math.min(100, (1 - val) * 100));
  const hueX = Math.max(0, Math.min(100, (hue / 359) * 100));
  const upperColor = String(color || '#38BDF8').toUpperCase();

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid={testId}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="打开调色板"
        title="点击打开 2D 调色板"
        className={`af-press inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
          compact ? 'h-6 px-1.5 text-[10.5px]' : 'h-8 px-2.5 text-xs'
        }`}
        style={{
          borderRadius: compact ? '6px' : 'var(--radius-control-inner, 8px)',
          background: open ? 'var(--accent-soft)' : 'var(--surface-card)',
          borderColor: open ? 'var(--accent-color)' : 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
      >
        <span
          className={compact ? 'w-3.5 h-3.5 rounded-full border shrink-0' : 'w-4 h-4 rounded-full border shrink-0'}
          style={{
            backgroundColor: upperColor,
            borderColor: 'var(--border-hairline)',
          }}
        />
        {!compact && <span className="font-mono font-medium">{upperColor}</span>}
        <Palette className={compact ? 'w-3 h-3 text-[var(--text-muted)]' : 'w-3.5 h-3.5 text-[var(--text-muted)]'} />
      </button>

      <LiquidMenuPortal
        isOpen={open}
        anchorRef={triggerRef}
        menuRef={menuRef}
        openUpward={menuPos.openUpward}
        role="dialog"
        menuClassName="w-[264px] p-3 border border-[var(--border-hairline)] shadow-2xl"
        menuStyle={{
          position: 'fixed',
          top: `${menuPos.top}px`,
          left: `${menuPos.left}px`,
          zIndex: 9999,
          background: 'var(--surface-card)',
          borderRadius: 'var(--radius-card, 14px)',
        }}
      >
        <div
          data-testid="gif-color-picker-popover"
          className="flex flex-col gap-2.5 select-none"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
            <span>调色板</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-secondary)]">
              <span
                className="w-3.5 h-3.5 rounded-full border inline-block"
                style={{ backgroundColor: upperColor, borderColor: 'var(--border-hairline)' }}
              />
              {upperColor}
            </span>
          </div>

          {/* 2D SV 渐变选色画板（无边框 -inset-[1px] 过扫渐变 + 连续内描边，杜绝边缘断层） */}
          <div
            ref={svRef}
            role="application"
            aria-label="SV 二维调色板"
            onPointerDown={(ev) => {
              draggingSvRef.current = true;
              try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
              updateSvFromEvent(ev);
            }}
            onPointerMove={(ev) => {
              if (draggingSvRef.current) updateSvFromEvent(ev);
            }}
            onPointerUp={() => { draggingSvRef.current = false; }}
            onPointerCancel={() => { draggingSvRef.current = false; }}
            className="relative w-full h-32 rounded-[var(--radius-control,10px)] overflow-hidden cursor-crosshair isolate touch-none"
            style={{ backgroundColor: `hsl(${hue}, 100%, 50%)` }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[1px]"
              style={{
                backgroundImage:
                  'linear-gradient(to top, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%), linear-gradient(to right, rgba(255,255,255,1) 0%, rgba(255,255,255,0) 100%)',
                backgroundRepeat: 'no-repeat',
                backgroundSize: '100% 100%',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]"
            />
            <div
              className="absolute w-3.5 h-3.5 rounded-full border-2 pointer-events-none z-10 shadow-md ring-1 ring-black/30"
              style={{
                left: `clamp(7px, ${pickerX}%, calc(100% - 7px))`,
                top: `clamp(7px, ${pickerY}%, calc(100% - 7px))`,
                transform: 'translate(-50%, -50%)',
                borderColor: 'rgba(255,255,255,0.95)',
                backgroundColor: upperColor,
              }}
            />
          </div>

          {/* 彩虹色相横条 */}
          <div
            ref={hueRef}
            role="slider"
            aria-label="色相"
            aria-valuemin={0}
            aria-valuemax={359}
            aria-valuenow={hue}
            onPointerDown={(ev) => {
              draggingHueRef.current = true;
              try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
              updateHueFromEvent(ev);
            }}
            onPointerMove={(ev) => {
              if (draggingHueRef.current) updateHueFromEvent(ev);
            }}
            onPointerUp={() => { draggingHueRef.current = false; }}
            onPointerCancel={() => { draggingHueRef.current = false; }}
            className="relative w-full h-3.5 rounded-full cursor-pointer touch-none shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgb(255,0,0), rgb(255,255,0), rgb(0,255,0), rgb(0,255,255), rgb(0,0,255), rgb(255,0,255), rgb(255,0,0))',
            }}
          >
            <div
              className="absolute top-1/2 w-3.5 h-3.5 rounded-full border-2 pointer-events-none shadow ring-1 ring-black/25"
              style={{
                left: `clamp(7px, ${hueX}%, calc(100% - 7px))`,
                transform: 'translate(-50%, -50%)',
                borderColor: 'rgba(255,255,255,0.96)',
                backgroundColor: `hsl(${hue}, 100%, 50%)`,
              }}
            />
          </div>

          {/* RGB 实时数值 + HEX 输入 */}
          <div className="flex items-center gap-1.5">
            {[
              { label: 'R', value: rgbR },
              { label: 'G', value: rgbG },
              { label: 'B', value: rgbB },
            ].map((ch) => (
              <div
                key={ch.label}
                className="flex-1 flex items-center justify-between px-1.5 py-1 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[10.5px] font-mono tabular-nums"
                style={{ borderRadius: '6px' }}
              >
                <span className="text-[var(--text-muted)]">{ch.label}</span>
                <span className="text-[var(--text-primary)] font-semibold">{ch.value}</span>
              </div>
            ))}
            <div className="w-[74px] shrink-0">
              <Input
                value={hexDraft}
                onChange={(e) => setHexDraft(e.target.value)}
                onBlur={commitHexDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHexDraft();
                }}
                aria-label="HEX 色值"
                className="!py-1 !px-1.5 !text-[10.5px] font-mono"
              />
            </div>
          </div>

          {/* 快捷色块 */}
          <div className="grid grid-cols-10 gap-1 pt-0.5">
            {swatches.slice(0, 10).map((hex) => {
              const active = upperColor === hex.toUpperCase();
              return (
                <button
                  key={hex}
                  type="button"
                  aria-label={`快捷色 ${hex}`}
                  onClick={() => {
                    const upper = hex.toUpperCase();
                    setHexDraft(upper);
                    const [r, g, b] = hexToRgb(upper);
                    const next = rgbToHsv(r, g, b);
                    setHue(next.h);
                    setSat(next.s);
                    setVal(next.v);
                    if (typeof onChange === 'function') onChange(upper);
                  }}
                  className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                    active ? 'scale-110 ring-2 ring-[var(--accent-color)]/60 border-[var(--text-primary)]' : 'border-[var(--border-hairline)]'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
          </div>
        </div>
      </LiquidMenuPortal>
    </>
  );
}
