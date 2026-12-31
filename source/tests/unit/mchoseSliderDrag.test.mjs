import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCoalescedWriteQueue as createKbQueue } from '../../src/modules/mchose-keyboard/protocol/writeCoalescer.js';
import { createCoalescedWriteQueue as createMouseQueue } from '../../src/modules/mchose-mouse/protocol/writeCoalescer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');

function collectJsxFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsxFiles(full, out);
    } else if (entry.isFile() && /\.(jsx|js)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function extractSliderOpeningTags(source) {
  const tags = [];
  const regex = /<(Slider|VerticalTravelSlider)\b([\s\S]*?)\/>/g;
  let m;
  while ((m = regex.exec(source)) !== null) {
    tags.push({ component: m[1], propsText: m[2] });
  }
  return tags;
}

test('MCHOSE keyboard & mouse sliders never bind isBusy/busy to disabled (prevents mid-drag abort)', () => {
  const dirs = [
    path.join(SRC_ROOT, 'modules/mchose-keyboard'),
    path.join(SRC_ROOT, 'modules/mchose-mouse'),
  ];
  let totalSlidersChecked = 0;

  for (const dir of dirs) {
    for (const file of collectJsxFiles(dir)) {
      const content = fs.readFileSync(file, 'utf8');
      const tags = extractSliderOpeningTags(content);
      for (const tag of tags) {
        totalSlidersChecked += 1;
        const disabledMatch = tag.propsText.match(/disabled\s*=\s*\{([^}]*)\}/);
        if (disabledMatch) {
          const expr = disabledMatch[1];
          assert.doesNotMatch(
            expr,
            /\b(isBusy|busy|isWriting)\b/,
            `${path.relative(SRC_ROOT, file)} <${tag.component}> must not bind write-busy state to disabled={${expr}}`
          );
        }
      }
    }
  }

  assert.ok(
    totalSlidersChecked >= 14,
    `Expected at least 14 MCHOSE sliders verified, found ${totalSlidersChecked}`
  );
});

test('MchoseKeyboardWorkspace computes trigger batches synchronously from ref instead of inside setKeyPerfMap updater', () => {
  const wsPath = path.join(SRC_ROOT, 'modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx');
  const content = fs.readFileSync(wsPath, 'utf8');
  assert.doesNotMatch(
    content,
    /const\s+mergedBatch\s*=\s*\[\];\s*setKeyPerfMap\(/,
    'handleApplyPerfPatch must not populate mergedBatch inside React setState updater'
  );
  assert.match(content, /pendingTriggerEntriesRef\.current\.set\(/);
  assert.match(content, /triggerWriteQueueRef\.current\.schedule\(/);
  assert.match(content, /isAnyCoalescedWriteActive\(/);
});

for (const [label, factory] of [
  ['mchose-keyboard writeCoalescer', createKbQueue],
  ['mchose-mouse writeCoalescer', createMouseQueue],
]) {
  test(`${label}: coalesces rapid 20-step drag into 1 write with latest value`, async () => {
    const writes = [];
    const queue = factory({ delayMs: 30 });

    for (let i = 1; i <= 20; i += 1) {
      const val = i;
      queue.schedule(async () => {
        writes.push(val);
      });
    }

    assert.equal(queue.isRecentlyActive(500), true);
    assert.equal(writes.length, 0);

    await new Promise((r) => setTimeout(r, 70));
    assert.deepEqual(writes, [20]);
    assert.equal(queue.getStats().executedCount, 1);
    assert.equal(queue.getStats().scheduledCount, 20);
  });

  test(`${label}: flushNow cancels pending timer and serializes overlapping in-flight writes`, async () => {
    const order = [];
    let releaseFirst;
    const firstGate = new Promise((r) => {
      releaseFirst = r;
    });

    const queue = factory({ delayMs: 40 });

    // Start first write immediately
    const p1 = queue.flushNow(async () => {
      order.push('start:1');
      await firstGate;
      order.push('end:1');
    });

    // While first HID write is in flight, fire multiple drag updates then pointerup flush
    queue.schedule(async () => {
      order.push('stale:2');
    });
    queue.schedule(async () => {
      order.push('stale:3');
    });
    const p2 = queue.flushNow(async () => {
      order.push('final:4');
    });

    // Before first resolves, second must NOT start concurrently
    assert.deepEqual(order, ['start:1']);
    releaseFirst();
    await Promise.all([p1, p2]);
    await new Promise((r) => setTimeout(r, 60));

    assert.deepEqual(order, ['start:1', 'end:1', 'final:4']);
  });

  test(`${label}: cancel discards pending debounced write`, async () => {
    let called = 0;
    const queue = factory({ delayMs: 25 });
    queue.schedule(async () => {
      called += 1;
    });
    queue.cancel();
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(called, 0);
  });
}
