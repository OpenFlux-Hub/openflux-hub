import React, { useRef, useState, useCallback, useEffect, useContext } from 'react';
import { Edit3, Check } from 'lucide-react';
import MagneticSwitchVisualizer, { BOXY_GEOM } from './MagneticSwitchVisualizer.jsx';
import ThemeContext from '../theme/ThemeContext.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';

export default function VerticalTravelSlider({
  value = 0.4,
  max = 3.5,
  min = 0.01,
  step = 0.01,
  height = 116,
  unit = 'mm',
  tickStep = 0.5,
  minorStep = 0.1,
  disabled = false,
  showSwitchIllustration = true,
  onChange,
  onChangeEnd,
  ariaLabel = '触发行程',
  styleId,
  showGrid,
  showHall,
  bottomOutMm = BOXY_GEOM.CALIBRATE_BOTTOM_MM,
}) {
  const themeCtx = useContext(ThemeContext);
  const { t } = useI18n();

  const isDark =
    themeCtx?.resolvedColorMode === 'dark' ||
    (typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-theme') === 'dark');

  const isConcise =
    themeCtx?.performanceMode === 'concise' ||
    (typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-performance-mode') === 'concise');

  const trackRef = useRef(null);
  const trackDraggingRef = useRef(false);
  const bubbleDragRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const safeMax = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 3.5;
  const rawSafeValue = Number.isFinite(Number(value)) ? Number(value) : min || 0.4;
  const safeValue = Math.min(safeMax, Math.max(min, rawSafeValue));

  const stepDecimals = (() => {
    const s = Number(step);
    if (!Number.isFinite(s) || s <= 0) return 2;
    const str = String(s);
    if (str.includes('e-')) {
      const exp = parseInt(str.split('e-')[1], 10);
      return Number.isFinite(exp) ? exp : 2;
    }
    const dot = str.indexOf('.');
    return dot === -1 ? 0 : str.length - dot - 1;
  })();
  const minPrecision = min < 0.01 ? 3 : min < 0.1 ? 2 : 1;
  const precision = Math.min(4, Math.max(minPrecision, stepDecimals));

  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(safeValue.toFixed(precision));
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isEditing) {
      setInputValue(safeValue.toFixed(precision));
    }
  }, [safeValue, isEditing, precision]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const clamp = (v) => Math.min(safeMax, Math.max(min, v));
  const round = (v) => Number(clamp(v).toFixed(precision));

  const ratio = Math.max(0, Math.min(1, safeValue / safeMax));
  const topPct = `${(ratio * 100).toFixed(3)}%`;
  const bottomOutPct = Math.min(99, Math.max(0, (bottomOutMm / safeMax) * 100));
  const reachedBottom = safeValue >= bottomOutMm - 0.04;

  const emit = (v) => {
    if (disabled || !onChange) return;
    onChange(round(v));
  };

  const valueFromClientY = useCallback(
    (clientY) => {
      const el = trackRef.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.height <= 0) return null;
      const rY = (clientY - r.top) / r.height;
      return clamp(rY * safeMax);
    },
    [safeMax, min]
  );

  const handleTrackPointerDown = (e) => {
    if (disabled || isEditing) return;
    trackDraggingRef.current = true;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    const v = valueFromClientY(e.clientY);
    if (v !== null) emit(v);
  };

  const handleTrackPointerMove = (e) => {
    if (!trackDraggingRef.current) return;
    const v = valueFromClientY(e.clientY);
    if (v !== null) emit(v);
  };

  const handleTrackPointerUp = (e) => {
    if (!trackDraggingRef.current) return;
    trackDraggingRef.current = false;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    onChangeEnd?.(safeValue);
  };

  const handleBubblePointerDown = (e) => {
    if (disabled || isEditing) return;
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('.vtravel-pencil-btn')) {
      return;
    }

    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const trackH = trackRef.current?.getBoundingClientRect()?.height || height;
    bubbleDragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startVal: safeValue,
      trackHeight: trackH,
      moved: false,
    };
    setDragging(true);
  };

  const handleBubblePointerMove = (e) => {
    if (!bubbleDragRef.current) return;
    const dy = e.clientY - bubbleDragRef.current.startY;
    if (Math.abs(dy) > 1.5) {
      bubbleDragRef.current.moved = true;
    }
    const deltaVal = (dy / bubbleDragRef.current.trackHeight) * safeMax;
    emit(clamp(bubbleDragRef.current.startVal + deltaVal));
  };

  const handleBubblePointerUp = (e) => {
    if (!bubbleDragRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    bubbleDragRef.current = null;
    setDragging(false);
    onChangeEnd?.(safeValue);
  };

  const commitInput = () => {
    const parsed = parseFloat(inputValue);
    if (!Number.isNaN(parsed)) {
      emit(clamp(parsed));
    } else {
      setInputValue(safeValue.toFixed(precision));
    }
    setIsEditing(false);
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitInput();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setInputValue(safeValue.toFixed(precision));
      setIsEditing(false);
    }
  };

  const handleSliderKeyDown = (e) => {
    if (disabled || isEditing) return;
    const safeStep = Number.isFinite(Number(step)) && Number(step) > 0 ? Number(step) : 0.01;
    let nextVal = null;
    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowRight':
        nextVal = safeValue + safeStep;
        break;
      case 'ArrowDown':
      case 'ArrowLeft':
        nextVal = safeValue - safeStep;
        break;
      case 'PageUp':
        nextVal = safeValue + safeStep * 10;
        break;
      case 'PageDown':
        nextVal = safeValue - safeStep * 10;
        break;
      case 'Home':
        nextVal = min;
        break;
      case 'End':
        nextVal = safeMax;
        break;
      default:
        return;
    }
    e.preventDefault();
    emit(nextVal);
  };

  const majors = [];
  const minors = [];
  for (let v = 0; v <= safeMax + 1e-4; v = Number((v + tickStep).toFixed(4))) {
    majors.push(Number(v.toFixed(2)));
  }
  for (let v = minorStep; v < safeMax - 1e-4; v = Number((v + minorStep).toFixed(4))) {
    const isMajor = Math.abs(v / tickStep - Math.round(v / tickStep)) < 1e-4;
    if (!isMajor) {
      minors.push(Number(v.toFixed(2)));
    }
  }

  return (
    <div className="flex items-center justify-center w-full select-none overflow-visible">
      <div className="flex items-center justify-center select-none gap-4 overflow-visible">
        {/* 1. 左侧：四方磁轴 SVG 可视化 */}
        {showSwitchIllustration && (
          <div className="flex flex-col items-center justify-center shrink-0">
            <MagneticSwitchVisualizer
              travel={safeValue}
              maxTravel={safeMax}
              bottomOutMm={bottomOutMm}
              calState="calibrating"
              styleId={styleId}
              showGrid={showGrid}
              showHall={showHall}
              width={Math.round(height * 0.84)}
              height={height}
              isDark={isDark}
            />
          </div>
        )}

        {/* 2. 右侧：刻度标尺 + 垂直圆角渐变胶囊行程条 + 可拖拽/可编辑玻璃读数胶囊 */}
        <div className="vtravel flex items-center justify-start overflow-visible pr-[96px]">
          <div className="vtravel-scale" style={{ height }}>
            {minors.map((v) => (
              <i
                key={`n${v}`}
                className="vtravel-minor"
                style={{ top: `${(v / safeMax) * 100}%` }}
              />
            ))}
            {majors.map((v) => (
              <span
                key={`M${v}`}
                className="vtravel-major tabular-nums"
                style={{ top: `${(v / safeMax) * 100}%` }}
              >
                {v.toFixed(2)}
              </span>
            ))}
          </div>

          <div className="vtravel-col relative" style={{ height }}>
            <div
              ref={trackRef}
              className={`relative w-[22px] rounded-full p-[3px] border shadow-inner overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45 ${
                isDark
                  ? 'bg-slate-900/90 border-slate-700/85'
                  : 'bg-[#F8FAFC] border-slate-200/95'
              } ${dragging ? 'dragging cursor-grabbing border-blue-500' : ''} ${
                disabled ? 'disabled opacity-45 cursor-not-allowed' : ''
              }`}
              style={{ height }}
              role="slider"
              tabIndex={disabled ? -1 : 0}
              aria-label={ariaLabel}
              aria-valuemin={Number(min.toFixed(precision))}
              aria-valuemax={Number(safeMax.toFixed(precision))}
              aria-valuenow={Number(safeValue.toFixed(precision))}
              aria-valuetext={`${safeValue.toFixed(precision)}${unit}`}
              aria-disabled={disabled || undefined}
              onKeyDown={handleSliderKeyDown}
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerUp={handleTrackPointerUp}
              onPointerCancel={handleTrackPointerUp}
            >
              {/* 垂直圆角渐变行程填充条 (0.00 -> 当前设定行程) */}
              <div
                className="w-full rounded-full pointer-events-none"
                style={{
                  height: `${Math.min(100, Math.max(0, ratio * 100))}%`,
                  background: reachedBottom
                    ? 'linear-gradient(180deg, #34D399 0%, #10B981 100%)'
                    : 'linear-gradient(180deg, #38BDF8 0%, #2563EB 100%)',
                  transition: dragging || isConcise ? 'none' : 'height 75ms ease-out',
                }}
              />
            </div>

            {/* 悬浮玻璃读数胶囊 (支持上下拖拽 + 点击铅笔/双击直接输入) */}
            <div
              className={`vtravel-bubble ${isConcise ? '' : 'af-lg-capsule'} cursor-grab active:cursor-grabbing hover:border-[var(--accent-color,var(--info-color))] ${
                dragging ? 'shadow-md border-[var(--accent-color,var(--info-color))]' : ''
              } ${isEditing ? 'cursor-default border-[var(--accent-color,var(--info-color))] ring-2 ring-[var(--accent-color)]/25' : ''}`}
              style={{
                top: topPct,
                borderRadius: 'var(--radius-control, 10px)',
                transition: dragging || isConcise ? 'none' : 'top 75ms ease-out, border-color 150ms ease',
              }}
              onPointerDown={handleBubblePointerDown}
              onPointerMove={handleBubblePointerMove}
              onPointerUp={handleBubblePointerUp}
              onPointerCancel={handleBubblePointerUp}
              onDoubleClick={(e) => {
                if (disabled) return;
                e.stopPropagation();
                setInputValue(safeValue.toFixed(precision));
                setIsEditing(true);
              }}
              title={
                isEditing
                  ? t('common.save', '保存')
                  : t('deadzoneTab.clickToInput', '可上下拖拽或点击编辑精确数值')
              }
            >
              <div className="vtravel-bubble-arrow" />

              {isEditing ? (
                <div
                  className="flex items-center gap-1 select-none"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <input
                    ref={inputRef}
                    type="number"
                    step={step}
                    min={min}
                    max={safeMax}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onBlur={commitInput}
                    onKeyDown={handleInputKeyDown}
                    className="w-16 px-1 py-0.5 text-xs font-mono font-bold tabular-nums bg-[var(--surface-card,var(--bg-secondary))] border border-[var(--accent-color,var(--info-color))] text-[var(--text-primary)] outline-none text-center shadow-inner"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  />
                  <span className="text-[10px] font-mono text-[var(--text-disabled)] shrink-0 select-none">
                    {unit}
                  </span>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitInput();
                    }}
                    className="p-1 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10 cursor-pointer transition-colors flex items-center justify-center shrink-0"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    title={t('common.confirm', '确认')}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 select-none">
                  <span className="font-mono text-xs font-bold tabular-nums text-[var(--text-primary)] pointer-events-none select-none">
                    {safeValue.toFixed(precision)}
                    {unit}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    className="vtravel-pencil-btn disabled:opacity-45 disabled:cursor-not-allowed"
                    title={t('common.edit', '编辑')}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (disabled) return;
                      setInputValue(safeValue.toFixed(precision));
                      setIsEditing(true);
                    }}
                  >
                    <Edit3 className="vtravel-pencil pointer-events-none" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
