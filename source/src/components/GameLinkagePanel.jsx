/**
 * OpenFlux Hub — 游戏安全联动配置工坊 (GameLinkagePanel)
 *
 * 设计原则：
 * - 先选游戏，再配置接口 / 端口 / 事件映射 / 颜色 / 演练（绝不盲目覆盖画布）
 * - 安全红线：100% 零内存读写、零 DLL 注入、零 DMA，全部接口严格仅监听 127.0.0.1
 * - 支持 5 款官方公开遥测接口同时开启 + 8 款强反作弊热门网游纯声光/屏光安全方案
 * - 严格复用全局 Switch / Slider 与 CSS 设计令牌，零原生 range/select，零 Emoji
 */

import React, { useMemo, useState } from 'react';
import { Copy, Gamepad2, Play, ShieldCheck } from 'lucide-react';
import { Slider, Switch } from './ui';
import {
  GAME_REACTIVE_PRESETS,
  OFFICIAL_GAME_CATALOG,
  createDefaultGameLinkBindings,
  getGameBadgeMeta,
  rgbSyncEngine,
} from '../services/rgbSyncEngine.js';
import { stopPersistentGifStream } from '../services/gifLightingBridge.js';

const EVENT_COLOR_SWATCHES = ['#22C55E', '#0EA5E9', '#F59E0B', '#EF4444', '#FACC15', '#EC4899', '#FFFFFF'];
const SAFE_PALETTE_SWATCHES = ['#22D3EE', '#3B82F6', '#A855F7', '#EC4899', '#EF4444', '#F97316', '#FACC15', '#10B981'];
const FULL_LOCAL_RECT = Object.freeze({ x: 0, y: 0, w: 1, h: 1, rotation: 0 });

function buildCustomizedSafeLayers(preset, mode, primaryColor, accentColor, intensity) {
  const bright = Math.max(30, Math.min(100, Math.round(intensity)));
  if (mode === 'screen') {
    return [
      {
        name: `${preset.label} 屏光`,
        effectId: 'screen',
        screenZone: 'custom',
        screenCrop: { x: 0, y: 0, w: 1, h: 1 },
        blendMode: 'normal',
        opacity: 100,
        brightness: bright,
        speed: 2,
        colorMode: 'multi',
        colors: [primaryColor, accentColor],
        rect: { ...FULL_LOCAL_RECT },
      },
    ];
  }
  if (mode === 'audio') {
    return [
      {
        name: `${preset.label} 底色`,
        effectId: 'breathing',
        blendMode: 'normal',
        opacity: 100,
        brightness: Math.round(bright * 0.55),
        speed: 2,
        colorMode: 'multi',
        colors: ['#0B1026', primaryColor],
        rect: { ...FULL_LOCAL_RECT },
      },
      {
        name: `${preset.label} 律动`,
        effectId: 'music',
        musicStyle: 'mirror-bars',
        blendMode: 'screen',
        opacity: 92,
        brightness: bright,
        speed: 3,
        colorMode: 'multi',
        colors: [primaryColor, accentColor],
        rect: { ...FULL_LOCAL_RECT },
      },
    ];
  }
  return (preset.layers || []).map((layer, idx) => ({
    ...layer,
    brightness: idx === 0 ? Math.round((layer.brightness ?? 75) * (bright / 100)) : bright,
    colors:
      Array.isArray(layer.colors) && layer.colors.length >= 2
        ? [layer.colors[0], primaryColor, accentColor].slice(0, layer.colors.length)
        : [primaryColor, accentColor],
    rect: { ...FULL_LOCAL_RECT },
  }));
}

export default function GameLinkagePanel({
  devices = [],
  selectedDeviceId = null,
  onSelectDevice = null,
  gameLinkStatus,
  setGameLinkStatus,
  gameLinkBindings,
  gameDemoActive,
  addToast,
  copyPlainText,
}) {
  const [selectedKind, setSelectedKind] = useState('official');
  const [selectedGameId, setSelectedGameId] = useState('cs2');
  const [busy, setBusy] = useState(false);

  const [portDrafts, setPortDrafts] = useState({
    cs2: String(gameLinkStatus?.cs2?.port || 17421),
    dota2: String(gameLinkStatus?.dota2?.port || 17422),
    warthunder: String(gameLinkStatus?.warthunder?.port || 8111),
    forza: String(gameLinkStatus?.forza?.port || 17423),
    ets2: String(gameLinkStatus?.ets2?.port || 25555),
  });

  const [safeDrafts, setSafeDrafts] = useState(() => {
    const init = {};
    for (const gp of GAME_REACTIVE_PRESETS) {
      init[gp.id] = {
        mode: gp.defaultMode || 'hybrid',
        primaryColor: gp.primaryColor || '#22D3EE',
        accentColor: gp.accentColor || '#A855F7',
        intensity: 88,
      };
    }
    return init;
  });

  const defaultBindings = useMemo(() => createDefaultGameLinkBindings(), []);
  const officialMeta = useMemo(
    () => OFFICIAL_GAME_CATALOG.find((g) => g.id === selectedGameId) || OFFICIAL_GAME_CATALOG[0],
    [selectedGameId]
  );
  const safeMeta = useMemo(
    () => GAME_REACTIVE_PRESETS.find((g) => g.id === selectedGameId) || GAME_REACTIVE_PRESETS[0],
    [selectedGameId]
  );

  const activeCount = useMemo(() => {
    return OFFICIAL_GAME_CATALOG.filter((g) => Boolean(gameLinkStatus?.[g.id]?.enabled)).length;
  }, [gameLinkStatus]);

  const targetDevice = useMemo(() => {
    if (selectedDeviceId) {
      const hit = devices.find((d) => d.id === selectedDeviceId);
      if (hit) return hit;
    }
    return null;
  }, [devices, selectedDeviceId]);

  const targetBoundIds = Array.isArray(targetDevice?.boundGameIds) ? targetDevice.boundGameIds : [];
  const targetBoundSafe = targetDevice?.boundSafeGame || null;
  const isOfficialBound = targetBoundIds.includes(officialMeta.id);
  const isSafeBound = Boolean(targetBoundSafe && targetBoundSafe.id === safeMeta.id);

  const ensureTargetDeviceOrWarn = () => {
    if (!targetDevice) {
      addToast?.({ message: '请先在下方同步设备或上方列表中选中要绑定的设备', type: 'warning' });
      return null;
    }
    return targetDevice;
  };

  const handleToggleBindOfficial = (gameId, nextEnabled) => {
    const dev = ensureTargetDeviceOrWarn();
    if (!dev) return;
    if (nextEnabled && !dev.isSimulated) {
      stopPersistentGifStream(dev.deviceKey || dev.id, { skipRelease: false });
    }
    const res = rgbSyncEngine.bindDeviceGameLinkage(dev.id, { gameId, enabled: nextEnabled });
    const meta = getGameBadgeMeta(gameId);
    if (nextEnabled) {
      addToast?.({
        message: res?.clearedGifOverlay
          ? `已将「${meta.label}」绑定到「${dev.name}」置顶层，并自动关闭冲突的 GIF 置顶`
          : `已将「${meta.label}」绑定到「${dev.name}」置顶层`,
        type: 'success',
      });
    } else {
      addToast?.({ message: `已从「${dev.name}」解绑「${meta.label}」`, type: 'info' });
    }
  };

  const configureGame = async (patch, successMsg = '') => {
    if (busy) return;
    setBusy(true);
    try {
      const st = await window.electronAPI?.gameLinkConfigure?.(patch);
      if (st) setGameLinkStatus?.(st);
      if (successMsg) addToast?.({ message: successMsg, type: 'success' });
    } catch (err) {
      addToast?.({ message: err?.message || '更新游戏联动配置失败', type: 'warning' });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePort = async (gameId) => {
    const raw = Number(portDrafts[gameId]);
    if (!Number.isInteger(raw) || raw < 1024 || raw > 65535) {
      addToast?.({ message: '端口号须在 1024 ~ 65535 之间', type: 'warning' });
      return;
    }
    await configureGame({ [`${gameId}Port`]: raw }, `已保存 ${officialMeta.label} 端口 ${raw}`);
  };

  const curStatus = gameLinkStatus?.[officialMeta.id] || {};
  const curBinding = {
    ...(defaultBindings[officialMeta.id] || {}),
    ...(gameLinkBindings?.[officialMeta.id] || {}),
  };
  const curSafeDraft = safeDrafts[safeMeta.id] || {
    mode: safeMeta.defaultMode || 'hybrid',
    primaryColor: safeMeta.primaryColor || '#22D3EE',
    accentColor: safeMeta.accentColor || '#A855F7',
    intensity: 88,
  };

  return (
    <div
      data-testid="rgb-sync-game-linkage-card"
      className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
          <Gamepad2 className="w-3.5 h-3.5 text-[var(--accent-color)]" />
          <span>游戏安全联动</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="w-3 h-3" />
          <span>零读/写内存</span>
        </span>
      </div>

      <div data-testid="rgb-sync-game-selector" className="space-y-2">
        {/* 绑定目标设备选择栏（必须先选中设备再绑定游戏置顶层） */}
        <div
          data-testid="rgb-sync-game-target-device"
          className="rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="text-[var(--text-secondary)] font-medium">绑定目标设备</span>
            <span className="text-[var(--text-muted)] truncate">
              {targetDevice ? `已选中：${targetDevice.name}` : '请先选中一台设备'}
            </span>
          </div>
          {devices.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {devices.map((dev) => {
                const isTarget = targetDevice?.id === dev.id;
                const badgeCount = Array.isArray(dev.gameBadges) ? dev.gameBadges.length : 0;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    data-testid={`rgb-sync-game-target-${dev.id}`}
                    onClick={() => onSelectDevice?.(dev.id)}
                    className={`h-6 px-2 rounded-full border text-[10px] inline-flex items-center gap-1 cursor-pointer transition-colors max-w-full ${
                      isTarget
                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-medium'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate max-w-[120px]">{dev.name}</span>
                    {badgeCount > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: dev.gameBadges[0].color || '#F97316' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-[10px] text-[var(--text-muted)]">暂无可绑定设备</div>
          )}
          {targetDevice?.gifOverlayEnabled && (
            <div className="text-[9.5px] text-amber-600 dark:text-amber-400 leading-snug">
              当前设备已开启 GIF 置顶，绑定游戏联动将自动关闭 GIF 置顶避免冲突。
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>官方公开遥测接口（可多选同时开）</span>
            <span className="font-mono tabular-nums">{activeCount}/5 已启</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {OFFICIAL_GAME_CATALOG.map((g) => {
              const isSelected = selectedKind === 'official' && selectedGameId === g.id;
              const isBoundHere = targetBoundIds.includes(g.id);
              const badgeColor = g.badgeColor || '#F97316';
              return (
                <button
                  key={g.id}
                  type="button"
                  data-testid={`rgb-sync-game-pick-${g.id}`}
                  onClick={() => {
                    setSelectedKind('official');
                    setSelectedGameId(g.id);
                  }}
                  style={isBoundHere && !isSelected ? { borderColor: badgeColor } : undefined}
                  className={`h-7 px-1.5 rounded-[var(--radius-control)] border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors truncate ${
                    isSelected
                      ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent'
                      : 'bg-[var(--surface-card)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: badgeColor,
                      opacity: isBoundHere || isSelected ? 1 : 0.45,
                    }}
                  />
                  <span className="truncate">{g.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[10px] text-[var(--text-muted)]">
            反作弊友好 · 纯声光 / 屏光方案（绑定到所选设备）
          </div>
          <div className="grid grid-cols-4 gap-1">
            {GAME_REACTIVE_PRESETS.map((gp) => {
              const isSelected = selectedKind === 'safe' && selectedGameId === gp.id;
              const isBoundHere = Boolean(targetBoundSafe && targetBoundSafe.id === gp.id);
              const badgeColor = gp.badgeColor || gp.primaryColor || '#38BDF8';
              return (
                <button
                  key={gp.id}
                  type="button"
                  data-testid={`rgb-sync-game-safe-pick-${gp.id}`}
                  onClick={() => {
                    setSelectedKind('safe');
                    setSelectedGameId(gp.id);
                  }}
                  title={gp.description}
                  style={isBoundHere && !isSelected ? { borderColor: badgeColor } : undefined}
                  className={`h-6 px-1 rounded-[var(--radius-control)] border text-[10px] font-medium truncate inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                      : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: badgeColor, opacity: isBoundHere || isSelected ? 1 : 0.45 }}
                  />
                  <span className="truncate">{gp.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div
        data-testid="rgb-sync-game-config-panel"
        className="rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-2.5 space-y-2.5"
      >
        {selectedKind === 'official' ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                    {officialMeta.label}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[9px] font-mono text-[var(--text-muted)] shrink-0">
                    {officialMeta.protocol}
                  </span>
                </div>
                <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
                  {curStatus.connected || curStatus.active
                    ? '已连入对局实时数据'
                    : curStatus.enabled
                      ? `等待游戏连接 · 127.0.0.1:${curStatus.port || officialMeta.defaultPort}`
                      : `已关闭 · 仅监听 127.0.0.1:${curStatus.port || officialMeta.defaultPort}`}
                </div>
              </div>
              <Switch
                data-testid={`rgb-sync-game-toggle-${officialMeta.id}`}
                checked={Boolean(curStatus.enabled)}
                disabled={busy}
                onChange={(checked) => configureGame({ [`${officialMeta.id}Enabled`]: checked })}
                aria-label={`开启 ${officialMeta.label} 官方联动`}
              />
            </div>

            <button
              type="button"
              data-testid={`rgb-sync-game-bind-btn-${officialMeta.id}`}
              onClick={() => handleToggleBindOfficial(officialMeta.id, !isOfficialBound)}
              style={
                isOfficialBound
                  ? {
                      borderColor: officialMeta.badgeColor || '#F97316',
                      backgroundColor: `${officialMeta.badgeColor || '#F97316'}1F`,
                      color: officialMeta.badgeColor || '#F97316',
                    }
                  : undefined
              }
              className={`w-full h-7 rounded-[var(--radius-control)] border text-[10.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isOfficialBound
                  ? ''
                  : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)]/50'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: officialMeta.badgeColor || '#F97316' }}
              />
              <span>
                {isOfficialBound
                  ? `已绑定「${targetDevice?.name}」（点击解绑）`
                  : targetDevice
                    ? `绑定到「${targetDevice.name}」置顶层`
                    : '请先选中要绑定的设备'}
              </span>
            </button>

            {officialMeta.id === 'lol' ? (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
                <span className="text-[10px] text-[var(--text-secondary)]">轮询频率</span>
                <div className="flex items-center gap-1">
                  {[500, 1000, 1500].map((ms) => {
                    const active = (curStatus.pollMs || 1000) === ms;
                    return (
                      <button
                        key={ms}
                        type="button"
                        disabled={busy}
                        onClick={() => configureGame({ lolPollMs: ms })}
                        className={`px-2 h-6 rounded-[5px] text-[10px] font-mono cursor-pointer ${
                          active
                            ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                            : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {ms}ms
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-[var(--text-secondary)] shrink-0">回环端口</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={portDrafts[officialMeta.id] ?? ''}
                    onChange={(e) =>
                      setPortDrafts((prev) => ({
                        ...prev,
                        [officialMeta.id]: e.target.value.replace(/[^\d]/g, '').slice(0, 5),
                      }))
                    }
                    className="w-20 h-6 px-2 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10.5px] font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSavePort(officialMeta.id)}
                    className="h-6 px-2 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer"
                  >
                    保存端口
                  </button>
                </div>

                {officialMeta.id === 'cs2' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const res = await window.electronAPI?.gameLinkInstallCs2?.();
                        if (res?.status) setGameLinkStatus?.(res.status);
                        addToast?.({
                          message: res?.ok
                            ? '已写入 CS2 官方 GSI 配置，重启游戏生效'
                            : res?.error || '未找到 CS2 目录',
                          type: res?.ok ? 'success' : 'warning',
                        });
                      }}
                      className="flex-1 h-6 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer"
                    >
                      {curStatus.installed ? '更新 GSI 配置' : '安装到 CS2'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || !curStatus.installed}
                      onClick={async () => {
                        const res = await window.electronAPI?.gameLinkRemoveCs2?.();
                        if (res?.status) setGameLinkStatus?.(res.status);
                        addToast?.({
                          message: res?.removed ? '已移除 CS2 GSI 配置' : '未发现已安装配置',
                          type: 'info',
                        });
                      }}
                      className="h-6 px-2.5 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer disabled:opacity-45"
                    >
                      移除
                    </button>
                  </div>
                )}

                {officialMeta.id === 'dota2' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const res = await window.electronAPI?.gameLinkInstallDota2?.();
                        if (res?.status) setGameLinkStatus?.(res.status);
                        addToast?.({
                          message: res?.ok
                            ? '已写入 Dota 2 GSI 配置，请在 Steam 启动项添加 -gamestateintegration'
                            : res?.error || '未找到 Dota 2 目录',
                          type: res?.ok ? 'success' : 'warning',
                        });
                      }}
                      className="flex-1 h-6 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer"
                    >
                      {curStatus.installed ? '更新 GSI 配置' : '安装到 Dota 2'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyPlainText?.('-gamestateintegration', '已复制 Steam 启动项参数')
                      }
                      title="复制 -gamestateintegration"
                      className="h-6 px-2 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-secondary)] inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Copy className="w-2.5 h-2.5" />
                      <span>启动项</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy || !curStatus.installed}
                      onClick={async () => {
                        const res = await window.electronAPI?.gameLinkRemoveDota2?.();
                        if (res?.status) setGameLinkStatus?.(res.status);
                        addToast?.({
                          message: res?.removed ? '已移除 Dota 2 GSI 配置' : '未发现已安装配置',
                          type: 'info',
                        });
                      }}
                      className="h-6 px-2 rounded-[5px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer disabled:opacity-45"
                    >
                      移除
                    </button>
                  </div>
                )}

                {officialMeta.id === 'forza' && (
                  <div className="text-[9.5px] text-[var(--text-muted)] leading-relaxed">
                    游戏设置 → HUD 与游戏性 → 数据输出 → 打开，IP 填 127.0.0.1，端口与上方保持一致。
                  </div>
                )}

                {officialMeta.id === 'warthunder' && (
                  <div className="text-[9.5px] text-[var(--text-muted)] leading-relaxed">
                    免安装：战争雷霆运行期间自动开放官方本地 HTTP 接口（默认 8111 端口）。
                  </div>
                )}

                {officialMeta.id === 'ets2' && (
                  <div className="text-[9.5px] text-[var(--text-muted)] leading-relaxed">
                    配合开源 scs-sdk-plugin（MIT）与本地遥测服务使用（默认 127.0.0.1:25555/api/ets2/telemetry），零内存读写。
                  </div>
                )}
              </div>
            )}

            <div
              data-testid="rgb-sync-game-event-mappings"
              className="space-y-1.5 pt-1.5 border-t border-[var(--border-hairline)]"
            >
              <div className="text-[10px] font-medium text-[var(--text-secondary)]">
                事件灯效映射（可单独开关与配色）
              </div>
              <div className="space-y-1">
                {officialMeta.events.map((ev) => {
                  const enabled = curBinding[ev.key] !== false;
                  const activeColor = ev.colorKey ? curBinding[ev.colorKey] : null;
                  return (
                    <div
                      key={ev.key}
                      className="flex items-center justify-between gap-2 py-0.5"
                    >
                      <span className="text-[10.5px] text-[var(--text-primary)] truncate">
                        {ev.label}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {ev.colorKey && (
                          <div className="flex items-center gap-0.5">
                            {EVENT_COLOR_SWATCHES.slice(0, 5).map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                title={hex}
                                onClick={() =>
                                  rgbSyncEngine.updateGameLinkBinding(officialMeta.id, {
                                    [ev.colorKey]: hex,
                                  })
                                }
                                style={{ backgroundColor: hex }}
                                className={`w-3 h-3 rounded-full border cursor-pointer transition-transform ${
                                  String(activeColor).toUpperCase() === hex.toUpperCase()
                                    ? 'border-[var(--text-primary)] scale-115 ring-1 ring-[var(--accent-color)]/60'
                                    : 'border-black/25 opacity-75 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                        <Switch
                          checked={enabled}
                          onChange={(checked) =>
                            rgbSyncEngine.updateGameLinkBinding(officialMeta.id, {
                              [ev.key]: checked,
                            })
                          }
                          aria-label={`${ev.label}开关`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-testid="rgb-sync-game-demo-btn"
              onClick={() => {
                if (gameDemoActive === officialMeta.id) {
                  rgbSyncEngine.stopGameDemo();
                  addToast?.({ message: '已停止游戏联动模拟', type: 'info' });
                } else {
                  if (targetDevice && !isOfficialBound) {
                    if (!targetDevice.isSimulated) {
                      stopPersistentGifStream(targetDevice.deviceKey || targetDevice.id, { skipRelease: false });
                    }
                    rgbSyncEngine.bindDeviceGameLinkage(targetDevice.id, {
                      gameId: officialMeta.id,
                      enabled: true,
                    });
                  }
                  rgbSyncEngine.startGameDemo(officialMeta.id);
                  addToast?.({
                    message: targetDevice
                      ? `已在「${targetDevice.name}」开启 25 秒「${officialMeta.label} 模拟一局」`
                      : `开始 25 秒「${officialMeta.label} 模拟一局」灯效演练（绑定设备后生效）`,
                    type: 'success',
                  });
                }
              }}
              className={`w-full h-7 rounded-[var(--radius-control)] text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                gameDemoActive === officialMeta.id
                  ? 'bg-rose-500 text-white'
                  : 'bg-[var(--text-primary)] text-[var(--surface-card)]'
              }`}
            >
              <Play className="w-3 h-3" />
              <span>
                {gameDemoActive === officialMeta.id
                  ? `停止「${officialMeta.shortLabel}」模拟`
                  : `模拟「${officialMeta.shortLabel}」一局 (25s)`}
              </span>
            </button>
          </>
        ) : (
          <>
            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                  {safeMeta.label}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9px] font-medium shrink-0">
                  纯声光 / 屏光安全方案
                </span>
              </div>
              <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                {safeMeta.description}。该游戏未开放官方遥测接口，本方案绝不读/写内存或注入 DLL，完全避免触发反作弊。
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-[var(--text-secondary)]">联动模式</span>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { id: 'audio', label: '声光律动' },
                  { id: 'screen', label: '屏光采样' },
                  { id: 'hybrid', label: '双层混合' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      setSafeDrafts((prev) => ({
                        ...prev,
                        [safeMeta.id]: { ...curSafeDraft, mode: m.id },
                      }))
                    }
                    className={`h-6 rounded-[5px] text-[10px] font-medium cursor-pointer ${
                      curSafeDraft.mode === m.id
                        ? 'bg-[var(--text-primary)] text-[var(--surface-card)]'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)]">主色调</span>
                <div className="flex flex-wrap gap-1">
                  {SAFE_PALETTE_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setSafeDrafts((prev) => ({
                          ...prev,
                          [safeMeta.id]: { ...curSafeDraft, primaryColor: hex },
                        }))
                      }
                      style={{ backgroundColor: hex }}
                      className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                        curSafeDraft.primaryColor.toUpperCase() === hex.toUpperCase()
                          ? 'border-[var(--text-primary)] scale-115'
                          : 'border-black/20 opacity-80'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)]">点缀色</span>
                <div className="flex flex-wrap gap-1">
                  {SAFE_PALETTE_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setSafeDrafts((prev) => ({
                          ...prev,
                          [safeMeta.id]: { ...curSafeDraft, accentColor: hex },
                        }))
                      }
                      style={{ backgroundColor: hex }}
                      className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                        curSafeDraft.accentColor.toUpperCase() === hex.toUpperCase()
                          ? 'border-[var(--text-primary)] scale-115'
                          : 'border-black/20 opacity-80'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-[var(--text-secondary)]">
                <span>联动亮度强度</span>
                <span className="font-mono tabular-nums">{curSafeDraft.intensity}%</span>
              </div>
              <Slider
                min={30}
                max={100}
                step={2}
                value={curSafeDraft.intensity}
                onChange={(val) =>
                  setSafeDrafts((prev) => ({
                    ...prev,
                    [safeMeta.id]: { ...curSafeDraft, intensity: Number(val) },
                  }))
                }
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="rgb-sync-apply-game-preset-btn"
                onClick={() => {
                  const dev = ensureTargetDeviceOrWarn();
                  if (!dev) return;
                  if (!dev.isSimulated) {
                    stopPersistentGifStream(dev.deviceKey || dev.id, { skipRelease: false });
                  }
                  const layers = buildCustomizedSafeLayers(
                    safeMeta,
                    curSafeDraft.mode,
                    curSafeDraft.primaryColor,
                    curSafeDraft.accentColor,
                    curSafeDraft.intensity
                  );
                  const res = rgbSyncEngine.bindDeviceGameLinkage(dev.id, {
                    safeGame: {
                      id: safeMeta.id,
                      label: safeMeta.label,
                      color: curSafeDraft.primaryColor || safeMeta.badgeColor || '#F97316',
                      mode: curSafeDraft.mode,
                      primaryColor: curSafeDraft.primaryColor,
                      accentColor: curSafeDraft.accentColor,
                      intensity: curSafeDraft.intensity,
                      layers,
                    },
                  });
                  addToast?.({
                    message: res?.clearedGifOverlay
                      ? `已将「${safeMeta.label}」绑定到「${dev.name}」，并自动关闭 GIF 置顶`
                      : `已将「${safeMeta.label}」绑定到「${dev.name}」置顶层（不覆盖全局画布）`,
                    type: 'success',
                  });
                }}
                className="flex-1 h-7 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[10.5px] font-semibold cursor-pointer hover:opacity-92 transition-opacity"
              >
                {targetDevice
                  ? `绑定「${safeMeta.label}」到「${targetDevice.name}」`
                  : `绑定「${safeMeta.label}」到所选设备`}
              </button>
              {isSafeBound && targetDevice && (
                <button
                  type="button"
                  onClick={() => {
                    rgbSyncEngine.bindDeviceGameLinkage(targetDevice.id, { safeGame: null });
                    addToast?.({
                      message: `已从「${targetDevice.name}」解绑「${safeMeta.label}」`,
                      type: 'info',
                    });
                  }}
                  className="h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                >
                  解绑
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
