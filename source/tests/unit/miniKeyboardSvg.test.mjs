import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LAYOUT_60,
  LAYOUT_64,
  LAYOUT_66,
  LAYOUT_66_STD,
  LAYOUT_68,
  LAYOUT_75,
  LAYOUT_87,
  LAYOUT_98,
  LAYOUT_104,
} from '../../src/constants/keyboardLayouts.js';
import { computeMiniKeyboardGeometry } from '../../src/components/miniKeyboardGeometry.js';

function assertValidGeometry(geo, label) {
  assert.ok(Number.isFinite(geo.width) && geo.width > 0, `${label}: width must be positive finite`);
  assert.ok(Number.isFinite(geo.height) && geo.height > 0, `${label}: height must be positive finite`);
  assert.match(geo.viewBox, /^0 0 \d+(\.\d+)? \d+(\.\d+)?$/, `${label}: valid viewBox`);
  assert.ok(geo.keys.length > 0, `${label}: keys must be non-empty`);
  for (const k of geo.keys) {
    assert.ok(
      Number.isFinite(k.x) && Number.isFinite(k.y) && Number.isFinite(k.w) && Number.isFinite(k.h),
      `${label}: key ${k.id} has NaN/non-finite geometry`
    );
    assert.ok(k.w > 0 && k.h > 0, `${label}: key ${k.id} must have positive size`);
  }
}

test('MiniKeyboardSvg geometry accurately distinguishes 66 split-space (3 space bars) vs 66 whole-space vs 68 vs 87 TKL vs 104', () => {
  // 1. Su66 Max 66-key split space: 66 visible keys, 3 distinct spacebar segments
  const geo66Split = computeMiniKeyboardGeometry(LAYOUT_66);
  assertValidGeometry(geo66Split, 'LAYOUT_66');
  assert.equal(geo66Split.keys.length, 66);
  assert.equal(geo66Split.spaceCount, 3);
  const splitSpaces = geo66Split.keys.filter((k) => k.isSpace);
  assert.deepEqual(
    splitSpaces.map((k) => k.id),
    ['Space_1', 'Space_2', 'Space_3']
  );
  // Space_2 (1u) must be narrower than Space_1 and Space_3 (2.625u each)
  assert.ok(splitSpaces[1].w < splitSpaces[0].w && splitSpaces[1].w < splitSpaces[2].w);

  // 2. 66-key whole-space variant: skips hidden SpaceL/SpaceR placeholders -> 64 visible keys, 1 spacebar
  const geo66Whole = computeMiniKeyboardGeometry(LAYOUT_66_STD);
  assertValidGeometry(geo66Whole, 'LAYOUT_66_STD');
  assert.equal(geo66Whole.keys.length, 64);
  assert.equal(geo66Whole.spaceCount, 1);

  // 3. 68-key standard: 68 keys, 1 spacebar, wider than 66 (16u vs 15u)
  const geo68 = computeMiniKeyboardGeometry(LAYOUT_68);
  assertValidGeometry(geo68, 'LAYOUT_68');
  assert.equal(geo68.keys.length, 68);
  assert.equal(geo68.spaceCount, 1);
  assert.ok(geo68.width > geo66Split.width, '68-key (16u) should be wider than 66-key (15u)');

  // 4. 87 TKL: 87 keys, taller (F-row) and wider (nav cluster) than 68
  const geo87 = computeMiniKeyboardGeometry(LAYOUT_87);
  assertValidGeometry(geo87, 'LAYOUT_87');
  assert.equal(geo87.keys.length, 87);
  assert.equal(geo87.spaceCount, 1);
  assert.ok(geo87.width > geo68.width && geo87.height > geo68.height);

  // 5. 104 full-size: 104 keys, widest layout, preserves 2u vertical NumpadAdd / NumpadEnter
  const geo104 = computeMiniKeyboardGeometry(LAYOUT_104);
  assertValidGeometry(geo104, 'LAYOUT_104');
  assert.equal(geo104.keys.length, 104);
  assert.ok(geo104.width > geo87.width);
  const numpadAdd = geo104.keys.find((k) => k.id === 'NumpadAdd');
  const numpad7 = geo104.keys.find((k) => k.id === 'Numpad7');
  assert.ok(numpadAdd && numpad7 && numpadAdd.h > numpad7.h * 1.5, 'NumpadAdd must be 2u tall');

  // 6. All other layouts (60, 64, 75, 98) have valid geometry & highlight WASD
  for (const [name, layout] of [
    ['LAYOUT_60', LAYOUT_60],
    ['LAYOUT_64', LAYOUT_64],
    ['LAYOUT_75', LAYOUT_75],
    ['LAYOUT_98', LAYOUT_98],
  ]) {
    const geo = computeMiniKeyboardGeometry(layout);
    assertValidGeometry(geo, name);
    const wasdCount = geo.keys.filter((k) => k.isWasd).length;
    assert.equal(wasdCount, 4, `${name}: should highlight all 4 WASD keys`);
  }
});

test('MiniKeyboardSvg resolves layoutKey strings and falls back gracefully on empty input', () => {
  const byKey66 = computeMiniKeyboardGeometry(null, { layoutKey: '66' });
  assertValidGeometry(byKey66, 'layoutKey=66');
  assert.equal(byKey66.keys.length, 66);
  assert.equal(byKey66.spaceCount, 3);

  const byKey87 = computeMiniKeyboardGeometry(null, { layoutKey: '87' });
  assertValidGeometry(byKey87, 'layoutKey=87');
  assert.equal(byKey87.keys.length, 87);

  const fallback = computeMiniKeyboardGeometry(null, {});
  assertValidGeometry(fallback, 'fallback');
  assert.equal(fallback.keys.length, 68);
});
