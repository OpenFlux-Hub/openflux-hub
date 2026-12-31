import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  BatteryMedium,
  Cpu,
  Layers,
  Package,
  Plug,
  Radio,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { CAPABILITY_META } from '../constants/extensionRegistrySeed.js';

function formatHexId(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--';
  return `0x${value.toString(16).toUpperCase().padStart(4, '0')}`;
}

function getCategoryLabel(category) {
  switch (category) {
    case 'mouse':
      return '鼠标';
    case 'pad':
      return '鼠标垫';
    case 'other':
      return '外设';
    case 'keyboard':
    default:
      return '键盘';
  }
}

/**
 * Host built-in fallback workspace for Mode A (`capability-only`) device extensions.
 * Allows community authors to expose cross-brand capabilities (such as `cap:profile.slot@1`
 * or `cap:rgb.live-frame@1`) with `WorkspaceComponent = null` and zero custom UI code.
 */
export default function CapabilityBridgeWorkspace({
  session,
  deviceSummary,
  host,
  onBackHome,
}) {
  const summary = deviceSummary || session?.deviceSummary || {};
  const deviceKey = summary.deviceKey || `${summary.extensionId || 'device'}:active`;
  const capabilities = useMemo(
    () => (Array.isArray(summary.capabilities) ? summary.capabilities : []),
    [summary.capabilities]
  );

  const bus = host?.capabilityBus || null;
  const profileProvider = bus?.getProvider?.(deviceKey, 'cap:profile.slot@1') || null;
  const rgbProvider = bus?.getProvider?.(deviceKey, 'cap:rgb.live-frame@1') || null;
  const rgbLease = bus?.getActiveLease?.(deviceKey, 'cap:rgb.live-frame@1') || null;

  const [slots, setSlots] = useState([]);
  const [activeSlot, setActiveSlot] = useState(null);
  const [switchingSlot, setSwitchingSlot] = useState(null);
  const [matrixMeta, setMatrixMeta] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function loadProfileState() {
      if (!profileProvider) return;
      try {
        const [slotList, current] = await Promise.all([
          typeof profileProvider.getSlots === 'function' ? profileProvider.getSlots() : [],
          typeof profileProvider.getActiveSlot === 'function' ? profileProvider.getActiveSlot() : null,
        ]);
        if (!cancelled) {
          setSlots(Array.isArray(slotList) ? slotList : []);
          setActiveSlot(typeof current === 'number' ? current : null);
        }
      } catch {
        if (!cancelled) {
          setSlots([]);
          setActiveSlot(null);
        }
      }
    }
    loadProfileState();
    return () => {
      cancelled = true;
    };
  }, [profileProvider]);

  useEffect(() => {
    if (!rgbProvider || typeof rgbProvider.getMatrixMeta !== 'function') {
      setMatrixMeta(null);
      return;
    }
    try {
      const meta = rgbProvider.getMatrixMeta();
      setMatrixMeta(meta && typeof meta === 'object' ? meta : null);
    } catch {
      setMatrixMeta(null);
    }
  }, [rgbProvider]);

  const handleSwitchSlot = useCallback(
    async (slotIndex) => {
      if (!profileProvider || typeof profileProvider.switchSlot !== 'function') return;
      setSwitchingSlot(slotIndex);
      try {
        const next = await profileProvider.switchSlot(slotIndex);
        setActiveSlot(typeof next === 'number' ? next : slotIndex);
        host?.toast?.({
          message: `已切换至板载配置槽位 #${slotIndex + 1}`,
          type: 'success',
        });
      } catch (err) {
        host?.toast?.({
          message: err?.message || '切换板载槽位失败',
          type: 'error',
        });
      } finally {
        setSwitchingSlot(null);
      }
    },
    [profileProvider, host]
  );

  const hasRealBattery =
    summary.hasBattery === true && typeof summary.batteryPercent === 'number';
  const isCharging = summary.isCharging === true || summary.charging === true;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto px-5 py-5 gap-4">
      <div className="max-w-5xl w-full mx-auto flex flex-col gap-4">
        {/* Top device summary card */}
        <section
          className="p-5 flex flex-wrap items-center justify-between gap-4 border"
          style={{
            background: 'var(--surface-card)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card, 20px)',
          }}
        >
          <div className="flex items-center gap-4 min-w-0">
            <div
              className="w-12 h-12 shrink-0 flex items-center justify-center border"
              style={{
                background: 'var(--surface-elevated)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-subcard, 14px)',
                color: 'var(--text-primary)',
              }}
            >
              <Cpu className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1
                  className="text-lg font-semibold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {summary.displayName || summary.extensionId || '未知外设'}
                </h1>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium border"
                  style={{
                    background: 'var(--surface-elevated)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: 'var(--radius-pill, 9999px)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  纯能力桥接模式 (Mode A)
                </span>
                {hasRealBattery && (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium border tabular-nums"
                    style={{
                      background: 'var(--surface-elevated)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-pill, 9999px)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {isCharging ? (
                      <BatteryCharging className="w-3.5 h-3.5" />
                    ) : (
                      <BatteryMedium className="w-3.5 h-3.5" />
                    )}
                    <span>{summary.batteryPercent}%</span>
                  </span>
                )}
              </div>
              <div
                className="mt-1 flex items-center gap-3 flex-wrap text-xs"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>{summary.vendorName || '社区扩展'}</span>
                <span>品类：{getCategoryLabel(summary.category)}</span>
                <span className="font-mono tabular-nums">
                  VID {formatHexId(summary.vendorId)} / PID {formatHexId(summary.productId)}
                </span>
                <span className="inline-flex items-center gap-1">
                  {summary.connectionMode === 'wireless' || summary.connectionMode === '2.4g' ? (
                    <Radio className="w-3.5 h-3.5" />
                  ) : (
                    <Plug className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {summary.connectionMode === 'wireless' || summary.connectionMode === '2.4g'
                      ? '无线连接'
                      : '有线连接'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer"
              style={{
                background: 'var(--surface-elevated)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control, 10px)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回首页</span>
            </button>
            <button
              type="button"
              onClick={() => host?.navigation?.openExtensionManager?.()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer"
              style={{
                background: 'var(--surface-elevated)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control, 10px)',
                color: 'var(--text-secondary)',
              }}
            >
              <Package className="w-3.5 h-3.5" />
              <span>扩展管理</span>
            </button>
          </div>
        </section>

        {/* Explanation notice */}
        <div
          className="px-4 py-3 text-xs border leading-relaxed"
          style={{
            background: 'var(--surface-elevated)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-subcard, 14px)',
            color: 'var(--text-secondary)',
          }}
        >
          当前设备扩展以「纯能力桥接模式」接入，未提供独立品牌驱动界面。你可以在此直接查看已开放的标准硬件能力，并快速跳转至对应的跨品牌功能插件。
        </div>

        {/* Capability cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {capabilities.length === 0 ? (
            <div
              className="col-span-full p-6 text-center text-xs border"
              style={{
                background: 'var(--surface-card)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card, 20px)',
                color: 'var(--text-tertiary)',
              }}
            >
              该设备扩展当前尚未向能力总线注册任何能力。
            </div>
          ) : (
            capabilities.map((capId) => {
              const meta = CAPABILITY_META[capId] || {
                label: capId,
                description: '自定义扩展能力',
              };

              if (capId === 'cap:profile.slot@1') {
                return (
                  <section
                    key={capId}
                    className="p-4 flex flex-col gap-3 border"
                    style={{
                      background: 'var(--surface-card)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-card, 20px)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
                          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {meta.label}
                          </h2>
                        </div>
                        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {meta.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => host?.openAutoSwitchModal?.()}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border shrink-0 cursor-pointer"
                        style={{
                          background: 'var(--surface-elevated)',
                          borderColor: 'var(--border-hairline)',
                          borderRadius: 'var(--radius-control, 10px)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <Workflow className="w-3.5 h-3.5" />
                        <span>自动切板载</span>
                      </button>
                    </div>

                    {slots.length > 0 ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        {slots.map((slot) => {
                          const isActive = activeSlot === slot.index;
                          const isBusy = switchingSlot === slot.index;
                          return (
                            <button
                              key={slot.index}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSwitchSlot(slot.index)}
                              className="px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer disabled:opacity-60"
                              style={{
                                background: isActive ? 'var(--text-primary)' : 'var(--surface-elevated)',
                                borderColor: isActive ? 'var(--text-primary)' : 'var(--border-hairline)',
                                borderRadius: 'var(--radius-control, 10px)',
                                color: isActive ? 'var(--surface-card)' : 'var(--text-primary)',
                              }}
                            >
                              {slot.name || `槽位 #${slot.index + 1}`}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                        已声明槽位能力，暂未读取到可用硬件配置槽位。
                      </div>
                    )}
                  </section>
                );
              }

              if (capId === 'cap:rgb.live-frame@1') {
                return (
                  <section
                    key={capId}
                    className="p-4 flex flex-col gap-3 border"
                    style={{
                      background: 'var(--surface-card)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-card, 20px)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
                          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {meta.label}
                          </h2>
                        </div>
                        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {meta.description}
                        </p>
                      </div>
                      {host?.openRgbSyncWorkspace && (
                        <button
                          type="button"
                          onClick={() => host.openRgbSyncWorkspace()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border shrink-0 cursor-pointer"
                          style={{
                            background: 'var(--surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-control, 10px)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>神光同步</span>
                        </button>
                      )}
                    </div>

                    <div
                      className="flex items-center gap-3 flex-wrap text-xs"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {matrixMeta && (
                        <span className="font-mono tabular-nums">
                          矩阵 {matrixMeta.rows || '-'} x {matrixMeta.cols || '-'}
                          {typeof matrixMeta.keyCount === 'number' ? ` (${matrixMeta.keyCount} 键)` : ''}
                        </span>
                      )}
                      <span>
                        当前租约：{rgbLease?.owner ? `${rgbLease.owner}` : '空闲（板载灯效运行中）'}
                      </span>
                    </div>
                  </section>
                );
              }

              if (capId === 'cap:battery.status@1') {
                return (
                  <section
                    key={capId}
                    className="p-4 flex flex-col gap-2 border"
                    style={{
                      background: 'var(--surface-card)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-card, 20px)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {isCharging ? (
                        <BatteryCharging className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
                      ) : (
                        <BatteryMedium className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
                      )}
                      <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {meta.label}
                      </h2>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {hasRealBattery
                        ? `当前硬件上报电量：${summary.batteryPercent}%${isCharging ? '（充电中）' : ''}`
                        : '等待硬件上报真实电量（绝不显示模拟或估算数值）'}
                    </p>
                  </section>
                );
              }

              return (
                <section
                  key={capId}
                  className="p-4 flex flex-col gap-2 border"
                  style={{
                    background: 'var(--surface-card)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: 'var(--radius-card, 20px)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
                    <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {meta.label}
                    </h2>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {meta.description}
                  </p>
                  <span className="text-[11px] font-mono" style={{ color: 'var(--text-tertiary)' }}>
                    {capId}
                  </span>
                </section>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
