import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import * as UiKitNs from '../../../ui-kit/index.js';
import {
  Badge,
  BatteryPill,
  Button,
  Card,
  DriverWorkspaceShell,
  Input,
  Modal,
  Panel,
  SegmentedPill,
  Select,
  SidebarItem,
  Slider,
  Switch,
  Tabs,
} from '../../../ui-kit/index.js';
import { MCHOSE_KB_I18N_FALLBACK, interpolateI18n } from '../constants/mchoseI18n.js';

// ============================================================================
// 1. UI-Kit 统一桥接（兼容主仓打包与独立 .afext 宿主共享运行时）
// ============================================================================

export {
  Badge,
  BatteryPill,
  Button,
  Card,
  DriverWorkspaceShell,
  Input,
  Modal,
  Panel,
  SegmentedPill,
  Select,
  SidebarItem,
  Slider,
  Switch,
  Tabs,
};

function resolveHostUiKitMember(name) {
  if (UiKitNs && Object.prototype.hasOwnProperty.call(UiKitNs, name) && UiKitNs[name]) {
    return UiKitNs[name];
  }
  const shared =
    typeof globalThis !== 'undefined' ? globalThis.__ASTRAFLUX_HOST_SHARED__ : null;
  if (shared?.uiKit && shared.uiKit[name]) return shared.uiKit[name];
  return null;
}

function createHostUiKitBridge(name, FallbackComponent) {
  const Bridged = React.forwardRef(function MchoseUiKitBridge(props, ref) {
    const Target = resolveHostUiKitMember(name) || FallbackComponent;
    return React.createElement(Target, ref != null ? { ...props, ref } : props);
  });
  Bridged.displayName = `MchoseUiKitBridge(${name})`;
  return Bridged;
}

function FallbackHairlineDivider({ orientation = 'horizontal', className = '' }) {
  return orientation === 'vertical' ? (
    <div
      aria-hidden="true"
      className={`w-px self-stretch bg-[var(--border-hairline)] ${className}`}
    />
  ) : (
    <div
      aria-hidden="true"
      className={`h-px w-full bg-[var(--border-hairline)] ${className}`}
    />
  );
}

function FallbackLuminousMicroBadge({ tone = 'emerald', children, className = '' }) {
  const toneCls =
    tone === 'amber'
      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${toneCls} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      <span>{children}</span>
    </span>
  );
}

function FallbackGlassEffectContainer({ children, className = '', spacing = 6 }) {
  return (
    <div className={`flex items-center ${className}`} style={{ gap: `${spacing}px` }}>
      {children}
    </div>
  );
}

function FallbackGlassButton({ children, className = '', onClick, title, disabled, ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`af-press inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-color)] cursor-pointer transition-colors disabled:opacity-45 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

function FallbackInlineNumberBadge({
  value = 0,
  min = 0,
  max = 4,
  precision = 2,
  unit = 'mm',
  disabled = false,
  onChange,
  badgeClass = '',
}) {
  const safeVal = Number.isFinite(Number(value)) ? Number(value) : min;
  return (
    <label
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded border text-xs font-mono tabular-nums font-semibold ${badgeClass}`}
    >
      <input
        type="number"
        min={min}
        max={max}
        step={precision >= 3 ? 0.001 : precision === 2 ? 0.01 : 0.1}
        disabled={disabled}
        value={safeVal.toFixed(precision)}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) {
            onChange?.(Math.max(min, Math.min(max, parsed)));
          }
        }}
        className="w-12 bg-transparent outline-none text-right font-mono"
      />
      {unit && <span className="text-[10px] opacity-80">{unit}</span>}
    </label>
  );
}

function FallbackVerticalTravelSlider({
  value = 1.5,
  min = 0.05,
  max = 3.4,
  step = 0.01,
  height = 116,
  ariaLabel = '触发行程',
  onChange,
}) {
  const safeMax = Math.max(0.1, Number(max) || 3.4);
  const safeVal = Math.max(min, Math.min(safeMax, Number(value) || 0.5));
  const pct = Math.max(0, Math.min(100, ((safeVal - min) / (safeMax - min || 1)) * 100));
  return (
    <div className="flex items-center gap-4" style={{ minHeight: `${height}px` }}>
      <div className="relative w-5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] overflow-hidden" style={{ height: `${height}px` }}>
        <div
          className="absolute inset-x-0 top-0 bg-[var(--accent-color)]/75 transition-[height] duration-75"
          style={{ height: `${pct}%` }}
        />
      </div>
      <div className="flex flex-col gap-1.5 min-w-[140px]">
        <div className="text-sm font-mono tabular-nums font-bold text-[var(--accent-color)]">
          {safeVal.toFixed(2)} mm
        </div>
        <Slider
          min={min}
          max={safeMax}
          step={step}
          value={safeVal}
          aria-label={ariaLabel}
          onChange={(v) => onChange?.(Number(v))}
        />
      </div>
    </div>
  );
}

function FallbackLiquidMenuPortal({
  isOpen = false,
  menuRef,
  role = 'menu',
  onMouseEnter,
  onMouseLeave,
  menuClassName = '',
  menuStyle = {},
  children,
}) {
  if (!isOpen) return null;
  return (
    <div
      ref={menuRef}
      role={role}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={menuClassName}
      style={menuStyle}
    >
      {children}
    </div>
  );
}

function FallbackHostOverlayPortal({ children }) {
  return children;
}

function FallbackKeyTravelIndicator({
  travel = 0,
  maxTravel = 3.4,
  activeKeyLabel = '',
  hallValue = null,
  className = '',
}) {
  const safeMax = Math.max(0.1, Number(maxTravel) || 3.4);
  const current = Math.max(0, Math.min(safeMax, Number(travel) || 0));
  const pct = (current / safeMax) * 100;
  return (
    <div
      className={`p-3 rounded-[var(--radius-card,16px)] border border-[var(--border-hairline)] bg-[var(--surface-card)] flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between text-xs font-semibold">
        <span>触发键程</span>
        {activeKeyLabel && <span className="font-mono text-[var(--accent-color)]">{activeKeyLabel}</span>}
      </div>
      <div className="my-auto flex flex-col gap-2">
        <div className="h-2.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] overflow-hidden">
          <div className="h-full bg-[var(--accent-color)]" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-secondary)]">
          <span>{current.toFixed(2)} mm</span>
          {hallValue != null && <span>RAW: {hallValue}</span>}
        </div>
      </div>
    </div>
  );
}

export const VerticalTravelSlider = createHostUiKitBridge(
  'VerticalTravelSlider',
  FallbackVerticalTravelSlider
);
export const InlineNumberBadge = createHostUiKitBridge(
  'InlineNumberBadge',
  FallbackInlineNumberBadge
);
export const KeyTravelIndicator = createHostUiKitBridge(
  'KeyTravelIndicator',
  FallbackKeyTravelIndicator
);
export const MagneticSwitchVisualizer = createHostUiKitBridge(
  'MagneticSwitchVisualizer',
  () => null
);
export const AdvancedKeyDemoStage = createHostUiKitBridge(
  'AdvancedKeyDemoStage',
  () => null
);
export const HostOverlayPortal = createHostUiKitBridge(
  'HostOverlayPortal',
  FallbackHostOverlayPortal
);
export const LiquidMenuPortal = createHostUiKitBridge(
  'LiquidMenuPortal',
  FallbackLiquidMenuPortal
);
export const LuminousMicroBadge = createHostUiKitBridge(
  'LuminousMicroBadge',
  FallbackLuminousMicroBadge
);
export const HairlineDivider = createHostUiKitBridge(
  'HairlineDivider',
  FallbackHairlineDivider
);
export const GlassEffectContainer = createHostUiKitBridge(
  'GlassEffectContainer',
  FallbackGlassEffectContainer
);
export const GlassButton = createHostUiKitBridge('GlassButton', FallbackGlassButton);

// ============================================================================
// 2. 轻量化本地 Host 桥接上下文（零宿主内部 Context 导入）
// ============================================================================

const defaultI18nValue = {
  locale: 'zh-CN',
  t(key, arg2, arg3) {
    const isParamsObj = arg2 !== null && typeof arg2 === 'object' && !Array.isArray(arg2);
    const params = isParamsObj ? arg2 : arg3 && typeof arg3 === 'object' ? arg3 : null;
    const fallback = !isParamsObj && typeof arg2 === 'string' ? arg2 : undefined;
    if (Object.prototype.hasOwnProperty.call(MCHOSE_KB_I18N_FALLBACK, key)) {
      return interpolateI18n(MCHOSE_KB_I18N_FALLBACK[key], params);
    }
    if (fallback !== undefined) {
      return interpolateI18n(fallback, params);
    }
    return String(key ?? '');
  },
};

const defaultToastValue = {
  addToast: () => {},
};

function readDomThemeSnapshot(host) {
  const hostState =
    typeof host?.theme?.getState === 'function' ? host.theme.getState() || {} : {};
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;
  const domTheme = docEl?.dataset?.theme || docEl?.getAttribute?.('data-theme') || '';
  const domStyle =
    docEl?.dataset?.themeStyle || docEl?.getAttribute?.('data-theme-style') || '';
  const domPerf =
    docEl?.dataset?.performanceMode ||
    docEl?.getAttribute?.('data-performance-mode') ||
    '';

  const resolvedColorMode =
    domTheme === 'dark' || domTheme === 'light'
      ? domTheme
      : hostState.mode === 'dark' || hostState.colorMode === 'dark'
        ? 'dark'
        : 'light';

  const themeStyle = domStyle || hostState.material || 'minimal-optics';
  const isLiquidGlass3 = themeStyle === 'liquid-glass-3';
  const isMinimalOptics = themeStyle === 'minimal-optics';
  const performanceMode = domPerf || 'standard';

  return {
    resolvedColorMode,
    colorMode: resolvedColorMode,
    isDark: resolvedColorMode === 'dark',
    themeStyle,
    material: themeStyle,
    isLiquidGlass3,
    isMinimalOptics,
    performanceMode,
  };
}

const I18nBridgeContext = createContext(defaultI18nValue);
const ToastBridgeContext = createContext(defaultToastValue);
export const ThemeContext = createContext(readDomThemeSnapshot(null));

export function MchoseHostBridgeProvider({ host = null, children }) {
  const [themeSnapshot, setThemeSnapshot] = useState(() => readDomThemeSnapshot(host));
  const hostRef = useRef(host);
  hostRef.current = host;

  useEffect(() => {
    setThemeSnapshot(readDomThemeSnapshot(host));

    const unsubHost =
      typeof host?.theme?.subscribe === 'function'
        ? host.theme.subscribe(() => setThemeSnapshot(readDomThemeSnapshot(host)))
        : null;

    let observer = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.documentElement) {
      observer = new MutationObserver(() => {
        setThemeSnapshot(readDomThemeSnapshot(host));
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-theme-style', 'data-performance-mode'],
      });
    }

    return () => {
      if (typeof unsubHost === 'function') unsubHost();
      if (observer) observer.disconnect();
    };
  }, [host]);

  const i18nValue = useMemo(() => {
    const getLocale = () => {
      const h = hostRef.current;
      return typeof h?.i18n?.getLocale === 'function' ? h.i18n.getLocale() || 'zh-CN' : 'zh-CN';
    };
    const t = (key, arg2, arg3) => {
      const h = hostRef.current;
      const isParamsObj = arg2 !== null && typeof arg2 === 'object' && !Array.isArray(arg2);
      const params = isParamsObj ? arg2 : arg3 && typeof arg3 === 'object' ? arg3 : null;
      const fallback = !isParamsObj && typeof arg2 === 'string' ? arg2 : undefined;

      if (typeof h?.i18n?.t === 'function') {
        try {
          const fromHost = h.i18n.t(key, params || fallback);
          if (typeof fromHost === 'string' && fromHost.length > 0 && fromHost !== key) {
            return interpolateI18n(fromHost, params);
          }
        } catch {
          // 降级使用本地中文词典
        }
      }

      if (Object.prototype.hasOwnProperty.call(MCHOSE_KB_I18N_FALLBACK, key)) {
        return interpolateI18n(MCHOSE_KB_I18N_FALLBACK[key], params);
      }
      if (fallback !== undefined) {
        return interpolateI18n(fallback, params);
      }
      return String(key ?? '');
    };
    return { locale: getLocale(), t };
  }, []);

  const toastValue = useMemo(() => {
    const addToast = (input) => {
      const h = hostRef.current;
      const msg =
        typeof input === 'string'
          ? input
          : input?.message || input?.body || input?.title || '';
      if (!msg) return;
      const type =
        typeof input === 'object' && input?.type
          ? String(input.type)
          : 'info';
      try {
        if (h?.toast && typeof h.toast[type] === 'function') {
          h.toast[type](msg);
          return;
        }
        if (typeof h?.toast === 'function') {
          h.toast(msg, { type });
          return;
        }
        if (typeof h?.notify?.toast === 'function') {
          h.notify.toast({ message: msg, type });
          return;
        }
        if (typeof h?.notify === 'function') {
          h.notify({ body: msg, type });
        }
      } catch {
        // 无通知权限或宿主降级时安全静默
      }
    };
    return { addToast };
  }, []);

  return (
    <ThemeContext.Provider value={themeSnapshot}>
      <I18nBridgeContext.Provider value={i18nValue}>
        <ToastBridgeContext.Provider value={toastValue}>
          {children}
        </ToastBridgeContext.Provider>
      </I18nBridgeContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nBridgeContext);
}

export function useToast() {
  return useContext(ToastBridgeContext);
}

export function useTheme() {
  return useContext(ThemeContext);
}

// ============================================================================
// 3. 本地扩展槽位错误隔离边界（严禁直接 import 宿主内部 ErrorBoundary）
// ============================================================================

export class LocalSlotErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const label =
        this.props.slotMeta?.label || this.props.slotMeta?.extensionId || '扩展功能';
      if (this.props.compact) {
        return (
          <button
            type="button"
            onClick={this.handleRetry}
            title={this.state.error?.message || '功能插件加载异常，点击重试'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-full bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] transition-colors cursor-pointer"
          >
            <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" strokeWidth={1.75} />
            <span>{label}</span>
            <RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
          </button>
        );
      }
      return (
        <div className="flex items-center justify-between gap-3 p-4 rounded-[var(--radius-subcard,14px)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {label} 加载异常
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {this.state.error?.message || '已自动隔离该功能扩展故障'}
              </div>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={this.handleRetry}
          >
            重试
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
