const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, protocol, dialog, session, desktopCapturer, powerMonitor, screen, globalShortcut, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { ExtensionManager, fetchRegistryIndex, createElectronManualRedirectFetch } = require('./extensionManager');
const {
  selectPrimaryBatteryDevice,
  buildTrayBatteryTooltip,
  renderTrayBatteryPngBuffer,
} = require('./trayBatteryIcon');
const { createTrayMenuManager } = require('./trayMenuManager');
const { computeInitialWindowBounds } = require('./windowBounds');

if (protocol && typeof protocol.registerSchemesAsPrivileged === 'function') {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'af-ext',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
      },
    },
  ]);
}

// 规范统一主程序显示名称 (统一更名为 OpenFlux Hub)，保留原有 userData 目录以保障老用户配置零丢失
const APP_NAME = 'OpenFlux Hub';
const USER_DATA_DIR_NAME = 'AstraFlux-HUB';
app.name = APP_NAME;
if (typeof app.setName === 'function') {
  app.setName(APP_NAME);
}
try {
  const customUserData = path.join(app.getPath('appData'), USER_DATA_DIR_NAME);
  app.setPath('userData', customUserData);
} catch (e) {}

// 平滑迁移旧版目录配置与数据 (sparklink-playjoy-hub / sparklink-hub -> AstraFlux-HUB)
const migrateOldUserData = () => {
  try {
    const newDir = app.getPath('userData');
    const oldDirs = [
      path.join(app.getPath('appData'), 'sparklink-playjoy-hub'),
      path.join(app.getPath('appData'), 'sparklink-hub'),
    ];
    if (!fs.existsSync(newDir)) {
      fs.mkdirSync(newDir, { recursive: true });
    }
    for (const oldDir of oldDirs) {
      if (fs.existsSync(oldDir)) {
        // 迁移 settings
        const oldSettings = path.join(oldDir, 'app-settings.json');
        const newSettings = path.join(newDir, 'app-settings.json');
        if (fs.existsSync(oldSettings) && !fs.existsSync(newSettings)) {
          fs.copyFileSync(oldSettings, newSettings);
        }
        // 迁移数据库文件
        ['device_db.json', 'device_db.spkdb'].forEach(f => {
          const oldF = path.join(oldDir, f);
          const newF = path.join(newDir, f);
          if (fs.existsSync(oldF) && !fs.existsSync(newF)) {
            try { fs.copyFileSync(oldF, newF); } catch (e) {}
          }
        });
        const oldDbFolder = path.join(oldDir, 'device_database');
        const newDbFolder = path.join(newDir, 'device_database');
        if (fs.existsSync(oldDbFolder) && !fs.existsSync(newDbFolder)) {
          try { fs.cpSync(oldDbFolder, newDbFolder, { recursive: true }); } catch (e) {}
        }
        // 迁移日志
        const oldLogs = path.join(oldDir, 'logs');
        const newLogs = path.join(newDir, 'logs');
        if (fs.existsSync(oldLogs) && !fs.existsSync(newLogs)) {
          try { fs.cpSync(oldLogs, newLogs, { recursive: true }); } catch (e) {}
        }

        // 迁移完成后尝试安全删除旧目录（若未被占用）
        try {
          fs.rmSync(oldDir, { recursive: true, force: true });
        } catch (e) {}
      }
    }
  } catch (e) {}
};
migrateOldUserData();

const logger = require('./logger');
const { createAutoSwitchManager } = require('./autoSwitchManager');
const { createNotificationOverlayManager } = require('./notificationOverlay');
const { OpenRgbClient } = require('./openrgbClient');
const { createAiControlBridge } = require('./aiControlBridge');
const { createGameLinkManager } = require('./gameLinkManager');
const { createNativeDaemonManager } = require('./nativeDaemonManager');
const { createRgbNetworkManager } = require('./rgbNetworkClient');
const {
  OPENRGB_OFFICIAL_RELEASES_URL,
  detectInstalledOpenRgb,
  removeManagedOpenRgbRuntime,
  downloadAndInstallOpenRgb,
  isValidOpenRgbExePath,
  launchOpenRgbServer,
  saveCustomOpenRgbPath,
} = require('./openrgbManager');

const openRgbClient = new OpenRgbClient();
let openRgbDownloadState = {
  phase: 'idle',
  percent: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  version: '',
  error: null,
};
let activeOpenRgbDownloadPromise = null;
const {
  DEFAULT_LOCK_KEY_FILTER,
  normalizeLockKeyFilter,
  shouldEmitLockKey,
  shouldStartMinimizedToTray,
  buildAutoLaunchArgs,
  shouldStartInSafeMode,
  buildSafeModeRelaunchArgs,
} = require('./notificationPolicy');

// 初始化全局本地日志系统
logger.init();

// 针对 Windows 平台深度优化 Chromium 字体渲染：开启 ClearType 亚像素抗锯齿与文字锐利渲染，防止字体模糊发虚
app.commandLine.appendSwitch('enable-font-antialiasing');
app.commandLine.appendSwitch('font-render-hinting', 'medium');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('high-dpi-support', '1');

// 单实例锁：确保整台电脑只允许打开一个 OpenFlux Hub 驱动实例
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // 已有运行中的实例，直接退出当前重复进程
  app.quit();
  process.exit(0);
}

// 设置 Windows 任务栏应用专属标识符，确保任务栏图标与分组正确绑定为 OpenFlux Hub
if (process.platform === 'win32') {
  app.setAppUserModelId('com.openflux.hub');
}

let mainWindow = null;
let tray = null;
let trayMenuManager = null;
let isQuitting = false;
let refreshTrayMenu = () => {};
let autoSwitchIpcRegistered = false;
let currentOverlayThemePayload = null;

function formatLockKeyNotification(ev, lang) {
  const keyNames = {
    CapsLock: 'Caps Lock',
    NumLock: 'Num Lock',
    ScrollLock: 'Scroll Lock',
  };
  const keyLabel = keyNames[ev?.key] || String(ev?.key || 'Key');
  const active = Boolean(ev?.active);
  const normLang = String(lang || 'zh-CN').toLowerCase();
  if (normLang.startsWith('en')) {
    return {
      title: 'Lock Key Status',
      body: `${keyLabel} ${active ? 'ON' : 'OFF'}`,
    };
  }
  if (normLang.startsWith('ja')) {
    return {
      title: 'ロックキー状態',
      body: `${keyLabel} ${active ? 'オン' : 'オフ'}`,
    };
  }
  return {
    title: '按键状态切换',
    body: `${keyLabel} ${active ? '已开启' : '已关闭'}`,
  };
}

let notificationOverlay = null;

const autoSwitchManager = createAutoSwitchManager({
  getMainWindow: () => mainWindow,
  onConfigChanged: () => {
    try {
      refreshTrayMenu();
    } catch {}
  },
  onLockKeyEvent: (ev) => {
    if (!shouldEmitLockKey(ev?.key, appSettings?.notifyLockKeys, appSettings?.notifyLockKeyFilter)) {
      return;
    }
    if (notificationOverlay) {
      notificationOverlay.showLockOsd(ev).catch(() => {});
      return;
    }
    const msg = formatLockKeyNotification(ev, appSettings.notifyLanguage);
    autoSwitchManager.showSystemNotification({ ...msg, silent: true, forceSystem: true });
  },
  onNotification: (payload) => {
    if (notificationOverlay) {
      notificationOverlay.showToast(payload).catch(() => {});
    }
  },
});

notificationOverlay = createNotificationOverlayManager({
  getMainWindow: () => mainWindow,
  getSettings: () => appSettings,
  getFullscreenState: () => autoSwitchManager.queryFullscreenState(),
});

function registerAutoSwitchIpc() {
  if (autoSwitchIpcRegistered) return;
  autoSwitchIpcRegistered = true;

  ipcMain.handle('auto-switch:get-config', async () => autoSwitchManager.getConfig());
  ipcMain.handle('auto-switch:save-config', async (event, nextConfig) => autoSwitchManager.saveConfig(nextConfig));
  ipcMain.handle('auto-switch:set-enabled', async (event, enabled) => autoSwitchManager.setEnabled(enabled));
  ipcMain.handle('auto-switch:scan-running', async (event, includeSystem) =>
    autoSwitchManager.scanRunningApps(Boolean(includeSystem))
  );
  ipcMain.handle('auto-switch:scan-installed', async () => autoSwitchManager.scanInstalledApps());
  ipcMain.handle('auto-switch:select-exe', async () => autoSwitchManager.selectExeFile());
  ipcMain.handle('auto-switch:get-file-icon', async (event, exePath) => autoSwitchManager.getFileIcon(exePath));
  ipcMain.handle('auto-switch:get-recent', async () => autoSwitchManager.getRecentForegroundApps());
  ipcMain.on('auto-switch:notify', (event, payload) => {
    autoSwitchManager.notifyAutoSwitchResult(payload);
  });
  ipcMain.on('system:notify', (event, payload) => {
    autoSwitchManager.showSystemNotification(payload);
  });
  ipcMain.on('notification:set-theme', (event, themePayload) => {
    if (themePayload && typeof themePayload === 'object') {
      appSettings.notifyTheme = themePayload.mode === 'dark' ? 'dark' : 'light';
      currentOverlayThemePayload = themePayload;
      notificationOverlay?.setTheme(themePayload);
      trayMenuManager?.setTheme(themePayload);
    } else {
      const nextTheme = themePayload === 'dark' ? 'dark' : 'light';
      appSettings.notifyTheme = nextTheme;
      currentOverlayThemePayload = nextTheme;
      notificationOverlay?.setTheme(nextTheme);
      trayMenuManager?.setTheme(nextTheme);
    }
  });
  ipcMain.handle('notification:preview', async (event, payload) => {
    const type = payload?.type === 'osd' ? 'osd' : 'toast';
    if (type === 'osd') {
      return notificationOverlay.showLockOsd({
        key: payload?.key || 'CapsLock',
        active: payload?.active !== undefined ? Boolean(payload.active) : true,
      });
    }
    return notificationOverlay.showToast({
      title: payload?.title || '手动切换板载',
      body: payload?.body || '已切换为【默认板载 2】',
      badge: payload?.badge || '#2',
      subtitle: payload?.subtitle || 'OpenFlux Hub',
      duration: payload?.duration || 2800,
    });
  });
}

// 常规设置持久化配置文件路径 (AppData/sparklink-hub/settings.json)
const getSettingsFilePath = () => {
  const userDataDir = app.getPath('userData');
  return path.join(userDataDir, 'app-settings.json');
};

const defaultSettings = {
  autoLaunch: false,
  launchMinimizeToTray: true,
  closeAction: 'tray', // 'exit' | 'tray'
  autoUpdate: true,
  showHomeUpdateNotice: true,
  notifyManualProfile: true,
  notifyLockKeys: false,
  notifyLockKeyFilter: { ...DEFAULT_LOCK_KEY_FILTER },
  notifyFullscreenAvoidance: 'exclusive', // 'exclusive' | 'all'
  notifyTheme: 'light',
  notifyLanguage: 'zh-CN',
};

const loadSettings = () => {
  try {
    const p = getSettingsFilePath();
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
      return {
        ...defaultSettings,
        ...data,
        notifyLockKeyFilter: normalizeLockKeyFilter(data?.notifyLockKeyFilter),
        notifyFullscreenAvoidance:
          data?.notifyFullscreenAvoidance === 'all' ? 'all' : 'exclusive',
      };
    }
  } catch (e) {
    console.error('[Settings] 读取配置失败:', e);
  }
  return { ...defaultSettings, notifyLockKeyFilter: { ...DEFAULT_LOCK_KEY_FILTER } };
};

const saveSettings = (newSettings) => {
  try {
    const p = getSettingsFilePath();
    const dir = path.dirname(p);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(p, JSON.stringify(newSettings, null, 2), 'utf-8');
  } catch (e) {
    console.error('[Settings] 保存配置失败:', e);
  }
};

let appSettings = loadSettings();

// 应用开机自启 (支持最小化到托盘静默启动；仅打包后写入系统启动项，避免开发/测试污染注册表)
const applyAutoLaunch = (enable, minimizeToTray = false) => {
  try {
    if (!app.isPackaged) {
      console.log(`[AutoLaunch] 非打包模式跳过系统注册表写入: enable=${enable}, minimizeToTray=${minimizeToTray}`);
      return;
    }
    const args = buildAutoLaunchArgs(!!minimizeToTray);
    app.setLoginItemSettings({
      openAtLogin: !!enable,
      openAsHidden: !!minimizeToTray,
      name: APP_NAME,
      path: process.execPath,
      args,
    });
    console.log(`[AutoLaunch] 设置开机自启完成: enable=${enable}, minimizeToTray=${minimizeToTray}`);
  } catch (e) {
    console.error('[AutoLaunch] 设置开机自启失败:', e);
  }
};

// 聚焦并显示主窗口 (Windows 平台可靠置顶并呼出前台)
const showMainWindow = () => {
  if (!mainWindow) {
    createWindow();
    return;
  }
  try {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.setAlwaysOnTop(true);
    mainWindow.focus();
    mainWindow.setAlwaysOnTop(false);
  } catch (e) {
    console.error('[Window] 唤醒主窗口失败:', e);
  }
};

const OPENFLUX_WAKE_HOTKEY = 'CommandOrControl+Alt+Shift+F24';
let lastWakeHotkeyTs = 0;

function registerOpenFluxWakeHotkey() {
  if (!globalShortcut || typeof globalShortcut.register !== 'function') return false;
  try {
    if (globalShortcut.isRegistered(OPENFLUX_WAKE_HOTKEY)) {
      return true;
    }
    const ok = globalShortcut.register(OPENFLUX_WAKE_HOTKEY, () => {
      const now = Date.now();
      if (now - lastWakeHotkeyTs < 400) return;
      lastWakeHotkeyTs = now;
      showMainWindow();
    });
    if (!ok) {
      console.warn(`[Hotkey] 全局唤起热键注册失败: ${OPENFLUX_WAKE_HOTKEY}`);
    }
    return ok;
  } catch (e) {
    console.warn('[Hotkey] 全局唤起热键注册异常:', e?.message || e);
    return false;
  }
}

// 创建系统托盘与统一 OpenFlux Hub 主题右键菜单（安全容错，绝不阻断主窗口启动）
function createTray() {
  if (tray) return;

  try {
    const icoPath = path.join(__dirname, 'icon.ico');
    const pngPath = path.join(__dirname, 'icon.png');
    let trayIcon;
    if (process.platform === 'win32' && fs.existsSync(icoPath)) {
      trayIcon = nativeImage.createFromPath(icoPath);
    } else {
      trayIcon = nativeImage.createFromPath(pngPath);
    }

    if (trayIcon.isEmpty()) {
      const fallbackPath = path.join(__dirname, '../dist/icon.png');
      if (fs.existsSync(fallbackPath)) {
        trayIcon = nativeImage.createFromPath(fallbackPath);
      }
    }
    if (!trayIcon.isEmpty() && process.platform === 'win32') {
      trayIcon = trayIcon.resize({ width: 16, height: 16, quality: 'high' });
    }

    if (trayIcon.isEmpty()) {
      console.warn('[Tray] 托盘图标资源为空，跳过创建系统托盘');
      return;
    }

    const defaultTrayIcon = trayIcon;
    tray = new Tray(defaultTrayIcon);
    tray.setToolTip('OpenFlux Hub');

    let currentTrayDevices = [];
    let trayBatteryState = {
      pluginEnabled: false,
      showTaskbarBattery: true,
      refreshIntervalMin: 2,
      powerPaused: false,
      rgbSyncEnabled: false,
      pinnedDeviceKey: null,
      lowBatteryThreshold: 20,
      criticalBatteryThreshold: 10,
      notifyOnLowBattery: true,
    };

    let lastTrayIconSig = 'default';
    let lastTrayTooltip = 'OpenFlux Hub';

    const setTrayIconIfChanged = (sig, imageFactory) => {
      if (!tray || tray.isDestroyed() || sig === lastTrayIconSig) return;
      try {
        const img = typeof imageFactory === 'function' ? imageFactory() : defaultTrayIcon;
        tray.setImage(img && !img.isEmpty() ? img : defaultTrayIcon);
        lastTrayIconSig = sig;
      } catch {
        if (lastTrayIconSig !== 'default') {
          tray.setImage(defaultTrayIcon);
          lastTrayIconSig = 'default';
        }
      }
    };

    const setTrayTooltipIfChanged = (nextTip) => {
      if (!tray || tray.isDestroyed()) return;
      const safeTip = typeof nextTip === 'string' && nextTip ? nextTip : 'OpenFlux Hub';
      if (safeTip === lastTrayTooltip) return;
      tray.setToolTip(safeTip);
      lastTrayTooltip = safeTip;
    };

    const refreshTrayVisuals = () => {
      if (tray && !tray.isDestroyed()) {
        const shouldShowBadge =
          trayBatteryState.pluginEnabled === true &&
          trayBatteryState.showTaskbarBattery !== false;
        const primary = shouldShowBadge
          ? selectPrimaryBatteryDevice(currentTrayDevices, trayBatteryState.pinnedDeviceKey)
          : null;
        if (primary) {
          const chargingFlag = Boolean(primary.charging);
          const nextSig = `badge:${primary.batteryPercent}:${chargingFlag ? 1 : 0}`;
          setTrayIconIfChanged(nextSig, () => {
            const pngBuf = renderTrayBatteryPngBuffer({
              percent: primary.batteryPercent,
              charging: chargingFlag,
              size: 32,
            });
            const badgeImg = nativeImage.createFromBuffer(pngBuf, { scaleFactor: 2.0 });
            return badgeImg.isEmpty() ? defaultTrayIcon : badgeImg;
          });
          setTrayTooltipIfChanged(
            buildTrayBatteryTooltip(currentTrayDevices, trayBatteryState.pinnedDeviceKey)
          );
        } else {
          setTrayIconIfChanged('default', () => defaultTrayIcon);
          setTrayTooltipIfChanged(
            trayBatteryState.pluginEnabled
              ? buildTrayBatteryTooltip(currentTrayDevices, trayBatteryState.pinnedDeviceKey)
              : 'OpenFlux Hub'
          );
        }
      }

      const autoSwitchEnabled = Boolean(autoSwitchManager.getConfig()?.enabled);
      trayMenuManager?.updateState({
        language: appSettings.language || 'zh-CN',
        devices: currentTrayDevices,
        autoSwitchEnabled,
        batteryPluginEnabled: Boolean(trayBatteryState.pluginEnabled),
        showTaskbarBattery: trayBatteryState.showTaskbarBattery !== false,
        refreshIntervalMin: Number(trayBatteryState.refreshIntervalMin) || 2,
        powerPaused: Boolean(trayBatteryState.powerPaused),
        rgbSyncEnabled: Boolean(trayBatteryState.rgbSyncEnabled),
        pinnedDeviceKey: trayBatteryState.pinnedDeviceKey || null,
        lowBatteryThreshold: Number(trayBatteryState.lowBatteryThreshold) || 20,
        criticalBatteryThreshold: Number(trayBatteryState.criticalBatteryThreshold) || 10,
        notifyOnLowBattery: trayBatteryState.notifyOnLowBattery !== false,
      });
    };

    trayMenuManager = createTrayMenuManager({
      getTheme: () => currentOverlayThemePayload || appSettings.notifyTheme || 'light',
      onAction: (action, payload) => {
        if (action === 'open-main') {
          showMainWindow();
        } else if (action === 'open-device') {
          showMainWindow();
          mainWindow?.webContents.send('tray-show-device', payload || 'active');
        } else if (action === 'toggle-auto-switch') {
          const next = !autoSwitchManager.getConfig()?.enabled;
          autoSwitchManager.setEnabled(next);
          refreshTrayVisuals();
        } else if (action === 'refresh-battery') {
          mainWindow?.webContents.send('tray-battery:refresh-now');
        } else if (action === 'pin-battery-device') {
          const nextPin = typeof payload === 'string' && payload.trim() ? payload.trim() : null;
          trayBatteryState.pinnedDeviceKey = nextPin;
          refreshTrayVisuals();
          mainWindow?.webContents.send('tray-battery:pin-device', nextPin);
        } else if (action === 'open-battery-settings') {
          showMainWindow();
          mainWindow?.webContents.send('tray-open-section', 'general');
        } else if (action === 'open-notify-settings') {
          showMainWindow();
          mainWindow?.webContents.send('tray-open-section', 'notifications');
        } else if (action === 'open-rgb-low-battery') {
          showMainWindow();
          mainWindow?.webContents.send('tray-open-section', 'rgb-sync-scene');
        } else if (action === 'quit') {
          isQuitting = true;
          app.quit();
        }
      },
    });
    trayMenuManager.setTheme(currentOverlayThemePayload || appSettings.notifyTheme || 'light');

    refreshTrayMenu = () => refreshTrayVisuals();

    // 接收渲染进程同步的真实设备列表与电量状态
    ipcMain.on('update-tray-devices', (_event, devices) => {
      currentTrayDevices = Array.isArray(devices) ? devices : [];
      refreshTrayVisuals();
    });

    // 接收渲染进程同步的任务栏电量插件开关与刷新配置
    ipcMain.on('tray-battery:sync-config', (_event, cfg) => {
      if (cfg && typeof cfg === 'object') {
        trayBatteryState = {
          ...trayBatteryState,
          ...(typeof cfg.pluginEnabled === 'boolean' ? { pluginEnabled: cfg.pluginEnabled } : {}),
          ...(typeof cfg.showTaskbarBattery === 'boolean' ? { showTaskbarBattery: cfg.showTaskbarBattery } : {}),
          ...(Number.isFinite(Number(cfg.refreshIntervalMin)) ? { refreshIntervalMin: Number(cfg.refreshIntervalMin) } : {}),
          ...(typeof cfg.rgbSyncEnabled === 'boolean' ? { rgbSyncEnabled: cfg.rgbSyncEnabled } : {}),
          ...(cfg.pinnedDeviceKey !== undefined
            ? {
                pinnedDeviceKey:
                  typeof cfg.pinnedDeviceKey === 'string' && cfg.pinnedDeviceKey.trim()
                    ? cfg.pinnedDeviceKey.trim()
                    : null,
              }
            : {}),
          ...(Number.isFinite(Number(cfg.lowBatteryThreshold)) ? { lowBatteryThreshold: Number(cfg.lowBatteryThreshold) } : {}),
          ...(Number.isFinite(Number(cfg.criticalBatteryThreshold)) ? { criticalBatteryThreshold: Number(cfg.criticalBatteryThreshold) } : {}),
          ...(typeof cfg.notifyOnLowBattery === 'boolean' ? { notifyOnLowBattery: cfg.notifyOnLowBattery } : {}),
        };
        refreshTrayVisuals();
      }
    });

    // 休眠 / 锁屏时暂停电量轮询，唤醒 / 解锁后恢复并立即刷新一次
    if (powerMonitor && typeof powerMonitor.on === 'function') {
      const handlePause = () => {
        trayBatteryState.powerPaused = true;
        refreshTrayVisuals();
        mainWindow?.webContents.send('tray-battery:power-state', { paused: true });
      };
      const handleResume = () => {
        trayBatteryState.powerPaused = false;
        refreshTrayVisuals();
        mainWindow?.webContents.send('tray-battery:power-state', { paused: false });
      };
      powerMonitor.on('suspend', handlePause);
      powerMonitor.on('lock-screen', handlePause);
      powerMonitor.on('resume', handleResume);
      powerMonitor.on('unlock-screen', handleResume);
    }

    refreshTrayVisuals();

    // 右键弹出与 OpenFlux Hub 主题完全一致的自绘毛玻璃托盘菜单
    tray.on('right-click', () => {
      try {
        trayMenuManager?.showAt({
          trayBounds: tray.getBounds(),
          cursorPoint: screen.getCursorScreenPoint(),
        });
      } catch (err) {
        console.warn('[Tray] 显示自定义右键菜单失败:', err?.message || err);
      }
    });

    // 单击/双击托盘图标唤起主界面
    tray.on('click', () => {
      trayMenuManager?.hide();
      if (mainWindow && mainWindow.isVisible() && !mainWindow.isMinimized()) {
        mainWindow.focus();
      } else {
        showMainWindow();
      }
    });

    tray.on('double-click', () => {
      trayMenuManager?.hide();
      showMainWindow();
    });
  } catch (err) {
    console.error('[Tray] 创建系统托盘失败:', err);
    tray = null;
  }
}

function createWindow() {
  const icoPath = path.join(__dirname, 'icon.ico');
  const pngPath = path.join(__dirname, 'icon.png');
  const windowIcon = (process.platform === 'win32' && fs.existsSync(icoPath)) ? icoPath : pngPath;

  const primaryDisplay = typeof screen?.getPrimaryDisplay === 'function' ? screen.getPrimaryDisplay() : null;
  const initialBounds = computeInitialWindowBounds(primaryDisplay?.workAreaSize || primaryDisplay?.bounds);

  mainWindow = new BrowserWindow({
    title: APP_NAME,
    width: initialBounds.width,
    height: initialBounds.height,
    minWidth: initialBounds.minWidth,
    minHeight: initialBounds.minHeight,
    center: true,
    show: false, // 避免自启动最小化到托盘时主窗口闪现
    frame: false, // 现代无边框自绘标题栏
    titleBarStyle: 'hidden',
    backgroundColor: '#f8fafc',
    icon: windowIcon,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  if (process.platform === 'win32') {
    mainWindow.setIcon(windowIcon);
    if (typeof mainWindow.setAppDetails === 'function') {
      try {
        mainWindow.setAppDetails({
          appId: 'com.openflux.hub',
          appIconPath: process.execPath,
          appIconIndex: 0,
          relaunchCommand: `"${process.execPath}"`,
          relaunchDisplayName: APP_NAME,
        });
      } catch (e) {}
    }
  }

  // 关键：外部网页跳转一律强制调用操作系统默认浏览器打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && (url.startsWith('http:') || url.startsWith('https:'))) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url && (url.startsWith('http:') || url.startsWith('https:')) && !url.includes('localhost') && !url.includes('127.0.0.1')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // 黑名单排除的 VID（如尼尼克斯 SN61 等非星闪方案设备，VID 0xCAFE = 51966，彻底排除杜绝误连）
  const EXCLUDED_VIDS = [0xCAFE, 51966];
  const SPARKLINK_VIDS = [0x1CA6, 0x38A6, 0x1A86, 0x371C, 0x3806, 0x31E3, 7334];
  const NON_KEYBOARD_NAME_RE = /\b(mouse|trackpad|touchpad|headset|headphone|gamepad|joystick)\b|鼠标|耳机|手柄/i;

  const isMouseOrNonKeyboardHid = (d) => {
    if (!d || typeof d !== 'object') return true;
    if (EXCLUDED_VIDS.includes(d.vendorId)) return true;
    const cols = Array.isArray(d.collections) ? d.collections : [];
    const hasMouseCol = cols.some((c) => c.usagePage === 1 && c.usage === 2);
    const hasKeyboardCol = cols.some((c) => c.usagePage === 1 && c.usage === 6);
    const has0xffb0 = cols.some((c) => c.usagePage === 0xffb0);
    const isSparklinkVid = SPARKLINK_VIDS.includes(d.vendorId);
    if (hasMouseCol && !hasKeyboardCol && !has0xffb0) return true;
    if (NON_KEYBOARD_NAME_RE.test(d.productName || '') && !isSparklinkVid) return true;
    return false;
  };

  const selectSparklinkHidDevice = (deviceList) => {
    if (!Array.isArray(deviceList) || deviceList.length === 0) return '';
    const validDeviceList = deviceList.filter((d) => d && !EXCLUDED_VIDS.includes(d.vendorId));
    const keyboardCandidates = validDeviceList.filter((d) => !isMouseOrNonKeyboardHid(d));
    if (keyboardCandidates.length === 0) return '';

    const hasCol = (d, pred) => Array.isArray(d.collections) && d.collections.some(pred);
    const isSparklink = (d) => SPARKLINK_VIDS.includes(d.vendorId);

    // 1. 最高优：已知星闪 VID + 官方 0xFFB0 键盘通讯接口集合
    const sparklink0xffb0 = keyboardCandidates.find((d) => isSparklink(d) && hasCol(d, (c) => c.usagePage === 0xffb0));
    if (sparklink0xffb0) return sparklink0xffb0.deviceId;

    // 2. 已知星闪 VID + 0xff00~0xffff 厂商集合
    const sparklinkVendor = keyboardCandidates.find(
      (d) => isSparklink(d) && hasCol(d, (c) => c.usagePage >= 0xff00 && c.usagePage <= 0xffff)
    );
    if (sparklinkVendor) return sparklinkVendor.deviceId;

    // 3. 非鼠标的 0xFFB0 客制化键盘集合
    const custom0xffb0 = keyboardCandidates.find((d) => hasCol(d, (c) => c.usagePage === 0xffb0));
    if (custom0xffb0) return custom0xffb0.deviceId;

    // 4. 已知星闪 VID 键盘
    const sparklinkAny = keyboardCandidates.find((d) => isSparklink(d));
    if (sparklinkAny) return sparklinkAny.deviceId;

    // 5. 标准 HID 键盘集合 (usagePage === 1 && usage === 6)
    const stdKeyboard = keyboardCandidates.find((d) => hasCol(d, (c) => c.usagePage === 1 && c.usage === 6));
    if (stdKeyboard) return stdKeyboard.deviceId;

    // 6. 已过滤鼠标后的 0xff00~0xffff 厂商键盘集合
    const vendorKeyboard = keyboardCandidates.find((d) =>
      hasCol(d, (c) => c.usagePage >= 0xff00 && c.usagePage <= 0xffff)
    );
    if (vendorKeyboard) return vendorKeyboard.deviceId;

    return keyboardCandidates[0].deviceId || '';
  };

  let dynamicExtensionHidFilters = [];
  const nativeHidPolicyByExtension = new Map();
  let pendingHidSelectIntent = null;
  const isForbiddenSystemInputCollection = (c) =>
    c && c.usagePage === 0x0001 && (c.usage === 0x0002 || c.usage === 0x0006);

  const hasDynamicExtensionVendor = (vid) =>
    Number.isInteger(vid) &&
    Array.isArray(dynamicExtensionHidFilters) &&
    dynamicExtensionHidFilters.some((f) => f && f.vendorId === vid);

  const matchesDynamicExtensionFilter = (dev, customFilters = null) => {
    const filterList = Array.isArray(customFilters) ? customFilters : dynamicExtensionHidFilters;
    if (!dev || !Array.isArray(filterList) || filterList.length === 0) {
      return false;
    }
    const cols = Array.isArray(dev.collections) ? dev.collections : [];
    const hasNonSystemCollection = cols.length === 0 || cols.some((c) => !isForbiddenSystemInputCollection(c));
    if (!hasNonSystemCollection) return false;

    return filterList.some((f) => {
      if (!f || typeof f !== 'object') return false;
      if (!Number.isInteger(f.vendorId) && !Number.isInteger(f.usagePage)) return false;
      if (f.vendorId != null && dev.vendorId !== f.vendorId) return false;
      if (f.productId != null && dev.productId !== f.productId) return false;
      if (f.usagePage != null) {
        if (cols.length === 0) return true;
        const colHit = cols.some((c) => {
          if (!c || isForbiddenSystemInputCollection(c)) return false;
          if (c.usagePage !== f.usagePage) return false;
          if (f.usage != null && c.usage !== f.usage) return false;
          return true;
        });
        if (!colHit) return false;
      }
      return true;
    });
  };

  const selectHidDeviceForSession = (deviceList, intent) => {
    if (!Array.isArray(deviceList) || deviceList.length === 0) return '';
    const activeIntent = intent && (!intent.expiresAt || intent.expiresAt > Date.now()) ? intent : null;
    const excludeIds = new Set(Array.isArray(activeIntent?.excludeDeviceIds) ? activeIntent.excludeDeviceIds : []);
    const pool = deviceList.filter((d) => d && !EXCLUDED_VIDS.includes(d.vendorId) && !excludeIds.has(d.deviceId));
    if (pool.length === 0) return '';

    const hasCol = (d, pred) => Array.isArray(d.collections) && d.collections.some(pred);

    // 1. 显式定向授权意图（多品牌扩展自动/手动接入优先走精确控制接口，杜绝选到 MI_00 标准键盘口）
    if (activeIntent) {
      if (activeIntent.targetDeviceId) {
        const exactId = pool.find((d) => d.deviceId === activeIntent.targetDeviceId);
        if (exactId) return exactId.deviceId;
      }
      const intentCandidates = pool.filter((d) => {
        if (activeIntent.targetVid != null && d.vendorId !== activeIntent.targetVid) return false;
        if (activeIntent.targetPid != null && d.productId !== activeIntent.targetPid) return false;
        const cols = Array.isArray(d.collections) ? d.collections : [];
        if (cols.length > 0 && cols.every((c) => isForbiddenSystemInputCollection(c))) return false;
        if (activeIntent.targetUsagePage != null) {
          if (cols.length > 0) {
            const hit = cols.some(
              (c) =>
                !isForbiddenSystemInputCollection(c) &&
                c.usagePage === activeIntent.targetUsagePage &&
                (activeIntent.targetUsage == null || c.usage === activeIntent.targetUsage)
            );
            if (!hit) return false;
          }
        }
        return true;
      });
      if (intentCandidates.length > 0) {
        const exactExt = intentCandidates.find((d) => matchesDynamicExtensionFilter(d));
        return (exactExt || intentCandidates[0]).deviceId || '';
      }
      if (activeIntent.vendor && activeIntent.vendor !== 'any' && activeIntent.vendor !== 'sparklink') {
        return '';
      }
    }

    // 2. 无意图或星闪默认路径：先优先已知星闪 0xFFB0 / 厂商接口
    const sparklink0xffb0 = pool.find(
      (d) => SPARKLINK_VIDS.includes(d.vendorId) && hasCol(d, (c) => c.usagePage === 0xffb0)
    );
    if (sparklink0xffb0) return sparklink0xffb0.deviceId;

    // 3. 其次优先命中已启用扩展控制集合的设备（如迈从 GT 75 的 0x0001:0x0000 或 A5 V3 Ultra+ 的 0xFF01）
    const extControlMatch = pool.find((d) => matchesDynamicExtensionFilter(d));
    if (extControlMatch) return extControlMatch.deviceId;

    // 4. 回落原有星闪设备选择逻辑（显式跳过动态扩展 VID 的非控制口，防止选到迈从 MI_00 标准键盘口）
    const nonExtPool = pool.filter((d) => !hasDynamicExtensionVendor(d.vendorId));
    return selectSparklinkHidDevice(nonExtPool);
  };

  // 关键：优先按已启用扩展声明的动态白名单放行（兼容合法 0x0001:0x0000 键盘与鼠标通道），再兼容星闪既有逻辑
  mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission) => {
    const ALLOWED_PERMISSIONS = ['hid', 'serial', 'bluetooth', 'clipboard-sanitized-write', 'notifications', 'fullscreen'];
    return ALLOWED_PERMISSIONS.includes(permission);
  });

  mainWindow.webContents.session.setDevicePermissionHandler((details) => {
    if (!details) return false;
    if (details.deviceType === 'serial') {
      const port = details.device;
      if (!port) return false;
      if (port.vendorId != null && EXCLUDED_VIDS.includes(port.vendorId)) return false;
      return true;
    }
    if (details.deviceType === 'bluetooth') {
      return Boolean(details.device);
    }
    if (details.deviceType !== 'hid') return false;
    const dev = details.device;
    if (!dev) return false;
    if (EXCLUDED_VIDS.includes(dev.vendorId)) return false;
    if (matchesDynamicExtensionFilter(dev)) return true;
    // 若该 VID 已由已启用扩展托管，且集合列表已展开但未命中控制接口，则严禁落入下方 1:6 标准键盘兜底
    const cols = Array.isArray(dev.collections) ? dev.collections : [];
    if (hasDynamicExtensionVendor(dev.vendorId) && cols.length > 0 && !SPARKLINK_VIDS.includes(dev.vendorId)) {
      return false;
    }
    if (isMouseOrNonKeyboardHid(dev)) return false;
    if (SPARKLINK_VIDS.includes(dev.vendorId)) return true;
    if (cols.length === 0) return true;
    return cols.some(
      (c) =>
        c.usagePage === 0xffb0 ||
        (c.usagePage >= 0xff00 && c.usagePage <= 0xffff) ||
        (c.usagePage === 1 && c.usage === 6)
    );
  });

  let cachedScannedHidDevices = [];

  ipcMain.handle('hid:set-select-intent', async (_event, intent) => {
    if (!intent || typeof intent !== 'object') {
      pendingHidSelectIntent = null;
      return { ok: true };
    }
    const ttlMs = Number.isFinite(Number(intent.ttlMs))
      ? Math.max(500, Math.min(30000, Number(intent.ttlMs)))
      : 8000;
    pendingHidSelectIntent = {
      vendor: intent.vendor || 'any',
      targetDeviceId: intent.targetDeviceId || null,
      targetVid: intent.targetVid != null ? Number(intent.targetVid) : null,
      targetPid: intent.targetPid != null ? Number(intent.targetPid) : null,
      targetUsagePage: intent.targetUsagePage != null ? Number(intent.targetUsagePage) : null,
      targetUsage: intent.targetUsage != null ? Number(intent.targetUsage) : null,
      excludeDeviceIds: Array.isArray(intent.excludeDeviceIds) ? intent.excludeDeviceIds.slice() : [],
      expiresAt: Date.now() + ttlMs,
    };
    return { ok: true };
  });

  ipcMain.handle('hid:clear-select-intent', async () => {
    pendingHidSelectIntent = null;
    return { ok: true };
  });

  mainWindow.webContents.session.on('select-hid-device', (event, details, callback) => {
    event.preventDefault();
    if (details.deviceList && details.deviceList.length > 0) {
      const validDeviceList = details.deviceList.filter((d) => d && !EXCLUDED_VIDS.includes(d.vendorId));
      cachedScannedHidDevices = validDeviceList;
      mainWindow.webContents.send('hid-devices-scanned', validDeviceList);

      const intentToUse =
        pendingHidSelectIntent && pendingHidSelectIntent.expiresAt > Date.now()
          ? pendingHidSelectIntent
          : null;
      pendingHidSelectIntent = null;

      const selectedId = selectHidDeviceForSession(validDeviceList, intentToUse);
      callback(selectedId || '');
    } else {
      pendingHidSelectIntent = null;
      callback('');
    }
  });

  ipcMain.handle('get-scanned-hid-devices', async () => {
    return cachedScannedHidDevices;
  });

  // WebSerial 串口权限与选择桥接 (ZMK Studio 无线/分体客制化键盘支持)
  let pendingSerialSelectIntent = null;
  let cachedScannedSerialPorts = [];

  ipcMain.handle('serial:set-select-intent', async (_event, intent) => {
    if (!intent || typeof intent !== 'object') {
      pendingSerialSelectIntent = null;
      return { ok: true };
    }
    const ttlMs = Number.isFinite(Number(intent.ttlMs))
      ? Math.max(500, Math.min(30000, Number(intent.ttlMs)))
      : 8000;
    pendingSerialSelectIntent = {
      targetPortId: intent.targetPortId || null,
      targetVid: intent.targetVid != null ? Number(intent.targetVid) : null,
      targetPid: intent.targetPid != null ? Number(intent.targetPid) : null,
      expiresAt: Date.now() + ttlMs,
    };
    return { ok: true };
  });

  ipcMain.handle('serial:clear-select-intent', async () => {
    pendingSerialSelectIntent = null;
    return { ok: true };
  });

  ipcMain.handle('get-scanned-serial-ports', async () => {
    return cachedScannedSerialPorts;
  });

  mainWindow.webContents.session.on('select-serial-port', (event, portList, _webContents, callback) => {
    event.preventDefault();
    const safePorts = (Array.isArray(portList) ? portList : [])
      .filter((p) => p && (p.vendorId == null || !EXCLUDED_VIDS.includes(Number(p.vendorId))))
      .map((p) => ({
        portId: String(p.portId || ''),
        portName: String(p.portName || ''),
        displayName: String(p.displayName || p.portName || ''),
        vendorId: p.vendorId != null ? Number(p.vendorId) : null,
        productId: p.productId != null ? Number(p.productId) : null,
      }));
    cachedScannedSerialPorts = safePorts;
    try {
      mainWindow.webContents.send('serial-ports-scanned', safePorts);
    } catch {}

    const intent =
      pendingSerialSelectIntent && pendingSerialSelectIntent.expiresAt > Date.now()
        ? pendingSerialSelectIntent
        : null;
    pendingSerialSelectIntent = null;

    if (safePorts.length === 0) {
      callback('');
      return;
    }

    let picked = null;
    if (intent) {
      if (intent.targetPortId) {
        picked = safePorts.find((p) => p.portId === intent.targetPortId) || null;
      }
      if (!picked && intent.targetVid != null && intent.targetPid != null) {
        picked =
          safePorts.find((p) => p.vendorId === intent.targetVid && p.productId === intent.targetPid) ||
          null;
      }
      if (!picked && intent.targetVid != null) {
        picked = safePorts.find((p) => p.vendorId === intent.targetVid) || null;
      }
    }
    if (!picked) {
      picked = safePorts.find((p) => p.vendorId != null && p.productId != null) || safePorts[0];
    }
    callback(picked ? picked.portId : '');
  });

  // Web Bluetooth BLE GATT 权限与选择桥接 (ZMK-C 无线免插线直连支持)
  let pendingBleSelectIntent = null;
  let cachedScannedBleDevices = [];

  ipcMain.handle('ble:set-select-intent', async (_event, intent) => {
    if (!intent || typeof intent !== 'object') {
      pendingBleSelectIntent = null;
      return { ok: true };
    }
    const ttlMs = Number.isFinite(Number(intent.ttlMs))
      ? Math.max(500, Math.min(30000, Number(intent.ttlMs)))
      : 10000;
    pendingBleSelectIntent = {
      targetDeviceId: intent.targetDeviceId || null,
      targetName: intent.targetName ? String(intent.targetName).toLowerCase() : null,
      expiresAt: Date.now() + ttlMs,
    };
    return { ok: true };
  });

  ipcMain.handle('ble:clear-select-intent', async () => {
    pendingBleSelectIntent = null;
    return { ok: true };
  });

  ipcMain.handle('get-scanned-ble-devices', async () => {
    return cachedScannedBleDevices;
  });

  mainWindow.webContents.on('select-bluetooth-device', (event, deviceList, callback) => {
    event.preventDefault();
    const safeDevices = (Array.isArray(deviceList) ? deviceList : [])
      .filter((d) => d && d.deviceId)
      .map((d) => ({
        deviceId: String(d.deviceId),
        deviceName: String(d.deviceName || ''),
      }));
    cachedScannedBleDevices = safeDevices;
    try {
      mainWindow.webContents.send('ble-devices-scanned', safeDevices);
    } catch {}

    if (safeDevices.length === 0) return;

    const intent =
      pendingBleSelectIntent && pendingBleSelectIntent.expiresAt > Date.now()
        ? pendingBleSelectIntent
        : null;

    let picked = null;
    if (intent) {
      if (intent.targetDeviceId) {
        picked = safeDevices.find((d) => d.deviceId === intent.targetDeviceId) || null;
      }
      if (!picked && intent.targetName) {
        picked = safeDevices.find((d) => d.deviceName.toLowerCase().includes(intent.targetName)) || null;
      }
    }
    if (!picked && !intent) {
      picked = safeDevices.find((d) => d.deviceName && !/^unknown/i.test(d.deviceName)) || safeDevices[0];
    }
    if (picked) {
      pendingBleSelectIntent = null;
      callback(picked.deviceId);
    }
  });

  ipcMain.handle('ext:sync-hid-filters', async (_event, filters = []) => {
    const safeList = Array.isArray(filters)
      ? filters
          .filter((f) => f && typeof f === 'object')
          .map((f) => ({
            ...(f.vendorId != null && Number.isInteger(Number(f.vendorId)) ? { vendorId: Number(f.vendorId) } : {}),
            ...(f.productId != null && Number.isInteger(Number(f.productId)) ? { productId: Number(f.productId) } : {}),
            ...(f.usagePage != null && Number.isInteger(Number(f.usagePage)) ? { usagePage: Number(f.usagePage) } : {}),
            ...(f.usage != null && Number.isInteger(Number(f.usage)) ? { usage: Number(f.usage) } : {}),
          }))
          .filter((f) => Number.isInteger(f.vendorId) || Number.isInteger(f.usagePage))
          .filter((f) => !(f.usagePage === 0x0001 && (f.usage === 0x0002 || f.usage === 0x0006)))
      : [];
    dynamicExtensionHidFilters = safeList;
    return { success: true, count: safeList.length };
  });

  const sanitizeExactNativeHidFilter = (f) => {
    if (!f || typeof f !== 'object') return null;
    const vid = Number(f.vendorId);
    const pid = Number(f.productId);
    if (!Number.isInteger(vid) || vid <= 0 || vid > 0xffff) return null;
    if (!Number.isInteger(pid) || pid <= 0 || pid > 0xffff) return null;
    const clean = { vendorId: vid, productId: pid };
    if (f.usagePage != null) {
      const up = Number(f.usagePage);
      if (!Number.isInteger(up) || up < 0 || up > 0xffff) return null;
      clean.usagePage = up;
    }
    if (f.usage != null) {
      const u = Number(f.usage);
      if (!Number.isInteger(u) || u < 0 || u > 0xffff) return null;
      clean.usage = u;
    }
    if (f.interfaceNumber != null) {
      const mi = Number(f.interfaceNumber);
      if (!Number.isInteger(mi) || mi < 0 || mi > 255) return null;
      clean.interfaceNumber = mi;
    }
    return clean;
  };

  globalThis.__openfluxGetNativeHidPolicy = (extensionId) => {
    if (typeof extensionId !== 'string' || !extensionId.trim()) return null;
    const list = nativeHidPolicyByExtension.get(extensionId.trim());
    return Array.isArray(list) && list.length > 0 ? list : null;
  };

  globalThis.__openfluxSanitizeNativeHidFilter = sanitizeExactNativeHidFilter;

  ipcMain.handle('ext:sync-native-hid-policies', async (_event, policies = []) => {
    nativeHidPolicyByExtension.clear();
    if (Array.isArray(policies)) {
      for (const entry of policies) {
        if (!entry || typeof entry.extensionId !== 'string' || !entry.extensionId.trim()) continue;
        const cleanFilters = (Array.isArray(entry.nativeHidFilters) ? entry.nativeHidFilters : [])
          .map(sanitizeExactNativeHidFilter)
          .filter(Boolean);
        if (cleanFilters.length > 0) {
          nativeHidPolicyByExtension.set(entry.extensionId.trim(), cleanFilters);
        }
      }
    }
    return { success: true, count: nativeHidPolicyByExtension.size };
  });

  // ===================== 后台深度省资源优化（隐藏/最小化暂停 GPU 与回收工作集内存） =====================
  let deepSleepTimer = null;
  let currentBgState = { hidden: false, deepSleep: false };

  const emitBackgroundState = (nextState) => {
    if (
      currentBgState.hidden === nextState.hidden &&
      currentBgState.deepSleep === nextState.deepSleep
    ) {
      return;
    }
    currentBgState = nextState;
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
      try {
        mainWindow.webContents.send('app-background-state', nextState);
      } catch {}
    }
  };

  const enterBackgroundSleep = () => {
    emitBackgroundState({ hidden: true, deepSleep: false });
    if (deepSleepTimer) return;
    deepSleepTimer = setTimeout(() => {
      deepSleepTimer = null;
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const stillHidden = !mainWindow.isVisible() || mainWindow.isMinimized();
      if (!stillHidden) return;
      try {
        mainWindow.webContents.setBackgroundThrottling(true);
      } catch {}
      emitBackgroundState({ hidden: true, deepSleep: true });
      nativeDaemonManager?.setWindowVisible?.(false);
      nativeDaemonManager?.setHeadlessLighting?.(true)?.catch?.(() => {});
      autoSwitchManager.trimElectronWorkingSets().catch(() => {});
    }, 3000);
  };

  const exitBackgroundSleep = () => {
    if (deepSleepTimer) {
      clearTimeout(deepSleepTimer);
      deepSleepTimer = null;
    }
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isVisible() || mainWindow.isMinimized()) return;
    try {
      mainWindow.webContents.setBackgroundThrottling(false);
    } catch {}
    nativeDaemonManager?.setHeadlessLighting?.(false)?.catch?.(() => {});
    nativeDaemonManager?.setWindowVisible?.(true);
    emitBackgroundState({ hidden: false, deepSleep: false });
  };

  mainWindow.on('hide', enterBackgroundSleep);
  mainWindow.on('minimize', enterBackgroundSleep);
  mainWindow.on('show', exitBackgroundSleep);
  mainWindow.on('restore', exitBackgroundSleep);
  mainWindow.on('closed', () => {
    if (deepSleepTimer) {
      clearTimeout(deepSleepTimer);
      deepSleepTimer = null;
    }
  });

  // 拦截窗口关闭事件：根据用户“关闭面板时”常规设置决定是隐藏至托盘还是退出
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      if (appSettings.closeAction === 'tray') {
        event.preventDefault();
        mainWindow.hide();
        return false;
      }
    }
  });

  // ===================== 真实响应式布局（禁止随窗口放大强行等比缩放） =====================
  // 保持 1:1 组件物理尺寸，由 CSS 断点与弹性布局扩展可用空间；
  // 仅保留用户在「设置 -> 外观」中主动配置的手动界面缩放比例。
  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window-maximize-change', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window-maximize-change', false);
  });

  // 窗口控制 IPC
  ipcMain.on('window-minimize', () => mainWindow?.minimize());
  ipcMain.on('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
  ipcMain.on('window-close', () => {
    if (appSettings.closeAction === 'tray') {
      mainWindow?.hide();
    } else {
      isQuitting = true;
      mainWindow?.close();
    }
  });

  // 退出应用 IPC（拒绝免责声明或彻底退出）
  ipcMain.on('quit-app', () => {
    isQuitting = true;
    app.quit();
  });
  ipcMain.handle('quit-app', async () => {
    isQuitting = true;
    app.quit();
    return { success: true };
  });

  // 获取生效版本信息（支持读取打包或安装包中写入的 build-info.json）
  const getEffectiveBuildInfo = () => {
    try {
      const buildInfoPath = path.join(app.getAppPath(), 'build-info.json');
      if (fs.existsSync(buildInfoPath)) {
        return JSON.parse(fs.readFileSync(buildInfoPath, 'utf-8'));
      }
    } catch (e) {}
    try {
      const resourcesInfoPath = path.join(process.resourcesPath || '', 'build-info.json');
      if (fs.existsSync(resourcesInfoPath)) {
        return JSON.parse(fs.readFileSync(resourcesInfoPath, 'utf-8'));
      }
    } catch (e) {}
    return null;
  };

  const getEffectiveAppVersion = () => {
    const info = getEffectiveBuildInfo();
    if (info && info.version) return info.version;
    return app.getVersion();
  };

  // 获取当前软件版本号与渠道判定
  ipcMain.handle('get-app-version', async () => {
    const buildInfo = getEffectiveBuildInfo();
    const version = (buildInfo && buildInfo.version) ? buildInfo.version : app.getVersion();
    const channel = (buildInfo && buildInfo.channel) ? buildInfo.channel : (/beta|alpha|rc/i.test(version) ? 'beta' : 'release');
    const isBeta = channel === 'beta' || /beta|alpha|rc/i.test(version);
    return {
      version,
      channel: isBeta ? 'beta' : 'release',
      isBeta,
      buildTimeCode: buildInfo?.buildTimeCode || '',
      buildDate: buildInfo?.buildDate || ''
    };
  });

  // ===================== 免责声明与首次安装/大版本更新状态 IPC =====================
  const getDisclaimerRecordPath = () => {
    const userDataDir = app.getPath('userData');
    return path.join(userDataDir, 'disclaimer-record.json');
  };

  const getAppInstallSignature = () => {
    try {
      const targetFile = app.isPackaged ? process.execPath : path.join(__dirname, '..', 'package.json');
      if (fs.existsSync(targetFile)) {
        const st = fs.statSync(targetFile);
        return `${Math.round(st.ctimeMs || 0)}_${Math.round(st.mtimeMs || 0)}_${st.size || 0}`;
      }
    } catch (e) {
      console.error('[Disclaimer] 获取安装指纹失败:', e);
    }
    return 'dev-sig';
  };

  ipcMain.handle('get-disclaimer-status', async () => {
    try {
      const version = getEffectiveAppVersion();
      const isBeta = /beta|alpha|rc/i.test(version);
      const channel = isBeta ? 'beta' : 'release';
      const currentSignature = getAppInstallSignature();
      const filePath = getDisclaimerRecordPath();

      if (!fs.existsSync(filePath)) {
        return { accepted: false, version, channel, isBeta, reason: 'no_record' };
      }

      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      // 必须版本完全匹配，且安装指纹完全匹配（保证重新安装或更新大版本时必定重新弹出）
      const versionMatched = data.version === version;
      const signatureMatched = data.signature === currentSignature;

      if (data.accepted && versionMatched && signatureMatched) {
        return { accepted: true, version, channel, isBeta };
      }
      return { accepted: false, version, channel, isBeta, reason: !versionMatched ? 'version_mismatch' : 'reinstalled' };
    } catch (e) {
      console.error('[Disclaimer] 读取免责协议状态失败:', e);
      const ver = getEffectiveAppVersion();
      return { accepted: false, version: ver, isBeta: /beta|alpha|rc/i.test(ver) };
    }
  });

  ipcMain.handle('set-disclaimer-accepted', async (event, payload) => {
    try {
      const version = getEffectiveAppVersion();
      const isBeta = /beta|alpha|rc/i.test(version);
      const channel = isBeta ? 'beta' : 'release';
      const currentSignature = getAppInstallSignature();
      const filePath = getDisclaimerRecordPath();
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const record = {
        accepted: true,
        version,
        channel,
        signature: currentSignature,
        acceptedAt: new Date().toISOString(),
        ...(payload || {})
      };
      fs.writeFileSync(filePath, JSON.stringify(record, null, 2), 'utf-8');
      return { success: true, record };
    } catch (e) {
      console.error('[Disclaimer] 保存免责协议状态失败:', e);
      return { success: false, error: e.message };
    }
  });

  // ===================== 全局常规设置 IPC =====================
  ipcMain.handle('get-app-settings', async () => {
    return appSettings;
  });

  const handleSyncAppSettings = async (event, newSettings) => {
    appSettings = {
      ...appSettings,
      ...(newSettings || {}),
      notifyLockKeyFilter: normalizeLockKeyFilter(
        newSettings?.notifyLockKeyFilter !== undefined
          ? newSettings.notifyLockKeyFilter
          : appSettings.notifyLockKeyFilter
      ),
      notifyFullscreenAvoidance:
        (newSettings?.notifyFullscreenAvoidance ?? appSettings.notifyFullscreenAvoidance) === 'all'
          ? 'all'
          : 'exclusive',
    };
    saveSettings(appSettings);
    if (newSettings && (newSettings.autoLaunch !== undefined || newSettings.launchMinimizeToTray !== undefined)) {
      applyAutoLaunch(!!appSettings.autoLaunch, !!appSettings.launchMinimizeToTray);
    }
    if (newSettings && newSettings.notifyTheme) {
      currentOverlayThemePayload = newSettings.notifyTheme;
      notificationOverlay?.setTheme(newSettings.notifyTheme);
      trayMenuManager?.setTheme(newSettings.notifyTheme);
    }
    if (newSettings && typeof newSettings.language === 'string' && newSettings.language) {
      trayMenuManager?.updateState({ language: newSettings.language });
    }
    autoSwitchManager.setLockKeyWatchEnabled(Boolean(appSettings.notifyLockKeys));
    return { success: true, settings: appSettings };
  };

  ipcMain.handle('sync-app-settings', handleSyncAppSettings);
  ipcMain.handle('save-app-settings', handleSyncAppSettings);

  // ===================== USB 3.0 / 16K / 32K 双品牌专用驱动支持 =====================
  const BUNDLED_DRIVER_PACKAGES = {
    sparklink: {
      id: 'sparklink',
      label: '星闪 16K/32K USB 3.0 专用驱动',
      fileName: 'EnhanceHidUSB_V140.exe',
      aliases: ['EnhanceHidUSB_V140.exe', 'EnhanceHidUSB.exe'],
      prefix: 'enhancehidusb',
    },
    mchose: {
      id: 'mchose',
      label: '迈从 16K USB 3.0 专用驱动',
      fileName: '16k-USB3.0.exe',
      aliases: ['16k-USB3.0.exe', 'Mchose_16K_USB3.exe'],
      prefix: '16k-usb3',
    },
  };

  const resolveDriverSpec = (brand = 'sparklink') => {
    const key = String(brand || 'sparklink').toLowerCase();
    if (key.includes('mchose') || key.includes('mc')) return BUNDLED_DRIVER_PACKAGES.mchose;
    return BUNDLED_DRIVER_PACKAGES.sparklink;
  };

  const ensureExecutableDriverPath = (sourcePath, fileName) => {
    if (!sourcePath) return null;
    // Windows 无法直接从 app.asar 虚拟文件系统内执行 .exe，自动释放到 userData/drivers 后拉起
    if (String(sourcePath).toLowerCase().includes('.asar')) {
      try {
        const cacheDir = path.join(app.getPath('userData'), 'drivers');
        if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
        const targetPath = path.join(cacheDir, fileName || path.basename(sourcePath));
        const srcBuf = fs.readFileSync(sourcePath);
        let needCopy = true;
        if (fs.existsSync(targetPath)) {
          try {
            if (fs.statSync(targetPath).size === srcBuf.length) needCopy = false;
          } catch {}
        }
        if (needCopy) {
          fs.writeFileSync(targetPath, srcBuf);
        }
        return targetPath;
      } catch (extractErr) {
        console.warn('[Driver] 从 asar 提取本地驱动安装包失败:', extractErr?.message || extractErr);
      }
    }
    return sourcePath;
  };

  const findLocalDriverInstaller = (brand = 'sparklink') => {
    const spec = resolveDriverSpec(brand);
    const baseDirs = [
      process.resourcesPath ? path.join(process.resourcesPath, 'drivers') : null,
      path.resolve(app.getAppPath(), 'dist', 'exe'),
      path.resolve(app.getAppPath(), 'public', 'exe'),
      path.resolve(process.cwd(), 'public', 'exe'),
      path.resolve(process.cwd(), 'dist', 'exe'),
      path.resolve(process.cwd()),
      path.resolve(process.cwd(), '..'),
      path.resolve(app.getAppPath()),
      path.resolve(app.getAppPath(), '..'),
      path.resolve(app.getAppPath(), '..', '..'),
      'd:\\desk\\星闪悦动驱动',
      path.join(app.getPath('downloads')),
      path.join(app.getPath('desktop')),
    ].filter(Boolean);

    for (const dir of baseDirs) {
      for (const alias of spec.aliases) {
        const candidate = path.join(dir, alias);
        try {
          if (fs.existsSync(candidate)) {
            return ensureExecutableDriverPath(candidate, spec.fileName);
          }
        } catch {}
      }
    }

    for (const dir of baseDirs) {
      try {
        if (fs.existsSync(dir)) {
          const files = fs.readdirSync(dir);
          const found = files.find(
            (f) => f.toLowerCase().startsWith(spec.prefix) && f.toLowerCase().endsWith('.exe')
          );
          if (found) {
            return ensureExecutableDriverPath(path.join(dir, found), spec.fileName);
          }
        }
      } catch {}
    }
    return null;
  };

  const launchDriverInstallerByBrand = async (brand = 'sparklink', customPath = null) => {
    const { shell } = require('electron');
    const { spawn } = require('child_process');
    const spec = resolveDriverSpec(brand);
    const rawPath = customPath || findLocalDriverInstaller(spec.id);
    const targetPath = ensureExecutableDriverPath(rawPath, spec.fileName);
    if (!targetPath) {
      return {
        ok: false,
        success: false,
        brand: spec.id,
        error: `未找到内置 ${spec.fileName} 安装包`,
        message: `未找到 ${spec.fileName} 安装包，请检查本地驱动库或手动下载`,
      };
    }
    try {
      const openRes = await shell.openPath(targetPath);
      if (!openRes) {
        return {
          ok: true,
          success: true,
          brand: spec.id,
          path: targetPath,
          message: `已启动 ${spec.label} (${spec.fileName})，请按提示完成安装并在安装后重新插拔设备`,
        };
      }
      spawn(targetPath, [], { detached: true, stdio: 'ignore' }).unref();
      return {
        ok: true,
        success: true,
        brand: spec.id,
        path: targetPath,
        message: `已启动 ${spec.label} (${spec.fileName})，请按提示完成安装并在安装后重新插拔设备`,
      };
    } catch (err) {
      return {
        ok: false,
        success: false,
        brand: spec.id,
        error: err?.message || '启动失败',
        message: `启动失败: ${err?.message || '未知错误'}`,
      };
    }
  };

  const isSystemDriverInstalled = () => {
    const driverFiles = [
      'C:\\Windows\\System32\\drivers\\HIDUSB3A64.sys',
      'C:\\Windows\\System32\\drivers\\HidUSB3.sys',
      'C:\\Windows\\System32\\drivers\\HidUSB3M64.sys',
    ];
    return driverFiles.some(f => {
      try { return fs.existsSync(f); } catch (e) { return false; }
    });
  };

  ipcMain.handle('check-usb3-driver', async (event, brand = 'sparklink') => {
    const localDriverPath = findLocalDriverInstaller(brand);
    const systemDriverInstalled = isSystemDriverInstalled();
    return {
      brand: resolveDriverSpec(brand).id,
      localDriverFound: !!localDriverPath,
      localDriverPath,
      systemDriverInstalled,
    };
  });

  ipcMain.handle('install-usb3-driver', async (event, arg) => {
    if (arg && typeof arg === 'object') {
      return launchDriverInstallerByBrand(arg.brand || 'sparklink', arg.customPath || null);
    }
    return launchDriverInstallerByBrand('sparklink', typeof arg === 'string' ? arg : null);
  });

  ipcMain.handle('launch-mchose-high-rate-driver', async () => {
    return launchDriverInstallerByBrand('mchose', null);
  });

  ipcMain.handle('select-driver-file', async () => {
    const { dialog } = require('electron');
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择 EnhanceHidUSB 驱动安装包',
      filters: [{ name: '可执行文件 (*.exe)', extensions: ['exe'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths.length) {
      return { canceled: true };
    }
    const chosenPath = res.filePaths[0];
    return { canceled: false, path: chosenPath };
  });

  ipcMain.handle('open-external-url', async (event, url) => {
    const { shell } = require('electron');
    if (url) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('select-json-file', async () => {
    const { dialog } = require('electron');
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择适配数据文件或离线库包',
      filters: [{ name: 'JSON 数据包 (*.json)', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || !res.filePaths.length) {
      return { canceled: true };
    }
    const chosenPath = res.filePaths[0];
    try {
      const content = fs.readFileSync(chosenPath, 'utf-8');
      return { canceled: false, path: chosenPath, content };
    } catch (err) {
      return { canceled: false, path: chosenPath, error: err.message };
    }
  });

  // 设备数据库文件存储路径与自动化读写
  const getDeviceDbPath = () => {
    return path.join(app.getPath('userData'), 'device_db.json');
  };

  ipcMain.handle('save-device-database', async (event, dbData) => {
    try {
      const p = getDeviceDbPath();
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(p, JSON.stringify(dbData, null, 2), 'utf-8');

      // 同步落盘到 device_database 独立文件目录
      const targetDirs = [
        path.join(dir, 'device_database'),
        path.join(path.dirname(process.execPath), 'device_database'),
        path.join(process.cwd(), 'device_database'),
      ];

      const profiles = dbData.profiles || (Array.isArray(dbData) ? dbData : []);
      targetDirs.forEach((dbFolder) => {
        try {
          if (!fs.existsSync(dbFolder)) fs.mkdirSync(dbFolder, { recursive: true });

          // 建立「现有文件 → VID:PID」索引（一次性 readdir，避免每台设备都扫目录）
          // 文件名是「品牌_型号_VID_PID.json」，品牌/型号文案一变就会生成新文件，
          // 旧实现只清理一个写死的占位名，导致同一键盘越积越多份配置文件。
          const existingByKey = new Map(); // "vid:pid" -> [fileName...]
          try {
            fs.readdirSync(dbFolder).forEach((f) => {
              const m = f.match(/_(0x[0-9a-f]+)_(0x[0-9a-f]+)\.json$/i);
              if (!m) return;
              const key = `${parseInt(m[1], 16)}:${parseInt(m[2], 16)}`;
              if (!existingByKey.has(key)) existingByKey.set(key, []);
              existingByKey.get(key).push(f);
            });
          } catch (e) {}

          const aliveKeys = new Set();

          profiles.forEach((item) => {
            const vidNum = Number(item.vendorId || item.hardwareFingerprint?.vendorIdDec || item.deviceProfile?.vendorId || 0x1ca6);
            const pidNum = Number(item.productId || item.hardwareFingerprint?.productIdDec || item.deviceProfile?.productId || 0x1c24);
            const vHex = (item.hardwareFingerprint?.vendorIdHex || ('0x' + vidNum.toString(16).padStart(4, '0'))).toUpperCase();
            const pHex = (item.hardwareFingerprint?.productIdHex || ('0x' + pidNum.toString(16).padStart(4, '0'))).toUpperCase();
            const brand = (item.hardwareFingerprint?.brandName || item.deviceProfile?.brand || item.brand || '客制化').replace(/[\\/:*?"<>|\s]/g, '_');
            const model = (item.deviceProfile?.model || item.model || item.shortName || '键盘').replace(/[\\/:*?"<>|\s]/g, '_');
            const fname = `${brand}_${model}_${vHex}_${pHex}.json`;
            const key = `${vidNum}:${pidNum}`;
            aliveKeys.add(key);

            // 先删掉同 VID:PID 的所有历史文件，只保留本次写出的这份
            const stale = existingByKey.get(key) || [];
            stale.forEach((oldName) => {
              if (oldName === fname) return;
              try { fs.unlinkSync(path.join(dbFolder, oldName)); } catch (e) {}
            });

            fs.writeFileSync(path.join(dbFolder, fname), JSON.stringify(item, null, 2), 'utf-8');
            existingByKey.set(key, [fname]);
          });

          // 终极清理：数据库里已经不存在的设备，其单设备文件一并删除，
          // 否则「删除设备」后只要再把目录打包分发，已删设备就会复活。
          existingByKey.forEach((files, key) => {
            if (aliveKeys.has(key)) return;
            files.forEach((oldName) => {
              try { fs.unlinkSync(path.join(dbFolder, oldName)); } catch (e) {}
            });
          });
        } catch (err) {}
      });

      return { success: true, path: p, count: profiles.length };
    } catch (e) {
      console.error('[DeviceDB] 保存数据库文件失败:', e);
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('save-device-database-bundle', async (event, payload) => {
    try {
      const { fullDb, filesMap, zipBuffer, defaultFileName } = payload || {};

      // 如果传了 defaultFileName，说明前端想要保存集合包文件到用户指定位置 (导出)
      if (defaultFileName && zipBuffer) {
        const { dialog } = require('electron');
        const res = await dialog.showSaveDialog(mainWindow, {
          title: '导出星闪全量外设数据库集合包',
          defaultPath: defaultFileName,
          filters: [
            { name: '星闪外设数据库集合包 (*.spkdb)', extensions: ['spkdb'] },
            { name: 'ZIP 压缩文件 (*.zip)', extensions: ['zip'] },
          ],
        });
        if (res.canceled || !res.filePath) return { canceled: true };

        const targetFile = res.filePath;
        fs.writeFileSync(targetFile, Buffer.from(zipBuffer));
        return { canceled: false, filePath: targetFile, fileName: path.basename(targetFile) };
      }

      // 如果是导入持久化，写入物理磁盘
      const targetDirs = [
        app.getPath('userData'),
        path.dirname(process.execPath),
        path.join(process.env.APPDATA || '', 'AstraFlux-HUB'),
      ];

      targetDirs.forEach((dir) => {
        if (!dir) return;
        try {
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

          if (fullDb) {
            fs.writeFileSync(path.join(dir, 'device_db.json'), JSON.stringify(fullDb, null, 2), 'utf-8');
          }

          if (filesMap && typeof filesMap === 'object') {
            const dbFolder = path.join(dir, 'device_database');
            if (!fs.existsSync(dbFolder)) fs.mkdirSync(dbFolder, { recursive: true });
            Object.keys(filesMap).forEach((fname) => {
              fs.writeFileSync(path.join(dbFolder, fname), filesMap[fname], 'utf-8');
            });
          }

          if (zipBuffer) {
            fs.writeFileSync(path.join(dir, 'device_db.spkdb'), Buffer.from(zipBuffer));
          }
        } catch (e) {
          console.warn('[DeviceDB] 持久化到目录失败:', dir, e.message);
        }
      });

      return { success: true };
    } catch (err) {
      console.error('[DeviceDB] 保存集合包发生异常:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('load-device-database', async () => {
    try {
      const folderCandidates = [
        path.join(path.dirname(process.execPath), 'device_database'),
        path.join(process.cwd(), 'device_database'),
        path.join(app.getAppPath(), '..', 'device_database'),
        path.join(app.getPath('userData'), 'device_database'),
      ];

      const loadedFromFolder = [];
      let foundFolder = null;
      // 过滤电竞鼠标（当前阶段专注于键盘驱动，避免干扰数据库）
      const isItemMouse = (item) => {
        if (!item) return false;
        const vid = item.hardwareFingerprint?.vendorIdDec || item.vendorId || item.deviceProfile?.vendorId;
        const pid = item.hardwareFingerprint?.productIdDec || item.productId || item.deviceProfile?.productId;
        if (vid === 15523 || vid === 0x3CA3) return true;
        if (vid === 6493 && (pid === 4152 || pid === 4153)) return true;
        const type = (item.deviceProfile?.type || item.type || '').toLowerCase();
        const driver = (item.deviceProfile?.driver || item.driver || '').toLowerCase();
        const name = (item.deviceProfile?.name || item.name || item.hardwareFingerprint?.productName || '').toLowerCase();
        const brand = (item.hardwareFingerprint?.brandName || item.deviceProfile?.brand || item.brand || '').toLowerCase();
        const model = (item.deviceProfile?.model || item.model || '').toLowerCase();
        const targetId = item.hardwareFingerprint?.targetId !== undefined ? item.hardwareFingerprint?.targetId : item.targetId;
        return (
          type === 'mouse' ||
          driver === 'mouse' ||
          (targetId !== null && targetId !== undefined) ||
          name.includes('mouse') ||
          name.includes('鼠标') ||
          brand.includes('(mouse)') ||
          brand.includes('鼠标') ||
          model.includes('mouse') ||
          model.includes('鼠标')
        );
      };

      for (const dir of folderCandidates) {
        if (fs.existsSync(dir)) {
          const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
          if (files.length > 0) {
            foundFolder = dir;
            for (const f of files) {
              try {
                const text = fs.readFileSync(path.join(dir, f), 'utf-8');
                const parsed = JSON.parse(text);
                if (parsed && (parsed.meta || parsed.hardwareFingerprint || parsed.deviceProfile)) {
                  if (!isItemMouse(parsed)) {
                    loadedFromFolder.push(parsed);
                  }
                }
              } catch (err) {
                console.error('[DeviceDB] 解析单文件失败:', f, err);
              }
            }
            if (loadedFromFolder.length > 0) break;
          }
        }
      }

      const fileCandidates = [
        getDeviceDbPath(),
        path.join(path.dirname(process.execPath), 'device_db.json'),
        path.join(process.cwd(), 'device_db.json'),
        path.join(app.getAppPath(), '..', 'device_db.json'),
      ];

      let fileData = null;
      let foundFile = null;
      for (const p of fileCandidates) {
        if (fs.existsSync(p)) {
          try {
            const content = fs.readFileSync(p, 'utf-8');
            fileData = JSON.parse(content);
            foundFile = p;
            break;
          } catch (e) {
            console.error('[DeviceDB] 读取单一数据库失败:', p, e);
          }
        }
      }

      // 合并策略：双向汇聚。具名具体型号绝对优先，杜绝通用占位符覆盖
      const isItemGeneric = (item) => {
        if (!item) return true;
        const name = (item.deviceProfile?.name || item.name || item.hardwareFingerprint?.productName || '').trim();
        const brand = (item.hardwareFingerprint?.brandName || item.deviceProfile?.brand || item.brand || '').trim();
        return (name === '极速星闪键盘' || name === '星闪键盘' || name === '' || name.includes('未命名')) &&
               (brand === '星闪外设' || brand === '星闪悦动' || brand === '');
      };

      if (loadedFromFolder.length > 0) {
        const mergedMap = new Map();
        if (fileData?.profiles && Array.isArray(fileData.profiles)) {
          fileData.profiles.forEach(item => {
            if (isItemMouse(item)) return;
            const vid = item.hardwareFingerprint?.vendorIdDec || item.vendorId || item.deviceProfile?.vendorId;
            const pid = item.hardwareFingerprint?.productIdDec || item.productId || item.deviceProfile?.productId;
            if (vid && pid) mergedMap.set(`${vid}:${pid}`, item);
          });
        }
        loadedFromFolder.forEach(item => {
          const vid = item.hardwareFingerprint?.vendorIdDec || item.vendorId || item.deviceProfile?.vendorId;
          const pid = item.hardwareFingerprint?.productIdDec || item.productId || item.deviceProfile?.productId;
          if (vid && pid) {
            const key = `${vid}:${pid}`;
            const existing = mergedMap.get(key);
            if (existing && !isItemGeneric(existing) && isItemGeneric(item)) {
              // 保持具名型号，不被占位符覆盖
            } else {
              mergedMap.set(key, item);
            }
          }
        });

        const allProfiles = Array.from(mergedMap.values());
        return {
          found: true,
          source: 'folder',
          folderPath: foundFolder,
          filePath: foundFile,
          data: {
            libVersion: fileData?.libVersion || '2026.10.15.1',
            totalDevices: allProfiles.length,
            profiles: allProfiles
          }
        };
      } else if (fileData) {
        if (Array.isArray(fileData.profiles)) {
          fileData.profiles = fileData.profiles.filter(p => !isItemMouse(p));
          fileData.totalDevices = fileData.profiles.length;
        }
        return { found: true, source: 'file', path: foundFile, data: fileData };
      }
    } catch (e) {
      console.error('[DeviceDB] 读取数据库文件失败:', e);
    }
    return { found: false };
  });

  ipcMain.handle('export-green-patch', async (event, dbObj) => {
    const { dialog } = require('electron');
    const res = await dialog.showSaveDialog(mainWindow, {
      title: '导出星闪键盘数据库一键更新升级包',
      defaultPath: `星闪键盘数据库一键更新补丁_V${dbObj.libVersion || 'Latest'}.bat`,
      filters: [{ name: 'Windows 批处理执行脚本 (*.bat)', extensions: ['bat'] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };

    const targetBat = res.filePath;
    const dbJsonFormatted = JSON.stringify(dbObj, null, 2);
    const base64Str = Buffer.from(dbJsonFormatted, 'utf-8').toString('base64');
    const totalDevicesCount = dbObj.totalDevices || (dbObj.profiles ? dbObj.profiles.length : 0);
    const ver = dbObj.libVersion || '2026.10.15.1';
    const outDir = path.dirname(targetBat);
    const dbFolder = path.join(outDir, 'device_database');
    if (!fs.existsSync(dbFolder)) fs.mkdirSync(dbFolder, { recursive: true });

    const profiles = dbObj.profiles || (Array.isArray(dbObj) ? dbObj : []);
    profiles.forEach((item) => {
      const vHex = (item.hardwareFingerprint?.vendorIdHex || ('0x' + (item.vendorId || item.deviceProfile?.vendorId || 0x1ca6).toString(16))).toUpperCase();
      const pHex = (item.hardwareFingerprint?.productIdHex || ('0x' + (item.productId || item.deviceProfile?.productId || 0x1c24).toString(16))).toUpperCase();
      const brand = (item.hardwareFingerprint?.brandName || item.deviceProfile?.brand || item.brand || '客制化').replace(/[\\/:*?"<>|\s]/g, '_');
      const model = (item.deviceProfile?.model || item.model || item.shortName || '键盘').replace(/[\\/:*?"<>|\s]/g, '_');
      const fname = `${brand}_${model}_${vHex}_${pHex}.json`;
      fs.writeFileSync(path.join(dbFolder, fname), JSON.stringify(item, null, 2), 'utf-8');
    });

    const batContent = `@echo off
chcp 65001 >nul
title OpenFlux Hub - 键盘适配数据库一键升级工具
cls
echo ======================================================================
echo          OpenFlux Hub - 键盘适配数据库一键升级与覆写工具
echo ======================================================================
echo.
echo [1/3] 正在检测运行中的 OpenFlux Hub 驱动进程...
taskkill /F /IM "OpenFlux-Hub.exe" >nul 2>&1
taskkill /F /IM "OpenFlux.exe" >nul 2>&1
taskkill /F /IM "AstraFlux-HUB.exe" >nul 2>&1
taskkill /F /IM "星闪悦动HUB.exe" >nul 2>&1
taskkill /F /IM "sparklink-hub.exe" >nul 2>&1
ping 127.0.0.1 -n 2 >nul

echo [2/3] 正在自动检索驱动本地数据库存储目录...
set "TARGET_DIR1=%APPDATA%\\AstraFlux-HUB"

if not exist "%TARGET_DIR1%" mkdir "%TARGET_DIR1%" >nul 2>&1

echo [3/3] 正在安全覆写最新高版本外设数据库 (V${ver})...
if exist "%~dp0device_db.json" (
    copy /Y "%~dp0device_db.json" "%TARGET_DIR1%\\device_db.json" >nul 2>&1
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[System.IO.File]::WriteAllBytes(($env:APPDATA + '\\AstraFlux-HUB\\device_db.json'), [System.Convert]::FromBase64String('${base64Str}'))"
)

if exist "%~dp0device_database" (
    xcopy /E /I /Y "%~dp0device_database" "%TARGET_DIR1%\\device_database" >nul 2>&1
)

echo.
echo ======================================================================
echo   [OK] 升级完成！外设数据库已成功覆写至驱动系统目录！
echo      - 最新适配库版本: ${ver}
echo      - 包含适配硬件数: ${totalDevicesCount} 款键盘 / PCB (已同步单机硬件库)
echo      - 特性：免重新安装 100MB 驱动，重新启动驱动即可即刻识别调节！
echo ======================================================================
echo.
echo 按任意键退出...
pause >nul
`;

    fs.writeFileSync(targetBat, batContent.replace(/\r?\n/g, '\r\n'), 'utf-8');

    const jsonPath = path.join(path.dirname(targetBat), 'device_db.json');
    fs.writeFileSync(jsonPath, dbJsonFormatted, 'utf-8');

    return { canceled: false, batPath: targetBat, jsonPath, folderPath: dbFolder };
  });

  // ===================== 后台自动预下载 & 一键覆盖安装 OTA 管线 =====================
  const getUpdatesCacheDir = () => {
    const dir = path.join(app.getPath('userData'), 'updates');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  };

  const getReadyUpdateMetaPath = () => path.join(getUpdatesCacheDir(), 'ready-update.json');

  const readReadyUpdateMeta = () => {
    try {
      const metaPath = getReadyUpdateMetaPath();
      if (!fs.existsSync(metaPath)) return null;
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      if (!meta || !meta.filePath || !fs.existsSync(meta.filePath)) return null;
      const stat = fs.statSync(meta.filePath);
      if (!stat.isFile() || stat.size <= 0) return null;
      return {
        ...meta,
        fileSize: stat.size,
      };
    } catch (e) {
      return null;
    }
  };

  const cleanupOldCachedInstallers = (keepFilePath) => {
    try {
      const dir = getUpdatesCacheDir();
      const keepName = keepFilePath ? path.basename(keepFilePath).toLowerCase() : '';
      for (const name of fs.readdirSync(dir)) {
        const lower = name.toLowerCase();
        if (lower === 'ready-update.json') continue;
        if (keepName && lower === keepName) continue;
        if (lower.endsWith('.exe') || lower.endsWith('.part')) {
          try {
            fs.unlinkSync(path.join(dir, name));
          } catch {}
        }
      }
    } catch {}
  };

  const emitUpdateDownloadState = (payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-download-state', payload);
    }
  };

  let activeUpdateDownload = null;

  const downloadFileWithRedirects = (targetUrl, destPartPath, onProgress, redirectCount = 0) => {
    const https = require('https');
    const http = require('http');
    return new Promise((resolve, reject) => {
      if (redirectCount > 6) {
        return reject(new Error('下载重定向次数过多'));
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(targetUrl);
      } catch (err) {
        return reject(new Error(`无效的下载地址: ${targetUrl}`));
      }
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        return reject(new Error(`不支持的下载协议: ${parsedUrl.protocol}`));
      }
      const client = parsedUrl.protocol === 'https:' ? https : http;
      const req = client.get(parsedUrl.toString(), (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const nextUrl = new URL(res.headers.location, parsedUrl).toString();
          res.resume();
          return resolve(downloadFileWithRedirects(nextUrl, destPartPath, onProgress, redirectCount + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`下载失败，服务器返回 HTTP ${res.statusCode}`));
        }
        const totalBytes = parseInt(res.headers['content-length'] || '0', 10);
        let receivedBytes = 0;
        let settled = false;
        const fileStream = fs.createWriteStream(destPartPath);

        const failAndCleanup = (err) => {
          if (settled) return;
          settled = true;
          try { fileStream.destroy(); } catch {}
          try { if (fs.existsSync(destPartPath)) fs.unlinkSync(destPartPath); } catch {}
          reject(err);
        };

        fileStream.on('error', failAndCleanup);
        res.on('error', failAndCleanup);
        res.on('aborted', () => failAndCleanup(new Error('下载连接意外中断')));

        res.on('data', (chunk) => {
          receivedBytes += chunk.length;
          const percent = totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : 0;
          if (typeof onProgress === 'function') {
            onProgress({ receivedBytes, totalBytes, percent });
          }
        });

        fileStream.on('finish', () => {
          if (settled) return;
          settled = true;
          try {
            const stat = fs.statSync(destPartPath);
            if (!stat.isFile() || stat.size <= 0) {
              try { fs.unlinkSync(destPartPath); } catch {}
              return reject(new Error('下载的安装包为空文件'));
            }
            resolve({ partPath: destPartPath, fileSize: stat.size });
          } catch (statErr) {
            reject(statErr);
          }
        });

        res.pipe(fileStream);
      });

      req.setTimeout(30000, () => {
        req.destroy(new Error('下载请求超时，请检查网络连接'));
      });
      req.on('error', reject);
    });
  };

  const ensureInstallerDownloaded = async ({ downloadUrl, version = '', background = false }) => {
    if (!downloadUrl || typeof downloadUrl !== 'string') {
      throw new Error('缺少有效的安装包下载链接');
    }
    const existing = readReadyUpdateMeta();
    if (
      existing &&
      (existing.downloadUrl === downloadUrl || (version && existing.version && existing.version === version))
    ) {
      emitUpdateDownloadState({
        status: 'ready',
        version: existing.version || version,
        downloadUrl: existing.downloadUrl,
        filePath: existing.filePath,
        fileSize: existing.fileSize,
        percent: 100,
        background,
      });
      return { success: true, alreadyReady: true, ...existing };
    }

    // 复用同一链接的进行中下载任务，避免后台预下载与手动点击重复下两份
    if (activeUpdateDownload && activeUpdateDownload.downloadUrl === downloadUrl) {
      return await activeUpdateDownload.promise;
    }

    const cacheDir = getUpdatesCacheDir();
    const safeTag = String(version || Date.now()).replace(/[^a-zA-Z0-9._-]/g, '_');
    const finalPath = path.join(cacheDir, `AstraFlux-HUB_Setup_${safeTag}.exe`);
    const partPath = `${finalPath}.${Date.now()}.part`;

    emitUpdateDownloadState({
      status: 'downloading',
      version,
      downloadUrl,
      percent: 0,
      background,
    });

    const taskPromise = (async () => {
      try {
        let lastBroadcastPct = -1;
        const { fileSize } = await downloadFileWithRedirects(downloadUrl, partPath, (progress) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('download-progress', progress);
          }
          if (progress.percent !== lastBroadcastPct) {
            lastBroadcastPct = progress.percent;
            emitUpdateDownloadState({
              status: 'downloading',
              version,
              downloadUrl,
              percent: progress.percent,
              receivedBytes: progress.receivedBytes,
              totalBytes: progress.totalBytes,
              background,
            });
          }
        });

        try {
          if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
        } catch {}
        fs.renameSync(partPath, finalPath);

        const meta = {
          version: version || safeTag,
          downloadUrl,
          filePath: finalPath,
          fileSize,
          downloadedAt: new Date().toISOString(),
        };
        fs.writeFileSync(getReadyUpdateMetaPath(), JSON.stringify(meta, null, 2), 'utf-8');
        cleanupOldCachedInstallers(finalPath);

        emitUpdateDownloadState({
          status: 'ready',
          ...meta,
          percent: 100,
          background,
        });
        return { success: true, alreadyReady: false, ...meta };
      } catch (err) {
        try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch {}
        emitUpdateDownloadState({
          status: 'error',
          version,
          downloadUrl,
          error: err.message,
          background,
        });
        throw err;
      } finally {
        if (activeUpdateDownload && activeUpdateDownload.downloadUrl === downloadUrl) {
          activeUpdateDownload = null;
        }
      }
    })();

    activeUpdateDownload = { downloadUrl, version, promise: taskPromise };
    return await taskPromise;
  };

  const launchInstallerAndQuit = (installerPath) => {
    const { spawn } = require('child_process');
    const resolvedCacheDir = path.resolve(getUpdatesCacheDir());
    const resolvedTarget = path.resolve(installerPath);
    if (!resolvedTarget.startsWith(resolvedCacheDir + path.sep) && resolvedTarget !== resolvedCacheDir) {
      throw new Error('安装包路径不在受控更新缓存目录内');
    }
    if (!fs.existsSync(resolvedTarget)) {
      throw new Error('预下载的安装包文件不存在，请重新下载');
    }
    setTimeout(() => {
      isQuitting = true;
      spawn(resolvedTarget, [], { detached: true, stdio: 'ignore' }).unref();
      app.quit();
    }, 280);
  };

  ipcMain.handle('get-ready-app-update', async () => {
    return readReadyUpdateMeta();
  });

  ipcMain.handle('download-app-update-background', async (event, payload) => {
    try {
      const { downloadUrl, version = '' } = typeof payload === 'string'
        ? { downloadUrl: payload, version: '' }
        : (payload || {});
      return await ensureInstallerDownloaded({ downloadUrl, version, background: true });
    } catch (e) {
      logger.error('OTA', `后台预下载安装包异常: ${e.message}`, e.stack);
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('install-ready-app-update', async (event, payload) => {
    try {
      const requestedPath = typeof payload === 'string' ? payload : payload?.filePath;
      const meta = readReadyUpdateMeta();
      const targetPath = requestedPath || meta?.filePath;
      if (!targetPath) {
        return { success: false, error: '当前没有已就绪的本地更新安装包' };
      }
      launchInstallerAndQuit(targetPath);
      return { success: true, filePath: targetPath };
    } catch (e) {
      logger.error('OTA', `启动本地预下载安装包异常: ${e.message}`, e.stack);
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('download-and-install-app', async (event, downloadUrlOrPayload) => {
    try {
      const { downloadUrl, version = '' } = typeof downloadUrlOrPayload === 'string'
        ? { downloadUrl: downloadUrlOrPayload, version: '' }
        : (downloadUrlOrPayload || {});
      const dlRes = await ensureInstallerDownloaded({ downloadUrl, version, background: false });
      if (!dlRes || !dlRes.success || !dlRes.filePath) {
        return { success: false, error: dlRes?.error || '下载安装包失败' };
      }
      launchInstallerAndQuit(dlRes.filePath);
      return { success: true, alreadyReady: Boolean(dlRes.alreadyReady), filePath: dlRes.filePath };
    } catch (e) {
      logger.error('OTA', `下载更新安装包异常: ${e.message}`, e.stack);
      return { success: false, error: e.message };
    }
  });

  // 本地日志与故障排查系统
  ipcMain.handle('open-logs-folder', async () => logger.openLogsFolder());
  ipcMain.handle('get-recent-logs', async (event, maxLines) => logger.getRecentLogs(maxLines));
  ipcMain.handle('get-logs-path', async () => ({ success: true, path: logger.getLogsDir() }));
  ipcMain.handle('log-error', async (event, payload) => {
    const { source = 'Renderer', message = '', stack = '', level = 'ERROR' } = payload || {};
    logger.log(level, source, message, stack);
    return { success: true };
  });

  // 枚举操作系统本机已安装字体（带内存缓存，零弹窗权限开销）
  let cachedSystemFonts = null;
  ipcMain.handle('list-system-fonts', async (event, options = {}) => {
    if (cachedSystemFonts && !options?.forceRefresh) {
      return { success: true, fonts: cachedSystemFonts };
    }
    const fallbackFonts =
      process.platform === 'darwin'
        ? ['PingFang SC', 'SF Pro Display', 'SF Mono', 'Hiragino Sans GB', 'Helvetica Neue', 'Menlo']
        : ['Microsoft YaHei UI', 'Microsoft YaHei', 'Segoe UI', 'SimHei', 'SimSun', 'KaiTi', 'FangSong', 'Cascadia Code', 'Consolas', 'Bahnschrift', 'Arial'];

    try {
      const { execFile } = require('child_process');
      const runCmd = (cmd, args) =>
        new Promise((resolve, reject) => {
          execFile(
            cmd,
            args,
            { windowsHide: true, timeout: 6000, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' },
            (err, stdout) => {
              if (err) reject(err);
              else resolve(String(stdout || ''));
            }
          );
        });

      let rawLines = [];
      if (process.platform === 'win32') {
        const psScript = [
          '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)',
          'Add-Type -AssemblyName System.Drawing',
          '(New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { $_.Name }',
        ].join('; ');
        const stdout = await runCmd('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          psScript,
        ]);
        rawLines = stdout.split(/\r?\n/);
      } else if (process.platform === 'linux') {
        const stdout = await runCmd('fc-list', [':', 'family']);
        rawLines = stdout.split(/\r?\n/).flatMap((line) => line.split(','));
      } else if (process.platform === 'darwin') {
        const stdout = await runCmd('atsutil', ['fonts', '-list']);
        rawLines = stdout.split(/\r?\n/);
      }

      const unique = new Set();
      for (const line of rawLines) {
        const name = String(line || '').trim();
        if (!name || name.length > 64) continue;
        if (name.startsWith('@')) continue; // 忽略 Windows 竖排 @ 字体别名
        if (/[;{}<>\\/"'`]/.test(name)) continue;
        unique.add(name);
      }

      const list = Array.from(unique);
      if (list.length > 0) {
        list.sort((a, b) => a.localeCompare(b, 'zh-CN'));
        cachedSystemFonts = list;
        return { success: true, fonts: list };
      }
    } catch (err) {
      logger.warn('FontEnum', `枚举系统本机字体失败，使用回退列表: ${err.message}`);
    }
    return { success: true, fonts: fallbackFonts, fallback: true };
  });

  // 将渲染进程控制台日志转发到主进程终端与本地日志文件
  mainWindow.webContents.on('console-message', (event, level, message) => {
    const levelStr = level === 3 ? 'ERROR' : (level === 2 ? 'WARN' : 'INFO');
    const isErrorOrWarn = level >= 2 || /\[SparkLink ErrorBoundary\]|Error:|Exception:/i.test(message);
    if (isErrorOrWarn) {
      logger.log(levelStr, 'renderer', message);
    } else {
      logger.info('renderer', message);
    }
  });

  const isSafeMode = shouldStartInSafeMode(process.argv);

  // 直接加载打包好的 dist/index.html（安全模式强制进入 0 驱动纯空壳并跳过外部扩展自动加载）
  if (isSafeMode) {
    logger.warn('SafeMode', '检测到 --safe-mode 参数，将以 0 驱动纯空壳安全模式启动');
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { safe_mode: '1', empty_shell: '1' },
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  const startMinimized = isSafeMode ? false : shouldStartMinimizedToTray(process.argv, appSettings);

  mainWindow.once('ready-to-show', () => {
    if (startMinimized) {
      mainWindow.hide();
      enterBackgroundSleep();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // 兜底机制：若 1500ms 内因渲染延时未触发 ready-to-show，非静默启动时强制呈现主窗口
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      if (!startMinimized) {
        mainWindow.show();
        mainWindow.focus();
      } else {
        enterBackgroundSleep();
      }
    }
  }, 1500);
}

// 唤起第二实例时的处理：将已有实例呼出到前台
app.on('second-instance', (event, commandLine, workingDirectory) => {
  showMainWindow();
});

let extensionManager = null;
let extensionIpcRegistered = false;

function initExtensionManager() {
  if (!extensionManager) {
    const extDir = path.join(app.getPath('userData'), 'extensions');
    extensionManager = new ExtensionManager({ extensionsDir: extDir });
  }
  return extensionManager;
}

function registerExtensionProtocolAndIpc() {
  const mgr = initExtensionManager();

  if (protocol && typeof protocol.handle === 'function') {
    try {
      protocol.handle('af-ext', async (request) => {
        const method = String(request.method || 'GET').toUpperCase();
        if (method !== 'GET' && method !== 'HEAD') {
          return new Response('Method Not Allowed', {
            status: 405,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
        try {
          const resolved = mgr.resolveProtocolFile(request.url);
          const data = method === 'HEAD' ? null : fs.readFileSync(resolved.filePath);
          return new Response(data, {
            status: 200,
            headers: {
              'Content-Type': resolved.mimeType || 'application/octet-stream',
              'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff',
            },
          });
        } catch (err) {
          return new Response(String(err?.message || 'Extension resource blocked or not found'), {
            status: /traversal|forbidden|denied|invalid|unsafe/i.test(String(err?.message || '')) ? 403 : 404,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      });
    } catch (e) {
      logger?.warn?.('[ExtensionProtocol] 注册 af-ext:// 失败:', e?.message || e);
    }
  }

  if (extensionIpcRegistered) return;
  extensionIpcRegistered = true;

  ipcMain.handle('ext:list-installed', async () => {
    try {
      return { success: true, extensions: mgr.listInstalled() };
    } catch (err) {
      return { success: false, error: err?.message || String(err), extensions: [] };
    }
  });

  ipcMain.handle('ext:install-archive', async (_event, payload = {}) => {
    try {
      const result = await mgr.installFromArchive(payload.archivePath, {
        expectedSha256: payload.expectedSha256,
        signatureBase64: payload.signatureBase64,
        allowUnsignedDev: Boolean(payload.allowUnsignedDev),
      });
      return { success: true, ...result };
    } catch (err) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('ext:install-directory', async (_event, payload = {}) => {
    try {
      const result = await mgr.installFromDirectory(payload.dirPath, {
        allowUnsignedDev: payload.allowUnsignedDev !== false,
      });
      return { success: true, ...result };
    } catch (err) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('ext:uninstall', async (_event, extId) => {
    try {
      const result = await mgr.uninstall(extId);
      return { success: true, ...result };
    } catch (err) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('ext:select-archive-file', async () => {
    try {
      const win = BrowserWindow.getFocusedWindow() || mainWindow;
      const res = await dialog.showOpenDialog(win, {
        title: '选择 OpenFlux Hub 扩展包 (.afext) 或 manifest.json',
        properties: ['openFile'],
        filters: [
          { name: 'OpenFlux Hub 扩展包', extensions: ['afext', 'zip', 'json'] },
        ],
      });
      if (res.canceled || !res.filePaths?.length) return { canceled: true };
      return { canceled: false, filePath: res.filePaths[0] };
    } catch (err) {
      return { canceled: true, error: err?.message || String(err) };
    }
  });

  const getExtFetchImpl = () =>
    createElectronManualRedirectFetch(net, globalThis.fetch);

  ipcMain.handle('ext:fetch-registry', async (_event, payload = {}) => {
    try {
      const opts = typeof payload === 'string'
        ? { url: payload }
        : (payload && typeof payload === 'object' ? payload : {});
      const registry = await fetchRegistryIndex(opts.url, {
        allowLocalhost: opts.allowLocalhost !== false,
        fetchImpl: getExtFetchImpl(),
      });
      return { success: true, registry };
    } catch (err) {
      return { success: false, registry: null, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('ext:download-and-install', async (_event, payload = {}) => {
    try {
      const opts = payload && typeof payload === 'object' ? payload : {};
      const result = await mgr.installFromUrl(opts.downloadUrl, {
        expectedSha256: opts.expectedSha256,
        signatureBase64: opts.signatureBase64 ?? opts.signature,
        allowUnsignedDev: Boolean(opts.allowUnsignedDev),
        source: opts.source,
        allowLocalhost: opts.allowLocalhost !== false,
        fetchImpl: getExtFetchImpl(),
      });
      return { success: true, ...result };
    } catch (err) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('app:get-runtime-flags', () => ({
    safeMode: shouldStartInSafeMode(process.argv),
  }));

  ipcMain.handle('app:relaunch-safe-mode', (_event, payload = {}) => {
    const enableSafeMode = payload?.safeMode !== false;
    const args = buildSafeModeRelaunchArgs(process.argv, enableSafeMode);
    logger.info('SafeMode', `正在重启应用 (safeMode=${enableSafeMode}) args=${JSON.stringify(args)}`);
    app.relaunch({ args });
    setTimeout(() => app.exit(0), 60);
    return { success: true, safeMode: enableSafeMode, args };
  });
}

function registerOpenRgbIpc() {
  const emitOpenRgbDownloadProgress = (nextState) => {
    openRgbDownloadState = { ...openRgbDownloadState, ...nextState };
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('openrgb:download-progress', openRgbDownloadState);
    }
  };

  ipcMain.handle('openrgb:connect', async (_event, payload = {}) => {
    try {
      const status = await openRgbClient.connect({
        host: payload?.host || '127.0.0.1',
        port: Number(payload?.port) || 6742,
      });
      return { ok: true, ...status };
    } catch (err) {
      return { ok: false, ...openRgbClient.getStatus(), error: err?.message || String(err) };
    }
  });
  ipcMain.handle('openrgb:disconnect', async () => {
    return { ok: true, ...openRgbClient.disconnect() };
  });
  ipcMain.handle('openrgb:status', async () => {
    return { ok: true, ...openRgbClient.getStatus() };
  });
  ipcMain.handle('openrgb:set-custom-mode', async (_event, deviceIndex) => {
    return { ok: openRgbClient.setCustomMode(Number(deviceIndex) || 0) };
  });
  ipcMain.handle('openrgb:set-direct-mode', async (_event, deviceIndex) => {
    return { ok: openRgbClient.setDirectMode(Number(deviceIndex) || 0) };
  });
  ipcMain.handle('openrgb:update-leds', async (_event, payload = {}) => {
    const idx = Number(payload?.deviceIndex) || 0;
    const rgb = payload?.rgb || [];
    return { ok: openRgbClient.updateLeds(idx, rgb) };
  });

  const getOpenRgbInstallBaseDir = () => {
    try {
      if (app.isPackaged) {
        return path.dirname(app.getPath('exe'));
      }
      return path.resolve(app.getAppPath());
    } catch {
      return '';
    }
  };

  const getOpenRgbPaths = () => ({
    userDataDir: app.getPath('userData'),
    installBaseDir: getOpenRgbInstallBaseDir(),
  });

  ipcMain.handle('openrgb:env-status', async () => {
    const env = detectInstalledOpenRgb(getOpenRgbPaths());
    return { ok: true, ...env, downloadState: openRgbDownloadState };
  });

  ipcMain.handle('openrgb:download-install', async () => {
    const paths = getOpenRgbPaths();
    if (activeOpenRgbDownloadPromise) {
      return activeOpenRgbDownloadPromise;
    }
    activeOpenRgbDownloadPromise = downloadAndInstallOpenRgb({
      ...paths,
      onProgress: emitOpenRgbDownloadProgress,
    })
      .then((res) => ({
        ok: true,
        ...res,
        env: detectInstalledOpenRgb(paths),
      }))
      .catch((err) => {
        const message = err?.message || String(err);
        emitOpenRgbDownloadProgress({ phase: 'error', percent: 0, error: message });
        return {
          ok: false,
          error: message,
          env: detectInstalledOpenRgb(paths),
        };
      })
      .finally(() => {
        activeOpenRgbDownloadPromise = null;
      });
    return activeOpenRgbDownloadPromise;
  });

  ipcMain.handle('openrgb:remove-runtime', async (_event, payload = {}) => {
    const paths = getOpenRgbPaths();
    const res = removeManagedOpenRgbRuntime({
      ...paths,
      clearCustomOnly: Boolean(payload?.clearCustomOnly),
    });
    return { ...res, env: detectInstalledOpenRgb(paths) };
  });

  ipcMain.handle('openrgb:launch-server', async (_event, payload = {}) => {
    const paths = getOpenRgbPaths();
    const env = detectInstalledOpenRgb(paths);
    const exePath = payload?.exePath || env.exePath;
    if (!exePath || !isValidOpenRgbExePath(exePath)) {
      return {
        ok: false,
        needsInstall: true,
        error: '本机尚未安装 OpenRGB，请先一键下载官方便携版至软件同目录或指定已有程序',
      };
    }
    try {
      const res = await launchOpenRgbServer({
        exePath,
        port: Number(payload?.port) || 6742,
        asAdmin: Boolean(payload?.asAdmin),
        minimized: payload?.minimized !== false,
      });
      return { ...res, env };
    } catch (err) {
      return { ok: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('openrgb:pick-exe', async () => {
    const paths = getOpenRgbPaths();
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择 OpenRGB.exe',
      filters: [{ name: 'OpenRGB 程序', extensions: ['exe'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { ok: true, canceled: true, env: detectInstalledOpenRgb(paths) };
    }
    const picked = result.filePaths[0];
    if (!isValidOpenRgbExePath(picked)) {
      return {
        ok: false,
        canceled: false,
        error: '请选择有效的 OpenRGB.exe 文件',
        env: detectInstalledOpenRgb(paths),
      };
    }
    saveCustomOpenRgbPath(paths.userDataDir, picked, paths.installBaseDir);
    return {
      ok: true,
      canceled: false,
      env: detectInstalledOpenRgb(paths),
    };
  });

  ipcMain.handle('openrgb:open-folder', async () => {
    const { shell } = require('electron');
    const env = detectInstalledOpenRgb(getOpenRgbPaths());
    const targetDir = env.installDir || env.managedDir;
    try {
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
      const errMsg = await shell.openPath(targetDir);
      return { ok: !errMsg, path: targetDir, error: errMsg || null };
    } catch (err) {
      return { ok: false, path: targetDir, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('openrgb:open-official-page', async () => {
    const { shell } = require('electron');
    await shell.openExternal(OPENRGB_OFFICIAL_RELEASES_URL);
    return { ok: true, url: OPENRGB_OFFICIAL_RELEASES_URL };
  });
}

let aiControlBridge = null;

function registerAiMcpIpc() {
  const executeRendererCommand = (toolName, args) => {
    return new Promise((resolve, reject) => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        return reject(new Error('OpenFlux Hub 主窗口未就绪'));
      }
      const reqId = `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const channel = `ai-bridge:result:${reqId}`;
      const timer = setTimeout(() => {
        ipcMain.removeAllListeners(channel);
        reject(new Error('执行灯效指令超时 (5000ms)'));
      }, 5000);
      ipcMain.once(channel, (_ev, payload = {}) => {
        clearTimeout(timer);
        if (payload?.ok) {
          resolve(payload.result);
        } else {
          reject(new Error(payload?.error || '渲染端执行失败'));
        }
      });
      mainWindow.webContents.send('ai-bridge:command', { reqId, tool: toolName, args: args || {} });
    });
  };

  aiControlBridge = createAiControlBridge({
    userDataDir: app.getPath('userData'),
    executeRendererCommand,
    getPromptGuide: () => {
      try {
        const docPath = path.resolve(__dirname, '../../docs/OPENFLUX_AI_LIGHTING_PROMPT.md');
        if (fs.existsSync(docPath)) return fs.readFileSync(docPath, 'utf8');
      } catch {
        // ignore missing doc inside packaged app
      }
      return '请调用 MCP 工具 get_lighting_prompt_guide 获取实时神光同步或 GIF 逐键提示词。';
    },
    onStatusChange: (status) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('ai-mcp:status-change', status);
      }
    },
    onAgentState: (payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('ai-agent:state', payload);
      }
    },
  });

  ipcMain.on('ai-bridge:result', (_event, payload = {}) => {
    if (payload?.reqId) {
      ipcMain.emit(`ai-bridge:result:${payload.reqId}`, _event, payload);
    }
  });

  ipcMain.handle('ai-mcp:status', async () => aiControlBridge.getStatus());
  ipcMain.handle('ai-mcp:configure', async (_event, payload = {}) => {
    return aiControlBridge.configure(payload || {});
  });

  if (aiControlBridge.getStatus().enabled) {
    aiControlBridge.start().catch((err) => {
      console.warn('[AI-MCP] 自动启动本地 MCP 服务失败:', err?.message || err);
    });
  }
}

let gameLinkManager = null;
let selectedScreenSourceId = null;

function registerGameLinkIpc() {
  gameLinkManager = createGameLinkManager({
    onGameState: (state) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('game-link:state', state);
      }
    },
    onStatusChange: (status) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('game-link:status-change', status);
      }
    },
  });

  ipcMain.handle('game-link:status', async () => gameLinkManager.getStatus());
  ipcMain.handle('game-link:configure', async (_event, payload = {}) => {
    return gameLinkManager.configure(payload || {});
  });
  ipcMain.handle('game-link:install-cs2', async (_event, customDir) =>
    gameLinkManager.installCs2(customDir)
  );
  ipcMain.handle('game-link:remove-cs2', async (_event, customDir) =>
    gameLinkManager.removeCs2(customDir)
  );
  ipcMain.handle('game-link:install-dota2', async (_event, customDir) =>
    gameLinkManager.installDota2(customDir)
  );
  ipcMain.handle('game-link:remove-dota2', async (_event, customDir) =>
    gameLinkManager.removeDota2(customDir)
  );
}

function registerSystemAudioLoopbackHandler() {
  try {
    if (session?.defaultSession?.setDisplayMediaRequestHandler) {
      session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
        try {
          const sources = await desktopCapturer.getSources({ types: ['screen'] });
          if (Array.isArray(sources) && sources.length > 0) {
            const matched = selectedScreenSourceId
              ? sources.find((s) => s.id === selectedScreenSourceId)
              : null;
            callback({ video: matched || sources[0], audio: 'loopback' });
            return;
          }
        } catch (err) {
          console.warn('[SystemAudio] 获取系统内录回环源失败:', err?.message || err);
        }
        callback({});
      });
    }
  } catch (err) {
    console.warn('[SystemAudio] 注册 setDisplayMediaRequestHandler 失败:', err?.message || err);
  }

  ipcMain.handle('system-audio:check-support', () => ({
    ok: true,
    platform: process.platform,
    loopback: process.platform === 'win32',
  }));

  ipcMain.handle('screen-sync:list-displays', async () => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 320, height: 180 },
      });
      return {
        ok: true,
        selectedId: selectedScreenSourceId,
        displays: (sources || []).map((s, idx) => {
          const isEmpty = !s.thumbnail || s.thumbnail.isEmpty?.();
          const sz = !isEmpty ? s.thumbnail.getSize?.() : null;
          const aspect =
            sz && sz.width > 0 && sz.height > 0
              ? Number((sz.width / sz.height).toFixed(3))
              : Number((16 / 9).toFixed(3));
          return {
            id: s.id,
            displayIndex: idx,
            name: s.name || `显示器 ${idx + 1}`,
            thumbnailUrl: !isEmpty ? s.thumbnail.toDataURL() : '',
            aspect,
          };
        }),
      };
    } catch (err) {
      return { ok: false, displays: [], error: err?.message || String(err) };
    }
  });

  ipcMain.handle('screen-sync:select-display', async (_event, sourceId) => {
    selectedScreenSourceId = typeof sourceId === 'string' && sourceId ? sourceId : null;
    return { ok: true, selectedId: selectedScreenSourceId };
  });
}

let nativeDaemonManager = null;
let nativeDaemonIpcRegistered = false;

function registerNativeDaemonIpc() {
  if (nativeDaemonIpcRegistered) return;
  nativeDaemonIpcRegistered = true;
  nativeDaemonManager = createNativeDaemonManager({
    getMainWindow: () => mainWindow,
  });
  ipcMain.handle('native-daemon:status', async () => nativeDaemonManager.getStatus());
  ipcMain.handle('system:get-idle-time', async () => {
    try {
      if (powerMonitor && typeof powerMonitor.getSystemIdleTime === 'function') {
        return Math.max(0, Number(powerMonitor.getSystemIdleTime()) || 0);
      }
    } catch {
      // ignore powerMonitor errors
    }
    return 0;
  });
  ipcMain.handle('native-daemon:audio-list', async () => nativeDaemonManager.listAudioDevices());
  ipcMain.handle('native-daemon:audio-start', async (_event, opts) => nativeDaemonManager.startAudioCapture(opts || {}));
  ipcMain.handle('native-daemon:audio-stop', async () => nativeDaemonManager.stopAudioCapture());
  ipcMain.handle('native-daemon:watcher-configure', async (_event, cfg) => nativeDaemonManager.configureWatcher(cfg || {}));
  ipcMain.handle('native-daemon:screen-list', async () => nativeDaemonManager.listScreenDisplays());
  ipcMain.handle('native-daemon:screen-start', async (_event, opts) => nativeDaemonManager.startScreenCapture(opts || {}));
  ipcMain.handle('native-daemon:screen-stop', async () => nativeDaemonManager.stopScreenCapture());
  ipcMain.handle('native-daemon:lighting-configure', async (_event, cfg) => nativeDaemonManager.configureLighting(cfg || {}));
  ipcMain.handle('native-daemon:lighting-set-headless', async (_event, active) => nativeDaemonManager.setHeadlessLighting(Boolean(active)));
  ipcMain.handle('native-daemon:lighting-stop', async () => nativeDaemonManager.stopLighting());
  ipcMain.handle('native-daemon:battery-configure', async (_event, cfg) => {
    const nextCfg = { ...(cfg || {}) };
    if (!nextCfg.cachePath) {
      nextCfg.cachePath = path.join(app.getPath('userData'), 'native-battery-cache.json');
    }
    return nativeDaemonManager.configureBattery(nextCfg);
  });
  ipcMain.handle('native-daemon:battery-update', async (_event, devices) => nativeDaemonManager.updateBatterySnapshot(Array.isArray(devices) ? devices : []));
  ipcMain.handle('native-daemon:battery-snapshot', async () => nativeDaemonManager.getBatterySnapshot());

  const resolveApprovedNativeHidFilters = (extensionId) => {
    if (typeof globalThis.__openfluxGetNativeHidPolicy !== 'function') return null;
    return globalThis.__openfluxGetNativeHidPolicy(extensionId);
  };

  const intersectNativeHidFilters = (requested, allowed) => {
    if (!Array.isArray(requested) || requested.length === 0) return allowed;
    const sanitize = globalThis.__openfluxSanitizeNativeHidFilter;
    const out = [];
    for (const raw of requested) {
      const f = typeof sanitize === 'function' ? sanitize(raw) : null;
      if (!f) continue;
      const permitted = allowed.some(
        (a) =>
          a.vendorId === f.vendorId &&
          a.productId === f.productId &&
          (a.usagePage === undefined || f.usagePage === a.usagePage) &&
          (a.usage === undefined || f.usage === a.usage) &&
          (a.interfaceNumber === undefined || f.interfaceNumber === a.interfaceNumber)
      );
      if (permitted) out.push(f);
    }
    return out;
  };

  const ensureByteArray = (input) => {
    if (Array.isArray(input)) {
      return input.slice(0, 4096).map((v) => Math.max(0, Math.min(255, Number(v) & 0xff)));
    }
    if (input instanceof Uint8Array) {
      return Array.from(input.slice(0, 4096));
    }
    return [];
  };

  ipcMain.handle('native-hid:enumerate', async (_event, payload = {}) => {
    const allowed = resolveApprovedNativeHidFilters(payload.extensionId);
    if (!allowed) {
      return { ok: false, devices: [], error: 'Extension lacks approved nativeHid VID:PID policy' };
    }
    const targetFilters = intersectNativeHidFilters(payload.filters, allowed);
    if (targetFilters.length === 0) {
      return { ok: false, devices: [], error: 'Requested nativeHid filter is outside approved policy' };
    }
    return nativeDaemonManager.hidEnumerate({ filters: targetFilters });
  });

  ipcMain.handle('native-hid:send-feature', async (_event, payload = {}) => {
    const allowed = resolveApprovedNativeHidFilters(payload.extensionId);
    if (!allowed) {
      return { ok: false, error: 'Extension lacks approved nativeHid VID:PID policy' };
    }
    return nativeDaemonManager.hidSendFeatureReport({
      path: payload.path,
      reportId: Number(payload.reportId) || 0,
      bytes: ensureByteArray(payload.bytes),
      allowedFilters: allowed,
    });
  });

  ipcMain.handle('native-hid:get-feature', async (_event, payload = {}) => {
    const allowed = resolveApprovedNativeHidFilters(payload.extensionId);
    if (!allowed) {
      return { ok: false, error: 'Extension lacks approved nativeHid VID:PID policy' };
    }
    return nativeDaemonManager.hidGetFeatureReport({
      path: payload.path,
      reportId: Number(payload.reportId) || 0,
      length: payload.length != null ? Number(payload.length) : null,
      allowedFilters: allowed,
    });
  });

  ipcMain.handle('native-hid:exchange-feature', async (_event, payload = {}) => {
    const allowed = resolveApprovedNativeHidFilters(payload.extensionId);
    if (!allowed) {
      return { ok: false, error: 'Extension lacks approved nativeHid VID:PID policy' };
    }
    return nativeDaemonManager.hidExchangeFeatureReport({
      path: payload.path,
      reportId: Number(payload.reportId) || 0,
      bytes: ensureByteArray(payload.bytes),
      delayMs: payload.delayMs != null ? Number(payload.delayMs) : 10,
      allowedFilters: allowed,
    });
  });

  ipcMain.handle('native-hid:send-output', async (_event, payload = {}) => {
    const allowed = resolveApprovedNativeHidFilters(payload.extensionId);
    if (!allowed) {
      return { ok: false, error: 'Extension lacks approved nativeHid VID:PID policy' };
    }
    return nativeDaemonManager.hidSendOutputReport({
      path: payload.path,
      reportId: Number(payload.reportId) || 0,
      bytes: ensureByteArray(payload.bytes),
      timeoutMs: payload.timeoutMs != null ? Number(payload.timeoutMs) : 500,
      allowedFilters: allowed,
    });
  });

  ipcMain.handle('native-hid:read-input', async (_event, payload = {}) => {
    const allowed = resolveApprovedNativeHidFilters(payload.extensionId);
    if (!allowed) {
      return { ok: false, error: 'Extension lacks approved nativeHid VID:PID policy' };
    }
    return nativeDaemonManager.hidReadInputReport({
      path: payload.path,
      timeoutMs: payload.timeoutMs != null ? Number(payload.timeoutMs) : 500,
      allowedFilters: allowed,
    });
  });
  const rgbNetworkManager = createRgbNetworkManager();
  globalThis.__openfluxRgbNetworkManager = rgbNetworkManager;
  ipcMain.handle('rgb-network:send-frame', async (_event, payload) => rgbNetworkManager.sendFrame(payload || {}));
  ipcMain.handle('rgb-network:stop-all', async () => rgbNetworkManager.stopAll());
}

app.whenReady().then(() => {
  registerExtensionProtocolAndIpc();
  registerAutoSwitchIpc();
  registerOpenRgbIpc();
  registerAiMcpIpc();
  registerGameLinkIpc();
  registerNativeDaemonIpc();
  registerSystemAudioLoopbackHandler();
  autoSwitchManager.init();
  autoSwitchManager.setLockKeyWatchEnabled(Boolean(appSettings.notifyLockKeys));
  notificationOverlay?.setTheme(appSettings.notifyTheme || 'light');
  if (app.isPackaged && appSettings.autoLaunch) {
    applyAutoLaunch(true, Boolean(appSettings.launchMinimizeToTray));
  }
  try {
    createTray();
  } catch (e) {
    console.warn('[Tray] 托盘初始化失败:', e);
  }
  createWindow();
  registerOpenFluxWakeHotkey();
});

app.on('before-quit', () => {
  isQuitting = true;
  trayMenuManager?.dispose?.();
  notificationOverlay?.destroy();
  autoSwitchManager.stopWatcher();
  openRgbClient.disconnect();
  aiControlBridge?.dispose?.().catch?.(() => {});
  gameLinkManager?.dispose?.().catch?.(() => {});
  nativeDaemonManager?.dispose?.().catch?.(() => {});
  globalThis.__openfluxRgbNetworkManager?.stopAll?.();
});

app.on('will-quit', () => {
  try {
    globalShortcut?.unregisterAll?.();
  } catch {
    // ignore hotkey cleanup error
  }
  autoSwitchManager.stopWatcher();
  nativeDaemonManager?.dispose?.().catch?.(() => {});
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (appSettings.closeAction === 'exit' || isQuitting) {
      app.quit();
    }
  }
});
