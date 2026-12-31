/**
 * OpenRGB SDK 零依赖 TCP 客户端（严格默认连接本机回环 127.0.0.1:6742）
 *
 * 协议说明：
 * - Header 固定 16 字节: ['O','R','G','B', deviceIdx u32LE, pktId u32LE, dataSize u32LE]
 * - 支持握手协商协议版本 (cmd 40)、设置客户端名 (cmd 50)、查询控制器数量 (cmd 0)
 * - 支持逐个解析控制器类型与灯珠数量 (cmd 1)，自动映射风扇/内存/显卡/音箱/耳机/鼠标/键盘/灯带
 * - 支持切换 Custom 模式 (cmd 1101) 与实时推色 (cmd 1050)
 */

const net = require('node:net');

const MAGIC = Buffer.from('ORGB', 'ascii');
const HEADER_SIZE = 16;

const OPENRGB_PKT = Object.freeze({
  REQUEST_CONTROLLER_COUNT: 0,
  REQUEST_CONTROLLER_DATA: 1,
  REQUEST_PROTOCOL_VERSION: 40,
  SET_CLIENT_NAME: 50,
  RGBCONTROLLER_UPDATELEDS: 1050,
  RGBCONTROLLER_SETCUSTOMMODE: 1101,
  RGBCONTROLLER_UPDATEMODE: 1102,
});

const OPENRGB_TYPE_LABELS = Object.freeze({
  0: '主板',
  1: '内存',
  2: '显卡',
  3: '散热 / 风扇',
  4: 'LED 灯带',
  5: '键盘',
  6: '鼠标',
  7: '鼠标垫',
  8: '耳机',
  9: '耳机架',
  12: '音箱',
});

function isLoopbackHost(host) {
  const normalized = String(host || '').trim().toLowerCase();
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

function mapOpenRgbTypeToCategory(type, name = '') {
  switch (Number(type)) {
    case 0: // Motherboard
      return 'motherboard';
    case 1: // DRAM
      return 'ram';
    case 2: // GPU
      return 'gpu';
    case 3: // Cooler / Fan
      return /aio|pump|water|kraken|ryujin|liquid|冷头|水冷/i.test(String(name || ''))
        ? 'cooler'
        : 'fan';
    case 4: // LED Strip
      return 'strip';
    case 5: // Keyboard
      return 'keyboard';
    case 6: // Mouse
      return 'mouse';
    case 7: // MouseMat
      return 'strip';
    case 8: // Headset
    case 9: // Headset Stand
      return 'headset';
    case 12: // Speaker
      return 'speaker';
    default:
      return 'strip';
  }
}

function buildOpenRgbPacket(deviceIndex, packetId, payload = Buffer.alloc(0)) {
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const header = Buffer.alloc(HEADER_SIZE);
  MAGIC.copy(header, 0);
  header.writeUInt32LE(Number(deviceIndex) >>> 0, 4);
  header.writeUInt32LE(Number(packetId) >>> 0, 8);
  header.writeUInt32LE(body.length >>> 0, 12);
  return body.length > 0 ? Buffer.concat([header, body]) : header;
}

function parseOpenRgbHeader(buf) {
  if (!buf || buf.length < HEADER_SIZE) return null;
  if (buf[0] !== 0x4f || buf[1] !== 0x52 || buf[2] !== 0x47 || buf[3] !== 0x42) {
    return null;
  }
  return {
    deviceIndex: buf.readUInt32LE(4),
    packetId: buf.readUInt32LE(8),
    dataSize: buf.readUInt32LE(12),
  };
}

function readLengthPrefixedString(buf, offset) {
  if (offset + 2 > buf.length) return { value: '', nextOffset: buf.length };
  const len = buf.readUInt16LE(offset);
  const start = offset + 2;
  const end = Math.min(buf.length, start + len);
  const slice = buf.subarray(start, end);
  const nulIdx = slice.indexOf(0);
  const clean = nulIdx >= 0 ? slice.subarray(0, nulIdx) : slice;
  return { value: clean.toString('utf8').trim(), nextOffset: end };
}

function parseOpenRgbControllerData(buf, deviceIndex = 0, protocolVersion = 3) {
  if (!Buffer.isBuffer(buf) || buf.length < 10) {
    return {
      index: deviceIndex,
      name: `OpenRGB Device #${deviceIndex}`,
      vendor: 'OpenRGB',
      type: 4,
      category: 'strip',
      ledCount: 1,
    };
  }
  let off = 0;
  // data_size (u32LE)
  if (off + 4 <= buf.length) off += 4;
  // type (i32LE)
  const type = off + 4 <= buf.length ? buf.readInt32LE(off) : 4;
  off += 4;

  const nameRes = readLengthPrefixedString(buf, off);
  off = nameRes.nextOffset;

  let vendor = 'OpenRGB';
  if (protocolVersion >= 1) {
    const vRes = readLengthPrefixedString(buf, off);
    off = vRes.nextOffset;
    if (vRes.value) vendor = vRes.value;
  }

  // description, version, serial, location
  off = readLengthPrefixedString(buf, off).nextOffset;
  off = readLengthPrefixedString(buf, off).nextOffset;
  off = readLengthPrefixedString(buf, off).nextOffset;
  off = readLengthPrefixedString(buf, off).nextOffset;

  // Parse modes array (detect Direct mode for true per-LED streaming)
  const modes = [];
  let directModeIndex = -1;
  if (off + 2 <= buf.length) {
    const numModes = buf.readUInt16LE(off);
    off += 2;
    for (let m = 0; m < numModes && off < buf.length; m += 1) {
      const mName = readLengthPrefixedString(buf, off);
      off = mName.nextOffset;
      const value = off + 4 <= buf.length ? buf.readInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const flags = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const speedMin = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const speedMax = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const brightnessMin = protocolVersion >= 3 && off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (protocolVersion >= 3 && off + 4 <= buf.length) off += 4;
      const brightnessMax = protocolVersion >= 3 && off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (protocolVersion >= 3 && off + 4 <= buf.length) off += 4;
      const colorsMin = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const colorsMax = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const speed = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const brightness = protocolVersion >= 3 && off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (protocolVersion >= 3 && off + 4 <= buf.length) off += 4;
      const direction = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const colorMode = off + 4 <= buf.length ? buf.readUInt32LE(off) : 0;
      if (off + 4 <= buf.length) off += 4;
      const colors = [];
      if (off + 2 <= buf.length) {
        const numColors = buf.readUInt16LE(off);
        off += 2;
        for (let c = 0; c < numColors && off + 4 <= buf.length; c += 1) {
          colors.push(buf.readUInt32LE(off));
          off += 4;
        }
      }
      const modeObj = {
        index: m,
        name: mName.value || `Mode ${m}`,
        value,
        flags,
        speedMin,
        speedMax,
        brightnessMin,
        brightnessMax,
        colorsMin,
        colorsMax,
        speed,
        brightness,
        direction,
        colorMode,
        colors,
      };
      modes.push(modeObj);
      if (directModeIndex < 0 && /^direct$/i.test(modeObj.name.trim())) {
        directModeIndex = m;
      }
    }
    if (directModeIndex < 0) {
      const fallbackIdx = modes.findIndex(
        (mo) => (mo.flags & 0x20) !== 0 && /direct|custom/i.test(mo.name)
      );
      if (fallbackIdx >= 0) directModeIndex = fallbackIdx;
    }
  }

  // active_mode (i32LE)
  if (off + 4 <= buf.length) off += 4;

  // Parse zones array including Matrix2D map for keyboards/panels
  let zoneLedSum = 0;
  let matrixMap = null;
  const zones = [];
  if (off + 2 <= buf.length) {
    const numZones = buf.readUInt16LE(off);
    off += 2;
    for (let z = 0; z < numZones && off < buf.length; z += 1) {
      const zoneNameRes = readLengthPrefixedString(buf, off);
      off = zoneNameRes.nextOffset; // zone name
      const zoneType = off + 4 <= buf.length ? buf.readInt32LE(off) : 1;
      if (off + 4 <= buf.length) off += 4; // zone type
      if (off + 4 <= buf.length) off += 4; // leds_min
      if (off + 4 <= buf.length) off += 4; // leds_max
      const zoneStart = zoneLedSum;
      let zoneLedsCount = 0;
      if (off + 4 <= buf.length) {
        zoneLedsCount = buf.readUInt32LE(off);
        zoneLedSum += zoneLedsCount;
        off += 4; // leds_count
      }
      let zoneMatrix = null;
      if (off + 2 <= buf.length) {
        const matrixLen = buf.readUInt16LE(off);
        off += 2;
        const matrixStart = off;
        const matrixEnd = Math.min(buf.length, matrixStart + matrixLen);
        if (matrixLen >= 8 && matrixStart + 8 <= matrixEnd) {
          const rows = buf.readUInt32LE(matrixStart);
          const cols = buf.readUInt32LE(matrixStart + 4);
          const expected = rows * cols;
          if (rows > 1 && cols > 1 && expected <= 4096 && matrixStart + 8 + expected * 4 <= matrixEnd) {
            const map = [];
            for (let k = 0; k < expected; k += 1) {
              map.push(buf.readUInt32LE(matrixStart + 8 + k * 4));
            }
            zoneMatrix = { rows, cols, map };
            if (!matrixMap) {
              matrixMap = zoneMatrix;
            }
          }
        }
        off = matrixEnd;
      }
      zones.push({
        index: z,
        name: zoneNameRes.value || `Zone ${z + 1}`,
        type: zoneType,
        typeLabel: zoneType === 2 ? 'Matrix' : zoneType === 1 ? 'Linear' : 'Single',
        ledCount: zoneLedsCount,
        startLedIndex: zoneStart,
        matrixMap: zoneMatrix,
      });
    }
  }

  let ledCount = 0;
  if (off + 2 <= buf.length) {
    ledCount = buf.readUInt16LE(off);
  }
  if (!ledCount || ledCount <= 0) {
    ledCount = zoneLedSum > 0 ? zoneLedSum : 1;
  }

  return {
    index: deviceIndex,
    name: nameRes.value || `OpenRGB Device #${deviceIndex}`,
    vendor: vendor || 'OpenRGB',
    type,
    typeLabel: OPENRGB_TYPE_LABELS[Number(type)] || 'RGB 设备',
    category: mapOpenRgbTypeToCategory(type, nameRes.value),
    ledCount: Math.max(1, Math.min(2048, ledCount)),
    directModeIndex,
    directModeSupported: directModeIndex >= 0,
    modes,
    zones,
    matrixMap,
  };
}

function buildUpdateModePayload(modeIndex, mode, protocolVersion = 3) {
  const safeName = Buffer.from(`${String(mode?.name || 'Direct')}\0`, 'utf8');
  const nameLenBuf = Buffer.alloc(2);
  nameLenBuf.writeUInt16LE(safeName.length, 0);

  const colors = Array.isArray(mode?.colors) ? mode.colors : [];
  const intsCount = protocolVersion >= 3 ? 12 : 9;
  const fixedBuf = Buffer.alloc(intsCount * 4);
  let p = 0;
  fixedBuf.writeInt32LE(Number(mode?.value) || 0, p); p += 4;
  fixedBuf.writeUInt32LE(Number(mode?.flags) >>> 0, p); p += 4;
  fixedBuf.writeUInt32LE(Number(mode?.speedMin) >>> 0, p); p += 4;
  fixedBuf.writeUInt32LE(Number(mode?.speedMax) >>> 0, p); p += 4;
  if (protocolVersion >= 3) {
    fixedBuf.writeUInt32LE(Number(mode?.brightnessMin) >>> 0, p); p += 4;
    fixedBuf.writeUInt32LE(Number(mode?.brightnessMax) >>> 0, p); p += 4;
  }
  fixedBuf.writeUInt32LE(Number(mode?.colorsMin) >>> 0, p); p += 4;
  fixedBuf.writeUInt32LE(Number(mode?.colorsMax) >>> 0, p); p += 4;
  fixedBuf.writeUInt32LE(Number(mode?.speed) >>> 0, p); p += 4;
  if (protocolVersion >= 3) {
    fixedBuf.writeUInt32LE(Number(mode?.brightness) >>> 0, p); p += 4;
  }
  fixedBuf.writeUInt32LE(Number(mode?.direction) >>> 0, p); p += 4;
  fixedBuf.writeUInt32LE(Number(mode?.colorMode) >>> 0, p);

  const numColorsBuf = Buffer.alloc(2);
  numColorsBuf.writeUInt16LE(colors.length, 0);
  const colorsBuf = Buffer.alloc(colors.length * 4);
  for (let i = 0; i < colors.length; i += 1) {
    colorsBuf.writeUInt32LE(Number(colors[i]) >>> 0, i * 4);
  }

  const modeIdxBuf = Buffer.alloc(4);
  modeIdxBuf.writeInt32LE(Number(modeIndex) || 0, 0);

  const body = Buffer.concat([modeIdxBuf, nameLenBuf, safeName, fixedBuf, numColorsBuf, colorsBuf]);
  const sizeBuf = Buffer.alloc(4);
  sizeBuf.writeUInt32LE(4 + body.length, 0);
  return Buffer.concat([sizeBuf, body]);
}

function buildUpdateLedsPayload(rgbBytes) {
  const arr = rgbBytes instanceof Uint8Array || Buffer.isBuffer(rgbBytes)
    ? rgbBytes
    : Array.isArray(rgbBytes)
      ? Uint8Array.from(rgbBytes)
      : new Uint8Array(0);
  const ledCount = Math.floor(arr.length / 3);
  const dataSize = 4 + 2 + ledCount * 4;
  const buf = Buffer.alloc(dataSize);
  buf.writeUInt32LE(dataSize, 0);
  buf.writeUInt16LE(ledCount, 4);
  let p = 6;
  for (let i = 0; i < ledCount; i += 1) {
    buf[p++] = arr[i * 3] & 0xff;
    buf[p++] = arr[i * 3 + 1] & 0xff;
    buf[p++] = arr[i * 3 + 2] & 0xff;
    buf[p++] = 0x00;
  }
  return buf;
}

class OpenRgbClient {
  constructor() {
    this._socket = null;
    this._rxBuf = Buffer.alloc(0);
    this._waiters = [];
    this._connected = false;
    this._host = '127.0.0.1';
    this._port = 6742;
    this._protocolVersion = 0;
    this._controllers = [];
    this._lastError = '';
  }

  getStatus() {
    return {
      connected: this._connected,
      host: this._host,
      port: this._port,
      protocolVersion: this._protocolVersion,
      controllers: this._controllers.map((c) => ({ ...c })),
      lastError: this._lastError || null,
    };
  }

  _consumeBuffer() {
    while (this._rxBuf.length >= HEADER_SIZE) {
      const header = parseOpenRgbHeader(this._rxBuf);
      if (!header) {
        this._rxBuf = Buffer.alloc(0);
        return;
      }
      const total = HEADER_SIZE + header.dataSize;
      if (this._rxBuf.length < total) return;
      const body = this._rxBuf.subarray(HEADER_SIZE, total);
      this._rxBuf = this._rxBuf.subarray(total);

      const waiterIdx = this._waiters.findIndex((w) => w.packetId === header.packetId);
      if (waiterIdx >= 0) {
        const [waiter] = this._waiters.splice(waiterIdx, 1);
        clearTimeout(waiter.timer);
        waiter.resolve({ header, body });
      }
    }
  }

  _request(deviceIndex, packetId, payload = Buffer.alloc(0), timeoutMs = 1500) {
    return new Promise((resolve, reject) => {
      if (!this._socket || this._socket.destroyed) {
        reject(new Error('OpenRGB socket is not connected'));
        return;
      }
      const timer = setTimeout(() => {
        const idx = this._waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) this._waiters.splice(idx, 1);
        reject(new Error(`OpenRGB request timeout (cmd=${packetId})`));
      }, timeoutMs);
      this._waiters.push({ packetId, timer, resolve, reject });
      this._socket.write(buildOpenRgbPacket(deviceIndex, packetId, payload));
    });
  }

  async connect({ host = '127.0.0.1', port = 6742, clientName = 'OpenFlux Hub', timeoutMs = 2000 } = {}) {
    this.disconnect();
    const safeHost = String(host || '127.0.0.1').trim() || '127.0.0.1';
    if (!isLoopbackHost(safeHost)) {
      throw new Error('出于安全限制，OpenRGB SDK 仅允许连接本机回环地址 (127.0.0.1 / localhost)');
    }
    const safePort = Number(port) > 0 && Number(port) <= 65535 ? Number(port) : 6742;
    this._host = safeHost;
    this._port = safePort;
    this._lastError = '';

    await new Promise((resolve, reject) => {
      const sock = net.createConnection({ host: safeHost, port: safePort });
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error(`连接 OpenRGB (${safeHost}:${safePort}) 超时，请确认 OpenRGB 已开启 SDK Server`));
      }, timeoutMs);

      sock.once('connect', () => {
        clearTimeout(timer);
        this._socket = sock;
        this._rxBuf = Buffer.alloc(0);
        resolve();
      });
      sock.once('error', (err) => {
        clearTimeout(timer);
        reject(new Error(`无法连接 OpenRGB (${safeHost}:${safePort}): ${err?.message || err}`));
      });
      sock.on('data', (chunk) => {
        this._rxBuf = Buffer.concat([this._rxBuf, chunk]);
        this._consumeBuffer();
      });
      sock.on('close', () => {
        this._connected = false;
        while (this._waiters.length > 0) {
          const w = this._waiters.shift();
          clearTimeout(w.timer);
          w.reject(new Error('OpenRGB connection closed'));
        }
      });
      sock.on('error', (err) => {
        this._lastError = err?.message || String(err);
      });
    });

    try {
      // 1. 协商协议版本（优先 3）
      const verBuf = Buffer.alloc(4);
      verBuf.writeUInt32LE(3, 0);
      try {
        const verRes = await this._request(0, OPENRGB_PKT.REQUEST_PROTOCOL_VERSION, verBuf, 1000);
        this._protocolVersion = verRes.body.length >= 4 ? Math.min(3, verRes.body.readUInt32LE(0)) : 0;
      } catch {
        this._protocolVersion = 0;
      }

      // 2. 设置客户端标识名（以 \0 结尾）
      const namePayload = Buffer.from(`${clientName}\0`, 'utf8');
      this._socket.write(buildOpenRgbPacket(0, OPENRGB_PKT.SET_CLIENT_NAME, namePayload));

      // 3. 查询控制器总数并拉取详情
      const countRes = await this._request(0, OPENRGB_PKT.REQUEST_CONTROLLER_COUNT, Buffer.alloc(0), 1500);
      const count = countRes.body.length >= 4 ? Math.min(64, countRes.body.readUInt32LE(0)) : 0;
      const controllers = [];
      for (let i = 0; i < count; i += 1) {
        const protoPayload = Buffer.alloc(4);
        protoPayload.writeUInt32LE(this._protocolVersion, 0);
        const dataRes = await this._request(
          i,
          OPENRGB_PKT.REQUEST_CONTROLLER_DATA,
          this._protocolVersion >= 1 ? protoPayload : Buffer.alloc(0),
          1500
        );
        controllers.push(parseOpenRgbControllerData(dataRes.body, i, this._protocolVersion));
      }

      this._controllers = controllers;
      this._connected = true;
      return this.getStatus();
    } catch (err) {
      this._lastError = err?.message || String(err);
      this.disconnect();
      throw err;
    }
  }

  setCustomMode(deviceIndex) {
    if (!this._connected || !this._socket || this._socket.destroyed) return false;
    this._socket.write(buildOpenRgbPacket(deviceIndex, OPENRGB_PKT.RGBCONTROLLER_SETCUSTOMMODE));
    return true;
  }

  setDirectMode(deviceIndex) {
    if (!this._connected || !this._socket || this._socket.destroyed) return false;
    const ctrl = this._controllers.find((c) => c.index === deviceIndex);
    if (ctrl && ctrl.directModeIndex >= 0 && ctrl.modes?.[ctrl.directModeIndex]) {
      const payload = buildUpdateModePayload(
        ctrl.directModeIndex,
        ctrl.modes[ctrl.directModeIndex],
        this._protocolVersion || 3
      );
      this._socket.write(buildOpenRgbPacket(deviceIndex, OPENRGB_PKT.RGBCONTROLLER_UPDATEMODE, payload));
      return true;
    }
    return this.setCustomMode(deviceIndex);
  }

  updateLeds(deviceIndex, rgbBytes) {
    if (!this._connected || !this._socket || this._socket.destroyed) return false;
    if (this._socket.writableLength > 64 * 1024) return false;
    const payload = buildUpdateLedsPayload(rgbBytes);
    this._socket.write(buildOpenRgbPacket(deviceIndex, OPENRGB_PKT.RGBCONTROLLER_UPDATELEDS, payload));
    return true;
  }

  disconnect() {
    this._connected = false;
    this._controllers = [];
    while (this._waiters.length > 0) {
      const w = this._waiters.shift();
      clearTimeout(w.timer);
      w.reject(new Error('OpenRGB disconnected'));
    }
    if (this._socket) {
      try {
        this._socket.removeAllListeners();
        this._socket.destroy();
      } catch {
        // ignore
      }
      this._socket = null;
    }
    this._rxBuf = Buffer.alloc(0);
    return this.getStatus();
  }
}

module.exports = {
  OPENRGB_PKT,
  OPENRGB_TYPE_LABELS,
  HEADER_SIZE,
  OpenRgbClient,
  isLoopbackHost,
  mapOpenRgbTypeToCategory,
  buildOpenRgbPacket,
  parseOpenRgbHeader,
  parseOpenRgbControllerData,
  buildUpdateLedsPayload,
  buildUpdateModePayload,
};
