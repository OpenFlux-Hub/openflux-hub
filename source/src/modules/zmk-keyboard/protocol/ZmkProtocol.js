/**
 * ZMK Studio RPC Protocol Client (Milestone ZMK-B)
 *
 * Implements:
 * - ZMK-A core handshake (`get_device_info`, `get_lock_state`, `lock_state_changed`)
 * - ZMK-B behaviors discovery (`list_all_behaviors`, `get_behavior_details`)
 * - ZMK-B keymap & layout editing (`get_keymap`, `get_physical_layouts`,
 *   `set_layer_binding`, `check_unsaved_changes`, `save_changes`,
 *   `discard_changes`, `set_layer_props`, `unsaved_changes_status_changed`)
 */

import { ZMK_DEFAULT_TIMEOUT_MS, ZmkTransport } from './ZmkTransport.js';
import { ZmkBleTransport } from './ZmkBleTransport.js';
import {
  decodeStudioResponse,
  encodeStudioBehaviorsRequest,
  encodeStudioCoreRequest,
  encodeStudioKeymapRequest,
} from './ZmkProtobuf.js';

export const ZMK_STUDIO_VID_PID_HINTS = Object.freeze([
  Object.freeze({ usbVendorId: 0x1d50, usbProductId: 0x615e }),
]);

const protocolCache = new WeakMap();

export class ZmkProtocol {
  constructor(port, { timeoutMs = ZMK_DEFAULT_TIMEOUT_MS, transport = null } = {}) {
    this._transport = transport || new ZmkTransport(port);
    this._timeoutMs = timeoutMs;
    this._nextRequestId = 1;
    this._pending = new Map();
    this._notificationListeners = new Set();
    this._unsubFrame = this._transport.onFrame((frame) => this._handleIncomingFrame(frame));
    this._unsubError = this._transport.onError((err) => this._rejectAllPending(err));
  }

  get transport() {
    return this._transport;
  }

  onNotification(listener) {
    if (typeof listener === 'function') this._notificationListeners.add(listener);
    return () => this._notificationListeners.delete(listener);
  }

  _emitNotification(evt) {
    for (const fn of [...this._notificationListeners]) {
      try {
        fn(evt);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  _rejectAllPending(err) {
    for (const [reqId, entry] of this._pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(err);
      this._pending.delete(reqId);
    }
  }

  _handleIncomingFrame(frame) {
    let decoded;
    try {
      decoded = decodeStudioResponse(frame);
    } catch {
      return;
    }

    if (decoded.kind === 'notification') {
      this._emitNotification({
        ...decoded,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (decoded.kind === 'request_response' && this._pending.has(decoded.requestId)) {
      const entry = this._pending.get(decoded.requestId);
      clearTimeout(entry.timer);
      this._pending.delete(decoded.requestId);
      if (decoded.subsystem === 'meta' && decoded.metaError) {
        entry.reject(new Error(decoded.metaError.label));
      } else {
        entry.resolve(decoded);
      }
    }
  }

  async _sendRequest(requestId, payload, label) {
    const responsePromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._pending.has(requestId)) {
          this._pending.delete(requestId);
          reject(new Error(`ZMK Studio 指令超时 (${label}, ${this._timeoutMs}ms)`));
        }
      }, this._timeoutMs);
      this._pending.set(requestId, { resolve, reject, timer });
    });

    try {
      await this._transport.sendFrame(payload);
    } catch (err) {
      const pending = this._pending.get(requestId);
      if (pending) {
        clearTimeout(pending.timer);
        this._pending.delete(requestId);
      }
      throw err;
    }

    return responsePromise;
  }

  async _sendCoreRequest(command) {
    const requestId = this._nextRequestId++;
    const payload = encodeStudioCoreRequest({ requestId, command });
    return this._sendRequest(requestId, payload, command);
  }

  async _sendBehaviorsRequest(command, params = {}) {
    const requestId = this._nextRequestId++;
    const payload = encodeStudioBehaviorsRequest({ requestId, command, ...params });
    return this._sendRequest(requestId, payload, command);
  }

  async _sendKeymapRequest(command, params = {}) {
    const requestId = this._nextRequestId++;
    const payload = encodeStudioKeymapRequest({ requestId, command, ...params });
    return this._sendRequest(requestId, payload, command);
  }

  async getDeviceInfo() {
    const res = await this._sendCoreRequest('get_device_info');
    return (
      res.deviceInfo || {
        name: 'ZMK Keyboard',
        serialPresent: false,
        serialLength: 0,
      }
    );
  }

  async getLockState() {
    const res = await this._sendCoreRequest('get_lock_state');
    const lockState = res.lockState === 'unlocked' ? 'unlocked' : 'locked';
    return {
      lockState,
      unlocked: lockState === 'unlocked',
    };
  }

  async probeHandshake() {
    const start = Date.now();
    const deviceInfo = await this.getDeviceInfo();
    const lock = await this.getLockState();
    return {
      verified: true,
      deviceName: deviceInfo.name || 'ZMK Keyboard',
      serialPresent: Boolean(deviceInfo.serialPresent),
      serialLength: Number(deviceInfo.serialLength) || 0,
      lockState: lock.lockState,
      unlocked: lock.unlocked,
      transport: this._transport.transportType || 'webserial',
      rpcLatencyMs: Math.max(0, Date.now() - start),
    };
  }

  async readBatteryLevel() {
    if (typeof this._transport.readBatteryLevel === 'function') {
      return this._transport.readBatteryLevel();
    }
    return null;
  }

  async listAllBehaviors() {
    const res = await this._sendBehaviorsRequest('list_all_behaviors');
    return Array.isArray(res.behaviors) ? res.behaviors : [];
  }

  async getBehaviorDetails(behaviorId) {
    const res = await this._sendBehaviorsRequest('get_behavior_details', { behaviorId });
    return res.behaviorDetails || { id: Number(behaviorId) >>> 0, displayName: `Behavior #${behaviorId}`, metadata: [] };
  }

  async loadAllBehaviorDetails({ maxCount = 64 } = {}) {
    const ids = (await this.listAllBehaviors()).slice(0, Math.max(1, maxCount));
    const list = [];
    const map = new Map();
    for (const id of ids) {
      try {
        const detail = await this.getBehaviorDetails(id);
        list.push(detail);
        map.set(detail.id, detail);
      } catch {
        // Keep loading remaining behaviors even if one descriptor fails
      }
    }
    return { ids, list, map };
  }

  async getKeymap() {
    const res = await this._sendKeymapRequest('get_keymap');
    return res.keymap || { layers: [], availableLayers: 0, maxLayerNameLength: 0 };
  }

  async getPhysicalLayouts() {
    const res = await this._sendKeymapRequest('get_physical_layouts');
    return res.physicalLayouts || { activeLayoutIndex: 0, layouts: [] };
  }

  async setLayerBinding({ layerId, keyPosition, behaviorId, param1 = 0, param2 = 0 }) {
    const res = await this._sendKeymapRequest('set_layer_binding', {
      layerId,
      keyPosition,
      binding: { behaviorId, param1, param2 },
    });
    if (!res.ok) {
      throw new Error(res.resultLabel || `写入键位失败 (${res.resultCode})`);
    }
    return { ok: true, resultCode: 0 };
  }

  async checkUnsavedChanges() {
    const res = await this._sendKeymapRequest('check_unsaved_changes');
    return Boolean(res.hasUnsavedChanges);
  }

  async saveChanges() {
    const res = await this._sendKeymapRequest('save_changes');
    if (!res.ok) {
      throw new Error(res.errorLabel || `保存更改失败 (${res.errorCode})`);
    }
    return { ok: true };
  }

  async discardChanges() {
    const res = await this._sendKeymapRequest('discard_changes');
    return Boolean(res.discarded);
  }

  async setLayerProps({ layerId, name }) {
    const res = await this._sendKeymapRequest('set_layer_props', { layerId, name });
    if (!res.ok) {
      throw new Error(res.resultLabel || `更新图层属性失败 (${res.resultCode})`);
    }
    return { ok: true, resultCode: 0 };
  }

  async loadStudioSnapshot() {
    const keymap = await this.getKeymap();
    let physicalLayouts = null;
    try {
      physicalLayouts = await this.getPhysicalLayouts();
    } catch {
      physicalLayouts = null;
    }
    let behaviors = [];
    let behaviorsMap = new Map();
    try {
      const loaded = await this.loadAllBehaviorDetails();
      behaviors = loaded.list;
      behaviorsMap = loaded.map;
    } catch {
      behaviors = [];
      behaviorsMap = new Map();
    }
    let hasUnsavedChanges = false;
    try {
      hasUnsavedChanges = await this.checkUnsavedChanges();
    } catch {
      hasUnsavedChanges = false;
    }

    return {
      keymap,
      physicalLayouts,
      behaviors,
      behaviorsMap,
      hasUnsavedChanges,
    };
  }

  async dispose() {
    this._rejectAllPending(new Error('ZMK Studio 连接已关闭'));
    this._unsubFrame?.();
    this._unsubError?.();
    this._notificationListeners.clear();
    await this._transport.close();
  }
}

export function getOrCreateZmkProtocol(port) {
  if (!port || typeof port !== 'object') {
    throw new TypeError('getOrCreateZmkProtocol requires a valid WebSerial port object');
  }
  let instance = protocolCache.get(port);
  if (!instance) {
    instance = new ZmkProtocol(port);
    protocolCache.set(port, instance);
  }
  return instance;
}

export async function disposeZmkProtocol(port) {
  if (!port || typeof port !== 'object') return;
  const instance = protocolCache.get(port);
  if (instance) {
    protocolCache.delete(port);
    await instance.dispose();
  }
}

export function getOrCreateZmkBleProtocol(bleDevice) {
  if (!bleDevice || typeof bleDevice !== 'object') {
    throw new TypeError('getOrCreateZmkBleProtocol requires a valid Web Bluetooth device object');
  }
  let instance = protocolCache.get(bleDevice);
  if (!instance) {
    instance = new ZmkProtocol(null, { transport: new ZmkBleTransport(bleDevice) });
    protocolCache.set(bleDevice, instance);
  }
  return instance;
}

export async function disposeZmkBleProtocol(bleDevice) {
  if (!bleDevice || typeof bleDevice !== 'object') return;
  const instance = protocolCache.get(bleDevice);
  if (instance) {
    protocolCache.delete(bleDevice);
    await instance.dispose();
  }
}
