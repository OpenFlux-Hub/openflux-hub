import React, { useState, useEffect, useRef, useContext } from 'react';
import { 
  Check, 
  CheckCircle2, 
  Info,
  Lock,
  AlertTriangle,
  RefreshCw,
  Download
} from 'lucide-react';
import { keyboardService } from '../services/keyboardService';
import { ALL_POLLING_RATE_METADATA } from '../constants/deviceProfiles';
import { resolveRtStabilityPreset, RT_STABILITY_TIER_GUIDE } from '../utils/rtStability';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { Card } from './ui/Card';
import { Switch } from './ui/Switch';
import { Badge } from './ui/Badge';
import { SegmentedPill } from './ui/SegmentedPill';
import { Slider } from './ui/Slider';
import { FloatingTooltip } from './ui/FloatingTooltip';
import { HairlineDivider } from './ui/LiquidGlass3Primitives';
import ThemeContext from '../theme/ThemeContext';

export default function PerformanceTab({ 
  pollingRate = 8000, 
  onPollingRateChange,
  deviceProfile,
  isConnected: isConnectedProp,
  deadzone = 0.04,
  bottomDeadzone = 0.05,
  stabilityModeEnabled: stabilityModeEnabledProp,
  onApplyStabilityDeadzone,
  rtStabilityEnabled: rtStabilityEnabledProp,
  rtStabilityValue: rtStabilityValueProp,
  onApplyRtStability,
  onOpenUsb3Prompt
}) {
  const { addToast } = useToast();
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';

  // 判断当前设备是否具备 32K / 16K 硬件支持能力 (如前行者 ES68 破晓、32K 极速方案芯片等)
  const has32kHardware = !!(
    deviceProfile?.hardwareMaxPollingRate >= 16000 ||
    deviceProfile?.hardRateCeiling >= 16000 ||
    deviceProfile?.maxPollingRate >= 16000 ||
    (Array.isArray(deviceProfile?.supportedPollingRates) &&
      (deviceProfile.supportedPollingRates.includes(32000) ||
        deviceProfile.supportedPollingRates.includes(16000))) ||
    deviceProfile?.features?.['32K极速方案'] ||
    deviceProfile?.features?.rt32k ||
    (deviceProfile?.model || deviceProfile?.name || '').toUpperCase().includes('ES68') ||
    (deviceProfile?.shortName || '').toUpperCase().includes('ES68')
  );

  // 根据当前连接的设备动态确定最大支持回报率与可用档位 (DV63 封顶 8KHz)
  const maxPollingRate = deviceProfile?.maxPollingRate || 8000;
  const supportedRatesList = deviceProfile?.supportedPollingRates || [1000, 2000, 4000, 8000];

  // 若硬件支持 32K 方案，保留 32KHz (32000) 与 16KHz (16000) 供用户切换或引导安装 USB 3.0 专用驱动
  const effectiveSupportedRates = has32kHardware
    ? Array.from(new Set([32000, 16000, ...supportedRatesList]))
    : supportedRatesList;

  const availableRateItems = ALL_POLLING_RATE_METADATA.filter(
    (item) => effectiveSupportedRates.includes(item.val) && (has32kHardware || item.val <= maxPollingRate)
  );
  const highRateItems = availableRateItems.filter((item) => item.requiresUsb3);
  const standardRateItems = availableRateItems.filter((item) => !item.requiresUsb3);

  const resolveIsUsb3 = (usbStatus) => {
    if (!usbStatus || typeof usbStatus !== 'object') return false;
    if (usbStatus.needInstallDriver === true) return false;
    const modeStr = String(usbStatus.mode ?? '').toUpperCase();
    const isUsb2Mode = usbStatus.mode === 0 || modeStr === 'USB2_0';
    const isUsb3Mode =
      usbStatus.mode === 1 ||
      usbStatus.mode === 2 ||
      usbStatus.mode === 3 ||
      modeStr.startsWith('USB3');
    // SDK v2: driverStatus 2/3 表示 USB 3.0 驱动枚举成功；driverStatus === 1 仅基础 USB 枚举，USB 2.0 模式下不得解锁 32K/16K
    const driverOk =
      usbStatus.driverStatus === 3 ||
      usbStatus.driverStatus === 2 ||
      (usbStatus.driverStatus === 1 && !usbStatus.needInstallDriver && !isUsb2Mode && usbStatus.mode != null);
    return driverOk || isUsb3Mode;
  };

  // USB 3.0 驱动就绪状态 (由硬件 getUSBModeStatus 动态判定，未就绪时灰显禁用 32K/16K 胶囊)
  const [isUsb3Unlocked, setIsUsb3Unlocked] = useState(() => resolveIsUsb3(keyboardService.usbModeStatus));
  const [hoveredLockedRate, setHoveredLockedRate] = useState(null);
  const [showPollingTooltip, setShowPollingTooltip] = useState(false);

  const effectiveMaxPollingRate =
    has32kHardware && isUsb3Unlocked
      ? Math.max(maxPollingRate, deviceProfile?.hardwareMaxPollingRate || 32000, deviceProfile?.hardRateCeiling || 32000, 32000)
      : maxPollingRate;

  // 1. 休眠设置 (0 表示永不休眠)
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [neverSleep, setNeverSleep] = useState(true);

  // 2. 回报率设置 (Hz) (受限于当前设备硬件上限与 USB 3.0 就绪状态)
  const [currentRate, setCurrentRate] = useState(() => Math.min(pollingRate || 8000, effectiveMaxPollingRate));

  useEffect(() => {
    if (pollingRate) {
      const clamped = Math.min(pollingRate, effectiveMaxPollingRate);
      setCurrentRate(clamped);
    }
  }, [pollingRate, effectiveMaxPollingRate]);

  // 3. 按键防抖优化开关
  const [debounceEnabled, setDebounceEnabled] = useState(false);

  // 4. RT稳定性设置 (1~15 级软件复合档位：硬件防抖 + 底层保底死区 + RT 下限)
  const [rtStabilityEnabled, setRtStabilityEnabled] = useState(() => Boolean(rtStabilityEnabledProp));
  const [rtStabilityValue, setRtStabilityValue] = useState(() => resolveRtStabilityPreset(rtStabilityValueProp ?? 5).level);
  const [isRtStabilityBusy, setIsRtStabilityBusy] = useState(false);
  const [showRtStabilityTooltip, setShowRtStabilityTooltip] = useState(false);

  useEffect(() => {
    if (typeof rtStabilityEnabledProp === 'boolean') {
      setRtStabilityEnabled(rtStabilityEnabledProp);
    }
  }, [rtStabilityEnabledProp]);
  useEffect(() => {
    if (typeof rtStabilityValueProp === 'number') {
      setRtStabilityValue(resolveRtStabilityPreset(rtStabilityValueProp).level);
    }
  }, [rtStabilityValueProp]);

  // 5. 稳定性模式 (防误触：隐藏式 0.10mm 保底死区，死区面板显示值不变，底层写入硬件时自动按 max(逻辑死区, 0.10mm) 兜底)
  const [antiMisfireEnabled, setAntiMisfireEnabled] = useState(() => Boolean(stabilityModeEnabledProp));
  const [isStabilityBusy, setIsStabilityBusy] = useState(false);

  useEffect(() => {
    if (typeof stabilityModeEnabledProp === 'boolean') {
      setAntiMisfireEnabled(stabilityModeEnabledProp);
    }
  }, [stabilityModeEnabledProp]);

  // 6. Win键锁定
  const [winLockEnabled, setWinLockEnabled] = useState(false);
  const [winLockMode, setWinLockMode] = useState('remap'); // 'hardware' | 'remap'

  // 7. 切换为Mac模式
  const [macModeEnabled, setMacModeEnabled] = useState(false);

  // 8. 自适应动态校准2.0
  const [dynamicCalibrationEnabled, setDynamicCalibrationEnabled] = useState(true);

  // 响应式跟踪真实硬件连接状态（杜绝 useEffect 直接依赖可变对象属性 keyboardService.connected 失效）
  const [hwConnected, setHwConnected] = useState(() => Boolean(isConnectedProp ?? keyboardService.connected));
  useEffect(() => {
    if (typeof isConnectedProp === 'boolean') {
      setHwConnected(isConnectedProp);
    }
  }, [isConnectedProp]);
  useEffect(() => {
    const unsub = keyboardService.subscribe((state) => {
      setHwConnected(Boolean(state?.connected));
    });
    return unsub;
  }, []);

  // 休眠时间防抖 200ms 自动实时写入硬件；硬件回读同步时跳过反向回写
  const sleepTimerRef = useRef(null);
  const isInitialSleepMount = useRef(true);
  const skipNextSleepWriteRef = useRef(false);
  const loadedPrefsDeviceRef = useRef(null);

  const deviceKey = deviceProfile?.id || deviceProfile?.model || 'default';

  // 首次连接或切换设备时从硬件加载当前性能状态与模式
  useEffect(() => {
    let cancelled = false;
    if (!hwConnected || !keyboardService.connected) {
      setIsUsb3Unlocked(false);
      return () => {
        cancelled = true;
      };
    }
    const fetchBoardPerformance = async () => {
      try {
        const usbStatus = await keyboardService.getUSBModeStatus();
        if (!cancelled) setIsUsb3Unlocked(resolveIsUsb3(usbStatus || keyboardService.usbModeStatus));
      } catch (e) {
        if (!cancelled) setIsUsb3Unlocked(resolveIsUsb3(keyboardService.usbModeStatus));
      }
      try {
        const sleepTime = await keyboardService.getLightingSleepTime();
        if (!cancelled && typeof sleepTime === 'number') {
          skipNextSleepWriteRef.current = true;
          setSleepMinutes(sleepTime);
          setNeverSleep(sleepTime === 0);
        }
      } catch (e) {}

      try {
        const shake = await keyboardService.getShakeOptimization();
        if (!cancelled && typeof shake === 'boolean') {
          setDebounceEnabled(shake);
        }
      } catch (e) {}

      try {
        const sys = await keyboardService.getSystemType();
        if (!cancelled && sys) {
          setMacModeEnabled(sys === 'MAC');
        }
      } catch (e) {}

      try {
        const winLocked = await keyboardService.getWinLockState();
        if (!cancelled && typeof winLocked === 'boolean') {
          setWinLockEnabled(winLocked);
          setWinLockMode(keyboardService.isHardwareWinLock() ? 'hardware' : 'remap');
        }
      } catch (e) {}
    };
    fetchBoardPerformance();
    return () => {
      cancelled = true;
    };
  }, [hwConnected, deviceKey]);

  // 读取已保存的设备偏好设置（切设备先加载并锁定当前 deviceKey，避免旧设备 state 反向覆盖新设备）
  useEffect(() => {
    loadedPrefsDeviceRef.current = null;
    try {
      const saved = localStorage.getItem(`perf_prefs_${deviceKey}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.rtStabilityEnabled === 'boolean') setRtStabilityEnabled(parsed.rtStabilityEnabled);
        if (typeof parsed.rtStabilityValue === 'number') setRtStabilityValue(parsed.rtStabilityValue);
        if (typeof parsed.antiMisfireEnabled === 'boolean') {
          setAntiMisfireEnabled(parsed.antiMisfireEnabled);
        } else if (typeof stabilityModeEnabledProp === 'boolean') {
          setAntiMisfireEnabled(stabilityModeEnabledProp);
        } else {
          setAntiMisfireEnabled(false);
        }
        if (typeof parsed.winLockEnabled === 'boolean') setWinLockEnabled(parsed.winLockEnabled);
        if (typeof parsed.dynamicCalibrationEnabled === 'boolean') setDynamicCalibrationEnabled(parsed.dynamicCalibrationEnabled);
      } else {
        setRtStabilityEnabled(Boolean(rtStabilityEnabledProp));
        setRtStabilityValue(resolveRtStabilityPreset(rtStabilityValueProp ?? 5).level);
        setAntiMisfireEnabled(Boolean(stabilityModeEnabledProp));
        setWinLockEnabled(false);
      }
    } catch (e) {}
    loadedPrefsDeviceRef.current = deviceKey;
  }, [deviceKey]);

  // 配置项发生变动时自动实时持久化保存（仅当当前 deviceKey 已完成加载后才写入，杜绝切设备污染）
  useEffect(() => {
    if (loadedPrefsDeviceRef.current !== deviceKey) return;
    try {
      localStorage.setItem(`perf_prefs_${deviceKey}`, JSON.stringify({
        rtStabilityEnabled,
        rtStabilityValue,
        antiMisfireEnabled,
        winLockEnabled,
        dynamicCalibrationEnabled
      }));
    } catch (e) {}
  }, [deviceKey, rtStabilityEnabled, rtStabilityValue, antiMisfireEnabled, winLockEnabled, dynamicCalibrationEnabled]);

  useEffect(() => {
    if (isInitialSleepMount.current) {
      isInitialSleepMount.current = false;
      return;
    }
    if (skipNextSleepWriteRef.current) {
      skipNextSleepWriteRef.current = false;
      return;
    }
    if (!hwConnected || !keyboardService.connected) return;
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    sleepTimerRef.current = setTimeout(async () => {
      const minutes = neverSleep ? 0 : sleepMinutes;
      await keyboardService.setLightingSleepTime(minutes);
    }, 200);
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    };
  }, [sleepMinutes, neverSleep, hwConnected]);

  // 防抖开关即时写入硬件与闪存
  const handleDebounceToggle = async (val) => {
    setDebounceEnabled(val);
    if (keyboardService.connected) {
      await keyboardService.setShakeOptimization(val);
    }
    addToast({
      message: val
        ? t('performance.debounceEnabledToast', '已开启按键防抖优化')
        : t('performance.debounceDisabledToast', '已关闭按键防抖优化'),
      type: 'success',
      duration: 2000,
    });
  };

  // RT 稳定性 1~15 级软件复合档位切换 / 滑块确认下发
  const commitRtStability = async (nextEnabled, nextLevel) => {
    if (isRtStabilityBusy) return;
    const preset = resolveRtStabilityPreset(nextLevel);
    setIsRtStabilityBusy(true);
    setRtStabilityEnabled(nextEnabled);
    setRtStabilityValue(preset.level);
    try {
      if (typeof onApplyRtStability === 'function') {
        const res = await onApplyRtStability(nextEnabled, preset.level);
        if (res && res.success) {
          if (nextEnabled) {
            setDebounceEnabled(preset.shakeOptimization);
          }
          addToast({
            message: nextEnabled
              ? `RT 稳定性已设为 ${preset.level} 档（${preset.tierLabel}）`
              : '已关闭 RT 稳定性设置',
            type: res.hardwareWritten ? 'success' : 'info',
            duration: 2000,
          });
        } else {
          addToast({
            message: 'RT 稳定性档位写入硬件失败，请检查设备连接后重试',
            type: 'warning',
            duration: 2400,
          });
        }
      }
    } catch (err) {
      addToast({
        message: `设置 RT 稳定性异常: ${err?.message || String(err)}`,
        type: 'error',
      });
    } finally {
      setIsRtStabilityBusy(false);
    }
  };

  // 稳定性模式 (防误触)：隐藏式 0.10mm 死区保底，不改变死区面板数值，仅在底层下发键盘时按 max(逻辑死区, 0.10mm) 写入
  const handleAntiMisfireToggle = async (val) => {
    if (isStabilityBusy) return;
    setIsStabilityBusy(true);
    setAntiMisfireEnabled(val);
    try {
      if (typeof onApplyStabilityDeadzone === 'function') {
        const res = await onApplyStabilityDeadzone(val);
        if (res && res.success) {
          addToast({
            message: val
              ? t('performance.antiMisfireEnabledToast', '已开启稳定性模式 (防误触)')
              : t('performance.antiMisfireDisabledToast', '已关闭稳定性模式 (防误触)'),
            type: res.hardwareWritten ? 'success' : 'info',
            duration: 2000,
          });
        } else {
          setAntiMisfireEnabled(!val);
          addToast({
            message: '稳定性模式写入硬件失败，请检查设备连接后重试',
            type: 'warning',
            duration: 2400,
          });
        }
      } else {
        addToast({
          message: val
            ? t('performance.antiMisfireEnabledToast', '已开启稳定性模式 (防误触)')
            : t('performance.antiMisfireDisabledToast', '已关闭稳定性模式 (防误触)'),
          type: 'info',
          duration: 2000,
        });
      }
    } catch (err) {
      setAntiMisfireEnabled(!val);
      addToast({
        message: `切换稳定性模式异常: ${err?.message || String(err)}`,
        type: 'error',
      });
    } finally {
      setIsStabilityBusy(false);
    }
  };

  const [isWinLockBusy, setIsWinLockBusy] = useState(false);

  // Win 键锁定处理：板载改键硬屏蔽，100%生效；绝不触碰灯光指令，杜绝任何灭灯或颜色丢失！
  const handleWinLockToggle = async (val) => {
    setWinLockEnabled(val);
    if (!keyboardService.connected) {
      addToast({
        message: val
          ? t('performance.winLockedLocalToast', 'Win键已锁定 (未连接实机，仅记录偏好)')
          : t('performance.winUnlockedToast', 'Win键已解锁'),
        type: 'info',
      });
      return;
    }
    setIsWinLockBusy(true);
    try {
      const res = await keyboardService.setWinLock(val);
      if (res && res.success) {
        setWinLockMode(res.mode === 'hardware' ? 'hardware' : 'remap');
        addToast({
          message: val
            ? t('performance.winLockedHwToast', 'Win键已锁定，防止游戏中误触')
            : t('performance.winUnlockedHwToast', 'Win键已解锁，按键功能已恢复'),
          type: 'success',
        });
      } else {
        setWinLockEnabled(!val);
        addToast({
          message: res?.reason || t('performance.winLockWriteFailToast', '写入键盘板载失败，请检查设备连接'),
          type: 'warning',
        });
      }
    } catch (err) {
      setWinLockEnabled(!val);
      console.error('切换 Win 锁异常:', err);
      addToast({
        message: t('performance.winLockErrorToast', { error: err.message || String(err) }),
        type: 'error',
      });
    } finally {
      setIsWinLockBusy(false);
    }
  };

  // Mac模式开关即时写入硬件与闪存
  const handleMacModeToggle = async (val) => {
    setMacModeEnabled(val);
    if (keyboardService.connected) {
      await keyboardService.setSystemType(val ? 'MAC' : 'WIN');
    }
    addToast({
      message: val
        ? t('performance.macModeEnabledToast', '已切换为 Mac 模式')
        : t('performance.macModeDisabledToast', '已切换为 Windows 模式'),
      type: 'success',
      duration: 2000,
    });
  };

  const openUsb3PromptModal = (toastLabel = '16K / 32K') => {
    if (typeof onOpenUsb3Prompt === 'function') {
      onOpenUsb3Prompt();
    } else if (typeof window.__triggerUsb3Prompt === 'function') {
      window.__triggerUsb3Prompt();
    }
    if (toastLabel) {
      addToast({
        message: t('performance.requiresUsb3Toast', { label: toastLabel }),
        type: 'info',
        duration: 2500
      });
    }
  };

  const handleRateSelect = (rate) => {
    const itemMeta = ALL_POLLING_RATE_METADATA.find((i) => i.val === rate);
    if (itemMeta?.requiresUsb3 && !isUsb3Unlocked) {
      openUsb3PromptModal(itemMeta.label);
      return;
    }

    const clamped = Math.min(rate, effectiveMaxPollingRate);
    setCurrentRate(clamped);
    if (keyboardService.connected) {
      keyboardService.setRateOfReturn(clamped);
    }
    if (onPollingRateChange) {
      onPollingRateChange(clamped);
    }
    addToast({
      message: t('performance.rateSwitchedToast', { 
        rate: clamped >= 1000 ? `${clamped / 1000}KHz` : `${clamped}Hz`, 
        time: (1000 / clamped).toFixed(3) 
      }),
      type: 'info',
      duration: 2000
    });
  };

  const cardRadiusStyle = isLg3
    ? undefined
    : {
        borderRadius: 'var(--radius-card)',
        '--squircle-radius': 'var(--radius-card)',
      };

  const cardSurfaceClass = isLg3
    ? 'lg3-inset-card py-3.5 px-1'
    : 'af-lg-card af-hover-card p-4 rounded-[var(--radius-card)]';

  return (
    <div
      data-glass={isLg3 ? 'panel' : undefined}
      className={
        isLg3
          ? 'panel-operation panel-operation-bottom af-lg-panel flex flex-col gap-5 flex-1 select-none overflow-y-auto p-5 custom-scrollbar'
          : '-mx-2.5 -my-2 px-2.5 py-2 flex flex-col gap-4 flex-1 select-none overflow-y-auto custom-scrollbar'
      }
    >
      
      {/* 双列 8 大核心性能区块 (LG3: 统一羽化玻璃画布 + 0.5px 纵横 HairlineDivider 去框流式排布) */}
      <div className={isLg3 ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-6 items-stretch' : 'grid grid-cols-2 gap-4'}>
        
        {/* ===================== 左列 4 项 ===================== */}
        <div className={`flex flex-col ${isLg3 ? 'gap-1' : 'gap-4'}`}>
          
          {/* 卡片 1：休眠设置 (分钟) */}
          <Card padding="none" {...lg3InsetProps} className={`${cardSurfaceClass} flex flex-col justify-between ${lg3InsetClass}`} style={cardRadiusStyle}>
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
                min={0}
                max={30}
                step={1}
                value={neverSleep ? 0 : sleepMinutes}
                valueDisplay={neverSleep ? t('performance.neverSleep', '永不休眠') : `${sleepMinutes}m`}
                aria-label={t('performance.sleepSettings', '休眠设置 (分钟)')}
                onChange={(val) => {
                  setSleepMinutes(val);
                  setNeverSleep(val === 0);
                }}
                onChangeEnd={(val) => {
                  addToast({
                    message: val === 0
                      ? t('performance.sleepNeverToast', '已设置为永不休眠')
                      : t('performance.sleepTimeSetToast', `灯光休眠时间已设为 ${val} 分钟`),
                    type: 'success',
                    duration: 2000,
                  });
                }}
                className="flex-1"
              />

              <span className="font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)] w-6 text-center">
                {neverSleep ? 0 : sleepMinutes}
              </span>

              <button
                type="button"
                onClick={() => {
                  if (!neverSleep) {
                    setNeverSleep(true);
                    setSleepMinutes(0);
                    addToast({
                      message: t('performance.sleepNeverToast', '已设置为永不休眠'),
                      type: 'success',
                      duration: 2000,
                    });
                  } else {
                    setNeverSleep(false);
                    setSleepMinutes(5);
                    addToast({
                      message: t('performance.sleepTimeSetToast', '灯光休眠时间已设为 5 分钟'),
                      type: 'success',
                      duration: 2000,
                    });
                  }
                }}
                className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 ml-2 transition-colors"
              >
                <div className={`w-4 h-4 rounded-[var(--radius-pill)] flex items-center justify-center transition-colors ${
                  neverSleep ? 'bg-[var(--accent-color)] text-[var(--accent-text)]' : 'border border-[var(--border-hairline)] bg-[var(--surface-elevated)]'
                }`}>
                  {neverSleep && <Check className="w-2.5 h-2.5" strokeWidth={2.5} />}
                </div>
                <span>{t('performance.neverSleep', '永不休眠')}</span>
              </button>
            </div>
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 2：回报率设置 (Hz) */}
          <Card padding="none" {...lg3InsetProps} className={`${cardSurfaceClass} flex flex-col justify-between !overflow-visible ${lg3InsetClass} ${showPollingTooltip || hoveredLockedRate === 'usb3' ? 'z-30' : 'hover:z-30 focus-within:z-30'}`} style={cardRadiusStyle}>
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)]">
                  {t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                </h3>
                <FloatingTooltip
                  open={showPollingTooltip}
                  onOpenChange={setShowPollingTooltip}
                  width={288}
                  interactive
                  className="!p-3"
                  content={
                    <div className="flex items-start gap-2 select-none">
                      <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 mt-0.5" strokeWidth={1.75} />
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                        </span>
                        <p className="text-[var(--text-secondary)] leading-relaxed text-[11.5px]">
                          {t('performance.pollingRateTooltip', '更高的回报率带来更低的输入延迟。16KHz/32KHz 超高回报率需安装专用 USB 3.0 驱动并在 USB 3.0 接口下运行')}
                        </p>
                        <button
                          type="button"
                          data-testid="sparklink-tooltip-install-16k"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowPollingTooltip(false);
                            openUsb3PromptModal('16K / 32K');
                          }}
                          className="text-[var(--accent-color)] text-[11.5px] font-semibold hover:underline underline-offset-2 mt-1 text-left cursor-pointer inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3 shrink-0" strokeWidth={2} />
                          <span>
                            {isUsb3Unlocked
                              ? t('performance.reinstallUsb3Link', '管理 / 重装星闪 16K/32K USB 3.0 驱动')
                              : t('performance.clickToDownloadUsb3', '点击前往安装星闪 16K/32K 驱动')}
                          </span>
                          <span>&gt;</span>
                        </button>
                      </div>
                    </div>
                  }
                >
                  <button
                    type="button"
                    aria-label={t('performance.pollingRateTitle', '回报率设置 (Hz)')}
                    className="text-[var(--text-tertiary)] hover:text-[var(--accent-color)] focus-visible:text-[var(--accent-color)] focus-visible:outline-none cursor-help inline-flex items-center transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </FloatingTooltip>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {has32kHardware 
                  ? t('performance.pollingRateDesc32k', '较高的键盘回报率，可以减少输入延迟的影响（16K/32K 档位需专用 USB 3.0 驱动支持）') 
                  : t('performance.pollingRateDesc', '较高的键盘回报率，可以减少输入延迟的影响')}
              </p>
            </div>

            <div {...lg3GroupProps} className={`flex items-center gap-2.5 mt-4 pt-1 flex-wrap ${lg3GroupClass}`}>
              {/* 最左侧独立 32KHz / 16KHz 胶囊：仅支持 32K/16K 的键盘显示 */}
              {has32kHardware && highRateItems.length > 0 && (
                isUsb3Unlocked ? (
                  <SegmentedPill
                    size="sm"
                    options={highRateItems.map((item) => ({
                      value: item.val,
                      label: item.label,
                    }))}
                    value={highRateItems.some((item) => item.val === currentRate) ? currentRate : null}
                    onChange={handleRateSelect}
                    className={`tabular-nums ${!highRateItems.some((item) => item.val === currentRate) ? '[&_.af-segmented-pill]:opacity-0' : ''}`}
                    ariaLabel="USB 3.0 32K / 16K"
                  />
                ) : (
                  <FloatingTooltip
                    open={hoveredLockedRate === 'usb3'}
                    onOpenChange={(next) => setHoveredLockedRate(next ? 'usb3' : null)}
                    width={272}
                    interactive
                    hitSlop={0}
                    className="!p-3.5"
                    content={
                      <div className="flex items-start gap-2.5 select-none">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                          <div className="font-semibold text-[var(--text-primary)] text-xs flex items-center justify-between gap-2">
                            <span>{t('performance.speedPollingRateLabel', { label: '16KHz / 32KHz' })}</span>
                            <Badge variant="warning" size="sm" className="font-mono tabular-nums text-[10px]">
                              USB 3.0
                            </Badge>
                          </div>
                          <span className="text-[var(--text-secondary)] leading-snug text-[11.5px] mt-0.5">
                            {t('performance.requiresUsb3BubbleDesc', '超高回报率需要专用 USB 3.0 驱动与 USB 3.0 接口支持。')}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setHoveredLockedRate(null);
                              openUsb3PromptModal(null);
                            }}
                            className="text-[var(--accent-color)] font-semibold hover:underline underline-offset-2 mt-1 text-left cursor-pointer flex items-center gap-1"
                          >
                            <span>{t('performance.clickToDownloadUsb3', '点击前往下载 USB 3.0 驱动')}</span>
                            <span>&gt;</span>
                          </button>
                        </div>
                      </div>
                    }
                  >
                    <div
                      role="group"
                      aria-label="USB 3.0 32K / 16K (Disabled)"
                      onClick={() => openUsb3PromptModal('16K / 32K')}
                      className="af-segmented-capsule select-none opacity-55 cursor-not-allowed"
                    >
                      {highRateItems.map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openUsb3PromptModal(item.label);
                          }}
                          aria-disabled="true"
                          className="relative z-[2] inline-flex items-center justify-center gap-1 rounded-[var(--radius-btn)] font-medium tabular-nums whitespace-nowrap px-2.5 py-1 text-[11px] text-[var(--text-muted)] cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                        >
                          <span>{item.label}</span>
                        </button>
                      ))}
                      <Lock className="w-3 h-3 text-[var(--text-muted)] ml-0.5 mr-1.5 shrink-0" strokeWidth={1.75} />
                    </div>
                  </FloatingTooltip>
                )
              )}

              {/* 标准回报率胶囊 (8KHz ~ 250Hz) */}
              <SegmentedPill
                size="sm"
                options={standardRateItems.map((item) => ({
                  value: item.val,
                  label: item.label,
                }))}
                value={standardRateItems.some((item) => item.val === currentRate) ? currentRate : null}
                onChange={handleRateSelect}
                className={`tabular-nums ${!standardRateItems.some((item) => item.val === currentRate) ? '[&_.af-segmented-pill]:opacity-0' : ''}`}
                ariaLabel={t('performance.pollingRateTitle', '回报率设置 (Hz)')}
              />
            </div>
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 3：按键防抖优化 */}
          <Card padding="none" {...lg3InsetProps} className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`} style={cardRadiusStyle}>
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
              onChange={handleDebounceToggle}
            />
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 4：RT稳定性设置 (1~15 级软件复合档位 + 悬浮档位设定 Tip) */}
          {(() => {
            const activePreset = resolveRtStabilityPreset(rtStabilityValue);
            return (
              <Card
                padding="none"
                {...lg3InsetProps}
                className={`${cardSurfaceClass} flex flex-col justify-between !overflow-visible ${lg3InsetClass} ${showRtStabilityTooltip ? 'z-30' : 'hover:z-30 focus-within:z-30'}`}
                style={cardRadiusStyle}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] truncate">
                      {t('performance.rtStabilityTitle', 'RT稳定性设置')}
                    </h3>
                    <FloatingTooltip
                      open={showRtStabilityTooltip}
                      onOpenChange={setShowRtStabilityTooltip}
                      width={336}
                      interactive
                      className="!p-3.5"
                      content={
                        <div className="flex flex-col gap-2 select-none">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)] text-xs flex items-center gap-1.5">
                              <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                              <span>档位区间与参数说明</span>
                            </span>
                            <Badge variant={rtStabilityEnabled ? 'info' : 'neutral'} size="sm" className="font-mono tabular-nums text-[10px]">
                              {rtStabilityEnabled ? `${activePreset.level}档 · ${activePreset.tierLabel}` : '已关闭 · 无介入'}
                            </Badge>
                          </div>

                          <div
                            className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] leading-snug ${
                              rtStabilityEnabled
                                ? 'border-[var(--accent-color)]/35 bg-[var(--accent-color)]/8 text-[var(--text-primary)]'
                                : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 text-[var(--text-secondary)]'
                            }`}
                          >
                            {rtStabilityEnabled ? (
                              <span className="font-mono tabular-nums">
                                当前 {activePreset.level} 档生效：硬件防抖{activePreset.shakeOptimization ? '开' : '关'} · 隐式死区 ≥{activePreset.deadzoneFloor.toFixed(3).replace(/0$/, '')}mm · RT 下限 ≥{activePreset.minRtFloor.toFixed(3)}mm
                              </span>
                            ) : (
                              <span>当前已关闭：不注入任何 RT 稳定性死区与灵敏度限幅</span>
                            )}
                          </div>

                          <div className="space-y-1.5 text-[11px] leading-snug">
                            {RT_STABILITY_TIER_GUIDE.map((item) => {
                              const isCurrentTier = rtStabilityEnabled && activePreset.tier === item.tier;
                              return (
                                <div
                                  key={item.tier}
                                  className={`p-2 rounded-lg border ${
                                    isCurrentTier
                                      ? 'border-[var(--accent-color)]/45 bg-[var(--accent-color)]/8'
                                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                                    <span className="tabular-nums">{item.range} · {item.label}</span>
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                                      {item.shakeText}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 mt-1 text-[10px] font-mono tabular-nums text-[var(--accent-color)]">
                                    <span>隐式死区 {item.deadzoneRange}</span>
                                    <span className="text-[var(--border-hairline)]">|</span>
                                    <span>RT 下限 {item.rtRange}</span>
                                  </div>
                                  <div className="text-[10.5px] text-[var(--text-secondary)] mt-0.5">{item.summary}</div>
                                </div>
                              );
                            })}
                          </div>

                          <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                            关闭开关后即刻撤除全部 RT 稳定性隐式参数，按面板原值写入硬件。
                          </p>
                        </div>
                      }
                    >
                      <button
                        type="button"
                        aria-label="查看 RT 稳定性各档位设定说明"
                        className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer shrink-0"
                      >
                        <Info className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </button>
                    </FloatingTooltip>
                    {isRtStabilityBusy && (
                      <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-color)] animate-spin shrink-0" strokeWidth={1.75} />
                    )}
                    {rtStabilityEnabled && (
                      <Badge variant="info" size="sm" className="text-[10px] font-mono tabular-nums shrink-0">
                        {activePreset.level}档 · {activePreset.tierLabel}
                      </Badge>
                    )}
                  </div>

                  <Switch
                    size="sm"
                    checked={rtStabilityEnabled}
                    disabled={isRtStabilityBusy}
                    onChange={(nextVal) => commitRtStability(nextVal, rtStabilityValue)}
                  />
                </div>

                <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed mb-2">
                  {t('performance.rtStabilityDesc', '手动调节 RT 参数的响应激进度。向「极限」调整响应更快，向「稳定」调整按键更稳。')}
                </p>

                <div className={`-mt-9 transition-opacity ${rtStabilityEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none select-none'}`}>
                  <Slider
                    variant="ruler"
                    bubbleMode="drag"
                    min={1}
                    max={15}
                    step={1}
                    ticks={[1, 5, 10, 15]}
                    value={rtStabilityValue}
                    disabled={!rtStabilityEnabled || isRtStabilityBusy}
                    aria-label={t('performance.rtStabilityTitle', 'RT稳定性设置')}
                    onChange={(val) => setRtStabilityValue(val)}
                    onChangeEnd={(val) => {
                      if (rtStabilityEnabled) {
                        commitRtStability(true, val);
                      }
                    }}
                  />

                  {/* 底部文字标签 */}
                  <div className="flex justify-between text-xs font-semibold tabular-nums text-[var(--text-muted)] px-[6px] mt-2">
                    <span>{t('performance.extreme', '极限')} (1-5)</span>
                    <span>{t('performance.balanced', '平衡')} (6-10)</span>
                    <span>{t('performance.stable', '稳定')} (11-15)</span>
                  </div>
                </div>
              </Card>
            );
          })()}

        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="hidden lg:block my-2 shrink-0" />}

        {/* ===================== 右列 4 项 ===================== */}
        <div className={`flex flex-col ${isLg3 ? 'gap-1' : 'gap-4'}`}>
          
          {/* 卡片 5：稳定性模式 (防误触：隐藏式 0.10mm 保底死区) */}
          <Card padding="none" {...lg3InsetProps} className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`} style={cardRadiusStyle}>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)]">
                  {t('performance.stabilityModeTitle', '稳定性模式 (防误触)')}
                </h3>
                {isStabilityBusy && (
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-color)] animate-spin shrink-0" strokeWidth={1.75} />
                )}
                {antiMisfireEnabled && (
                  <Badge variant="success" size="sm" className="text-[10px]">
                    {t('performance.stabilityActiveBadge', '已开启 · 防误触保护')}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {t('performance.stabilityModeDesc', '开启后有效抑制桌面振动或手指微抖导致的误触与断触，提升极限行程下的输入稳定性')}
              </p>
            </div>

            <Switch
              size="sm"
              checked={antiMisfireEnabled}
              disabled={isStabilityBusy}
              onChange={handleAntiMisfireToggle}
            />
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 6：Win键锁定 */}
          <Card padding="none" {...lg3InsetProps} className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`} style={cardRadiusStyle}>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)]">
                  {t('performance.winLockTitle', 'Win键锁定')}
                </h3>
                {isWinLockBusy && (
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-color)] animate-spin shrink-0" strokeWidth={1.75} />
                )}
                <Badge variant={winLockEnabled ? 'warning' : 'neutral'} size="sm" className="text-[10px]">
                  {winLockEnabled ? t('performance.winLockedBadge', '已锁定') : t('performance.winUnlockedBadge', '未锁定')}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {t('performance.winLockDesc', '开启后，Win键将被锁定无法使用，防止游戏中误触')}
              </p>
              <p className="text-[11px] text-[var(--text-tertiary)] mt-1 leading-relaxed">
                {t('performance.winLockNotice', '注：此功能为软件级屏蔽锁定，非机身物理【Fn + Win】硬件指示灯效果（不会改变键盘原有灯效）。')}
              </p>
            </div>

            <Switch
              size="sm"
              checked={winLockEnabled}
              disabled={isWinLockBusy}
              onChange={handleWinLockToggle}
            />
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 7：切换为Mac模式 */}
          <Card padding="none" {...lg3InsetProps} className={`${cardSurfaceClass} flex items-center justify-between gap-4 ${lg3InsetClass}`} style={cardRadiusStyle}>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-primary)] mb-1">
                {t('performance.macModeTitle', '切换为Mac模式')}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] font-medium leading-relaxed">
                {t('performance.macModeDesc', '切换Mac模式后，会将默认层切换到MacOS')}
              </p>
            </div>

            <Switch
              size="sm"
              checked={macModeEnabled}
              onChange={handleMacModeToggle}
            />
          </Card>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* 卡片 8：自适应动态校准2.0 (未实机部署，灰显禁用状态) */}
          <Card 
            padding="none"
            {...lg3InsetProps}
            className={`${isLg3 ? 'lg3-inset-card py-3.5 px-1' : 'af-lg-card p-4 rounded-[var(--radius-card)]'} flex items-center justify-between gap-4 opacity-55 cursor-not-allowed select-none ${lg3InsetClass}`}
            style={cardRadiusStyle}
            title={t('performance.notDeployedTitle', '该功能尚未实机部署，暂不可调节')}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-[13.5px] font-semibold tracking-wide text-[var(--text-secondary)] truncate">
                  {t('performance.adaptiveCalibTitle', '自适应动态校准2.0')}
                </h3>
                <Badge variant="neutral" size="sm" className="text-[10px]">
                  {t('common.unsupported', '暂未部署')}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                {t('performance.adaptiveCalibDesc', '开启后，在键盘使用过程中会自动进行校准修正，每次触发都会进行修正补偿行程参数')}
              </p>
            </div>

            <div className="pointer-events-none shrink-0" title={t('performance.notDeployedTitle', '该功能尚未实机部署，暂不可调节')}>
              <Switch
                size="sm"
                checked={false}
                disabled
              />
            </div>
          </Card>

        </div>

      </div>

      {/* 底部实时状态指示条 */}
      {isLg3 && <HairlineDivider inset={false} />}
      <Card
        padding="none"
        {...lg3InsetProps}
        className={
          isLg3
            ? 'lg3-inset-card py-2 px-1 flex items-center justify-between gap-3'
            : `af-lg-card p-3 px-5 flex items-center justify-between gap-3 rounded-[var(--radius-card)] ${lg3InsetClass}`
        }
        style={cardRadiusStyle}
      >
        <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] font-medium">
          <span className="w-2 h-2 rounded-[var(--radius-pill)] bg-emerald-500 shrink-0" />
          <span>
            {t('performance.deviceLabel', '设备:')} <strong className="text-[var(--text-primary)] font-semibold">{deviceProfile?.name || t('performance.defaultKeyboard', '星闪外设')}</strong> · 
            {t('performance.currentRateLabel', '当前回报率:')} <strong className="text-[var(--text-primary)] font-mono tabular-nums">{currentRate}Hz</strong> · 
            {t('performance.latencyApprox', '延迟约')} <strong className="text-[var(--accent-color)] font-mono tabular-nums">{(1000 / currentRate).toFixed(3)}ms</strong>
            {currentRate === effectiveMaxPollingRate && (
              <Badge variant="warning" size="sm" className="ml-1.5 text-[10.5px]">
                {t('performance.highestHardwareGear', '最高硬件档位')}
              </Badge>
            )}
          </span>
        </div>

        <Badge variant="success" size="md" className="font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={2} />
          <span>{t('performance.realtimeSynced', '配置实时自动同步生效中')}</span>
        </Badge>
      </Card>

    </div>
  );
}
