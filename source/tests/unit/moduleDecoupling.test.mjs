import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  consumePendingGifAiRecipe,
  getActiveGifLightingAiController,
  getDeviceGifOverlayMeta,
  registerGifLightingRuntime,
  sampleDeviceGifOverlayFrame,
  setPendingGifAiRecipe,
  stopPersistentGifStream,
} from '../../src/services/gifLightingBridge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');
const MODULES_DIR = path.join(SRC_ROOT, 'modules');

function walkSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full === MODULES_DIR) continue;
      walkSourceFiles(full, out);
    } else if (/\.(?:js|jsx|mjs|cjs|ts|tsx)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test('host core has zero direct static or dynamic imports into source/src/modules/*', () => {
  const files = walkSourceFiles(SRC_ROOT);
  const directModuleImportRe = /(?:from\s+|import\s*\(\s*)['"]\.{1,2}\/(?:[^'"]*\/)?modules\/(?!index\.js['"])[^'"]+['"]/g;
  const violations = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const matches = content.match(directModuleImportRe);
    if (matches && matches.length > 0) {
      violations.push({
        file: path.relative(SRC_ROOT, file).replace(/\\/g, '/'),
        matches,
      });
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Host core files must only import ./modules/index.js, found: ${JSON.stringify(violations)}`
  );
});

test('gifLightingBridge degrades gracefully without feat-gif-lighting and delegates when registered', () => {
  const prev = globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__;
  delete globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__;

  try {
    assert.equal(getActiveGifLightingAiController('dev_1'), null);
    assert.equal(getDeviceGifOverlayMeta('dev_1'), null);
    assert.equal(sampleDeviceGifOverlayFrame('dev_1', 0.5, 68), null);
    assert.equal(stopPersistentGifStream('dev_1'), null);

    // Recipe queued before plugin loads is handed off seamlessly on register
    setPendingGifAiRecipe({ id: 'recipe_pre_load' });
    assert.deepEqual(consumePendingGifAiRecipe(), { id: 'recipe_pre_load' });
    assert.equal(consumePendingGifAiRecipe(), null);

    setPendingGifAiRecipe({ id: 'recipe_handoff' });
    let receivedQueued = null;
    let stoppedKey = null;
    const unregister = registerGifLightingRuntime({
      getActiveGifLightingAiController: (k) => ({ key: k }),
      setPendingGifAiRecipe: (r) => { receivedQueued = r; },
      consumePendingGifAiRecipe: () => receivedQueued,
      getDeviceGifOverlayMeta: (k) => ({ key: k, enabled: true }),
      sampleDeviceGifOverlayFrame: (k, t, n) => ({ key: k, t, n }),
      stopPersistentGifStream: (k) => { stoppedKey = k; return true; },
    });

    assert.deepEqual(receivedQueued, { id: 'recipe_handoff' });
    assert.deepEqual(getActiveGifLightingAiController('dev_2'), { key: 'dev_2' });
    assert.deepEqual(getDeviceGifOverlayMeta('dev_2'), { key: 'dev_2', enabled: true });
    assert.deepEqual(sampleDeviceGifOverlayFrame('dev_2', 1.2, 82), { key: 'dev_2', t: 1.2, n: 82 });
    assert.equal(stopPersistentGifStream('dev_2'), true);
    assert.equal(stoppedKey, 'dev_2');

    unregister();
    assert.equal(getActiveGifLightingAiController('dev_2'), null);
  } finally {
    if (prev === undefined) delete globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__;
    else globalThis.__OPENFLUX_GIF_LIGHTING_RUNTIME__ = prev;
  }
});
