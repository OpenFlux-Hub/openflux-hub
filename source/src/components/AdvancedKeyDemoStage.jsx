import React, { useEffect, useMemo, useState } from 'react';

export const ADVANCED_KEY_SCENARIOS = Object.freeze({
  SOCD: Object.freeze({
    title: '反向按键冲突裁决',
    caption: '同时按住 A 与 D 时，按所选规则决定实际输出方向',
    durationMs: 4200,
    tag: 'FPS 急停',
  }),
  RS: Object.freeze({
    title: '深度优先实时比较',
    caption: '同时按压 A 与 D 时，下压行程更深的按键优先输出',
    durationMs: 4000,
    tag: '深度裁决',
  }),
  LT: Object.freeze({
    title: '松开自动反向点按',
    caption: '向左移动松开 A 键瞬间自动点按 D 键，快速抵消惯性使准星收缩',
    durationMs: 4200,
    tag: 'CS2 急停',
  }),
  DKS: Object.freeze({
    title: '单键四段动态触发',
    caption: '轻压触发 W 静步，深压追加 Shift 冲刺，抬起逐段释放',
    durationMs: 3800,
    tag: '四段行程',
  }),
  MT: Object.freeze({
    title: '单击与长按双功能',
    caption: '短按小于阈值输出 E，持续按住超过阈值后输出 Q',
    durationMs: 4200,
    tag: '短按 / 长按',
  }),
  TGL: Object.freeze({
    title: '按一次锁定再按解除',
    caption: '点按一次持续锁定 Shift 输出，再次点按立即松开',
    durationMs: 3800,
    tag: '状态自锁',
  }),
  MPT: Object.freeze({
    title: '多段深度依次叠加',
    caption: '按压经过三段阈值时依次激活 1、2、3 号指令，抬起逐一取消',
    durationMs: 4000,
    tag: '三段触发',
  }),
  END: Object.freeze({
    title: '按下触发与松开瞬发',
    caption: '下压过程输出 A，松开回弹经过重置点时瞬间点按 B',
    durationMs: 3600,
    tag: '回弹瞬发',
  }),
});

const SOCD_VARIANT_OPTIONS = Object.freeze([
  { id: 'last', label: '后按' },
  { id: 'key1', label: '键1' },
  { id: 'key2', label: '键2' },
  { id: 'neutral', label: '抵消' },
]);

function clamp01(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

function lerp(a, b, t) {
  return a + (b - a) * clamp01(t);
}

function sampleSegment(ms, segments) {
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (ms >= seg.start && ms < seg.end) {
      return { seg, u: (ms - seg.start) / Math.max(1, seg.end - seg.start) };
    }
  }
  const last = segments[segments.length - 1];
  return { seg: last, u: 1 };
}

function computeDemoFrame(rawMode, rawMs, socdVariant = 'last') {
  const mode = String(rawMode || 'SOCD').toUpperCase();
  const meta = ADVANCED_KEY_SCENARIOS[mode] || ADVANCED_KEY_SCENARIOS.SOCD;
  const t = ((rawMs % meta.durationMs) + meta.durationMs) % meta.durationMs;
  const progress = t / meta.durationMs;

  if (mode === 'SOCD') {
    const segs = [
      { start: 0, end: 400, a: 0, d: 0, phase: '待机：未按下方向键' },
      { start: 400, end: 1150, a: 1, d: 0, phase: '按住 A：正常输出 A' },
      { start: 1150, end: 2450, a: 1, d: 1, phase: '按住 A 同时按下 D' },
      { start: 2450, end: 3350, a: 1, d: 0, phase: '松开 D 仍按住 A：恢复输出 A' },
      { start: 3350, end: 4200, a: 0, d: 0, phase: '全部松开：停止输出' },
    ];
    const { seg, u } = sampleSegment(t, segs);
    const ramp = Math.min(1, u * 4);
    const prevA = seg.start === 400 ? 0 : seg.a;
    const prevD = seg.start === 1150 ? 0 : seg.start === 2450 ? 1 : seg.d;
    const aDepth = seg.a === 1 && prevA === 0 ? lerp(0, 0.9, ramp) : seg.a === 0 ? lerp(prevA ? 0.9 : 0, 0, ramp) : 0.9;
    const dDepth = seg.d === 1 && prevD === 0 ? lerp(0, 0.9, ramp) : seg.d === 0 ? lerp(prevD ? 0.9 : 0, 0, ramp) : 0.9;
    const both = seg.a === 1 && seg.d === 1;
    let outKeys = [];
    let statusBadge = '';
    let phaseLabel = seg.phase;
    if (both) {
      if (socdVariant === 'last') {
        outKeys = [{ label: 'D', active: true }];
        phaseLabel = '后按优先：D 覆盖 A';
      } else if (socdVariant === 'key1') {
        outKeys = [{ label: 'A', active: true }];
        phaseLabel = '主键优先：保持输出 A';
      } else if (socdVariant === 'key2') {
        outKeys = [{ label: 'D', active: true }];
        phaseLabel = '配对键优先：输出 D';
      } else {
        outKeys = [{ label: 'A', active: false }, { label: 'D', active: false }];
        statusBadge = '抵消';
        phaseLabel = '中立抵消：A 与 D 均不输出';
      }
    } else if (seg.a === 1) {
      outKeys = [{ label: 'A', active: true }];
    } else if (seg.d === 1) {
      outKeys = [{ label: 'D', active: true }];
    }
    return {
      progress,
      phaseLabel,
      statusBadge,
      inputs: [
        { label: 'A', depth: aDepth, active: seg.a === 1 },
        { label: 'D', depth: dDepth, active: seg.d === 1 },
      ],
      separator: '+',
      outputs: outKeys.length > 0 ? outKeys : [{ label: '-', active: false, muted: true }],
    };
  }

  if (mode === 'RS') {
    const segs = [
      { start: 0, end: 400, a0: 0, a1: 0, d0: 0, d1: 0, phase: '待机：未按下方向键' },
      { start: 400, end: 1150, a0: 0, a1: 0.48, d0: 0, d1: 0, phase: '轻按 A（48%）：输出 A' },
      { start: 1150, end: 2200, a0: 0.48, a1: 0.48, d0: 0, d1: 0.92, phase: '深按 D（92% > 48%）：切换输出 D' },
      { start: 2200, end: 3250, a0: 0.48, a1: 0.56, d0: 0.92, d1: 0.25, phase: 'D 抬至 25%（< 56%）：瞬间切回 A' },
      { start: 3250, end: 4000, a0: 0.56, a1: 0, d0: 0.25, d1: 0, phase: '全部松开：停止输出' },
    ];
    const { seg, u } = sampleSegment(t, segs);
    const e = Math.min(1, u * 3);
    const aDepth = lerp(seg.a0, seg.a1, e);
    const dDepth = lerp(seg.d0, seg.d1, e);
    const active = aDepth < 0.15 && dDepth < 0.15 ? null : dDepth > aDepth ? 'D' : 'A';
    return {
      progress,
      phaseLabel: seg.phase,
      statusBadge: active ? '更深优先' : '',
      inputs: [
        { label: 'A', depth: aDepth, active: active === 'A' },
        { label: 'D', depth: dDepth, active: active === 'D' },
      ],
      separator: 'vs',
      outputs: active ? [{ label: active, active: true }] : [{ label: '-', active: false, muted: true }],
    };
  }

  if (mode === 'LT') {
    const segs = [
      { start: 0, end: 350, phase: '待机：准备急停' },
      { start: 350, end: 1150, phase: '按住 A：向左移动' },
      { start: 1150, end: 1750, phase: '松开 A 瞬间：自动点按 D 急停' },
      { start: 1750, end: 2150, phase: '急停完成：准星收缩' },
      { start: 2150, end: 2950, phase: '按住 D：向右移动' },
      { start: 2950, end: 3550, phase: '松开 D 瞬间：自动点按 A 急停' },
      { start: 3550, end: 4200, phase: '急停完成：等待下次移动' },
    ];
    const { seg, u } = sampleSegment(t, segs);
    let aDepth = 0;
    let dDepth = 0;
    let outKeys = [{ label: '-', active: false, muted: true }];
    let statusBadge = '';
    if (t >= 350 && t < 1150) {
      aDepth = lerp(0, 0.9, Math.min(1, u * 4));
      outKeys = [{ label: 'A', active: true }];
    } else if (t >= 1150 && t < 1750) {
      aDepth = lerp(0.9, 0, Math.min(1, u * 4));
      outKeys = [{ label: 'D', active: true, pulse: true }];
      statusBadge = '自动点按';
    } else if (t >= 2150 && t < 2950) {
      dDepth = lerp(0, 0.9, Math.min(1, u * 4));
      outKeys = [{ label: 'D', active: true }];
    } else if (t >= 2950 && t < 3550) {
      dDepth = lerp(0.9, 0, Math.min(1, u * 4));
      outKeys = [{ label: 'A', active: true, pulse: true }];
      statusBadge = '自动点按';
    }
    return {
      progress,
      phaseLabel: seg.phase,
      statusBadge,
      inputs: [
        { label: 'A', depth: aDepth, active: aDepth > 0.2 },
        { label: 'D', depth: dDepth, active: dDepth > 0.2 },
      ],
      separator: '+',
      outputs: outKeys,
    };
  }

  if (mode === 'DKS') {
    let depth = 0;
    let phaseLabel = '待机：单键多段行程';
    if (t < 350) {
      depth = 0;
    } else if (t < 1100) {
      depth = lerp(0, 0.48, (t - 350) / 750);
      phaseLabel = '轻压过 1.0mm：触发 W 静步';
    } else if (t < 2000) {
      depth = lerp(0.48, 0.94, Math.min(1, (t - 1100) / 600));
      phaseLabel = '深压过 2.8mm：叠加 Shift 冲刺';
    } else if (t < 2850) {
      depth = lerp(0.94, 0.42, (t - 2000) / 850);
      phaseLabel = '抬过 2.8mm：松开 Shift 保持 W';
    } else if (t < 3450) {
      depth = lerp(0.42, 0, (t - 2850) / 600);
      phaseLabel = '完全松开：全部释放';
    }
    const wOn = depth >= 0.3;
    const sOn = depth >= 0.78;
    const outputs = [];
    if (wOn) outputs.push({ label: 'W', active: true });
    if (sOn) outputs.push({ label: 'Shift', active: true, wide: true });
    return {
      progress,
      phaseLabel,
      statusBadge: sOn ? '2段' : wOn ? '1段' : '',
      inputs: [{ label: 'W', depth, active: wOn, ticks: [0.32, 0.78] }],
      separator: null,
      outputs: outputs.length > 0 ? outputs : [{ label: '-', active: false, muted: true }],
    };
  }

  if (mode === 'MT') {
    let depth = 0;
    let holdProgress = 0;
    let phaseLabel = '待机：短按 / 长按区分';
    let outputs = [{ label: '-', active: false, muted: true }];
    let statusBadge = '';
    if (t >= 300 && t < 780) {
      const u = (t - 300) / 480;
      depth = u < 0.5 ? lerp(0, 0.9, u * 2) : lerp(0.9, 0, (u - 0.5) * 2);
      holdProgress = 0.25;
      phaseLabel = '快速单击（< 200ms）：触发 E';
      outputs = [{ label: 'E', active: true, pulse: true }];
      statusBadge = '单击';
    } else if (t >= 1400 && t < 3450) {
      const u = (t - 1400) / 2050;
      depth = u < 0.85 ? lerp(0, 0.92, Math.min(1, u * 5)) : lerp(0.92, 0, (u - 0.85) / 0.15);
      holdProgress = Math.min(1, (t - 1400) / 1000);
      if (holdProgress < 1) {
        phaseLabel = '持续按住中：累计长按阈值...';
      } else {
        phaseLabel = '达到长按阈值：触发 Q';
        outputs = [{ label: 'Q', active: true }];
        statusBadge = '长按';
      }
    }
    return {
      progress,
      phaseLabel,
      statusBadge,
      holdProgress,
      inputs: [{ label: 'E', depth, active: depth > 0.2 }],
      separator: null,
      outputs,
    };
  }

  if (mode === 'TGL') {
    let depth = 0;
    let locked = false;
    let phaseLabel = '待机：点击一次锁定状态';
    if (t >= 350 && t < 850) {
      const u = (t - 350) / 500;
      depth = u < 0.5 ? lerp(0, 0.9, u * 2) : lerp(0.9, 0, (u - 0.5) * 2);
      locked = u > 0.35;
      phaseLabel = '第 1 次点按：锁定持续输出 Shift';
    } else if (t >= 850 && t < 2350) {
      depth = 0;
      locked = true;
      phaseLabel = '手指松开后：Shift 仍持续锁定';
    } else if (t >= 2350 && t < 2850) {
      const u = (t - 2350) / 500;
      depth = u < 0.5 ? lerp(0, 0.9, u * 2) : lerp(0.9, 0, (u - 0.5) * 2);
      locked = u < 0.45;
      phaseLabel = '第 2 次点按：解除锁定';
    } else {
      depth = 0;
      locked = false;
    }
    return {
      progress,
      phaseLabel,
      statusBadge: locked ? '已锁定' : '',
      inputs: [{ label: 'Shift', depth, active: depth > 0.2, wide: true }],
      separator: null,
      outputs: [{ label: 'Shift', active: locked, wide: true }],
    };
  }

  if (mode === 'MPT') {
    let depth = 0;
    let phaseLabel = '待机：三段行程叠加';
    if (t >= 300 && t < 2100) {
      depth = lerp(0, 0.96, (t - 300) / 1800);
    } else if (t >= 2100 && t < 3500) {
      depth = lerp(0.96, 0, (t - 2100) / 1400);
    }
    const s1 = depth >= 0.26;
    const s2 = depth >= 0.54;
    const s3 = depth >= 0.82;
    if (s3) phaseLabel = '三段触发：1 + 2 + 3 同时激活';
    else if (s2) phaseLabel = '二段触发：1 + 2 激活';
    else if (s1) phaseLabel = '一段触发：1 激活';
    return {
      progress,
      phaseLabel,
      statusBadge: s3 ? '3/3' : s2 ? '2/3' : s1 ? '1/3' : '',
      inputs: [{ label: 'A', depth, active: s1, ticks: [0.26, 0.54, 0.82] }],
      separator: null,
      outputs: [
        { label: '1', active: s1 },
        { label: '2', active: s2 },
        { label: '3', active: s3 },
      ],
    };
  }

  // END
  let depth = 0;
  let phaseLabel = '待机：按下与回弹分离触发';
  let outputs = [{ label: '-', active: false, muted: true }];
  let statusBadge = '';
  if (t >= 350 && t < 1550) {
    depth = lerp(0, 0.92, Math.min(1, (t - 350) / 500));
    phaseLabel = '按下 A：正常输出 A';
    outputs = [{ label: 'A', active: true }];
  } else if (t >= 1550 && t < 2450) {
    depth = lerp(0.92, 0, Math.min(1, (t - 1550) / 480));
    phaseLabel = '松开回弹瞬间：自动触发 B';
    outputs = [{ label: 'B', active: true, pulse: true }];
    statusBadge = '松开触发';
  }
  return {
    progress,
    phaseLabel,
    statusBadge,
    inputs: [{ label: 'A', depth, active: depth > 0.2, ticks: [0.35] }],
    separator: null,
    outputs,
  };
}

function InputKeyUnit({ item }) {
  const pct = Math.round(clamp01(item.depth) * 100);
  const pressY = Math.round(clamp01(item.depth) * 6);
  const isWide = Boolean(item.wide);
  return (
    <div className="flex items-center gap-1.5">
      <div className="relative w-2 h-14 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] overflow-hidden shrink-0">
        {Array.isArray(item.ticks) &&
          item.ticks.map((tk, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="absolute inset-x-0 h-[1.5px] bg-[var(--text-muted)]/55 z-10"
              style={{ top: `${Math.round(clamp01(tk) * 100)}%` }}
            />
          ))}
        <div
          className="absolute inset-x-0 top-0 rounded-full bg-[var(--accent-color)] transition-[height] duration-75"
          style={{ height: `${pct}%` }}
        />
      </div>

      <div
        className={`relative ${isWide ? 'w-14' : 'w-11'} h-11 rounded-[var(--radius-keycap,9px)] border flex items-center justify-center font-mono font-bold text-xs shadow-sm transition-[transform,border-color,background-color,color] duration-75 ${
          item.active
            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
            : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-primary)]'
        }`}
        style={{ transform: `translateY(${pressY}px)` }}
      >
        <span>{item.label}</span>
      </div>
    </div>
  );
}

export default function AdvancedKeyDemoStage({
  mode = 'SOCD',
  interactive = true,
  className = '',
}) {
  const normMode = String(mode || 'SOCD').toUpperCase();
  const scenario = ADVANCED_KEY_SCENARIOS[normMode] || ADVANCED_KEY_SCENARIOS.SOCD;
  const [socdVariant, setSocdVariant] = useState('last');
  const [elapsedMs, setElapsedMs] = useState(1450);

  useEffect(() => {
    setSocdVariant('last');
  }, [normMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setElapsedMs(Math.round(scenario.durationMs * 0.42));
      return undefined;
    }
    let rafId = 0;
    let startTs = null;
    const tick = (ts) => {
      if (startTs === null) startTs = ts;
      setElapsedMs(ts - startTs);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [normMode, scenario.durationMs]);

  const frame = useMemo(
    () => computeDemoFrame(normMode, elapsedMs, socdVariant),
    [normMode, elapsedMs, socdVariant]
  );

  return (
    <div
      data-testid="advanced-key-demo-stage"
      data-demo-mode={normMode}
      className={`rounded-[var(--radius-in-card-10,10px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 overflow-hidden select-none ${className}`}
    >
      {/* 顶部微标签栏 */}
      <div className="px-2.5 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25 text-[10px] font-semibold shrink-0">
            {scenario.tag}
          </span>
          <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
            {scenario.title}
          </span>
        </div>

        {normMode === 'SOCD' && interactive && (
          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            {SOCD_VARIANT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSocdVariant(opt.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors border ${
                  socdVariant === opt.id
                    ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:border-[var(--accent-color)]/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 主演示舞台：左侧物理按压 + 右侧实际输出 */}
      <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] h-[116px] relative">
        <div className="flex flex-col items-center justify-center px-2.5 py-2 relative">
          <span className="absolute top-1.5 left-2.5 text-[9.5px] font-medium text-[var(--text-muted)]">
            物理按压
          </span>
          <div className="flex items-center justify-center gap-2 mt-2">
            {frame.inputs.map((inp, idx) => (
              <React.Fragment key={`${inp.label}_${idx}`}>
                {idx > 0 && frame.separator && (
                  <span className="text-[10.5px] font-mono font-bold text-[var(--text-muted)]">
                    {frame.separator}
                  </span>
                )}
                <InputKeyUnit item={inp} />
              </React.Fragment>
            ))}
          </div>
          {normMode === 'MT' && (
            <div className="w-24 h-1.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] overflow-hidden mt-2">
              <div
                className="h-full bg-[var(--accent-color)] transition-[width] duration-75"
                style={{ width: `${Math.round(clamp01(frame.holdProgress) * 100)}%` }}
              />
            </div>
          )}
        </div>

        <div className="border-l border-dashed border-[var(--border-hairline)] flex flex-col items-center justify-center px-2.5 py-2 relative">
          <span className="absolute top-1.5 left-2.5 text-[9.5px] font-medium text-[var(--text-muted)]">
            实际输出
          </span>
          {frame.statusBadge && (
            <span className="absolute top-1.5 right-2 px-1.5 py-0 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] text-[9px] font-semibold">
              {frame.statusBadge}
            </span>
          )}
          <div className="flex items-center justify-center gap-1.5 mt-2 flex-wrap">
            {frame.outputs.map((out, idx) => (
              <div
                key={`${out.label}_${idx}`}
                className={`${out.wide ? 'px-2.5 min-w-[52px]' : out.label.length > 1 ? 'px-2 min-w-[38px]' : 'w-11'} h-11 rounded-[var(--radius-keycap,9px)] border flex items-center justify-center font-mono font-bold text-xs transition-[transform,background-color,border-color,color,box-shadow] duration-100 ${
                  out.active
                    ? `border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)] shadow-md ${
                        out.pulse ? 'scale-105' : ''
                      }`
                    : out.muted
                      ? 'border-dashed border-[var(--border-hairline)] bg-[var(--surface-card)]/40 text-[var(--text-disabled)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-muted)]'
                }`}
              >
                {out.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 底部实时阶段提示与进度条 */}
      <div className="border-t border-[var(--border-hairline)] bg-[var(--surface-card)]/75">
        <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-medium text-[var(--text-secondary)] truncate">
            {frame.phaseLabel}
          </span>
        </div>
        <div className="h-[2px] w-full bg-[var(--border-hairline)]/40 overflow-hidden">
          <div
            className="h-full bg-[var(--accent-color)]/80"
            style={{ width: `${Math.round(clamp01(frame.progress) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
