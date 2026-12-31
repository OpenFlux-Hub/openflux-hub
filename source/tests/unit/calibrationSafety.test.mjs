import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { keyboardService } from '../../src/services/keyboardService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function resetMockKeyboardService(sdkMock) {
  keyboardService.sdk = sdkMock;
  keyboardService.connected = true;
  keyboardService.device = { opened: true, vendorId: 0x1ca6, productId: 0x3009, close: async () => {} };
  keyboardService._disconnectEpoch = 1;
  keyboardService._calibrationActive = false;
  keyboardService._calibrationEnding = false;
  keyboardService._calibrationEndingPromise = null;
  keyboardService._calibrationTransitioning = false;
}

function loadMainHidPolicy() {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
  const startIdx = mainSrc.indexOf('const EXCLUDED_VIDS =');
  const endIdx = mainSrc.indexOf('let cachedScannedHidDevices = [];');
  assert.ok(startIdx > 0 && endIdx > startIdx, 'Expected HID policy block in electron/main.js');

  const snippet = mainSrc.slice(startIdx, endIdx);
  let capturedPermHandler = null;
  const ctx = {
    mainWindow: {
      webContents: {
        session: {
          setPermissionCheckHandler: () => {},
          setDevicePermissionHandler: (fn) => {
            capturedPermHandler = fn;
          },
        },
      },
    },
  };
  vm.runInNewContext(
    `${snippet}\nthis.__exported = { selectSparklinkHidDevice, isMouseOrNonKeyboardHid };`,
    ctx
  );
  return {
    selectSparklinkHidDevice: ctx.__exported.selectSparklinkHidDevice,
    isMouseOrNonKeyboardHid: ctx.__exported.isMouseOrNonKeyboardHid,
    checkDevicePerm: capturedPermHandler,
  };
}

test('keyboardService.js hygiene: single getRoute method and zero dead _sendRawReportNoWait', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/services/keyboardService.js'), 'utf8');
  const getRouteDecls = src.match(/^\s*async\s+getRoute\s*\(/gm) || [];
  assert.equal(getRouteDecls.length, 1, `Expected exactly 1 getRoute method declaration, found ${getRouteDecls.length}`);
  assert.equal(src.includes('_sendRawReportNoWait'), false, '_sendRawReportNoWait dead code must be removed');
});

test('App.jsx & CalibrationModal.jsx hygiene: legacy 2s blind handleCalibrate removed and emergency exit control exists', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
  assert.equal(/\bhandleCalibrate\b/.test(appSrc), false, 'Legacy blind 2s handleCalibrate must be removed from App.jsx');
  assert.equal(/\bisCalibrating\b/.test(appSrc), false, 'Unused isCalibrating state must be removed from App.jsx');

  const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/CalibrationModal.jsx'), 'utf8');
  assert.ok(modalSrc.includes('calibration-emergency-exit-btn'), 'CalibrationModal must expose emergency exit button testid');
  assert.ok(modalSrc.includes('紧急退出校准 / 恢复按键输入'), 'CalibrationModal must render clear Chinese fallback label');
  assert.ok(modalSrc.includes('hwCalibrationReady'), 'CalibrationModal must gate ADC polling behind hwCalibrationReady');
  assert.ok(modalSrc.includes("addEventListener('pagehide'"), 'CalibrationModal must handle pagehide alongside beforeunload');
});

test('startCalibration rolls back MCU via calibrationEnd when calibrationStart times out or rejects', async () => {
  const calls = [];
  const sdkMock = {
    calibrationStart: () => new Promise(() => {}), // hangs forever -> triggers HID_TIMEOUT
    calibrationEnd: async () => {
      calls.push('calibrationEnd');
      return true;
    },
    GFSParamSave: async (zone) => {
      calls.push(`GFSParamSave:${zone}`);
    },
  };
  resetMockKeyboardService(sdkMock);
  // Speed up timeout for unit test without waiting 1.8s
  const origTimeout = keyboardService._callWithTimeout.bind(keyboardService);
  keyboardService._callWithTimeout = (p, ms) => origTimeout(p, Math.min(ms, 25));

  try {
    const ok = await keyboardService.startCalibration();
    assert.equal(ok, false);
    assert.equal(keyboardService._calibrationActive, false);
    assert.ok(calls.includes('calibrationEnd'), 'Timed-out startCalibration must send calibrationEnd rollback');
    assert.equal(calls.some((c) => c.startsWith('GFSParamSave')), false, 'Rollback must never call GFSParamSave');
  } finally {
    keyboardService._callWithTimeout = origTimeout;
  }
});

test('finishCalibration coalesces concurrent callers, retries once on failure, and supports v1/v2 exit fallbacks', async () => {
  let endCalls = 0;
  let v1Calls = 0;
  const sdkMock = {
    calibrationEnd: async () => {
      endCalls += 1;
      if (endCalls === 1) throw new Error('TRANSIENT_IO');
      return true;
    },
    globalSettingController: {
      GFSCalibration: async (mode) => {
        if (mode === 'Close') {
          v1Calls += 1;
          return true;
        }
        return false;
      },
    },
  };
  resetMockKeyboardService(sdkMock);
  keyboardService._calibrationActive = true;

  const [r1, r2] = await Promise.all([
    keyboardService.finishCalibration(),
    keyboardService.finishCalibration(),
  ]);
  assert.equal(r1, true);
  assert.equal(r2, true);
  assert.equal(endCalls, 1, 'Transient non-timeout failure should fall back immediately without hanging');
  assert.equal(v1Calls, 1, 'GFSCalibration("Close") fallback should succeed cleanly');
  assert.equal(keyboardService._calibrationActive, false);

  // Also test v1 stopCalibration fallback when calibrationEnd is absent
  let v1StopCount = 0;
  resetMockKeyboardService({
    stopCalibration: async () => {
      v1StopCount += 1;
      return true;
    },
  });
  keyboardService._calibrationActive = true;
  const v1Res = await keyboardService.forceExitCalibration();
  assert.equal(v1Res, true);
  assert.equal(v1StopCount, 1);
});

test('getADCSample / getRoute / getKeyStatus yield null during calibration transition/ending', async () => {
  let adcInvoked = 0;
  resetMockKeyboardService({
    getADC: async () => {
      adcInvoked += 1;
      return { data: [2700] };
    },
    getRoute: async () => ({ data: [0] }),
    getKeyStatus: async () => ({ data: [0] }),
  });

  keyboardService._calibrationTransitioning = true;
  assert.equal(await keyboardService.getADCSample(0), null);
  assert.equal(await keyboardService.getRoute(0), null);
  assert.equal(await keyboardService.getKeyStatus(0), null);
  assert.equal(adcInvoked, 0);

  keyboardService._calibrationTransitioning = false;
  const sample = await keyboardService.getADCSample(0);
  assert.deepEqual(sample, { data: [2700] });
  assert.equal(adcInvoked, 1);
});

test('electron/main.js selectSparklinkHidDevice & permission handler reject 0xff00 gaming mice and prioritize SparkLink 0xFFB0 keyboards', () => {
  const { selectSparklinkHidDevice, checkDevicePerm } = loadMainHidPolicy();

  const gamingMouse = {
    deviceId: 'mouse_0xff00',
    vendorId: 0x046d,
    productId: 0xc547,
    productName: 'Pro X Gaming Mouse',
    collections: [
      { usagePage: 1, usage: 2 },
      { usagePage: 0xff00, usage: 1 },
    ],
  };
  const excludedBoard = {
    deviceId: 'excluded_cafe',
    vendorId: 0xCAFE,
    productId: 0x0001,
    productName: 'SN61 Excluded',
    collections: [{ usagePage: 0xffb0, usage: 1 }],
  };
  const sparklinkStdOnly = {
    deviceId: 'sl_std',
    vendorId: 0x1ca6,
    productId: 0x3009,
    productName: 'Su66 Max',
    collections: [{ usagePage: 1, usage: 6 }],
  };
  const sparklink0xffb0 = {
    deviceId: 'sl_0xffb0',
    vendorId: 0x1ca6,
    productId: 0x3009,
    productName: 'Su66 Max',
    collections: [{ usagePage: 0xffb0, usage: 1 }],
  };

  // Must never pick gaming mouse even if it is first in list with 0xff00 collection
  assert.equal(selectSparklinkHidDevice([gamingMouse]), '');
  assert.equal(selectSparklinkHidDevice([excludedBoard, gamingMouse]), '');
  assert.equal(
    selectSparklinkHidDevice([gamingMouse, excludedBoard, sparklinkStdOnly, sparklink0xffb0]),
    'sl_0xffb0'
  );

  // Permission handler checks
  assert.equal(checkDevicePerm({ deviceType: 'usb', device: sparklink0xffb0 }), false);
  assert.equal(checkDevicePerm({ deviceType: 'hid', device: null }), false);
  assert.equal(checkDevicePerm({ deviceType: 'hid', device: gamingMouse }), false);
  assert.equal(checkDevicePerm({ deviceType: 'hid', device: excludedBoard }), false);
  assert.equal(checkDevicePerm({ deviceType: 'hid', device: sparklink0xffb0 }), true);
  assert.equal(checkDevicePerm({ deviceType: 'hid', device: sparklinkStdOnly }), true);
});
