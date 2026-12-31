/**
 * ZMK Studio Web Bluetooth BLE GATT Transport Layer (Milestone ZMK-C)
 *
 * Service & characteristic UUIDs aligned with `@zmkfirmware/zmk-studio-ts-client@0.0.18`:
 * - Service UUID: 00000000-0196-6107-c967-c5cfb1c2482a
 * - RPC Characteristic UUID: 00000001-0196-6107-c967-c5cfb1c2482a
 *
 * Optional real battery readout strictly queries standard BLE Battery Service (0x180F / 0x2A19)
 * and returns null when unsupported or unavailable (never synthesizes fake battery percentages).
 */

import { createZmkFrameParser, encodeZmkFrame } from './ZmkFraming.js';

export const ZMK_BLE_SERVICE_UUID = '00000000-0196-6107-c967-c5cfb1c2482a';
export const ZMK_BLE_RPC_CHRC_UUID = '00000001-0196-6107-c967-c5cfb1c2482a';
export const BLE_BATTERY_SERVICE_UUID = 0x180f;
export const BLE_BATTERY_LEVEL_CHRC_UUID = 0x2a19;
export const ZMK_BLE_DEFAULT_CHUNK_SIZE = 20;

export function isLiveWebBluetoothDevice(device) {
  return Boolean(
    device &&
      device.gatt &&
      typeof device.gatt.connect === 'function'
  );
}

export async function requestZmkBleDevice(
  bluetoothApi = typeof navigator !== 'undefined' ? navigator.bluetooth : null
) {
  if (!bluetoothApi || typeof bluetoothApi.requestDevice !== 'function') {
    throw new Error('当前环境不支持 Web Bluetooth API');
  }
  return bluetoothApi.requestDevice({
    filters: [{ services: [ZMK_BLE_SERVICE_UUID] }],
    optionalServices: [ZMK_BLE_SERVICE_UUID, BLE_BATTERY_SERVICE_UUID],
  });
}

function toUint8ArrayFromDataView(val) {
  if (!val) return null;
  if (val instanceof Uint8Array) return val;
  if (ArrayBuffer.isView(val)) {
    return new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
  }
  if (val instanceof ArrayBuffer) {
    return new Uint8Array(val);
  }
  return null;
}

export class ZmkBleTransport {
  constructor(device, { chunkSize = ZMK_BLE_DEFAULT_CHUNK_SIZE } = {}) {
    this._device = device || null;
    this._chunkSize = Math.max(16, Math.min(244, Math.trunc(Number(chunkSize) || ZMK_BLE_DEFAULT_CHUNK_SIZE)));
    this._server = null;
    this._char = null;
    this._opened = false;
    this._closing = false;
    this._frameListeners = new Set();
    this._errorListeners = new Set();
    this._parser = createZmkFrameParser(
      (frame) => this._emitFrame(frame),
      { onError: (err) => this._emitError(err) }
    );
    this._onValueChanged = (ev) => {
      const bytes = toUint8ArrayFromDataView(ev?.target?.value);
      if (bytes && bytes.length > 0) {
        this._parser.feed(bytes);
      }
    };
    this._onDisconnected = () => {
      const wasOpen = this._opened;
      this._opened = false;
      this._char = null;
      this._server = null;
      if (wasOpen && !this._closing) {
        this._emitError(new Error('ZMK Studio BLE 连接已断开'));
      }
    };
  }

  get transportType() {
    return 'ble-gatt';
  }

  get device() {
    return this._device;
  }

  get opened() {
    return this._opened;
  }

  onFrame(listener) {
    if (typeof listener === 'function') this._frameListeners.add(listener);
    return () => this._frameListeners.delete(listener);
  }

  offFrame(listener) {
    this._frameListeners.delete(listener);
  }

  onError(listener) {
    if (typeof listener === 'function') this._errorListeners.add(listener);
    return () => this._errorListeners.delete(listener);
  }

  _emitFrame(frame) {
    for (const fn of [...this._frameListeners]) {
      try {
        fn(frame);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  _emitError(err) {
    for (const fn of [...this._errorListeners]) {
      try {
        fn(err);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  async open() {
    if (!isLiveWebBluetoothDevice(this._device)) {
      throw new Error('未绑定有效的 Web Bluetooth 设备句柄');
    }
    if (this._opened && this._char) return true;
    this._closing = false;
    this._parser.reset();

    try {
      this._server = this._device.gatt.connected
        ? this._device.gatt
        : await this._device.gatt.connect();
      const service = await this._server.getPrimaryService(ZMK_BLE_SERVICE_UUID);
      const rpcChar = await service.getCharacteristic(ZMK_BLE_RPC_CHRC_UUID);

      // Reconnecting to the same BLE device requires stopping notifications first
      // to avoid silently dropped GATT indication/notification packets.
      if (typeof rpcChar.stopNotifications === 'function') {
        try {
          await rpcChar.stopNotifications();
        } catch {
          // ignore if notifications were not active yet
        }
      }
      if (typeof rpcChar.startNotifications === 'function') {
        await rpcChar.startNotifications();
      }

      if (typeof rpcChar.addEventListener === 'function') {
        rpcChar.addEventListener('characteristicvaluechanged', this._onValueChanged);
      }
      if (typeof this._device.addEventListener === 'function') {
        this._device.addEventListener('gattserverdisconnected', this._onDisconnected);
      }

      this._char = rpcChar;
      this._opened = true;
      return true;
    } catch (err) {
      const msg = err?.message || String(err);
      throw new Error(`无法打开 ZMK Studio BLE GATT 通道（${msg}）`);
    }
  }

  async sendFrame(payloadBytes) {
    await this.open();
    if (!this._char) {
      throw new Error('当前 BLE RPC 特征不可写');
    }
    const framed = encodeZmkFrame(payloadBytes);
    for (let offset = 0; offset < framed.length; offset += this._chunkSize) {
      const chunk = framed.subarray(offset, Math.min(offset + this._chunkSize, framed.length));
      if (typeof this._char.writeValueWithoutResponse === 'function') {
        await this._char.writeValueWithoutResponse(chunk);
      } else if (typeof this._char.writeValue === 'function') {
        await this._char.writeValue(chunk);
      } else {
        throw new Error('当前 BLE RPC 特征不支持写入');
      }
    }
  }

  async readBatteryLevel() {
    try {
      if (!this._device?.gatt?.connected) return null;
      const batteryService = await this._device.gatt.getPrimaryService(BLE_BATTERY_SERVICE_UUID);
      const levelChar = await batteryService.getCharacteristic(BLE_BATTERY_LEVEL_CHRC_UUID);
      const dv = await levelChar.readValue();
      const bytes = toUint8ArrayFromDataView(dv);
      if (!bytes || bytes.length < 1) return null;
      const pct = bytes[0];
      if (Number.isInteger(pct) && pct >= 0 && pct <= 100) {
        return pct;
      }
      return null;
    } catch {
      return null;
    }
  }

  async close() {
    this._closing = true;
    this._opened = false;

    const ch = this._char;
    this._char = null;
    if (ch) {
      if (typeof ch.removeEventListener === 'function') {
        ch.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      }
      if (typeof ch.stopNotifications === 'function') {
        try {
          await ch.stopNotifications();
        } catch {
          // ignore teardown errors
        }
      }
    }

    if (this._device && typeof this._device.removeEventListener === 'function') {
      this._device.removeEventListener('gattserverdisconnected', this._onDisconnected);
    }

    this._parser.reset();

    if (this._device?.gatt?.connected && typeof this._device.gatt.disconnect === 'function') {
      try {
        this._device.gatt.disconnect();
      } catch {
        // ignore disconnect errors
      }
    }
    this._server = null;
  }
}
