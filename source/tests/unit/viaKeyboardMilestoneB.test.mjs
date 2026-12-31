import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  decompressLzma,
  parseVialDefinitionJson,
} from '../../src/modules/via-keyboard/protocol/ViaLzma.js';
import {
  VIA_CMD,
  VIAL_CMD,
  ViaProtocol,
  clearViaDefinitionForVidPid,
  decodeQmkKeycode,
  encodeQmkKeycode,
  loadViaDefinitionForVidPid,
  saveViaDefinitionForVidPid,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');

// Genuine Python lzma.compress(..., format=lzma.FORMAT_ALONE) output for:
// {"name":"Vial75 Demo","vendorId":"0x2F5A","productId":"0x8104","matrix":{"rows":5,"cols":15},"lighting":"qmk_rgb_matrix"}
const REAL_VIAL_LZMA_B64 =
  'XQAAgAD//////////wA9iInGVDbDF0/k5+vM0crl0AAEv/mVnEdA7d1QsaAx7hMO2U/2Ux4szyw95IxQtofz2m2gzNvY+uibgtcUIPtXfT9LzfFE2ZYRGZax1dLksf1IgYzujh1OBu4GpK4iBSbPj1o9J69ry+LUM//feSAA';

function getRealCompressedSample() {
  return Uint8Array.from(Buffer.from(REAL_VIAL_LZMA_B64, 'base64'));
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createMockMilestoneBDevice(compressedDef) {
  const listeners = new Set();
  const keymap = new Map();
  keymap.set('0:0:0', 0x0029); // Esc
  const txLog = [];

  return {
    vendorId: 0x2f5a,
    productId: 0x8104,
    productName: 'Vial75 Demo',
    opened: false,
    collections: [{ usagePage: 0xff60, usage: 0x0061 }],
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
      const cmd = data[0];
      if (cmd === VIA_CMD.DYNAMIC_KEYMAP_GET_KEYCODE) {
        const key = `${data[1]}:${data[2]}:${data[3]}`;
        const kc = keymap.get(key) ?? 0x0000;
        reply[0] = cmd;
        reply[1] = data[1];
        reply[2] = data[2];
        reply[3] = data[3];
        reply[4] = (kc >> 8) & 0xff;
        reply[5] = kc & 0xff;
      } else if (cmd === VIA_CMD.DYNAMIC_KEYMAP_SET_KEYCODE) {
        const key = `${data[1]}:${data[2]}:${data[3]}`;
        const kc = ((data[4] ?? 0) << 8) | (data[5] ?? 0);
        keymap.set(key, kc);
        reply.set(data.subarray(0, 6), 0);
      } else if (cmd === VIA_CMD.VIAL_PREFIX && data[1] === VIAL_CMD.GET_SIZE) {
        const n = compressedDef.length;
        reply[0] = n & 0xff;
        reply[1] = (n >> 8) & 0xff;
        reply[2] = (n >> 16) & 0xff;
        reply[3] = (n >> 24) & 0xff;
      } else if (cmd === VIA_CMD.VIAL_PREFIX && data[1] === VIAL_CMD.GET_DEFINITION) {
        const blockIdx =
          ((data[2] ?? 0) |
            ((data[3] ?? 0) << 8) |
            ((data[4] ?? 0) << 16) |
            ((data[5] ?? 0) << 24)) >>>
          0;
        const offset = blockIdx * 32;
        const chunk = compressedDef.subarray(offset, offset + 32);
        reply.set(chunk, 0);
      } else if (cmd === VIA_CMD.VIAL_PREFIX && data[1] === VIAL_CMD.GET_UNLOCK_STATUS) {
        reply[0] = 1;
        reply[1] = 0;
      }

      queueMicrotask(() => {
        const dv = new DataView(reply.buffer, reply.byteOffset, reply.byteLength);
        for (const fn of [...listeners]) {
          fn({ reportId: 0, data: dv });
        }
      });
    },
  };
}

test('ViaLzma accurately decompresses genuine Python lzma.FORMAT_ALONE stream and blocks bad inputs', () => {
  const compressed = getRealCompressedSample();
  const parsed = parseVialDefinitionJson(compressed);
  assert.deepEqual(parsed, {
    name: 'Vial75 Demo',
    vendorId: '0x2F5A',
    productId: '0x8104',
    matrix: { rows: 5, cols: 15 },
    lighting: 'qmk_rgb_matrix',
  });

  // Output bomb protection
  assert.throws(
    () => decompressLzma(compressed, { maxOutputBytes: 32 }),
    /上限/
  );
  // Truncated header rejection
  assert.throws(() => decompressLzma(new Uint8Array([0x5d, 0x00, 0x00])), /不足/);
  // Invalid prop byte rejection
  const badProp = new Uint8Array(20);
  badProp[0] = 250;
  assert.throws(() => decompressLzma(badProp), /越界/);
});

test('encodeQmkKeycode / decodeQmkKeycode round-trip and VIA JSON VID:PID persistence work cleanly', () => {
  for (const label of ['NO', 'TRNS', 'Esc', 'Spc', 'A', 'Z', '1', '0', 'F1', 'F12', 'MO(1)', 'TG(2)', 'LT(1,Spc)']) {
    const kc = encodeQmkKeycode(label);
    assert.equal(decodeQmkKeycode(kc), label);
  }
  assert.equal(encodeQmkKeycode('0x0029'), 0x0029);
  assert.throws(() => encodeQmkKeycode('INVALID_KEY_NAME'), /无法识别/);

  const mem = createMemoryStorage();
  const def = { name: 'Demo65', matrix: { rows: 5, cols: 15 }, vendorId: '0x2F5A', productId: '0x8104' };
  saveViaDefinitionForVidPid(0x2f5a, 0x8104, def, mem);
  const loaded = loadViaDefinitionForVidPid(0x2f5a, 0x8104, mem);
  assert.equal(loaded.summary.name, 'Demo65');
  assert.equal(loaded.summary.rows, 5);
  clearViaDefinitionForVidPid(0x2f5a, 0x8104, mem);
  assert.equal(loadViaDefinitionForVidPid(0x2f5a, 0x8104, mem), null);
});

test('ViaProtocol supports Vial 0xFE 0x01/0x02 LZMA definition read, unlock status, and 0x05 writeKeycode loop', async () => {
  const compressed = getRealCompressedSample();
  const dev = createMockMilestoneBDevice(compressed);
  const proto = new ViaProtocol(dev);

  const defResult = await proto.readVialDefinition();
  assert.equal(defResult.summary.name, 'Vial75 Demo');
  assert.equal(defResult.summary.rows, 5);
  assert.equal(defResult.summary.cols, 15);
  assert.equal(defResult.compressedBytes, compressed.length);

  const unlock = await proto.readUnlockStatus();
  assert.equal(unlock.unlocked, true);

  const before = await proto.readKeycode(0, 0, 0);
  assert.equal(before.keycode, 0x0029);

  const written = await proto.writeKeycode(0, 0, 0, 'MO(1)');
  assert.equal(written.keycode, 0x5221);
  assert.equal(written.label, 'MO(1)');

  const after = await proto.readKeycode(0, 0, 0);
  assert.equal(after.keycode, 0x5221);

  await proto.dispose();
});

test('via-keyboard still passes all 6 verify-ext gates after Milestone B upgrade', async () => {
  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/via-keyboard'));
  assert.equal(report.pass, true, `verifyExtension failed: ${report.errors.join('; ')}`);
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `gate ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
