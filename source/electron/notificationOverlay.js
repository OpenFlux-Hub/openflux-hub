const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { evaluateFullscreenOverlayDecision } = require('./notificationPolicy');

const TOAST_WIDTH = 344;
const TOAST_HEIGHT = 380;
const OSD_WIDTH = 276;
const OSD_HEIGHT = 110;

const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;
const ALLOWED_OVERLAY_STYLES = new Set(['minimal-optics', 'liquid-glass-2', 'apple-glass', 'solid-clean', 'compact-pro']);
const ALLOWED_OVERLAY_RADII = new Set(['apple', 'pill', 'sharp']);

function isValidOverlayHtml(raw) {
  if (typeof raw !== 'string' || raw.length < 200) return false;
  const lower = raw.toLowerCase();
  return (
    lower.includes('<!doctype html') &&
    lower.includes('<html') &&
    lower.includes('</html>') &&
    raw.includes('OpenFlux Hub Notification Overlay')
  );
}

function isValidPreloadScript(raw) {
  return (
    typeof raw === 'string' &&
    raw.length > 40 &&
    raw.includes('contextBridge.exposeInMainWorld')
  );
}

// 启动期同步预读模板快照到内存：防止主程序运行期间热覆写 app.asar 后，
// 延迟读取触发 ASAR 字节偏移错位而把 SVG/main.js 源码渲染到 OSD/通知弹窗。
let BOOT_OVERLAY_HTML = null;
let BOOT_OVERLAY_PRELOAD = null;
try {
  const htmlCandidate = fs.readFileSync(path.join(__dirname, 'notification-overlay.html'), 'utf8');
  if (isValidOverlayHtml(htmlCandidate)) BOOT_OVERLAY_HTML = htmlCandidate;
} catch {}
try {
  const preloadCandidate = fs.readFileSync(path.join(__dirname, 'notification-overlay-preload.js'), 'utf8');
  if (isValidPreloadScript(preloadCandidate)) BOOT_OVERLAY_PRELOAD = preloadCandidate;
} catch {}

function sanitizeOverlayColor(val, fallback) {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (SAFE_COLOR_RE.test(trimmed)) return trimmed;
  }
  return fallback;
}

function defaultOverlayTheme(mode = 'light') {
  const safeMode = mode === 'dark' ? 'dark' : 'light';
  return {
    mode: safeMode,
    accent: safeMode === 'dark' ? '#F4F5F7' : '#1B1C1D',
    accentText: safeMode === 'dark' ? '#111318' : '#FFFFFF',
    stylePreset: 'minimal-optics',
    radiusScale: 'apple',
    performanceMode: 'high',
  };
}

function normalizeOverlayTheme(input, prevTheme = null) {
  const base = prevTheme && typeof prevTheme === 'object' ? prevTheme : defaultOverlayTheme('light');
  if (typeof input === 'string') {
    const nextMode = input === 'dark' ? 'dark' : 'light';
    if (nextMode === base.mode) {
      return { ...base };
    }
    const modeDefaults = defaultOverlayTheme(nextMode);
    return {
      ...base,
      mode: nextMode,
      accent: modeDefaults.accent,
      accentText: modeDefaults.accentText,
    };
  }
  if (!input || typeof input !== 'object') {
    return { ...base };
  }
  const nextMode = input.mode === 'dark' ? 'dark' : input.mode === 'light' ? 'light' : base.mode;
  const modeDefaults = defaultOverlayTheme(nextMode);
  const stylePreset = ALLOWED_OVERLAY_STYLES.has(input.stylePreset) ? input.stylePreset : base.stylePreset;
  const radiusScale = ALLOWED_OVERLAY_RADII.has(input.radiusScale) ? input.radiusScale : base.radiusScale;
  const performanceMode =
    input.performanceMode === 'concise'
      ? 'concise'
      : input.performanceMode === 'high'
      ? 'high'
      : base.performanceMode;
  return {
    mode: nextMode,
    accent: sanitizeOverlayColor(input.accent, modeDefaults.accent),
    accentText: sanitizeOverlayColor(input.accentText, modeDefaults.accentText),
    stylePreset,
    radiusScale,
    performanceMode,
  };
}

function formatLockOsdText(ev, lang) {
  const key = String(ev?.key || 'CapsLock');
  const active = Boolean(ev?.active);
  const labelMap = {
    CapsLock: 'Caps Lock',
    NumLock: 'Num Lock',
    ScrollLock: 'Scroll Lock',
  };
  const label = labelMap[key] || key;
  const normLang = String(lang || 'zh-CN').toLowerCase();
  if (normLang.startsWith('en')) {
    return { key, active, label, stateText: active ? 'ON' : 'OFF' };
  }
  if (normLang.startsWith('ja')) {
    return { key, active, label, stateText: active ? 'オン' : 'オフ' };
  }
  return { key, active, label, stateText: active ? '已开启' : '已关闭' };
}

function createNotificationOverlayManager({
  getMainWindow,
  getSettings,
  getFullscreenState,
} = {}) {
  let toastWindow = null;
  let osdWindow = null;
  let toastReady = false;
  let osdReady = false;
  let pendingToasts = [];
  let pendingOsd = null;
  let toastSeq = 0;
  let osdSeq = 0;
  let currentTheme = defaultOverlayTheme('light');
  let displayListenerRegistered = false;
  let idleListenerRegistered = false;

  const isMainWindowFocused = () => {
    try {
      const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
      return Boolean(win && !win.isDestroyed() && win.isFocused());
    } catch {
      return false;
    }
  };

  const computeToastBounds = () => {
    const display = screen.getPrimaryDisplay();
    const wa = display?.workArea || { x: 0, y: 0, width: 1920, height: 1040 };
    return {
      x: Math.round(wa.x + wa.width - TOAST_WIDTH - 12),
      y: Math.round(wa.y + wa.height - TOAST_HEIGHT - 10),
      width: TOAST_WIDTH,
      height: TOAST_HEIGHT,
    };
  };

  const computeOsdBounds = () => {
    const display = screen.getPrimaryDisplay();
    const wa = display?.workArea || { x: 0, y: 0, width: 1920, height: 1040 };
    return {
      x: Math.round(wa.x + (wa.width - OSD_WIDTH) / 2),
      y: Math.round(wa.y + wa.height - OSD_HEIGHT - 56),
      width: OSD_WIDTH,
      height: OSD_HEIGHT,
    };
  };

  const safeHideAll = () => {
    try {
      if (toastWindow && !toastWindow.isDestroyed()) {
        toastWindow.webContents.send('overlay:clear');
        toastWindow.hide();
      }
    } catch {}
    try {
      if (osdWindow && !osdWindow.isDestroyed()) {
        osdWindow.webContents.send('overlay:clear');
        osdWindow.hide();
      }
    } catch {}
  };

  const ensureDisplayAndIpcListeners = () => {
    if (!idleListenerRegistered) {
      idleListenerRegistered = true;
      ipcMain.on('overlay:idle', (_ev, channel, seq) => {
        if (
          channel === 'toast' &&
          (seq === undefined || seq === toastSeq) &&
          toastWindow &&
          !toastWindow.isDestroyed()
        ) {
          try {
            toastWindow.hide();
          } catch {}
        }
        if (
          channel === 'osd' &&
          (seq === undefined || seq === osdSeq) &&
          osdWindow &&
          !osdWindow.isDestroyed()
        ) {
          try {
            osdWindow.hide();
          } catch {}
        }
      });
    }

    if (!displayListenerRegistered) {
      displayListenerRegistered = true;
      // If monitor resolution / aspect ratio changes (e.g. launching a 4:3 stretched game),
      // immediately hide any overlay so it never forces DWM re-composition or gets off-screen.
      screen.on('display-metrics-changed', () => {
        safeHideAll();
      });
    }
  };

  const resolveOverlayDiskAssets = (mode) => {
    const cacheRoot = (() => {
      try {
        return path.join(app.getPath('userData'), 'overlay-cache');
      } catch {
        return path.join(os.tmpdir(), 'astraflux-overlay-cache');
      }
    })();
    fs.mkdirSync(cacheRoot, { recursive: true });

    let preloadSrc = BOOT_OVERLAY_PRELOAD;
    if (!preloadSrc) {
      try {
        const candidate = fs.readFileSync(path.join(__dirname, 'notification-overlay-preload.js'), 'utf8');
        if (isValidPreloadScript(candidate)) preloadSrc = candidate;
      } catch {}
    }

    let rawHtml = BOOT_OVERLAY_HTML;
    if (!rawHtml) {
      try {
        const candidate = fs.readFileSync(path.join(__dirname, 'notification-overlay.html'), 'utf8');
        if (isValidOverlayHtml(candidate)) rawHtml = candidate;
      } catch {}
    }

    if (!preloadSrc || !rawHtml) {
      console.warn('[Overlay] 检测到通知/OSD 模板或 preload 校验失败（可能因运行中热覆写 app.asar 导致偏移错位），已跳过渲染以防止乱码');
      return null;
    }

    const dstPreload = path.join(cacheRoot, 'overlay-preload.js');
    fs.writeFileSync(dstPreload, preloadSrc, 'utf8');

    const safeMode = mode === 'osd' ? 'osd' : 'toast';
    const themeSnap = normalizeOverlayTheme(currentTheme);
    const bakedHtml = rawHtml
      .replace(
        /<html\b([^>]*)>/i,
        `<html$1 data-theme="${themeSnap.mode}" data-style-preset="${themeSnap.stylePreset}" data-radius-preset="${themeSnap.radiusScale}" data-performance-mode="${themeSnap.performanceMode}" style="--accent:${themeSnap.accent};--accent-text:${themeSnap.accentText};">`
      )
      .replace(/<body\b[^>]*>/i, `<body data-mode="${safeMode}">`);
    const dstHtml = path.join(cacheRoot, `overlay-${safeMode}.html`);
    fs.writeFileSync(dstHtml, bakedHtml, 'utf8');

    return { htmlPath: dstHtml, preloadPath: dstPreload };
  };

  const createOverlayWindow = (mode) => {
    ensureDisplayAndIpcListeners();
    const bounds = mode === 'osd' ? computeOsdBounds() : computeToastBounds();
    const assets = resolveOverlayDiskAssets(mode);
    if (!assets) return null;
    const { htmlPath, preloadPath } = assets;
    const win = new BrowserWindow({
      ...bounds,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      show: false,
      hasShadow: false,
      alwaysOnTop: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: preloadPath,
        backgroundThrottling: false,
      },
    });

    try {
      // Strictly click-through + floating level: never steals focus or intercepts game mouse clicks
      win.setIgnoreMouseEvents(true);
      win.setAlwaysOnTop(true, 'pop-up-menu');
      if (typeof win.setVisibleOnAllWorkspaces === 'function') {
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
      }
    } catch {}

    win.loadFile(htmlPath);

    win.on('closed', () => {
      if (mode === 'osd') {
        osdWindow = null;
        osdReady = false;
      } else {
        toastWindow = null;
        toastReady = false;
      }
    });

    win.webContents.once('did-finish-load', () => {
      if (win.isDestroyed()) return;
      try {
        win.webContents.send('overlay:theme', currentTheme);
      } catch {}
      if (mode === 'osd') {
        osdReady = true;
        if (pendingOsd) {
          const item = pendingOsd;
          pendingOsd = null;
          deliverOsd(item);
        }
      } else {
        toastReady = true;
        if (pendingToasts.length > 0) {
          const items = pendingToasts.slice();
          pendingToasts = [];
          items.forEach((item) => deliverToast(item));
        }
      }
    });

    return win;
  };

  const checkFullscreenSafe = async (inlineFullscreenState) => {
    const settings = typeof getSettings === 'function' ? getSettings() : {};
    const avoidance = settings?.notifyFullscreenAvoidance === 'all' ? 'all' : 'exclusive';
    const focused = isMainWindowFocused();
    if (focused) {
      return { allow: true, reason: 'app_focused' };
    }
    let fsState = inlineFullscreenState || null;
    if (!fsState && typeof getFullscreenState === 'function') {
      try {
        fsState = await getFullscreenState();
      } catch {
        fsState = null;
      }
    }
    const decision = evaluateFullscreenOverlayDecision({
      fullscreenState: fsState,
      mainWindowFocused: focused,
      fullscreenAvoidance: avoidance,
    });
    if (!decision.allow) {
      safeHideAll();
    }
    return decision;
  };

  const deliverToast = (payload) => {
    if (!toastWindow || toastWindow.isDestroyed()) return false;
    try {
      const bounds = computeToastBounds();
      toastWindow.setPosition(bounds.x, bounds.y);
      toastWindow.setAlwaysOnTop(true, 'pop-up-menu');
      toastWindow.setIgnoreMouseEvents(true);
      if (!toastWindow.isVisible()) {
        toastWindow.showInactive();
      }
      toastWindow.webContents.send('overlay:toast', payload);
      return true;
    } catch {
      return false;
    }
  };

  const deliverOsd = (payload) => {
    if (!osdWindow || osdWindow.isDestroyed()) return false;
    try {
      const bounds = computeOsdBounds();
      osdWindow.setPosition(bounds.x, bounds.y);
      osdWindow.setAlwaysOnTop(true, 'pop-up-menu');
      osdWindow.setIgnoreMouseEvents(true);
      if (!osdWindow.isVisible()) {
        osdWindow.showInactive();
      }
      osdWindow.webContents.send('overlay:lock-osd', payload);
      return true;
    } catch {
      return false;
    }
  };

  const showToast = async (payload = {}) => {
    const decision = await checkFullscreenSafe(payload?.fullscreenState);
    if (!decision.allow) {
      return { shown: false, reason: decision.reason };
    }
    toastSeq += 1;
    const stamped = {
      ...payload,
      title: payload?.title || 'OpenFlux Hub',
      seq: toastSeq,
    };
    if (!toastWindow || toastWindow.isDestroyed()) {
      toastReady = false;
      pendingToasts.push(stamped);
      toastWindow = createOverlayWindow('toast');
      if (!toastWindow) {
        pendingToasts = [];
        return { shown: false, reason: 'overlay-asset-invalid' };
      }
      return { shown: true, queued: true };
    }
    if (!toastReady) {
      pendingToasts.push(stamped);
      return { shown: true, queued: true };
    }
    const ok = deliverToast(stamped);
    return { shown: ok };
  };

  const showLockOsd = async (ev = {}) => {
    const decision = await checkFullscreenSafe(ev?.fullscreen);
    if (!decision.allow) {
      return { shown: false, reason: decision.reason };
    }
    const settings = typeof getSettings === 'function' ? getSettings() : {};
    osdSeq += 1;
    const payload = { ...formatLockOsdText(ev, settings?.notifyLanguage || 'zh-CN'), seq: osdSeq };
    if (!osdWindow || osdWindow.isDestroyed()) {
      osdReady = false;
      pendingOsd = payload;
      osdWindow = createOverlayWindow('osd');
      if (!osdWindow) {
        pendingOsd = null;
        return { shown: false, reason: 'overlay-asset-invalid' };
      }
      return { shown: true, queued: true };
    }
    if (!osdReady) {
      pendingOsd = payload;
      return { shown: true, queued: true };
    }
    const ok = deliverOsd(payload);
    return { shown: ok };
  };

  const setTheme = (theme) => {
    currentTheme = normalizeOverlayTheme(theme, currentTheme);
    try {
      if (toastWindow && !toastWindow.isDestroyed() && toastReady) {
        toastWindow.webContents.send('overlay:theme', currentTheme);
      }
    } catch {}
    try {
      if (osdWindow && !osdWindow.isDestroyed() && osdReady) {
        osdWindow.webContents.send('overlay:theme', currentTheme);
      }
    } catch {}
  };

  const destroy = () => {
    try {
      if (toastWindow && !toastWindow.isDestroyed()) toastWindow.destroy();
    } catch {}
    try {
      if (osdWindow && !osdWindow.isDestroyed()) osdWindow.destroy();
    } catch {}
    toastWindow = null;
    osdWindow = null;
    toastReady = false;
    osdReady = false;
  };

  return {
    showToast,
    showLockOsd,
    setTheme,
    safeHideAll,
    destroy,
  };
}

module.exports = {
  createNotificationOverlayManager,
  formatLockOsdText,
  normalizeOverlayTheme,
  defaultOverlayTheme,
  isValidOverlayHtml,
  isValidPreloadScript,
};
