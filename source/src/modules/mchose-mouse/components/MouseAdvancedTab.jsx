import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  RotateCw,
  Activity,
  Mouse,
  RotateCcw,
} from 'lucide-react';
import { Slider, Switch } from '../../../ui-kit/index.js';

const DYNAMIC_DPI_PRESETS = {
  classic: [
    { x: 0, y: 1.0 },
    { x: 10, y: 0.96 },
    { x: 20, y: 1.02 },
    { x: 30, y: 1.08 },
    { x: 40, y: 1.12 },
  ],
  natural: [
    { x: 0, y: 1.0 },
    { x: 10, y: 0.98 },
    { x: 20, y: 1.0 },
    { x: 30, y: 1.04 },
    { x: 40, y: 1.06 },
  ],
  jump: [
    { x: 0, y: 0.92 },
    { x: 12, y: 0.92 },
    { x: 20, y: 1.1 },
    { x: 30, y: 1.16 },
    { x: 40, y: 1.2 },
  ],
};

function buildCurvePath(points, w, h, padX, padY) {
  const maxX = 40;
  const minY = 0.8;
  const maxY = 1.25;
  const mapX = (x) => padX + (Math.max(0, Math.min(maxX, x)) / maxX) * (w - padX * 2);
  const mapY = (y) => h - padY - ((Math.max(minY, Math.min(maxY, y)) - minY) / (maxY - minY)) * (h - padY * 2);
  const coords = points.map((p) => ({ cx: mapX(p.x), cy: mapY(p.y) }));
  if (coords.length < 2) return { line: '', area: '', coords };
  let line = `M ${coords[0].cx.toFixed(1)} ${coords[0].cy.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const cur = coords[i];
    const midX = (prev.cx + cur.cx) / 2;
    line += ` C ${midX.toFixed(1)} ${prev.cy.toFixed(1)}, ${midX.toFixed(1)} ${cur.cy.toFixed(1)}, ${cur.cx.toFixed(1)} ${cur.cy.toFixed(1)}`;
  }
  const baseLine = h - padY;
  const area = `${line} L ${coords[coords.length - 1].cx.toFixed(1)} ${baseLine.toFixed(1)} L ${coords[0].cx.toFixed(1)} ${baseLine.toFixed(1)} Z`;
  return { line, area, coords };
}

/**
 * 通用 ATK 风格能力门控高级设置面板（虚拟偏移 / 传感器旋转 / 动态 DPI 曲线 / BHOP 滚轮防误触）
 * 严格依赖 capabilities.mouse.advancedFeatures 显式声明，绝不向不支持的硬件伪造假功能。
 */
export default function MouseAdvancedTab({
  capabilities,
  advancedConfig = {},
  isBusy = false,
  onChangeAdvancedConfig,
  onSetRotationAngle,
}) {
  const features = capabilities?.mouse?.advancedFeatures || {};
  const availableTabs = useMemo(() => {
    const tabs = [];
    if (features.virtualOffset) {
      tabs.push({ id: 'virtualOffset', label: '传感器虚拟偏移', icon: Crosshair });
    }
    if (features.sensorRotation) {
      tabs.push({ id: 'sensorRotation', label: '传感器旋转', icon: RotateCw });
    }
    if (features.dynamicDpi) {
      tabs.push({ id: 'dynamicDpi', label: '动态 DPI 曲线', icon: Activity });
    }
    if (features.bhopGuard) {
      tabs.push({ id: 'bhopGuard', label: 'BHOP 滚轮防误触', icon: Mouse });
    }
    return tabs;
  }, [features.virtualOffset, features.sensorRotation, features.dynamicDpi, features.bhopGuard]);

  const [activeSubTab, setActiveSubTab] = useState(availableTabs[0]?.id || 'virtualOffset');
  const [calibrating, setCalibrating] = useState(false);

  const currentTabId = availableTabs.some((t) => t.id === activeSubTab)
    ? activeSubTab
    : availableTabs[0]?.id;

  if (!currentTabId) {
    return null;
  }

  const virtualOffsetEnabled = Boolean(advancedConfig?.virtualOffsetEnabled);
  const offsetY = Math.max(-100, Math.min(100, Number(advancedConfig?.virtualOffsetY ?? 0)));
  const rotationEnabled = Boolean(advancedConfig?.rotationEnabled ?? true);
  const rotationAngle = Math.max(-30, Math.min(30, Number(advancedConfig?.rotationAngle ?? 0)));
  const dynamicDpiEnabled = Boolean(advancedConfig?.dynamicDpiEnabled);
  const dynamicPreset = advancedConfig?.dynamicDpiPreset || 'natural';
  const dynamicPoints = Array.isArray(advancedConfig?.dynamicDpiPoints) && advancedConfig.dynamicDpiPoints.length === 5
    ? advancedConfig.dynamicDpiPoints
    : DYNAMIC_DPI_PRESETS.natural;
  const bhopEnabled = Boolean(advancedConfig?.bhopEnabled);
  const bhopMs = Math.max(100, Math.min(1000, Number(advancedConfig?.bhopConfirmMs ?? 100)));

  const updateAdv = (patch, opts) => {
    onChangeAdvancedConfig?.({ ...advancedConfig, ...patch }, opts);
  };

  const curveData = buildCurvePath(dynamicPoints, 420, 220, 34, 24);
  const virtualDotY = 148 - (offsetY / 100) * 52;

  return (
    <div
      data-testid="mouse-advanced-tab"
      className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] gap-3 pb-1"
    >
      {/* 左侧控制面板 */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex flex-col gap-4"
      >
        {/* 顶部 4 图标子页签 */}
        <div
          data-testid="mouse-advanced-subtabs"
          className="grid gap-1 p-1 rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]"
          style={{ gridTemplateColumns: `repeat(${availableTabs.length}, minmax(0, 1fr))` }}
        >
          {availableTabs.map((tab) => {
            const Icon = tab.icon;
            const isAct = tab.id === currentTabId;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mouse-adv-subtab-${tab.id}`}
                aria-label={tab.label}
                title={tab.label}
                onClick={() => setActiveSubTab(tab.id)}
                className={`af-press py-2 rounded-[var(--radius-in-control-4,8px)] flex items-center justify-center cursor-pointer transition-colors ${
                  isAct
                    ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            );
          })}
        </div>

        {/* 子页 1: 传感器虚拟偏移 */}
        {currentTabId === 'virtualOffset' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
                  传感器虚拟偏移
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  自定义传感器的虚拟位置，更契合个人握持习惯
                </p>
              </div>
              <Switch
                checked={virtualOffsetEnabled}
                disabled={isBusy}
                onChange={(v) => updateAdv({ virtualOffsetEnabled: v })}
              />
            </div>

            <div className={`space-y-3 ${virtualOffsetEnabled ? '' : 'opacity-45 pointer-events-none'}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">Y 轴偏移（上下方向）</span>
                <input
                  type="number"
                  min={-100}
                  max={100}
                  value={offsetY}
                  onChange={(e) => {
                    const n = Math.max(-100, Math.min(100, Math.round(Number(e.target.value) || 0)));
                    updateAdv({ virtualOffsetY: n }, { flush: true });
                  }}
                  className="w-16 px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-right font-mono text-xs text-[var(--text-primary)] outline-none"
                />
              </div>
              <Slider
                value={offsetY}
                min={-100}
                max={100}
                step={1}
                onChange={(v) => updateAdv({ virtualOffsetY: Number(v) }, { coalesce: true })}
                onChangeEnd={(v) => updateAdv({ virtualOffsetY: Number(v) }, { flush: true })}
              />
              <div className="flex items-center justify-between text-[10.5px] font-mono text-[var(--text-muted)]">
                <span>-100</span>
                <span>0</span>
                <span>100</span>
              </div>
              <button
                type="button"
                onClick={() => updateAdv({ virtualOffsetY: 0 }, { flush: true })}
                className="af-press w-full py-2 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>回到原点</span>
              </button>
            </div>
          </div>
        )}

        {/* 子页 2: 传感器旋转与方向校准 */}
        {currentTabId === 'sensorRotation' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
                  传感器旋转
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  调整方向角度，或通过水平挥动校准找到合适的方向
                </p>
              </div>
              <Switch
                checked={rotationEnabled}
                disabled={isBusy}
                onChange={(v) => updateAdv({ rotationEnabled: v })}
              />
            </div>

            <div className={`space-y-3 ${rotationEnabled ? '' : 'opacity-45 pointer-events-none'}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">旋转角度</span>
                <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  {rotationAngle > 0 ? `+${rotationAngle}°` : `${rotationAngle}°`}
                </span>
              </div>
              <Slider
                value={rotationAngle}
                min={-30}
                max={30}
                step={1}
                onChange={(v) => {
                  const val = Number(v);
                  updateAdv({ rotationAngle: val }, { coalesce: true });
                  onSetRotationAngle?.(val, { coalesce: true });
                }}
                onChangeEnd={(v) => {
                  const val = Number(v);
                  updateAdv({ rotationAngle: val }, { flush: true });
                  onSetRotationAngle?.(val, { flush: true });
                }}
              />
              <button
                type="button"
                onClick={() => {
                  updateAdv({ rotationAngle: 0 }, { flush: true });
                  onSetRotationAngle?.(0, { flush: true });
                }}
                className="af-press w-full py-2 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>回到 0 度</span>
              </button>

              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                <div className="text-xs font-semibold text-[var(--text-primary)]">方向校准</div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  按平时握持方式水平左右移动鼠标，通过校准锁定稳定倾角。
                </p>
                <button
                  type="button"
                  onClick={() => setCalibrating((prev) => !prev)}
                  className={`af-press w-full py-2 rounded-[var(--radius-in-control-4,8px)] border text-xs font-medium cursor-pointer transition-colors ${
                    calibrating
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {calibrating ? '停止校准并保存当前角度' : '开始方向校准'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 子页 3: 动态 DPI 曲线 */}
        {currentTabId === 'dynamicDpi' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
                  动态 DPI 曲线
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  根据鼠标移动速度动态调整输出灵敏度倍率
                </p>
              </div>
              <Switch
                checked={dynamicDpiEnabled}
                disabled={isBusy}
                onChange={(v) => updateAdv({ dynamicDpiEnabled: v })}
              />
            </div>

            <div className={`space-y-3 ${dynamicDpiEnabled ? '' : 'opacity-45 pointer-events-none'}`}>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
                {[
                  { id: 'classic', label: '经典' },
                  { id: 'natural', label: '自然' },
                  { id: 'jump', label: '跳跃' },
                  { id: 'custom', label: '自定义' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      if (preset.id === 'custom') {
                        updateAdv({ dynamicDpiPreset: 'custom' });
                      } else {
                        updateAdv({
                          dynamicDpiPreset: preset.id,
                          dynamicDpiPoints: DYNAMIC_DPI_PRESETS[preset.id],
                        });
                      }
                    }}
                    className={`af-press py-1.5 rounded-[var(--radius-in-control-4,8px)] text-xs font-medium cursor-pointer transition-colors ${
                      dynamicPreset === preset.id
                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                {dynamicPoints.map((pt, idx) => (
                  <div key={idx} className="grid grid-cols-[40px_1fr_1fr] gap-2 items-center text-xs">
                    <span className="text-[var(--text-muted)]">点 {idx + 1}</span>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      disabled={idx === 0}
                      value={pt.x}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(40, Math.round(Number(e.target.value) || 0)));
                        const nextPts = dynamicPoints.map((p, i) => (i === idx ? { ...p, x: val } : p));
                        updateAdv({ dynamicDpiPreset: 'custom', dynamicDpiPoints: nextPts });
                      }}
                      className="px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-right text-[var(--text-primary)] outline-none disabled:opacity-50"
                    />
                    <input
                      type="number"
                      min={0.8}
                      max={1.25}
                      step={0.01}
                      value={pt.y.toFixed(2)}
                      onChange={(e) => {
                        const val = Math.max(0.8, Math.min(1.25, Number(e.target.value) || 1));
                        const nextPts = dynamicPoints.map((p, i) => (i === idx ? { ...p, y: val } : p));
                        updateAdv({ dynamicDpiPreset: 'custom', dynamicDpiPoints: nextPts });
                      }}
                      className="px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-right text-[var(--text-primary)] outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 子页 4: BHOP 滚轮防误触 */}
        {currentTabId === 'bhopGuard' && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
                  BHOP 滚轮防误触
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  开启后首次滚动会被忽略，在确认时间内再次滚动才响应
                </p>
              </div>
              <Switch
                checked={bhopEnabled}
                disabled={isBusy}
                onChange={(v) => updateAdv({ bhopEnabled: v })}
              />
            </div>

            <div className={`space-y-3 ${bhopEnabled ? '' : 'opacity-45 pointer-events-none'}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">滚动确认时间</span>
                <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  {bhopMs} ms
                </span>
              </div>
              <Slider
                value={bhopMs}
                min={100}
                max={1000}
                step={10}
                onChange={(v) => updateAdv({ bhopConfirmMs: Number(v) }, { coalesce: true })}
                onChangeEnd={(v) => updateAdv({ bhopConfirmMs: Number(v) }, { flush: true })}
              />
              <div className="flex items-center justify-between text-[10.5px] font-mono text-[var(--text-muted)]">
                <span>100ms</span>
                <span>1000ms</span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 右侧实时可视化演示画布 */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-5 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex flex-col items-center justify-center min-h-[300px]"
      >
        {currentTabId === 'virtualOffset' && (
          <div className="flex flex-col items-center gap-3">
            <svg viewBox="0 0 220 290" className="w-52 h-auto">
              <rect x="44" y="24" width="132" height="236" rx="64" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="8" />
              <line x1="110" y1="24" x2="110" y2="260" stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="4 4" />
              <rect x="99" y="54" width="22" height="48" rx="11" fill="var(--surface-card)" stroke="var(--border-hairline)" strokeWidth="1.5" />
              <circle cx="110" cy="148" r="10" fill="none" stroke="var(--text-primary)" strokeWidth="1.8" strokeDasharray="3 2" />
              <circle cx="110" cy={virtualDotY.toFixed(1)} r="5.5" fill="var(--accent-color, #2563EB)" />
              <text x="130" y={(virtualDotY + 4).toFixed(1)} fontSize="11" fontFamily="monospace" fill="var(--text-secondary)">
                0, {offsetY}
              </text>
            </svg>
            <div className="flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[var(--text-primary)]" />
                <span>原始感应点</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-color)]" />
                <span>虚拟感应点</span>
              </span>
            </div>
          </div>
        )}

        {currentTabId === 'sensorRotation' && (
          <div className="flex flex-col items-center gap-2">
            <svg viewBox="0 0 240 290" className="w-56 h-auto">
              <path d="M 62 56 A 78 78 0 0 1 178 56" fill="none" stroke="var(--border-hairline)" strokeWidth="6" strokeLinecap="round" />
              <text x="48" y="64" fontSize="10" fontFamily="monospace" fill="var(--text-muted)">-30°</text>
              <text x="112" y="22" fontSize="10" fontFamily="monospace" fill="var(--text-primary)">0°</text>
              <text x="180" y="64" fontSize="10" fontFamily="monospace" fill="var(--text-muted)">+30°</text>
              <g transform={`rotate(${rotationAngle} 120 170)`} style={{ transition: 'transform 160ms ease-out' }}>
                <rect x="64" y="76" width="112" height="190" rx="54" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="7" />
                <line x1="120" y1="76" x2="120" y2="266" stroke="var(--accent-color, #2563EB)" strokeWidth="1.5" strokeDasharray="4 4" />
                <rect x="110" y="102" width="20" height="42" rx="10" fill="var(--surface-card)" />
              </g>
            </svg>
            <div className="text-xs font-mono tabular-nums font-semibold text-[var(--text-primary)]">
              {rotationAngle > 0 ? `+${rotationAngle}°` : `${rotationAngle}°`} 当前调整角度
            </div>
          </div>
        )}

        {currentTabId === 'dynamicDpi' && (
          <div className="w-full max-w-[460px] space-y-2">
            <div className="text-xs font-medium text-[var(--text-secondary)]">灵敏度倍率曲线</div>
            <svg viewBox="0 0 420 220" className="w-full h-auto">
              <defs>
                <linearGradient id="adv-dpi-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--text-primary)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--text-primary)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.8, 0.9, 1.0, 1.1, 1.2].map((val) => {
                const y = 220 - 24 - ((val - 0.8) / 0.45) * (220 - 48);
                return (
                  <g key={val}>
                    <line x1="34" y1={y} x2="386" y2={y} stroke="var(--border-hairline)" strokeWidth="1" strokeDasharray="3 3" />
                    <text x="6" y={y + 3} fontSize="10" fontFamily="monospace" fill="var(--text-muted)">
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}
              {curveData.area && <path d={curveData.area} fill="url(#adv-dpi-grad)" />}
              {curveData.line && <path d={curveData.line} fill="none" stroke="var(--text-primary)" strokeWidth="2.4" strokeLinecap="round" />}
              {curveData.coords.map((pt, i) => (
                <circle key={i} cx={pt.cx} cy={pt.cy} r="4.5" fill="var(--text-primary)" stroke="var(--surface-card)" strokeWidth="1.5" />
              ))}
            </svg>
            <div className="text-center text-[11px] text-[var(--text-muted)]">鼠标移动速度（计数/毫秒）</div>
          </div>
        )}

        {currentTabId === 'bhopGuard' && (
          <div className="flex flex-col items-center gap-3">
            <svg viewBox="0 0 220 290" className="w-52 h-auto">
              <rect x="44" y="24" width="132" height="236" rx="64" fill="var(--surface-elevated)" stroke="var(--border-hairline)" strokeWidth="8" />
              <path d="M 48 118 L 172 118" stroke="var(--border-hairline)" strokeWidth="3" />
              <rect
                x="96"
                y="54"
                width="28"
                height="52"
                rx="14"
                fill={bhopEnabled ? 'var(--accent-color, #2563EB)' : 'var(--text-muted)'}
                fillOpacity={bhopEnabled ? 0.25 : 0.2}
                stroke={bhopEnabled ? 'var(--accent-color, #2563EB)' : 'var(--text-secondary)'}
                strokeWidth="2.5"
              />
              <circle cx="110" cy="80" r="4" fill={bhopEnabled ? 'var(--accent-color, #2563EB)' : 'var(--text-muted)'} />
            </svg>
            <div className="text-xs text-[var(--text-secondary)]">
              {bhopEnabled ? `防误触保护已开启 · 确认窗口 ${bhopMs}ms` : '防误触保护未开启'}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
