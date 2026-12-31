/**
 * 迈从 (MCHOSE) 纯 WebHID 传输层引擎（零旧 demo 依赖、零 .node 模块）
 *
 * 实现能力：
 * - 统一超时熔断 (withTimeoutFuse) 与真机 WebHID 句柄识别 (isLiveWebHidDevice)
 * - KB-GLW (64B, ReportID=0x00, 帧头 0x55/0xAA, sum(bytes[4..]) & 0xFF 校验, 串行队列锁 + 56B 分包读写)
 * - KB-QHW (31B, ReportID=0x4D, XOR(bytes[1..6+len]) 校验, 基础只读串行传输)
 */

export const GLW_PACKET_SIZE = 64;
export const GLW_MAX_PAYLOAD = 56;
export const GLW_REQ_FLAG = 0x55;
export const GLW_RES_FLAG = 0xaa;

export const QHW_REPORT_ID = 0x4d;
export const QHW_FRAME_SIZE = 31;
export const QHW_MAX_PAYLOAD = 23;

export const DEFAULT_HANDSHAKE_TIMEOUT_MS = 1200;

export const GLW_PRIORITY = Object.freeze({
  MAX: 9999,
  NORMAL: 1,
  DELAY: 0,
  COULD_IGNORE: -1,
});

export function toUint8Array(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof DataView) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (Array.isArray(data)) {
    return Uint8Array.from(data, (b) => Number(b) & 0xff);
  }
  return new Uint8Array(0);
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 判断对象是否为具备真实 I/O 与事件监听能力的 WebHID 设备句柄
 * @param {any} rawDev
 * @returns {boolean}
 */
export function isLiveWebHidDevice(rawDev) {
  return Boolean(
    rawDev &&
      typeof rawDev === 'object' &&
      typeof rawDev.open === 'function' &&
      typeof rawDev.sendReport === 'function' &&
      typeof rawDev.addEventListener === 'function' &&
      typeof rawDev.removeEventListener === 'function'
  );
}

/**
 * 确定性超时熔断封装，确保握手或单次传输绝不无限挂起
 */
export function withTimeoutFuse(taskOrPromise, timeoutMs = DEFAULT_HANDSHAKE_TIMEOUT_MS, label = 'HID operation') {
  const safeTimeout = Math.max(50, Number(timeoutMs) || DEFAULT_HANDSHAKE_TIMEOUT_MS);
  let timer = null;
  const fuse = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${safeTimeout}ms`));
    }, safeTimeout);
  });

  let work;
  try {
    work = Promise.resolve(typeof taskOrPromise === 'function' ? taskOrPromise() : taskOrPromise);
  } catch (err) {
    clearTimeout(timer);
    return Promise.reject(err);
  }

  return Promise.race([work, fuse]).finally(() => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  });
}

// ============================================================================
// 1. KB-GLW 帧编解码（64B, ReportID=0x00, sum(bytes[4..]) & 0xFF）
// ============================================================================

/**
 * 构造 KB-GLW 64 字节请求帧
 *
 * @param {number} command - 1 字节指令码
 * @param {number} offset - 16-bit LE 偏移地址
 * @param {number | number[] | Uint8Array} dataOrReadSize - 读命令传读取长度(1..56)，写命令传字节载荷
 * @returns {Uint8Array}
 */
export function buildGlwPacket(command, offset = 0, dataOrReadSize = 0) {
  const isWrite = Array.isArray(dataOrReadSize) || ArrayBuffer.isView(dataOrReadSize);
  const payload = isWrite ? toUint8Array(dataOrReadSize) : null;
  const len = isWrite ? payload.length : Number(dataOrReadSize) & 0xff;

  if (len > GLW_MAX_PAYLOAD) {
    throw new RangeError(`GLW packet payload exceeds ${GLW_MAX_PAYLOAD} bytes: ${len}`);
  }

  const offLo = Number(offset) & 0xff;
  const offHi = (Number(offset) >> 8) & 0xff;
  const body = new Uint8Array(4 + (isWrite ? len : 0));
  body[0] = len;
  body[1] = offLo;
  body[2] = offHi;
  body[3] = 0x00;
  if (isWrite && len > 0) {
    body.set(payload, 4);
  }

  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    sum = (sum + body[i]) & 0xff;
  }

  const pkt = new Uint8Array(GLW_PACKET_SIZE);
  pkt[0] = GLW_REQ_FLAG;
  pkt[1] = Number(command) & 0xff;
  pkt[2] = 0x00;
  pkt[3] = sum;
  pkt.set(body, 4);
  return pkt;
}

/**
 * 解析 KB-GLW 64 字节响应帧（帧头 0xAA + sum(bytes[4..7+len]) & 0xFF）
 */
export function parseGlwPacket(rawInput) {
  const raw = toUint8Array(rawInput);
  if (raw.length < 8) {
    return {
      ok: false,
      flag: raw[0] ?? 0,
      command: raw[1] ?? 0,
      checksum: raw[3] ?? 0,
      expectedChecksum: 0,
      checksumValid: false,
      length: 0,
      offset: 0,
      payload: new Uint8Array(0),
      raw,
    };
  }

  const flag = raw[0];
  const command = raw[1];
  const checksum = raw[3];
  const length = raw[4];
  const offset = raw[5] | (raw[6] << 8);
  const safeLen = Math.min(length, Math.max(0, raw.length - 8));

  let sum = 0;
  for (let i = 4; i < 8 + safeLen; i += 1) {
    sum = (sum + raw[i]) & 0xff;
  }
  const checksumValid = sum === checksum;

  return {
    ok: flag === GLW_RES_FLAG && checksumValid,
    flag,
    command,
    checksum,
    expectedChecksum: sum,
    checksumValid,
    length,
    offset,
    payload: raw.slice(8, 8 + safeLen),
    raw,
  };
}

// ============================================================================
// 2. KB-QHW 帧编解码（31B, ReportID=0x4D, XOR(bytes[1..6+len])）
// ============================================================================

/**
 * 构造 KB-QHW 请求帧（不含 ReportID 0x4D 的 31B 数据）
 * 布局：[0]=ver(0x01), [1]=flags(0x03), [2]=len, [3]=cmdLo, [4]=cmdHi, [5]=bizCode(0x00), [6]=seq,
 *       [7..7+len-1]=payload, [7+len]=XOR(frame[1..6+len])
 */
export function buildQhwFrame(cmdId, payloadInput = [], options = {}) {
  const flags = (options.flags ?? 0x03) & 0xff;
  const bizCode = (options.bizCode ?? 0x00) & 0xff;
  const seq = (options.seq ?? 0x00) & 0xff;
  const frameSize = options.frameSize ?? QHW_FRAME_SIZE;
  const payload = toUint8Array(payloadInput);
  const maxPayload = frameSize - 8;

  if (payload.length > maxPayload) {
    throw new RangeError(`QHW frame payload exceeds ${maxPayload} bytes: ${payload.length}`);
  }

  const frame = new Uint8Array(frameSize);
  frame[0] = 0x01;
  frame[1] = flags;
  frame[2] = payload.length & 0xff;
  frame[3] = Number(cmdId) & 0xff;
  frame[4] = (Number(cmdId) >> 8) & 0xff;
  frame[5] = bizCode;
  frame[6] = seq;
  if (payload.length > 0) {
    frame.set(payload, 7);
  }

  let xor = 0;
  for (let i = 1; i < 7 + payload.length; i += 1) {
    xor ^= frame[i];
  }
  frame[7 + payload.length] = xor & 0xff;
  return frame;
}

/**
 * 解析 KB-QHW 响应帧（不含 ReportID 0x4D）
 */
export function parseQhwFrame(rawInput) {
  const raw = toUint8Array(rawInput);
  if (raw.length < 8) {
    return {
      ok: false,
      version: raw[0] ?? 0,
      flags: raw[1] ?? 0,
      length: 0,
      cmdId: 0,
      bizCode: 0,
      seq: 0,
      payload: new Uint8Array(0),
      checksum: 0,
      expectedChecksum: 0,
      checksumValid: false,
      raw,
    };
  }

  const version = raw[0];
  const flags = raw[1];
  const length = raw[2];
  const cmdId = raw[3] | (raw[4] << 8);
  const bizCode = raw[5];
  const seq = raw[6];
  const safeLen = Math.min(length, Math.max(0, raw.length - 8));
  const payload = raw.slice(7, 7 + safeLen);

  let xor = 0;
  for (let i = 1; i < 7 + safeLen; i += 1) {
    xor ^= raw[i];
  }
  const checksumIndex = 7 + safeLen;
  const checksum = checksumIndex < raw.length ? raw[checksumIndex] : 0;
  const checksumValid = checksum === (xor & 0xff);

  return {
    ok: raw.length >= 8 + safeLen && checksumValid,
    version,
    flags,
    length,
    cmdId,
    bizCode,
    seq,
    payload,
    checksum,
    expectedChecksum: xor & 0xff,
    checksumValid,
    raw,
  };
}

// ============================================================================
// 3. KB-GLW 串行队列锁传输器
// ============================================================================

export class MchoseGlwTransport {
  constructor(hidDevice, options = {}) {
    this.device = hidDevice;
    this.defaultTimeoutMs = options.timeoutMs ?? 1000;
    this.defaultRetries = options.retries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 20;

    this._queue = [];
    this._running = false;
    this._pending = null;
    this._listeners = new Map();
    this._boundOnInputReport = (event) => this._handleInputReport(event);
    this._attached = false;
    this._openingPromise = null;
  }

  async open() {
    if (!this.device) throw new Error('MchoseGlwTransport: missing HIDDevice');
    if (this.device.opened) {
      this._attachListener();
      return;
    }
    if (this._openingPromise) {
      await this._openingPromise;
      this._attachListener();
      return;
    }
    this._openingPromise = (async () => {
      try {
        if (!this.device.opened) {
          await this.device.open();
        }
      } finally {
        this._openingPromise = null;
      }
    })();
    await this._openingPromise;
    this._attachListener();
  }

  async close() {
    this._detachListener();
    this._rejectAll(new Error('MchoseGlwTransport closed'));
    if (this.device && this.device.opened && typeof this.device.close === 'function') {
      try {
        await this.device.close();
      } catch {
        // ignore disconnect close error
      }
    }
  }

  detach() {
    this._detachListener();
    this._rejectAll(new Error('MchoseGlwTransport detached'));
  }

  on(eventName, handler) {
    if (!this._listeners.has(eventName)) this._listeners.set(eventName, new Set());
    this._listeners.get(eventName).add(handler);
    return () => {
      const set = this._listeners.get(eventName);
      if (set) set.delete(handler);
    };
  }

  _emit(eventName, payload) {
    const set = this._listeners.get(eventName);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  _attachListener() {
    if (this._attached || !this.device) return;
    this.device.addEventListener('inputreport', this._boundOnInputReport);
    this._attached = true;
  }

  _detachListener() {
    if (!this._attached || !this.device) return;
    this.device.removeEventListener('inputreport', this._boundOnInputReport);
    this._attached = false;
  }

  _rejectAll(err) {
    if (this._pending) {
      const p = this._pending;
      this._pending = null;
      clearTimeout(p.timer);
      p.reject(err);
    }
    while (this._queue.length > 0) {
      const task = this._queue.shift();
      task.reject(err);
    }
    this._running = false;
  }

  _handleInputReport(event) {
    const raw = toUint8Array(event?.data);
    if (raw.length === 0) return;

    // 1. 优先匹配当前在途请求响应（允许短包响应 raw[4] <= reqLen，例如 0x03 getInfo 实测返回 27B）
    // 对写命令 ACK（如 0x0E SET_BASE）对齐官方 M HUB class P._isMatch 规则：不因 ACK 字节[3]校验和差异丢包
    if (this._pending && raw.length >= 8 && raw[0] === GLW_RES_FLAG) {
      const parsed = parseGlwPacket(raw);
      const { cmd, reqLen, offset, isWrite } = this._pending;
      const offLo = offset & 0xff;
      const offHi = (offset >> 8) & 0xff;
      if (
        (isWrite || parsed.checksumValid) &&
        parsed.command === (cmd & 0xff) &&
        parsed.length <= reqLen &&
        raw[5] === offLo &&
        raw[6] === offHi
      ) {
        const p = this._pending;
        this._pending = null;
        clearTimeout(p.timer);
        if (isWrite && !parsed.checksumValid) {
          p.resolve({ ...parsed, ok: true, ackWithoutChecksum: true });
        } else {
          p.resolve(parsed);
        }
        return;
      }
    }

    // 2. 异步主动推送分发
    const b0 = raw[0];
    if (b0 === 0xa0) {
      // 实时行程 / 全键校准帧（大端 uint16）
      const rawTravel = ((raw[6] ?? 0) << 8) | (raw[7] ?? 0);
      this._emit('calibration', {
        type: raw[1] ?? 0,
        code1: raw[2] ?? 0,
        code2: raw[3] ?? 0,
        rawTravel: rawTravel <= 10 ? 0 : rawTravel,
        rawTravelUnfiltered: rawTravel,
        calStatus: raw[10] ?? 0,
        raw,
      });
      return;
    }
    if (b0 === 0xa1) {
      this._emit('profile', { activeIndex: raw[2] ?? 0, raw });
      return;
    }
    if (b0 === 0xa4) {
      this._emit('profile:pre-notify', { activeIndex: raw[2] ?? 0, raw });
      return;
    }
    if (b0 === 0xa3) {
      this._emit('funcConfigUpdate', { raw });
      return;
    }
    if (b0 === 0xa2 || (b0 === 0xfa && raw[1] === 0xfb && raw[2] === 0xff)) {
      this._emit('reset', { raw });
      return;
    }
    if (b0 === 0xfa && raw[1] === 0xfb && raw[2] === 0x07) {
      const isCharging = raw[4] === 1;
      const level = raw[3] ?? 0;
      this._emit('battery', {
        isCharging,
        batteryPercent: level > 0 ? Math.min(100, level) : null,
        raw,
      });
      return;
    }
    if (b0 === 0xfa && raw[1] === 0xfb && raw[2] === 0x06) {
      this._emit('wirelessStatus', { awake: raw[3] === 1, raw });
      return;
    }
    if (b0 === 0xaa && raw[1] === 0xfa) {
      this._emit('light', { raw });
    }
  }

  sendPacket(command, offset, dataOrReadSize, options = {}) {
    const priority = options.priority ?? GLW_PRIORITY.NORMAL;
    if (priority === GLW_PRIORITY.COULD_IGNORE && this._queue.length >= 2) {
      return Promise.resolve(null);
    }

    return new Promise((resolve, reject) => {
      const task = {
        command,
        offset,
        dataOrReadSize,
        priority,
        timeoutMs: options.timeoutMs ?? this.defaultTimeoutMs,
        retries: options.retries ?? this.defaultRetries,
        expectResponse: options.expectResponse !== false,
        resolve,
        reject,
      };
      this._queue.push(task);
      this._queue.sort((a, b) => b.priority - a.priority);
      this._drain();
    });
  }

  async _drain() {
    if (this._running) return;
    this._running = true;
    try {
      while (this._queue.length > 0) {
        const task = this._queue.shift();
        try {
          const result = await this._executeTask(task);
          task.resolve(result);
        } catch (err) {
          task.reject(err);
        }
      }
    } finally {
      this._running = false;
    }
  }

  async _executeTask(task) {
    this._attachListener();
    const isWrite = Array.isArray(task.dataOrReadSize) || ArrayBuffer.isView(task.dataOrReadSize);
    const pkt = buildGlwPacket(task.command, task.offset, task.dataOrReadSize);
    const reqLen = pkt[4];
    let lastError = null;

    for (let attempt = 0; attempt <= task.retries; attempt += 1) {
      try {
        if (!this.device || !this.device.opened) {
          throw new Error('GLW HIDDevice is not open');
        }
        if (!task.expectResponse) {
          await this.device.sendReport(0x00, pkt);
          return { ok: true, payload: new Uint8Array(0), length: 0, offset: task.offset };
        }

        const response = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            if (this._pending && this._pending.resolve === resolve) {
              this._pending = null;
            }
            reject(
              new Error(
                `GLW timeout cmd=0x${task.command.toString(16)} off=${task.offset} len=${reqLen}`
              )
            );
          }, task.timeoutMs);

          this._pending = {
            cmd: task.command,
            offset: task.offset,
            reqLen,
            isWrite,
            resolve,
            reject,
            timer,
          };

          Promise.resolve(this.device.sendReport(0x00, pkt)).catch((sendErr) => {
            if (this._pending && this._pending.resolve === resolve) {
              this._pending = null;
              clearTimeout(timer);
            }
            reject(sendErr);
          });
        });

        return response;
      } catch (err) {
        lastError = err;
        if (attempt < task.retries) {
          await delay(this.retryDelayMs);
        }
      }
    }

    throw lastError || new Error(`GLW command failed: 0x${task.command.toString(16)}`);
  }

  async readBlock(command, startOffset, totalLength, options = {}) {
    const maxChunk = Math.min(GLW_MAX_PAYLOAD, options.maxChunk ?? GLW_MAX_PAYLOAD);
    const out = new Uint8Array(totalLength);
    let cursor = 0;
    let actualLength = 0;

    while (cursor < totalLength) {
      const reqLen = Math.min(maxChunk, totalLength - cursor);
      const res = await this.sendPacket(command, startOffset + cursor, reqLen, options);
      const chunk = res?.payload || new Uint8Array(0);
      const copyLen = Math.min(chunk.length, totalLength - cursor);
      if (copyLen > 0) {
        out.set(chunk.subarray(0, copyLen), cursor);
      }
      actualLength += copyLen;
      cursor += reqLen;
      if (chunk.length < reqLen && totalLength <= maxChunk) {
        return options.preserveShortLength ? out.slice(0, actualLength) : out;
      }
    }

    return options.preserveShortLength ? out.slice(0, actualLength) : out;
  }

  async writeBlock(command, startOffset, dataInput, options = {}) {
    const data = toUint8Array(dataInput);
    if (data.length === 0) return true;

    const chunkSize = Math.max(1, options.chunkSize ?? 1);
    const maxPayload = Math.min(GLW_MAX_PAYLOAD, options.maxPayload ?? GLW_MAX_PAYLOAD);
    const alignedMax = Math.max(chunkSize, Math.floor(maxPayload / chunkSize) * chunkSize);

    let cursor = 0;
    while (cursor < data.length) {
      const remaining = data.length - cursor;
      let take = Math.min(alignedMax, remaining);
      if (take > chunkSize && take % chunkSize !== 0) {
        take = Math.floor(take / chunkSize) * chunkSize;
      }
      const slice = data.subarray(cursor, cursor + take);
      await this.sendPacket(command, startOffset + cursor, slice, options);
      cursor += take;
    }
    return true;
  }
}

// ============================================================================
// 4. KB-QHW 串行队列锁传输器（基础只读支持）
// ============================================================================

export class MchoseQhwTransport {
  constructor(hidDevice, options = {}) {
    this.device = hidDevice;
    this.defaultTimeoutMs = options.timeoutMs ?? 1000;
    this.frameSize = options.frameSize ?? QHW_FRAME_SIZE;

    this._seq = 0;
    this._queue = [];
    this._running = false;
    this._pending = null;
    this._attached = false;
    this._boundOnInputReport = (event) => this._handleInputReport(event);
  }

  async open() {
    if (!this.device) throw new Error('MchoseQhwTransport: missing HIDDevice');
    if (!this.device.opened) {
      await this.device.open();
    }
    this._attachListener();
  }

  async close() {
    this._detachListener();
    this._rejectAll(new Error('MchoseQhwTransport closed'));
    if (this.device && this.device.opened && typeof this.device.close === 'function') {
      try {
        await this.device.close();
      } catch {
        // ignore close error
      }
    }
  }

  detach() {
    this._detachListener();
    this._rejectAll(new Error('MchoseQhwTransport detached'));
  }

  _attachListener() {
    if (this._attached || !this.device) return;
    this.device.addEventListener('inputreport', this._boundOnInputReport);
    this._attached = true;
  }

  _detachListener() {
    if (!this._attached || !this.device) return;
    this.device.removeEventListener('inputreport', this._boundOnInputReport);
    this._attached = false;
  }

  _rejectAll(err) {
    if (this._pending) {
      const p = this._pending;
      this._pending = null;
      clearTimeout(p.timer);
      p.reject(err);
    }
    while (this._queue.length > 0) {
      const task = this._queue.shift();
      task.reject(err);
    }
    this._running = false;
  }

  _handleInputReport(event) {
    if (event?.reportId !== QHW_REPORT_ID) return;
    const raw = toUint8Array(event?.data);
    if (raw.length < 8) return;
    const parsed = parseQhwFrame(raw);
    if (!parsed.ok || !this._pending) return;
    if (parsed.cmdId === this._pending.cmdId) {
      const p = this._pending;
      this._pending = null;
      clearTimeout(p.timer);
      p.resolve(parsed);
    }
  }

  sendCommand(cmdId, payload = [], options = {}) {
    return new Promise((resolve, reject) => {
      this._queue.push({
        cmdId,
        payload,
        flags: options.flags ?? 0x03,
        timeoutMs: options.timeoutMs ?? this.defaultTimeoutMs,
        expectResponse: options.expectResponse !== false,
        resolve,
        reject,
      });
      this._drain();
    });
  }

  async _drain() {
    if (this._running) return;
    this._running = true;
    try {
      while (this._queue.length > 0) {
        const task = this._queue.shift();
        try {
          const result = await this._executeTask(task);
          task.resolve(result);
        } catch (err) {
          task.reject(err);
        }
      }
    } finally {
      this._running = false;
    }
  }

  async _executeTask(task) {
    this._attachListener();
    if (!this.device || !this.device.opened) {
      throw new Error('QHW HIDDevice is not open');
    }
    const seq = this._seq;
    this._seq = (this._seq + 1) & 0xff;
    const frame = buildQhwFrame(task.cmdId, task.payload, {
      flags: task.flags,
      seq,
      frameSize: this.frameSize,
    });

    if (!task.expectResponse) {
      await this.device.sendReport(QHW_REPORT_ID, frame);
      return { ok: true, cmdId: task.cmdId, payload: new Uint8Array(0), checksumValid: true };
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._pending && this._pending.resolve === resolve) {
          this._pending = null;
        }
        reject(new Error(`QHW timeout cmd=0x${task.cmdId.toString(16).padStart(4, '0')}`));
      }, task.timeoutMs);

      this._pending = { cmdId: task.cmdId, resolve, reject, timer };
      Promise.resolve(this.device.sendReport(QHW_REPORT_ID, frame)).catch((err) => {
        if (this._pending && this._pending.resolve === resolve) {
          this._pending = null;
          clearTimeout(timer);
        }
        reject(err);
      });
    });
  }
}
