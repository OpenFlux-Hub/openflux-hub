import React from 'react';

/**
 * OpenFlux Hub 品牌矢量 Logo
 * 统一极简黑白灰双轨配色（Twin Velocity Glide · Monochrome）
 *
 * 1. 造型：双子错位圆角胶囊（纯圆滑几何，零尖锐棱角、零阴影滤镜）
 * 2. 配色规范：
 *    - 上轨（主轨）：浅色墨黑 #18191C / 深色雾白（随 --text-primary 自适应）
 *    - 下轨（伴轨）：同色系 0.42 不透明度中性灰（浅色约 #9B9CA0 / 深色柔和雾灰）
 *    - 底座：默认微晶圆角卡片底板；bare / variant="capsule" 时仅输出纯双轨图形
 * 3. 兼容说明：保留 colorful 参数作为无害兼容占位，品牌主视觉始终锁定极简黑白灰
 */
export default function AstraFluxLogo({
  className = 'w-7 h-7',
  rounded = 'rounded-[var(--radius-control)]',
  bare = false,
  variant = 'tile',
  colorful: _colorful = false,
}) {
  const isBare = Boolean(bare || variant === 'capsule');

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center shrink-0 ${
        isBare
          ? className
          : `${rounded} ${className} bg-[var(--surface-solid-secondary,var(--surface-card))] border border-[var(--border-hairline)] transition-colors duration-200`
      }`}
    >
      <svg
        viewBox="0 0 100 100"
        className={isBare ? 'w-full h-full' : 'w-[88%] h-[88%]'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g>
          {/* 上轨：墨黑主胶囊（深色模式随 --text-primary 自适应为雾白） */}
          <rect
            x="14"
            y="28"
            width="60"
            height="18"
            rx="9"
            fill="var(--text-primary, #18191C)"
          />

          {/* 下轨：中性灰伴胶囊（0.42 不透明度，浅色下呈柔和银灰 #9B9CA0） */}
          <rect
            x="26"
            y="54"
            width="60"
            height="18"
            rx="9"
            fill="var(--text-primary, #18191C)"
            fillOpacity={0.42}
          />
        </g>
      </svg>
    </div>
  );
}
