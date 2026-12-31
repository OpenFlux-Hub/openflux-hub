import React, { useState, useRef, useEffect, useContext } from 'react';
import {
  Keyboard,
  Download,
  Upload,
  Plus,
  Edit3,
  Check,
  X,
  Trash2,
  Copy,
  Sliders,
  Send,
  Layers,
  Lightbulb,
} from 'lucide-react';
import {
  useI18n,
  useToast,
  ThemeContext,
  Button,
  Badge,
  Switch,
  Modal,
  HairlineDivider,
} from './LocalHostBridge.jsx';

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
    // 忽略配额限制
  }
}

export default function MchoseProfileManagerTab({
  modelId = 'gt75',
  deviceName = 'MCHOSE GT 75',
  profileSlots = ['Config1', 'Config2', 'Config3'],
  profileSlotIndices = null,
  profileNames = {},
  activeProfile = 0,
  pollingRate = 8000,
  berserkMode = false,
  perfFlags = {},
  keyPerfMap = {},
  mainLight = {},
  sideLight = {},
  sideLight2 = {},
  perKeyColors = {},
  advancedBindings = [],
  isBusy = false,
  onSwitchProfile,
  onRenameProfile,
  onImportSnapshot,
  onReadSlotSnapshot,
}) {
  const { t } = useI18n();
  const { addToast } = useToast();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';

  const localProfilesKey = `mchose_local_profiles_${modelId || 'gt75'}`;
  const slotRemarksKey = `mchose_slot_remarks_${modelId || 'gt75'}`;

  const [localProfiles, setLocalProfiles] = useState(() => readStorageJson(localProfilesKey, []));
  const [slotRemarks, setSlotRemarks] = useState(() => readStorageJson(slotRemarksKey, {}));

  useEffect(() => {
    setLocalProfiles(readStorageJson(localProfilesKey, []));
    setSlotRemarks(readStorageJson(slotRemarksKey, {}));
  }, [localProfilesKey, slotRemarksKey]);

  const [editingSlotIdx, setEditingSlotIdx] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingRemarkKey, setEditingRemarkKey] = useState(null);
  const [editingRemarkText, setEditingRemarkText] = useState('');
  const [editingLocalId, setEditingLocalId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [pendingWriteLocal, setPendingWriteLocal] = useState(null);
  const [selectedTargetSlotIdx, setSelectedTargetSlotIdx] = useState(0);

  const fileInputRef = useRef(null);
  const slotOverrideInputRef = useRef(null);
  const overrideSlotIdxRef = useRef(0);

  const resolveHwIdx = (displayIdx) => {
    if (Array.isArray(profileSlotIndices) && Number.isInteger(profileSlotIndices[displayIdx])) {
      return profileSlotIndices[displayIdx];
    }
    return displayIdx;
  };
  const activeDisplayIdx = (() => {
    for (let i = 0; i < profileSlots.length; i += 1) {
      if (resolveHwIdx(i) === activeProfile) return i;
    }
    return 0;
  })();

  const getSlotTitle = (slotKey, idx) => {
    const raw = String(profileNames?.[slotKey] || '').trim();
    if (!raw || raw.toLowerCase().includes('i18n<') || /^default_profile_\d+$/i.test(raw)) {
      return idx === 0 ? '默认板载' : `默认板载${idx + 1}`;
    }
    return raw;
  };

  const buildCurrentSnapshot = (customName = null, customRemark = '', extraData = null) => ({
    id: `mchose_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    format: 'astraflux-mchose-profile-v1',
    name:
      customName ||
      `${getSlotTitle(profileSlots[activeDisplayIdx], activeDisplayIdx)} (${localProfiles.length + 1})`,
    desc: customRemark || '',
    updatedAt: new Date().toISOString(),
    deviceName,
    pollingRate: extraData?.pollingRate ?? pollingRate,
    berserkMode: extraData?.berserkMode ?? berserkMode,
    perfFlags: extraData?.perfFlags ?? perfFlags,
    mainLight: extraData?.mainLight ?? mainLight,
    sideLight: extraData?.sideLight ?? sideLight,
    sideLight2: extraData?.sideLight2 ?? sideLight2,
    perKeyColors: extraData?.perKeyColors ?? perKeyColors,
    keyPerfMap: extraData?.keyPerfMap ?? keyPerfMap,
    advancedBindings: extraData?.advancedBindings ?? advancedBindings,
  });

  const persistLocalProfiles = (nextList) => {
    setLocalProfiles(nextList);
    writeStorageJson(localProfilesKey, nextList);
  };

  const handleCreateNewLocal = () => {
    const snap = buildCurrentSnapshot();
    const next = [snap, ...localProfiles];
    persistLocalProfiles(next);
    addToast({
      message: t('mchose.profileLocalCreatedToast', '已将当前板载参数保存至本地配置库'),
      type: 'success',
    });
  };

  const loadSlotSnapshot = async (hwIdx) => {
    if (typeof onReadSlotSnapshot === 'function') {
      try {
        const res = await onReadSlotSnapshot(hwIdx);
        if (res && typeof res === 'object') return res;
      } catch {
        addToast({
          message: t('mchose.profileReadSlotFailToast', '读取目标板载槽位失败，请重试'),
          type: 'error',
        });
        return null;
      }
    }
    return {
      pollingRate,
      berserkMode,
      perfFlags,
      mainLight,
      sideLight,
      sideLight2,
      perKeyColors,
      keyPerfMap,
      advancedBindings,
    };
  };

  const handleBackupSlotToLocal = async (slotKey, idx, hwIdx) => {
    const data = await loadSlotSnapshot(hwIdx);
    if (!data) return;
    const title = getSlotTitle(slotKey, idx);
    const snap = buildCurrentSnapshot(`${title} · 备份`, slotRemarks?.[slotKey] || '', data);
    const next = [snap, ...localProfiles];
    persistLocalProfiles(next);
    addToast({
      message: t('mchose.profileLocalCreatedToast', '已将目标板载槽位备份至本地配置库'),
      type: 'success',
    });
  };

  const handleExportSlot = async (slotKey, idx, hwIdx) => {
    const data = await loadSlotSnapshot(hwIdx);
    if (!data) return;
    const slotName = getSlotTitle(slotKey, idx);
    handleExportJson(
      {
        name: slotName,
        desc: slotRemarks?.[slotKey] || '',
        ...data,
      },
      `${deviceName}_P${idx + 1}`
    );
  };

  const handleExportJson = (data, filenameBase) => {
    try {
      const payload = {
        format: 'astraflux-mchose-profile-v1',
        exportedAt: new Date().toISOString(),
        deviceName,
        ...data,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${String(filenameBase || deviceName).replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast({
        message: t('mchose.profileExportedToast', '已导出配置为 JSON 文件'),
        type: 'success',
      });
    } catch {
      addToast({ message: t('mchose.profileExportFailToast', '导出配置失败'), type: 'error' });
    }
  };

  const handleImportToLocalLibrary = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
      const item = {
        ...parsed,
        id: `mchose_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        format: 'astraflux-mchose-profile-v1',
        name: parsed.name || file.name.replace(/\.json$/i, ''),
        updatedAt: new Date().toISOString(),
      };
      persistLocalProfiles([item, ...localProfiles]);
      addToast({
        message: t('mchose.profileLocalImportedToast', '已导入方案至本地配置库'),
        type: 'success',
      });
    } catch {
      addToast({
        message: t('mchose.profileImportInvalidToast', '无效的配置文件'),
        type: 'error',
      });
    }
  };

  const applyLocalProfileToSlot = async (prof, targetHwIdx) => {
    if (targetHwIdx !== activeProfile && typeof onSwitchProfile === 'function') {
      await onSwitchProfile(targetHwIdx);
    }
    if (typeof onImportSnapshot === 'function') {
      await onImportSnapshot(prof, targetHwIdx);
    }
    setPendingWriteLocal(null);
  };

  const handleOverrideSlotFromFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
      const targetHwIdx = overrideSlotIdxRef.current;
      await applyLocalProfileToSlot(parsed, targetHwIdx);
    } catch {
      addToast({
        message: t('mchose.profileImportInvalidToast', '无效的配置文件'),
        type: 'error',
      });
    }
  };

  const handleCommitSlotRename = async (hwIdx) => {
    const clean = editingName.trim();
    setEditingSlotIdx(null);
    if (!clean) return;
    await onRenameProfile?.(hwIdx, clean);
  };

  const handleSaveSlotRemark = (slotKey) => {
    const clean = editingRemarkText.trim();
    const next = { ...slotRemarks, [slotKey]: clean };
    setSlotRemarks(next);
    writeStorageJson(slotRemarksKey, next);
    setEditingRemarkKey(null);
  };

  const handleCommitLocalRename = (profId) => {
    const clean = editingName.trim();
    setEditingLocalId(null);
    if (!clean) return;
    persistLocalProfiles(localProfiles.map((p) => (p.id === profId ? { ...p, name: clean } : p)));
  };

  const handleDeleteLocal = (profId) => {
    persistLocalProfiles(localProfiles.filter((p) => p.id !== profId));
    addToast({ message: t('mchose.profileLocalDeletedToast', '已删除本地方案'), type: 'info' });
  };

  const filteredLocalProfiles = localProfiles.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.desc || '').toLowerCase().includes(q)
    );
  });

  return (
    <div
      data-glass={isLg3 ? 'panel' : undefined}
      className={
        isLg3
          ? 'panel-operation panel-operation-bottom af-lg-panel flex-1 flex flex-col h-full select-none overflow-hidden rounded-[var(--radius-panel)]'
          : 'flex-1 flex flex-col h-full bg-transparent select-none overflow-hidden gap-4'
      }
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImportToLocalLibrary}
        accept=".json"
        className="hidden"
      />
      <input
        type="file"
        ref={slotOverrideInputRef}
        onChange={handleOverrideSlotFromFile}
        accept=".json"
        className="hidden"
      />

      <div
        {...lg3InsetProps}
        data-glass={isLg3 ? undefined : 'panel'}
        className={
          isLg3
            ? 'px-6 pt-4 pb-3 lg3-inset-card flex items-center justify-between shrink-0 gap-3 flex-wrap'
            : 'px-6 py-3.5 af-lg-panel af-squircle rounded-[var(--radius-panel)] border border-[var(--border-hairline)] flex items-center justify-between shrink-0 gap-3 flex-wrap'
        }
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold font-title text-[var(--text-primary)] flex items-center gap-2 flex-wrap">
              <span>{t('profileManager.centerTitle', '键盘配置方案中心')}</span>
              <Badge variant="accent" size="sm" className="font-mono">
                {t('profileManager.onboardAndLocal', '板载 Flash + 本地离线库')}
              </Badge>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              {t(
                'profileManager.centerDesc',
                '板载硬件槽位支持免驱离线使用；本地配置库支持无上限存储各款游戏专属参数'
              )}
            </p>
          </div>
        </div>

        <div {...lg3GroupProps} className={`flex items-center gap-2 shrink-0 ${lg3GroupClass}`}>
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => fileInputRef.current?.click()}
            icon={<Upload className="w-3.5 h-3.5" strokeWidth={1.75} />}
          >
            {t('profileManager.importConfigBtn', '导入配置文件')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={isBusy}
            onClick={handleCreateNewLocal}
            icon={<Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
          >
            {t('profileManager.newLocalBtn', '新建本地方案')}
          </Button>
        </div>
      </div>
      {isLg3 && <HairlineDivider inset={false} />}

      <div
        className={
          isLg3
            ? 'flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-6 p-5 min-h-0 overflow-y-auto'
            : '-mx-2.5 -my-2 px-2.5 py-2 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 overflow-y-auto'
        }
      >
        {/* 左卡：板载槽位 */}
        <div
          data-glass={isLg3 ? undefined : 'panel'}
          className={
            isLg3
              ? 'flex flex-col min-h-0 px-1'
              : 'lg:col-span-6 flex flex-col min-h-0 af-lg-panel af-squircle bg-[var(--surface-glass-card,var(--comp-panel-bg))] border border-[var(--border-hairline)] rounded-[var(--radius-panel)] p-4'
          }
          style={isLg3 ? undefined : { '--squircle-radius': 'var(--radius-panel, 24px)' }}
        >
          <div
            className={`flex items-center justify-between pb-3 ${
              isLg3 ? 'mb-1.5' : 'mb-3 border-b border-[var(--border-hairline)]'
            } shrink-0 gap-2 flex-wrap`}
          >
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {t('profileManager.onboardTitle', '键盘方案')}
                </h3>
                <Badge variant="success" size="sm" className="font-mono tabular-nums">
                  {t('mchose.onboardHardwareSlotsBadge', { count: profileSlots.length })}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t(
                  'profileManager.onboardSubtitle',
                  '自定义或者选择板载系统方案 (脱离驱动在任意电脑均保持生效)'
                )}
              </p>
            </div>

            <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)] bg-[var(--surface-elevated)] px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
              {t('profileManager.currentActive', '当前激活:')}{' '}
              <strong className="text-[var(--accent-color)] font-semibold">
                {t('mchose.onboardSlotShort', { slot: activeDisplayIdx + 1 })}
              </strong>
            </div>
          </div>
          {isLg3 && <HairlineDivider inset={false} className="mb-3" />}

          <div className={`flex-1 ${isLg3 ? 'space-y-1.5' : 'space-y-3'} overflow-y-auto p-1 -m-1`}>
            {profileSlots.map((slotKey, idx) => {
              const hwIdx = resolveHwIdx(idx);
              const isAct = activeProfile === hwIdx;
              const slotName = getSlotTitle(slotKey, idx);
              const slotRemark = slotRemarks?.[slotKey] || '';
              const isEditing = editingSlotIdx === idx;
              const isEditingRemark = editingRemarkKey === slotKey;
              const isDragTarget = dragOverIdx === idx;

              return (
                <React.Fragment key={slotKey}>
                  {isLg3 && idx > 0 && <HairlineDivider inset={false} />}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIdx(idx);
                    }}
                    onDragLeave={() => setDragOverIdx(null)}
                    onDrop={async (e) => {
                      e.preventDefault();
                      setDragOverIdx(null);
                      try {
                        const raw = e.dataTransfer.getData('application/json');
                        if (!raw) return;
                        const prof = JSON.parse(raw);
                        await applyLocalProfileToSlot(prof, hwIdx);
                      } catch {
                        // 忽略非法拖拽载荷
                      }
                    }}
                    onClick={() => {
                      if (!isAct && !isBusy) onSwitchProfile?.(hwIdx);
                    }}
                    {...lg3InsetProps}
                    data-lg3-focal={isLg3 && isAct ? 'true' : undefined}
                    className={
                      isLg3
                        ? `${lg3InsetClass} ${
                            isAct ? 'lg3-focal-inset p-3.5' : 'py-3 px-2.5'
                          } rounded-[18px] transition-colors cursor-pointer ${
                            isDragTarget ? 'ring-2 ring-[var(--accent-color)]' : ''
                          }`
                        : `p-3.5 rounded-[18px] border transition-colors cursor-pointer ${
                            isDragTarget
                              ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]/35'
                              : isAct
                                ? 'border-[var(--accent-color)]/55 bg-[var(--surface-card)] shadow-sm'
                                : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:border-[var(--accent-color)]/45 hover:bg-[var(--surface-card)]'
                          }`
                    }
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                            isAct
                              ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                              : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                          }`}
                        >
                          <Keyboard className="w-5 h-5" strokeWidth={1.75} />
                        </div>

                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div
                              className="flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                autoFocus
                                maxLength={20}
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleCommitSlotRename(hwIdx);
                                  if (e.key === 'Escape') setEditingSlotIdx(null);
                                }}
                                className="px-2 py-0.5 bg-[var(--surface-elevated)] border border-[var(--accent-color)] rounded-[10px] text-xs font-semibold text-[var(--text-primary)] outline-none w-36"
                              />
                              <button
                                type="button"
                                onClick={() => handleCommitSlotRename(hwIdx)}
                                className="text-emerald-500 hover:text-emerald-600 p-0.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSlotIdx(null)}
                                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                {slotName}
                              </span>
                              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                                #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingSlotIdx(idx);
                                  setEditingName(slotName);
                                }}
                                className="text-[11px] font-semibold text-[var(--accent-color)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>{t('profileManager.rename', '重命名')}</span>
                              </button>
                            </div>
                          )}

                          <div className="mt-1" onClick={(e) => e.stopPropagation()}>
                            {isEditingRemark ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingRemarkText}
                                  onChange={(e) => setEditingRemarkText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveSlotRemark(slotKey);
                                    if (e.key === 'Escape') setEditingRemarkKey(null);
                                  }}
                                  placeholder={t('profileManager.inputRemarkPlaceholder', '输入备注 (选填)')}
                                  className="px-2 py-0.5 bg-[var(--surface-elevated)] border border-[var(--accent-color)]/50 rounded-[8px] text-xs text-[var(--text-primary)] outline-none w-40"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveSlotRemark(slotKey)}
                                  className="text-emerald-500 p-0.5 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingRemarkKey(null)}
                                  className="text-[var(--text-muted)] p-0.5 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : slotRemark ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRemarkKey(slotKey);
                                  setEditingRemarkText(slotRemark);
                                }}
                                className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent-color)] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span className="truncate max-w-[200px]">{slotRemark}</span>
                                <Edit3 className="w-3 h-3 opacity-60" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRemarkKey(slotKey);
                                  setEditingRemarkText('');
                                }}
                                className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-color)] cursor-pointer"
                              >
                                {t('profileManager.addRemark', '+ 添加备注')}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div
                        {...lg3GroupProps}
                        className={`flex items-center gap-1.5 shrink-0 ${lg3GroupClass}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isAct && (
                          <span className="px-2.5 py-1 rounded-full bg-[var(--accent-color)] text-[var(--accent-text)] text-xs font-semibold flex items-center gap-1">
                            <Check className="w-3 h-3" strokeWidth={2.5} />
                            <span>{t('profileManager.currentConfigBadge', '当前配置')}</span>
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleExportSlot(slotKey, idx, hwIdx)}
                          className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer disabled:opacity-45"
                          title={t('mchose.profileExportBtn', '导出该板载槽位真实配置')}
                        >
                          <Download className="w-4 h-4" strokeWidth={1.75} />
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            overrideSlotIdxRef.current = hwIdx;
                            slotOverrideInputRef.current?.click();
                          }}
                          className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer disabled:opacity-45"
                          title={t('mchose.profileOverrideSlotTip', '导入 JSON 覆盖此板载槽位')}
                        >
                          <Upload className="w-4 h-4" strokeWidth={1.75} />
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleBackupSlotToLocal(slotKey, idx, hwIdx)}
                          className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer disabled:opacity-45"
                          title={t('profileManager.backupSlotTitle', '备份到右侧本地配置库')}
                        >
                          <Copy className="w-4 h-4" strokeWidth={1.75} />
                        </button>

                        <div className="ml-0.5">
                          <Switch
                            size="sm"
                            checked={isAct}
                            disabled={isBusy}
                            onChange={() => {
                              if (!isAct) onSwitchProfile?.(hwIdx);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          {isLg3 && <HairlineDivider inset={false} className="mt-3 mb-2.5" />}
          <div
            className={`${
              isLg3 ? '' : 'pt-3 mt-3 border-t border-[var(--border-hairline)]'
            } flex items-center justify-between text-xs text-[var(--text-secondary)] shrink-0 gap-2`}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
              <span className="truncate">
                {t('profileManager.dragHintText', '提示：可直接拖拽右侧本地方案覆盖到上方槽位')}
              </span>
            </span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
              {t('profileManager.onboardFlashReady', '板载 Flash 离线就绪')}
            </span>
          </div>
        </div>

        {isLg3 && (
          <HairlineDivider orientation="vertical" inset={false} className="hidden lg:block my-2 shrink-0" />
        )}

        {/* 右卡：本地配置库 */}
        <div
          data-glass={isLg3 ? undefined : 'panel'}
          className={
            isLg3
              ? 'flex flex-col min-h-0 px-1'
              : 'lg:col-span-6 flex flex-col min-h-0 af-lg-panel af-squircle bg-[var(--surface-glass-card,var(--comp-panel-bg))] border border-[var(--border-hairline)] rounded-[var(--radius-panel)] p-4'
          }
          style={isLg3 ? undefined : { '--squircle-radius': 'var(--radius-panel, 24px)' }}
        >
          <div
            className={`flex items-center justify-between pb-3 ${
              isLg3 ? 'mb-1.5' : 'mb-3 border-b border-[var(--border-hairline)]'
            } shrink-0 gap-3`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {t('profileManager.localDbTitle', '本地配置库 (自定义方案)')}
                </h3>
                <Badge variant="accent" size="sm" className="font-mono tabular-nums shrink-0">
                  {t('profileManager.localProfilesCount', { count: localProfiles.length })}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                {t(
                  'profileManager.localDbSubtitle',
                  '先保存在驱动中不占硬件 Flash，需要时一键写入或拖拽至板载生效'
                )}
              </p>
            </div>

            <div className="relative w-40 shrink-0">
              <input
                type="text"
                placeholder={t('profileManager.searchPlaceholder', '搜索本地方案...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-3 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-full text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>
          </div>
          {isLg3 && <HairlineDivider inset={false} className="mb-3" />}

          <div className={`flex-1 ${isLg3 ? 'space-y-1.5' : 'space-y-2.5'} overflow-y-auto p-1 -m-1`}>
            {filteredLocalProfiles.length === 0 ? (
              <div className="h-52 flex flex-col items-center justify-center text-center text-[var(--text-secondary)] space-y-2">
                <Sliders className="w-8 h-8 opacity-40 text-[var(--text-muted)]" strokeWidth={1.5} />
                <p className="text-xs">
                  {t('profileManager.noMatchingProfiles', '暂无符合条件的本地方案')}
                </p>
                <button
                  type="button"
                  onClick={handleCreateNewLocal}
                  className="text-xs text-[var(--accent-color)] hover:underline font-semibold cursor-pointer"
                >
                  {t('profileManager.clickCreateProfile', '点击新建一个本地配置')}
                </button>
              </div>
            ) : (
              filteredLocalProfiles.map((prof, profIdx) => {
                const isEditing = editingLocalId === prof.id;
                return (
                  <React.Fragment key={prof.id}>
                    {isLg3 && profIdx > 0 && <HairlineDivider inset={false} />}
                    <div
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/json', JSON.stringify(prof));
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      {...lg3InsetProps}
                      className={
                        isLg3
                          ? 'lg3-inset-card py-2.5 px-3 rounded-[16px] hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing'
                          : 'p-3 rounded-[18px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/45 hover:bg-[var(--surface-card)] transition-colors flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing'
                      }
                    >
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCommitLocalRename(prof.id);
                                if (e.key === 'Escape') setEditingLocalId(null);
                              }}
                              onBlur={() => handleCommitLocalRename(prof.id)}
                              className="px-2 py-0.5 bg-[var(--surface-card)] border border-[var(--accent-color)] rounded-[10px] text-xs font-semibold w-44 text-[var(--text-primary)] outline-none"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {prof.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLocalId(prof.id);
                                setEditingName(prof.name);
                              }}
                              className="text-[var(--text-muted)] hover:text-[var(--accent-color)] p-0.5 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            {prof.pollingRate && (
                              <Badge variant="neutral" size="sm" className="font-mono text-[10px]">
                                {prof.pollingRate}Hz
                              </Badge>
                            )}
                          </div>
                        )}
                        <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                          {prof.desc ||
                            (prof.updatedAt ? new Date(prof.updatedAt).toLocaleString() : deviceName)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setSelectedTargetSlotIdx(activeProfile);
                            setPendingWriteLocal(prof);
                          }}
                          icon={<Send className="w-3 h-3" />}
                        >
                          {t('mchose.writeToBoardBtn', '写入板载')}
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleExportJson(prof, prof.name)}
                          className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] cursor-pointer"
                          title={t('mchose.profileExportBtn', '导出')}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLocal(prof.id)}
                          className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title={t('common.delete', '删除')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })
            )}
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(pendingWriteLocal)}
        onClose={() => setPendingWriteLocal(null)}
        size="sm"
        title={t('mchose.writeLocalToSlotTitle', '选择写入目标板载槽位')}
      >
        <div className="space-y-4 text-xs">
          <p className="text-[var(--text-secondary)]">
            {t('mchose.writeLocalToSlotDesc', '将本地方案写入所选板载硬件槽位并立即生效：')}{' '}
            <strong className="text-[var(--text-primary)]">{pendingWriteLocal?.name}</strong>
          </p>
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, profileSlots.length))}, minmax(0, 1fr))` }}
          >
            {profileSlots.map((slotKey, idx) => {
              const hwIdx = resolveHwIdx(idx);
              return (
                <button
                  key={slotKey}
                  type="button"
                  onClick={() => setSelectedTargetSlotIdx(hwIdx)}
                  className={`af-press py-2 px-2 rounded-[14px] border text-center cursor-pointer transition-colors ${
                    selectedTargetSlotIdx === hwIdx
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)] font-bold'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div>#{idx + 1}</div>
                  <div className="truncate mt-0.5 text-[11px]">{getSlotTitle(slotKey, idx)}</div>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPendingWriteLocal(null)}>
              {t('common.cancel', '取消')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isBusy}
              onClick={() => applyLocalProfileToSlot(pendingWriteLocal, selectedTargetSlotIdx)}
            >
              {t('common.confirm', '确认写入')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
