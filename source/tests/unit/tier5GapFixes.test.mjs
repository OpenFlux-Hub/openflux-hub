import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyboardService } from '../../src/services/keyboardService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('T5-U1: keyboardService connect hotplug listener and _performAutoConnect step 4 enforce isSupportedSparklinkDevice gate', () => {
  const ksPath = path.join(SOURCE_ROOT, 'src/services/keyboardService.js');
  const code = fs.readFileSync(ksPath, 'utf8');

  // Verify WebHID connect listener gates on isSupportedSparklinkDevice
  const connectIdx = code.indexOf("navigator.hid.addEventListener('connect'");
  const connectBlock = connectIdx >= 0 ? code.slice(connectIdx, connectIdx + 1500) : '';
  assert.ok(connectBlock.length > 0, 'navigator.hid connect listener must exist');
  assert.match(
    connectBlock,
    /isSupportedSparklinkDevice\s*\(/,
    'connect hotplug listener must gate on isSupportedSparklinkDevice'
  );

  // Verify steps 1-4 of _performAutoConnect all gate on isSupportedSparklinkDevice
  const step1To4Match = code.match(/\/\/ 1\) 优先匹配知名型号关键词[\s\S]{0,1800}const targetCandidates/);
  assert.ok(step1To4Match, '_performAutoConnect steps 1-4 block must exist');
  assert.doesNotMatch(
    code,
    /\/\/ 4\) 其余候选设备[\s\S]{0,120}candidates\.forEach\(addCandidate\)/,
    'Step 4 must NOT blindly add unsupported candidates'
  );
  assert.match(
    code,
    /\/\/ 1\) 优先匹配知名型号关键词[\s\S]{0,450}isSupportedSparklinkDevice\s*\(/,
    'Step 1 must gate on isSupportedSparklinkDevice'
  );
  assert.match(
    code,
    /\/\/ 3\) 官方 VID 匹配[\s\S]{0,300}isSupportedSparklinkDevice\s*\(/,
    'Step 3 must gate on isSupportedSparklinkDevice'
  );
  assert.match(
    code,
    /\/\/ 4\) 其余候选设备[\s\S]{0,200}isSupportedSparklinkDevice\s*\(/,
    'Step 4 must filter candidates via isSupportedSparklinkDevice'
  );

  const usbChangeIdx = code.indexOf("this.sdk.on('usbChange'");
  const usbChangeBlock = usbChangeIdx >= 0 ? code.slice(usbChangeIdx, usbChangeIdx + 2000) : '';
  assert.ok(usbChangeBlock.length > 0, 'sdk usbChange listener must exist');
  assert.match(
    usbChangeBlock,
    /isSupportedSparklinkDevice\s*\(/,
    'usbChange connect listener must gate on isSupportedSparklinkDevice'
  );
});

test('T5-U1b: _performAutoConnect rejects unsupported VID/PID even with MODEL_KEYWORDS name (Logitech G750 Mouse) and usbChange ignores unsupported hotplug', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = {
    connected: keyboardService.connected,
    device: keyboardService.device,
    deviceInfo: keyboardService.deviceInfo,
    deviceProfile: keyboardService.deviceProfile,
    sdk: keyboardService.sdk,
    isResettingRate: keyboardService.isResettingRate,
    isConnecting: keyboardService.isConnecting,
    isPerformingConnect: keyboardService._isPerformingConnect,
    hasRegisteredHidListeners: keyboardService._hasRegisteredHidListeners,
  };

  let openedUnsupported = false;
  const unsupportedKeywordMouse = {
    vendorId: 0x046d,
    productId: 0x9999,
    productName: 'Logitech G750 Mouse',
    collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    opened: false,
    async open() {
      openedUnsupported = true;
      this.opened = true;
    },
    async close() {
      this.opened = false;
    },
  };

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [unsupportedKeywordMouse];
          },
          addEventListener() {},
        },
      },
    });
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isResettingRate = false;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.sdk = {
      deviceBase: { hidService: { hidDevices: {} } },
      async init() {
        throw new Error('sdk.init must NOT be called for unsupported keyword mouse');
      },
      async getDevices() {
        return [unsupportedKeywordMouse];
      },
      async closeDevice() {},
    };

    const connected = await keyboardService._performAutoConnect(null);
    assert.equal(connected, false, 'Unsupported 0x046d:0x9999 with keyword "75" must NOT connect');
    assert.equal(openedUnsupported, false, 'Unsupported device handle must NOT be opened');
    assert.equal(keyboardService.connected, false);
    assert.equal(keyboardService.device, null);

    // Verify sdk.on('usbChange') ignores unsupported peripheral connect event, while allowing supported SparkLink device
    let autoConnectCalls = 0;
    const origAutoConnect = keyboardService.autoConnect;
    keyboardService.autoConnect = async () => {
      autoConnectCalls += 1;
      return false;
    };
    try {
      keyboardService.sdk = null;
      keyboardService._hasRegisteredHidListeners = true;
      keyboardService.initSDK(true);
      assert.ok(keyboardService.sdk?.deviceBase?.emit, 'Real SDK deviceBase.emit must be available');

      keyboardService.sdk.deviceBase.emit('usbChange', {
        type: 'connect',
        device: unsupportedKeywordMouse,
      });
      assert.equal(autoConnectCalls, 0, 'usbChange connect for unsupported peripheral must NOT invoke autoConnect');

      keyboardService.sdk.deviceBase.emit('usbChange', {
        type: 'connect',
        device: { vendorId: 0x1ca6, productId: 0x300d, productName: 'Everglide AE64-MAX' },
      });
      assert.equal(autoConnectCalls, 1, 'usbChange connect for supported SparkLink device must invoke autoConnect');
    } finally {
      keyboardService.autoConnect = origAutoConnect;
    }
  } finally {
    keyboardService.connected = prevState.connected;
    keyboardService.device = prevState.device;
    keyboardService.deviceInfo = prevState.deviceInfo;
    keyboardService.deviceProfile = prevState.deviceProfile;
    keyboardService.sdk = prevState.sdk;
    keyboardService.isResettingRate = prevState.isResettingRate;
    keyboardService.isConnecting = prevState.isConnecting;
    keyboardService._isPerformingConnect = prevState.isPerformingConnect;
    keyboardService._hasRegisteredHidListeners = prevState.hasRegisteredHidListeners;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('T5-U2: switchDevice handles same-device short-circuit, close failure + same VID:PID, and clean reset without split-brain on failure', async () => {
  let closedCalled = false;
  const oldDevice = {
    vendorId: 0x1ca6,
    productId: 0x300d,
    opened: true,
    close: async () => {
      closedCalled = true;
      oldDevice.opened = false;
    },
  };
  const targetDevice = {
    vendorId: 0x1ca6,
    productId: 0x1c25,
    opened: false,
  };

  // Save original state and methods
  const origDevice = keyboardService.device;
  const origInfo = keyboardService.deviceInfo;
  const origProfile = keyboardService.deviceProfile;
  const origConnected = keyboardService.connected;
  const origAutoConnect = keyboardService.autoConnect;
  const origResetting = keyboardService.isResettingRate;

  try {
    const prevInfo = { name: 'Old AE64-MAX', sn: '111222333444' };
    const prevProfile = { id: 'AE64_MAX' };

    // 1) Same-device short-circuit (both raw device and wrapped { hidDevice } object)
    keyboardService.device = oldDevice;
    keyboardService.deviceInfo = prevInfo;
    keyboardService.deviceProfile = prevProfile;
    keyboardService.connected = true;
    let autoConnectInvoked = 0;
    keyboardService.autoConnect = async () => {
      autoConnectInvoked += 1;
      return true;
    };
    assert.equal(await keyboardService.switchDevice({ hidDevice: oldDevice }), true);
    assert.equal(closedCalled, false, 'Same-device switch must NOT close active handle');
    assert.equal(autoConnectInvoked, 0, 'Same-device switch must short-circuit before autoConnect');
    assert.deepEqual(keyboardService.deviceInfo, prevInfo, 'Same-device switch must preserve deviceInfo');
    assert.deepEqual(keyboardService.deviceProfile, prevProfile, 'Same-device switch must preserve deviceProfile');

    // 2) Switching away when autoConnect returns false (e.g. target open fails or isResettingRate=true):
    // must close oldDevice and leave clean disconnected state (zero split-brain metadata)
    keyboardService.autoConnect = async () => false;
    const okFail = await keyboardService.switchDevice(targetDevice);
    assert.equal(okFail, false, 'switchDevice must return false when autoConnect fails');
    assert.equal(closedCalled, true, 'switchDevice must close the previous opened WebHID handle');
    assert.equal(keyboardService.connected, false, 'connected must be false after failed switch');
    assert.equal(keyboardService.device, null, 'device must be null after failed switch');
    assert.equal(keyboardService.deviceInfo, null, 'deviceInfo must be cleared (no split-brain stale metadata)');
    assert.equal(keyboardService.deviceProfile, null, 'deviceProfile must be cleared (no split-brain stale metadata)');

    // 3) Switching when autoConnect throws after prevDevice closes: must also clean up cleanly
    const throwingPrev = {
      vendorId: 0x1ca6,
      productId: 0x300d,
      opened: true,
      close: async () => {
        throw new Error('HID close IO error');
      },
    };
    const sameVidNewDevice = {
      vendorId: 0x1ca6,
      productId: 0x300d,
      opened: false,
    };
    keyboardService.device = throwingPrev;
    keyboardService.deviceInfo = prevInfo;
    keyboardService.deviceProfile = prevProfile;
    keyboardService.connected = true;
    let sameTargetSawConnected = null;
    keyboardService.autoConnect = async (arg) => {
      sameTargetSawConnected = keyboardService._isSameConnectedTarget(arg);
      throw new Error('Unexpected crash');
    };
    const okThrow = await keyboardService.switchDevice(sameVidNewDevice);
    assert.equal(okThrow, false, 'switchDevice must return false when autoConnect throws');
    assert.equal(sameTargetSawConnected, false, '_isSameConnectedTarget must NOT misfire when close() throws on same VID:PID');
    assert.equal(keyboardService.connected, false, 'connected must be false when autoConnect throws');
    assert.equal(keyboardService.device, null, 'device must be null when autoConnect throws');
    assert.equal(keyboardService.deviceInfo, null, 'deviceInfo must be null when autoConnect throws');

    // 4) Switching with real autoConnect when isResettingRate=true (early-false): must NOT leave connected=true on closed prevDevice
    let closedForReset = false;
    const prevOpenDev = {
      vendorId: 0x1ca6,
      productId: 0x300d,
      opened: true,
      close: async () => {
        closedForReset = true;
        prevOpenDev.opened = false;
      },
    };
    keyboardService.autoConnect = origAutoConnect;
    keyboardService.device = prevOpenDev;
    keyboardService.deviceInfo = prevInfo;
    keyboardService.deviceProfile = prevProfile;
    keyboardService.connected = true;
    keyboardService.isResettingRate = true;
    const okReset = await keyboardService.switchDevice(targetDevice);
    assert.equal(okReset, false);
    assert.equal(closedForReset, true);
    assert.equal(keyboardService.connected, false, 'connected must be false on early-false isResettingRate');
    assert.equal(keyboardService.device, null);
    assert.equal(keyboardService.deviceInfo, null);
  } finally {
    keyboardService.device = origDevice;
    keyboardService.deviceInfo = origInfo;
    keyboardService.deviceProfile = origProfile;
    keyboardService.connected = origConnected;
    keyboardService.autoConnect = origAutoConnect;
    keyboardService.isResettingRate = origResetting;
  }
});

test('T5-U3: customDeviceRegistry.js .spkdb export README has no leftover 星流驱动 brand string', () => {
  const regPath = path.join(SOURCE_ROOT, 'src/services/customDeviceRegistry.js');
  const code = fs.readFileSync(regPath, 'utf8');
  assert.equal(code.includes('星流驱动'), false, 'customDeviceRegistry.js must not contain 星流驱动');
});
