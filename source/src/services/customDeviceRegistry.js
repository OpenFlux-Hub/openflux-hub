/**
 * 星闪客制化外设动态适配注册中心 (全量统一数据库版)
 * 职责：
 * 1. 管理驱动的整个键盘硬件数据库（包含官方预设 + 探针导入的客制化 PCB + 云端/离线更新包）；
 * 2. 支持双层持久化：浏览器 localStorage + 桌面端 userData/device_db.json；
 * 3. 供驱动核心键盘服务优先查询与放行匹配；
 * 4. 导出时输出驱动里的【整个数据库】，并支持一键导出【绿色更新补丁包】。
 */

import { translateProbeJsonToProfile } from './adapterTranslator.js';
import { getSparklinkDeviceMeta, SPARKLINK_DEVICE_LIST, isMouseDevice, isMouseProfile } from '../constants/sparklinkDevices.js';
import { deduplicateIncomingBatch, extractProfileTimestamp } from '../utils/deviceImportDedup.js';
import JSZip from 'jszip';

const STORAGE_KEY = 'SPARKLINK_DYNAMIC_DEVICE_DB_V3';

// 驱动官方内置全量键盘产品库（包含各型号详细拓扑、灯珠、轴体与校准参数）
import { CANONICAL_PROBE_PRESETS } from '../constants/canonicalProbePresets.js';

// 驱动官方内置全量键盘产品库（统一严格遵循星闪探针硬件规范 Probe Hardware Schema v1.4.1）
export const BUILTIN_OFFICIAL_PRESETS = CANONICAL_PROBE_PRESETS.map((probeObj) => {
  const { runtimeProfile } = translateProbeJsonToProfile(probeObj);
  runtimeProfile.isOfficial = true;
  return runtimeProfile;
});

class CustomDeviceRegistry {
  constructor() {
    this.profiles = new Map(); // key: 'VID:PID'
    this.deviceEntries = [];   // [{ vendorId, productId, usagePage: 65456, usage: 1 }]
    this.currentLibVersion = '2026.10.26.2';
    // 数据最近一次被用户/导入修改的时间戳，用于丢弃「启动文件读取迟到」造成的旧数据覆盖
    this._mutatedAt = 0;

    // 清理旧版本可能残留假品牌名的旧缓存
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('SPARKLINK_DYNAMIC_DEVICE_DB_V2');
        window.localStorage.removeItem('SPARKLINK_DYNAMIC_DEVICE_DB');
      } catch (e) {}
    }

    // 1. 初始化官方基底设备
    this.loadBuiltinPresets();
    // 2. 载入本地缓存与桌面端数据库文件
    this.loadFromStorage();
  }

  loadBuiltinPresets() {
    // A. 载入高保真官方真机探针档案
    BUILTIN_OFFICIAL_PRESETS.forEach((p) => {
      const key = `${p.vendorId}:${p.productId}`;
      this.profiles.set(key, { ...p });
      this.deviceEntries.push({
        vendorId: p.vendorId,
        productId: p.productId,
        usagePage: 65456,
        usage: 1,
      });
    });

    // B. 载入官方全量 647 款认证外设目录（当前聚焦键盘驱动，暂时过滤电竞鼠标，防止干扰数据库）
    if (Array.isArray(SPARKLINK_DEVICE_LIST)) {
      SPARKLINK_DEVICE_LIST.forEach((item) => {
        if (
          isMouseDevice(item.vendorId, item.productId) ||
          item.driver === 'mouse' ||
          item.type === 'master_mcu' ||
          item.type === 'receiver_mcu' ||
          item.targetId !== null
        ) {
          return;
        }
        const key = `${item.vendorId}:${item.productId}`;
        if (!this.profiles.has(key)) {
          const profile = this.getProfile(item.vendorId, item.productId);
          if (profile && !isMouseProfile(profile)) {
            this.profiles.set(key, profile);
            if (!this.deviceEntries.some((d) => d.vendorId === item.vendorId && d.productId === item.productId)) {
              this.deviceEntries.push({
                vendorId: item.vendorId,
                productId: item.productId,
                usagePage: item.usagePage || 65456,
                usage: item.usage || 1,
              });
            }
          }
        }
      });
    }
  }

  // 从本地持久化存储加载 (支持 localStorage + 桌面端物理文件双重同步)
  loadFromStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            parsed.forEach((item) => {
              let prof = item;
              if (item.meta || item.hardwareFingerprint || item.matrixLayout) {
                try {
                  prof = translateProbeJsonToProfile(item).runtimeProfile;
                } catch (e) {}
              }
              const vid = prof.vendorId || prof.hardwareFingerprint?.vendorIdDec || prof.deviceProfile?.vendorId;
              const pid = prof.productId || prof.hardwareFingerprint?.productIdDec || prof.deviceProfile?.productId;
              // 过滤电竞鼠标，当前只做键盘驱动
              if (isMouseProfile(prof) || isMouseDevice(vid, pid)) return;
              if (vid && pid) {
                const key = `${vid}:${pid}`;
                if (!this.isSpecificProfile(prof)) {
                  prof.brand = '客制化方案';
                  prof.brandName = '客制化方案';
                  prof.name = '客制化方案键盘';
                  prof.shortName = '客制化方案键盘';
                  prof.model = '客制化方案键盘';
                  prof.isCatalogDevice = true;
                }
                this.profiles.set(key, prof);
                if (!this.deviceEntries.some((d) => d.vendorId === vid && d.productId === pid)) {
                  this.deviceEntries.push({
                    vendorId: vid,
                    productId: pid,
                    usagePage: 65456,
                    usage: 1,
                  });
                }
              }
            });
          }
        }
      }

      // 如果是在 Electron 环境，检测物理文件 (如被绿色补丁覆写的文件)
      // * 时序约束：该读取是异步的，若期间用户已导入/编辑/删除过数据，必须丢弃这次迟到的文件读取，
      //   否则旧文件会把刚做的新操作覆盖回去；读取成功后再 notifyUpdate 让界面刷新。
      if (typeof window !== 'undefined' && window.electronAPI?.loadDeviceDatabase) {
        const requestStartedAt = Date.now();
        window.electronAPI.loadDeviceDatabase().then((res) => {
          if (!res?.found || !res.data) return;
          if (this._mutatedAt > requestStartedAt) {
            console.warn('[CustomDeviceRegistry] 启动文件读取迟到，且期间已有数据变更，已跳过以免覆盖');
            return;
          }
          this.importFullDatabase(res.data, false);
          this.notifyUpdate(null);
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('[CustomDeviceRegistry] 从本地加载扩展设备库失败:', e);
    }
  }

  // 持久化到本地与文件系统
  saveToStorage() {
    this._mutatedAt = Date.now();
    try {
      const list = Array.from(this.profiles.values());
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      }

      // 桌面端同步保存物理文件，供绿色补丁和无网离线启动读取
      if (typeof window !== 'undefined' && window.electronAPI?.saveDeviceDatabase) {
        const fullDb = this.exportConsolidatedDatabase(this.currentLibVersion);
        window.electronAPI.saveDeviceDatabase(fullDb);
      }
    } catch (e) {
      console.error('[CustomDeviceRegistry] 持久化扩展设备库失败:', e);
    }
  }

  // 辅助判定：是否为具备具体真实型号的专属适配档案（对比星闪悦动方案键盘等未适配占位）
  isSpecificProfile(p) {
    if (!p) return false;
    if (p.isCatalogDevice) return false;
    const name = (p.name || p.deviceProfile?.name || p.hardwareFingerprint?.productName || '').trim();
    const model = (p.model || p.deviceProfile?.model || p.shortName || '').trim();
    
    // 如果名字或型号等于客制化方案键盘、星闪悦动方案键盘，或包含通用占位词，视为非专属设备
    if (!name || name === '客制化方案键盘' || name === '星闪悦动方案键盘' || name.includes('极速星闪键盘') || name === '星闪键盘' || name.includes('未命名')) {
      return false;
    }
    if (name === '客制化方案键盘' || name === '星闪方案键盘' || name === '星闪 V3 方案键盘' || name === '星闪客制化磁轴键盘') {
      return false;
    }
    if (!model || model === '键盘' || model === '客制化方案键盘' || model === '星闪键盘' || model === '星闪方案键盘' || model === '星闪 V3 方案键盘') {
      return false;
    }

    return true;
  }

  // 1. 导入单个探针适配 JSON (合并进整个数据库)
  importProbeFile(probeData, triggerSave = true, options = {}) {
    const { runtimeProfile, runtimeDeviceEntry } = translateProbeJsonToProfile(probeData);
    if (isMouseProfile(runtimeProfile) || isMouseDevice(runtimeProfile.vendorId, runtimeProfile.productId)) {
      console.warn('[CustomDeviceRegistry] 忽略鼠标设备档案导入:', runtimeProfile.name);
      return runtimeProfile;
    }
    const key = `${runtimeProfile.vendorId}:${runtimeProfile.productId}`;

    runtimeProfile.isOfficial = false;
    const resolvedTs = extractProfileTimestamp(probeData, options?.fileLastModified || Date.now());
    runtimeProfile.importedAt = new Date(resolvedTs || Date.now()).toISOString();
    runtimeProfile.updatedAt = runtimeProfile.importedAt;

    // 重新写入（无论之前是占位符还是旧数据，都以用户主动导入的专属探针为最高准则）
    this.profiles.set(key, runtimeProfile);
    if (!this.deviceEntries.some((d) => d.vendorId === runtimeDeviceEntry.vendorId && d.productId === runtimeDeviceEntry.productId)) {
      this.deviceEntries.push(runtimeDeviceEntry);
    }

    if (triggerSave) {
      this.saveToStorage();
    }

    // 自动把适配文件里的轴体并入全局轴体总库（任何导入入口都生效，不只是后台批量导入）
    try {
      const skuList = runtimeProfile?.axisAndCalibration?.boardAxisSkuList;
      if (Array.isArray(skuList) && skuList.length > 0) {
        import('./axisService.js').then(({ axisService }) => {
          let merged = 0;
          skuList.forEach((e) => {
            const name = e.name || e.axis_name;
            const axisId = Number(e.axisId ?? e.axis_id ?? 0);
            if (!name || !axisId) return;
            axisService.upsertAxisFromEditor({
              axisId,
              axisV2Id: e.axisV2Id,
              name,
              brand: e.brand || e.category,
              axisRangeMax: e.axisRangeMax,
              axisCoefficient: e.axisCoefficient,
              color: e.color,
            });
            merged += 1;
          });
          if (merged > 0) {
            console.log(`[CustomDeviceRegistry] 已自动将 ${merged} 款轴体并入全局轴体总库`);
          }
        }).catch(() => {});
      }
    } catch (e) {}

    this.notifyUpdate(runtimeProfile);
    return runtimeProfile;
  }

  // 2. 导入全量设备更新库 (从云端热更新拉取 或 从离线包导入) -> 整体覆写与合并 (自动兼容单机探针文件与批内最新去重)
  importFullDatabase(databaseObj, triggerSave = true, options = {}) {
    if (!databaseObj || typeof databaseObj !== 'object') {
      throw new Error('无效的设备数据库文件格式');
    }

    // 智能识别：如果是单机探针硬件采集包，自动转调 importProbeFile 无缝合并
    if (databaseObj.meta?.isSparklinkDevice || databaseObj.hardwareFingerprint || databaseObj.matrixLayout) {
      const singleProfile = this.importProbeFile(databaseObj, triggerSave, options);
      return {
        count: this.profiles.size,
        importedCount: 1,
        isSingleProbe: true,
        device: singleProfile,
        libVersion: this.currentLibVersion,
      };
    }

    if (databaseObj.libDownloadUrl && !Array.isArray(databaseObj.profiles)) {
      throw new Error('所导入的文件是版本更新清单 (manifest.json)，不是设备数据库本体文件 (.spkdb)！');
    }

    if (!Array.isArray(databaseObj.profiles)) {
      throw new Error('未识别的文件格式：既不是星闪探针硬件采集包，也不是全量设备数据库！');
    }

    // 导入前先对传入的 profiles 做 VID:PID 批内去重（默认保留时间戳最新/信息更完整的条目）
    const { uniqueItems: dedupedEntries, droppedDuplicates } = deduplicateIncomingBatch(
      databaseObj.profiles.map((p) => ({ payload: p }))
    );
    const dedupedProfiles = dedupedEntries.map((item) => item.payload);
    const skipKeys = options?.skipKeys instanceof Set ? options.skipKeys : new Set();

    // 保留用户显式选择「保留已有」的设备档案以及手工编辑过的档案
    const preservedExisting = new Map();
    const locallyEdited = new Map();
    this.profiles.forEach((p, key) => {
      if (!p) return;
      if (skipKeys.has(key)) preservedExisting.set(key, p);
      if (p.localEditsAt) locallyEdited.set(key, p);
    });

    this.profiles.clear();
    BUILTIN_OFFICIAL_PRESETS.forEach((preset) => {
      this.profiles.set(`${preset.vendorId}:${preset.productId}`, { ...preset });
    });

    let count = 0;
    dedupedProfiles.forEach((prof) => {
      let runtimeProfile = prof;
      let vendorId = prof.vendorId || prof.hardwareFingerprint?.vendorIdDec || prof.deviceProfile?.vendorId;
      let productId = prof.productId || prof.hardwareFingerprint?.productIdDec || prof.deviceProfile?.productId;

      if (prof.meta || prof.hardwareFingerprint || prof.matrixLayout) {
        try {
          const res = translateProbeJsonToProfile(prof);
          runtimeProfile = res.runtimeProfile;
          vendorId = runtimeProfile.vendorId;
          productId = runtimeProfile.productId;
        } catch (e) {
          console.warn('[CustomDeviceRegistry] 转换探针配置条目失败:', e);
        }
      }

      if (vendorId && productId) {
        if (isMouseProfile(runtimeProfile) || isMouseDevice(vendorId, productId)) {
          return;
        }
        const key = `${vendorId}:${productId}`;
        const existing = this.profiles.get(key);
        // 具名优先准则：如果库中现有的是具体客制化/专属档案，传入的是通用占位符，坚决不被占位符反向冲刷
        if (existing && this.isSpecificProfile(existing) && !this.isSpecificProfile(runtimeProfile)) {
          // 保留具体档案
        } else {
          if (!this.isSpecificProfile(runtimeProfile)) {
            runtimeProfile.name = '星闪悦动方案键盘';
            runtimeProfile.shortName = '星闪悦动方案键盘';
            runtimeProfile.model = runtimeProfile.protocol === 'v3' ? '星闪 V3 方案键盘' : '星闪方案键盘';
            runtimeProfile.isCatalogDevice = true;
          }
          this.profiles.set(key, runtimeProfile);
        }
        if (!this.deviceEntries.some((d) => d.vendorId === vendorId && d.productId === productId)) {
          this.deviceEntries.push({
            vendorId,
            productId,
            usagePage: 65456,
            usage: 1,
          });
        }
        count++;
      }
    });

    if (databaseObj.libVersion) {
      this.currentLibVersion = databaseObj.libVersion;
    }

    // 回填用户显式选择「保留已有」的设备档案
    preservedExisting.forEach((p, key) => {
      this.profiles.set(key, p);
    });

    // 回填本地手工编辑过的档案（优先级最高，绝不被云端库覆盖）
    // * 但只回填「新库里仍然存在」的设备：若官方已下架/删除该型号，
    //   必须让它随之消失，否则删除操作会被本地档案复活。
    let droppedDeleted = 0;
    locallyEdited.forEach((p, key) => {
      if (this.profiles.has(key)) {
        this.profiles.set(key, p);
      } else {
        droppedDeleted += 1;
      }
    });

    if (triggerSave) {
      this.saveToStorage();
    }
    this.notifyUpdate(null);
    return {
      count: this.profiles.size,
      importedCount: count,
      dedupedInternalCount: droppedDuplicates.length,
      preservedEdits: locallyEdited.size - droppedDeleted,
      droppedDeletedEdits: droppedDeleted,
      libVersion: this.currentLibVersion,
    };
  }

  // 保存单个自定义设备档案并持久化通知
  // 解析档案的真实 VID/PID：顶层可能没有（探针档案放在 hardwareFingerprint / deviceProfile 里）
  resolveVidPid(profile) {
    if (!profile) return { vendorId: 0, productId: 0 };
    const hf = profile.hardwareFingerprint || {};
    const dp = profile.deviceProfile || {};
    const vendorId = Number(profile.vendorId ?? hf.vendorIdDec ?? hf.vendorId ?? dp.vendorId ?? 0) || 0;
    const productId = Number(profile.productId ?? hf.productIdDec ?? hf.productId ?? dp.productId ?? 0) || 0;
    return { vendorId, productId };
  }

  saveCustomProfile(profile) {
    if (!profile) return false;
    // * 不能只看顶层字段：探针规范档案 (meta / hardwareFingerprint / deviceProfile) 的 VID/PID
    //   往往只写在 hardwareFingerprint 里，旧门禁会直接 return false，导致后台「保存」静默失败、
    //   导出集合包时拿到的仍是旧配置。
    const { vendorId, productId } = this.resolveVidPid(profile);
    if (!vendorId || !productId) return false;

    // 回填顶层字段，后续导出/命名/查表都依赖它
    const normalized = { ...profile, vendorId, productId };
    const key = `${vendorId}:${productId}`;
    this.profiles.set(key, normalized);
    this.saveToStorage();
    this.notifyUpdate(normalized);
    return true;
  }

  // 查询设备是否在库中 (支持动态合成官方 637 款认证硬件档案)
  getProfile(vendorId, productId) {
    if (!vendorId || !productId) return null;
    if (isMouseDevice(vendorId, productId)) return null;
    const key = `${vendorId}:${productId}`;
    const direct = this.profiles.get(key);
    if (direct) {
      if (isMouseProfile(direct)) return null;
      return direct;
    }

    // 智能动态查询官方全量目录 (屏蔽鼠标设备，仅开放键盘驱动)
    const meta = getSparklinkDeviceMeta(vendorId, productId);
    if (meta) {
      const isMouse = meta.driver === 'mouse' || meta.targetId !== null || meta.type === 'master_mcu' || meta.type === 'receiver_mcu' || (meta.brand && meta.brand.includes('Mouse'));
      if (isMouse) return null;
      const isV3 = meta.protocol === 'v3' || meta.driver === 'keyboardv3';
      return {
        id: `catalog_${meta.vendorIdHex}_${meta.productIdHex}`.toLowerCase(),
        vendorId,
        productId,
        vendorIdHex: meta.vendorIdHex,
        productIdHex: meta.productIdHex,
        brand: '客制化方案',
        brandName: '客制化方案',
        model: '客制化方案键盘',
        name: '客制化方案键盘',
        shortName: '客制化方案键盘',
        type: 'keyboard',
        protocol: meta.protocol || (isV3 ? 'v3' : 'v2'),
        driver: meta.driver || (isV3 ? 'keyboardv3' : 'keyboard'),
        chip: meta.chip,
        targetId: meta.targetId,
        isOfficial: true,
        isCatalogDevice: true,
        maxPollingRate: 8000,
        supportedPollingRates: [1000, 2000, 4000, 8000],
        defaultPollingRate: 8000,
        minActuationPoint: 0.001,
        features: {
          magneticAxis: true,
          rtSupport: true,
          socdSupport: true,
          furyMode: true,
          rgbLighting: true,
          hallCalibration: true,
          continuousRt: false,
        },
      };
    }

    return null;
  }

  // 获取驱动全量设备列表 (包含官方内置 + 扩展客制化，智能排序：最新导入与专属客制化置顶，严格过滤鼠标设备)
  getAllProfiles() {
    const list = Array.from(this.profiles.values())
      .filter((p) => !isMouseProfile(p) && !isMouseDevice(p.vendorId, p.productId))
      .map((p) => {
        if (!this.isSpecificProfile(p)) {
          return {
            ...p,
            brand: '客制化方案',
            brandName: '客制化方案',
            name: '客制化方案键盘',
            shortName: '客制化方案键盘',
            model: '客制化方案键盘',
          };
        }
        return p;
      });
    return list.sort((a, b) => {
      // 1. 最新导入时间降序
      if (a.importedAt && b.importedAt) {
        return new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime();
      }
      if (a.importedAt) return -1;
      if (b.importedAt) return 1;

      // 2. 专属具体型号优先于通用占位符
      const aSpecific = this.isSpecificProfile(a);
      const bSpecific = this.isSpecificProfile(b);
      if (aSpecific && !bSpecific) return -1;
      if (!aSpecific && bSpecific) return 1;

      return 0;
    });
  }

  // 仅获取自定义/探针导入的键盘设备
  getCustomProfiles() {
    return Array.from(this.profiles.values()).filter(
      (p) => !p.isOfficial && !isMouseProfile(p) && !isMouseDevice(p.vendorId, p.productId)
    );
  }

  // 仅获取官方内置键盘设备
  getOfficialProfiles() {
    return Array.from(this.profiles.values()).filter(
      (p) => p.isOfficial && !isMouseProfile(p) && !isMouseDevice(p.vendorId, p.productId)
    );
  }

  // 获取键盘总数 (排除鼠标)
  getTotalCount() {
    return this.getAllProfiles().length;
  }

  // 获取扩展设备放行列表
  getAllDeviceEntries() {
    return [...this.deviceEntries];
  }

  // 移除指定设备
  removeProfile(vendorId, productId) {
    const key = `${vendorId}:${productId}`;
    this.profiles.delete(key);
    this.deviceEntries = this.deviceEntries.filter((d) => !(d.vendorId === vendorId && d.productId === productId));
    this.saveToStorage();
    this.notifyUpdate(null);
  }

  // 重置回官方出厂数据库
  resetToOfficial() {
    this.profiles.clear();
    this.deviceEntries = [];
    this.loadBuiltinPresets();
    this.saveToStorage();
    this.notifyUpdate(null);
  }

  // 3. 核心：导出驱动里的【整个全量数据库】(包含内置+所有客制化，统一为 100% 探针硬件标准规范)
  exportConsolidatedDatabase(customLibVersion = null) {
    const now = new Date();
    const dateTag = now.toISOString().slice(0, 10).replace(/-/g, '.');
    const libVersion = customLibVersion || this.currentLibVersion || `${dateTag}.1`;

    const exportedProfiles = Array.from(this.profiles.values())
      // 与界面可见口径对齐：鼠标设备由 UI 过滤，导出时也一并剔除，
      // 否则会出现「文件里 624 款、界面只数到 623」的对不上的情况
      .filter((p) => !isMouseProfile(p) && !isMouseDevice(p.vendorId, p.productId))
      .map((p) => {
      if (p.meta && p.hardwareFingerprint && p.matrixLayout) {
        // * 先展开原始档案，避免只挑白名单字段导致 supportedSwitches / localEditsAt / defaultAxis 丢失
        return {
          ...p,
          meta: p.meta,
          hardwareFingerprint: p.hardwareFingerprint,
          deviceProfile: p.deviceProfile || {
            id: p.id,
            brand: p.brand,
            brandName: p.brand,
            model: p.model,
            name: p.name,
            layout: p.layout,
            layoutName: p.layoutName,
            totalKeyCount: p.totalKeyCount,
            vendorId: p.vendorId,
            productId: p.productId,
            vendorIdHex: p.vendorIdHex,
            productIdHex: p.productIdHex,
            maxPollingRate: p.maxPollingRate,
            features: p.features,
          },
          matrixLayout: p.matrixLayout,
          lightingTopology: p.lightingTopology,
          performanceSpec: p.performanceSpec,
          axisAndCalibration: p.axisAndCalibration,
        };
      }

      // 对于目录设备或基础档案，统一打包为 100% 探针硬件规范格式
      const vHex = (p.vendorIdHex || ('0x' + (p.vendorId || 0x1ca6).toString(16))).toUpperCase();
      const pHex = (p.productIdHex || ('0x' + (p.productId || 0x1c24).toString(16))).toUpperCase();
      const isMouse = p.type === 'mouse' || p.driver === 'mouse';
      const isV3 = p.protocol === 'v3' || p.driver === 'keyboardv3';

      return {
        // * 目录设备也先原样透传已有字段，缺什么才补什么（旧实现整体重造，会丢掉矩阵与专属轴体清单）
        ...p,
        meta: {
          isSparklinkDevice: true,
          specVersion: '1.4.1',
          protocolVersion: p.protocol || (isV3 ? 'v3' : 'v2'),
          extractedAt: now.toISOString(),
          probeCoreVersion: 'v1.4.2',
        },
        hardwareFingerprint: {
          vendorIdHex: vHex,
          productIdHex: pHex,
          vendorIdDec: p.vendorId,
          productIdDec: p.productId,
          brandName: p.brand || p.brandName || '星闪外设',
          productModel: p.model || (isMouse ? '星闪电竞鼠标' : '星闪键盘'),
          manufacturerString: p.brand || '星闪方案厂',
          targetId: p.targetId || null,
          chipModel: p.chip || 'NearLink Wireless',
        },
        deviceProfile: {
          id: p.id || `dev_${vHex}_${pHex}`.toLowerCase(),
          brand: p.brand || '星闪外设',
          brandName: p.brand || '星闪外设',
          model: p.model || (isMouse ? '星闪电竞鼠标' : '星闪键盘'),
          name: p.name || `${p.brand || '星闪'} 认证设备`,
          type: isMouse ? 'mouse' : 'keyboard',
          layout: isMouse ? '标准电竞' : '标准配列',
          layoutName: isMouse ? '电竞鼠标' : '标准配列',
          totalKeyCount: isMouse ? 6 : (p.totalKeyCount || 64),
          vendorId: p.vendorId,
          productId: p.productId,
          vendorIdHex: vHex,
          productIdHex: pHex,
          maxPollingRate: p.maxPollingRate || 8000,
          features: p.features || {},
          supportedSwitches: p.supportedSwitches || (p.axisAndCalibration && p.axisAndCalibration.supportedSwitches) || [],
          isolateSwitches: p.isolateSwitches ?? ((p.supportedSwitches || []).length > 0),
        },
        matrixLayout: p.matrixLayout || {
          layoutName: isMouse ? '电竞鼠标' : '标准配列',
          totalKeys: isMouse ? 6 : (p.totalKeyCount || 64),
          physicalKeys: [],
        },
        lightingTopology: p.lightingTopology || {
          totalLeds: isMouse ? 1 : 64,
          spaceLamps: { count: 1 },
          isDoubleLighting: false,
        },
        performanceSpec: p.performanceSpec || {
          maxPollingRate: p.maxPollingRate || 8000,
          magneticAxis: !isMouse,
          rtSupport: !isMouse,
        },
        axisAndCalibration: p.axisAndCalibration || {
          minTravelMm: 0.1,
          maxTravelMm: 4.0,
        },
      };
    });

    return {
      libVersion,
      exportedAt: now.toISOString(),
      generator: 'SparkLink PlayJoy Community Keyboard Database Registry (高保真全量硬件库)',
      description: '统一采用星闪探针硬件规范 (Probe Hardware Schema v1.4.1)，包含各品牌物理矩阵 physicalKeys、灯珠拓扑、5灯空格、上下双灯、高精校准与性能规格',
      totalDevices: exportedProfiles.length,
      totalProfiles: this.profiles.size,
      profiles: exportedProfiles,
    };
  }

  // 4. 导出绿色一键升级补丁包 (.bat / 自动检测覆写)
  async exportGreenPatch(customLibVersion = null) {
    const fullDb = this.exportConsolidatedDatabase(customLibVersion);
    if (typeof window !== 'undefined' && window.electronAPI?.exportGreenPatch) {
      return await window.electronAPI.exportGreenPatch(fullDb);
    } else {
      // 浏览器环境兜底为下载 JSON
      const jsonStr = JSON.stringify(fullDb, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `device_db_${fullDb.libVersion}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { browserDownload: true, fullDb };
    }
  }

  // 5. 核心重构：一键导出单一文件数据库集合包 (.spkdb / 标准 ZIP 兼容架构)
  async exportDatabaseBundle(customLibVersion = null) {
    const fullDb = this.exportConsolidatedDatabase(customLibVersion);
    const ver = fullDb.libVersion || '2026.10.15.2';
    const totalDevices = fullDb.totalDevices || fullDb.profiles.length;
    const now = new Date();

    const zip = new JSZip();

    // A. 基础清单 manifest.json
    const manifest = {
      bundleType: 'sparklink-device-database-bundle',
      formatVersion: '1.4.1',
      libVersion: ver,
      totalDevices,
      exportedAt: fullDb.exportedAt || now.toISOString(),
      generator: 'SparkLink PlayJoy Hardware Registry (星闪全量外设数据库集合包)',
      description: '星闪全量键盘高保真数据库集合包 (包含物理矩阵、灯珠拓扑、5灯空格与双灯、出厂校准等全部规范配置)',
      changelog: `收录 ${totalDevices} 款外设硬件规范配置，支持免解压一键导入驱动与云端无感分发`,
    };
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));

    // B. 全量整合库 device_db.json
    zip.file('device_db.json', JSON.stringify(fullDb, null, 2));

    // C. 独立规范单设备文件夹 device_database/
    const dbFolder = zip.folder('device_database');
    (fullDb.profiles || []).forEach((item) => {
      const vHex = (item.hardwareFingerprint?.vendorIdHex || ('0x' + (item.vendorId || item.deviceProfile?.vendorId || 0x1ca6).toString(16))).toUpperCase();
      const pHex = (item.hardwareFingerprint?.productIdHex || ('0x' + (item.productId || item.deviceProfile?.productId || 0x1c24).toString(16))).toUpperCase();
      // * 品牌/型号一律以 deviceProfile（用户在后台可编辑的权威字段）为先，
      //   hardwareFingerprint / meta 里的旧文案只作兜底，避免改名后导出文件名还是旧的
      const brand = (item.deviceProfile?.brand || item.deviceProfile?.brandName || item.brand || item.hardwareFingerprint?.brandName || '客制化').replace(/[\\/:*?"<>|\s]/g, '_');
      const model = (item.deviceProfile?.model || item.model || item.shortName || item.hardwareFingerprint?.productName || '键盘').replace(/[\\/:*?"<>|\s]/g, '_');
      const fname = `${brand}_${model}_${vHex}_${pHex}.json`;
      dbFolder.file(fname, JSON.stringify(item, null, 2));
    });

    // C2. 全局轴体库（离线导入时一并恢复，避免"有设备清单却没有轴体定义"）
    try {
      // 动态导入：避免 registry → axisService → keyboardService → registry 的循环依赖在启动期触发 TDZ
      const { axisService } = await import('./axisService.js');
      const axisList = Array.isArray(axisService?.axes) ? axisService.axes : [];
      if (axisList.length > 0) {
        zip.file('axis_database.json', JSON.stringify({
          format: 'sparklink-axis-catalog',
          version: ver,
          exportedAt: now.toISOString(),
          total: axisList.length,
          axes: axisList,
        }, null, 2));
      }
    } catch (e) {
      console.warn('[CustomDeviceRegistry] 打包全局轴体库失败:', e);
    }

    // D. 易用性中文说明
    const readme = `======================================================================
  AstraFlux-HUB 外设全量数据库集合包 (.spkdb)
======================================================================

【基本信息】
- 适配库版本: ${ver}
- 外设硬件总数: ${totalDevices} 款键盘 / PCB
- 硬件规约标准: 星闪探针规范 Probe Hardware Schema v1.4.1
- 封装格式: 数据库专有包 (.spkdb / 标准 ZIP 兼容结构)

【如何在驱动中导入此文件？】
1. 打开电脑上的「AstraFlux-HUB」客户端；
2. 点击顶部「设置」图标进入「软件更新」页面；
3. 在「更新数据库」区域点击「导入离线适配包 (.spkdb)」，选择本文件；
4. 驱动程序将自动完成解析并热覆写至本地系统，即刻生效识别全部硬件！无需重新安装驱动。
======================================================================`;
    zip.file('使用说明.txt', readme);

    const blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    const fileName = `星闪全量外设数据库_V${ver}.spkdb`;

    // 桌面端或浏览器下载处理
    if (typeof window !== 'undefined' && window.electronAPI?.saveDeviceDatabaseBundle) {
      try {
        const arrayBuf = await blob.arrayBuffer();
        const res = await window.electronAPI.saveDeviceDatabaseBundle({
          fullDb,
          zipBuffer: Array.from(new Uint8Array(arrayBuf)),
          defaultFileName: fileName,
        });
        if (res && !res.canceled) {
          return { success: true, fileName, filePath: res.filePath, libVersion: ver, totalDevices };
        }
      } catch (e) {
        console.warn('[CustomDeviceRegistry] Electron 保存集合包失败，切换网页下载:', e);
      }
    }

    // 网页兜底下载
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return { success: true, fileName, libVersion: ver, totalDevices, blob };
  }

  notifyUpdate(updatedProfile) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('sparklink-registry-updated', { detail: { profile: updatedProfile } })
      );
    }
  }
}

export const customDeviceRegistry = new CustomDeviceRegistry();
