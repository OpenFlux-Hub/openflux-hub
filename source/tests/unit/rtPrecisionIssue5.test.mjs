import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  RT_PRESS_PRECISION_KEY,
  RT_RELEASE_PRECISION_KEY,
  DEFAULT_RT_PRECISION,
  loadRtPrecision,
  saveRtPrecision,
  resolvePrecisionOnKeySelect,
  hasUltraPrecisionPerformance,
  shouldAutoEnableFuryMode,
} from '../../src/utils/rtPrecisionPolicy.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_JSX_PATH = path.resolve(__dirname, '../../src/App.jsx');

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('Issue #5: selecting coarser keys (0.5mm / 0.3mm / 0.1mm) never downgrades user precision', () => {
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', 0.5), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', 0.3), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', 0.1), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', 0.01), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', 0.005), '0.001mm');

  assert.equal(resolvePrecisionOnKeySelect('0.005mm', 0.5), '0.005mm');
  assert.equal(resolvePrecisionOnKeySelect('0.005mm', 0.3), '0.005mm');
  assert.equal(resolvePrecisionOnKeySelect('0.005mm', 0.01), '0.005mm');

  assert.equal(resolvePrecisionOnKeySelect('0.01mm', 0.5), '0.01mm');
  assert.equal(resolvePrecisionOnKeySelect('0.01mm', 0.3), '0.01mm');
  assert.equal(resolvePrecisionOnKeySelect('0.01mm', 0.1), '0.01mm');
});

test('Issue #5: selecting a finer hardware key value refines precision to avoid truncation', () => {
  assert.equal(resolvePrecisionOnKeySelect('0.01mm', 0.001), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.01mm', 0.005), '0.005mm');
  assert.equal(resolvePrecisionOnKeySelect('0.005mm', 0.001), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.005mm', 0.002), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.1mm', 0.05), '0.01mm');
  assert.equal(resolvePrecisionOnKeySelect('0.1mm', 0.005), '0.005mm');
  assert.equal(resolvePrecisionOnKeySelect('0.1mm', 0.001), '0.001mm');
});

test('Issue #5: invalid or non-positive RT values preserve current precision', () => {
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', null), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', undefined), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.001mm', 0), '0.001mm');
  assert.equal(resolvePrecisionOnKeySelect('0.005mm', -0.1), '0.005mm');
  assert.equal(resolvePrecisionOnKeySelect('invalid', 0.5), DEFAULT_RT_PRECISION);
});

test('Issue #5: press and release precision persist independently to localStorage keys', () => {
  const storage = createMemoryStorage();
  assert.equal(loadRtPrecision('press', '0.01mm', storage), '0.01mm');
  assert.equal(loadRtPrecision('release', '0.01mm', storage), '0.01mm');

  saveRtPrecision('press', '0.001mm', storage);
  saveRtPrecision('release', '0.005mm', storage);

  assert.equal(storage.getItem(RT_PRESS_PRECISION_KEY), '0.001mm');
  assert.equal(storage.getItem(RT_RELEASE_PRECISION_KEY), '0.005mm');
  assert.equal(loadRtPrecision('press', '0.01mm', storage), '0.001mm');
  assert.equal(loadRtPrecision('release', '0.01mm', storage), '0.005mm');

  storage.setItem(RT_PRESS_PRECISION_KEY, 'corrupted-value');
  assert.equal(loadRtPrecision('press', '0.01mm', storage), '0.01mm');
});

test('Issue #5: manually disabling furyMode prevents auto-re-enable bounce-back', () => {
  assert.equal(
    shouldAutoEnableFuryMode({
      hasUltraPrecision: true,
      currentFuryMode: false,
      userDisabledFury: false,
      alreadyHydrated: false,
    }),
    true
  );

  // User explicitly turned off furyMode: must stay OFF even when keys have <= 0.005mm values
  assert.equal(
    shouldAutoEnableFuryMode({
      hasUltraPrecision: true,
      currentFuryMode: false,
      userDisabledFury: true,
      alreadyHydrated: false,
    }),
    false
  );

  // Already hydrated once for this device: background performance updates must not bounce furyMode back ON
  assert.equal(
    shouldAutoEnableFuryMode({
      hasUltraPrecision: true,
      currentFuryMode: false,
      userDisabledFury: false,
      alreadyHydrated: true,
    }),
    false
  );

  assert.equal(
    hasUltraPrecisionPerformance({ rtPress: 0.001, rtRelease: 0.5, rtFirstTouch: 0.5 }),
    true
  );
  assert.equal(
    hasUltraPrecisionPerformance({ rtPress: 0.5, rtRelease: 0.3, rtFirstTouch: 0.5 }),
    false
  );
});

test('Issue #5: App.jsx wires rtPrecisionPolicy and userDisabledFuryRef without bounce-back effect', () => {
  const src = fs.readFileSync(APP_JSX_PATH, 'utf8');
  assert.match(src, /from '\.\/utils\/rtPrecisionPolicy'/);
  assert.match(src, /loadRtPrecision\('press'/);
  assert.match(src, /loadRtPrecision\('release'/);
  assert.match(src, /saveRtPrecision\('press'/);
  assert.match(src, /saveRtPrecision\('release'/);
  assert.match(src, /resolvePrecisionOnKeySelect/);
  assert.match(src, /userDisabledFuryRef/);
  assert.doesNotMatch(
    src,
    /\},\s*\[rtPress,\s*rtRelease,\s*actuationPoint,\s*furyMode,\s*updateFuryMode\]\)/,
    'furyMode bounce-back effect watching rtPress/furyMode must be removed'
  );
  assert.doesNotMatch(
    src,
    /\},\s*\[perKeyPerformances,\s*furyMode,\s*updateFuryMode\]\)/,
    'perKeyPerformances effect must not depend on furyMode and bounce it back ON'
  );
});
