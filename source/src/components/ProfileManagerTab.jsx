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
  HelpCircle, 
  Sliders, 
  Send, 
  Layers,
  Lightbulb,
  AppWindow,
  ChevronRight
} from 'lucide-react';
import { profileService, DEFAULT_ONBOARD_SLOTS } from '../services/profileService';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { Modal } from './ui/Modal';
import { Switch } from './ui/Switch';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { FloatingTooltip } from './ui/FloatingTooltip';
import ThemeContext from '../theme/ThemeContext';
import { HairlineDivider } from './ui/LiquidGlass3Primitives';

export default function ProfileManagerTab({
  deviceScope = 'default',
  activeBoardSlot = 'Config1',
  onSwitchBoardSlot,
  currentKeyboardParams = {},
  currentFullProfile = {},
  onApplyProfileToHardware,
  isConnected = false,
  deviceProfile = {},
  layout = null,
  slotAliases: propSlotAliases,
  onRenameSlot,
  slotRemarks: propSlotRemarks,
  onUpdateSlotRemark,
  autoSwitchConfig = null,
  onOpenAutoSwitch
}) {
  const { addToast } = useToast();
  const { t } = useI18n();
  const themeCtx = useContext(ThemeContext);
  const isLg3 = Boolean(themeCtx?.isLiquidGlass3);
  const lg3InsetProps = isLg3 ? { 'data-lg3-surface': 'inset' } : {};
  const lg3InsetClass = isLg3 ? 'lg3-inset-card' : '';
  const lg3GroupProps = isLg3 ? { 'data-glass-group': 'true' } : {};
  const lg3GroupClass = isLg3 ? 'lg3-glass-group' : '';

  // 板载槽位自定义别名
  const [slotAliases, setSlotAliases] = useState(() => 
    propSlotAliases || profileService.getOnboardSlotAliases(deviceScope)
  );

  useEffect(() => {
    if (propSlotAliases) {
      setSlotAliases(propSlotAliases);
    } else {
      setSlotAliases(profileService.getOnboardSlotAliases(deviceScope));
    }
  }, [propSlotAliases, deviceScope]);

  // 板载槽位用户填写的自定义备注（杜绝无端猜测）
  const [slotRemarks, setSlotRemarks] = useState(() =>
    propSlotRemarks || profileService.getOnboardSlotRemarks(deviceScope)
  );

  useEffect(() => {
    if (propSlotRemarks) {
      setSlotRemarks(propSlotRemarks);
    } else {
      setSlotRemarks(profileService.getOnboardSlotRemarks(deviceScope));
    }
  }, [propSlotRemarks, deviceScope]);

  // 本地配置库列表（设备作用域严格隔离，切换键盘时自动重载对应键盘的本地库）
  const [localProfiles, setLocalProfiles] = useState(() => 
    profileService.getLocalProfiles(deviceScope)
  );

  useEffect(() => {
    setLocalProfiles(profileService.getLocalProfiles(deviceScope));
  }, [deviceScope]);

  // 正在编辑名称的 ID/槽位
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  // 正在编辑备注的槽位
  const [editingRemarkId, setEditingRemarkId] = useState(null);
  const [editingRemarkText, setEditingRemarkText] = useState('');

  // 正在编辑本地配置备注的 ID
  const [editingLocalDescId, setEditingLocalDescId] = useState(null);
  const [editingLocalDescText, setEditingLocalDescText] = useState('');

  // 搜索关键词
  const [searchQuery, setSearchQuery] = useState('');

  // 拖拽悬浮的槽位
  const [dragOverSlot, setDragOverSlot] = useState(null);

  // 槽位写入弹窗状态 (用于点击某本地配置的“写入键盘板载”按钮)
  const [targetSlotForProfile, setTargetSlotForProfile] = useState(null);
  const [selectedSlotToWrite, setSelectedSlotToWrite] = useState('Config1');

  // 文件导入 input ref
  const fileInputRef = useRef(null);

  // 开始编辑名称
  const handleStartRename = (id, currentName) => {
    setEditingId(id);
    setEditingName(currentName);
  };

  // 保存板载槽位别名并写入键盘板载硬件
  const handleSaveSlotAlias = async (slotKey) => {
    if (!editingName.trim()) {
      setEditingId(null);
      return;
    }
    const cleanName = editingName.trim();
    setSlotAliases((prev) => ({ ...prev, [slotKey]: cleanName }));
    if (onRenameSlot) {
      await onRenameSlot(slotKey, cleanName);
    } else {
      const updated = profileService.setOnboardSlotAlias(deviceScope, slotKey, cleanName);
      setSlotAliases({ ...updated });
      addToast({ message: t('profileManager.slotAliasUpdatedToast', { name: cleanName }), type: 'success' });
    }
    setEditingId(null);
  };

  // 开始编辑备注
  const handleStartEditRemark = (slotKey, currentRemark = '') => {
    setEditingRemarkId(slotKey);
    setEditingRemarkText(currentRemark);
  };

  // 保存自定义备注
  const handleSaveSlotRemark = (slotKey) => {
    const cleanRemark = (editingRemarkText || '').trim();
    if (onUpdateSlotRemark) {
      onUpdateSlotRemark(slotKey, cleanRemark);
    } else {
      const updated = profileService.setOnboardSlotRemark(deviceScope, slotKey, cleanRemark);
      setSlotRemarks({ ...updated });
    }
    setEditingRemarkId(null);
    addToast({ 
      message: cleanRemark
        ? t('profileManager.remarkUpdatedToast', { remark: cleanRemark })
        : t('profileManager.remarkClearedToast', '已清除自定义备注'), 
      type: 'info' 
    });
  };

  // 保存本地配置重命名
  const handleSaveLocalRename = (profId) => {
    if (!editingName.trim()) {
      setEditingId(null);
      return;
    }
    const target = localProfiles.find(p => p.id === profId);
    if (target) {
      const updated = profileService.saveLocalProfile(deviceScope, { ...target, name: editingName.trim() });
      setLocalProfiles(updated);
      addToast({ message: t('profileManager.localRenamedToast', { name: editingName.trim() }), type: 'success' });
    }
    setEditingId(null);
  };

  // 开始编辑本地配置备注
  const handleStartEditLocalDesc = (id, currentDesc = '') => {
    setEditingLocalDescId(id);
    setEditingLocalDescText(currentDesc || '');
  };

  // 保存本地配置自定义备注
  const handleSaveLocalDesc = (profId) => {
    const target = localProfiles.find(p => p.id === profId);
    if (target) {
      const cleanDesc = (editingLocalDescText || '').trim();
      const updated = profileService.saveLocalProfile(deviceScope, { ...target, desc: cleanDesc });
      setLocalProfiles(updated);
      addToast({ 
        message: cleanDesc
          ? t('profileManager.remarkUpdatedToast', { remark: cleanDesc })
          : t('profileManager.remarkClearedToast', '已清除自定义备注'), 
        type: 'info' 
      });
    }
    setEditingLocalDescId(null);
  };

  // 纯净化当前键盘真实按键数据（严格以当前活跃键盘物理配列为准，杜绝历史旧键盘按键混入）
  const getCleanProfileKeyData = () => {
    const activeKeyIds = new Set(
      Array.isArray(layout) 
        ? layout.flat().filter(k => k && !k.isSpacer && !k.gap && k.id).map(k => k.id)
        : []
    );

    const rawPerfs = currentFullProfile?.perKeyPerformances || {};
    const rawSwitches = currentFullProfile?.perKeySwitches || {};
    const rawDetails = currentFullProfile?.perKeySwitchDetails || {};

    if (activeKeyIds.size === 0) {
      return {
        perKeyPerformances: JSON.parse(JSON.stringify(rawPerfs)),
        perKeySwitches: JSON.parse(JSON.stringify(rawSwitches)),
        perKeySwitchDetails: JSON.parse(JSON.stringify(rawDetails)),
      };
    }

    const cleanPerfs = {};
    const cleanSwitches = {};
    const cleanDetails = {};

    Object.entries(rawPerfs).forEach(([kId, val]) => {
      if (activeKeyIds.has(kId)) cleanPerfs[kId] = val;
    });
    Object.entries(rawSwitches).forEach(([kId, val]) => {
      if (activeKeyIds.has(kId)) cleanSwitches[kId] = val;
    });
    Object.entries(rawDetails).forEach(([kId, val]) => {
      if (activeKeyIds.has(kId)) cleanDetails[kId] = val;
    });

    return {
      perKeyPerformances: cleanPerfs,
      perKeySwitches: cleanSwitches,
      perKeySwitchDetails: cleanDetails,
    };
  };

  const getEffectiveDeviceLayout = () => {
    if (deviceProfile?.layout) return String(deviceProfile.layout);
    if (Array.isArray(layout)) {
      const count = layout.flat().filter(k => k && !k.isSpacer && !k.gap && k.id).length;
      if (count > 0) return String(count);
    }
    return '64';
  };

  // 新建本地配置 (完整抓取当前键盘全量参数，包含单键触发、混轴、改键、高级键、灯光)
  const handleCreateNewLocal = () => {
    const count = localProfiles.length + 1;
    const newName = t('profileManager.defaultProfileName', { count });
    const cleanKeys = getCleanProfileKeyData();
    const effectiveLayout = getEffectiveDeviceLayout();

    const newProf = {
      name: newName,
      desc: '', // 自定义备注默认为空，由用户自由填写
      deviceModel: deviceProfile.name || t('common.defaultKeyboard', '客制化键盘'),
      deviceLayout: effectiveLayout,
      params: {
        actuationPoint: currentKeyboardParams.actuationPoint ?? 0.35,
        rtEnabled: currentKeyboardParams.rtEnabled ?? true,
        rtPress: currentKeyboardParams.rtPress ?? 0.01,
        rtRelease: currentKeyboardParams.rtRelease ?? 0.01,
        initialDeadzone: currentKeyboardParams.initialDeadzone ?? 0.04,
        bottomDeadzone: currentKeyboardParams.bottomDeadzone ?? 0.05,
        shakeFilter: currentKeyboardParams.shakeFilter ?? true,
        antiGhosting: currentKeyboardParams.antiGhosting ?? true,
        pollingRate: currentKeyboardParams.pollingRate ?? 8000,
        furyMode: currentKeyboardParams.furyMode ?? false,
        axisName: currentKeyboardParams.currentAxis?.name || t('profileManager.defaultSwitchName', '标准磁轴'),
      },
      perKeyPerformances: cleanKeys.perKeyPerformances,
      perKeySwitches: cleanKeys.perKeySwitches,
      perKeySwitchDetails: cleanKeys.perKeySwitchDetails,
      customKeyMappings: currentFullProfile?.customKeyMappings ? JSON.parse(JSON.stringify(currentFullProfile.customKeyMappings)) : {},
      higherKeys: currentFullProfile?.higherKeys ? JSON.parse(JSON.stringify(currentFullProfile.higherKeys)) : { configuredHigherKeys: [], socdKeys: { keyA: null, keyB: null } },
      macros: currentFullProfile?.macros ? JSON.parse(JSON.stringify(currentFullProfile.macros)) : [],
      lightingConfig: currentFullProfile?.lightingConfig ? JSON.parse(JSON.stringify(currentFullProfile.lightingConfig)) : {},
    };
    const updated = profileService.saveLocalProfile(deviceScope, newProf);
    setLocalProfiles(updated);
    addToast({ message: t('profileManager.localCreatedToast', { name: newName }), type: 'success' });
  };

  // 备份板载槽位到本地配置库
  const handleBackupSlotToLocal = (slotKey) => {
    const slotName = slotAliases[slotKey] || slotKey;
    const backupName = t('profileManager.onboardBackupName', { slot: slotName, date: new Date().toLocaleDateString() });
    const cleanKeys = getCleanProfileKeyData();
    const effectiveLayout = getEffectiveDeviceLayout();

    const prof = {
      name: backupName,
      desc: t('profileManager.onboardBackupDesc', { index: slotKey.replace('Config', '#'), slot: slotName }),
      deviceModel: deviceProfile.name || t('common.defaultKeyboard', '客制化键盘'),
      deviceLayout: effectiveLayout,
      params: {
        actuationPoint: currentKeyboardParams.actuationPoint ?? 0.35,
        rtEnabled: currentKeyboardParams.rtEnabled ?? true,
        rtPress: currentKeyboardParams.rtPress ?? 0.01,
        rtRelease: currentKeyboardParams.rtRelease ?? 0.01,
        initialDeadzone: currentKeyboardParams.initialDeadzone ?? 0.04,
        bottomDeadzone: currentKeyboardParams.bottomDeadzone ?? 0.05,
        shakeFilter: currentKeyboardParams.shakeFilter ?? true,
        antiGhosting: currentKeyboardParams.antiGhosting ?? true,
        pollingRate: currentKeyboardParams.pollingRate ?? 8000,
        furyMode: currentKeyboardParams.furyMode ?? false,
        axisName: currentKeyboardParams.currentAxis?.name || t('profileManager.defaultSwitchName', '标准磁轴'),
      },
      perKeyPerformances: cleanKeys.perKeyPerformances,
      perKeySwitches: cleanKeys.perKeySwitches,
      perKeySwitchDetails: cleanKeys.perKeySwitchDetails,
      customKeyMappings: currentFullProfile?.customKeyMappings ? JSON.parse(JSON.stringify(currentFullProfile.customKeyMappings)) : {},
      higherKeys: currentFullProfile?.higherKeys ? JSON.parse(JSON.stringify(currentFullProfile.higherKeys)) : { configuredHigherKeys: [], socdKeys: { keyA: null, keyB: null } },
      macros: currentFullProfile?.macros ? JSON.parse(JSON.stringify(currentFullProfile.macros)) : [],
      lightingConfig: currentFullProfile?.lightingConfig ? JSON.parse(JSON.stringify(currentFullProfile.lightingConfig)) : {},
    };
    const updated = profileService.saveLocalProfile(deviceScope, prof);
    setLocalProfiles(updated);
    addToast({ message: t('profileManager.slotBackedUpToast', { index: slotKey.replace('Config', '#') }), type: 'success' });
  };

  // 删除本地配置
  const handleDeleteLocal = (id, name) => {
    const updated = profileService.deleteLocalProfile(deviceScope, id);
    setLocalProfiles(updated);
    addToast({ message: t('profileManager.localDeletedToast', { name }), type: 'info' });
  };

  // 复制一份本地配置
  const handleDuplicateLocal = (prof) => {
    const copy = {
      ...prof,
      id: undefined,
      name: t('profileManager.copyNameSuffix', { name: prof.name }),
    };
    const updated = profileService.saveLocalProfile(deviceScope, copy);
    setLocalProfiles(updated);
    addToast({ message: t('profileManager.duplicatedToast', { name: copy.name }), type: 'success' });
  };

  // 导出配置文件
  const handleExportProfile = (prof) => {
    profileService.exportProfileToFile(prof, prof.name);
    addToast({ message: t('profileManager.exportedToast', { name: prof.name }), type: 'success' });
  };

  // 导入配置文件
  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await profileService.parseProfileFile(file);
      const updated = profileService.saveLocalProfile(deviceScope, parsed);
      setLocalProfiles(updated);
      addToast({ message: t('profileManager.importedToast', { name: parsed.name || file.name }), type: 'success' });
    } catch (err) {
      addToast({ message: t('profileManager.importFailedToast', { error: err.message }), type: 'error' });
    }
    e.target.value = '';
  };

  // 将本地配置写入键盘板载硬件槽位
  const handleWriteLocalToBoard = async (prof, slotKey) => {
    if (!isConnected) {
      addToast({ message: t('profileManager.notConnectedWriteToast', '键盘未连接，无法写入板载硬件'), type: 'warning' });
      return;
    }
    // 1. 先切换到目标槽位 (若不是当前激活槽位)
    if (onSwitchBoardSlot && slotKey !== activeBoardSlot) {
      await onSwitchBoardSlot(slotKey);
      await new Promise((r) => setTimeout(r, 80));
    }
    // 2. 将配置全量参数应用写入硬件闪存 (包含全局+各单键触发+混轴+改键+高级键+灯效)
    if (onApplyProfileToHardware) {
      await onApplyProfileToHardware(prof);
    }
    // 3. 将槽位名称同步更新为配置名称（若提供 onRenameSlot 则写入硬件 Flash，否则存别名）
    setSlotAliases((prev) => ({ ...prev, [slotKey]: prof.name }));
    if (onRenameSlot) {
      await onRenameSlot(slotKey, prof.name);
    } else {
      const updatedAliases = profileService.setOnboardSlotAlias(deviceScope, slotKey, prof.name);
      setSlotAliases({ ...updatedAliases });
    }
    // 4. 同步更新槽位备注
    if (prof.desc !== undefined && onUpdateSlotRemark) {
      onUpdateSlotRemark(slotKey, prof.desc);
    }

    setTargetSlotForProfile(null);
    addToast({ 
      message: t('profileManager.writtenToBoardToast', { name: prof.name, index: slotKey.replace('Config', '#') }), 
      type: 'success' 
    });
  };

  // 过滤显示的本地配置列表
  const filteredLocalProfiles = localProfiles.filter(p => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (p.name || '').toLowerCase().includes(q) || (p.desc || '').toLowerCase().includes(q);
  });

  return (
    <div
      data-glass={isLg3 ? 'panel' : undefined}
      className={
        isLg3
          ? 'panel-operation panel-operation-bottom af-lg-panel flex-1 flex flex-col h-full select-none overflow-hidden'
          : 'flex-1 flex flex-col h-full bg-transparent select-none overflow-hidden'
      }
    >
      
      {/* 隐藏的文件导入 input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImportFile} 
        accept=".json,.sparkconfig.json" 
        className="hidden" 
      />

      {/* 顶部标题栏说明区 */}
      <div
        {...lg3InsetProps}
        className={
          isLg3
            ? 'px-6 pt-4 pb-3 lg3-inset-card flex items-center justify-between shrink-0'
            : `px-6 py-3 border-b border-[var(--border-hairline)] af-lg-subcard bg-[var(--surface-glass-subcard,var(--surface-elevated))] flex items-center justify-between shrink-0`
        }
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center">
            <Layers className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-sm font-semibold font-title text-[var(--text-primary)] flex items-center gap-2">
              <span>{t('profileManager.centerTitle', '键盘配置方案中心')}</span>
              <Badge variant="accent" size="sm" className="font-mono">
                {t('profileManager.onboardAndLocal', '板载 Flash + 本地离线库')}
              </Badge>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {t('profileManager.centerDesc', '板载硬件槽位支持免驱离线使用；本地配置库支持无上限存储各款游戏专属参数')}
            </p>
          </div>
        </div>

        {/* 顶部右侧快捷按钮 */}
        <div {...lg3GroupProps} className={`flex items-center gap-2 ${lg3GroupClass}`}>
          {typeof onOpenAutoSwitch === 'function' && (
            <button
              type="button"
              data-testid="profile-auto-switch-btn"
              onClick={onOpenAutoSwitch}
              title={t('autoSwitch.manageTitle')}
              className={`af-press h-8 px-3 rounded-[var(--radius-btn)] border text-xs font-medium inline-flex items-center gap-1.5 transition-[border-color,background-color,color,scale] cursor-pointer ${
                autoSwitchConfig?.enabled
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-[var(--text-primary)] hover:border-emerald-500/55'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/45'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  autoSwitchConfig?.enabled ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/50'
                }`}
              />
              <AppWindow className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
              <span>{t('autoSwitch.manageBtn')}</span>
              <Badge variant={autoSwitchConfig?.enabled ? 'success' : 'soft'} size="sm" className="font-mono tabular-nums">
                {Array.isArray(autoSwitchConfig?.rules) ? autoSwitchConfig.rules.length : 0}
              </Badge>
            </button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            icon={<Upload className="w-3.5 h-3.5" strokeWidth={1.75} />}
            title={t('profileManager.importConfigTitle', '从本地磁盘导入 .json 配置文件')}
          >
            {t('profileManager.importConfigBtn', '导入配置文件')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleCreateNewLocal}
            icon={<Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
            title={t('profileManager.newLocalTitle', '抓取当前键盘所有触发与性能参数另存为本地新方案')}
          >
            {t('profileManager.newLocalBtn', '新建本地方案')}
          </Button>
        </div>
      </div>
      {isLg3 && <HairlineDivider inset={false} />}

      {/* 左右双栏主体布局 (LG3: 统一羽化玻璃画布 + 0.5px 纵向 HairlineDivider 去框分栏) */}
      <div
        className={
          isLg3
            ? 'flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-6 p-5 min-h-0 overflow-y-auto'
            : 'flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 min-h-0 overflow-y-auto'
        }
      >

        {/* 左侧：板载配置 (键盘硬件槽位 4 档) */}
        <div
          data-glass={isLg3 ? undefined : 'panel'}
          className={
            isLg3
              ? 'flex flex-col min-h-0 px-1'
              : 'lg:col-span-6 flex flex-col min-h-0 af-lg-panel af-squircle bg-[var(--surface-glass-card,var(--comp-panel-bg))] border border-[var(--border-hairline)] rounded-[var(--radius-panel)] p-4'
          }
          style={
            isLg3
              ? undefined
              : {
                  '--squircle-radius': 'var(--radius-panel, 24px)',
                }
          }
        >
          
          {/* 左栏头部 */}
          <div className={`flex items-center justify-between pb-3 ${isLg3 ? 'mb-1.5' : 'mb-3 border-b border-[var(--border-hairline)]'} shrink-0`}>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {t('profileManager.onboardTitle', '键盘方案')}
                </h3>
                <Badge variant="success" size="sm" className="font-mono tabular-nums">
                  {t('profileManager.onboardSlotsCount', '板载硬件 4 槽位')}
                </Badge>
                <FloatingTooltip
                  width={256}
                  interactive
                  className="text-[var(--text-secondary)]"
                  content={t('profileManager.onboardTooltip', '板载配置存储在您的键盘设备硬件 Flash 里，可以在任意计算机上随时生效。若要加载配置到板载里，可直接点击本地配置的“写入键盘”或拖拽到此处的槽位上。')}
                >
                  <button
                    type="button"
                    aria-label={t('profileManager.onboardTitle', '键盘方案')}
                    className="inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 rounded"
                  >
                    <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </FloatingTooltip>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t('profileManager.onboardSubtitle', '自定义或者选择板载系统方案 (脱离驱动在任意电脑均保持生效)')}
              </p>
            </div>

            <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)] bg-[var(--surface-elevated)] px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
              {t('profileManager.currentActive', '当前激活:')} <strong className="text-[var(--accent-color)] font-semibold">{activeBoardSlot.replace('Config', t('profileManager.slotNamePrefix', '板载 #'))}</strong>
            </div>
          </div>
          {isLg3 && <HairlineDivider inset={false} className="mb-3" />}

          {/* 自动跟随应用切换板载快捷引导条 */}
          {typeof onOpenAutoSwitch === 'function' && (
            <>
              <button
                type="button"
                data-testid="profile-auto-switch-banner"
                {...lg3InsetProps}
                onClick={onOpenAutoSwitch}
                className={
                  isLg3
                    ? 'af-press mb-2.5 py-2 px-2 rounded-[var(--lg3-r-control,10px)] flex items-center justify-between gap-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04] cursor-pointer shrink-0'
                    : `af-lg-subcard af-press mb-3 px-3.5 py-2.5 rounded-[var(--radius-card)] border flex items-center justify-between gap-3 text-left transition-[border-color,background-color,scale] cursor-pointer shrink-0 ${
                        autoSwitchConfig?.enabled
                          ? 'af-lg-active-flow border-[var(--accent-color)]/45 hover:border-[var(--accent-color)]/70'
                          : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45'
                      }`
                }
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
                    <AppWindow className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {t('autoSwitch.bannerTitle')}
                      </span>
                      <Badge variant={autoSwitchConfig?.enabled ? 'success' : 'soft'} size="sm" className="font-mono tabular-nums shrink-0">
                        {autoSwitchConfig?.enabled ? t('autoSwitch.enabledStatus') : t('autoSwitch.disabledStatus')}
                        {' · '}
                        {t('autoSwitch.rulesCountBadge', { count: Array.isArray(autoSwitchConfig?.rules) ? autoSwitchConfig.rules.length : 0 })}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                      {t('autoSwitch.bannerDesc')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs font-medium text-[var(--accent-color)] shrink-0">
                  <span>{t('autoSwitch.bannerAction')}</span>
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                </div>
              </button>
              {isLg3 && <HairlineDivider inset={false} className="mb-3" />}
            </>
          )}

          {/* 4 个板载槽位列表 (LG3: 仅当前激活板载槽位采用单层哑光聚焦内嵌卡 data-lg3-focal="true") */}
          <div className={`flex-1 ${isLg3 ? 'space-y-1.5' : 'space-y-3'} overflow-y-auto p-1 -m-1`}>
            {DEFAULT_ONBOARD_SLOTS.map((slot, index) => {
              const isActive = activeBoardSlot === slot.key;
              const slotName = slotAliases[slot.key] || slot.defaultName;
              const slotRemark = slotRemarks[slot.key] || '';
              const isEditing = editingId === slot.key;
              const isEditingRemark = editingRemarkId === slot.key;
              const isDragTarget = dragOverSlot === slot.key;

              return (
                <React.Fragment key={slot.key}>
                {isLg3 && index > 0 && !isActive && activeBoardSlot !== DEFAULT_ONBOARD_SLOTS[index - 1]?.key && (
                  <HairlineDivider inset={false} />
                )}
                <div
                  data-slot={slot.key}
                  onClick={() => {
                    if (!isActive && onSwitchBoardSlot) {
                      onSwitchBoardSlot(slot.key);
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                    setDragOverSlot(slot.key);
                  }}
                  onDragLeave={() => {
                    setDragOverSlot(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverSlot(null);
                    const profJson = e.dataTransfer.getData('application/json');
                    if (profJson) {
                      try {
                        const prof = JSON.parse(profJson);
                        handleWriteLocalToBoard(prof, slot.key);
                      } catch (err) {}
                    }
                  }}
                  {...lg3InsetProps}
                  data-lg3-focal={isLg3 && isActive ? 'true' : undefined}
                  className={
                    isLg3
                      ? `relative cursor-pointer select-none transition-[border-color,background-color,box-shadow] duration-150 ${
                          isDragTarget
                            ? 'lg3-inset-card lg3-focal-inset p-3.5 ring-2 ring-[var(--accent-color)]'
                            : isActive
                            ? 'lg3-inset-card lg3-focal-inset p-3.5 ring-1 ring-[var(--accent-color)]/35'
                            : 'lg3-inset-card py-3 px-2 rounded-[var(--lg3-r-control,10px)] hover:bg-black/[0.025] dark:hover:bg-white/[0.03]'
                        }`
                      : `af-hover-card p-4 rounded-[var(--radius-card)] border transition-[border-color,background-color,box-shadow] duration-150 relative cursor-pointer select-none ${
                          isDragTarget
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-color)]'
                            : isActive
                            ? 'border-[var(--accent-color)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] shadow-sm ring-1 ring-[var(--accent-color)]/30'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))] hover:border-[var(--accent-color)]/45'
                        }`
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    
                    {/* 左侧：键盘图标 + 标题名称 + 重命名按钮 + 备注 */}
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-[var(--radius-subcard)] flex items-center justify-center shrink-0 border transition-colors ${
                        isActive 
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/30' 
                          : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                      }`}>
                        <Keyboard className="w-5 h-5" strokeWidth={1.75} />
                      </div>

                      <div className="min-w-0 flex-1">
                        {/* 槽位名称与编辑 */}
                        <div className="flex items-center gap-2">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <input 
                                type="text"
                                autoFocus
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveSlotAlias(slot.key);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                className="px-2.5 py-1 bg-[var(--surface-elevated)] border border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20 rounded-[var(--radius-control)] text-xs font-semibold text-[var(--text-primary)] outline-none w-44"
                              />
                              <button 
                                type="button" 
                                onClick={() => handleSaveSlotAlias(slot.key)}
                                className="px-2.5 py-1 bg-[var(--accent-color)] text-[var(--accent-text)] rounded-[var(--radius-control)] text-xs font-semibold hover:brightness-110 transition-[filter] flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                                <span>{t('profileManager.saveWrite', '保存写入')}</span>
                              </button>
                              <button 
                                type="button" 
                                onClick={() => setEditingId(null)}
                                className="px-2 py-1 bg-[var(--surface-elevated)] text-[var(--text-secondary)] rounded-[var(--radius-control)] text-xs hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                              >
                                {t('profileManager.cancel', '取消')}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base font-semibold text-[var(--text-primary)] truncate tracking-wide">
                                {slotName}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-[var(--radius-keycap)] bg-[var(--surface-elevated)] text-[var(--text-muted)] border border-[var(--border-hairline)]">
                                #{index + 1}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* 重命名按钮 + 备注 */}
                        {!isEditing && (
                          <div className="mt-2.5 flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => handleStartRename(slot.key, slotName)}
                              className="px-3 py-1 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold rounded-[var(--radius-control)] transition-colors flex items-center gap-1 cursor-pointer"
                              title={t('profileManager.renameSlotTitle', '重命名此方案并同步写入键盘硬件')}
                            >
                              <Edit3 className="w-3 h-3" strokeWidth={1.75} />
                              <span>{t('profileManager.rename', '重命名')}</span>
                            </button>

                            {!isEditingRemark ? (
                              slotRemark ? (
                                <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] bg-[var(--surface-elevated)] px-2 py-0.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)]">
                                  <span className="truncate max-w-[200px]">{t('profileManager.remarkLabel', { remark: slotRemark })}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditRemark(slot.key, slotRemark)}
                                    className="text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors p-0.5 cursor-pointer"
                                    title={t('profileManager.editRemarkTitle', '修改备注')}
                                  >
                                    <Edit3 className="w-3 h-3" strokeWidth={1.75} />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleStartEditRemark(slot.key, '')}
                                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <span>{t('profileManager.addRemark', '+ 添加备注')}</span>
                                </button>
                              )
                            ) : (
                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                <input 
                                  type="text"
                                  autoFocus
                                  value={editingRemarkText}
                                  onChange={(e) => setEditingRemarkText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveSlotRemark(slot.key);
                                    if (e.key === 'Escape') setEditingRemarkId(null);
                                  }}
                                  placeholder={t('profileManager.inputRemarkPlaceholder', '输入备注 (选填)')}
                                  className="px-2 py-0.5 bg-[var(--surface-elevated)] border border-[var(--accent-color)]/50 rounded-[var(--radius-control)] text-xs text-[var(--text-primary)] outline-none w-40"
                                />
                                <button 
                                  type="button" 
                                  onClick={() => handleSaveSlotRemark(slot.key)}
                                  className="text-emerald-500 hover:text-emerald-600 p-0.5 cursor-pointer"
                                  title={t('profileManager.saveRemarkTitle', '保存备注')}
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                                <button 
                                  type="button" 
                                  onClick={() => setEditingRemarkId(null)}
                                  className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] p-0.5 cursor-pointer"
                                  title={t('common.cancel', '取消')}
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 右侧：当前配置徽标 + 工具按钮 */}
                    <div {...lg3GroupProps} className={`flex items-center gap-2 shrink-0 ${lg3GroupClass}`} onClick={(e) => e.stopPropagation()}>
                      {isActive && (
                        <span className="px-3 py-1 rounded-[var(--radius-pill)] bg-[var(--accent-color)] text-[var(--accent-text)] text-xs font-semibold flex items-center gap-1">
                          <Check className="w-3 h-3" strokeWidth={2.5} />
                          <span>{t('profileManager.currentConfigBadge', '当前配置')}</span>
                        </span>
                      )}

                      {/* 导出 JSON */}
                      <button
                        type="button"
                        onClick={() => handleExportProfile({
                          name: slotName,
                          desc: slotRemark,
                          deviceModel: deviceProfile.name || t('common.defaultKeyboard', '客制化键盘'),
                          params: currentKeyboardParams
                        })}
                        className="p-1.5 rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                        title={t('profileManager.exportSlotTitle', '导出此板载配置为 .sparkconfig.json')}
                      >
                        <Download className="w-4 h-4" strokeWidth={1.75} />
                      </button>

                      {/* 备份到本地配置库 */}
                      <button
                        type="button"
                        onClick={() => handleBackupSlotToLocal(slot.key)}
                        className="p-1.5 rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                        title={t('profileManager.backupSlotTitle', '将此板载槽位克隆备份到右侧本地配置库')}
                      >
                        <Copy className="w-4 h-4" strokeWidth={1.75} />
                      </button>

                      {/* 应用配置开关 */}
                      <div className="ml-1" onClick={(e) => e.stopPropagation()}>
                        <Switch
                          size="sm"
                          checked={isActive}
                          onChange={() => {
                            if (!isActive && onSwitchBoardSlot) {
                              onSwitchBoardSlot(slot.key);
                            }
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

          {/* 左栏底端提示 */}
          {isLg3 && <HairlineDivider inset={false} className="mt-3 mb-2.5" />}
          <div className={`${isLg3 ? '' : 'pt-3 mt-3 border-t border-[var(--border-hairline)]'} flex items-center justify-between text-xs text-[var(--text-secondary)] shrink-0`}>
            <span className="inline-flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
              <span>{t('profileManager.dragHintText', '提示：可直接拖拽右侧本地方案覆盖到上方槽位')}</span>
            </span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{t('profileManager.onboardFlashReady', '板载 Flash 离线就绪')}</span>
          </div>

        </div>

        {isLg3 && <HairlineDivider orientation="vertical" inset={false} className="hidden lg:block my-2 shrink-0" />}

        {/* 右侧：本地配置库 / 自定义配置库 */}
        <div
          data-glass={isLg3 ? undefined : 'panel'}
          className={
            isLg3
              ? 'flex flex-col min-h-0 px-1'
              : 'lg:col-span-6 flex flex-col min-h-0 af-lg-panel af-squircle bg-[var(--surface-glass-card,var(--comp-panel-bg))] border border-[var(--border-hairline)] rounded-[var(--radius-panel)] p-4'
          }
          style={
            isLg3
              ? undefined
              : {
                  '--squircle-radius': 'var(--radius-panel, 24px)',
                }
          }
        >
          
          {/* 右栏头部 */}
          <div className={`flex items-center justify-between pb-3 ${isLg3 ? 'mb-1.5' : 'mb-3 border-b border-[var(--border-hairline)]'} shrink-0 gap-3`}>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {t('profileManager.localDbTitle', '本地配置库 (自定义方案)')}
                </h3>
                <Badge variant="accent" size="sm" className="font-mono tabular-nums shrink-0">
                  {t('profileManager.localProfilesCount', { count: localProfiles.length })}
                </Badge>
                <FloatingTooltip
                  width={256}
                  interactive
                  className="text-[var(--text-secondary)]"
                  content={t('profileManager.localDbTooltip', '本地方案存储在驱动软件中，不占用键盘硬件有限的 4 个板载槽位。您可以存储无限套各款游戏的专属方案，并通过“写入键盘”随时切换到当前设备。')}
                >
                  <button
                    type="button"
                    aria-label={t('profileManager.localDbTitle', '本地配置库 (自定义方案)')}
                    className="inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40 rounded shrink-0"
                  >
                    <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </FloatingTooltip>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t('profileManager.localDbSubtitle', '先保存在驱动中不占硬件Flash，需要时一键写入或拖拽至板载生效')}
              </p>
            </div>

            {/* 搜索框 */}
            <div className="relative w-40 shrink-0">
              <input 
                type="text"
                placeholder={t('profileManager.searchPlaceholder', '搜索本地方案...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>
          </div>
          {isLg3 && <HairlineDivider inset={false} className="mb-3" />}

          {/* 本地配置卡片滚动列表 */}
          <div className={`flex-1 ${isLg3 ? 'space-y-1' : 'space-y-2.5'} overflow-y-auto p-1 -m-1`}>
            {filteredLocalProfiles.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center text-[var(--text-secondary)] space-y-2">
                <Sliders className="w-8 h-8 opacity-40 text-[var(--text-muted)]" strokeWidth={1.5} />
                <p className="text-xs">{t('profileManager.noMatchingProfiles', '暂无符合条件的本地方案')}</p>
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
                const isEditing = editingId === prof.id;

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
                        ? 'lg3-inset-card py-2.5 px-2 rounded-[var(--lg3-r-control,10px)] hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors duration-150 flex flex-col justify-between group cursor-grab active:cursor-grabbing'
                        : `af-hover-card p-3 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/45 hover:bg-[var(--surface-card)] transition-[border-color,background-color] duration-150 flex flex-col justify-between group cursor-grab active:cursor-grabbing`
                    }
                    title={t('profileManager.dragCardTitle', '按住此卡片可直接拖拽至左侧板载槽位中激活')}
                  >
                    <div className="flex items-center justify-between gap-3">
                      
                      {/* 左部名称与描述 */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {/* 方案名称改名与展示 */}
                          {isEditing ? (
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <input 
                                type="text"
                                autoFocus
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveLocalRename(prof.id);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                onBlur={() => handleSaveLocalRename(prof.id)}
                                className="px-2 py-0.5 bg-[var(--surface-card)] border border-[var(--accent-color)] rounded-[var(--radius-control)] text-xs font-semibold w-44 text-[var(--text-primary)] outline-none"
                              />
                              <button 
                                type="button" 
                                onClick={() => handleSaveLocalRename(prof.id)}
                                className="text-emerald-500 hover:text-emerald-600 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 min-w-0 flex-wrap gap-y-1">
                              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                {prof.name}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartRename(prof.id, prof.name);
                                }}
                                className="text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors cursor-pointer p-0.5"
                                title={t('profileManager.rename', '重命名')}
                              >
                                <Edit3 className="w-3 h-3" strokeWidth={1.75} />
                              </button>
                              {/* 参数特性徽标 */}
                              {prof.perKeySwitches && Object.keys(prof.perKeySwitches).length > 0 && (
                                <Badge variant="success" size="sm" className="font-mono text-[10px]">
                                  {t('profileManager.mixedSwitchBadge', '混轴')}
                                </Badge>
                              )}
                              {prof.customKeyMappings && (Object.keys(prof.customKeyMappings.win_default || {}).length > 0 || Object.keys(prof.customKeyMappings.win_fn || {}).length > 0) && (
                                <Badge variant="accent" size="sm" className="font-mono text-[10px]">
                                  {t('profileManager.remappedBadge', '改键')}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 自定义备注编辑与展示 */}
                        <div className="mt-1.5" onClick={(e) => e.stopPropagation()}>
                          {editingLocalDescId === prof.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                value={editingLocalDescText}
                                onChange={(e) => setEditingLocalDescText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveLocalDesc(prof.id);
                                  if (e.key === 'Escape') setEditingLocalDescId(null);
                                }}
                                placeholder={t('profileManager.inputRemarkPlaceholder', '输入自定义备注 (选填)')}
                                className="px-2 py-0.5 bg-[var(--surface-card)] border border-[var(--accent-color)]/50 rounded-[var(--radius-control)] text-xs text-[var(--text-primary)] outline-none w-56"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveLocalDesc(prof.id)}
                                className="text-emerald-500 hover:text-emerald-600 p-0.5 cursor-pointer"
                                title={t('profileManager.saveRemarkTitle', '保存备注')}
                              >
                                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingLocalDescId(null)}
                                className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] p-0.5 cursor-pointer"
                                title={t('common.cancel', '取消')}
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          ) : (
                            <div 
                              onClick={() => handleStartEditLocalDesc(prof.id, prof.desc)}
                              className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer group/desc transition-colors w-fit"
                              title={t('profileManager.clickToEditRemarkTitle', '点击修改备注')}
                            >
                              <span className="truncate max-w-[320px]">
                                {prof.desc ? t('profileManager.remarkLabel', { remark: prof.desc }) : <span className="text-[var(--text-muted)]">{t('profileManager.addRemark', '+ 添加自定义备注')}</span>}
                              </span>
                              <Edit3 className="w-3 h-3 text-[var(--text-muted)] group-hover/desc:text-[var(--accent-color)] opacity-0 group-hover/desc:opacity-100 transition-opacity shrink-0" strokeWidth={1.75} />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 右部操作区：一键写入键盘板载 + 导出 + 复制 + 删除 */}
                      <div {...lg3GroupProps} className={`flex items-center gap-1.5 shrink-0 ${lg3GroupClass}`}>
                        
                        {/* 一键写入键盘板载 */}
                        <button
                          type="button"
                          onClick={() => setTargetSlotForProfile(prof)}
                          className="px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:bg-[var(--accent-color)] text-[var(--accent-color)] hover:text-[var(--accent-text)] border border-[var(--accent-color)]/25 text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                          title={t('profileManager.writeToBoardTitle', '将此本地配置快速写入键盘板载硬件槽位')}
                        >
                          <Send className="w-3 h-3" strokeWidth={1.75} />
                          <span>{t('profileManager.writeToBoardBtn', '写入板载')}</span>
                        </button>

                        {/* 导出 JSON */}
                        <button
                          type="button"
                          onClick={() => handleExportProfile(prof)}
                          className="p-1.5 rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                          title={t('profileManager.exportLocalTitle', '导出为 .sparkconfig.json 文件')}
                        >
                          <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>

                        {/* 复制 */}
                        <button
                          type="button"
                          onClick={() => handleDuplicateLocal(prof)}
                          className="p-1.5 rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer"
                          title={t('profileManager.copyDuplicate', '复制副本')}
                        >
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>

                        {/* 删除 */}
                        <button
                          type="button"
                          onClick={() => handleDeleteLocal(prof.id, prof.name)}
                          className="p-1.5 rounded-[var(--radius-control)] text-[var(--text-secondary)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title={t('profileManager.deleteFromLocal', '从本地库删除')}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>

                      </div>

                    </div>
                  </div>
                  </React.Fragment>
                );
              })
            )}
          </div>

          {/* 右栏底端提示 */}
          {isLg3 && <HairlineDivider inset={false} className="mt-3 mb-2.5" />}
          <div className={`${isLg3 ? '' : 'pt-3 mt-3 border-t border-[var(--border-hairline)]'} flex items-center justify-between text-xs text-[var(--text-secondary)] shrink-0`}>
            <span>{t('profileManager.dragToLeftHint', '支持拖拽卡片至左侧写入 · 离线安全保存')}</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[var(--accent-color)] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3" strokeWidth={1.75} />
              <span>{t('profileManager.importExistingBtn', '导入已有配置文件')}</span>
            </button>
          </div>

        </div>

      </div>

      {/* 写入板载槽位选择模态框 */}
      <Modal
        open={Boolean(targetSlotForProfile)}
        onClose={() => setTargetSlotForProfile(null)}
        size="sm"
        ariaLabel={t('profileManager.writeModalTitle', '写入方案至键盘板载硬件')}
        title={
          <span className="inline-flex items-center gap-2">
            <Send className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
            <span>{t('profileManager.writeModalTitle', '写入方案至键盘板载硬件')}</span>
          </span>
        }
        footer={
          <div {...lg3GroupProps} className={`flex items-center gap-2.5 ${lg3GroupClass}`}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTargetSlotForProfile(null)}
            >
              {t('profileManager.cancel', '取消')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleWriteLocalToBoard(targetSlotForProfile, selectedSlotToWrite)}
              icon={<Check className="w-3.5 h-3.5" strokeWidth={1.75} />}
            >
              {t('profileManager.confirmWriteBtn', '确认写入硬件并激活')}
            </Button>
          </div>
        }
      >
        {targetSlotForProfile && (
          <div>
            <p className="text-xs text-[var(--text-secondary)] mb-2">
              {t('profileManager.writeModalDescPrefix', '即将将本地方案')} <strong className="text-[var(--accent-color)]">「{targetSlotForProfile.name}」</strong> {t('profileManager.writeModalDescSuffix', '写入并覆盖键盘硬件板载槽位：')}
            </p>
            
            <div className="space-y-2 mt-3">
              {DEFAULT_ONBOARD_SLOTS.map((slot) => {
                const isCurSlot = selectedSlotToWrite === slot.key;
                const slotAlias = slotAliases[slot.key] || slot.defaultName;

                return (
                  <label
                    key={slot.key}
                    {...lg3InsetProps}
                    onClick={() => setSelectedSlotToWrite(slot.key)}
                    className={`p-3 rounded-[var(--radius-subcard)] border flex items-center justify-between cursor-pointer transition-colors ${lg3InsetClass} ${
                      isCurSlot
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-color)]/30'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-7 h-7 rounded-[var(--radius-control)] flex items-center justify-center text-xs font-semibold font-mono tabular-nums ${
                        isCurSlot 
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)]' 
                          : 'bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                      }`}>
                        #{slot.key.replace('Config', '')}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {slot.key.replace('Config', t('profileManager.slotNamePrefix', '板载槽位 #'))} ({slotAlias})
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          {t('profileManager.slotReplaceDesc', { name: targetSlotForProfile.name })}
                        </div>
                      </div>
                    </div>
                    <input 
                      type="radio" 
                      name="slotChoice" 
                      checked={isCurSlot} 
                      onChange={() => setSelectedSlotToWrite(slot.key)}
                      className="accent-[var(--accent-color)]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
