/**
 * 迈从 (MCHOSE) MagDock 磁吸灯效底座 WebHID 协议客户端 (0x3837:0x1012)
 *
 * 协议帧格式 (ReportID=0x00, 63B, 帧头 0xAA)：
 *   [0] 0xAA (帧头)
 *   [1] cmd (0x07=readGlobalInfo, 0x27=setGlobalInfo, 0x2A=reset)
 *   [2] cmdType (0x00=Request/Notify, 0x02=Response)
 *   [3] frameSeq (0x00)
 *   [4] totalFrame (0x00)
 *   [5] paramLen
 *   [6..6+paramLen-1] params
 */

export const MAGDOCK_REPORT_ID = 0x00;
export const MAGDOCK_PACKET_SIZE = 63;
export const MAGDOCK_HEADER_MAGIC = 0xaa;
export const DEFAULT_DOCK_TIMEOUT_MS = 1200;

export const MAGDOCK_CMD_TYPE = Object.freeze({
  REQUEST: 0x00,
  RESPONSE: 0x02,
});

export const MAGDOCK_CMD = Object.freeze({
  READ_LIGHT_SWITCH: 0x01,
  READ_SLEEP_INFO: 0x02,
  READ_DEVICE_BASE_INFO: 0x03,
  READ_VERSION: 0x04,
  READ_DEVICE_NAME: 0x05,
  READ_LIGHT_INFO: 0x06,
  READ_GLOBAL_INFO: 0x07,
  READ_LIGHT_COLORS: 0x08,
  SET_LIGHT_SWITCH: 0x21,
  SET_SLEEP_INFO: 0x22,
  SET_LIGHT_MODE: 0x23,
  SET_LIGHT_BRIGHTNESS: 0x24,
  SET_LIGHT_SPEED: 0x25,
  SET_BASE_COLOR: 0x26,
  SET_GLOBAL_INFO: 0x27,
  SET_LIGHT_SYNC: 0x28,
  SET_LIGHT_COLORS: 0x29,
  RESET: 0x2a,
});

export const DOCK_LIGHT_MODE = Object.freeze({
  static: 0,
  breath: 1,
  shiningBrightly: 2,
  loop: 3,
  goFlow: 4,
  music: 5,
});

export const WORKSPACE_DOCK_MODE_TO_WIRE = Object.freeze({
  static: DOCK_LIGHT_MODE.static,
  breath: DOCK_LIGHT_MODE.breath,
  battery: DOCK_LIGHT_MODE.shiningBrightly,
  shiningBrightly: DOCK_LIGHT_MODE.shiningBrightly,
  loop: DOCK_LIGHT_MODE.loop,
  streamer: DOCK_LIGHT_MODE.goFlow,
  goFlow: DOCK_LIGHT_MODE.goFlow,
  music: DOCK_LIGHT_MODE.music,
});

export const WIRE_DOCK_MODE_TO_WORKSPACE = Object.freeze({
  [DOCK_LIGHT_MODE.static]: 'static',
  [DOCK_LIGHT_MODE.breath]: 'breath',
  [DOCK_LIGHT_MODE.shiningBrightly]: 'battery',
  [DOCK_LIGHT_MODE.loop]: 'streamer',
  [DOCK_LIGHT_MODE.goFlow]: 'streamer',
  [DOCK_LIGHT_MODE.music]: 'streamer',
});

function clampInt(val, min, max, fallback = min) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof DataView) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (Array.isArray(input)) return Uint8Array.from(input);
  return new Uint8Array(0);
}

export function isLiveDockHidDevice(rawDev) {
  return Boolean(
    rawDev &&
      typeof rawDev === 'object' &&
      typeof rawDev.open === 'function' &&
      typeof rawDev.sendReport === 'function' &&
      typeof rawDev.addEventListener === 'function' &&
      typeof rawDev.removeEventListener === 'function'
  );
}

export function hexToRgb(hex, fallback = [64, 158, 255]) {
  if (Array.isArray(hex) && hex.length >= 3) {
    return [
      clampInt(hex[0], 0, 255, fallback[0]),
      clampInt(hex[1], 0, 255, fallback[1]),
      clampInt(hex[2], 0, 255, fallback[2]),
    ];
  }
  const m = String(hex || '')
    .trim()
    .match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [...fallback];
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
}

export function rgbToHex(rgb = [64, 158, 255]) {
  const r = clampInt(rgb[0], 0, 255, 64);
  const g = clampInt(rgb[1], 0, 255, 158);
  const b = clampInt(rgb[2], 0, 255, 255);
  return (
    '#' +
    [r, g, b]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * 将工作区 0..100 亮度百分比或 1..5 档位归一化为硬件 1..5 档位
 */
export function normalizeDockBrightnessLevel(val, fallback = 4) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  if (n <= 0) return 1;
  if (n <= 5) return clampInt(n, 1, 5, fallback);
  return clampInt(Math.ceil(n / 20), 1, 5, fallback);
}

/**
 * 构建 MagDock 0xAA 帧（默认 63B，通过 sendReport(0x00, frame) 发送）
 */
export function buildMagDockFrame({
  cmd,
  cmdType = MAGDOCK_CMD_TYPE.REQUEST,
  frameSeq = 0,
  totalFrame = 0,
  params = [],
  reportLength = MAGDOCK_PACKET_SIZE,
} = {}) {
  const paramArr = Array.from(params || [], (b) => Number(b) & 0xff);
  const len = totalFrame ? paramArr.length + 6 : Math.max(reportLength, paramArr.length + 6);
  const out = new Uint8Array(len);
  out[0] = MAGDOCK_HEADER_MAGIC;
  out[1] = Number(cmd) & 0xff;
  out[2] = Number(cmdType) & 0xff;
  out[3] = Number(frameSeq) & 0xff;
  out[4] = Number(totalFrame) & 0xff;
  out[5] = paramArr.length & 0xff;
  out.set(paramArr, 6);
  return out;
}

/**
 * 解析 0x07 readGlobalInfo 响应帧
 */
export function parseMagDockGlobalInfo(raw) {
  const bytes = toBytes(raw);
  if (
    bytes.length < 20 ||
    bytes[0] !== MAGDOCK_HEADER_MAGIC ||
    bytes[1] !== MAGDOCK_CMD.READ_GLOBAL_INFO
  ) {
    return null;
  }
  const oa = bytes.slice(6);
  const enabled = oa[0] === 1;
  const rawMode = oa[1] ?? 0;
  const modeNum = oa[2] || 5;
  const wireSpeed = clampInt(oa[3], 0, 4, 2);
  const wireBrightness = clampInt(oa[4], 0, 4, 4);
  const lightSyncEnabled = oa[5] === 1;
  const rgb = [oa[6] ?? 64, oa[7] ?? 158, oa[8] ?? 255];
  const sleepEnabled = oa[9] === 1;
  const sleepTime = oa[10] ?? 0;
  const verFull = [oa[14] ?? 0, oa[13] ?? 0, oa[12] ?? 0, oa[11] ?? 0]
    .map((x) => String(x).padStart(3, '0'))
    .join('');
  const version =
    verFull === '001000017030'
      ? '0000'
      : [oa[13] ?? 0, oa[12] ?? 0]
          .map((x) => String(x).padStart(3, '0'))
          .join('')
          .slice(-4);
  const direction = oa[29] === 1 ? 1 : 0;

  const uiMode = lightSyncEnabled ? DOCK_LIGHT_MODE.music : rawMode;
  const speed = clampInt(5 - wireSpeed, 1, 5, 3);
  const brightnessLevel = clampInt(wireBrightness + 1, 1, 5, 5);
  const brightnessPercent = brightnessLevel * 20;

  return {
    enabled,
    mode: uiMode,
    modeKey: enabled ? (WIRE_DOCK_MODE_TO_WORKSPACE[uiMode] || 'streamer') : 'off',
    rawMode,
    modeNum,
    wireSpeed,
    speed,
    wireBrightness,
    brightness: brightnessLevel,
    brightnessPercent,
    lightSyncEnabled,
    rgb,
    colorHex: rgbToHex(rgb),
    sleepEnabled,
    sleepTime,
    version,
    direction,
  };
}

/**
 * 构建 0x27 (39) setGlobalInfo 写灯效帧
 */
export function buildMagDockLightWrite({
  enabled = true,
  mode = DOCK_LIGHT_MODE.goFlow,
  modeNum = 5,
  speed = 3,
  brightness = 4,
  brightnessPercent = undefined,
  lightSyncEnabled = false,
  rgb = null,
  colorHex = '#409EFF',
  direction = 0,
} = {}) {
  const isOffMode = mode === 'off';
  const effectiveEnabled = Boolean(enabled) && !isOffMode && brightnessPercent !== 0;
  const numericMode =
    typeof mode === 'string'
      ? (WORKSPACE_DOCK_MODE_TO_WIRE[mode] ?? DOCK_LIGHT_MODE.goFlow)
      : clampInt(mode, 0, 5, DOCK_LIGHT_MODE.goFlow);

  const uiSpeed = clampInt(speed, 1, 5, 3);
  const uiBrightness =
    brightnessPercent !== undefined
      ? normalizeDockBrightnessLevel(brightnessPercent, 4)
      : normalizeDockBrightnessLevel(brightness, 4);

  const wireSpeed =
    numericMode === DOCK_LIGHT_MODE.goFlow ? 1 : clampInt(5 - uiSpeed, 0, 4, 2);
  const wireBrightness = clampInt(uiBrightness - 1, 0, 4, 3);
  const syncFlag = numericMode === DOCK_LIGHT_MODE.music || Boolean(lightSyncEnabled) ? 1 : 0;
  const [r, g, b] = Array.isArray(rgb) && rgb.length >= 3 ? hexToRgb(rgb) : hexToRgb(colorHex);
  const dir = direction === 1 ? 1 : 0;

  return buildMagDockFrame({
    cmd: MAGDOCK_CMD.SET_GLOBAL_INFO,
    cmdType: MAGDOCK_CMD_TYPE.REQUEST,
    params: [
      effectiveEnabled ? 1 : 0,
      numericMode,
      clampInt(modeNum, 1, 16, 5),
      wireSpeed,
      wireBrightness,
      syncFlag,
      r,
      g,
      b,
      dir,
    ],
  });
}

export function buildMagDockResetFrame() {
  return buildMagDockFrame({
    cmd: MAGDOCK_CMD.RESET,
    cmdType: MAGDOCK_CMD_TYPE.REQUEST,
    params: [],
  });
}

// ============================================================================
// MagDock 串行传输与协议客户端
// ============================================================================

export class MchoseDockProtocol {
  constructor(hidDevice, options = {}) {
    this.device = hidDevice;
    this.reportId = options.reportId ?? MAGDOCK_REPORT_ID;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_DOCK_TIMEOUT_MS;

    this._waiters = [];
    this._attached = false;
    this._queue = Promise.resolve();
    this._state = {
      enabled: true,
      mode: DOCK_LIGHT_MODE.goFlow,
      modeNum: 5,
      speed: 3,
      brightness: 4,
      brightnessPercent: 80,
      lightSyncEnabled: false,
      rgb: [64, 158, 255],
      colorHex: '#409EFF',
      direction: 0,
    };

    this._onInputReport = (ev) => {
      if (ev?.reportId !== this.reportId) return;
      const bytes = toBytes(ev?.data);
      for (let i = 0; i < this._waiters.length; i += 1) {
        const w = this._waiters[i];
        if (w.match(bytes)) {
          this._waiters.splice(i, 1);
          clearTimeout(w.timer);
          w.resolve(bytes);
          return;
        }
      }
    };
  }

  async open() {
    if (!this.device) throw new Error('MchoseDockProtocol: missing HIDDevice');
    if (!this.device.opened) {
      await this.device.open();
    }
    this._attach();
  }

  _attach() {
    if (this._attached || !this.device) return;
    this.device.addEventListener('inputreport', this._onInputReport);
    this._attached = true;
  }

  detach() {
    if (this._attached && this.device) {
      this.device.removeEventListener('inputreport', this._onInputReport);
    }
    this._attached = false;
    while (this._waiters.length > 0) {
      const w = this._waiters.shift();
      clearTimeout(w.timer);
      w.reject(new Error('magdock_transport_detached'));
    }
  }

  async close() {
    this.detach();
    if (this.device && this.device.opened && typeof this.device.close === 'function') {
      try {
        await this.device.close();
      } catch {
        // ignore close error
      }
    }
  }

  _enqueue(task) {
    const next = this._queue.then(task, task);
    this._queue = next.catch(() => {});
    return next;
  }

  _sendOnly(frame) {
    return this._enqueue(async () => {
      await this.open();
      await this.device.sendReport(this.reportId, frame);
    });
  }

  _sendAndWait(frame, matchFn, timeoutMs = this.timeoutMs) {
    return this._enqueue(async () => {
      await this.open();
      return new Promise((resolve, reject) => {
        const waiter = {
          match: matchFn,
          resolve,
          reject,
          timer: setTimeout(() => {
            const idx = this._waiters.indexOf(waiter);
            if (idx >= 0) this._waiters.splice(idx, 1);
            reject(new Error(`MagDock timeout after ${timeoutMs}ms`));
          }, timeoutMs),
        };
        this._waiters.push(waiter);
        Promise.resolve(this.device.sendReport(this.reportId, frame)).catch((err) => {
          const idx = this._waiters.indexOf(waiter);
          if (idx >= 0) this._waiters.splice(idx, 1);
          clearTimeout(waiter.timer);
          reject(err);
        });
      });
    });
  }

  async readGlobalInfo({ timeoutMs = this.timeoutMs } = {}) {
    const resp = await this._sendAndWait(
      buildMagDockFrame({ cmd: MAGDOCK_CMD.READ_GLOBAL_INFO }),
      (b) => b.length >= 16 && b[0] === MAGDOCK_HEADER_MAGIC && b[1] === MAGDOCK_CMD.READ_GLOBAL_INFO,
      timeoutMs
    );
    const parsed = parseMagDockGlobalInfo(resp);
    if (parsed) {
      this._state = { ...this._state, ...parsed };
    }
    return parsed;
  }

  async setLighting(patch = {}) {
    const merged = {
      ...this._state,
      ...patch,
    };
    const frame = buildMagDockLightWrite(merged);
    await this._sendOnly(frame);
    this._state = {
      ...merged,
      brightness:
        merged.brightnessPercent !== undefined
          ? normalizeDockBrightnessLevel(merged.brightnessPercent, this._state.brightness)
          : normalizeDockBrightnessLevel(merged.brightness, this._state.brightness),
    };
    return { ...this._state };
  }

  async writeLiveRgbFrame(rgbUint8Array) {
    if (!(rgbUint8Array instanceof Uint8Array)) {
      throw new TypeError('writeLiveRgbFrame expects Uint8Array');
    }
    const r = rgbUint8Array[0] ?? 64;
    const g = rgbUint8Array[1] ?? 158;
    const b = rgbUint8Array[2] ?? 255;
    return this.setLighting({
      enabled: true,
      mode: DOCK_LIGHT_MODE.static,
      rgb: [r, g, b],
    });
  }

  async resetLighting() {
    await this._sendOnly(buildMagDockResetFrame());
    return { restored: true };
  }
}

const dockProtocolPool = new WeakMap();

export function getOrCreateDockProtocol(hidDevice, options = {}) {
  if (!isLiveDockHidDevice(hidDevice)) return null;
  const existing = dockProtocolPool.get(hidDevice);
  if (existing) return existing;
  const created = new MchoseDockProtocol(hidDevice, options);
  dockProtocolPool.set(hidDevice, created);
  return created;
}

export function disposeDockProtocol(hidDevice) {
  if (!hidDevice || typeof hidDevice !== 'object') return;
  const existing = dockProtocolPool.get(hidDevice);
  if (existing) {
    existing.detach();
    dockProtocolPool.delete(hidDevice);
  }
}
