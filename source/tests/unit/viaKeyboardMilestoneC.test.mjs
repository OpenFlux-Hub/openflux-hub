import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  VIA_CMD,
  VIA_CUSTOM_CHANNEL,
  VIA_RGB_MATRIX_VALUE,
  ViaProtocol,
  averageRgbFrameToQmkHsv,
  qmkHsvToRgb,
  rgbToQmkHsv,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import viaKeyboardModule from '../../src/modules/via-keyboard/index.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');

function createMockRgbDevice() {
  const listeners = new Set();
  const state = {
    brightness: 150,
    effect: 12,
    speed: 100,
    hue: 80,
    sat: 220,
    savedCount: 0,
  };
  const txLog = [];

  const dev = {
    vendorId: 0x2f5a,
    productId: 0x8104,
    productName: 'CustomQMK 75',
    opened: false,
    collections: [{ usagePage: 0xff60, usage: 0x0061 }],
    state,
    txLog,
    async open() {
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
    async sendReport(reportId, data) {
      assert.equal(reportId, 0);
      assert.equal(data.length, 32);
      txLog.push(new Uint8Array(data));

      const reply = new Uint8Array(32);
      reply.set(data.subarray(0, 6), 0);
      const cmd = data[0];
      if (cmd === VIA_CMD.CUSTOM_GET_VALUE && data[1] === VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX) {
        if (data[2] === VIA_RGB_MATRIX_VALUE.BRIGHTNESS) reply[3] = state.brightness;
        if (data[2] === VIA_RGB_MATRIX_VALUE.EFFECT) reply[3] = state.effect;
        if (data[2] === VIA_RGB_MATRIX_VALUE.EFFECT_SPEED) reply[3] = state.speed;
        if (data[2] === VIA_RGB_MATRIX_VALUE.COLOR) {
          reply[3] = state.hue;
          reply[4] = state.sat;
        }
      } else if (cmd === VIA_CMD.CUSTOM_SET_VALUE && data[1] === VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX) {
        if (data[2] === VIA_RGB_MATRIX_VALUE.BRIGHTNESS) state.brightness = data[3];
        if (data[2] === VIA_RGB_MATRIX_VALUE.EFFECT) state.effect = data[3];
        if (data[2] === VIA_RGB_MATRIX_VALUE.EFFECT_SPEED) state.speed = data[3];
        if (data[2] === VIA_RGB_MATRIX_VALUE.COLOR) {
          state.hue = data[3];
          state.sat = data[4];
        }
      } else if (cmd === VIA_CMD.CUSTOM_SAVE && data[1] === VIA_CUSTOM_CHANNEL.QMK_RGB_MATRIX) {
        state.savedCount += 1;
      }

      queueMicrotask(() => {
        const dv = new DataView(reply.buffer, reply.byteOffset, reply.byteLength);
        for (const fn of [...listeners]) {
          fn({ reportId: 0, data: dv });
        }
      });
    },
  };
  return dev;
}

test('QMK HSV conversion and frame averaging produce accurate 0..255 values', () => {
  const redHsv = rgbToQmkHsv(255, 0, 0);
  assert.deepEqual(redHsv, { hue: 0, sat: 255, val: 255 });
  assert.deepEqual(qmkHsvToRgb(0, 255, 255), { r: 255, g: 0, b: 0 });

  const whiteHsv = rgbToQmkHsv(200, 200, 200);
  assert.deepEqual(whiteHsv, { hue: 0, sat: 0, val: 200 });
  assert.deepEqual(qmkHsvToRgb(0, 0, 200), { r: 200, g: 200, b: 200 });

  const avg = averageRgbFrameToQmkHsv(new Uint8Array([0, 255, 0, 0, 255, 0]));
  assert.equal(avg.val, 255);
  assert.equal(avg.sat, 255);
  assert.ok(Math.abs(avg.hue - 85) <= 1);
  assert.deepEqual(averageRgbFrameToQmkHsv(new Uint8Array([])), { hue: 0, sat: 0, val: 0 });
});

test('ViaProtocol writes/saves RGB Matrix (0x07/0x09), throttles live stream to 20 FPS, and restores snapshot', async () => {
  const dev = createMockRgbDevice();
  const proto = new ViaProtocol(dev);

  const wRes = await proto.writeRgbMatrixState({
    effect: 5,
    brightness: 210,
    speed: 180,
    hue: 165,
    sat: 240,
    save: true,
  });
  assert.equal(wRes.saved, true);
  assert.equal(wRes.hardwareSwitchHint, true);
  assert.equal(dev.state.savedCount, 1);

  const check = await proto.readRgbMatrixState();
  assert.deepEqual(check, {
    brightness: 210,
    effect: 5,
    speed: 180,
    hue: 165,
    sat: 240,
  });

  // Live RGB frame streaming: first frame snapshots & switches effect to Solid (1)
  const r1 = await proto.writeLiveRgbFrame(new Uint8Array([255, 0, 0]), { nowMs: 1000, minIntervalMs: 50 });
  assert.equal(r1.sent, true);
  assert.equal(r1.throttled, false);
  assert.equal(dev.state.effect, 1);

  // Within 50ms -> throttled
  const r2 = await proto.writeLiveRgbFrame(new Uint8Array([0, 0, 255]), { nowMs: 1020, minIntervalMs: 50 });
  assert.equal(r2.sent, false);
  assert.equal(r2.throttled, true);

  // After 50ms -> sent
  const r3 = await proto.writeLiveRgbFrame(new Uint8Array([0, 0, 255]), { nowMs: 1060, minIntervalMs: 50 });
  assert.equal(r3.sent, true);
  assert.equal(r3.throttled, false);

  // Restore reverts back to snapshot (effect 5, brightness 210, speed 180, hue 165, sat 240)
  const rest = await proto.restoreHardwareLighting();
  assert.equal(rest.restored, true);
  assert.deepEqual(await proto.readRgbMatrixState(), {
    brightness: 210,
    effect: 5,
    speed: 180,
    hue: 165,
    sat: 240,
  });

  await proto.dispose();
});

test('via-keyboard exposes cap:rgb.live-frame@1 provider and passes all 6 verify-ext gates', async () => {
  assert.equal(viaKeyboardModule.manifest.supportMode, 'full-driver');
  assert.ok(viaKeyboardModule.manifest.provides.includes('cap:rgb.live-frame@1'));

  let written = 0;
  let restored = 0;
  const providers = viaKeyboardModule.createCapabilityProviders({
    onWriteLiveRgbFrame: () => { written += 1; },
    onRestoreHardwareLighting: () => { restored += 1; },
  });
  const liveCap = providers['cap:rgb.live-frame@1'];
  assert.ok(liveCap);
  assert.equal(liveCap.getMatrixMeta().maxFps, 20);
  await liveCap.writeLiveRgbFrame(new Uint8Array([255, 128, 0]));
  const r = await liveCap.restoreHardwareLighting();
  assert.equal(written, 1);
  assert.equal(restored, 1);
  assert.equal(r.restored, true);

  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/via-keyboard'));
  assert.equal(report.pass, true, `verifyExtension failed: ${report.errors.join('; ')}`);
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `gate ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
