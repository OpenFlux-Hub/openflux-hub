import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MCHOSE_MODEL_CATALOG,
  GOD60_SPACE_LED_INDICES,
  GOD60_SIDE_LED_LEFT_INDICES,
  GOD60_SIDE_LED_BOTTOM_INDICES,
  GOD60_SIDE_LED_RIGHT_INDICES,
  GOD60_SIDE_LED_TOP_INDICES,
  GOD60_SIDE2_LED_LEFT_INDICES,
  GOD60_SIDE2_LED_RIGHT_INDICES,
  GT75_SPACE_LED_INDICES,
  resolveMchoseModelKey,
  getMchoseLayoutMeta,
} from '../../src/modules/mchose-keyboard/constants/mchoseLayouts.js';
import {
  getMchoseSideEffects,
  getMchoseSide2Effects,
} from '../../src/modules/mchose-keyboard/constants/mchoseLighting.js';
import {
  GLW_CMD,
  MchoseKeyboardProtocol,
  parseGlwFuncConfig,
  applyGlwFuncConfigPatch,
} from '../../src/modules/mchose-keyboard/protocol/MchoseKeyboardProtocol.js';
import { createCapabilityProviders } from '../../src/modules/mchose-keyboard/index.js';
import { resolveRgbDeviceGeometry } from '../../src/services/rgbDeviceLayouts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CANVAS_PATH = path.resolve(
  __dirname,
  '../../src/modules/mchose-keyboard/ui/MchoseKeyboardCanvas.jsx'
);

function createMockTransport() {
  const writes = [];
  return {
    writes,
    async open() {},
    async close() {},
    async writeBlock(cmd, offset, data, opts) {
      writes.push({ cmd, offset, data: new Uint8Array(data), opts });
      return true;
    },
    async sendPacket() {
      return new Uint8Array(64);
    },
  };
}

test('resolveMchoseModelKey accurately maps PIDs and names across all MCHOSE keyboards', () => {
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3020 }), 'god60');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x302d }), 'gt75');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x303c }), 'ace75');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x301d }), 'ace75_16k');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3028 }), 'ace68_turbo');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3026 }), 'ace68_turbo_16k');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3007 }), 'ace68_gt');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3024 }), 'ace68_v2');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x300a }), 'ace68_air2');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3003 }), 'ace68');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3040 }), 'ace60');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x3008 }), 'zero75x');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x300d }), 'mix87');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x2025 }), 'g98v3');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x2023 }), 'k87v3');
  assert.equal(resolveMchoseModelKey({ vendorId: 0x3837, productId: 0x2029 }), 'g87v3');
  assert.equal(resolveMchoseModelKey({ productName: 'MCHOSE God 60' }), 'god60');
  assert.equal(resolveMchoseModelKey({ productName: 'MCHOSE Ace 75 16K' }), 'ace75_16k');
  assert.equal(resolveMchoseModelKey({ productName: 'MCHOSE Jet 75' }), 'jet75');
});

test('all 21 MCHOSE layouts have zero undefined or duplicate keyIndex values', () => {
  for (const key of Object.keys(MCHOSE_MODEL_CATALOG)) {
    const meta = getMchoseLayoutMeta(key);
    const flat = meta.layout.flat();
    assert.ok(flat.length >= 60, `${key} should contain full key matrix`);
    const seen = new Set();
    for (const k of flat) {
      assert.equal(typeof k.keyIndex, 'number', `${key}:${k.id} missing numeric keyIndex`);
      assert.equal(seen.has(k.keyIndex), false, `${key}:${k.id} duplicate keyIndex ${k.keyIndex}`);
      seen.add(k.keyIndex);
    }
  }
});

test('God 60 hardware matrix, spacebar 5-LEDs, 3-sided/top ambient strips, and custom effect ID match M HUB', () => {
  const meta = getMchoseLayoutMeta('god60');
  assert.equal(meta.primaryKeyCount, 61);
  assert.equal(meta.mainLightLimit, 83);
  assert.equal(meta.maxLightKeyCount, 143);
  assert.equal(meta.keyIndexById.Escape, 40);
  assert.equal(meta.keyIndexById.KeyW, 57);
  assert.equal(meta.keyIndexById.KeyA, 8);
  assert.equal(meta.keyIndexById.KeyS, 49);
  assert.equal(meta.keyIndexById.KeyD, 9);
  assert.equal(meta.keyIndexById.Space, 62);
  assert.equal(meta.keyIndexById.Fn, 7);
  assert.equal(meta.keyIndexById.Quote, 63);
  assert.deepEqual([...meta.spaceLedIndices], [...GOD60_SPACE_LED_INDICES]);
  assert.equal(GOD60_SIDE_LED_LEFT_INDICES.length, 12);
  assert.equal(GOD60_SIDE_LED_BOTTOM_INDICES.length, 29);
  assert.equal(GOD60_SIDE_LED_RIGHT_INDICES.length, 11);
  assert.equal(GOD60_SIDE_LED_TOP_INDICES.length, 8);
  assert.equal(meta.sideLedIndices.length, 52);
  assert.equal(meta.side2LedIndices.length, 8);
  assert.equal(meta.allAmbientLedIndices.length, 60);
  assert.equal(meta.sideLightCustomEffectId, 5);

  const god60Effects = getMchoseSideEffects('god60', 'glw');
  assert.equal(god60Effects.find((e) => e.isCustomPerKey)?.id, 5);
  const gt75Effects = getMchoseSideEffects('gt75', 'glw');
  assert.equal(gt75Effects.find((e) => e.isCustomPerKey)?.id, 6);
  assert.deepEqual([...getMchoseLayoutMeta('gt75').spaceLedIndices], [...GT75_SPACE_LED_INDICES]);
});

test('MchoseKeyboardProtocol writeLiveRgbFrame routes 0xDD main, 0xDF side/bottom, and 0xDC top/side2 cleanly', async () => {
  const mockTransport = createMockTransport();
  const proto = new MchoseKeyboardProtocol(null, { protocolFamily: 'glw' });
  proto._transport = mockTransport;
  proto._opened = true;

  const mainBuf = new Uint8Array(83 * 3);
  mainBuf[62 * 3] = 255;
  const sideData = new Uint8Array(52 * 3).fill(0x11);
  const topA = new Uint8Array(3 * 3).fill(0x22);
  const topB = new Uint8Array(5 * 3).fill(0x33);

  await proto.writeLiveRgbFrame(mainBuf, {
    sideRanges: [{ offsetBytes: 86 * 3, data: sideData }],
    side2Ranges: [
      { offsetBytes: 83 * 3, data: topA },
      { offsetBytes: 138 * 3, data: topB },
    ],
    includeSideLights: true,
  });

  assert.equal(mockTransport.writes.length, 4);
  assert.equal(mockTransport.writes[0].cmd, GLW_CMD.LIVE_RGB_MAIN);
  assert.equal(mockTransport.writes[0].offset, 0);
  assert.equal(mockTransport.writes[0].data.length, 249);
  assert.equal(mockTransport.writes[1].cmd, GLW_CMD.LIVE_RGB_SIDE);
  assert.equal(mockTransport.writes[1].offset, 258);
  assert.equal(mockTransport.writes[1].data.length, 156);
  assert.equal(mockTransport.writes[2].cmd, GLW_CMD.LIVE_RGB_SIDE2);
  assert.equal(mockTransport.writes[2].offset, 249);
  assert.equal(mockTransport.writes[2].data.length, 9);
  assert.equal(mockTransport.writes[3].cmd, GLW_CMD.LIVE_RGB_SIDE2);
  assert.equal(mockTransport.writes[3].offset, 414);
  assert.equal(mockTransport.writes[3].data.length, 15);
});

test('setPerKeyColors allows God 60 ambient LEDs above 127 (up to 169)', async () => {
  const mockTransport = createMockTransport();
  const proto = new MchoseKeyboardProtocol(null, { protocolFamily: 'glw' });
  proto._transport = mockTransport;
  proto._opened = true;
  proto._base = { activeProfile: 0 };

  await proto.setPerKeyColors([
    { ledIndex: 130, rgb: [10, 20, 30] },
    { ledIndex: 142, rgb: [40, 50, 60] },
  ]);

  assert.equal(mockTransport.writes.length, 2);
  assert.equal(mockTransport.writes[0].cmd, GLW_CMD.SET_CUSTOM_LIGHT);
  assert.equal(mockTransport.writes[0].offset, 130 * 3);
  assert.deepEqual([...mockTransport.writes[0].data], [10, 20, 30]);
  assert.equal(mockTransport.writes[1].offset, 142 * 3);
  assert.deepEqual([...mockTransport.writes[1].data], [40, 50, 60]);
});

test('God 60 RGB Sync geometry renders 61 1:1 keys and 60 surround strip segments across 4 edges', () => {
  const providers = createCapabilityProviders({
    deviceSummary: {
      vendorId: 0x3837,
      productId: 0x3020,
      productName: 'MCHOSE God 60',
      isMock: true,
    },
  });
  const meta = providers['cap:rgb.live-frame@1'].getMatrixMeta();
  assert.equal(meta.layoutKey, 'god60');
  assert.equal(meta.keyCount, 61);
  assert.equal(meta.sideLightCount, 60);

  const geo = resolveRgbDeviceGeometry({
    category: 'keyboard',
    brand: 'MCHOSE',
    name: 'MCHOSE God 60',
    matrix: meta,
  });

  assert.equal(geo.layoutKey, 'god60');
  assert.equal(geo.keys.length, 61);
  assert.equal(geo.sideStrips.length, 60);
  assert.equal(geo.sideStrips.filter((s) => s.side === 'left').length, 12);
  assert.equal(geo.sideStrips.filter((s) => s.side === 'bottom').length, 29);
  assert.equal(geo.sideStrips.filter((s) => s.side === 'right').length, 11);
  assert.equal(geo.sideStrips.filter((s) => s.side === 'top').length, 8);

  // Verify 1U keycaps maintain 1:1 square aspect ratio under naturalAspect
  const oneU = geo.keys.find((k) => k.id === 'KeyW');
  assert.ok(oneU);
  const pixelRatio = (oneU.w * geo.naturalAspect) / oneU.h;
  assert.ok(Math.abs(pixelRatio - 1) < 0.01, `expected 1:1 1U keycap ratio, got ${pixelRatio}`);

  // Verify God 60 split dual top light pods (left 3 LEDs vs right 5 LEDs)
  const topLeft = geo.sideStrips.filter((s) => s.side === 'top' && s.group === 'left');
  const topRight = geo.sideStrips.filter((s) => s.side === 'top' && s.group === 'right');
  assert.equal(topLeft.length, 3);
  assert.equal(topRight.length, 5);
  assert.ok(topLeft.every((s) => s.u < 0.35), 'left top pod should stay on the left edge');
  assert.ok(topRight.every((s) => s.u > 0.65), 'right top pod should stay on the right edge');
});

test('FuncConfig round-trips sideLight2 bytes e[44..51] without mutating polling rate or other zones', () => {
  const orig = new Uint8Array(64);
  orig[4] = 0x26; // polling rate + tick rate sentinel
  orig[8] = 1; // mainLight effect
  orig[9] = 75;
  orig[10] = 2;
  orig[24] = 5; // sideLight custom
  orig[25] = 60;
  orig[26] = 1;
  orig[38] = 0x03; // 2.4G polling rate sentinel
  orig[44] = 2; // sideLight2 neon
  orig[45] = 70;
  orig[46] = 3; // speed 2
  orig[47] = 1;
  orig[48] = 4; // colorIndex sentinel
  orig[49] = 10;
  orig[50] = 20;
  orig[51] = 30;

  const parsedOrig = parseGlwFuncConfig(orig, 0);
  assert.equal(parsedOrig.sideLight2.effect, 2);
  assert.equal(parsedOrig.sideLight2.modeKey, 'neon');
  assert.equal(parsedOrig.sideLight2.enabled, true);
  assert.equal(parsedOrig.sideLight2.brightness, 70);
  assert.equal(parsedOrig.sideLight2.speed, 2);
  assert.equal(parsedOrig.sideLight2.rainbow, true);
  assert.deepEqual(parsedOrig.sideLight2.rgb, [10, 20, 30]);

  const patched = applyGlwFuncConfigPatch(
    orig,
    {
      sideLight2: {
        enabled: true,
        modeKey: 'breathing',
        brightness: 95,
        speed: 4,
        rainbow: false,
        rgb: [255, 80, 160],
      },
    },
    0
  );
  assert.equal(patched[4], 0x26);
  assert.equal(patched[38], 0x03);
  assert.equal(patched[8], 1);
  assert.equal(patched[24], 5);
  assert.equal(patched[48], 4);

  const parsedNext = parseGlwFuncConfig(patched, 0);
  assert.equal(parsedNext.sideLight2.effect, 3);
  assert.equal(parsedNext.sideLight2.modeKey, 'breathing');
  assert.equal(parsedNext.sideLight2.brightness, 95);
  assert.equal(parsedNext.sideLight2.speed, 4);
  assert.equal(parsedNext.sideLight2.rainbow, false);
  assert.deepEqual(parsedNext.sideLight2.rgb, [255, 80, 160]);
});

test('3-zone metadata & side2 effect catalogs match God 60, Ace 75, K99 V3, K87 V3, and preserve GT 75 2-zone', () => {
  const god60 = getMchoseLayoutMeta('god60');
  assert.equal(god60.hasSideLight, true);
  assert.equal(god60.hasSideLight2, true);
  assert.equal(god60.sideLedIndices.length, 52);
  assert.equal(god60.side2LedIndices.length, 8);
  assert.deepEqual([...god60.side2LedLeftIndices], [...GOD60_SIDE2_LED_LEFT_INDICES]);
  assert.deepEqual([...god60.side2LedRightIndices], [...GOD60_SIDE2_LED_RIGHT_INDICES]);
  assert.equal(getMchoseSide2Effects('god60', 'glw', 'topLight').length, 5);

  assert.equal(getMchoseLayoutMeta('ace75').hasSideLight2, true);
  assert.equal(getMchoseLayoutMeta('ace75_16k').hasSideLight2, true);
  assert.equal(getMchoseLayoutMeta('k99v3').hasSideLight2, true);
  assert.equal(getMchoseLayoutMeta('k87v3').hasSideLight2, true);
  assert.equal(getMchoseSide2Effects('ace75', 'glw', 'logo').length, 4);
  assert.equal(getMchoseSide2Effects('ace75_16k', 'glw', 'logo').length, 3);
  assert.equal(getMchoseSide2Effects('k99v3', 'glw', 'sideLight').length, 4);

  const gt75 = getMchoseLayoutMeta('gt75');
  assert.equal(gt75.hasSideLight, true);
  assert.equal(gt75.hasSideLight2, false);
  assert.equal(gt75.sideLightCustomEffectId, 6);

  const canvasSrc = fs.readFileSync(CANVAS_PATH, 'utf8');
  assert.equal(canvasSrc.includes('sideEffect === 6'), false, 'must not hardcode sideEffect === 6');
  assert.equal(canvasSrc.includes('sideEffect === sideLightCustomEffectId'), true);
  assert.equal(canvasSrc.includes('mchose-top-pod-left'), true);
  assert.equal(canvasSrc.includes('mchose-top-pod-right'), true);
});
