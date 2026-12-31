import React from 'react';
import { Slider } from '../../../ui-kit/index.js';

/**
 * 能力驱动双模 LOD 静默高度调节器 + 实时侧视抬升演示图
 * - lodMode === 'stepless'（或传入 lodRangeMm）: 渲染无极滑动条 + 0.1mm 精确步进框（对齐 ATK 高端旗舰）
 * - 默认离散档位模式: 渲染圆点单选档位按钮（对齐 M HUB 0.7mm / 1mm / 2mm）
 */
export default function MouseLodVisual({
  value = 1.0,
  lodMode = 'discrete',
  lodOptions = [0.7, 1.0, 2.0],
  lodRangeMm = null,
  disabled = false,
  onChange,
  onChangeEnd,
  className = '',
}) {
  const isStepless = lodMode === 'stepless' && Array.isArray(lodRangeMm) && lodRangeMm.length === 2;
  const minMm = isStepless ? Number(lodRangeMm[0]) : Math.min(...lodOptions);
  const maxMm = isStepless ? Number(lodRangeMm[1]) : Math.max(...lodOptions);
  const currentMm = Math.max(minMm, Math.min(maxMm, Number(value) || 1.0));

  // 归一化高度 [0, 1] -> 侧视鼠标抬升偏移 px [0, 16]
  const norm = maxMm > minMm ? (currentMm - minMm) / (maxMm - minMm) : 0.35;
  const liftPx = 5 + norm * 14;
  const baseLineY = 58;
  const mouseBottomY = baseLineY - liftPx;

  return (
    <div
      data-testid="mouse-lod-visual"
      data-lod-mode={isStepless ? 'stepless' : 'discrete'}
      data-lod-mm={currentMm.toFixed(1)}
      className={`flex items-center justify-between gap-3 ${className}`}
    >
      {/* 左侧控制区：能力驱动无极滑条或离散圆点单选 */}
      <div className="flex-1 min-w-0 space-y-2">
        {isStepless ? (
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <Slider
                value={currentMm}
                min={minMm}
                max={maxMm}
                step={0.1}
                disabled={disabled}
                onChange={(v) => onChange?.(Number(Number(v).toFixed(1)), { coalesce: true })}
                onChangeEnd={(v) => onChangeEnd?.(Number(Number(v).toFixed(1)), { flush: true })}
              />
            </div>
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] shrink-0">
              <input
                type="number"
                min={minMm}
                max={maxMm}
                step={0.1}
                disabled={disabled}
                value={currentMm.toFixed(1)}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  if (Number.isFinite(parsed)) {
                    const clamped = Math.max(minMm, Math.min(maxMm, Math.round(parsed * 10) / 10));
                    onChange?.(clamped, { flush: true });
                    onChangeEnd?.(clamped, { flush: true });
                  }
                }}
                className="w-10 bg-transparent text-right text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)] outline-none"
              />
              <span className="text-[11px] font-mono text-[var(--text-muted)]">mm</span>
            </label>
          </div>
        ) : (
          <div className="flex items-center gap-3.5 flex-wrap">
            {lodOptions.map((mm) => {
              const isAct = Math.abs(currentMm - mm) < 0.05;
              const label = Number.isInteger(mm) ? `${mm}mm` : `${mm.toFixed(1)}mm`;
              return (
                <button
                  key={mm}
                  type="button"
                  disabled={disabled}
                  data-testid={`mouse-lod-option-${mm}`}
                  aria-pressed={isAct}
                  onClick={() => {
                    onChange?.(mm, { flush: true });
                    onChangeEnd?.(mm, { flush: true });
                  }}
                  className="af-press inline-flex items-center gap-1.5 text-xs font-mono tabular-nums cursor-pointer disabled:opacity-45"
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                      isAct
                        ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--surface-card)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]'
                    }`}
                  >
                    {isAct && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                  </span>
                  <span
                    className={
                      isAct
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 右侧实时侧视鼠标抬升高度演示图 */}
      <div className="w-[106px] h-[68px] shrink-0 rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)]/60 border border-[var(--border-hairline)] flex items-center justify-center px-1.5">
        <svg
          viewBox="0 0 110 68"
          aria-hidden="true"
          className="w-full h-full"
        >
          {/* 桌面虚线基准 */}
          <line
            x1="8"
            y1={baseLineY}
            x2="102"
            y2={baseLineY}
            stroke="var(--text-muted, #94a3b8)"
            strokeWidth="1.4"
            strokeDasharray="3 2.5"
            opacity="0.7"
          />

          {/* 垂直高度标尺 I */}
          <g
            style={{
              transition: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1="55"
              y1={mouseBottomY + 1}
              x2="55"
              y2={baseLineY - 1}
              stroke="var(--accent-color, #2563EB)"
              strokeWidth="1.5"
            />
            <line
              x1="50"
              y1={mouseBottomY + 1}
              x2="60"
              y2={mouseBottomY + 1}
              stroke="var(--accent-color, #2563EB)"
              strokeWidth="1.4"
            />
            <line
              x1="50"
              y1={baseLineY - 1}
              x2="60"
              y2={baseLineY - 1}
              stroke="var(--accent-color, #2563EB)"
              strokeWidth="1.4"
            />
          </g>

          {/* 侧视鼠标轮廓（随 LOD 值实时升降） */}
          <g
            transform={`translate(0, ${-liftPx.toFixed(1)})`}
            style={{
              transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <path
              d="M 18 55 L 92 55 C 94 55 95 53 94 50 C 90 42 78 33 58 31 C 42 29.5 29 36 22 45 C 18.5 49 16 52 18 55 Z"
              fill="var(--surface-card, #f8fafc)"
              stroke="var(--text-primary, #0f172a)"
              strokeWidth="1.35"
              strokeLinejoin="round"
            />
            {/* 滚轮侧影 */}
            <rect
              x="29"
              y="34"
              width="7"
              height="4"
              rx="2"
              fill="var(--text-secondary, #475569)"
              opacity="0.7"
              transform="rotate(-18 32 36)"
            />
            {/* 按键分缝 */}
            <path
              d="M 21 47 C 32 45 43 44 50 45"
              fill="none"
              stroke="var(--text-muted, #94a3b8)"
              strokeWidth="1"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
