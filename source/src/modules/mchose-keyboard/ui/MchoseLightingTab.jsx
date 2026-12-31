import React, { useState, useRef, useEffect, useCallback, useContext, useMemo } from 'react';
import {
  Palette,
  Sparkles,
  Sun,
  Play,
  Check,
  CheckCircle2,
  Paintbrush,
  Eraser,
  Lightbulb,
  Waves,
  Star,
  Zap,
  Wind,
  Flame,
  EyeOff,
} from 'lucide-react';
import {
  useI18n,
  ThemeContext,
  Slider,
  Switch,
  SegmentedPill,
  HairlineDivider,
} from './LocalHostBridge.jsx';
import {
  MCHOSE_KB_MAIN_EFFECTS,
  MCHOSE_GT75_SIDE_EFFECTS,
  MCHOSE_TOP_LIGHT_EFFECTS,
  MCHOSE_PRESET_COLORS,
} from '../constants/mchoseLighting.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hsvToRgb(h, s, v) {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 100) / 100;
  const vv = clamp(v, 0, 100) / 100;
  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hh < 60) [r1, g1, b1] = [c, x, 0];
  else if (hh < 120) [r1, g1, b1] = [x, c, 0];
  else if (hh < 180) [r1, g1, b1] = [0, c, x];
  else if (hh < 240) [r1, g1, b1] = [0, x, c];
  else if (hh < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function rgbToHexStr(r, g, b) {
  return (
    '#' +
    [clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function hexToRgbTuple(hex) {
  const clean = String(hex || '#3C61F2').replace(/^#/, '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(num)) return [60, 97, 242];
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
}

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return [Math.round(h), Math.round(s), Math.round(v)];
}

function getEffectIcon(eff) {
  const id = Number(eff?.id);
  if (id === 255) return EyeOff;
  if (id === 0) return Paintbrush;
  if (id === 3) return Lightbulb;
  if (id === 4) return Wind;
  if (id === 9 || id === 20 || id === 21) return Star;
  if (id === 13 || id === 14 || id === 16 || id === 17) return Zap;
  if (id === 5 || id === 23) return Flame;
  return Waves;
}

export default function MchoseLightingTab({
  activeZone = 'main',
  onChangeZone,
  mainState,
  sideState,
  side2State,
  catalog = null,
  hasSideSaber = true,
  hasSide2Light = false,
  isGt75SideSaber = true,
  sideLightLabel = null,
  sideLightCount = 0,
  sideLightCustomEffectId = 6,
  side2LightLabel = null,
  side2LightCount = 0,
  side2LightCustomEffectId = -1,
  side2LightFollowEffectId = 0,
  spaceLedCount = 5,
  supportsSpaceMultiLed = true,
  brushColor = '#3C61F2',
  onChangeBrushColor,
  spaceMultiLedMode = false,
  onToggleSpaceMultiLed,
  onPaintAllZone,
  onClearPerKeyColors,
  selectedIndices = [],
  onPaintSelectedKeys,
  isBusy = false,
  onUpdateLighting,
  lightingSubTabs = [],
  activeLightingSubTab = 'onboard',
  onChangeLightingSubTab,
  renderLightingSubTab,
}) {
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);

  const mainEffects = useMemo(
    () =>
      Array.isArray(catalog?.main) && catalog.main.length > 0
        ? catalog.main.filter((e) => Number(e.id) !== 255)
        : MCHOSE_KB_MAIN_EFFECTS.filter((e) => Number(e.id) !== 255),
    [catalog]
  );

  const sideEffects = useMemo(
    () =>
      Array.isArray(catalog?.side) && catalog.side.length > 0
        ? catalog.side
        : MCHOSE_GT75_SIDE_EFFECTS,
    [catalog]
  );

  const side2Effects = useMemo(
    () =>
      Array.isArray(catalog?.side2) && catalog.side2.length > 0
        ? catalog.side2
        : MCHOSE_TOP_LIGHT_EFFECTS,
    [catalog]
  );

  const current =
    activeZone === 'side2'
      ? side2State || {}
      : activeZone === 'side'
        ? sideState || {}
        : mainState || {};
  const effectList =
    activeZone === 'side2'
      ? side2Effects
      : activeZone === 'side'
        ? sideEffects
        : mainEffects;
  const currentEffect = Number(
    current.effect ?? current.mode ?? (activeZone === 'side' || activeZone === 'side2' ? 0 : 1)
  );
  const isEnabled =
    current.enabled !== undefined ? Boolean(current.enabled) : currentEffect !== 255;
  const brightness = Number(current.brightness ?? 80);
  const speedLvl = clamp(Number(current.speed ?? 2), 0, 4);
  const speedPercent =
    current.speedPercent !== undefined
      ? clamp(Number(current.speedPercent), 0, 100)
      : Math.round((speedLvl / 4) * 100);
  const direction = Number(current.direction ?? 0);
  const rainbow = Boolean(current.rainbow);
  const activeHex = current.colorHex || current.color || brushColor || '#3C61F2';

  const currentEffectObj =
    effectList.find((e) => Number(e.id) === currentEffect) || effectList[0];

  const [hsv, setHsv] = useState(() => {
    const [r, g, b] = hexToRgbTuple(brushColor || activeHex);
    return rgbToHsv(r, g, b);
  });
  const [hexDraft, setHexDraft] = useState((brushColor || activeHex).toUpperCase());
  const svBoxRef = useRef(null);
  const hueBarRef = useRef(null);
  const draggingSvRef = useRef(false);
  const draggingHueRef = useRef(false);

  useEffect(() => {
    const next = (brushColor || activeHex || '#3C61F2').toUpperCase();
    setHexDraft(next);
    if (draggingHueRef.current || draggingSvRef.current) return;
    const [r, g, b] = hexToRgbTuple(next);
    setHsv(rgbToHsv(r, g, b));
  }, [brushColor, activeHex]);

  const emitPatch = useCallback(
    (patch, opts = {}) => {
      onUpdateLighting?.(activeZone, patch, opts);
    },
    [onUpdateLighting, activeZone]
  );

  const isCustomPerKeyMode =
    isEnabled &&
    ((activeZone === 'main' && (currentEffect === 0 || currentEffect === 65)) ||
      (activeZone === 'side' && currentEffect === sideLightCustomEffectId) ||
      (activeZone === 'side2' &&
        ((side2LightCustomEffectId >= 0 && currentEffect === side2LightCustomEffectId) ||
          (side2LightFollowEffectId >= 0 &&
            currentEffect === side2LightFollowEffectId &&
            side2LightCount > 0))));

  const applyColorHex = useCallback(
    (hex, commitToDevice = true, opts = {}) => {
      const cleanHex = hex.startsWith('#') ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
      setHexDraft(cleanHex);
      onChangeBrushColor?.(cleanHex);
      if (isCustomPerKeyMode) {
        if (activeZone === 'main' && selectedIndices.length > 0 && typeof onPaintSelectedKeys === 'function') {
          onPaintSelectedKeys(cleanHex, commitToDevice);
        }
        return;
      }
      if (commitToDevice) {
        emitPatch({ color: cleanHex, colorHex: cleanHex, rainbow: false }, opts);
      }
    },
    [
      onChangeBrushColor,
      isCustomPerKeyMode,
      activeZone,
      selectedIndices.length,
      onPaintSelectedKeys,
      emitPatch,
    ]
  );

  const updateSvFromPointer = useCallback(
    (clientX, clientY, commit) => {
      const box = svBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const s = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
      const v = clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100);
      const nextHsv = [hsv[0], Math.round(s), Math.round(v)];
      setHsv(nextHsv);
      const [r, g, b] = hsvToRgb(nextHsv[0], nextHsv[1], nextHsv[2]);
      applyColorHex(rgbToHexStr(r, g, b), commit);
    },
    [hsv, applyColorHex]
  );

  const updateHueFromPointer = useCallback(
    (clientX, commit, opts = {}) => {
      const bar = hueBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const nextH = Math.round(ratio * 359);
      const nextHsv = [nextH, hsv[1], hsv[2]];
      setHsv(nextHsv);
      const [r, g, b] = hsvToRgb(nextHsv[0], nextHsv[1], nextHsv[2]);
      applyColorHex(rgbToHexStr(r, g, b), commit, opts);
    },
    [hsv, applyColorHex]
  );

  useEffect(() => {
    const onMove = (e) => {
      if (draggingSvRef.current) {
        updateSvFromPointer(e.clientX, e.clientY, false);
      } else if (draggingHueRef.current) {
        updateHueFromPointer(e.clientX, true, { coalesce: true });
      }
    };
    const onUp = (e) => {
      if (draggingSvRef.current) {
        draggingSvRef.current = false;
        updateSvFromPointer(e.clientX, e.clientY, true);
      }
      if (draggingHueRef.current) {
        draggingHueRef.current = false;
        updateHueFromPointer(e.clientX, true, { flush: true });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [updateSvFromPointer, updateHueFromPointer]);

  const [rgbR, rgbG, rgbB] = useMemo(() => hexToRgbTuple(hexDraft), [hexDraft]);
  const pureHueHex = useMemo(() => {
    const [r, g, b] = hsvToRgb(hsv[0], 100, 100);
    return rgbToHexStr(r, g, b);
  }, [hsv]);

  const swatches = useMemo(
    () => [
      {
        index: 0,
        isRainbow: true,
        name: t('lighting.swatches.0', '炫彩彩虹'),
        bg: 'conic-gradient(#ff3b30, #ffcc00, #34c759, #00e5ff, #2962f4, #af52de, #ff3b30)',
      },
      ...MCHOSE_PRESET_COLORS.slice(0, 7).map((hex, i) => ({
        index: i + 1,
        isRainbow: false,
        hex,
        name: hex,
        bg: hex,
      })),
    ],
    [t]
  );

  const safeSubTabs = Array.isArray(lightingSubTabs) ? lightingSubTabs : [];
  const activeExtensionSubTab =
    activeLightingSubTab && activeLightingSubTab !== 'onboard'
      ? safeSubTabs.find((sub) => (sub.slotId || sub.id || sub.extensionId) === activeLightingSubTab) || null
      : null;
  const activeTopStripValue = activeExtensionSubTab
    ? `ext:${activeExtensionSubTab.slotId || activeExtensionSubTab.id || activeExtensionSubTab.extensionId}`
    : activeZone === 'side2' && hasSide2Light
      ? 'onboard:side2'
      : activeZone === 'side' && hasSideSaber
        ? 'onboard:side'
        : 'onboard:main';

  const topStripOptions = useMemo(() => {
    const base = [
      { value: 'onboard:main', label: t('mchose.lightZoneMain', '背光灯'), dataSubtab: 'onboard-main' },
    ];
    if (hasSideSaber) {
      base.push({
        value: 'onboard:side',
        label: sideLightLabel
          ? `${sideLightLabel}${sideLightCount > 0 ? ` (${sideLightCount}颗)` : ''}`
          : isGt75SideSaber
            ? t('mchose.lightZoneSide', '侧翼光剑灯带 (20颗)')
            : t('mchose.lightZoneSideStrip', '环绕灯'),
        dataSubtab: 'onboard-side',
      });
    }
    if (hasSide2Light) {
      base.push({
        value: 'onboard:side2',
        label: `${side2LightLabel || '顶部灯'}${side2LightCount > 0 ? ` (${side2LightCount}颗)` : ''}`,
        dataSubtab: 'onboard-side2',
      });
    }
    for (const sub of safeSubTabs) {
      const subId = sub.slotId || sub.id || sub.extensionId;
      base.push({
        value: `ext:${subId}`,
        label: sub.label || sub.extensionId || t('lighting.gifLighting', 'GIF 灯效'),
        dataSubtab: subId,
      });
    }
    return base;
  }, [
    hasSideSaber,
    hasSide2Light,
    isGt75SideSaber,
    sideLightLabel,
    sideLightCount,
    side2LightLabel,
    side2LightCount,
    safeSubTabs,
    t,
  ]);

  const handleTopStripChange = useCallback(
    (nextVal) => {
      if (typeof nextVal === 'string' && nextVal.startsWith('ext:')) {
        onChangeLightingSubTab?.(nextVal.slice(4));
        return;
      }
      if (activeLightingSubTab !== 'onboard') {
        onChangeLightingSubTab?.('onboard');
      }
      if (nextVal === 'onboard:side2') onChangeZone?.('side2');
      else if (nextVal === 'onboard:side') onChangeZone?.('side');
      else onChangeZone?.('main');
    },
    [activeLightingSubTab, onChangeLightingSubTab, onChangeZone]
  );

  const handleTopStripWheel = useCallback((e) => {
    const el = e.currentTarget;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  }, []);

  return (
    <div
      data-glass="panel"
      className="panel-operation panel-operation-bottom af-lg-panel flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0 min-w-0">
        <div
          onWheel={handleTopStripWheel}
          className="flex-1 min-w-0 overflow-x-auto no-scrollbar py-0.5"
        >
          <SegmentedPill
            size="sm"
            className="w-max"
            data-testid="mchose-lighting-subtab-strip"
            ariaLabel={t('mchose.lightZoneAndEffectsSelector', '灯光分区与实时特效选择')}
            value={activeTopStripValue}
            onChange={handleTopStripChange}
            options={topStripOptions}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeExtensionSubTab ? (
            <div className="px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 text-xs font-semibold flex items-center gap-1.5 shrink-0">
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{t('lighting.realtimeExtensionBadge', '实时光效扩展')}</span>
            </div>
          ) : (
            <>
              {activeZone === 'main' && supportsSpaceMultiLed && (
                <span
                  data-testid="mchose-space-5led-badge"
                  title={`已默认按物理 ${spaceLedCount} 颗独立空格灯珠显示与编辑（自定义模式下支持左键逐珠涂色 / 右键擦除）`}
                  className="px-2.5 py-1 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--accent-color)]/50 bg-[var(--accent-soft)] text-[var(--accent-color)] whitespace-nowrap"
                >
                  {spaceLedCount === 5
                    ? t('mchose.spaceMultiLedBadge', '空格 5 灯珠独立')
                    : `空格 ${spaceLedCount} 灯珠独立`}
                </span>
              )}
              <button
                type="button"
                data-testid="mchose-paint-all-btn"
                disabled={isBusy || !isCustomPerKeyMode}
                onClick={() => onPaintAllZone?.(activeZone)}
                title={
                  isCustomPerKeyMode
                    ? t('mchose.paintAllKeys', '全区涂色')
                    : t('mchose.customModeOnlyTip', '仅在「自定义单键 / 自定义单珠」模式下可用')
                }
                className="af-press px-2.5 py-1 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Paintbrush className="w-3 h-3" />
                <span>{t('mchose.paintAllKeys', '全区涂色')}</span>
              </button>
              <button
                type="button"
                data-testid="mchose-clear-paint-btn"
                disabled={isBusy || !isCustomPerKeyMode}
                onClick={() => onClearPerKeyColors?.(activeZone)}
                title={
                  isCustomPerKeyMode
                    ? t('mchose.clearPaint', '清空涂色')
                    : t('mchose.customModeOnlyTip', '仅在「自定义单键 / 自定义单珠」模式下可用')
                }
                className="af-press px-2.5 py-1 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-rose-500/40 hover:text-rose-500 text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Eraser className="w-3 h-3" />
                <span>{t('mchose.clearPaint', '清空涂色')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {activeExtensionSubTab && typeof renderLightingSubTab === 'function' ? (
        <div
          key={`mchose-lighting-ext-${activeLightingSubTab}`}
          className="af-page-spring-rise flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          {renderLightingSubTab(activeExtensionSubTab)}
        </div>
      ) : (
      <div className="operation-columns flex-1 min-h-0">
        {/* 1. 左列：2D HSV 调色板 + 色相条 + RGB/HEX 输入 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-2.5 flex flex-col justify-between min-h-0 overflow-hidden`}
          style={{ flex: '0.92 1 0', minWidth: '235px' }}
        >
          <div className="flex flex-col flex-1 min-h-0 space-y-1.5 overflow-y-auto custom-scrollbar pr-0.5">
            <div className="flex items-center justify-between shrink-0">
              <h3 className="text-[12.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                <span>{t('lighting.paletteTitle', '调色板')}</span>
                {isCustomPerKeyMode && activeZone === 'main' && selectedIndices.length > 0 && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)]">
                    已选 {selectedIndices.length} 键
                  </span>
                )}
              </h3>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-[var(--border-hairline)] shadow-xs"
                  style={{ backgroundColor: hexDraft }}
                />
                <span className="text-[11px] font-mono font-semibold text-[var(--text-secondary)]">
                  {hexDraft}
                </span>
              </div>
            </div>

            {/* 2D 色域渐变调色板（无外边框 + -1px 过扫渐变层 + 连续圆角内描边，彻底消除 border-box 回绕黑线与圆角锯齿） */}
            <div
              ref={svBoxRef}
              onPointerDown={(e) => {
                e.preventDefault();
                draggingSvRef.current = true;
                updateSvFromPointer(e.clientX, e.clientY, false);
              }}
              className="relative w-full h-[88px] rounded-[var(--radius-control)] overflow-hidden cursor-crosshair select-none shrink-0 isolate"
              style={{
                backgroundColor: pureHueHex,
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-[1px]"
                style={{
                  backgroundImage:
                    'linear-gradient(to top, #000000 0%, rgba(0, 0, 0, 0) 100%), linear-gradient(to right, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%)',
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '100% 100%',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
              />
              <span
                aria-hidden="true"
                className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ring-1 ring-black/35 pointer-events-none shadow-md"
                style={{
                  left: `${hsv[1]}%`,
                  top: `${100 - hsv[2]}%`,
                  backgroundColor: hexDraft,
                }}
              />
            </div>

            {/* 连续无断层彩虹色相条（自定义光滑圆角轨 + 连续内描边） */}
            <div
              ref={hueBarRef}
              role="slider"
              aria-label="Hue"
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={hsv[0]}
              tabIndex={0}
              onPointerDown={(e) => {
                e.preventDefault();
                draggingHueRef.current = true;
                updateHueFromPointer(e.clientX, true, { coalesce: true });
              }}
              onKeyDown={(e) => {
                const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 4 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -4 : 0;
                if (!delta) return;
                e.preventDefault();
                const nextH = (hsv[0] + delta + 360) % 360;
                const nextHsv = [nextH, hsv[1], hsv[2]];
                setHsv(nextHsv);
                const [r, g, b] = hsvToRgb(nextHsv[0], nextHsv[1], nextHsv[2]);
                applyColorHex(rgbToHexStr(r, g, b), true, { flush: true });
              }}
              className="relative w-full h-2.5 rounded-[var(--radius-pill)] cursor-pointer select-none my-1 shrink-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
              />
              <span
                aria-hidden="true"
                className="absolute top-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none ring-1 ring-black/30"
                style={{
                  left: `clamp(7px, ${(hsv[0] / 359) * 100}%, calc(100% - 7px))`,
                  backgroundColor: pureHueHex,
                }}
              />
            </div>

            <div className="grid grid-cols-[1fr_1fr_1fr_1.65fr] gap-1.5 shrink-0">
              {[
                { label: 'R', val: rgbR, idx: 0 },
                { label: 'G', val: rgbG, idx: 1 },
                { label: 'B', val: rgbB, idx: 2 },
              ].map((ch) => (
                <label
                  key={ch.label}
                  className="flex flex-col bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control-inner,8px)] px-1.5 py-1"
                >
                  <span className="text-[9px] font-mono text-[var(--text-muted)]">{ch.label}</span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={ch.val}
                    onChange={(e) => {
                      const nextRgb = [rgbR, rgbG, rgbB];
                      nextRgb[ch.idx] = clamp(Number(e.target.value) || 0, 0, 255);
                      applyColorHex(rgbToHexStr(nextRgb[0], nextRgb[1], nextRgb[2]), true);
                    }}
                    className="w-full bg-transparent text-[11px] font-mono font-semibold text-[var(--text-primary)] outline-none"
                  />
                </label>
              ))}
              <label className="flex flex-col bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control-inner,8px)] px-1.5 py-1">
                <span className="text-[9px] font-mono text-[var(--text-muted)]">HEX</span>
                <input
                  type="text"
                  maxLength={7}
                  value={hexDraft}
                  onChange={(e) => setHexDraft(e.target.value.toUpperCase())}
                  onBlur={() => {
                    if (/^#?[0-9A-Fa-f]{6}$/.test(hexDraft)) {
                      applyColorHex(hexDraft, true);
                    } else {
                      setHexDraft(activeHex.toUpperCase());
                    }
                  }}
                  className="w-full bg-transparent text-[10.5px] font-mono font-semibold text-[var(--text-primary)] outline-none"
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy || !isCustomPerKeyMode}
            onClick={() => onClearPerKeyColors?.(activeZone)}
            title={
              isCustomPerKeyMode
                ? t('lighting.clearCustomColors', '清除自定义涂色')
                : t('mchose.customModeOnlyTip', '仅在「自定义单键 / 自定义单珠」模式下可用')
            }
            className="af-press mt-2 w-full py-1.5 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-rose-500/10 hover:text-rose-500 border border-[var(--border-hairline)] text-[var(--text-secondary)] transition-colors cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {t('lighting.clearCustomColors', '清除自定义涂色')}
          </button>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

        {/* 2. 中列：迈从灯效选择 5 列网格 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-2.5 flex flex-col min-w-[280px] min-h-0 overflow-hidden`}
          style={{ flex: '1.35 1 0' }}
        >
          <div className="flex items-center justify-between mb-1.5 shrink-0">
            <h3 className="text-[12.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)]" />
              {t('mchose.lightEffectList', '灯效模式选择')}
            </h3>
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20 truncate max-w-[140px]">
              {isEnabled
                ? currentEffectObj?.name || `#${currentEffect}`
                : t('common.disabled', '已关闭')}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
            {activeZone === 'side2' && isCustomPerKeyMode && side2LightCustomEffectId < 0 && (
              <div className="mb-1.5 px-2.5 py-1.5 rounded-[var(--radius-control-inner,8px)] border border-[var(--accent-color)]/25 bg-[var(--accent-soft)]/60 text-[10.5px] leading-snug text-[var(--text-secondary)]">
                当前顶部灯处于跟随主背光模式，可直接点击或拖拽画布上方左右两组顶部灯珠独立涂色；背光切换为自定义单键时同步硬件生效。
              </div>
            )}
            <div
              className={`grid gap-1.5 pb-1 ${
                activeZone === 'side' || activeZone === 'side2'
                  ? 'grid-cols-3 sm:grid-cols-4'
                  : 'grid-cols-4 sm:grid-cols-5'
              }`}
            >
              {effectList.map((eff) => {
                const Icon = getEffectIcon(eff);
                const isAct = isEnabled && currentEffect === Number(eff.id);
                return (
                  <button
                    key={eff.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => emitPatch({ enabled: true, effect: Number(eff.id) })}
                    className={`af-press px-1 py-1.5 rounded-[var(--radius-control-inner,8px)] border flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer transition-colors ${
                      isAct
                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold shadow-xs'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/45'
                    }`}
                    title={eff.name}
                  >
                    <Icon className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                    <span className="text-[10px] leading-tight truncate w-full">{eff.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="my-2.5 shrink-0" />}

        {/* 3. 右列：开关 + 亮度/速度/方向 + 8 颗预设色点 */}
        <div
          data-lg3-surface={isLg3 ? 'inset' : undefined}
          className={`col ${isLg3 ? 'lg3-inset-card' : 'af-lg-card'} p-2.5 flex flex-col justify-between min-h-0 overflow-hidden`}
          style={{ flex: '1.05 1 0', minWidth: '250px' }}
        >
          <div className="flex flex-col flex-1 min-h-0 space-y-1.5 overflow-y-auto custom-scrollbar pr-0.5">
            <div className="flex items-center justify-between shrink-0">
              <h3 className="text-[12.5px] font-bold text-[var(--text-primary)]">
                {t('lighting.paramsTitle', '灯光参数')}
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-[var(--text-muted)] font-medium">
                  {t('lighting.switchLabel', '开关:')}
                </span>
                <Switch
                  size="sm"
                  checked={isEnabled}
                  disabled={isBusy}
                  onChange={(checked) =>
                    emitPatch({
                      enabled: checked,
                      effect: checked ? (currentEffect === 255 ? 1 : currentEffect) : 255,
                    })
                  }
                />
              </div>
            </div>

            <div
              className={
                isLg3
                  ? 'py-0.5'
                  : 'af-lg-subcard p-1.5 px-2 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
              }
            >
              <div className="flex justify-between items-center mb-0.5">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center">
                  <Sun className="w-3.5 h-3.5 mr-1 text-[var(--accent-color)]" strokeWidth={1.75} />
                  {t('lighting.brightness', '亮度')}
                </span>
                <span className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-color)]">
                  {brightness} %
                </span>
              </div>
              <Slider
                variant="hybrid"
                tone="accent"
                min={0}
                max={100}
                step={5}
                disabled={!isEnabled}
                value={brightness}
                aria-label={t('lighting.brightness', '亮度')}
                onChange={(val) => emitPatch({ brightness: Number(val) }, { coalesce: true })}
                onChangeEnd={(val) => emitPatch({ brightness: Number(val) }, { flush: true })}
              />
            </div>

            <div
              className={
                isLg3
                  ? 'py-0.5'
                  : 'af-lg-subcard p-1.5 px-2 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)]'
              }
            >
              <div className="flex justify-between items-center mb-0.5">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center">
                  <Play className="w-3.5 h-3.5 mr-1 text-emerald-500" strokeWidth={1.75} />
                  {t('lighting.speed', '速度')}
                </span>
                <span className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                  {speedPercent} %
                </span>
              </div>
              <Slider
                variant="hybrid"
                tone="emerald"
                min={0}
                max={100}
                step={25}
                disabled={!isEnabled || currentEffectObj?.supportsSpeed === false}
                value={speedPercent}
                aria-label={t('lighting.speed', '速度')}
                onChange={(val) => {
                  const pct = Number(val);
                  emitPatch(
                    { speedPercent: pct, speed: Math.round((pct / 100) * 4) },
                    { coalesce: true }
                  );
                }}
                onChangeEnd={(val) => {
                  const pct = Number(val);
                  emitPatch(
                    { speedPercent: pct, speed: Math.round((pct / 100) * 4) },
                    { flush: true }
                  );
                }}
              />
            </div>

            {activeZone === 'main' && (
              <div
                className={
                  isLg3
                    ? 'py-0.5 flex items-center justify-between gap-2'
                    : 'af-lg-subcard p-1.5 px-2 bg-[var(--surface-elevated)] rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] flex items-center justify-between gap-2'
                }
              >
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {t('lighting.flowDirection', '流动方向')}
                </span>
                <SegmentedPill
                  size="sm"
                  disabled={isBusy || !isEnabled || currentEffectObj?.supportsDirection === false}
                  ariaLabel={t('lighting.flowDirection', '流动方向')}
                  value={direction}
                  onChange={(dir) => emitPatch({ direction: Number(dir) })}
                  options={[
                    { value: 0, label: t('lighting.flowForward', '正向流动') },
                    { value: 1, label: t('lighting.flowBackward', '反向流动') },
                  ]}
                />
              </div>
            )}

            <div className="pt-0.5 shrink-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {t('lighting.effectColor', '灯效色彩')}
                </span>
                <span className="text-[10px] font-semibold text-[var(--accent-color)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/20 px-1.5 py-0.5 rounded-[var(--radius-btn)]">
                  {rainbow
                    ? t('lighting.fullColorFlow', '全彩流动')
                    : t('lighting.pureDynamic', '单色光效')}
                </span>
              </div>

              <div className="grid grid-cols-8 gap-1 items-center">
                {swatches.map((sw) => {
                  const isSelected = sw.isRainbow
                    ? rainbow
                    : !rainbow && activeHex.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.index}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (sw.isRainbow) {
                          emitPatch({ rainbow: true });
                        } else {
                          applyColorHex(sw.hex, true);
                        }
                      }}
                      style={{ background: sw.bg }}
                      className={`h-5 w-5 mx-auto rounded-full border border-[var(--border-hairline)] shadow-xs transition-[box-shadow,border-color] duration-150 flex items-center justify-center cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-[var(--accent-color)] ring-offset-1'
                          : 'hover:ring-1 hover:ring-[var(--accent-color)]/50'
                      }`}
                      title={sw.name}
                    >
                      {isSelected && <Check className="w-3 h-3 text-white drop-shadow" strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="w-full mt-1.5 py-1 px-2.5 rounded-[var(--radius-control)] bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px] flex items-center justify-center gap-1.5 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              {activeZone === 'side2'
                ? `硬件灯效参数实时同步 · ${side2LightLabel || '顶部灯'}已写入`
                : activeZone === 'side'
                  ? `硬件灯效参数实时同步 · ${sideLightLabel || '环绕灯'}已写入`
                  : t('mchose.lightingSyncEngineMain', '硬件灯效参数实时同步 · 已写入板载')}
            </span>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
