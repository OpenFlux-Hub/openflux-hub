/**
 * OpenFlux Hub - 统一主题风格系统托盘右键弹窗管理器（Main Process / CommonJS）
 *
 * 替代样式割裂的 Windows 原生 Menu.buildFromTemplate：
 * - 单例透明无边框置顶弹窗，严格复用 notificationOverlay 同源主题/材质/圆角令牌
 * - 仅在右键点击托盘图标时显示，失焦自动收起，并带防抖避免右键重复触发闪烁
 * - 无 Emoji、上下文隔离（contextIsolation + sandbox）
 */

const path = require('path');
const fs = require('fs');
const os = require('os');

const TRAY_MENU_WIDTH = 296;
const TRAY_MENU_MIN_HEIGHT = 180;
const TRAY_MENU_MAX_HEIGHT = 500;
const TRAY_MENU_MARGIN = 8;

function isValidTrayMenuHtml(raw) {
  if (typeof raw !== 'string' || raw.length < 200) return false;
  const lower = raw.toLowerCase();
  return (
    lower.includes('<!doctype html') &&
    lower.includes('<html') &&
    lower.includes('</html>') &&
    raw.includes('OpenFlux Hub Tray Menu')
  );
}

function isValidTrayPreloadScript(raw) {
  return (
    typeof raw === 'string' &&
    raw.length > 40 &&
    raw.includes('contextBridge.exposeInMainWorld')
  );
}

// 启动期同步预读托盘菜单 HTML/Preload 到内存，避免主程序运行期间热覆写 app.asar
// 后延迟点击右键菜单触发 ASAR 字节偏移错位而渲染出 SVG/源码乱码。
let BOOT_TRAY_MENU_HTML = null;
let BOOT_TRAY_MENU_PRELOAD = null;
try {
  const htmlCandidate = fs.readFileSync(path.join(__dirname, 'tray-menu.html'), 'utf8');
  if (isValidTrayMenuHtml(htmlCandidate)) BOOT_TRAY_MENU_HTML = htmlCandidate;
} catch {}
try {
  const preloadCandidate = fs.readFileSync(path.join(__dirname, 'tray-menu-preload.js'), 'utf8');
  if (isValidTrayPreloadScript(preloadCandidate)) BOOT_TRAY_MENU_PRELOAD = preloadCandidate;
} catch {}

/**
 * 纯函数：根据托盘图标位置与工作区安全边界计算右键弹窗坐标
 */
function computeTrayPopupBounds({
  trayBounds = null,
  cursorPoint = null,
  workArea = { x: 0, y: 0, width: 1920, height: 1040 },
  width = TRAY_MENU_WIDTH,
  height = 300,
} = {}) {
  const safeW = Math.max(220, Math.round(Number(width) || TRAY_MENU_WIDTH));
  const safeH = Math.max(TRAY_MENU_MIN_HEIGHT, Math.min(TRAY_MENU_MAX_HEIGHT, Math.round(Number(height) || 300)));
  const wa = {
    x: Number(workArea?.x) || 0,
    y: Number(workArea?.y) || 0,
    width: Math.max(320, Number(workArea?.width) || 1920),
    height: Math.max(240, Number(workArea?.height) || 1040),
  };

  const anchorX =
    trayBounds && Number.isFinite(trayBounds.x) && Number(trayBounds.width) > 0
      ? trayBounds.x + trayBounds.width / 2
      : Number(cursorPoint?.x) || (wa.x + wa.width - 24);
  const anchorY =
    trayBounds && Number.isFinite(trayBounds.y) && Number(trayBounds.height) > 0
      ? trayBounds.y + trayBounds.height / 2
      : Number(cursorPoint?.y) || (wa.y + wa.height - 24);

  const waRight = wa.x + wa.width;
  const waBottom = wa.y + wa.height;

  // 默认贴近锚点并朝屏幕工作区内侧展开（兼容底部/顶部/左侧/右侧任务栏）
  let x = anchorX - safeW / 2;
  let y;

  if (anchorY >= waBottom - 2) {
    // 底部任务栏
    y = waBottom - safeH - TRAY_MENU_MARGIN;
  } else if (anchorY <= wa.y + 2) {
    // 顶部任务栏
    y = wa.y + TRAY_MENU_MARGIN;
  } else if (anchorX <= wa.x + 2) {
    // 左侧任务栏
    x = wa.x + TRAY_MENU_MARGIN;
    y = anchorY - safeH / 2;
  } else if (anchorX >= waRight - 2) {
    // 右侧任务栏
    x = waRight - safeW - TRAY_MENU_MARGIN;
    y = anchorY - safeH / 2;
  } else {
    // 兜底：若处于下半屏则向上弹出，否则向下弹出
    y = anchorY > wa.y + wa.height * 0.5
      ? anchorY - safeH - TRAY_MENU_MARGIN
      : anchorY + TRAY_MENU_MARGIN;
  }

  x = Math.max(wa.x + TRAY_MENU_MARGIN, Math.min(waRight - safeW - TRAY_MENU_MARGIN, x));
  y = Math.max(wa.y + TRAY_MENU_MARGIN, Math.min(waBottom - safeH - TRAY_MENU_MARGIN, y));

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: safeW,
    height: safeH,
  };
}

function buildTrayStateVisualSig(state) {
  const s = state && typeof state === 'object' ? state : {};
  const devices = Array.isArray(s.devices) ? s.devices : [];
  return JSON.stringify({
    autoSwitchEnabled: Boolean(s.autoSwitchEnabled),
    batteryPluginEnabled: Boolean(s.batteryPluginEnabled),
    showTaskbarBattery: s.showTaskbarBattery !== false,
    refreshIntervalMin: Number(s.refreshIntervalMin) || 2,
    powerPaused: Boolean(s.powerPaused),
    rgbSyncEnabled: Boolean(s.rgbSyncEnabled),
    pinnedDeviceKey: typeof s.pinnedDeviceKey === 'string' ? s.pinnedDeviceKey : null,
    lowBatteryThreshold: Number(s.lowBatteryThreshold) || 20,
    criticalBatteryThreshold: Number(s.criticalBatteryThreshold) || 10,
    notifyOnLowBattery: s.notifyOnLowBattery !== false,
    devices: devices.map((d) => d && ({
      id: d.id || '',
      deviceKey: d.deviceKey || '',
      name: d.name || d.displayName || '',
      connected: d.connected !== false,
      connectionMode: d.connectionMode || '',
      connectionLabel: d.connectionLabel || '',
      hasBattery: d.hasBattery === true,
      batteryPercent: Number.isInteger(d.batteryPercent) ? d.batteryPercent : null,
      charging: Boolean(d.charging),
      sleeping: Boolean(d.sleeping),
      isDemoPreview: Boolean(d.isDemoPreview),
    })),
  });
}

function createTrayMenuManager({ onAction = () => {}, getTheme = null } = {}) {
  const { app, BrowserWindow, Menu, screen, ipcMain } = require('electron');
  const { normalizeOverlayTheme, defaultOverlayTheme } = require('./notificationOverlay');
  let menuWindow = null;
  let ready = false;
  let pendingShow = false;
  let pendingShowTimer = null;
  let resizeDebounceTimer = null;
  let lastHiddenAt = 0;
  let lastAnchor = null;
  let lastHeight = 300;
  let lastBoundsSig = '';
  let lastStateSig = '';
  let lastThemeSig = '';
  let currentTheme = defaultOverlayTheme('light');
  let currentState = {
    devices: [],
    autoSwitchEnabled: false,
    batteryPluginEnabled: false,
    showTaskbarBattery: true,
    refreshIntervalMin: 2,
    powerPaused: false,
    rgbSyncEnabled: false,
  };
  let ipcRegistered = false;

  const clearPendingShowTimer = () => {
    if (pendingShowTimer) {
      clearTimeout(pendingShowTimer);
      pendingShowTimer = null;
    }
  };

  const clearResizeDebounceTimer = () => {
    if (resizeDebounceTimer) {
      clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = null;
    }
  };

  const revealPendingWindow = () => {
    if (!pendingShow || !menuWindow || menuWindow.isDestroyed()) return;
    pendingShow = false;
    clearPendingShowTimer();
    clearResizeDebounceTimer();
    applyBounds(lastAnchor, lastHeight);
    menuWindow.show();
    menuWindow.focus();
  };

  const pushAllToRenderer = (force = false) => {
    if (!menuWindow || menuWindow.isDestroyed() || !ready) return;
    try {
      const resolvedTheme = typeof getTheme === 'function' ? normalizeOverlayTheme(getTheme(), currentTheme) : currentTheme;
      const themeSig = JSON.stringify(resolvedTheme);
      if (force || themeSig !== lastThemeSig) {
        lastThemeSig = themeSig;
        menuWindow.webContents.send('tray-menu:theme', resolvedTheme);
      }
      const stateSig = buildTrayStateVisualSig(currentState);
      if (force || stateSig !== lastStateSig) {
        lastStateSig = stateSig;
        menuWindow.webContents.send('tray-menu:state', currentState);
      }
    } catch {
      // ignore closed renderer
    }
  };

  const applyBounds = (anchor = lastAnchor, height = lastHeight) => {
    if (!menuWindow || menuWindow.isDestroyed()) return;
    const pt = anchor?.cursorPoint || (anchor?.trayBounds ? { x: anchor.trayBounds.x, y: anchor.trayBounds.y } : screen.getCursorScreenPoint());
    const display = screen.getDisplayNearestPoint(pt) || screen.getPrimaryDisplay();
    const bounds = computeTrayPopupBounds({
      trayBounds: anchor?.trayBounds || null,
      cursorPoint: anchor?.cursorPoint || null,
      workArea: display?.workArea,
      width: TRAY_MENU_WIDTH,
      height,
    });
    const boundsSig = `${bounds.x},${bounds.y},${bounds.width},${bounds.height}`;
    if (boundsSig === lastBoundsSig) return;
    lastBoundsSig = boundsSig;
    menuWindow.setBounds(bounds, false);
  };

  const hide = () => {
    pendingShow = false;
    clearPendingShowTimer();
    clearResizeDebounceTimer();
    if (!menuWindow || menuWindow.isDestroyed()) return;
    if (menuWindow.isVisible()) {
      menuWindow.hide();
      lastHiddenAt = Date.now();
    }
  };

  const registerIpc = () => {
    if (ipcRegistered) return;
    ipcRegistered = true;
    ipcMain.on('tray-menu:action', (_ev, msg) => {
      const action = msg?.action;
      const payload = msg?.payload;
      if (
        action !== 'toggle-auto-switch' &&
        action !== 'refresh-battery' &&
        action !== 'pin-battery-device'
      ) {
        hide();
      }
      try {
        onAction(action, payload);
      } catch {
        // isolate action error
      }
    });
    ipcMain.on('tray-menu:close', () => {
      hide();
    });
    ipcMain.on('tray-menu:resize', (_ev, height) => {
      const nextH = Math.max(TRAY_MENU_MIN_HEIGHT, Math.min(TRAY_MENU_MAX_HEIGHT, Math.round(Number(height) || lastHeight)));
      if (pendingShow && ready) {
        if (Math.abs(nextH - lastHeight) >= 2) lastHeight = nextH;
        revealPendingWindow();
        return;
      }
      if (Math.abs(nextH - lastHeight) >= 2) {
        lastHeight = nextH;
        clearResizeDebounceTimer();
        if (menuWindow && !menuWindow.isDestroyed() && menuWindow.isVisible()) {
          resizeDebounceTimer = setTimeout(() => {
            resizeDebounceTimer = null;
            if (menuWindow && !menuWindow.isDestroyed() && menuWindow.isVisible()) {
              applyBounds(lastAnchor, lastHeight);
            }
          }, 48);
        }
      }
    });
  };

  const resolveTrayMenuDiskAssets = (themeSnap) => {
    const cacheRoot = (() => {
      try {
        return path.join(app.getPath('userData'), 'overlay-cache');
      } catch {
        return path.join(os.tmpdir(), 'astraflux-overlay-cache');
      }
    })();
    fs.mkdirSync(cacheRoot, { recursive: true });

    let preloadSrc = BOOT_TRAY_MENU_PRELOAD;
    if (!preloadSrc) {
      try {
        const candidate = fs.readFileSync(path.join(__dirname, 'tray-menu-preload.js'), 'utf8');
        if (isValidTrayPreloadScript(candidate)) preloadSrc = candidate;
      } catch {}
    }

    let rawHtml = BOOT_TRAY_MENU_HTML;
    if (!rawHtml) {
      try {
        const candidate = fs.readFileSync(path.join(__dirname, 'tray-menu.html'), 'utf8');
        if (isValidTrayMenuHtml(candidate)) rawHtml = candidate;
      } catch {}
    }

    if (!preloadSrc || !rawHtml) {
      console.warn('[TrayMenu] 检测到托盘菜单模板或 preload 校验失败（可能因运行中热覆写 app.asar 导致偏移错位），将降级为原生菜单');
      return null;
    }

    const dstPreload = path.join(cacheRoot, 'tray-menu-preload.js');
    fs.writeFileSync(dstPreload, preloadSrc, 'utf8');

    const safeTheme = normalizeOverlayTheme(themeSnap, currentTheme);
    const bakedHtml = rawHtml.replace(
      /<html\b([^>]*)>/i,
      `<html$1 data-theme="${safeTheme.mode}" data-style-preset="${safeTheme.stylePreset}" data-radius-preset="${safeTheme.radiusScale}" data-performance-mode="${safeTheme.performanceMode}" style="--accent:${safeTheme.accent};--accent-text:${safeTheme.accentText};">`
    );
    const dstHtml = path.join(cacheRoot, 'tray-menu.html');
    fs.writeFileSync(dstHtml, bakedHtml, 'utf8');

    return { htmlPath: dstHtml, preloadPath: dstPreload };
  };

  const showFallbackNativeMenu = () => {
    try {
      const menu = Menu.buildFromTemplate([
        { label: '显示 OpenFlux Hub', click: () => onAction('show-main') },
        { type: 'separator' },
        { label: '退出（请重启以刷新界面资源）', click: () => onAction('quit') },
      ]);
      menu.popup();
    } catch {}
  };

  const ensureWindow = () => {
    registerIpc();
    if (menuWindow && !menuWindow.isDestroyed()) return menuWindow;
    const resolvedTheme = typeof getTheme === 'function' ? normalizeOverlayTheme(getTheme(), currentTheme) : currentTheme;
    const assets = resolveTrayMenuDiskAssets(resolvedTheme);
    if (!assets) return null;

    ready = false;
    menuWindow = new BrowserWindow({
      width: TRAY_MENU_WIDTH,
      height: lastHeight,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: assets.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    menuWindow.setAlwaysOnTop(true, 'pop-up-menu');
    menuWindow.on('blur', () => {
      hide();
    });
    menuWindow.on('closed', () => {
      menuWindow = null;
      ready = false;
      pendingShow = false;
      clearPendingShowTimer();
      clearResizeDebounceTimer();
      lastBoundsSig = '';
      lastStateSig = '';
      lastThemeSig = '';
    });
    menuWindow.webContents.once('did-finish-load', () => {
      ready = true;
      pushAllToRenderer(true);
      if (pendingShow) {
        clearPendingShowTimer();
        pendingShowTimer = setTimeout(() => revealPendingWindow(), 80);
      }
    });
    menuWindow.loadFile(assets.htmlPath).catch(() => {});
    return menuWindow;
  };

  const setTheme = (themePayload) => {
    currentTheme = normalizeOverlayTheme(themePayload, currentTheme);
    const themeSig = JSON.stringify(currentTheme);
    if (themeSig === lastThemeSig) return;
    if (menuWindow && !menuWindow.isDestroyed() && ready) {
      lastThemeSig = themeSig;
      try {
        menuWindow.webContents.send('tray-menu:theme', currentTheme);
      } catch {
        // ignore
      }
    }
  };

  const updateState = (nextState) => {
    if (nextState && typeof nextState === 'object') {
      currentState = { ...currentState, ...nextState };
    }
    const stateSig = buildTrayStateVisualSig(currentState);
    if (stateSig === lastStateSig) return;
    if (menuWindow && !menuWindow.isDestroyed() && ready) {
      lastStateSig = stateSig;
      try {
        menuWindow.webContents.send('tray-menu:state', currentState);
      } catch {
        // ignore
      }
    }
  };

  const showAt = ({ trayBounds = null, cursorPoint = null } = {}) => {
    const win = ensureWindow();
    if (!win) {
      showFallbackNativeMenu();
      return;
    }
    if (win.isVisible()) {
      hide();
      return;
    }
    if (Date.now() - lastHiddenAt < 120) {
      return;
    }
    lastAnchor = { trayBounds, cursorPoint };
    if (!ready) {
      pendingShow = true;
      return;
    }
    pushAllToRenderer(false);
    applyBounds(lastAnchor, lastHeight);
    win.show();
    win.focus();
  };

  const dispose = () => {
    pendingShow = false;
    clearPendingShowTimer();
    clearResizeDebounceTimer();
    if (menuWindow && !menuWindow.isDestroyed()) {
      menuWindow.destroy();
    }
    menuWindow = null;
    ready = false;
    lastBoundsSig = '';
    lastStateSig = '';
    lastThemeSig = '';
  };

  return {
    setTheme,
    updateState,
    showAt,
    hide,
    dispose,
  };
}

module.exports = {
  TRAY_MENU_WIDTH,
  TRAY_MENU_MIN_HEIGHT,
  TRAY_MENU_MAX_HEIGHT,
  computeTrayPopupBounds,
  createTrayMenuManager,
  isValidTrayMenuHtml,
  isValidTrayPreloadScript,
};
