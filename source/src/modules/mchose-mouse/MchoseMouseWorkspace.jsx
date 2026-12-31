import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  MousePointerClick,
  Sliders,
  Sparkles,
  Settings2,
  Cpu,
  Cable,
  Radio,
  BatteryMedium,
  BatteryCharging,
  RefreshCw,
  Layers,
  CheckCircle2,
  ArrowRight,
  Zap,
} from 'lucide-react';
import {
  DriverWorkspaceShell,
  Badge,
} from '../../ui-kit/index.js';
import {
  getOrCreateMouseProtocol,
  isLiveWebHidDevice,
} from './protocol/MchoseMouseProtocol.js';
import {
  getOrCreateDockProtocol,
  isLiveDockHidDevice,
} from './protocol/MchoseDockProtocol.js';
import { createCoalescedWriteQueue } from './protocol/writeCoalescer.js';
import {
  MchoseMouseHostProvider,
  LuminousMicroBadge,
  LiquidMenuPortal,
  useI18n,
  useToast,
  useTheme,
} from './ui/LocalHostBridge.jsx';
import { MCHOSE_MOUSE_DPI_COLORS } from './components/MouseDpiTab.jsx';
import MouseDriverWorkspace, {
  MouseInteractiveStage,
  DEFAULT_DPI_CONFIG,
  DEFAULT_SENSOR_CONFIG,
} from './components/MouseDriverWorkspace.jsx';

const DEFAULT_SUMMARY = {
  deviceKey: 'mchose-mouse:mouse:new-v3:3837:1014:MCHOSE A5 V3 Ultra+',
  extensionId: 'mchose-mouse',
  vendorName: 'MCHOSE',
  displayName: 'MCHOSE A5 V3 Ultra+',
  category: 'mouse',
  protocolFamily: 'new-v3',
  connected: true,
  connectionMode: '2.4g',
  hasBattery: true,
  batteryPercent: null,
  charging: false,
  maxPollingRate: 8000,
  maxConfigNum: 4,
  layoutLabel: '6键 · PAW3950',
  capabilities: ['cap:profile.slot@1', 'cap:battery.status@1'],
  companions: [],
  isMock: false,
};

function findMagDockCompanion(companions, summary) {
  const list =
    Array.isArray(companions) && companions.length > 0
      ? companions
      : Array.isArray(summary?.companions)
        ? summary.companions
        : [];

  return (
    list.find(
      (item) =>
        item &&
        (item.productId === 0x1012 ||
          item.protocolFamily === 'magdock' ||
          item.companionRole === 'dock' ||
          /magdock/i.test(String(item.displayName || item.productName || '')))
    ) || null
  );
}

function buildDpiConfigFromValues(values, activeIndex = 2, enabledCount = 6, xyIndependent = false, yValues = null) {
  const baseValues =
    Array.isArray(values) && values.length >= 1
      ? values
      : DEFAULT_DPI_CONFIG.stages.map((s) => s.x);
  const stages = Array.from({ length: 6 }, (_, i) => {
    const x = Number(baseValues[i] ?? DEFAULT_DPI_CONFIG.stages[i].x);
    const y = xyIndependent && Array.isArray(yValues) ? Number(yValues[i] ?? x) : x;
    return {
      x: Number.isFinite(x) ? x : DEFAULT_DPI_CONFIG.stages[i].x,
      y: Number.isFinite(y) ? y : x,
      color: MCHOSE_MOUSE_DPI_COLORS[i % MCHOSE_MOUSE_DPI_COLORS.length],
    };
  });
  const count = Math.max(1, Math.min(6, Number(enabledCount) || 6));
  return {
    enabledCount: count,
    activeIndex: Math.max(0, Math.min(count - 1, Number(activeIndex) || 0)),
    xyIndependent: Boolean(xyIndependent),
    stages,
  };
}

function MchoseMouseWorkspaceInner({
  session,
  companions,
  host,
  capabilityBus,
  slots,
  featureSlots,
  onBackHome,
  deviceSummary,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const theme = useTheme();
  const isLg3 = theme?.activeTheme?.style?.preset === 'liquid-glass-3';

  const summary = useMemo(
    () => ({ ...DEFAULT_SUMMARY, ...(session?.deviceSummary || {}), ...(deviceSummary || {}) }),
    [session, deviceSummary]
  );

  const isMockMode = Boolean(summary.isMock || session?.isMock);
  const magDock = useMemo(() => findMagDockCompanion(companions, summary), [companions, summary]);

  const hidDevice = useMemo(
    () =>
      session?.hidDevice ||
      session?.rawDevice ||
      session?.deviceSummary?.hidDevice ||
      session?.deviceSummary?.rawDevice ||
      deviceSummary?.hidDevice ||
      deviceSummary?.rawDevice ||
      null,
    [session, deviceSummary]
  );

  const isLiveHardware = useMemo(
    () => isLiveWebHidDevice(hidDevice) && !isMockMode,
    [hidDevice, isMockMode]
  );

  const mouseProtocol = useMemo(
    () => (isLiveHardware ? getOrCreateMouseProtocol(hidDevice) : null),
    [isLiveHardware, hidDevice]
  );

  const dockHidDevice = useMemo(
    () => magDock?.hidDevice || magDock?.rawDevice || null,
    [magDock]
  );

  const isLiveDock = useMemo(
    () => isLiveDockHidDevice(dockHidDevice) && !isMockMode,
    [dockHidDevice, isMockMode]
  );

  const dockProtocol = useMemo(
    () => (isLiveDock ? getOrCreateDockProtocol(dockHidDevice) : null),
    [isLiveDock, dockHidDevice]
  );

  // 硬件真实性铁律：
  // 1) 真机模式未读到合法 0x0900 电量前严格为 null（绝不伪造电量）
  // 2) 仅在 session.isMock 模拟预览模式下展示 summary.batteryPercent (84%)
  const initialBatteryPercent = useMemo(() => {
    if (isMockMode) {
      return typeof summary.batteryPercent === 'number' ? summary.batteryPercent : 84;
    }
    if (
      summary.protocolVerified &&
      typeof summary.batteryPercent === 'number' &&
      summary.batteryPercent > 0
    ) {
      return Math.min(100, summary.batteryPercent);
    }
    return null;
  }, [isMockMode, summary.batteryPercent, summary.protocolVerified]);

  const [batteryPercent, setBatteryPercent] = useState(initialBatteryPercent);
  const [charging, setCharging] = useState(Boolean(summary.charging));
  const [connectionMode, setConnectionMode] = useState(summary.connectionMode || '2.4g');
  const [maxConfigNum, setMaxConfigNum] = useState(
    Math.max(1, Math.min(4, Number(summary.maxConfigNum) || 4))
  );

  const [activeTab, setActiveTab] = useState('buttons');
  const [selectedButtonIndex, setSelectedButtonIndex] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [advancedConfig, setAdvancedConfig] = useState({});

  const [deviceInfo, setDeviceInfo] = useState({
    name: summary.displayName,
    model: summary.displayName,
    firmwareVersion: isMockMode ? 'V1.08' : '',
    receiverFirmwareVersion: isMockMode ? 'V1.04' : '',
    maxConfigNum: Math.max(1, Math.min(4, Number(summary.maxConfigNum) || 4)),
  });

  const [dpiConfig, setDpiConfig] = useState(() =>
    buildDpiConfigFromValues(
      summary.dpiStages,
      Number.isInteger(summary.activeDpiIndex) ? summary.activeDpiIndex : 2,
      6,
      false
    )
  );

  const [sensorConfig, setSensorConfig] = useState(() => ({
    ...DEFAULT_SENSOR_CONFIG,
    pollingRate:
      typeof summary.pollingRate === 'number'
        ? summary.pollingRate
        : summary.maxPollingRate || 8000,
  }));

  const [buttonMappings, setButtonMappings] = useState({});
  const [powerConfig, setPowerConfig] = useState({ sleepMinutes: 5, neverSleep: false });
  const [activeProfile, setActiveProfile] = useState(
    Number.isInteger(summary.activeProfile) ? summary.activeProfile : 0
  );
  const [dockLighting, setDockLighting] = useState(magDock?.dockLighting || null);

  const profileStorageKey = useMemo(() => {
    const rawId = String(summary.modelKey || summary.displayName || 'mchose-mouse')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-');
    return `mchose_mouse_profile_names_${rawId}`;
  }, [summary.modelKey, summary.displayName]);

  const [profileNames, setProfileNames] = useState(() => {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(profileStorageKey);
      return raw ? JSON.parse(raw) || {} : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(profileStorageKey);
      setProfileNames(raw ? JSON.parse(raw) || {} : {});
    } catch {
      setProfileNames({});
    }
  }, [profileStorageKey]);

  const [showProfilePopover, setShowProfilePopover] = useState(false);
  const [profilePopoverPos, setProfilePopoverPos] = useState({ top: 120, left: 242 });
  const profileBtnRef = useRef(null);
  const profileMenuRef = useRef(null);
  const profileHoverTimerRef = useRef(null);

  const openProfilePopover = useCallback(() => {
    if (profileHoverTimerRef.current) {
      clearTimeout(profileHoverTimerRef.current);
      profileHoverTimerRef.current = null;
    }
    const rect = profileBtnRef.current?.getBoundingClientRect?.();
    if (rect && typeof window !== 'undefined') {
      const top = Math.max(16, Math.min(window.innerHeight - 280, Math.round(rect.top - 96)));
      const left = Math.round(rect.right + 10);
      setProfilePopoverPos({ top, left });
    }
    setShowProfilePopover(true);
  }, []);

  const scheduleCloseProfilePopover = useCallback(() => {
    if (profileHoverTimerRef.current) clearTimeout(profileHoverTimerRef.current);
    profileHoverTimerRef.current = setTimeout(() => {
      setShowProfilePopover(false);
    }, 180);
  }, []);

  useEffect(() => () => {
    if (profileHoverTimerRef.current) clearTimeout(profileHoverTimerRef.current);
  }, []);

  const getProfileSlotTitle = useCallback(
    (idx) => {
      const raw = String(profileNames?.[idx] ?? '').trim();
      if (raw) return raw;
      const defaults = ['配置一', '配置二', '配置三', '配置四'];
      return defaults[idx] || `配置 ${idx + 1}`;
    },
    [profileNames]
  );

  const handleRenameProfile = useCallback(
    (slotIdx, nextName) => {
      const trimmed = String(nextName || '').trim();
      setProfileNames((prev) => {
        const next = { ...prev, [slotIdx]: trimmed };
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(profileStorageKey, JSON.stringify(next));
          }
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [profileStorageKey]
  );

  const addToastRef = useRef(addToast);
  addToastRef.current = addToast;
  const tRef = useRef(t);
  tRef.current = t;
  const initialSyncedProtocolRef = useRef(null);

  const dpiRef = useRef(dpiConfig);
  dpiRef.current = dpiConfig;
  const activeProfileRef = useRef(activeProfile);
  activeProfileRef.current = activeProfile;

  const pendingSensorPatchRef = useRef({});
  const mouseWriteErrorRef = useRef(null);
  mouseWriteErrorRef.current = (err) => {
    const detail = err?.message ? ` (${err.message})` : '';
    addToast({ message: `${t('mouse.writeFailed')}${detail}`, type: 'error' });
  };

  const dpiWriteQueueRef = useRef(null);
  if (!dpiWriteQueueRef.current) {
    dpiWriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => mouseWriteErrorRef.current?.(err),
    });
  }
  const sensorWriteQueueRef = useRef(null);
  if (!sensorWriteQueueRef.current) {
    sensorWriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => mouseWriteErrorRef.current?.(err),
    });
  }

  const cancelAllMouseQueues = useCallback(() => {
    dpiWriteQueueRef.current?.cancel();
    sensorWriteQueueRef.current?.cancel();
    pendingSensorPatchRef.current = {};
  }, []);

  useEffect(() => () => {
    cancelAllMouseQueues();
  }, [cancelAllMouseQueues]);

  const capabilities = useMemo(
    () => ({
      hasBattery: Boolean(summary.hasBattery),
      isWired: connectionMode === 'wired',
      supportedPollingRates: [125, 500, 1000, 2000, 4000, 8000],
      mouse: {
        buttonCount: 6,
        minDpi: 200,
        maxDpi: 42000,
        dpiStep: 50,
        maxDpiStages: 6,
        xyIndependentDpi: true,
        lodOptionsMm: [0.7, 1.0, 2.0],
        debounceRangeMs: [1, 20],
        separateLRDebounce: true,
        sensorRotationRangeDeg: [-30, 30],
        onboardSlotCount: maxConfigNum,
        supportsMagDock: Boolean(magDock),
        sensorFeatures: {
          motionSync: true,
          angleSnapping: true,
          rippleControl: true,
          competitiveMode: true,
          glassMode: true,
        },
      },
    }),
    [summary.hasBattery, connectionMode, maxConfigNum, magDock]
  );

  // 如果伴随底座断开且当前正处于 dock 页签，平滑回退至 DPI 页签
  useEffect(() => {
    if (activeTab === 'dock' && !magDock) {
      setActiveTab('dpi');
    }
  }, [activeTab, magDock]);

  const hasCompletedFullSyncRef = useRef(false);
  const autoWakeSyncingRef = useRef(false);

  const syncFromHardware = useCallback(
    async ({ silent = false } = {}) => {
      if (!mouseProtocol) return;
      setIsSyncing(true);
      try {
        const hs = await mouseProtocol.probeHandshake({
          timeoutMs: 2000,
          readPerformance: true,
          readDpi: false,
        });
        setBatteryPercent(
          typeof hs.batteryPercent === 'number' && hs.batteryPercent > 0
            ? Math.min(100, hs.batteryPercent)
            : null
        );
        setCharging(Boolean(hs.isCharging));
        if (hs.connectionMode) {
          setConnectionMode(hs.connectionMode);
        }
        if (typeof hs.maxConfigNum === 'number' && hs.maxConfigNum > 0) {
          const clampedSlots = Math.max(1, Math.min(4, hs.maxConfigNum));
          setMaxConfigNum(clampedSlots);
          setDeviceInfo((prev) => ({ ...prev, maxConfigNum: clampedSlots }));
        }
        if (hs.performance) {
          setSensorConfig((prev) => ({
            ...prev,
            pollingRate: hs.performance.pollingRateHz ?? prev.pollingRate,
            lodMm: hs.performance.lodMm ?? prev.lodMm,
            leftDebounceMs: hs.performance.leftDebounceMs ?? prev.leftDebounceMs,
            rightDebounceMs: hs.performance.rightDebounceMs ?? prev.rightDebounceMs,
            sensorMode: hs.performance.sensorMode ?? prev.sensorMode,
            motionSync: Boolean(hs.performance.motionSync),
            angleSnapping: Boolean(hs.performance.angleSnapping),
            rippleControl: Boolean(hs.performance.rippleControl),
            glassMode: Boolean(hs.performance.glassMode),
            rotationAngle: hs.performance.rotateVal ?? prev.rotationAngle,
          }));
          setPowerConfig({
            sleepMinutes: hs.performance.sleepMinutes ?? 5,
            neverSleep: Boolean(hs.performance.neverSleep),
          });
          if (typeof hs.performance.profileIndex === 'number') {
            setActiveProfile(hs.performance.profileIndex);
          }
        }

        const [dpiRes, btnRes, fwRes] = await Promise.allSettled([
          mouseProtocol.getDpiFull(),
          mouseProtocol.getButtonMappings(6),
          mouseProtocol.getFirmwareVersions(),
        ]);

        if (dpiRes.status === 'fulfilled' && dpiRes.value) {
          setDpiConfig(
            buildDpiConfigFromValues(
              dpiRes.value.dpiX,
              dpiRes.value.activeStage,
              dpiRes.value.stageCount,
              dpiRes.value.xyIndependent,
              dpiRes.value.dpiY
            )
          );
        }
        if (btnRes.status === 'fulfilled' && btnRes.value) {
          setButtonMappings(btnRes.value);
        }
        if (fwRes.status === 'fulfilled' && fwRes.value) {
          setDeviceInfo((prev) => ({
            ...prev,
            firmwareVersion: fwRes.value.firmwareVersion || prev.firmwareVersion,
            receiverFirmwareVersion:
              fwRes.value.receiverFirmwareVersion || prev.receiverFirmwareVersion,
          }));
        }
        if (hs.performance || dpiRes.status === 'fulfilled') {
          hasCompletedFullSyncRef.current = true;
        }
      } catch {
        if (!silent) {
          addToastRef.current({ message: tRef.current('mouse.hardwareReadWarning'), type: 'warning' });
        }
      } finally {
        setIsSyncing(false);
        autoWakeSyncingRef.current = false;
      }
    },
    [mouseProtocol]
  );

  useEffect(() => {
    if (!mouseProtocol) {
      initialSyncedProtocolRef.current = null;
      hasCompletedFullSyncRef.current = false;
      return undefined;
    }
    let cancelled = false;

    const unsubMonitor = mouseProtocol.onMonitor((evt) => {
      if (cancelled) return;
      if (evt.hasBattery) {
        setBatteryPercent(evt.isOffline ? null : evt.batteryPercent);
        if (
          !evt.isOffline &&
          evt.batteryPercent > 0 &&
          !hasCompletedFullSyncRef.current &&
          !autoWakeSyncingRef.current
        ) {
          autoWakeSyncingRef.current = true;
          syncFromHardware({ silent: true });
        }
      }
      if (evt.hasCharge && evt.isCharging !== null) {
        setCharging(evt.isCharging);
      }
      if (evt.hasDpi && evt.dpiIndex !== null) {
        setDpiConfig((prev) => ({
          ...prev,
          activeIndex: Math.max(0, Math.min(prev.enabledCount - 1, evt.dpiIndex)),
        }));
      }
      if (evt.hasProfile && evt.profileIndex !== null) {
        setActiveProfile(evt.profileIndex);
      }
    });

    if (initialSyncedProtocolRef.current !== mouseProtocol) {
      initialSyncedProtocolRef.current = mouseProtocol;
      hasCompletedFullSyncRef.current = false;
      syncFromHardware({ silent: false });
    }

    return () => {
      cancelled = true;
      unsubMonitor();
    };
  }, [mouseProtocol, syncFromHardware]);

  const runMouseWrite = useCallback(
    async (taskFn, successMsg = null) => {
      if (!mouseProtocol) {
        if (successMsg) addToast({ message: successMsg, type: 'success' });
        return true;
      }
      setIsWriting(true);
      try {
        await taskFn(mouseProtocol);
        if (successMsg) addToast({ message: successMsg, type: 'success' });
        return true;
      } catch (err) {
        const detail = err?.message ? ` (${err.message})` : '';
        addToast({ message: `${t('mouse.writeFailed')}${detail}`, type: 'error' });
        return false;
      } finally {
        setIsWriting(false);
      }
    },
    [mouseProtocol, addToast, t]
  );

  const handleChangeDpiConfig = useCallback(
    (nextCfg, options = {}) => {
      dpiRef.current = nextCfg;
      setDpiConfig(nextCfg);
      if (!mouseProtocol) return;
      const execWrite = async () => {
        const latest = dpiRef.current;
        await mouseProtocol.setDpiConfigFull({
          profileIndex: activeProfileRef.current,
          xyIndependent: latest.xyIndependent,
          stageCount: latest.enabledCount,
          activeStage: latest.activeIndex,
          stages: latest.stages,
        });
      };
      if (options?.coalesce) {
        dpiWriteQueueRef.current.schedule(execWrite);
      } else {
        void dpiWriteQueueRef.current.flushNow(execWrite);
      }
    },
    [mouseProtocol]
  );

  const handleSelectActiveDpiStage = useCallback(
    async (stageIdx) => {
      const cur = dpiRef.current;
      const clamped = Math.max(0, Math.min(cur.enabledCount - 1, Number(stageIdx) || 0));
      setDpiConfig((prev) => ({ ...prev, activeIndex: clamped }));
      const st = cur.stages[clamped] || { x: 1600, y: 1600 };
      await runMouseWrite(async (p) => {
        await p.setDpiSingle(clamped, st.x, activeProfileRef.current, 0);
        if (cur.xyIndependent) {
          await p.setDpiSingle(clamped, st.y ?? st.x, activeProfileRef.current, 1);
        }
      });
    },
    [runMouseWrite]
  );

  const handleSetButtonMapping = useCallback(
    async (btnIndex, action) => {
      setButtonMappings((prev) => ({ ...prev, [btnIndex]: action }));
      await runMouseWrite(
        (p) => p.setButtonMapping(Number(btnIndex), action),
        t('mouse.buttonUpdated')
      );
    },
    [runMouseWrite, t]
  );

  const handleResetButtons = useCallback(async () => {
    setButtonMappings({});
    await runMouseWrite(async (p) => {
      await p.resetButtonMappings();
      await syncFromHardware();
    }, t('mouse.buttonsResetSuccess'));
  }, [runMouseWrite, syncFromHardware, t]);

  const handleSetPollingRate = useCallback(
    async (rateHz) => {
      setSensorConfig((prev) => ({ ...prev, pollingRate: rateHz }));
      await runMouseWrite(
        (p) => p.setPollingRate(rateHz),
        t('mouse.pollingRateUpdated', { rate: rateHz })
      );
    },
    [runMouseWrite, t]
  );

  const handleSetLod = useCallback(
    async (lodMm) => {
      setSensorConfig((prev) => ({ ...prev, lodMm }));
      await runMouseWrite((p) => p.setPerformance({ lodMm }));
    },
    [runMouseWrite]
  );

  const queueSensorPerfPatch = useCallback(
    (patch, options = {}) => {
      if (!mouseProtocol) return;
      pendingSensorPatchRef.current = { ...pendingSensorPatchRef.current, ...patch };
      const execWrite = async () => {
        const merged = pendingSensorPatchRef.current;
        if (!merged || Object.keys(merged).length === 0) return;
        pendingSensorPatchRef.current = {};
        await mouseProtocol.setPerformance(merged);
      };
      if (options?.coalesce) {
        sensorWriteQueueRef.current.schedule(execWrite);
      } else {
        void sensorWriteQueueRef.current.flushNow(execWrite);
      }
    },
    [mouseProtocol]
  );

  const handleSetDebounce = useCallback(
    ({ left, right }, options = {}) => {
      setSensorConfig((prev) => ({ ...prev, leftDebounceMs: left, rightDebounceMs: right }));
      queueSensorPerfPatch({ leftDebounceMs: left, rightDebounceMs: right }, options);
    },
    [queueSensorPerfPatch]
  );

  const handleSetSensorMode = useCallback(
    async (mode) => {
      setSensorConfig((prev) => ({ ...prev, sensorMode: mode }));
      await runMouseWrite((p) => p.setPerformance({ sensorMode: mode }));
    },
    [runMouseWrite]
  );

  const handleSetSensorFeature = useCallback(
    async (feature, enabled) => {
      setSensorConfig((prev) => ({
        ...prev,
        [feature]: enabled,
        ...(feature === 'glassMode' && enabled ? { lodMm: 2.0 } : {}),
      }));
      await runMouseWrite((p) =>
        p.setPerformance({
          [feature]: enabled,
          ...(feature === 'glassMode' && enabled ? { lodMm: 2.0 } : {}),
        })
      );
    },
    [runMouseWrite]
  );

  const handleSetRotationAngle = useCallback(
    (angle, options = {}) => {
      setSensorConfig((prev) => ({ ...prev, rotationAngle: angle }));
      queueSensorPerfPatch({ rotateVal: angle }, options);
    },
    [queueSensorPerfPatch]
  );

  const handleSetPowerConfig = useCallback(
    (patch, options = {}) => {
      setPowerConfig((prev) => ({ ...prev, ...patch }));
      queueSensorPerfPatch(patch, options);
    },
    [queueSensorPerfPatch]
  );

  const handleSwitchProfile = useCallback(
    async (slotIdx) => {
      cancelAllMouseQueues();
      const clamped = Math.max(0, Math.min(maxConfigNum - 1, Number(slotIdx) || 0));
      activeProfileRef.current = clamped;
      setActiveProfile(clamped);
      const bus = capabilityBus || host?.capabilities;
      const slotProvider = bus?.getProvider?.(summary.deviceKey, 'cap:profile.slot@1');
      setIsWriting(true);
      try {
        if (slotProvider?.switchSlot) {
          await slotProvider.switchSlot(clamped);
        } else if (mouseProtocol) {
          await mouseProtocol.switchProfileSlot(clamped);
        } else if (typeof session?.onSwitchSlot === 'function') {
          await session.onSwitchSlot(clamped);
        }
        if (mouseProtocol) {
          await syncFromHardware();
        }
        addToast({ message: t('mouse.profileSwitched', { n: clamped + 1 }), type: 'success' });
      } catch {
        addToast({ message: t('mouse.writeFailed'), type: 'error' });
      } finally {
        setIsWriting(false);
      }
    },
    [maxConfigNum, capabilityBus, host, summary.deviceKey, mouseProtocol, session, syncFromHardware, addToast, t, cancelAllMouseQueues]
  );

  const handleApplyProfileSnapshot = useCallback(
    async (snapshot, targetSlotIdx = activeProfileRef.current) => {
      if (!snapshot || typeof snapshot !== 'object') return;
      cancelAllMouseQueues();
      const clampedSlot = Math.max(0, Math.min(maxConfigNum - 1, Number(targetSlotIdx) || 0));
      activeProfileRef.current = clampedSlot;
      setActiveProfile(clampedSlot);

      if (snapshot.dpiConfig) {
        dpiRef.current = snapshot.dpiConfig;
        setDpiConfig(snapshot.dpiConfig);
      }
      if (snapshot.sensorConfig) {
        setSensorConfig((prev) => ({ ...prev, ...snapshot.sensorConfig }));
      }
      if (snapshot.buttonMappings && typeof snapshot.buttonMappings === 'object') {
        setButtonMappings(snapshot.buttonMappings);
      }
      if (snapshot.powerConfig && typeof snapshot.powerConfig === 'object') {
        setPowerConfig((prev) => ({ ...prev, ...snapshot.powerConfig }));
      }

      if (!mouseProtocol) {
        addToast({ message: `已将方案写入板载槽位 P${clampedSlot + 1}`, type: 'success' });
        return;
      }

      setIsWriting(true);
      try {
        await mouseProtocol.switchProfileSlot(clampedSlot);
        if (snapshot.dpiConfig) {
          await mouseProtocol.setDpiConfigFull({
            profileIndex: clampedSlot,
            xyIndependent: Boolean(snapshot.dpiConfig.xyIndependent),
            stageCount: snapshot.dpiConfig.enabledCount || 6,
            activeStage: snapshot.dpiConfig.activeIndex || 0,
            stages: snapshot.dpiConfig.stages,
          });
        }
        if (snapshot.sensorConfig) {
          if (typeof snapshot.sensorConfig.pollingRate === 'number') {
            await mouseProtocol.setPollingRate(snapshot.sensorConfig.pollingRate);
          }
          await mouseProtocol.setPerformance({
            lodMm: snapshot.sensorConfig.lodMm,
            leftDebounceMs: snapshot.sensorConfig.leftDebounceMs,
            rightDebounceMs: snapshot.sensorConfig.rightDebounceMs,
            sensorMode: snapshot.sensorConfig.sensorMode,
            motionSync: snapshot.sensorConfig.motionSync,
            angleSnapping: snapshot.sensorConfig.angleSnapping,
            rippleControl: snapshot.sensorConfig.rippleControl,
            glassMode: snapshot.sensorConfig.glassMode,
            rotateVal: snapshot.sensorConfig.rotationAngle,
            ...(snapshot.powerConfig || {}),
          });
        }
        if (snapshot.buttonMappings && typeof snapshot.buttonMappings === 'object') {
          for (const [idxStr, action] of Object.entries(snapshot.buttonMappings)) {
            if (action) {
              await mouseProtocol.setButtonMapping(Number(idxStr), action);
            }
          }
        }
        addToast({ message: `已将方案写入板载槽位 P${clampedSlot + 1}`, type: 'success' });
      } catch {
        addToast({ message: t('mouse.writeFailed'), type: 'error' });
      } finally {
        setIsWriting(false);
      }
    },
    [cancelAllMouseQueues, maxConfigNum, mouseProtocol, addToast, t]
  );

  const handleResetDpi = useCallback(() => {
    handleChangeDpiConfig(DEFAULT_DPI_CONFIG, { flush: true });
    addToast({ message: '已恢复默认 DPI 档位', type: 'info' });
  }, [handleChangeDpiConfig, addToast]);

  const handleFactoryReset = useCallback(async () => {
    cancelAllMouseQueues();
    setDpiConfig(DEFAULT_DPI_CONFIG);
    setSensorConfig(DEFAULT_SENSOR_CONFIG);
    setButtonMappings({});
    setPowerConfig({ sleepMinutes: 5, neverSleep: false });
    await runMouseWrite(async (p) => {
      await p.restoreFactory('All');
      await syncFromHardware();
    }, t('mouse.factoryResetSuccess'));
  }, [runMouseWrite, syncFromHardware, t, cancelAllMouseQueues]);

  const hasAdvancedFeatures = useMemo(() => {
    const adv = capabilities?.mouse?.advancedFeatures;
    if (!adv || typeof adv !== 'object') return false;
    return Boolean(adv.virtualOffset || adv.sensorRotation || adv.dynamicDpi || adv.bhopGuard);
  }, [capabilities]);

  const navTabs = useMemo(() => {
    const list = [
      { id: 'buttons', label: t('mouse.tabButtons', '按键配置'), icon: MousePointerClick },
      { id: 'dpi', label: t('mouse.tabDpi', 'DPI 设置'), icon: Crosshair },
      { id: 'sensor', label: t('mouse.tabSensor', '性能设置'), icon: Sliders },
    ];
    if (hasAdvancedFeatures) {
      list.push({
        id: 'advanced',
        label: '高级设置',
        icon: Zap,
      });
    }
    if (magDock) {
      list.push({
        id: 'dock',
        label: t('mouse.tabDockLighting', '底座灯光'),
        icon: Sparkles,
        badge: 'Dock',
      });
    }
    list.push({ id: 'settings', label: t('mouse.tabSettings', '其他设置'), icon: Settings2 });
    return list;
  }, [t, hasAdvancedFeatures, magDock]);

  // 鼠标与磁吸底座不挂载任何 GIF 实时灯效子槽位，仅透传顶栏徽章（如自动切板载）
  const shellFeatureSlots = useMemo(() => {
    const raw = featureSlots || slots || null;
    if (!raw || typeof raw !== 'object') return null;
    const topbarBadges = Array.isArray(raw.topbarBadges)
      ? raw.topbarBadges
      : Array.isArray(raw['device.topbar.badge'])
        ? raw['device.topbar.badge']
        : [];
    return {
      topbarBadges,
      tabs: [],
      stageOverlays: [],
      subTabs: [],
    };
  }, [featureSlots, slots]);

  // 硬件真实性铁律透传至 DriverWorkspaceShell
  const liveSummary = useMemo(
    () => ({
      ...summary,
      connectionMode,
      batteryPercent,
      charging,
    }),
    [summary, connectionMode, batteryPercent, charging]
  );

  const batteryStatus = useMemo(
    () => ({
      batteryPercent,
      isCharging: charging,
      connectionMode,
    }),
    [batteryPercent, charging, connectionMode]
  );

  const showWirelessBattery = Boolean(capabilities.hasBattery && connectionMode !== 'wired');
  const resolvedBatteryPct =
    showWirelessBattery && typeof batteryPercent === 'number' ? Math.round(batteryPercent) : null;
  const isButtonsTab = activeTab === 'buttons';
  const isDockTab = activeTab === 'dock' && Boolean(magDock);
  const isProfilesTab = activeTab === 'profiles';
  const isFullWidthTab = isDockTab || isProfilesTab;

  return (
    <DriverWorkspaceShell
      deviceSummary={liveSummary}
      tabs={[]}
      onBackHome={onBackHome}
      featureSlots={shellFeatureSlots}
      slotContext={{
        deviceKey: summary.deviceKey,
        session,
        capabilityBus: capabilityBus || host?.capabilities,
        host,
        companions,
      }}
    >
      <div
        data-testid="mchose-mouse-workspace"
        className="app-body relative z-10 h-full w-full"
      >
        {/* 左侧旗舰导航栏（与迈从键盘 / 星闪工作区保持 1:1 结构与同心圆角体系） */}
        <aside
          data-glass="panel"
          className="sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer"
        >
          {/* 顶部设备状态卡片 */}
          <div
            data-glass="subcard"
            className="device-card af-lg-subcard !h-auto !justify-start !overflow-visible z-30 p-3 rounded-[var(--radius-in-panel-12)] relative mb-3 theme-component-layer"
            style={{ borderRadius: 'var(--radius-in-panel-12, 10px)' }}
          >
            <div className="flex items-center justify-between w-full mb-1.5 gap-1.5">
              <div className="min-w-0">
                <span
                  className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)] truncate block font-title"
                  title={summary.displayName}
                >
                  {summary.displayName}
                </span>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <Badge variant="accent" size="sm">
                    MCHOSE
                  </Badge>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    FW {deviceInfo?.firmwareVersion || '--'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                title={t('mouse.deviceFirmwareInfo', '设备硬件与外观设置')}
                className="af-press p-1 rounded-[var(--radius-control)] hover:bg-[var(--accent-soft)] text-[var(--accent-color)] transition-colors cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between w-full text-xs mb-2">
              {isLg3 ? (
                <LuminousMicroBadge tone={isLiveHardware ? 'emerald' : 'amber'}>
                  {isLiveHardware
                    ? t('mouse.dockLiveBadge', '已连接')
                    : t('mouse.dockMockPreviewBadge', '模拟预览')}
                </LuminousMicroBadge>
              ) : (
                <span className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isLiveHardware ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span
                    className={
                      isLiveHardware
                        ? 'text-emerald-500 font-semibold'
                        : 'text-amber-600 dark:text-amber-400 font-semibold'
                    }
                  >
                    {isLiveHardware
                      ? t('mouse.dockLiveBadge', '真机直连')
                      : t('mouse.dockMockPreviewBadge', '模拟预览')}
                  </span>
                </span>
              )}
              <span className="font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-semibold text-[var(--text-secondary)]">
                {sensorConfig.pollingRate}Hz
              </span>
            </div>

            {/* 通道与真实电量条（硬件真实性铁律：未读到电量不造假） */}
            <div className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px]">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
                {connectionMode === 'wired' ? (
                  <Cable className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                ) : (
                  <Radio className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                )}
                <span className="truncate">
                  {connectionMode === 'wired'
                    ? t('mouse.modeWired', 'USB 有线')
                    : connectionMode === 'bluetooth'
                      ? t('mouse.modeBluetooth', '蓝牙无线')
                      : t('mouse.mode24g', '2.4G 无线')}
                </span>
              </span>
              {resolvedBatteryPct !== null ? (
                <span
                  data-testid="mchose-mouse-sidebar-battery"
                  className={`inline-flex items-center gap-1 font-mono tabular-nums font-semibold shrink-0 ${
                    !charging && resolvedBatteryPct <= 20
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {charging ? (
                    <BatteryCharging className="w-3.5 h-3.5" />
                  ) : (
                    <BatteryMedium className="w-3.5 h-3.5" />
                  )}
                  <span>{resolvedBatteryPct}%</span>
                </span>
              ) : (
                <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {magDock ? '含磁吸底座' : '无底座版'}
                </span>
              )}
            </div>
          </div>

          {/* 中部功能导航 */}
          <div className="sidebar-scroll">
            <div className="nav-group">
              <div className="nav-group-title">功能配置</div>
              <div className="nav-list">
                {navTabs.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-tab={item.id}
                      data-active={active ? 'true' : 'false'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                        setActiveTab(item.id);
                      }}
                      className={`nav-item af-sidebar-item af-press sidebar-slide ${
                        active ? 'active' : ''
                      }`}
                    >
                      <span className="nav-icon">
                        <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text flex-1 text-left truncate">{item.label}</span>
                      {item.badge && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 方案管理单条激活胶囊 + 悬浮快切面板（与迈从键盘工作区保持 1:1 交互规范） */}
            <div className="nav-group mt-3">
              <div className="flex items-center justify-between pr-1">
                <div className="nav-group-title">{t('app.profileManagement', '方案管理')}</div>
                <span className="text-[11px] font-mono pb-2 text-[var(--text-tertiary)]">
                  {maxConfigNum} 槽板载
                </span>
              </div>
              <div className="nav-list relative">
                <div
                  ref={profileBtnRef}
                  onMouseEnter={openProfilePopover}
                  onMouseLeave={scheduleCloseProfilePopover}
                  className="w-full"
                >
                  <button
                    type="button"
                    data-testid="mouse-profile-sidebar-btn"
                    data-tab="profiles"
                    data-active={activeTab === 'profiles' ? 'true' : 'false'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                      setShowProfilePopover(false);
                      setActiveTab('profiles');
                    }}
                    className={`nav-item af-sidebar-item af-press sidebar-slide w-full flex items-center justify-between cursor-pointer ${
                      activeTab === 'profiles' ? 'active' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="nav-icon">
                        <Layers className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text truncate font-semibold">
                        {getProfileSlotTitle(activeProfile)}
                      </span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-mono font-semibold shrink-0 border border-[var(--accent-color)]/20">
                      #{activeProfile + 1}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <LiquidMenuPortal
              isOpen={showProfilePopover}
              anchorRef={profileBtnRef}
              menuRef={profileMenuRef}
              role="menu"
              onMouseEnter={openProfilePopover}
              onMouseLeave={scheduleCloseProfilePopover}
              menuClassName="af-lg-panel af-lg-popover af-squircle fixed z-[99998] w-[264px] rounded-[var(--radius-card,16px)] bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-[var(--border-hairline)] shadow-2xl p-3 text-xs space-y-2.5"
              menuStyle={{
                top: `${profilePopoverPos.top}px`,
                left: `${profilePopoverPos.left}px`,
              }}
            >
              <div
                data-testid="mouse-profile-popover"
                className="space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    快捷切换板载配置
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 font-semibold shrink-0">
                    硬件即时生效
                  </span>
                </div>

                <div className="space-y-1.5">
                  {Array.from({ length: maxConfigNum }, (_, idx) => {
                    const isAct = activeProfile === idx;
                    const slotTitle = getProfileSlotTitle(idx);
                    return (
                      <div
                        key={idx}
                        onClick={() => !isAct && !isWriting && handleSwitchProfile(idx)}
                        className={`px-2.5 py-2 rounded-[var(--radius-control,10px)] border flex items-center justify-between gap-2 transition-colors ${
                          isAct
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 hover:border-[var(--accent-color)]/50 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                              isAct
                                ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                                : 'bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {slotTitle}
                          </span>
                        </div>

                        {isAct ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <button
                            type="button"
                            disabled={isWriting || isSyncing}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSwitchProfile(idx);
                            }}
                            className="af-press px-2 py-0.5 text-[11px] font-semibold rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] cursor-pointer shrink-0"
                          >
                            切换
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfilePopover(false);
                    setActiveTab('profiles');
                  }}
                  className="af-press w-full py-2 px-3 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>进入配置方案管理中心</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </LiquidMenuPortal>
          </div>

          {/* 侧栏底部快捷操作 */}
          <div className="sidebar-footer pt-2.5 border-t border-[var(--border-hairline)] flex flex-col gap-1.5 shrink-0">
            {isLiveHardware && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={syncFromHardware}
                className="af-press w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{t('mouse.syncFromHardware', '从硬件回读')}</span>
              </button>
            )}
          </div>
        </aside>

        {/* 右侧主体工作区：由 .app-content 自身承担滚动与内边距，避免内部 0px 滚动框截断卡片左侧/顶部阴影 */}
        <main className="app-content">
          <MouseDriverWorkspace
              activeTab={activeTab === 'dock' && !magDock ? 'buttons' : activeTab}
              deviceName={summary.displayName}
              modelId={summary.modelKey || summary.protocolFamily}
              productId={summary.productId ?? null}
              capabilities={capabilities}
              deviceInfo={deviceInfo}
              batteryStatus={batteryStatus}
              dpiConfig={dpiConfig}
              sensorConfig={sensorConfig}
              buttonMappings={buttonMappings}
              selectedButtonIndex={selectedButtonIndex}
              powerConfig={powerConfig}
              advancedConfig={advancedConfig}
              profileNames={profileNames}
              activeProfile={activeProfile}
              profileCount={maxConfigNum}
              companionDock={magDock}
              dockProtocol={dockProtocol}
              dockLighting={dockLighting}
              isMock={isMockMode}
              isBusy={isWriting || isSyncing}
              onSelectButton={setSelectedButtonIndex}
              onChangeDpiConfig={handleChangeDpiConfig}
              onSelectActiveDpiStage={handleSelectActiveDpiStage}
              onResetDpi={handleResetDpi}
              onSetButtonMapping={handleSetButtonMapping}
              onResetButtons={handleResetButtons}
              onSetPollingRate={handleSetPollingRate}
              onSetLod={handleSetLod}
              onSetDebounce={handleSetDebounce}
              onSetSensorMode={handleSetSensorMode}
              onSetSensorFeature={handleSetSensorFeature}
              onSetRotationAngle={handleSetRotationAngle}
              onSetPowerConfig={handleSetPowerConfig}
              onChangeAdvancedConfig={setAdvancedConfig}
              onSwitchProfile={handleSwitchProfile}
              onRenameProfile={handleRenameProfile}
              onApplyProfileSnapshot={handleApplyProfileSnapshot}
              onOpenDockTab={() => magDock && setActiveTab('dock')}
              onFactoryReset={handleFactoryReset}
              onDockLightingChange={setDockLighting}
            />
        </main>
      </div>
    </DriverWorkspaceShell>
  );
}

export function MchoseMouseWorkspace(props) {
  return (
    <MchoseMouseHostProvider host={props?.host || null}>
      <MchoseMouseWorkspaceInner {...props} />
    </MchoseMouseHostProvider>
  );
}

export default MchoseMouseWorkspace;
