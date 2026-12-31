import React, { useContext } from 'react';
import {
  SlidersHorizontal,
  ShieldAlert,
  CheckCircle2,
  ArrowDownToLine,
  ArrowUpToLine,
  ArrowLeft,
} from 'lucide-react';
import {
  useI18n,
  useToast,
  ThemeContext,
  InlineNumberBadge,
  Slider,
  Switch,
  HairlineDivider,
} from './LocalHostBridge.jsx';

const PRESET_VALUES = [0.0, 0.1, 0.2, 0.4];

export default function MchoseDeadzoneTab({
  selectedIndices = [],
  topDeadzone = 0.1,
  bottomDeadzone = 0.1,
  isBusy = false,
  onApplyDeadzone,
  onBackTrigger,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const safeTop = Math.max(0, Math.min(1.0, Number(topDeadzone) || 0));
  const safeBottom = Math.max(0, Math.min(1.0, Number(bottomDeadzone) || 0));
  const isZeroDeadzone = safeTop < 0.005 && safeBottom < 0.005;
  const hasSelection = selectedIndices.length > 0;

  const updateDeadzone = (nextTop, nextBottom, opts = {}) => {
    if (!hasSelection) {
      addToast({
        message: t('mchose.selectKeysFirstTip', '请先在上方键盘选中需要配置的按键！'),
        type: 'info',
      });
      return;
    }
    const clampedTop = Number(Math.max(0, Math.min(1.0, nextTop)).toFixed(2));
    const clampedBot = Number(Math.max(0, Math.min(1.0, nextBottom)).toFixed(2));
    onApplyDeadzone?.({ topDeadzoneMm: clampedTop, bottomDeadzoneMm: clampedBot }, opts);
  };

  return (
    <div data-glass="panel" className="panel-operation panel-operation-bottom af-lg-panel flex-1">
      <div className="operation-columns">
        {/* 1. 顶部死区 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3.5 flex flex-col justify-between`}
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <ArrowDownToLine className="w-4 h-4 text-[var(--accent-color)]" />
                  {t('mchose.topDeadzone', '顶部死区')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-tight">
                  {t('mchose.topDeadzoneDesc', '按键未按下时的顶部防误触缓冲区，过滤轻微碰触')}
                </p>
              </div>
              <InlineNumberBadge
                value={safeTop}
                disabled={!hasSelection}
                onChange={(v) => updateDeadzone(v, safeBottom, { flush: true })}
                min={0}
                max={1.0}
                precision={2}
                unit="mm"
                badgeClass="text-[var(--accent-color)] bg-[var(--accent-soft)] border-[var(--accent-color)]/25"
              />
            </div>

            <div
              className={
                isLg3
                  ? 'py-1.5'
                  : 'p-3 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
              }
            >
              <Slider
                variant="hybrid"
                tone="accent"
                min={0}
                max={1.0}
                step={0.01}
                disabled={!hasSelection}
                value={safeTop}
                aria-label={t('mchose.topDeadzone', '顶部死区')}
                onChange={(val) => updateDeadzone(Number(val), safeBottom, { coalesce: true })}
                onChangeEnd={(val) => updateDeadzone(Number(val), safeBottom, { flush: true })}
              />
              <div className="flex justify-between text-[10px] font-mono text-[var(--text-disabled)] mt-1">
                <span>0.00mm</span>
                <span>0.50mm</span>
                <span>1.00mm</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {PRESET_VALUES.map((val) => {
                const active = Math.abs(safeTop - val) < 0.005;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={isBusy}
                    onClick={() => updateDeadzone(val, safeBottom)}
                    className={`af-press py-1.5 text-xs font-mono tabular-nums border rounded-[var(--radius-control-inner,8px)] cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] font-bold'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {val.toFixed(2)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
            {t('mchose.deadzoneRecommendTip', '电竞推荐：0.10mm ~ 0.15mm，兼顾灵敏与防误触')}
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

        {/* 2. 底部死区 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3.5 flex flex-col justify-between`}
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <ArrowUpToLine className="w-4 h-4 text-amber-500" />
                  {t('mchose.bottomDeadzone', '底部死区')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-tight">
                  {t('mchose.bottomDeadzoneDesc', '按键按到底部时的防断触缓冲区间，保证按住不松断')}
                </p>
              </div>
              <InlineNumberBadge
                value={safeBottom}
                disabled={!hasSelection}
                onChange={(v) => updateDeadzone(safeTop, v, { flush: true })}
                min={0}
                max={1.0}
                precision={2}
                unit="mm"
                badgeClass="text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25"
              />
            </div>

            <div
              className={
                isLg3
                  ? 'py-1.5'
                  : 'p-3 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
              }
            >
              <Slider
                variant="hybrid"
                tone="amber"
                min={0}
                max={1.0}
                step={0.01}
                disabled={!hasSelection}
                value={safeBottom}
                aria-label={t('mchose.bottomDeadzone', '底部死区')}
                onChange={(val) => updateDeadzone(safeTop, Number(val), { coalesce: true })}
                onChangeEnd={(val) => updateDeadzone(safeTop, Number(val), { flush: true })}
              />
              <div className="flex justify-between text-[10px] font-mono text-[var(--text-disabled)] mt-1">
                <span>0.00mm</span>
                <span>0.50mm</span>
                <span>1.00mm</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {PRESET_VALUES.map((val) => {
                const active = Math.abs(safeBottom - val) < 0.005;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={isBusy}
                    onClick={() => updateDeadzone(safeTop, val)}
                    className={`af-press py-1.5 text-xs font-mono tabular-nums border rounded-[var(--radius-control-inner,8px)] cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {val.toFixed(2)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
            {t('mchose.bottomDeadzoneTip', '若触底持续按住出现偶发断触，请适当调大底部死区')}
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

        {/* 3. 极限 0.00mm 死区与实时状态 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3.5 flex flex-col justify-between`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-[var(--accent-color)]" />
                {t('mchose.extremeZeroDeadzone', '极限 0.00mm 零死区')}
              </h3>
              <Switch
                size="sm"
                checked={isZeroDeadzone}
                disabled={isBusy}
                onChange={(checked) => {
                  if (checked) updateDeadzone(0.0, 0.0);
                  else updateDeadzone(0.1, 0.1);
                }}
              />
            </div>

            <div className="p-2.5 rounded-[var(--radius-control)] bg-amber-500/10 border border-amber-500/25 flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
              <span className="leading-relaxed">
                {t(
                  'mchose.zeroDeadzoneWarn',
                  '开启零死区可实现极限零延迟响应，但对轴体磁通稳定性要求极高；建议在完成全键校准后再启用。'
                )}
              </span>
            </div>

            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  {t('mchose.currentApplyScope', '当前生效按键')}
                </span>
                <span className="font-mono font-bold text-[var(--accent-color)]">
                  {t('common.keysSelected', { count: selectedIndices.length })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  {t('mchose.deadzoneStatusSummary', '死区参数摘要')}
                </span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {safeTop.toFixed(2)} / {safeBottom.toFixed(2)} mm
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              {t('mchose.realtimeWriteChip', '实时写入板载')}
            </span>
            <button
              type="button"
              onClick={() => onBackTrigger?.()}
              className="af-press text-xs font-semibold text-[var(--accent-color)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('mchose.backToTrigger', '返回触发配置')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
