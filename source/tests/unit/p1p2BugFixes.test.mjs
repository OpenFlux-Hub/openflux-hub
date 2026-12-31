import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('matchesModelKeyword uses digit boundaries for numeric model keywords', async () => {
  const { matchesModelKeyword } = await import('../../src/services/keyboardService.js');

  assert.equal(matchesModelKeyword('Mars75 HE', '75'), true);
  assert.equal(matchesModelKeyword('NearLink 75 Pro', '75'), true);
  assert.equal(matchesModelKeyword('MK60 Magnetic', '60'), true);
  assert.equal(matchesModelKeyword('NearLink_104', '104'), true);
  assert.equal(matchesModelKeyword('EWEADN ES68', 'ES68'), true);

  // Must NOT falsely match larger numbers or unrelated peripherals
  assert.equal(matchesModelKeyword('Logitech G750', '75'), false);
  assert.equal(matchesModelKeyword('Gaming Mouse 6000', '60'), false);
  assert.equal(matchesModelKeyword('Headset PRO 870', '87'), false);
  assert.equal(matchesModelKeyword('Sensor 1040', '104'), false);
  assert.equal(matchesModelKeyword('Model 610', '61'), false);
});

test('keyboardService.findWinKeyCoordinate returns null instead of blind {row:5,col:1} fallback and setWinLock refuses to write', async () => {
  const { keyboardService } = await import('../../src/services/keyboardService.js');

  const prevState = {
    sdk: keyboardService.sdk,
    connected: keyboardService.connected,
    deviceProfile: keyboardService.deviceProfile,
    _cachedWinKeyPos: keyboardService._cachedWinKeyPos,
    _winLockState: keyboardService._winLockState,
    _isHardwareWinLock: keyboardService._isHardwareWinLock,
  };

  let setKeycodeCalls = 0;
  try {
    keyboardService.connected = true;
    keyboardService.deviceProfile = { id: 'UNKNOWN_NO_WIN', layout: 'CUSTOM_EMPTY', customLayout: [[{ id: 'KeyA', row: 0, col: 0 }]] };
    keyboardService._cachedWinKeyPos = null;
    keyboardService._winLockState = false;
    keyboardService._isHardwareWinLock = false;
    keyboardService.sdk = {
      keyController: {
        getKeyLayout: async () => ({ keyboardLayout: [0x04, 0x05] }),
        getDefaultKeyLayout: async () => ({ keyCodes: [0x04, 0x05] }),
        setKeyCode: async () => {
          setKeycodeCalls += 1;
          return true;
        },
      },
      GFSParamSave: async () => true,
    };

    const pos = await keyboardService.findWinKeyCoordinate();
    assert.equal(pos, null, 'Must not fabricate hardcoded {row:5,col:1} when Win key is absent');

    const lockRes = await keyboardService.setWinLock(true);
    assert.equal(lockRes.success, false);
    assert.equal(setKeycodeCalls, 0, 'Must not write 0x0000 to an unverified coordinate');
    assert.equal(keyboardService._winLockState, false, 'Must roll back _winLockState on failure');
  } finally {
    Object.assign(keyboardService, prevState);
  }
});

test('keyboardService.setBoardConfigName does not trigger redundant GFSParamSave("Layout")', async () => {
  const { keyboardService } = await import('../../src/services/keyboardService.js');

  const prevState = {
    sdk: keyboardService.sdk,
    connected: keyboardService.connected,
  };

  let setConfigCalls = 0;
  let layoutSaveCalls = 0;
  try {
    keyboardService.connected = true;
    keyboardService.sdk = {
      setConfigName: async () => {
        setConfigCalls += 1;
        return { ok: true };
      },
      GFSParamSave: async (section) => {
        if (section === 'Layout') layoutSaveCalls += 1;
        return true;
      },
    };

    const ok = await keyboardService.setBoardConfigName(0, 'FPS');
    assert.equal(ok, true);
    assert.equal(setConfigCalls, 1);
    assert.equal(layoutSaveCalls, 0, 'Renaming a slot must not erase/rewrite full Layout flash');
  } finally {
    Object.assign(keyboardService, prevState);
  }
});

test('firmwareService refuses to query with missing VID/PID instead of silently defaulting to ES68', async () => {
  const { checkKeyboardFirmwareUpdate } = await import('../../src/services/firmwareService.js');

  const resMissing = await checkKeyboardFirmwareUpdate({
    vendorId: null,
    productId: null,
    boardId: '1',
    currentFirmwareVersion: '1.0.0',
  });
  assert.equal(resMissing.success, false);
  assert.equal(resMissing.hasUpdate, false);
  assert.match(resMissing.message, /VID\/PID/);
});

test('OTA updaterService avoids CURRENT_APP_VERSION fallback and unsubscribes progress listener; main.js waits for fileStream finish', () => {
  const updaterSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/services/updaterService.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/main.js'), 'utf8');

  assert.equal(
    updaterSrc.includes('releases/download/v${CURRENT_APP_VERSION}'),
    false,
    'updaterService must never build OTA download URL from local CURRENT_APP_VERSION'
  );
  assert.match(updaterSrc, /unsubscribeProgress\s*=\s*window\.electronAPI\.onDownloadProgress/);
  assert.match(updaterSrc, /finally\s*\{[\s\S]*?unsubscribeProgress\(\)/);

  assert.match(mainSrc, /fileStream\.on\('finish'/);
  assert.match(mainSrc, /AstraFlux-HUB_Setup_/);
  assert.match(mainSrc, /new URL\(res\.headers\.location,\s*parsedUrl\)/);
});

test('CalibrationModal provides blurred spotlight, FLIP fly-to-header animation, and preview-only escape hatch', () => {
  const calSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/CalibrationModal.jsx'), 'utf8');

  assert.match(calSrc, /data-testid="calibration-spotlight-overlay"/);
  assert.match(calSrc, /data-testid="calibration-spotlight-toggle"/);
  assert.match(calSrc, /data-testid="calibration-spotlight-preview-btn"/);
  assert.match(calSrc, /handleEnableCalibrationFromSpotlight/);
  assert.match(calSrc, /toggleFlyState/);
  assert.match(calSrc, /blur-\[10px\]/);

  // Guard against React Error #310: no hooks may appear after early `if (!shouldRender) return null;`
  const earlyReturnIdx = calSrc.indexOf('if (!shouldRender) return null;');
  assert.ok(earlyReturnIdx > 0, 'CalibrationModal must have early shouldRender guard');
  const afterEarlyReturn = calSrc.slice(earlyReturnIdx);
  assert.equal(
    /\buse(State|Effect|Callback|Memo|Ref)\s*\(/.test(afterEarlyReturn),
    false,
    'No React hooks may be called after `if (!shouldRender) return null;` (prevents React error #310)'
  );
});

test('PerformanceTab & keyboardService apply hidden 0.10mm deadzone floor on hardware writes without altering UI deadzone', async () => {
  const { keyboardService } = await import('../../src/services/keyboardService.js');
  const perfSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/PerformanceTab.jsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');

  assert.match(appSrc, /const handleApplyStabilityDeadzone\s*=\s*async/);
  assert.match(appSrc, /STABILITY_HIDDEN_FLOOR\s*=\s*0\.10/);
  assert.match(appSrc, /keyboardService\.setHiddenDeadzoneFloor/);
  assert.match(appSrc, /onApplyStabilityDeadzone=\{handleApplyStabilityDeadzone\}/);

  assert.match(perfSrc, /keyboardService\.subscribe/);
  assert.match(perfSrc, /loadedPrefsDeviceRef/);
  assert.match(perfSrc, /skipNextSleepWriteRef/);
  assert.match(perfSrc, /onApplyStabilityDeadzone\(val\)/);

  const prev = {
    sdk: keyboardService.sdk,
    connected: keyboardService.connected,
    floor: keyboardService.getHiddenDeadzoneFloor(),
  };
  const sentPayloads = [];
  try {
    keyboardService.connected = true;
    keyboardService.sdk = {
      getPerformance: async () => ({
        normalPress: 0.4,
        rtFirstTouch: 0.4,
        rtPress: 0.01,
        rtRelease: 0.01,
        pressDeadStroke: 0,
        releaseDeadStroke: 0,
        mode: 1,
        calibrate: 1,
      }),
      setPerformance: async (payload) => {
        sentPayloads.push(payload);
        return true;
      },
      GFSParamSave: async () => true,
    };

    // Stability mode ON: logical 0.00mm is elevated to 0.10mm on hardware wire; logical 0.25mm is preserved
    keyboardService.setHiddenDeadzoneFloor(0.10);
    await keyboardService.writePerformanceBatch([
      { row: 0, col: 0, overrides: { pressDeadStroke: 0, releaseDeadStroke: 0 } },
      { row: 0, col: 1, overrides: { pressDeadStroke: 0.25, releaseDeadStroke: 0.25 } },
    ]);
    assert.equal(sentPayloads[0].pressDeadStroke, 0.1);
    assert.equal(sentPayloads[0].releaseDeadStroke, 0.1);
    assert.equal(sentPayloads[1].pressDeadStroke, 0.25);
    assert.equal(sentPayloads[1].releaseDeadStroke, 0.25);

    // Stability mode OFF: logical 0.00mm is written directly as 0.00mm
    keyboardService.setHiddenDeadzoneFloor(0);
    await keyboardService.writePerformanceBatch([
      { row: 0, col: 0, overrides: { pressDeadStroke: 0, releaseDeadStroke: 0 } },
    ]);
    assert.equal(sentPayloads[2].pressDeadStroke, 0);
    assert.equal(sentPayloads[2].releaseDeadStroke, 0);
  } finally {
    keyboardService.sdk = prev.sdk;
    keyboardService.connected = prev.connected;
    keyboardService.setHiddenDeadzoneFloor(prev.floor);
  }
});

test('All three locales remain 100% key-aligned after calibration & stability updates', async () => {
  const flatten = (obj, prefix = '') => {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v, p));
      else out[p] = v;
    }
    return out;
  };
  const zh = flatten((await import('../../src/i18n/locales/zh-CN.js')).default);
  const en = flatten((await import('../../src/i18n/locales/en-US.js')).default);
  const ja = flatten((await import('../../src/i18n/locales/ja-JP.js')).default);

  for (const k of Object.keys(zh)) {
    assert.ok(k in en, `Missing key in en-US: ${k}`);
    assert.ok(k in ja, `Missing key in ja-JP: ${k}`);
  }
});
