import React from 'react';
import { useI18n, useTheme } from './LocalHostBridge.jsx';

export default function MchoseKeyTravelIndicator({
  travel = 0,
  maxTravel = 3.4,
  activeKeyLabel = '',
  hallValue = null,
  isCalibrated = false,
  className = '',
  calState = 'idle',
  bottomOutMm = 3.25,
}) {
  const { t } = useI18n();
  const themeCtx = useTheme();
  const isConcise = themeCtx?.performanceMode === 'concise';

  const safeMax =
    Number.isFinite(Number(maxTravel)) && Number(maxTravel) > 0 ? Number(maxTravel) : 3.4;
  const currentDepth = Math.max(0, Math.min(safeMax, Number(travel) || 0));
  const depthRatio = currentDepth / safeMax;

  const resolvedCalState = calState || (isCalibrated ? 'calibrated' : 'calibrating');
  const reachedBottom = currentDepth >= bottomOutMm - 0.04;
  const isGreen =
    resolvedCalState === 'calibrated' || (resolvedCalState === 'calibrating' && reachedBottom);
  const isIdle = resolvedCalState === 'idle';

  const majorSteps = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5];
  const stemOffsetPx = Math.round(depthRatio * 24);

  const fillBg = isGreen
    ? 'linear-gradient(180deg, #34D399 0%, #10B981 100%)'
    : isIdle
      ? 'linear-gradient(180deg, #CBD5E1 0%, #94A3B8 100%)'
      : 'linear-gradient(180deg, #38BDF8 0%, #2563EB 100%)';

  const accentStroke = isGreen ? '#10B981' : isIdle ? '#94A3B8' : '#3C61F2';

  return (
    <div
      className={`relative p-2 flex flex-col justify-between transition-colors select-none bg-[var(--surface-glass-card,var(--surface-card))] border border-[var(--border-hairline)] text-[var(--text-primary)] shadow-2xs ${className}`}
      style={{ borderRadius: 'var(--radius-card, 16px)' }}
    >
      <div className="flex items-center justify-between mb-0.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-1 h-3.5 rounded-full ${
              isGreen
                ? 'bg-emerald-500'
                : isIdle
                  ? 'bg-slate-400'
                  : 'bg-[var(--accent-color,#2563EB)]'
            }`}
          />
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">
            {t('common.actuationPoint', '触发键程')}
          </h3>
        </div>
        {activeKeyLabel && (
          <span className="text-[10.5px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25">
            {activeKeyLabel}
          </span>
        )}
      </div>

      <div className="flex items-center justify-center my-auto gap-3 pr-20">
        {/* 自包含 2D 霍尔磁轴剖面 SVG */}
        <svg
          width="80"
          height="94"
          viewBox="0 0 80 94"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* 外壳底座 */}
          <rect
            x="14"
            y="36"
            width="52"
            height="46"
            rx="8"
            fill="var(--surface-elevated)"
            stroke="var(--border-hairline)"
            strokeWidth="1.5"
          />
          {/* 弹簧示意 */}
          <path
            d={`M34 ${46 + Math.round(stemOffsetPx * 0.4)} L46 ${52 + Math.round(stemOffsetPx * 0.35)} L34 ${58 + Math.round(stemOffsetPx * 0.3)} L46 ${64 + Math.round(stemOffsetPx * 0.2)} L34 72`}
            stroke="var(--text-muted)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.6"
          />
          {/* 可移动防尘壁轴心 + 底部磁芯 */}
          <g
            style={{
              transform: `translateY(${stemOffsetPx}px)`,
              transition: isConcise ? 'none' : 'transform 75ms ease-out',
            }}
          >
            <rect
              x="24"
              y="10"
              width="32"
              height="26"
              rx="4"
              fill="var(--surface-card)"
              stroke={accentStroke}
              strokeWidth="1.5"
            />
            <rect x="37" y="14" width="6" height="16" rx="1.5" fill={accentStroke} />
            <rect x="32" y="19" width="16" height="6" rx="1.5" fill={accentStroke} />
            <rect
              x="33"
              y="36"
              width="14"
              height="10"
              rx="2"
              fill={accentStroke}
              opacity="0.88"
            />
          </g>
          {/* 底部霍尔传感器芯片 */}
          <rect
            x="30"
            y="84"
            width="20"
            height="6"
            rx="2"
            fill={accentStroke}
            opacity="0.8"
          />
        </svg>

        <div className="flex items-stretch relative shrink-0 h-[90px]">
          <div className="flex flex-col justify-between items-end pr-1 py-[1px] font-mono select-none text-[var(--text-muted)] text-[9px]">
            {majorSteps.map((val) => (
              <span key={val} className="leading-none tabular-nums font-medium">
                {val.toFixed(1)}
              </span>
            ))}
          </div>

          <div className="w-[18px] h-full rounded-full p-[3px] border relative overflow-hidden flex flex-col shadow-inner bg-[var(--surface-elevated)] border-[var(--border-hairline)]">
            <div
              className="w-full rounded-full"
              style={{
                height: `${Math.min(100, Math.max(0, depthRatio * 100))}%`,
                background: fillBg,
                transition: isConcise ? 'none' : 'height 75ms ease-out',
              }}
            />
          </div>

          <div
            style={{
              top: `${Math.min(100, Math.max(0, depthRatio * 100))}%`,
              transform: 'translateY(-50%)',
              transition: isConcise ? 'none' : 'top 75ms ease-out',
            }}
            className="absolute -right-[78px] flex items-center select-none pointer-events-none"
          >
            <div
              className={`w-1.5 h-[2px] rounded-full mr-1 ${
                isGreen ? 'bg-emerald-500' : isIdle ? 'bg-[var(--text-muted)]' : 'bg-[var(--accent-color)]'
              }`}
            />
            <div
              className={`px-1.5 py-0.5 min-w-[62px] border ${
                isGreen
                  ? 'border-emerald-400/55 bg-emerald-500/15'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
              } shadow-sm flex flex-col items-center font-mono`}
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <span
                className={`text-[11px] font-semibold tracking-tight tabular-nums leading-none ${
                  isGreen
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : currentDepth > 0
                      ? 'text-[var(--accent-color)]'
                      : 'text-[var(--text-secondary)]'
                }`}
              >
                {currentDepth.toFixed(2)}
                <span className="text-[9px] font-normal ml-0.5 text-[var(--text-muted)]">mm</span>
              </span>
              {hallValue != null && (
                <span className="text-[8.5px] text-[var(--text-muted)] font-mono leading-none mt-0.5 tabular-nums">
                  AD: {hallValue}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center shrink-0 pt-0.5">
        <span className="font-medium tracking-wide text-[10px] text-[var(--text-muted)]">
          {t('advanced.dynamicSchematicNotice', '动态示意图仅供参考')}
        </span>
      </div>
    </div>
  );
}
