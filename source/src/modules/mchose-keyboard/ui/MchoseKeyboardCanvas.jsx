import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { useI18n, useTheme } from './LocalHostBridge.jsx';
import {
  GT75_LAYOUT,
  GT75_EXTRA_KEYS,
  GT75_SPACE_LED_INDICES,
  GT75_SIDE_LED_LEFT_INDICES,
  GT75_SIDE_LED_RIGHT_INDICES,
} from '../constants/mchoseLayouts.js';

export const GT75_FALLBACK_ROWS = GT75_LAYOUT;

function isValidCustomHex(hex) {
  if (!hex || typeof hex !== 'string') return false;
  const norm = hex.trim().toLowerCase();
  if (!norm || norm === 'rgb(0,0,0)' || norm === 'rgb(0, 0, 0)') {
    return false;
  }
  const stripped = norm.replace(/^#/, '');
  if (/^0{3,6}$/.test(stripped)) return false;
  return true;
}

function isLightHexColor(hex) {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 >= 175;
}

function normalizeKeysWithCoords(layout) {
  const src =
    Array.isArray(layout) && layout.length > 0 && Array.isArray(layout[0])
      ? layout
      : GT75_FALLBACK_ROWS;

  const flat = [];
  let maxX = 0;
  let maxY = 0;

  src.forEach((row, rIdx) => {
    let cursorX = 0;
    row.forEach((k, cIdx) => {
      if (!k || k.isSpacer || k.gap) return;
      const w = Number(k.w ?? k.width ?? 1);
      const h = Number(k.h ?? k.height ?? 1);
      const x = typeof k.x === 'number' ? k.x : cursorX + Number(k.gapBefore ?? k.marginLeft ?? 0);
      const y = typeof k.y === 'number' ? k.y : rIdx;
      cursorX = x + w;
      if (x + w > maxX) maxX = x + w;
      if (y + h > maxY) maxY = y + h;

      flat.push({
        id: k.id || k.keyId || `k_${rIdx}_${cIdx}`,
        index: k.keyIndex ?? k.index ?? k.matrixIndex ?? rIdx * 16 + cIdx,
        label: k.label || k.name || k.id || '',
        sub: k.sub || '',
        w,
        h,
        x,
        y,
        row: k.row ?? rIdx,
        col: k.col ?? cIdx,
        isSpace: k.id === 'Space' || String(k.label || '').toLowerCase() === 'space',
      });
    });
  });

  return { flat, widthUnits: Math.max(15, maxX), heightUnits: Math.max(5, maxY) };
}

function formatCompactMm(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback.toFixed(2);
  const abs = Math.abs(n);
  if (abs > 0 && abs < 0.01) return n.toFixed(3);
  if (Math.round(n * 1000) % 10 !== 0) return n.toFixed(3);
  return n.toFixed(2);
}

export default function MchoseKeyboardCanvas({
  layout = null,
  activeTab = 'trigger',
  triggerSubTab = 'trigger',
  paramPreviewMode = 'ap',
  isMagnetic = true,
  selectedIndices = [],
  onToggleKey,
  onSelectSingleKey,
  onSetSelectedIndices,
  onOpenSpecialControl,
  onHoverKey,
  keyPerfMap = {},
  switchMap = {},
  keybindLabels = {},
  remappedKeys = null,
  advancedBadgeMap = {},
  liveTravelMap = {},
  lightingState = null,
  sideLightingState = null,
  side2LightingState = null,
  perKeyColors = {},
  isRealtimePreview = false,
  activeLightZone = 'main',
  spaceMultiLedMode = false,
  onPaintKey,
  onEraseKey,
  onPaintSideLed,
  onEraseSideLed,
  onPaintSide2Led,
  onEraseSide2Led,
  hasSideSaber = true,
  extraKeys = GT75_EXTRA_KEYS,
  spaceLedIndices = GT75_SPACE_LED_INDICES,
  sideLedLeftIndices = GT75_SIDE_LED_LEFT_INDICES,
  sideLedRightIndices = GT75_SIDE_LED_RIGHT_INDICES,
  sideLedBottomIndices = [],
  sideLedTopIndices = [],
  side2LedLeftIndices = [],
  side2LedRightIndices = [],
  sideLightCustomEffectId = 6,
  side2LightCustomEffectId = -1,
  side2LightFollowEffectId = 0,
}) {
  const { t } = useI18n();
  const themeCtx = useTheme();
  const isDarkTheme = themeCtx?.resolvedColorMode === 'dark';
  const containerRef = useRef(null);
  const isPointerDownRef = useRef(false);
  const pointerButtonRef = useRef(0);
  const pointerDragZoneRef = useRef(null); // 'main' | 'side' | 'select' | null
  const dragLedSetRef = useRef(new Set());
  const dragSelectModeRef = useRef('select'); // 'select' | 'deselect'
  const skipNextClickRef = useRef(false);
  const [stageSize, setStageSize] = useState({ width: 820, height: 260 });

  const { flat: flatKeys, widthUnits, heightUnits } = useMemo(
    () => normalizeKeysWithCoords(layout),
    [layout]
  );
  const selectedSet = useMemo(() => new Set(selectedIndices), [selectedIndices]);
  const selectedIndicesRef = useRef(selectedIndices);
  selectedIndicesRef.current = selectedIndices;

  const isLightingMode = activeTab === 'lighting';
  const mainEffect = Number(lightingState?.effect ?? lightingState?.mode ?? 1);
  const sideEffect = Number(sideLightingState?.effect ?? sideLightingState?.mode ?? 0);
  const side2Effect = Number(side2LightingState?.effect ?? side2LightingState?.mode ?? 0);
  const isMainOff =
    lightingState?.enabled === false ||
    mainEffect === 255 ||
    Number(lightingState?.brightness ?? 100) === 0;
  const isSideOff =
    sideLightingState?.enabled === false ||
    sideEffect === 255 ||
    Number(sideLightingState?.brightness ?? 100) === 0;
  const isSide2Off =
    side2LightingState?.enabled === false ||
    side2Effect === 255 ||
    Number(side2LightingState?.brightness ?? 100) === 0;
  const canPaintMain = !isMainOff && (mainEffect === 0 || mainEffect === 65);
  const canPaintSide = !isSideOff && sideEffect === sideLightCustomEffectId;
  const canPaintSide2 =
    !isSide2Off &&
    ((side2LightCustomEffectId >= 0 && side2Effect === side2LightCustomEffectId) ||
      (side2LightFollowEffectId >= 0 && side2Effect === side2LightFollowEffectId));

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 120 && rect.height > 80) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const flushPendingDragLeds = useCallback(() => {
    const zone = pointerDragZoneRef.current;
    const swept = Array.from(dragLedSetRef.current);
    dragLedSetRef.current.clear();
    pointerDragZoneRef.current = null;
    if (!zone || swept.length === 0) return;

    const isErase = pointerButtonRef.current === 2;
    if (zone === 'main') {
      if (isErase) onEraseKey?.(swept, true);
      else onPaintKey?.(swept, true);
    } else if (zone === 'side') {
      if (isErase) onEraseSideLed?.(swept, true);
      else onPaintSideLed?.(swept, true);
    } else if (zone === 'side2') {
      if (isErase) onEraseSide2Led?.(swept, true);
      else onPaintSide2Led?.(swept, true);
    }
  }, [onPaintKey, onEraseKey, onPaintSideLed, onEraseSideLed, onPaintSide2Led, onEraseSide2Led]);

  useEffect(() => {
    const onUp = () => {
      if (!isPointerDownRef.current) return;
      isPointerDownRef.current = false;
      flushPendingDragLeds();
    };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [flushPendingDragLeds]);

  const hasLeftStrip = hasSideSaber && Array.isArray(sideLedLeftIndices) && sideLedLeftIndices.length > 0;
  const hasRightStrip = hasSideSaber && Array.isArray(sideLedRightIndices) && sideLedRightIndices.length > 0;
  const hasBottomStrip = hasSideSaber && Array.isArray(sideLedBottomIndices) && sideLedBottomIndices.length > 0;
  const hasSplitTopPods =
    hasSideSaber &&
    Array.isArray(side2LedLeftIndices) &&
    side2LedLeftIndices.length > 0 &&
    Array.isArray(side2LedRightIndices) &&
    side2LedRightIndices.length > 0;
  const hasTopStrip =
    hasSideSaber && !hasSplitTopPods && Array.isArray(sideLedTopIndices) && sideLedTopIndices.length > 0;
  const gap = 3;
  const sideKeyReservedPx =
    !isLightingMode && Array.isArray(extraKeys) && extraKeys.length > 0 ? 54 : 0;
  const saberReservedPx = (hasLeftStrip ? 21 : 0) + (hasRightStrip ? 21 : 0);
  const verticalStripReservedPx = (hasSplitTopPods || hasTopStrip ? 22 : 0) + (hasBottomStrip ? 24 : 0);
  const padX = 24 + sideKeyReservedPx;
  const padY = 10 + verticalStripReservedPx;
  const unitByW = (stageSize.width - saberReservedPx - padX) / widthUnits;
  const unitByH = (stageSize.height - padY) / heightUnits;
  const unitPx = Math.max(24, Math.min(48, Math.floor(Math.min(unitByW, unitByH))));
  const boardWidthPx = Math.round(widthUnits * unitPx);
  const boardHeightPx = Math.round(heightUnits * unitPx);

  const leftEdgeKeys = useMemo(() => {
    if (!Array.isArray(extraKeys) || extraKeys.length === 0) return [];
    const rtKey = extraKeys.find((k) => k.keyIndex === 97 || k.id === 'MchoseRTKey');
    const others = extraKeys.filter((k) => k !== rtKey && !k.hiddenInMainGrid);
    return rtKey ? [rtKey, ...others] : others;
  }, [extraKeys]);

  const handleLightKeyAction = useCallback(
    (ledIdx, isErase, commit = false) => {
      if (isErase) {
        onEraseKey?.(ledIdx, commit);
      } else {
        onPaintKey?.(ledIdx, commit);
      }
    },
    [onPaintKey, onEraseKey]
  );

  const handleNonLightingPointerDown = useCallback(
    (e, keyIndex) => {
      if (e.button !== 0) return;
      if (activeTab === 'keybinds' || activeTab === 'advanced') {
        skipNextClickRef.current = true;
        onSelectSingleKey?.(keyIndex);
        return;
      }
      e.preventDefault();
      skipNextClickRef.current = true;
      isPointerDownRef.current = true;
      pointerButtonRef.current = 0;
      pointerDragZoneRef.current = 'select';
      const cur = selectedIndicesRef.current || [];
      const already = cur.includes(keyIndex);
      dragSelectModeRef.current = already ? 'deselect' : 'select';
      if (typeof onSetSelectedIndices === 'function') {
        const next = already ? cur.filter((idx) => idx !== keyIndex) : [...cur, keyIndex];
        onSetSelectedIndices(next);
      } else {
        onToggleKey?.(keyIndex);
      }
    },
    [activeTab, onSelectSingleKey, onSetSelectedIndices, onToggleKey]
  );

  const handleNonLightingPointerEnter = useCallback(
    (keyIndex) => {
      if (!isPointerDownRef.current || pointerDragZoneRef.current !== 'select') return;
      if (typeof onSetSelectedIndices !== 'function') return;
      const cur = selectedIndicesRef.current || [];
      const already = cur.includes(keyIndex);
      if (dragSelectModeRef.current === 'select' && !already) {
        onSetSelectedIndices([...cur, keyIndex]);
      } else if (dragSelectModeRef.current === 'deselect' && already) {
        onSetSelectedIndices(cur.filter((idx) => idx !== keyIndex));
      }
    },
    [onSetSelectedIndices]
  );

  const getSideLedVisual = (ledIdx) => {
    const unlitColor = isDarkTheme ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.16)';
    if (isSideOff) return { color: unlitColor, off: true, intensity: 0 };
    const customHex = perKeyColors?.[ledIdx];
    if (sideEffect === sideLightCustomEffectId && isValidCustomHex(customHex)) {
      return { color: customHex, off: false, intensity: 0.95 };
    }
    return { color: unlitColor, off: true, intensity: 0 };
  };

  const getSide2LedVisual = (ledIdx) => {
    const unlitColor = isDarkTheme ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.16)';
    if (isSide2Off) return { color: unlitColor, off: true, intensity: 0 };
    const customHex = perKeyColors?.[ledIdx];
    if (canPaintSide2 && isValidCustomHex(customHex)) {
      return { color: customHex, off: false, intensity: 0.95 };
    }
    return { color: unlitColor, off: true, intensity: 0 };
  };

  const resolveMainLedVisual = (ledIdx) => {
    if (isMainOff) {
      return {
        color: isDarkTheme ? '#141923' : 'var(--surface-elevated)',
        glow: 'transparent',
        off: true,
        isHardwarePreset: false,
      };
    }
    const customHex = perKeyColors?.[ledIdx];
    if (isRealtimePreview || mainEffect === 0 || mainEffect === 65) {
      if (isValidCustomHex(customHex)) {
        return {
          color: customHex,
          glow: customHex,
          off: false,
          isCustom: true,
          isHardwarePreset: false,
        };
      }
      return {
        color: isDarkTheme ? '#181F2D' : 'var(--surface-card)',
        glow: 'transparent',
        off: true,
        isHardwarePreset: false,
      };
    }
    return {
      color: isDarkTheme ? '#171E2C' : 'var(--surface-card)',
      glow: 'transparent',
      off: true,
      isHardwarePreset: true,
    };
  };

  return (
    <div
      ref={containerRef}
      data-testid="mchose-keyboard-canvas"
      data-lighting-stage={isLightingMode ? (isDarkTheme ? 'dark-rgb' : 'light-rgb') : 'adaptive-esports'}
      className="w-full h-full flex items-center justify-center select-none overflow-hidden"
    >
      <div className="inline-flex items-stretch gap-2.5">
        {/* GT 75 左侧实体多功能键 / RT 侧键 */}
        {!isLightingMode && leftEdgeKeys.length > 0 && (
          <div
            className="flex flex-col items-center justify-start gap-1.5 pt-2 shrink-0"
            style={{ height: `${boardHeightPx + 16}px` }}
          >
            {leftEdgeKeys.map((ek) => {
              const isSelected = selectedSet.has(ek.keyIndex);
              const mapped = keybindLabels?.[ek.keyIndex];
              const displayLabel = mapped || ek.label || 'RT';
              const sc = ek.specialControl || null;
              const isDualClick = sc?.kind === 'dual-click';
              const isKnob = sc?.kind === 'knob' || sc?.kind === 'roller-button';
              const isMultiFunc = ek.keyIndex === 97 || ek.id === 'MchoseRTKey' || Boolean(sc);
              const badgeText = isDualClick
                ? t('mchose.sideKeyBadge', '多功能')
                : isKnob
                  ? sc?.kind === 'knob'
                    ? '旋钮'
                    : '滚轮'
                  : ek.autoDetected
                    ? '探测'
                    : isMultiFunc
                      ? t('mchose.sideKeyBadge', '多功能')
                      : 'EXT';
              const tipParts = Array.isArray(sc?.slots) && sc.slots.length > 0
                ? sc.slots.map(
                    (s) =>
                      `${s.label}: ${keybindLabels?.[s.keyIndex] || s.defaultFunctionLabel || s.defaultFunctionId || '未设置'}`
                  )
                : [];
              const buttonTitle =
                tipParts.length > 0
                  ? `${sc.title || ek.displayName || ek.label}（点击进入专属配置）\n${tipParts.join(' / ')}`
                  : isMultiFunc
                    ? t('mchose.sideMultiFuncKeyTip', '点击设置左侧实体多功能键 / RT 键')
                    : `${ek.label} (#${ek.keyIndex})`;
              return (
                <button
                  key={ek.id || ek.keyIndex}
                  type="button"
                  data-testid={`mchose-side-key-${ek.keyIndex}`}
                  onClick={() => {
                    if (activeTab === 'keybinds' && sc && typeof onOpenSpecialControl === 'function') {
                      onOpenSpecialControl(ek);
                    } else if (activeTab === 'keybinds' || activeTab === 'advanced') {
                      onSelectSingleKey?.(ek.keyIndex);
                    } else {
                      onToggleKey?.(ek.keyIndex);
                    }
                  }}
                  title={buttonTitle}
                  className={`af-press w-11 px-1 py-1.5 rounded-[7px] border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/50 text-[var(--text-primary)] shadow-xs'
                      : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--accent-color)] text-[var(--text-primary)] shadow-2xs'
                  }`}
                >
                  <span className="text-[7.5px] font-semibold text-[var(--accent-color)] leading-none whitespace-nowrap">
                    {badgeText}
                  </span>
                  <span className="text-[8.5px] font-mono font-bold text-[var(--text-primary)] leading-tight whitespace-nowrap truncate max-w-full">
                    {displayLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 左侧氛围灯带 */}
        {hasLeftStrip && (
          <div
            className={`flex flex-col justify-between py-2 px-1 rounded-full border transition-colors ${
              isLightingMode
                ? isDarkTheme
                  ? activeLightZone === 'side'
                    ? 'bg-slate-950/90 border-[var(--accent-color)]/80'
                    : 'bg-[#0A0E16] border-white/15'
                  : activeLightZone === 'side'
                    ? 'bg-[var(--surface-card)] border-[var(--accent-color)]/75 shadow-xs'
                    : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
            }`}
            style={{ height: `${boardHeightPx + 16}px` }}
            title={t('mchose.sideSaberLeft')}
          >
            {sideLedLeftIndices.map((ledIdx, pos) => {
              const vis = getSideLedVisual(ledIdx);
              return (
                <button
                  key={ledIdx}
                  type="button"
                  onPointerDown={(e) => {
                    if (!isLightingMode) return;
                    e.preventDefault();
                    if (!canPaintSide) {
                      onPaintSideLed?.(ledIdx, false);
                      return;
                    }
                    isPointerDownRef.current = true;
                    pointerButtonRef.current = e.button;
                    pointerDragZoneRef.current = 'side';
                    dragLedSetRef.current = new Set([ledIdx]);
                    if (e.button === 2) onEraseSideLed?.(ledIdx, false);
                    else onPaintSideLed?.(ledIdx, false);
                  }}
                  onPointerEnter={() => {
                    if (!isLightingMode || !isPointerDownRef.current || pointerDragZoneRef.current !== 'side') return;
                    if (!canPaintSide) return;
                    dragLedSetRef.current.add(ledIdx);
                    if (pointerButtonRef.current === 2) onEraseSideLed?.(ledIdx, false);
                    else onPaintSideLed?.(ledIdx, false);
                  }}
                  onContextMenu={(e) => {
                    if (!isLightingMode) return;
                    e.preventDefault();
                    if (!canPaintSide) {
                      onEraseSideLed?.(ledIdx, false);
                      return;
                    }
                    onEraseSideLed?.(ledIdx, true);
                  }}
                  className={`w-2 flex-1 my-[2px] rounded-full ${
                    isLightingMode ? (canPaintSide ? 'cursor-pointer' : 'cursor-not-allowed') : 'cursor-default'
                  }`}
                  style={{
                    backgroundColor: isLightingMode ? vis.color : 'var(--accent-color)',
                    opacity: isLightingMode
                      ? vis.off
                        ? 0.22
                        : Math.max(0.5, vis.intensity ?? 0.95)
                      : 0.24,
                    boxShadow: isLightingMode && !vis.off ? `0 0 10px ${vis.color}` : 'none',
                  }}
                  aria-label={`Side LED L${pos + 1}`}
                />
              );
            })}
          </div>
        )}

        {/* 中间主键盘列（可选顶部双分离灯组/单顶灯 + 主键盘 + 底部环绕灯带） */}
        <div className="flex flex-col items-center gap-1.5">
          {hasSplitTopPods && (
            <div
              className="flex items-center justify-between"
              style={{ width: `${boardWidthPx + 12}px` }}
            >
              {[
                {
                  testId: 'mchose-top-pod-left',
                  indices: side2LedLeftIndices,
                  labelPrefix: 'Top L',
                  title: `顶部左灯组 (${side2LedLeftIndices.length}颗)`,
                  widthPx: Math.max(58, Math.round(boardWidthPx * 0.2)),
                },
                {
                  testId: 'mchose-top-pod-right',
                  indices: side2LedRightIndices,
                  labelPrefix: 'Top R',
                  title: `顶部右灯组 (${side2LedRightIndices.length}颗)`,
                  widthPx: Math.max(92, Math.round(boardWidthPx * 0.28)),
                },
              ].map((pod) => (
                <div
                  key={pod.testId}
                  data-testid={pod.testId}
                  className={`flex items-center justify-between px-2 py-1 rounded-full border transition-colors ${
                    isLightingMode
                      ? isDarkTheme
                        ? activeLightZone === 'side2'
                          ? 'bg-slate-950/90 border-[var(--accent-color)]/80'
                          : 'bg-[#0A0E16] border-white/15'
                        : activeLightZone === 'side2'
                          ? 'bg-[var(--surface-card)] border-[var(--accent-color)]/75 shadow-xs'
                          : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                      : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                  }`}
                  style={{ width: `${pod.widthPx}px` }}
                  title={pod.title}
                >
                  {pod.indices.map((ledIdx, pos) => {
                    const vis = getSide2LedVisual(ledIdx);
                    return (
                      <button
                        key={ledIdx}
                        type="button"
                        onPointerDown={(e) => {
                          if (!isLightingMode) return;
                          e.preventDefault();
                          if (!canPaintSide2) {
                            onPaintSide2Led?.(ledIdx, false);
                            return;
                          }
                          isPointerDownRef.current = true;
                          pointerButtonRef.current = e.button;
                          pointerDragZoneRef.current = 'side2';
                          dragLedSetRef.current = new Set([ledIdx]);
                          if (e.button === 2) onEraseSide2Led?.(ledIdx, false);
                          else onPaintSide2Led?.(ledIdx, false);
                        }}
                        onPointerEnter={() => {
                          if (!isLightingMode || !isPointerDownRef.current || pointerDragZoneRef.current !== 'side2') return;
                          if (!canPaintSide2) return;
                          dragLedSetRef.current.add(ledIdx);
                          if (pointerButtonRef.current === 2) onEraseSide2Led?.(ledIdx, false);
                          else onPaintSide2Led?.(ledIdx, false);
                        }}
                        onContextMenu={(e) => {
                          if (!isLightingMode) return;
                          e.preventDefault();
                          if (!canPaintSide2) {
                            onEraseSide2Led?.(ledIdx, false);
                            return;
                          }
                          onEraseSide2Led?.(ledIdx, true);
                        }}
                        className={`h-1.5 flex-1 mx-[2px] rounded-full ${
                          isLightingMode ? (canPaintSide2 ? 'cursor-pointer' : 'cursor-not-allowed') : 'cursor-default'
                        }`}
                        style={{
                          backgroundColor: isLightingMode ? vis.color : 'var(--accent-color)',
                          opacity: isLightingMode
                            ? vis.off
                              ? 0.22
                              : Math.max(0.5, vis.intensity ?? 0.95)
                            : 0.24,
                          boxShadow: isLightingMode && !vis.off ? `0 0 8px ${vis.color}` : 'none',
                        }}
                        aria-label={`${pod.labelPrefix}${pos + 1}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {hasTopStrip && (
            <div
              className={`flex items-center justify-between px-2 py-1 rounded-full border transition-colors ${
                isLightingMode
                  ? isDarkTheme
                    ? activeLightZone === 'side2'
                      ? 'bg-slate-950/90 border-[var(--accent-color)]/80'
                      : 'bg-[#0A0E16] border-white/15'
                    : activeLightZone === 'side2'
                      ? 'bg-[var(--surface-card)] border-[var(--accent-color)]/75 shadow-xs'
                      : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                  : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
              }`}
              style={{ width: `${Math.round(boardWidthPx * 0.44)}px` }}
              title="顶部灯"
            >
              {sideLedTopIndices.map((ledIdx, pos) => {
                const vis = getSide2LedVisual(ledIdx);
                return (
                  <button
                    key={ledIdx}
                    type="button"
                    onPointerDown={(e) => {
                      if (!isLightingMode) return;
                      e.preventDefault();
                      if (!canPaintSide2) {
                        onPaintSide2Led?.(ledIdx, false);
                        return;
                      }
                      isPointerDownRef.current = true;
                      pointerButtonRef.current = e.button;
                      pointerDragZoneRef.current = 'side2';
                      dragLedSetRef.current = new Set([ledIdx]);
                      if (e.button === 2) onEraseSide2Led?.(ledIdx, false);
                      else onPaintSide2Led?.(ledIdx, false);
                    }}
                    onPointerEnter={() => {
                      if (!isLightingMode || !isPointerDownRef.current || pointerDragZoneRef.current !== 'side2') return;
                      if (!canPaintSide2) return;
                      dragLedSetRef.current.add(ledIdx);
                      if (pointerButtonRef.current === 2) onEraseSide2Led?.(ledIdx, false);
                      else onPaintSide2Led?.(ledIdx, false);
                    }}
                    onContextMenu={(e) => {
                      if (!isLightingMode) return;
                      e.preventDefault();
                      if (!canPaintSide2) {
                        onEraseSide2Led?.(ledIdx, false);
                        return;
                      }
                      onEraseSide2Led?.(ledIdx, true);
                    }}
                    className={`h-1.5 flex-1 mx-[2px] rounded-full ${
                      isLightingMode ? (canPaintSide2 ? 'cursor-pointer' : 'cursor-not-allowed') : 'cursor-default'
                    }`}
                    style={{
                      backgroundColor: isLightingMode ? vis.color : 'var(--accent-color)',
                      opacity: isLightingMode
                        ? vis.off
                          ? 0.22
                          : Math.max(0.5, vis.intensity ?? 0.95)
                        : 0.24,
                      boxShadow: isLightingMode && !vis.off ? `0 0 8px ${vis.color}` : 'none',
                    }}
                    aria-label={`Top LED ${pos + 1}`}
                  />
                );
              })}
            </div>
          )}

        {/* 主键盘绝对定位高精度外壳 */}
        <div
          onMouseLeave={() => onHoverKey?.(null)}
          className={`p-1.5 rounded-[var(--radius-subcard,14px)] border transition-colors ${
            isLightingMode
              ? isDarkTheme
                ? 'bg-[#0C1018] border-white/12 shadow-inner'
                : 'bg-[var(--surface-elevated)]/85 border-[var(--border-hairline)] shadow-inner'
              : 'bg-[var(--surface-elevated)]/80 border-[var(--border-hairline)]'
          }`}
        >
          <div
            data-keyboard-keygrid="true"
            className="relative"
            style={{
              width: `${boardWidthPx}px`,
              height: `${boardHeightPx}px`,
            }}
          >
            {flatKeys.map((keyObj) => {
              const isSelected = selectedSet.has(keyObj.index);
              const perf = keyPerfMap?.[keyObj.index];
              const advBadge = advancedBadgeMap?.[keyObj.index];
              const remapped = keybindLabels?.[keyObj.index];
              const travelMm = Number(liveTravelMap?.[keyObj.index] || 0);
              const travelPct = Math.max(0, Math.min(100, (travelMm / 3.4) * 100));
              const keyApMm = Number(perf?.actuationMm ?? 1.5);
              const isKeyTriggered = travelMm >= keyApMm;

              const leftPx = Math.round(keyObj.x * unitPx + gap / 2);
              const topPx = Math.round(keyObj.y * unitPx + gap / 2);
              const widthPx = Math.max(22, Math.round(keyObj.w * unitPx - gap));
              const heightPx = Math.max(24, Math.round(keyObj.h * unitPx - gap));

              if (isLightingMode) {
                if (keyObj.isSpace && spaceMultiLedMode && Array.isArray(spaceLedIndices) && spaceLedIndices.length >= 2) {
                  return (
                    <div
                      key={keyObj.id}
                      style={{
                        position: 'absolute',
                        left: `${leftPx}px`,
                        top: `${topPx}px`,
                        width: `${widthPx}px`,
                        height: `${heightPx}px`,
                      }}
                      className={`rounded-[7px] border p-[2px] flex items-stretch gap-[2px] overflow-hidden ${
                        isDarkTheme
                          ? 'bg-[#131824] border-white/20'
                          : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                      }`}
                      title={`空格 ${spaceLedIndices.length} 颗独立子灯珠（左键涂色 / 右键擦除）`}
                    >
                      {spaceLedIndices.map((subLedIdx, subPos) => {
                        const vis = resolveMainLedVisual(subLedIdx);
                        const brightCustom = !vis.off && isLightHexColor(vis.color);
                        return (
                          <button
                            key={subLedIdx}
                            type="button"
                            data-space-subled={subLedIdx}
                            onPointerDown={(e) => {
                              e.preventDefault();
                              if (!canPaintMain) {
                                handleLightKeyAction(subLedIdx, e.button === 2, false);
                                return;
                              }
                              isPointerDownRef.current = true;
                              pointerButtonRef.current = e.button;
                              pointerDragZoneRef.current = 'main';
                              dragLedSetRef.current = new Set([subLedIdx]);
                              handleLightKeyAction(subLedIdx, e.button === 2, false);
                            }}
                            onPointerEnter={() => {
                              if (!isPointerDownRef.current || pointerDragZoneRef.current !== 'main' || !canPaintMain) return;
                              dragLedSetRef.current.add(subLedIdx);
                              handleLightKeyAction(subLedIdx, pointerButtonRef.current === 2, false);
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              handleLightKeyAction(subLedIdx, true, true);
                            }}
                            className={`flex-1 rounded-[5px] border flex items-center justify-center ${
                              canPaintMain ? 'cursor-pointer' : 'cursor-not-allowed'
                            }`}
                            style={{
                              borderColor: vis.off
                                ? isDarkTheme
                                  ? 'rgba(255,255,255,0.12)'
                                  : 'var(--border-hairline)'
                                : vis.color,
                              backgroundColor: vis.off
                                ? isDarkTheme
                                  ? '#171C28'
                                  : 'var(--surface-card)'
                                : vis.color,
                              boxShadow: vis.off ? 'none' : `0 0 10px ${vis.glow}`,
                            }}
                          >
                            <span
                              className="text-[8.5px] font-mono font-semibold"
                              style={{
                                color: vis.off
                                  ? isDarkTheme
                                    ? 'rgba(255,255,255,0.45)'
                                    : 'var(--text-secondary)'
                                  : brightCustom
                                    ? '#0F172A'
                                    : 'rgb(255, 255, 255)',
                              }}
                            >
                              S{subPos + 1}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                }

                const vis = resolveMainLedVisual(keyObj.index);
                const lightLabelLen = String(keyObj.label || '').length;
                const lightFontSize =
                  keyObj.w < 1.25 && lightLabelLen >= 4
                    ? Math.max(8, Math.min(9.5, Math.round(unitPx * 0.2)))
                    : keyObj.w < 1.25 && lightLabelLen === 3
                      ? Math.max(8.5, Math.min(10, Math.round(unitPx * 0.22)))
                      : 10;

                return (
                  <button
                    key={keyObj.id}
                    type="button"
                    data-key-id={keyObj.id}
                    data-key-index={keyObj.index}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      // Shift / Ctrl / Meta 点击支持多选框选状态切换
                      if (e.button === 0 && (e.shiftKey || e.ctrlKey || e.metaKey)) {
                        isPointerDownRef.current = true;
                        pointerButtonRef.current = 0;
                        pointerDragZoneRef.current = 'select';
                        const cur = selectedIndicesRef.current || [];
                        const already = cur.includes(keyObj.index);
                        dragSelectModeRef.current = already ? 'deselect' : 'select';
                        if (typeof onSetSelectedIndices === 'function') {
                          onSetSelectedIndices(
                            already ? cur.filter((idx) => idx !== keyObj.index) : [...cur, keyObj.index]
                          );
                        } else {
                          onToggleKey?.(keyObj.index);
                        }
                        return;
                      }
                      if (!canPaintMain) {
                        handleLightKeyAction(keyObj.index, e.button === 2, false);
                        return;
                      }
                      isPointerDownRef.current = true;
                      pointerButtonRef.current = e.button;
                      pointerDragZoneRef.current = 'main';
                      dragLedSetRef.current = new Set([keyObj.index]);
                      if (e.button === 0 && typeof onSetSelectedIndices === 'function') {
                        onSetSelectedIndices([keyObj.index]);
                      }
                      handleLightKeyAction(keyObj.index, e.button === 2, false);
                    }}
                    onPointerEnter={() => {
                      if (!isPointerDownRef.current) return;
                      if (pointerDragZoneRef.current === 'select') {
                        handleNonLightingPointerEnter(keyObj.index);
                        return;
                      }
                      if (pointerDragZoneRef.current !== 'main' || !canPaintMain) return;
                      dragLedSetRef.current.add(keyObj.index);
                      if (pointerButtonRef.current === 0 && typeof onSetSelectedIndices === 'function') {
                        const cur = selectedIndicesRef.current || [];
                        if (!cur.includes(keyObj.index)) {
                          onSetSelectedIndices([...cur, keyObj.index]);
                        }
                      }
                      handleLightKeyAction(keyObj.index, pointerButtonRef.current === 2, false);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleLightKeyAction(keyObj.index, true, true);
                    }}
                    style={{
                      position: 'absolute',
                      left: `${leftPx}px`,
                      top: `${topPx}px`,
                      width: `${widthPx}px`,
                      height: `${heightPx}px`,
                      borderColor: isSelected
                        ? isDarkTheme
                          ? 'rgb(255, 255, 255)'
                          : 'var(--accent-color)'
                        : vis.off
                          ? isDarkTheme
                            ? vis.isHardwarePreset
                              ? 'rgba(255,255,255,0.16)'
                              : 'rgba(255,255,255,0.1)'
                            : 'var(--border-hairline)'
                          : vis.color,
                      backgroundColor: vis.color,
                      boxShadow: isSelected
                        ? vis.off
                          ? isDarkTheme
                            ? '0 0 0 1.5px rgba(255,255,255,0.92), 0 0 10px rgba(255,255,255,0.28)'
                            : '0 0 0 1.5px var(--accent-color), 0 4px 12px -4px color-mix(in srgb, var(--accent-color) 30%, transparent)'
                          : isDarkTheme
                            ? `0 0 0 1.5px rgba(255,255,255,0.95), 0 0 12px ${vis.glow}`
                            : `0 0 0 1.5px var(--accent-color), 0 0 12px ${vis.glow}`
                        : vis.off
                          ? isDarkTheme
                            ? 'none'
                            : '0 1px 0 rgba(15, 23, 42, 0.05)'
                          : `0 0 10px ${vis.glow}, inset 0 1px 0 rgba(255,255,255,0.28)`,
                    }}
                    className={`rounded-[7px] border flex flex-col items-center justify-center overflow-hidden ${
                      canPaintMain ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                  >
                    <span
                      className="font-semibold tracking-tight leading-none whitespace-nowrap px-0.5"
                      style={{
                        fontSize: `${lightFontSize}px`,
                        color: vis.off
                          ? isDarkTheme
                            ? vis.isHardwarePreset
                              ? 'rgba(255,255,255,0.78)'
                              : 'rgba(255,255,255,0.45)'
                            : vis.isHardwarePreset
                              ? 'var(--text-primary)'
                              : 'var(--text-muted)'
                          : isLightHexColor(vis.color)
                            ? '#0F172A'
                            : 'rgb(255, 255, 255)',
                        textShadow:
                          vis.off || isLightHexColor(vis.color) ? 'none' : '0 1px 3px rgba(0,0,0,0.65)',
                      }}
                    >
                      {keyObj.label}
                    </span>
                  </button>
                );
              }

              const resolvedKeyMode = isMagnetic
                ? Number(
                    perf?.keyMode ??
                      (perf?.rtContinuous || perf?.continuousRt ? 2 : perf?.rtEnabled ? 1 : 0)
                  )
                : 0;
              const isRtEnabled =
                isMagnetic &&
                (perf?.rtEnabled === true || resolvedKeyMode === 1 || resolvedKeyMode === 2);
              const isContinuousRt =
                isMagnetic &&
                (perf?.rtContinuous === true ||
                  perf?.continuousRt === true ||
                  resolvedKeyMode === 2);
              const isSwitchView =
                isMagnetic && activeTab === 'trigger' && triggerSubTab === 'switch';

              const apStr = perf?.actuationMm != null ? formatCompactMm(perf.actuationMm, 1.5) : '1.50';
              const rtPStr = perf?.rtPressMm != null ? formatCompactMm(perf.rtPressMm, 0.1) : '0.10';
              const rtRStr = perf?.rtReleaseMm != null ? formatCompactMm(perf.rtReleaseMm, 0.1) : rtPStr;
              const topDzStr = perf?.topDeadzoneMm != null ? formatCompactMm(perf.topDeadzoneMm, 0.1) : '0.10';
              const botDzStr = perf?.bottomDeadzoneMm != null ? formatCompactMm(perf.bottomDeadzoneMm, 0.1) : '0.10';
              const keySw = switchMap?.[perf?.switchType ?? 0];
              const shortSwName =
                (keySw?.name || '默认').replace(/磁轴$|选项$/g, '').slice(0, 4) || '默认';
              const swColor = keySw?.color || '#2563EB';
              const hasLayerLabel = activeTab === 'keybinds' && Boolean(remapped);
              const displayLabel = hasLayerLabel ? remapped : keyObj.label;
              const isKeyRemapped =
                hasLayerLabel &&
                (remappedKeys
                  ? Boolean(remappedKeys[keyObj.index])
                  : remapped !== keyObj.label);

              let topNode = null;
              if (isSwitchView) {
                const isNarrow = keyObj.w < 1.25;
                topNode = (
                  <span
                    style={{
                      fontSize: isNarrow && shortSwName.length >= 4 ? '6.5px' : '7px',
                      color: swColor,
                      borderColor: `${swColor}48`,
                      backgroundColor: `${swColor}16`,
                    }}
                    className="inline-flex items-center justify-center font-sans leading-none font-bold px-1 py-0 rounded border whitespace-nowrap select-none max-w-full"
                  >
                    {shortSwName}
                  </span>
                );
              } else if (
                isMagnetic &&
                activeTab === 'trigger' &&
                paramPreviewMode === 'rt' &&
                isRtEnabled
              ) {
                topNode = (
                  <span className="text-[7.5px] font-mono tabular-nums leading-none px-1 py-0 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-bold whitespace-nowrap">
                    {rtPStr}
                  </span>
                );
              } else if (
                isMagnetic &&
                activeTab === 'trigger' &&
                paramPreviewMode === 'deadzone'
              ) {
                topNode = (
                  <span className="text-[7.5px] font-mono tabular-nums leading-none text-rose-500 font-bold tracking-tight whitespace-nowrap">
                    ▲{topDzStr}
                  </span>
                );
              } else if (isKeyRemapped) {
                topNode = (
                  <span className="text-[7.5px] font-sans leading-none font-bold text-[var(--accent-color)] whitespace-nowrap">
                    {t('mchose.keyRemappedBadge', '已改键')}
                  </span>
                );
              }

              let bottomNode = null;
              if ((activeTab === 'advanced' || (!isMagnetic && activeTab === 'keybinds')) && advBadge) {
                bottomNode = (
                  <span className="px-1 py-[0.5px] rounded bg-[var(--accent-color)] text-[var(--accent-text)] text-[8px] font-mono font-bold leading-none whitespace-nowrap">
                    {advBadge}
                  </span>
                );
              } else if (isSwitchView) {
                bottomNode = (
                  <span className="text-[7.5px] font-mono tabular-nums font-bold leading-none text-[var(--accent-color)] whitespace-nowrap">
                    ▲{apStr}
                  </span>
                );
              } else if (isMagnetic && activeTab === 'trigger' && paramPreviewMode === 'ap') {
                bottomNode = (
                  <span className="text-[8.5px] font-mono tabular-nums font-bold leading-none text-[var(--accent-color)] whitespace-nowrap">
                    ▲{apStr}
                  </span>
                );
              } else if (isMagnetic && activeTab === 'trigger' && paramPreviewMode === 'rt') {
                bottomNode = isRtEnabled ? (
                  <span className="text-[7.5px] font-mono tabular-nums leading-none px-1 py-0 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold whitespace-nowrap">
                    {rtRStr}
                  </span>
                ) : (
                  <span className="text-[8px] font-mono font-bold leading-none text-[var(--text-muted)] whitespace-nowrap">
                    OFF
                  </span>
                );
              } else if (
                isMagnetic &&
                activeTab === 'trigger' &&
                paramPreviewMode === 'deadzone'
              ) {
                bottomNode = (
                  <span className="text-[7.5px] font-mono tabular-nums leading-none text-amber-500 font-bold tracking-tight whitespace-nowrap">
                    ▼{botDzStr}
                  </span>
                );
              } else if (isKeyRemapped) {
                bottomNode = (
                  <span className="text-[7.5px] font-mono leading-none text-[var(--text-muted)] whitespace-nowrap">
                    {keyObj.label}
                  </span>
                );
              }

              const labelStr = String(displayLabel || '');
              const labelLen = labelStr.length;
              const isNarrowKey = keyObj.w < 1.25;
              const hasTopAndBottom = Boolean(topNode && bottomNode);
              let labelFontSize;
              if (isNarrowKey && labelLen >= 4) {
                labelFontSize = Math.max(
                  7.5,
                  Math.min(
                    hasTopAndBottom ? 8.5 : 9.5,
                    Math.round(unitPx * (hasTopAndBottom ? 0.18 : 0.2))
                  )
                );
              } else if (isNarrowKey && labelLen === 3) {
                labelFontSize = Math.max(
                  8,
                  Math.min(
                    hasTopAndBottom ? 9.5 : 10.5,
                    Math.round(unitPx * (hasTopAndBottom ? 0.2 : 0.22))
                  )
                );
              } else if (labelLen >= 5) {
                labelFontSize = Math.max(8, Math.min(hasTopAndBottom ? 9.5 : 10.5, Math.round(unitPx * 0.21)));
              } else if (labelLen >= 3) {
                labelFontSize = Math.max(9, Math.min(hasTopAndBottom ? 10 : 11.5, Math.round(unitPx * 0.22)));
              } else {
                labelFontSize = Math.max(
                  hasTopAndBottom ? 9.5 : 10.5,
                  Math.min(
                    hasTopAndBottom ? 11 : 13.5,
                    Math.round(unitPx * (hasTopAndBottom ? 0.23 : 0.28))
                  )
                );
              }

              return (
                <button
                  key={keyObj.id}
                  type="button"
                  data-key-id={keyObj.id}
                  data-key-index={keyObj.index}
                  data-rt-continuous={isContinuousRt ? 'true' : 'false'}
                  onPointerDown={(e) => handleNonLightingPointerDown(e, keyObj.index)}
                  onPointerEnter={() => handleNonLightingPointerEnter(keyObj.index)}
                  onClick={() => {
                    if (skipNextClickRef.current) {
                      skipNextClickRef.current = false;
                      return;
                    }
                    if (activeTab === 'keybinds' || activeTab === 'advanced') {
                      onSelectSingleKey?.(keyObj.index);
                    } else {
                      onToggleKey?.(keyObj.index);
                    }
                  }}
                  onMouseEnter={(e) => {
                    if (activeTab === 'advanced' || !onHoverKey) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    onHoverKey({
                      keyObj,
                      perf,
                      remapped,
                      advBadge,
                      isRtEnabled,
                      isContinuousRt,
                      keySw,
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
                    onHoverKey?.(null);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${leftPx}px`,
                    top: `${topPx}px`,
                    width: `${widthPx}px`,
                    height: `${heightPx}px`,
                  }}
                  className={`rounded-[var(--radius-keycap,7px)] border flex flex-col items-center justify-between px-0.5 ${
                    hasTopAndBottom ? 'py-[1px]' : 'py-[2px]'
                  } overflow-hidden cursor-pointer select-none transition-[background-color,border-color,color] duration-100 ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/50 text-[var(--text-primary)] shadow-xs'
                      : isKeyRemapped
                        ? 'bg-[var(--accent-soft)]/60 border-[var(--accent-color)]/60 text-[var(--accent-color)] shadow-xs'
                        : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/55 text-[var(--text-primary)] shadow-2xs'
                  }`}
                >
                  {travelPct > 1 && (
                    <span
                      aria-hidden="true"
                      data-travel-direction="top-down"
                      className={`absolute inset-x-0 top-0 pointer-events-none transition-[height,background-color] duration-75 ${
                        isKeyTriggered
                          ? 'bg-emerald-500/25 border-b border-emerald-500/50'
                          : 'bg-sky-500/25 border-b border-sky-500/45'
                      }`}
                      style={{ height: `${travelPct}%` }}
                    />
                  )}

                  {isMagnetic && activeTab === 'trigger' && isContinuousRt && (
                    <span
                      data-testid={`continuous-rt-dot-${keyObj.index}`}
                      aria-hidden="true"
                      className="absolute top-[2px] right-[2px] w-1.5 h-1.5 rounded-full bg-emerald-500 pointer-events-none z-20"
                    />
                  )}

                  {topNode ? (
                    <div
                      className={`${
                        hasTopAndBottom ? 'h-[9px]' : 'h-[11px]'
                      } flex items-center justify-center max-w-full pointer-events-none shrink-0 z-10 leading-none`}
                    >
                      {topNode}
                    </div>
                  ) : null}

                  <div className="flex-1 min-h-0 flex items-center justify-center w-full pointer-events-none z-10 px-0.5">
                    <span
                      style={{ fontSize: `${labelFontSize}px`, lineHeight: 1 }}
                      className={`font-bold tracking-tight text-center whitespace-nowrap ${
                        isKeyRemapped
                          ? 'text-[var(--accent-color)] font-mono'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {displayLabel}
                    </span>
                  </div>

                  {bottomNode ? (
                    <div
                      className={`${
                        hasTopAndBottom ? 'h-[9px]' : 'h-[11px]'
                      } flex items-center justify-center max-w-full pointer-events-none shrink-0 z-10 leading-none`}
                    >
                      {bottomNode}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

          {hasBottomStrip && (
            <div
              className={`flex items-center justify-between px-2 py-1 rounded-full border transition-colors ${
                isLightingMode
                  ? isDarkTheme
                    ? activeLightZone === 'side'
                      ? 'bg-slate-950/90 border-[var(--accent-color)]/80'
                      : 'bg-[#0A0E16] border-white/15'
                    : activeLightZone === 'side'
                      ? 'bg-[var(--surface-card)] border-[var(--accent-color)]/75 shadow-xs'
                      : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                  : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
              }`}
              style={{ width: `${boardWidthPx + 12}px` }}
              title="底部环绕氛围灯带"
            >
              {sideLedBottomIndices.map((ledIdx, pos) => {
                const vis = getSideLedVisual(ledIdx);
                return (
                  <button
                    key={ledIdx}
                    type="button"
                    onPointerDown={(e) => {
                      if (!isLightingMode) return;
                      e.preventDefault();
                      if (!canPaintSide) {
                        onPaintSideLed?.(ledIdx, false);
                        return;
                      }
                      isPointerDownRef.current = true;
                      pointerButtonRef.current = e.button;
                      pointerDragZoneRef.current = 'side';
                      dragLedSetRef.current = new Set([ledIdx]);
                      if (e.button === 2) onEraseSideLed?.(ledIdx, false);
                      else onPaintSideLed?.(ledIdx, false);
                    }}
                    onPointerEnter={() => {
                      if (!isLightingMode || !isPointerDownRef.current || pointerDragZoneRef.current !== 'side') return;
                      if (!canPaintSide) return;
                      dragLedSetRef.current.add(ledIdx);
                      if (pointerButtonRef.current === 2) onEraseSideLed?.(ledIdx, false);
                      else onPaintSideLed?.(ledIdx, false);
                    }}
                    onContextMenu={(e) => {
                      if (!isLightingMode) return;
                      e.preventDefault();
                      if (!canPaintSide) {
                        onEraseSideLed?.(ledIdx, false);
                        return;
                      }
                      onEraseSideLed?.(ledIdx, true);
                    }}
                    className={`h-1.5 flex-1 mx-[1px] rounded-full ${
                      isLightingMode ? (canPaintSide ? 'cursor-pointer' : 'cursor-not-allowed') : 'cursor-default'
                    }`}
                    style={{
                      backgroundColor: isLightingMode ? vis.color : 'var(--accent-color)',
                      opacity: isLightingMode
                        ? vis.off
                          ? 0.22
                          : Math.max(0.5, vis.intensity ?? 0.95)
                        : 0.24,
                      boxShadow: isLightingMode && !vis.off ? `0 0 8px ${vis.color}` : 'none',
                    }}
                    aria-label={`Bottom LED ${pos + 1}`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* 右侧氛围灯带 */}
        {hasRightStrip && (
          <div
            className={`flex flex-col justify-between py-2 px-1 rounded-full border transition-colors ${
              isLightingMode
                ? isDarkTheme
                  ? activeLightZone === 'side'
                    ? 'bg-slate-950/90 border-[var(--accent-color)]/80'
                    : 'bg-[#0A0E16] border-white/15'
                  : activeLightZone === 'side'
                    ? 'bg-[var(--surface-card)] border-[var(--accent-color)]/75 shadow-xs'
                    : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
            }`}
            style={{ height: `${boardHeightPx + 16}px` }}
            title={t('mchose.sideSaberRight')}
          >
            {sideLedRightIndices.map((ledIdx, pos) => {
              const vis = getSideLedVisual(ledIdx);
              return (
                <button
                  key={ledIdx}
                  type="button"
                  onPointerDown={(e) => {
                    if (!isLightingMode) return;
                    e.preventDefault();
                    if (!canPaintSide) {
                      onPaintSideLed?.(ledIdx, false);
                      return;
                    }
                    isPointerDownRef.current = true;
                    pointerButtonRef.current = e.button;
                    pointerDragZoneRef.current = 'side';
                    dragLedSetRef.current = new Set([ledIdx]);
                    if (e.button === 2) onEraseSideLed?.(ledIdx, false);
                    else onPaintSideLed?.(ledIdx, false);
                  }}
                  onPointerEnter={() => {
                    if (!isLightingMode || !isPointerDownRef.current || pointerDragZoneRef.current !== 'side') return;
                    if (!canPaintSide) return;
                    dragLedSetRef.current.add(ledIdx);
                    if (pointerButtonRef.current === 2) onEraseSideLed?.(ledIdx, false);
                    else onPaintSideLed?.(ledIdx, false);
                  }}
                  onContextMenu={(e) => {
                    if (!isLightingMode) return;
                    e.preventDefault();
                    if (!canPaintSide) {
                      onEraseSideLed?.(ledIdx, false);
                      return;
                    }
                    onEraseSideLed?.(ledIdx, true);
                  }}
                  className={`w-2 flex-1 my-[2px] rounded-full ${
                    isLightingMode ? (canPaintSide ? 'cursor-pointer' : 'cursor-not-allowed') : 'cursor-default'
                  }`}
                  style={{
                    backgroundColor: isLightingMode ? vis.color : 'var(--accent-color)',
                    opacity: isLightingMode
                      ? vis.off
                        ? 0.22
                        : Math.max(0.5, vis.intensity ?? 0.95)
                      : 0.24,
                    boxShadow: isLightingMode && !vis.off ? `0 0 10px ${vis.color}` : 'none',
                  }}
                  aria-label={`Side LED R${pos + 1}`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
