/**
 * OpenFlux Hub - 任务栏电量与低电联动服务 (Renderer / ESM)
 *
 * 严格遵循硬件真实性与零后台冗余原则：
 * - 插件未安装/未启用时：零定时器、零 IPC 轮询、零电量订阅，主进程恢复默认托盘图标
 * - 硬件真实性铁律：仅采纳真实已连接、非模拟且具备 hasBattery === true 与合法整数 (0..100) 的电量上报
 * - 低电防抖：同一 (deviceId, severity) 15 分钟冷却，且需电量回升 5% 滞回或开始充电后才重新解锁告警
 */

import { capabilityBus } from '../shell/CapabilityBus.js';

export const TRAY_BATTERY_CAPABILITY_ID = 'cap:battery.status@1';
export const TRAY_BATTERY_STORAGE_KEY = 'openflux_tray_battery_config_v1';
export const TRAY_BATTERY_REFRESH_OPTIONS = Object.freeze([1, 2, 5, 10]);
export const LOW_BATTERY_COOLDOWN_MS = 15 * 60 * 1000;
export const LOW_BATTERY_HYSTERESIS_PCT = 5;

export const DEFAULT_TRAY_BATTERY_CONFIG = Object.freeze({
  showTaskbarBattery: true,
  refreshIntervalMin: 2,
  lowBatteryThreshold: 20,
  criticalBatteryThreshold: 10,
  notifyOnLowBattery: true,
  syncRgbLowBattery: true,
  pinnedDeviceKey: null,
});

export const TRAY_DEMO_PREVIEW_PRESETS = Object.freeze([
  { id: 'normal', label: '健康 78%' },
  { id: 'warn', label: '偏低 24%' },
  { id: 'critical', label: '极低 11%' },
  { id: 'charging', label: '充电 64%' },
]);

/**
 * 构建用户主动开启的「托盘电量演示预览」虚拟外设列表（不持久化、不触发真实低电告警）
 */
export function buildTrayDemoPreviewDevices(preset = 'normal') {
  const safePreset = TRAY_DEMO_PREVIEW_PRESETS.some((p) => p.id === preset) ? preset : 'normal';
  const presetMap = {
    normal: { kb: 78, kbChg: false, mouse: 48, msChg: false, headset: 86, hsChg: true },
    warn: { kb: 24, kbChg: false, mouse: 52, msChg: false, headset: 86, hsChg: true },
    critical: { kb: 11, kbChg: false, mouse: 28, msChg: false, headset: 86, hsChg: true },
    charging: { kb: 64, kbChg: true, mouse: 72, msChg: false, headset: 95, hsChg: true },
  };
  const v = presetMap[safePreset];
  return [
    {
      id: 'demo-preview:kb',
      deviceKey: 'demo-preview:kb',
      name: '无线磁轴键盘',
      connected: true,
      connectionMode: '2.4g',
      connectionLabel: '2.4G',
      hasBattery: true,
      batteryPercent: v.kb,
      charging: v.kbChg,
      sleeping: false,
      updatedAt: 0,
      isMock: false,
      isDemoPreview: true,
    },
    {
      id: 'demo-preview:mouse',
      deviceKey: 'demo-preview:mouse',
      name: '轻量化无线鼠标',
      connected: true,
      connectionMode: 'ble',
      connectionLabel: 'BLE',
      hasBattery: true,
      batteryPercent: v.mouse,
      charging: v.msChg,
      sleeping: false,
      updatedAt: 0,
      isMock: false,
      isDemoPreview: true,
    },
    {
      id: 'demo-preview:headset',
      deviceKey: 'demo-preview:headset',
      name: '双模无线耳机',
      connected: true,
      connectionMode: '2.4g',
      connectionLabel: '2.4G',
      hasBattery: true,
      batteryPercent: v.headset,
      charging: v.hsChg,
      sleeping: false,
      updatedAt: 0,
      isMock: false,
      isDemoPreview: true,
    },
  ];
}

function clampInt(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeTrayBatteryConfig(raw = null) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const intervalRaw = clampInt(src.refreshIntervalMin, 1, 10, DEFAULT_TRAY_BATTERY_CONFIG.refreshIntervalMin);
  const refreshIntervalMin = TRAY_BATTERY_REFRESH_OPTIONS.includes(intervalRaw)
    ? intervalRaw
    : DEFAULT_TRAY_BATTERY_CONFIG.refreshIntervalMin;
  const criticalBatteryThreshold = clampInt(
    src.criticalBatteryThreshold,
    5,
    25,
    DEFAULT_TRAY_BATTERY_CONFIG.criticalBatteryThreshold
  );
  const lowRaw = clampInt(
    src.lowBatteryThreshold,
    10,
    40,
    DEFAULT_TRAY_BATTERY_CONFIG.lowBatteryThreshold
  );
  const lowBatteryThreshold = Math.max(lowRaw, criticalBatteryThreshold + 5);

  return {
    showTaskbarBattery: src.showTaskbarBattery !== false,
    refreshIntervalMin,
    lowBatteryThreshold,
    criticalBatteryThreshold,
    notifyOnLowBattery: src.notifyOnLowBattery !== false,
    syncRgbLowBattery: src.syncRgbLowBattery !== false,
    pinnedDeviceKey:
      typeof src.pinnedDeviceKey === 'string' && src.pinnedDeviceKey.trim()
        ? src.pinnedDeviceKey.trim()
        : null,
  };
}

/**
 * 纯函数：评估真实无线外设低电量 / 极低电量告警（带 15 分钟冷却与 5% 滞回恢复）
 * @param {Array<object>} devices
 * @param {object} config
 * @param {Map<string, { lastAlertAt: number, lastPercent: number }>} alertStateMap
 * @param {number} [nowMs]
 * @returns {Array<{ deviceId: string, deviceName: string, percent: number, severity: 'warn' | 'critical' }>}
 */
export function evaluateLowBatteryAlert(devices = [], config = DEFAULT_TRAY_BATTERY_CONFIG, alertStateMap = new Map(), nowMs = Date.now()) {
  const cfg = normalizeTrayBatteryConfig(config);
  const alerts = [];
  if (!Array.isArray(devices) || !(alertStateMap instanceof Map)) return alerts;

  for (const dev of devices) {
    if (
      !dev ||
      dev.isMock ||
      dev.isDemoPreview === true ||
      dev.connected === false ||
      dev.hasBattery !== true ||
      !Number.isInteger(dev.batteryPercent) ||
      dev.batteryPercent < 0 ||
      dev.batteryPercent > 100
    ) {
      continue;
    }

    const deviceId = String(dev.deviceKey || dev.id || dev.name || '');
    if (!deviceId) continue;
    const deviceName = String(dev.name || dev.displayName || '无线外设');
    const percent = dev.batteryPercent;

    // 充电中或电量回升超过滞回值：清除已触发告警标记
    if (dev.charging === true || percent >= cfg.lowBatteryThreshold + LOW_BATTERY_HYSTERESIS_PCT) {
      alertStateMap.delete(`${deviceId}:warn`);
      alertStateMap.delete(`${deviceId}:critical`);
      continue;
    }

    if (percent >= cfg.criticalBatteryThreshold + LOW_BATTERY_HYSTERESIS_PCT) {
      alertStateMap.delete(`${deviceId}:critical`);
    }

    let severity = null;
    if (percent <= cfg.criticalBatteryThreshold) {
      severity = 'critical';
    } else if (percent <= cfg.lowBatteryThreshold) {
      severity = 'warn';
    }
    if (!severity) continue;

    const key = `${deviceId}:${severity}`;
    const prev = alertStateMap.get(key);
    if (prev && nowMs - prev.lastAlertAt < LOW_BATTERY_COOLDOWN_MS) {
      continue;
    }

    alertStateMap.set(key, { lastAlertAt: nowMs, lastPercent: percent });
    alerts.push({ deviceId, deviceName, percent, severity });
  }

  return alerts;
}

function readPersistedConfig() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_TRAY_BATTERY_CONFIG };
    const raw = localStorage.getItem(TRAY_BATTERY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TRAY_BATTERY_CONFIG };
    return normalizeTrayBatteryConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TRAY_BATTERY_CONFIG };
  }
}

function persistConfig(cfg) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TRAY_BATTERY_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

export class TrayBatteryService {
  constructor() {
    this._config = readPersistedConfig();
    this._pluginEnabled = false;
    this._powerPaused = false;
    this._rgbSyncEnabled = false;
    this._demoPreview = { enabled: false, preset: 'normal' };
    this._timerId = null;
    this._baseDevices = [];
    this._liveReadings = new Map(); // deviceKey -> { percent, charging, connectionMode, updatedAt }
    this._capUnsubs = new Map(); // deviceKey -> unsubscribe()
    this._alertState = new Map();
    this._listeners = new Set();
    this._onAlertCallback = null;
    this._onTraySyncCallback = null;
    this._lastPollAt = 0;
    this._lastTrayPayloadSig = '';
  }

  getConfig() {
    return { ...this._config };
  }

  getState() {
    return {
      pluginEnabled: this._pluginEnabled,
      powerPaused: this._powerPaused,
      rgbSyncEnabled: this._rgbSyncEnabled,
      config: this.getConfig(),
      demoPreview: { ...this._demoPreview },
      lastPollAt: this._lastPollAt,
      devices: this.getBatteryDevicesSnapshot(),
    };
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  _emit() {
    const snap = this.getState();
    for (const fn of [...this._listeners]) {
      try {
        fn(snap);
      } catch {
        // isolate subscriber error
      }
    }
  }

  setCallbacks({ onAlert = null, onTraySync = null } = {}) {
    if (onAlert !== undefined) this._onAlertCallback = onAlert;
    if (onTraySync !== undefined) {
      this._onTraySyncCallback = onTraySync;
      this._lastTrayPayloadSig = '';
    }
  }

  setRgbSyncEnabled(enabled) {
    const next = Boolean(enabled);
    if (this._rgbSyncEnabled === next) return;
    this._rgbSyncEnabled = next;
    this._syncElectronConfig();
    this._emit();
  }

  updateConfig(patch = {}) {
    this._config = normalizeTrayBatteryConfig({ ...this._config, ...(patch || {}) });
    persistConfig(this._config);
    this._syncElectronConfig();
    this._restartTimer();
    this._emit();
    return this.getConfig();
  }

  setDemoPreview(enabled, preset) {
    const nextEnabled = Boolean(enabled);
    const nextPreset = TRAY_DEMO_PREVIEW_PRESETS.some((p) => p.id === preset)
      ? preset
      : this._demoPreview.preset;
    const wasEnabled = this._demoPreview.enabled;
    this._demoPreview = { enabled: nextEnabled, preset: nextPreset };
    if (wasEnabled && !nextEnabled && typeof this._config.pinnedDeviceKey === 'string' && this._config.pinnedDeviceKey.startsWith('demo-preview:')) {
      this._config = normalizeTrayBatteryConfig({ ...this._config, pinnedDeviceKey: null });
      persistConfig(this._config);
      this._syncElectronConfig();
    }
    this._pushTrayDevices();
    this._emit();
    return { ...this._demoPreview };
  }

  setPluginEnabled(enabled) {
    const next = Boolean(enabled);
    if (this._pluginEnabled === next) return;
    this._pluginEnabled = next;
    if (!next) {
      this._stopTimer();
      this._clearCapabilitySubscriptions();
      this._alertState.clear();
      if (this._demoPreview.enabled) {
        this._demoPreview = { enabled: false, preset: 'normal' };
      }
      if (typeof this._config.pinnedDeviceKey === 'string' && this._config.pinnedDeviceKey.startsWith('demo-preview:')) {
        this._config = normalizeTrayBatteryConfig({ ...this._config, pinnedDeviceKey: null });
        persistConfig(this._config);
      }
    } else {
      this._rebindCapabilitySubscriptions();
      this._restartTimer();
      this.hydrateFromNativeCache().catch(() => {});
      if (!this._powerPaused) {
        this.pollAllBatteriesNow().catch(() => {});
      }
    }
    this._syncElectronConfig();
    this._pushTrayDevices();
    this._emit();
  }

  setPowerPaused(paused) {
    const next = Boolean(paused);
    if (this._powerPaused === next) return;
    this._powerPaused = next;
    if (next) {
      this._stopTimer();
    } else if (this._pluginEnabled) {
      this._restartTimer();
      this.pollAllBatteriesNow().catch(() => {});
    }
    this._emit();
  }

  setBaseDevices(devices = []) {
    this._baseDevices = Array.isArray(devices) ? devices.map((d) => ({ ...d })) : [];
    if (this._pluginEnabled) {
      this._rebindCapabilitySubscriptions();
    }
    this._pushTrayDevices();
    this._emit();
  }

  getMergedTrayDevices() {
    const base = this._baseDevices.map((dev) => {
      const key = dev.deviceKey || dev.id;
      const live = key ? this._liveReadings.get(key) : null;
      const baseHasBattery = dev.hasBattery === true;
      const basePct = Number.isInteger(dev.batteryPercent) ? dev.batteryPercent : null;

      if (live && Number.isInteger(live.percent) && live.percent >= 0 && live.percent <= 100 && !dev.isMock) {
        return {
          ...dev,
          hasBattery: true,
          batteryPercent: live.percent,
          charging: typeof live.charging === 'boolean' ? live.charging : Boolean(dev.charging),
          sleeping: typeof live.sleeping === 'boolean' ? live.sleeping : Boolean(dev.sleeping),
          connectionMode: live.connectionMode || dev.connectionMode || '',
          updatedAt: live.updatedAt || dev.updatedAt || 0,
        };
      }

      return {
        ...dev,
        hasBattery: baseHasBattery,
        batteryPercent: baseHasBattery ? basePct : null,
        charging: Boolean(dev.charging),
        sleeping: Boolean(dev.sleeping),
      };
    });
    if (this._pluginEnabled && this._demoPreview.enabled) {
      const existingKeys = new Set(base.map((d) => d.deviceKey || d.id));
      for (const demo of buildTrayDemoPreviewDevices(this._demoPreview.preset)) {
        if (!existingKeys.has(demo.deviceKey)) {
          base.push(demo);
        }
      }
    }
    return base;
  }

  getBatteryDevicesSnapshot() {
    return this.getMergedTrayDevices().filter(
      (d) =>
        d &&
        !d.isMock &&
        (!d.isDemoPreview || (this._pluginEnabled && this._demoPreview.enabled)) &&
        d.hasBattery === true &&
        Number.isInteger(d.batteryPercent)
    );
  }

  _syncElectronConfig() {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (api && typeof api.syncTrayBatteryConfig === 'function') {
      try {
        api.syncTrayBatteryConfig({
          pluginEnabled: this._pluginEnabled,
          showTaskbarBattery: this._config.showTaskbarBattery,
          refreshIntervalMin: this._config.refreshIntervalMin,
          rgbSyncEnabled: this._rgbSyncEnabled,
          pinnedDeviceKey: this._config.pinnedDeviceKey || null,
          lowBatteryThreshold: this._config.lowBatteryThreshold,
          criticalBatteryThreshold: this._config.criticalBatteryThreshold,
          notifyOnLowBattery: this._config.notifyOnLowBattery !== false,
        });
      } catch {
        // ignore IPC error
      }
    }
  }

  _pushTrayDevices() {
    const merged = this.getMergedTrayDevices();
    const realAndDemo = merged.filter(
      (d) => d && !d.isMock && (!d.isDemoPreview || (this._pluginEnabled && this._demoPreview.enabled))
    );
    const payload = realAndDemo.map((d) => ({
      id: d.id || d.deviceKey,
      deviceKey: d.deviceKey || d.id,
      name: d.name || d.displayName || d.model || '兼容外设',
      connected: d.connected !== false,
      connectionMode: d.connectionMode || '',
      connectionLabel: d.connectionLabel || '',
      hasBattery: d.hasBattery === true,
      batteryPercent: d.hasBattery === true && Number.isInteger(d.batteryPercent) ? d.batteryPercent : null,
      charging: Boolean(d.charging),
      sleeping: Boolean(d.sleeping),
      updatedAt: Number(d.updatedAt) || 0,
      isMock: false,
      isDemoPreview: Boolean(d.isDemoPreview),
    }));
    const payloadSig = JSON.stringify(
      payload.map((d) => ({
        id: d.id,
        deviceKey: d.deviceKey,
        name: d.name,
        connected: d.connected,
        connectionMode: d.connectionMode,
        connectionLabel: d.connectionLabel,
        hasBattery: d.hasBattery,
        batteryPercent: d.batteryPercent,
        charging: d.charging,
        sleeping: d.sleeping,
        isDemoPreview: d.isDemoPreview,
      }))
    );
    if (payloadSig === this._lastTrayPayloadSig) return;
    this._lastTrayPayloadSig = payloadSig;
    if (typeof this._onTraySyncCallback === 'function') {
      try {
        this._onTraySyncCallback(payload);
      } catch {
        // ignore
      }
    }
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (api && typeof api.updateTrayDevices === 'function') {
      try {
        api.updateTrayDevices(payload);
      } catch {
        // ignore
      }
    }
    this._syncNativeBatteryCache(payload);
  }

  _syncNativeBatteryCache(payload = []) {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (!api || typeof api.nativeDaemonBatteryUpdate !== 'function') return;
    const realWireless = payload.filter(
      (d) =>
        d &&
        !d.isMock &&
        !d.isDemoPreview &&
        d.hasBattery === true &&
        Number.isInteger(d.batteryPercent) &&
        d.batteryPercent >= 0 &&
        d.batteryPercent <= 100
    );
    if (realWireless.length === 0) return;
    const sig = JSON.stringify(
      realWireless.map((d) => [d.deviceKey, d.batteryPercent, Boolean(d.charging)])
    );
    if (sig === this._lastNativeBatterySig) return;
    this._lastNativeBatterySig = sig;
    api.nativeDaemonBatteryUpdate(realWireless).catch?.(() => {});
  }

  async hydrateFromNativeCache() {
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (!api || typeof api.nativeDaemonBatterySnapshot !== 'function') return 0;
    try {
      if (typeof api.nativeDaemonBatteryConfigure === 'function') {
        await api.nativeDaemonBatteryConfigure({
          warnThreshold: this._config.lowBatteryThreshold,
          criticalThreshold: this._config.criticalBatteryThreshold,
        });
      }
      const res = await api.nativeDaemonBatterySnapshot();
      const list = Array.isArray(res?.devices) ? res.devices : [];
      let loaded = 0;
      for (const item of list) {
        const key = item?.deviceKey;
        const pct = item?.percent;
        if (!key || !Number.isInteger(pct) || pct < 0 || pct > 100) continue;
        if (this._liveReadings.has(key)) continue;
        this._liveReadings.set(key, {
          percent: pct,
          charging: Boolean(item.charging),
          sleeping: false,
          connectionMode: item.connectionMode || '',
          updatedAt: Number(item.updatedAtMs) || 0,
          stale: true,
        });
        loaded += 1;
      }
      if (loaded > 0) {
        this._pushTrayDevices();
        this._emit();
      }
      return loaded;
    } catch {
      return 0;
    }
  }

  _clearCapabilitySubscriptions() {
    for (const unsub of this._capUnsubs.values()) {
      try {
        unsub();
      } catch {
        // ignore
      }
    }
    this._capUnsubs.clear();
  }

  _rebindCapabilitySubscriptions() {
    if (!this._pluginEnabled) return;
    const keys = new Set(capabilityBus.listDevicesWithCapability(TRAY_BATTERY_CAPABILITY_ID) || []);
    for (const [k, unsub] of this._capUnsubs.entries()) {
      if (!keys.has(k)) {
        try {
          unsub();
        } catch {
          // ignore
        }
        this._capUnsubs.delete(k);
      }
    }
    for (const deviceKey of keys) {
      if (this._capUnsubs.has(deviceKey)) continue;
      const provider = capabilityBus.getProvider(deviceKey, TRAY_BATTERY_CAPABILITY_ID);
      if (provider && typeof provider.onBatteryChange === 'function') {
        try {
          const unsub = provider.onBatteryChange((reading) => {
            this._recordLiveReading(deviceKey, reading);
          });
          if (typeof unsub === 'function') {
            this._capUnsubs.set(deviceKey, unsub);
          }
        } catch {
          // ignore subscription failure
        }
      }
    }
  }

  _recordLiveReading(deviceKey, reading) {
    if (!deviceKey || !reading || typeof reading !== 'object') return;
    const rawPct = reading.percent ?? reading.batteryPercent;
    const percent = Number.isFinite(Number(rawPct)) && rawPct !== null
      ? Math.max(0, Math.min(100, Math.round(Number(rawPct))))
      : null;
    const charging = typeof reading.charging === 'boolean'
      ? reading.charging
      : typeof reading.isCharging === 'boolean'
        ? reading.isCharging
        : false;
    this._liveReadings.set(deviceKey, {
      percent,
      charging,
      sleeping: Boolean(reading.sleeping ?? reading.asleep ?? false),
      connectionMode: reading.connectionMode || '',
      updatedAt: Date.now(),
    });
    this._pushTrayDevices();
    this._runLowBatteryCheck();
    this._emit();
  }

  _runLowBatteryCheck() {
    if (!this._pluginEnabled) return [];
    const merged = this.getMergedTrayDevices();
    const alerts = evaluateLowBatteryAlert(merged, this._config, this._alertState, Date.now());
    if (alerts.length > 0) {
      const rgbEngine =
        typeof globalThis !== 'undefined' ? globalThis.__OPENFLUX_RGB_SYNC_ENGINE__ : null;
      for (const alert of alerts) {
        if (this._config.syncRgbLowBattery && rgbEngine && typeof rgbEngine.triggerLowBatteryAlert === 'function') {
          try {
            rgbEngine.triggerLowBatteryAlert({
              deviceName: alert.deviceName,
              percent: alert.percent,
              severity: alert.severity,
            });
          } catch {
            // ignore
          }
        }
        if (typeof this._onAlertCallback === 'function') {
          try {
            this._onAlertCallback(alert, this._config);
          } catch {
            // ignore
          }
        }
      }
    }
    return alerts;
  }

  async pollAllBatteriesNow() {
    if (!this._pluginEnabled) return [];
    this._rebindCapabilitySubscriptions();
    const deviceKeys = capabilityBus.listDevicesWithCapability(TRAY_BATTERY_CAPABILITY_ID) || [];
    const results = [];
    for (const deviceKey of deviceKeys) {
      const provider = capabilityBus.getProvider(deviceKey, TRAY_BATTERY_CAPABILITY_ID);
      if (!provider || typeof provider.getBattery !== 'function') continue;
      try {
        const reading = await provider.getBattery();
        if (reading) {
          this._recordLiveReading(deviceKey, reading);
          results.push({ deviceKey, reading });
        }
      } catch {
        // single device failure does not break poll loop
      }
    }
    this._lastPollAt = Date.now();
    this._pushTrayDevices();
    this._runLowBatteryCheck();
    this._emit();
    return results;
  }

  _stopTimer() {
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  _restartTimer() {
    this._stopTimer();
    if (!this._pluginEnabled || this._powerPaused) return;
    const intervalMs = Math.max(60000, (Number(this._config.refreshIntervalMin) || 2) * 60000);
    this._timerId = setInterval(() => {
      if (this._pluginEnabled && !this._powerPaused) {
        this.pollAllBatteriesNow().catch(() => {});
      }
    }, intervalMs);
  }
}

export const trayBatteryService = new TrayBatteryService();
export default trayBatteryService;
