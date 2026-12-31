import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Lightbulb,
  Sun,
  Gauge,
  Palette,
  RotateCcw,
  AlertTriangle,
  ArrowLeftRight,
  RefreshCw,
  Cable,
} from 'lucide-react';
import { Badge, Button, Slider, Switch, Modal } from '../../../ui-kit/index.js';
import { useI18n, useToast } from '../ui/LocalHostBridge.jsx';
import { createCoalescedWriteQueue } from '../protocol/writeCoalescer.js';
import MiniDockSvg from './MiniDockSvg.jsx';

const DEFAULT_DOCK_PALETTE = [
  '#EF4444',
  '#F59E0B',
  '#EAB308',
  '#10B981',
  '#06B6D4',
  '#2563EB',
  '#FD2CAC',
];

const DEFAULT_LIGHTING_STATE = {
  enabled: true,
  mode: 4,
  brightness: 4,
  speed: 3,
  colorHex: '#2563EB',
  direction: 0,
  lightSyncEnabled: false,
};

function hexToRgb(hex) {
  const clean = String(hex || '#2563EB').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 37, g: 99, b: 235 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function normalizeInitialDockState(initialLighting, companionDock) {
  const src = initialLighting || companionDock?.dockLighting || null;
  if (!src || typeof src !== 'object') {
    return { ...DEFAULT_LIGHTING_STATE };
  }
  return {
    enabled: src.enabled !== undefined ? Boolean(src.enabled) : true,
    mode: typeof src.mode === 'number' ? src.mode : DEFAULT_LIGHTING_STATE.mode,
    brightness:
      typeof src.brightness === 'number'
        ? Math.max(1, Math.min(5, Math.round(src.brightness)))
        : typeof src.brightnessPercent === 'number'
          ? Math.max(1, Math.min(5, Math.ceil(src.brightnessPercent / 20)))
          : DEFAULT_LIGHTING_STATE.brightness,
    speed:
      typeof src.speed === 'number'
        ? Math.max(1, Math.min(5, Math.round(src.speed)))
        : DEFAULT_LIGHTING_STATE.speed,
    colorHex:
      typeof src.colorHex === 'string' && src.colorHex
        ? src.colorHex
        : DEFAULT_LIGHTING_STATE.colorHex,
    direction: src.direction === 1 ? 1 : 0,
    lightSyncEnabled: Boolean(src.lightSyncEnabled),
  };
}

export default function MouseDockLightingTab({
  companionDock,
  dockProtocol = null,
  isMock = false,
  initialLighting = null,
  onLightingChange = null,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();

  const isLiveDock = Boolean(dockProtocol && !isMock);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);
  const [colorFormat, setColorFormat] = useState('HEX');

  const [firmwareVersion, setFirmwareVersion] = useState(
    companionDock?.firmwareVersion || companionDock?.dockLighting?.version || ''
  );
  const [lightingState, setLightingState] = useState(() =>
    normalizeInitialDockState(initialLighting, companionDock)
  );
  const lightingRef = useRef(lightingState);
  lightingRef.current = lightingState;

  const dockErrorHandlerRef = useRef(null);
  dockErrorHandlerRef.current = (err) => {
    addToast({ message: err?.message || t('mouse.writeFailed', '硬件写入未完成'), type: 'error' });
  };

  const dockLightQueueRef = useRef(null);
  if (!dockLightQueueRef.current) {
    dockLightQueueRef.current = createCoalescedWriteQueue({
      delayMs: 85,
      onError: (err) => dockErrorHandlerRef.current?.(err),
    });
  }

  useEffect(
    () => () => {
      dockLightQueueRef.current?.cancel();
    },
    []
  );

  const syncFromDockHardware = useCallback(async () => {
    if (!isLiveDock || !dockProtocol) return;
    setIsSyncing(true);
    setConnectError('');
    try {
      const info = await dockProtocol.readGlobalInfo({ timeoutMs: 1200 });
      if (info) {
        const next = normalizeInitialDockState(info, companionDock);
        setLightingState(next);
        onLightingChange?.(next);
        if (info.version) {
          setFirmwareVersion(info.version);
        }
      }
    } catch (err) {
      setConnectError(
        err?.message || t('mouse.dockConnectFailed', '伴随磁吸底座连接失败，请重试')
      );
    } finally {
      setIsSyncing(false);
    }
  }, [isLiveDock, dockProtocol, companionDock, onLightingChange, t]);

  useEffect(() => {
    if (isLiveDock) {
      syncFromDockHardware();
    }
  }, [isLiveDock, syncFromDockHardware]);

  const handleUpdateLighting = (patch, options = {}) => {
    const next = { ...lightingRef.current, ...patch };
    lightingRef.current = next;
    setLightingState(next);
    onLightingChange?.(next);

    if (!isLiveDock || !dockProtocol) {
      return true;
    }

    const execWrite = async () => {
      const latest = lightingRef.current;
      await dockProtocol.setLighting({
        enabled: latest.enabled,
        mode: latest.mode,
        brightness: latest.brightness,
        speed: latest.speed,
        colorHex: latest.colorHex,
        direction: latest.direction,
        lightSyncEnabled: latest.lightSyncEnabled,
      });
      setConnectError('');
    };

    if (options?.coalesce) {
      dockLightQueueRef.current.schedule(execWrite);
    } else {
      void dockLightQueueRef.current.flushNow(execWrite);
    }
    return true;
  };

  const handleFactoryReset = async () => {
    dockLightQueueRef.current?.cancel();
    setShowResetModal(false);
    if (!isLiveDock || !dockProtocol) {
      const defaults = { ...DEFAULT_LIGHTING_STATE };
      setLightingState(defaults);
      onLightingChange?.(defaults);
      addToast({ message: t('dock.factoryResetSuccess', '已恢复底座出厂默认设置'), type: 'success' });
      return;
    }

    setIsWriting(true);
    try {
      await dockProtocol.resetLighting();
      addToast({ message: t('dock.factoryResetSuccess', '已恢复底座出厂默认设置'), type: 'success' });
      await syncFromDockHardware();
    } catch (err) {
      addToast({ message: err?.message || t('mouse.writeFailed', '硬件写入未完成'), type: 'error' });
    } finally {
      setIsWriting(false);
    }
  };

  const dockName =
    companionDock?.displayName || companionDock?.productName || 'MCHOSE MagDock';

  const effects = [
    {
      id: 0,
      key: 'static',
      label: '常亮模式',
      supportsColor: true,
      supportsSpeed: false,
      supportsDirection: false,
      supportsBrightness: true,
    },
    {
      id: 1,
      key: 'breath',
      label: '呼吸模式',
      supportsColor: true,
      supportsSpeed: true,
      supportsDirection: false,
      supportsBrightness: true,
    },
    {
      id: 3,
      key: 'loop',
      label: '循环变色',
      supportsColor: false,
      supportsSpeed: true,
      supportsDirection: false,
      supportsBrightness: true,
    },
    {
      id: 2,
      key: 'shiningBrightly',
      label: '繁星流彩',
      supportsColor: false,
      supportsSpeed: true,
      supportsDirection: false,
      supportsBrightness: true,
    },
    {
      id: 4,
      key: 'goFlow',
      label: '随波逐流',
      supportsColor: false,
      supportsSpeed: false,
      supportsDirection: true,
      supportsBrightness: true,
    },
    {
      id: 5,
      key: 'music',
      label: '神光同步',
      supportsColor: true,
      supportsSpeed: false,
      supportsDirection: false,
      supportsBrightness: true,
    },
  ];

  const bMin = 1;
  const bMax = 5;
  const sMin = 1;
  const sMax = 5;

  const lightOn = Boolean(lightingState?.enabled);
  const activeMode = Number(lightingState?.mode ?? 0);
  const activeEffectObj = effects.find((e) => Number(e.id) === activeMode) || effects[0];
  const brightness = Math.max(bMin, Math.min(bMax, Number(lightingState?.brightness ?? bMax)));
  const speed = Math.max(sMin, Math.min(sMax, Number(lightingState?.speed ?? 3)));
  const colorHex = (lightingState?.colorHex || '#2563EB').toUpperCase();
  const rgb = hexToRgb(colorHex);
  const direction = lightingState?.direction === 1 ? 1 : 0;
  const zoneCount = Number(companionDock?.zoneCount ?? 12);

  const showSpeed = activeEffectObj?.supportsSpeed === true;
  const showColor = activeEffectObj?.supportsColor === true;
  const showDirection = Boolean(activeEffectObj?.supportsDirection);

  const vidHex =
    companionDock?.vendorId != null
      ? `0x${Number(companionDock.vendorId).toString(16).toUpperCase().padStart(4, '0')}`
      : '0x3837';
  const pidHex =
    companionDock?.productId != null
      ? `0x${Number(companionDock.productId).toString(16).toUpperCase().padStart(4, '0')}`
      : '0x1012';

  const busy = isWriting;

  return (
    <div
      data-testid="mouse-dock-lighting-tab"
      className="h-full min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_328px] gap-3 pb-1"
    >
      {/* 左侧：通透真实俯视磁吸底座大展台（对齐 M HUB 灯光页视觉重心） */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-5 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex flex-col justify-between gap-3 overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15px] font-semibold font-title text-[var(--text-primary)] truncate">
                {dockName}
              </h2>
              <Badge variant={isLiveDock ? 'success' : 'neutral'} size="sm" dot={isLiveDock}>
                {isLiveDock
                  ? t('mouse.dockLiveBadge', '真机直连')
                  : t('mouse.dockMockPreviewBadge', '模拟预览')}
              </Badge>
            </div>
            <div className="mt-1 text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-2 flex-wrap">
              <span>
                {vidHex}:{pidHex}
              </span>
              <span>{zoneCount} LEDs</span>
              {firmwareVersion && <span>v{firmwareVersion}</span>}
              <span className="inline-flex items-center gap-1">
                <Cable className="w-3 h-3" />
                <span>{t('mouse.modeWired', 'USB 有线')}</span>
              </span>
            </div>
          </div>

          {isLiveDock && (
            <Button
              variant="secondary"
              size="sm"
              loading={isSyncing}
              onClick={syncFromDockHardware}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              {t('mouse.syncFromHardware', '从硬件回读')}
            </Button>
          )}
        </div>

        {connectError && (
          <div className="px-3.5 py-2.5 rounded-[var(--radius-in-panel-12,10px)] bg-rose-500/10 border border-rose-500/30 text-[12px] text-rose-500 flex items-center justify-between gap-3">
            <span>{connectError}</span>
            {isLiveDock && (
              <Button variant="secondary" size="sm" onClick={syncFromDockHardware}>
                重试
              </Button>
            )}
          </div>
        )}

        <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center gap-3 overflow-hidden">
          <MiniDockSvg
            variant="stage"
            highlightAccent={lightOn}
            accentColor={lightOn ? colorHex : undefined}
            className="w-56 h-[272px]"
          />
          <div className="text-center space-y-0.5">
            <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
              {!lightOn
                ? '底座氛围灯效已关闭'
                : activeMode === 5
                  ? '已联动桌面神光同步实时画面'
                  : `当前模式：${activeEffectObj?.label} · 亮度 ${brightness}/${bMax}`}
            </div>
            <div className="text-[10.5px] text-[var(--text-muted)]">
              磁吸底座仅支持板载环形氛围光效与神光同步，不支持像素 GIF 动态灯效
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowResetModal(true)}
            className="af-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 cursor-pointer disabled:opacity-45"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>恢复默认</span>
          </button>
        </div>
      </section>

      {/* 右侧双卡：卡片 1 灯光效果 + 卡片 2 调色板 */}
      <div className="flex flex-col gap-3 min-h-0 overflow-y-auto custom-scrollbar -mx-2.5 -my-2 px-2.5 py-2">
        {/* 卡片 1：灯光效果 */}
        <section
          data-glass="panel"
          className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
              <h3 className="text-[13.5px] font-semibold font-title text-[var(--text-primary)]">
                灯光效果
              </h3>
            </div>
            <Switch
              checked={lightOn}
              disabled={busy}
              onChange={(checked) => handleUpdateLighting({ enabled: checked })}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {effects.map((eff) => {
              const effId = Number(eff.id);
              const active = lightOn && activeMode === effId;
              return (
                <button
                  key={eff.key}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleUpdateLighting({
                      enabled: true,
                      mode: effId,
                      lightSyncEnabled: effId === 5,
                    })
                  }
                  className={`af-press px-3 py-2 rounded-full border text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--surface-card)] font-semibold'
                      : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/45'
                  }`}
                >
                  {eff.label}
                </button>
              );
            })}
          </div>

          {lightOn && (
            <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                    <Sun className="w-3.5 h-3.5" />
                    <span>亮度</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                    {brightness} / {bMax}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">暗</span>
                  <div className="flex-1 min-w-0">
                    <Slider
                      min={bMin}
                      max={bMax}
                      step={1}
                      value={brightness}
                      onChange={(val) =>
                        handleUpdateLighting({ brightness: Number(val) }, { coalesce: true })
                      }
                      onChangeEnd={(val) =>
                        handleUpdateLighting({ brightness: Number(val) }, { flush: true })
                      }
                    />
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">亮</span>
                </div>
              </div>

              {showSpeed && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                      <Gauge className="w-3.5 h-3.5" />
                      <span>速度</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                      {speed} / {sMax}
                    </span>
                  </div>
                  <Slider
                    min={sMin}
                    max={sMax}
                    step={1}
                    value={speed}
                    onChange={(val) =>
                      handleUpdateLighting({ speed: Number(val) }, { coalesce: true })
                    }
                    onChangeEnd={(val) =>
                      handleUpdateLighting({ speed: Number(val) }, { flush: true })
                    }
                  />
                </div>
              )}

              {showDirection && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>灯效流向</span>
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] gap-0.5">
                    {[
                      { val: 0, label: '顺时针' },
                      { val: 1, label: '逆时针' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdateLighting({ direction: opt.val })}
                        className={`af-press px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                          direction === opt.val
                            ? 'bg-[var(--text-primary)] text-[var(--surface-card)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 卡片 2：调色板 */}
        <section
          data-glass="panel"
          className={`af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3 transition-opacity ${
            lightOn && showColor ? '' : 'opacity-50 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
              <h3 className="text-[13.5px] font-semibold font-title text-[var(--text-primary)]">
                调色板
              </h3>
            </div>
            <span className="text-[10.5px] text-[var(--text-muted)]">
              {showColor ? '自定义颜色' : '当前流光模式自动混色'}
            </span>
          </div>

          {/* 精调色块触发器 + 预设色板 */}
          <label className="relative h-24 w-full rounded-[var(--radius-in-panel-12,12px)] border border-[var(--border-hairline)] overflow-hidden flex items-center justify-center cursor-pointer block">
            <span
              className="absolute inset-0"
              style={{
                background:
                  'conic-gradient(from 90deg, #ef4444, #f59e0b, #eab308, #10b981, #06b6d4, #2563eb, #a855f7, #fd2cac, #ef4444)',
                opacity: 0.9,
              }}
            />
            <span
              className="relative z-10 w-8 h-8 rounded-full border-2 border-slate-50 shadow-md"
              style={{ backgroundColor: colorHex }}
            />
            <input
              type="color"
              value={colorHex}
              disabled={busy || !showColor}
              onChange={(e) => handleUpdateLighting({ colorHex: e.target.value })}
              aria-label="选择底座灯光颜色"
              className="sr-only"
            />
          </label>

          {/* HEX / RGB 读数栏 */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] shrink-0">
              {['HEX', 'RGB'].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setColorFormat(fmt)}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold cursor-pointer ${
                    colorFormat === fmt
                      ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <div className="flex-1 min-w-0 px-2.5 py-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-center text-xs font-mono tabular-nums text-[var(--text-primary)]">
              {colorFormat === 'HEX' ? colorHex : `${rgb.r}, ${rgb.g}, ${rgb.b}`}
            </div>
          </div>

          {/* 7 枚快捷预设色点 */}
          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            {DEFAULT_DOCK_PALETTE.map((hex) => {
              const active = colorHex === hex.toUpperCase();
              return (
                <button
                  key={hex}
                  type="button"
                  disabled={busy}
                  onClick={() => handleUpdateLighting({ colorHex: hex })}
                  style={{ backgroundColor: hex }}
                  aria-label={hex}
                  className={`af-press w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                    active
                      ? 'border-[var(--text-primary)] ring-2 ring-[var(--accent-color)]/45 scale-110'
                      : 'border-[var(--border-hairline)] hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </section>
      </div>

      {/* 组件内重置确认弹窗（绝不使用原生 confirm） */}
      <Modal
        open={showResetModal}
        onClose={() => setShowResetModal(false)}
        size="sm"
        title={t('dock.factoryResetConfirmTitle', '确认恢复出厂设置')}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 text-[13px] text-[var(--text-secondary)]">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <p>
              {t(
                'dock.factoryResetConfirmBody',
                '此操作会将磁吸底座恢复至出厂默认灯效设置，是否继续？'
              )}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowResetModal(false)}>
              {t('common.cancel', '取消')}
            </Button>
            <Button variant="primary" size="sm" onClick={handleFactoryReset}>
              {t('common.confirm', '确认')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
