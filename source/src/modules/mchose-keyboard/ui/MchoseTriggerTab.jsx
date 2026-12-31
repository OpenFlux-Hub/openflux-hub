import React, { useState, useContext } from 'react';
import {
  Crosshair,
  Zap,
  Settings2,
  RotateCcw,
  ChevronDown,
  CheckCircle2,
  Flame,
  Activity,
} from 'lucide-react';
import {
  useI18n,
  useToast,
  ThemeContext,
  VerticalTravelSlider,
  InlineNumberBadge,
  Slider,
  Switch,
  SegmentedPill,
  HairlineDivider,
} from './LocalHostBridge.jsx';

const GT75_FALLBACK_SWITCHES = [
  { id: 0, switchType: 0, key: 'ztDefault', name: '默认选项', color: '#2962F4', maxTravel: 3.4 },
  { id: 3, switchType: 3, key: 'ztShMag', name: '山海磁轴', color: '#46ACF9', maxTravel: 3.4 },
  { id: 4, switchType: 4, key: 'ztHwTs', name: '极岳泰山磁轴', color: '#FC7373', maxTravel: 3.4 },
];

function formatStrokeVal(val, fallback = 0.4) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback.toFixed(2);
  if (Math.abs(n) > 0 && (Math.abs(n) < 0.01 || Math.round(n * 1000) % 10 !== 0)) {
    return n.toFixed(3);
  }
  return n.toFixed(2);
}

export default function MchoseTriggerTab({
  selectedIndices = [],
  currentPerf,
  switchCatalog = null,
  berserkMode = false,
  rtSeparate = false,
  liveTravelEnabled = false,
  liveTravelValue = 0,
  liveTravelMeta = null,
  isBusy = false,
  onSetPreviewMode,
  onOpenSubTab,
  onOpenCalibrationModal,
  onApplyPerfPatch,
  onToggleBerserkMode,
  onToggleRtSeparate,
  onToggleLiveTravel,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const [rtStepOption, setRtStepOption] = useState('0.01mm');

  const switches =
    Array.isArray(switchCatalog) && switchCatalog.length > 0
      ? switchCatalog
      : GT75_FALLBACK_SWITCHES;

  const apMm = Number(currentPerf?.actuationMm ?? 1.5);
  const keyMode = Number(currentPerf?.keyMode ?? 0);
  const rtEnabled = keyMode === 1 || keyMode === 2;
  const continuousRt = keyMode === 2;
  const rtPressMm = Number(currentPerf?.rtPressMm ?? (berserkMode ? 0.005 : 0.1));
  const rtReleaseMm = Number(currentPerf?.rtReleaseMm ?? rtPressMm);
  const topDeadzone = Number(currentPerf?.topDeadzoneMm ?? 0.1);
  const bottomDeadzone = Number(currentPerf?.bottomDeadzoneMm ?? 0.1);
  const switchId = Number(currentPerf?.switchType ?? 0);

  const activeSwitch =
    switches.find((sw) => Number(sw.switchType ?? sw.id ?? 0) === switchId) || switches[0];
  const maxTravel = Number(activeSwitch?.maxTravel ?? activeSwitch?.totalTravel ?? 3.4);
  const minAp = berserkMode ? 0.01 : 0.05;

  const effectiveStepStr =
    !berserkMode && (rtStepOption === '0.005mm' || rtStepOption === '0.001mm')
      ? '0.01mm'
      : rtStepOption;
  const rtStep =
    effectiveStepStr === '0.001mm'
      ? 0.001
      : effectiveStepStr === '0.005mm'
        ? 0.005
        : effectiveStepStr === '0.1mm'
          ? 0.1
          : 0.01;
  const rtMin = berserkMode ? 0.001 : 0.01;
  const rtPrecision = rtStep < 0.01 || berserkMode ? 3 : rtStep < 0.1 ? 2 : 1;

  const hasSelection = selectedIndices.length > 0;

  const requireSelection = () => {
    if (!hasSelection) {
      addToast({
        message: t('mchose.selectKeysFirstTip', '请先在上方键盘选中需要配置的按键！'),
        type: 'info',
      });
      return false;
    }
    return true;
  };

  const handleRestoreRecommended = () => {
    if (!requireSelection()) return;
    onSetPreviewMode?.('ap');
    onApplyPerfPatch?.({ actuationMm: 0.4 });
    addToast({
      message: `${t('trigger.restoreRecommended', '恢复推荐')}: 0.40 mm`,
      type: 'info',
    });
  };

  return (
    <div data-glass="panel" className="panel-operation panel-operation-bottom af-lg-panel flex-1">
      <div className="operation-columns">
        {/* 1. 设置触发行程 (AP) */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3 flex flex-col justify-between`}
          style={{ flex: '1.3 1 0', minWidth: '300px' }}
          onPointerDownCapture={() => onSetPreviewMode?.('ap')}
        >
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <div>
                <h3 className="text-[13px] font-bold text-[var(--text-primary)] flex items-center">
                  <Crosshair className="w-4 h-4 mr-1 text-[var(--accent-color)]" />
                  {t('trigger.setAp', '设置触发行程 (AP)')}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] font-medium leading-tight">
                  {t('trigger.setApDesc', '为所选按键设置物理触发点')}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold text-[var(--accent-color)] bg-[var(--accent-soft)] px-2.5 py-0.5 rounded border border-[var(--accent-color)]/20">
                {formatStrokeVal(apMm, 1.5)} mm
              </span>
            </div>

            <div
              className={
                isLg3
                  ? 'flex items-center justify-between gap-1.5 py-1.5 mb-2 shrink-0'
                  : 'flex items-center justify-between gap-1.5 px-2.5 py-1.5 mb-2 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] shrink-0'
              }
            >
              <div className="flex items-center space-x-1.5 min-w-0">
                <span className="text-xs text-[var(--text-secondary)] shrink-0 font-medium">
                  {t('trigger.selectSwitch', '选择轴体:')}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenSubTab?.('switch')}
                  className="text-xs font-bold text-[var(--text-primary)] hover:text-[var(--accent-color)] flex items-center gap-1 truncate cursor-pointer transition-colors"
                  title={t('mchose.openSwitchLibraryTip', '点击进入迈从轴体设置页')}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: activeSwitch?.color || '#2962F4' }}
                  />
                  <span className="truncate max-w-[110px]">
                    {activeSwitch?.name || '默认选项'}
                  </span>
                  <ChevronDown className="w-3 h-3 text-[var(--text-secondary)] shrink-0" />
                </button>
              </div>

              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleRestoreRecommended}
                  className="af-press text-xs px-2 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] font-medium transition-colors cursor-pointer"
                >
                  {t('trigger.restoreRecommended', '恢复推荐')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCalibrationModal?.()}
                  className="af-press text-xs px-2 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] font-medium transition-colors cursor-pointer flex items-center"
                >
                  <RotateCcw className="w-3 h-3 mr-1 text-[var(--accent-color)]" />
                  {t('trigger.calibrate', '校准')}
                </button>
              </div>
            </div>

            {isLg3 && <HairlineDivider inset={false} className="mb-2" />}

            <div
              className={
                isLg3
                  ? 'flex-1 flex flex-col justify-between px-1 pt-1 pb-1.5 overflow-visible min-h-[144px]'
                  : 'flex-1 flex flex-col justify-between px-3 pt-2 pb-2 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] overflow-visible min-h-[144px]'
              }
            >
              <div className="flex items-center justify-between mb-1 shrink-0">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t('trigger.travelRange', '行程范围')}
                </span>
                <span className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                  {minAp.toFixed(2)} ~ {maxTravel.toFixed(2)}mm
                </span>
              </div>
              <div className="flex-1 flex items-center justify-center my-auto py-1">
                <VerticalTravelSlider
                  value={Math.max(minAp, Math.min(maxTravel, apMm))}
                  max={maxTravel}
                  min={minAp}
                  step={0.01}
                  height={116}
                  showSwitchIllustration={true}
                  ariaLabel={`${activeSwitch?.name || '磁轴'} 触发行程`}
                  onChange={(v) => {
                    onSetPreviewMode?.('ap');
                    if (!hasSelection) return;
                    onApplyPerfPatch?.({ actuationMm: Number(v) }, { coalesce: true });
                  }}
                  onChangeEnd={(v) => {
                    if (!hasSelection) return;
                    onApplyPerfPatch?.({ actuationMm: Number(v) }, { flush: true });
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-2 pt-1 flex items-center justify-between text-xs font-medium shrink-0 select-none">
            {hasSelection ? (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                {t('common.keysSelected', { count: selectedIndices.length })}
              </span>
            ) : (
              <span className="text-xs text-[var(--text-secondary)] font-medium">
                {t('trigger.unselectedKeyPreviewTip', '未选按键 (选中上方键帽后立即生效)')}
              </span>
            )}
            <button
              type="button"
              onClick={handleRestoreRecommended}
              className="text-xs text-[var(--accent-color)] font-semibold hover:underline cursor-pointer"
            >
              {t('trigger.restoreRecommendedVal', { val: '0.40' })}
            </button>
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

        {/* 2. 快速触发 (RT) 动态重置 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-2.5 flex flex-col min-h-0`}
          onPointerDownCapture={() => onSetPreviewMode?.('rt')}
        >
          <div className="flex flex-col flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar pr-0.5">
            <div className="flex items-center justify-between mb-1.5 shrink-0">
              <h3 className="text-xs font-bold text-[var(--text-primary)] flex items-center">
                <Zap className="w-3.5 h-3.5 mr-1.5 text-[var(--accent-color)]" />
                {t('trigger.rtDynamicReset', '快速触发 (RT) 动态重置')}
              </h3>
              <Switch
                size="sm"
                checked={rtEnabled}
                disabled={isBusy}
                onChange={(nextEnabled) => {
                  if (!requireSelection()) return;
                  onSetPreviewMode?.('rt');
                  onApplyPerfPatch?.({
                    keyMode: nextEnabled ? (continuousRt ? 2 : 1) : 0,
                  });
                }}
              />
            </div>

            <div
              className={`flex flex-col ${isLg3 ? 'gap-2' : 'gap-1.5'} shrink-0 transition-opacity ${
                !rtEnabled ? 'opacity-50' : 'opacity-100'
              }`}
            >
              <div
                className={
                  isLg3
                    ? 'py-0.5'
                    : 'px-2.5 py-1.5 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
                }
              >
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                    {t('trigger.pressSensitivity', '按下灵敏度 (触发点)')}
                  </span>
                  <InlineNumberBadge
                    value={Math.max(rtMin, rtPressMm)}
                    disabled={!rtEnabled || !hasSelection}
                    onChange={(v) => {
                      if (!rtEnabled || !requireSelection()) return;
                      onSetPreviewMode?.('rt');
                      const safeV = Math.max(rtMin, Math.min(2.0, Number(v)));
                      onApplyPerfPatch?.(
                        rtSeparate ? { rtPressMm: safeV } : { rtPressMm: safeV, rtReleaseMm: safeV },
                        { flush: true }
                      );
                    }}
                    min={rtMin}
                    max={2.0}
                    precision={rtPrecision}
                    unit="mm"
                    badgeClass="text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25"
                  />
                </div>
                <Slider
                  variant="hybrid"
                  tone="emerald"
                  disabled={!rtEnabled || !hasSelection}
                  min={rtMin}
                  max={2.0}
                  step={rtStep}
                  value={Math.max(rtMin, Math.min(2.0, rtPressMm))}
                  aria-label={t('trigger.pressSensitivity', '按下灵敏度 (触发点)')}
                  onChange={(val) => {
                    onSetPreviewMode?.('rt');
                    const safeV = Math.max(rtMin, Math.min(2.0, Number(val)));
                    onApplyPerfPatch?.(
                      rtSeparate ? { rtPressMm: safeV } : { rtPressMm: safeV, rtReleaseMm: safeV },
                      { coalesce: true }
                    );
                  }}
                  onChangeEnd={(val) => {
                    if (!rtEnabled || !hasSelection) return;
                    const safeV = Math.max(rtMin, Math.min(2.0, Number(val)));
                    onApplyPerfPatch?.(
                      rtSeparate ? { rtPressMm: safeV } : { rtPressMm: safeV, rtReleaseMm: safeV },
                      { flush: true }
                    );
                  }}
                />
                <div className="flex justify-between text-[9.5px] font-mono text-[var(--text-disabled)]">
                  <span>{rtMin.toFixed(rtPrecision)}mm</span>
                  <span>2.000mm</span>
                </div>
              </div>

              {isLg3 && <HairlineDivider inset={false} />}

              <div
                className={
                  isLg3
                    ? 'py-0.5'
                    : 'px-2.5 py-1.5 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
                }
              >
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                    {t('trigger.releaseSensitivity', '抬起灵敏度 (急停重置)')}
                  </span>
                  <InlineNumberBadge
                    value={Math.max(rtMin, rtSeparate ? rtReleaseMm : rtPressMm)}
                    disabled={!rtEnabled || !hasSelection}
                    onChange={(v) => {
                      if (!rtEnabled || !requireSelection()) return;
                      onSetPreviewMode?.('rt');
                      const safeV = Math.max(rtMin, Math.min(2.0, Number(v)));
                      if (!rtSeparate) onToggleRtSeparate?.(true);
                      onApplyPerfPatch?.({ rtReleaseMm: safeV }, { flush: true });
                    }}
                    min={rtMin}
                    max={2.0}
                    precision={rtPrecision}
                    unit="mm"
                    badgeClass="text-[var(--accent-color)] bg-[var(--accent-soft)] border-[var(--accent-color)]/25"
                  />
                </div>
                <Slider
                  variant="hybrid"
                  tone="accent"
                  disabled={!rtEnabled || !hasSelection}
                  min={rtMin}
                  max={2.0}
                  step={rtStep}
                  value={Math.max(rtMin, Math.min(2.0, rtSeparate ? rtReleaseMm : rtPressMm))}
                  aria-label={t('trigger.releaseSensitivity', '抬起灵敏度 (急停重置)')}
                  onChange={(val) => {
                    onSetPreviewMode?.('rt');
                    const safeV = Math.max(rtMin, Math.min(2.0, Number(val)));
                    if (!rtSeparate) onToggleRtSeparate?.(true);
                    onApplyPerfPatch?.({ rtReleaseMm: safeV }, { coalesce: true });
                  }}
                  onChangeEnd={(val) => {
                    if (!rtEnabled || !hasSelection) return;
                    const safeV = Math.max(rtMin, Math.min(2.0, Number(val)));
                    onApplyPerfPatch?.({ rtReleaseMm: safeV }, { flush: true });
                  }}
                />
                <div className="flex justify-between text-[9.5px] font-mono text-[var(--text-disabled)]">
                  <span>{rtMin.toFixed(rtPrecision)}mm</span>
                  <span>2.000mm</span>
                </div>
              </div>

              {isLg3 && <HairlineDivider inset={false} />}

              <div
                className={
                  isLg3
                    ? 'py-1 grid grid-cols-2 gap-2'
                    : 'px-2.5 py-1.5 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] grid grid-cols-2 gap-2'
                }
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0 pr-1.5 border-r border-[var(--border-hairline)]">
                  <span
                    className="text-[11px] font-semibold text-[var(--text-secondary)] truncate"
                    title={t('trigger.continuousRtDesc', '触底回弹后完全抬起才退出 RT 状态')}
                  >
                    {t('trigger.continuousRt', '连续快速触发')}
                  </span>
                  <Switch
                    size="sm"
                    disabled={!rtEnabled || isBusy}
                    checked={continuousRt}
                    onChange={(nextChecked) => {
                      if (!requireSelection()) return;
                      onSetPreviewMode?.('rt');
                      onApplyPerfPatch?.({ keyMode: nextChecked ? 2 : 1 });
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">
                    {t('mchose.rtSeparate', '按下/抬起分离')}
                  </span>
                  <Switch
                    size="sm"
                    disabled={!rtEnabled || isBusy}
                    checked={rtSeparate}
                    onChange={(nextChecked) => onToggleRtSeparate?.(nextChecked)}
                  />
                </div>
              </div>
            </div>
          </div>

          {isLg3 && <HairlineDivider inset={false} className="mt-1" />}
          <div
            className={`${
              isLg3 ? 'pt-1.5' : 'mt-1.5 pt-1.5 border-t border-[var(--border-hairline)]'
            } flex items-center justify-between gap-2 text-xs font-medium shrink-0 select-none`}
          >
            <span
              className={`text-xs font-bold flex items-center truncate ${
                rtEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-disabled)]'
              }`}
            >
              {rtEnabled && <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500 shrink-0" />}
              {rtEnabled
                ? hasSelection
                  ? t('trigger.rtEnabledForKeys', { count: selectedIndices.length })
                  : t('trigger.rtReadyUnselected', '快速触发 (RT) 就绪')
                : t('trigger.rtDisabled', '快速触发 (RT) 已关闭')}
            </span>
            <span
              className={`shrink-0 font-semibold text-xs ${
                rtEnabled && continuousRt
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-[var(--text-disabled)]'
              }`}
            >
              {continuousRt
                ? t('trigger.continuousRtOn', '连续RT已开启')
                : t('trigger.continuousRtOff', '连续RT已关闭')}
            </span>
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

        {/* 3. 高级设置（死区跳转 + 狂暴模式 3.0 + RT 步进精度 + 实时行程） */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-2.5 flex flex-col justify-between`}
        >
          <div className="flex flex-col flex-1 min-h-0 space-y-1.5 overflow-y-auto overflow-x-hidden custom-scrollbar pr-1">
            <div className="shrink-0">
              <h3 className="text-[13px] font-bold text-[var(--text-primary)] leading-tight">
                {t('trigger.advancedSettings', '高级设置')}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-tight">
                {t('trigger.advancedSettingsDesc', '自定义按键的死区与灵敏度精度')}
              </p>
            </div>

            {isLg3 ? (
              <HairlineDivider inset={false} />
            ) : (
              <div className="border-t border-[var(--border-hairline)] shrink-0" />
            )}

            <div
              onClick={() => onOpenSubTab?.('deadzone')}
              className="flex items-center justify-between py-0.5 px-1.5 rounded-[var(--radius-control)] hover:bg-[var(--surface-elevated)] cursor-pointer transition-colors group shrink-0"
            >
              <div className="min-w-0">
                <span className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors block">
                  {t('trigger.deadzoneSetting', '死区设置')}
                </span>
                <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                  {t('mchose.topDeadzone', '顶部死区')} {topDeadzone.toFixed(2)} /{' '}
                  {t('mchose.bottomDeadzone', '底部死区')} {bottomDeadzone.toFixed(2)}mm
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSubTab?.('deadzone');
                }}
                className="flex items-center space-x-1 text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent-color)] px-2.5 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>{t('trigger.settingBtn', '设置')}</span>
              </button>
            </div>

            {isLg3 ? (
              <HairlineDivider inset={false} />
            ) : (
              <div className="border-t border-[var(--border-hairline)] shrink-0" />
            )}

            <div className="flex flex-col shrink-0 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-rose-500" />
                  {t('mchose.berserkModeV3', '狂暴模式 3.0')}
                </span>
                <Switch
                  size="sm"
                  checked={berserkMode}
                  disabled={isBusy}
                  onChange={(nextChecked) => onToggleBerserkMode?.(nextChecked)}
                />
              </div>

              <p className="text-[11px] leading-tight text-[var(--text-secondary)]">
                {t('mchose.berserkModeV3Desc', '解锁 0.001mm 极限步进精度，建议更换轴体后执行校准')}
              </p>

              <div className="pt-0.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('trigger.rtPressPrecision', 'RT 调节步进')}
                  </span>
                  {!berserkMode && (
                    <span className="text-[10px] text-amber-500 font-medium">
                      {t('mchose.unlockBerserkHint', '开启狂暴模式解锁极限')}
                    </span>
                  )}
                </div>
                <SegmentedPill
                  size="sm"
                  ariaLabel={t('trigger.rtPressPrecision', 'RT 调节步进')}
                  value={effectiveStepStr}
                  onChange={(val) => setRtStepOption(val)}
                  className="w-full max-w-full justify-between font-mono [&>button]:px-1.5 [&>button]:flex-1 [&>button]:min-w-0"
                  options={[
                    { value: '0.1mm', label: '0.1mm', disabled: false },
                    { value: '0.01mm', label: '0.01mm', disabled: false },
                    { value: '0.005mm', label: '0.005mm', disabled: !berserkMode },
                    { value: '0.001mm', label: '0.001mm', disabled: !berserkMode },
                  ]}
                />
              </div>
            </div>

            {isLg3 ? (
              <HairlineDivider inset={false} />
            ) : (
              <div className="border-t border-[var(--border-hairline)] shrink-0" />
            )}

            {(() => {
              const activeMm = Number(liveTravelMeta?.activeTravelMm ?? liveTravelValue ?? 0);
              const peakMm = Math.max(activeMm, Number(liveTravelMeta?.peakTravelMm ?? 0));
              const rawSample = Number(liveTravelMeta?.activeRawTravel ?? 0);
              const activeKeyLbl = liveTravelMeta?.activeKeyLabel || '';
              const activePct = Math.min(100, Math.max(0, (activeMm / maxTravel) * 100));
              const peakPct = Math.min(100, Math.max(0, (peakMm / maxTravel) * 100));
              const apPct = Math.min(98, Math.max(2, (apMm / maxTravel) * 100));
              const isTriggered = liveTravelEnabled && activeMm >= apMm;
              const isPressing = liveTravelEnabled && activeMm > 0.02;

              return (
                <div data-testid="mchose-live-travel-dualbar" className="space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 min-w-0">
                      <Activity className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                      <span className="truncate">{t('mchose.liveTravelTest', '实时行程测试')}</span>
                      {liveTravelEnabled && (
                        <span
                          className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-full border shrink-0 ${
                            isTriggered
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : isPressing
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
                                : 'bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {activeKeyLbl ? `[${activeKeyLbl}] ` : ''}
                          {isTriggered ? '已触发' : isPressing ? '按压中' : '等待按键'}
                        </span>
                      )}
                    </span>
                    <Switch
                      size="sm"
                      checked={liveTravelEnabled}
                      disabled={isBusy}
                      onChange={(checked) => onToggleLiveTravel?.(checked)}
                    />
                  </div>

                  {/* 双轨实时演示条：上轨实时按压 + AP 触发标尺，下轨峰值保持 + RAW 读数 */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 h-2.5 rounded-full bg-[var(--surface-elevated)] overflow-hidden border border-[var(--border-hairline)]">
                        <div
                          className={`h-full transition-[width,background-color] duration-75 ${
                            isTriggered ? 'bg-emerald-500' : 'bg-[var(--accent-color)]'
                          }`}
                          style={{ width: `${activePct}%` }}
                        />
                        <div
                          aria-hidden="true"
                          title={`AP 触发点 ${apMm.toFixed(2)}mm`}
                          className="absolute top-0 bottom-0 w-[2px] bg-amber-500/90 pointer-events-none"
                          style={{ left: `${apPct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-semibold w-16 text-right shrink-0 ${
                          isTriggered
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {activeMm.toFixed(3)}mm
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 h-1.5 rounded-full bg-[var(--surface-elevated)] overflow-hidden border border-[var(--border-hairline)]">
                        <div
                          className="h-full bg-emerald-500/65 transition-[width] duration-150"
                          style={{ width: `${peakPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] w-16 text-right shrink-0">
                        {rawSample > 0 ? `AD ${rawSample}` : `峰值 ${peakMm.toFixed(1)}`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
