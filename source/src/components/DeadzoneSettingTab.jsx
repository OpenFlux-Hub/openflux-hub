import React, { useState, useEffect, useContext } from 'react';
import { Shield, Zap, CheckCircle2, Flame, AlertCircle } from 'lucide-react';
import InlineNumberBadge from './InlineNumberBadge';
import { Slider, Switch } from './ui';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import ThemeContext from '../theme/ThemeContext';
import { HairlineDivider } from './ui/LiquidGlass3Primitives';

/**
 * 死区设置子页
 */
export default function DeadzoneSettingTab({
  initialDeadzone = 0.04,
  bottomDeadzone = 0.05,
  onDeadzoneChange,
  onApplyToSelected,
  onApplyToAll,
  selectedKeysCount = 4,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';
  const [extremeZeroDeadzone, setExtremeZeroDeadzone] = useState(initialDeadzone === 0 || bottomDeadzone === 0);
  const [topDead, setTopDead] = useState(initialDeadzone);
  const [botDead, setBotDead] = useState(bottomDeadzone);

  // 严格监听父级选中按键参数变化，保证与当前所选键位双向精准绑定
  useEffect(() => {
    setTopDead(initialDeadzone);
    setBotDead(bottomDeadzone);
    if (initialDeadzone === 0 || bottomDeadzone === 0) {
      setExtremeZeroDeadzone(true);
    }
  }, [initialDeadzone, bottomDeadzone]);

  const handleTopChange = (val) => {
    const v = parseFloat(val);
    setTopDead(v);
    if (onDeadzoneChange) onDeadzoneChange({ initialDeadzone: v, bottomDeadzone: botDead });
  };

  const handleBotChange = (val) => {
    const v = parseFloat(val);
    setBotDead(v);
    if (onDeadzoneChange) onDeadzoneChange({ initialDeadzone: topDead, bottomDeadzone: v });
  };

  const handleExtremeToggle = (enabled) => {
    setExtremeZeroDeadzone(enabled);
    if (!enabled) {
      // 关闭极限零死区开关时，若当前为 0 则安全恢复至推荐值
      if (topDead < 0.01) handleTopChange(0.04);
      if (botDead < 0.01) handleBotChange(0.05);
    }
  };

  const minDeadzone = extremeZeroDeadzone ? 0.00 : 0.01;

  return (
    <div
      data-glass="panel"
      className="panel-operation panel-operation-bottom af-lg-panel af-squircle flex-1 flex flex-col justify-between"
    >
      {/* 死区与消抖核心参数调节 */}

      <div className="operation-columns flex-1 min-h-0">

        {/* 1. 初始死区（顶部释放死区） */}
        <div className="col flex flex-col justify-between">
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 mb-3">
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center min-w-0">
                <Shield className="w-3.5 h-3.5 mr-1.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                <span className="truncate">{t('deadzoneTab.initialTitle', '初始死区 (顶部死区)')}</span>
              </h3>
              <InlineNumberBadge
                value={topDead}
                onChange={handleTopChange}
                min={minDeadzone}
                max={0.50}
                precision={2}
                unit="mm"
                badgeClass={topDead === 0 ? "text-rose-500 bg-rose-500/10 border-rose-500/25" : "text-[var(--accent-color)] bg-[var(--accent-soft)] border-[var(--accent-color)]/25"}
                title={t('deadzoneTab.clickToInput', '点击输入死区数值')}
              />
            </div>

            <p className="text-xs text-[var(--text-secondary)] mb-3 leading-relaxed shrink-0">
              {t('deadzoneTab.initialDesc', '按键回弹至最高位时的无效过滤行程，避免手指搭在键帽上轻微静压导致误触。')}
            </p>

            {/* 输入调节区 */}
            <div
              {...lg3InsetProps}
              className={
                isLg3
                  ? 'flex-1 min-h-[96px] py-2 px-0.5 lg3-inset-card flex flex-col justify-center gap-2'
                  : `flex-1 min-h-[96px] p-3 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] flex flex-col justify-center gap-2 ${lg3InsetClass}`
              }
            >
              <Slider
                variant="hybrid"
                tone={topDead === 0 ? 'amber' : 'accent'}
                min={minDeadzone}
                max={0.50}
                step={0.01}
                value={topDead}
                aria-label={t('deadzoneTab.initialTitle', '初始死区 (顶部死区)')}
                onChange={(val) => handleTopChange(val)}
                onChangeEnd={(val) => {
                  addToast({
                    message: t('deadzoneTab.topDeadzoneSetToast', `顶部死区已设为 ${Number(val).toFixed(2)}mm`),
                    type: 'success',
                    duration: 1800,
                  });
                }}
              />

              <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                <span className={topDead === 0 ? "text-rose-500 font-semibold" : ""}>
                  {extremeZeroDeadzone ? '0.00mm' : '0.01mm'}
                </span>
                <span>0.50mm</span>
              </div>

              {/* 零死区警示红字 */}
              {topDead === 0 && (
                <div className="flex items-center gap-1.5 text-rose-500 text-xs font-medium mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{t('deadzoneTab.topZeroWarning', '顶部死区为 0 时容易误触，请谨慎设置')}</span>
                </div>
              )}
            </div>
          </div>

          <div>
            {isLg3 && <HairlineDivider className="mt-3 mb-2.5" />}
            <div className={`${isLg3 ? '' : 'mt-3 pt-2.5 border-t border-[var(--border-hairline)]'} flex justify-between items-center gap-2 text-xs`}>
              <span className="text-[var(--text-secondary)]">{t('deadzoneTab.quickPreset', '快捷预设')}</span>
              <div {...lg3GroupProps} className={`flex items-center gap-2 ${lg3GroupClass}`}>
                {extremeZeroDeadzone && (
                  <button
                    type="button"
                    onClick={() => handleTopChange(0.00)}
                    className="text-rose-500 font-semibold tabular-nums hover:underline shrink-0 text-xs cursor-pointer"
                  >
                    {t('deadzoneTab.extremePreset', '极限 0.00mm')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleTopChange(0.04)}
                  className="text-[var(--accent-color)] font-semibold tabular-nums hover:underline shrink-0 text-xs cursor-pointer"
                >
                  {t('deadzoneTab.recommendedPreset', { val: '0.04' })}
                </button>
              </div>
            </div>
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2 shrink-0" />}

        {/* 2. 触底死区（底部极限死区） */}
        <div className="col flex flex-col justify-between">
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 mb-3">
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center min-w-0">
                <Zap className="w-3.5 h-3.5 mr-1.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                <span className="truncate">{t('deadzoneTab.bottomTitle', '触底死区 (底部死区)')}</span>
              </h3>
              <InlineNumberBadge
                value={botDead}
                onChange={handleBotChange}
                min={minDeadzone}
                max={0.50}
                precision={2}
                unit="mm"
                badgeClass={botDead === 0 ? "text-rose-500 bg-rose-500/10 border-rose-500/25" : "text-[var(--accent-color)] bg-[var(--accent-soft)] border-[var(--accent-color)]/25"}
                title={t('deadzoneTab.clickToInput', '点击输入死区数值')}
              />
            </div>

            <p className="text-xs text-[var(--text-secondary)] mb-3 leading-relaxed shrink-0">
              {t('deadzoneTab.bottomDesc', '按键猛烈击底时的霍尔波动缓冲死区，防止由于轴芯撞底反弹引起的快速触发抖动。')}
            </p>

            <div
              {...lg3InsetProps}
              className={
                isLg3
                  ? 'flex-1 min-h-[96px] py-2 px-0.5 lg3-inset-card flex flex-col justify-center gap-2'
                  : `flex-1 min-h-[96px] p-3 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] flex flex-col justify-center gap-2 ${lg3InsetClass}`
              }
            >
              <Slider
                variant="hybrid"
                tone={botDead === 0 ? 'amber' : 'accent'}
                min={minDeadzone}
                max={0.50}
                step={0.01}
                value={botDead}
                aria-label={t('deadzoneTab.bottomTitle', '触底死区 (底部死区)')}
                onChange={(val) => handleBotChange(val)}
                onChangeEnd={(val) => {
                  addToast({
                    message: t('deadzoneTab.bottomDeadzoneSetToast', `底部死区已设为 ${Number(val).toFixed(2)}mm`),
                    type: 'success',
                    duration: 1800,
                  });
                }}
              />

              <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                <span className={botDead === 0 ? "text-rose-500 font-semibold" : ""}>
                  {extremeZeroDeadzone ? '0.00mm' : '0.01mm'}
                </span>
                <span>0.50mm</span>
              </div>

              {botDead === 0 && (
                <div className="flex items-center gap-1.5 text-rose-500 text-xs font-medium mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{t('deadzoneTab.bottomZeroWarning', '触底死区为 0 时容易断触，请谨慎设置')}</span>
                </div>
              )}
            </div>
          </div>

          <div>
            {isLg3 && <HairlineDivider className="mt-3 mb-2.5" />}
            <div className={`${isLg3 ? '' : 'mt-3 pt-2.5 border-t border-[var(--border-hairline)]'} flex justify-between items-center gap-2 text-xs`}>
              <span className="text-[var(--text-secondary)]">{t('deadzoneTab.quickPreset', '快捷预设')}</span>
              <div {...lg3GroupProps} className={`flex items-center gap-2 ${lg3GroupClass}`}>
                {extremeZeroDeadzone && (
                  <button
                    type="button"
                    onClick={() => handleBotChange(0.00)}
                    className="text-rose-500 font-semibold tabular-nums hover:underline shrink-0 text-xs cursor-pointer"
                  >
                    {t('deadzoneTab.extremePreset', '极限 0.00mm')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleBotChange(0.05)}
                  className="text-[var(--accent-color)] font-semibold tabular-nums hover:underline shrink-0 text-xs cursor-pointer"
                >
                  {t('deadzoneTab.recommendedPreset', { val: '0.05' })}
                </button>
              </div>
            </div>
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2 shrink-0" />}

        {/* 3. 极限死区模式开关 + 实时状态 */}
        <div className="col flex flex-col justify-between">
          <div className={`flex flex-col flex-1 min-h-0 ${isLg3 ? 'space-y-3' : 'space-y-2.5'}`}>
            
            {/* 极限零死区开关 */}
            <div
              {...lg3InsetProps}
              className={
                isLg3
                  ? 'py-1.5 px-0.5 lg3-inset-card'
                  : `p-2.5 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] ${lg3InsetClass}`
              }
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame className={`w-3.5 h-3.5 ${extremeZeroDeadzone ? 'text-rose-500' : 'text-amber-500'} shrink-0`} strokeWidth={1.75} />
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{t('deadzoneTab.extremeModeTitle', '极限模式 (解锁最高0死区)')}</span>
                </div>
                <Switch
                  size="sm"
                  checked={extremeZeroDeadzone}
                  onChange={handleExtremeToggle}
                />
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-tight">
                {t('deadzoneTab.extremeModeDesc', '打开后解锁最高 0.00mm 零死区选项，极致灵敏无延迟。')}
              </p>
            </div>

            {isLg3 && <HairlineDivider inset={false} />}

            {/* 运行参数状态卡 */}
            <div
              {...lg3InsetProps}
              className={
                isLg3
                  ? 'py-1.5 px-0.5 lg3-inset-card space-y-2 text-xs'
                  : `p-2.5 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] space-y-1.5 text-xs ${lg3InsetClass}`
              }
            >
              <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                <span>{t('deadzoneTab.extremeStatusLabel', '极限死区状态：')}</span>
                <strong className={extremeZeroDeadzone ? "text-rose-500 font-semibold" : "text-[var(--text-secondary)] font-medium"}>
                  {extremeZeroDeadzone ? t('deadzoneTab.unlockedZero', '已解锁最高零死区') : t('deadzoneTab.standardSafe', '标准安全死区')}
                </strong>
              </div>
              <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                <span>{t('deadzoneTab.currentRangeLabel', '当前顶 / 底死区：')}</span>
                <strong className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                  {Number(topDead).toFixed(2)} / {Number(botDead).toFixed(2)} mm
                </strong>
              </div>
            </div>
          </div>

          {/* 底部实时状态指示 */}
          <div>
            {isLg3 && <HairlineDivider className="mt-3 mb-2.5" />}
            <div className={`${isLg3 ? '' : 'mt-3 pt-2.5 border-t border-[var(--border-hairline)]'} flex items-center justify-center`}>
              <div className="w-full py-1.5 px-2 rounded-[var(--radius-subcard)] bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold text-xs flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={1.75} />
                <span>{t('deadzoneTab.syncedRealtime', '死区参数已实时同步生效')}</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
