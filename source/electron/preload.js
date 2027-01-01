const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  checkUsb3Driver: (brand) => ipcRenderer.invoke('check-usb3-driver', brand),
  installUsb3Driver: (arg) => ipcRenderer.invoke('install-usb3-driver', arg),
  launchMchoseHighRateDriver: () => ipcRenderer.invoke('launch-mchose-high-rate-driver'),
  selectDriverFile: () => ipcRenderer.invoke('select-driver-file'),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  // 系统设置与单实例托盘联动
  saveAppSettings: (settings) => ipcRenderer.invoke('sync-app-settings', settings),
  syncAppSettings: (settings) => ipcRenderer.invoke('sync-app-settings', settings),
  getAppSettings: () => ipcRenderer.invoke('get-app-settings'),
  updateTrayDevices: (devices) => ipcRenderer.send('update-tray-devices', devices),
  syncTrayBatteryConfig: (cfg) => ipcRenderer.send('tray-battery:sync-config', cfg),
  onTrayBatteryRefreshRequest: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('tray-battery:refresh-now', handler);
    return () => ipcRenderer.removeListener('tray-battery:refresh-now', handler);
  },
  onTrayBatteryPowerState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('tray-battery:power-state', handler);
    return () => ipcRenderer.removeListener('tray-battery:power-state', handler);
  },
  onTrayBatteryPinDevice: (callback) => {
    const handler = (_event, deviceKey) => callback(deviceKey);
    ipcRenderer.on('tray-battery:pin-device', handler);
    return () => ipcRenderer.removeListener('tray-battery:pin-device', handler);
  },
  onTrayOpenSection: (callback) => {
    const handler = (_event, section) => callback(section);
    ipcRenderer.on('tray-open-section', handler);
    return () => ipcRenderer.removeListener('tray-open-section', handler);
  },
  getScannedHidDevices: () => ipcRenderer.invoke('get-scanned-hid-devices'),
  syncExtensionHidFilters: (filters) => ipcRenderer.invoke('ext:sync-hid-filters', filters),
  syncExtensionNativeHidPolicies: (policies) => ipcRenderer.invoke('ext:sync-native-hid-policies', policies),
  setHidSelectIntent: (intent) => ipcRenderer.invoke('hid:set-select-intent', intent),
  clearHidSelectIntent: () => ipcRenderer.invoke('hid:clear-select-intent'),
  setBleSelectIntent: (intent) => ipcRenderer.invoke('ble:set-select-intent', intent),
  clearBleSelectIntent: () => ipcRenderer.invoke('ble:clear-select-intent'),
  getScannedBleDevices: () => ipcRenderer.invoke('get-scanned-ble-devices'),
  extListInstalled: () => ipcRenderer.invoke('ext:list-installed'),
  extInstallArchive: (payload) => ipcRenderer.invoke('ext:install-archive', payload),
  extInstallDirectory: (payload) => ipcRenderer.invoke('ext:install-directory', payload),
  extUninstall: (extId) => ipcRenderer.invoke('ext:uninstall', extId),
  extSelectArchiveFile: () => ipcRenderer.invoke('ext:select-archive-file'),
  extFetchRegistry: (payload) => ipcRenderer.invoke('ext:fetch-registry', payload),
  extDownloadAndInstall: (payload) => ipcRenderer.invoke('ext:download-and-install', payload),
  getRuntimeFlags: () => ipcRenderer.invoke('app:get-runtime-flags'),
  relaunchSafeMode: (payload) => ipcRenderer.invoke('app:relaunch-safe-mode', payload),
  onHidDevicesScanned: (callback) => {
    const handler = (event, list) => callback(list);
    ipcRenderer.on('hid-devices-scanned', handler);
    return () => ipcRenderer.removeListener('hid-devices-scanned', handler);
  },
  selectJsonFile: () => ipcRenderer.invoke('select-json-file'),
  saveDeviceDatabase: (dbData) => ipcRenderer.invoke('save-device-database', dbData),
  saveDeviceDatabaseBundle: (bundlePayload) => ipcRenderer.invoke('save-device-database-bundle', bundlePayload),
  loadDeviceDatabase: () => ipcRenderer.invoke('load-device-database'),
  exportGreenPatch: (dbObj) => ipcRenderer.invoke('export-green-patch', dbObj),
  downloadAndInstallApp: (urlOrPayload) => ipcRenderer.invoke('download-and-install-app', urlOrPayload),
  downloadAppUpdateBackground: (payload) => ipcRenderer.invoke('download-app-update-background', payload),
  getReadyAppUpdate: () => ipcRenderer.invoke('get-ready-app-update'),
  installReadyAppUpdate: (payload) => ipcRenderer.invoke('install-ready-app-update', payload),
  onDownloadProgress: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('download-progress', handler);
    return () => ipcRenderer.removeListener('download-progress', handler);
  },
  onUpdateDownloadState: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('update-download-state', handler);
    return () => ipcRenderer.removeListener('update-download-state', handler);
  },
  isElectron: true,
  onMaximizeChange: (callback) => {
    const handler = (event, isMax) => callback(isMax);
    ipcRenderer.on('window-maximize-change', handler);
    return () => ipcRenderer.removeListener('window-maximize-change', handler);
  },
  setZoomFactor: (factor) => {
    try {
      const { webFrame } = require('electron');
      webFrame.setZoomFactor(factor);
    } catch (e) {}
  },
  onShowDevice: (callback) => {
    const handler = (event, devId) => callback(devId);
    ipcRenderer.on('tray-show-device', handler);
    return () => ipcRenderer.removeListener('tray-show-device', handler);
  },
  // 本地日志与故障排查系统
  openLogsFolder: () => ipcRenderer.invoke('open-logs-folder'),
  getRecentLogs: (maxLines) => ipcRenderer.invoke('get-recent-logs', maxLines),
  getLogsPath: () => ipcRenderer.invoke('get-logs-path'),
  logError: (payload) => ipcRenderer.invoke('log-error', payload),
  // 枚举操作系统已安装的本机字体
  listSystemFonts: (options) => ipcRenderer.invoke('list-system-fonts', options),
  // 免责协议与版本/安装状态 IPC
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  quitApp: () => ipcRenderer.send('quit-app'),
  getDisclaimerStatus: () => ipcRenderer.invoke('get-disclaimer-status'),
  setDisclaimerAccepted: (payload) => ipcRenderer.invoke('set-disclaimer-accepted', payload),
  // 自动跟随前台应用切换板载 + 后台深度省资源
  getAutoSwitchConfig: () => ipcRenderer.invoke('auto-switch:get-config'),
  saveAutoSwitchConfig: (config) => ipcRenderer.invoke('auto-switch:save-config', config),
  setAutoSwitchEnabled: (enabled) => ipcRenderer.invoke('auto-switch:set-enabled', enabled),
  scanRunningApps: (includeSystem = false) => ipcRenderer.invoke('auto-switch:scan-running', Boolean(includeSystem)),
  scanInstalledApps: () => ipcRenderer.invoke('auto-switch:scan-installed'),
  selectExeFile: () => ipcRenderer.invoke('auto-switch:select-exe'),
  getFileIcon: (exePath) => ipcRenderer.invoke('auto-switch:get-file-icon', exePath),
  getRecentForegroundApps: () => ipcRenderer.invoke('auto-switch:get-recent'),
  notifyAutoSwitchResult: (payload) => ipcRenderer.send('auto-switch:notify', payload),
  showSystemNotification: (payload) => ipcRenderer.send('system:notify', payload),
  setOverlayTheme: (theme) => ipcRenderer.send('notification:set-theme', theme),
  previewNotification: (payload) => ipcRenderer.invoke('notification:preview', payload),
  onAutoSwitchForeground: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('auto-switch:foreground', handler);
    return () => ipcRenderer.removeListener('auto-switch:foreground', handler);
  },
  onAutoSwitchConfigChanged: (callback) => {
    const handler = (event, config) => callback(config);
    ipcRenderer.on('auto-switch:config-changed', handler);
    return () => ipcRenderer.removeListener('auto-switch:config-changed', handler);
  },
  onLockKeyChange: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('notification:lock-key', handler);
    return () => ipcRenderer.removeListener('notification:lock-key', handler);
  },
  onBackgroundState: (callback) => {
    const handler = (event, state) => callback(state);
    ipcRenderer.on('app-background-state', handler);
    return () => ipcRenderer.removeListener('app-background-state', handler);
  },
  // OpenRGB SDK 零依赖本机 TCP 客户端桥接 (默认 127.0.0.1:6742)
  openRgbConnect: (payload) => ipcRenderer.invoke('openrgb:connect', payload),
  openRgbDisconnect: () => ipcRenderer.invoke('openrgb:disconnect'),
  openRgbStatus: () => ipcRenderer.invoke('openrgb:status'),
  openRgbSetCustomMode: (deviceIndex) => ipcRenderer.invoke('openrgb:set-custom-mode', deviceIndex),
  openRgbSetDirectMode: (deviceIndex) => ipcRenderer.invoke('openrgb:set-direct-mode', deviceIndex),
  openRgbUpdateLeds: (payload) => ipcRenderer.invoke('openrgb:update-leds', payload),
  openRgbEnvStatus: () => ipcRenderer.invoke('openrgb:env-status'),
  openRgbDownloadInstall: () => ipcRenderer.invoke('openrgb:download-install'),
  openRgbRemoveRuntime: (payload) => ipcRenderer.invoke('openrgb:remove-runtime', payload),
  openRgbLaunchServer: (payload) => ipcRenderer.invoke('openrgb:launch-server', payload),
  openRgbPickExe: () => ipcRenderer.invoke('openrgb:pick-exe'),
  openRgbOpenFolder: () => ipcRenderer.invoke('openrgb:open-folder'),
  openRgbOpenOfficialPage: () => ipcRenderer.invoke('openrgb:open-official-page'),
  onOpenRgbDownloadProgress: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('openrgb:download-progress', handler);
    return () => ipcRenderer.removeListener('openrgb:download-progress', handler);
  },
  // Windows WASAPI 系统内录音频回环能力探测
  checkSystemAudioLoopbackSupport: () => ipcRenderer.invoke('system-audio:check-support'),
  // 本地 AI / MCP 外部 Agent 直控桥接（默认关闭，严格仅绑定 127.0.0.1）
  aiMcpStatus: () => ipcRenderer.invoke('ai-mcp:status'),
  aiMcpConfigure: (payload) => ipcRenderer.invoke('ai-mcp:configure', payload),
  onAiBridgeCommand: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('ai-bridge:command', handler);
    return () => ipcRenderer.removeListener('ai-bridge:command', handler);
  },
  sendAiBridgeResult: (payload) => ipcRenderer.send('ai-bridge:result', payload),
  onAiMcpStatusChange: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('ai-mcp:status-change', handler);
    return () => ipcRenderer.removeListener('ai-mcp:status-change', handler);
  },
  onAiAgentState: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('ai-agent:state', handler);
    return () => ipcRenderer.removeListener('ai-agent:state', handler);
  },
  // 游戏联动 (CS2 GSI / Dota 2 GSI / 英雄联盟 API / 战争雷霆 HTTP / Forza UDP) 与多显示器屏光选择
  gameLinkStatus: () => ipcRenderer.invoke('game-link:status'),
  gameLinkConfigure: (payload) => ipcRenderer.invoke('game-link:configure', payload),
  gameLinkInstallCs2: (customDir) => ipcRenderer.invoke('game-link:install-cs2', customDir),
  gameLinkRemoveCs2: (customDir) => ipcRenderer.invoke('game-link:remove-cs2', customDir),
  gameLinkInstallDota2: (customDir) => ipcRenderer.invoke('game-link:install-dota2', customDir),
  gameLinkRemoveDota2: (customDir) => ipcRenderer.invoke('game-link:remove-dota2', customDir),
  onGameLinkState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('game-link:state', handler);
    return () => ipcRenderer.removeListener('game-link:state', handler);
  },
  onGameLinkStatusChange: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('game-link:status-change', handler);
    return () => ipcRenderer.removeListener('game-link:status-change', handler);
  },
  screenSyncListDisplays: () => ipcRenderer.invoke('screen-sync:list-displays'),
  screenSyncSelectDisplay: (sourceId) => ipcRenderer.invoke('screen-sync:select-display', sourceId),
  // 统一轻量化 Rust 原生后台守护进程（WASAPI 任意播放设备 / 按软件 PID 内录 / 未来 DXGI 与离窗推流）
  nativeDaemonStatus: () => ipcRenderer.invoke('native-daemon:status'),
  getSystemIdleTime: () => ipcRenderer.invoke('system:get-idle-time'),
  nativeDaemonAudioList: () => ipcRenderer.invoke('native-daemon:audio-list'),
  nativeDaemonAudioStart: (opts) => ipcRenderer.invoke('native-daemon:audio-start', opts),
  nativeDaemonAudioStop: () => ipcRenderer.invoke('native-daemon:audio-stop'),
  onNativeDaemonAudioSpectrum: (callback) => {
    const handler = (_event, packet) => callback(packet);
    ipcRenderer.on('native-daemon:audio-spectrum', handler);
    return () => ipcRenderer.removeListener('native-daemon:audio-spectrum', handler);
  },
  nativeDaemonScreenList: () => ipcRenderer.invoke('native-daemon:screen-list'),
  nativeDaemonScreenStart: (opts) => ipcRenderer.invoke('native-daemon:screen-start', opts),
  nativeDaemonScreenStop: () => ipcRenderer.invoke('native-daemon:screen-stop'),
  onNativeDaemonScreenFrame: (callback) => {
    const handler = (_event, packet) => callback(packet);
    ipcRenderer.on('native-daemon:screen-frame', handler);
    return () => ipcRenderer.removeListener('native-daemon:screen-frame', handler);
  },
  nativeDaemonLightingConfigure: (cfg) => ipcRenderer.invoke('native-daemon:lighting-configure', cfg),
  nativeDaemonLightingSetHeadless: (active) => ipcRenderer.invoke('native-daemon:lighting-set-headless', active),
  nativeDaemonLightingStop: () => ipcRenderer.invoke('native-daemon:lighting-stop'),
  nativeDaemonBatteryConfigure: (cfg) => ipcRenderer.invoke('native-daemon:battery-configure', cfg),
  nativeDaemonBatteryUpdate: (devices) => ipcRenderer.invoke('native-daemon:battery-update', devices),
  nativeDaemonBatterySnapshot: () => ipcRenderer.invoke('native-daemon:battery-snapshot'),
  // 受控原生 HID 通信代理（经 openflux-daemon.exe，强制精确 VID:PID 与权限白名单）
  nativeHidEnumerate: (payload) => ipcRenderer.invoke('native-hid:enumerate', payload),
  nativeHidSendFeature: (payload) => ipcRenderer.invoke('native-hid:send-feature', payload),
  nativeHidGetFeature: (payload) => ipcRenderer.invoke('native-hid:get-feature', payload),
  nativeHidExchangeFeature: (payload) => ipcRenderer.invoke('native-hid:exchange-feature', payload),
  nativeHidSendOutput: (payload) => ipcRenderer.invoke('native-hid:send-output', payload),
  nativeHidReadInput: (payload) => ipcRenderer.invoke('native-hid:read-input', payload),
  rgbNetworkSendFrame: (payload) => ipcRenderer.invoke('rgb-network:send-frame', payload),
  rgbNetworkStopAll: () => ipcRenderer.invoke('rgb-network:stop-all'),
});
