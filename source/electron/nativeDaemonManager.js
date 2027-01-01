/**
 * OpenFlux Hub — 统一轻量化 Rust 原生后台守护进程管理器（Main Process / CommonJS）
 *
 * 设计原则：
 * - 单一宿主守护进程 `openflux-daemon.exe` 按需唤醒各原生模块（watcher / WASAPI 音频 / 未来 DXGI 屏光与 HID 推流）
 * - 对应插件未启用或停止时，守护进程内部零采集线程、零句柄占用
 * - 主窗口不可见时可自动停止向渲染层回传高频频谱帧（保留后台直推能力）
 * - 严格通过 stdin/stdout NDJSON 通信，超时熔断、优雅退出、零僵尸进程
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function resolveDaemonPath(customPath = null) {
  if (customPath && fs.existsSync(customPath)) {
    return customPath;
  }
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'bin', 'openflux-daemon.exe'));
  }
  candidates.push(path.join(__dirname, 'bin', 'openflux-daemon.exe'));
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) return p;
    } catch {
      // ignore fs errors
    }
  }
  return null;
}

function createNativeDaemonManager(options = {}) {
  const {
    getMainWindow = () => null,
    onEvent = null,
    daemonPath = null,
  } = options;

  let proc = null;
  let lineBuffer = '';
  let nextReqId = 1;
  let isDisposing = false;
  let windowVisible = true;
  let capabilities = [];
  let ready = false;
  let lastError = null;
  let startingPromise = null;
  const pending = new Map();

  const sendToRenderer = (channel, payload) => {
    try {
      const win = typeof getMainWindow === 'function' ? getMainWindow() : null;
      if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
        win.webContents.send(channel, payload);
      }
    } catch {
      // ignore renderer errors
    }
  };

  const rejectAllPending = (reason) => {
    for (const [, entry] of pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
    }
    pending.clear();
  };

  const handleLine = (line) => {
    const trimmed = String(line || '').trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ready') {
      ready = true;
      capabilities = Array.isArray(msg.capabilities) ? msg.capabilities : [];
      return;
    }

    if (msg.type === 'reply' && msg.id !== undefined && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.ok) {
        entry.resolve(msg.data);
      } else {
        entry.reject(new Error(msg.error || 'Native daemon command failed'));
      }
      return;
    }

    if (msg.type === 'audio.spectrum') {
      if (windowVisible) {
        sendToRenderer('native-daemon:audio-spectrum', msg);
      }
      if (typeof onEvent === 'function') {
        try {
          onEvent(msg);
        } catch {
          // isolate subscriber error
        }
      }
      return;
    }

    if (msg.type === 'screen.frame') {
      if (windowVisible) {
        sendToRenderer('native-daemon:screen-frame', msg);
      }
      if (typeof onEvent === 'function') {
        try {
          onEvent(msg);
        } catch {
          // isolate subscriber error
        }
      }
      return;
    }

    if (typeof msg.type === 'string' && msg.type.startsWith('watcher.')) {
      if (typeof onEvent === 'function') {
        try {
          onEvent(msg);
        } catch {
          // isolate subscriber error
        }
      }
      sendToRenderer(`native-daemon:${msg.type.replace(/\./g, '-')}`, msg);
    }
  };

  const ensureStarted = async () => {
    if (proc && !proc.killed) {
      return true;
    }
    if (startingPromise) {
      return startingPromise;
    }
    const exePath = resolveDaemonPath(daemonPath);
    if (!exePath) {
      lastError = 'openflux-daemon.exe not found';
      return false;
    }

    isDisposing = false;
    ready = false;
    lineBuffer = '';

    startingPromise = new Promise((resolve) => {
      try {
        const child = spawn(exePath, [], {
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true,
        });
        proc = child;
        lastError = null;

        let settled = false;
        const finish = (ok) => {
          if (!settled) {
            settled = true;
            startingPromise = null;
            resolve(ok);
          }
        };

        const readyTimer = setTimeout(() => {
          finish(Boolean(proc && !proc.killed));
        }, 1200);

        if (child.stdout) {
          child.stdout.setEncoding('utf8');
          child.stdout.on('data', (chunk) => {
            if (proc !== child) return;
            lineBuffer += chunk;
            let nl = lineBuffer.indexOf('\n');
            while (nl !== -1) {
              const line = lineBuffer.slice(0, nl);
              lineBuffer = lineBuffer.slice(nl + 1);
              handleLine(line);
              if (ready && !settled) {
                clearTimeout(readyTimer);
                finish(true);
              }
              nl = lineBuffer.indexOf('\n');
            }
          });
        }

        if (child.stderr) {
          child.stderr.setEncoding('utf8');
          child.stderr.on('data', (chunk) => {
            const text = String(chunk || '').trim();
            if (text) lastError = text.slice(0, 240);
          });
        }

        child.on('error', (err) => {
          lastError = err?.message || String(err);
          clearTimeout(readyTimer);
          if (proc === child) {
            proc = null;
            ready = false;
            rejectAllPending(`Native daemon error: ${lastError}`);
          }
          finish(false);
        });

        child.on('exit', () => {
          clearTimeout(readyTimer);
          if (proc === child) {
            proc = null;
            ready = false;
            lineBuffer = '';
            rejectAllPending(isDisposing ? 'Native daemon stopped' : 'Native daemon exited unexpectedly');
          }
          finish(false);
        });
      } catch (err) {
        lastError = err?.message || String(err);
        startingPromise = null;
        resolve(false);
      }
    });

    return startingPromise;
  };

  const request = async (cmd, payload = {}, timeoutMs = 4500) => {
    const ok = await ensureStarted();
    if (!ok || !proc || !proc.stdin || proc.stdin.destroyed) {
      throw new Error(lastError || 'Native daemon is unavailable');
    }
    const id = nextReqId;
    nextReqId += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error(`Native daemon request timeout (${cmd})`));
        }
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      try {
        proc.stdin.write(`${JSON.stringify({ id, cmd, payload })}\n`);
      } catch (err) {
        clearTimeout(timer);
        pending.delete(id);
        reject(err);
      }
    });
  };

  const isAvailable = () => Boolean(resolveDaemonPath(daemonPath));

  const getStatus = async () => {
    if (!isAvailable()) {
      return { available: false, running: false, capabilities: [], lastError: 'openflux-daemon.exe 未打包' };
    }
    if (!proc) {
      return { available: true, running: false, capabilities, lastError };
    }
    try {
      const data = await request('status', {}, 2500);
      return { available: true, running: true, capabilities, lastError, ...data };
    } catch (err) {
      return { available: true, running: false, capabilities, lastError: err?.message || String(err) };
    }
  };

  const listAudioDevices = async () => {
    if (!isAvailable()) {
      return { ok: false, available: false, outputs: [], inputs: [], apps: [], processLoopbackSupported: false };
    }
    try {
      const data = await request('audio.list_devices', {}, 4500);
      return { ok: true, available: true, ...data };
    } catch (err) {
      return {
        ok: false,
        available: true,
        error: err?.message || String(err),
        outputs: [],
        inputs: [],
        apps: [],
        processLoopbackSupported: false,
      };
    }
  };

  const startAudioCapture = async (opts = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    try {
      const data = await request(
        'audio.start',
        {
          mode: opts.mode || 'render_loopback',
          deviceId: opts.deviceId || 'default',
          pid: Number(opts.pid) || 0,
          fps: Number(opts.fps) || 30,
        },
        5500
      );
      return { ok: true, available: true, state: data };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err) };
    }
  };

  const stopAudioCapture = async () => {
    if (!proc) return { ok: true, running: false };
    try {
      await request('audio.stop', {}, 2500);
    } catch {
      // ignore stop errors
    }
    return { ok: true, running: false };
  };

  const configureWatcher = async (cfg = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    try {
      const data = await request('watcher.configure', cfg, 3000);
      return { ok: true, available: true, ...data };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err) };
    }
  };

  const listScreenDisplays = async () => {
    if (!isAvailable()) {
      return { ok: false, available: false, displays: [] };
    }
    try {
      const data = await request('screen.list_displays', {}, 3500);
      return { ok: true, available: true, ...(data || {}) };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err), displays: [] };
    }
  };

  const startScreenCapture = async (opts = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    try {
      const data = await request(
        'screen.start',
        {
          displayIndex: Number(opts.displayIndex) || 0,
          deviceName: typeof opts.deviceName === 'string' ? opts.deviceName : '',
          fps: Number(opts.fps) || 20,
          width: Number(opts.width) || 32,
          height: Number(opts.height) || 18,
        },
        4500
      );
      return { ok: true, available: true, state: data };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err) };
    }
  };

  const stopScreenCapture = async () => {
    if (!proc) return { ok: true, running: false };
    try {
      await request('screen.stop', {}, 2500);
    } catch {
      // ignore stop errors
    }
    return { ok: true, running: false };
  };

  const configureLighting = async (cfg = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    try {
      const data = await request('lighting.configure', cfg, 3000);
      return { ok: true, available: true, state: data };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err) };
    }
  };

  // Never spawn daemon solely when hiding an idle window
  const setHeadlessLighting = async (active) => {
    if (!proc) return { ok: false, running: false, skipped: true };
    try {
      const data = await request('lighting.set_headless', { active: Boolean(active) }, 2500);
      return { ok: true, state: data };
    } catch (err) {
      return { ok: false, error: err?.message || String(err) };
    }
  };

  const stopLighting = async () => {
    if (!proc) return { ok: true, running: false };
    try {
      await request('lighting.stop', {}, 2500);
    } catch {
      // ignore stop errors
    }
    return { ok: true, running: false };
  };

  const configureBattery = async (cfg = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false };
    }
    try {
      const data = await request('battery.configure', cfg, 3000);
      return { ok: true, available: true, ...(data || {}) };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err) };
    }
  };

  const updateBatterySnapshot = async (devices = []) => {
    if (!proc) return { ok: false, skipped: true, alerts: [] };
    try {
      const data = await request('battery.update', { devices }, 3000);
      return { ok: true, ...(data || {}) };
    } catch (err) {
      return { ok: false, error: err?.message || String(err), alerts: [] };
    }
  };

  const getBatterySnapshot = async () => {
    if (!isAvailable()) {
      return { ok: false, available: false, devices: [] };
    }
    try {
      const data = await request('battery.get_snapshot', {}, 3000);
      return { ok: true, available: true, devices: Array.isArray(data?.devices) ? data.devices : [] };
    } catch (err) {
      return { ok: false, available: true, error: err?.message || String(err), devices: [] };
    }
  };

  // Per-path serial queue for controlled native HID operations (prevents interleaved SetFeature/GetFeature)
  const hidQueues = new Map();
  const runHidSerial = (key, fn) => {
    const queueKey = String(key || '__default__').toLowerCase();
    const prev = hidQueues.get(queueKey) || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    const tail = next.finally(() => {
      if (hidQueues.get(queueKey) === tail) {
        hidQueues.delete(queueKey);
      }
    });
    hidQueues.set(queueKey, tail);
    return next;
  };

  const clampHidTimeout = (ms, fallback = 1200) => {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return fallback;
    return Math.max(50, Math.min(1200, Math.round(n)));
  };

  const hidEnumerate = async ({ filters = [] } = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, devices: [], error: 'openflux-daemon.exe 未打包' };
    }
    try {
      const data = await request('hid.enumerate', { filters }, 2500);
      return {
        ok: true,
        available: true,
        devices: Array.isArray(data?.devices) ? data.devices : [],
      };
    } catch (err) {
      return { ok: false, available: true, devices: [], error: err?.message || String(err) };
    }
  };

  const hidSendFeatureReport = async ({ path: devPath, reportId = 0, bytes = [], allowedFilters = [] } = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    return runHidSerial(devPath, async () => {
      try {
        const data = await request(
          'hid.send_feature_report',
          { path: devPath, reportId: Number(reportId) || 0, bytes, allowedFilters },
          1200
        );
        return { ok: true, available: true, ...(data || {}) };
      } catch (err) {
        return { ok: false, available: true, error: err?.message || String(err) };
      }
    });
  };

  const hidGetFeatureReport = async ({ path: devPath, reportId = 0, length = null, allowedFilters = [] } = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    return runHidSerial(devPath, async () => {
      try {
        const payload = { path: devPath, reportId: Number(reportId) || 0, allowedFilters };
        if (Number.isInteger(length) && length > 0) payload.length = length;
        const data = await request('hid.get_feature_report', payload, 1200);
        return { ok: true, available: true, ...(data || {}) };
      } catch (err) {
        return { ok: false, available: true, error: err?.message || String(err) };
      }
    });
  };

  const hidExchangeFeatureReport = async ({
    path: devPath,
    reportId = 0,
    bytes = [],
    delayMs = 10,
    allowedFilters = [],
  } = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    return runHidSerial(devPath, async () => {
      try {
        const data = await request(
          'hid.exchange_feature_report',
          {
            path: devPath,
            reportId: Number(reportId) || 0,
            bytes,
            delayMs: Math.max(0, Math.min(150, Number(delayMs) || 0)),
            allowedFilters,
          },
          1200
        );
        return { ok: true, available: true, ...(data || {}) };
      } catch (err) {
        return { ok: false, available: true, error: err?.message || String(err) };
      }
    });
  };

  const hidSendOutputReport = async ({
    path: devPath,
    reportId = 0,
    bytes = [],
    timeoutMs = 500,
    allowedFilters = [],
  } = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    const safeTimeout = clampHidTimeout(timeoutMs, 500);
    return runHidSerial(devPath, async () => {
      try {
        const data = await request(
          'hid.send_output_report',
          { path: devPath, reportId: Number(reportId) || 0, bytes, timeoutMs: safeTimeout, allowedFilters },
          1200
        );
        return { ok: true, available: true, ...(data || {}) };
      } catch (err) {
        return { ok: false, available: true, error: err?.message || String(err) };
      }
    });
  };

  const hidReadInputReport = async ({ path: devPath, timeoutMs = 500, allowedFilters = [] } = {}) => {
    if (!isAvailable()) {
      return { ok: false, available: false, error: 'openflux-daemon.exe 未打包' };
    }
    const safeTimeout = clampHidTimeout(timeoutMs, 500);
    return runHidSerial(devPath, async () => {
      try {
        const data = await request(
          'hid.read_input_report',
          { path: devPath, timeoutMs: safeTimeout, allowedFilters },
          Math.max(safeTimeout + 300, 1200)
        );
        return { ok: true, available: true, ...(data || {}) };
      } catch (err) {
        return { ok: false, available: true, error: err?.message || String(err) };
      }
    });
  };

  const setWindowVisible = (visible) => {
    windowVisible = Boolean(visible);
  };

  const dispose = async () => {
    isDisposing = true;
    const child = proc;
    if (!child) return;
    try {
      if (child.stdin && !child.stdin.destroyed) {
        child.stdin.write(`${JSON.stringify({ id: nextReqId++, cmd: 'quit' })}\n`);
        child.stdin.end();
      }
    } catch {
      // ignore
    }
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        try {
          if (!child.killed) child.kill();
        } catch {
          // ignore
        }
        resolve();
      }, 600);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    if (proc === child) proc = null;
    ready = false;
    rejectAllPending('Native daemon disposed');
  };

  return {
    isAvailable,
    ensureStarted,
    request,
    getStatus,
    listAudioDevices,
    startAudioCapture,
    stopAudioCapture,
    configureWatcher,
    listScreenDisplays,
    startScreenCapture,
    stopScreenCapture,
    configureLighting,
    setHeadlessLighting,
    stopLighting,
    configureBattery,
    updateBatterySnapshot,
    getBatterySnapshot,
    hidEnumerate,
    hidSendFeatureReport,
    hidGetFeatureReport,
    hidExchangeFeatureReport,
    hidSendOutputReport,
    hidReadInputReport,
    setWindowVisible,
    dispose,
  };
}

module.exports = {
  resolveDaemonPath,
  createNativeDaemonManager,
};
