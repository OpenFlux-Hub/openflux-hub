import React, { useId, useMemo } from 'react';
import {
  MOUSE_MOLDS,
  MOUSE_SURFACE_THEMES,
  DEFAULT_MOUSE_MOLD_ID,
  MOUSE_BUTTON_INDEX_TO_ZONE,
  MOUSE_ZONE_TO_BUTTON_INDEX,
} from '../constants/mouseMolds.js';

/**
 * 通用双模高精鼠标 SVG 渲染器
 * - mode="showcase": 冰川珍珠立体展示模（DPI/性能态预览与模具选择）
 * - mode="lineart": 主题自适应类线稿交互分区模（改键工作台，支持各按键高亮与点击）
 */
export default function MouseMoldSvg({
  moldId = DEFAULT_MOUSE_MOLD_ID,
  mode = 'showcase',
  activeButton = null,
  hoveredButton = null,
  showDpiButton = false,
  interactive = false,
  onSelectButton,
  onHoverButton,
  className = '',
  ariaLabel = 'Mouse visual',
  ...rest
}) {
  const reactId = useId().replace(/[:]/g, '');
  const mold = MOUSE_MOLDS[moldId] || MOUSE_MOLDS[DEFAULT_MOUSE_MOLD_ID];
  const isLineart = mode === 'lineart';
  const theme = isLineart ? MOUSE_SURFACE_THEMES.lineart : MOUSE_SURFACE_THEMES.white;
  const uid = `afm-${reactId}-${mold.id}-${theme.id}`;
  const w = mold.wheel;

  const resolvedActiveZone = useMemo(() => {
    if (activeButton == null) return null;
    if (typeof activeButton === 'number') return MOUSE_BUTTON_INDEX_TO_ZONE[activeButton] || null;
    return String(activeButton);
  }, [activeButton]);

  const resolvedHoveredZone = useMemo(() => {
    if (hoveredButton == null) return null;
    if (typeof hoveredButton === 'number') return MOUSE_BUTTON_INDEX_TO_ZONE[hoveredButton] || null;
    return String(hoveredButton);
  }, [hoveredButton]);

  const ribs = useMemo(() => {
    const list = [];
    const y0 = w.y + 7;
    const y1 = w.y + w.h - 7;
    const step = (y1 - y0) / (w.ribs - 1);
    for (let i = 0; i < w.ribs; i += 1) {
      const y = y0 + i * step;
      const norm = Math.abs(i / (w.ribs - 1) - 0.5) * 2;
      list.push({
        y: Number(y.toFixed(1)),
        hiOp: Number((0.4 * (1 - norm * 0.82)).toFixed(2)),
        dkOp: Number((0.8 * (0.55 + norm * 0.45)).toFixed(2)),
      });
    }
    return list;
  }, [w.y, w.h, w.ribs]);

  const handleZoneClick = (zoneKey) => {
    if (!interactive || !onSelectButton) return;
    const idx = MOUSE_ZONE_TO_BUTTON_INDEX[zoneKey];
    if (idx !== undefined) onSelectButton(idx, zoneKey);
  };

  const handleZoneEnter = (zoneKey) => {
    if (!interactive || !onHoverButton) return;
    onHoverButton(zoneKey);
  };

  const handleZoneLeave = () => {
    if (!interactive || !onHoverButton) return;
    onHoverButton(null);
  };

  const getZoneHighlightProps = (zoneKey) => {
    const isAct = interactive && resolvedActiveZone === zoneKey;
    const isHov = interactive && resolvedHoveredZone === zoneKey && !isAct;
    if (isAct) {
      return {
        fill: 'var(--accent-color, #2563eb)',
        fillOpacity: isLineart ? 0.34 : 0.28,
        stroke: 'var(--accent-color, #2563eb)',
        strokeWidth: isLineart ? 2 : 1.7,
        opacity: 1,
      };
    }
    if (isHov) {
      return {
        fill: 'var(--accent-color, #3b82f6)',
        fillOpacity: isLineart ? 0.2 : 0.16,
        stroke: 'var(--accent-color, #3b82f6)',
        strokeWidth: 1.5,
        opacity: 1,
      };
    }
    return {
      fill: 'transparent',
      fillOpacity: 0,
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 0,
    };
  };

  const zoneClass = interactive ? 'cursor-pointer' : '';
  const dpiBtn = mold.dpiButton;

  return (
    <svg
      viewBox={mold.viewBox}
      role="img"
      aria-label={ariaLabel}
      data-mold={mold.id}
      data-mouse-mode={mode}
      className={`block select-none ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      {...rest}
    >
      <defs>
        {!theme.wire && (
          <filter id={`shd-${uid}`} x="-28%" y="-18%" width="156%" height="146%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        )}
        <linearGradient id={`lg-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={theme.baseTop} />
          <stop offset="36%" stopColor={theme.baseMid} />
          <stop offset="74%" stopColor={theme.baseLow} />
          <stop offset="100%" stopColor={theme.baseBot} />
        </linearGradient>
        <linearGradient id={`cyl-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={theme.cylEdge} stopOpacity="0.68" />
          <stop offset="9%" stopColor={theme.cylRim} stopOpacity="0.46" />
          <stop offset="26%" stopColor={theme.cylMid} stopOpacity="0.06" />
          <stop offset="50%" stopColor={theme.cylRim} stopOpacity="0.08" />
          <stop offset="74%" stopColor={theme.cylMid} stopOpacity="0.06" />
          <stop offset="91%" stopColor={theme.cylRim} stopOpacity="0.46" />
          <stop offset="100%" stopColor={theme.cylEdge} stopOpacity="0.68" />
        </linearGradient>
        <radialGradient id={`crn-${uid}`} cx="50%" cy="62%" r="42%">
          <stop offset="0%" stopColor={theme.crownHl} stopOpacity={theme.crownOp} />
          <stop offset="100%" stopColor={theme.crownHl} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`bhl-${uid}`} cx="50%" cy="26%" r="34%">
          <stop offset="0%" stopColor={theme.btnHl} stopOpacity={theme.btnOp} />
          <stop offset="100%" stopColor={theme.btnHl} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`sb-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={theme.sideBtn[0]} />
          <stop offset="50%" stopColor={theme.sideBtn[1]} />
          <stop offset="100%" stopColor={theme.sideBtn[2]} />
        </linearGradient>
        <linearGradient id={`wr-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={theme.wheelRing[0]} />
          <stop offset="38%" stopColor={theme.wheelRing[1]} />
          <stop offset="68%" stopColor={theme.wheelRing[2]} />
          <stop offset="100%" stopColor={theme.wheelRing[3]} />
        </linearGradient>
        <linearGradient id={`wrb-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={theme.wheelRubber[0]} />
          <stop offset="26%" stopColor={theme.wheelRubber[1]} />
          <stop offset="50%" stopColor={theme.wheelRubber[2]} />
          <stop offset="74%" stopColor={theme.wheelRubber[3]} />
          <stop offset="100%" stopColor={theme.wheelRubber[4]} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <path d={mold.outlinePath} />
        </clipPath>
      </defs>

      {/* 1. 多层柔和接触阴影（冰川展示模） */}
      {!theme.wire && (
        <path
          d={mold.outlinePath}
          transform="translate(0, 14)"
          fill="#0f172a"
          opacity={theme.shadowOp}
          filter={`url(#shd-${uid})`}
          pointerEvents="none"
        />
      )}

      {/* 2. 左侧前进 / 后退侧键 */}
      <g
        data-button="side_fwd"
        data-active={resolvedActiveZone === 'side_fwd' ? 'true' : 'false'}
        className={zoneClass}
        onClick={() => handleZoneClick('side_fwd')}
        onMouseEnter={() => handleZoneEnter('side_fwd')}
        onMouseLeave={handleZoneLeave}
      >
        <path
          d={mold.sideButtons.side_fwd}
          fill={theme.wire ? 'var(--surface-elevated, #f1f5f9)' : `url(#sb-${uid})`}
          stroke={theme.stroke}
          strokeWidth={theme.wire ? 1.5 : 0.9}
        />
        <path
          d={mold.sideButtons.side_fwd}
          strokeLinejoin="round"
          pointerEvents="none"
          {...getZoneHighlightProps('side_fwd')}
        />
      </g>
      <g
        data-button="side_back"
        data-active={resolvedActiveZone === 'side_back' ? 'true' : 'false'}
        className={zoneClass}
        onClick={() => handleZoneClick('side_back')}
        onMouseEnter={() => handleZoneEnter('side_back')}
        onMouseLeave={handleZoneLeave}
      >
        <path
          d={mold.sideButtons.side_back}
          fill={theme.wire ? 'var(--surface-elevated, #f1f5f9)' : `url(#sb-${uid})`}
          stroke={theme.stroke}
          strokeWidth={theme.wire ? 1.5 : 0.9}
        />
        <path
          d={mold.sideButtons.side_back}
          strokeLinejoin="round"
          pointerEvents="none"
          {...getZoneHighlightProps('side_back')}
        />
      </g>

      {/* 3. 纯净对称机身主体 */}
      <g>
        <path
          d={mold.outlinePath}
          fill={theme.wire ? 'var(--surface-card, #f8fafc)' : `url(#lg-${uid})`}
          stroke={theme.stroke}
          strokeWidth={theme.wire ? 1.85 : 1.0}
        />
        {!theme.wire && (
          <g clipPath={`url(#clip-${uid})`} pointerEvents="none">
            <rect x="30" y="20" width="260" height="480" fill={`url(#cyl-${uid})`} />
            <ellipse cx="160" cy="332" rx="102" ry="120" fill={`url(#crn-${uid})`} />
            <ellipse cx="160" cy="138" rx="96" ry="82" fill={`url(#bhl-${uid})`} />
            <path
              d={mold.outlinePath}
              fill="none"
              stroke={theme.rimLight}
              strokeWidth="1.5"
              strokeOpacity={theme.rimOp}
            />
          </g>
        )}
      </g>

      {/* M02 锋锐模居中内凹桥槽 */}
      {mold.bridge && (
        <rect
          x={mold.bridge.x}
          y={mold.bridge.y}
          width={mold.bridge.w}
          height={mold.bridge.h}
          rx={mold.bridge.rx}
          fill={theme.wire ? 'var(--surface-elevated, #f1f5f9)' : `url(#lg-${uid})`}
          stroke={theme.seam}
          strokeWidth="1.1"
          strokeOpacity="0.72"
          pointerEvents="none"
        />
      )}

      {/* 4. 左右键独立交互分区 */}
      <g
        data-button="lmb"
        data-active={resolvedActiveZone === 'lmb' ? 'true' : 'false'}
        className={zoneClass}
        onClick={() => handleZoneClick('lmb')}
        onMouseEnter={() => handleZoneEnter('lmb')}
        onMouseLeave={handleZoneLeave}
      >
        <path d={mold.lmbPath} fill="transparent" />
        <path
          d={mold.lmbPath}
          strokeLinejoin="round"
          pointerEvents="none"
          {...getZoneHighlightProps('lmb')}
        />
      </g>
      <g
        data-button="rmb"
        data-active={resolvedActiveZone === 'rmb' ? 'true' : 'false'}
        className={zoneClass}
        onClick={() => handleZoneClick('rmb')}
        onMouseEnter={() => handleZoneEnter('rmb')}
        onMouseLeave={handleZoneLeave}
      >
        <path d={mold.rmbPath} fill="transparent" />
        <path
          d={mold.rmbPath}
          strokeLinejoin="round"
          pointerEvents="none"
          {...getZoneHighlightProps('rmb')}
        />
      </g>

      {/* 5. 锐利结构分缝与 1px 高光倒角 */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
        {!theme.wire && (
          <path
            d={mold.splitBevel}
            stroke={theme.seamBevel}
            strokeWidth="1"
            strokeOpacity={theme.seamBevelOp}
          />
        )}
        {mold.seams.map((d, idx) => (
          <path
            key={idx}
            d={d}
            stroke={theme.seam}
            strokeWidth={theme.wire ? 1.45 : 1.65}
          />
        ))}
        {mold.outerRimLines.map((d, idx) => (
          <path
            key={idx}
            d={d}
            stroke={theme.seam}
            strokeWidth="0.75"
            strokeOpacity="0.26"
          />
        ))}
      </g>

      {/* 6. 金属滚轮槽 + 立体防滑纹滚轮（中键交互区） */}
      <g
        data-button="middle"
        data-active={resolvedActiveZone === 'middle' ? 'true' : 'false'}
        className={zoneClass}
        onClick={() => handleZoneClick('middle')}
        onMouseEnter={() => handleZoneEnter('middle')}
        onMouseLeave={handleZoneLeave}
      >
        <rect
          x={160 - w.wellW / 2}
          y={w.y - (w.wellH - w.h) / 2}
          width={w.wellW}
          height={w.wellH}
          rx={w.wellW / 2}
          fill={theme.wire ? 'var(--surface-elevated, #f1f5f9)' : '#0b0f17'}
          stroke={theme.wire ? theme.stroke : '#64748b'}
          strokeWidth={theme.wire ? 1.3 : 0.8}
          strokeOpacity={theme.wire ? 0.9 : 0.48}
        />
        {!theme.wire && (
          <rect x={w.x} y={w.y} width={w.w} height={w.h} rx={w.rx} fill={`url(#wr-${uid})`} />
        )}
        <rect
          x={w.x + 3.4}
          y={w.y + 1.5}
          width={w.w - 6.8}
          height={w.h - 3}
          rx={w.rx - 3}
          fill={theme.wire ? 'var(--surface-card, #f8fafc)' : `url(#wrb-${uid})`}
          stroke={theme.wire ? theme.stroke : 'none'}
          strokeWidth={theme.wire ? 1 : 0}
        />
        <g pointerEvents="none">
          {ribs.map((rib, idx) =>
            theme.wire ? (
              <line
                key={idx}
                x1={w.x + 6}
                y1={rib.y}
                x2={w.x + w.w - 6}
                y2={rib.y}
                stroke={theme.grooveDark}
                strokeWidth="0.95"
              />
            ) : (
              <React.Fragment key={idx}>
                <line
                  x1={w.x + 5.5}
                  y1={rib.y}
                  x2={w.x + w.w - 5.5}
                  y2={rib.y}
                  stroke={theme.grooveDark}
                  strokeWidth="1.3"
                  strokeOpacity={rib.dkOp}
                />
                <line
                  x1={w.x + 6}
                  y1={Number((rib.y + 1.15).toFixed(2))}
                  x2={w.x + w.w - 6}
                  y2={Number((rib.y + 1.15).toFixed(2))}
                  stroke={theme.grooveLight}
                  strokeWidth="0.65"
                  strokeOpacity={rib.hiOp}
                />
              </React.Fragment>
            )
          )}
        </g>
        <rect
          x={w.x - 1}
          y={w.y - 1}
          width={w.w + 2}
          height={w.h + 2}
          rx={w.rx}
          pointerEvents="none"
          {...getZoneHighlightProps('middle')}
        />
      </g>

      {/* 7. 可选 DPI / 底部功能键交互区（仅 6 键类线稿改键态呈现，展示模保持无标极简） */}
      {showDpiButton && dpiBtn && (
        <g
          data-button="dpi"
          data-active={resolvedActiveZone === 'dpi' ? 'true' : 'false'}
          className={zoneClass}
          onClick={() => handleZoneClick('dpi')}
          onMouseEnter={() => handleZoneEnter('dpi')}
          onMouseLeave={handleZoneLeave}
        >
          <rect
            x={dpiBtn.x}
            y={dpiBtn.y}
            width={dpiBtn.w}
            height={dpiBtn.h}
            rx={dpiBtn.rx}
            fill={theme.wire ? 'var(--surface-elevated, #f1f5f9)' : `url(#sb-${uid})`}
            stroke={theme.seam}
            strokeWidth={theme.wire ? 1.35 : 0.9}
          />
          <rect
            x={dpiBtn.x - 1}
            y={dpiBtn.y - 1}
            width={dpiBtn.w + 2}
            height={dpiBtn.h + 2}
            rx={dpiBtn.rx}
            pointerEvents="none"
            {...getZoneHighlightProps('dpi')}
          />
        </g>
      )}
    </svg>
  );
}
