import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { useTheme } from '../theme/ThemeContext.jsx';
import { computeAccessibleAccentText, safeCssUrl } from '../theme/themeEngine.js';
import { ACCENT_SWATCHES, FONT_LABELS, FONT_STACKS } from '../theme/defaultThemes.js';
import {
  ALLOWED_COLOR_MODES,
  SYSTEM_FONT_PREFIX,
  extractSystemFontFamily,
  sanitizeCssColor,
} from '../theme/themeSchema.js';
import {
  DYNAMIC_WALLPAPER_MAP,
  SOLID_WALLPAPER_MAP,
  buildSvgWallpaperMarkup,
} from '../theme/dynamicWallpapers.js';
import { getCachedWallpaperThumb, renderWebglWallpaperThumb } from '../theme/wallpaperThumbCache.js';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { useToast } from './ToastProvider.jsx';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Panel,
  SidebarItem,
  Slider,
  Switch,
  Tabs,
} from './ui/index.js';
import CustomSelect from './CustomSelect.jsx';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import { MagneticSwitchVisualizer, normalizeSwitchSvgStyle } from './MagneticSwitchVisualizer.jsx';
import Rog20thEmblem from './Rog20thEmblem.jsx';
import ThemePreviewBanner from './ThemePreviewBanner.jsx';
import {
  GlassEffectContainer,
  GlassButton,
  HairlineDivider,
  StatusVersionPill,
  LuminousMicroBadge,
  VisualChoiceTile,
} from './ui/LiquidGlass3Primitives.jsx';

const FALLBACK_LOCAL_SYSTEM_FONTS = [
  'Microsoft YaHei UI',
  'Microsoft YaHei',
  'Segoe UI',
  'SimHei',
  'SimSun',
  'KaiTi',
  'FangSong',
  'Cascadia Code',
  'Consolas',
  'Bahnschrift',
  'Arial',
  'PingFang SC',
];

export function AppearanceHubModal({
  open = false,
  onClose,
  initialTab = 'appearance',
  deviceName = 'AE64-MAX',
  presentation = 'modal',
}) {
  const isPage = presentation === 'page';
  const {
    colorMode,
    resolvedColorMode,
    setColorMode,
    performanceMode,
    setPerformanceMode,
    activeTheme,
    stylePreset,
    isLiquidGlass3,
    presets,
    customThemes,
    savedThemes,
    activeSavedThemeId,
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
    wallpaperPresets,
    customWallpapers,
    importWallpaperFile,
    selectWallpaperPreset,
    deleteCustomWallpaper,
    setWallpaperBlur,
    setWallpaperBrightness,
    setWallpaperDynamicParams,
    resetWallpaperDynamicParams,
    resetWallpaper,
  } = useTheme();

  const { language, t } = useI18n();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);
  const [wallpaperFilter, setWallpaperFilter] = useState('all');
  const [wallpaperQuery, setWallpaperQuery] = useState('');
  const [hexDraft, setHexDraft] = useState('');
  const [systemFonts, setSystemFonts] = useState([]);
  const [systemFontsLoading, setSystemFontsLoading] = useState(false);
  const [previewSwitchOn, setPreviewSwitchOn] = useState(true);
  const [previewSliderVal, setPreviewSliderVal] = useState(65);
  const [previewTabVal, setPreviewTabVal] = useState('a');
  const [previewSwitchPressed, setPreviewSwitchPressed] = useState(false);
  const [newThemeName, setNewThemeName] = useState('');
  const [renamingThemeId, setRenamingThemeId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [webglThumbs, setWebglThumbs] = useState(() => {
    const initial = {};
    for (const key of Object.keys(DYNAMIC_WALLPAPER_MAP)) {
      const cached = getCachedWallpaperThumb(key);
      if (cached) initial[key] = cached;
    }
    return initial;
  });

  useEffect(() => {
    if (!open || (activeTab !== 'wallpapers' && activeTab !== 'appearance')) return undefined;
    const customDynamicPresets = customWallpapers
      .map((w) => w?.presetData)
      .filter((p) => p && (p.engine === 'webgl-optics' || p.engine === 'canvas-ripple'));
    const queue = [...Object.values(DYNAMIC_WALLPAPER_MAP), ...customDynamicPresets].filter(
      (p) =>
        (p.engine === 'webgl-optics' || p.engine === 'webgl-logo' || p.engine === 'canvas-ripple') &&
        !getCachedWallpaperThumb(p.id)
    );
    if (queue.length === 0) return undefined;

    let cancelled = false;
    let rafId = null;
    let cursor = 0;

    const processBatch = () => {
      if (cancelled) return;
      const updates = {};
      let count = 0;
      while (cursor < queue.length && count < 2) {
        const preset = queue[cursor++];
        const url = renderWebglWallpaperThumb(preset);
        if (url) updates[preset.id] = url;
        count += 1;
      }
      if (Object.keys(updates).length > 0) {
        setWebglThumbs((prev) => ({ ...prev, ...updates }));
      }
      if (cursor < queue.length && typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(processBatch);
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(processBatch);
    } else {
      processBatch();
    }

    return () => {
      cancelled = true;
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
    };
  }, [open, activeTab, customWallpapers]);

  const targetWallpaperSlot =
    wallpaperApplyScope === 'light'
      ? wallpaperSlots?.light || wallpaper
      : wallpaperApplyScope === 'dark'
      ? wallpaperSlots?.dark || wallpaper
      : wallpaper;
  const activeDynamicPreset = useMemo(() => {
    const id = targetWallpaperSlot?.id;
    if (!id) return null;
    if (SOLID_WALLPAPER_MAP[id]) return null;
    if (DYNAMIC_WALLPAPER_MAP[id]) return DYNAMIC_WALLPAPER_MAP[id];
    const customMatch = customWallpapers.find((w) => w.id === id);
    if (customMatch?.presetData && customMatch.presetData.engine !== 'solid') {
      return customMatch.presetData;
    }
    return wallpaper?.id === id && wallpaper.customPreset?.engine !== 'solid'
      ? wallpaper.customPreset || null
      : null;
  }, [targetWallpaperSlot?.id, customWallpapers, wallpaper]);
  const activeDynamicParams = targetWallpaperSlot?.dynamicParams || {};
  const isDualWallpaperSynced =
    Boolean(wallpaperSlots?.light?.id) && wallpaperSlots.light.id === wallpaperSlots?.dark?.id;

  const themeFileInputRef = useRef(null);
  const wallpaperFileInputRef = useRef(null);
  const navRef = useRef(null);
  const navPillRef = useRef(null);
  const prevPillRectRef = useRef(null);
  const prevTabRef = useRef(activeTab);
  const pillAnimRef = useRef(null);
  const [navPillRect, setNavPillRect] = useState(null);

  const sidebarDensity = activeTheme?.components?.sidebar?.density || 'comfortable';
  const sidebarIndicator = activeTheme?.components?.sidebar?.activeIndicator || 'pill';
  const radiusScale = activeTheme?.style?.radiusScale || 'apple';

  const measureNavPill = useCallback(
    (animate = false) => {
      const container = navRef.current;
      if (!container) return;
      const activeEl = container.querySelector('[data-active="true"]');
      if (!activeEl || !activeEl.offsetWidth || !activeEl.offsetHeight) return;

      const next = {
        x: activeEl.offsetLeft,
        y: activeEl.offsetTop,
        w: activeEl.offsetWidth,
        h: activeEl.offsetHeight,
      };
      const prev = prevPillRectRef.current;
      const unchanged =
        prev &&
        Math.abs(next.x - prev.x) <= 1 &&
        Math.abs(next.y - prev.y) <= 1 &&
        Math.abs(next.w - prev.w) <= 1 &&
        Math.abs(next.h - prev.h) <= 1;
      if (!animate && unchanged) {
        return;
      }
      prevPillRectRef.current = next;
      setNavPillRect(next);

      const pillEl = navPillRef.current;
      if (pillAnimRef.current) {
        try {
          pillAnimRef.current.cancel();
        } catch {}
        pillAnimRef.current = null;
      }
      if (
        performanceMode === 'concise' ||
        !animate ||
        !prev ||
        !pillEl ||
        typeof pillEl.animate !== 'function' ||
        (Math.abs(next.x - prev.x) <= 1 && Math.abs(next.y - prev.y) <= 1)
      ) {
        return;
      }
      const dy = next.y - prev.y;
      const extraH = Math.abs(dy) > 8 ? Math.min(18, Math.abs(dy) * 0.24) : 0;
      const midY = prev.y + dy * 0.42;
      try {
        const anim = pillEl.animate(
          [
            {
              width: `${prev.w}px`,
              height: `${prev.h}px`,
              transform: `translate3d(${prev.x}px, ${prev.y}px, 0) scale(1, 1)`,
            },
            {
              width: `${next.w}px`,
              height: `${next.h + extraH}px`,
              transform: `translate3d(${next.x}px, ${midY}px, 0) scaleX(0.94) scaleY(1.16)`,
              offset: 0.35,
            },
            {
              width: `${next.w}px`,
              height: `${next.h}px`,
              transform: `translate3d(${next.x}px, ${next.y}px, 0) scale(1, 1)`,
            },
          ],
          { duration: 320, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
        );
        pillAnimRef.current = anim;
        anim.onfinish = () => {
          if (pillAnimRef.current === anim) pillAnimRef.current = null;
        };
      } catch {}
    },
    [performanceMode]
  );

  useLayoutEffect(() => {
    if (!open) {
      prevPillRectRef.current = null;
      prevTabRef.current = activeTab;
      setNavPillRect(null);
      return;
    }
    const tabChanged = prevTabRef.current !== activeTab;
    prevTabRef.current = activeTab;
    measureNavPill(tabChanged && prevPillRectRef.current !== null);
  }, [open, activeTab, language, sidebarDensity, sidebarIndicator, radiusScale, measureNavPill]);

  useEffect(() => {
    if (!open) return undefined;
    let rafId2 = null;
    const rafId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => {
            measureNavPill(false);
            rafId2 = requestAnimationFrame(() => measureNavPill(false));
          })
        : null;
    let ro = null;
    if (typeof ResizeObserver === 'function' && navRef.current) {
      ro = new ResizeObserver(() => measureNavPill(false));
      ro.observe(navRef.current);
      navRef.current.querySelectorAll('button, [data-active]').forEach((el) => ro.observe(el));
    }
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (rafId2 !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId2);
      }
      if (ro) ro.disconnect();
    };
  }, [open, language, sidebarDensity, sidebarIndicator, radiusScale, measureNavPill]);

  const navPillStyle = navPillRect
    ? {
        position: 'absolute',
        top: 0,
        left: 0,
        width: `${navPillRect.w}px`,
        height: `${navPillRect.h}px`,
        transform: `translate3d(${navPillRect.x}px, ${navPillRect.y}px, 0)`,
        opacity: 1,
        pointerEvents: 'none',
      }
    : { opacity: 0, pointerEvents: 'none' };

  const activePalette = resolvedColorMode === 'dark' ? activeTheme.palette.dark : activeTheme.palette.light;
  const resolvedStylePreset = stylePreset || activeTheme?.style?.preset || 'minimal-optics';
  const isLg3 = false;
  const activeColorMode = ALLOWED_COLOR_MODES.includes(colorMode) ? colorMode : 'system';
  const allThemes = useMemo(() => [...presets, ...customThemes], [presets, customThemes]);
  const builtinThemeIds = useMemo(() => new Set(presets.map((p) => p.meta.id)), [presets]);
  const builtinWallpaperIds = useMemo(() => new Set(wallpaperPresets.map((w) => w.id)), [wallpaperPresets]);

  const getLocalizedThemeName = (theme) => {
    const id = theme?.meta?.id;
    const raw = theme?.meta?.name || '';
    if (id && builtinThemeIds.has(id)) {
      return t(`appearance.themes.${id}.name`, raw);
    }
    return raw;
  };

  const getLocalizedWallpaperName = (wp) => {
    const id = wp?.id;
    const raw = wp?.name || '';
    if (id && builtinWallpaperIds.has(id)) {
      return t(`appearance.wallpapers.${id}`, raw);
    }
    return raw;
  };

  const loadSystemFonts = useCallback(async (forceRefresh = false) => {
    setSystemFontsLoading(true);
    try {
      let detected = [];
      if (typeof window !== 'undefined' && window.electronAPI?.listSystemFonts) {
        const res = await window.electronAPI.listSystemFonts({ forceRefresh });
        if (Array.isArray(res?.fonts) && res.fonts.length > 0) {
          detected = res.fonts;
        }
      } else if (typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function') {
        try {
          const local = await window.queryLocalFonts();
          const set = new Set();
          for (const f of local || []) {
            if (f?.family) set.add(String(f.family).trim());
          }
          detected = Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
        } catch {
          detected = [];
        }
      }
      setSystemFonts(detected.length > 0 ? detected : FALLBACK_LOCAL_SYSTEM_FONTS);
    } catch {
      setSystemFonts(FALLBACK_LOCAL_SYSTEM_FONTS);
    } finally {
      setSystemFontsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || systemFonts.length > 0) return;
    loadSystemFonts(false);
  }, [open, systemFonts.length, loadSystemFonts]);

  const localizedFontOptions = useMemo(() => {
    const builtinOpts = FONT_LABELS.map((f) => ({
      value: f.id,
      label: t(`appearance.fonts.${f.id}.label`, f.label),
      subLabel: t(`appearance.fonts.${f.id}.category`, f.category),
      previewFontFamily: FONT_STACKS[f.id],
    }));

    const sysTag = t('appearance.systemFontTag', '本机系统字体');
    const seenSys = new Set();
    const sysOpts = [];

    // Ensure any currently selected system:<Font> appears even before/outside scan list
    const activeTokens = [
      activeTheme?.typography?.uiFont,
      activeTheme?.typography?.titleFont,
      activeTheme?.typography?.monoFont,
    ];
    for (const token of activeTokens) {
      const fam = extractSystemFontFamily(token);
      if (fam && !seenSys.has(fam)) {
        seenSys.add(fam);
        sysOpts.push({
          value: `${SYSTEM_FONT_PREFIX}${fam}`,
          label: fam,
          subLabel: sysTag,
          previewFontFamily: `"${fam}", sans-serif`,
        });
      }
    }

    for (const fam of systemFonts) {
      if (!fam || seenSys.has(fam)) continue;
      seenSys.add(fam);
      sysOpts.push({
        value: `${SYSTEM_FONT_PREFIX}${fam}`,
        label: fam,
        subLabel: sysTag,
        previewFontFamily: `"${fam}", sans-serif`,
      });
    }

    return [...builtinOpts, ...sysOpts];
  }, [t, language, systemFonts, activeTheme?.typography?.uiFont, activeTheme?.typography?.titleFont, activeTheme?.typography?.monoFont]);

  const allWallpapers = useMemo(() => {
    const combined = [...wallpaperPresets, ...customWallpapers];
    const query = wallpaperQuery.trim().toLowerCase();
    return combined.filter((item) => {
      if (wallpaperFilter === 'solid' && item.engine !== 'solid') return false;
      if (wallpaperFilter === 'builtin' && (item.category !== 'builtin' || item.engine === 'solid')) {
        return false;
      }
      if (wallpaperFilter === 'custom' && item.category !== 'custom') return false;
      if (query) {
        const rawMatch = String(item.name || '').toLowerCase().includes(query);
        const colorMatch = String(item.color || item.bgHex || '').toLowerCase().includes(query);
        const locMatch = String(
          item?.id && builtinWallpaperIds.has(item.id) ? t(`appearance.wallpapers.${item.id}`, item.name) : item.name || ''
        )
          .toLowerCase()
          .includes(query);
        if (!rawMatch && !colorMatch && !locMatch) return false;
      }
      return true;
    });
  }, [wallpaperPresets, customWallpapers, wallpaperFilter, wallpaperQuery, builtinWallpaperIds, t]);

  const solidWallpapers = useMemo(
    () => allWallpapers.filter((item) => item.engine === 'solid'),
    [allWallpapers]
  );

  const nonSolidWallpapers = useMemo(
    () => allWallpapers.filter((item) => item.engine !== 'solid'),
    [allWallpapers]
  );

  const blurPercent = Math.round(((Number(wallpaper?.blurPx) || 0) / 32) * 100);

  const handleAccentSwatchClick = (swatch) => {
    updateThemeTokens({
      palette: {
        light: {
          accent: swatch.light,
          accentHover: swatch.lightHover,
          accentText: swatch.accentTextLight,
        },
        dark: {
          accent: swatch.dark,
          accentHover: swatch.darkHover,
          accentText: swatch.accentTextDark,
        },
      },
    });
  };

  const handleApplyHexAccent = () => {
    const schemeKey = resolvedColorMode === 'dark' ? 'dark' : 'light';
    const current = activePalette.accent;
    const validHex = sanitizeCssColor(hexDraft, null);
    if (!validHex) {
      addToast({
        message: t('appearance.invalidHex', '请输入有效的 #RRGGBB 或 rgb/hsl 颜色值'),
        type: 'warning',
      });
      return;
    }
    const accentText = computeAccessibleAccentText(validHex, resolvedColorMode === 'dark');
    updateThemeTokens({
      palette: {
        [schemeKey]: {
          accent: validHex,
          accentHover: validHex,
          accentText,
        },
      },
    });
    if (validHex !== current) {
      setHexDraft('');
    }
  };

  const handleExportTheme = () => {
    try {
      const jsonStr = exportThemeJson();
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${activeTheme.meta.id || 'openflux-hub-theme'}.af-theme.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      addToast({ message: t('appearance.exportSuccess', '主题配置已导出'), type: 'success' });
    } catch (err) {
      addToast({ message: err?.message || t('appearance.exportFailed', '导出失败'), type: 'error' });
    }
  };

  const handleThemeFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importThemeJson(text);
      if (!res.valid) {
        addToast({
          message: res.errors[0] || t('appearance.importInvalid', '主题 JSON 格式无效'),
          type: 'error',
        });
        return;
      }
      addToast({
        message:
          res.warnings.length > 0
            ? `${t('appearance.importSuccess', '已导入主题')}: ${res.manifest.meta.name} (${t('appearance.importWarningsFixed', '{count} 项字段已安全修正').replace('{count}', String(res.warnings.length))})`
            : `${t('appearance.importSuccess', '已导入主题')}: ${res.manifest.meta.name}`,
        type: 'success',
      });
    } catch (err) {
      addToast({ message: err?.message || t('appearance.importReadFailed', '读取主题文件失败'), type: 'error' });
    }
  };

  const getScopeLabel = (scope) =>
    scope === 'light'
      ? t('appearance.wpScopeLight', '浅色模式')
      : scope === 'dark'
      ? t('appearance.wpScopeDark', '深色模式')
      : t('appearance.wpScopeAll', '全模式');

  const handleSelectWallpaperCard = async (item) => {
    await selectWallpaperPreset(item.id, wallpaperApplyScope);
    addToast({
      message: `${t('appearance.wpAppliedTo', '已应用至')}${getScopeLabel(wallpaperApplyScope)}：${getLocalizedWallpaperName(item)}`,
      type: 'success',
      duration: 1800,
    });
  };

  const handleWallpaperFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const item = await importWallpaperFile(file, wallpaperApplyScope);
      addToast({
        message: `${t('appearance.wallpaperImported', '已应用本地壁纸')}（${getScopeLabel(wallpaperApplyScope)}）: ${item.name}`,
        type: 'success',
      });
    } catch (err) {
      addToast({ message: err?.message || t('appearance.wallpaperImportFailed', '壁纸导入失败'), type: 'error' });
    }
  };

  const wallpaperBgStyle = useMemo(() => {
    const solidPreset = wallpaper?.id ? SOLID_WALLPAPER_MAP[wallpaper.id] || null : null;
    if (solidPreset || wallpaper?.engine === 'solid') {
      return {
        backgroundColor: solidPreset?.color || wallpaper?.color || wallpaper?.bgHex || '#F4F5F7',
      };
    }
    if (wallpaper?.engine === 'video') {
      if (wallpaper?.posterDataUrl) {
        return {
          backgroundImage: `url("${wallpaper.posterDataUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        };
      }
      return {
        background:
          resolvedColorMode === 'dark'
            ? 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #312E81 100%)'
            : 'linear-gradient(135deg, #DBEAFE 0%, #E0E7FF 55%, #EDE9FE 100%)',
      };
    }
    const url = wallpaper?.objectUrl || wallpaper?.dataUrl;
    if (!url) {
      const dyn = wallpaper?.id
        ? DYNAMIC_WALLPAPER_MAP[wallpaper.id] || wallpaper?.customPreset || null
        : null;
      if (dyn) {
        const thumb = webglThumbs[dyn.id] || getCachedWallpaperThumb(dyn.id);
        if (thumb) {
          return {
            backgroundImage: `url("${thumb}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          };
        }
        if (dyn.previewGradient) {
          return { background: dyn.previewGradient };
        }
      }
      return {
        background:
          resolvedColorMode === 'dark'
            ? 'radial-gradient(circle at 20% 22%, rgba(59,130,246,0.22), transparent 52%), radial-gradient(circle at 80% 78%, rgba(129,140,248,0.16), transparent 50%), linear-gradient(140deg, #0A0D14 0%, #111723 52%, #0B0F18 100%)'
            : 'radial-gradient(circle at 20% 22%, rgba(96,165,250,0.24), transparent 52%), radial-gradient(circle at 80% 78%, rgba(167,139,250,0.18), transparent 50%), linear-gradient(140deg, #EDF1F7 0%, #E3E9F2 52%, #EAEFF6 100%)',
      };
    }
    return {
      backgroundImage: safeCssUrl(url),
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }, [wallpaper, resolvedColorMode, webglThumbs]);

  const currentTabTitle =
    activeTab === 'wallpapers'
      ? t('appearance.wpTitle', '壁纸库')
      : activeTab === 'components'
      ? t('appearance.compTitle', '自定义组件库')
      : activeTab === 'themes'
      ? t('appearance.themeMgrTitle', '主题管理')
      : t('appearance.title', 'HUB 外观');

  useEffect(() => {
    if (!isPage || !open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPage, open, onClose]);

  if (isPage && !open) return null;

  const workspaceBody = (
    <>
      {/* Hidden file pickers */}
      <input
        ref={themeFileInputRef}
        type="file"
        accept=".json,.af-theme.json,application/json"
        onChange={handleThemeFileChange}
        className="hidden"
      />
      <input
        ref={wallpaperFileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.avif,.mp4,.webm,.mov,.ogv,.svg,.json,.af-wallpaper.json,.html,.htm,image/png,image/jpeg,image/webp,image/avif,video/mp4,video/webm,video/quicktime,video/ogg,image/svg+xml,application/json,text/html"
        onChange={handleWallpaperFileChange}
        className="hidden"
      />

      {/* Liquid Glass 3.0 Unified 52px Modal Topbar (modal mode only; page mode uses host transparent titlebar) */}
      {!isPage && isLg3 && (
        <>
          <div
            data-testid="appearance-lg3-header"
            className="lg3-topbar-island !rounded-none px-5 flex items-center justify-between shrink-0 bg-transparent"
          >
            <div className="flex items-center gap-3 min-w-0">
              <GlassButton
                variant="secondary"
                size="sm"
                onClick={onClose}
                className="!px-3"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{t('appearance.back', '返回')}</span>
              </GlassButton>
              <span className="text-[15px] font-semibold font-title text-[var(--text-primary)] truncate">
                {currentTabTitle}
              </span>
            </div>

            <GlassEffectContainer spacing={10} className="shrink-0">
              <StatusVersionPill
                dotColor={performanceMode === 'concise' ? 'amber' : 'blue'}
              >
                {performanceMode === 'concise'
                  ? t('appearance.perfConciseBadge', '简洁模式已开启')
                  : t('appearance.lg3Badge', 'LG 3.0')}
              </StatusVersionPill>
              <GlassButton
                variant="icon"
                size="sm"
                onClick={onClose}
                aria-label={t('common.close', '关闭')}
                title={t('common.close', '关闭')}
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </GlassButton>
            </GlassEffectContainer>
          </div>
          <HairlineDivider inset={false} />
        </>
      )}

      <div className={isPage ? 'app-body relative z-10 flex-1 min-h-0 w-full flex overflow-hidden' : 'flex flex-1 min-h-0 overflow-hidden'}>
      {/* Left Sidebar (Full-page mode inherits OpenFlux Hub floating sidebar card; modal mode uses clean transparent rail) */}
      <aside
        data-glass={isPage ? 'panel' : undefined}
        className={
          isPage
            ? `sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer flex flex-col justify-between ${
                isLg3 ? 'lg3-sidebar' : ''
              }`
            : `${isLg3 ? 'w-[206px] p-[10px]' : 'w-[216px] p-4'} shrink-0 bg-transparent flex flex-col justify-between`
        }
      >
        <div className="space-y-4">
          {(isPage || !isLg3) && (
            <button
              type="button"
              onClick={onClose}
              className="af-press inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)] cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{t('appearance.back', '返回')}</span>
            </button>
          )}

          <div className="space-y-1.5">
            <div className="px-3 pb-1 text-[11px] font-medium text-[var(--text-secondary)]">
              {t('appearance.personalization', '个性化')}
            </div>
            <div
              ref={navRef}
              className={`relative flex flex-col ${sidebarDensity === 'compact' ? 'space-y-0.5' : 'space-y-1.5'}`}
            >
              <span
                ref={navPillRef}
                aria-hidden="true"
                data-indicator={sidebarIndicator}
                className="af-liquid-pill"
                style={{
                  ...navPillStyle,
                  borderRadius: 'var(--comp-sidebar-radius, var(--radius-in-panel-12, 10px))',
                }}
              />
              <SidebarItem
                active={activeTab === 'wallpapers'}
                onClick={() => setActiveTab('wallpapers')}
                icon={<ImageIcon className="w-4 h-4" strokeWidth={1.75} />}
                label={t('appearance.wallpapersTab', '壁纸库')}
                className="relative z-10 !bg-transparent !border-transparent"
              />
              <SidebarItem
                active={activeTab === 'appearance'}
                onClick={() => setActiveTab('appearance')}
                icon={<Palette className="w-4 h-4" strokeWidth={1.75} />}
                label={t('appearance.hubTab', 'HUB 外观')}
                className="relative z-10 !bg-transparent !border-transparent"
              />
              <SidebarItem
                active={activeTab === 'components'}
                onClick={() => setActiveTab('components')}
                icon={<Layers className="w-4 h-4" strokeWidth={1.75} />}
                label={t('appearance.componentsTab', '组件预设')}
                className="relative z-10 !bg-transparent !border-transparent"
              />
              <SidebarItem
                data-testid="appearance-tab-themes"
                active={activeTab === 'themes'}
                onClick={() => setActiveTab('themes')}
                icon={<Bookmark className="w-4 h-4" strokeWidth={1.75} />}
                label={t('appearance.themesTab', '主题管理')}
                className="relative z-10 !bg-transparent !border-transparent"
              />
            </div>
          </div>
        </div>

        <div className={isLg3 ? 'space-y-1.5 pt-2' : 'space-y-1.5 pt-4 border-t border-[var(--border-hairline)]'}>
          {isLg3 && <HairlineDivider inset={false} className="mb-2.5" />}
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-start"
            style={{ borderRadius: 'var(--radius-in-panel-12)' }}
            icon={<Upload className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={() => themeFileInputRef.current?.click()}
          >
            {t('appearance.importTheme', '导入主题')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-start"
            style={{ borderRadius: 'var(--radius-in-panel-12)' }}
            icon={<Download className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={handleExportTheme}
          >
            {t('appearance.exportTheme', '导出主题')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            style={{ borderRadius: 'var(--radius-in-panel-12)' }}
            icon={<RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={() => {
              resetTheme();
              addToast({ message: t('appearance.resetDone', '已恢复默认主题'), type: 'info' });
            }}
          >
            {t('appearance.resetTheme', '恢复默认主题')}
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={`flex-1 min-w-0 min-h-0 overflow-y-auto bg-transparent custom-scrollbar ${isPage ? 'px-6 lg:px-8 py-5' : 'p-6'}`}>
        {/* ================= TAB 1: HUB 外观 ================= */}
        {activeTab === 'appearance' && (
          <div className={`mx-auto w-full ${isPage ? 'max-w-6xl' : 'max-w-5xl'} ${isLg3 ? 'space-y-6' : 'space-y-5'} af-page-crossfade`}>
            <header className="space-y-1">
              <div className="text-xs text-[var(--text-muted)]">
                {t('appearance.eyebrow', '属于你的个性空间')}
              </div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[22px] font-semibold font-title text-[var(--text-primary)]">
                  {t('appearance.title', 'HUB 外观')}
                </h2>
                {isLg3 ? (
                  <StatusVersionPill dotColor={performanceMode === 'concise' ? 'amber' : 'blue'}>
                    {performanceMode === 'concise'
                      ? t('appearance.perfConciseBadge', '简洁模式已开启')
                      : t('appearance.perfHighBadge', '高性能毛玻璃')}
                  </StatusVersionPill>
                ) : (
                  <Badge variant={performanceMode === 'concise' ? 'warning' : 'accent'} dot>
                    {performanceMode === 'concise'
                      ? t('appearance.perfConciseBadge', '简洁模式已开启')
                      : t('appearance.perfHighBadge', '高性能毛玻璃')}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {t('appearance.subtitle', '颜色、字体、样式与壁纸均实时作用于 HUB 界面')}
              </p>
            </header>
            {isLg3 && <HairlineDivider inset={false} />}

            <div className={`grid grid-cols-1 lg:grid-cols-12 ${isLg3 ? 'gap-6' : 'gap-5'}`}>
              {/* Left Column: Live Mini Preview + Background Sliders */}
              <div className={`lg:col-span-6 ${isLg3 ? 'space-y-5' : 'space-y-4'}`}>
                <Card
                  variant="elevated"
                  padding="md"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  data-lg3-focal={isLg3 ? 'true' : undefined}
                  className={`${isLg3 ? 'lg3-inset-card lg3-focal-inset' : 'af-hover-card'} space-y-4`}
                >
                  {/* Live Mini HUB Window（同心嵌套：外 Card 18px -> 预览窗 12px；悬浮岛 16px -> 信息条 10px） */}
                  <div
                    data-lg3-unobstructed-wallpaper={isLg3 ? 'true' : undefined}
                    className="relative h-56 overflow-hidden border border-[var(--border-hairline)] flex items-center justify-center p-4"
                    style={{
                      borderRadius: 'var(--radius-in-card-10, 12px)',
                    }}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        ...wallpaperBgStyle,
                        filter:
                          performanceMode === 'concise'
                            ? `brightness(${(wallpaper.brightnessPct || 100) / 100})`
                            : `blur(${Math.min(16, (wallpaper.blurPx || 0) * 0.5)}px) brightness(${(wallpaper.brightnessPct || 100) / 100})`,
                      }}
                    />
                    <div
                      className="relative w-full max-w-[300px] p-2.5 space-y-2 border border-[var(--border-hairline)]"
                      style={{
                        borderRadius: 'var(--radius-subcard, 16px)',
                        background: 'var(--mo-frosted-bg, var(--af-lg2-card-bg, var(--surface-glass-card)))',
                        backdropFilter: 'var(--mo-frosted-backdrop, var(--glass-backdrop, none))',
                        WebkitBackdropFilter: 'var(--mo-frosted-backdrop, var(--glass-backdrop, none))',
                        boxShadow: 'var(--mo-card-shadow, var(--comp-card-shadow))',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 px-0.5">
                        <span className="text-[11px] font-semibold font-title text-[var(--text-primary)]">
                          OpenFlux Hub
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {getLocalizedThemeName(activeTheme)}
                        </span>
                      </div>
                      <div
                        className="p-2.5 flex items-center gap-2.5 border border-[var(--border-hairline)]"
                        style={{
                          borderRadius: 'var(--radius-in-subcard-8, 10px)',
                          backgroundColor: 'var(--mo-surface-l2-soft, var(--surface-elevated))',
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--accent-color)' }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {deviceName}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
                            8000Hz · 0.02mm RT
                          </div>
                        </div>
                      </div>
                      {isLg3 ? (
                        <GlassEffectContainer spacing={8} className="w-full justify-end">
                          <span className="h-5 px-2.5 rounded-full inline-flex items-center text-[10px] font-medium bg-white/15 dark:bg-white/10 border border-white/20 text-[var(--text-primary)]">
                            {getLocalizedThemeName(activeTheme)}
                          </span>
                          <span className="h-5 px-2.5 rounded-full inline-flex items-center text-[10px] font-semibold bg-[var(--accent-color)] text-[var(--accent-text)] dark:bg-white/90 dark:text-[#0F0F0F]">
                            {t('appearance.lg3Badge', 'LG 3.0')}
                          </span>
                        </GlassEffectContainer>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          <div className="h-2 rounded-full bg-[var(--accent-color)]/75" />
                          <div className="h-2 rounded-full bg-[var(--text-muted)]/30" />
                          <div className="h-2 rounded-full bg-[var(--text-muted)]/20" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Current Background Info + Change Button */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <span>{t('appearance.currentBg', '当前背景')}</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                          {isDualWallpaperSynced
                            ? t('appearance.wpScopeAllBadge', '全模式共用')
                            : resolvedColorMode === 'dark'
                            ? t('appearance.wpScopeDarkBadge', '深色模式专属')
                            : t('appearance.wpScopeLightBadge', '浅色模式专属')}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate mt-0.5">
                        {getLocalizedWallpaperName(wallpaper)}
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveTab('wallpapers')}
                    >
                      {t('appearance.changeWallpaper', '更换壁纸')}
                    </Button>
                  </div>

                  {/* Side-by-side Blur & Brightness Sliders（同心内凹槽，不嵌套外层 Card 半径） */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className="p-3 border border-[var(--border-hairline)] bg-[var(--mo-surface-l2-soft,var(--surface-elevated))]"
                      style={{ borderRadius: 'var(--radius-in-card-10, 12px)' }}
                    >
                      <Slider
                        data-testid="wallpaper-blur-slider"
                        variant="hybrid"
                        aria-label={t('appearance.bgBlur', '背景模糊度')}
                        label={t('appearance.bgBlur', '背景模糊度')}
                        min={0}
                        max={32}
                        step={1}
                        value={wallpaper.blurPx}
                        valueDisplay={`${blurPercent}%`}
                        disabled={performanceMode === 'concise'}
                        onChange={setWallpaperBlur}
                      />
                    </div>
                    <div
                      className="p-3 border border-[var(--border-hairline)] bg-[var(--mo-surface-l2-soft,var(--surface-elevated))]"
                      style={{ borderRadius: 'var(--radius-in-card-10, 12px)' }}
                    >
                      <Slider
                        data-testid="wallpaper-brightness-slider"
                        variant="hybrid"
                        aria-label={t('appearance.bgBrightness', '背景亮度')}
                        label={t('appearance.bgBrightness', '背景亮度')}
                        min={30}
                        max={150}
                        step={1}
                        value={wallpaper.brightnessPct}
                        valueDisplay={`${wallpaper.brightnessPct}%`}
                        onChange={setWallpaperBrightness}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        resetWallpaper();
                        addToast({ message: t('appearance.wallpaperReset', '已恢复默认背景'), type: 'info' });
                      }}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {t('appearance.resetBg', '恢复默认背景')}
                    </button>
                    {performanceMode === 'concise' && (
                      <button
                        type="button"
                        onClick={() => setPerformanceMode('high')}
                        className="text-xs text-[var(--accent-color)] hover:underline cursor-pointer"
                      >
                        {t('appearance.enableGlass', '切回高性能模式以启用模糊')}
                      </button>
                    )}
                  </div>
                </Card>

                {/* Style & Radii Card (LG3: 4-card style picker focal block) */}
                <Card
                  variant="elevated"
                  padding="md"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  data-lg3-focal={isLg3 ? 'true' : undefined}
                  className={`${isLg3 ? 'lg3-inset-card lg3-focal-inset' : 'af-hover-card'} space-y-3.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                      <SlidersHorizontal className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                      <span>{t('appearance.interfaceStyle', '界面风格与性能模式')}</span>
                    </div>
                    {isLg3 && (
                      <LuminousMicroBadge tone="blue">
                        {t('appearance.lg3Badge', 'LG 3.0')}
                      </LuminousMicroBadge>
                    )}
                  </div>

                  {/* Visual Style Preset Picker: 极简光学 / 液态玻璃 2.0 / 纯净实色 / 紧凑专业 */}
                  <div className="grid grid-cols-2 gap-2" data-testid="style-preset-cards">
                    {[
                      {
                        value: 'minimal-optics',
                        title: t('appearance.styleMinimalOptics', '极简光学（默认低耗）'),
                        desc: t('appearance.styleMinimalOpticsDesc', '高性能微磨砂 + 简洁模式零模糊，三阶明度低占用'),
                        badge: t('appearance.minimalOpticsBadge', '默认'),
                      },
                      {
                        value: 'liquid-glass-2',
                        title: t('appearance.styleLiquidGlass2', '液态玻璃 2.0（光学折射）'),
                        desc: t('appearance.styleLiquidGlass2Desc', '平衡清晰兼顾通透与可读性'),
                      },
                      {
                        value: 'solid-clean',
                        title: t('appearance.styleSolidClean', 'Solid Clean 纯净实色'),
                        desc: t('appearance.styleSolidCleanDesc', '纯净哑光实色界面，清晰零模糊开销'),
                      },
                      {
                        value: 'compact-pro',
                        title: t('appearance.styleCompactPro', 'Compact Pro 紧凑专业'),
                        desc: t('appearance.styleCompactProDesc', '高密度专业紧凑排版，参数一览高效调节'),
                      },
                    ].map((opt) => {
                      const selected = activeTheme.style.preset === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-testid={`style-preset-card-${opt.value}`}
                          aria-pressed={selected}
                          onClick={() => updateThemeTokens({ style: { preset: opt.value } })}
                          className={`af-press text-left p-2.5 border transition-[border-color,background-color,transform] cursor-pointer ${
                            opt.fullWidth ? 'col-span-2' : ''
                          } ${
                            selected
                              ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/60 hover:border-[var(--accent-color)]/45'
                          }`}
                          style={{ borderRadius: 'var(--radius-in-card-10, 12px)' }}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                              {opt.title}
                            </span>
                            {opt.badge && (
                              <LuminousMicroBadge tone="blue" className="shrink-0">
                                {opt.badge}
                              </LuminousMicroBadge>
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {isLg3 && <HairlineDivider inset />}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.stylePreset', '材质风格')}
                      </span>
                      <CustomSelect
                        width="w-full"
                        size="sm"
                        value={activeTheme.style.preset}
                        onChange={(val) => updateThemeTokens({ style: { preset: val } })}
                        options={[
                          { value: 'minimal-optics', label: t('appearance.styleMinimalOptics', '极简光学（默认低耗）') },
                          { value: 'liquid-glass-2', label: t('appearance.styleLiquidGlass2', '液态玻璃 2.0（光学折射）') },
                          { value: 'apple-glass', label: t('appearance.styleAppleGlass', 'Apple Glass 毛玻璃') },
                          { value: 'solid-clean', label: t('appearance.styleSolidClean', 'Solid Clean 纯净实色') },
                          { value: 'compact-pro', label: t('appearance.styleCompactPro', 'Compact Pro 紧凑专业') },
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.radiusScale', '圆角体系')}
                      </span>
                      <CustomSelect
                        width="w-full"
                        size="sm"
                        value={activeTheme.style.radiusScale}
                        onChange={(val) => updateThemeTokens({ style: { radiusScale: val } })}
                        options={[
                          { value: 'apple', label: t('appearance.radiusApple', 'Apple 标准圆角') },
                          { value: 'sharp', label: t('appearance.radiusSharp', 'Sharp 利落硬朗') },
                          { value: 'pill', label: t('appearance.radiusPill', 'Pill 柔和胶囊') },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Slider
                      data-testid="glass-blur-slider"
                      variant="hybrid"
                      label={t('appearance.glassBlur', '毛玻璃模糊')}
                      min={0}
                      max={32}
                      step={1}
                      value={activeTheme.style.glassBlur}
                      valueDisplay={`${activeTheme.style.glassBlur}px`}
                      disabled={performanceMode === 'concise'}
                      onChange={(val) => updateThemeTokens({ style: { glassBlur: val } })}
                    />
                    <Slider
                      data-testid="glass-opacity-slider"
                      variant="hybrid"
                      label={t('appearance.glassOpacity', '表面不透明度')}
                      min={35}
                      max={100}
                      step={1}
                      value={Math.round((activeTheme.style.glassOpacity ?? 0.8) * 100)}
                      valueDisplay={`${Math.round((activeTheme.style.glassOpacity ?? 0.8) * 100)}%`}
                      disabled={performanceMode === 'concise'}
                      onChange={(val) => updateThemeTokens({ style: { glassOpacity: val / 100 } })}
                    />
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.glassOptics', '液态玻璃风格')}
                      </span>
                      <SegmentedPill
                        size="sm"
                        data-testid="appearance-glass-optics-control"
                        ariaLabel={t('appearance.glassOptics', '液态玻璃风格')}
                        value={activeTheme?.surfaces?.glassOptics || 'balanced'}
                        onChange={(glassOptics) => updateThemeTokens({ surfaces: { glassOptics } })}
                        options={[
                          { value: 'balanced', label: t('appearance.glassOpticsBalanced', '平衡清晰') },
                          { value: 'crystal', label: t('appearance.glassOpticsCrystal', '极致通透') },
                        ]}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {t('appearance.glassOpticsHint', '平衡清晰兼顾通透与可读性；极致通透呈现更强边缘折射与菲涅耳高光')}
                    </p>
                  </div>

                  {activeTheme?.style?.preset === 'liquid-glass-2' && (
                    <div className={isLg3 ? 'space-y-2 pt-1' : 'space-y-2 pt-2 border-t border-[var(--border-hairline)]'}>
                      {isLg3 && <HairlineDivider inset className="mb-2" />}
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {t('appearance.glassOverlayMode', '浮层与提示材质')}
                        </span>
                        <SegmentedPill
                          size="sm"
                          data-testid="appearance-glass-overlay-control"
                          ariaLabel={t('appearance.glassOverlayMode', '浮层与提示材质')}
                          disabled={performanceMode === 'concise'}
                          value={activeTheme?.surfaces?.glassOverlayMode || 'liquid'}
                          onChange={(glassOverlayMode) => updateThemeTokens({ surfaces: { glassOverlayMode } })}
                          options={[
                            { value: 'liquid', label: t('appearance.glassOverlayLiquid', '液态折射') },
                            { value: 'translucent', label: t('appearance.glassOverlayTranslucent', '轻透柔雾') },
                            { value: 'frosted', label: t('appearance.glassOverlayFrosted', '稳重磨砂') },
                          ]}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        {t(
                          'appearance.glassOverlayHint',
                          '调节下拉菜单、板载快切、按键详情与气泡提示的玻璃材质；觉得全液态偏透时可切至轻透柔雾或稳重磨砂'
                        )}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('settings.performanceMode', '性能与渲染模式')}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-[var(--radius-btn)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                        {performanceMode === 'concise'
                          ? t('settings.perfConciseLabel', '简洁模式')
                          : t('settings.perfHighLabel', '高性能模式')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {t('settings.performanceModeDesc', '高性能模式开启毛玻璃高斯模糊与界面动效；简洁模式关闭 backdrop-filter 模糊并简化高开销动效以降低系统占用。')}
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        data-testid="perf-mode-high"
                        aria-pressed={performanceMode === 'high'}
                        onClick={() => {
                          setPerformanceMode('high');
                          addToast({
                            message: t('settings.perfSwitchedHigh', '已切换至高性能模式（毛玻璃与完整动效已启用）'),
                            type: 'success',
                            duration: 1800,
                          });
                        }}
                        className={`af-press px-3 py-2 border text-left transition-[background-color,border-color,color,scale] cursor-pointer ${
                          performanceMode === 'high'
                            ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                            : 'bg-[var(--surface-card)]/65 text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]'
                        }`}
                        style={{ borderRadius: 'var(--radius-in-card-10, 12px)' }}
                      >
                        <div className="text-xs font-semibold">{t('settings.perfHighLabel', '高性能模式')}</div>
                        <div className={`text-[10.5px] mt-0.5 ${performanceMode === 'high' ? 'opacity-85' : 'text-[var(--text-muted)]'}`}>
                          {t('settings.perfHighHint', '开启高斯模糊毛玻璃与过渡动效')}
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="perf-mode-concise"
                        aria-pressed={performanceMode === 'concise'}
                        onClick={() => {
                          setPerformanceMode('concise');
                          addToast({
                            message: t('settings.perfSwitchedConcise', '已切换至简洁模式（已关闭毛玻璃模糊与空间动效）'),
                            type: 'info',
                            duration: 1800,
                          });
                        }}
                        className={`af-press px-3 py-2 border text-left transition-[background-color,border-color,color,scale] cursor-pointer ${
                          performanceMode === 'concise'
                            ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                            : 'bg-[var(--surface-card)]/65 text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]'
                        }`}
                        style={{ borderRadius: 'var(--radius-in-card-10, 12px)' }}
                      >
                        <div className="text-xs font-semibold">{t('settings.perfConciseLabel', '简洁模式')}</div>
                        <div className={`text-[10.5px] mt-0.5 ${performanceMode === 'concise' ? 'opacity-85' : 'text-[var(--text-muted)]'}`}>
                          {t('settings.perfConciseHint', '关闭高斯模糊与动效，低耗稳态渲染')}
                        </div>
                      </button>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Right Column: Theme Mode + Presets + Color Layout + Typography (LG3: 去框流式画布 + 0.5px Hairline) */}
              <div className={`lg:col-span-6 ${isLg3 ? 'space-y-6' : 'space-y-4'}`}>
                <Card
                  variant="elevated"
                  padding="md"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'lg3-inset-card !px-1 !py-2' : 'af-hover-card'} space-y-4`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                        <Palette className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                        <span>{t('appearance.themeModeTitle', '主题模式与配色')}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        {activeColorMode === 'light'
                          ? t('appearance.lightMode', '浅色')
                          : activeColorMode === 'dark'
                          ? t('appearance.darkMode', '深色')
                          : t('appearance.systemMode', '跟随系统')}
                      </span>
                    </div>

                    {/* 3-Up Visual Choice Tiles (components.md §7: 52px thumbnail, strict concentric 10px/7px ring, 50/50 system split) */}
                    <div className="grid grid-cols-3 gap-2.5" data-testid="appearance-color-mode-tiles">
                      <VisualChoiceTile
                        data-testid="color-mode-tile-light"
                        selected={activeColorMode === 'light'}
                        label={t('appearance.lightMode', '浅色')}
                        onClick={() => setColorMode('light')}
                        preview={
                          <div className="relative w-full h-full bg-gradient-to-br from-[#EEF3FA] via-[#F7F9FC] to-[#E2EAF7] p-1.5 flex items-stretch gap-1">
                            <div className="w-4 rounded-[4px] bg-white/85 border border-slate-900/10 flex flex-col gap-1 p-0.5 justify-center">
                              <span className="h-1 w-full rounded-full bg-[#3B76F6]" />
                              <span className="h-1 w-3/4 rounded-full bg-slate-400/50" />
                            </div>
                            <div className="flex-1 rounded-[4px] bg-white/90 border border-slate-900/10 p-1 flex flex-col justify-between">
                              <div className="flex items-center justify-between">
                                <span className="h-1 w-6 rounded-full bg-slate-800/70" />
                                <span className="h-1.5 w-1.5 rounded-full bg-[#3B76F6]" />
                              </div>
                              <div className="h-3 rounded-[3px] bg-slate-900/[0.05] border border-slate-900/5" />
                            </div>
                          </div>
                        }
                      />
                      <VisualChoiceTile
                        data-testid="color-mode-tile-dark"
                        selected={activeColorMode === 'dark'}
                        label={t('appearance.darkMode', '深色')}
                        onClick={() => setColorMode('dark')}
                        preview={
                          <div
                            className="relative w-full h-full p-1.5 flex items-stretch gap-1"
                            style={{
                              background:
                                'radial-gradient(circle at 25% 15%, rgba(92,148,250,0.34), transparent 55%), linear-gradient(135deg, #0B0F1A 0%, #121826 100%)',
                            }}
                          >
                            <div className="w-4 rounded-[4px] bg-white/[0.08] border border-white/10 flex flex-col gap-1 p-0.5 justify-center">
                              <span className="h-1 w-full rounded-full bg-[#5C94FA]" />
                              <span className="h-1 w-3/4 rounded-full bg-white/25" />
                            </div>
                            <div className="flex-1 rounded-[4px] bg-black/35 border border-white/10 p-1 flex flex-col justify-between">
                              <div className="flex items-center justify-between">
                                <span className="h-1 w-6 rounded-full bg-white/80" />
                                <span className="h-1.5 w-1.5 rounded-full bg-[#4CDB90]" />
                              </div>
                              <div className="h-3 rounded-[3px] bg-black/40 border border-white/10" />
                            </div>
                          </div>
                        }
                      />
                      <VisualChoiceTile
                        data-testid="color-mode-tile-system"
                        selected={activeColorMode === 'system'}
                        label={t('appearance.systemMode', '跟随系统')}
                        onClick={() => setColorMode('system')}
                        preview={
                          <div className="relative w-full h-full overflow-hidden">
                            {/* Left 50% Light */}
                            <div
                              className="absolute inset-0 bg-gradient-to-br from-[#EEF3FA] via-[#F7F9FC] to-[#E2EAF7] p-1.5 flex items-stretch gap-1"
                              style={{ clipPath: 'inset(0 50% 0 0)' }}
                            >
                              <div className="w-4 rounded-[4px] bg-white/85 border border-slate-900/10 flex flex-col gap-1 p-0.5 justify-center">
                                <span className="h-1 w-full rounded-full bg-[#3B76F6]" />
                                <span className="h-1 w-3/4 rounded-full bg-slate-400/50" />
                              </div>
                              <div className="flex-1 rounded-[4px] bg-white/90 border border-slate-900/10 p-1 flex flex-col justify-between">
                                <span className="h-1 w-6 rounded-full bg-slate-800/70" />
                                <div className="h-3 rounded-[3px] bg-slate-900/[0.05]" />
                              </div>
                            </div>
                            {/* Right 50% Dark */}
                            <div
                              className="absolute inset-0 p-1.5 flex items-stretch gap-1"
                              style={{
                                clipPath: 'inset(0 0 0 50%)',
                                background:
                                  'radial-gradient(circle at 75% 20%, rgba(92,148,250,0.34), transparent 55%), linear-gradient(135deg, #0B0F1A 0%, #121826 100%)',
                              }}
                            >
                              <div className="w-4 rounded-[4px] bg-white/[0.08] border border-white/10" />
                              <div className="flex-1 rounded-[4px] bg-black/35 border border-white/10 p-1 flex flex-col justify-between">
                                <div className="flex justify-end">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#4CDB90]" />
                                </div>
                                <div className="h-3 rounded-[3px] bg-black/40 border border-white/10" />
                              </div>
                            </div>
                            {/* 0.5px Center Split Seam */}
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[0.5px] bg-slate-500/45"
                            />
                          </div>
                        }
                      />
                    </div>
                  </div>
                  {isLg3 && <HairlineDivider inset />}

                  {/* Theme Presets */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[var(--text-secondary)]">
                      {t('appearance.presetsTitle', '主题方案')}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {allThemes.map((item) => {
                        const isSelected = activeTheme.meta.id === item.meta.id;
                        const isCustom = !presets.some((p) => p.meta.id === item.meta.id);
                        const previewPal =
                          resolvedColorMode === 'dark' ? item.palette.dark : item.palette.light;
                        return (
                          <div
                            key={item.meta.id}
                            onClick={() => selectThemeById(item.meta.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                selectThemeById(item.meta.id);
                              }
                            }}
                            className={`af-hover-card group flex items-center justify-between gap-2 px-3 py-2 border transition-[border-color,background-color,box-shadow] duration-200 cursor-pointer ${
                              isSelected
                                ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-color)]/30'
                                : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/60 hover:border-[var(--accent-color)]/45'
                            }`}
                            style={{ borderRadius: 'var(--radius-in-card-10, 12px)' }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {item.meta.id === 'rog-20th-anniversary' ? (
                                <span className="inline-flex items-center justify-center px-1.5 py-0.5 bg-[#09090B] border border-[#DFB96A]/45 rounded-[2px] shrink-0">
                                  <Rog20thEmblem className="w-10 h-5" />
                                </span>
                              ) : (
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: previewPal.accent }}
                                />
                              )}
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {getLocalizedThemeName(item)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={2} />
                              )}
                              {isCustom && (
                                <button
                                  type="button"
                                  aria-label={t('appearance.deleteTheme', '删除自定义主题')}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteCustomTheme(item.meta.id);
                                  }}
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--error-color,#F04248)] cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color Mode Type & Text Contrast & Accent Swatches */}
                  <div className={isLg3 ? 'space-y-2.5 pt-1' : 'space-y-2.5 pt-2 border-t border-[var(--border-hairline)]'}>
                    {isLg3 && <HairlineDivider inset className="mb-2" />}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.colorLayout', '页面色彩排布')}
                      </span>
                      <SegmentedPill
                        size="sm"
                        value={activeTheme.palette.modeType}
                        onChange={(modeType) => updateThemeTokens({ palette: { modeType } })}
                        options={[
                          { value: 'neutral', label: t('appearance.layoutNeutral', '中性工作室') },
                          { value: 'tinted', label: t('appearance.layoutTinted', '微醺着色') },
                          { value: 'high-contrast', label: t('appearance.layoutHighContrast', '高对比') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.textContrast', '文字对比度')}
                      </span>
                      <SegmentedPill
                        size="sm"
                        data-testid="appearance-text-contrast-control"
                        ariaLabel={t('appearance.textContrast', '文字对比度')}
                        value={activeTheme?.typography?.textContrast || 'enhanced'}
                        onChange={(textContrast) => updateThemeTokens({ typography: { textContrast } })}
                        options={[
                          { value: 'standard', label: t('appearance.textContrastStandard', '标准') },
                          { value: 'enhanced', label: t('appearance.textContrastEnhanced', '增强') },
                          { value: 'high', label: t('appearance.textContrastHigh', '高对比') },
                        ]}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
                        {t('appearance.accentColor', '主题强调色')}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        {ACCENT_SWATCHES.map((sw) => {
                          const targetHex = resolvedColorMode === 'dark' ? sw.dark : sw.light;
                          const isCurrent =
                            activePalette.accent.toLowerCase() === targetHex.toLowerCase();
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              title={t(`appearance.swatches.${sw.id}`, sw.name)}
                              onClick={() => handleAccentSwatchClick(sw)}
                              className={`w-6 h-6 rounded-full border transition-[box-shadow,transform] cursor-pointer ${
                                isCurrent
                                  ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--surface-card)]'
                                  : 'border-black/15 hover:ring-2 hover:ring-[var(--border-hairline)]'
                              }`}
                              style={{ backgroundColor: targetHex }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Input
                        size="sm"
                        containerClassName="flex-1"
                        placeholder={t('appearance.customAccentPlaceholder', '自定义强调色（当前 {hex}）').replace('{hex}', activePalette.accent)}
                        value={hexDraft}
                        onChange={(e) => setHexDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyHexAccent();
                          }
                        }}
                      />
                      <Button variant="secondary" size="sm" onClick={handleApplyHexAccent}>
                        {t('appearance.applyColor', '应用色值')}
                      </Button>
                    </div>
                  </div>
                </Card>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* Typography Settings Section (LG3: 去框字体与排版流) */}
                <Card
                  variant="elevated"
                  padding="md"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'lg3-inset-card !px-1 !py-2' : 'af-hover-card'} space-y-3.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                      <Type className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                      <span>{t('appearance.typographyTitle', '字体设置')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadSystemFonts(true)}
                      disabled={systemFontsLoading}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors cursor-pointer disabled:opacity-50"
                      title={t('appearance.refreshSystemFonts', '重新扫描本机系统字体')}
                    >
                      {systemFontsLoading
                        ? t('appearance.loadingSystemFonts', '正在读取本机字体...')
                        : t('appearance.systemFontsCount', '含 {count} 款本机字体').replace(
                            '{count}',
                            String(systemFonts.length)
                          )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.uiFont', '界面正文字体')}
                      </span>
                      <CustomSelect
                        width="w-full"
                        size="sm"
                        searchable
                        searchPlaceholder={t('appearance.searchFontPlaceholder', '搜索内置或本机字体...')}
                        value={activeTheme.typography.uiFont}
                        onChange={(val) => updateThemeTokens({ typography: { uiFont: val } })}
                        options={localizedFontOptions}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.titleFont', '标题展示字体')}
                      </span>
                      <CustomSelect
                        width="w-full"
                        size="sm"
                        searchable
                        searchPlaceholder={t('appearance.searchFontPlaceholder', '搜索内置或本机字体...')}
                        value={activeTheme.typography.titleFont}
                        onChange={(val) => updateThemeTokens({ typography: { titleFont: val } })}
                        options={localizedFontOptions}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.monoFont', '等宽数值字体')}
                      </span>
                      <CustomSelect
                        width="w-full"
                        size="sm"
                        searchable
                        searchPlaceholder={t('appearance.searchFontPlaceholder', '搜索内置或本机字体...')}
                        value={activeTheme.typography.monoFont}
                        onChange={(val) => updateThemeTokens({ typography: { monoFont: val } })}
                        options={localizedFontOptions}
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {t('appearance.fontScale', '文字缩放')}
                      </span>
                      <CustomSelect
                        width="w-full"
                        size="sm"
                        value={String(activeTheme.typography.baseSizeScale)}
                        onChange={(val) =>
                          updateThemeTokens({ typography: { baseSizeScale: Number(val) } })
                        }
                        options={[
                          { value: '0.94', label: t('appearance.fontScaleCompact', '紧凑 (94%)') },
                          { value: '1', label: t('appearance.fontScaleStandard', '标准 (100%)') },
                          { value: '1.05', label: t('appearance.fontScaleComfortable', '舒适 (105%)') },
                          { value: '1.1', label: t('appearance.fontScaleLarge', '大字号 (110%)') },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Specimen Box */}
                  <div
                    className="p-4 border border-[var(--border-hairline)] bg-[var(--surface-card)] text-center space-y-1 rounded-[var(--radius-in-card-10)]"
                  >
                    <div className="text-[17px] font-semibold font-title text-[var(--text-primary)]">
                      OpenFlux Hub · {deviceName}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {t('appearance.specimenSubtitle', '磁轴驱动中心')} ·{' '}
                      <span className="font-mono tabular-nums text-[var(--accent-color)]">
                        0.01mm RT · 8000Hz
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: 壁纸库 (本地壁纸管理) ================= */}
        {activeTab === 'wallpapers' && (
          <div className={`mx-auto w-full max-w-5xl ${isLg3 ? 'space-y-6' : 'space-y-5'} af-page-crossfade`}>
            <header className="space-y-1">
              <div className="text-xs text-[var(--text-muted)]">
                {t('appearance.wpEyebrow', '本地应用内画布')}
              </div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[22px] font-semibold font-title text-[var(--text-primary)]">
                  {t('appearance.wpTitle', '壁纸库')}
                </h2>
                {isLg3 && (
                  <StatusVersionPill dotColor="blue">
                    {getLocalizedWallpaperName(wallpaper)}
                  </StatusVersionPill>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {t(
                  'appearance.wpSubtitle',
                  '导入本地图片或切换内置工作室底纹，仅作用于 HUB 软件背景（离线 IndexedDB 存储）'
                )}
              </p>
            </header>
            {isLg3 && <HairlineDivider inset={false} />}

            {/* Status Summary Bar + Dual-Mode Scope Selector */}
            <Panel variant="operation" padding="sm" className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 border border-[var(--border-hairline)] shrink-0"
                    style={{
                      borderRadius: 'var(--radius-control, 10px)',
                      ...wallpaperBgStyle,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <span>{t('appearance.activeWallpaper', 'HUB 当前背景')}</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                        {isDualWallpaperSynced
                          ? t('appearance.wpScopeAllBadge', '全模式共用')
                          : resolvedColorMode === 'dark'
                          ? t('appearance.wpScopeDarkBadge', '深色模式')
                          : t('appearance.wpScopeLightBadge', '浅色模式')}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {getLocalizedWallpaperName(wallpaper)}
                      <span className="ml-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                        {t('appearance.wallpaperStats', '模糊 {blur}% · 亮度 {brightness}%')
                          .replace('{blur}', String(blurPercent))
                          .replace('{brightness}', String(wallpaper.brightnessPct))}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      resetWallpaper(wallpaperApplyScope);
                      addToast({
                        message: `${t('appearance.restoreDefault', '恢复默认')}（${getScopeLabel(wallpaperApplyScope)}）`,
                        type: 'info',
                        duration: 1600,
                      });
                    }}
                  >
                    {t('appearance.restoreDefault', '恢复默认')}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => wallpaperFileInputRef.current?.click()}
                  >
                    {t('appearance.importLocalImage', '导入本地图片')}
                  </Button>
                </div>
              </div>

              {/* Dual-Mode Apply Scope Bar */}
              <div className="pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {t('appearance.wpApplyScopeLabel', '壁纸生效模式')}
                  </span>
                  <SegmentedPill
                    size="sm"
                    data-testid="wallpaper-scope-selector"
                    ariaLabel={t('appearance.wpApplyScopeLabel', '壁纸生效模式')}
                    value={wallpaperApplyScope}
                    onChange={(nextScope) => setWallpaperApplyScope(nextScope)}
                    options={[
                      {
                        value: 'light',
                        label: (
                          <span className="inline-flex items-center gap-1">
                            <Sun className="w-3 h-3" strokeWidth={1.8} />
                            <span>{t('appearance.wpScopeLight', '浅色模式')}</span>
                          </span>
                        ),
                      },
                      {
                        value: 'dark',
                        label: (
                          <span className="inline-flex items-center gap-1">
                            <Moon className="w-3 h-3" strokeWidth={1.8} />
                            <span>{t('appearance.wpScopeDark', '深色模式')}</span>
                          </span>
                        ),
                      },
                      {
                        value: 'all',
                        label: (
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3 h-3" strokeWidth={1.8} />
                            <span>{t('appearance.wpScopeAll', '全模式')}</span>
                          </span>
                        ),
                      },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setWallpaperApplyScope('light')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                      wallpaperApplyScope === 'light'
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] font-medium'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Sun className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                    <span className="max-w-[110px] truncate">
                      {getLocalizedWallpaperName(wallpaperSlots?.light || wallpaper)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallpaperApplyScope('dark')}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                      wallpaperApplyScope === 'dark'
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] font-medium'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Moon className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                    <span className="max-w-[110px] truncate">
                      {getLocalizedWallpaperName(wallpaperSlots?.dark || wallpaper)}
                    </span>
                  </button>
                  {!isDualWallpaperSynced && (
                    <button
                      type="button"
                      data-testid="wallpaper-sync-all-btn"
                      onClick={() => {
                        const srcMode =
                          wallpaperApplyScope === 'light' || wallpaperApplyScope === 'dark'
                            ? wallpaperApplyScope
                            : resolvedColorMode;
                        syncCurrentWallpaperToAllModes(srcMode);
                        addToast({
                          message: t('appearance.wpSyncedAllToast', '已将当前壁纸同步应用至深浅全模式'),
                          type: 'success',
                          duration: 1800,
                        });
                      }}
                      className="px-2 py-0.5 rounded-full border border-[var(--border-hairline)] text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer font-medium"
                    >
                      {t('appearance.wpSyncToAll', '设为全模式')}
                    </button>
                  )}
                </div>
              </div>
            </Panel>

            {/* Video Wallpaper Parameter Controls (auto-shown when a local video wallpaper is active) */}
            {!activeDynamicPreset && wallpaper?.engine === 'video' && (
              <Card
                variant="default"
                padding="md"
                data-testid="video-wallpaper-params-panel"
                className="space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                    <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                      {t('appearance.wpVideoControlsTitle', '视频壁纸播放控制')}
                    </span>
                    <Badge variant="accent">{t('appearance.wpEngineVideo', '视频壁纸')}</Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => {
                      resetWallpaperDynamicParams();
                      addToast({
                        message: t('appearance.wpParamResetDone', '动态壁纸参数已重置'),
                        type: 'info',
                        duration: 1600,
                      });
                    }}
                  >
                    {t('appearance.wpParamReset', '重置参数')}
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <Slider
                    variant="hybrid"
                    data-testid="video-wp-speed-slider"
                    label={t('appearance.wpParamVideoSpeed', '播放倍速')}
                    min={0.25}
                    max={2.5}
                    step={0.05}
                    value={Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0}
                    valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0).toFixed(2)}x`}
                    disabled={performanceMode === 'concise' || Boolean(activeDynamicParams.paused)}
                    onChange={(speed) => setWallpaperDynamicParams({ speed })}
                  />
                  <div className="flex items-center sm:justify-end">
                    <Switch
                      size="sm"
                      data-testid="video-wp-play-toggle"
                      checked={!activeDynamicParams.paused && performanceMode !== 'concise'}
                      disabled={performanceMode === 'concise'}
                      onChange={(playing) => setWallpaperDynamicParams({ paused: !playing })}
                      label={t('appearance.wpParamVideoPlay', '循环播放 / 暂停')}
                    />
                  </div>
                </div>
              </Card>
            )}

            {/* Dynamic Wallpaper Parameter Controls (auto-shown when an SVG / WebGL dynamic wallpaper is active) */}
            {activeDynamicPreset && (
              <Card
                variant="default"
                padding="md"
                data-testid="dynamic-wallpaper-params-panel"
                className="space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                    <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                      {t('appearance.wpDynamicParamsTitle', '动态壁纸参数调节')}
                    </span>
                    <Badge variant="accent">
                      {activeDynamicPreset.engine === 'svg'
                        ? t('appearance.wpEngineSvg', 'SVG 动态')
                        : activeDynamicPreset.engine === 'webgl-optics'
                        ? t('appearance.wpEngineWebglOptics', 'WebGL 光学')
                        : activeDynamicPreset.engine === 'canvas-ripple'
                        ? t('appearance.wpEngineCodeRipple', '代码涟漪')
                        : activeDynamicPreset.engine === 'interactive-html'
                        ? t('appearance.wpEngineInteractiveHtml', '交互 HTML')
                        : t('appearance.wpEngineWebglLogo', 'WebGL Logo')}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid="dynamic-wp-reset-btn"
                    icon={<RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => {
                      resetWallpaperDynamicParams();
                      addToast({
                        message: t('appearance.wpParamResetDone', '动态壁纸参数已重置'),
                        type: 'info',
                        duration: 1600,
                      });
                    }}
                  >
                    {t('appearance.wpParamReset', '重置参数')}
                  </Button>
                </div>

                {activeDynamicPreset.engine === 'webgl-optics' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <Slider
                      variant="hybrid"
                      data-testid="dynamic-wp-refract-slider"
                      label={t('appearance.wpParamRefractIor', '边缘折射变形 (IOR)')}
                      min={0}
                      max={2}
                      step={0.05}
                      value={Number.isFinite(Number(activeDynamicParams.refract)) ? Number(activeDynamicParams.refract) : 1.0}
                      valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.refract)) ? Number(activeDynamicParams.refract) : 1.0).toFixed(2)}x`}
                      onChange={(refract) => setWallpaperDynamicParams({ refract })}
                    />
                    <Slider
                      variant="hybrid"
                      data-testid="dynamic-wp-dispersion-slider"
                      label={t('appearance.wpParamDispersion', 'RGB 色散')}
                      min={0}
                      max={2}
                      step={0.05}
                      value={Number.isFinite(Number(activeDynamicParams.dispersion)) ? Number(activeDynamicParams.dispersion) : 1.0}
                      valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.dispersion)) ? Number(activeDynamicParams.dispersion) : 1.0).toFixed(2)}x`}
                      onChange={(dispersion) => setWallpaperDynamicParams({ dispersion })}
                    />
                    <Slider
                      variant="hybrid"
                      data-testid="dynamic-wp-speed-slider"
                      label={t('appearance.wpParamSpeed', '动态流速')}
                      min={0}
                      max={2.5}
                      step={0.05}
                      value={Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0}
                      valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0).toFixed(2)}x`}
                      disabled={performanceMode === 'concise'}
                      onChange={(speed) => setWallpaperDynamicParams({ speed })}
                    />
                    <Slider
                      variant="hybrid"
                      data-testid="dynamic-wp-parallax-slider"
                      label={t('appearance.wpParamParallax', '视差深度')}
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={Number.isFinite(Number(activeDynamicParams.parallax)) ? Number(activeDynamicParams.parallax) : 0.65}
                      valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.parallax)) ? Number(activeDynamicParams.parallax) : 0.65).toFixed(2)}`}
                      onChange={(parallax) => setWallpaperDynamicParams({ parallax })}
                    />
                  </div>
                )}

                {activeDynamicPreset.engine === 'webgl-logo' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-refract-slider"
                        label={t('appearance.wpParamLogoRefract', '折射变形 (IOR)')}
                        min={0}
                        max={2}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.refract)) ? Number(activeDynamicParams.refract) : 1.0}
                        valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.refract)) ? Number(activeDynamicParams.refract) : 1.0).toFixed(2)}x`}
                        onChange={(refract) => setWallpaperDynamicParams({ refract })}
                      />
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-dispersion-slider"
                        label={t('appearance.wpParamDispersion', 'RGB 色散')}
                        min={0}
                        max={2}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.dispersion)) ? Number(activeDynamicParams.dispersion) : 1.0}
                        valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.dispersion)) ? Number(activeDynamicParams.dispersion) : 1.0).toFixed(2)}x`}
                        onChange={(dispersion) => setWallpaperDynamicParams({ dispersion })}
                      />
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-logosize-slider"
                        label={t('appearance.wpParamLogoSize', 'Logo 尺寸')}
                        min={0.5}
                        max={1.4}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.logoSize)) ? Number(activeDynamicParams.logoSize) : 0.92}
                        valueDisplay={`${Math.round((Number.isFinite(Number(activeDynamicParams.logoSize)) ? Number(activeDynamicParams.logoSize) : 0.92) * 100)}%`}
                        onChange={(logoSize) => setWallpaperDynamicParams({ logoSize })}
                      />
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-speed-slider"
                        label={t('appearance.wpParamFlowSpeed', '流动速度')}
                        min={0}
                        max={2.5}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0}
                        valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0).toFixed(2)}x`}
                        disabled={performanceMode === 'concise'}
                        onChange={(speed) => setWallpaperDynamicParams({ speed })}
                      />
                    </div>
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
                      <Switch
                        size="sm"
                        data-testid="dynamic-wp-wordmark-toggle"
                        checked={
                          typeof activeDynamicParams.wordmark === 'boolean'
                            ? activeDynamicParams.wordmark
                            : Boolean(activeDynamicPreset.defaultWordmark)
                        }
                        onChange={(wordmark) => setWallpaperDynamicParams({ wordmark })}
                        label={t('appearance.wpParamWordmark', '背景品牌字标 (OPENFLUX / GAMING HUB)')}
                      />
                    </div>
                  </div>
                )}

                {activeDynamicPreset.engine === 'canvas-ripple' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-fontsize-slider"
                        label={t('appearance.wpParamFontSize', '字符大小')}
                        min={10}
                        max={20}
                        step={1}
                        value={Number.isFinite(Number(activeDynamicParams.fontSize)) ? Number(activeDynamicParams.fontSize) : 13}
                        valueDisplay={`${Math.round(Number.isFinite(Number(activeDynamicParams.fontSize)) ? Number(activeDynamicParams.fontSize) : 13)}px`}
                        onChange={(fontSize) => setWallpaperDynamicParams({ fontSize })}
                      />
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-contrast-slider"
                        label={t('appearance.wpParamContrast', '字符显影对比度')}
                        min={0.5}
                        max={1.8}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.contrast)) ? Number(activeDynamicParams.contrast) : 1.0}
                        valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.contrast)) ? Number(activeDynamicParams.contrast) : 1.0).toFixed(2)}x`}
                        onChange={(contrast) => setWallpaperDynamicParams({ contrast })}
                      />
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-speed-slider"
                        label={t('appearance.wpParamFlowSpeed', '流动速度')}
                        min={0}
                        max={2.5}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0}
                        valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0).toFixed(2)}x`}
                        disabled={performanceMode === 'concise'}
                        onChange={(speed) => setWallpaperDynamicParams({ speed })}
                      />
                      <Slider
                        variant="hybrid"
                        data-testid="dynamic-wp-ripple-slider"
                        label={t('appearance.wpParamRippleStrength', '点击涟漪强度')}
                        min={0.3}
                        max={1.8}
                        step={0.05}
                        value={Number.isFinite(Number(activeDynamicParams.rippleStrength)) ? Number(activeDynamicParams.rippleStrength) : 1.0}
                        valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.rippleStrength)) ? Number(activeDynamicParams.rippleStrength) : 1.0).toFixed(2)}x`}
                        disabled={performanceMode === 'concise'}
                        onChange={(rippleStrength) => setWallpaperDynamicParams({ rippleStrength })}
                      />
                    </div>
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-6">
                      <Switch
                        size="sm"
                        data-testid="dynamic-wp-hoverglow-toggle"
                        checked={activeDynamicParams.hoverGlow !== false}
                        onChange={(hoverGlow) => setWallpaperDynamicParams({ hoverGlow })}
                        label={t('appearance.wpParamHoverGlow', '鼠标悬停柔焦发散')}
                      />
                      <Switch
                        size="sm"
                        data-testid="dynamic-wp-eastereggs-toggle"
                        checked={activeDynamicParams.easterEggs !== false}
                        onChange={(easterEggs) => setWallpaperDynamicParams({ easterEggs })}
                        label={t('appearance.wpParamEasterEggs', 'OpenFlux Hub 彩蛋词汇')}
                      />
                    </div>
                  </div>
                )}

                {(activeDynamicPreset.engine === 'svg' || activeDynamicPreset.engine === 'interactive-html') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <Slider
                      variant="hybrid"
                      data-testid="dynamic-wp-speed-slider"
                      label={t('appearance.wpParamSvgSpeed', '流动速率')}
                      min={0.2}
                      max={2.5}
                      step={0.05}
                      value={Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0}
                      valueDisplay={`${(Number.isFinite(Number(activeDynamicParams.speed)) ? Number(activeDynamicParams.speed) : 1.0).toFixed(2)}x`}
                      disabled={performanceMode === 'concise' || Boolean(activeDynamicParams.paused)}
                      onChange={(speed) => setWallpaperDynamicParams({ speed })}
                    />
                    <div className="flex items-center sm:justify-end">
                      <Switch
                        size="sm"
                        data-testid="dynamic-wp-svg-play-toggle"
                        checked={!activeDynamicParams.paused && performanceMode !== 'concise'}
                        disabled={performanceMode === 'concise'}
                        onChange={(playing) => setWallpaperDynamicParams({ paused: !playing })}
                        label={t('appearance.wpParamSvgPlay', '动态播放 / 暂停')}
                      />
                    </div>
                  </div>
                )}
              </Card>
            )}

            {/* Filter Tabs & Search */}
            <div className="flex items-center justify-between gap-4">
              <SegmentedPill
                size="sm"
                data-testid="wallpaper-filter-tabs"
                value={wallpaperFilter}
                onChange={setWallpaperFilter}
                options={[
                  { value: 'all', label: t('appearance.wpAll', '全部壁纸') },
                  { value: 'solid', label: t('appearance.wpSolidGroup', '纯色极简') },
                  { value: 'builtin', label: t('appearance.wpBuiltin', '动态画布') },
                  { value: 'custom', label: t('appearance.wpMine', '我的导入') },
                ]}
              />
              <Input
                size="sm"
                containerClassName="w-56"
                prefixIcon={<Search className="w-3.5 h-3.5" strokeWidth={1.75} />}
                placeholder={t('appearance.searchWp', '搜索壁纸')}
                value={wallpaperQuery}
                onChange={(e) => setWallpaperQuery(e.target.value)}
              />
            </div>

            {/* Wallpaper Grid */}
            {allWallpapers.length === 0 ? (
              <Card variant="elevated" padding="lg" className="text-center space-y-3">
                <p className="text-sm text-[var(--text-secondary)]">
                  {t('appearance.noWallpapers', '暂无匹配的壁纸条目')}
                </p>
                <Button
                  variant="soft"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  onClick={() => wallpaperFileInputRef.current?.click()}
                >
                  {t('appearance.importLocalImage', '导入本地图片')}
                </Button>
              </Card>
            ) : (
              <div className="space-y-6">
                {solidWallpapers.length > 0 && (
                  <section className="space-y-3" data-testid="solid-wallpapers-section">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {t('appearance.wpSolidGroupTitle', '纯色极简')}
                        </h3>
                        <Badge variant="neutral">
                          {t('appearance.wpZeroGpuBadge', '零 GPU 开销')}
                        </Badge>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                        {solidWallpapers.length} {t('appearance.wpCountUnit', '套')}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      {solidWallpapers.map((item) => {
                        const isLightActive = wallpaperSlots?.light?.id === item.id;
                        const isDarkActive = wallpaperSlots?.dark?.id === item.id;
                        const isActive =
                          wallpaperApplyScope === 'light'
                            ? isLightActive
                            : wallpaperApplyScope === 'dark'
                            ? isDarkActive
                            : isLightActive && isDarkActive;
                        const swatchHex = item.color || item.bgHex || '#F4F5F7';
                        const isDarkTone = (item.tone || item.mode) === 'dark';
                        return (
                          <Card
                            key={item.id}
                            data-testid={`solid-wallpaper-card-${item.id}`}
                            variant="interactive"
                            padding="sm"
                            selected={isActive}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isActive}
                            aria-label={getLocalizedWallpaperName(item)}
                            onClick={() => handleSelectWallpaperCard(item)}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectWallpaperCard(item);
                              }
                            }}
                            className="af-lg-subcard af-hover-card space-y-2.5"
                          >
                            <div
                              className="relative h-24 w-full overflow-hidden border flex flex-col justify-between p-2.5"
                              style={{
                                borderRadius: 'var(--radius-subcard, 12px)',
                                backgroundColor: swatchHex,
                                borderColor: isDarkTone ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)',
                              }}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded-[var(--radius-control-inner)] border"
                                  style={{
                                    backgroundColor: isDarkTone ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.85)',
                                    borderColor: isDarkTone ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)',
                                    color: isDarkTone ? '#F4F5F7' : '#141518',
                                  }}
                                >
                                  {swatchHex.toUpperCase()}
                                </span>
                                {(isLightActive || isDarkActive) && (
                                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-color)] text-[var(--accent-text)] inline-flex items-center gap-0.5 shadow-sm">
                                    <Check className="w-2.5 h-2.5" strokeWidth={2.4} />
                                    <span>
                                      {isLightActive && isDarkActive
                                        ? t('appearance.wpScopeAll', '全模式')
                                        : isLightActive
                                        ? t('appearance.lightMode', '浅色')
                                        : t('appearance.darkMode', '深色')}
                                    </span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="h-2 w-10 rounded-full"
                                  style={{
                                    backgroundColor: isDarkTone ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.10)',
                                  }}
                                />
                                <span
                                  className="text-[10px] font-medium"
                                  style={{
                                    color: isDarkTone ? 'rgba(244, 245, 247, 0.70)' : 'rgba(20, 21, 24, 0.58)',
                                  }}
                                >
                                  {isDarkTone
                                    ? t('appearance.darkMode', '深色')
                                    : t('appearance.lightMode', '浅色')}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 px-0.5">
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                                  {getLocalizedWallpaperName(item)}
                                </div>
                                <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                                  {t('appearance.wpSolidEngineTag', '纯色画布 · 零 GPU')}
                                </div>
                              </div>
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border"
                                style={{
                                  backgroundColor: swatchHex,
                                  borderColor: isDarkTone ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.16)',
                                }}
                              />
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  </section>
                )}

                {nonSolidWallpapers.length > 0 && (
                  <section className="space-y-3" data-testid="dynamic-wallpapers-section">
                    {solidWallpapers.length > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {t('appearance.wpDynamicGroupTitle', '动态与自定义壁纸')}
                        </h3>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          {nonSolidWallpapers.length} {t('appearance.wpCountUnit', '套')}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <style>{`
                        .af-wp-static-thumb .af-wp-float-a,
                        .af-wp-static-thumb .af-wp-float-b,
                        .af-wp-static-thumb .af-wp-arc,
                        .af-wp-static-thumb .af-wp-ambient,
                        .af-wp-static-thumb .af-wp-sheen {
                          animation: none !important;
                        }
                      `}</style>
                      {nonSolidWallpapers.map((item) => {
                  const isLightActive = wallpaperSlots?.light?.id === item.id;
                  const isDarkActive = wallpaperSlots?.dark?.id === item.id;
                  const isActive =
                    wallpaperApplyScope === 'light'
                      ? isLightActive
                      : wallpaperApplyScope === 'dark'
                      ? isDarkActive
                      : isLightActive && isDarkActive;
                  const isCustom = item.category === 'custom';
                  const dynPreset = DYNAMIC_WALLPAPER_MAP[item.id] || item.presetData || null;
                  const webglThumbUrl =
                    dynPreset &&
                    (dynPreset.engine === 'webgl-optics' ||
                      dynPreset.engine === 'webgl-logo' ||
                      dynPreset.engine === 'canvas-ripple')
                      ? webglThumbs[dynPreset.id] || webglThumbs[item.id] || getCachedWallpaperThumb(dynPreset.id) || getCachedWallpaperThumb(item.id)
                      : null;
                  const engineLabel =
                    item.engine === 'video'
                      ? t('appearance.wpEngineVideo', '视频壁纸')
                      : item.engine === 'svg'
                      ? t('appearance.wpEngineSvg', 'SVG 动态')
                      : item.engine === 'webgl-optics'
                      ? t('appearance.wpEngineWebglOptics', 'WebGL 光学')
                      : item.engine === 'canvas-ripple'
                      ? t('appearance.wpEngineCodeRipple', '代码涟漪')
                      : item.engine === 'interactive-html'
                      ? t('appearance.wpEngineInteractiveHtml', '交互 HTML')
                      : item.engine === 'webgl-logo'
                      ? t('appearance.wpEngineWebglLogo', 'WebGL Logo')
                      : null;
                  const modeLabel =
                    item.mode === 'light'
                      ? t('appearance.lightMode', '浅色')
                      : item.mode === 'dark'
                      ? t('appearance.darkMode', '深色')
                      : null;
                  return (
                    <Card
                      key={item.id}
                      variant="interactive"
                      padding="sm"
                      selected={isActive}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isActive}
                      aria-label={getLocalizedWallpaperName(item)}
                      onClick={() => handleSelectWallpaperCard(item)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectWallpaperCard(item);
                        }
                      }}
                      className="af-lg-subcard af-hover-card space-y-2.5"
                    >
                      <div
                        className="relative h-28 w-full overflow-hidden border border-[var(--border-hairline)] flex items-center justify-center"
                        style={{
                          borderRadius: 'var(--radius-subcard, 12px)',
                          backgroundImage:
                            item.engine === 'video'
                              ? item.posterDataUrl
                                ? `url("${item.posterDataUrl}")`
                                : 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #312E81 100%)'
                              : item.url
                              ? safeCssUrl(item.url)
                              : item.id === 'default' && resolvedColorMode === 'dark'
                              ? 'radial-gradient(circle at 20% 24%, rgba(59,130,246,0.24), transparent 52%), radial-gradient(circle at 80% 76%, rgba(129,140,248,0.18), transparent 50%), linear-gradient(140deg, #0A0D14 0%, #111723 100%)'
                              : item.previewGradient || undefined,
                          backgroundColor: dynPreset?.bgHex || (!item.url && !item.previewGradient ? 'var(--surface-elevated)' : undefined),
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      >
                        {item.engine === 'video' && item.url && !item.posterDataUrl && (
                          <video
                            src={item.url}
                            muted
                            playsInline
                            preload="metadata"
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                          />
                        )}
                        {dynPreset?.engine === 'svg' && !item.url && (
                          <div
                            className="af-wp-static-thumb absolute inset-0 pointer-events-none"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{
                              __html: buildSvgWallpaperMarkup(dynPreset, `af-wp-thumb-${item.id}`),
                            }}
                          />
                        )}
                        {webglThumbUrl && (
                          <img
                            src={webglThumbUrl}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                          />
                        )}
                        {item.id === 'default' && (
                          <svg viewBox="0 0 120 120" className="w-16 h-16 opacity-90" fill="none" aria-hidden="true">
                            <rect
                              x="20"
                              y="35"
                              width="68"
                              height="20"
                              rx="10"
                              fill={resolvedColorMode === 'dark' ? '#252D3D' : '#E2E8F0'}
                              stroke={resolvedColorMode === 'dark' ? 'rgba(226,232,240,0.3)' : 'rgba(255,255,255,0.9)'}
                              strokeWidth="1.2"
                            />
                            <rect
                              x="32"
                              y="65"
                              width="68"
                              height="20"
                              rx="10"
                              fill={resolvedColorMode === 'dark' ? '#252D3D' : '#E2E8F0'}
                              stroke={resolvedColorMode === 'dark' ? 'rgba(226,232,240,0.3)' : 'rgba(255,255,255,0.9)'}
                              strokeWidth="1.2"
                            />
                          </svg>
                        )}
                        {(engineLabel || modeLabel) && (
                          <div className="absolute bottom-2 left-2 flex items-center gap-1">
                            {engineLabel && (
                              <span
                                className="px-1.5 py-0.5 text-[10px] font-medium rounded-[var(--radius-control-inner)] backdrop-blur-md border"
                                style={{
                                  background: item.mode === 'light' ? 'rgba(255,255,255,0.72)' : 'rgba(15,23,42,0.68)',
                                  borderColor: item.mode === 'light' ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)',
                                  color: item.mode === 'light' ? '#0F172A' : '#F8FAFC',
                                }}
                              >
                                {engineLabel}
                              </span>
                            )}
                            {modeLabel && (
                              <span
                                className="px-1.5 py-0.5 text-[10px] font-medium rounded-[var(--radius-control-inner)] backdrop-blur-md border"
                                style={{
                                  background: item.mode === 'light' ? 'rgba(255,255,255,0.72)' : 'rgba(15,23,42,0.68)',
                                  borderColor: item.mode === 'light' ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)',
                                  color: item.mode === 'light' ? '#0F172A' : '#F8FAFC',
                                }}
                              >
                                {modeLabel}
                              </span>
                            )}
                          </div>
                        )}
                        {(isLightActive || isDarkActive) && (
                          <span
                            className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-color)] text-[var(--accent-text)] inline-flex items-center gap-1 shadow-sm"
                          >
                            <Check className="w-3 h-3" strokeWidth={2.2} />
                            <span>
                              {isLightActive && isDarkActive
                                ? t('appearance.wpScopeAll', '全模式')
                                : isLightActive
                                ? t('appearance.lightMode', '浅色')
                                : t('appearance.darkMode', '深色')}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {getLocalizedWallpaperName(item)}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">
                            {isCustom
                              ? t('appearance.wpCustomBadge', '本地导入 · IndexedDB')
                              : engineLabel || t('appearance.wpBuiltinBadge', '内置预设')}
                          </div>
                        </div>
                        {isCustom && (
                          <button
                            type="button"
                            aria-label={t('appearance.deleteWallpaper', '删除自定义壁纸')}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCustomWallpaper(item.id);
                            }}
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--error-color,#F04248)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </Card>
                  );
                })}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: 组件预设 ================= */}
        {activeTab === 'components' && (
          <div className={`mx-auto w-full max-w-5xl ${isLg3 ? 'space-y-6' : 'space-y-5'} af-page-crossfade`}>
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs text-[var(--text-muted)]">
                  {t('appearance.compEyebrow', 'Design Tokens & 11 组件外观预设')}
                </div>
                <h2 className="text-[22px] font-semibold font-title text-[var(--text-primary)]">
                  {t('appearance.compTitle', '自定义组件库')}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    'appearance.compSubtitle',
                    '针对按钮、卡片、侧栏、开关、滑块、键帽与页面动效进行精细化预设调整，并可随主题 JSON 导出'
                  )}
                </p>
              </div>
              <Button
                variant="soft"
                size="sm"
                icon={<Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={() => setActiveTab('themes')}
              >
                {t('appearance.themeMgrSaveFromComp', '保存为自定义主题')}
              </Button>
            </header>
            {isLg3 && <HairlineDivider inset={false} />}

            {/* Live Component Strip (LG3: 聚焦预览舞台) */}
            <Card
              variant="default"
              padding="md"
              data-testid="comp-live-preview-card"
              data-lg3-surface={isLg3 ? 'inset' : undefined}
              data-lg3-focal={isLg3 ? 'true' : undefined}
              className={isLg3 ? 'lg3-inset-card lg3-focal-inset' : 'af-hover-card'}
            >
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                <div className="flex-1 min-w-0 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--primary-color)] shrink-0" />
                      {t('appearance.livePreviewStrip', '组件实时预览区')}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge variant="accent" dot>
                        {activeTheme.style.preset}
                      </Badge>
                      <Badge variant="neutral">{activeTheme.style.radiusScale}</Badge>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary" size="sm">
                      {t('appearance.previewPrimaryBtn', '主按钮')}
                    </Button>
                    <Button variant="soft" size="sm">
                      {t('appearance.previewSoftBtn', '柔和按钮')}
                    </Button>
                    <Button variant="outline" size="sm">
                      {t('appearance.previewOutlineBtn', '描边按钮')}
                    </Button>
                    <Tabs
                      variant={activeTheme.components.tabs.variant}
                      value={previewTabVal}
                      onChange={setPreviewTabVal}
                      items={[
                        { id: 'a', label: t('appearance.previewTabTrigger', '触发行程') },
                        { id: 'b', label: t('appearance.previewTabRt', '快速触发') },
                      ]}
                    />
                    <Switch
                      checked={previewSwitchOn}
                      onChange={setPreviewSwitchOn}
                      label={t('appearance.previewSwitchRt', 'RT 连续模式')}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                    <Input size="sm" placeholder={t('appearance.previewInputPlaceholder', '输入配置文件名称')} />
                    <Slider
                      variant="hybrid"
                      label={t('appearance.previewSliderLabel', '死区灵敏度')}
                      min={0}
                      max={100}
                      value={previewSliderVal}
                      valueDisplay={`${(previewSliderVal / 100).toFixed(2)}mm`}
                      onChange={setPreviewSliderVal}
                    />
                    <div className="flex items-center gap-2 justify-end">
                      {['W', 'A', 'S', 'D'].map((k) => (
                        <div
                          key={k}
                          className="af-keycap w-9 h-9 flex items-center justify-center text-xs font-mono font-medium bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] transition-[box-shadow,border-radius,border-width] duration-150"
                          style={{
                            borderRadius: 'var(--comp-keycap-radius, var(--radius-keycap, 8px))',
                            boxShadow: 'var(--comp-keycap-shadow, none)',
                          }}
                        >
                          {k}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Interactive Magnetic Switch Preview */}
                <div
                  role="button"
                  tabIndex={0}
                  data-testid="comp-live-switch-preview"
                  aria-label={t('appearance.magneticSwitchTitle', '四方磁轴外观样式')}
                  onPointerDown={() => setPreviewSwitchPressed(true)}
                  onPointerUp={() => setPreviewSwitchPressed(false)}
                  onPointerLeave={() => setPreviewSwitchPressed(false)}
                  onPointerCancel={() => setPreviewSwitchPressed(false)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setPreviewSwitchPressed(true);
                    }
                  }}
                  onKeyUp={() => setPreviewSwitchPressed(false)}
                  className="shrink-0 w-full lg:w-[138px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--surface-card)]/75 flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-1.5 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
                  style={{ borderRadius: 'var(--radius-control, 12px)' }}
                >
                  <MagneticSwitchVisualizer
                    travel={previewSwitchPressed ? 2.8 : Number(((previewSliderVal / 100) * 3.5).toFixed(2))}
                    maxTravel={3.5}
                    styleId={activeTheme?.switchSvgStyle}
                    showGrid={activeTheme?.switchDotGrid}
                    showHall={activeTheme?.switchMagneticLines}
                    isDark={resolvedColorMode === 'dark'}
                    width={96}
                    height={112}
                  />
                  <div className="text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                    {(previewSwitchPressed ? 2.8 : (previewSliderVal / 100) * 3.5).toFixed(2)}mm
                  </div>
                </div>
              </div>
            </Card>

            {/* Magnetic Switch Visualizer Style & Options */}
            <Card
              variant="elevated"
              padding="md"
              data-testid="magnetic-switch-style-card"
              className="af-hover-card space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {t('appearance.magneticSwitchTitle', '四方磁轴外观样式')}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t(
                      `appearance.switchStyle${
                        normalizeSwitchSvgStyle(activeTheme?.switchSvgStyle) === 'cad'
                          ? 'Cad'
                          : normalizeSwitchSvgStyle(activeTheme?.switchSvgStyle) === 'glacier'
                          ? 'Glacier'
                          : 'Crystal'
                      }Desc`,
                      '切换磁轴透视风格与辅助参考线显示'
                    )}
                  </p>
                </div>
                <SegmentedPill
                  size="sm"
                  data-testid="magnetic-switch-style-pill"
                  value={normalizeSwitchSvgStyle(activeTheme?.switchSvgStyle)}
                  onChange={(styleId) => {
                    updateThemeTokens({ switchSvgStyle: styleId });
                    const labelMap = {
                      crystal: t('appearance.switchStyleCrystal', '冰晶透视版'),
                      cad: t('appearance.switchStyleCad', '精密 CAD 线框'),
                      glacier: t('appearance.switchStyleGlacier', '冰川蓝磨砂版'),
                    };
                    addToast({
                      message: t('appearance.toastSwitchStyleUpdated', '四方磁轴风格已切换为：{style}').replace(
                        '{style}',
                        labelMap[styleId] || styleId
                      ),
                      type: 'success',
                      duration: 1800,
                    });
                  }}
                  options={[
                    { id: 'crystal', label: t('appearance.switchStyleCrystal', '冰晶透视版') },
                    { id: 'cad', label: t('appearance.switchStyleCad', '精密 CAD 线框') },
                    { id: 'glacier', label: t('appearance.switchStyleGlacier', '冰川蓝磨砂版') },
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-[var(--border-hairline)]">
                <Switch
                  size="sm"
                  data-testid="magnetic-switch-grid-toggle"
                  checked={Boolean(activeTheme?.switchDotGrid)}
                  onChange={(checked) => {
                    updateThemeTokens({ switchDotGrid: checked });
                    addToast({
                      message: t('appearance.toastSwitchGridUpdated', '点阵参考网格已更新'),
                      type: 'info',
                      duration: 1500,
                    });
                  }}
                  label={t('appearance.switchShowGrid', '显示点阵参考网格')}
                />
                <Switch
                  size="sm"
                  data-testid="magnetic-switch-hall-toggle"
                  checked={Boolean(activeTheme?.switchMagneticLines)}
                  onChange={(checked) => {
                    updateThemeTokens({ switchMagneticLines: checked });
                    addToast({
                      message: t('appearance.toastSwitchHallUpdated', '底部霍尔与磁感线显示已更新'),
                      type: 'info',
                      duration: 1500,
                    });
                  }}
                  label={t('appearance.switchShowHall', '显示底部霍尔与磁感线')}
                />
              </div>
            </Card>

            {/* Component Token Overrides Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <Card variant="elevated" padding="sm" className="af-hover-card space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {t('appearance.compButtonTitle', '按钮样式 (Button)')}
                </span>
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.button.variant}
                  onChange={(variant) => updateThemeTokens({ components: { button: { variant } } })}
                  options={[
                    { value: 'solid', label: t('appearance.compBtnSolid', 'Solid 实色填充') },
                    { value: 'soft', label: t('appearance.compBtnSoft', 'Soft 柔和半透') },
                    { value: 'outline', label: t('appearance.compBtnOutline', 'Outline 细线描边') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.button.radiusMode}
                  onChange={(radiusMode) =>
                    updateThemeTokens({ components: { button: { radiusMode } } })
                  }
                  options={[
                    { value: 'inherit', label: t('appearance.compBtnRadiusInherit', '跟随主题圆角') },
                    { value: 'pill', label: t('appearance.compBtnRadiusPill', '胶囊全圆角') },
                    { value: 'sharp', label: t('appearance.compBtnRadiusSharp', '锐利方角') },
                  ]}
                />
              </Card>

              <Card variant="elevated" padding="sm" className="af-hover-card space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {t('appearance.compCardPanelTitle', '卡片与面板 (Card / Panel)')}
                </span>
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.card.elevation}
                  onChange={(elevation) => updateThemeTokens({ components: { card: { elevation } } })}
                  options={[
                    { value: 'glass', label: t('appearance.compCardGlass', 'Card: Glass 毛玻璃半透') },
                    { value: 'flat', label: t('appearance.compCardFlat', 'Card: Flat 平面实色') },
                    { value: 'bordered', label: t('appearance.compCardBordered', 'Card: Bordered 极简框线') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.card.borderStyle}
                  onChange={(borderStyle) =>
                    updateThemeTokens({ components: { card: { borderStyle } } })
                  }
                  options={[
                    { value: 'hairline', label: t('appearance.compBorderHairline', 'Border: Hairline 微细发丝线') },
                    { value: 'solid', label: t('appearance.compBorderSolid', 'Border: Solid 清晰实线') },
                    { value: 'none', label: t('appearance.compBorderNone', 'Border: None 无边框') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.panel.variant}
                  onChange={(variant) => updateThemeTokens({ components: { panel: { variant } } })}
                  options={[
                    { value: 'glass', label: t('appearance.compPanelGlass', 'Panel: Glass 毛玻璃容器') },
                    { value: 'solid', label: t('appearance.compPanelSolid', 'Panel: Solid 实色容器') },
                    { value: 'bordered', label: t('appearance.compPanelBordered', 'Panel: Bordered 线框容器') },
                  ]}
                />
              </Card>

              <Card variant="elevated" padding="sm" className="af-hover-card space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {t('appearance.compSidebarTitle', '侧栏导航 (Sidebar)')}
                </span>
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.sidebar.activeIndicator}
                  onChange={(activeIndicator) =>
                    updateThemeTokens({ components: { sidebar: { activeIndicator } } })
                  }
                  options={[
                    { value: 'pill', label: t('appearance.compSidebarPill', 'Pill 卡片高亮') },
                    { value: 'left-bar', label: t('appearance.compSidebarLeftBar', 'Left Bar 左侧竖条') },
                    { value: 'soft-pill', label: t('appearance.compSidebarSoftPill', 'Soft Pill 强调胶囊') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.sidebar.density}
                  onChange={(density) =>
                    updateThemeTokens({ components: { sidebar: { density } } })
                  }
                  options={[
                    { value: 'comfortable', label: t('appearance.compSidebarComfortable', '舒适行距') },
                    { value: 'compact', label: t('appearance.compSidebarCompact', '紧凑高密度') },
                  ]}
                />
              </Card>

              <Card variant="elevated" padding="sm" className="af-hover-card space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {t('appearance.compInputTabsTitle', '输入与选项 (Input / Tabs)')}
                </span>
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.input.variant}
                  onChange={(variant) => updateThemeTokens({ components: { input: { variant } } })}
                  options={[
                    { value: 'filled', label: t('appearance.compInputFilled', 'Filled 填充输入框') },
                    { value: 'outlined', label: t('appearance.compInputOutlined', 'Outlined 描边输入框') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.tabs.variant}
                  onChange={(variant) => updateThemeTokens({ components: { tabs: { variant } } })}
                  options={[
                    { value: 'pill', label: t('appearance.compTabsPill', 'Pill 分段胶囊') },
                    { value: 'underline', label: t('appearance.compTabsUnderline', 'Underline 下划线页签') },
                  ]}
                />
              </Card>

              <Card variant="elevated" padding="sm" className="af-hover-card space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {t('appearance.compSwitchKeycapTitle', '开关与键帽 (Switch / Keycap)')}
                </span>
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.switch.trackStyle}
                  onChange={(trackStyle) =>
                    updateThemeTokens({ components: { switch: { trackStyle } } })
                  }
                  options={[
                    { value: 'apple-pill', label: t('appearance.compSwitchPill', 'Apple Pill 圆润胶囊') },
                    { value: 'square-toggle', label: t('appearance.compSwitchSquare', 'Square Toggle 方正拨片') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.keycap.style}
                  onChange={(style) => updateThemeTokens({ components: { keycap: { style } } })}
                  options={[
                    { value: 'apple-soft', label: t('appearance.compKeycapSoft', 'Apple Soft 柔和键帽') },
                    { value: 'mechanical-bevel', label: t('appearance.compKeycapMechanical', 'Mechanical 机械斜角') },
                    { value: 'flat', label: t('appearance.compKeycapFlat', 'Flat 扁平极简') },
                  ]}
                />
              </Card>

              <Card variant="elevated" padding="sm" className="af-hover-card space-y-2">
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {t('appearance.sliderBadgeModalTitle', '滑块、徽章与弹窗 (Slider / Badge / Modal)')}
                </span>
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.slider.thumbStyle}
                  onChange={(thumbStyle) =>
                    updateThemeTokens({ components: { slider: { thumbStyle } } })
                  }
                  options={[
                    { value: 'circle', label: t('appearance.compSliderCircle', 'Slider: Circle 圆形滑块') },
                    { value: 'pill', label: t('appearance.compSliderPill', 'Slider: Pill 胶囊滑块') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.badge.variant}
                  onChange={(variant) => updateThemeTokens({ components: { badge: { variant } } })}
                  options={[
                    { value: 'soft', label: t('appearance.compBadgeSoft', 'Badge: Soft 柔和底色') },
                    { value: 'outline', label: t('appearance.compBadgeOutline', 'Badge: Outline 线框描边') },
                    { value: 'solid', label: t('appearance.compBadgeSolid', 'Badge: Solid 高对比实色') },
                  ]}
                />
                <CustomSelect
                  width="w-full"
                  size="sm"
                  value={activeTheme.components.modal.backdropStyle}
                  onChange={(backdropStyle) =>
                    updateThemeTokens({ components: { modal: { backdropStyle } } })
                  }
                  options={[
                    { value: 'blur', label: t('appearance.compModalBlur', 'Modal: Blur 景深毛玻璃遮罩') },
                    { value: 'dim', label: t('appearance.compModalDim', 'Modal: Dim 纯暗半透遮罩') },
                  ]}
                />
              </Card>

              <Card variant="elevated" padding="sm" className="af-hover-card space-y-3 md:col-span-2 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    {t('appearance.motionSectionTitle', '页面与组件动效策略 (Motion)')}
                  </span>
                  <div className="w-52">
                    <CustomSelect
                      width="w-full"
                      size="sm"
                      value={activeTheme.motion.pageTransition}
                      onChange={(pageTransition) =>
                        updateThemeTokens({ motion: { pageTransition } })
                      }
                      options={[
                        { value: 'slide-fade', label: t('appearance.motionSlideFade', 'Slide Fade 滑移淡入') },
                        { value: 'crossfade', label: t('appearance.motionCrossfade', 'Crossfade 交叉淡入') },
                        { value: 'none', label: t('appearance.motionNone', 'None 无页面转场') },
                      ]}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                  <Switch
                    size="sm"
                    checked={activeTheme.motion.enabled}
                    onChange={(enabled) => updateThemeTokens({ motion: { enabled } })}
                    label={t('appearance.motionEnabled', '启用界面微动效')}
                  />
                  <Switch
                    size="sm"
                    checked={activeTheme.motion.componentEntrance}
                    onChange={(componentEntrance) =>
                      updateThemeTokens({ motion: { componentEntrance } })
                    }
                    label={t('appearance.motionEntrance', '组件入场动画')}
                  />
                  <Switch
                    size="sm"
                    checked={activeTheme.motion.pressFeedback}
                    onChange={(pressFeedback) =>
                      updateThemeTokens({ motion: { pressFeedback } })
                    }
                    label={t('appearance.motionPress', '按钮按压反馈')}
                  />
                  <Switch
                    size="sm"
                    checked={activeTheme.motion.sidebarSlide}
                    onChange={(sidebarSlide) =>
                      updateThemeTokens({ motion: { sidebarSlide } })
                    }
                    label={t('appearance.motionSidebarSlide', '侧栏滑动过渡')}
                  />
                  <Switch
                    size="sm"
                    checked={activeTheme.motion.hoverLift}
                    onChange={(hoverLift) => updateThemeTokens({ motion: { hoverLift } })}
                    label={t('appearance.motionHoverLift', '卡片悬停微抬起')}
                  />
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* ================= TAB 4: 主题管理 ================= */}
        {activeTab === 'themes' && (
          <div className={`mx-auto w-full ${isPage ? 'max-w-6xl' : 'max-w-5xl'} space-y-5 af-page-crossfade`}>
            <header className="space-y-1">
              <div className="text-xs text-[var(--text-secondary)]">
                {t('appearance.themeMgrEyebrow', '自定义与官方主题档案库')}
              </div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[22px] font-semibold font-title text-[var(--text-primary)]">
                  {t('appearance.themeMgrTitle', '主题管理')}
                </h2>
                {isLg3 && (
                  <StatusVersionPill dotColor="blue">
                    {activeTheme.style.preset}
                  </StatusVersionPill>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'appearance.themeMgrSubtitle',
                  '将当前配色、圆角、液态玻璃光学风格、组件预设与壁纸打包保存为独立主题，随时一键切换与导出'
                )}
              </p>
            </header>
            {isLg3 && <HairlineDivider inset={false} />}

            {/* Top Save Current Setup Section */}
            <Card
              variant="elevated"
              padding="md"
              className="rounded-[var(--radius-card)] space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  <Save className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                  <span>{t('appearance.themeMgrSaveTitle', '保存当前配置为新主题')}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="accent" dot>{activeTheme.style.preset}</Badge>
                  <Badge variant="neutral">{activeTheme.style.radiusScale}</Badge>
                  <Badge variant="neutral">{activeTheme.surfaces?.glassOptics || 'balanced'}</Badge>
                  <Badge variant="neutral">{activeTheme.typography?.textContrast || 'enhanced'}</Badge>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1 min-w-0">
                  <Input
                    size="sm"
                    data-testid="theme-manager-name-input"
                    placeholder={t('appearance.themeMgrNamePlaceholder', '输入自定义主题名称（例如：我的极简暗夜）')}
                    value={newThemeName}
                    onChange={(e) => setNewThemeName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const trimmed = newThemeName.trim() || `${getLocalizedThemeName(activeTheme)} (${t('appearance.themeMgrCopySuffix', '副本')})`;
                        const entry = saveCurrentAsTheme(trimmed);
                        setNewThemeName('');
                        addToast({
                          message: `${t('appearance.themeMgrToastSaved', '已保存自定义主题')}: ${entry.name}`,
                          type: 'success',
                        });
                      }
                    }}
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    data-testid="theme-manager-save-btn"
                    icon={<Save className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => {
                      const trimmed = newThemeName.trim() || `${getLocalizedThemeName(activeTheme)} (${t('appearance.themeMgrCopySuffix', '副本')})`;
                      const entry = saveCurrentAsTheme(trimmed);
                      setNewThemeName('');
                      addToast({
                        message: `${t('appearance.themeMgrToastSaved', '已保存自定义主题')}: ${entry.name}`,
                        type: 'success',
                      });
                    }}
                  >
                    {t('appearance.themeMgrSaveBtn', '保存当前配置')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Upload className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    onClick={() => themeFileInputRef.current?.click()}
                  >
                    {t('appearance.themeMgrImportBtn', '导入主题 JSON')}
                  </Button>
                </div>
              </div>
            </Card>

            {/* My Custom Themes Section */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                  {t('appearance.themeMgrMyThemes', '我的自定义主题')}
                  <span className="ml-2 text-xs font-mono text-[var(--text-secondary)]">
                    ({savedThemes.length})
                  </span>
                </h3>
              </div>

              {savedThemes.length === 0 ? (
                <Card variant="elevated" padding="lg" className="rounded-[var(--radius-card)] text-center space-y-1.5">
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    {t('appearance.themeMgrEmptyTitle', '还没有保存过自定义主题')}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t('appearance.themeMgrEmptyDesc', '在上方输入名称点击「保存当前配置」，或点击下方官方主题的「创建自定义副本」开始定制')}
                  </p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {savedThemes.map((entry) => {
                    const isCurrent = activeSavedThemeId === entry.id;
                    const pal = resolvedColorMode === 'dark' ? entry.theme?.palette?.dark : entry.theme?.palette?.light;
                    const isRenaming = renamingThemeId === entry.id;
                    return (
                      <Card
                        key={entry.id}
                        variant="elevated"
                        padding="md"
                        data-testid={`saved-theme-card-${entry.id}`}
                        className={`rounded-[var(--radius-card)] space-y-3 transition-colors ${
                          isCurrent
                            ? '!border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30'
                            : ''
                        }`}
                      >
                        {/* Swatch Preview Strip */}
                        <div
                          className="h-12 w-full rounded-[var(--radius-in-card-10)] border border-[var(--border-hairline)] px-3 flex items-center justify-between overflow-hidden"
                          style={{
                            background: `linear-gradient(135deg, ${pal?.surfaceCanvas || '#E5E7EB'} 0%, ${pal?.surfaceCard || '#F8FAFC'} 65%, ${pal?.accent || '#3C61F2'}33 100%)`,
                          }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: pal?.accent || '#3C61F2' }} />
                            <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: pal?.surfaceCard || '#FFFFFF' }} />
                            <span className="w-3.5 h-3.5 rounded-full border border-black/15" style={{ backgroundColor: pal?.textPrimary || '#0F172A' }} />
                          </div>
                          {isCurrent && (
                            <Badge variant="accent" dot>
                              {t('appearance.themeMgrInUse', '使用中')}
                            </Badge>
                          )}
                        </div>

                        {/* Name & Tags */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            {isRenaming ? (
                              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                <Input
                                  size="sm"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && renameDraft.trim()) {
                                      renameSavedTheme(entry.id, renameDraft.trim());
                                      setRenamingThemeId(null);
                                      addToast({ message: t('appearance.themeMgrToastRenamed', '主题名称已更新'), type: 'success', duration: 1600 });
                                    } else if (e.key === 'Escape') {
                                      setRenamingThemeId(null);
                                    }
                                  }}
                                />
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => {
                                    if (renameDraft.trim()) {
                                      renameSavedTheme(entry.id, renameDraft.trim());
                                      addToast({ message: t('appearance.themeMgrToastRenamed', '主题名称已更新'), type: 'success', duration: 1600 });
                                    }
                                    setRenamingThemeId(null);
                                  }}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingThemeId(entry.id);
                                    setRenameDraft(entry.name);
                                  }}
                                  className="text-[13px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)] truncate text-left cursor-pointer flex items-center gap-1.5 min-w-0"
                                  title={t('appearance.themeMgrRename', '重命名')}
                                >
                                  <span className="truncate">{entry.name}</span>
                                  <Pencil className="w-3 h-3 text-[var(--text-secondary)] shrink-0 opacity-70" />
                                </button>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                            <Badge variant="neutral">{entry.theme?.style?.radiusScale || 'apple'}</Badge>
                            <Badge variant="neutral">{entry.theme?.surfaces?.glassOptics || 'balanced'}</Badge>
                            <Badge variant="neutral">{entry.theme?.typography?.textContrast || 'enhanced'}</Badge>
                            {entry.theme?.customCss && <Badge variant="neutral">CSS</Badge>}
                            {entry.theme?.bundledWallpaper && <Badge variant="neutral">WP</Badge>}
                          </div>
                        </div>

                        <ThemePreviewBanner
                          theme={entry.theme}
                          resolvedColorMode={resolvedColorMode}
                        />

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
                          <Button
                            variant={isCurrent ? 'soft' : 'primary'}
                            size="sm"
                            onClick={() => {
                              applySavedTheme(entry.id);
                              addToast({
                                message: `${t('appearance.themeMgrToastApplied', '已应用主题')}: ${entry.name}`,
                                type: 'success',
                                duration: 1600,
                              });
                            }}
                          >
                            {t('appearance.themeMgrApply', '应用')}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              overwriteSavedTheme(entry.id);
                              addToast({
                                message: `${t('appearance.themeMgrToastUpdated', '已用当前配置覆盖更新主题')}: ${entry.name}`,
                                type: 'info',
                                duration: 1600,
                              });
                            }}
                          >
                            {t('appearance.themeMgrOverwrite', '覆盖更新')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Copy className="w-3.5 h-3.5" />}
                            onClick={() => {
                              duplicateSavedTheme(entry.id, t('appearance.themeMgrCopySuffix', '副本'));
                              addToast({ message: t('appearance.themeMgrToastDuplicated', '已复制主题'), type: 'info', duration: 1500 });
                            }}
                          >
                            {t('appearance.themeMgrDuplicate', '复制')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Download className="w-3.5 h-3.5" />}
                            onClick={() => {
                              const json = exportSavedThemeJson(entry.id);
                              const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${entry.id || 'custom-theme'}.af-theme.json`;
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              setTimeout(() => URL.revokeObjectURL(url), 1000);
                              addToast({ message: t('appearance.exportSuccess', '主题文件已导出 (.af-theme.json)'), type: 'success' });
                            }}
                          >
                            {t('appearance.themeMgrExport', '导出')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="ml-auto text-rose-500 hover:text-rose-600"
                            icon={<Trash2 className="w-3.5 h-3.5" />}
                            onClick={() => {
                              deleteSavedTheme(entry.id);
                              addToast({ message: t('appearance.themeMgrToastDeleted', '已删除自定义主题'), type: 'info', duration: 1500 });
                            }}
                          >
                            {t('appearance.themeMgrDelete', '删除')}
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Official Built-in Themes Section */}
            <section className="space-y-3">
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                {t('appearance.themeMgrBuiltinThemes', '官方内置主题')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {presets.map((preset) => {
                  const isCurrent = !activeSavedThemeId && activeTheme.meta.id === preset.meta.id;
                  const pal = resolvedColorMode === 'dark' ? preset.palette.dark : preset.palette.light;
                  return (
                      <Card
                        key={preset.meta.id}
                        variant="elevated"
                        padding="md"
                        className={`rounded-[var(--radius-card)] space-y-3 transition-colors ${
                          isCurrent
                            ? '!border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30'
                            : ''
                        }`}
                      >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: pal.accent }}
                          />
                          <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                            {getLocalizedThemeName(preset)}
                          </span>
                        </div>
                        {isCurrent && (
                          <Badge variant="accent" dot>
                            {t('appearance.themeMgrInUse', '使用中')}
                          </Badge>
                        )}
                      </div>

                      <ThemePreviewBanner
                        theme={preset}
                        resolvedColorMode={resolvedColorMode}
                      />

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                        <Button
                          variant={isCurrent ? 'soft' : 'primary'}
                          size="sm"
                          onClick={() => {
                            selectThemeById(preset.meta.id);
                            addToast({
                              message: `${t('appearance.themeMgrToastApplied', '已应用主题')}: ${getLocalizedThemeName(preset)}`,
                              type: 'success',
                              duration: 1500,
                            });
                          }}
                        >
                          {t('appearance.themeMgrApply', '应用')}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Copy className="w-3.5 h-3.5" />}
                          onClick={() => {
                            const created = createCustomFromBuiltin(preset.meta.id, t('appearance.themeMgrCopySuffix', '副本'));
                            if (created) {
                              addToast({
                                message: `${t('appearance.themeMgrToastSaved', '已保存自定义主题')}: ${created.name}`,
                                type: 'success',
                                duration: 1600,
                              });
                            }
                          }}
                        >
                          {t('appearance.themeMgrCreateCopy', '创建自定义副本')}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
      </div>
    </>
  );

  if (isPage) {
    return (
      <div
        data-testid="appearance-hub-modal"
        data-presentation="page"
        aria-label={t('appearance.modalAriaLabel', '外观与壁纸设置')}
        className={`flex-1 min-h-0 w-full flex flex-col overflow-hidden af-page-crossfade ${
          isLg3 ? 'lg3-aurora-shell' : ''
        }`}
      >
        {workspaceBody}
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      hideHeader
      data-testid="appearance-hub-modal"
      ariaLabel={t('appearance.modalAriaLabel', '外观与壁纸设置')}
      size="full"
      className={`!w-[1200px] !max-w-[95vw] h-[740px] max-h-[94vh] rounded-[var(--radius-modal)] ${
        isLg3 ? 'lg3-aurora-shell' : ''
      }`}
      bodyClassName={isLg3 ? 'p-0 flex flex-col overflow-hidden' : 'p-0 flex overflow-hidden'}
    >
      {workspaceBody}
    </Modal>
  );
}

export default AppearanceHubModal;
