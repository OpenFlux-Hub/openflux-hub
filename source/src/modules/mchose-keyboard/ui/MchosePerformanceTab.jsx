import React, { useState, useContext, useRef, useEffect } from 'react';
import { Check, CheckCircle2, Info, Download, AlertTriangle, Zap, Lock } from 'lucide-react';
import {
  useI18n,
  useToast,
  ThemeContext,
  Card,
  Slider,
  Switch,
  Badge,
  Button,
  Modal,
  SegmentedPill,
  HairlineDivider,
} from './LocalHostBridge.jsx';

const DEFAULT_KB_RATES = [16000, 8000, 4000, 2000, 1000];

function resolveNativeRtZoneLabel(level) {
  const n = Number(level) || 1;
  if (n <= 5) return '极限';
  if (n <= 10) return '平衡';
  return '稳定';
}

/**
 * 纯 React 轻量化可交互悬浮提示（不依赖 react-dom，确保 .afext 扩展包零内核打包）
 */
function InlineHoverPopover({
  open,
  onOpenChange,
  width = 300,
  align = 'left',
  content,
  children,
}) {
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const openNow = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    onOpenChange?.(true);
  };

  const closeSoon = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onOpenChange?.(false);
    }, 150);
  };

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={openNow}
      onMouseLeave={closeSoon}
    >
      {children}
      {open && (
        <div
          role="tooltip"
          data-placement="top"
          data-state="open"
          onMouseEnter={openNow}
          onMouseLeave={closeSoon}
          style={{ width: `${width}px` }}
          className={`af-tooltip-surface af-lg-popover af-popover-enter absolute bottom-full mb-2.5 z-50 p-3.5 rounded-[var(--radius-subcard,14px)] text-left select-none ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="relative z-[2]">{content}</div>
          <span
            aria-hidden="true"
            className="af-tooltip-arrow"
            style={{
              bottom: '-5px',
              ...(align === 'right' ? { right: '18px' } : { left: '18px' }),
            }}
          />
        </div>
      )}
    </span>
  );
}

export default function MchosePerformanceTab({
  deviceName = 'MCHOSE GT 75',
  pollingRate = 8000,
  perfFlags = {},
  capabilities,
  deviceInfo = {},
  isBusy = false,
  onSetPollingRate,
  onSetPerfFlag,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';

  const [showHighRateDriverModal, setShowHighRateDriverModal] = useState(false);
  const [isLaunchingDriver, setIsLaunchingDriver] = useState(false);
  const [showPollingTooltip, setShowPollingTooltip] = useState(false);
  const [showLocked16kTooltip, setShowLocked16kTooltip] = useState(false);
  const [showRtStabilityTooltip, setShowRtStabilityTooltip] = useState(false);

  const rawRates =
    Array.isArray(capabilities?.supportedPollingRates) && capabilities.supportedPollingRates.length > 0
      ? capabilities.supportedPollingRates
      : DEFAULT_KB_RATES;
  const rates = [...rawRates].sort((a, b) => b - a);
  const isMagnetic = capabilities?.keyboard?.magneticAxis !== false;
  const perfFeat = capabilities?.keyboard?.performanceFeatures || {};
  const supports16k = isMagnetic && rates.some((r) => r >= 16000);
  const highRates = supports16k ? rates.filter((r) => r >= 16000) : [];
  const standardRates = supports16k ? rates.filter((r) => r < 16000) : rates;
  const supportsRtStability =
    isMagnetic &&
    perfFeat.rtStabilitySlider !== false &&
    capabilities?.keyboard?.rtStability !== false;
  const supportsBottomRtStable =
    isMagnetic &&
    perfFeat.rtStabilitySlider !== false &&
    capabilities?.keyboard?.bottomRtStable !== false;
  const supportsAdaptiveCalib =
    isMagnetic &&
    perfFeat.adaptiveCalibration !== false &&
    capabilities?.keyboard?.adaptiveCalibration !== false;
  const supportsDebounce =
    perfFeat.shakeOptimization !== false && capabilities?.keyboard?.debounce !== false;
  const supportsAltLocks = isMagnetic && capabilities?.keyboard?.altLocks !== false;
  const is16kReady = Boolean(deviceInfo?.isReportRateEnhanced);

  const rtStability = Number(perfFlags.rtStability ?? 5);
  const rtStabilityEnabled = rtStability > 0;
  const rtSmartCacheRef = useRef(rtStability > 0 ? rtStability : 5);
  if (rtStability > 0) {
    rtSmartCacheRef.current = rtStability;
  }
  const effectiveRtLevel = rtStabilityEnabled
    ? Math.max(1, Math.min(15, rtStability))
    : Math.max(1, Math.min(15, rtSmartCacheRef.current || 5));
  const activeRtZoneLabel = resolveNativeRtZoneLabel(effectiveRtLevel);
  const debounceEnabled = Number(perfFlags.debounceLevel ?? 0) > 0;
  const bottomRtStable = Boolean(perfFlags.bottomRapidTriggerMode ?? perfFlags.bottomRtStable);
  const adaptiveCalibration = Boolean(perfFlags.adaptiveCalibration ?? perfFlags.travelCheck);
  const sleepMinutes = Number(perfFlags.sleepMinutes ?? 3);
  const neverSleep = Boolean(perfFlags.neverSleep);
  const lastSleepMinutesRef = useRef(sleepMinutes > 0 ? sleepMinutes : 3);
  if (sleepMinutes > 0) {
    lastSleepMinutesRef.current = Math.max(1, Math.min(30, sleepMinutes));
  }
  const effectiveSleepMinutes = Math.max(1, Math.min(30, sleepMinutes > 0 ? sleepMinutes : lastSleepMinutesRef.current || 3));
  const winLock = Boolean(perfFlags.winLock);
  const altTabLock = Boolean(perfFlags.altTabLock);
  const altF4Lock = Boolean(perfFlags.altF4Lock);
  const macMode = Boolean(perfFlags.macMode);

  // 完全对齐星闪 PerformanceTab 卡片视觉样式与圆角体系
  const cardSurfaceClass = isLg3
    ? 'lg3-inset-card py-3.5 px-1'
    : 'af-lg-card af-hover-card p-4 rounded-[var(--radius-card)]';
  const cardRadiusStyle = isLg3
    ? undefined
    : {
        borderRadius: 'var(--radius-card)',
        '--squircle-radius': 'var(--radius-card)',
      };

  const handleLaunchHighRateDriver = async () => {
    setIsLaunchingDriver(true);
    try {
      const api = typeof window !== 'undefined' ? window.electronAPI : null;
      if (typeof api?.launchMchoseHighRateDriver === 'function') {
        const res = await api.launchMchoseHighRateDriver();
        if (res?.ok || res?.success) {
          addToast({
            message:
              res?.message ||
              t('mchose.highRateDriverLaunchedToast', '已启动迈从 16K USB 3.0 驱动安装程序'),
            type: 'success',
          });
          setShowHighRateDriverModal(false);
        } else {
          addToast({
            message:
              res?.error ||
              res?.message ||
              t('mchose.highRateDriverNotFoundToast', '未找到 16k-USB3.0.exe 驱动安装包'),
            type: 'warning',
          });
        }
      } else if (typeof api?.installUsb3Driver === 'function') {
        const res = await api.installUsb3Driver({ brand: 'mchose' });
        if (res?.success || res?.ok) {
          addToast({
            message:
              res?.message ||
              t('mchose.highRateDriverLaunchedToast', '已启动迈从 16K USB 3.0 驱动安装程序'),
            type: 'success',
          });
          setShowHighRateDriverModal(false);
        } else {
          addToast({
            message:
              res?.message ||
              t('mchose.highRateDriverNotFoundToast', '未找到 16k-USB3.0.exe 驱动安装包'),
            type: 'warning',
          });
        }
      } else {
        addToast({
          message: t('mchose.highRateDriverDesktopOnlyToast', '请在桌面客户端中运行 16K USB 3.0 驱动安装程序'),
          type: 'info',
        });
      }
    } catch (err) {
      addToast({ message: err?.message || t('mchose.highRateDriverNotFoundToast'), type: 'error' });
    } finally {
      setIsLaunchingDriver(false);
    }
  };

  const open16kDownloadGuide = () => {
    setShowPollingTooltip(false);
    setShowLocked16kTooltip(false);
    setShowHighRateDriverModal(true);
  };

  const handleRateChange = (nextRate) => {
    const hz = Number(nextRate);
    if (hz >= 16000 && !is16kReady) {
      open16kDownloadGuide();
      return;
    }
    onSetPollingRate?.(hz);
  };

  return (
    <div
      data-glass={isLg3 ? 'panel' : undefined}
      data-testid="mchose-performance-tab"
      className={
        isLg3
          ? 'panel-operation af-lg-panel flex-1 flex flex-col gap-5 min-h-0 overflow-y-auto custom-scrollbar p-5 rounded-[var(--radius-panel)] select-none'
          : '-mx-2.5 -my-2 px-2.5 py-2 flex-1 flex flex-col gap-4 min-h-0 overflow-y-auto custom-scrollbar select-none'
      }
    >
      <div
        className={
          isLg3
            ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-6 items-stretch'
            : 'grid grid-cols-1 lg:grid-cols-2 gap-4'
        }
      >
        {/* ===================== 左列 ===================== */}
        <div className={`flex flex-col ${isLg3 ? 'gap-1' : 'gap-4'}`}>
          {/* 卡片 1：休眠设置 (分钟) */}
          <Card
            padding="none"
            {...lg3InsetProps}
            className={`${cardSurfaceClass} flex flex-col justify-between ${lg3InsetClass}`}
            style={cardRadiusStyle}
          >
            <div>
              <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] mb-1">
                {t('performance.sleepSettings', '休眠设置 (分钟)')}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {t('performance.sleepDesc', '设备空闲指定时间后，灯光会自动进入休眠状态')}
              </p>
            </div>

            <div className="flex items-center gap-3 mt-4 pt-1">
              <Slider
                variant="hybrid"
                min={1}
                max={30}
                step={1}
                disabled={neverSleep}
                value={effectiveSleepMinutes}
                aria-label={t('performance.sleepSettings', '休眠设置 (分钟)')}
                onChange={(val) => onSetPerfFlag?.('sleepMinutes', Number(val), { coalesce: true })}
                onChangeEnd={(val) => onSetPerfFlag?.('sleepMinutes', Number(val), { flush: true })}
                className="flex-1"
              />

              <span className="font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)] w-6 text-center">
                {neverSleep ? 0 : effectiveSleepMinutes}
              </span>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onSetPerfFlag?.('neverSleep', !neverSleep)}
                className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 ml-2 transition-colors"
              >
                <div
                  className={`w-4 h-4 rounded-[var(--radius-pill)] flex items-center justify-center transition-colors ${
                    neverSleep
                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--surface-elevated)]'
                  }`}
                >
                  {neverSleep && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                </div>
                <span>{t('performance.neverSleep', '永不休眠')}</span>
              </button>
            </div>
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 2：回报率设置 (Hz) — 对齐星闪风格，16K 驱动下载收入 (i) 悬浮窗与锁定态 16K 点击引导 */}
          <Card
            padding="none"
            {...lg3InsetProps}
            className={`${cardSurfaceClass} flex flex-col justify-between !overflow-visible ${lg3InsetClass} ${
              showPollingTooltip || showLocked16kTooltip ? 'z-30' : 'hover:z-30 focus-within:z-30'
            }`}
            style={cardRadiusStyle}
          >
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)]">
                  {t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                </h3>

                <InlineHoverPopover
                  open={showPollingTooltip}
                  onOpenChange={setShowPollingTooltip}
                  width={296}
                  content={
                    <div className="flex items-start gap-2 select-none">
                      <Info
                        className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 mt-0.5"
                        strokeWidth={1.75}
                      />
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <span className="font-semibold text-xs text-[var(--text-primary)]">
                          {t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                        </span>
                        <p className="text-[var(--text-secondary)] leading-relaxed text-[11.5px]">
                          {t(
                            'performance.pollingRateTooltip',
                            '更高的回报率带来更低的输入延迟。16KHz 超高回报率需安装专用 USB 3.0 驱动并在 USB 3.0 接口下运行'
                          )}
                        </p>
                        {supports16k && (
                          <button
                            type="button"
                            data-testid="mchose-tooltip-install-16k"
                            onClick={(e) => {
                              e.stopPropagation();
                              open16kDownloadGuide();
                            }}
                            className="text-[var(--accent-color)] text-[11.5px] font-semibold hover:underline underline-offset-2 mt-1 text-left cursor-pointer inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3 shrink-0" strokeWidth={2} />
                            <span>
                              {is16kReady
                                ? t('mchose.reinstall16kDriverLink', '管理 / 重装 16K USB 3.0 驱动')
                                : t('performance.clickToDownloadUsb3', '点击下载 / 安装 16K USB 3.0 驱动')}
                            </span>
                            <span>&gt;</span>
                          </button>
                        )}
                      </div>
                    </div>
                  }
                >
                  <button
                    type="button"
                    data-testid="mchose-polling-info-trigger"
                    aria-label={t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                    className="text-[var(--text-tertiary)] hover:text-[var(--accent-color)] focus-visible:text-[var(--accent-color)] focus-visible:outline-none cursor-help inline-flex items-center transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </InlineHoverPopover>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {supports16k
                  ? t(
                      'performance.pollingRateDesc32k',
                      '较高的键盘回报率，可以减少输入延迟的影响（16K 档位需专用 USB 3.0 驱动支持）'
                    )
                  : t('performance.pollingRateDesc', '较高的键盘回报率，可以减少输入延迟的影响')}
              </p>
            </div>

            <div className="flex items-center gap-2.5 mt-4 pt-1 flex-wrap">
              {/* 左侧 16KHz 档位胶囊：未安装驱动时呈锁定态，点击直接进入 16K 驱动下载引导 */}
              {supports16k && highRates.length > 0 && (
                is16kReady ? (
                  <SegmentedPill
                    size="sm"
                    ariaLabel="USB 3.0 16KHz"
                    value={highRates.includes(Number(pollingRate)) ? Number(pollingRate) : null}
                    onChange={handleRateChange}
                    className={`tabular-nums ${
                      !highRates.includes(Number(pollingRate))
                        ? '[&_.af-segmented-pill]:opacity-0'
                        : ''
                    }`}
                    options={highRates.map((r) => ({
                      value: r,
                      label: `${r / 1000}KHz`,
                    }))}
                  />
                ) : (
                  <InlineHoverPopover
                    open={showLocked16kTooltip}
                    onOpenChange={setShowLocked16kTooltip}
                    width={276}
                    content={
                      <div className="flex items-start gap-2.5 select-none">
                        <AlertTriangle
                          className="w-4 h-4 text-amber-500 shrink-0 mt-0.5"
                          strokeWidth={1.75}
                        />
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                          <div className="font-semibold text-[var(--text-primary)] text-xs flex items-center justify-between gap-2">
                            <span>16KHz 超高回报率</span>
                            <Badge
                              variant="warning"
                              size="sm"
                              className="font-mono tabular-nums text-[10px]"
                            >
                              USB 3.0
                            </Badge>
                          </div>
                          <span className="text-[var(--text-secondary)] leading-snug text-[11.5px] mt-0.5">
                            开启 16KHz 需要安装专用 USB 3.0 驱动并接入 USB 3.0 接口。
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              open16kDownloadGuide();
                            }}
                            className="text-[var(--accent-color)] text-[11.5px] font-semibold hover:underline underline-offset-2 mt-1 text-left cursor-pointer flex items-center gap-1"
                          >
                            <span>点击前往下载 / 安装 16K 驱动</span>
                            <span>&gt;</span>
                          </button>
                        </div>
                      </div>
                    }
                  >
                    <div
                      role="group"
                      data-testid="mchose-locked-16k-pill"
                      aria-label="USB 3.0 16KHz (需要安装驱动)"
                      onClick={open16kDownloadGuide}
                      className="af-segmented-capsule select-none opacity-65 hover:opacity-90 cursor-pointer transition-opacity"
                    >
                      {highRates.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            open16kDownloadGuide();
                          }}
                          className="relative z-[2] inline-flex items-center justify-center gap-1 rounded-[var(--radius-btn)] font-medium tabular-nums whitespace-nowrap px-2.5 py-1 text-[11px] text-[var(--text-muted)] cursor-pointer"
                        >
                          <span>{r / 1000}KHz</span>
                        </button>
                      ))}
                      <Lock
                        className="w-3 h-3 text-[var(--text-muted)] ml-0.5 mr-1.5 shrink-0"
                        strokeWidth={1.75}
                      />
                    </div>
                  </InlineHoverPopover>
                )
              )}

              {/* 标准回报率胶囊 (8KHz ~ 1KHz)：不随后台同步置灰，彻底消除闪烁 */}
              <SegmentedPill
                size="sm"
                ariaLabel={t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                value={standardRates.includes(Number(pollingRate)) ? Number(pollingRate) : null}
                onChange={handleRateChange}
                className={`tabular-nums ${
                  !standardRates.includes(Number(pollingRate))
                    ? '[&_.af-segmented-pill]:opacity-0'
                    : ''
                }`}
                options={standardRates.map((r) => ({
                  value: r,
                  label: r >= 1000 ? `${r / 1000}KHz` : `${r}Hz`,
                }))}
              />
            </div>
          </Card>

          {supportsDebounce && (
            <>
              {isLg3 && <HairlineDivider inset={false} />}
              {/* 卡片 3：按键防抖优化 */}
              <Card
                padding="none"
                {...lg3InsetProps}
                className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`}
                style={cardRadiusStyle}
              >
                <div className="min-w-0">
                  <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] mb-1">
                    {t('performance.debounceTitle', '按键防抖优化')}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                    {t('performance.debounceDesc', '减少按键抖动导致的重复触发问题')}
                  </p>
                </div>
                <Switch
                  size="sm"
                  checked={debounceEnabled}
                  disabled={isBusy}
                  onChange={(checked) => onSetPerfFlag?.('debounceLevel', checked ? 7 : 0)}
                />
              </Card>
            </>
          )}

          {supportsRtStability && (
            <>
              {isLg3 && <HairlineDivider inset={false} />}
              {/* 卡片 4：迈从原生 RT 稳定性设置（固件 rtsmart 1~15 档直写，关闭后交由固件跟随轴体特性自动匹配） */}
              <Card
                padding="none"
                {...lg3InsetProps}
                data-testid="mchose-rt-stability-card"
                className={`${cardSurfaceClass} flex flex-col justify-between !overflow-visible ${lg3InsetClass} ${
                  showRtStabilityTooltip ? 'z-30' : 'hover:z-30 focus-within:z-30'
                }`}
                style={cardRadiusStyle}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] truncate">
                      {t('performance.rtStabilityTitle', 'RT稳定性设置')}
                    </h3>
                    <InlineHoverPopover
                      open={showRtStabilityTooltip}
                      onOpenChange={setShowRtStabilityTooltip}
                      width={268}
                      content={
                        <div className="flex flex-col gap-1.5 select-none">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)] text-xs flex items-center gap-1.5">
                              <Info
                                className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0"
                                strokeWidth={1.75}
                              />
                              <span>RT 稳定性（固件原生）</span>
                            </span>
                            <Badge
                              variant={rtStabilityEnabled ? 'info' : 'neutral'}
                              size="sm"
                              className="font-mono tabular-nums text-[10px]"
                            >
                              {rtStabilityEnabled ? `原生 ${effectiveRtLevel} 档` : '跟随轴体'}
                            </Badge>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                            直写键盘硬件原生 1–15 档滤波参数：向「极限」调整响应更快，向「稳定」调整按键更稳。
                          </p>
                          <p className="text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                            关闭开关后由固件跟随轴体特性自动匹配。
                          </p>
                        </div>
                      }
                    >
                      <button
                        type="button"
                        data-testid="mchose-rt-stability-info-btn"
                        aria-label="查看迈从原生 RT 稳定性说明"
                        className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer shrink-0"
                      >
                        <Info className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </button>
                    </InlineHoverPopover>
                    <Badge
                      variant={rtStabilityEnabled ? 'info' : 'neutral'}
                      size="sm"
                      className="text-[10px] font-mono tabular-nums shrink-0"
                    >
                      {rtStabilityEnabled
                        ? `原生 ${effectiveRtLevel}档 · ${activeRtZoneLabel}`
                        : '跟随轴体'}
                    </Badge>
                  </div>
                  <Switch
                    size="sm"
                    checked={rtStabilityEnabled}
                    disabled={isBusy}
                    onChange={(checked) =>
                      onSetPerfFlag?.(
                        'rtStability',
                        checked ? Math.max(1, Math.min(15, rtSmartCacheRef.current || 5)) : 0
                      )
                    }
                  />
                </div>

                <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed mb-2">
                  {t(
                    'performance.rtStabilityDesc',
                    '手动调节 RT 参数的响应激进程度。向「极限」调整响应更快，向「稳定」调整按键更稳（关闭后跟随轴体特性匹配）。'
                  )}
                </p>

                <div
                  className={`-mt-9 transition-opacity ${
                    rtStabilityEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none select-none'
                  }`}
                >
                  <Slider
                    variant="ruler"
                    bubbleMode="drag"
                    min={1}
                    max={15}
                    step={1}
                    ticks={[1, 5, 10, 15]}
                    value={effectiveRtLevel}
                    disabled={!rtStabilityEnabled}
                    aria-label={t('performance.rtStabilityTitle', 'RT稳定性设置')}
                    onChange={(val) => {
                      const nextVal = Number(val);
                      rtSmartCacheRef.current = nextVal;
                      onSetPerfFlag?.('rtStability', nextVal, { coalesce: true });
                    }}
                    onChangeEnd={(val) => {
                      const nextVal = Number(val);
                      rtSmartCacheRef.current = nextVal;
                      onSetPerfFlag?.('rtStability', nextVal, { flush: true });
                    }}
                  />
                  <div className="flex justify-between text-xs font-semibold text-[var(--text-muted)] px-[6px] mt-2">
                    <span>{t('performance.extreme', '极限')}</span>
                    <span>{t('performance.balanced', '平衡')}</span>
                    <span>{t('performance.stable', '稳定')}</span>
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>

        {isLg3 && (
          <HairlineDivider orientation="vertical" inset={false} className="hidden lg:block my-2 shrink-0" />
        )}

        {/* ===================== 右列 ===================== */}
        <div className={`flex flex-col ${isLg3 ? 'gap-1' : 'gap-4'}`}>
          {supportsBottomRtStable && (
            <>
              <Card
                padding="none"
                {...lg3InsetProps}
                className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`}
                style={cardRadiusStyle}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)]">
                      {t('mchose.bottomRtStable', '稳定性模式 (底部 RT 防断触)')}
                    </h3>
                    {bottomRtStable && (
                      <Badge variant="success" size="sm" className="text-[10px]">
                        {t('performance.stabilityActiveBadge', '已开启 · 防断触保护')}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                    {t(
                      'mchose.bottomRtStableDesc',
                      '触底保持按压时有效抑制微抖导致的意外断触，提升急停与连按稳定性'
                    )}
                  </p>
                </div>
                <Switch
                  size="sm"
                  checked={bottomRtStable}
                  disabled={isBusy}
                  onChange={(checked) => onSetPerfFlag?.('bottomRapidTriggerMode', checked)}
                />
              </Card>
              {isLg3 && <HairlineDivider inset={false} />}
            </>
          )}

          <Card
            padding="none"
            {...lg3InsetProps}
            className={`${cardSurfaceClass} flex flex-col justify-between gap-3 ${lg3InsetClass}`}
            style={cardRadiusStyle}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)]">
                    {t('performance.winLockTitle', 'Win键锁定')}
                  </h3>
                  <Badge variant={winLock ? 'warning' : 'neutral'} size="sm" className="text-[10px]">
                    {winLock
                      ? t('performance.winLockedBadge', '已锁定')
                      : t('performance.winUnlockedBadge', '未锁定')}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                  {t('performance.winLockDesc', '开启后锁定 Win 键，防止激烈游戏对局中误触切出桌面')}
                </p>
              </div>
              <Switch
                size="sm"
                checked={winLock}
                disabled={isBusy}
                onChange={(checked) => onSetPerfFlag?.('winLock', checked)}
              />
            </div>

            {supportsAltLocks && (
              <div className="flex items-center gap-4 pt-2 border-t border-[var(--border-hairline)] flex-wrap">
                <Switch
                  size="sm"
                  checked={altTabLock}
                  disabled={isBusy}
                  onChange={(checked) => onSetPerfFlag?.('altTabLock', checked)}
                  label="Alt + Tab Lock"
                />
                <Switch
                  size="sm"
                  checked={altF4Lock}
                  disabled={isBusy}
                  onChange={(checked) => onSetPerfFlag?.('altF4Lock', checked)}
                  label="Alt + F4 Lock"
                />
              </div>
            )}
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          <Card
            padding="none"
            {...lg3InsetProps}
            className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`}
            style={cardRadiusStyle}
          >
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] mb-1">
                {t('performance.macModeTitle', '切换为Mac模式')}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {t('performance.macModeDesc', '切换为 Mac 模式后，默认按键层将自动切换至 macOS 布局')}
              </p>
            </div>
            <Switch
              size="sm"
              checked={macMode}
              disabled={isBusy}
              onChange={(checked) => onSetPerfFlag?.('macMode', checked)}
            />
          </Card>

          {supportsAdaptiveCalib && (
            <>
              {isLg3 && <HairlineDivider inset={false} />}
              <Card
                padding="none"
                {...lg3InsetProps}
                className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`}
                style={cardRadiusStyle}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] truncate">
                      {t('mchose.adaptiveCalibV2', '自适应动态校准 2.0')}
                    </h3>
                    {adaptiveCalibration && (
                      <Badge variant="success" size="sm" className="text-[10px]">
                        {t('common.enabled', '已开启')}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                    {t(
                      'mchose.adaptiveCalibV2Desc',
                      '按压过程中动态追踪环境温漂与磁通变化，持续保持行程一致性'
                    )}
                  </p>
                </div>
                <Switch
                  size="sm"
                  checked={adaptiveCalibration}
                  disabled={isBusy}
                  onChange={(checked) => onSetPerfFlag?.('adaptiveCalibration', checked)}
                />
              </Card>
            </>
          )}
        </div>
      </div>

      {isLg3 && <HairlineDivider inset={false} />}
      <Card
        padding="none"
        {...lg3InsetProps}
        className={
          isLg3
            ? 'lg3-inset-card py-2.5 px-2 flex items-center justify-between gap-3 flex-wrap'
            : 'af-lg-card p-3 px-5 flex items-center justify-between gap-3 rounded-[var(--radius-card)] flex-wrap'
        }
        style={cardRadiusStyle}
      >
        <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span>
            {t('performance.deviceLabel', '设备:')}{' '}
            <strong className="text-[var(--text-primary)] font-semibold">{deviceName}</strong> ·{' '}
            {t('performance.currentRateLabel', '当前回报率:')}{' '}
            <strong className="text-[var(--text-primary)] font-mono tabular-nums">
              {pollingRate}Hz
            </strong>{' '}
            · {t('performance.latencyApprox', '延迟约')}{' '}
            <strong className="text-[var(--accent-color)] font-mono tabular-nums">
              {(1000 / Math.max(125, Number(pollingRate) || 1000)).toFixed(3)}ms
            </strong>
          </span>
        </div>

        <Badge variant="success" size="md" className="font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={2} />
          <span>{t('performance.realtimeSynced', '配置实时自动同步生效中')}</span>
        </Badge>
      </Card>

      <Modal
        open={showHighRateDriverModal}
        onClose={() => setShowHighRateDriverModal(false)}
        size="sm"
        title={t('mchose.highRateModalTitle', '16KHz 超高回报率 USB 3.0 驱动引导')}
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-[var(--radius-in-card-10,12px)] bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1 leading-relaxed">
              <div className="font-semibold">
                {t('mchose.highRateModalLead', '开启迈从 16KHz 需要专用 USB 3.0 驱动（已内置本地安装包）')}
              </div>
              <p className="opacity-90">
                {t(
                  'mchose.highRateModalDesc',
                  '迈从专用驱动包 16k-USB3.0.exe 已封装内置于本地插件驱动库，点击下方按钮即可直接启动安装（与星闪 EnhanceHidUSB 驱动独立隔离）。安装完成后请接入 USB 3.0 接口并重新插拔键盘。'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="sm"
              loading={isLaunchingDriver}
              onClick={handleLaunchHighRateDriver}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              {t('mchose.highRateRunInstallerBtn', '一键启动 16k-USB3.0.exe 安装驱动')}
            </Button>
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="secondary" size="sm" onClick={() => setShowHighRateDriverModal(false)}>
                {t('common.cancel', '取消')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowHighRateDriverModal(false);
                  onSetPollingRate?.(16000);
                }}
                icon={<Zap className="w-3.5 h-3.5" />}
              >
                {t('mchose.highRateContinueSwitchBtn', '已安装，继续切换 16KHz')}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
