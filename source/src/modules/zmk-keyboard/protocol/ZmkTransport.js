/**
 * ZMK Studio WebSerial Transport Layer (115200 baud CDC ACM)
 *
 * Pure JS zero-dependency stream wrapper using ZmkFraming.
 */

import { createZmkFrameParser, encodeZmkFrame } from './ZmkFraming.js';

export const ZMK_DEFAULT_BAUD_RATE = 115200;
export const ZMK_DEFAULT_TIMEOUT_MS = 1500;

export function isLiveWebSerialPort(port) {
  return Boolean(
    port &&
      typeof port.open === 'function' &&
      typeof port.close === 'function' &&
      port.readable !== undefined &&
      port.writable !== undefined
  );
}

export class ZmkTransport {
  constructor(port, { baudRate = ZMK_DEFAULT_BAUD_RATE } = {}) {
    this._port = port || null;
    this._baudRate = baudRate;
    this._opened = false;
    this._reader = null;
    this._readLoopPromise = null;
    this._closing = false;
    this._frameListeners = new Set();
    this._errorListeners = new Set();
    this._parser = createZmkFrameParser(
      (frame) => this._emitFrame(frame),
      { onError: (err) => this._emitError(err) }
    );
  }

  get port() {
    return this._port;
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
    if (!this._port) {
      throw new Error('未绑定有效的 WebSerial 串口句柄');
    }
    if (this._opened) return true;
    this._closing = false;
    this._parser.reset();

    if (!this._port.readable || !this._port.writable) {
      try {
        await this._port.open({ baudRate: this._baudRate });
      } catch (err) {
        const msg = err?.message || String(err);
        throw new Error(
          `无法打开 ZMK Studio 串口通道（${msg}）。请先关闭浏览器 ZMK Studio 网页或其他串口调试工具后重试。`
        );
      }
    }

    this._opened = true;
    this._startReadLoop();
    return true;
  }

  _startReadLoop() {
    if (this._readLoopPromise || !this._port?.readable?.getReader) return;
    const reader = this._port.readable.getReader();
    this._reader = reader;

    this._readLoopPromise = (async () => {
      try {
        while (!this._closing) {
          const res = await reader.read();
          if (res?.done) break;
          if (res?.value) {
            this._parser.feed(res.value);
          }
        }
      } catch (err) {
        if (!this._closing) {
          this._emitError(err instanceof Error ? err : new Error(String(err)));
        }
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // ignore release error
        }
        if (this._reader === reader) this._reader = null;
        this._readLoopPromise = null;
      }
    })();
  }

  async sendFrame(payloadBytes) {
    await this.open();
    if (!this._port?.writable?.getWriter) {
      throw new Error('当前串口不可写入');
    }
    const framed = encodeZmkFrame(payloadBytes);
    const writer = this._port.writable.getWriter();
    try {
      await writer.write(framed);
    } finally {
      try {
        writer.releaseLock();
      } catch {
        // ignore release error
      }
    }
  }

  async close() {
    this._closing = true;
    this._opened = false;

    const reader = this._reader;
    this._reader = null;
    if (reader) {
      try {
        await reader.cancel();
      } catch {
        // ignore cancel error
      }
      try {
        reader.releaseLock();
      } catch {
        // ignore release error
      }
    }
    if (this._readLoopPromise) {
      try {
        await this._readLoopPromise;
      } catch {
        // ignore read loop teardown error
      }
      this._readLoopPromise = null;
    }
    this._parser.reset();

    if (this._port && typeof this._port.close === 'function') {
      try {
        await this._port.close();
      } catch {
        // ignore close error on disconnected port
      }
    }
  }
}
