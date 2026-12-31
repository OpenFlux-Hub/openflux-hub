import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '../ui/LocalHostBridge.jsx';
import { useMouseMoldPreference, resolveMouseVisual } from '../constants/mouseMolds.js';
import MouseMoldSvg from './MouseMoldSvg.jsx';
import MiniDockSvg from './MiniDockSvg.jsx';
import MouseVisualCanvas from './MouseVisualCanvas.jsx';
import MouseDpiTab, { MCHOSE_MOUSE_DPI_COLORS } from './MouseDpiTab.jsx';
import MouseButtonsTab from './MouseButtonsTab.jsx';
import MouseSensorTab from './MouseSensorTab.jsx';
import MouseDockLightingTab from './MouseDockLightingTab.jsx';
import MouseSettingsTab from './MouseSettingsTab.jsx';
import MouseProfileManagerTab from './MouseProfileManagerTab.jsx';
import MouseAdvancedTab from './MouseAdvancedTab.jsx';

export const DEFAULT_DPI_CONFIG = {
  enabledCount: 6,
  activeIndex: 2,
  xyIndependent: false,
  stages: [
    { x: 400, y: 400, color: MCHOSE_MOUSE_DPI_COLORS[0] },
    { x: 800, y: 800, color: MCHOSE_MOUSE_DPI_COLORS[1] },
    { x: 1600, y: 1600, color: MCHOSE_MOUSE_DPI_COLORS[2] },
    { x: 3200, y: 3200, color: MCHOSE_MOUSE_DPI_COLORS[3] },
    { x: 6400, y: 6400, color: MCHOSE_MOUSE_DPI_COLORS[4] },
    { x: 12800, y: 12800, color: MCHOSE_MOUSE_DPI_COLORS[5] },
  ],
};

export const DEFAULT_SENSOR_CONFIG = {
  pollingRate: 8000,
  lodMm: 1.0,
  leftDebounceMs: 2,
  rightDebounceMs: 2,
  sensorMode: 1,
  motionSync: true,
  angleSnapping: false,
  rippleControl: false,
  glassMode: false,
  rotationAngle: 0,
};

/**
 * 左侧旗舰鼠标视觉展台（DPI/传感器/设置态为纯净立体展台，按键页无缝展开 6 键交互牵引线）
 */
export function MouseInteractiveStage({
  deviceName,
  modelId = null,
  productId = null,
  capabilities,
  dpiConfig,
  sensorConfig,
  buttonMappings,
  selectedButtonIndex,
  activeTab,
  companionDock = null,
  dockLighting = null,
  isSyncing = false,
  isLiveHardware = false,
  onSelectButton,
  onOpenDockTab,
  onSyncFromHardware,
}) {
  const { t } = useI18n();
  const { moldId: selectedMoldId, molds: mouseMolds, setMoldId: setSelectedMoldId } =
    useMouseMoldPreference({ modelId, productName: deviceName, productId });
  const visual = resolveMouseVisual({
    modelId,
    productId,
    productName: deviceName,
    selectedMoldId,
  });

  const stages = dpiConfig?.stages || DEFAULT_DPI_CONFIG.stages;
  const activeStageIndex = Math.max(0, Math.min(stages.length - 1, Number(dpiConfig?.activeIndex ?? 0)));
  const activeStage = stages[activeStageIndex] || stages[0];
  const activeDpiValue = activeStage?.x ?? 1600;
  const activeDpiColor =
    activeStage?.color ||
    MCHOSE_MOUSE_DPI_COLORS[activeStageIndex % MCHOSE_MOUSE_DPI_COLORS.length];
  const pollingRate = sensorConfig?.pollingRate ?? 1000;
  const lodMm = Number(sensorConfig?.lodMm ?? 1.0);
  const isButtonsMode = activeTab === 'buttons';
  const dockColor = dockLighting?.colorHex || 'var(--accent-color, #2563EB)';
  const dockLightOn = dockLighting?.enabled !== false;

  return (
    <div
      data-testid="mouse-driver-stage"
      data-stage-mode={isButtonsMode ? 'buttons' : 'showcase'}
      className="flex flex-col h-full min-h-0 justify-between gap-3"
    >
      {/* 展台顶栏：设备名称 + 模具双切胶囊（去除与侧边栏底部重复的回读按钮，彻底缓解横向挤压） */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            {isButtonsMode
              ? t('mouse.tabButtons', '按键映射')
              : t('mouse.stageShowcaseHint', '实时硬件形态')}
          </div>
          <div className="text-[13.5px] font-semibold font-title text-[var(--text-primary)] truncate">
            {deviceName}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            data-testid="mouse-mold-quick-switcher"
            className="inline-flex items-center p-[2px] rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] gap-0.5"
          >
            {mouseMolds.map((m) => {
              const isAct = selectedMoldId === m.id;
              const compactLabel = m.id === 'viper' ? '锋锐' : '圆润';
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`mouse-quick-mold-${m.id}`}
                  title={t(m.nameKey, m.defaultName)}
                  onClick={() => setSelectedMoldId(m.id)}
                  className={`px-2 py-0.5 text-[10.5px] font-medium rounded-full transition-colors cursor-pointer ${
                    isAct
                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {compactLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 中央主体舞台：按键页显示 6 键折线交互，其余页居中放大展示纯净雕塑感鼠标 */}
      <div className="relative flex-1 min-h-[260px] flex items-center justify-center overflow-hidden rounded-[var(--radius-in-panel-12,12px)] bg-[var(--surface-elevated)]/45 border border-[var(--border-hairline)] px-2 py-3">
        {isButtonsMode ? (
          <MouseVisualCanvas
            buttonCount={capabilities?.mouse?.buttonCount ?? 6}
            selectedButtonIndex={selectedButtonIndex}
            onSelectButton={onSelectButton}
            buttonMappings={buttonMappings}
            activeDpiValue={activeDpiValue}
            activeDpiColor={activeDpiColor}
            visualMode="lineart"
            moldId={visual.moldId}
            modelId={modelId}
            productId={productId}
            deviceName={deviceName}
          />
        ) : (
          <div
            data-testid="mouse-visual-canvas"
            data-mold={visual.moldId}
            data-visual-mode="showcase"
            className="relative w-full h-full flex items-center justify-center select-none"
          >
            <MouseMoldSvg
              moldId={visual.moldId}
              mode="showcase"
              interactive={true}
              onSelectButton={(btnIdx) => onSelectButton?.(btnIdx)}
              ariaLabel={`${deviceName} (${activeDpiValue} DPI)`}
              data-mouse-hero-target="true"
              className="relative h-full w-auto max-h-[328px] max-w-[214px] drop-shadow-[0_14px_26px_rgba(15,23,42,0.18)]"
            />
          </div>
        )}
      </div>

      {/* 底部实时遥测摘要 + 伴随磁吸底座入口（无底座版本不渲染假底座） */}
      <div className="shrink-0 space-y-2">
        <div className="grid grid-cols-3 gap-2">
          <div className="px-2.5 py-2 rounded-[var(--radius-in-card-10,10px)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] text-[var(--text-muted)]">DPI {activeStageIndex + 1}</div>
            <div className="mt-0.5 flex items-center gap-1.5 font-mono tabular-nums text-[12.5px] font-semibold text-[var(--text-primary)]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeDpiColor }}
              />
              <span className="truncate">{activeDpiValue}</span>
            </div>
          </div>

          <div className="px-2.5 py-2 rounded-[var(--radius-in-card-10,10px)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] text-[var(--text-muted)]">回报率</div>
            <div className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[var(--text-primary)]">
              {pollingRate >= 1000 ? `${pollingRate / 1000}KHz` : `${pollingRate}Hz`}
            </div>
          </div>

          <div className="px-2.5 py-2 rounded-[var(--radius-in-card-10,10px)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] text-[var(--text-muted)]">静默高度</div>
            <div className="mt-0.5 font-mono tabular-nums text-[12.5px] font-semibold text-[var(--text-primary)]">
              {lodMm.toFixed(1)}mm
            </div>
          </div>
        </div>

        {companionDock && !isButtonsMode && (
          <button
            type="button"
            data-testid="mouse-stage-dock-entry"
            onClick={() => onOpenDockTab?.()}
            className="af-press w-full px-3 py-2 rounded-[var(--radius-in-card-10,10px)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer overflow-hidden"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-11 h-8 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 overflow-hidden px-0.5">
                <MiniDockSvg
                  variant="compact"
                  highlightAccent={dockLightOn}
                  accentColor={dockColor}
                  className="w-10 h-6"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      dockLightOn ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/45'
                    }`}
                  />
                  <span className="truncate">{companionDock.displayName || 'MCHOSE MagDock'}</span>
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {dockLightOn ? '氛围灯效已就绪 · 点击配置' : '灯效已关闭 · 点击配置'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * 迈从旗舰鼠标工作区核心内容路由面板（.af-page-spring-rise 平滑切页）
 * 纯 SDK v1 自包含受控组件，直接通过 props 接收状态与回调（零宿主内部上下文耦合）。
 */
export default function MouseDriverWorkspace({
  activeTab = 'buttons',
  deviceName = '',
  modelId = null,
  productId = null,
  capabilities,
  deviceInfo,
  batteryStatus,
  dpiConfig,
  sensorConfig,
  buttonMappings,
  selectedButtonIndex = 0,
  powerConfig,
  advancedConfig = {},
  profileNames = {},
  activeProfile = 0,
  profileCount = 4,
  companionDock = null,
  dockProtocol = null,
  dockLighting = null,
  isMock = false,
  isBusy = false,
  onSelectButton,
  onChangeDpiConfig,
  onSelectActiveDpiStage,
  onResetDpi,
  onSetButtonMapping,
  onResetButtons,
  onSetPollingRate,
  onSetLod,
  onSetDebounce,
  onSetSensorMode,
  onSetSensorFeature,
  onSetRotationAngle,
  onSetPowerConfig,
  onChangeAdvancedConfig,
  onSwitchProfile,
  onRenameProfile,
  onApplyProfileSnapshot,
  onOpenDockTab,
  onFactoryReset,
  onDockLightingChange,
}) {
  const activeStage = dpiConfig?.stages?.[dpiConfig?.activeIndex ?? 0] || { x: 1600 };

  return (
    <div
      key={activeTab}
      data-testid={`mouse-panel-${activeTab}`}
      className="af-page-spring-rise w-full h-full min-h-0"
    >
      {activeTab === 'buttons' && (
        <div className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_336px] gap-3 pb-1">
          <section
            data-glass="panel"
            className="af-lg-panel af-squircle rounded-[var(--radius-panel)] border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] min-h-[380px] flex flex-col overflow-hidden"
          >
            <MouseVisualCanvas
              buttonCount={capabilities?.mouse?.buttonCount ?? 6}
              selectedButtonIndex={selectedButtonIndex}
              onSelectButton={onSelectButton}
              buttonMappings={buttonMappings}
              activeDpiValue={activeStage?.x ?? 1600}
              visualMode="showcase"
              modelId={modelId}
              productId={productId}
              deviceName={deviceName || deviceInfo?.name || 'MCHOSE Mouse'}
              isBusy={isBusy}
              onResetMappings={onResetButtons}
            />
          </section>

          <MouseButtonsTab
            buttonCount={capabilities?.mouse?.buttonCount ?? 6}
            selectedButtonIndex={selectedButtonIndex}
            buttonMappings={buttonMappings}
            isBusy={isBusy}
            onSetButtonMapping={onSetButtonMapping}
          />
        </div>
      )}

      {activeTab === 'dpi' && (
        <MouseDpiTab
          dpiConfig={dpiConfig}
          capabilities={capabilities}
          isBusy={isBusy}
          onChangeDpiConfig={onChangeDpiConfig}
          onSelectActiveStage={onSelectActiveDpiStage}
          onResetDpi={onResetDpi}
        />
      )}

      {activeTab === 'sensor' && (
        <MouseSensorTab
          sensorConfig={sensorConfig}
          powerConfig={powerConfig}
          batteryStatus={batteryStatus}
          capabilities={capabilities}
          isBusy={isBusy}
          onSetPollingRate={onSetPollingRate}
          onSetLod={onSetLod}
          onSetDebounce={onSetDebounce}
          onSetSensorMode={onSetSensorMode}
          onSetSensorFeature={onSetSensorFeature}
          onSetRotationAngle={onSetRotationAngle}
          onSetPowerConfig={onSetPowerConfig}
        />
      )}

      {activeTab === 'advanced' && (
        <MouseAdvancedTab
          capabilities={capabilities}
          advancedConfig={advancedConfig}
          isBusy={isBusy}
          onChangeAdvancedConfig={onChangeAdvancedConfig}
          onSetRotationAngle={onSetRotationAngle}
        />
      )}

      {activeTab === 'dock' && companionDock && (
        <MouseDockLightingTab
          companionDock={companionDock}
          dockProtocol={dockProtocol}
          isMock={isMock}
          initialLighting={dockLighting}
          onLightingChange={onDockLightingChange}
        />
      )}

      {activeTab === 'profiles' && (
        <MouseProfileManagerTab
          modelId={deviceInfo?.model || deviceInfo?.name}
          deviceName={deviceInfo?.name || 'MCHOSE Mouse'}
          profileNames={profileNames}
          activeProfile={activeProfile}
          profileCount={profileCount}
          dpiConfig={dpiConfig}
          sensorConfig={sensorConfig}
          buttonMappings={buttonMappings}
          powerConfig={powerConfig}
          isBusy={isBusy}
          onSwitchProfile={onSwitchProfile}
          onRenameProfile={onRenameProfile}
          onApplySnapshot={onApplyProfileSnapshot}
        />
      )}

      {activeTab === 'settings' && (
        <MouseSettingsTab
          deviceInfo={deviceInfo}
          capabilities={capabilities}
          batteryStatus={batteryStatus}
          dpiConfig={dpiConfig}
          sensorConfig={sensorConfig}
          companionDock={companionDock}
          isMock={isMock}
          isBusy={isBusy}
          onOpenDockTab={onOpenDockTab}
          onFactoryReset={onFactoryReset}
        />
      )}
    </div>
  );
}
