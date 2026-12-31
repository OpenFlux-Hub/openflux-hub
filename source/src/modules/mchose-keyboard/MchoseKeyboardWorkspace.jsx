import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Lightbulb,
  Zap,
  Keyboard,
  Layers,
  Sliders,
  Settings2,
  Cpu,
  RefreshCw,
  ShieldCheck,
  RotateCcw,
  Info,
  CheckSquare,
  FlipHorizontal,
  Gamepad2,
  XCircle,
  Trash2,
  Command,
  CheckCircle2,
  ArrowRight,
  BatteryMedium,
  BatteryCharging,
  Radio,
  Cable,
  Sparkles,
  Puzzle,
} from 'lucide-react';
import {
  MchoseHostBridgeProvider,
  useI18n,
  useToast,
  useTheme,
  LocalSlotErrorBoundary,
  DriverWorkspaceShell,
  Badge,
  Button,
  SegmentedPill,
  LiquidMenuPortal,
  LuminousMicroBadge,
  HairlineDivider,
  GlassEffectContainer,
  GlassButton,
} from './ui/LocalHostBridge.jsx';
import {
  getOrCreateKeyboardProtocol,
  isLiveWebHidDevice,
  resolveGlwCalibrationKeyIndex,
  getDefaultMchoseProfileName,
  GLW_MAIN_LIGHT_KEY_TO_ID,
  GLW_SIDE_LIGHT_KEY_TO_ID,
} from './protocol/MchoseKeyboardProtocol.js';
import { decodeGlwKey, formatGlwKeybindLabel } from './services/mchoseKeycodeMapper.js';
import { createCoalescedWriteQueue } from './protocol/writeCoalescer.js';
import {
  getMchoseLayout,
  getMchoseLayoutMeta,
  resolveMchoseModelKey,
  detectMchoseSpecialControlsFromMatrix,
} from './constants/mchoseLayouts.js';
import { getMchoseSwitchesForModel } from './constants/mchoseSwitches.js';
import {
  MCHOSE_KB_MAIN_EFFECTS,
  MCHOSE_QHW_MAIN_EFFECTS,
  getMchoseSideEffects,
  getMchoseSide2Effects,
} from './constants/mchoseLighting.js';
import MchoseKeyboardCanvas, { GT75_FALLBACK_ROWS } from './ui/MchoseKeyboardCanvas.jsx';
import MchoseLightingTab from './ui/MchoseLightingTab.jsx';
import MchoseTriggerTab from './ui/MchoseTriggerTab.jsx';
import MchoseDeadzoneTab from './ui/MchoseDeadzoneTab.jsx';
import MchoseSwitchTab from './ui/MchoseSwitchTab.jsx';
import MchoseCalibrationModal from './ui/MchoseCalibrationModal.jsx';
import MchoseKeybindsTab from './ui/MchoseKeybindsTab.jsx';
import MchoseSpecialKeyPanel from './ui/MchoseSpecialKeyPanel.jsx';
import MchoseAdvancedTab from './ui/MchoseAdvancedTab.jsx';
import MchoseMacroTab from './ui/MchoseMacroTab.jsx';
import MchoseProfileManagerTab from './ui/MchoseProfileManagerTab.jsx';
import MchosePerformanceTab from './ui/MchosePerformanceTab.jsx';
import MchoseSettingsTab from './ui/MchoseSettingsTab.jsx';

const DEFAULT_MAIN_LIGHT = {
  enabled: true,
  effect: 1,
  brightness: 80,
  speed: 2,
  speedPercent: 50,
  direction: 0,
  rainbow: true,
  color: '#3C61F2',
};

const DEFAULT_SIDE_LIGHT = {
  enabled: true,
  effect: 0,
  brightness: 80,
  speed: 2,
  speedPercent: 50,
  rainbow: true,
  color: '#3C61F2',
};

const DEFAULT_SIDE2_LIGHT = {
  enabled: true,
  effect: 0,
  brightness: 80,
  speed: 2,
  speedPercent: 50,
  rainbow: true,
  color: '#00E5FF',
};

const DEFAULT_PROFILE_SLOTS = ['Config1', 'Config2', 'Config3'];

const LAYER_SHORTCUTS = [
  { id: 'win_default', labelKey: 'mchose.layerWinDefault' },
  { id: 'win_fn', labelKey: 'mchose.layerWinFn' },
  { id: 'mac_default', labelKey: 'mchose.layerMacDefault' },
  { id: 'mac_fn', labelKey: 'mchose.layerMacFn' },
];

function hexToRgbTuple(hex) {
  const clean = String(hex || '#3C61F2').replace('#', '').trim();
  if (clean.length !== 6) return [60, 97, 242];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function rgbTupleToHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length < 3) return '#3C61F2';
  return (
    '#' +
    rgb
      .slice(0, 3)
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(Number(v) || 0)))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()
  );
}

function formatProfileSlotName(rawName, displayIdx) {
  const trimmed = String(rawName || '').trim();
  if (
    !trimmed ||
    /^i18n\s*<[^>]*>$/i.test(trimmed) ||
    trimmed.toLowerCase().includes('i18n<') ||
    /^default_profile_\d+$/i.test(trimmed)
  ) {
    return getDefaultMchoseProfileName(displayIdx);
  }
  return trimmed;
}

function buildProfileNamesMapFromRaw(rawNames) {
  const map = {};
  if (!Array.isArray(rawNames)) return map;
  for (let i = 0; i < 4; i += 1) {
    const val = typeof rawNames[i] === 'string' ? rawNames[i].trim() : '';
    if (val) map[`Config${i + 1}`] = val;
  }
  return map;
}

function flattenRows(rows) {
  const out = [];
  (rows || GT75_FALLBACK_ROWS).forEach((row) => {
    if (Array.isArray(row)) {
      row.forEach((k) => {
        const idx = k?.keyIndex ?? k?.index;
        if (k && idx !== undefined) {
          out.push({ ...k, index: idx });
        }
      });
    }
  });
  return out;
}

function normalizeFeatureSlots(featureSlots) {
  const out = {
    tabs: [],
    topbarBadges: [],
    stageOverlays: [],
    subTabs: [],
  };
  if (!featureSlots) return out;

  if (Array.isArray(featureSlots)) {
    for (const item of featureSlots) {
      if (!item || typeof item !== 'object') continue;
      if (item.slot === 'device.tab') out.tabs.push(item);
      else if (item.slot === 'device.topbar.badge') out.topbarBadges.push(item);
      else if (item.slot === 'device.stage.overlay') out.stageOverlays.push(item);
      else if (item.slot === 'device.lighting.subtab' || item.slot === 'device.subtab') {
        out.subTabs.push(item);
      }
    }
    return out;
  }

  if (typeof featureSlots === 'object') {
    const pushAll = (target, list) => {
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item) target.push(item);
        }
      }
    };
    pushAll(out.tabs, featureSlots.tabs);
    pushAll(out.tabs, featureSlots['device.tab']);
    pushAll(out.topbarBadges, featureSlots.topbarBadges);
    pushAll(out.topbarBadges, featureSlots['device.topbar.badge']);
    pushAll(out.stageOverlays, featureSlots.stageOverlays);
    pushAll(out.stageOverlays, featureSlots['device.stage.overlay']);
    pushAll(out.subTabs, featureSlots.subTabs);
    pushAll(out.subTabs, featureSlots['device.lighting.subtab']);
  }

  return out;
}

function buildDefaultKeyPerfMap(keys, wasdSet) {
  const map = {};
  (keys || []).forEach((k) => {
    const isWasd = wasdSet.has(k.index);
    map[k.index] = {
      keyIndex: k.index,
      switchType: 0,
      keyMode: isWasd ? 2 : 0,
      rtEnabled: isWasd,
      rtContinuous: isWasd,
      continuousRt: isWasd,
      actuationMm: isWasd ? 0.5 : 1.5,
      rtPressMm: 0.1,
      rtReleaseMm: 0.1,
      topDeadzoneMm: 0.1,
      bottomDeadzoneMm: 0.1,
      precisionMm: 0.01,
    };
  });
  return map;
}

function buildEmptyMacroSlots() {
  return Array.from({ length: 16 }, (_, idx) => ({
    id: `M${idx}`,
    index: idx,
    name: `M${idx}`,
    mode: 1,
    repeatCount: 1,
    actions: [],
  }));
}

const MCHOSE_MACRO_LIB_LIMIT = 30;
const MCHOSE_MACRO_LIB_STORAGE_PREFIX = 'openflux.mchose.macroLibrary.v1.';

function loadMacroLibraryFromStorage(deviceKey) {
  if (typeof window === 'undefined' || !window.localStorage || !deviceKey) return [];
  try {
    const raw = window.localStorage.getItem(`${MCHOSE_MACRO_LIB_STORAGE_PREFIX}${deviceKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
      .slice(0, MCHOSE_MACRO_LIB_LIMIT)
      .map((item) => ({
        id: item.id,
        name: String(item.name || '未命名快捷指令').trim() || '未命名快捷指令',
        mode: item.mode === 0 || item.mode === 1 || item.mode === 255 ? item.mode : 1,
        useDefaultDelay: Boolean(item.useDefaultDelay),
        defaultDelayMs: Math.max(5, Math.min(65535, Math.round(Number(item.defaultDelayMs) || 50))),
        actions: Array.isArray(item.actions) ? item.actions : [],
        hardwareSlot:
          Number.isInteger(item.hardwareSlot) && item.hardwareSlot >= 0 && item.hardwareSlot < 16
            ? item.hardwareSlot
            : null,
        updatedAt: Number(item.updatedAt) || Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveMacroLibraryToStorage(deviceKey, list) {
  if (typeof window === 'undefined' || !window.localStorage || !deviceKey) return;
  try {
    window.localStorage.setItem(
      `${MCHOSE_MACRO_LIB_STORAGE_PREFIX}${deviceKey}`,
      JSON.stringify(Array.isArray(list) ? list.slice(0, MCHOSE_MACRO_LIB_LIMIT) : [])
    );
  } catch {
    // 忽略配额或隐私模式异常
  }
}

function generateNextMacroName(existingList = [], basePrefix = '键盘快捷指令') {
  const used = new Set(existingList.map((m) => String(m?.name || '').trim()));
  let idx = 1;
  while (used.has(`${basePrefix}${idx}`) && idx < 999) idx += 1;
  return `${basePrefix}${idx}`;
}

function reconcileHardwareMacrosIntoLibrary(hwSlots, prevLibrary) {
  const next = Array.isArray(prevLibrary) ? prevLibrary.map((item) => ({ ...item })) : [];
  if (!Array.isArray(hwSlots)) return next;
  const linkedBySlot = new Map();
  next.forEach((item, idx) => {
    if (Number.isInteger(item.hardwareSlot) && item.hardwareSlot >= 0 && item.hardwareSlot < 16) {
      linkedBySlot.set(item.hardwareSlot, idx);
    }
  });
  for (const hw of hwSlots) {
    const slotIdx = Number(hw?.index);
    if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= 16) continue;
    const hwActions = Array.isArray(hw?.actions) ? hw.actions : [];
    const linkedIdx = linkedBySlot.get(slotIdx);
    if (linkedIdx !== undefined) {
      if (hwActions.length > 0) {
        const cur = next[linkedIdx];
        next[linkedIdx] = {
          ...cur,
          mode: hw.mode === 0 || hw.mode === 1 || hw.mode === 255 ? hw.mode : cur.mode,
          actions: hwActions,
        };
      }
      continue;
    }
    if (hwActions.length > 0 && next.length < MCHOSE_MACRO_LIB_LIMIT) {
      next.push({
        id: `hw_slot_${slotIdx}_${Date.now()}`,
        name: `板载快捷指令 ${slotIdx + 1}`,
        mode: hw.mode === 0 || hw.mode === 1 || hw.mode === 255 ? hw.mode : 1,
        useDefaultDelay: false,
        defaultDelayMs: 50,
        actions: hwActions,
        hardwareSlot: slotIdx,
        updatedAt: Date.now(),
      });
    }
  }
  return next;
}

function inferModelKey(session, externalDeviceSummary) {
  return resolveMchoseModelKey({
    productId: session?.productId ?? externalDeviceSummary?.productId ?? session?.hidDevice?.productId,
    vendorId: session?.vendorId ?? externalDeviceSummary?.vendorId ?? session?.hidDevice?.vendorId,
    modelKey: session?.modelKey || session?.identity?.modelKey || externalDeviceSummary?.modelKey,
    displayName: externalDeviceSummary?.displayName || session?.displayName,
    productName: session?.productName || session?.hidDevice?.productName,
    keyCount: externalDeviceSummary?.keyCount ?? session?.keyCount,
  });
}

function MchoseKeyboardWorkspaceInner({
  session = null,
  host = null,
  capabilityBus = null,
  featureSlots = null,
  slots = null,
  onBackHome,
  deviceSummary: externalDeviceSummary = null,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useTheme();
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const resolvedCapBus = capabilityBus || host?.capabilities || host?.capabilityBus || null;
  const rawSlots = featureSlots || slots || null;
  const normalizedSlots = useMemo(() => normalizeFeatureSlots(rawSlots), [rawSlots]);

  const modelKey = useMemo(
    () => inferModelKey(session, externalDeviceSummary),
    [session, externalDeviceSummary]
  );

  const layoutMeta = useMemo(
    () => getMchoseLayoutMeta(modelKey),
    [modelKey]
  );

  const protocolFamily = useMemo(() => {
    if (session?.protocolFamily) return String(session.protocolFamily).toLowerCase();
    return layoutMeta.protocolFamily || 'glw';
  }, [session?.protocolFamily, layoutMeta.protocolFamily]);

  const isMagnetic = useMemo(() => {
    if (typeof session?.isMagnetic === 'boolean') return session.isMagnetic;
    if (typeof externalDeviceSummary?.isMagnetic === 'boolean') {
      return externalDeviceSummary.isMagnetic;
    }
    return protocolFamily !== 'qhw';
  }, [session?.isMagnetic, externalDeviceSummary?.isMagnetic, protocolFamily]);

  const isLiveHardware = useMemo(
    () => Boolean(!session?.isMock && isLiveWebHidDevice(session?.hidDevice)),
    [session?.isMock, session?.hidDevice]
  );

  const isMock = !isLiveHardware;

  const visualLayout = useMemo(() => {
    const rows = layoutMeta.layout || getMchoseLayout(modelKey);
    return Array.isArray(rows) && rows.length > 0 ? rows : GT75_FALLBACK_ROWS;
  }, [layoutMeta.layout, modelKey]);

  const allKeys = useMemo(() => flattenRows(visualLayout), [visualLayout]);
  const allIndices = useMemo(() => allKeys.map((k) => k.index), [allKeys]);
  const spaceKeyIndex = useMemo(() => {
    const sp = allKeys.find((k) => k.id === 'Space' || String(k.label || '').toLowerCase() === 'space');
    return sp ? sp.index : null;
  }, [allKeys]);
  const modelExtraKeys = layoutMeta.extraKeys || [];
  const modelSpaceLedIndices = layoutMeta.spaceLedIndices || [];
  const modelSideLedIndices = layoutMeta.sideLedIndices || [];
  const modelSide2LedIndices = layoutMeta.side2LedIndices || [];
  const modelAmbientLedIndices = layoutMeta.allAmbientLedIndices || [];
  const sideLightCustomEffectId = layoutMeta.sideLightCustomEffectId ?? 6;
  const side2LightCustomEffectId = layoutMeta.side2LightCustomEffectId ?? -1;
  const side2LightFollowEffectId = layoutMeta.side2LightFollowEffectId ?? 0;
  const wasdIndices = useMemo(() => {
    const ids = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
    const matched = allKeys.filter(
      (k) => ids.has(k.id) || ['W', 'A', 'S', 'D'].includes(String(k.label || '').toUpperCase())
    );
    return matched.length > 0 ? matched.map((k) => k.index) : [];
  }, [allKeys]);

  const [autoDetectedSpecialKeys, setAutoDetectedSpecialKeys] = useState([]);
  const [activeSpecialControl, setActiveSpecialControl] = useState(null);
  const [activeSpecialSlotId, setActiveSpecialSlotId] = useState('single');
  const [applySpecialToAllProfiles, setApplySpecialToAllProfiles] = useState(true);

  const sideKeys = useMemo(() => {
    const base = layoutMeta.sideKeys && layoutMeta.sideKeys.length > 0 ? layoutMeta.sideKeys : [];
    if (!Array.isArray(autoDetectedSpecialKeys) || autoDetectedSpecialKeys.length === 0) {
      return base;
    }
    const existingIds = new Set(base.map((k) => k.keyIndex));
    const extras = autoDetectedSpecialKeys.filter((k) => !existingIds.has(k.keyIndex));
    return extras.length > 0 ? [...base, ...extras] : base;
  }, [layoutMeta.sideKeys, autoDetectedSpecialKeys]);

  const effectiveExtraKeys = useMemo(() => {
    if (!Array.isArray(autoDetectedSpecialKeys) || autoDetectedSpecialKeys.length === 0) {
      return modelExtraKeys;
    }
    const seen = new Set(modelExtraKeys.map((k) => k.keyIndex));
    return [...modelExtraKeys, ...autoDetectedSpecialKeys.filter((k) => !seen.has(k.keyIndex))];
  }, [modelExtraKeys, autoDetectedSpecialKeys]);

  const hasSideSaber = Boolean(layoutMeta.hasSideLight);
  const hasSide2Light = Boolean(layoutMeta.hasSideLight2);
  const showSideLedStripOnCanvas = hasSideSaber || hasSide2Light;
  const supportsSpaceMultiLed = modelSpaceLedIndices.length >= 2;

  const hasBattery = useMemo(() => {
    if (typeof externalDeviceSummary?.hasBattery === 'boolean') {
      return externalDeviceSummary.hasBattery;
    }
    if (typeof session?.hasBattery === 'boolean') return session.hasBattery;
    // GT 75 是纯有线磁轴键盘，绝不显示电池；仅 QHW 无线机械键盘具备电池
    return protocolFamily === 'qhw';
  }, [externalDeviceSummary?.hasBattery, session?.hasBattery, protocolFamily]);

  const capabilities = useMemo(
    () => ({
      hasBattery,
      isWired: !hasBattery,
      supportedPollingRates: isMagnetic ? [1000, 2000, 4000, 8000, 16000] : [125, 250, 500, 1000],
      keyboard: {
        magneticAxis: isMagnetic,
        maxPollingRate: isMagnetic ? 16000 : 1000,
        pollingRates: isMagnetic ? [1000, 2000, 4000, 8000, 16000] : [125, 250, 500, 1000],
        sleepSupported: hasBattery,
        debounce: true,
        onboardProfiles: true,
        onboardSlotCount: 3,
        macros: true,
        advancedKeys: isMagnetic ? ['SOCD', 'RS', 'LT', 'DKS', 'MT', 'TGL'] : [],
        lighting: {
          supported: true,
          mainBacklight: true,
          decorateStrip: hasSideSaber,
        },
        performanceFeatures: {
          shakeOptimization: true,
          rtStability: isMagnetic,
          bottomRtStability: isMagnetic,
          adaptiveCalibration: isMagnetic,
          winLock: true,
          altTabLock: true,
          altF4Lock: true,
          macMode: true,
        },
      },
    }),
    [hasBattery, isMagnetic, hasSideSaber]
  );

  const supportedAdvancedTypes = capabilities.keyboard.advancedKeys;
  const hasAdvancedKeys = supportedAdvancedTypes.length > 0;
  const hasLighting = true;
  const hasMacros = true;
  const defaultInitialTab = isMagnetic ? 'trigger' : 'lighting';

  const [activeTab, setActiveTab] = useState(defaultInitialTab);
  const [triggerSubTab, setTriggerSubTab] = useState('trigger'); // 'trigger' | 'deadzone' | 'switch'
  const [lightingSubTab, setLightingSubTab] = useState('onboard'); // 'onboard' | injected slotId
  const [paramPreviewMode, setParamPreviewMode] = useState('ap'); // 'ap' | 'rt' | 'deadzone'
  const [hoveredKeyTooltip, setHoveredKeyTooltip] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [showCalibModal, setShowCalibModal] = useState(false);
  const [showProfilePopover, setShowProfilePopover] = useState(false);
  const [profilePopoverPos, setProfilePopoverPos] = useState({ top: 360, left: 248 });

  const profileBtnRef = useRef(null);
  const profileMenuRef = useRef(null);
  const profileHoverTimerRef = useRef(null);

  const [deviceInfo, setDeviceInfo] = useState(() => ({
    name:
      externalDeviceSummary?.displayName ||
      session?.displayName ||
      session?.productName ||
      layoutMeta.displayName ||
      'MCHOSE Keyboard',
    firmwareVersion: session?.firmwareVersion || (isMock ? 'V2.04' : '--'),
    vid: session?.vendorId ?? 0x3837,
    pid: session?.productId ?? 0x302d,
    protocol: protocolFamily === 'qhw' ? 'QHW-3Mode' : 'GLW-Hall',
    isU3Mode: false,
    connectionMode: hasBattery ? '2.4g' : 'wired',
  }));

  const [batteryStatus, setBatteryStatus] = useState(() =>
    hasBattery
      ? {
          batteryPercent: isMock ? 86 : null,
          isCharging: false,
          connectionMode: '2.4g',
        }
      : null
  );

  const resolvedDeviceSummary = externalDeviceSummary || session?.deviceSummary || null;
  const initialProfileOrder = useMemo(() => {
    const o = resolvedDeviceSummary?.profileOrder;
    return Array.isArray(o) && o.length === 4 ? [...o] : [0, 1, 2, 3];
  }, [resolvedDeviceSummary?.profileOrder]);
  const initialProfileCount = Math.max(
    1,
    Math.min(3, Number(resolvedDeviceSummary?.enabledProfileCount) || DEFAULT_PROFILE_SLOTS.length)
  );

  const [activeProfile, setActiveProfile] = useState(
    () =>
      typeof resolvedDeviceSummary?.activeProfile === 'number'
        ? resolvedDeviceSummary.activeProfile
        : 0
  );
  const [profileOrder, setProfileOrder] = useState(initialProfileOrder);
  const [profileSlots, setProfileSlots] = useState(() =>
    initialProfileOrder.slice(0, initialProfileCount).map((hwIdx) => `Config${hwIdx + 1}`)
  );
  const profileSlotIndices = useMemo(
    () =>
      profileSlots.map((slotKey, fallbackIdx) => {
        const parsed = parseInt(String(slotKey || '').replace(/^Config/i, ''), 10);
        return Number.isInteger(parsed) && parsed >= 1 && parsed <= 4 ? parsed - 1 : fallbackIdx;
      }),
    [profileSlots]
  );
  const activeDisplayIdx = useMemo(() => {
    const pos = profileSlotIndices.indexOf(activeProfile);
    return pos >= 0 ? pos : 0;
  }, [profileSlotIndices, activeProfile]);
  const rawHardwareProfileNamesRef = useRef(
    Array.isArray(resolvedDeviceSummary?.profileNames)
      ? Array.from({ length: 4 }, (_, i) =>
          typeof resolvedDeviceSummary.profileNames[i] === 'string'
            ? resolvedDeviceSummary.profileNames[i]
            : ''
        )
      : ['', '', '', '']
  );
  const [profileNames, setProfileNames] = useState(() =>
    buildProfileNamesMapFromRaw(resolvedDeviceSummary?.profileNames)
  );
  const [pollingRate, setPollingRate] = useState(isMagnetic ? 8000 : 1000);
  const [perfFlags, setPerfFlags] = useState({
    rtStability: 5,
    debounceLevel: 0,
    bottomRapidTriggerMode: true,
    adaptiveCalibration: true,
    sleepMinutes: 3,
    neverSleep: false,
    winLock: false,
    altTabLock: false,
    altF4Lock: false,
    macMode: false,
  });

  // 灯光状态
  const [activeLightZone, setActiveLightZone] = useState('main');
  const [mainLight, setMainLight] = useState(DEFAULT_MAIN_LIGHT);
  const [sideLight, setSideLight] = useState(DEFAULT_SIDE_LIGHT);
  const [sideLight2, setSideLight2] = useState(DEFAULT_SIDE2_LIGHT);
  const [perKeyColors, setPerKeyColors] = useState({});
  const [gifPreviewColors, setGifPreviewColors] = useState(null);
  const handleGifFramePreview = useCallback((frameRgb, layout) => {
    if (!(frameRgb instanceof Uint8Array) || !layout?.keys?.length) {
      setGifPreviewColors(null);
      return;
    }
    const next = {};
    const toHex = (v) => Math.max(0, Math.min(255, Number(v) || 0)).toString(16).padStart(2, '0');
    const total = Math.floor(frameRgb.length / 3);
    for (let i = 0; i < layout.keys.length && i < total; i += 1) {
      const k = layout.keys[i];
      const targetIdx = k.ledIndex ?? k.keyIndex ?? k.index ?? i;
      next[targetIdx] = `#${toHex(frameRgb[i * 3])}${toHex(frameRgb[i * 3 + 1])}${toHex(frameRgb[i * 3 + 2])}`;
    }
    setGifPreviewColors(next);
  }, []);

  useEffect(() => {
    setActiveLightZone((prev) => {
      if (prev === 'side' && !hasSideSaber) return 'main';
      if (prev === 'side2' && !hasSide2Light) return 'main';
      return prev;
    });
  }, [modelKey, hasSideSaber, hasSide2Light]);
  const [brushColor, setBrushColor] = useState('#3C61F2');
  // 具备多灯珠空格的机型在「灯光配置」页始终按真实物理灯珠独立展开（对齐星闪）
  const spaceMultiLedMode = supportsSpaceMultiLed;

  // 触发与校准状态（进入设备页默认不选中任何按键，保留右侧「WASD 急停」快捷按钮供手动一键选取）
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [keyPerfMap, setKeyPerfMap] = useState(() =>
    buildDefaultKeyPerfMap(allKeys, new Set(wasdIndices))
  );
  const [berserkMode, setBerserkMode] = useState(false);
  const [rtSeparate, setRtSeparate] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [liveTravelEnabled, setLiveTravelEnabled] = useState(false);
  const [liveTravelMap, setLiveTravelMap] = useState({});
  const [liveTravelMeta, setLiveTravelMeta] = useState({
    activeKeyIndex: null,
    activeKeyLabel: '',
    activeTravelMm: 0,
    activeRawTravel: 0,
    peakTravelMm: 0,
  });
  const [calibratedKeyIndices, setCalibratedKeyIndices] = useState([]);
  const liveTravelRef = useRef(liveTravelEnabled);
  liveTravelRef.current = liveTravelEnabled;
  const isCalibratingRef = useRef(isCalibrating);
  isCalibratingRef.current = isCalibrating;
  const defaultKeyMatricesRef = useRef({});
  const getDefaultMatrixCached = useCallback(
    (layerIdx, profileIdx = activeProfileRef.current) => {
      return (
        defaultKeyMatricesRef.current[`${profileIdx}:${layerIdx}`] ||
        defaultKeyMatricesRef.current[`0:${layerIdx}`] ||
        null
      );
    },
    []
  );
  const liveTravelEntriesRef = useRef({});
  const livePeakTravelRef = useRef(0);
  const livePeakDecayTimerRef = useRef(null);
  const sessionPressedKeysRef = useRef(new Set());
  const sessionCalibratedKeysRef = useRef(new Set());
  const previousCalibratedKeysRef = useRef(new Set());
  const liveTravelTimestampsRef = useRef(new Map());
  const travelDecayTimerRef = useRef(null);

  // 滑块 / 调色盘连续拖拽同步 Ref 与防抖合批串行队列（避免 React 19 闭包竞态与 isWriting 锁死拖拽）
  const activeProfileRef = useRef(activeProfile);
  activeProfileRef.current = activeProfile;
  const switchingProfileUntilRef = useRef(0);
  const profileSyncTimerRef = useRef(null);
  const selectedIndicesRef = useRef(selectedIndices);
  selectedIndicesRef.current = selectedIndices;
  const keyPerfMapRef = useRef(keyPerfMap);
  keyPerfMapRef.current = keyPerfMap;
  const mainLightRef = useRef(mainLight);
  mainLightRef.current = mainLight;
  const sideLightRef = useRef(sideLight);
  sideLightRef.current = sideLight;
  const sideLight2Ref = useRef(sideLight2);
  sideLight2Ref.current = sideLight2;
  const perfFlagsRef = useRef(perfFlags);
  perfFlagsRef.current = perfFlags;

  const pendingTriggerEntriesRef = useRef(new Map());
  const pendingPerfFlagsRef = useRef({});
  const writeErrorHandlerRef = useRef(null);
  writeErrorHandlerRef.current = (err) => {
    addToast({ message: err?.message || t('mchose.writeFailed', '写入设备失败'), type: 'error' });
  };

  const triggerWriteQueueRef = useRef(null);
  if (!triggerWriteQueueRef.current) {
    triggerWriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => writeErrorHandlerRef.current?.(err),
    });
  }
  const mainLightWriteQueueRef = useRef(null);
  if (!mainLightWriteQueueRef.current) {
    mainLightWriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => writeErrorHandlerRef.current?.(err),
    });
  }
  const sideLightWriteQueueRef = useRef(null);
  if (!sideLightWriteQueueRef.current) {
    sideLightWriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => writeErrorHandlerRef.current?.(err),
    });
  }
  const sideLight2WriteQueueRef = useRef(null);
  if (!sideLight2WriteQueueRef.current) {
    sideLight2WriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => writeErrorHandlerRef.current?.(err),
    });
  }
  const perfFlagWriteQueueRef = useRef(null);
  if (!perfFlagWriteQueueRef.current) {
    perfFlagWriteQueueRef.current = createCoalescedWriteQueue({
      delayMs: 90,
      onError: (err) => writeErrorHandlerRef.current?.(err),
    });
  }

  const cancelAllCoalescedQueues = useCallback(() => {
    triggerWriteQueueRef.current?.cancel();
    mainLightWriteQueueRef.current?.cancel();
    sideLightWriteQueueRef.current?.cancel();
    sideLight2WriteQueueRef.current?.cancel();
    perfFlagWriteQueueRef.current?.cancel();
    pendingTriggerEntriesRef.current.clear();
    pendingPerfFlagsRef.current = {};
  }, []);

  const isAnyCoalescedWriteActive = useCallback(
    (cooldownMs = 900) =>
      Boolean(
        triggerWriteQueueRef.current?.isRecentlyActive(cooldownMs) ||
          mainLightWriteQueueRef.current?.isRecentlyActive(cooldownMs) ||
          sideLightWriteQueueRef.current?.isRecentlyActive(cooldownMs) ||
          sideLight2WriteQueueRef.current?.isRecentlyActive(cooldownMs) ||
          perfFlagWriteQueueRef.current?.isRecentlyActive(cooldownMs)
      ),
    []
  );

  // 按键配置（4层）、高级按键与16组硬件宏状态
  const [activeLayer, setActiveLayer] = useState('win_default');
  const [layerKeybindsMap, setLayerKeybindsMap] = useState({
    win_default: {},
    win_fn: {},
    mac_default: {},
    mac_fn: {},
  });
  const [layerRemappedFlagsMap, setLayerRemappedFlagsMap] = useState({
    win_default: {},
    win_fn: {},
    mac_default: {},
    mac_fn: {},
  });
  const [advancedBindings, setAdvancedBindings] = useState([]);
  const [macros, setMacros] = useState(() => buildEmptyMacroSlots());
  const macrosRef = useRef(macros);
  macrosRef.current = macros;
  const [macroLibrary, setMacroLibrary] = useState([]);
  const macroLibraryRef = useRef(macroLibrary);
  macroLibraryRef.current = macroLibrary;
  const [selectedMacroId, setSelectedMacroId] = useState(null);
  const [isSyncingMacros, setIsSyncingMacros] = useState(false);

  const keybindLabels = layerKeybindsMap[activeLayer] || {};

  const lightingCatalog = useMemo(
    () => ({
      main: protocolFamily === 'qhw' ? MCHOSE_QHW_MAIN_EFFECTS : MCHOSE_KB_MAIN_EFFECTS,
      side: getMchoseSideEffects(modelKey, protocolFamily),
      side2: getMchoseSide2Effects(modelKey, protocolFamily, layoutMeta.side2LightType),
    }),
    [modelKey, protocolFamily, layoutMeta.side2LightType]
  );

  const effectiveSwitches = useMemo(
    () => getMchoseSwitchesForModel(modelKey),
    [modelKey]
  );

  const switchByTypeMap = useMemo(() => {
    const map = {};
    effectiveSwitches.forEach((sw) => {
      const id = sw.switchType ?? sw.id;
      if (id != null) map[id] = sw;
    });
    return map;
  }, [effectiveSwitches]);

  const protocol = useMemo(() => {
    if (!isLiveHardware) return null;
    return getOrCreateKeyboardProtocol(session.hidDevice, {
      protocolFamily,
      keyCount: allKeys.length || 82,
    });
  }, [isLiveHardware, session?.hidDevice, protocolFamily, allKeys.length]);

  const deviceName =
    deviceInfo?.name ||
    externalDeviceSummary?.displayName ||
    session?.displayName ||
    session?.productName ||
    'MCHOSE GT 75';

  const deviceKey =
    externalDeviceSummary?.deviceKey ||
    session?.deviceKey ||
    session?.identity?.deviceKey ||
    `mchose-kb-${modelKey}`;

  // 切换设备时加载该设备专属软件快捷指令库
  useEffect(() => {
    const loaded = loadMacroLibraryFromStorage(deviceKey);
    macroLibraryRef.current = loaded;
    setMacroLibrary(loaded);
    setSelectedMacroId(loaded[0]?.id || null);
  }, [deviceKey]);

  const updateMacroLibrary = useCallback(
    (updater) => {
      setMacroLibrary((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const normalized = Array.isArray(next) ? next.slice(0, MCHOSE_MACRO_LIB_LIMIT) : [];
        macroLibraryRef.current = normalized;
        saveMacroLibraryToStorage(deviceKey, normalized);
        return normalized;
      });
    },
    [deviceKey]
  );

  const resolveMacroSlotLabel = useCallback((slotIdx) => {
    const matched = macroLibraryRef.current.find((m) => m.hardwareSlot === slotIdx);
    return matched?.name || `M${slotIdx + 1}`;
  }, []);

  // 当设备切换时重置数组并保持默认不选中任何按键，清理未发出的防抖队列
  useEffect(() => {
    cancelAllCoalescedQueues();
    const initialSelected = [];
    const initialPerfMap = buildDefaultKeyPerfMap(allKeys, new Set(wasdIndices));
    selectedIndicesRef.current = initialSelected;
    keyPerfMapRef.current = initialPerfMap;
    setSelectedIndices(initialSelected);
    setKeyPerfMap(initialPerfMap);
    setActiveTab((prev) => {
      if (prev === 'trigger' && !isMagnetic) return defaultInitialTab;
      if (prev === 'advanced' && !hasAdvancedKeys) return defaultInitialTab;
      return prev;
    });
  }, [deviceKey, isMagnetic, hasAdvancedKeys, defaultInitialTab, allKeys, wasdIndices, cancelAllCoalescedQueues]);

  useEffect(() => () => {
    cancelAllCoalescedQueues();
  }, [cancelAllCoalescedQueues]);

  // 切页或切子页时自动清理悬浮窗，并对齐死区子页自动切换死区预览
  useEffect(() => {
    setHoveredKeyTooltip(null);
  }, [activeTab, triggerSubTab, lightingSubTab]);

  useEffect(() => {
    if (activeTab !== 'trigger') return;
    if (triggerSubTab === 'deadzone') {
      setParamPreviewMode('deadzone');
    } else if (triggerSubTab === 'trigger') {
      setParamPreviewMode((prev) => (prev === 'deadzone' ? 'ap' : prev));
    }
  }, [activeTab, triggerSubTab]);

  // 灯光子页在没有注入槽位或切离灯光页时安全落位
  useEffect(() => {
    if (lightingSubTab === 'onboard') return;
    const stillExists = normalizedSlots.subTabs.some(
      (s) => (s.slotId || s.id || s.extensionId) === lightingSubTab
    );
    if (!stillExists) {
      setLightingSubTab('onboard');
    }
  }, [normalizedSlots.subTabs, lightingSubTab]);

  // 响应神光同步发起的「编辑 GIF」跳转意图，自动切换至 灯光配置 -> GIF 灯效
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const tryConsumeGifEditorTarget = (targetKey) => {
      if (!targetKey) return false;
      const matches =
        targetKey === deviceKey ||
        String(targetKey).includes('mchose') ||
        targetKey === session?.deviceSummary?.deviceKey;
      if (!matches) return false;
      const hasGifTab = normalizedSlots.subTabs.some(
        (s) => (s.slotId || s.id || s.extensionId) === 'gif-lighting'
      );
      if (!hasGifTab) return false;
      setActiveTab('lighting');
      setLightingSubTab('gif-lighting');
      return true;
    };

    const pending = window.__openfluxPendingGifEditorTarget;
    if (pending && Date.now() - Number(pending.ts || 0) < 5000) {
      if (tryConsumeGifEditorTarget(pending.deviceKey)) {
        window.__openfluxPendingGifEditorTarget = null;
      }
    }

    const onJump = (ev) => {
      const targetKey = ev?.detail?.deviceKey;
      if (tryConsumeGifEditorTarget(targetKey)) {
        window.__openfluxPendingGifEditorTarget = null;
      }
    };
    window.addEventListener('openflux:open-device-gif-editor', onJump);
    return () => window.removeEventListener('openflux:open-device-gif-editor', onJump);
  }, [deviceKey, session?.deviceSummary?.deviceKey, normalizedSlots.subTabs]);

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

  useEffect(() => {
    return () => {
      if (profileHoverTimerRef.current) clearTimeout(profileHoverTimerRef.current);
    };
  }, []);

  // 模拟预览实时行程演示：开启 liveTravelEnabled 时同时支持真实键盘打字演示与轻微脉冲预览
  useEffect(() => {
    if (!liveTravelEnabled || isLiveHardware) return undefined;
    let phase = 0;
    let typingKeyUntil = 0;
    const targetIdx = selectedIndices[0] ?? wasdIndices[0] ?? 0;
    const targetKeyObj = allKeys.find((k) => k.index === targetIdx);
    const keyByCode = new Map();
    allKeys.forEach((k) => {
      if (k.id) keyByCode.set(k.id, k);
    });

    const onKeyDown = (e) => {
      const k = keyByCode.get(e.code);
      if (!k) return;
      typingKeyUntil = Date.now() + 900;
      const simMm = 3.2;
      const simRaw = 320;
      if (simMm > livePeakTravelRef.current) livePeakTravelRef.current = simMm;
      setLiveTravelMap((prev) => ({ ...prev, [k.index]: simMm }));
      setLiveTravelMeta({
        activeKeyIndex: k.index,
        activeKeyLabel: k.label || k.id,
        activeTravelMm: simMm,
        activeRawTravel: simRaw,
        peakTravelMm: livePeakTravelRef.current,
      });
    };

    const onKeyUp = (e) => {
      const k = keyByCode.get(e.code);
      if (!k) return;
      setLiveTravelMap((prev) => ({ ...prev, [k.index]: 0 }));
      setLiveTravelMeta((prev) => ({
        ...prev,
        activeKeyIndex: k.index,
        activeKeyLabel: k.label || k.id,
        activeTravelMm: 0,
        activeRawTravel: 0,
      }));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const rafTimer = setInterval(() => {
      if (Date.now() < typingKeyUntil) return;
      phase += 0.25;
      const wave = Number(((Math.sin(phase) * 0.5 + 0.5) * 2.8).toFixed(2));
      const simRaw = Math.round(wave * 100);
      if (wave > livePeakTravelRef.current) livePeakTravelRef.current = wave;
      else livePeakTravelRef.current = Math.max(wave, Number((livePeakTravelRef.current - 0.08).toFixed(2)));
      setLiveTravelMap({ [targetIdx]: wave });
      setLiveTravelMeta({
        activeKeyIndex: targetIdx,
        activeKeyLabel: targetKeyObj?.label || 'W',
        activeTravelMm: wave,
        activeRawTravel: simRaw,
        peakTravelMm: livePeakTravelRef.current,
      });
    }, 90);

    return () => {
      clearInterval(rafTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [liveTravelEnabled, isLiveHardware, selectedIndices, wasdIndices, allKeys]);

  const addToastRef = useRef(addToast);
  addToastRef.current = addToast;
  const tRef = useRef(t);
  tRef.current = t;
  const initialSyncedProtocolRef = useRef(null);

  // 同步真机状态（通过 ref 隔离 t / addToast / activeProfile，彻底根治重复回读导致回报率控件高频闪烁）
  const syncFromHardware = useCallback(async () => {
    if (!protocol) {
      setIsSyncing(true);
      await new Promise((r) => setTimeout(r, 120));
      setIsSyncing(false);
      return;
    }
    setIsSyncing(true);
    try {
      const handshake = await protocol.probeHandshake();
      if (handshake?.verified) {
        setDeviceInfo((prev) => ({
          ...prev,
          firmwareVersion: handshake.firmwareVersion || prev.firmwareVersion,
          isU3Mode: Boolean(handshake.isU3Mode),
          connectionMode: handshake.connectionMode || prev.connectionMode,
        }));
        if (Array.isArray(handshake.profileOrder) && handshake.profileOrder.length === 4) {
          const order = [...handshake.profileOrder];
          const count = Math.max(1, Math.min(3, Number(handshake.enabledProfileCount) || 3));
          setProfileOrder(order);
          setProfileSlots(order.slice(0, count).map((hwIdx) => `Config${hwIdx + 1}`));
        }
        if (typeof handshake.activeProfile === 'number') {
          activeProfileRef.current = handshake.activeProfile;
          setActiveProfile(handshake.activeProfile);
        }
        if (hasBattery && handshake.batteryPercent !== undefined) {
          setBatteryStatus({
            batteryPercent: handshake.batteryPercent,
            isCharging: Boolean(handshake.isCharging),
            connectionMode: handshake.connectionMode || '2.4g',
          });
        }
      }

      if (protocolFamily === 'glw') {
        const targetProfile = handshake?.activeProfile ?? activeProfileRef.current;
        if (typeof protocol.getProfileNames === 'function') {
          try {
            const hwNames = await protocol.getProfileNames(0);
            if (Array.isArray(hwNames)) {
              rawHardwareProfileNamesRef.current = Array.from({ length: 4 }, (_, i) =>
                typeof hwNames[i] === 'string' ? hwNames[i] : ''
              );
              setProfileNames(buildProfileNamesMapFromRaw(rawHardwareProfileNamesRef.current));
            }
          } catch {
            // 非阻塞回退：读取失败时保持当前真实名或默认板载显示
          }
        }
        const funcCfg = await protocol.getFuncConfig(targetProfile);
        if (funcCfg) {
          setPollingRate(funcCfg.pollingRateHz || 8000);
          setBerserkMode(Boolean(funcCfg.tachyonMode));
          setLiveTravelEnabled(Boolean(funcCfg.debugMode));
          setPerfFlags((prev) => {
            const next = {
              ...prev,
              rtStability: funcCfg.rtsmart ?? prev.rtStability,
              debounceLevel: funcCfg.debounceLevel ?? prev.debounceLevel,
              bottomRapidTriggerMode: Boolean(funcCfg.bottomrapidtriggerMode),
              adaptiveCalibration: Boolean(funcCfg.travelCheck),
              sleepMinutes:
                funcCfg.sleepMinutes !== undefined && funcCfg.sleepMinutes >= 0
                  ? funcCfg.sleepMinutes
                  : prev.sleepMinutes,
              neverSleep:
                funcCfg.neverSleep !== undefined ? Boolean(funcCfg.neverSleep) : prev.neverSleep,
              winLock: Boolean(funcCfg.lockWin),
              altTabLock: Boolean(funcCfg.lockAltTab),
              altF4Lock: Boolean(funcCfg.lockAltF4),
              macMode: Boolean(funcCfg.macMode),
            };
            perfFlagsRef.current = next;
            return next;
          });
          if (funcCfg.mainLight) {
            const uiSpd = Math.max(1, Math.min(5, Number(funcCfg.mainLight.speed) || 3));
            setMainLight((prev) => ({
              ...prev,
              enabled: funcCfg.mainLight.enabled !== false,
              effect: funcCfg.mainLight.effect ?? prev.effect,
              brightness: funcCfg.mainLight.brightness ?? prev.brightness,
              speed: Math.max(0, Math.min(4, uiSpd - 1)),
              speedPercent: Math.round(((uiSpd - 1) / 4) * 100),
              direction: funcCfg.mainLight.direction ?? prev.direction,
              rainbow: Boolean(funcCfg.mainLight.rainbow),
              color: rgbTupleToHex(funcCfg.mainLight.rgb),
            }));
          }
          if (funcCfg.sideLight) {
            const uiSpd = Math.max(1, Math.min(5, Number(funcCfg.sideLight.speed) || 3));
            setSideLight((prev) => ({
              ...prev,
              enabled: funcCfg.sideLight.enabled !== false,
              effect: funcCfg.sideLight.effect ?? prev.effect,
              brightness: funcCfg.sideLight.brightness ?? prev.brightness,
              speed: Math.max(0, Math.min(4, uiSpd - 1)),
              speedPercent: Math.round(((uiSpd - 1) / 4) * 100),
              rainbow: Boolean(funcCfg.sideLight.rainbow),
              color: rgbTupleToHex(funcCfg.sideLight.rgb),
            }));
          }
          if (funcCfg.sideLight2) {
            const uiSpd = Math.max(1, Math.min(5, Number(funcCfg.sideLight2.speed) || 3));
            setSideLight2((prev) => ({
              ...prev,
              enabled: funcCfg.sideLight2.enabled !== false,
              effect: funcCfg.sideLight2.effect ?? prev.effect,
              brightness: funcCfg.sideLight2.brightness ?? prev.brightness,
              speed: Math.max(0, Math.min(4, uiSpd - 1)),
              speedPercent: Math.round(((uiSpd - 1) / 4) * 100),
              rainbow: Boolean(funcCfg.sideLight2.rainbow),
              color: rgbTupleToHex(funcCfg.sideLight2.rgb),
            }));
          }
        }

        const ensureDefaultMatrix = async (layerIdx, pIdx) => {
          const cacheKey = `${pIdx}:${layerIdx}`;
          if (defaultKeyMatricesRef.current[cacheKey]) {
            return defaultKeyMatricesRef.current[cacheKey];
          }
          if (typeof protocol.readDefaultKeyMatrix !== 'function') return null;
          try {
            const mat = await protocol.readDefaultKeyMatrix(layerIdx, pIdx, 128);
            if (mat && mat.length >= 3) {
              defaultKeyMatricesRef.current[cacheKey] = mat;
              return mat;
            }
          } catch {
            // 非阻塞降级
          }
          return null;
        };

        const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
        const curLayerKey = activeLayerRef.current;
        const curLayerIdx = layerIdxMap[curLayerKey] ?? 0;
        const defLayer0 = await ensureDefaultMatrix(0, targetProfile);
        if (defLayer0) {
          const mainIndexSet = new Set(allIndices);
          const detected = detectMchoseSpecialControlsFromMatrix(
            defLayer0,
            modelExtraKeys,
            mainIndexSet
          );
          if (detected.length > 0) {
            setAutoDetectedSpecialKeys(detected);
          }
        }
        const defCurLayer = curLayerIdx === 0 ? defLayer0 : await ensureDefaultMatrix(curLayerIdx, targetProfile);

        let curUserMatrix = null;
        if (typeof protocol.readUserKeyMatrix === 'function') {
          try {
            const layerRead = await protocol.readUserKeyMatrix(curLayerIdx, targetProfile, 128);
            if (layerRead && layerRead.length >= 3) {
              curUserMatrix = layerRead;
              const specialIndexSet = new Set();
              for (const ek of modelExtraKeys) {
                if (typeof ek?.keyIndex === 'number') specialIndexSet.add(ek.keyIndex);
                if (typeof ek?.doubleClickIndex === 'number') specialIndexSet.add(ek.doubleClickIndex);
                for (const s of ek?.specialControl?.slots || []) {
                  if (typeof s?.keyIndex === 'number') specialIndexSet.add(s.keyIndex);
                }
              }
              const parsedLabels = {};
              const parsedRemapped = {};
              const isMacLayer = curLayerIdx === 2 || curLayerIdx === 3;
              const slots = Math.min(128, Math.floor(layerRead.length / 3));
              for (let i = 0; i < slots; i += 1) {
                const tByte = layerRead[i * 3] & 0xff;
                const c1Byte = layerRead[i * 3 + 1] & 0xff;
                const c2Byte = layerRead[i * 3 + 2] & 0xff;
                if (tByte === 0 && c1Byte === 0 && c2Byte === 0) continue;
                const isAdvancedMarker = tByte >= 0x90 && tByte <= 0x95;
                if (isAdvancedMarker) continue;
                const isUserModified =
                  Boolean(defCurLayer && defCurLayer.length > i * 3 + 2) &&
                  (defCurLayer[i * 3] !== tByte ||
                    defCurLayer[i * 3 + 1] !== c1Byte ||
                    defCurLayer[i * 3 + 2] !== c2Byte);
                const differsFromLayer0 =
                  Boolean(defLayer0 && defLayer0.length > i * 3 + 2) &&
                  (defLayer0[i * 3] !== tByte ||
                    defLayer0[i * 3 + 1] !== c1Byte ||
                    defLayer0[i * 3 + 2] !== c2Byte);
                const decoded = decodeGlwKey(tByte, c1Byte, c2Byte);
                const isFnOrMacSwap =
                  decoded.kind === 'fn' ||
                  (isMacLayer &&
                    decoded.kind === 'modifier' &&
                    (decoded.webCode === 'AltLeft' ||
                      decoded.webCode === 'AltRight' ||
                      decoded.webCode === 'MetaLeft' ||
                      decoded.webCode === 'MetaRight'));
                if (
                  isUserModified ||
                  specialIndexSet.has(i) ||
                  i >= 96 ||
                  isFnOrMacSwap ||
                  (curLayerIdx > 0 && differsFromLayer0)
                ) {
                  const lbl =
                    decoded.kind === 'macro'
                      ? resolveMacroSlotLabel(decoded.macroIndex)
                      : formatGlwKeybindLabel(decoded, '', { isMacLayer });
                  if (lbl) parsedLabels[i] = lbl;
                }
                if (isUserModified) {
                  parsedRemapped[i] = true;
                }
              }
              setLayerKeybindsMap({
                win_default: {},
                win_fn: {},
                mac_default: {},
                mac_fn: {},
                [curLayerKey]: parsedLabels,
              });
              setLayerRemappedFlagsMap({
                win_default: {},
                win_fn: {},
                mac_default: {},
                mac_fn: {},
                [curLayerKey]: parsedRemapped,
              });
            }
          } catch {
            // 非阻塞降级：旧固件或模拟环境忽略键阵回读错误
          }
        }

        if (typeof protocol.getPerKeyColors === 'function') {
          try {
            const hwPerKey = await protocol.getPerKeyColors(170, targetProfile);
            if (hwPerKey && typeof hwPerKey === 'object') {
              setPerKeyColors(hwPerKey);
            }
          } catch {
            // 非阻塞降级：读取失败时不覆盖当前视图
          }
        }

        if (typeof protocol.readHardwareMacros === 'function') {
          try {
            const hwSlots = await protocol.readHardwareMacros(targetProfile);
            if (Array.isArray(hwSlots) && hwSlots.length === 16) {
              macrosRef.current = hwSlots;
              setMacros(hwSlots);
              const mergedLib = reconcileHardwareMacrosIntoLibrary(hwSlots, macroLibraryRef.current);
              updateMacroLibrary(mergedLib);
              setSelectedMacroId((prevId) => prevId || mergedLib[0]?.id || null);
            }
          } catch {
            // 非阻塞降级：旧固件读取宏失败不阻塞主界面
          }
        }

        let hwTriggers = null;
        if (isMagnetic && allIndices.length > 0) {
          const triggers = await protocol.readAllKeyTriggers(allIndices, targetProfile);
          hwTriggers = triggers;
          if (triggers && Object.keys(triggers).length > 0) {
            setKeyPerfMap((prev) => {
              const next = {};
              allKeys.forEach((k) => {
                if (prev[k.index]) next[k.index] = prev[k.index];
              });
              Object.values(triggers).forEach((entry) => {
                if (!entry || entry.keyIndex === undefined) return;
                next[entry.keyIndex] = {
                  ...next[entry.keyIndex],
                  ...entry,
                  rtContinuous: entry.continuousRt,
                };
              });
              return next;
            });
          }
        }

        if (isMagnetic && typeof protocol.readAdvancedBindings === 'function') {
          try {
            const keyMetaByIndex = {};
            allKeys.forEach((k) => {
              keyMetaByIndex[k.index] = k;
            });
            const hwBindings = await protocol.readAdvancedBindings({
              profileIndex: targetProfile,
              keyMetaByIndex,
              keyTriggers: hwTriggers,
              userMatricesByLayer: curUserMatrix ? { [curLayerIdx]: curUserMatrix } : null,
            });
            setAdvancedBindings(Array.isArray(hwBindings) ? hwBindings : []);
          } catch {
            // 非阻塞降级：旧固件或读取异常不阻断主界面同步
          }
        }
      }
    } catch (err) {
      addToastRef.current?.({
        message: err?.message || tRef.current?.('mchose.writeFailed', '硬件通信失败'),
        type: 'error',
      });
    } finally {
      setIsSyncing(false);
    }
  }, [protocol, protocolFamily, hasBattery, isMagnetic, allIndices, allKeys, modelExtraKeys]);

  useEffect(() => {
    if (!isLiveHardware || !protocol) {
      initialSyncedProtocolRef.current = null;
      return;
    }
    if (initialSyncedProtocolRef.current === protocol) return;
    initialSyncedProtocolRef.current = protocol;
    syncFromHardware();
  }, [isLiveHardware, protocol, syncFromHardware]);

  // 订阅真机 0xA0 实时行程/校准帧 + 0xA1 板载切换 + 0xA3 快捷键灯效同步
  useEffect(() => {
    if (!protocol || !isLiveHardware) return undefined;

    const keyByIndexMap = new Map();
    allKeys.forEach((k) => {
      keyByIndexMap.set(k.index, k);
    });
    modelExtraKeys.forEach((ek) => {
      if (ek?.keyIndex !== undefined && !keyByIndexMap.has(ek.keyIndex)) {
        keyByIndexMap.set(ek.keyIndex, { ...ek, index: ek.keyIndex });
      }
    });

    const scheduleDecay = () => {
      if (travelDecayTimerRef.current) clearTimeout(travelDecayTimerRef.current);
      travelDecayTimerRef.current = setTimeout(() => {
        travelDecayTimerRef.current = null;
        const now = Date.now();
        let hasActive = false;
        let changed = false;
        const expired = [];
        for (const [idx, ts] of liveTravelTimestampsRef.current.entries()) {
          if (now - ts >= 140) {
            expired.push(idx);
            liveTravelTimestampsRef.current.delete(idx);
            changed = true;
          } else {
            hasActive = true;
          }
        }
        if (changed) {
          expired.forEach((idx) => {
            const prevEntry = liveTravelEntriesRef.current[idx];
            if (prevEntry) {
              liveTravelEntriesRef.current[idx] = {
                ...prevEntry,
                travelMm: 0,
                rawTravel: 0,
                timestamp: now,
              };
            }
          });
          setLiveTravelMap((prev) => {
            const next = { ...prev };
            expired.forEach((idx) => {
              next[idx] = 0;
            });
            return next;
          });
          if (!hasActive) {
            setLiveTravelMeta((prev) => ({
              ...prev,
              activeTravelMm: 0,
              activeRawTravel: 0,
            }));
          }
        }
        if (hasActive) scheduleDecay();
      }, 140);
    };

    const schedulePeakDecay = () => {
      if (livePeakDecayTimerRef.current) clearTimeout(livePeakDecayTimerRef.current);
      livePeakDecayTimerRef.current = setTimeout(() => {
        livePeakDecayTimerRef.current = null;
        livePeakTravelRef.current = 0;
        setLiveTravelMeta((prev) => ({ ...prev, peakTravelMm: 0 }));
      }, 1600);
    };

    const offCal = protocol.on('calibration', (frame) => {
      const matchedIdx = resolveGlwCalibrationKeyIndex(frame, {
        defaultKeyMatrixRaw: getDefaultMatrixCached(0, activeProfileRef.current),
        allKeys,
        extraKeys: modelExtraKeys,
        decodeGlwKeyFn: decodeGlwKey,
      });
      if (matchedIdx === null) return;

      const keyObj = keyByIndexMap.get(matchedIdx);
      const filteredRaw = (frame.rawTravel || 0) > 10 ? Number(frame.rawTravel) : 0;
      const travelMm = Math.min(3.5, Number((filteredRaw / 100).toFixed(3)));
      const now = Date.now();

      liveTravelTimestampsRef.current.set(matchedIdx, now);
      liveTravelEntriesRef.current[matchedIdx] = {
        keyIndex: matchedIdx,
        keyId: keyObj?.id || null,
        label: keyObj?.label || '',
        rawTravel: filteredRaw,
        travelMm,
        calStatus: frame.calStatus ?? 0,
        timestamp: now,
      };

      setLiveTravelMap((prev) => ({ ...prev, [matchedIdx]: travelMm }));
      if (travelMm >= livePeakTravelRef.current) {
        livePeakTravelRef.current = travelMm;
      }
      setLiveTravelMeta({
        activeKeyIndex: matchedIdx,
        activeKeyLabel: keyObj?.label || String(matchedIdx),
        activeTravelMm: travelMm,
        activeRawTravel: filteredRaw,
        peakTravelMm: livePeakTravelRef.current,
      });
      if (filteredRaw > 0) {
        schedulePeakDecay();
      }

      if (isCalibratingRef.current && !keyObj?.isExtra) {
        if (filteredRaw > 0) {
          sessionPressedKeysRef.current.add(matchedIdx);
        }
        const isHwDone =
          frame.calStatus === 255 ||
          (frame.calStatus === 1 && sessionPressedKeysRef.current.has(matchedIdx)) ||
          travelMm >= 3.15;
        if (isHwDone) {
          if (filteredRaw > 0 || sessionPressedKeysRef.current.has(matchedIdx)) {
            sessionCalibratedKeysRef.current.add(matchedIdx);
            previousCalibratedKeysRef.current.delete(matchedIdx);
            setCalibratedKeyIndices(Array.from(sessionCalibratedKeysRef.current));
          } else if (!sessionCalibratedKeysRef.current.has(matchedIdx)) {
            previousCalibratedKeysRef.current.add(matchedIdx);
          }
        }
      }
      scheduleDecay();
    });

    const offProf = protocol.on('profile', (evt) => {
      if (evt && typeof evt.activeIndex === 'number') {
        // 主动切槽期间忽略设备自身回推的 0xA1，防止并发 syncFromHardware 竞态回弹
        if (Date.now() < switchingProfileUntilRef.current) return;
        activeProfileRef.current = evt.activeIndex;
        setActiveProfile(evt.activeIndex);
        if (profileSyncTimerRef.current) {
          clearTimeout(profileSyncTimerRef.current);
        }
        profileSyncTimerRef.current = setTimeout(() => {
          profileSyncTimerRef.current = null;
          syncFromHardware();
        }, 250);
      }
    });

    const offFunc = protocol.on('funcConfigUpdate', () => {
      // 若本地刚刚进行滑块/灯光防抖写入，忽略硬件主动回推以避免拖拽中途回弹或闪断
      if (isAnyCoalescedWriteActive(900)) return;
      if (protocolFamily !== 'glw') return;
      protocol
        .getFuncConfig(activeProfileRef.current)
        .then((funcCfg) => {
          if (!funcCfg || isAnyCoalescedWriteActive(900)) return;
          setPollingRate(funcCfg.pollingRateHz || 8000);
          setBerserkMode(Boolean(funcCfg.tachyonMode));
          setLiveTravelEnabled(Boolean(funcCfg.debugMode));
          setPerfFlags((prev) => {
            const next = {
              ...prev,
              rtStability: funcCfg.rtsmart ?? prev.rtStability,
              debounceLevel: funcCfg.debounceLevel ?? prev.debounceLevel,
              bottomRapidTriggerMode: Boolean(funcCfg.bottomrapidtriggerMode),
              adaptiveCalibration: Boolean(funcCfg.travelCheck),
              sleepMinutes:
                funcCfg.sleepMinutes !== undefined && funcCfg.sleepMinutes >= 0
                  ? funcCfg.sleepMinutes
                  : prev.sleepMinutes,
              neverSleep:
                funcCfg.neverSleep !== undefined ? Boolean(funcCfg.neverSleep) : prev.neverSleep,
              winLock: Boolean(funcCfg.lockWin),
              altTabLock: Boolean(funcCfg.lockAltTab),
              altF4Lock: Boolean(funcCfg.lockAltF4),
              macMode: Boolean(funcCfg.macMode),
            };
            perfFlagsRef.current = next;
            return next;
          });
          if (funcCfg.mainLight) {
            const uiSpd = Math.max(1, Math.min(5, Number(funcCfg.mainLight.speed) || 3));
            setMainLight((prev) => {
              const next = {
                ...prev,
                enabled: funcCfg.mainLight.enabled !== false,
                effect: funcCfg.mainLight.effect ?? prev.effect,
                brightness: funcCfg.mainLight.brightness ?? prev.brightness,
                speed: Math.max(0, Math.min(4, uiSpd - 1)),
                speedPercent: Math.round(((uiSpd - 1) / 4) * 100),
                direction: funcCfg.mainLight.direction ?? prev.direction,
                rainbow: Boolean(funcCfg.mainLight.rainbow),
                color: rgbTupleToHex(funcCfg.mainLight.rgb),
              };
              mainLightRef.current = next;
              return next;
            });
          }
          if (funcCfg.sideLight) {
            const uiSpd = Math.max(1, Math.min(5, Number(funcCfg.sideLight.speed) || 3));
            setSideLight((prev) => {
              const next = {
                ...prev,
                enabled: funcCfg.sideLight.enabled !== false,
                effect: funcCfg.sideLight.effect ?? prev.effect,
                brightness: funcCfg.sideLight.brightness ?? prev.brightness,
                speed: Math.max(0, Math.min(4, uiSpd - 1)),
                speedPercent: Math.round(((uiSpd - 1) / 4) * 100),
                rainbow: Boolean(funcCfg.sideLight.rainbow),
                color: rgbTupleToHex(funcCfg.sideLight.rgb),
              };
              sideLightRef.current = next;
              return next;
            });
          }
          if (funcCfg.sideLight2) {
            const uiSpd = Math.max(1, Math.min(5, Number(funcCfg.sideLight2.speed) || 3));
            setSideLight2((prev) => {
              const next = {
                ...prev,
                enabled: funcCfg.sideLight2.enabled !== false,
                effect: funcCfg.sideLight2.effect ?? prev.effect,
                brightness: funcCfg.sideLight2.brightness ?? prev.brightness,
                speed: Math.max(0, Math.min(4, uiSpd - 1)),
                speedPercent: Math.round(((uiSpd - 1) / 4) * 100),
                rainbow: Boolean(funcCfg.sideLight2.rainbow),
                color: rgbTupleToHex(funcCfg.sideLight2.rgb),
              };
              sideLight2Ref.current = next;
              return next;
            });
          }
        })
        .catch(() => {});
    });

    return () => {
      offCal?.();
      offProf?.();
      offFunc?.();
      if (profileSyncTimerRef.current) {
        clearTimeout(profileSyncTimerRef.current);
        profileSyncTimerRef.current = null;
      }
      if (travelDecayTimerRef.current) {
        clearTimeout(travelDecayTimerRef.current);
        travelDecayTimerRef.current = null;
      }
      if (livePeakDecayTimerRef.current) {
        clearTimeout(livePeakDecayTimerRef.current);
        livePeakDecayTimerRef.current = null;
      }
    };
  }, [protocol, isLiveHardware, allKeys, protocolFamily, isAnyCoalescedWriteActive]);

  // 仅在组件卸载时安全关闭 debugMode（避免开启 liveTravelEnabled 时误关）
  useEffect(() => {
    return () => {
      if (liveTravelRef.current && protocol) {
        protocol.patchFuncConfig({ debugMode: false }).catch(() => {});
      }
    };
  }, [protocol]);

  const runWrite = useCallback(
    async (fn, successMsg) => {
      setIsWriting(true);
      try {
        const res = await fn();
        if (res !== false && successMsg) {
          addToast({ message: successMsg, type: 'success' });
        }
      } catch (err) {
        addToast({ message: err?.message || t('mchose.writeFailed', '写入设备失败'), type: 'error' });
      } finally {
        setIsWriting(false);
      }
    },
    [addToast, t]
  );

  // ---------------- 交互处理器（真机 + 模拟双模式） ----------------

  const handleToggleKey = useCallback((keyIdx) => {
    setSelectedIndices((prev) =>
      prev.includes(keyIdx) ? prev.filter((i) => i !== keyIdx) : [...prev, keyIdx]
    );
  }, []);

  const handleSelectSingleKey = useCallback((keyIdx) => {
    setSelectedIndices([keyIdx]);
  }, []);

  const handleUpdateLighting = useCallback(
    (zone, nextState, options = {}) => {
      const isSide = zone === 'side';
      const isSide2 = zone === 'side2';
      const currentZoneState = isSide2
        ? sideLight2Ref.current
        : isSide
          ? sideLightRef.current
          : mainLightRef.current;
      const merged = { ...currentZoneState, ...nextState };
      if (isSide2) {
        sideLight2Ref.current = merged;
        setSideLight2(merged);
      } else if (isSide) {
        sideLightRef.current = merged;
        setSideLight(merged);
      } else {
        mainLightRef.current = merged;
        setMainLight(merged);
      }

      if (!protocol) return;
      const queue = isSide2
        ? sideLight2WriteQueueRef.current
        : isSide
          ? sideLightWriteQueueRef.current
          : mainLightWriteQueueRef.current;
      const execWrite = async () => {
        const latest = isSide2
          ? sideLight2Ref.current
          : isSide
            ? sideLightRef.current
            : mainLightRef.current;
        const uiSpeed = Math.max(1, Math.min(5, Math.round(Number(latest.speed ?? 2)) + 1));
        const patch = isSide2
          ? {
              sideLight2: {
                enabled: latest.enabled !== false,
                effect: Number(latest.effect ?? 0),
                brightness: Number(latest.brightness ?? 80),
                speed: uiSpeed,
                rainbow: Boolean(latest.rainbow),
                rgb: hexToRgbTuple(latest.color),
              },
            }
          : isSide
            ? {
                sideLight: {
                  enabled: latest.enabled !== false,
                  effect: Number(latest.effect ?? GLW_SIDE_LIGHT_KEY_TO_ID.follow),
                  brightness: Number(latest.brightness ?? 80),
                  speed: uiSpeed,
                  rainbow: Boolean(latest.rainbow),
                  rgb: hexToRgbTuple(latest.color),
                },
              }
            : {
                mainLight: {
                  enabled: latest.enabled !== false,
                  effect: Number(latest.effect ?? GLW_MAIN_LIGHT_KEY_TO_ID.aurora),
                  brightness: Number(latest.brightness ?? 80),
                  speed: uiSpeed,
                  direction: Number(latest.direction ?? 0),
                  rainbow: Boolean(latest.rainbow),
                  rgb: hexToRgbTuple(latest.color),
                },
              };
        await protocol.setLighting(patch);
      };

      if (options?.coalesce) {
        queue.schedule(execWrite);
      } else {
        void queue.flushNow(execWrite);
      }
    },
    [protocol]
  );

  const presetLockToastAtRef = useRef(0);
  const warnPresetLightingLocked = useCallback(
    (zone = 'main') => {
      const now = Date.now();
      if (now - presetLockToastAtRef.current < 2200) return;
      presetLockToastAtRef.current = now;
      addToastRef.current?.({
        message:
          zone === 'side2'
            ? t(
                'mchose.side2PresetLockedToast',
                '当前顶部灯处于预设灯效模式，请先切换至「跟随主背光」后再进行单珠改灯'
              )
            : zone === 'side'
              ? t(
                  'mchose.sidePresetLockedToast',
                  '当前环绕灯带处于预设灯效模式，请先切换至「自定义单珠」后再进行单珠改灯'
                )
              : t(
                  'mchose.mainPresetLockedToast',
                  '当前处于硬件预设灯效模式，请先切换至「自定义单键」后再进行按键改灯'
                ),
        type: 'info',
      });
    },
    [t]
  );

  const isMainCustomLighting = useCallback(() => {
    const st = mainLightRef.current || {};
    const eff = Number(st.effect ?? 1);
    return st.enabled !== false && (eff === 0 || eff === 65);
  }, []);

  const isSideCustomLighting = useCallback(() => {
    const st = sideLightRef.current || {};
    const eff = Number(st.effect ?? 0);
    return st.enabled !== false && eff === sideLightCustomEffectId;
  }, [sideLightCustomEffectId]);

  const isSide2CustomLighting = useCallback(() => {
    const st = sideLight2Ref.current || {};
    const eff = Number(st.effect ?? 0);
    if (st.enabled === false || eff === 255) return false;
    if (side2LightCustomEffectId >= 0 && eff === side2LightCustomEffectId) return true;
    return (
      side2LightFollowEffectId >= 0 &&
      eff === side2LightFollowEffectId &&
      modelSide2LedIndices.length > 0
    );
  }, [side2LightCustomEffectId, side2LightFollowEffectId, modelSide2LedIndices.length]);

  const writePerKeyBatch = useCallback(
    async (entries = [], toastMsg = null) => {
      if (!Array.isArray(entries) || entries.length === 0) return;
      if (protocol) {
        await runWrite(() => protocol.setPerKeyColors(entries), toastMsg);
      } else if (toastMsg) {
        addToastRef.current?.({ message: toastMsg, type: 'success' });
      }
    },
    [protocol, runWrite]
  );

  const handlePaintMainLeds = useCallback(
    async (indicesInput, colorOverride = null, commitToDevice = true) => {
      if (!isMainCustomLighting()) {
        warnPresetLightingLocked('main');
        return;
      }
      const rawList = Array.isArray(indicesInput) ? indicesInput : [indicesInput];
      const uniqueIds = Array.from(new Set(rawList.filter((idx) => Number.isInteger(Number(idx))).map(Number)));
      if (uniqueIds.length === 0) return;
      const targetColor = colorOverride || brushColor;
      setPerKeyColors((prev) => {
        const next = { ...prev };
        uniqueIds.forEach((idx) => {
          next[idx] = targetColor;
        });
        return next;
      });
      if (commitToDevice) {
        await writePerKeyBatch(
          uniqueIds.map((idx) => ({ keyIndex: idx, ledIndex: idx, hex: targetColor }))
        );
      }
    },
    [brushColor, isMainCustomLighting, warnPresetLightingLocked, writePerKeyBatch]
  );

  const handleEraseMainLeds = useCallback(
    async (indicesInput, commitToDevice = true) => {
      if (!isMainCustomLighting()) {
        warnPresetLightingLocked('main');
        return;
      }
      const rawList = Array.isArray(indicesInput) ? indicesInput : [indicesInput];
      const uniqueIds = Array.from(new Set(rawList.filter((idx) => Number.isInteger(Number(idx))).map(Number)));
      if (uniqueIds.length === 0) return;
      setPerKeyColors((prev) => {
        const next = { ...prev };
        uniqueIds.forEach((idx) => delete next[idx]);
        return next;
      });
      if (commitToDevice) {
        await writePerKeyBatch(
          uniqueIds.map((idx) => ({ keyIndex: idx, ledIndex: idx, rgb: [0, 0, 0] }))
        );
      }
    },
    [isMainCustomLighting, warnPresetLightingLocked, writePerKeyBatch]
  );

  const handlePaintSideLeds = useCallback(
    async (indicesInput, colorOverride = null, commitToDevice = true) => {
      if (!isSideCustomLighting()) {
        warnPresetLightingLocked('side');
        return;
      }
      const rawList = Array.isArray(indicesInput) ? indicesInput : [indicesInput];
      const uniqueIds = Array.from(new Set(rawList.filter((idx) => Number.isInteger(Number(idx))).map(Number)));
      if (uniqueIds.length === 0) return;
      const targetColor = colorOverride || brushColor;
      setPerKeyColors((prev) => {
        const next = { ...prev };
        uniqueIds.forEach((idx) => {
          next[idx] = targetColor;
        });
        return next;
      });
      if (commitToDevice) {
        await writePerKeyBatch(
          uniqueIds.map((idx) => ({ keyIndex: idx, ledIndex: idx, hex: targetColor }))
        );
      }
    },
    [brushColor, isSideCustomLighting, warnPresetLightingLocked, writePerKeyBatch]
  );

  const handleEraseSideLeds = useCallback(
    async (indicesInput, commitToDevice = true) => {
      if (!isSideCustomLighting()) {
        warnPresetLightingLocked('side');
        return;
      }
      const rawList = Array.isArray(indicesInput) ? indicesInput : [indicesInput];
      const uniqueIds = Array.from(new Set(rawList.filter((idx) => Number.isInteger(Number(idx))).map(Number)));
      if (uniqueIds.length === 0) return;
      setPerKeyColors((prev) => {
        const next = { ...prev };
        uniqueIds.forEach((idx) => delete next[idx]);
        return next;
      });
      if (commitToDevice) {
        await writePerKeyBatch(
          uniqueIds.map((idx) => ({ keyIndex: idx, ledIndex: idx, rgb: [0, 0, 0] }))
        );
      }
    },
    [isSideCustomLighting, warnPresetLightingLocked, writePerKeyBatch]
  );

  const handlePaintSide2Leds = useCallback(
    async (indicesInput, colorOverride = null, commitToDevice = true) => {
      if (!isSide2CustomLighting()) {
        warnPresetLightingLocked('side2');
        return;
      }
      const rawList = Array.isArray(indicesInput) ? indicesInput : [indicesInput];
      const uniqueIds = Array.from(new Set(rawList.filter((idx) => Number.isInteger(Number(idx))).map(Number)));
      if (uniqueIds.length === 0) return;
      const targetColor = colorOverride || brushColor;
      setPerKeyColors((prev) => {
        const next = { ...prev };
        uniqueIds.forEach((idx) => {
          next[idx] = targetColor;
        });
        return next;
      });
      if (commitToDevice) {
        await writePerKeyBatch(
          uniqueIds.map((idx) => ({ keyIndex: idx, ledIndex: idx, hex: targetColor }))
        );
      }
    },
    [brushColor, isSide2CustomLighting, warnPresetLightingLocked, writePerKeyBatch]
  );

  const handleEraseSide2Leds = useCallback(
    async (indicesInput, commitToDevice = true) => {
      if (!isSide2CustomLighting()) {
        warnPresetLightingLocked('side2');
        return;
      }
      const rawList = Array.isArray(indicesInput) ? indicesInput : [indicesInput];
      const uniqueIds = Array.from(new Set(rawList.filter((idx) => Number.isInteger(Number(idx))).map(Number)));
      if (uniqueIds.length === 0) return;
      setPerKeyColors((prev) => {
        const next = { ...prev };
        uniqueIds.forEach((idx) => delete next[idx]);
        return next;
      });
      if (commitToDevice) {
        await writePerKeyBatch(
          uniqueIds.map((idx) => ({ keyIndex: idx, ledIndex: idx, rgb: [0, 0, 0] }))
        );
      }
    },
    [isSide2CustomLighting, warnPresetLightingLocked, writePerKeyBatch]
  );

  const handlePaintSelectedKeys = useCallback(
    async (hex, commitToDevice = true) => {
      if (!isMainCustomLighting()) return;
      const sel = selectedIndicesRef.current || [];
      if (sel.length === 0) return;
      const expanded = [];
      sel.forEach((idx) => {
        if (spaceMultiLedMode && spaceKeyIndex !== null && idx === spaceKeyIndex && modelSpaceLedIndices.length >= 2) {
          modelSpaceLedIndices.forEach((sub) => expanded.push(sub));
        } else {
          expanded.push(idx);
        }
      });
      await handlePaintMainLeds(expanded, hex, commitToDevice);
    },
    [isMainCustomLighting, spaceMultiLedMode, spaceKeyIndex, modelSpaceLedIndices, handlePaintMainLeds]
  );

  const handlePaintAllZone = useCallback(
    async (zone) => {
      const isSide = zone === 'side';
      const isSide2 = zone === 'side2';
      if (isSide2 ? !isSide2CustomLighting() : isSide ? !isSideCustomLighting() : !isMainCustomLighting()) {
        warnPresetLightingLocked(isSide2 ? 'side2' : isSide ? 'side' : 'main');
        return;
      }
      const targetIndices = isSide2
        ? modelSide2LedIndices
        : isSide
          ? modelSideLedIndices
          : spaceMultiLedMode && modelSpaceLedIndices.length >= 2
            ? Array.from(new Set([...allIndices, ...modelSpaceLedIndices]))
            : allIndices;

      setPerKeyColors((prev) => {
        const next = { ...prev };
        targetIndices.forEach((idx) => {
          next[idx] = brushColor;
        });
        return next;
      });

      await writePerKeyBatch(
        targetIndices.map((idx) => ({ keyIndex: idx, ledIndex: idx, hex: brushColor })),
        t('mchose.paintAllDoneToast', '已完成全区涂色写入')
      );
    },
    [
      isSide2CustomLighting,
      isSideCustomLighting,
      isMainCustomLighting,
      warnPresetLightingLocked,
      spaceMultiLedMode,
      modelSide2LedIndices,
      modelSideLedIndices,
      modelSpaceLedIndices,
      allIndices,
      brushColor,
      writePerKeyBatch,
      t,
    ]
  );

  const handleClearPerKeyColors = useCallback(
    async (scope = 'main') => {
      if (scope === 'side2' && !isSide2CustomLighting()) {
        warnPresetLightingLocked('side2');
        return;
      }
      if (scope === 'side' && !isSideCustomLighting()) {
        warnPresetLightingLocked('side');
        return;
      }
      if (scope === 'main' && !isMainCustomLighting()) {
        warnPresetLightingLocked('main');
        return;
      }
      const zoneIndices =
        scope === 'side2'
          ? modelSide2LedIndices
          : scope === 'side'
            ? modelSideLedIndices
            : [...allIndices, ...modelSpaceLedIndices];
      setPerKeyColors((prev) => {
        if (scope === 'all') return {};
        const next = { ...prev };
        zoneIndices.forEach((idx) => delete next[idx]);
        return next;
      });
      if (protocol) {
        if ((scope === 'side' || scope === 'side2') && zoneIndices.length > 0) {
          await writePerKeyBatch(
            zoneIndices.map((idx) => ({ keyIndex: idx, ledIndex: idx, rgb: [0, 0, 0] })),
            t('mchose.clearPaintDoneToast', '已清除自定义涂色')
          );
        } else {
          await runWrite(
            () => protocol.clearPerKeyColors(scope),
            t('mchose.clearPaintDoneToast', '已清除自定义涂色')
          );
        }
      } else {
        addToast({ message: t('mchose.clearPaintDoneToast', '已清除自定义涂色'), type: 'success' });
      }
    },
    [
      isSide2CustomLighting,
      isSideCustomLighting,
      isMainCustomLighting,
      warnPresetLightingLocked,
      modelSide2LedIndices,
      modelSideLedIndices,
      modelSpaceLedIndices,
      allIndices,
      protocol,
      writePerKeyBatch,
      runWrite,
      addToast,
      t,
    ]
  );

  const handleApplyPerfPatch = useCallback(
    (patch, options = {}) => {
      const targetIndices = selectedIndicesRef.current;
      if (!Array.isArray(targetIndices) || targetIndices.length === 0) return;

      const prevMap = keyPerfMapRef.current || {};
      const nextMap = { ...prevMap };
      targetIndices.forEach((idx) => {
        const cur = nextMap[idx] || {};
        const merged = { ...cur, ...patch };
        let km;
        if (patch.keyMode !== undefined) {
          km = Number(patch.keyMode) & 0x0f;
        } else if (
          patch.rtContinuous !== undefined ||
          patch.continuousRt !== undefined ||
          patch.rtEnabled !== undefined
        ) {
          const cont = patch.rtContinuous ?? patch.continuousRt ?? cur.keyMode === 2;
          const en = patch.rtEnabled ?? (cont ? true : cur.keyMode >= 1);
          km = !en ? 0 : cont ? 2 : 1;
        } else {
          km = Number(cur.keyMode ?? 0) & 0x0f;
        }
        merged.keyMode = km;
        merged.rtEnabled = km === 1 || km === 2;
        merged.rtContinuous = km === 2;
        merged.continuousRt = km === 2;
        nextMap[idx] = merged;
        pendingTriggerEntriesRef.current.set(idx, merged);
      });

      keyPerfMapRef.current = nextMap;
      setKeyPerfMap(nextMap);

      if (!protocol) return;
      const execWrite = async () => {
        const entriesMap = pendingTriggerEntriesRef.current;
        if (entriesMap.size === 0) return;
        const batch = Array.from(entriesMap.entries()).map(([keyIndex, config]) => ({
          keyIndex,
          config,
        }));
        entriesMap.clear();
        await protocol.writeKeyTriggersBatch(batch, activeProfileRef.current);
      };

      if (options?.coalesce) {
        triggerWriteQueueRef.current.schedule(execWrite);
      } else {
        void triggerWriteQueueRef.current.flushNow(execWrite);
      }
    },
    [protocol]
  );

  const handleToggleBerserkMode = useCallback(
    async (enabled) => {
      setBerserkMode(enabled);
      const toastMsg = enabled
        ? t('mchose.berserkEnabledToast', '已开启狂暴模式 3.0 (0.001mm 极限步进)')
        : t('mchose.berserkDisabledToast', '已退出狂暴模式');
      if (protocol) {
        await runWrite(() => protocol.setSystemFlags({ tachyonMode: enabled }), toastMsg);
      } else {
        addToast({ message: toastMsg, type: 'success' });
      }
    },
    [protocol, runWrite, addToast, t]
  );

  const handleToggleRtSeparate = useCallback(
    async (enabled) => {
      setRtSeparate(enabled);
      if (!enabled && selectedIndices.length > 0) {
        const firstPerf = keyPerfMap[selectedIndices[0]];
        if (firstPerf) {
          await handleApplyPerfPatch({ rtReleaseMm: firstPerf.rtPressMm ?? 0.1 });
        }
      }
    },
    [selectedIndices, keyPerfMap, handleApplyPerfPatch]
  );

  const handleSelectSwitch = useCallback(
    async (switchId) => {
      if (selectedIndices.length === 0) return;
      await handleApplyPerfPatch({ switchType: switchId });
      addToast({ message: t('mchose.switchUpdatedToast', '轴体行程模型已更新'), type: 'success' });
    },
    [selectedIndices, handleApplyPerfPatch, addToast, t]
  );

  const handleStartCalibration = useCallback(async () => {
    sessionPressedKeysRef.current.clear();
    sessionCalibratedKeysRef.current.clear();
    previousCalibratedKeysRef.current.clear();
    liveTravelEntriesRef.current = {};
    setLiveTravelMap({});
    setCalibratedKeyIndices([]);
    setIsCalibrating(true);
    const msg = t('mchose.calibStartedToast', '已进入全键校准模式，请逐一按到底部');
    if (protocol) {
      await runWrite(() => protocol.startCalibration(), msg);
    } else {
      addToast({ message: msg, type: 'success' });
    }
  }, [protocol, runWrite, addToast, t]);

  const handleRestartCalibration = useCallback(async () => {
    sessionPressedKeysRef.current.clear();
    sessionCalibratedKeysRef.current.clear();
    previousCalibratedKeysRef.current.clear();
    liveTravelEntriesRef.current = {};
    setLiveTravelMap({});
    setCalibratedKeyIndices([]);
    if (protocol) {
      await runWrite(() => protocol.restartCalibration());
    }
  }, [protocol, runWrite]);

  const handleFinishCalibration = useCallback(async () => {
    setIsCalibrating(false);
    liveTravelEntriesRef.current = {};
    setLiveTravelMap({});
    const msg = t('mchose.calibFinishedToast', '全键校准完成并已写入板载存储');
    if (protocol) {
      await runWrite(() => protocol.finishCalibration(), msg);
    } else {
      addToast({ message: msg, type: 'success' });
    }
  }, [protocol, runWrite, addToast, t]);

  const handleEmergencyExitCalibration = useCallback(async () => {
    setIsCalibrating(false);
    liveTravelEntriesRef.current = {};
    setLiveTravelMap({});
    const msg = t('mchose.calibEmergencyExitToast', '已强制退出硬件校准态并恢复按键输入');
    if (protocol) {
      await runWrite(() => protocol.emergencyExitCalibration(), msg);
    } else {
      addToast({ message: msg, type: 'info' });
    }
  }, [protocol, runWrite, addToast, t]);

  const handleToggleLiveTravel = useCallback(
    async (enabled) => {
      setLiveTravelEnabled(enabled);
      if (!enabled) {
        liveTravelEntriesRef.current = {};
        livePeakTravelRef.current = 0;
        setLiveTravelMap({});
        setLiveTravelMeta({
          activeKeyIndex: null,
          activeKeyLabel: '',
          activeTravelMm: 0,
          activeRawTravel: 0,
          peakTravelMm: 0,
        });
      }
      if (protocol) {
        await runWrite(() => protocol.setSystemFlags({ debugMode: enabled }));
      }
    },
    [protocol, runWrite]
  );

  const calibrationAdapter = useMemo(() => {
    if (!isLiveHardware) return null;
    return {
      getLiveCalibrationKeys: () => ({
        sessionCalibratedKeys: Array.from(sessionCalibratedKeysRef.current),
        previousCalibratedKeys: Array.from(previousCalibratedKeysRef.current),
        calibratedKeys: Array.from(sessionCalibratedKeysRef.current),
        travels: liveTravelEntriesRef.current,
      }),
      emergencyExitCalibration: () =>
        protocol ? protocol.emergencyExitCalibration() : Promise.resolve(true),
    };
  }, [isLiveHardware, protocol]);

  const activeLayerRef = useRef(activeLayer);
  activeLayerRef.current = activeLayer;

  useEffect(() => {
    if (activeTab !== 'keybinds') {
      setActiveSpecialControl(null);
    }
  }, [activeTab]);

  const syncLayerKeybindsFromHardware = useCallback(
    async (layerKey, profileIdx = activeProfile) => {
      if (!protocol || protocolFamily !== 'glw' || typeof protocol.readUserKeyMatrix !== 'function') {
        return;
      }
      const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
      const layerIdx = layerIdxMap[layerKey] ?? 0;
      const isMacLayer = layerIdx === 2 || layerIdx === 3;
      try {
        let defLayer0 = getDefaultMatrixCached(0, profileIdx);
        if (!defLayer0 && typeof protocol.readDefaultKeyMatrix === 'function') {
          try {
            const m0 = await protocol.readDefaultKeyMatrix(0, profileIdx, 128);
            if (m0 && m0.length >= 3) {
              defaultKeyMatricesRef.current[`${profileIdx}:0`] = m0;
              defLayer0 = m0;
            }
          } catch {
            // ignore
          }
        }
        let defCurLayer = layerIdx === 0 ? defLayer0 : getDefaultMatrixCached(layerIdx, profileIdx);
        if (!defCurLayer && typeof protocol.readDefaultKeyMatrix === 'function') {
          try {
            const mc = await protocol.readDefaultKeyMatrix(layerIdx, profileIdx, 128);
            if (mc && mc.length >= 3) {
              defaultKeyMatricesRef.current[`${profileIdx}:${layerIdx}`] = mc;
              defCurLayer = mc;
            }
          } catch {
            // ignore
          }
        }
        const layerRead = await protocol.readUserKeyMatrix(layerIdx, profileIdx, 128);
        if (!layerRead || layerRead.length < 3) return;
        const specialIndexSet = new Set();
        for (const ek of effectiveExtraKeys) {
          if (typeof ek?.keyIndex === 'number') specialIndexSet.add(ek.keyIndex);
          if (typeof ek?.doubleClickIndex === 'number') specialIndexSet.add(ek.doubleClickIndex);
          for (const s of ek?.specialControl?.slots || []) {
            if (typeof s?.keyIndex === 'number') specialIndexSet.add(s.keyIndex);
          }
        }
        const parsedLabels = {};
        const parsedRemapped = {};
        const slots = Math.min(128, Math.floor(layerRead.length / 3));
        for (let i = 0; i < slots; i += 1) {
          const tByte = layerRead[i * 3] & 0xff;
          const c1Byte = layerRead[i * 3 + 1] & 0xff;
          const c2Byte = layerRead[i * 3 + 2] & 0xff;
          if (tByte === 0 && c1Byte === 0 && c2Byte === 0) continue;
          const isAdvancedMarker = tByte >= 0x90 && tByte <= 0x95;
          if (isAdvancedMarker) continue;
          const isUserModified =
            Boolean(defCurLayer && defCurLayer.length > i * 3 + 2) &&
            (defCurLayer[i * 3] !== tByte ||
              defCurLayer[i * 3 + 1] !== c1Byte ||
              defCurLayer[i * 3 + 2] !== c2Byte);
          const differsFromLayer0 =
            Boolean(defLayer0 && defLayer0.length > i * 3 + 2) &&
            (defLayer0[i * 3] !== tByte ||
              defLayer0[i * 3 + 1] !== c1Byte ||
              defLayer0[i * 3 + 2] !== c2Byte);
          const decoded = decodeGlwKey(tByte, c1Byte, c2Byte);
          const isFnOrMacSwap =
            decoded.kind === 'fn' ||
            (isMacLayer &&
              decoded.kind === 'modifier' &&
              (decoded.webCode === 'AltLeft' ||
                decoded.webCode === 'AltRight' ||
                decoded.webCode === 'MetaLeft' ||
                decoded.webCode === 'MetaRight'));
          if (
            isUserModified ||
            specialIndexSet.has(i) ||
            i >= 96 ||
            isFnOrMacSwap ||
            (layerIdx > 0 && differsFromLayer0)
          ) {
            const lbl =
              decoded.kind === 'macro'
                ? resolveMacroSlotLabel(decoded.macroIndex)
                : formatGlwKeybindLabel(decoded, '', { isMacLayer });
            if (lbl) parsedLabels[i] = lbl;
          }
          if (isUserModified) {
            parsedRemapped[i] = true;
          }
        }
        setLayerKeybindsMap((prev) => ({
          ...prev,
          [layerKey]: parsedLabels,
        }));
        setLayerRemappedFlagsMap((prev) => ({
          ...prev,
          [layerKey]: parsedRemapped,
        }));
      } catch {
        // 非阻塞降级
      }
    },
    [protocol, protocolFamily, activeProfile, effectiveExtraKeys, getDefaultMatrixCached]
  );

  const handleChangeLayer = useCallback(
    (nextLayer) => {
      setActiveLayer(nextLayer);
      syncLayerKeybindsFromHardware(nextLayer, activeProfile);
    },
    [syncLayerKeybindsFromHardware, activeProfile]
  );

  const handleOpenSpecialControl = useCallback((control) => {
    if (!control) return;
    setActiveSpecialControl(control);
    const firstSlot = control.specialControl?.slots?.[0];
    const nextSlotId = firstSlot?.id || 'single';
    const nextKeyIndex = firstSlot?.keyIndex ?? control.keyIndex;
    setActiveSpecialSlotId(nextSlotId);
    if (typeof nextKeyIndex === 'number') {
      setSelectedIndices([nextKeyIndex]);
    }
  }, []);

  const handleSelectSpecialSlot = useCallback((slotId, keyIndex) => {
    setActiveSpecialSlotId(slotId);
    if (typeof keyIndex === 'number') {
      setSelectedIndices([keyIndex]);
    }
  }, []);

  const isGlobalSpecialKey = useCallback(
    (keyIndex) =>
      effectiveExtraKeys.some(
        (ek) =>
          Boolean(ek?.isGlobalKey || ek?.specialControl?.isGlobalKey) &&
          (ek.keyIndex === keyIndex ||
            ek.doubleClickIndex === keyIndex ||
            (ek.specialControl?.slots || []).some((s) => s.keyIndex === keyIndex))
      ),
    [effectiveExtraKeys]
  );

  const handleAssignKeycode = useCallback(
    async (keyIndex, item) => {
      if (keyIndex === null || !item) return;
      const label = item.shortLabel || item.label || '';
      setLayerKeybindsMap((prev) => ({
        ...prev,
        [activeLayer]: {
          ...(prev[activeLayer] || {}),
          [keyIndex]: label,
        },
      }));
      const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
      const layerIdx = layerIdxMap[activeLayer] ?? 0;
      const syncAll = applySpecialToAllProfiles && isGlobalSpecialKey(keyIndex);
      if (protocol && typeof protocol.writeKeyMatrixEntry === 'function') {
        const triplet = Array.isArray(item.triplet) && item.triplet.length >= 3
          ? item.triplet
          : [Number(item.type ?? 0x10), Number(item.code1 ?? item.modMask ?? 0), Number(item.code2 ?? item.hidUsage ?? item.usage ?? 0)];
        await runWrite(
          async () => {
            if (syncAll) {
              const totalProfiles = Math.max(1, profileSlots.length || 1);
              for (let pIdx = 0; pIdx < totalProfiles; pIdx += 1) {
                await protocol.writeKeyMatrixEntry(keyIndex, triplet, layerIdx, pIdx);
              }
            } else {
              await protocol.writeKeyMatrixEntry(keyIndex, triplet, layerIdx, activeProfile);
            }
          },
          syncAll
            ? t('mchose.keybindGlobalUpdatedToast', '已同步写入全部板载配置')
            : t('mchose.keybindUpdatedToast', '按键映射已写入板载')
        );
      } else {
        addToast({
          message: syncAll
            ? t('mchose.keybindGlobalUpdatedToast', '已同步更新全部板载配置')
            : t('mchose.keybindUpdatedToast', '按键映射已更新'),
          type: 'success',
        });
      }
    },
    [
      activeLayer,
      activeProfile,
      profileSlots.length,
      applySpecialToAllProfiles,
      isGlobalSpecialKey,
      protocol,
      runWrite,
      addToast,
      t,
    ]
  );

  const handleResetKey = useCallback(
    async (keyIndex) => {
      if (keyIndex === null) return;
      setLayerKeybindsMap((prev) => {
        const nextLayerMap = { ...(prev[activeLayer] || {}) };
        delete nextLayerMap[keyIndex];
        return { ...prev, [activeLayer]: nextLayerMap };
      });
      const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
      const layerIdx = layerIdxMap[activeLayer] ?? 0;
      const syncAll = applySpecialToAllProfiles && isGlobalSpecialKey(keyIndex);
      if (protocol && typeof protocol.resetKeyMatrixEntry === 'function') {
        await runWrite(
          async () => {
            if (syncAll) {
              const totalProfiles = Math.max(1, profileSlots.length || 1);
              for (let pIdx = 0; pIdx < totalProfiles; pIdx += 1) {
                await protocol.resetKeyMatrixEntry(keyIndex, layerIdx, pIdx);
              }
            } else {
              await protocol.resetKeyMatrixEntry(keyIndex, layerIdx, activeProfile);
            }
          },
          t('mchose.keybindResetToast', '按键已恢复出厂默认')
        );
      } else {
        addToast({ message: t('mchose.keybindResetToast', '按键已恢复出厂默认'), type: 'success' });
      }
    },
    [
      activeLayer,
      activeProfile,
      profileSlots.length,
      applySpecialToAllProfiles,
      isGlobalSpecialKey,
      protocol,
      runWrite,
      addToast,
      t,
    ]
  );

  const handleResetSpecialControl = useCallback(
    async (control) => {
      if (!control) return;
      const slots = control.specialControl?.slots || [
        { keyIndex: control.keyIndex, defaultTriplet: control.defaultTriplet },
      ];
      setLayerKeybindsMap((prev) => {
        const nextLayerMap = { ...(prev[activeLayer] || {}) };
        for (const s of slots) {
          if (typeof s.keyIndex === 'number') {
            delete nextLayerMap[s.keyIndex];
          }
        }
        return { ...prev, [activeLayer]: nextLayerMap };
      });
      const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
      const layerIdx = layerIdxMap[activeLayer] ?? 0;
      const isGlobal = Boolean(control.specialControl?.isGlobalKey ?? control.isGlobalKey);
      const syncAll = applySpecialToAllProfiles && isGlobal;
      if (protocol && typeof protocol.resetKeyMatrixEntry === 'function') {
        await runWrite(
          async () => {
            const profiles = syncAll
              ? Array.from({ length: Math.max(1, profileSlots.length || 1) }, (_, idx) => idx)
              : [activeProfile];
            for (const pIdx of profiles) {
              for (const s of slots) {
                if (typeof s.keyIndex === 'number') {
                  await protocol.resetKeyMatrixEntry(s.keyIndex, layerIdx, pIdx);
                }
              }
            }
          },
          t('mchose.specialKeyResetAllToast', '特殊按键全部槽位已恢复默认')
        );
      } else {
        addToast({
          message: t('mchose.specialKeyResetAllToast', '特殊按键全部槽位已恢复默认'),
          type: 'success',
        });
      }
    },
    [activeLayer, activeProfile, profileSlots.length, applySpecialToAllProfiles, protocol, runWrite, addToast, t]
  );

  const persistAdvancedBindings = useCallback(
    async (nextBindings, prevBindings, toastMsg) => {
      if (protocol && protocolFamily === 'glw' && typeof protocol.syncAdvancedBindingsToHardware === 'function') {
        await runWrite(async () => {
          const defaultMatricesByLayer = {};
          for (let l = 0; l < 4; l += 1) {
            let mat = getDefaultMatrixCached(l, activeProfile);
            if (!mat && typeof protocol.readDefaultKeyMatrix === 'function') {
              try {
                const m = await protocol.readDefaultKeyMatrix(l, activeProfile, 128);
                if (m && m.length >= 3) {
                  defaultKeyMatricesRef.current[`${activeProfile}:${l}`] = m;
                  mat = m;
                }
              } catch {
                // ignore
              }
            }
            if (mat) defaultMatricesByLayer[l] = mat;
          }
          const keyMetaByIndex = {};
          allKeys.forEach((k) => {
            keyMetaByIndex[k.index] = k;
          });
          await protocol.syncAdvancedBindingsToHardware({
            nextBindings,
            previousBindings: prevBindings,
            profileIndex: activeProfile,
            defaultMatricesByLayer,
            keyMetaByIndex,
            keyPerfMap,
          });
          setAdvancedBindings(nextBindings);
          await syncLayerKeybindsFromHardware(activeLayerRef.current, activeProfile);
        }, toastMsg);
      } else {
        setAdvancedBindings(nextBindings);
        addToast({ message: toastMsg, type: 'success' });
      }
    },
    [
      protocol,
      protocolFamily,
      activeProfile,
      allKeys,
      keyPerfMap,
      getDefaultMatrixCached,
      syncLayerKeybindsFromHardware,
      runWrite,
      addToast,
    ]
  );

  const handleAddOrUpdateBinding = useCallback(
    async (payload) => {
      const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
      const targetLayer =
        typeof payload.layer === 'number' ? payload.layer : (layerIdxMap[activeLayerRef.current] ?? 0);
      const entry = { ...payload, layer: targetLayer };
      const prev = advancedBindings;
      const filtered = prev.filter((b) => !(b.keyIndex === entry.keyIndex && (b.layer ?? 0) === targetLayer));
      const next = [...filtered, entry];
      await persistAdvancedBindings(
        next,
        prev,
        protocol ? t('mchose.advSavedHwToast', '高级按键已写入板载') : t('mchose.advSavedToast', '高级按键已保存')
      );
    },
    [advancedBindings, persistAdvancedBindings, protocol, t]
  );

  const handleDeleteBinding = useCallback(
    async (binding) => {
      const prev = advancedBindings;
      const next = prev.filter((b) => b !== binding);
      await persistAdvancedBindings(
        next,
        prev,
        t('mchose.advDeletedToast', '已移除高级按键并恢复默认映射')
      );
    },
    [advancedBindings, persistAdvancedBindings, t]
  );

  const handleClearAllBindings = useCallback(async () => {
    const prev = advancedBindings;
    await persistAdvancedBindings(
      [],
      prev,
      t('mchose.advClearedAllToast', '已清空全部高级按键')
    );
  }, [advancedBindings, persistAdvancedBindings, t]);

  const handleRefreshMacros = useCallback(async () => {
    setIsSyncingMacros(true);
    try {
      if (protocol && protocolFamily === 'glw' && typeof protocol.readHardwareMacros === 'function') {
        const hwSlots = await protocol.readHardwareMacros(activeProfileRef.current);
        if (Array.isArray(hwSlots) && hwSlots.length === 16) {
          macrosRef.current = hwSlots;
          setMacros(hwSlots);
          const mergedLib = reconcileHardwareMacrosIntoLibrary(hwSlots, macroLibraryRef.current);
          updateMacroLibrary(mergedLib);
          setSelectedMacroId((prevId) => prevId || mergedLib[0]?.id || null);
          addToast({ message: t('mchose.macroRefreshedToast', '已从键盘回读板载快捷指令'), type: 'success' });
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 120));
    } catch (err) {
      addToast({ message: err?.message || t('mchose.writeFailed', '硬件通信失败'), type: 'error' });
    } finally {
      setIsSyncingMacros(false);
    }
  }, [protocol, protocolFamily, updateMacroLibrary, addToast, t]);

  const handleCreateLibraryMacro = useCallback(
    (customName = '') => {
      const curList = macroLibraryRef.current;
      if (curList.length >= MCHOSE_MACRO_LIB_LIMIT) {
        addToast({
          message: t('mchose.macroLibFullToast', '软件快捷指令库已达上限 (30 条)，请先删除冗余项'),
          type: 'warning',
        });
        return null;
      }
      const nextName =
        String(customName || '').trim() || generateNextMacroName(curList, '键盘快捷指令');
      const newItem = {
        id: `mac_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: nextName,
        mode: 1,
        useDefaultDelay: false,
        defaultDelayMs: 50,
        actions: [],
        hardwareSlot: null,
        updatedAt: Date.now(),
      };
      updateMacroLibrary((prev) => [...prev, newItem]);
      setSelectedMacroId(newItem.id);
      return newItem;
    },
    [updateMacroLibrary, addToast, t]
  );

  const handleRenameLibraryMacro = useCallback(
    (macroId, nextName) => {
      const cleanName = String(nextName || '').trim();
      if (!cleanName) return;
      const target = macroLibraryRef.current.find((m) => m.id === macroId);
      if (!target) return;
      updateMacroLibrary((prev) =>
        prev.map((m) => (m.id === macroId ? { ...m, name: cleanName, updatedAt: Date.now() } : m))
      );
      if (Number.isInteger(target.hardwareSlot) && target.hardwareSlot >= 0) {
        const oldName = target.name;
        const slotIdx = target.hardwareSlot;
        setMacros((prev) =>
          prev.map((s) => (s.index === slotIdx ? { ...s, name: cleanName } : s))
        );
        setLayerKeybindsMap((prev) => {
          const nextMap = { ...prev };
          Object.keys(nextMap).forEach((lk) => {
            const lm = { ...(nextMap[lk] || {}) };
            Object.keys(lm).forEach((kIdx) => {
              if (lm[kIdx] === oldName) lm[kIdx] = cleanName;
            });
            nextMap[lk] = lm;
          });
          return nextMap;
        });
      }
    },
    [updateMacroLibrary]
  );

  const handleDuplicateLibraryMacro = useCallback(
    (macroId) => {
      const curList = macroLibraryRef.current;
      if (curList.length >= MCHOSE_MACRO_LIB_LIMIT) {
        addToast({
          message: t('mchose.macroLibFullToast', '软件快捷指令库已达上限 (30 条)'),
          type: 'warning',
        });
        return null;
      }
      const orig = curList.find((m) => m.id === macroId);
      if (!orig) return null;
      const copyItem = {
        ...orig,
        id: `mac_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: `${orig.name} 副本`,
        actions: Array.isArray(orig.actions) ? orig.actions.map((a) => ({ ...a })) : [],
        hardwareSlot: null,
        updatedAt: Date.now(),
      };
      updateMacroLibrary((prev) => [...prev, copyItem]);
      setSelectedMacroId(copyItem.id);
      return copyItem;
    },
    [updateMacroLibrary, addToast, t]
  );

  const handleDeleteLibraryMacro = useCallback(
    async (macroId) => {
      const target = macroLibraryRef.current.find((m) => m.id === macroId);
      if (!target) return;
      const remaining = macroLibraryRef.current.filter((m) => m.id !== macroId);
      updateMacroLibrary(remaining);
      setSelectedMacroId((prevId) => (prevId === macroId ? remaining[0]?.id || null : prevId));

      if (Number.isInteger(target.hardwareSlot) && target.hardwareSlot >= 0 && target.hardwareSlot < 16) {
        const slotIdx = target.hardwareSlot;
        const nextHwSlots = macrosRef.current.map((s) =>
          s.index === slotIdx
            ? { id: `M${slotIdx}`, index: slotIdx, name: `M${slotIdx}`, mode: 1, repeatCount: 1, actions: [] }
            : s
        );
        macrosRef.current = nextHwSlots;
        setMacros(nextHwSlots);
        if (protocol && protocolFamily === 'glw' && typeof protocol.writeHardwareMacros === 'function') {
          await runWrite(
            () => protocol.writeHardwareMacros(nextHwSlots, activeProfileRef.current),
            t('mchose.macroDeletedSyncedToast', '已删除快捷指令并释放板载槽位')
          );
          return;
        }
      }
      addToast({ message: t('mchose.macroDeletedToast', '已从指令库删除'), type: 'success' });
    },
    [protocol, protocolFamily, updateMacroLibrary, runWrite, addToast, t]
  );

  const handleSaveLibraryMacro = useCallback(
    async (macroId, data) => {
      const target = macroLibraryRef.current.find((m) => m.id === macroId);
      if (!target) return;
      const nextActions = Array.isArray(data?.actions) ? data.actions : [];
      const nextMode = data?.mode === 0 || data?.mode === 1 || data?.mode === 255 ? data.mode : target.mode;
      const nextName = String(data?.name || target.name || '未命名快捷指令').trim() || target.name;
      const nextUseDefaultDelay =
        data?.useDefaultDelay !== undefined ? Boolean(data.useDefaultDelay) : target.useDefaultDelay;
      const nextDefaultDelayMs =
        data?.defaultDelayMs !== undefined
          ? Math.max(5, Math.min(65535, Math.round(Number(data.defaultDelayMs) || 50)))
          : target.defaultDelayMs;

      updateMacroLibrary((prev) =>
        prev.map((m) =>
          m.id === macroId
            ? {
                ...m,
                name: nextName,
                mode: nextMode,
                useDefaultDelay: nextUseDefaultDelay,
                defaultDelayMs: nextDefaultDelayMs,
                actions: nextActions,
                updatedAt: Date.now(),
              }
            : m
        )
      );

      if (Number.isInteger(target.hardwareSlot) && target.hardwareSlot >= 0 && target.hardwareSlot < 16) {
        const slotIdx = target.hardwareSlot;
        const nextHwSlots = macrosRef.current.map((s) =>
          s.index === slotIdx
            ? {
                ...s,
                id: `M${slotIdx}`,
                index: slotIdx,
                name: nextName,
                mode: nextMode,
                actions: nextActions,
              }
            : s
        );
        macrosRef.current = nextHwSlots;
        setMacros(nextHwSlots);
        if (protocol && protocolFamily === 'glw' && typeof protocol.writeHardwareMacros === 'function') {
          await runWrite(
            () => protocol.writeHardwareMacros(nextHwSlots, activeProfileRef.current),
            t('mchose.macroSavedSyncedToast', '快捷指令已保存并同步至键盘板载')
          );
          return;
        }
      }
      addToast({
        message: t('mchose.macroSavedLibToast', '快捷指令已保存到软件指令库，可前往改键配置分配按键'),
        type: 'success',
      });
    },
    [protocol, protocolFamily, updateMacroLibrary, runWrite, addToast, t]
  );

  const handleAssignMacroToKey = useCallback(
    async (keyIndex, macroId) => {
      if (keyIndex === null) return;
      const macro = macroLibraryRef.current.find((m) => m.id === macroId);
      if (!macro) return;
      if (!Array.isArray(macro.actions) || macro.actions.length === 0) {
        addToast({
          message: t('mchose.macroNeedStepsToast', '请先在快捷指令页面为该指令添加动作后再分配给按键'),
          type: 'warning',
        });
        return;
      }

      let slotIdx =
        Number.isInteger(macro.hardwareSlot) && macro.hardwareSlot >= 0 && macro.hardwareSlot < 16
          ? macro.hardwareSlot
          : -1;
      if (slotIdx < 0) {
        const linkedSlots = new Set(
          macroLibraryRef.current
            .filter((m) => m.id !== macro.id && Number.isInteger(m.hardwareSlot) && m.hardwareSlot >= 0)
            .map((m) => m.hardwareSlot)
        );
        for (let i = 0; i < 16; i += 1) {
          const hw = macrosRef.current[i];
          const isEmpty = !hw || !Array.isArray(hw.actions) || hw.actions.length === 0;
          if (!linkedSlots.has(i) && isEmpty) {
            slotIdx = i;
            break;
          }
        }
        if (slotIdx < 0) {
          for (let i = 0; i < 16; i += 1) {
            if (!linkedSlots.has(i)) {
              slotIdx = i;
              break;
            }
          }
        }
      }
      if (slotIdx < 0) {
        addToast({
          message: t('mchose.macroSlotsFullToast', '板载快捷指令槽位已满 (16/16)，请先释放未使用的快捷指令'),
          type: 'warning',
        });
        return;
      }

      const modeByte = macro.mode === 0 || macro.mode === 1 || macro.mode === 255 ? macro.mode : 1;
      const nextHwSlots = macrosRef.current.map((s) =>
        s.index === slotIdx
          ? {
              ...s,
              id: `M${slotIdx}`,
              index: slotIdx,
              name: macro.name,
              mode: modeByte,
              actions: macro.actions,
            }
          : s
      );
      const prevHwSlots = macrosRef.current;
      const prevLib = macroLibraryRef.current;
      const layerIdxMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
      const layerIdx = layerIdxMap[activeLayer] ?? 0;

      const commitLocal = () => {
        macrosRef.current = nextHwSlots;
        setMacros(nextHwSlots);
        updateMacroLibrary((prev) =>
          prev.map((m) => (m.id === macro.id ? { ...m, hardwareSlot: slotIdx, updatedAt: Date.now() } : m))
        );
        setLayerKeybindsMap((prev) => ({
          ...prev,
          [activeLayer]: {
            ...(prev[activeLayer] || {}),
            [keyIndex]: macro.name,
          },
        }));
        setLayerRemappedFlagsMap((prev) => ({
          ...prev,
          [activeLayer]: {
            ...(prev[activeLayer] || {}),
            [keyIndex]: true,
          },
        }));
      };

      if (protocol && protocolFamily === 'glw' && typeof protocol.writeHardwareMacros === 'function') {
        try {
          await runWrite(
            async () => {
              await protocol.writeHardwareMacros(nextHwSlots, activeProfileRef.current);
              await protocol.writeKeyMatrixEntry(
                keyIndex,
                [0x70, slotIdx, modeByte & 0xff],
                layerIdx,
                activeProfileRef.current
              );
              commitLocal();
            },
            t('mchose.macroAssignedToast', `已分配快捷指令「${macro.name}」并写入板载槽位 #M${slotIdx + 1}`)
          );
        } catch {
          macrosRef.current = prevHwSlots;
          setMacros(prevHwSlots);
          updateMacroLibrary(prevLib);
        }
      } else {
        commitLocal();
        addToast({
          message: t('mchose.macroAssignedToast', `已分配快捷指令「${macro.name}」(#M${slotIdx + 1})`),
          type: 'success',
        });
      }
    },
    [activeLayer, protocol, protocolFamily, updateMacroLibrary, runWrite, addToast, t]
  );

  const handleOpenMacroManager = useCallback(
    (opts = {}) => {
      if (opts?.createNew) {
        handleCreateLibraryMacro();
      } else if (opts?.macroId) {
        setSelectedMacroId(opts.macroId);
      }
      setActiveTab('macros');
    },
    [handleCreateLibraryMacro]
  );

  const handleSetPollingRate = useCallback(
    async (rateHz) => {
      const nextRate = Number(rateHz);
      setPollingRate(nextRate);
      const msg = t('mchose.pollingRateUpdated', { rate: nextRate });
      if (protocol) {
        await runWrite(() => protocol.setPollingRate(nextRate), msg);
      } else {
        addToast({ message: msg, type: 'success' });
      }
    },
    [protocol, runWrite, addToast, t]
  );

  const handleSetPerfFlag = useCallback(
    (key, value, options = {}) => {
      const prevFlags = perfFlagsRef.current || {};
      let nextFlags = { ...prevFlags, [key]: value };
      const patchMap = {
        rtStability: { rtsmart: Number(value) },
        debounceLevel: { debounceLevel: Number(value) },
        bottomRapidTriggerMode: { bottomrapidtriggerMode: Boolean(value) },
        adaptiveCalibration: { travelCheck: Boolean(value) },
        winLock: { lockWin: Boolean(value) },
        altTabLock: { lockAltTab: Boolean(value) },
        altF4Lock: { lockAltF4: Boolean(value) },
        macMode: { macMode: Boolean(value) },
      };
      let patch = patchMap[key];
      if (key === 'sleepMinutes') {
        const clamped = Math.max(1, Math.min(30, Math.round(Number(value) || 1)));
        nextFlags = { ...prevFlags, sleepMinutes: clamped, neverSleep: false };
        patch = { sleepMinutes: clamped, neverSleep: false };
      } else if (key === 'neverSleep') {
        const isNever = Boolean(value);
        if (!isNever && !(Number(prevFlags.sleepMinutes) >= 1)) {
          nextFlags = { ...prevFlags, neverSleep: false, sleepMinutes: 3 };
          patch = { neverSleep: false, sleepMinutes: 3 };
        } else {
          nextFlags = { ...prevFlags, neverSleep: isNever };
          patch = { neverSleep: isNever };
        }
      }
      perfFlagsRef.current = nextFlags;
      setPerfFlags(nextFlags);
      if (!protocol || !patch) return;
      pendingPerfFlagsRef.current = { ...pendingPerfFlagsRef.current, ...patch };
      const execWrite = async () => {
        const mergedPatch = pendingPerfFlagsRef.current;
        if (!mergedPatch || Object.keys(mergedPatch).length === 0) return;
        pendingPerfFlagsRef.current = {};
        await protocol.setSystemFlags(mergedPatch);
      };
      if (options?.coalesce) {
        perfFlagWriteQueueRef.current.schedule(execWrite);
      } else {
        void perfFlagWriteQueueRef.current.flushNow(execWrite);
      }
    },
    [protocol]
  );

  const handleSwitchProfile = useCallback(
    async (slotIdx) => {
      cancelAllCoalescedQueues();
      const rawTarget = Math.max(0, Math.min(3, Number(slotIdx) || 0));
      const allowedIndices = profileSlotIndices.slice(0, 3);
      const target =
        allowedIndices.length === 0 || allowedIndices.includes(rawTarget)
          ? rawTarget
          : allowedIndices[0];
      const prevProfile = activeProfileRef.current;
      const displayPos = allowedIndices.indexOf(target);
      const displaySlot = displayPos >= 0 ? displayPos + 1 : target + 1;
      switchingProfileUntilRef.current = Date.now() + 2000;
      if (profileSyncTimerRef.current) {
        clearTimeout(profileSyncTimerRef.current);
        profileSyncTimerRef.current = null;
      }
      activeProfileRef.current = target;
      setActiveProfile(target);
      setShowProfilePopover(false);
      const msg = t('mchose.profileSwitchedToast', { slot: displaySlot });

      const profileCap =
        resolvedCapBus?.getProvider?.(deviceKey, 'cap:profile.slot@1') ||
        resolvedCapBus?.get?.(deviceKey, 'cap:profile.slot@1');
      if (profileCap && typeof profileCap.switchSlot === 'function') {
        await runWrite(async () => {
          try {
            const confirmed = await profileCap.switchSlot(target);
            if (typeof confirmed === 'number') {
              activeProfileRef.current = confirmed;
              setActiveProfile(confirmed);
            }
            if (protocol) await syncFromHardware();
          } catch (err) {
            activeProfileRef.current = prevProfile;
            setActiveProfile(prevProfile);
            throw err;
          } finally {
            switchingProfileUntilRef.current = Date.now() + 300;
          }
        }, msg);
        return;
      }

      if (protocol) {
        await runWrite(async () => {
          try {
            const confirmed = await protocol.switchProfileSlot(target);
            if (typeof confirmed === 'number') {
              activeProfileRef.current = confirmed;
              setActiveProfile(confirmed);
            }
            await syncFromHardware();
          } catch (err) {
            activeProfileRef.current = prevProfile;
            setActiveProfile(prevProfile);
            throw err;
          } finally {
            switchingProfileUntilRef.current = Date.now() + 300;
          }
        }, msg);
      } else {
        switchingProfileUntilRef.current = 0;
        addToast({ message: msg, type: 'success' });
      }
    },
    [profileSlotIndices, resolvedCapBus, deviceKey, protocol, syncFromHardware, runWrite, addToast, t, cancelAllCoalescedQueues]
  );

  const handleRenameProfile = useCallback(
    async (hwIdx, newName) => {
      const idx = Math.max(0, Math.min(3, Math.round(Number(hwIdx) || 0)));
      const cleanName = String(newName || '').trim();
      const nextRaw = Array.from({ length: 4 }, (_, i) => rawHardwareProfileNamesRef.current[i] || '');
      nextRaw[idx] = cleanName;
      if (protocol && typeof protocol.setProfileNames === 'function') {
        await runWrite(async () => {
          const saved = await protocol.setProfileNames(nextRaw);
          rawHardwareProfileNamesRef.current = saved;
          setProfileNames(buildProfileNamesMapFromRaw(saved));
        }, t('mchose.profileRenamedToast', '板载配置名称已写入键盘'));
      } else {
        rawHardwareProfileNamesRef.current = nextRaw;
        setProfileNames(buildProfileNamesMapFromRaw(nextRaw));
        addToast({ message: t('mchose.profileRenamedToast', '板载配置名称已更新'), type: 'success' });
      }
    },
    [protocol, runWrite, addToast, t]
  );

  const handleReadSlotSnapshot = useCallback(
    async (hwIdx) => {
      const target = Math.max(0, Math.min(3, Math.round(Number(hwIdx) || 0)));
      if (!protocol || protocolFamily !== 'glw' || target === activeProfileRef.current) {
        return {
          profileIndex: target,
          pollingRate,
          berserkMode,
          perfFlags,
          mainLight,
          sideLight,
          sideLight2,
          perKeyColors,
          keyPerfMap,
          advancedBindings,
        };
      }
      const funcCfg = await protocol.getFuncConfig(target);
      const nextMainLight = funcCfg?.mainLight
        ? {
            ...mainLight,
            enabled: funcCfg.mainLight.enabled !== false,
            effect: funcCfg.mainLight.effect ?? mainLight.effect,
            brightness: funcCfg.mainLight.brightness ?? mainLight.brightness,
            speed: Math.max(0, Math.min(4, (Number(funcCfg.mainLight.speed) || 3) - 1)),
            speedPercent: Math.round((((Math.max(1, Math.min(5, Number(funcCfg.mainLight.speed) || 3))) - 1) / 4) * 100),
            direction: funcCfg.mainLight.direction ?? mainLight.direction,
            rainbow: Boolean(funcCfg.mainLight.rainbow),
            color: rgbTupleToHex(funcCfg.mainLight.rgb),
          }
        : mainLight;
      const nextSideLight = funcCfg?.sideLight
        ? {
            ...sideLight,
            enabled: funcCfg.sideLight.enabled !== false,
            effect: funcCfg.sideLight.effect ?? sideLight.effect,
            brightness: funcCfg.sideLight.brightness ?? sideLight.brightness,
            speed: Math.max(0, Math.min(4, (Number(funcCfg.sideLight.speed) || 3) - 1)),
            speedPercent: Math.round((((Math.max(1, Math.min(5, Number(funcCfg.sideLight.speed) || 3))) - 1) / 4) * 100),
            rainbow: Boolean(funcCfg.sideLight.rainbow),
            color: rgbTupleToHex(funcCfg.sideLight.rgb),
          }
        : sideLight;
      const nextSideLight2 = funcCfg?.sideLight2
        ? {
            ...sideLight2,
            enabled: funcCfg.sideLight2.enabled !== false,
            effect: funcCfg.sideLight2.effect ?? sideLight2.effect,
            brightness: funcCfg.sideLight2.brightness ?? sideLight2.brightness,
            speed: Math.max(0, Math.min(4, (Number(funcCfg.sideLight2.speed) || 3) - 1)),
            speedPercent: Math.round((((Math.max(1, Math.min(5, Number(funcCfg.sideLight2.speed) || 3))) - 1) / 4) * 100),
            rainbow: Boolean(funcCfg.sideLight2.rainbow),
            color: rgbTupleToHex(funcCfg.sideLight2.rgb),
          }
        : sideLight2;
      const nextPerfFlags = funcCfg
        ? {
            ...perfFlags,
            rtStability: funcCfg.rtsmart ?? perfFlags.rtStability,
            debounceLevel: funcCfg.debounceLevel ?? perfFlags.debounceLevel,
            bottomRapidTriggerMode: Boolean(funcCfg.bottomrapidtriggerMode),
            adaptiveCalibration: Boolean(funcCfg.travelCheck),
            sleepMinutes:
              funcCfg.sleepMinutes !== undefined && funcCfg.sleepMinutes >= 0
                ? funcCfg.sleepMinutes
                : perfFlags.sleepMinutes,
            neverSleep:
              funcCfg.neverSleep !== undefined ? Boolean(funcCfg.neverSleep) : perfFlags.neverSleep,
            winLock: Boolean(funcCfg.lockWin),
            altTabLock: Boolean(funcCfg.lockAltTab),
            altF4Lock: Boolean(funcCfg.lockAltF4),
            macMode: Boolean(funcCfg.macMode),
          }
        : perfFlags;
      let nextKeyPerf = {};
      if (isMagnetic && allIndices.length > 0 && typeof protocol.readAllKeyTriggers === 'function') {
        try {
          nextKeyPerf = await protocol.readAllKeyTriggers(allIndices, target);
        } catch {
          nextKeyPerf = {};
        }
      }
      let nextPerKey = {};
      if (typeof protocol.getPerKeyColors === 'function') {
        try {
          nextPerKey = await protocol.getPerKeyColors(170, target);
        } catch {
          nextPerKey = {};
        }
      }
      // 恢复 protocol 内部 funcConfig 缓存至当前激活槽位，避免影响后续局部写入
      if (typeof protocol.getFuncConfig === 'function') {
        try {
          await protocol.getFuncConfig(activeProfileRef.current);
        } catch {
          // ignore
        }
      }
      return {
        profileIndex: target,
        pollingRate: funcCfg?.pollingRateHz || pollingRate,
        berserkMode: funcCfg ? Boolean(funcCfg.tachyonMode) : berserkMode,
        perfFlags: nextPerfFlags,
        mainLight: nextMainLight,
        sideLight: nextSideLight,
        sideLight2: nextSideLight2,
        perKeyColors: nextPerKey,
        keyPerfMap: nextKeyPerf,
        advancedBindings,
      };
    },
    [
      protocol,
      protocolFamily,
      pollingRate,
      berserkMode,
      perfFlags,
      mainLight,
      sideLight,
      sideLight2,
      perKeyColors,
      keyPerfMap,
      advancedBindings,
      isMagnetic,
      allIndices,
    ]
  );

  const handleImportProfileSnapshot = useCallback(
    async (snapshot, targetHwIdx = activeProfile) => {
      if (!snapshot || typeof snapshot !== 'object') return;
      const target = Math.max(0, Math.min(3, Math.round(Number(targetHwIdx) || 0)));
      await runWrite(async () => {
        if (protocol && protocolFamily === 'glw') {
          const funcPatch = {};
          if (snapshot.pollingRate) {
            funcPatch.pollingRateHz = Number(snapshot.pollingRate);
          }
          if (typeof snapshot.berserkMode === 'boolean') {
            funcPatch.tachyonMode = snapshot.berserkMode;
          }
          if (snapshot.perfFlags && typeof snapshot.perfFlags === 'object') {
            if (snapshot.perfFlags.rtStability !== undefined) funcPatch.rtsmart = snapshot.perfFlags.rtStability;
            if (snapshot.perfFlags.debounceLevel !== undefined) funcPatch.debounceLevel = snapshot.perfFlags.debounceLevel;
            if (snapshot.perfFlags.bottomRapidTriggerMode !== undefined) {
              funcPatch.bottomrapidtriggerMode = Boolean(snapshot.perfFlags.bottomRapidTriggerMode);
            }
            if (snapshot.perfFlags.adaptiveCalibration !== undefined) {
              funcPatch.travelCheck = Boolean(snapshot.perfFlags.adaptiveCalibration);
            }
            if (snapshot.perfFlags.sleepMinutes !== undefined && Number(snapshot.perfFlags.sleepMinutes) >= 1) {
              funcPatch.sleepMinutes = Number(snapshot.perfFlags.sleepMinutes);
            }
            if (snapshot.perfFlags.neverSleep !== undefined) {
              funcPatch.neverSleep = Boolean(snapshot.perfFlags.neverSleep);
            }
            if (snapshot.perfFlags.winLock !== undefined) funcPatch.lockWin = Boolean(snapshot.perfFlags.winLock);
            if (snapshot.perfFlags.altTabLock !== undefined) funcPatch.lockAltTab = Boolean(snapshot.perfFlags.altTabLock);
            if (snapshot.perfFlags.altF4Lock !== undefined) funcPatch.lockAltF4 = Boolean(snapshot.perfFlags.altF4Lock);
            if (snapshot.perfFlags.macMode !== undefined) funcPatch.macMode = Boolean(snapshot.perfFlags.macMode);
          }
          if (snapshot.mainLight && typeof snapshot.mainLight === 'object') {
            const spdUi = Math.max(0, Math.min(4, Number(snapshot.mainLight.speed ?? mainLight.speed) || 0));
            funcPatch.mainLight = {
              enabled: snapshot.mainLight.enabled !== false,
              effect: snapshot.mainLight.effect ?? mainLight.effect,
              brightness: snapshot.mainLight.brightness ?? mainLight.brightness,
              speed: spdUi + 1,
              direction: snapshot.mainLight.direction ?? mainLight.direction,
              rainbow: Boolean(snapshot.mainLight.rainbow),
              rgb: hexToRgbTuple(snapshot.mainLight.color || mainLight.color),
            };
          }
          if (snapshot.sideLight && typeof snapshot.sideLight === 'object') {
            const spdUi = Math.max(0, Math.min(4, Number(snapshot.sideLight.speed ?? sideLight.speed) || 0));
            funcPatch.sideLight = {
              enabled: snapshot.sideLight.enabled !== false,
              effect: snapshot.sideLight.effect ?? sideLight.effect,
              brightness: snapshot.sideLight.brightness ?? sideLight.brightness,
              speed: spdUi + 1,
              rainbow: Boolean(snapshot.sideLight.rainbow),
              rgb: hexToRgbTuple(snapshot.sideLight.color || sideLight.color),
            };
          }
          if (snapshot.sideLight2 && typeof snapshot.sideLight2 === 'object') {
            const spdUi = Math.max(0, Math.min(4, Number(snapshot.sideLight2.speed ?? sideLight2.speed) || 0));
            funcPatch.sideLight2 = {
              enabled: snapshot.sideLight2.enabled !== false,
              effect: snapshot.sideLight2.effect ?? sideLight2.effect,
              brightness: snapshot.sideLight2.brightness ?? sideLight2.brightness,
              speed: spdUi + 1,
              rainbow: Boolean(snapshot.sideLight2.rainbow),
              rgb: hexToRgbTuple(snapshot.sideLight2.color || sideLight2.color),
            };
          }
          if (Object.keys(funcPatch).length > 0) {
            await protocol.patchFuncConfig(funcPatch, target);
          }
          if (snapshot.keyPerfMap && typeof snapshot.keyPerfMap === 'object') {
            const entries = Object.entries(snapshot.keyPerfMap).map(([idx, cfg]) => ({
              keyIndex: Number(idx),
              config: cfg,
            }));
            if (entries.length > 0) {
              await protocol.writeKeyTriggersBatch(entries, target);
            }
          }
          if (
            snapshot.perKeyColors &&
            typeof snapshot.perKeyColors === 'object' &&
            typeof protocol.setPerKeyColors === 'function'
          ) {
            const ledEntries = Object.entries(snapshot.perKeyColors)
              .map(([ledIdx, hex]) => ({ ledIndex: Number(ledIdx), hex }))
              .filter((e) => Number.isInteger(e.ledIndex) && typeof e.hex === 'string');
            if (ledEntries.length > 0) {
              await protocol.setPerKeyColors(ledEntries, target);
            }
          }
          await syncFromHardware();
        } else {
          if (snapshot.pollingRate) setPollingRate(Number(snapshot.pollingRate));
          if (typeof snapshot.berserkMode === 'boolean') setBerserkMode(snapshot.berserkMode);
          if (snapshot.perfFlags && typeof snapshot.perfFlags === 'object') {
            setPerfFlags((prev) => ({ ...prev, ...snapshot.perfFlags }));
          }
          if (snapshot.mainLight) setMainLight((prev) => ({ ...prev, ...snapshot.mainLight }));
          if (snapshot.sideLight) setSideLight((prev) => ({ ...prev, ...snapshot.sideLight }));
          if (snapshot.sideLight2) setSideLight2((prev) => ({ ...prev, ...snapshot.sideLight2 }));
          if (snapshot.perKeyColors && typeof snapshot.perKeyColors === 'object') {
            setPerKeyColors(snapshot.perKeyColors);
          }
          if (snapshot.keyPerfMap && typeof snapshot.keyPerfMap === 'object') {
            setKeyPerfMap((prev) => ({ ...prev, ...snapshot.keyPerfMap }));
          }
        }
      }, t('mchose.profileImportedToast', '已将 JSON 配置写入目标板载槽位'));
    },
    [
      protocol,
      protocolFamily,
      activeProfile,
      mainLight,
      sideLight,
      sideLight2,
      syncFromHardware,
      runWrite,
      t,
    ]
  );

  const handleFactoryReset = useCallback(
    async (scope) => {
      cancelAllCoalescedQueues();
      const norm = String(scope || '').trim().toLowerCase();
      const isCurrentOnly = norm === 'current' || norm === 'profile';
      await runWrite(async () => {
        if (protocol) {
          await protocol.restoreFactory(scope);
          await syncFromHardware();
        } else {
          setMainLight(DEFAULT_MAIN_LIGHT);
          setSideLight(DEFAULT_SIDE_LIGHT);
          setSideLight2(DEFAULT_SIDE2_LIGHT);
          setPerKeyColors({});
          setPollingRate(isMagnetic ? 8000 : 1000);
          setBerserkMode(false);
          setRtSeparate(false);
          setAdvancedBindings([]);
          setLayerKeybindsMap({ win_default: {}, win_fn: {}, mac_default: {}, mac_fn: {} });
          setKeyPerfMap(buildDefaultKeyPerfMap(allKeys, new Set(wasdIndices)));
          if (!isCurrentOnly) {
            setMacros(buildEmptyMacroSlots());
            setActiveProfile(0);
          }
        }
      }, t('mchose.factoryResetSuccess', '已发送恢复出厂指令'));
    },
    [protocol, syncFromHardware, isMagnetic, allKeys, wasdIndices, runWrite, t, cancelAllCoalescedQueues]
  );

  // ---------------- 派生展示状态 ----------------

  const primarySelectedIndex = selectedIndices.length > 0 ? selectedIndices[0] : null;
  const primarySelectedKey =
    allKeys.find((k) => k.index === primarySelectedIndex) ||
    effectiveExtraKeys.find((k) => k.keyIndex === primarySelectedIndex) ||
    null;
  const activeSpecialSlotMeta = useMemo(() => {
    if (!activeSpecialControl) return null;
    const slots = activeSpecialControl.specialControl?.slots || [];
    return slots.find((s) => s.id === activeSpecialSlotId) || slots[0] || null;
  }, [activeSpecialControl, activeSpecialSlotId]);
  const keybindTargetIndex =
    activeTab === 'keybinds' && activeSpecialControl && activeSpecialSlotMeta
      ? activeSpecialSlotMeta.keyIndex
      : primarySelectedIndex;
  const keybindTargetLabel =
    activeTab === 'keybinds' && activeSpecialControl && activeSpecialSlotMeta
      ? `${activeSpecialControl.displayName || activeSpecialControl.label} · ${activeSpecialSlotMeta.label}`
      : primarySelectedKey?.label || '';
  const keybindCurrentMappedLabel =
    keybindTargetIndex !== null
      ? keybindLabels[keybindTargetIndex] || activeSpecialSlotMeta?.defaultFunctionLabel || ''
      : '';
  const currentPerf = primarySelectedIndex !== null ? keyPerfMap[primarySelectedIndex] : null;
  const maxLiveTravel = useMemo(() => {
    const vals = Object.values(liveTravelMap).map(Number).filter(Number.isFinite);
    return vals.length > 0 ? Math.max(...vals) : 0;
  }, [liveTravelMap]);

  const advancedBadgeMap = useMemo(() => {
    const map = {};
    advancedBindings.forEach((b) => {
      if (b.keyIndex !== undefined) map[b.keyIndex] = b.type;
      if (b.pairKeyIndex !== undefined) map[b.pairKeyIndex] = b.type;
    });
    return map;
  }, [advancedBindings]);

  // 左侧导航项（包含动态注入的 device.tab 扩展槽位）
  const navItems = useMemo(() => {
    const list = [];
    if (isMagnetic) list.push({ id: 'trigger', labelKey: 'nav.trigger', icon: Zap });
    if (hasLighting) list.push({ id: 'lighting', labelKey: 'nav.lighting', icon: Lightbulb });
    list.push({ id: 'keybinds', labelKey: 'nav.keybinds', icon: Keyboard });
    if (hasAdvancedKeys) list.push({ id: 'advanced', labelKey: 'nav.advanced', icon: Layers });
    if (hasMacros) list.push({ id: 'macros', labelKey: 'nav.macro', icon: Command });
    list.push({ id: 'performance', labelKey: 'nav.performance', icon: Sliders });
    list.push({ id: 'settings', labelKey: 'nav.settings', icon: Settings2 });
    return list;
  }, [isMagnetic, hasLighting, hasAdvancedKeys, hasMacros]);

  const injectedTabs = normalizedSlots.tabs;
  const activeInjectedTab = useMemo(
    () =>
      injectedTabs.find((item) => (item.slotId || item.id || item.extensionId) === activeTab) ||
      null,
    [injectedTabs, activeTab]
  );

  const injectedLightingSubTabs = normalizedSlots.subTabs;

  const showKeyboardStage =
    !activeInjectedTab &&
    activeTab !== 'macros' &&
    activeTab !== 'profiles' &&
    activeTab !== 'performance' &&
    activeTab !== 'settings';

  // 严格双锁无线电量判定（纯有线 GT 75 绝不显示电池）
  const showWirelessBattery = Boolean(hasBattery && capabilities.isWired !== true);
  const resolvedBatteryPct =
    showWirelessBattery && typeof batteryStatus?.batteryPercent === 'number'
      ? Math.round(batteryStatus.batteryPercent)
      : null;
  const resolvedIsCharging = Boolean(showWirelessBattery && batteryStatus?.isCharging);
  const resolvedConnMode =
    batteryStatus?.connectionMode ||
    deviceInfo?.connectionMode ||
    (showWirelessBattery ? '2.4g' : 'wired');

  const isConnected = isLiveHardware || isMock;

  const summary = useMemo(
    () => ({
      deviceKey,
      displayName: deviceName,
      vendorName: 'MCHOSE',
      layoutLabel: isMagnetic ? `75% ${allKeys.length}键 磁轴` : `${allKeys.length}键 机械轴`,
      connectionMode: resolvedConnMode,
      connected: isConnected,
      hasBattery: showWirelessBattery,
      batteryPercent: resolvedBatteryPct,
      charging: resolvedIsCharging,
      isMock,
    }),
    [
      deviceKey,
      deviceName,
      isMagnetic,
      allKeys.length,
      resolvedConnMode,
      isConnected,
      showWirelessBattery,
      resolvedBatteryPct,
      resolvedIsCharging,
      isMock,
    ]
  );

  // 仅向 DriverWorkspaceShell 透传 device.topbar.badge，彻底避免 stage.overlay / lighting.subtab / device.tab 双挂载
  const shellFeatureSlots = useMemo(
    () => ({
      topbarBadges: normalizedSlots.topbarBadges,
    }),
    [normalizedSlots.topbarBadges]
  );

  const currentModeCapsule = berserkMode
    ? t('mchose.berserkV3Badge', '狂暴 3.0 · 0.001mm')
    : Number(currentPerf?.keyMode || 0) === 2
      ? t('mchose.rtContinuous', '连续 RT')
      : Number(currentPerf?.keyMode || 0) === 1
        ? t('mchose.rtStandard', '标准 RT')
        : t('mchose.standardApMode', '标准触发 (AP)');

  const pageTransitionKey = `${activeTab}:${activeTab === 'trigger' ? triggerSubTab : ''}`;

  return (
    <DriverWorkspaceShell
      deviceSummary={summary}
      tabs={[]}
      onBackHome={onBackHome}
      featureSlots={shellFeatureSlots}
      slotContext={{
        deviceKey,
        deviceSummary: summary,
        host,
        capabilityBus: resolvedCapBus,
        session,
      }}
    >
      <div
        data-testid="mchose-keyboard-workspace"
        className="app-body relative z-10 h-full w-full"
      >
        {/* 左侧旗舰导航栏 */}
        <aside
          data-glass="panel"
          className="sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer"
        >
          {/* 顶部设备状态卡片（与侧栏 22px - 12px = 10px 严格同心） */}
          <div
            data-glass="subcard"
            className="device-card af-lg-subcard !h-auto !justify-start !overflow-visible z-30 p-3 rounded-[var(--radius-in-panel-12)] relative mb-3 theme-component-layer"
            style={{ borderRadius: 'var(--radius-in-panel-12, 10px)' }}
          >
            <div className="flex items-center justify-between w-full mb-1.5 gap-1.5">
              <div className="min-w-0">
                <span
                  className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)] truncate block font-title"
                  title={deviceName}
                >
                  {deviceName}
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
                title={t('app.chipInfoTitle', '查看设备硬件信息')}
                className={
                  isLg3
                    ? 'lg3-glass-icon-btn !w-6 !h-6 !min-w-6 !min-h-6 text-[var(--accent-color)]'
                    : 'af-press p-1 rounded-[var(--radius-control)] hover:bg-[var(--accent-soft)] text-[var(--accent-color)] transition-colors cursor-pointer'
                }
              >
                <Cpu className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between w-full text-xs mb-2">
              {isLg3 ? (
                <LuminousMicroBadge tone={isLiveHardware ? 'emerald' : 'amber'}>
                  {isLiveHardware
                    ? t('common.connected', '已连接')
                    : t('mchose.mockPreviewBadge', '模拟预览')}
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
                      ? t('common.connected', '已连接')
                      : t('mchose.mockPreviewBadge', '模拟预览')}
                  </span>
                </span>
              )}
              <span className="font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-semibold text-[var(--text-secondary)]">
                {pollingRate}Hz
              </span>
            </div>

            {/* 连接通道与硬件状态（严格双锁：纯有线磁轴显示端口速率，绝不显示假电量） */}
            <div className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px]">
              {showWirelessBattery ? (
                <>
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
                    {resolvedConnMode === 'wired' ? (
                      <Cable className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                    ) : (
                      <Radio className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                    )}
                    <span className="truncate">
                      {resolvedConnMode === 'wired'
                        ? t('mouse.modeWired', 'USB 有线')
                        : t('mouse.mode24g', '2.4G 无线')}
                    </span>
                  </span>
                  {resolvedBatteryPct !== null ? (
                    <span
                      data-testid="mchose-kb-sidebar-battery"
                      className={`inline-flex items-center gap-1 font-mono tabular-nums font-semibold shrink-0 ${
                        !resolvedIsCharging && resolvedBatteryPct <= 20
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {resolvedIsCharging ? (
                        <BatteryCharging className="w-3.5 h-3.5" />
                      ) : (
                        <BatteryMedium className="w-3.5 h-3.5" />
                      )}
                      <span>{resolvedBatteryPct}%</span>
                    </span>
                  ) : (
                    <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                      {t('mchose.deviceReadyBadge', '在线')}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate">
                      {isLiveHardware
                        ? t('mchose.deviceReadyBadge', '硬件在线就绪')
                        : t('mchose.usbWiredDirect', 'USB 有线直连')}
                    </span>
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                    {deviceInfo?.isU3Mode ? 'USB 3.0' : 'USB 2.0'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* 中部滚动导航区 */}
          <div className="sidebar-scroll">
            <div className="nav-group">
              <div className="nav-group-title">{t('app.configGroup', '功能配置')}</div>
              <div className="nav-list">
                {navItems.map((item) => {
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
                      <span className="nav-text">{t(item.labelKey)}</span>
                    </button>
                  );
                })}

                {injectedTabs.map((slotItem) => {
                  const tabId = slotItem.slotId || slotItem.id || slotItem.extensionId;
                  const active = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      data-tab={tabId}
                      data-active={active ? 'true' : 'false'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                        setActiveTab(tabId);
                      }}
                      className={`nav-item af-sidebar-item af-press sidebar-slide ${
                        active ? 'active' : ''
                      }`}
                    >
                      <span className="nav-icon">
                        <Puzzle className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text">
                        {slotItem.label || slotItem.extensionId || tabId}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 方案管理单条激活胶囊 + 悬浮快切面板 */}
            <div className="nav-group">
              <div className="flex items-center justify-between pr-1">
                <div className="nav-group-title">{t('app.profileManagement', '方案管理')}</div>
                <span className="text-xs font-mono pb-2 text-[var(--text-tertiary)]">
                  {profileSlots.length} {t('mchose.profileSlotsUnit', '槽板载')}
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
                    title={t('mchose.profileSidebarTip', '点击进入方案管理中心，悬浮快捷切换板载槽')}
                  >
                    <div className="flex items-center space-x-2 min-w-0 flex-1">
                      <span className="nav-icon">
                        <Keyboard className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="nav-text truncate font-semibold">
                        {formatProfileSlotName(
                          profileNames?.[profileSlots[activeDisplayIdx]],
                          activeDisplayIdx
                        )}
                      </span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-mono font-semibold shrink-0 border border-[var(--accent-color)]/20">
                      #{activeDisplayIdx + 1}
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
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {t('mchose.profileQuickSwitchTitle', '快捷切换板载配置')}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 font-semibold shrink-0">
                  {t('mchose.profileHwInstantBadge', '硬件即时生效')}
                </span>
              </div>

              <div className="space-y-1.5">
                {profileSlots.map((slotKey, idx) => {
                  const hwIdx = profileSlotIndices[idx] ?? idx;
                  const isAct = activeProfile === hwIdx;
                  const slotTitle = formatProfileSlotName(profileNames?.[slotKey], idx);
                  return (
                    <div
                      key={slotKey}
                      onClick={() => !isAct && !isWriting && handleSwitchProfile(hwIdx)}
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
                            handleSwitchProfile(hwIdx);
                          }}
                          className="af-press px-2 py-0.5 text-[11px] font-semibold rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] cursor-pointer shrink-0"
                        >
                          {t('mchose.profileSwitchNow', '切换')}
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
                <span>{t('mchose.profileOpenCenterBtn', '进入配置方案管理中心')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </LiquidMenuPortal>
          </div>

          {/* 侧栏底部动作按钮 */}
          {isLg3 ? (
            <div className="sidebar-footer pt-2 space-y-2.5">
              <HairlineDivider inset={false} />
              <GlassEffectContainer spacing={6} className="w-full">
                {isMagnetic && (
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowCalibModal(true)}
                    className="flex-1 min-w-0 !px-2.5 !text-[11.5px]"
                    title={t('app.fullKeyCalibBtn', '全键消磁校准')}
                  >
                    <RotateCcw className="w-3 h-3 shrink-0" />
                    <span className="truncate">{t('app.fullKeyCalibBtn', '全键消磁校准')}</span>
                  </GlassButton>
                )}
                <GlassButton
                  variant={isMagnetic ? 'icon' : 'secondary'}
                  size="sm"
                  onClick={() => setActiveTab('settings')}
                  className={isMagnetic ? undefined : 'flex-1 min-w-0 !px-2.5 !text-[11.5px]'}
                  title={t('nav.settings', '键盘设置')}
                  aria-label={t('nav.settings', '键盘设置')}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  {!isMagnetic && (
                    <span className="truncate">{t('nav.settings', '键盘设置')}</span>
                  )}
                </GlassButton>
              </GlassEffectContainer>
            </div>
          ) : (
            <div className="sidebar-footer flex flex-col gap-2">
              {isMagnetic && (
                <button
                  type="button"
                  className="ghost-button af-press !h-10 text-xs"
                  onClick={() => setShowCalibModal(true)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="truncate">{t('app.fullKeyCalibBtn', '全键消磁校准')}</span>
                </button>
              )}
              <button
                type="button"
                className="ghost-button af-press !h-10 text-xs"
                onClick={() => setActiveTab('settings')}
              >
                <Info className="w-3.5 h-3.5" />
                <span className="truncate">{t('nav.settings', '键盘设置')}</span>
              </button>
            </div>
          )}
        </aside>

        {/* 右侧主内容区：常驻键盘画布 + .af-page-spring-rise 功能面板 */}
        <main className="app-content">
          {showKeyboardStage && (
            <div className="keyboard-section-top flex gap-3 items-stretch flex-1 min-h-0 w-full">
              <section
                data-glass="panel"
                className="panel-keyboard-stage af-lg-panel af-squircle rounded-[var(--radius-card)] flex-1 min-w-0 flex flex-col justify-between p-2.5 relative overflow-hidden"
              >
                {/* 舞台顶栏：型号 + 键数 + 板载槽 + stage.overlay 扩展槽位 + 回读板载 */}
                <div className="flex items-center justify-between gap-2 shrink-0 px-1 mb-0.5 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold truncate text-[var(--text-primary)]">
                      {deviceName}
                    </span>
                    <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
                      {allKeys.length} Keys
                    </Badge>
                    <Badge variant="accent" size="sm" className="font-mono tabular-nums">
                      P{activeDisplayIdx + 1}/{profileSlots.length}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 justify-end">
                    {activeTab === 'keybinds' && sideKeys.some((k) => k.specialControl) && (
                      <Button
                        variant={activeSpecialControl ? 'primary' : 'secondary'}
                        size="sm"
                        data-testid="mchose-open-special-key-btn"
                        onClick={() => {
                          if (activeSpecialControl) {
                            setActiveSpecialControl(null);
                          } else {
                            const firstSpecial = sideKeys.find((k) => k.specialControl) || sideKeys[0];
                            handleOpenSpecialControl(firstSpecial);
                          }
                        }}
                        icon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        {activeSpecialControl
                          ? t('mchose.backToFullKeyboard', '返回全键盘')
                          : t('mchose.specialKeyEntryBtn', '特殊按键')}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={isSyncing}
                      onClick={syncFromHardware}
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                    >
                      {t('mchose.syncFromHardware', '回读板载')}
                    </Button>
                  </div>
                </div>

                {/* 绝对定位悬浮渲染 device.stage.overlay 跨品牌插件槽位（如 GIF 推流态浮标），绝不挤压键盘画布引发闪烁 */}
                {normalizedSlots.stageOverlays.length > 0 && (
                  <div className="absolute top-11 right-3 z-20 flex flex-col items-end gap-2 max-w-[260px] pointer-events-none [&>*]:pointer-events-auto">
                    {normalizedSlots.stageOverlays.map((slotItem) => {
                      const OverlayComp = slotItem.Component;
                      if (!OverlayComp) return null;
                      return (
                        <LocalSlotErrorBoundary
                          key={`${slotItem.extensionId}:${slotItem.slotId}`}
                          slotMeta={slotItem}
                          compact
                        >
                          <OverlayComp
                            deviceKey={deviceKey}
                            deviceSummary={summary}
                            host={slotItem.host || host}
                            capabilityBus={resolvedCapBus}
                            slot={slotItem}
                          />
                        </LocalSlotErrorBoundary>
                      );
                    })}
                  </div>
                )}

                {/* 键盘画布主体（在按键配置下点击特殊物理键则切换至专属配置面板） */}
                <div className="flex-1 min-h-0 w-full flex items-center justify-center af-stage-max-width">
                  {activeTab === 'keybinds' && activeSpecialControl ? (
                    <MchoseSpecialKeyPanel
                      control={activeSpecialControl}
                      activeSlotId={activeSpecialSlotId}
                      onSelectSlot={handleSelectSpecialSlot}
                      slotLabels={keybindLabels}
                      applyToAllProfiles={applySpecialToAllProfiles}
                      onToggleApplyToAllProfiles={setApplySpecialToAllProfiles}
                      isBusy={isWriting || isSyncing}
                      onResetAllSlots={handleResetSpecialControl}
                      onExit={() => setActiveSpecialControl(null)}
                    />
                  ) : (
                    <MchoseKeyboardCanvas
                      layout={visualLayout}
                      activeTab={activeTab}
                      triggerSubTab={triggerSubTab}
                      paramPreviewMode={paramPreviewMode}
                      isMagnetic={isMagnetic}
                      selectedIndices={selectedIndices}
                      onToggleKey={handleToggleKey}
                      onSelectSingleKey={handleSelectSingleKey}
                      onSetSelectedIndices={setSelectedIndices}
                      onOpenSpecialControl={handleOpenSpecialControl}
                      onHoverKey={setHoveredKeyTooltip}
                      keyPerfMap={keyPerfMap}
                      switchMap={switchByTypeMap}
                      keybindLabels={keybindLabels}
                      remappedKeys={layerRemappedFlagsMap[activeLayer] || {}}
                      advancedBadgeMap={advancedBadgeMap}
                      liveTravelMap={liveTravelMap}
                      lightingState={mainLight}
                      sideLightingState={sideLight}
                      side2LightingState={sideLight2}
                      perKeyColors={activeTab === 'lighting' && lightingSubTab !== 'onboard' && gifPreviewColors ? gifPreviewColors : perKeyColors}
                      isRealtimePreview={activeTab === 'lighting' && lightingSubTab !== 'onboard' && Boolean(gifPreviewColors)}
                      activeLightZone={activeLightZone}
                      spaceMultiLedMode={spaceMultiLedMode}
                      onPaintKey={(ledIdx, commit) => handlePaintMainLeds(ledIdx, null, commit)}
                      onEraseKey={(ledIdx, commit) => handleEraseMainLeds(ledIdx, commit)}
                      onPaintSideLed={(ledIdx, commit) => handlePaintSideLeds(ledIdx, null, commit)}
                      onEraseSideLed={(ledIdx, commit) => handleEraseSideLeds(ledIdx, commit)}
                      onPaintSide2Led={(ledIdx, commit) => handlePaintSide2Leds(ledIdx, null, commit)}
                      onEraseSide2Led={(ledIdx, commit) => handleEraseSide2Leds(ledIdx, commit)}
                      hasSideSaber={showSideLedStripOnCanvas}
                      extraKeys={sideKeys}
                      spaceLedIndices={modelSpaceLedIndices}
                      sideLedLeftIndices={layoutMeta.sideLedLeftIndices}
                      sideLedRightIndices={layoutMeta.sideLedRightIndices}
                      sideLedBottomIndices={layoutMeta.sideLedBottomIndices}
                      sideLedTopIndices={layoutMeta.sideLedTopIndices}
                      side2LedLeftIndices={layoutMeta.side2LedLeftIndices}
                      side2LedRightIndices={layoutMeta.side2LedRightIndices}
                      sideLightCustomEffectId={sideLightCustomEffectId}
                      side2LightCustomEffectId={side2LightCustomEffectId}
                      side2LightFollowEffectId={side2LightFollowEffectId}
                    />
                  )}
                </div>

                {/* 舞台底栏：居中预览切换 + 状态图例 / 实时灯效态 */}
                <div className="relative flex items-center justify-between gap-2 shrink-0 pt-0.5 px-1 min-h-[26px]">
                  {activeTab === 'trigger' ? (
                    <>
                      <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[210px] hidden xl:inline">
                        {triggerSubTab === 'switch'
                          ? ''
                          : t('mchose.hoverKeyGuideTip', '悬停任意键帽可查看单键完整硬件参数')}
                      </span>
                      <div className="flex items-center justify-center flex-1 xl:flex-none xl:absolute xl:left-1/2 xl:-translate-x-1/2 gap-2">
                        {triggerSubTab !== 'switch' ? (
                          <>
                            <span className="text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                              {t('trigger.previewDisplay', '预览显示:')}
                            </span>
                            <SegmentedPill
                              size="sm"
                              ariaLabel={t('trigger.previewDisplay', '预览显示')}
                              value={paramPreviewMode}
                              onChange={(val) => setParamPreviewMode(val)}
                              options={[
                                {
                                  value: 'ap',
                                  label: t('trigger.previewAp', '触发行程'),
                                  buttonProps: { 'data-preview-mode': 'ap' },
                                },
                                {
                                  value: 'rt',
                                  label: t('trigger.previewRt', '快速触发(RT)'),
                                  buttonProps: { 'data-preview-mode': 'rt' },
                                },
                                {
                                  value: 'deadzone',
                                  label: t('trigger.previewDeadzone', '死区'),
                                  buttonProps: { 'data-preview-mode': 'deadzone' },
                                },
                              ]}
                            />
                          </>
                        ) : (
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            {t(
                              'mchose.switchStageHint',
                              '当前展示各键磁轴配置，选中上方键帽后点击下方轴体卡片即可分配'
                            )}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-[11px] text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--accent-soft)] border border-[var(--accent-color)] shrink-0" />
                          <span>{t('common.selectedEdit', '选中编辑')}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2.5 h-2.5 rounded-[3px] bg-[var(--surface-card)] border border-[var(--border-hairline)] shrink-0" />
                          <span>{t('common.defaultKey', '默认键位')}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          <span>{t('mchose.legendContinuousRt', '连续RT')}</span>
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex items-center justify-center gap-2">
                      {activeTab === 'lighting' &&
                        (() => {
                          const isSideZone = activeLightZone === 'side';
                          const isSide2Zone = activeLightZone === 'side2';
                          const zoneState = isSide2Zone
                            ? sideLight2
                            : isSideZone
                              ? sideLight
                              : mainLight;
                          const effList = isSide2Zone
                            ? lightingCatalog.side2
                            : isSideZone
                              ? lightingCatalog.side
                              : lightingCatalog.main;
                          const effId = Number(zoneState?.effect ?? (isSideZone || isSide2Zone ? 0 : 1));
                          const isOff =
                            zoneState?.enabled === false ||
                            effId === 255 ||
                            Number(zoneState?.brightness ?? 100) === 0;
                          const effObj = effList.find((e) => e.id === effId);
                          const effName = isOff
                            ? t('mchose.lightStatusOff', '已关闭')
                            : effObj?.name || `#${effId}`;
                          const briPct = Math.round(Number(zoneState?.brightness ?? 100));
                          const spdPct =
                            zoneState?.speedPercent != null
                              ? Math.round(Number(zoneState.speedPercent))
                              : Math.round((Number(zoneState?.speed ?? 2) / 4) * 100);
                          const isCustomMode =
                            !isOff &&
                            ((isSide2Zone &&
                              ((side2LightCustomEffectId >= 0 && effId === side2LightCustomEffectId) ||
                                (side2LightFollowEffectId >= 0 &&
                                  effId === side2LightFollowEffectId &&
                                  modelSide2LedIndices.length > 0))) ||
                              (isSideZone && effId === sideLightCustomEffectId) ||
                              (!isSideZone && !isSide2Zone && (effId === 0 || effId === 65)));

                          return (
                            <div className="flex items-center justify-center gap-2 flex-wrap">
                              <span className="text-[11px] font-semibold text-[var(--text-primary)] px-3 py-0.5 rounded-full bg-[var(--surface-elevated)]/90 border border-[var(--border-hairline)] tabular-nums">
                                {isSide2Zone
                                  ? `当前${layoutMeta.side2LightLabel || '顶部灯'}灯效`
                                  : isSideZone
                                    ? `当前${layoutMeta.sideLightLabel || '环绕灯'}灯效`
                                    : t('mchose.lightingHwStatusMain', '当前硬件灯效')}
                                : {effName}
                                {!isOff && ` · ${t('lighting.brightness', '亮度')} ${briPct}%`}
                                {!isOff &&
                                  !isSideZone &&
                                  !isSide2Zone &&
                                  !isCustomMode &&
                                  ` · ${t('lighting.speed', '速度')} ${spdPct}%`}
                              </span>
                              <span className="text-[11px] font-medium text-[var(--text-secondary)] px-2.5 py-0.5 rounded-full bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
                                {isCustomMode
                                  ? isSide2Zone && side2LightCustomEffectId < 0
                                    ? '跟随主背光模式下支持直接点击/拖拽顶部左右灯珠独立涂色（背光切至自定义单键时同步硬件）'
                                    : t(
                                        'mchose.lightingStagePaintHint',
                                        '左键点击或拖拽实时涂色，右键擦除 · 支持右侧全选/反选/WASD 选中后直接调色批量改灯'
                                      )
                                  : isSide2Zone
                                    ? '当前为顶部灯预设灯效（已锁定单珠涂色） · 切至「跟随主背光」后可涂色'
                                    : isSideZone
                                      ? t(
                                          'mchose.lightingSidePresetLockedHint',
                                          '当前为环绕灯预设灯效（已锁定单珠涂色） · 切至「自定义单珠」后可涂色'
                                        )
                                      : t(
                                          'mchose.lightingHwDirectHint',
                                          '当前为硬件预设灯效（已锁定单键改灯） · 切至「自定义单键」后可涂色与选区改灯'
                                        )}
                              </span>
                            </div>
                          );
                        })()}
                      {activeTab === 'keybinds' && (
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {t('mchose.keybindsStageHint', '点击上方键帽选择待改按键，再在下方选择目标键值')}
                        </span>
                      )}
                      {activeTab === 'advanced' && (
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {t('mchose.advBoundList', '已生效高级按键')}: {advancedBindings.length} / 40
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* 右侧 w-32 快捷控制栏 */}
              <aside
                data-glass="panel"
                className="af-lg-panel af-squircle rounded-[var(--radius-card)] w-32 shrink-0 p-2.5 flex flex-col justify-between gap-2"
              >
                {activeTab === 'keybinds' ? (
                  <div className="flex flex-col gap-1.5 flex-1 justify-center">
                    {LAYER_SHORTCUTS.map((layer) => {
                      const isAct = activeLayer === layer.id;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => handleChangeLayer(layer.id)}
                          className={`af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border transition-colors cursor-pointer truncate ${
                            isAct
                              ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-[var(--accent-text)]'
                              : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {t(layer.labelKey)}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={isWriting || primarySelectedIndex === null}
                      onClick={() => handleResetKey(primarySelectedIndex)}
                      className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-rose-500/40 hover:text-rose-500 text-[var(--text-secondary)] transition-colors cursor-pointer disabled:opacity-45"
                    >
                      {t('common.restoreDefault', '恢复默认')}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 flex-1 justify-center">
                    <button
                      type="button"
                      onClick={() => setSelectedIndices(allIndices)}
                      className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t('common.selectAll', '全选按键')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sel = new Set(selectedIndices);
                        setSelectedIndices(allIndices.filter((idx) => !sel.has(idx)));
                      }}
                      className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FlipHorizontal className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t('common.invertSelect', '反选按键')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIndices(wasdIndices)}
                      className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t('common.selectWASD', 'WASD 急停')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIndices([])}
                      className="af-press w-full py-2 px-2 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-rose-500/40 hover:text-rose-500 text-[var(--text-secondary)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t('common.clearSelect', '取消选中')}</span>
                    </button>
                    {activeTab === 'advanced' && advancedBindings.length > 0 && (
                      <button
                        type="button"
                        disabled={isWriting}
                        onClick={handleClearAllBindings}
                        className="af-press w-full py-1.5 px-2 text-[11px] font-semibold rounded-[var(--radius-control)] border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{t('mchose.advClearAll', '清空全部')}</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="pt-1.5 border-t border-[var(--border-hairline)] text-center">
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {t('mchose.selectedKeysLabel', '已选按键')}
                  </div>
                  <div className="text-xs font-mono font-bold text-[var(--accent-color)] tabular-nums">
                    {selectedIndices.length} / {allKeys.length}
                  </div>
                </div>
              </aside>
            </div>
          )}

          {/* 触发配置顶部 3 子页切换栏 + 当前模式胶囊 */}
          {activeTab === 'trigger' && (
            <div className="flex items-center justify-between gap-2 shrink-0 px-0.5">
              <SegmentedPill
                size="sm"
                ariaLabel={t('nav.trigger', '触发配置')}
                value={triggerSubTab}
                onChange={(val) => {
                  setTriggerSubTab(val);
                  if (val === 'deadzone') setParamPreviewMode('deadzone');
                  else if (val === 'trigger' && paramPreviewMode === 'deadzone') {
                    setParamPreviewMode('ap');
                  }
                }}
                options={[
                  { value: 'trigger', label: t('trigger.subTabTrigger', '触发配置') },
                  { value: 'deadzone', label: t('trigger.subTabDeadzone', '死区配置') },
                  { value: 'switch', label: t('trigger.subTabSwitch', '轴体设置') },
                ]}
              />

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)] font-medium">
                  {t('trigger.currentMode', '当前模式:')}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 font-semibold text-xs">
                  {currentModeCapsule}
                </span>
              </div>
            </div>
          )}

          {/* 下半区：各功能页面主面板（统一切页上浮淡入 .af-page-spring-rise） */}
          <div
            key={pageTransitionKey}
            className="af-page-spring-rise flex-1 min-h-0 flex flex-col"
          >
            {activeInjectedTab && activeInjectedTab.Component ? (
              <LocalSlotErrorBoundary slotMeta={activeInjectedTab}>
                <activeInjectedTab.Component
                  deviceKey={deviceKey}
                  deviceSummary={summary}
                  host={activeInjectedTab.host || host}
                  capabilityBus={resolvedCapBus}
                  slot={activeInjectedTab}
                />
              </LocalSlotErrorBoundary>
            ) : (
              <>
                {activeTab === 'trigger' && triggerSubTab === 'trigger' && (
                  <MchoseTriggerTab
                    selectedIndices={selectedIndices}
                    currentPerf={currentPerf}
                    switchCatalog={effectiveSwitches}
                    berserkMode={berserkMode}
                    rtSeparate={rtSeparate}
                    liveTravelEnabled={liveTravelEnabled}
                    liveTravelValue={maxLiveTravel}
                    liveTravelMeta={liveTravelMeta}
                    isBusy={isWriting || isSyncing}
                    onSetPreviewMode={setParamPreviewMode}
                    onOpenSubTab={(sub) => {
                      setTriggerSubTab(sub);
                      if (sub === 'deadzone') setParamPreviewMode('deadzone');
                    }}
                    onOpenCalibrationModal={() => setShowCalibModal(true)}
                    onApplyPerfPatch={handleApplyPerfPatch}
                    onToggleBerserkMode={handleToggleBerserkMode}
                    onToggleRtSeparate={handleToggleRtSeparate}
                    onToggleLiveTravel={handleToggleLiveTravel}
                  />
                )}

                {activeTab === 'trigger' && triggerSubTab === 'deadzone' && (
                  <MchoseDeadzoneTab
                    selectedIndices={selectedIndices}
                    topDeadzone={currentPerf?.topDeadzoneMm ?? 0.1}
                    bottomDeadzone={currentPerf?.bottomDeadzoneMm ?? 0.1}
                    isBusy={isWriting || isSyncing}
                    onApplyDeadzone={(patch, opts) => {
                      setParamPreviewMode('deadzone');
                      handleApplyPerfPatch(patch, opts);
                    }}
                    onBackTrigger={() => {
                      setTriggerSubTab('trigger');
                      setParamPreviewMode('ap');
                    }}
                  />
                )}

                {activeTab === 'trigger' && triggerSubTab === 'switch' && (
                  <MchoseSwitchTab
                    modelKey={modelKey}
                    selectedIndices={selectedIndices}
                    currentSwitchType={currentPerf?.switchType ?? 0}
                    isBusy={isWriting || isSyncing}
                    onSelectSwitch={handleSelectSwitch}
                  />
                )}

                {activeTab === 'lighting' && (
                  <MchoseLightingTab
                    activeZone={activeLightZone}
                    onChangeZone={setActiveLightZone}
                    mainState={mainLight}
                    sideState={sideLight}
                    side2State={sideLight2}
                    catalog={lightingCatalog}
                    hasSideSaber={hasSideSaber}
                    hasSide2Light={hasSide2Light}
                    isGt75SideSaber={modelKey === 'gt75'}
                    sideLightLabel={layoutMeta.sideLightLabel}
                    sideLightCount={modelSideLedIndices.length}
                    sideLightCustomEffectId={sideLightCustomEffectId}
                    side2LightLabel={layoutMeta.side2LightLabel}
                    side2LightCount={modelSide2LedIndices.length}
                    side2LightCustomEffectId={side2LightCustomEffectId}
                    side2LightFollowEffectId={side2LightFollowEffectId}
                    spaceLedCount={modelSpaceLedIndices.length}
                    supportsSpaceMultiLed={supportsSpaceMultiLed}
                    brushColor={brushColor}
                    onChangeBrushColor={setBrushColor}
                    spaceMultiLedMode={spaceMultiLedMode}
                    onPaintAllZone={handlePaintAllZone}
                    onClearPerKeyColors={handleClearPerKeyColors}
                    selectedIndices={selectedIndices}
                    onPaintSelectedKeys={handlePaintSelectedKeys}
                    isBusy={isWriting || isSyncing}
                    onUpdateLighting={handleUpdateLighting}
                    lightingSubTabs={injectedLightingSubTabs}
                    activeLightingSubTab={lightingSubTab}
                    onChangeLightingSubTab={setLightingSubTab}
                    renderLightingSubTab={(sub) => {
                      const SubComp = sub?.Component;
                      if (!SubComp) return null;
                      return (
                        <LocalSlotErrorBoundary slotMeta={sub}>
                          <SubComp
                            deviceKey={deviceKey}
                            deviceSummary={summary}
                            host={sub.host || host}
                            capabilityBus={resolvedCapBus}
                            slot={sub}
                            physicalLayout={visualLayout}
                            matrixData={allKeys}
                            spaceLedIndices={modelSpaceLedIndices}
                            spaceLedCount={modelSpaceLedIndices.length}
                            onFramePreview={handleGifFramePreview}
                          />
                        </LocalSlotErrorBoundary>
                      );
                    }}
                  />
                )}

                {activeTab === 'keybinds' && (
                  <MchoseKeybindsTab
                    selectedKeyIndex={keybindTargetIndex}
                    selectedKeyLabel={keybindTargetLabel}
                    currentMappedLabel={keybindCurrentMappedLabel}
                    isSpecialControlMode={Boolean(activeSpecialControl)}
                    macros={macros}
                    macroLibrary={macroLibrary}
                    isBusy={isWriting || isSyncing}
                    onAssignKeycode={handleAssignKeycode}
                    onAssignMacroToKey={handleAssignMacroToKey}
                    onOpenMacroManager={handleOpenMacroManager}
                    onResetKey={handleResetKey}
                  />
                )}

                {activeTab === 'advanced' && (
                  <MchoseAdvancedTab
                    bindings={advancedBindings}
                    supportedTypes={supportedAdvancedTypes}
                    selectedKeyIndex={primarySelectedIndex}
                    selectedKeyLabel={primarySelectedKey?.label || ''}
                    allKeys={allKeys}
                    isBusy={isWriting || isSyncing}
                    onSelectCanvasKey={handleSelectSingleKey}
                    onAddOrUpdateBinding={handleAddOrUpdateBinding}
                    onDeleteBinding={handleDeleteBinding}
                    onClearAllBindings={handleClearAllBindings}
                  />
                )}

                {activeTab === 'macros' && (
                  <MchoseMacroTab
                    macros={macros}
                    macroLibrary={macroLibrary}
                    selectedMacroId={selectedMacroId}
                    isSyncing={isSyncingMacros}
                    isBusy={isWriting}
                    onSelectMacro={setSelectedMacroId}
                    onCreateMacro={handleCreateLibraryMacro}
                    onRenameMacro={handleRenameLibraryMacro}
                    onDuplicateMacro={handleDuplicateLibraryMacro}
                    onDeleteMacro={handleDeleteLibraryMacro}
                    onSaveMacro={handleSaveLibraryMacro}
                    onRefreshMacros={handleRefreshMacros}
                    onGoToKeybinds={() => setActiveTab('keybinds')}
                  />
                )}

                {activeTab === 'profiles' && (
                  <MchoseProfileManagerTab
                    modelId={modelKey}
                    deviceName={deviceName}
                    profileSlots={profileSlots}
                    profileSlotIndices={profileSlotIndices}
                    profileNames={profileNames}
                    activeProfile={activeProfile}
                    pollingRate={pollingRate}
                    berserkMode={berserkMode}
                    perfFlags={perfFlags}
                    keyPerfMap={keyPerfMap}
                    mainLight={mainLight}
                    sideLight={sideLight}
                    sideLight2={sideLight2}
                    perKeyColors={perKeyColors}
                    advancedBindings={advancedBindings}
                    isBusy={isWriting || isSyncing}
                    onSwitchProfile={handleSwitchProfile}
                    onRenameProfile={handleRenameProfile}
                    onImportSnapshot={handleImportProfileSnapshot}
                    onReadSlotSnapshot={handleReadSlotSnapshot}
                  />
                )}

                {activeTab === 'performance' && (
                  <MchosePerformanceTab
                    deviceName={deviceName}
                    pollingRate={pollingRate}
                    perfFlags={perfFlags}
                    capabilities={capabilities}
                    deviceInfo={deviceInfo}
                    isBusy={isWriting || isSyncing}
                    onSetPollingRate={handleSetPollingRate}
                    onSetPerfFlag={handleSetPerfFlag}
                  />
                )}

                {activeTab === 'settings' && (
                  <MchoseSettingsTab
                    deviceInfo={deviceInfo}
                    session={session}
                    capabilities={capabilities}
                    batteryStatus={batteryStatus}
                    activeProfile={activeProfile}
                    keyCount={allKeys.length}
                    profileCount={profileSlots.length}
                    hasSideSaber={hasSideSaber}
                    isBusy={isWriting || isSyncing}
                    onFactoryReset={handleFactoryReset}
                  />
                )}
              </>
            )}
          </div>
        </main>

        {/* 全键消磁与霍尔行程校准弹窗 */}
        {isMagnetic && (
          <MchoseCalibrationModal
            open={showCalibModal}
            onClose={() => setShowCalibModal(false)}
            layout={visualLayout}
            adapter={calibrationAdapter}
            isMock={isMock}
            keyPerfMap={keyPerfMap}
            switchMap={switchByTypeMap}
            isCalibrating={isCalibrating}
            liveTravelMap={liveTravelMap}
            isBusy={isWriting}
            onStartCalibration={() => {
              handleStartCalibration();
            }}
            onRestartCalibration={() => {
              handleRestartCalibration();
            }}
            onFinishCalibration={handleFinishCalibration}
            onEmergencyExit={handleEmergencyExitCalibration}
          />
        )}

        {/* 单键悬停参数悬浮卡片（纯 fixed 定位，严禁引入 react-dom createPortal） */}
        {hoveredKeyTooltip &&
          hoveredKeyTooltip.rect &&
          (activeTab === 'trigger' || activeTab === 'keybinds') &&
          (() => {
            const { keyObj, perf, remapped, advBadge, isRtEnabled, isContinuousRt, keySw, rect } =
              hoveredKeyTooltip;
            const tooltipWidth = 292;
            const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
            const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
            let tooltipX = rect.left + rect.width / 2;
            tooltipX = Math.max(
              tooltipWidth / 2 + 16,
              Math.min(vw - tooltipWidth / 2 - 16, tooltipX)
            );
            const placeAbove = rect.top > 330 || rect.bottom + 280 > vh;
            const tooltipY = placeAbove ? rect.top - 10 : rect.bottom + 10;

            const apVal = Number(perf?.actuationMm ?? perf?.actuationPoint ?? 1.5);
            const rtPressVal = Number(perf?.rtPressMm ?? perf?.rtPress ?? 0.1);
            const rtReleaseVal = Number(perf?.rtReleaseMm ?? perf?.rtRelease ?? rtPressVal);
            const topDzVal = Number(perf?.topDeadzoneMm ?? perf?.topDeadzone ?? 0.1);
            const botDzVal = Number(perf?.bottomDeadzoneMm ?? perf?.bottomDeadzone ?? 0.1);
            const apDisplay =
              Math.round(apVal * 1000) % 10 !== 0 ? apVal.toFixed(3) : apVal.toFixed(2);
            const switchName = keySw?.name || t('mchose.defaultSwitchName', '默认选项');
            const switchColor = keySw?.color || '#2563EB';
            const hwDebounceOn = Number(perfFlags?.debounceLevel || 0) > 0;
            const isRemapped = Boolean(remapped && remapped !== keyObj.label);
            const layerLabelMap = {
              win_default: t('mchose.layerWinDefault', 'Win 默认'),
              win_fn: t('mchose.layerWinFn', 'Win Fn'),
              mac_default: t('mchose.layerMacDefault', 'Mac 默认'),
              mac_fn: t('mchose.layerMacFn', 'Mac Fn'),
            };
            const connLabel =
              resolvedConnMode === 'wired'
                ? t('mouse.modeWired', 'USB 有线')
                : resolvedConnMode === 'bluetooth'
                  ? t('mchose.modeBluetooth', '蓝牙无线')
                  : t('mouse.mode24g', '2.4G 无线');

            return (
              <div
                data-testid="mchose-key-hover-tooltip"
                data-keyboard-arch={isMagnetic ? 'magnetic' : 'mechanical'}
                style={{
                  position: 'fixed',
                  left: `${tooltipX}px`,
                  top: `${tooltipY}px`,
                  transform: placeAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
                  zIndex: 99999,
                  pointerEvents: 'none',
                  backgroundColor: 'color-mix(in srgb, var(--surface-card) 94%, transparent)',
                  WebkitBackdropFilter: 'blur(20px) saturate(180%)',
                  backdropFilter: 'blur(20px) saturate(180%)',
                  boxShadow:
                    '0 16px 40px -8px rgba(15, 23, 42, 0.24), 0 2px 10px -2px rgba(15, 23, 42, 0.10)',
                }}
                className="w-[292px] rounded-[20px] p-3.5 border border-[var(--border-hairline)] text-xs select-none text-[var(--text-primary)]"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--border-hairline)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="min-w-7 h-7 px-1.5 rounded-[10px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center font-mono font-bold text-xs text-[var(--text-primary)] shrink-0">
                      {keyObj.label}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-[13.5px] leading-tight text-[var(--text-primary)] truncate">
                        {t('mchose.hoverKeyPrefix', '按键')} {keyObj.label}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] font-mono leading-none mt-0.5 truncate">
                        {keyObj.id}
                      </span>
                    </div>
                  </div>

                  {isMagnetic && activeTab === 'trigger' ? (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                        isContinuousRt
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : isRtEnabled
                            ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
                            : 'bg-zinc-500/10 text-zinc-500 dark:text-zinc-400 border-zinc-500/20'
                      }`}
                    >
                      {isContinuousRt
                        ? t('mchose.hoverPillContinuousRt', '连续 RT')
                        : isRtEnabled
                          ? t('mchose.hoverPillRtOn', 'RT 开启')
                          : t('mchose.hoverPillRtOff', 'RT 关闭')}
                    </span>
                  ) : !isMagnetic ? (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                        advBadge
                          ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30'
                          : isRemapped
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/25'
                            : 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border-zinc-500/20'
                      }`}
                    >
                      {advBadge
                        ? advBadge
                        : isRemapped
                          ? t('mchose.keyRemappedBadge', '已改键')
                          : t('mchose.hoverMechKeyBadge', '机械轴键位')}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 shrink-0">
                      {isRemapped
                        ? t('mchose.keyRemappedBadge', '已改键')
                        : t('mchose.hoverKeyDefaultBadge', '出厂默认')}
                    </span>
                  )}
                </div>

                {isMagnetic && activeTab === 'trigger' ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowSwitch', '当前轴体')}
                      </span>
                      <span className="font-bold text-[var(--text-primary)] truncate max-w-[170px] flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: switchColor }}
                        />
                        <span className="truncate">{switchName}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowAp', '触发行程 (AP)')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[var(--info-color,#2563EB)]">
                        {apDisplay} mm
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowRt', '快速触发 (RT)')}
                      </span>
                      <span
                        className={`font-semibold ${
                          isContinuousRt
                            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                            : isRtEnabled
                              ? 'text-[var(--text-primary)] font-bold'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {isContinuousRt
                          ? t('mchose.hoverRtContinuousLabel', '连续快速触发')
                          : isRtEnabled
                            ? t('mchose.hoverRtEnabledLabel', '已开启')
                            : t('mchose.hoverRtDisabledLabel', '未开启')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowRtPress', 'RT 按压灵敏度')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
                        {(isRtEnabled ? rtPressVal : 0).toFixed(3)} mm
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowRtRelease', 'RT 抬起灵敏度')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {(isRtEnabled ? rtReleaseVal : 0).toFixed(3)} mm
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowDeadzone', '死区设置 (顶/底)')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[var(--text-primary)]">
                        {t('mchose.hoverDzTopPrefix', '顶')}{' '}
                        <span className="text-rose-500">{topDzVal.toFixed(3)}</span>
                        {' / '}
                        {t('mchose.hoverDzBotPrefix', '底')}{' '}
                        <span className="text-amber-500">{botDzVal.toFixed(3)}</span> mm
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowDebounce', '硬件防抖')}
                      </span>
                      <span
                        className={`font-semibold ${
                          hwDebounceOn
                            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {hwDebounceOn
                          ? t('mchose.hoverDebounceOn', '已开启')
                          : t('mchose.hoverDebounceOff', '关闭')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs pt-1.5 mt-0.5 border-t border-[var(--border-hairline)]">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowPollingPrecision', '回报率 / 精度')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-rose-500">
                        {pollingRate}Hz ·{' '}
                        {berserkMode
                          ? t('mchose.hoverPrecisionBerserk', '0.001mm 狂暴精度')
                          : t('mchose.hoverPrecisionStd', '标准精度')}
                      </span>
                    </div>
                  </div>
                ) : !isMagnetic ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowLayer', '当前按键层')}
                      </span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {layerLabelMap[activeLayer] || 'Win 默认'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowMapped', '当前键值映射')}
                      </span>
                      <span className="font-mono font-bold text-[var(--info-color,#2563EB)]">
                        {isRemapped
                          ? remapped
                          : `${t('mchose.hoverDefaultPrefix', '默认')} ${keyObj.label}`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs pt-1.5 mt-0.5 border-t border-[var(--border-hairline)]">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowPollingConn', '回报率 / 连接模式')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-[var(--accent-color)]">
                        {pollingRate}Hz · {connLabel}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowLayer', '当前层级')}
                      </span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {layerLabelMap[activeLayer] || 'Win 默认'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowMapped', '当前映射')}
                      </span>
                      <span className="font-mono font-bold text-[var(--info-color,#2563EB)]">
                        {remapped || keyObj.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">
                        {t('mchose.hoverRowOriginal', '出厂原键')}
                      </span>
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {keyObj.label}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
      </div>
    </DriverWorkspaceShell>
  );
}

export function MchoseKeyboardWorkspace(props) {
  return (
    <MchoseHostBridgeProvider host={props?.host || null}>
      <MchoseKeyboardWorkspaceInner {...props} />
    </MchoseHostBridgeProvider>
  );
}

export default MchoseKeyboardWorkspace;
