import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Download,
  Edit3,
  FileCode2,
  FolderOpen,
  FolderUp,
  Gamepad2,
  Globe,
  Info,
  Keyboard,
  Link2,
  Lock,
  Monitor,
  MoreVertical,
  Mouse,
  Package,
  PackageCheck,
  PackagePlus,
  Plus,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
  Terminal,
  Trash2,
  Upload,
  Workflow,
  X,
} from 'lucide-react';
import {
  SDK_ACCESS_MODES,
  SDK_ARCHITECTURE_PRINCIPLES,
  SDK_VERIFY_COMMAND,
  SDK_VERIFY_GATES,
  SDK_MANIFEST_TEMPLATE,
  SDK_AI_PROMPTS,
} from '../constants/extensionSdkDocs.js';
import { LiquidMenuPortal } from './LiquidMenuPortal.jsx';
import {
  CAPABILITY_META,
  OFFICIAL_EXTENSION_REGISTRY,
  OFFICIAL_SOURCE_META,
  SUPPORT_MODE_META,
  createDefaultInstalledState,
  filterExtensions,
  isExtensionUpdateAvailable,
  validateCustomSourceUrl,
  validateLocalExtensionManifest,
} from '../constants/extensionRegistrySeed.js';
import { Button, Switch, Badge, Modal, Input } from './ui/index.js';
import { HairlineDivider } from './ui/LiquidGlass3Primitives.jsx';
import ThemeContext from '../theme/ThemeContext.jsx';

const STORAGE_INSTALLED_KEY = 'astraflux_ext_installed_v1';
const STORAGE_CUSTOM_SOURCES_KEY = 'astraflux_ext_custom_sources_v1';
const STORAGE_LOCAL_MANIFESTS_KEY = 'astraflux_ext_local_manifests_v1';
const AUTO_REFRESH_COOLDOWN_MS = 60_000;
let lastExtAutoRefreshAtMs = 0;

function safeReadStorage(key, fallback) {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, value) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy mode errors
  }
}

function getExtensionIcon(ext) {
  if (ext?.type === 'device') {
    if (ext.category === 'keyboard') return Keyboard;
    if (ext.category === 'mouse') return Mouse;
    if (ext.category === 'pad') return Gamepad2;
    return Cpu;
  }
  if (ext?.category === 'automation') return Workflow;
  if (ext?.category === 'lighting') return Sparkles;
  if (ext?.category === 'display') return Monitor;
  return Sliders;
}

function getCapabilityDisplayLabel(capId) {
  const meta = CAPABILITY_META[capId];
  return meta ? `${meta.label} (${capId})` : capId;
}

/**
 * Inspect an uploaded .afext archive or .json manifest file.
 * For .afext (ZIP archive), inspects ZIP magic header PK\x03\x04 and attempts
 * to extract an uncompressed manifest.json entry or raw JSON payload.
 */
async function readLocalPackageFile(file) {
  const fileName = file?.name || '';
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.json')) {
    const text = await file.text();
    return {
      fileName,
      format: 'json',
      rawText: text,
      note: '已读取 manifest.json 清单文件，等待校验',
    };
  }

  if (lower.endsWith('.afext')) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const isZip =
      bytes.length >= 4 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      (bytes[2] === 0x03 || bytes[2] === 0x05) &&
      (bytes[3] === 0x04 || bytes[3] === 0x06);

    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const trimmed = decoded.trim();

    if (!isZip && trimmed.startsWith('{')) {
      return {
        fileName,
        format: 'afext-json',
        rawText: trimmed,
        note: '检测到 JSON 封装的 .afext 开发包',
      };
    }

    if (isZip) {
      // Best-effort locate uncompressed manifest.json object inside ZIP stream
      const markerIdx = decoded.indexOf('manifest.json');
      if (markerIdx !== -1) {
        const jsonStart = decoded.indexOf('{', markerIdx);
        if (jsonStart !== -1) {
          let depth = 0;
          let inStr = false;
          let escaped = false;
          for (let i = jsonStart; i < decoded.length; i += 1) {
            const ch = decoded[i];
            if (inStr) {
              if (escaped) {
                escaped = false;
              } else if (ch === '\\') {
                escaped = true;
              } else if (ch === '"') {
                inStr = false;
              }
            } else if (ch === '"') {
              inStr = true;
            } else if (ch === '{') {
              depth += 1;
            } else if (ch === '}') {
              depth -= 1;
              if (depth === 0) {
                const candidate = decoded.slice(jsonStart, i + 1);
                try {
                  JSON.parse(candidate);
                  return {
                    fileName,
                    format: 'afext-zip',
                    rawText: candidate,
                    note: '已从 .afext 归档中提取 manifest.json 并通过结构读取',
                  };
                } catch {
                  break;
                }
              }
            }
          }
        }
      }

      return {
        fileName,
        format: 'afext-zip-compressed',
        rawText: '',
        error:
          '检测到压缩态 .afext 归档（ZIP）。当前纯前端模式无法直接解压 Deflate 流，请同时选择包内的 manifest.json 或粘贴清单 JSON 完成校验导入。',
      };
    }

    return {
      fileName,
      format: 'unknown',
      rawText: '',
      error: '无法识别该 .afext 文件头（既非标准 ZIP 归档也非 JSON 清单）',
    };
  }

  return {
    fileName,
    format: 'unsupported',
    rawText: '',
    error: '仅支持选择 .json（manifest.json）或 .afext 扩展包文件',
  };
}

export function ExtensionCenterView({
  initialSubView = 'installed',
  registry = OFFICIAL_EXTENSION_REGISTRY,
  registryExtensions = null,
  installedState,
  emptyShellMode = false,
  safeMode = false,
  onToggleEmptyShellMode = null,
  onToggleExtension,
  onInstallExtension,
  onUninstallExtension,
  onImportLocalManifest,
  onImportLocalArchive = null,
  onRefreshRegistries = null,
  onExtensionsChanged,
  customSources,
  onAddCustomSource,
  onUpdateCustomSource,
  onRemoveCustomSource,
  onTestCustomSource = null,
  autoOpenLocalImport = false,
  onAutoOpenLocalImportHandled = null,
  sparklinkDbUpdater = null,
  onOpenProbe = null,
  onToast,
  className = '',
}) {
  const themeCtx = useContext(ThemeContext);
  const isLg3 = useMemo(() => {
    if (themeCtx?.activeTheme?.surface?.style === 'liquid-glass-3') return true;
    if (typeof document !== 'undefined') {
      return document.documentElement?.getAttribute('data-surface-style') === 'liquid-glass-3';
    }
    return false;
  }, [themeCtx?.activeTheme?.surface?.style]);

  const [subView, setSubView] = useState(
    initialSubView === 'store' ? 'store' : initialSubView === 'docs' ? 'docs' : 'installed'
  );
  useEffect(() => {
    setSubView(
      initialSubView === 'store' ? 'store' : initialSubView === 'docs' ? 'docs' : 'installed'
    );
  }, [initialSubView]);
  const [docsSection, setDocsSection] = useState('guide'); // 'guide' | 'prompts' | 'manifest'
  const [copiedPromptId, setCopiedPromptId] = useState(null);
  const [expandedPromptIds, setExpandedPromptIds] = useState({});
  const [showSafeModeModal, setShowSafeModeModal] = useState(false);
  const [isRelaunchingSafeMode, setIsRelaunchingSafeMode] = useState(false);
  const copyTimerRef = useRef(null);

  // Controlled / uncontrolled installed state
  const isInstalledControlled = installedState !== undefined && installedState !== null;
  const [internalInstalled, setInternalInstalled] = useState(() => {
    const saved = safeReadStorage(STORAGE_INSTALLED_KEY, null);
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return saved;
    }
    return createDefaultInstalledState(registry);
  });

  const activeInstalledMap = isInstalledControlled ? installedState : internalInstalled;

  // Local imported manifests (persisted so imported dev packages remain visible)
  const [localManifests, setLocalManifests] = useState(() => {
    const saved = safeReadStorage(STORAGE_LOCAL_MANIFESTS_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  // Controlled / uncontrolled custom sources
  const isSourcesControlled = Array.isArray(customSources);
  const [internalSources, setInternalSources] = useState(() => {
    const saved = safeReadStorage(STORAGE_CUSTOM_SOURCES_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  const activeCustomSources = isSourcesControlled ? customSources : internalSources;

  // Filters & search state for View 1 (Installed)
  const [installedQuery, setInstalledQuery] = useState('');
  const [installedFilter, setInstalledFilter] = useState('all'); // 'all' | 'device' | 'feature' | 'updatable'

  // Filters & search state for View 2 (Store)
  const [storeQuery, setStoreQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState('all'); // 'all' | 'installed' | 'updatable' | 'device' | 'feature'
  const [isRefreshingStore, setIsRefreshingStore] = useState(false);
  const [busyIds, setBusyIds] = useState({});

  // Menu & modal states
  const [openMenuId, setOpenMenuId] = useState(null);
  const [openMenuExt, setOpenMenuExt] = useState(null);
  const [openMenuPos, setOpenMenuPos] = useState({ top: 0, left: 0, openUpward: false });
  const openMenuAnchorRef = useRef(null);
  const spkdbInputRef = useRef(null);
  const [detailExtension, setDetailExtension] = useState(null);
  const [uninstallTarget, setUninstallTarget] = useState(null);
  const [showCustomSourcesModal, setShowCustomSourcesModal] = useState(false);
  const [showLocalImportModal, setShowLocalImportModal] = useState(false);

  // Custom sources form state
  const [sourceNameInput, setSourceNameInput] = useState('');
  const [sourceUrlInput, setSourceUrlInput] = useState('');
  const [sourceValidationError, setSourceValidationError] = useState('');
  const [sourceValidationWarnings, setSourceValidationWarnings] = useState([]);
  const [editingSourceId, setEditingSourceId] = useState(null);
  const [editingSourceName, setEditingSourceName] = useState('');
  const [sourceTestStatus, setSourceTestStatus] = useState({});
  const [lastRegistrySync, setLastRegistrySync] = useState(null);
  const activeEnabledCustomSourcesCount = useMemo(
    () => activeCustomSources.filter((s) => s && s.enabled !== false).length,
    [activeCustomSources]
  );

  // Local import modal state
  const fileInputRef = useRef(null);
  const [importFileName, setImportFileName] = useState('');
  const [importRawJson, setImportRawJson] = useState('');
  const [importReadNote, setImportReadNote] = useState('');
  const [importReadError, setImportReadError] = useState('');
  const [importValidation, setImportValidation] = useState(null);
  const [unsignedConfirmed, setUnsignedConfirmed] = useState(false);
  const [showPasteEditor, setShowPasteEditor] = useState(false);

  // Inline feedback banner fallback if onToast is omitted
  const [inlineNotice, setInlineNotice] = useState(null);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Close portaled popover menu on outside click, Escape, scroll, or resize
  useEffect(() => {
    if (!openMenuId) return undefined;
    const closeMenu = () => {
      setOpenMenuId(null);
      setOpenMenuExt(null);
    };
    const handlePointerDown = (e) => {
      if (
        !e.target?.closest?.('[data-ext-menu-root="true"]') &&
        !e.target?.closest?.('[data-ext-menu-portal="true"]')
      ) {
        closeMenu();
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
    };
  }, [openMenuId]);

  const handleToggleExtMenu = useCallback((e, ext) => {
    if (openMenuId === ext.id) {
      setOpenMenuId(null);
      setOpenMenuExt(null);
      return;
    }
    const triggerEl = e.currentTarget;
    openMenuAnchorRef.current = triggerEl;
    const rect = triggerEl.getBoundingClientRect();
    const menuW = 204;
    const estMenuH = ext.id === 'sparklink-keyboard' ? 176 : 92;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1366;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 860;
    const openUpward = rect.bottom + estMenuH + 12 > vh && rect.top - estMenuH - 12 > 0;
    const left = Math.max(8, Math.min(vw - menuW - 8, rect.right - menuW));
    const top = openUpward
      ? Math.max(8, rect.top - estMenuH - 6)
      : Math.min(vh - estMenuH - 8, rect.bottom + 6);
    setOpenMenuPos({ top, left, openUpward });
    setOpenMenuExt(ext);
    setOpenMenuId(ext.id);
  }, [openMenuId]);

  const emitToast = useCallback(
    (message, type = 'success') => {
      if (typeof onToast === 'function') {
        onToast({ message, type });
        return;
      }
      setInlineNotice({ message, type });
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => {
        setInlineNotice(null);
      }, 2600);
    },
    [onToast]
  );

  const handleCopyText = useCallback(
    async (id, text, successMessage) => {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else if (typeof document !== 'undefined') {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        setCopiedPromptId(id);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedPromptId(null), 2000);
        emitToast(successMessage || '已复制到剪贴板', 'success');
      } catch {
        emitToast('复制失败，请手动选中文本复制', 'error');
      }
    },
    [emitToast]
  );

  const handleConfirmSafeModeRelaunch = useCallback(async () => {
    const targetSafeMode = !safeMode;
    setIsRelaunchingSafeMode(true);
    try {
      if (typeof window !== 'undefined' && window.electronAPI?.relaunchSafeMode) {
        const res = await window.electronAPI.relaunchSafeMode({ safeMode: targetSafeMode });
        if (res?.success) {
          emitToast(
            targetSafeMode ? '正在重启进入安全模式...' : '正在退出安全模式并重启...',
            'info'
          );
          setShowSafeModeModal(false);
          return;
        }
      }
      if (typeof window !== 'undefined' && window.location) {
        const url = new URL(window.location.href);
        if (targetSafeMode) {
          url.searchParams.set('safe_mode', '1');
          url.searchParams.set('empty_shell', '1');
        } else {
          url.searchParams.delete('safe_mode');
          url.searchParams.set('empty_shell', '0');
        }
        url.searchParams.set('modal', 'settings');
        url.searchParams.set('section', 'extensions');
        window.location.assign(url.toString());
      }
    } catch (err) {
      emitToast(`切换安全模式失败: ${err?.message || err}`, 'error');
    } finally {
      setIsRelaunchingSafeMode(false);
      setShowSafeModeModal(false);
    }
  }, [safeMode, emitToast]);

  // Combined catalog: merged external/official registry + locally imported manifests (deduped by id)
  const catalogExtensions = useMemo(() => {
    const baseList = Array.isArray(registryExtensions)
      ? registryExtensions
      : Array.isArray(registry?.extensions)
        ? registry.extensions
        : [];
    const byId = new Map();
    for (const item of baseList) {
      if (item && item.id) byId.set(item.id, item);
    }
    for (const localItem of localManifests) {
      if (localItem && localItem.id) {
        byId.set(localItem.id, localItem);
      }
    }
    return Array.from(byId.values());
  }, [registryExtensions, registry, localManifests]);

  // Derived lists & counters (fold SparkLink DB update directly into sparklink-keyboard)
  const isSparklinkInstalled = Boolean(activeInstalledMap['sparklink-keyboard']);
  const hasSparklinkDbUpdate = Boolean(
    isSparklinkInstalled && sparklinkDbUpdater?.dbCheckResult?.hasLibUpdate
  );
  const isCheckingAnyUpdate = Boolean(isRefreshingStore || sparklinkDbUpdater?.isCheckingDb);

  const installedExtensions = useMemo(
    () => filterExtensions(catalogExtensions, { statusFilter: 'installed', installedMap: activeInstalledMap }),
    [catalogExtensions, activeInstalledMap]
  );

  const updatableExtensions = useMemo(() => {
    const base = filterExtensions(catalogExtensions, { statusFilter: 'updatable', installedMap: activeInstalledMap });
    if (hasSparklinkDbUpdate && !base.some((e) => e.id === 'sparklink-keyboard')) {
      const sparklinkExt = catalogExtensions.find((e) => e.id === 'sparklink-keyboard');
      if (sparklinkExt) return [...base, sparklinkExt];
    }
    return base;
  }, [catalogExtensions, activeInstalledMap, hasSparklinkDbUpdate]);

  const availableToInstallCount = useMemo(
    () =>
      filterExtensions(catalogExtensions, {
        statusFilter: 'available',
        installedMap: activeInstalledMap,
      }).length,
    [catalogExtensions, activeInstalledMap]
  );

  const enabledCount = useMemo(
    () =>
      installedExtensions.filter((ext) => activeInstalledMap[ext.id]?.enabled !== false).length,
    [installedExtensions, activeInstalledMap]
  );

  const filteredInstalledList = useMemo(() => {
    const typeFilter =
      installedFilter === 'device' || installedFilter === 'feature' ? installedFilter : 'all';
    const statusFilter = installedFilter === 'updatable' ? 'updatable' : 'installed';
    const list = filterExtensions(catalogExtensions, {
      query: installedQuery,
      typeFilter,
      statusFilter,
      installedMap: activeInstalledMap,
    });
    if (statusFilter === 'updatable' && hasSparklinkDbUpdate && !list.some((e) => e.id === 'sparklink-keyboard')) {
      const matched = filterExtensions(catalogExtensions, {
        query: installedQuery,
        typeFilter,
        statusFilter: 'installed',
        installedMap: activeInstalledMap,
      }).find((e) => e.id === 'sparklink-keyboard');
      if (matched) return [...list, matched];
    }
    return list;
  }, [catalogExtensions, installedQuery, installedFilter, activeInstalledMap, hasSparklinkDbUpdate]);

  const filteredStoreList = useMemo(() => {
    let typeFilter = 'all';
    let statusFilter = 'all';
    if (storeFilter === 'device' || storeFilter === 'feature') {
      typeFilter = storeFilter;
    } else if (storeFilter === 'installed' || storeFilter === 'updatable') {
      statusFilter = storeFilter;
    }
    const list = filterExtensions(catalogExtensions, {
      query: storeQuery,
      typeFilter,
      statusFilter,
      installedMap: activeInstalledMap,
    });
    if (statusFilter === 'updatable' && hasSparklinkDbUpdate && !list.some((e) => e.id === 'sparklink-keyboard')) {
      const matched = filterExtensions(catalogExtensions, {
        query: storeQuery,
        typeFilter,
        statusFilter: 'installed',
        installedMap: activeInstalledMap,
      }).find((e) => e.id === 'sparklink-keyboard');
      if (matched) return [...list, matched];
    }
    return list;
  }, [catalogExtensions, storeQuery, storeFilter, activeInstalledMap, hasSparklinkDbUpdate]);

  const commitInstalledState = useCallback(
    (updater, meta) => {
      const nextState =
        typeof updater === 'function' ? updater(activeInstalledMap) : updater;
      if (!isInstalledControlled) {
        setInternalInstalled(nextState);
        safeWriteStorage(STORAGE_INSTALLED_KEY, nextState);
      }
      if (typeof onExtensionsChanged === 'function') {
        onExtensionsChanged(nextState, meta);
      }
      return nextState;
    },
    [activeInstalledMap, isInstalledControlled, onExtensionsChanged]
  );

  const handleToggle = useCallback(
    (ext, nextEnabled) => {
      const currentEntry = activeInstalledMap[ext.id];
      if (!currentEntry?.installed) return;

      commitInstalledState(
        (prev) => ({
          ...prev,
          [ext.id]: {
            ...prev[ext.id],
            enabled: Boolean(nextEnabled),
          },
        }),
        { action: 'toggle', extensionId: ext.id, enabled: Boolean(nextEnabled), extension: ext }
      );

      if (typeof onToggleExtension === 'function') {
        onToggleExtension(ext.id, Boolean(nextEnabled), ext);
      }

      emitToast(
        nextEnabled ? `已启用扩展：${ext.name}` : `已停用扩展：${ext.name}`,
        'info'
      );
    },
    [activeInstalledMap, commitInstalledState, onToggleExtension, emitToast]
  );

  const handleInstallOrUpdate = useCallback(
    async (ext, isUpdate = false) => {
      if (!ext || busyIds[ext.id]) return;
      setBusyIds((prev) => ({ ...prev, [ext.id]: true }));

      try {
        // Unified update for sparklink-keyboard: apply pending SparkLink DB update first
        const isPureDbUpdate =
          isUpdate &&
          ext.id === 'sparklink-keyboard' &&
          hasSparklinkDbUpdate &&
          !isExtensionUpdateAvailable(ext, activeInstalledMap[ext.id]);

        if (
          isUpdate &&
          ext.id === 'sparklink-keyboard' &&
          hasSparklinkDbUpdate &&
          typeof sparklinkDbUpdater?.onApplyDbUpdate === 'function'
        ) {
          await sparklinkDbUpdater.onApplyDbUpdate();
          if (isPureDbUpdate) {
            emitToast(`已更新星闪外设适配数据库至 V${sparklinkDbUpdater.dbCheckResult?.cloudLibVersion || ''}`, 'success');
            return;
          }
        }

        let hostResult = null;
        if (typeof onInstallExtension === 'function') {
          hostResult = await onInstallExtension(ext, { isUpdate, silent: true });
          if (hostResult && hostResult.success === false) {
            emitToast(hostResult.error || `安装失败：${ext.name}`, 'error');
            return;
          }
        } else {
          await new Promise((resolve) => setTimeout(resolve, 200));
        }

        commitInstalledState(
          (prev) => ({
            ...prev,
            [ext.id]: {
              installed: true,
              enabled: prev[ext.id]?.enabled !== false,
              version: ext.version,
              installedAt: new Date().toISOString().slice(0, 10),
              source: ext.verified ? 'official' : ext.source || 'custom',
              verified: Boolean(ext.verified),
            },
          }),
          {
            action: isUpdate ? 'update' : 'install',
            extensionId: ext.id,
            extension: ext,
          }
        );

        emitToast(
          isUpdate
            ? `已更新 ${ext.name} 至 v${ext.version}`
            : `已安装并热加载 ${ext.name}（v${ext.version}）`,
          'success'
        );
      } catch (err) {
        emitToast(err?.message || `安装失败：${ext.name}`, 'error');
      } finally {
        setBusyIds((prev) => {
          const next = { ...prev };
          delete next[ext.id];
          return next;
        });
      }
    },
    [busyIds, commitInstalledState, onInstallExtension, emitToast]
  );

  const handleUpdateAll = useCallback(async () => {
    if (updatableExtensions.length === 0) {
      emitToast('当前所有已安装扩展均已是最新版本', 'info');
      return;
    }

    const extOnlyUpdates = updatableExtensions.filter(
      (ext) => isExtensionUpdateAvailable(ext, activeInstalledMap[ext.id])
    );

    if (hasSparklinkDbUpdate && typeof sparklinkDbUpdater?.onApplyDbUpdate === 'function') {
      await sparklinkDbUpdater.onApplyDbUpdate();
    }

    if (extOnlyUpdates.length > 0) {
      commitInstalledState(
        (prev) => {
          const next = { ...prev };
          for (const ext of extOnlyUpdates) {
            next[ext.id] = {
              ...next[ext.id],
              installed: true,
              version: ext.version,
              installedAt: new Date().toISOString().slice(0, 10),
            };
          }
          return next;
        },
        {
          action: 'update-all',
          extensionIds: extOnlyUpdates.map((e) => e.id),
        }
      );

      if (typeof onInstallExtension === 'function') {
        extOnlyUpdates.forEach((ext) => onInstallExtension(ext, { isUpdate: true }));
      }
    }

    emitToast(`已一键更新 ${updatableExtensions.length} 个扩展包`, 'success');
  }, [updatableExtensions, activeInstalledMap, hasSparklinkDbUpdate, sparklinkDbUpdater, commitInstalledState, onInstallExtension, emitToast]);

  const handleConfirmUninstall = useCallback(() => {
    const ext = uninstallTarget;
    if (!ext) return;

    commitInstalledState(
      (prev) => {
        const next = { ...prev };
        delete next[ext.id];
        return next;
      },
      { action: 'uninstall', extensionId: ext.id, extension: ext }
    );

    if (ext.source === 'local-dev') {
      setLocalManifests((prev) => {
        const next = prev.filter((item) => item.id !== ext.id);
        safeWriteStorage(STORAGE_LOCAL_MANIFESTS_KEY, next);
        return next;
      });
    }

    if (typeof onUninstallExtension === 'function') {
      onUninstallExtension(ext.id, ext);
    }

    setUninstallTarget(null);
    emitToast(`已安全卸载扩展：${ext.name}`, 'warning');
  }, [uninstallTarget, commitInstalledState, onUninstallExtension, emitToast]);

  const handleRefreshStore = useCallback(async ({ silent = false } = {}) => {
    if (isRefreshingStore || sparklinkDbUpdater?.isCheckingDb) return;
    setIsRefreshingStore(true);
    try {
      const tasks = [];
      if (typeof onRefreshRegistries === 'function') {
        tasks.push(onRefreshRegistries());
      }
      if (!silent && isSparklinkInstalled && typeof sparklinkDbUpdater?.onCheckDbUpdate === 'function') {
        tasks.push(sparklinkDbUpdater.onCheckDbUpdate());
      }
      if (tasks.length === 0) {
        if (!silent) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          emitToast('扩展与内置适配库索引已刷新，当前为最新目录', 'success');
        }
        return;
      }
      const results = await Promise.allSettled(tasks);
      const regRes = results[0]?.status === 'fulfilled' ? results[0].value : null;
      if (regRes) {
        setLastRegistrySync({
          ...regRes,
          checkedAt: Date.now(),
        });
      }
      if (silent) return;
      if (regRes?.offlineFallback) {
        emitToast('云端扩展源暂不可达，已保留本地目录', 'info');
      } else if (regRes?.officialFallbackUsed) {
        emitToast(`已通过镜像源刷新扩展目录（共 ${regRes?.count ?? catalogExtensions.length} 项）`, 'success');
      } else {
        emitToast(`已检查扩展与星闪适配库更新（共 ${regRes?.count ?? catalogExtensions.length} 项）`, 'success');
      }
    } catch {
      if (!silent) {
        emitToast('刷新失败，已保留本地目录', 'warning');
      }
    } finally {
      setIsRefreshingStore(false);
    }
  }, [isRefreshingStore, sparklinkDbUpdater, isSparklinkInstalled, onRefreshRegistries, catalogExtensions.length, emitToast]);

  // 进入扩展管理页面时自动静默拉取一次云端源（60 秒冷却防抖，避免频繁切页刷请求）
  useEffect(() => {
    if (typeof onRefreshRegistries !== 'function') return;
    const now = Date.now();
    if (now - lastExtAutoRefreshAtMs < AUTO_REFRESH_COOLDOWN_MS) return;
    lastExtAutoRefreshAtMs = now;
    handleRefreshStore({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRefreshRegistries]);

  // Custom sources handlers
  const handleAddSourceSubmit = useCallback(
    (e) => {
      e.preventDefault();
      const check = validateCustomSourceUrl(sourceUrlInput);
      if (!check.valid) {
        setSourceValidationError(check.error || '仓库地址校验失败');
        setSourceValidationWarnings([]);
        return;
      }

      const officialUrls = [OFFICIAL_SOURCE_META.url, ...(OFFICIAL_SOURCE_META.mirrorUrls || [])].map((u) => u.toLowerCase());
      if (officialUrls.includes(check.normalizedUrl.toLowerCase())) {
        setSourceValidationError('该地址为内置官方仓库源，无需重复添加');
        return;
      }

      const duplicate = activeCustomSources.some(
        (s) => (s.url || '').toLowerCase() === check.normalizedUrl.toLowerCase()
      );
      if (duplicate) {
        setSourceValidationError('该自定义仓库地址已存在');
        return;
      }

      const newSource = {
        id: `custom-${Date.now()}`,
        name: sourceNameInput.trim() || new URL(check.normalizedUrl).hostname,
        url: check.normalizedUrl,
        enabled: true,
        verified: false,
        unsigned: true,
        isLocalDev: check.isLocalDev,
        addedAt: new Date().toISOString().slice(0, 10),
      };

      if (!isSourcesControlled) {
        const nextList = [...internalSources, newSource];
        setInternalSources(nextList);
        safeWriteStorage(STORAGE_CUSTOM_SOURCES_KEY, nextList);
      }

      if (typeof onAddCustomSource === 'function') {
        onAddCustomSource(newSource);
      }

      setSourceNameInput('');
      setSourceUrlInput('');
      setSourceValidationError('');
      setSourceValidationWarnings([]);
      emitToast(`已添加未签名第三方源：${newSource.name}`, 'warning');
    },
    [
      sourceUrlInput,
      sourceNameInput,
      activeCustomSources,
      isSourcesControlled,
      internalSources,
      onAddCustomSource,
      emitToast,
    ]
  );

  const handleToggleSourceEnabled = useCallback(
    (source, nextEnabled) => {
      if (!source || source.readonly) return;
      if (!isSourcesControlled) {
        const nextList = internalSources.map((item) =>
          item.id === source.id ? { ...item, enabled: Boolean(nextEnabled) } : item
        );
        setInternalSources(nextList);
        safeWriteStorage(STORAGE_CUSTOM_SOURCES_KEY, nextList);
      }
      if (typeof onUpdateCustomSource === 'function') {
        onUpdateCustomSource(source.id, { enabled: Boolean(nextEnabled) });
      }
      emitToast(
        nextEnabled ? `已启用仓库源：${source.name}` : `已停用仓库源：${source.name}`,
        'info'
      );
    },
    [isSourcesControlled, internalSources, onUpdateCustomSource, emitToast]
  );

  const handleSaveSourceName = useCallback(
    (source) => {
      if (!source || source.readonly) return;
      const trimmed = editingSourceName.trim();
      if (!trimmed) {
        emitToast('仓库源名称不能为空', 'warning');
        return;
      }
      if (!isSourcesControlled) {
        const nextList = internalSources.map((item) =>
          item.id === source.id ? { ...item, name: trimmed } : item
        );
        setInternalSources(nextList);
        safeWriteStorage(STORAGE_CUSTOM_SOURCES_KEY, nextList);
      }
      if (typeof onUpdateCustomSource === 'function') {
        onUpdateCustomSource(source.id, { name: trimmed });
      }
      setEditingSourceId(null);
      setEditingSourceName('');
      emitToast(`已更新仓库源名称：${trimmed}`, 'success');
    },
    [editingSourceName, isSourcesControlled, internalSources, onUpdateCustomSource, emitToast]
  );

  const handleTestSource = useCallback(
    async (sourceKey, urlsOrSource, { isOfficial = false } = {}) => {
      setSourceTestStatus((prev) => ({
        ...prev,
        [sourceKey]: { state: 'testing' },
      }));
      const start = performance.now();
      try {
        let res;
        if (typeof onTestCustomSource === 'function') {
          res = await onTestCustomSource(urlsOrSource, { allowLocalhost: !isOfficial });
        } else {
          const candidates = Array.isArray(urlsOrSource)
            ? urlsOrSource
            : [typeof urlsOrSource === 'string' ? urlsOrSource : urlsOrSource?.url].filter(Boolean);
          let lastErr = '连接失败';
          for (let i = 0; i < candidates.length; i += 1) {
            try {
              const r = await fetch(candidates[i], { headers: { Accept: 'application/json' } });
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              const data = await r.json();
              if (data?.registryVersion === 1 && Array.isArray(data?.extensions)) {
                res = {
                  ok: true,
                  latencyMs: Math.max(1, Math.round(performance.now() - start)),
                  count: data.extensions.length,
                  fallbackUsed: i > 0,
                  url: candidates[i],
                };
                break;
              }
              lastErr = 'JSON 格式不符合 registryVersion=1 规范';
            } catch (err) {
              lastErr = err?.message || String(err);
            }
          }
          if (!res) {
            res = {
              ok: false,
              latencyMs: Math.max(1, Math.round(performance.now() - start)),
              count: 0,
              error: lastErr,
            };
          }
        }
        setSourceTestStatus((prev) => ({
          ...prev,
          [sourceKey]: {
            state: res?.ok ? 'ok' : 'error',
            latencyMs: res?.latencyMs || 0,
            count: res?.count || 0,
            fallbackUsed: Boolean(res?.fallbackUsed),
            error: res?.error || null,
          },
        }));
      } catch (err) {
        setSourceTestStatus((prev) => ({
          ...prev,
          [sourceKey]: {
            state: 'error',
            latencyMs: Math.max(1, Math.round(performance.now() - start)),
            count: 0,
            error: err?.message || '连接失败',
          },
        }));
      }
    },
    [onTestCustomSource]
  );

  const handleRemoveSource = useCallback(
    (source) => {
      if (!source || source.readonly) return;
      if (!isSourcesControlled) {
        const nextList = internalSources.filter((item) => item.id !== source.id);
        setInternalSources(nextList);
        safeWriteStorage(STORAGE_CUSTOM_SOURCES_KEY, nextList);
      }
      if (typeof onRemoveCustomSource === 'function') {
        onRemoveCustomSource(source.id, source);
      }
      setSourceTestStatus((prev) => {
        const next = { ...prev };
        delete next[source.id];
        return next;
      });
      if (editingSourceId === source.id) {
        setEditingSourceId(null);
        setEditingSourceName('');
      }
      emitToast(`已移除自定义源：${source.name}`, 'info');
    },
    [isSourcesControlled, internalSources, onRemoveCustomSource, editingSourceId, emitToast]
  );

  // Local import handlers
  const resetLocalImportState = useCallback(() => {
    setImportFileName('');
    setImportRawJson('');
    setImportReadNote('');
    setImportReadError('');
    setImportValidation(null);
    setUnsignedConfirmed(false);
    setShowPasteEditor(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const openLocalImportFallback = useCallback(() => {
    resetLocalImportState();
    setShowLocalImportModal(true);
  }, [resetLocalImportState]);

  const handleImportButtonClick = useCallback(async () => {
    if (typeof onImportLocalArchive === 'function') {
      await onImportLocalArchive({
        onFallbackFilePicker: openLocalImportFallback,
      });
      return;
    }
    openLocalImportFallback();
  }, [onImportLocalArchive, openLocalImportFallback]);

  useEffect(() => {
    if (!autoOpenLocalImport) return;
    openLocalImportFallback();
    onAutoOpenLocalImportHandled?.();
  }, [autoOpenLocalImport, openLocalImportFallback, onAutoOpenLocalImportHandled]);

  const runManifestValidation = useCallback((rawText) => {
    setImportRawJson(rawText);
    if (!rawText || !rawText.trim()) {
      setImportValidation(null);
      return;
    }
    const result = validateLocalExtensionManifest(rawText);
    setImportValidation(result);
  }, []);

  const handleFileSelected = useCallback(
    async (file) => {
      if (!file) return;
      setImportReadError('');
      setImportReadNote('');
      setImportFileName(file.name);

      try {
        const res = await readLocalPackageFile(file);
        if (res.error) {
          setImportReadError(res.error);
          setImportValidation(null);
          if (res.format === 'afext-zip-compressed') {
            setShowPasteEditor(true);
          }
          return;
        }
        setImportReadNote(res.note || '');
        runManifestValidation(res.rawText);
      } catch (err) {
        setImportReadError(`文件读取失败：${err?.message || '未知错误'}`);
        setImportValidation(null);
      }
    },
    [runManifestValidation]
  );

  const handleConfirmLocalImport = useCallback(() => {
    if (!importValidation?.valid || !importValidation.manifest || !unsignedConfirmed) return;
    const manifest = importValidation.manifest;

    setLocalManifests((prev) => {
      const filtered = prev.filter((item) => item.id !== manifest.id);
      const next = [...filtered, manifest];
      safeWriteStorage(STORAGE_LOCAL_MANIFESTS_KEY, next);
      return next;
    });

    commitInstalledState(
      (prev) => ({
        ...prev,
        [manifest.id]: {
          installed: true,
          enabled: true,
          version: manifest.version,
          installedAt: manifest.updatedAt,
          source: 'local-dev',
          verified: false,
        },
      }),
      { action: 'import-local', extensionId: manifest.id, extension: manifest }
    );

    if (typeof onImportLocalManifest === 'function') {
      onImportLocalManifest(manifest);
    }

    setShowLocalImportModal(false);
    resetLocalImportState();
    setSubView('installed');
    emitToast(`已导入本地未签名扩展：${manifest.name} (v${manifest.version})`, 'warning');
  }, [
    importValidation,
    unsignedConfirmed,
    commitInstalledState,
    onImportLocalManifest,
    resetLocalImportState,
    emitToast,
  ]);

  const cardSurfaceClass = isLg3
    ? 'lg3-inset-card bg-[var(--surface-glass-card)] border border-[var(--border-hairline)]'
    : 'af-lg-card af-squircle bg-[var(--surface-glass-card)] border border-[var(--border-hairline)]';

  const heroSurfaceClass = isLg3
    ? 'lg3-focal-inset bg-[var(--surface-glass-card)] border border-[var(--border-hairline)]'
    : 'af-lg-card af-squircle bg-[var(--surface-glass-card)] border border-[var(--border-hairline)]';

  return (
    <div
      data-testid="extension-center-view"
      data-subview={subView}
      className={`mx-auto w-full max-w-6xl space-y-3.5 text-[var(--text-primary)] af-page-crossfade ${className}`}
    >
      {safeMode && (
        <div
          data-testid="ext-safe-mode-banner"
          className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-card,14px)] bg-amber-500/10 border border-amber-500/35 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--text-primary)]">
                当前处于安全模式（0 驱动纯空壳）
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                已跳过第三方外部扩展自动加载，便于排查冲突或卸载异常扩展包。
              </div>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            data-testid="ext-exit-safe-mode-btn"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => setShowSafeModeModal(true)}
          >
            退出安全模式并正常重启
          </Button>
        </div>
      )}
      {inlineNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-[var(--radius-control,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
            <span className="truncate">{inlineNotice.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setInlineNotice(null)}
            aria-label="关闭提示"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1: 我的扩展 (Default)                                             */}
      {/* ===================================================================== */}
      {subView === 'installed' && (
        <>
          {/* Compact Single-Row Action Toolbar */}
          <section
            data-testid="ext-installed-hero"
            className={`${heroSurfaceClass} px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5`}
            style={{ borderRadius: 'var(--radius-card, 16px)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-[var(--radius-control,10px)] flex items-center justify-center shrink-0 border border-[var(--border-hairline)]"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-color)',
                }}
              >
                <Puzzle className="w-4 h-4" strokeWidth={1.85} />
              </div>
              <h2 className="text-[15px] font-semibold font-title text-[var(--text-primary)] whitespace-nowrap">
                我的扩展
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] tabular-nums">
                <Package className="w-3 h-3 text-[var(--accent-color)]" />
                {installedExtensions.length}
              </span>
              <span
                title={`运行中 ${enabledCount}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] tabular-nums"
              >
                <CheckCircle2 className="w-3 h-3 text-[#00A85E] dark:text-[#34D399]" />
                {enabledCount}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="w-40 sm:w-52">
                <Input
                  size="sm"
                  value={installedQuery}
                  onChange={(e) => setInstalledQuery(e.target.value)}
                  placeholder="搜索扩展..."
                  aria-label="搜索已安装扩展"
                  prefixIcon={<Search className="w-3.5 h-3.5" />}
                  suffix={
                    installedQuery ? (
                      <button
                        type="button"
                        onClick={() => setInstalledQuery('')}
                        aria-label="清空搜索"
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null
                  }
                />
              </div>

              {updatableExtensions.length > 0 && (
                <Button
                  variant="soft"
                  size="sm"
                  data-testid="ext-update-all-btn"
                  icon={<ArrowUpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  onClick={handleUpdateAll}
                >
                  更新 ({updatableExtensions.length})
                </Button>
              )}

              {typeof onToggleEmptyShellMode === 'function' && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(emptyShellMode)}
                  data-testid="empty-shell-toggle"
                  onClick={() => onToggleEmptyShellMode(!emptyShellMode)}
                  title="切换 0 驱动纯空壳底座模式（保留外部 .afext 扩展）"
                  className={`af-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-pill,9999px)] text-xs font-medium border transition-[background-color,border-color,color] cursor-pointer whitespace-nowrap ${
                    emptyShellMode
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                      emptyShellMode ? 'bg-[var(--accent-color)]' : 'bg-[var(--text-muted)]/55'
                    }`}
                  />
                  <span>纯空壳模式</span>
                </button>
              )}

              {typeof onOpenProbe === 'function' && (
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="ext-open-probe-btn"
                  icon={<Monitor className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  onClick={onOpenProbe}
                >
                  硬件探测
                </Button>
              )}

              <Button
                variant="secondary"
                size="sm"
                data-testid="ext-open-docs-btn"
                icon={<BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={() => setSubView('docs')}
              >
                开发文档
              </Button>

              <Button
                variant="secondary"
                size="sm"
                data-testid="ext-safe-mode-btn"
                icon={<Shield className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={() => setShowSafeModeModal(true)}
              >
                {safeMode ? '退出安全模式' : '安全模式'}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                data-testid="ext-import-local-btn"
                icon={<FolderUp className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={handleImportButtonClick}
              >
                + 导入
              </Button>

              <Button
                variant="primary"
                size="sm"
                data-testid="ext-open-store-btn"
                icon={<Store className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={() => setSubView('store')}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span>扩展仓库</span>
                  {availableToInstallCount > 0 && (
                    <span
                      data-testid="ext-store-badge-count"
                      className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[10px] font-semibold rounded-full bg-current/15 tabular-nums"
                    >
                      {availableToInstallCount}
                    </span>
                  )}
                </span>
              </Button>
            </div>
          </section>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* Compact Lightweight Overview Strip */}
          <div
            data-testid="ext-overview-strip"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
          >
            {[
              {
                label: '已装 / 运行中',
                value: `${installedExtensions.length} / ${enabledCount}`,
                tone: 'var(--accent-color)',
              },
              {
                label: '设备驱动扩展',
                value: `${catalogExtensions.filter((e) => e.type === 'device').length} 款`,
                tone: 'var(--text-primary)',
              },
              {
                label: '生态功能插件',
                value: `${catalogExtensions.filter((e) => e.type === 'feature').length} 款`,
                tone: 'var(--text-primary)',
              },
              {
                label: '运行与信任态',
                value: safeMode ? '安全模式' : `已验签 · ${1 + activeEnabledCustomSourcesCount} 源`,
                tone: safeMode ? 'var(--text-primary)' : 'var(--accent-color)',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`${cardSurfaceClass} px-3.5 py-2.5 flex items-center justify-between gap-2`}
                style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
              >
                <span className="text-[11px] text-[var(--text-muted)] truncate">
                  {stat.label}
                </span>
                <span
                  className="text-xs font-mono font-semibold tabular-nums shrink-0"
                  style={{ color: stat.tone }}
                >
                  {stat.value}
                </span>
              </div>
            ))}
          </div>

          {/* Filter Capsule Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="已安装扩展筛选">
              {[
                { key: 'all', label: '全部', count: installedExtensions.length },
                {
                  key: 'device',
                  label: '设备插件',
                  count: installedExtensions.filter((e) => e.type === 'device').length,
                },
                {
                  key: 'feature',
                  label: '功能插件',
                  count: installedExtensions.filter((e) => e.type === 'feature').length,
                },
                {
                  key: 'updatable',
                  label: '可更新',
                  count: updatableExtensions.length,
                },
              ].map((pill) => {
                const active = installedFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setInstalledFilter(pill.key)}
                    className={`af-press px-2.5 py-1 text-xs font-medium rounded-[var(--radius-pill,9999px)] border transition-[background-color,border-color,color] cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-transparent shadow-sm'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`text-[10px] tabular-nums px-1.5 rounded-full ${
                        active ? 'bg-current/15' : 'bg-[var(--surface-glass-card)] text-[var(--text-muted)]'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="ext-check-updates-btn"
              onClick={handleRefreshStore}
              disabled={isCheckingAnyUpdate}
              className="af-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${isCheckingAnyUpdate ? 'animate-spin' : ''}`} />
              <span>{isCheckingAnyUpdate ? '检查中...' : updatableExtensions.length > 0 ? '重新检查' : '检查更新'}</span>
            </button>
          </div>

          {/* Installed Extension Cards Grid */}
          {filteredInstalledList.length === 0 ? (
            <div
              className={`${cardSurfaceClass} p-6 text-center flex flex-col items-center justify-center gap-2.5`}
              style={{ borderRadius: 'var(--radius-card, 16px)' }}
            >
              <div className="w-10 h-10 rounded-[var(--radius-control,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)]">
                <PackagePlus className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {installedExtensions.length === 0 ? '暂无已安装扩展' : '无匹配扩展'}
              </h3>
              <div className="flex items-center gap-2 pt-0.5">
                {installedExtensions.length > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setInstalledQuery('');
                      setInstalledFilter('all');
                    }}
                  >
                    重置筛选
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Store className="w-3.5 h-3.5" />}
                  onClick={() => setSubView('store')}
                >
                  前往扩展仓库
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3" data-testid="ext-installed-list">
              {filteredInstalledList.map((ext) => {
                const entry = activeInstalledMap[ext.id] || {};
                const isEnabled = entry.enabled !== false;
                const installedVersion = entry.version || ext.version;
                const hasDbUpdate = ext.id === 'sparklink-keyboard' && hasSparklinkDbUpdate;
                const hasUpdate = isExtensionUpdateAvailable(ext, entry) || hasDbUpdate;
                const isVerified = Boolean(ext.verified && entry.verified !== false);
                const IconComp = getExtensionIcon(ext);
                const isBusy = Boolean(busyIds[ext.id]);

                return (
                  <article
                    key={ext.id}
                    data-testid={`ext-installed-card-${ext.id}`}
                    className={`${cardSurfaceClass} p-3.5 flex flex-col justify-between gap-2.5 transition-opacity ${
                      isEnabled ? 'opacity-100' : 'opacity-70'
                    }`}
                    style={{ borderRadius: 'var(--radius-card, 16px)' }}
                  >
                    {/* Top Row: Icon + Name + Controls */}
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className="w-9 h-9 rounded-[var(--radius-control,10px)] flex items-center justify-center shrink-0 border border-[var(--border-hairline)]"
                          style={{
                            backgroundColor:
                              ext.type === 'device'
                                ? 'var(--accent-soft)'
                                : 'var(--surface-elevated)',
                            color:
                              ext.type === 'device'
                                ? 'var(--accent-color)'
                                : 'var(--text-primary)',
                          }}
                        >
                          <IconComp className="w-4 h-4" strokeWidth={1.75} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                              {ext.name}
                            </h3>
                            {isVerified ? (
                              <ShieldCheck
                                className="w-3.5 h-3.5 text-[#00A85E] dark:text-[#34D399] shrink-0"
                                title="官方已验签"
                              />
                            ) : (
                              <Badge variant="warning" size="sm">
                                <ShieldAlert className="w-3 h-3 shrink-0" />
                                <span>未签名开发源</span>
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            <span>v{installedVersion}</span>
                            {hasUpdate && (
                              <span className="text-[#D97706] dark:text-[#FBBF24] font-sans font-medium">
                                {hasDbUpdate && !isExtensionUpdateAvailable(ext, entry)
                                  ? `· 库 V${sparklinkDbUpdater?.dbCheckResult?.cloudLibVersion || ''}`
                                  : `· v${ext.version}`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Actions */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasUpdate && (
                          <Button
                            variant="soft"
                            size="sm"
                            loading={isBusy}
                            icon={<ArrowUpCircle className="w-3.5 h-3.5" />}
                            onClick={() => handleInstallOrUpdate(ext, true)}
                          >
                            更新
                          </Button>
                        )}

                        <Switch
                          size="sm"
                          checked={isEnabled}
                          onChange={(nextVal) => handleToggle(ext, nextVal)}
                        />

                        <div className="relative" data-ext-menu-root="true">
                          <button
                            type="button"
                            aria-label={`${ext.name} 更多操作`}
                            aria-expanded={openMenuId === ext.id}
                            onClick={(e) => handleToggleExtMenu(e, ext)}
                            className="af-press w-7 h-7 inline-flex items-center justify-center rounded-[var(--radius-control,8px)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] border border-transparent hover:border-[var(--border-hairline)] transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Single-Line Truncated Summary */}
                    <p
                      title={ext.description}
                      className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] line-clamp-2 min-h-[2.25rem]"
                    >
                      {ext.description}
                    </p>

                    {/* Compact Capability Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--border-hairline)]">
                      <Badge variant={ext.type === 'device' ? 'accent' : 'neutral'} size="sm">
                        {ext.type === 'device' ? '设备' : '功能'}
                      </Badge>
                      {ext.type === 'device' && ext.supportMode && SUPPORT_MODE_META[ext.supportMode] && (
                        <span
                          title={SUPPORT_MODE_META[ext.supportMode].description}
                          className="inline-flex items-center px-2 py-0.5 text-[10.5px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          {SUPPORT_MODE_META[ext.supportMode].label}
                        </span>
                      )}
                      {ext.id === 'sparklink-keyboard' && sparklinkDbUpdater?.libVersion && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-mono font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] tabular-nums">
                          <Database className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            库 {sparklinkDbUpdater.libVersion} · {sparklinkDbUpdater.deviceCount} 键盘 / {sparklinkDbUpdater.axisCount} 轴体
                          </span>
                        </span>
                      )}
                      {(ext.provides || []).map((cap) => (
                        <span
                          key={`p-${cap}`}
                          title={getCapabilityDisplayLabel(cap)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--accent-soft)] text-[var(--accent-color)]"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] shrink-0" />
                          <span>{CAPABILITY_META[cap]?.label || cap}</span>
                        </span>
                      ))}
                      {(ext.requires || []).map((cap) => (
                        <span
                          key={`r-${cap}`}
                          title={getCapabilityDisplayLabel(cap)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          <span className="w-1.5 h-1.5 rounded-full border border-current shrink-0" />
                          <span>{CAPABILITY_META[cap]?.label || cap}</span>
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: 扩展仓库 (Store)                                               */}
      {/* ===================================================================== */}
      {subView === 'store' && (
        <>
          {/* Compact Single-Row Store Toolbar */}
          <section
            data-testid="ext-store-hero"
            className={`${heroSurfaceClass} px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5`}
            style={{ borderRadius: 'var(--radius-card, 16px)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="ext-back-to-installed-btn"
                onClick={() => setSubView('installed')}
                aria-label="返回我的扩展"
                className="af-press w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={2} />
              </button>
              <h2 className="text-[15px] font-semibold font-title text-[var(--text-primary)] whitespace-nowrap">
                扩展仓库
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] tabular-nums">
                {catalogExtensions.length}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="w-40 sm:w-52">
                <Input
                  size="sm"
                  value={storeQuery}
                  onChange={(e) => setStoreQuery(e.target.value)}
                  placeholder="搜索仓库..."
                  aria-label="搜索扩展仓库"
                  prefixIcon={<Search className="w-3.5 h-3.5" />}
                  suffix={
                    storeQuery ? (
                      <button
                        type="button"
                        onClick={() => setStoreQuery('')}
                        aria-label="清空仓库搜索"
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null
                  }
                />
              </div>

              {typeof onToggleEmptyShellMode === 'function' && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(emptyShellMode)}
                  data-testid="empty-shell-toggle"
                  onClick={() => onToggleEmptyShellMode(!emptyShellMode)}
                  title="切换 0 驱动纯空壳底座模式（保留外部 .afext 扩展）"
                  className={`af-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-pill,9999px)] text-xs font-medium border transition-[background-color,border-color,color] cursor-pointer whitespace-nowrap ${
                    emptyShellMode
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/45'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                      emptyShellMode ? 'bg-[var(--accent-color)]' : 'bg-[var(--text-muted)]/55'
                    }`}
                  />
                  <span>纯空壳模式</span>
                </button>
              )}

              <button
                type="button"
                data-testid="ext-store-refresh-btn"
                onClick={handleRefreshStore}
                title="刷新仓库"
                aria-label="刷新仓库"
                className="af-press w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshingStore ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
              </button>

              <Button
                variant="secondary"
                size="sm"
                data-testid="ext-store-docs-btn"
                icon={<BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={() => setSubView('docs')}
              >
                开发文档
              </Button>

              <Button
                variant="secondary"
                size="sm"
                data-testid="ext-custom-sources-btn"
                icon={<Link2 className="w-3.5 h-3.5" strokeWidth={1.85} />}
                onClick={() => {
                  setSourceValidationError('');
                  setSourceValidationWarnings([]);
                  setShowCustomSourcesModal(true);
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span>自定义仓库源</span>
                  {activeCustomSources.length > 0 && (
                    <span className="px-1.5 text-[10px] font-semibold rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] tabular-nums">
                      {activeCustomSources.length}
                    </span>
                  )}
                </span>
              </Button>
            </div>
          </section>

          {isLg3 && <HairlineDivider inset={false} />}

          {/* Store Filter Capsules + Trust Pill */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="扩展仓库筛选">
              {[
                { key: 'all', label: '全部', count: catalogExtensions.length },
                { key: 'installed', label: '已安装', count: installedExtensions.length },
                { key: 'updatable', label: '可更新', count: updatableExtensions.length },
                {
                  key: 'device',
                  label: '设备驱动',
                  count: catalogExtensions.filter((e) => e.type === 'device').length,
                },
                {
                  key: 'feature',
                  label: '功能插件',
                  count: catalogExtensions.filter((e) => e.type === 'feature').length,
                },
              ].map((pill) => {
                const active = storeFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStoreFilter(pill.key)}
                    className={`af-press px-2.5 py-1 text-xs font-medium rounded-[var(--radius-pill,9999px)] border transition-[background-color,border-color,color] cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-transparent shadow-sm'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`text-[10px] tabular-nums px-1.5 rounded-full ${
                        active ? 'bg-current/15' : 'bg-[var(--surface-glass-card)] text-[var(--text-muted)]'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#00A85E] dark:text-[#34D399]" />
                <span>Ed25519</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-[var(--accent-color)]" />
                <span>
                  {1 + activeEnabledCustomSourcesCount} 源
                  {lastRegistrySync?.officialFallbackUsed
                    ? ' · 镜像'
                    : lastRegistrySync?.offlineFallback
                      ? ' · 离线'
                      : ''}
                </span>
              </span>
            </div>
          </div>

          {/* Store Card Grid */}
          {filteredStoreList.length === 0 ? (
            <div
              className={`${cardSurfaceClass} p-6 text-center flex flex-col items-center gap-2`}
              style={{ borderRadius: 'var(--radius-card, 16px)' }}
            >
              <Search className="w-6 h-6 text-[var(--text-muted)]" strokeWidth={1.5} />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                未匹配到相关扩展包
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStoreQuery('');
                  setStoreFilter('all');
                }}
              >
                查看全部扩展
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3" data-testid="ext-store-list">
              {filteredStoreList.map((ext) => {
                const entry = activeInstalledMap[ext.id];
                const isInstalled = Boolean(entry?.installed);
                const hasDbUpdate = isInstalled && ext.id === 'sparklink-keyboard' && hasSparklinkDbUpdate;
                const hasUpdate = isExtensionUpdateAvailable(ext, entry) || hasDbUpdate;
                const isBusy = Boolean(busyIds[ext.id]);
                const IconComp = getExtensionIcon(ext);

                return (
                  <article
                    key={ext.id}
                    data-testid={`ext-store-card-${ext.id}`}
                    className={`${cardSurfaceClass} p-3.5 flex flex-col justify-between gap-2.5 transition-[border-color]`}
                    style={{ borderRadius: 'var(--radius-card, 16px)' }}
                  >
                    {/* Top Row: Icon + Name + Install Action */}
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className="w-9 h-9 rounded-[var(--radius-control,10px)] flex items-center justify-center shrink-0 border border-[var(--border-hairline)]"
                          style={{
                            backgroundColor:
                              ext.type === 'device'
                                ? 'var(--accent-soft)'
                                : 'var(--surface-elevated)',
                            color:
                              ext.type === 'device'
                                ? 'var(--accent-color)'
                                : 'var(--text-primary)',
                          }}
                        >
                          <IconComp className="w-4 h-4" strokeWidth={1.75} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                              {ext.name}
                            </h3>
                            {ext.verified ? (
                              <ShieldCheck
                                className="w-3.5 h-3.5 text-[#00A85E] dark:text-[#34D399] shrink-0"
                                title="官方已验签"
                              />
                            ) : (
                              <Badge variant="warning" size="sm">
                                <ShieldAlert className="w-3 h-3 shrink-0" />
                                <span>未签名开发源</span>
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            <span>v{ext.version}</span>
                            <span>{ext.sizeLabel}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDetailExtension(ext)}
                          title="查看能力详情"
                          aria-label={`查看 ${ext.name} 详情`}
                          className="af-press w-7 h-7 inline-flex items-center justify-center rounded-[var(--radius-control,8px)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>

                        {!isInstalled ? (
                          <Button
                            variant="primary"
                            size="sm"
                            loading={isBusy}
                            data-testid={`ext-install-btn-${ext.id}`}
                            icon={<Plus className="w-3.5 h-3.5" strokeWidth={2} />}
                            onClick={() => handleInstallOrUpdate(ext, false)}
                          >
                            {isBusy ? '安装中' : '安装'}
                          </Button>
                        ) : hasUpdate ? (
                          <Button
                            variant="soft"
                            size="sm"
                            loading={isBusy}
                            data-testid={`ext-update-btn-${ext.id}`}
                            icon={<ArrowUpCircle className="w-3.5 h-3.5" strokeWidth={1.85} />}
                            onClick={() => handleInstallOrUpdate(ext, true)}
                          >
                            {isBusy ? '更新中' : '更新'}
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            data-testid={`ext-installed-btn-${ext.id}`}
                            icon={<Check className="w-3.5 h-3.5 text-[#00A85E] dark:text-[#34D399]" strokeWidth={2} />}
                            onClick={() => setSubView('installed')}
                          >
                            已安装
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Single-Line Truncated Summary */}
                    <p
                      title={ext.description}
                      className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] line-clamp-2 min-h-[2.25rem]"
                    >
                      {ext.description}
                    </p>

                    {/* Compact Capability Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--border-hairline)]">
                      <Badge variant={ext.type === 'device' ? 'accent' : 'neutral'} size="sm">
                        {ext.type === 'device' ? '设备' : '功能'}
                      </Badge>
                      {ext.type === 'device' && ext.supportMode && SUPPORT_MODE_META[ext.supportMode] && (
                        <span
                          title={SUPPORT_MODE_META[ext.supportMode].description}
                          className="inline-flex items-center px-2 py-0.5 text-[10.5px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          {SUPPORT_MODE_META[ext.supportMode].label}
                        </span>
                      )}
                      {ext.id === 'sparklink-keyboard' && sparklinkDbUpdater?.libVersion && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-mono font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] tabular-nums">
                          <Database className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            库 {sparklinkDbUpdater.libVersion} · {sparklinkDbUpdater.deviceCount} 键盘 / {sparklinkDbUpdater.axisCount} 轴体
                          </span>
                        </span>
                      )}
                      {(ext.provides || []).map((cap) => (
                        <span
                          key={`sp-${cap}`}
                          title={getCapabilityDisplayLabel(cap)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--accent-soft)] text-[var(--accent-color)]"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] shrink-0" />
                          <span>{CAPABILITY_META[cap]?.label || cap}</span>
                        </span>
                      ))}
                      {(ext.requires || []).map((cap) => (
                        <span
                          key={`sr-${cap}`}
                          title={getCapabilityDisplayLabel(cap)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          <span className="w-1.5 h-1.5 rounded-full border border-current shrink-0" />
                          <span>{CAPABILITY_META[cap]?.label || cap}</span>
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: 内置 SDK v1 开发文档与一键复制 AI 提示词                        */}
      {/* ===================================================================== */}
      {subView === 'docs' && (
        <div className="space-y-3.5" data-testid="ext-sdk-docs-view">
          <section
            className={`${heroSurfaceClass} px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5`}
            style={{ borderRadius: 'var(--radius-card, 16px)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-testid="ext-docs-back-btn"
                onClick={() => setSubView('installed')}
                aria-label="返回我的扩展"
                className="af-press w-8 h-8 inline-flex items-center justify-center rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={2} />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[15px] font-semibold font-title text-[var(--text-primary)]">
                    SDK v1 开发文档与 AI 适配指引
                  </h2>
                  <Badge variant="accent" size="sm">
                    内置离线版
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  品牌 x 品类合并 · 三模式自选 · 星闪统一侧栏与全局组件 · 6 项自动化门禁
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {typeof onOpenProbe === 'function' && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Monitor className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  onClick={onOpenProbe}
                >
                  硬件探测
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                icon={<FolderUp className="w-3.5 h-3.5" strokeWidth={1.75} />}
                onClick={handleImportButtonClick}
              >
                导入本地包
              </Button>
            </div>
          </section>

          <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="SDK 文档分区">
            {[
              { key: 'guide', label: '接入模式与规范' },
              { key: 'prompts', label: 'AI 提示词库（一键复制）' },
              { key: 'manifest', label: 'Manifest 模板与 6 项门禁' },
            ].map((tab) => {
              const active = docsSection === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`ext-docs-tab-${tab.key}`}
                  onClick={() => setDocsSection(tab.key)}
                  className={`af-press px-3 py-1.5 text-xs font-medium rounded-[var(--radius-pill,9999px)] border transition-[background-color,border-color,color] cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-transparent shadow-sm'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {docsSection === 'guide' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {SDK_ACCESS_MODES.map((mode) => (
                  <article
                    key={mode.id}
                    className={`${cardSurfaceClass} p-4 flex flex-col gap-2.5`}
                    style={{ borderRadius: 'var(--radius-card, 16px)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={mode.id === 'full-driver' ? 'accent' : 'neutral'} size="sm">
                        {mode.badge}
                      </Badge>
                      <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                        {mode.id}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {mode.title}
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {mode.subtitle}
                      </p>
                    </div>
                    <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)] flex-1">
                      {mode.summary}
                    </p>
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[11px] text-[var(--text-secondary)]">
                      <div>
                        <span className="text-[var(--text-muted)]">前端要求：</span>
                        {mode.uiRequired}
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">能力声明：</span>
                        {mode.providesRule}
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">适用场景：</span>
                        {mode.bestFor}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SDK_ARCHITECTURE_PRINCIPLES.map((item) => (
                  <article
                    key={item.id}
                    className={`${cardSurfaceClass} p-4 space-y-1.5`}
                    style={{ borderRadius: 'var(--radius-card, 16px)' }}
                  >
                    <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                      {item.description}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {docsSection === 'prompts' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3" data-testid="ext-docs-prompts-grid">
              {SDK_AI_PROMPTS.map((item) => {
                const isCopied = copiedPromptId === item.id;
                const isExpanded = Boolean(expandedPromptIds[item.id]);
                return (
                  <article
                    key={item.id}
                    className={`${cardSurfaceClass} p-4 flex flex-col gap-3`}
                    style={{ borderRadius: 'var(--radius-card, 16px)' }}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </h3>
                          <Badge variant="accent" size="sm">
                            {item.badge}
                          </Badge>
                        </div>
                        <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                      <Button
                        variant={isCopied ? 'soft' : 'primary'}
                        size="sm"
                        data-testid={`ext-copy-prompt-${item.id}`}
                        icon={isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        onClick={() => handleCopyText(item.id, item.prompt, `已复制「${item.title}」提示词`)}
                      >
                        {isCopied ? '已复制' : '复制提示词'}
                      </Button>
                    </div>

                    <pre
                      className={`p-3 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] font-mono leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap overflow-x-auto custom-scrollbar ${
                        isExpanded ? '' : 'max-h-[168px] overflow-y-auto'
                      }`}
                    >
                      {item.prompt}
                    </pre>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPromptIds((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                        className="text-[11px] font-medium text-[var(--accent-color)] hover:underline cursor-pointer"
                      >
                        {isExpanded ? '收起提示词全文' : '展开提示词全文'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {docsSection === 'manifest' && (
            <div className="space-y-3.5">
              <section
                className={`${cardSurfaceClass} p-4 space-y-2.5`}
                style={{ borderRadius: 'var(--radius-card, 16px)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                    <FileCode2 className="w-4 h-4 text-[var(--accent-color)]" />
                    <span>标准 manifest.json 模板（SDK v1）</span>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={copiedPromptId === 'manifest-tpl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={() => handleCopyText('manifest-tpl', SDK_MANIFEST_TEMPLATE, '已复制 manifest.json 模板')}
                  >
                    {copiedPromptId === 'manifest-tpl' ? '已复制' : '复制模板'}
                  </Button>
                </div>
                <pre className="p-3 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] font-mono leading-relaxed text-[var(--text-primary)] overflow-x-auto custom-scrollbar">
                  {SDK_MANIFEST_TEMPLATE}
                </pre>
              </section>

              <section
                className={`${cardSurfaceClass} p-4 space-y-3`}
                style={{ borderRadius: 'var(--radius-card, 16px)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                    <Terminal className="w-4 h-4 text-[var(--accent-color)]" />
                    <span>自动化 6 项门禁校验命令</span>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={copiedPromptId === 'verify-cmd' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={() => handleCopyText('verify-cmd', SDK_VERIFY_COMMAND, '已复制校验命令')}
                  >
                    {copiedPromptId === 'verify-cmd' ? '已复制' : '复制命令'}
                  </Button>
                </div>
                <div className="px-3 py-2 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--accent-color)] overflow-x-auto">
                  {SDK_VERIFY_COMMAND}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {SDK_VERIFY_GATES.map((gate) => (
                    <div
                      key={gate.id}
                      className="p-3 rounded-[var(--radius-subcard,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-1"
                    >
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {gate.title}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {gate.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SAFE MODE RELAUNCH CONFIRMATION MODAL                                  */}
      {/* ===================================================================== */}
      <Modal
        open={showSafeModeModal}
        onClose={() => setShowSafeModeModal(false)}
        title={safeMode ? '退出安全模式并正常重启' : '以安全模式重启（纯空壳）'}
        subtitle={safeMode ? '恢复常规启动并重新加载已安装的外部扩展' : '附加 --safe-mode 参数重启，跳过第三方外部扩展自动加载'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowSafeModeModal(false)}>
              取消
            </Button>
            <Button
              variant={safeMode ? 'primary' : 'soft'}
              size="sm"
              loading={isRelaunchingSafeMode}
              data-testid="confirm-safe-mode-relaunch-btn"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleConfirmSafeModeRelaunch}
            >
              {safeMode ? '正常重启' : '安全模式重启'}
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {safeMode
            ? '退出安全模式后将恢复默认驱动与外部 .afext 扩展自动加载流程。若此前因某个扩展导致启动异常，请先在「我的扩展」中停用或卸载它。'
            : '安全模式会以 0 驱动纯空壳状态启动并跳过全部外部扩展加载（不会删除任何已安装数据），用于排查插件冲突或界面异常。'}
        </p>
      </Modal>

      {/* ===================================================================== */}
      {/* SECONDARY MODAL 1: 自定义仓库源管理弹窗                                 */}
      {/* ===================================================================== */}
      <Modal
        open={showCustomSourcesModal}
        onClose={() => setShowCustomSourcesModal(false)}
        title="自定义仓库源管理"
        subtitle="配置扩展商店索引来源，支持社区镜像或本机开发仓库 JSON"
        size="md"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setShowCustomSourcesModal(false)}>
            关闭
          </Button>
        }
      >
        <div className="space-y-4">
          {/* Prominent Third-Party Unsigned Repository Security Warning */}
          <div
            data-testid="custom-source-security-warning"
            className="p-3.5 rounded-[var(--radius-control,14px)] bg-[#F59E0B]/10 border border-[#F59E0B]/35 flex items-start gap-3"
          >
            <ShieldAlert className="w-5 h-5 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <h4 className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                第三方未签名仓库安全警示
              </h4>
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
                第三方自定义仓库中的扩展包未经过 OpenFlux Hub 官方 Ed25519 公钥签名校验。请仅添加您完全信任的开发者仓库（强制 HTTPS，本地调试仅允许 localhost / 127.0.0.1），并核对权限申请范围。
              </p>
            </div>
          </div>

          {/* Built-in Read-Only Official Source */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-[var(--text-secondary)]">默认官方源（只读）</h4>
            <div className="p-3.5 rounded-[var(--radius-control,14px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {OFFICIAL_SOURCE_META.name}
                    </span>
                    <Badge variant="success" size="sm">
                      <ShieldCheck className="w-3 h-3" />
                      <span>官方已验签</span>
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      <Lock className="w-3 h-3" />
                      <span>只读</span>
                    </Badge>
                    {Array.isArray(OFFICIAL_SOURCE_META.mirrorUrls) && OFFICIAL_SOURCE_META.mirrorUrls.length > 0 && (
                      <Badge variant="neutral" size="sm">
                        <span>{OFFICIAL_SOURCE_META.mirrorUrls.length} 镜像兜底</span>
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-[var(--text-muted)] break-all">
                    {OFFICIAL_SOURCE_META.url}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {OFFICIAL_SOURCE_META.description}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="test-official-source-btn"
                  loading={sourceTestStatus[OFFICIAL_SOURCE_META.id]?.state === 'testing'}
                  icon={<Activity className="w-3.5 h-3.5" />}
                  onClick={() =>
                    handleTestSource(
                      OFFICIAL_SOURCE_META.id,
                      [OFFICIAL_SOURCE_META.url, ...(OFFICIAL_SOURCE_META.mirrorUrls || [])],
                      { isOfficial: true }
                    )
                  }
                >
                  测速
                </Button>
              </div>
              {sourceTestStatus[OFFICIAL_SOURCE_META.id]?.state === 'ok' && (
                <p className="text-[11px] text-[#059669] dark:text-[#34D399] font-mono">
                  连接正常 · {sourceTestStatus[OFFICIAL_SOURCE_META.id].latencyMs}ms · 共{' '}
                  {sourceTestStatus[OFFICIAL_SOURCE_META.id].count} 项
                  {sourceTestStatus[OFFICIAL_SOURCE_META.id].fallbackUsed ? '（已自动切换镜像源）' : ''}
                </p>
              )}
              {sourceTestStatus[OFFICIAL_SOURCE_META.id]?.state === 'error' && (
                <p className="text-[11px] text-[#DC2626] dark:text-[#F87171] break-all">
                  连接失败：{sourceTestStatus[OFFICIAL_SOURCE_META.id].error}
                </p>
              )}
            </div>
          </div>

          {/* Custom Sources List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                已添加的自定义源 ({activeCustomSources.length})
              </h4>
            </div>

            {activeCustomSources.length === 0 ? (
              <div className="p-4 rounded-[var(--radius-control,14px)] bg-[var(--surface-elevated)] border border-dashed border-[var(--border-hairline)] text-center text-xs text-[var(--text-muted)]">
                暂无第三方自定义仓库源
              </div>
            ) : (
              <div className="space-y-2">
                {activeCustomSources.map((src) => {
                  const isEnabled = src.enabled !== false;
                  const isEditing = editingSourceId === src.id;
                  const testInfo = sourceTestStatus[src.id];
                  return (
                    <div
                      key={src.id}
                      className={`p-3 rounded-[var(--radius-control,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-1.5 transition-opacity ${
                        isEnabled ? '' : 'opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <Input
                                size="sm"
                                containerClassName="flex-1 min-w-0"
                                value={editingSourceName}
                                onChange={(e) => setEditingSourceName(e.target.value)}
                                placeholder="输入仓库源名称"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveSourceName(src);
                                  } else if (e.key === 'Escape') {
                                    setEditingSourceId(null);
                                    setEditingSourceName('');
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveSourceName(src)}
                                aria-label="保存仓库源名称"
                                className="af-press p-1.5 rounded-[8px] text-[#059669] dark:text-[#34D399] hover:bg-[#10B981]/10 transition-colors cursor-pointer shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSourceId(null);
                                  setEditingSourceName('');
                                }}
                                aria-label="取消编辑"
                                className="af-press p-1.5 rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-glass-card)] transition-colors cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                {src.name}
                              </span>
                              <Badge variant="warning" size="sm">
                                未签名第三方源
                              </Badge>
                              {!isEnabled && (
                                <Badge variant="neutral" size="sm">
                                  已停用
                                </Badge>
                              )}
                            </div>
                          )}
                          <p className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                            {src.url}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleTestSource(src.id, src.url, { isOfficial: false })}
                            aria-label={`检测仓库源 ${src.name}`}
                            title="检测连通性"
                            disabled={testInfo?.state === 'testing'}
                            className="af-press p-1.5 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Activity className={`w-3.5 h-3.5 ${testInfo?.state === 'testing' ? 'animate-pulse' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSourceId(src.id);
                              setEditingSourceName(src.name || '');
                            }}
                            aria-label={`编辑仓库源 ${src.name}`}
                            title="编辑名称"
                            className="af-press p-1.5 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-glass-card)] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <Switch
                            checked={isEnabled}
                            onChange={(val) => handleToggleSourceEnabled(src, val)}
                            size="sm"
                            aria-label={`切换启用 ${src.name}`}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveSource(src)}
                            aria-label={`删除仓库源 ${src.name}`}
                            title="删除"
                            className="af-press p-1.5 rounded-[8px] text-[var(--text-muted)] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#F04248]/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      {testInfo?.state === 'ok' && (
                        <p className="text-[11px] text-[#059669] dark:text-[#34D399] font-mono">
                          连接正常 · {testInfo.latencyMs}ms · 共 {testInfo.count} 项
                        </p>
                      )}
                      {testInfo?.state === 'error' && (
                        <p className="text-[11px] text-[#DC2626] dark:text-[#F87171] break-all">
                          连接失败：{testInfo.error}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Custom Source Form */}
          <form onSubmit={handleAddSourceSubmit} className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
            <h4 className="text-xs font-semibold text-[var(--text-primary)]">添加新的自定义 JSON 源</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Input
                size="sm"
                label="源名称（可选）"
                value={sourceNameInput}
                onChange={(e) => setSourceNameInput(e.target.value)}
                placeholder="例如：社区测试源"
              />
              <Input
                size="sm"
                containerClassName="sm:col-span-2"
                label="仓库索引 URL（HTTPS JSON）"
                value={sourceUrlInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSourceUrlInput(val);
                  setSourceValidationError('');
                  if (val.trim()) {
                    const preview = validateCustomSourceUrl(val);
                    setSourceValidationWarnings(preview.valid ? preview.warnings || [] : []);
                  } else {
                    setSourceValidationWarnings([]);
                  }
                }}
                placeholder="https://example.com/openflux/registry.json"
                error={sourceValidationError}
              />
            </div>

            {sourceValidationWarnings.length > 0 && !sourceValidationError && (
              <div className="text-[11px] text-[#B45309] dark:text-[#FBBF24] space-y-0.5">
                {sourceValidationWarnings.map((w, i) => (
                  <p key={i}>提示：{w}</p>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                添加自定义源
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* ===================================================================== */}
      {/* SECONDARY MODAL 2: 本地开发包导入弹窗                                   */}
      {/* ===================================================================== */}
      <Modal
        open={showLocalImportModal}
        onClose={() => setShowLocalImportModal(false)}
        title="导入本地开发扩展包"
        subtitle="支持选择本地 manifest.json 或 .afext 扩展包进行 SDK v1 契约校验"
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowLocalImportModal(false)}>
              取消
            </Button>
            <Button
              variant="primary"
              size="sm"
              data-testid="confirm-local-import-btn"
              disabled={!importValidation?.valid || !unsignedConfirmed}
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleConfirmLocalImport}
            >
              确认导入并热加载
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer?.files?.[0];
              if (file) handleFileSelected(file);
            }}
            className="p-5 rounded-[var(--radius-control,16px)] bg-[var(--surface-elevated)] border border-dashed border-[var(--border-hairline)] hover:border-[var(--accent-color)]/60 transition-colors text-center space-y-2.5"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.afext,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
              }}
            />
            <div className="w-10 h-10 mx-auto rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {importFileName ? `已选择：${importFileName}` : '拖拽或点击选择 manifest.json / .afext 文件'}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                导入前将自动执行 SDK v1 命名规范、权限边界与 WebHID 安全黑名单校验
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                icon={<FolderUp className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                选择本地文件
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={<FileCode2 className="w-3.5 h-3.5" />}
                onClick={() => setShowPasteEditor((prev) => !prev)}
              >
                {showPasteEditor ? '收起 JSON 粘贴区' : '粘贴 manifest.json'}
              </Button>
            </div>
          </div>

          {importReadNote && (
            <p className="text-[11px] text-[var(--text-secondary)]">{importReadNote}</p>
          )}

          {importReadError && (
            <div className="p-3 rounded-[12px] bg-[#F04248]/10 border border-[#F04248]/30 text-xs text-[#DC2626] dark:text-[#F87171]">
              {importReadError}
            </div>
          )}

          {showPasteEditor && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)] block">
                manifest.json 内容（实时校验）
              </label>
              <textarea
                rows={6}
                value={importRawJson}
                onChange={(e) => runManifestValidation(e.target.value)}
                placeholder={'{\n  "id": "demo-keyboard",\n  "type": "device",\n  "name": "示例磁轴键盘",\n  "vendor": "demo",\n  "category": "keyboard",\n  "version": "1.0.0",\n  "sdkApiVersion": 1,\n  "hidFilters": [{ "vendorId": 14391 }]\n}'}
                className="w-full p-3 text-xs font-mono rounded-[12px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>
          )}

          {/* Validation Result Panel */}
          {importValidation && (
            <div
              className={`p-3.5 rounded-[14px] border space-y-2 ${
                importValidation.valid
                  ? 'bg-[#00C871]/8 border-[#00C871]/30'
                  : 'bg-[#F04248]/10 border-[#F04248]/30'
              }`}
            >
              {importValidation.valid && importValidation.manifest ? (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00A85E] dark:text-[#34D399]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>SDK v1 清单校验通过</span>
                    </span>
                    <Badge variant="warning" size="sm">
                      未签名开发源
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--text-secondary)] pt-1">
                    <div>
                      <span className="text-[var(--text-muted)]">名称：</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {importValidation.manifest.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">ID：</span>
                      <span className="font-mono text-[var(--text-primary)]">
                        {importValidation.manifest.id}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">类型：</span>
                      <span>
                        {importValidation.manifest.type === 'device' ? '设备插件' : '功能插件'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">版本：</span>
                      <span className="font-mono">v{importValidation.manifest.version}</span>
                    </div>
                  </div>
                  {importValidation.warnings?.length > 0 && (
                    <div className="pt-1 text-[11px] text-[#B45309] dark:text-[#FBBF24] space-y-0.5">
                      {importValidation.warnings.map((w, idx) => (
                        <p key={idx}>注意：{w}</p>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                    <ShieldAlert className="w-4 h-4" />
                    <span>清单校验未通过（共 {importValidation.errors.length} 项）</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#DC2626] dark:text-[#F87171]">
                    {importValidation.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Explicit Unsigned Dev Source Confirmation Checkbox */}
          <div className="p-3.5 rounded-[var(--radius-control,14px)] bg-[#F59E0B]/10 border border-[#F59E0B]/35 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <h4 className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  未签名开发源确认
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  本地开发包未携带官方 Ed25519 数字签名，仅推荐开发者本机调试或加载经审计的源码包。运行期仍受只读协议与 WebHID 权限白名单约束。
                </p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[var(--text-primary)] cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                data-testid="unsigned-dev-confirm-checkbox"
                checked={unsignedConfirmed}
                onChange={(e) => setUnsignedConfirmed(e.target.checked)}
                className="mt-0.5 accent-[var(--accent-color)] cursor-pointer"
              />
              <span>
                我已知晓此扩展来自<strong>未签名开发源</strong>，确认在受控沙箱环境中导入并加载
              </span>
            </label>
          </div>
        </div>
      </Modal>

      {/* ===================================================================== */}
      {/* DETAIL MODAL: 扩展能力详情                                             */}
      {/* ===================================================================== */}
      <Modal
        open={Boolean(detailExtension)}
        onClose={() => setDetailExtension(null)}
        title={detailExtension?.name || '扩展详情'}
        subtitle={detailExtension ? `${detailExtension.id} · v${detailExtension.version}` : ''}
        size="md"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setDetailExtension(null)}>
            关闭
          </Button>
        }
      >
        {detailExtension && (
          <div className="space-y-4 text-xs">
            <p className="text-[var(--text-secondary)] leading-relaxed">
              {detailExtension.description}
            </p>

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-[14px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">
              <div>
                <span className="text-[var(--text-muted)] block">扩展类型</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {detailExtension.type === 'device' ? '设备驱动插件 (device)' : '功能扩展插件 (feature)'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">信任与验签状态</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {detailExtension.verified ? '官方已验签 (Ed25519 + SHA-256)' : '未签名开发源'}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">SDK 契约版本</span>
                <span className="font-mono text-[var(--text-primary)]">
                  sdkApiVersion: {detailExtension.sdkApiVersion}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block">体积与更新时间</span>
                <span className="tabular-nums text-[var(--text-primary)]">
                  {detailExtension.sizeLabel} · {detailExtension.updatedAt}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--text-muted)] block">SHA-256 摘要指纹</span>
                <span className="font-mono text-[11px] text-[var(--text-secondary)] break-all">
                  {detailExtension.sha256}
                </span>
              </div>
            </div>

            {detailExtension.provides?.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-[var(--text-primary)]">
                  对外暴露的硬件能力 (provides)
                </h4>
                <div className="space-y-1.5">
                  {detailExtension.provides.map((cap) => {
                    const meta = CAPABILITY_META[cap];
                    return (
                      <div
                        key={cap}
                        className="p-2.5 rounded-[12px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-[var(--accent-color)]">
                            {cap}
                          </span>
                          {meta && (
                            <Badge variant={meta.exclusive ? 'warning' : 'neutral'} size="sm">
                              {meta.exclusive ? '独占租约' : '共享能力'}
                            </Badge>
                          )}
                        </div>
                        {meta && (
                          <p className="text-[11px] text-[var(--text-muted)] mt-1">
                            {meta.label}：{meta.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {detailExtension.requires?.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-[var(--text-primary)]">
                  消费的标准能力 (requires)
                </h4>
                <div className="space-y-1.5">
                  {detailExtension.requires.map((cap) => {
                    const meta = CAPABILITY_META[cap];
                    return (
                      <div
                        key={cap}
                        className="p-2.5 rounded-[12px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-[var(--text-primary)]">
                            {cap}
                          </span>
                          {meta && (
                            <Badge variant={meta.exclusive ? 'warning' : 'neutral'} size="sm">
                              {meta.exclusive ? '独占租约' : '共享能力'}
                            </Badge>
                          )}
                        </div>
                        {meta && (
                          <p className="text-[11px] text-[var(--text-muted)] mt-1">
                            {meta.label}：{meta.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {detailExtension.id === 'sparklink-keyboard' && sparklinkDbUpdater && (
              <div
                data-testid="ext-detail-sparklink-db"
                className="p-3.5 rounded-[14px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
                    <span className="font-semibold text-[var(--text-primary)]">
                      内置星闪外设适配数据库
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
                      {sparklinkDbUpdater.libVersion}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                      {sparklinkDbUpdater.deviceCount} 键盘 / {sparklinkDbUpdater.axisCount} 轴体
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  已随「星闪磁轴键盘驱动」统一检查更新；如需手动加载本地离线包，可直接使用下方按钮导入 .spkdb 文件。
                </p>
                {sparklinkDbUpdater.dbCheckResult?.hasLibUpdate && (
                  <div className="p-2.5 rounded-[10px] border border-emerald-500/25 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300 space-y-1">
                    <div className="font-semibold">
                      发现新版适配库 V{sparklinkDbUpdater.dbCheckResult.cloudLibVersion}（{sparklinkDbUpdater.dbCheckResult.cloudLibTotalDevices} 款设备）
                    </div>
                    {sparklinkDbUpdater.dbCheckResult.libChangelog && (
                      <p className="whitespace-pre-line opacity-90">{sparklinkDbUpdater.dbCheckResult.libChangelog}</p>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {sparklinkDbUpdater.dbCheckResult?.hasLibUpdate ? (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={sparklinkDbUpdater.isUpdatingDb}
                      icon={<ArrowUpCircle className="w-3.5 h-3.5" />}
                      onClick={sparklinkDbUpdater.onApplyDbUpdate}
                    >
                      更新适配库
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={sparklinkDbUpdater.isCheckingDb}
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={sparklinkDbUpdater.onCheckDbUpdate}
                    >
                      检查适配库更新
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<FolderOpen className="w-3.5 h-3.5" />}
                    onClick={() => spkdbInputRef.current?.click()}
                  >
                    导入离线适配包 (.spkdb)
                  </Button>
                </div>
              </div>
            )}

            {detailExtension.vidPidHints?.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-[var(--text-primary)]">
                  已知硬件识别提示 (vidPidHints)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {detailExtension.vidPidHints.map((hint, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-[10px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-secondary)] font-mono"
                    >
                      {hint.label} (0x{hint.vendorId.toString(16).toUpperCase().padStart(4, '0')}:0x
                      {hint.productId.toString(16).toUpperCase().padStart(4, '0')})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ===================================================================== */}
      {/* UNINSTALL CONFIRMATION MODAL (In-App Modal, No Browser Dialogs)        */}
      {/* ===================================================================== */}
      <Modal
        open={Boolean(uninstallTarget)}
        onClose={() => setUninstallTarget(null)}
        title="确认卸载扩展"
        subtitle={uninstallTarget ? `${uninstallTarget.name} (${uninstallTarget.id})` : ''}
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setUninstallTarget(null)}>
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              data-testid="confirm-uninstall-ext-btn"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={handleConfirmUninstall}
            >
              确认卸载
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          卸载后将立即解除该扩展的运行态挂载，并停止其对应的硬件能力提供或消费。您可以随时在「扩展仓库」中重新安装。
        </p>
      </Modal>
      {/* 单例隐藏 .spkdb 离线适配包文件选择器（避免菜单卸载中断 onChange） */}
      {sparklinkDbUpdater && (
        <input
          ref={spkdbInputRef}
          type="file"
          accept=".spkdb,.zip,.json"
          onChange={sparklinkDbUpdater.onImportOfflineLib}
          className="hidden"
        />
      )}

      {/* 顶层 Portal 扩展更多操作菜单：彻底杜绝卡片描述文字穿透与模糊层级错乱 */}
      <LiquidMenuPortal
        isOpen={Boolean(openMenuId && openMenuExt)}
        anchorRef={openMenuAnchorRef}
        openUpward={openMenuPos.openUpward}
        role="menu"
        menuClassName="af-lg-popover af-squircle fixed z-[99999] w-[204px] p-1.5 rounded-[var(--radius-control,12px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] shadow-2xl ring-1 ring-black/5 dark:ring-white/10"
        menuStyle={{
          top: `${openMenuPos.top}px`,
          left: `${openMenuPos.left}px`,
        }}
      >
        {openMenuExt && (
          <div data-ext-menu-portal="true" className="flex flex-col gap-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = openMenuExt;
                setOpenMenuId(null);
                setOpenMenuExt(null);
                setDetailExtension(target);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] rounded-[8px] transition-colors cursor-pointer text-left"
            >
              <Info className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
              <span>能力详情</span>
            </button>

            {openMenuExt.id === 'sparklink-keyboard' && sparklinkDbUpdater && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="ext-import-spkdb-btn"
                  onClick={() => {
                    setOpenMenuId(null);
                    setOpenMenuExt(null);
                    spkdbInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] rounded-[8px] transition-colors cursor-pointer text-left"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span>导入离线适配包 (.spkdb)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={sparklinkDbUpdater.isCheckingDb}
                  onClick={() => {
                    setOpenMenuId(null);
                    setOpenMenuExt(null);
                    sparklinkDbUpdater.onCheckDbUpdate?.();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] rounded-[8px] transition-colors cursor-pointer text-left disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span>检查适配库更新</span>
                </button>
              </>
            )}

            <div className="my-1 border-t border-[var(--border-hairline)]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = openMenuExt;
                setOpenMenuId(null);
                setOpenMenuExt(null);
                setUninstallTarget(target);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#F04248]/10 rounded-[8px] transition-colors cursor-pointer text-left"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>卸载</span>
            </button>
          </div>
        )}
      </LiquidMenuPortal>
    </div>
  );
}

export default ExtensionCenterView;
