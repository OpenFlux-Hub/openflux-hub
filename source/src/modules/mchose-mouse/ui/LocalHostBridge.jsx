import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as uiKitNs from '../../../ui-kit/index.js';
import { lookupMouseFallback } from '../constants/mouseI18n.js';

const MchoseMouseHostContext = createContext(null);

function readDocumentThemeSnapshot(host) {
  let mode = 'dark';
  let material = 'minimal-optics';

  try {
    const hostState = host?.theme?.getState?.();
    if (hostState && typeof hostState === 'object') {
      if (hostState.mode) mode = hostState.mode;
      if (hostState.material) material = hostState.material;
    }
  } catch {
    // ignore host theme read error
  }

  if (typeof document !== 'undefined' && document.documentElement) {
    const ds = document.documentElement.dataset || {};
    if (ds.themeMode) mode = ds.themeMode;
    else if (ds.theme === 'light' || ds.theme === 'dark') mode = ds.theme;
    else if (document.documentElement.classList.contains('dark')) mode = 'dark';

    if (ds.themeStyle) material = ds.themeStyle;
    else if (ds.stylePreset) material = ds.stylePreset;
  }

  return {
    mode,
    material,
    isDark: mode === 'dark',
    activeTheme: {
      mode,
      style: {
        preset: material,
      },
    },
  };
}

function readLocale(host) {
  try {
    const loc = host?.i18n?.getLocale?.();
    if (typeof loc === 'string' && loc.trim()) return loc.trim();
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    return document.documentElement.lang;
  }
  return 'zh-CN';
}

/**
 * 迈从鼠标 SDK v1 本地宿主桥接 Provider
 * 彻底解耦宿主内部 Context，支持内置运行与外部 `.afext` 单文件打包运行。
 */
export function MchoseMouseHostProvider({ host = null, children }) {
  const hostRef = useRef(host);
  hostRef.current = host;
  const [themeSnap, setThemeSnap] = useState(() => readDocumentThemeSnapshot(host));
  const [language, setLanguage] = useState(() => readLocale(host));
  const languageRef = useRef(language);
  languageRef.current = language;

  useEffect(() => {
    setThemeSnap(readDocumentThemeSnapshot(host));
    setLanguage(readLocale(host));

    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }
    const target = document.documentElement;
    if (!target) return undefined;

    const observer = new MutationObserver(() => {
      setThemeSnap(readDocumentThemeSnapshot(hostRef.current));
      setLanguage(readLocale(hostRef.current));
    });
    observer.observe(target, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-theme-mode', 'data-theme-style', 'data-style-preset', 'lang'],
    });
    return () => observer.disconnect();
  }, [host]);

  const t = useCallback((key, paramsOrFallback) => {
    const hostT = hostRef.current?.i18n?.t;
    if (typeof hostT === 'function') {
      try {
        const res =
          paramsOrFallback && typeof paramsOrFallback === 'object'
            ? hostT(key, paramsOrFallback)
            : hostT(key);
        if (typeof res === 'string' && res.trim() && res !== key) {
          return res;
        }
      } catch {
        // fall through to self-contained dictionary
      }
    }
    return lookupMouseFallback(languageRef.current, key, paramsOrFallback);
  }, []);

  const addToast = useCallback((payload) => {
    const currentHost = hostRef.current;
    const normalized =
      typeof payload === 'string'
        ? { message: payload, type: 'info' }
        : payload && typeof payload === 'object'
          ? { message: payload.message || '', type: payload.type || 'info' }
          : { message: '', type: 'info' };

    if (!normalized.message) return;

    if (typeof currentHost?.toast === 'function') {
      currentHost.toast(normalized.message, { type: normalized.type });
      return;
    }
    const typedFn = currentHost?.toast?.[normalized.type] || currentHost?.toast?.info;
    if (typeof typedFn === 'function') {
      typedFn(normalized.message);
      return;
    }
    if (typeof currentHost?.notify?.toast === 'function') {
      currentHost.notify.toast(normalized);
      return;
    }
    if (typeof currentHost?.notify === 'function') {
      currentHost.notify({ title: 'MCHOSE', body: normalized.message, type: normalized.type });
    }
  }, []);

  const value = useMemo(
    () => ({
      host,
      language,
      t,
      addToast,
      theme: themeSnap,
    }),
    [host, language, t, addToast, themeSnap]
  );

  return (
    <MchoseMouseHostContext.Provider value={value}>
      {children}
    </MchoseMouseHostContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(MchoseMouseHostContext);
  if (ctx) {
    return { language: ctx.language, t: ctx.t };
  }
  return {
    language: 'zh-CN',
    t: (key, paramsOrFallback) => lookupMouseFallback('zh-CN', key, paramsOrFallback),
  };
}

export function useToast() {
  const ctx = useContext(MchoseMouseHostContext);
  if (ctx) {
    return { addToast: ctx.addToast };
  }
  return { addToast: () => {} };
}

export function useTheme() {
  const ctx = useContext(MchoseMouseHostContext);
  if (ctx) {
    return ctx.theme;
  }
  return {
    mode: 'dark',
    material: 'minimal-optics',
    isDark: true,
    activeTheme: { mode: 'dark', style: { preset: 'minimal-optics' } },
  };
}

/**
 * 安全获取 ui-kit 高阶积木（兼容内置源码与外部 `.afext` 共享运行时代理），
 * 并在极少数未暴露高阶积木的旧运行时提供语义降级组件。
 */
export function resolveUiKitComponent(name, FallbackComponent) {
  const direct = uiKitNs?.[name];
  if (typeof direct === 'function') return direct;
  const hostShared = globalThis?.__ASTRAFLUX_HOST_SHARED__?.uiKit?.[name];
  if (typeof hostShared === 'function') return hostShared;
  return FallbackComponent;
}

export function FallbackLuminousMicroBadge({ tone = 'emerald', children, className = '', ...props }) {
  const toneClass =
    tone === 'amber'
      ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
      : tone === 'blue'
        ? 'bg-[var(--accent-soft)] text-[var(--accent-color)] border-[var(--accent-color)]/30'
        : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-full border ${toneClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}

export function FallbackHairlineDivider({ className = '', orientation = 'horizontal', ...props }) {
  const isVertical = orientation === 'vertical';
  return (
    <div
      role="separator"
      aria-orientation={isVertical ? 'vertical' : 'horizontal'}
      className={`${isVertical ? 'w-px h-full' : 'h-px w-full'} bg-[var(--border-hairline)] ${className}`.trim()}
      {...props}
    />
  );
}

export function FallbackLiquidMenuPortal({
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

export const LuminousMicroBadge = resolveUiKitComponent(
  'LuminousMicroBadge',
  FallbackLuminousMicroBadge
);
export const HairlineDivider = resolveUiKitComponent(
  'HairlineDivider',
  FallbackHairlineDivider
);
export const LiquidMenuPortal = resolveUiKitComponent(
  'LiquidMenuPortal',
  FallbackLiquidMenuPortal
);
