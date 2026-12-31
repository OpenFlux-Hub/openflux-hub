/**
 * Pure policy helpers for OpenFlux Hub native overlay notifications and silent auto-start.
 * Shared between Electron main process, notification overlay manager, and unit tests.
 */

const DEFAULT_LOCK_KEY_FILTER = Object.freeze({
  CapsLock: true,
  NumLock: true,
  ScrollLock: true,
});

function normalizeLockKeyFilter(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_LOCK_KEY_FILTER };
  }
  return {
    CapsLock: raw.CapsLock !== undefined ? Boolean(raw.CapsLock) : true,
    NumLock: raw.NumLock !== undefined ? Boolean(raw.NumLock) : true,
    ScrollLock: raw.ScrollLock !== undefined ? Boolean(raw.ScrollLock) : true,
  };
}

function shouldEmitLockKey(key, notifyLockKeys, lockKeyFilter) {
  if (!notifyLockKeys) return false;
  const filter = normalizeLockKeyFilter(lockKeyFilter);
  if (key === 'CapsLock') return filter.CapsLock;
  if (key === 'NumLock') return filter.NumLock;
  if (key === 'ScrollLock') return filter.ScrollLock;
  return true;
}

/**
 * Decide whether the custom HUD overlay is safe to display.
 *
 * Rules:
 * 1. If OpenFlux Hub main window is currently focused (e.g. user testing or switching in-app),
 *    always allow showing the overlay.
 * 2. If Windows reports Direct3D Exclusive Fullscreen (QUNS_RUNNING_D3D_FULL_SCREEN = 3) OR
 *    a non-native display resolution switch (e.g. 4:3 stretched 1280x960 on a 16:9 monitor),
 *    ALWAYS suppress the overlay — never create/show a topmost HWND that could kick the game
 *    back to 16:9 desktop.
 * 3. If muteAllFullscreen is enabled (fullscreenAvoidance === 'all') and borderless fullscreen
 *    is active, also suppress the overlay for distraction-free gaming.
 */
function evaluateFullscreenOverlayDecision({
  fullscreenState = null,
  mainWindowFocused = false,
  fullscreenAvoidance = 'exclusive', // 'exclusive' | 'all'
} = {}) {
  if (mainWindowFocused) {
    return { allow: true, reason: 'app_focused' };
  }
  if (!fullscreenState || typeof fullscreenState !== 'object') {
    return { allow: true, reason: 'no_state' };
  }

  const quns = Number(fullscreenState.quns ?? 5);
  const isExclusive = Boolean(fullscreenState.exclusive) || quns === 3;
  const isNonNativeFullscreen =
    Boolean(fullscreenState.nonNative) &&
    (Boolean(fullscreenState.borderless) || quns === 2 || quns === 4);

  if (isExclusive || isNonNativeFullscreen) {
    return { allow: false, reason: 'exclusive_fullscreen' };
  }

  const muteBorderless = fullscreenAvoidance === 'all';
  if (muteBorderless && (Boolean(fullscreenState.borderless) || quns === 4)) {
    return { allow: false, reason: 'borderless_fullscreen' };
  }

  return { allow: true, reason: 'safe_overlay' };
}

/**
 * Determine whether the app should start hidden in the system tray without showing mainWindow.
 */
function shouldStartMinimizedToTray(argv = [], settings = {}) {
  const args = Array.isArray(argv) ? argv : [];
  if (args.includes('--minimize-to-tray') || args.includes('--hidden')) {
    return true;
  }
  const isAutoStart = args.includes('--autostart');
  return Boolean(isAutoStart && settings?.launchMinimizeToTray);
}

/**
 * Build Windows login item args for app.setLoginItemSettings.
 */
function buildAutoLaunchArgs(minimizeToTray = false) {
  const args = ['--autostart'];
  if (minimizeToTray) {
    args.push('--minimize-to-tray');
  }
  return args;
}

/**
 * Determine whether the app was launched in Safe Mode (`--safe-mode`).
 */
function shouldStartInSafeMode(argv = []) {
  const args = Array.isArray(argv) ? argv : [];
  return args.some((item) => typeof item === 'string' && item.trim().toLowerCase() === '--safe-mode');
}

/**
 * Build relaunch arguments for entering or leaving Safe Mode.
 * Strips conflicting tray/hidden/autostart flags so the user always sees the window.
 */
function buildSafeModeRelaunchArgs(argv = [], enableSafeMode = true) {
  const raw = Array.isArray(argv) ? argv.slice(1) : [];
  const filtered = raw.filter((item) => {
    if (typeof item !== 'string') return false;
    const norm = item.trim().toLowerCase();
    return (
      norm !== '--safe-mode' &&
      norm !== '--minimize-to-tray' &&
      norm !== '--hidden' &&
      norm !== '--autostart'
    );
  });
  if (enableSafeMode) {
    filtered.push('--safe-mode');
  }
  return filtered;
}

module.exports = {
  DEFAULT_LOCK_KEY_FILTER,
  normalizeLockKeyFilter,
  shouldEmitLockKey,
  evaluateFullscreenOverlayDecision,
  shouldStartMinimizedToTray,
  buildAutoLaunchArgs,
  shouldStartInSafeMode,
  buildSafeModeRelaunchArgs,
};
