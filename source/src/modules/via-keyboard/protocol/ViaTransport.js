/**
 * QMK / VIA / Vial WebHID Raw HID 串行传输层 (SDK v1)
 *
 * 规范：
 * - Usage Page: 0xFF60
 * - Usage ID  : 0x0061
 * - Report ID : 0x00（固定 32 字节双向报文）
 * - 并发策略  : 严格串行 Promise 队列，单包默认 800ms 超时熔断
 */

export const VIA_USAGE_PAGE = 0xff60;
export const VIA_USAGE = 0x0061;
export const VIA_REPORT_SIZE = 32;
export const VIA_DEFAULT_TIMEOUT_MS = 800;
export const VIA_HANDSHAKE_TIMEOUT_MS = 1200;

export function isLiveViaHidDevice(rawDev) {
  return Boolean(
    rawDev &&
      typeof rawDev.open === 'function' &&
      typeof rawDev.sendReport === 'function' &&
      typeof rawDev.addEventListener === 'function' &&
      typeof rawDev.removeEventListener === 'function'
  );
}

export class ViaTransport {
  constructor(hidDevice) {
    this._device = hidDevice || null;
    this._queue = Promise.resolve();
  }

  get device() {
    return this._device;
  }

  get opened() {
    return Boolean(this._device?.opened);
  }

  async open() {
    if (!this._device) {
      throw new Error('未绑定有效的 VIA / Vial WebHID 设备句柄');
    }
    if (this._device.opened) return true;
    try {
      await this._device.open();
      return true;
    } catch (err) {
      const baseMsg = err?.message || String(err);
      throw new Error(
        `无法打开 VIA / Vial Raw HID 通道（${baseMsg}）。请先关闭浏览器 VIA/Vial 网页、SignalRGB、OpenRGB 或厂商驱动后重试。`
      );
    }
  }

  async close() {
    if (!this._device || !this._device.opened) return;
    if (typeof this._device.close === 'function') {
      try {
        await this._device.close();
      } catch {
        // ignore close error on disconnected handle
      }
    }
  }

  /**
   * 串行发送 32 字节 Raw HID 指令并等待匹配回包。
   * 注意：Vial 0xFE 扩展指令回包首字节不一定回显 0xFE，调用方需传入 matchResponse: () => true。
   */
  sendAndReceive(payloadBytes, { timeoutMs = VIA_DEFAULT_TIMEOUT_MS, matchResponse = null } = {}) {
    const task = this._queue.then(() =>
      this._sendAndReceiveOnce(payloadBytes, { timeoutMs, matchResponse })
    );
    // 确保单次超时或异常不会永久锁死后续队列
    this._queue = task.then(
      () => undefined,
      () => undefined
    );
    return task;
  }

  async _sendAndReceiveOnce(payloadBytes, { timeoutMs = VIA_DEFAULT_TIMEOUT_MS, matchResponse = null } = {}) {
    await this.open();

    const frame = new Uint8Array(VIA_REPORT_SIZE);
    if (payloadBytes) {
      const src =
        payloadBytes instanceof Uint8Array
          ? payloadBytes
          : Uint8Array.from(Array.isArray(payloadBytes) ? payloadBytes : []);
      frame.set(src.subarray(0, VIA_REPORT_SIZE), 0);
    }

    const matcher =
      typeof matchResponse === 'function' ? matchResponse : (reply) => reply[0] === frame[0];

    return new Promise((resolve, reject) => {
      let settled = false;
      let timerId = null;

      const cleanup = () => {
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        try {
          this._device.removeEventListener('inputreport', onReport);
        } catch {
          // ignore listener cleanup errors
        }
      };

      const onReport = (event) => {
        if (settled) return;
        const dv = event?.data;
        if (!dv) return;
        const raw = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
        const reply = new Uint8Array(VIA_REPORT_SIZE);
        reply.set(raw.subarray(0, VIA_REPORT_SIZE), 0);
        if (!matcher(reply, frame)) return;
        settled = true;
        cleanup();
        resolve(reply);
      };

      timerId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        const cmdHex = `0x${frame[0].toString(16).toUpperCase().padStart(2, '0')}`;
        reject(new Error(`VIA / Vial Raw HID 指令 ${cmdHex} 响应超时 (${timeoutMs}ms)`));
      }, Math.max(50, Number(timeoutMs) || VIA_DEFAULT_TIMEOUT_MS));

      this._device.addEventListener('inputreport', onReport);

      Promise.resolve(this._device.sendReport(0, frame)).catch((err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err instanceof Error ? err : new Error(String(err)));
      });
    });
  }
}
