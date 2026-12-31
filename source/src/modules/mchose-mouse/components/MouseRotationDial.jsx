import React, { useCallback, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';

/**
 * 实时鼠标传感器角度旋转刻度盘（对齐 M HUB 追踪与校准交互）
 * - 支持在半圆量角器弧形轨道上直接按住拖动旋转
 * - 左右两侧配备 - / + 步进微调按钮
 * - 居中鼠标俯视剪影与角度读数随值实时同步旋转
 */
export default function MouseRotationDial({
  value = 0,
  min = -30,
  max = 30,
  disabled = false,
  onChange,
  onChangeEnd,
  className = '',
}) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(min, Math.min(max, Math.round(Number(value) || 0)));

  const computeAngleFromPointer = useCallback(
    (clientX, clientY) => {
      const el = svgRef.current;
      if (!el) return clamped;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.72;
      const dx = clientX - cx;
      const dy = cy - clientY;
      // 相对正上方 0° 的偏转角（左负右正）
      const rawDeg = (Math.atan2(dx, Math.max(12, dy)) * 180) / Math.PI;
      // 轨道跨度按视觉半圆映射到 [min, max]
      const mapped = (rawDeg / 65) * Math.max(Math.abs(min), Math.abs(max));
      return Math.max(min, Math.min(max, Math.round(mapped)));
    },
    [clamped, min, max]
  );

  const handlePointerDown = (e) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    const next = computeAngleFromPointer(e.clientX, e.clientY);
    onChange?.(next, { coalesce: true });
  };

  const handlePointerMove = (e) => {
    if (!dragging || disabled) return;
    const next = computeAngleFromPointer(e.clientX, e.clientY);
    onChange?.(next, { coalesce: true });
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    setDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const next = computeAngleFromPointer(e.clientX, e.clientY);
    onChangeEnd?.(next, { flush: true });
  };

  const stepBy = (delta) => {
    if (disabled) return;
    const next = Math.max(min, Math.min(max, clamped + delta));
    onChange?.(next, { coalesce: false });
    onChangeEnd?.(next, { flush: true });
  };

  const resetZero = () => {
    if (disabled || clamped === 0) return;
    onChange?.(0, { coalesce: false });
    onChangeEnd?.(0, { flush: true });
  };

  // 将逻辑角度 [-30, 30] 映射到量角器弧面视觉角 [-65°, +65°]
  const arcSpan = Math.max(Math.abs(min), Math.abs(max)) || 30;
  const visualDeg = (clamped / arcSpan) * 65;

  const cx = 130;
  const cy = 112;
  const trackR = 82;

  const polar = (r, degFromTop) => {
    const rad = ((degFromTop - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const arcStart = polar(trackR, -65);
  const arcEnd = polar(trackR, 65);
  const activeStart = polar(trackR, Math.min(0, visualDeg));
  const activeEnd = polar(trackR, Math.max(0, visualDeg));
  const thumb = polar(trackR, visualDeg);

  const majorMarks = [-30, -15, 0, 15, 30];
  const minorTicks = [];
  for (let a = min; a <= max; a += 3) {
    const isMajor = a % 15 === 0;
    const vDeg = (a / arcSpan) * 65;
    const p1 = polar(isMajor ? trackR - 11 : trackR - 6, vDeg);
    const p2 = polar(isMajor ? trackR + 3 : trackR + 1, vDeg);
    minorTicks.push({ a, isMajor, p1, p2 });
  }

  return (
    <div
      data-testid="mouse-rotation-dial"
      data-rotation-angle={clamped}
      className={`flex flex-col items-center gap-2 select-none ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}
    >
      <div className="w-full flex items-center justify-center gap-2">
        <button
          type="button"
          data-testid="mouse-rotation-dec"
          disabled={disabled || clamped <= min}
          onClick={() => stepBy(-1)}
          aria-label="减少旋转角度"
          className="af-press w-8 h-8 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <svg
          ref={svgRef}
          viewBox="0 0 260 156"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="传感器旋转角度"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clamped}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={resetZero}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              stepBy(-1);
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              stepBy(1);
            } else if (e.key === 'Home' || e.key === '0') {
              e.preventDefault();
              resetZero();
            }
          }}
          className="w-full max-w-[260px] h-auto cursor-grab active:cursor-grabbing outline-none touch-none"
        >
          {/* 量角器底弧宽轨 */}
          <path
            d={`M ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${trackR} ${trackR} 0 0 1 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`}
            fill="none"
            stroke="var(--surface-elevated, #e2e8f0)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* 0° 到当前角度的高亮扇弧 */}
          {clamped !== 0 && (
            <path
              d={`M ${activeStart.x.toFixed(1)} ${activeStart.y.toFixed(1)} A ${trackR} ${trackR} 0 0 1 ${activeEnd.x.toFixed(1)} ${activeEnd.y.toFixed(1)}`}
              fill="none"
              stroke="var(--accent-color, #2563EB)"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.9"
            />
          )}

          {/* 刻度线 */}
          {minorTicks.map((t) => (
            <line
              key={t.a}
              x1={t.p1.x.toFixed(1)}
              y1={t.p1.y.toFixed(1)}
              x2={t.p2.x.toFixed(1)}
              y2={t.p2.y.toFixed(1)}
              stroke={t.a === 0 ? 'var(--text-primary, #0f172a)' : 'var(--text-muted, #94a3b8)'}
              strokeWidth={t.isMajor ? 1.5 : 0.9}
              opacity={t.isMajor ? 0.72 : 0.42}
            />
          ))}

          {/* 刻度文字 */}
          {majorMarks.map((mark) => {
            const vDeg = (mark / arcSpan) * 65;
            const pt = polar(trackR + 19, vDeg);
            return (
              <text
                key={mark}
                x={pt.x.toFixed(1)}
                y={pt.y.toFixed(1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10"
                fontFamily="var(--font-mono, monospace)"
                fontWeight={mark === 0 ? '700' : '500'}
                fill={mark === 0 ? 'var(--text-primary, #0f172a)' : 'var(--text-muted, #64748b)'}
              >
                {mark > 0 ? `+${mark}°` : `${mark}°`}
              </text>
            );
          })}

          {/* 轨道拖拽指示点 */}
          <circle
            cx={thumb.x.toFixed(1)}
            cy={thumb.y.toFixed(1)}
            r={dragging ? 7 : 5.5}
            fill="var(--text-primary, #0f172a)"
            stroke="var(--surface-card, #f8fafc)"
            strokeWidth="2"
          />

          {/* 居中随角度实时旋转的极简鼠标俯视剪影 */}
          <g
            transform={`rotate(${clamped} ${cx} ${cy - 4})`}
            style={{ transition: dragging ? 'none' : 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          >
            <rect
              x={cx - 21}
              y={cy - 40}
              width="42"
              height="70"
              rx="20"
              fill="var(--text-muted, #94a3b8)"
              fillOpacity="0.46"
              stroke="var(--text-secondary, #475569)"
              strokeWidth="1.2"
            />
            <line
              x1={cx - 20}
              y1={cy - 12}
              x2={cx + 20}
              y2={cy - 12}
              stroke="var(--surface-card, #f8fafc)"
              strokeWidth="1"
              opacity="0.7"
            />
            <line
              x1={cx}
              y1={cy - 40}
              x2={cx}
              y2={cy - 12}
              stroke="var(--surface-card, #f8fafc)"
              strokeWidth="1"
              opacity="0.7"
            />
            <rect
              x={cx - 3.5}
              y={cy - 31}
              width="7"
              height="13"
              rx="3.5"
              fill="var(--surface-card, #f8fafc)"
              opacity="0.92"
            />
            {/* 中轴虚线 */}
            <line
              x1={cx}
              y1={cy - 54}
              x2={cx}
              y2={cy - 42}
              stroke="var(--accent-color, #2563EB)"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity={clamped !== 0 ? 0.95 : 0.45}
            />
          </g>

          {/* 居中角度读数 */}
          <text
            x={cx}
            y={cy + 8}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="13.5"
            fontFamily="var(--font-mono, monospace)"
            fontWeight="700"
            fill="var(--text-primary, #0f172a)"
          >
            {clamped > 0 ? `+${clamped}°` : `${clamped}°`}
          </text>
        </svg>

        <button
          type="button"
          data-testid="mouse-rotation-inc"
          disabled={disabled || clamped >= max}
          onClick={() => stepBy(1)}
          aria-label="增加旋转角度"
          className="af-press w-8 h-8 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {clamped !== 0 && (
        <button
          type="button"
          onClick={resetZero}
          className="af-press inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>回正 0°</span>
        </button>
      )}
    </div>
  );
}
