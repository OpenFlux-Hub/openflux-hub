import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  VIA_CMD,
  VIAL_CMD,
  VIAL_DYNAMIC_OP,
  ViaProtocol,
  createDemoViaAdvancedData,
  decodeQmkKeycode,
  decodeViaMacroBuffer,
  encodeQmkKeycode,
  encodeViaMacroBuffer,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import viaKeyboardModule from '../../src/modules/via-keyboard/index.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

function createMockViaRawHidTransport({ macroCount = 4, macroBufferSize = 64 } = {}) {
  const macroBuf = new Uint8Array(macroBufferSize);
  const tapDances = [
    { onTap: 0x0029, onHold: 0x00e0, onDoubleTap: 0x0039, onTapHold: 0x0000, tappingTerm: 200 },
    { onTap: 0x002b, onHold: 0x5221, onDoubleTap: 0x0000, onTapHold: 0x0000, tappingTerm: 180 },
  ];
  const combos = [
    { keys: [0x000d, 0x000e, 0, 0], output: 0x0029 },
    { keys: [0x0007, 0x0009, 0, 0], output: 0x0028 },
  ];

  const writeU16 = (arr, offset, val) => {
    arr[offset] = val & 0xff;
    arr[offset + 1] = (val >> 8) & 0xff;
  };
  const readU16 = (arr, offset) => ((arr[offset] ?? 0) | ((arr[offset + 1] ?? 0) << 8)) & 0xffff;

  const sent = [];

  return {
    sent,
    macroBuf,
    tapDances,
    combos,
    async sendAndReceive(payload) {
      const req = new Uint8Array(32);
      req.set(payload.slice(0, 32), 0);
      sent.push(req);

      const resp = new Uint8Array(32);
      const cmd = req[0];

      if (cmd === VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_COUNT) {
        resp[0] = cmd;
        resp[1] = macroCount;
        return resp;
      }
      if (cmd === VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_BUFFER_SIZE) {
        resp[0] = cmd;
        resp[1] = (macroBufferSize >> 8) & 0xff;
        resp[2] = macroBufferSize & 0xff;
        return resp;
      }
      if (cmd === VIA_CMD.DYNAMIC_KEYMAP_MACRO_GET_BUFFER) {
        const offset = (req[1] << 8) | req[2];
        const size = req[3];
        resp[0] = cmd;
        resp[1] = req[1];
        resp[2] = req[2];
        resp[3] = size;
        resp.set(macroBuf.subarray(offset, offset + size), 4);
        return resp;
      }
      if (cmd === VIA_CMD.DYNAMIC_KEYMAP_MACRO_SET_BUFFER) {
        const offset = (req[1] << 8) | req[2];
        const size = req[3];
        macroBuf.set(req.subarray(4, 4 + size), offset);
        resp.set(req, 0);
        return resp;
      }
      if (cmd === VIA_CMD.VIAL_PREFIX && req[1] === VIAL_CMD.DYNAMIC_ENTRY_OP) {
        const op = req[2];
        if (op === VIAL_DYNAMIC_OP.GET_NUMBER_OF_ENTRIES) {
          resp[0] = tapDances.length;
          resp[1] = combos.length;
          resp[2] = 0;
          resp[3] = 0;
          resp[31] = 0x01; // caps word bit
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.TAP_DANCE_GET) {
          const td = tapDances[req[3]];
          if (!td) {
            resp[0] = 1;
            return resp;
          }
          resp[0] = 0;
          writeU16(resp, 1, td.onTap);
          writeU16(resp, 3, td.onHold);
          writeU16(resp, 5, td.onDoubleTap);
          writeU16(resp, 7, td.onTapHold);
          writeU16(resp, 9, td.tappingTerm);
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.TAP_DANCE_SET) {
          const idx = req[3];
          if (!tapDances[idx]) {
            resp[0] = 1;
            return resp;
          }
          tapDances[idx] = {
            onTap: readU16(req, 4),
            onHold: readU16(req, 6),
            onDoubleTap: readU16(req, 8),
            onTapHold: readU16(req, 10),
            tappingTerm: readU16(req, 12),
          };
          resp[0] = 0;
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.COMBO_GET) {
          const cb = combos[req[3]];
          if (!cb) {
            resp[0] = 1;
            return resp;
          }
          resp[0] = 0;
          for (let i = 0; i < 4; i += 1) writeU16(resp, 1 + i * 2, cb.keys[i] || 0);
          writeU16(resp, 9, cb.output);
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.COMBO_SET) {
          const idx = req[3];
          if (!combos[idx]) {
            resp[0] = 1;
            return resp;
          }
          combos[idx] = {
            keys: [readU16(req, 4), readU16(req, 6), readU16(req, 8), readU16(req, 10)],
            output: readU16(req, 12),
          };
          resp[0] = 0;
          return resp;
        }
      }

      throw new Error(`Unexpected command: 0x${cmd.toString(16)}`);
    },
    async close() {},
  };
}

test('QMK keycode codec supports M0..M31 macro and TD(0)..TD(31) Tap Dance keycodes', () => {
  assert.equal(encodeQmkKeycode('M0'), 0x7700);
  assert.equal(encodeQmkKeycode('M15'), 0x770f);
  assert.equal(encodeQmkKeycode('M31'), 0x771f);
  assert.equal(decodeQmkKeycode(0x7700), 'M0');
  assert.equal(decodeQmkKeycode(0x771f), 'M31');

  assert.equal(encodeQmkKeycode('TD(0)'), 0x5700);
  assert.equal(encodeQmkKeycode('TD(7)'), 0x5707);
  assert.equal(encodeQmkKeycode('TD(31)'), 0x571f);
  assert.equal(decodeQmkKeycode(0x5700), 'TD(0)');
  assert.equal(decodeQmkKeycode(0x571f), 'TD(31)');
});

test('ViaAdvancedCodec round-trips text, 8-bit/16-bit actions, NUL-free delays, and catches overflow', () => {
  const inputMacros = [
    [
      { type: 'text', value: 'Hello!' },
      { type: 'tap', keycode: 0x0028 },
      { type: 'delay', ms: 50 },
    ],
    [
      { type: 'down', keycode: 0x00e0 },
      { type: 'tap', keycode: 0x5221 }, // 16-bit MO(1)
      { type: 'up', keycode: 0x00e0 },
      { type: 'delay', ms: 1200 }, // > 255ms
    ],
    [],
    [],
  ];

  const encoded = encodeViaMacroBuffer(inputMacros, 4, 64);
  assert.equal(encoded.overflow, false);
  assert.ok(encoded.usedBytes > 0 && encoded.usedBytes <= 64);

  // Ensure delay bytes never emit 0x00 (would truncate macro string)
  for (let i = 0; i < encoded.buffer.length - 1; i += 1) {
    if (encoded.buffer[i] === 0x01 && encoded.buffer[i + 1] === 0x04) {
      assert.notEqual(encoded.buffer[i + 2], 0x00);
      assert.notEqual(encoded.buffer[i + 3], 0x00);
    }
  }

  const decoded = decodeViaMacroBuffer(encoded.buffer, 4);
  assert.deepEqual(decoded, inputMacros);

  const overflow = encodeViaMacroBuffer(
    [[{ type: 'text', value: 'A'.repeat(40) }]],
    4,
    16
  );
  assert.equal(overflow.overflow, true);
  assert.equal(overflow.buffer, null);

  const demo = createDemoViaAdvancedData(16, 512);
  assert.equal(demo.macros.length, 16);
  assert.equal(demo.tapDances.length, 8);
  assert.equal(demo.combos.length, 8);
});

test('ViaProtocol executes chunked 0x0E/0x0F macro I/O and 0xFE 0x0D Tap Dance / Combo RPCs', async () => {
  const transport = createMockViaRawHidTransport({ macroCount: 4, macroBufferSize: 64 });
  const proto = new ViaProtocol(null, { transport });

  const macros = [
    [{ type: 'text', value: 'OpenFlux' }, { type: 'tap', keycode: 0x0028 }],
    [{ type: 'delay', ms: 320 }, { type: 'tap', keycode: 0x0029 }],
    [{ type: 'down', keycode: 0x00e0 }, { type: 'tap', keycode: 0x0006 }, { type: 'up', keycode: 0x00e0 }],
    [],
  ];

  const writeRes = await proto.writeMacroBuffer(macros, { macroCount: 4, macroBufferSize: 64 });
  assert.equal(writeRes.ok, true);
  const setChunks = transport.sent.filter((p) => p[0] === VIA_CMD.DYNAMIC_KEYMAP_MACRO_SET_BUFFER);
  assert.equal(setChunks.length, 3); // 64B => 28 + 28 + 8

  const readRes = await proto.readMacroBuffer({ macroCount: 0, macroBufferSize: 0 });
  assert.equal(readRes.macroCount, 4);
  assert.equal(readRes.bufferSize, 64);
  assert.deepEqual(readRes.macros, macros);

  // Vial dynamic entries
  const loaded = await proto.loadVialDynamicEntries();
  assert.equal(loaded.counts.tapDanceCount, 2);
  assert.equal(loaded.counts.comboCount, 2);
  assert.equal(loaded.counts.capsWordSupported, true);
  assert.equal(loaded.tapDances[0].onTap, 0x0029);
  assert.equal(loaded.combos[0].output, 0x0029);

  const tdUpdated = await proto.writeTapDanceEntry(1, {
    onTap: 'Spc',
    onHold: 'LCtl',
    onDoubleTap: 'Ent',
    onTapHold: 'MO(2)',
    tappingTerm: 220,
  });
  assert.equal(tdUpdated.onTap, 0x002c);
  assert.equal((await proto.readTapDanceEntry(1)).tappingTerm, 220);

  const cbUpdated = await proto.writeComboEntry(1, {
    keys: ['Q', 'W', '', ''],
    output: 'M0',
  });
  assert.equal(cbUpdated.output, 0x7700);
  const cbRead = await proto.readComboEntry(1);
  assert.deepEqual(cbRead.keys, [0x0014, 0x001a, 0, 0]);
  assert.equal(cbRead.output, 0x7700);
});

test('via-keyboard v0.3.0 passes all 6 verify-ext gates', async () => {
  assert.match(viaKeyboardModule.manifest.version, /^0\.(?:[3-9]|\d{2,})\.\d+$/);
  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/via-keyboard'));
  assert.equal(
    report.pass,
    true,
    `via-keyboard v0.3.0 failed verifyExtension: ${report.errors.join(' | ')}`
  );
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `Check ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
