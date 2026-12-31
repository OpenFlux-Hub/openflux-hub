import React from 'react';
import {
  Zap,
  Crosshair,
  Sliders,
  Compass,
  ShieldCheck,
  Moon,
  BatteryCharging,
  BatteryMedium,
  Activity,
} from 'lucide-react';
import { Slider, Switch, Badge } from '../../../ui-kit/index.js';
import { useI18n } from '../ui/LocalHostBridge.jsx';
import MouseRotationDial from './MouseRotationDial.jsx';
import MouseLodVisual from './MouseLodVisual.jsx';

const DEFAULT_MOUSE_RATES = [125, 500, 1000, 2000, 4000, 8000];
const DEFAULT_LOD_OPTIONS = [0.7, 1.0, 2.0];

/**
 * 2×2 Bento 性能与校准工作台（对齐 M HUB 性能设置页，兼顾 ATK 无极 LOD 与能力门控开关）
 * - 左上：性能与响应（模式选择 3 列卡片 + 回报率单行胶囊条 + 按键消抖滑块）
 * - 右上：追踪与校准（实时旋转量角器刻度盘 + 能力驱动双模 LOD 抬升演示 + 玻璃模式）
 * - 左下：电源与系统（休眠设置滑块 + 永不休眠 + 真实无线电量徽标）
 * - 右下：轨迹优化（移动同步 / 波纹控制 / 直线修正 / 能力门控超远距离模式）
 */
export default function MouseSensorTab({
  sensorConfig,
  powerConfig = null,
  batteryStatus = null,
  capabilities,
  isBusy = false,
  onSetPollingRate,
  onSetLod,
  onSetDebounce,
  onSetSensorMode,
  onSetSensorFeature,
  onSetRotationAngle,
  onSetPowerConfig,
}) {
  const { t } = useI18n();

  const mouseCap = capabilities?.mouse || {};
  const supportedRates =
    Array.isArray(capabilities?.supportedPollingRates) &&
    capabilities.supportedPollingRates.length > 0
      ? capabilities.supportedPollingRates
      : DEFAULT_MOUSE_RATES;
  const lodMode = mouseCap.lodMode === 'stepless' ? 'stepless' : 'discrete';
  const lodRangeMm =
    Array.isArray(mouseCap.lodRangeMm) && mouseCap.lodRangeMm.length === 2
      ? mouseCap.lodRangeMm
      : null;
  const lodOptions =
    Array.isArray(mouseCap.lodOptionsMm) && mouseCap.lodOptionsMm.length > 0
      ? mouseCap.lodOptionsMm
      : DEFAULT_LOD_OPTIONS;
  const debounceRange = Array.isArray(mouseCap.debounceRangeMs) ? mouseCap.debounceRangeMs : [1, 20];
  const supportsSeparateLRDebounce = mouseCap.separateLRDebounce !== false;
  const rotationRange =
    Array.isArray(mouseCap.sensorRotationRangeDeg) && mouseCap.sensorRotationRangeDeg.length === 2
      ? mouseCap.sensorRotationRangeDeg
      : mouseCap.sensorRotationRangeDeg === null
        ? null
        : [-30, 30];
  const sensorFeatures = mouseCap.sensorFeatures || {
    motionSync: true,
    angleSnapping: true,
    rippleControl: true,
    competitiveMode: true,
    glassMode: true,
  };

  const currentRate = Number(sensorConfig?.pollingRate ?? 1000);
  const currentLod = Number(sensorConfig?.lodMm ?? lodOptions[0] ?? 1.0);
  const leftDebounce = Number(sensorConfig?.leftDebounceMs ?? sensorConfig?.debounceMs ?? 2);
  const rightDebounce = Number(
    sensorConfig?.rightDebounceMs ?? sensorConfig?.debounceMs ?? leftDebounce
  );
  const unifiedDebounce = Number(sensorConfig?.debounceMs ?? leftDebounce);
  const sensorMode = Number(sensorConfig?.sensorMode ?? 1);
  const rotationAngle = Number(sensorConfig?.rotationAngle ?? 0);

  const sleepMinutes = Number(powerConfig?.sleepMinutes ?? 5);
  const neverSleep = Boolean(powerConfig?.neverSleep ?? sleepMinutes === 0);
  const showBatteryBadge = Boolean(
    capabilities?.hasBattery === true &&
      capabilities?.isWired === false &&
      typeof batteryStatus?.batteryPercent === 'number'
  );

  const sensorModeItems = [
    {
      id: 0,
      title: t('mouse.sensorModePerf', '性能模式'),
      desc: '微秒级响应，兼顾日常与游戏',
    },
    {
      id: 1,
      title: t('mouse.sensorModeEsports', '电竞模式'),
      desc: '提升响应速度，电竞场景更顺手',
    },
    {
      id: 2,
      title: t('mouse.sensorModeUltra', '超竞模式'),
      desc: '>20K 扫描帧率，全程释放极限性能',
    },
  ];

  return (
    <div data-testid="mouse-sensor-tab" className="grid grid-cols-1 xl:grid-cols-2 gap-3 pb-2">
      {/* 左上卡片：性能与响应 */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-4"
      >
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
          <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
            性能与响应
          </h3>
        </div>

        {/* 模式选择：3 列描述卡片 */}
        {sensorFeatures.competitiveMode !== false && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              <span>模式选择</span>
            </div>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-[var(--radius-in-panel-12,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
              {sensorModeItems.map((item) => {
                const isAct = sensorMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSetSensorMode?.(item.id)}
                    className={`af-press p-2.5 rounded-[var(--radius-in-control-4,10px)] text-left transition-[background-color,color,box-shadow] cursor-pointer flex flex-col gap-1 ${
                      isAct
                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)] shadow-md'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)]/60'
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight">{item.title}</span>
                    <span
                      className={`text-[10px] leading-snug ${
                        isAct ? 'opacity-80' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 回报率设置 (Hz)：单行分段胶囊条 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              {t('mouse.pollingRateTitle', '回报率设置 (Hz)')}
            </span>
            <Badge variant="accent" size="sm" className="font-mono tabular-nums">
              {currentRate >= 1000 ? `${currentRate / 1000}KHz` : `${currentRate}Hz`}
            </Badge>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
            {supportedRates.map((rate) => {
              const isAct = currentRate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSetPollingRate?.(rate)}
                  className={`af-press flex-1 py-1.5 px-1 text-[11.5px] font-mono tabular-nums rounded-full transition-colors cursor-pointer ${
                    isAct
                      ? 'bg-[var(--surface-card)] text-[var(--text-primary)] font-semibold shadow-sm border border-[var(--border-hairline)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {rate}
                </button>
              );
            })}
          </div>
        </div>

        {/* 按键消抖时间 (毫秒) */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>按键消抖时间 (毫秒)</span>
            </span>
            <span className="text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
              {debounceRange[0]}-{debounceRange[1]}ms
            </span>
          </div>
          <p className="text-[10.5px] text-[var(--text-muted)] leading-relaxed">
            数值越低响应越快，越高越稳定（过低可能引发微动双击）。
          </p>

          {supportsSeparateLRDebounce ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 text-xs">
                <span className="w-8 text-[var(--text-secondary)] shrink-0">左键</span>
                <div className="flex-1 min-w-0">
                  <Slider
                    value={leftDebounce}
                    min={debounceRange[0]}
                    max={debounceRange[1]}
                    step={1}
                    onChange={(val) =>
                      onSetDebounce?.({ left: Number(val), right: rightDebounce }, { coalesce: true })
                    }
                    onChangeEnd={(val) =>
                      onSetDebounce?.({ left: Number(val), right: rightDebounce }, { flush: true })
                    }
                  />
                </div>
                <span className="w-7 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)] shrink-0">
                  {leftDebounce}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="w-8 text-[var(--text-secondary)] shrink-0">右键</span>
                <div className="flex-1 min-w-0">
                  <Slider
                    value={rightDebounce}
                    min={debounceRange[0]}
                    max={debounceRange[1]}
                    step={1}
                    onChange={(val) =>
                      onSetDebounce?.({ left: leftDebounce, right: Number(val) }, { coalesce: true })
                    }
                    onChangeEnd={(val) =>
                      onSetDebounce?.({ left: leftDebounce, right: Number(val) }, { flush: true })
                    }
                  />
                </div>
                <span className="w-7 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)] shrink-0">
                  {rightDebounce}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-xs">
              <span className="w-10 text-[var(--text-secondary)] shrink-0">防抖</span>
              <div className="flex-1 min-w-0">
                <Slider
                  value={unifiedDebounce}
                  min={debounceRange[0]}
                  max={debounceRange[1]}
                  step={1}
                  onChange={(val) => {
                    const ms = Number(val);
                    onSetDebounce?.({ left: ms, right: ms }, { coalesce: true });
                  }}
                  onChangeEnd={(val) => {
                    const ms = Number(val);
                    onSetDebounce?.({ left: ms, right: ms }, { flush: true });
                  }}
                />
              </div>
              <span className="w-7 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)] shrink-0">
                {unifiedDebounce}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 右上卡片：追踪与校准（实时旋转量角器 + 双模 LOD 演示 + 玻璃模式） */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-4"
      >
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
          <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
            追踪与校准
          </h3>
        </div>

        {/* 旋转量角器实时演示 */}
        {rotationRange !== null && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              传感器旋转校准
            </div>
            <p className="text-[10.5px] text-[var(--text-muted)]">
              通过调整传感器角度匹配握持习惯，实现更精准的水平移动控制
            </p>
            <MouseRotationDial
              value={rotationAngle}
              min={rotationRange[0]}
              max={rotationRange[1]}
              onChange={(angle, opts) => onSetRotationAngle?.(angle, opts)}
              onChangeEnd={(angle, opts) => onSetRotationAngle?.(angle, opts)}
            />
          </div>
        )}

        {/* LOD 静默高度（能力驱动：离散档位 / 无极调节 + 侧视抬升演示图） */}
        <div className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" />
                <span>LOD 静默高度 (mm)</span>
              </div>
              <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                鼠标离开桌面后停止追踪响应的距离
              </p>
            </div>
          </div>
          <MouseLodVisual
            value={currentLod}
            lodMode={lodMode}
            lodOptions={lodOptions}
            lodRangeMm={lodRangeMm}
            onChange={(mm) => onSetLod?.(mm)}
            onChangeEnd={(mm) => onSetLod?.(mm)}
          />
        </div>

        {/* 玻璃模式开关 */}
        {sensorFeatures.glassMode === true && (
          <div className="pt-3 border-t border-[var(--border-hairline)]">
            <Switch
              checked={Boolean(sensorConfig?.glassMode)}
              disabled={isBusy}
              onChange={(val) => onSetSensorFeature?.('glassMode', val)}
              label={t('mouse.glassMode', '玻璃模式')}
              description="在玻璃等透明表面使用时建议开启，以改善追踪表现"
            />
          </div>
        )}
      </section>

      {/* 左下卡片：电源与系统（休眠设置 + 真实无线电量徽标） */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
            <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
              电源与系统
            </h3>
          </div>
          {showBatteryBadge && (
            <Badge
              variant={batteryStatus?.isCharging ? 'success' : 'accent'}
              size="sm"
              className="font-mono tabular-nums"
            >
              <span className="inline-flex items-center gap-1">
                {batteryStatus?.isCharging ? (
                  <BatteryCharging className="w-3.5 h-3.5" />
                ) : (
                  <BatteryMedium className="w-3.5 h-3.5" />
                )}
                <span>{Math.round(batteryStatus.batteryPercent)}%</span>
              </span>
            </Badge>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-medium text-[var(--text-secondary)]">休眠设置 (分钟)</div>
          <p className="text-[10.5px] text-[var(--text-muted)]">
            在 2.4G 和蓝牙模式下，设备空闲指定时间后自动进入低功耗休眠状态
          </p>

          <div className="flex items-center gap-3 pt-1">
            <div className={`flex-1 min-w-0 ${neverSleep ? 'opacity-40 pointer-events-none' : ''}`}>
              <Slider
                value={Math.max(1, sleepMinutes || 5)}
                min={1}
                max={60}
                step={1}
                disabled={neverSleep}
                onChange={(val) =>
                  onSetPowerConfig?.({ neverSleep: false, sleepMinutes: Number(val) }, { coalesce: true })
                }
                onChangeEnd={(val) =>
                  onSetPowerConfig?.({ neverSleep: false, sleepMinutes: Number(val) }, { flush: true })
                }
              />
            </div>
            <span className="w-8 text-center font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] shrink-0">
              {neverSleep ? '--' : Math.max(1, sleepMinutes)}
            </span>
            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                onSetPowerConfig?.({
                  neverSleep: !neverSleep,
                  sleepMinutes: !neverSleep ? 0 : Math.max(1, sleepMinutes || 5),
                })
              }
              className="af-press inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                  neverSleep
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--surface-card)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]'
                }`}
              >
                {neverSleep && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
              </span>
              <span>永不休眠</span>
            </button>
          </div>
        </div>
      </section>

      {/* 右下卡片：轨迹优化（清晰开关列表） */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3"
      >
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
          <h3 className="text-[14px] font-semibold font-title text-[var(--text-primary)]">
            轨迹优化
          </h3>
        </div>

        <div className="space-y-3">
          {sensorFeatures.motionSync !== false && (
            <Switch
              checked={Boolean(sensorConfig?.motionSync)}
              disabled={isBusy}
              onChange={(val) => onSetSensorFeature?.('motionSync', val)}
              label="移动同步 (MotionSync)"
              description="提升传感器刷新周期的准确性与轨迹离散度"
            />
          )}
          {sensorFeatures.rippleControl !== false && (
            <Switch
              checked={Boolean(sensorConfig?.rippleControl)}
              disabled={isBusy}
              onChange={(val) => onSetSensorFeature?.('rippleControl', val)}
              label={t('mouse.rippleControl', '波纹控制')}
              description="在高速移动情况下进行算法修正以消除波浪形抖动"
            />
          )}
          {sensorFeatures.angleSnapping !== false && (
            <Switch
              checked={Boolean(sensorConfig?.angleSnapping)}
              disabled={isBusy}
              onChange={(val) => onSetSensorFeature?.('angleSnapping', val)}
              label={t('mouse.angleSnapping', '直线修正')}
              description="修正直线移动时的轻微偏移抖动，适用于精确绘制"
            />
          )}
          {sensorFeatures.longRangeMode === true && (
            <Switch
              checked={Boolean(sensorConfig?.longRangeMode)}
              disabled={isBusy}
              onChange={(val) => onSetSensorFeature?.('longRangeMode', val)}
              label="超远距离模式"
              description="提升鼠标在远距离情况下的无线稳定性，会略微增加功耗"
            />
          )}
        </div>
      </section>
    </div>
  );
}
