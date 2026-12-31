import React, { useMemo, useEffect, useState, useContext, useRef } from 'react';
import {
  RotateCcw,
  Activity,
  ShieldCheck,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  Lock,
  Check,
  X,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import {
  useI18n,
  ThemeContext,
  Switch,
  HairlineDivider,
  KeyTravelIndicator,
  HostOverlayPortal,
} from './LocalHostBridge.jsx';
import { GT75_LAYOUT } from '../constants/mchoseLayouts.js';

const WAVEFORM_POINTS = 60;

export default function MchoseCalibrationModal({
  open = false,
  onClose,
  layout = null,
  adapter = null,
  isMock = false,
  keyPerfMap = {},
  switchMap = {},
  isCalibrating = false,
  liveTravelMap = {},
  isBusy = false,
  onStartCalibration,
  onRestartCalibration,
  onFinishCalibration,
  onEmergencyExit,
}) {
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const isDarkTheme = themeCtx?.resolvedColorMode === 'dark';

  const [showInstructions, setShowInstructions] = useState(true);
  const [spotlightDismissed, setSpotlightDismissed] = useState(false);
  const [previousCalibratedKeys, setPreviousCalibratedKeys] = useState(() => new Set());
  const [sessionCalibratedKeys, setSessionCalibratedKeys] = useState(() => new Set());
  const [polledTravels, setPolledTravels] = useState({});
  const [polledRawReadings, setPolledRawReadings] = useState({});
  const [focusedKey, setFocusedKey] = useState(null);
  const [travelHistory, setTravelHistory] = useState(() => Array(WAVEFORM_POINTS).fill(0));
  const isCalibratingRef = useRef(isCalibrating);
  isCalibratingRef.current = isCalibrating;

  const rows = useMemo(
    () => (Array.isArray(layout) && layout.length > 0 ? layout : GT75_LAYOUT),
    [layout]
  );

  const flatKeys = useMemo(() => {
    const list = [];
    rows.forEach((row, rIdx) => {
      row.forEach((k, cIdx) => {
        if (!k || k.isSpacer || k.gap) return;
        list.push({
          id: k.id || `k_${rIdx}_${cIdx}`,
          label: k.label || k.id || '',
          index: k.keyIndex ?? k.index ?? rIdx * 16 + cIdx,
          x: typeof k.x === 'number' ? k.x : cIdx,
          y: typeof k.y === 'number' ? k.y : rIdx,
          w: Number(k.w ?? k.width ?? 1),
          h: Number(k.h ?? k.height ?? 1),
        });
      });
    });
    return list;
  }, [rows]);

  const TOTAL_KEYS = flatKeys.length || 81;

  const bounds = useMemo(() => {
    let maxX = 16;
    let maxY = 6.25;
    flatKeys.forEach((k) => {
      if (k.x + k.w > maxX) maxX = k.x + k.w;
      if (k.y + k.h > maxY) maxY = k.y + k.h;
    });
    return { widthUnits: maxX, heightUnits: maxY };
  }, [flatKeys]);

  useEffect(() => {
    if (!open) {
      setTravelHistory(Array(WAVEFORM_POINTS).fill(0));
      setPolledTravels({});
      setPolledRawReadings({});
      setSpotlightDismissed(false);
      return;
    }
    setSpotlightDismissed(false);
    setSessionCalibratedKeys(new Set());
    if (typeof adapter?.getLiveCalibrationKeys === 'function') {
      const snap = adapter.getLiveCalibrationKeys();
      if (Array.isArray(snap?.previousCalibratedKeys)) {
        setPreviousCalibratedKeys(new Set(snap.previousCalibratedKeys));
      } else {
        setPreviousCalibratedKeys(new Set());
      }
    }
  }, [open, adapter]);

  useEffect(() => {
    if (!open || !isCalibrating) return undefined;
    let active = true;

    const applySnapshot = (snap) => {
      if (!active || !snap) return;
      if (Array.isArray(snap.sessionCalibratedKeys)) {
        setSessionCalibratedKeys(new Set(snap.sessionCalibratedKeys));
      } else if (Array.isArray(snap.calibratedKeys)) {
        setSessionCalibratedKeys(new Set(snap.calibratedKeys));
      }
      if (Array.isArray(snap.previousCalibratedKeys)) {
        setPreviousCalibratedKeys(new Set(snap.previousCalibratedKeys));
      }
      const travelSource = snap.travels || snap.liveTravels;
      let peakMm = 0;
      let peakIdx = null;
      if (travelSource && typeof travelSource === 'object') {
        const nextTravels = {};
        const nextRaw = {};
        Object.entries(travelSource).forEach(([k, entry]) => {
          if (typeof entry === 'number') {
            const mm = Number(entry) || 0;
            nextTravels[k] = mm;
            nextRaw[k] = Math.round(mm * 100);
            if (mm > peakMm) {
              peakMm = mm;
              const numIdx = Number(k);
              peakIdx = Number.isFinite(numIdx) ? numIdx : null;
            }
            return;
          }
          if (!entry || typeof entry !== 'object') return;
          const mm = Number(entry.travelMm || 0);
          const rawVal = Number(entry.rawTravel ?? entry.adc ?? 0);
          if (entry.keyIndex != null) {
            nextTravels[entry.keyIndex] = mm;
            nextRaw[entry.keyIndex] = rawVal;
          }
          if (entry.keyId) {
            nextTravels[entry.keyId] = mm;
            nextRaw[entry.keyId] = rawVal;
          }
          if (mm > peakMm) {
            peakMm = mm;
            peakIdx = entry.keyIndex ?? null;
          }
        });
        setPolledTravels(nextTravels);
        setPolledRawReadings(nextRaw);
      }
      if (peakIdx != null) {
        const found = flatKeys.find((k) => k.index === peakIdx);
        if (found) setFocusedKey(found);
      }
      setTravelHistory((prev) => [...prev.slice(1), peakMm]);
    };

    const poll = async () => {
      try {
        const snap =
          typeof adapter?.getLiveCalibrationKeys === 'function'
            ? adapter.getLiveCalibrationKeys()
            : typeof adapter?.pollCalibrationSnapshot === 'function'
              ? await adapter.pollCalibrationSnapshot()
              : null;
        if (snap) applySnapshot(snap);
      } catch {
        // 忽略瞬时轮询波动
      }
    };

    poll();
    const timer = setInterval(poll, 55);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [open, isCalibrating, adapter, flatKeys]);

  // 离线预览模式：支持直接按物理键盘模拟霍尔行程曲线、2D 剖面下压与变绿完成
  useEffect(() => {
    if (!open || !isMock || !isCalibrating) return undefined;
    const keyByCode = new Map();
    flatKeys.forEach((k) => {
      if (k.id) keyByCode.set(k.id, k);
    });

    const onKeyDown = (e) => {
      const hit = keyByCode.get(e.code);
      if (!hit) return;
      const perf = keyPerfMap?.[hit.index];
      const sw = switchMap?.[perf?.switchType ?? 0];
      const simMax = Number(sw?.maxTravel ?? sw?.totalTravel ?? 3.4);
      setFocusedKey(hit);
      setSessionCalibratedKeys((prev) => {
        const next = new Set(prev);
        next.add(hit.index);
        return next;
      });
      setPolledTravels((prev) => ({ ...prev, [hit.index]: simMax }));
      setPolledRawReadings((prev) => ({ ...prev, [hit.index]: Math.round(simMax * 100) }));
      setTravelHistory((prev) => [...prev.slice(1), simMax]);
    };

    const onKeyUp = (e) => {
      const hit = keyByCode.get(e.code);
      if (!hit) return;
      setPolledTravels((prev) => ({ ...prev, [hit.index]: 0 }));
      setPolledRawReadings((prev) => ({ ...prev, [hit.index]: 0 }));
      setTravelHistory((prev) => [...prev.slice(1), 0]);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [open, isMock, isCalibrating, flatKeys, keyPerfMap, switchMap]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isCalibrating) onFinishCalibration?.();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isCalibrating, onFinishCalibration, onClose]);

  useEffect(() => {
    return () => {
      if (isCalibratingRef.current && typeof adapter?.emergencyExitCalibration === 'function') {
        adapter.emergencyExitCalibration().catch(() => {});
      }
    };
  }, [adapter]);

  if (!open) return null;

  const activeKeyObj = focusedKey || flatKeys.find((k) => k.id === 'KeyW') || flatKeys[0];
  const activeKeyPerf = activeKeyObj ? keyPerfMap?.[activeKeyObj.index] : null;
  const activeKeySwitch = switchMap?.[activeKeyPerf?.switchType ?? 0] || {
    name: '默认选项',
    maxTravel: 3.4,
    color: '#2962F4',
  };
  const maxTravel = Number(activeKeySwitch?.maxTravel ?? activeKeySwitch?.totalTravel ?? 3.4);

  const currentTravel = isCalibrating
    ? Number(
        polledTravels[activeKeyObj?.index] ??
          polledTravels[activeKeyObj?.id] ??
          liveTravelMap?.[activeKeyObj?.index] ??
          0
      )
    : 0;
  const currentRawVal = isCalibrating
    ? Number(polledRawReadings[activeKeyObj?.index] ?? polledRawReadings[activeKeyObj?.id] ?? 0)
    : 0;

  const isKeySessionDone = (k) =>
    sessionCalibratedKeys.has(k.index) || sessionCalibratedKeys.has(k.id);
  const isKeyPrevDone = (k) =>
    !isKeySessionDone(k) &&
    (previousCalibratedKeys.has(k.index) || previousCalibratedKeys.has(k.id));

  const sessionDoneCount = flatKeys.filter(isKeySessionDone).length;
  const totalCumulativeCount = flatKeys.filter((k) => isKeySessionDone(k) || isKeyPrevDone(k)).length;
  const isFocusedSessionDone = activeKeyObj ? isKeySessionDone(activeKeyObj) : false;
  const isFocusedPrevDone = activeKeyObj ? isKeyPrevDone(activeKeyObj) : false;

  const handleToggleHardwareCalib = async (nextEnabled) => {
    if (nextEnabled) {
      setSessionCalibratedKeys(new Set());
      setPolledTravels({});
      setPolledRawReadings({});
      setTravelHistory(Array(WAVEFORM_POINTS).fill(0));
      await onStartCalibration?.();
    } else {
      await onFinishCalibration?.();
    }
  };

  const handleRestart = async () => {
    setSessionCalibratedKeys(new Set());
    setPolledTravels({});
    setPolledRawReadings({});
    setTravelHistory(Array(WAVEFORM_POINTS).fill(0));
    await onRestartCalibration?.();
  };

  const handleEmergencyExitClick = async () => {
    if (onEmergencyExit) {
      await onEmergencyExit();
    } else if (typeof adapter?.emergencyExitCalibration === 'function') {
      await adapter.emergencyExitCalibration();
    } else if (isCalibrating) {
      await onFinishCalibration?.();
    }
    onClose?.();
  };

  const handleExit = async () => {
    if (isCalibrating) {
      await onFinishCalibration?.();
    }
    onClose?.();
  };

  const handleKeyTileClick = (k) => {
    setFocusedKey(k);
    if (isMock && isCalibrating) {
      setSessionCalibratedKeys((prev) => {
        const next = new Set(prev);
        next.add(k.index);
        return next;
      });
      setPolledTravels((prev) => ({ ...prev, [k.index]: maxTravel }));
      setPolledRawReadings((prev) => ({ ...prev, [k.index]: 3280 }));
      setTravelHistory((prev) => [...prev.slice(3), maxTravel * 0.45, maxTravel, maxTravel * 0.2]);
    }
  };

  const calUnit = 56;
  const calKeyHeight = 42;
  const calGap = 3;
  const boardW = Math.round(bounds.widthUnits * calUnit);
  const boardH = Math.round(bounds.heightUnits * calKeyHeight);

  const wavePoints = travelHistory.map((val, idx) => {
    const x = (idx / (WAVEFORM_POINTS - 1)) * 650;
    const clamped = Math.min(maxTravel, Math.max(0, Number(val) || 0));
    const y = 92 - (clamped / (maxTravel || 3.4)) * 84;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const dLine = `M ${wavePoints.join(' L ')}`;
  const dArea = `${dLine} L 650,100 L 0,100 Z`;

  const showCalibrationSpotlight = !isCalibrating && !spotlightDismissed;

  return (
    <HostOverlayPortal>
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('mchose.calibStudioTitle', '轴体全键校准')}
      className="af-modal-backdrop fixed inset-0 z-[520] flex items-center justify-center p-2 sm:p-3 select-none"
      style={{
        backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(15, 23, 42, 0.58))',
        backdropFilter: 'var(--comp-modal-backdrop-filter, blur(8px))',
        WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, blur(8px))',
      }}
    >
      <div
        data-glass="panel"
        className={`af-lg-panel af-squircle w-[min(1220px,96vw)] max-h-[94vh] flex flex-col overflow-hidden bg-[var(--surface-glass-modal,var(--surface-card))] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-2xl ${
          isLg3 ? 'lg3-aurora-shell' : ''
        }`}
        style={{ borderRadius: 'var(--radius-panel, 22px)' }}
      >
        {/* 1. 顶部操作栏 */}
        <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shrink-0">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('mchose.calibStudioTitle', '轴体全键校准')}
                </h2>
                <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                  {t('mchose.calibProgressLabel', '进度')}:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {sessionDoneCount} / {TOTAL_KEYS}
                  </strong>{' '}
                  ({t('mchose.calibCumulativeLabel', '累计已校准')}: {totalCumulativeCount})
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowInstructions((v) => !v)}
              className="af-press px-2.5 py-1 text-xs font-medium rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>
                {showInstructions
                  ? t('mchose.calibCollapseGuide', '收起说明')
                  : t('mchose.calibExpandGuide', '展开说明')}
              </span>
              {showInstructions ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <div className="px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {t('calibration.hwCalibration', '硬件校准')}
              </span>
              <Switch
                size="sm"
                checked={isCalibrating}
                disabled={isBusy}
                onChange={handleToggleHardwareCalib}
              />
            </div>

            <button
              type="button"
              disabled={isBusy || !isCalibrating}
              onClick={handleRestart}
              className="af-press px-3 py-1 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('mchose.restartCalibration', '重新校准')}</span>
            </button>

            <button
              type="button"
              onClick={handleExit}
              className="af-press px-3 py-1 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-rose-500/40 hover:text-rose-500 text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('mchose.calibExitBtn', '退出校准')}</span>
            </button>
          </div>
        </div>

        {/* 离线仿真模式提示条（对齐星闪校准） */}
        {isMock && (
          <div className="px-4 py-1.5 bg-amber-500/12 border-b border-amber-500/25 flex items-center justify-between gap-2 shrink-0 text-[11px] text-amber-700 dark:text-amber-300">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                本地按键仿真模式运行中，按压键盘按键或点击上方键帽可实时呈现霍尔行程曲线与 2D 剖面下压动画。接入 USB 硬件时自动切换至 HID 采样。
              </span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold shrink-0">
              仿真就绪
            </span>
          </div>
        )}

        {/* 主体容器（含首次进入毛玻璃聚焦引导卡片） */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        <div
          className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 flex flex-col gap-2.5 transition-[filter] duration-200 ${
            showCalibrationSpotlight ? 'blur-[3px] pointer-events-none select-none' : ''
          }`}
        >
          {showInstructions && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 shrink-0">
              <div
                data-lg3-surface={isLg3 ? 'inset' : undefined}
                className={`${
                  isLg3
                    ? 'lg3-inset-card p-2.5'
                    : 'p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-card)]'
                } flex flex-col justify-between rounded-[var(--radius-subcard,12px)]`}
              >
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)] mb-0.5 flex items-center">
                    <span className="w-1.5 h-2.5 bg-[var(--accent-color)] rounded-full mr-1.5 inline-block" />
                    {t('calibration.notesTitle', '校准注意事项')}
                  </h4>
                  <p className="text-[10.5px] text-[var(--text-secondary)] leading-tight">
                    {t(
                      'mchose.calibNotesDesc',
                      '开启右上角「硬件校准」后逐键按压触底并松开，系统自动记录霍尔零点与满程极值。'
                    )}
                  </p>
                </div>
                <div className="flex items-center justify-around gap-2 pt-1.5 mt-1.5 border-t border-[var(--border-hairline)] text-center">
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[6px] flex flex-col items-center justify-center shrink-0">
                      <span className="text-[6px] text-rose-500 font-semibold leading-none">待校</span>
                      <span className="text-[9px] font-bold text-[var(--text-primary)] leading-none">A</span>
                    </div>
                    <div className="text-left">
                      <div className="text-[10px] font-semibold text-rose-500">
                        {t('calibration.legendUncalibrated', '未校准')}
                      </div>
                      <div className="text-[8.5px] text-[var(--text-muted)]">待采样</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 bg-[#0052ef] border border-blue-500 rounded-[6px] flex flex-col items-center justify-center shrink-0">
                      <span className="text-[6px] text-blue-100 font-medium leading-none">已校</span>
                      <span className="text-[9px] font-bold text-white leading-none">A</span>
                    </div>
                    <div className="text-left">
                      <div className="text-[10px] font-semibold text-[#0052ef] dark:text-sky-400">
                        {t('calibration.legendCalibrated', '已校准')}
                      </div>
                      <div className="text-[8.5px] text-[var(--text-muted)]">蓝色·历史记录</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                  <div className="flex items-center gap-1.5">
                    <div className="w-6 h-6 bg-[#10b981] border border-emerald-600 rounded-[6px] flex flex-col items-center justify-center shrink-0">
                      <span className="text-[6px] text-emerald-100 font-semibold leading-none">完成</span>
                      <span className="text-[9px] font-bold text-white leading-none">A</span>
                    </div>
                    <div className="text-left">
                      <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {t('calibration.legendCompleted', '已完成')}
                      </div>
                      <div className="text-[8.5px] text-[var(--text-muted)]">绿色·本次完成</div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                data-lg3-surface={isLg3 ? 'inset' : undefined}
                className={`${
                  isLg3
                    ? 'lg3-inset-card p-2.5'
                    : 'p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-card)]'
                } flex flex-col justify-between rounded-[var(--radius-subcard,12px)]`}
              >
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)] mb-0.5 flex items-center">
                    <span className="w-1.5 h-2.5 bg-emerald-500 rounded-full mr-1.5 inline-block" />
                    {t('calibration.stepsTitle', '校准步骤')}
                  </h4>
                  <p className="text-[10.5px] text-[var(--text-secondary)] leading-tight">
                    {t(
                      'mchose.calibStepsDesc',
                      '校准过程中请将键盘平放于桌面切勿晃动，按完所需键位后点击「完成并保存校准」。'
                    )}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-1.5 mt-1.5 border-t border-[var(--border-hairline)] text-center">
                  <div className="py-1 px-1 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[8px]">
                    <div className="text-[10px] font-semibold text-[var(--text-primary)]">
                      {t('calibration.step1Title', '步骤 1')}
                    </div>
                    <div className="text-[9px] text-[var(--text-muted)] truncate">
                      {t('calibration.step1Desc', '放平勿移动')}
                    </div>
                  </div>
                  <div className="py-1 px-1 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[8px]">
                    <div className="text-[10px] font-semibold text-[var(--accent-color)]">
                      {t('calibration.step2Title', '步骤 2')}
                    </div>
                    <div className="text-[9px] text-[var(--text-muted)] truncate">
                      {t('calibration.step2Desc', '长按触底松开')}
                    </div>
                  </div>
                  <div className="py-1 px-1 bg-emerald-500/10 border border-emerald-500/35 rounded-[8px]">
                    <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {t('calibration.step3Title', '步骤 3')}
                    </div>
                    <div className="text-[9px] text-emerald-600 dark:text-emerald-400 truncate font-medium">
                      {t('calibration.step3Desc', '变绿保存完成')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. 中央 GT 75 全键交互矩阵 */}
          <div className="flex shrink-0 items-center justify-center w-full">
            <div
              data-lg3-surface={isLg3 ? 'inset' : undefined}
              className={`${
                isLg3
                  ? 'lg3-inset-card py-2 px-2'
                  : 'p-3 af-lg-subcard border border-[var(--border-hairline)]'
              } max-w-full overflow-x-auto rounded-[var(--radius-subcard,14px)]`}
            >
              <div
                className="relative mx-auto"
                style={{ width: `${boardW}px`, height: `${boardH}px` }}
              >
                {flatKeys.map((k) => {
                  const sessionDone = isKeySessionDone(k);
                  const prevDone = isKeyPrevDone(k);
                  const mm = isCalibrating
                    ? Number(
                        polledTravels[k.index] ?? polledTravels[k.id] ?? liveTravelMap?.[k.index] ?? 0
                      )
                    : 0;
                  const isPressed = mm > 0.12;
                  const isSelected = activeKeyObj?.index === k.index;

                  let statusText = t('calibration.statusPending', '待校准');
                  let statusCls = 'text-rose-500 font-bold';
                  let tileStyle = {
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  };

                  if (sessionDone) {
                    statusText = t('calibration.statusCompleted', '已完成');
                    statusCls = 'text-emerald-100 font-semibold';
                    tileStyle = {
                      backgroundColor: '#10b981',
                      borderColor: '#059669',
                      color: 'rgb(255, 255, 255)',
                      boxShadow: '0 2px 4px rgba(16, 185, 129, 0.28)',
                    };
                  } else if (prevDone) {
                    statusText = t('calibration.statusPreviouslyCalibrated', '已校准');
                    statusCls = 'text-blue-100 font-medium';
                    tileStyle = {
                      backgroundColor: '#0052ef',
                      borderColor: '#2563eb',
                      color: 'rgb(255, 255, 255)',
                      boxShadow: '0 2px 4px rgba(0, 82, 239, 0.25)',
                    };
                  }

                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => handleKeyTileClick(k)}
                      style={{
                        position: 'absolute',
                        left: `${Math.round(k.x * calUnit)}px`,
                        top: `${Math.round(k.y * calKeyHeight)}px`,
                        width: `${Math.round(k.w * calUnit - calGap)}px`,
                        height: `${Math.round(k.h * calKeyHeight - calGap)}px`,
                        borderRadius: 'var(--radius-keycap, 8px)',
                        ...tileStyle,
                        ...(isPressed
                          ? { transform: 'scale(0.95)', boxShadow: '0 0 10px rgba(60, 97, 242, 0.6)' }
                          : {}),
                        ...(isSelected && !isPressed
                          ? { outline: '2px solid var(--accent-color, #3C61F2)', outlineOffset: '1px' }
                          : {}),
                      }}
                      className="border flex flex-col items-center justify-between py-0.5 px-0.5 cursor-pointer transition-[transform,background-color,border-color] duration-75"
                    >
                      <span className={`text-[7.5px] leading-none truncate ${statusCls}`}>
                        {statusText}
                      </span>
                      <span
                        className={`font-mono font-bold text-[11px] leading-none truncate ${
                          sessionDone || prevDone ? 'text-white' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {k.label}
                      </span>
                      <span
                        className={`text-[7.5px] font-mono tabular-nums leading-none ${
                          sessionDone
                            ? 'text-emerald-100'
                            : prevDone
                              ? 'text-blue-100'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {mm > 0.01 ? `${mm.toFixed(2)}` : '0.00'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. 全宽 60 帧实时行程深度波形监控 */}
          <div
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className={`${
              isLg3
                ? 'lg3-inset-card lg3-focal-inset p-3 px-4'
                : 'p-2.5 px-3.5 af-lg-subcard border border-[var(--border-hairline)]'
            } flex flex-col shrink-0 h-[138px] relative rounded-[var(--radius-card,14px)]`}
          >
            <div className="flex items-center justify-between pb-1 mb-1 border-b border-[var(--border-hairline)] shrink-0">
              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Activity
                  className={`w-3.5 h-3.5 ${
                    isCalibrating ? 'text-[var(--accent-color)]' : 'text-[var(--text-muted)]'
                  }`}
                />
                {t('calibration.waveformTitle', '实时行程深度波形监控')}
                {!isCalibrating && (
                  <span className="text-[10.5px] font-normal text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 border border-amber-500/20 rounded-[6px] ml-1">
                    {t('calibration.disabledBadge', '校准已关闭 · 待机中')}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
                {t('calibration.currentKeyLabel', '当前按键:')}{' '}
                <strong className="text-[var(--accent-color)]">{activeKeyObj?.label || '--'}</strong>{' '}
                ({activeKeySwitch?.name || '默认选项'} · 最大 {maxTravel.toFixed(2)}mm) |{' '}
                {t('calibration.currentDepthLabel', '当前深度:')}{' '}
                <strong className="text-emerald-500">{currentTravel.toFixed(2)} mm</strong>
              </span>
            </div>

            <div className="relative flex-1 w-full min-h-0 flex items-stretch">
              <div className="w-10 h-full flex flex-col justify-between items-end pr-1.5 text-[9px] font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                <span>{maxTravel.toFixed(1)}mm</span>
                <span>{(maxTravel * 0.5).toFixed(1)}mm</span>
                <span>0mm</span>
              </div>
              <div className="flex-1 h-full relative overflow-hidden bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] rounded-[8px]">
                {!isCalibrating && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--surface-card)]/65">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      {t(
                        'calibration.disabledNotice',
                        '硬件校准已关闭 · 请打开右上角「硬件校准」开关开始按键标定与实时曲线采集'
                      )}
                    </span>
                  </div>
                )}
                <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 650 100">
                  <defs>
                    <linearGradient id="mchoseWaveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3C61F2" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#3C61F2" stopOpacity="0.04" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="25" x2="650" y2="25" stroke="var(--border-hairline)" strokeDasharray="4 4" />
                  <line x1="0" y1="55" x2="650" y2="55" stroke="var(--border-hairline)" strokeDasharray="4 4" />
                  <path d={dArea} fill="url(#mchoseWaveGrad)" />
                  <path d={dLine} fill="none" stroke="#3C61F2" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>

          {/* 5. 底部双栏 */}
          <div
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className={`${
              isLg3
                ? 'lg3-inset-card py-1 px-1'
                : 'p-2.5 af-lg-subcard border border-[var(--border-hairline)]'
            } grid grid-cols-12 gap-3 shrink-0 h-[176px] rounded-[var(--radius-card,14px)]`}
          >
            <div className="col-span-12 md:col-span-5 h-full">
              <KeyTravelIndicator
                travel={currentTravel}
                maxTravel={maxTravel}
                activeKeyLabel={activeKeyObj?.label || ''}
                hallValue={currentRawVal || null}
                isCalibrated={isFocusedSessionDone || isFocusedPrevDone}
                showExtraMetrics={false}
                compact="medium"
                calState={
                  !isCalibrating
                    ? 'idle'
                    : isFocusedSessionDone
                      ? 'calibrated'
                      : 'calibrating'
                }
                className="h-full !p-2"
              />
            </div>

            <div
              data-lg3-surface={isLg3 ? 'inset' : undefined}
              className={`col-span-12 md:col-span-7 ${
                isLg3
                  ? 'lg3-inset-card p-2'
                  : 'p-2.5 border border-[var(--border-hairline)] bg-[var(--surface-card)]'
              } flex flex-col justify-between h-full rounded-[var(--radius-subcard,12px)]`}
            >
              <div className="flex items-center justify-between pb-1 border-b border-[var(--border-hairline)]">
                <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                  {t('calibration.realtimeMonitor', '按键实时校准监控')}
                </span>
                <span className="text-xs font-mono text-[var(--text-secondary)]">
                  [{activeKeyObj?.label || '--'}] ·{' '}
                  {isFocusedSessionDone
                    ? t('calibration.legendCompleted', '已完成校准')
                    : isFocusedPrevDone
                      ? t('calibration.legendCalibrated', '已校准')
                      : t('calibration.statusPending', '待校准')}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 my-auto py-1">
                <div className="p-2 rounded-[var(--radius-control-inner,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {t('calibration.realtimeDepth', '实时行程深度')}
                  </div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-[var(--accent-color)]">
                      {currentTravel.toFixed(2)}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">mm</span>
                  </div>
                </div>

                <div className="p-2 rounded-[var(--radius-control-inner,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {t('mchose.calibRawSampleLabel', '当前采样读数')}
                  </div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-emerald-500">
                      {currentRawVal}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">raw</span>
                  </div>
                </div>

                <div className="p-2 rounded-[var(--radius-control-inner,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {t('calibration.completedKeys', '已完成按键')}
                  </div>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-lg font-bold font-mono tabular-nums text-emerald-500">
                      {sessionDoneCount}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      / {TOTAL_KEYS} ({Math.round((sessionDoneCount / TOTAL_KEYS) * 100)}%)
                    </span>
                  </div>
                </div>
              </div>

              {isLg3 && <HairlineDivider inset={false} />}

              <div className="pt-1.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="h-2 w-full bg-[var(--surface-elevated)] rounded-full overflow-hidden border border-[var(--border-hairline)] relative">
                    <div
                      style={{ width: `${(totalCumulativeCount / TOTAL_KEYS) * 100}%` }}
                      className="h-full bg-[#0052ef]/45 absolute top-0 left-0 transition-[width] duration-200"
                    />
                    <div
                      style={{ width: `${(sessionDoneCount / TOTAL_KEYS) * 100}%` }}
                      className="h-full bg-emerald-500 relative transition-[width] duration-200"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleEmergencyExitClick}
                    className="af-press px-2.5 py-1.5 rounded-[var(--radius-control)] border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('calibration.emergencyExitBtn', '紧急退出校准 / 恢复按键输入')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !isCalibrating}
                    onClick={handleExit}
                    className="af-press px-3 py-1.5 rounded-[var(--radius-control)] border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-45"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('mchose.finishCalibration', '完成并保存校准')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 首次进入未开启硬件校准时的前景聚焦引导卡片（对齐星闪校准） */}
        {showCalibrationSpotlight && (
          <div
            data-testid="mchose-calibration-spotlight"
            className={`absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/12 dark:bg-black/38 ${
              isLg3 ? '' : 'backdrop-blur-[3px]'
            } animate-fade-in`}
          >
            <div
              data-glass={isLg3 ? undefined : 'panel'}
              className={`${
                isLg3
                  ? 'lg3-inset-card lg3-focal-inset'
                  : 'af-lg-panel af-squircle'
              } w-full max-w-[440px] px-7 py-6 flex flex-col items-center text-center gap-4`}
              style={
                isLg3
                  ? undefined
                  : {
                      borderRadius: 'var(--radius-panel, 24px)',
                      background: isDarkTheme
                        ? 'linear-gradient(180deg, rgba(24, 28, 38, 0.94) 0%, rgba(16, 19, 27, 0.96) 100%)'
                        : 'linear-gradient(180deg, color-mix(in srgb, var(--surface-card) 98%, #ffffff) 0%, color-mix(in srgb, var(--surface-elevated) 92%, var(--surface-card)) 100%)',
                      border: isDarkTheme
                        ? '1px solid rgba(255, 255, 255, 0.16)'
                        : '1px solid rgba(15, 23, 42, 0.13)',
                      boxShadow: isDarkTheme
                        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 4px 12px rgba(0, 0, 0, 0.36), 0 20px 48px -10px rgba(0, 0, 0, 0.62)'
                        : 'inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 2px 6px -1px rgba(15, 23, 42, 0.08), 0 16px 36px -8px rgba(15, 23, 42, 0.18), 0 32px 64px -16px rgba(15, 23, 42, 0.14)',
                      backdropFilter: 'blur(28px) saturate(165%)',
                      WebkitBackdropFilter: 'blur(28px) saturate(165%)',
                    }
              }
            >
              <div className="w-12 h-12 rounded-2xl bg-[var(--accent-color)]/12 border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shadow-sm">
                <Sparkles className="w-6 h-6" strokeWidth={1.85} />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-bold tracking-tight text-[var(--text-primary)]">
                  {t('calibration.spotlightTitle', '开启硬件校准模式')}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)] max-w-[340px]">
                  {t(
                    'calibration.spotlightDesc',
                    '校准期间键盘会暂停常规打字并进入霍尔采样。请先拨动下方开关开启硬件校准，随后逐一将按键按压触底完成标定。'
                  )}
                </p>
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSpotlightDismissed(true);
                  void handleToggleHardwareCalib(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSpotlightDismissed(true);
                    void handleToggleHardwareCalib(true);
                  }
                }}
                className="group flex items-center justify-between gap-4 px-5 py-3 border border-[var(--accent-color)]/45 hover:border-[var(--accent-color)] bg-[var(--surface-card)]/95 hover:bg-[var(--surface-card)] shadow-lg shadow-[var(--accent-color)]/10 cursor-pointer transition-[border-color,box-shadow,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/50"
                style={{ borderRadius: 'var(--radius-control, 14px)' }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-color)] animate-pulse" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {t('calibration.hwCalibration', '硬件校准')}
                  </span>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <Switch
                    size="md"
                    checked={false}
                    onChange={(nextVal) => {
                      if (nextVal) {
                        setSpotlightDismissed(true);
                        void handleToggleHardwareCalib(true);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-center flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSpotlightDismissed(true)}
                  className="px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] border border-transparent hover:border-[var(--border-hairline)] transition-colors cursor-pointer"
                  style={{ borderRadius: 'var(--radius-control, 10px)' }}
                >
                  {t('calibration.spotlightPreviewOnly', '仅查看当前校准状态')}
                </button>

                {!isMock && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleEmergencyExitClick}
                    className="px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{t('calibration.emergencyExitBtn', '紧急退出校准 / 恢复按键输入')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
    </HostOverlayPortal>
  );
}
