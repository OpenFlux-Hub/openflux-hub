import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  ArrowRight,
  Cable,
  Radio,
  Zap,
  Keyboard,
  Mouse,
  Puzzle,
  Layers,
  RefreshCw,
  FolderUp,
  Store,
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { resolveHomeCardModelName, resolveHardwareNameOnly } from '../utils/deviceName';
import { resolveLayoutForProfile } from '../constants/keyboardLayouts';
import { useGlassTiltSpotlight, WakeupNumber } from './motion';
import { BatteryPill } from '../ui-kit/index.js';
import ExtensionDiscoveryBanner from './ExtensionDiscoveryBanner.jsx';
import MiniKeyboardSvg from './MiniKeyboardSvg';
import MiniMouseSvg from './MiniMouseSvg.jsx';
import { CardBorderBeam } from './motion/CardBorderBeam.jsx';
import kutazeAvatar from '../assets/avatar_kutaze.png';

function HomeDeviceCard({
  dev,
  idx,
  active,
  showBorderBeam,
  modelName,
  brandName,
  cleanLayout,
  layoutData,
  layoutKey,
  devConn,
  devMaxRate,
  t,
  addToast,
  onEnterDevice,
  onConnectSpecific,
}) {
  const { cardRef } = useGlassTiltSpotlight({ maxTilt: 3.2, spotSize: 260 });
  const trayRef = useRef(null);
  const kbSvgRef = useRef(null);
  const isMouse = dev.category === 'mouse';
  const hasDock =
    isMouse &&
    Array.isArray(dev.companions) &&
    dev.companions.some(
      (c) =>
        c &&
        (c.companionRole === 'dock' ||
          c.protocolFamily === 'magdock' ||
          c.productId === 0x1012)
    );
  const captureOriginRect = () => {
    const heroNode = isMouse
      ? kbSvgRef.current?.querySelector('svg[data-mold]') || kbSvgRef.current
      : kbSvgRef.current;
    const rect =
      heroNode?.getBoundingClientRect() ||
      trayRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  };
  const buildTransitionMeta = () => ({
    category: dev.category || 'keyboard',
    modelName,
    modelId: dev.modelKey || dev.protocolFamily || null,
    productId: dev.productId ?? null,
    hasDock,
    layout: layoutData,
    layoutKey,
  });
  const vidPidTitle =
    dev.vendorId != null && dev.productId != null
      ? `VID: 0x${dev.vendorId.toString(16)} PID: 0x${dev.productId.toString(16)}`
      : undefined;

  return (
    <div
      ref={cardRef}
      data-glass="panel"
      onClick={() => {
        const originRect = captureOriginRect();
        const meta = buildTransitionMeta();
        if (active) {
          onEnterDevice?.(dev, originRect, meta);
        } else {
          onConnectSpecific?.(dev, originRect, meta);
          addToast({ message: t('home.connectingToast', { model: modelName }), type: 'info' });
        }
      }}
      style={{
        '--stagger-i': idx,
      }}
      className={`home-device-card group relative af-lg-card af-lg-interactive af-squircle af-squircle-shadow-host af-spotlight-card af-bento-stagger af-press rounded-[var(--radius-card)] p-1.5 cursor-pointer flex flex-col justify-between overflow-visible theme-component-layer ${
        showBorderBeam ? 'af-border-beam' : ''
      } ${
        active
          ? 'hover:border-[var(--accent-color)]/45'
          : 'hover:border-[var(--accent-color)]/35'
      }`}
    >
      <div className="af-spotlight-glow" aria-hidden="true" />
      {showBorderBeam && <CardBorderBeam />}

      {/* 静谧硬件展示舞台 (对齐 Apple 同心圆角: 外 R18 - 间距 6px = 内 R12，跟随半径主题动态推导) */}
      <div
        ref={trayRef}
        data-kb-preview-tray="true"
        className="relative h-[184px] af-lg-inset af-squircle rounded-[var(--radius-in-card-6)] flex items-center justify-center overflow-hidden px-4"
        style={{ '--squircle-radius': 'var(--radius-in-card-6, 12px)' }}
      >
        <div className="absolute top-2.5 left-3 flex items-center gap-1.5 z-10">
          {cleanLayout && (
            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--surface-card)]/85 border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-secondary)]">
              {cleanLayout}
            </span>
          )}
          {dev.isMock && (
            <span className="px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/25 text-[10px] font-semibold text-[var(--accent-color)]">
              模拟预览
            </span>
          )}
        </div>

        <div className="absolute top-2.5 right-3 flex items-center gap-1.5 z-10">
          <BatteryPill
            hasBattery={Boolean(dev.hasBattery)}
            batteryPercent={dev.batteryPercent}
            charging={Boolean(dev.charging)}
            size="sm"
          />
          {active ? (
            <div className="af-status-capsule border border-emerald-500/25">
              <span className="af-status-breathe-dot" />
              <span>{t('home.connected')}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)]/45" />
              <span className="text-[var(--text-secondary)]">{t('home.inactive')}</span>
            </div>
          )}
        </div>

        {hasDock && (
          <span
            data-testid="home-card-dock-badge"
            className="absolute bottom-2.5 right-3 z-10 px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--surface-card)]/88 border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-secondary)]"
          >
            含磁吸底座
          </span>
        )}

        {/* 设备视觉舞台：鼠标与驱动页共享高精 MouseMoldSvg（主页仅展示居中鼠标本体，不额外渲染底座图片） */}
        <div
          ref={kbSvgRef}
          className={`inline-flex items-center justify-center ${isMouse ? 'mt-5' : ''}`}
        >
          {isMouse ? (
            <MiniMouseSvg
              modelId={dev.modelKey || dev.protocolFamily || null}
              productId={dev.productId ?? null}
              productName={modelName}
              hasDock={hasDock}
              highlightAccent={active}
              className="h-[122px] w-auto px-2"
              ariaLabel={modelName}
            />
          ) : (
            <MiniKeyboardSvg
              layout={layoutData}
              layoutKey={layoutKey}
              highlightWasd={active}
              className={`w-56 h-32 transition-colors duration-200 ${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
            />
          )}
        </div>
      </div>

      {/* 底部紧凑信息区：Row 1 真实硬件名称 + 进入驱动；Row 2 协议/回报率/品牌 */}
      <div className="pt-3 px-2 pb-1.5 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[17px] font-semibold font-title device-card-name tracking-tight text-[var(--text-primary)] leading-snug break-words min-w-0 flex-1">
            {modelName}
          </h3>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const originRect = captureOriginRect();
              const meta = buildTransitionMeta();
              if (active) {
                onEnterDevice?.(dev, originRect, meta);
              } else {
                onConnectSpecific?.(dev, originRect, meta);
                addToast({ message: t('home.connectingToast', { model: modelName }), type: 'info' });
              }
            }}
            className={`af-press px-3 py-1.5 text-xs rounded-[var(--radius-control)] font-medium transition-[background-color,border-color,color,scale] flex items-center gap-1 shrink-0 cursor-pointer ${
              active
                ? 'bg-[var(--accent-color)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)]'
                : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]'
            }`}
          >
            {active ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{t('home.enterDriver')}</span>
              </>
            ) : (
              <>
                <span>{t('home.connectNow')}</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </>
            )}
          </button>
        </div>

        <div
          className="flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)] font-mono tabular-nums"
          title={vidPidTitle}
        >
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <span className="flex items-center gap-1 shrink-0">
              <Cable className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span>{devConn}</span>
            </span>
            {Number(devMaxRate) > 0 && (
              <span className="flex items-center gap-1 shrink-0">
                <Zap className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.5} />
                <WakeupNumber value={devMaxRate} suffix="Hz" />
              </span>
            )}
          </div>
          {brandName && brandName !== modelName && (
            <span className="text-[11px] font-sans text-[var(--text-secondary)] truncate shrink-0">
              {brandName}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// 主页设备管理中心 (多设备平铺：一台设备一张卡，仅显示真实可连接且可配置的硬件)
export default function DeviceHomeView({
  isConnected = false,
  devices = [],
  activeDevice = null,
  hardwareInfo = null,
  deviceName = '键盘',
  deviceLabel = 'USB 极速有线磁轴',
  maxRate = 8000,
  activeLayout = null,
  activeLayoutKey = null,
  isScanning = false,
  onRefreshDevices,
  onConnectDevice,
  onConnectSpecific,
  onEnterDevice,
  onOpenGlobalSettings,
  onOpenExtensions = null,
  enabledExtensionCount = 1,
  emptyShellMode = false,
  onToggleEmptyShellMode = null,
  onImportLocalArchive = null,
  demoMockEnabled = false,
  onToggleDemoMock = null,
  recommendedExtensions = [],
  onInstallRecommended = null,
  onDismissRecommendation = null,
}) {
  const { addToast } = useToast();
  const { language, t } = useI18n();
  const [categoryFilter, setCategoryFilter] = useState('all');

  const categoryCounts = useMemo(() => {
    const counts = { all: devices.length, keyboard: 0, mouse: 0, other: 0 };
    devices.forEach((d) => {
      const cat = d?.category || 'keyboard';
      if (cat === 'keyboard') counts.keyboard += 1;
      else if (cat === 'mouse') counts.mouse += 1;
      else counts.other += 1;
    });
    return counts;
  }, [devices]);

  const filteredDevices = useMemo(() => {
    if (categoryFilter === 'all') return devices;
    return devices.filter((d) => {
      const cat = d?.category || 'keyboard';
      if (categoryFilter === 'other') return cat !== 'keyboard' && cat !== 'mouse';
      return cat === categoryFilter;
    });
  }, [devices, categoryFilter]);

  const translateLayoutName = (layoutStr, lang) => {
    if (!layoutStr) return '';
    if (!lang || lang.startsWith('zh')) return layoutStr;
    if (lang.startsWith('ja')) {
      return layoutStr
        .replace(/左移/g, '左シフト ')
        .replace(/右移/g, '右シフト ')
        .replace(/标准/g, '標準 ')
        .replace(/客制化/g, 'カスタム ')
        .replace(/全尺寸/g, 'フルサイズ ')
        .replace(/配列/g, '配列')
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (!lang.startsWith('en')) return layoutStr;
    return layoutStr
      .replace(/左移/g, 'Left-shifted ')
      .replace(/右移/g, 'Right-shifted ')
      .replace(/标准/g, 'Standard ')
      .replace(/客制化/g, 'Custom ')
      .replace(/全尺寸/g, 'Full-size ')
      .replace(/配列/g, ' Layout')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const translateConnLabel = (connStr, lang) => {
    if (!connStr) return '';
    if (!lang || lang.startsWith('zh')) return connStr;
    if (lang.startsWith('ja')) {
      if (/极速有线|有线/i.test(connStr)) return 'USB 高速有線';
      if (/星闪无线|无线/i.test(connStr)) return 'NearLink ワイヤレス';
      if (/蓝牙/i.test(connStr)) return 'Bluetooth LE';
      return connStr;
    }
    if (!lang.startsWith('en')) return connStr;
    if (/极速有线|有线/i.test(connStr)) return 'USB Ultra Wired';
    if (/星闪无线|无线/i.test(connStr)) return 'NearLink Wireless';
    if (/蓝牙/i.test(connStr)) return 'Bluetooth LE';
    return connStr;
  };

  const translateBrandName = (brandStr, lang) => {
    if (!brandStr) return '';
    if (!lang || lang.startsWith('zh')) return brandStr;
    if (lang.startsWith('ja')) {
      if (brandStr === '星闪客制化') return 'SparkLink カスタム';
      if (brandStr === 'iMK 工作室') return 'iMK スタジオ';
      return brandStr;
    }
    if (!lang.startsWith('en')) return brandStr;
    if (brandStr === '星闪客制化') return 'SparkLink Custom';
    if (brandStr === 'iMK 工作室') return 'iMK Studio';
    return brandStr;
  };

  const isActive = (dev) =>
    Boolean(
      (isConnected &&
        activeDevice &&
        ((dev.vendorId != null && dev.productId != null && dev.vendorId === activeDevice.vendorId && dev.productId === activeDevice.productId) ||
         (dev.id && activeDevice.id && dev.id === activeDevice.id))) ||
      dev.connected
    );

  let activeBeamCount = 0;

  return (
    <div className="relative z-10 flex flex-col flex-1 h-full w-full bg-transparent text-[var(--text-primary)] select-none overflow-y-auto custom-scrollbar theme-page-layer">

      {/* 顶部标题区（与下方全部内容共享同一根 max-w-[1440px] mx-auto 左右对齐主轴） */}
      <div className="px-8 lg:px-10 pt-7 pb-4">
        <div className="w-full max-w-[1440px] mx-auto">
        <div className="flex items-center justify-between gap-4">
          <div
            data-glass="capsule"
            data-testid="home-header-capsule"
            className="af-lg-capsule home-glass-control inline-flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 px-4 py-2 rounded-[var(--radius-pill)] min-w-0 max-w-full"
          >
            <h1 className="text-[19px] font-semibold font-title text-[var(--text-primary)] tracking-tight flex items-center gap-2 shrink-0">
              <span>{t('home.myDevices')}</span>
            </h1>
            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-4 w-px bg-[var(--border-hairline)] shrink-0"
            />
            <p className="text-[12.5px] font-medium text-[var(--text-secondary)] truncate">
              {devices.length > 0
                ? t('home.subtitleConnected', { count: devices.length })
                : enabledExtensionCount === 0
                  ? '0 已装驱动 · 纯空壳底座'
                  : t('home.subtitleEmpty')}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-end">
            {typeof onToggleDemoMock === 'function' && (
              <button
                type="button"
                data-glass="capsule"
                data-testid="home-demo-mock-btn"
                onClick={onToggleDemoMock}
                className={`af-lg-capsule home-glass-control af-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium transition-[border-color,color,scale] cursor-pointer ${
                  demoMockEnabled
                    ? 'text-[var(--accent-color)] border-[var(--accent-color)]/45'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="开启或关闭多品牌扩展模拟设备预览（星闪键盘 / 迈从键盘 / 迈从鼠标+底座）"
              >
                <Layers className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{demoMockEnabled ? '退出模拟预览' : '多品牌预览'}</span>
              </button>
            )}

            {typeof onOpenExtensions === 'function' && (
              <button
                type="button"
                data-glass="capsule"
                data-testid="home-open-extensions-btn"
                onClick={() => onOpenExtensions('installed')}
                className="af-lg-capsule home-glass-control af-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[border-color,color,scale] cursor-pointer"
                title="打开扩展管理与扩展仓库"
              >
                <Puzzle className="w-3.5 h-3.5 text-[var(--accent-color)]" strokeWidth={1.75} />
                <span>扩展中心</span>
              </button>
            )}

            <button
              type="button"
              data-glass="capsule"
              onClick={() => {
                onRefreshDevices?.();
                addToast({ message: t('home.scanToast'), type: 'info' });
              }}
              className="af-lg-capsule home-glass-control af-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[border-color,color,scale] cursor-pointer"
              title={t('home.scanBtnTitle')}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[var(--accent-color)] ${isScanning ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              <span>{isScanning ? t('home.scanningBtn') : t('home.scanBtn')}</span>
            </button>

            {typeof onConnectDevice === 'function' && (
              <button
                type="button"
                data-glass="capsule"
                onClick={onConnectDevice}
                className="af-lg-capsule home-glass-control af-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[border-color,color,scale] cursor-pointer"
                title={t('home.addDeviceTitle')}
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.85} />
                <span>{t('home.addDevice')}</span>
              </button>
            )}
          </div>
        </div>

        {/* 多品类筛选胶囊（全部 / 键盘 / 鼠标 / 其他） */}
        {devices.length > 0 && (
          <div className="mt-3 flex items-center gap-2 flex-wrap" data-testid="home-category-filter">
            {[
              { id: 'all', label: '全部设备', count: categoryCounts.all, icon: Layers },
              { id: 'keyboard', label: '键盘', count: categoryCounts.keyboard, icon: Keyboard },
              { id: 'mouse', label: '鼠标', count: categoryCounts.mouse, icon: Mouse },
              ...(categoryCounts.other > 0 ? [{ id: 'other', label: '其他', count: categoryCounts.other, icon: Puzzle }] : []),
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = categoryFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategoryFilter(item.id)}
                  className={`af-press inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--radius-pill)] text-xs font-medium border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/35'
                      : 'bg-[var(--surface-glass-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{item.label}</span>
                  <span className="text-[10.5px] font-mono opacity-80">{item.count}</span>
                </button>
              );
            })}
          </div>
        )}
        </div>
      </div>

      {/* 主体内容区（与顶栏严格共享同一根 max-w-[1440px] mx-auto 左右齐平主轴） */}
      <div className="flex-1 px-8 lg:px-10 py-3">
        <div className="w-full max-w-[1440px] mx-auto">
        {Array.isArray(recommendedExtensions) && recommendedExtensions.length > 0 && (
          <div className={devices.length > 0 ? 'mb-5 w-full' : 'mb-6 w-full'}>
            <ExtensionDiscoveryBanner
              variant={demoMockEnabled ? 'banner' : 'cards'}
              recommendations={recommendedExtensions}
              onInstallOne={onInstallRecommended}
              onOpenStore={() => onOpenExtensions?.('store')}
              onDismiss={onDismissRecommendation}
            />
          </div>
        )}
        {filteredDevices.length > 0 && (
        <div
          data-testid="home-device-grid"
          className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6"
        >

          {filteredDevices.map((dev, idx) => {
            const active = isActive(dev);
            const showBorderBeam = active && activeBeamCount < 2;
            if (showBorderBeam) {
              activeBeamCount += 1;
            }
            const isThisActive = Boolean(
              activeDevice && (
                dev === activeDevice ||
                dev.hidDevice === activeDevice ||
                (dev.vendorId != null && dev.productId != null && dev.vendorId === activeDevice.vendorId && dev.productId === activeDevice.productId) ||
                (dev.id && activeDevice.id && dev.id === activeDevice.id)
              )
            );
            const realHardwareName = resolveHardwareNameOnly({
              hardwareInfo: isThisActive ? (hardwareInfo || dev.hardwareInfo) : dev.hardwareInfo,
              device: dev,
              hidDevice: dev.hidDevice,
            });
            // 归一化后的设备对象自带档案；优先展示真实硬件读取名称
            const shortModel =
              realHardwareName ||
              dev.displayName ||
              dev.productName ||
              dev.profile?.name ||
              (language?.startsWith('en')
                ? `Device #${idx + 1}`
                : language?.startsWith('ja')
                  ? `デバイス #${idx + 1}`
                  : `外设设备 #${idx + 1}`);
            const devMaxRate =
              dev.maxRate !== undefined
                ? dev.maxRate
                : (dev.profile?.maxPollingRate ?? maxRate);
            const devLayout = dev.layoutName || dev.profile?.layoutName;
            let devConn =
              dev.connectionLabel ||
              dev.profile?.connectionLabel ||
              (language?.startsWith('en')
                ? 'USB Ultra Wired'
                : language?.startsWith('ja')
                  ? 'USB 高速有線'
                  : 'USB 极速有线');

            // 严格清理配列描述中的“如/例如”说明（例如：“左移64配列 (如 AE64-MAX/Su66 Max)” -> “左移64配列”）
            let cleanLayout = (devLayout || '')
              .replace(/[\(（][^()（）]*?(如|例如)[^()（）]*?[\)）]/g, '')
              .trim();

            if (language && !language.startsWith('zh')) {
              cleanLayout = translateLayoutName(cleanLayout, language);
              devConn = translateConnLabel(devConn, language);
            }

            // 提取品牌与型号：若有硬件真实读取名称则原样保留，绝不被预设型号或品牌剥离改写
            let brandName = dev.brand || dev.profile?.brand || dev.profile?.brandName || '';
            let modelName = resolveHomeCardModelName(dev, {
              hardwareInfo,
              activeDevice,
              language,
              index: idx,
            });
            if (!realHardwareName && language?.startsWith('ja') && /^外设设备\s*#/.test(modelName)) {
              modelName = `デバイス #${idx + 1}`;
            }

            // 如果没有独立 brand，从 shortModel 中智能拆解或推断
            if (!brandName) {
              if (/江湾|Everglide/i.test(shortModel)) brandName = '江湾 Everglide';
              else if (/前行者|EWEADN/i.test(shortModel)) brandName = '前行者 EWEADN';
              else if (/VICTKONG|DV63/i.test(shortModel)) brandName = 'VICTKONG';
              else if (/iMK/i.test(shortModel)) brandName = 'iMK 工作室';
              else {
                brandName = language?.startsWith('en')
                  ? 'Custom Keyboard'
                  : language?.startsWith('ja')
                    ? 'カスタムキーボード'
                    : '客制化方案';
              }
            }

            if (language && !language.startsWith('zh')) {
              brandName = translateBrandName(brandName, language);
            }

            if (!realHardwareName) {
              // 仅在无硬件真实名称时对前置品牌名去重（避免误删型号括号内的描述文字）
              if (brandName && modelName.startsWith(brandName)) {
                const after = modelName.slice(brandName.length);
                if (!after || /^[\s·\-_/]/.test(after)) {
                  modelName = after.trim();
                }
              }
              if (!modelName) {
                modelName = shortModel;
              }
            }

            const devLayoutKey = isThisActive
              ? (activeLayoutKey || dev.layoutKey || dev.profile?.layoutKey || null)
              : (dev.layoutKey || dev.profile?.layoutKey || null);
            const devLayoutData = isThisActive && Array.isArray(activeLayout) && activeLayout.length > 0
              ? activeLayout
              : resolveLayoutForProfile(dev.profile || dev);

            return (
              <HomeDeviceCard
                key={dev.id || `${dev.vendorId}-${dev.productId}`}
                dev={dev}
                idx={idx}
                active={active}
                showBorderBeam={showBorderBeam}
                modelName={modelName}
                brandName={brandName}
                cleanLayout={cleanLayout}
                layoutData={devLayoutData}
                layoutKey={devLayoutKey}
                devConn={devConn}
                devMaxRate={devMaxRate}
                t={t}
                addToast={addToast}
                onEnterDevice={onEnterDevice}
                onConnectSpecific={onConnectSpecific}
              />
            );
          })}

        </div>
        )}

        {/* 空状态共享极简工作室卡片微交互样式（0 驱动空壳与等待接入设备共用） */}
        {devices.length === 0 && (
          <style>{`
            @keyframes afEmptyShellDot {
              0%, 100% { opacity: 0.52; }
              50% { opacity: 1; }
            }
            .af-empty-shell-dot {
              animation: afEmptyShellDot 2.8s ease-in-out infinite;
            }
            .af-studio-card {
              box-shadow:
                0 1px 2px color-mix(in srgb, var(--text-primary) 5%, transparent),
                0 10px 28px -18px color-mix(in srgb, var(--text-primary) 12%, transparent);
              transition:
                border-color 180ms ease,
                box-shadow 200ms ease;
            }
            .af-studio-card-interactive:hover {
              border-color: color-mix(in srgb, var(--accent-color) 36%, var(--border-hairline));
              box-shadow:
                0 2px 6px color-mix(in srgb, var(--text-primary) 6%, transparent),
                0 14px 30px -16px color-mix(in srgb, var(--text-primary) 16%, transparent);
            }
            .af-studio-slot {
              transition:
                border-color 180ms ease,
                background-color 180ms ease,
                box-shadow 200ms ease;
            }
            .af-studio-slot:hover {
              border-color: color-mix(in srgb, var(--accent-color) 34%, var(--border-hairline));
              box-shadow: 0 8px 20px -12px color-mix(in srgb, var(--text-primary) 14%, transparent);
            }
            @media (prefers-reduced-motion: reduce) {
              .af-empty-shell-dot {
                animation: none !important;
              }
              .af-studio-card,
              .af-studio-card-interactive,
              .af-studio-slot {
                transition: none !important;
                transform: none !important;
              }
              .af-studio-card-interactive:hover,
              .af-studio-slot:hover {
                transform: none !important;
              }
            }
          `}</style>
        )}

        {/* 空状态提示：0 驱动纯空壳极简工作室引导区 vs 已装驱动待接入设备同款格局 */}
        {devices.length === 0 && enabledExtensionCount === 0 && (
          <section
            data-testid="empty-shell-stage"
            aria-label="OpenFlux Hub 纯空壳模式引导"
            className={`${
              recommendedExtensions.length > 0 ? 'mt-2' : 'mt-5 sm:mt-7'
            } w-full af-page-crossfade theme-component-layer`}
          >
            {/* 顶部极简标题区（左对齐，醒目主标题 + 克制注释） */}
            <header className="mb-8 space-y-3 text-left">
              <div className="inline-flex items-center">
                <span
                  data-testid="empty-shell-status-pill"
                  className="inline-flex items-center gap-2 px-3.5 py-1 rounded-[var(--radius-pill)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11.5px] font-medium text-[var(--text-secondary)] tabular-nums"
                >
                  <span className="af-empty-shell-dot w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] shrink-0" />
                  <span>0 已装驱动 · 纯空壳模式</span>
                </span>
              </div>

              <h2 className="text-[32px] sm:text-[36px] font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
                欢迎使用 OpenFlux Hub
              </h2>

              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-2xl">
                按需安装外设与功能扩展，保持系统轻盈零冗余。
              </p>
            </header>

            {/* 非对称 1 大 + 2 小精简功能卡（左 7 列主卡 + 右 5 列上下两张轻卡） */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
              {/* 左侧大主卡：从扩展仓库装配驱动 */}
              <div
                data-glass="panel"
                className="lg:col-span-7 af-lg-card af-squircle af-studio-card rounded-[var(--radius-card)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-7 sm:p-8 flex flex-col justify-between gap-7 text-left"
              >
                {/* 3 枚横向极简硬件轮廓微缩槽位 */}
                <div className="grid grid-cols-3 gap-3 sm:gap-3.5">
                  {[
                    {
                      id: 'keyboard',
                      label: '磁轴键盘',
                      sub: '驱动模块',
                      Icon: Keyboard,
                      title: '前往扩展仓库浏览磁轴键盘驱动',
                    },
                    {
                      id: 'mouse',
                      label: '电竞鼠标',
                      sub: '外设模块',
                      Icon: Mouse,
                      title: '前往扩展仓库浏览电竞鼠标驱动',
                    },
                    {
                      id: 'plugin',
                      label: '跨品牌功能插件',
                      sub: '能力扩展',
                      Icon: Puzzle,
                      title: '前往扩展仓库浏览跨品牌功能插件',
                    },
                  ].map(({ id, label, sub, Icon, title }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenExtensions?.('store')}
                      title={title}
                      className="af-studio-slot af-press group/slot text-left rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-3.5 py-4 sm:px-4 sm:py-5 flex flex-col items-start justify-between gap-4 cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-[11px] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] group-hover/slot:text-[var(--accent-color)] group-hover/slot:border-[var(--accent-color)]/35 transition-colors">
                        <Icon className="w-[20px] h-[20px]" strokeWidth={1.65} />
                      </span>
                      <div className="min-w-0 w-full space-y-1">
                        <div className="text-[13.5px] font-medium text-[var(--text-primary)] leading-snug truncate">
                          {label}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] leading-none">
                          {sub}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* 主卡文案 + 实心高对比主按钮 */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="text-[18.5px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                      从扩展仓库装配驱动
                    </h3>
                    <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                      星闪、迈从及社区外设驱动均支持独立按需安装
                    </p>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      data-testid="empty-shell-store-btn"
                      onClick={() => onOpenExtensions?.('store')}
                      disabled={typeof onOpenExtensions !== 'function'}
                      className="af-press group/cta inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-control)] text-[13.5px] font-medium bg-[var(--accent-color)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-[background-color,scale] cursor-pointer"
                    >
                      <Store className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                      <span>浏览扩展仓库</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* 右侧上下两张轻卡 */}
              <div className="lg:col-span-5 flex flex-col gap-5 sm:gap-6">
                {/* 右侧上轻卡：导入本地扩展包 */}
                <button
                  type="button"
                  data-glass="panel"
                  data-testid="empty-shell-import-btn"
                  onClick={() => onImportLocalArchive?.()}
                  disabled={typeof onImportLocalArchive !== 'function'}
                  title="导入 .afext 离线包或开发者本地目录"
                  className="af-lg-card af-squircle af-studio-card af-studio-card-interactive af-press group flex-1 w-full text-left rounded-[var(--radius-card)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-6 sm:p-7 flex items-center gap-4.5 disabled:opacity-50 cursor-pointer"
                >
                  <span className="w-12 h-12 shrink-0 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] group-hover:text-[var(--accent-color)] group-hover:border-[var(--accent-color)]/35 transition-colors">
                    <FolderUp className="w-5 h-5" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                      导入本地扩展包
                    </div>
                    <p className="text-[13px] leading-snug text-[var(--text-secondary)]">
                      加载 .afext 离线包或开发者本地目录
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>

                {/* 右侧下轻卡：多品牌模拟体验 */}
                <button
                  type="button"
                  data-glass="panel"
                  data-testid="empty-shell-preview-btn"
                  onClick={() => onToggleDemoMock?.()}
                  disabled={typeof onToggleDemoMock !== 'function'}
                  title="无硬件时预览星闪与迈从键鼠工作台"
                  className="af-lg-card af-squircle af-studio-card af-studio-card-interactive af-press group flex-1 w-full text-left rounded-[var(--radius-card)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-6 sm:p-7 flex items-center gap-4.5 disabled:opacity-50 cursor-pointer"
                >
                  <span className="w-12 h-12 shrink-0 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] group-hover:text-[var(--accent-color)] group-hover:border-[var(--accent-color)]/35 transition-colors">
                    <Layers className="w-5 h-5" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                      多品牌模拟体验
                    </div>
                    <p className="text-[13px] leading-snug text-[var(--text-secondary)]">
                      无硬件时可先预览星闪与迈从键鼠工作台
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}

        {devices.length === 0 && enabledExtensionCount > 0 && (
          <section
            data-testid="connect-device-stage"
            aria-label="OpenFlux Hub 等待外设连接引导"
            className={`${
              recommendedExtensions.length > 0 ? 'mt-2' : 'mt-5 sm:mt-7'
            } w-full af-page-crossfade theme-component-layer`}
          >
            {/* 顶部极简标题区（与空壳首页保持一致的左对齐醒目大标题与留白节奏） */}
            <header className="mb-8 space-y-3 text-left">
              <div className="inline-flex items-center">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-[var(--radius-pill)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11.5px] font-medium text-[var(--text-secondary)] tabular-nums">
                  <span className="af-empty-shell-dot w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] shrink-0" />
                  <span>{enabledExtensionCount} 个驱动扩展就绪 · 等待接入</span>
                </span>
              </div>

              <h2 className="text-[32px] sm:text-[36px] font-semibold tracking-tight text-[var(--text-primary)] leading-[1.15]">
                连接你的外设
              </h2>

              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-2xl">
                {t('home.emptyTip')}
              </p>
            </header>

            {/* 同款非对称 1 大 + 2 小极简工作室卡片格局 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
              {/* 左侧大主卡：授权并连接新设备 */}
              <div
                data-glass="panel"
                className="lg:col-span-7 af-lg-card af-squircle af-studio-card rounded-[var(--radius-card)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-7 sm:p-8 flex flex-col justify-between gap-7 text-left"
              >
                {/* 3 枚横向极简接入方式微缩槽位 */}
                <div className="grid grid-cols-3 gap-3 sm:gap-3.5">
                  {[
                    {
                      id: 'usb',
                      label: 'USB 有线直连',
                      sub: '即插低延迟',
                      Icon: Cable,
                    },
                    {
                      id: 'wireless',
                      label: '2.4G 无线接收',
                      sub: '高回报直连',
                      Icon: Radio,
                    },
                    {
                      id: 'auto-match',
                      label: '自动匹配扩展',
                      sub: '隔离防串包',
                      Icon: Zap,
                    },
                  ].map(({ id, label, sub, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onConnectDevice?.()}
                      disabled={typeof onConnectDevice !== 'function'}
                      className="af-studio-slot af-press group/slot text-left rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-3.5 py-4 sm:px-4 sm:py-5 flex flex-col items-start justify-between gap-4 disabled:opacity-50 cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-[11px] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] group-hover/slot:text-[var(--accent-color)] group-hover/slot:border-[var(--accent-color)]/35 transition-colors">
                        <Icon className="w-[20px] h-[20px]" strokeWidth={1.65} />
                      </span>
                      <div className="min-w-0 w-full space-y-1">
                        <div className="text-[13.5px] font-medium text-[var(--text-primary)] leading-snug truncate">
                          {label}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)] leading-none">
                          {sub}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {/* 主卡文案 + 纯黑白高对比主按钮 */}
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="text-[18.5px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                      授权并连接新设备
                    </h3>
                    <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                      插入设备后点击下方按钮完成首次 HID 授权配对，即可进入对应驱动工作台
                    </p>
                  </div>

                  <div className="pt-1 flex items-center gap-3 flex-wrap">
                    {typeof onConnectDevice === 'function' && (
                      <button
                        type="button"
                        data-testid="connect-device-primary-btn"
                        onClick={onConnectDevice}
                        className="af-press group/cta inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-control)] text-[13.5px] font-medium bg-[var(--accent-color)] text-[var(--accent-text)] hover:bg-[var(--accent-hover)] transition-[background-color,scale] cursor-pointer"
                      >
                        <Plus className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span>{t('home.addDevice')}</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5"
                          strokeWidth={2}
                        />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 右侧上下两张轻卡 */}
              <div className="lg:col-span-5 flex flex-col gap-5 sm:gap-6">
                {/* 右侧上轻卡：扩展仓库与管理 */}
                <button
                  type="button"
                  data-glass="panel"
                  onClick={() => onOpenExtensions?.('store')}
                  disabled={typeof onOpenExtensions !== 'function'}
                  className="af-lg-card af-squircle af-studio-card af-studio-card-interactive af-press group flex-1 w-full text-left rounded-[var(--radius-card)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-6 sm:p-7 flex items-center gap-4.5 disabled:opacity-50 cursor-pointer"
                >
                  <span className="w-12 h-12 shrink-0 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] group-hover:text-[var(--accent-color)] group-hover:border-[var(--accent-color)]/35 transition-colors">
                    <Store className="w-5 h-5" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                      扩展仓库与管理
                    </div>
                    <p className="text-[13px] leading-snug text-[var(--text-secondary)]">
                      浏览更多品牌驱动或管理已启用的 {enabledExtensionCount} 个扩展
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>

                {/* 右侧下轻卡：多品牌模拟体验 */}
                <button
                  type="button"
                  data-glass="panel"
                  onClick={() => onToggleDemoMock?.()}
                  disabled={typeof onToggleDemoMock !== 'function' || demoMockEnabled}
                  className="af-lg-card af-squircle af-studio-card af-studio-card-interactive af-press group flex-1 w-full text-left rounded-[var(--radius-card)] bg-[var(--surface-card)] border border-[var(--border-hairline)] p-6 sm:p-7 flex items-center gap-4.5 disabled:opacity-50 cursor-pointer"
                >
                  <span className="w-12 h-12 shrink-0 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] group-hover:text-[var(--accent-color)] group-hover:border-[var(--accent-color)]/35 transition-colors">
                    <Layers className="w-5 h-5" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)] leading-snug">
                      多品牌模拟体验
                    </div>
                    <p className="text-[13px] leading-snug text-[var(--text-secondary)]">
                      暂未接入硬件时，可先预览星闪与迈从键鼠旗舰工作台
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                    />
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}
        </div>
      </div>

      {/* 极简悬浮底栏胶囊（与主轴右缘严格对齐） */}
      <footer
        data-testid="bottom-bar"
        className="af-bottom-bar px-8 lg:px-10 pb-3 pt-1 border-0 bg-transparent pointer-events-none theme-component-layer"
      >
        <div className="w-full max-w-[1440px] mx-auto flex items-center justify-end">
        <div
          data-glass="capsule"
          className="af-lg-capsule pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-pill)] text-[11px] font-mono tabular-nums text-[var(--text-secondary)]"
        >
          <img
            src={kutazeAvatar}
            alt="乐禾泽"
            className="w-4 h-4 rounded-full border border-[var(--border-hairline)] object-cover"
          />
          <span className="font-semibold text-[var(--text-primary)]">OpenFlux Hub</span>
          <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
          <span>Copyright © 2026</span>
          <button
            type="button"
            onClick={() => {
              if (typeof onOpenGlobalSettings === 'function') {
                onOpenGlobalSettings('about');
              } else if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
                window.electronAPI.openExternalUrl('https://github.com/OpenFlux-Hub');
              } else {
                window.open('https://github.com/OpenFlux-Hub', '_blank', 'noopener,noreferrer');
              }
            }}
            className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)] hover:underline transition-colors cursor-pointer"
            title={t('home.authorLinkTitle')}
          >
            乐禾泽 (Kutaze)
          </button>
        </div>
        </div>
      </footer>

    </div>
  );
}
