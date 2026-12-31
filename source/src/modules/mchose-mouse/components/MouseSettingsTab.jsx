import React, { useState } from 'react';
import {
  Cpu,
  RotateCcw,
  Radio,
  Cable,
  AlertTriangle,
  Mouse,
  Check,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { Button, Badge, Modal } from '../../../ui-kit/index.js';
import { useI18n, useToast } from '../ui/LocalHostBridge.jsx';
import { useMouseMoldPreference } from '../constants/mouseMolds.js';
import MouseMoldSvg from './MouseMoldSvg.jsx';

/**
 * 鼠标“其他设置”页（对齐 M HUB：左侧纯净大鼠标展台 + 右侧固件/底座固件/模具切换/恢复出厂卡片栈）
 */
export default function MouseSettingsTab({
  deviceInfo,
  capabilities,
  batteryStatus,
  dpiConfig = null,
  sensorConfig = null,
  companionDock = null,
  isMock = false,
  isBusy = false,
  onOpenDockTab = null,
  onFactoryReset,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const { moldId: selectedMoldId, molds: mouseMolds, setMoldId: setSelectedMoldId } =
    useMouseMoldPreference({
      modelId: deviceInfo?.model || null,
      productName: deviceInfo?.name || '',
    });
  const [showResetModal, setShowResetModal] = useState(false);

  const connMode = batteryStatus?.connectionMode || (capabilities?.isWired ? 'wired' : '2.4g');
  const activeStage = dpiConfig?.stages?.[dpiConfig?.activeIndex ?? 0] || { x: 1600 };
  const pollingRate = Number(sensorConfig?.pollingRate ?? 1000);
  const lodMm = Number(sensorConfig?.lodMm ?? 1.0);

  const handleSelectMold = (mold) => {
    setSelectedMoldId(mold.id);
    addToast({
      message: `${t('mouse.moldSwitchedToast', '已切换鼠标模具')}: ${t(mold.shortNameKey, mold.defaultShortName)}`,
      type: 'success',
    });
  };

  return (
    <div
      data-testid="mouse-settings-tab"
      className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-3 pb-2"
    >
      {/* 左栏：纯净大尺寸雕塑鼠标展台 + 模具快切 */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-5 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex flex-col justify-between gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--text-muted)]">当前外设</div>
            <div className="text-[15px] font-semibold font-title text-[var(--text-primary)] truncate">
              {deviceInfo?.name || 'MCHOSE Mouse'}
            </div>
          </div>
          <div className="inline-flex items-center p-[2px] rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] gap-0.5 shrink-0">
            {mouseMolds.map((m) => {
              const isAct = selectedMoldId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMold(m)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-full cursor-pointer transition-colors ${
                    isAct
                      ? 'bg-[var(--text-primary)] text-[var(--surface-card)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.id === 'viper' ? '锋锐' : '圆润'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 min-h-[240px] flex items-center justify-center">
          <MouseMoldSvg
            moldId={selectedMoldId}
            mode="showcase"
            ariaLabel={deviceInfo?.name || 'MCHOSE Mouse'}
            data-mouse-hero-target="true"
            className="h-full w-auto max-h-[340px] max-w-[220px] drop-shadow-[0_14px_26px_rgba(15,23,42,0.16)]"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="px-2.5 py-2 rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] text-[var(--text-muted)]">当前 DPI</div>
            <div className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] mt-0.5">
              {activeStage?.x ?? 1600}
            </div>
          </div>
          <div className="px-2.5 py-2 rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] text-[var(--text-muted)]">回报率</div>
            <div className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] mt-0.5">
              {pollingRate >= 1000 ? `${pollingRate / 1000}KHz` : `${pollingRate}Hz`}
            </div>
          </div>
          <div className="px-2.5 py-2 rounded-[var(--radius-in-panel-12,10px)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] text-[var(--text-muted)]">静默高度</div>
            <div className="font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)] mt-0.5">
              {lodMm.toFixed(1)}mm
            </div>
          </div>
        </div>
      </section>

      {/* 右栏：干净的固件 / 底座固件 / 模具 / 恢复出厂 垂直卡片栈 */}
      <div className="flex flex-col gap-3 overflow-y-auto custom-scrollbar -mx-2.5 -my-2 px-2.5 py-2">
        {/* 1. 鼠标与接收器固件版本 */}
        <section
          data-glass="panel"
          className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex items-center justify-between gap-4"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="text-[13.5px] font-semibold font-title text-[var(--text-primary)] flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
              <span>鼠标与接收器固件版本</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] font-mono tabular-nums space-y-0.5">
              <div>鼠标固件：{deviceInfo?.firmwareVersion || deviceInfo?.appVersion || '--'}</div>
              <div>
                接收器固件：{deviceInfo?.receiverFirmwareVersion || deviceInfo?.rfVersion || '--'}
              </div>
            </div>
            <div className="pt-0.5 flex items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                {connMode === 'wired' ? <Cable className="w-3 h-3" /> : <Radio className="w-3 h-3" />}
                <span>
                  {connMode === 'wired'
                    ? 'USB 有线'
                    : connMode === 'bluetooth'
                      ? '蓝牙无线'
                      : '2.4G 无线'}
                </span>
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                {isMock ? '模拟预览就绪' : '固件通信正常'}
              </span>
            </div>
          </div>
          <Badge variant="neutral" size="sm" className="shrink-0">
            MCHOSE
          </Badge>
        </section>

        {/* 2. 底座固件版本（仅连接 MagDock 时显示） */}
        {companionDock && (
          <section
            data-glass="panel"
            className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="text-[13.5px] font-semibold font-title text-[var(--text-primary)] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                <span>底座固件版本</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                {companionDock.displayName || 'MCHOSE MagDock'} ·{' '}
                {companionDock.firmwareVersion || companionDock.dockLighting?.version || 'V0003'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                支持板载环形氛围灯效与神光同步
              </div>
            </div>
            {onOpenDockTab && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onOpenDockTab}
                icon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                灯效配置
              </Button>
            )}
          </section>
        )}

        {/* 3. 鼠标展示模具 */}
        <section
          data-glass="panel"
          className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[13.5px] font-semibold font-title text-[var(--text-primary)] flex items-center gap-1.5">
              <Mouse className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
              <span>鼠标展示模具</span>
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              同步更新主页卡片与按键工作台
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {mouseMolds.map((mold) => {
              const isAct = selectedMoldId === mold.id;
              return (
                <button
                  key={mold.id}
                  type="button"
                  data-testid={`mouse-settings-mold-${mold.id}`}
                  onClick={() => handleSelectMold(mold)}
                  className={`af-press flex items-center gap-3 p-2.5 rounded-[var(--radius-in-panel-12,10px)] border text-left transition-colors cursor-pointer ${
                    isAct
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/60 hover:border-[var(--accent-color)]/45'
                  }`}
                >
                  <div className="w-11 h-14 rounded-[var(--radius-in-card-10,8px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 p-1">
                    <MouseMoldSvg
                      moldId={mold.id}
                      mode="showcase"
                      className="h-full w-auto max-h-12"
                      ariaLabel={t(mold.nameKey, mold.defaultName)}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {t(mold.nameKey, mold.defaultName)}
                      </span>
                      {isAct && <Check className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />}
                    </div>
                    <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 line-clamp-2">
                      {t(mold.descKey, mold.defaultDesc)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. 恢复出厂设置 */}
        <section
          data-glass="panel"
          className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-rose-500/25 flex items-center justify-between gap-4 bg-[var(--surface-glass-card,var(--surface-card))]"
        >
          <div className="min-w-0">
            <div className="text-[13.5px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 text-rose-500" strokeWidth={1.75} />
              <span>恢复出厂设置</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              所有设置将恢复到出厂默认状态，请谨慎操作
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            disabled={isBusy}
            onClick={() => setShowResetModal(true)}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            恢复出厂
          </Button>
        </section>
      </div>

      {/* 恢复出厂组件内确认弹窗（绝不使用原生 confirm） */}
      <Modal
        open={showResetModal}
        onClose={() => setShowResetModal(false)}
        title={t('mouse.factoryResetConfirmTitle', '确认恢复出厂设置')}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              {t(
                'mouse.factoryResetConfirmBody',
                '此操作将清除当前鼠标的所有自定义 DPI、按键映射和性能设置，确定继续吗？'
              )}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowResetModal(false)}>
              {t('common.cancel', '取消')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={isBusy}
              onClick={async () => {
                setShowResetModal(false);
                await onFactoryReset?.();
              }}
            >
              {t('common.confirm', '确认')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
