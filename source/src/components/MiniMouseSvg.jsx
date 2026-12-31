import React from 'react';
import { useMouseMoldPreference, resolveMouseVisual } from '../constants/mouseMolds.js';
import MouseMoldSvg from './MouseMoldSvg.jsx';

/**
 * 主页卡片与入场过渡动效共用的高精鼠标展示图
 * - 与鼠标驱动工作区内部完全共享同一套 MouseMoldSvg 矢量模型
 * - 根据产品型号 / PID 自动匹配对应模具，并实时响应用户在设置中切换的模具偏好
 * - 主页舞台仅居中展示纯净鼠标本体（带底座版本仅通过角标区分，不渲染底座小图）
 */
export function MiniMouseSvg({
  className = '',
  highlightAccent = true,
  accentColor = null,
  moldId: propMoldId = null,
  modelId = null,
  productId = null,
  productName = '',
  hasDock = false,
  dockColor = null,
  ariaLabel = 'Mouse layout preview',
  ...rest
}) {
  const { moldId: prefMoldId } = useMouseMoldPreference({ modelId, productName, productId });
  const visual = resolveMouseVisual({
    modelId,
    productId,
    productName,
    selectedMoldId: propMoldId || prefMoldId,
  });

  if (visual.showcaseImageUrl) {
    return (
      <div
        data-testid="mini-mouse-svg"
        data-mold={visual.moldId}
        data-has-dock={hasDock ? 'true' : 'false'}
        className={`relative flex items-center justify-center select-none ${className}`}
        {...rest}
      >
        <img
          src={visual.showcaseImageUrl}
          alt={ariaLabel}
          className="max-h-full max-w-full object-contain drop-shadow-md"
        />
      </div>
    );
  }

  const resolvedAccent = accentColor || 'var(--accent-color, #2563EB)';

  return (
    <div
      data-testid="mini-mouse-svg"
      data-mold={visual.moldId}
      data-has-dock={hasDock ? 'true' : 'false'}
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      {...rest}
    >
      <div className="relative h-full w-full flex items-center justify-center">
        <MouseMoldSvg
          moldId={visual.moldId}
          mode="showcase"
          interactive={false}
          ariaLabel={ariaLabel}
          className="relative h-full w-auto max-h-full drop-shadow-[0_8px_16px_rgba(15,23,42,0.16)]"
        />
      </div>
    </div>
  );
}

export default MiniMouseSvg;
