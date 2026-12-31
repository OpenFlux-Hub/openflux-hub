import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import './motion.css';
import {
  ALLOWED_COLOR_MODES,
  exportThemeJson as serializeThemeManifest,
  importThemeJson as parseThemeManifestJson,
  safeDeepMergeTheme,
  validateAndNormalizeTheme,
} from './themeSchema.js';
import {
  BUILTIN_THEMES,
  DEFAULT_THEME_ID,
  DEFAULT_THEME_MANIFEST,
  FRESH_INSTALL_THEME_ID,
  MINIMAL_OPTICS_THEME_MANIFEST,
  getBuiltinThemeById,
} from './defaultThemes.js';
import { applyThemeToDom } from './themeEngine.js';
import {
  DEFAULT_WALLPAPER_META,
  WALLPAPER_META_KEY,
  WALLPAPER_SLOTS_KEY,
  WALLPAPER_PRESETS,
  clampWallpaperBlur,
  clampWallpaperBrightness,
  createWallpaperObjectUrl,
  getCustomWallpaperById,
  getDefaultWallpaperMetaForMode,
  listCustomWallpapers,
  normalizeWallpaperMeta,
  normalizeWallpaperSlots,
  removeCustomWallpaperById,
  revokeWallpaperObjectUrl,
  saveBundledThemeWallpaper,
  saveCustomWallpaperFile,
} from './wallpaperStorage.js';
import {
  DEFAULT_DYNAMIC_WALLPAPER_PARAMS,
  DEFAULT_SOLID_DARK_WALLPAPER_ID,
  DEFAULT_SOLID_LIGHT_WALLPAPER_ID,
  DYNAMIC_WALLPAPER_MAP,
  SOLID_WALLPAPERS,
  SOLID_WALLPAPER_MAP,
} from './dynamicWallpapers.js';
import {
  loadSavedThemes,
  persistSavedThemes,
  createSavedThemeEntry,
  upsertSavedTheme,
  overwriteSavedTheme as overwriteSavedThemeEntry,
  renameSavedTheme as renameSavedThemeEntry,
  duplicateSavedTheme as duplicateSavedThemeEntry,
  deleteSavedTheme as deleteSavedThemeEntry,
} from './savedThemeStorage.js';

const COLOR_MODE_KEY = 'eweadn-theme';
const PERF_MODE_KEY = 'astraflux_perf_mode';
const THEME_CONFIG_KEY = 'astraflux_theme_config';
const CUSTOM_THEMES_KEY = 'astraflux_custom_themes';

const SOLID_WALLPAPER_PRESETS = SOLID_WALLPAPERS.map((wp) => ({
  id: wp.id,
  name: wp.name,
  shortName: wp.shortName,
  category: 'builtin',
  group: 'solid',
  engine: wp.engine,
  tone: wp.tone,
  mode: wp.mode,
  color: wp.color,
  bgHex: wp.bgHex,
  tags: wp.tags,
  defaultWordmark: false,
  isDefault:
    wp.id === DEFAULT_SOLID_LIGHT_WALLPAPER_ID || wp.id === DEFAULT_SOLID_DARK_WALLPAPER_ID,
  url: null,
  previewGradient: wp.previewGradient,
}));

const ALL_WALLPAPER_PRESETS = [...SOLID_WALLPAPER_PRESETS, ...WALLPAPER_PRESETS];

function getFreshInstallWallpaperMetaForMode(mode = 'light') {
  const solidWp =
    mode === 'dark'
      ? SOLID_WALLPAPER_MAP[DEFAULT_SOLID_DARK_WALLPAPER_ID]
      : SOLID_WALLPAPER_MAP[DEFAULT_SOLID_LIGHT_WALLPAPER_ID];
  if (!solidWp) return getDefaultWallpaperMetaForMode(mode);
  return {
    id: solidWp.id,
    name: solidWp.name,
    isDefault: true,
    blurPx: 0,
    brightnessPct: 100,
    dynamicParams: { ...DEFAULT_DYNAMIC_WALLPAPER_PARAMS },
  };
}

function readStorageJson(key, fallback = null) {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function readStorageString(key, fallback = null) {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStorageItem(key, value) {
  if (typeof localStorage === 'undefined') return;
  try {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    localStorage.setItem(key, serialized);
  } catch {}
}

function getSystemColorScheme() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

const REMOVED_BUILTIN_THEME_IDS = new Set(['dark-frosted-glass', 'liquid-glass-3-native']);

function isLegacyDarkFrostedTheme(savedThemeConfig) {
  if (!savedThemeConfig || typeof savedThemeConfig !== 'object') return false;
  return (
    REMOVED_BUILTIN_THEME_IDS.has(savedThemeConfig.activeThemeId) ||
    REMOVED_BUILTIN_THEME_IDS.has(savedThemeConfig.activeManifest?.meta?.id)
  );
}

function loadInitialColorMode() {
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search).get('theme');
      if (q === 'dark' || q === 'light') return q;
    } catch {}
  }
  const savedTheme = readStorageJson(THEME_CONFIG_KEY, null);
  if (isLegacyDarkFrostedTheme(savedTheme)) {
    return 'dark';
  }
  const saved = readStorageString(COLOR_MODE_KEY, 'light');
  return ALLOWED_COLOR_MODES.includes(saved) ? saved : 'light';
}

function loadInitialPerfMode() {
  if (typeof window !== 'undefined') {
    try {
      const qPerf = new URLSearchParams(window.location.search).get('perf');
      if (qPerf === 'concise' || qPerf === 'high') return qPerf;
    } catch {}
  }
  const saved = readStorageString(PERF_MODE_KEY, 'high');
  return saved === 'concise' ? 'concise' : 'high';
}

function loadInitialCustomThemes() {
  const parsed = readStorageJson(CUSTOM_THEMES_KEY, []);
  if (!Array.isArray(parsed)) return [];
  const out = [];
  for (const item of parsed) {
    const res = validateAndNormalizeTheme(item, DEFAULT_THEME_MANIFEST, { strict: true });
    if (res.valid) out.push(res.manifest);
  }
  return out;
}

function loadInitialActiveTheme() {
  const saved = readStorageJson(THEME_CONFIG_KEY, null);
  if (isLegacyDarkFrostedTheme(saved)) {
    return DEFAULT_THEME_MANIFEST;
  }
  if (saved && saved.activeManifest) {
    const res = validateAndNormalizeTheme(saved.activeManifest, DEFAULT_THEME_MANIFEST);
    return res.manifest;
  }
  if (saved && saved.activeThemeId) {
    const builtin = getBuiltinThemeById(saved.activeThemeId);
    if (builtin) return builtin;
  }
  return getBuiltinThemeById(FRESH_INSTALL_THEME_ID) || MINIMAL_OPTICS_THEME_MANIFEST;
}

function loadInitialWallpaperSlots() {
  const savedSlots = readStorageJson(WALLPAPER_SLOTS_KEY, null);
  const legacyMeta = readStorageJson(WALLPAPER_META_KEY, null);
  if (!savedSlots && !legacyMeta) {
    return {
      light: getFreshInstallWallpaperMetaForMode('light'),
      dark: getFreshInstallWallpaperMetaForMode('dark'),
    };
  }
  return normalizeWallpaperSlots(savedSlots, legacyMeta);
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [colorMode, setColorModeState] = useState(loadInitialColorMode);
  const [systemScheme, setSystemScheme] = useState(getSystemColorScheme);
  const [performanceMode, setPerformanceModeState] = useState(loadInitialPerfMode);
  const [activeTheme, setActiveThemeState] = useState(loadInitialActiveTheme);
  const [customThemes, setCustomThemes] = useState(loadInitialCustomThemes);
  const [savedThemes, setSavedThemes] = useState(() => loadSavedThemes());
  const [activeSavedThemeId, setActiveSavedThemeId] = useState(() => {
    const initial = loadInitialActiveTheme();
    const list = loadSavedThemes();
    return list.some((item) => item.id === initial?.meta?.id) ? initial.meta.id : null;
  });
  const [wallpaperSlots, setWallpaperSlots] = useState(loadInitialWallpaperSlots);
  const [customWallpapers, setCustomWallpapers] = useState([]);
  const [fallbackCustomUrls, setFallbackCustomUrls] = useState({});
  const [fallbackCustomPresets, setFallbackCustomPresets] = useState({});
  const [isThemeTransitioning, setIsThemeTransitioning] = useState(false);

  const resolvedColorMode = colorMode === 'system' ? systemScheme : colorMode;
  const [wallpaperApplyScope, setWallpaperApplyScopeState] = useState(() => {
    const initialSlots = loadInitialWallpaperSlots();
    if (initialSlots.light.id === initialSlots.dark.id) return 'all';
    const initialColor = loadInitialColorMode();
    return initialColor === 'dark' || (initialColor === 'system' && getSystemColorScheme() === 'dark')
      ? 'dark'
      : 'light';
  });

  const wallpaperMeta = wallpaperSlots[resolvedColorMode] || wallpaperSlots.light;
  const wallpaperCustomEntry = useMemo(() => {
    const id = wallpaperMeta?.id;
    if (!id) return null;
    const match = customWallpapers.find((w) => w.id === id);
    if (match) return match;
    const url = fallbackCustomUrls[id] || null;
    const presetData = fallbackCustomPresets[id] || null;
    return url || presetData ? { id, url, presetData } : null;
  }, [wallpaperMeta?.id, customWallpapers, fallbackCustomUrls, fallbackCustomPresets]);
  const wallpaperObjectUrl = useMemo(() => {
    const id = wallpaperMeta?.id;
    if (!id) return null;
    const preset = ALL_WALLPAPER_PRESETS.find((p) => p.id === id);
    if (preset) return preset.url || null;
    if (wallpaperCustomEntry?.url) return wallpaperCustomEntry.url;
    return fallbackCustomUrls[id] || null;
  }, [wallpaperMeta?.id, wallpaperCustomEntry, fallbackCustomUrls]);

  const setWallpaperApplyScope = useCallback((nextScope) => {
    if (nextScope === 'light' || nextScope === 'dark' || nextScope === 'all') {
      setWallpaperApplyScopeState(nextScope);
    }
  }, []);

  const persistWallpaperSlots = useCallback((nextSlots, activeMode) => {
    writeStorageItem(WALLPAPER_SLOTS_KEY, nextSlots);
    const activeMeta = nextSlots[activeMode] || nextSlots.light;
    writeStorageItem(WALLPAPER_META_KEY, activeMeta);
  }, []);

  const prevResolvedModeRef = useRef(resolvedColorMode);
  const prevPerfModeRef = useRef(performanceMode);
  const prevHasWallpaperRef = useRef(Boolean(wallpaperObjectUrl));
  const transitionTimerRef = useRef(null);
  const syncTimerRef = useRef(null);
  const pendingSyncPayloadRef = useRef(null);
  const userToggledPerfRef = useRef(false);
  const trackedBlobUrlsRef = useRef(new Set());
  const customWallpapersRef = useRef([]);

  useEffect(() => {
    customWallpapersRef.current = customWallpapers;
  }, [customWallpapers]);

  // Persist one-time migration away from removed legacy presets so subsequent color-mode changes stick
  useEffect(() => {
    const savedTheme = readStorageJson(THEME_CONFIG_KEY, null);
    if (isLegacyDarkFrostedTheme(savedTheme)) {
      writeStorageItem(THEME_CONFIG_KEY, {
        activeThemeId: DEFAULT_THEME_ID,
        activeManifest: DEFAULT_THEME_MANIFEST,
      });
      writeStorageItem(COLOR_MODE_KEY, 'dark');
    }
  }, []);

  // Keep legacy single-key meta AND dual slots synced so reload never loses light/dark solid pairing
  useEffect(() => {
    writeStorageItem(WALLPAPER_SLOTS_KEY, wallpaperSlots);
    writeStorageItem(WALLPAPER_META_KEY, wallpaperMeta);
  }, [wallpaperSlots, wallpaperMeta]);

  useEffect(() => {
    setWallpaperApplyScopeState((prev) => (prev === 'all' ? 'all' : resolvedColorMode));
  }, [resolvedColorMode]);

  const registerBlobUrl = useCallback((url) => {
    if (typeof url === 'string' && url.startsWith('blob:')) {
      trackedBlobUrlsRef.current.add(url);
    }
    return url;
  }, []);

  const revokeTrackedBlobUrl = useCallback((url) => {
    if (typeof url === 'string' && url.startsWith('blob:')) {
      trackedBlobUrlsRef.current.delete(url);
      revokeWallpaperObjectUrl(url);
    }
  }, []);

  // Listen to OS color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      setSystemScheme(e.matches ? 'dark' : 'light');
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  // Load saved custom wallpapers & hydrate active custom wallpaper if selected
  useEffect(() => {
    let cancelled = false;
    async function hydrateWallpapers() {
      const items = await listCustomWallpapers();
      if (cancelled) return;
      const mapped = items.map((rec) => ({
        id: rec.id,
        name: rec.name,
        category: 'custom',
        engine: rec.engine || 'image',
        mode: rec.mode || null,
        bgHex: rec.bgHex || null,
        previewGradient: rec.previewGradient || null,
        posterDataUrl: rec.posterDataUrl || null,
        presetData: rec.presetData || null,
        isDefault: false,
        mimeType: rec.mimeType,
        createdAt: rec.createdAt,
        url: rec.engine && rec.engine !== 'image' && rec.engine !== 'svg' && rec.engine !== 'video'
          ? null
          : registerBlobUrl(createWallpaperObjectUrl(rec)),
      }));
      customWallpapersRef.current = mapped;
      setCustomWallpapers(mapped);

      const slots = loadInitialWallpaperSlots();
      const missingModes = [];
      const extraUrls = {};
      const extraPresets = {};
      for (const mode of ['light', 'dark']) {
        const meta = slots[mode];
        if (!meta?.id || ALL_WALLPAPER_PRESETS.some((p) => p.id === meta.id)) continue;
        const match = mapped.find((w) => w.id === meta.id);
        if (match) continue;
        const rec = await getCustomWallpaperById(meta.id);
        if (cancelled) return;
        if (rec) {
          const objUrl = createWallpaperObjectUrl(rec);
          if (objUrl) extraUrls[meta.id] = registerBlobUrl(objUrl);
          if (rec.presetData) extraPresets[meta.id] = rec.presetData;
        } else if (meta.id !== 'default') {
          missingModes.push(mode);
        }
      }
      if (Object.keys(extraUrls).length > 0) {
        setFallbackCustomUrls((prev) => ({ ...prev, ...extraUrls }));
      }
      if (Object.keys(extraPresets).length > 0) {
        setFallbackCustomPresets((prev) => ({ ...prev, ...extraPresets }));
      }
      if (missingModes.length > 0) {
        setWallpaperSlots((prev) => {
          const next = { ...prev };
          for (const mode of missingModes) {
            next[mode] = getFreshInstallWallpaperMetaForMode(mode);
          }
          persistWallpaperSlots(next, resolvedColorMode);
          return next;
        });
      }
    }
    hydrateWallpapers();

    return () => {
      cancelled = true;
    };
  }, [registerBlobUrl, persistWallpaperSlots, resolvedColorMode]);

  // GAP-4: Sync Electron app-settings — gated behind hydrateFromElectron completion
  // Only hydrate perf mode from Electron settings if localStorage has NO persisted value,
  // preventing a slow getAppSettings() from clobbering a user's persisted 'concise' choice.
  useEffect(() => {
    let cancelled = false;
    async function hydrateFromElectron() {
      try {
        // Check localStorage BEFORE the async call to avoid TOCTOU race
        const persistedPerfMode = readStorageString(PERF_MODE_KEY);
        if (persistedPerfMode || userToggledPerfRef.current) return; // Already have persisted preference

        const res = await window.electronAPI?.getAppSettings?.();
        const settings = res?.settings || res;
        if (cancelled || !settings || typeof settings !== 'object') return;
        // Re-check after async gap — user may have toggled during await
        if (userToggledPerfRef.current || readStorageString(PERF_MODE_KEY)) return;
        if (settings.performanceMode === 'high' || settings.performanceMode === 'concise') {
          setPerformanceModeState(settings.performanceMode);
          writeStorageItem(PERF_MODE_KEY, settings.performanceMode);
        }
      } catch {}
    }
    hydrateFromElectron();
    return () => {
      cancelled = true;
    };
  }, []);

  // Trigger coordinated dual-layer fade when Light <-> Dark flips
  useEffect(() => {
    if (prevResolvedModeRef.current !== resolvedColorMode) {
      prevResolvedModeRef.current = resolvedColorMode;
      if (performanceMode === 'high') {
        setIsThemeTransitioning(true);
        if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = setTimeout(() => {
          setIsThemeTransitioning(false);
          transitionTimerRef.current = null;
        }, 280);
      } else {
        setIsThemeTransitioning(false);
      }
    }
  }, [resolvedColorMode, performanceMode]);

  useEffect(() => {
    const trackedUrls = trackedBlobUrlsRef.current;
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      for (const url of trackedUrls) {
        revokeWallpaperObjectUrl(url);
      }
      trackedUrls.clear();
    };
  }, []);

  const wallpaper = useMemo(() => {
    const solidPreset = wallpaperMeta?.id ? SOLID_WALLPAPER_MAP[wallpaperMeta.id] || null : null;
    return {
      id: wallpaperMeta.id,
      name: wallpaperMeta.name,
      engine: solidPreset?.engine || wallpaperCustomEntry?.engine || null,
      tone: solidPreset?.tone || null,
      color: solidPreset?.color || null,
      bgHex: solidPreset?.bgHex || null,
      mimeType: wallpaperCustomEntry?.mimeType || null,
      posterDataUrl: wallpaperCustomEntry?.posterDataUrl || null,
      customPreset: wallpaperCustomEntry?.presetData || null,
      dataUrl: wallpaperObjectUrl,
      objectUrl: wallpaperObjectUrl,
      blurPx: solidPreset ? 0 : wallpaperMeta.blurPx,
      brightnessPct: wallpaperMeta.brightnessPct,
      dynamicParams: wallpaperMeta.dynamicParams || {},
      isDefault:
        Boolean(solidPreset && (solidPreset.id === DEFAULT_SOLID_LIGHT_WALLPAPER_ID || solidPreset.id === DEFAULT_SOLID_DARK_WALLPAPER_ID)) ||
        (wallpaperMeta.id === 'default' && !wallpaperObjectUrl && !wallpaperCustomEntry?.presetData),
    };
  }, [wallpaperMeta, wallpaperObjectUrl, wallpaperCustomEntry]);

  // Apply computed CSS variables & DOM attributes whenever state changes
  useEffect(() => {
    const solidPreset = wallpaper?.id ? SOLID_WALLPAPER_MAP[wallpaper.id] || null : null;
    const isSolidWp = Boolean(solidPreset || wallpaper?.engine === 'solid');
    const isDynamicWp = Boolean(
      !isSolidWp && wallpaper?.id && (DYNAMIC_WALLPAPER_MAP[wallpaper.id] || wallpaper?.customPreset)
    );
    const isVideoWp = !isSolidWp && wallpaper?.engine === 'video';
    const hasWp = Boolean(!isSolidWp && (wallpaper?.objectUrl || wallpaper?.dataUrl || isDynamicWp));
    const themeEngineWallpaper = isSolidWp
      ? {
          id: wallpaper.id,
          name: wallpaper.name,
          engine: 'solid',
          color: solidPreset?.color || wallpaper.color || wallpaper.bgHex,
          bgHex: solidPreset?.bgHex || wallpaper.bgHex || wallpaper.color,
          blurPx: 0,
          brightnessPct: wallpaper.brightnessPct,
        }
      : isDynamicWp || isVideoWp
      ? {
          ...wallpaper,
          url:
            wallpaper?.posterDataUrl ||
            'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E',
        }
      : wallpaper;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.classList.toggle('af-concise', performanceMode === 'concise');
    }
    applyThemeToDom(activeTheme, {
      resolvedColorMode,
      performanceMode,
      wallpaper: themeEngineWallpaper,
      isTransitioning: isThemeTransitioning,
    });

    const perfChanged = prevPerfModeRef.current !== performanceMode;
    const wpChanged = prevHasWallpaperRef.current !== hasWp;
    prevPerfModeRef.current = performanceMode;
    prevHasWallpaperRef.current = hasWp;

    if ((perfChanged || wpChanged) && typeof document !== 'undefined') {
      const shellEls = document.querySelectorAll(
        '.app-shell, .app-titlebar, .sidebar, .panel, .panel-operation, .device-card, .home-device-card, .home-glass-control, .panel-keyboard-stage, .af-panel, .af-card, .af-lg-capsule, .af-lg-panel, .af-lg-subcard, .af-modal-card'
      );
      shellEls.forEach((el) => {
        if (typeof el.getAnimations === 'function') {
          for (const anim of el.getAnimations()) {
            try {
              anim.finish();
            } catch {
              try {
                anim.cancel();
              } catch {}
            }
          }
        }
      });
      if (document.documentElement) {
        void document.documentElement.offsetHeight;
      }
    }
  }, [activeTheme, resolvedColorMode, performanceMode, wallpaper, isThemeTransitioning]);

  // Debounced Electron app-settings sync (~250ms)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.electronAPI?.syncAppSettings) return undefined;
    const payload = {
      performanceMode,
      colorMode,
      themeId: activeTheme.meta.id,
      wallpaperMeta,
    };
    pendingSyncPayloadRef.current = payload;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      pendingSyncPayloadRef.current = null;
      try {
        Promise.resolve(window.electronAPI.syncAppSettings(payload)).catch(() => {});
      } catch {}
    }, 250);
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [performanceMode, colorMode, activeTheme.meta.id, wallpaperMeta]);

  // Flush pending debounced syncAppSettings before page unload/reload
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const flushPendingSync = () => {
      if (!syncTimerRef.current || !pendingSyncPayloadRef.current) return;
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
      const payload = pendingSyncPayloadRef.current;
      pendingSyncPayloadRef.current = null;
      try {
        Promise.resolve(window.electronAPI?.syncAppSettings?.(payload)).catch(() => {});
      } catch {}
    };
    window.addEventListener('beforeunload', flushPendingSync);
    return () => {
      window.removeEventListener('beforeunload', flushPendingSync);
    };
  }, []);

  const setColorMode = useCallback((mode) => {
    const next = ALLOWED_COLOR_MODES.includes(mode) ? mode : 'system';
    setColorModeState(next);
    writeStorageItem(COLOR_MODE_KEY, next);
  }, []);

  const setPerformanceMode = useCallback((mode) => {
    userToggledPerfRef.current = true;
    const next = mode === 'concise' ? 'concise' : 'high';
    setPerformanceModeState(next);
    writeStorageItem(PERF_MODE_KEY, next);
    if (next === 'concise') {
      setIsThemeTransitioning(false);
    }
  }, []);

  const persistTheme = useCallback((manifest) => {
    writeStorageItem(THEME_CONFIG_KEY, {
      activeThemeId: manifest.meta.id,
      activeManifest: manifest,
    });
  }, []);

  const applyTheme = useCallback(
    (manifestInput) => {
      const { manifest } = validateAndNormalizeTheme(manifestInput, DEFAULT_THEME_MANIFEST);
      setActiveThemeState(manifest);
      persistTheme(manifest);
      return manifest;
    },
    [persistTheme]
  );

  const selectWallpaperPresetRef = useRef(null);
  const applyBundledWallpaperRef = useRef(null);

  const selectThemeById = useCallback(
    (id) => {
      const target =
        getBuiltinThemeById(id) || customThemes.find((item) => item.meta.id === id) || null;
      if (!target) return null;
      setActiveThemeState(target);
      persistTheme(target);
      setActiveSavedThemeId(null);
      if (target.colorMode && ALLOWED_COLOR_MODES.includes(target.colorMode)) {
        setColorMode(target.colorMode);
      }
      if (target.bundledWallpaper) {
        applyBundledWallpaperRef.current?.(target);
      } else if (target.meta.id === 'rog-20th-anniversary') {
        selectWallpaperPresetRef.current?.('af-svg-rog-20th', 'dark');
      }
      return target;
    },
    [customThemes, persistTheme, setColorMode]
  );

  const updateThemeTokens = useCallback(
    (partial) => {
      setActiveThemeState((prev) => {
        const next = safeDeepMergeTheme(prev, partial);
        persistTheme(next);
        return next;
      });
    },
    [persistTheme]
  );

  const importThemeJson = useCallback(
    (jsonStr) => {
      const result = parseThemeManifestJson(jsonStr);
      if (!result.valid) {
        return result;
      }
      const imported = result.manifest;
      // Avoid ID collision with built-in presets unless identical
      const isBuiltinId = BUILTIN_THEMES.some((t) => t.meta.id === imported.meta.id);
      const storedManifest = isBuiltinId
        ? {
            ...imported,
            meta: {
              ...imported.meta,
              id: `${imported.meta.id}-custom`,
            },
          }
        : imported;

      setCustomThemes((prev) => {
        const filtered = prev.filter((item) => item.meta.id !== storedManifest.meta.id);
        const next = [storedManifest, ...filtered].slice(0, 24);
        writeStorageItem(CUSTOM_THEMES_KEY, next);
        return next;
      });

      const bundledWpId = storedManifest.bundledWallpaper?.svgMarkup || storedManifest.bundledWallpaper?.dataUrl
        ? `theme-wp-${storedManifest.meta.id}`
        : storedManifest.bundledWallpaper?.presetId || wallpaperMeta.id || 'default';

      const savedEntry = createSavedThemeEntry({
        id: storedManifest.meta.id,
        name: storedManifest.meta.name,
        description: storedManifest.meta.description || '',
        theme: storedManifest,
        wallpaperId: bundledWpId,
      });
      setSavedThemes((prev) => {
        const next = upsertSavedTheme(prev, savedEntry);
        persistSavedThemes(next);
        return next;
      });
      setActiveSavedThemeId(savedEntry.id);

      setActiveThemeState(storedManifest);
      persistTheme(storedManifest);
      if (storedManifest.colorMode && ALLOWED_COLOR_MODES.includes(storedManifest.colorMode)) {
        setColorMode(storedManifest.colorMode);
      }
      if (storedManifest.bundledWallpaper) {
        applyBundledWallpaperRef.current?.(storedManifest);
      }
      return {
        ...result,
        manifest: storedManifest,
        savedEntry,
      };
    },
    [persistTheme, setColorMode, wallpaperMeta.id]
  );

  const exportThemeJson = useCallback(() => {
    return serializeThemeManifest(activeTheme);
  }, [activeTheme]);

  const deleteCustomTheme = useCallback(
    (id) => {
      setCustomThemes((prev) => {
        const next = prev.filter((item) => item.meta.id !== id);
        writeStorageItem(CUSTOM_THEMES_KEY, next);
        return next;
      });
      if (activeTheme.meta.id === id) {
        const fallback = getBuiltinThemeById(DEFAULT_THEME_ID) || DEFAULT_THEME_MANIFEST;
        setActiveThemeState(fallback);
        persistTheme(fallback);
      }
    },
    [activeTheme.meta.id, persistTheme]
  );

  const resetTheme = useCallback(() => {
    const def = getBuiltinThemeById(FRESH_INSTALL_THEME_ID) || MINIMAL_OPTICS_THEME_MANIFEST;
    setActiveThemeState(def);
    persistTheme(def);
    setActiveSavedThemeId(null);
    setColorMode('light');
  }, [persistTheme, setColorMode]);

  const resolveTargetModes = useCallback(
    (scopeOverride) => {
      const scope = scopeOverride || wallpaperApplyScope;
      if (scope === 'all') return ['light', 'dark'];
      if (scope === 'light' || scope === 'dark') return [scope];
      return [resolvedColorMode];
    },
    [wallpaperApplyScope, resolvedColorMode]
  );

  const selectWallpaperPreset = useCallback(
    async (id, scopeOverride) => {
      const targets = resolveTargetModes(scopeOverride);
      const builtin = ALL_WALLPAPER_PRESETS.find((p) => p.id === id);
      if (builtin) {
        let primaryMeta = null;
        setWallpaperSlots((prev) => {
          const next = { ...prev };
          for (const mode of targets) {
            const base = prev[mode] || getFreshInstallWallpaperMetaForMode(mode);
            const isSolidOrDefault = builtin.id === 'default' || builtin.engine === 'solid';
            const updated = normalizeWallpaperMeta(
              {
                id: builtin.id,
                name: builtin.name,
                blurPx: isSolidOrDefault ? 0 : base.blurPx,
                brightnessPct: isSolidOrDefault ? 100 : base.brightnessPct,
                dynamicParams: base.dynamicParams,
              },
              mode
            );
            next[mode] = updated;
            if (!primaryMeta || mode === resolvedColorMode) primaryMeta = updated;
          }
          persistWallpaperSlots(next, resolvedColorMode);
          return next;
        });
        return primaryMeta;
      }

      const existing = customWallpapers.find((w) => w.id === id);
      if (existing) {
        let nextUrl = existing.url || null;
        if (!nextUrl && (!existing.engine || existing.engine === 'image' || existing.engine === 'svg' || existing.engine === 'video')) {
          const rec = await getCustomWallpaperById(id);
          if (rec) {
            nextUrl = registerBlobUrl(createWallpaperObjectUrl(rec));
            setCustomWallpapers((prev) =>
              prev.map((w) => (w.id === id ? { ...w, url: nextUrl } : w))
            );
          }
        }
        let primaryMeta = null;
        setWallpaperSlots((prev) => {
          const next = { ...prev };
          for (const mode of targets) {
            const base = prev[mode] || getDefaultWallpaperMetaForMode(mode);
            const updated = normalizeWallpaperMeta(
              {
                id: existing.id,
                name: existing.name,
                blurPx: base.blurPx,
                brightnessPct: base.brightnessPct,
                dynamicParams: base.dynamicParams,
              },
              mode
            );
            next[mode] = updated;
            if (!primaryMeta || mode === resolvedColorMode) primaryMeta = updated;
          }
          persistWallpaperSlots(next, resolvedColorMode);
          return next;
        });
        return primaryMeta;
      }
      return null;
    },
    [customWallpapers, registerBlobUrl, resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  selectWallpaperPresetRef.current = selectWallpaperPreset;

  const applyBundledWallpaperForTheme = useCallback(
    async (manifest) => {
      const bw = manifest?.bundledWallpaper;
      if (!bw || typeof bw !== 'object') return null;
      const targetScope =
        bw.mode ||
        (manifest.colorMode === 'light' || manifest.colorMode === 'dark' ? manifest.colorMode : 'all');
      const targets = resolveTargetModes(targetScope);

      if (bw.svgMarkup || bw.dataUrl) {
        const wpId = `theme-wp-${manifest.meta?.id || 'custom'}`;
        const saved = await saveBundledThemeWallpaper(wpId, bw, manifest.meta?.name || '主题内置壁纸');
        if (!saved) return null;
        const objectUrl = saved.objectUrl ? registerBlobUrl(saved.objectUrl) : null;
        const item = {
          id: saved.id,
          name: saved.name,
          category: 'custom',
          engine: saved.engine || 'image',
          mode: saved.mode || null,
          bgHex: saved.bgHex || null,
          previewGradient: saved.previewGradient || null,
          posterDataUrl: saved.posterDataUrl || null,
          presetData: saved.presetData || null,
          isDefault: false,
          mimeType: saved.mimeType,
          createdAt: saved.createdAt,
          url: objectUrl,
        };
        setCustomWallpapers((prev) => [item, ...prev.filter((w) => w.id !== item.id)]);
        setWallpaperSlots((prev) => {
          const next = { ...prev };
          for (const mode of targets) {
            const base = prev[mode] || getDefaultWallpaperMetaForMode(mode);
            next[mode] = normalizeWallpaperMeta(
              {
                id: item.id,
                name: item.name,
                blurPx: bw.blurPx !== undefined ? clampWallpaperBlur(bw.blurPx) : 0,
                brightnessPct:
                  bw.brightnessPct !== undefined ? clampWallpaperBrightness(bw.brightnessPct) : 98,
                dynamicParams: base.dynamicParams,
              },
              mode
            );
          }
          persistWallpaperSlots(next, resolvedColorMode);
          return next;
        });
        return item;
      }

      if (bw.presetId && ALL_WALLPAPER_PRESETS.some((p) => p.id === bw.presetId)) {
        const res = await selectWallpaperPreset(bw.presetId, targetScope);
        if (bw.blurPx !== undefined || bw.brightnessPct !== undefined) {
          setWallpaperSlots((prev) => {
            const next = { ...prev };
            for (const mode of targets) {
              const cur = prev[mode] || getDefaultWallpaperMetaForMode(mode);
              next[mode] = {
                ...cur,
                blurPx: bw.blurPx !== undefined ? clampWallpaperBlur(bw.blurPx) : cur.blurPx,
                brightnessPct:
                  bw.brightnessPct !== undefined
                    ? clampWallpaperBrightness(bw.brightnessPct)
                    : cur.brightnessPct,
              };
            }
            persistWallpaperSlots(next, resolvedColorMode);
            return next;
          });
        }
        return res;
      }
      return null;
    },
    [registerBlobUrl, resolveTargetModes, persistWallpaperSlots, resolvedColorMode, selectWallpaperPreset]
  );

  applyBundledWallpaperRef.current = applyBundledWallpaperForTheme;

  const importWallpaperFile = useCallback(
    async (file, scopeOverride) => {
      const saved = await saveCustomWallpaperFile(file);
      const objectUrl = saved.objectUrl ? registerBlobUrl(saved.objectUrl) : null;
      const item = {
        id: saved.id,
        name: saved.name,
        category: 'custom',
        engine: saved.engine || 'image',
        mode: saved.mode || null,
        bgHex: saved.bgHex || null,
        previewGradient: saved.previewGradient || null,
        posterDataUrl: saved.posterDataUrl || null,
        presetData: saved.presetData || null,
        isDefault: false,
        mimeType: saved.mimeType,
        createdAt: saved.createdAt,
        url: objectUrl,
      };
      setCustomWallpapers((prev) => [item, ...prev.filter((w) => w.id !== item.id)]);
      const targets = resolveTargetModes(scopeOverride);
      setWallpaperSlots((prev) => {
        const next = { ...prev };
        for (const mode of targets) {
          const base = prev[mode] || getDefaultWallpaperMetaForMode(mode);
          next[mode] = normalizeWallpaperMeta(
            {
              id: item.id,
              name: item.name,
              blurPx: base.blurPx,
              brightnessPct: base.brightnessPct,
              dynamicParams: base.dynamicParams,
            },
            mode
          );
        }
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
      return item;
    },
    [registerBlobUrl, resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  const deleteCustomWallpaper = useCallback(
    async (id) => {
      await removeCustomWallpaperById(id);
      const removed = customWallpapersRef.current.find((w) => w.id === id);
      setCustomWallpapers((prev) => prev.filter((w) => w.id !== id));
      setWallpaperSlots((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const mode of ['light', 'dark']) {
          if (prev[mode]?.id === id) {
            next[mode] = getFreshInstallWallpaperMetaForMode(mode);
            changed = true;
          }
        }
        if (changed) {
          persistWallpaperSlots(next, resolvedColorMode);
          return next;
        }
        return prev;
      });
      if (removed?.url) {
        // GAP-3: 延迟 revoke blob URL，等 WallpaperLayer crossfade 动画完成 (high 模式 300ms)
        setTimeout(() => {
          revokeTrackedBlobUrl(removed.url);
        }, 400);
      }
    },
    [revokeTrackedBlobUrl, persistWallpaperSlots, resolvedColorMode]
  );

  const setWallpaperBlur = useCallback(
    (px, scopeOverride) => {
      const blurPx = clampWallpaperBlur(px);
      const targets = scopeOverride ? resolveTargetModes(scopeOverride) : [resolvedColorMode];
      setWallpaperSlots((prev) => {
        const next = { ...prev };
        for (const mode of targets) {
          next[mode] = { ...prev[mode], blurPx };
        }
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
    },
    [resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  const setWallpaperBrightness = useCallback(
    (pct, scopeOverride) => {
      const brightnessPct = clampWallpaperBrightness(pct);
      const targets = scopeOverride ? resolveTargetModes(scopeOverride) : [resolvedColorMode];
      setWallpaperSlots((prev) => {
        const next = { ...prev };
        for (const mode of targets) {
          next[mode] = { ...prev[mode], brightnessPct };
        }
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
    },
    [resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  const setWallpaperDynamicParams = useCallback(
    (patch, scopeOverride) => {
      if (!patch || typeof patch !== 'object') return;
      const targets = resolveTargetModes(scopeOverride);
      setWallpaperSlots((prev) => {
        const next = { ...prev };
        for (const mode of targets) {
          const cur = prev[mode] || getDefaultWallpaperMetaForMode(mode);
          const merged = {
            ...(cur.dynamicParams && typeof cur.dynamicParams === 'object' ? cur.dynamicParams : {}),
            ...patch,
          };
          const normalized = normalizeWallpaperMeta({ ...cur, dynamicParams: merged }, mode);
          next[mode] = {
            ...normalized,
            dynamicParams: normalized.dynamicParams || merged,
          };
        }
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
    },
    [resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  const resetWallpaperDynamicParams = useCallback(
    (scopeOverride) => {
      const targets = resolveTargetModes(scopeOverride);
      setWallpaperSlots((prev) => {
        const next = { ...prev };
        for (const mode of targets) {
          const cur = prev[mode] || getDefaultWallpaperMetaForMode(mode);
          const normalized = normalizeWallpaperMeta({ ...cur, dynamicParams: {} }, mode);
          next[mode] = {
            ...normalized,
            dynamicParams: {},
          };
        }
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
    },
    [resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  const resetWallpaper = useCallback(
    (scopeOverride) => {
      const targets = scopeOverride ? resolveTargetModes(scopeOverride) : ['light', 'dark'];
      setWallpaperSlots((prev) => {
        const next = { ...prev };
        for (const mode of targets) {
          next[mode] = getFreshInstallWallpaperMetaForMode(mode);
        }
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
    },
    [resolveTargetModes, persistWallpaperSlots, resolvedColorMode]
  );

  const syncCurrentWallpaperToAllModes = useCallback(
    (sourceMode) => {
      const srcMode = sourceMode === 'dark' || sourceMode === 'light' ? sourceMode : resolvedColorMode;
      setWallpaperSlots((prev) => {
        const src = prev[srcMode] || getDefaultWallpaperMetaForMode(srcMode);
        const clone = {
          ...src,
          dynamicParams: src.dynamicParams ? { ...src.dynamicParams } : {},
        };
        const next = {
          light: normalizeWallpaperMeta(clone, 'light'),
          dark: normalizeWallpaperMeta(clone, 'dark'),
        };
        persistWallpaperSlots(next, resolvedColorMode);
        return next;
      });
      setWallpaperApplyScopeState('all');
    },
    [persistWallpaperSlots, resolvedColorMode]
  );

  const saveCurrentAsTheme = useCallback(
    (name, description = '') => {
      const entry = createSavedThemeEntry({
        name,
        description,
        theme: activeTheme,
        wallpaperId: wallpaperMeta.id || 'default',
      });
      setSavedThemes((prev) => {
        const next = upsertSavedTheme(prev, entry);
        persistSavedThemes(next);
        return next;
      });
      setActiveSavedThemeId(entry.id);
      setActiveThemeState(entry.theme);
      persistTheme(entry.theme);
      return entry;
    },
    [activeTheme, wallpaperMeta.id, persistTheme]
  );

  const applySavedTheme = useCallback(
    (id) => {
      const entry = savedThemes.find((item) => item.id === id);
      if (!entry) return null;
      applyTheme(entry.theme);
      setActiveSavedThemeId(entry.id);
      if (entry.theme?.colorMode && ALLOWED_COLOR_MODES.includes(entry.theme.colorMode)) {
        setColorMode(entry.theme.colorMode);
      }
      if (entry.theme?.bundledWallpaper) {
        applyBundledWallpaperRef.current?.(entry.theme);
      } else if (entry.wallpaperId && ALL_WALLPAPER_PRESETS.some((p) => p.id === entry.wallpaperId)) {
        selectWallpaperPreset(entry.wallpaperId);
      } else if (entry.wallpaperId && customWallpapersRef.current.some((w) => w.id === entry.wallpaperId)) {
        selectWallpaperPreset(entry.wallpaperId);
      }
      return entry;
    },
    [savedThemes, applyTheme, setColorMode, selectWallpaperPreset]
  );

  const overwriteSavedTheme = useCallback(
    (id) => {
      let updated = null;
      setSavedThemes((prev) => {
        const next = overwriteSavedThemeEntry(prev, id, {
          theme: activeTheme,
          wallpaperId: wallpaperMeta.id || 'default',
        });
        persistSavedThemes(next);
        updated = next.find((item) => item.id === id) || null;
        return next;
      });
      if (updated) {
        setActiveSavedThemeId(updated.id);
        setActiveThemeState(updated.theme);
        persistTheme(updated.theme);
      }
      return updated;
    },
    [activeTheme, wallpaperMeta.id, persistTheme]
  );

  const renameSavedTheme = useCallback(
    (id, newName) => {
      let renamed = null;
      setSavedThemes((prev) => {
        const next = renameSavedThemeEntry(prev, id, newName);
        persistSavedThemes(next);
        renamed = next.find((item) => item.id === id) || null;
        return next;
      });
      if (renamed && activeSavedThemeId === id) {
        setActiveThemeState(renamed.theme);
        persistTheme(renamed.theme);
      }
      return renamed;
    },
    [activeSavedThemeId, persistTheme]
  );

  const duplicateSavedTheme = useCallback((id, copyLabel = '副本') => {
    let created = null;
    setSavedThemes((prev) => {
      const next = duplicateSavedThemeEntry(prev, id, copyLabel);
      persistSavedThemes(next);
      created = next.find((item) => !prev.some((p) => p.id === item.id)) || next[0] || null;
      return next;
    });
    return created;
  }, []);

  const deleteSavedTheme = useCallback(
    (id) => {
      setSavedThemes((prev) => {
        const next = deleteSavedThemeEntry(prev, id);
        persistSavedThemes(next);
        return next;
      });
      if (activeSavedThemeId === id) {
        setActiveSavedThemeId(null);
      }
    },
    [activeSavedThemeId]
  );

  const createCustomFromBuiltin = useCallback(
    (builtinId, copyLabel = '副本') => {
      const builtin = getBuiltinThemeById(builtinId);
      if (!builtin) return null;
      const entry = createSavedThemeEntry({
        name: `${builtin.meta.name} (${copyLabel})`,
        description: builtin.meta.description || '',
        theme: builtin,
        wallpaperId: wallpaperMeta.id || 'default',
      });
      setSavedThemes((prev) => {
        const next = upsertSavedTheme(prev, entry);
        persistSavedThemes(next);
        return next;
      });
      return entry;
    },
    [wallpaperMeta.id]
  );

  const exportSavedThemeJson = useCallback(
    (id) => {
      const entry = savedThemes.find((item) => item.id === id);
      if (!entry) return serializeThemeManifest(activeTheme);
      return serializeThemeManifest(entry.theme);
    },
    [savedThemes, activeTheme]
  );

  const stylePreset = activeTheme?.style?.preset || 'minimal-optics';
  const isLiquidGlass3 = false;

  const value = useMemo(
    () => ({
      colorMode,
      resolvedColorMode,
      setColorMode,
      performanceMode,
      setPerformanceMode,
      activeTheme,
      stylePreset,
      isLiquidGlass3,
      presets: BUILTIN_THEMES,
      customThemes,
      savedThemes,
      activeSavedThemeId,
      applyTheme,
      selectThemeById,
      updateThemeTokens,
      importThemeJson,
      exportThemeJson,
      exportSavedThemeJson,
      deleteCustomTheme,
      resetTheme,
      saveCurrentAsTheme,
      applySavedTheme,
      overwriteSavedTheme,
      renameSavedTheme,
      duplicateSavedTheme,
      deleteSavedTheme,
      createCustomFromBuiltin,
      wallpaper,
      wallpaperSlots,
      wallpaperApplyScope,
      setWallpaperApplyScope,
      syncCurrentWallpaperToAllModes,
      wallpaperPresets: ALL_WALLPAPER_PRESETS,
      customWallpapers,
      importWallpaperFile,
      selectWallpaperPreset,
      deleteCustomWallpaper,
      setWallpaperBlur,
      setWallpaperBrightness,
      setWallpaperDynamicParams,
      resetWallpaperDynamicParams,
      resetWallpaper,
      isThemeTransitioning,
    }),
    [
      colorMode,
      resolvedColorMode,
      setColorMode,
      performanceMode,
      setPerformanceMode,
      activeTheme,
      customThemes,
      savedThemes,
      activeSavedThemeId,
      applyTheme,
      selectThemeById,
      updateThemeTokens,
      importThemeJson,
      exportThemeJson,
      exportSavedThemeJson,
      deleteCustomTheme,
      resetTheme,
      saveCurrentAsTheme,
      applySavedTheme,
      overwriteSavedTheme,
      renameSavedTheme,
      duplicateSavedTheme,
      deleteSavedTheme,
      createCustomFromBuiltin,
      wallpaper,
      wallpaperSlots,
      wallpaperApplyScope,
      setWallpaperApplyScope,
      syncCurrentWallpaperToAllModes,
      customWallpapers,
      importWallpaperFile,
      selectWallpaperPreset,
      deleteCustomWallpaper,
      setWallpaperBlur,
      setWallpaperBrightness,
      setWallpaperDynamicParams,
      resetWallpaperDynamicParams,
      resetWallpaper,
      isThemeTransitioning,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme() must be used inside <ThemeProvider>');
  }
  return ctx;
}

export default ThemeContext;
