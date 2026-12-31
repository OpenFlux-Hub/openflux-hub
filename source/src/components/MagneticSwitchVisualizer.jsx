import React, { useContext, useId, useMemo } from 'react';
import ThemeContext from '../theme/ThemeContext.jsx';

export const BOXY_GEOM = {
  MAX_TRAVEL_MM: 3.5,
  CALIBRATE_BOTTOM_MM: 3.42,
  MAX_OFFSET_Y: 26,
  SPRING_CX: 80,
  SPRING_RX: 14,
  SPRING_TOP_REST: 74,
  SPRING_BOT_FIXED: 140,
  SPRING_TURNS: 7,
  MAGNET_BOT_REST: 106,
  HALL_TOP_Y: 166,
  AD_REST: 2700,
  AD_BOTTOM: 1420,
};

export const SWITCH_SVG_STYLE_ALIASES = {
  'ice-crystal': 'crystal',
  'tech-blueprint': 'cad',
  'glacier-edition': 'glacier',
};

export function normalizeSwitchSvgStyle(rawStyle) {
  if (typeof rawStyle !== 'string') return 'crystal';
  const key = rawStyle.trim().toLowerCase();
  if (SWITCH_SVG_STYLE_ALIASES[key]) return SWITCH_SVG_STYLE_ALIASES[key];
  if (key === 'crystal' || key === 'cad' || key === 'glacier') return key;
  return 'crystal';
}

export const BOXY_STYLES = {
  crystal: {
    id: 'crystal',
    name: '冰晶透视版',
    gridStrokeLight: '#94A3B8',
    gridStrokeDark: '#CBD5E1',
    gridOpacity: 0.45,
    housingBackTop: '#FFFFFF',
    housingBackMid: '#E2E8F0',
    housingBackBot: '#CBD5E1',
    housingBackOpacity: 0.56,
    housingStroke: '#64748B',
    housingStrokeW: 1.25,
    innerWallStroke: '#94A3B8',
    innerWallW: 0.85,
    chamberFill: '#E2E8F0',
    chamberOpacity: 0.34,
    stemWallFill: '#E2E8F0',
    stemWallStroke: '#64748B',
    stemChannelFill: '#334155',
    stemChannelOpacity: 0.62,
    stemCenterTop: '#F8FAFC',
    stemCenterMid: '#E2E8F0',
    stemCenterBot: '#CBD5E1',
    stemCollarFill: '#F8FAFC',
    stemLegFill: '#F1F5F9',
    stemLegOpacity: 0.78,
    magLeftTop: '#FFFFFF',
    magLeftBot: '#CBD5E1',
    magRightTop: '#CBD5E1',
    magRightBot: '#94A3B8',
    magStroke: '#475569',
    magAccent: '#38BDF8',
    springBack: '#64748B',
    springFront: '#475569',
    springHighlight: '#FFFFFF',
    springW: 1.75,
    glassOverlayTop: '#FFFFFF',
    glassOverlayBot: '#CBD5E1',
    glassOverlayOpacity: 0.32,
    glassHighlightOpacity: 0.82,
    poleFillTop: '#CBD5E1',
    poleFillBot: '#64748B',
    poleTipDot: '#FFFFFF',
    pcbFill: '#334155',
    pcbStroke: '#1E293B',
    padFill: '#FBBF24',
    hallFill: '#0F172A',
    isBlueprint: false,
  },
  cad: {
    id: 'cad',
    name: '精密 CAD 线框',
    gridStrokeLight: '#94A3B8',
    gridStrokeDark: '#64748B',
    gridOpacity: 0.42,
    housingBackTop: '#FFFFFF',
    housingBackMid: '#F8FAFC',
    housingBackBot: '#EFF6FF',
    housingBackOpacity: 0.85,
    housingStroke: '#334155',
    housingStrokeW: 1.2,
    innerWallStroke: '#94A3B8',
    innerWallW: 0.8,
    chamberFill: '#EFF6FF',
    chamberOpacity: 0.55,
    stemWallFill: '#F8FAFC',
    stemWallStroke: '#334155',
    stemChannelFill: '#CBD5E1',
    stemChannelOpacity: 0.75,
    stemCenterTop: '#FFFFFF',
    stemCenterMid: '#F8FAFC',
    stemCenterBot: '#EFF6FF',
    stemCollarFill: '#FFFFFF',
    stemLegFill: '#F8FAFC',
    stemLegOpacity: 0.88,
    magLeftTop: '#DBEAFE',
    magLeftBot: '#93C5FD',
    magRightTop: '#60A5FA',
    magRightBot: '#2563EB',
    magStroke: '#1D4ED8',
    magAccent: '#1D4ED8',
    springBack: '#94A3B8',
    springFront: '#334155',
    springHighlight: '#FFFFFF',
    springW: 1.35,
    glassOverlayTop: '#FFFFFF',
    glassOverlayBot: '#EFF6FF',
    glassOverlayOpacity: 0.14,
    glassHighlightOpacity: 0.35,
    poleFillTop: '#F8FAFC',
    poleFillBot: '#E2E8F0',
    poleTipDot: '#2563EB',
    pcbFill: '#F1F5F9',
    pcbStroke: '#475569',
    padFill: '#FCD34D',
    hallFill: '#1E293B',
    isBlueprint: true,
  },
  glacier: {
    id: 'glacier',
    name: '冰川蓝磨砂版',
    gridStrokeLight: '#93C5FD',
    gridStrokeDark: '#60A5FA',
    gridOpacity: 0.45,
    housingBackTop: '#EFF6FF',
    housingBackMid: '#DBEAFE',
    housingBackBot: '#BFDBFE',
    housingBackOpacity: 0.64,
    housingStroke: '#2563EB',
    housingStrokeW: 1.25,
    innerWallStroke: '#60A5FA',
    innerWallW: 0.85,
    chamberFill: '#DBEAFE',
    chamberOpacity: 0.44,
    stemWallFill: '#FFFFFF',
    stemWallStroke: '#3B82F6',
    stemChannelFill: '#93C5FD',
    stemChannelOpacity: 0.65,
    stemCenterTop: '#FFFFFF',
    stemCenterMid: '#F8FAFC',
    stemCenterBot: '#EFF6FF',
    stemCollarFill: '#FFFFFF',
    stemLegFill: '#FFFFFF',
    stemLegOpacity: 0.84,
    magLeftTop: '#60A5FA',
    magLeftBot: '#2563EB',
    magRightTop: '#2563EB',
    magRightBot: '#1D4ED8',
    magStroke: '#1E3A8A',
    magAccent: '#38BDF8',
    springBack: '#64748B',
    springFront: '#334155',
    springHighlight: '#E0F2FE',
    springW: 1.75,
    glassOverlayTop: '#FFFFFF',
    glassOverlayBot: '#93C5FD',
    glassOverlayOpacity: 0.3,
    glassHighlightOpacity: 0.85,
    poleFillTop: '#BFDBFE',
    poleFillBot: '#3B82F6',
    poleTipDot: '#FFFFFF',
    pcbFill: '#1E293B',
    pcbStroke: '#0F172A',
    padFill: '#FBBF24',
    hallFill: '#0F172A',
    isBlueprint: false,
  },
};

export function computeBoxSpringPaths(dy = 0) {
  const safeDy = Number.isFinite(Number(dy)) ? Number(dy) : 0;
  const cx = BOXY_GEOM.SPRING_CX;
  const rx = BOXY_GEOM.SPRING_RX;
  const topY = BOXY_GEOM.SPRING_TOP_REST + safeDy;
  const botY = BOXY_GEOM.SPRING_BOT_FIXED;
  const turns = BOXY_GEOM.SPRING_TURNS;

  const xL = cx - rx;
  const xR = cx + rx;
  const step = (botY - topY) / turns;
  const arch = Math.min(1.85, step * 0.19);

  let backD = '';
  let frontD = `M ${xL.toFixed(2)} ${topY.toFixed(2)} Q ${cx} ${(topY + arch * 0.55).toFixed(2)} ${xR.toFixed(2)} ${topY.toFixed(2)} `;

  for (let i = 0; i < turns; i += 1) {
    const y0 = topY + i * step;
    const yMid = y0 + step * 0.5;
    const y1 = y0 + step;

    backD += `M ${xR.toFixed(2)} ${y0.toFixed(2)} Q ${cx} ${(y0 + step * 0.25 - arch).toFixed(2)} ${xL.toFixed(2)} ${yMid.toFixed(2)} `;
    frontD += `M ${xL.toFixed(2)} ${yMid.toFixed(2)} Q ${cx} ${(yMid + step * 0.25 + arch).toFixed(2)} ${xR.toFixed(2)} ${y1.toFixed(2)} `;
  }

  backD += `M ${xR.toFixed(2)} ${botY.toFixed(2)} Q ${cx} ${(botY - arch * 0.45).toFixed(2)} ${xL.toFixed(2)} ${botY.toFixed(2)}`;

  return { backD: backD.trim(), frontD: frontD.trim() };
}

export function computeMagneticFlux(dy = 0) {
  const safeDy = Number.isFinite(Number(dy)) ? Number(dy) : 0;
  const topY = BOXY_GEOM.MAGNET_BOT_REST + safeDy;
  const botY = BOXY_GEOM.HALL_TOP_Y;
  const midY = (topY + botY) * 0.5;
  const gap = Math.max(10, botY - topY);

  const sOut = 11 + gap * 0.34;
  const sIn = 5.5 + gap * 0.17;

  const outerArc =
    `M 73 ${topY.toFixed(1)} C ${(80 - sOut).toFixed(1)} ${midY.toFixed(1)} ${(80 - sOut * 0.85).toFixed(1)} ${(botY - 4).toFixed(1)} 74 ${botY.toFixed(1)} ` +
    `M 87 ${topY.toFixed(1)} C ${(80 + sOut).toFixed(1)} ${midY.toFixed(1)} ${(80 + sOut * 0.85).toFixed(1)} ${(botY - 4).toFixed(1)} 86 ${botY.toFixed(1)}`;

  const innerArc =
    `M 76.5 ${topY.toFixed(1)} C ${(80 - sIn).toFixed(1)} ${midY.toFixed(1)} ${(80 - sIn * 0.8).toFixed(1)} ${(botY - 3).toFixed(1)} 77 ${botY.toFixed(1)} ` +
    `M 83.5 ${topY.toFixed(1)} C ${(80 + sIn).toFixed(1)} ${midY.toFixed(1)} ${(80 + sIn * 0.8).toFixed(1)} ${(botY - 3).toFixed(1)} 83 ${botY.toFixed(1)}`;

  const centerAxis = `M 80 ${topY.toFixed(1)} L 80 ${botY.toFixed(1)}`;

  return { outerArc, innerArc, centerAxis };
}

export function MagneticSwitchVisualizer({
  travel = 0,
  maxTravel = BOXY_GEOM.MAX_TRAVEL_MM,
  bottomOutMm = BOXY_GEOM.CALIBRATE_BOTTOM_MM,
  styleId,
  showGrid,
  showHall,
  calState = 'calibrating',
  width = 160,
  height = 190,
  isDark,
  className = '',
}) {
  const rawReactId = useId();
  const uid = useMemo(() => {
    const clean = rawReactId.replace(/[^a-zA-Z0-9_-]/g, '');
    return `bx-${clean || 'sw'}`;
  }, [rawReactId]);

  const themeCtx = useContext(ThemeContext);

  const resolvedStyleKey = normalizeSwitchSvgStyle(
    styleId ?? themeCtx?.activeTheme?.switchSvgStyle ?? 'crystal'
  );
  const t = BOXY_STYLES[resolvedStyleKey] || BOXY_STYLES.crystal;

  const resolvedShowGrid =
    showGrid !== undefined
      ? Boolean(showGrid)
      : themeCtx?.activeTheme?.switchDotGrid !== undefined
      ? Boolean(themeCtx.activeTheme.switchDotGrid)
      : false;

  const resolvedShowHall =
    showHall !== undefined
      ? Boolean(showHall)
      : themeCtx?.activeTheme?.switchMagneticLines !== undefined
      ? Boolean(themeCtx.activeTheme.switchMagneticLines)
      : false;

  const resolvedIsDark =
    isDark !== undefined
      ? Boolean(isDark)
      : themeCtx?.resolvedColorMode
      ? themeCtx.resolvedColorMode === 'dark'
      : typeof document !== 'undefined' && document.documentElement
      ? document.documentElement.getAttribute('data-theme') === 'dark'
      : false;

  const isConcise =
    themeCtx?.performanceMode === 'concise' ||
    (typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-performance-mode') === 'concise');

  const safeMax = Number.isFinite(Number(maxTravel)) && Number(maxTravel) > 0 ? Number(maxTravel) : BOXY_GEOM.MAX_TRAVEL_MM;
  const clamped = Math.max(0, Math.min(safeMax, Number(travel) || 0));
  const ratio = safeMax > 0 ? clamped / safeMax : 0;
  const dy = ratio * BOXY_GEOM.MAX_OFFSET_Y;

  const spring = computeBoxSpringPaths(dy);
  const flux = computeMagneticFlux(dy);

  const reachedBottom = clamped >= bottomOutMm - 0.04;
  const isGreen = calState === 'calibrated' || (calState === 'calibrating' && reachedBottom);
  const isIdle = calState === 'idle';

  const primary = isGreen ? '#10B981' : isIdle ? '#64748B' : '#2563EB';
  const glow = isGreen ? '#34D399' : isIdle ? '#94A3B8' : '#38BDF8';
  const activeAccent = isGreen ? '#10B981' : isIdle ? '#94A3B8' : '#38BDF8';
  const fluxOpacity = Math.min(1, isIdle ? 0.14 + ratio * 0.3 : 0.24 + ratio * 0.76);
  const ledOpacity = isIdle ? 0.45 + ratio * 0.35 : 0.68 + ratio * 0.32;
  const gridColor = resolvedIsDark ? t.gridStrokeDark : t.gridStrokeLight;

  const idHousingBg = `${uid}-housing-bg`;
  const idStemCenter = `${uid}-stem-center`;
  const idMagLeft = `${uid}-mag-left`;
  const idMagRight = `${uid}-mag-right`;
  const idGlassFront = `${uid}-glass-front`;
  const idSpecStripe = `${uid}-spec-stripe`;
  const idPoleGrad = `${uid}-pole-grad`;
  const idFluxRadial = `${uid}-flux-radial`;

  return (
    <div
      className={`relative flex items-center justify-center select-none shrink-0 ${className}`}
      style={{ width: `${width}px`, height: `${height}px` }}
      data-switch-style={resolvedStyleKey}
      data-switch-grid={resolvedShowGrid ? 'true' : 'false'}
      data-switch-hall={resolvedShowHall ? 'true' : 'false'}
      data-cal-state={calState}
    >
      <svg
        viewBox="0 0 160 190"
        width="100%"
        height="100%"
        fill="none"
        role="img"
        aria-label={`${t.name} (${clamped.toFixed(2)}mm)`}
        className="overflow-visible"
      >
        <defs>
          <linearGradient id={idHousingBg} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.housingBackTop} stopOpacity={t.housingBackOpacity + 0.14} />
            <stop offset="48%" stopColor={t.housingBackMid} stopOpacity={t.housingBackOpacity} />
            <stop offset="100%" stopColor={t.housingBackBot} stopOpacity={Math.min(0.92, t.housingBackOpacity + 0.12)} />
          </linearGradient>

          <linearGradient id={idStemCenter} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={t.stemCenterBot} />
            <stop offset="28%" stopColor={t.stemCenterTop} />
            <stop offset="68%" stopColor={t.stemCenterMid} />
            <stop offset="100%" stopColor={t.stemCenterBot} />
          </linearGradient>

          <linearGradient id={idMagLeft} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.magLeftTop} />
            <stop offset="100%" stopColor={t.magLeftBot} />
          </linearGradient>

          <linearGradient id={idMagRight} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.magRightTop} />
            <stop offset="100%" stopColor={t.magRightBot} />
          </linearGradient>

          <linearGradient id={idGlassFront} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={t.glassOverlayTop} stopOpacity={t.glassOverlayOpacity + 0.18} />
            <stop offset="50%" stopColor={t.glassOverlayBot} stopOpacity={t.glassOverlayOpacity * 0.45} />
            <stop offset="100%" stopColor={t.glassOverlayTop} stopOpacity={t.glassOverlayOpacity + 0.08} />
          </linearGradient>

          <linearGradient id={idSpecStripe} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={t.glassHighlightOpacity} />
            <stop offset="65%" stopColor="#FFFFFF" stopOpacity={(t.glassHighlightOpacity * 0.35).toFixed(2)} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
          </linearGradient>

          <linearGradient id={idPoleGrad} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={t.poleFillBot} />
            <stop offset="45%" stopColor={t.poleFillTop} />
            <stop offset="100%" stopColor={t.poleFillBot} />
          </linearGradient>

          <radialGradient id={idFluxRadial} cx="50%" cy="65%" r="55%">
            <stop offset="0%" stopColor={glow} stopOpacity="0.52" />
            <stop offset="65%" stopColor={primary} stopOpacity="0.16" />
            <stop offset="100%" stopColor={primary} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 1. 5x5 点阵参考网格 */}
        {resolvedShowGrid && (
          <g
            data-switch-part="bg-dotted-grid"
            stroke={gridColor}
            strokeWidth="1.05"
            strokeDasharray="1.5 3.5"
            strokeLinecap="round"
            opacity={t.gridOpacity}
          >
            <line x1="22" y1="28" x2="22" y2="156" />
            <line x1="45.2" y1="28" x2="45.2" y2="156" />
            <line x1="68.4" y1="28" x2="68.4" y2="156" />
            <line x1="91.6" y1="28" x2="91.6" y2="156" />
            <line x1="114.8" y1="28" x2="114.8" y2="156" />
            <line x1="138" y1="28" x2="138" y2="156" />
            <line x1="22" y1="28" x2="138" y2="28" />
            <line x1="22" y1="53.6" x2="138" y2="53.6" />
            <line x1="22" y1="79.2" x2="138" y2="79.2" />
            <line x1="22" y1="104.8" x2="138" y2="104.8" />
            <line x1="22" y1="130.4" x2="138" y2="130.4" />
            <line x1="22" y1="156" x2="138" y2="156" />
          </g>
        )}

        {/* 2. 固定四方外壳背层与定位柱 */}
        <g data-switch-part="housing-back">
          {t.isBlueprint && (
            <line
              x1="80"
              y1="14"
              x2="80"
              y2="170"
              stroke="#94A3B8"
              strokeWidth="0.7"
              strokeDasharray="4 3"
              opacity="0.7"
            />
          )}
          <path
            d="M 75 144 L 85 144 L 83.2 161.2 Q 80 165.4 76.8 161.2 Z"
            fill={`url(#${idPoleGrad})`}
            stroke={t.housingStroke}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <ellipse cx="80" cy="161.8" rx="1.8" ry="1.1" fill={t.poleTipDot} opacity="0.92" />

          <path
            d="M 50 58 L 110 58 L 126 94 L 132.5 94 L 134 95.5 L 134 100.5 L 132.5 102 L 127 102 L 124 142 L 122 144 L 38 144 L 36 142 L 33 102 L 27.5 102 L 26 100.5 L 26 95.5 L 27.5 94 L 34 94 Z"
            fill={`url(#${idHousingBg})`}
            stroke={t.housingStroke}
            strokeWidth={t.housingStrokeW}
            strokeLinejoin="miter"
            strokeMiterlimit="3"
          />

          <path
            d="M 33 102 L 29.5 102 L 29.5 111.5 L 33.8 114 L 34 102 Z"
            fill={`url(#${idHousingBg})`}
            stroke={t.housingStroke}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path
            d="M 127 102 L 130.5 102 L 130.5 111.5 L 126.2 114 L 126 102 Z"
            fill={`url(#${idHousingBg})`}
            stroke={t.housingStroke}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />

          <rect
            x="54"
            y="64"
            width="52"
            height="76.5"
            rx="1"
            fill={t.chamberFill}
            fillOpacity={t.chamberOpacity}
          />
          <rect
            x="48"
            y="64"
            width="6"
            height="76"
            fill={`url(#${idHousingBg})`}
            stroke={t.innerWallStroke}
            strokeWidth={t.innerWallW}
          />
          <rect
            x="106"
            y="64"
            width="6"
            height="76"
            fill={`url(#${idHousingBg})`}
            stroke={t.innerWallStroke}
            strokeWidth={t.innerWallW}
          />

          <line x1="42" y1="140.5" x2="118" y2="140.5" stroke={t.innerWallStroke} strokeWidth="1.1" />
          <line x1="63" y1="140.5" x2="97" y2="140.5" stroke={t.housingStroke} strokeWidth="1.3" opacity="0.7" />
        </g>

        {/* 3. 7 圈螺旋弹簧后层 */}
        <path
          data-switch-part="spring-back"
          d={spring.backD}
          stroke={t.springBack}
          strokeWidth={t.springW}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />

        {/* 4. 运动方形防尘壁轴芯 + 内置永磁体 */}
        <g
          data-switch-part="stem-group"
          transform={`translate(0, ${dy.toFixed(2)})`}
          style={isConcise ? { transition: 'none' } : undefined}
        >
          <rect x="56" y="24" width="7.5" height="34" fill={t.stemWallFill} stroke={t.stemWallStroke} strokeWidth="1.15" />
          <rect x="96.5" y="24" width="7.5" height="34" fill={t.stemWallFill} stroke={t.stemWallStroke} strokeWidth="1.15" />

          <rect x="63.5" y="24.5" width="3.5" height="33.5" fill={t.stemChannelFill} opacity={t.stemChannelOpacity} />
          <rect x="93" y="24.5" width="3.5" height="33.5" fill={t.stemChannelFill} opacity={t.stemChannelOpacity} />

          <path
            d="M 68.5 23 L 91.5 23 L 93 24.5 L 93 58 L 67 58 L 67 24.5 Z"
            fill={`url(#${idStemCenter})`}
            stroke={t.stemWallStroke}
            strokeWidth="1.15"
            strokeLinejoin="miter"
          />
          <line x1="69" y1="24.2" x2="91" y2="24.2" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.88" />
          <rect x="70.5" y="25.5" width="4" height="31.5" fill="#FFFFFF" opacity="0.48" />
          <rect x="86.5" y="25.5" width="2" height="31.5" fill="#FFFFFF" opacity="0.34" />

          <rect x="55" y="58" width="50" height="8" rx="0.8" fill={t.stemCollarFill} stroke={t.stemWallStroke} strokeWidth="1.1" />
          <line x1="57" y1="60" x2="103" y2="60" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.85" />

          <rect
            x="57.5"
            y="66"
            width="8.5"
            height="46"
            fill={t.stemLegFill}
            fillOpacity={t.stemLegOpacity}
            stroke={t.stemWallStroke}
            strokeWidth="1"
          />
          <rect
            x="94"
            y="66"
            width="8.5"
            height="46"
            fill={t.stemLegFill}
            fillOpacity={t.stemLegOpacity}
            stroke={t.stemWallStroke}
            strokeWidth="1"
          />
          <rect x="65" y="106" width="30" height="5" fill={t.stemCollarFill} stroke={t.stemWallStroke} strokeWidth="0.95" />

          <g data-switch-part="switch-magnet">
            <rect x="68" y="72" width="12" height="34" fill={`url(#${idMagLeft})`} />
            <rect x="80" y="72" width="12" height="34" fill={`url(#${idMagRight})`} />
            <rect x="78.4" y="72" width="3.2" height="34" fill="#FFFFFF" opacity="0.46" />
            <line x1="78.4" y1="72" x2="78.4" y2="106" stroke={t.magStroke} strokeWidth="0.6" opacity="0.45" />
            <line x1="81.6" y1="72" x2="81.6" y2="106" stroke={t.magStroke} strokeWidth="0.6" opacity="0.45" />
            <rect data-switch-part="magnet-pole-hint" x="68.5" y="102.5" width="23" height="3" fill={activeAccent} opacity="0.72" />
            <rect x="68" y="72" width="24" height="34" stroke={t.magStroke} strokeWidth="1.05" fill="none" />
          </g>
        </g>

        {/* 5. 7 圈螺旋弹簧前层 */}
        <g data-switch-part="spring-front-group">
          <path
            data-switch-part="spring-front"
            d={spring.frontD}
            stroke={t.springFront}
            strokeWidth={t.springW}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity="0.92"
          />
          <path
            data-switch-part="spring-front-hl"
            d={spring.frontD}
            stroke={t.springHighlight}
            strokeWidth={(t.springW * 0.36).toFixed(2)}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity="0.78"
          />
        </g>

        {/* 6. 前景透明玻璃壳罩与双层折光高光 */}
        <g data-switch-part="housing-front" pointerEvents="none">
          <path d="M 50 58 L 55 58 L 49 94 L 34 94 Z" fill={`url(#${idGlassFront})`} />
          <path d="M 110 58 L 105 58 L 111 94 L 126 94 Z" fill={`url(#${idGlassFront})`} />
          <path d="M 33 102 L 48 102 L 48 143.5 L 38 143.5 L 36 142 Z" fill={`url(#${idGlassFront})`} />
          <path d="M 127 102 L 112 102 L 112 143.5 L 122 143.5 L 124 142 Z" fill={`url(#${idGlassFront})`} />

          <polygon points="50.5,61 53.5,61 42.5,93 37.5,93" fill={`url(#${idSpecStripe})`} />
          <polygon points="109.5,61 106.5,61 117.5,93 122.5,93" fill={`url(#${idSpecStripe})`} opacity="0.7" />
          <rect x="37" y="103" width="3.8" height="38" fill={`url(#${idSpecStripe})`} />
          <rect x="119.2" y="103" width="3.2" height="38" fill={`url(#${idSpecStripe})`} opacity="0.75" />

          <line x1="28" y1="94.5" x2="132" y2="94.5" stroke="#FFFFFF" strokeWidth="1.2" opacity={t.glassHighlightOpacity} />
          <line x1="34" y1="102" x2="126" y2="102" stroke={t.housingStroke} strokeWidth="0.95" opacity="0.6" />
          <line x1="48.5" y1="94" x2="48.5" y2="143" stroke={t.housingStroke} strokeWidth="0.85" opacity="0.55" />
          <line x1="111.5" y1="94" x2="111.5" y2="143" stroke={t.housingStroke} strokeWidth="0.85" opacity="0.55" />

          <path
            d="M 50 58 L 110 58 L 126 94 L 132.5 94 L 134 95.5 L 134 100.5 L 132.5 102 L 127 102 L 124 142 L 122 144 L 38 144 L 36 142 L 33 102 L 27.5 102 L 26 100.5 L 26 95.5 L 27.5 94 L 34 94 Z"
            fill="none"
            stroke={t.housingStroke}
            strokeWidth={t.housingStrokeW}
            strokeLinejoin="miter"
            strokeMiterlimit="3"
          />
        </g>

        {/* 7. 底部霍尔传感器与动态磁感线 */}
        {resolvedShowHall && (
          <g data-switch-part="hall-sensor-group">
            <g data-switch-part="magnetic-flux" opacity={fluxOpacity.toFixed(2)}>
              <ellipse
                cx="80"
                cy="164"
                rx={(22 - ratio * 4).toFixed(1)}
                ry={(9 + ratio * 5).toFixed(1)}
                fill={`url(#${idFluxRadial})`}
              />
              <path
                d={flux.outerArc}
                stroke={glow}
                strokeWidth="1.05"
                strokeDasharray="2.8 2.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.78"
              />
              <path
                d={flux.innerArc}
                stroke={primary}
                strokeWidth="1.15"
                strokeLinecap="round"
                fill="none"
                opacity="0.9"
              />
              <path
                d={flux.centerAxis}
                stroke={glow}
                strokeWidth="1.15"
                strokeDasharray="2 2.2"
                strokeLinecap="round"
                opacity="0.85"
              />
            </g>

            <rect x="22" y="168" width="116" height="10" rx="2" fill={t.pcbFill} stroke={t.pcbStroke} strokeWidth="1.05" />
            <rect x="28" y="167" width="12" height="2" rx="0.6" fill={t.padFill} />
            <rect x="120" y="167" width="12" height="2" rx="0.6" fill={t.padFill} />
            <line x1="42" y1="173" x2="66" y2="173" stroke={t.padFill} strokeWidth="0.75" opacity="0.35" />
            <line x1="94" y1="173" x2="118" y2="173" stroke={t.padFill} strokeWidth="0.75" opacity="0.35" />

            <g data-switch-part="hall-ic">
              <rect x="65.5" y="167.5" width="4" height="2.6" rx="0.5" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.5" />
              <rect x="90.5" y="167.5" width="4" height="2.6" rx="0.5" fill="#CBD5E1" stroke="#64748B" strokeWidth="0.5" />
              <rect x="69" y="166" width="22" height="8.5" rx="1.4" fill={t.hallFill} stroke="#475569" strokeWidth="0.9" />
              <rect
                data-switch-part="hall-led"
                x="74.5"
                y="169"
                width="11"
                height="2.5"
                rx="1.2"
                fill={activeAccent}
                opacity={ledOpacity.toFixed(2)}
              />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

export default MagneticSwitchVisualizer;
