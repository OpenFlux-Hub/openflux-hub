import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  evaluateFullscreenOverlayDecision,
  shouldEmitLockKey,
  shouldStartMinimizedToTray,
  buildAutoLaunchArgs,
  normalizeLockKeyFilter,
} = require('../../electron/notificationPolicy.js');

test('exclusive DirectX fullscreen (QUNS=3) and 4:3 stretched non-native display ALWAYS suppress overlay', () => {
  const d3dFse = evaluateFullscreenOverlayDecision({
    fullscreenState: { quns: 3, exclusive: true, borderless: false, nonNative: false },
    mainWindowFocused: false,
    fullscreenAvoidance: 'exclusive',
  });
  assert.equal(d3dFse.allow, false);
  assert.equal(d3dFse.reason, 'exclusive_fullscreen');

  const stretched43 = evaluateFullscreenOverlayDecision({
    fullscreenState: {
      quns: 2,
      exclusive: false,
      borderless: true,
      nonNative: true,
      w: 1280,
      h: 960,
      nativeW: 1920,
      nativeH: 1080,
    },
    mainWindowFocused: false,
    fullscreenAvoidance: 'exclusive',
  });
  assert.equal(stretched43.allow, false);
  assert.equal(stretched43.reason, 'exclusive_fullscreen');
});

test('borderless fullscreen allows focusless overlay in exclusive mode and suppresses in all mode', () => {
  const borderlessState = {
    quns: 2,
    exclusive: false,
    borderless: true,
    nonNative: false,
    w: 1920,
    h: 1080,
    nativeW: 1920,
    nativeH: 1080,
  };

  const allowBorderless = evaluateFullscreenOverlayDecision({
    fullscreenState: borderlessState,
    mainWindowFocused: false,
    fullscreenAvoidance: 'exclusive',
  });
  assert.equal(allowBorderless.allow, true);

  const muteBorderless = evaluateFullscreenOverlayDecision({
    fullscreenState: borderlessState,
    mainWindowFocused: false,
    fullscreenAvoidance: 'all',
  });
  assert.equal(muteBorderless.allow, false);
  assert.equal(muteBorderless.reason, 'borderless_fullscreen');

  // Windows 10/11 desktop false-positive guard: QUNS_BUSY (2) with borderless: false MUST NOT suppress notifications
  const desktopQunsBusy = evaluateFullscreenOverlayDecision({
    fullscreenState: {
      quns: 2,
      exclusive: false,
      borderless: false,
      nonNative: false,
      w: 1920,
      h: 1080,
      nativeW: 1920,
      nativeH: 1080,
    },
    mainWindowFocused: false,
    fullscreenAvoidance: 'all',
  });
  assert.equal(desktopQunsBusy.allow, true);
});

test('app-focused state always allows overlay previews even when QUNS=2', () => {
  const focused = evaluateFullscreenOverlayDecision({
    fullscreenState: { quns: 2, exclusive: false, borderless: true, nonNative: false },
    mainWindowFocused: true,
    fullscreenAvoidance: 'all',
  });
  assert.equal(focused.allow, true);
  assert.equal(focused.reason, 'app_focused');
});

test('per-key lock filter respects CapsLock / NumLock / ScrollLock checkboxes', () => {
  const filter = normalizeLockKeyFilter({ CapsLock: true, NumLock: false, ScrollLock: true });
  assert.equal(shouldEmitLockKey('CapsLock', true, filter), true);
  assert.equal(shouldEmitLockKey('NumLock', true, filter), false);
  assert.equal(shouldEmitLockKey('ScrollLock', true, filter), true);
  assert.equal(shouldEmitLockKey('CapsLock', false, filter), false);
});

test('auto-start minimize-to-tray argv and login item args work cleanly', () => {
  assert.equal(shouldStartMinimizedToTray(['app.exe', '--autostart', '--minimize-to-tray'], {}), true);
  assert.equal(shouldStartMinimizedToTray(['app.exe', '--hidden'], {}), true);
  assert.equal(shouldStartMinimizedToTray(['app.exe', '--autostart'], { launchMinimizeToTray: true }), true);
  assert.equal(shouldStartMinimizedToTray(['app.exe', '--autostart'], { launchMinimizeToTray: false }), false);
  assert.equal(shouldStartMinimizedToTray(['app.exe'], { launchMinimizeToTray: true }), false);

  assert.deepEqual(buildAutoLaunchArgs(false), ['--autostart']);
  assert.deepEqual(buildAutoLaunchArgs(true), ['--autostart', '--minimize-to-tray']);
});
