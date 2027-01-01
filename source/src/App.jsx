import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import {
  initAiLightingBridge,
  getAiMcpStatus,
  subscribeAiMcpStatus,
} from './services/aiLightingBridge.js';
import {
  AI_GIF_KEYFRAME_RECIPES,
  buildGifKeyframeAiPrompt,
  validateAndCompileGifKeyframeRecipe,
} from './services/aiLightingRecipe.js';
import { flushSync } from 'react-dom';
import { 
  Zap, 
  Lightbulb, 
  Keyboard, 
  Gamepad2, 
  Sliders, 
  RotateCcw, 
  CheckCircle2, 
  Wifi, 
  BatteryMedium, 
  Crosshair, 
  Flame, 
  CloudDownload,
  Minus,
  Square,
  X,
  Sparkles,
  ChevronDown,
  Settings2,
  Cable,
  Moon,
  Sun,
  ChevronRight,
  Cpu,
  Copy,
  Check,
  HelpCircle,
  FolderArchive,
  Layers,
  Send,
  ArrowRight,
  Users,
  DownloadCloud,
  Info,
  Activity,
  AlertTriangle,
  ShieldCheck,
  Shirt,
  Mouse,
  AppWindow
} from 'lucide-react';
import { 
  resolveLayoutForProfile, 
  getLayoutByKey, 
  SUPPORTED_KEYBOARD_LAYOUTS, 
  getKeyCountForLayout, 
  getLayoutDisplayName,
  getLayoutBounds,
  LAYOUT_66,
  LAYOUT_66_STD,
  withSpaceMode,
  buildSplitSpaceLayout,
  detectSplitSpaceSegments,
  extractSplitSpaceCols,
  shouldAutoHealStaleLayoutOverride
} from './constants/keyboardLayouts';
import { keyboardService, isValidSparkLinkSN } from './services/keyboardService';
import { axisService, PRIMARY_AXES, getDefaultAxisForProfile, getAxisThemeColor, colorWithAlpha } from './services/axisService';
import { profileService } from './services/profileService';
import { macroService } from './services/macroService';

if (typeof window !== 'undefined') {
  window.keyboardService = keyboardService;
  window.axisService = axisService;
}
import LightingTab from './components/LightingTab';
import KeybindsTab from './components/KeybindsTab';
import AdvancedTab from './components/AdvancedTab';
import { retryImport, isChunkLoadError } from './utils/lazyRetry.js';
const RgbSyncWorkspace = React.lazy(() => retryImport(() => import('./components/RgbSyncWorkspace.jsx')));
import { rgbSyncEngine } from './services/rgbSyncEngine.js';
import { trayBatteryService } from './services/trayBatteryService.js';
import { disconnectOpenRgb } from './services/openrgbBridge.js';
import MacroTab from './components/MacroTab';
import PerformanceTab from './components/PerformanceTab';
import SwitchSettingTab from './components/SwitchSettingTab';
import { resolveRtStabilityPreset } from './utils/rtStability';
import {
  loadRtPrecision,
  saveRtPrecision,
  resolvePrecisionOnKeySelect,
  isUltraPrecisionTier,
  hasUltraPrecisionPerformance,
  shouldAutoEnableFuryMode,
} from './utils/rtPrecisionPolicy';
import DeadzoneSettingTab from './components/DeadzoneSettingTab';
import SpaceLayoutTab from './components/SpaceLayoutTab';
import SettingsTab from './components/SettingsTab';
import ProfileManagerTab from './components/ProfileManagerTab';
import CalibrationModal from './components/CalibrationModal';
import VerticalTravelSlider from './components/VerticalTravelSlider';
import InlineNumberBadge from './components/InlineNumberBadge';
import DeviceHomeView from './components/DeviceHomeView';
import DeviceEnterTransition from './components/DeviceEnterTransition';
import LiquidMenuPortal from './components/LiquidMenuPortal.jsx';
import GlobalSettingsModal from './components/GlobalSettingsModal';
import HardwareParamsModal from './components/HardwareParamsModal';
import AddDeviceModal from './components/AddDeviceModal';
import DevLabModal from './components/DevLabModal';
import Usb3DriverPromptModal from './components/Usb3DriverPromptModal';
import DisclaimerModal from './components/DisclaimerModal';
import AstraFluxLogo from './components/AstraFluxLogo';
import WallpaperLayer from './components/WallpaperLayer';
import LiquidGlassDefs from './components/LiquidGlassDefs';
import LiquidGlassWebglOverlay from './components/LiquidGlassWebglOverlay';
import AppearanceHubModal from './components/AppearanceHubModal';
import AutoSwitchModal from './components/AutoSwitchModal';
import CapabilityBridgeWorkspace from './components/CapabilityBridgeWorkspace';
import {
  ALL_DEVICES_SCOPE,
  autoSwitchService,
  DEFAULT_AUTO_SWITCH_CONFIG,
  dispatchMultiDeviceAutoSwitch,
  getRuleTargetDeviceKey,
  hasDevicePersistedRecords,
  inferAutoSwitchDeviceCategory,
  normalizeAutoSwitchConfig,
  resolveAutoSwitchTarget,
  resolveUniqueSnSiblingKey,
} from './services/autoSwitchService';
import { gameGuardService } from './services/gameGuardService.js';
import ErrorBoundary from './components/ErrorBoundary';
import { useLiquidPill, usePageTransitionEngine, ModalOriginProvider } from './components/motion';
import { Slider, Switch } from './components/ui';
import { SegmentedPill } from './components/ui/SegmentedPill';
import {
  GlassEffectContainer,
  GlassButton,
  HairlineDivider,
  StatusVersionPill,
  LuminousMicroBadge,
} from './components/ui/LiquidGlass3Primitives.jsx';
import FloatingTooltip from './components/ui/FloatingTooltip.jsx';
import { createSafeHoverGuard } from './utils/safePolygon.js';
import { Home, ExternalLink } from 'lucide-react';
import { useToast } from './components/ToastProvider';
import { useI18n } from './i18n/LanguageContext';
import { useTheme } from './theme/ThemeContext';
import { applyThemeToDom } from './theme/themeEngine';
import { DYNAMIC_WALLPAPER_MAP, SOLID_WALLPAPER_MAP } from './theme/dynamicWallpapers';
import { DEVICE_PROFILES, supportsContinuousRt, CONTINUOUS_RT_MIN_FIRMWARE, getMinActuationPoint, SPARKLINK_HID_FILTERS, isSupportedSparklinkDevice, getDecorateLightingConfig } from './constants/deviceProfiles';
import { findMatchedEcosystemProduct } from './constants/sparklinkEcosystem';
import { customDeviceRegistry } from './services/customDeviceRegistry';
import { updaterService, CNB_RELEASES_PAGE } from './services/updaterService';
import ForceUpdateModal from './components/ForceUpdateModal';
import { HID_KEYCODES, KEYCODE_LABELS, resolveHwKeycodeToItem } from './constants/keycodes';
import { resolveKeyForLayer, LAYER_DEFINITIONS, LAYER_DEFAULT_MAPPINGS } from './constants/layerLayouts';
import { computeStripLedColor, resolveKeyLightingVisual } from './utils/lightingEffects';
import { FALLBACK_APP_VERSION } from './utils/appVersion';
import { normalizeSocdKeyId, buildSocdBindingPayload } from './utils/socdKeycode';
import { validateAxisHardwareParams } from './utils/axisGuard';
import { resolveHardwareDeviceName, resolveHardwareNameOnly } from './utils/deviceName';
import { buildSwitchableDevicesList } from './utils/deviceFilter';
import {
  capabilityBus,
  moduleRegistry,
  deviceHubManager,
  createHostServices,
  exposeHostSharedRuntime,
  loadInstalledExternalExtensions,
  detectRecommendedExtensions,
} from './shell/index.js';
import * as uiKit from './ui-kit/index.js';
import * as lucideIcons from 'lucide-react';
import { registerBuiltinModules, registerOptionalStoreModules } from './modules/index.js';
import {
  OFFICIAL_EXTENSION_REGISTRY,
  OFFICIAL_SOURCE_META,
  createDefaultInstalledState,
  isCapabilityOnlyDeviceModule,
  mergeLocalInstalledIntoRegistry,
} from './constants/extensionRegistrySeed.js';
import {
  resolveInitialSafeMode,
  resolveInitialEmptyShellMode,
  persistEmptyShellMode,
  applyEmptyShellModeToRegistry,
} from './shell/emptyShellState.js';

// 暴露唯一宿主共享依赖供外部 .afext 扩展包复用，防止 React 多实例 Hooks 崩溃
exposeHostSharedRuntime({ React, uiKit, lucideReact: lucideIcons });

// 暴露宿主可选运行时服务供独立打包的功能扩展（如 feat-gif-lighting）按需读取
if (typeof globalThis !== 'undefined') {
  globalThis.__OPENFLUX_HOST_SERVICES__ = {
    rgbSyncEngine,
    moduleRegistry,
    aiLightingRecipe: {
      AI_GIF_KEYFRAME_RECIPES,
      buildGifKeyframeAiPrompt,
      validateAndCompileGifKeyframeRecipe,
    },
    aiLightingBridge: {
      getAiMcpStatus,
      subscribeAiMcpStatus,
    },
  };
}

// 注册 SDK v1 内置扩展模块 + 商店按需激活功能模块
registerBuiltinModules(moduleRegistry);
registerOptionalStoreModules(moduleRegistry);
import {
  LOCK_KEY_DISPLAY_LABELS,
  mergeHubSettingsWithNotifications,
  normalizeNotificationPrefs,
  readStoredHubSettings,
  toggleAutoSwitchNotifyConfig,
  writeStoredHubSettings,
} from './utils/notificationPrefs';

const DEVICE_PAGE_ORDER = [
  'lighting',
  'trigger:trigger',
  'trigger:deadzone',
  'trigger:switch',
  'trigger:spaceLayout',
  'keybinds',
  'advanced',
  'macro',
  'performance',
  'settings',
  'profiles',
];

const formatStrokeVal = (val, fallback = 0.40) => {
  const n = Number(val ?? fallback);
  if (isNaN(n)) return String(fallback);
  return n.toFixed(3).replace(/(\.\d{2})0$/, '$1');
};

export default function App() {
  const { addToast } = useToast();
  const { t, language } = useI18n();
  const currentLang = language || 'zh-CN';

  // 主题引擎与性能/壁纸状态（统一托管至 ThemeContext）
  const {
    colorMode,
    resolvedColorMode,
    setColorMode,
    performanceMode,
    setPerformanceMode,
    wallpaper,
    wallpaperSlots,
    wallpaperPresets,
    customWallpapers,
    activeTheme,
    stylePreset,
    isLiquidGlass3,
    isThemeTransitioning,
  } = useTheme();
  const isDarkTheme = resolvedColorMode === 'dark';
  const resolvedStylePreset = stylePreset || activeTheme?.style?.preset || 'minimal-optics';
  const isLg3 = false;
  const hasWallpaper = Boolean(wallpaper?.objectUrl || wallpaper?.dataUrl || wallpaper?.url);

  // 调试/截图入口：index.html?view=device&tab=lighting&profile=es68 可直接进入指定机型的驱动页
  const qs = (() => { try { return new URLSearchParams(window.location.search); } catch { return new URLSearchParams(''); } })();

  useEffect(() => {
    const qTheme = qs.get('theme');
    if (qTheme === 'dark' || qTheme === 'light') {
      setColorMode(qTheme);
    }
    const qPerf = qs.get('perf');
    if (qPerf === 'concise' || qPerf === 'high') {
      setPerformanceMode(qPerf);
    }
  }, []);

  const toggleTheme = (event) => {
    const nextMode = resolvedColorMode === 'dark' ? 'light' : 'dark';
    const applyDomThemeSync = () => {
      if (typeof document === 'undefined' || !document.documentElement) return;
      const root = document.documentElement;
      root.setAttribute('data-theme', nextMode);
      root.classList.toggle('dark', nextMode === 'dark');
      root.style.colorScheme = nextMode;
      try {
        const nextSlot = wallpaperSlots?.[nextMode] || wallpaper;
        const isSameSlot = Boolean(nextSlot?.id && wallpaper?.id && nextSlot.id === wallpaper.id);
        const solidPreset = nextSlot?.id ? SOLID_WALLPAPER_MAP[nextSlot.id] || null : null;
        const customMatch =
          nextSlot?.id && Array.isArray(customWallpapers)
            ? customWallpapers.find((item) => item?.id === nextSlot.id) || null
            : null;
        const presetMatch =
          nextSlot?.id && Array.isArray(wallpaperPresets)
            ? wallpaperPresets.find((item) => item?.id === nextSlot.id) || null
            : null;
        const resolvedUrl = isSameSlot
          ? wallpaper?.objectUrl || wallpaper?.dataUrl || wallpaper?.url || null
          : presetMatch?.url || customMatch?.url || nextSlot?.objectUrl || nextSlot?.dataUrl || nextSlot?.url || null;
        const resolvedEngine =
          solidPreset?.engine || customMatch?.engine || (isSameSlot ? wallpaper?.engine : nextSlot?.engine) || null;
        const isSolidWp = Boolean(solidPreset || resolvedEngine === 'solid');
        const isDynamicWp = Boolean(
          !isSolidWp &&
            nextSlot?.id &&
            (DYNAMIC_WALLPAPER_MAP[nextSlot.id] || customMatch?.presetData || (isSameSlot && wallpaper?.customPreset))
        );
        const isVideoWp = !isSolidWp && resolvedEngine === 'video';
        const themeEngineWallpaper = isSolidWp
          ? {
              id: nextSlot.id,
              name: nextSlot.name || solidPreset?.name,
              engine: 'solid',
              color: solidPreset?.color || nextSlot.color || nextSlot.bgHex,
              bgHex: solidPreset?.bgHex || nextSlot.bgHex || nextSlot.color,
              blurPx: 0,
              brightnessPct: nextSlot.brightnessPct ?? wallpaper?.brightnessPct ?? 100,
            }
          : isDynamicWp || isVideoWp
          ? {
              ...(isSameSlot ? wallpaper : nextSlot),
              engine: resolvedEngine,
              url:
                customMatch?.posterDataUrl ||
                (isSameSlot ? wallpaper?.posterDataUrl : null) ||
                'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E',
            }
          : {
              ...(isSameSlot ? wallpaper : nextSlot),
              url: resolvedUrl,
              objectUrl: resolvedUrl,
              dataUrl: resolvedUrl,
            };
        applyThemeToDom(activeTheme, {
          resolvedColorMode: nextMode,
          performanceMode,
          wallpaper: themeEngineWallpaper,
          isTransitioning: false,
        });
      } catch {}
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (
      typeof document === 'undefined' ||
      typeof document.startViewTransition !== 'function' ||
      prefersReducedMotion ||
      performanceMode === 'concise'
    ) {
      setColorMode(nextMode);
      applyDomThemeSync();
      return;
    }

    let x = typeof window !== 'undefined' ? window.innerWidth - 48 : 0;
    let y = 24;
    try {
      const rect = event?.currentTarget?.getBoundingClientRect?.();
      if (rect && (rect.width > 0 || rect.height > 0)) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      } else if (
        typeof event?.clientX === 'number' &&
        typeof event?.clientY === 'number' &&
        (event.clientX > 0 || event.clientY > 0)
      ) {
        x = event.clientX;
        y = event.clientY;
      }
    } catch {}

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));

    try {
      document.documentElement?.setAttribute('data-view-transition', 'true');
      const clearViewTransitionFlag = () => {
        try {
          document.documentElement?.removeAttribute('data-view-transition');
        } catch {}
      };
      const transition = document.startViewTransition(() => {
        flushSync(() => {
          setColorMode(nextMode);
        });
        applyDomThemeSync();
      });

      if (transition && transition.ready && typeof transition.ready.then === 'function') {
        transition.ready
          .then(() => {
            try {
              if (typeof document.documentElement?.animate === 'function') {
                const anim = document.documentElement.animate(
                  {
                    clipPath: [
                      `circle(0px at ${x}px ${y}px)`,
                      `circle(${maxRadius}px at ${x}px ${y}px)`,
                    ],
                  },
                  {
                    duration: 460,
                    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    pseudoElement: '::view-transition-new(root)',
                  }
                );
                if (anim && anim.finished && typeof anim.finished.finally === 'function') {
                  anim.finished.finally(clearViewTransitionFlag).catch(() => {});
                }
              }
            } catch {}
          })
          .catch(clearViewTransitionFlag);
      }
      if (transition && transition.finished && typeof transition.finished.finally === 'function') {
        transition.finished.finally(clearViewTransitionFlag).catch(() => {});
      } else {
        setTimeout(clearViewTransitionFlag, 520);
      }
    } catch {
      try {
        document.documentElement?.removeAttribute('data-view-transition');
      } catch {}
      setColorMode(nextMode);
      applyDomThemeSync();
    }
  };

  const [showAppearanceHub, setShowAppearanceHub] = useState(() => qs.get('modal') === 'appearance');
  const [appearanceInitialTab, setAppearanceInitialTab] = useState(() => qs.get('appearanceTab') || 'appearance');
  const [showAutoSwitchModal, setShowAutoSwitchModal] = useState(() => qs.get('modal') === 'autoswitch');
  const [showRgbSyncHub, setShowRgbSyncHub] = useState(false);
  const [rgbSyncRunning, setRgbSyncRunning] = useState(false);
  const [autoSwitchConfig, setAutoSwitchConfig] = useState(() => normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG));
  const [autoSwitchActiveMatch, setAutoSwitchActiveMatch] = useState(null);
  const [isBackgroundDeepSleep, setIsBackgroundDeepSleep] = useState(false);
  const [notificationPrefs, setNotificationPrefs] = useState(() =>
    normalizeNotificationPrefs(readStoredHubSettings(), currentLang)
  );
  const notificationPrefsRef = useRef(notificationPrefs);
  useEffect(() => {
    notificationPrefsRef.current = notificationPrefs;
  }, [notificationPrefs]);

  // 初始化并同步系统通知偏好与当前界面语言到主进程
  useEffect(() => {
    let mounted = true;
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (api?.getAppSettings) {
      api.getAppSettings()
        .then((saved) => {
          if (!mounted || !saved) return;
          const merged = mergeHubSettingsWithNotifications(saved, saved, currentLang);
          setNotificationPrefs(normalizeNotificationPrefs(merged, currentLang));
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (api?.setOverlayTheme) {
      const mode = resolvedColorMode === 'dark' ? 'dark' : 'light';
      const pal = activeTheme?.palette?.[mode] || activeTheme?.palette?.light || {};
      api.setOverlayTheme({
        mode,
        accent: pal.accent || (mode === 'dark' ? '#F4F5F7' : '#1B1C1D'),
        accentText: pal.accentText || (mode === 'dark' ? '#111318' : '#FFFFFF'),
        stylePreset: activeTheme?.style?.preset || 'minimal-optics',
        radiusScale: activeTheme?.style?.radiusScale || 'apple',
        performanceMode: performanceMode === 'concise' ? 'concise' : 'high',
      });
    }
  }, [resolvedColorMode, activeTheme, performanceMode]);

  useEffect(() => {
    setNotificationPrefs((prev) => {
      const next = normalizeNotificationPrefs({ ...prev, notifyLanguage: currentLang }, currentLang);
      const stored = readStoredHubSettings() || {};
      const merged = {
        ...mergeHubSettingsWithNotifications(stored, next, currentLang),
        notifyTheme: resolvedColorMode === 'dark' ? 'dark' : 'light',
      };
      writeStoredHubSettings(merged);
      const api = typeof window !== 'undefined' ? window.electronAPI : null;
      if (api?.syncAppSettings) {
        api.syncAppSettings(merged).catch(() => {});
      }
      return next;
    });
  }, [currentLang, resolvedColorMode]);

  // 非 Electron 浏览器预览降级环境下的按键切换轻量 Toast 提示（Electron 端由主进程直发桌面系统通知，避免重复双弹窗）
  useEffect(() => {
    const isElectronEnv = typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);
    if (isElectronEnv || !notificationPrefs.notifyLockKeys) return undefined;

    const handleKeyDown = (e) => {
      if (!e || e.repeat) return;
      if (!Object.prototype.hasOwnProperty.call(LOCK_KEY_DISPLAY_LABELS, e.key)) return;
      const isOn = typeof e.getModifierState === 'function' ? Boolean(e.getModifierState(e.key)) : false;
      const keyLabel = LOCK_KEY_DISPLAY_LABELS[e.key] || e.key;
      addToast({
        message: t(isOn ? 'settings.notifyLockKeyStateOn' : 'settings.notifyLockKeyStateOff', { key: keyLabel }),
        type: 'info',
        duration: 1500,
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [addToast, notificationPrefs.notifyLockKeys, t]);

  // [WARN] URL 显式指定 profile 时必须「锁定档案」。
  // 否则设备服务一上报（state.profile），下面 setDeviceProfile(state.profile) 会立刻把
  // URL 指定的机型顶掉 —— 本机同时插着 ES68 与 AE64-MAX 时，测哪个机型全看谁后上报，
  // 探针结果会随机漂移（第二十三轮实测：URL 写 AE64_MAX，运行时却是 es68）。
  // 现在 URL 一旦给了合法 profile，就以它为准，设备上报不再覆盖。
  const targetProfileParam = (qs.get('profile') || '').toLowerCase();
  const matchedProfile = Object.values(DEVICE_PROFILES).find(
    (p) => p.id?.toLowerCase() === targetProfileParam || 
           p.model?.toLowerCase() === targetProfileParam ||
           (targetProfileParam && p.id?.toLowerCase().includes(targetProfileParam))
  ) || DEVICE_PROFILES[targetProfileParam.toUpperCase()];
  const PROFILE_LOCKED = !!matchedProfile;

  const [deviceProfile, setDeviceProfile] = useState(
    () => matchedProfile || DEVICE_PROFILES.GENERIC_KEYBOARD,
  );
  // 手动覆盖配列（按机型隔离保存与加载；已入库的设备严格以入库标准配置为准）
  const [overrideLayoutKey, setOverrideLayoutKey] = useState(() => {
    try {
      const pId = (matchedProfile || DEVICE_PROFILES.GENERIC_KEYBOARD)?.id || 'default';
      return localStorage.getItem(`sparklink_layout_override_${pId}`) || null;
    } catch (e) {
      return null;
    }
  });

  const isManualOverrideInSessionRef = useRef(false);

  // 设备切换时加载该设备的手动覆盖配置；若检测到历史覆写与标准真机矩阵冲突则自动自愈恢复
  useEffect(() => {
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    isManualOverrideInSessionRef.current = false;
    try {
      const savedOverride = localStorage.getItem(`sparklink_layout_override_${pId}`);
      if (savedOverride) {
        const pkLen = Array.isArray(deviceProfile?.matrixLayout?.physicalKeys)
          ? deviceProfile.matrixLayout.physicalKeys.length
          : 0;
        const profileHwKeyCount = Number(
          deviceProfile?.totalKeyCount ||
          deviceProfile?.totalKeys ||
          deviceProfile?.keyCount ||
          deviceProfile?.matrixLayout?.totalKeys ||
          pkLen ||
          0
        );
        if (shouldAutoHealStaleLayoutOverride(savedOverride, deviceProfile, profileHwKeyCount)) {
          localStorage.removeItem(`sparklink_layout_override_${pId}`);
          setOverrideLayoutKey(null);
          return;
        }
        setOverrideLayoutKey(savedOverride);
        return;
      }
    } catch (e) {}
    // 无手动覆盖：恢复该设备入库标准配置
    setOverrideLayoutKey(null);
  }, [deviceProfile?.id, deviceProfile?.model, deviceProfile?.totalKeyCount, deviceProfile?.totalKeys, deviceProfile?.keyCount, deviceProfile?.matrixLayout]);

  const handleSelectLayoutOverride = useCallback((layoutKey, options = {}) => {
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    isManualOverrideInSessionRef.current = !options?.autoHeal;
    setOverrideLayoutKey(layoutKey);
    try {
      localStorage.setItem(`sparklink_layout_override_${pId}`, layoutKey);
    } catch (e) {}
  }, [deviceProfile?.id, deviceProfile?.model]);

  const handleResetToStandardLayout = useCallback(() => {
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    isManualOverrideInSessionRef.current = false;
    setOverrideLayoutKey(null);
    try {
      localStorage.removeItem(`sparklink_layout_override_${pId}`);
    } catch (e) {}
  }, [deviceProfile?.id, deviceProfile?.model]);

  // ── 分裂空格模式（仅 66 配列/SU66 这类机型生效）──
  // 'split'    = 物理空格拆成 3 个独立按键（Space_1 / Space_2 / Space_3，各自映射一个电气位）
  // 'standard' = 视觉上合成 1 个整空格（Space），实际写入时同时覆盖 3 个电气位
  const [spaceMode, setSpaceMode] = useState(() => {
    try {
      const pId = (matchedProfile || DEVICE_PROFILES.GENERIC_KEYBOARD)?.id || 'default';
      return localStorage.getItem(`sparklink_space_mode_${pId}`) || 'split';
    } catch (e) {
      return 'split';
    }
  });

  // 设备切换时加载该设备的空格模式
  useEffect(() => {
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    try {
      setSpaceMode(localStorage.getItem(`sparklink_space_mode_${pId}`) || 'split');
    } catch (e) {
      setSpaceMode('split');
    }
  }, [deviceProfile?.id, deviceProfile?.model]);

  const handleChangeSpaceMode = useCallback((mode) => {
    const next = mode === 'standard' ? 'standard' : 'split';
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    setSpaceMode(next);
    try {
      localStorage.setItem(`sparklink_space_mode_${pId}`, next);
    } catch (e) {}
    // 切换后清空选中集合，避免旧 id（Space/Space_1..）残留在新配列里指向不存在的按键
    setSelectedKeys(new Set());
    selectedKeysRef.current = new Set();
    setHwKeyCoords(null);
  }, [deviceProfile?.id, deviceProfile?.model]);

  // 配列点击下拉菜单状态（仅点击展开，支持外部点击/Esc 收起）
  const [isLayoutDropdownOpen, setIsLayoutDropdownOpen] = useState(false);
  const layoutTriggerRef = useRef(null);
  const layoutMenuRef = useRef(null);
  const [layoutMenuPos, setLayoutMenuPos] = useState({ top: 52, left: 200 });

  const updateLayoutMenuPos = useCallback(() => {
    const rect = layoutTriggerRef.current?.getBoundingClientRect();
    if (!rect || typeof window === 'undefined') return;
    setLayoutMenuPos({
      top: Math.round(rect.bottom + 8),
      left: Math.round(Math.max(12, Math.min(rect.left, window.innerWidth - 256))),
    });
  }, []);

  useEffect(() => {
    if (!isLayoutDropdownOpen) return undefined;
    updateLayoutMenuPos();
    const handlePointerDown = (e) => {
      const target = e.target;
      if (layoutTriggerRef.current?.contains(target) || layoutMenuRef.current?.contains(target)) {
        return;
      }
      setIsLayoutDropdownOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsLayoutDropdownOpen(false);
    };
    window.addEventListener('resize', updateLayoutMenuPos);
    window.addEventListener('scroll', updateLayoutMenuPos, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updateLayoutMenuPos);
      window.removeEventListener('scroll', updateLayoutMenuPos, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLayoutDropdownOpen, updateLayoutMenuPos]);

  const BASE_LAYOUT = overrideLayoutKey 
    ? getLayoutByKey(overrideLayoutKey) 
    : resolveLayoutForProfile(deviceProfile);
  // 分裂空格机型（66 配列）支持「整空格 / 三空格」两种视觉布局，硬件电气位始终是 3 个
  // * 通用分裂空格识别：拿硬件矩阵每行键数 与 基础布局每行键数对比，
  //   若「最后一行（空格行）」多出 N 个键，说明物理空格被拆成了 N+1 段。
  //   这样 64/68/75 等任意配列的分裂空格机型都能自动适配，不再写死 66 骨架。
  const splitSpaceSegments = useMemo(
    () => detectSplitSpaceSegments(BASE_LAYOUT, deviceProfile?.matrixLayout?.physicalKeys),
    [deviceProfile, BASE_LAYOUT]
  );

  const splitSpaceCols = useMemo(
    () => extractSplitSpaceCols(BASE_LAYOUT, deviceProfile?.matrixLayout?.physicalKeys, splitSpaceSegments),
    [deviceProfile, BASE_LAYOUT, splitSpaceSegments]
  );

  const DYNAMIC_SPLIT_LAYOUT = useMemo(() => {
    if (splitSpaceSegments < 2) return null;
    if (BASE_LAYOUT === LAYOUT_66 || BASE_LAYOUT === LAYOUT_66_STD) return null; // 66 走既有常量
    return buildSplitSpaceLayout(BASE_LAYOUT, splitSpaceSegments, 'split', splitSpaceCols);
  }, [BASE_LAYOUT, splitSpaceSegments, splitSpaceCols]);

  const DYNAMIC_STD_LAYOUT = useMemo(() => {
    if (splitSpaceSegments < 2) return null;
    if (BASE_LAYOUT === LAYOUT_66 || BASE_LAYOUT === LAYOUT_66_STD) return null;
    return buildSplitSpaceLayout(BASE_LAYOUT, splitSpaceSegments, 'standard', splitSpaceCols);
  }, [BASE_LAYOUT, splitSpaceSegments, splitSpaceCols]);

  const ACTIVE_LAYOUT = (DYNAMIC_SPLIT_LAYOUT || DYNAMIC_STD_LAYOUT)
    ? (spaceMode === 'standard' ? DYNAMIC_STD_LAYOUT : DYNAMIC_SPLIT_LAYOUT)
    : withSpaceMode(BASE_LAYOUT, spaceMode);
  const KEY_COUNT = getKeyCountForLayout(ACTIVE_LAYOUT);
  // 是否为「物理空格含多个电气位」的机型（目前为 66 配列 / Su66 Max 这类分裂空格键盘）
  const isSplitSpaceDevice = BASE_LAYOUT === LAYOUT_66 || BASE_LAYOUT === LAYOUT_66_STD || splitSpaceSegments >= 2;
  // * 关键：BASE_LAYOUT 永远是基础 LAYOUT_66，只有 ACTIVE_LAYOUT 才应用了 spaceMode。
  //   之前用 BASE_LAYOUT === LAYOUT_66_STD 判断恒为 false，导致整空格模式的三列写入/参数联动全部失效。
  const isWholeSpaceMode = isSplitSpaceDevice && (ACTIVE_LAYOUT === LAYOUT_66_STD || spaceMode === 'standard');

  // 视觉键位按 row-major 顺序展开 (与硬件矩阵按序对齐，严格过滤占位 spacer)
  // * 注意：hidden 占位键（SpaceL/SpaceR）必须保留在 VISUAL_KEY_ORDER 里，
  //   否则「视觉键 i ↔ 硬件矩阵第 i 位」的顺序映射会在空格处整体错位；渲染时再隐藏。
  const VISUAL_KEY_ORDER = useMemo(
    () => ACTIVE_LAYOUT.flat().filter((k) => k && !k.isSpacer && !k.gap && k.id),
    [ACTIVE_LAYOUT]
  );

  const KEY_LAYOUT_INDEX = useMemo(() => {
    const map = {};
    ACTIVE_LAYOUT.forEach((row) => {
      row.forEach((k) => {
        if (k && !k.isSpacer && !k.gap && k.id) {
          map[k.id] = k;
        }
      });
    });
    return map;
  }, [ACTIVE_LAYOUT]);

  const findLayoutKey = (id) => KEY_LAYOUT_INDEX[id];
  // 「连续快速触发」当前只有 AE64-MAX 支持（features.continuousRt），需固件 ≥ 0.04。
  // ES68 / DV63 / 通用兜底档案该位为 false → 触发页不渲染这一行。
  const canContinuousRt = supportsContinuousRt(deviceProfile);

  const [currentView, setCurrentView] = useState(qs.get('view') === 'device' ? 'device' : 'home'); // 'home' | 'device' | 'extension'
  const [showGlobalSettings, setShowGlobalSettings] = useState(qs.get('modal') === 'settings' || qs.get('settings') === 'true');
  const [globalSettingsSection, setGlobalSettingsSection] = useState(qs.get('section') || 'general');
  const [extensionSubView, setExtensionSubView] = useState(qs.get('extView') || 'installed');
  const [autoOpenLocalImport, setAutoOpenLocalImport] = useState(false);
  const [demoMockHubEnabled, setDemoMockHubEnabled] = useState(qs.get('mock_hub') === '1');
  const isSafeMode = useMemo(
    () =>
      resolveInitialSafeMode({
        search: typeof window !== 'undefined' ? window.location.search : '',
      }),
    []
  );
  const [emptyShellMode, setEmptyShellMode] = useState(() =>
    resolveInitialEmptyShellMode({
      search: typeof window !== 'undefined' ? window.location.search : '',
      storage: typeof window !== 'undefined' ? window.localStorage : null,
    })
  );
  const externalInstalledIdsRef = useRef(new Set());
  const [registryExtensions, setRegistryExtensions] = useState(() => [
    ...OFFICIAL_EXTENSION_REGISTRY.extensions,
  ]);
  const [extensionRevision, setExtensionRevision] = useState(0);
  const [extensionInstalledMap, setExtensionInstalledMap] = useState(() => {
    const defaultMap = createDefaultInstalledState(OFFICIAL_EXTENSION_REGISTRY);
    const initialSafe = resolveInitialSafeMode({
      search: typeof window !== 'undefined' ? window.location.search : '',
    });
    if (initialSafe) {
      Object.keys(moduleRegistry.getAllStates() || {}).forEach((id) => {
        try {
          moduleRegistry.uninstall(id);
        } catch {
          // Ignore uninstall errors during safe mode bootstrap
        }
      });
      return {};
    }
    const initialEmpty = resolveInitialEmptyShellMode({
      search: typeof window !== 'undefined' ? window.location.search : '',
      storage: typeof window !== 'undefined' ? window.localStorage : null,
    });
    if (initialEmpty) {
      return applyEmptyShellModeToRegistry(moduleRegistry, true, defaultMap);
    }
    if (qs.get('empty_shell') === '0') {
      return applyEmptyShellModeToRegistry(moduleRegistry, false, defaultMap);
    }
    const base = { ...defaultMap };
    const states = moduleRegistry.getAllStates();
    Object.entries(states).forEach(([id, st]) => {
      if (base[id]) {
        base[id] = { ...base[id], installed: st.installed !== false, enabled: st.enabled !== false };
      } else if (st?.installed) {
        base[id] = {
          installed: true,
          enabled: st.enabled !== false,
          version: moduleRegistry.get(id)?.manifest?.version || '1.0.0',
          verified: !st.unsigned,
          unsigned: Boolean(st.unsigned),
          source: st.source || 'official',
        };
      }
    });
    return base;
  });
  const extensionInstalledMapRef = useRef(extensionInstalledMap);
  extensionInstalledMapRef.current = extensionInstalledMap;

  // 顶栏动态功能插件启用态与槽位解析（关闭或卸载后立即移除入口并停止后台任务）
  const isAutoSwitchPluginEnabled = Boolean(
    extensionInstalledMap['feat-auto-switch']?.installed &&
      extensionInstalledMap['feat-auto-switch']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-auto-switch')
  );
  const isRgbSyncPluginEnabled = Boolean(
    extensionInstalledMap['feat-rgb-sync']?.installed &&
      extensionInstalledMap['feat-rgb-sync']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-rgb-sync')
  );
  const isTrayBatteryPluginEnabled = Boolean(
    extensionInstalledMap['feat-tray-battery']?.installed &&
      extensionInstalledMap['feat-tray-battery']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-tray-battery')
  );
  const isOpenRgbPluginEnabled = Boolean(
    extensionInstalledMap['feat-openrgb-bridge']?.installed &&
      extensionInstalledMap['feat-openrgb-bridge']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-openrgb-bridge')
  );
  const isGifLightingPluginEnabled = Boolean(
    extensionInstalledMap['feat-gif-lighting']?.installed &&
      extensionInstalledMap['feat-gif-lighting']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-gif-lighting')
  );
  const isGameLinkagePluginEnabled = Boolean(
    extensionInstalledMap['feat-game-linkage']?.installed &&
      extensionInstalledMap['feat-game-linkage']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-game-linkage')
  );
  const isRazerChromaPluginEnabled = Boolean(
    extensionInstalledMap['feat-razer-chroma']?.installed &&
      extensionInstalledMap['feat-razer-chroma']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-razer-chroma')
  );
  const isRgbNetworkPluginEnabled = Boolean(
    extensionInstalledMap['feat-rgb-network']?.installed &&
      extensionInstalledMap['feat-rgb-network']?.enabled !== false &&
      moduleRegistry.isEnabled('feat-rgb-network')
  );
  const isAutoSwitchPluginEnabledRef = useRef(isAutoSwitchPluginEnabled);
  useEffect(() => {
    isAutoSwitchPluginEnabledRef.current = isAutoSwitchPluginEnabled;
  }, [isAutoSwitchPluginEnabled]);

  const globalToolSlots = useMemo(
    () => moduleRegistry.getContributedSlots('global.tool', null, capabilityBus),
    [extensionInstalledMap, extensionRevision]
  );

  // 仅当任务栏电量插件已安装且启用时开启轮询与动态图标；关闭/卸载后立即停表并还原默认托盘图标
  useEffect(() => {
    trayBatteryService.setRgbSyncEnabled(isRgbSyncPluginEnabled);
    trayBatteryService.setPluginEnabled(isTrayBatteryPluginEnabled);
  }, [isTrayBatteryPluginEnabled, isRgbSyncPluginEnabled]);

  useEffect(() => {
    if (!isOpenRgbPluginEnabled) {
      disconnectOpenRgb().catch(() => {});
    }
  }, [isOpenRgbPluginEnabled]);

  useEffect(() => {
    rgbSyncEngine.setEcosystemPluginsEnabled({
      openRgb: isOpenRgbPluginEnabled,
      razerChroma: isRazerChromaPluginEnabled,
      rgbNetwork: isRgbNetworkPluginEnabled,
    });
  }, [isOpenRgbPluginEnabled, isRazerChromaPluginEnabled, isRgbNetworkPluginEnabled]);

  useEffect(() => {
    rgbSyncEngine.setGifPluginEnabled(isGifLightingPluginEnabled);
  }, [isGifLightingPluginEnabled]);

  useEffect(() => {
    rgbSyncEngine.setGameLinkagePluginEnabled(isGameLinkagePluginEnabled);
    if (!isGameLinkagePluginEnabled) {
      window.electronAPI?.gameLinkConfigure?.({
        cs2Enabled: false,
        dota2Enabled: false,
        lolEnabled: false,
        warthunderEnabled: false,
        forzaEnabled: false,
      })?.catch?.(() => {});
    }
  }, [isGameLinkagePluginEnabled]);

  useEffect(() => {
    trayBatteryService.setCallbacks({
      onAlert: (alert, cfg) => {
        const isCritical = alert.severity === 'critical';
        if (cfg?.syncRgbLowBattery && isRgbSyncPluginEnabled) {
          try {
            rgbSyncEngine.triggerLowBatteryAlert({
              deviceName: alert.deviceName,
              percent: alert.percent,
              severity: alert.severity,
            });
          } catch {
            // ignore
          }
        }
        if (cfg?.notifyOnLowBattery) {
          const title = isCritical ? '外设电量极低' : '外设电量偏低';
          const body = `${alert.deviceName} 当前剩余电量 ${alert.percent}%，请及时充电`;
          addToast({
            message: `${title}：${body}`,
            type: isCritical ? 'error' : 'warning',
            duration: 4200,
          });
          if (window.electronAPI?.showSystemNotification) {
            try {
              window.electronAPI.showSystemNotification({
                title,
                body,
                silent: false,
                forceSystem: true,
              });
            } catch {
              // ignore
            }
          }
        }
      },
    });
    return () => {
      trayBatteryService.setCallbacks({ onAlert: null });
    };
  }, [isRgbSyncPluginEnabled, addToast]);

  // 监听主进程托盘「立即刷新电量」、休眠/锁屏暂停及托盘快捷跳转事件
  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (!api) return undefined;
    const unsubRefresh = api.onTrayBatteryRefreshRequest?.(() => {
      trayBatteryService.pollAllBatteriesNow().catch(() => {});
    });
    const unsubPower = api.onTrayBatteryPowerState?.((state) => {
      trayBatteryService.setPowerPaused(Boolean(state?.paused));
    });
    const unsubPin = api.onTrayBatteryPinDevice?.((deviceKey) => {
      trayBatteryService.updateConfig({
        pinnedDeviceKey: typeof deviceKey === 'string' && deviceKey.trim() ? deviceKey.trim() : null,
      });
    });
    const unsubSection = api.onTrayOpenSection?.((section) => {
      if (section === 'rgb-sync-scene') {
        if (isRgbSyncPluginEnabled) {
          setShowAppearanceHub(false);
          setShowGlobalSettings(false);
          setShowAutoSwitchModal(false);
          setShowRgbSyncHub(true);
        } else {
          setShowAppearanceHub(false);
          setShowAutoSwitchModal(false);
          setShowRgbSyncHub(false);
          setGlobalSettingsSection('extensions');
          setShowGlobalSettings(true);
        }
      } else {
        setShowAppearanceHub(false);
        setShowAutoSwitchModal(false);
        setShowRgbSyncHub(false);
        setGlobalSettingsSection(section || 'general');
        setShowGlobalSettings(true);
      }
    });
    return () => {
      if (typeof unsubRefresh === 'function') unsubRefresh();
      if (typeof unsubPower === 'function') unsubPower();
      if (typeof unsubPin === 'function') unsubPin();
      if (typeof unsubSection === 'function') unsubSection();
    };
  }, [isRgbSyncPluginEnabled]);

  // 仅当神光同步插件已安装且启用时订阅引擎；一旦关闭/卸载立即停流并释放采集资源（零后台占用）
  useEffect(() => {
    if (!isRgbSyncPluginEnabled) {
      try {
        rgbSyncEngine.stopRealAudioCapture();
      } catch {
        // ignore cleanup error
      }
      try {
        rgbSyncEngine.stopRealScreenCapture();
      } catch {
        // ignore cleanup error
      }
      try {
        rgbSyncEngine.stop();
      } catch {
        // ignore cleanup error
      }
      setRgbSyncRunning(false);
      return undefined;
    }
    setRgbSyncRunning(Boolean(rgbSyncEngine.getSnapshot().running));
    return rgbSyncEngine.subscribe((snap) => {
      setRgbSyncRunning(Boolean(snap?.running));
    });
  }, [isRgbSyncPluginEnabled]);
  const [extensionCustomSources, setExtensionCustomSources] = useState(() => moduleRegistry.getCustomSources());
  const [dismissedRecommendations, setDismissedRecommendations] = useState(() => new Set());
  const [scannedUnknownDevices, setScannedUnknownDevices] = useState(() => {
    if (qs.get('mock_discover') === '1') {
      return [
        { vendorId: 0x1ca6, productId: 0x1c24, productName: 'SparkLink ES68' },
        { vendorId: 0x3837, productId: 0x302d, productName: 'MCHOSE GT 75' },
        { vendorId: 0x3837, productId: 0x1014, productName: 'MCHOSE A5 V3 Ultra+' },
        { vendorId: 0x373b, productId: 0x1064, productName: 'ATK RS7 / Edge 60' },
      ];
    }
    return [];
  });

  const syncExternalExtensions = useCallback(async () => {
    if (!window.electronAPI?.extListInstalled) return { loaded: [], failed: [] };
    const res = await loadInstalledExternalExtensions(moduleRegistry, {
      listInstalled: async () => {
        const listRes = await window.electronAPI.extListInstalled();
        return listRes?.success && Array.isArray(listRes.extensions) ? listRes.extensions : [];
      },
    });
    if (res?.loaded?.length > 0) {
      res.loaded.forEach((item) => {
        if (item?.id) externalInstalledIdsRef.current.add(item.id);
      });
      setExtensionInstalledMap((prev) => {
        const next = { ...prev };
        res.loaded.forEach((item) => {
          if (!item?.id) return;
          next[item.id] = {
            ...(next[item.id] || {}),
            installed: true,
            enabled: next[item.id]?.enabled !== false,
            version: item.version || next[item.id]?.version || '1.0.0',
            verified: Boolean(item.verified),
            unsigned: Boolean(item.unsigned),
            source: item.verified ? 'official' : 'local-dev',
            external: true,
          };
        });
        return next;
      });
      setRegistryExtensions((prev) => {
        const byId = new Map(prev.map((e) => [e.id, e]));
        res.loaded.forEach((item) => {
          const mod = item?.id ? moduleRegistry.get(item.id) : null;
          if (mod?.manifest?.id && !byId.has(mod.manifest.id)) {
            byId.set(mod.manifest.id, {
              ...mod.manifest,
              verified: Boolean(item.verified),
              unsigned: Boolean(item.unsigned),
              source: item.verified ? 'official' : 'local-dev',
              sizeLabel: '本地包',
              updatedAt: new Date().toISOString().slice(0, 10),
              description: mod.manifest.description || '外部已安装 .afext 扩展包',
            });
          }
        });
        return Array.from(byId.values());
      });
      setExtensionRevision((r) => r + 1);
    }
    return res;
  }, []);

  useEffect(() => {
    const enableFeat = qs.get('enableFeature');
    const modalParam = qs.get('modal');
    if (modalParam === 'rgb-sync' && moduleRegistry.get('feat-rgb-sync')) {
      if (typeof moduleRegistry.install === 'function') {
        moduleRegistry.install('feat-rgb-sync', { enabled: true });
      } else {
        moduleRegistry.setEnabled('feat-rgb-sync', true);
      }
      setExtensionInstalledMap((prev) => ({
        ...prev,
        'feat-rgb-sync': { ...(prev['feat-rgb-sync'] || {}), installed: true, enabled: true, version: '1.0.0', verified: true },
      }));
      setExtensionRevision((r) => r + 1);
      setShowRgbSyncHub(true);
    }
    if (enableFeat && moduleRegistry.get(enableFeat)) {
      if (typeof moduleRegistry.install === 'function') {
        moduleRegistry.install(enableFeat, { enabled: true });
      } else {
        moduleRegistry.setEnabled(enableFeat, true);
      }
      setExtensionInstalledMap((prev) => ({
        ...prev,
        [enableFeat]: { ...(prev[enableFeat] || {}), installed: true, enabled: true, version: '1.0.0', verified: true },
      }));
      setExtensionRevision((r) => r + 1);
    }
    if (window.electronAPI?.extListInstalled && !isSafeMode) {
      syncExternalExtensions().catch(() => {});
    }
    if (window.electronAPI?.onHidDevicesScanned) {
      return window.electronAPI.onHidDevicesScanned((devList) => {
        if (Array.isArray(devList)) setScannedUnknownDevices(devList);
      });
    }
    return undefined;
  }, [syncExternalExtensions]);

  const recommendedExtensions = useMemo(() => {
    const recs = detectRecommendedExtensions(
      scannedUnknownDevices,
      registryExtensions,
      extensionInstalledMap
    );
    return recs.filter((item) => {
      const recId = item.extensionId || item.extension?.id || item.id;
      return !dismissedRecommendations.has(recId);
    });
  }, [scannedUnknownDevices, registryExtensions, extensionInstalledMap, dismissedRecommendations]);
  const [activeExtensionSession, setActiveExtensionSession] = useState(() => {
    const targetExtId = qs.get('extWorkspace');
    if (!targetExtId) return null;
    const mod = moduleRegistry.get(targetExtId);
    if (!mod || (!mod.WorkspaceComponent && !isCapabilityOnlyDeviceModule(mod))) return null;
    const mock = Array.isArray(mod.mockDevices) && mod.mockDevices.length > 0 ? mod.mockDevices[0] : null;
    const summary = mock || {
      deviceKey: `${targetExtId}:preview`,
      extensionId: targetExtId,
      displayName: mod.manifest?.name || targetExtId,
      vendorName: mod.manifest?.vendor || targetExtId,
      category: mod.manifest?.category || 'keyboard',
      connected: true,
      isMock: true,
      capabilities: mod.manifest?.provides || [],
    };
    if (!summary.isMock && summary.hidDevice && typeof mod.createCapabilityProviders === 'function') {
      try {
        const providers = mod.createCapabilityProviders({ deviceSummary: summary, hidDevice: summary.hidDevice }, null);
        if (providers && typeof providers === 'object') {
          capabilityBus.registerDeviceCapabilities(summary.deviceKey, providers);
        }
      } catch {}
    }
    return {
      extensionId: targetExtId,
      module: mod,
      deviceSummary: summary,
      companions: Array.isArray(mock?.companions) ? mock.companions : [],
    };
  });

  useEffect(() => {
    if (activeExtensionSession && qs.get('extWorkspace')) {
      setCurrentView('extension');
    }
  }, []);

  const [liveExtensionDevices, setLiveExtensionDevices] = useState([]);
  const extDiscoveryBusyRef = useRef(false);
  const refreshExtensionDevicesRef = useRef(null);
  const registeredLiveExtKeysRef = useRef(new Set());

  const refreshExtensionDevices = useCallback(async ({ allowRequestAuth = false } = {}) => {
    if (extDiscoveryBusyRef.current) return [];
    if (typeof navigator === 'undefined' || !navigator.hid || typeof navigator.hid.getDevices !== 'function') {
      return [];
    }
    extDiscoveryBusyRef.current = true;
    try {
      const filters = moduleRegistry.getAggregatedHidFilters();
      if (window.electronAPI?.syncExtensionHidFilters) {
        try {
          await window.electronAPI.syncExtensionHidFilters(filters);
        } catch {
          // ignore IPC error
        }
      }

      const enabledNonSparklinkMods = moduleRegistry
        .getEnabledDeviceModules()
        .filter((m) => m && m.manifest?.id && m.manifest.id !== 'sparklink-keyboard');

      if (enabledNonSparklinkMods.length === 0) {
        setLiveExtensionDevices([]);
        return [];
      }

      let rawWebHid = [];
      try {
        rawWebHid = await navigator.hid.getDevices();
      } catch {
        rawWebHid = [];
      }

      // 在 Electron 无弹窗环境下，若已启用扩展的控制接口尚未被 Chromium 授权，按过滤器定向静默授权一次
      if (
        allowRequestAuth &&
        window.electronAPI?.setHidSelectIntent &&
        typeof navigator.hid.requestDevice === 'function'
      ) {
        for (const mod of enabledNonSparklinkMods) {
          const hasPrimaryAlready = (rawWebHid || []).some((d) => {
            try {
              const r = mod.match?.(d);
              return Boolean(r && r.matched && r.role !== 'companion');
            } catch {
              return false;
            }
          });
          if (!hasPrimaryAlready && Array.isArray(mod.manifest?.hidFilters) && mod.manifest.hidFilters.length > 0) {
            const firstFilter = mod.manifest.hidFilters[0];
            try {
              await window.electronAPI.setHidSelectIntent({
                vendor: mod.manifest.vendor || 'any',
                targetVid: firstFilter.vendorId ?? null,
                targetPid: mod.manifest.hidFilters.length === 1 ? (firstFilter.productId ?? null) : null,
                targetUsagePage: firstFilter.usagePage ?? null,
                targetUsage: firstFilter.usage ?? null,
                ttlMs: 3500,
              });
              await navigator.hid.requestDevice({ filters: mod.manifest.hidFilters });
            } catch {
              // ignore when target hardware is not plugged in
            } finally {
              window.electronAPI.clearHidSelectIntent?.().catch?.(() => {});
            }
          }

          // 同步检查伴随配件（如 MagDock）
          if (Array.isArray(mod.manifest?.companionFilters) && mod.manifest.companionFilters.length > 0) {
            const hasCompAlready = (rawWebHid || []).some((d) => {
              try {
                const r = mod.match?.(d);
                return Boolean(r && r.matched && r.role === 'companion');
              } catch {
                return false;
              }
            });
            if (!hasCompAlready) {
              const cf = mod.manifest.companionFilters[0];
              try {
                await window.electronAPI.setHidSelectIntent({
                  vendor: mod.manifest.vendor || 'any',
                  targetVid: cf.vendorId ?? null,
                  targetPid: cf.productId ?? null,
                  targetUsagePage: cf.usagePage ?? null,
                  targetUsage: cf.usage ?? null,
                  ttlMs: 2500,
                });
                await navigator.hid.requestDevice({
                  filters: mod.manifest.companionFilters.map(({ vendorId, productId, usagePage, usage }) => ({
                    ...(vendorId != null ? { vendorId } : {}),
                    ...(productId != null ? { productId } : {}),
                    ...(usagePage != null ? { usagePage } : {}),
                    ...(usage != null ? { usage } : {}),
                  })),
                });
              } catch {
                // ignore when companion dock is not plugged in
              } finally {
                window.electronAPI.clearHidSelectIntent?.().catch?.(() => {});
              }
            }
          }
        }
        try {
          rawWebHid = await navigator.hid.getDevices();
        } catch {
          // keep previous list
        }
      }

      const nativePolicies = moduleRegistry.getAggregatedNativeHidPolicies();
      if (window.electronAPI?.syncExtensionNativeHidPolicies) {
        try {
          await window.electronAPI.syncExtensionNativeHidPolicies(nativePolicies);
        } catch {
          // ignore IPC error
        }
      }

      const rawNativeHid = [];
      if (window.electronAPI?.nativeHidEnumerate && nativePolicies.length > 0) {
        const seenNativePaths = new Set();
        for (const pol of nativePolicies) {
          try {
            const natRes = await window.electronAPI.nativeHidEnumerate({
              extensionId: pol.extensionId,
              filters: pol.nativeHidFilters,
            });
            if (natRes?.ok && Array.isArray(natRes.devices)) {
              for (const dev of natRes.devices) {
                if (!dev || !dev.path || seenNativePaths.has(dev.path)) continue;
                seenNativePaths.add(dev.path);
                rawNativeHid.push({
                  ...dev,
                  transport: 'native-hid',
                  nativeHidPath: dev.path,
                  collections: [
                    {
                      usagePage: dev.usagePage,
                      usage: dev.usage,
                    },
                  ],
                });
              }
            }
          } catch {
            // ignore native HID enumeration failure for single extension
          }
        }
      }

      const combinedDevices = [...rawWebHid, ...rawNativeHid];
      const probeHostFactory = (extId, extManifest) =>
        createHostServices(extId, extManifest || { id: extId, permissions: [] }, { capabilityBus });

      const discovered = await deviceHubManager.discoverDevices(combinedDevices, probeHostFactory, {
        deviceModules: enabledNonSparklinkMods,
        probeTimeoutMs: 1800,
      });

      const nextLiveKeys = new Set();
      const normalizedList = (discovered || []).map((item) => {
        const mod = item?.extensionId ? moduleRegistry.get(item.extensionId) : null;
        if (!item?.isMock && item?.deviceKey) {
          nextLiveKeys.add(item.deviceKey);
        }
        if (mod && !item?.isMock && typeof mod.createCapabilityProviders === 'function' && item.deviceKey) {
          try {
            const capHost = createHostServices(
              item.extensionId,
              mod.manifest || { id: item.extensionId, permissions: [] },
              { capabilityBus }
            );
            const providers = mod.createCapabilityProviders(
              {
                deviceSummary: item,
                hidDevice: item.hidDevice || null,
                nativeHidDevice: item.rawDevice?.transport === 'native-hid' ? item.rawDevice : null,
                companions: Array.isArray(item.companions) ? item.companions : [],
              },
              capHost
            );
            if (providers && typeof providers === 'object') {
              capabilityBus.registerDeviceCapabilities(item.deviceKey, providers);
            }
          } catch {
            // isolate capability registration error
          }
        }
        return {
          ...item,
          id: item.deviceKey || `${item.extensionId}:${item.vendorId}:${item.productId}`,
          brand: item.vendorName || item.brand || '',
          model: item.displayName || item.model || '',
          layoutName: item.layoutLabel || item.layoutName || '',
          maxRate: item.maxPollingRate || 8000,
          connectionLabel:
            item.connectionMode === '2.4g'
              ? '2.4G 无线'
              : item.connectionMode === 'bluetooth'
                ? '蓝牙'
                : 'USB 极速有线',
          connectable: true,
          connected: true,
          isMock: false,
        };
      });
      for (const oldKey of registeredLiveExtKeysRef.current) {
        if (!nextLiveKeys.has(oldKey)) {
          capabilityBus.unregisterDevice(oldKey);
        }
      }
      registeredLiveExtKeysRef.current = nextLiveKeys;

      setLiveExtensionDevices(normalizedList);
      return normalizedList;
    } finally {
      extDiscoveryBusyRef.current = false;
    }
  }, []);

  refreshExtensionDevicesRef.current = refreshExtensionDevices;

  useEffect(() => {
    const filters = moduleRegistry.getAggregatedHidFilters();
    const nativePolicies = moduleRegistry.getAggregatedNativeHidPolicies();
    Promise.allSettled([
      Promise.resolve(window.electronAPI?.syncExtensionHidFilters?.(filters)),
      Promise.resolve(window.electronAPI?.syncExtensionNativeHidPolicies?.(nativePolicies)),
    ]).finally(() => {
      refreshExtensionDevices({ allowRequestAuth: true }).catch(() => {});
    });
  }, [extensionRevision, extensionInstalledMap, refreshExtensionDevices]);

  const openExtensionsCenter = useCallback((subView = 'installed') => {
    setShowAppearanceHub(false);
    setShowAutoSwitchModal(false);
    setExtensionSubView(subView || 'installed');
    setGlobalSettingsSection('extensions');
    setShowGlobalSettings(true);
  }, []);

  const handleToggleEmptyShellMode = useCallback(
    (nextEnabled) => {
      const target = typeof nextEnabled === 'boolean' ? nextEnabled : !emptyShellMode;
      persistEmptyShellMode(target, typeof window !== 'undefined' ? window.localStorage : null);
      const defaultMap = createDefaultInstalledState(OFFICIAL_EXTENSION_REGISTRY);
      const nextMap = applyEmptyShellModeToRegistry(moduleRegistry, target, defaultMap, {
        externalIds: externalInstalledIdsRef.current,
        currentInstalledMap: extensionInstalledMap,
      });
      setEmptyShellMode(target);
      setExtensionInstalledMap(nextMap);
      setExtensionRevision((r) => r + 1);
      const filters = moduleRegistry.getAggregatedHidFilters();
      window.electronAPI?.syncExtensionHidFilters?.(filters).catch?.(() => {});

      if (target) {
        if (
          activeExtensionSession?.extensionId &&
          !moduleRegistry.isEnabled(activeExtensionSession.extensionId)
        ) {
          setActiveExtensionSession(null);
          setCurrentView('home');
        } else if (currentView === 'device' && !moduleRegistry.isEnabled('sparklink-keyboard')) {
          setCurrentView('home');
        }
      }

      addToast({
        message: target ? '已切换至 0 驱动纯空壳底座' : '已恢复默认过渡驱动包',
        type: 'info',
      });
    },
    [emptyShellMode, extensionInstalledMap, activeExtensionSession, currentView, addToast]
  );

  const handleToggleExtension = useCallback((extId, enabled) => {
    if (moduleRegistry.get(extId)) {
      moduleRegistry.setEnabled(extId, Boolean(enabled));
    }
    setExtensionInstalledMap((prev) => ({
      ...prev,
      [extId]: { ...(prev[extId] || { installed: true }), installed: true, enabled: Boolean(enabled) },
    }));
    setExtensionRevision((r) => r + 1);
  }, []);

  const handleInstallExtension = useCallback(
    async (extItem, options = {}) => {
      const id = typeof extItem === 'string' ? extItem : extItem?.id;
      if (!id) return { success: false, error: '无效扩展 ID' };

      const seed =
        registryExtensions.find((e) => e.id === id) ||
        OFFICIAL_EXTENSION_REGISTRY.extensions.find((e) => e.id === id);
      const downloadUrl = extItem?.downloadUrl || seed?.downloadUrl || null;
      const mirrorUrl = extItem?.mirrorUrl || seed?.mirrorUrl || null;
      const displayName = extItem?.name || seed?.name || id;

      // 优先走真实 Electron 安全下载验签并热加载 .afext（国内环境优先 CNB 镜像源，失败时自动回退 GitHub）
      const isCnbMirror = typeof mirrorUrl === 'string' && /cnb\.cool/i.test(mirrorUrl);
      const orderedUrls = isCnbMirror ? [mirrorUrl, downloadUrl] : [downloadUrl, mirrorUrl];
      const downloadCandidates = Array.from(
        new Set(orderedUrls.filter((u) => typeof u === 'string' && u.trim()))
      );
      if (downloadCandidates.length > 0 && window.electronAPI?.extDownloadAndInstall) {
        const allowUnsignedDev = Boolean(extItem?.unsigned || extItem?.verified === false);
        const signatureBase64 = extItem?.signature || extItem?.signatureBase64 || seed?.signature;
        const expectedSha256 = extItem?.sha256 || seed?.sha256;
        let lastErrMsg = '';
        for (let i = 0; i < downloadCandidates.length; i += 1) {
          const candidateUrl = downloadCandidates[i];
          try {
            const dlRes = await window.electronAPI.extDownloadAndInstall({
              downloadUrl: candidateUrl,
              expectedSha256,
              signatureBase64,
              allowUnsignedDev,
              source: extItem?.source || (allowUnsignedDev ? 'custom' : 'official'),
            });
            if (dlRes?.success) {
              externalInstalledIdsRef.current.add(id);
              await syncExternalExtensions();
              if (!options?.silent) {
                const usedMirror = i > 0 ? '（已切换镜像源）' : '';
                addToast({ message: `已下载验签并热加载：${displayName}${usedMirror}`, type: 'success' });
              }
              return { success: true, result: dlRes, usedMirror: i > 0 };
            }
            lastErrMsg = dlRes?.error || `下载或验签失败：${displayName}`;
            // 若为哈希或签名校验失败，绝不继续换源绕过安全检查
            if (/sha-?256|signature|ed25519|digest|tamper|验签|签名|哈希/i.test(lastErrMsg)) {
              break;
            }
          } catch (err) {
            lastErrMsg = err?.message || `下载或验签失败：${displayName}`;
            if (/sha-?256|signature|ed25519|digest|tamper|验签|签名|哈希/i.test(lastErrMsg)) {
              break;
            }
          }
        }
        if (!options?.silent) addToast({ message: lastErrMsg, type: 'error' });
        return { success: false, error: lastErrMsg };
      }

      // 仓内过渡模块 / 纯浏览器预览优雅降级激活
      if (moduleRegistry.get(id)) {
        if (typeof moduleRegistry.install === 'function') {
          moduleRegistry.install(id, { enabled: true });
        } else {
          moduleRegistry.setEnabled(id, true);
        }
      }
      const resolvedVersion = extItem?.version || seed?.version || '1.0.0';
      const isVerified =
        typeof extItem?.verified === 'boolean'
          ? extItem.verified
          : Boolean(seed?.verified && !extItem?.unsigned);
      setExtensionInstalledMap((prev) => ({
        ...prev,
        [id]: {
          ...(prev[id] || {}),
          installed: true,
          enabled: true,
          version: resolvedVersion,
          verified: isVerified,
          unsigned: Boolean(extItem?.unsigned || !isVerified),
        },
      }));
      setExtensionRevision((r) => r + 1);
      if (!options?.silent) {
        addToast({ message: `已安装并热激活：${displayName}`, type: 'success' });
      }
      return { success: true };
    },
    [registryExtensions, syncExternalExtensions, addToast]
  );

  const handleUninstallExtension = useCallback(
    async (extId) => {
      if (moduleRegistry.get(extId)) {
        moduleRegistry.uninstall(extId);
      }
      externalInstalledIdsRef.current.delete(extId);
      if (window.electronAPI?.extUninstall) {
        try {
          await window.electronAPI.extUninstall(extId);
        } catch {
          // 仓内过渡模块未落盘外部包时忽略主进程卸载异常
        }
      }
      setExtensionInstalledMap((prev) => {
        const next = { ...prev };
        delete next[extId];
        return next;
      });
      const isOfficialSeed = OFFICIAL_EXTENSION_REGISTRY.extensions.some((e) => e.id === extId);
      if (!isOfficialSeed) {
        setRegistryExtensions((prev) =>
          prev.filter((e) => !(e?.id === extId && e.source === 'local-dev'))
        );
      }
      if (activeExtensionSession?.extensionId === extId) {
        setActiveExtensionSession(null);
        setCurrentView('home');
      } else if (extId === 'sparklink-keyboard' && currentView === 'device') {
        setCurrentView('home');
      }
      setExtensionRevision((r) => r + 1);
    },
    [activeExtensionSession, currentView]
  );

  const handleImportLocalManifest = useCallback(
    (manifestObj) => {
      if (!manifestObj || !manifestObj.id) return;
      externalInstalledIdsRef.current.add(manifestObj.id);
      handleInstallExtension({ ...manifestObj, verified: false, unsigned: true, source: 'local-dev' }, { silent: true });
    },
    [handleInstallExtension]
  );

  const handleImportLocalArchive = useCallback(
    async ({ onFallbackFilePicker } = {}) => {
      if (window.electronAPI?.extSelectArchiveFile) {
        try {
          const picked = await window.electronAPI.extSelectArchiveFile();
          if (!picked || picked.canceled || !picked.filePath) {
            if (picked?.error) {
              addToast({ message: picked.error, type: 'error' });
            }
            return { canceled: true };
          }

          const lowerPath = String(picked.filePath).toLowerCase();
          if (
            (lowerPath.endsWith('.afext') || lowerPath.endsWith('.zip')) &&
            window.electronAPI?.extInstallArchive
          ) {
            const res = await window.electronAPI.extInstallArchive({
              archivePath: picked.filePath,
              allowUnsignedDev: true,
            });
            if (!res?.success) {
              const errMsg = res?.error || '扩展包校验或安装失败';
              addToast({ message: errMsg, type: 'error' });
              return { success: false, error: errMsg };
            }
            const installedId = res.id || res.manifest?.id;
            if (installedId) externalInstalledIdsRef.current.add(installedId);
            await syncExternalExtensions();
            addToast({
              message: `已安装并热加载：${res.manifest?.name || installedId || '本地扩展包'}`,
              type: 'success',
            });
            return { success: true, result: res };
          }
        } catch (err) {
          addToast({ message: err?.message || '导入扩展包失败', type: 'error' });
          return { success: false, error: err?.message };
        }
      }

      // 选中 manifest.json 或纯浏览器预览模式：无缝回退至文件选择器弹窗
      if (typeof onFallbackFilePicker === 'function') {
        onFallbackFilePicker();
      } else {
        setExtensionSubView('installed');
        setGlobalSettingsSection('extensions');
        setAutoOpenLocalImport(true);
        setShowGlobalSettings(true);
      }
      return { fallback: true };
    },
    [syncExternalExtensions, addToast]
  );

  const fetchRegistryWithFallback = useCallback(async (urls, { allowLocalhost = false } = {}) => {
    const candidates = Array.from(
      new Set((Array.isArray(urls) ? urls : [urls]).filter((u) => typeof u === 'string' && u.trim()))
    );
    let lastError = null;
    for (let i = 0; i < candidates.length; i += 1) {
      const targetUrl = candidates[i];
      try {
        if (window.electronAPI?.extFetchRegistry) {
          const payload = await window.electronAPI.extFetchRegistry({
            url: targetUrl,
            allowLocalhost,
          });
          if (payload?.success && Array.isArray(payload?.registry?.extensions)) {
            return {
              ok: true,
              url: targetUrl,
              fallbackUsed: i > 0,
              registry: payload.registry,
            };
          }
          lastError = payload?.error || '仓库索引响应无效';
        } else {
          const res = await fetch(targetUrl, { headers: { Accept: 'application/json' } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (data && data.registryVersion === 1 && Array.isArray(data.extensions)) {
            return {
              ok: true,
              url: targetUrl,
              fallbackUsed: i > 0,
              registry: data,
            };
          }
          lastError = '仓库 JSON 格式不符合 registryVersion=1 规范';
        }
      } catch (err) {
        lastError = err?.message || String(err);
      }
    }
    return { ok: false, url: candidates[0] || '', fallbackUsed: false, error: lastError || '连接失败' };
  }, []);

  const handleRefreshRegistries = useCallback(async () => {
    const byId = new Map(OFFICIAL_EXTENSION_REGISTRY.extensions.map((e) => [e.id, e]));
    let remoteSuccessCount = 0;
    let officialFallbackUsed = false;
    let usedOfficialUrl = OFFICIAL_SOURCE_META.url;
    let officialError = null;

    const officialCandidates = [
      OFFICIAL_SOURCE_META.url,
      ...(Array.isArray(OFFICIAL_SOURCE_META.mirrorUrls) ? OFFICIAL_SOURCE_META.mirrorUrls : []),
    ];
    const enabledCustomSources = (extensionCustomSources || []).filter(
      (s) => s && s.enabled !== false && s.url
    );

    const [officialRes, ...customSettled] = await Promise.all([
      fetchRegistryWithFallback(officialCandidates, { allowLocalhost: false }),
      ...enabledCustomSources.map((s) =>
        fetchRegistryWithFallback([s.url], { allowLocalhost: true })
      ),
    ]);

    if (officialRes?.ok && Array.isArray(officialRes.registry?.extensions)) {
      remoteSuccessCount += 1;
      officialFallbackUsed = Boolean(officialRes.fallbackUsed);
      usedOfficialUrl = officialRes.url;
      officialRes.registry.extensions.forEach((ext) => {
        if (!ext || typeof ext !== 'object' || !ext.id) return;
        const hasSig = Boolean(ext.signature || ext.signatureBase64);
        byId.set(ext.id, {
          ...(byId.get(ext.id) || {}),
          ...ext,
          verified: hasSig,
          unsigned: !hasSig,
          source: officialFallbackUsed ? 'official-mirror' : 'official',
        });
      });
    } else {
      officialError = officialRes?.error || '官方源暂不可达';
    }

    customSettled.forEach((payload, idx) => {
      if (!payload?.ok || !Array.isArray(payload.registry?.extensions)) return;
      const src = enabledCustomSources[idx];
      remoteSuccessCount += 1;
      payload.registry.extensions.forEach((ext) => {
        if (!ext || typeof ext !== 'object' || !ext.id) return;
        const existing = byId.get(ext.id);
        if (existing && existing.verified) return;
        byId.set(ext.id, {
          ...ext,
          verified: false,
          unsigned: true,
          source: src.name || 'custom',
        });
      });
    });

    const mergedList = Array.from(byId.values());
    let finalCount = mergedList.length;
    setRegistryExtensions((prev) => {
      const nextList = mergeLocalInstalledIntoRegistry(
        mergedList,
        prev,
        extensionInstalledMapRef.current,
        moduleRegistry.getAll()
      );
      finalCount = nextList.length;
      return nextList;
    });
    return {
      ok: true,
      count: finalCount,
      remoteSuccessCount,
      offlineFallback: remoteSuccessCount === 0,
      officialOk: Boolean(officialRes?.ok),
      officialFallbackUsed,
      usedOfficialUrl,
      officialError,
      updatedAt: officialRes?.registry?.updatedAt || null,
    };
  }, [extensionCustomSources, fetchRegistryWithFallback]);

  const handleAddCustomSource = useCallback((sourceInput) => {
    const added = moduleRegistry.addCustomSource(sourceInput);
    setExtensionCustomSources(moduleRegistry.getCustomSources());
    return added;
  }, []);

  const handleUpdateCustomSource = useCallback((idOrUrl, patch) => {
    const updated = moduleRegistry.updateCustomSource(idOrUrl, patch);
    setExtensionCustomSources(moduleRegistry.getCustomSources());
    return updated;
  }, []);

  const handleRemoveCustomSource = useCallback((idOrUrl) => {
    moduleRegistry.removeCustomSource(idOrUrl);
    setExtensionCustomSources(moduleRegistry.getCustomSources());
  }, []);

  const handleTestCustomSource = useCallback(
    async (sourceOrUrls, { allowLocalhost = true } = {}) => {
      const urls = Array.isArray(sourceOrUrls)
        ? sourceOrUrls
        : [typeof sourceOrUrls === 'string' ? sourceOrUrls : sourceOrUrls?.url].filter(Boolean);
      const start = performance.now();
      const res = await fetchRegistryWithFallback(urls, { allowLocalhost });
      const latencyMs = Math.max(1, Math.round(performance.now() - start));
      if (!res.ok) {
        return { ok: false, latencyMs, count: 0, url: res.url, error: res.error || '连接失败' };
      }
      return {
        ok: true,
        latencyMs,
        count: Array.isArray(res.registry?.extensions) ? res.registry.extensions.length : 0,
        url: res.url,
        fallbackUsed: res.fallbackUsed,
        updatedAt: res.registry?.updatedAt || null,
      };
    },
    [fetchRegistryWithFallback]
  );

  const enabledDeviceExtensionCount = useMemo(() => {
    return Object.entries(extensionInstalledMap).filter(([id, st]) => {
      if (!st?.installed || !st?.enabled) return false;
      const seed =
        registryExtensions.find((e) => e.id === id) ||
        OFFICIAL_EXTENSION_REGISTRY.extensions.find((e) => e.id === id);
      const regMod = moduleRegistry.get(id);
      const extType = seed?.type || regMod?.manifest?.type;
      return !extType || extType === 'device';
    }).length;
  }, [extensionInstalledMap, registryExtensions]);

  useEffect(() => {
    window.__openGlobalSettings = (sec) => {
      setGlobalSettingsSection(sec || 'general');
      setShowGlobalSettings(true);
    };
  }, []);
  const [activeTab, setActiveTab] = useState(qs.get('tab') || 'trigger'); // 'lighting' | 'trigger' | 'keybinds' | 'advanced' | 'performance'
  const [triggerSubTab, setTriggerSubTab] = useState(qs.get('subtab') || 'trigger'); // 'trigger' | 'deadzone' | 'switch'
  const [isConnected, setIsConnected] = useState(false);
  const [device, setDevice] = useState(null);
  const [authorizedDevices, setAuthorizedDevices] = useState([]);
  const [showAddDeviceModal, setShowAddDeviceModal] = useState(qs.get('modal') === 'add');
  const [showDevLabModal, setShowDevLabModal] = useState(qs.get('modal') === 'devlab');
  const [showUsb3DriverModal, setShowUsb3DriverModal] = useState(false);
  const [isScanningDevices, setIsScanningDevices] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState(() => {
    if (qs.get('mock_force_update') === 'true') {
      return {
        hasUpdate: true,
        hasAppUpdate: true,
        hasLibUpdate: false,
        appForceUpdate: true,
        appFileSize: '78.4 MB',
        version: 'v1.3.1',
        appVersion: 'v1.3.1',
        libVersion: null,
        type: 'app',
        url: CNB_RELEASES_PAGE,
        appDownloadUrl: CNB_RELEASES_PAGE,
        libDownloadUrl: null,
        changelog: '• 迁移默认云端更新源至腾讯 CNB 高速国内通道\n• 修复关键协议兼容性问题并提升设备握手稳定性\n• 为确保后续在线更新正常，请升级至此版本',
      };
    }
    if (qs.get('mock_update') === 'true') {
      return {
        hasUpdate: true,
        hasAppUpdate: true,
        hasLibUpdate: false,
        appForceUpdate: false,
        appFileSize: '',
        version: 'v1.3.1',
        appVersion: 'v1.3.1',
        libVersion: null,
        type: 'app',
        url: 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases',
        appDownloadUrl: 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases',
        libDownloadUrl: null,
        changelog: '• 新增全软件悬浮提示安全三角与热区扩大优化\n• 优化 RT 稳定性档位说明与低占用主页更新提醒\n• 修复部分设备校准与板载配置同步问题',
      };
    }
    return null;
  });
  const [quickUpdateBusy, setQuickUpdateBusy] = useState(false);
  const [quickUpdateProgress, setQuickUpdateProgress] = useState(0);
  const [showUpdateHoverCard, setShowUpdateHoverCard] = useState(false);
  const [previewForceUpdate, setPreviewForceUpdate] = useState(false);
  const [forceUpdateError, setForceUpdateError] = useState('');

  const buildUpdateNoticePayload = useCallback((res) => {
    if (!res || (!res.hasAppUpdate && !res.hasLibUpdate)) return null;
    const hasApp = Boolean(res.hasAppUpdate);
    const hasLib = Boolean(res.hasLibUpdate);
    const rawVer = hasApp ? (res.cloudAppVersion || '最新版') : (res.cloudLibVersion || '最新版');
    const displayVer = hasApp && rawVer !== '最新版' && !/^v|^beta/i.test(String(rawVer))
      ? `v${rawVer}`
      : String(rawVer);
    const rawChangelog = hasApp
      ? (res.appChangelog || '包含连接稳定性优化、功能体验升级与已知问题修复')
      : (res.libChangelog || '收录最新磁轴外设 PCB 配列与轴体参数配置');
    return {
      hasUpdate: true,
      hasAppUpdate: hasApp,
      hasLibUpdate: hasLib,
      appForceUpdate: Boolean(hasApp && res.appForceUpdate),
      appFileSize: res.appFileSize || '',
      version: displayVer,
      appVersion: res.cloudAppVersion || null,
      libVersion: res.cloudLibVersion || null,
      type: hasApp ? 'app' : 'db',
      url: res.appDownloadUrl || res.libDownloadUrl || null,
      appDownloadUrl: res.appDownloadUrl || null,
      libDownloadUrl: res.libDownloadUrl || null,
      changelog: String(rawChangelog).trim(),
      libChangelog: res.libChangelog ? String(res.libChangelog).trim() : null,
      rawDbData: res.rawDbData && Array.isArray(res.rawDbData.profiles) ? res.rawDbData : null,
    };
  }, []);

  // 主页更新提醒偏好：开启时仅在启动后轻量拉取一次 manifest.json 并在主页顶部提示，不做任何后台下载或定时轮询
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState(() => {
    const saved = readStoredHubSettings();
    return saved?.autoUpdate !== undefined ? Boolean(saved.autoUpdate) : true;
  });
  const autoUpdateEnabledRef = useRef(autoUpdateEnabled);
  autoUpdateEnabledRef.current = autoUpdateEnabled;

  // 同步 Electron 主进程设置与设置弹窗的实时变更事件
  useEffect(() => {
    let active = true;
    const applyUpdatePrefs = (s) => {
      if (!active || !s || typeof s !== 'object') return;
      if (s.autoUpdate !== undefined) setAutoUpdateEnabled(Boolean(s.autoUpdate));
    };
    if (window.electronAPI?.getAppSettings) {
      window.electronAPI.getAppSettings().then((s) => applyUpdatePrefs(s)).catch(() => {});
    }
    const onHubSettingsChanged = (ev) => applyUpdatePrefs(ev?.detail);
    window.addEventListener('sparklink-hub-settings-changed', onHubSettingsChanged);
    return () => {
      active = false;
      window.removeEventListener('sparklink-hub-settings-changed', onHubSettingsChanged);
    };
  }, []);

  // 首页更新状态轻量探测（仅比对 manifest.json 版本号，绝不在后台自动下载任何安装包或数据库文件）
  const scanUpdateStatus = useCallback(async (isSilent = true) => {
    if (qs.get('mock_update') === 'true') return null;
    try {
      const res = await updaterService.checkBothVersions();
      const nextPayload = buildUpdateNoticePayload(res);
      setAvailableUpdate(nextPayload);
      return res;
    } catch (e) {
      if (!isSilent) console.error('[App] 更新检查异常:', e);
    }
    return null;
  }, [buildUpdateNoticePayload]);

  // 1. 仅在开启「主页更新提醒」时，启动后 1.5s 轻量比对一次清单（无定时轮询、无后台下载，省流量）
  useEffect(() => {
    if (!autoUpdateEnabled || qs.get('mock_update') === 'true') return undefined;
    let isMounted = true;
    const initialTimer = setTimeout(() => {
      if (isMounted) scanUpdateStatus(true);
    }, 1500);
    return () => {
      isMounted = false;
      clearTimeout(initialTimer);
    };
  }, [autoUpdateEnabled, scanUpdateStatus]);

  // 2. 监听更新中心手动检测 / 热更新数据库 / 导入离线包后的状态同步（直接复用检测结果，不额外发网络请求）
  useEffect(() => {
    const handleUpdateRefresh = (ev) => {
      const detail = ev?.detail;
      if (detail && (typeof detail.hasAppUpdate === 'boolean' || typeof detail.hasLibUpdate === 'boolean')) {
        setAvailableUpdate(buildUpdateNoticePayload(detail));
        return;
      }
      if (autoUpdateEnabledRef.current) {
        scanUpdateStatus(true);
      }
    };
    window.addEventListener('sparklink-update-status-refresh', handleUpdateRefresh);
    return () => {
      window.removeEventListener('sparklink-update-status-refresh', handleUpdateRefresh);
    };
  }, [buildUpdateNoticePayload, scanUpdateStatus]);

  // 从主页悬浮更新卡片直接发起更新（无需跳转设置页；更新页仍完整保留）
  const handleQuickUpdateFromPopover = useCallback(async (e) => {
    if (e) e.stopPropagation();
    if (!availableUpdate || quickUpdateBusy) return;
    setForceUpdateError('');
    setQuickUpdateBusy(true);
    setQuickUpdateProgress(0);
    try {
      if (availableUpdate.hasAppUpdate) {
        addToast({
          message: t('settings.downloadingUpdate', '正在下载新版驱动安装包，下载完成后将自动启动覆盖安装...'),
          type: 'info',
        });
        const targetUrl = availableUpdate.appDownloadUrl || availableUpdate.url || updaterService.getAppUpdateUrl();
        const res = await updaterService.performOnlineAppUpdate(
          targetUrl,
          (progress) => {
            setQuickUpdateProgress(progress?.percent || 0);
          },
          availableUpdate.appVersion || availableUpdate.version || ''
        );
        if (updaterService.getUpdateChannel() === 'beta' && availableUpdate.appVersion) {
          updaterService.recordInstalledBetaVersion(availableUpdate.appVersion);
        }
        if (res?.browserOpened) {
          addToast({
            message: t('settings.browserDownloadOpened', '已为您在浏览器打开最新安装包下载页面！'),
            type: 'success',
          });
        } else if (res && res.success === false) {
          const errText = res.error || '下载失败';
          setForceUpdateError(errText);
          addToast({
            message: t('settings.downloadFailed', { error: errText }),
            type: 'error',
          });
        }
      } else if (availableUpdate.hasLibUpdate) {
        const targetUrl = availableUpdate.libDownloadUrl || availableUpdate.url || updaterService.getDbUpdateUrl();
        const res = await updaterService.performOnlineDbUpdate(targetUrl, availableUpdate.rawDbData || null);
        const recheck = await updaterService.checkBothVersions({ dbUrl: '', appUrl: '' });
        setAvailableUpdate(buildUpdateNoticePayload(recheck));
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: recheck }));
        addToast({
          message: `外设适配库已更新至 ${res.libVersion || '最新版'}（共 ${res.count || 0} 款设备）`,
          type: 'success',
          duration: 3000,
        });
      }
    } catch (err) {
      const errText = err?.message || String(err);
      setForceUpdateError(errText);
      addToast({
        message: t('settings.downloadFailed', { error: errText }),
        type: 'error',
      });
    } finally {
      setQuickUpdateBusy(false);
    }
  }, [addToast, availableUpdate, buildUpdateNoticePayload, quickUpdateBusy, t]);

  // 3. 监听外设数据库与 PCB 适配热导入事件 (支持用户在开发者后台导入 PCB 适配文件后，当前连接设备 0 延迟实时切换到正确配列)
  useEffect(() => {
    const handleRegistryUpdated = (e) => {
      const updatedProfile = e.detail?.profile;
      if (!updatedProfile) return;
      
      const currentDev = keyboardService.device;
      if (
        currentDev &&
        currentDev.vendorId === updatedProfile.vendorId &&
        currentDev.productId === updatedProfile.productId
      ) {
        console.log('[App] 捕获当前连接设备适配热导入，立即动态应用真实配列与轴体:', updatedProfile.name);
        const pId = updatedProfile.id || updatedProfile.model || 'default';
        try {
          localStorage.removeItem(`sparklink_layout_override_${pId}`);
        } catch (err) {}
        setOverrideLayoutKey(null);
        setDeviceProfile(updatedProfile);
        keyboardService.deviceProfile = updatedProfile;
        keyboardService.emitChange();
        if (axisService) {
          axisService.loadAxisListForProfile(updatedProfile);
        }
      }
    };
    window.addEventListener('sparklink-registry-updated', handleRegistryUpdated);
    return () => window.removeEventListener('sparklink-registry-updated', handleRegistryUpdated);
  }, []);

  // 加入交流群 (1131310645)
  const handleJoinQQGroup = () => {
    const groupNum = '1131310645';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(groupNum);
      }
    } catch (e) {}
    addToast({
      message: `交流群号已复制：${groupNum}，欢迎加入交流！`,
      type: 'success',
      duration: 3500,
    });
    const qqUrl = 'https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI';
    if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
      window.electronAPI.openExternalUrl(qqUrl);
    } else {
      window.open(qqUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // USB 3.0 专用驱动提示交互逻辑
  const handleNeverRemindUsb3Driver = () => {
    try {
      localStorage.setItem('sparklink_usb3_prompt_dismissed', 'true');
    } catch (e) {}
    setShowUsb3DriverModal(false);
    addToast({ message: '已设置不再提醒 USB 3.0 驱动', type: 'info' });
  };

  const handleDownloadUsb3Driver = async () => {
    setShowUsb3DriverModal(false);
    if (window.electronAPI && typeof window.electronAPI.installUsb3Driver === 'function') {
      try {
        const res = await window.electronAPI.installUsb3Driver({ brand: 'sparklink' });
        if (res && (res.success || res.ok)) {
          addToast({ message: res.message || '星闪 16K/32K 驱动安装程序已启动，请按提示完成安装并在安装后重新插拔设备', type: 'success' });
          return;
        }
      } catch (e) {
        console.warn('调起本地 3.0 驱动安装失败:', e);
      }
    }
    const downloadUrl = 'https://www.xsyd.top/v2-app/exe/EnhanceHidUSB_V140-Cm5NvLzR.exe';
    if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
      await window.electronAPI.openExternalUrl(downloadUrl);
    } else {
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = 'EnhanceHidUSB_V140.exe';
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    addToast({ message: '正在调起专用 3.0 驱动下载，安装后请重新插拔设备', type: 'info' });
  };

  // ==================== 首次安装 / 大版本更新免责声明与风险提示 ====================
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [appVersionInfo, setAppVersionInfo] = useState({ version: FALLBACK_APP_VERSION, channel: 'release', isBeta: false });

  useEffect(() => {
    let isMounted = true;
    const checkDisclaimer = async () => {
      try {
        let ver = FALLBACK_APP_VERSION;
        let isBeta = false;
        let channel = 'release';

        if (window.electronAPI && typeof window.electronAPI.getDisclaimerStatus === 'function') {
          const res = await window.electronAPI.getDisclaimerStatus();
          if (!isMounted) return;
          ver = res?.version || ver;
          isBeta = !!res?.isBeta;
          channel = res?.channel || (isBeta ? 'beta' : 'release');
          setAppVersionInfo({ version: ver, channel, isBeta });

          // 核心修复：同步通知 updaterService，确保全局设置、更新中心与标题栏严格对齐真实生效的 Beta 版本与渠道
          updaterService.setRuntimeVersionInfo({ version: ver, channel, isBeta });

          if (!res?.accepted) {
            setShowDisclaimerModal(true);
            return;
          }
        } else {
          // 浏览器 / 开发环境降级策略
          const localChannel = localStorage.getItem('sparklink_hub_channel') || 'release';
          isBeta = localChannel === 'beta' || /beta|alpha|rc/i.test(ver);
          channel = isBeta ? 'beta' : 'release';
          setAppVersionInfo({ version: ver, channel, isBeta });

          const storageKey = `disclaimer_accepted_v${ver}_${channel}`;
          const accepted = localStorage.getItem(storageKey);
          if (!accepted) {
            setShowDisclaimerModal(true);
            return;
          }
        }
      } catch (err) {
        console.error('[Disclaimer] 状态检测异常:', err);
      }
    };
    checkDisclaimer();
    return () => { isMounted = false; };
  }, []);

  const handleAcceptDisclaimer = async () => {
    try {
      if (window.electronAPI && typeof window.electronAPI.setDisclaimerAccepted === 'function') {
        await window.electronAPI.setDisclaimerAccepted({
          version: appVersionInfo.version,
          channel: appVersionInfo.channel,
        });
      }
    } catch (e) {
      console.error('[Disclaimer] 保存免责状态失败:', e);
    }
    try {
      const storageKey = `disclaimer_accepted_v${appVersionInfo.version}_${appVersionInfo.channel}`;
      localStorage.setItem(storageKey, JSON.stringify({
        version: appVersionInfo.version,
        channel: appVersionInfo.channel,
        acceptedAt: new Date().toISOString()
      }));
    } catch (e) {}

    setShowDisclaimerModal(false);
  };

  const handleDeclineDisclaimer = () => {
    // 拒绝免责声明：直接通过 IPC 彻底退出应用，不保存任何同意记录
    if (window.electronAPI && typeof window.electronAPI.quitApp === 'function') {
      window.electronAPI.quitApp();
    } else {
      try {
        window.close();
      } catch (e) {}
    }
  };

  // 全局快捷键：Ctrl+Alt+Shift+D 唤起开发者硬件实验室后台
  useEffect(() => {
    const handleDevShortcut = (e) => {
      if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setShowDevLabModal((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleDevShortcut);
    window.__triggerUsb3Prompt = () => setShowUsb3DriverModal(true);
    return () => {
      window.removeEventListener('keydown', handleDevShortcut);
      delete window.__triggerUsb3Prompt;
    };
  }, []);

  // 主页及全局自主检索已连接的设备：
  // 1. 调用 WebHID 原生枚举已授权硬件；
  // 2. 自动匹配星闪方案与客制化 PCB；
  // 3. 若有可用设备且尚未握手，自主尝试静默连接首个设备；
  // 4. 实时更新主页设备卡片列表。
  const refreshAuthorizedDevices = async (silentlyConnect = true) => {
    if (keyboardService.isResettingRate) {
      return;
    }
    try {
      setIsScanningDevices(true);
      // 仅枚举真实可连接且可配置的星闪硬件（验证在线句柄、厂商接口与有效 SN，剔除离线/不可配置设备）
      let list = await keyboardService.listConnectableDevices();

      // 如果当前尚未授权，但在支持免弹窗的 Electron 下静默尝试请求星闪设备授权
      if (
        (!list || list.length === 0) &&
        !keyboardService._lastScanDeferred &&
        !keyboardService.isResettingRate &&
        typeof navigator.hid?.requestDevice === 'function'
      ) {
        try {
          const req = await navigator.hid.requestDevice({ filters: SPARKLINK_HID_FILTERS });
          if (req && req.length > 0) {
            list = await keyboardService.listConnectableDevices();
          }
        } catch (e) {}
      }

      if (
        keyboardService.isResettingRate ||
        (keyboardService._lastScanDeferred && (!list || list.length === 0))
      ) {
        return;
      }

      if (keyboardService._lastScanDeferred && list.length > 0) {
        setAuthorizedDevices((prev) => {
          const merged = [...list];
          for (const prevDev of prev || []) {
            if (
              prevDev &&
              !merged.some(
                (m) =>
                  (m.id && prevDev.id && m.id === prevDev.id) ||
                  (m.vendorId === prevDev.vendorId && m.productId === prevDev.productId)
              )
            ) {
              merged.push(prevDev);
            }
          }
          return merged;
        });
      } else {
        setAuthorizedDevices(list);
      }

      // 若检索到了真实可连接的硬件设备：自动对应已建库默认方案并尝试连接，无需手动去添加页面挑选
      if (list.length > 0) {
        const preferred = list[0];
        const preferredName = preferred.hardwareName || preferred.usbProductName || preferred.productName || preferred.displayName;
        const matched = findMatchedEcosystemProduct(preferred.vendorId, preferred.productId, preferredName);
        if (matched && (!deviceProfile || deviceProfile.id === 'default_device' || deviceProfile.id === 'generic_sparklink_kb')) {
          const baseProfile = DEVICE_PROFILES[matched.profileId] || DEVICE_PROFILES.GENERIC_KEYBOARD;
          setDeviceProfile({
            ...baseProfile,
            id: matched.id,
            name: matched.name,
            model: matched.model,
            layoutName: matched.layoutName || baseProfile.layoutName,
            maxPollingRate: matched.maxPollingRate || baseProfile.maxPollingRate,
            vendorId: preferred.vendorId,
            productId: preferred.productId,
          });
        }

        if (silentlyConnect && !keyboardService.connected) {
          if (keyboardService.isResettingRate) {
            console.log('[SparkLink AutoScan] 正在回报率自愈重连序列中，跳过此轮外部自动连接');
          } else {
            console.log('[SparkLink AutoScan] 主页自主检索到真实可连接设备，正在自动握手:', preferredName);
            keyboardService.autoConnect(preferred.hidDevice || preferred).then((ok) => {
              if (ok) refreshAuthorizedDevices(false);
            }).catch(() => {});
          }
        }
      }

      // 同步发现多品牌扩展已连接的真实外设（迈从 GT 75 键盘、A5 V3 Ultra+ 鼠标、MagDock 底座等）
      refreshExtensionDevicesRef.current?.({ allowRequestAuth: !silentlyConnect }).catch?.(() => {});

      // 托盘设备列表统一由 trayBatteryService.setBaseDevices（聚合星闪 + 多品牌扩展 + 实时电量 + 演示预览）单源推送，
      // 避免此处定时扫描在仅连接扩展外设时先发空列表造成右键弹窗瞬间塌缩闪烁。
    } catch (e) {
      console.warn('检索已连接设备失败:', e);
    } finally {
      setIsScanningDevices(false);
    }
  };

  // 手动载入与绑定指定星闪产品档案 (支持未兼容第三方 PCB 一键强制进入驱动)
  const handleSelectManualProfile = (manualProfile, boundDevice) => {
    setDeviceProfile(manualProfile);
    if (boundDevice) {
      keyboardService.autoConnect(boundDevice).then(() => {
        refreshAuthorizedDevices(false);
      });
    }
    setCurrentView('device');
  };

  // ── 硬件出厂参数与 SN 码状态 ──
  const [hardwareInfo, setHardwareInfo] = useState(null);
  const [hardwareFeatures, setHardwareFeatures] = useState(null);
  const [hardwareProtocol, setHardwareProtocol] = useState(null);
  const [discoveredDevicesList, setDiscoveredDevicesList] = useState([]);
  const [showDeviceDropdown, setShowDeviceDropdown] = useState(false);
  const sidebarRef = useRef(null);
  const deviceSwitchTriggerRef = useRef(null);
  const deviceSwitchMenuRef = useRef(null);
  const [deviceSwitchPos, setDeviceSwitchPos] = useState({ top: 180, left: 16, width: 184 });
  useEffect(() => {
    if (!showDeviceDropdown) return undefined;
    const updateDeviceDropdownPos = () => {
      const rect = deviceSwitchTriggerRef.current?.getBoundingClientRect?.();
      if (!rect || typeof window === 'undefined') return;
      const width = Math.max(184, Math.round(rect.width));
      setDeviceSwitchPos({
        top: Math.round(rect.bottom + 6),
        left: Math.round(Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))),
        width,
      });
    };
    const handlePointerDown = (e) => {
      const target = e.target;
      if (deviceSwitchTriggerRef.current?.contains(target) || deviceSwitchMenuRef.current?.contains(target)) {
        return;
      }
      setShowDeviceDropdown(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowDeviceDropdown(false);
    };
    updateDeviceDropdownPos();
    window.addEventListener('resize', updateDeviceDropdownPos);
    window.addEventListener('scroll', updateDeviceDropdownPos, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updateDeviceDropdownPos);
      window.removeEventListener('scroll', updateDeviceDropdownPos, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showDeviceDropdown]);
  const [showHwInfoModal, setShowHwInfoModal] = useState(false);
  const [snCopied, setSnCopied] = useState(false);

  // ── 设备隔离作用域 Key（严格按机型与物理配列进行双重物理隔离，彻底解决 64 / 68 / 75 / 80 等不同键盘间本地方案与配置串扰问题） ──
  const currentDeviceScopeKey = React.useMemo(() => {
    const profileKey = (deviceProfile?.id && deviceProfile.id !== 'generic_sparklink_kb' && deviceProfile.id !== 'default_device')
      ? String(deviceProfile.id).toLowerCase()
      : (device?.productId ? `dev_${Number(device.productId).toString(16).padStart(4, '0')}` : 'default');

    // 强隔离物理配列维度 (如 64 / 68 / 75 / 80 等)
    const layout = (overrideLayoutKey || deviceProfile?.layout || (KEY_COUNT ? `${KEY_COUNT}` : '64')).toLowerCase();
    const sn = (hardwareInfo?.sn || device?.sn || '').toString().trim();
    const hasValidSn = sn && sn !== '00000000' && sn !== 'unknown' && sn !== 'undefined';

    let scope = `profile_${profileKey}_lay_${layout}`;
    if (hasValidSn) {
      scope += `_sn_${sn}`;
    }
    return scope;
  }, [deviceProfile?.id, deviceProfile?.layout, device?.productId, device?.sn, hardwareInfo?.sn, overrideLayoutKey, KEY_COUNT]);

  // 从键盘芯片与底层硬件描述符读取真实设备名称 (优先真实芯片硬件上报，绝不被数据库预设覆盖)
  const chipDeviceName = React.useMemo(() => {
    return resolveHardwareDeviceName({
      hardwareInfo,
      device,
      profile: deviceProfile,
      fallback: '客制化方案键盘',
    });
  }, [hardwareInfo, device, deviceProfile]);

  // 硬件 SN 码与星闪通讯凭证验证门禁：读不出 SN 码或 SN 为 00000 的设备，走不了星闪通讯，坚决不显示已连接！
  const rawSn = hardwareInfo?.sn || device?.serialNumber || '';
  const hasValidSn = isValidSparkLinkSN(rawSn);
  const shortSn = hasValidSn ? (rawSn.length > 16 ? `${rawSn.slice(0, 16)}...` : rawSn) : '--';
  const effectiveIsConnected = isConnected && hasValidSn;

  // 扫描与可切换的星闪设备集合：仅保留当前真实连接与可连接探针通过的硬件（绝不虚构 default_device）
  const allSwitchableDevices = React.useMemo(() => {
    return buildSwitchableDevicesList({
      effectiveIsConnected,
      device,
      authorizedDevices,
    });
  }, [effectiveIsConnected, device, authorizedDevices]);

  // 首页平铺设备集合：【核心】只展示当前真实可连接且可配置的星闪硬件！
  // 严禁将未连接、探针超时、无有效 SN 或历史残留设备作为卡片塞入首页！
  const homeDisplayDevices = React.useMemo(() => {
    const list = [];
    const seen = new Set();
    const add = (d) => {
      if (!d) return;
      const key = `${d.vendorId}_${d.productId}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(d);
      }
    };

    const sparklinkEnabled = !emptyShellMode || moduleRegistry.isEnabled('sparklink-keyboard');

    // 1. 当前已经握手连接的真实设备 (确保在线且通过出厂 SN 码星闪通讯验证；0 驱动纯空壳未装星闪扩展时跳过)
    if (sparklinkEnabled && effectiveIsConnected && device) {
      const hwName = resolveHardwareNameOnly({ hardwareInfo, device });
      const resolvedChipName = resolveHardwareDeviceName({
        hardwareInfo,
        device,
        profile: deviceProfile,
        fallback: chipDeviceName,
      });
      const regProf = customDeviceRegistry?.getProfile ? customDeviceRegistry.getProfile(device.vendorId, device.productId) : null;
      const matchedProd = findMatchedEcosystemProduct(device.vendorId, device.productId, resolvedChipName);
      const isRealSpecific = (regProf ? customDeviceRegistry.isSpecificProfile(regProf) : false) || !!matchedProd?.isSpecific;
      const effBrand = isRealSpecific ? (device.brand || regProf?.brand || deviceProfile?.brand || matchedProd?.brand || '客制化方案') : '客制化方案';
      const effModel = hwName || (isRealSpecific ? (device.model || regProf?.model || deviceProfile?.model || matchedProd?.model || '客制化方案键盘') : '客制化方案键盘');
      const effLayout = (regProf?.layoutName || deviceProfile?.layoutName || matchedProd?.layoutName || '标准配列').replace(/[\(（][^()（）]*?(如|例如)[^()（）]*?[\)）]/g, '').trim();

      add({
        id: device.id || `${device.vendorId}:${device.productId}`,
        hidDevice: device,
        vendorId: device.vendorId || deviceProfile?.vendorId || 0x1ca6,
        productId: device.productId || deviceProfile?.productId || 0x1c24,
        hardwareInfo,
        hardwareName: hwName,
        usbProductName: (device.productName || '').replace(/\0/g, '').trim(),
        displayName: resolvedChipName,
        productName: resolvedChipName,
        brand: effBrand,
        model: effModel,
        profile: deviceProfile,
        maxRate: deviceProfile?.maxPollingRate || 8000,
        layoutName: effLayout,
        connectionLabel: deviceProfile?.connectionLabel || 'USB 极速有线',
        isOfficial: true,
        connectable: true,
        connected: true,
      });
    }

    // 2. 仅纳入探针验证通过 (`connectable === true`) 且受支持的真实星闪硬件（纯空壳未装星闪扩展时跳过）
    if (sparklinkEnabled) (authorizedDevices || []).forEach((d) => {
      if (d && d.connectable === true && isSupportedSparklinkDevice(d.vendorId, d.productId)) {
        const isThisConnected = (effectiveIsConnected && (
          (device && d.vendorId === device.vendorId && d.productId === device.productId) ||
          (deviceProfile && d.vendorId === deviceProfile.vendorId && d.productId === deviceProfile.productId)
        ));

        const regProf = customDeviceRegistry?.getProfile ? customDeviceRegistry.getProfile(d.vendorId, d.productId) : null;
        const hwName = resolveHardwareNameOnly({ hardwareInfo: d.hardwareInfo, device: d, hidDevice: d.hidDevice });
        const matchedProduct = findMatchedEcosystemProduct(d.vendorId, d.productId, hwName || d.productName || d.displayName);
        const resolvedProfile = regProf || (matchedProduct ? (DEVICE_PROFILES[matchedProduct.profileId] || d.profile) : d.profile);
        const resolvedName = resolveHardwareDeviceName({
          hardwareInfo: d.hardwareInfo,
          device: d,
          hidDevice: d.hidDevice,
          profile: resolvedProfile,
          matchedProduct,
          fallback: d.displayName || '客制化方案键盘',
        });
        const effBrand = d.brand || regProf?.brand || matchedProduct?.brand || resolvedProfile?.brand || '';
        const effModel = hwName || d.model || regProf?.model || matchedProduct?.model || resolvedProfile?.model || '';
        const effLayout = (regProf?.layoutName || matchedProduct?.layoutName || resolvedProfile?.layoutName || d.layoutName || '标准配列').replace(/[\(（][^()（）]*?(如|例如)[^()（）]*?[\)）]/g, '').trim();

        add({
          ...d,
          hardwareName: hwName,
          displayName: resolvedName,
          productName: resolvedName,
          brand: effBrand,
          model: effModel,
          profile: resolvedProfile,
          layoutName: effLayout,
          connected: !!isThisConnected,
        });
      }
    });

    // 2.5 纳入已启用多品牌设备扩展真实发现的硬件（如迈从 GT 75、A5 V3 Ultra+ 及伴随 MagDock 底座）
    (liveExtensionDevices || []).forEach((extDev) => {
      if (!extDev) return;
      if (extDev.extensionId && !moduleRegistry.isEnabled(extDev.extensionId)) return;
      const eKey = extDev.deviceKey || `${extDev.extensionId}:${extDev.vendorId}_${extDev.productId}`;
      if (!seen.has(eKey)) {
        seen.add(eKey);
        list.push(extDev);
      }
    });

    // 3. 当启用多品牌模拟预览（或 URL ?mock_hub=1）时，合并已启用设备模块的脱敏 mockDevices
    if (demoMockHubEnabled) {
      const enabledMods = moduleRegistry.getEnabledDeviceModules();
      const previewMods =
        enabledMods.length > 0
          ? enabledMods
          : moduleRegistry.getAll().filter((m) => m?.manifest?.type === 'device');
      const mockList = deviceHubManager.getMockDevices(previewMods);
      mockList.forEach((m) => {
        if (!m) return;
        const mKey = m.deviceKey || `${m.extensionId}:${m.vendorId}_${m.productId}`;
        if (!seen.has(mKey)) {
          seen.add(mKey);
          list.push({
            ...m,
            id: m.deviceKey || mKey,
            brand: m.vendorName || m.brand || '',
            model: m.displayName || m.model || '',
            layoutName: m.layoutLabel || m.layoutName || '',
            maxRate: m.maxPollingRate !== undefined ? m.maxPollingRate : 8000,
            connectionLabel:
              m.connectionLabel ||
              (m.connectionMode === '2.4g'
                ? '2.4G 无线'
                : (m.connectionMode === 'bluetooth' || m.connectionMode === 'ble')
                  ? 'BLE 蓝牙'
                  : 'USB 极速有线'),
            connectable: true,
            connected: true,
            isMock: true,
          });
        }
      });
    }

    return list;
  }, [effectiveIsConnected, device, hardwareInfo, deviceProfile, chipDeviceName, authorizedDevices, liveExtensionDevices, demoMockHubEnabled, emptyShellMode, extensionRevision]);

  // 同步真实设备及真实电量元数据到任务栏电量服务（严格过滤 mock，纯有线保持 hasBattery: false）
  useEffect(() => {
    const baseList = (homeDisplayDevices || []).map((d) => ({
      id: d.id || d.deviceKey || `${d.vendorId}:${d.productId}`,
      deviceKey: d.deviceKey || d.id || `${d.vendorId}:${d.productId}`,
      name:
        d.hardwareName ||
        d.displayName ||
        d.model ||
        resolveHardwareDeviceName({
          hardwareInfo: d.hardwareInfo,
          device: d,
          hidDevice: d.hidDevice,
          profile: d.profile,
          fallback: d.name || d.productName,
        }),
      connected: Boolean(d.connected !== false),
      connectionMode: d.connectionMode || '',
      connectionLabel: d.connectionLabel || '',
      hasBattery: d.hasBattery === true,
      batteryPercent:
        d.hasBattery === true && Number.isInteger(d.batteryPercent)
          ? d.batteryPercent
          : null,
      charging: Boolean(d.charging || d.isCharging),
      isMock: Boolean(d.isMock),
    }));
    trayBatteryService.setBaseDevices(baseList);
  }, [homeDisplayDevices]);

  const handleEnableTrayBatteryPlugin = useCallback(async () => {
    if (extensionInstalledMap['feat-tray-battery']?.installed) {
      handleToggleExtension('feat-tray-battery', true);
    } else {
      await handleInstallExtension('feat-tray-battery');
      handleToggleExtension('feat-tray-battery', true);
    }
    addToast({ message: '已启用「任务栏电量与低电联动」插件', type: 'success' });
  }, [extensionInstalledMap, handleInstallExtension, handleToggleExtension, addToast]);

  const handleEnableOpenRgbPlugin = useCallback(async () => {
    if (extensionInstalledMap['feat-openrgb-bridge']?.installed) {
      handleToggleExtension('feat-openrgb-bridge', true);
    } else {
      await handleInstallExtension('feat-openrgb-bridge');
      handleToggleExtension('feat-openrgb-bridge', true);
    }
    addToast({ message: '已启用「OpenRGB 机箱神光桥接」插件', type: 'success' });
  }, [extensionInstalledMap, handleInstallExtension, handleToggleExtension, addToast]);

  const handleEnableGameLinkagePlugin = useCallback(async () => {
    if (extensionInstalledMap['feat-game-linkage']?.installed) {
      handleToggleExtension('feat-game-linkage', true);
    } else {
      await handleInstallExtension('feat-game-linkage');
      handleToggleExtension('feat-game-linkage', true);
    }
    addToast({ message: '已启用「游戏安全联动扩展」子插件', type: 'success' });
  }, [extensionInstalledMap, handleInstallExtension, handleToggleExtension, addToast]);

  const handleEnableRazerChromaPlugin = useCallback(async () => {
    if (extensionInstalledMap['feat-razer-chroma']?.installed) {
      handleToggleExtension('feat-razer-chroma', true);
    } else {
      await handleInstallExtension('feat-razer-chroma');
      handleToggleExtension('feat-razer-chroma', true);
    }
    addToast({ message: '已启用「雷蛇 Chroma 灯光桥接」插件', type: 'success' });
  }, [extensionInstalledMap, handleInstallExtension, handleToggleExtension, addToast]);

  const handleEnableRgbNetworkPlugin = useCallback(async () => {
    if (extensionInstalledMap['feat-rgb-network']?.installed) {
      handleToggleExtension('feat-rgb-network', true);
    } else {
      await handleInstallExtension('feat-rgb-network');
      handleToggleExtension('feat-rgb-network', true);
    }
    addToast({ message: '已启用「局域网灯具与 DDP/E1.31 桥接」插件', type: 'success' });
  }, [extensionInstalledMap, handleInstallExtension, handleToggleExtension, addToast]);

  const [activeProfile, setActiveProfile] = useState('board1');
  const [sparklinkLightingSubTab, setSparklinkLightingSubTab] = useState('onboard');
  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const selectedKeysRef = useRef(new Set());
  // 门禁标志：选中按键或回填参数时置为 true，防止 UI 初始默认值反向下发覆盖硬件真实参数
  const isSelectingKeyRef = useRef(false);
  const syncPanelFromKeyRef = useRef(null);
  const triggerAutoSyncTimerRef = useRef(null);
  const refreshHardwarePerKeySwitchesRef = useRef(null);

  // 严格区分「程序回填」与「用户手动调节」：只有用户在最底下的触发配置区域手动调节完设置，才允许同步新数值写入硬件！
  const [isUserManualEditingTrigger, setIsUserManualEditingTrigger] = useState(false);
  const isUserManualEditingTriggerRef = useRef(false);

  const notifyUserManualEdit = useCallback(() => {
    isSelectingKeyRef.current = false;
    isUserManualEditingTriggerRef.current = true;
    setIsUserManualEditingTrigger(true);
  }, []);

  const clearUserManualEdit = useCallback(() => {
    isUserManualEditingTriggerRef.current = false;
    setIsUserManualEditingTrigger(false);
  }, []);
  
  // 维护各页面独立的按键选择集合，页面切换时互不污染继承；再次切回时恢复各自页面的历史选择
  const tabSelectedKeysMapRef = useRef({
    trigger: new Set(),
    keybinds: new Set(),
    lighting: new Set(),
    advanced: new Set(),
    performance: new Set(),
    macro: new Set(),
    settings: new Set(),
  });

  const handleTabChange = useCallback((newTab) => {
    if (newTab === activeTab) {
      // 哪怕当前已在触发配置页面，用户再次点击侧边栏【触发配置】，也探测刷新一次
      if (newTab === 'trigger' && isConnected) {
        refreshHardwarePerKeySwitchesRef.current?.(false);
      }
      return;
    }
    clearUserManualEdit();
    // 1. 保存离开页面的按键选中集合
    tabSelectedKeysMapRef.current[activeTab] = new Set(selectedKeysRef.current || selectedKeys);
    // 2. 恢复进入页面的按键选中集合 (若目标页面此前没有独立选中，则为空 Set，绝对不继承上一页面的全选或多选)
    const restored = tabSelectedKeysMapRef.current[newTab] || new Set();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }
    const nextSet = new Set(restored);
    selectedKeysRef.current = nextSet;
    setSelectedKeys(nextSet);
    if (newTab === 'trigger' && restored.size > 0 && syncPanelFromKeyRef.current) {
      const firstKey = Array.from(restored)[0];
      syncPanelFromKeyRef.current(firstKey);
    } else {
      setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
    }
    setActiveTab(newTab);
    // 每次进入「触发配置」都主动回读一次板载真实参数，
    // 保证在官网驱动里改完参数后，切回本页面即可看到真实值
    if (newTab === 'trigger' && isConnected) {
      setTimeout(() => refreshHardwarePerKeySwitchesRef.current?.(false), 260);
    }
  }, [activeTab, selectedKeys, clearUserManualEdit, isConnected]);

  useEffect(() => {
    selectedKeysRef.current = selectedKeys;
    tabSelectedKeysMapRef.current[activeTab] = selectedKeys;
  }, [selectedKeys, activeTab]);

  // 改键拖拽高亮按键 ID
  const [dragOverKeyId, setDragOverKeyId] = useState(null);
  
  // RT 及触发参数
  const [actuationPoint, setActuationPoint] = useState(0.40);
  const [rtEnabled, setRtEnabled] = useState(true);
  const [rtPress, setRtPress] = useState(0.005);
  const [rtRelease, setRtRelease] = useState(0.005);
  const [deadzone, setDeadzone] = useState(0.04);
  const [bottomDeadzone, setBottomDeadzone] = useState(0.05);
  const [separateDeadzone, setSeparateDeadzone] = useState(true); // 是否开启单独调节顶部与底部死区
  const [stabilityModeEnabled, setStabilityModeEnabled] = useState(false); // 隐藏式防误触死区保底 (0.10mm)
  const stabilityModeEnabledRef = useRef(false);
  stabilityModeEnabledRef.current = stabilityModeEnabled;
  const [rtStabilityEnabled, setRtStabilityEnabled] = useState(false); // RT 稳定性 1~15 级软件复合档位
  const [rtStabilityValue, setRtStabilityValue] = useState(5);
  const rtStabilityRef = useRef({ enabled: false, level: 5 });
  rtStabilityRef.current = { enabled: rtStabilityEnabled, level: rtStabilityValue };
  const [shakeFilter, setShakeFilter] = useState(true);
  const [antiGhosting, setAntiGhosting] = useState(true);
  const [showAntiGhostingTip, setShowAntiGhostingTip] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('showTip') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [furyMode, setFuryMode] = useState(() => {
    try {
      const saved = localStorage.getItem('sparklink_fury_mode');
      return saved === 'true';
    } catch (e) {
      return false;
    }
  });
  const furyModeRef = useRef(furyMode);
  const userDisabledFuryRef = useRef(false);
  const hasHydratedFuryForDeviceRef = useRef(false);

  useEffect(() => {
    furyModeRef.current = furyMode;
  }, [furyMode]);

  const updateFuryMode = useCallback((val) => {
    furyModeRef.current = val;
    setFuryMode(val);
    try {
      localStorage.setItem('sparklink_fury_mode', val ? 'true' : 'false');
      const pId = deviceProfile?.id || deviceProfile?.model;
      if (pId) {
        localStorage.setItem(`sparklink_fury_mode_${pId}`, val ? 'true' : 'false');
      }
    } catch (e) {}
  }, [deviceProfile]);

  // 当设备切换时，恢复该设备的高性能模式状态并重置单设备自动激活标记
  useEffect(() => {
    if (!deviceProfile) return;
    userDisabledFuryRef.current = false;
    hasHydratedFuryForDeviceRef.current = false;
    const pId = deviceProfile.id || deviceProfile.model;
    try {
      const saved = localStorage.getItem(`sparklink_fury_mode_${pId}`);
      if (saved !== null) {
        const nextVal = saved === 'true';
        furyModeRef.current = nextVal;
        setFuryMode(nextVal);
      }
    } catch (e) {}
  }, [deviceProfile]);

  const [rtPressPrecision, setRtPressPrecision] = useState(() => loadRtPrecision('press', '0.01mm'));
  const [rtReleasePrecision, setRtReleasePrecision] = useState(() => loadRtPrecision('release', '0.01mm'));

  // 解析并动态计算 RT 精度与滑块最小值 / 步长 (由高性能模式和精度档位共同决定)
  // 当选 0.1mm 或 0.01mm 时，最小 rt 也是 0.1mm 或 0.01mm；只有打开高性能模式才会解锁 0.005mm 与 0.001mm 最高精度
  const parsePrecisionVal = (precStr) => {
    if (precStr === '0.1mm') return 0.1;
    if (precStr === '0.01mm') return 0.01;
    if (precStr === '0.005mm') return 0.005;
    if (precStr === '0.001mm') return 0.001;
    return 0.01;
  };

  const activePressStep = useMemo(() => {
    if (furyMode || (rtPress !== null && rtPress <= 0.005 && rtPress > 0)) {
      return parsePrecisionVal(rtPressPrecision);
    }
    if (rtPressPrecision === '0.001mm' || rtPressPrecision === '0.005mm') {
      return 0.01;
    }
    return parsePrecisionVal(rtPressPrecision);
  }, [furyMode, rtPress, rtPressPrecision]);
  const minRtPress = activePressStep;

  const activeReleaseStep = useMemo(() => {
    if (furyMode || (rtRelease !== null && rtRelease <= 0.005 && rtRelease > 0)) {
      return parsePrecisionVal(rtReleasePrecision);
    }
    if (rtReleasePrecision === '0.001mm' || rtReleasePrecision === '0.005mm') {
      return 0.01;
    }
    return parsePrecisionVal(rtReleasePrecision);
  }, [furyMode, rtRelease, rtReleasePrecision]);
  const minRtRelease = activeReleaseStep;

  // 当关闭高性能模式时，如果精度停留在 0.001mm 或 0.005mm 且当前未选中超高精度按键，才降级回 0.01mm
  useEffect(() => {
    if (!furyMode) {
      if (isSelectingKeyRef.current) return;
      if ((rtPress !== null && rtPress <= 0.005 && rtPress > 0) || (rtRelease !== null && rtRelease <= 0.005 && rtRelease > 0)) return;
      if (rtPressPrecision === '0.001mm' || rtPressPrecision === '0.005mm') {
        setRtPressPrecision('0.01mm');
      }
      if (rtReleasePrecision === '0.001mm' || rtReleasePrecision === '0.005mm') {
        setRtReleasePrecision('0.01mm');
      }
    }
  }, [furyMode, rtPress, rtRelease, rtPressPrecision, rtReleasePrecision]);

  // 当精度或最小 RT 变化时，如果当前 RT 小于最小值，自动修正向上对齐（按键点选回填期间绝对不截断）
  useEffect(() => {
    if (isSelectingKeyRef.current) return;
    // 如果 rtPress <= 0，无论是否开启高性能模式，都必须恢复到合法的最小有效灵敏度，杜绝显示 0.00mm
    if (rtPress <= 0) {
      setRtPress(minRtPress || (furyMode ? 0.005 : 0.01));
      return;
    }
    if (furyMode || rtPress <= 0.005) return;
    if (rtPress < minRtPress) {
      setRtPress(minRtPress);
    }
  }, [furyMode, minRtPress, rtPress]);

  useEffect(() => {
    if (isSelectingKeyRef.current) return;
    // 如果 rtRelease <= 0，无论是否开启高性能模式，都必须恢复到合法的最小有效灵敏度，杜绝显示 0.00mm
    if (rtRelease <= 0) {
      setRtRelease(minRtRelease || (furyMode ? 0.005 : 0.01));
      return;
    }
    if (furyMode || rtRelease <= 0.005) return;
    if (rtRelease < minRtRelease) {
      setRtRelease(minRtRelease);
    }
  }, [furyMode, minRtRelease, rtRelease]);

  // 最小触发行程 (AP / 首次触发行程) 与步进（根据键盘 SKU 及高性能模式动态决定，对齐官网规格 0.01mm ~ 0.001mm）
  const minActuationPoint = useMemo(() => {
    return getMinActuationPoint(deviceProfile, furyMode);
  }, [deviceProfile, furyMode]);

  const activeActuationStep = minActuationPoint < 0.01 ? 0.001 : 0.01;

  useEffect(() => {
    if (isSelectingKeyRef.current) return;
    if (actuationPoint < minActuationPoint) {
      setActuationPoint(minActuationPoint);
    }
  }, [minActuationPoint, actuationPoint]);
  // 「连续快速触发」—— 江湾官方 2026-10-13 公告：AE64-MAX 0.04 版固件起支持，
  // 打开后 RT 行程中也支持连续快速触发。显示范围由机型能力位 features.continuousRt 决定。
  const [continuousRt, setContinuousRt] = useState(true);
  const [liveTravels, setLiveTravels] = useState({});

  // ── 迈从式三种参数预览界面状态 ('ap': 触发键程 | 'rt': 快速触发 | 'deadzone': 死区) ──
  const [paramPreviewMode, setParamPreviewMode] = useState('ap');
  const [perKeyPerformances, setPerKeyPerformances] = useState({});
  const [hoveredKeyTooltip, setHoveredKeyTooltip] = useState(null);

  // 首次硬件全键回读时，如存在 <= 0.005mm 极细参数且用户未手动关闭高性能模式，则按需自动激活一次（绝不覆盖用户手动关闭操作）
  useEffect(() => {
    if (!perKeyPerformances || Object.keys(perKeyPerformances).length === 0) return;
    const hasUltra = Object.values(perKeyPerformances).some((p) => hasUltraPrecisionPerformance(p));
    if (
      shouldAutoEnableFuryMode({
        hasUltraPrecision: hasUltra,
        currentFuryMode: furyModeRef.current,
        userDisabledFury: userDisabledFuryRef.current,
        alreadyHydrated: hasHydratedFuryForDeviceRef.current,
      })
    ) {
      updateFuryMode(true);
    }
    hasHydratedFuryForDeviceRef.current = true;
  }, [perKeyPerformances, updateFuryMode]);

  // 页面切换时智能联动预览显示模式
  useEffect(() => {
    if (triggerSubTab === 'deadzone') {
      setParamPreviewMode('deadzone');
    } else if (triggerSubTab === 'trigger') {
      setParamPreviewMode('ap');
    }
  }, [triggerSubTab]);

  // ── 键盘可视化自适应缩放 ──
  // 旧实现把 1u 写死成 52px，轮到 ES68 时整块键盘宽 826px，窄窗口下会左右戳出白卡、
  // 压住右侧快捷栏和左边侧栏。现在按容器**实测宽度**反算 1u。
  //
  // [WARN] 这里必须用「回调 ref」而不是 useRef + useEffect：
  // 键盘卡片只在 activeTab ∉ {performance, settings} 时渲染。App 启动在首页，
  // 首次 commit 时 kbWrapRef.current === null → 那个 useEffect 直接 return →
  // **ResizeObserver 永远不会被挂上**，之后用户点进驱动页，键盘就永远停在初始 52u 上。
  // 实测（1100 宽 → 容器内宽 656，底板 774）：左右各戳出 58px，压住侧栏与快捷栏。
  // 回调 ref 在「元素挂载/卸载的那一刻」触发，无论晚多久挂载都能接上。
  const KEY_GAP_PX = 6;                 // 与行/列 gap-1.5 保持一致
  const KB_UNIT_STANDARD = 50;          // 统一黄金标准键帽尺寸 (60/64/68/75 等主流电竞配列完全恒定，绝不缩水压扁)
  const KB_UNIT_MIN = 34;                // 保证最小窗口下按键依然足够大且字号清晰，绝不缩成微型按键
  const KB_UNIT_MAX = 64;                // 允许大屏与全屏下充分伸展，界面以键盘展示为主视觉核心

  const layoutBounds = useMemo(() => getLayoutBounds(ACTIVE_LAYOUT), [ACTIVE_LAYOUT]);
  const kbTotalWidthUnits = layoutBounds.widthUnits;
  const kbTotalHeightUnits = layoutBounds.heightUnits;

  // 初始值根据当前视口与当前配列总宽动态预估
  const [kbUnit, setKbUnit] = useState(() => {
    if (typeof window !== 'undefined') {
      const winW = window.innerWidth || 1280;
      const winH = window.innerHeight || 800;
      const estimatedW = Math.max(500, winW - 440);
      const estimatedH = Math.max(220, 240);
      const totalW = layoutBounds.widthUnits || 16;
      const totalH = layoutBounds.heightUnits || 5;
      const uW = (estimatedW + KEY_GAP_PX) / totalW;
      const uH = (estimatedH + KEY_GAP_PX) / totalH;
      let initU = Math.floor(Math.min(uW, uH));
      if (totalW <= 16.5 && uW >= 48 && uH >= 48) {
        initU = KB_UNIT_STANDARD;
      }
      return Math.max(KB_UNIT_MIN, Math.min(KB_UNIT_MAX, initU));
    }
    return 50;
  });
  const kbObserverRef = useRef(null);
  const kbWrapElRef = useRef(null);
  const kbKeyHeight = kbUnit; // 1:1 物理键帽真实比例，彻底杜绝上下扁平压扁

  // 空格灯珠区的横向单位数：整空格是 6.25U；分裂空格是三段(2.625+1+2.625)合计 6.25U
  const spaceLampSpanUnits = useMemo(() => {
    const rows = Array.isArray(ACTIVE_LAYOUT) ? ACTIVE_LAYOUT : [];
    const row = rows.find((r) => Array.isArray(r) && r.some((x) => x && (x.id === 'Space' || x.id === 'Space_1')));
    if (!row) return 6.25;
    return row
      .filter((x) => x && typeof x.id === 'string' && (x.id === 'Space' || /^Space_[123]$/.test(x.id)))
      .reduce((sum, x) => sum + (x.width || 1), 0);
  }, [ACTIVE_LAYOUT]);

  const recalcKb = useCallback((entries) => {
    const el = kbWrapElRef.current;
    if (!el && typeof window === 'undefined') return;

    let availW = el ? el.clientWidth - 20 : 0;
    let availH = el ? el.clientHeight - 16 : 0;

    if (Array.isArray(entries) && entries[0]?.contentRect) {
      availW = entries[0].contentRect.width - 20;
      availH = entries[0].contentRect.height - 16;
    }

    if (availW <= 0 && typeof window !== 'undefined') {
      availW = Math.max(500, (window.innerWidth || 1280) - 440);
    }
    if (availH <= 0 && typeof window !== 'undefined') {
      availH = Math.max(220, 240);
    }

    const totalW = layoutBounds.widthUnits || 16;
    const totalH = layoutBounds.heightUnits || 5;

    // 按宽度反算的 1u
    const unitFromW = totalW > 0 ? (availW + KEY_GAP_PX) / totalW : 50;
    // 按高度反算的 1u (1:1 物理真实比例，键高与键宽相等)
    const unitFromH = totalH > 0 ? (availH + KEY_GAP_PX) / totalH : 50;

    // 核心显示原则：主流配列 (60/64/68/75，宽度 <= 16.5u) 在可用空间允许时，恒定锁定 50px 黄金标准键位！
    // 使得用户切换 64/68/75 配列时，按键物理视觉尺寸保持完全一致，绝不会因为多了 F 区而缩水、扁平或变形！
    let optimalUnit = Math.floor(Math.min(unitFromW, unitFromH));
    if (totalW <= 16.5 && availH >= totalH * 46 && availW >= totalW * 46) {
      optimalUnit = KB_UNIT_STANDARD;
    }

    const next = Math.max(KB_UNIT_MIN, Math.min(KB_UNIT_MAX, optimalUnit));
    setKbUnit((prev) => (prev === next ? prev : next));
  }, [layoutBounds, activeTab]);

  const kbWrapRef = useCallback((el) => {
    kbWrapElRef.current = el;
    if (kbObserverRef.current) {
      kbObserverRef.current.disconnect();
      kbObserverRef.current = null;
    }
    if (!el) return;

    recalcKb();
    const ro = new ResizeObserver(recalcKb);
    ro.observe(el);
    kbObserverRef.current = ro;
    window.addEventListener('resize', recalcKb);
    el.__kbRecalc = recalcKb;
  }, [recalcKb]);

  // 当 profile / layout 变化时，立即重算 1u
  useEffect(() => {
    recalcKb();
  }, [recalcKb, deviceProfile, ACTIVE_LAYOUT]);

  // 卸载时清理窗口监听
  useEffect(() => () => {
    const el = kbWrapElRef.current || document.querySelector('.app-content .flex-1.min-w-0 > div.p-4');
    if (el && el.__kbRecalc) window.removeEventListener('resize', el.__kbRecalc);
    if (kbObserverRef.current) kbObserverRef.current.disconnect();
  }, []);

  // 轴体 SKU 与独立按键指派状态 (根据连接的机型部署原生出厂轴体，公模/客制化默认搭载磁玉 Pro)
  const [axisList, setAxisList] = useState(PRIMARY_AXES);
  const [currentAxis, setCurrentAxis] = useState(() => getDefaultAxisForProfile(deviceProfile));
  const [perKeySwitches, setPerKeySwitches] = useState({});

  // 物理硬件原则：轴体设置 (混轴与主轴体) 与轴体校准属于当前物理键盘的全局通用设置 (Device-wide)
  // 当连接或识别到设备时，优先从设备通用存储中恢复物理轴体装配状态
  useEffect(() => {
    if (!currentDeviceScopeKey) return;
    try {
      const savedSwitches = localStorage.getItem(`sparklink_device_switches_${currentDeviceScopeKey}`);
      if (savedSwitches) {
        const parsed = JSON.parse(savedSwitches);
        if (parsed && typeof parsed === 'object') {
          setPerKeySwitches(parsed);
        } else {
          setPerKeySwitches({});
        }
      } else {
        setPerKeySwitches({});
      }
      const savedMainAxis = localStorage.getItem(`sparklink_device_main_axis_${currentDeviceScopeKey}`);
      if (savedMainAxis) {
        const parsedAxis = JSON.parse(savedMainAxis);
        if (parsedAxis && parsedAxis.name) {
          setCurrentAxis(parsedAxis);
        }
      }
    } catch (e) {}
  }, [currentDeviceScopeKey]);

  // 更新当前设备的通用混轴配置并自动持久化
  const updateDeviceSwitches = useCallback((newSwitches) => {
    setPerKeySwitches(newSwitches);
    if (currentDeviceScopeKey) {
      try {
        localStorage.setItem(`sparklink_device_switches_${currentDeviceScopeKey}`, JSON.stringify(newSwitches));
      } catch (e) {}
    }
  }, [currentDeviceScopeKey]);

  // 更新当前设备的通用主轴体并自动持久化
  const updateDeviceMainAxis = useCallback((newAxis) => {
    setCurrentAxis(newAxis);
    if (currentDeviceScopeKey) {
      try {
        localStorage.setItem(`sparklink_device_main_axis_${currentDeviceScopeKey}`, JSON.stringify(newAxis));
      } catch (e) {}
    }
  }, [currentDeviceScopeKey]);

  // 切换或连接不同型号设备时，若本地无该设备自定义轴体，则部署出厂默认轴体
  useEffect(() => {
    if (!currentDeviceScopeKey) return;
    const hasCustomMainAxis = localStorage.getItem(`sparklink_device_main_axis_${currentDeviceScopeKey}`);
    if (!hasCustomMainAxis) {
      const def = getDefaultAxisForProfile(deviceProfile);
      setCurrentAxis(def);
      setActuationPoint(def.recommendedAP || 0.40);
    }
    setHardwareIsDoubleLight(null);
  }, [deviceProfile, currentDeviceScopeKey]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showCalibrateModal, setShowCalibrateModal] = useState(qs.get('modal') === 'calibration');

  // 已校准按键状态管理 (按机型隔离，并持久化到本地存储)
  const [calibratedKeys, setCalibratedKeys] = useState(() => {
    try {
      const pId = deviceProfile?.id || deviceProfile?.model || 'default';
      const saved = localStorage.getItem(`sparklink_calibrated_keys_${pId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    } catch (e) {}
    const ids = (VISUAL_KEY_ORDER || []).map(k => k.id);
    return new Set(ids);
  });

  // 重新校准提示弹窗状态与本次会话已忽略设备列表
  const [showCalibPrompt, setShowCalibPrompt] = useState(false);
  const [uncalibratedKeysCount, setUncalibratedKeysCount] = useState(0);
  const dismissedCalibDevicesRef = useRef(new Set());

  // 非原厂出厂认证轴体强行写入二次确认门禁状态
  const [showNonFactorySwitchConfirmModal, setShowNonFactorySwitchConfirmModal] = useState(false);
  const [pendingNonFactorySwitch, setPendingNonFactorySwitch] = useState(null);

  // 用户点击取消或稍后提醒时记录当前设备
  const handleDismissCalibPrompt = useCallback(() => {
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    dismissedCalibDevicesRef.current.add(pId);
    setShowCalibPrompt(false);
  }, [deviceProfile?.id, deviceProfile?.model]);

  // 设备切换或切回首页时立即关闭提示弹窗，杜绝跨设备残留弹窗
  useEffect(() => {
    setShowCalibPrompt(false);
  }, [deviceProfile?.id, deviceProfile?.model, currentView]);

  // 设备切换时加载对应的校准状态，并仅在【进入对应键盘的设置页】时才按需触发未校准提示
  useEffect(() => {
    const pId = deviceProfile?.id || deviceProfile?.model || 'default';
    let loadedSet = null;
    try {
      const saved = localStorage.getItem(`sparklink_calibrated_keys_${pId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          loadedSet = new Set(parsed);
        }
      }
    } catch (e) {}

    const allKeyIds = (VISUAL_KEY_ORDER || []).map(k => k.id);
    const activeCalibrated = loadedSet || new Set(allKeyIds);
    setCalibratedKeys(activeCalibrated);

    // 计算未校准按键数
    const uncalibrated = allKeyIds.filter(id => !activeCalibrated.has(id));
    setUncalibratedKeysCount(uncalibrated.length);

    // 核心门禁：
    // 1. 只有当前处于键盘设置页 (currentView === 'device') 才检测
    // 2. 排除鼠标等非键盘设备
    // 3. 确实存在未校准按键 (uncalibrated.length > 0)
    // 4. 本次会话该键盘未被用户主动点击「稍后校准」
    const isKeyboard = deviceProfile?.category !== 'mouse' && deviceProfile?.type !== 'mouse';
    if (currentView === 'device' && isKeyboard && uncalibrated.length > 0) {
      if (!dismissedCalibDevicesRef.current.has(pId)) {
        setShowCalibPrompt(true);
      }
    } else {
      setShowCalibPrompt(false);
    }
  }, [deviceProfile?.id, deviceProfile?.model, currentView, VISUAL_KEY_ORDER]);

  // 稳定回调：同步与持久化已校准按键集合，杜绝引燃子组件校准无限重入与闪烁风暴
  const handleUpdateCalibratedKeys = useCallback((newSet) => {
    setCalibratedKeys(newSet);
    try {
      const pId = deviceProfile?.id || deviceProfile?.model || 'default';
      localStorage.setItem(`sparklink_calibrated_keys_${pId}`, JSON.stringify([...newSet]));
    } catch (e) {}
    const allKeyIds = (VISUAL_KEY_ORDER || []).map(k => k.id);
    const uncal = allKeyIds.filter(id => !newSet.has(id));
    setUncalibratedKeysCount(uncal.length);
    if (uncal.length === 0) {
      setShowCalibPrompt(false);
    }
  }, [deviceProfile?.id, deviceProfile?.model, VISUAL_KEY_ORDER]);

  // 高级按键 SOCD 对冲按键对状态 (按设备独立隔离，默认不配置)
  const [socdKeys, setSocdKeys] = useState({ keyA: null, keyB: null });

  // 高级按键统一配置列表 (包含 SOCD, DKS, RS, MPT, MT, TGL, END 等，按设备独立隔离，在键盘各键上实时呈现真实徽标)
  const [configuredHigherKeys, setConfiguredHigherKeys] = useState([]);

  // 设备切换隔离加载高级键配置
  useEffect(() => {
    if (!currentDeviceScopeKey) return;
    
    // 迁移老版本无设备作用域的全局配置（首次迁移至 AE64-MAX，避免历史数据丢失，并清除全局污染源）
    try {
      const legacyGlobal = localStorage.getItem('sparklink_configured_higher_keys');
      if (legacyGlobal) {
        const targetKey = 'sparklink_configured_higher_keys_profile_ae64_max';
        if (!localStorage.getItem(targetKey)) {
          localStorage.setItem(targetKey, legacyGlobal);
        }
        localStorage.removeItem('sparklink_configured_higher_keys');
      }
    } catch (e) {}

    const storageKey = `sparklink_configured_higher_keys_${currentDeviceScopeKey}`;
    try {
      const local = localStorage.getItem(storageKey);
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed)) {
          setConfiguredHigherKeys(parsed.filter(item => item && item.id && !item.id.startsWith('draft-')).slice(0, 20));
          return;
        }
      }
    } catch (e) {}
    setConfiguredHigherKeys([]);
  }, [currentDeviceScopeKey]);

  // SOCD 独立设备加载
  useEffect(() => {
    if (!currentDeviceScopeKey) return;
    const storageKey = `sparklink_socd_keys_${currentDeviceScopeKey}`;
    try {
      const local = localStorage.getItem(storageKey);
      if (local) {
        const parsed = JSON.parse(local);
        if (parsed && typeof parsed === 'object') {
          setSocdKeys({ keyA: parsed.keyA || null, keyB: parsed.keyB || null });
          return;
        }
      }
    } catch (e) {}
    setSocdKeys({ keyA: null, keyB: null });
  }, [currentDeviceScopeKey]);

  // 当高级键配置列表变更时，确保 socdKeys 与 configuredHigherKeys 保持一致（无 SOCD 配置时立即清空，避免孤立残留）
  useEffect(() => {
    const socdItem = configuredHigherKeys.find(item => item && item.type === 'SOCD');
    if (socdItem && Array.isArray(socdItem.keys) && socdItem.keys.length >= 2) {
      const keyA = normalizeSocdKeyId(socdItem.keys[0]);
      const keyB = normalizeSocdKeyId(socdItem.keys[1]);
      setSocdKeys({ keyA, keyB });
      if (currentDeviceScopeKey) {
        try {
          localStorage.setItem(`sparklink_socd_keys_${currentDeviceScopeKey}`, JSON.stringify({ keyA, keyB }));
        } catch (e) {}
      }
    } else {
      setSocdKeys({ keyA: null, keyB: null });
      if (currentDeviceScopeKey) {
        try {
          localStorage.removeItem(`sparklink_socd_keys_${currentDeviceScopeKey}`);
        } catch (e) {}
      }
    }
  }, [configuredHigherKeys, currentDeviceScopeKey]);

  // 全局灯光模式与动态动效状态 (从板载内存同步，并在顶部虚拟键盘动态演算渲染)
  const [lightingMode, setLightingMode] = useState(() => {
    const qMode = qs.get('lightMode') || qs.get('mode');
    if (qMode !== null && !isNaN(Number(qMode))) return Number(qMode);
    return 1;
  }); // 真实硬件 mode (默认 1: 随波逐流)
  const [selectStaticColor, setSelectStaticColor] = useState(0); // 0=炫彩彩虹, 1~7=单色预设
  const [lightingBrightness, setLightingBrightness] = useState(75);
  const [lightingSpeed, setLightingSpeed] = useState(50);
  const [lightingDirection, setLightingDirection] = useState(0); // 0=正向流动 (Forward), 1=反向流动 (Backward)
  const [isLightingOn, setIsLightingOn] = useState(true);
  const [animTick, setAnimTick] = useState(0);

  // 虚拟键盘 30fps 实时灯效动效 Tick（仅在处于灯光配置 Tab 时运行，节约系统资源）
  useEffect(() => {
    if (activeTab !== 'lighting') return;
    let animId;
    let lastTime = performance.now();
    const loop = (now) => {
      if (now - lastTime >= 33) {
        setAnimTick((prev) => (prev + 1) % 100000);
        lastTime = now;
      }
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [activeTab]);

  // 自定义按键灯光状态 (对齐截屏4)
  const [customKeyColors, setCustomKeyColors] = useState({});
  const [currentLightingColor, setCurrentLightingColor] = useState('#0284C7');
  const [pollingRate, setPollingRate] = useState(8000);

  // 灯光区域 (AE64-MAX 上下双灯设计)：lightingAreas 存硬件上报灯区，decorateColors 存装饰灯带逐颗颜色
  const [lightingAreas, setLightingAreas] = useState([]);
  const [decorateColors, setDecorateColors] = useState([]); // [{ index, hex }]
  const [hardwareIsDoubleLight, setHardwareIsDoubleLight] = useState(null);

  // 综合判定是否双灯键盘 (AE64-MAX 等上下双灯位设计)：
  const isDoubleLight = useMemo(() => {
    if (hardwareIsDoubleLight === true) return true;
    if (deviceProfile?.features?.doubleLight || deviceProfile?.features?.doubleLighting) return true;
    if (Array.isArray(deviceProfile?.features) && deviceProfile.features.some(f => typeof f === 'string' && f.includes('双灯'))) return true;
    if (deviceProfile?.lighting?.dualLamps || deviceProfile?.lightingTopology?.isDoubleLighting || deviceProfile?.isDoubleLighting) return true;
    if (deviceProfile?._hardwareDetails?.lampStructure?.includes('双灯')) return true;
    
    // 型号与名称启发式兜底：江湾 AE64-MAX 及其衍生客制化双灯内胆全量支持
    const combinedName = `${deviceProfile?.model || ''} ${deviceProfile?.name || ''} ${deviceProfile?.shortName || ''} ${chipDeviceName || ''}`.toUpperCase();
    if (combinedName.includes('AE64') || combinedName.includes('双灯') || combinedName.includes('DUAL LAMP') || combinedName.includes('DUAL_LAMP')) {
      return true;
    }
    return false;
  }, [hardwareIsDoubleLight, deviceProfile, chipDeviceName]);

  const [topLightEnabled, setTopLightEnabled] = useState(true); // 上位灯光开关 (针对双灯位机型)
  const [bottomLightEnabled, setBottomLightEnabled] = useState(true); // 下位灯光开关 (针对双灯位机型)
  const [lightingLinked, setLightingLinked] = useState(true); // 上下灯位联动状态 (默认开启联动，操作任一开关同步控制上下灯)
  const [spaceMultiLampEnabled, setSpaceMultiLampEnabled] = useState(true); // 空格5灯独立设置 (对齐官方驱动与用户截图)

  // 贯穿式底灯/装饰灯带专属状态 (对齐前行者 ES68 驱动 & 星闪底层协议)
  const [activeLightingArea, setActiveLightingArea] = useState('keyboard'); // 'keyboard' | 'decorate1' | 'decorate2'
  const [stripMode, setStripMode] = useState(1); // 默认 1: 随波逐流 (0=常亮, 1=随波逐流, 7=闪耀彩虹, 15=流光漫延)
  const [stripBrightness, setStripBrightness] = useState(100);
  const [stripSpeed, setStripSpeed] = useState(50);
  const [stripDirection, setStripDirection] = useState(0); // 0=逆时针 (Forward), 1=顺时针 (Backward)
  const [stripLightEnabled, setStripLightEnabled] = useState(true);
  const [stripStaticColor, setStripStaticColor] = useState(0); // 0=炫彩彩虹, 1~7=单色预设
  const [stripCustomColors, setStripCustomColors] = useState({}); // { [ledIndex]: hex }
  const [stripSimViewMode, setStripSimViewMode] = useState('unified'); // 'unified' | 'split'

  // 动态底灯/装饰灯规格 (支持真实硬件探测、型号自动检测与切换，不开放用户手动调节)
  const decorateConfig = useMemo(() => {
    return getDecorateLightingConfig(deviceProfile, lightingAreas[1]);
  }, [deviceProfile, lightingAreas]);
  const bottomLedCount = decorateConfig.count;
  const hasDecorateLighting = (lightingAreas && lightingAreas.length > 1) || 
    decorateConfig.count > 0 ||
    !!deviceProfile?.features?.decorateLighting || 
    !!deviceProfile?.features?.stripLighting || 
    (deviceProfile?.model && (deviceProfile.model.includes('AE64') || deviceProfile.model.includes('ES68')));

  // 若当前键盘无底灯/装饰灯，自动将高亮区域回退至主键盘
  useEffect(() => {
    if (!hasDecorateLighting && activeLightingArea !== 'keyboard') {
      setActiveLightingArea('keyboard');
    }
  }, [hasDecorateLighting, activeLightingArea]);

  // ── 实时读取物理键盘灯光 (对齐官方 v2-views Zc 架构，通过官方 HID 协议实时读取当前发光物理 LED 矩阵) ──
  // 默认常驻开启 (true)；仅在进入「灯光设置」时与键盘进行 HID 实时灯光通讯；离开灯光界面时自动停止通讯并由键盘留存板载预设
  const [isLiveHwLightingSync, setIsLiveHwLightingSync] = useState(() => {
    try {
      const stored = localStorage.getItem('sparklink_live_hw_lighting_sync');
      return stored !== null ? stored === 'true' : true;
    } catch (e) {
      return true;
    }
  });
  const [liveHardwareMatrix, setLiveHardwareMatrix] = useState(null);
  const [liveDecorateMatrix, setLiveDecorateMatrix] = useState(null);

  // 物理灯光高频轮询监听 (仅在处于灯光 Tab 且设备已连接时进行通讯；离开灯光 Tab 时立即挂起轮询，留存键盘板载预设)
  useEffect(() => {
    if (!isLiveHwLightingSync || !isConnected || activeTab !== 'lighting') {
      setLiveHardwareMatrix(null);
      setLiveDecorateMatrix(null);
      return;
    }

    let isMounted = true;
    let isFetching = false;
    let timerId = null;

    // 动态同步间隔：对齐官方 Gc(speed): 110 - Math.floor(speed / 10) * 10 ms
    const activeSpeed = activeLightingArea === 'keyboard' ? (lightingSpeed || 50) : (stripSpeed || 50);
    const pollInterval = Math.max(50, Math.min(120, 110 - Math.floor(activeSpeed / 10) * 10));

    const fetchLiveLighting = async () => {
      if (!isMounted || isFetching) return;
      isFetching = true;
      try {
        if (activeLightingArea === 'keyboard') {
          const matrix = await keyboardService.getLightingCustom('Keyboard', 6, 21);
          if (isMounted && Array.isArray(matrix) && Array.isArray(matrix[0])) {
            setLiveHardwareMatrix(matrix);
          }
        } else {
          const areaName = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
          const rows = decorateConfig?.rows || (decorateConfig?.rowLayout ? decorateConfig.rowLayout.length : 2);
          const cols = decorateConfig?.cols || (decorateConfig?.rowLayout ? Math.max(...decorateConfig.rowLayout) : 17);
          const matrix = await keyboardService.getDecorateCustom(areaName, rows, cols);
          if (isMounted && Array.isArray(matrix) && Array.isArray(matrix[0])) {
            setLiveDecorateMatrix(matrix);
          }
        }
      } catch (err) {
        // 降低控制台高频重试噪音
      } finally {
        isFetching = false;
        if (isMounted) {
          timerId = setTimeout(fetchLiveLighting, pollInterval);
        }
      }
    };

    fetchLiveLighting();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
      setLiveHardwareMatrix(null);
      setLiveDecorateMatrix(null);
    };
  }, [isLiveHwLightingSync, isConnected, activeTab, lightingSpeed, stripSpeed, activeLightingArea, decorateConfig]);

  const handleToggleLiveHwLightingSync = useCallback(() => {
    setIsLiveHwLightingSync((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sparklink_live_hw_lighting_sync', String(next));
      } catch (e) {}
      if (next) {
        if (isConnected) {
          addToast({ message: '已开启【实时读取物理灯效】：虚拟键盘将 1:1 实时直读物理单片机发光矩阵', type: 'success' });
        } else {
          addToast({ message: '物理直读已就绪：检测到设备离线，当前运行 30FPS 算法动画；连接物理键盘后将无缝直读', type: 'info' });
        }
      } else {
        addToast({ message: '已切换为【驱动内置高精算法动画】(30 FPS 流畅演算)', type: 'info' });
        setLiveHardwareMatrix(null);
        setLiveDecorateMatrix(null);
      }
      return next;
    });
  }, [isConnected, addToast]);

  // 当切换到底灯数量不同的设备时，清除超出范围的单颗涂色
  useEffect(() => {
    setStripCustomColors((prev) => {
      const filtered = {};
      let changed = false;
      Object.keys(prev).forEach((k) => {
        const idx = parseInt(k, 10);
        if (idx < bottomLedCount) {
          filtered[idx] = prev[k];
        } else {
          changed = true;
        }
      });
      return changed ? filtered : prev;
    });
  }, [bottomLedCount]);

  // 当用户在主键盘与底灯之间切换时，若设备在线，立即同步读取当前区域的板载硬件配置
  useEffect(() => {
    if (!isConnected || activeTab !== 'lighting') return;
    if (activeLightingArea !== 'keyboard') {
      const areaName = activeLightingArea === 'decorate2' ? 'Decorate2' : 'Decorate1';
      keyboardService.getLightingBase(areaName, 'Base', 'SingleLighting').then((hwDecorate) => {
        if (hwDecorate && typeof hwDecorate === 'object') {
          if (typeof hwDecorate.mode === 'number') setStripMode(hwDecorate.mode);
          if (typeof hwDecorate.selectStaticColor === 'number') setStripStaticColor(hwDecorate.selectStaticColor);
          if (typeof hwDecorate.luminance === 'number') setStripBrightness(hwDecorate.luminance);
          if (typeof hwDecorate.speed === 'number') setStripSpeed(hwDecorate.speed);
          if (hwDecorate.direction !== undefined) {
            const dirNum = (hwDecorate.direction === 1 || hwDecorate.direction === 'Backward') ? 1 : 0;
            setStripDirection(dirNum);
          }
          if (hwDecorate.open !== undefined) {
            const isOpen = hwDecorate.open === 'Open' || hwDecorate.open === 3 || hwDecorate.open === true;
            setStripLightEnabled(isOpen);
          }
        }
      }).catch(() => {});
    }
  }, [activeLightingArea, isConnected, activeTab]);

  // 改键映射状态 (按设备独立隔离，按层级 win_default, win_fn, mac_default, mac_fn)
  const [activeKeybindLayer, setActiveKeybindLayer] = useState('win_default');
  const [customKeyMappings, setCustomKeyMappings] = useState({
    win_default: {},
    win_fn: {},
    mac_default: {},
    mac_fn: {}
  });

  // 板载配置真切换 (官方 Config1~Config4 硬件槽位)
  const [boardSlots, setBoardSlots] = useState([]); // 硬件返回的配置名列表
  const [activeBoardSlot, setActiveBoardSlot] = useState('Config1'); // 当前激活槽位
  const [boardSlotAliases, setBoardSlotAliases] = useState(() => 
    profileService.getOnboardSlotAliases(currentDeviceScopeKey)
  );
  const [boardSlotRemarks, setBoardSlotRemarks] = useState(() =>
    profileService.getOnboardSlotRemarks(currentDeviceScopeKey)
  );

  const getSlotDisplayName = (slotKey) => {
    const alias = boardSlotAliases[slotKey];
    if (alias && alias !== '配置一' && alias !== '配置二' && alias !== '配置三' && alias !== '配置四' && !/^配置[1-4]$/.test(alias)) {
      return alias;
    }
    const idx = (slotKey || '').replace('Config', '') || '1';
    if (currentLang !== 'zh-CN') {
      return `Profile ${idx}`;
    }
    const cnNums = ['一', '二', '三', '四'];
    return `配置${cnNums[parseInt(idx, 10) - 1] || idx}`;
  };

  useEffect(() => {
    if (currentDeviceScopeKey) {
      setBoardSlotAliases(profileService.getOnboardSlotAliases(currentDeviceScopeKey));
      setBoardSlotRemarks(profileService.getOnboardSlotRemarks(currentDeviceScopeKey));
      if (isConnected) {
        refreshBoardConfigs();
      }
    }
  }, [currentDeviceScopeKey, isConnected]);

  // ── 方案与键盘全设置绑定与切换引擎 ──
  const profileSnapshotsRef = useRef({});
  const isSwitchingProfileRef = useRef(false);

  // 初始化或设备作用域切换时，加载该设备的各槽位快照
  useEffect(() => {
    if (!currentDeviceScopeKey) return;
    profileSnapshotsRef.current = profileService.getProfileSettingsStore(currentDeviceScopeKey);
  }, [currentDeviceScopeKey]);

  // 捕获当前正在生效的全部 UI 设置打包为快照
  const captureCurrentSettingsSnapshot = useCallback(() => {
    return {
      performance: {
        actuationPoint,
        rtEnabled,
        rtPress,
        rtRelease,
        deadzone,
        bottomDeadzone,
        shakeFilter,
        antiGhosting,
        furyMode,
        continuousRt,
        pollingRate,
        perKeyPerformances,
      },
      switches: {
        currentAxis,
        perKeySwitches,
      },
      lighting: {
        isLightingOn,
        lightingMode,
        selectStaticColor,
        lightingBrightness,
        lightingSpeed,
        lightingDirection,
        currentLightingColor,
        customKeyColors,
      },
      higherKeys: {
        configuredHigherKeys,
        socdKeys,
      },
      keyMappings: customKeyMappings,
      macros: macroService.getAllMacros(),
    };
  }, [
    actuationPoint, rtEnabled, rtPress, rtRelease, deadzone, bottomDeadzone,
    shakeFilter, antiGhosting, furyMode, continuousRt, pollingRate, perKeyPerformances,
    currentAxis, perKeySwitches,
    isLightingOn, lightingMode, selectStaticColor, lightingBrightness, lightingSpeed,
    lightingDirection, currentLightingColor, customKeyColors, configuredHigherKeys,
    socdKeys, customKeyMappings
  ]);

  // 将某个槽位的快照还原到各 React 状态
  const restoreSettingsSnapshot = useCallback((snapshot) => {
    if (!snapshot) return;
    const { performance: p, switches: s, lighting: l, higherKeys: hk, keyMappings: km, macros: m } = snapshot;
    if (p) {
      if (typeof p.actuationPoint === 'number' && p.actuationPoint > 0) setActuationPoint(p.actuationPoint);
      if (typeof p.rtEnabled === 'boolean') setRtEnabled(p.rtEnabled);
      if (typeof p.rtPress === 'number' && p.rtPress > 0) setRtPress(p.rtPress);
      if (typeof p.rtRelease === 'number' && p.rtRelease > 0) setRtRelease(p.rtRelease);
      if (typeof p.deadzone === 'number') setDeadzone(p.deadzone);
      if (typeof p.bottomDeadzone === 'number') setBottomDeadzone(p.bottomDeadzone);
      if (typeof p.shakeFilter === 'boolean') setShakeFilter(p.shakeFilter);
      if (typeof p.antiGhosting === 'boolean') setAntiGhosting(p.antiGhosting);
      if (typeof p.furyMode === 'boolean') updateFuryMode(p.furyMode);
      if (typeof p.continuousRt === 'boolean') setContinuousRt(p.continuousRt);
      if (typeof p.pollingRate === 'number') setPollingRate(p.pollingRate);
      if (p.perKeyPerformances && typeof p.perKeyPerformances === 'object') {
        setPerKeyPerformances(p.perKeyPerformances);
      } else {
        setPerKeyPerformances({});
      }
    }
    // 核心物理硬件原则：轴体设置 (混轴 perKeySwitches、主轴体 currentAxis) 与校准是当前键盘物理装配的全局通用属性
    // 切换配置槽位 (Config1 ~ Config4) 仅切换单键触发设置、RT、死区、改键与灯光，严禁篡改物理轴体与校准状态 (彻底杜绝切配置需重新校准)
    if (l) {
      if (typeof l.isLightingOn === 'boolean') setIsLightingOn(l.isLightingOn);
      if (typeof l.lightingMode === 'number') setLightingMode(l.lightingMode);
      if (typeof l.selectStaticColor === 'number') setSelectStaticColor(l.selectStaticColor);
      if (typeof l.lightingBrightness === 'number') setLightingBrightness(l.lightingBrightness);
      if (typeof l.lightingSpeed === 'number') setLightingSpeed(l.lightingSpeed);
      if (typeof l.lightingDirection === 'number') setLightingDirection(l.lightingDirection);
      if (typeof l.currentLightingColor === 'string') setCurrentLightingColor(l.currentLightingColor);
      if (l.customKeyColors && typeof l.customKeyColors === 'object') {
        setCustomKeyColors(l.customKeyColors);
      }
    }
    if (hk) {
      if (Array.isArray(hk.configuredHigherKeys)) setConfiguredHigherKeys(hk.configuredHigherKeys);
      if (hk.socdKeys && typeof hk.socdKeys === 'object') setSocdKeys(hk.socdKeys);
    }
    if (km && typeof km === 'object') {
      // 深度清洗脏改键数据，自动剔除 0x100, 0x200, 0x300, 0x3230 等伪错位键码
      const cleanedKm = {};
      ['win_default', 'win_fn', 'mac_default', 'mac_fn'].forEach((layer) => {
        cleanedKm[layer] = {};
        const lObj = km[layer];
        if (lObj && typeof lObj === 'object') {
          for (const [kId, item] of Object.entries(lObj)) {
            if (!item) continue;
            const code = Number(item.keycode);
            const lbl = String(item.label || '');
            const itemId = String(item.id || '');
            const isBogus = /^0x(?:100|200|300|3230|[0-9A-Fa-f]{3,})$/i.test(lbl) || /^Key_(?:100|200|300|3230|[0-9A-Fa-f]{3,})$/i.test(itemId);
            const isLegit = (code >= 0x01 && code <= 0x9F) || (code >= 0xE0 && code <= 0xE7) || (code >= 0x2000 && code <= 0x21FF) || (code >= 0xF100 && code <= 0xF3FF);
            if (!isBogus && isLegit) {
              cleanedKm[layer][kId] = item;
            }
          }
        }
      });
      setCustomKeyMappings(cleanedKm);
    }
    if (Array.isArray(m) && m.length > 0 && typeof macroService?.saveAllMacros === 'function') {
      try {
        macroService.saveAllMacros(m);
      } catch (me) {
        console.warn('恢复宏配置异常:', me);
      }
    }
  }, [updateFuryMode]);

  // 当用户在当前槽位调节任意键盘参数时，自动保存至当前槽位快照
  useEffect(() => {
    if (isSwitchingProfileRef.current || !currentDeviceScopeKey || !activeBoardSlot) return;
    const snap = captureCurrentSettingsSnapshot();
    if (!profileSnapshotsRef.current) profileSnapshotsRef.current = {};
    profileSnapshotsRef.current[activeBoardSlot] = snap;
    profileService.saveProfileSettingsStore(currentDeviceScopeKey, profileSnapshotsRef.current);
  }, [
    currentDeviceScopeKey, activeBoardSlot, captureCurrentSettingsSnapshot
  ]);

  // 侧边栏方案管理集合按钮悬浮窗交互（接入安全三角走廊守卫，斜向移动到顶部/底部槽位不误消失）
  const [showProfileHoverMenu, setShowProfileHoverMenu] = useState(false);
  const [hoverPopoverPos, setHoverPopoverPos] = useState({ top: 0, left: 0 });
  const profileBtnRef = useRef(null);
  const profilePopoverRef = useRef(null);
  const profileHoverTimerRef = useRef(null);
  const profileSafeGuardCancelRef = useRef(null);

  const clearProfileHoverTimers = useCallback(() => {
    if (profileSafeGuardCancelRef.current) {
      profileSafeGuardCancelRef.current();
      profileSafeGuardCancelRef.current = null;
    }
    if (profileHoverTimerRef.current) {
      clearTimeout(profileHoverTimerRef.current);
      profileHoverTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearProfileHoverTimers(), [clearProfileHoverTimers]);

  useEffect(() => {
    if (!showProfileHoverMenu) return undefined;
    const onKeyDown = (ev) => {
      if (ev.key === 'Escape') {
        clearProfileHoverTimers();
        setShowProfileHoverMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showProfileHoverMenu, clearProfileHoverTimers]);

  const handleProfileMouseEnter = () => {
    clearProfileHoverTimers();
    if (profileBtnRef.current) {
      const rect = profileBtnRef.current.getBoundingClientRect();
      const popoverHeight = 360;
      let top = rect.top - 40;
      if (top + popoverHeight > window.innerHeight - 20) {
        top = Math.max(20, window.innerHeight - popoverHeight - 20);
      }
      if (top < 20) top = 20;
      setHoverPopoverPos({
        top: top,
        left: rect.right + 10
      });
    }
    setShowProfileHoverMenu(true);
  };

  const handleProfileMouseLeave = (e) => {
    clearProfileHoverTimers();
    if (profilePopoverRef.current && e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
      profileSafeGuardCancelRef.current = createSafeHoverGuard({
        exitPoint: { x: e.clientX, y: e.clientY },
        getOriginRect: () => profileBtnRef.current?.getBoundingClientRect() || null,
        getTargetRect: () => profilePopoverRef.current?.getBoundingClientRect() || null,
        originHitSlop: 0,
        targetHitSlop: 0,
        buffer: 12,
        safeDwellMs: 550,
        outsideGraceMs: 120,
        onClose: () => setShowProfileHoverMenu(false),
      });
      return;
    }
    profileHoverTimerRef.current = setTimeout(() => {
      setShowProfileHoverMenu(false);
    }, 180);
  };

  const handleProfilePopoverMouseLeave = (e) => {
    clearProfileHoverTimers();
    if (profileBtnRef.current && e && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
      profileSafeGuardCancelRef.current = createSafeHoverGuard({
        exitPoint: { x: e.clientX, y: e.clientY },
        getOriginRect: () => profilePopoverRef.current?.getBoundingClientRect() || null,
        getTargetRect: () => profileBtnRef.current?.getBoundingClientRect() || null,
        originHitSlop: 0,
        targetHitSlop: 0,
        buffer: 12,
        safeDwellMs: 420,
        outsideGraceMs: 120,
        onClose: () => setShowProfileHoverMenu(false),
      });
      return;
    }
    profileHoverTimerRef.current = setTimeout(() => {
      setShowProfileHoverMenu(false);
    }, 150);
  };

  const refreshBoardConfigs = async () => {
    try {
      const list = await keyboardService.getBoardConfigList();
      if (list && Array.isArray(list.list)) {
        setBoardSlots(list.list);
      }
      const cur = await keyboardService.getCurrentBoardConfig();
      if (cur) {
        const curKey = cur?.key || cur?.config || (typeof cur === 'string' ? cur : null);
        if (curKey && curKey.startsWith('Config')) {
          setActiveBoardSlot(curKey);
        }
      }

      // 从键盘硬件回读官网驱动写入的名称 (如 123、配置二等)
      const hwNames = await keyboardService.getBoardConfigNames();
      if (hwNames && Object.keys(hwNames).length > 0) {
        setBoardSlotAliases((prev) => {
          const merged = { ...prev, ...hwNames };
          profileService.saveOnboardSlotAliases(currentDeviceScopeKey, merged);
          return merged;
        });
      }
    } catch (e) {
      console.warn('刷新板载槽位与名称异常:', e);
    }
  };

  // 核心切换逻辑：切换配置文件槽位 (全量绑定 AP / RT / 死区 / 回报率 / 灯效 / 高级键 / 改键)
  const isSwitchingSlotBusyRef = useRef(false);
  const handleSwitchBoardSlot = async (slotKey) => {
    if (!slotKey || slotKey === activeBoardSlot) return;
    if (isSwitchingSlotBusyRef.current) return;
    isSwitchingSlotBusyRef.current = true;

    try {
      // 1. 保存当前老槽位设置
      if (activeBoardSlot && profileSnapshotsRef.current) {
        profileSnapshotsRef.current[activeBoardSlot] = captureCurrentSettingsSnapshot();
        profileService.saveProfileSettingsStore(currentDeviceScopeKey, profileSnapshotsRef.current);
      }

      isSwitchingProfileRef.current = true;

      // 2. 先更新激活槽位状态 (确保所有子组件和快照对应正确)
      setActiveBoardSlot(slotKey);

      // 3. 将新槽位的设置恢复到 React 各状态
      const targetSnapshot = profileSnapshotsRef.current[slotKey] || profileService.defaultSnapshotForSlot(slotKey);
      restoreSettingsSnapshot(targetSnapshot);

      // 4. 如果键盘已连接，带超时安全熔断地发送硬件切换指令
      if (isConnected) {
        try {
          const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(false), 1200));
          const switchedOnHw = await Promise.race([keyboardService.setBoardConfig(slotKey), timeoutPromise]);
          if (switchedOnHw) {
            await new Promise((r) => setTimeout(r, 60));

            // 尝试从新槽位回读真实硬件参数 (带超时保护)
            const refKey = ACTIVE_LAYOUT?.flat?.()?.find((k) => k.id === 'KeyA') || ACTIVE_LAYOUT?.flat?.()?.find((k) => k.id === 'KeyW');
            if (refKey) {
              const perfTimeout = new Promise((resolve) => setTimeout(() => resolve(null), 800));
              const perf = await Promise.race([keyboardService.getPerformance(refKey.row, refKey.col), perfTimeout]);
              if (perf && typeof perf === 'object') {
                const targetSnap = profileSnapshotsRef.current[slotKey] || profileService.defaultSnapshotForSlot(slotKey);
                const readAP = (perf.mode === 1 && typeof perf.rtFirstTouch === 'number' && perf.rtFirstTouch > 0)
                  ? perf.rtFirstTouch
                  : perf.normalPress;
                if (typeof readAP === 'number' && readAP > 0) targetSnap.performance.actuationPoint = parseFloat(readAP.toFixed(3));
                if (typeof perf.rtPress === 'number' && perf.rtPress > 0) targetSnap.performance.rtPress = parseFloat(perf.rtPress.toFixed(3));
                if (typeof perf.rtRelease === 'number' && perf.rtRelease > 0) targetSnap.performance.rtRelease = parseFloat(perf.rtRelease.toFixed(3));
                if (typeof perf.pressDeadStroke === 'number' && perf.pressDeadStroke > 0) targetSnap.performance.deadzone = parseFloat(perf.pressDeadStroke.toFixed(3));
                if (typeof perf.releaseDeadStroke === 'number' && perf.releaseDeadStroke > 0) targetSnap.performance.bottomDeadzone = parseFloat(perf.releaseDeadStroke.toFixed(3));
                if (perf.mode !== undefined) {
                  const isRt = perf.mode === 1 || perf.mode === 2;
                  targetSnap.performance.rtEnabled = isRt;
                  if (isRt) {
                    targetSnap.performance.continuousRt = perf.mode === 1;
                  }
                }
              }
            }
          }
        } catch (hwErr) {
          console.warn('硬件切换槽位异常:', hwErr);
        }
      }

      const slotName = boardSlotAliases[slotKey] || slotKey.replace('Config', '配置 ');
      const slotIndex = String(slotKey).replace(/\D+/g, '') || '1';
      addToast({
        message: `已切换至「${slotName}」(${slotKey.replace('Config', '板载槽位 #')})，各项键盘设置已跟随同步！`,
        type: 'success'
      });

      if (notificationPrefsRef.current?.notifyManualProfile !== false) {
        window.electronAPI?.showSystemNotification?.({
          title: t('settings.notifyManualDesktopTitle', '手动切换板载'),
          body: t('settings.notifyManualDesktopBody', {
            device: chipDeviceName,
            slot: slotName,
            index: slotIndex,
          }),
          badge: `#${slotIndex}`,
          subtitle: chipDeviceName,
          silent: true,
        });
      }

      // 重新同步硬件矩阵与状态 (非阻塞)
      keyboardService.getKeyMatrix().then((m) => {
        if (m && m.length === VISUAL_KEY_ORDER.length) {
          const map = {};
          VISUAL_KEY_ORDER.forEach((k, i) => { map[k.id] = m[i]; });
          setHwKeyCoords(map);
        }
      }).catch(() => {});
    } finally {
      setTimeout(() => {
        isSwitchingProfileRef.current = false;
        isSwitchingSlotBusyRef.current = false;
      }, 300);
    }
  };

  // 自动跟随前台应用切换板载配置（幂等去重，仅切板载槽位，零 Flash 擦写）
  const autoSwitchConfigRef = useRef(autoSwitchConfig);
  const activeBoardSlotRef = useRef(activeBoardSlot);
  const deviceScopeRef = useRef(currentDeviceScopeKey);
  const isConnectedRef = useRef(isConnected);
  const boardSlotAliasesRef = useRef(boardSlotAliases);
  const autoSwitchBusyRef = useRef(false);

  useEffect(() => { autoSwitchConfigRef.current = autoSwitchConfig; }, [autoSwitchConfig]);
  useEffect(() => { activeBoardSlotRef.current = activeBoardSlot; }, [activeBoardSlot]);
  useEffect(() => { deviceScopeRef.current = currentDeviceScopeKey; }, [currentDeviceScopeKey]);
  useEffect(() => { isConnectedRef.current = isConnected; }, [isConnected]);
  useEffect(() => { boardSlotAliasesRef.current = boardSlotAliases; }, [boardSlotAliases]);

  useEffect(() => {
    let mounted = true;
    autoSwitchService.loadConfig().then((cfg) => {
      if (mounted && cfg) setAutoSwitchConfig(cfg);
    });
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    const unsubCfg =
      api && typeof api.onAutoSwitchConfigChanged === 'function'
        ? api.onAutoSwitchConfigChanged((nextCfg) => {
            if (mounted && nextCfg) {
              setAutoSwitchConfig(autoSwitchService.mergeLocalMeta(nextCfg));
            }
          })
        : null;
    const unsubBg =
      api && typeof api.onBackgroundState === 'function'
        ? api.onBackgroundState((state) => {
            if (mounted && state && typeof state === 'object') {
              setIsBackgroundDeepSleep(Boolean(state.deepSleep));
            }
          })
        : null;
    return () => {
      mounted = false;
      if (typeof unsubCfg === 'function') unsubCfg();
      if (typeof unsubBg === 'function') unsubBg();
    };
  }, []);

  const handleAutoSwitchNotifyChange = useCallback(async (checked) => {
    const nextCfg = toggleAutoSwitchNotifyConfig(autoSwitchConfigRef.current, checked);
    const saved = await autoSwitchService.saveConfig(nextCfg);
    setAutoSwitchConfig(saved);
    return saved;
  }, []);

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (!api || typeof api.onAutoSwitchForeground !== 'function') return undefined;

    const unsub = api.onAutoSwitchForeground(async (fgEvent) => {
      // 游戏防护仅通知神光同步按策略暂停屏幕取色或收敛灯效帧率，不阻断单次自动切换板载
      const guardState = gameGuardService.handleForegroundEvent(fgEvent);
      rgbSyncEngine.setGameGuardState(guardState);

      if (!isAutoSwitchPluginEnabledRef.current) return;
      const cfg = autoSwitchConfigRef.current;
      const activeSparkScope = deviceScopeRef.current || 'default';
      const curSparkSlot = activeBoardSlotRef.current || 'Config1';
      const trackedDevices = Array.isArray(availableAutoSwitchDevicesRef.current)
        ? availableAutoSwitchDevicesRef.current
        : [];
      const connectedTargets = trackedDevices.filter((d) => d && d.connected);
      if (connectedTargets.length === 0 && isConnectedRef.current) {
        connectedTargets.push({
          key: activeSparkScope,
          name: chipDeviceName,
          connected: true,
          category: 'keyboard',
          isExtensionDevice: false,
        });
      }
      if (connectedTargets.length === 0) {
        const preview = resolveAutoSwitchTarget(cfg, fgEvent, activeSparkScope, curSparkSlot);
        if (preview.matched || preview.isFallback) {
          setAutoSwitchActiveMatch({
            rule: preview.rule,
            targetSlot: preview.targetSlot || curSparkSlot,
            isFallback: preview.isFallback,
            exeName: fgEvent?.exeName || fgEvent?.exe || '',
            ts: Date.now(),
          });
        }
        return;
      }

      if (autoSwitchBusyRef.current || isSwitchingSlotBusyRef.current) return;
      autoSwitchBusyRef.current = true;
      try {
        const activeSlotsByDevice = {
          ...(extActiveSlotsRef.current || {}),
          [activeSparkScope]: curSparkSlot,
        };
        const result = await dispatchMultiDeviceAutoSwitch({
          config: cfg,
          fgEvent,
          devices: connectedTargets,
          activeSlotsByDevice,
          timeoutMs: 1200,
          switchDeviceSlot: async (dev, targetSlot, slotIndex) => {
            if (!dev.isExtensionDevice && dev.key === activeSparkScope) {
              if (curSparkSlot && profileSnapshotsRef.current) {
                profileSnapshotsRef.current[curSparkSlot] = captureCurrentSettingsSnapshot();
                profileService.saveProfileSettingsStore(activeSparkScope, profileSnapshotsRef.current);
              }
              isSwitchingProfileRef.current = true;
              activeBoardSlotRef.current = targetSlot;
              setActiveBoardSlot(targetSlot);
              const targetSnapshot =
                profileSnapshotsRef.current?.[targetSlot] || profileService.defaultSnapshotForSlot(targetSlot);
              restoreSettingsSnapshot(targetSnapshot);
              if (isConnectedRef.current) {
                // 仅切换板载槽位，严禁调用 GFSParamSave 擦写 Flash
                await keyboardService.setBoardConfig(targetSlot);
              }
              return true;
            }
            const provider = capabilityBus.getProvider?.(dev.key, 'cap:profile.slot@1');
            if (provider && typeof provider.switchSlot === 'function') {
              await provider.switchSlot(slotIndex);
              extActiveSlotsRef.current = {
                ...(extActiveSlotsRef.current || {}),
                [dev.key]: targetSlot,
              };
              return true;
            }
            return false;
          },
        });

        if (result.matchedRule || result.isFallback) {
          const firstSwitched = result.switched[0];
          setAutoSwitchActiveMatch({
            rule: result.matchedRule,
            targetSlot: firstSwitched?.targetSlot || curSparkSlot,
            isFallback: result.isFallback,
            exeName: fgEvent?.exeName || fgEvent?.exe || '',
            ts: Date.now(),
          });
        }

        const okSwitched = result.switched.filter((item) => item.ok);
        if (okSwitched.length > 0 && cfg?.notify !== false) {
          const first = okSwitched[0];
          const slotDisplay =
            boardSlotAliasesRef.current?.[first.targetSlot] || first.targetSlot.replace('Config', '配置 ');
          const slotIdx = String(first.targetSlot).replace(/\D+/g, '') || '1';
          const summaryBody =
            okSwitched.length === 1
              ? result.matchedRule
                ? t('autoSwitch.notifyRuleBody', { app: result.matchedRule.name, slot: slotDisplay })
                : t('autoSwitch.notifyFallbackBody', { slot: slotDisplay })
              : `${result.matchedRule?.name || '默认（桌面）'} -> 已同步 ${okSwitched.length} 台外设`;
          autoSwitchService.notifySwitch(t('autoSwitch.notifyTitle'), summaryBody, {
            badge: `#${slotIdx}`,
            subtitle:
              okSwitched.length === 1
                ? first.name || result.matchedRule?.name || chipDeviceName
                : okSwitched.map((it) => it.name).join(' / ').slice(0, 48),
          });
        }
      } finally {
        setTimeout(() => {
          isSwitchingProfileRef.current = false;
          autoSwitchBusyRef.current = false;
        }, 200);
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [captureCurrentSettingsSnapshot, restoreSettingsSnapshot, t]);

  // 汇聚「键盘 -> 软件 -> 板载槽位」双层绑定所需的全部可用与历史设备列表
  const computeDeviceScopeKeyForItem = useCallback((d) => {
    if (!d) return 'default';
    let prof = d.profile || null;
    if (!prof && d.vendorId != null && d.productId != null) {
      const regProf = customDeviceRegistry?.getProfile ? customDeviceRegistry.getProfile(d.vendorId, d.productId) : null;
      const hwName = d.hardwareName || d.productName || d.displayName || '';
      const matched = findMatchedEcosystemProduct(d.vendorId, d.productId, hwName);
      prof = regProf || (matched ? DEVICE_PROFILES[matched.profileId] || { id: matched.id, layout: matched.layoutName } : null);
    }
    const profileKey = (prof?.id && prof.id !== 'generic_sparklink_kb' && prof.id !== 'default_device')
      ? String(prof.id).toLowerCase()
      : (d.productId ? `dev_${Number(d.productId).toString(16).padStart(4, '0')}` : 'default');
    const rawLayout = prof?.layout || d.layout || '';
    const layoutMatch = String(rawLayout).match(/\d+/);
    const layout = (layoutMatch ? layoutMatch[0] : (rawLayout || '64')).toString().toLowerCase();
    const sn = (d.hardwareInfo?.sn || d.sn || d.serialNumber || '').toString().trim();
    const hasValidSn = sn && sn !== '00000000' && sn !== 'unknown' && sn !== 'undefined';
    let scope = `profile_${profileKey}_lay_${layout}`;
    if (hasValidSn) {
      scope += `_sn_${sn}`;
    }
    return scope;
  }, []);

  const availableAutoSwitchDevicesRef = useRef([]);
  const extActiveSlotsRef = useRef({});

  const availableAutoSwitchDevices = useMemo(() => {
    const labelsMap = {
      ...autoSwitchService.loadDeviceLabels(),
      ...(autoSwitchConfig?.deviceLabels || {}),
    };
    const list = [];
    const seen = new Set();
    const addEntry = (key, name, connected, category = 'keyboard', isExtensionDevice = false) => {
      if (!key || key === ALL_DEVICES_SCOPE) return;
      const cleanKey = String(key).trim();
      if (!cleanKey) return;
      const isActive = cleanKey === currentDeviceScopeKey;
      if (seen.has(cleanKey)) {
        const existing = list.find((item) => item.key === cleanKey);
        if (existing) {
          if (connected) existing.connected = true;
          if (isActive) existing.isActive = true;
          if (category && existing.category === 'peripheral') existing.category = category;
          if (isExtensionDevice) existing.isExtensionDevice = true;
          if (name && (!existing.name || existing.name === cleanKey)) existing.name = name;
        }
        return;
      }
      seen.add(cleanKey);
      list.push({
        key: cleanKey,
        name: (name || labelsMap[cleanKey] || cleanKey).trim(),
        connected: Boolean(connected),
        isActive,
        category: category || 'keyboard',
        isExtensionDevice: Boolean(isExtensionDevice),
      });
    };

    // 预先收集全部历史/规则中的设备键，用于唯一 SN 归并与离线过滤
    const historicKeySet = new Set();
    for (const key of Object.keys(autoSwitchConfig?.defaultSlotsByDevice || {})) {
      if (key && key !== 'default' && key !== ALL_DEVICES_SCOPE) {
        historicKeySet.add(key);
      }
    }
    for (const rule of autoSwitchConfig?.rules || []) {
      if (rule?.targetDeviceKey && rule.targetDeviceKey !== 'default' && rule.targetDeviceKey !== ALL_DEVICES_SCOPE) {
        historicKeySet.add(rule.targetDeviceKey);
      }
      for (const sKey of Object.keys(rule?.slotsByDevice || {})) {
        if (sKey && sKey !== 'default' && sKey !== ALL_DEVICES_SCOPE) {
          historicKeySet.add(sKey);
        }
      }
    }
    const historicKeys = Array.from(historicKeySet);
    const getBaseScopeKey = (k) => String(k || '').split('_sn_')[0];

    // 1. 当前激活设备：仅在已连接或自身已有持久化板载记录时显示，未连接且无记录时不凭空制造离线项
    if (
      currentDeviceScopeKey &&
      (effectiveIsConnected || hasDevicePersistedRecords(autoSwitchConfig, currentDeviceScopeKey))
    ) {
      addEntry(currentDeviceScopeKey, chipDeviceName, effectiveIsConnected);
    }

    // 2. 合并主页扫描设备、多品牌扩展外设（键盘/鼠标/耳机/音响/底座）与已授权硬件池
    const authorizedCandidates = (authorizedDevices || []).filter(
      (d) => d && d.connectable === true && isSupportedSparklinkDevice(d.vendorId, d.productId)
    );
    const candidates = [
      ...(homeDisplayDevices || []),
      ...(liveExtensionDevices || []),
      ...authorizedCandidates,
      ...(discoveredDevicesList || []),
    ];
    for (const d of candidates) {
      if (!d || d.isMock) continue;
      const isSparklink =
        d.vendorId == null || d.productId == null
          ? !d.extensionId && !d.deviceKey
          : isSupportedSparklinkDevice(d.vendorId, d.productId);
      const isExt = Boolean(d.extensionId || (d.deviceKey && !isSparklink));

      if (isExt && !isSparklink) {
        const extKey = String(d.deviceKey || d.id || '').trim();
        if (!extKey) continue;
        const isExtConnected = Boolean(d.connected !== false && (d.connected || d.connectable));
        if (!isExtConnected && !hasDevicePersistedRecords(autoSwitchConfig, extKey)) {
          continue;
        }
        const extName =
          d.hardwareName ||
          d.displayName ||
          d.model ||
          d.productName ||
          d.name ||
          extKey;
        const extCat = inferAutoSwitchDeviceCategory(d);
        addEntry(extKey, extName, isExtConnected, extCat, true);
        continue;
      }

      if (d.vendorId != null && d.productId != null && !isSparklink) {
        continue;
      }
      const scope = computeDeviceScopeKeyForItem(d);
      const rawSn = (d.hardwareInfo?.sn || d.sn || d.serialNumber || '').toString().trim();
      const hasOwnSn = Boolean(
        rawSn && rawSn !== '00000000' && rawSn !== 'unknown' && rawSn !== 'undefined'
      );
      const isCurrentActive = Boolean(
        currentDeviceScopeKey &&
          effectiveIsConnected &&
          (scope === currentDeviceScopeKey ||
            (device && d.hidDevice && d.hidDevice === device) ||
            (device?.id && d.id && d.id === device.id) ||
            (!hasOwnSn &&
              ((device &&
                d.vendorId != null &&
                d.productId != null &&
                d.vendorId === device.vendorId &&
                d.productId === device.productId) ||
                currentDeviceScopeKey.startsWith(`${scope}_sn_`))))
      );
      if (isCurrentActive) {
        addEntry(currentDeviceScopeKey, chipDeviceName, effectiveIsConnected || Boolean(d.connected || d.connectable));
        continue;
      }
      const matchedSnKey = !hasOwnSn ? resolveUniqueSnSiblingKey(scope, historicKeys) : null;
      const finalScope = matchedSnKey || scope;
      const isCandidateConnected = Boolean(d.connected || d.connectable);
      if (!isCandidateConnected && !hasDevicePersistedRecords(autoSwitchConfig, finalScope)) {
        continue;
      }
      const resolvedName = resolveHardwareDeviceName({
        hardwareInfo: d.hardwareInfo,
        device: d,
        hidDevice: d.hidDevice,
        profile: d.profile,
        fallback: d.displayName || d.productName || d.name || finalScope,
      });
      addEntry(finalScope, resolvedName, isCandidateConnected);
    }

    // 3. 合并历史规则与非默认 Config1 桌面配置中保留有真实记录的离线设备（0 规则且无自定义默认槽位绝不显示）
    const resolveHistoricLabel = (k) => {
      if (labelsMap[k]) return labelsMap[k];
      const match = String(k).match(/^profile_(.+?)_lay_(\d+)/i);
      if (match) {
        const profId = match[1];
        const profObj = Object.values(DEVICE_PROFILES).find((p) => String(p.id).toLowerCase() === profId);
        if (profObj?.name) return profObj.name;
        return profId.replace(/[_-]+/g, ' ').toUpperCase();
      }
      return k;
    };

    const connectedBaseKeys = new Set(
      list.filter((item) => item.connected).map((item) => getBaseScopeKey(item.key))
    );
    for (const key of historicKeys) {
      if (seen.has(key)) continue;
      if (!hasDevicePersistedRecords(autoSwitchConfig, key)) continue;
      const hasExclusiveRule = (autoSwitchConfig?.rules || []).some(
        (r) => getRuleTargetDeviceKey(r) === key
      );
      if (connectedBaseKeys.has(getBaseScopeKey(key)) && !hasExclusiveRule) {
        continue;
      }
      addEntry(key, resolveHistoricLabel(key), false);
    }

    return list;
  }, [
    authorizedDevices,
    autoSwitchConfig?.defaultSlotsByDevice,
    autoSwitchConfig?.deviceLabels,
    autoSwitchConfig?.rules,
    chipDeviceName,
    computeDeviceScopeKeyForItem,
    currentDeviceScopeKey,
    device,
    discoveredDevicesList,
    effectiveIsConnected,
    homeDisplayDevices,
    liveExtensionDevices,
  ]);

  useEffect(() => {
    availableAutoSwitchDevicesRef.current = availableAutoSwitchDevices;
    const labelsToSave = {};
    for (const dev of availableAutoSwitchDevices) {
      if (dev?.key && dev?.name && dev.name !== dev.key) {
        labelsToSave[dev.key] = dev.name;
      }
    }
    if (Object.keys(labelsToSave).length > 0) {
      autoSwitchService.saveDeviceLabels(labelsToSave);
    }
  }, [availableAutoSwitchDevices]);

  const handleToggleAutoSwitchQuick = async () => {
    const nextEnabled = !autoSwitchConfig.enabled;
    const saved = await autoSwitchService.saveConfig({ ...autoSwitchConfig, enabled: nextEnabled });
    setAutoSwitchConfig(saved);
    addToast({
      message: nextEnabled ? t('autoSwitch.toastEnabled') : t('autoSwitch.toastDisabled'),
      type: nextEnabled ? 'success' : 'info',
    });
  };

  // 重命名板载槽位并写入硬件 Flash (使官网驱动完全同步互通)
  const handleRenameBoardSlot = async (slotKey, newName) => {
    const cleanName = (newName || '').trim();
    if (!cleanName) return false;

    // 1. 本地别名更新与持久化
    const updatedAliases = profileService.setOnboardSlotAlias(currentDeviceScopeKey, slotKey, cleanName);
    setBoardSlotAliases({ ...updatedAliases });

    // 2. 写入键盘硬件 Flash (使官网驱动完全同步互通)
    if (isConnected) {
      const slotIndex = ['Config1', 'Config2', 'Config3', 'Config4'].indexOf(slotKey);
      if (slotIndex >= 0) {
        const ok = await keyboardService.setBoardConfigName(slotIndex, cleanName);
        if (ok) {
          addToast({
            message: `配置已重命名为「${cleanName}」并成功写入键盘硬件！官网驱动将同步显示。`,
            type: 'success'
          });
          return true;
        } else {
          addToast({
            message: `已保存本地名称「${cleanName}」，硬件写入失败，请检查连接。`,
            type: 'warning'
          });
          return false;
        }
      }
    } else {
      addToast({
        message: `已更新名称「${cleanName}」，连接物理键盘后将同步写入板载硬件。`,
        type: 'info'
      });
      return true;
    }
  };

  // 更新用户自定义备注 (杜绝无端猜测，仅由用户自填)
  const handleUpdateSlotRemark = (slotKey, remark) => {
    const updated = profileService.setOnboardSlotRemark(currentDeviceScopeKey, slotKey, remark);
    setBoardSlotRemarks({ ...updated });
  };

  // 应用配置方案到键盘硬件（全量跟随：全局 AP/RT、单键特调、混轴、改键、高级键、灯光）
  const handleApplyProfileToHardware = async (profileOrParams) => {
    if (!profileOrParams) return false;
    const isFullProfile = !!(profileOrParams.params || profileOrParams.perKeyPerformances || profileOrParams.customKeyMappings || profileOrParams.lightingConfig);
    const params = isFullProfile ? (profileOrParams.params || {}) : profileOrParams;
    const perKeyPerfs = isFullProfile ? (profileOrParams.perKeyPerformances || {}) : (perKeyPerformances || {});
    const perKeySw = isFullProfile ? (profileOrParams.perKeySwitches || {}) : (perKeySwitches || {});
    const keyMaps = isFullProfile ? profileOrParams.customKeyMappings : null;
    const lightingCfg = isFullProfile ? profileOrParams.lightingConfig : null;
    const higherKeysCfg = isFullProfile ? profileOrParams.higherKeys : null;
    const macrosCfg = isFullProfile ? profileOrParams.macros : null;

    // 1. 同步全局触发与性能状态
    if (params.actuationPoint !== undefined) setActuationPoint(params.actuationPoint);
    if (params.rtEnabled !== undefined) setRtEnabled(params.rtEnabled);
    if (params.rtPress !== undefined) {
      setRtPress(params.rtPress);
      setRtPressPrecision(`${params.rtPress}mm`);
    }
    if (params.rtRelease !== undefined) {
      setRtRelease(params.rtRelease);
      setRtReleasePrecision(`${params.rtRelease}mm`);
    }
    if (params.initialDeadzone !== undefined) setDeadzone(params.initialDeadzone);
    if (params.bottomDeadzone !== undefined) setBottomDeadzone(params.bottomDeadzone);
    if (params.shakeFilter !== undefined) setShakeFilter(params.shakeFilter);
    if (params.antiGhosting !== undefined) {
      setAntiGhosting(params.antiGhosting);
      if (isConnected) keyboardService.setShakeOptimization(params.antiGhosting).catch(() => {});
    }
    if (params.pollingRate !== undefined) {
      setPollingRate(params.pollingRate);
      // * 修正：回报率必须走 setRateOfReturn/setUSBMode。
      //   原先误调 setPerformance(数值)，会向单片机下发一条缺少 row/col/mode 的畸形性能报文。
      if (isConnected) keyboardService.setRateOfReturn(params.pollingRate).catch(() => {});
    }
    if (params.furyMode !== undefined) updateFuryMode(params.furyMode);
    if (params.continuousRt !== undefined) setContinuousRt(params.continuousRt);

    // 2. 同步全量单键特调、改键、灯光与扩展配置到 React State
    // 物理硬件原则：轴体设置 (混轴 perKeySwitches 与主轴体) 是当前物理键盘的全局硬件装配属性
    // 应用/切换配置仅改变各键的触发/RT/死区参数，绝不覆盖篡改已装配并校准好的轴体电气参数！
    if (isFullProfile) {
      setPerKeyPerformances(perKeyPerfs);
      // 仅当当前键盘未配置任何混轴且配置方案中明确包含混轴时，才作为初始混轴补充，绝不暴力冲掉已有装配
      if (Object.keys(perKeySwitches).length === 0 && perKeySw && Object.keys(perKeySw).length > 0) {
        updateDeviceSwitches(perKeySw);
      }
      if (keyMaps) {
        setCustomKeyMappings(keyMaps);
        if (currentDeviceScopeKey) {
          try {
            localStorage.setItem(`sparklink_custom_key_mappings_${currentDeviceScopeKey}`, JSON.stringify(keyMaps));
          } catch (e) {}
        }
      }
      if (higherKeysCfg) {
        if (Array.isArray(higherKeysCfg.configuredHigherKeys)) setConfiguredHigherKeys(higherKeysCfg.configuredHigherKeys);
        if (higherKeysCfg.socdKeys) setSocdKeys(higherKeysCfg.socdKeys);
      }
      if (macrosCfg && Array.isArray(macrosCfg) && typeof macroService?.saveAllMacros === 'function') {
        macroService.saveAllMacros(macrosCfg);
      }
      if (lightingCfg) {
        if (typeof lightingCfg.isLightingOn === 'boolean') setIsLightingOn(lightingCfg.isLightingOn);
        if (typeof lightingCfg.lightingMode === 'number') setLightingMode(lightingCfg.lightingMode);
        if (typeof lightingCfg.selectStaticColor === 'number') setSelectStaticColor(lightingCfg.selectStaticColor);
        if (typeof lightingCfg.lightingBrightness === 'number') setLightingBrightness(lightingCfg.lightingBrightness);
        if (typeof lightingCfg.lightingSpeed === 'number') setLightingSpeed(lightingCfg.lightingSpeed);
        if (typeof lightingCfg.lightingDirection === 'number') setLightingDirection(lightingCfg.lightingDirection);
        if (typeof lightingCfg.currentLightingColor === 'string') setCurrentLightingColor(lightingCfg.currentLightingColor);
        if (lightingCfg.customKeyColors && typeof lightingCfg.customKeyColors === 'object') {
          setCustomKeyColors(lightingCfg.customKeyColors);
        }
      }
    }

    // 3. 当设备在线时，将全键盘按键性能与轴体配置批量写入固件闪存
    if (isConnected) {
      const allKeyIds = VISUAL_KEY_ORDER.map(k => k.id);
      const effectiveGlobalNormalPress = params.actuationPoint ?? actuationPoint;
      const effectiveGlobalRtEnabled = params.rtEnabled !== undefined ? params.rtEnabled : rtEnabled;
      const effectiveGlobalRtPress = params.rtPress ?? (effectiveGlobalRtEnabled ? (rtPress || 0.01) : 0);
      const effectiveGlobalRtRelease = params.rtRelease ?? (effectiveGlobalRtEnabled ? (rtRelease || 0.01) : 0);
      const effectiveGlobalDeadzone = params.initialDeadzone ?? deadzone;
      const effectiveGlobalBottomDeadzone = params.bottomDeadzone ?? bottomDeadzone;
      const effectiveGlobalContinuousRt = params.continuousRt !== undefined ? params.continuousRt : continuousRt;
      // 官方协议 PerformanceTriggerMode: 0 = Normal(关闭RT), 1 = RT(开启RT且开启连续RT), 2 = IntervalRT(开启RT且关闭连续RT)
      const effectiveGlobalMode = !effectiveGlobalRtEnabled ? 0 : (canContinuousRt && !effectiveGlobalContinuousRt ? 2 : 1);
      const effectiveGlobalFilter = params.shakeFilter ?? shakeFilter;

      const entries = allKeyIds.flatMap((id) => {
        const coords = expandHwCoordsForWrite(id);
        if (!coords.length) return [];

        const pKey = perKeyPerfs[id];
        const normalPress = pKey?.normalPress ?? effectiveGlobalNormalPress;
        const rtPressVal = pKey?.rtPress ?? effectiveGlobalRtPress;
        const rtReleaseVal = pKey?.rtRelease ?? effectiveGlobalRtRelease;
        const deadZoneTop = pKey?.pressDeadStroke ?? effectiveGlobalDeadzone;
        const deadZoneBottom = pKey?.releaseDeadStroke ?? effectiveGlobalBottomDeadzone;
        const mode = pKey?.mode ?? effectiveGlobalMode;

        // 核心锁定：轴体电气参数严格使用当前物理键盘已装配并校准好的轴体，避免方案切换篡改轴体导致必须重新校准！
        const swName = perKeySwitches[id] || currentAxis.name;
        const axisObj = axisList.find(a => a.name === swName);

        const overrides = {
          normalPress,
          rtFirstTouch: normalPress,
          rtPress: rtPressVal,
          rtRelease: rtReleaseVal,
          deadZoneTop,
          deadZoneBottom,
          pressDeadStroke: deadZoneTop,
          releaseDeadStroke: deadZoneBottom,
          filter: effectiveGlobalFilter,
          mode,
          ...(pKey?.axisV2Id !== undefined ? { axisV2Id: pKey.axisV2Id } : (axisObj?.axisId !== undefined ? { axisV2Id: axisObj.axisId } : {})),
          ...(pKey?.axisRangeMax !== undefined ? { axisRangeMax: pKey.axisRangeMax } : (axisObj?.maxTravel !== undefined ? { axisRangeMax: axisObj.maxTravel } : {})),
          ...(pKey?.axisCoefficient !== undefined ? { axisCoefficient: pKey.axisCoefficient } : (axisObj?.coefficient !== undefined ? { axisCoefficient: axisObj.coefficient } : {})),
        };

        return coords.map((c) => ({ row: c.row, col: c.col, overrides }));
      });

      if (entries.length > 0) {
        const { ok, total, saved } = await keyboardService.writePerformanceBatch(entries);
        console.log(`[ProfileManager] 全键性能与轴体写入硬件: ${ok}/${total}, 闪存保存: ${saved}`);
      }

      // 4. 改键下发 (如果配置包含改键数据)
      if (keyMaps && typeof keyMaps === 'object') {
        const layerMap = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 };
        let hasCustomKey = false;
        for (const [layerKey, layerIndex] of Object.entries(layerMap)) {
          const mapping = keyMaps[layerKey];
          if (!mapping || typeof mapping !== 'object') continue;
          for (const [keyId, keyItem] of Object.entries(mapping)) {
            if (!keyItem || !keyItem.id) continue;
            const hw = findHwCoords(keyId);
            const keycode = HID_KEYCODES[keyItem.id];
            if (hw && keycode != null) {
              hasCustomKey = true;
              await keyboardService.setKeycode({ layer: layerIndex, row: hw.row, col: hw.col, keycode }).catch(() => {});
            }
          }
        }
        if (hasCustomKey) {
          await keyboardService.paramSave('Layout').catch(() => {});
        }
      }

      // 5. 灯效与单键背光下发 (如果配置包含灯效数据)
      if (lightingCfg && typeof lightingCfg === 'object') {
        const targetMode = lightingCfg.lightingMode ?? lightingMode;
        const targetBrightness = lightingCfg.lightingBrightness ?? lightingBrightness;
        const targetSpeed = lightingCfg.lightingSpeed ?? lightingSpeed;
        const targetOpen = lightingCfg.isLightingOn ?? isLightingOn;
        const targetTop = lightingCfg.topLightEnabled ?? topLightEnabled;
        const targetBottom = lightingCfg.bottomLightEnabled ?? bottomLightEnabled;
        const effectiveOpen = !targetOpen ? 'Close' : (isDoubleLight ? ((targetTop && targetBottom) ? 'Open' : targetTop ? 'OpenUp' : 'OpenDown') : 'Open');
        const lamp = isDoubleLight ? 'DoubleLighting' : 'SingleLighting';
        await keyboardService.setLightingBase('Keyboard', targetMode, targetBrightness, targetSpeed, lamp, {
          open: effectiveOpen,
          direction: lightingCfg.lightingDirection ?? lightingDirection,
          color: lightingCfg.currentLightingColor ?? currentLightingColor,
        }).catch(() => {});

        if (lightingCfg.customKeyColors && Object.keys(lightingCfg.customKeyColors).length > 0) {
          const lightEntries = Object.entries(lightingCfg.customKeyColors).map(([kId, hex]) => {
            const hw = findHwCoords(kId);
            return hw ? { row: hw.row, col: hw.col, hex } : null;
          }).filter(Boolean);
          if (lightEntries.length > 0) {
            await keyboardService.setCustomKeyLighting(lightEntries).catch(() => {});
          }
        }
      }

      addToast({
        message: '配置方案已全量写入键盘硬件与板载闪存！',
        type: 'success'
      });
    } else {
      addToast({
        message: '配置方案已成功载入本地（设备未连接，连接键盘后即可一键写入硬件）',
        type: 'info'
      });
    }

    // 6. 同步更新当前板载槽位的快照缓存与持久化
    if (activeBoardSlot && profileSnapshotsRef.current) {
      const snap = {
        performance: {
          actuationPoint: params.actuationPoint ?? actuationPoint,
          rtEnabled: params.rtEnabled ?? rtEnabled,
          rtPress: params.rtPress ?? rtPress,
          rtRelease: params.rtRelease ?? rtRelease,
          deadzone: params.initialDeadzone ?? deadzone,
          bottomDeadzone: params.bottomDeadzone ?? bottomDeadzone,
          shakeFilter: params.shakeFilter ?? shakeFilter,
          antiGhosting: params.antiGhosting ?? antiGhosting,
          furyMode: params.furyMode ?? furyMode,
          continuousRt: params.continuousRt ?? continuousRt,
          pollingRate: params.pollingRate ?? pollingRate,
          perKeyPerformances: perKeyPerfs,
        },
        switches: {
          currentAxis: currentAxis,
          perKeySwitches: perKeySwitches,
        },
        lighting: lightingCfg || {
          isLightingOn,
          lightingMode,
          selectStaticColor,
          lightingBrightness,
          lightingSpeed,
          lightingDirection,
          currentLightingColor,
          customKeyColors,
        },
        higherKeys: higherKeysCfg || {
          configuredHigherKeys,
          socdKeys,
        },
        keyMappings: keyMaps || customKeyMappings,
        macros: macrosCfg || macroService.getAllMacros(),
      };
      profileSnapshotsRef.current[activeBoardSlot] = snap;
      profileService.saveProfileSettingsStore(currentDeviceScopeKey, profileSnapshotsRef.current);
    }

    return true;
  };

  // 防自显优化开关 (与硬件固件双向同步：开启抑制极限精度抖动，关闭直通ADC)
  const handleAntiGhostingChange = async (val) => {
    setAntiGhosting(val);
    if (keyboardService.connected) {
      try {
        await keyboardService.setShakeOptimization(val);
      } catch (e) {
        console.error('[SparkLink HID] 写入防自显开关失败:', e);
      }
    }
    addToast({
      message: val ? '防自显已开启 (已启用硬件抖动抑制，防止极限精度自触)' : '防自显已关闭 (掉电重启后将恢复开启)',
      type: 'info'
    });
  };


  const syncedDeviceIdRef = useRef(null);

  useEffect(() => {
    // 异步加载星闪云端与本地轴体库
    axisService.loadAxisList().then((list) => {
      if (list && list.length > 0) {
        setAxisList(list);
      }
    });

    const unsubscribe = keyboardService.subscribe(async (state) => {
      const stateSn = state.info?.sn || state.device?.serialNumber || '';
      const hasValidStateSn = isValidSparkLinkSN(stateSn);
      const isReallyConnected = !!(state.connected && state.device && hasValidStateSn);
      setIsConnected(isReallyConnected);
      setDevice(isReallyConnected ? (state.device || null) : null);
      if (isReallyConnected && state.info) setHardwareInfo(state.info);
      else if (!isReallyConnected) setHardwareInfo(null);
      if (state.deviceFeatures) setHardwareFeatures(state.deviceFeatures);
      if (state.deviceProtocol) setHardwareProtocol(state.deviceProtocol);
      if (state.deviceList && state.deviceList.length > 0) {
        setDiscoveredDevicesList(state.deviceList);
      }
      if (state.profile && !PROFILE_LOCKED) {
        setDeviceProfile(state.profile);
      }

      if (!isReallyConnected || !state.device) {
        syncedDeviceIdRef.current = null;
        return;
      }

      // 关键防抖：同一设备只在首次连接成功时执行一次板载回读，防止频繁重渲染与 USB HID 死锁
      const devKey = `${state.device.vendorId}:${state.device.productId}`;
      if (syncedDeviceIdRef.current === devKey) {
        return;
      }
      syncedDeviceIdRef.current = devKey;

      if (state.connected) {
        // 依据当前机型加载专属校验轴体库，同时保证全局 axisList 始终持有全量总库完整性 (291款，绝不截断为 74 款)
        if (state.profile) {
          axisService.loadAxisListForProfile(state.profile);
        }
        axisService.loadAxisListV3({
          boardId: state.device?.boardId || (state.device?.productId === 0x300d ? '0030000d' : null),
          vid: state.device?.vendorId,
          pid: state.device?.productId
        }).then(() => {
          if (axisService.axes && axisService.axes.length > 0) {
            setAxisList([...axisService.axes]);
          }
        }).catch(() => {});

        // 自动回读当前激活层的板载按键布局 (包含多媒体与 FN 层，错峰串行执行，避免 WebHID 并发错位)
        setTimeout(() => {
          syncBoardKeyLayoutToUi(activeKeybindLayer);
        }, 160);

        // 自动拉取当前板载配置与硬件命名 (与官网驱动双向互通)
        refreshBoardConfigs();

        // 自动读取星闪键盘出厂硬件参数与 SN 码
        keyboardService.getHardwareInfo().then((info) => {
          if (info) setHardwareInfo(info);
        });

        try {
          const hwRate = await keyboardService.getRateOfReturn();
          if (hwRate) {
            setPollingRate(hwRate);
          }
        } catch (e) {
          console.log('读取键盘回报率跳过', e);
        }

        // 读取硬件防自显开关状态 (掉电或默认重置为开启状态)
        try {
          const hwShake = await keyboardService.getShakeOptimization();
          if (typeof hwShake === 'boolean') {
            setAntiGhosting(hwShake);
          }
        } catch (e) {
          console.log('读取防自显状态跳过', e);
        }

        // 初始硬件参数检测 (回报率与出厂轴体)
        let currentDetectedAxis = null;
        try {
          // 动态使用当前配列准确的 Escape 物理矩阵坐标 (AE64-MAX 为 1,0; ES68 为 0,0)
          const escHw = findHwCoords('Escape') || { row: 1, col: 0 };
          const escPerf = await keyboardService.getPerformance(escHw.row, escHw.col);
          if (escPerf && (escPerf.axisV2Id || escPerf.axisRangeMax)) {
            const detectedAxis = axisService.resolveAxisByHardwarePerf(escPerf, deviceProfile, axisList);
            if (detectedAxis) {
              console.log('[App] 从硬件 Esc 键检测到当前真实轴体:', detectedAxis.name, detectedAxis.maxTravel);
              setCurrentAxis(detectedAxis);
              currentDetectedAxis = detectedAxis;
            }
          } else {
            const hwAxis = await keyboardService.getDefaultAxis();
            if (hwAxis && hwAxis.id) {
              const found = axisService.getAxisById(hwAxis.id);
              if (found) {
                setCurrentAxis(found);
                currentDetectedAxis = found;
              }
            }
          }
        } catch (e) {
          console.log('读取键盘当前轴体略过', e);
        }

        // 连接后回读板载灯光基础参数 (模式、亮度、速度、开关、色彩)
        try {
          const hwLight = await keyboardService.getLightingBase('Keyboard', 'Base', isDoubleLight ? 'DoubleLighting' : 'SingleLighting');
          if (hwLight && typeof hwLight === 'object') {
            if (typeof hwLight.mode === 'number') {
              setLightingMode(hwLight.mode); // 直接使用真实硬件 mode (0~19)
            }
            if (typeof hwLight.selectStaticColor === 'number') {
              setSelectStaticColor(hwLight.selectStaticColor);
            }
            if (typeof hwLight.luminance === 'number') {
              setLightingBrightness(hwLight.luminance);
            }
            if (typeof hwLight.speed === 'number') {
              setLightingSpeed(hwLight.speed);
            }
            if (hwLight.direction !== undefined) {
              const dirNum = (hwLight.direction === 1 || hwLight.direction === 'Backward') ? 1 : 0;
              setLightingDirection(dirNum);
            }
            if (hwLight.open !== undefined) {
              const rawOpen = hwLight.open;
              const isTop = rawOpen === 'Open' || rawOpen === 'OpenUp' || rawOpen === 3 || rawOpen === 2 || rawOpen === true;
              const isBottom = rawOpen === 'Open' || rawOpen === 'OpenDown' || rawOpen === 3 || rawOpen === 1 || rawOpen === true;
              const isOpen = isTop || isBottom;
              setIsLightingOn(isOpen);
              setTopLightEnabled(isTop);
              setBottomLightEnabled(isBottom);
            }
            console.log('[SparkLink HID] 已从板载内存同步灯光参数:', hwLight);
          }
        } catch (e) {
          console.log('读取板载灯光参数跳过', e);
        }

        // 连接后回读装饰灯/底灯板载参数 (模式、亮度、速度、开关、色彩)
        try {
          const hwDecorate = await keyboardService.getLightingBase('Decorate1', 'Base', 'SingleLighting');
          if (hwDecorate && typeof hwDecorate === 'object') {
            if (typeof hwDecorate.mode === 'number') {
              setStripMode(hwDecorate.mode);
            }
            if (typeof hwDecorate.selectStaticColor === 'number') {
              setStripStaticColor(hwDecorate.selectStaticColor);
            }
            if (typeof hwDecorate.luminance === 'number') {
              setStripBrightness(hwDecorate.luminance);
            }
            if (typeof hwDecorate.speed === 'number') {
              setStripSpeed(hwDecorate.speed);
            }
            if (hwDecorate.direction !== undefined) {
              const dirNum = (hwDecorate.direction === 1 || hwDecorate.direction === 'Backward') ? 1 : 0;
              setStripDirection(dirNum);
            }
            if (hwDecorate.open !== undefined) {
              const isOpen = hwDecorate.open === 'Open' || hwDecorate.open === 3 || hwDecorate.open === true;
              setStripLightEnabled(isOpen);
            }
            console.log('[SparkLink HID] 已从板载内存同步底灯参数:', hwDecorate);
          }
        } catch (e) {
          console.log('读取板载底灯参数跳过', e);
        }

        // 连接后回读真实硬件按键 (优先 KeyA / KeyW) 的板载触发性能参数，让界面与键盘同步
        try {
          const refKey = ACTIVE_LAYOUT.flat().find((k) => k.id === 'KeyA') || ACTIVE_LAYOUT.flat().find((k) => k.id === 'KeyW');
          if (refKey) {
            const refHw = findHwCoords(refKey.id) || { row: refKey.row, col: refKey.col };
            const perf = await keyboardService.getPerformance(refHw.row, refHw.col);
            if (perf && typeof perf === 'object') {
              const readAP = (perf.mode === 1 && typeof perf.rtFirstTouch === 'number' && perf.rtFirstTouch > 0)
                ? perf.rtFirstTouch
                : (typeof perf.rtFirstTouch === 'number' && perf.rtFirstTouch > 0 ? perf.rtFirstTouch : perf.normalPress);
              if (typeof readAP === 'number' && readAP > 0) {
                setActuationPoint(parseFloat(readAP.toFixed(3)));
              }
              const readLogicalOverrides = () => {
                const stabOn = stabilityModeEnabledRef.current;
                const rtStab = rtStabilityRef.current;
                const rtOn = Boolean(rtStab?.enabled);
                if (!stabOn && !rtOn) return null;
                try {
                  const sk = currentDeviceScopeKey || deviceProfile?.id || deviceProfile?.model || 'default';
                  const stabRaw = stabOn ? localStorage.getItem(`sparklink_stability_logical_dz_${sk}`) : null;
                  const rtRaw = rtOn ? localStorage.getItem(`sparklink_rt_stability_logical_${sk}`) : null;
                  const stabParsed = stabRaw ? JSON.parse(stabRaw) : null;
                  const rtParsed = rtRaw ? JSON.parse(rtRaw) : null;
                  const rtPreset = rtOn ? resolveRtStabilityPreset(rtStab.level) : null;
                  return {
                    top: typeof stabParsed?.top === 'number' ? stabParsed.top : rtParsed?.top,
                    bottom: typeof stabParsed?.bottom === 'number' ? stabParsed.bottom : rtParsed?.bottom,
                    rtPress: rtParsed?.rtPress,
                    rtRelease: rtParsed?.rtRelease,
                    dzFloor: Math.max(stabOn ? 0.10 : 0, rtPreset?.deadzoneFloor || 0),
                    rtFloor: rtPreset?.minRtFloor || 0,
                  };
                } catch (e) {
                  return null;
                }
              };
              const logicalOv = readLogicalOverrides();
              if (typeof perf.rtPress === 'number' && perf.rtPress > 0) {
                const hwRtPress = parseFloat(perf.rtPress.toFixed(3));
                const effRtPress =
                  logicalOv &&
                  logicalOv.rtFloor > 0 &&
                  typeof logicalOv.rtPress === 'number' &&
                  logicalOv.rtPress < logicalOv.rtFloor &&
                  Math.abs(hwRtPress - logicalOv.rtFloor) <= 0.002
                    ? logicalOv.rtPress
                    : hwRtPress;
                if (
                  effRtPress <= 0.005 &&
                  shouldAutoEnableFuryMode({
                    hasUltraPrecision: true,
                    currentFuryMode: furyModeRef.current,
                    userDisabledFury: userDisabledFuryRef.current,
                    alreadyHydrated: hasHydratedFuryForDeviceRef.current,
                  })
                ) {
                  updateFuryMode(true);
                }
                setRtPressPrecision((prev) => resolvePrecisionOnKeySelect(prev, effRtPress));
                setRtPress(effRtPress);
              }
              if (typeof perf.rtRelease === 'number' && perf.rtRelease > 0) {
                const hwRtRelease = parseFloat(perf.rtRelease.toFixed(3));
                const effRtRelease =
                  logicalOv &&
                  logicalOv.rtFloor > 0 &&
                  typeof logicalOv.rtRelease === 'number' &&
                  logicalOv.rtRelease < logicalOv.rtFloor &&
                  Math.abs(hwRtRelease - logicalOv.rtFloor) <= 0.002
                    ? logicalOv.rtRelease
                    : hwRtRelease;
                if (
                  effRtRelease <= 0.005 &&
                  shouldAutoEnableFuryMode({
                    hasUltraPrecision: true,
                    currentFuryMode: furyModeRef.current,
                    userDisabledFury: userDisabledFuryRef.current,
                    alreadyHydrated: hasHydratedFuryForDeviceRef.current,
                  })
                ) {
                  updateFuryMode(true);
                }
                setRtReleasePrecision((prev) => resolvePrecisionOnKeySelect(prev, effRtRelease));
                setRtRelease(effRtRelease);
              }
              if (typeof perf.pressDeadStroke === 'number' && perf.pressDeadStroke >= 0) {
                const hwTop = parseFloat(perf.pressDeadStroke.toFixed(3));
                const maskedTop =
                  logicalOv &&
                  logicalOv.dzFloor > 0 &&
                  typeof logicalOv.top === 'number' &&
                  logicalOv.top < logicalOv.dzFloor &&
                  Math.abs(hwTop - logicalOv.dzFloor) <= 0.002
                    ? logicalOv.top
                    : hwTop;
                setDeadzone(maskedTop);
              }
              if (typeof perf.releaseDeadStroke === 'number' && perf.releaseDeadStroke >= 0) {
                const hwBottom = parseFloat(perf.releaseDeadStroke.toFixed(3));
                const maskedBottom =
                  logicalOv &&
                  logicalOv.dzFloor > 0 &&
                  typeof logicalOv.bottom === 'number' &&
                  logicalOv.bottom < logicalOv.dzFloor &&
                  Math.abs(hwBottom - logicalOv.dzFloor) <= 0.002
                    ? logicalOv.bottom
                    : hwBottom;
                setBottomDeadzone(maskedBottom);
              }
              if (perf.mode !== undefined) {
                // 官方协议规范 (PerformanceTriggerMode):
                // 0x00: Normal (关闭快速触发 RT)
                // 0x01: RT (开启快速触发且开启连续快速触发 Continuous RT)
                // 0x02: IntervalRT (开启快速触发且关闭连续快速触发 区间RT)
                const isRt = perf.mode === 1 || perf.mode === 2;
                setRtEnabled(isRt);
                if (isRt) {
                  setContinuousRt(perf.mode === 1);
                }
              }
              console.log('[SparkLink HID] 已从键盘板载内存回读触发参数同步 UI (' + refKey.id + '):', perf);
            }
          }
        } catch (e) {
          console.log('回读键盘触发参数跳过', e);
        }

        // 关键增强：并发回读全键真实硬件轴体电气参数 (axisV2Id)，精准还原每一颗按键安装的真实轴体
        try {
          const allKeys = VISUAL_KEY_ORDER.map((k) => {
            const hw = findHwCoords(k.id);
            return hw ? { id: k.id, row: hw.row, col: hw.col } : null;
          }).filter(Boolean);
          if (allKeys.length > 0) {
            const allPerf = await keyboardService.readAllPerformance(allKeys);
            if (allPerf && Object.keys(allPerf).length > 0) {
              const detectedSwitches = {};
              let hasUltra = false;
              const activeBaseAxis = currentDetectedAxis || currentAxis || getDefaultAxisForProfile(deviceProfile);
              Object.entries(allPerf).forEach(([kId, p]) => {
                const axis = axisService.resolveAxisByHardwarePerf(p, deviceProfile, axisList, activeBaseAxis);
                if (axis && axis.name) {
                  detectedSwitches[kId] = axis.name;
                }
                const rtp = typeof p.rtPress === 'number' ? p.rtPress : null;
                const rtr = typeof p.rtRelease === 'number' ? p.rtRelease : null;
                const ap = typeof p.rtFirstTouch === 'number' ? p.rtFirstTouch : (typeof p.normalPress === 'number' ? p.normalPress : null);
                if ((rtp !== null && rtp <= 0.005 && rtp > 0) ||
                    (rtr !== null && rtr <= 0.005 && rtr > 0) ||
                    (ap !== null && ap < 0.01 && ap > 0)) {
                  hasUltra = true;
                }
              });
              if (Object.keys(detectedSwitches).length > 0) {
                // 仅以本次设备硬件实测上报的真实轴体为准，切断历史旧设备在闭包中的脏缓存污染
                updateDeviceSwitches(detectedSwitches);
                console.log('[SparkLink HID] 已成功从硬件回读全键轴体配置:', Object.keys(detectedSwitches).length, '颗');
              }
              if (hasUltra) {
                updateFuryMode(true);
              }
              // 严格切断历史旧键盘的键位污染，仅保留当前物理键盘的真实活跃键位
              const activeKeySet = new Set(allKeys.map(k => k.id));
              setPerKeyPerformances(() => {
                const clean = {};
                Object.entries(allPerf).forEach(([kId, p]) => {
                  if (activeKeySet.has(kId)) clean[kId] = p;
                });
                return normalizeWholeSpacePerf(clean);
              });
            }
          }
        } catch (e) {
          console.warn('回读全键真实轴体失败略过:', e);
        }
      }
    });

    // 初始执行一次连接尝试
    keyboardService.autoConnect().catch(() => {});
    refreshAuthorizedDevices(true);

    // 连接后探测灯光区域 (主键盘 + 上下装饰灯带) 与板载配置槽位、双灯状态
    keyboardService.getLightingAreas().then((areas) => setLightingAreas(areas));
    keyboardService.isDoubleLighting().then((v) => {
      if (v === 1) setHardwareIsDoubleLight(true);
      else if (v === 0) setHardwareIsDoubleLight(false);
    });
    refreshBoardConfigs();

    // 硬件即插即用原生事件监听
    const onHidChange = () => {
      syncedDeviceIdRef.current = null;
      refreshAuthorizedDevices(true);
      refreshExtensionDevicesRef.current?.({ allowRequestAuth: true }).catch?.(() => {});
    };
    window.__refreshAuthorizedDevices = refreshAuthorizedDevices;
    navigator.hid?.addEventListener?.('connect', onHidChange);
    navigator.hid?.addEventListener?.('disconnect', onHidChange);

    // 守护心跳：仅在未连接且未处于回报率重置序列时每 4 秒尝试一次自动发现；一旦连接，绝不再发起多余硬件指令！
    const autoScanInterval = setInterval(() => {
      if (!keyboardService.connected && !keyboardService.isResettingRate) {
        refreshAuthorizedDevices(true);
      }
    }, 4000);

    // 按键超时定时器集合，防止系统全局热键（如 QQ 截图 Ctrl+Alt+A、Win+Shift+S 等）截断事件导致按键永久常驻挂死
    const keyTimersMap = new Map();

    const clearAllLiveTravels = () => {
      keyTimersMap.forEach((timer) => clearTimeout(timer));
      keyTimersMap.clear();
      setLiveTravels((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    };

    // 校验物理修饰键真实状态（通过 MouseEvent / KeyboardEvent 的 ctrlKey, altKey, shiftKey, metaKey 真实硬件状态）
    const syncModifierStates = (e) => {
      setLiveTravels((prev) => {
        let changed = false;
        const next = { ...prev };

        if (!e.ctrlKey && (next['ControlLeft'] || next['ControlRight'])) {
          delete next['ControlLeft'];
          delete next['ControlRight'];
          if (keyTimersMap.has('ControlLeft')) { clearTimeout(keyTimersMap.get('ControlLeft')); keyTimersMap.delete('ControlLeft'); }
          if (keyTimersMap.has('ControlRight')) { clearTimeout(keyTimersMap.get('ControlRight')); keyTimersMap.delete('ControlRight'); }
          changed = true;
        }
        if (!e.altKey && (next['AltLeft'] || next['AltRight'])) {
          delete next['AltLeft'];
          delete next['AltRight'];
          if (keyTimersMap.has('AltLeft')) { clearTimeout(keyTimersMap.get('AltLeft')); keyTimersMap.delete('AltLeft'); }
          if (keyTimersMap.has('AltRight')) { clearTimeout(keyTimersMap.get('AltRight')); keyTimersMap.delete('AltRight'); }
          changed = true;
        }
        if (!e.shiftKey && (next['ShiftLeft'] || next['ShiftRight'])) {
          delete next['ShiftLeft'];
          delete next['ShiftRight'];
          if (keyTimersMap.has('ShiftLeft')) { clearTimeout(keyTimersMap.get('ShiftLeft')); keyTimersMap.delete('ShiftLeft'); }
          if (keyTimersMap.has('ShiftRight')) { clearTimeout(keyTimersMap.get('ShiftRight')); keyTimersMap.delete('ShiftRight'); }
          changed = true;
        }
        if (!e.metaKey && (next['MetaLeft'] || next['MetaRight'] || next['OSLeft'] || next['OSRight'])) {
          delete next['MetaLeft'];
          delete next['MetaRight'];
          delete next['OSLeft'];
          delete next['OSRight'];
          if (keyTimersMap.has('MetaLeft')) { clearTimeout(keyTimersMap.get('MetaLeft')); keyTimersMap.delete('MetaLeft'); }
          if (keyTimersMap.has('MetaRight')) { clearTimeout(keyTimersMap.get('MetaRight')); keyTimersMap.delete('MetaRight'); }
          changed = true;
        }

        return changed ? next : prev;
      });
    };

    const handleKeyDown = (e) => {
      syncModifierStates(e);
      setLiveTravels((prev) => {
        if (prev[e.code] === 0.95) return prev;
        return { ...prev, [e.code]: 0.95 };
      });

      // 自动超时熔断器：如果 1.2 秒内既无按键长按重复也未收到 keyup（被外部截图工具抢占焦点），自动释放
      if (keyTimersMap.has(e.code)) {
        clearTimeout(keyTimersMap.get(e.code));
      }
      const t = setTimeout(() => {
        setLiveTravels((prev) => {
          if (!prev[e.code]) return prev;
          const copy = { ...prev };
          delete copy[e.code];
          return copy;
        });
        keyTimersMap.delete(e.code);
      }, 1200);
      keyTimersMap.set(e.code, t);
    };

    const handleKeyUp = (e) => {
      if (keyTimersMap.has(e.code)) {
        clearTimeout(keyTimersMap.get(e.code));
        keyTimersMap.delete(e.code);
      }
      setLiveTravels((prev) => {
        if (!prev[e.code]) return prev;
        const copy = { ...prev };
        delete copy[e.code];
        return copy;
      });
      syncModifierStates(e);
    };

    // 窗口失焦（如呼出 QQ 截图、Win+Shift+S、Alt+Tab 切走、锁屏）时立刻清空所有按压残留
    const handleWindowBlur = () => {
      clearAllLiveTravels();
    };

    // 窗口重获焦点时也执行一次复位清空
    const handleWindowFocus = () => {
      clearAllLiveTravels();
    };

    // 页面可见性改变（最小化、遮挡、后台）时清空
    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearAllLiveTravels();
      }
    };

    // 鼠标在页面内移动或点击时，自动根据 e.ctrlKey, e.altKey 等硬件状态矫正修饰键
    const handlePointerActivity = (e) => {
      syncModifierStates(e);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('mousemove', handlePointerActivity, { passive: true });
    window.addEventListener('mousedown', handlePointerActivity, { passive: true });

    // 监听托盘右键设备选择事件 (对齐图五：从托盘点击特定设备呼出驱动并直接定位)
    let unsubscribeTray = null;
    if (window.electronAPI?.onShowDevice) {
      unsubscribeTray = window.electronAPI.onShowDevice((devId) => {
        setCurrentView('device');
      });
    }

    return () => {
      unsubscribe();
      if (unsubscribeTray) unsubscribeTray();
      clearInterval(autoScanInterval);
      clearAllLiveTravels();
      navigator.hid?.removeEventListener?.('connect', onHidChange);
      navigator.hid?.removeEventListener?.('disconnect', onHidChange);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('mousemove', handlePointerActivity);
      window.removeEventListener('mousedown', handlePointerActivity);
    };
  }, []);

  // 用户明确要求：开局 32k 的提示要到进入有 32k 的键盘页面才会提示，绝不在主菜单提示！
  useEffect(() => {
    // 门禁 1：若当前不在键盘详情页面 (currentView !== 'device')，或未连接，绝不自动弹窗
    if (currentView !== 'device') {
      setShowUsb3DriverModal(false);
      return;
    }
    if (!isConnected) {
      return;
    }

    // 门禁 2：若用户已设置不再提醒，不弹窗
    let isDismissed = false;
    try {
      isDismissed = localStorage.getItem('sparklink_usb3_prompt_dismissed') === 'true';
    } catch (e) {}
    if (isDismissed) return;

    // 门禁 3：仅当进入的键盘是真正具备 32K / 16K 高回报率方案的设备时才提示
    const hardCeiling = deviceProfile?.hardRateCeiling || deviceProfile?.hardwareMaxPollingRate || deviceProfile?.maxPollingRate || 8000;
    const is32kKeyboard =
      hardCeiling >= 16000 ||
      (device?.productName && (device.productName.includes('32K') || device.productName.includes('32k') || device.productName.includes('16K'))) ||
      (deviceProfile?.name && (deviceProfile.name.includes('32K') || deviceProfile.name.includes('32k') || deviceProfile.name.includes('16K'))) ||
      (deviceProfile?.scheme && (deviceProfile.scheme.includes('32K') || deviceProfile.scheme.includes('32k'))) ||
      (Array.isArray(deviceProfile?.features) && deviceProfile.features.some((f) => String(f).includes('32K') || String(f).includes('32k')));

    if (!is32kKeyboard) return;

    // 异步查询真实硬件驱动状态
    keyboardService.getUSBModeStatus().then((usbStatus) => {
      if (usbStatus && usbStatus.driverStatus === 1 && !usbStatus.needInstallDriver) {
        return; // 专用驱动已安装且正常工作，不打扰用户
      }
      setShowUsb3DriverModal(true);
    }).catch(() => {
      setShowUsb3DriverModal(true);
    });
  }, [currentView, isConnected, deviceProfile?.id, device?.id]);

  // 键盘 1u 自适应的观察器挂在 kbWrapRef 这个「回调 ref」里，见上方注释。
  // （旧实现在这里放了 useRef + useEffect，元素未挂载时观察器永远挂不上，已移除。）

  // 从所选按键配置中回填参数到下方控制面板（严格对齐气泡解析规则，杜绝反向下发覆盖硬件）
  const syncPanelFromKey = useCallback((keyId, explicitPerf = null) => {
    if (!keyId) return;
    const perf = explicitPerf || perKeyPerformances[keyId];
    if (!perf || typeof perf !== 'object') return;

    // 1. 严格锁定门禁：清除手动编辑标志，并阻止任何自动下发硬件逻辑
    clearUserManualEdit();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }

    // 2. 提取 AP (触发行程)
    // * 字段选择必须跟随模式：
    //   - RT 模式 (mode 1/2)：触发行程取 rtFirstTouch
    //   - Normal 模式 (mode 0)：触发行程取 normalPress
    //   旧实现两分支都取 rtFirstTouch，导致所有非 RT 键显示成出厂默认 0.5mm，
    //   用户看到的就是“满屏 0.50，只有少数 RT 键有真实值”。
    const isRt = perf.mode === 1 || perf.mode === 2;
    let targetAP = null;
    if (isRt) {
      if (typeof perf.rtFirstTouch === 'number' && perf.rtFirstTouch > 0) targetAP = perf.rtFirstTouch;
      else if (typeof perf.normalPress === 'number' && perf.normalPress > 0) targetAP = perf.normalPress;
    } else {
      if (typeof perf.normalPress === 'number' && perf.normalPress > 0) targetAP = perf.normalPress;
      else if (typeof perf.rtFirstTouch === 'number' && perf.rtFirstTouch > 0) targetAP = perf.rtFirstTouch;
    }

    // 3. 提取 RT 灵敏度 (rtPress, rtRelease) 与 RT 开关 (mode)
    const rawRtPress = typeof perf.rtPress === 'number' ? perf.rtPress : null;
    const rawRtRelease = typeof perf.rtRelease === 'number' ? perf.rtRelease : null;
    const targetRtEnabled = perf.mode !== undefined ? (perf.mode === 1 || perf.mode === 2) : null;

    // 关键防御：RT 灵敏度最小为 0.01mm (高性能模式下为 0.005mm/0.001mm)。
    // 若按键此前处于普通模式导致硬件返回 0，必须回退到安全默认灵敏度，杜绝显示 0.00mm！
    const safeDefaultRt = furyMode ? 0.005 : 0.01;
    const targetRtPress = (rawRtPress !== null && rawRtPress > 0) ? rawRtPress : (targetRtEnabled ? safeDefaultRt : null);
    const targetRtRelease = (rawRtRelease !== null && rawRtRelease > 0) ? rawRtRelease : (targetRtEnabled ? safeDefaultRt : null);

    // 4. 极限精度保护：切键绝不把用户当前精度档位变粗/降级，仅当按键值需要更细步长防截断时提升；高性能模式遵循用户手动关闭偏好
    const isUltraPrecision = (targetRtPress !== null && targetRtPress <= 0.005 && targetRtPress > 0) ||
                             (targetRtRelease !== null && targetRtRelease <= 0.005 && targetRtRelease > 0) ||
                             (targetAP !== null && targetAP < 0.01 && targetAP > 0);
    if (
      shouldAutoEnableFuryMode({
        hasUltraPrecision: isUltraPrecision,
        currentFuryMode: furyModeRef.current,
        userDisabledFury: userDisabledFuryRef.current,
        alreadyHydrated: false,
      })
    ) {
      updateFuryMode(true);
    }

    if (targetRtPress !== null && targetRtPress > 0) {
      setRtPressPrecision((prev) => resolvePrecisionOnKeySelect(prev, targetRtPress));
    }

    if (targetRtRelease !== null && targetRtRelease > 0) {
      setRtReleasePrecision((prev) => resolvePrecisionOnKeySelect(prev, targetRtRelease));
    }

    // 5. 同步回填至 UI 状态
    if (targetAP !== null) {
      setActuationPoint(parseFloat(targetAP.toFixed(3)));
    }
    if (targetRtPress !== null && targetRtPress > 0) {
      setRtPress(parseFloat(targetRtPress.toFixed(3)));
    } else if (targetRtEnabled) {
      setRtPress(safeDefaultRt);
    }
    if (targetRtRelease !== null && targetRtRelease > 0) {
      setRtRelease(parseFloat(targetRtRelease.toFixed(3)));
    } else if (targetRtEnabled) {
      setRtRelease(safeDefaultRt);
    }
    if (targetRtEnabled !== null) {
      setRtEnabled(targetRtEnabled);
    }

    // 6. 死区回填
    if (typeof perf.pressDeadStroke === 'number' && perf.pressDeadStroke >= 0) {
      setDeadzone(parseFloat(perf.pressDeadStroke.toFixed(3)));
    }
    if (typeof perf.releaseDeadStroke === 'number' && perf.releaseDeadStroke >= 0) {
      setBottomDeadzone(parseFloat(perf.releaseDeadStroke.toFixed(3)));
    }

    // 7. 连续快速触发 (官方协议 mode: 1 为连续RT, 2 为区间RT/关闭连续RT)
    if (perf.mode !== undefined) {
      if (perf.mode === 1) {
        setContinuousRt(true);
      } else if (perf.mode === 2) {
        setContinuousRt(false);
      }
    } else if (perf.continuousRt !== undefined) {
      setContinuousRt(perf.continuousRt === 1 || perf.continuousRt === true);
    }

    // 8. 关联轴体
    if (perKeySwitches[keyId]) {
      const swName = perKeySwitches[keyId];
      const found = axisList.find(a => a.name === swName);
      if (found) {
        setCurrentAxis(found);
      }
    }

    // 9. 在状态渲染周期结束后释放门禁
    setTimeout(() => {
      isSelectingKeyRef.current = false;
    }, 350);
  }, [perKeyPerformances, perKeySwitches, axisList, clearUserManualEdit, updateFuryMode]);

  // 绑定 ref 供顶部 handleTabChange 安全调用
  useEffect(() => {
    syncPanelFromKeyRef.current = syncPanelFromKey;
  }, [syncPanelFromKey]);

  const handleSelectWASD = () => {
    clearUserManualEdit();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }
    const wasd = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
    selectedKeysRef.current = wasd;
    setSelectedKeys(wasd);
    syncPanelFromKey('KeyW');
  };

  const handleSelectAll = () => {
    clearUserManualEdit();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }
    const all = new Set();
    let firstKeyId = null;
    ACTIVE_LAYOUT.forEach(row => row.forEach(k => {
      if (k && !k.isSpacer && !k.gap && k.id) {
        all.add(k.id);
        if (!firstKeyId) firstKeyId = k.id;
      }
    }));
    selectedKeysRef.current = all;
    setSelectedKeys(all);
    if (firstKeyId) syncPanelFromKey(firstKeyId);
  };

  const handleInvertSelect = () => {
    clearUserManualEdit();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }
    const current = selectedKeysRef.current || selectedKeys;
    const inverted = new Set();
    let firstInvertedKeyId = null;
    ACTIVE_LAYOUT.forEach(row => row.forEach(k => {
      if (k && !k.isSpacer && !k.gap && k.id && !current.has(k.id)) {
        inverted.add(k.id);
        if (!firstInvertedKeyId) firstInvertedKeyId = k.id;
      }
    }));
    selectedKeysRef.current = inverted;
    setSelectedKeys(inverted);
    if (firstInvertedKeyId) syncPanelFromKey(firstInvertedKeyId);
    else setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
  };

  const handleClearSelect = () => {
    clearUserManualEdit();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }
    const empty = new Set();
    selectedKeysRef.current = empty;
    setSelectedKeys(empty);
    setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
  };

  // 高级按键专属：点按虚拟键盘即刻直接填充目标槽位
  const [lastAdvancedKeyClick, setLastAdvancedKeyClick] = useState(null);

  const toggleKey = async (keyId) => {
    if (activeTab === 'advanced') {
      const found = ACTIVE_LAYOUT.flat().find(k => k && k.id === keyId);
      const char = found?.label || keyId.replace(/^Key/, '');
      setLastAdvancedKeyClick({ keyId, char, time: Date.now() });
      return;
    }

    // 1. 追加/变更选中按键时：立即清除手动编辑标志，锁定门禁，并清空所有待下发定时器
    clearUserManualEdit();
    isSelectingKeyRef.current = true;
    if (triggerAutoSyncTimerRef.current) {
      clearTimeout(triggerAutoSyncTimerRef.current);
      triggerAutoSyncTimerRef.current = null;
    }

    // 2. 严格同步管理当前选中按键集合，杜绝异步状态脏数据与闭包残留
    const currentSet = new Set(selectedKeysRef.current || selectedKeys);
    let willBeSelected = false;
    let nextSelectedKeyToBind = null;

    if (currentSet.has(keyId)) {
      currentSet.delete(keyId);
      willBeSelected = false;
      if (currentSet.size > 0) {
        nextSelectedKeyToBind = Array.from(currentSet)[currentSet.size - 1];
      }
    } else {
      currentSet.add(keyId);
      willBeSelected = true;
      nextSelectedKeyToBind = keyId;
    }

    selectedKeysRef.current = currentSet;
    setSelectedKeys(currentSet);

    const targetKeyId = willBeSelected ? keyId : nextSelectedKeyToBind;
    if (targetKeyId) {
      const localPerf = perKeyPerformances[targetKeyId];
      if (localPerf && typeof localPerf === 'object') {
        syncPanelFromKey(targetKeyId, localPerf);
      } else if (isConnected) {
        const hw = findHwCoords(targetKeyId);
        if (hw) {
          try {
            const perf = await keyboardService.getPerformance(hw.row, hw.col);
            if (perf && typeof perf === 'object') {
              setPerKeyPerformances((prev) => ({ ...prev, [targetKeyId]: perf }));
              syncPanelFromKey(targetKeyId, perf);
            } else {
              setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
            }
          } catch (e) {
            console.warn('读取按键性能失败:', e);
            setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
          }
        } else {
          setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
        }
      } else {
        setTimeout(() => { isSelectingKeyRef.current = false; }, 200);
      }
    } else {
      setTimeout(() => {
        isSelectingKeyRef.current = false;
      }, 200);
    }
  };

  // ---------- 硬件写入工具 ----------
  // 设备真实矩阵坐标 (getKeyLayoutStyle 读取)；读取失败时回落视觉布局坐标
  const [hwKeyCoords, setHwKeyCoords] = useState(null);
  // 硬件真机物理按键名称（仅通过只读查询从单片机 Layer 0 读取，动态适配不同 75/80 配列右侧不同按键如 PrtSc/Home/Ins/Del）
  const [hwKeyLabels, setHwKeyLabels] = useState({});

  useEffect(() => {
    if (isConnected) {
      keyboardService.getKeyMatrix().then((matrix) => {
        if (!matrix || !matrix.length) {
          setHwKeyCoords(null);
          return;
        }

        // 若非本会话手动切换但历史覆写与真机矩阵键数冲突、且标准入库配列刚好匹配真机，自动自愈恢复标准配列
        if (
          !isManualOverrideInSessionRef.current &&
          overrideLayoutKey &&
          shouldAutoHealStaleLayoutOverride(overrideLayoutKey, deviceProfile, matrix.length)
        ) {
          handleResetToStandardLayout();
          return;
        }

        // 硬件物理矩阵自愈：仅对未入库/通用设备在未手动覆盖时执行矩阵自愈
        // 对于已入库的标准配置设备，严格保证入库的配列标准！
        const isGenericDevice = !deviceProfile || deviceProfile.id === 'generic_keyboard' || deviceProfile.isGeneric;
        const isCatalogFallback = String(deviceProfile?.id || '').startsWith('catalog_');
        if (
          !isManualOverrideInSessionRef.current &&
          (isGenericDevice || isCatalogFallback) &&
          matrix.length === 66 &&
          VISUAL_KEY_ORDER.length !== 66
        ) {
          handleSelectLayoutOverride('66', { autoHeal: true });
          return;
        }
        if (isGenericDevice && !overrideLayoutKey && matrix.length !== VISUAL_KEY_ORDER.length) {
          if (matrix.length === 60 || matrix.length === 61) {
            handleSelectLayoutOverride('60', { autoHeal: true });
            return;
          } else if (matrix.length === 63 || matrix.length === 64) {
            handleSelectLayoutOverride('64', { autoHeal: true });
            return;
          } else if (matrix.length === 66) {
            handleSelectLayoutOverride('66', { autoHeal: true });
            return;
          } else if (matrix.length >= 67 && matrix.length <= 71) {
            handleSelectLayoutOverride('68', { autoHeal: true });
            return;
          } else if (matrix.length === 81) {
            // 75% 铭牌隔离版 (81 键) 精准对齐
            handleSelectLayoutOverride('75_badge', { autoHeal: true });
            return;
          } else if (matrix.length === 82) {
            // 75% 电竞标准版 (82 键) 精准对齐
            handleSelectLayoutOverride('75', { autoHeal: true });
            return;
          } else if (matrix.length >= 83 && matrix.length <= 86) {
            // 田字 80 紧凑版 (84 键) 精准对齐
            handleSelectLayoutOverride('80_tianzi', { autoHeal: true });
            return;
          } else if (matrix.length >= 87 && matrix.length <= 89) {
            handleSelectLayoutOverride('87', { autoHeal: true });
            return;
          } else if (matrix.length >= 95 && matrix.length <= 100) {
            handleSelectLayoutOverride('98', { autoHeal: true });
            return;
          } else if (matrix.length >= 104) {
            handleSelectLayoutOverride('104', { autoHeal: true });
            return;
          }
        }

        if (matrix.length === VISUAL_KEY_ORDER.length) {
          // 按序对齐：视觉键位 i ↔ 硬件矩阵第 i 个键
          const map = {};
          VISUAL_KEY_ORDER.forEach((k, i) => {
            const m = matrix[i];
            map[k.id] = {
              ...m,
              row: Math.round(Number(m.row)),
              col: Math.round(Number(m.col)),
            };
          });
          setHwKeyCoords(map);
          console.log('[SparkLink HID] 设备矩阵坐标已同步 (官方 getKeyLayoutStyle)');

          // 核心只读安全查询：纯只读拉取 Layer 0 板载出厂按键键码，自动对齐不同 75/80 配列右侧功能键（Ins/Del/Home/PrtSc 等）
          // 严格遵循 SOP 最高铁律：零写指令、零 Flash 损耗，百分之百保证硬件安全
          keyboardService.readHardwareKeyLayout(0).then((layoutRows) => {
            if (!layoutRows) return;
            const labelsMap = {};
            VISUAL_KEY_ORDER.forEach((k) => {
              const hw = map[k.id] || findHwCoords(k.id);
              if (hw && layoutRows[hw.row]) {
                const kc = layoutRows[hw.row][hw.col];
                if (typeof kc === 'number' && kc > 0) {
                  const label = KEYCODE_LABELS[kc];
                  if (label && label !== '无' && label !== '△') {
                    labelsMap[k.id] = label;
                  }
                }
              }
            });
            if (Object.keys(labelsMap).length > 0) {
              setHwKeyLabels(labelsMap);
              console.log('[SparkLink HID] 真实物理键位已只读对齐 (Layer 0 KeyLayout):', Object.keys(labelsMap).length);
            }
          }).catch(() => {});
        } else {
          setHwKeyCoords(null);
          console.warn('[Spark HID] 设备矩阵键数与视觉布局不一致:', matrix.length, '回落视觉坐标并尝试只读对齐键位');
          keyboardService.readHardwareKeyLayout(0).then((layoutRows) => {
            if (!layoutRows) return;
            const labelsMap = {};
            VISUAL_KEY_ORDER.forEach((k) => {
              const hw = findHwCoords(k.id);
              if (hw && layoutRows[hw.row]) {
                const kc = layoutRows[hw.row][hw.col];
                if (typeof kc === 'number' && kc > 0) {
                  const label = KEYCODE_LABELS[kc];
                  if (label && label !== '无' && label !== '△') {
                    labelsMap[k.id] = label;
                  }
                }
              }
            });
            if (Object.keys(labelsMap).length > 0) {
              setHwKeyLabels(labelsMap);
            }
          }).catch(() => {});
        }
      });
    } else {
      setHwKeyCoords(null);
      setHwKeyLabels({});
      setOverrideLayoutKey(null);
    }
  }, [isConnected, overrideLayoutKey, VISUAL_KEY_ORDER.length, spaceMode]);

  // 解析按键的硬件矩阵坐标 (严格区分物理键传感列与空格灯珠列，绝不把 Space_1~3 打到 spaceLamps 连续灯珠列)
  const findHwCoords = useCallback((id) => {
    if (typeof id === 'string' && (id.startsWith('Space_') || id === 'SpaceL' || id === 'SpaceR' || /^SpaceH\d+$/.test(id))) {
      // 1. 优先实时权威矩阵 hwKeyCoords
      if (hwKeyCoords?.[id]) {
        return {
          ...hwKeyCoords[id],
          row: Math.round(Number(hwKeyCoords[id].row)),
          col: Math.round(Number(hwKeyCoords[id].col)),
        };
      }
      // 2. 其次直接取激活布局物理传感列 KEY_LAYOUT_INDEX[id]（如 LAYOUT_66 的 row 5, col 4/6/8）
      const layoutSpaceKey = KEY_LAYOUT_INDEX[id];
      if (layoutSpaceKey && typeof layoutSpaceKey.row === 'number' && typeof layoutSpaceKey.col === 'number') {
        return {
          ...layoutSpaceKey,
          row: Math.round(Number(layoutSpaceKey.row)),
          col: Math.round(Number(layoutSpaceKey.col)),
        };
      }
      // 3. 最终兜底按分裂空格物理传感列推算（3 段 [4,6,8] / 2 段 [4,8]），严禁回落到 spaceLamps 4/5/6
      const idx = id === 'SpaceL' ? 2 : (id === 'SpaceR' ? 3 : (parseInt(id.replace(/\D+/g, ''), 10) || 1));
      const isDv63 = deviceProfile?.id === 'dv63';
      const spaceRow = isDv63 ? 4 : 5;
      const sensorCols = splitSpaceSegments === 2 ? [4, 8] : [4, 6, 8];
      const fallbackCol = idx <= sensorCols.length
        ? sensorCols[idx - 1]
        : sensorCols[sensorCols.length - 1] + (idx - sensorCols.length) * 2;
      return {
        row: spaceRow,
        col: isDv63 ? Math.max(0, fallbackCol - 1) : fallbackCol,
      };
    }

    // 优先真实设备上报的硬件矩阵 (来自 getKeyLayoutStyle 权威数据)
    if (hwKeyCoords?.[id]) {
      return {
        ...hwKeyCoords[id],
        row: Math.round(Number(hwKeyCoords[id].row)),
        col: Math.round(Number(hwKeyCoords[id].col)),
      };
    }

    // 优先当前激活布局本身的物理矩阵坐标 (KEY_LAYOUT_INDEX，100% 贴合当前 60/64/68/75/80/87/98/104 各种真实机型)
    const layoutKey = KEY_LAYOUT_INDEX[id];
    if (layoutKey && typeof layoutKey.row === 'number' && typeof layoutKey.col === 'number') {
      return {
        ...layoutKey,
        row: Math.round(Number(layoutKey.row)),
        col: Math.round(Number(layoutKey.col)),
      };
    }

    // 仅当当前机型为 64 配列且在布局中未定义该键时，才进行 64 键专属兜底校准
    const is64Layout = deviceProfile?.layout === '64' || deviceProfile?.totalKeyCount === 64;
    if (is64Layout) {
      if (id === 'Space') return { row: 5, col: 6 };
      if (id === 'AltRight') return { row: 5, col: 9 };
      if (id === 'Fn') return { row: 5, col: 10 };
      if (id === 'ArrowLeft') return { row: 5, col: 12 };
      if (id === 'ArrowDown') return { row: 5, col: 13 };
      if (id === 'ArrowRight') return { row: 5, col: 14 };
      if (id === 'ShiftLeft') return { row: 4, col: 0 };
      if (id === 'ShiftRight') return { row: 4, col: 12 };
      if (id === 'ArrowUp') return { row: 4, col: 13 };
      if (id === 'Delete') return { row: 4, col: 14 };
      if (id === 'Quote') return { row: 3, col: 11 };
      if (id === 'Enter') return { row: 3, col: 13 };
      if (id === 'Backslash') return { row: 2, col: 13 };
    }
    return null;
  }, [deviceProfile, KEY_LAYOUT_INDEX, hwKeyCoords, splitSpaceSegments]);

  // 把「视觉按键」展开成需要写入的硬件电气位列表。
  // 66 分裂空格机型在「整空格」模式下只画一个 Space，但硬件有 3 个电气位(列 4/6/8)，
  // 改这 1 个按键的参数必须同时写进 3 个位置，否则只有左段生效、中右两段仍是旧值。
  // 用函数声明（会被提升），避免它被上方的方案应用回调在渲染期提前引用
  // 整空格模式下三颗空格共享同一份参数：显示/面板取值一律以中间那颗(矩阵列 6)为准。
  // 这样即使硬件里三段参数不一致（比如先用官网驱动单独调过），软件也不会显示成左段的值。
  // 当前布局里空格组的全部键 id（split: Space_1..N / standard: Space + SpaceL/SpaceH*）
  function getSpaceGroupIds() {
    return (VISUAL_KEY_ORDER || [])
      .map((k) => k && k.id)
      .filter((id) => typeof id === 'string' && (id === 'Space' || /^Space(_[1-9]|L|R|H[1-9])$/.test(id)));
  }

  // 空格组的「中间那颗」：3 段及以上取中间，2 段取第一段
  function getSpaceMiddleId() {
    const group = getSpaceGroupIds();
    if (!group.length) return 'Space';
    return group.length >= 3 ? group[1] : group[0];
  }

  // 整空格模式下三颗空格共享同一份参数：显示/面板取值以中间那颗为准。
  // 这样即使硬件里各段参数不一致（比如先用官网驱动单独调过），软件也不会显示成左段的值。
  function normalizeWholeSpacePerf(perfMap) {
    if (!perfMap || !isWholeSpaceMode) return perfMap;
    const mid = perfMap[getSpaceMiddleId()];
    if (mid && typeof mid === 'object' && Number(mid.normalPress) > 0) {
      perfMap['Space'] = { ...mid };
    }
    return perfMap;
  }

  // 空格灯珠专用坐标：优先用档案里的 5 灯珠坐标表，回落为连续 4~8 列
  function findSpaceLampCoords(lampIdx) {
    const coords = deviceProfile?.lightingTopology?.spaceLamps?.coordinates ||
                   deviceProfile?._hardwareDetails?.spaceLamps?.coordinates;
    if (Array.isArray(coords) && coords[lampIdx - 1]) {
      return {
        row: Math.round(Number(coords[lampIdx - 1].row)),
        col: Math.round(Number(coords[lampIdx - 1].col)),
        isSpaceLamp: true,
        lampIndex: lampIdx,
      };
    }
    const isDv63 = deviceProfile?.id === 'dv63';
    return {
      row: isDv63 ? 4 : 5,
      col: (isDv63 ? 3 : 4) + lampIdx - 1,
      isSpaceLamp: true,
      lampIndex: lampIdx,
    };
  }

  function expandHwCoordsForWrite(id) {
    // 整空格模式下的两个 hidden 占位键不参与写入：它们的位置已被上面的 Space 一并覆盖，
    // 若再单独写一次会用占位键自己的（可能为默认的）参数把 Space 的写入覆盖掉。
    if (/^Space(L|R|H[1-9])$/.test(id || '')) return [];
    if (id === 'Space' && isWholeSpaceMode) {
      // 按当前布局里空格组的实际硬件坐标展开，适配任意配列的分裂空格
      const coords = getSpaceGroupIds()
        .map((sid) => findHwCoords(sid))
        .filter(Boolean)
        .map((h) => ({ row: h.row, col: h.col }));
      if (coords.length) return coords;
      return [4, 6, 8].map((col) => ({ row: 5, col }));
    }
    const hw = findHwCoords(id);
    return hw ? [{ row: hw.row, col: hw.col }] : [];
  }

  // 从板载硬件中回读真实按键布局 (支持 Win Base, Win Fn, Mac Base, Mac Fn)
  const syncBoardKeyLayoutToUi = useCallback(async (layerKey = activeKeybindLayer) => {
    if (!keyboardService.connected) return;
    const layerIndex = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 }[layerKey] ?? 0;
    try {
      const rows = await keyboardService.getKeyLayout(layerIndex, 6);
      if (!rows || rows.length === 0) return;

      const system = (layerIndex === 2 || layerIndex === 3) ? 1 : 0;
      const fn = (layerIndex === 1 || layerIndex === 3) ? 1 : 0;
      const defaultRows = await keyboardService.getDefaultKeyLayout(system, fn, 6).catch(() => null);

      const layerDefaults = LAYER_DEFAULT_MAPPINGS[layerKey] || {};
      const layerMappings = {};
      const layoutKeys = VISUAL_KEY_ORDER || [];

      // 报文合法性严格探针：检查当前读取到的 row 数据是否是合法的键码包
      // 若出现 0x100, 0x300, 0x3230 等明显为 SN/固件信息错位的伪数据包，直接中止丢弃，杜绝 UI 乱改键
      let invalidCount = 0;
      let totalValidSamples = 0;
      for (const r in rows) {
        if (Array.isArray(rows[r])) {
          rows[r].forEach((c) => {
            if (c > 0) {
              totalValidSamples++;
              // 合法键码：0x01~0xE7 (标准HID), 0x2000~0x21FF (多媒体), 0xF100~0xF3FF (星闪功能)
              const isLegit = (c >= 0x01 && c <= 0xE7) || (c >= 0x2000 && c <= 0x21FF) || (c >= 0xF100 && c <= 0xF3FF);
              if (!isLegit) invalidCount++;
            }
          });
        }
      }
      if (invalidCount > 0 || (totalValidSamples > 5 && invalidCount / totalValidSamples > 0.05)) {
        console.warn('[SparkLink HID] 检测到 getKeyLayout 回包数据异常(包含错位伪键码响应)，安全舍弃以保护出厂键位:', { totalValidSamples, invalidCount });
        return;
      }

      // 获取当前机型出厂硬件快照中的原生默认键码表 (优先度最高)
      const snapLayout = deviceProfile?.rawSnapshot?.defaultKeyLayout;
      const isFn = (layerIndex === 1 || layerIndex === 3);
      const snapSection = snapLayout ? (isFn ? (snapLayout.fn || snapLayout.normal) : snapLayout.normal) : null;

      layoutKeys.forEach((k) => {
        const hw = findHwCoords(k.id);
        if (!hw) return;
        const rowData = rows[hw.row];
        if (!rowData || rowData[hw.col] === undefined) return;
        const code = rowData[hw.col];
        if (code === 0) return; // 0 表示出厂/未自定义键

        // 获取出厂默认键码（优先固件上报的 defaultKeyLayout，次优档案 rawSnapshot 硬件出厂键码，缺省则对齐官方预设）
        let snapDefaultCode = null;
        if (Array.isArray(snapSection) && snapSection[hw.row]?.keycodes) {
          snapDefaultCode = snapSection[hw.row].keycodes[hw.col] ?? null;
        }

        const defaultCode = (defaultRows && defaultRows[hw.row] && defaultRows[hw.row][hw.col] !== undefined)
          ? defaultRows[hw.row][hw.col]
          : (snapDefaultCode !== null ? snapDefaultCode : (layerDefaults[k.id]?.keycode ?? null));

        // 如果读取到的键码与出厂默认预设完全相同，该键属于出厂默认，绝对不作为用户自定义改键
        if (defaultCode !== null && code === defaultCode) {
          return;
        }

        // 核心防线 1：若键码与当前按键自身的物理出厂标准 HID 码相同，天经地义属于出厂默认，绝对不是改键！
        const standardCode = HID_KEYCODES[k.id];
        if (standardCode && code === standardCode) {
          return;
        }

        // 核心防线 2：若当前键码翻译出的名称与物理按键的标签一致（如 Tab 是 Tab，Q 是 Q，A 是 A，Del 是 Del）
        const resolvedItem = resolveHwKeycodeToItem(code);
        if (!resolvedItem) {
          // 无法识别为合法键码（如错位包），严禁作为改键展示
          return;
        }
        if (resolvedItem.id === k.id || resolvedItem.label === k.label || resolvedItem.label === (hwKeyLabels[k.id] || k.label)) {
          return;
        }

        // 透传键在未自定义状态下不记录为改键
        if (code === 0x0001 && (!layerDefaults[k.id] || layerDefaults[k.id].isPassThrough)) {
          return;
        }

        layerMappings[k.id] = resolvedItem;
      });

      setCustomKeyMappings((prev) => {
        const next = {
          ...prev,
          [layerKey]: layerMappings,
        };
        if (currentDeviceScopeKey) {
          try {
            localStorage.setItem(`sparklink_custom_key_mappings_${currentDeviceScopeKey}`, JSON.stringify(next));
          } catch (e) {}
        }
        return next;
      });
    } catch (err) {
      console.warn(`[SparkLink HID] 回读层 ${layerKey} 板载按键映射略过:`, err);
    }
  }, [activeKeybindLayer, VISUAL_KEY_ORDER, findHwCoords, currentDeviceScopeKey]);

  // ── 主动从物理硬件只读回读所有按键的真实板载参数（触发、RT、连续RT、死区、轴体），与官网驱动100%实时同步 ──
  const [isReadingHardwareSwitches, setIsReadingHardwareSwitches] = useState(false);
  const hardwareReadInFlightRef = useRef(false);
  const refreshHardwarePerKeySwitches = useCallback(async (showNotification = false) => {
    if (!keyboardService.connected) return;
    // 并发互斥：切页 + 配列稳定两个触发源可能同时命中，避免两轮全键读交叉冲刷 HID 队列
    if (hardwareReadInFlightRef.current) return;
    hardwareReadInFlightRef.current = true;
    try {
      setIsReadingHardwareSwitches(true);
      const allKeys = (VISUAL_KEY_ORDER || []).map((k) => {
        const hw = findHwCoords(k.id);
        return hw ? { id: k.id, row: hw.row, col: hw.col } : null;
      }).filter(Boolean);
      if (allKeys.length === 0) return;

      const allPerf = await keyboardService.readAllPerformance(allKeys);
      if (allPerf && Object.keys(allPerf).length > 0) {
        const detectedSwitches = {};
        Object.entries(allPerf).forEach(([kId, p]) => {
          // 仅当硬件上报了真实有效且大于 0 的 axisV2Id 或 hardwareAxisId 时进行精准匹配，严禁以默认出厂轴体重置用户自选轴体
          if ((p?.axisV2Id && Number(p.axisV2Id) > 0) || (p?.axis !== undefined && Number(p.axis) > 0)) {
            const axis = axisService.resolveAxisByHardwarePerf(p, deviceProfile, axisList, null);
            if (axis && axis.name) {
              detectedSwitches[kId] = axis.name;
            }
          }
        });
        if (Object.keys(detectedSwitches).length > 0) {
          updateDeviceSwitches(detectedSwitches);
        }

        const activeKeySet = new Set(allKeys.map(k => k.id));
        const cleanAllPerf = {};
        Object.entries(allPerf).forEach(([kId, p]) => {
          if (activeKeySet.has(kId)) cleanAllPerf[kId] = p;
        });
        setPerKeyPerformances(normalizeWholeSpacePerf(cleanAllPerf));

        // 同步回填至下方控制面板（AP滑块、快速触发RT开关、连续快速触发开关、死区等）：
        // 优先使用当前选中的按键；若未单选则以 KeyW / KeyA / 第一个有效按键为准
        const currentSelected = selectedKeysRef.current;
        let targetRefKeyId = null;
        if (currentSelected && currentSelected.size > 0) {
          targetRefKeyId = Array.from(currentSelected)[0];
        } else {
          targetRefKeyId = cleanAllPerf['KeyW'] ? 'KeyW' : (cleanAllPerf['KeyA'] ? 'KeyA' : Object.keys(cleanAllPerf)[0]);
        }

        if (targetRefKeyId && cleanAllPerf[targetRefKeyId]) {
          const syncFn = syncPanelFromKeyRef.current || syncPanelFromKey;
          syncFn(targetRefKeyId, cleanAllPerf[targetRefKeyId]);
        }

        if (showNotification) {
          addToast({
            message: `已从板载硬件成功同步 ${Object.keys(cleanAllPerf).length} 颗按键的真实参数！`,
            type: 'success',
          });
        }
        console.log('[SparkLink HID] 物理硬件触发与轴体数据已从硬件全量回读同步:', Object.keys(cleanAllPerf).length, '颗');
      }
    } catch (e) {
      console.warn('[App] 回读硬件板载参数失败:', e);
    } finally {
      hardwareReadInFlightRef.current = false;
      setIsReadingHardwareSwitches(false);
    }
  }, [findHwCoords, VISUAL_KEY_ORDER, currentAxis, deviceProfile, axisList, updateDeviceSwitches, syncPanelFromKey, addToast]);

  refreshHardwarePerKeySwitchesRef.current = refreshHardwarePerKeySwitches;

  // * 配列稳定后自动重跑「全键硬件回读」
  // 背景（真机日志复现）：连接瞬间的首次回读发生在 deviceProfile / 配列尚未定型时，
  // 会用错误的配列或错误的矩阵坐标读一轮；紧接着配列被纠正（68 → 64），但那次回读不会重跑，
  // 于是界面里大面积显示回退默认值（0.50mm），而网页端已是真实值。
  // 这里以「设备档案 + 配列键数 + 矩阵坐标表规模」作为签名，签名变化即补读一次。
  const hardwareReadSignatureRef = useRef('');
  useEffect(() => {
    if (!isConnected) {
      hardwareReadSignatureRef.current = '';
      return;
    }
    const matrixCount = hwKeyCoords ? Object.keys(hwKeyCoords).length : 0;
    const signature = `${deviceProfile?.id || 'unknown'}|${VISUAL_KEY_ORDER.length}|${matrixCount}`;
    if (hardwareReadSignatureRef.current === signature) return;
    hardwareReadSignatureRef.current = signature;
    const timer = setTimeout(() => {
      console.log('[SparkLink HID] 配列已稳定，执行一次全键硬件回读校准界面:', signature);
      refreshHardwarePerKeySwitchesRef.current?.(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [isConnected, hwKeyCoords, deviceProfile?.id, VISUAL_KEY_ORDER.length]);

  const prevTabForHwSyncRef = useRef(activeTab);
  const prevSubTabForHwSyncRef = useRef(triggerSubTab);
  const hasInitialPerfSyncRef = useRef(false);

  // 设备连接重置同步标志
  useEffect(() => {
    if (!isConnected) {
      hasInitialPerfSyncRef.current = false;
    }
  }, [isConnected]);

  // 严格保护用户配置：连接握手时已完成初始同步，日常切换标签页绝不发起 81 键重复冲刷
  // 彻底根除“选轴体切灯光切触发重置回默认”及频繁 HID 报文堵塞单片机导致的打字卡死变砖
  useEffect(() => {
    if (!isConnected) return;
    prevTabForHwSyncRef.current = activeTab;
    prevSubTabForHwSyncRef.current = triggerSubTab;
  }, [activeTab, triggerSubTab, isConnected]);

  // 改键功能写入（支持点击分配或直接拖拽替换至目标键位）
  const handleAssignKeyToSpecificKeys = useCallback(async (targetIds, newKeyItem) => {
    if (!targetIds || targetIds.length === 0) return;
    setCustomKeyMappings((prev) => {
      const currentLayer = { ...prev[activeKeybindLayer] };
      targetIds.forEach((targetId) => {
        currentLayer[targetId] = newKeyItem;
      });
      const next = {
        ...prev,
        [activeKeybindLayer]: currentLayer,
      };
      if (currentDeviceScopeKey) {
        try {
          localStorage.setItem(`sparklink_custom_key_mappings_${currentDeviceScopeKey}`, JSON.stringify(next));
        } catch (e) {}
      }
      return next;
    });

    // 选中被替换的按键，提供直观的视觉焦点反馈
    setSelectedKeys(new Set(targetIds));

    const friendlyNames = targetIds.map(id => id.replace(/^Key/, '')).join(', ');
    if (!isConnected) {
      addToast({
        message: `已将【${newKeyItem.label}】替换至按键【${friendlyNames}】(离线暂存本地)`,
        type: 'info'
      });
      return;
    }

    const layerIndex = { win_default: 0, win_fn: 1, mac_default: 2, mac_fn: 3 }[activeKeybindLayer] ?? 0;
    const keycode = HID_KEYCODES[newKeyItem.id] ?? newKeyItem.keycode;
    if (keycode == null) {
      addToast({ message: `【${newKeyItem.label}】暂无硬件键码映射，仅保存于本地。`, type: 'info' });
      return;
    }

    let okCount = 0;
    const writes = [];
    for (const targetId of targetIds) {
      const k = findHwCoords(targetId);
      if (!k) continue;
      writes.push(
        keyboardService.setKeycode({ layer: layerIndex, row: k.row, col: k.col, keycode })
          .then((ok) => { if (ok) okCount += 1; })
      );
    }
    await Promise.all(writes);

    let layoutSaved = false;
    try {
      const res = await keyboardService.paramSave('Layout');
      layoutSaved = res !== false;
    } catch (e) {}

    addToast({
      message: `已将【${newKeyItem.label}】替换至按键【${friendlyNames}】${layoutSaved ? ' (已同步板载闪存)' : ''}`,
      type: 'success',
    });
  }, [activeKeybindLayer, isConnected, findHwCoords, addToast, currentDeviceScopeKey]);

  // 将性能覆盖值 (AP/RT/死区) 合并写入已选按键；未选中任何键则写入全键
  // 官方姿势：Promise.all 并发写入 + GFSParamSave 提交闪存
  const writePerformanceToKeys = async (overrides, successLabel = '触发参数', explicitKeyIds = null) => {
    if (!isConnected) {
      if (successLabel) {
        addToast({ message: '设备未连接，参数暂存于本地，连接键盘后才能写入硬件！', type: 'warning' });
      }
      return false;
    }
    const currentSelected = selectedKeysRef.current || selectedKeys;
    const targetIds = explicitKeyIds && explicitKeyIds.length > 0
      ? explicitKeyIds
      : (currentSelected && currentSelected.size > 0 ? Array.from(currentSelected) : []);

    if (!targetIds || targetIds.length === 0) {
      if (successLabel) {
        addToast({ message: '请先在上方键盘选中需要设置的按键！', type: 'warning' });
      }
      return false;
    }
    const entries = targetIds
      .flatMap((id) => expandHwCoordsForWrite(id).map((c) => ({ row: c.row, col: c.col, overrides })));

    const { ok, total, saved } = await keyboardService.writePerformanceBatch(entries);
    if (ok > 0) {
      setPerKeyPerformances((prev) => {
        const next = { ...prev };
        targetIds.forEach((id) => {
          const prevKey = next[id] || {};
          next[id] = {
            ...prevKey,
            normalPress: overrides.normalPress !== undefined ? overrides.normalPress : (prevKey.normalPress ?? actuationPoint),
            rtFirstTouch: overrides.rtFirstTouch !== undefined ? overrides.rtFirstTouch : (prevKey.rtFirstTouch ?? prevKey.normalPress ?? actuationPoint),
            rtPress: overrides.rtPress !== undefined ? overrides.rtPress : (prevKey.rtPress ?? (rtEnabled ? rtPress : 0)),
            rtRelease: overrides.rtRelease !== undefined ? overrides.rtRelease : (prevKey.rtRelease ?? (rtEnabled ? rtRelease : 0)),
            pressDeadStroke: overrides.pressDeadStroke !== undefined ? overrides.pressDeadStroke : (prevKey.pressDeadStroke ?? deadzone),
            releaseDeadStroke: overrides.releaseDeadStroke !== undefined ? overrides.releaseDeadStroke : (prevKey.releaseDeadStroke ?? (separateDeadzone ? bottomDeadzone : deadzone)),
            mode: overrides.mode !== undefined ? overrides.mode : (prevKey.mode ?? (!rtEnabled ? 0 : (canContinuousRt && !continuousRt ? 2 : 1))),
            ...(overrides.axisV2Id !== undefined ? { axisV2Id: overrides.axisV2Id } : {}),
            ...(overrides.axisRangeMax !== undefined ? { axisRangeMax: overrides.axisRangeMax } : {}),
            ...(overrides.axisCoefficient !== undefined ? { axisCoefficient: overrides.axisCoefficient } : {}),
            ...(overrides.axis !== undefined ? { axis: overrides.axis } : {}),
          };
        });
        // * 整空格模式：选中的 Space 等价于同时框选三颗空格，本地状态三份一起更新，
        //   保证后续回读/面板/按键角标不会出现「左段变了、中右还是旧值」的错位。
        if (isWholeSpaceMode && targetIds.includes('Space') && next['Space']) {
          getSpaceGroupIds().forEach((sid) => {
            if (sid !== 'Space') next[sid] = { ...next['Space'] };
          });
        }
        return next;
      });
    }
    if (successLabel) {
      if (ok === total && saved) {
        const labelText = targetIds.length >= VISUAL_KEY_ORDER.length ? `${successLabel}已写入全键并保存至键盘闪存！` : `${successLabel}已写入 ${ok} 颗按键并保存至键盘闪存！`;
        addToast({ message: labelText, type: 'success' });
        return true;
      }
      addToast({
        message: `${successLabel}写入 ${ok}/${total} 颗${saved ? '' : '，闪存保存失败 (参数断电可能丢失)'}，请重试。`,
        type: ok > 0 ? 'warning' : 'error',
      });
    }
    return ok > 0;
  };

  // 启动或切换设备时，从本地偏好同步隐藏式防误触与 RT 稳定性复合保护配置到 keyboardService
  useEffect(() => {
    const perfDeviceKey = deviceProfile?.id || deviceProfile?.model || 'default';
    let enabled = false;
    let rtStabEnabled = false;
    let rtStabLevel = 5;
    try {
      const saved = localStorage.getItem(`perf_prefs_${perfDeviceKey}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.antiMisfireEnabled === 'boolean') {
          enabled = parsed.antiMisfireEnabled;
        }
        if (typeof parsed.rtStabilityEnabled === 'boolean') {
          rtStabEnabled = parsed.rtStabilityEnabled;
        }
        if (typeof parsed.rtStabilityValue === 'number') {
          rtStabLevel = parsed.rtStabilityValue;
        }
      }
    } catch (e) {}
    const preset = resolveRtStabilityPreset(rtStabLevel);
    setStabilityModeEnabled(enabled);
    stabilityModeEnabledRef.current = enabled;
    setRtStabilityEnabled(rtStabEnabled);
    setRtStabilityValue(preset.level);
    rtStabilityRef.current = { enabled: rtStabEnabled, level: preset.level };
    keyboardService.setHiddenDeadzoneFloor(enabled ? 0.10 : 0);
    keyboardService.setRtStabilityProfile(rtStabEnabled ? { enabled: true, ...preset } : null);
  }, [deviceProfile?.id, deviceProfile?.model]);

  // 稳定性模式 (防误触 - 隐藏式 0.10mm 保底死区)：
  // UI 始终保持显示用户自己设置的死区值（如 0.00mm），开启后底层写入键盘硬件时自动按 max(用户死区, 0.10mm) 兜底；
  // 关闭后立即撤除保底并将每个按键真实的逻辑死区（如 0.00mm）重新写回键盘。
  const handleApplyStabilityDeadzone = async (enabled) => {
    const STABILITY_HIDDEN_FLOOR = 0.10;
    const scopeKey = currentDeviceScopeKey || deviceProfile?.id || deviceProfile?.model || 'default';
    const logicalStorageKey = `sparklink_stability_logical_dz_${scopeKey}`;
    const prevEnabled = stabilityModeEnabledRef.current;

    if (enabled) {
      try {
        localStorage.setItem(
          logicalStorageKey,
          JSON.stringify({
            top: Number.isFinite(Number(deadzone)) ? Number(Number(deadzone).toFixed(3)) : 0.04,
            bottom: Number.isFinite(Number(bottomDeadzone)) ? Number(Number(bottomDeadzone).toFixed(3)) : 0.05,
          })
        );
      } catch (e) {}
    }

    setStabilityModeEnabled(Boolean(enabled));
    stabilityModeEnabledRef.current = Boolean(enabled);
    keyboardService.setHiddenDeadzoneFloor(enabled ? STABILITY_HIDDEN_FLOOR : 0);

    const allKeyIds = (VISUAL_KEY_ORDER || [])
      .filter((k) => k && k.id && !(isWholeSpaceMode && (k.id === 'SpaceL' || k.id === 'SpaceR')))
      .map((k) => k.id);

    if (!isConnected) {
      return {
        success: true,
        hardwareWritten: false,
        hiddenFloor: enabled ? STABILITY_HIDDEN_FLOOR : 0,
        logicalTop: deadzone,
        logicalBottom: bottomDeadzone,
      };
    }

    const entries = allKeyIds.flatMap((id) => {
      const coords = expandHwCoordsForWrite(id);
      if (!coords.length) return [];
      const pKey = perKeyPerformances?.[id];
      const logicalTop = pKey?.pressDeadStroke !== undefined ? Number(pKey.pressDeadStroke) : Number(deadzone);
      const logicalBottom = pKey?.releaseDeadStroke !== undefined
        ? Number(pKey.releaseDeadStroke)
        : Number(separateDeadzone ? bottomDeadzone : deadzone);
      return coords.map((c) => ({
        row: c.row,
        col: c.col,
        overrides: {
          pressDeadStroke: Number.isFinite(logicalTop) ? logicalTop : 0.04,
          releaseDeadStroke: Number.isFinite(logicalBottom) ? logicalBottom : 0.05,
        },
      }));
    });

    const { ok } = await keyboardService.writePerformanceBatch(entries);
    if (ok <= 0 && entries.length > 0) {
      setStabilityModeEnabled(prevEnabled);
      stabilityModeEnabledRef.current = prevEnabled;
      keyboardService.setHiddenDeadzoneFloor(prevEnabled ? STABILITY_HIDDEN_FLOOR : 0);
      return {
        success: false,
        hardwareWritten: false,
        hiddenFloor: prevEnabled ? STABILITY_HIDDEN_FLOOR : 0,
        logicalTop: deadzone,
        logicalBottom: bottomDeadzone,
      };
    }

    return {
      success: true,
      hardwareWritten: ok > 0,
      hiddenFloor: enabled ? STABILITY_HIDDEN_FLOOR : 0,
      logicalTop: deadzone,
      logicalBottom: bottomDeadzone,
    };
  };

  // RT 稳定性设置（1~15 级软件复合档位）：组合下发硬件防抖开关 + 底层隐藏死区/RT 灵敏度下限；
  // 关闭时彻底撤除全部 RT 稳定性隐式死区与灵敏度限幅（仅保留独立的「稳定性模式」防误触死区）
  const handleApplyRtStability = async (enabled, level = rtStabilityRef.current.level) => {
    const preset = resolveRtStabilityPreset(level);
    const prev = { ...rtStabilityRef.current };
    const scopeKey = currentDeviceScopeKey || deviceProfile?.id || deviceProfile?.model || 'default';
    const rtLogicalKey = `sparklink_rt_stability_logical_${scopeKey}`;

    if (enabled && !prev.enabled) {
      try {
        localStorage.setItem(
          rtLogicalKey,
          JSON.stringify({
            top: Number.isFinite(Number(deadzone)) ? Number(Number(deadzone).toFixed(3)) : 0.04,
            bottom: Number.isFinite(Number(bottomDeadzone)) ? Number(Number(bottomDeadzone).toFixed(3)) : 0.05,
            rtPress: Number.isFinite(Number(rtPress)) ? Number(Number(rtPress).toFixed(3)) : 0.01,
            rtRelease: Number.isFinite(Number(rtRelease)) ? Number(Number(rtRelease).toFixed(3)) : 0.01,
          })
        );
      } catch (e) {}
    } else if (!enabled) {
      try {
        localStorage.removeItem(rtLogicalKey);
      } catch (e) {}
    }

    setRtStabilityEnabled(Boolean(enabled));
    setRtStabilityValue(preset.level);
    rtStabilityRef.current = { enabled: Boolean(enabled), level: preset.level };
    keyboardService.setRtStabilityProfile(enabled ? { enabled: true, ...preset } : null);

    if (!isConnected) {
      return {
        success: true,
        hardwareWritten: false,
        preset,
      };
    }

    if (enabled) {
      try {
        await keyboardService.setShakeOptimization(preset.shakeOptimization);
      } catch (e) {}
    }

    const allKeyIds = (VISUAL_KEY_ORDER || [])
      .filter((k) => k && k.id && !(isWholeSpaceMode && (k.id === 'SpaceL' || k.id === 'SpaceR')))
      .map((k) => k.id);

    const entries = allKeyIds.flatMap((id) => {
      const coords = expandHwCoordsForWrite(id);
      if (!coords.length) return [];
      const pKey = perKeyPerformances?.[id];
      const logicalTop = pKey?.pressDeadStroke !== undefined ? Number(pKey.pressDeadStroke) : Number(deadzone);
      const logicalBottom = pKey?.releaseDeadStroke !== undefined
        ? Number(pKey.releaseDeadStroke)
        : Number(separateDeadzone ? bottomDeadzone : deadzone);
      const logicalRtPress = pKey?.rtPress !== undefined ? Number(pKey.rtPress) : Number(rtPress);
      const logicalRtRelease = pKey?.rtRelease !== undefined ? Number(pKey.rtRelease) : Number(rtRelease);
      return coords.map((c) => ({
        row: c.row,
        col: c.col,
        overrides: {
          pressDeadStroke: Number.isFinite(logicalTop) ? logicalTop : 0.04,
          releaseDeadStroke: Number.isFinite(logicalBottom) ? logicalBottom : 0.05,
          rtPress: Number.isFinite(logicalRtPress) ? logicalRtPress : 0.01,
          rtRelease: Number.isFinite(logicalRtRelease) ? logicalRtRelease : 0.01,
        },
      }));
    });

    const { ok } = await keyboardService.writePerformanceBatch(entries);
    if (ok <= 0 && entries.length > 0) {
      const prevPreset = resolveRtStabilityPreset(prev.level);
      setRtStabilityEnabled(prev.enabled);
      setRtStabilityValue(prevPreset.level);
      rtStabilityRef.current = { enabled: prev.enabled, level: prevPreset.level };
      keyboardService.setRtStabilityProfile(prev.enabled ? { enabled: true, ...prevPreset } : null);
      return {
        success: false,
        hardwareWritten: false,
        preset: prevPreset,
      };
    }

    return {
      success: true,
      hardwareWritten: ok > 0,
      preset,
    };
  };

  // 统一轴体电气写入执行器（支持单键/批量/全选，精准写入硬件并标记校准状态）
  const executeApplyAxisToKeys = useCallback(async (normalized, targetKeys, isAllKeys) => {
    // 0. 官方安全门禁：缺少 axisV2Id 或 axisCoefficient 时严禁盲写推测参数至板载 Axis 分区
    const guard = validateAxisHardwareParams(normalized);
    if (!guard.valid) {
      addToast({
        message: `轴体【${normalized?.name || '未知轴体'}】缺少官方硬件校验参数 (${guard.missingFields.join(', ')})，已阻止写入板载 Axis 分区以防行程校准异常！`,
        type: 'warning',
      });
      return false;
    }

    // 1. 若选中全盘所有按键，则同步将该轴体设为设备全局主轴体
    if (isAllKeys) {
      updateDeviceMainAxis(normalized);
    }

    // 2. 仅更新目标选中按键的混轴设置，采用函数式状态更新杜绝旧闭包污染并持久化到本地
    setPerKeySwitches((prev) => {
      const updated = { ...prev };
      targetKeys.forEach((id) => {
        updated[id] = normalized.name;
      });
      if (currentDeviceScopeKey) {
        try {
          localStorage.setItem(`sparklink_device_switches_${currentDeviceScopeKey}`, JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });

    // 3. 官方核心逻辑：对按键修改完轴体设置后，将这些按键标记为待校准，并在重进驱动时弹窗提示
    setCalibratedKeys((prev) => {
      const next = new Set(prev);
      targetKeys.forEach((id) => next.delete(id));
      try {
        const pId = deviceProfile?.id || deviceProfile?.model || 'default';
        localStorage.setItem(`sparklink_calibrated_keys_${pId}`, JSON.stringify([...next]));
        dismissedCalibDevicesRef.current.delete(pId);
      } catch (e) {}
      const allKeyIds = (VISUAL_KEY_ORDER || []).map((k) => k.id);
      setUncalibratedKeysCount(allKeyIds.filter((id) => !next.has(id)).length);
      return next;
    });

    // 4. 核心修复：仅将经过校验的轴体电气与校准重置参数写入硬件，保留按键已有的触发/RT/死区参数
    if (isConnected) {
      await writePerformanceToKeys(guard.params, `${normalized.name}`, targetKeys);

      // 若全盘分配该轴体，同步向硬件固件固化默认主轴体
      if (isAllKeys) {
        try {
          await keyboardService.setDefaultAxis(guard.params.axis || 1);
        } catch (e) {}
      }
    }
    return true;
  }, [addToast, currentDeviceScopeKey, deviceProfile, isConnected, VISUAL_KEY_ORDER, updateDeviceMainAxis, writePerformanceToKeys]);

  // 非原厂轴体强行写入二次确认提交
  const handleConfirmNonFactorySwitch = async () => {
    if (!pendingNonFactorySwitch) return;
    const { normalized, targetKeys, isAllKeys } = pendingNonFactorySwitch;
    setShowNonFactorySwitchConfirmModal(false);
    setPendingNonFactorySwitch(null);
    const applied = await executeApplyAxisToKeys(normalized, targetKeys, isAllKeys);
    if (applied !== false) {
      addToast({
        message: `已强行写入【${normalized.name}】电气配置，由于是非出厂认证轴体，请务必进行全键重新校准！`,
        type: 'warning',
      });
    }
  };

  // 取消非原厂轴体强行写入
  const handleCancelNonFactorySwitch = () => {
    setShowNonFactorySwitchConfirmModal(false);
    setPendingNonFactorySwitch(null);
  };

  // 实时自动下发触发与死区参数（防抖 120ms，拖拽滑块流畅且修改完成即实时写入硬件闪存）
  const isTriggerMountedRef = useRef(false);

  useEffect(() => {
    if (!isTriggerMountedRef.current) {
      isTriggerMountedRef.current = true;
      return;
    }
    if (!isConnected) return;
    // 门禁1：没选中按键之前，虽然允许拖动滑块体验，但绝对不修改任何按键配置
    const currentSelected = selectedKeysRef.current || selectedKeys;
    if (!currentSelected || currentSelected.size === 0) return;
    // 门禁2：选中按键或回填参数时，严禁下发覆盖硬件真实参数
    if (isSelectingKeyRef.current) return;
    // 门禁3：核心铁律——只有用户在最底下的触发配置区域手动调节完设置，才允许同步新数值写入硬件！
    if (!isUserManualEditingTriggerRef.current) return;

    if (triggerAutoSyncTimerRef.current) clearTimeout(triggerAutoSyncTimerRef.current);
    triggerAutoSyncTimerRef.current = setTimeout(async () => {
      if (isSelectingKeyRef.current || !isUserManualEditingTriggerRef.current) return;
      // 实时核查定时器触发时刻真实选中的按键列表，严防历史闭包脏数据残留连带修改未选按键
      const activeSelected = selectedKeysRef.current || selectedKeys;
      if (!activeSelected || activeSelected.size === 0) return;
      const targetKeys = Array.from(activeSelected);

      // 官方协议规范 (PerformanceTriggerMode):
      // 0: Normal (关闭快速触发 RT)
      // 1: RT (开启快速触发且开启连续快速触发 Continuous RT)
      // 2: IntervalRT (开启快速触发且关闭连续快速触发 区间RT)
      const targetMode = !rtEnabled ? 0 : (canContinuousRt && !continuousRt ? 2 : 1);

      await writePerformanceToKeys({
        mode: targetMode,
        normalPress: actuationPoint,
        normalRelease: actuationPoint,
        rtFirstTouch: actuationPoint,
        rtPress: rtEnabled ? rtPress : 0,
        rtRelease: rtEnabled ? rtRelease : 0,
        pressDeadStroke: deadzone,
        releaseDeadStroke: separateDeadzone ? bottomDeadzone : deadzone,
      }, null, targetKeys);
      // 写入完成，重置手动编辑标志，等待下次用户主动调节
      clearUserManualEdit();
    }, 120);
    return () => {
      if (triggerAutoSyncTimerRef.current) clearTimeout(triggerAutoSyncTimerRef.current);
    };
  }, [actuationPoint, rtPress, rtRelease, rtEnabled, deadzone, separateDeadzone, bottomDeadzone, continuousRt, canContinuousRt, currentAxis, clearUserManualEdit]);

  // 单键自定义灯光下发硬件 (使用严格校验的硬件矩阵坐标 + 5颗独立空格灯珠 + 完整9包异步确认，支持队列与防抖)
  const isSyncingLightingRef = useRef(false);
  const nextPendingColorsRef = useRef(null);
  const syncLightingDebounceTimerRef = useRef(null);
  const saveLightingDebounceTimerRef = useRef(null);

  const doSyncLightingToHardware = async (colors) => {
    if (!isConnected) return;
    if (isSyncingLightingRef.current) {
      nextPendingColorsRef.current = colors;
      return;
    }
    isSyncingLightingRef.current = true;
    try {
      let currentColors = colors;
      while (currentColors) {
        nextPendingColorsRef.current = null;
        const entries = VISUAL_KEY_ORDER.map((k) => {
          // 空格 5 灯珠模式下，Space_N 是灯珠槽位而非普通按键，交给下面的独立注入处理
          if (spaceMultiLampEnabled && /^Space_[1-5]$/.test(k.id)) return null;
          const hw = findHwCoords(k.id);
          return hw ? { row: hw.row, col: hw.col, hex: currentColors[k.id] || '', keyId: k.id } : null;
        }).filter(Boolean);

        // 注入空格 5 颗独立物理灯珠
        [1, 2, 3, 4, 5].forEach((idx) => {
          const lampColor = currentColors[`SpaceLamp_${idx}`] ?? currentColors[`Space_${idx}`];
          if (lampColor) {
            const hw = findSpaceLampCoords(idx);
            if (hw) {
              entries.push({
                row: hw.row,
                col: hw.col,
                hex: lampColor,
                keyId: `SpaceLamp_${idx}`,
                isSpaceLamp: true,
                lampIndex: idx,
              });
            }
          }
        });

        await keyboardService.setCustomKeyLighting(entries);
        currentColors = nextPendingColorsRef.current;
      }

      // 后台防抖保存闪存，杜绝每次修改或取消涂色时因为频繁写 Flash 造成的卡顿与高延迟
      if (saveLightingDebounceTimerRef.current) {
        clearTimeout(saveLightingDebounceTimerRef.current);
      }
      saveLightingDebounceTimerRef.current = setTimeout(async () => {
        try {
          await keyboardService.saveCustomLighting();
        } catch (e) {
          console.warn('saveCustomLighting background error:', e);
        }
      }, 1500);
    } catch (e) {
      console.warn('syncLightingToHardware error:', e);
    } finally {
      isSyncingLightingRef.current = false;
    }
  };

  const syncLightingToHardware = (colors, immediate = false) => {
    if (syncLightingDebounceTimerRef.current) {
      clearTimeout(syncLightingDebounceTimerRef.current);
    }
    if (immediate) {
      doSyncLightingToHardware(colors);
    } else {
      syncLightingDebounceTimerRef.current = setTimeout(() => {
        doSyncLightingToHardware(colors);
      }, 80);
    }
  };

  // 同步追踪自定义按键色彩 ref，确保连续高速拖拽涂色时状态无缝累加
  const customKeyColorsRef = useRef(customKeyColors);
  useEffect(() => {
    customKeyColorsRef.current = customKeyColors;
  }, [customKeyColors]);

  // 为当前星闪键盘向能力总线注册标准 cap:rgb.live-frame@1 能力，确保跨品牌功能插件（如 GIF 实时灯效）可在星闪键盘正常挂载与推流
  const sparklinkDeviceKey = useMemo(
    () => `sparklink-keyboard:keyboard:sparklink:${currentDeviceScopeKey || 'default'}`,
    [currentDeviceScopeKey]
  );

  const sparklinkDeviceSummary = useMemo(
    () => ({
      deviceKey: sparklinkDeviceKey,
      extensionId: 'sparklink-keyboard',
      vendorName: deviceProfile?.brand || 'SparkLink',
      displayName: chipDeviceName,
      category: 'keyboard',
      keyCount: KEY_COUNT || 68,
      connected: Boolean(effectiveIsConnected),
      capabilities: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    }),
    [sparklinkDeviceKey, deviceProfile?.brand, chipDeviceName, KEY_COUNT, effectiveIsConnected]
  );

  useEffect(() => {
    if (!isRgbSyncPluginEnabled) return;
    const entries = [];
    const seenKeys = new Set();
    const pushEntry = (entry) => {
      if (!entry?.deviceKey || seenKeys.has(entry.deviceKey)) return;
      seenKeys.add(entry.deviceKey);
      entries.push(entry);
    };
    if (effectiveIsConnected) {
      pushEntry({
        deviceKey: sparklinkDeviceKey,
        name: chipDeviceName || '星闪磁轴键盘',
        brand: deviceProfile?.brand || 'SparkLink',
        category: 'keyboard',
        connected: true,
        isMock: false,
        layoutKey: overrideLayoutKey || deviceProfile?.layoutKey || null,
        layoutRows: ACTIVE_LAYOUT || null,
        sideLightCount: 0,
      });
    }
    for (const extDev of liveExtensionDevices || []) {
      if (!extDev || extDev.isMock || extDev.connected === false || !extDev.deviceKey) continue;
      if (extDev.extensionId && !moduleRegistry.isEnabled(extDev.extensionId)) continue;
      pushEntry({
        deviceKey: extDev.deviceKey,
        name: extDev.displayName || extDev.model || '外设设备',
        brand: extDev.vendorName || extDev.brand || 'MCHOSE',
        category: extDev.category || 'keyboard',
        connected: true,
        isMock: false,
        hasBattery: Boolean(extDev.hasBattery),
        isWireless: Boolean(
          extDev.hasBattery ||
            /2\.4g|wireless|无线|蓝牙|ble/i.test(String(extDev.connectionMode || ''))
        ),
        layoutKey: extDev.layoutLabel || extDev.layoutName || null,
      });
    }
    const activeSum = activeExtensionSession?.deviceSummary;
    if (activeSum?.deviceKey && !activeSum.isMock && activeSum.connected !== false) {
      pushEntry({
        deviceKey: activeSum.deviceKey,
        name: activeSum.displayName || '外设设备',
        brand: activeSum.vendorName || 'MCHOSE',
        category: activeSum.category || 'keyboard',
        connected: true,
        isMock: false,
        hasBattery: Boolean(activeSum.hasBattery),
        isWireless: Boolean(
          activeSum.hasBattery ||
            /2\.4g|wireless|无线|蓝牙|ble/i.test(String(activeSum.connectionMode || ''))
        ),
        layoutKey: activeSum.layoutLabel || null,
      });
    }
    rgbSyncEngine.syncRealDeviceCatalog(entries);
  }, [isRgbSyncPluginEnabled, sparklinkDeviceKey, chipDeviceName, deviceProfile?.brand, deviceProfile?.layoutKey, overrideLayoutKey, ACTIVE_LAYOUT, effectiveIsConnected, liveExtensionDevices, activeExtensionSession]);

  useEffect(() => {
    return initAiLightingBridge();
  }, []);

  useEffect(() => {
    if (!effectiveIsConnected) {
      capabilityBus.unregisterDevice(sparklinkDeviceKey);
      return undefined;
    }
    const flatKeys = (ACTIVE_LAYOUT || []).flat().filter((k) => k && k.id);
    const keyCountVal = flatKeys.length || KEY_COUNT || 68;
    const toHex = (r, g, b) =>
      `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Number(v) || 0)).toString(16).padStart(2, '0')).join('')}`;

    capabilityBus.registerDeviceCapabilities(sparklinkDeviceKey, {
      'cap:rgb.live-frame@1': {
        getMatrixMeta: () => ({
          rows: (ACTIVE_LAYOUT || []).length || 5,
          cols: 16,
          keyCount: keyCountVal,
          spaceLedCount: spaceMultiLampEnabled ? 5 : 0,
          spaceLedIndices: spaceMultiLampEnabled ? [0, 1, 2, 3, 4] : [],
          layoutKey: overrideLayoutKey || deviceProfile?.layoutKey || null,
          layoutRows: ACTIVE_LAYOUT || null,
          vendor: 'sparklink',
        }),
        writeLiveRgbFrame: async (rgbUint8Array) => {
          if (!(rgbUint8Array instanceof Uint8Array)) return;
          const total = Math.floor(rgbUint8Array.length / 3);
          const colorEntries = [];
          const nextUiColors = {};
          for (let i = 0; i < flatKeys.length && i < total; i += 1) {
            const keyObj = flatKeys[i];
            const hex = toHex(rgbUint8Array[i * 3], rgbUint8Array[i * 3 + 1], rgbUint8Array[i * 3 + 2]);
            nextUiColors[keyObj.id] = hex;
            if (spaceMultiLampEnabled && /^Space_[1-5]$/.test(keyObj.id)) continue;
            const hw = findHwCoords(keyObj.id) || keyObj;
            if (hw && hw.row != null && hw.col != null) {
              colorEntries.push({ row: hw.row, col: hw.col, hex, keyId: keyObj.id });
            }
          }
          if (
            spaceMultiLampEnabled &&
            rgbUint8Array.subLedFrame instanceof Uint8Array &&
            rgbUint8Array.subLedFrame.length >= 15
          ) {
            for (let lampIdx = 1; lampIdx <= 5; lampIdx += 1) {
              const sOff = (lampIdx - 1) * 3;
              const hex = toHex(
                rgbUint8Array.subLedFrame[sOff],
                rgbUint8Array.subLedFrame[sOff + 1],
                rgbUint8Array.subLedFrame[sOff + 2]
              );
              nextUiColors[`SpaceLamp_${lampIdx}`] = hex;
              const hw = findSpaceLampCoords(lampIdx);
              if (hw && hw.row != null && hw.col != null) {
                colorEntries.push({
                  row: hw.row,
                  col: hw.col,
                  hex,
                  keyId: `SpaceLamp_${lampIdx}`,
                  isSpaceLamp: true,
                  lampIndex: lampIdx,
                });
              }
            }
          }
          setCustomKeyColors(nextUiColors);
          if (keyboardService.connected && colorEntries.length > 0 && typeof keyboardService.setCustomKeyLighting === 'function') {
            await keyboardService.setCustomKeyLighting(colorEntries);
          }
        },
        restoreHardwareLighting: async () => {
          setCustomKeyColors(customKeyColorsRef.current || {});
          if (keyboardService.connected && typeof keyboardService.resetLightingToNormal === 'function') {
            await keyboardService.resetLightingToNormal('Keyboard');
          }
          return { restored: true };
        },
      },
    });
    return () => {
      capabilityBus.unregisterDevice(sparklinkDeviceKey);
    };
  }, [effectiveIsConnected, sparklinkDeviceKey, ACTIVE_LAYOUT, KEY_COUNT, findHwCoords, spaceMultiLampEnabled]);

  const sparklinkLightingSubTabs = useMemo(() => {
    if (currentView !== 'device') return [];
    const list = moduleRegistry.getContributedSlots('device.lighting.subtab', sparklinkDeviceSummary, capabilityBus);
    return (Array.isArray(list) ? list : []).map((slotItem) => {
      if (!slotItem || !slotItem.extensionId) return slotItem;
      const slotMod = moduleRegistry.get(slotItem.extensionId);
      const sHost = createHostServices(
        slotItem.extensionId,
        slotMod?.manifest || { id: slotItem.extensionId, permissions: [] },
        {
          toast: addToast,
          notify: (payload) => addToast({ message: payload?.body || payload?.title || '通知', type: 'info' }),
          capabilityBus,
        }
      );
      return { ...slotItem, host: sHost };
    });
  }, [currentView, sparklinkDeviceSummary, extensionRevision, extensionInstalledMap, addToast]);

  const sparklinkStageOverlays = useMemo(() => {
    if (currentView !== 'device') return [];
    return moduleRegistry.getContributedSlots('device.stage.overlay', sparklinkDeviceSummary, capabilityBus) || [];
  }, [currentView, sparklinkDeviceSummary, extensionRevision, extensionInstalledMap]);

  useEffect(() => {
    if (sparklinkLightingSubTab === 'onboard') return;
    const exists = sparklinkLightingSubTabs.some(
      (s) => (s.slotId || s.id || s.extensionId) === sparklinkLightingSubTab
    );
    if (!exists) setSparklinkLightingSubTab('onboard');
  }, [sparklinkLightingSubTabs, sparklinkLightingSubTab]);

  // * 始终指向最新一次渲染的同步函数：
  //   handleEraseKeyColor 用 useCallback([]) 时会把「首帧」的 syncLightingToHardware 闭包存下来，
  //   而首帧 isConnected 还是 false，doSyncLightingToHardware 直接 return ——
  //   结果右键只改了本地状态、从未下发硬件，硬件旧颜色又被实时回读覆盖回来，表现为「右键取消不了」。
  const syncLightingRef = useRef(null);
  syncLightingRef.current = syncLightingToHardware;

  // 单键拖拽涂色 / 单击涂色 (星闪双层动画：涂色作用于当前动态模式之上，严禁强切 mode 20！)
  const handleApplyKeyColor = useCallback((keyId, colorToApply) => {
    const color = colorToApply || currentLightingColor;
    if (customKeyColorsRef.current[keyId] === color) return;
    const next = { ...customKeyColorsRef.current, [keyId]: color };
    customKeyColorsRef.current = next;
    setCustomKeyColors(next);
    (syncLightingRef.current || syncLightingToHardware)(next);
  }, [currentLightingColor]);

  // 单键右键拖拽擦除 / 右键单击清除 (即时无延迟生效)
  const handleEraseKeyColor = useCallback((keyId) => {
    // 不因「本地没有该键记录」就提前返回：硬件里可能仍残留自定义色，必须照样下发清空指令
    const next = { ...customKeyColorsRef.current };
    delete next[keyId];
    customKeyColorsRef.current = next;
    setCustomKeyColors(next);
    (syncLightingRef.current || syncLightingToHardware)(next, true);
  }, []);

  // 上位灯光开关 (针对单键上下双灯珠机型如 AE64-MAX，支持联动控制)
  const handleTopLightSwitch = async (enabled) => {
    const nextTop = enabled;
    const nextBottom = lightingLinked ? enabled : bottomLightEnabled;
    setTopLightEnabled(nextTop);
    if (lightingLinked) {
      setBottomLightEnabled(nextBottom);
    }
    const nextOpen = (nextTop && nextBottom) ? 'Open' : (nextTop && !nextBottom) ? 'OpenUp' : (!nextTop && nextBottom) ? 'OpenDown' : 'Close';
    setIsLightingOn(nextTop || nextBottom);
    if (keyboardService.connected) {
      await keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, 'DoubleLighting', {
        open: nextOpen,
        selectStaticColor,
        direction: lightingDirection === 0 ? 'Forward' : 'Backward',
      });
    }
  };

  // 下位灯光开关 (针对单键上下双灯珠机型如 AE64-MAX，支持联动控制)
  const handleBottomLightSwitch = async (enabled) => {
    const nextBottom = enabled;
    const nextTop = lightingLinked ? enabled : topLightEnabled;
    setBottomLightEnabled(nextBottom);
    if (lightingLinked) {
      setTopLightEnabled(nextTop);
    }
    const nextOpen = (nextTop && nextBottom) ? 'Open' : (nextTop && !nextBottom) ? 'OpenUp' : (!nextTop && nextBottom) ? 'OpenDown' : 'Close';
    setIsLightingOn(nextTop || nextBottom);
    if (keyboardService.connected) {
      await keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, 'DoubleLighting', {
        open: nextOpen,
        selectStaticColor,
        direction: lightingDirection === 0 ? 'Forward' : 'Backward',
      });
    }
  };

  // 上下灯位联动切换：开启联动时自动同步上位与下位灯状态
  const handleLightingLinkedToggle = (newLinked) => {
    setLightingLinked(newLinked);
    if (newLinked && topLightEnabled !== bottomLightEnabled) {
      const synced = topLightEnabled || bottomLightEnabled;
      setTopLightEnabled(synced);
      setBottomLightEnabled(synced);
      const nextOpen = synced ? 'Open' : 'Close';
      setIsLightingOn(synced);
      if (keyboardService.connected) {
        keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, 'DoubleLighting', {
          open: nextOpen,
          selectStaticColor,
          direction: lightingDirection === 0 ? 'Forward' : 'Backward',
        });
      }
    }
  };

  // 主键盘背光总开关 (双灯键盘一键全开/全关上下双灯珠，单灯键盘常规切换)
  const handleMasterLightSwitch = async (enabled) => {
    setIsLightingOn(enabled);
    if (isDoubleLight) {
      setTopLightEnabled(enabled);
      setBottomLightEnabled(enabled);
      if (keyboardService.connected) {
        await keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, 'DoubleLighting', {
          open: enabled ? 'Open' : 'Close',
          selectStaticColor,
          direction: lightingDirection === 0 ? 'Forward' : 'Backward',
        });
      }
    } else {
      if (keyboardService.connected) {
        await keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, 'SingleLighting', {
          open: enabled ? 'Open' : 'Close',
          selectStaticColor,
          direction: lightingDirection === 0 ? 'Forward' : 'Backward',
        });
      }
    }
  };

  // 主键盘背光流动方向切换 (Forward / Backward)
  const handleLightingDirectionChange = async (dir) => {
    setLightingDirection(dir);
    if (keyboardService.connected) {
      const lamp = isDoubleLight ? 'DoubleLighting' : 'SingleLighting';
      await keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, lamp, {
        open: isLightingOn ? (isDoubleLight ? ((topLightEnabled && bottomLightEnabled) ? 'Open' : topLightEnabled ? 'OpenUp' : 'OpenDown') : 'Open') : 'Close',
        selectStaticColor,
        direction: dir === 0 ? 'Forward' : 'Backward',
      });
    }
  };

  // 单颗空格灯珠独立涂色 (复用 handleApplyKeyColor，支持连续拖拽)
  const handleSetSpaceLampColor = useCallback((lampIdx, hex) => {
    const lampId = `Space_${lampIdx}`;
    handleApplyKeyColor(lampId, hex || currentLightingColor);
  }, [handleApplyKeyColor, currentLightingColor]);

  // 单颗空格灯珠清除涂色 (复用 handleEraseKeyColor)
  const handleClearSpaceLamp = useCallback((lampIdx) => {
    const lampId = `Space_${lampIdx}`;
    handleEraseKeyColor(lampId);
  }, [handleEraseKeyColor]);

  // 一键将空格 5 颗灯珠全部设为目标颜色 (保留当前动态动效，作用于对应动效上)
  const handleSetAllSpaceLamps = (hex) => {
    const targetColor = hex || currentLightingColor;
    const next = { ...customKeyColorsRef.current, Space: targetColor };
    [1, 2, 3, 4, 5].forEach((idx) => {
      next[`Space_${idx}`] = targetColor;
    });
    customKeyColorsRef.current = next;
    setCustomKeyColors(next);
    syncLightingToHardware(next, true);
  };

  // 一键为 5 颗空格灯珠设置平滑彩虹渐变 (保留当前动态动效，作用于对应动效上)
  const handleRainbowSpaceLamps = () => {
    const rainbowColors = ['#FF3366', '#FF9933', '#33CC66', '#3399FF', '#9933FF'];
    const next = { ...customKeyColorsRef.current };
    rainbowColors.forEach((color, i) => {
      next[`Space_${i + 1}`] = color;
    });
    customKeyColorsRef.current = next;
    setCustomKeyColors(next);
    syncLightingToHardware(next, true);
  };

  // 清空空格 5 颗灯珠的涂色
  const handleClearAllSpaceLamps = () => {
    const next = { ...customKeyColorsRef.current };
    delete next['Space'];
    [1, 2, 3, 4, 5].forEach((idx) => {
      delete next[`Space_${idx}`];
    });
    customKeyColorsRef.current = next;
    setCustomKeyColors(next);
    syncLightingToHardware(next, true);
  };

  // ── 贯穿式底灯/装饰灯带 批量与逐颗控制处理 (动态适配不同键盘底灯数量) ──
  const stripCustomColorsRef = useRef(stripCustomColors);
  useEffect(() => {
    stripCustomColorsRef.current = stripCustomColors;
  }, [stripCustomColors]);

  const syncDecorateDebounceTimerRef = useRef(null);
  const doSyncDecorateToHardware = async (entries) => {
    if (!keyboardService.connected) return;
    await keyboardService.setDecorateCustom(1, decorateConfig.rows || 1, decorateConfig.cols || bottomLedCount, entries, bottomLedCount);
  };
  const debouncedSyncDecorate = (entries, immediate = false) => {
    if (syncDecorateDebounceTimerRef.current) {
      clearTimeout(syncDecorateDebounceTimerRef.current);
    }
    if (immediate) {
      doSyncDecorateToHardware(entries);
    } else {
      syncDecorateDebounceTimerRef.current = setTimeout(() => {
        doSyncDecorateToHardware(entries);
      }, 100);
    }
  };

  const handleSetStripLedColor = (index, hex) => {
    const targetColor = hex || currentLightingColor;
    if (stripCustomColorsRef.current[index] === targetColor) return;
    const next = { ...stripCustomColorsRef.current, [index]: targetColor };
    stripCustomColorsRef.current = next;
    setStripCustomColors(next);
    const entries = Object.entries(next).map(([idx, c]) => ({ index: Number(idx), hex: c }));
    setDecorateColors(entries);
    debouncedSyncDecorate(entries);
  };

  const handleClearStripLedColor = (index) => {
    if (stripCustomColorsRef.current[index] === undefined) return;
    const next = { ...stripCustomColorsRef.current };
    delete next[index];
    stripCustomColorsRef.current = next;
    setStripCustomColors(next);
    const entries = Object.entries(next).map(([idx, c]) => ({ index: Number(idx), hex: c }));
    setDecorateColors(entries);
    debouncedSyncDecorate(entries);
  };

  const handleSetAllStrip = async (hex) => {
    const targetColor = hex || currentLightingColor;
    const total = bottomLedCount;
    const next = {};
    const entries = [];
    for (let i = 0; i < total; i++) {
      next[i] = targetColor;
      entries.push({ index: i, hex: targetColor });
    }
    setStripCustomColors(next);
    setDecorateColors(entries);
    await keyboardService.setDecorateCustom(1, decorateConfig.rows || 1, decorateConfig.cols || total, entries, total);
    addToast({ message: `已将全部 ${total} 颗底灯设为 ${targetColor}！`, type: 'success' });
  };

  const handleRainbowStrip = async () => {
    const total = bottomLedCount;
    const next = {};
    const entries = [];
    for (let i = 0; i < total; i++) {
      const hex = `hsl(${Math.round((i / total) * 360)}, 100%, 50%)`;
      next[i] = hex;
      entries.push({ index: i, hex });
    }
    setStripCustomColors(next);
    setDecorateColors(entries);
    await keyboardService.setDecorateCustom(1, decorateConfig.rows || 1, decorateConfig.cols || total, entries, total);
    addToast({ message: `已为 ${total} 颗底灯下发彩虹渐变！`, type: 'success' });
  };

  const handleClearAllStrip = async () => {
    setStripCustomColors({});
    setDecorateColors([]);
    await keyboardService.setDecorateCustom(1, decorateConfig.rows || 1, decorateConfig.cols || bottomLedCount, [], bottomLedCount);
    addToast({ message: '已清空底灯自定义涂色，恢复动态灯效！', type: 'info' });
  };

  // SOCD 变更 -> 同步硬件写入 + 独立设备持久化
  const handleSocdKeysChange = async (next) => {
    const normKeyA = next?.keyA ? (normalizeSocdKeyId(next.keyA) || next.keyA) : null;
    const normKeyB = next?.keyB ? (normalizeSocdKeyId(next.keyB) || next.keyB) : null;
    const cleanState = { keyA: normKeyA, keyB: normKeyB };
    setSocdKeys(cleanState);
    if (currentDeviceScopeKey) {
      try {
        if (normKeyA && normKeyB) {
          localStorage.setItem(`sparklink_socd_keys_${currentDeviceScopeKey}`, JSON.stringify(cleanState));
        } else {
          localStorage.removeItem(`sparklink_socd_keys_${currentDeviceScopeKey}`);
        }
      } catch (e) {}
    }
    if (!normKeyA || !normKeyB) {
      if (!next?.silent && isConnected) {
        addToast({ message: 'SOCD 对冲已清空。', type: 'info' });
      }
      return;
    }
    if (!isConnected) {
      addToast({ message: '设备未连接，SOCD 配置暂存本地，连接后才会写入键盘。', type: 'warning' });
      return;
    }
    const keyA = findHwCoords(normKeyA) || findHwCoords(next.keyA);
    const keyB = findHwCoords(normKeyB) || findHwCoords(next.keyB);
    if (!keyA || !keyB) {
      addToast({ message: '未找到 SOCD 目标按键的硬件矩阵坐标，请重新选择按键。', type: 'warning' });
      return;
    }
    const payload = buildSocdBindingPayload({
      keyA: normKeyA,
      keyB: normKeyB,
      coordA: keyA,
      coordB: keyB,
      layoutKeyA: findLayoutKey(normKeyA) || findLayoutKey(next.keyA),
      layoutKeyB: findLayoutKey(normKeyB) || findLayoutKey(next.keyB),
      mode: next?.mode,
      delay: next?.delay,
      kcs: next?.kcs,
    });
    if (payload.kcs[0] <= 0 || payload.kcs[1] <= 0) {
      addToast({ message: '未能解析到有效的 SOCD 按键 HID 键码，已取消下发以免写入无效键值。', type: 'warning' });
      return;
    }
    // setSocdBinding 内部已调用 saveHigherKey() 完成闪存落盘，避免重复并发写闪存
    const ok = await keyboardService.setSocdBinding(payload);
    const labelA = keyA.label || normKeyA;
    const labelB = keyB.label || normKeyB;
    addToast({
      message: ok
        ? `SOCD 对冲 (${labelA} vs ${labelB}) 已写入键盘并保存闪存！`
        : 'SOCD 对冲写入硬件失败，请重试。',
      type: ok ? 'success' : 'warning',
    });
  };

  // 窗口最大化状态感知与窗口控制
  const [isWindowMaximized, setIsWindowMaximized] = useState(false);

  useEffect(() => {
    if (window.electronAPI?.onMaximizeChange) {
      const unsub = window.electronAPI.onMaximizeChange((isMax) => {
        setIsWindowMaximized(Boolean(isMax));
      });
      return unsub;
    }
  }, []);

  // 浏览器环境/纯前端运行时的等比自适应缩放 fallback (Electron 下由 main.js 统一原生处理)
  useEffect(() => {
    const BASE_WIDTH = 1380;
    const BASE_HEIGHT = 880;

    const handleWebZoom = () => {
      if (window.electronAPI?.isElectron) return;
      const w = window.innerWidth || document.documentElement.clientWidth;
      const h = window.innerHeight || document.documentElement.clientHeight;
      const scale = Math.max(1.0, Math.min(w / BASE_WIDTH, h / BASE_HEIGHT));
      document.documentElement.style.zoom = scale;
    };

    window.addEventListener('resize', handleWebZoom);
    handleWebZoom();
    return () => window.removeEventListener('resize', handleWebZoom);
  }, []);

  // 窗口控制
  const handleMinimize = () => window.electronAPI?.minimize?.();
  const handleMaximize = () => window.electronAPI?.maximize?.();
  const handleClose = () => window.electronAPI?.close?.();

  // 左侧导航 (首位为触发配置，次位为灯光配置)
  const TABS = useMemo(() => [
    { id: 'trigger', label: t('nav.trigger', '触发配置'), icon: Zap },
    { id: 'lighting', label: t('nav.lighting', '灯光配置'), icon: Lightbulb },
    { id: 'keybinds', label: t('nav.keybinds', '改键配置'), icon: Keyboard },
    { id: 'advanced', label: t('nav.advanced', '高级按键'), icon: Gamepad2 },
    { id: 'macro', label: t('nav.macro', '快捷指令'), icon: Sparkles },
    { id: 'performance', label: t('nav.performance', '性能配置'), icon: Sliders },
    { id: 'settings', label: t('nav.settings', '其他设置'), icon: Settings2 },
  ], [t]);

  const sidebarScrollRef = useRef(null);
  const sidebarDensity = activeTheme?.components?.sidebar?.density || 'comfortable';
  const sidebarIndicator = activeTheme?.components?.sidebar?.activeIndicator || 'pill';
  const sidebarRadiusScale = activeTheme?.style?.radiusScale || 'apple';
  const [sidebarLayoutTick, setSidebarLayoutTick] = useState(0);

  useEffect(() => {
    if (currentView !== 'device') return undefined;
    let raf1 = null;
    let raf2 = null;
    const bump = () => setSidebarLayoutTick((n) => n + 1);
    if (typeof requestAnimationFrame === 'function') {
      raf1 = requestAnimationFrame(() => {
        bump();
        raf2 = requestAnimationFrame(bump);
      });
    }
    let ro = null;
    let roRaf = null;
    if (typeof ResizeObserver === 'function' && sidebarScrollRef.current) {
      ro = new ResizeObserver(() => {
        if (roRaf !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(roRaf);
        }
        roRaf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(bump) : null;
      });
      ro.observe(sidebarScrollRef.current);
      sidebarScrollRef.current.querySelectorAll('.nav-list, button.nav-item').forEach((el) => ro.observe(el));
    }
    return () => {
      if (raf1 !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf1);
      if (raf2 !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf2);
      if (roRaf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(roRaf);
      if (ro) ro.disconnect();
    };
  }, [currentView, activeTab, sidebarDensity, sidebarIndicator, sidebarRadiusScale, language]);

  const sidebarPillKey = `${activeTab}|${sidebarDensity}|${sidebarIndicator}|${sidebarRadiusScale}|${sidebarLayoutTick}`;
  const { pillStyle: sidebarPillStyle, pillRef: sidebarPillRef } = useLiquidPill(sidebarPillKey, sidebarScrollRef, {
    axis: 'vertical',
    itemSelector: 'button.nav-item[data-active="true"], button.nav-item.active',
    stiffness: 640,
    damping: 42,
    enabled: currentView === 'device',
  });

  const deviceViewRef = useRef(null);
  const [enterTransition, setEnterTransition] = useState(null);

  const handleCompleteEnterTransition = useCallback((id) => {
    setEnterTransition((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  // 空闲时通过注册表静默预加载扩展设备工作区 chunk（零硬编码模块路径）
  useEffect(() => {
    const preload = () => {
      try {
        const mods = typeof moduleRegistry.listAll === 'function' ? moduleRegistry.listAll() : [];
        for (const mod of mods) {
          if (typeof mod?.preloadWorkspace === 'function') {
            try {
              mod.preloadWorkspace();
            } catch {
              // Ignore individual module preload failures
            }
          }
        }
      } catch {
        // Ignore registry errors
      }
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 1500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(preload, 600);
    return () => clearTimeout(timer);
  }, []);

  const openExtensionWorkspace = useCallback(
    (dev, originRect = null, meta = {}) => {
      const extId = dev?.extensionId;
      const mod = extId ? moduleRegistry.get(extId) : null;
      if (!mod || (!mod.WorkspaceComponent && !isCapabilityOnlyDeviceModule(mod))) return false;

      // 若传入对象缺少已校验的真机控制句柄，从 liveExtensionDevices 中补齐（保留真实 companions 如 MagDock）
      const liveMatch =
        !dev.isMock
          ? (liveExtensionDevices || []).find(
              (item) =>
                item &&
                item.extensionId === extId &&
                ((dev.deviceKey && item.deviceKey === dev.deviceKey) ||
                  (dev.vendorId != null &&
                    dev.productId != null &&
                    item.vendorId === dev.vendorId &&
                    item.productId === dev.productId))
            ) || null
          : null;

      let resolvedHid = dev.hidDevice || liveMatch?.hidDevice || null;
      if (resolvedHid && typeof mod.match === 'function' && !dev.isMock) {
        try {
          const check = mod.match(resolvedHid);
          if (!check || !check.matched || check.role === 'companion') {
            resolvedHid = liveMatch?.hidDevice || null;
          }
        } catch {
          resolvedHid = liveMatch?.hidDevice || null;
        }
      }

      const resolvedCompanions =
        Array.isArray(dev.companions) && dev.companions.length > 0
          ? dev.companions
          : Array.isArray(liveMatch?.companions)
            ? liveMatch.companions
            : [];

      const summary = {
        ...(liveMatch || {}),
        ...dev,
        hidDevice: dev.isMock ? null : resolvedHid,
        companions: resolvedCompanions,
        deviceKey: dev.deviceKey || liveMatch?.deviceKey || dev.id || `${extId}:active`,
        extensionId: extId,
        displayName: dev.displayName || liveMatch?.displayName || dev.model || dev.productName || mod.manifest?.name,
        vendorName: dev.vendorName || liveMatch?.vendorName || dev.brand || mod.manifest?.vendor || '',
        category: dev.category || liveMatch?.category || mod.manifest?.category || 'keyboard',
        protocolFamily: dev.protocolFamily || liveMatch?.protocolFamily || undefined,
        capabilities: Array.isArray(dev.capabilities) ? dev.capabilities : mod.manifest?.provides || [],
      };
      if (!summary.isMock && summary.hidDevice && typeof mod.createCapabilityProviders === 'function') {
        try {
          const providers = mod.createCapabilityProviders(
            {
              deviceSummary: summary,
              hidDevice: summary.hidDevice || null,
              companions: resolvedCompanions,
            },
            null
          );
          if (providers && typeof providers === 'object') {
            capabilityBus.registerDeviceCapabilities(summary.deviceKey, providers);
          }
        } catch {}
      }
      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setActiveExtensionSession({
        extensionId: extId,
        module: mod,
        deviceSummary: summary,
        companions: resolvedCompanions,
      });
      setCurrentView('extension');

      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const shouldAnimateDevice =
        (summary.category === 'keyboard' || summary.category === 'mouse') &&
        performanceMode !== 'concise' &&
        activeTheme?.motion?.enabled !== false &&
        !reducedMotion &&
        Boolean(originRect && originRect.width > 0 && originRect.height > 0);

      if (shouldAnimateDevice) {
        const loadingLabel = currentLang.startsWith('en')
          ? 'Loading configuration'
          : currentLang.startsWith('ja')
            ? '設定を読み込み中'
            : '正在加载配置';
        if (summary.category === 'mouse') {
          const hasDock = Boolean(
            meta.hasDock ??
              resolvedCompanions.some(
                (c) =>
                  c &&
                  (c.companionRole === 'dock' ||
                    c.protocolFamily === 'magdock' ||
                    c.productId === 0x1012)
              )
          );
          setEnterTransition({
            id: Date.now() + Math.random(),
            category: 'mouse',
            originRect,
            deviceName: meta.modelName || summary.displayName,
            modelId: meta.modelId || summary.modelKey || summary.protocolFamily || null,
            productId: meta.productId ?? summary.productId ?? null,
            hasDock,
            loadingLabel,
          });
        } else {
          const inferredLayoutKey =
            meta.layoutKey ||
            (String(summary.layoutLabel || '').includes('75')
              ? '75'
              : String(summary.layoutLabel || '').includes('68')
                ? '68'
                : String(summary.layoutLabel || '').includes('87')
                  ? '87'
                  : '75');
          setEnterTransition({
            id: Date.now() + Math.random(),
            category: 'keyboard',
            originRect,
            deviceName: meta.modelName || summary.displayName,
            layout: meta.layout || null,
            layoutKey: inferredLayoutKey,
            loadingLabel,
          });
        }
      } else {
        setEnterTransition(null);
      }
      return true;
    },
    [liveExtensionDevices, performanceMode, activeTheme?.motion?.enabled, currentLang]
  );

  const handleEnterDeviceView = useCallback(
    (dev, originRect, meta = {}) => {
      if (dev?.extensionId && dev.extensionId !== 'sparklink-keyboard') {
        if (openExtensionWorkspace(dev, originRect, meta)) return;
      }
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const shouldAnimate =
        performanceMode !== 'concise' &&
        activeTheme?.motion?.enabled !== false &&
        !reducedMotion &&
        Boolean(originRect && originRect.width > 0 && originRect.height > 0);

      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setActiveTab('trigger');
      setTriggerSubTab('trigger');
      setCurrentView('device');

      if (!shouldAnimate) {
        setEnterTransition(null);
        return;
      }

      const loadingLabel = currentLang.startsWith('en')
        ? 'Loading configuration'
        : currentLang.startsWith('ja')
          ? '設定を読み込み中'
          : '正在加载配置';

      setEnterTransition({
        id: Date.now() + Math.random(),
        originRect,
        deviceName: meta.modelName || dev?.displayName || dev?.productName || chipDeviceName,
        layout: meta.layout || ACTIVE_LAYOUT,
        layoutKey: meta.layoutKey || overrideLayoutKey || deviceProfile?.layoutKey || null,
        loadingLabel,
      });
    },
    [openExtensionWorkspace, performanceMode, activeTheme?.motion?.enabled, currentLang, chipDeviceName, ACTIVE_LAYOUT, overrideLayoutKey, deviceProfile?.layoutKey]
  );

  // 顶栏多标签页工作区管理（外观 / 设置 / 扩展管理 / 自动切换板载 / 多设备并行标签）
  const [openTabs, setOpenTabs] = useState([]);
  // 访问历史栈（含 'home' 与各标签页 ID），确保点击「← 返回」与关闭当前标签始终回到上一个访问页而非误跳首页
  const tabHistoryRef = useRef(['home']);
  const lastNonExtSettingsSectionRef = useRef('general');
  useEffect(() => {
    if (showGlobalSettings && globalSettingsSection && globalSettingsSection !== 'extensions') {
      lastNonExtSettingsSectionRef.current = globalSettingsSection;
    }
  }, [showGlobalSettings, globalSettingsSection]);

  const activeTopTabId = useMemo(() => {
    if (showAppearanceHub) return 'appearance';
    if (showAutoSwitchModal) return 'autoswitch';
    if (showRgbSyncHub) return 'rgb-sync';
    if (showGlobalSettings) {
      return globalSettingsSection === 'extensions' ? 'extensions' : 'settings';
    }
    if (currentView === 'extension' && activeExtensionSession?.deviceSummary) {
      return `ext:${activeExtensionSession.deviceSummary.deviceKey || activeExtensionSession.extensionId}`;
    }
    if (currentView === 'device') return 'device:sparklink';
    return null;
  }, [
    showAppearanceHub,
    showAutoSwitchModal,
    showRgbSyncHub,
    showGlobalSettings,
    globalSettingsSection,
    currentView,
    activeExtensionSession,
  ]);

  useEffect(() => {
    if (!activeTopTabId) return;
    let nextTab = null;
    if (activeTopTabId === 'appearance') {
      nextTab = { id: 'appearance', kind: 'appearance', label: t('appearance.tabUltraShort', '外观') };
    } else if (activeTopTabId === 'autoswitch') {
      nextTab = { id: 'autoswitch', kind: 'autoswitch', label: t('autoSwitch.tabUltraShort', '自动切') };
    } else if (activeTopTabId === 'rgb-sync') {
      nextTab = { id: 'rgb-sync', kind: 'rgb-sync', label: t('rgbSync.tabShort', '神光同步') };
    } else if (activeTopTabId === 'extensions') {
      nextTab = { id: 'extensions', kind: 'extensions', label: t('settings.tabExtensionsShort', '扩展') };
    } else if (activeTopTabId === 'settings') {
      nextTab = { id: 'settings', kind: 'settings', label: t('settings.tabSettingsShort', '设置') };
    } else if (activeTopTabId === 'device:sparklink') {
      nextTab = { id: 'device:sparklink', kind: 'device', label: chipDeviceName || 'AE64-MAX' };
    } else if (activeTopTabId.startsWith('ext:') && activeExtensionSession?.deviceSummary) {
      nextTab = {
        id: activeTopTabId,
        kind: 'extension',
        label: activeExtensionSession.deviceSummary.displayName || '外设工作区',
        session: activeExtensionSession,
      };
    }
    if (!nextTab) return;
    setOpenTabs((prev) => {
      const idx = prev.findIndex((item) => item.id === nextTab.id);
      if (idx === -1) return [...prev, nextTab];
      const existing = prev[idx];
      if (existing.label === nextTab.label && existing.session === nextTab.session) {
        return prev;
      }
      const next = [...prev];
      next[idx] = { ...existing, ...nextTab };
      return next;
    });
  }, [activeTopTabId, chipDeviceName, activeExtensionSession, t]);

  useEffect(() => {
    const routeId = activeTopTabId || 'home';
    const stack = tabHistoryRef.current;
    if (stack[stack.length - 1] !== routeId) {
      stack.push(routeId);
      if (stack.length > 50) {
        stack.splice(0, stack.length - 50);
      }
    }
  }, [activeTopTabId]);

  const openAppearancePage = useCallback((tab = 'appearance') => {
    setShowGlobalSettings(false);
    setShowAutoSwitchModal(false);
    setShowRgbSyncHub(false);
    setAppearanceInitialTab(tab || 'appearance');
    setShowAppearanceHub(true);
  }, []);

  const openSettingsPage = useCallback((section = 'general') => {
    setShowAppearanceHub(false);
    setShowAutoSwitchModal(false);
    setShowRgbSyncHub(false);
    setGlobalSettingsSection(section || 'general');
    setShowGlobalSettings(true);
  }, []);

  const openAutoSwitchPage = useCallback(() => {
    setShowAppearanceHub(false);
    setShowGlobalSettings(false);
    setShowRgbSyncHub(false);
    setShowAutoSwitchModal(true);
  }, []);

  const openRgbSyncPage = useCallback(() => {
    if (!isRgbSyncPluginEnabled) return;
    setShowAppearanceHub(false);
    setShowGlobalSettings(false);
    setShowAutoSwitchModal(false);
    setShowRgbSyncHub(true);
  }, [isRgbSyncPluginEnabled]);

  const handleOpenMcpSettings = useCallback(() => {
    openSettingsPage('ai-mcp');
  }, [openSettingsPage]);

  const handleOpenRgbSyncAi = useCallback(() => {
    if (!isRgbSyncPluginEnabled) return;
    openRgbSyncPage();
  }, [isRgbSyncPluginEnabled, openRgbSyncPage]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOpenRgbSyncEvent = (event) => {
      if (event?.detail?.tab) {
        window.__openfluxPendingRgbSyncTarget = {
          tab: event.detail.tab,
          deviceKey: event.detail.deviceKey || '',
          ts: Date.now(),
        };
      }
      openRgbSyncPage();
    };
    window.addEventListener('openflux:open-rgb-sync', handleOpenRgbSyncEvent);
    return () => window.removeEventListener('openflux:open-rgb-sync', handleOpenRgbSyncEvent);
  }, [openRgbSyncPage]);

  const handleOpenDeviceGifEditor = useCallback(
    (dev) => {
      if (!dev) return;
      const targetKey = dev.deviceKey || dev.id || '';
      if (typeof window !== 'undefined') {
        window.__openfluxPendingGifEditorTarget = { deviceKey: targetKey, ts: Date.now() };
      }
      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(false);

      const matchingExtTab = openTabs.find(
        (t) =>
          t.kind === 'extension' &&
          (t.session?.deviceSummary?.deviceKey === targetKey || t.id === `ext:${targetKey}`)
      );
      if (matchingExtTab?.session) {
        setActiveExtensionSession(matchingExtTab.session);
        setCurrentView('extension');
      } else if (
        String(targetKey).startsWith('mchose:') ||
        String(dev.brand || '').toLowerCase() === 'mchose'
      ) {
        const anyMchose = openTabs.find(
          (t) => t.kind === 'extension' && t.session?.extensionId === 'mchose-keyboard'
        );
        if (anyMchose?.session) {
          setActiveExtensionSession(anyMchose.session);
          setCurrentView('extension');
        } else {
          setCurrentView('device');
          setActiveTab('lighting');
          setSparklinkLightingSubTab('gif-lighting');
        }
      } else {
        setCurrentView('device');
        setActiveTab('lighting');
        setSparklinkLightingSubTab('gif-lighting');
      }

      if (typeof window !== 'undefined') {
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('openflux:open-device-gif-editor', {
              detail: { deviceKey: targetKey },
            })
          );
        }, 40);
      }
    },
    [openTabs]
  );

  const goHomeView = useCallback(() => {
    setShowAppearanceHub(false);
    setShowGlobalSettings(false);
    setShowAutoSwitchModal(false);
    setShowRgbSyncHub(false);
    setCurrentView('home');
  }, []);

  const activateTopTab = useCallback((tab) => {
    if (!tab) {
      goHomeView();
      return;
    }
    if (tab.kind === 'appearance') {
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(false);
      setShowAppearanceHub(true);
      return;
    }
    if (tab.kind === 'autoswitch') {
      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowRgbSyncHub(false);
      setShowAutoSwitchModal(true);
      return;
    }
    if (tab.kind === 'rgb-sync') {
      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(true);
      return;
    }
    if (tab.kind === 'extensions') {
      setShowAppearanceHub(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(false);
      setGlobalSettingsSection('extensions');
      setShowGlobalSettings(true);
      return;
    }
    if (tab.kind === 'settings') {
      setShowAppearanceHub(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(false);
      setGlobalSettingsSection(lastNonExtSettingsSectionRef.current || 'general');
      setShowGlobalSettings(true);
      return;
    }
    if (tab.kind === 'extension' && tab.session) {
      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(false);
      setActiveExtensionSession(tab.session);
      setCurrentView('extension');
      return;
    }
    if (tab.kind === 'device') {
      setShowAppearanceHub(false);
      setShowGlobalSettings(false);
      setShowAutoSwitchModal(false);
      setShowRgbSyncHub(false);
      setCurrentView('device');
    }
  }, [goHomeView]);

  const returnToPreviousTab = useCallback(
    (fromTabId = null) => {
      const currentRouteId = fromTabId || activeTopTabId || 'home';
      if (currentRouteId === 'settings' || currentRouteId === 'extensions') {
        scanUpdateStatus(true);
      }

      const stack = tabHistoryRef.current;
      // 弹出当前所在页及连续重复记录
      while (stack.length > 0 && stack[stack.length - 1] === currentRouteId) {
        stack.pop();
      }

      // 沿访问历史逆序寻找最近一个仍处于打开状态的标签页（或明确访问过的首页）
      while (stack.length > 0) {
        const candidateId = stack[stack.length - 1];
        if (candidateId === 'home') {
          goHomeView();
          return;
        }
        const candidateTab = openTabs.find((item) => item.id === candidateId);
        if (candidateTab) {
          activateTopTab(candidateTab);
          return;
        }
        // 已关闭的旧标签记录出栈丢弃，继续向前追溯
        stack.pop();
      }

      // 历史栈为空时（例如直达子页），优先回退到其他仍打开的最近标签，最后回首页
      const fallbackTab = [...openTabs].reverse().find((item) => item.id !== currentRouteId) || null;
      if (fallbackTab) {
        stack.push(fallbackTab.id);
        activateTopTab(fallbackTab);
      } else {
        stack.push('home');
        goHomeView();
      }
    },
    [activeTopTabId, openTabs, activateTopTab, goHomeView, scanUpdateStatus]
  );

  const closeTopTab = useCallback(
    (tabId) => {
      const idx = openTabs.findIndex((item) => item.id === tabId);
      const remaining = openTabs.filter((item) => item.id !== tabId);
      setOpenTabs(remaining);

      // 清理历史栈中已关闭的标签并折叠相邻重复项
      const prunedStack = [];
      for (const entry of tabHistoryRef.current) {
        if (entry === tabId) continue;
        if (prunedStack[prunedStack.length - 1] !== entry) {
          prunedStack.push(entry);
        }
      }
      tabHistoryRef.current = prunedStack.length > 0 ? prunedStack : ['home'];

      if (tabId === 'settings' || tabId === 'extensions') {
        scanUpdateStatus(true);
      }

      if (activeTopTabId !== tabId) return;

      // 关闭当前激活标签时，优先回到历史栈中最近访问的有效页面
      const stack = tabHistoryRef.current;
      while (stack.length > 0) {
        const candidateId = stack[stack.length - 1];
        if (candidateId === 'home') {
          goHomeView();
          return;
        }
        const candidateTab = remaining.find((item) => item.id === candidateId);
        if (candidateTab) {
          activateTopTab(candidateTab);
          return;
        }
        stack.pop();
      }

      const fallbackTab = remaining[idx] || remaining[idx - 1] || null;
      if (fallbackTab) {
        stack.push(fallbackTab.id);
        activateTopTab(fallbackTab);
      } else {
        stack.push('home');
        goHomeView();
      }
    },
    [openTabs, activeTopTabId, activateTopTab, goHomeView, scanUpdateStatus]
  );

  // 插件停用或卸载时，自动关闭对应全页工作区并清理顶栏标签页（使用 ref + 短路返回避免 openTabs 重渲染死循环）
  const returnToPreviousTabRef = useRef(returnToPreviousTab);
  returnToPreviousTabRef.current = returnToPreviousTab;

  useEffect(() => {
    if (isRgbSyncPluginEnabled) return;
    setOpenTabs((prev) =>
      prev.some((item) => item.id === 'rgb-sync') ? prev.filter((item) => item.id !== 'rgb-sync') : prev
    );
    if (showRgbSyncHub) {
      setShowRgbSyncHub(false);
      returnToPreviousTabRef.current('rgb-sync');
    }
  }, [isRgbSyncPluginEnabled, showRgbSyncHub]);

  useEffect(() => {
    if (isAutoSwitchPluginEnabled) return;
    setOpenTabs((prev) =>
      prev.some((item) => item.id === 'autoswitch') ? prev.filter((item) => item.id !== 'autoswitch') : prev
    );
    if (showAutoSwitchModal) {
      setShowAutoSwitchModal(false);
      returnToPreviousTabRef.current('autoswitch');
    }
  }, [isAutoSwitchPluginEnabled, showAutoSwitchModal]);

  // NOTE: Do NOT animate opacity/transform on deviceViewRef during enterTransition —
  // in Chromium, opacity < 1 creates a backdrop-root that disables backdrop-filter on all
  // child glass panels and causes a 1-frame snap/flash when opacity returns to 1.
  // DeviceEnterTransition handles the entire continuous reveal smoothly at z-index 90.

  const activePageKey = activeTab === 'trigger' ? `trigger:${triggerSubTab}` : activeTab;
  const [pagePair, setPagePair] = useState({ current: activePageKey, previous: null });
  if (pagePair.current !== activePageKey) {
    setPagePair({ current: activePageKey, previous: pagePair.current });
  }

  const pageStageRef = useRef(null);
  const keyboardGridStageRef = useRef(null);
  const keyboardHeaderRef = useRef(null);
  const prevStageKeyRef = useRef(null);
  const prevHeaderTabRef = useRef(null);
  const gridAnimRef = useRef(null);
  const hdrAnimRef = useRef(null);
  const keyboardFooterRef = useRef(null);
  const keyboardRailRef = useRef(null);
  const morphRectsRef = useRef(new Map());
  const prevFadeKeysRef = useRef(new Set());
  const morphAnimsRef = useRef([]);

  useLayoutEffect(() => {
    const isStageVisible =
      currentView === 'device' && !['performance', 'settings', 'macro', 'profiles'].includes(activeTab);
    if (!isStageVisible) {
      prevStageKeyRef.current = null;
      prevHeaderTabRef.current = null;
      morphRectsRef.current.clear();
      prevFadeKeysRef.current.clear();
      return undefined;
    }

    const stageKey = `${activeTab}:${triggerSubTab}:${paramPreviewMode}`;
    const prevStageKey = prevStageKeyRef.current;
    const prevHeaderTab = prevHeaderTabRef.current;
    prevStageKeyRef.current = stageKey;
    prevHeaderTabRef.current = activeTab;

    const isMotionDisabled =
      performanceMode === 'concise' ||
      activeTheme?.motion?.enabled === false ||
      (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-motion-enabled') === 'false') ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const cancelMorphAnims = () => {
      for (const a of morphAnimsRef.current) {
        try { a.cancel(); } catch {}
      }
      morphAnimsRef.current = [];
    };

    const clearEl = (el, animRef) => {
      if (animRef.current) {
        try { animRef.current.cancel(); } catch {}
        animRef.current = null;
      }
      if (el) {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.willChange = '';
      }
    };

    const roots = [keyboardHeaderRef.current, keyboardFooterRef.current, keyboardRailRef.current].filter(Boolean);
    const collectMorphIds = () => {
      const nextRects = new Map();
      for (const root of roots) {
        for (const node of root.querySelectorAll('[data-morph-id]')) {
          const id = node.getAttribute('data-morph-id');
          if (id) nextRects.set(id, node.getBoundingClientRect());
        }
      }
      return nextRects;
    };
    const collectFadeKeys = () => {
      const nextKeys = new Set();
      for (const root of roots) {
        for (const node of root.querySelectorAll('[data-morph-fade]')) {
          const k = node.getAttribute('data-morph-fade');
          if (k) nextKeys.add(k);
        }
      }
      return nextKeys;
    };

    if (isMotionDisabled) {
      cancelMorphAnims();
      clearEl(keyboardGridStageRef.current, gridAnimRef);
      clearEl(keyboardHeaderRef.current, hdrAnimRef);
      morphRectsRef.current = collectMorphIds();
      prevFadeKeysRef.current = collectFadeKeys();
      return undefined;
    }

    const timers = [];
    cancelMorphAnims();

    // 1. 顶部键盘键位矩阵：严格零位移/零缩放，仅以极轻盈的无感交叉淡入刷新参数视图
    if (prevStageKey !== null && prevStageKey !== stageKey && keyboardGridStageRef.current) {
      const el = keyboardGridStageRef.current;
      clearEl(el, gridAnimRef);
      if (typeof el.animate === 'function') {
        el.style.willChange = 'opacity';
        try {
          const anim = el.animate(
            [{ opacity: 0.90 }, { opacity: 1 }],
            { duration: 190, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
          gridAnimRef.current = anim;
          const cleanup = () => clearEl(el, gridAnimRef);
          anim.onfinish = cleanup;
          timers.push(setTimeout(cleanup, 230));
        } catch {
          clearEl(el, gridAnimRef);
        }
      }
    }

    // 2. 顶部与底部栏持久组件 FLIP 平滑变形滑移（当新增/移除邻近按钮时丝滑让位，杜绝瞬移）
    const isSwitchingSurface = prevStageKey !== null && prevStageKey !== stageKey;
    const isSwitchingHeader = prevHeaderTab !== null && prevHeaderTab !== activeTab;
    const nextRects = new Map();
    const nextFadeKeys = new Set();

    for (const root of roots) {
      for (const node of root.querySelectorAll('[data-morph-id]')) {
        const id = node.getAttribute('data-morph-id');
        if (!id) continue;
        const rect = node.getBoundingClientRect();
        nextRects.set(id, rect);
        const prev = morphRectsRef.current.get(id);
        if ((isSwitchingSurface || isSwitchingHeader) && prev && typeof node.animate === 'function') {
          const dx = prev.left - rect.left;
          const dy = prev.top - rect.top;
          if (Math.abs(dx) > 0.75 || Math.abs(dy) > 0.75) {
            try {
              const anim = node.animate(
                [
                  { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
                  { transform: 'translate3d(0, 0, 0)' },
                ],
                { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
              );
              morphAnimsRef.current.push(anim);
            } catch {}
          }
        }
      }
      // 3. 条件出现或变更的内容徽章/提示条/右栏按钮：纯透明度无感淡入（零跳动、零居中偏移）
      for (const node of root.querySelectorAll('[data-morph-fade]')) {
        const k = node.getAttribute('data-morph-fade');
        if (!k) continue;
        nextFadeKeys.add(k);
        if ((isSwitchingSurface || isSwitchingHeader) && !prevFadeKeysRef.current.has(k) && typeof node.animate === 'function') {
          try {
            const anim = node.animate(
              [{ opacity: 0 }, { opacity: 1 }],
              { duration: 210, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
            morphAnimsRef.current.push(anim);
          } catch {}
        }
      }
    }

    morphRectsRef.current = nextRects;
    prevFadeKeysRef.current = nextFadeKeys;

    return () => {
      timers.forEach((id) => clearTimeout(id));
      cancelMorphAnims();
    };
  }, [currentView, activeTab, triggerSubTab, paramPreviewMode, activeLightingArea, isConnected, performanceMode, activeTheme?.motion?.enabled]);
  const pageVeilRef = useRef(null);
  const pageSheenRef = useRef(null);
  const pageLayerRefs = useRef(new Map());

  const resolvedPagePattern =
    activeTheme?.motion?.pageTransition === 'none'
      ? 'none'
      : activeTheme?.motion?.pageTransition === 'crossfade' ||
        resolvedStylePreset === 'solid-clean' ||
        resolvedStylePreset === 'minimal-optics'
      ? 'crossfade'
      : 'directional-push';

  const transitionDisabled =
    performanceMode === 'concise' || currentView !== 'device' || resolvedPagePattern === 'none';

  const { isTransitioning } = usePageTransitionEngine({
    activePage: activePageKey,
    layerRefs: pageLayerRefs,
    stageRef: pageStageRef,
    veilRef: pageVeilRef,
    sheenRef: pageSheenRef,
    pattern: resolvedPagePattern,
    pageOrder: DEVICE_PAGE_ORDER,
    duration: resolvedPagePattern === 'crossfade' ? 240 : 320,
    disabled: transitionDisabled,
  });

  const wasTransitioningRef = useRef(false);
  const lastTrackedPageRef = useRef(activePageKey);

  useEffect(() => {
    if (lastTrackedPageRef.current !== activePageKey) {
      lastTrackedPageRef.current = activePageKey;
      if (!isTransitioning) {
        wasTransitioningRef.current = false;
      }
    }
    if (transitionDisabled) {
      wasTransitioningRef.current = false;
      if (pagePair.previous !== null) {
        setPagePair((p) => (p.previous !== null ? { ...p, previous: null } : p));
      }
      return undefined;
    }
    if (isTransitioning) {
      wasTransitioningRef.current = true;
      return undefined;
    }
    if (wasTransitioningRef.current && pagePair.previous !== null) {
      wasTransitioningRef.current = false;
      setPagePair((p) => (p.previous !== null ? { ...p, previous: null } : p));
      return undefined;
    }
    if (pagePair.previous !== null) {
      const timer = setTimeout(() => {
        setPagePair((p) => (p.previous !== null ? { ...p, previous: null } : p));
      }, 450);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [activePageKey, isTransitioning, pagePair.previous, transitionDisabled]);

  const renderedPageKeys =
    transitionDisabled || !pagePair.previous || pagePair.previous === activePageKey
      ? [activePageKey]
      : [pagePair.previous, activePageKey];

  return (
    <ModalOriginProvider>
    <div
      className={`app-shell relative ${performanceMode === 'concise' ? 'af-concise' : ''} ${isLg3 ? 'lg3-shell' : ''}`}
      data-performance-mode={performanceMode}
      data-style-preset={resolvedStylePreset}
      data-wallpaper-active={hasWallpaper ? 'true' : 'false'}
    >
      {!isBackgroundDeepSleep && <WallpaperLayer />}
      <LiquidGlassDefs />
      {!isBackgroundDeepSleep && <LiquidGlassWebglOverlay />}
      {/* 顶部标题栏：左（品牌+首页胶囊 + 可切换多标签页条），右（更新提示 + 交流群/接入设备 + 自动切换板载 + 外观/明暗/设置 + 窗口按钮） */}
      <header className="app-titlebar relative z-20 theme-component-layer">
        {(() => {
          const isUtilityPage = showAppearanceHub || showGlobalSettings || showAutoSwitchModal || showRgbSyncHub;
          const isSparklinkDeviceView = !isUtilityPage && currentView === 'device';
          const isExtensionDeviceView = !isUtilityPage && currentView === 'extension' && Boolean(activeExtensionSession?.deviceSummary);
          const isDeviceView = isSparklinkDeviceView || isExtensionDeviceView;
          const showHomePill = isDeviceView || isUtilityPage;
          const extSummary = isExtensionDeviceView ? activeExtensionSession.deviceSummary : null;
          const isConciseMotion = performanceMode === 'concise' || activeTheme?.motion?.enabled === false;
          const handleGoHome = goHomeView;
          return (
        <div
          className="flex items-center gap-2 min-w-0 flex-1 mr-3"
          style={{ WebkitAppRegion: 'no-drag' }}
        >
          <div
            data-glass="capsule"
            className={`af-lg-capsule flex items-center gap-0 h-[38px] py-[3px] ${
              showHomePill ? 'pl-3.5 pr-[3px]' : 'px-3.5'
            } rounded-[var(--radius-capsule-track)] shrink-0 ${
              isConciseMotion ? '' : 'transition-[box-shadow,border-color,padding] duration-300'
            }`}
          >
            <div
              onClick={handleGoHome}
              className="af-press flex items-center gap-2 cursor-pointer shrink-0 select-none group"
              title="OpenFlux Hub · 点击返回设备管理主页"
            >
              <AstraFluxLogo bare variant="capsule" className="w-[24px] h-[24px] transition-transform duration-150" />
              <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap font-title">
                OpenFlux Hub
              </span>
            </div>

            <div
              aria-hidden={!showHomePill}
              className={`grid items-center ${
                isConciseMotion
                  ? ''
                  : 'transition-[grid-template-columns,opacity,margin] duration-[380ms] ease-[cubic-bezier(0.34,1.38,0.64,1)]'
              } ${
                showHomePill
                  ? 'grid-cols-[1fr] opacity-100 ml-2.5'
                  : 'grid-cols-[0fr] opacity-0 ml-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden min-w-0">
                <div
                  className="flex items-center pl-2.5 whitespace-nowrap"
                  style={{ borderLeft: '1px solid var(--border-hairline, var(--border-color))' }}
                >
                  <button
                    type="button"
                    tabIndex={showHomePill ? 0 : -1}
                    disabled={!showHomePill}
                    onClick={handleGoHome}
                    className="af-press flex items-center gap-1 h-[30px] px-3 text-[12.5px] rounded-[var(--radius-capsule-item)] font-medium transition-[background-color,color,scale] whitespace-nowrap hover:bg-[var(--accent-soft)] cursor-pointer"
                    style={{ color: 'var(--text-primary)', border: '1px solid var(--border-hairline)' }}
                    title={t('app.deviceHome')}
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>{t('app.homeShort', '首页')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {openTabs.length > 0 && (
            <div
              data-testid="topbar-open-tabs"
              className="af-topbar-tabs flex items-center gap-1.5 min-w-0 overflow-x-auto -my-3 py-3 -mx-2 px-2"
            >
              {openTabs.map((tab) => {
                const isActive = activeTopTabId === tab.id;
                const isSparklinkTab = tab.kind === 'device';
                const isSparklinkActiveTab = isActive && isSparklinkTab && isSparklinkDeviceView;
                const isExtTab = tab.kind === 'extension';
                const tabExtSummary = isExtTab
                  ? (isActive && isExtensionDeviceView && extSummary ? extSummary : tab.session?.deviceSummary || null)
                  : null;
                const isExtActiveTab = isActive && isExtTab && isExtensionDeviceView && Boolean(tabExtSummary);
                const isUtilTab =
                  tab.kind === 'appearance' ||
                  tab.kind === 'settings' ||
                  tab.kind === 'extensions' ||
                  tab.kind === 'autoswitch' ||
                  tab.kind === 'rgb-sync';

                const tabTestId = isSparklinkActiveTab
                  ? 'topbar-tab-device'
                  : isExtActiveTab
                  ? 'host-ext-device-capsule'
                  : isActive && isUtilTab
                  ? 'host-utility-page-capsule'
                  : `topbar-tab-${tab.kind}`;

                const displayTitle = isSparklinkTab
                  ? (chipDeviceName || tab.label)
                  : isExtTab
                  ? (tabExtSummary?.displayName || tab.label || '外设工作区')
                  : tab.label;

                const hasExpandableExtras = isSparklinkTab || (isExtTab && Boolean(tabExtSummary));
                const showExtras = isSparklinkActiveTab || isExtActiveTab;

                return (
                  <div
                    key={tab.id}
                    role="tab"
                    tabIndex={0}
                    aria-selected={isActive}
                    data-glass={isActive ? 'capsule' : undefined}
                    data-testid={tabTestId}
                    data-active={isActive ? 'true' : 'false'}
                    data-tab-kind={tab.kind}
                    onMouseDown={(e) => {
                      if (!e.target?.closest?.('button')) {
                        e.preventDefault();
                      }
                    }}
                    onClick={(e) => {
                      if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                      if (!isActive) activateTopTab(tab);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!isActive) activateTopTab(tab);
                      }
                    }}
                    className={`af-topbar-tab-item af-press flex items-center h-[38px] py-[4px] rounded-[var(--radius-capsule-track)] select-none ${
                      isActive
                        ? `af-lg-capsule af-topbar-tab--active ${isSparklinkActiveTab ? '!overflow-visible' : ''}`
                        : 'af-topbar-tab cursor-pointer'
                    } ${isConciseMotion ? '' : 'af-topbar-tab-enter'}`}
                  >
                    <span
                      className={`af-topbar-tab-label text-[13px] leading-normal py-0.5 whitespace-nowrap tracking-tight truncate min-w-0 ${
                        isActive ? 'font-semibold text-[var(--text-primary)] font-title' : 'font-medium'
                      }`}
                    >
                      {displayTitle}
                    </span>

                    {/* 可平滑展开/收缩的附加控制与状态槽（grid 0fr <-> 1fr 弹性过渡，不卸载 DOM） */}
                    {hasExpandableExtras && (
                      <div
                        className="af-topbar-tab-extras-wrap"
                        data-expanded={showExtras ? 'true' : 'false'}
                        aria-hidden={!showExtras}
                      >
                        <div className="af-topbar-tab-extras flex items-center gap-1.5">
                          {isSparklinkTab && (
                            <div
                              className="relative shrink-0"
                              style={{ WebkitAppRegion: 'no-drag' }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                ref={isSparklinkActiveTab ? layoutTriggerRef : undefined}
                                type="button"
                                tabIndex={showExtras ? 0 : -1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isSparklinkActiveTab) {
                                    activateTopTab(tab);
                                    return;
                                  }
                                  if (!isLayoutDropdownOpen) {
                                    updateLayoutMenuPos();
                                  }
                                  setIsLayoutDropdownOpen((prev) => !prev);
                                }}
                                className={`af-press flex items-center gap-1 text-[11.5px] h-[26px] px-2 rounded-[var(--radius-capsule-item)] font-medium whitespace-nowrap border transition-[background-color,border-color,color,scale] cursor-pointer max-w-[116px] 2xl:max-w-[180px] ${
                                  isLayoutDropdownOpen && isSparklinkActiveTab
                                    ? 'border-[var(--accent-color)] text-[var(--accent-color)] bg-[var(--accent-soft)]'
                                    : overrideLayoutKey
                                    ? 'border-[var(--accent-color)]/60 text-[var(--accent-color)] bg-transparent'
                                    : 'border-[var(--border-hairline)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]'
                                }`}
                                title="点击切换键盘物理视觉配列 (60% / 64 / 68 / 75% / 87 / 98 / 104)"
                              >
                                <span className="truncate">{getLayoutDisplayName(ACTIVE_LAYOUT, currentLang !== 'zh-CN')}</span>
                                {overrideLayoutKey && (
                                  <span className="text-[10px] px-1 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-mono font-normal">
                                    {t('common.manual', '手动')}
                                  </span>
                                )}
                                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${isLayoutDropdownOpen && isSparklinkActiveTab ? 'rotate-180 text-[var(--accent-color)]' : 'opacity-70'}`} />
                              </button>

                              {isSparklinkActiveTab && (
                                <LiquidMenuPortal
                                  isOpen={isLayoutDropdownOpen}
                                  anchorRef={layoutTriggerRef}
                                  menuRef={layoutMenuRef}
                                  role="menu"
                                  menuClassName="af-lg-panel af-lg-popover af-squircle fixed z-[99999] flex flex-col bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-[var(--border-hairline)] rounded-[var(--radius-control)] shadow-xl p-1 min-w-[236px]"
                                  menuStyle={{
                                    top: `${layoutMenuPos.top}px`,
                                    left: `${layoutMenuPos.left}px`,
                                    '--squircle-radius': 'var(--radius-control, 12px)',
                                  }}
                                >
                                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] flex items-center justify-between border-b border-[var(--border-subtle)] mb-1">
                                    <span>{t('app.switchPhysicalLayout', '切换物理键盘配列')}</span>
                                    {overrideLayoutKey && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleResetToStandardLayout();
                                          setIsLayoutDropdownOpen(false);
                                        }}
                                        className="text-[10px] text-[var(--accent-color)] hover:underline font-normal cursor-pointer"
                                        title="恢复当前键盘在入库档案中的默认标准配列"
                                      >
                                        {t('app.resetStandardLayout', '恢复入库标准')}
                                      </button>
                                    )}
                                  </div>
                                  {SUPPORTED_KEYBOARD_LAYOUTS.map((item) => {
                                    const standardLayout = resolveLayoutForProfile(deviceProfile);
                                    const isStandard = getKeyCountForLayout(standardLayout) === item.keyCount;
                                    const isCurrent =
                                      overrideLayoutKey === item.id ||
                                      overrideLayoutKey === item.key ||
                                      (!overrideLayoutKey && isStandard);
                                    return (
                                      <button
                                        key={item.id || item.key}
                                        type="button"
                                        onClick={() => {
                                          handleSelectLayoutOverride(item.id || item.key);
                                          setIsLayoutDropdownOpen(false);
                                        }}
                                        className={`px-2.5 py-1.5 rounded-[var(--radius-in-control-4,8px)] text-left text-[12.5px] flex items-center justify-between gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                                          isCurrent
                                            ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                                        }`}
                                      >
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="font-medium truncate">{currentLang !== 'zh-CN' ? item.nameEn || item.name : item.name}</span>
                                          {isStandard && (
                                            <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--text-muted)] font-normal shrink-0">
                                              {t('app.standardProfilePreset', '入库标准')}
                                            </span>
                                          )}
                                        </div>
                                        {isCurrent && <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />}
                                      </button>
                                    );
                                  })}
                                </LiquidMenuPortal>
                              )}
                            </div>
                          )}

                          {isExtTab && tabExtSummary && (
                            <>
                              {tabExtSummary.layoutLabel && (
                                <span className="hidden 2xl:inline-flex text-[11px] px-2 py-0.5 rounded-[var(--radius-pill)] font-medium whitespace-nowrap border border-[var(--border-hairline)] text-[var(--text-secondary)] shrink-0">
                                  {tabExtSummary.layoutLabel}
                                </span>
                              )}
                              {tabExtSummary.connectionMode && (
                                <span className="text-[11px] px-2 py-0.5 rounded-[var(--radius-pill)] font-medium whitespace-nowrap bg-[var(--accent-soft)] text-[var(--accent-color)] shrink-0">
                                  {String(tabExtSummary.connectionMode).toLowerCase() === 'bluetooth' || String(tabExtSummary.connectionMode).toLowerCase() === 'bt'
                                    ? t('mouse.modeBt', '蓝牙')
                                    : String(tabExtSummary.connectionMode).toLowerCase() === '2.4g'
                                      ? '2.4G'
                                      : String(tabExtSummary.connectionMode).toLowerCase() === 'wireless'
                                        ? t('common.wireless', '无线')
                                        : t('common.wired', '有线')}
                                </span>
                              )}
                              {tabExtSummary.isMock && (
                                <span className="hidden 2xl:inline-flex text-[11px] px-2 py-0.5 rounded-[var(--radius-pill)] font-medium whitespace-nowrap bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                  {t('mchose.mockPreviewBadge', '模拟')}
                                </span>
                              )}
                              <uiKit.BatteryPill
                                hasBattery={Boolean(tabExtSummary.hasBattery)}
                                percent={tabExtSummary.batteryPercent}
                                charging={Boolean(tabExtSummary.charging)}
                                className="shrink-0"
                              />
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTopTab(tab.id);
                      }}
                      className="af-topbar-tab-close af-press inline-flex items-center justify-center rounded-[var(--radius-capsule-item)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-[background-color,color,width,height,margin] cursor-pointer shrink-0"
                      title={t('common.close', '关闭标签')}
                      aria-label={t('common.close', '关闭标签')}
                    >
                      <X className="w-3 h-3" strokeWidth={2} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
          );
        })()}

        {/* 右：独立更新提示胶囊 + 胶囊 2（交流群/连接状态）+ 自动切换板载 + 胶囊 3（外观/主题/设置）+ 3 个圆形窗口按钮 */}
        <div
          className="flex items-center gap-2 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' }}
        >
          {/* 独立主页更新提示按钮：悬浮显示简写更新日志并支持直接一键更新，点击本体跳转至更新页 */}
          {autoUpdateEnabled && availableUpdate && availableUpdate.hasUpdate && (
            <FloatingTooltip
              open={showUpdateHoverCard || quickUpdateBusy}
              onOpenChange={(next) => {
                if (!quickUpdateBusy) setShowUpdateHoverCard(next);
              }}
              width={316}
              interactive
              hitSlop={4}
              className="!p-3.5"
              content={
                <div className="flex flex-col gap-2.5 select-none" data-testid="topbar-update-popover">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.8} />
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {availableUpdate.hasAppUpdate ? '发现新版驱动更新' : '发现外设适配库更新'}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md font-mono text-[10.5px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 shrink-0">
                      {availableUpdate.version}
                    </span>
                  </div>

                  {/* 简写更新日志 */}
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)]/80 border border-[var(--border-hairline)] space-y-1">
                    <div className="text-[10.5px] font-semibold text-[var(--text-tertiary)]">更新内容摘要</div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line line-clamp-4">
                      {availableUpdate.changelog || '包含连接稳定性优化与问题修复'}
                    </p>
                    {availableUpdate.hasAppUpdate && availableUpdate.hasLibUpdate && availableUpdate.libVersion && (
                      <div className="pt-1 mt-1 border-t border-[var(--border-hairline)]/70 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium">
                        + 同步含外设适配库 {availableUpdate.libVersion} 更新
                      </div>
                    )}
                  </div>

                  {/* 内联下载进度条 */}
                  {quickUpdateBusy && availableUpdate.hasAppUpdate && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-[var(--text-secondary)]">
                        <span>正在下载新版安装包...</span>
                        <span>{quickUpdateProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent-color)] transition-[width] duration-200"
                          style={{ width: `${quickUpdateProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* 操作栏：直接一键更新 + 前往更新页 */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="topbar-update-quick-action"
                      disabled={quickUpdateBusy}
                      onClick={handleQuickUpdateFromPopover}
                      className="af-press flex-1 h-7 px-3 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-[background-color,scale] cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <DownloadCloud className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {quickUpdateBusy
                          ? availableUpdate.hasAppUpdate
                            ? `下载中 ${quickUpdateProgress}%`
                            : '正在热更新...'
                          : availableUpdate.hasAppUpdate
                            ? '立即更新'
                            : '一键更新数据库'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="topbar-update-open-page"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowUpdateHoverCard(false);
                        openSettingsPage('updates');
                      }}
                      className="af-press h-7 px-2.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                    >
                      <span>详情</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              }
            >
              <button
                type="button"
                data-glass="capsule"
                data-testid="topbar-update-notice-btn"
                onClick={() => {
                  setShowUpdateHoverCard(false);
                  openSettingsPage('updates');
                }}
                className="af-lg-capsule af-press relative flex items-center gap-1.5 h-[38px] px-3.5 rounded-[var(--radius-pill)] text-[12.5px] font-semibold transition-[background-color,color,scale,border-color] cursor-pointer border border-[var(--accent-color)]/35 bg-[var(--accent-soft)] hover:brightness-105 text-[var(--accent-color)] shrink-0"
              >
                <DownloadCloud className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap tabular-nums">
                  {quickUpdateBusy && availableUpdate.hasAppUpdate
                    ? `下载中 ${quickUpdateProgress}%`
                    : t('app.updateAvailable')}
                </span>
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              </button>
            </FloatingTooltip>
          )}

          <div
            data-glass="capsule"
            className="af-lg-capsule flex items-center gap-1 h-[38px] p-[3px] rounded-[var(--radius-capsule-track)]"
          >
            {/* 加入交流群 (1131310645) */}
            <button
              type="button"
              data-testid="community-group-pill"
              onClick={handleJoinQQGroup}
              className="af-community-pill af-press h-[30px] px-3 rounded-[var(--radius-capsule-item)] text-[12.5px] font-medium bg-transparent hover:bg-[var(--accent-soft)] text-[var(--text-primary)] transition-[background-color,color,scale] cursor-pointer group"
              title={t('app.groupCopyTitle')}
            >
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <Users className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
                <span className="af-topbar-collapse-label whitespace-nowrap">{t('app.communityGroup')}</span>
              </span>
              <span className="af-community-pill-code-wrap">
                <span className="af-community-pill-code text-[11.5px] font-mono font-semibold tabular-nums text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
                  1131310645
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddDeviceModal(true)}
              className="af-press flex items-center gap-1.5 h-[30px] px-3 rounded-[var(--radius-capsule-item)] text-[12.5px] font-medium hover:bg-[var(--accent-soft)] transition-[background-color,color,scale] cursor-pointer"
              style={{ background: isConnected ? 'var(--accent-soft)' : 'transparent', color: 'var(--text-primary)' }}
              title={t('app.switchDeviceTitle')}
            >
              <Cable className="w-4 h-4" style={{ color: isConnected ? 'var(--success-color)' : 'var(--text-disabled)' }} />
              <span className="af-topbar-collapse-label font-mono tabular-nums whitespace-nowrap">{isConnected ? t('app.pluggedInRate') : t('app.connectDevice')}</span>
            </button>
          </div>

          {/* 顶栏动态功能插件坞：仅根据已安装且启用的 global.tool 功能插件动态生长 */}
          {globalToolSlots.some(
            (s) =>
              (s.slotId === 'auto-switch-topbar' && isAutoSwitchPluginEnabled) ||
              (s.slotId === 'rgb-sync-studio' && isRgbSyncPluginEnabled)
          ) && (
            <div data-testid="topbar-plugin-dock" className="flex items-center gap-1.5">
              {globalToolSlots.map((slot) => {
                if (slot.slotId === 'auto-switch-topbar' && isAutoSwitchPluginEnabled) {
                  return (
                    <FloatingTooltip
                      key={slot.slotId}
                      width={248}
                      hitSlop={0}
                      content={
                        <div className="space-y-1 text-xs leading-relaxed">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">{t('autoSwitch.shortTitle')}</span>
                            <span className={`font-mono text-[10.5px] font-semibold ${autoSwitchConfig.enabled ? 'text-emerald-500' : 'text-[var(--text-muted)]'}`}>
                              {autoSwitchConfig.enabled ? t('autoSwitch.enabledStatus') : t('autoSwitch.disabledStatus')}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {!autoSwitchConfig.enabled
                              ? t('autoSwitch.tooltipOff')
                              : autoSwitchActiveMatch?.rule
                              ? t('autoSwitch.tooltipRuleActive', {
                                  app: autoSwitchActiveMatch.rule.name,
                                  slot: getSlotDisplayName(autoSwitchActiveMatch.targetSlot || activeBoardSlot),
                                })
                              : autoSwitchActiveMatch?.isFallback
                              ? t('autoSwitch.tooltipDesktopActive', {
                                  slot: getSlotDisplayName(autoSwitchActiveMatch.targetSlot || activeBoardSlot),
                                })
                              : t('autoSwitch.tooltipReady', { count: autoSwitchConfig.rules.length })}
                          </p>
                        </div>
                      }
                    >
                      <div
                        data-glass="capsule"
                        data-testid="topbar-auto-switch-capsule"
                        className={`af-lg-capsule af-plugin-dock-item flex items-center gap-1 h-[38px] p-[3px] rounded-[var(--radius-capsule-track)] ${
                          autoSwitchConfig.enabled ? 'af-lg-active-flow' : ''
                        }`}
                      >
                        <button
                          type="button"
                          data-testid="topbar-auto-switch-toggle"
                          onClick={handleToggleAutoSwitchQuick}
                          aria-pressed={autoSwitchConfig.enabled}
                          className={`af-press h-[30px] px-2.5 rounded-[var(--radius-capsule-item)] inline-flex items-center gap-1.5 text-[12px] font-mono font-semibold transition-[background-color,color,scale] cursor-pointer ${
                            autoSwitchConfig.enabled
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              autoSwitchConfig.enabled ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/55'
                            }`}
                          />
                          <span className="af-topbar-collapse-label">{autoSwitchConfig.enabled ? t('autoSwitch.on') : t('autoSwitch.off')}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="topbar-auto-switch-manage"
                          aria-pressed={showAutoSwitchModal}
                          onClick={() => {
                            if (showAutoSwitchModal) {
                              returnToPreviousTab('autoswitch');
                            } else {
                              openAutoSwitchPage();
                            }
                          }}
                          aria-label={t('autoSwitch.manageTitle')}
                          className={`icon-button af-press rounded-[var(--radius-capsule-item)] ${
                            showAutoSwitchModal ? 'bg-[var(--accent-soft)]' : ''
                          }`}
                          style={{ width: 30, height: 30, borderRadius: 'var(--radius-capsule-item)', color: showAutoSwitchModal ? 'var(--accent-color)' : 'var(--text-primary)' }}
                        >
                          <AppWindow className="w-4 h-4" strokeWidth={1.8} />
                        </button>
                      </div>
                    </FloatingTooltip>
                  );
                }

                if (slot.slotId === 'rgb-sync-studio' && isRgbSyncPluginEnabled) {
                  return (
                    <div
                      key={slot.slotId}
                      data-glass="capsule"
                      data-testid="topbar-rgb-sync-capsule"
                      className={`af-lg-capsule af-plugin-dock-item flex items-center gap-1 h-[38px] p-[3px] rounded-[var(--radius-capsule-track)] ${
                        rgbSyncRunning ? 'af-lg-active-flow' : ''
                      }`}
                    >
                      <button
                        type="button"
                        data-testid="topbar-rgb-sync-toggle"
                        onClick={() => rgbSyncEngine.toggle()}
                        aria-pressed={rgbSyncRunning}
                        className={`af-press h-[30px] px-2.5 rounded-[var(--radius-capsule-item)] inline-flex items-center gap-1.5 text-[12px] font-mono font-semibold transition-[background-color,color,scale] cursor-pointer ${
                          rgbSyncRunning
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                        title={
                          rgbSyncRunning
                            ? t('rgbSync.stopQuick', '点击停止神光同步并恢复板载灯效')
                            : t('rgbSync.startQuick', '点击一键开启多品牌神光同步')
                        }
                      >
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            rgbSyncRunning ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/55'
                          }`}
                        />
                        <span className="af-topbar-collapse-label">{rgbSyncRunning ? t('rgbSync.statusActive', '同步中') : t('rgbSync.statusShort', 'RGB')}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="topbar-rgb-sync-btn"
                        aria-pressed={showRgbSyncHub}
                        onClick={() => {
                          if (showRgbSyncHub) {
                            returnToPreviousTab('rgb-sync');
                          } else {
                            openRgbSyncPage();
                          }
                        }}
                        aria-label={t('rgbSync.openHub', '多品牌神光同步中心')}
                        className={`icon-button af-press relative rounded-[var(--radius-capsule-item)] ${
                          showRgbSyncHub ? 'bg-[var(--accent-soft)]' : ''
                        }`}
                        style={{ width: 30, height: 30, borderRadius: 'var(--radius-capsule-item)', color: showRgbSyncHub ? 'var(--accent-color)' : 'var(--text-primary)' }}
                        title={
                          rgbSyncRunning
                            ? t('rgbSync.runningTooltip', '神光同步运行中 · 点击打开工作台')
                            : t('rgbSync.openHub', '多品牌神光同步中心')
                        }
                      >
                        <Sparkles className="w-[16px] h-[16px]" strokeWidth={1.75} />
                        {rgbSyncRunning && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-2 ring-[var(--surface-card)]"
                          />
                        )}
                      </button>
                    </div>
                  );
                }
                return null;
              })}
            </div>
          )}

          <div
            data-glass="capsule"
            data-testid="topbar-utility-capsule"
            className="af-lg-capsule flex items-center gap-1 h-[38px] p-[3px] rounded-[var(--radius-capsule-track)]"
          >
            <button
              type="button"
              data-testid="topbar-appearance-btn"
              aria-pressed={showAppearanceHub}
              onClick={() => {
                if (showAppearanceHub) {
                  returnToPreviousTab('appearance');
                } else {
                  openAppearancePage('appearance');
                }
              }}
              className={`icon-button af-press rounded-[var(--radius-capsule-item)] ${
                showAppearanceHub ? 'bg-[var(--accent-soft)]' : ''
              }`}
              style={{ width: 30, height: 30, borderRadius: 'var(--radius-capsule-item)', color: showAppearanceHub ? 'var(--accent-color)' : 'var(--text-primary)' }}
              title={t('appearance.openHub', '外观与壁纸中心')}
            >
              <Shirt className="w-[17px] h-[17px]" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              data-testid="theme-mode-toggle"
              onClick={toggleTheme}
              className="icon-button af-press rounded-[var(--radius-capsule-item)]"
              style={{ width: 30, height: 30, borderRadius: 'var(--radius-capsule-item)', color: 'var(--text-primary)' }}
              title={t('app.themeToggle')}
            >
              {resolvedColorMode === 'dark' ? <Moon className="w-[17px] h-[17px]" strokeWidth={1.75} /> : <Sun className="w-[17px] h-[17px]" strokeWidth={1.75} />}
            </button>

            <button
              type="button"
              data-testid="topbar-settings-btn"
              aria-pressed={showGlobalSettings && globalSettingsSection !== 'extensions'}
              onClick={() => {
                if (showGlobalSettings && globalSettingsSection !== 'extensions') {
                  returnToPreviousTab('settings');
                } else {
                  openSettingsPage(lastNonExtSettingsSectionRef.current || 'general');
                }
              }}
              className={`icon-button af-press rounded-[var(--radius-capsule-item)] ${
                showGlobalSettings ? 'bg-[var(--accent-soft)]' : ''
              }`}
              style={{ width: 30, height: 30, borderRadius: 'var(--radius-capsule-item)', color: showGlobalSettings ? 'var(--accent-color)' : 'var(--text-primary)' }}
              title={t('app.globalSettingsTooltip')}
            >
              <Settings2 className="w-[17px] h-[17px]" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 ml-1">
            <button
              type="button"
              onClick={handleMinimize}
              data-glass="capsule"
              className={isLg3 ? 'lg3-glass-icon-btn' : 'af-win-ctrl-btn af-lg-capsule af-press'}
              title={t('app.minimize', '最小化')}
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button 
              type="button"
              onClick={handleMaximize}
              data-glass="capsule"
              className={isLg3 ? 'lg3-glass-icon-btn' : 'af-win-ctrl-btn af-lg-capsule af-press'}
              title={isWindowMaximized ? t('app.unmaximize') : t('app.maximize')}
            >
              {isWindowMaximized ? (
                <Copy className="w-3 h-3 rotate-90" strokeWidth={1.75} />
              ) : (
                <Square className="w-3 h-3" strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              onClick={handleClose}
              data-glass="capsule"
              className={isLg3 ? 'lg3-glass-icon-btn hover:!bg-rose-500/80 hover:!text-white' : 'af-win-ctrl-btn af-win-ctrl-close af-lg-capsule af-press'}
              title={t('app.close')}
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* 视图分发：独立全页外观/设置/自动切板载工作区 vs 主页 (DeviceHomeView) vs 扩展工作区 vs 设备详情驱动 */}
      <ErrorBoundary
        resetKey={[
          showAppearanceHub ? 'appearance' : '',
          showRgbSyncHub ? 'rgb-sync' : '',
          showAutoSwitchModal ? 'autoswitch' : '',
          showGlobalSettings ? `settings:${globalSettingsSection}` : '',
          currentView,
          activeExtensionSession?.extensionId || '',
          activeExtensionSession?.deviceKey || '',
          currentDeviceScopeKey || '',
        ].join('|')}
        onError={(err) => {
          const isChunk = isChunkLoadError(err);
          addToast({
            message: isChunk
              ? '检测到扩展分包资源已更新或加载失败，请点击重新载入恢复'
              : `视图渲染异常：${err?.message || '未知错误'}`,
            type: 'error',
          });
        }}
        onReset={() => window.location.reload()}
        onBackHome={goHomeView}
      >
      {showAppearanceHub ? (
        <AppearanceHubModal
          presentation="page"
          open={true}
          onClose={() => returnToPreviousTab('appearance')}
          initialTab={appearanceInitialTab}
          deviceName={effectiveIsConnected ? chipDeviceName : 'AE64-MAX'}
        />
      ) : showRgbSyncHub && isRgbSyncPluginEnabled ? (
        <React.Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">
              正在加载神光同步工作台...
            </div>
          }
        >
          <RgbSyncWorkspace
            presentation="page"
            open={true}
            onClose={() => returnToPreviousTab('rgb-sync')}
            isTrayBatteryPluginEnabled={isTrayBatteryPluginEnabled}
            onEnableTrayBatteryPlugin={handleEnableTrayBatteryPlugin}
            isOpenRgbPluginEnabled={isOpenRgbPluginEnabled}
            onEnableOpenRgbPlugin={handleEnableOpenRgbPlugin}
            isGifLightingPluginEnabled={isGifLightingPluginEnabled}
            onOpenDeviceGifEditor={handleOpenDeviceGifEditor}
            isGameLinkagePluginEnabled={isGameLinkagePluginEnabled}
            onEnableGameLinkagePlugin={handleEnableGameLinkagePlugin}
            isRazerChromaPluginEnabled={isRazerChromaPluginEnabled}
            onEnableRazerChromaPlugin={handleEnableRazerChromaPlugin}
            isRgbNetworkPluginEnabled={isRgbNetworkPluginEnabled}
            onEnableRgbNetworkPlugin={handleEnableRgbNetworkPlugin}
            onOpenMcpSettings={handleOpenMcpSettings}
          />
        </React.Suspense>
      ) : showAutoSwitchModal ? (
        <AutoSwitchModal
          presentation="page"
          open={true}
          onClose={() => returnToPreviousTab('autoswitch')}
          config={autoSwitchConfig}
          onConfigChange={setAutoSwitchConfig}
          deviceKey={currentDeviceScopeKey}
          deviceName={chipDeviceName}
          availableDevices={availableAutoSwitchDevices}
          activeBoardSlot={activeBoardSlot}
          slotAliases={boardSlotAliases}
          activeMatchInfo={autoSwitchActiveMatch}
        />
      ) : showGlobalSettings ? (
        <GlobalSettingsModal
          presentation="page"
          isOpen={true}
          onClose={() => returnToPreviousTab(globalSettingsSection === 'extensions' ? 'extensions' : 'settings')}
          onUpdateStatusChange={() => scanUpdateStatus(true)}
          initialSection={globalSettingsSection}
          isConnected={isConnected}
          hardwareInfo={hardwareInfo}
          onOpenDevLab={() => {
            setShowGlobalSettings(false);
            setShowDevLabModal(true);
          }}
          onOpenAppearanceHub={() => openAppearancePage('appearance')}
          isRgbSyncPluginEnabled={isRgbSyncPluginEnabled}
          onOpenRgbSyncAi={isRgbSyncPluginEnabled ? handleOpenRgbSyncAi : null}
          autoSwitchConfig={autoSwitchConfig}
          onAutoSwitchNotifyChange={handleAutoSwitchNotifyChange}
          onOpenAutoSwitch={openAutoSwitchPage}
          isTrayBatteryPluginEnabled={isTrayBatteryPluginEnabled}
          onEnableTrayBatteryPlugin={handleEnableTrayBatteryPlugin}
          notificationSettings={notificationPrefs}
          onNotificationSettingsChange={setNotificationPrefs}
          initialExtensionSubView={extensionSubView}
          extensionInstalledState={extensionInstalledMap}
          registryExtensions={registryExtensions}
          emptyShellMode={emptyShellMode}
          safeMode={isSafeMode}
          onToggleEmptyShellMode={handleToggleEmptyShellMode}
          onToggleExtension={handleToggleExtension}
          onInstallExtension={handleInstallExtension}
          onUninstallExtension={handleUninstallExtension}
          onImportLocalManifest={handleImportLocalManifest}
          onImportLocalArchive={handleImportLocalArchive}
          onRefreshRegistries={handleRefreshRegistries}
          extensionCustomSources={extensionCustomSources}
          onAddCustomSource={handleAddCustomSource}
          onUpdateCustomSource={handleUpdateCustomSource}
          onRemoveCustomSource={handleRemoveCustomSource}
          onTestCustomSource={handleTestCustomSource}
          onExtensionsChanged={() => setExtensionRevision((r) => r + 1)}
          autoOpenLocalImport={autoOpenLocalImport}
          onAutoOpenLocalImportHandled={() => setAutoOpenLocalImport(false)}
        />
      ) : currentView === 'home' ? (
        <div className="flex-1 min-h-0 flex flex-col">
        <DeviceHomeView
          isConnected={effectiveIsConnected}
          devices={homeDisplayDevices}
          activeDevice={device}
          hardwareInfo={hardwareInfo}
          deviceName={chipDeviceName}
          deviceLabel={deviceProfile?.connectionLabel || 'USB 极速有线磁轴'}
          maxRate={deviceProfile?.maxPollingRate || 8000}
          activeLayout={ACTIVE_LAYOUT}
          activeLayoutKey={overrideLayoutKey || deviceProfile?.layoutKey || null}
          isScanning={isScanningDevices}
          onRefreshDevices={async () => {
            try {
              await keyboardService.requestPermission(true);
            } catch (e) {}
            await refreshAuthorizedDevices(false);
          }}
          onConnectDevice={async () => {
            setShowAddDeviceModal(true);
            try {
              await refreshAuthorizedDevices(false);
            } catch (e) {}
          }}
          onConnectSpecific={async (dev, originRect, meta) => {
            if (dev?.extensionId && dev.extensionId !== 'sparklink-keyboard') {
              if (openExtensionWorkspace(dev, originRect, meta)) return;
            }
            const matched = findMatchedEcosystemProduct(dev.vendorId, dev.productId, dev.productName || dev.displayName);
            if (matched) {
              const baseProfile = DEVICE_PROFILES[matched.profileId] || DEVICE_PROFILES.GENERIC_KEYBOARD;
              setDeviceProfile({
                ...baseProfile,
                id: matched.id,
                name: matched.name,
                model: matched.model,
                layoutName: matched.layoutName || baseProfile.layoutName,
                maxPollingRate: matched.maxPollingRate || baseProfile.maxPollingRate,
                vendorId: dev.vendorId,
                productId: dev.productId,
              });
            }
            try {
              if (typeof keyboardService._clearAllSdkQueues === 'function') {
                keyboardService._clearAllSdkQueues();
              }
              // 优先尝试直接连接已识别的设备，避免不必要的系统授权弹窗
              let ok = await keyboardService.autoConnect(dev.hidDevice || dev);
              if (!ok && typeof keyboardService.requestPermission === 'function') {
                ok = await keyboardService.requestPermission(true);
              }
            } catch (err) {
              console.warn('onConnectSpecific fallback to autoConnect:', err);
              await keyboardService.autoConnect(dev.hidDevice || dev).catch(() => {});
            }
            await refreshAuthorizedDevices(false);
            handleEnterDeviceView(dev, originRect, meta);
          }}
          onEnterDevice={handleEnterDeviceView}
          onOpenGlobalSettings={(sec) => openSettingsPage(sec || 'general')}
          onOpenExtensions={openExtensionsCenter}
          enabledExtensionCount={enabledDeviceExtensionCount}
          emptyShellMode={emptyShellMode}
          onToggleEmptyShellMode={handleToggleEmptyShellMode}
          onImportLocalArchive={handleImportLocalArchive}
          demoMockEnabled={demoMockHubEnabled}
          onToggleDemoMock={() => setDemoMockHubEnabled((prev) => !prev)}
          recommendedExtensions={recommendedExtensions}
          onInstallRecommended={async (rec) => {
            const ext = rec?.extension || rec;
            if (!ext?.id) return;
            await handleInstallExtension(ext);
          }}
          onDismissRecommendation={(idOrRec) => {
            const id = typeof idOrRec === 'string' ? idOrRec : idOrRec?.extensionId || idOrRec?.extension?.id || idOrRec?.id;
            if (id) {
              setDismissedRecommendations((prev) => new Set([...prev, id]));
              return;
            }
            const allIds = recommendedExtensions
              .map((r) => r?.extensionId || r?.extension?.id || r?.id)
              .filter(Boolean);
            if (allIds.length > 0) {
              setDismissedRecommendations((prev) => new Set([...prev, ...allIds]));
            }
          }}
        />
        </div>
      ) : currentView === 'extension' && (activeExtensionSession?.module?.WorkspaceComponent || isCapabilityOnlyDeviceModule(activeExtensionSession?.module)) ? (
        <div
          key={activeExtensionSession.deviceSummary?.deviceKey || activeExtensionSession.extensionId}
          className="flex-1 min-h-0 flex flex-col relative z-10 overflow-hidden"
        >
          {(() => {
            const ExtWorkspace = activeExtensionSession.module.WorkspaceComponent || CapabilityBridgeWorkspace;
            const summary = activeExtensionSession.deviceSummary;
            const sharedHostDeps = {
              toast: addToast,
              notify: (payload) => addToast({ message: payload?.body || payload?.title || '通知', type: 'info' }),
              theme: {
                getState: () => ({
                  mode: resolvedColorMode,
                  colorMode,
                  material: resolvedStylePreset,
                }),
              },
              i18n: {
                getLocale: () => currentLang,
                t,
              },
              capabilityBus,
              navigation: {
                goHome: goHomeView,
                openExtensionManager: () => openExtensionsCenter('installed'),
                openExtensionStore: () => openExtensionsCenter('store'),
              },
            };
            const extHost = createHostServices(
              activeExtensionSession.extensionId,
              activeExtensionSession.module.manifest,
              sharedHostDeps
            );
            extHost.openAutoSwitchModal = openAutoSwitchPage;
            extHost.openRgbSyncWorkspace = isRgbSyncPluginEnabled ? openRgbSyncPage : null;

            const slotHostCache = new Map();
            const attachSlotHosts = (slotList) =>
              (Array.isArray(slotList) ? slotList : []).map((slotItem) => {
                if (!slotItem || !slotItem.extensionId) return slotItem;
                let sHost = slotHostCache.get(slotItem.extensionId);
                if (!sHost) {
                  const slotMod = moduleRegistry.get(slotItem.extensionId);
                  sHost = createHostServices(
                    slotItem.extensionId,
                    slotMod?.manifest || { id: slotItem.extensionId, permissions: [] },
                    sharedHostDeps
                  );
                  sHost.openAutoSwitchModal = openAutoSwitchPage;
                  slotHostCache.set(slotItem.extensionId, sHost);
                }
                return { ...slotItem, host: sHost };
              });

            const contributedTopbar = attachSlotHosts(
              moduleRegistry.getContributedSlots('device.topbar.badge', summary, capabilityBus)
            );
            const contributedTabs = attachSlotHosts(
              moduleRegistry.getContributedSlots('device.tab', summary, capabilityBus)
            );
            const contributedOverlays = attachSlotHosts(
              moduleRegistry.getContributedSlots('device.stage.overlay', summary, capabilityBus)
            );
            const contributedSubTabs = attachSlotHosts(
              moduleRegistry.getContributedSlots('device.lighting.subtab', summary, capabilityBus)
            );
            return (
              <uiKit.HostWorkspaceChromeProvider integratedTopbar={true}>
                <ExtWorkspace
                  session={{
                    deviceSummary: summary,
                    hidDevice: summary.hidDevice || null,
                    nativeHidDevice:
                      summary.nativeHidDevice ||
                      (summary.rawDevice?.transport === 'native-hid' ? summary.rawDevice : null),
                    isMock: Boolean(summary.isMock),
                    protocolFamily: summary.protocolFamily,
                    vendorId: summary.vendorId,
                    productId: summary.productId,
                    displayName: summary.displayName,
                    productName: summary.productName,
                    hasBattery: summary.hasBattery,
                    firmwareVersion: summary.firmwareVersion,
                    companions: activeExtensionSession.companions || [],
                  }}
                  deviceSummary={summary}
                  companions={activeExtensionSession.companions || []}
                  host={extHost}
                  uiKit={uiKit}
                  featureSlots={{
                    topbarBadges: contributedTopbar,
                    tabs: contributedTabs,
                    stageOverlays: contributedOverlays,
                    subTabs: contributedSubTabs,
                  }}
                  onBackHome={() => setCurrentView('home')}
                />
              </uiKit.HostWorkspaceChromeProvider>
            );
          })()}
        </div>
      ) : (
        /* 主体左右布局 (设备驱动详情视图) */
        <div
          ref={deviceViewRef}
          className="app-body relative z-10"
        >
        
        {/* 左侧导航栏 (LG3: 24px 悬浮同心侧栏 lg3-sidebar + 底部 10px 内缩 14px 同心状态卡) */}
        <aside
          ref={sidebarRef}
          data-glass="panel"
          className="sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer"
        >
          {/* 设备状态卡（与侧栏 22px - 12px = 10px 严格同心） */}
          <div
            data-glass="subcard"
            className="device-card af-lg-subcard !h-auto !justify-start !overflow-visible z-30 p-3 rounded-[var(--radius-in-panel-12)] relative mb-3 theme-component-layer"
            style={{ borderRadius: 'var(--radius-in-panel-12, 10px)' }}
          >
            {/* 第一行：设备型号 + 硬件参数芯片图标 (优先从键盘芯片读取真实信息) */}
            <div className="flex items-center justify-between w-full mb-1">
              <span className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)] truncate font-title" title={chipDeviceName}>
                {chipDeviceName}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHwInfoModal(true);
                }}
                title={t('app.chipInfoTitle')}
                className={
                  isLg3
                    ? 'lg3-glass-icon-btn !w-6 !h-6 !min-w-6 !min-h-6 text-[var(--accent-color)]'
                    : 'af-press p-1 rounded-[var(--radius-control)] hover:bg-[var(--accent-soft)] text-[var(--accent-color)] transition-colors cursor-pointer'
                }
              >
                <Cpu className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 第二行：连接状态与当前回报率 */}
            <div className="flex items-center justify-between w-full text-xs text-[var(--text-disabled)] mb-2">
              {isLg3 ? (
                <LuminousMicroBadge tone={effectiveIsConnected ? 'emerald' : 'amber'}>
                  {effectiveIsConnected ? t('common.connected') : t('common.disconnected')}
                </LuminousMicroBadge>
              ) : (
                <span className="flex items-center space-x-1.5">
                  <span className={`w-2 h-2 rounded-full ${effectiveIsConnected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span className={effectiveIsConnected ? 'text-emerald-500 font-semibold' : 'text-[var(--text-disabled)]'}>
                    {effectiveIsConnected ? t('common.connected') : t('common.disconnected')}
                  </span>
                </span>
              )}
              <span className="font-mono tabular-nums text-xs px-2 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-semibold text-[var(--text-secondary)]">
                {t('app.rateHz', { rate: pollingRate })}
              </span>
            </div>

            {/* 第三行：出厂 SN 码展示 (支持一键复制完整出厂SN码) */}
            <div 
              onClick={(e) => {
                e.stopPropagation();
                if (!rawSn) return;
                navigator.clipboard?.writeText?.(rawSn);
                setSnCopied(true);
                addToast({
                  message: t('app.snCopySuccess', { sn: rawSn }),
                  type: 'success',
                });
                setTimeout(() => setSnCopied(false), 2000);
              }}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs font-mono cursor-pointer transition-colors mb-2.5 group/sn"
              title={rawSn ? t('app.snCopyTitle', { sn: rawSn }) : t('app.snNotRead')}
            >
              <span className="truncate text-[var(--text-primary)] font-semibold">
                {t('app.snPrefix')}: {shortSn}
              </span>
              <span className="shrink-0 text-[var(--text-disabled)] group-hover/sn:text-[var(--accent-color)] transition-colors ml-1">
                {snCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </span>
            </div>

            {/* 第四行：切换设备下拉菜单 */}
            <div ref={deviceSwitchTriggerRef} className="relative w-full pt-1.5 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-1.5 text-xs">
                <span className="shrink-0 text-[var(--text-secondary)] text-xs font-medium">{t('app.switchDevice')}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!showDeviceDropdown) {
                      const rect = deviceSwitchTriggerRef.current?.getBoundingClientRect?.();
                      if (rect && typeof window !== 'undefined') {
                        const width = Math.max(184, Math.round(rect.width));
                        setDeviceSwitchPos({
                          top: Math.round(rect.bottom + 6),
                          left: Math.round(Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))),
                          width,
                        });
                      }
                    }
                    setShowDeviceDropdown((prev) => !prev);
                  }}
                  className="af-press flex-1 flex items-center justify-between px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold transition-colors cursor-pointer min-w-0"
                >
                  <span className="truncate font-title">
                    {chipDeviceName}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 shrink-0 ml-1 transition-transform ${showDeviceDropdown ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          <div ref={sidebarScrollRef} className="sidebar-scroll">
          <span
            ref={sidebarPillRef}
            data-indicator={sidebarIndicator}
            style={{
              ...sidebarPillStyle,
              borderRadius: 'var(--comp-sidebar-radius, var(--radius-control, 10px))',
            }}
            aria-hidden="true"
            className="af-liquid-pill"
          />
          {/* 配置导航组（对应官方 .menu-list / .menu-child） */}
          <div className="nav-group">
            <div className="nav-group-title">{t('app.configGroup')}</div>
            <div className="nav-list">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-tab={tab.id}
                  data-active={active ? 'true' : 'false'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                    handleTabChange(tab.id);
                  }}
                  className={`nav-item af-sidebar-item af-press sidebar-slide ${active ? 'active' : ''}`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="af-sidebar-leftbar hidden absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--accent-color)]"
                    />
                  )}
                  <span className="nav-icon"><Icon className="w-[18px] h-[18px]" strokeWidth={1.75} /></span>
                  <span className="nav-text">{tab.label}</span>
                </button>
              );
            })}
            </div>
          </div>

          {/* 方案管理集合按钮 (悬浮弹出悬浮窗快捷切换，点击进入配置管理中心) */}
          <div className="nav-group">
            <div className="flex items-center justify-between pr-1">
              <div className="nav-group-title">{t('app.profileManagement')}</div>
              <span className="text-xs font-mono pb-2 text-[var(--text-tertiary)]">{t('app.profileSlots')}</span>
            </div>
            <div className="nav-list relative">
              <div 
                ref={profileBtnRef}
                onMouseEnter={handleProfileMouseEnter}
                onMouseLeave={handleProfileMouseLeave}
                className="w-full"
              >
                <button
                  type="button"
                  data-tab="profiles"
                  data-active={activeTab === 'profiles' ? 'true' : 'false'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                    handleTabChange('profiles');
                  }}
                  className={`nav-item af-sidebar-item af-press sidebar-slide w-full flex items-center justify-between cursor-pointer ${
                    activeTab === 'profiles' ? 'active' : ''
                  }`}
                  title="点击进入键盘方案配置管理中心，悬浮快捷切换"
                >
                  {activeTab === 'profiles' && (
                    <span
                      aria-hidden="true"
                      className="af-sidebar-leftbar hidden absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--accent-color)]"
                    />
                  )}
                  <div className="flex items-center space-x-2 min-w-0 flex-1">
                    <span className="nav-icon"><Keyboard className="w-[18px] h-[18px]" strokeWidth={1.75} /></span>
                    <span className="nav-text truncate font-semibold" title={getSlotDisplayName(activeBoardSlot)}>
                      {getSlotDisplayName(activeBoardSlot)}
                    </span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-mono font-semibold shrink-0 border border-[var(--accent-color)]/20">
                    {activeBoardSlot.replace('Config', '#')}
                  </span>
                </button>
              </div>
            </div>
          </div>
          </div>

          {/* 侧栏底部 (LG3: 极简去框底栏，直接贴合统一光学侧栏，仅 0.5px HairlineDivider + 光学编组操作胶囊) */}
          {isLg3 ? (
            <div className="sidebar-footer pt-2 space-y-2.5" data-testid="sidebar-lg3-footer">
              <HairlineDivider inset={false} />
              <GlassEffectContainer spacing={6} className="w-full">
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowCalibrateModal(true)}
                  className="flex-1 min-w-0 !px-2.5 !text-[11.5px]"
                  title={t('app.fullKeyCalibBtn')}
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span className="truncate">{t('app.fullKeyCalibBtn')}</span>
                </GlassButton>
                <GlassButton
                  variant="icon"
                  size="sm"
                  onClick={() => openSettingsPage('about')}
                  title={t('settings.aboutTitle')}
                  aria-label={t('nav.about')}
                >
                  <Info className="w-3.5 h-3.5" />
                </GlassButton>
              </GlassEffectContainer>
            </div>
          ) : (
            <div className="sidebar-footer flex flex-col gap-2">
              <button className="ghost-button af-press !h-10 text-xs" onClick={() => setShowCalibrateModal(true)}>
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="truncate">{t('app.fullKeyCalibBtn')}</span>
              </button>
              <button 
                className="ghost-button af-press !h-10 text-xs" 
                onClick={() => openSettingsPage('about')}
                title={t('settings.aboutTitle')}
              >
                <Info className="w-3.5 h-3.5" />
                <span className="truncate">{t('nav.about')}</span>
              </button>
            </div>
          )}

          {/* 切换设备浮层面板（经由 LiquidMenuPortal 渲染至 document.body 顶层，彻底脱离 sidebar 嵌套 backdrop-filter 防发灰） */}
          <LiquidMenuPortal
            isOpen={showDeviceDropdown}
            anchorRef={deviceSwitchTriggerRef}
            menuRef={deviceSwitchMenuRef}
            role="listbox"
            menuClassName="af-lg-panel af-lg-popover af-squircle fixed z-[99999] rounded-[var(--radius-control)] bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-[var(--border-hairline)] shadow-xl p-1 text-xs"
            menuStyle={{
              top: `${deviceSwitchPos.top}px`,
              left: `${deviceSwitchPos.left}px`,
              width: `${deviceSwitchPos.width}px`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
              <div className="px-2 py-1 text-[10px] text-[var(--text-disabled)] border-b border-[var(--border-color)] font-mono flex items-center justify-between">
                <span>{t('app.detectedDevices')}</span>
                <span>{allSwitchableDevices.length} {t('app.devicesUnit')}</span>
              </div>
              <div className="max-h-36 overflow-y-auto py-1">
                {allSwitchableDevices.map((dev, idx) => {
                  const isCurrent = effectiveIsConnected && device && (dev === device || dev.id === device.id || (dev.vendorId === device.vendorId && dev.productId === device.productId));
                  const devName = resolveHardwareDeviceName({
                    hardwareInfo: isCurrent ? hardwareInfo : dev.hardwareInfo,
                    device: dev,
                    hidDevice: dev.hidDevice,
                    profile: dev.profile,
                    fallback: dev.displayName || chipDeviceName,
                  });
                  return (
                    <button
                      key={dev.id || idx}
                      type="button"
                      onClick={async () => {
                        setShowDeviceDropdown(false);
                        addToast({ message: `正在切换连接至：${devName}...`, type: 'info' });
                        const ok = await keyboardService.switchDevice(dev);
                        if (ok) {
                          addToast({ message: `已成功连接切换至 ${devName}！`, type: 'success' });
                        } else {
                          addToast({ message: '设备切换失败，请确认设备已插入。', type: 'warning' });
                        }
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded-[var(--radius-control)] flex items-center justify-between text-xs transition cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="truncate">{devName}</span>
                      {isCurrent && <span className="text-[10px] px-1 rounded bg-emerald-500/20 text-emerald-500 shrink-0 ml-1">{t('app.currentTag')}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="pt-1 border-t border-[var(--border-color)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeviceDropdown(false);
                    keyboardService.requestPermission().then(refreshAuthorizedDevices);
                  }}
                  className="w-full text-center py-1 text-[11px] text-[var(--accent-color)] hover:underline cursor-pointer"
                >
                  {t('app.scanAuthorizeNew')}
                </button>
              </div>
          </LiquidMenuPortal>
        </aside>

        {/* 右侧主工作区 */}
        <main className="app-content theme-page-layer">

          {/* 上半部分：键盘结构图 + 右侧快捷操作栏 (与底部操作区严格 5:5 黄金分配，告别挤压) */}
          {!['performance', 'settings', 'macro', 'profiles'].includes(activeTab) && (
          <div className="keyboard-section-top flex gap-3 items-stretch flex-1 min-h-0 w-full relative z-0">
          <div
            data-glass="panel"
            data-lg3-unobstructed-stage={isLg3 ? 'true' : undefined}
            className="panel-keyboard-stage af-lg-panel af-squircle af-squircle-shadow-host flex-1 min-w-0 rounded-[var(--radius-card)] p-2.5 flex flex-col h-full justify-between theme-component-layer"
          >
            <div ref={keyboardHeaderRef} className="flex items-center justify-between gap-3 px-1 pt-0.5 pb-2 shrink-0">
              {/* [WARN] 左组必须 min-w-0 + 文本 truncate、右组 shrink-0：
                  标题文案含型号与键数（如「ES68 磁轴物理触发行程与RT状态 (68-Key Layout)」），
                  窄窗口下不加约束会把右侧按钮组挤出去 —— 也就是用户说的「没有让位留空」。 */}
              <div className="flex items-center space-x-3 min-w-0 flex-1">
                <span className="text-[13.5px] font-bold text-[var(--text-primary)] tracking-tight flex items-center min-w-0">
                  <Keyboard className="w-4 h-4 mr-1.5 text-[var(--info-color)] shrink-0" />
                  <span data-morph-fade={`hdr-title-${activeTab}`} className="truncate">
                    {activeTab === 'lighting'
                      ? t('lighting.title', '灯光设置')
                      : activeTab === 'keybinds'
                      ? t('keyRemap.title', '按键改键设置')
                      : activeTab === 'advanced'
                      ? t('nav.advanced', '高级按键设置')
                      : t('trigger.title', '触发行程与RT设置')}
                  </span>
                </span>
                {activeTab === 'lighting' ? (
                  <div className="flex items-center gap-2 shrink-0">
                    {(() => {
                      const activeSubMeta =
                        sparklinkLightingSubTab !== 'onboard'
                          ? sparklinkLightingSubTabs.find(
                              (s) => (s.slotId || s.id || s.extensionId) === sparklinkLightingSubTab
                            )
                          : null;
                      return (
                        <div data-morph-fade={`hdr-badge-lighting-${activeSubMeta ? (activeSubMeta.slotId || activeSubMeta.id || activeSubMeta.extensionId) : activeLightingArea}`} className="flex items-center space-x-1.5 text-[12px] bg-[var(--accent-soft)] text-[var(--accent-color)] px-2.5 py-0.5 rounded-[var(--radius-btn)] border border-[var(--accent-color)]/20 font-medium shrink-0">
                          <span>
                            {activeSubMeta
                              ? `${activeSubMeta.label || 'GIF 灯效'} · ${t('lighting.realtimeEngine', '实时光效引擎')}`
                              : activeLightingArea === 'keyboard'
                                ? t('lighting.mainBacklightRgb', '主键盘背光 · 独立RGB')
                                : `${decorateConfig.name || t('lighting.underglow', '底灯装饰灯')} · ${t('lighting.independentRgb', '独立RGB')}`}
                          </span>
                        </div>
                      );
                    })()}
                    {sparklinkStageOverlays.map((ov, idx) => {
                      const OvComp = ov?.Component;
                      if (!OvComp) return null;
                      return (
                        <OvComp
                          key={ov.slotId || ov.id || idx}
                          deviceSummary={sparklinkDeviceSummary}
                          deviceKey={sparklinkDeviceKey}
                        />
                      );
                    })}
                  </div>
                ) : activeTab === 'advanced' ? (
                  <div data-morph-fade="hdr-badge-advanced" className="flex items-center space-x-1 text-[12px] bg-[var(--accent-soft)] text-[var(--accent-color)] px-2.5 py-0.5 rounded-[var(--radius-btn)] border border-[var(--accent-color)]/20 font-medium shrink-0">
                    <span>{t('advanced.clickKeyHint', '点按上方键盘直接填充按键')}</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    {activeTab === 'trigger' && isConnected && (
                      <button
                        type="button"
                        data-morph-fade="hdr-reread"
                        onClick={() => refreshHardwarePerKeySwitchesRef.current?.(true)}
                        disabled={isReadingHardwareSwitches}
                        className="flex items-center space-x-1 text-[12px] bg-[var(--surface-elevated)] px-2.5 py-0.5 rounded-[var(--radius-btn)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-medium shrink-0 hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] transition cursor-pointer disabled:opacity-50"
                        title={t('trigger.rereadTip', '从键盘板载内存重新回读轴体与触发参数（在官网驱动改完后点这里刷新）')}
                      >
                        <RotateCcw className={`w-3 h-3 ${isReadingHardwareSwitches ? 'animate-spin' : ''}`} />
                        <span>{isReadingHardwareSwitches ? t('common.reading', '回读中') : t('common.reread', '重新回读')}</span>
                      </button>
                    )}
                    <div data-morph-id="header-selected" className="flex items-center space-x-1 text-[12px] bg-[var(--surface-elevated)] px-2.5 py-0.5 rounded-[var(--radius-btn)] border border-[var(--border-hairline)] font-mono tabular-nums shrink-0">
                      <span className="text-[var(--text-secondary)]">{t('common.selected', '已选中')}:</span>
                      <span className="font-bold text-[var(--accent-color)] tabular-nums">{t('common.keysSelected', { count: selectedKeys.size })}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 左移64按键矩阵图 (针对灯光设置：深黑沉浸式发光底盘；针对触发与改键：仿真极简白键帽) */}
            <div
              ref={kbWrapRef}
              className={`af-stage-max-width p-2 flex flex-col items-center justify-center flex-1 min-h-0 overflow-hidden ${
                activeTab === 'lighting'
                  ? 'panel-keyboard--dark rounded-[var(--radius-control)]'
                  : 'af-lg-inset rounded-[var(--radius-control)] transition-[background-color,border-color] duration-150'
              }`}>
              {/* AE64-MAX 上下双灯设计：仅在主键盘背光视图下渲染 PCB 一圈底灯装饰灯带 */}
              {activeTab === 'lighting' && activeLightingArea === 'keyboard' && lightingAreas.length > 1 && (
                <div className="flex flex-col items-center gap-3 w-full mb-3">
                  {lightingAreas.slice(1).map((area, areaIdx) => {
                    const ledCount = (area.rows || 1) * (area.cols || 0);
                    if (!ledCount) return null;
                    return (
                      <div key={areaIdx} className="flex flex-col items-center gap-1 w-fit">
                        <span className="text-[10px] font-mono text-[var(--text-disabled)] tracking-widest">
                          PCB 底灯装饰灯 · {ledCount} LED
                        </span>
                        <div className="flex gap-1">
                          {Array.from({ length: ledCount }).map((_, ledIdx) => {
                            const entry = decorateColors.find((c) => c.index === ledIdx);
                            const color = entry?.hex || `hsl(${Math.round((ledIdx / ledCount) * 320)}, 95%, 52%)`;
                            return (
                              <button
                                key={ledIdx}
                                onClick={() => {
                                  const next = [...decorateColors.filter((c) => c.index !== ledIdx), { index: ledIdx, hex: currentLightingColor }];
                                  setDecorateColors(next);
                                  keyboardService.setDecorateCustom(areaIdx + 1, area.rows || 1, area.cols || ledCount, next);
                                }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  const next = decorateColors.filter((c) => c.index !== ledIdx);
                                  setDecorateColors(next);
                                  keyboardService.setDecorateCustom(areaIdx + 1, area.rows || 1, area.cols || ledCount, next);
                                }}
                                style={{ width: '22px', height: '14px', backgroundColor: color, boxShadow: `0 0 8px ${color}88` }}
                                className="rounded-sm border border-black/20 hover:scale-110 transition-transform cursor-pointer"
                                title={`装饰灯 LED #${ledIdx + 1}，左键涂色 / 右键清除`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 当处于灯带/底灯页面时：高颜值一体化沉浸式电竞底壳与全息氛围光效仿真 */}
              {activeTab === 'lighting' && activeLightingArea !== 'keyboard' ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-2 select-none min-h-0">
                  {(() => {
                    const modelUpper = (deviceProfile?.model || deviceProfile?.name || deviceProfile?.shortName || chipDeviceName || '').toUpperCase();
                    let stripSimTitle = '星闪键盘 底部氛围灯效';
                    if (modelUpper.includes('AE64')) {
                      stripSimTitle = 'AE64-MAX 底部电竞环形氛围灯';
                    } else if (modelUpper.includes('ES68')) {
                      stripSimTitle = '前行者 ES68 底部贯穿式全息导光管';
                    } else if (modelUpper.includes('DV63')) {
                      stripSimTitle = 'DV63 底部双翼漫反射氛围灯';
                    } else if (modelUpper.includes('75')) {
                      stripSimTitle = '星闪 75 底部贯穿式电竞氛围灯';
                    } else if (modelUpper.includes('87')) {
                      stripSimTitle = '星闪 87 底部贯穿式电竞氛围灯';
                    } else if (modelUpper.includes('98')) {
                      stripSimTitle = '星闪 98 底部贯穿式电竞氛围灯';
                    } else {
                      const cleanName = deviceProfile?.shortName || deviceProfile?.name || chipDeviceName || '星闪键盘';
                      stripSimTitle = `${cleanName} 底部氛围灯`;
                    }

                    const hasSplitRows = decorateConfig.rowLayout && decorateConfig.rowLayout.length > 1;

                    return (
                      <div className={`relative w-full max-w-4xl py-3 px-5 rounded-[var(--radius-card)] flex flex-col items-center justify-between gap-2.5 transition-colors ${
                        isDarkTheme
                          ? 'bg-[#141822] border border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.4)]'
                          : 'bg-white/75 backdrop-blur-md border border-slate-900/10 shadow-[0_8px_24px_rgba(15,23,42,0.08)]'
                      }`}>
                        {/* 顶栏信息与状态栏 */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs w-full px-1">
                          <div className="flex items-center space-x-2.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                            <span className={`font-semibold text-[13px] tracking-wide ${isDarkTheme ? 'text-white' : 'text-slate-900'}`}>
                              {stripSimTitle}
                            </span>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-[var(--radius-pill)] font-semibold shrink-0 border ${
                              isDarkTheme
                                ? 'bg-white/10 text-white/90 border-white/20'
                                : 'bg-slate-900/[0.06] text-slate-700 border-slate-900/12'
                            }`}>
                              {bottomLedCount} LED 物理联动
                            </span>
                          </div>

                          <div className="flex items-center space-x-2">
                            {hasSplitRows && (
                              <div className={`flex items-center p-0.5 rounded-[var(--radius-control)] border text-[11px] font-medium ${
                                isDarkTheme ? 'bg-black/60 border-white/15' : 'bg-slate-200/75 border-slate-900/10'
                              }`}>
                                <button
                                  type="button"
                                  onClick={() => setStripSimViewMode('unified')}
                                  className={`px-2.5 py-0.5 rounded-[calc(var(--radius-control)-2px)] transition-colors cursor-pointer ${
                                    stripSimViewMode === 'unified'
                                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold shadow-xs'
                                      : isDarkTheme ? 'text-zinc-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  一体全息管
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setStripSimViewMode('split')}
                                  className={`px-2.5 py-0.5 rounded-[calc(var(--radius-control)-2px)] transition-colors cursor-pointer ${
                                    stripSimViewMode === 'split'
                                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold shadow-xs'
                                      : isDarkTheme ? 'text-zinc-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  双翼分路
                                </button>
                              </div>
                            )}

                            <span className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] border flex items-center gap-1.5 ${
                              isDarkTheme
                                ? 'text-emerald-300 bg-emerald-950/80 border-emerald-500/40'
                                : 'text-emerald-700 bg-emerald-500/12 border-emerald-600/30'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isDarkTheme ? 'bg-emerald-400' : 'bg-emerald-500'}`} />
                              {stripLightEnabled ? (
                                stripMode === 0 ? '常亮模式' :
                                stripMode === 1 ? `随波逐流 · ${stripDirection === 0 ? '逆时针' : '顺时针'}` :
                                (stripMode === 2 || stripMode === 7) ? `闪耀彩虹 · ${stripDirection === 0 ? '逆时针' : '顺时针'}` :
                                `流光漫延 · ${stripDirection === 0 ? '逆时针' : '顺时针'}`
                              ) : '底灯已关闭'}
                            </span>
                          </div>
                        </div>

                        {/* 按照机型行规格渲染按行排列的真实发光 LED 珠 (AE64-MAX: 第1行17颗, 第2行17颗; ES68: 13+13) */}
                        <div className="flex flex-col items-center gap-2 w-fit max-w-full overflow-x-auto py-1 px-2">
                          {(() => {
                            let currentLedIndex = 0;
                            return decorateConfig.rowLayout.map((rowSize, rIdx) => {
                              const startIdx = currentLedIndex;
                              currentLedIndex += rowSize;
                              return (
                                <div key={rIdx} className="flex items-center justify-center gap-1.5 sm:gap-2">
                                  {Array.from({ length: rowSize }).map((_, inRowIdx) => {
                                    const idx = startIdx + inRowIdx;
                                    const isCustom = stripCustomColors[idx] !== undefined;

                                    // 计算实时驱动动画色彩
                                    const simColor = computeStripLedColor({
                                      index: idx,
                                      ledIndex: idx,
                                      total: bottomLedCount,
                                      totalLeds: bottomLedCount,
                                      mode: stripMode,
                                      tick: animTick,
                                      speed: stripSpeed,
                                      brightness: stripBrightness,
                                      direction: stripDirection,
                                      baseColor: currentLightingColor,
                                      isOpen: stripLightEnabled,
                                      selectStaticColor: stripStaticColor,
                                      customColor: stripCustomColors[idx] || null,
                                      isDark: isDarkTheme,
                                    });

                                    let finalBg = simColor.bg;
                                    let finalShadow = simColor.boxShadow;
                                    let finalIsCustom = isCustom || simColor.isCustom;
                                    const stripOffFallback = isDarkTheme ? '#12161f' : 'rgba(226, 232, 240, 0.85)';

                                    // 若物理直读在线且收到单片机 Decorate 矩阵，直接以真机硬件发光为准
                                    if (isLiveHwLightingSync && liveDecorateMatrix) {
                                      let hwCell = null;
                                      if (liveDecorateMatrix[rIdx] && liveDecorateMatrix[rIdx][inRowIdx]) {
                                        hwCell = liveDecorateMatrix[rIdx][inRowIdx];
                                      } else {
                                        const flat = liveDecorateMatrix.flat();
                                        if (flat[idx]) hwCell = flat[idx];
                                      }
                                      if (hwCell && typeof hwCell.R === 'number') {
                                        if (!stripLightEnabled) {
                                          finalBg = stripOffFallback;
                                          finalShadow = 'none';
                                        } else {
                                          const cellColor = `rgb(${hwCell.R}, ${hwCell.G}, ${hwCell.B})`;
                                          const isLit = hwCell.R > 4 || hwCell.G > 4 || hwCell.B > 4;
                                          finalBg = isLit ? cellColor : stripOffFallback;
                                          finalShadow = isLit ? `0 0 10px ${cellColor}cc, 0 0 18px ${cellColor}66` : 'none';
                                          if (hwCell.isCustom) finalIsCustom = true;
                                        }
                                      }
                                    }

                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        onMouseDown={(e) => {
                                          if (e.button === 0) {
                                            handleSetStripLedColor(idx, currentLightingColor);
                                          } else if (e.button === 2) {
                                            e.preventDefault();
                                            handleClearStripLedColor(idx);
                                          }
                                        }}
                                        onMouseEnter={(e) => {
                                          if ((e.buttons & 1) === 1) {
                                            handleSetStripLedColor(idx, currentLightingColor);
                                          } else if ((e.buttons & 2) === 2) {
                                            handleClearStripLedColor(idx);
                                          }
                                        }}
                                        onContextMenu={(e) => {
                                          e.preventDefault();
                                          handleClearStripLedColor(idx);
                                        }}
                                        style={{
                                          background: finalBg,
                                          boxShadow: finalShadow,
                                        }}
                                        className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-[6px] border transition-[transform,border-color,box-shadow] duration-150 hover:scale-120 hover:z-20 cursor-pointer group shrink-0 ${
                                          isDarkTheme ? 'border-white/20' : 'border-slate-900/15'
                                        }`}
                                        title={`底灯 LED #${idx + 1}：鼠标左键点选/拖拽涂色，右键取消`}
                                      >
                                        {finalIsCustom && (
                                          <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-white shadow-xs ring-1 ring-black/50" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              );
                            });
                          })()}
                        </div>

                        {/* 底部全息漫反射导光管 (无缝集成在卡片内) */}
                        {(!hasSplitRows || stripSimViewMode === 'unified') ? (
                          <div className={`relative w-full h-5 sm:h-6 rounded-full p-0.5 flex items-center overflow-hidden border ${
                            isDarkTheme ? 'bg-black/80 border-white/20 shadow-xl' : 'bg-slate-200/90 border-slate-900/12 shadow-inner'
                          }`}>
                            <div
                              className="w-full h-full rounded-full transition-opacity duration-75"
                              style={{
                                background: `linear-gradient(to right, ${Array.from({ length: Math.min(33, Math.max(17, bottomLedCount)) }).map((_, i, arr) => {
                                  const ledIdx = Math.round((i / (arr.length - 1)) * (bottomLedCount - 1));
                                  const c = computeStripLedColor({
                                    index: ledIdx,
                                    ledIndex: ledIdx,
                                    total: bottomLedCount,
                                    totalLeds: bottomLedCount,
                                    mode: stripMode,
                                    tick: animTick,
                                    speed: stripSpeed,
                                    brightness: stripBrightness,
                                    direction: stripDirection,
                                    baseColor: currentLightingColor,
                                    isOpen: stripLightEnabled,
                                    selectStaticColor: stripStaticColor,
                                    customColor: stripCustomColors[ledIdx] || null,
                                    isDark: isDarkTheme,
                                  });
                                  const cColor = c.bg || c;
                                  return `${cColor} ${(i / (arr.length - 1) * 100).toFixed(1)}%`;
                                }).join(', ')})`,
                                filter: stripLightEnabled ? `drop-shadow(0 0 ${Math.round(14 * (stripBrightness / 100))}px ${isDarkTheme ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.18)'})` : 'none',
                                opacity: stripLightEnabled ? Math.max(0.25, stripBrightness / 100) : (isDarkTheme ? 0.08 : 0.35),
                              }}
                            />
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1.5 w-full">
                            {decorateConfig.rowLayout.map((rowSize, rIdx) => {
                              const startIdx = rIdx === 0 ? 0 : decorateConfig.rowLayout.slice(0, rIdx).reduce((a, b) => a + b, 0);
                              const rowName = rIdx === 0 ? '前沿漫反射导光条' : '后沿漫反射导光条';
                              const sampleSteps = Math.min(25, Math.max(9, rowSize));
                              return (
                                <div key={rIdx} className="flex flex-col gap-0.5 w-full">
                                  <div className={`flex items-center justify-between text-[10px] px-1 font-mono ${isDarkTheme ? 'text-zinc-400' : 'text-slate-500'}`}>
                                    <span className={`font-semibold ${isDarkTheme ? 'text-white/90' : 'text-slate-800'}`}>{rowName}</span>
                                    <span>{rowSize} LED (#{startIdx + 1} ~ #{startIdx + rowSize})</span>
                                  </div>
                                  <div className={`relative w-full h-4 sm:h-5 rounded-full p-0.5 flex items-center overflow-hidden border ${
                                    isDarkTheme ? 'bg-black/80 border-white/20 shadow-md' : 'bg-slate-200/90 border-slate-900/12 shadow-inner'
                                  }`}>
                                    <div
                                      className="w-full h-full rounded-full transition-opacity duration-75"
                                      style={{
                                        background: `linear-gradient(to right, ${Array.from({ length: sampleSteps }).map((_, i) => {
                                          const ledIdx = startIdx + Math.round((i / (sampleSteps - 1)) * (rowSize - 1));
                                          const c = computeStripLedColor({
                                            index: ledIdx,
                                            ledIndex: ledIdx,
                                            total: bottomLedCount,
                                            totalLeds: bottomLedCount,
                                            mode: stripMode,
                                            tick: animTick,
                                            speed: stripSpeed,
                                            brightness: stripBrightness,
                                            direction: stripDirection,
                                            baseColor: currentLightingColor,
                                            isOpen: stripLightEnabled,
                                            selectStaticColor: stripStaticColor,
                                            customColor: stripCustomColors[ledIdx] || null,
                                            isDark: isDarkTheme,
                                          });
                                          const cColor = c.bg || c;
                                          return `${cColor} ${(i / (sampleSteps - 1) * 100).toFixed(1)}%`;
                                        }).join(', ')})`,
                                        filter: stripLightEnabled ? `drop-shadow(0 0 ${Math.round(12 * (stripBrightness / 100))}px ${isDarkTheme ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.18)'})` : 'none',
                                        opacity: stripLightEnabled ? Math.max(0.25, stripBrightness / 100) : (isDarkTheme ? 0.08 : 0.35),
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* 居中提示文本 */}
                        <div
                          className="flex items-center justify-center gap-1.5 text-[11px] font-medium select-none"
                          style={{ color: 'rgba(255, 255, 255, 0.75)' }}
                        >
                          <Mouse className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>鼠标左键拖拽修改灯光颜色，右键点击取消灯光颜色</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
              <div
                ref={keyboardGridStageRef}
                data-keyboard-keygrid="true"
                className="relative select-none mx-auto"
                style={{
                  width: `${Math.round(kbTotalWidthUnits * kbUnit)}px`,
                  height: `${Math.round(kbTotalHeightUnits * kbKeyHeight)}px`,
                }}
              >
                {ACTIVE_LAYOUT.flat().filter(k => k && !k.isSpacer && !k.gap && !k.hidden && k.id).map((k) => {
                  const isSelected = selectedKeys.has(k.id);
                  const isPressed = liveTravels[k.id];
                  const cleanLabel = String(k.label || k.code || k.id || '').toUpperCase().trim();
                  const cleanId = String(k.id || '').replace(/^Key/, '').toUpperCase().trim();
                  const rawId = String(k.id || '').toUpperCase().trim();
                  const higherKeyItem = configuredHigherKeys.find((item) =>
                    Array.isArray(item.keys) && item.keys.some((keyName) => {
                      const cleanKey = String(keyName).replace(/^Key/, '').toUpperCase().trim();
                      const rawKey = String(keyName).toUpperCase().trim();
                      return cleanKey === cleanLabel || cleanKey === cleanId || rawKey === rawId || rawKey === cleanLabel;
                    })
                  );
                  const higherKeyBadge = higherKeyItem?.type || null;
                  const isAdvancedActive = activeTab === 'advanced' && !!higherKeyBadge;
                  const customColor = customKeyColors[k.id];
                  const assignedSwitch = perKeySwitches[k.id] || currentAxis.name;

                  // 改键映射状态：仅在【改键配置】页面（activeTab === 'keybinds'）根据当前选中的层级（Win Base, Win Fn, Mac Base, Mac Fn）展示层级按键与映射状态；
                  // 其它所有页面（触发配置、高级按键、快捷指令、性能调优等）独立管理，一律严格展示标准的物理出厂按键文本（Base Layer 键名与原键文本）
                  const isKeybindsTab = activeTab === 'keybinds';
                  const defaultPhysicalLabel = hwKeyLabels[k.id] || k.label;
                  const resolvedLayer = isKeybindsTab 
                    ? resolveKeyForLayer(activeKeybindLayer, { ...k, label: defaultPhysicalLabel }, customKeyMappings)
                    : { label: defaultPhysicalLabel, isReplaced: false, isSwapped: false, isPassThrough: false };
                  const displayLabel = isKeybindsTab ? resolvedLayer.label : defaultPhysicalLabel;
                  const isKeyReplaced = isKeybindsTab ? resolvedLayer.isReplaced : false;
                  const isKeySwapped = isKeybindsTab ? resolvedLayer.isSwapped : false;
                  const isPassThrough = isKeybindsTab ? resolvedLayer.isPassThrough : false;
                  
                  const keyLeftPx = Math.round((k.x || 0) * kbUnit);
                  const keyTopPx = Math.round((k.y || 0) * kbKeyHeight);
                  const keyWidthPx = Math.round((k.width || 1) * kbUnit - KEY_GAP_PX);
                  const keyHeightPx = Math.round((k.height || 1) * kbKeyHeight - KEY_GAP_PX);

                  // 1. 如果在【灯光设置】页面：根据当前选中的灯效模式 L1~L20 实时计算动态灯效并渲染动画！
                  if (activeTab === 'lighting') {
                    // 空格键 5 颗独立物理灯珠拆分展开 (对齐官方前行者 ES68 驱动 & 用户截屏)
                    // 分裂空格机型（Space_1/2/3 三段）在灯光页同样有 5 颗独立灯珠：
                    // 以第一段为锚点整体铺开 5 灯，后两段让位不再单独渲染（触发页仍按三段独立）。
                    const isSpaceLampAnchor = spaceMultiLampEnabled && (k.id === 'Space' || k.id === 'Space_1');
                    if (spaceMultiLampEnabled && /^Space_[2-5]$/.test(k.id)) {
                      return null;
                    }
                    if (isSpaceLampAnchor) {
                      const subGap = KEY_GAP_PX;
                      const lampSpanPx = Math.round(spaceLampSpanUnits * kbUnit) - KEY_GAP_PX;
                      const subWidth = Math.max(16, (lampSpanPx - subGap * 4) / 5);
                      return (
                        <div
                          key={k.id}
                          style={{
                            position: 'absolute',
                            left: `${keyLeftPx}px`,
                            top: `${keyTopPx}px`,
                            width: `${lampSpanPx}px`,
                            height: `${keyHeightPx}px`,
                          }}
                          className="flex items-center justify-between"
                        >
                          {[1, 2, 3, 4, 5].map((lampIdx) => {
                            // * 灯珠用独立命名空间 SpaceLamp_N：分裂空格机型的按键 id 也是 Space_1~3，
                            //   两者同 id 会互相污染（涂一颗灯珠会把相邻按键的灯也改掉）
                            const lampId = `SpaceLamp_${lampIdx}`;
                            const lampCustomColor = customKeyColors[lampId] || customKeyColors[`Space_${lampIdx}`] || (customColor || null);
                            // * 灯珠坐标必须用灯珠表：分裂空格机型的按键是 4/6/8 列，
                            //   但 5 颗灯珠是连续 4~8 列，混用会把第 2/3 颗灯打到错误的列上
                            const hw = findSpaceLampCoords(lampIdx);
                            const isSpaceLit = isLightingOn && (!isDoubleLight || topLightEnabled || bottomLightEnabled);
                            const visualRow = typeof k.y === 'number' ? k.y : (hw ? hw.row : k.row);
                            const visualCol = typeof k.x === 'number' 
                              ? (k.x + ((lampIdx - 0.5) / 5) * spaceLampSpanUnits) 
                              : (hw ? hw.col : (k.col + lampIdx - 3));
                            const hwCell = (isLiveHwLightingSync && liveHardwareMatrix && hw && liveHardwareMatrix[hw.row])
                              ? liveHardwareMatrix[hw.row][hw.col]
                              : null;
                            const { bg, boxShadow, textColor, isCustom, isLit: isSpaceVisualLit } = resolveKeyLightingVisual({
                              hwCell,
                              isLit: isSpaceLit,
                              hasCustomFlag: Boolean(lampCustomColor),
                              isDark: isDarkTheme,
                              lightingParams: {
                                mode: lightingMode,
                                selectStaticColor,
                                row: visualRow,
                                col: visualCol,
                                tick: animTick,
                                brightness: lightingBrightness,
                                speed: lightingSpeed,
                                direction: lightingDirection,
                                baseColor: currentLightingColor,
                                isPressed: !!isPressed,
                                customColor: lampCustomColor,
                                isDoubleLight,
                                topLightEnabled,
                                bottomLightEnabled,
                              },
                            });

                            return (
                              <button
                                key={lampId}
                                type="button"
                                onMouseDown={(e) => {
                                  if (e.button === 0) {
                                    handleApplyKeyColor(lampId, currentLightingColor);
                                  } else if (e.button === 2) {
                                    e.preventDefault();
                                    handleEraseKeyColor(lampId);
                                  }
                                }}
                                onMouseEnter={(e) => {
                                  if ((e.buttons & 1) === 1) {
                                    handleApplyKeyColor(lampId, currentLightingColor);
                                  } else if ((e.buttons & 2) === 2) {
                                    handleEraseKeyColor(lampId);
                                  }
                                }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  handleEraseKeyColor(lampId);
                                }}
                                style={{
                                  width: `${subWidth}px`,
                                  height: `${keyHeightPx}px`,
                                  background: bg,
                                  boxShadow: isSpaceLit ? boxShadow : 'none',
                                  borderColor: isDarkTheme
                                    ? 'rgba(0, 0, 0, 0.25)'
                                    : (isSpaceVisualLit ? 'rgba(15, 23, 42, 0.12)' : 'rgba(15, 23, 42, 0.10)'),
                                }}
                                className="relative rounded-[4px] flex flex-col items-center justify-center transition-colors duration-100 border hover:scale-105 hover:z-20 cursor-pointer overflow-hidden select-none"
                                title={`空格独立灯珠 #${lampIdx} [行${hw ? hw.row : k.row} 列${hw ? hw.col : (k.col + lampIdx - 3)}]：鼠标左键拖拽涂色 [${currentLightingColor}]，右键清除`}
                              >
                                <span
                                  style={{ color: textColor }}
                                  className={`font-extrabold text-[12px] font-mono leading-none pointer-events-none ${
                                    (isSpaceVisualLit || isDarkTheme) && textColor !== '#000000'
                                      ? 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                                      : ''
                                  }`}
                                >
                                  Space
                                </span>
                                {isCustom && (
                                  <span
                                    className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full shadow-xs pointer-events-none ${
                                      isSpaceVisualLit || isDarkTheme ? 'bg-white' : 'bg-slate-500'
                                    }`}
                                    title="已自定义涂色"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    }

                    const hw = findHwCoords(k.id);
                    const isKeyLit = isLightingOn && (!isDoubleLight || topLightEnabled || bottomLightEnabled);
                    const visualRow = typeof k.y === 'number' ? k.y : (hw ? hw.row : k.row);
                    const visualCol = typeof k.x === 'number' ? (k.x + (k.width || 1) / 2) : (hw ? hw.col : k.col);
                    const hwCell = (isLiveHwLightingSync && liveHardwareMatrix && hw && liveHardwareMatrix[hw.row])
                      ? liveHardwareMatrix[hw.row][hw.col]
                      : null;
                    const { bg, boxShadow, textColor, isCustom, isLit: isKeyVisualLit } = resolveKeyLightingVisual({
                      hwCell,
                      isLit: isKeyLit,
                      hasCustomFlag: Boolean(customColor),
                      isDark: isDarkTheme,
                      lightingParams: {
                        mode: lightingMode,
                        selectStaticColor,
                        row: visualRow,
                        col: visualCol,
                        tick: animTick,
                        brightness: lightingBrightness,
                        speed: lightingSpeed,
                        direction: lightingDirection,
                        baseColor: currentLightingColor,
                        isPressed: !!isPressed,
                        customColor: customColor || null,
                        isDoubleLight,
                        topLightEnabled,
                        bottomLightEnabled,
                      },
                    });

                    return (
                      <button
                        key={k.id}
                        type="button"
                        onMouseDown={(e) => {
                          if (e.button === 0) {
                            handleApplyKeyColor(k.id, currentLightingColor);
                          } else if (e.button === 2) {
                            e.preventDefault();
                            handleEraseKeyColor(k.id);
                          }
                        }}
                        onMouseEnter={(e) => {
                          if ((e.buttons & 1) === 1) {
                            handleApplyKeyColor(k.id, currentLightingColor);
                          } else if ((e.buttons & 2) === 2) {
                            handleEraseKeyColor(k.id);
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          handleEraseKeyColor(k.id);
                        }}
                        style={{
                          position: 'absolute',
                          left: `${keyLeftPx}px`,
                          top: `${keyTopPx}px`,
                          width: `${keyWidthPx}px`,
                          height: `${keyHeightPx}px`,
                          background: bg,
                          boxShadow: isKeyLit ? boxShadow : 'none',
                          borderColor: isDarkTheme
                            ? 'rgba(0, 0, 0, 0.25)'
                            : (isKeyVisualLit ? 'rgba(15, 23, 42, 0.12)' : 'rgba(15, 23, 42, 0.10)'),
                        }}
                        className="rounded-[4px] flex flex-col items-center justify-center transition-colors duration-100 border hover:scale-105 hover:z-20 cursor-pointer overflow-hidden select-none"
                        title={`${isDoubleLight ? `单键上下双灯珠 (上位:${topLightEnabled ? '开' : '关'} / 下位:${bottomLightEnabled ? '开' : '关'})` : '物理灯珠'}[行${k.row} 列${k.col}]：鼠标左键拖拽涂色 [${currentLightingColor}]，右键清除涂色`}
                      >
                        {isDoubleLight && (
                          <span className={`absolute left-0 right-0 top-1/2 h-px pointer-events-none ${isDarkTheme ? 'bg-black/40' : 'bg-slate-900/15'}`} />
                        )}
                        <span
                          style={{ color: textColor }}
                          className={`font-extrabold text-[13px] font-mono leading-none pointer-events-none ${
                            (isKeyVisualLit || isDarkTheme) && textColor !== '#000000'
                              ? 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                              : ''
                          }`}
                        >
                          {k.label}
                        </span>
                        {k.sub && (
                          <span
                            className={`text-[10px] font-mono scale-90 leading-none mt-0.5 pointer-events-none ${
                              isKeyVisualLit || isDarkTheme
                                ? 'text-white/75 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]'
                                : 'text-slate-500'
                            }`}
                          >
                            {k.sub}
                          </span>
                        )}
                        {isCustom && (
                          <span
                            className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full shadow-xs pointer-events-none ${
                              isKeyVisualLit || isDarkTheme ? 'bg-white' : 'bg-slate-500'
                            }`}
                            title="已自定义涂色"
                          />
                        )}
                      </button>
                    );
                  }

                  // 2. 其它页面 (触发设置 / 改键配置 / 高级按键 / 性能调优)：根据当前预览模式展示精准参数
                  const isSwitchTab = activeTab === 'trigger' && triggerSubTab === 'switch';
                  const keyPerf = perKeyPerformances[k.id] || {};
                  // 关键机制：仅在用户正在最底下配置面板手动拖动/修改时，选中的按键才实时跟随面板预览；否则严格展示按键自身保存的硬件参数！
                  const isCurrentlyEditing = isSelected && isUserManualEditingTrigger;
                  const isKeyRt = keyPerf.mode === 1 || keyPerf.mode === 2;
                  // * AP 字段跟随模式：RT 键取 rtFirstTouch，普通键取 normalPress。
                  //   旧写法无条件优先 rtFirstTouch，导致所有普通键显示出厂默认 0.5mm。
                  const effectiveAP = isCurrentlyEditing
                    ? actuationPoint
                    : (isKeyRt
                        ? (keyPerf.rtFirstTouch || keyPerf.normalPress || currentAxis.recommendedAP || 0.40)
                        : (keyPerf.normalPress || keyPerf.rtFirstTouch || currentAxis.recommendedAP || 0.40));
                  const effectiveRtPress = isCurrentlyEditing 
                    ? (rtEnabled ? (rtPress > 0 ? rtPress : 0.01) : 0) 
                    : (keyPerf.rtPress !== undefined && keyPerf.rtPress > 0 ? keyPerf.rtPress : (isKeyRt ? 0.01 : 0));
                  const effectiveRtRelease = isCurrentlyEditing 
                    ? (rtEnabled ? (rtRelease > 0 ? rtRelease : 0.01) : 0) 
                    : (keyPerf.rtRelease !== undefined && keyPerf.rtRelease > 0 ? keyPerf.rtRelease : (isKeyRt ? 0.01 : 0));
                  const effectiveTopDeadzone = isCurrentlyEditing 
                    ? deadzone 
                    : (keyPerf.pressDeadStroke !== undefined ? keyPerf.pressDeadStroke : 0.04);
                  const effectiveBottomDeadzone = isCurrentlyEditing 
                    ? (separateDeadzone ? bottomDeadzone : deadzone) 
                    : (keyPerf.releaseDeadStroke !== undefined ? keyPerf.releaseDeadStroke : 0.05);
                  const effectiveRtOn = isCurrentlyEditing 
                    ? rtEnabled 
                    : isKeyRt;

                  const switchShortName = k.width >= 3
                    ? assignedSwitch 
                    : assignedSwitch
                        .replace(/定制磁轴|定制轴|磁轴/g, '')
                        .replace(/轴(?=\s|[A-Za-z]|$)/g, '')
                        .replace(/轴$/g, '')
                        .trim();

                  return (
                    <button
                      key={k.id}
                      data-key-id={k.id}
                      draggable={activeTab === 'advanced' || activeTab === 'keybinds'}
                      onDragStart={(e) => {
                        const cleanChar = String(k.label || k.code || k.id || '').replace(/^Key/, '').trim();
                        e.dataTransfer.setData('text/plain', cleanChar);
                        e.dataTransfer.setData('application/sparklink-key', JSON.stringify({
                          id: k.id,
                          label: k.label,
                          char: cleanChar,
                          row: k.row,
                          col: k.col
                        }));
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => toggleKey(k.id)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (activeTab === 'keybinds') {
                          setCustomKeyMappings(prev => {
                            const next = { ...prev };
                            const layerMap = { ...next[activeKeybindLayer] };
                            delete layerMap[k.id];
                            next[activeKeybindLayer] = layerMap;
                            if (currentDeviceScopeKey) {
                              try {
                                localStorage.setItem(`sparklink_custom_key_mappings_${currentDeviceScopeKey}`, JSON.stringify(next));
                              } catch (err) {}
                            }
                            return next;
                          });
                        }
                      }}
                      onMouseEnter={(e) => {
                        if (activeTab === 'advanced') return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        setHoveredKeyTooltip({
                          keyId: k.id,
                          keyLabel: k.label,
                          subLabel: k.sub,
                          assignedSwitch,
                          effectiveAP,
                          effectiveRtOn,
                          canContinuousRt,
                          continuousRt: isCurrentlyEditing ? continuousRt : (keyPerf.mode === 1),
                          effectiveRtPress,
                          effectiveRtRelease,
                          effectiveTopDeadzone,
                          effectiveBottomDeadzone,
                          antiGhosting: antiGhosting !== false,
                          pollingRate,
                          furyMode,
                          displayLabel,
                          isKeyReplaced,
                          isKeySwapped,
                          isPassThrough,
                          activeKeybindLayer,
                          higherKeyBadge,
                          higherKeyItem,
                          rect: {
                            left: rect.left,
                            top: rect.top,
                            right: rect.right,
                            bottom: rect.bottom,
                            width: rect.width,
                            height: rect.height,
                          },
                        });
                      }}
                      onMouseLeave={() => {
                        setHoveredKeyTooltip(null);
                      }}
                      onDragOver={(e) => {
                        if (activeTab === 'keybinds') {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'copy';
                          if (dragOverKeyId !== k.id) {
                            setDragOverKeyId(k.id);
                          }
                        }
                      }}
                      onDragEnter={(e) => {
                        if (activeTab === 'keybinds') {
                          e.preventDefault();
                          setDragOverKeyId(k.id);
                        }
                      }}
                      onDragLeave={(e) => {
                        if (activeTab === 'keybinds' && dragOverKeyId === k.id) {
                          if (!e.currentTarget.contains(e.relatedTarget)) {
                            setDragOverKeyId(null);
                          }
                        }
                      }}
                      onDrop={(e) => {
                        if (activeTab === 'keybinds') {
                          e.preventDefault();
                          setDragOverKeyId(null);
                          try {
                            const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
                            if (raw) {
                              const item = JSON.parse(raw);
                              handleAssignKeyToSpecificKeys([k.id], item);
                            }
                          } catch (err) {
                            console.error('Drop keybind error:', err);
                          }
                        }
                      }}
                      style={{ 
                        position: 'absolute',
                        left: `${keyLeftPx}px`,
                        top: `${keyTopPx}px`,
                        width: `${keyWidthPx}px`, 
                        height: `${keyHeightPx}px`,
                      }}
                      className={`rounded-[var(--radius-keycap)] flex flex-col items-center justify-between p-0.5 overflow-hidden transition-[background-color,border-color,color,transform] duration-100 select-none ${
                        activeTab === 'advanced' ? 'cursor-grab active:cursor-grabbing hover:border-[#0052ef] ' : ''
                      }${
                        activeTab === 'keybinds' && dragOverKeyId === k.id
                          ? '!ring-2 !ring-[var(--info-color)] !bg-[var(--primary-04)] !scale-105 !z-30 shadow-lg'
                          : isPressed
                          ? (activeTab === 'lighting' ? 'keycap-light-pressed' : 'keycap-lite-pressed')
                          : (activeTab === 'advanced' && isAdvancedActive)
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border border-[var(--accent-color)] font-semibold ring-2 ring-[var(--accent-color)]/30'
                          : isSelected
                          ? (activeTab === 'lighting' ? 'keycap-light-selected' : 'keycap-lite-selected')
                          : (activeTab === 'keybinds' && isKeyReplaced)
                          ? 'bg-[var(--primary-04)]/80 border-[var(--info-color)] text-[var(--info-color)] shadow-sm'
                          : (activeTab === 'keybinds' && isKeySwapped)
                          ? 'bg-[#fed7aa] dark:bg-[#7c2d12]/70 border-[#fb923c] dark:border-[#ea580c] text-[#9a3412] dark:text-[#fed7aa] shadow-xs font-semibold'
                          : (activeTab === 'keybinds' && isPassThrough)
                          ? 'bg-[var(--bg-tertiary)]/20 border border-dashed border-[var(--border-color)]/60 text-zinc-400 dark:text-zinc-500'
                          : (activeTab === 'lighting' ? 'keycap-light text-[var(--text-secondary)]' : 'keycap-lite')
                      }`}
                    >
                      {/* 1. 顶部微标内容 (按需解析) */}
                      {(() => {
                        let topNode = null;
                        if (activeTab === 'keybinds') {
                          const kbBadge = isKeyReplaced ? '已改键' : isKeySwapped ? '换位' : isPassThrough ? '' : (activeKeybindLayer === 'win_default' ? '原键' : '');
                          if (kbBadge) {
                            topNode = (
                              <span className={`text-[8.5px] font-sans leading-none truncate ${
                                isKeyReplaced 
                                  ? 'text-[var(--info-color)] font-bold' 
                                  : isKeySwapped 
                                  ? 'text-[#9a3412] dark:text-[#fed7aa] font-bold' 
                                  : 'text-[var(--text-disabled)]'
                              }`}>
                                {kbBadge}
                              </span>
                            );
                          }
                        } else if (isSwitchTab) {
                          const isSmallKey = (k.width || 1) < 1.25;
                          const len = switchShortName.length;
                          // 提取当前按键装配轴体的官方专属主题色（与下方轴体卡片行程圆点及 3D 图标严格统一规范）
                          const axisThemeColor = getAxisThemeColor(assignedSwitch, axisList, resolvedColorMode === 'dark');
                          const isCustomMix = perKeySwitches[k.id] && perKeySwitches[k.id] !== currentAxis.name;

                          // 自适应字号与字间距，彻底消除 1u 键位上的省略号截断（如 "磁玉 Pro" 完整清晰呈现，方向键全量支持）
                          const badgeFontSize = !isSmallKey 
                            ? (len > 8 ? '8px' : '8.5px')
                            : (len > 6 ? '6.5px' : len > 4 ? '7px' : len > 3 ? '7.5px' : '8px');
                          const badgeLetterSpacing = isSmallKey ? (len > 5 ? '-0.04em' : '-0.02em') : '-0.01em';
                          const badgePadding = isSmallKey ? 'px-0.5 py-[0.5px]' : 'px-1.5 py-0.5';

                          topNode = (
                            <span 
                              style={{ 
                                fontSize: badgeFontSize, 
                                letterSpacing: badgeLetterSpacing,
                                transform: isSmallKey && len > 8 ? 'scale(0.88)' : 'none',
                                transformOrigin: 'center',
                                color: axisThemeColor,
                                borderColor: colorWithAlpha(axisThemeColor, isCustomMix ? 0.60 : 0.35),
                                backgroundColor: colorWithAlpha(axisThemeColor, isCustomMix ? 0.16 : 0.10),
                                // * 用柔和深色阴影提升对比度（不加描边，避免发硬发脏）
                                textShadow: '0 1px 2px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.6)',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(0,0,0,0.08)'
                              }}
                              className={`inline-flex items-center justify-center font-sans leading-none font-bold ${badgePadding} rounded border whitespace-nowrap select-none max-w-full text-center transition-colors`}
                            >
                              {switchShortName}
                            </span>
                          );
                        } else if (activeTab === 'trigger' && paramPreviewMode === 'rt') {
                          if (effectiveRtOn) {
                            const val = Number(effectiveRtPress || 0.01);
                            topNode = (
                              <span className="text-[9.5px] font-mono leading-none px-1 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-bold">
                                {formatStrokeVal(val, 0.01)}
                              </span>
                            );
                          }
                        } else if (activeTab === 'trigger' && paramPreviewMode === 'deadzone') {
                          topNode = (
                            <span className="text-[9px] font-mono leading-none text-rose-500 font-bold tracking-tight">
                              ▲{formatStrokeVal(effectiveTopDeadzone, 0.04)}
                            </span>
                          );
                        }

                        {/* 2. 底部微标/参数内容 (按需解析：当配置了高级键且处于触发预览时，两者并排共存，互不顶掉) */}
                        let bottomNode = null;
                        if (activeTab === 'advanced') {
                          if (higherKeyBadge) {
                            bottomNode = (
                              <span className="px-1.5 py-[0.5px] bg-[var(--accent-color)] text-[var(--accent-text)] rounded-[2.5px] text-[10px] font-bold tracking-tight leading-none shadow-xs select-none">
                                {higherKeyBadge}
                              </span>
                            );
                          }
                        } else if (activeTab === 'trigger') {
                          let paramNode = null;
                          if (paramPreviewMode === 'ap') {
                            paramNode = (
                              <span className="text-[9.5px] font-mono font-bold leading-none text-[var(--info-color)]">
                                ▲{formatStrokeVal(effectiveAP, 0.40)}
                              </span>
                            );
                          } else if (paramPreviewMode === 'rt') {
                            const relVal = Number(effectiveRtRelease || 0.01);
                            paramNode = effectiveRtOn ? (
                              <span className="text-[8.5px] font-mono leading-none px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold">
                                {formatStrokeVal(relVal, 0.01)}
                              </span>
                            ) : (
                              <span className="text-[8.5px] font-mono font-bold text-[var(--text-disabled)]">OFF</span>
                            );
                          } else if (paramPreviewMode === 'deadzone') {
                            paramNode = (
                              <span className="text-[9px] font-mono leading-none text-amber-500 font-bold tracking-tight">
                                ▼{formatStrokeVal(effectiveBottomDeadzone, 0.05)}
                              </span>
                            );
                          }
                          // 触发设置页面按键内部只展示触发参数数值，不显示高级键微标（用户要求：仅在高级页面按键内与触发悬浮信息窗内展示）
                          bottomNode = paramNode;
                        } else if (activeTab === 'keybinds') {
                          const subText = isKeyReplaced ? `原:${k.label}` : isKeySwapped ? `Win:${k.label}` : (isPassThrough ? '' : (k.sub || ''));
                          if (higherKeyBadge && subText) {
                            bottomNode = (
                              <div className="flex items-center justify-center gap-1 max-w-full leading-none">
                                <span className="px-1 py-[0.5px] bg-[var(--accent-color)] text-[var(--accent-text)] rounded-[2px] text-[8.5px] font-bold tracking-tight leading-none shadow-2xs select-none shrink-0">
                                  {higherKeyBadge}
                                </span>
                                <span className={`text-[9px] font-mono leading-none truncate ${
                                  isKeyReplaced 
                                    ? 'text-[var(--info-color)] font-bold' 
                                    : isKeySwapped 
                                    ? 'text-[#9a3412]/80 dark:text-[#fed7aa]/80' 
                                    : 'text-[var(--text-disabled)]'
                                }`}>
                                  {subText}
                                </span>
                              </div>
                            );
                          } else if (higherKeyBadge) {
                            bottomNode = (
                              <span className="px-1.5 py-[0.5px] bg-[var(--accent-color)] text-[var(--accent-text)] rounded-[2px] text-[9.5px] font-bold tracking-tight leading-none shadow-xs select-none">
                                {higherKeyBadge}
                              </span>
                            );
                          } else if (subText) {
                            bottomNode = (
                              <span className={`text-[9.5px] font-mono leading-none truncate ${
                                isKeyReplaced 
                                  ? 'text-[var(--info-color)] font-bold' 
                                  : isKeySwapped 
                                  ? 'text-[#9a3412]/80 dark:text-[#fed7aa]/80' 
                                  : 'text-[var(--text-disabled)]'
                              }`}>
                                {subText}
                              </span>
                            );
                          }
                        } else if (higherKeyBadge) {
                          bottomNode = (
                            <span className="px-1.5 py-[0.5px] bg-[var(--accent-color)] text-[var(--accent-text)] rounded-[2.5px] text-[10px] font-bold tracking-tight leading-none shadow-xs select-none">
                              {higherKeyBadge}
                            </span>
                          );
                        } else if (k.sub) {
                          bottomNode = (
                            <span className="text-[9.5px] font-mono leading-none text-[var(--text-disabled)] truncate">
                              {k.sub}
                            </span>
                          );
                        }

                        {/* 3. 中心字符自适应字号 (字号放大且保持适度留白，保证文字清晰锐利不拥挤) */}
                        const computedFontSize = displayLabel.length > 5
                          ? Math.max(9, Math.min(10.5, Math.round(kbUnit * 0.17)))
                          : displayLabel.length > 3
                          ? Math.max(10, Math.min(11.5, Math.round(kbUnit * 0.19)))
                          : Math.max(11.5, Math.min(14, Math.round(kbUnit * (topNode && bottomNode ? 0.22 : 0.25))));

                        return (
                          <>
                            {/* 顶部微标 (固定 12px 高度，保证上下边框与字体完好展示) */}
                            {topNode ? (
                              <div className="h-[12px] flex items-center justify-center max-w-full px-0.25 pointer-events-none shrink-0 leading-none">
                                {topNode}
                              </div>
                            ) : null}

                            {/* 键位中心字符 (flex-1 独立垂直弹性槽位，居中呈现，永不与上下微标发生物理重叠) */}
                            <div className="flex-1 flex items-center justify-center min-h-[14px] w-full overflow-hidden pointer-events-none px-0.5">
                              <span 
                                style={{ fontSize: `${computedFontSize}px`, lineHeight: 1 }}
                                className={`font-bold tracking-tight text-center truncate ${
                                  activeTab === 'advanced' && (isSelected || isAdvancedActive)
                                    ? 'text-white'
                                    : isKeyReplaced
                                    ? 'text-[var(--info-color)] font-mono'
                                    : isPassThrough
                                    ? 'text-zinc-400 dark:text-zinc-500 font-normal'
                                    : isKeySwapped
                                    ? 'text-[#9a3412] dark:text-[#fed7aa]'
                                    : ''
                                }`}
                              >
                                {displayLabel}
                              </span>
                            </div>

                            {/* 底部副标/参数/高级键徽标 (固定 11px 高度，保证整齐统一，不贴边被截断) */}
                            {bottomNode ? (
                              <div className="h-[11px] flex items-center justify-center max-w-full px-0.5 pointer-events-none shrink-0 leading-none">
                                {bottomNode}
                              </div>
                            ) : null}
                          </>
                        );
                      })()}
                    </button>
                  );
                })}

                {/* 装饰性铭牌 / 门牙阻隔块 / 贯穿灯条 (还原真机物理结构) */}
                {ACTIVE_LAYOUT.flat().filter(k => k && (k.isSpacer || k.isBlocker || k.isBadge || k.isLightBar)).map((k, sIdx) => {
                  const leftPx = Math.round((k.x || 0) * kbUnit);
                  const topPx = Math.round((k.y || 0) * kbKeyHeight);
                  const widthPx = Math.round((k.width || 1) * kbUnit - KEY_GAP_PX);
                  const heightPx = Math.round((k.height || 1) * kbKeyHeight - KEY_GAP_PX);
                  return (
                    <div
                      key={`spacer-${k.id || sIdx}`}
                      className="absolute flex items-center justify-center rounded-[6px] border border-white/10 select-none pointer-events-none"
                      style={{
                        left: `${leftPx}px`,
                        top: `${topPx}px`,
                        width: `${widthPx}px`,
                        height: `${heightPx}px`,
                        background: k.isLightBar 
                          ? 'linear-gradient(90deg, rgba(56,189,248,0.25), rgba(52,211,153,0.35), rgba(56,189,248,0.25))' 
                          : 'linear-gradient(135deg, rgba(30,41,59,0.7), rgba(15,23,42,0.85))',
                        boxShadow: k.isLightBar ? '0 0 10px rgba(56,189,248,0.3)' : 'inset 0 1px 1px rgba(255,255,255,0.06)',
                      }}
                    >
                      <span className="text-[10px] font-bold tracking-widest text-zinc-500/80 font-mono">
                        {k.label || '▪'}
                      </span>
                    </div>
                  );
                })}
              </div>
              )}
            </div>

            <div ref={keyboardFooterRef} className="relative flex items-center justify-between gap-3 mt-2 text-[11px] text-[var(--text-disabled)] font-medium shrink-0 min-w-0 h-8">
              <span data-morph-fade={`footer-tip-${activeTab}-${activeLightingArea}`} className="truncate min-w-0 flex-1 pr-4">{
                activeTab === 'lighting'
                  ? (activeLightingArea !== 'keyboard'
                      ? t('lighting.tipStrip', '提示：鼠标左键点选灯珠修改灯光颜色，右键点击取消涂色；下方可调整灯带专属4大灯效、速度、亮度及旋转方向。')
                      : t('lighting.tipLighting', '提示：点击鼠标左键修改单键灯光颜色，右键点击取消按键自定义颜色。'))
                  : activeTab === 'keybinds' 
                  ? t('keyRemap.tipKeybinds', '提示：在上方点选键位后，点击下方替换键即可瞬间完成映射替换；右键按键可恢复原键。') 
                  : t('trigger.pressAnyKeyTip', '敲击键盘任意键即可在上方结构图查看下压响应。')
              }</span>

              {/* 迈从式三种参数预览界面切换栏：居中水平对齐展示 */}
              {activeTab === 'trigger' && (
                <div data-morph-fade="footer-preview" className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 z-10 pointer-events-auto">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">{t('common.previewDisplay', '预览显示：')}</span>
                  <SegmentedPill
                    size="sm"
                    ariaLabel={t('common.previewDisplay', '预览显示')}
                    value={paramPreviewMode}
                    onChange={setParamPreviewMode}
                    options={[
                      { value: 'ap', label: t('common.actuationPoint', '触发键程'), buttonProps: { 'data-preview-mode': 'ap' } },
                      { value: 'rt', label: t('common.rapidTrigger', '快速触发 (RT)'), buttonProps: { 'data-preview-mode': 'rt' } },
                      { value: 'deadzone', label: t('common.deadzone', '死区'), buttonProps: { 'data-preview-mode': 'deadzone' } },
                    ]}
                  />
                </div>
              )}

              <div className="flex items-center space-x-3 shrink-0 pl-4">
                {activeTab === 'lighting' ? (
                  <span data-morph-fade="legend-lighting" className="flex items-center"><span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-color)] mr-1.5"></span> {t('lighting.indivRgbSingleKey', '独立RGB单键发光')}</span>
                ) : activeTab === 'keybinds' ? (
                  <span data-morph-fade="legend-keybinds" className="flex items-center"><span className="w-2.5 h-2.5 rounded bg-[var(--primary-04)] border border-[var(--info-color)] mr-1"></span> {t('keyRemap.mappedKey', '已替换映射')}</span>
                ) : activeTab === 'advanced' ? (
                  <span data-morph-fade="legend-advanced" className="flex items-center space-x-3">
                    <span className="flex items-center"><span className="w-2.5 h-2.5 rounded bg-[var(--primary-09)] border border-[var(--info-color)] mr-1"></span> {t('common.selectedKey', '选中按键')}</span>
                    <span className="flex items-center"><span className="px-1.5 py-[0.5px] bg-[var(--accent-color)] text-[var(--accent-text)] rounded-[4px] text-[9.5px] font-bold mr-1">{t('advanced.advancedKeyBadge', '高级键')}</span> {t('advanced.keyConfiguredMode', '按键已配对应模式')}</span>
                  </span>
                ) : (
                  <span data-morph-fade="legend-trigger" className="flex items-center">
                    <span className="flex items-center"><span className="w-2.5 h-2.5 rounded bg-[var(--primary-09)] border border-[var(--info-color)] mr-1"></span> {t('common.selectedEdit', '选中编辑')}</span>
                  </span>
                )}
                <span data-morph-id="footer-default" className="flex items-center"><span className="w-2.5 h-2.5 rounded bg-[var(--bg-secondary)] border border-[var(--primary-25)] mr-1"></span> {t('common.defaultKey', '默认键位')}</span>
              </div>
            </div>
          </div>

          {/* 右侧竖排快捷操作栏：统一保持尺寸，与键盘卡片并肩齐平，杜绝切页时大卡片忽大忽小 */}
          {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2 shrink-0" />}
          <div
            ref={keyboardRailRef}
            data-glass={isLg3 ? undefined : 'panel'}
            data-lg3-surface={isLg3 ? 'inset' : undefined}
            className={`w-32 shrink-0 ${
              isLg3
                ? 'lg3-inset-card px-1.5 py-2'
                : 'af-lg-panel af-squircle af-squircle-shadow-host rounded-[var(--radius-card)] p-2'
            } flex flex-col justify-between self-stretch theme-component-layer`}
          >
            {activeTab === 'keybinds' ? (
              <div data-morph-fade="rail-keybinds" className="flex flex-col gap-2.5 flex-1 justify-center py-1">
                {[
                  { id: 'win_default', label: 'Win Base' },
                  { id: 'win_fn', label: 'Win Fn' },
                  { id: 'mac_default', label: 'Mac Base' },
                  { id: 'mac_fn', label: 'Mac Fn' },
                ].map((layer) => {
                  const isActive = activeKeybindLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      onClick={() => {
                        setActiveKeybindLayer(layer.id);
                        syncBoardKeyLayoutToUi(layer.id);
                      }}
                      className={`af-press py-2 px-3 rounded-[var(--radius-control)] text-xs font-semibold transition-[background-color,border-color,color,scale] cursor-pointer border text-center ${
                        isActive
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {layer.label}
                    </button>
                  );
                })}
                <button
                  onClick={async () => {
                    const layerNameMap = { win_default: 'Win Base', win_fn: 'Win Fn', mac_default: 'Mac Base', mac_fn: 'Mac Fn' };
                    // 1. 如果硬件在线，调用官方 GFSRestore('Layout') 恢复硬件板载出厂布局
                    if (keyboardService.connected) {
                      try {
                        await keyboardService.restoreFactory('Layout');
                      } catch (err) {}
                    }
                    // 2. 清空本地当前层的自定义改键映射
                    setCustomKeyMappings(prev => {
                      const next = { ...prev, [activeKeybindLayer]: {} };
                      if (currentDeviceScopeKey) {
                        try {
                          localStorage.setItem(`sparklink_custom_key_mappings_${currentDeviceScopeKey}`, JSON.stringify(next));
                        } catch (err) {}
                      }
                      return next;
                    });
                    // 3. 重新从板载回读验证
                    if (keyboardService.connected) {
                      await syncBoardKeyLayoutToUi(activeKeybindLayer);
                    }
                    addToast({ message: t('keyRemap.restoreDefaultsToast', { layer: layerNameMap[activeKeybindLayer] || activeKeybindLayer }), type: 'info' });
                  }}
                  className="af-press af-lg-subcard py-2 px-3 rounded-[var(--radius-control)] text-xs font-semibold text-[var(--text-secondary)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] border border-[var(--border-hairline)] hover:text-rose-500 hover:border-rose-400/80 transition-colors cursor-pointer text-center mt-1"
                >
                  {t('common.restoreDefault', '恢复默认')}
                </button>
              </div>
            ) : (
              <div data-morph-fade="rail-select" className="flex flex-col gap-2.5 flex-1 justify-center">
                {[
                  { label: t('common.selectAll', '全选按键'), onClick: handleSelectAll },
                  { label: t('common.invertSelect', '反选按键'), onClick: handleInvertSelect },
                  { label: t('common.selectWASD', 'WASD急停'), onClick: handleSelectWASD },
                  { label: t('common.clearSelect', '取消选中'), onClick: handleClearSelect },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    onClick={btn.onClick}
                    className="af-press af-lg-subcard px-3 py-2.5 rounded-[var(--radius-control)] text-xs font-semibold bg-[var(--surface-glass-subcard,var(--surface-elevated))] hover:bg-[var(--accent-soft)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] transition-[background-color,border-color,color,scale] cursor-pointer"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          </div>
          )}



          {/* 当处于 trigger 页面时，展示顶部三段式切换 (完全对齐截屏1中的 [触发设置] [死区设置] [轴体设置]) */}
          {activeTab === 'trigger' && (
            <div className="relative z-10 flex items-center justify-between gap-3 px-1 min-w-0 theme-component-layer">
              <SegmentedPill
                size="sm"
                ariaLabel={t('nav.trigger', '触发设置')}
                pillClassName="af-liquid-pill"
                value={triggerSubTab}
                onChange={setTriggerSubTab}
                options={[
                  { value: 'trigger', label: t('nav.trigger', '触发设置'), buttonProps: { 'data-subtab': 'trigger' } },
                  { value: 'deadzone', label: t('nav.deadzone', '死区设置'), buttonProps: { 'data-subtab': 'deadzone' } },
                  { value: 'switch', label: t('nav.switch', '轴体设置'), buttonProps: { 'data-subtab': 'switch' } },
                ]}
              />

              <div
                data-glass="capsule"
                className="af-lg-capsule px-3 py-1 rounded-[var(--radius-pill)] text-[12px] text-[var(--text-secondary)] font-medium truncate min-w-0"
              >
                {t('trigger.currentMode', '当前模式')}: <strong className="text-[var(--text-primary)]">{
                  triggerSubTab === 'trigger' ? t('trigger.modeTriggerRT', '触发行程与快速重置 (RT)') :
                  triggerSubTab === 'deadzone' ? t('trigger.modeDeadzone', '上下极限死区调节') :
                  triggerSubTab === 'spaceLayout' ? t('trigger.modeSpaceLayout', '空格分裂 / 整体布局') :
                  t('trigger.modeSwitches', '3D 机械轴体校准指派')
                }</strong>
              </div>
            </div>
          )}

          {/* 下半部分：动态 Tab 内容（双层防闪烁过渡引擎） */}
          <div ref={pageStageRef} className="af-page-stage flex-1 min-h-0 w-full flex flex-col bg-transparent">
            <div ref={pageVeilRef} className="af-stage-veil" aria-hidden="true" />
            <div ref={pageSheenRef} className="af-stage-sheen" aria-hidden="true" />
            {renderedPageKeys.map((pageKey) => (
              <div
                key={pageKey}
                data-page-key={pageKey}
                ref={(el) => {
                  if (el) pageLayerRefs.current.set(pageKey, el);
                  else pageLayerRefs.current.delete(pageKey);
                }}
                className="af-page-layer bg-transparent"
              >
              <div className="af-page-spring-rise-host flex flex-col flex-1 min-h-0 h-full w-full">
          {pageKey === 'lighting' && (
            <LightingTab
              currentMode={lightingMode}
              onModeChange={setLightingMode}
              lightingSubTabs={sparklinkLightingSubTabs}
              activeLightingSubTab={sparklinkLightingSubTab}
              onActiveLightingSubTabChange={setSparklinkLightingSubTab}
              renderLightingSubTab={(sub) => {
                const SubComp = sub?.Component;
                if (!SubComp) return null;
                return (
                  <SubComp
                    deviceKey={sparklinkDeviceKey}
                    deviceSummary={sparklinkDeviceSummary}
                    host={sub.host}
                    capabilityBus={capabilityBus}
                    slot={sub}
                    physicalLayout={ACTIVE_LAYOUT}
                    spaceLedCount={spaceMultiLampEnabled ? 5 : 0}
                  />
                );
              }}
              selectStaticColor={selectStaticColor}
              onSelectStaticColorChange={(idx, hex) => {
                setSelectStaticColor(idx);
                if (hex) setCurrentLightingColor(hex);
              }}
              brightness={lightingBrightness}
              onBrightnessChange={setLightingBrightness}
              speed={lightingSpeed}
              onSpeedChange={setLightingSpeed}
              lightingDirection={lightingDirection}
              onLightingDirectionChange={handleLightingDirectionChange}
              lightEnabled={isLightingOn}
              onLightEnabledChange={handleMasterLightSwitch}
              onCustomColorChange={setCurrentLightingColor}
              customKeyColors={customKeyColors}
              onClearCustomKeyColors={() => {
                if (Object.keys(customKeyColorsRef.current || {}).length === 0) return;
                customKeyColorsRef.current = {};
                setCustomKeyColors({});
                syncLightingToHardware({}, true);
              }}
              lightingAreas={lightingAreas}
              decorateConfig={decorateConfig}
              hasDecorateLighting={hasDecorateLighting}
              isDoubleLight={isDoubleLight}
              topLightEnabled={topLightEnabled}
              onTopLightEnabledChange={handleTopLightSwitch}
              bottomLightEnabled={bottomLightEnabled}
              onBottomLightEnabledChange={handleBottomLightSwitch}
              lightingLinked={lightingLinked}
              onLightingLinkedChange={handleLightingLinkedToggle}
              decorateColors={decorateColors}
              onDecorateColorsChange={setDecorateColors}
              onSyncDecorate={async (entries) => {
                const ok = await keyboardService.setDecorateCustom(1, decorateConfig.rows || 1, decorateConfig.cols || bottomLedCount, entries, bottomLedCount);
                if (!ok) addToast({ message: '装饰灯下发失败，请检查连接。', type: 'warning' });
              }}
              spaceMultiLampEnabled={spaceMultiLampEnabled}
              onToggleSpaceMultiLamp={() => setSpaceMultiLampEnabled((prev) => !prev)}
              onSetSpaceLampColor={handleSetSpaceLampColor}
              onClearSpaceLamp={handleClearSpaceLamp}
              onSetAllSpaceLamps={handleSetAllSpaceLamps}
              onRainbowSpaceLamps={handleRainbowSpaceLamps}
              onClearAllSpaceLamps={handleClearAllSpaceLamps}
              activeLightingArea={activeLightingArea}
              onActiveLightingAreaChange={setActiveLightingArea}
              stripMode={stripMode}
              onStripModeChange={setStripMode}
              stripBrightness={stripBrightness}
              onStripBrightnessChange={setStripBrightness}
              stripSpeed={stripSpeed}
              onStripSpeedChange={setStripSpeed}
              stripDirection={stripDirection}
              onStripDirectionChange={setStripDirection}
              stripLightEnabled={stripLightEnabled}
              onStripLightEnabledChange={setStripLightEnabled}
              stripStaticColor={stripStaticColor}
              onStripStaticColorChange={(idx, hex) => {
                setStripStaticColor(idx);
                if (hex) setCurrentLightingColor(hex);
              }}
              bottomLedCount={bottomLedCount}
              onApplyAllKeyColor={(color) => {
                const allColors = {};
                ACTIVE_LAYOUT.forEach(row => row.forEach(k => {
                  allColors[k.id] = color;
                }));
                [1, 2, 3, 4, 5].forEach(i => {
                  allColors[`Space_${i}`] = color;
                });
                customKeyColorsRef.current = allColors;
                setCustomKeyColors(allColors);
                // 官网双层动画规范：自定义涂色作为 Layer 1 叠加作用于当前动效模式上，严禁强切为 mode 20！
                syncLightingToHardware(allColors, true);
                if (keyboardService.connected) {
                  const effectiveOpen = !isLightingOn ? 'Close' : (isDoubleLight ? ((topLightEnabled && bottomLightEnabled) ? 'Open' : topLightEnabled ? 'OpenUp' : 'OpenDown') : 'Open');
                  keyboardService.setLightingBase('Keyboard', lightingMode, lightingBrightness, lightingSpeed, isDoubleLight ? 'DoubleLighting' : 'SingleLighting', {
                    open: effectiveOpen,
                    selectStaticColor,
                  });
                }
              }}
              onSetAllStrip={handleSetAllStrip}
              onRainbowStrip={handleRainbowStrip}
              onClearAllStrip={handleClearAllStrip}
              isLiveHwLightingSync={isLiveHwLightingSync}
              onToggleLiveHwLightingSync={handleToggleLiveHwLightingSync}
              isConnected={isConnected}
            />
          )}
          {pageKey === 'keybinds' && (
            <KeybindsTab 
              selectedKeys={selectedKeys} 
              activeLayer={activeKeybindLayer}
              onLayerChange={setActiveKeybindLayer}
              onAssignKey={(newKeyItem) => {
                handleAssignKeyToSpecificKeys(Array.from(selectedKeys), newKeyItem);
              }}
              onResetLayer={async () => {
                if (keyboardService.connected) {
                  try {
                    await keyboardService.restoreFactory('Layout');
                  } catch (err) {}
                }
                setCustomKeyMappings(prev => {
                  const next = { ...prev, [activeKeybindLayer]: {} };
                  if (currentDeviceScopeKey) {
                    try {
                      localStorage.setItem(`sparklink_custom_key_mappings_${currentDeviceScopeKey}`, JSON.stringify(next));
                    } catch (err) {}
                  }
                  return next;
                });
                if (keyboardService.connected) {
                  await syncBoardKeyLayoutToUi(activeKeybindLayer);
                }
              }}
            />
          )}
          {pageKey === 'advanced' && (
            <AdvancedTab
              deviceScopeKey={currentDeviceScopeKey}
              socdKeys={socdKeys}
              onSocdKeysChange={handleSocdKeysChange}
              layout={ACTIVE_LAYOUT}
              selectedKeyFromApp={Array.from(selectedKeys)[selectedKeys.size - 1] || null}
              lastVirtualKeyClick={lastAdvancedKeyClick}
              onConfiguredKeysChange={(list) => {
                setConfiguredHigherKeys(list);
                if (currentDeviceScopeKey) {
                  try {
                    localStorage.setItem(`sparklink_configured_higher_keys_${currentDeviceScopeKey}`, JSON.stringify(list));
                  } catch (e) {}
                }
              }}
              hwKeyCoords={hwKeyCoords}
              findHwCoords={findHwCoords}
            />
          )}
          {pageKey === 'macro' && (
            <MacroTab />
          )}
          {pageKey === 'performance' && (
            <PerformanceTab 
              pollingRate={pollingRate} 
              onPollingRateChange={setPollingRate} 
              deviceProfile={deviceProfile}
              isConnected={isConnected}
              deadzone={deadzone}
              bottomDeadzone={bottomDeadzone}
              stabilityModeEnabled={stabilityModeEnabled}
              onApplyStabilityDeadzone={handleApplyStabilityDeadzone}
              rtStabilityEnabled={rtStabilityEnabled}
              rtStabilityValue={rtStabilityValue}
              onApplyRtStability={handleApplyRtStability}
              onOpenUsb3Prompt={() => setShowUsb3DriverModal(true)}
            />
          )}
          {pageKey === 'settings' && (
            <SettingsTab 
              pollingRate={pollingRate} 
              onPollingRateChange={setPollingRate} 
              deviceProfile={deviceProfile}
              hardwareInfo={hardwareInfo}
              hardwareFeatures={hardwareFeatures}
              device={device}
              onOpenDevLab={() => setShowDevLabModal(true)}
            />
          )}
          {pageKey === 'profiles' && (
            <ProfileManagerTab 
              deviceScope={currentDeviceScopeKey}
              activeBoardSlot={activeBoardSlot}
              onSwitchBoardSlot={handleSwitchBoardSlot}
              currentKeyboardParams={{
                actuationPoint,
                rtEnabled,
                rtPress: rtPressPrecision === '0.001mm' ? 0.001 : rtPressPrecision === '0.005mm' ? 0.005 : parseFloat(rtPressPrecision) || 0.01,
                rtRelease: rtReleasePrecision === '0.001mm' ? 0.001 : rtReleasePrecision === '0.005mm' ? 0.005 : parseFloat(rtReleasePrecision) || 0.01,
                initialDeadzone: deadzone,
                bottomDeadzone,
                shakeFilter,
                pollingRate,
                furyMode,
                currentAxis
              }}
              currentFullProfile={{
                params: {
                  actuationPoint,
                  rtEnabled,
                  rtPress: rtPressPrecision === '0.001mm' ? 0.001 : rtPressPrecision === '0.005mm' ? 0.005 : parseFloat(rtPressPrecision) || 0.01,
                  rtRelease: rtReleasePrecision === '0.001mm' ? 0.001 : rtReleasePrecision === '0.005mm' ? 0.005 : parseFloat(rtReleasePrecision) || 0.01,
                  initialDeadzone: deadzone,
                  bottomDeadzone,
                  shakeFilter,
                  pollingRate,
                  furyMode,
                  continuousRt,
                  antiGhosting,
                  currentAxis
                },
                perKeyPerformances,
                perKeySwitches,
                customKeyMappings,
                higherKeys: {
                  configuredHigherKeys,
                  socdKeys
                },
                lightingConfig: {
                  isLightingOn,
                  lightingMode,
                  selectStaticColor,
                  lightingBrightness,
                  lightingSpeed,
                  lightingDirection,
                  currentLightingColor,
                  customKeyColors
                },
                macros: macroService.getAllMacros()
              }}
              onApplyProfileToHardware={handleApplyProfileToHardware}
              isConnected={isConnected}
              deviceProfile={deviceProfile}
              layout={ACTIVE_LAYOUT}
              slotAliases={boardSlotAliases}
              onRenameSlot={handleRenameBoardSlot}
              slotRemarks={boardSlotRemarks}
              onUpdateSlotRemark={handleUpdateSlotRemark}
              autoSwitchConfig={autoSwitchConfig}
              onOpenAutoSwitch={openAutoSwitchPage}
            />
          )}

          {/* 触发设置分支：轴体设置 (截屏 1, 2, 3，平铺式子页面) */}
          {pageKey === 'trigger:switch' && (
            <SwitchSettingTab
              currentAxis={currentAxis}
              deviceProfile={deviceProfile}
              selectedKeysCount={selectedKeys.size}
              keyCount={KEY_COUNT}
              allAxes={axisList}
              primaryAxisKeyword={deviceProfile?.defaultAxis || '神马'}
              primaryAxisBadge='出厂标配'
              onSelectAxis={async (sw) => {
                if (selectedKeys.size === 0) {
                  addToast({
                    message: t('switches.selectKeysFirstTip', '请先在上方键盘选中需要更换轴体的按键，再点击轴体分配！'),
                    type: 'warning',
                  });
                  return;
                }

                const safeTravel = Number(sw.maxTravel || sw.travel || 3.50);
                const normalized = {
                  ...sw,
                  travel: safeTravel,
                  maxTravel: safeTravel,
                  recommendedAP: Number(sw.recommendedAP || (safeTravel > 3.0 ? 0.35 : 0.30)),
                  minActuationPoint: Number(sw.minActuationPoint || 0.05),
                };

                const targetKeys = [...selectedKeys];
                const isAllKeys = targetKeys.length >= KEY_COUNT;

                // 检查是否在当前机型出厂认证列表中
                const isFactorySupported = !deviceProfile?.isolateSwitches || !Array.isArray(deviceProfile.supportedSwitches) || deviceProfile.supportedSwitches.length === 0 || deviceProfile.supportedSwitches.some((name) => {
                  const cleanName = name.toLowerCase().replace(/\s+/g, '');
                  const targetName = (sw.name || '').toLowerCase().replace(/\s+/g, '');
                  const targetShort = (sw.shortName || '').toLowerCase().replace(/\s+/g, '');
                  return cleanName === targetName || cleanName === targetShort || targetName.includes(cleanName) || cleanName.includes(targetName);
                });

                if (!isFactorySupported) {
                  // 允许写入非原厂支持轴体，但弹出强力二次警告确认弹窗！
                  setPendingNonFactorySwitch({ sw, normalized, targetKeys, isAllKeys });
                  setShowNonFactorySwitchConfirmModal(true);
                  return;
                }

                // 出厂官方认证轴体，直接应用写入
                await executeApplyAxisToKeys(normalized, targetKeys, isAllKeys);
              }}
            />
          )}

          {/* 触发设置分支：死区设置 */}
          {pageKey === 'trigger:deadzone' && (
            <DeadzoneSettingTab
              initialDeadzone={deadzone}
              bottomDeadzone={bottomDeadzone}
              selectedKeysCount={selectedKeys.size}
              onDeadzoneChange={(d) => {
                notifyUserManualEdit();
                setDeadzone(d.initialDeadzone);
                setBottomDeadzone(d.bottomDeadzone);
                if (stabilityModeEnabledRef.current) {
                  try {
                    const sk = currentDeviceScopeKey || deviceProfile?.id || deviceProfile?.model || 'default';
                    localStorage.setItem(
                      `sparklink_stability_logical_dz_${sk}`,
                      JSON.stringify({
                        top: Number(Number(d.initialDeadzone).toFixed(3)),
                        bottom: Number(Number(d.bottomDeadzone).toFixed(3)),
                      })
                    );
                  } catch (e) {}
                }
                if (rtStabilityRef.current?.enabled) {
                  try {
                    const sk = currentDeviceScopeKey || deviceProfile?.id || deviceProfile?.model || 'default';
                    const key = `sparklink_rt_stability_logical_${sk}`;
                    const prevSnap = JSON.parse(localStorage.getItem(key) || '{}');
                    localStorage.setItem(
                      key,
                      JSON.stringify({
                        ...prevSnap,
                        top: Number(Number(d.initialDeadzone).toFixed(3)),
                        bottom: Number(Number(d.bottomDeadzone).toFixed(3)),
                      })
                    );
                  } catch (e) {}
                }
              }}
            />
          )}

          {/* 触发设置分支：空格布局（分裂空格 / 整空格切换） */}
          {pageKey === 'trigger:spaceLayout' && (
            <SpaceLayoutTab
              spaceMode={spaceMode}
              segments={splitSpaceSegments || 3}
              supported={isSplitSpaceDevice}
              onBack={() => setTriggerSubTab('trigger')}
              onChangeSpaceMode={(mode) => {
                handleChangeSpaceMode(mode);
                // 切换布局后按新的键位映射重新回读一次硬件，保证面板显示的是真实电气位参数
                setTimeout(() => refreshHardwarePerKeySwitchesRef.current?.(false), 420);
              }}
            />
          )}

          {/* 触发设置分支：默认触发设置 (AP + RT) */}
          {pageKey === 'trigger:trigger' && (
            <div data-glass="panel" className="panel-operation panel-operation-bottom af-lg-panel flex-1">
              <div className="operation-columns">
              
              {/* 1. 设置触发行程 (AP) - 紧凑高完成度无滚动条布局 */}
              <div 
                data-lg3-surface={isLg3 ? 'inset' : undefined}
                className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3 flex flex-col justify-between`}
                style={{ flex: '1.3 1 0', minWidth: '310px' }}
                onPointerDownCapture={() => setParamPreviewMode('ap')}
              >
                <div className="flex flex-col flex-1 min-h-0">
                  {/* 顶部标题栏 */}
                  <div className="flex items-center justify-between mb-2 shrink-0">
                    <div>
                      <h3 className="text-[13px] font-bold text-[var(--text-primary)] flex items-center">
                        <Crosshair className="w-4 h-4 mr-1 text-[var(--info-color)]" />
                        {t('trigger.setAp', '设置触发行程 (AP)')}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] font-medium leading-tight">{t('trigger.setApDesc', '为所选按键设置物理触发点')}</p>
                    </div>
                    <span className="text-xs font-mono font-bold text-[var(--info-color)] bg-[var(--primary-04)] px-2.5 py-0.5 rounded border border-[var(--primary-15)]">
                      {formatStrokeVal(actuationPoint, 0.40)} mm
                    </span>
                  </div>

                  {/* 轴体快捷切换与校准行 (参考图一：选择轴体 [下拉] + 校准按钮) */}
                  <div
                    className={
                      isLg3
                        ? 'flex items-center justify-between gap-1.5 py-1.5 mb-2 shrink-0'
                        : 'flex items-center justify-between gap-1.5 px-2.5 py-1.5 mb-2 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] shrink-0'
                    }
                  >
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <span className="text-xs text-[var(--text-secondary)] shrink-0 font-medium">{t('trigger.selectSwitch', '选择轴体:')}</span>
                      <button
                        type="button"
                        onClick={() => setTriggerSubTab('switch')}
                        className="text-xs font-bold text-[var(--text-primary)] hover:text-[var(--primary-color)] flex items-center gap-1 truncate cursor-pointer transition"
                        title={t('trigger.selectSwitch', '选择轴体')}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary-color)] shrink-0"></span>
                        <span className="truncate max-w-[110px]">{currentAxis?.name || (deviceProfile?.defaultAxis || '神马轴')}</span>
                        <ChevronDown className="w-3 h-3 text-[var(--text-secondary)] shrink-0" />
                      </button>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          notifyUserManualEdit();
                          setParamPreviewMode('ap');
                          const rec = Number(currentAxis?.recommendedAP || 0.40);
                          setActuationPoint(rec);
                          addToast({ message: `${t('trigger.restoreRecommended', '已恢复推荐触发行程')}: ${rec}mm`, type: 'info' });
                        }}
                        className="af-press text-xs px-2.5 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] font-medium transition-colors cursor-pointer"
                        title={t('trigger.restoreRecommended', '恢复推荐触发行程')}
                      >
                        {t('trigger.restoreRecommended', '恢复推荐')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCalibrateModal(true)}
                        className="af-press text-xs px-2.5 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] font-medium transition-colors cursor-pointer flex items-center"
                        title={t('calibration.title', '开启键盘全键霍尔电压与行程极值校准')}
                      >
                        <RotateCcw className="w-3 h-3 mr-1 text-[var(--accent-color)]" />
                        {t('trigger.calibrate', '校准')}
                      </button>
                    </div>
                  </div>

                  {/* 轴体剖面图 + 竖向行程滑块 + 可拖动/可键盘输入数值标签 (116px 黄金比例，完全消除重叠并1:1对齐官方UI) */}
                  {isLg3 && <HairlineDivider inset={false} className="mb-2" />}
                  <div
                    className={
                      isLg3
                        ? 'flex-1 flex flex-col justify-between px-1 pt-1 pb-1.5 overflow-visible min-h-[146px]'
                        : 'flex-1 flex flex-col justify-between px-3 pt-2 pb-2 bg-[var(--surface-elevated)] rounded-[var(--radius-in-card-10)] border border-[var(--border-hairline)] overflow-visible min-h-[146px]'
                    }
                  >
                    <div className="flex items-center justify-between mb-1 shrink-0">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">{t('trigger.travelRange', '行程范围')}</span>
                      <span className="text-xs text-[var(--text-secondary)] font-mono">
                        {(Number(minActuationPoint || 0.05)).toFixed(minActuationPoint < 0.01 ? 3 : 2)} ~ {(Number(currentAxis?.maxTravel || currentAxis?.travel || 3.50)).toFixed(2)}mm
                      </span>
                    </div>
                    <div className="flex-1 flex items-center justify-center my-auto py-1">
                      <VerticalTravelSlider
                        value={actuationPoint}
                        max={Number(currentAxis?.maxTravel || currentAxis?.travel || 3.50)}
                        min={minActuationPoint}
                        step={activeActuationStep}
                        height={116}
                        showSwitchIllustration={true}
                        ariaLabel={`${currentAxis?.name || '磁轴'} 触发行程`}
                        onChange={(v) => {
                          notifyUserManualEdit();
                          setParamPreviewMode('ap');
                          setActuationPoint(v);
                        }}
                        onChangeEnd={(v) => {
                          addToast({
                            message: `${t('trigger.actuationPoint', '触发行程')}: ${Number(v).toFixed(minActuationPoint < 0.01 ? 3 : 2)} mm`,
                            type: 'success',
                            duration: 1800,
                          });
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* 底部提示文本 (留足安全间距，彻底杜绝重叠) */}
                <div className="mt-2 pt-1 flex items-center justify-between text-xs font-medium shrink-0 select-none">
                  {selectedKeys.size > 0 ? (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                      {t('common.keysSelected', { count: selectedKeys.size })}
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-secondary)] font-medium flex items-center">
                      {t('trigger.unselectedKeyPreviewTip', '未选按键 (拖动仅手感预览，选中后生效)')}
                    </span>
                  )}
                  <button 
                    type="button"
                    onClick={() => {
                      if (selectedKeys.size === 0) {
                        addToast({ message: t('keyRemap.noKeySelectedTip', '请先在上方键盘选中需要恢复推荐行程的按键！'), type: 'info' });
                        return;
                      }
                      notifyUserManualEdit();
                      setParamPreviewMode('ap');
                      const recAP = Number(currentAxis?.recommendedAP || 0.40);
                      setActuationPoint(recAP);
                      const activeSelected = selectedKeysRef.current || selectedKeys;
                      writePerformanceToKeys({ normalPress: recAP, rtFirstTouch: recAP }, '推荐触发行程', Array.from(activeSelected));
                    }} 
                    className="text-xs text-[var(--info-color)] font-semibold hover:underline cursor-pointer"
                  >
                    {t('trigger.restoreRecommendedVal', { val: (Number(currentAxis?.recommendedAP || 0.40)).toFixed(2) })}
                  </button>
                </div>
              </div>

              {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

              {/* 2. 快速触发 (RT) */}
              <div 
                data-lg3-surface={isLg3 ? 'inset' : undefined}
                className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3 flex flex-col`}
                onPointerDownCapture={() => setParamPreviewMode('rt')}
              >
                <div className="flex flex-col flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar pr-1">
                  <div className="flex items-center justify-between mb-2 shrink-0">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-xs font-bold text-[var(--text-primary)] flex items-center">
                        <Zap className="w-3.5 h-3.5 mr-1.5 text-[var(--info-color)]" />
                        {t('trigger.rtDynamicReset', '快速触发 (RT) 动态重置')}
                      </h3>
                    </div>

                    <Switch
                      size="sm"
                      checked={rtEnabled}
                      onChange={(nextEnabled) => {
                        notifyUserManualEdit();
                        setParamPreviewMode('rt');
                        setRtEnabled(nextEnabled);
                        if (nextEnabled) {
                          const fallback = minRtPress > 0 ? minRtPress : (furyMode ? 0.005 : 0.01);
                          if (!rtPress || rtPress <= 0) {
                            setRtPress(fallback);
                          }
                          if (!rtRelease || rtRelease <= 0) {
                            setRtRelease(minRtRelease > 0 ? minRtRelease : fallback);
                          }
                        }
                      }}
                    />
                  </div>

                  {/* 输入调节区：撑满剩余高度并居中自适应，消除空洞且防重叠。未开启 RT 时整体禁用并置灰 */}
                  {/* 输入调节区：紧凑流式排布，彻底消除重叠。未开启 RT 时整体禁用并置灰 */}
                  <div className={`flex flex-col ${isLg3 ? 'gap-2.5' : 'gap-1.5'} py-0.5 shrink-0 transition-opacity ${!rtEnabled ? 'opacity-50' : 'opacity-100'}`}>
                    <div
                      className={
                        isLg3
                          ? 'py-1'
                          : 'px-2.5 py-2 bg-[var(--surface-elevated)] rounded-[var(--radius-in-card-10)] border border-[var(--border-hairline)]'
                      }
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-[12px] font-semibold ${!rtEnabled ? 'text-[var(--text-disabled)]' : 'text-[var(--text-secondary)]'}`}>
                          {t('trigger.pressSensitivity', '按下灵敏度 (触发点)')}
                        </span>
                        <InlineNumberBadge
                          value={rtPress > 0 ? rtPress : (minRtPress || (furyMode ? 0.005 : 0.01))}
                          disabled={!rtEnabled}
                          onChange={(v) => {
                            if (!rtEnabled) return;
                            notifyUserManualEdit();
                            setParamPreviewMode('rt');
                            const safeV = Math.max(minRtPress || 0.001, v);
                            setRtPress(safeV);
                            addToast({ message: `${t('trigger.pressSensitivity', '按下灵敏度')}: ${safeV} mm`, type: 'success' });
                          }}
                          min={minRtPress}
                          max={2.0}
                          precision={minRtPress < 0.01 ? 3 : (minRtPress < 0.1 ? 2 : 1)}
                          unit="mm"
                          badgeClass="text-emerald-600 bg-emerald-50 border-emerald-200"
                        />
                      </div>
                      <Slider
                        variant="hybrid"
                        tone="emerald"
                        disabled={!rtEnabled}
                        min={minRtPress}
                        max={2.0}
                        step={activePressStep}
                        value={rtPress > 0 ? rtPress : (minRtPress || (furyMode ? 0.005 : 0.01))}
                        aria-label={t('trigger.pressSensitivity', '按下灵敏度 (触发点)')}
                        onChange={(val) => {
                          notifyUserManualEdit();
                          setParamPreviewMode('rt');
                          const num = Number(val);
                          setRtPress(Math.max(minRtPress || 0.001, Number.isNaN(num) ? 0.01 : num));
                        }}
                        onChangeEnd={(val) => {
                          const safeV = Math.max(minRtPress || 0.001, Number(val) || 0.01);
                          addToast({
                            message: `${t('trigger.pressSensitivity', '按下灵敏度')}: ${safeV} mm`,
                            type: 'success',
                            duration: 1800,
                          });
                        }}
                      />
                      <div className="flex justify-between text-[10px] font-mono text-[var(--text-disabled)] mt-0.5">
                        <span>{(Number(minRtPress || 0.01)).toFixed(minRtPress < 0.01 ? 3 : (minRtPress < 0.1 ? 2 : 1))}mm</span>
                        <span>2.000mm</span>
                      </div>
                    </div>

                    {isLg3 && <HairlineDivider inset={false} />}
                    <div
                      className={
                        isLg3
                          ? 'py-1'
                          : 'px-2.5 py-2 bg-[var(--surface-elevated)] rounded-[var(--radius-in-card-10)] border border-[var(--border-hairline)]'
                      }
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-[12px] font-semibold ${!rtEnabled ? 'text-[var(--text-disabled)]' : 'text-[var(--text-secondary)]'}`}>
                          {t('trigger.releaseSensitivity', '抬起灵敏度 (急停重置)')}
                        </span>
                        <InlineNumberBadge
                          value={rtRelease > 0 ? rtRelease : (minRtRelease || (furyMode ? 0.005 : 0.01))}
                          disabled={!rtEnabled}
                          onChange={(v) => {
                            if (!rtEnabled) return;
                            notifyUserManualEdit();
                            setParamPreviewMode('rt');
                            const safeV = Math.max(minRtRelease || 0.001, v);
                            setRtRelease(safeV);
                            addToast({ message: `${t('trigger.releaseSensitivity', '抬起灵敏度')}: ${safeV} mm`, type: 'success' });
                          }}
                          min={minRtRelease}
                          max={2.0}
                          precision={minRtRelease < 0.01 ? 3 : (minRtRelease < 0.1 ? 2 : 1)}
                          unit="mm"
                          badgeClass="text-[var(--info-color)] bg-[var(--primary-04)] border-[var(--primary-15)]"
                        />
                      </div>
                      <Slider
                        variant="hybrid"
                        tone="accent"
                        disabled={!rtEnabled}
                        min={minRtRelease}
                        max={2.0}
                        step={activeReleaseStep}
                        value={rtRelease > 0 ? rtRelease : (minRtRelease || (furyMode ? 0.005 : 0.01))}
                        aria-label={t('trigger.releaseSensitivity', '抬起灵敏度 (急停重置)')}
                        onChange={(val) => {
                          notifyUserManualEdit();
                          setParamPreviewMode('rt');
                          const num = Number(val);
                          setRtRelease(Math.max(minRtRelease || 0.001, Number.isNaN(num) ? 0.01 : num));
                        }}
                        onChangeEnd={(val) => {
                          const safeV = Math.max(minRtRelease || 0.001, Number(val) || 0.01);
                          addToast({
                            message: `${t('trigger.releaseSensitivity', '抬起灵敏度')}: ${safeV} mm`,
                            type: 'success',
                            duration: 1800,
                          });
                        }}
                      />
                      <div className="flex justify-between text-[10px] font-mono text-[var(--text-disabled)] mt-0.5">
                        <span>{(Number(minRtRelease || 0.01)).toFixed(minRtRelease < 0.01 ? 3 : (minRtRelease < 0.1 ? 2 : 1))}mm</span>
                        <span>2.000mm</span>
                      </div>
                    </div>

                    {/* 连续快速触发 —— AE64-MAX 专属（0.04 固件起支持） */}
                    {canContinuousRt && (
                      <>
                        {isLg3 && <HairlineDivider inset={false} />}
                        <div
                          className={`${
                            isLg3
                              ? 'py-1.5 flex items-center justify-between gap-2 transition-opacity'
                              : 'px-2.5 py-1.5 bg-[var(--surface-elevated)] rounded-[var(--radius-in-card-10)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 transition-opacity'
                          } ${!rtEnabled ? 'opacity-40' : 'opacity-100'}`}
                        >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <label htmlFor="trigger-continuous-rt-switch" className={`text-[11.5px] font-semibold text-[var(--text-secondary)] truncate ${!rtEnabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>{t('trigger.continuousRt', '连续快速触发')}</label>
                            <span
                              className="text-[9.5px] font-mono text-[var(--info-color)] bg-[var(--primary-04)] px-1 py-0.2 rounded border border-[var(--primary-15)] shrink-0 whitespace-nowrap"
                              title="官方标准 PerformanceTriggerMode 协议: 开启时向硬件下发 RT(0x01)，关闭时下发 IntervalRT(0x02)，与官网驱动 100% 实时同步"
                            >
                              {t('trigger.continuousRtBadge', '固件 ≥ 0.04')}
                            </span>
                          </div>
                          <span className="text-[10.5px] text-[var(--text-disabled)] block truncate mt-0.5">
                            {t('trigger.continuousRtDesc', 'RT 行程中也支持连续快速触发')}
                          </span>
                        </div>
                        <Switch
                          id="trigger-continuous-rt-switch"
                          size="sm"
                          disabled={!rtEnabled}
                          checked={continuousRt}
                          aria-label={t('trigger.continuousRt', '连续快速触发')}
                          onChange={(nextChecked) => {
                            notifyUserManualEdit();
                            setParamPreviewMode('rt');
                            setContinuousRt(nextChecked);
                          }}
                        />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* 底部提示文本 (带细微顶边线，杜绝与上方卡片重合) */}
                {isLg3 && <HairlineDivider inset={false} className="mt-auto" />}
                <div className={`${isLg3 ? 'pt-2' : 'mt-auto pt-2 border-t border-[var(--border-color)]/60'} flex items-center justify-between gap-2 text-xs font-medium shrink-0 select-none`}>
                  <span className={`text-xs font-bold flex items-center truncate ${
                    rtEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-disabled)]'
                  }`}>
                    {rtEnabled && <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500 shrink-0" />}
                    {rtEnabled 
                      ? (selectedKeys.size > 0 ? t('trigger.rtEnabledForKeys', { count: selectedKeys.size }) : t('trigger.rtReadyUnselected', '快速触发 (RT) 就绪 (未选按键)')) 
                      : t('trigger.rtDisabled', '快速触发 (RT) 已关闭')}
                  </span>
                  {canContinuousRt ? (
                    <span
                      className={`shrink-0 font-semibold text-xs ${rtEnabled && continuousRt ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-[var(--text-disabled)]'}`}
                    >
                      {continuousRt ? t('trigger.continuousRtOn', '连续RT已开启') : t('trigger.continuousRtOff', '连续RT已关闭')}
                    </span>
                  ) : (
                    <span className={`font-mono text-xs ${rtEnabled ? 'text-[var(--text-secondary)]' : 'text-[var(--text-disabled)]'}`}>
                      {rtEnabled ? t('common.ready', '就绪') : t('common.disabled', '未开启')}
                    </span>
                  )}
                </div>
              </div>

              {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

              {/* 3. 高级设置 (100% 对齐用户图二 media_1791893177332_3893908a.png：跳转死区设置专属页 + 狂暴模式2.0与RT精度单选) */}
              <div
                data-lg3-surface={isLg3 ? 'inset' : undefined}
                className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-3 flex flex-col justify-between`}
              >
                <div className={`flex flex-col flex-1 min-h-0 ${isLg3 ? 'space-y-2' : 'space-y-1'} overflow-y-auto overflow-x-hidden custom-scrollbar pr-1`}>
                  {/* 标题 */}
                  <div className="shrink-0 mb-0.5">
                    <h3 className="text-[13px] font-bold text-[var(--text-primary)]">
                      {t('trigger.advancedSettings', '高级设置')}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-tight">
                      {t('trigger.advancedSettingsDesc', '自定义按键的死区与灵敏度精度')}
                    </p>
                  </div>

                  {isLg3 ? <HairlineDivider inset={false} /> : <div className="border-t border-[var(--border-color)] shrink-0" />}

                  {/* 第一项：死区设置 (点击整行或右侧按钮直接跳转至死区专属设置页面) */}
                  <div 
                    onClick={() => setTriggerSubTab('deadzone')}
                    className="flex items-center justify-between py-1 px-1.5 rounded-[var(--radius-control)] hover:bg-[var(--surface-elevated)] cursor-pointer transition group shrink-0"
                    title={t('trigger.deadzoneSetting', '死区设置')}
                  >
                    <span className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--primary-color)] transition">
                      {t('trigger.deadzoneSetting', '死区设置')}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTriggerSubTab('deadzone');
                      }}
                      className="flex items-center space-x-1.5 text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--primary-color)] px-2.5 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] group-hover:border-[var(--primary-color)]/30 transition shadow-2xs cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>{t('trigger.settingBtn', '设置')}</span>
                    </button>
                  </div>

                  {isLg3 ? <HairlineDivider inset={false} /> : <div className="border-t border-[var(--border-color)] shrink-0" />}

                  {/* 第一·二项：空格布局 (仅分裂空格机型显示，点击跳转专属子页) */}
                  {isSplitSpaceDevice && (
                    <>
                      <div
                        onClick={() => setTriggerSubTab('spaceLayout')}
                        className="flex items-center justify-between py-1 px-1.5 rounded-[var(--radius-control)] hover:bg-[var(--surface-elevated)] cursor-pointer transition group shrink-0"
                        title={t('trigger.spaceLayoutTitle', '空格布局')}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--primary-color)] transition">
                            {t('trigger.spaceLayoutTitle', '空格布局')}
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)] leading-tight truncate">
                            {spaceMode === 'standard'
                              ? t('trigger.spaceWhole', '标准整空格')
                              : t('trigger.spaceSplit', '拆分空格')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTriggerSubTab('spaceLayout');
                          }}
                          className="flex items-center space-x-1.5 text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--primary-color)] px-2.5 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] group-hover:border-[var(--primary-color)]/30 transition shadow-2xs cursor-pointer shrink-0"
                        >
                          <Settings2 className="w-3.5 h-3.5" />
                          <span>{t('trigger.settingBtn', '设置')}</span>
                        </button>
                      </div>

                      {isLg3 ? <HairlineDivider inset={false} /> : <div className="border-t border-[var(--border-color)] shrink-0" />}
                    </>
                  )}

                  {/* 第三项：高性能模式 与 RT 精度单选组 */}
                  <div className="flex flex-col shrink-0 min-w-0">
                    <div className="flex items-center justify-between mb-0.5 shrink-0">
                      <div className="flex items-center space-x-1">
                        <span className="text-[13px] font-bold text-[var(--text-primary)]">{t('trigger.furyModeTitle', '高性能模式')}</span>
                        <FloatingTooltip
                          width={232}
                          interactive
                          content={t('trigger.furyModeDesc', '开启后提供 0.001mm 极限微行程采样，发挥霍尔传感极致性能。')}
                        >
                          <span className="inline-flex items-center cursor-pointer">
                            <HelpCircle className="w-3.5 h-3.5 text-[var(--text-disabled)] hover:text-[var(--text-secondary)]" />
                          </span>
                        </FloatingTooltip>
                      </div>
                      
                      <Switch
                        size="sm"
                        checked={furyMode}
                        onChange={(nextChecked) => {
                          userDisabledFuryRef.current = !nextChecked;
                          updateFuryMode(nextChecked);
                          addToast({
                            message: nextChecked
                              ? t('trigger.furyOnToast', '高性能模式已开启 (解锁 0.001mm 极限精度)')
                              : t('trigger.furyOffToast', '高性能模式已关闭'),
                            type: nextChecked ? 'success' : 'info',
                          });
                        }}
                      />
                    </div>

                    <p className="text-[11px] leading-tight text-[var(--text-secondary)] mb-1 shrink-0">
                      {t('trigger.furyModeDesc', '开启后提供 0.001mm 极限微行程灵敏度调节。建议更换轴体后执行手动校准')}
                    </p>

                    {/* RT按下精度胶囊组 */}
                    <div className="mb-1 shrink-0 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{t('trigger.rtPressPrecision', 'RT按下精度')}</span>
                        {!furyMode && (
                          <span className="text-[10px] text-amber-500 font-medium">{t('trigger.unlockExtremeHint', '开启高性能模式解锁极限')}</span>
                        )}
                      </div>
                      <SegmentedPill
                        size="sm"
                        ariaLabel={t('trigger.rtPressPrecision', 'RT按下精度')}
                        value={rtPressPrecision}
                        onChange={(prec) => {
                          notifyUserManualEdit();
                          if (isUltraPrecisionTier(prec)) {
                            userDisabledFuryRef.current = false;
                          }
                          setRtPressPrecision(prec);
                          saveRtPrecision('press', prec);
                          addToast({ message: `${t('trigger.rtPressPrecision', 'RT按下精度')}: ${prec}`, type: 'success' });
                        }}
                        className="w-full max-w-full justify-between font-mono [&>button]:px-1.5 [&>button]:flex-1 [&>button]:min-w-0"
                        options={[
                          { value: '0.1mm', label: '0.1mm', disabled: false },
                          { value: '0.01mm', label: '0.01mm', disabled: false },
                          {
                            value: '0.005mm',
                            label: '0.005mm',
                            disabled: !furyMode,
                            title: !furyMode ? t('trigger.unlockExtremeHint', '需打开高性能模式解锁极限精度') : '',
                          },
                          {
                            value: '0.001mm',
                            label: '0.001mm',
                            disabled: !furyMode,
                            title: !furyMode ? t('trigger.unlockExtremeHint', '需打开高性能模式解锁极限精度') : '',
                          },
                        ]}
                      />
                    </div>

                    {/* RT释放精度胶囊组 */}
                    <div className="mb-0.5 shrink-0 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{t('trigger.rtReleasePrecision', 'RT释放精度')}</span>
                        {!furyMode && (
                          <span className="text-[10px] text-amber-500 font-medium">{t('trigger.unlockExtremeHint', '开启高性能模式解锁极限')}</span>
                        )}
                      </div>
                      <SegmentedPill
                        size="sm"
                        ariaLabel={t('trigger.rtReleasePrecision', 'RT释放精度')}
                        value={rtReleasePrecision}
                        onChange={(prec) => {
                          notifyUserManualEdit();
                          if (isUltraPrecisionTier(prec)) {
                            userDisabledFuryRef.current = false;
                          }
                          setRtReleasePrecision(prec);
                          saveRtPrecision('release', prec);
                          addToast({ message: `${t('trigger.rtReleasePrecision', 'RT释放精度')}: ${prec}`, type: 'success' });
                        }}
                        className="w-full max-w-full justify-between font-mono [&>button]:px-1.5 [&>button]:flex-1 [&>button]:min-w-0"
                        options={[
                          { value: '0.1mm', label: '0.1mm', disabled: false },
                          { value: '0.01mm', label: '0.01mm', disabled: false },
                          {
                            value: '0.005mm',
                            label: '0.005mm',
                            disabled: !furyMode,
                            title: !furyMode ? t('trigger.unlockExtremeHint', '需打开高性能模式解锁极限精度') : '',
                          },
                          {
                            value: '0.001mm',
                            label: '0.001mm',
                            disabled: !furyMode,
                            title: !furyMode ? t('trigger.unlockExtremeHint', '需打开高性能模式解锁极限精度') : '',
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="border-t border-[var(--border-color)]/70 shrink-0 my-0.5" />

                  {/* 第三项：防自显开关 (移动至高级设置内，与硬件固件消抖优化实时同步，严格对齐图一与图二) */}
                  <div className="flex items-center justify-between py-1 shrink-0">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[13px] font-bold text-[var(--text-primary)]">{t('trigger.antiGhostSwitch', '防自显优化')}</span>
                      {/* 顶层 Portal 气泡提示，彻底避免卡片裁切与横向溢出 */}
                      <FloatingTooltip
                        open={showAntiGhostingTip}
                        onOpenChange={setShowAntiGhostingTip}
                        width={260}
                        interactive
                        tooltipProps={{ 'data-anti-ghosting-tooltip': 'true' }}
                        content={t('trigger.antiGhostTooltip', '关闭后极限精度下可能会出现按键自显的问题，请谨慎关闭，掉电后会重置为开启状态')}
                      >
                        <button
                          type="button"
                          data-anti-ghosting-info="true"
                          onClick={() => setShowAntiGhostingTip((prev) => !prev)}
                          className="w-4 h-4 rounded-full text-[var(--info-color)] hover:text-[var(--accent-color)] flex items-center justify-center cursor-pointer select-none border-0 p-0 transition-colors"
                          title={t('trigger.antiGhostSwitch', '防自显优化')}
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </FloatingTooltip>
                    </div>

                    <Switch
                      size="sm"
                      checked={antiGhosting !== false}
                      onChange={(nextChecked) => handleAntiGhostingChange(nextChecked)}
                    />
                  </div>
                </div>

                {/* 底部提示文本 (带细微顶边线，杜绝与上方卡片重合，对齐 Card 1 和 Card 2) */}
                <div className="mt-auto pt-2 border-t border-[var(--border-color)]/60 flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium shrink-0 select-none">
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                    {selectedKeys.size > 0 ? `${t('trigger.advancedReady', '高级参数与精度已就绪')} (${selectedKeys.size})` : t('trigger.advancedReady', '高级参数与精度已就绪')}
                  </span>
                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                    {furyMode ? t('trigger.furyActive', '高性能模式激活') : t('trigger.standardSampling', '标准采样')}
                  </span>
                </div>
              </div>

              </div>
            </div>
          )}

              </div>
              </div>
            ))}
          </div>

        </main>
      </div>
      )}
      </ErrorBoundary>

      {/* 底部极简悬浮胶囊状态条 (融合进背景，零通栏分割线) */}
      {!showAppearanceHub && !showGlobalSettings && !showAutoSwitchModal && !showRgbSyncHub && currentView === 'device' && (
        <footer
          data-testid="bottom-bar"
          className="af-bottom-bar relative z-10 px-3 pb-3 pt-0 border-0 bg-transparent pointer-events-none flex items-center justify-between gap-3 select-none theme-component-layer"
        >
          {isLg3 ? (
            <>
              <GlassEffectContainer spacing={8} className="pointer-events-auto min-w-0 max-w-[55%]">
                <StatusVersionPill dotColor={effectiveIsConnected ? 'emerald' : 'amber'}>
                  {effectiveIsConnected
                    ? `${chipDeviceName} · ${t('common.usbConnected', 'USB 已连接')}`
                    : t('common.waitingUsb', '等待 USB 设备连接')}
                  {' · '}
                  {getLayoutDisplayName(ACTIVE_LAYOUT, currentLang !== 'zh-CN')}
                </StatusVersionPill>
              </GlassEffectContainer>
              <GlassEffectContainer spacing={8} className="pointer-events-auto shrink-0">
                <StatusVersionPill dotColor="blue">
                  {t('common.pollingRate', '回报率')}:{' '}
                  {Number(pollingRate) > 0
                    ? `${pollingRate}Hz (${(1000 / Number(pollingRate)).toFixed(3)}ms)`
                    : '—'}
                  {pollingRate === deviceProfile?.maxPollingRate ? ` [${t('common.max', '最高')}]` : ''}
                </StatusVersionPill>
              </GlassEffectContainer>
            </>
          ) : (
            <>
              <div
                data-glass="capsule"
                className="af-lg-capsule pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1 rounded-[var(--radius-pill)] text-xs text-[var(--text-secondary)] font-medium min-w-0 max-w-[55%]"
              >
                <span className="flex items-center truncate">
                  <span className={`w-2 h-2 rounded-full mr-1.5 shrink-0 ${effectiveIsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                  <span className="truncate font-semibold text-[var(--text-primary)]">{effectiveIsConnected ? `${chipDeviceName} · ${t('common.usbConnected', 'USB 已连接')}` : t('common.waitingUsb', '等待 USB 设备连接')}</span>
                </span>
                <span className="shrink-0 text-[var(--text-tertiary)]">|</span>
                <span className="truncate text-[var(--text-secondary)]">{getLayoutDisplayName(ACTIVE_LAYOUT, currentLang !== 'zh-CN')}</span>
              </div>

              <div
                data-glass="capsule"
                className="af-lg-capsule pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1 rounded-[var(--radius-pill)] text-xs font-mono tabular-nums text-[var(--text-secondary)] shrink-0"
              >
                <span className="text-[var(--text-secondary)]">
                  {t('common.pollingRate', '回报率')}: <span className="font-semibold text-[var(--text-primary)]">{pollingRate}Hz</span> ({(1000 / pollingRate).toFixed(3)}ms)
                  {pollingRate === deviceProfile?.maxPollingRate && (
                    <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">[{t('common.max', '最高')}]</span>
                  )}
                </span>
                <span className="text-[var(--text-quaternary)]">·</span>
                <span className="text-[var(--accent-color)] font-semibold font-sans">OpenFlux Hub</span>
              </div>
            </>
          )}
        </footer>
      )}

      {/* 轴体校准独立视窗 */}
      <CalibrationModal
        isOpen={showCalibrateModal}
        onClose={() => setShowCalibrateModal(false)}
        currentAxis={currentAxis}
        perKeySwitches={perKeySwitches}
        axisList={axisList}
        layout={ACTIVE_LAYOUT}
        theme={resolvedColorMode}
        hwKeyCoords={hwKeyCoords}
        hwKeyLabels={hwKeyLabels}
        findHwCoords={findHwCoords}
        initialCalibratedKeys={calibratedKeys}
        onUpdateCalibratedKeys={handleUpdateCalibratedKeys}
      />

      {/* 轴体校准提醒弹窗 (深度贴合 OpenFlux Hub 现代设计规范与全主题自适应) */}
      {showCalibPrompt && (
        <div
          className="fixed inset-0 z-[600] af-modal-backdrop flex items-center justify-center p-4 select-none"
          style={{
            background: 'var(--comp-modal-backdrop-bg, rgba(0,0,0,0.45))',
            backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
            WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            data-glass="panel"
            className="af-modal-enter af-modal-card af-lg-panel af-squircle af-squircle-shadow-host bg-[var(--surface-glass-modal,var(--surface-glass-card))] rounded-[var(--radius-panel)] w-full max-w-[420px] shadow-2xl overflow-hidden flex flex-col text-[var(--text-primary)]"
            style={{
              borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              backdropFilter: 'var(--glass-backdrop, none)',
              WebkitBackdropFilter: 'var(--glass-backdrop, none)',
            }}
          >
            {/* 顶部标题栏 */}
            <div className="h-12 px-4.5 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-none">{t('calibrationReminder.modalTitle', '轴体校准提醒')}</h3>
                  <p className="text-[10px] text-[var(--text-tertiary)] mt-1 font-mono">
                    {deviceProfile?.name || deviceProfile?.model || t('common.defaultKeyboard', '客制化键盘')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissCalibPrompt}
                className="af-press text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 rounded-[var(--radius-control)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                title={t('common.close', '关闭')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 弹窗内容区 */}
            <div className="p-4.5 space-y-3.5">
              {/* 设备与未校准按键信息卡 */}
              <div className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-amber-500 shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {t('calibrationReminder.detectedKeys', '检测到待校准按键')}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t('calibrationReminder.experienceDesc', '为了更好的磁轴手感与极速触发体验')}
                    </div>
                  </div>
                </div>
                <div className="px-2.5 py-1 rounded-[var(--radius-pill)] bg-amber-500/15 border border-amber-500/30 text-amber-500 font-mono text-xs font-semibold flex items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  {t('calibrationReminder.keysCount', { count: uncalibratedKeysCount })}
                </div>
              </div>

              {/* 详细说明 */}
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {t('calibrationReminder.detailDesc', '当前键盘有部分按键尚未建立霍尔行程校准基线。建议进行一次快速全键校准，以获取更精准的触发行程、死区补偿与 RT 快速切断响应。')}
              </p>
            </div>

            {/* 底部操作区 */}
            <div className="p-3 px-4.5 bg-[var(--surface-elevated)] border-t border-[var(--border-hairline)] flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={handleDismissCalibPrompt}
                className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {t('calibrationReminder.laterBtn', '稍后校准')}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDismissCalibPrompt();
                  setShowCalibrateModal(true);
                }}
                className="af-press px-4 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t('calibrationReminder.calibrateNowBtn', '立即校准')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 非原厂适配轴体强行写入警告与二次确认弹窗 (客制化极客写入通道) */}
      {showNonFactorySwitchConfirmModal && pendingNonFactorySwitch && (
        <div
          className="fixed inset-0 z-[650] af-modal-backdrop flex items-center justify-center p-4 select-none"
          style={{
            background: 'var(--comp-modal-backdrop-bg, rgba(0,0,0,0.45))',
            backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
            WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            data-glass="panel"
            className="af-modal-enter af-modal-card af-lg-panel af-squircle af-squircle-shadow-host bg-[var(--surface-glass-modal,var(--surface-glass-card))] border-amber-500/35 rounded-[var(--radius-panel)] w-full max-w-[460px] shadow-2xl overflow-hidden flex flex-col text-[var(--text-primary)] ring-1 ring-amber-500/20"
            style={{
              borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              backdropFilter: 'var(--glass-backdrop, none)',
              WebkitBackdropFilter: 'var(--glass-backdrop, none)',
            }}
          >
            {/* 顶部标题栏 */}
            <div className="h-12 px-4.5 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-[var(--radius-control)] bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-none">
                    非原厂认证轴体写入警告
                  </h3>
                  <p className="text-[10px] text-[var(--text-tertiary)] mt-1 font-mono">
                    {deviceProfile?.name || deviceProfile?.model || '当前键盘'} · 二次确认门禁
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelNonFactorySwitch}
                className="af-press text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 rounded-[var(--radius-control)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                title="取消"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 弹窗内容区 */}
            <div className="p-4.5 space-y-3">
              {/* 目标轴体与应用按键概览卡 */}
              <div className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-between">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0">
                    <span 
                      className="w-4 h-4 rounded-full border border-black/20 dark:border-white/20" 
                      style={{ backgroundColor: pendingNonFactorySwitch.sw.color || '#3b82f6' }} 
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {pendingNonFactorySwitch.sw.name}
                      <span className="ml-1.5 text-[10px] text-[var(--text-tertiary)] font-normal">
                        ({pendingNonFactorySwitch.sw.brand || '客制化'})
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono">
                      行程: {Number(pendingNonFactorySwitch.sw.maxTravel || 3.50).toFixed(2)}mm
                    </div>
                  </div>
                </div>
                <div className="px-2.5 py-1 rounded-[var(--radius-pill)] bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 font-mono text-xs font-semibold flex items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  {pendingNonFactorySwitch.targetKeys.length} 颗按键
                </div>
              </div>

              {/* 硬件电气风险警示 */}
              <div className="p-3 rounded-[var(--radius-subcard)] bg-amber-500/10 border border-amber-500/25 space-y-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400 text-[11px]">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>硬件出厂未认证与电气差异风险</span>
                </div>
                <p className="text-[11px] text-amber-700/90 dark:text-amber-300/90">
                  当前轴体不在该机型官方出厂适配名单中。不同品牌磁轴的磁钢极性、磁通量梯度与行程斜率差异较大，强行写入可能导致<strong>按键无响应、触底自触误触、死区异常或校准失败</strong>。
                </p>
              </div>

              {/* 开发者免责声明 */}
              <div className="p-3 rounded-[var(--radius-subcard)] bg-rose-500/10 border border-rose-500/25 space-y-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                <div className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400 text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>极客客制化免责声明</span>
                </div>
                <p className="text-[11px] text-rose-700/90 dark:text-rose-300/90">
                  强行写入非原厂轴体属于激进客制化行为。<strong>强行写入后产生的一切按键异常、手感差异、失灵或需硬件重置等问题，均与软件开发者无关，由用户自行承担。</strong>
                </p>
              </div>
            </div>

            {/* 底部操作区 */}
            <div className="p-3 px-4.5 bg-[var(--surface-elevated)] border-t border-[var(--border-hairline)] flex items-center justify-end space-x-2.5">
              <button
                type="button"
                onClick={handleCancelNonFactorySwitch}
                className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                取消返回
              </button>
              <button
                type="button"
                onClick={handleConfirmNonFactorySwitch}
                className="af-press px-4 py-1.5 rounded-[var(--radius-control)] bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                我已知晓风险，强行写入
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 硬件出厂参数与完整 SN 码模态详情框 (支持所有星闪键盘直读) */}
      <HardwareParamsModal
        isOpen={showHwInfoModal}
        onClose={() => setShowHwInfoModal(false)}
        deviceProfile={deviceProfile}
        hardwareInfo={hardwareInfo}
        hardwareFeatures={hardwareFeatures}
        device={device}
        pollingRate={pollingRate}
      />

      {/* 添加与自动识别设备模态窗口 (全插件多品牌自动匹配 + 智能详情 / 插件能力总览双视图) */}
      <AddDeviceModal
        isOpen={showAddDeviceModal}
        onClose={() => setShowAddDeviceModal(false)}
        discoveredDevices={discoveredDevicesList}
        activeDevice={device}
        deviceProfile={deviceProfile}
        isConnected={isConnected}
        extensionInstalledState={extensionInstalledMap}
        registryExtensions={registryExtensions}
        onInstallExtension={handleInstallExtension}
        onToggleExtension={handleToggleExtension}
        onOpenExtensions={openExtensionsCenter}
        onConnectSpecific={async (dev) => {
          if (dev?.extensionId && dev.extensionId !== 'sparklink-keyboard') {
            if (openExtensionWorkspace(dev)) return;
          }
          const matched = findMatchedEcosystemProduct(dev.vendorId, dev.productId, dev.productName || dev.displayName);
          if (matched) {
            const baseProfile = DEVICE_PROFILES[matched.profileId] || DEVICE_PROFILES.GENERIC_KEYBOARD;
            setDeviceProfile({
              ...baseProfile,
              id: matched.id,
              name: matched.name,
              model: matched.model,
              layoutName: matched.layoutName || baseProfile.layoutName,
              maxPollingRate: matched.maxPollingRate || baseProfile.maxPollingRate,
              vendorId: dev.vendorId,
              productId: dev.productId,
            });
          }
          try {
            if (typeof keyboardService._clearAllSdkQueues === 'function') {
              keyboardService._clearAllSdkQueues();
            }
            let ok = await keyboardService.autoConnect(dev.hidDevice || dev);
            if (!ok && typeof keyboardService.requestPermission === 'function') {
              ok = await keyboardService.requestPermission(true);
            }
          } catch {
            await keyboardService.autoConnect(dev.hidDevice || dev).catch(() => {});
          }
          await refreshAuthorizedDevices(false);
          handleEnterDeviceView(dev);
        }}
        onDeviceConnected={refreshAuthorizedDevices}
      />

      {/* 开发者硬件实验室与动态适配后台 */}
      <DevLabModal
        isOpen={showDevLabModal}
        onClose={() => setShowDevLabModal(false)}
        isLiveHwLightingSync={isLiveHwLightingSync}
        onToggleLiveHwLightingSync={handleToggleLiveHwLightingSync}
        onPreviewForceUpdate={() => {
          setShowDevLabModal(false);
          setForceUpdateError('');
          setPreviewForceUpdate(true);
        }}
      />

      {/* 不可跳过的强制更新阻断弹窗（以及开发者预览模式） */}
      <ForceUpdateModal
        isOpen={Boolean(previewForceUpdate || (availableUpdate?.hasAppUpdate && availableUpdate?.appForceUpdate))}
        isPreview={previewForceUpdate}
        currentVersion={updaterService.getCurrentAppVersion()}
        targetVersion={availableUpdate?.version || 'v1.3.1'}
        fileSize={availableUpdate?.appFileSize || (previewForceUpdate ? '78.4 MB' : '')}
        changelog={
          availableUpdate?.changelog ||
          '• 迁移默认云端更新源至腾讯 CNB 高速国内通道\n• 修复关键协议兼容性问题并提升设备握手稳定性\n• 为确保后续在线更新正常，请升级至此版本'
        }
        downloadUrl={availableUpdate?.appDownloadUrl || availableUpdate?.url || CNB_RELEASES_PAGE}
        isDownloading={quickUpdateBusy}
        downloadProgress={quickUpdateProgress}
        errorMessage={forceUpdateError}
        onStartUpdate={() => {
          if (previewForceUpdate) {
            addToast({ message: '预览模式：已模拟触发在线下载与安装流程', type: 'info' });
            return;
          }
          handleQuickUpdateFromPopover();
        }}
        onOpenManualDownload={(targetUrl) => {
          const finalUrl = targetUrl || CNB_RELEASES_PAGE;
          if (window.electronAPI?.openExternalUrl) {
            window.electronAPI.openExternalUrl(finalUrl);
          } else {
            window.open(finalUrl, '_blank', 'noopener,noreferrer');
          }
        }}
        onExitApp={() => {
          if (window.electronAPI?.close) {
            window.electronAPI.close();
          } else {
            window.close();
          }
        }}
        onClosePreview={() => setPreviewForceUpdate(false)}
      />

      {/* 高回报率 USB 3.0 驱动提示弹窗 (仅在进入支持 32k 的键盘详情页时呈现，主菜单绝不提示) */}
      <Usb3DriverPromptModal
        isOpen={showUsb3DriverModal && currentView === 'device'}
        onClose={() => setShowUsb3DriverModal(false)}
        onNeverRemind={handleNeverRemindUsb3Driver}
        onDownload={handleDownloadUsb3Driver}
      />

      {/* 鼠标悬浮性能全参数悬浮卡片 (对齐软件风格，彻底替代原生浏览器黑框白底悬浮窗；高级按键模式下禁用悬浮避免遮挡) */}
      {hoveredKeyTooltip && hoveredKeyTooltip.rect && activeTab !== 'advanced' && (
        (() => {
          const rect = hoveredKeyTooltip.rect;
          const tooltipWidth = 290;
          let tooltipX = rect.left + rect.width / 2;
          tooltipX = Math.max(tooltipWidth / 2 + 16, Math.min(window.innerWidth - tooltipWidth / 2 - 16, tooltipX));
          const placeAbove = rect.top > 310;
          const tooltipY = placeAbove ? rect.top - 10 : rect.bottom + 10;

          return (
            <div
              data-glass="panel"
              style={{
                position: 'fixed',
                left: `${tooltipX}px`,
                top: `${tooltipY}px`,
                transform: placeAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
                zIndex: 99999,
                pointerEvents: 'none',
              }}
              className="af-popover-enter af-lg-panel w-[290px] rounded-[var(--radius-subcard)] p-3.5 shadow-2xl text-xs select-none transition-[opacity,transform] duration-75 text-[var(--text-primary)]"
            >
              {/* 顶部标题栏：按键名称 + 轴体微标 + 状态徽章 */}
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[var(--border-color)]/70">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-color)] flex items-center justify-center font-mono font-bold text-sm text-[var(--text-primary)] shadow-2xs">
                    {hoveredKeyTooltip.keyLabel}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-bold text-[13.5px] leading-tight text-[var(--text-primary)]">
                      按键 {hoveredKeyTooltip.keyLabel}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)] font-mono leading-none mt-0.5 font-medium">
                      {hoveredKeyTooltip.keyId}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {hoveredKeyTooltip.higherKeyBadge && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[var(--accent-color)] text-[var(--accent-text)] shadow-2xs leading-none">
                      {hoveredKeyTooltip.higherKeyBadge}
                    </span>
                  )}
                  {activeTab === 'trigger' ? (
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                      hoveredKeyTooltip.effectiveRtOn
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : 'bg-zinc-500/10 text-zinc-500 dark:text-zinc-400 border-zinc-500/20'
                    }`}>
                      {hoveredKeyTooltip.effectiveRtOn ? 'RT 开启' : 'RT 关闭'}
                    </span>
                  ) : activeTab === 'keybinds' ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--primary-04)] text-[var(--info-color)] border border-[var(--primary-15)]">
                      {hoveredKeyTooltip.isKeyReplaced ? '已改键' : hoveredKeyTooltip.isKeySwapped ? '已换位' : hoveredKeyTooltip.isPassThrough ? '穿透键' : '出厂默认'}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--primary-04)] text-[var(--info-color)] border border-[var(--primary-15)]">
                      标准键位
                    </span>
                  )}
                </div>
              </div>

              {/* 性能全参数网格 (满足用户：触发、死区、轴体三个界面均显示按键全套性能参数) */}
              {activeTab === 'trigger' ? (
                <div className="flex flex-col gap-1.5">
                  {/* 1. 当前轴体 */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">当前轴体</span>
                    <span className="font-bold text-[var(--text-primary)] truncate max-w-[170px] flex items-center gap-1.5">
                      <span 
                        className="w-2 h-2 rounded-full shrink-0 border border-black/20 dark:border-white/20"
                        style={{ backgroundColor: getAxisThemeColor(hoveredKeyTooltip.assignedSwitch, axisList, resolvedColorMode === 'dark') }}
                      />
                      <span className="truncate">{hoveredKeyTooltip.assignedSwitch}</span>
                    </span>
                  </div>

                  {/* 高级按键专属配置项 (如果按键配置了高级键在悬浮窗里也显示) */}
                  {hoveredKeyTooltip.higherKeyBadge && (
                    <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-[var(--radius-control-inner,8px)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 my-0.5">
                      <span className="text-[var(--accent-color)] font-bold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)]"></span>
                        高级按键
                      </span>
                      <span className="font-bold text-[var(--accent-color)] flex items-center gap-1.5 font-mono">
                        <span className="px-1.5 py-[0.5px] rounded bg-[var(--accent-color)] text-[var(--accent-text)] text-[10px] font-bold">
                          {hoveredKeyTooltip.higherKeyBadge}
                        </span>
                        <span className="text-xs">
                          {hoveredKeyTooltip.higherKeyBadge === 'DKS' ? '动态键程' :
                           hoveredKeyTooltip.higherKeyBadge === 'RS' ? '动态行程' :
                           hoveredKeyTooltip.higherKeyBadge === 'SOCD' ? '对冲覆盖' :
                           hoveredKeyTooltip.higherKeyBadge === 'TGL' ? '单键开关' :
                           hoveredKeyTooltip.higherKeyBadge === 'END' ? '急停锁定' :
                           hoveredKeyTooltip.higherKeyBadge === 'MPT' ? '多重行程' :
                           hoveredKeyTooltip.higherKeyBadge === 'MT' ? '双击长按' :
                           hoveredKeyTooltip.higherKeyItem?.name || '已生效'}
                        </span>
                      </span>
                    </div>
                  )}

                  {/* 2. 触发行程 */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">触发行程 (AP)</span>
                    <span className="font-mono font-bold text-[var(--info-color)]">
                      {formatStrokeVal(hoveredKeyTooltip.effectiveAP, 0.40)} mm
                    </span>
                  </div>

                  {/* 3. 快速触发 (RT 类型与开启状态) */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">快速触发 (RT)</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {hoveredKeyTooltip.effectiveRtOn
                        ? (hoveredKeyTooltip.canContinuousRt && hoveredKeyTooltip.continuousRt ? '已开启 (连续RT)' : '已开启 (标准RT)')
                        : '未开启'}
                    </span>
                  </div>

                  {/* 4. RT 参数 (双精度按压/抬起灵敏度) */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">RT 按压灵敏度</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      {Number(hoveredKeyTooltip.effectiveRtPress ?? 0.01).toFixed(3)} mm
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">RT 抬起灵敏度</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {Number(hoveredKeyTooltip.effectiveRtRelease ?? 0.01).toFixed(3)} mm
                    </span>
                  </div>

                  {/* 5. 死区范围 (顶部/底部双精度) */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">死区设置 (顶/底)</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      顶 <span className="text-rose-500 font-bold">{Number(hoveredKeyTooltip.effectiveTopDeadzone ?? 0.04).toFixed(3)}</span> / 底 <span className="text-amber-500 font-bold">{Number(hoveredKeyTooltip.effectiveBottomDeadzone ?? 0.05).toFixed(3)}</span> mm
                    </span>
                  </div>

                  {/* 6. 硬件防抖优化 (对应真实 setShakeOptimizationSwitch 状态) */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">硬件防抖</span>
                    <span className={`font-semibold ${hoveredKeyTooltip.antiGhosting !== false ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-[var(--text-disabled)]'}`}>
                      {hoveredKeyTooltip.antiGhosting !== false ? '已开启' : '已关闭'}
                    </span>
                  </div>

                  {/* 7. 当前回报率与极限精度状态 */}
                  <div className="flex items-center justify-between text-xs pt-1 mt-0.5 border-t border-[var(--border-color)]/70">
                    <span className="text-[var(--text-secondary)] font-medium">回报率 / 精度</span>
                    <span className="font-bold text-rose-500 font-mono">
                      {hoveredKeyTooltip.pollingRate || pollingRate || 8000}Hz{hoveredKeyTooltip.furyMode ? ' · 极限精度' : ''}
                    </span>
                  </div>
                </div>
              ) : activeTab === 'keybinds' ? (
                /* 改键配置层级视图下的悬浮窗 */
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">当前层级</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {{ win_default: 'Win Base', win_fn: 'Win Fn', mac_default: 'Mac Base', mac_fn: 'Mac Fn' }[hoveredKeyTooltip.activeKeybindLayer] || 'Win Base'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">映射按键</span>
                    <span className="font-mono font-bold text-[var(--info-color)]">
                      {hoveredKeyTooltip.displayLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">出厂原键</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {hoveredKeyTooltip.keyLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">当前轴体</span>
                    <span className="font-semibold text-[var(--text-primary)] truncate max-w-[170px] flex items-center gap-1.5">
                      <span 
                        className="w-2 h-2 rounded-full shrink-0 border border-black/20 dark:border-white/20"
                        style={{ backgroundColor: getAxisThemeColor(hoveredKeyTooltip.assignedSwitch, axisList, resolvedColorMode === 'dark') }}
                      />
                      <span className="truncate">{hoveredKeyTooltip.assignedSwitch}</span>
                    </span>
                  </div>
                  {hoveredKeyTooltip.higherKeyBadge && (
                    <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-[var(--radius-control-inner,8px)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 my-0.5">
                      <span className="text-[var(--accent-color)] font-bold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)]"></span>
                        高级按键
                      </span>
                      <span className="font-bold text-[var(--accent-color)] flex items-center gap-1.5 font-mono">
                        <span className="px-1.5 py-[0.5px] rounded bg-[var(--accent-color)] text-[var(--accent-text)] text-[10px] font-bold">
                          {hoveredKeyTooltip.higherKeyBadge}
                        </span>
                        <span className="text-xs">
                          {hoveredKeyTooltip.higherKeyBadge === 'DKS' ? '动态键程' :
                           hoveredKeyTooltip.higherKeyBadge === 'RS' ? '动态行程' :
                           hoveredKeyTooltip.higherKeyBadge === 'SOCD' ? '对冲覆盖' :
                           hoveredKeyTooltip.higherKeyBadge === 'TGL' ? '单键开关' :
                           hoveredKeyTooltip.higherKeyBadge === 'END' ? '急停锁定' :
                           hoveredKeyTooltip.higherKeyBadge === 'MPT' ? '多重行程' :
                           hoveredKeyTooltip.higherKeyBadge === 'MT' ? '双击长按' :
                           hoveredKeyTooltip.higherKeyItem?.name || '已生效'}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                /* 其它页面 (如高级按键、性能、快捷指令等)：显示简洁的标准键位信息与当前轴体 */
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">标准键位</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">
                      {hoveredKeyTooltip.keyLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">当前轴体</span>
                    <span className="font-semibold text-[var(--text-primary)] truncate max-w-[170px] flex items-center gap-1.5">
                      <span 
                        className="w-2 h-2 rounded-full shrink-0 border border-black/20 dark:border-white/20"
                        style={{ backgroundColor: getAxisThemeColor(hoveredKeyTooltip.assignedSwitch, axisList, resolvedColorMode === 'dark') }}
                      />
                      <span className="truncate">{hoveredKeyTooltip.assignedSwitch}</span>
                    </span>
                  </div>
                  {hoveredKeyTooltip.higherKeyBadge && (
                    <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-[var(--radius-control-inner,8px)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 my-0.5">
                      <span className="text-[var(--accent-color)] font-bold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)]"></span>
                        高级按键
                      </span>
                      <span className="font-bold text-[var(--accent-color)] flex items-center gap-1.5 font-mono">
                        <span className="px-1.5 py-[0.5px] rounded bg-[var(--accent-color)] text-[var(--accent-text)] text-[10px] font-bold">
                          {hoveredKeyTooltip.higherKeyBadge}
                        </span>
                        <span className="text-xs">
                          {hoveredKeyTooltip.higherKeyBadge === 'DKS' ? '动态键程' :
                           hoveredKeyTooltip.higherKeyBadge === 'RS' ? '动态行程' :
                           hoveredKeyTooltip.higherKeyBadge === 'SOCD' ? '对冲覆盖' :
                           hoveredKeyTooltip.higherKeyBadge === 'TGL' ? '单键开关' :
                           hoveredKeyTooltip.higherKeyBadge === 'END' ? '急停锁定' :
                           hoveredKeyTooltip.higherKeyBadge === 'MPT' ? '多重行程' :
                           hoveredKeyTooltip.higherKeyBadge === 'MT' ? '双击长按' :
                           hoveredKeyTooltip.higherKeyItem?.name || '已生效'}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()
      )}

      {/* 方案管理集合按钮悬浮窗 (Hover Popover 快捷切换板载与本地配置) */}
      {showProfileHoverMenu && (
        <div 
          ref={profilePopoverRef}
          data-glass="panel"
          className="af-popover-enter af-lg-panel af-lg-popover af-squircle fixed w-80 text-[var(--text-primary)] rounded-[var(--radius-card)] shadow-2xl p-3.5 z-[9999] select-none pointer-events-auto"
          style={{ 
            top: hoverPopoverPos.top, 
            left: hoverPopoverPos.left,
          }}
          onMouseEnter={handleProfileMouseEnter}
          onMouseLeave={handleProfilePopoverMouseLeave}
        >
          {/* 顶栏标题 */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-color)]">
            <div className="flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--info-color)]" />
              <span className="text-xs font-bold text-[var(--text-primary)]">快捷切换板载配置</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/10 text-emerald-600 font-mono font-bold border border-emerald-500/20">
              硬件即时生效
            </span>
          </div>

          {/* 4 档板载硬件槽位列表 */}
          <div className="space-y-1.5">
            {[
              { key: 'Config1', defaultName: '配置一' },
              { key: 'Config2', defaultName: '配置二' },
              { key: 'Config3', defaultName: '配置三' },
              { key: 'Config4', defaultName: '配置四' },
            ].map((p, idx) => {
              const active = activeBoardSlot === p.key;
              const alias = getSlotDisplayName(p.key);
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSwitchBoardSlot(p.key);
                  }}
                  className={`w-full py-1.5 px-2.5 rounded-[var(--radius-control)] border text-left transition flex items-center justify-between cursor-pointer ${
                    active
                      ? 'border-[var(--info-color)] bg-[var(--primary-04)] text-[var(--info-color)] font-bold shadow-2xs ring-1 ring-[var(--info-color)]/30'
                      : 'border-[var(--border-color)] bg-[var(--bg-tertiary)] hover:border-[var(--primary-25)] hover:bg-[var(--bg-primary)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center space-x-2 min-w-0">
                    <span className={`w-5 h-5 rounded-[var(--radius-control-inner)] text-xs font-bold flex items-center justify-center shrink-0 ${
                      active ? 'bg-[var(--primary-color)] text-white' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-color)]'
                    }`}>
                      #{idx + 1}
                    </span>
                    <span className="text-xs truncate font-medium">{alias}</span>
                  </div>
                  {active ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  ) : (
                    <span className="text-[11px] text-[var(--text-disabled)] font-mono hover:text-[var(--info-color)]">切换</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 底栏进入配置管理中心 */}
          <div className="mt-2.5 pt-2 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => {
                setShowProfileHoverMenu(false);
                handleTabChange('profiles');
              }}
              className="w-full py-1.5 px-3 rounded-[var(--radius-btn)] bg-[var(--primary-color)] hover:opacity-90 text-[var(--text-inverse-100)] text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
            >
              <span>进入配置方案管理中心</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 首次安装 / 大版本更新免责协议与风险提示弹窗 (最高层级阻断，双形态自适应) */}
      <DisclaimerModal
        isOpen={showDisclaimerModal}
        version={appVersionInfo.version}
        isBeta={appVersionInfo.isBeta}
        onAccept={handleAcceptDisclaimer}
        onDecline={handleDeclineDisclaimer}
      />

      {/* 共享元素 FLIP 放大居中加载转场浮层（pointer-events: none，不阻断点击） */}
      <DeviceEnterTransition
        transitionData={enterTransition}
        onComplete={handleCompleteEnterTransition}
      />

    </div>
    </ModalOriginProvider>
  );
}
