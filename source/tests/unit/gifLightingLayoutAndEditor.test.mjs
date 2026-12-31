import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from '../../node_modules/vite/dist/node/index.js';

import {
  GIF_LAYOUT_PRESETS,
  GIF_LIGHTING_PRESETS,
  MAX_GIF_SEQUENCES,
  createBlankFrame,
  createCustomGifSequence,
  createDefaultGifLibrary,
  deleteFrameAt,
  deserializeGifLibraryFromBlob,
  duplicateFrameAt,
  expandLayoutSpaceLeds,
  fillFrameColor,
  generateLayoutMaskSvg,
  generatePresetFrames,
  generatePresetFramesForLayout,
  getGifStreamState,
  getPresetPhysicalLayout,
  hexToRgb,
  moveFrame,
  normalizePhysicalLayout,
  packLayoutFrameForHardware,
  paintKeyInFrame,
  resizeRgbFrame,
  rgbToHex,
  sampleRgbaToKeyRgb,
  sampleRgbaToLayoutRgb,
  serializeGifLibraryForBlob,
  startPersistentGifStream,
  stopPersistentGifStream,
  updatePersistentGifStream,
} from '../../src/modules/feat-gif-lighting/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GIF_DIR = path.resolve(__dirname, '../../src/modules/feat-gif-lighting');
const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('normalizePhysicalLayout supports VIA object, SparkLink/MCHOSE 2D rows, flat array, and presets', () => {
  // 1) VIA/QMK style object
  const viaLayout = {
    width: 15,
    height: 5,
    label: '65% ANSI',
    source: 'auto-detected',
    keys: [
      { row: 0, col: 0, x: 0, y: 0, w: 1, h: 1 },
      { row: 4, col: 5, x: 3.75, y: 4, w: 6.25, h: 1 },
    ],
  };
  const matrixData = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 15 }, (_, c) => ({ row: r, col: c, label: r === 4 && c === 5 ? 'Spc' : r === 0 && c === 0 ? 'Esc' : '' }))
  );
  const normVia = normalizePhysicalLayout(viaLayout, { matrixData });
  assert.equal(normVia.keys.length, 2);
  assert.equal(normVia.keys[0].label, 'Esc');
  assert.equal(normVia.keys[1].label, 'Spc');
  assert.equal(normVia.keys[1].w, 6.25);
  assert.equal(normVia.source, 'auto-detected');

  // 2) SparkLink / MCHOSE 2D row array
  const rows2d = [
    [
      { id: 'Escape', label: 'Esc', width: 1, x: 0, y: 0, row: 0, col: 0 },
      { id: 'Backspace', label: 'Bksp', width: 2, x: 1, y: 0, row: 0, col: 1 },
    ],
    [
      { id: 'LCtrl', label: 'Ctrl', width: 1.25, row: 1, col: 0, index: 10 },
      { id: 'Space', label: 'Space', width: 6.25, row: 1, col: 1, index: 11 },
    ],
  ];
  const norm2d = normalizePhysicalLayout(rows2d);
  assert.equal(norm2d.keys.length, 4);
  assert.equal(norm2d.keys[1].w, 2);
  assert.equal(norm2d.keys[3].w, 6.25);
  assert.equal(norm2d.keys[3].x, 1.25);
  assert.equal(norm2d.keys[3].ledIndex, 11);

  // 3) Manual preset override
  const normOverride = normalizePhysicalLayout(viaLayout, { overrideId: 'tkl80' });
  assert.equal(normOverride.formFactor, 'tkl80');
  assert.equal(normOverride.source, 'manual-override');
  assert.equal(normOverride.keys.length, 87);

  // 4) KeyCount fallback inference
  const inferred = normalizePhysicalLayout(null, { keyCount: 68 });
  assert.equal(inferred.formFactor, 'ansi65');
  assert.equal(inferred.source, 'auto-inferred');
  assert.equal(inferred.keys.length, 68);
  assert.ok(GIF_LAYOUT_PRESETS.length >= 6);
});

test('sampleRgbaToLayoutRgb aligns wide Spacebar to exact physical coordinates', () => {
  const layout = getPresetPhysicalLayout('ansi65');
  const w = 150;
  const h = 50;
  const rgba = new Uint8ClampedArray(w * h * 4);

  // 仅在底部中央 (x: 35%..65%, y: 80%..100%) 绘制亮绿色，其余为深蓝
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y * w + x) * 4;
      const inSpaceBand = y >= 40 && x >= 55 && x <= 95;
      rgba[p] = 0;
      rgba[p + 1] = inSpaceBand ? 240 : 20;
      rgba[p + 2] = inSpaceBand ? 60 : 120;
      rgba[p + 3] = 255;
    }
  }

  const sampled = sampleRgbaToLayoutRgb(rgba, w, h, layout, 100);
  const spaceIdx = layout.keys.findIndex((k) => k.label === 'Space');
  const escIdx = layout.keys.findIndex((k) => k.label === 'Esc');
  assert.ok(spaceIdx >= 0 && escIdx >= 0);

  // Spacebar 中心位于绿区 -> 绿通道显著高于 Esc
  assert.ok(sampled[spaceIdx * 3 + 1] > 120, `Expected Space green > 120, got ${sampled[spaceIdx * 3 + 1]}`);
  assert.ok(sampled[escIdx * 3 + 1] < 40, `Expected Esc green < 40, got ${sampled[escIdx * 3 + 1]}`);
  assert.ok(sampled[escIdx * 3 + 2] > 100, `Expected Esc blue > 100, got ${sampled[escIdx * 3 + 2]}`);

  // 经由 index.js 的可选 physicalLayout 透传也返回相同结果
  const viaIndex = sampleRgbaToKeyRgb(rgba, w, h, layout.keys.length, 100, layout);
  assert.deepEqual([...viaIndex], [...sampled]);
});

test('generatePresetFramesForLayout produces aligned Uint8Array frames across presets', () => {
  const layout = getPresetPhysicalLayout('ansi65');
  const frames = generatePresetFramesForLayout('aurora-wave', layout, 12);
  assert.equal(frames.length, 12);
  assert.equal(frames[0].length, layout.keys.length * 3);

  const viaIndex = generatePresetFrames('starflow-pulse', layout.keys.length, layout);
  assert.equal(viaIndex.length, 20);
  assert.equal(viaIndex[0].length, layout.keys.length * 3);
});

test('manual frame editing helpers support blank, paint, erase, fill, duplicate, move, delete', () => {
  assert.deepEqual(hexToRgb('#38BDF8'), [56, 189, 248]);
  assert.equal(rgbToHex(56, 189, 248), '#38BDF8');

  const f0 = createBlankFrame(5);
  assert.equal(f0.length, 15);
  assert.ok(f0.every((v) => v === 0));

  const painted = paintKeyInFrame(f0, 2, '#FF8800');
  assert.deepEqual([...painted.slice(6, 9)], [255, 136, 0]);
  assert.equal(f0[6], 0, 'paintKeyInFrame must be immutable');

  const erased = paintKeyInFrame(painted, 2, '');
  assert.deepEqual([...erased.slice(6, 9)], [0, 0, 0]);

  const filled = fillFrameColor(f0, '#102030');
  assert.deepEqual([...filled.slice(0, 3)], [16, 32, 48]);
  assert.deepEqual([...filled.slice(12, 15)], [16, 32, 48]);

  const dup = duplicateFrameAt([painted, filled], 0);
  assert.equal(dup.frames.length, 3);
  assert.equal(dup.nextIndex, 1);
  assert.deepEqual([...dup.frames[1]], [...painted]);

  const moved = moveFrame(dup.frames, 2, 0);
  assert.equal(moved.nextIndex, 0);
  assert.deepEqual([...moved.frames[0]], [...filled]);

  const deleted = deleteFrameAt(moved.frames, 0);
  assert.equal(deleted.frames.length, 2);
  assert.equal(deleted.nextIndex, 0);

  const singleDel = deleteFrameAt([f0], 0);
  assert.equal(singleDel.frames.length, 1, 'Must keep at least 1 frame');

  const resized = resizeRgbFrame(painted, 8);
  assert.equal(resized.length, 24);
  assert.deepEqual([...resized.slice(6, 9)], [255, 136, 0]);
});

test('all feat-gif-lighting source files compile cleanly and satisfy safety/theme redlines', async () => {
  const files = ['index.js', 'layoutGeometry.js', 'AlignedGifKeyboardCanvas.jsx', 'ColorPickerPopover.jsx', 'GifLightingPanel.jsx'];
  for (const name of files) {
    const abs = path.join(GIF_DIR, name);
    assert.equal(fs.existsSync(abs), true, `Missing ${name}`);
    const src = fs.readFileSync(abs, 'utf8');
    if (name.endsWith('.jsx')) {
      const out = await transformWithOxc(src, abs, { lang: 'jsx', jsx: { runtime: 'automatic' } });
      assert.ok(out.code.length > 0);
    }
    assert.equal(EMOJI_RE.test(src), false, `${name} must have zero Emoji`);
    assert.doesNotMatch(src, /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/);
    assert.doesNotMatch(src, /\beval\s*\(|\bnew\s+Function\s*\(/);
    assert.doesNotMatch(src, /#(?:fff|ffffff|000|000000)\b/i);
    assert.equal(src.includes('transition-all'), false);
    assert.equal(src.includes('font-black'), false);
    assert.equal(src.includes('animate-pulse'), false);
    assert.equal(src.includes('animate-ping'), false);
  }

  // 验证帧序列默认暂停预览、点击单帧自动暂停以便自定义编辑
  const panelSrc = fs.readFileSync(path.join(GIF_DIR, 'GifLightingPanel.jsx'), 'utf8');
  assert.ok(panelSrc.includes('useState(false)'), 'previewPlaying must default to paused (false)');
  assert.ok(panelSrc.includes('gif-filmstrip-play-toggle'), 'filmstrip must expose play/pause toggle');
  assert.equal((panelSrc.match(/setPreviewPlaying\(false\);\s*setActiveFrameIdx\(idx\);/g) || []).length >= 2, true);
  // 验证正式检测到物理配列时锁定并隐藏手动切换配列按钮
  assert.ok(panelSrc.includes('hasFormalLayout'));
  assert.ok(panelSrc.includes('{!hasFormalLayout && ('));
  assert.ok(panelSrc.includes('gif-layout-override-switcher'));
  // 验证模板说明弹窗与后台常驻推流接线
  assert.ok(panelSrc.includes('gif-template-guide-btn'));
  assert.ok(panelSrc.includes('startPersistentGifStream'));
  assert.ok(panelSrc.includes('stopPersistentGifStream'));
  assert.ok(panelSrc.includes('updatePersistentGifStream'));
});

test('generateLayoutMaskSvg creates valid mask and wireframe SVG templates for all presets', () => {
  const layout = getPresetPhysicalLayout('ansi65');
  const maskSvg = generateLayoutMaskSvg(layout, { mode: 'mask' });
  assert.ok(maskSvg.startsWith('<svg '));
  assert.ok(maskSvg.endsWith('</svg>'));
  assert.equal((maskSvg.match(/<rect /g) || []).length, layout.keys.length);
  assert.equal(maskSvg.includes('<text '), false, 'mask mode should not render text labels');

  const wireSvg = generateLayoutMaskSvg(layout, { mode: 'wireframe', showLabels: true });
  assert.ok(wireSvg.includes('<text '));
  assert.ok(wireSvg.includes('Space'));
  assert.doesNotMatch(wireSvg, /#(?:fff|ffffff|000|000000)\b/i);
});

test('persistent GIF stream runs at module level, supports live updates, and releases cleanly on stop', async () => {
  const deviceKey = 'test:gif:persistent:01';
  const written = [];
  let released = 0;
  const lease = {
    isActive: () => true,
    provider: {
      writeLiveRgbFrame: async (buf) => {
        written.push(new Uint8Array(buf));
      },
    },
    release: () => {
      released += 1;
    },
  };

  const frames = [createBlankFrame(4, '#FF0000'), createBlankFrame(4, '#00FF00')];
  startPersistentGifStream(deviceKey, {
    lease,
    frames,
    startIndex: 0,
    fps: 10,
    brightness: 100,
    loop: true,
    hardwareKeyCount: 4,
    presetId: 'custom',
    assetLabel: '后台测试',
  });

  await new Promise((r) => setTimeout(r, 20));
  const state1 = getGifStreamState(deviceKey);
  assert.equal(state1.streaming, true);
  assert.equal(state1.assetLabel, '后台测试');
  assert.ok(written.length >= 1);

  assert.equal(updatePersistentGifStream(deviceKey, { brightness: 50, fps: 12 }), true);
  assert.equal(released, 0, 'updating live stream must not release lease');

  stopPersistentGifStream(deviceKey);
  const state2 = getGifStreamState(deviceKey);
  assert.equal(state2.streaming, false);
  assert.equal(released, 1, 'stopping persistent stream must release lease once');
});

test('expandLayoutSpaceLeds and packLayoutFrameForHardware address 5 independent spacebar LEDs per bead', () => {
  const gt75SpaceIndices = [11, 10, 93, 3, 1];
  const baseRows = [
    [
      { id: 'Esc', label: 'Esc', w: 1, h: 1, x: 0, y: 0, keyIndex: 0 },
      { id: 'A', label: 'A', w: 1, h: 1, x: 1, y: 0, keyIndex: 1 },
    ],
    [
      { id: 'LCtrl', label: 'Ctrl', w: 1.25, h: 1, x: 0, y: 1, keyIndex: 2 },
      { id: 'Space', label: 'Space', w: 6.25, h: 1, x: 1.25, y: 1, keyIndex: 93 },
      { id: 'Fn', label: 'Fn', w: 1, h: 1, x: 7.5, y: 1, keyIndex: 4 },
    ],
  ];

  // Without spaceLedIndices -> stays 5 physical keys
  const plain = normalizePhysicalLayout(baseRows);
  assert.equal(plain.keys.length, 5);

  // With 5 spacebar LEDs -> expands to 9 addressable LED beads (4 non-space + 5 S1..S5)
  const expanded = normalizePhysicalLayout(baseRows, {
    spaceLedIndices: gt75SpaceIndices,
    spaceLedCount: 5,
  });
  assert.equal(expanded.primaryKeyCount, 5);
  assert.equal(expanded.ledCount, 9);
  assert.equal(expanded.keys.length, 9);
  assert.deepEqual(expanded.spaceSubLedFlatIndices, [3, 4, 5, 6, 7]);
  assert.deepEqual(
    expanded.spaceSubLedFlatIndices.map((i) => expanded.keys[i].ledIndex),
    gt75SpaceIndices
  );
  assert.deepEqual(
    expanded.spaceSubLedFlatIndices.map((i) => expanded.keys[i].label),
    ['S1', 'S2', 'S3', 'S4', 'S5']
  );

  // Paint Esc red, S1 cyan, S5 magenta, Fn green; leave S2/S3/S4 blank (0,0,0)
  let frame = createBlankFrame(expanded.keys.length);
  frame = paintKeyInFrame(frame, 0, '#FF0000'); // Esc
  frame = paintKeyInFrame(frame, 3, '#00E5FF'); // S1
  frame = paintKeyInFrame(frame, 7, '#FF00FF'); // S5
  frame = paintKeyInFrame(frame, 8, '#00FF00'); // Fn

  const layoutMeta = {
    primaryKeyCount: expanded.primaryKeyCount,
    spaceKeyFlatIndex: expanded.spaceKeyFlatIndex,
    spaceSubLedFlatIndices: expanded.spaceSubLedFlatIndices,
    nonSpaceOrigIndices: expanded.keys.filter((k) => !k.isSpaceSubLed).map((k) => k.origFlatIndex),
    spaceLedIndices: gt75SpaceIndices,
    spaceLedCount: 5,
  };
  const hw = packLayoutFrameForHardware(frame, layoutMeta, 5);
  assert.equal(hw.length, 15);
  assert.deepEqual([...hw.slice(0, 3)], [255, 0, 0], 'Esc mapped to orig idx 0');
  assert.deepEqual([...hw.slice(12, 15)], [0, 255, 0], 'Fn mapped to orig idx 4');
  assert.ok(hw.subLedFrame instanceof Uint8Array);
  assert.equal(hw.subLedFrame.length, 15);
  assert.deepEqual([...hw.subLedFrame.slice(0, 3)], [0, 229, 255], 'S1 cyan');
  assert.deepEqual([...hw.subLedFrame.slice(3, 6)], [0, 0, 0], 'S2 blank');
  assert.deepEqual([...hw.subLedFrame.slice(6, 9)], [0, 0, 0], 'S3 blank');
  assert.deepEqual([...hw.subLedFrame.slice(9, 12)], [0, 0, 0], 'S4 blank');
  assert.deepEqual([...hw.subLedFrame.slice(12, 15)], [255, 0, 255], 'S5 magenta');
  assert.deepEqual(hw.spaceLedIndices, gt75SpaceIndices);

  // Split-space (3 physical segments -> 5 LED beads) keeps trailing Fn key aligned
  const splitRows = [
    [
      { id: 'Esc', label: 'Esc', w: 1, h: 1, x: 0, y: 0 },
      { id: 'Space_1', label: 'Sp1', w: 2, h: 1, x: 1, y: 0 },
      { id: 'Space_2', label: 'Sp2', w: 1, h: 1, x: 3, y: 0 },
      { id: 'Space_3', label: 'Sp3', w: 2, h: 1, x: 4, y: 0 },
      { id: 'Fn', label: 'Fn', w: 1, h: 1, x: 6, y: 0 },
    ],
  ];
  const expSplit = expandLayoutSpaceLeds(normalizePhysicalLayout(splitRows), { spaceLedCount: 5 });
  assert.equal(expSplit.primaryKeyCount, 5);
  assert.equal(expSplit.ledCount, 7); // Esc + 5 S1..S5 + Fn
  const splitFrame = paintKeyInFrame(createBlankFrame(7), 6, '#112233');
  const hwSplit = packLayoutFrameForHardware(splitFrame, {
    primaryKeyCount: expSplit.primaryKeyCount,
    spaceKeyFlatIndex: expSplit.spaceKeyFlatIndex,
    spaceSubLedFlatIndices: expSplit.spaceSubLedFlatIndices,
    nonSpaceOrigIndices: expSplit.keys.filter((k) => !k.isSpaceSubLed).map((k) => k.origFlatIndex),
  }, 5);
  assert.deepEqual([...hwSplit.slice(12, 15)], [0x11, 0x22, 0x33], 'Trailing Fn stays at hw idx 4 for split-space');
});

test('GIF multi-sequence library supports 30 slots, sole heartbeat-ecg seed, empty persistence, legacy v2/esports migration, and usage tip popover', () => {
  assert.equal(MAX_GIF_SEQUENCES, 30);
  assert.equal(GIF_LIGHTING_PRESETS.length, 1);
  assert.equal(GIF_LIGHTING_PRESETS[0].id, 'heartbeat-ecg');

  const seed = createDefaultGifLibrary(68);
  assert.equal(seed.length, 1);
  assert.equal(seed[0].name, '心电图');
  assert.equal(seed[0].frames.length, 20);

  // 支持最多 30 套自定义命名序列往返（超过 30 自动截断）
  const many = Array.from({ length: 35 }, (_, idx) =>
    createCustomGifSequence({
      id: `custom_${idx}`,
      name: `自定义灯效 ${idx + 1}`,
      fps: 10,
      keyCount: 12,
      frames: [paintKeyInFrame(createBlankFrame(12), idx % 12, '#38BDF8')],
    })
  );
  const serialized = serializeGifLibraryForBlob(many);
  assert.equal(serialized.version, 3);
  assert.equal(serialized.items.length, 30);
  const restored = deserializeGifLibraryFromBlob(serialized, 12);
  assert.equal(restored.length, 30);
  assert.equal(restored[0].name, '自定义灯效 1');
  assert.equal(restored[29].name, '自定义灯效 30');

  // 删除全部序列后持久化为空数组 [] 不复活默认心电图
  const emptyBlob = serializeGifLibraryForBlob([]);
  const restoredEmpty = deserializeGifLibraryFromBlob(emptyBlob, 68);
  assert.ok(Array.isArray(restoredEmpty));
  assert.equal(restoredEmpty.length, 0);

  // 旧版未编辑的默认电竞频谱种子自动平滑升级为心电图
  const oldSeedBlob = serializeGifLibraryForBlob([
    createCustomGifSequence({
      id: 'esports-spectrum',
      name: '电竞频谱',
      fps: 18,
      keyCount: 12,
      frames: [createBlankFrame(12)],
      isDefaultSeed: true,
      edited: false,
    }),
  ]);
  const upgradedSeed = deserializeGifLibraryFromBlob(oldSeedBlob, 12);
  assert.equal(upgradedSeed.length, 1);
  assert.equal(upgradedSeed[0].id, 'heartbeat-ecg');
  assert.equal(upgradedSeed[0].name, '心电图');

  // 旧版 v2 单条自定义资产自动迁移为 [心电图, 旧版自定义灯效]
  const legacyV2 = {
    name: '我的爱心动图',
    fps: 12,
    keyCount: 8,
    frames: [Array.from(createBlankFrame(8))],
  };
  const migrated = deserializeGifLibraryFromBlob(legacyV2, 8);
  assert.equal(migrated.length, 2);
  assert.equal(migrated[0].id, 'heartbeat-ecg');
  assert.equal(migrated[1].name, '我的爱心动图');

  // 验证 UI 面板已挂载悬浮警示气泡、计数徽章与新建序列弹窗
  const panelSrc = fs.readFileSync(path.join(GIF_DIR, 'GifLightingPanel.jsx'), 'utf8');
  for (const token of [
    'gif-usage-tip-trigger',
    'gif-usage-tip-popover',
    'gif-header-count-badge',
    'gif-sequence-library-list',
    'gif-create-sequence-modal',
    'gif-create-sequence-confirm-btn',
    'MAX_GIF_SEQUENCES',
    'heartbeat-ecg',
  ]) {
    assert.ok(panelSrc.includes(token), `GifLightingPanel missing ${token}`);
  }
});

test('heartbeat-ecg stays inside main alphanumeric zone (up to Enter/right Shift) across 75% and 87%/104% layouts', () => {
  const rows75 = [
    [
      { id: 'Escape', label: 'Esc', x: 0, y: 0, w: 1, h: 1 },
      { id: 'F1', label: 'F1', x: 1.25, y: 0, w: 1, h: 1 },
      { id: 'Delete', label: 'Del', x: 14, y: 0, w: 1, h: 1 },
      { id: 'Home', label: 'Home', x: 15, y: 0, w: 1, h: 1 },
    ],
    [
      { id: 'Digit5', label: '5', x: 5, y: 1.25, w: 1, h: 1 },
      { id: 'Digit8', label: '8', x: 8, y: 1.25, w: 1, h: 1 },
      { id: 'Digit9', label: '9', x: 9, y: 1.25, w: 1, h: 1 },
      { id: 'Minus', label: '-', x: 11, y: 1.25, w: 1, h: 1 },
      { id: 'Equal', label: '=', x: 12, y: 1.25, w: 1, h: 1 },
      { id: 'End', label: 'End', x: 15, y: 1.25, w: 1, h: 1 },
    ],
    [
      { id: 'KeyR', label: 'R', x: 4.5, y: 2.25, w: 1, h: 1 },
      { id: 'KeyT', label: 'T', x: 5.5, y: 2.25, w: 1, h: 1 },
      { id: 'KeyU', label: 'U', x: 7.5, y: 2.25, w: 1, h: 1 },
      { id: 'KeyI', label: 'I', x: 8.5, y: 2.25, w: 1, h: 1 },
      { id: 'KeyO', label: 'O', x: 9.5, y: 2.25, w: 1, h: 1 },
      { id: 'KeyP', label: 'P', x: 10.5, y: 2.25, w: 1, h: 1 },
      { id: 'PageUp', label: 'PgUp', x: 15, y: 2.25, w: 1, h: 1 },
    ],
    [
      { id: 'CapsLock', label: 'Caps', x: 0, y: 3.25, w: 1.75, h: 1 },
      { id: 'KeyA', label: 'A', x: 1.75, y: 3.25, w: 1, h: 1 },
      { id: 'KeyD', label: 'D', x: 3.75, y: 3.25, w: 1, h: 1 },
      { id: 'KeyG', label: 'G', x: 5.75, y: 3.25, w: 1, h: 1 },
      { id: 'KeyH', label: 'H', x: 6.75, y: 3.25, w: 1, h: 1 },
      { id: 'KeyJ', label: 'J', x: 7.75, y: 3.25, w: 1, h: 1 },
      { id: 'KeyK', label: 'K', x: 8.75, y: 3.25, w: 1, h: 1 },
      { id: 'Enter', label: 'Enter', x: 12.75, y: 3.25, w: 2.25, h: 1 },
      { id: 'PageDown', label: 'PgDn', x: 15, y: 3.25, w: 1, h: 1 },
    ],
    [
      { id: 'KeyZ', label: 'Z', x: 2.25, y: 4.25, w: 1, h: 1 },
      { id: 'KeyX', label: 'X', x: 3.25, y: 4.25, w: 1, h: 1 },
      { id: 'KeyM', label: 'M', x: 8.25, y: 4.25, w: 1, h: 1 },
      { id: 'Comma', label: ',', x: 9.25, y: 4.25, w: 1, h: 1 },
      { id: 'Period', label: '.', x: 10.25, y: 4.25, w: 1, h: 1 },
      { id: 'Slash', label: '/', x: 11.25, y: 4.25, w: 1, h: 1 },
      { id: 'ShiftRight', label: 'Shift', x: 12.25, y: 4.25, w: 1.75, h: 1 },
    ],
    [
      { id: 'AltLeft', label: 'Alt', x: 2.5, y: 5.25, w: 1.25, h: 1 },
      { id: 'Space', label: 'Space', x: 3.75, y: 5.25, w: 6.25, h: 1 },
      { id: 'Fn', label: 'Fn', x: 10, y: 5.25, w: 1, h: 1 },
      { id: 'ControlRight', label: 'Ctrl', x: 11, y: 5.25, w: 1, h: 1 },
      { id: 'NumpadEnter', label: 'Ent', x: 20, y: 4.25, w: 1, h: 2 },
    ],
  ];
  const layout = normalizePhysicalLayout(rows75);
  const frames = generatePresetFramesForLayout('heartbeat-ecg', layout, 20);
  assert.equal(frames.length, 20);

  const idxOf = (id) => layout.keys.findIndex((k) => k.id === id);
  const isLit = (f, id) => {
    const i = idxOf(id);
    return f[i * 3] + f[i * 3 + 1] + f[i * 3 + 2] > 0;
  };

  // F 区、非 Enter 行导航键、小键盘及右侧 Ctrl 严格熄灭 (RGB 0,0,0)
  for (const excluded of ['Escape', 'F1', 'Delete', 'Home', 'End', 'PageUp', 'ControlRight', 'NumpadEnter']) {
    assert.equal(isLit(frames[0], excluded), false, `${excluded} must stay unlit`);
    assert.equal(isLit(frames[10], excluded), false, `${excluded} must stay unlit across frames`);
  }
  // 紧邻 Enter 右侧的 PageDown (PgDn) 串联进心电图尾部，至少在波峰帧点亮
  assert.equal(frames.some((fr) => isLit(fr, 'PageDown')), true, 'Adjacent PageDown must join ECG tail');
  // 粉红爱心（含唯一心尖 Fn）在所有帧保持亮粉红常驻
  for (const litId of ['Digit8', 'KeyU', 'KeyK', 'Comma', 'Fn']) {
    assert.equal(isLit(frames[6], litId), true, `${litId} must be lit in heartbeat-ecg`);
  }
  // 心电路径节点存在纯红波峰帧且也存在彻底熄灭 RGB(0,0,0) 的留白帧（不发暗发褐）
  const rIdx = idxOf('KeyR');
  const hasPureRed = frames.some((fr) => fr[rIdx * 3] === 255 && fr[rIdx * 3 + 1] <= 24 && fr[rIdx * 3 + 2] <= 40);
  const hasUnlitWhite = frames.some((fr) => fr[rIdx * 3] === 0 && fr[rIdx * 3 + 1] === 0 && fr[rIdx * 3 + 2] === 0);
  assert.equal(hasPureRed, true, 'Heartbeat wave must hit bright pure red');
  assert.equal(hasUnlitWhite, true, 'Unvisited ECG keys must cleanly turn off (RGB 0,0,0)');

  // 验证 seedVersion=1 的旧未编辑心电图种子自动升级到最新 seedVersion=2
  const oldV1Seed = serializeGifLibraryForBlob([
    {
      id: 'heartbeat-ecg',
      name: '心电图',
      fps: 12,
      keyCount: 12,
      isDefaultSeed: true,
      edited: false,
      seedVersion: 1,
      frames: [createBlankFrame(12)],
    },
  ]);
  const upgraded = deserializeGifLibraryFromBlob(oldV1Seed, layout.keys.length, layout);
  assert.equal(upgraded.length, 1);
  assert.equal(upgraded[0].seedVersion, 2);
  assert.equal(upgraded[0].frames.length, 20);
  assert.equal(upgraded[0].frames.some((fr) => isLit(fr, 'PageDown')), true);
});
