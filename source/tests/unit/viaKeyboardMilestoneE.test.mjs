import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_ANSI_65_KLE_LAYOUT,
  VIA_CMD,
  VIAL_ALT_REPEAT_OPTION,
  VIAL_CMD,
  VIAL_DYNAMIC_OP,
  VIAL_KEY_OVERRIDE_OPTION,
  ViaProtocol,
  decodeQmkKeycode,
  encodeQmkKeycode,
  encodeVialAltRepeatKeyPayload,
  encodeVialKeyOverridePayload,
  parseKleKeymapLayout,
  parseViaDefinitionSummary,
  parseVialAltRepeatKeyEntry,
  parseVialKeyOverrideEntry,
} from '../../src/modules/via-keyboard/protocol/ViaProtocol.js';
import viaKeyboardModule from '../../src/modules/via-keyboard/index.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

function createMockVialAdvancedTransport() {
  const keyOverrides = [
    {
      trigger: 0x002a,
      replacement: 0x004c,
      layers: 0xffff,
      triggerMods: 0x02,
      negativeModMask: 0x00,
      suppressedMods: 0x02,
      options: 0x87,
    },
  ];
  const altRepeatKeys = [
    {
      keycode: 0x004f,
      altKeycode: 0x0050,
      allowedMods: 0x00,
      options: VIAL_ALT_REPEAT_OPTION.ENABLED | VIAL_ALT_REPEAT_OPTION.BIDIRECTIONAL,
    },
  ];

  const writeU16 = (arr, offset, val) => {
    arr[offset] = val & 0xff;
    arr[offset + 1] = (val >> 8) & 0xff;
  };
  const readU16 = (arr, offset) => ((arr[offset] ?? 0) | ((arr[offset + 1] ?? 0) << 8)) & 0xffff;

  return {
    async sendAndReceive(payload) {
      const req = new Uint8Array(32);
      req.set(payload.slice(0, 32), 0);
      const resp = new Uint8Array(32);

      if (req[0] === VIA_CMD.VIAL_PREFIX && req[1] === VIAL_CMD.DYNAMIC_ENTRY_OP) {
        const op = req[2];
        if (op === VIAL_DYNAMIC_OP.GET_NUMBER_OF_ENTRIES) {
          resp[0] = 0;
          resp[1] = 0;
          resp[2] = keyOverrides.length;
          resp[3] = altRepeatKeys.length;
          resp[31] = 0x03;
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.KEY_OVERRIDE_GET) {
          const ko = keyOverrides[req[3]];
          if (!ko) { resp[0] = 1; return resp; }
          resp[0] = 0;
          writeU16(resp, 1, ko.trigger);
          writeU16(resp, 3, ko.replacement);
          writeU16(resp, 5, ko.layers);
          resp[7] = ko.triggerMods;
          resp[8] = ko.negativeModMask;
          resp[9] = ko.suppressedMods;
          resp[10] = ko.options;
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.KEY_OVERRIDE_SET) {
          const idx = req[3];
          if (!keyOverrides[idx]) { resp[0] = 1; return resp; }
          keyOverrides[idx] = {
            trigger: readU16(req, 4),
            replacement: readU16(req, 6),
            layers: readU16(req, 8),
            triggerMods: req[10],
            negativeModMask: req[11],
            suppressedMods: req[12],
            options: req[13],
          };
          resp[0] = 0;
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.ALT_REPEAT_KEY_GET) {
          const ar = altRepeatKeys[req[3]];
          if (!ar) { resp[0] = 1; return resp; }
          resp[0] = 0;
          writeU16(resp, 1, ar.keycode);
          writeU16(resp, 3, ar.altKeycode);
          resp[5] = ar.allowedMods;
          resp[6] = ar.options;
          return resp;
        }
        if (op === VIAL_DYNAMIC_OP.ALT_REPEAT_KEY_SET) {
          const idx = req[3];
          if (!altRepeatKeys[idx]) { resp[0] = 1; return resp; }
          altRepeatKeys[idx] = {
            keycode: readU16(req, 4),
            altKeycode: readU16(req, 6),
            allowedMods: req[8],
            options: req[9],
          };
          resp[0] = 0;
          return resp;
        }
      }
      throw new Error(`Unexpected command: ${req[0]}`);
    },
    async close() {},
  };
}

test('QMK keycode codec supports REP (0x7C79) and AREP (0x7C7A)', () => {
  assert.equal(encodeQmkKeycode('REP'), 0x7c79);
  assert.equal(encodeQmkKeycode('AREP'), 0x7c7a);
  assert.equal(decodeQmkKeycode(0x7c79), 'REP');
  assert.equal(decodeQmkKeycode(0x7c7a), 'AREP');
});

test('Key Override (<HHHBBBB) and Alt Repeat Key (<HHBB) codecs round-trip accurately', () => {
  const ko = {
    trigger: 0x002a,
    replacement: 0x004c,
    layers: 0x000f,
    triggerMods: 0x22,
    negativeModMask: 0x01,
    suppressedMods: 0x22,
    options: VIAL_KEY_OVERRIDE_OPTION.ENABLED | 0x07,
  };
  const koPayload = encodeVialKeyOverridePayload(2, ko);
  assert.equal(koPayload.length, 14);
  const koResp = new Uint8Array([0, ...koPayload.slice(4)]);
  assert.deepEqual(parseVialKeyOverrideEntry(koResp, 2), { index: 2, ...ko });

  const ar = {
    keycode: 0x004f,
    altKeycode: 0x0050,
    allowedMods: 0x05,
    options: VIAL_ALT_REPEAT_OPTION.ENABLED | VIAL_ALT_REPEAT_OPTION.BIDIRECTIONAL,
  };
  const arPayload = encodeVialAltRepeatKeyPayload(1, ar);
  assert.equal(arPayload.length, 10);
  const arResp = new Uint8Array([0, ...arPayload.slice(4)]);
  assert.deepEqual(parseVialAltRepeatKeyEntry(arResp, 1), { index: 1, ...ar });
});

test('ViaProtocol loads, reads, and writes Key Override and Alt Repeat Key entries', async () => {
  const proto = new ViaProtocol(null, { transport: createMockVialAdvancedTransport() });
  const loaded = await proto.loadVialDynamicEntries();
  assert.equal(loaded.counts.keyOverrideCount, 1);
  assert.equal(loaded.counts.altRepeatKeyCount, 1);
  assert.equal(loaded.counts.layerLockSupported, true);
  assert.equal(loaded.keyOverrides[0].trigger, 0x002a);
  assert.equal(loaded.altRepeatKeys[0].keycode, 0x004f);

  await proto.writeKeyOverrideEntry(0, {
    trigger: 'Esc',
    replacement: 'Grv' === 'Grv' ? '`' : 'Esc',
    layers: 0x0003,
    triggerMods: 0x02,
    negativeModMask: 0x00,
    suppressedMods: 0x02,
    options: VIAL_KEY_OVERRIDE_OPTION.ENABLED | 0x07,
  });
  const koAfter = await proto.readKeyOverrideEntry(0);
  assert.equal(koAfter.trigger, 0x0029);
  assert.equal(koAfter.replacement, 0x0035);
  assert.equal(koAfter.layers, 0x0003);

  await proto.writeAltRepeatKeyEntry(0, {
    keycode: 'Up',
    altKeycode: 'Down',
    allowedMods: 0x02,
    options: VIAL_ALT_REPEAT_OPTION.ENABLED,
  });
  const arAfter = await proto.readAltRepeatKeyEntry(0);
  assert.equal(arAfter.keycode, 0x0052);
  assert.equal(arAfter.altKeycode, 0x0051);
  assert.equal(arAfter.allowedMods, 0x02);
});

test('parseKleKeymapLayout parses default 65% ANSI layout and preserves summary fields', () => {
  const layout = parseKleKeymapLayout(DEFAULT_ANSI_65_KLE_LAYOUT);
  assert.ok(layout);
  assert.equal(layout.keys.length, 68);
  assert.equal(layout.width, 16);
  assert.equal(layout.height, 5);
  const spaceKey = layout.keys.find((k) => k.row === 4 && k.col === 5);
  assert.ok(spaceKey);
  assert.equal(spaceKey.w, 6.25);

  const summary = parseViaDefinitionSummary({
    name: 'Test65',
    vendorId: '0x2F5A',
    productId: '0x8104',
    matrix: { rows: 5, cols: 15 },
    layouts: { keymap: DEFAULT_ANSI_65_KLE_LAYOUT },
  });
  assert.equal(summary.name, 'Test65');
  assert.equal(summary.rows, 5);
  assert.equal(summary.cols, 15);
  assert.equal(summary.physicalLayout.keys.length, 68);
});

test('via-keyboard v0.4.0 passes all 6 verify-ext gates', async () => {
  assert.equal(viaKeyboardModule.manifest.version, '0.4.0');
  const report = await verifyExtension(path.join(SOURCE_ROOT, 'src/modules/via-keyboard'));
  assert.equal(
    report.pass,
    true,
    `via-keyboard v0.4.0 failed verifyExtension: ${report.errors.join(' | ')}`
  );
  assert.equal(report.checks.length, 6);
  for (const chk of report.checks) {
    assert.equal(chk.pass, true, `Check ${chk.id} failed: ${chk.details.join('; ')}`);
  }
});
