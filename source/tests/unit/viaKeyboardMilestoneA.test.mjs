import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ViaTransport } from '../../src/modules/via-keyboard/protocol/ViaTransport.js';
import {
  VIA_CMD,
  VIAL_CMD,
  VIA_CUSTOM_CHANNEL,
  VIA_RGB_MATRIX_VALUE,
  ViaProtocol,
  decodeQmkKeycode,
  parseViaDefinitionSummary,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import viaKeyboardModule from '../../src/modules/via-keyboard/index.js';
import { verifyExtension, HARDWARE_CONTROL_MATRIX } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');

function createMockViaHidDevice({ failOpen = false, delayMs = 0, vial = true } = {}) {
  const listeners = new Set();
  const txLog = [];
  const dev = {
    vendorId: 0x2f5a,
    productId: 0x8104,
    productName: 'CustomQMK 75',
    opened: false,
    collections: [{ usagePage: 0xff60, usage: 0x0061 }],
    txLog,
    async open() {
      if (failOpen) throw new Error('Device in use');
      this.opened = true;
    },
    async close() {
      this.opened = false;
    },
    addEventListener(type, fn) {
      if (type === 'inputreport') listeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === 'inputreport') listeners.delete(fn);
    },
    listenerCount() {
      return listeners.size;
    },
    async sendReport(reportId, data) {
      assert.equal(reportId, 0);
      assert.equal(data.length, 32);
      txLog.push(new Uint8Array(data));

      const reply = new Uint8Array(32);
      const cmd = data[0];
      if (cmd === VIA_CMD.GET_PROTOCOL_VERSION) {
        reply[0] = cmd;
        reply[1] = 0x00;
        reply[2] = 0x0c; // VIA v12
      } else if (cmd === VIA_CMD.DYNAMIC_KEYMAP_GET_LAYER_COUNT) {
        reply[0] = cmd;
        reply[1] = 4;
      } else if (cmd === VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_COUNT) {
        reply[0] = cmd;
        reply[1] = 16;
      } else if (cmd === VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_BUFFER_SIZE) {
        reply[0] = cmd;
        reply[1] = 0x02;
        reply[2] = 0x00; // 512 bytes
      } else if (cmd === VIA_CMD.DYNAMIC_KEYMAP_GET_KEYCODE) {
        reply[0] = cmd;
        reply[1] = data[1];
        reply[2] = data[2];
        reply[3] = data[3];
        reply[4] = 0x00;
        reply[5] = 0x29; // Esc
      } else if (cmd === VIA_CMD.DYNAMIC_KEYMAP_GET_BUFFER) {
        reply[0] = cmd;
        reply[1] = data[1];
        reply[2] = data[2];
        reply[3] = data[3];
        // Fill alternating Esc (0x0029) / A (0x0004)
        for (let i = 0; i < data[3]; i += 2) {
          reply[4 + i] = 0x00;
          reply[4 + i + 1] = (i / 2) % 2 === 0 ? 0x29 : 0x04;
        }
      } else if (cmd === VIA_CMD.CUSTOM_GET_VALUE && data[1] === VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX) {
        reply[0] = cmd;
        reply[1] = data[1];
        reply[2] = data[2];
        if (data[2] === VIA_RGB_MATRIX_VALUE.BRIGHTNESS) reply[3] = 180;
        if (data[2] === VIA_RGB_MATRIX_VALUE.EFFECT) reply[3] = 12;
        if (data[2] === VIA_RGB_MATRIX_VALUE.EFFECT_SPEED) reply[3] = 128;
        if (data[2] === VIA_RGB_MATRIX_VALUE.COLOR) {
          reply[3] = 140;
          reply[4] = 255;
        }
      } else if (cmd === VIA_CMD.VIAL_PREFIX && data[1] === VIAL_CMD.GET_KEYBOARD_ID) {
        if (vial) {
          // Vial protocol v6 (u32 LE) + UID 4A1B2C3D5E6F7788
          reply[0] = 6;
          reply[1] = 0;
          reply[2] = 0;
          reply[3] = 0;
          reply.set([0x4a, 0x1b, 0x2c, 0x3d, 0x5e, 0x6f, 0x77, 0x88], 4);
        } else {
          reply.fill(0xff);
        }
      } else if (cmd === VIA_CMD.VIAL_PREFIX && data[1] === VIAL_CMD.GET_UNLOCK_STATUS) {
        reply[0] = 1; // unlocked
        reply[1] = 0;
      }

      const emit = () => {
        const dv = new DataView(reply.buffer, reply.byteOffset, reply.byteLength);
        for (const fn of [...listeners]) {
          fn({ reportId: 0, data: dv });
        }
      };
      if (delayMs > 0) setTimeout(emit, delayMs);
      else queueMicrotask(emit);
    },
  };
  return dev;
}

test('ViaTransport enforces 32B padding, serial queue, timeout cleanup, and exclusive-lock hint', async () => {
  const lockedDev = createMockViaHidDevice({ failOpen: true });
  const lockedTransport = new ViaTransport(lockedDev);
  await assert.rejects(() => lockedTransport.open(), /VIA\/Vial/);

  const dev = createMockViaHidDevice({ delayMs: 5 });
  const transport = new ViaTransport(dev);
  const [r1, r2] = await Promise.all([
    transport.sendAndReceive([VIA_CMD.GET_PROTOCOL_VERSION]),
    transport.sendAndReceive([VIA_CMD.DYNAMIC_KEYMAP_GET_LAYER_COUNT]),
  ]);
  assert.equal(r1[0], VIA_CMD.GET_PROTOCOL_VERSION);
  assert.equal(r2[0], VIA_CMD.DYNAMIC_KEYMAP_GET_LAYER_COUNT);
  assert.equal(dev.listenerCount(), 0);

  // Silent device must timeout and remove listener cleanly
  const silentDev = {
    opened: true,
    async open() {},
    addEventListener(type, fn) {
      if (type === 'inputreport') this._fn = fn;
    },
    removeEventListener() {
      this._fn = null;
    },
    async sendReport() {},
  };
  const silentTransport = new ViaTransport(silentDev);
  await assert.rejects(
    () => silentTransport.sendAndReceive([0x01], { timeoutMs: 60 }),
    /超时/
  );
  assert.equal(silentDev._fn, null);
});

test('ViaProtocol completes full read-only handshake, matrix read, and RGB Matrix query', async () => {
  const dev = createMockViaHidDevice({ vial: true });
  const proto = new ViaProtocol(dev);

  const info = await proto.probeHandshake();
  assert.equal(info.verified, true);
  assert.equal(info.protocolFamily, 'vial');
  assert.equal(info.protocolVersion, 12);
  assert.equal(info.layerCount, 4);
  assert.equal(info.macroCount, 16);
  assert.equal(info.macroBufferSize, 512);
  assert.equal(info.isVial, true);
  assert.equal(info.vialProtocol, 6);
  assert.equal(info.keyboardUidHex, '4A1B2C3D5E6F7788');
  assert.equal(info.unlockStatus.unlocked, true);

  const single = await proto.readKeycode(0, 0, 0);
  assert.equal(single.keycode, 0x0029);

  const matrix = await proto.readLayerMatrix(0, 2, 4);
  assert.equal(matrix.length, 2);
  assert.equal(matrix[0][0].label, 'Esc');
  assert.equal(matrix[0][1].label, 'A');

  const rgb = await proto.readRgbMatrixState();
  assert.deepEqual(rgb, { brightness: 180, effect: 12, speed: 128, hue: 140, sat: 255 });
  await proto.dispose();
});

test('decodeQmkKeycode and parseViaDefinitionSummary handle standard QMK codes and definitions', () => {
  assert.equal(decodeQmkKeycode(0x0000), 'NO');
  assert.equal(decodeQmkKeycode(0x0001), 'TRNS');
  assert.equal(decodeQmkKeycode(0x0004), 'A');
  assert.equal(decodeQmkKeycode(0x0029), 'Esc');
  assert.equal(decodeQmkKeycode(0x003a), 'F1');
  assert.equal(decodeQmkKeycode(0x5221), 'MO(1)');
  assert.equal(decodeQmkKeycode(0x412c), 'LT(1,Spc)');

  const summary = parseViaDefinitionSummary({
    name: 'Demo75',
    vendorId: '0x2F5A',
    productId: '0x8104',
    matrix: { rows: 5, cols: 15 },
    lighting: 'qmk_rgb_matrix',
  });
  assert.equal(summary.name, 'Demo75');
  assert.equal(summary.rows, 5);
  assert.equal(summary.cols, 15);
  assert.throws(() => parseViaDefinitionSummary({ name: 'Broken' }));
});

test('via-keyboard matches 0xFF60:0x0061, rejects all 8 control devices, and passes all 6 verify-ext gates', async () => {
  const viaSample = {
    vendorId: 0x2f5a,
    productId: 0x8104,
    collections: [{ usagePage: 0xff60, usage: 0x0061 }],
  };
  assert.equal(viaKeyboardModule.match(viaSample).matched, true);

  for (const row of HARDWARE_CONTROL_MATRIX) {
    assert.equal(
      viaKeyboardModule.match(row.descriptor).matched,
      false,
      `via-keyboard must not match ${row.label}`
    );
  }

  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/via-keyboard'));
  assert.equal(report.pass, true, `verifyExtension failed: ${report.errors.join('; ')}`);
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `gate ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
