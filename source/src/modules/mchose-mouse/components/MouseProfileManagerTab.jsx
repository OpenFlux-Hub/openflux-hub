import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers,
  Download,
  Upload,
  Plus,
  Edit3,
  Check,
  X,
  Trash2,
  Copy,
  Send,
  Search,
  AlertTriangle,
  Crosshair,
  Zap,
  MousePointerClick,
} from 'lucide-react';
import { Badge, Button, Modal } from '../../../ui-kit/index.js';
import { useI18n, useToast } from '../ui/LocalHostBridge.jsx';

function readStorageJson(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, val) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // 忽略本地存储配额限制
  }
}

function getDefaultSlotName(idx) {
  const defaults = ['配置一', '配置二', '配置三', '配置四'];
  return defaults[idx] || `配置 ${idx + 1}`;
}

export default function MouseProfileManagerTab({
  modelId = 'a5-v3-ultra-plus',
  deviceName = 'MCHOSE A5 V3 Ultra+',
  profileNames = {},
  activeProfile = 0,
  profileCount = 4,
  dpiConfig = null,
  sensorConfig = null,
  buttonMappings = {},
  powerConfig = null,
  isBusy = false,
  onSwitchProfile,
  onRenameProfile,
  onApplySnapshot,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();

  const safeStorageId = String(modelId || deviceName || 'mchose-mouse')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');
  const localProfilesKey = `mchose_mouse_local_profiles_${safeStorageId}`;

  const [localProfiles, setLocalProfiles] = useState(() => readStorageJson(localProfilesKey, []));
  const [editingSlotIdx, setEditingSlotIdx] = useState(null);
  const [editingSlotName, setEditingSlotName] = useState('');
  const [editingLocalId, setEditingLocalId] = useState(null);
  const [editingLocalName, setEditingLocalName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteLocal, setPendingDeleteLocal] = useState(null);
  const [pendingApplyLocal, setPendingApplyLocal] = useState(null);
  const [selectedTargetSlotIdx, setSelectedTargetSlotIdx] = useState(activeProfile);

  const fileInputRef = useRef(null);

  useEffect(() => {
    setLocalProfiles(readStorageJson(localProfilesKey, []));
  }, [localProfilesKey]);

  const slotCount = Math.max(1, Math.min(4, Number(profileCount) || 4));
  const slotIndices = useMemo(
    () => Array.from({ length: slotCount }, (_, i) => i),
    [slotCount]
  );

  const activeStage = useMemo(() => {
    const stages = Array.isArray(dpiConfig?.stages) ? dpiConfig.stages : [];
    const idx = Math.max(0, Math.min(stages.length - 1, Number(dpiConfig?.activeIndex ?? 0)));
    return stages[idx] || { x: 1600, y: 1600 };
  }, [dpiConfig]);

  const activeDpi = activeStage?.x ?? 1600;
  const currentPolling = Number(sensorConfig?.pollingRate ?? 1000);
  const currentLod = Number(sensorConfig?.lodMm ?? 1.0);

  const getSlotTitle = (idx) => {
    const raw = String(profileNames?.[idx] ?? '').trim();
    return raw || getDefaultSlotName(idx);
  };

  const buildCurrentSnapshot = (customName = null) => ({
    id: `mchose_mouse_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    format: 'openflux-mchose-mouse-profile-v1',
    name: customName || `${getSlotTitle(activeProfile)} · 备份`,
    updatedAt: new Date().toISOString(),
    deviceName,
    dpiConfig,
    sensorConfig,
    buttonMappings,
    powerConfig,
  });

  const persistLocalProfiles = (nextList) => {
    setLocalProfiles(nextList);
    writeStorageJson(localProfilesKey, nextList);
  };

  const handleSaveCurrentToLocal = () => {
    const snap = buildCurrentSnapshot(`${getSlotTitle(activeProfile)} (${localProfiles.length + 1})`);
    persistLocalProfiles([snap, ...localProfiles]);
    addToast({ message: '已将当前鼠标参数保存至本地配置库', type: 'success' });
  };

  const handleBackupSlot = (idx) => {
    const snap = buildCurrentSnapshot(`${getSlotTitle(idx)} · 槽位备份`);
    persistLocalProfiles([snap, ...localProfiles]);
    addToast({ message: `已备份 ${getSlotTitle(idx)} 至本地配置库`, type: 'success' });
  };

  const handleExportJson = (payload, filenameBase) => {
    try {
      const data = {
        format: 'openflux-mchose-mouse-profile-v1',
        exportedAt: new Date().toISOString(),
        deviceName,
        ...payload,
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${String(filenameBase || 'mchose-mouse-profile').replace(/[\\/:*?"<>|]/g, '_')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast({ message: '已导出 JSON 配置文件', type: 'success' });
    } catch {
      addToast({ message: '导出 JSON 配置文件失败', type: 'error' });
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid JSON');
      }
      const imported = {
        id: `mchose_mouse_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        format: 'openflux-mchose-mouse-profile-v1',
        name: String(parsed.name || file.name.replace(/\.json$/i, '') || '导入方案').trim(),
        updatedAt: new Date().toISOString(),
        deviceName: parsed.deviceName || deviceName,
        dpiConfig: parsed.dpiConfig || dpiConfig,
        sensorConfig: parsed.sensorConfig || sensorConfig,
        buttonMappings: parsed.buttonMappings || buttonMappings,
        powerConfig: parsed.powerConfig || powerConfig,
      };
      persistLocalProfiles([imported, ...localProfiles]);
      addToast({ message: `已导入方案「${imported.name}」至本地配置库`, type: 'success' });
    } catch {
      addToast({ message: '导入失败：请确认选择的是有效的 JSON 鼠标配置文件', type: 'error' });
    }
  };

  const commitSlotRename = (idx) => {
    const nextTitle = editingSlotName.trim() || getDefaultSlotName(idx);
    onRenameProfile?.(idx, nextTitle);
    setEditingSlotIdx(null);
    setEditingSlotName('');
    addToast({ message: `已重命名板载槽位 P${idx + 1}`, type: 'success' });
  };

  const commitLocalRename = (id) => {
    const nextTitle = editingLocalName.trim();
    if (!nextTitle) {
      setEditingLocalId(null);
      return;
    }
    persistLocalProfiles(
      localProfiles.map((item) =>
        item.id === id ? { ...item, name: nextTitle, updatedAt: new Date().toISOString() } : item
      )
    );
    setEditingLocalId(null);
    setEditingLocalName('');
  };

  const filteredLocalProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return localProfiles;
    return localProfiles.filter((item) => String(item?.name || '').toLowerCase().includes(q));
  }, [localProfiles, searchQuery]);

  const formatRate = (rate) => {
    const num = Number(rate || 1000);
    return num >= 1000 ? `${num / 1000}KHz` : `${num}Hz`;
  };

  return (
    <div data-testid="mouse-profile-manager-tab" className="space-y-3 pb-2">
      {/* 顶部标题栏与快捷操作 */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Layers className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
            <h2 className="text-[15px] font-semibold font-title text-[var(--text-primary)]">
              {t('mouse.profileManagerTitle', '板载配置管理')}
            </h2>
            <Badge variant="accent" size="sm" className="font-mono tabular-nums">
              P{activeProfile + 1} / {slotCount}
            </Badge>
          </div>
          <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
            管理 {deviceName} 的 {slotCount} 组硬件板载槽位与本地 JSON 方案库，切换槽位即时写入硬件生效
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            icon={<Upload className="w-3.5 h-3.5" />}
          >
            导入 JSON 方案
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSaveCurrentToLocal}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            保存当前方案至本地库
          </Button>
        </div>
      </section>

      {/* 板载槽位矩阵 (P1 - P4) */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-[13.5px] font-semibold font-title text-[var(--text-primary)]">
            硬件板载槽位
          </div>
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            支持重命名、备份与导出
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {slotIndices.map((idx) => {
            const isAct = activeProfile === idx;
            const slotTitle = getSlotTitle(idx);
            const isEditing = editingSlotIdx === idx;

            return (
              <div
                key={idx}
                data-testid={`mouse-profile-slot-${idx}`}
                className={`p-3.5 rounded-[var(--radius-in-panel-12,12px)] border flex flex-col justify-between gap-3 transition-colors ${
                  isAct
                    ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 hover:border-[var(--accent-color)]/45'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-full ${
                        isAct
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}
                    >
                      #{idx + 1} · P{idx + 1}
                    </span>
                    {isAct ? (
                      <Badge variant="success" size="sm" dot={true}>
                        当前生效
                      </Badge>
                    ) : (
                      <span className="text-[10.5px] text-[var(--text-muted)]">待机槽位</span>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={editingSlotName}
                        onChange={(e) => setEditingSlotName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitSlotRename(idx);
                          if (e.key === 'Escape') {
                            setEditingSlotIdx(null);
                            setEditingSlotName('');
                          }
                        }}
                        maxLength={24}
                        className="flex-1 min-w-0 px-2 py-1 text-xs rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)] border border-[var(--accent-color)] text-[var(--text-primary)] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitSlotRename(idx)}
                        className="af-press p-1 rounded bg-[var(--accent-color)] text-[var(--accent-text)] cursor-pointer"
                        aria-label="确认重命名"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSlotIdx(null);
                          setEditingSlotName('');
                        }}
                        className="af-press p-1 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] cursor-pointer"
                        aria-label="取消重命名"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                        {slotTitle}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSlotIdx(idx);
                          setEditingSlotName(slotTitle);
                        }}
                        title="重命名槽位"
                        className="af-press p-1 rounded-[var(--radius-in-control-4,8px)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* 参数摘要（当前生效槽位实时反映当前硬件数值） */}
                  <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-mono tabular-nums">
                    <div className="px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)]">
                      <div className="text-[9.5px] text-[var(--text-muted)]">DPI</div>
                      <div className="font-semibold text-[var(--text-primary)] truncate">
                        {isAct ? activeDpi : '--'}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)]">
                      <div className="text-[9.5px] text-[var(--text-muted)]">回报率</div>
                      <div className="font-semibold text-[var(--text-primary)] truncate">
                        {isAct ? formatRate(currentPolling) : '--'}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)]">
                      <div className="text-[9.5px] text-[var(--text-muted)]">LOD</div>
                      <div className="font-semibold text-[var(--text-primary)] truncate">
                        {isAct ? `${currentLod.toFixed(1)}mm` : '--'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
                  {isAct ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleBackupSlot(idx)}
                      icon={<Copy className="w-3 h-3" />}
                      className="flex-1"
                    >
                      备份到本地
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => onSwitchProfile?.(idx)}
                      className="flex-1"
                    >
                      切换生效
                    </Button>
                  )}
                  <button
                    type="button"
                    disabled={!isAct}
                    title={isAct ? '导出当前槽位 JSON' : '请先切换至此槽位后导出'}
                    onClick={() =>
                      isAct &&
                      handleExportJson(
                        buildCurrentSnapshot(slotTitle),
                        `${deviceName}-P${idx + 1}-${slotTitle}`
                      )
                    }
                    className="af-press p-1.5 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 本地配置方案库 */}
      <section
        data-glass="panel"
        className="af-lg-panel af-squircle rounded-[var(--radius-panel)] p-4 border border-[var(--border-hairline)] bg-[var(--surface-glass-card,var(--surface-card))] space-y-3"
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-semibold font-title text-[var(--text-primary)]">
              本地方案库
            </span>
            <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
              {localProfiles.length}
            </Badge>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索本地鼠标方案..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]"
            />
          </div>
        </div>

        {filteredLocalProfiles.length === 0 ? (
          <div className="rounded-[var(--radius-in-panel-12,12px)] border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/40 py-8 px-4 text-center space-y-2">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              {searchQuery ? '未找到匹配的本地方案' : '本地配置库暂无方案'}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              可将当前鼠标的 DPI、回报率、静默高度与按键映射保存至本地，方便随时切换或分享给其他玩家
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {filteredLocalProfiles.map((item) => {
              const isEditing = editingLocalId === item.id;
              const stageIdx = Math.max(0, Number(item.dpiConfig?.activeIndex ?? 0));
              const itemDpi = item.dpiConfig?.stages?.[stageIdx]?.x ?? item.dpiConfig?.stages?.[0]?.x ?? '--';
              const itemRate = item.sensorConfig?.pollingRate
                ? formatRate(item.sensorConfig.pollingRate)
                : '--';
              const btnCount = item.buttonMappings ? Object.keys(item.buttonMappings).length : 0;

              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-[var(--radius-in-panel-12,12px)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <input
                            type="text"
                            autoFocus
                            value={editingLocalName}
                            onChange={(e) => setEditingLocalName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitLocalRename(item.id);
                              if (e.key === 'Escape') {
                                setEditingLocalId(null);
                                setEditingLocalName('');
                              }
                            }}
                            maxLength={32}
                            className="flex-1 min-w-0 px-2 py-1 text-xs rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)] border border-[var(--accent-color)] text-[var(--text-primary)] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitLocalRename(item.id)}
                            className="af-press p-1 rounded bg-[var(--accent-color)] text-[var(--accent-text)] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                            {item.name}
                          </div>
                          <div className="text-[10.5px] font-mono text-[var(--text-muted)] mt-0.5">
                            {item.updatedAt
                              ? new Date(item.updatedAt).toLocaleString('zh-CN', {
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '--'}
                          </div>
                        </div>
                      )}

                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLocalId(item.id);
                            setEditingLocalName(item.name || '');
                          }}
                          className="af-press p-1 rounded-[var(--radius-in-control-4,8px)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] cursor-pointer shrink-0"
                          title="重命名方案"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-[10.5px] font-mono tabular-nums text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                        <Crosshair className="w-3 h-3 text-[var(--accent-color)]" />
                        <span>{itemDpi} DPI</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                        <Zap className="w-3 h-3 text-[var(--accent-color)]" />
                        <span>{itemRate}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)]">
                        <MousePointerClick className="w-3 h-3 text-[var(--accent-color)]" />
                        <span>{btnCount} 键自定义</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)]">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isBusy}
                      icon={<Send className="w-3 h-3" />}
                      onClick={() => {
                        setSelectedTargetSlotIdx(activeProfile);
                        setPendingApplyLocal(item);
                      }}
                      className="flex-1"
                    >
                      写入板载
                    </Button>
                    <button
                      type="button"
                      title="导出 JSON"
                      onClick={() => handleExportJson(item, `${deviceName}-${item.name}`)}
                      className="af-press p-1.5 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="删除方案"
                      onClick={() => setPendingDeleteLocal(item)}
                      className="af-press p-1.5 rounded-[var(--radius-in-control-4,8px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 写入板载确认弹窗 */}
      <Modal
        open={Boolean(pendingApplyLocal)}
        onClose={() => setPendingApplyLocal(null)}
        title="将本地方案写入硬件板载槽位"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            选择目标板载槽位，将「{pendingApplyLocal?.name}」的 DPI、回报率、静默高度与按键映射写入生效：
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {slotIndices.map((idx) => {
              const isSelected = selectedTargetSlotIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedTargetSlotIdx(idx)}
                  className={`af-press py-2 rounded-[var(--radius-in-control-4,8px)] border text-xs font-mono font-semibold cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  P{idx + 1}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPendingApplyLocal(null)}>
              取消
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isBusy}
              onClick={async () => {
                const snap = pendingApplyLocal;
                const slot = selectedTargetSlotIdx;
                setPendingApplyLocal(null);
                if (snap) {
                  await onApplySnapshot?.(snap, slot);
                }
              }}
            >
              确认写入 P{selectedTargetSlotIdx + 1}
            </Button>
          </div>
        </div>
      </Modal>

      {/* 删除本地方案确认弹窗（严禁原生 confirm） */}
      <Modal
        open={Boolean(pendingDeleteLocal)}
        onClose={() => setPendingDeleteLocal(null)}
        title="确认删除本地方案"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              确定要从本地配置库删除「{pendingDeleteLocal?.name}」吗？此操作不会影响硬件当前生效的板载槽位。
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPendingDeleteLocal(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                const targetId = pendingDeleteLocal?.id;
                setPendingDeleteLocal(null);
                if (targetId) {
                  persistLocalProfiles(localProfiles.filter((item) => item.id !== targetId));
                  addToast({ message: '已删除本地方案', type: 'info' });
                }
              }}
            >
              确认删除
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
