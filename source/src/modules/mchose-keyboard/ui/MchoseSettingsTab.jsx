import React, { useState, useContext } from 'react';
import {
  Cpu,
  RotateCcw,
  AlertTriangle,
  Keyboard,
  Sparkles,
  BookOpen,
  Download,
  Usb,
  BatteryMedium,
  BatteryCharging,
  Radio,
  Cable,
} from 'lucide-react';
import {
  useI18n,
  useToast,
  ThemeContext,
  Button,
  Badge,
  Modal,
} from './LocalHostBridge.jsx';

export default function MchoseSettingsTab({
  deviceInfo = {},
  session,
  capabilities = null,
  batteryStatus = null,
  activeProfile = 0,
  keyCount = 81,
  profileCount = 3,
  hasSideSaber = true,
  isBusy = false,
  onFactoryReset,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const [resetScope, setResetScope] = useState(null);
  const [isLaunchingDriver, setIsLaunchingDriver] = useState(false);

  const isMagnetic = capabilities?.keyboard?.magneticAxis !== false;
  const supports16k =
    isMagnetic &&
    Array.isArray(capabilities?.supportedPollingRates) &&
    capabilities.supportedPollingRates.includes(16000);
  const showWirelessBattery = Boolean(
    capabilities?.hasBattery === true && capabilities?.isWired !== true
  );
  const batteryPct =
    showWirelessBattery &&
    typeof (batteryStatus?.batteryPercent ?? deviceInfo?.batteryPercent ?? session?.batteryPercent) ===
      'number'
      ? Math.round(
          batteryStatus?.batteryPercent ?? deviceInfo?.batteryPercent ?? session?.batteryPercent
        )
      : null;
  const isCharging = Boolean(
    showWirelessBattery &&
      (batteryStatus?.isCharging ?? deviceInfo?.isCharging ?? session?.isCharging)
  );
  const connMode =
    batteryStatus?.connectionMode ||
    deviceInfo?.connectionMode ||
    (showWirelessBattery ? 'dongle_24g' : 'wired');

  const rawVid = session?.identity?.vendorId ?? session?.deviceSummary?.vendorId;
  const rawPid = session?.identity?.productId ?? session?.deviceSummary?.productId;
  const vidHex =
    typeof rawVid === 'number'
      ? `0x${rawVid.toString(16).toUpperCase().padStart(4, '0')}`
      : '0x3837';
  const pidHex =
    typeof rawPid === 'number'
      ? `0x${rawPid.toString(16).toUpperCase().padStart(4, '0')}`
      : '0x302D';

  const cardCls = isLg3
    ? 'lg3-inset-card p-4'
    : 'af-lg-card p-4 border border-[var(--border-hairline)]';

  const handleInstallHighRateDriver = async () => {
    setIsLaunchingDriver(true);
    try {
      const api = typeof window !== 'undefined' ? window.electronAPI : null;
      if (typeof api?.launchMchoseHighRateDriver === 'function') {
        const res = await api.launchMchoseHighRateDriver();
        if (res?.ok) {
          addToast({
            message: t('mchose.highRateDriverLaunchedToast', '已启动 16K USB 3.0 驱动安装程序'),
            type: 'success',
          });
        } else {
          addToast({
            message:
              res?.error ||
              t('mchose.highRateDriverNotFoundToast', '未找到 16k-USB3.0.exe 驱动安装包'),
            type: 'warning',
          });
        }
      } else {
        addToast({
          message: t('mchose.highRateDriverDesktopOnlyToast', '请在桌面客户端中启动驱动安装程序'),
          type: 'info',
        });
      }
    } catch (err) {
      addToast({ message: err?.message || t('mchose.highRateDriverNotFoundToast'), type: 'error' });
    } finally {
      setIsLaunchingDriver(false);
    }
  };

  return (
    <div
      data-glass="panel"
      className="panel-operation af-lg-panel af-squircle rounded-[var(--radius-panel)] flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4"
    >
      <div
        data-lg3-surface={isLg3 ? 'inset' : undefined}
        className={`${cardCls} space-y-3 rounded-[20px]`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-[var(--accent-color)]" />
            <span>{t('mchose.settingsChannelAndFw', '设备与固件信息')}</span>
          </span>
          <Badge variant="accent" size="sm">
            MCHOSE
          </Badge>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-[14px] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
            <div className="text-[10.5px] text-[var(--text-muted)] mb-1">
              {t('mchose.specModelLayout', '设备型号')}
            </div>
            <div className="font-semibold text-[var(--text-primary)] truncate">
              {deviceInfo?.name || 'MCHOSE GT 75'}
            </div>
          </div>
          <div className="p-3 rounded-[14px] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
            <div className="text-[10.5px] text-[var(--text-muted)] mb-1">
              {t('mchose.firmwareVersion', '当前固件版本')}
            </div>
            <div className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              v{deviceInfo?.firmwareVersion || deviceInfo?.appVersion || '--'}
            </div>
          </div>
          <div className="p-3 rounded-[14px] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
            <div className="text-[10.5px] text-[var(--text-muted)] mb-1">USB VID / PID</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {vidHex}:{pidHex}
            </div>
          </div>
          <div className="p-3 rounded-[14px] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
            <div className="text-[10.5px] text-[var(--text-muted)] mb-1">
              {showWirelessBattery
                ? t('mchose.connectionAndBatteryLabel', '连接与电量')
                : t('mchose.usb3HighRateStatus', 'USB 端口速率')}
            </div>
            <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              {showWirelessBattery ? (
                <>
                  {connMode === 'wired' ? (
                    <Cable className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                  )}
                  <span>
                    {connMode === 'wired'
                      ? t('mouse.modeWired', 'USB 有线')
                      : t('mouse.mode24g', '2.4G 无线')}
                  </span>
                  {batteryPct !== null && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-emerald-600 dark:text-emerald-400">
                      {isCharging ? (
                        <BatteryCharging className="w-3.5 h-3.5" />
                      ) : (
                        <BatteryMedium className="w-3.5 h-3.5" />
                      )}
                      <span>{batteryPct}%</span>
                    </span>
                  )}
                </>
              ) : (
                <span>{deviceInfo?.isU3Mode ? 'USB 3.0' : 'USB 2.0'}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`${cardCls} space-y-2.5 rounded-[20px]`}
        >
          <div className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            <Keyboard className="w-4 h-4 text-[var(--accent-color)]" />
            <span>{t('mchose.hwSpecOverviewTitle', '硬件规格概览')}</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-[14px] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {t('mchose.specKeyCountLabel', '物理配列')}
              </div>
              <div className="font-semibold text-[var(--text-primary)] mt-0.5 truncate">
                {keyCount} Keys
              </div>
            </div>
            <div className="p-2.5 rounded-[14px] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {t('mchose.specLightingZones', '灯区与氛围灯')}
              </div>
              <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                {hasSideSaber
                  ? isMagnetic
                    ? t('mchose.specLightingGt75', '主背光 + 20 颗侧翼光剑')
                    : t('mchose.specLightingMainAndSide', '全键 RGB 主背光 + 侧灯')
                  : t('mchose.specLightingMainOnly', '全键 RGB 主背光')}
              </div>
            </div>
            <div className="p-2.5 rounded-[14px] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {isMagnetic
                  ? t('mchose.specPrecision', '磁轴触发精度')
                  : t('mchose.specSwitchArchLabel', '轴体类型')}
              </div>
              <div className="font-mono font-semibold text-[var(--text-primary)] mt-0.5">
                {isMagnetic
                  ? '0.001 mm (Berserk 3.0)'
                  : t('mchose.specMechanicalSwitchVal', '机械轴 · 客制化热插拔')}
              </div>
            </div>
            <div className="p-2.5 rounded-[14px] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
              <div className="text-[10.5px] text-[var(--text-muted)]">
                {t('mchose.specOnboardStorage', '板载存储与宏区')}
              </div>
              <div className="font-mono font-semibold text-[var(--text-primary)] mt-0.5">
                {profileCount} Profiles · 16 Macros
              </div>
            </div>
          </div>

          {deviceInfo?.buildDate && (
            <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5 pt-1">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
              <span>Firmware Build: {deviceInfo.buildDate}</span>
            </div>
          )}
        </div>

        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`${cardCls} space-y-2.5 rounded-[20px]`}
        >
          <div className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-[var(--accent-color)]" />
            <span>{t('mchose.usageGuideTitle', '使用与驱动共存提示')}</span>
          </div>
          <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
              <span>
                {t(
                  'mchose.usageGuideItem1',
                  '查看设备状态时可与官方 M HUB 共存；写入修改触发、灯光、改键或宏参数前，建议退出后台 M HUB 避免通道占用。'
                )}
              </span>
            </li>
            {isMagnetic && (
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] mt-1.5 shrink-0" />
                <span>
                  {t(
                    'mchose.usageGuideItem2',
                    '更换磁轴或开启 0.001mm 狂暴模式 3.0 后，请使用侧栏底部「全键消磁校准」重新标定零点与触底极值。'
                  )}
                </span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
              <span>
                {t(
                  'mchose.usageGuideItem3',
                  '所有参数改动均直接写入键盘板载内存，拔线或更换电脑后依然保持生效。'
                )}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {supports16k && (
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`${cardCls} rounded-[20px] flex items-center justify-between gap-4 flex-wrap`}
        >
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <Usb className="w-4 h-4 text-[var(--accent-color)]" />
              <span>{t('mchose.settings16kDriverTitle', '16KHz USB 3.0 高回报率驱动工具')}</span>
              {deviceInfo?.isReportRateEnhanced && (
                <Badge variant="success" size="sm">
                  {t('mchose.highRateReadyBadge', '已就绪')}
                </Badge>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {t(
                'mchose.settings16kDriverDesc',
                '开启 16KHz 超高回报率前，请连接主板 USB 3.0 接口并运行配套驱动安装包（16k-USB3.0.exe）'
              )}
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            loading={isLaunchingDriver}
            onClick={handleInstallHighRateDriver}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            {t('mchose.install16kDriverBtn', '安装 16K USB3.0 驱动')}
          </Button>
        </div>
      )}

      <div
        data-lg3-surface={isLg3 ? 'inset' : undefined}
        className={`${
          isLg3 ? 'lg3-inset-card p-4' : 'af-lg-card p-4 border border-rose-500/25'
        } rounded-[20px] flex items-center justify-between gap-4 flex-wrap`}
      >
        <div className="min-w-0">
          <div className="text-[13.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4 text-rose-500" />
            <span>{t('mchose.factoryResetTitle')}</span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {t('mchose.factoryResetDesc', { slot: activeProfile + 1 })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => setResetScope('current')}
          >
            {t('mchose.resetCurrentSlot', { slot: activeProfile + 1 })}
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={isBusy}
            onClick={() => setResetScope('all')}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            {t('mchose.resetAllSlots')}
          </Button>
        </div>
      </div>

      <Modal
        open={resetScope !== null}
        onClose={() => setResetScope(null)}
        title={t('mchose.factoryResetConfirmTitle')}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              {resetScope === 'all'
                ? t('mchose.factoryResetAllBody')
                : t('mchose.factoryResetSlotBody', { slot: activeProfile + 1 })}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setResetScope(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={isBusy}
              onClick={async () => {
                const scope = resetScope === 'all' ? 'All' : 'Current';
                setResetScope(null);
                await onFactoryReset?.(scope);
              }}
            >
              {t('common.confirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
