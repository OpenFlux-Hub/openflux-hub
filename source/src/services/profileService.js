/**
 * profileService.js
 * 
 * 键盘方案与配置管理服务：
 * 1. 板载槽位 (Config1~Config4) 别名自定义与本地元数据存储
 * 2. 软件本地配置库 (未写入硬件的独立离线方案)
 * 3. 导入/导出 .sparkconfig.json 配置文件
 * 4. 本地配置一键写入/替换板载硬件配置
 */

const STORAGE_PREFIX = 'sparklink_profiles_';
const ONBOARD_ALIAS_PREFIX = 'sparklink_onboard_aliases_';
const ONBOARD_REMARKS_PREFIX = 'sparklink_onboard_remarks_';
const PROFILE_SETTINGS_PREFIX = 'sparklink_profile_snapshots_';

const OLD_GUESSED_NAMES = ['竞技 FPS', '极速敲击', '日常办公', '自定义'];

export const DEFAULT_ONBOARD_SLOTS = [
  { key: 'Config1', defaultName: '配置一', index: 0, desc: '' },
  { key: 'Config2', defaultName: '配置二', index: 1, desc: '' },
  { key: 'Config3', defaultName: '配置三', index: 2, desc: '' },
  { key: 'Config4', defaultName: '配置四', index: 3, desc: '' },
];

import { HID_KEYCODES } from '../constants/keycodes.js';
import { resolveAxisByHardwarePerf } from './axisService.js';

const KEYCODE_TO_KEYID = Object.fromEntries(
  Object.entries(HID_KEYCODES).map(([k, v]) => [Number(v), k])
);

/**
 * 将双子星 / 官方 V2 键盘配置文件结构智能解析并转换为 AstraFlux 统一配置方案
 */
function convertGeminiConfigToAstraProfile(json, fileName = '导入方案') {
  const profileName = json.system?.keyboardName 
    ? `${json.system.keyboardName} 导入方案` 
    : fileName.replace(/\.[^/.]+$/, '');
  
  const rateOfReturn = json.system?.rateOfReturn;
  let pollingRate = 8000;
  if (rateOfReturn === 1000 || rateOfReturn === 2000 || rateOfReturn === 4000 || rateOfReturn === 8000) {
    pollingRate = rateOfReturn;
  }

  const perKeyPerformances = {};
  const perKeySwitches = {};
  const perKeySwitchDetails = {};
  const customKeyColors = {};
  const customKeyMappings = {
    win_default: {},
    win_fn: {},
    mac_default: {},
    mac_fn: {}
  };
  const configuredHigherKeys = [];

  let dominantActuation = 0.35;
  let dominantRtPress = 0.01;
  let dominantRtRelease = 0.01;
  let dominantDeadzone = 0.04;
  let dominantBottomDeadzone = 0.05;
  let dominantRtEnabled = false;

  const validKeyboards = Array.isArray(json.keyboards) ? json.keyboards : [];

  validKeyboards.forEach((rowArr, rowIdx) => {
    if (!Array.isArray(rowArr)) return;
    rowArr.forEach((cell, colIdx) => {
      if (!cell || typeof cell !== 'object') return;
      const r = cell.row ?? rowIdx;
      const c = cell.col ?? colIdx;
      const keyValue = cell.keyValue ?? 0;
      const keyId = KEYCODE_TO_KEYID[keyValue] || `Key_${r}_${c}`;

      // 1. 性能参数提取 (normalPress, rtPress, rtRelease, deadzones, mode, axisV2Id)
      const perf = cell.performance;
      if (perf && typeof perf === 'object') {
        const normalPress = Number(perf.normalPress) || 0;
        const rtPress = Number(perf.rtPress) || 0;
        const rtRelease = Number(perf.rtRelease) || 0;
        const rtFirstTouch = Number(perf.rtFirstTouch) || normalPress;
        const pressDeadStroke = Number(perf.pressDeadStroke) || 0.04;
        const releaseDeadStroke = Number(perf.releaseDeadStroke) || 0.05;
        const isRt = !!perf.isRt || (rtPress > 0 && rtRelease > 0);
        const mode = perf.mode ?? (isRt ? 1 : 0);

        if (normalPress > 0) dominantActuation = normalPress;
        if (rtPress > 0) dominantRtPress = rtPress;
        if (rtRelease > 0) dominantRtRelease = rtRelease;
        if (isRt) dominantRtEnabled = true;

        const perfItem = {
          row: r,
          col: c,
          keyValue,
          actuationPoint: normalPress,
          normalPress,
          rtFirstTouch,
          rtPress,
          rtRelease,
          pressDeadStroke,
          releaseDeadStroke,
          initialDeadzone: pressDeadStroke,
          bottomDeadzone: releaseDeadStroke,
          rtEnabled: isRt,
          mode
        };

        // 如果存在轴体电气参数：优先使用导入文件显式参数，其次从官方轴体库按 axisV2Id 反查真实电气参数，绝不硬编码库里南系数
        if (perf.axisV2Id) {
          perfItem.axisV2Id = Number(perf.axisV2Id);
          const resolvedAxis = resolveAxisByHardwarePerf(
            { axisV2Id: perfItem.axisV2Id, axis: 0 },
            null,
            null,
            null
          );
          const rawRangeMax = Number(perf.axisRangeMax);
          const rawCoeff = Number(perf.axisCoefficient);
          const resolvedRangeMax = Number(resolvedAxis?.rangeMax || resolvedAxis?.axisRangeMax || 0);
          const resolvedCoeff = Number(resolvedAxis?.coefficient || resolvedAxis?.axisCoefficient || 0);

          if (Number.isFinite(rawRangeMax) && rawRangeMax > 0) {
            perfItem.axisRangeMax = rawRangeMax;
          } else if (Number.isFinite(resolvedRangeMax) && resolvedRangeMax > 0) {
            perfItem.axisRangeMax = resolvedRangeMax;
          }
          if (Number.isFinite(rawCoeff) && rawCoeff > 0) {
            perfItem.axisCoefficient = rawCoeff;
          } else if (Number.isFinite(resolvedCoeff) && resolvedCoeff > 0) {
            perfItem.axisCoefficient = resolvedCoeff;
          }

          perKeySwitchDetails[keyId] = {
            row: r,
            col: c,
            axisV2Id: perfItem.axisV2Id,
            ...(perfItem.axisRangeMax ? { rangeMax: perfItem.axisRangeMax } : {}),
            ...(perfItem.axisCoefficient ? { coefficient: perfItem.axisCoefficient } : {}),
          };
          if (resolvedAxis && resolvedAxis.name) {
            perKeySwitches[keyId] = resolvedAxis.name;
          }
        }

        perKeyPerformances[keyId] = perfItem;
      }

      // 2. 单键自定义灯光提取
      if (cell.customLight && cell.customLight.isCustom) {
        const { R = 0, G = 0, B = 0 } = cell.customLight;
        const hex = '#' + [R, G, B].map(x => Math.min(255, Math.max(0, x)).toString(16).padStart(2, '0')).join('').toUpperCase();
        customKeyColors[keyId] = hex;
      }

      // 3. 改键映射提取
      if (cell.customKeys) {
        const ck = cell.customKeys;
        if (ck.win) {
          if (ck.win.fn0 && ck.win.fn0.bindKeyValue > 0) {
            const mappedId = KEYCODE_TO_KEYID[ck.win.fn0.bindKeyValue];
            if (mappedId) customKeyMappings.win_default[keyId] = mappedId;
          }
          if (ck.win.fn1 && ck.win.fn1.bindKeyValue > 0) {
            const mappedId = KEYCODE_TO_KEYID[ck.win.fn1.bindKeyValue];
            if (mappedId) customKeyMappings.win_fn[keyId] = mappedId;
          }
        }
        if (ck.mac) {
          if (ck.mac.fn0 && ck.mac.fn0.bindKeyValue && typeof ck.mac.fn0.bindKeyValue === 'number' && ck.mac.fn0.bindKeyValue > 0) {
            const mappedId = KEYCODE_TO_KEYID[ck.mac.fn0.bindKeyValue];
            if (mappedId) customKeyMappings.mac_default[keyId] = mappedId;
          }
          if (ck.mac.fn1 && ck.mac.fn1.bindKeyValue > 0) {
            const mappedId = KEYCODE_TO_KEYID[ck.mac.fn1.bindKeyValue];
            if (mappedId) customKeyMappings.mac_fn[keyId] = mappedId;
          }
        }
      }

      // 4. 高级键提取
      if (cell.advancedKeys && cell.advancedKeys.advancedType) {
        configuredHigherKeys.push({
          keyId,
          row: r,
          col: c,
          type: cell.advancedKeys.advancedType,
          data: cell.advancedKeys
        });
      }
    });
  });

  // 5. 全局灯光
  const lightingConfig = {
    isLightingOn: true,
    lightingMode: 1,
    lightingBrightness: 75,
    lightingSpeed: 50,
    lightingDirection: 0,
    currentLightingColor: '#0284C7',
    customKeyColors
  };
  if (json.v2light && json.v2light.Keyboard) {
    const kLight = json.v2light.Keyboard;
    if (kLight.mode !== undefined) lightingConfig.lightingMode = Number(kLight.mode);
    if (kLight.luminance !== undefined) lightingConfig.lightingBrightness = Number(kLight.luminance);
    if (kLight.speed !== undefined) lightingConfig.lightingSpeed = Number(kLight.speed);
    if (kLight.direction !== undefined) lightingConfig.lightingDirection = Number(kLight.direction);
  }

  // 6. 宏
  const macros = [];
  if (json.macro && Array.isArray(json.macro.v2list)) {
    json.macro.v2list.forEach((m, idx) => {
      if (m && typeof m === 'object') {
        macros.push({
          id: `M${idx}`,
          name: m.name || `宏指令 M${idx}`,
          actions: m.actions || [],
          mode: m.mode || 0,
          repeatCount: m.repeatCount || 1,
          defaultDelayMs: m.defaultDelayMs || 10
        });
      }
    });
  }

  return {
    name: profileName,
    desc: `自双子星/官方方案导入 (包含 ${Object.keys(perKeyPerformances).length} 颗按键触发参数与混轴)`,
    deviceModel: json.system?.keyboardName || '客制化磁轴键盘',
    deviceLayout: '64',
    params: {
      actuationPoint: dominantActuation,
      rtEnabled: dominantRtEnabled,
      rtPress: dominantRtPress,
      rtRelease: dominantRtRelease,
      initialDeadzone: dominantDeadzone,
      bottomDeadzone: dominantBottomDeadzone,
      shakeFilter: true,
      antiGhosting: true,
      furyMode: dominantRtPress <= 0.005,
      continuousRt: true,
      pollingRate,
      axisName: '标准磁轴'
    },
    perKeyPerformances,
    perKeySwitches,
    perKeySwitchDetails,
    customKeyMappings,
    higherKeys: {
      configuredHigherKeys,
      socdKeys: { keyA: null, keyB: null }
    },
    macros,
    lightingConfig
  };
}

export const profileService = {
  /**
   * 默认单槽位全量配置快照生成器
   */
  defaultSnapshotForSlot(slotKey) {
    const isSlot3 = slotKey === 'Config3';
    return {
      performance: {
        actuationPoint: isSlot3 ? 1.00 : 0.35,
        rtEnabled: !isSlot3,
        rtPress: isSlot3 ? 0.20 : 0.01,
        rtRelease: isSlot3 ? 0.20 : 0.01,
        deadzone: 0.04,
        bottomDeadzone: 0.05,
        shakeFilter: true,
        antiGhosting: true,
        furyMode: false,
        continuousRt: true,
        pollingRate: isSlot3 ? 1000 : 8000,
        perKeyPerformances: {},
      },
      switches: {
        perKeySwitches: {},
        perKeySwitchDetails: {},
        currentAxis: null
      },
      lighting: {
        isLightingOn: true,
        lightingMode: 1,
        selectStaticColor: 0,
        lightingBrightness: 75,
        lightingSpeed: 50,
        lightingDirection: 0,
        currentLightingColor: '#0284C7',
        customKeyColors: {},
      },
      higherKeys: {
        configuredHigherKeys: [],
        socdKeys: { keyA: null, keyB: null },
      },
      keyMappings: {
        win_default: {},
        win_fn: {},
        mac_default: {},
        mac_fn: {},
      },
      macros: [],
    };
  },

  /**
   * 获取设备的 4 槽位完整设置独立绑定存储库
   */
  getProfileSettingsStore(deviceScope = 'default') {
    const slots = ['Config1', 'Config2', 'Config3', 'Config4'];
    let store = {};
    try {
      const raw = localStorage.getItem(`${PROFILE_SETTINGS_PREFIX}${deviceScope}`);
      if (raw) {
        store = JSON.parse(raw) || {};
      }
    } catch (e) {
      console.warn('读取配置绑定存储失败:', e);
    }
    slots.forEach(k => {
      if (!store[k]) {
        store[k] = this.defaultSnapshotForSlot(k);
      }
    });
    return store;
  },

  /**
   * 保存设备的 4 槽位设置绑定存储库
   */
  saveProfileSettingsStore(deviceScope, store) {
    try {
      localStorage.setItem(`${PROFILE_SETTINGS_PREFIX}${deviceScope}`, JSON.stringify(store));
    } catch (e) {
      console.error('保存配置绑定存储失败:', e);
    }
  },

  /**
   * 获取指定设备的板载槽位自定义别名
   */
  getOnboardSlotAliases(deviceScope = 'default') {
    const defaults = {
      Config1: '配置一',
      Config2: '配置二',
      Config3: '配置三',
      Config4: '配置四',
    };
    try {
      const raw = localStorage.getItem(`${ONBOARD_ALIAS_PREFIX}${deviceScope}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const res = { ...defaults };
          ['Config1', 'Config2', 'Config3', 'Config4'].forEach((k) => {
            if (parsed[k] && !OLD_GUESSED_NAMES.includes(parsed[k])) {
              res[k] = parsed[k];
            }
          });
          return res;
        }
      }
    } catch (e) {
      console.warn('Failed to parse onboard aliases:', e);
    }
    return defaults;
  },

  /**
   * 批量保存板载槽位别名
   */
  saveOnboardSlotAliases(deviceScope, aliases) {
    try {
      localStorage.setItem(`${ONBOARD_ALIAS_PREFIX}${deviceScope}`, JSON.stringify(aliases));
    } catch (e) {
      console.error('Failed to save onboard aliases:', e);
    }
  },

  /**
   * 设置单个板载槽位别名
   */
  setOnboardSlotAlias(deviceScope, slotKey, name) {
    const current = this.getOnboardSlotAliases(deviceScope);
    const num = slotKey.replace('Config', '');
    current[slotKey] = name.trim() || `配置 ${num}`;
    this.saveOnboardSlotAliases(deviceScope, current);
    return current;
  },

  /**
   * 获取指定设备的板载槽位用户自定义备注（杜绝无端猜测，仅显示用户自行填写的备注）
   */
  getOnboardSlotRemarks(deviceScope = 'default') {
    const defaults = {
      Config1: '',
      Config2: '',
      Config3: '',
      Config4: '',
    };
    try {
      const raw = localStorage.getItem(`${ONBOARD_REMARKS_PREFIX}${deviceScope}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...defaults, ...parsed };
        }
      }
    } catch (e) {
      console.warn('Failed to parse onboard remarks:', e);
    }
    return defaults;
  },

  /**
   * 设置单个板载槽位自定义备注
   */
  setOnboardSlotRemark(deviceScope, slotKey, remark) {
    const current = this.getOnboardSlotRemarks(deviceScope);
    current[slotKey] = (remark || '').trim();
    try {
      localStorage.setItem(`${ONBOARD_REMARKS_PREFIX}${deviceScope}`, JSON.stringify(current));
    } catch (e) {
      console.error('Failed to save onboard remark:', e);
    }
    return current;
  },

  /**
   * 获取本地离线配置库列表（设备维度与配列维度严格物理隔离）
   */
  getLocalProfiles(deviceScope = 'default') {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${deviceScope}`);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch (e) {
      console.warn('Failed to parse local profiles:', e);
    }

    // 仅在未连接任何键盘的离线纯预览模式 (default) 下提供 3 套初始推荐模版
    // 具体键盘设备若尚未保存方案，保持独立干净的空列表，绝不向新键盘强行灌入不匹配的历史旧配置
    if (deviceScope === 'default') {
      const defaults = [
        {
          id: 'tpl_cs2_rt',
          name: 'CS2 职业急停特调 (RT 0.01mm)',
          isPreset: true,
          desc: '瓦罗兰特 / CS2 急停特调：AP 0.35mm，RT 按下 0.01mm，释放 0.01mm，顶部死区 0.02mm',
          updatedAt: Date.now() - 86400000 * 2,
          params: {
            actuationPoint: 0.35,
            rtEnabled: true,
            rtPress: 0.01,
            rtRelease: 0.01,
            initialDeadzone: 0.02,
            bottomDeadzone: 0.04,
            shakeFilter: true,
            pollingRate: 8000,
            furyMode: true,
            axisName: '磁玉 Pro 超竞版',
          }
        },
        {
          id: 'tpl_val_comp',
          name: '无畏契约 破晓超敏特调',
          isPreset: true,
          desc: '极限灵敏：AP 0.20mm，RT 0.005mm，8000Hz 极速轮询',
          updatedAt: Date.now() - 86400000 * 5,
          params: {
            actuationPoint: 0.20,
            rtEnabled: true,
            rtPress: 0.005,
            rtRelease: 0.005,
            initialDeadzone: 0.01,
            bottomDeadzone: 0.03,
            shakeFilter: true,
            pollingRate: 8000,
            furyMode: true,
            axisName: '磁玉 Pro',
          }
        },
        {
          id: 'tpl_daily_typing',
          name: '日常防误触打字办公',
          isPreset: true,
          desc: '舒适办公：AP 1.50mm，关闭 RT 避免轻触误输入，1000Hz 节能低功耗',
          updatedAt: Date.now() - 86400000 * 10,
          params: {
            actuationPoint: 1.50,
            rtEnabled: false,
            rtPress: 0.20,
            rtRelease: 0.20,
            initialDeadzone: 0.08,
            bottomDeadzone: 0.08,
            shakeFilter: true,
            pollingRate: 1000,
            furyMode: false,
            axisName: '磁玉 Pro',
          }
        }
      ];

      try {
        localStorage.setItem(`${STORAGE_PREFIX}${deviceScope}`, JSON.stringify(defaults));
      } catch (e) {}

      return defaults;
    }

    return [];
  },

  /**
   * 保存或更新本地配置
   */
  saveLocalProfile(deviceScope, profile) {
    const list = this.getLocalProfiles(deviceScope);
    const now = Date.now();
    let updatedList;

    if (profile.id) {
      const idx = list.findIndex(p => p.id === profile.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...profile, updatedAt: now };
        updatedList = [...list];
      } else {
        updatedList = [{ ...profile, id: profile.id, updatedAt: now }, ...list];
      }
    } else {
      const newProf = {
        ...profile,
        id: `prof_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        updatedAt: now,
      };
      updatedList = [newProf, ...list];
    }

    try {
      localStorage.setItem(`${STORAGE_PREFIX}${deviceScope}`, JSON.stringify(updatedList));
    } catch (e) {
      console.error('Failed to save local profiles:', e);
    }
    return updatedList;
  },

  /**
   * 删除本地配置
   */
  deleteLocalProfile(deviceScope, id) {
    const list = this.getLocalProfiles(deviceScope);
    const filtered = list.filter(p => p.id !== id);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${deviceScope}`, JSON.stringify(filtered));
    } catch (e) {
      console.error('Failed to delete profile:', e);
    }
    return filtered;
  },

  /**
   * 导出配置文件为 .sparkconfig.json (支持跨键盘、跨方案全量参数导出)
   */
  exportProfileToFile(profile, defaultName = '键盘配置方案') {
    const exportData = {
      format: 'ASTRAFLUX_KEYBOARD_PROFILE',
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      device: {
        model: profile.deviceModel || '客制化磁轴键盘',
        layout: profile.deviceLayout || '64',
        vendorId: profile.vendorId || '',
        productId: profile.productId || ''
      },
      profile: {
        name: profile.name || defaultName,
        desc: profile.desc || '',
        deviceModel: profile.deviceModel || '客制化磁轴键盘',
        deviceLayout: profile.deviceLayout || '64',
        // 1. 全局触发与死区性能参数
        params: {
          actuationPoint: profile.params?.actuationPoint ?? 0.35,
          rtEnabled: profile.params?.rtEnabled ?? true,
          rtPress: profile.params?.rtPress ?? 0.01,
          rtRelease: profile.params?.rtRelease ?? 0.01,
          initialDeadzone: profile.params?.initialDeadzone ?? 0.04,
          bottomDeadzone: profile.params?.bottomDeadzone ?? 0.05,
          shakeFilter: profile.params?.shakeFilter ?? true,
          antiGhosting: profile.params?.antiGhosting ?? true,
          furyMode: profile.params?.furyMode ?? false,
          continuousRt: profile.params?.continuousRt ?? true,
          pollingRate: profile.params?.pollingRate ?? 8000,
          axisName: profile.params?.axisName || '标准磁轴',
        },
        // 2. 单键独立性能配置 (如单独配置的 WASD 0.4mm, RT 0.001mm 等)
        perKeyPerformances: profile.perKeyPerformances || {},
        // 3. 单键混轴配置 (每个按键专属轴体名及电气参数)
        perKeySwitches: profile.perKeySwitches || {},
        perKeySwitchDetails: profile.perKeySwitchDetails || {},
        // 4. 层级改键映射 (Win/Mac 下各层自定义改键)
        customKeyMappings: profile.customKeyMappings || {},
        // 5. 高级按键 (DKS, MPT, MT, TGL, END, RS, SOCD)
        higherKeys: profile.higherKeys || { configuredHigherKeys: [], socdKeys: { keyA: null, keyB: null } },
        // 6. 快捷指令 / 宏列表
        macros: profile.macros || [],
        // 7. 灯效参数与单键调色板
        lightingConfig: profile.lightingConfig || {}
      }
    };

    const jsonStr = JSON.stringify(exportData, null, 2);
    if (typeof document !== 'undefined') {
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName = (profile.name || defaultName).replace(/[/\\?%*:|"<>]/g, '_');
      link.download = `${safeName}_${new Date().toISOString().slice(0, 10)}.sparkconfig.json`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
    return exportData;
  },

  /**
   * 将任意 parsed 后的配置 payload 统一转为内部标准 Profile 结构
   */
  parseProfilePayload(parsed, fileName = 'profile.json') {
    // 场景 1：双子星 / 星闪官方导出的包含 keyboards 矩阵的配置文件
    if (parsed.keyboards && Array.isArray(parsed.keyboards)) {
      return convertGeminiConfigToAstraProfile(parsed, fileName);
    }

    // 场景 2：AstraFlux 统一配置文件
    if (parsed.profile) {
      const prof = parsed.profile;
      return {
        name: prof.name || fileName.replace(/\.[^/.]+$/, ''),
        desc: prof.desc || '',
        deviceModel: prof.deviceModel || parsed.device?.model || '客制化磁轴键盘',
        params: prof.params || {},
        perKeyPerformances: prof.perKeyPerformances || {},
        perKeySwitches: prof.perKeySwitches || {},
        perKeySwitchDetails: prof.perKeySwitchDetails || {},
        customKeyMappings: prof.customKeyMappings || {},
        higherKeys: prof.higherKeys || { configuredHigherKeys: [], socdKeys: { keyA: null, keyB: null } },
        macros: prof.macros || [],
        lightingConfig: prof.lightingConfig || {}
      };
    }

    // 场景 3：直接是配置对象
    if (parsed.name && (parsed.params || parsed.perKeyPerformances)) {
      return {
        ...parsed,
        perKeyPerformances: parsed.perKeyPerformances || {},
        perKeySwitches: parsed.perKeySwitches || {},
        perKeySwitchDetails: parsed.perKeySwitchDetails || {},
        customKeyMappings: parsed.customKeyMappings || {},
        higherKeys: parsed.higherKeys || { configuredHigherKeys: [], socdKeys: { keyA: null, keyB: null } },
        macros: parsed.macros || [],
        lightingConfig: parsed.lightingConfig || {}
      };
    }

    // 场景 4：兼容其他格式（如纯参数字典）
    return {
      name: fileName.replace(/\.[^/.]+$/, ''),
      desc: '',
      deviceModel: '客制化磁轴键盘',
      params: parsed,
      perKeyPerformances: {},
      perKeySwitches: {},
      perKeySwitchDetails: {},
      customKeyMappings: {},
      higherKeys: { configuredHigherKeys: [], socdKeys: { keyA: null, keyB: null } },
      macros: [],
      lightingConfig: {}
    };
  },

  /**
   * 从文件或字符串解析配置 JSON 对象 (智能兼顾双子星官方 keyboards 矩阵、AstraFlux 统一配置及第三方星闪方案)
   */
  parseProfileFile(file, fileNameFallback = 'config.json') {
    if (typeof file === 'string') {
      try {
        const parsed = JSON.parse(file);
        return Promise.resolve(this.parseProfilePayload(parsed, fileNameFallback));
      } catch (err) {
        return Promise.reject(new Error('配置文件格式错误，无法解析为有效 JSON: ' + err.message));
      }
    }
    if (file && typeof file === 'object' && !(file instanceof Blob)) {
      return Promise.resolve(this.parseProfilePayload(file, fileNameFallback));
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target.result);
          resolve(this.parseProfilePayload(parsed, file.name || fileNameFallback));
        } catch (err) {
          reject(new Error('配置文件格式错误，无法解析为有效的 JSON: ' + err.message));
        }
      };
      reader.onerror = () => reject(new Error('读取文件失败'));
      reader.readAsText(file);
    });
  }
};
