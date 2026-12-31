import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  ArrowLeft,
  Bell,
  Check,
  FolderOpen,
  Gamepad2,
  HelpCircle,
  Keyboard,
  Layers,
  Monitor,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Modal } from './ui/Modal.jsx';
import { Switch } from './ui/Switch.jsx';
import { Button } from './ui/Button.jsx';
import { Badge } from './ui/Badge.jsx';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import { FloatingTooltip } from './ui/FloatingTooltip.jsx';
import CustomSelect from './CustomSelect.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { useToast } from './ToastProvider.jsx';
import { DEFAULT_ONBOARD_SLOTS, profileService } from '../services/profileService.js';
import {
  ALL_DEVICES_SCOPE,
  autoSwitchService,
  getAutoSwitchCategoryLabel,
  getRuleEffectiveSlot,
  getRulesForKeyboardScope,
  getRuleTargetDeviceKey,
  inferAutoSwitchDeviceCategory,
  normalizeExeName,
  normalizeExePath,
  removeAutoSwitchRule,
  removeDeviceFromAutoSwitchConfig,
  setDefaultSlotForDevice,
  toggleRuleEnabled,
  updateRuleSlot,
  updateRuleTargetDevice,
  upsertAutoSwitchRule,
} from '../services/autoSwitchService.js';

const MONOGRAM_TONES = [
  'bg-blue-500/15 text-blue-500 border-blue-500/25',
  'bg-emerald-500/15 text-emerald-500 border-emerald-500/25',
  'bg-violet-500/15 text-violet-500 border-violet-500/25',
  'bg-amber-500/15 text-amber-500 border-amber-500/25',
  'bg-rose-500/15 text-rose-500 border-rose-500/25',
  'bg-indigo-500/15 text-indigo-500 border-indigo-500/25',
];

function getMonogramInfo(name = '', exeName = '') {
  const source = (name || exeName || 'A').trim();
  const initial = source.charAt(0).toUpperCase() || 'A';
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash * 31 + source.charCodeAt(i)) >>> 0;
  }
  return {
    initial,
    toneClass: MONOGRAM_TONES[hash % MONOGRAM_TONES.length],
  };
}

function AppIconBadge({ name, exeName, iconDataUrl, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const { initial, toneClass } = useMemo(() => getMonogramInfo(name, exeName), [name, exeName]);
  const boxClass = size === 'sm' ? 'w-8 h-8 rounded-[var(--radius-control)]' : 'w-10 h-10 rounded-[var(--radius-subcard)]';

  useEffect(() => {
    setImgFailed(false);
  }, [iconDataUrl]);

  if (iconDataUrl && !imgFailed) {
    return (
      <div className={`${boxClass} shrink-0 overflow-hidden border border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-center p-1`}>
        <img
          src={iconDataUrl}
          alt={name || exeName}
          className="w-full h-full object-contain"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} shrink-0 border flex items-center justify-center font-semibold ${
        size === 'sm' ? 'text-xs' : 'text-sm'
      } ${toneClass}`}
    >
      {initial}
    </div>
  );
}

function shortenPath(rawPath = '', exeName = '') {
  const cleaned = (rawPath || '').trim();
  if (!cleaned) return exeName || '';
  if (cleaned.length <= 44) return cleaned;
  const parts = cleaned.replace(/\//g, '\\').split('\\').filter(Boolean);
  if (parts.length <= 3) return cleaned;
  return `${parts[0]}\\...\\${parts[parts.length - 2]}\\${parts[parts.length - 1]}`;
}

function buildSlotOptionsForAliases(aliases = {}) {
  return DEFAULT_ONBOARD_SLOTS.map((slot, idx) => {
    const alias = aliases?.[slot.key] || slot.defaultName;
    return {
      value: slot.key,
      label: `#${idx + 1} · ${alias}`,
    };
  });
}

export function AutoSwitchModal({
  open = false,
  onClose,
  presentation = 'modal',
  config,
  onConfigChange,
  deviceKey = 'default',
  deviceName = '',
  availableDevices = null,
  activeBoardSlot = 'Config1',
  slotAliases = {},
  activeMatchInfo = null,
}) {
  const isPage = presentation === 'page';
  const { t } = useI18n();
  const { addToast } = useToast();

  const [selectedDeviceKey, setSelectedDeviceKey] = useState(deviceKey || 'default');
  const [showDeviceManager, setShowDeviceManager] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pickerTab, setPickerTab] = useState('installed');
  const [searchQuery, setSearchQuery] = useState('');
  const [installedApps, setInstalledApps] = useState([]);
  const [runningApps, setRunningApps] = useState([]);
  const [recentApps, setRecentApps] = useState([]);
  const [isScanningInstalled, setIsScanningInstalled] = useState(false);
  const [isScanningActive, setIsScanningActive] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualExe, setManualExe] = useState('');

  const installedLoadedRef = useRef(false);

  const normalizedDevices = useMemo(() => {
    const list = [];
    const seen = new Set();
    const pushDev = (d) => {
      if (!d || !d.key || d.key === ALL_DEVICES_SCOPE) return;
      if (seen.has(d.key)) return;
      seen.add(d.key);
      list.push({
        key: d.key,
        name: d.name || d.key,
        connected: Boolean(d.connected),
        isActive: Boolean(d.isActive || d.key === deviceKey),
        category: inferAutoSwitchDeviceCategory(d),
      });
    };
    if (Array.isArray(availableDevices)) {
      availableDevices.forEach(pushDev);
      return list;
    }
    if (deviceKey && !seen.has(deviceKey)) {
      pushDev({ key: deviceKey, name: deviceName || deviceKey, connected: false, isActive: true });
    }
    if (list.length === 0) {
      pushDev({ key: 'default', name: deviceName || 'Default Keyboard', connected: false, isActive: true });
    }
    return list;
  }, [availableDevices, deviceKey, deviceName]);

  const hasDevices = normalizedDevices.length > 0;
  const isMultiKeyboard = normalizedDevices.length > 1;
  const useDropdownSelector = normalizedDevices.length >= 3;

  useEffect(() => {
    if (open) {
      setShowDeviceManager(false);
      setSelectedDeviceKey((prev) => {
        if (normalizedDevices.length === 0) return ALL_DEVICES_SCOPE;
        if (prev === ALL_DEVICES_SCOPE && normalizedDevices.length > 1) return prev;
        if (prev && normalizedDevices.some((d) => d.key === prev)) return prev;
        if (deviceKey && normalizedDevices.some((d) => d.key === deviceKey)) return deviceKey;
        return normalizedDevices[0]?.key || ALL_DEVICES_SCOPE;
      });
    }
  }, [open, deviceKey, normalizedDevices]);

  useEffect(() => {
    if (normalizedDevices.length === 0) {
      if (selectedDeviceKey !== ALL_DEVICES_SCOPE) {
        setSelectedDeviceKey(ALL_DEVICES_SCOPE);
      }
      return;
    }
    if (
      selectedDeviceKey !== ALL_DEVICES_SCOPE &&
      !normalizedDevices.some((d) => d.key === selectedDeviceKey)
    ) {
      setSelectedDeviceKey(
        normalizedDevices.length > 1
          ? ALL_DEVICES_SCOPE
          : normalizedDevices[0]?.key || deviceKey || ALL_DEVICES_SCOPE
      );
    }
  }, [deviceKey, selectedDeviceKey, normalizedDevices]);

  const effectiveViewScope =
    normalizedDevices.length === 0
      ? ALL_DEVICES_SCOPE
      : selectedDeviceKey === ALL_DEVICES_SCOPE && isMultiKeyboard
        ? ALL_DEVICES_SCOPE
        : normalizedDevices.find((d) => d.key === selectedDeviceKey)?.key ||
          normalizedDevices[0]?.key ||
          ALL_DEVICES_SCOPE;

  const activeConfigDevice = useMemo(() => {
    if (effectiveViewScope === ALL_DEVICES_SCOPE) {
      return {
        key: ALL_DEVICES_SCOPE,
        name: t('autoSwitch.allKeyboardsTab'),
        connected: normalizedDevices.some((d) => d.connected),
        isActive: false,
      };
    }
    return (
      normalizedDevices.find((d) => d.key === effectiveViewScope) ||
      normalizedDevices[0] || {
        key: ALL_DEVICES_SCOPE,
        name: deviceName || t('autoSwitch.noDeviceConnectedBadge'),
        connected: false,
      }
    );
  }, [effectiveViewScope, normalizedDevices, deviceName, t]);

  const getSlotOptionsForDevice = useCallback(
    (devKey) => {
      if (!devKey || devKey === ALL_DEVICES_SCOPE || devKey === deviceKey) {
        return buildSlotOptionsForAliases(slotAliases);
      }
      const devAliases = profileService.getOnboardSlotAliases(devKey);
      return buildSlotOptionsForAliases(devAliases);
    },
    [deviceKey, slotAliases]
  );

  const topKeyboardOptions = useMemo(
    () =>
      normalizedDevices.map((d) => ({
        value: d.key,
        label: d.name,
        subLabel: d.connected ? t('autoSwitch.deviceConnected') : t('autoSwitch.deviceOffline'),
      })),
    [normalizedDevices, t]
  );

  const fallbackOptions = useMemo(
    () => [
      { value: 'default', label: t('autoSwitch.fallbackDefault') },
      { value: 'keep', label: t('autoSwitch.fallbackKeep') },
    ],
    [t]
  );

  const pickerTabOptions = useMemo(
    () => [
      { value: 'installed', label: t('autoSwitch.tabInstalled') },
      { value: 'active', label: t('autoSwitch.tabActiveRecent') },
    ],
    [t]
  );

  const commitConfig = useCallback(
    async (nextConfig, options = {}) => {
      const removedKey = options?.removedDeviceKey || null;
      const deviceLabels = { ...(nextConfig?.deviceLabels || {}) };
      for (const dev of normalizedDevices) {
        if (dev?.key && dev.key !== removedKey && dev?.name && dev.name !== dev.key) {
          deviceLabels[dev.key] = dev.name;
        }
      }
      if (removedKey) {
        delete deviceLabels[removedKey];
        autoSwitchService.removeDeviceLabel(removedKey);
      }
      const saved = await autoSwitchService.saveConfig({ ...nextConfig, deviceLabels });
      if (removedKey) {
        autoSwitchService.removeDeviceLabel(removedKey);
      }
      onConfigChange?.(saved);
      return saved;
    },
    [normalizedDevices, onConfigChange]
  );

  const refreshInstalledApps = useCallback(async () => {
    setIsScanningInstalled(true);
    try {
      const list = await autoSwitchService.scanInstalledApps();
      setInstalledApps(Array.isArray(list) ? list : []);
      installedLoadedRef.current = true;
    } finally {
      setIsScanningInstalled(false);
    }
  }, []);

  const refreshActiveAndRecent = useCallback(async () => {
    setIsScanningActive(true);
    try {
      const [running, recent] = await Promise.all([
        autoSwitchService.scanRunningApps(false),
        autoSwitchService.getRecentForegroundApps(),
      ]);
      setRunningApps(Array.isArray(running) ? running : []);
      setRecentApps(Array.isArray(recent) ? recent : []);
    } finally {
      setIsScanningActive(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !showPicker) return;
    if (pickerTab === 'installed' && !installedLoadedRef.current) {
      refreshInstalledApps();
    } else if (pickerTab === 'active') {
      refreshActiveAndRecent();
    }
  }, [open, showPicker, pickerTab, refreshInstalledApps, refreshActiveAndRecent]);

  // Live capture foreground window changes while picker is open so user can alt-tab and one-click add
  useEffect(() => {
    if (!open || !showPicker) return undefined;
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (!api || typeof api.onAutoSwitchForeground !== 'function') return undefined;
    const unsub = api.onAutoSwitchForeground((ev) => {
      if (!ev) return;
      const exeName = normalizeExeName(ev.exeName || ev.exe || ev.exePath || ev.path || '');
      const exePath = (ev.exePath || ev.path || '').trim();
      if (!exeName && !exePath) return;
      setRecentApps((prev) => {
        const key = normalizeExePath(exePath) || exeName;
        const filtered = prev.filter(
          (item) => (normalizeExePath(item.exePath) || normalizeExeName(item.exeName)) !== key
        );
        return [
          {
            name: ev.name || ev.title || exeName.replace(/\.exe$/i, ''),
            exeName,
            exePath,
            title: ev.title || '',
            ts: ev.ts || Date.now(),
            iconDataUrl: ev.iconDataUrl || null,
          },
          ...filtered,
        ].slice(0, 24);
      });
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [open, showPicker]);

  const handleToggleMaster = async (checked) => {
    const next = { ...config, enabled: Boolean(checked) };
    await commitConfig(next);
    addToast({
      message: checked ? t('autoSwitch.toastEnabled') : t('autoSwitch.toastDisabled'),
      type: checked ? 'success' : 'info',
    });
  };

  const handleToggleNotify = async (checked) => {
    await commitConfig({ ...config, notify: Boolean(checked) });
  };

  const handleFallbackChange = async (mode) => {
    await commitConfig({ ...config, fallbackMode: mode === 'keep' ? 'keep' : 'default' });
  };

  const handleDefaultSlotForDevice = async (devKey, slotKey) => {
    await commitConfig(setDefaultSlotForDevice(config, devKey, slotKey));
  };

  const handleRuleDeviceChange = async (ruleId, nextTargetDeviceKey) => {
    const fallbackSlot = activeBoardSlot || 'Config1';
    await commitConfig(updateRuleTargetDevice(config, ruleId, nextTargetDeviceKey, fallbackSlot));
  };

  const handleRuleSlotChange = async (ruleId, ruleTargetDeviceKey, slotKey) => {
    const scopeForSlot =
      ruleTargetDeviceKey === ALL_DEVICES_SCOPE
        ? effectiveViewScope === ALL_DEVICES_SCOPE
          ? deviceKey
          : effectiveViewScope
        : ruleTargetDeviceKey;
    await commitConfig(updateRuleSlot(config, ruleId, scopeForSlot, slotKey));
  };

  const handleRuleToggle = async (ruleId, enabled) => {
    await commitConfig(toggleRuleEnabled(config, ruleId, enabled));
  };

  const handleDeleteRule = async (rule) => {
    await commitConfig(removeAutoSwitchRule(config, rule.id));
    addToast({ message: t('autoSwitch.toastRemoved', { name: rule.name }), type: 'info' });
  };

  const handleRemoveOfflineDevice = async (dev) => {
    if (!dev || dev.connected) return;
    const nextCfg = removeDeviceFromAutoSwitchConfig(config, dev.key);
    await commitConfig(nextCfg, { removedDeviceKey: dev.key });
    if (selectedDeviceKey === dev.key) {
      const remaining = normalizedDevices.filter((item) => item.key !== dev.key);
      if (remaining.length > 1) {
        setSelectedDeviceKey(ALL_DEVICES_SCOPE);
      } else {
        setSelectedDeviceKey(remaining[0]?.key || ALL_DEVICES_SCOPE);
      }
    }
    addToast({
      message: t('autoSwitch.toastDeviceRemoved', { name: dev.name }),
      type: 'success',
      duration: 1800,
    });
  };

  const targetScopeForAdd =
    effectiveViewScope === ALL_DEVICES_SCOPE ? ALL_DEVICES_SCOPE : effectiveViewScope;

  const handleAddApp = async (appItem) => {
    let iconDataUrl = appItem.iconDataUrl || null;
    if (!iconDataUrl && appItem.exePath) {
      iconDataUrl = await autoSwitchService.getFileIcon(appItem.exePath);
    }
    const defaultSlot = activeBoardSlot || 'Config1';
    const next = upsertAutoSwitchRule(
      config,
      {
        name: appItem.name,
        exeName: appItem.exeName,
        exePath: appItem.exePath || '',
        iconDataUrl,
      },
      targetScopeForAdd,
      defaultSlot,
      targetScopeForAdd
    );
    await commitConfig(next);
    addToast({
      message: t('autoSwitch.toastAdded', { name: appItem.name || appItem.exeName }),
      type: 'success',
    });
  };

  const handleBrowseExe = async () => {
    const res = await autoSwitchService.selectExeFile();
    if (res && res.unsupported) {
      setShowManualForm(true);
      return;
    }
    if (!res || res.canceled) return;
    await handleAddApp({
      name: res.name || (res.exeName || '').replace(/\.exe$/i, ''),
      exeName: res.exeName,
      exePath: res.exePath,
      iconDataUrl: res.iconDataUrl || null,
    });
  };

  const handleSubmitManualExe = async (e) => {
    e.preventDefault();
    const rawExe = manualExe.trim();
    if (!rawExe) return;
    const normalizedExe = /\.exe$/i.test(rawExe) ? rawExe : `${rawExe}.exe`;
    const displayName = manualName.trim() || normalizedExe.replace(/\.exe$/i, '');
    await handleAddApp({
      name: displayName,
      exeName: normalizedExe,
      exePath: '',
    });
    setManualName('');
    setManualExe('');
    setShowManualForm(false);
  };

  const rules = Array.isArray(config?.rules) ? config.rules : [];

  const visibleRules = useMemo(
    () => getRulesForKeyboardScope(rules, effectiveViewScope),
    [rules, effectiveViewScope]
  );

  // Check whether an app already has a dedicated rule on the currently selected keyboard scope
  const scopedRuleKeys = useMemo(() => {
    const paths = new Set();
    const exes = new Set();
    for (const r of rules) {
      if (getRuleTargetDeviceKey(r) !== targetScopeForAdd) continue;
      const p = normalizeExePath(r.exePath);
      const e = normalizeExeName(r.exeName || r.exePath);
      if (p) paths.add(p);
      if (e) exes.add(e);
    }
    return { paths, exes };
  }, [rules, targetScopeForAdd]);

  const isAppAlreadyAdded = useCallback(
    (item) => {
      const p = normalizeExePath(item?.exePath || '');
      const e = normalizeExeName(item?.exeName || item?.exePath || '');
      if (p && scopedRuleKeys.paths.has(p)) return true;
      return Boolean(e) && scopedRuleKeys.exes.has(e);
    },
    [scopedRuleKeys]
  );

  const mergedActiveApps = useMemo(() => {
    const seen = new Set();
    const out = [];
    const pushUnique = (item, tag) => {
      const p = normalizeExePath(item?.exePath || '');
      const e = normalizeExeName(item?.exeName || item?.exe || item?.exePath || '');
      const key = p || e;
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({
        name: item.name || item.title || e.replace(/\.exe$/i, ''),
        exeName: e,
        exePath: item.exePath || '',
        title: item.title || '',
        iconDataUrl: item.iconDataUrl || null,
        sourceTag: tag,
      });
    };
    for (const r of recentApps) pushUnique(r, t('autoSwitch.sourceRecent'));
    for (const r of runningApps) pushUnique(r, t('autoSwitch.sourceRunning'));
    return out;
  }, [recentApps, runningApps, t]);

  const visiblePickerList = useMemo(() => {
    const list = pickerTab === 'installed' ? installedApps : mergedActiveApps;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => {
      const hay = `${item.name || ''} ${item.exeName || ''} ${item.title || ''} ${item.exePath || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [pickerTab, installedApps, mergedActiveApps, searchQuery]);

  const ruleCountForKeyboard = useCallback(
    (devKey) => getRulesForKeyboardScope(rules, devKey).length,
    [rules]
  );

  const dropdownKeyboardOptions = useMemo(() => {
    if (normalizedDevices.length === 0) return [];
    const options = [];
    if (normalizedDevices.length > 1) {
      options.push({
        value: ALL_DEVICES_SCOPE,
        label: `${t('autoSwitch.allKeyboardsTab')} (${t('autoSwitch.keyboardRuleCount', { count: rules.length })})`,
        subLabel: t('autoSwitch.deviceCountBadge', { count: normalizedDevices.length }),
      });
    }
    for (const d of normalizedDevices) {
      const count = ruleCountForKeyboard(d.key);
      options.push({
        value: d.key,
        label: `${d.name} (${t('autoSwitch.keyboardRuleCount', { count })})`,
        subLabel: d.connected ? t('autoSwitch.deviceConnected') : t('autoSwitch.deviceOffline'),
      });
    }
    return options;
  }, [normalizedDevices, ruleCountForKeyboard, rules.length, t]);

  if (isPage && !open) return null;

  const workspaceToolbar = (
      <div className={`${isPage ? 'px-6 py-4' : 'px-6 py-4'} border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 shrink-0`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
            <AppWindow className="w-4 h-4" strokeWidth={1.85} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className={`${isPage ? 'text-[17px]' : 'text-[15px]'} leading-normal py-0.5 font-semibold font-title text-[var(--text-primary)] truncate`}>
                {t('autoSwitch.title')}
              </h2>
              {activeConfigDevice?.name && (
                <Badge variant="soft" size="sm" className="font-mono max-w-[180px] truncate">
                  {activeConfigDevice.name}
                </Badge>
              )}
              <FloatingTooltip
                width={310}
                interactive
                content={
                  <div className="space-y-1 text-xs leading-relaxed">
                    <div className="font-semibold text-[var(--text-primary)]">{t('autoSwitch.tutorialTitle')}</div>
                    <p className="text-[var(--text-secondary)]">{t('autoSwitch.tutorialBody')}</p>
                  </div>
                }
              >
                <button
                  type="button"
                  aria-label={t('autoSwitch.tutorialTitle')}
                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-help"
                >
                  <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </FloatingTooltip>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-pill)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)]">
            <span className="text-[12.5px] font-medium text-[var(--text-primary)]">{t('autoSwitch.enableMaster')}</span>
            <Switch
              checked={Boolean(config?.enabled)}
              onChange={handleToggleMaster}
              aria-label={t('autoSwitch.enableMaster')}
              data-testid="auto-switch-master-toggle"
            />
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-pill)] bg-[var(--surface-elevated)]/65 border border-[var(--border-hairline)]">
            <Bell className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.75} />
            <span className="text-[12.5px] text-[var(--text-secondary)]">{t('autoSwitch.enableNotify')}</span>
            <Switch
              checked={config?.notify !== false}
              onChange={handleToggleNotify}
              aria-label={t('autoSwitch.enableNotify')}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11.5px] text-[var(--text-muted)] hidden xl:inline">{t('autoSwitch.fallbackLabel')}</span>
            <SegmentedPill
              size="sm"
              options={fallbackOptions}
              value={config?.fallbackMode === 'keep' ? 'keep' : 'default'}
              onChange={handleFallbackChange}
              ariaLabel={t('autoSwitch.fallbackLabel')}
              data-testid="auto-switch-fallback-pill"
            />
          </div>

          {!isPage && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="af-press w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-btn)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
  );

  const mainContentSplit = (
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left: Keyboard Scope Bar + Multi-Keyboard Default Card + Per-Keyboard Rule Cards */}
        <div className="flex-1 min-w-0 overflow-y-auto p-5 custom-scrollbar space-y-4">
          {/* Level 1: Keyboard View & Target Selector Bar */}
          <div
            data-testid="auto-switch-device-bar"
            className="af-lg-subcard px-4 py-2.5 rounded-[var(--radius-card)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
                <Keyboard className="w-3.5 h-3.5" strokeWidth={1.85} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {t('autoSwitch.configuringDevice')}
                  </span>
                  {!isMultiKeyboard && (
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-medium border ${
                        hasDevices && activeConfigDevice.connected
                          ? 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25'
                          : 'bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          hasDevices && activeConfigDevice.connected ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/55'
                        }`}
                      />
                      {hasDevices
                        ? activeConfigDevice.connected
                          ? t('autoSwitch.deviceConnected')
                          : t('autoSwitch.deviceOffline')
                        : t('autoSwitch.noDeviceConnectedBadge')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {t('autoSwitch.configuringDeviceHint')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {!hasDevices ? (
                <div
                  data-testid="auto-switch-device-selector"
                  data-mode="empty"
                  className="px-2.5 py-1.5 rounded-[var(--radius-pill)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/50 text-xs text-[var(--text-muted)]"
                >
                  {t('autoSwitch.noDeviceConnectedBadge')}
                </div>
              ) : useDropdownSelector ? (
                <div
                  data-testid="auto-switch-device-selector"
                  data-mode="dropdown"
                  className="shrink-0"
                >
                  <CustomSelect
                    value={effectiveViewScope}
                    onChange={setSelectedDeviceKey}
                    options={dropdownKeyboardOptions}
                    size="sm"
                    width="w-64"
                  />
                </div>
              ) : isMultiKeyboard ? (
                <div
                  data-testid="auto-switch-device-selector"
                  data-mode="pills"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <button
                    type="button"
                    data-device-key={ALL_DEVICES_SCOPE}
                    aria-pressed={effectiveViewScope === ALL_DEVICES_SCOPE}
                    onClick={() => setSelectedDeviceKey(ALL_DEVICES_SCOPE)}
                    className={`af-press px-2.5 py-1.5 rounded-[var(--radius-pill)] border text-xs font-medium inline-flex items-center gap-1.5 transition-[border-color,background-color,color,scale] cursor-pointer ${
                      effectiveViewScope === ALL_DEVICES_SCOPE
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{t('autoSwitch.allKeyboardsTab')}</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] text-[10px] font-mono tabular-nums">
                      {t('autoSwitch.keyboardRuleCount', { count: rules.length })}
                    </span>
                  </button>

                  {normalizedDevices.map((dev) => {
                    const isSelected = effectiveViewScope === dev.key;
                    const count = ruleCountForKeyboard(dev.key);
                    return (
                      <button
                        key={dev.key}
                        type="button"
                        data-device-key={dev.key}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedDeviceKey(dev.key)}
                        className={`af-press px-2.5 py-1.5 rounded-[var(--radius-pill)] border text-xs font-medium inline-flex items-center gap-1.5 transition-[border-color,background-color,color,scale] cursor-pointer ${
                          isSelected
                            ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/65 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            dev.connected ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/50'
                          }`}
                        />
                        <span className="truncate max-w-[140px]">{dev.name}</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] text-[10px] font-mono tabular-nums">
                          {t('autoSwitch.keyboardRuleCount', { count })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  data-testid="auto-switch-device-selector"
                  data-mode="single"
                  className="shrink-0"
                >
                  <CustomSelect
                    value={effectiveViewScope}
                    onChange={setSelectedDeviceKey}
                    options={topKeyboardOptions}
                    size="sm"
                    width="w-56"
                  />
                </div>
              )}

              <button
                type="button"
                data-testid="auto-switch-device-manage-btn"
                aria-expanded={showDeviceManager}
                onClick={() => setShowDeviceManager((prev) => !prev)}
                className={`af-press px-2.5 py-1.5 rounded-[var(--radius-control)] border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  showDeviceManager
                    ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--accent-color)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>{t('autoSwitch.deviceManageBtn')}</span>
              </button>
            </div>
          </div>

          {showDeviceManager && (
            <div
              data-testid="auto-switch-device-manager-panel"
              className="af-lg-subcard p-4 rounded-[var(--radius-card)] border border-[var(--border-hairline)] space-y-3"
            >
              <div className="flex items-start justify-between gap-3 pb-2 border-b border-[var(--border-hairline)]">
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('autoSwitch.deviceManagerTitle')}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {t('autoSwitch.deviceManagerDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeviceManager(false)}
                  aria-label="Close device manager"
                  className="w-6 h-6 rounded-[var(--radius-control)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>

              {!hasDevices ? (
                <div className="py-4 text-center text-xs text-[var(--text-muted)]">
                  {t('autoSwitch.deviceManagerEmpty')}
                </div>
              ) : (
                <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar pr-0.5">
                  {normalizedDevices.map((dev) => {
                    const count = rules.filter((r) => getRuleTargetDeviceKey(r) === dev.key).length;
                    const defSlot = config?.defaultSlotsByDevice?.[dev.key] || 'Config1';
                    const slotLabel =
                      getSlotOptionsForDevice(dev.key).find((opt) => opt.value === defSlot)?.label || defSlot;
                    return (
                      <div
                        key={dev.key}
                        data-testid="device-manager-row"
                        data-device-key={dev.key}
                        className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/45"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                dev.connected ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/55'
                              }`}
                            />
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {dev.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-hairline)] font-medium shrink-0">
                              {getAutoSwitchCategoryLabel(dev.category)}
                            </span>
                            {dev.isActive && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-medium">
                                {t('autoSwitch.currentDrivingBadge')}
                              </span>
                            )}
                            {!dev.isActive && dev.connected && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/12 text-emerald-500 border border-emerald-500/25 font-medium">
                                {t('autoSwitch.deviceConnected')}
                              </span>
                            )}
                            {!dev.connected && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--surface-card)] text-[var(--text-muted)] border border-[var(--border-hairline)] font-medium">
                                {t('autoSwitch.deviceOfflineRecordBadge')}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {t('autoSwitch.deviceDefaultSummary', { count, slot: slotLabel })}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDeviceKey(dev.key);
                              setShowDeviceManager(false);
                            }}
                            className="af-press px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[11px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            {t('autoSwitch.viewDeviceRules')}
                          </button>

                          {!dev.connected ? (
                            <button
                              type="button"
                              data-testid="device-manager-remove-btn"
                              onClick={() => handleRemoveOfflineDevice(dev)}
                              className="af-press px-2.5 py-1 rounded-[var(--radius-control)] border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-medium text-rose-500 inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                              <span>{t('autoSwitch.removeDeviceRecord')}</span>
                            </button>
                          ) : (
                            <span className="px-2 py-1 rounded-[var(--radius-control)] text-[10.5px] text-[var(--text-muted)] bg-[var(--surface-card)]/60 border border-[var(--border-hairline)]">
                              {t('autoSwitch.deviceOnlineProtected')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {hasDevices && normalizedDevices.every((d) => d.connected) && (
                <p className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
                  {t('autoSwitch.noOfflineRecordsNote')}
                </p>
              )}
            </div>
          )}

          <div
            className={`grid gap-4 ${
              showPicker ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {/* Card 1: Fixed Default Desktop Card (displays ALL keyboards concurrently) */}
            <div
              data-testid="auto-switch-default-card"
              className={`af-lg-card af-squircle p-4 rounded-[var(--radius-card)] border flex flex-col justify-between gap-3 ${
                config?.enabled && activeMatchInfo?.isFallback
                  ? 'af-lg-active-flow border-[var(--accent-color)]/50'
                  : 'border-[var(--border-hairline)]'
              } ${isMultiKeyboard ? 'md:col-span-2 lg:col-span-1' : ''}`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-[var(--radius-subcard)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20 flex items-center justify-center shrink-0">
                    <Monitor className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {t('autoSwitch.defaultDesktopTitle')}
                      </span>
                      {isMultiKeyboard && (
                        <Badge variant="soft" size="sm" className="font-mono">
                          {t('autoSwitch.deviceCountBadge', { count: normalizedDevices.length })}
                        </Badge>
                      )}
                      {config?.enabled && activeMatchInfo?.isFallback && (
                        <Badge variant="success" size="sm">
                          {t('autoSwitch.activeNow')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                      {isMultiKeyboard
                        ? t('autoSwitch.defaultDesktopMultiDesc')
                        : t('autoSwitch.defaultDesktopDesc')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[var(--border-hairline)] max-h-[172px] overflow-y-auto custom-scrollbar space-y-2 pr-0.5">
                {!hasDevices ? (
                  <div
                    data-testid="default-desktop-empty-state"
                    className="px-2.5 py-3 rounded-[var(--radius-control)] border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/25 text-[11.5px] text-[var(--text-muted)] leading-relaxed"
                  >
                    {t('autoSwitch.noConnectedDevicesEmpty')}
                  </div>
                ) : (
                  normalizedDevices.map((dev) => {
                    const devDefaultSlot = config?.defaultSlotsByDevice?.[dev.key] || 'Config1';
                    const devSlotOptions = getSlotOptionsForDevice(dev.key);
                    const isFocusedOrHit =
                      effectiveViewScope === dev.key ||
                      Boolean(config?.enabled && activeMatchInfo?.isFallback && dev.key === deviceKey);
                    return (
                      <div
                        key={dev.key}
                        data-testid="default-desktop-device-row"
                        data-device-key={dev.key}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--radius-control)] border transition-colors ${
                          isFocusedOrHit
                            ? 'border-[var(--accent-color)]/35 bg-[var(--accent-soft)]/35'
                            : 'border-transparent bg-[var(--surface-elevated)]/30'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isMultiKeyboard) setSelectedDeviceKey(dev.key);
                          }}
                          className={`flex items-center gap-1.5 min-w-0 flex-1 text-left ${
                            isMultiKeyboard
                              ? 'cursor-pointer group/devrow'
                              : 'cursor-default'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              dev.connected ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/50'
                            }`}
                          />
                          <span
                            className={`text-[11.5px] font-medium truncate transition-colors ${
                              isMultiKeyboard
                                ? 'text-[var(--text-primary)] group-hover/devrow:text-[var(--accent-color)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                            title={dev.name}
                          >
                            {dev.name}
                          </span>
                          {dev.isActive && isMultiKeyboard && (
                            <span className="text-[9.5px] px-1 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent-color)] font-medium shrink-0">
                              {t('autoSwitch.currentDrivingBadge')}
                            </span>
                          )}
                        </button>
                        <CustomSelect
                          value={devDefaultSlot}
                          onChange={(slotKey) => handleDefaultSlotForDevice(dev.key, slotKey)}
                          options={devSlotOptions}
                          size="sm"
                          width="w-36"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Associated Game / App Cards (filtered by selected keyboard scope) */}
            {visibleRules.map((rule) => {
              const ruleTargetDeviceKey = getRuleTargetDeviceKey(rule);
              const slotLookupDevice =
                ruleTargetDeviceKey === ALL_DEVICES_SCOPE
                  ? effectiveViewScope === ALL_DEVICES_SCOPE
                    ? deviceKey
                    : effectiveViewScope
                  : ruleTargetDeviceKey;
              const effectiveSlot = getRuleEffectiveSlot(rule, slotLookupDevice);
              const ruleSlotOptions = getSlotOptionsForDevice(slotLookupDevice);
              const ruleDeviceOptions = [
                { value: ALL_DEVICES_SCOPE, label: t('autoSwitch.allDevices') },
                ...normalizedDevices.map((d) => ({
                  value: d.key,
                  label: d.name,
                  subLabel: d.connected ? t('autoSwitch.deviceConnected') : t('autoSwitch.deviceOffline'),
                })),
              ];
              if (
                ruleTargetDeviceKey !== ALL_DEVICES_SCOPE &&
                !ruleDeviceOptions.some((o) => o.value === ruleTargetDeviceKey)
              ) {
                ruleDeviceOptions.push({
                  value: ruleTargetDeviceKey,
                  label: config?.deviceLabels?.[ruleTargetDeviceKey] || ruleTargetDeviceKey,
                  subLabel: t('autoSwitch.deviceOffline'),
                });
              }

              const isHit = Boolean(
                config?.enabled &&
                  activeMatchInfo?.rule?.id === rule.id &&
                  (ruleTargetDeviceKey === ALL_DEVICES_SCOPE || ruleTargetDeviceKey === deviceKey)
              );

              return (
                <div
                  key={rule.id}
                  data-testid={`auto-switch-rule-${rule.id}`}
                  className={`af-lg-card af-squircle p-4 rounded-[var(--radius-card)] border flex flex-col justify-between gap-3.5 transition-opacity ${
                    isHit
                      ? 'af-lg-active-flow border-[var(--accent-color)]/55'
                      : 'border-[var(--border-hairline)]'
                  } ${rule.enabled === false ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <AppIconBadge
                        name={rule.name}
                        exeName={rule.exeName}
                        iconDataUrl={rule.iconDataUrl}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-[var(--text-primary)] truncate" title={rule.name}>
                            {rule.name}
                          </span>
                          {isHit && (
                            <Badge variant="success" size="sm">
                              {t('autoSwitch.activeNow')}
                            </Badge>
                          )}
                        </div>
                        <p
                          className="text-[11px] font-mono text-[var(--text-muted)] truncate mt-0.5"
                          title={rule.exePath || rule.exeName}
                        >
                          {shortenPath(rule.exePath, rule.exeName)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Switch
                        checked={rule.enabled !== false}
                        onChange={(checked) => handleRuleToggle(rule.id, checked)}
                        aria-label={rule.name}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule)}
                        title={t('autoSwitch.deleteRuleTitle')}
                        aria-label={t('autoSwitch.deleteRuleTitle')}
                        className="af-press w-7 h-7 rounded-[var(--radius-control)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  {/* Two-level binding rows: 1) Linked Device directly above 2) Target Onboard Slot */}
                  <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] truncate">
                        <Keyboard className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{t('autoSwitch.targetDeviceLabel')}</span>
                      </span>
                      <div data-testid="autoswitch-rule-device-select" className="shrink-0">
                        <CustomSelect
                          value={ruleTargetDeviceKey}
                          onChange={(val) => handleRuleDeviceChange(rule.id, val)}
                          options={ruleDeviceOptions}
                          size="sm"
                          width="w-40"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-secondary)] truncate">
                        {t('autoSwitch.slotLabel')}
                      </span>
                      <div data-testid="autoswitch-rule-slot-select" className="shrink-0">
                        <CustomSelect
                          value={effectiveSlot}
                          onChange={(val) => handleRuleSlotChange(rule.id, ruleTargetDeviceKey, val)}
                          options={ruleSlotOptions}
                          placeholder={t('autoSwitch.unassignedSlot')}
                          size="sm"
                          width="w-40"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Dashed Add Game/App Card */}
            <button
              type="button"
              data-testid="auto-switch-add-btn"
              onClick={() => setShowPicker((prev) => !prev)}
              className={`af-press min-h-[156px] p-4 rounded-[var(--radius-card)] border border-dashed flex flex-col items-center justify-center gap-2 text-center transition-[border-color,background-color,color,scale] cursor-pointer ${
                showPicker
                  ? 'border-[var(--accent-color)] bg-[var(--accent-soft)]/60 text-[var(--accent-color)]'
                  : 'border-[var(--border-hairline)] hover:border-[var(--accent-color)]/60 bg-[var(--surface-elevated)]/30 hover:bg-[var(--accent-soft)]/30 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="w-9 h-9 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center">
                <Plus className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={2} />
              </div>
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {t('autoSwitch.addCardTitle')}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {t('autoSwitch.addCardDesc')}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Right: Add Game / Application Drawer */}
        {showPicker && (
          <aside
            data-testid="auto-switch-picker"
            className="w-[372px] shrink-0 border-l border-[var(--border-hairline)] bg-[var(--surface-glass-subcard,var(--surface-elevated))]/60 flex flex-col min-h-0 af-lg-swap-enter"
          >
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.85} />
                  <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {t('autoSwitch.pickerTitle')}
                  </h3>
                </div>
                <p className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">
                  {t('autoSwitch.bindingTargetHint', {
                    device:
                      targetScopeForAdd === ALL_DEVICES_SCOPE
                        ? t('autoSwitch.allDevices')
                        : activeConfigDevice.name,
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPicker(false)}
                aria-label="Close picker"
                className="w-6 h-6 rounded-[var(--radius-control)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-3 space-y-2.5 border-b border-[var(--border-hairline)] shrink-0">
              <SegmentedPill
                size="sm"
                options={pickerTabOptions}
                value={pickerTab}
                onChange={setPickerTab}
                className="w-full"
                ariaLabel={t('autoSwitch.pickerTitle')}
                data-testid="auto-switch-picker-tabs"
              />

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('autoSwitch.searchPlaceholder')}
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={pickerTab === 'installed' ? refreshInstalledApps : refreshActiveAndRecent}
                  title={t('autoSwitch.refreshBtn')}
                  className="af-press h-8 px-2.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 text-xs cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      (pickerTab === 'installed' ? isScanningInstalled : isScanningActive) ? 'animate-spin' : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>
              </div>
            </div>

            {/* App List */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5 custom-scrollbar">
              {(pickerTab === 'installed' ? isScanningInstalled : isScanningActive) && visiblePickerList.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  {t('autoSwitch.scanning')}
                </div>
              ) : visiblePickerList.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-[var(--text-muted)] leading-relaxed">
                  {pickerTab === 'installed' ? t('autoSwitch.emptyInstalled') : t('autoSwitch.emptyActive')}
                </div>
              ) : (
                visiblePickerList.map((app, idx) => {
                  const added = isAppAlreadyAdded(app);
                  const rowKey = `${app.exePath || app.exeName}_${idx}`;
                  return (
                    <div
                      key={rowKey}
                      className="flex items-center justify-between gap-2.5 p-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)]/70 bg-[var(--surface-elevated)]/45 hover:border-[var(--accent-color)]/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <AppIconBadge
                          name={app.name}
                          exeName={app.exeName}
                          iconDataUrl={app.iconDataUrl}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate" title={app.name}>
                            {app.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-[var(--text-muted)] truncate">
                            <span className="truncate">{app.exeName}</span>
                            {(app.source || app.sourceTag) && (
                              <span className="px-1.5 py-0.2 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10px] shrink-0">
                                {app.source || app.sourceTag}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={added}
                        onClick={() => handleAddApp(app)}
                        className={`af-press shrink-0 px-2.5 py-1 rounded-[var(--radius-control)] text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                          added
                            ? 'bg-emerald-500/12 text-emerald-500 border border-emerald-500/25 cursor-default'
                            : 'bg-[var(--accent-soft)] text-[var(--accent-color)] hover:bg-[var(--accent-color)] hover:text-[var(--accent-text)] cursor-pointer'
                        }`}
                      >
                        {added ? (
                          <>
                            <Check className="w-3 h-3" strokeWidth={2} />
                            <span>{t('autoSwitch.addedBadge')}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" strokeWidth={2} />
                            <span>{t('autoSwitch.addAction')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {pickerTab === 'active' && (
              <div className="px-3.5 py-2 border-t border-[var(--border-hairline)] bg-[var(--accent-soft)]/35 text-[11px] text-[var(--text-secondary)] flex items-start gap-2 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{t('autoSwitch.switchWindowHint')}</span>
              </div>
            )}

            {/* Footer: Browse Local .exe or Manual Fallback */}
            <div className="p-3 border-t border-[var(--border-hairline)] shrink-0 space-y-2">
              {showManualForm ? (
                <form onSubmit={handleSubmitManualExe} className="space-y-2">
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder={t('autoSwitch.manualNamePlaceholder')}
                    data-testid="auto-switch-manual-name"
                    className="w-full px-2.5 py-1.5 text-xs rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                  />
                  <input
                    type="text"
                    value={manualExe}
                    onChange={(e) => setManualExe(e.target.value)}
                    placeholder={t('autoSwitch.manualExePlaceholder')}
                    data-testid="auto-switch-manual-exe"
                    required
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <Button variant="secondary" size="sm" type="button" onClick={() => setShowManualForm(false)}>
                      {t('autoSwitch.cancel')}
                    </Button>
                    <Button variant="primary" size="sm" type="submit" data-testid="auto-switch-manual-submit">
                      {t('autoSwitch.confirmAdd')}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleBrowseExe}
                    icon={<FolderOpen className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    className="flex-1 justify-center"
                    data-testid="auto-switch-browse-exe-btn"
                  >
                    {t('autoSwitch.browseExeBtn')}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowManualForm(true)}
                    title={t('autoSwitch.manualAddBtn')}
                    className="af-press px-2.5 h-8 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    .exe
                  </button>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
  );

  if (isPage) {
    return (
      <div
        data-testid="auto-switch-page"
        data-presentation="page"
        aria-label={t('autoSwitch.title')}
        className="flex-1 min-h-0 w-full flex overflow-hidden af-page-crossfade px-3 pb-3 pt-2 gap-3 relative z-10"
      >
        <aside data-glass="panel" className="sidebar af-lg-panel af-squircle !m-0 w-[220px] shrink-0 rounded-[var(--radius-panel)] p-3 flex flex-col justify-between gap-3 overflow-y-auto custom-scrollbar">
          <div className="space-y-3">
            <button
              type="button"
              onClick={onClose}
              className="af-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:bg-[var(--surface-elevated)] text-[12.5px] font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.85} />
              <span>{t('appearance.back', '返回')}</span>
            </button>

            <div className="px-2 pt-1 text-[11.5px] font-semibold text-[var(--text-muted)] tracking-wide">
              {t('autoSwitch.shortTitle', '自动切换板载')}
            </div>

            <nav className="space-y-1">
              {isMultiKeyboard && (
                <button
                  type="button"
                  onClick={() => setSelectedDeviceKey(ALL_DEVICES_SCOPE)}
                  className={`af-press w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-in-panel-12)] text-[13px] font-medium transition-colors cursor-pointer ${
                    effectiveViewScope === ALL_DEVICES_SCOPE
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold border border-[var(--accent-color)]/30'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]/70 border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Layers className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{t('autoSwitch.allKeyboardsTab')}</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums opacity-80">{rules.length}</span>
                </button>
              )}

              {normalizedDevices.map((dev) => {
                const isSelected = effectiveViewScope === dev.key;
                const count = ruleCountForKeyboard(dev.key);
                return (
                  <button
                    key={dev.key}
                    type="button"
                    onClick={() => setSelectedDeviceKey(dev.key)}
                    className={`af-press w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-in-panel-12)] text-[13px] font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold border border-[var(--accent-color)]/30'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]/70 border border-transparent'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          dev.connected ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/50'
                        }`}
                      />
                      <span className="truncate">{dev.name}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <span className="text-[9.5px] px-1 py-0.2 rounded bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] text-[var(--text-muted)]">
                        {getAutoSwitchCategoryLabel(dev.category)}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums opacity-80">{count}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="px-3 py-2.5 rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/55 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                  {config?.enabled ? t('autoSwitch.enabledStatus', '已开启') : t('autoSwitch.disabledStatus', '未开启')}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    config?.enabled ? 'bg-emerald-500' : 'bg-[var(--text-muted)]/50'
                  }`}
                />
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)] font-mono tabular-nums">
                {t('autoSwitch.keyboardRuleCount', { count: rules.length })}
              </div>
            </div>
          </div>
        </aside>

        <section className="panel-operation af-lg-panel af-squircle flex-1 min-w-0 flex flex-col overflow-hidden rounded-[var(--radius-panel)]">
          {workspaceToolbar}
          {mainContentSplit}
        </section>
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      hideHeader
      size="xl"
      ariaLabel={t('autoSwitch.title')}
      className="w-[1040px] max-w-[94vw] h-[680px] max-h-[86vh]"
      bodyClassName="!p-0 flex flex-col overflow-hidden"
      data-testid="auto-switch-modal"
    >
      {workspaceToolbar}
      {mainContentSplit}
    </Modal>
  );
}

export default AutoSwitchModal;
