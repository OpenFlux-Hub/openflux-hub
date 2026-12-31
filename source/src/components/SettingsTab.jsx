import React, { useState, useEffect, useMemo } from 'react';
import {
  Settings2,
  AlertCircle,
  RotateCcw,
  DownloadCloud,
  Power,
  Cpu,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
  ArrowUpCircle,
  Lightbulb,
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { keyboardService } from '../services/keyboardService';
import { updaterService } from '../services/updaterService';
import { checkKeyboardFirmwareUpdate, VENDOR_FIRMWARE_CHANNELS } from '../services/firmwareService';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';

export default function SettingsTab({ 
  deviceProfile, 
  firmwareVersion = 'V1.0.0',
  hardwareInfo = null,
  hardwareFeatures = null,
  device = null,
  onOpenDevLab = () => {},
}) {
  const { addToast } = useToast();
  const { t } = useI18n();

  // 设备维护
  const [isRestarting, setIsRestarting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [isRescuing, setIsRescuing] = useState(false);
  const [showRescueSuccessModal, setShowRescueSuccessModal] = useState(false);

  // 键盘硬件固件升级 (官方通道与原厂源)
  const [isCheckingFw, setIsCheckingFw] = useState(false);
  const [fwCheckResult, setFwCheckResult] = useState(null);

  // 7次点击进入开发者后台
  const [devClickCount, setDevClickCount] = useState(0);

  const shortName = deviceProfile?.shortName || t('deviceSettings.defaultDevice', '设备');

  // 规整配列规格展示：彻底杜绝多层括号、重复拼接按键数与硬编码错误
  const formattedLayoutSpec = useMemo(() => {
    const raw = String(deviceProfile?.layoutName || t('deviceSettings.standardLayout', '标准配列')).trim();
    // 1. 去除所有末尾或内部重复追加的 (xx键) / (xx keys) / (xxK)
    const cleanBaseName = raw.replace(/[\(（]\s*\d+\s*(?:键|keys?|k)\s*[\)）]/gi, '').trim();

    // 2. 获取最真实权威的键数
    let count = (Array.isArray(deviceProfile?.keys) && deviceProfile.keys.length > 0)
      ? deviceProfile.keys.length
      : (deviceProfile?.totalKeyCount || deviceProfile?.keyCount || null);

    if (!count && deviceProfile?.layout) {
      const parsed = parseInt(String(deviceProfile.layout).replace(/[^\d]/g, ''), 10);
      if (!isNaN(parsed) && parsed > 0) count = parsed;
    }

    if (!count) {
      const match = raw.match(/\d+/);
      if (match) count = parseInt(match[0], 10);
    }

    const unit = t('common.keysUnit', '键');
    if (count) {
      return `${cleanBaseName || raw} (${count}${unit})`;
    }
    return cleanBaseName || raw;
  }, [deviceProfile, t]);

  const openExternalLink = (url) => {
    if (!url) return;
    if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
      window.electronAPI.openExternalUrl(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // 检查键盘硬件底层固件 (向官方 api.sparklinkplayjoy.com 查询)
  const handleCheckFirmware = async () => {
    setIsCheckingFw(true);
    setFwCheckResult(null);
    try {
      const vId = device?.vendorId || deviceProfile?.vendorId || 0x1ca6;
      const pId = device?.productId || deviceProfile?.productId || 0x1c24;
      const bId = hardwareInfo?.boardId || '0';
      const curVer = hardwareInfo?.appVersion || firmwareVersion || '0.1.0';

      const res = await checkKeyboardFirmwareUpdate({
        vendorId: vId,
        productId: pId,
        boardId: bId,
        currentFirmwareVersion: curVer,
      });

      setFwCheckResult(res);
      if (res.hasUpdate) {
        addToast({
          message: t('deviceSettings.fwNewVerToast', { ver: res.latestVersion }),
          type: 'info',
        });
      } else if (res.success) {
        addToast({
          message: res.message || t('deviceSettings.fwUpToDateToast', '当前键盘硬件固件已是最新版本'),
          type: 'success',
        });
      } else {
        addToast({
          message: t('deviceSettings.fwQueryFeedbackToast', { msg: res.message }),
          type: 'warning',
        });
      }
    } catch (err) {
      addToast({ message: t('deviceSettings.fwCheckErrorToast', { error: err.message }), type: 'error' });
    } finally {
      setIsCheckingFw(false);
    }
  };

  // 点击版本触发开发者后台 (连续点击 7 次)
  const handleVersionClick = () => {
    const nextCount = devClickCount + 1;
    setDevClickCount(nextCount);
    if (nextCount >= 7) {
      setDevClickCount(0);
      addToast({ message: t('deviceSettings.devModeEnteredToast', '已触发开发者模式，正在打开硬件实验室后台...'), type: 'info' });
      onOpenDevLab();
    } else if (nextCount >= 3) {
      addToast({ message: t('deviceSettings.devModeCountdownToast', { count: 7 - nextCount }), type: 'info' });
    }
  };

  // 恢复出厂 (增加 5 秒冷却防重入)
  const [restoreCooldown, setRestoreCooldown] = useState(0);
  const handleRestoreFactory = async () => {
    if (isRestoring || restoreCooldown > 0) return;
    setIsRestoring(true);
    setRestoreCooldown(5);
    try {
      await keyboardService.finishCalibration();
      const ok = await keyboardService.restoreFactory('All');
      addToast({
        message: ok 
          ? t('deviceSettings.restoreSuccessToast', { name: shortName })
          : t('deviceSettings.restoreWarnToast', '已尝试重置，若无法完全恢复请拔下 USB 重新插上。'),
        type: ok ? 'success' : 'warning',
      });
    } catch (e) {
      addToast({ message: t('deviceSettings.restoreFailToast', '执行恢复出厂失败，请检查设备连接。'), type: 'error' });
    } finally {
      setIsRestoring(false);
      const timer = setInterval(() => {
        setRestoreCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  // 急救恢复 (增加严格冷却防抖，杜绝连击重入)
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const handleEmergencyRecovery = async () => {
    if (isRecovering || cooldownSeconds > 0) return;
    setIsRecovering(true);
    setCooldownSeconds(5);
    try {
      await keyboardService.emergencyInputRecovery();
      addToast({
        message: t('deviceSettings.emergencySuccessToast', '急救指令已下发：已强制退出校准挂起状态并恢复按键输入'),
        type: 'success',
      });
    } catch (e) {
      addToast({ message: t('deviceSettings.emergencyFailToast', '急救执行异常，请重新插拔键盘 USB 线缆。'), type: 'warning' });
    } finally {
      setIsRecovering(false);
      const timer = setInterval(() => {
        setCooldownSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  // 软重启
  const handleRestartDevice = async () => {
    setIsRestarting(true);
    try {
      const lastVendorId = keyboardService.device?.vendorId;
      const lastProductId = keyboardService.device?.productId;
      const lastProductName = keyboardService.device?.productName;

      await keyboardService.finishCalibration();
      if (keyboardService.sdk && typeof keyboardService.sdk.highPollingRateReset === 'function') {
        await keyboardService.sdk.highPollingRateReset().catch(() => {});
      }
      addToast({ message: t('deviceSettings.restartingToast', { name: shortName }), type: 'info' });
      if (typeof keyboardService.handleRateChangeResetSequence === 'function') {
        keyboardService.handleRateChangeResetSequence({
          vendorId: lastVendorId,
          productId: lastProductId,
          productName: lastProductName
        });
      }
    } catch (e) {
      // ignore
    } finally {
      setTimeout(() => setIsRestarting(false), 1600);
    }
  };

  // 重载出厂磁轴标定校准 (救砖复活，增加 5 秒冷却防重入)
  const [rescueCooldown, setRescueCooldown] = useState(0);
  const handleRescueKeyboard = async () => {
    if (!keyboardService.connected) {
      addToast({
        message: t('deviceSettings.notConnectedRescue', '未连接键盘！请先通过 USB 数据线接入打不了字的键盘。'),
        type: 'warning',
      });
      return;
    }
    if (isRescuing || rescueCooldown > 0) return;
    setIsRescuing(true);
    setRescueCooldown(5);
    try {
      const res = await keyboardService.restoreFactoryCalibration();
      if (res && res.success) {
        addToast({
          message: t('deviceSettings.rescueSuccessToast', '【救砖成功】出厂磁轴标定参数已重载，按键打字已完全复原！'),
          type: 'success',
        });
        setShowRescueSuccessModal(true);
      } else {
        addToast({
          message: t('deviceSettings.rescueFailToast', '重载出厂校准失败，亦可长按键盘物理 Fn + Space 3秒执行硬件恢复'),
          type: 'error',
        });
      }
    } catch (err) {
      addToast({
        message: t('deviceSettings.rescueErrorToast', { error: err.message || String(err) }),
        type: 'error',
      });
    } finally {
      setIsRescuing(false);
      const timer = setInterval(() => {
        setRescueCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  // 统一硬件操作二次确认与警示弹窗状态
  const [confirmModal, setConfirmModal] = useState(null);

  const openConfirmModal = (actionType) => {
    if (!keyboardService.connected) {
      addToast({
        message: t('deviceSettings.connectFirst', '未连接键盘！请先通过 USB 数据线连接键盘设备。'),
        type: 'warning',
      });
      return;
    }

    if (actionType === 'emergency') {
      if (isRecovering || cooldownSeconds > 0) {
        addToast({ message: t('deviceSettings.emergencyCooldownToast', { sec: cooldownSeconds }), type: 'info' });
        return;
      }
      setConfirmModal({
        level: 'warning',
        badge: t('deviceSettings.modal.emergencyBadge', '应急救援'),
        title: t('deviceSettings.modal.emergencyTitle', '确认执行按键无法输入急救？'),
        subtitle: t('deviceSettings.modal.emergencySubtitle', '适用场景与安全说明：'),
        points: [
          t('deviceSettings.modal.emergencyP1', '适用场景：键盘此前进入过校准但中途退出、误触进入锁死模式、或打字完全无响应。'),
          t('deviceSettings.modal.emergencyP2', '执行动作：严格下发官方 calibrationEnd 释放指令，解除键盘硬件的按键上报锁定，并重置推荐行程 (0.40mm)。'),
          t('deviceSettings.modal.emergencyP3', '安全保证：仅在单片机运行态解除锁定，绝不强刷 Flash 扇区，不会损伤键盘主控。'),
          t('deviceSettings.modal.emergencyP4', '操作提示：执行期间请保持 USB 数据线稳固连接，执行后即可直接打字测试。')
        ],
        confirmText: t('deviceSettings.modal.emergencyConfirm', '确认执行急救'),
        action: handleEmergencyRecovery,
      });
    } else if (actionType === 'restoreFactory') {
      if (isRestoring || restoreCooldown > 0) {
        addToast({ message: t('deviceSettings.restoreCooldownToast', { sec: restoreCooldown }), type: 'info' });
        return;
      }
      setConfirmModal({
        level: 'danger',
        badge: t('deviceSettings.modal.restoreBadge', '高危清空'),
        title: t('deviceSettings.modal.restoreTitle', '危险操作：确认恢复出厂设置？'),
        subtitle: t('deviceSettings.modal.restoreSubtitle', '不可逆清空警示：'),
        points: [
          t('deviceSettings.modal.restoreP1', '不可逆数据清空：此操作将全量擦除板载 Flash 芯片中的所有用户自定义数据，包括自定义灯效、改键映射、快捷指令（宏）与磁轴 AP/RT 性能参数，全部复位为原厂预设。'),
          t('deviceSettings.modal.restoreP2', '硬件重置周期：下发指令后单片机需要 200ms 以上时间重写 Flash 扇区，期间严禁拔掉 USB 数据线、关闭驱动或连续狂点。'),
          t('deviceSettings.modal.restoreP3', '替代建议：若仅是按键无响应，请优先使用【按键无法输入急救】或【重载出厂校准】，无需清空您的全部个性化配置。')
        ],
        confirmText: t('deviceSettings.modal.restoreConfirm', '确认清空并恢复出厂'),
        action: handleRestoreFactory,
      });
    } else if (actionType === 'restart') {
      if (isRestarting) {
        addToast({ message: t('deviceSettings.restartingWaitToast', '正在软重启中，请稍候...'), type: 'info' });
        return;
      }
      setConfirmModal({
        level: 'info',
        badge: t('deviceSettings.modal.restartBadge', '设备复位'),
        title: t('deviceSettings.modal.restartTitle', '确认软重启键盘主控芯片？'),
        subtitle: t('deviceSettings.modal.restartSubtitle', '复位与重连说明：'),
        points: [
          t('deviceSettings.modal.restartP1', '适用场景：键盘通信队列卡顿、灯效假死、或切换回报率后未及时重枚举 USB。'),
          t('deviceSettings.modal.restartP2', '执行动作：驱动将向键盘发送软件复位信号并重新触发操作系统的 USB 描述符枚举与握手。'),
          t('deviceSettings.modal.restartP3', '短暂闪断：执行时键盘灯效将短暂熄灭 1~2 秒，随后自动重新加载，驱动会自动重新连接。'),
          t('deviceSettings.modal.restartP4', '操作提示：执行期间请保持数据线平稳连接，无需拔线。')
        ],
        confirmText: t('deviceSettings.modal.restartConfirm', '确认软重启'),
        action: handleRestartDevice,
      });
    } else if (actionType === 'rescue') {
      if (isRescuing || rescueCooldown > 0) {
        addToast({ message: t('deviceSettings.rescueCooldownToast', { sec: rescueCooldown }), type: 'info' });
        return;
      }
      setConfirmModal({
        level: 'warning',
        badge: t('deviceSettings.modal.rescueBadge', '核心救砖'),
        title: t('deviceSettings.modal.rescueTitle', '救砖确认：从只读备份区重载出厂标定？'),
        subtitle: t('deviceSettings.modal.rescueSubtitle', '传感器零点基准重载说明：'),
        points: [
          t('deviceSettings.modal.rescueP1', '适用场景：因第三方工具写入脏零点、校准未完成即被错误烧录 Flash、或设备在官方驱动显示“未知设备”导致全键无响应（全 0 行程）。'),
          t('deviceSettings.modal.rescueP2', '执行动作：严格调用官方 GFSRestore("Calibration") 接口，从单片机只读备份扇区中恢复出厂传感器零点基准。'),
          t('deviceSettings.modal.rescueP3', '结果预期：重载后按键敲击将立即复活，此操作耗时极短且具备 5 秒安全冷却保护。'),
          t('deviceSettings.modal.rescueP4', '关键操作：【必须物理断电】写入完成后，必须拔掉 USB 数据线断电静置 5 秒（等待主板电容彻底放电），再重新插回电脑以完成冷启动。')
        ],
        confirmText: t('deviceSettings.modal.rescueConfirm', '确认重载出厂标定'),
        action: handleRescueKeyboard,
      });
    }
  };

  return (
    <div className="panel-operation af-lg-panel af-squircle flex-1">
      <div className="operation-columns">

        {/* 左列：键盘硬件底层固件 (IAP/DFU) */}
        <div className="col space-y-4">

          {/* 键盘硬件底层固件升级 (IAP/DFU) */}
          <div className="section-box af-lg-card af-squircle p-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="section-title flex items-center text-sm font-semibold text-[var(--text-primary)] shrink-0">
                <Cpu className="w-4 h-4 mr-1.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                <span>{t('deviceSettings.firmwareUpgrade', '键盘硬件固件升级')}</span>
              </h3>
              <Badge variant="accent" size="sm" className="font-mono whitespace-nowrap shrink-0">
                {t('deviceSettings.mcuFirmware', { ver: hardwareInfo?.appVersion || firmwareVersion })}
              </Badge>
            </div>

            {/* 固件来源与权威声明 */}
            <div className="af-lg-subcard p-3 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{t('deviceSettings.securityNoticeTitle', '固件来源声明与安全通道')}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {t('deviceSettings.securityNoticeDesc')}
              </p>
              <div className="pt-2 border-t border-[var(--border-hairline)] text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" strokeWidth={1.75} />
                <span>{t('deviceSettings.tipTitle', '温馨建议：')}{t('deviceSettings.tipDesc')}</span>
              </div>
            </div>

            {/* 当前硬件参数信息 */}
            <div className="af-lg-subcard grid grid-cols-2 gap-2 text-xs text-[var(--text-secondary)] p-3 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] font-medium">
              <div className="truncate">{t('deviceSettings.modelLabel', '型号:')} <span className="text-[var(--text-primary)] font-semibold" title={device?.productName || deviceProfile?.name || t('common.defaultKeyboard', '客制化键盘')}>{device?.productName || deviceProfile?.name || t('common.defaultKeyboard', '客制化键盘')}</span></div>
              <div className="truncate">{t('deviceSettings.mcuIdLabel', '主板 ID:')} <span className="text-[var(--text-primary)] font-mono font-semibold">{hardwareInfo?.boardId || '0'}</span></div>
              <div className="truncate">{t('deviceSettings.pcbVerLabel', 'PCB 版本:')} <span className="text-[var(--text-primary)] font-semibold">{hardwareInfo?.pcbVersion || t('deviceSettings.standardVersion', '标准版')}</span></div>
              <div className="truncate">{t('deviceSettings.vidPidLabel', 'VID:PID:')} <span className="text-[var(--text-primary)] font-mono tabular-nums font-semibold">0x{((device?.vendorId || deviceProfile?.vendorId || 0x1ca6)).toString(16).toUpperCase()} : 0x{((device?.productId || deviceProfile?.productId || 0x1c24)).toString(16).toUpperCase()}</span></div>
            </div>

            {/* 操作按钮 (遵从安全规范禁用，不建议在第三方驱动内直接刷写，引导前往原厂官网) */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                disabled
                title={t('deviceSettings.fwCheckDisabledTitle', '固件更新建议优先前往键盘品牌原厂官网获取并更新，不建议在驱动软件内直接刷写')}
                icon={<RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />}
              >
                {t('deviceSettings.checkOfficialFw', '检查硬件固件更新')} ({t('deviceSettings.disabledGoOem', '已禁用 / 请前往原厂官网')})
              </Button>
            </div>

            {/* 固件查询反馈卡片 */}
            {fwCheckResult && (
              <div className="p-3 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] space-y-2 mt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">{t('deviceSettings.officialQueryResult', '官方查询结果：')}</span>
                  <span className="text-xs text-[var(--text-muted)] font-mono">{t('deviceSettings.sourcePrefix', '来源:')} {fwCheckResult.sourceName}</span>
                </div>

                {fwCheckResult.hasUpdate ? (
                  <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-[var(--accent-color)] flex items-center gap-1.5">
                        <ArrowUpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{t('deviceSettings.foundOfficialFw', { ver: fwCheckResult.latestVersion })}</span>
                      </div>
                      <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">{fwCheckResult.releaseDate}</span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {fwCheckResult.changelog}
                    </div>
                    {fwCheckResult.firmwareUrl && (
                      <div className="pt-1">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => openExternalLink(fwCheckResult.firmwareUrl)}
                          icon={<DownloadCloud className="w-3.5 h-3.5" strokeWidth={1.75} />}
                        >
                          {t('deviceSettings.downloadOfficialFwBin', '下载官方固件包 (.bin)')}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
                    <div className="space-y-0.5">
                      <div className="font-semibold">{fwCheckResult.message}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {t('deviceSettings.runningFactoryStableFw', '当前主控正在运行出厂稳定版本。若需特殊测试固件，可前往下方品牌原厂支持中心。')}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 品牌原厂固件渠道快捷入口 */}
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              <div className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {t('deviceSettings.oemSupportCenter', '硬件原厂固件支持中心：')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VENDOR_FIRMWARE_CHANNELS.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => openExternalLink(ch.url)}
                    className="text-xs px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors inline-flex items-center gap-1 cursor-pointer"
                    title={ch.desc}
                  >
                    <span>{ch.brand}</span>
                    <ExternalLink className="w-3 h-3 opacity-60" strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            </div>

            {/* 升级安全警示 */}
            <div className="p-2.5 rounded-[var(--radius-subcard)] bg-amber-500/8 border border-amber-500/20 flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400/90 leading-relaxed font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>
                <strong className="font-semibold">{t('deviceSettings.flashWarningTitle', '刷写安全警告：')}</strong>{t('deviceSettings.flashWarningDesc')}
              </span>
            </div>
          </div>

        </div>

        {/* 右列：设备维护与重置 */}
        <div className="col space-y-4">
          <div className="section-box af-lg-card af-squircle p-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] space-y-3">
            <div className="section-head">
              <h3 className="section-title flex items-center text-sm font-semibold text-[var(--text-primary)]">
                <Settings2 className="w-4 h-4 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                {t('deviceSettings.maintenanceTitle', '设备维护与应急重置')}
              </h3>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => openConfirmModal('emergency')}
                disabled={isRecovering || cooldownSeconds > 0}
                className="af-hover-card af-press w-full p-3 rounded-[var(--radius-subcard)] border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 text-left transition-colors text-amber-600 dark:text-amber-400 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[13px]">
                  <RotateCcw className={`w-4 h-4 text-amber-500 ${isRecovering ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                  <span>
                    {cooldownSeconds > 0 
                      ? `${t('deviceSettings.commandCooldown', '指令冷却中')} (${cooldownSeconds}s)...` 
                      : (isRecovering ? t('deviceSettings.emergencyRecovering', '正在急救恢复中...') : t('deviceSettings.emergencyResetTitle', '按键无法输入急救 (解除校准锁定 / 恢复按键响应)'))}
                  </span>
                </div>
                <div className="text-xs text-amber-700/80 dark:text-amber-300/90 mt-1 leading-relaxed">
                  {t('deviceSettings.emergencyResetDesc', '若打字无反应或误入锁死模式，点此一键释放锁定并恢复推荐键程 (0.40mm)')}
                </div>
              </button>

              <button
                type="button"
                onClick={() => openConfirmModal('restoreFactory')}
                disabled={isRestoring || restoreCooldown > 0}
                className="af-hover-card af-press w-full p-3 rounded-[var(--radius-subcard)] border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 text-left transition-colors text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[13px]">
                  <RotateCcw className="w-4 h-4 text-rose-500" strokeWidth={1.75} />
                  <span>
                    {restoreCooldown > 0
                      ? `${t('deviceSettings.commandCooldown', '指令冷却中')} (${restoreCooldown}s)...`
                      : (isRestoring ? t('deviceSettings.restoring', '正在复位中...') : t('deviceSettings.factoryResetTitle', '恢复出厂设置'))}
                  </span>
                </div>
                <div className="text-xs text-rose-600/90 dark:text-rose-300/90 mt-1 leading-relaxed">{t('deviceSettings.factoryResetDesc', '清空板载 Flash，复位全部性能与映射为出厂原生预设')}</div>
              </button>

              <button
                type="button"
                onClick={() => openConfirmModal('restart')}
                disabled={isRestarting}
                className="af-lg-subcard af-hover-card af-press w-full p-3 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] text-left transition-colors text-[var(--text-secondary)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[13px] text-[var(--text-primary)]">
                  <Power className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  <span>{isRestarting ? t('deviceSettings.restarting', '正在重启...') : t('deviceSettings.softRestartTitle', '软重启键盘主控')}</span>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{t('deviceSettings.softRestartDesc', '软复位主控芯片并重新加载 USB 枚举')}</div>
              </button>

              <button
                type="button"
                onClick={() => openConfirmModal('rescue')}
                disabled={isRescuing || rescueCooldown > 0}
                className="af-lg-subcard af-hover-card af-press w-full p-3 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] text-left transition-colors text-[var(--text-secondary)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-1.5 font-semibold text-[13px] text-[var(--text-primary)]">
                  <RotateCcw className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                  <span>
                    {rescueCooldown > 0
                      ? `${t('deviceSettings.commandCooldown', '指令冷却中')} (${rescueCooldown}s)...`
                      : (isRescuing ? t('deviceSettings.rescuing', '正在重载校准中...') : t('deviceSettings.rescueTitle', '重载出厂校准 (救砖复活)'))}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  {t('deviceSettings.rescueDesc', '强制从固件备份区重载磁轴标定参数，彻底解决按键无响应')}
                </div>
              </button>
            </div>
          </div>

          {/* 当前设备硬件出厂档案与 SN */}
          <div className="af-lg-card af-squircle p-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)]">
            <div className="flex items-center justify-between font-semibold text-sm text-[var(--text-primary)]">
              <div className="flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                <span>{t('deviceSettings.deviceHardwareParams', '当前设备出厂硬件参数与 SN')}</span>
              </div>
              {hardwareInfo?.sn && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(hardwareInfo.sn);
                    addToast({ message: t('deviceSettings.snCopiedToast', '硬件出厂 SN 码已复制到剪贴板'), type: 'success' });
                  }}
                  className="text-xs px-2.5 py-0.5 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] font-semibold transition-colors cursor-pointer"
                >
                  {t('deviceSettings.copySn', '复制 SN')}
                </button>
              )}
            </div>
            <div className="mt-2.5 space-y-1.5 text-xs text-[var(--text-secondary)]">
              <div>{t('deviceSettings.modelLabel', '型号:')} <span className="text-[var(--text-primary)] font-semibold">{device?.productName || deviceProfile?.name || t('common.defaultKeyboard', '客制化键盘')}</span></div>
              <div className="flex items-center gap-1">
                <span>{t('deviceSettings.snLabel', '硬件 SN:')}</span>
                <span className="font-mono text-[var(--accent-color)] font-semibold truncate select-all">{hardwareInfo?.sn || device?.serialNumber || '—'}</span>
              </div>
              <div>{t('deviceSettings.mcuVerLabel', '主控程序版本:')} <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">{hardwareInfo?.appVersion || firmwareVersion}</span></div>
              <div>{t('deviceSettings.pcbHardwareVer', 'PCB 硬件版本:')} <span className="font-mono text-[var(--text-primary)] font-semibold">{hardwareInfo?.pcbVersion || '—'}</span></div>
              <div>{t('deviceSettings.hardwareBoardId', '硬件主板 ID:')} <span className="font-mono text-[var(--text-primary)] font-semibold">{hardwareInfo?.boardId || '—'}</span></div>
              <div>{t('deviceSettings.layoutSpecLabel', '配列规格:')} <span className="text-[var(--text-primary)] font-medium">{formattedLayoutSpec}</span></div>
              <div>{t('deviceSettings.commInterfaceLabel', '通信接口:')} <span className="text-[var(--text-primary)] font-medium">{deviceProfile?.connectionLabel || t('deviceSettings.usbSpeedWired', 'USB 极速有线')}</span></div>
              <div>{t('deviceSettings.pollingRateMaxLabel', '回报率上限:')} <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">{deviceProfile?.maxPollingRate ? `${deviceProfile.maxPollingRate} Hz (0.125ms)` : '8000 Hz'}</span></div>
            </div>
          </div>

          {/* 驱动版本与开发者隐藏彩蛋入口 */}
          <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--text-secondary)] select-none">
            <span
              onClick={handleVersionClick}
              className="hover:text-[var(--accent-color)] transition-colors cursor-pointer font-mono font-medium"
              title={t('deviceSettings.devLabClickTip', '连续点击 7 次进入硬件实验室后台')}
            >
              {t('deviceSettings.driverVersion', { ver: updaterService.isCurrentVersionBeta() ? updaterService.getCurrentAppVersion() : `V${updaterService.getCurrentAppVersion()}` })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.__openGlobalSettings) {
                    window.__openGlobalSettings('updates');
                  }
                }}
                icon={<DownloadCloud className="w-3.5 h-3.5" strokeWidth={1.75} />}
                title={t('deviceSettings.softwareAndDbUpdate', '软件与适配库更新')}
              >
                {t('deviceSettings.softwareAndDbUpdate', '软件与适配库更新')}
              </Button>
            </div>
          </div>

        </div>

      </div>

      {/* 硬件操作二次确认与警示弹窗 */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => setConfirmModal(null)}
        size="md"
        ariaLabel={confirmModal?.title}
        title={
          confirmModal && (
            <span className="inline-flex items-center gap-2.5 min-w-0">
              {confirmModal.level === 'danger' ? (
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" strokeWidth={1.75} />
              ) : confirmModal.level === 'warning' ? (
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" strokeWidth={1.75} />
              ) : (
                <Power className="w-5 h-5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
              )}
              <span className="truncate">{confirmModal.title}</span>
              <Badge
                variant={confirmModal.level === 'danger' ? 'danger' : confirmModal.level === 'warning' ? 'warning' : 'accent'}
                size="sm"
              >
                {confirmModal.badge}
              </Badge>
            </span>
          )
        }
        footer={
          confirmModal && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfirmModal(null)}
              >
                {t('common.cancel', '取消')}
              </Button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmModal.action;
                  setConfirmModal(null);
                  if (typeof action === 'function') await action();
                }}
                className={`af-press h-8 px-4 rounded-[var(--radius-control)] text-xs font-semibold transition-[background-color,filter,scale] duration-150 cursor-pointer inline-flex items-center gap-1.5 ${
                  confirmModal.level === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : confirmModal.level === 'warning'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)]'
                }`}
              >
                <span>{confirmModal.confirmText}</span>
              </button>
            </>
          )
        }
      >
        {confirmModal && (
          <div className="space-y-4">
            {/* 警示与说明正文卡片 */}
            <div className={`text-xs leading-relaxed space-y-2.5 p-4 rounded-[var(--radius-subcard)] border ${
              confirmModal.level === 'danger'
                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                : confirmModal.level === 'warning'
                ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25'
                : 'bg-[var(--accent-soft)] text-[var(--text-primary)] border-[var(--accent-color)]/25'
            }`}>
              <div className="font-semibold flex items-center gap-1.5 pb-1">
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{confirmModal.subtitle}</span>
              </div>
              {confirmModal.points.map((pt, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="font-semibold shrink-0 leading-tight">•</span>
                  <span className="leading-relaxed">{pt}</span>
                </div>
              ))}
            </div>

            {/* 安全提示底部栏 */}
            <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 px-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={1.75} />
              <span>{t('deviceSettings.modal.sdkSafetyNote', '所有指令严格遵循官方 SDK 接口，具备硬件安全防护与冷却互斥。')}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* 救砖指令执行成功提示弹窗 */}
      <Modal
        open={showRescueSuccessModal}
        onClose={() => setShowRescueSuccessModal(false)}
        size="md"
        ariaLabel={t('deviceSettings.rescueSuccessTitle', '救砖指令执行成功')}
        title={
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
            <span>{t('deviceSettings.rescueSuccessTitle', '救砖指令执行成功')}</span>
          </span>
        }
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowRescueSuccessModal(false)}
          >
            {t('deviceSettings.rescueModalClose', '我已拔插断电，立即测试打字')}
          </Button>
        }
      >
        <div className="text-xs leading-relaxed text-[var(--text-secondary)] space-y-3 bg-[var(--surface-elevated)] p-4 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]">
          <div className="flex items-start gap-2">
            <span className="text-[var(--accent-color)] font-semibold shrink-0">•</span>
            <span>{t('deviceSettings.rescueModalPoint1', '磁轴标定基准数据已全量重置为硬件出厂默认值。')}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[var(--accent-color)] font-semibold shrink-0">•</span>
            <span>{t('deviceSettings.rescueModalPoint2', '单片机冷重启后即可完全恢复正常按键打字响应。')}</span>
          </div>

          {/* 关键物理拔插断电警示条 */}
          <div className="p-3 rounded-[var(--radius-subcard)] bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 space-y-1.5 mt-2">
            <div className="font-semibold flex items-center gap-1.5 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{t('deviceSettings.rescueModalPowerCycleTitle', '【关键断电提示】请务必执行物理拔插！')}</span>
            </div>
            <p className="text-[11px] leading-relaxed pl-5 text-[var(--text-secondary)]">
              {t('deviceSettings.rescueModalPowerCycleDesc', '磁轴传感器冷启动需要彻底断电。请立即拔掉键盘 USB 数据线，等待 5 秒（让主板滤波电容完全放电），然后再重新插回电脑，键盘即可彻底复原打字！')}
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
