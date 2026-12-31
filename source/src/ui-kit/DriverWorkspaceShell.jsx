import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  RotateCcw,
  BatteryCharging,
  BatteryFull,
  BatteryMedium,
  BatteryLow,
  Usb,
  Wifi,
  Bluetooth,
  Puzzle,
  Sparkles,
} from 'lucide-react';

/**
 * Host chrome integration context.
 * When OpenFlux Hub mounts an extension workspace beneath its own single
 * transparent titlebar, `integratedTopbar: true` instructs DriverWorkspaceShell
 * to suppress its standalone fallback header so there is never a duplicate bar.
 */
export const HostWorkspaceChromeContext = createContext({
  integratedTopbar: false,
});

export function HostWorkspaceChromeProvider({ integratedTopbar = true, children }) {
  const value = useMemo(
    () => ({ integratedTopbar: Boolean(integratedTopbar) }),
    [integratedTopbar]
  );
  return (
    <HostWorkspaceChromeContext.Provider value={value}>
      {children}
    </HostWorkspaceChromeContext.Provider>
  );
}
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Switch } from '../components/ui/Switch.jsx';
import { SidebarItem } from '../components/ui/SidebarItem.jsx';

/**
 * Compact inline fault-isolation boundary for individual feature plugin UI slots.
 * Ensures a failing feature plugin never blanks out the host device workspace.
 */
class SlotErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error) {
    if (typeof this.props.onError === 'function') {
      try {
        this.props.onError(error, this.props.slotMeta);
      } catch {
        // Ignore logging callback failures
      }
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const label = this.props.slotMeta?.label || this.props.slotMeta?.extensionId || '扩展槽位';
      if (this.props.compact) {
        return (
          <button
            type="button"
            onClick={this.handleRetry}
            title={this.state.error?.message || '插件渲染异常，点击重试'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium bg-[var(--surface-glass-subcard,var(--surface-elevated))] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] transition-colors cursor-pointer"
            style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
          >
            <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" strokeWidth={1.75} />
            <span>{label}</span>
            <RotateCcw className="w-3 h-3 shrink-0" strokeWidth={1.75} />
          </button>
        );
      }
      return (
        <div
          className="flex items-center justify-between gap-3 p-3.5 bg-[var(--surface-glass-subcard,var(--surface-elevated))] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
          style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
        >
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
          <Button size="sm" variant="secondary" icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={this.handleRetry}>
            重试
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Pure controlled BatteryPill semantic component.
 * Strictly obeys hardware realism: returns `null` when `hasBattery` is false
 * or no valid battery percentage is present.
 */
export function BatteryPill({
  hasBattery = false,
  percent = null,
  batteryPercent = null,
  charging = false,
  size = 'sm',
  className = '',
}) {
  const raw = percent !== null && percent !== undefined ? percent : batteryPercent;
  if (!hasBattery || raw === null || raw === undefined || Number.isNaN(Number(raw))) {
    return null;
  }

  const clamped = Math.max(0, Math.min(100, Math.round(Number(raw))));

  let tone = 'neutral';
  if (charging || clamped >= 60) tone = 'success';
  else if (clamped <= 15) tone = 'danger';
  else if (clamped <= 30) tone = 'warning';

  const IconComp = charging
    ? BatteryCharging
    : clamped >= 70
    ? BatteryFull
    : clamped >= 30
    ? BatteryMedium
    : BatteryLow;

  return (
    <Badge variant={tone} size={size} className={`font-mono tabular-nums ${className}`}>
      <IconComp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      <span>{clamped}%</span>
    </Badge>
  );
}

/**
 * Semantic setting section container using themed glass card styling.
 */
export function SettingGroup({
  title,
  description,
  icon = null,
  action = null,
  variant = 'glass',
  padding = 'md',
  className = '',
  children,
}) {
  return (
    <Card variant={variant} padding={padding} className={`flex flex-col gap-3.5 ${className}`}>
      {(title || description || action) && (
        <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-start gap-2.5 min-w-0">
            {icon && (
              <span
                className="w-7 h-7 inline-flex items-center justify-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-color)] mt-0.5"
                style={{ borderRadius: 'var(--radius-control-inner, 8px)' }}
              >
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)] leading-snug">
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                  {description}
                </p>
              )}
            </div>
          </div>
          {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
        </div>
      )}
      <div className="flex flex-col gap-3">{children}</div>
    </Card>
  );
}

/**
 * Horizontal label + description + right-side control setting row.
 */
export function SettingRow({
  label,
  description,
  icon = null,
  badge = null,
  control = null,
  disabled = false,
  className = '',
  children,
}) {
  const rightContent = control !== null && control !== undefined ? control : children;

  return (
    <div
      className={`flex items-center justify-between gap-4 py-1.5 ${
        disabled ? 'opacity-55' : ''
      } ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {icon && (
          <span className="w-4 h-4 mt-0.5 inline-flex items-center justify-center shrink-0 text-[var(--text-secondary)]">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {label && (
              <span className="text-[13px] font-medium text-[var(--text-primary)] leading-snug">
                {label}
              </span>
            )}
            {badge}
          </div>
          {description && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>
      {rightContent !== null && rightContent !== undefined && (
        <div className="shrink-0 flex items-center gap-2">{rightContent}</div>
      )}
    </div>
  );
}

/**
 * Pure controlled ToggleSetting composing SettingRow + Switch.
 */
export function ToggleSetting({
  label,
  description,
  icon = null,
  badge = null,
  checked = false,
  onChange,
  disabled = false,
  size = 'md',
  className = '',
}) {
  return (
    <SettingRow
      label={label}
      description={description}
      icon={icon}
      badge={badge}
      disabled={disabled}
      className={className}
      control={
        <Switch
          checked={Boolean(checked)}
          onChange={onChange}
          disabled={disabled}
          size={size}
        />
      }
    />
  );
}

/**
 * Pure controlled OptionChipGroup for discrete hardware modes (DPI, polling rate, LOD, etc.).
 */
export function OptionChipGroup({
  options = [],
  value,
  onChange,
  disabled = false,
  size = 'sm',
  label,
  description,
  className = '',
}) {
  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        opt && typeof opt === 'object'
          ? opt
          : { value: opt, label: String(opt) }
      ),
    [options]
  );

  const chipSizeClass =
    size === 'md' ? 'px-3.5 py-2 text-[13px] gap-1.5' : 'px-2.5 py-1.5 text-xs gap-1';

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {(label || description) && (
        <div>
          {label && (
            <div className="text-[13px] font-medium text-[var(--text-primary)]">
              {label}
            </div>
          )}
          {description && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{description}</p>
          )}
        </div>
      )}
      <div role="radiogroup" className="flex flex-wrap items-center gap-1.5">
        {normalizedOptions.map((opt) => {
          const selected = opt.value === value;
          const isOptDisabled = disabled || Boolean(opt.disabled);
          return (
            <button
              key={String(opt.value)}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={isOptDisabled}
              onClick={() => {
                if (!isOptDisabled && typeof onChange === 'function') {
                  onChange(opt.value);
                }
              }}
              className={`af-press inline-flex items-center justify-center font-medium transition-[background-color,border-color,color,box-shadow] duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/45 ${chipSizeClass} ${
                selected
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)] font-semibold'
                  : 'bg-[var(--surface-glass-subcard,var(--surface-elevated))] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)]/40'
              } ${isOptDisabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
              style={{
                borderRadius: 'var(--radius-control, 10px)',
              }}
            >
              {opt.icon && <span className="inline-flex shrink-0">{opt.icon}</span>}
              <span>{opt.label}</span>
              {opt.sublabel && (
                <span className="text-[10px] opacity-75 font-mono">{opt.sublabel}</span>
              )}
              {opt.badge && <span className="ml-0.5">{opt.badge}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function normalizeFeatureSlots(featureSlots) {
  const result = {
    tabs: [],
    topbarBadges: [],
    stageOverlays: [],
    subTabs: [],
  };

  if (!featureSlots) return result;

  if (Array.isArray(featureSlots)) {
    for (const item of featureSlots) {
      if (!item || typeof item !== 'object') continue;
      if (item.slot === 'device.tab') result.tabs.push(item);
      else if (item.slot === 'device.topbar.badge') result.topbarBadges.push(item);
      else if (item.slot === 'device.stage.overlay') result.stageOverlays.push(item);
      else if (item.slot === 'device.lighting.subtab' || item.slot === 'device.subtab') {
        result.subTabs.push(item);
      }
    }
    return result;
  }

  if (typeof featureSlots === 'object') {
    const pushAll = (target, list) => {
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item) target.push(item);
        }
      }
    };
    pushAll(result.tabs, featureSlots.tabs);
    pushAll(result.tabs, featureSlots['device.tab']);
    pushAll(result.topbarBadges, featureSlots.topbarBadges);
    pushAll(result.topbarBadges, featureSlots['device.topbar.badge']);
    pushAll(result.stageOverlays, featureSlots.stageOverlays);
    pushAll(result.stageOverlays, featureSlots['device.stage.overlay']);
    pushAll(result.subTabs, featureSlots.subTabs);
    pushAll(result.subTabs, featureSlots['device.lighting.subtab']);
  }

  return result;
}

function ConnectionModeBadge({ connectionMode, connected }) {
  if (!connectionMode && connected === undefined) return null;
  const mode = String(connectionMode || 'wired').toLowerCase();
  const IconComp =
    mode === 'bluetooth' || mode === 'bt'
      ? Bluetooth
      : mode === '2.4g' || mode === 'wireless'
      ? Wifi
      : Usb;
  const label =
    mode === 'bluetooth' || mode === 'bt'
      ? '蓝牙'
      : mode === '2.4g'
      ? '2.4G'
      : mode === 'wireless'
      ? '无线'
      : '有线';

  return (
    <Badge variant={connected === false ? 'neutral' : 'accent'} size="sm">
      <IconComp className="w-3 h-3 shrink-0" strokeWidth={1.75} />
      <span>{label}</span>
    </Badge>
  );
}

/**
 * Unified SDK v1 Device Workspace Shell.
 *
 * Provides 4 pluggable layout slots (`stage`, `stageOverlay`, `subTabs`, `panel`),
 * automatic feature-plugin UI slot merging (`device.tab`, `device.topbar.badge`,
 * `device.stage.overlay`, `device.lighting.subtab`), full Liquid Glass 2.0/3.0
 * + Light/Dark theme token inheritance, and independent ErrorBoundary fault isolation.
 */
/**
 * Observe theme-driven navigation layout position (`left` | `bottom` | `top`)
 * from `document.documentElement[data-nav-position]` without coupling extensions to ThemeContext.
 */
function useHostNavPosition(overridePos) {
  const normalize = (v) => (v === 'bottom' || v === 'top' ? v : 'left');
  const [pos, setPos] = useState(() => {
    if (overridePos) return normalize(overridePos);
    if (typeof document !== 'undefined') {
      return normalize(document.documentElement.getAttribute('data-nav-position'));
    }
    return 'left';
  });

  useEffect(() => {
    if (overridePos) {
      setPos(normalize(overridePos));
      return undefined;
    }
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return undefined;
    }
    const read = () => setPos(normalize(document.documentElement.getAttribute('data-nav-position')));
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-nav-position'],
    });
    return () => obs.disconnect();
  }, [overridePos]);

  return overridePos ? normalize(overridePos) : pos;
}

function useCurrentHostLang() {
  const [lang, setLang] = useState(() => {
    if (typeof document !== 'undefined' && document.documentElement.lang) {
      return document.documentElement.lang;
    }
    return typeof globalThis !== 'undefined' && globalThis.__OPENFLUX_LANGUAGE__
      ? globalThis.__OPENFLUX_LANGUAGE__
      : 'zh-CN';
  });

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return undefined;
    }
    const read = () => setLang(document.documentElement.lang || 'zh-CN');
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang'],
    });
    return () => obs.disconnect();
  }, []);

  return lang;
}

export function DriverWorkspaceShell({
  deviceSummary = null,
  tabs = [],
  activeTabId,
  onTabChange,
  onBackHome,
  featureSlots = null,
  slotContext = null,
  stage = null,
  stageOverlay = null,
  subTabs = null,
  panel = null,
  headerExtra = null,
  hideHeader,
  navPosition,
  i18nLocales,
  className = '',
  children = null,
}) {
  const [resetEpoch, setResetEpoch] = useState(0);
  const hostChrome = useContext(HostWorkspaceChromeContext);
  const resolvedNavPosition = useHostNavPosition(navPosition);
  const currentHostLang = useCurrentHostLang();
  const shouldHideHeader =
    hideHeader !== undefined ? Boolean(hideHeader) : Boolean(hostChrome?.integratedTopbar);

  const effectiveLocales = Array.isArray(i18nLocales)
    ? i18nLocales
    : Array.isArray(deviceSummary?.i18nLocales)
    ? deviceSummary.i18nLocales
    : null;
  const showChineseOnlyNotice =
    currentHostLang &&
    !String(currentHostLang).toLowerCase().startsWith('zh') &&
    Array.isArray(effectiveLocales) &&
    effectiveLocales.length > 0 &&
    !effectiveLocales.some((l) => String(l).toLowerCase() === String(currentHostLang).toLowerCase());

  const normalizedSlots = useMemo(
    () => normalizeFeatureSlots(featureSlots),
    [featureSlots]
  );

  const mergedTabs = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const tab of Array.isArray(tabs) ? tabs : []) {
      if (!tab || !tab.id || seen.has(tab.id)) continue;
      seen.add(tab.id);
      list.push({ ...tab, isFeatureTab: false });
    }
    for (const fSlot of normalizedSlots.tabs) {
      const id = fSlot.slotId || fSlot.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      list.push({
        id,
        label: fSlot.label || fSlot.extensionId || id,
        icon:
          typeof fSlot.icon === 'string' || !fSlot.icon ? (
            <Puzzle className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            fSlot.icon
          ),
        badge: fSlot.badge || null,
        isFeatureTab: true,
        featureSlot: fSlot,
      });
    }
    return list;
  }, [tabs, normalizedSlots.tabs]);

  const resolvedActiveTabId =
    activeTabId !== undefined && activeTabId !== null
      ? activeTabId
      : mergedTabs[0]?.id || '';

  const activeFeatureTab = useMemo(
    () =>
      mergedTabs.find(
        (t) => t.id === resolvedActiveTabId && t.isFeatureTab && t.featureSlot
      )?.featureSlot || null,
    [mergedTabs, resolvedActiveTabId]
  );

  const sharedSlotProps = useMemo(
    () => ({
      deviceSummary,
      activeTabId: resolvedActiveTabId,
      ...(slotContext && typeof slotContext === 'object' ? slotContext : {}),
    }),
    [deviceSummary, resolvedActiveTabId, slotContext]
  );

  const hasStageOverlays =
    Boolean(stageOverlay) || normalizedSlots.stageOverlays.length > 0;
  const hasSubTabs =
    Boolean(subTabs) || normalizedSlots.subTabs.length > 0;

  const renderPanelContent = () => {
    if (activeFeatureTab && activeFeatureTab.Component) {
      const FeatureTabComp = activeFeatureTab.Component;
      return (
        <SlotErrorBoundary slotMeta={activeFeatureTab}>
          <FeatureTabComp
            {...sharedSlotProps}
            host={activeFeatureTab.host || sharedSlotProps.host}
            slot={activeFeatureTab}
          />
        </SlotErrorBoundary>
      );
    }
    if (panel !== null && panel !== undefined) return panel;
    return children;
  };

  const isFullPassthroughLayout =
    mergedTabs.length === 0 && !stage && !hasStageOverlays && !hasSubTabs;

  return (
    <ErrorBoundary
      key={resetEpoch}
      onReset={() => setResetEpoch((n) => n + 1)}
      onBackHome={onBackHome}
    >
      <div
        className={`af-workspace-shell flex flex-col h-full w-full min-h-0 text-[var(--text-primary)] ${className}`}
      >
        {/* Standalone Topbar: automatically suppressed when hosted beneath OpenFlux Hub's unified transparent titlebar */}
        {!shouldHideHeader ? (
          <header
            data-testid="workspace-standalone-header"
            className="af-lg-card af-squircle shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 mb-3 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)]"
            style={{ borderRadius: 'var(--radius-card, 18px)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              {typeof onBackHome === 'function' && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<ArrowLeft className="w-4 h-4" strokeWidth={1.75} />}
                  onClick={onBackHome}
                  aria-label="返回主页"
                >
                  返回
                </Button>
              )}
              <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[15px] font-semibold font-title text-[var(--text-primary)] truncate">
                  {deviceSummary?.displayName || '外设工作区'}
                </h1>
                {deviceSummary?.vendorName && (
                  <Badge variant="neutral" size="sm">
                    {deviceSummary.vendorName}
                  </Badge>
                )}
                {deviceSummary?.layoutLabel && (
                  <Badge variant="neutral" size="sm">
                    {deviceSummary.layoutLabel}
                  </Badge>
                )}
                {deviceSummary?.isMock && (
                  <Badge variant="warning" size="sm">
                    <Sparkles className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                    <span>模拟预览</span>
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              {/* Contributed `device.topbar.badge` feature slots */}
              {normalizedSlots.topbarBadges.map((slotItem) => {
                const Comp = slotItem.Component;
                if (!Comp) return null;
                return (
                  <SlotErrorBoundary
                    key={`${slotItem.extensionId}:${slotItem.slotId}`}
                    slotMeta={slotItem}
                    compact
                  >
                    <Comp {...sharedSlotProps} host={slotItem.host || sharedSlotProps.host} slot={slotItem} />
                  </SlotErrorBoundary>
                );
              })}

              {headerExtra}

              {showChineseOnlyNotice && (
                <Badge variant="warning" size="sm">
                  <span>此扩展仅提供简体中文界面</span>
                </Badge>
              )}

              {deviceSummary && (
                <ConnectionModeBadge
                  connectionMode={deviceSummary.connectionMode}
                  connected={deviceSummary.connected}
                />
              )}

              {/* Hardware-authentic BatteryPill: renders null when hasBattery is false */}
              {deviceSummary && (
                <BatteryPill
                  hasBattery={Boolean(deviceSummary.hasBattery)}
                  percent={deviceSummary.batteryPercent}
                  charging={Boolean(deviceSummary.charging)}
                />
              )}
            </div>
          </header>
        ) : (
          (headerExtra || showChineseOnlyNotice || normalizedSlots.topbarBadges.length > 0) && !isFullPassthroughLayout && (
            <div className="shrink-0 flex items-center justify-end gap-2 px-3 pt-1 pb-1.5 flex-wrap">
              {showChineseOnlyNotice && (
                <Badge variant="warning" size="sm">
                  <span>此扩展仅提供简体中文界面</span>
                </Badge>
              )}
              {normalizedSlots.topbarBadges.map((slotItem) => {
                const Comp = slotItem.Component;
                if (!Comp) return null;
                return (
                  <SlotErrorBoundary
                    key={`${slotItem.extensionId}:${slotItem.slotId}`}
                    slotMeta={slotItem}
                    compact
                  >
                    <Comp {...sharedSlotProps} host={slotItem.host || sharedSlotProps.host} slot={slotItem} />
                  </SlotErrorBoundary>
                );
              })}
              {headerExtra}
            </div>
          )
        )}

        {/* Main Workspace Body */}
        {isFullPassthroughLayout ? (
          <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">
            {renderPanelContent()}
          </div>
        ) : (
          <div
            data-nav-position={resolvedNavPosition}
            className={`flex flex-1 min-h-0 overflow-hidden ${
              resolvedNavPosition === 'bottom' || resolvedNavPosition === 'top'
                ? 'flex-col gap-2.5'
                : 'gap-3'
            } ${shouldHideHeader ? 'px-3 pb-3 pt-1' : ''}`}
          >
            {mergedTabs.length > 0 && resolvedNavPosition === 'left' && (
              <aside
                className="af-lg-panel af-squircle w-48 shrink-0 flex flex-col gap-1 p-2.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] overflow-y-auto"
                style={{ borderRadius: 'var(--radius-panel, 20px)' }}
                aria-label="设备功能导航"
              >
                {mergedTabs.map((tab) => (
                  <SidebarItem
                    key={tab.id}
                    active={tab.id === resolvedActiveTabId}
                    icon={tab.icon}
                    label={tab.label}
                    badge={tab.badge}
                    disabled={tab.disabled}
                    onClick={() => onTabChange?.(tab.id)}
                  />
                ))}
              </aside>
            )}

            {mergedTabs.length > 0 && resolvedNavPosition === 'top' && (
              <nav
                className="af-lg-panel af-squircle shrink-0 flex items-center gap-1.5 p-1.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] overflow-x-auto mx-auto max-w-full"
                style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                aria-label="设备功能导航"
              >
                {mergedTabs.map((tab) => {
                  const isActive = tab.id === resolvedActiveTabId;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      disabled={tab.disabled}
                      onClick={() => onTabChange?.(tab.id)}
                      className={`af-press shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-45 ${
                        isActive
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                      style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                      {tab.badge}
                    </button>
                  );
                })}
              </nav>
            )}

            <main className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 overflow-y-auto pr-0.5">
              {/* Slot 1 & 2: Stage + Stage Overlay */}
              {(stage || hasStageOverlays) && (
                <section
                  className="af-lg-card af-squircle relative p-4 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)]"
                  style={{ borderRadius: 'var(--radius-stage, 18px)' }}
                >
                  {stage}

                  {hasStageOverlays && (
                    <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2 max-w-[320px]">
                      {stageOverlay}
                      {normalizedSlots.stageOverlays.map((slotItem) => {
                        const Comp = slotItem.Component;
                        if (!Comp) return null;
                        return (
                          <SlotErrorBoundary
                            key={`${slotItem.extensionId}:${slotItem.slotId}`}
                            slotMeta={slotItem}
                          >
                            <Comp {...sharedSlotProps} host={slotItem.host || sharedSlotProps.host} slot={slotItem} />
                          </SlotErrorBoundary>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Slot 3: SubTabs */}
              {hasSubTabs && (
                <div
                  className="af-lg-subcard flex items-center justify-between gap-2 flex-wrap px-3 py-2 bg-[var(--surface-glass-subcard,var(--surface-elevated))] border border-[var(--border-hairline)]"
                  style={{ borderRadius: 'var(--radius-subcard, 14px)' }}
                >
                  <div className="flex items-center gap-2 flex-wrap">{subTabs}</div>
                  {normalizedSlots.subTabs.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {normalizedSlots.subTabs.map((slotItem) => {
                        const Comp = slotItem.Component;
                        if (!Comp) return null;
                        return (
                          <SlotErrorBoundary
                            key={`${slotItem.extensionId}:${slotItem.slotId}`}
                            slotMeta={slotItem}
                            compact
                          >
                            <Comp {...sharedSlotProps} host={slotItem.host || sharedSlotProps.host} slot={slotItem} />
                          </SlotErrorBoundary>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Slot 4: Configuration Panel Deck */}
              <div className="flex-1 min-h-0 flex flex-col">{renderPanelContent()}</div>
            </main>

            {mergedTabs.length > 0 && resolvedNavPosition === 'bottom' && (
              <nav
                data-testid="workspace-bottom-dock"
                className="af-lg-panel af-squircle shrink-0 flex items-center gap-1.5 px-2 py-1.5 bg-[var(--surface-glass-card)] border border-[var(--border-hairline)] overflow-x-auto mx-auto max-w-full"
                style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                aria-label="设备功能导航"
              >
                {mergedTabs.map((tab) => {
                  const isActive = tab.id === resolvedActiveTabId;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      disabled={tab.disabled}
                      onClick={() => onTabChange?.(tab.id)}
                      className={`af-press shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-45 ${
                        isActive
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                      }`}
                      style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                      {tab.badge}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}

export default DriverWorkspaceShell;
