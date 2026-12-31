import React, { useState, useMemo, useEffect } from 'react';
import { Check, CheckCircle2, Sparkles, Layers, Search, ShieldCheck, Cpu, Globe, Lock, AlertTriangle, X, Lightbulb, Magnet, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { axisService, PRIMARY_AXES, getAxisCanonicalKey } from '../services/axisService';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';

// 过滤掉冗余的通用认证标签（如“官方认证”、“官方核准”等）
export function isGenericCertBadge(b) {
  if (!b) return true;
  const s = String(b).trim();
  return s === '官方认证' || s === '官方核准' || s === '星闪认证' || s === '认证' || s.includes('官方认证') || s.includes('官方核准');
}

// 磁轴轴体品牌分类 (首项为全部)
export const SPARK_SWITCH_BRANDS = [
  { id: 'all', label: '全部' },
  { id: 'wuque', label: 'Wuque Studio' },
  { id: 'jiangwan', label: '江湾 (Everglide)' },
  { id: 'gateron', label: '佳达隆 (Gateron)' },
  { id: 'ttc', label: '正牌科电 (TTC)' },
  { id: 'guantai', label: '冠泰 (Guantai)' },
  { id: 'huannuo', label: '环诺 (Huano)' },
  { id: 'other', label: '其它品牌' },
];

/**
 * 严格轴体品牌归类函数：
 * - Wuque Studio: 品牌含 Wuque/无缺 或 轴体名为八宝系列
 * - 江湾 (Everglide): 品牌含江湾/Everglide 或 库里南轴 (非Wuque版)
 * - 佳达隆 (Gateron): 品牌含佳达隆/Gateron
 * - 正牌科电 (TTC): 品牌含正牌科电/TTC、神马轴 (DV63原厂标配)、万磁王、烈焰红、炽热金等
 * - 冠泰 (Guantai): 品牌含冠泰/Guantai、极磁系列、晶刃、晶曜、冰曜、雪曜等
 * - 环诺 (Huano): 品牌含环诺/Huano、拿铁磁轴、胧玉磁轴等
 * - 其它品牌: 泰山、海木、UR冰磁、Gravastar 等第三方认证品牌
 */
export function getSwitchBrandCategory(sw) {
  if (!sw) return 'other';
  const typeName = (sw.typeName || sw.type_name || '').trim();
  const brand = (sw.brand || typeName || '').toLowerCase();
  const name = (sw.name || sw.axis_name || '').toLowerCase();

  if (typeName === '其它' || typeName === '其他') {
    return 'other';
  }
  if (brand.includes('wuque') || brand.includes('无缺') || name.includes('八宝')) {
    return 'wuque';
  }
  if (brand.includes('江湾') || brand.includes('everglide') || (name.includes('库里南') && !brand.includes('wuque'))) {
    return 'jiangwan';
  }
  if (brand.includes('佳达隆') || brand.includes('gateron')) {
    return 'gateron';
  }
  if (
    brand.includes('正牌科电') ||
    brand.includes('ttc') ||
    name.includes('神马') ||
    name.includes('万磁王') ||
    name.includes('烈焰红') ||
    name.includes('炽热金')
  ) {
    return 'ttc';
  }
  if (brand.includes('冠泰') || brand.includes('guantai')) {
    return 'guantai';
  }
  if (brand.includes('环诺') || brand.includes('huano') || name.includes('拿铁') || name.includes('胧玉')) {
    return 'huannuo';
  }
  return 'other';
}

// 紧凑轻量 3D 机械轴体 SVG 图标组件 (尺寸 26~32px)
function Switch3DIcon({ color = '#2563eb', size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <path d="M22 62L50 78L78 62L78 48L50 64L22 48Z" fill="#334155" />
      <path d="M22 62L50 78L50 64L22 48Z" fill="#1e293b" />
      <path d="M50 78L78 62L78 48L50 64Z" fill="#475569" />
      <path d="M26 46L50 58L74 46L68 32L50 24L32 32Z" fill="#94a3b8" fillOpacity="0.85" />
      <path d="M26 46L50 58L50 24L32 32Z" fill="#64748b" fillOpacity="0.9" />
      <path d="M50 58L74 46L68 32L50 24Z" fill="#cbd5e1" fillOpacity="0.85" />
      <rect x="44" y="10" width="12" height="24" rx="2" fill={color} />
      <rect x="38" y="16" width="24" height="12" rx="2" fill={color} />
      <rect x="47" y="12" width="6" height="8" rx="1" fill="#ffffff" fillOpacity="0.5" />
    </svg>
  );
}

// 规范化轴体名称展示，消除中英文粘连与杂乱命名（如 磁玉pro -> 磁玉 Pro, 万磁王RGB -> 万磁王 RGB）
export function formatAxisName(rawName) {
  if (!rawName) return '';
  let name = String(rawName).trim();
  name = name.replace(/pro\b/gi, 'Pro');
  name = name.replace(/rgb\b/gi, 'RGB');
  name = name.replace(/gaming\b/gi, 'Gaming');
  name = name.replace(/pom/gi, 'POM');
  name = name.replace(/([\u4e00-\u9fa5])([A-Za-z])/g, '$1 $2');
  name = name.replace(/([A-Za-z])([\u4e00-\u9fa5])/g, '$1 $2');
  return name.replace(/\s+/g, ' ').trim();
}

/**
 * 智能轴体匹配检索函数：全面支持轴体全称、品牌名、角标、描述以及行程数值检索
 */
export function matchSwitch(sw, query) {
  if (!query || !query.trim()) return true;
  const rawQuery = query.trim().toLowerCase();
  const tokens = rawQuery.split(/\s+/).filter(Boolean);

  return tokens.every(token => {
    // 1. 轴体基础元信息匹配 (名称 / 品牌 / 徽章 / 描述)
    if (sw.name && sw.name.toLowerCase().includes(token)) return true;
    if (sw.brand && sw.brand.toLowerCase().includes(token)) return true;
    if (sw.badge && sw.badge.toLowerCase().includes(token)) return true;
    if (sw.desc && sw.desc.toLowerCase().includes(token)) return true;

    // 2. 轴体行程深度匹配 (Travel / Stroke)
    const travelVal = sw.maxTravel || sw.travel;
    if (travelVal != null && !isNaN(travelVal)) {
      const travelNum = Number(travelVal);
      const travelFixed2 = travelNum.toFixed(2);
      const travelStr = String(travelNum);

      const cleanToken = token
        .replace(/mm$/i, '')
        .replace(/毫米$/i, '')
        .replace(/^行程[:：]?/i, '')
        .replace(/行程$/i, '')
        .trim();

      if (cleanToken && !isNaN(cleanToken)) {
        const queryNum = parseFloat(cleanToken);
        if (cleanToken.includes('.')) {
          if (travelFixed2.startsWith(cleanToken)) return true;
          if (travelStr.startsWith(cleanToken)) return true;
          if (Math.abs(travelNum - queryNum) < 0.001) return true;
        } else {
          if (Math.floor(travelNum) === parseInt(cleanToken, 10)) return true;
        }
      }
    }

    return false;
  });
}

export default function SwitchSettingTab({ 
  currentAxis, 
  onSelectAxis, 
  deviceProfile,
  selectedKeysCount = 0,
  keyCount = 64,
  onApplyToSelected,
  onApplyToAll,
  allAxes = [],
  primaryAxisKeyword = '神马',
  primaryAxisBadge = '出厂默认',
}) {
  const { t, language } = useI18n();
  const [activeBrand, setActiveBrand] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredSwitch, setHoveredSwitch] = useState(null);
  const [isBrowsingFullLibrary, setIsBrowsingFullLibrary] = useState(false);
  const [showUnlockWarningModal, setShowUnlockWarningModal] = useState(false);

  // 轴体卡片小字属性与品牌国际化（轴体名称本身保持中文不翻译）
  const formatBadge = (badge) => {
    if (!badge) return '';
    if (language === 'zh-CN') return badge;
    if (badge === '其它' || badge === '其他') return 'Other';
    if (badge === '轴体') return 'Switch';
    if (badge === '佳达隆原厂') return 'Gateron OEM';
    if (badge === '正牌科电') return 'TTC';
    if (badge === '江湾') return 'Jiangwan';
    if (badge === '环诺') return 'Huano';
    if (badge === '冠泰') return 'Outemu';
    return badge;
  };

  const formatBrand = (brand) => {
    const raw = brand?.replace(/\s*\(.*\)/, '') || '';
    if (!raw) return language === 'zh-CN' ? '星闪' : 'NearLink';
    if (language === 'zh-CN') return raw;
    if (raw === '其它' || raw === '其他') return 'Other';
    if (raw === '佳达隆') return 'Gateron';
    if (raw === '正牌科电') return 'TTC';
    if (raw === '江湾') return 'Jiangwan';
    if (raw === '环诺') return 'Huano';
    if (raw === '冠泰') return 'Outemu';
    if (raw === '星闪') return 'NearLink';
    return raw;
  };

  // * 不再内置任何品牌轴体库：
  //   只认「当前机型配置文件（探针档案 / 后台导入）」里自带的 supportedSwitches。
  //   没有这份数据时，页面直接展示「全轴体数据库」，并给出与解锁全库一致的警示。
  const supportedList = useMemo(() => {
    const own = deviceProfile?.supportedSwitches;
    return (Array.isArray(own) && own.length > 0) ? own : null;
  }, [deviceProfile]);

  const hasBoundAxes = useMemo(
    () => Array.isArray(supportedList) && supportedList.length > 0,
    [supportedList]
  );

  // 全量已鉴权官方真实轴体库 (通过官网与驱动官方库鉴权，排除未核准的虚假/实验轴体，并严格按归一化键消除重复项)
  const authenticatedAxes = useMemo(() => {
    const rawList = (allAxes && allAxes.length > 0) ? allAxes : (axisService.axes || PRIMARY_AXES);
    const seen = new Set();
    const result = [];
    rawList.forEach((a) => {
      if (!a || a.verified === false || a.isOfficial === false) return;
      const formattedName = formatAxisName(a.name);
      // * 与 axisService 同一套归一化：先剥「磁轴」再剥「轴」，
      //   否则「星瞳磁轴」归一成「星瞳磁」而清单里的「星瞳轴」是「星瞳」，导致漏显示
      const canonicalKey = getAxisCanonicalKey(formattedName);
      if (seen.has(canonicalKey)) return; // 界面层双重保险过滤重复项
      seen.add(canonicalKey);
      const safeTravel = Number(a.maxTravel || a.travel || 3.50);
      result.push({
        ...a,
        id: a.id,
        hardwareAxisId: a.hardwareAxisId || a.id,
        name: formattedName,
        travel: safeTravel,
        maxTravel: safeTravel,
        driveRange: Number(a.driveRange || safeTravel - 0.20),
        recommendedAP: Number(a.recommendedAP || (safeTravel > 3.0 ? 0.35 : 0.30)),
        minActuationPoint: Number(a.minActuationPoint || 0.05),
        brand: a.brand || '星闪校准',
        color: a.color || '#2563eb',
        badge: (!isGenericCertBadge(a.badge) ? a.badge : (a.name.includes(primaryAxisKeyword) ? primaryAxisBadge : '')),
        desc: a.description || `${a.brand || ''} ${formattedName} 磁轴，行程 ${safeTravel}mm`,
        isOfficial: true,
        verified: true
      });
    });
    return result;
  }, [allAxes, primaryAxisKeyword, primaryAxisBadge]);

  // 当前机型官方专属支持的轴体列表 (针对 DV63、AE64、ES68 等成品键盘过滤，严格规范键精准匹配，绝不漏匹配或串台)
  const supportedAxes = useMemo(() => {
    if (!hasBoundAxes || !Array.isArray(supportedList)) return authenticatedAxes;
    const normalizeName = (s) => {
      if (!s) return '';
      let str = getAxisCanonicalKey(s);
      if (str === '白磁' || str === '001') return '白空';
      if (str === '赤乌') return '赤芮';
      if (str === '苍雪') return '雪曜';
      if (str === '冰雪') return '冰曜';
      if (str === '灵双') return '海妖';
      if (str === '翡翠·魔王' || str === '翡翠魔王') return '极磁-墨玉';
      if (str === '磁神·三元素' || str === '磁神三元素') return '极磁-流元';
      if (str === '磁神pro半' || str === '磁神半') return '极磁-灼华';
      if (str === '双星') return '溯星';
      if (str === '天方pro') return '天寿pro';
      if (str === '孤傲') return '形意';
      if (str === '冰皇') return '冰空';
      if (str === '琉璃pro' && !str.includes('佳达隆')) return '苍澜pro';
      if (str === '冰极万磁') return 'ur冰极';
      if (str === '国度') return '极光';
      return str;
    };
    const supCanonicalSet = new Set(supportedList.map(normalizeName));
    const matched = authenticatedAxes.filter(a => {
      const n = normalizeName(a.name);
      const sn = normalizeName(a.shortName);
      return supCanonicalSet.has(n) || supCanonicalSet.has(sn);
    });
    return matched.length > 0 ? matched : authenticatedAxes;
  }, [authenticatedAxes, hasBoundAxes, supportedList]);

  // 根据当前模式决定的轴体集合：若绑定了专属轴体库且未解锁全库，仅显示专属轴体；未绑定或已解锁则显示全量鉴权库
  // 无专属轴体库（= 没有该机型的配置文件数据）时，默认按「全轴体数据库」展示
  const isFullLibraryMode = !hasBoundAxes || isBrowsingFullLibrary;
  const currentScopeAxes = useMemo(() => {
    if (!isFullLibraryMode) return supportedAxes;
    return authenticatedAxes;
  }, [isFullLibraryMode, supportedAxes, authenticatedAxes]);

  // 动态品牌分类选项：首项为全部(${currentScopeAxes.length})，后续展示有包含轴体的品牌，不重复追加全部
  const brandTabs = useMemo(() => {
    const isEn = language !== 'zh-CN';
    const tabs = [{ id: 'all', label: `${t('switches.allBrands', '全部')} (${currentScopeAxes.length})` }];

    // 计算各大品牌在当前有效轴体范围内的真实数量
    const wuqueCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'wuque').length;
    const huannuoCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'huannuo').length;
    const jwCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'jiangwan').length;
    const gatCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'gateron').length;
    const ttcCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'ttc').length;
    const guantaiCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'guantai').length;
    const otherCount = currentScopeAxes.filter(s => getSwitchBrandCategory(s) === 'other').length;

    if (jwCount > 0) {
      tabs.push({ id: 'jiangwan', label: `${isEn ? 'Jiangwan' : '江湾'} (${jwCount})` });
    }
    if (gatCount > 0) {
      tabs.push({ id: 'gateron', label: `${isEn ? 'Gateron' : '佳达隆'} (${gatCount})` });
    }
    if (ttcCount > 0) {
      tabs.push({ id: 'ttc', label: `${isEn ? 'TTC' : '正牌科电'} (${ttcCount})` });
    }
    if (wuqueCount > 0) {
      tabs.push({ id: 'wuque', label: `Wuque Studio (${wuqueCount})` });
    }
    if (huannuoCount > 0) {
      tabs.push({ id: 'huannuo', label: `${isEn ? 'Huano' : '环诺'} (${huannuoCount})` });
    }
    if (guantaiCount > 0) {
      tabs.push({ id: 'guantai', label: `${isEn ? 'Outemu' : '冠泰'} (${guantaiCount})` });
    }
    if (otherCount > 0) {
      tabs.push({ id: 'other', label: `${isEn ? 'Other' : '其它'} (${otherCount})` });
    }

    return tabs;
  }, [currentScopeAxes, language, t]);

  // 当可用品牌切换时，若当前选中的分类在新列表中不存在，平滑回落到第一分类
  useEffect(() => {
    if (!brandTabs.some(b => b.id === activeBrand)) {
      setActiveBrand(brandTabs[0]?.id || 'all');
    }
  }, [brandTabs, activeBrand]);

  // 综合计算在当前选中品牌及搜索关键词下展示的轴体列表
  const displayedSwitches = useMemo(() => {
    let list = [];
    if (activeBrand === 'all') {
      list = currentScopeAxes;
    } else {
      list = currentScopeAxes.filter(a => getSwitchBrandCategory(a) === activeBrand);
    }

    if (searchQuery.trim()) {
      return list.filter(s => matchSwitch(s, searchQuery));
    }
    return list;
  }, [activeBrand, currentScopeAxes, searchQuery]);

  // 全库在当前搜索关键词下的匹配结果
  const fullLibraryMatches = useMemo(() => {
    if (!searchQuery.trim()) return currentScopeAxes;
    return currentScopeAxes.filter(s => matchSwitch(s, searchQuery));
  }, [currentScopeAxes, searchQuery]);

  // 点击选轴安全包裹：保证传递给外部的轴体对象 100% 具备 travel、maxTravel、recommendedAP
  const handleSelectAxis = (sw) => {
    const travelVal = Number(sw.maxTravel || sw.travel || 3.50);
    const safeSw = {
      ...sw,
      id: sw.id,
      name: sw.name,
      travel: travelVal,
      maxTravel: travelVal,
      recommendedAP: Number(sw.recommendedAP || (travelVal > 3.0 ? 0.35 : 0.30)),
      minActuationPoint: Number(sw.minActuationPoint || 0.05),
      brand: sw.brand || '星闪校准',
      color: sw.color || '#2563eb',
      badge: (!isGenericCertBadge(sw.badge) ? sw.badge : ''),
      desc: sw.desc || sw.description || `${sw.name} 磁轴`,
      isOfficial: true,
      verified: true
    };
    onSelectAxis(safeSw);
  };

  return (
    <div
      data-glass="panel"
      className="panel-operation panel-operation-bottom af-lg-panel af-squircle min-h-0 select-none flex flex-col justify-between overflow-hidden relative"
    >
      <div className="operation-columns flex-1 min-h-0">
        {/* 左侧品牌紧凑胶囊栏 */}
        <div className="col flex flex-col justify-between shrink-0" style={{ flex: '0 0 190px' }}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center font-title tracking-wider">
                <Layers className="w-3.5 h-3.5 mr-1.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                {t('switches.brandSelection', '轴体品牌分类')}
              </h3>
            </div>

            <div className="space-y-1">
              {brandTabs.map((b) => {
                const active = activeBrand === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveBrand(b.id)}
                    className={`w-full py-1.5 px-2.5 rounded-[var(--radius-control)] border text-left transition-[background-color,border-color,color] duration-150 text-xs font-semibold cursor-pointer flex items-center justify-between ${
                      active
                        ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)]'
                        : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent-color)]/45 hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate">{b.label}</span>
                    {active && <Check className="w-3 h-3 shrink-0" strokeWidth={2} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 底部机型与出厂硬件标定库信息 / 未绑定轴体库警示 */}
          {!hasBoundAxes ? (
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-[var(--radius-subcard)] space-y-1.5 text-xs text-[var(--text-secondary)] shrink-0 mt-2">
              <div className="flex items-center font-semibold text-amber-600 dark:text-amber-400 font-title tracking-wider text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5 mr-1 shrink-0 text-amber-500" strokeWidth={1.75} />
                <span>{t('switches.noDedicatedFound', '未检测到专属适配轴体库')}</span>
              </div>
              <p className="text-[10px] text-amber-700/90 dark:text-amber-300/90 leading-relaxed font-medium">
                {t('switches.noDedicatedDesc', '当前键盘在数据库中未绑定专属适配轴体库，正在展示通用全量轴体供参考。')}
              </p>
              <div className="pt-1 border-t border-amber-500/20 text-[10px] text-amber-700/80 dark:text-amber-300/80 leading-normal flex items-start gap-1 font-medium">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{t('switches.probeTip')}</span>
              </div>
            </div>
          ) : (
            <div className="p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-subcard)] space-y-1.5 text-xs text-[var(--text-secondary)] shrink-0 mt-2">
              <div className="flex items-center font-semibold text-[var(--text-primary)] font-title tracking-wider text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-500 shrink-0" strokeWidth={1.75} />
                <span>{t('switches.authDbTitle', '官网真实轴体鉴权库')}</span>
              </div>
              <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed font-medium">
                {t('switches.authDbDesc')}
              </p>
              <div className="pt-1 border-t border-[var(--border-hairline)] text-[10px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                <Cpu className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span>{t('switches.currentModelLabel', '当前机型:')} {deviceProfile?.shortName || deviceProfile?.model || 'AE64-MAX'} ({t('switches.factoryDefaultLabel', '出厂标配:')} {deviceProfile?.defaultAxis || '磁玉 Pro'})</span>
              </div>
            </div>
          )}
        </div>

        {/* 右侧轴体高密度紧凑平铺网格区 */}
        <div className="col flex flex-col justify-between min-h-0 flex-1 ml-4 pl-4 border-l border-[var(--border-hairline)]">
          <div className="flex flex-col flex-1 min-h-0">
            {/* 顶栏：分类标题、机型模式切换与快速搜索 */}
            <div className="flex items-center justify-between mb-2 pb-2 border-b border-[var(--border-hairline)] shrink-0 gap-3">
              <div className="flex items-center gap-2.5 shrink-0">
                <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center font-title tracking-wider shrink-0">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{brandTabs.find(b => b.id === activeBrand)?.label}</span>
                  <span className="ml-2 text-xs text-[var(--text-secondary)] font-normal font-mono tabular-nums">
                    ({t('switches.switchesCount', { count: displayedSwitches.length })})
                  </span>
                </h3>

                {/* 若键盘已绑定专属轴体库：提供解锁全量轴体库浏览设置的按钮 */}
                {hasBoundAxes && (
                  !isBrowsingFullLibrary ? (
                    <button
                      type="button"
                      onClick={() => setShowUnlockWarningModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] text-[10px] font-semibold transition-colors cursor-pointer shrink-0"
                      title={t('switches.browseAllDbBtn', '浏览软件全轴体库设置')}
                    >
                      <Globe className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                      <span>{t('switches.browseAllDbBtn', '浏览软件全轴体库设置')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsBrowsingFullLibrary(false)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-control)] bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold transition-colors cursor-pointer hover:bg-amber-500/25 shrink-0"
                      title={t('switches.unlockedFullBadge', '已解锁全库 (点击锁定本机轴体)')}
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" strokeWidth={1.75} />
                      <span>{t('switches.unlockedFullBadge', '已解锁全库 (点击锁定本机轴体)')}</span>
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                {/* 选键状态徽章 */}
                {selectedKeysCount > 0 ? (
                  <Badge variant="success" size="md" className="font-mono font-semibold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={1.75} />
                    <span>{t('switches.targetKeysCount', { count: selectedKeysCount })}</span>
                  </Badge>
                ) : (
                  <Badge variant="warning" size="md" className="font-semibold shrink-0" title={t('switches.selectKeysPromptTip')}>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" strokeWidth={1.75} />
                    <span>{t('switches.noKeysSelectedBadge')}</span>
                  </Badge>
                )}

                <div className="relative shrink-0">
                  <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                  <input 
                    type="text"
                    placeholder={t('switches.searchPlaceholder', '搜索轴体名称、品牌或行程规格...')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-7 pr-6 py-1 bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-xs focus:outline-none focus:border-[var(--accent-color)] w-44 sm:w-48 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer w-3.5 h-3.5 flex items-center justify-center rounded-[var(--radius-pill)] hover:bg-[var(--surface-card)]"
                      title={t('common.clearSearch', '清空搜索')}
                    >
                      <X className="w-3 h-3" strokeWidth={2} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 高密度轴体卡片平铺网格 */}
            <div 
              className="flex-1 overflow-y-auto pt-1 pb-1.5 px-1 -mx-1"
              onScroll={() => setHoveredSwitch(null)}
            >
              {displayedSwitches.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                  <div className="w-12 h-12 rounded-[var(--radius-pill)] bg-[var(--surface-elevated)] flex items-center justify-center mb-3 text-[var(--text-muted)] border border-[var(--border-hairline)]">
                    <Search className="w-5 h-5 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] mb-1 font-title tracking-wider">
                    {t('switches.noMatchesFound', '当前分类未找到匹配轴体')}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mb-3 max-w-sm leading-relaxed">
                    {t('switches.noMatchesDesc', { query: searchQuery })}
                  </div>
                  {activeBrand !== 'all' && fullLibraryMatches.length > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveBrand('all')}
                      icon={<Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    >
                      {t('switches.viewAllMatches', { count: fullLibraryMatches.length })}
                    </Button>
                  )}
                  {hasBoundAxes && !isBrowsingFullLibrary && (
                    <button
                      type="button"
                      onClick={() => setShowUnlockWarningModal(true)}
                      className="mt-2 text-xs text-[var(--accent-color)] hover:underline cursor-pointer"
                    >
                      {t('switches.unlockSearchPrompt', '解锁【浏览软件全轴体库】继续搜索全部 220+ 款轴体 →')}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(225px,1fr))] gap-2.5">
                  {displayedSwitches.map((sw) => {
                    const isSelected = currentAxis?.name === sw.name || currentAxis?.id === sw.id;
                    const travelNum = Number(sw.maxTravel || sw.travel || 3.50);
                    return (
                      <div
                        key={`${sw.id}-${sw.name}`}
                        onClick={() => handleSelectAxis(sw)}
                        onMouseEnter={(e) => setHoveredSwitch({ sw, rect: e.currentTarget.getBoundingClientRect() })}
                        onMouseLeave={() => setHoveredSwitch(null)}
                        className={`af-hover-card p-2.5 rounded-[var(--radius-subcard)] border transition-[background-color,border-color,color] duration-150 cursor-pointer flex items-center justify-between relative group ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/35'
                            : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 hover:bg-[var(--surface-card)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* 紧凑 3D 图标 */}
                          <div className="shrink-0">
                            <Switch3DIcon color={sw.color} size={30} />
                          </div>

                          {/* 轴体名称与行程（轴体中文原名 100% 保留） */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors truncate">
                                {sw.name}
                              </span>
                              {isSelected && (
                                <span className="w-3.5 h-3.5 rounded-[var(--radius-pill)] bg-[var(--accent-color)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                                  <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              {/* 行程深度高对比度徽章 */}
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[11px] px-1.5 py-0.5 rounded-[var(--radius-keycap)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] shrink-0">
                                <span 
                                  className="w-1.5 h-1.5 rounded-[var(--radius-pill)] shrink-0 border border-black/20 dark:border-white/20" 
                                  style={{ backgroundColor: (sw.color && sw.color !== '#ffffff' && sw.color !== '#fff') ? sw.color : '#3b82f6' }} 
                                />
                                <span>{travelNum.toFixed(2)}mm</span>
                              </span>
                              {sw.badge && !isGenericCertBadge(sw.badge) && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-[var(--radius-keycap)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)] font-medium truncate max-w-[70px]">
                                  {formatBadge(sw.badge)}
                                </span>
                              )}
                              <span className="text-[10px] text-[var(--text-muted)] truncate">
                                · {formatBrand(sw.brand)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 底部实时状态条 */}
          <div className="pt-2 mt-2 border-t border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <div className="text-xs text-[var(--text-secondary)]">
              {t('switches.currentSwitchLabel', '当前轴体:')} <strong className="text-[var(--accent-color)] font-semibold">{currentAxis?.name || '神马轴'}</strong> (<span className="font-mono tabular-nums">{Number(currentAxis?.maxTravel || currentAxis?.travel || 3.45).toFixed(2)}mm</span>)
            </div>

            <div className="flex items-center gap-2">
              {selectedKeysCount > 0 ? (
                <Badge variant="success" size="md" className="font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" strokeWidth={1.75} />
                  <span>{t('switches.readyToApplyToKeys', { count: selectedKeysCount })}</span>
                </Badge>
              ) : (
                <Badge variant="warning" size="md" className="font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" strokeWidth={1.75} />
                  <span>{t('switches.selectKeysFirstTip')}</span>
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 统一风格的浮动悬浮窗 Tooltip */}
      {hoveredSwitch && hoveredSwitch.rect && (() => {
        const rect = hoveredSwitch.rect;
        const tooltipWidth = 286;
        const idealLeft = Math.round(rect.left + rect.width / 2 - tooltipWidth / 2);
        const finalLeft = Math.max(16, Math.min(window.innerWidth - tooltipWidth - 16, idealLeft));
        const placeAbove = rect.top > 250;
        const sw = hoveredSwitch.sw;
        const swTravel = Number(sw.maxTravel || sw.travel || 3.50);

        return (
          <div
            style={{
              position: 'fixed',
              left: `${finalLeft}px`,
              ...(placeAbove 
                ? { bottom: `${Math.max(12, Math.round(window.innerHeight - rect.top + 8))}px`, top: 'auto' }
                : { top: `${Math.round(rect.bottom + 8)}px`, bottom: 'auto' }
              ),
              transform: 'none',
              zIndex: 99999,
              pointerEvents: 'none',
              WebkitFontSmoothing: 'antialiased',
              MozOsxFontSmoothing: 'grayscale',
              textRendering: 'geometricPrecision',
            }}
            className="af-lg-panel af-squircle af-popover-enter w-[286px] bg-[var(--surface-glass-modal,var(--surface-glass-card))] rounded-[var(--radius-subcard)] p-3 border border-[var(--border-hairline)] shadow-2xl text-xs select-none text-[var(--text-primary)]"
          >
            {/* 顶栏：3D图标 + 轴体全名 + 行程徽标 */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-hairline)]">
              <div className="flex items-center gap-2 min-w-0">
                <Switch3DIcon color={sw.color} size={28} />
                <div className="min-w-0">
                  <div className="font-semibold text-[13px] leading-tight text-[var(--text-primary)] truncate font-title tracking-wider">
                    {sw.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] font-medium truncate mt-0.5">
                    {sw.brand}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[11px] px-2 py-0.5 rounded-[var(--radius-keycap)] bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)] shrink-0">
                <span
                  className="w-1.5 h-1.5 rounded-[var(--radius-pill)] shrink-0 border border-black/20 dark:border-white/20"
                  style={{ backgroundColor: (sw.color && sw.color !== '#ffffff' && sw.color !== '#fff') ? sw.color : '#3b82f6' }}
                />
                <span>{swTravel.toFixed(2)}mm</span>
              </span>
            </div>

            {/* 详细描述与标定规格 */}
            <div className="space-y-1.5">
              {sw.badge && !isGenericCertBadge(sw.badge) && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[var(--text-secondary)] font-medium">{t('switches.factoryPositionLabel', '出厂定位:')}</span>
                  <span className="px-1.5 py-0.5 rounded-[var(--radius-keycap)] text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/25">
                    {formatBadge(sw.badge)}
                  </span>
                </div>
              )}
              <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-normal">
                {sw.desc || t('switches.defaultAxisDesc', { brand: formatBrand(sw.brand) })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 跨型号轴体库浏览与设置风险提示 Modal */}
      <Modal
        open={showUnlockWarningModal}
        onClose={() => setShowUnlockWarningModal(false)}
        size="sm"
        ariaLabel={t('switches.riskModalTitle', '跨型号轴体库浏览与设置风险警告')}
        title={
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[var(--radius-control)] bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <span className="truncate">{t('switches.riskModalTitle', '跨型号轴体库浏览与设置风险警告')}</span>
          </span>
        }
        subtitle={t('switches.riskModalSubtitle', { count: supportedAxes.length })}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowUnlockWarningModal(false)}
            >
              {t('switches.cancelReturn', '取消返回')}
            </Button>
            <button
              type="button"
              onClick={() => {
                setIsBrowsingFullLibrary(true);
                setShowUnlockWarningModal(false);
              }}
              className="af-press h-8 px-4 rounded-[var(--radius-control)] bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer transition-[background-color,scale] duration-150 inline-flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{t('switches.acknowledgeRiskUnlock', '已知晓风险，解锁全库浏览')}</span>
            </button>
          </>
        }
      >
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-[var(--radius-subcard)] space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>{t('switches.fullDbWarning')}</div>
          </div>
          <div className="flex items-start gap-2">
            <Magnet className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>{t('switches.fluxWarning')}</div>
          </div>
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>{t('switches.recoveryGuide')}</div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
