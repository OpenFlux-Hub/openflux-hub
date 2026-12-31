import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Slider, Switch } from '../../../ui-kit/index.js';
import { useI18n } from '../ui/LocalHostBridge.jsx';

export const MCHOSE_MOUSE_DPI_COLORS = [
  '#EA5E56',
  '#0066FF',
  '#32AA70',
  '#EAB308',
  '#06B6D4',
  '#A855F7',
];

const QUICK_DPI_PRESETS = [400, 800, 1200, 1600, 3200, 6400, 16000, 26000];

export default function MouseDpiTab({
  dpiConfig,
  capabilities,
  isBusy = false,
  onChangeDpiConfig,
  onSelectActiveStage,
  onResetDpi,
}) {
  const { t } = useI18n();

  const mouseCap = capabilities?.mouse || {};
  const minDpi = mouseCap.minDpi ?? 200;
  const maxDpi = mouseCap.maxDpi ?? 42000;
  const dpiStep = mouseCap.dpiStep ?? 50;
  const maxStages = mouseCap.maxDpiStages ?? 6;
  const supportsXy = mouseCap.xyIndependentDpi !== false;

  const stages =
    Array.isArray(dpiConfig?.stages) && dpiConfig.stages.length > 0
      ? dpiConfig.stages
      : [
          { x: 400, y: 400, color: MCHOSE_MOUSE_DPI_COLORS[0] },
          { x: 800, y: 800, color: MCHOSE_MOUSE_DPI_COLORS[1] },
          { x: 1600, y: 1600, color: MCHOSE_MOUSE_DPI_COLORS[2] },
          { x: 3200, y: 3200, color: MCHOSE_MOUSE_DPI_COLORS[3] },
          { x: 6400, y: 6400, color: MCHOSE_MOUSE_DPI_COLORS[4] },
          { x: 12800, y: 12800, color: MCHOSE_MOUSE_DPI_COLORS[5] },
        ];

  const enabledCount = Math.max(
    1,
    Math.min(maxStages, Number(dpiConfig?.enabledCount ?? dpiConfig?.dpiSum ?? 4))
  );
  const activeIndex = Math.max(0, Math.min(enabledCount - 1, Number(dpiConfig?.activeIndex ?? 0)));
  const xyIndependent = Boolean(dpiConfig?.xyIndependent ?? dpiConfig?.dpiHasY);

  const clampDpi = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return minDpi;
    const snapped = Math.round(num / dpiStep) * dpiStep;
    return Math.max(minDpi, Math.min(maxDpi, snapped));
  };

  const updateStageValue = (stageIdx, axis, rawVal, opts = {}) => {
    const nextVal = clampDpi(rawVal);
    const nextStages = stages.map((st, i) => {
      if (i !== stageIdx) return st;
      if (!xyIndependent) {
        return { ...st, x: nextVal, y: nextVal };
      }
      return axis === 'y' ? { ...st, y: nextVal } : { ...st, x: nextVal };
    });
    onChangeDpiConfig?.(
      {
        ...dpiConfig,
        stages: nextStages,
        enabledCount,
        activeIndex: stageIdx,
        xyIndependent,
      },
      opts
    );
  };

  const handleToggleXy = (checked) => {
    const nextStages = checked
      ? stages.map((st) => ({ ...st, y: st.y ?? st.x }))
      : stages.map((st) => ({ ...st, y: st.x }));
    onChangeDpiConfig?.({
      ...dpiConfig,
      stages: nextStages,
      enabledCount,
      activeIndex,
      xyIndependent: checked,
    });
  };

  const handleSetStageCount = (count) => {
    const nextCount = Math.max(1, Math.min(maxStages, Number(count) || 1));
    const nextActive = Math.min(activeIndex, nextCount - 1);
    onChangeDpiConfig?.({
      ...dpiConfig,
      stages,
      enabledCount: nextCount,
      activeIndex: nextActive,
      xyIndependent,
    });
  };

  const rulerTicks = [minDpi, 1200, 2200, 3200, 4200, maxDpi];

  return (
    <div data-testid="mouse-dpi-tab" className="space-y-4 pb-2">
      {/* 顶栏总控条：档位数量 1~6 分段选择器 + X/Y 单独设置 + 恢复默认 */}
      <div className="flex items-center justify-between gap-3 flex-wrap px-1">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">档位数量</span>
            <div
              data-testid="mouse-dpi-count-selector"
              className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] gap-0.5"
            >
              {Array.from({ length: maxStages }, (_, idx) => {
                const count = idx + 1;
                const isAct = enabledCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSetStageCount(count)}
                    className={`af-press min-w-[32px] h-7 rounded-full text-xs font-mono font-semibold transition-colors cursor-pointer ${
                      isAct
                        ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm border border-[var(--border-hairline)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>

          {supportsXy && (
            <div className="flex items-center gap-2">
              <Switch
                size="sm"
                checked={xyIndependent}
                disabled={isBusy}
                onChange={handleToggleXy}
              />
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t('mouse.xyIndependent', 'X/Y 单独设置')}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => onResetDpi?.()}
          className="af-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 cursor-pointer disabled:opacity-45"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>恢复默认</span>
        </button>
      </div>

      {/* 主体：2 列宽大档位卡片（每卡内置色点 + 滑块 + 标尺 + 数值框，对齐 M HUB） */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {Array.from({ length: enabledCount }).map((_, idx) => {
          const st = stages[idx] || { x: 800, y: 800 };
          const color = st.color || MCHOSE_MOUSE_DPI_COLORS[idx % MCHOSE_MOUSE_DPI_COLORS.length];
          const isCurrent = idx === activeIndex;

          return (
            <div
              key={idx}
              data-testid={`mouse-dpi-card-${idx}`}
              data-active={isCurrent ? 'true' : 'false'}
              onClick={() => !isCurrent && onSelectActiveStage?.(idx)}
              data-glass="panel"
              className={`af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border transition-[border-color,opacity,background-color] cursor-pointer ${
                isCurrent
                  ? 'border-[var(--text-primary)]/85 bg-[var(--surface-glass-card,var(--surface-card))] shadow-sm'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] opacity-78 hover:opacity-100'
              }`}
            >
              <div className="flex items-start gap-3.5">
                {/* 左侧色点 + 档位序号 */}
                <div className="flex items-center gap-2 shrink-0 pt-2">
                  <span
                    className="w-3 h-3 rounded-full border border-[var(--border-hairline)] shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-mono tabular-nums text-[15px] font-semibold text-[var(--text-primary)] w-3 text-center">
                    {idx + 1}
                  </span>
                </div>

                {/* 中间滑块与标尺 */}
                <div className="flex-1 min-w-0 space-y-2.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-3">
                    {xyIndependent && (
                      <span className="text-[10.5px] font-mono font-semibold text-[var(--text-muted)] w-3">
                        X
                      </span>
                    )}
                    <div className="flex-1 min-w-0">
                      <Slider
                        value={st.x ?? 800}
                        min={minDpi}
                        max={maxDpi}
                        step={dpiStep}
                        onChange={(val) => updateStageValue(idx, 'x', val, { coalesce: true })}
                        onChangeEnd={(val) => updateStageValue(idx, 'x', val, { flush: true })}
                      />
                    </div>
                    <input
                      type="number"
                      min={minDpi}
                      max={maxDpi}
                      step={dpiStep}
                      value={st.x ?? 800}
                      onFocus={() => !isCurrent && onSelectActiveStage?.(idx)}
                      onChange={(e) => updateStageValue(idx, 'x', e.target.value, { flush: true })}
                      className={`w-[74px] px-2.5 py-1.5 rounded-full text-xs font-mono tabular-nums font-semibold text-center border outline-none transition-colors ${
                        isCurrent
                          ? 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)] focus:border-[var(--accent-color)]'
                          : 'bg-[var(--surface-elevated)]/70 border-transparent text-[var(--text-secondary)]'
                      }`}
                    />
                  </div>

                  {xyIndependent && (
                    <div className="flex items-center gap-3">
                      <span className="text-[10.5px] font-mono font-semibold text-[var(--text-muted)] w-3">
                        Y
                      </span>
                      <div className="flex-1 min-w-0">
                        <Slider
                          value={st.y ?? st.x ?? 800}
                          min={minDpi}
                          max={maxDpi}
                          step={dpiStep}
                          onChange={(val) => updateStageValue(idx, 'y', val, { coalesce: true })}
                          onChangeEnd={(val) => updateStageValue(idx, 'y', val, { flush: true })}
                        />
                      </div>
                      <input
                        type="number"
                        min={minDpi}
                        max={maxDpi}
                        step={dpiStep}
                        value={st.y ?? st.x ?? 800}
                        onFocus={() => !isCurrent && onSelectActiveStage?.(idx)}
                        onChange={(e) => updateStageValue(idx, 'y', e.target.value, { flush: true })}
                        className="w-[74px] px-2.5 py-1.5 rounded-full text-xs font-mono tabular-nums font-semibold text-center bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                      />
                    </div>
                  )}

                  {/* 刻度标尺 */}
                  <div className="flex items-center justify-between pr-[84px] text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                    {rulerTicks.map((tick) => (
                      <span key={tick}>{tick}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 底部电竞快捷 DPI 预设条 + 简明提示 */}
      <div className="flex items-center justify-between gap-3 flex-wrap pt-2 px-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
            当前第 {activeIndex + 1} 档快捷预设：
          </span>
          {QUICK_DPI_PRESETS.filter((p) => p >= minDpi && p <= maxDpi).map((preset) => {
            const curVal = stages[activeIndex]?.x ?? 1600;
            const isAct = curVal === preset;
            return (
              <button
                key={preset}
                type="button"
                disabled={isBusy}
                onClick={() => updateStageValue(activeIndex, 'x', preset, { flush: true })}
                className={`af-press px-2.5 py-1 rounded-full text-[11px] font-mono tabular-nums border cursor-pointer transition-colors ${
                  isAct
                    ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--surface-card)] font-semibold'
                    : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-[var(--text-muted)]">
          Tips：DPI 即鼠标的灵敏度，使用鼠标底部的 DPI 按钮可快速切换档位
        </span>
      </div>
    </div>
  );
}
