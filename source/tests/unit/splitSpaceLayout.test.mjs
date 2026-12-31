import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LAYOUT_64,
  LAYOUT_66,
  LAYOUT_66_STD,
  LAYOUT_68,
  buildSplitSpaceLayout,
  detectSplitSpaceSegments,
  extractSplitSpaceCols,
  resolveLayoutForProfile,
  shouldAutoHealStaleLayoutOverride,
  withSpaceMode,
} from '../../src/constants/keyboardLayouts.js';

const su66Keys = LAYOUT_66.flat().map((k) => ({ row: k.row, col: k.col, id: k.id }));
const su66Profile = {
  id: 'su66_max',
  model: 'Su66 Max',
  layout: '66',
  totalKeyCount: 66,
  matrixLayout: {
    totalKeys: 66,
    physicalKeys: su66Keys,
  },
};

test('Su66 Max resolves to LAYOUT_66 (cols 4/6/8) and standard mode returns LAYOUT_66_STD (66 keys, cols 4/6/8)', () => {
  const splitLayout = resolveLayoutForProfile(su66Profile);
  assert.equal(splitLayout, LAYOUT_66);

  const splitFlat = splitLayout.flat().filter((k) => k && k.id);
  assert.equal(splitFlat.length, 66);
  assert.equal(splitFlat.find((k) => k.id === 'Space_1').col, 4);
  assert.equal(splitFlat.find((k) => k.id === 'Space_2').col, 6);
  assert.equal(splitFlat.find((k) => k.id === 'Space_3').col, 8);

  const stdLayout = withSpaceMode(splitLayout, 'standard');
  assert.equal(stdLayout, LAYOUT_66_STD);
  const stdFlat = stdLayout.flat().filter((k) => k && k.id);
  assert.equal(stdFlat.length, 66);
  assert.equal(stdFlat.find((k) => k.id === 'Space').col, 4);
  assert.equal(stdFlat.find((k) => k.id === 'SpaceL').col, 6);
  assert.equal(stdFlat.find((k) => k.id === 'SpaceR').col, 8);
});

test('detectSplitSpaceSegments rejects mismatched non-space rows (LAYOUT_68 vs su66Keys returns 0)', () => {
  // LAYOUT_68 has 15/15/14/14/10 vs Su66 14/14/13/14/11 -> must NEVER produce 69-key 2-segment space!
  assert.equal(detectSplitSpaceSegments(LAYOUT_68, su66Keys), 0);
});

test('detectSplitSpaceSegments detects 3 segments on matching non-space skeleton (LAYOUT_64 vs su66Keys returns 3)', () => {
  assert.equal(detectSplitSpaceSegments(LAYOUT_64, su66Keys), 3);
  assert.equal(detectSplitSpaceSegments(LAYOUT_66, []), 3);
  assert.equal(detectSplitSpaceSegments(LAYOUT_64, []), 0);
});

test('buildSplitSpaceLayout assigns distinct per-segment cols and proper SpaceL/SpaceR standard placeholders', () => {
  const cols = extractSplitSpaceCols(LAYOUT_64, su66Keys, 3);
  assert.deepEqual(cols, [4, 6, 8]);

  const split = buildSplitSpaceLayout(LAYOUT_64, 3, 'split', cols);
  const splitSpaces = split.flat().filter((k) => k && k.id?.startsWith('Space_'));
  assert.equal(splitSpaces.length, 3);
  assert.deepEqual(
    splitSpaces.map((k) => [k.id, k.col]),
    [['Space_1', 4], ['Space_2', 6], ['Space_3', 8]]
  );

  const std = buildSplitSpaceLayout(LAYOUT_64, 3, 'standard', cols);
  const stdFlat = std.flat().filter((k) => k && k.id);
  assert.equal(stdFlat.length, 66);
  assert.equal(stdFlat.find((k) => k.id === 'Space').col, 4);
  assert.equal(stdFlat.find((k) => k.id === 'SpaceL').col, 6);
  assert.equal(stdFlat.find((k) => k.id === 'SpaceR').col, 8);

  const twoSegSplit = buildSplitSpaceLayout(LAYOUT_64, 2, 'split');
  const twoSegSpaces = twoSegSplit.flat().filter((k) => k && k.id?.startsWith('Space_'));
  assert.deepEqual(
    twoSegSpaces.map((k) => [k.id, k.col]),
    [['Space_1', 4], ['Space_2', 8]]
  );
});

test('shouldAutoHealStaleLayoutOverride heals mismatched cached override (68 on Su66) and keeps valid overrides', () => {
  assert.equal(shouldAutoHealStaleLayoutOverride('68', su66Profile, 66), true);
  assert.equal(shouldAutoHealStaleLayoutOverride('66', su66Profile, 66), false);
  assert.equal(shouldAutoHealStaleLayoutOverride(null, su66Profile, 66), false);
  assert.equal(shouldAutoHealStaleLayoutOverride('68', { id: 'es68', layout: '68', totalKeyCount: 68 }, 68), false);
});
