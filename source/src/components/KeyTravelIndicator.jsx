import React, { useContext } from 'react';
import MagneticSwitchVisualizer, { BOXY_GEOM } from './MagneticSwitchVisualizer.jsx';
import ThemeContext from '../theme/ThemeContext.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';

export default function KeyTravelIndicator({
  travel = 0,
  maxTravel = 3.5,
  activeKeyLabel = '',
  hallValue = null,
  isCalibrated = false,
  isDark,
  className = '',
  showExtraMetrics = true,
  compact = false,
  calState,
  styleId,
  showGrid,
  showHall,
  bottomOutMm = BOXY_GEOM.CALIBRATE_BOTTOM_MM,
}) {
  const themeCtx = useContext(ThemeContext);
  const { t } = useI18n();

  const resolvedDark =
    isDark !== undefined
      ? Boolean(isDark)
      : themeCtx?.resolvedColorMode === 'dark' ||
        (typeof document !== 'undefined' &&
          document.documentElement?.getAttribute('data-theme') === 'dark');

  const isConcise =
    themeCtx?.performanceMode === 'concise' ||
    (typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-performance-mode') === 'concise');

  const safeMax = Number.isFinite(Number(maxTravel)) && Number(maxTravel) > 0 ? Number(maxTravel) : 3.5;
  const currentDepth = Math.max(0, Math.min(safeMax, Number(travel) || 0));
  const depthRatio = currentDepth / safeMax;

  const resolvedCalState = calState || (isCalibrated ? 'calibrated' : 'calibrating');
  const reachedBottom = currentDepth >= bottomOutMm - 0.04;
  const isGreen =
    resolvedCalState === 'calibrated' || (resolvedCalState === 'calibrating' && reachedBottom);
  const isIdle = resolvedCalState === 'idle';

  const majorSteps = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0];
  if (safeMax > 3.2 && !majorSteps.includes(3.5)) {
    majorSteps.push(3.5);
  }
  const rulerMax = majorSteps[majorSteps.length - 1];
  const totalSubTicks = Math.round(rulerMax * 10);
  const subTicks = Array.from({ length: totalSubTicks + 1 }, (_, i) => i * 0.1);

  const isMedium = compact === 'medium';
  const isCompact = compact === true;

  const switchW = isCompact ? 72 : isMedium ? 80 : 148;
  const switchH = isCompact ? 86 : isMedium ? 94 : 176;
  const trackHClass = isCompact ? 'h-[80px]' : isMedium ? 'h-[90px]' : 'h-[164px]';
  const trackWClass = isCompact ? 'w-[16px]' : isMedium ? 'w-[18px]' : 'w-[22px]';
  const bottomOutPct = Math.min(99, Math.max(0, (bottomOutMm / safeMax) * 100));

  const fillBg = isGreen
    ? 'linear-gradient(180deg, #34D399 0%, #10B981 100%)'
    : isIdle
    ? 'linear-gradient(180deg, #CBD5E1 0%, #94A3B8 100%)'
    : 'linear-gradient(180deg, #38BDF8 0%, #2563EB 100%)';

  return (
    <div
      className={`relative ${isCompact ? 'p-2' : isMedium ? 'p-2' : 'p-4'} flex flex-col justify-between transition-colors select-none bg-[var(--surface-glass-card,var(--surface-card))] border border-[var(--border-hairline,var(--border-color))] text-[var(--text-primary)] shadow-2xs ${className}`}
      style={{ borderRadius: 'var(--radius-card, 16px)' }}
    >
      {/* 顶部标题区 */}
      <div className="flex items-center justify-between mb-0.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-1 h-3.5 rounded-full ${
              isGreen ? 'bg-emerald-500' : isIdle ? 'bg-slate-400' : 'bg-[var(--accent-color,#2563EB)]'
            }`}
          />
          <h3 className="text-xs font-semibold text-[var(--text-primary)]">
            {t('common.actuationPoint', '触发键程')}
          </h3>
        </div>

        {showExtraMetrics && activeKeyLabel && (
          <div className="flex items-center space-x-1.5">
            <span
              className="text-[11px] font-mono font-semibold px-2 py-0.5 border bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/25"
              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
            >
              {activeKeyLabel}
            </span>
            <span
              className={`text-[11px] font-mono font-semibold px-2 py-0.5 ${
                isCalibrated
                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
              }`}
              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
            >
              {isCalibrated ? t('calibration.calibStatusCalibrated', '已校准') : t('calibration.statusPending', '待校准')}
            </span>
          </div>
        )}
      </div>

      {/* 中间核心视觉联动区：四方磁轴 SVG + 右侧标尺刻度 + 圆角渐变行程条 + 读数胶囊 */}
      <div
        className={`flex items-center justify-center my-auto ${
          isCompact ? 'gap-2.5 pr-18' : isMedium ? 'gap-3 pr-20' : 'py-1 gap-5 pr-24'
        }`}
      >
        <MagneticSwitchVisualizer
          travel={currentDepth}
          maxTravel={safeMax}
          bottomOutMm={bottomOutMm}
          calState={resolvedCalState}
          styleId={styleId}
          showGrid={showGrid}
          showHall={showHall}
          width={switchW}
          height={switchH}
          isDark={resolvedDark}
        />

        <div className={`flex items-stretch relative shrink-0 ${trackHClass}`}>
          {/* 左侧刻度数值 */}
          <div
            className={`flex flex-col justify-between items-end pr-1 py-[1px] font-mono select-none text-[var(--text-muted)] ${
              isCompact ? 'text-[8px]' : isMedium ? 'text-[9px]' : 'text-[10px]'
            }`}
          >
            {majorSteps.map((val) => (
              <span key={val} className="leading-none tabular-nums font-medium">
                {val.toFixed(2)}
              </span>
            ))}
          </div>

          {/* 细密刻度标线 */}
          <div className="w-2.5 flex flex-col justify-between py-[1px] pr-1 relative select-none">
            {subTicks.map((tickVal, idx) => {
              const isMajor = Math.abs(tickVal % 0.5) < 0.01;
              return (
                <div key={idx} className="w-full flex items-center justify-end" style={{ height: '0px' }}>
                  <div
                    className={
                      isMajor
                        ? 'w-2 h-[1px] bg-[var(--text-muted)]'
                        : 'w-1 h-[1px] bg-[var(--border-hairline)]'
                    }
                  />
                </div>
              );
            })}
          </div>

          {/* 垂直圆角胶囊渐变行程条 */}
          <div
            className={`${trackWClass} h-full rounded-full p-[3px] border relative overflow-hidden flex flex-col shadow-inner bg-[var(--surface-elevated)] border-[var(--border-hairline)]`}
          >
            <div
              className="w-full rounded-full"
              style={{
                height: `${Math.min(100, Math.max(0, depthRatio * 100))}%`,
                background: fillBg,
                transition: isConcise ? 'none' : 'height 75ms ease-out',
              }}
            />
          </div>

          {/* 右侧实时数值悬浮玻璃胶囊 */}
          <div
            style={{
              top: `${Math.min(100, Math.max(0, depthRatio * 100))}%`,
              transform: 'translateY(-50%)',
              transition: isConcise ? 'none' : 'top 75ms ease-out',
            }}
            className={`absolute ${
              isCompact ? '-right-[72px]' : isMedium ? '-right-[78px]' : '-right-[96px]'
            } flex items-center select-none pointer-events-none`}
          >
            <div
              className={`w-1.5 h-[2px] rounded-full mr-1 ${
                isGreen ? 'bg-emerald-500' : isIdle ? 'bg-[var(--text-muted)]' : 'bg-[var(--accent-color)]'
              }`}
            />
            <div
              className={`${isConcise ? '' : 'af-lg-capsule'} ${
                isCompact || isMedium ? 'px-1.5 py-0.5 min-w-[62px]' : 'px-2.5 py-1 min-w-[78px]'
              } border ${
                isGreen
                  ? 'border-emerald-400/55 bg-emerald-50/80 dark:bg-emerald-950/75'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))]'
              } shadow-sm flex flex-col items-center font-mono`}
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <span
                className={`${isCompact ? 'text-[10px]' : isMedium ? 'text-[11px]' : 'text-xs'} font-semibold tracking-tight tabular-nums leading-none ${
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

      {/* 底部小字说明 */}
      <div className={`text-center shrink-0 ${isCompact || isMedium ? 'pt-0.5' : 'pt-1'}`}>
        <span className="font-medium tracking-wide text-[10px] text-[var(--text-muted)]">
          {t('advanced.dynamicSchematicNotice', '动态示意图仅供参考')}
        </span>
      </div>
    </div>
  );
}
