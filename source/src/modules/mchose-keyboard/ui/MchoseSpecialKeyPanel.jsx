import React from 'react';
import {
  Cpu,
  ExternalLink,
  RotateCcw,
  RotateCw,
  Volume2,
  MousePointerClick,
  SlidersHorizontal,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useI18n, Button, Badge, Switch } from './LocalHostBridge.jsx';

function resolveSlotIcon(slot, fallbackLabel) {
  const fnId = String(slot?.defaultFunctionId || '');
  const lbl = String(fallbackLabel || slot?.defaultFunctionLabel || '');
  if (slot?.id === 'ccw') return RotateCcw;
  if (slot?.id === 'cw') return RotateCw;
  if (fnId === 'KC_SwitchProfile' || lbl.includes('板载')) return Cpu;
  if (fnId === 'KC_OPENFLUX_HUB' || fnId === 'KC_OpenHub' || lbl.includes('OpenFlux') || lbl.includes('M HUB') || lbl.includes('Hub')) return ExternalLink;
  if (fnId === 'KC_AUDIO_VOLUME_MUTE' || lbl.includes('静音') || lbl.includes('音量')) return Volume2;
  if (fnId === 'KC_TG_GUNLUN' || lbl.includes('滚轮')) return SlidersHorizontal;
  return MousePointerClick;
}

export default function MchoseSpecialKeyPanel({
  control = null,
  activeSlotId = 'single',
  onSelectSlot,
  slotLabels = {},
  applyToAllProfiles = true,
  onToggleApplyToAllProfiles,
  isBusy = false,
  onResetAllSlots,
  onExit,
}) {
  const { t } = useI18n();
  if (!control) return null;

  const meta = control.specialControl || {};
  const slots = Array.isArray(meta.slots) && meta.slots.length > 0
    ? meta.slots
    : [
        {
          id: 'single',
          label: t('mchose.specialSlotSingle', '单击时'),
          keyIndex: control.keyIndex,
          defaultFunctionId: control.defaultFunctionId,
          defaultFunctionLabel: control.defaultFunctionLabel || control.label,
        },
      ];
  const isGlobalKey = Boolean(meta.isGlobalKey ?? control.isGlobalKey);
  const title = meta.title || control.displayName || control.label || '特殊物理按键';
  const isAutoDetected = Boolean(meta.autoDetected || control.autoDetected);

  return (
    <div
      data-testid="mchose-special-key-panel"
      className="w-full h-full flex flex-col items-center justify-center p-3 overflow-y-auto custom-scrollbar"
    >
      <div className="w-full max-w-[640px] rounded-[var(--radius-panel,16px)] border border-[var(--border-hairline)] bg-[var(--surface-card)]/95 p-4 shadow-sm flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <Badge variant="accent" size="sm">
              {meta.kind === 'dual-click'
                ? '双槽多功能键'
                : meta.kind === 'knob'
                  ? '旋转编码器'
                  : meta.kind === 'roller-button'
                    ? '滚轮按键'
                    : '特殊功能键'}
            </Badge>
            <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">{title}</h3>
            {isAutoDetected && (
              <Badge variant="neutral" size="sm">
                自动探测
              </Badge>
            )}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            {t('mchose.specialSlotHint', '先选中触发槽位，再在下方分类点选目标功能写入')}
          </span>
        </div>

        <div className="flex items-stretch gap-3 flex-wrap sm:flex-nowrap">
          {slots.map((slot) => {
              const isSelected = slot.id === activeSlotId;
              const currentLabel =
                slotLabels[slot.keyIndex] ||
                slot.defaultFunctionLabel ||
                slot.defaultFunctionId ||
                '未映射';
              const SlotIcon = resolveSlotIcon(slot, currentLabel);
              return (
                <button
                  key={slot.id}
                  type="button"
                  data-testid={`mchose-special-slot-${slot.id}`}
                  onClick={() => onSelectSlot?.(slot.id, slot.keyIndex)}
                  className={`af-press flex-1 min-w-[140px] p-3.5 rounded-[var(--radius-card,12px)] border flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-color)]/40 text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 hover:border-[var(--accent-color)]/60 text-[var(--text-secondary)]'
                  }`}
                >
                  <span className="text-[11px] font-semibold tracking-wide text-[var(--text-secondary)]">
                    {slot.label}
                  </span>
                  <div
                    className={`w-11 h-11 rounded-[var(--radius-control,10px)] border flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-color)] bg-[var(--surface-card)] text-[var(--accent-color)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    <SlotIcon className="w-5 h-5" />
                  </div>
                  <div className="text-center min-w-0 w-full">
                    <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {currentLabel}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">
                      槽位 #{slot.keyIndex}
                    </div>
                  </div>
                </button>
              );
            })}
        </div>

        {(meta.description || isAutoDetected) && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)]">
            <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 mt-0.5" />
            <span>
              {meta.description || '该特殊物理按键可通过下方按键分类自由自定义。'}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--border-hairline)] flex-wrap">
          <div className="flex items-center gap-2">
            {isGlobalKey ? (
              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                <Switch
                  checked={applyToAllProfiles}
                  onChange={(next) => onToggleApplyToAllProfiles?.(Boolean(next))}
                  size="sm"
                  ariaLabel={t('mchose.applySpecialAllProfiles', '同步到全部板载配置')}
                />
                <span>{t('mchose.applySpecialAllProfiles', '同步到全部板载配置')}</span>
              </label>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)]">
                仅写入当前板载配置与当前层
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              disabled={isBusy}
              data-testid="mchose-special-reset-btn"
              onClick={() => onResetAllSlots?.(control)}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              {t('common.restoreDefault', '恢复默认')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              data-testid="mchose-special-exit-btn"
              onClick={() => onExit?.()}
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
            >
              {t('mchose.exitSpecialKeySetup', '退出设置')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
