import React, { useId } from 'react';

/**
 * 真实俯视垂直圆角矩形磁吸充电底座矢量模型（对齐 M HUB MagDock 实拍形态）
 * - 顶部居中探出金属/哑白 USB 接收器插头小凸台
 * - 双层斜切倒角冰川珍珠白垂直跑道圆角矩形机身
 * - 中下部精致浅凹雕无线磁吸充电标识（低饱和中性灰，零泛黄、零外溢 DOM blur 光团）
 * - 开启灯光时仅在 SVG viewBox 内通过限定 filterUnits="userSpaceOnUse" 滤镜渲染紧贴边缘的 RGB 氛围光圈
 */
export function MiniDockSvg({
  className = '',
  highlightAccent = true,
  accentColor = null,
  lightColor = null,
  variant = 'stage',
  ariaLabel = 'Magnetic charging dock preview',
  ...rest
}) {
  const reactId = useId().replace(/[:]/g, '');
  const uid = `afd-${reactId}`;
  const isCompact = variant === 'compact';
  const ringColor = lightColor || accentColor || 'var(--accent-color, #2563EB)';
  const ringOpacity = highlightAccent ? (isCompact ? 0.85 : 0.9) : 0;

  return (
    <div
      data-testid="mini-dock-svg"
      data-dock-variant={variant}
      className={`relative flex items-center justify-center select-none overflow-hidden ${className}`}
      {...rest}
    >
      <svg
        viewBox="0 0 180 236"
        role="img"
        aria-label={ariaLabel}
        className={`relative h-full w-auto max-w-full ${
          isCompact ? 'max-h-full' : 'max-h-[256px]'
        }`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* 机身顶面冰川珍珠白微渐变 */}
          <linearGradient id={`dk-body-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="56%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#e5ebf3" />
          </linearGradient>

          {/* 机身外斜切倒角立体渐变 */}
          <linearGradient id={`dk-bevel-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#dde4ef" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.95" />
          </linearGradient>

          {/* 顶部接收器插头哑白金属渐变 */}
          <linearGradient id={`dk-plug-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#cfd7e3" />
            <stop offset="28%" stopColor="#f8fafc" />
            <stop offset="72%" stopColor="#edf2f7" />
            <stop offset="100%" stopColor="#b8c4d4" />
          </linearGradient>

          {/* 严格约束在 viewBox 内部的 RGB 外圈柔光滤镜（杜绝外溢到卡片容器外） */}
          {!isCompact && highlightAccent && (
            <filter
              id={`dk-halo-${uid}`}
              filterUnits="userSpaceOnUse"
              x="6"
              y="18"
              width="168"
              height="208"
            >
              <feGaussianBlur stdDeviation="8" />
            </filter>
          )}
        </defs>

        {/* 1. 底部中性柔和投影（无色偏） */}
        {!isCompact && (
          <rect
            x="38"
            y="42"
            width="104"
            height="168"
            rx="28"
            fill="#0f172a"
            opacity="0.1"
          />
        )}

        {/* 2. 受限 SVG 内部 RGB 环形氛围光晕 */}
        {!isCompact && highlightAccent && (
          <rect
            x="34"
            y="36"
            width="112"
            height="168"
            rx="30"
            fill="none"
            stroke={ringColor}
            strokeWidth="12"
            opacity="0.46"
            filter={`url(#dk-halo-${uid})`}
          />
        )}

        {/* 3. 紧贴底座边缘的精密发光环线 */}
        {highlightAccent && (
          <rect
            x="35"
            y="37"
            width="110"
            height="166"
            rx="29"
            fill="none"
            stroke={ringColor}
            strokeWidth={isCompact ? 6 : 3}
            opacity={ringOpacity}
          />
        )}

        {/* 4. 顶部居中探出的 2.4G 接收器 / USB 插头小凸台 */}
        <g>
          <rect
            x="76"
            y="18"
            width="28"
            height="22"
            rx="4"
            fill={`url(#dk-plug-${uid})`}
            stroke="#b6c2d3"
            strokeWidth={isCompact ? 1.8 : 1}
          />
          <rect
            x="78"
            y="12"
            width="24"
            height="9"
            rx="2"
            fill="#e2e8f0"
            stroke="#94a3b8"
            strokeWidth={isCompact ? 1.5 : 0.9}
          />
          <line
            x1="80"
            y1="25"
            x2="100"
            y2="25"
            stroke="#94a3b8"
            strokeWidth="1"
            opacity="0.5"
          />
        </g>

        {/* 5. 底座外圈斜切机身 */}
        <rect
          x="37"
          y="39"
          width="106"
          height="162"
          rx="27"
          fill={`url(#dk-bevel-${uid})`}
          stroke="#c2cddb"
          strokeWidth={isCompact ? 2.2 : 1.15}
        />

        {/* 6. 底座内凹面冰川珍珠白面板 */}
        <rect
          x="45"
          y="46"
          width="90"
          height="148"
          rx="22"
          fill={`url(#dk-body-${uid})`}
          stroke="#f8fafc"
          strokeWidth={isCompact ? 1.4 : 1.2}
        />

        {/* 7. 中下部浅凹雕无线磁吸充电标识 */}
        <g
          transform="translate(90, 146)"
          fill="none"
          stroke="#94a3b8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={highlightAccent ? 0.58 : 0.4}
        >
          {/* 外弧 */}
          <path d="M -20 -12 A 24 24 0 0 0 -20 12" strokeWidth="2" />
          <path d="M 20 -12 A 24 24 0 0 1 20 12" strokeWidth="2" />
          {/* 内弧 */}
          <path d="M -13 -8 A 16 16 0 0 0 -13 8" strokeWidth="1.9" />
          <path d="M 13 -8 A 16 16 0 0 1 13 8" strokeWidth="1.9" />
          {/* 居中闪电符号 */}
          <path
            d="M 2 -11 L -5.5 1 L 0 1 L -2 11 L 5.5 -1 L 0 -1 Z"
            fill="#94a3b8"
            fillOpacity="0.48"
            stroke="none"
          />
        </g>

        {/* 8. 顶部极细高光倒角线 */}
        {!isCompact && (
          <path
            d="M 65 48.5 L 115 48.5"
            stroke="#f8fafc"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}
      </svg>
    </div>
  );
}

export default MiniDockSvg;
