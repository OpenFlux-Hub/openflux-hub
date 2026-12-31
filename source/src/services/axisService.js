// 星闪悦动轴体库与校准服务
// 针对江湾 AE64-MAX / Su66 Max 等星闪磁轴键盘官方轴体 SKU 校准体系
import { keyboardService } from './keyboardService.js';
import cachedAxesRaw from '../constants/officialAxisCache.json' with { type: 'json' };
import ae64AxisListV3 from '../constants/ae64AxisListV3.json' with { type: 'json' };
import babaoAxisListV3 from '../constants/babaoAxisListV3.json' with { type: 'json' };

// 官方全量 293 款认证轴体安全归一化为纯数组（杜绝因对象包装导致 .find is not a function 异常）
export const cachedAxes = Array.isArray(cachedAxesRaw) ? cachedAxesRaw : (cachedAxesRaw?.axes || []);

// 官方认证 V3 分类轴体库基准（合并江湾 AE64 体系 75 款 + 无缺八宝体系 36 款，共 97 款去重真实验证轴体）
export const OFFICIAL_V3_CATALOGS = [...ae64AxisListV3, ...babaoAxisListV3];

// 全局轴体库本地持久化键名 (确保离线与重启后 253 款全量轴体库稳固不丢失)
const SPARKLINK_FULL_AXES_CACHE_KEY = 'SPARKLINK_FULL_AXES_DATABASE_CACHE_V2';
// 缓存结构版本：每次官方轴体名单/ID 修正（如补入星瞳轴）都要 +1，
// 否则用户本地旧缓存会命中、不会重建，新名单永远不生效
const SPARKLINK_FULL_AXES_CACHE_VERSION = 5;

// * 云端自动同步总开关（测试阶段默认关闭）
//   需求：在进入更新页面并手动触发更新之前，云端（Gitee / 官网 API）数据不得自动覆盖本地数据库。
//   本地可能因键盘配置、轴体手动修正、导入其他数据而与云端不一致，测试完成后再通过发布工具发布。
//   - 连接键盘时不再自动调 loadAxisListV3 拉取官网轴体库
//   - 只有用户手动点击「在线更新数据库」或「同步云端轴体库」才允许覆盖本地
export const CLOUD_AUTO_SYNC_ENABLED = false;

// 核心出厂与推荐磁轴校准 SKU (针对不同键盘部署原生出厂轴体，公模/客制化默认搭载磁玉 Pro)
const RAW_PRIMARY_AXES = [
  {
    id: 788,
    hardwareAxisId: 788,
    axisV2Id: 12608,
    axisRangeMax: 3550,
    axisCoefficient: 18600,
    name: '天际线轴',
    shortName: '天际线',
    brand: '其它品牌',
    maxTravel: 3.55,
    driveRange: 3.35,
    deadzone: 0.20,
    color: '#4dd1f9',
    badge: '高导光柱',
    recommendedAP: 0.35,
    description: '天际线磁轴，高导光柱，极速回弹，3.55mm 黄金行程 (官方 V3 归类于其它客制化兼容轴)。',
  },
  {
    id: 1219,
    hardwareAxisId: 1219,
    axisV2Id: 19504,
    axisRangeMax: 3600,
    axisCoefficient: 19456,
    name: '库里南轴',
    shortName: '库里南',
    brand: '江湾 (Everglide)',
    maxTravel: 3.60,
    driveRange: 3.40,
    deadzone: 0.20,
    color: '#eaeaea',
    badge: '江湾原厂自研',
    recommendedAP: 0.40,
    description: '江湾原厂自研库里南磁轴 (江湾唯一原厂自制旗舰磁轴)，双轨超顺滑，HiFi 敲击音。',
  },
  {
    id: 1002,
    hardwareAxisId: 102,
    axisV2Id: 1632,
    axisRangeMax: 3450,
    axisCoefficient: 20000,
    name: '神马轴',
    shortName: '神马',
    brand: '正牌科电 (TTC)',
    maxTravel: 3.45,
    driveRange: 3.25,
    deadzone: 0.20,
    color: '#2563eb',
    badge: 'TTC原厂标配',
    recommendedAP: 0.35,
    description: 'TTC 正牌科电神马磁轴 (VICTKONG DV63 原厂出厂标配)，初始高磁通，手感清脆顺滑，支持 0.001mm 极限响应。',
  },
  {
    id: 258,
    hardwareAxisId: 258,
    axisV2Id: 4128,
    axisRangeMax: 3390,
    axisCoefficient: 20000,
    name: '磁玉 Pro',
    shortName: '磁玉Pro',
    brand: '佳达隆 (GATERON)',
    maxTravel: 3.39,
    driveRange: 3.30,
    deadzone: 0.20,
    color: '#70cb9a',
    badge: '佳达隆标配',
    recommendedAP: 0.40,
    description: '佳达隆原厂磁玉 Pro 磁轴，双轨结构，高透光上盖，顺滑低抖，出色的 HiFi 声音表现。',
  },
  {
    id: 1003,
    hardwareAxisId: 258,
    axisV2Id: 4128,
    axisRangeMax: 3390,
    axisCoefficient: 20000,
    name: '磁玉 Pro 超竞版',
    shortName: '磁玉超竞',
    brand: '佳达隆 (GATERON)',
    maxTravel: 3.39,
    driveRange: 3.30,
    deadzone: 0.20,
    color: '#3b82f6',
    badge: '超竞特调',
    recommendedAP: 0.35,
    description: '佳达隆特调定制超竞版磁轴，双轨结构，高频电竞调校，极速触发。',
  },
  {
    id: 257,
    hardwareAxisId: 257,
    axisV2Id: 4112,
    axisRangeMax: 3430,
    axisCoefficient: 22800,
    name: '磁玉轴',
    shortName: '磁玉',
    brand: '佳达隆 (GATERON)',
    maxTravel: 3.43,
    driveRange: 3.30,
    deadzone: 0.20,
    color: '#a04444',
    badge: '经典HiFi',
    recommendedAP: 0.40,
    description: '全POM材质，顺滑度极高，经典声音表现。',
  },
  {
    id: 259,
    hardwareAxisId: 259,
    axisV2Id: 4144,
    axisRangeMax: 3400,
    axisCoefficient: 19000,
    name: '磁玉 Gaming',
    shortName: '磁玉Gaming',
    brand: '佳达隆 (GATERON)',
    maxTravel: 3.40,
    driveRange: 3.30,
    deadzone: 0.20,
    color: '#a7e1d6',
    badge: '电竞强化',
    recommendedAP: 0.35,
    description: '聚光大通孔，触发行程短，回弹跟手迅速。',
  },
  {
    id: 3,
    hardwareAxisId: 3,
    axisV2Id: 48,
    axisRangeMax: 3500,
    axisCoefficient: 20000,
    name: 'TTC 万磁王',
    shortName: '万磁王',
    brand: 'TTC',
    maxTravel: 3.50,
    driveRange: 3.30,
    deadzone: 0.20,
    color: '#5f3873',
    badge: '极速响应',
    recommendedAP: 0.30,
    description: '聚光镜大通孔设计，初始磁通量高，RT 响应极佳。',
  },
  {
    id: 2,
    hardwareAxisId: 2,
    axisV2Id: 32,
    axisRangeMax: 3400,
    axisCoefficient: 20000,
    name: 'TTC 万磁王 RGB',
    shortName: '万磁王RGB',
    brand: 'TTC',
    maxTravel: 3.40,
    driveRange: 3.30,
    deadzone: 0.20,
    color: '#a04444',
    badge: 'RGB聚光',
    recommendedAP: 0.30,
    description: '全透聚光柱设计，灯光效果拔群。',
  },
  {
    id: 8,
    hardwareAxisId: 8,
    axisV2Id: 128,
    axisRangeMax: 4000,
    axisCoefficient: 20000,
    name: '佳达隆双轨磁白轴',
    shortName: '双轨磁白',
    brand: '佳达隆 (GATERON)',
    maxTravel: 4.00,
    driveRange: 3.80,
    deadzone: 0.20,
    color: '#c45353',
    badge: '经典电竞',
    recommendedAP: 0.35,
    description: '双轨导向结构，4.0mm 舒适触发行程，手感顺滑。',
  },
];

export const PRIMARY_AXES = RAW_PRIMARY_AXES.map((a) => ({
  ...a,
  travel: a.maxTravel,
  isOfficial: true,
  verified: true,
}));

// 向后兼容 DV63 引用
export const DV63_PRIMARY_AXES = PRIMARY_AXES;

/**
 * 依据连接的键盘机型精准匹配对应的出厂默认轴体（联网实测核准）：
 * 1. AE64-MAX (江湾) -> 天际线轴 (3.55mm 江湾原厂出厂标配，axisV2Id: 12608)
 * 2. VICTKONG DV63 -> 神马轴 (3.45mm 原厂出厂标配)
 * 3. ES68 (前行者破晓) -> 佳达隆磁玉 Pro 超竞版 (3.50mm 官方特调定制超竞版出厂标配)
 * 4. 公模键盘 / 客制化 PCB -> 默认天际线轴或磁玉 Pro
 */
export function getDefaultAxisForProfile(profile) {
  const pId = (profile?.id || '').toLowerCase();
  const model = (profile?.model || '').toLowerCase();
  const defName = profile?.defaultAxis;
  if (defName) {
    const matched = PRIMARY_AXES.find(a => a.name === defName);
    if (matched) return matched;
  }
  if (pId.includes('ae64') || model.includes('ae64') || pId.includes('jiangwan') || model.includes('jiangwan')) {
    return PRIMARY_AXES.find(a => a.name === '库里南轴') || PRIMARY_AXES[1];
  }
  if (pId === 'dv63' || model.includes('dv63')) {
    return PRIMARY_AXES.find(a => a.name === '神马轴') || PRIMARY_AXES[2];
  }
  if (pId === 'es68' || model.includes('es68')) {
    return PRIMARY_AXES.find(a => a.name === '磁玉 Pro 超竞版') || PRIMARY_AXES[3];
  }
  return PRIMARY_AXES.find(a => a.name === '库里南轴') || PRIMARY_AXES.find(a => a.name === '磁玉 Pro') || PRIMARY_AXES[0];
}

// 规范化轴体归一化名称（去除空格、大小写、后缀“轴”，用于精准去重）
export function getAxisCanonicalKey(name) {
  if (!name) return '';
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    // * 关键：软件内曾把云端「星瞳轴」写成「星瞳磁轴」，两者必须归一为同一款轴体。
    //   否则库里会同时存在两个条目：官方「星瞳轴」(axis_id 133 / axisV2Id 2128) 与
    //   自造「星瞳磁轴」(id 1025 / axisV2Id 16400)。用户选到自造条目写进硬件后，
    //   官网按 133/2128 反查不到，就表现为「星瞳磁轴 官网显示为空、无法设置」。
    .replace(/磁轴$/, '')
    .replace(/轴$/, '');
}

/**
 * 安全为 HEX 色值注入透明度生成合法 CSS rgba 字符串
 */
export function colorWithAlpha(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) {
    return hex || 'transparent';
  }
  let c = hex.slice(1);
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  if (c.length === 8) c = c.slice(0, 6);
  if (c.length !== 6) return hex;
  const num = parseInt(c, 16);
  if (isNaN(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * 转换 HEX 颜色明度，保证亮色模式下在白底上的清晰对比度与可读性
 */
export function adjustColorForLightMode(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  if (c.length === 8) c = c.slice(0, 6);
  if (c.length !== 6) return hex;
  const num = parseInt(c, 16);
  if (isNaN(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;

  const a = [r, g, b].map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  const lum = a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;

  if (lum > 0.45) {
    const factor = 0.55;
    const nr = Math.round(r * factor);
    const ng = Math.round(g * factor);
    const nb = Math.round(b * factor);
    return '#' + [nr, ng, nb].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  return hex;
}

/**
 * 动态提取指定轴体的官方专属主题色（Theme Color）
 * 与下方轴体卡片行程圆点、3D 轴体图标完全严格一一对齐
 * 
 * @param {string} axisName - 轴体名称（如 '玄武轴(全润)', '磁玉 POM', '库里南轴', '花火轴'）
 * @param {Array} candidateList - 候选轴体列表 (如组件传来的 axisList / allAxes)
 * @param {boolean} isDarkMode - 是否为深色模式 (默认 true)
 * @returns {string} HEX 颜色字符串 (如 '#4dfb32')
 */
export function getAxisThemeColor(axisName, candidateList = null, isDarkMode = true) {
  if (!axisName) return '#3b82f6';
  const cleanName = String(axisName).trim();
  const cleanTarget = cleanName.toLowerCase().replace(/\s+/g, '');
  const targetCanonical = getAxisCanonicalKey(cleanName);
  const targetNorm = targetCanonical.replace(/[()（）]/g, '');

  let foundColor = null;

  // 1. 优先从候选轴体列表 (如当前已加载的 axisList / allAxes) 中匹配
  if (Array.isArray(candidateList) && candidateList.length > 0) {
    // 1.1 严格名称全等 (忽略空格与大小写)
    let m = candidateList.find(a => a && (a.name || '').toLowerCase().replace(/\s+/g, '') === cleanTarget);
    // 1.2 Canonical 匹配
    if (!m) m = candidateList.find(a => a && getAxisCanonicalKey(a.name) === targetCanonical);
    // 1.3 去括号润滑标识匹配
    if (!m) m = candidateList.find(a => a && getAxisCanonicalKey(a.name).replace(/[()（）]/g, '') === targetNorm);
    // 1.4 包含模糊匹配 (优先取长度最接近项)
    if (!m) {
      const candidates = candidateList.filter(a => {
        if (!a || !a.name) return false;
        const norm = getAxisCanonicalKey(a.name).replace(/[()（）]/g, '');
        return norm.includes(targetNorm) || targetNorm.includes(norm);
      });
      if (candidates.length > 0) {
        candidates.sort((a, b) => Math.abs(a.name.length - cleanName.length) - Math.abs(b.name.length - cleanName.length));
        m = candidates[0];
      }
    }
    if (m && (m.color || m.axis_color)) {
      foundColor = m.color || m.axis_color;
    }
  }

  // 2. 查 OFFICIAL_V3_CATALOGS (ae64AxisListV3 + babaoAxisListV3 官方 97 款真实核准库)
  if (!foundColor) {
    const allCatalogItems = [];
    for (const cat of OFFICIAL_V3_CATALOGS) {
      if (!cat.list) continue;
      for (const item of cat.list) {
        if (item && item.axis_name && item.axis_color) {
          allCatalogItems.push(item);
        }
      }
    }

    // 2.1 严格名称匹配
    let catMatched = allCatalogItems.find(it => (it.axis_name || '').toLowerCase().replace(/\s+/g, '') === cleanTarget);
    // 2.2 Canonical 匹配
    if (!catMatched) catMatched = allCatalogItems.find(it => getAxisCanonicalKey(it.axis_name) === targetCanonical);
    // 2.3 去括号匹配
    if (!catMatched) catMatched = allCatalogItems.find(it => getAxisCanonicalKey(it.axis_name).replace(/[()（）]/g, '') === targetNorm);
    // 2.4 模糊重合匹配
    if (!catMatched) {
      const matches = allCatalogItems.filter(it => {
        const itNorm = getAxisCanonicalKey(it.axis_name).replace(/[()（）]/g, '');
        return itNorm.includes(targetNorm) || targetNorm.includes(itNorm);
      });
      if (matches.length > 0) {
        matches.sort((a, b) => Math.abs(a.axis_name.length - cleanName.length) - Math.abs(b.axis_name.length - cleanName.length));
        catMatched = matches[0];
      }
    }

    if (catMatched && catMatched.axis_color) {
      foundColor = catMatched.axis_color;
    }
  }

  // 3. 查 PRIMARY_AXES 出厂推荐 SKU
  if (!foundColor) {
    let pMatch = PRIMARY_AXES.find(p => (p.name || '').toLowerCase().replace(/\s+/g, '') === cleanTarget);
    if (!pMatch) pMatch = PRIMARY_AXES.find(p => getAxisCanonicalKey(p.name) === targetCanonical);
    if (!pMatch) pMatch = PRIMARY_AXES.find(p => getAxisCanonicalKey(p.name).replace(/[()（）]/g, '') === targetNorm);
    if (pMatch && pMatch.color) {
      foundColor = pMatch.color;
    }
  }

  // 4. 兜底与格式校验
  if (!foundColor || foundColor === '#ffffff' || foundColor === '#fff') {
    foundColor = '#3b82f6';
  }
  if (!foundColor.startsWith('#')) {
    foundColor = '#' + foundColor;
  }

  // 5. 浅色模式对比度调优
  if (!isDarkMode) {
    foundColor = adjustColorForLightMode(foundColor);
  }

  return foundColor;
}

// 已知品牌修正表
// 官方 V3 接口是按「分类」下发品牌的，个别轴体被同时挂在多个分类下（如星瞳轴在佳达隆与其它各一份），
// 落到哪条取决于返回顺序，结果就是品牌显示错误。这里按轴体名做最终裁定，优先级高于分类推断。
const AXIS_BRAND_OVERRIDES = {
  '星瞳': '环诺 (Huano)',
  // 库里南轴是江湾原厂唯一自研旗舰轴；无缺（Wuque）那条同名轴曾把品牌覆盖成 WuqueStudio，
  // 导致 Su66 等江湾机型在轴体设置里显示「库里南 / WuqueStudio」，与官网（江湾）不一致。
  '库里南': '江湾 (Everglide)',
};

export function resolveAxisBrand(name, fallback) {
  const key = getAxisCanonicalKey(name);
  return AXIS_BRAND_OVERRIDES[key] || fallback;
}

export const AXIS_BRAND_OVERRIDE_TABLE = AXIS_BRAND_OVERRIDES;

/**
 * 依据硬件底层上报的电气性能结构实时解密真实轴体：
 * 实测：AE64-MAX 固件返回板载 axisV2Id
 * 对应官网 V3 轴体库:
 * 江湾原厂自研轴体: 库里南轴 (axisV2Id: 19504, 3.60mm, 江湾唯一原厂自制旗舰磁轴)
 * 佳达隆磁玉轴: axisV2Id: 4112, axisRangeMax: 3430, axisCoefficient: 22800
 * 佳达隆磁玉Pro: axisV2Id: 4128, axisRangeMax: 3390, axisCoefficient: 20000
 * 佳达隆磁玉Gaming: axisV2Id: 4144, axisRangeMax: 3400, axisCoefficient: 20000
 * TTC 正牌科电万磁王: axisV2Id: 8208, axisRangeMax: 3420, axisCoefficient: 20000
 * 天际线轴: axisV2Id: 12608, axisRangeMax: 3550, axisCoefficient: 18600
 */
export function hasExplicitHardwareAxis(perf) {
  if (!perf) return false;
  const v2Id = Number(perf.axisV2Id);
  if (v2Id && v2Id > 0) return true;
  if (perf.axis !== undefined && perf.axis !== null && Number(perf.axis) > 0) return true;
  return false;
}

export function resolveAxisByHardwarePerf(perf, profile, candidateList = null, defaultFallback = null) {
  if (!perf) return defaultFallback || getDefaultAxisForProfile(profile);

  const localList = Array.isArray(candidateList) && candidateList.length > 0 ? candidateList : PRIMARY_AXES;
  // 建立分级查找链：优先当前机型适配库，若未命中则自动穿透至官方全量 293 款鉴权总库，绝不把合法轴体误当未知轴体丢弃！
  const rawGlobal = Array.isArray(axisService?.axes) && axisService.axes.length > 0 ? axisService.axes : cachedAxes;
  const globalList = Array.isArray(rawGlobal) ? rawGlobal : (rawGlobal?.axes || []);
  const searchPools = [localList, globalList];

  // 1. 优先根据硬件上报的真实 axisV2Id 精准匹配
  const v2Id = Number(perf.axisV2Id);
  if (v2Id && v2Id > 0) {
    for (const pool of searchPools) {
      if (!Array.isArray(pool)) continue;
      if (v2Id === 19504) {
        const match = pool.find(a => a.name === '库里南轴');
        if (match) return match;
      }
      if (v2Id === 4112) {
        const match = pool.find(a => a.name === '磁玉轴');
        if (match) return match;
      }
      if (v2Id === 4128) {
        const match = pool.find(a => a.name === '磁玉 Pro' || a.name === '磁玉Pro');
        if (match) return match;
      }
      if (v2Id === 4144) {
        const match = pool.find(a => a.name === '磁玉 Gaming' || a.name === '磁玉Gaming');
        if (match) return match;
      }
      if (v2Id === 8208) {
        const match = pool.find(a => a.name === '万磁王');
        if (match) return match;
      }
      if (v2Id === 12608 || v2Id === 13472) {
        const match = pool.find(a => a.name === '天际线轴');
        if (match) return match;
      }
      if (v2Id === 13536) {
        const match = pool.find(a => a.name === '极磁轴');
        if (match) return match;
      }
      if (v2Id === 12336) {
        const match = pool.find(a => a.name === '八宝轴α' || a.name === '八宝轴 a');
        if (match) return match;
      }
      const foundV2 = pool.find(a => Number(a.axisV2Id) === v2Id);
      if (foundV2) return foundV2;

      const baseId = Math.floor(v2Id / 16);
      const foundById = pool.find(a => Number(a.id) === baseId || Number(a.hardwareAxisId) === baseId);
      if (foundById) return foundById;
    }
  }

  // 2. 根据硬件 axis id 匹配 (v1 模式)
  if (perf.axis !== undefined && perf.axis !== null && perf.axis > 0) {
    for (const pool of searchPools) {
      if (!Array.isArray(pool)) continue;
      const foundAxis = pool.find(a => a.hardwareAxisId === perf.axis || a.id === perf.axis);
      if (foundAxis) return foundAxis;
    }
  }

  // 3. 回退到默认轴体 (优先使用传入的当前键盘主轴体，其次机型出厂默认)
  return defaultFallback || getDefaultAxisForProfile(profile);
}

class AxisService {
  constructor() {
    this.axes = [...PRIMARY_AXES];
    this.deviceBoundAxes = []; // 当前键盘官方绑定的轴体库
    this.isLoaded = false;
    this.isLoading = false;
    this.activeAxis = PRIMARY_AXES[0];

    // 1. 优先尝试从本地全量持久化缓存恢复 (确保导入或 OTA 更新的 291 款全量总库稳固保留)
    const hasCache = this.loadFullAxesCache();
    if (hasCache) {
      // 老缓存里可能残留「星瞳磁轴 / 星瞳轴」这类同款不同名的重复条目，启动时统一归并
      this.dedupeAxesLibrary();
    }
    if (!hasCache || this.axes.length < 250) {
      // 2. 默认以官方 V3 认证库为电气基准 + 融合官方全量 291 款 cachedAxes 底座
      this.rebuildAxes(OFFICIAL_V3_CATALOGS, cachedAxes);
    } else {
      // * 缓存命中时，仍然用「最新源码里的官方数据」做一次校正合并：
      //   之前靠手动 +1 缓存版本号太脆弱，改完 ae64AxisListV3 / officialAxisCache 忘了升级版本，
      //   旧缓存就一直命中、新名单/新品牌/新 ID 永远不生效（星瞳轴反复查不到的直接原因）。
      //   这里每次启动都把官方 V3 名单 + cachedAxes 的最新条目 upsert 进缓存，缺则补、错则纠。
      this.reconcileCacheWithOfficial();
    }
    if (this.axes.length > 0) {
      this.activeAxis = this.axes[0];
    }
    // 每次启动按「品牌修正表」校正一次，历史缓存里的错误品牌也会被改正
    this.applyBrandOverrides();
  }

  // 把「最新源码官方数据」合并进已命中的缓存：补缺失条目、纠正同名但 ID/品牌错误的条目。
  // 用户在后台手工编辑过的条目（_brandManual / _officialUpgraded 且 axisV2Id 已被用户改过）不被覆盖。
  reconcileCacheWithOfficial() {
    if (!Array.isArray(this.axes)) return 0;
    let changed = 0;

    // 1. 官方 V3 名单（含最新补入的星瞳轴等）逐条校正
    OFFICIAL_V3_CATALOGS.forEach((cat) => {
      (cat?.list || []).forEach((raw) => {
        if (!raw || raw.axis_id === undefined) return;
        const detail = raw.aixsDetail?.[0] || {};
        const officialId = Number(raw.axis_id);
        const officialV2 = Number(detail.axis_id || (officialId << 4));
        const k = getAxisCanonicalKey(raw.axis_name);
        const idx = this.axes.findIndex((a) => getAxisCanonicalKey(a.name) === k);
        if (idx < 0) {
          // 缓存里完全没有这个轴体 → 用官方数据补一条
          const item = this._buildAxisFromRaw(raw, cat, detail, detail.axis_id !== undefined);
          this.axes.push(item);
          changed += 1;
          return;
        }
        const exist = this.axes[idx];
        // 用户手工改过（品牌或 ID 被用户显式指定）→ 不覆盖
        if (exist._brandManual || exist._localEdited) return;
        const needFix =
          (officialId && Number(exist.id) !== officialId) ||
          (officialV2 && Number(exist.axisV2Id) !== officialV2) ||
          (exist.brand && !exist.brand.includes('环诺') && raw.axis_name && AXIS_BRAND_OVERRIDES[getAxisCanonicalKey(raw.axis_name)]);
        if (needFix) {
          Object.assign(exist, {
            id: officialId,
            hardwareAxisId: officialId,
            axisV2Id: officialV2,
            axisRangeMax: Number(detail.axis_range_max || exist.axisRangeMax || 3600),
            axisCoefficient: Number(detail.axis_coefficient || exist.axisCoefficient || 20000),
            name: raw.axis_name,
            shortName: raw.axis_name,
            _officialUpgraded: true,
          });
          changed += 1;
        }
      });
    });

    // 2. 官方全量缓存（cachedAxes 293 款）同样校正 ID
    cachedAxes.forEach((raw) => {
      const name = raw.name || raw.axis_name;
      if (!name) return;
      const k = getAxisCanonicalKey(name);
      const idx = this.axes.findIndex((a) => getAxisCanonicalKey(a.name) === k);
      if (idx < 0) return;
      const exist = this.axes[idx];
      if (exist._brandManual || exist._localEdited) return;
      if (raw.id && Number(exist.id) !== Number(raw.id)) {
        exist.id = Number(raw.id);
        exist.hardwareAxisId = Number(raw.hardwareAxisId || raw.id);
        exist.axisV2Id = Number(raw.axisV2Id || (raw.id << 4));
        changed += 1;
      }
    });

    // 3. 内置原厂轴体强制对齐：这类轴体只有一家原厂（如江湾库里南轴），
    //    历史版本曾被别家同名轴污染（品牌被改成 WuqueStudio、行程被改成 3.534），必须按内置权威数据拉回。
    PRIMARY_AXES.forEach((official) => {
      if (!official || !official.name) return;
      // * 只对齐「江湾原厂自研轴」（如库里南轴）：这类轴体无同名竞品，内置数据权威。
      //   佳达隆 / TTC 等第三方的内置常量与云端实测存在细微出入（如磁玉Pro 内置 3.39 / 云端 3.30），
      //   若一并强制对齐会把云端更准确的数据改错。
      if (!String(official.brand || '').includes('江湾')) return;
      const ianchor = getAxisCanonicalKey(official.name);
      const idx = this.axes.findIndex((a) => getAxisCanonicalKey(a.name) === ianchor);
      if (idx < 0) return;
      const exist = this.axes[idx];
      if (exist._brandManual || exist._localEdited) return; // 用户手工改过的不动
      // 品牌比较忽略大小写与空格，避免「佳达隆 (Gateron)」和「佳达隆 (GATERON)」这种写法差异触发无谓改写
      const norm = (v) => String(v || '').toLowerCase().replace(/\s+/g, '');
      const wrongBrand = norm(exist.brand) !== norm(official.brand);
      const wrongTravel = Math.abs(Number(exist.travel || 0) - Number(official.travel || 0)) > 0.02;
      const wrongId = Number(exist.axisV2Id) !== Number(official.axisV2Id);
      if (wrongBrand || wrongTravel || wrongId) {
        Object.assign(exist, {
          name: official.name,
          shortName: official.shortName || official.name,
          brand: official.brand,
          typeName: official.brand.includes('江湾') ? '江湾' : exist.typeName,
          id: official.id,
          hardwareAxisId: official.id,
          axisV2Id: official.axisV2Id,
          axisRangeMax: Math.round((official.travel || 0) * 1000),
          maxTravel: official.travel,
          travel: official.travel,
        });
        changed += 1;
      }
    });

    if (changed > 0) {
      this.saveFullAxesCache();
      console.log(`[AxisService] 启动校正缓存 ${changed} 处（官方数据对齐），当前 ${this.axes.length} 款`);
    }
    return changed;
  }

  // 按 AXIS_BRAND_OVERRIDES 校正品牌（用户在后台手工指定过品牌的条目不动）
  applyBrandOverrides() {
    if (!Array.isArray(this.axes)) return 0;
    let changed = 0;
    this.axes.forEach((a) => {
      if (!a || a._brandManual) return;
      const target = resolveAxisBrand(a.name, null);
      if (target && a.brand !== target) {
        a.brand = target;
        changed += 1;
      }
    });
    if (changed > 0) {
      this.saveFullAxesCache();
      console.log(`[AxisService] 已按品牌修正表校正 ${changed} 款轴体品牌`);
    }
    return changed;
  }

  // 归并同款轴体（归一化名称相同即视为同一颗），优先保留带官方 axisV2Id 的那条
  dedupeAxesLibrary() {
    if (!Array.isArray(this.axes) || this.axes.length === 0) return;
    const byKey = new Map();
    const out = [];
    this.axes.forEach((a) => {
      if (!a || !a.name) return;
      const k = getAxisCanonicalKey(a.name);
      if (!k) { out.push(a); return; }
      const prev = byKey.get(k);
      if (!prev) {
        byKey.set(k, a);
        out.push(a);
        return;
      }
      const prevHasV2 = Number(prev.axisV2Id) > 0;
      const curHasV2 = Number(a.axisV2Id) > 0;
      // 旧条目没有官方 V2 标识、新条目有 → 用新条目替换，避免自造 ID 一直留在库里
      if (!prevHasV2 && curHasV2) {
        const idx = out.indexOf(prev);
        if (idx >= 0) out[idx] = a;
        byKey.set(k, a);
      }
    });
    this.axes = out;
  }

  // 持久化当前全局全量轴体库至 LocalStorage (稳固存储)
  saveFullAxesCache() {
    try {
      if (typeof window !== 'undefined' && window.localStorage && Array.isArray(this.axes) && this.axes.length > 0) {
        window.localStorage.setItem(SPARKLINK_FULL_AXES_CACHE_KEY, JSON.stringify({
          v: SPARKLINK_FULL_AXES_CACHE_VERSION,
          axes: this.axes,
        }));
        window.dispatchEvent(new CustomEvent('sparklink-axes-updated', { detail: { count: this.axes.length } }));
      }
    } catch (e) {
      console.warn('[AxisService] 持久化全量轴体缓存失败:', e);
    }
  }

  // 从本地 LocalStorage 恢复全量轴体库 (必须 >= 250款才视为有效全量库，绝不采纳 74款碎片缓存)
  loadFullAxesCache() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(SPARKLINK_FULL_AXES_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          // 兼容旧格式（纯数组）与新格式（{v, axes}）；版本不一致时强制重建，避免旧名单残留
          const arr = Array.isArray(parsed) ? parsed : parsed.axes;
          const ver = Array.isArray(parsed) ? 0 : (parsed.v || 0);
          if (ver !== SPARKLINK_FULL_AXES_CACHE_VERSION) {
            console.log(`[AxisService] 轴体缓存版本 ${ver} 已过期（当前 ${SPARKLINK_FULL_AXES_CACHE_VERSION}），将重建官方轴体库`);
            return false;
          }
          if (Array.isArray(arr) && arr.length >= 250) {
            this.axes = arr;
            return true;
          }
        }
      }
    } catch (e) {
      console.warn('[AxisService] 读取全量轴体缓存失败:', e);
    }
    return false;
  }

  resolveAxisByHardwarePerf(perf, profile) {
    return resolveAxisByHardwarePerf(perf, profile, this.axes);
  }

  // 核心官方轴体重构器：以官方全量 V3 认证库 + 官方全量 253 款认证库为严格鉴权基准
  // 品牌精确划分：江湾、无缺、佳达隆、正牌科电、狼蛛、环诺、客制化方案等
  // 每款轴体均包含官方真实 axis_range_max 行程与 axis_coefficient 磁通量电气参数
  rebuildAxes(v3Categories = OFFICIAL_V3_CATALOGS, cloudList = cachedAxes) {
    const unifiedList = [];
    const seenKeys = new Map();

    // 1. 优先融入官方 V3 分类轴体库 (优先保留官方 aixsDetail 真实电气参数与分类)
    if (Array.isArray(v3Categories)) {
      v3Categories.forEach((cat) => {
        if (!Array.isArray(cat?.list)) return;
        cat.list.forEach((raw) => {
          if (!raw || raw.axis_id === undefined) return;
          const k = getAxisCanonicalKey(raw.axis_name);
          if (seenKeys.has(k)) return; // 严格按归一化键去重，杜绝不同库之间轴体重复混入

          const detail = raw.aixsDetail?.[0] || {};
          const detailId = detail.axis_id ?? (Number(raw.axis_id) << 4);
          const rangeMax = Number(detail.axis_range_max || raw.axis_range_max || 3550);
          const coeff = Number(detail.axis_coefficient || 20000);
          const maxTravel = Number((rangeMax / 1000).toFixed(2));
          const driveRange = Number((Math.max(1000, rangeMax - 200) / 1000).toFixed(2));
          const imgUrl = raw.image_url && raw.image_url !== '#' ? raw.image_url : null;
          const brandName = cat.type_name === '江湾' ? '江湾 (Everglide)'
            : (cat.type_name === 'WuqueStudio' || cat.type_name === '无缺' ? 'Wuque Studio (无缺)'
            : (cat.type_name === '佳达隆' ? '佳达隆 (Gateron)'
            : (cat.type_name === '正牌科电' ? '正牌科电 (TTC)'
            : (cat.type_name === '冠泰' ? '冠泰 (Guantai)'
            : (cat.type_name === '环诺' ? '环诺 (Huano)'
            : (cat.type_name === '其它' ? '其它品牌'
            : (cat.type_name || raw.brand || '星闪校准')))))));

          const badge = brandName.includes('江湾') ? '江湾原厂自研'
            : (brandName.includes('Wuque') || brandName.includes('无缺') ? '无缺自研'
            : (brandName.includes('TTC') || brandName.includes('正牌科电') ? 'TTC原厂'
            : (brandName.includes('佳达隆') ? '佳达隆原厂'
            : (brandName.includes('冠泰') ? '冠泰原厂'
            : (brandName.includes('环诺') ? '环诺原厂' : '')))));

          const newItem = {
            id: Number(raw.axis_id),
            hardwareAxisId: Number(raw.axis_id),
            axisV2Id: detailId,
            axisRangeMax: rangeMax,
            axisCoefficient: coeff,
            name: raw.axis_name,
            shortName: raw.axis_name,
            brand: resolveAxisBrand(raw.axis_name, brandName),
            typeName: cat.type_name,
            type_name: cat.type_name,
            maxTravel,
            travel: maxTravel,
            driveRange,
            deadzone: 0.20,
            color: raw.axis_color ? (raw.axis_color.startsWith('#') ? raw.axis_color : '#' + raw.axis_color) : '#4dd1f9',
            imageUrl: imgUrl,
            badge,
            recommendedAP: 0.35,
            isOfficial: true,
            verified: true,
            description: `${brandName} ${raw.axis_name} 磁轴，行程 ${maxTravel}mm (官方 V3 校准)`
          };

          // 匹配 PRIMARY_AXES 中出厂定制的增强描述或推荐 AP
          const primaryMatch = PRIMARY_AXES.find(p => getAxisCanonicalKey(p.name) === k);
          if (primaryMatch) {
            newItem.badge = primaryMatch.badge || newItem.badge;
            newItem.recommendedAP = primaryMatch.recommendedAP || newItem.recommendedAP;
            if (primaryMatch.description) newItem.description = primaryMatch.description;
            if (primaryMatch.color) newItem.color = primaryMatch.color;
          }

          seenKeys.set(k, newItem);
          unifiedList.push(newItem);
        });
      });
    }

    // 2. 融入全量认证轴体池 (补齐 253 款官方与认证磁轴库全集)
    const extraList = Array.isArray(cloudList) && cloudList.length > 0 ? cloudList : cachedAxes;
    if (Array.isArray(extraList) && extraList.length > 0) {
      extraList.forEach((raw) => {
        if (!raw) return;
        const rawName = raw.axis_name || raw.name;
        if (!rawName) return;
        const k = getAxisCanonicalKey(rawName);
        const imgUrl = raw.image_url || raw.imageUrl || null;

        if (seenKeys.has(k)) {
          const existing = seenKeys.get(k);
          if (!existing.imageUrl && imgUrl && imgUrl !== '#') existing.imageUrl = imgUrl;
        } else {
          const id = Number(raw.axis_id || raw.id || raw.hardwareAxisId || (seenKeys.size + 1));
          const maxTravel = parseFloat(raw.travel || raw.maxTravel || raw.doctrine_range_left || raw.drive_range || 3.50);
          const driveRange = parseFloat(raw.driveRange || raw.drive_range || raw.doctrine_range_left || (maxTravel - 0.20));
          const deadzone = parseFloat(raw.deadzone || raw.doctrine_range_right || 0.20);
          const safeTravel = maxTravel > 0 ? maxTravel : 3.50;
          const brand = resolveAxisBrand(rawName, raw.brand || raw.factory_name || '客制化/其它品牌');
          const newItem = {
            id,
            hardwareAxisId: Number(raw.hardwareAxisId || raw.axisId || id),
            axisV2Id: Number(raw.axisV2Id || (id << 4)),
            axisRangeMax: Math.round(safeTravel * 1000),
            axisCoefficient: Number(raw.axisCoefficient || 20000),
            name: rawName,
            shortName: raw.shortName || rawName,
            brand,
            maxTravel: safeTravel,
            travel: safeTravel,
            driveRange: driveRange > 0 ? driveRange : safeTravel,
            deadzone,
            color: raw.color || (raw.axis_color ? (raw.axis_color.startsWith('#') ? raw.axis_color : '#' + raw.axis_color) : '#2563eb'),
            imageUrl: imgUrl && imgUrl !== '#' ? imgUrl : null,
            badge: raw.badge || '星闪认证',
            recommendedAP: parseFloat(raw.recommendedAP || 0.35),
            description: raw.description || `${brand} ${rawName} 磁轴，行程 ${safeTravel}mm`,
            isOfficial: true,
            verified: true,
          };
          seenKeys.set(k, newItem);
          unifiedList.push(newItem);
        }
      });
    }

    this.axes = unifiedList;
    this.saveFullAxesCache();
    return this.axes;
  }

  // 将 V3 分类格式解析为统一轴体数组
  parseCategoriesToAxes(v3Categories) {
    if (!Array.isArray(v3Categories)) return [];
    const list = [];
    const seen = new Map(); // canonical key -> index in list
    v3Categories.forEach((cat) => {
      if (!Array.isArray(cat?.list)) return;
      cat.list.forEach((raw) => {
        if (!raw || raw.axis_id === undefined) return;
        const k = getAxisCanonicalKey(raw.axis_name);
        const detail = raw.aixsDetail?.[0] || {};
        const hasDetail = detail.axis_id !== undefined && detail.axis_id !== null;

        // * 云端会把个别轴体（如「星瞳轴」axis_id=133）同时挂在两个分类下返回，
        //   其中一条可能没有 aixsDetail，直接取先到的那条会得到 3550 的兜底行程，
        //   界面上就成了「3.55mm / 其它品牌」。这里改为同款择优：有 aixsDetail 的优先。
        if (seen.has(k)) {
          const exist = list[seen.get(k)];
          if (exist && !exist._hasDetail && hasDetail) {
            exist._hasDetail = true; // 占位，随后被下面整条覆盖
            list[seen.get(k)] = this._buildAxisFromRaw(raw, cat, detail, hasDetail);
          }
          return;
        }
        seen.set(k, list.length);
        list.push(this._buildAxisFromRaw(raw, cat, detail, hasDetail));
      });
    });
    return list;
  }

  // 由官方分类原始节点构建统一轴体对象（parseCategoriesToAxes / rebuildAxes 共用）
  _buildAxisFromRaw(raw, cat, detail = {}, hasDetail = false) {
    const detailId = detail.axis_id ?? (Number(raw.axis_id) << 4);
    const rangeMax = Number(detail.axis_range_max || raw.axis_range_max || 3550);
    const coeff = Number(detail.axis_coefficient || 20000);
    const maxTravel = Number((rangeMax / 1000).toFixed(2));
    const driveRange = Number((Math.max(1000, rangeMax - 200) / 1000).toFixed(2));
    const imgUrl = raw.image_url && raw.image_url !== '#' ? raw.image_url : null;
    const brandName = cat.type_name === '江湾' ? '江湾 (Everglide)'
      : (cat.type_name === 'WuqueStudio' || cat.type_name === '无缺' ? 'Wuque Studio (无缺)'
      : (cat.type_name === '佳达隆' ? '佳达隆 (Gateron)'
      : (cat.type_name === '正牌科电' ? '正牌科电 (TTC)'
      : (cat.type_name || raw.brand || '星闪校准'))));
    const resolvedBrand = resolveAxisBrand(raw.axis_name, brandName);
    // * 品牌被修正表覆盖时（如星瞳 → 环诺，云端却挂在「佳达隆」分类），
    //   分类也同步归到「其它」，避免后台按分类筛选时星瞳错误地出现在「佳达隆」下
    const typeName = (resolvedBrand !== brandName && AXIS_BRAND_OVERRIDES[getAxisCanonicalKey(raw.axis_name)])
      ? '其它'
      : cat.type_name;

    return {
      id: Number(raw.axis_id),
      hardwareAxisId: Number(raw.axis_id),
      axisV2Id: detailId,
      axisRangeMax: rangeMax,
      axisCoefficient: coeff,
      name: raw.axis_name,
      shortName: raw.axis_name,
      brand: resolvedBrand,
      typeName,
      type_name: typeName,
      maxTravel,
      travel: maxTravel,
      driveRange,
      deadzone: 0.20,
      color: raw.axis_color ? (raw.axis_color.startsWith('#') ? raw.axis_color : '#' + raw.axis_color) : '#4dd1f9',
      imageUrl: imgUrl,
      _hasDetail: hasDetail,
      _raw: raw,
      _cat: cat,
      badge: brandName.includes('江湾') ? '江湾原厂自研' : (brandName.includes('无缺') ? '无缺自研' : '官方认证'),
      recommendedAP: 0.35,
      isOfficial: true,
      verified: true,
      description: `${brandName} ${raw.axis_name} 磁轴，行程 ${maxTravel}mm (官方 V3 校准)`,
    };
  }

  // 开发者后台编辑用：按官方 ID/名称 upsert 单款轴体，并立即持久化全量库
  // 返回最终落入库中的轴体对象
  upsertAxisFromEditor({ axisId, axisV2Id, name, brand, axisRangeMax, axisCoefficient, color, imageUrl, travel }) {
    if (!name) return null;
    const k = getAxisCanonicalKey(name);
    const maxTravel = Number(travel) > 0 ? Number(travel) : (Number(axisRangeMax) > 0 ? Number(axisRangeMax) / 1000 : 3.5);
    const patch = {
      id: Number(axisId) || 0,
      hardwareAxisId: Number(axisId) || 0,
      axisV2Id: Number(axisV2Id) || ((Number(axisId) || 0) << 4),
      axisRangeMax: Math.round(maxTravel * 1000),
      axisCoefficient: Number(axisCoefficient) || 20000,
      name,
      shortName: name,
      brand: brand || resolveAxisBrand(name, '星闪认证'),
      _brandManual: !!brand,
      _localEdited: true,
      maxTravel,
      travel: maxTravel,
      driveRange: Number((maxTravel - 0.2).toFixed(2)),
      color: color || '#3b82f6',
      imageUrl: imageUrl && imageUrl !== '#' ? imageUrl : null,
      isOfficial: true,
      verified: true,
      badge: '官方认证',
      description: `${brand || ''} ${name} 磁轴，行程 ${maxTravel}mm`,
      _officialUpgraded: true,
    };
    const idx = this.axes.findIndex((a) => getAxisCanonicalKey(a.name) === k);
    if (idx >= 0) {
      this.axes[idx] = { ...this.axes[idx], ...patch };
    } else {
      this.axes.push(patch);
    }
    this.saveFullAxesCache();
    return idx >= 0 ? this.axes[idx] : patch;
  }

  // 将云端官方轴体并入全库
  // * 旧实现「已存在同款就跳过」，导致历史自造条目（如 星瞳磁轴 1025/16400）永远压着官方数据，
  //   用户在软件里选它写入硬件后，官网按官方 ID（133/2128）反查不到 → 显示为空。
  //   现在改为 upsert：带官方 aixsDetail 的数据可以覆盖旧条目，实现"连上键盘即自动纠正"。
  mergeUniqueIntoFullAxes(newAxes) {
    if (!Array.isArray(newAxes) || newAxes.length === 0) return;
    let added = 0;
    let upgraded = 0;
    newAxes.forEach((na) => {
      if (!na || !na.name) return;
      const k = getAxisCanonicalKey(na.name);
      const idx = this.axes.findIndex((a) => getAxisCanonicalKey(a.name) === k);
      if (idx < 0) {
        this.axes.push(na);
        added += 1;
        return;
      }
      const exist = this.axes[idx];
      // * 用户在后台手工编辑过的轴体（品牌/ID 被显式指定）绝不被云端数据覆盖
      if (exist._localEdited || exist._brandManual) return;
      const incomingOfficial = na._hasDetail === true;
      const alreadyUpgraded = exist._officialUpgraded === true;
      const differs = Number(na.axisV2Id) !== Number(exist.axisV2Id) || na.name !== exist.name;
      if (incomingOfficial && !alreadyUpgraded && differs) {
        Object.assign(exist, {
          id: na.id,
          hardwareAxisId: na.hardwareAxisId,
          axisV2Id: na.axisV2Id,
          axisRangeMax: na.axisRangeMax,
          axisCoefficient: na.axisCoefficient,
          name: na.name,
          shortName: na.shortName,
          brand: na.brand,
          typeName: na.typeName,
          maxTravel: na.maxTravel,
          travel: na.travel,
          driveRange: na.driveRange,
          imageUrl: exist.imageUrl || na.imageUrl,
          description: na.description || exist.description,
          badge: exist.badge && exist.badge !== '自定义标定' ? exist.badge : na.badge,
          type_name: na.typeName || exist.type_name,
          _officialUpgraded: true,
        });
        upgraded += 1;
      }
    });
    if (added > 0 || upgraded > 0) {
      this.saveFullAxesCache();
      console.log(`[AxisService] 轴体总库已更新：新增 ${added} 款，官方数据覆盖纠正 ${upgraded} 款，当前总数: ${this.axes.length}`);
    }
  }

  // 设备专属适配：绑定设备出厂与官方校验专属轴体库，绝不截断或覆盖全局全量总库
  loadAxisListForProfile(profile) {
    if (!this.axes || this.axes.length < 250) {
      this.rebuildAxes(OFFICIAL_V3_CATALOGS, cachedAxes);
    }
    const bound = this.getAxesForProfile(profile);
    this.deviceBoundAxes = bound;
    return this.axes;
  }

  // 获取特定设备推荐的出厂专属轴体子集 (用于下拉筛选，不影响全局轴体库总数)
  getAxesForProfile(profile) {
    if (!profile) return this.axes;
    const pId = (profile?.id || '').toLowerCase();
    const model = (profile?.model || '').toLowerCase();
    const brand = (profile?.brand || '').toLowerCase();

    if (pId.includes('ae64') || model.includes('ae64') || brand.includes('江湾') || brand.includes('everglide')) {
      const ae64Names = new Set();
      ae64AxisListV3.forEach(c => (c.list || []).forEach(sw => ae64Names.add(getAxisCanonicalKey(sw.axis_name))));
      return this.axes.filter(a => ae64Names.has(getAxisCanonicalKey(a.name)));
    } else if (pId.includes('babao') || model.includes('babao') || brand.includes('wuque')) {
      const babaoNames = new Set();
      babaoAxisListV3.forEach(c => (c.list || []).forEach(sw => babaoNames.add(getAxisCanonicalKey(sw.axis_name))));
      return this.axes.filter(a => babaoNames.has(getAxisCanonicalKey(a.name)));
    }
    return this.axes;
  }

  // 获取完整轴体校准列表（严格采用官方全量 291 款认证轴体库 + 本地导入专属轴体库）
  async loadAxisList(profile = null) {
    if (this.isLoaded && this.axes?.length >= 250) return this.axes;
    this.isLoading = true;

    const hasCache = this.loadFullAxesCache();
    if (!hasCache || this.axes.length < 250) {
      this.rebuildAxes(OFFICIAL_V3_CATALOGS, cachedAxes);
    }

    // 加载开发者后台导入的专属离线轴体库
    this.loadImportedCatalogs();
    this.isLoaded = true;
    this.isLoading = false;
    return this.axes;
  }

  // 针对已连接键盘动态拉取官方 V3 分类轴体库 (若键盘提供 boardId / vid / pid)
  async loadAxisListV3({ boardId, vid, pid }, { force = false } = {}) {
    if (!boardId && !vid && !pid) return this.axes;
    // * 云端自动同步总开关：测试阶段默认禁止「连接键盘即自动拉取官网轴体库」，
    //   避免云端数据自动覆盖本地已手动修正的轴体数据。仅手动触发（force=true）才允许联网。
    if (!CLOUD_AUTO_SYNC_ENABLED && !force) {
      console.log('[AxisService] 云端自动同步已关闭，跳过自动拉取官网轴体库（仅手动同步时才联网）');
      return this.axes;
    }
    try {
      const bId = String(boardId || '').includes('0x')
        ? String(boardId).replace(/0x/i, '').padStart(8, '0')
        : Number(boardId || 0).toString(16).padStart(8, '0');
      const v = typeof vid === 'number'
        ? vid.toString(16).padStart(4, '0')
        : String(vid || '').toLowerCase().replace(/^0x/, '').padStart(4, '0');
      const p = typeof pid === 'number'
        ? pid.toString(16).padStart(4, '0')
        : String(pid || '').toLowerCase().replace(/^0x/, '').padStart(4, '0');
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const url = `https://api.sparklinkplayjoy.com/api/v1/getAxisListV3?board_id=${bId}&vid=${v}&pid=${p}&t=${Date.now()}`;
      
      const officialApiKey = import.meta.env?.VITE_OFFICIAL_API_KEY || '';
      const headers = officialApiKey ? { 'Xs-API-Key': officialApiKey } : {};
      const resp = await fetch(url, {
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (resp.ok) {
        const json = await resp.json();
        if (json.code === 200 && Array.isArray(json.data) && json.data.length > 0) {
          console.log('[AxisService] 成功从星闪云端拉取当前键盘专有 V3 轴体库:', json.data.length, '个分类');
          // 仅作为机型绑定的专属轴体库，绝不抹除全轴体总库！
          const bound = this.parseCategoriesToAxes(json.data);
          this.deviceBoundAxes = bound;
          // 若包含未在总库中收录的轴体，去重合并入总库
          this.mergeUniqueIntoFullAxes(bound);
          return this.axes;
        }
      }
    } catch (err) {
      console.warn('[AxisService] 键盘专有 V3 轴体库拉取略过:', err);
    }
    return this.axes;
  }

  mergeV3Axes(v3Categories) {
    return this.rebuildAxes(v3Categories, cachedAxes);
  }

  mergeCloudAxes(cloudList) {
    return this.rebuildAxes(ae64AxisListV3, cloudList);
  }

  // 获取全部轴体（默认过滤掉未鉴权/未核准的实验轴体，实现鉴权门禁）
  getAllAxes(includeUnverified = false) {
    if (includeUnverified) return this.axes;
    return this.axes.filter((a) => a.verified !== false && a.isOfficial !== false);
  }

  // 依据当前键盘 Profile 过滤其硬件适配的轴体库
  // 成品键盘（如 DV63、ES68、AE64-MAX）出厂固件针对特定轴体标定，读取并限制显示其对应支持列表
  // 若键盘未做限制（客制化/开源PCB），或用户选择强制浏览全库，则放行全部已鉴权轴体
  getSupportedAxesForProfile(profile, forceAll = false) {
    const verifiedAxes = this.getAllAxes(false);
    if (forceAll) return verifiedAxes;
    const supported = profile?.supportedSwitches;
    if (Array.isArray(supported) && supported.length > 0) {
      const supSet = new Set(supported.map((s) => s.toLowerCase().replace(/\s+/g, '')));
      const matched = verifiedAxes.filter((a) => {
        const n = (a.name || '').toLowerCase().replace(/\s+/g, '');
        const sn = (a.shortName || '').toLowerCase().replace(/\s+/g, '');
        if (supSet.has(n) || supSet.has(sn)) return true;
        return supported.some((key) => {
          const cleanKey = key.toLowerCase().replace(/\s+/g, '');
          return n.includes(cleanKey) || cleanKey.includes(n);
        });
      });
      if (matched.length > 0) return matched;
    }
    return verifiedAxes;
  }

  // 轴体库全景统计与鉴权分析
  getAxisStats() {
    const total = this.axes.length;
    const official = this.axes.filter((a) => a.isOfficial !== false && a.verified !== false).length;
    const unverified = total - official;
    const brands = {};
    this.axes.forEach((a) => {
      const b = a.brand || '其它';
      brands[b] = (brands[b] || 0) + 1;
    });
    return {
      total,
      official,
      unverified,
      brands,
      sources: [
        {
          name: 'ae64AxisListV3.json',
          desc: '江湾 AE64 官方 V3 轴体映射库 (75款)',
          count: Array.isArray(ae64AxisListV3) ? ae64AxisListV3.reduce((s, c) => s + (c.list?.length || 0), 0) : 0,
        },
        {
          name: 'babaoAxisListV3.json',
          desc: '无缺八宝官方 V3 轴体映射库 (36款)',
          count: Array.isArray(babaoAxisListV3) ? babaoAxisListV3.reduce((s, c) => s + (c.list?.length || 0), 0) : 0,
        },
        {
          name: 'officialAxisCache.json',
          desc: '星闪云端 API 全量轴体缓存 (真实官方鉴权)',
          count: Array.isArray(cachedAxes) ? cachedAxes.length : 0,
        },
        {
          name: 'PRIMARY_AXES',
          desc: '出厂硬件特调与推荐标配 SKU',
          count: PRIMARY_AXES.length,
        },
      ],
    };
  }

  // 切换单个轴体的鉴权/可见状态 (开发者管理面板)
  toggleAxisVerification(id) {
    const axis = this.axes.find((a) => a.id === id);
    if (axis) {
      const current = axis.verified !== false && axis.isOfficial !== false;
      axis.verified = !current;
      axis.isOfficial = !current;
      return axis.verified;
    }
    return false;
  }

  // 导出全量轴体数据库 JSON
  exportAxisDbJson() {
    return JSON.stringify(
      {
        version: '2026.10.24',
        exportedAt: new Date().toISOString(),
        total: this.axes.length,
        officialCount: this.axes.filter((a) => a.verified !== false).length,
        axes: this.axes,
      },
      null,
      2
    );
  }

  // 导入自定义新轴体校准配置
  importCustomAxis(axisData, autoSave = true) {
    if (!axisData || !axisData.name) throw new Error('无效的轴体数据：缺少名称');
    const id = axisData.id || Math.max(...this.axes.map((a) => a.id), 2000) + 1;
    const maxTravel = parseFloat(axisData.maxTravel || axisData.travel || 3.5);
    const newAxis = {
      id,
      hardwareAxisId: axisData.hardwareAxisId || id,
      axisV2Id: axisData.axisV2Id || (id << 4),
      axisRangeMax: Math.round(maxTravel * 1000),
      axisCoefficient: Number(axisData.axisCoefficient || 20000),
      name: axisData.name,
      shortName: axisData.shortName || axisData.name,
      brand: axisData.brand || '客制化/其它品牌',
      maxTravel,
      travel: maxTravel,
      driveRange: parseFloat(axisData.driveRange || maxTravel - 0.2),
      deadzone: parseFloat(axisData.deadzone || 0.2),
      color: axisData.color || '#3b82f6',
      imageUrl: axisData.imageUrl || axisData.image_url || null,
      badge: axisData.badge || '自定义标定',
      recommendedAP: parseFloat(axisData.recommendedAP || 0.35),
      isOfficial: axisData.isOfficial !== false,
      verified: axisData.verified !== false,
      description: axisData.description || `自定义磁轴 ${axisData.name}，行程 ${maxTravel}mm`,
    };
    const existingIdx = this.axes.findIndex((a) => a.id === id || a.name === axisData.name || getAxisCanonicalKey(a.name) === getAxisCanonicalKey(axisData.name));
    if (existingIdx >= 0) {
      this.axes[existingIdx] = { ...this.axes[existingIdx], ...newAxis };
    } else {
      this.axes.push(newAxis);
    }
    if (autoSave) {
      this.saveFullAxesCache();
    }
    return newAxis;
  }

  // 全量轴体总库覆盖更新 (对齐开发者后台与云端库，杜绝叠加与删减不生效)
  importFullAxesDatabase(fullDbJson) {
    const rawList = Array.isArray(fullDbJson) ? fullDbJson : (fullDbJson.axes || []);
    if (!rawList || rawList.length === 0) {
      throw new Error('无效的全量轴体库数据：缺少轴体条目');
    }
    const cleanList = [];
    const seen = new Set();
    rawList.forEach((raw, idx) => {
      const name = raw.name || raw.axis_name;
      if (!name) return;
      const k = getAxisCanonicalKey(name);
      if (seen.has(k)) return; // 严格按归一化去重
      seen.add(k);
      const safeTravel = parseFloat(raw.travel || raw.maxTravel || (raw.axisRangeMax ? raw.axisRangeMax / 1000 : 3.50)) || 3.50;
      const id = Number(raw.id || raw.hardwareAxisId || (idx + 1));
      cleanList.push({
        id,
        hardwareAxisId: Number(raw.hardwareAxisId || raw.axisId || id),
        axisV2Id: Number(raw.axisV2Id || (id << 4)),
        axisRangeMax: Math.round(safeTravel * 1000),
        axisCoefficient: Number(raw.axisCoefficient || 20000),
        name,
        shortName: raw.shortName || name,
        brand: raw.brand || '星闪认证',
        typeName: raw.typeName || raw.brand || '星闪认证',
        type_name: raw.type_name || raw.brand || '星闪认证',
        travel: safeTravel,
        maxTravel: safeTravel,
        driveRange: parseFloat(raw.driveRange || safeTravel - 0.20) || (safeTravel - 0.20),
        deadzone: parseFloat(raw.deadzone || 0.20),
        color: raw.color || (raw.axis_color ? (raw.axis_color.startsWith('#') ? raw.axis_color : '#' + raw.axis_color) : '#2563eb'),
        imageUrl: raw.imageUrl || raw.image_url || null,
        badge: raw.badge || '官方认证',
        recommendedAP: parseFloat(raw.recommendedAP || 0.35),
        isOfficial: true,
        verified: true,
        description: raw.description || `${raw.brand || ''} ${name} 磁轴，行程 ${safeTravel}mm`,
      });
    });

    // 全量替换全轴体总库！
    this.axes = cleanList;
    this.saveFullAxesCache();
    console.log(`[AxisService] 已全量覆盖同步全轴体总库: 共 ${this.axes.length} 款`);
    return {
      success: true,
      brand: '星闪全量总库',
      model: '全轴体数据库',
      totalSwitches: this.axes.length,
      switchNames: this.axes.map(a => a.name)
    };
  }

  // 导入并持久化轴体库（自动识别全量数据库覆盖包与单键盘探针绑定包）
  importAxisCatalog(catalogJson) {
    if (!catalogJson || typeof catalogJson !== 'object') {
      throw new Error('无效的轴体库数据包');
    }

    const rawAxes = Array.isArray(catalogJson.axes) ? catalogJson.axes : [];
    // 若为全量轴体数据库文件（包含超过 50 款轴体），严格执行全量覆盖，绝不无限叠加
    if (rawAxes.length >= 50 || (catalogJson.total && catalogJson.total >= 50 && rawAxes.length > 0)) {
      return this.importFullAxesDatabase(catalogJson);
    }

    const meta = catalogJson.meta || {};
    const switches = Array.isArray(catalogJson.switches) ? catalogJson.switches : [];
    const categories = Array.isArray(catalogJson.categories) ? catalogJson.categories : [];

    if (switches.length === 0 && categories.length === 0 && rawAxes.length === 0) {
      throw new Error('轴体库中未包含任何有效的轴体或分类数据');
    }

    const switchNames = [];
    const boundAxisObjs = [];
    const seenAxisIds = new Set();

    // 0. 先展开官方分类目录 categories —— 这里面带 aixsDetail，是唯一能拿到
    //    「官方 axis_id + 真实 axisV2Id + axis_coefficient」的权威来源。
    //    旧实现只吃扁平的 switches，categories 读了却没用，导致官方 ID 无法覆盖旧的合成条目。
    const categoryEntries = [];
    categories.forEach((cat) => {
      const list = Array.isArray(cat?.list) ? cat.list : [];
      list.forEach((sw) => {
        if (!sw || sw.axis_id === undefined) return;
        const detail = (Array.isArray(sw.aixsDetail) ? sw.aixsDetail[0] : null) || {};
        const axisId = Number(sw.axis_id);
        const axisV2Id = Number(detail.axis_id || (axisId << 4));
        const rangeMax = Number(detail.axis_range_max || sw.axis_range_max || 3500);
        categoryEntries.push({
          axisId,
          axisV2Id,
          axisRangeMax: rangeMax,
          axisCoefficient: Number(detail.axis_coefficient || 20000),
          name: sw.axis_name,
          brand: cat.type_name || sw.brand || '星闪认证',
          category: cat.type_name || '其它',
          color: sw.axis_color || '#3b82f6',
          imageUrl: sw.image_url && sw.image_url !== '#' ? sw.image_url : null,
          magneticFlux: Number(sw.magnetic_flux || 120),
        });
      });
    });

    // 1. 扁平 switches 作为补全（带 travel/color/推荐 AP），按 axisId 与分类目录合并
    const flatEntries = switches.map((sw) => {
      const name = sw.name || sw.axis_name;
      if (!name) return null;
      const axisId = Number(sw.axisId ?? sw.axis_id ?? sw.id ?? 0);
      return {
        axisId,
        axisV2Id: Number(sw.axisV2Id || (axisId ? axisId << 4 : 0)),
        axisRangeMax: Number(sw.axisRangeMax || 0),
        axisCoefficient: Number(sw.axisCoefficient || 0),
        name,
        brand: sw.brand || sw.category || meta.brand || '星闪认证',
        category: sw.category || sw.brand || '其它',
        travel: parseFloat(sw.travel || (sw.axisRangeMax ? sw.axisRangeMax / 1000 : 3.5)),
        color: sw.color || sw.axis_color || '#3b82f6',
        imageUrl: sw.imageUrl || sw.image_url || null,
        magneticFlux: Number(sw.magneticFlux || sw.magnetic_flux || 120),
        recommendedAP: parseFloat(sw.recommendedAP || 0.35),
        badge: sw.badge || '官方认证',
        description: sw.description,
      };
    }).filter(Boolean);

    const flatById = new Map(flatEntries.map((e) => [e.axisId, e]));
    const mergedIncoming = [];
    categoryEntries.forEach((c) => {
      const flat = flatById.get(c.axisId) || {};
      mergedIncoming.push({
        ...c,
        travel: flat.travel || Number((c.axisRangeMax / 1000).toFixed(2)),
        recommendedAP: flat.recommendedAP ?? 0.35,
        badge: flat.badge || '官方认证',
        description: flat.description,
        color: c.color || flat.color,
        imageUrl: c.imageUrl || flat.imageUrl,
      });
      flatById.delete(c.axisId);
    });
    // 分类目录里没有、但扁平列表里有的轴体，补进来
    flatById.forEach((flat) => mergedIncoming.push(flat));

    // 2. 逐条 upsert：同款轴体（按归一化名称）一律以官方 ID/电气参数覆盖旧条目，
    //    而不是像旧实现那样「已存在就完全跳过」——那会让历史合成条目永远阴魂不散。
    mergedIncoming.forEach((entry) => {
      const name = entry.name;
      if (!name) return;
      if (entry.axisId && seenAxisIds.has(entry.axisId)) return;
      if (entry.axisId) seenAxisIds.add(entry.axisId);

      const maxTravel = Number(entry.travel) > 0 ? Number(entry.travel) : Number((entry.axisRangeMax / 1000).toFixed(2));

      const officialPatch = {
        id: entry.axisId || undefined,
        hardwareAxisId: entry.axisId || undefined,
        axisV2Id: entry.axisV2Id || undefined,
        axisRangeMax: entry.axisRangeMax || undefined,
        axisCoefficient: entry.axisCoefficient || undefined,
        name,
        shortName: name,
        brand: entry.brand,
        typeName: entry.category,
        type_name: entry.category,
        travel: maxTravel,
        maxTravel,
        driveRange: Math.max(0.2, maxTravel - 0.2),
        color: entry.color || '#3b82f6',
        imageUrl: entry.imageUrl || null,
        magneticFlux: entry.magneticFlux || 120,
        recommendedAP: entry.recommendedAP ?? 0.35,
        isOfficial: true,
        verified: true,
        badge: entry.badge || '官方认证',
        description: entry.description || `${entry.brand || ''} ${name} 磁轴，行程 ${maxTravel}mm`,
      };
      Object.keys(officialPatch).forEach((key) => {
        if (officialPatch[key] === undefined) delete officialPatch[key];
      });

      const k = getAxisCanonicalKey(name);
      const existing = this.axes.find((a) => getAxisCanonicalKey(a.name) === k);

      if (existing) {
        // 官方数据覆盖旧条目（含历史合成 ID），保证名称与标识与官网一致
        Object.assign(existing, officialPatch);
        boundAxisObjs.push(existing);
      } else {
        const axisObj = { ...officialPatch };
        this.axes.push(axisObj);
        boundAxisObjs.push(axisObj);
      }
      if (!switchNames.includes(name)) switchNames.push(name);
    });

    // 2. 绑定当前机型专属轴体库
    if (boundAxisObjs.length > 0) {
      this.deviceBoundAxes = boundAxisObjs;
    }

    // 2.5 清理历史遗留的重复条目（同款轴体在旧版本里可能被存成两个 ID）
    this.dedupeAxesLibrary();

    // 3. 持久化全量轴体库
    this.saveFullAxesCache();

    // 4. 如果是特定键盘探针导出的专属库，保留设备归档
    if (meta.vendorId || meta.vendorIdHex) {
      this.saveImportedCatalog(catalogJson);
    }

    const vid = meta.vendorIdHex ? parseInt(meta.vendorIdHex, 16) : (meta.vendorId || null);
    const pid = meta.productIdHex ? parseInt(meta.productIdHex, 16) : (meta.productId || null);

    return {
      brand: meta.brand || '键盘专属轴体库',
      model: meta.model || '官方认证',
      vendorId: vid,
      productId: pid,
      totalSwitches: switchNames.length,
      switchNames,
    };
  }

  saveImportedCatalog(catalogJson) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = JSON.parse(window.localStorage.getItem('SPARKLINK_IMPORTED_AXIS_CATALOGS') || '[]');
        const meta = catalogJson.meta || {};
        const key = `${meta.vendorIdHex || meta.vendorId}_${meta.productIdHex || meta.productId}_${meta.boardIdHex || meta.boardId}`;
        const filtered = stored.filter((c) => {
          const m = c.meta || {};
          const k = `${m.vendorIdHex || m.vendorId}_${m.productIdHex || m.productId}_${m.boardIdHex || m.boardId}`;
          return k !== key;
        });
        filtered.push(catalogJson);
        window.localStorage.setItem('SPARKLINK_IMPORTED_AXIS_CATALOGS', JSON.stringify(filtered));
      }
    } catch (e) {
      console.warn('[AxisService] 持久化轴体库失败:', e);
    }
  }

  loadImportedCatalogs() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = JSON.parse(window.localStorage.getItem('SPARKLINK_IMPORTED_AXIS_CATALOGS') || '[]');
        if (Array.isArray(stored)) {
          stored.forEach((catJson) => {
            (catJson.switches || []).forEach((sw) => {
              const name = sw.name || sw.axis_name;
              if (name && !this.axes.some((a) => a.name === name)) {
                const maxTravel = parseFloat(sw.travel || (sw.axisRangeMax ? sw.axisRangeMax / 1000 : 3.5));
                this.axes.push({
                  id: sw.axisId || sw.axis_id || Math.max(...this.axes.map((a) => a.id), 2000) + 1,
                  hardwareAxisId: sw.axisId || sw.axis_id || 1,
                  name: name,
                  shortName: name,
                  brand: sw.brand || sw.category || '星闪认证',
                  travel: maxTravel,
                  maxTravel: maxTravel,
                  driveRange: parseFloat(sw.driveRange || maxTravel - 0.2),
                  deadzone: parseFloat(sw.deadzone || 0.2),
                  color: sw.color || sw.axis_color || '#3b82f6',
                  imageUrl: sw.imageUrl || sw.image_url || null,
                  isOfficial: true,
                  verified: true,
                  badge: '',
                  description: `${sw.brand || ''} ${name} 磁轴，行程 ${maxTravel}mm`,
                });
              }
            });
          });
        }
      }
    } catch (e) {
      console.warn('[AxisService] 加载离线轴体库失败:', e);
    }
  }

  // 重置回官方全量出厂基线 (253款)
  resetToOfficialAxes() {
    this.isLoaded = false;
    this.rebuildAxes(OFFICIAL_V3_CATALOGS, cachedAxes);
    this.saveFullAxesCache();
    return this.axes;
  }

  // 根据轴体名称获取配置
  getAxisByName(name) {
    if (!name) return PRIMARY_AXES[0];
    const norm = name.toLowerCase().replace(/\s+/g, '');
    return this.axes.find((a) => a.name === name || a.name.toLowerCase().replace(/\s+/g, '') === norm) || PRIMARY_AXES[0];
  }

  // 根据 ID 获取配置
  getAxisById(id) {
    return this.axes.find((a) => a.id === id || a.hardwareAxisId === id) || PRIMARY_AXES[0];
  }

  // 将选中的轴体下发到硬件并保存
  async applyAxisToKeyboard(axis, profile = null) {
    if (!axis) return { success: false, reason: 'missing_axis' };

    // 严苛库存隔离安全门禁：当键盘启用了 isolateSwitches，严禁将未适配的异构轴体写入固件，避免轴体映射乱码或固件崩溃
    // * 清单为空 = 该机型没有专属轴体数据（不再内置品牌库），此时不做隔离拦截，
    //   由上层弹出「非原厂轴体」风险确认后放行；否则空数组会把所有轴体都挡掉。
    if (profile && profile.isolateSwitches && Array.isArray(profile.supportedSwitches) && profile.supportedSwitches.length > 0) {
      const allowed = profile.supportedSwitches.some((name) => {
        const cleanName = name.toLowerCase().replace(/\s+/g, '');
        const targetName = (axis.name || '').toLowerCase().replace(/\s+/g, '');
        const targetShort = (axis.shortName || '').toLowerCase().replace(/\s+/g, '');
        return cleanName === targetName || cleanName === targetShort || targetName.includes(cleanName) || cleanName.includes(targetName);
      });
      if (!allowed) {
        console.warn(`[AxisService] 键盘【${profile.model || profile.name}】已启用库存严格隔离，已安全拦截写入不支持轴体: ${axis.name}`);
        throw new Error(`当前键盘(${profile.shortName || profile.model})出厂硬件不支持【${axis.name}】，写入会导致轴体识别错乱或固件异常，已安全拦截！`);
      }
    }

    this.activeAxis = axis;
    if (keyboardService.connected) {
      try {
        const hwId = axis.hardwareAxisId ?? (axis.id <= 255 ? axis.id : 1);
        await keyboardService.setDefaultAxis(hwId);
        console.log(`[AxisService] 已同步默认轴体到键盘: ${axis.name} (硬件ID: ${hwId})`);
        return { success: true, hwId };
      } catch (e) {
        console.warn('[AxisService] 同步到键盘硬件略过:', e);
        return { success: false, error: e.message };
      }
    }
    return { success: true, offline: true };
  }

  /**
   * 硬件板载轴体探针引擎 (PCB Axis Probe)
   * 穿透连接的键盘底层，实时读取硬件固件中烧录的轴体表 (getAxisList, getDefaultAxis, 按键电气寄存器)
   * 并全自动与官方 75 款/220+ 款轴体库比对映射，生成支持列表与专属配置 JSON
   */
  async probePcbSupportedAxes(service = keyboardService, profile = null) {
    const probeReport = {
      timestamp: new Date().toISOString(),
      connected: !!service?.connected,
      deviceModel: profile?.model || profile?.name || '未知键盘',
      rawList: [],
      rawDefault: null,
      escPerformance: null,
      resolvedSwitches: [],
      supportedSwitchNames: [],
      unmatchedCount: 0,
      codeSnippet: '',
    };

    if (!service || !service.connected) {
      probeReport.error = '键盘未连接，无法执行硬件探针';
      return probeReport;
    }

    try {
      // 1. 获取硬件板载支持轴体列表 (官方 SDK ServiceKeyboard.getAxisList)
      if (typeof service.getAxisList === 'function') {
        const axisListRes = await service.getAxisList();
        if (axisListRes) {
          const rawItems = Array.isArray(axisListRes) 
            ? axisListRes 
            : (axisListRes.axisList || axisListRes.list || []);
          // 过滤掉硬件固件填充的 0 (占位字节)
          probeReport.rawList = rawItems.filter((id) => typeof id === 'number' ? id > 0 : !!id);
          probeReport.hasAxisSetting = axisListRes.hasAxisSetting ?? (probeReport.rawList.length > 0);
          probeReport.isV3Protocol = probeReport.rawList.length === 0;
        }
      }

      // 2. 获取当前固件默认轴体
      if (typeof service.getDefaultAxis === 'function') {
        const defRes = await service.getDefaultAxis();
        if (defRes !== undefined && defRes !== null) {
          probeReport.rawDefault = typeof defRes === 'object' ? (defRes.id ?? defRes.value) : defRes;
        }
      }

      // 3. 读取 Esc (Row 1, Col 0) 的硬件电气寄存器参数
      if (typeof service.getPerformance === 'function') {
        try {
          const escPerf = await service.getPerformance(1, 0);
          if (escPerf) {
            probeReport.escPerformance = {
              axis: escPerf.axis,
              axisV2Id: escPerf.axisV2Id,
              axisRangeMax: escPerf.axisRangeMax,
              axisCoefficient: escPerf.axisCoefficient,
              ap: escPerf.normalPress,
              rt: escPerf.rtFirstTouch,
            };
          }
        } catch (e) {
          console.warn('[AxisService Probe] 读取 Esc 键电气参数跳过:', e);
        }
      }

      // 4. 解析与映射轴体表
      const resolved = [];
      const seenNames = new Set();

      // 先加入 Esc 键识别出的真实轴体 (若有)
      if (probeReport.escPerformance) {
        const fromPerf = this.resolveAxisByHardwarePerf(probeReport.escPerformance, profile);
        if (fromPerf && fromPerf.name && !seenNames.has(fromPerf.name)) {
          seenNames.add(fromPerf.name);
          resolved.push({ ...fromPerf, source: 'hardware_esc_active' });
        }
      }

      // 遍历硬件返回的 rawList
      probeReport.rawList.forEach((item) => {
        const rawId = typeof item === 'object' ? (item.id ?? item.axis_id ?? item.value) : item;
        const matched = this.getAxisById(rawId) || this.axes.find((a) => a.hardwareAxisId === rawId || a.id === rawId);
        if (matched) {
          if (!seenNames.has(matched.name)) {
            seenNames.add(matched.name);
            resolved.push({ ...matched, rawId, source: 'pcb_axis_table' });
          }
        } else {
          probeReport.unmatchedCount++;
          const placeholderName = `板载磁轴 #${rawId}`;
          if (!seenNames.has(placeholderName)) {
            seenNames.add(placeholderName);
            resolved.push({
              id: rawId,
              hardwareAxisId: rawId,
              name: placeholderName,
              brand: '板载未收录',
              travel: 3.50,
              maxTravel: 3.50,
              badge: '硬件上报',
              source: 'pcb_raw_unknown',
            });
          }
        }
      });

      probeReport.resolvedSwitches = resolved;
      probeReport.supportedSwitchNames = resolved.map((s) => s.name);

      // 5. 生成可直接复制或导出的配置代码片段
      probeReport.codeSnippet = JSON.stringify(
        {
          model: profile?.model || 'KEYBOARD',
          probedAt: probeReport.timestamp,
          defaultAxis: resolved[0]?.name || '神马轴',
          isolateSwitches: true,
          supportedSwitches: probeReport.supportedSwitchNames,
          hardwareAxisIds: probeReport.rawList,
        },
        null,
        2
      );

      return probeReport;
    } catch (err) {
      console.error('[AxisService Probe] 执行板载探针失败:', err);
      probeReport.error = err.message;
      return probeReport;
    }
  }
}

export const axisService = new AxisService();
