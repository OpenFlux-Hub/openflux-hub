import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  normalizeSocdKeyId,
  resolveSocdKeycode,
  buildSocdBindingPayload,
} from '../../src/utils/socdKeycode.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

test('F3: normalizeSocdKeyId normalizes letters, digits, modifiers, arrows, and fixes bogus Key-prefixed non-letters', () => {
  assert.equal(normalizeSocdKeyId('A'), 'KeyA');
  assert.equal(normalizeSocdKeyId('d'), 'KeyD');
  assert.equal(normalizeSocdKeyId('KeyW'), 'KeyW');
  assert.equal(normalizeSocdKeyId('1'), 'Digit1');
  assert.equal(normalizeSocdKeyId('Key1'), 'Digit1');
  assert.equal(normalizeSocdKeyId('1!'), 'Digit1');
  assert.equal(normalizeSocdKeyId('Space'), 'Space');
  assert.equal(normalizeSocdKeyId('KeySpace'), 'Space');
  assert.equal(normalizeSocdKeyId('L-Shift'), 'ShiftLeft');
  assert.equal(normalizeSocdKeyId('KeyL-Shift'), 'ShiftLeft');
  assert.equal(normalizeSocdKeyId('←'), 'ArrowLeft');
  assert.equal(normalizeSocdKeyId('Key←'), 'ArrowLeft');
  assert.equal(normalizeSocdKeyId('→'), 'ArrowRight');
  assert.equal(normalizeSocdKeyId('Esc'), 'Escape');
  assert.equal(normalizeSocdKeyId('Del'), 'Delete');
  assert.equal(normalizeSocdKeyId('L-Ctrl'), 'ControlLeft');
  assert.equal(normalizeSocdKeyId('Win'), 'MetaLeft');
  assert.equal(normalizeSocdKeyId(null), null);
});

test('F3: resolveSocdKeycode resolves real HID keycodes and returns 0 for unknown keys', () => {
  assert.equal(resolveSocdKeycode('A'), 0x04);
  assert.equal(resolveSocdKeycode('KeyD'), 0x07);
  assert.equal(resolveSocdKeycode('1'), 0x1e);
  assert.equal(resolveSocdKeycode('Space'), 0x2c);
  assert.equal(resolveSocdKeycode('KeySpace'), 0x2c);
  assert.equal(resolveSocdKeycode('L-Shift'), 0xe1);
  assert.equal(resolveSocdKeycode('←'), 0x50);
  assert.equal(resolveSocdKeycode('ArrowRight'), 0x4f);
  assert.equal(resolveSocdKeycode('Esc'), 0x29);
  assert.equal(resolveSocdKeycode('F1'), 0x3a);
  assert.equal(resolveSocdKeycode('-'), 0x2d);
  assert.equal(resolveSocdKeycode('/?'), 0x38);
  assert.equal(resolveSocdKeycode('CustomUnknownKey', { id: 'Space', keycode: 0x2c }), 0x2c);
  assert.equal(resolveSocdKeycode('NON_EXISTENT_KEY_XYZ'), 0);
  assert.equal(resolveSocdKeycode(null), 0);
});

test('F3: buildSocdBindingPayload resolves real kcs and preserves mode and delay (never defaults to mode 2 or [0, 0])', () => {
  const payloadAD = buildSocdBindingPayload({
    keyA: 'A',
    keyB: 'D',
    coordA: { row: 2, col: 1 },
    coordB: { row: 2, col: 3 },
  });
  assert.deepEqual(payloadAD, {
    row: 2,
    col: 1,
    row2: 2,
    col2: 3,
    mode: 0,
    delay: 0,
    kcs: [0x04, 0x07],
  });

  const payloadArrows = buildSocdBindingPayload({
    keyA: '←',
    keyB: '→',
    coordA: { row: 5, col: 12 },
    coordB: { row: 5, col: 14 },
    mode: 3,
    delay: 15,
  });
  assert.deepEqual(payloadArrows, {
    row: 5,
    col: 12,
    row2: 5,
    col2: 14,
    mode: 3,
    delay: 15,
    kcs: [0x50, 0x4f],
  });
});

test('F3: App.jsx and AdvancedTab.jsx no longer hardcode kcs: [0, 0] or bogus Key${b1} prefix', () => {
  const appSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/App.jsx'), 'utf8');
  assert.doesNotMatch(appSrc, /kcs:\s*\[\s*0\s*,\s*0\s*\]/);
  assert.doesNotMatch(appSrc, /`Key\$\{String\(socdItem\.keys/);

  const advSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/components/AdvancedTab.jsx'), 'utf8');
  assert.doesNotMatch(advSrc, /onSocdKeysChange\?\.\(\{\s*keyA:\s*`Key\$\{b1\}`/);
});
