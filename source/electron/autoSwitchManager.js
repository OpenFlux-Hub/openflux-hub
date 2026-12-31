const { app, dialog, Notification } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const RULES_FILENAME = 'app-profile-rules.json';
const MAX_RECENT_APPS = 12;
const MAX_ICON_CACHE = 256;
const MODAL_TEMP_WATCH_MS = 180000; // 3 minutes idle auto-stop when main toggle is OFF

const ALL_DEVICES_SCOPE = '__all__';

function createDefaultConfig() {
  return {
    enabled: false,
    notify: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: {},
    deviceLabels: {},
    rules: [],
  };
}

function sanitizeSlotMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || '').trim();
    const val = String(v || '').trim();
    if (key && val) {
      out[key] = val;
    }
  }
  return out;
}

function sanitizeDeviceLabels(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || '').trim();
    const val = typeof v === 'string' ? v.trim() : '';
    if (key && val) {
      out[key] = val;
    }
  }
  return out;
}

function resolveTargetDeviceKey(rawTarget, slotsByDevice) {
  if (typeof rawTarget === 'string' && rawTarget.trim()) {
    return rawTarget.trim();
  }
  const keys = Object.keys(slotsByDevice || {});
  if (!keys.includes(ALL_DEVICES_SCOPE) && keys.length === 1) {
    return keys[0];
  }
  return ALL_DEVICES_SCOPE;
}

function normalizeRule(r, idx = 0) {
  if (!r || typeof r !== 'object') return null;
  const exePath = String(r.exePath || '').trim();
  const exeName = String(r.exeName || (exePath ? path.basename(exePath) : '')).trim();
  if (!exeName && !exePath) return null;
  const baseName = exeName ? exeName.replace(/\.exe$/i, '') : 'Unknown';
  const name = String(r.name || baseName).trim() || baseName;
  const slotsByDevice = sanitizeSlotMap(r.slotsByDevice);
  const targetDeviceKey = resolveTargetDeviceKey(r.targetDeviceKey, slotsByDevice);
  const rule = {
    id: String(r.id || `rule-${Date.now()}-${idx}`),
    name,
    exeName,
    exePath,
    enabled: r.enabled !== false,
    targetDeviceKey,
    slotsByDevice,
  };
  if (typeof r.iconDataUrl === 'string' && r.iconDataUrl.startsWith('data:')) {
    rule.iconDataUrl = r.iconDataUrl;
  }
  return rule;
}

function normalizeConfig(raw) {
  const base = createDefaultConfig();
  if (!raw || typeof raw !== 'object') return base;
  return {
    enabled: Boolean(raw.enabled),
    notify: raw.notify !== false,
    fallbackMode: raw.fallbackMode === 'keep' ? 'keep' : 'default',
    defaultSlotsByDevice: sanitizeSlotMap(raw.defaultSlotsByDevice),
    deviceLabels: sanitizeDeviceLabels(raw.deviceLabels),
    rules: Array.isArray(raw.rules)
      ? raw.rules.map((r, i) => normalizeRule(r, i)).filter(Boolean)
      : [],
  };
}

function deriveDisplayName(exeName, exePath, title) {
  const cleanExe = String(exeName || (exePath ? path.basename(exePath) : '')).trim();
  if (cleanExe) {
    return cleanExe.replace(/\.exe$/i, '');
  }
  return String(title || 'Unknown App').trim() || 'Unknown App';
}

function resolveWatcherPath() {
  const candidates = [];
  if (app.isPackaged && process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'bin', 'astraflux-watcher.exe'));
  }
  candidates.push(path.join(__dirname, 'bin', 'astraflux-watcher.exe'));
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'bin', 'astraflux-watcher.exe'));
  }
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch {}
  }
  return null;
}

function createAutoSwitchManager({ getMainWindow, onConfigChanged, onLockKeyEvent, onNotification } = {}) {
  let config = createDefaultConfig();
  let watcherProc = null;
  let currentWatcherMode = null;
  let watcherLineBuffer = '';
  let isStoppingWatcher = false;
  let restartTimer = null;
  let restartAttempts = 0;
  let tempWatchTimer = null;
  let tempWatchActive = false;
  let lockKeyWatchEnabled = false;
  let latestFullscreenState = null;
  const pendingFullscreenResolvers = [];

  const recentApps = [];
  const iconCache = new Map();

  const getConfigPath = () => path.join(app.getPath('userData'), RULES_FILENAME);

  const loadConfig = () => {
    try {
      const p = getConfigPath();
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
        config = normalizeConfig(parsed);
        return config;
      }
    } catch (e) {
      console.warn('[AutoSwitch] Failed to read rules config:', e?.message || e);
    }
    config = createDefaultConfig();
    return config;
  };

  const persistConfig = (next) => {
    config = normalizeConfig(next);
    try {
      const p = getConfigPath();
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(p, JSON.stringify(config, null, 2), 'utf-8');
    } catch (e) {
      console.error('[AutoSwitch] Failed to save rules config:', e?.message || e);
    }
    return config;
  };

  const broadcastToRenderer = (channel, payload) => {
    try {
      const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        win.webContents.send(channel, payload);
      }
    } catch {}
  };

  const notifyConfigChanged = () => {
    broadcastToRenderer('auto-switch:config-changed', config);
    if (typeof onConfigChanged === 'function') {
      try {
        onConfigChanged(config);
      } catch {}
    }
  };

  const getFileIcon = async (exePath) => {
    const cleanPath = String(exePath || '').trim();
    if (!cleanPath) return null;
    const key = cleanPath.toLowerCase();
    if (iconCache.has(key)) {
      return iconCache.get(key);
    }
    let dataUrl = null;
    try {
      if (fs.existsSync(cleanPath)) {
        const img = await app.getFileIcon(cleanPath, { size: 'normal' });
        if (img && !img.isEmpty()) {
          dataUrl = img.toDataURL();
        }
      }
    } catch {
      dataUrl = null;
    }
    if (iconCache.size >= MAX_ICON_CACHE) {
      const oldestKey = iconCache.keys().next().value;
      if (oldestKey !== undefined) iconCache.delete(oldestKey);
    }
    iconCache.set(key, dataUrl);
    return dataUrl;
  };

  const attachIconsBatch = async (items, maxBatch = 48) => {
    if (!Array.isArray(items) || items.length === 0) return [];
    const results = items.slice();
    const limit = Math.min(results.length, maxBatch);
    const concurrency = 6;
    let cursor = 0;

    const worker = async () => {
      while (cursor < limit) {
        const idx = cursor++;
        const item = results[idx];
        if (!item || item.iconDataUrl || !item.exePath) continue;
        const iconDataUrl = await getFileIcon(item.exePath);
        if (iconDataUrl) {
          results[idx] = { ...item, iconDataUrl };
        }
      }
    };

    const workers = [];
    for (let i = 0; i < Math.min(concurrency, limit); i++) {
      workers.push(worker());
    }
    await Promise.all(workers);
    return results;
  };

  const pushRecentApp = (entry) => {
    const dedupKey = String(entry.exePath || entry.exeName || '').toLowerCase();
    if (!dedupKey) return;
    const existingIdx = recentApps.findIndex(
      (item) => String(item.exePath || item.exeName || '').toLowerCase() === dedupKey
    );
    if (existingIdx !== -1) {
      recentApps.splice(existingIdx, 1);
    }
    recentApps.unshift(entry);
    if (recentApps.length > MAX_RECENT_APPS) {
      recentApps.length = MAX_RECENT_APPS;
    }
  };

  const handleWatcherLine = async (line) => {
    const trimmed = String(line || '').trim();
    if (!trimmed) return;
    let parsed = null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (!parsed) return;

    if (parsed.type === 'fullscreen') {
      if (parsed.fullscreen && typeof parsed.fullscreen === 'object') {
        latestFullscreenState = parsed.fullscreen;
      }
      while (pendingFullscreenResolvers.length > 0) {
        const resolve = pendingFullscreenResolvers.shift();
        try {
          resolve(latestFullscreenState);
        } catch {}
      }
      return;
    }

    if (parsed.type === 'lock_key') {
      const key = String(parsed.key || '').trim();
      if (key !== 'CapsLock' && key !== 'NumLock' && key !== 'ScrollLock') return;
      if (parsed.fullscreen && typeof parsed.fullscreen === 'object') {
        latestFullscreenState = parsed.fullscreen;
      }
      const ev = {
        type: 'lock_key',
        key,
        active: Boolean(parsed.active),
        ts: Number(parsed.ts) || Date.now(),
        fullscreen: parsed.fullscreen || latestFullscreenState || null,
      };
      if (typeof onLockKeyEvent === 'function') {
        try {
          onLockKeyEvent(ev);
        } catch {}
      }
      broadcastToRenderer('notification:lock-key', ev);
      return;
    }

    if (parsed.type && parsed.type !== 'fg') return;

    if (parsed.fullscreen && typeof parsed.fullscreen === 'object') {
      latestFullscreenState = parsed.fullscreen;
    }

    const exePath = String(parsed.path || parsed.exePath || '').trim();
    const exeName = String(parsed.exe || parsed.exeName || (exePath ? path.basename(exePath) : '')).trim();
    if (!exeName && !exePath) return;

    const title = String(parsed.title || '').trim();
    const name = String(parsed.name || deriveDisplayName(exeName, exePath, title)).trim();
    const pid = Number(parsed.pid) || 0;
    const ts = Number(parsed.ts) || Date.now();
    const iconDataUrl = exePath ? await getFileIcon(exePath) : null;

    const fgEvent = {
      name,
      exeName,
      exePath,
      title,
      pid,
      ts,
      ...(iconDataUrl ? { iconDataUrl } : {}),
    };

    pushRecentApp({
      name,
      exeName,
      exePath,
      title,
      ts,
      ...(iconDataUrl ? { iconDataUrl } : {}),
    });

    broadcastToRenderer('auto-switch:foreground', fgEvent);
  };

  const clearRestartTimer = () => {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const clearTempWatchTimer = () => {
    if (tempWatchTimer) {
      clearTimeout(tempWatchTimer);
      tempWatchTimer = null;
    }
  };

  const getDesiredWatcherMode = () => {
    const needForeground = Boolean(config.enabled || tempWatchActive);
    const needLocks = Boolean(lockKeyWatchEnabled);
    if (needForeground && needLocks) return 'both';
    if (needForeground) return 'fg';
    if (needLocks) return 'locks';
    return null;
  };

  const getWatcherArgsForMode = (mode) => {
    if (mode === 'both') return ['--watch', '--locks'];
    if (mode === 'fg') return ['--watch'];
    if (mode === 'locks') return ['--watch-locks'];
    return null;
  };

  const terminateWatcherProc = () => {
    isStoppingWatcher = true;
    clearRestartTimer();
    const proc = watcherProc;
    watcherProc = null;
    currentWatcherMode = null;
    watcherLineBuffer = '';
    if (!proc) return;
    try {
      if (proc.stdin && !proc.stdin.destroyed) {
        try {
          proc.stdin.write('quit\n');
        } catch {}
        try {
          proc.stdin.end();
        } catch {}
      }
    } catch {}
    try {
      if (!proc.killed) {
        proc.kill();
      }
    } catch {}
  };

  const startWatcher = (requestedMode = getDesiredWatcherMode()) => {
    const mode = requestedMode;
    if (!mode) {
      terminateWatcherProc();
      return false;
    }
    if (watcherProc && currentWatcherMode === mode) {
      return true;
    }
    if (watcherProc && currentWatcherMode !== mode) {
      terminateWatcherProc();
    }

    const watcherPath = resolveWatcherPath();
    const args = getWatcherArgsForMode(mode);
    if (!watcherPath || !args) {
      return false;
    }

    clearRestartTimer();
    isStoppingWatcher = false;
    watcherLineBuffer = '';

    try {
      const child = spawn(watcherPath, args, {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      });
      watcherProc = child;
      currentWatcherMode = mode;

      if (child.stdout) {
        child.stdout.setEncoding('utf-8');
        child.stdout.on('data', (chunk) => {
          if (watcherProc !== child) return;
          watcherLineBuffer += chunk;
          let nlIdx = watcherLineBuffer.indexOf('\n');
          while (nlIdx !== -1) {
            const line = watcherLineBuffer.slice(0, nlIdx);
            watcherLineBuffer = watcherLineBuffer.slice(nlIdx + 1);
            handleWatcherLine(line).catch(() => {});
            nlIdx = watcherLineBuffer.indexOf('\n');
          }
        });
      }

      child.on('error', (err) => {
        console.warn('[AutoSwitch] Watcher spawn error:', err?.message || err);
        if (watcherProc === child) {
          watcherProc = null;
          currentWatcherMode = null;
        }
      });

      child.on('exit', () => {
        if (watcherProc !== child) return;
        watcherProc = null;
        currentWatcherMode = null;
        watcherLineBuffer = '';
        const nextMode = getDesiredWatcherMode();
        if (!isStoppingWatcher && nextMode && restartAttempts < 5) {
          const delayMs = Math.min(15000, 1000 * Math.pow(2, restartAttempts));
          restartAttempts += 1;
          clearRestartTimer();
          restartTimer = setTimeout(() => {
            restartTimer = null;
            const retryMode = getDesiredWatcherMode();
            if (!isStoppingWatcher && retryMode) {
              startWatcher(retryMode);
            }
          }, delayMs);
        }
      });

      restartAttempts = 0;
      return true;
    } catch (e) {
      console.warn('[AutoSwitch] Failed to start watcher:', e?.message || e);
      watcherProc = null;
      currentWatcherMode = null;
      return false;
    }
  };

  const stopWatcher = () => {
    clearTempWatchTimer();
    tempWatchActive = false;
    terminateWatcherProc();
  };

  const syncWatcherState = () => {
    const mode = getDesiredWatcherMode();
    if (mode) {
      startWatcher(mode);
    } else {
      terminateWatcherProc();
    }
  };

  const setLockKeyWatchEnabled = (enabled) => {
    const next = Boolean(enabled);
    if (lockKeyWatchEnabled !== next) {
      lockKeyWatchEnabled = next;
      syncWatcherState();
    }
    return { ok: true, enabled: lockKeyWatchEnabled };
  };

  const touchTempWatch = () => {
    if (config.enabled) {
      syncWatcherState();
      return;
    }
    tempWatchActive = true;
    syncWatcherState();
    clearTempWatchTimer();
    tempWatchTimer = setTimeout(() => {
      tempWatchTimer = null;
      tempWatchActive = false;
      syncWatcherState();
    }, MODAL_TEMP_WATCH_MS);
  };

  const runWatcherOnce = (args, timeoutMs = 8000) => {
    return new Promise((resolve) => {
      const watcherPath = resolveWatcherPath();
      if (!watcherPath) {
        resolve({ ok: false, stdout: '' });
        return;
      }
      let settled = false;
      let stdout = '';
      let proc = null;

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok, stdout });
      };

      const timer = setTimeout(() => {
        try {
          proc?.kill();
        } catch {}
        finish(false);
      }, timeoutMs);

      try {
        proc = spawn(watcherPath, args, {
          stdio: ['ignore', 'pipe', 'ignore'],
          windowsHide: true,
        });
        if (proc.stdout) {
          proc.stdout.setEncoding('utf-8');
          proc.stdout.on('data', (chunk) => {
            stdout += chunk;
          });
        }
        proc.on('error', () => finish(false));
        proc.on('close', (code) => finish(code === 0));
      } catch {
        finish(false);
      }
    });
  };

  const scanRunningApps = async (includeSystem = false) => {
    touchTempWatch();
    const args = includeSystem ? ['--scan-running', '--include-system'] : ['--scan-running'];
    const res = await runWatcherOnce(args, 6000);
    if (!res.ok || !res.stdout) return [];
    try {
      const raw = JSON.parse(res.stdout.trim());
      if (!Array.isArray(raw)) return [];
      const normalized = raw
        .map((item) => {
          const exePath = String(item?.path || item?.exePath || '').trim();
          const exeName = String(item?.exe || item?.exeName || (exePath ? path.basename(exePath) : '')).trim();
          if (!exeName && !exePath) return null;
          const title = String(item?.title || '').trim();
          const name = String(item?.name || deriveDisplayName(exeName, exePath, title)).trim();
          return {
            name,
            exeName,
            exePath,
            title,
            pid: Number(item?.pid) || 0,
          };
        })
        .filter(Boolean);
      return await attachIconsBatch(normalized, 48);
    } catch {
      return [];
    }
  };

  const scanInstalledApps = async () => {
    const res = await runWatcherOnce(['--scan-installed'], 12000);
    if (!res.ok || !res.stdout) return [];
    try {
      const raw = JSON.parse(res.stdout.trim());
      if (!Array.isArray(raw)) return [];
      const normalized = raw
        .map((item) => {
          const exePath = String(item?.path || item?.exePath || '').trim();
          const exeName = String(item?.exe || item?.exeName || (exePath ? path.basename(exePath) : '')).trim();
          if (!exeName && !exePath) return null;
          const name = String(item?.name || deriveDisplayName(exeName, exePath, '')).trim();
          return {
            name,
            exeName,
            exePath,
            source: String(item?.source || 'registry').trim(),
          };
        })
        .filter(Boolean);
      return await attachIconsBatch(normalized, 64);
    } catch {
      return [];
    }
  };

  const selectExeFile = async () => {
    const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
    try {
      const res = await dialog.showOpenDialog(win || undefined, {
        title: '选择游戏或应用程序 (.exe)',
        filters: [{ name: '可执行文件 (*.exe)', extensions: ['exe'] }],
        properties: ['openFile'],
      });
      if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
        return { canceled: true };
      }
      const exePath = res.filePaths[0];
      const exeName = path.basename(exePath);
      const name = exeName.replace(/\.exe$/i, '') || exeName;
      const iconDataUrl = await getFileIcon(exePath);
      return {
        canceled: false,
        name,
        exeName,
        exePath,
        ...(iconDataUrl ? { iconDataUrl } : {}),
      };
    } catch (e) {
      console.warn('[AutoSwitch] selectExeFile failed:', e?.message || e);
      return { canceled: true };
    }
  };

  const getRecentForegroundApps = () => {
    touchTempWatch();
    return recentApps.slice();
  };

  const trimElectronWorkingSets = async () => {
    if (process.platform !== 'win32') return false;
    const pidSet = new Set();
    if (Number.isInteger(process.pid) && process.pid > 0) {
      pidSet.add(process.pid);
    }
    try {
      const metrics = app.getAppMetrics();
      if (Array.isArray(metrics)) {
        for (const m of metrics) {
          if (Number.isInteger(m?.pid) && m.pid > 0) {
            pidSet.add(m.pid);
          }
        }
      }
    } catch {}
    if (pidSet.size === 0) return false;
    const args = ['--trim-pids', ...Array.from(pidSet).map(String)];
    const res = await runWatcherOnce(args, 4000);
    return res.ok;
  };

  const queryFullscreenState = async () => {
    if (process.platform !== 'win32') return null;
    if (watcherProc && watcherProc.stdin && !watcherProc.stdin.destroyed && watcherProc.stdin.writable) {
      return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(val || latestFullscreenState || null);
        };
        const timer = setTimeout(() => {
          const idx = pendingFullscreenResolvers.indexOf(finish);
          if (idx >= 0) pendingFullscreenResolvers.splice(idx, 1);
          finish(latestFullscreenState);
        }, 160);
        pendingFullscreenResolvers.push(finish);
        try {
          watcherProc.stdin.write('fullscreen\n');
        } catch {
          finish(latestFullscreenState);
        }
      });
    }
    const res = await runWatcherOnce(['--fullscreen-state'], 500);
    if (res.ok && res.stdout) {
      try {
        const parsed = JSON.parse(res.stdout.trim());
        if (parsed && typeof parsed === 'object') {
          latestFullscreenState = parsed;
          return parsed;
        }
      } catch {}
    }
    return latestFullscreenState;
  };

  const showSystemNotification = (payload) => {
    if (typeof onNotification === 'function' && !payload?.forceSystem) {
      try {
        onNotification(payload);
        return true;
      } catch (e) {
        console.warn('[AutoSwitch] Custom overlay notification failed:', e?.message || e);
      }
    }
    try {
      if (typeof Notification?.isSupported === 'function' && !Notification.isSupported()) return false;
      const title = String(payload?.title || 'OpenFlux Hub').trim();
      const body = String(payload?.body || '').trim();
      if (!body && !title) return false;
      const notification = new Notification({
        title,
        body,
        silent: payload?.silent !== false,
      });
      notification.show();
      return true;
    } catch (e) {
      console.warn('[AutoSwitch] System notification failed:', e?.message || e);
      return false;
    }
  };

  const notifyAutoSwitchResult = (payload) => {
    if (config.notify === false) return false;
    return showSystemNotification({
      badge: 'AUTO',
      ...payload,
      kind: 'auto',
      silent: true,
    });
  };

  const init = () => {
    loadConfig();
    syncWatcherState();
    return config;
  };

  const getConfig = () => config;

  const saveConfig = (next) => {
    const saved = persistConfig(next);
    if (saved.enabled) {
      clearTempWatchTimer();
      tempWatchActive = false;
    }
    syncWatcherState();
    notifyConfigChanged();
    return { ok: true, config: saved };
  };

  const setEnabled = (enabled) => {
    const nextEnabled = Boolean(enabled);
    const saved = persistConfig({ ...config, enabled: nextEnabled });
    if (nextEnabled) {
      clearTempWatchTimer();
      tempWatchActive = false;
    } else {
      clearTempWatchTimer();
      tempWatchActive = false;
    }
    syncWatcherState();
    notifyConfigChanged();
    return { ok: true, enabled: saved.enabled };
  };

  return {
    init,
    getConfig,
    saveConfig,
    setEnabled,
    scanRunningApps,
    scanInstalledApps,
    selectExeFile,
    getFileIcon,
    getRecentForegroundApps,
    trimElectronWorkingSets,
    notifyAutoSwitchResult,
    showSystemNotification,
    queryFullscreenState,
    setLockKeyWatchEnabled,
    startWatcher,
    stopWatcher,
    resolveWatcherPath,
  };
}

module.exports = {
  createAutoSwitchManager,
  createDefaultConfig,
  normalizeConfig,
  resolveWatcherPath,
};
