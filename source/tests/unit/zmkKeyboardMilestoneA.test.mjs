import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ZMK_FRAME_EOF,
  ZMK_FRAME_ESC,
  ZMK_FRAME_SOF,
  createZmkFrameParser,
  encodeZmkFrame,
} from '../../src/modules/zmk-keyboard/protocol/ZmkFraming.js';
import {
  ZMK_LOCK_STATE,
  ZMK_META_ERROR,
  decodeStudioResponse,
  encodeStudioCoreRequest,
  encodeStudioResponseForTest,
} from '../../src/modules/zmk-keyboard/protocol/ZmkProtobuf.js';
import { ZmkProtocol } from '../../src/modules/zmk-keyboard/protocol/ZmkProtocol.js';
import zmkKeyboardModule from '../../src/modules/zmk-keyboard/index.js';
import {
  HARDWARE_CONTROL_MATRIX,
  verifyExtension,
} from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

function createMockSerialPort(onWrite) {
  let controllerRef = null;
  let closed = false;
  const readable = new ReadableStream({
    start(controller) {
      controllerRef = controller;
    },
  });
  const writable = new WritableStream({
    async write(chunk) {
      if (typeof onWrite === 'function') {
        await onWrite(chunk, {
          push(bytes) {
            if (!closed && controllerRef) controllerRef.enqueue(bytes);
          },
        });
      }
    },
  });

  return {
    readable,
    writable,
    opened: false,
    async open() {
      this.opened = true;
    },
    async close() {
      closed = true;
      this.opened = false;
      try {
        controllerRef?.close();
      } catch {
        // ignore double close
      }
    },
    pushIncoming(bytes) {
      if (!closed && controllerRef) {
        controllerRef.enqueue(bytes);
      }
    },
    getInfo() {
      return { usbVendorId: 0x1d50, usbProductId: 0x615e };
    },
  };
}

test('ZmkFraming escapes 0xAB/0xAC/0xAD and handles fragmentation, coalesced frames, noise, and oversize', () => {
  const payload = Uint8Array.from([0x01, ZMK_FRAME_SOF, 0x02, ZMK_FRAME_ESC, 0x03, ZMK_FRAME_EOF, 0x99]);
  const encoded = encodeZmkFrame(payload);
  assert.equal(encoded[0], ZMK_FRAME_SOF);
  assert.equal(encoded[encoded.length - 1], ZMK_FRAME_EOF);
  assert.equal(encoded.length, 2 + payload.length + 3);

  const frames = [];
  const errors = [];
  const parser = createZmkFrameParser((f) => frames.push(f), {
    maxBytes: 16,
    onError: (e) => errors.push(e),
  });

  // Noise before first frame + single-byte fragmented delivery
  parser.feed(Uint8Array.from([0x00, 0xff, 0x55]));
  for (let i = 0; i < encoded.length; i += 1) {
    parser.feed(encoded.subarray(i, i + 1));
  }
  assert.equal(frames.length, 1);
  assert.deepEqual(Array.from(frames[0]), Array.from(payload));

  // Coalesced dual frames in a single chunk
  const p2 = Uint8Array.from([0x10, 0x20]);
  const p3 = Uint8Array.from([0x30, ZMK_FRAME_EOF]);
  const f2 = encodeZmkFrame(p2);
  const f3 = encodeZmkFrame(p3);
  const combined = new Uint8Array(f2.length + f3.length);
  combined.set(f2, 0);
  combined.set(f3, f2.length);
  parser.feed(combined);
  assert.equal(frames.length, 3);
  assert.deepEqual(Array.from(frames[1]), Array.from(p2));
  assert.deepEqual(Array.from(frames[2]), Array.from(p3));

  // Oversize frame triggers onError and recovers cleanly for next frame
  const huge = new Uint8Array(24);
  huge[0] = ZMK_FRAME_SOF;
  huge.fill(0x41, 1, 23);
  huge[23] = ZMK_FRAME_EOF;
  parser.feed(huge);
  assert.equal(errors.length, 1);

  parser.feed(f2);
  assert.equal(frames.length, 4);
  assert.deepEqual(Array.from(frames[3]), Array.from(p2));
});

test('ZmkProtobuf encodes core requests, redacts serial_number bytes, and decodes errors/notifications', () => {
  const reqInfo = encodeStudioCoreRequest({ requestId: 7, command: 'get_device_info' });
  assert.ok(reqInfo.length >= 4);
  assert.equal(reqInfo[0], 0x08); // field 1 varint (request_id)
  assert.equal(reqInfo[1], 7);
  assert.equal(reqInfo[2], 0x1a); // field 3 len-delimited (core)

  const infoBytes = encodeStudioResponseForTest({
    requestId: 7,
    deviceInfo: {
      name: 'Corne Wireless',
      serialNumber: 'SECRET-ZMK-SERIAL-998877',
    },
  });
  const decodedInfo = decodeStudioResponse(infoBytes);
  assert.equal(decodedInfo.kind, 'request_response');
  assert.equal(decodedInfo.requestId, 7);
  assert.equal(decodedInfo.subsystem, 'core');
  assert.equal(decodedInfo.deviceInfo.name, 'Corne Wireless');
  assert.equal(decodedInfo.deviceInfo.serialPresent, true);
  assert.equal(JSON.stringify(decodedInfo).includes('SECRET-ZMK-SERIAL-998877'), false);

  const lockBytes = encodeStudioResponseForTest({
    requestId: 8,
    lockState: ZMK_LOCK_STATE.UNLOCKED,
  });
  const decodedLock = decodeStudioResponse(lockBytes);
  assert.equal(decodedLock.lockState, 'unlocked');
  assert.equal(decodedLock.unlocked, true);

  const errBytes = encodeStudioResponseForTest({
    requestId: 9,
    metaError: ZMK_META_ERROR.MSG_NOT_ALLOWED_WHILE_LOCKED,
  });
  const decodedErr = decodeStudioResponse(errBytes);
  assert.equal(decodedErr.subsystem, 'meta');
  assert.equal(decodedErr.metaError.code, ZMK_META_ERROR.MSG_NOT_ALLOWED_WHILE_LOCKED);

  const notifBytes = encodeStudioResponseForTest({
    kind: 'notification',
    lockState: 'unlocked',
  });
  const decodedNotif = decodeStudioResponse(notifBytes);
  assert.equal(decodedNotif.kind, 'notification');
  assert.equal(decodedNotif.subsystem, 'core');
  assert.equal(decodedNotif.event, 'lock_state_changed');
  assert.equal(decodedNotif.unlocked, true);
});

test('ZmkProtocol performs full WebSerial handshake, receives live unlock notifications, and times out cleanly', async () => {
  const port = createMockSerialPort((framedBytes, sink) => {
    const parser = createZmkFrameParser((payload) => {
      // Inspect request_id (byte 1) and core command field (byte 4: 0x08=field1 get_device_info, 0x10=field2 get_lock_state)
      const reqId = payload[1];
      const coreTag = payload[4];
      if (coreTag === 0x08) {
        const resp = encodeStudioResponseForTest({
          requestId: reqId,
          deviceInfo: { name: 'Sofle BLE', serialNumber: 'PRIVATE-ZMK-SN-001' },
        });
        sink.push(encodeZmkFrame(resp));
      } else if (coreTag === 0x10) {
        const resp = encodeStudioResponseForTest({
          requestId: reqId,
          lockState: ZMK_LOCK_STATE.LOCKED,
        });
        sink.push(encodeZmkFrame(resp));
      }
    });
    parser.feed(framedBytes);
  });

  const proto = new ZmkProtocol(port, { timeoutMs: 250 });
  const notifications = [];
  proto.onNotification((evt) => notifications.push(evt));

  const hs = await proto.probeHandshake();
  assert.equal(hs.verified, true);
  assert.equal(hs.deviceName, 'Sofle BLE');
  assert.equal(hs.serialPresent, true);
  assert.equal(hs.lockState, 'locked');
  assert.equal(hs.unlocked, false);
  assert.equal(JSON.stringify(hs).includes('PRIVATE-ZMK-SN-001'), false);

  // Push asynchronous lock_state_changed notification from firmware
  const unlockNotif = encodeZmkFrame(
    encodeStudioResponseForTest({ kind: 'notification', lockState: 'unlocked' })
  );
  port.pushIncoming(unlockNotif.subarray(0, 2));
  port.pushIncoming(unlockNotif.subarray(2));
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].event, 'lock_state_changed');
  assert.equal(notifications[0].lockState, 'unlocked');
  assert.equal(notifications[0].unlocked, true);

  await proto.dispose();

  // Verify timeout behavior on silent port
  const silentPort = createMockSerialPort(() => {});
  const silentProto = new ZmkProtocol(silentPort, { timeoutMs: 80 });
  await assert.rejects(() => silentProto.getDeviceInfo(), /超时/);
  await silentProto.dispose();
});

test('zmk-keyboard match() has zero WebHID collisions, respects truth invariants, and passes all 6 verify-ext gates', async () => {
  for (const hw of HARDWARE_CONTROL_MATRIX) {
    assert.equal(
      zmkKeyboardModule.match(hw.rawDevice).matched,
      false,
      `zmk-keyboard must NOT match WebHID device ${hw.id}`
    );
  }

  assert.equal(
    zmkKeyboardModule.match({ transport: 'webserial', usbVendorId: 0x1d50, usbProductId: 0x615e }).matched,
    true
  );
  assert.equal(
    zmkKeyboardModule.match({ transport: 'webserial', usbVendorId: 0x1ca6, usbProductId: 0x3009 }).matched,
    false
  );

  assert.equal(zmkKeyboardModule.mockDevices.length, 1);
  const mock = zmkKeyboardModule.mockDevices[0];
  assert.equal(mock.hasBattery, false);
  assert.equal(mock.batteryPercent, null);
  assert.equal(mock.serialNumber, null);

  // Check Electron main.js WebSerial bridge wiring
  const mainSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/main.js'), 'utf8');
  assert.match(mainSrc, /'serial'/);
  assert.match(mainSrc, /select-serial-port/);
  assert.match(mainSrc, /serial:set-select-intent/);

  // Full 6-gate SDK v1 verification
  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/zmk-keyboard'));
  assert.equal(
    report.pass,
    true,
    `zmk-keyboard failed verifyExtension: ${report.errors.join(' | ')}`
  );
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `Check ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
