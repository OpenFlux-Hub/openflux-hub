import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildSafePolygon,
  computeConvexHull,
  createSafeHoverGuard,
  isPointInPolygon,
  isPointInRect,
  isPointInSafeCorridor,
} from '../../src/utils/safePolygon.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');

test('isPointInRect respects buffer expansion', () => {
  const rect = { left: 100, right: 120, top: 200, bottom: 220 };
  assert.equal(isPointInRect({ x: 110, y: 210 }, rect, 0), true);
  assert.equal(isPointInRect({ x: 95, y: 210 }, rect, 0), false);
  assert.equal(isPointInRect({ x: 95, y: 210 }, rect, 8), true);
  assert.equal(isPointInRect({ x: 91, y: 210 }, rect, 8), false);
});

test('buildSafePolygon covers Safe Triangle above RT stability info button (top placement)', () => {
  // 模拟用户截图场景：i 按钮在下方 (260, 560)，296px 宽悬浮窗在正上方 y: 310..552, x: 160..456
  const exitPoint = { x: 260, y: 556 };
  const panelRect = { left: 160, right: 456, top: 310, bottom: 552 };
  const poly = buildSafePolygon(exitPoint, panelRect, 8);

  assert.ok(poly.length >= 4, 'convex hull should have at least 4 vertices');
  // 鼠标斜向右上方移动穿过安全三角走廊 -> 必须判定在内
  assert.equal(isPointInPolygon({ x: 320, y: 550 }, poly), true);
  assert.equal(isPointInPolygon({ x: 200, y: 550 }, poly), true);
  // 鼠标留在悬浮窗内部 -> 必须判定在内
  assert.equal(isPointInPolygon({ x: 300, y: 420 }, poly), true);
  // 鼠标向正下方远离悬浮窗 -> 必须判定在外
  assert.equal(isPointInPolygon({ x: 260, y: 590 }, poly), false);
  // 鼠标横向偏离悬浮窗很远 -> 必须判定在外
  assert.equal(isPointInPolygon({ x: 520, y: 560 }, poly), false);
});

test('buildSafePolygon covers diagonal corridor to right-side sidebar profile popover', () => {
  // 侧边栏按钮在左侧，320x360 悬浮窗在右侧 x: 220..540, y: 200..560
  const exitPoint = { x: 210, y: 500 };
  const panelRect = { left: 220, right: 540, top: 200, bottom: 560 };
  const poly = buildSafePolygon(exitPoint, panelRect, 10);

  // 斜向移动去点击最顶部的 #1 槽位（穿过侧边栏与悬浮窗之间的斜向安全三角）
  assert.equal(isPointInPolygon({ x: 216, y: 360 }, poly), true);
  // 向上离开侧边栏但远离右侧悬浮窗
  assert.equal(isPointInPolygon({ x: 120, y: 300 }, poly), false);
  // 向下远离悬浮窗底部
  assert.equal(isPointInPolygon({ x: 210, y: 610 }, poly), false);
});

test('isPointInSafeCorridor recognizes trigger hitSlop, panel, and triangle', () => {
  const triggerRect = { left: 250, right: 270, top: 560, bottom: 580 };
  const panelRect = { left: 160, right: 456, top: 310, bottom: 552 };
  const exitPoint = { x: 260, y: 554 };

  // 触发器外扩 8px 热区内
  assert.equal(
    isPointInSafeCorridor({ point: { x: 245, y: 570 }, exitPoint, triggerRect, panelRect, hitSlop: 8 }),
    true
  );
  // 完全远离区域
  assert.equal(
    isPointInSafeCorridor({ point: { x: 260, y: 620 }, exitPoint, triggerRect, panelRect, hitSlop: 8 }),
    false
  );
});

test('computeConvexHull handles degenerate small point sets cleanly', () => {
  assert.deepEqual(computeConvexHull([]), []);
  assert.deepEqual(computeConvexHull([{ x: 1, y: 2 }]), [{ x: 1, y: 2 }]);
});

function withMockWindow(fn) {
  const prevWindow = globalThis.window;
  const listeners = new Map();
  globalThis.window = {
    addEventListener(type, cb) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(cb);
    },
    removeEventListener(type, cb) {
      listeners.get(type)?.delete(cb);
    },
    dispatchPointerMove(x, y) {
      const ev = { clientX: x, clientY: y };
      for (const cb of listeners.get('pointermove') || []) {
        cb(ev);
      }
    },
  };
  return Promise.resolve()
    .then(() => fn(globalThis.window))
    .finally(() => {
      if (prevWindow === undefined) delete globalThis.window;
      else globalThis.window = prevWindow;
    });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('createSafeHoverGuard keeps popover open inside Safe Triangle until safeDwellMs expires', async () => {
  await withMockWindow(async (win) => {
    let closed = 0;
    const triggerRect = { left: 250, right: 270, top: 560, bottom: 580 };
    const panelRect = { left: 160, right: 456, top: 310, bottom: 520 };

    const cancel = createSafeHoverGuard({
      exitPoint: { x: 260, y: 554 },
      getOriginRect: () => triggerRect,
      getTargetRect: () => panelRect,
      originHitSlop: 8,
      targetHitSlop: 0,
      buffer: 10,
      safeDwellMs: 140,
      outsideGraceMs: 35,
      onClose: () => {
        closed += 1;
      },
    });

    // 鼠标在安全三角内轻微移动但尚未进入浮窗 -> 超过 outsideGraceMs(35ms) 仍不关闭
    win.dispatchPointerMove(280, 535);
    await wait(65);
    assert.equal(closed, 0, 'should stay open while inside Safe Triangle under safeDwellMs');

    // 继续停在安全三角内超过 safeDwellMs(140ms) -> 自动关闭
    await wait(110);
    assert.equal(closed, 1, 'should auto-close after dwelling in Safe Triangle longer than safeDwellMs');
    cancel();
  });
});

test('createSafeHoverGuard cancels close permanently when cursor enters target panel', async () => {
  await withMockWindow(async (win) => {
    let closed = 0;
    const triggerRect = { left: 250, right: 270, top: 560, bottom: 580 };
    const panelRect = { left: 160, right: 456, top: 310, bottom: 520 };

    const cancel = createSafeHoverGuard({
      exitPoint: { x: 260, y: 554 },
      getOriginRect: () => triggerRect,
      getTargetRect: () => panelRect,
      originHitSlop: 8,
      targetHitSlop: 0,
      buffer: 10,
      safeDwellMs: 90,
      outsideGraceMs: 30,
      onClose: () => {
        closed += 1;
      },
    });

    // 先经安全三角，再进入目标悬浮窗本体
    win.dispatchPointerMove(280, 535);
    await wait(20);
    win.dispatchPointerMove(280, 450);
    await wait(130);
    assert.equal(closed, 0, 'should remain open once pointer enters target panel');
    cancel();
  });
});

test('createSafeHoverGuard closes promptly after outsideGraceMs when leaving Safe Triangle', async () => {
  await withMockWindow(async (win) => {
    let closed = 0;
    const triggerRect = { left: 250, right: 270, top: 560, bottom: 580 };
    const panelRect = { left: 160, right: 456, top: 310, bottom: 520 };

    const cancel = createSafeHoverGuard({
      exitPoint: { x: 260, y: 554 },
      getOriginRect: () => triggerRect,
      getTargetRect: () => panelRect,
      originHitSlop: 8,
      targetHitSlop: 0,
      buffer: 10,
      safeDwellMs: 400,
      outsideGraceMs: 40,
      onClose: () => {
        closed += 1;
      },
    });

    // 直接向下远离悬浮窗（位于安全三角外）
    win.dispatchPointerMove(260, 650);
    await wait(90);
    assert.equal(closed, 1, 'should close promptly via outsideGraceMs instead of waiting safeDwellMs');
    cancel();
  });
});

test('createSafeHoverGuard does not permanently disarm when cursor parks in outer buffer', async () => {
  await withMockWindow(async (win) => {
    let closed = 0;
    const triggerRect = { left: 250, right: 270, top: 560, bottom: 580 };
    const panelRect = { left: 160, right: 456, top: 310, bottom: 520 };

    const cancel = createSafeHoverGuard({
      exitPoint: { x: 260, y: 554 },
      getOriginRect: () => triggerRect,
      getTargetRect: () => panelRect,
      originHitSlop: 0,
      targetHitSlop: 0,
      buffer: 10,
      safeDwellMs: 110,
      outsideGraceMs: 35,
      onClose: () => {
        closed += 1;
      },
    });

    // 停在面板外侧 5px 的空白缓冲带（不在 panelRect 本体里）-> 超过 safeDwellMs 后仍须自动关闭，不能卡死常亮
    win.dispatchPointerMove(280, 525);
    await wait(150);
    assert.equal(closed, 1, 'parking in buffer outside targetRect must still auto-close after safeDwellMs');
    cancel();
  });
});

test('FloatingTooltip, App sidebar popover, AdvancedTab popover, and KeybindsTab wire hitSlop & Safe Triangle', () => {
  const floatingSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/FloatingTooltip.jsx'), 'utf8');
  assert.match(floatingSrc, /createSafeHoverGuard/);
  assert.match(floatingSrc, /hitSlop\s*=\s*8/);
  assert.match(floatingSrc, /data-tooltip-hitslop/);
  assert.match(floatingSrc, /handleTriggerMouseLeave/);
  assert.match(floatingSrc, /handlePanelMouseLeave/);
  assert.match(floatingSrc, /ev\.key === 'Escape'/);

  const keybindsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/KeybindsTab.jsx'), 'utf8');
  assert.match(keybindsSrc, /hitSlop=\{0\}/, 'dense keycap grid should disable hitSlop to avoid neighbor overlap');

  const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
  assert.match(appSrc, /createSafeHoverGuard/);
  assert.match(appSrc, /profilePopoverRef/);
  assert.match(appSrc, /handleProfilePopoverMouseLeave/);

  const advSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/AdvancedTab.jsx'), 'utf8');
  assert.match(advSrc, /createSafeHoverGuard/);
  assert.match(advSrc, /principlePopoverRef/);
});
