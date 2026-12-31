import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BLE_BATTERY_LEVEL_CHRC_UUID,
  BLE_BATTERY_SERVICE_UUID,
  ZMK_BLE_RPC_CHRC_UUID,
  ZMK_BLE_SERVICE_UUID,
  ZmkBleTransport,
  isLiveWebBluetoothDevice,
  requestZmkBleDevice,
} from '../../src/modules/zmk-keyboard/protocol/ZmkBleTransport.js';
import {
  createZmkFrameParser,
  encodeZmkFrame,
} from '../../src/modules/zmk-keyboard/protocol/ZmkFraming.js';
import {
  ZMK_LOCK_STATE,
  ZMK_SET_BINDING_RESULT,
  decodeStudioRequest,
  encodeStudioResponseForTest,
} from '../../src/modules/zmk-keyboard/protocol/ZmkProtobuf.js';
import { ZmkProtocol } from '../../src/modules/zmk-keyboard/protocol/ZmkProtocol.js';
import { createMockZmkWorkspaceData } from '../../src/modules/zmk-keyboard/protocol/ZmkKeycodes.js';
import zmkKeyboardModule from '../../src/modules/zmk-keyboard/index.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

function createMockBleDevice({ batteryPercent = 87, exposeBattery = true, onRpcPayload } = {}) {
  const events = {
    stopNotifyCount: 0,
    startNotifyCount: 0,
    writeChunks: [],
    disconnectCount: 0,
  };
  const charListeners = new Map();
  const devListeners = new Map();
  const parser = createZmkFrameParser((payload) => {
    if (typeof onRpcPayload === 'function') {
      onRpcPayload(payload, (respPayload) => {
        const framed = encodeZmkFrame(respPayload);
        // Simulate BLE notification chunking (15B slices)
        for (let i = 0; i < framed.length; i += 15) {
          const slice = framed.subarray(i, Math.min(i + 15, framed.length));
          const dv = new DataView(slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength));
          const fns = charListeners.get('characteristicvaluechanged') || [];
          for (const fn of fns) fn({ target: { value: dv } });
        }
      });
    }
  });

  const rpcChar = {
    uuid: ZMK_BLE_RPC_CHRC_UUID,
    async stopNotifications() {
      events.stopNotifyCount += 1;
    },
    async startNotifications() {
      events.startNotifyCount += 1;
    },
    addEventListener(name, fn) {
      const list = charListeners.get(name) || [];
      list.push(fn);
      charListeners.set(name, list);
    },
    removeEventListener(name, fn) {
      const list = charListeners.get(name) || [];
      charListeners.set(name, list.filter((f) => f !== fn));
    },
    async writeValueWithoutResponse(chunk) {
      events.writeChunks.push(new Uint8Array(chunk));
      parser.feed(chunk);
    },
  };

  const batteryChar = {
    uuid: BLE_BATTERY_LEVEL_CHRC_UUID,
    async readValue() {
      const dv = new DataView(new ArrayBuffer(1));
      dv.setUint8(0, batteryPercent);
      return dv;
    },
  };

  const gatt = {
    connected: false,
    async connect() {
      this.connected = true;
      return this;
    },
    disconnect() {
      this.connected = false;
      events.disconnectCount += 1;
      const fns = devListeners.get('gattserverdisconnected') || [];
      for (const fn of fns) fn();
    },
    async getPrimaryService(uuid) {
      if (uuid === ZMK_BLE_SERVICE_UUID) {
        return {
          async getCharacteristic(cUuid) {
            if (cUuid === ZMK_BLE_RPC_CHRC_UUID) return rpcChar;
            throw new Error(`Unknown RPC char: ${cUuid}`);
          },
        };
      }
      if (uuid === BLE_BATTERY_SERVICE_UUID && exposeBattery) {
        return {
          async getCharacteristic(cUuid) {
            if (cUuid === BLE_BATTERY_LEVEL_CHRC_UUID) return batteryChar;
            throw new Error(`Unknown battery char: ${cUuid}`);
          },
        };
      }
      throw new Error(`Service not found: ${uuid}`);
    },
  };

  return {
    name: 'Corne BLE Studio',
    gatt,
    events,
    addEventListener(name, fn) {
      const list = devListeners.get(name) || [];
      list.push(fn);
      devListeners.set(name, list);
    },
    removeEventListener(name, fn) {
      const list = devListeners.get(name) || [];
      devListeners.set(name, list.filter((f) => f !== fn));
    },
  };
}

test('requestZmkBleDevice filters by official ZMK Studio UUID and optional Battery Service', async () => {
  let capturedOpts = null;
  const mockApi = {
    async requestDevice(opts) {
      capturedOpts = opts;
      return { name: 'Corne BLE', gatt: { connect: async () => ({}) } };
    },
  };
  const dev = await requestZmkBleDevice(mockApi);
  assert.equal(isLiveWebBluetoothDevice(dev), true);
  assert.deepEqual(capturedOpts.filters, [{ services: [ZMK_BLE_SERVICE_UUID] }]);
  assert.deepEqual(capturedOpts.optionalServices, [ZMK_BLE_SERVICE_UUID, BLE_BATTERY_SERVICE_UUID]);
});

test('ZmkBleTransport chunks writes to 20B, stops before starting notifications, and reads honest battery', async () => {
  const state = createMockZmkWorkspaceData();
  const bleDevice = createMockBleDevice({
    batteryPercent: 83,
    exposeBattery: true,
    onRpcPayload(payload, sendBack) {
      const req = decodeStudioRequest(payload);
      if (req.subsystem === 'core' && req.command === 'get_device_info') {
        sendBack(
          encodeStudioResponseForTest({
            requestId: req.requestId,
            deviceInfo: { name: 'Corne BLE', serialNumber: 'BLE-SECRET-SN' },
          })
        );
      } else if (req.subsystem === 'core' && req.command === 'get_lock_state') {
        sendBack(
          encodeStudioResponseForTest({
            requestId: req.requestId,
            lockState: ZMK_LOCK_STATE.UNLOCKED,
          })
        );
      } else if (req.subsystem === 'keymap' && req.command === 'get_keymap') {
        sendBack(encodeStudioResponseForTest({ requestId: req.requestId, keymap: state.keymap }));
      } else if (req.subsystem === 'keymap' && req.command === 'set_layer_binding') {
        sendBack(
          encodeStudioResponseForTest({
            requestId: req.requestId,
            setLayerBinding: ZMK_SET_BINDING_RESULT.OK,
          })
        );
      } else if (req.subsystem === 'keymap' && req.command === 'save_changes') {
        sendBack(encodeStudioResponseForTest({ requestId: req.requestId, saveChanges: true }));
      }
    },
  });

  const transport = new ZmkBleTransport(bleDevice, { chunkSize: 20 });
  const proto = new ZmkProtocol(null, { transport, timeoutMs: 500 });

  const hs = await proto.probeHandshake();
  assert.equal(hs.verified, true);
  assert.equal(hs.transport, 'ble-gatt');
  assert.equal(hs.deviceName, 'Corne BLE');
  assert.equal(hs.unlocked, true);
  assert.equal(bleDevice.events.stopNotifyCount, 1);
  assert.equal(bleDevice.events.startNotifyCount, 1);

  const battery = await proto.readBatteryLevel();
  assert.equal(battery, 83);

  const km = await proto.getKeymap();
  assert.equal(km.layers.length, 3);
  await proto.setLayerBinding({ layerId: 0, keyPosition: 0, behaviorId: 1, param1: 0x00070004 });
  assert.equal((await proto.saveChanges()).ok, true);

  for (const chunk of bleDevice.events.writeChunks) {
    assert.ok(chunk.length <= 20, `BLE write chunk exceeded 20B: ${chunk.length}`);
  }

  await proto.dispose();
  assert.equal(bleDevice.events.disconnectCount, 1);

  // Device without Battery Service must strictly return null (never fake battery)
  const noBatDevice = createMockBleDevice({ exposeBattery: false });
  const noBatTransport = new ZmkBleTransport(noBatDevice);
  await noBatTransport.open();
  assert.equal(await noBatTransport.readBatteryLevel(), null);
  await noBatTransport.close();
});

test('Electron main.js wires Bluetooth permission bridge and zmk-keyboard v0.3.0 passes all 6 verify-ext gates', async () => {
  const mainSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/main.js'), 'utf8');
  assert.match(mainSrc, /'bluetooth'/);
  assert.match(mainSrc, /select-bluetooth-device/);
  assert.match(mainSrc, /ble:set-select-intent/);

  assert.equal(zmkKeyboardModule.manifest.version, '0.3.0');
  assert.ok(zmkKeyboardModule.manifest.permissions.includes('webbluetooth'));
  assert.equal(zmkKeyboardModule.mockDevices[0].hasBattery, false);
  assert.equal(zmkKeyboardModule.mockDevices[0].batteryPercent, null);

  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/zmk-keyboard'));
  assert.equal(
    report.pass,
    true,
    `zmk-keyboard v0.3.0 failed verifyExtension: ${report.errors.join(' | ')}`
  );
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `Check ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
