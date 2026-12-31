import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Check,
  Copy,
  Download,
  Usb,
  Keyboard,
  Mouse,
  Gamepad2,
  Cpu,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Puzzle,
  Store,
  Plus,
  Sparkles,
  Database,
  Layers,
  Power,
  Radar,
} from 'lucide-react';
import { findMatchedEcosystemProduct } from '../constants/sparklinkEcosystem';
import {
  CAPABILITY_META,
  OFFICIAL_EXTENSION_REGISTRY,
} from '../constants/extensionRegistrySeed.js';
import { moduleRegistry, deviceHubManager } from '../shell/index.js';
import { customDeviceRegistry } from '../services/customDeviceRegistry';
import { keyboardService } from '../services/keyboardService';
import { useToast } from './ToastProvider';
import { SegmentedPill } from './ui/SegmentedPill';
import HidDevicePickerModal from './HidDevicePickerModal';
import { useOriginModalMotion } from './motion/useOriginModalMotion.js';

function formatHex4(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n < 0) return '0x0000';
  return `0x${Math.trunc(n).toString(16).toUpperCase().padStart(4, '0')}`;
}

function getCategoryIcon(category) {
  if (category === 'mouse') return Mouse;
  if (category === 'pad') return Gamepad2;
  if (category === 'keyboard') return Keyboard;
  return Cpu;
}

function getCategoryLabel(category) {
  if (category === 'mouse') return '电竞鼠标';
  if (category === 'pad') return '小键盘 / 配件';
  if (category === 'keyboard') return '键盘外设';
  if (category === 'dock') return '伴随底座';
  if (category === 'automation') return '自动化能力';
  if (category === 'lighting') return '灯效能力';
  return '通用外设';
}

function getCapabilityLabel(capId) {
  return CAPABILITY_META[capId]?.label || capId;
}

function matchFiltersByVidPid(filters, vendorId, productId) {
  if (!Array.isArray(filters) || filters.length === 0) return false;
  return filters.some((f) => {
    if (!f || typeof f !== 'object') return false;
    if (typeof f.vendorId === 'number' && f.vendorId !== vendorId) return false;
    if (typeof f.productId === 'number' && f.productId !== productId) return false;
    return typeof f.vendorId === 'number';
  });
}

function summarizeCollections(rawHid) {
  const cols = Array.isArray(rawHid?.collections) ? rawHid.collections : [];
  return cols.slice(0, 12).map((c) => ({
    usagePage: formatHex4(c?.usagePage ?? 0),
    usage: formatHex4(c?.usage ?? 0),
    inputReports: Array.isArray(c?.inputReports)
      ? c.inputReports.map((r) => formatHex4(r?.reportId ?? 0))
      : [],
    outputReports: Array.isArray(c?.outputReports)
      ? c.outputReports.map((r) => formatHex4(r?.reportId ?? 0))
      : [],
    featureReports: Array.isArray(c?.featureReports)
      ? c.featureReports.map((r) => formatHex4(r?.reportId ?? 0))
      : [],
  }));
}

/**
 * Pure multi-brand hardware classification resolver (zero HID I/O).
 * Classifies a detected physical device against:
 * 1. Enabled device extensions (live automatic match -> zero manual binding)
 * 2. Installed-but-disabled or store extensions (one-click enable/install)
 * 3. Unknown hardware (HID fingerprint export for AI/community adaptation)
 */
export function resolveDetectedDeviceStatus(
  dev,
  {
    enabledDeviceModules = [],
    allRegisteredModules = [],
    installedStateMap = {},
    registryCatalog = OFFICIAL_EXTENSION_REGISTRY,
    sparklinkMatcher = findMatchedEcosystemProduct,
  } = {}
) {
  const vendorId = Number(dev?.vendorId ?? dev?.hidDevice?.vendorId ?? 0);
  const productId = Number(dev?.productId ?? dev?.hidDevice?.productId ?? 0);
  const productName =
    dev?.productName ||
    dev?.displayName ||
    dev?.hidDevice?.productName ||
    `HID 设备 (${formatHex4(vendorId)}:${formatHex4(productId)})`;

  const candidateHidObjects = [];
  if (Array.isArray(dev?.hidInterfaces) && dev.hidInterfaces.length > 0) {
    candidateHidObjects.push(...dev.hidInterfaces);
  }
  if (dev?.hidDevice) candidateHidObjects.push(dev.hidDevice);
  candidateHidObjects.push({
    vendorId,
    productId,
    productName,
    collections: Array.isArray(dev?.collections) ? dev.collections : [],
  });

  // 1. Live automatic match via enabled device extensions
  let bestHit = null;
  let bestHid = null;
  let matchedByCollections = false;
  for (const probeObj of candidateHidObjects) {
    const hit = deviceHubManager.classifyDevice(probeObj, enabledDeviceModules);
    if (hit && (!bestHit || (hit.match?.confidence ?? 0) > (bestHit.match?.confidence ?? 0))) {
      bestHit = hit;
      bestHid = probeObj;
      matchedByCollections = true;
    }
  }

  // Fallback for summarized entries without collections: check enabled modules' exact VID:PID filters
  if (!bestHit && vendorId > 0) {
    for (const mod of enabledDeviceModules) {
      const m = mod?.manifest;
      if (!m || m.type !== 'device') continue;
      if (matchFiltersByVidPid(m.companionFilters, vendorId, productId)) {
        bestHit = {
          module: mod,
          match: {
            matched: true,
            role: 'companion',
            confidence: 80,
            protocolFamily: m.id,
          },
        };
        break;
      }
      if (matchFiltersByVidPid(m.hidFilters, vendorId, productId)) {
        bestHit = {
          module: mod,
          match: {
            matched: true,
            role: 'primary',
            confidence: 80,
            protocolFamily: m.id,
          },
        };
        break;
      }
    }
  }

  // SparkLink ecosystem fallback ONLY when sparklink-keyboard extension is enabled
  const sparklinkEnabledMod = enabledDeviceModules.find(
    (m) => m?.manifest?.id === 'sparklink-keyboard'
  );
  if (!bestHit && sparklinkEnabledMod && typeof sparklinkMatcher === 'function') {
    const spk = sparklinkMatcher(vendorId, productId, productName);
    if (spk) {
      bestHit = {
        module: sparklinkEnabledMod,
        match: {
          matched: true,
          role: 'primary',
          confidence: 85,
          protocolFamily: 'sparklink',
        },
        sparklinkProduct: spk,
      };
    }
  }

  if (bestHit?.module) {
    const manifest = bestHit.module.manifest || {};
    const catalogMeta =
      (registryCatalog || []).find((item) => item.id === manifest.id) || null;
    const role = bestHit.match?.role === 'companion' ? 'companion' : 'primary';
    const resolvedName =
      bestHit.sparklinkProduct?.name ||
      bestHit.match?.displayName ||
      productName;
    const category =
      role === 'companion' ? 'dock' : manifest.category || 'keyboard';

    // 仅当接口真实通过模块 collections 精确匹配时才透传 hidDevice；严禁把 MI_00 标准键盘口塞给扩展工作区
    const verifiedLiveHid =
      matchedByCollections && bestHid && typeof bestHid.open === 'function'
        ? bestHid
        : manifest.id === 'sparklink-keyboard' && dev?.hidDevice && typeof dev.hidDevice.open === 'function'
          ? dev.hidDevice
          : null;

    return {
      status: 'matched',
      role,
      vendorId,
      productId,
      vendorIdHex: formatHex4(vendorId),
      productIdHex: formatHex4(productId),
      productName,
      displayName: resolvedName,
      extensionId: manifest.id,
      extensionName: catalogMeta?.name || manifest.name || manifest.id,
      extensionVersion: manifest.version || catalogMeta?.version || '1.0.0',
      vendorName: (manifest.vendor || catalogMeta?.vendor || '').toUpperCase(),
      category,
      protocolFamily: bestHit.match?.protocolFamily || manifest.id,
      capabilities: Array.isArray(manifest.provides) ? manifest.provides : [],
      verified: catalogMeta ? Boolean(catalogMeta.verified) : true,
      hidDevice: verifiedLiveHid,
      rawCollections: summarizeCollections(verifiedLiveHid || bestHid || dev?.hidDevice || dev),
      resolvedDeviceSummary: {
        id: dev?.id || `${manifest.id}:${formatHex4(vendorId)}:${formatHex4(productId)}`,
        deviceKey:
          dev?.deviceKey ||
          `${manifest.id}:${category}:${bestHit.match?.protocolFamily || 'default'}:${formatHex4(vendorId).slice(2)}:${formatHex4(productId).slice(2)}:${resolvedName}`,
        extensionId: manifest.id,
        vendorId,
        productId,
        productName,
        displayName: resolvedName,
        vendorName: (manifest.vendor || '').toUpperCase(),
        category: manifest.category || 'keyboard',
        protocolFamily: bestHit.match?.protocolFamily || manifest.id,
        capabilities: Array.isArray(manifest.provides) ? manifest.provides : [],
        connected: true,
        isOfficial: true,
        hidDevice: verifiedLiveHid,
      },
    };
  }

  // 2. Check installed-but-disabled modules or store catalog extensions
  const enabledIdSet = new Set(enabledDeviceModules.map((m) => m?.manifest?.id));
  const disabledModules = allRegisteredModules.filter(
    (m) => m?.manifest?.type === 'device' && !enabledIdSet.has(m.manifest.id)
  );

  for (const mod of disabledModules) {
    let matched = false;
    let role = 'primary';
    for (const probeObj of candidateHidObjects) {
      try {
        const r = typeof mod.match === 'function' ? mod.match(probeObj) : null;
        if (r && r.matched) {
          matched = true;
          role = r.role === 'companion' ? 'companion' : 'primary';
          break;
        }
      } catch {
        // ignore isolated match errors
      }
    }
    if (!matched) {
      if (matchFiltersByVidPid(mod.manifest.companionFilters, vendorId, productId)) {
        matched = true;
        role = 'companion';
      } else if (matchFiltersByVidPid(mod.manifest.hidFilters, vendorId, productId)) {
        matched = true;
      }
    }
    if (!matched && mod.manifest.id === 'sparklink-keyboard' && typeof sparklinkMatcher === 'function') {
      if (sparklinkMatcher(vendorId, productId, productName)) {
        matched = true;
      }
    }
    if (matched) {
      const catalogMeta =
        (registryCatalog || []).find((item) => item.id === mod.manifest.id) || {
          id: mod.manifest.id,
          name: mod.manifest.name,
          version: mod.manifest.version,
          vendor: mod.manifest.vendor,
          category: mod.manifest.category,
          description: mod.manifest.description || '',
          provides: mod.manifest.provides || [],
          verified: true,
        };
      const isInstalled = Boolean(installedStateMap[mod.manifest.id]);
      return {
        status: isInstalled ? 'disabled-extension' : 'recommend-extension',
        role,
        vendorId,
        productId,
        vendorIdHex: formatHex4(vendorId),
        productIdHex: formatHex4(productId),
        productName,
        displayName: productName,
        category: role === 'companion' ? 'dock' : mod.manifest.category || 'keyboard',
        recommendedExtension: catalogMeta,
        rawCollections: summarizeCollections(dev?.hidDevice || candidateHidObjects[0]),
      };
    }
  }

  for (const item of registryCatalog || []) {
    if (!item || item.type !== 'device' || enabledIdSet.has(item.id)) continue;
    const matched =
      matchFiltersByVidPid(item.hidFilters, vendorId, productId) ||
      matchFiltersByVidPid(item.companionFilters, vendorId, productId);
    if (matched) {
      const isInstalled = Boolean(installedStateMap[item.id]);
      return {
        status: isInstalled ? 'disabled-extension' : 'recommend-extension',
        role: matchFiltersByVidPid(item.companionFilters, vendorId, productId)
          ? 'companion'
          : 'primary',
        vendorId,
        productId,
        vendorIdHex: formatHex4(vendorId),
        productIdHex: formatHex4(productId),
        productName,
        displayName: productName,
        category: item.category || 'other',
        recommendedExtension: item,
        rawCollections: summarizeCollections(dev?.hidDevice || candidateHidObjects[0]),
      };
    }
  }

  // 3. Unknown hardware -> HID fingerprint diagnostic mode
  return {
    status: 'unknown',
    role: 'primary',
    vendorId,
    productId,
    vendorIdHex: formatHex4(vendorId),
    productIdHex: formatHex4(productId),
    productName,
    displayName: productName,
    category: 'other',
    rawCollections: summarizeCollections(dev?.hidDevice || candidateHidObjects[0]),
  };
}

export default function AddDeviceModal({
  isOpen = false,
  onClose,
  discoveredDevices = [],
  activeDevice = null,
  deviceProfile = null,
  isConnected = false,
  extensionInstalledState = null,
  registryExtensions = null,
  onInstallExtension = null,
  onToggleExtension = null,
  onOpenExtensions = null,
  onConnectSpecific = null,
  onDeviceConnected = null,
}) {
  const { addToast } = useToast();
  const cardRef = useRef(null);
  const { shouldRender, isClosing } = useOriginModalMotion(isOpen, cardRef);

  const [rightTab, setRightTab] = useState('match'); // 'match' | 'plugins'
  const [selectedDeviceKey, setSelectedDeviceKey] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [liveHidList, setLiveHidList] = useState([]);
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [busyActionId, setBusyActionId] = useState(null);
  const [copiedFingerprint, setCopiedFingerprint] = useState(false);

  const catalogList = useMemo(
    () =>
      Array.isArray(registryExtensions) && registryExtensions.length > 0
        ? registryExtensions
        : OFFICIAL_EXTENSION_REGISTRY,
    [registryExtensions]
  );

  const installedMap = useMemo(() => {
    if (extensionInstalledState && typeof extensionInstalledState === 'object') {
      return extensionInstalledState;
    }
    return moduleRegistry.getAllStates();
  }, [extensionInstalledState]);

  // Scan all authorized WebHID devices + keyboardService list, merging multi-interface VID:PID entries
  const refreshLiveHidDevices = useCallback(async () => {
    setIsScanning(true);
    try {
      const mergedByVidPid = new Map();

      const upsertEntry = (raw) => {
        if (!raw) return;
        const vid = Number(raw.vendorId ?? raw.hidDevice?.vendorId ?? 0);
        const pid = Number(raw.productId ?? raw.hidDevice?.productId ?? 0);
        if (!vid && !pid) return;
        const mapKey = `${vid}:${pid}`;
        const existing = mergedByVidPid.get(mapKey);
        const realHid = typeof raw.open === 'function' ? raw : raw.hidDevice || null;
        if (existing) {
          if (realHid && !existing.hidInterfaces.includes(realHid)) {
            existing.hidInterfaces.push(realHid);
          }
          if (!existing.hidDevice && realHid) {
            existing.hidDevice = realHid;
          }
          if (
            (!existing.productName || existing.productName.startsWith('未录入')) &&
            (raw.productName || raw.displayName)
          ) {
            existing.productName = raw.productName || raw.displayName;
            existing.displayName = raw.displayName || raw.productName;
          }
        } else {
          mergedByVidPid.set(mapKey, {
            id: mapKey,
            vendorId: vid,
            productId: pid,
            productName: raw.productName || raw.displayName || '',
            displayName: raw.displayName || raw.productName || '',
            hidDevice: realHid,
            hidInterfaces: realHid ? [realHid] : [],
            collections: Array.isArray(raw.collections) ? raw.collections : [],
          });
        }
      };

      // 1. Live WebHID authorized devices (preserves full collections for multi-brand matching)
      if (typeof navigator !== 'undefined' && navigator.hid && typeof navigator.hid.getDevices === 'function') {
        try {
          const webHidDevices = await navigator.hid.getDevices();
          for (const d of webHidDevices || []) {
            upsertEntry(d);
          }
        } catch {
          // ignore WebHID read failure
        }
      }

      // 2. SparkLink / host authorized list
      try {
        const list = await keyboardService.listAuthorizedDevices(true);
        for (const d of list || []) {
          upsertEntry(d);
        }
      } catch {
        // ignore
      }

      // 3. Discovered devices prop fallback
      for (const d of discoveredDevices || []) {
        upsertEntry(d);
      }

      // 4. Active connected device fallback
      if (isConnected && activeDevice) {
        upsertEntry({
          vendorId: activeDevice.vendorId || deviceProfile?.vendorId,
          productId: activeDevice.productId || deviceProfile?.productId,
          productName: activeDevice.productName || deviceProfile?.name || '',
          hidDevice: activeDevice,
        });
      }

      const listResult = Array.from(mergedByVidPid.values());
      setLiveHidList(listResult);
      setSelectedDeviceKey((prev) => {
        if (prev && listResult.some((d) => d.id === prev)) return prev;
        return listResult[0]?.id || null;
      });
    } finally {
      setIsScanning(false);
    }
  }, [discoveredDevices, isConnected, activeDevice, deviceProfile]);

  useEffect(() => {
    if (isOpen) {
      refreshLiveHidDevices();
    }
  }, [isOpen, refreshLiveHidDevices, installedMap]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !showPickerModal) {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showPickerModal, onClose]);

  const enabledDeviceModules = useMemo(
    () => moduleRegistry.getEnabledDeviceModules(),
    // re-evaluate when installed state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [installedMap, isOpen]
  );

  const allRegisteredModules = useMemo(
    () => moduleRegistry.getAll(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [installedMap, isOpen]
  );

  // Classify every detected device automatically across all installed/store extensions
  const classifiedDevices = useMemo(() => {
    const items = liveHidList.map((raw) => ({
      raw,
      id: raw.id,
      ...resolveDetectedDeviceStatus(raw, {
        enabledDeviceModules,
        allRegisteredModules,
        installedStateMap: installedMap,
        registryCatalog: catalogList,
      }),
    }));
    // Sort: matched primary -> recommend/disabled -> matched companion -> unknown
    const order = {
      matched: 0,
      'disabled-extension': 1,
      'recommend-extension': 2,
      unknown: 3,
    };
    return items.sort((a, b) => {
      const aScore = a.status === 'matched' && a.role === 'companion' ? 2.5 : order[a.status] ?? 9;
      const bScore = b.status === 'matched' && b.role === 'companion' ? 2.5 : order[b.status] ?? 9;
      return aScore - bScore;
    });
  }, [liveHidList, enabledDeviceModules, allRegisteredModules, installedMap, catalogList]);

  const selectedDevice = useMemo(() => {
    if (classifiedDevices.length === 0) return null;
    return (
      classifiedDevices.find((d) => d.id === selectedDeviceKey) ||
      classifiedDevices[0]
    );
  }, [classifiedDevices, selectedDeviceKey]);

  // Installed extensions grouped overview for Tab 2
  const installedExtensionCards = useMemo(() => {
    const byId = new Map();
    for (const mod of allRegisteredModules) {
      if (!mod?.manifest?.id) continue;
      const id = mod.manifest.id;
      const state = installedMap[id];
      if (!state && !moduleRegistry.isInstalled(id)) continue;
      const catalogMeta = catalogList.find((c) => c.id === id);
      byId.set(id, {
        id,
        name: catalogMeta?.name || mod.manifest.name,
        version: state?.version || mod.manifest.version || catalogMeta?.version || '1.0.0',
        type: mod.manifest.type || catalogMeta?.type || 'device',
        category: mod.manifest.category || catalogMeta?.category || 'other',
        vendor: mod.manifest.vendor || catalogMeta?.vendor || '',
        description: catalogMeta?.description || mod.manifest.description || '',
        provides: mod.manifest.provides || catalogMeta?.provides || [],
        requires: mod.manifest.requires || catalogMeta?.requires || [],
        hidFilters: mod.manifest.hidFilters || catalogMeta?.hidFilters || [],
        companionFilters: mod.manifest.companionFilters || catalogMeta?.companionFilters || [],
        enabled: state ? state.enabled !== false : moduleRegistry.isEnabled(id),
        verified: catalogMeta ? Boolean(catalogMeta.verified) : state?.verified !== false,
      });
    }
    return Array.from(byId.values()).sort((a, b) => {
      if (a.type !== b.type) return a.type === 'device' ? -1 : 1;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [allRegisteredModules, installedMap, catalogList]);

  const handleRequestHidPermission = () => {
    if (typeof window !== 'undefined' && window.electronAPI && typeof window.electronAPI.onHidDevicesUpdated === 'function') {
      setShowPickerModal(true);
      keyboardService.requestPermission(true).catch(() => {});
      return;
    }
    setShowPickerModal(true);
  };

  const handleConnectMatchedDevice = async (item) => {
    if (!item?.resolvedDeviceSummary) return;
    setBusyActionId(item.id);
    try {
      let summaryToConnect = item.resolvedDeviceSummary;

      // 多品牌扩展若尚缺精确控制接口句柄，主动按扩展声明的 hidFilters 定向申请 WebHID 控制接口
      if (
        summaryToConnect.extensionId &&
        summaryToConnect.extensionId !== 'sparklink-keyboard' &&
        !summaryToConnect.hidDevice &&
        typeof navigator !== 'undefined' &&
        navigator.hid
      ) {
        const mod = moduleRegistry.get(summaryToConnect.extensionId);
        const modFilters = Array.isArray(mod?.manifest?.hidFilters) ? mod.manifest.hidFilters : [];
        const matchedFilter =
          modFilters.find(
            (f) => f && f.vendorId === summaryToConnect.vendorId && f.productId === summaryToConnect.productId
          ) ||
          modFilters.find((f) => f && f.vendorId === summaryToConnect.vendorId) ||
          null;

        const pickMatchingControl = (devs) =>
          (devs || []).find((d) => {
            if (!d || d.vendorId !== summaryToConnect.vendorId || d.productId !== summaryToConnect.productId) {
              return false;
            }
            if (typeof mod?.match === 'function') {
              try {
                const res = mod.match(d);
                return Boolean(res && res.matched && res.role !== 'companion');
              } catch {
                return false;
              }
            }
            return true;
          }) || null;

        let ctrlHandle = pickMatchingControl(await navigator.hid.getDevices().catch(() => []));
        if (!ctrlHandle && typeof navigator.hid.requestDevice === 'function') {
          try {
            await window.electronAPI?.syncExtensionHidFilters?.(moduleRegistry.getAggregatedHidFilters());
            await window.electronAPI?.setHidSelectIntent?.({
              vendor: mod?.manifest?.vendor || 'any',
              targetVid: summaryToConnect.vendorId,
              targetPid: summaryToConnect.productId,
              targetUsagePage: matchedFilter?.usagePage ?? null,
              targetUsage: matchedFilter?.usage ?? null,
            });
            const reqFilters = matchedFilter
              ? [
                  {
                    vendorId: summaryToConnect.vendorId,
                    productId: summaryToConnect.productId,
                    ...(matchedFilter.usagePage != null ? { usagePage: matchedFilter.usagePage } : {}),
                    ...(matchedFilter.usage != null ? { usage: matchedFilter.usage } : {}),
                  },
                ]
              : [{ vendorId: summaryToConnect.vendorId, productId: summaryToConnect.productId }];
            const granted = await navigator.hid.requestDevice({ filters: reqFilters });
            ctrlHandle = pickMatchingControl(granted) || pickMatchingControl(await navigator.hid.getDevices().catch(() => []));
          } catch {
            // fallback to existing authorized handles
          } finally {
            window.electronAPI?.clearHidSelectIntent?.().catch?.(() => {});
          }
        }
        if (ctrlHandle) {
          summaryToConnect = {
            ...summaryToConnect,
            hidDevice: ctrlHandle,
          };
        }
      }

      onClose?.();
      if (typeof onConnectSpecific === 'function') {
        await onConnectSpecific(summaryToConnect);
      } else {
        await onDeviceConnected?.(false);
      }
    } catch (err) {
      addToast({
        message: `连接设备失败: ${err?.message || '请检查 USB 或接收器状态'}`,
        type: 'error',
      });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleInstallOrEnableExt = async (item) => {
    const ext = item?.recommendedExtension;
    if (!ext?.id) return;
    setBusyActionId(ext.id);
    try {
      if (item.status === 'disabled-extension' && typeof onToggleExtension === 'function') {
        await onToggleExtension(ext.id, true);
        addToast({ message: `已启用扩展「${ext.name}」并重新匹配硬件`, type: 'success' });
      } else if (typeof onInstallExtension === 'function') {
        await onInstallExtension(ext);
        addToast({ message: `已安装扩展「${ext.name}」并自动匹配设备`, type: 'success' });
      }
      await refreshLiveHidDevices();
    } catch (err) {
      addToast({ message: `扩展操作失败: ${err?.message || '未知错误'}`, type: 'error' });
    } finally {
      setBusyActionId(null);
    }
  };

  const buildFingerprintPayload = (item) =>
    JSON.stringify(
      {
        schema: 'openflux-hid-fingerprint@1',
        capturedAt: new Date().toISOString(),
        productName: item.productName,
        vendorId: item.vendorIdHex,
        productId: item.productIdHex,
        collections: item.rawCollections || [],
      },
      null,
      2
    );

  const handleCopyFingerprint = async (item) => {
    if (!item) return;
    const text = buildFingerprintPayload(item);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFingerprint(true);
      addToast({ message: '已复制设备 HID 指纹 JSON，可直接用于 AI 或社区适配', type: 'success' });
      setTimeout(() => setCopiedFingerprint(false), 1800);
    } catch {
      addToast({ message: '剪贴板不可用，请点击「导出指纹文件」保存', type: 'warning' });
    }
  };

  const handleExportFingerprint = (item) => {
    if (!item) return;
    const text = buildFingerprintPayload(item);
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hid-fingerprint-${item.vendorIdHex.slice(2)}-${item.productIdHex.slice(2)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast({ message: '已导出 HID 指纹文件 (.json)', type: 'success' });
  };

  if (!shouldRender) return null;

  const matchedCount = classifiedDevices.filter((d) => d.status === 'matched').length;

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="添加与识别设备"
        data-testid="add-device-modal"
        className={`af-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 ${
          isClosing ? 'opacity-0 transition-opacity duration-150' : ''
        }`}
        style={{
          background: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.45))',
          backdropFilter: 'var(--comp-modal-backdrop-filter, blur(10px))',
          WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, blur(10px))',
        }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div
          ref={cardRef}
          data-glass="modal"
          className="af-modal-card af-lg-panel af-squircle w-[1040px] max-w-[94vw] h-[min(82vh,680px)] rounded-[var(--radius-modal,22px)] bg-[var(--surface-glass-modal,var(--surface-card))] border border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden text-[var(--text-primary)]"
        >
          {/* 顶部标题栏 */}
          <header className="shrink-0 flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-[var(--radius-control,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                <Radar className="w-4.5 h-4.5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[15.5px] font-semibold font-title text-[var(--text-primary)] truncate">
                    添加与自动识别设备
                  </h2>
                  <span className="text-[11px] px-2 py-0.5 rounded-[var(--radius-pill,9999px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] font-medium">
                    全插件自动匹配
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--text-secondary)] truncate mt-0.5">
                  即时扫描多品牌 USB / 2.4G 外设并由已装扩展自动接管，无需手动绑定型号
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭窗口"
              className="af-press w-8 h-8 rounded-full inline-flex items-center justify-center bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </header>

          {/* 主体双栏 */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* 左侧：系统已检测硬件列表 + 拉起 HID 授权 */}
            <aside className="w-[330px] shrink-0 border-r border-[var(--border-hairline)] p-4 flex flex-col gap-3 bg-[var(--surface-card)]/40">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Usb className="w-4 h-4 text-[var(--text-primary)] shrink-0" strokeWidth={1.75} />
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    系统已检测设备
                  </span>
                  <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.2 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                    {classifiedDevices.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={refreshLiveHidDevices}
                  disabled={isScanning}
                  className="af-press inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>刷新列表</span>
                </button>
              </div>

              <button
                type="button"
                data-testid="add-device-request-hid-btn"
                onClick={handleRequestHidPermission}
                className="af-press w-full py-2.5 px-3 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-[background-color,scale] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                <span>拉起系统 HID 授权选择设备</span>
              </button>

              {/* 设备扫描列表 */}
              <div
                data-testid="add-device-detected-list"
                className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2 -mx-1.5 -my-1 px-1.5 py-1"
              >
                {classifiedDevices.length === 0 ? (
                  <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4 gap-2 text-[var(--text-secondary)]">
                    <div className="w-10 h-10 rounded-[var(--radius-control,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)]">
                      <Usb className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      尚未检测到已授权设备
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      请插入外设数据线或接收器后，点击上方按钮完成一次性系统 HID 授权
                    </p>
                  </div>
                ) : (
                  classifiedDevices.map((item) => {
                    const isSelected = selectedDevice?.id === item.id;
                    const CatIcon = getCategoryIcon(item.category);
                    const statusBadge =
                      item.status === 'matched'
                        ? item.role === 'companion'
                          ? {
                              label: '伴随配件',
                              cls: 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)]',
                            }
                          : {
                              label: '已自动匹配',
                              cls: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
                            }
                        : item.status === 'disabled-extension'
                          ? {
                              label: '扩展未启用',
                              cls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
                            }
                          : item.status === 'recommend-extension'
                            ? {
                                label: '仓库可适配',
                                cls: 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/25',
                              }
                            : {
                                label: '暂未适配',
                                cls: 'bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]',
                              };

                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`detected-device-${item.vendorIdHex}-${item.productIdHex}`}
                        onClick={() => {
                          setSelectedDeviceKey(item.id);
                          setRightTab('match');
                        }}
                        className={`w-full text-left p-3 rounded-[var(--radius-subcard,14px)] border transition-colors cursor-pointer space-y-2 ${
                          isSelected
                            ? 'bg-[var(--surface-card)] border-[var(--accent-color)] shadow-sm'
                            : 'bg-[var(--surface-card)]/60 border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 hover:bg-[var(--surface-card)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-7 h-7 rounded-[8px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                              <CatIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                                {item.displayName}
                              </div>
                              <div className="text-[10.5px] font-mono tabular-nums text-[var(--text-muted)]">
                                {item.vendorIdHex} : {item.productIdHex}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-hairline)]/60">
                          <span className="truncate">
                            {item.status === 'matched'
                              ? item.extensionName
                              : item.recommendedExtension
                                ? `推荐：${item.recommendedExtension.name}`
                                : '点击右侧查看 HID 指纹'}
                          </span>
                          {isSelected && <ArrowRight className="w-3 h-3 text-[var(--accent-color)] shrink-0" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>已自动匹配 {matchedCount} / {classifiedDevices.length}</span>
                <span>按插件动态识别</span>
              </div>
            </aside>

            {/* 右侧：双视图工作区（智能匹配详情 | 已装插件能力总览） */}
            <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-transparent">
              {/* 顶部视图切换条 */}
              <div className="shrink-0 px-6 pt-4 pb-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 flex-wrap">
                <SegmentedPill
                  size="sm"
                  ariaLabel="设备识别与插件视图切换"
                  value={rightTab}
                  onChange={setRightTab}
                  options={[
                    { value: 'match', label: '智能匹配详情' },
                    {
                      value: 'plugins',
                      label: `已装插件能力总览 (${installedExtensionCards.length})`,
                    },
                  ]}
                />

                {typeof onOpenExtensions === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenExtensions('store');
                    }}
                    className="af-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                    <span>前往扩展仓库</span>
                  </button>
                )}
              </div>

              {/* 内容画布 */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6">
                {rightTab === 'match' ? (
                  !selectedDevice ? (
                    <div
                      data-testid="add-device-empty-guidance"
                      className="h-full min-h-[340px] flex flex-col items-center justify-center max-w-md mx-auto text-center gap-4"
                    >
                      <div className="w-12 h-12 rounded-[16px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)]">
                        <Radar className="w-6 h-6" strokeWidth={1.6} />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-[16px] font-semibold font-title text-[var(--text-primary)]">
                          插入设备即可自动识别
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          OpenFlux Hub 会自动将插入的键盘、鼠标或伴随底座路由到对应的品牌扩展包，全程无需手动挑选具体型号。
                        </p>
                      </div>
                      <div className="w-full grid grid-cols-3 gap-2.5 pt-2 text-left">
                        {[
                          { step: '01', title: '连接硬件', desc: '插入 USB 线缆或无线接收器' },
                          { step: '02', title: '系统授权', desc: '点击左侧按钮完成 HID 授权' },
                          { step: '03', title: '自动接入', desc: '匹配对应扩展直接进入驱动' },
                        ].map((s) => (
                          <div
                            key={s.step}
                            className="p-3 rounded-[var(--radius-subcard,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-1"
                          >
                            <div className="text-[10.5px] font-mono text-[var(--text-muted)]">
                              {s.step}
                            </div>
                            <div className="text-xs font-semibold text-[var(--text-primary)]">
                              {s.title}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] leading-snug">
                              {s.desc}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : selectedDevice.status === 'matched' ? (
                    /* 状态 1：已自动匹配到已启用扩展 */
                    <div
                      data-testid="add-device-match-card"
                      className="max-w-2xl space-y-4 af-page-crossfade"
                    >
                      <div className="p-5 rounded-[var(--radius-card,18px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] space-y-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className="w-12 h-12 rounded-[14px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                              {React.createElement(getCategoryIcon(selectedDevice.category), {
                                className: 'w-6 h-6',
                                strokeWidth: 1.65,
                              })}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-[17px] font-semibold font-title text-[var(--text-primary)] truncate">
                                  {selectedDevice.displayName}
                                </h3>
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>
                                    {selectedDevice.role === 'companion'
                                      ? '伴随配件已识别'
                                      : '已自动匹配驱动'}
                                  </span>
                                </span>
                              </div>
                              <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)] mt-1">
                                VID {selectedDevice.vendorIdHex} · PID {selectedDevice.productIdHex} · {getCategoryLabel(selectedDevice.category)}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div className="p-3 rounded-[var(--radius-subcard,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-1">
                            <div className="text-[11px] text-[var(--text-muted)]">命中驱动扩展</div>
                            <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                              <Puzzle className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                              <span className="truncate">{selectedDevice.extensionName}</span>
                              {selectedDevice.verified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              )}
                            </div>
                          </div>
                          <div className="p-3 rounded-[var(--radius-subcard,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-1">
                            <div className="text-[11px] text-[var(--text-muted)]">扩展版本与协议族</div>
                            <div className="font-mono font-semibold text-[var(--text-primary)] truncate">
                              v{selectedDevice.extensionVersion} · {selectedDevice.protocolFamily}
                            </div>
                          </div>
                        </div>

                        {selectedDevice.capabilities.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-medium text-[var(--text-muted)]">
                              自动挂载的跨品牌能力接口
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {selectedDevice.capabilities.map((cap) => (
                                <span
                                  key={cap}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                                >
                                  <Sparkles className="w-3 h-3 text-[var(--accent-color)]" />
                                  <span>{getCapabilityLabel(cap)}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedDevice.role === 'companion' ? (
                          <div className="p-3 rounded-[var(--radius-subcard,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] leading-relaxed">
                            该硬件为伴随配件，将自动挂入同品牌主设备的驱动工作台（例如在鼠标工作台内直接控制底座灯效），无需单独创建主页卡片。
                          </div>
                        ) : (
                          <div className="pt-1 flex items-center gap-2.5 flex-wrap">
                            <button
                              type="button"
                              data-testid="add-device-enter-driver-btn"
                              disabled={busyActionId === selectedDevice.id}
                              onClick={() => handleConnectMatchedDevice(selectedDevice)}
                              className="af-press px-5 py-2.5 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-[var(--accent-text)] text-xs font-semibold inline-flex items-center gap-2 transition-[background-color,scale] cursor-pointer"
                            >
                              <span>
                                {busyActionId === selectedDevice.id
                                  ? '正在连接设备...'
                                  : '直接连接并进入驱动'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : selectedDevice.status === 'recommend-extension' ||
                    selectedDevice.status === 'disabled-extension' ? (
                    /* 状态 2：命中未启用或商店中可安装的扩展 */
                    <div
                      data-testid="add-device-recommend-ext-card"
                      className="max-w-2xl space-y-4 af-page-crossfade"
                    >
                      <div className="p-5 rounded-[var(--radius-card,18px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25">
                              <Puzzle className="w-3 h-3" />
                              <span>
                                {selectedDevice.status === 'disabled-extension'
                                  ? '对应扩展已安装但未启用'
                                  : '发现兼容的官方驱动扩展'}
                              </span>
                            </span>
                            <h3 className="text-[17px] font-semibold font-title text-[var(--text-primary)] pt-1">
                              {selectedDevice.displayName}
                            </h3>
                            <p className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                              VID {selectedDevice.vendorIdHex} · PID {selectedDevice.productIdHex}
                            </p>
                          </div>
                        </div>

                        <div className="p-4 rounded-[var(--radius-subcard,14px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                {selectedDevice.recommendedExtension?.name}
                              </span>
                              {selectedDevice.recommendedExtension?.verified && (
                                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                              v{selectedDevice.recommendedExtension?.version || '1.0.0'}
                            </span>
                          </div>
                          {selectedDevice.recommendedExtension?.description && (
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                              {selectedDevice.recommendedExtension.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                          <button
                            type="button"
                            data-testid="add-device-install-ext-btn"
                            disabled={busyActionId === selectedDevice.recommendedExtension?.id}
                            onClick={() => handleInstallOrEnableExt(selectedDevice)}
                            className="af-press px-5 py-2.5 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-[var(--accent-text)] text-xs font-semibold inline-flex items-center gap-2 transition-[background-color,scale] cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>
                              {selectedDevice.status === 'disabled-extension'
                                ? '一键启用扩展并自动匹配'
                                : '一键安装扩展并接入'}
                            </span>
                          </button>

                          {typeof onOpenExtensions === 'function' && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose?.();
                                onOpenExtensions('store');
                              }}
                              className="af-press px-4 py-2.5 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
                            >
                              在扩展仓库查看详情
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* 状态 3：完全未知的新硬件 -> HID 指纹诊断与社区/AI 适配导出 */
                    <div
                      data-testid="add-device-unknown-card"
                      className="max-w-2xl space-y-4 af-page-crossfade"
                    >
                      <div className="p-5 rounded-[var(--radius-card,18px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] space-y-4">
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)]">
                            <ShieldAlert className="w-3 h-3" />
                            <span>暂未命中已装或仓库驱动扩展</span>
                          </span>
                          <h3 className="text-[17px] font-semibold font-title text-[var(--text-primary)] pt-1">
                            {selectedDevice.displayName}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            OpenFlux Hub 仅允许受支持的协议扩展接入，避免跨品牌发错 HID 指令。你可以导出下方硬件指纹，提交给社区仓库或使用 AI 适配套件快速生成专属扩展包。
                          </p>
                        </div>

                        <div className="p-3.5 rounded-[var(--radius-subcard,12px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] font-mono text-[11.5px] space-y-1.5 tabular-nums">
                          <div className="flex items-center justify-between">
                            <span className="text-[var(--text-muted)]">产品名称</span>
                            <span className="text-[var(--text-primary)] font-semibold">
                              {selectedDevice.productName}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[var(--text-muted)]">VID / PID</span>
                            <span className="text-[var(--text-primary)] font-semibold">
                              {selectedDevice.vendorIdHex} : {selectedDevice.productIdHex}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[var(--text-muted)]">HID Collections</span>
                            <span className="text-[var(--text-secondary)]">
                              {selectedDevice.rawCollections?.length || 0} 组描述集合
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                          <button
                            type="button"
                            data-testid="add-device-copy-fp-btn"
                            onClick={() => handleCopyFingerprint(selectedDevice)}
                            className="af-press px-4 py-2 rounded-[var(--radius-control,10px)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold inline-flex items-center gap-1.5 transition-[background-color,scale] cursor-pointer"
                          >
                            {copiedFingerprint ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedFingerprint ? '已复制指纹 JSON' : '复制 HID 指纹 JSON'}</span>
                          </button>

                          <button
                            type="button"
                            data-testid="add-device-export-fp-btn"
                            onClick={() => handleExportFingerprint(selectedDevice)}
                            className="af-press px-4 py-2 rounded-[var(--radius-control,10px)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>导出指纹文件 (.json)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                ) : (
                  /* 视图 2：已装插件能力总览（按扩展包分组展示，绝不平铺 624 条型号） */
                  <div data-testid="add-device-plugins-overview" className="space-y-4 af-page-crossfade">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          当前生效的扩展驱动与能力插件
                        </h3>
                        <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                          新设备接入时由以下已启用扩展自动匹配协议，支持随时在扩展管理按需增删
                        </p>
                      </div>
                    </div>

                    {installedExtensionCards.length === 0 ? (
                      <div className="p-8 rounded-[var(--radius-card,16px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-center space-y-2">
                        <Layers className="w-6 h-6 mx-auto text-[var(--text-muted)]" />
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          当前处于 0 驱动纯空壳模式
                        </div>
                        <p className="text-[11.5px] text-[var(--text-secondary)]">
                          前往扩展仓库安装对应品牌的键盘、鼠标或功能插件，即可自动识别接入设备
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {installedExtensionCards.map((ext) => {
                          const ExtIcon =
                            ext.type === 'device' ? getCategoryIcon(ext.category) : Puzzle;
                          const isSparklink = ext.id === 'sparklink-keyboard';
                          return (
                            <article
                              key={ext.id}
                              data-testid={`plugin-overview-card-${ext.id}`}
                              className={`p-4 rounded-[var(--radius-card,16px)] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-3 ${
                                ext.enabled ? 'opacity-100' : 'opacity-65'
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="w-9 h-9 rounded-[10px] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                                      <ExtIcon className="w-4 h-4" strokeWidth={1.75} />
                                    </span>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5">
                                        <h4 className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                                          {ext.name}
                                        </h4>
                                        {ext.verified && (
                                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                        )}
                                      </div>
                                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                                        v{ext.version} · {getCategoryLabel(ext.category)}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                                      ext.enabled
                                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                                        : 'bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                                    }`}
                                  >
                                    {ext.enabled ? '已启用' : '已禁用'}
                                  </span>
                                </div>

                                {ext.description && (
                                  <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                                    {ext.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--border-hairline)]/60">
                                {isSparklink && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-mono rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] tabular-nums">
                                    <Database className="w-2.5 h-2.5" />
                                    <span>适配库 {customDeviceRegistry.getTotalCount()} 款</span>
                                  </span>
                                )}
                                {(ext.provides || []).map((cap) => (
                                  <span
                                    key={cap}
                                    className="px-2 py-0.5 text-[10.5px] font-medium rounded-full bg-[var(--accent-soft)] text-[var(--accent-color)]"
                                  >
                                    {getCapabilityLabel(cap)}
                                  </span>
                                ))}
                                {(ext.requires || []).map((cap) => (
                                  <span
                                    key={cap}
                                    className="px-2 py-0.5 text-[10.5px] font-medium rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                                  >
                                    依赖: {getCapabilityLabel(cap)}
                                  </span>
                                ))}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </main>
          </div>
        </div>
      </div>

      {/* 系统 HID 授权选择器弹窗 */}
      <HidDevicePickerModal
        isOpen={showPickerModal}
        onClose={() => {
          setShowPickerModal(false);
          refreshLiveHidDevices();
          onDeviceConnected?.(false);
        }}
        onDeviceSelected={async () => {
          setShowPickerModal(false);
          await refreshLiveHidDevices();
          await onDeviceConnected?.(false);
        }}
      />
    </>
  );
}
