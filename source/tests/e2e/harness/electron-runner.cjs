'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { app, BrowserWindow, ipcMain, session } = require('electron');

// Parse --user-data-dir=<dir> before app.whenReady()
const argUserData = process.argv.find((a) => a.startsWith('--user-data-dir='));
let userDataDir = argUserData ? argUserData.slice('--user-data-dir='.length) : '';
let runnerOwnedTempDir = false;

if (!userDataDir) {
  const baseTmp = path.join(__dirname, '..', '.tmp');
  fs.mkdirSync(baseTmp, { recursive: true });
  userDataDir = fs.mkdtempSync(path.join(baseTmp, 'runner-'));
  runnerOwnedTempDir = true;
} else {
  fs.mkdirSync(userDataDir, { recursive: true });
}

app.setPath('userData', userDataDir);
// Do NOT call requestSingleInstanceLock() so multiple test files can run concurrently.
app.on('window-all-closed', () => {});

const DEFAULT_DIST_HTML = path.resolve(__dirname, '..', '..', '..', 'dist', 'index.html');
const PRELOAD_PATH = path.resolve(__dirname, 'mock-hid-preload.cjs');

let mainWindow = null;
let currentPartition = 'default';
const webContentsPartitions = new Map();
const configuredPartitions = new Set();

function getPartitionKey(event) {
  const wcId = event?.sender?.id;
  if (wcId !== undefined && webContentsPartitions.has(wcId)) {
    return webContentsPartitions.get(wcId);
  }
  return currentPartition || 'default';
}

function getSafePartitionSuffix(partitionKey) {
  return String(partitionKey || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getDisclaimerFilePath(partitionKey) {
  return path.join(userDataDir, `disclaimer-record-${getSafePartitionSuffix(partitionKey)}.json`);
}

function getSettingsFilePath(partitionKey) {
  return path.join(userDataDir, `app-settings-${getSafePartitionSuffix(partitionKey)}.json`);
}

const DEFAULT_ELECTRON_STATE = {
  appVersionInfo: {
    version: '1.1.7',
    channel: 'release',
    isBeta: false,
    buildTimeCode: '26.11.01.2',
    buildDate: '2026-11-01',
  },
  disclaimerAccepted: true,
  appSettings: {
    autoLaunch: false,
    launchMinimizeToTray: false,
    closeAction: 'exit',
    autoUpdate: true,
  },
  failSyncAppSettings: false,
  deviceDb: { version: '2026.10.20.1', devices: {} },
  cloudManifestOverride: null,
};

let electronState = {
  ...DEFAULT_ELECTRON_STATE,
  appVersionInfo: { ...DEFAULT_ELECTRON_STATE.appVersionInfo },
  appSettings: { ...DEFAULT_ELECTRON_STATE.appSettings },
  deviceDb: { ...DEFAULT_ELECTRON_STATE.deviceDb },
};

let hidScenario = {
  devices: [],
};

const telemetry = {
  consoleErrors: [],
  consoleWarnings: [],
  pageErrors: [],
  ipcCalls: [],
  hidSentReports: [],
  externalUrls: [],
  externalRequests: [],
  quitRequested: false,
  renderProcessGone: false,
};

function resetTelemetry() {
  telemetry.consoleErrors = [];
  telemetry.consoleWarnings = [];
  telemetry.pageErrors = [];
  telemetry.ipcCalls = [];
  telemetry.hidSentReports = [];
  telemetry.externalUrls = [];
  telemetry.externalRequests = [];
  telemetry.quitRequested = false;
  telemetry.renderProcessGone = false;
}

function recordIpc(channel, argsSummary) {
  telemetry.ipcCalls.push({
    timestamp: Date.now(),
    channel,
    args: argsSummary,
  });
}

function configureSession(ses, partitionKey) {
  if (!ses || configuredPartitions.has(partitionKey)) return;
  configuredPartitions.add(partitionKey);

  ses.setPermissionCheckHandler(() => true);
  ses.setDevicePermissionHandler(() => true);
  ses.setPermissionRequestHandler((_wc, _perm, callback) => callback(true));

  ses.webRequest.onBeforeRequest((details, callback) => {
    const url = String(details.url || '');
    if (
      (url.startsWith('http://') || url.startsWith('https://')) &&
      !url.startsWith('http://127.0.0.1') &&
      !url.startsWith('http://localhost')
    ) {
      telemetry.externalRequests.push({
        timestamp: Date.now(),
        method: details.method,
        url,
        resourceType: details.resourceType,
      });
    }
    callback({ cancel: false });
  });
}

// Synchronous init state for preload
ipcMain.on('e2e-get-init-state', (event) => {
  event.returnValue = {
    hidScenario,
    electronState,
  };
});

ipcMain.on('e2e-page-error', (_event, message) => {
  telemetry.pageErrors.push(String(message));
});

ipcMain.on('e2e-hid-report', (_event, report) => {
  telemetry.hidSentReports.push(report);
});

// Window & App IPC matching source/electron/preload.js
ipcMain.on('window-minimize', () => {
  recordIpc('window-minimize');
  mainWindow?.minimize();
});

ipcMain.on('window-maximize', () => {
  recordIpc('window-maximize');
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('window-close', () => {
  recordIpc('window-close');
  mainWindow?.close();
});

ipcMain.on('quit-app', () => {
  recordIpc('quit-app');
  telemetry.quitRequested = true;
});

ipcMain.handle('quit-app', async () => {
  recordIpc('quit-app');
  telemetry.quitRequested = true;
  return { success: true };
});

ipcMain.handle('get-app-version', async () => {
  recordIpc('get-app-version');
  if (electronState.appVersionInfo === null) return null;
  const info = electronState.appVersionInfo || {};
  const version = info.version || '1.1.7';
  const isBeta = !!(info.isBeta || /beta|alpha|rc/i.test(version));
  const channel = info.channel || (isBeta ? 'beta' : 'release');
  return {
    version,
    channel: isBeta ? 'beta' : channel,
    isBeta,
    buildTimeCode: info.buildTimeCode ?? '',
    buildDate: info.buildDate ?? '',
  };
});

ipcMain.handle('get-disclaimer-status', async (event) => {
  recordIpc('get-disclaimer-status');
  const info = electronState.appVersionInfo || { version: '1.1.7', channel: 'release', isBeta: false };
  const version = info.version || '1.1.7';
  const isBeta = !!(info.isBeta || /beta|alpha|rc/i.test(version));
  const channel = info.channel || (isBeta ? 'beta' : 'release');

  if (electronState.disclaimerAccepted === true) {
    return { accepted: true, version, channel, isBeta };
  }

  const recordPath = getDisclaimerFilePath(getPartitionKey(event));
  if (fs.existsSync(recordPath)) {
    try {
      const rec = JSON.parse(fs.readFileSync(recordPath, 'utf-8'));
      if (rec && rec.accepted && rec.version === version) {
        return { accepted: true, version, channel, isBeta };
      }
    } catch (e) {}
  }

  return { accepted: false, version, channel, isBeta, reason: 'no_record' };
});

ipcMain.handle('set-disclaimer-accepted', async (event, payload) => {
  recordIpc('set-disclaimer-accepted', payload);
  const info = electronState.appVersionInfo || { version: '1.1.7', channel: 'release', isBeta: false };
  const version = info.version || '1.1.7';
  const isBeta = !!(info.isBeta || /beta|alpha|rc/i.test(version));
  const channel = info.channel || (isBeta ? 'beta' : 'release');

  const record = {
    accepted: true,
    version,
    channel,
    acceptedAt: new Date().toISOString(),
    ...(payload || {}),
  };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(getDisclaimerFilePath(getPartitionKey(event)), JSON.stringify(record, null, 2), 'utf-8');
  electronState.disclaimerAccepted = true;
  return { success: true, record };
});

ipcMain.handle('get-app-settings', async (event) => {
  recordIpc('get-app-settings');
  const settingsPath = getSettingsFilePath(getPartitionKey(event));
  if (fs.existsSync(settingsPath)) {
    try {
      return JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    } catch (e) {}
  }
  return electronState.appSettings;
});

const handleSyncAppSettings = async (event, newSettings) => {
  recordIpc('sync-app-settings', newSettings);
  if (electronState.failSyncAppSettings) {
    throw new Error('Injected syncAppSettings failure');
  }
  electronState.appSettings = { ...(electronState.appSettings || {}), ...(newSettings || {}) };
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(
    getSettingsFilePath(getPartitionKey(event)),
    JSON.stringify(electronState.appSettings, null, 2),
    'utf-8'
  );
  return { success: true, settings: electronState.appSettings };
};

ipcMain.handle('sync-app-settings', handleSyncAppSettings);
ipcMain.handle('save-app-settings', handleSyncAppSettings);

ipcMain.on('update-tray-devices', (_event, devices) => {
  recordIpc('update-tray-devices', Array.isArray(devices) ? devices.length : 0);
});

ipcMain.handle('get-scanned-hid-devices', async () => {
  recordIpc('get-scanned-hid-devices');
  return (hidScenario.devices || []).map((d) => ({
    vendorId: d.vendorId,
    productId: d.productId,
    productName: d.productName,
    serialNumber: d.serialNumber || d.sn || '',
    usagePage: d.usagePage ?? d.collections?.[0]?.usagePage ?? 0xffb0,
    usage: d.usage ?? d.collections?.[0]?.usage ?? 0x01,
  }));
});

ipcMain.handle('open-external-url', async (_event, url) => {
  recordIpc('open-external-url', url);
  telemetry.externalUrls.push(String(url));
  return { success: true };
});

ipcMain.handle('check-usb3-driver', async () => {
  recordIpc('check-usb3-driver');
  return { installed: true, foundInstaller: false };
});
ipcMain.handle('install-usb3-driver', async () => {
  recordIpc('install-usb3-driver');
  return { success: false, message: 'E2E mock' };
});
ipcMain.handle('select-driver-file', async () => ({ canceled: true }));
ipcMain.handle('select-json-file', async () => ({ canceled: true }));
ipcMain.handle('save-device-database', async (_e, db) => {
  recordIpc('save-device-database');
  electronState.deviceDb = db;
  return { success: true };
});
ipcMain.handle('save-device-database-bundle', async () => {
  recordIpc('save-device-database-bundle');
  return { success: true };
});
ipcMain.handle('load-device-database', async () => {
  recordIpc('load-device-database');
  return { success: true, data: electronState.deviceDb };
});
ipcMain.handle('export-green-patch', async () => ({ canceled: true }));
ipcMain.handle('download-and-install-app', async () => ({ success: false, message: 'E2E mock' }));
ipcMain.handle('open-logs-folder', async () => ({ success: true, path: path.join(userDataDir, 'logs') }));
ipcMain.handle('get-recent-logs', async () => ({ success: true, lines: [] }));
ipcMain.handle('get-logs-path', async () => path.join(userDataDir, 'logs'));
ipcMain.handle('log-error', async (_e, payload) => {
  recordIpc('log-error', payload);
  return { success: true };
});

async function createSessionWindow(body) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
    mainWindow = null;
  }

  resetTelemetry();

  electronState = {
    ...DEFAULT_ELECTRON_STATE,
    appVersionInfo: { ...DEFAULT_ELECTRON_STATE.appVersionInfo },
    appSettings: { ...DEFAULT_ELECTRON_STATE.appSettings },
    deviceDb: { ...DEFAULT_ELECTRON_STATE.deviceDb },
    ...(body.electronState && typeof body.electronState === 'object' ? body.electronState : {}),
  };
  hidScenario = {
    devices: [],
    ...(body.hidScenario && typeof body.hidScenario === 'object' ? body.hidScenario : {}),
  };

  const partition = body.partition || 'persist:case-' + Date.now();
  currentPartition = partition;
  const ses = session.fromPartition(partition);
  configureSession(ses, partition);

  if (body.clearStorage) {
    await ses.clearStorageData();
    for (const p of [
      getDisclaimerFilePath(partition),
      getSettingsFilePath(partition),
      path.join(userDataDir, 'disclaimer-record.json'),
      path.join(userDataDir, 'app-settings.json'),
    ]) {
      if (fs.existsSync(p)) fs.rmSync(p, { force: true });
    }
  }

  mainWindow = new BrowserWindow({
    width: Number(body.width) || 1380,
    height: Number(body.height) || 880,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD_PATH,
      partition,
      backgroundThrottling: false,
    },
  });
  const wcId = mainWindow.webContents.id;
  webContentsPartitions.set(wcId, partition);
  mainWindow.webContents.once('destroyed', () => {
    webContentsPartitions.delete(wcId);
  });

  // Electron 44 single-arg console-message event
  mainWindow.webContents.on('console-message', (details) => {
    const level = details?.level;
    const message = details?.message ?? '';
    if (level === 'error') {
      telemetry.consoleErrors.push(String(message));
    } else if (level === 'warning') {
      telemetry.consoleWarnings.push(String(message));
    }
  });

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    telemetry.renderProcessGone = details?.reason || 'gone';
  });

  if (body.url) {
    await mainWindow.loadURL(body.url);
  } else {
    const htmlPath = body.distPath ? path.resolve(body.distPath) : DEFAULT_DIST_HTML;
    const query = body.urlQuery && typeof body.urlQuery === 'object' ? body.urlQuery : undefined;
    await mainWindow.loadFile(htmlPath, query ? { query } : undefined);
  }

  if (electronState.cloudManifestOverride) {
    await mainWindow.webContents.executeJavaScript(
      `window.__e2eSetCloudManifest && window.__e2eSetCloudManifest(${JSON.stringify(electronState.cloudManifestOverride)});`,
      true
    );
  }

  const settleMs = typeof body.settleMs === 'number' ? body.settleMs : 220;
  if (settleMs > 0) {
    await new Promise((r) => setTimeout(r, settleMs));
  }

  return { ok: true, partition };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data === undefined ? null : data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

let server = null;

app.whenReady().then(() => {
  configureSession(session.defaultSession, '__default__');

  server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = reqUrl.pathname;

    try {
      if (req.method === 'POST' && pathname === '/session/new') {
        const body = await readJsonBody(req);
        const result = await createSessionWindow(body);
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && pathname === '/session/reload') {
        if (!mainWindow || mainWindow.isDestroyed()) {
          return sendJson(res, 400, { error: 'No active window' });
        }
        const body = await readJsonBody(req);
        const loadedPromise = new Promise((resolve, reject) => {
          const onLoad = () => {
            cleanup();
            resolve();
          };
          const onFail = (_e, code, desc) => {
            cleanup();
            reject(new Error(`Reload failed: ${code} ${desc}`));
          };
          const cleanup = () => {
            mainWindow?.webContents.removeListener('did-finish-load', onLoad);
            mainWindow?.webContents.removeListener('did-fail-load', onFail);
          };
          mainWindow.webContents.once('did-finish-load', onLoad);
          mainWindow.webContents.once('did-fail-load', onFail);
        });
        mainWindow.reload();
        await loadedPromise;
        if (electronState.cloudManifestOverride) {
          await mainWindow.webContents.executeJavaScript(
            `window.__e2eSetCloudManifest && window.__e2eSetCloudManifest(${JSON.stringify(electronState.cloudManifestOverride)});`,
            true
          );
        }
        const settleMs = typeof body.settleMs === 'number' ? body.settleMs : 220;
        if (settleMs > 0) await new Promise((r) => setTimeout(r, settleMs));
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'POST' && pathname === '/session/resize') {
        if (!mainWindow || mainWindow.isDestroyed()) {
          return sendJson(res, 400, { error: 'No active window' });
        }
        const body = await readJsonBody(req);
        const width = Number(body.width) || 1380;
        const height = Number(body.height) || 880;
        mainWindow.setContentSize(width, height);
        await new Promise((r) => setTimeout(r, 80));
        return sendJson(res, 200, { ok: true, width, height });
      }

      if (req.method === 'POST' && pathname === '/session/eval') {
        if (!mainWindow || mainWindow.isDestroyed()) {
          return sendJson(res, 400, { error: 'No active window' });
        }
        const body = await readJsonBody(req);
        const value = await mainWindow.webContents.executeJavaScript(String(body.script || 'null'), true);
        return sendJson(res, 200, { ok: true, value });
      }

      if (req.method === 'POST' && pathname === '/session/hid') {
        const body = await readJsonBody(req);
        if (Array.isArray(body.devices)) {
          hidScenario = { ...hidScenario, devices: body.devices };
        }
        if (body.clearLog) {
          telemetry.hidSentReports = [];
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          await mainWindow.webContents.executeJavaScript(
            `(() => {
              if (window.__e2eHid) {
                if (${Boolean(body.clearLog)}) window.__e2eHid.clearSentReports();
                window.__e2eHid.applyScenario(${JSON.stringify({
                  devices: hidScenario.devices,
                  emitEvents: body.emitEvents !== false,
                })});
              }
            })();`,
            true
          );
        }
        return sendJson(res, 200, { ok: true, deviceCount: hidScenario.devices.length });
      }

      if (req.method === 'POST' && pathname === '/session/electron') {
        const body = await readJsonBody(req);
        if (body.electronState && typeof body.electronState === 'object') {
          electronState = { ...electronState, ...body.electronState };
        }
        if (body.clearTelemetry) {
          resetTelemetry();
        }
        if (mainWindow && !mainWindow.isDestroyed() && body.electronState?.cloudManifestOverride !== undefined) {
          await mainWindow.webContents.executeJavaScript(
            `window.__e2eSetCloudManifest && window.__e2eSetCloudManifest(${JSON.stringify(electronState.cloudManifestOverride)});`,
            true
          );
        }
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'GET' && pathname === '/session/telemetry') {
        return sendJson(res, 200, { ...telemetry });
      }

      if (req.method === 'POST' && pathname === '/session/screenshot') {
        if (!mainWindow || mainWindow.isDestroyed()) {
          return sendJson(res, 400, { error: 'No active window' });
        }
        const body = await readJsonBody(req);
        const img = await mainWindow.webContents.capturePage();
        const buf = img.toPNG();
        if (body.outPath) {
          fs.mkdirSync(path.dirname(body.outPath), { recursive: true });
          fs.writeFileSync(body.outPath, buf);
          return sendJson(res, 200, { ok: true, bytes: buf.length, outPath: body.outPath });
        }
        return sendJson(res, 200, { ok: true, bytes: buf.length, base64: buf.toString('base64') });
      }

      if (req.method === 'POST' && pathname === '/shutdown') {
        sendJson(res, 200, { ok: true });
        setImmediate(() => {
          try {
            if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
          } catch (e) {}
          try {
            server?.close();
          } catch (e) {}
          if (runnerOwnedTempDir && fs.existsSync(userDataDir)) {
            try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch (e) {}
          }
          app.quit();
        });
        return;
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 500, { error: err?.message || String(err), stack: err?.stack });
    }
  });

  server.listen(0, '127.0.0.1', () => {
    const addr = server.address();
    process.stdout.write(`E2E_READY ${JSON.stringify({ port: addr.port, userDataDir })}\n`);
  });
});
