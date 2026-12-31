/**
 * 官方星闪方案外设生态库 (SparkLink Device Ecosystem Library)
 * 严格绑定数据库真实硬件：
 * 1. 专属已适配真机：严格源自已完成硬件拓扑采集与校准的真机探针预设库 (AE64-MAX, DV63, ES68, Chase 61 等)；
 * 2. 官方全量认证库：未录入专属档案的硬件，统一以【星闪悦动方案键盘】规范呈现，杜绝编造虚构产品。
 */

import { SPARKLINK_DEVICE_LIST, getSparklinkDeviceMeta } from './sparklinkDevices.js';
import { CANONICAL_PROBE_PRESETS } from './canonicalProbePresets.js';

export const ECOSYSTEM_CATEGORIES = [
  { id: 'all', label: '全部产品' },
  { id: 'adapted', label: '⭐ 已专属适配键盘' },
  { id: 'scheme', label: '客制化方案库' },
  { id: 'layout_60_68', label: '60%~68% 配列' },
  { id: 'layout_75_87', label: '75%~87% 配列' },
  { id: 'layout_98_104', label: '98~104 配列' },
];

// 1. 真实已录入/已适配硬件档案（杜绝编造，仅包含真实测试与探针归档硬件）
export const FEATURED_ECOSYSTEM_PRODUCTS = CANONICAL_PROBE_PRESETS.map((p) => {
  const hp = p.hardwareFingerprint || {};
  const dp = p.deviceProfile || {};
  const vHex = hp.vendorIdHex || '0x1CA6';
  const pHex = hp.productIdHex || '0x1C24';
  const numVid = hp.vendorIdDec || parseInt(vHex, 16);
  const numPid = hp.productIdDec || parseInt(pHex, 16);
  const layout = dp.layout || 'standard';
  const layoutName = dp.layoutName || (layout ? `${layout} 配列` : '标准配列');

  return {
    id: (dp.model || hp.productName || `${vHex}_${pHex}`).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
    name: hp.productName || dp.name || '星闪悦动方案键盘',
    brand: hp.brandName || dp.brand || '客制化',
    model: dp.model || hp.productName || '磁轴键盘',
    scheme: '星闪专属适配规范',
    category: 'adapted',
    layout,
    layoutName,
    pollingRate: `${dp.maxPollingRate || 8000}Hz`,
    maxPollingRate: dp.maxPollingRate || 8000,
    vid: vHex,
    pid: pHex,
    numericVid: numVid,
    numericPid: numPid,
    description: `已专属适配 · 高保真硬件拓扑与出厂校准 · ${(dp.keys || []).length || 68} 键磁轴`,
    recommendedAxis: '专属适配轴体',
    features: ['专属硬件矩阵', '出厂校准', `${(dp.maxPollingRate || 8000) / 1000}KHz轮询`],
    profileId: dp.model || 'ES68',
    isSpecific: true,
  };
});

const featuredKeys = new Set(
  FEATURED_ECOSYSTEM_PRODUCTS.map((p) => `${p.numericVid}:${p.numericPid}`)
);

// 2. 官方全量认证方案库（严格排查鼠标设备，未具备具体真实型号档案的设备统一命名为“星闪悦动方案键盘”）
export const OFFICIAL_CATALOG_PRODUCTS = SPARKLINK_DEVICE_LIST
  .filter((d) => {
    const isMouse = d.driver === 'mouse' || d.targetId !== null || d.type === 'master_mcu' || d.type === 'receiver_mcu';
    return !isMouse && !featuredKeys.has(`${d.vendorId}:${d.productId}`);
  })
  .map((d, index) => {
    const isV3 = d.protocol === 'v3' || d.driver === 'keyboardv3';
    return {
      id: `cat_${d.vendorIdHex}_${d.productIdHex}_${index}`.toLowerCase(),
      name: '客制化方案键盘',
      brand: '客制化方案',
      model: isV3 ? '客制化方案键盘 (V3)' : '客制化方案键盘',
      scheme: isV3 ? '客制化 V3 极速架构' : '客制化公版方案',
      category: 'scheme',
      layout: 'standard',
      layoutName: '标准配列',
      pollingRate: '8000Hz (0.125ms)',
      maxPollingRate: 8000,
      vid: d.vendorIdHex,
      pid: d.productIdHex,
      numericVid: d.vendorId,
      numericPid: d.productId,
      description: `通用电竞公版固件方案 · 协议标准 ${d.protocol.toUpperCase()} · 即插即用免驱识别`,
      recommendedAxis: '标准磁轴',
      features: ['客制化方案', '8KHz轮询', '极速响应'],
      profileId: isV3 ? 'GENERIC_KEYBOARD_V3' : 'GENERIC_KEYBOARD',
      isSpecific: false,
    };
  });

export const SPARKLINK_ECOSYSTEM_PRODUCTS = [
  ...FEATURED_ECOSYSTEM_PRODUCTS,
  ...OFFICIAL_CATALOG_PRODUCTS,
];

/**
 * 根据硬件 VID、PID 及芯片上报的型号名称，自动匹配真实硬件档案
 */
export function findMatchedEcosystemProduct(vendorId, productId, productName = '') {
  if (vendorId == null && productId == null && !productName) return null;

  const numVid = typeof vendorId === 'number' ? vendorId : parseInt(vendorId, 16);
  const numPid = typeof productId === 'number' ? productId : parseInt(productId, 16);
  const pName = (productName || '').toUpperCase().trim();

  // 1. 精确匹配已适配真机档案
  if (!isNaN(numVid) && !isNaN(numPid)) {
    const exact = FEATURED_ECOSYSTEM_PRODUCTS.find(
      (p) => p.numericVid === numVid && p.numericPid === numPid
    );
    if (exact) return exact;
  }

  // 2. 匹配产品名称 / 型号关键词
  if (pName) {
    const byModel = FEATURED_ECOSYSTEM_PRODUCTS.find((p) => {
      const m = (p.model || '').toUpperCase();
      const n = (p.name || '').toUpperCase();
      return (m && pName.includes(m)) || (n && pName.includes(n));
    });
    if (byModel) return byModel;
  }

  // 3. 匹配官方全量认证库 (未具备具体真实设备名统一以【星闪悦动方案键盘】呈现)
  if (!isNaN(numVid) && !isNaN(numPid)) {
    const meta = getSparklinkDeviceMeta(numVid, numPid);
    if (meta) {
      const isMouse = meta.driver === 'mouse' || meta.targetId !== null || meta.type === 'master_mcu' || meta.type === 'receiver_mcu';
      if (isMouse) return null;
      const isV3 = meta.protocol === 'v3' || meta.driver === 'keyboardv3';
      return {
        id: `catalog_${meta.vendorIdHex}_${meta.productIdHex}`.toLowerCase(),
        name: '客制化方案键盘',
        brand: '客制化方案',
        model: isV3 ? '客制化方案键盘 (V3)' : '客制化方案键盘',
        scheme: isV3 ? '客制化 V3 极速架构' : '客制化公版方案',
        category: 'scheme',
        layout: 'standard',
        layoutName: '标准键盘配列',
        pollingRate: '8000Hz (0.125ms)',
        maxPollingRate: 8000,
        vid: meta.vendorIdHex,
        pid: meta.productIdHex,
        numericVid: meta.vendorId,
        numericPid: meta.productId,
        description: `通用电竞公版固件方案 · 协议标准 ${meta.protocol ? meta.protocol.toUpperCase() : 'V2'} · 即插即用免驱识别`,
        features: ['客制化方案', '8KHz轮询', '极速响应'],
        profileId: isV3 ? 'GENERIC_KEYBOARD_V3' : 'GENERIC_KEYBOARD',
        isSpecific: false,
      };
    }
  }

  return null;
}
