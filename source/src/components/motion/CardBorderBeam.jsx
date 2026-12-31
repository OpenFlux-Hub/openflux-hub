import React, { useLayoutEffect, useRef, useState } from 'react';

/**
 * 恒速圆角边框流光（等弧长参数化 SVG 路径 + 26 层指数平滑无级彗星拖尾）
 *
 * - SVG <rect pathLength="100"> 严格按实际像素弧长均分周长，四条边与四个圆角 100% 物理恒速；
 * - 26 层同色相、同线宽微叠层从尾端 3% 轻雾无级过渡至头端亮光，相邻层叠差 < 3.5%，
 *   彻底消除分段阶梯感，呈现一条极度丝滑的连续流光拖尾；
 * - 所有叠层前端严格对齐同一彗星头（lead = TOTAL_LEN - len）且 animation-delay 均为 0s；
 * - 使用整数布局尺寸 clientWidth/clientHeight 与安全内缩 STROKE_INSET = 1.5，杜绝半边裁切。
 */
const TOTAL_BEAM_LEN = 22;
const MIN_HEAD_LEN = 1.2;
const SEG_COUNT = 26;

function buildSmoothBeamSegments(count = SEG_COUNT) {
  const segs = [];
  for (let i = 0; i < count; i += 1) {
    const u = count > 1 ? i / (count - 1) : 1;
    const len = Number((MIN_HEAD_LEN + (TOTAL_BEAM_LEN - MIN_HEAD_LEN) * Math.pow(1 - u, 1.55)).toFixed(2));
    const lead = Number((TOTAL_BEAM_LEN - len).toFixed(2));
    const opacity = Number((0.032 + 0.055 * Math.pow(u, 2.2)).toFixed(4));
    segs.push({
      key: `seg-${i}`,
      len,
      lead,
      width: 1.8,
      opacity,
    });
  }
  return segs;
}

const BEAM_SEGMENTS = buildSmoothBeamSegments(SEG_COUNT);
const STROKE_INSET = 1.5;

export const CardBorderBeam = React.memo(function CardBorderBeam({ className = '' }) {
  const ringRef = useRef(null);
  const [box, setBox] = useState({ width: 0, height: 0, radius: 18 });

  useLayoutEffect(() => {
    const ringEl = ringRef.current;
    if (!ringEl) return undefined;

    const measure = () => {
      if (document.documentElement?.getAttribute('data-view-transition') === 'true') return;
      const cw = ringEl.clientWidth;
      const ch = ringEl.clientHeight;
      let width = cw > 0 ? Math.floor(cw) : 0;
      let height = ch > 0 ? Math.floor(ch) : 0;
      if (width <= 0 || height <= 0) {
        const rect = ringEl.getBoundingClientRect();
        width = Math.floor(rect.width);
        height = Math.floor(rect.height);
      }
      if (width <= 0 || height <= 0) return;

      const hostEl = ringEl.parentElement || ringEl;
      const computedRadius = Number.parseFloat(window.getComputedStyle(hostEl).borderTopLeftRadius);
      const safeRadius = Number.isFinite(computedRadius) ? computedRadius : 18;

      setBox((prev) =>
        prev.width === width && prev.height === height && prev.radius === safeRadius
          ? prev
          : { width, height, radius: safeRadius }
      );
    };

    measure();

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(measure);
      ro.observe(ringEl);
    }

    let mo = null;
    if (typeof MutationObserver === 'function' && document.documentElement) {
      mo = new MutationObserver(measure);
      mo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-radius-preset', 'data-theme-style', 'data-theme-id'],
      });
    }

    return () => {
      ro?.disconnect();
      mo?.disconnect();
    };
  }, []);

  const innerW = Math.max(0, box.width - STROKE_INSET * 2);
  const innerH = Math.max(0, box.height - STROKE_INSET * 2);
  const rx = Math.max(0, Math.min(box.radius - STROKE_INSET, innerW / 2, innerH / 2));

  return (
    <span ref={ringRef} className={`af-beam-ring ${className}`.trim()} aria-hidden="true">
      {innerW > 2 && innerH > 2 && (
        <svg
          className="af-beam-svg"
          viewBox={`0 0 ${box.width} ${box.height}`}
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          {BEAM_SEGMENTS.map((seg) => (
            <rect
              key={seg.key}
              className="af-beam-seg"
              x={STROKE_INSET}
              y={STROKE_INSET}
              width={innerW}
              height={innerH}
              rx={rx}
              ry={rx}
              pathLength="100"
              stroke="var(--beam-glow)"
              strokeWidth={seg.width}
              strokeOpacity={seg.opacity}
              strokeLinecap="round"
              strokeDasharray={`${seg.len} ${100 - seg.len}`}
              style={{
                '--beam-start': `${-seg.lead}`,
                '--beam-end': `${-(seg.lead + 100)}`,
              }}
            />
          ))}
        </svg>
      )}
    </span>
  );
});

export default CardBorderBeam;
