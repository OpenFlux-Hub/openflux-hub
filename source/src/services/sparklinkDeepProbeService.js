/**
 * OpenFlux Hub SparkLink 0xFFB0 Deep Probe Service
 *
 * Pure ESM module (zero React/DOM dependency, Node-testable) integrating the legacy
 * standalone pcb-probe/ PCB adapter and axis catalog extraction directly into OpenFlux Hub.
 *
 * Safety & Privacy Guarantees:
 * - Strictly 100% read-only: NEVER sends calibration/write/flash/erase commands.
 * - Strictly strips real hardware serialNumber and chipInfo.sn (snIncluded: false).
 * - Omits giant rawRowScanDump so uploaded payloads stay well below the 512 KB relay cap.
 * - Output PCB adapter and axis catalog JSONs are directly drag-in compatible with DevLabModal.
 */

export const SPARKLINK_USAGE_PAGE = 0xffb0;
export const SPARKLINK_USAGE = 0x01;
export const SPARKLINK_PRIMARY_VIDS = Object.freeze([0x1ca6]);
export const SPARKLINK_CLOUD_AXIS_API = 'https://api.sparklinkplayjoy.com/api/v1/getAxisListV3';
export const SPARKLINK_PUBLIC_API_KEY = '860DE3DB584158536BC89030D8640E29';
export const SPARKLINK_DEEP_PROBE_VERSION = 'builtin-2.0.0';

const REDACTED_SN_LABEL = '[未导出/隐私保护脱敏]';

const RATE_SDK_TO_HZ = Object.freeze({
  1: 125,
  2: 250,
  3: 500,
  4: 1000,
  5: 2000,
  6: 4000,
  7: 8000,
  8: 16000,
  '125': 125,
  '250': 250,
  '500': 500,
  '1000': 1000,
  '2000': 2000,
  '4000': 4000,
  '8000': 8000,
  '16000': 16000,
  R125: 125,
  R250: 250,
  R500: 500,
  R1000: 1000,
  R2000: 2000,
  R4000: 4000,
  R8000: 8000,
  R16000: 16000,
});

function formatHex4(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return '0x0000';
  return `0x${(Math.trunc(n) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

function formatHex8Lower(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '00000000';
  return (n >>> 0).toString(16).padStart(8, '0').toLowerCase();
}

function withTimeout(promise, ms, label) {
  let timer = null;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label}超时 (${ms}ms)`)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function stripSnRecursive(obj) {
  if (Array.isArray(obj)) return obj.map(stripSnRecursive);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      const lower = k.toLowerCase();
      if (
        lower === 'rawserialnumber' ||
        lower === 'rawsn' ||
        lower === 'rawserial' ||
        lower === 'deviceserial'
      ) {
        continue;
      }
      if (lower === 'serialnumber' || lower === 'sn') {
        out[k] = REDACTED_SN_LABEL;
        continue;
      }
      out[k] = stripSnRecursive(v);
    }
    return out;
  }
  return obj;
}

/**
 * Determine whether a normalized or raw HID device is a SparkLink 0xFFB0 target.
 */
export function isSparklinkProbeTarget(device) {
  if (!device || typeof device !== 'object') return false;
  if (device.transport === 'webserial' || device.isZmkCandidate) return false;
  if (device.triage?.matchedProtocol === 'sparklink-v2') return true;

  const cols = Array.isArray(device.collections) ? device.collections : [];
  if (cols.some((c) => Number(c?.usagePage) === SPARKLINK_USAGE_PAGE)) return true;

  const filters = Array.isArray(device.recommendedHidFilters) ? device.recommendedHidFilters : [];
  if (filters.some((f) => Number(f?.usagePage) === SPARKLINK_USAGE_PAGE)) return true;

  const vid = Number(device.vendorId) || 0;
  if (SPARKLINK_PRIMARY_VIDS.includes(vid)) return true;

  return false;
}

/**
 * Infer layout category and display label from scanned physical key count.
 */
export function inferSparklinkLayoutMeta(totalKeys) {
  const count = Math.max(0, Math.trunc(Number(totalKeys) || 0));
  if (count === 60 || count === 61) return { layoutCategory: '61keys', layoutName: '60% 经典配列 (61键)' };
  if (count === 64) return { layoutCategory: '64keys', layoutName: '左移 64 配列 (64键)' };
  if (count === 67) return { layoutCategory: '65keys', layoutName: '65% 门牙隔离版 (67键)' };
  if (count === 68) return { layoutCategory: '68keys', layoutName: '紧凑 68 配列 (68键)' };
  if (count === 81) return { layoutCategory: '75keys', layoutName: '75% 铭牌隔离版 (81键)' };
  if (count === 82) return { layoutCategory: '75keys', layoutName: '75% 电竞标准版 (82键)' };
  if (count === 83 || count === 84) return { layoutCategory: '80keys', layoutName: '田字 80 紧凑版 (84键)' };
  if (count >= 87 && count <= 90) return { layoutCategory: '87keys', layoutName: '87 键 TKL 配列 (87键)' };
  if (count >= 95 && count <= 100) return { layoutCategory: '98keys', layoutName: '98 紧凑小键盘 (95键)' };
  if (count >= 104) return { layoutCategory: '104keys', layoutName: '104 全尺寸配列 (104键)' };
  if (count > 0) return { layoutCategory: `${count}keys`, layoutName: `客制化 ${count} 键配列` };
  return { layoutCategory: 'generic', layoutName: '未知客制化配列' };
}

/**
 * Sanitize chipInfo object so real SN values never leave the client.
 */
export function sanitizeChipInfoForExport(chipInfo = {}) {
  const info = chipInfo && typeof chipInfo === 'object' ? chipInfo : {};
  return {
    boardId: info.boardId ?? null,
    type: info.type ?? null,
    subType: info.subType ?? null,
    appVersion: String(info.appVersion || '出厂固件'),
    pcbVersion: String(info.pcbVersion || '标准'),
    runModeVersion: info.runModeVersion ?? null,
    timestamp: String(info.timestamp || ''),
    sn: REDACTED_SN_LABEL,
  };
}

function normalizeRateValue(val) {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return RATE_SDK_TO_HZ[val] || (val >= 125 ? val : 1000);
  }
  const key = String(val || '').trim();
  return RATE_SDK_TO_HZ[key] || (Number(key) >= 125 ? Number(key) : 1000);
}

/**
 * Fetch SparkLink official cloud axis catalog for a given boardId / VID / PID.
 * Gracefully falls back when offline, timed out, or returning non-200.
 */
export async function fetchSparklinkCloudAxisList({
  boardId = 0,
  vendorId = 0,
  productId = 0,
  fetchImpl = globalThis.fetch,
  timeoutMs = 4000,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      offline: true,
      categories: [],
      switches: [],
      supportedSwitches: [],
      error: '当前运行环境不支持网络请求',
    };
  }

  const bIdHex =
    Number(boardId) > 0
      ? formatHex8Lower(boardId)
      : formatHex8Lower(((Number(productId) || 0) & 0xffff) | 0x00300000);
  const vHex = (Number(vendorId) || 0).toString(16).padStart(4, '0').toLowerCase();
  const pHex = (Number(productId) || 0).toString(16).padStart(4, '0').toLowerCase();
  const url = `${SPARKLINK_CLOUD_AXIS_API}?board_id=${bIdHex}&vid=${vHex}&pid=${pHex}&t=${Date.now()}`;

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const resp = await fetchImpl(url, {
      headers: { 'Xs-API-Key': SPARKLINK_PUBLIC_API_KEY },
      signal: controller?.signal,
    });
    if (!resp || !resp.ok) {
      return {
        ok: false,
        offline: false,
        categories: [],
        switches: [],
        supportedSwitches: [],
        error: `远端轴体库接口返回异常 (HTTP ${resp?.status || 0})`,
      };
    }

    const resJson = await resp.json();
    if (resJson?.code !== 200 || !Array.isArray(resJson?.data) || resJson.data.length === 0) {
      return {
        ok: false,
        offline: false,
        categories: [],
        switches: [],
        supportedSwitches: [],
        error: '远端轴体库未返回有效分类数据',
      };
    }

    const categories = resJson.data;
    const dedupMap = new Map();
    const supportedSwitches = [];

    for (const cat of categories) {
      const catName = String(cat?.type_name || cat?.category_name || '其它');
      const list = Array.isArray(cat?.list) ? cat.list : [];
      for (const sw of list) {
        const axisId = Number(sw?.axis_id);
        if (!Number.isFinite(axisId) || axisId <= 0) continue;
        if (dedupMap.has(axisId)) continue;
        const detail = Array.isArray(sw?.aixsDetail) ? sw.aixsDetail[0] || {} : {};
        const name = String(sw?.axis_name || '').trim();
        if (!name) continue;
        const rangeMax = Number(sw?.axis_range_max || 3500);
        dedupMap.set(axisId, {
          axisId,
          id: axisId,
          name,
          brand: catName || sw?.brand || '原厂认证',
          category: catName,
          travel: `${(rangeMax / 1000).toFixed(2)}mm`,
          axisRangeMax: rangeMax,
          axisV2Id: detail.axis_id ?? null,
          axisCoefficient: detail.axis_coefficient ?? null,
          magneticFlux: sw?.magnetic_flux ?? null,
          color: sw?.axis_color || '#3b82f6',
          imageUrl: sw?.image_url || null,
        });
        if (!supportedSwitches.includes(name)) {
          supportedSwitches.push(name);
        }
      }
    }

    return {
      ok: true,
      offline: false,
      categories,
      switches: Array.from(dedupMap.values()),
      supportedSwitches,
      error: null,
    };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      ok: false,
      offline: true,
      categories: [],
      switches: [],
      supportedSwitches: [],
      error: isAbort ? '远端轴体库请求超时（离线降级）' : `远端轴体库不可用（离线降级）: ${err?.message || String(err)}`,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Build a DevLabModal-compatible SparkLink axis catalog JSON object.
 */
export function buildSparklinkAxisCatalog({
  brand = '',
  model = '',
  vendorId = 0,
  productId = 0,
  boardId = null,
  categories = [],
  switches = [],
  rawBoardAxisIds = [],
  defaultAxis = null,
  isOnlineFetched = false,
  collectedAt = new Date().toISOString(),
} = {}) {
  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeSwitches = Array.isArray(switches) ? switches : [];
  const vNum = Number(vendorId) || 0;
  const pNum = Number(productId) || 0;
  const vHex = formatHex4(vNum);
  const pHex = formatHex4(pNum);

  return stripSnRecursive({
    format: 'sparklink-axis-catalog',
    meta: {
      brand: String(brand || '').trim(),
      model: String(model || '磁轴键盘').trim(),
      vendorId: vNum,
      productId: pNum,
      vendorIdHex: vHex,
      productIdHex: pHex,
      boardId: boardId ?? null,
      totalCategories: safeCategories.length,
      totalSwitches: safeSwitches.length,
      source: 'OpenFlux Hub Built-in SparkLink Deep Probe',
      collectedAt,
      snIncluded: false,
      isOnlineFetched: Boolean(isOnlineFetched),
    },
    defaultAxis: defaultAxis || null,
    rawBoardAxisIds: Array.isArray(rawBoardAxisIds) ? rawBoardAxisIds : [],
    categories: safeCategories,
    switches: safeSwitches,
  });
}

/**
 * Build a DevLabModal / customDeviceRegistry-compatible SparkLink PCB adapter JSON object.
 * Strictly omits real serialNumber / chipInfo.sn and omits giant rawRowScanDump.
 */
export function buildSparklinkPcbAdapter({
  vendorId = 0,
  productId = 0,
  brand = '',
  model = '',
  rawUsbProductName = '',
  manufacturerName = '',
  collections = [],
  chipInfo = null,
  protocolVersion = null,
  deviceFeatures = null,
  physicalKeys = [],
  matrixRows = 0,
  matrixCols = 0,
  defaultKeyLayout = { normal: [], fn: [] },
  isDoubleLighting = false,
  doubleLightingRaw = 0,
  lightingAreas = [],
  supportedPollingRates = [1000, 2000, 4000, 8000],
  usbModeStatus = null,
  boardConfigSlots = { total: 4, current: 'Config1', list: ['Config1', 'Config2', 'Config3', 'Config4'] },
  shakeOptimizationSwitch = 1,
  defaultAxis = null,
  boardAxisSkuList = [],
  supportedSwitches = [],
  rawBoardAxisIds = [],
  isOnlineFetched = false,
  collectedAt = new Date().toISOString(),
} = {}) {
  const vNum = Number(vendorId) || 0;
  const pNum = Number(productId) || 0;
  const vHex = formatHex4(vNum);
  const pHex = formatHex4(pNum);
  const cleanBrand = String(brand || '').trim();
  const cleanModel = String(model || rawUsbProductName || `磁轴键盘 (${vHex}:${pHex})`).trim();
  const sortedKeys = Array.isArray(physicalKeys)
    ? [...physicalKeys].sort((a, b) => (a.row - b.row) || (a.col - b.col))
    : [];
  const totalKeys = sortedKeys.length;
  const { layoutCategory, layoutName } = inferSparklinkLayoutMeta(totalKeys);

  const upperName = cleanModel.toUpperCase();
  const isAe64 = upperName.includes('AE64');
  const isEs68 = upperName.includes('ES68');
  const hasSpaceLamps = totalKeys >= 60 || isAe64 || isEs68;
  const spaceLampCount = hasSpaceLamps ? 5 : 1;
  const spaceCoordinates = hasSpaceLamps
    ? [
        { index: 1, row: 5, col: 4, desc: '空格灯珠 1 (左侧边缘灯)' },
        { index: 2, row: 5, col: 5, desc: '空格灯珠 2 (左中补光灯)' },
        { index: 3, row: 5, col: 6, desc: '空格灯珠 3 (中心主轴灯)' },
        { index: 4, row: 5, col: 7, desc: '空格灯珠 4 (右中补光灯)' },
        { index: 5, row: 5, col: 8, desc: '空格灯珠 5 (右侧边缘灯)' },
      ]
    : [{ index: 1, row: 5, col: 6, desc: '常规单灯空格' }];

  const safeAreas = Array.isArray(lightingAreas) ? lightingAreas : [];
  const decorateArea = safeAreas.find((a) => String(a?.areaName || '').includes('Decorate') || Number(a?.index) >= 1);
  const hasStrip = Boolean(decorateArea) || isAe64 || isEs68;
  let stripCols = 0;
  let stripRows = 0;
  if (decorateArea && decorateArea.cols) {
    stripCols = Number(decorateArea.cols) || 0;
    stripRows = Number(decorateArea.rows) || 1;
  } else if (isAe64) {
    stripCols = 17;
    stripRows = 2;
  } else if (isEs68) {
    stripCols = 26;
    stripRows = 1;
  }
  const totalStripLeds = stripCols * stripRows;
  const matrixLeds = isDoubleLighting ? totalKeys * 2 : totalKeys;
  const totalBoardLeds = matrixLeds + (spaceLampCount > 1 ? spaceLampCount - 1 : 0) + totalStripLeds;

  const cleanRates = [...new Set((Array.isArray(supportedPollingRates) ? supportedPollingRates : [1000, 2000, 4000, 8000]).map(normalizeRateValue))].sort((a, b) => a - b);
  const hardRateCeiling = cleanRates.length > 0 ? Math.max(...cleanRates) : 8000;
  const maxPollingRate = Math.min(hardRateCeiling, 8000);
  const safeSwitches = Array.isArray(supportedSwitches) ? supportedSwitches.filter(Boolean) : [];
  const safeSkuList = Array.isArray(boardAxisSkuList) ? boardAxisSkuList : [];
  const generatedId = `pcb_${vNum.toString(16).padStart(4, '0').toLowerCase()}_${pNum.toString(16).padStart(4, '0').toLowerCase()}`;
  const fullDisplayName = cleanBrand && !cleanModel.includes(cleanBrand) ? `${cleanBrand} ${cleanModel}` : cleanModel;

  const adapter = {
    meta: {
      probeVersion: SPARKLINK_DEEP_PROBE_VERSION,
      collectedAt,
      generator: 'OpenFlux Hub Built-in SparkLink Deep Probe',
      probeMode: 'WebHID (0xFFB0 V2)',
      brandName: cleanBrand,
      brand: cleanBrand,
      productName: cleanModel,
      isSparklinkDevice: true,
      verificationStatus: 'VERIFIED_SPARKLINK_0xFFB0',
      snIncluded: false,
    },
    hardwareFingerprint: {
      vendorIdHex: vHex,
      productIdHex: pHex,
      vendorIdDec: vNum,
      productIdDec: pNum,
      brandName: cleanBrand,
      brand: cleanBrand,
      productName: cleanModel,
      rawUsbProductName: String(rawUsbProductName || ''),
      manufacturerName: cleanBrand || String(manufacturerName || ''),
      serialNumber: REDACTED_SN_LABEL,
      chipInfo: sanitizeChipInfoForExport(chipInfo),
      protocolVersion: protocolVersion || null,
      deviceFeatures: deviceFeatures || null,
      hidInterfaces: (Array.isArray(collections) ? collections : []).map((c) => {
        const up = Number(c?.usagePage) || 0;
        const u = Number(c?.usage) || 0;
        return {
          usagePage: up,
          usage: u,
          usagePageHex: formatHex4(up),
          usageHex: formatHex4(u),
          isSparklinkVendorPort: up === SPARKLINK_USAGE_PAGE,
          isCustomVendorPort: up >= 0xff00 && up <= 0xffff && up !== SPARKLINK_USAGE_PAGE,
          isStandardKeyboardPort: up === 0x0001 && u === 0x0006,
        };
      }),
    },
    matrixLayout: {
      totalKeys,
      matrixRows: Math.max(0, Number(matrixRows) || 0),
      matrixCols: Math.max(0, Number(matrixCols) || 0),
      layoutCategory,
      layoutName,
      physicalKeys: sortedKeys,
    },
    lightingTopology: {
      isDoubleLighting: Boolean(isDoubleLighting),
      doubleLightingRaw: Number(doubleLightingRaw) || 0,
      lampStructure: isDoubleLighting ? '上下双灯位 (上灯+下灯)' : '常规单灯位',
      totalLeds: totalBoardLeds,
      mainMatrixLeds: matrixLeds,
      lightingAreas: safeAreas,
      spaceLamps: {
        hasIndependentSpaceLamps: hasSpaceLamps,
        count: spaceLampCount,
        layoutType: `${spaceLampCount}-LED`,
        independentEditable: true,
        coordinates: spaceCoordinates,
      },
      stripLighting: {
        hasStrip,
        stripCols,
        stripRows,
        totalStripLeds,
      },
    },
    performanceSpec: {
      supportedPollingRates: cleanRates,
      maxPollingRate,
      hardwareRateCeiling: hardRateCeiling,
      defaultPollingRate: maxPollingRate,
      rtPrecisionMm: 0.001,
      usbModeStatus: usbModeStatus || null,
      boardConfigSlots: boardConfigSlots || { total: 4, current: 'Config1', list: ['Config1', 'Config2', 'Config3', 'Config4'] },
      shakeOptimizationSwitch: Number(shakeOptimizationSwitch) || 0,
      higherKeyCapabilities: {
        rs: true,
        socd: true,
        dks: true,
        mt: true,
        tgl: true,
        mpt: true,
        end: true,
      },
    },
    axisAndCalibration: {
      defaultAxis: defaultAxis || null,
      boardAxisSkuList: safeSkuList,
      supportedSwitches: safeSwitches,
      isolateSwitches: safeSwitches.length > 0,
      rawBoardAxisIds: Array.isArray(rawBoardAxisIds) ? rawBoardAxisIds : [],
      hallCalibrationSupported: true,
      isOnlineFetched: Boolean(isOnlineFetched),
    },
    deviceProfile: {
      id: generatedId,
      brand: cleanBrand,
      brandName: cleanBrand,
      model: cleanModel,
      name: fullDisplayName,
      shortName: cleanModel.split(' ')[0] || cleanModel,
      type: 'keyboard',
      layout: layoutCategory,
      layoutName,
      totalKeyCount: totalKeys,
      vendorId: vNum,
      productId: pNum,
      vendorIdHex: vHex,
      productIdHex: pHex,
      connectionType: 'wired',
      connectionLabel: 'USB 极速有线',
      isWired: true,
      hasBattery: false,
      maxPollingRate,
      hardRateCeiling,
      supportedPollingRates: cleanRates,
      defaultPollingRate: maxPollingRate,
      minActuationPoint: 0.001,
      defaultAxis: defaultAxis?.name || '板载出厂磁轴',
      supportedSwitches: safeSwitches,
      isolateSwitches: safeSwitches.length > 0,
      features: {
        magneticAxis: true,
        rtSupport: true,
        socdSupport: true,
        dksSupport: true,
        mptSupport: true,
        furyMode: true,
        rgbLighting: true,
        hallCalibration: true,
        continuousRt: true,
        isolateSwitches: safeSwitches.length > 0,
        doubleLighting: Boolean(isDoubleLighting),
        stripLighting: hasStrip,
        shakeOptimization: Number(shakeOptimizationSwitch) === 1,
        spaceMultiLamp: hasSpaceLamps,
      },
    },
    rawSnapshot: {
      defaultKeyLayout: defaultKeyLayout || { normal: [], fn: [] },
    },
  };

  return stripSnRecursive(adapter);
}

/**
 * Execute the 100% read-only SparkLink 0xFFB0 deep PCB + axis catalog probe.
 * Supports dependency injection (sdkInstance, createSdk, fetchImpl) for deterministic unit tests.
 */
export async function runSparklinkDeepProbe({
  hidDevice,
  sdkInstance = null,
  createSdk = null,
  fetchImpl = globalThis.fetch,
  brand = '',
  model = '',
  onProgress = null,
} = {}) {
  if (!hidDevice || typeof hidDevice !== 'object') {
    throw new Error('未选择有效的星闪 WebHID 设备句柄');
  }
  if (!isSparklinkProbeTarget(hidDevice)) {
    throw new Error('当前设备不含星闪 0xFFB0 私有通信接口，已跳过深度采集');
  }

  const report = (pct, msg) => {
    if (typeof onProgress === 'function') onProgress(pct, msg);
  };

  let sdk = sdkInstance;
  let shouldCloseSdk = false;

  try {
    report(10, '正在初始化星闪 0xFFB0 只读通信管道...');
    if (!sdk) {
      if (typeof createSdk === 'function') {
        sdk = await createSdk(hidDevice);
      } else {
        const mod = await import('@sparklinkplayjoy/sdk-keyboard-v2');
        const KeyboardSDK = mod.KeyboardSDK || mod.default?.KeyboardSDK || mod.default;
        if (typeof KeyboardSDK !== 'function') {
          throw new Error('未能加载 @sparklinkplayjoy/sdk-keyboard-v2');
        }
        const configs = [
          {
            vendorId: hidDevice.vendorId,
            productId: hidDevice.productId,
            usagePage: SPARKLINK_USAGE_PAGE,
            usage: SPARKLINK_USAGE,
          },
          { usagePage: SPARKLINK_USAGE_PAGE, usage: SPARKLINK_USAGE },
        ];
        sdk = new KeyboardSDK({ configs, usage: SPARKLINK_USAGE, usagePage: SPARKLINK_USAGE_PAGE });
      }
      shouldCloseSdk = true;
    }

    if (typeof sdk.getDevices === 'function' && typeof sdk.init === 'function' && !sdkInstance) {
      if (!hidDevice.opened && typeof hidDevice.open === 'function') {
        await withTimeout(hidDevice.open(), 2500, '打开 HID 接口');
      }
      const sdkDevices = await withTimeout(sdk.getDevices(), 2500, '枚举 SDK 设备');
      let matched = (sdkDevices || []).find(
        (d) => d.vendorId === hidDevice.vendorId && d.productId === hidDevice.productId
      );
      if (!matched && sdk.deviceBase?.hidService?.tagDevice) {
        matched = sdk.deviceBase.hidService.tagDevice(hidDevice);
      }
      await withTimeout(sdk.init(matched?.id || hidDevice.id), 4000, '星闪 0xFFB0 握手');
    }

    report(25, '正在读取芯片固件与主板 ID...');
    const chipInfo = typeof sdk.getDevicesInfo === 'function'
      ? await withTimeout(sdk.getDevicesInfo(), 3500, '读取芯片信息')
      : null;

    if (!chipInfo || (chipInfo.boardId === undefined && chipInfo.appVersion === undefined)) {
      throw new Error('设备未返回有效的星闪 0xFFB0 固件信息');
    }

    let protocolVersion = null;
    if (typeof sdk.getProtocolVersion === 'function') {
      protocolVersion = await withTimeout(sdk.getProtocolVersion(), 1500, '读取协议版本').catch(() => null);
    }

    let deviceFeatures = null;
    if (typeof sdk.getDeviceFeature === 'function') {
      deviceFeatures = await withTimeout(sdk.getDeviceFeature(), 1500, '读取硬件特性').catch(() => null);
    }

    report(42, '正在穿透扫描物理按键矩阵 (0~20 行)...');
    const physicalKeys = [];
    let maxScannedRow = 0;
    let maxScannedCol = 0;
    let emptyStreak = 0;

    if (typeof sdk.getKeyLayoutStyle === 'function') {
      for (let r = 0; r < 21; r += 1) {
        try {
          const rowRes = await withTimeout(sdk.getKeyLayoutStyle({ row: r }), 1200, `扫描第 ${r} 行`);
          const list = Array.isArray(rowRes?.keyLayoutStyle) ? rowRes.keyLayoutStyle : [];
          let validCount = 0;
          list.forEach((k, colIndex) => {
            const isNonKeySlot =
              k?.type === 'knob' ||
              k?.type === 'screen' ||
              (Number(k?.ratio) >= 12 && Number(k?.ratio) <= 15);
            const hasPhysicalCell = Number(k?.row) > 0 || Number(k?.col) > 0;
            if (!isNonKeySlot && hasPhysicalCell) {
              const rowNum = Number(k.row);
              physicalKeys.push({
                row: rowNum,
                col: colIndex,
                visualCol: k.col,
                ratio: Number(k.ratio) || 1.0,
                type: k.type || 'key',
              });
              validCount += 1;
              if (rowNum > maxScannedRow) maxScannedRow = rowNum;
              if (colIndex > maxScannedCol) maxScannedCol = colIndex;
            }
          });
          if (validCount === 0) {
            emptyStreak += 1;
            if (emptyStreak >= 4 && r >= 6) break;
          } else {
            emptyStreak = 0;
          }
        } catch {
          emptyStreak += 1;
          if (emptyStreak >= 4 && r >= 6) break;
        }
      }
    }

    report(58, '正在读取出厂默认键码 (Normal / FN)...');
    const defaultKeyLayout = { normal: [], fn: [] };
    if (typeof sdk.getDefaultKeyLayout === 'function') {
      for (let r = 0; r <= Math.max(maxScannedRow, 5); r += 1) {
        try {
          const norm = await withTimeout(
            sdk.getDefaultKeyLayout({ system: 0, fn: 0, row: r }),
            1200,
            `读取 Normal 第 ${r} 行`
          );
          if (norm?.keyCodes) defaultKeyLayout.normal.push({ row: r, keycodes: norm.keyCodes });
          const fnLayer = await withTimeout(
            sdk.getDefaultKeyLayout({ system: 0, fn: 1, row: r }),
            1200,
            `读取 FN 第 ${r} 行`
          );
          if (fnLayer?.keyCodes) defaultKeyLayout.fn.push({ row: r, keycodes: fnLayer.keyCodes });
        } catch {
          break;
        }
      }
    }

    report(70, '正在探测灯光拓扑与双灯珠架构...');
    let doubleLightingRaw = 0;
    let isDoubleLighting = false;
    if (typeof sdk.getDoubleLighting === 'function') {
      const dRes = await withTimeout(sdk.getDoubleLighting(), 1500, '读取双灯架构').catch(() => null);
      doubleLightingRaw = Number(dRes?.doubleLighting) || 0;
      isDoubleLighting = doubleLightingRaw === 1;
    }

    let lightingAreas = [];
    if (typeof sdk.getLightingArea === 'function') {
      const areaRes = await withTimeout(sdk.getLightingArea(), 1500, '读取灯光分区').catch(() => null);
      if (Array.isArray(areaRes?.areas)) lightingAreas = areaRes.areas;
    }

    report(82, '正在读取板载轴体槽位并同步官方轴体库...');
    let rawBoardAxisIds = [];
    if (typeof sdk.getAxisList === 'function') {
      const aList = await withTimeout(sdk.getAxisList(), 1500, '读取板载轴体表').catch(() => null);
      const arr = aList?.list || aList?.axislist || aList?.axisList || [];
      if (Array.isArray(arr)) {
        rawBoardAxisIds = arr.filter((id) => (typeof id === 'number' ? id > 0 : Boolean(id)));
      }
    }

    let defaultAxis = null;
    if (typeof sdk.getDefaultAxis === 'function') {
      const dAxis = await withTimeout(sdk.getDefaultAxis(), 1500, '读取默认轴体').catch(() => null);
      if (dAxis !== undefined && dAxis !== null) {
        const rawId = typeof dAxis === 'number' ? dAxis : (dAxis.id ?? dAxis.value ?? 1);
        defaultAxis = {
          id: rawId,
          name: (typeof dAxis === 'object' && dAxis.name) ? String(dAxis.name) : `出厂磁轴 #${rawId}`,
          brand: '板载固件',
        };
      }
    }

    const cloudAxis = await fetchSparklinkCloudAxisList({
      boardId: chipInfo.boardId,
      vendorId: hidDevice.vendorId,
      productId: hidDevice.productId,
      fetchImpl,
      timeoutMs: 4000,
    });

    if (cloudAxis.ok && defaultAxis) {
      const mappedId = rawBoardAxisIds[Number(defaultAxis.id) - 1] || defaultAxis.id;
      const found = cloudAxis.switches.find((s) => s.axisId === mappedId || s.axisId === defaultAxis.id);
      if (found) {
        defaultAxis = {
          ...defaultAxis,
          id: found.axisId,
          name: found.name,
          brand: found.brand,
          axisRangeMax: found.axisRangeMax,
          axisV2Id: found.axisV2Id,
          axisCoefficient: found.axisCoefficient,
        };
      }
    }

    report(92, '正在提取回报率列表、USB 模式与板载槽位...');
    let supportedPollingRates = [1000, 2000, 4000, 8000];
    if (typeof sdk.getRateOfReturnList === 'function') {
      const rList = await withTimeout(sdk.getRateOfReturnList(), 1500, '读取回报率列表').catch(() => null);
      if (Array.isArray(rList?.list) && rList.list.length > 0) {
        supportedPollingRates = rList.list.map(normalizeRateValue).filter(Boolean);
      }
    }

    const usbModeStatus = typeof sdk.getUSBModeStatus === 'function'
      ? await withTimeout(sdk.getUSBModeStatus(), 1500, '读取 USB 模式').catch(() => null)
      : null;

    let boardConfigSlots = { total: 4, current: 'Config1', list: ['Config1', 'Config2', 'Config3', 'Config4'] };
    if (typeof sdk.getConfigList === 'function') {
      const cfgList = await withTimeout(sdk.getConfigList(), 1500, '读取板载槽位').catch(() => null);
      if (cfgList) {
        boardConfigSlots = {
          total: cfgList.total || 4,
          current: boardConfigSlots.current,
          list: Array.isArray(cfgList.list) ? cfgList.list : boardConfigSlots.list,
        };
      }
    }
    if (typeof sdk.getConfig === 'function') {
      const curr = await withTimeout(sdk.getConfig(), 1500, '读取当前槽位').catch(() => null);
      if (curr?.key) boardConfigSlots.current = curr.key;
    }

    let shakeOptimizationSwitch = 1;
    if (typeof sdk.getShakeOptimizationSwitch === 'function') {
      const s = await withTimeout(sdk.getShakeOptimizationSwitch(), 1500, '读取防抖开关').catch(() => null);
      if (s !== null && s !== undefined) shakeOptimizationSwitch = Number(s) || 0;
    }

    const collectedAt = new Date().toISOString();
    const cleanModel = String(model || chipInfo.name || chipInfo.model || hidDevice.productName || '星闪磁轴键盘').trim();
    const cleanBrand = String(brand || '').trim();

    const pcbAdapter = buildSparklinkPcbAdapter({
      vendorId: hidDevice.vendorId,
      productId: hidDevice.productId,
      brand: cleanBrand,
      model: cleanModel,
      rawUsbProductName: hidDevice.productName || '',
      manufacturerName: hidDevice.manufacturerName || '',
      collections: hidDevice.collections || [],
      chipInfo,
      protocolVersion,
      deviceFeatures,
      physicalKeys,
      matrixRows: maxScannedRow + 1,
      matrixCols: maxScannedCol + 1,
      defaultKeyLayout,
      isDoubleLighting,
      doubleLightingRaw,
      lightingAreas,
      supportedPollingRates,
      usbModeStatus,
      boardConfigSlots,
      shakeOptimizationSwitch,
      defaultAxis,
      boardAxisSkuList: cloudAxis.switches,
      supportedSwitches: cloudAxis.supportedSwitches,
      rawBoardAxisIds,
      isOnlineFetched: cloudAxis.ok,
      collectedAt,
    });

    const axisCatalog = buildSparklinkAxisCatalog({
      brand: cleanBrand,
      model: cleanModel,
      vendorId: hidDevice.vendorId,
      productId: hidDevice.productId,
      boardId: chipInfo.boardId,
      categories: cloudAxis.categories,
      switches: cloudAxis.switches,
      rawBoardAxisIds,
      defaultAxis,
      isOnlineFetched: cloudAxis.ok,
      collectedAt,
    });

    report(100, '星闪 0xFFB0 深度采集完成（已自动脱敏序列号）');
    return {
      ok: true,
      isMock: false,
      offlineAxisFallback: !cloudAxis.ok,
      axisError: cloudAxis.error,
      pcbAdapter,
      axisCatalog,
      summary: {
        vendorIdHex: pcbAdapter.hardwareFingerprint.vendorIdHex,
        productIdHex: pcbAdapter.hardwareFingerprint.productIdHex,
        boardId: pcbAdapter.hardwareFingerprint.chipInfo.boardId,
        keyCount: pcbAdapter.matrixLayout.totalKeys,
        layoutName: pcbAdapter.matrixLayout.layoutName,
        totalLeds: pcbAdapter.lightingTopology.totalLeds,
        isDoubleLighting: pcbAdapter.lightingTopology.isDoubleLighting,
        switchCount: axisCatalog.switches.length,
        isOnlineFetched: cloudAxis.ok,
      },
    };
  } finally {
    if (shouldCloseSdk && sdk && typeof sdk.closeDevice === 'function') {
      await withTimeout(sdk.closeDevice(), 600, '关闭 SDK').catch(() => {});
    }
  }
}

/**
 * Generate a realistic, fully sanitized SparkLink deep probe sample (Su66 Max 0x1CA6:0x3009).
 */
export function buildMockSparklinkDeepProbeResult(device = {}) {
  const vendorId = Number(device?.vendorId) || 0x1ca6;
  const productId = Number(device?.productId) || 0x3009;
  const model = String(device?.productName || 'Su66 Max').trim();
  const collectedAt = new Date().toISOString();

  const physicalKeys = [];
  const rowCounts = [15, 14, 14, 13, 12];
  rowCounts.forEach((cols, r) => {
    for (let c = 0; c < cols; c += 1) {
      physicalKeys.push({
        row: r + 1,
        col: c,
        visualCol: c,
        ratio: r === 4 && c === 5 ? 6.25 : 1.0,
        type: 'key',
      });
    }
  });

  const categories = [
    {
      type_name: '佳达隆',
      list: [
        {
          axis_id: 101,
          axis_name: '磁玉 Pro',
          axis_range_max: 3500,
          axis_color: '#10b981',
          aixsDetail: [{ axis_id: 1616, axis_coefficient: 20480 }],
        },
        {
          axis_id: 102,
          axis_name: '磁玉 Gaming',
          axis_range_max: 3400,
          axis_color: '#0ea5e9',
          aixsDetail: [{ axis_id: 1632, axis_coefficient: 21000 }],
        },
      ],
    },
    {
      type_name: '万磁王',
      list: [
        {
          axis_id: 201,
          axis_name: '万磁王轴',
          axis_range_max: 3600,
          axis_color: '#6366f1',
          aixsDetail: [{ axis_id: 3216, axis_coefficient: 19800 }],
        },
      ],
    },
  ];

  const switches = [
    { axisId: 101, id: 101, name: '磁玉 Pro', brand: '佳达隆', category: '佳达隆', travel: '3.50mm', axisRangeMax: 3500, axisV2Id: 1616, axisCoefficient: 20480, color: '#10b981' },
    { axisId: 102, id: 102, name: '磁玉 Gaming', brand: '佳达隆', category: '佳达隆', travel: '3.40mm', axisRangeMax: 3400, axisV2Id: 1632, axisCoefficient: 21000, color: '#0ea5e9' },
    { axisId: 201, id: 201, name: '万磁王轴', brand: '万磁王', category: '万磁王', travel: '3.60mm', axisRangeMax: 3600, axisV2Id: 3216, axisCoefficient: 19800, color: '#6366f1' },
  ];
  const supportedSwitches = switches.map((s) => s.name);

  const pcbAdapter = buildSparklinkPcbAdapter({
    vendorId,
    productId,
    brand: '星闪示例',
    model,
    rawUsbProductName: model,
    manufacturerName: 'SparkLink',
    collections: Array.isArray(device?.collections) && device.collections.length > 0
      ? device.collections
      : [{ usagePage: SPARKLINK_USAGE_PAGE, usage: SPARKLINK_USAGE }],
    chipInfo: {
      boardId: 0x00303009,
      type: 2,
      subType: 1,
      appVersion: 'v2.4.0-mock',
      pcbVersion: 'revB',
      timestamp: '2026-10-01',
      sn: 'MOCK-MUST-BE-STRIPPED',
    },
    protocolVersion: { mainVersion: 2, subVersion: 1, hardwareVersion: 1, softwareVersion: 2 },
    deviceFeatures: { magneticAxis: true, tripleMode: false, screen: false },
    physicalKeys,
    matrixRows: 6,
    matrixCols: 15,
    defaultKeyLayout: {
      normal: [{ row: 1, keycodes: [41, 30, 31, 32] }],
      fn: [{ row: 1, keycodes: [58, 59, 60, 61] }],
    },
    isDoubleLighting: false,
    doubleLightingRaw: 0,
    lightingAreas: [{ index: 0, areaName: 'Keyboard', rows: 5, cols: 15 }],
    supportedPollingRates: [1000, 2000, 4000, 8000],
    usbModeStatus: { mode: 'wired' },
    boardConfigSlots: { total: 4, current: 'Config1', list: ['Config1', 'Config2', 'Config3', 'Config4'] },
    shakeOptimizationSwitch: 1,
    defaultAxis: switches[0],
    boardAxisSkuList: switches,
    supportedSwitches,
    rawBoardAxisIds: [101, 102, 201],
    isOnlineFetched: true,
    collectedAt,
  });

  const axisCatalog = buildSparklinkAxisCatalog({
    brand: '星闪示例',
    model,
    vendorId,
    productId,
    boardId: 0x00303009,
    categories,
    switches,
    rawBoardAxisIds: [101, 102, 201],
    defaultAxis: switches[0],
    isOnlineFetched: true,
    collectedAt,
  });

  return {
    ok: true,
    isMock: true,
    offlineAxisFallback: false,
    axisError: null,
    pcbAdapter,
    axisCatalog,
    summary: {
      vendorIdHex: pcbAdapter.hardwareFingerprint.vendorIdHex,
      productIdHex: pcbAdapter.hardwareFingerprint.productIdHex,
      boardId: pcbAdapter.hardwareFingerprint.chipInfo.boardId,
      keyCount: pcbAdapter.matrixLayout.totalKeys,
      layoutName: pcbAdapter.matrixLayout.layoutName,
      totalLeds: pcbAdapter.lightingTopology.totalLeds,
      isDoubleLighting: pcbAdapter.lightingTopology.isDoubleLighting,
      switchCount: axisCatalog.switches.length,
      isOnlineFetched: true,
    },
  };
}
