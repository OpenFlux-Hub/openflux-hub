import React, { useRef, useState, useCallback, useLayoutEffect, useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import { useI18n } from '../ui/LocalHostBridge.jsx';
import {
  useMouseMoldPreference,
  resolveMouseVisual,
  MOUSE_MOLDS,
  DEFAULT_MOUSE_MOLD_ID,
} from '../constants/mouseMolds.js';
import MouseMoldSvg from './MouseMoldSvg.jsx';

const LEFT_CALLOUTS = [
  { index: 0, zone: 'lmb', labelKey: 'mouse.btnLeft', fallback: '左键' },
  { index: 3, zone: 'side_fwd', labelKey: 'mouse.btnForward', fallback: '前进' },
  { index: 4, zone: 'side_back', labelKey: 'mouse.btnBack', fallback: '后退' },
];

const RIGHT_CALLOUTS = [
  { index: 1, zone: 'rmb', labelKey: 'mouse.btnRight', fallback: '右键' },
  { index: 2, zone: 'middle', labelKey: 'mouse.btnMiddle', fallback: '中键' },
  { index: 5, zone: 'dpi', labelKey: 'mouse.btnDpi', fallback: 'DPI 切换' },
];

export default function MouseVisualCanvas({
  buttonCount = 6,
  selectedButtonIndex = 0,
  onSelectButton,
  buttonMappings = {},
  activeDpiValue = 1600,
  interactive = true,
  visualMode = 'showcase',
  moldId: propMoldId = null,
  modelId = null,
  productId = null,
  deviceName = 'MCHOSE Mouse',
  isBusy = false,
  onResetMappings = null,
}) {
  const { t } = useI18n();
  const { moldId: prefMoldId } = useMouseMoldPreference({
    modelId,
    productName: deviceName,
    productId,
  });
  const visual = resolveMouseVisual({
    modelId,
    productId,
    productName: deviceName,
    selectedMoldId: propMoldId || prefMoldId,
  });
  const activeMold = MOUSE_MOLDS[visual.moldId] || MOUSE_MOLDS[DEFAULT_MOUSE_MOLD_ID];

  const stageRef = useRef(null);
  const svgWrapRef = useRef(null);
  const pillRefs = useRef({});
  const [hoveredZone, setHoveredZone] = useState(null);
  const [leaderPaths, setLeaderPaths] = useState([]);

  const hasDpiButton = Number(buttonCount) >= 6;
  const rightItems = hasDpiButton ? RIGHT_CALLOUTS : RIGHT_CALLOUTS.slice(0, 2);

  const resolveMappedLabel = useCallback(
    (btn) => {
      const entry = buttonMappings?.[btn.index] ?? buttonMappings?.[btn.zone];
      if (!entry) return t(btn.labelKey, btn.fallback);
      if (typeof entry === 'string') return entry;
      return entry.label || entry.displayLabel || t(btn.labelKey, btn.fallback);
    },
    [buttonMappings, t]
  );

  const recomputeLeaders = useCallback(() => {
    const stageEl = stageRef.current;
    const svgEl = svgWrapRef.current?.querySelector('svg');
    if (!stageEl || !svgEl) return;

    const sr = stageEl.getBoundingClientRect();
    const mr = svgEl.getBoundingClientRect();
    if (!sr.width || !mr.width) return;

    const sx = mr.width / 320;
    const sy = mr.height / 510;
    const anchors = activeMold.anchors || {};
    const allItems = [...LEFT_CALLOUTS, ...rightItems];
    const next = [];

    allItems.forEach((item) => {
      const pillEl = pillRefs.current[item.zone];
      const pt = anchors[item.zone];
      if (!pillEl || !pt) return;

      const pr = pillEl.getBoundingClientRect();
      const isLeft = LEFT_CALLOUTS.some((l) => l.zone === item.zone);
      const x1 = isLeft ? pr.right - sr.left : pr.left - sr.left;
      const y1 = pr.top + pr.height / 2 - sr.top;
      const x2 = mr.left - sr.left + pt.x * sx;
      const y2 = mr.top - sr.top + pt.y * sy;
      const elbow = Math.max(16, Math.min(34, Math.abs(x2 - x1) * 0.3));
      const midX = isLeft ? x1 + elbow : x1 - elbow;

      next.push({
        zone: item.zone,
        index: item.index,
        points: `${x1.toFixed(1)},${y1.toFixed(1)} ${midX.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
        x2: Number(x2.toFixed(1)),
        y2: Number(y2.toFixed(1)),
      });
    });

    setLeaderPaths(next);
  }, [activeMold.anchors, rightItems]);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(recomputeLeaders);
    return () => cancelAnimationFrame(raf);
  }, [recomputeLeaders, visual.moldId, visualMode, hasDpiButton, selectedButtonIndex, buttonMappings]);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return undefined;
    let rafId = null;
    const schedule = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(recomputeLeaders);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    if (ro) ro.observe(stageEl);
    window.addEventListener('resize', schedule);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [recomputeLeaders]);

  const isLineart = visualMode === 'lineart';

  const renderCalloutPill = (item) => {
    const isAct = selectedButtonIndex === item.index;
    const isHov = hoveredZone === item.zone;
    const mappedLabel = resolveMappedLabel(item);
    const baseRoleLabel = t(item.labelKey, item.fallback);
    const isRemapped = mappedLabel !== baseRoleLabel;

    return (
      <button
        key={item.zone}
        ref={(el) => {
          if (el) pillRefs.current[item.zone] = el;
          else delete pillRefs.current[item.zone];
        }}
        type="button"
        data-testid={`mouse-callout-${item.zone}`}
        data-button={item.zone}
        data-active={isAct ? 'true' : 'false'}
        onClick={() => interactive && onSelectButton?.(item.index)}
        onMouseEnter={() => interactive && setHoveredZone(item.zone)}
        onMouseLeave={() => interactive && setHoveredZone(null)}
        className={`af-press w-full px-3.5 py-2 rounded-full border text-center transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer flex flex-col items-center justify-center min-h-[38px] ${
          isAct
            ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--surface-card)] shadow-md font-semibold'
            : isHov
              ? 'bg-[var(--surface-card)] border-[var(--accent-color)]/60 text-[var(--accent-color)] shadow-sm font-semibold'
              : 'bg-[var(--surface-elevated)]/90 border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 shadow-sm font-medium'
        }`}
      >
        <span className="text-[12px] leading-tight truncate max-w-full">{mappedLabel}</span>
        {isRemapped && (
          <span
            className={`text-[9.5px] leading-none mt-0.5 truncate max-w-full ${
              isAct ? 'opacity-80' : 'text-[var(--text-muted)]'
            }`}
          >
            {baseRoleLabel}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      ref={stageRef}
      data-testid="mouse-visual-canvas"
      data-mold={visual.moldId}
      data-visual-mode={visualMode}
      className="relative w-full h-full flex flex-col items-center justify-center select-none px-4 py-3 overflow-hidden"
    >
      {/* 动态 SVG 折线牵引标注层 */}
      <svg
        aria-hidden="true"
        data-testid="mouse-leader-lines"
        className="pointer-events-none absolute inset-0 w-full h-full z-10 overflow-visible"
      >
        {leaderPaths.map((lp) => {
          const isAct = selectedButtonIndex === lp.index;
          const isHov = hoveredZone === lp.zone;
          const strokeColor = isAct
            ? 'var(--text-primary, #0f172a)'
            : isHov
              ? 'var(--accent-color, #2563EB)'
              : 'var(--text-muted, #94a3b8)';
          return (
            <g key={lp.zone}>
              <polyline
                points={lp.points}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isAct ? 1.5 : isHov ? 1.3 : 1}
                strokeOpacity={isAct ? 0.9 : isHov ? 0.8 : 0.45}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={lp.x2}
                cy={lp.y2}
                r={isAct ? 5.5 : 4}
                fill={strokeColor}
                fillOpacity={isAct ? 0.18 : 0.12}
              />
              <circle
                cx={lp.x2}
                cy={lp.y2}
                r={isAct ? 3 : 2.3}
                fill={strokeColor}
                stroke="var(--surface-card, #f8fafc)"
                strokeWidth="1"
              />
            </g>
          );
        })}
      </svg>

      {/* 三栏对称工作台：左胶囊列 + 中央高精雕塑鼠标 + 右胶囊列 */}
      <div className="relative z-20 flex-1 w-full max-w-[580px] min-h-0 flex items-center justify-between gap-4">
        <div className="w-[122px] shrink-0 flex flex-col justify-center gap-6">
          {LEFT_CALLOUTS.map(renderCalloutPill)}
        </div>

        <div
          ref={svgWrapRef}
          className="flex-1 min-w-[156px] h-full flex items-center justify-center"
        >
          <MouseMoldSvg
            moldId={visual.moldId}
            mode={visualMode}
            activeButton={selectedButtonIndex}
            hoveredButton={hoveredZone}
            showDpiButton={hasDpiButton && isLineart}
            interactive={interactive}
            onSelectButton={(btnIdx) => interactive && onSelectButton?.(btnIdx)}
            onHoverButton={(zone) => interactive && setHoveredZone(zone)}
            ariaLabel={`${deviceName} (${activeDpiValue} DPI)`}
            data-mouse-hero-target="true"
            className="h-full w-auto max-h-[380px] max-w-[248px] drop-shadow-[0_14px_26px_rgba(15,23,42,0.16)]"
          />
        </div>

        <div className="w-[122px] shrink-0 flex flex-col justify-center gap-6">
          {rightItems.map(renderCalloutPill)}
        </div>
      </div>

      {/* 底部居中恢复默认按钮（对齐 M HUB） */}
      {onResetMappings && (
        <div className="relative z-20 pt-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={onResetMappings}
            className="af-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 cursor-pointer disabled:opacity-45"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>恢复默认</span>
          </button>
        </div>
      )}
    </div>
  );
}
