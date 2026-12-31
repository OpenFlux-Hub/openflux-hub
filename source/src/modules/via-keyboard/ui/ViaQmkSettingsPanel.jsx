import React, { useMemo, useState } from 'react';
import { RotateCcw, Save, Sliders, Undo2 } from 'lucide-react';
import { Badge, Button, Slider, Switch } from '../../../ui-kit/index.js';
import { QMK_SETTINGS_TABS } from '../protocol/ViaProtocol.js';

/**
 * Vial QMK 固件设置面板（0xFE 0x09..0x0C），全面复用 OpenFlux Hub 全局 Switch 与 Slider 组件。
 */
export default function ViaQmkSettingsPanel({
  settings = {},
  savedSettings = {},
  supportedQsids = null,
  isBusy = false,
  onChangeSetting,
  onSave,
  onRevert,
  onResetDefaults,
}) {
  const [activeTabId, setActiveTabId] = useState(QMK_SETTINGS_TABS[0].id);

  const allowedSet = useMemo(() => {
    if (!Array.isArray(supportedQsids) || supportedQsids.length === 0) return null;
    return new Set(supportedQsids);
  }, [supportedQsids]);

  const activeTab = useMemo(
    () => QMK_SETTINGS_TABS.find((t) => t.id === activeTabId) || QMK_SETTINGS_TABS[0],
    [activeTabId]
  );

  const isDirty = useMemo(() => {
    const keys = new Set([...Object.keys(settings || {}), ...Object.keys(savedSettings || {})]);
    for (const k of keys) {
      if ((Number(settings?.[k]) || 0) !== (Number(savedSettings?.[k]) || 0)) {
        return true;
      }
    }
    return false;
  }, [settings, savedSettings]);

  const visibleItems = useMemo(() => {
    if (!allowedSet) return activeTab.items;
    return activeTab.items.filter((item) => allowedSet.has(item.qsid));
  }, [activeTab, allowedSet]);

  const toggleBit = (qsid, bit, nextChecked) => {
    const cur = Number(settings?.[qsid]) || 0;
    const nextVal = nextChecked ? cur | (1 << bit) : cur & ~(1 << bit);
    onChangeSetting?.(qsid, nextVal);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden" data-testid="via-qmk-settings-panel">
      {/* 顶部标题与保存/重置工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-[var(--radius-control,10px)] flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)' }}
          >
            <Sliders className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                QMK 固件参数设置
              </h3>
              <Badge variant={isDirty ? 'warning' : 'success'} size="sm">
                {isDirty ? '存在未保存修改' : '已与键盘同步'}
              </Badge>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Vial 0xFE 0x09..0x0C · 无需重刷固件即可调节底层按键判定与硬件开关
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy || !isDirty}
            icon={<Undo2 className="w-3.5 h-3.5" />}
            onClick={onRevert}
          >
            撤销更改
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={onResetDefaults}
          >
            重置为默认值
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={isBusy || !isDirty}
            data-testid="via-qmk-save-btn"
            icon={<Save className="w-3.5 h-3.5" />}
            onClick={onSave}
          >
            保存设置
          </Button>
        </div>
      </div>

      {/* 主体：左侧分类导航 + 右侧开关与全局滑块行（严格锁高内部滚动，统一 Vial 逐项框选卡片风格） */}
      <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div
          className="lg:col-span-3 min-h-0 h-full p-2.5 border flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto custom-scrollbar"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-subcard, 14px)',
          }}
        >
          <div
            className="hidden lg:block text-[10.5px] font-semibold px-1.5 pt-0.5 pb-1 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            QMK 分类 ({QMK_SETTINGS_TABS.length})
          </div>
          {QMK_SETTINGS_TABS.map((tab) => {
            const active = tab.id === activeTab.id;
            const visibleTabItems = allowedSet
              ? tab.items.filter((i) => allowedSet.has(i.qsid))
              : tab.items;
            const supportedCount = visibleTabItems.length;
            const hasTabChanges = visibleTabItems.some((item) => {
              const curVal = Number(settings?.[item.qsid]) || 0;
              const oldVal = Number(savedSettings?.[item.qsid]) || 0;
              if (item.kind === 'bool') {
                return Boolean(curVal & (1 << item.bit)) !== Boolean(oldVal & (1 << item.bit));
              }
              return curVal !== oldVal;
            });
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`via-qmk-tab-${tab.id}`}
                onClick={() => setActiveTabId(tab.id)}
                className="af-press px-3 py-2 text-xs border flex items-center justify-between gap-2 cursor-pointer shrink-0"
                style={{
                  borderRadius: 'var(--radius-control-inner, 9px)',
                  background: active ? 'var(--accent-soft)' : 'var(--surface-card)',
                  borderColor: active ? 'var(--accent-color)' : 'var(--border-hairline)',
                  boxShadow: active ? '0 0 0 1px var(--accent-color)' : 'none',
                  color: active ? 'var(--accent-color)' : 'var(--text-primary)',
                }}
              >
                <span className={`truncate ${active ? 'font-bold' : 'font-semibold'}`}>
                  {tab.label}
                </span>
                <span
                  className="text-[10.5px] font-mono shrink-0"
                  style={{ color: hasTabChanges ? 'var(--accent-color)' : 'var(--text-muted)' }}
                >
                  {hasTabChanges ? `已改 · ${supportedCount} 项` : `${supportedCount} 项`}
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="lg:col-span-9 min-h-0 h-full overflow-hidden p-4 border flex flex-col gap-3"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-subcard, 14px)',
          }}
        >
          <div className="pb-2 border-b border-[var(--border-hairline)] shrink-0">
            <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              {activeTab.label}
            </div>
            <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {activeTab.description}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div
              className="flex-1 flex items-center justify-center py-10 text-xs border border-dashed"
              style={{
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control, 10px)',
                color: 'var(--text-muted)',
              }}
            >
              当前固件未上报该分类下的 QSID 项。
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-2">
              {visibleItems.map((item) => {
                const rawVal = Number(settings?.[item.qsid]) || 0;
                const oldVal = Number(savedSettings?.[item.qsid]) || 0;
                if (item.kind === 'bool') {
                  const checked = (rawVal & (1 << item.bit)) !== 0;
                  const oldChecked = (oldVal & (1 << item.bit)) !== 0;
                  const itemModified = checked !== oldChecked;
                  return (
                    <div
                      key={`${item.qsid}-${item.bit}`}
                      className="px-3.5 py-2.5 border flex items-center justify-between gap-4"
                      style={{
                        background: 'var(--surface-card)',
                        borderColor: itemModified ? 'var(--accent-color)' : 'var(--border-hairline)',
                        borderRadius: 'var(--radius-control-inner, 10px)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                          <span className="truncate">{item.label}</span>
                          {itemModified && (
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
                              style={{ background: 'var(--accent-soft)', color: 'var(--accent-color)' }}
                            >
                              已修改
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          QSID #{item.qsid} · Bit {item.bit}
                        </div>
                      </div>
                      <Switch
                        checked={checked}
                        disabled={isBusy}
                        onChange={(nextChecked) => toggleBit(item.qsid, item.bit, nextChecked)}
                      />
                    </div>
                  );
                }

                const clamped = Math.max(item.min, Math.min(item.max, rawVal || item.min));
                const itemModified = rawVal !== oldVal;
                return (
                  <div
                    key={`${item.qsid}-int`}
                    className="px-3.5 py-3 border space-y-2"
                    style={{
                      background: 'var(--surface-card)',
                      borderColor: itemModified ? 'var(--accent-color)' : 'var(--border-hairline)',
                      borderRadius: 'var(--radius-control-inner, 10px)',
                    }}
                  >
                    <Slider
                      min={item.min}
                      max={item.max}
                      step={item.step}
                      value={clamped}
                      disabled={isBusy}
                      label={`${item.label} (QSID #${item.qsid})`}
                      valueDisplay={item.unit ? `${clamped} ${item.unit}` : `${clamped}`}
                      data-testid={`via-qmk-slider-${item.qsid}`}
                      onChange={(nextVal) => onChangeSetting?.(item.qsid, nextVal)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
