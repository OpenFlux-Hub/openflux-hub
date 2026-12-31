import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ALL_QMK_QSIDS,
  QMK_SETTINGS_TABS,
  VIA_CMD,
  VIA_KB_VALUE,
  VIAL_CMD,
  ViaProtocol,
  createDemoQmkSettingsState,
  decodeQmkSettingValue,
  encodeQmkSettingValue,
  parseQmkSettingsQueryPacket,
  parseSwitchMatrixBitmap,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

function createMockQmkTransport() {
  const store = new Map(Object.entries(createDemoQmkSettingsState()).map(([k, v]) => [Number(k), v]));
  const supported = [...ALL_QMK_QSIDS];

  return {
    store,
    async sendAndReceive(payload) {
      const reply = new Uint8Array(32);
      const cmd = payload[0];

      if (cmd === VIA_CMD.VIAL_PREFIX && payload[1] === VIAL_CMD.QMK_SETTINGS_QUERY) {
        const startId = (payload[2] ?? 0) | ((payload[3] ?? 0) << 8);
        const list = supported.filter((id) => id >= startId);
        for (let i = 0; i < Math.min(16, list.length); i += 1) {
          reply[i * 2] = list[i] & 0xff;
          reply[i * 2 + 1] = (list[i] >> 8) & 0xff;
        }
        if (list.length < 16) {
          reply[list.length * 2] = 0xff;
          reply[list.length * 2 + 1] = 0xff;
        }
      } else if (cmd === VIA_CMD.VIAL_PREFIX && payload[1] === VIAL_CMD.QMK_SETTINGS_GET) {
        const qsid = (payload[2] ?? 0) | ((payload[3] ?? 0) << 8);
        const val = store.get(qsid) ?? 0;
        reply[0] = 0;
        reply[1] = val & 0xff;
        reply[2] = (val >> 8) & 0xff;
      } else if (cmd === VIA_CMD.VIAL_PREFIX && payload[1] === VIAL_CMD.QMK_SETTINGS_SET) {
        const qsid = (payload[2] ?? 0) | ((payload[3] ?? 0) << 8);
        const val = (payload[4] ?? 0) | ((payload[5] ?? 0) << 8);
        store.set(qsid, val);
        reply[0] = 0;
      } else if (cmd === VIA_CMD.VIAL_PREFIX && payload[1] === VIAL_CMD.QMK_SETTINGS_RESET) {
        const defaults = createDemoQmkSettingsState();
        for (const [k, v] of Object.entries(defaults)) store.set(Number(k), v);
        reply[0] = 0;
      } else if (cmd === VIA_CMD.GET_KEYBOARD_VALUE && payload[1] === VIA_KB_VALUE.SWITCH_MATRIX_STATE) {
        // rows=5, cols=15 -> rowBytes=2.
        // Mark (0,0) and (2,10) pressed using QMK big-endian per-row byte order:
        // r=0: c=0 -> byteOffsetInRow=1, idx=2+0+1=3, bit=1<<0 (0x01)
        // r=2: c=10 -> byteOffsetInRow=0, idx=2+4+0=6, bit=1<<2 (0x04)
        reply[0] = VIA_CMD.GET_KEYBOARD_VALUE;
        reply[1] = VIA_KB_VALUE.SWITCH_MATRIX_STATE;
        reply[3] = 0x01;
        reply[6] = 0x04;
      }
      return reply;
    },
    async close() {},
  };
}

test('QMK Settings codecs and ViaProtocol 0xFE 0x09..0x0C work end-to-end', async () => {
  assert.equal(QMK_SETTINGS_TABS.length, 6);
  assert.deepEqual(parseQmkSettingsQueryPacket(new Uint8Array([1, 0, 21, 0, 0xff, 0xff])), [1, 21]);
  assert.equal(decodeQmkSettingValue(new Uint8Array([0, 200, 0]), 2), 200);
  assert.deepEqual(encodeQmkSettingValue(2, 300), [0x2c, 0x01]);
  assert.deepEqual(encodeQmkSettingValue(1, 0x0f), [0x0f]);

  const transport = createMockQmkTransport();
  const proto = new ViaProtocol(null, { transport });

  const loaded = await proto.readAllQmkSettings();
  assert.deepEqual(loaded.supportedQsids, ALL_QMK_QSIDS);
  assert.equal(loaded.values[7], 200);
  assert.equal(loaded.values[21], 0x80);

  await proto.writeQmkSetting(7, 250, 2);
  assert.equal(await proto.readQmkSetting(7, 2), 250);

  await proto.resetQmkSettings();
  assert.equal(await proto.readQmkSetting(7, 2), 200);
});

test('parseSwitchMatrixBitmap decodes QMK big-endian row bitmasks accurately', async () => {
  const pkt = new Uint8Array(32);
  pkt[0] = VIA_CMD.GET_KEYBOARD_VALUE;
  pkt[1] = VIA_KB_VALUE.SWITCH_MATRIX_STATE;
  pkt[3] = 0x01; // (0,0)
  pkt[6] = 0x04; // (2,10)
  const set = parseSwitchMatrixBitmap(pkt, 5, 15);
  assert.deepEqual([...set].sort(), ['0,0', '2,10']);

  const proto = new ViaProtocol(null, { transport: createMockQmkTransport() });
  const liveSet = await proto.readSwitchMatrixState(5, 15);
  assert.deepEqual([...liveSet].sort(), ['0,0', '2,10']);
});

test('via-keyboard with QMK Settings and Matrix Tester passes all 6 verify-ext gates', async () => {
  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/via-keyboard'));
  assert.equal(
    report.pass,
    true,
    `via-keyboard failed verifyExtension: ${report.errors.join(' | ')}`
  );
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `Check ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
