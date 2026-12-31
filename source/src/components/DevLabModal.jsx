import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  ShieldAlert,
  Lock,
  Unlock,
  Cloud,
  FileCode2,
  Download,
  UploadCloud,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Cpu,
  Layers,
  Sparkles,
  ExternalLink,
  PackageCheck,
  FolderArchive,
  RotateCcw,
  Database,
  ArrowUpCircle,
  DownloadCloud,
  Link,
  Save,
  FlaskConical,
  Sliders,
  ShieldCheck,
  Eye,
  EyeOff,
  Search,
  FileText,
  Target,
  Plus,
  Check,
  Zap,
} from 'lucide-react';
import { customDeviceRegistry } from '../services/customDeviceRegistry';
import { updaterService } from '../services/updaterService';
import {
  DEFAULT_CLOUD_SPONSOR_URL,
  deriveWebhookUrlFromSponsorEndpoint,
  fetchAfdianSponsors,
  getActiveSponsorEndpoint,
  setCustomSponsorEndpoint,
} from '../services/sponsorService';
import {
  DEFAULT_PROBE_UPLOAD_ENDPOINT,
  deriveProbeHealthUrl,
  getActiveProbeUploadEndpoint,
  setCustomProbeUploadEndpoint,
} from '../services/hidProbeService';
import { axisService, getAxisCanonicalKey, resolveAxisBrand } from '../services/axisService';
import { isMouseProfile } from '../constants/sparklinkDevices';
import { detectImportConflicts } from '../utils/deviceImportDedup';
import { useToast } from './ToastProvider';
import { Switch } from './ui/Switch';
import { Select } from './ui/Select';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useOriginModalMotion } from './motion/useOriginModalMotion.js';

const DEV_PASSWORD = 'kutaze';

export default function DevLabModal({ 
  isOpen, 
  onClose,
  isLiveHwLightingSync = true,
  onToggleLiveHwLightingSync = () => {},
  onPreviewForceUpdate = null
}) {
  const { addToast } = useToast();
  const cardRef = useRef(null);
  const { shouldRender, isClosing } = useOriginModalMotion(isOpen, cardRef);

  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  // 三个返链配置 (数据库更新链接 & 正式版驱动更新链接 & Beta 测试版更新链接)
  const [dbUpdateUrl, setDbUpdateUrl] = useState('');
  const [appUpdateUrl, setAppUpdateUrl] = useState('');
  const [betaAppUpdateUrl, setBetaAppUpdateUrl] = useState('');

  // 爱发电赞助名录云服务器接口配置（仅公开只读接口，绝不存 Token）
  const [sponsorApiUrl, setSponsorApiUrl] = useState('');
  const [isTestingSponsorApi, setIsTestingSponsorApi] = useState(false);
  const [sponsorTestResult, setSponsorTestResult] = useState(null);

  // 硬件探测云端回传暂存接口配置（仅开发者后台可见，用户端不暴露地址）
  const [probeApiUrl, setProbeApiUrl] = useState(() => getActiveProbeUploadEndpoint());
  const [isTestingProbeApi, setIsTestingProbeApi] = useState(false);
  const [probeTestResult, setProbeTestResult] = useState(null);

  // 版本检测与比对状态
  const [isCheckingBoth, setIsCheckingBoth] = useState(false);
  const [versionCheckResult, setVersionCheckResult] = useState(null);

  // 在线更新状态
  const [isUpdatingDb, setIsUpdatingDb] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [appDownloadProgress, setAppDownloadProgress] = useState(0);

  // 当前版本信息
  const [currentLibVersion, setCurrentLibVersion] = useState(() => updaterService.getCurrentLibVersion());
  const currentAppVersion = updaterService.getCurrentAppVersion();

  // 设备列表与导出配置
  const [allProfiles, setAllProfiles] = useState([]);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'custom' | 'official'
  const [deviceSearchKeyword, setDeviceSearchKeyword] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [exportLibVersion, setExportLibVersion] = useState('');
  const [isExportingPatch, setIsExportingPatch] = useState(false);
  const [isExportingBundle, setIsExportingBundle] = useState(false);

  // 开发者后台主导航 (外设库管理 vs 轴体库管理)
  const [activeDevTab, setActiveDevTab] = useState('devices'); // 'devices' | 'switches'
  const [axesList, setAxesList] = useState(() => axisService.axes || []);
  const [focusedKeyboard, setFocusedKeyboard] = useState(null);
  const [switchScopeMode, setSwitchScopeMode] = useState('all'); // 'all' (浏览全局大总库) | 'supported' (仅看本键盘专属)
  const [switchSearchQuery, setSwitchSearchQuery] = useState('');
  const [switchBrandFilter, setSwitchBrandFilter] = useState('all');
  const [switchAuthFilter, setSwitchAuthFilter] = useState('all'); // 'all' | 'official' | 'unverified'
  const [switchDeviceFilter, setSwitchDeviceFilter] = useState('all'); // 'all' | 'ae64' | 'su66' | 'es68'
  const [isSyncingAxes, setIsSyncingAxes] = useState(false);

  // ── 设备配置编辑器（导入的适配文件可查看 / 编辑 / 保存进配置数据库）──
  const [editingProfile, setEditingProfile] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', model: '', defaultAxis: '', brand: '' });
  const [editAxisRows, setEditAxisRows] = useState([]);
  const [isSavingDeviceCfg, setIsSavingDeviceCfg] = useState(false);

  // ── 应用内液态玻璃确认弹窗（彻底替代阻塞式原生 window.confirm）──
  const [confirmDialog, setConfirmDialog] = useState(null);
  // ── 配置库导入去重冲突检测弹窗（默认按最新文件保留，也支持逐条二选一）──
  const [importConflictModal, setImportConflictModal] = useState(null);

  // 初始化加载
  useEffect(() => {
    if (isOpen) {
      setDbUpdateUrl(updaterService.getDbUpdateUrl());
      setAppUpdateUrl(updaterService.getAppUpdateUrl());
      setBetaAppUpdateUrl(updaterService.getBetaAppUpdateUrl());
      setSponsorApiUrl(getActiveSponsorEndpoint());
      setSponsorTestResult(null);
      setCurrentLibVersion(updaterService.getCurrentLibVersion());
      setAllProfiles(customDeviceRegistry.getAllProfiles());
      setAxesList([...axisService.axes]);
      const now = new Date();
      const dateTag = now.toISOString().slice(0, 10).replace(/-/g, '.');
      setExportLibVersion(`${dateTag}.1`);
    }
  }, [isOpen]);

  // * 监听轴体库重建/更新事件，实时同步后台清单。
  //   否则 DevLabModal 常驻渲染、axesList 在 App 首次渲染时就固化成旧快照，
  //   axisService 后续重建（缓存版本升级/导入新轴体）后，后台清单仍是旧的，看不到星瞳轴等新轴体。
  useEffect(() => {
    const syncAxes = () => {
      if (Array.isArray(axisService.axes) && axisService.axes.length > 0) {
        setAxesList([...axisService.axes]);
      }
    };
    window.addEventListener('sparklink-axes-updated', syncAxes);
    // 挂载时也主动同步一次，兜底「事件在挂载前已触发」的情况
    syncAxes();
    return () => window.removeEventListener('sparklink-axes-updated', syncAxes);
  }, []);

  const handleUnlock = (e) => {
    e?.preventDefault();
    const inputVal = passwordInput.trim();
    if (inputVal === DEV_PASSWORD || inputVal.toLowerCase() === 'kutaze') {
      setIsUnlocked(true);
      setPasswordError(false);
      addToast({ message: '开发者后台已解锁', type: 'success' });
    } else {
      setPasswordError(true);
      addToast({ message: '开发者口令不正确', type: 'error' });
    }
  };

  // 保存数据库更新链接
  const handleSaveDbUrl = () => {
    if (!dbUpdateUrl.trim()) {
      addToast({ message: '数据库更新链接不能为空', type: 'warning' });
      return;
    }
    updaterService.setDbUpdateUrl(dbUpdateUrl.trim());
    addToast({ message: '数据库在线更新链接已保存！', type: 'success' });
  };

  // 保存驱动更新链接
  const handleSaveAppUrl = () => {
    if (!appUpdateUrl.trim()) {
      addToast({ message: '驱动软件更新链接不能为空', type: 'warning' });
      return;
    }
    updaterService.setAppUpdateUrl(appUpdateUrl.trim());
    addToast({ message: '正式版驱动软件更新链接已保存！', type: 'success' });
  };

  // 保存 Beta 测试版更新链接
  const handleSaveBetaAppUrl = () => {
    if (!betaAppUpdateUrl.trim()) {
      addToast({ message: 'Beta 测试版更新链接不能为空', type: 'warning' });
      return;
    }
    updaterService.setBetaAppUpdateUrl(betaAppUpdateUrl.trim());
    addToast({ message: 'Beta 测试版驱动更新链接已保存！', type: 'success' });
  };

  // 保存爱发电赞助名录接口地址（若与默认地址相同则清空覆盖项）
  const persistSponsorUrl = (rawUrl) => {
    const clean = String(rawUrl || '').trim();
    if (!clean || clean === DEFAULT_CLOUD_SPONSOR_URL) {
      setCustomSponsorEndpoint('');
      setSponsorApiUrl(DEFAULT_CLOUD_SPONSOR_URL);
    } else if (/^https?:\/\//i.test(clean)) {
      setCustomSponsorEndpoint(clean);
      setSponsorApiUrl(clean);
    } else {
      addToast({ message: '爱发电接口地址必须以 http:// 或 https:// 开头', type: 'warning' });
      return false;
    }
    window.dispatchEvent(new CustomEvent('openflux-sponsor-endpoint-updated'));
    return true;
  };

  const handleSaveSponsorUrl = () => {
    if (!persistSponsorUrl(sponsorApiUrl)) return;
    addToast({ message: '爱发电赞助名录接口地址已保存并通知「关于」页刷新！', type: 'success' });
  };

  const handleResetSponsorUrl = () => {
    setCustomSponsorEndpoint('');
    setSponsorApiUrl(DEFAULT_CLOUD_SPONSOR_URL);
    setSponsorTestResult(null);
    window.dispatchEvent(new CustomEvent('openflux-sponsor-endpoint-updated'));
    addToast({ message: '已恢复默认云服务器爱发电接口', type: 'info' });
  };

  const handleTestSponsorUrl = async () => {
    const targetUrl = String(sponsorApiUrl || '').trim() || DEFAULT_CLOUD_SPONSOR_URL;
    if (!/^https?:\/\//i.test(targetUrl)) {
      addToast({ message: '请输入合法的 http:// 或 https:// 接口地址', type: 'warning' });
      return;
    }
    setIsTestingSponsorApi(true);
    setSponsorTestResult(null);
    try {
      const res = await fetchAfdianSponsors({
        forceRefresh: true,
        bypassCooldown: true,
        customEndpoint: targetUrl,
      });
      const fromTarget = !res.sourceUrl || res.sourceUrl === targetUrl;
      if (!fromTarget) {
        setSponsorTestResult({
          ok: false,
          label: '云服务器未响应（已回退备用源）',
          detail: '请检查 https://api.openflux.work 服务状态与网络连接。',
        });
      } else if (res.status === 'live') {
        setSponsorTestResult({
          ok: true,
          label: `已连通 · ${res.totalCount} 位赞助者`,
          detail: res.updatedAt ? `上次同步：${res.updatedAt}` : '脱敏名录拉取正常',
        });
      } else if (res.status === 'empty') {
        setSponsorTestResult({
          ok: true,
          label: '已连通 · 暂无赞助记录',
          detail: '服务与爱发电凭据正常，有新赞助后将自动显示在「关于」页。',
        });
      } else if (res.status === 'pending_config') {
        setSponsorTestResult({
          ok: true,
          label: '服务在线 · 待服务器填写凭据',
          detail: '请在 Cloudflare Worker (openflux-api-relay) 环境变量中填入 AFDIAN_USER_ID 与 AFDIAN_TOKEN 后部署（若自建则编辑 server-afdian/config.env）。',
        });
      } else {
        setSponsorTestResult({
          ok: false,
          label: '无法连接接口',
          detail: '请检查接口地址与网络连接。',
        });
      }
    } catch (err) {
      setSponsorTestResult({
        ok: false,
        label: '请求异常',
        detail: err?.message || '未知错误',
      });
    } finally {
      setIsTestingSponsorApi(false);
    }
  };

  const persistProbeUrl = (rawUrl) => {
    const clean = String(rawUrl || '').trim();
    if (!clean) {
      setCustomProbeUploadEndpoint('');
      setProbeApiUrl(DEFAULT_PROBE_UPLOAD_ENDPOINT);
    } else if (/^https?:\/\/\S+/i.test(clean)) {
      setCustomProbeUploadEndpoint(clean);
      setProbeApiUrl(clean);
    } else {
      addToast({ message: '探测回传接口地址必须以 http:// 或 https:// 开头', type: 'warning' });
      return false;
    }
    window.dispatchEvent(new CustomEvent('openflux-probe-endpoint-updated'));
    return true;
  };

  const handleSaveProbeUrl = () => {
    if (!persistProbeUrl(probeApiUrl)) return;
    addToast({ message: '硬件探测云端回传地址已保存并立即生效！', type: 'success' });
  };

  const handleResetProbeUrl = () => {
    setCustomProbeUploadEndpoint('');
    setProbeApiUrl(DEFAULT_PROBE_UPLOAD_ENDPOINT);
    setProbeTestResult(null);
    window.dispatchEvent(new CustomEvent('openflux-probe-endpoint-updated'));
    addToast({ message: '已恢复默认硬件探测云端回传地址', type: 'info' });
  };

  const handleTestProbeUrl = async () => {
    const targetUrl = String(probeApiUrl || '').trim() || DEFAULT_PROBE_UPLOAD_ENDPOINT;
    if (!/^https?:\/\/\S+/i.test(targetUrl)) {
      addToast({ message: '请输入合法的 http:// 或 https:// 回传接口地址', type: 'warning' });
      return;
    }
    const healthUrl = deriveProbeHealthUrl(targetUrl);
    setIsTestingProbeApi(true);
    setProbeTestResult(null);
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch(healthUrl, { signal: controller?.signal });
      const data = await res.json();
      if (res.ok && data?.ok) {
        const count = Number(data.probeReportCount ?? 0);
        const max = Number(data.maxStoredReports ?? 500);
        setProbeTestResult({
          ok: true,
          label: `已连通 · 暂存 ${count}/${max} 份`,
          detail: `健康检查正常：${healthUrl}`,
        });
      } else {
        setProbeTestResult({
          ok: false,
          label: `响应异常 (HTTP ${res.status})`,
          detail: `请确认目标地址指向 OpenFlux Serverless API 或自建暂存服务：${healthUrl}`,
        });
      }
    } catch (err) {
      setProbeTestResult({
        ok: false,
        label: '无法连接回传服务',
        detail: `请检查接口服务状态与网络连接 (${err?.message || '超时'})`,
      });
    } finally {
      if (timer !== null) window.clearTimeout(timer);
      setIsTestingProbeApi(false);
    }
  };

  // 一键保存全部链接
  const handleSaveAllUrls = () => {
    updaterService.setDbUpdateUrl(dbUpdateUrl.trim());
    updaterService.setAppUpdateUrl(appUpdateUrl.trim());
    updaterService.setBetaAppUpdateUrl(betaAppUpdateUrl.trim());
    persistSponsorUrl(sponsorApiUrl);
    persistProbeUrl(probeApiUrl);
    addToast({ message: '数据库、正式版、Beta 版、爱发电及探测回传接口均已保存！', type: 'success' });
  };

  // 综合比对检测云端最新版本
  const handleCheckBothVersions = async () => {
    setIsCheckingBoth(true);
    setVersionCheckResult(null);
    try {
      const res = await updaterService.checkBothVersions({
        dbUrl: dbUpdateUrl.trim(),
        appUrl: appUpdateUrl.trim(),
      });
      setVersionCheckResult(res);
      setCurrentLibVersion(updaterService.getCurrentLibVersion());

      if (res.hasLibUpdate || res.hasAppUpdate) {
        addToast({
          message: `检测到新版本可用！${res.hasLibUpdate ? '【键盘数据库可更新】' : ''} ${res.hasAppUpdate ? '【驱动客户端有新版】' : ''}`,
          type: 'info',
        });
      } else if (!res.libError && !res.appError) {
        addToast({ message: '检测完毕：键盘数据库与驱动客户端当前均为最新版本！', type: 'success' });
      } else {
        addToast({ message: '版本检测完成（部分地址返回提示，请查看详细卡片）', type: 'warning' });
      }
    } catch (err) {
      addToast({ message: `检查版本异常: ${err.message}`, type: 'error' });
    } finally {
      setIsCheckingBoth(false);
    }
  };

  // 内置下载更新入口 1: 立即在线更新数据库 (免重装，秒级热覆写)
  const handleOnlineDbUpdate = async () => {
    setIsUpdatingDb(true);
    try {
      addToast({ message: '正在从预设链接拉取最新键盘硬件特征数据库...', type: 'info' });
      const prefetched = (versionCheckResult?.rawDbData && Array.isArray(versionCheckResult.rawDbData.profiles)) ? versionCheckResult.rawDbData : null;
      const res = await updaterService.performOnlineDbUpdate(dbUpdateUrl.trim(), prefetched);
      setAllProfiles(customDeviceRegistry.getAllProfiles());
      setCurrentLibVersion(updaterService.getCurrentLibVersion());
      // 更新检测状态
      setVersionCheckResult((prev) => prev ? { ...prev, hasLibUpdate: false } : null);
      addToast({
        message: `数据库在线更新成功！当前共计纳入 ${res.count} 款外设硬件适配 (本次更新 ${res.importedCount} 款)，无需重启或重装驱动，即刻生效！`,
        type: 'success',
      });
    } catch (err) {
      addToast({ message: `在线更新数据库失败: ${err.message}`, type: 'error' });
    } finally {
      setIsUpdatingDb(false);
    }
  };

  // 内置下载更新入口 2: 立即在线更新驱动软件 (覆盖安装)
  const handleOnlineAppUpdate = async () => {
    setIsUpdatingApp(true);
    setAppDownloadProgress(0);
    try {
      addToast({ message: '正在从预设链接下载驱动客户端新版本安装包...', type: 'info' });
      const res = await updaterService.performOnlineAppUpdate(appUpdateUrl.trim(), (progress) => {
        setAppDownloadProgress(progress.percent || 0);
      });
      if (res.browserOpened) {
        addToast({ message: '已为您在浏览器打开最新安装包下载页面！', type: 'success' });
      } else if (res.success) {
        addToast({ message: '安装包下载完成，正在自动启动覆盖安装向导...', type: 'success' });
      }
    } catch (err) {
      addToast({ message: `在线更新驱动失败: ${err.message}`, type: 'error' });
    } finally {
      setIsUpdatingApp(false);
    }
  };

  // 实际提交已解析并完成冲突裁决的导入批次
  const commitParsedImportBatch = async ({
    zipFiles = [],
    axisFiles = [],
    dbBundles = [],
    probesToImport = [],
    skippedConflictCount = 0,
    internalDedupCount = 0,
    initialErrors = [],
  }) => {
    let probeSuccessCount = 0;
    let bundleSuccessCount = 0;
    let axisSuccessCount = 0;
    let lastImportedName = '';
    let lastAxisName = '';
    let lastImportedProfile = null;
    const errors = [...initialErrors];

    for (const file of zipFiles) {
      try {
        const arrayBuf = await file.arrayBuffer();
        await updaterService.importOfflineBundle(arrayBuf, file.name);
        bundleSuccessCount++;
        lastImportedName = file.name;
      } catch (err) {
        console.error('导入离线集合包失败:', file.name, err);
        errors.push(`${file.name}: ${err.message}`);
      }
    }

    for (const { json, fileName } of axisFiles) {
      try {
        const axisRes = axisService.importAxisCatalog(json);
        axisSuccessCount++;
        lastAxisName = `${axisRes.brand} ${axisRes.model} (${axisRes.totalSwitches}款轴体)`;
        if (axisRes.vendorId && axisRes.productId) {
          const existingProf = customDeviceRegistry.getProfile(axisRes.vendorId, axisRes.productId);
          if (existingProf) {
            existingProf.supportedSwitches = axisRes.switchNames;
            if (axisRes.categories && axisRes.categories.length > 0) {
              existingProf.categories = axisRes.categories;
            }
            customDeviceRegistry.saveCustomProfile(existingProf);
          }
        }
      } catch (err) {
        console.error('导入轴体库失败:', fileName, err);
        errors.push(`${fileName}: ${err.message}`);
      }
    }

    for (const { json, fileName, skipKeys } of dbBundles) {
      try {
        const res = customDeviceRegistry.importFullDatabase(json, false, { skipKeys });
        bundleSuccessCount++;
        internalDedupCount += res?.dedupedInternalCount || 0;
        lastImportedName = `全量数据库 (${res?.importedCount || json.profiles.length} 款设备)`;
      } catch (err) {
        console.error('导入全量数据库失败:', fileName, err);
        errors.push(`${fileName}: ${err.message}`);
      }
    }

    for (const item of probesToImport) {
      const json = item.payload;
      const fileName = item.fileName || '适配文件.json';
      try {
        const profile = customDeviceRegistry.importProbeFile(json, false, {
          fileLastModified: item.lastModified || 0,
        });
        probeSuccessCount++;
        lastImportedName = profile.name;
        lastImportedProfile = profile;

        const cloudCatalog = json.cloudAxisCatalog || json.axisAndCalibration?.cloudAxisCatalog || json.axisCatalog || json.categories;
        const cloudSkuList = json.axisAndCalibration?.boardAxisSkuList || json.boardAxisSkuList || json.switches || [];
        const explicitSwitches = json.deviceProfile?.supportedSwitches || json.axisAndCalibration?.supportedSwitches || json.supportedSwitches || [];

        if ((cloudCatalog && cloudCatalog.length > 0) || (cloudSkuList && cloudSkuList.length > 0) || (explicitSwitches && explicitSwitches.length > 0)) {
          const standalonePayload = {
            meta: {
              brand: profile.brand || json.deviceProfile?.brand || '星闪键盘',
              model: profile.model || profile.name || json.deviceProfile?.model,
              vendorIdHex: json.hardwareFingerprint?.vendorIdHex,
              productIdHex: json.hardwareFingerprint?.productIdHex,
              vendorId: profile.vendorId,
              productId: profile.productId,
              totalCategories: cloudCatalog?.length || 0,
              totalSwitches: cloudSkuList?.length || explicitSwitches?.length || 0,
              source: '二合一整合包 (Embedded in PCB Adapter)',
            },
            categories: Array.isArray(cloudCatalog) ? cloudCatalog : [],
            switches: Array.isArray(cloudSkuList) ? cloudSkuList : [],
          };
          try {
            const axisRes = axisService.importAxisCatalog(standalonePayload);
            axisSuccessCount++;
            const finalSwitches = (axisRes.switchNames && axisRes.switchNames.length > 0)
              ? axisRes.switchNames
              : (explicitSwitches.length > 0 ? explicitSwitches : profile.supportedSwitches);
            if (finalSwitches && finalSwitches.length > 0) {
              profile.supportedSwitches = finalSwitches;
            }
            if (axisRes.categories && axisRes.categories.length > 0) {
              profile.categories = axisRes.categories;
            }
            profile.isolateSwitches = true;
            if (!profile.features) profile.features = {};
            profile.features.isolateSwitches = true;
            customDeviceRegistry.saveCustomProfile(profile);
          } catch (e) {
            console.warn('二合一内置轴体库提取略过:', e);
          }
        } else if (profile.vendorId && profile.productId) {
          try {
            const storedCatalogs = JSON.parse(localStorage.getItem('SPARKLINK_IMPORTED_AXIS_CATALOGS') || '[]');
            const matched = storedCatalogs.find((c) => {
              const m = c.meta || {};
              const v = m.vendorIdHex ? parseInt(m.vendorIdHex, 16) : m.vendorId;
              const p = m.productIdHex ? parseInt(m.productIdHex, 16) : m.productId;
              return v === profile.vendorId && p === profile.productId;
            });
            if (matched && matched.switches) {
              profile.supportedSwitches = matched.switches.map((s) => s.name || s.axis_name).filter(Boolean);
              profile.isolateSwitches = true;
              if (!profile.features) profile.features = {};
              profile.features.isolateSwitches = true;
              customDeviceRegistry.saveCustomProfile(profile);
            }
          } catch (e) {}
        }
      } catch (err) {
        console.error('导入数据包失败:', fileName, err);
        errors.push(`${fileName}: ${err.message}`);
      }
    }

    customDeviceRegistry.saveToStorage();
    if (lastImportedProfile) {
      customDeviceRegistry.notifyUpdate(lastImportedProfile);
    }
    setAllProfiles(customDeviceRegistry.getAllProfiles());
    setAxesList([...axisService.axes]);
    setCurrentLibVersion(updaterService.getCurrentLibVersion());

    const dedupNotes = [];
    if (internalDedupCount > 0) dedupNotes.push(`自动按最新去重 ${internalDedupCount} 份旧重复项`);
    if (skippedConflictCount > 0) dedupNotes.push(`保留已有配置 ${skippedConflictCount} 份`);
    const dedupSuffix = dedupNotes.length > 0 ? `（${dedupNotes.join('，')}）` : '';

    const totalImported = probeSuccessCount + bundleSuccessCount + axisSuccessCount;
    if (totalImported > 0) {
      if (axisSuccessCount > 0 && probeSuccessCount === 0 && bundleSuccessCount === 0) {
        addToast({
          message: `成功将 [${lastAxisName}] 专属官方轴体库导入本地离线库！`,
          type: 'success',
        });
      } else if (totalImported === 1 && probeSuccessCount === 1) {
        addToast({
          message: `成功将键盘 [${lastImportedName}] 合并进全量数据库！(当前共 ${customDeviceRegistry.getTotalCount()} 款设备)${dedupSuffix}`,
          type: 'success',
        });
        const cleanSearch = lastImportedName.replace(/客制化|江湾|磁轴键盘|极速星闪/g, '').trim();
        setDeviceSearchKeyword(cleanSearch || lastImportedName);
      } else {
        const parts = [];
        if (probeSuccessCount > 0) parts.push(`${probeSuccessCount} 款键盘PCB档案`);
        if (axisSuccessCount > 0) parts.push(`${axisSuccessCount} 个独立专属轴体库`);
        if (bundleSuccessCount > 0) parts.push(`${bundleSuccessCount} 个数据库集合包`);
        addToast({
          message: `成功批量合并入库！本次纳入 ${parts.join(' + ')}${dedupSuffix}`,
          type: 'success',
        });
        setFilterType('custom');
      }
    } else if (skippedConflictCount > 0 && errors.length === 0) {
      addToast({
        message: `已按你的选择保留了全部 ${skippedConflictCount} 份已有配置，未覆盖原档案。`,
        type: 'info',
      });
    }

    if (errors.length > 0) {
      addToast({
        message: `${errors.length} 个文件解析失败: ${errors.slice(0, 2).join('; ')}`,
        type: 'error',
      });
    }
  };

  // 统一批量导入处理逻辑 (支持拖拽多文件、点击多选、.spkdb / .zip / .json 混排 + 自动去重与冲突检测弹窗)
  const processImportFiles = async (files) => {
    if (!files || files.length === 0) return;

    const zipFiles = [];
    const axisFiles = [];
    const dbBundles = [];
    const probeItems = [];
    const errors = [];

    addToast({ message: `正在扫描校验 ${files.length} 个数据包文件并执行去重检测...`, type: 'info' });

    for (const file of files) {
      try {
        const isZip = file.name.endsWith('.spkdb') || file.name.endsWith('.zip');
        if (isZip) {
          zipFiles.push(file);
        } else if (file.name.endsWith('.json')) {
          const text = await file.text();
          const json = JSON.parse(text);

          const isAxisCatalog = file.name.startsWith('AXIS_') ||
                                file.name.startsWith('axes_') ||
                                file.name.includes('轴体') ||
                                json.format === 'sparklink-axis-catalog' ||
                                Array.isArray(json.axes) ||
                                (json.categories && json.switches) ||
                                (json.meta?.totalSwitches !== undefined && json.switches);

          if (isAxisCatalog) {
            axisFiles.push({ json, fileName: file.name });
          } else if (Array.isArray(json.profiles)) {
            dbBundles.push({ json, fileName: file.name, lastModified: file.lastModified || 0 });
          } else {
            probeItems.push({ payload: json, fileName: file.name, lastModified: file.lastModified || 0 });
          }
        } else {
          errors.push(`${file.name}: 不支持的文件后缀 (仅支持 .spkdb, .zip, .json)`);
        }
      } catch (err) {
        console.error('导入数据包失败:', file.name, err);
        errors.push(`${file.name}: ${err.message}`);
      }
    }

    // 对待导入的单个/批量 PCB 档案做批内最新去重 + 与现有库的 VID:PID 冲突检测
    const { nonConflicting, conflicts, droppedDuplicates } = detectImportConflicts(
      probeItems,
      (vid, pid) => customDeviceRegistry.getProfile(vid, pid)
    );

    if (conflicts.length > 0) {
      const defaultChoices = {};
      conflicts.forEach((c) => {
        defaultChoices[c.key] = c.recommendedChoice; // 默认以时间戳最新的配置为主
      });
      setImportConflictModal({
        conflicts,
        choices: defaultChoices,
        nonConflicting,
        droppedDuplicates,
        zipFiles,
        axisFiles,
        dbBundles,
        initialErrors: errors,
      });
      return;
    }

    await commitParsedImportBatch({
      zipFiles,
      axisFiles,
      dbBundles,
      probesToImport: nonConflicting,
      skippedConflictCount: 0,
      internalDedupCount: droppedDuplicates.length,
      initialErrors: errors,
    });
  };

  // 确认应用冲突选择结果
  const handleConfirmImportConflicts = async () => {
    if (!importConflictModal) return;
    const modal = importConflictModal;
    setImportConflictModal(null);

    const chosenProbes = [...modal.nonConflicting];
    let skippedConflictCount = 0;
    modal.conflicts.forEach((c) => {
      const decision = modal.choices[c.key] || c.recommendedChoice;
      if (decision === 'incoming') {
        chosenProbes.push(c.incoming);
      } else {
        skippedConflictCount += 1;
      }
    });

    await commitParsedImportBatch({
      zipFiles: modal.zipFiles,
      axisFiles: modal.axisFiles,
      dbBundles: modal.dbBundles,
      probesToImport: chosenProbes,
      skippedConflictCount,
      internalDedupCount: modal.droppedDuplicates.length,
      initialErrors: modal.initialErrors,
    });
  };

  // 传统 input 文件选择器入口
  const handleImportFile = async (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    try {
      await processImportFiles(files);
    } finally {
      event.target.value = '';
    }
  };

  // 核心：一键导出单一文件数据库集合包 (.spkdb)
  const handleExportSpkdbBundle = async () => {
    setIsExportingBundle(true);
    try {
      const res = await customDeviceRegistry.exportDatabaseBundle(exportLibVersion.trim());
      // 导出后自检：统计包里携带的「后台本地编辑」条目，方便确认改动确实被打进包
      const editedCount = (customDeviceRegistry.getAllProfiles() || []).filter((p) => p?.localEditsAt).length;
      addToast({
        message: `集合包【${res.fileName}】导出成功，内置 ${res.totalDevices || ''} 款设备，其中 ${editedCount} 款含后台本地编辑，发给用户一键导入即可！`,
        type: 'success',
      });
    } catch (err) {
      addToast({ message: `导出集合包失败: ${err.message}`, type: 'error' });
    } finally {
      setIsExportingBundle(false);
    }
  };

  // 导出驱动里的【整个数据库】(device_db.json)
  const handleExportConsolidatedDb = () => {
    try {
      const db = customDeviceRegistry.exportConsolidatedDatabase(exportLibVersion.trim());
      const jsonStr = JSON.stringify(db, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `device_db_${db.libVersion}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      addToast({
        message: `驱动全量数据库已成功导出 (包含内置+扩展共 ${db.profiles.length} 款键盘)，可用于云端发布或离线分发！`,
        type: 'success',
      });
    } catch (err) {
      addToast({ message: `导出失败: ${err.message}`, type: 'error' });
    }
  };

  // 导出绿色升级安装包 (自动检测并覆写驱动数据库)
  const handleExportGreenPatch = async () => {
    setIsExportingPatch(true);
    try {
      const res = await customDeviceRegistry.exportGreenPatch(exportLibVersion.trim());
      if (!res.canceled) {
        addToast({
          message: `绿色升级补丁包导出成功！用户双击此文件即可自动检测驱动目录并安全覆写最新高版本数据库！`,
          type: 'success',
        });
      }
    } catch (err) {
      addToast({ message: `导出升级包失败: ${err.message}`, type: 'error' });
    } finally {
      setIsExportingPatch(false);
    }
  };

  // 删除自定义设备
  const handleRemoveProfile = (vendorId, productId, name) => {
    customDeviceRegistry.removeProfile(vendorId, productId);
    setAllProfiles(customDeviceRegistry.getAllProfiles());
    addToast({ message: `已从数据库移除: ${name}`, type: 'info' });
  };

  // 轴体库管理：在线重新拉取云端官方轴体库
  const handleSyncCloudAxes = async () => {
    setIsSyncingAxes(true);
    try {
      await axisService.loadAxisList();
      setAxesList([...axisService.axes]);
      addToast({
        message: `云端官方轴体库同步成功！当前收录 ${axisService.axes.length} 款真实磁轴`,
        type: 'success',
      });
    } catch (err) {
      addToast({ message: `云端同步失败: ${err.message}`, type: 'error' });
    } finally {
      setIsSyncingAxes(false);
    }
  };

  // 轴体库管理：切换轴体鉴权/可见状态
  const handleToggleAxisVerification = (id, currentName) => {
    const newStatus = axisService.toggleAxisVerification(id);
    setAxesList([...axisService.axes]);
    addToast({
      message: `已将轴体【${currentName}】标记为: ${newStatus ? '官方真实已核准 (前台可见)' : '未核准/已隐藏 (前台隐藏)'}`,
      type: newStatus ? 'success' : 'info',
    });
  };

  // 轴体库管理：导出全量轴体校准库 JSON
  const handleExportAxesDb = () => {
    try {
      const jsonStr = axisService.exportAxisDbJson();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `axes_database_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast({
        message: `全量轴体校准数据库已导出 (共 ${axisService.axes.length} 款)，包含真实标定曲线与硬件电气映射！`,
        type: 'success',
      });
    } catch (e) {
      addToast({ message: `导出轴体库失败: ${e.message}`, type: 'error' });
    }
  };

  // 轴体库管理：导入自定义轴体校准配置文件 / 专属轴体库 (AXIS_xxx.json)
  const handleImportCustomAxis = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (file.name.startsWith('AXIS_') || file.name.startsWith('axes_') || file.name.includes('轴体') || json.format === 'sparklink-axis-catalog' || Array.isArray(json.axes) || (json.categories && json.switches) || json.meta?.totalSwitches !== undefined) {
        const res = axisService.importAxisCatalog(json);
        setAxesList([...axisService.axes]);

        if (res.vendorId && res.productId) {
          const prof = customDeviceRegistry.getProfile(res.vendorId, res.productId);
          if (prof) {
            prof.supportedSwitches = res.switchNames;
            if (res.categories && res.categories.length > 0) prof.categories = res.categories;
            customDeviceRegistry.saveCustomProfile(prof);
            setAllProfiles(customDeviceRegistry.getAllProfiles());
          }
        }
        addToast({
          message: `成功导入 [${res.brand} ${res.model}]！共收录 ${axisService.axes.length} 款官方认证与客制化轴体，已完成全量离线持久化！`,
          type: 'success',
        });
      } else {
        const imported = axisService.importCustomAxis(json);
        setAxesList([...axisService.axes]);
        addToast({ message: `成功导入轴体 [${imported.name}] 并完成电气标定注册！`, type: 'success' });
      }
    } catch (err) {
      addToast({ message: `导入解析失败: ${err.message}`, type: 'error' });
    } finally {
      e.target.value = '';
    }
  };

  // 轴体库管理：重置为出厂官方基线（使用应用内液态玻璃二次确认弹窗，避免阻塞式 window.confirm）
  const handleResetAxes = () => {
    setConfirmDialog({
      title: '重置轴体库回出厂基线',
      message: '确定要重置轴体库回出厂基线吗？所有未核准与手动测试导入的轴体将被重置。',
      confirmLabel: '确认重置轴体库',
      danger: true,
      onConfirm: async () => {
        await axisService.resetToOfficialAxes();
        setAxesList([...axisService.axes]);
        addToast({ message: '轴体库已成功恢复至出厂标定基线', type: 'info' });
      },
    });
  };

  // 严格过滤电竞鼠标，当前阶段专注键盘驱动
  const keyboardProfiles = useMemo(() => {
    return (allProfiles || []).filter((p) => !isMouseProfile(p));
  }, [allProfiles]);

  // 过滤与多字段智能检索显示的设备
  const displayedProfiles = useMemo(() => {
    let list = keyboardProfiles.filter((p) => {
      if (filterType === 'official') return p.isOfficial;
      if (filterType === 'custom') return !p.isOfficial;
      return true;
    });

    const q = deviceSearchKeyword.trim().toLowerCase();
    if (!q) return list;

    return list.filter((p) => {
      const name = (p.name || '').toLowerCase();
      const brand = (p.brand || '').toLowerCase();
      const model = (p.model || '').toLowerCase();
      const shortName = (p.shortName || '').toLowerCase();
      const vHex = (p.vendorIdHex || ('0x' + (p.vendorId || 0).toString(16))).toLowerCase();
      const pHex = (p.productIdHex || ('0x' + (p.productId || 0).toString(16))).toLowerCase();
      const vHexClean = vHex.replace(/^0x/, '');
      const pHexClean = pHex.replace(/^0x/, '');
      const vDec = String(p.vendorId || '');
      const pDec = String(p.productId || '');
      const layout = (p.layout || '').toLowerCase();
      const layoutName = (p.layoutName || '').toLowerCase();

      return name.includes(q) ||
             brand.includes(q) ||
             model.includes(q) ||
             shortName.includes(q) ||
             vHex.includes(q) ||
             pHex.includes(q) ||
             vHexClean.includes(q) ||
             pHexClean.includes(q) ||
             vDec.includes(q) ||
             pDec.includes(q) ||
             layout.includes(q) ||
             layoutName.includes(q);
    });
  }, [keyboardProfiles, filterType, deviceSearchKeyword]);

  const customCount = keyboardProfiles.filter((p) => !p.isOfficial).length;
  const officialCount = keyboardProfiles.filter((p) => p.isOfficial).length;

  // 联动跳转：从外设卡片跳转到对应键盘专属轴体管理
  const handleJumpToKeyboardSwitches = (profile) => {
    setFocusedKeyboard(profile);
    const hasSupported = Array.isArray(profile.supportedSwitches) && profile.supportedSwitches.length > 0;
    setSwitchScopeMode(hasSupported ? 'supported' : 'all');
    setActiveDevTab('switches');
  };

  // 检测某款轴体是否被当前聚焦键盘专属支持
  const isSwitchSupportedByFocused = (axisItem) => {
    if (!focusedKeyboard || !Array.isArray(focusedKeyboard.supportedSwitches)) return false;
    const norm = (axisItem.name || '').toLowerCase().replace(/\s+/g, '');
    const normShort = (axisItem.shortName || '').toLowerCase().replace(/\s+/g, '');
    return focusedKeyboard.supportedSwitches.some((s) => {
      const c = s.toLowerCase().replace(/\s+/g, '');
      return c === norm || c === normShort || norm.includes(c) || c.includes(norm);
    });
  };

  // 针对当前聚焦键盘切换某款轴体的支持状态
  const handleToggleSwitchSupport = (axisItem) => {
    if (!focusedKeyboard) return;
    const currentList = Array.isArray(focusedKeyboard.supportedSwitches) ? [...focusedKeyboard.supportedSwitches] : [];
    const isSupported = isSwitchSupportedByFocused(axisItem);
    let updatedList;
    if (isSupported) {
      const norm = (axisItem.name || '').toLowerCase().replace(/\s+/g, '');
      updatedList = currentList.filter((s) => {
        const c = s.toLowerCase().replace(/\s+/g, '');
        return c !== norm && !norm.includes(c) && !c.includes(norm);
      });
    } else {
      updatedList = [...currentList, axisItem.name];
    }
    const updatedProf = {
      ...focusedKeyboard,
      supportedSwitches: updatedList,
      isolateSwitches: true,
      features: {
        ...(focusedKeyboard.features || {}),
        isolateSwitches: true,
      },
    };
    customDeviceRegistry.saveCustomProfile(updatedProf);
    setFocusedKeyboard(updatedProf);
    setAllProfiles(customDeviceRegistry.getAllProfiles());
    addToast({
      message: isSupported
        ? `已从【${focusedKeyboard.name}】支持清单中移除【${axisItem.name}】`
        : `已为【${focusedKeyboard.name}】添加专属支持【${axisItem.name}】！`,
      type: 'success',
    });
  };

  // 把某个设备适配文件里的轴体清单，整批并入「全局轴体总库」
  // 用途：探针新采了一批轴体（boardAxisSkuList），导入后想让所有机型都能选到它们
  const handleMergeDeviceAxesToLibrary = (profile) => {
    if (!profile) return;
    const skuList = Array.isArray(profile?.axisAndCalibration?.boardAxisSkuList)
      ? profile.axisAndCalibration.boardAxisSkuList
      : [];
    const names = Array.isArray(profile?.supportedSwitches) ? profile.supportedSwitches : [];
    const entries = skuList.length > 0 ? skuList : names.map((n) => ({ name: n }));

    if (entries.length === 0) {
      addToast({ message: `【${profile.name}】没有可并入的轴体数据（适配文件里未采集轴体库）`, type: 'warning' });
      return;
    }

    let added = 0;
    let updated = 0;
    let skipped = 0;
    entries.forEach((e) => {
      const name = e.name || e.axis_name;
      const axisId = Number(e.axisId ?? e.axis_id ?? 0);
      if (!name) return;
      if (!axisId) {
        // 没有官方 axisId 的条目无法与官网对齐，跳过而不是写一个假 ID
        skipped += 1;
        return;
      }
      const existed = axisService.axes.some((a) => getAxisCanonicalKey(a.name) === getAxisCanonicalKey(name));
      const hit = axisService.upsertAxisFromEditor({
        axisId,
        axisV2Id: e.axisV2Id,
        name,
        brand: e.brand || e.category,
        axisRangeMax: e.axisRangeMax,
        axisCoefficient: e.axisCoefficient,
        color: e.color,
        travel: e.travel ? parseFloat(e.travel) : undefined,
      });
      if (hit) {
        if (existed) updated += 1;
        else added += 1;
      }
    });

    setAxesList([...axisService.axes]);
    addToast({
      message: `已并入轴体总库：新增 ${added} 款 / 更新 ${updated} 款${skipped ? ` / 跳过 ${skipped} 款(缺 axisId)` : ''}，当前共 ${axisService.axes.length} 款`,
      type: added + updated > 0 ? 'success' : 'warning',
    });
  };

  // ===== 设备配置编辑器：打开 / 行编辑 / 保存 =====
  const openDeviceConfigEditor = (profile) => {
    if (!profile) return;
    const ax = profile.axisAndCalibration || {};
    const skuList = Array.isArray(ax.boardAxisSkuList) ? ax.boardAxisSkuList : [];
    const supported = Array.isArray(profile.supportedSwitches) ? profile.supportedSwitches : [];

    let rows = skuList.map((s) => ({
      name: s.name || s.axis_name || '',
      axisId: s.axisId ?? s.axis_id ?? '',
      axisV2Id: s.axisV2Id ?? '',
      axisRangeMax: s.axisRangeMax ?? Math.round(parseFloat(s.travel || 3.5) * 1000),
      axisCoefficient: s.axisCoefficient ?? 20000,
      brand: resolveAxisBrand(s.name || s.axis_name, s.brand || s.category || '星闪认证'),
      color: s.color || '#3b82f6',
    }));

    // 档案里只有名称清单时，按名称回查总库补全官方 ID，避免编辑后写出空 ID
    if (rows.length === 0 && supported.length > 0) {
      rows = supported.map((nm) => {
        const hit = axisService.axes.find((a) => getAxisCanonicalKey(a.name) === getAxisCanonicalKey(nm));
        return {
          name: nm,
          axisId: hit?.id ?? '',
          axisV2Id: hit?.axisV2Id ?? '',
          axisRangeMax: hit?.axisRangeMax ?? 3500,
          axisCoefficient: hit?.axisCoefficient ?? 20000,
          brand: resolveAxisBrand(nm, hit?.brand || '星闪认证'),
          color: hit?.color || '#3b82f6',
        };
      });
    }

    setEditingProfile(profile);
    setEditForm({
      name: profile.name || profile.deviceProfile?.name || '',
      model: profile.model || profile.deviceProfile?.model || '',
      defaultAxis: profile.defaultAxis || ax.defaultAxis?.name || '',
      brand: profile.brand || profile.brandName || profile.hardwareFingerprint?.brandName || '',
    });
    setEditAxisRows(rows);
  };

  const updateEditAxisRow = (idx, field, value) => {
    setEditAxisRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };
  const addEditAxisRow = () => {
    setEditAxisRows((prev) => [...prev, { name: '', axisId: '', axisV2Id: '', axisRangeMax: 3600, axisCoefficient: 20000, brand: '星闪认证', color: '#3b82f6' }]);
  };
  const removeEditAxisRow = (idx) => {
    setEditAxisRows((prev) => prev.filter((_, i) => i !== idx));
  };

  // 保存：写入设备档案（localStorage + device_db.json + 单设备文件），并同步全局轴体库
  const saveDeviceConfig = async () => {
    if (!editingProfile) return;
    const rawRows = editAxisRows
      .filter((r) => String(r.name || '').trim())
      .map((r) => {
        const axisId = Number(r.axisId) || 0;
        const rangeMax = Number(r.axisRangeMax) || 3600;
        return {
          axisId,
          name: String(r.name).trim(),
          brand: r.brand || '星闪认证',
          category: r.brand || '其它',
          travel: `${(rangeMax / 1000).toFixed(2)}mm`,
          axisRangeMax: rangeMax,
          axisV2Id: Number(r.axisV2Id) || (axisId << 4),
          axisCoefficient: Number(r.axisCoefficient) || 20000,
          magneticFlux: 200,
          color: r.color || '#3b82f6',
          imageUrl: '#',
        };
      });

    // * 按 axisId 去重：星瞳轴等少数轴体在官网云端同时挂在「佳达隆」和「其它」两个分类下，
    //   同一 axisId 会出现两条，这是官方数据特征而非错误。这里保留首条（品牌已由修正表归一为环诺），
    //   而不是像旧逻辑那样直接报错拦截，否则用户永远无法保存。
    const seenAxisIds = new Set();
    const rows = [];
    let deduped = 0;
    rawRows.forEach((r) => {
      if (!r.axisId) return;
      if (seenAxisIds.has(r.axisId)) {
        deduped += 1;
        return;
      }
      seenAxisIds.add(r.axisId);
      rows.push(r);
    });

    const missingId = rawRows.filter((r) => !r.axisId);
    if (missingId.length > 0) {
      addToast({ message: `有 ${missingId.length} 款轴体缺少官方 axisId，请补全后再保存`, type: 'error' });
      return;
    }

    setIsSavingDeviceCfg(true);
    try {
      const names = rows.map((r) => r.name);
      const nextAx = {
        ...(editingProfile.axisAndCalibration || {}),
        boardAxisSkuList: rows,
        supportedSwitches: names,
        isolateSwitches: rows.length > 0,
      };
      // * 把编辑结果同步到所有「身份字段」：
      //   探针规范档案里 名称/品牌/型号 同时存在于 deviceProfile、hardwareFingerprint、meta 三处，
      //   旧实现只改 deviceProfile，导致导出集合包时文件名/内容仍取到 hardwareFingerprint 里的旧品牌。
      const nextName = editForm.name.trim() || editingProfile.name;
      const nextModel = editForm.model.trim() || editingProfile.model;
      const nextBrand = editForm.brand.trim() || editingProfile.brand;
      const nextDefaultAxis = editForm.defaultAxis.trim() || editingProfile.defaultAxis;
      const hf = editingProfile.hardwareFingerprint || {};
      const resolvedVid = Number(editingProfile.vendorId ?? hf.vendorIdDec ?? hf.vendorId ?? editingProfile.deviceProfile?.vendorId ?? 0) || 0;
      const resolvedPid = Number(editingProfile.productId ?? hf.productIdDec ?? hf.productId ?? editingProfile.deviceProfile?.productId ?? 0) || 0;

      const updated = {
        ...editingProfile,
        // 顶层字段（导出命名与查表都依赖）
        name: nextName,
        shortName: nextName,
        model: nextModel,
        brand: nextBrand,
        vendorId: resolvedVid,
        productId: resolvedPid,
        defaultAxis: nextDefaultAxis,
        supportedSwitches: names,
        isolateSwitches: rows.length > 0,
        features: { ...(editingProfile.features || {}), isolateSwitches: rows.length > 0 },
        axisAndCalibration: {
          ...nextAx,
          defaultAxis: (nextAx.defaultAxis && typeof nextAx.defaultAxis === 'object')
            ? { ...nextAx.defaultAxis, name: nextDefaultAxis || nextAx.defaultAxis.name }
            : nextAx.defaultAxis,
        },
        deviceProfile: {
          ...(editingProfile.deviceProfile || {}),
          name: nextName,
          model: nextModel,
          brand: nextBrand,
          brandName: nextBrand,
          supportedSwitches: names,
          features: { ...((editingProfile.deviceProfile || {}).features || {}), isolateSwitches: rows.length > 0 },
        },
        // 同步硬件指纹与 meta 的品牌/型号，避免导出侧取到旧值
        hardwareFingerprint: {
          ...hf,
          brandName: nextBrand || hf.brandName,
          productName: nextModel || hf.productName,
        },
        meta: {
          ...(editingProfile.meta || {}),
          brandName: nextBrand || editingProfile.meta?.brandName,
          productName: nextModel || editingProfile.meta?.productName,
        },
        // 标记为「本地手工编辑」，后续数据库热更新不会覆盖
        localEditsAt: new Date().toISOString(),
      };

      const ok = customDeviceRegistry.saveCustomProfile(updated);
      if (!ok) throw new Error('设备档案写入失败（缺少 VID/PID）');

      // 同步进全局轴体库，保证轴体选择页能选到、写入硬件时 ID 正确
      rows.forEach((r) => {
        axisService.upsertAxisFromEditor({
          axisId: r.axisId,
          axisV2Id: r.axisV2Id,
          name: r.name,
          brand: r.brand,
          axisRangeMax: r.axisRangeMax,
          axisCoefficient: r.axisCoefficient,
          color: r.color,
        });
      });
      setAxesList([...axisService.axes]);

      // * 读回校验：注册表里必须真的能按 VID:PID 取到这份新档案，否则说明保存被门禁吞掉了
      const verify = customDeviceRegistry.getProfile(updated.vendorId, updated.productId);
      if (!verify || verify.name !== updated.name) {
        throw new Error(`写入校验失败（读回：${verify?.name || '未找到'}），请确认该机型 VID/PID 完整`);
      }

      setAllProfiles(customDeviceRegistry.getAllProfiles());
      if (focusedKeyboard && focusedKeyboard.vendorId === updated.vendorId && focusedKeyboard.productId === updated.productId) {
        setFocusedKeyboard(verify);
      }
      setEditingProfile(updated);
      addToast({
        message: `已保存【${updated.name}】配置：${rows.length} 款轴体已写入配置数据库${deduped > 0 ? `（自动去重 ${deduped} 款同 ID 轴体）` : ''}，并同步到全局轴体库`,
        type: 'success',
      });
    } catch (e) {
      addToast({ message: `保存失败：${e.message}`, type: 'error' });
    } finally {
      setIsSavingDeviceCfg(false);
    }
  };

  // 轴体库统计
  const axisStats = useMemo(() => {
    return axisService.getAxisStats();
  }, [axesList]);

  // 过滤显示的轴体
  const displayedAxes = useMemo(() => {
    let list = [...axesList];

    // 聚焦键盘专属过滤：仅看当前键盘专属支持的轴体清单
    if (focusedKeyboard && switchScopeMode === 'supported') {
      const supported = Array.isArray(focusedKeyboard.supportedSwitches) ? focusedKeyboard.supportedSwitches : [];
      const supSet = new Set(supported.map((s) => s.toLowerCase().replace(/\s+/g, '')));
      list = list.filter((a) => {
        const n = (a.name || '').toLowerCase().replace(/\s+/g, '');
        const sn = (a.shortName || '').toLowerCase().replace(/\s+/g, '');
        if (supSet.has(n) || supSet.has(sn)) return true;
        return supported.some((key) => {
          const cleanKey = key.toLowerCase().replace(/\s+/g, '');
          return n.includes(cleanKey) || cleanKey.includes(n);
        });
      });
    }

    if (switchBrandFilter === 'jiangwan') {
      list = list.filter((a) => a.brand?.includes('江湾') || a.brand?.toLowerCase().includes('everglide'));
    } else if (switchBrandFilter === 'gateron') {
      list = list.filter((a) => a.brand?.includes('佳达隆') || a.brand?.toLowerCase().includes('gateron'));
    } else if (switchBrandFilter === 'ttc') {
      list = list.filter((a) => a.brand?.includes('正牌科电') || a.brand?.toUpperCase().includes('TTC') || a.name?.includes('神马'));
    } else if (switchBrandFilter === 'other') {
      list = list.filter(
        (a) =>
          !a.brand?.includes('江湾') &&
          !a.brand?.toLowerCase().includes('everglide') &&
          !a.brand?.includes('佳达隆') &&
          !a.brand?.toLowerCase().includes('gateron') &&
          !a.brand?.includes('正牌科电') &&
          !a.brand?.toUpperCase().includes('TTC') &&
          !a.name?.includes('神马')
      );
    }

    if (switchAuthFilter === 'official') {
      list = list.filter((a) => a.isOfficial !== false && a.verified !== false);
    } else if (switchAuthFilter === 'unverified') {
      list = list.filter((a) => a.isOfficial === false || a.verified === false);
    }

    if (switchDeviceFilter === 'su66') {
      const su66Keys = ['库里南', '天际线', '磁玉', '万磁王'];
      list = list.filter((a) => su66Keys.some((k) => a.name.includes(k)));
    } else if (switchDeviceFilter === 'ae64') {
      const ae64Keys = ['天际线', '库里南', '磁神', '磁玉', '万磁王'];
      list = list.filter((a) => ae64Keys.some((k) => a.name.includes(k)));
    } else if (switchDeviceFilter === 'es68') {
      const es68Keys = ['磁玉', '超竞', '双轨磁白', '万磁王', '天王'];
      list = list.filter((a) => es68Keys.some((k) => a.name.includes(k)));
    }

    if (switchSearchQuery.trim()) {
      const q = switchSearchQuery.trim().toLowerCase();
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.brand && a.brand.toLowerCase().includes(q)) ||
          String(a.id).includes(q) ||
          String(a.hardwareAxisId).includes(q)
      );
    }
    return list;
  }, [axesList, switchBrandFilter, switchAuthFilter, switchDeviceFilter, switchSearchQuery, focusedKeyboard, switchScopeMode]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (editingProfile) {
        setEditingProfile(null);
        return;
      }
      if (typeof onClose === 'function') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingProfile, onClose]);

  if (!shouldRender) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="devlab-modal-title"
      className={`af-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 select-none ${
        isClosing ? 'pointer-events-none' : ''
      }`}
      style={{
        backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
        backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
        WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
      }}
      onMouseDown={(e) => {
        if (!isClosing && !editingProfile && e.target === e.currentTarget && typeof onClose === 'function') {
          onClose();
        }
      }}
    >
      <div
        ref={cardRef}
        className="af-modal-card relative af-lg-panel af-squircle bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-[var(--border-hairline)] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-[var(--text-primary)]"
        style={{
          borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 20px))',
          '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 20px))',
          backdropFilter: 'var(--glass-backdrop, none)',
          WebkitBackdropFilter: 'var(--glass-backdrop, none)',
        }}
      >
        {/* 头部 */}
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between bg-transparent">
          <div className="flex items-center space-x-2.5">
            <div
              className="w-8 h-8 bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500"
              style={{ borderRadius: 'var(--radius-control, 10px)' }}
            >
              <ShieldAlert className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="devlab-modal-title" className="text-sm font-semibold font-title modal-title text-[var(--text-primary)] flex items-center space-x-2">
                <span>星闪硬件实验室 & 开发者后台 (Dev Lab)</span>
                <Badge variant="warning" size="sm" className="font-mono">DEVELOPER ONLY</Badge>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                双通道云端返链配置、版本比对检测、内置在线更新入口、真机逆向并库与绿色升级包导出
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
            style={{ borderRadius: 'var(--radius-control, 10px)' }}
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* 密码验证屏 */}
        {!isUnlocked ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-4 my-auto">
            <div
              className="w-14 h-14 bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500"
              style={{ borderRadius: 'var(--radius-card, 16px)' }}
            >
              <Lock className="w-7 h-7" strokeWidth={1.75} />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">开发者模式鉴权</h3>
              <p className="text-xs text-[var(--text-muted)] max-w-sm">
                此控制台用于硬件适配与版本分发管理，仅限开发者及调试人员访问，请输入管理口令解锁。
              </p>
            </div>
            <form onSubmit={handleUnlock} className="w-full max-w-xs space-y-3">
              <div>
                <input
                  type="password"
                  placeholder="请输入开发者口令"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError(false);
                  }}
                  className={`w-full px-3.5 py-2 text-xs bg-[var(--comp-input-bg,var(--surface-elevated))] border ${
                    passwordError ? 'border-rose-500 ring-1 ring-rose-500' : 'border-[var(--comp-input-border,var(--border-hairline))]'
                  } text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)] transition-colors`}
                  style={{ borderRadius: 'var(--comp-input-radius, var(--radius-control, 10px))' }}
                  autoFocus
                />
                {passwordError && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">口令错误，请重新输入</p>
                )}
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={<Unlock className="w-3.5 h-3.5" strokeWidth={1.75} />}
                className="w-full"
              >
                验证口令并进入
              </Button>
            </form>
          </div>
        ) : (
          /* 后台操作主面板 */
          <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-5">
            {/* 开发者二级导航选项卡 */}
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3 shrink-0">
              <div
                className="flex items-center bg-[var(--surface-elevated)] p-1 border border-[var(--border-hairline)]"
                style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveDevTab('devices')}
                  className={`px-4 py-1.5 text-xs font-semibold transition-colors flex items-center space-x-2 cursor-pointer ${
                    activeDevTab === 'devices'
                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                >
                  <Database className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>外设硬件数据库与在线更新</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 font-mono font-semibold tabular-nums ${
                      activeDevTab === 'devices' ? 'bg-white/20 text-white' : 'bg-[var(--surface-card)] text-[var(--text-muted)]'
                    }`}
                    style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                  >
                    {allProfiles.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDevTab('switches')}
                  className={`px-4 py-1.5 text-xs font-semibold transition-colors flex items-center space-x-2 cursor-pointer ${
                    activeDevTab === 'switches'
                      ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                >
                  <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>轴体库与底层校准文件管理</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 font-mono font-semibold tabular-nums ${
                      activeDevTab === 'switches' ? 'bg-white/20 text-white' : 'bg-amber-500/15 text-amber-500'
                    }`}
                    style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                  >
                    {axesList.length}款
                  </span>
                </button>
              </div>

              <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>NearLink Driver Core Lab</span>
              </div>
            </div>

            {activeDevTab === 'devices' && (
              <>
            {/* 0. 硬件级灯光通讯与实时物理直读开关 */}
            <div
              className="p-4 af-lg-subcard af-squircle border border-[var(--border-hairline)] space-y-3"
              style={{ borderRadius: 'var(--radius-card, 16px)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Zap className="w-4 h-4 text-amber-500 shrink-0" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    硬件级灯光通讯与实时物理直读 (HID Live Lighting Sync)
                  </h3>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant={isLiveHwLightingSync ? 'success' : 'warning'} size="sm" className="font-mono">
                    {isLiveHwLightingSync ? '默认开启 (进入灯光设置通讯)' : '已手动关闭 (仅离线算法演示)'}
                  </Badge>
                </div>
              </div>

              <div
                className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] flex items-center justify-between gap-4"
                style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5">
                    <span>物理灯光直读与实时通讯开关</span>
                    <span className="text-[10px] font-normal text-emerald-500">(默认常驻保持)</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    默认常驻开启。驱动仅在打开「灯光设置」界面时与键盘进行 HID 实时通讯并 1:1 直读物理 LED 矩阵；离开灯光设置界面后驱动自动停止灯光通讯，键盘留存板载预设独立运行。若需强制关闭硬件级灯光通讯并改用纯本地 30FPS 算法动效演算，可在此关闭。
                  </p>
                </div>

                <Switch
                  checked={isLiveHwLightingSync}
                  onChange={onToggleLiveHwLightingSync}
                />
              </div>
            </div>

            {/* 1. 云端返链配置 */}
            <div
              className="p-4 af-lg-subcard af-squircle border border-[var(--border-hairline)] space-y-3.5"
              style={{ borderRadius: 'var(--radius-card, 16px)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Link className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    云端返链与更新下载源配置 (Multi-Channel OTA Endpoints)
                  </h3>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] text-emerald-500 flex items-center font-semibold">
                    <CheckCircle2 className="w-3 h-3 mr-1" strokeWidth={1.75} />
                    客户端纯只读模式 (零私钥防逆向)
                  </span>
                  <button
                    type="button"
                    data-testid="devlab-preview-force-update-btn"
                    onClick={() => onPreviewForceUpdate?.()}
                    className="text-[11px] px-2.5 py-1 bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] font-medium transition-colors cursor-pointer"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    预览强制更新弹窗
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const urls = updaterService.applyCnbRepoPreset();
                      setDbUpdateUrl(urls.dbUrl);
                      setAppUpdateUrl(urls.appUrl);
                      setBetaAppUpdateUrl(urls.betaAppUrl);
                      addToast({ message: '已恢复腾讯 CNB 默认滚动通道地址', type: 'success' });
                    }}
                    className="text-[11px] px-2.5 py-1 bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] font-medium transition-colors cursor-pointer"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    恢复 CNB 默认通道
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllUrls}
                    className="text-[11px] px-2.5 py-1 bg-[var(--accent-soft)] text-[var(--accent-color)] hover:brightness-95 font-semibold transition-[filter] flex items-center space-x-1 cursor-pointer"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    <Save className="w-3 h-3" strokeWidth={1.75} />
                    <span>一键保存全部链接</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* 返链 1: 数据库在线更新链接 */}
                <div
                  className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-2"
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-xs font-semibold text-sky-500">
                      <Database className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>① 数据库更新链接 (device_db.json / 清单)</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveDbUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-sky-500/15 text-sky-500 hover:bg-sky-500/25 border border-sky-500/30 transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      保存链接
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/database/manifest.json"
                    value={dbUpdateUrl}
                    onChange={(e) => setDbUpdateUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  />
                  <div className="text-[10px] text-[var(--text-muted)] leading-tight">
                    默认指向腾讯 CNB 仓库根目录 database/manifest.json，失败时自动回退 Release / GitHub / 旧版 Gitee。
                  </div>
                </div>

                {/* 返链 2: 正式版驱动更新用的链接 */}
                <div
                  className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-2"
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-xs font-semibold text-purple-500">
                      <ArrowUpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>② 正式版驱动更新链接 (software/manifest)</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveAppUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-purple-500/15 text-purple-500 hover:bg-purple-500/25 border border-purple-500/30 transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      保存链接
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/software/manifest.json"
                    value={appUpdateUrl}
                    onChange={(e) => setAppUpdateUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  />
                  <div className="text-[10px] text-[var(--text-muted)] leading-tight">
                    默认指向腾讯 CNB 仓库根目录 software/manifest.json，支持多源容灾回退。
                  </div>
                </div>

                {/* 返链 3: Beta 测试版驱动更新链接 */}
                <div
                  className="p-3 border border-amber-500/35 bg-amber-500/5 space-y-2"
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-xs font-semibold text-amber-500">
                      <FlaskConical className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.75} />
                      <span>③ Beta 测试版更新链接 (software(beta)/manifest)</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveBetaAppUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 border border-amber-500/35 transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      保存链接
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="https://cnb.cool/OpenFlux-Hub/openflux-hub/-/git/raw/main/software(beta)/manifest.json"
                    value={betaAppUpdateUrl}
                    onChange={(e) => setBetaAppUpdateUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-[var(--surface-elevated)] border border-amber-500/30 text-[var(--text-primary)] focus:outline-none focus:border-amber-500"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  />
                  <div className="text-[10px] text-[var(--text-muted)] leading-tight">
                    默认指向腾讯 CNB 仓库根目录 software(beta)/manifest.json，用于拉取 Beta 测试版清单。
                  </div>
                </div>
              </div>

              {/* 返链 4: 爱发电赞助名录云服务器接口（仅填公开只读 GET 接口，Token 仅放服务器） */}
              <div
                className="p-3 border border-rose-500/25 bg-rose-500/[0.03] space-y-2"
                style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center space-x-1.5 text-xs font-semibold text-rose-500">
                    <Link className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>④ 爱发电赞助名录云服务器接口 (Afdian Sync API)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="devlab-sponsor-test-btn"
                      disabled={isTestingSponsorApi}
                      onClick={handleTestSponsorUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] transition-colors cursor-pointer disabled:opacity-50"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      {isTestingSponsorApi ? '测试中...' : '测试连通性'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetSponsorUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      恢复默认
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSponsorUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 border border-rose-500/30 transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      保存接口
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  data-testid="devlab-sponsor-endpoint-input"
                  placeholder={DEFAULT_CLOUD_SPONSOR_URL}
                  value={sponsorApiUrl}
                  onChange={(e) => setSponsorApiUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-rose-500"
                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                />
                <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] text-[var(--text-muted)] leading-tight">
                  <span>
                    爱发电后台 Webhook 请填：<code className="font-mono text-[var(--text-secondary)]">{deriveWebhookUrlFromSponsorEndpoint(sponsorApiUrl)}</code>
                  </span>
                  {sponsorTestResult && (
                    <span
                      className={`font-semibold ${
                        sponsorTestResult.ok ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {sponsorTestResult.label}
                    </span>
                  )}
                </div>
                {sponsorTestResult?.detail && (
                  <div className="text-[10px] text-[var(--text-secondary)] bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] px-2 py-1 rounded-[var(--radius-keycap,8px)]">
                    {sponsorTestResult.detail}
                  </div>
                )}
              </div>

              {/* ⑤ 硬件探测云端回传暂存接口 (Probe Relay API) */}
              <div
                className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)]/70 space-y-2"
                style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center space-x-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Link className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>⑤ 硬件探测云端回传暂存接口 (Probe Relay API)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="devlab-probe-test-btn"
                      disabled={isTestingProbeApi}
                      onClick={handleTestProbeUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] transition-colors cursor-pointer disabled:opacity-50"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      {isTestingProbeApi ? '测试中...' : '测试连通性'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetProbeUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      恢复默认
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveProbeUrl}
                      className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors cursor-pointer"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      保存接口
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  data-testid="devlab-probe-endpoint-input"
                  placeholder={DEFAULT_PROBE_UPLOAD_ENDPOINT}
                  value={probeApiUrl}
                  onChange={(e) => setProbeApiUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                />
                <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] text-[var(--text-muted)] leading-tight">
                  <span>
                    普通用户端硬件探测页不暴露此链接；更换服务器或域名时在此修改即可（健康检查：<code className="font-mono text-[var(--text-secondary)]">{deriveProbeHealthUrl(probeApiUrl)}</code>）
                  </span>
                  {probeTestResult && (
                    <span
                      className={`font-semibold ${
                        probeTestResult.ok ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {probeTestResult.label}
                    </span>
                  )}
                </div>
                {probeTestResult?.detail && (
                  <div className="text-[10px] text-[var(--text-secondary)] bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] px-2 py-1 rounded-[var(--radius-keycap,8px)]">
                    {probeTestResult.detail}
                  </div>
                )}
              </div>
            </div>

            {/* 2. 内置下载更新入口 & 版本比对检测中心 */}
            <div
              className="p-4 af-lg-subcard af-squircle border border-[var(--border-hairline)] space-y-3.5"
              style={{ borderRadius: 'var(--radius-card, 16px)' }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      内置下载更新入口 & 云端版本比对中心
                    </h3>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      检测本地与云端版本差异，并直接使用上方填写的预设返链进行内置在线升级
                    </p>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleCheckBothVersions}
                  disabled={isCheckingBoth}
                  icon={<RefreshCw className={`w-3.5 h-3.5 ${isCheckingBoth ? 'animate-spin' : ''}`} strokeWidth={1.75} />}
                >
                  {isCheckingBoth ? '正在比对版本...' : '检测当前版本是否最新'}
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* 数据库在线更新入口卡片 */}
                <div
                  className={`p-3.5 border transition-colors ${versionCheckResult?.hasLibUpdate ? 'border-amber-500/40 bg-amber-500/5' : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'}`}
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-1.5 font-semibold text-xs text-[var(--text-primary)]">
                      <Database className="w-4 h-4 text-sky-500" strokeWidth={1.75} />
                      <span>键盘硬件适配数据库</span>
                    </div>
                    <div>
                      {versionCheckResult?.hasLibUpdate ? (
                        <Badge variant="warning" size="sm">发现新版本 (可在线更新)</Badge>
                      ) : versionCheckResult?.cloudLibVersion ? (
                        <Badge variant="success" size="sm">已是最新版本</Badge>
                      ) : (
                        <Badge variant="neutral" size="sm" className="font-mono">点击上方检测</Badge>
                      )}
                    </div>
                  </div>

                  <div className="text-xs font-mono space-y-1.5 mb-3.5 text-[var(--text-secondary)] tabular-nums">
                    <div
                      className="flex justify-between items-center bg-[var(--surface-elevated)] px-2.5 py-1"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[var(--text-muted)]">本地当前版本:</span>
                      <span className="font-semibold text-[var(--text-primary)]">V{currentLibVersion} ({allProfiles.length} 款键盘)</span>
                    </div>
                    <div
                      className="flex justify-between items-center bg-[var(--surface-elevated)] px-2.5 py-1"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[var(--text-muted)]">云端最新版本:</span>
                      <span className="font-semibold text-sky-500">
                        {versionCheckResult?.cloudLibVersion ? `V${versionCheckResult.cloudLibVersion} (${versionCheckResult.cloudLibTotalDevices || '?'} 款)` : '尚未检测'}
                      </span>
                    </div>
                    {versionCheckResult?.libError && (
                      <div className="text-[10px] text-rose-500 mt-1">检测提示: {versionCheckResult.libError}</div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleOnlineDbUpdate}
                    disabled={isUpdatingDb}
                    className={`w-full py-2 px-3 text-xs font-semibold transition-colors shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60 ${
                      versionCheckResult?.hasLibUpdate
                        ? 'bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)]'
                        : 'bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25'
                    }`}
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    {isUpdatingDb ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <DownloadCloud className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                    <span>{isUpdatingDb ? '正在下载覆写数据库...' : '立即在线更新数据库 (免重装秒更)'}</span>
                  </button>
                </div>

                {/* 驱动本体在线更新入口卡片 */}
                <div
                  className={`p-3.5 border transition-colors ${versionCheckResult?.hasAppUpdate ? 'border-purple-500/40 bg-purple-500/5' : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'}`}
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-1.5 font-semibold text-xs text-[var(--text-primary)]">
                      <ArrowUpCircle className="w-4 h-4 text-purple-500" strokeWidth={1.75} />
                      <span>驱动软件本体客户端</span>
                    </div>
                    <div>
                      {versionCheckResult?.hasAppUpdate ? (
                        <Badge variant="accent" size="sm">发现新版本 (可覆盖安装)</Badge>
                      ) : versionCheckResult?.cloudAppVersion ? (
                        <Badge variant="success" size="sm">已是最新版本</Badge>
                      ) : (
                        <Badge variant="neutral" size="sm" className="font-mono">点击上方检测</Badge>
                      )}
                    </div>
                  </div>

                  <div className="text-xs font-mono space-y-1.5 mb-3.5 text-[var(--text-secondary)] tabular-nums">
                    <div
                      className="flex justify-between items-center bg-[var(--surface-elevated)] px-2.5 py-1"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[var(--text-muted)]">本地当前版本:</span>
                      <span className="font-semibold text-[var(--text-primary)]">V{currentAppVersion}</span>
                    </div>
                    <div
                      className="flex justify-between items-center bg-[var(--surface-elevated)] px-2.5 py-1"
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      <span className="text-[var(--text-muted)]">云端最新版本:</span>
                      <span className="font-semibold text-purple-500">
                        {versionCheckResult?.cloudAppVersion ? `V${versionCheckResult.cloudAppVersion}` : '尚未检测'}
                      </span>
                    </div>
                    {versionCheckResult?.appError && (
                      <div className="text-[10px] text-rose-500 mt-1">检测提示: {versionCheckResult.appError}</div>
                    )}
                  </div>

                  {isUpdatingApp && appDownloadProgress > 0 && (
                    <div className="mb-2">
                      <div className="flex justify-between text-[10px] text-[var(--text-muted)] mb-1 tabular-nums">
                        <span>下载进度</span>
                        <span>{appDownloadProgress}%</span>
                      </div>
                      <div className="w-full bg-[var(--surface-elevated)] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-[var(--accent-color)] h-full transition-[width] duration-200"
                          style={{ width: `${appDownloadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleOnlineAppUpdate}
                    disabled={isUpdatingApp}
                    className={`w-full py-2 px-3 text-xs font-semibold transition-colors shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-60 ${
                      versionCheckResult?.hasAppUpdate
                        ? 'bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)]'
                        : 'bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25'
                    }`}
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <ArrowUpCircle className={`w-3.5 h-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                    <span>{isUpdatingApp ? `下载中 (${appDownloadProgress}%)...` : '立即在线更新驱动软件 (覆盖安装)'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 3. 导入单机数据并合并入库 vs 导出整个全量数据库 / 绿色升级包 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 导入并合并入库 */}
              <div
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingFile(true); }}
                onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingFile(true); }}
                onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingFile(false); }}
                onDrop={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingFile(false);
                  const files = Array.from(e.dataTransfer.files || []);
                  if (files.length > 0) {
                    await processImportFiles(files);
                  }
                }}
                className={`p-4 border transition-[border-color,background-color,box-shadow] duration-200 relative flex flex-col justify-between space-y-3 ${
                  isDraggingFile
                    ? 'border-dashed border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20 bg-[var(--accent-soft)] shadow-lg'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--accent-color)]/60'
                }`}
                style={{ borderRadius: 'var(--radius-card, 16px)' }}
              >
                <div>
                  <div className="flex items-center space-x-2 mb-1.5">
                    <FileCode2 className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      1. 导入键盘数据包 (支持文件拖拽 / 批量导入)
                    </h3>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    支持直接拖拽单个或多个 <code className="text-[var(--accent-color)] font-mono">PCB_适配文件_xxxx.json</code> 与 <code className="text-emerald-500 font-mono">AXIS_轴体库_xxxx.json</code> 探针文件、全量数据库或集合包<b>拖入此区域</b>。系统将自动批量合并进驱动全量数据库，并建立键盘与专属轴体库的离线绑定！
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <label
                    className="inline-flex items-center space-x-2 px-3.5 py-2 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-colors cursor-pointer shadow-sm"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <UploadCloud className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{isDraggingFile ? '松开鼠标即可立即导入' : '导入数据包 / 探针 / 轴体库 (.spkdb / .zip / .json)'}</span>
                    <input
                      type="file"
                      accept=".spkdb,.zip,.json"
                      multiple
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </label>
                  {isDraggingFile && (
                    <span className="text-xs font-semibold text-[var(--accent-color)] flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} /> 释放鼠标立即批量入库
                    </span>
                  )}
                </div>
              </div>

              {/* 导出全量数据库与单文件集合包 */}
              <div
                className="p-4 af-lg-subcard af-squircle border border-[var(--border-hairline)] space-y-3"
                style={{ borderRadius: 'var(--radius-card, 16px)' }}
              >
                <div className="flex items-center space-x-2">
                  <Download className="w-4 h-4 text-emerald-500" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    2. 导出驱动全量外设数据库 (.spkdb 格式)
                  </h3>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  统一格式规约：全量数据库统一打包为标准 <b>.spkdb</b> 格式。导出后可直接拖入<b>「云端发布助手」</b>推送至云端，或在客户端<b>「软件更新」</b>页面一键导入生效。
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      placeholder="库版本号 (格式: 2026.10.20.1)"
                      value={exportLibVersion}
                      onChange={(e) => setExportLibVersion(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    />
                  </div>

                  {/* 核心唯一格式：统一标准单文件全量集合包 .spkdb */}
                  <button
                    type="button"
                    onClick={handleExportSpkdbBundle}
                    disabled={isExportingBundle}
                    className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm flex items-center justify-center space-x-1.5 disabled:opacity-60"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    title="统一打包为标准 .spkdb 数据库文件，用于云端发布或在软件更新页一键导入"
                  >
                    <PackageCheck className="w-4 h-4" strokeWidth={1.75} />
                    <span>{isExportingBundle ? '正在生成集合包...' : '一键导出数据库集合包 (.spkdb)'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 4. 驱动全量数据库已纳入的 PCB 与官方外设档案 */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    驱动全量设备数据库 ({allProfiles.length} 款设备{deviceSearchKeyword ? ` · 检索匹配 ${displayedProfiles.length} 款` : ''})
                  </h3>
                </div>

                <div className="flex items-center space-x-2">
                  {/* 分类过滤器 */}
                  <div
                    className="flex items-center bg-[var(--surface-elevated)] border border-[var(--border-hairline)] p-0.5 text-[10px]"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setFilterType('all')}
                      className={`px-2 py-0.5 font-semibold transition-colors cursor-pointer ${filterType === 'all' ? 'bg-[var(--accent-color)] text-[var(--accent-text)]' : 'text-[var(--text-muted)]'}`}
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      全部 ({allProfiles.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('custom')}
                      className={`px-2 py-0.5 font-semibold transition-colors cursor-pointer ${filterType === 'custom' ? 'bg-sky-600 text-white' : 'text-[var(--text-muted)]'}`}
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      客制化扩展 ({customCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterType('official')}
                      className={`px-2 py-0.5 font-semibold transition-colors cursor-pointer ${filterType === 'official' ? 'bg-amber-600 text-white' : 'text-[var(--text-muted)]'}`}
                      style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                    >
                      官方预设 ({officialCount})
                    </button>
                  </div>

                  {customCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDialog({
                          title: '清空已导入的客制化设备档案',
                          message: '确定要清空所有已导入的客制化设备档案，重置回出厂原生预设数据库吗？此操作无法撤销。',
                          confirmLabel: '确认清空并重置',
                          danger: true,
                          onConfirm: () => {
                            customDeviceRegistry.resetToOfficial();
                            setAllProfiles(customDeviceRegistry.getAllProfiles());
                            setCurrentLibVersion(updaterService.getCurrentLibVersion());
                            addToast({ message: '已重置回出厂原生数据库', type: 'info' });
                          },
                        });
                      }}
                      className="text-[11px] text-rose-500 hover:text-rose-600 font-semibold transition-colors flex items-center space-x-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                      <span>重置扩展</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 搜索功能栏 */}
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 absolute left-3 text-[var(--text-muted)] pointer-events-none" strokeWidth={1.75} />
                <input
                  type="text"
                  value={deviceSearchKeyword}
                  onChange={(e) => setDeviceSearchKeyword(e.target.value)}
                  placeholder="搜索设备名称、品牌、型号、VID、PID、配列 (例如: AE61, AE64, ZOOM, BABAO80, 1CA6, 300B, 4508, 江湾)..."
                  className="w-full pl-8 pr-8 py-2 text-xs bg-[var(--comp-input-bg,var(--surface-elevated))] border border-[var(--comp-input-border,var(--border-hairline))] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)] transition-colors shadow-2xs font-mono"
                  style={{ borderRadius: 'var(--comp-input-radius, var(--radius-control, 10px))' }}
                />
                {deviceSearchKeyword && (
                  <button
                    type="button"
                    onClick={() => setDeviceSearchKeyword('')}
                    className="absolute right-2.5 p-0.5 rounded-full hover:bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    title="清空搜索"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto overscroll-contain">
                {displayedProfiles.length === 0 ? (
                  <div
                    className="col-span-12 py-10 text-center text-xs text-[var(--text-muted)] af-lg-subcard af-squircle border border-dashed border-[var(--border-hairline)]"
                    style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                  >
                    未找到匹配「{deviceSearchKeyword}」的外设档案。您可以清除搜索词或拖入新适配文件。
                  </div>
                ) : (
                  displayedProfiles.map((p) => {
                    const vHex = (p.vendorId || 0).toString(16).padStart(4, '0').toUpperCase();
                    const pHex = (p.productId || 0).toString(16).padStart(4, '0').toUpperCase();
                    const supportedCount = Array.isArray(p.supportedSwitches) ? p.supportedSwitches.length : 0;
                    return (
                      <div
                        key={`${p.vendorId}:${p.productId}`}
                        className="p-3 af-lg-subcard af-squircle af-hover-card border border-[var(--border-hairline)] flex flex-col justify-between group hover:border-[var(--accent-color)] transition-colors space-y-2.5"
                        style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                      >
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5 flex-wrap gap-y-1">
                              <span>{p.name}</span>
                              {p.importedAt && (
                                <span
                                  className="text-[9px] font-mono px-1.5 py-0.5 bg-sky-500/15 text-sky-500 border border-sky-500/30 font-semibold"
                                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                >
                                  已导入
                                </span>
                              )}
                              {p.isOfficial ? (
                                <span
                                  className="text-[9px] font-mono px-1.5 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/30 font-semibold"
                                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                >
                                  官方内置
                                </span>
                              ) : (
                                <span
                                  className="text-[9px] font-mono px-1.5 py-0.5 bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 font-semibold"
                                  style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                >
                                  动态扩展
                                </span>
                              )}
                              <span
                                className="text-[10px] font-mono px-1.5 py-0.5 bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold"
                                style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                              >
                                {p.layout || '客制化'}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-[var(--text-muted)] space-y-0.5 tabular-nums">
                              <div>VID:PID = 0x{vHex}:0x{pHex}</div>
                              <div>
                                灯珠: {p.lighting?.totalLeds || 68} 颗 | 空格灯: {p.lighting?.spacebarLeds || 1} 颗
                                {p.lighting?.dualLamps ? ' (双灯位)' : ''}
                              </div>
                              <div>回报率上限: {p.maxPollingRate || 8000} Hz</div>
                            </div>
                          </div>
                          {!p.isOfficial && (
                            <button
                              type="button"
                              onClick={() => handleRemoveProfile(p.vendorId, p.productId, p.name)}
                              className="p-1 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                              title="从数据库删除该客制化设备"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>

                        {/* 专属轴体库联动入口按钮 */}
                        <button
                          type="button"
                          onClick={() => handleJumpToKeyboardSwitches(p)}
                          className="w-full py-1.5 px-2.5 text-xs font-semibold transition-colors flex items-center justify-between bg-sky-500/10 hover:bg-sky-500/20 text-sky-500 border border-sky-500/25 cursor-pointer group/jump"
                          style={{ borderRadius: 'var(--radius-control, 10px)' }}
                          title="点击联动跳转到该键盘专属支持的轴体清单"
                        >
                          <span className="flex items-center space-x-1.5">
                            <Target className="w-3.5 h-3.5 text-sky-500" strokeWidth={1.75} />
                            <span>专属轴体:</span>
                            <span className="font-mono font-semibold tabular-nums">
                              {supportedCount > 0 ? `${supportedCount} 款` : '通用 (未锁定)'}
                            </span>
                          </span>
                          <span className="text-[10px] text-sky-500 flex items-center font-normal group-hover/jump:translate-x-0.5 transition-transform">
                            管理本键盘轴体 →
                          </span>
                        </button>

                        {/* 设备配置编辑器入口 */}
                        <button
                          type="button"
                          onClick={() => openDeviceConfigEditor(p)}
                          className="mt-1.5 w-full py-1.5 px-2.5 text-xs font-semibold transition-colors flex items-center justify-between bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border border-emerald-500/25 cursor-pointer"
                          style={{ borderRadius: 'var(--radius-control, 10px)' }}
                          title="查看并编辑该设备的适配配置（名称 / 默认轴体 / 轴体清单），保存后写入配置数据库"
                        >
                          <span className="flex items-center space-x-1.5">
                            <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>编辑配置</span>
                          </span>
                          <span className="text-[10px] font-normal flex items-center">
                            写入配置数据库 →
                          </span>
                        </button>

                        {/* 一键把该设备适配文件里的轴体并入全局轴体总库 */}
                        <button
                          type="button"
                          onClick={() => handleMergeDeviceAxesToLibrary(p)}
                          className="mt-1.5 w-full py-1.5 px-2.5 text-xs font-semibold transition-colors flex items-center justify-between bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25 cursor-pointer"
                          style={{ borderRadius: 'var(--radius-control, 10px)' }}
                          title="把该设备适配文件中的轴体清单整批并入全局轴体总库，所有机型都能选用"
                        >
                          <span className="flex items-center space-x-1.5">
                            <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>并入轴体总库</span>
                          </span>
                          <span className="text-[10px] font-normal flex items-center tabular-nums">
                            {(p.axisAndCalibration?.boardAxisSkuList?.length || p.supportedSwitches?.length || 0)} 款 →
                          </span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            </>
            )}

            {/* 轴体库与底层校准文件管理面板 */}
            {activeDevTab === 'switches' && (
              <div className="space-y-4">
                {/* 聚焦键盘专属管理联动条 */}
                {focusedKeyboard && (
                  <div
                    className="p-3.5 border border-[var(--accent-color)]/35 bg-[var(--accent-soft)] flex flex-wrap items-center justify-between gap-3 shadow-xs"
                    style={{ borderRadius: 'var(--radius-card, 16px)' }}
                  >
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-9 h-9 bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0"
                        style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                      >
                        <Target className="w-5 h-5 text-[var(--accent-color)]" strokeWidth={1.75} />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-semibold text-[var(--accent-color)]">
                            当前管理键盘: {focusedKeyboard.name}
                          </span>
                          <span
                            className="text-[10px] font-mono px-1.5 py-0.5 bg-[var(--surface-card)] text-[var(--accent-color)] border border-[var(--accent-color)]/30 font-semibold tabular-nums"
                            style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                          >
                            0x{(focusedKeyboard.vendorId || 0).toString(16).padStart(4, '0').toUpperCase()}:0x{(focusedKeyboard.productId || 0).toString(16).padStart(4, '0').toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                          专属支持: <b className="text-[var(--accent-color)] font-mono">{Array.isArray(focusedKeyboard.supportedSwitches) ? focusedKeyboard.supportedSwitches.length : 0} 款</b>
                          {' · '}
                          总轴体库大池: <b className="text-[var(--text-primary)] font-mono">{axesList.length} 款</b>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <div
                        className="flex items-center bg-[var(--surface-card)] p-0.5 border border-[var(--border-hairline)]"
                        style={{ borderRadius: 'var(--radius-control, 10px)' }}
                      >
                        <button
                          type="button"
                          onClick={() => setSwitchScopeMode('supported')}
                          className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            switchScopeMode === 'supported'
                              ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        >
                          仅看专属 ({Array.isArray(focusedKeyboard.supportedSwitches) ? focusedKeyboard.supportedSwitches.length : 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setSwitchScopeMode('all')}
                          className={`px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            switchScopeMode === 'all'
                              ? 'bg-[var(--accent-color)] text-[var(--accent-text)] shadow-xs'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        >
                          总库大池 ({axesList.length})
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setFocusedKeyboard(null);
                          setSwitchScopeMode('all');
                        }}
                        className="px-2.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] transition-colors cursor-pointer inline-flex items-center gap-1"
                        style={{ borderRadius: 'var(--radius-control, 10px)' }}
                        title="清除键盘聚焦联动，返回浏览全局大总库"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>退出联动</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 1. 轴体库全景统计与鉴权概览 */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div
                    className="p-3 af-lg-subcard af-squircle border border-[var(--border-hairline)] flex items-center space-x-3"
                    style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                  >
                    <div
                      className="w-10 h-10 bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    >
                      <Layers className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-[var(--text-muted)]">轴体总数 (底层标定)</div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)] tabular-nums">
                        {axesList.length} <span className="text-[10px] font-normal text-[var(--text-secondary)]">款</span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-3 border border-emerald-500/30 bg-emerald-500/5 flex items-center space-x-3"
                    style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                  >
                    <div
                      className="w-10 h-10 bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    >
                      <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-emerald-500/80 font-medium">官方真实已鉴权</div>
                      <div className="text-base font-bold font-mono text-emerald-500 tabular-nums">
                        {axesList.filter((a) => a.isOfficial !== false && a.verified !== false).length}{' '}
                        <span className="text-[10px] font-normal">款 (前台可见)</span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-3 border border-amber-500/30 bg-amber-500/5 flex items-center space-x-3"
                    style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                  >
                    <div
                      className="w-10 h-10 bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    >
                      <EyeOff className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-amber-500/80 font-medium">未核准/实验轴体</div>
                      <div className="text-base font-bold font-mono text-amber-500 tabular-nums">
                        {axesList.filter((a) => a.isOfficial === false || a.verified === false).length}{' '}
                        <span className="text-[10px] font-normal">款 (前台隐藏)</span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-3 border border-purple-500/30 bg-purple-500/5 flex items-center space-x-3"
                    style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                  >
                    <div
                      className="w-10 h-10 bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                    >
                      <Cpu className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-purple-500/80 font-medium">成品键盘标定支持</div>
                      <div className="text-xs font-semibold font-mono text-purple-500 truncate">
                        AE64-MAX · Su66 Max · ES68
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. 底层轴体库映射数据文件管理 */}
                <div
                  className="p-4 af-lg-subcard af-squircle border border-[var(--border-hairline)] space-y-3"
                  style={{ borderRadius: 'var(--radius-card, 16px)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        底层轴体库数据映射文件架构 (Official Ground-Truth Files)
                      </h3>
                    </div>
                    <span className="text-[11px] text-emerald-500 font-semibold flex items-center">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" strokeWidth={1.75} />
                      官网多源真实数据融合
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div
                      className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-1.5"
                      style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                        <span className="font-mono text-sky-500">ae64AxisListV3.json</span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 bg-sky-500/15 text-sky-500"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        >
                          75 款分类预设
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-tight">
                        官网 V3 轴体映射库。收录江湾原厂自研库里南轴 3.60mm、佳达隆磁玉系列、正牌科电及客制化兼容轴 (天际线轴 3.55mm) 等真实电气 Detail ID。
                      </p>
                    </div>

                    <div
                      className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-1.5"
                      style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                        <span className="font-mono text-purple-500">officialAxisCache.json</span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 bg-purple-500/15 text-purple-500"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        >
                          222 款全量缓存
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-tight">
                        星闪云端 API 官方全量轴体标定缓存。收录官方 doctrine_range_left 行程极值、磁通响应系数及官方真实配色。
                      </p>
                    </div>

                    <div
                      className="p-3 border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-1.5"
                      style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                        <span className="font-mono text-amber-500">PRIMARY_AXES (特调SKU)</span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 bg-amber-500/15 text-amber-500"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        >
                          出厂原厂级
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-tight">
                        硬件级原生出厂特调标定。AE64-MAX 库里南/天际线轴、Su66 Max 66键分裂空格、ES68 磁玉 Pro 超竞版出厂调优。
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3. 轴体数据库操作动作栏 */}
                <div
                  className="p-4 af-lg-subcard af-squircle border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3"
                  style={{ borderRadius: 'var(--radius-card, 16px)' }}
                >
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-amber-500" strokeWidth={1.75} />
                    <div>
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">轴体库数据维护与导入导出</h3>
                      <p className="text-[10px] text-[var(--text-muted)]">支持全量导出、外部标定参数导入及云端官方数据热同步</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSyncCloudAxes}
                      disabled={isSyncingAxes}
                      className="px-3 py-1.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)] text-[var(--text-primary)] text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                      title="重新请求云端 API 获取最新轴体标定更新"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAxes ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                      <span>{isSyncingAxes ? '同步中...' : '同步云端最新库'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportAxesDb}
                      className="px-3 py-1.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/25 text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                      title="导出包含全部轴体标定参数的 JSON 文件"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>导出轴体校准库 (.json)</span>
                    </button>

                    <label
                      className="px-3 py-1.5 bg-[var(--accent-soft)] border border-[var(--accent-color)]/30 text-[var(--accent-color)] hover:brightness-95 text-xs font-semibold transition-[filter] flex items-center space-x-1.5 cursor-pointer"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                      title="支持导入探针导出的 AXIS_轴体库_{...}.json 或单款轴体配置"
                    >
                      <UploadCloud className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>导入专属轴体库 / 新轴体配置</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportCustomAxis}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleResetAxes}
                      className="px-3 py-1.5 bg-rose-500/10 border border-rose-500/25 text-rose-500 hover:bg-rose-500/20 text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer"
                      style={{ borderRadius: 'var(--radius-control, 10px)' }}
                      title="还原重置回官方原生基线"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>重置出厂基线</span>
                    </button>
                  </div>
                </div>

                {/* 4. 全量轴体鉴权门禁管理与检索列表 */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center space-x-2">
                      <Layers className="w-4 h-4 text-[var(--accent-color)]" strokeWidth={1.75} />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                        全量轴体鉴权与机型绑定清单 (显示 {displayedAxes.length} / 共 {axesList.length} 款)
                      </h3>
                    </div>

                    {/* 筛选与搜索控件 */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* 搜索框 */}
                      <div className="relative">
                        <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                        <input
                          type="text"
                          placeholder="搜索轴体名称、品牌或 ID..."
                          value={switchSearchQuery}
                          onChange={(e) => setSwitchSearchQuery(e.target.value)}
                          className="pl-7 pr-6 h-8 bg-[var(--comp-input-bg,var(--surface-elevated))] border border-[var(--comp-input-border,var(--border-hairline))] text-xs w-44 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
                          style={{ borderRadius: 'var(--comp-input-radius, var(--radius-control, 10px))' }}
                        />
                        {switchSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setSwitchSearchQuery('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <X className="w-3 h-3" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>

                      <Select
                        size="sm"
                        value={switchBrandFilter}
                        onChange={setSwitchBrandFilter}
                        className="w-36"
                        options={[
                          { value: 'all', label: '全部品牌' },
                          { value: 'jiangwan', label: '江湾 (Everglide)' },
                          { value: 'gateron', label: '佳达隆 (Gateron)' },
                          { value: 'ttc', label: '正牌科电 (TTC / 含神马轴)' },
                          { value: 'other', label: '其它品牌' },
                        ]}
                      />

                      <Select
                        size="sm"
                        value={switchAuthFilter}
                        onChange={setSwitchAuthFilter}
                        className="w-36"
                        options={[
                          { value: 'all', label: '全部状态' },
                          { value: 'official', label: '官方真实已鉴权' },
                          { value: 'unverified', label: '未核准/实验 (已隐藏)' },
                        ]}
                      />

                      <Select
                        size="sm"
                        value={switchDeviceFilter}
                        onChange={setSwitchDeviceFilter}
                        className="w-36"
                        options={[
                          { value: 'all', label: '全部机型' },
                          { value: 'ae64', label: 'AE64-MAX 适配' },
                          { value: 'su66', label: 'Su66 Max 适配' },
                          { value: 'es68', label: 'ES68 破晓适配' },
                        ]}
                      />
                    </div>
                  </div>

                  {/* 轴体卡片列表 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto overscroll-contain pr-1">
                    {displayedAxes.map((a) => {
                      const isVerified = a.isOfficial !== false && a.verified !== false;
                      const trav = Number(a.maxTravel || a.travel || 3.5);
                      return (
                        <div
                          key={`${a.id}-${a.name}`}
                          className={`p-3 border transition-colors flex items-center justify-between group ${
                            isVerified
                              ? 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-emerald-500/50'
                              : 'border-amber-500/30 bg-amber-500/5'
                          }`}
                          style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                        >
                          <div className="flex items-center space-x-3 min-w-0 flex-1">
                            <div
                              className="w-8 h-8 bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0"
                              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/20 shadow-xs"
                                style={{ backgroundColor: a.color || '#2563eb' }}
                              />
                            </div>

                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center space-x-1.5">
                                <span className="text-xs font-semibold text-[var(--text-primary)] truncate font-title">
                                  {a.name}
                                </span>
                                {isVerified ? (
                                  <span
                                    className="text-[9px] font-semibold px-1.5 py-0.5 bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 shrink-0"
                                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                  >
                                    官方真实
                                  </span>
                                ) : (
                                  <span
                                    className="text-[9px] font-semibold px-1.5 py-0.5 bg-amber-500/10 text-amber-500 border border-amber-500/30 shrink-0"
                                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                  >
                                    未核准(隐藏)
                                  </span>
                                )}
                                {a.badge && (
                                  <span
                                    className="text-[9px] px-1 py-0.5 bg-[var(--surface-card)] text-[var(--text-muted)] truncate max-w-[60px]"
                                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                  >
                                    {a.badge}
                                  </span>
                                )}
                              </div>

                              <div className="text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                                <span>
                                  行程: <b className="text-[var(--text-primary)]">{trav.toFixed(2)}mm</b>
                                </span>
                                <span>推荐AP: {Number(a.recommendedAP || 0.35).toFixed(2)}mm</span>
                                <span>品牌: {a.brand || '星闪'}</span>
                                <span>ID: #{a.id}</span>
                              </div>
                            </div>
                          </div>

                          {/* 操作动作栏 */}
                          <div className="shrink-0 ml-2 flex items-center space-x-1.5">
                            {focusedKeyboard && (
                              <button
                                type="button"
                                onClick={() => handleToggleSwitchSupport(a)}
                                className={`px-2 py-1 text-[10px] font-semibold border transition-colors cursor-pointer flex items-center space-x-1 ${
                                  isSwitchSupportedByFocused(a)
                                    ? 'border-[var(--accent-color)]/40 bg-[var(--accent-soft)] text-[var(--accent-color)] hover:bg-rose-500/20 hover:border-rose-500/40 hover:text-rose-500 group/sup'
                                    : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-emerald-500/50 hover:bg-emerald-500/10 text-[var(--text-muted)] hover:text-emerald-500'
                                }`}
                                style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                                title={
                                  isSwitchSupportedByFocused(a)
                                    ? '本机已支持：点击取消专属支持'
                                    : '点击为当前键盘添加此专属轴体支持'
                                }
                              >
                                {isSwitchSupportedByFocused(a) ? (
                                  <>
                                    <Check className="w-3 h-3 group-hover/sup:hidden" strokeWidth={1.75} />
                                    <span className="group-hover/sup:hidden">专属支持</span>
                                    <span className="hidden group-hover/sup:inline text-rose-500">移除</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" strokeWidth={1.75} />
                                    <span>添加支持</span>
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleToggleAxisVerification(a.id, a.name)}
                              className={`px-2 py-1 text-[10px] font-semibold border transition-colors cursor-pointer flex items-center space-x-1 ${
                                isVerified
                                  ? 'border-amber-500/30 text-amber-500 hover:bg-amber-500/10'
                                  : 'border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/10'
                              }`}
                              style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                              title={
                                isVerified
                                  ? '点击设为未核准（将在用户端轴体库隐藏）'
                                  : '点击设为官方真实核准（将在用户端放行显示）'
                              }
                            >
                              {isVerified ? (
                                <>
                                  <EyeOff className="w-3 h-3" strokeWidth={1.75} />
                                  <span>隐藏</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" strokeWidth={1.75} />
                                  <span>放行</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===== 设备配置编辑器（查看 / 编辑 / 保存进配置数据库） ===== */}
        {editingProfile && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="devlab-editor-title"
            className="af-modal-backdrop fixed inset-0 z-[600] flex items-center justify-center p-4"
            style={{
              backgroundColor: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
              backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
              WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
            }}
          >
            <div
              className="af-modal-card af-modal-enter af-lg-panel af-squircle w-full max-w-5xl max-h-[86vh] flex flex-col border border-[var(--border-hairline)] bg-[var(--surface-glass-modal,var(--surface-glass-card))] shadow-2xl overflow-hidden text-[var(--text-primary)]"
              style={{
                borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 20px))',
                '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 20px))',
                backdropFilter: 'var(--glass-backdrop, none)',
                WebkitBackdropFilter: 'var(--glass-backdrop, none)',
              }}
            >
              <div className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2 min-w-0">
                  <FileText className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={1.75} />
                  <h3 id="devlab-editor-title" className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    编辑设备配置 · {editingProfile.name || editingProfile.model}
                  </h3>
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0 tabular-nums"
                    style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                  >
                    0x{(editingProfile.vendorId || 0).toString(16).toUpperCase()}:0x{(editingProfile.productId || 0).toString(16).toUpperCase()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProfile(null)}
                  className="p-1.5 hover:bg-[var(--surface-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  style={{ borderRadius: 'var(--radius-control, 10px)' }}
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
                {/* 基础信息 */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { key: 'name', label: '显示名称' },
                    { key: 'model', label: '型号' },
                    { key: 'brand', label: '品牌' },
                    { key: 'defaultAxis', label: '默认轴体' },
                  ].map((f) => (
                    <label key={f.key} className="flex flex-col space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">{f.label}</span>
                      <input
                        value={editForm[f.key] || ''}
                        onChange={(e) => setEditForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        className="px-2.5 py-1.5 text-xs bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-emerald-500/60"
                        style={{ borderRadius: 'var(--radius-control, 10px)' }}
                      />
                    </label>
                  ))}
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    键盘专属轴体清单
                    <span className="ml-2 font-mono font-normal text-[var(--text-muted)] tabular-nums">
                      共 {editAxisRows.length} 款 · 保存后同步进全局轴体库与配置数据库
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={addEditAxisRow}
                    className="px-2.5 py-1 text-xs font-semibold bg-[var(--accent-soft)] hover:brightness-95 text-[var(--accent-color)] border border-[var(--accent-color)]/25 flex items-center space-x-1 cursor-pointer transition-[filter]"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>新增轴体</span>
                  </button>
                </div>

                <div
                  className="border border-[var(--border-hairline)] overflow-hidden"
                  style={{ borderRadius: 'var(--radius-subcard, 12px)' }}
                >
                  <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-[var(--surface-elevated)] text-[11px] font-semibold text-[var(--text-muted)]">
                    <span className="col-span-3">名称</span>
                    <span className="col-span-2">品牌</span>
                    <span className="col-span-2">axisId</span>
                    <span className="col-span-2">axisV2Id</span>
                    <span className="col-span-1">行程</span>
                    <span className="col-span-1">系数</span>
                    <span className="col-span-1 text-center">操作</span>
                  </div>
                  <div className="max-h-[42vh] overflow-y-auto divide-y divide-[var(--border-hairline)]">
                    {editAxisRows.length === 0 && (
                      <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                        该设备暂无轴体清单，点击「新增轴体」开始录入
                      </div>
                    )}
                    {editAxisRows.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 px-3 py-1.5 items-center">
                        <input
                          value={row.name}
                          onChange={(e) => updateEditAxisRow(idx, 'name', e.target.value)}
                          className="col-span-3 px-2 py-1 text-xs bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-500/60 focus:outline-none text-[var(--text-primary)]"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        />
                        <input
                          value={row.brand}
                          onChange={(e) => updateEditAxisRow(idx, 'brand', e.target.value)}
                          title="品牌：官方分类归错时可在此手工指定，保存后不会被数据库更新覆盖"
                          className="col-span-2 px-2 py-1 text-xs bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-500/60 focus:outline-none text-[var(--text-primary)]"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        />
                        <input
                          value={row.axisId}
                          onChange={(e) => updateEditAxisRow(idx, 'axisId', e.target.value)}
                          className="col-span-2 px-2 py-1 text-xs font-mono bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-500/60 focus:outline-none text-[var(--text-primary)]"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        />
                        <input
                          value={row.axisV2Id}
                          onChange={(e) => updateEditAxisRow(idx, 'axisV2Id', e.target.value)}
                          className="col-span-2 px-2 py-1 text-xs font-mono bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-500/60 focus:outline-none text-[var(--text-primary)]"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        />
                        <input
                          value={row.axisRangeMax}
                          onChange={(e) => updateEditAxisRow(idx, 'axisRangeMax', e.target.value)}
                          className="col-span-1 px-1 py-1 text-xs font-mono bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-500/60 focus:outline-none text-[var(--text-primary)]"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        />
                        <input
                          value={row.axisCoefficient}
                          onChange={(e) => updateEditAxisRow(idx, 'axisCoefficient', e.target.value)}
                          className="col-span-1 px-1 py-1 text-xs font-mono bg-transparent border border-transparent hover:border-[var(--border-hairline)] focus:border-emerald-500/60 focus:outline-none text-[var(--text-primary)]"
                          style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                        />
                        <div className="col-span-1 flex justify-center">
                          <button
                            type="button"
                            onClick={() => removeEditAxisRow(idx)}
                            className="p-1 text-rose-500 hover:bg-rose-500/10 cursor-pointer transition-colors"
                            style={{ borderRadius: 'var(--radius-keycap, 8px)' }}
                            title="移除该轴体"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  说明：保存会同时更新「设备档案 → 配置数据库（device_db.json / device_database 单设备文件）」与「全局轴体库」。
                  axisId 必须为官方 ID（官网按此反查），axisV2Id 缺省会按 axisId×16 推导。带本地编辑标记的档案不会被后续数据库热更新覆盖。
                </div>
              </div>

              <div className="px-5 py-3 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between shrink-0">
                <span className="text-[11px] text-[var(--text-muted)]">
                  {editingProfile.localEditsAt ? `上次保存：${new Date(editingProfile.localEditsAt).toLocaleString()}` : '尚未手工编辑过'}
                </span>
                <div className="flex items-center space-x-2">
                  <Button variant="secondary" size="sm" onClick={() => setEditingProfile(null)}>
                    取消
                  </Button>
                  <button
                    type="button"
                    onClick={saveDeviceConfig}
                    disabled={isSavingDeviceCfg}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white flex items-center space-x-1.5 cursor-pointer transition-colors"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{isSavingDeviceCfg ? '保存中...' : '保存到配置数据库'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 配置库导入去重冲突检测与选择弹窗 */}
        {importConflictModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="devlab-import-conflict-title"
            data-testid="devlab-import-conflict-modal"
            className="fixed inset-0 z-[580] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={() => setImportConflictModal(null)}
          >
            <div
              data-glass="panel"
              className="af-lg-panel af-squircle w-full max-w-[740px] max-h-[82vh] bg-[var(--surface-glass-modal,var(--surface-card))] border border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden"
              style={{ borderRadius: 'var(--radius-panel, 22px)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AlertTriangle className="w-4.5 h-4.5 text-amber-500 shrink-0" strokeWidth={1.85} />
                  <div className="min-w-0">
                    <h3 id="devlab-import-conflict-title" className="text-sm font-bold text-[var(--text-primary)] truncate">
                      配置库导入去重检测（发现 {importConflictModal.conflicts.length} 组重复 VID:PID 设备）
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      默认已按时间戳选中较新的一份，你也可以逐条切换保留「已有档案」或「新导入文件」
                      {importConflictModal.droppedDuplicates.length > 0
                        ? ` · 本批次内已自动按最新去重 ${importConflictModal.droppedDuplicates.length} 份旧重复项`
                        : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setImportConflictModal(null)}
                  className="w-7 h-7 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] cursor-pointer rounded-lg"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <div className="px-5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--surface-card)]/60 flex items-center justify-between gap-2 flex-wrap shrink-0">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  快捷决策：
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const next = {};
                      importConflictModal.conflicts.forEach((c) => { next[c.key] = c.recommendedChoice; });
                      setImportConflictModal((prev) => (prev ? { ...prev, choices: next } : null));
                    }}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-[var(--accent-color)]/12 text-[var(--accent-color)] border border-[var(--accent-color)]/35 hover:bg-[var(--accent-color)]/20 rounded-lg cursor-pointer transition-colors"
                  >
                    全部以最新为主（推荐）
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = {};
                      importConflictModal.conflicts.forEach((c) => { next[c.key] = 'incoming'; });
                      setImportConflictModal((prev) => (prev ? { ...prev, choices: next } : null));
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-lg cursor-pointer transition-colors"
                  >
                    全部用新导入覆盖
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = {};
                      importConflictModal.conflicts.forEach((c) => { next[c.key] = 'existing'; });
                      setImportConflictModal((prev) => (prev ? { ...prev, choices: next } : null));
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-lg cursor-pointer transition-colors"
                  >
                    全部保留已有
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {importConflictModal.conflicts.map((c) => {
                  const decision = importConflictModal.choices[c.key] || c.recommendedChoice;
                  return (
                    <div
                      key={c.key}
                      className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/70 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="neutral" size="sm" className="font-mono text-[10.5px]">
                            {c.incomingSummary.vidHex}:{c.incomingSummary.pidHex}
                          </Badge>
                          <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {c.incomingSummary.name || c.existingSummary.name}
                          </span>
                        </div>
                        <span className="text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                          推荐：{c.recommendedChoice === 'incoming' ? '使用新导入（较新）' : '保留已有（较新）'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* 已有配置 */}
                        <button
                          type="button"
                          onClick={() => setImportConflictModal((prev) => (
                            prev ? { ...prev, choices: { ...prev.choices, [c.key]: 'existing' } } : null
                          ))}
                          className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                            decision === 'existing'
                              ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/10 ring-1 ring-[var(--accent-color)]/35'
                              : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/70 hover:border-[var(--text-muted)]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 mb-1">
                            <span className="text-[11px] font-bold text-[var(--text-primary)]">保留已有配置</span>
                            <div className="flex items-center gap-1">
                              {c.newerSide === 'existing' && (
                                <Badge variant="success" size="sm" className="text-[9.5px]">较新</Badge>
                              )}
                              {decision === 'existing' && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={2.5} />}
                            </div>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">{c.existingSummary.name}</div>
                          <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1 flex items-center justify-between gap-2">
                            <span>{c.existingSummary.keyCount || '-'} 键 · {c.existingSummary.switchCount || 0} 轴</span>
                            <span>{c.existingSummary.timestampLabel}</span>
                          </div>
                        </button>

                        {/* 新导入文件 */}
                        <button
                          type="button"
                          onClick={() => setImportConflictModal((prev) => (
                            prev ? { ...prev, choices: { ...prev.choices, [c.key]: 'incoming' } } : null
                          ))}
                          className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                            decision === 'incoming'
                              ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/10 ring-1 ring-[var(--accent-color)]/35'
                              : 'border-[var(--border-hairline)] bg-[var(--surface-card)]/70 hover:border-[var(--text-muted)]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 mb-1">
                            <span className="text-[11px] font-bold text-[var(--text-primary)]">使用新导入文件</span>
                            <div className="flex items-center gap-1">
                              {c.newerSide === 'incoming' && (
                                <Badge variant="success" size="sm" className="text-[9.5px]">较新</Badge>
                              )}
                              {decision === 'incoming' && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={2.5} />}
                            </div>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate" title={c.incomingSummary.fileName}>
                            {c.incomingSummary.name} ({c.incomingSummary.fileName})
                          </div>
                          <div className="text-[10px] font-mono text-[var(--text-muted)] mt-1 flex items-center justify-between gap-2">
                            <span>{c.incomingSummary.keyCount || '-'} 键 · {c.incomingSummary.switchCount || 0} 轴</span>
                            <span>{c.incomingSummary.timestampLabel}</span>
                          </div>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-3 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between shrink-0">
                <span className="text-[11px] text-[var(--text-muted)]">
                  另含 {importConflictModal.nonConflicting.length} 份无冲突新配置将直接入库
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setImportConflictModal(null)}>
                    取消导入
                  </Button>
                  <button
                    type="button"
                    onClick={handleConfirmImportConflicts}
                    className="px-4 py-1.5 text-xs font-semibold bg-[var(--accent-color)] hover:opacity-95 text-[var(--accent-text)] flex items-center gap-1.5 cursor-pointer transition-opacity"
                    style={{ borderRadius: 'var(--radius-control, 10px)' }}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>确认按所选方案入库</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 应用内液态玻璃二次确认弹窗（替代阻塞式原生 window.confirm） */}
        {confirmDialog && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="devlab-confirm-title"
            data-testid="devlab-confirm-modal"
            className="fixed inset-0 z-[590] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={() => setConfirmDialog(null)}
          >
            <div
              data-glass="panel"
              className="af-lg-panel af-squircle w-full max-w-[420px] p-5 bg-[var(--surface-glass-modal,var(--surface-card))] border border-[var(--border-hairline)] shadow-2xl space-y-4"
              style={{ borderRadius: 'var(--radius-panel, 20px)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-500 shrink-0">
                  <AlertTriangle className="w-4.5 h-4.5" strokeWidth={1.85} />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 id="devlab-confirm-title" className="text-sm font-bold text-[var(--text-primary)]">
                    {confirmDialog.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {confirmDialog.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={() => setConfirmDialog(null)}>
                  取消
                </Button>
                <button
                  type="button"
                  onClick={async () => {
                    const fn = confirmDialog.onConfirm;
                    setConfirmDialog(null);
                    if (typeof fn === 'function') await fn();
                  }}
                  className={`px-4 py-1.5 text-xs font-semibold text-white cursor-pointer transition-colors ${
                    confirmDialog.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[var(--accent-color)] hover:opacity-95'
                  }`}
                  style={{ borderRadius: 'var(--radius-control, 10px)' }}
                >
                  {confirmDialog.confirmLabel || '确定'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 底部信息栏 */}
        <div className="px-6 py-3 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center space-x-2">
            <Cpu className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
            <span>适配库运行环境: NearLink Real-Hardware Unified Dynamic Registry</span>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            完成并关闭
          </Button>
        </div>
      </div>
    </div>
  );
}
