import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  hasVendorCollection,
  isConfigurableCandidate,
  buildGetDeviceInfoPacket,
  parseDeviceInfoReport,
  isValidProbeSN,
  probeDeviceConnectable,
  filterConnectableDevices,
  buildSwitchableDevicesList,
} from '../../src/utils/deviceFilter.js';
import { normalizeDeviceList, keyboardService } from '../../src/services/keyboardService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..', '..');

function makeMockReportBuffer({ snDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3], cmd = [0x01, 0x02] } = {}) {
  const buf = new Uint8Array(64);
  buf[0] = cmd[0];
  buf[1] = cmd[1];
  buf[2] = 0x01; // type
  buf[3] = 0x01; // subType
  buf[4] = 0x00; buf[5] = 0x00; buf[6] = 0x00; buf[7] = 0x2a; // boardId = 42
  buf[8] = 1; buf[9] = 0; buf[10] = 2; buf[11] = 0; // appVersion 1.0.2.0
  buf[12] = 1; buf[13] = 0; buf[14] = 0; buf[15] = 0; // pcbVersion 1-0-0-0
  buf[16] = 1;
  for (let i = 0; i < 12; i++) {
    buf[17 + i] = snDigits[i] ?? 0;
  }
  return new DataView(buf.buffer);
}

function createFakeHidDevice({
  vendorId = 0x1ca6,
  productId = 0x300d,
  productName = 'Everglide AE64-MAX',
  serialNumber = '',
  collections = [{ usagePage: 0xffb0, usage: 0x01 }],
  opened = false,
  openError = null,
  replyData = null,
  replyDelayMs = 5,
} = {}) {
  const listeners = new Map();
  const calls = { open: 0, close: 0, sendReport: 0, addEventListener: 0, removeEventListener: 0 };
  const dev = {
    vendorId,
    productId,
    productName,
    serialNumber,
    collections,
    opened,
    calls,
    async open() {
      calls.open += 1;
      if (openError) throw openError;
      dev.opened = true;
    },
    async close() {
      calls.close += 1;
      dev.opened = false;
    },
    addEventListener(type, fn) {
      calls.addEventListener += 1;
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      calls.removeEventListener += 1;
      listeners.get(type)?.delete(fn);
    },
    async sendReport(_reportId, _data) {
      calls.sendReport += 1;
      if (replyData) {
        setTimeout(() => {
          const set = listeners.get('inputreport');
          if (set) {
            for (const fn of [...set]) {
              fn({ data: replyData, device: dev, reportId: 0 });
            }
          }
        }, replyDelayMs);
      }
    },
  };
  return dev;
}

test('F5: hasVendorCollection and isConfigurableCandidate reject excluded, mouse, and non-vendor devices', () => {
  assert.equal(hasVendorCollection({ collections: [{ usagePage: 1, usage: 6 }] }), false);
  assert.equal(hasVendorCollection({ collections: [{ usagePage: 0xffb0, usage: 1 }] }), true);
  assert.equal(hasVendorCollection({ collections: [{ usagePage: 0xff00, usage: 1 }] }), true);

  // Excluded 0xCAFE (SN61)
  assert.equal(
    isConfigurableCandidate({
      vendorId: 0xcafe,
      productId: 0x0001,
      collections: [{ usagePage: 0xffb0, usage: 1 }],
    }),
    false
  );

  // Keyboard-only interface without vendor collection
  assert.equal(
    isConfigurableCandidate({
      vendorId: 0x1ca6,
      productId: 0x300d,
      collections: [{ usagePage: 1, usage: 6 }],
    }),
    false
  );

  // Valid SparkLink keyboard vendor interface
  assert.equal(
    isConfigurableCandidate({
      vendorId: 0x1ca6,
      productId: 0x300d,
      collections: [{ usagePage: 0xffb0, usage: 1 }],
    }),
    true
  );
});

test('F5: buildGetDeviceInfoPacket and parseDeviceInfoReport match SparkLink [0x01, 0x02] protocol', () => {
  const pkt = buildGetDeviceInfoPacket();
  assert.equal(pkt.length, 64);
  assert.equal(pkt[0], 0x01);
  assert.equal(pkt[1], 0x02);

  const parsed = parseDeviceInfoReport(makeMockReportBuffer());
  assert.ok(parsed);
  assert.equal(parsed.boardId, 42);
  assert.equal(parsed.appVersion, '1.0.2.0');
  assert.equal(parsed.sn, '123456789123');

  // Non-ffb0 usagePage with 4-byte prefix header
  const prefixed = new Uint8Array(68);
  prefixed.set(new Uint8Array(makeMockReportBuffer().buffer), 4);
  const parsedPrefixed = parseDeviceInfoReport(new DataView(prefixed.buffer), 0xff00);
  assert.equal(parsedPrefixed?.sn, '123456789123');

  // Invalid command bytes
  assert.equal(parseDeviceInfoReport(makeMockReportBuffer({ cmd: [0x02, 0x01] })), null);
});

test('F5: probeDeviceConnectable uses active session fast-path without touching open/close/sendReport', async () => {
  const activeDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
  });

  const res = await probeDeviceConnectable(activeDev, {
    activeContext: {
      connected: true,
      device: activeDev,
      deviceInfo: { sn: '123456789123', name: 'Everglide AE64-MAX' },
    },
  });

  assert.equal(res.connectable, true);
  assert.equal(res.connected, true);
  assert.equal(res.sn, '123456789123');
  assert.equal(res.hardwareName, 'Everglide AE64-MAX');
  assert.equal(activeDev.calls.open, 0);
  assert.equal(activeDev.calls.close, 0);
  assert.equal(activeDev.calls.sendReport, 0);
  assert.equal(activeDev.calls.addEventListener, 0);
});

test('F5: probeDeviceConnectable rejects unplugged devices (open fails) and non-responsive devices (timeout + close)', async () => {
  const unplugged = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x7a02,
    openError: new Error('Device disconnected'),
  });
  const unpluggedRes = await probeDeviceConnectable(unplugged, { probeTimeoutMs: 40 });
  assert.equal(unpluggedRes.connectable, false);
  assert.equal(unplugged.calls.close, 0);

  const nonResponsive = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x7a02,
    serialNumber: 'OS_CACHED_SN_SHOULD_NOT_BYPASS',
    replyData: null,
  });
  const timeoutRes = await probeDeviceConnectable(nonResponsive, { probeTimeoutMs: 40 });
  assert.equal(timeoutRes.connectable, false);
  assert.equal(nonResponsive.calls.open, 1);
  assert.equal(nonResponsive.calls.sendReport, 1);
  assert.equal(nonResponsive.calls.close, 1);
  assert.equal(nonResponsive.opened, false);
});

test('F5: probeDeviceConnectable rejects zero-SN responses and accepts valid second SparkLink device while closing handle', async () => {
  const zeroSnDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    replyData: makeMockReportBuffer({ snDigits: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }),
  });
  const zeroRes = await probeDeviceConnectable(zeroSnDev, { probeTimeoutMs: 100 });
  assert.equal(zeroRes.connectable, false);
  assert.equal(zeroSnDev.calls.close, 1);

  const validSecondDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'EWEADN ES68 Dawn\0\0',
    replyData: makeMockReportBuffer({ snDigits: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 1, 2] }),
  });
  const validRes = await probeDeviceConnectable(validSecondDev, { probeTimeoutMs: 100 });
  assert.equal(validRes.connectable, true);
  assert.equal(validRes.sn, '987654321012');
  assert.equal(validRes.hardwareName, 'EWEADN ES68 Dawn');
  assert.equal(validSecondDev.calls.close, 1);
  assert.equal(validSecondDev.opened, false);
});

test('F5: probeDeviceConnectable defers non-active probe when hardware is busy', async () => {
  const standbyDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    replyData: makeMockReportBuffer(),
  });
  const res = await probeDeviceConnectable(standbyDev, { isBusy: true });
  assert.equal(res.connectable, false);
  assert.equal(res.deferred, true);
  assert.equal(standbyDev.calls.open, 0);
});

test('F5: filterConnectableDevices keeps only live connectable SparkLink devices and preserves hardware names', async () => {
  const activeHid = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
  });
  const validSecondHid = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'ES68 Pro',
    replyData: makeMockReportBuffer(),
  });
  const unpluggedHid = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x7a02,
    productName: 'Ghost DV63',
    openError: new Error('Not found'),
  });

  const normalized = [
    { id: '7334:12301', vendorId: 0x1ca6, productId: 0x300d, hidDevice: activeHid, displayName: '客制化方案键盘' },
    { id: '7334:7204', vendorId: 0x1ca6, productId: 0x1c24, hidDevice: validSecondHid, displayName: 'DB ES68' },
    { id: '7334:31234', vendorId: 0x1ca6, productId: 0x7a02, hidDevice: unpluggedHid, displayName: 'Ghost DV63' },
  ];

  const result = await filterConnectableDevices(normalized, {
    activeContext: {
      connected: true,
      device: activeHid,
      deviceInfo: { sn: '123456789123', name: 'Everglide AE64-MAX' },
    },
    probeTimeoutMs: 100,
  });

  assert.equal(result.length, 2);
  assert.equal(result[0].displayName, 'Everglide AE64-MAX');
  assert.equal(result[0].hardwareName, 'Everglide AE64-MAX');
  assert.equal(result[0].connectable, true);
  assert.equal(result[1].displayName, 'ES68 Pro');
  assert.equal(result[1].connectable, true);
  assert.equal(isValidProbeSN('00000000'), false);
  assert.equal(isValidProbeSN('123456789123'), true);
});

test('F5: buildSwitchableDevicesList returns empty array when no real devices are connected (never fabricates default_device)', () => {
  const emptyList = buildSwitchableDevicesList({
    effectiveIsConnected: false,
    device: null,
    authorizedDevices: [],
  });
  assert.deepEqual(emptyList, []);

  // Also filters out unconnectable entries
  const filteredOut = buildSwitchableDevicesList({
    effectiveIsConnected: false,
    device: null,
    authorizedDevices: [
      { vendorId: 0x1ca6, productId: 0x7a02, connectable: false },
    ],
  });
  assert.deepEqual(filteredOut, []);
});

test('F5 & F6: normalizeDeviceList prioritizes vendor 0xffb0 interface over opened non-vendor interface and preserves raw usbProductName', () => {
  const nonVendorOpened = {
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX\0',
    opened: true,
    collections: [{ usagePage: 1, usage: 6 }],
  };
  const vendorClosed = {
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX\0',
    opened: false,
    collections: [{ usagePage: 0xffb0, usage: 1 }],
  };
  const list = normalizeDeviceList([nonVendorOpened, vendorClosed], false, null);
  assert.equal(list.length, 1);
  assert.equal(list[0].hidDevice, vendorClosed);
  assert.equal(list[0].hasVendorInterface, true);
  assert.equal(list[0].usbProductName, 'Everglide AE64-MAX');
  assert.equal(list[0].hardwareName, 'Everglide AE64-MAX');

  const unnamed = {
    vendorId: 0x1ca6,
    productId: 0x7a02,
    productName: '',
    opened: false,
    collections: [{ usagePage: 0xffb0, usage: 1 }],
  };
  const unnamedList = normalizeDeviceList([unnamed], false, null);
  assert.equal(unnamedList.length, 1);
  assert.equal(unnamedList[0].usbProductName, '');
  assert.equal(unnamedList[0].hardwareName, '');
});

test('F5: keyboardService.listConnectableDevices filters out offline devices and preserves active session without closing it', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = {
    connected: keyboardService.connected,
    device: keyboardService.device,
    deviceInfo: keyboardService.deviceInfo,
    isConnecting: keyboardService.isConnecting,
    isResettingRate: keyboardService.isResettingRate,
    calibrationActive: keyboardService._calibrationActive,
  };

  const activeDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
  });
  const offlineDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x7a02,
    productName: 'Offline DV63',
    openError: new Error('Disconnected'),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [activeDev, offlineDev];
          },
        },
      },
    });
    keyboardService.connected = true;
    keyboardService.device = activeDev;
    keyboardService.deviceInfo = { sn: '123456789123', name: 'Everglide AE64-MAX' };
    keyboardService.isConnecting = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;

    const list = await keyboardService.listConnectableDevices();
    assert.equal(list.length, 1);
    assert.equal(list[0].vendorId, 0x1ca6);
    assert.equal(list[0].productId, 0x300d);
    assert.equal(list[0].hardwareName, 'Everglide AE64-MAX');
    assert.equal(activeDev.calls.open, 0);
    assert.equal(activeDev.calls.close, 0);
    assert.equal(activeDev.calls.sendReport, 0);
  } finally {
    keyboardService.connected = prevState.connected;
    keyboardService.device = prevState.device;
    keyboardService.deviceInfo = prevState.deviceInfo;
    keyboardService.isConnecting = prevState.isConnecting;
    keyboardService.isResettingRate = prevState.isResettingRate;
    keyboardService._calibrationActive = prevState.calibrationActive;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5 & F7: App.jsx and DeviceHomeView.jsx remove synthetic default_device, dashed add card, and topbar/footer 星流驱动 badge', () => {
  const appSource = fs.readFileSync(path.join(repoRoot, 'source/src/App.jsx'), 'utf8');
  const homeSource = fs.readFileSync(path.join(repoRoot, 'source/src/components/DeviceHomeView.jsx'), 'utf8');

  assert.equal(appSource.includes('listConnectableDevices()'), true);
  assert.equal(appSource.includes('buildSwitchableDevicesList('), true);
  assert.equal(appSource.includes("id: deviceProfile?.id || 'default_device'"), false);
  assert.equal(appSource.includes('星流驱动'), false);
  assert.equal(homeSource.includes('border-dashed'), false);
  assert.equal(homeSource.includes('resolveHomeCardModelName'), true);
});

test('F5.8: autoConnect() serializes behind an in-flight listConnectableDevices() scan and does not race on the same HID handle', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = {
    connected: keyboardService.connected,
    device: keyboardService.device,
    deviceInfo: keyboardService.deviceInfo,
    isConnecting: keyboardService.isConnecting,
    isResettingRate: keyboardService.isResettingRate,
    calibrationActive: keyboardService._calibrationActive,
    sdk: keyboardService.sdk,
    activeConnectPromise: keyboardService._activeConnectPromise,
    connectableScanPromise: keyboardService._connectableScanPromise,
  };

  const timeline = [];
  let releaseProbe;
  const probeGate = new Promise((resolve) => {
    releaseProbe = resolve;
  });

  const sharedDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3] }),
  });
  const origSendReport = sharedDev.sendReport.bind(sharedDev);
  sharedDev.sendReport = async (reportId, data) => {
    timeline.push('probe_sendReport');
    await probeGate;
    return origSendReport(reportId, data);
  };

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            timeline.push('getDevices');
            return [sharedDev];
          },
        },
      },
    });
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._connectableScanPromise = null;
    keyboardService.sdk = {
      deviceBase: { hidService: { hidDevices: {} } },
      async init() {
        timeline.push('sdk_init');
      },
      async getDevicesInfo() {
        return { sn: '123456789123', name: 'Everglide AE64-MAX' };
      },
    };

    const scanPromise = keyboardService.listConnectableDevices().then((res) => {
      timeline.push('scan_resolved');
      return res;
    });

    // Wait until probe has entered sendReport and is paused on probeGate
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(timeline.includes('probe_sendReport'));

    const connectPromise = keyboardService.autoConnect();

    // Give microtasks a chance to run if autoConnect failed to wait
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(
      timeline.includes('sdk_init'),
      false,
      'autoConnect() must not invoke sdk.init() while listConnectableDevices() probe is still active'
    );

    releaseProbe();
    const [scanRes, connectRes] = await Promise.all([scanPromise, connectPromise]);
    assert.equal(scanRes.length, 1);
    assert.equal(connectRes, true);
    assert.ok(
      timeline.indexOf('scan_resolved') < timeline.indexOf('sdk_init'),
      `expected scan_resolved before sdk_init, got timeline: ${timeline.join(' -> ')}`
    );
  } finally {
    releaseProbe?.();
    keyboardService.connected = prevState.connected;
    keyboardService.device = prevState.device;
    keyboardService.deviceInfo = prevState.deviceInfo;
    keyboardService.isConnecting = prevState.isConnecting;
    keyboardService.isResettingRate = prevState.isResettingRate;
    keyboardService._calibrationActive = prevState.calibrationActive;
    keyboardService.sdk = prevState.sdk;
    keyboardService._activeConnectPromise = prevState.activeConnectPromise;
    keyboardService._connectableScanPromise = prevState.connectableScanPromise;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.2: probeDeviceConnectable closes HID handle if slow rawDev.open() resolves after openTimeoutMs', async () => {
  const slowDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Slow AE64-MAX',
  });
  slowDev.open = () =>
    new Promise((resolve) => {
      slowDev.calls.open += 1;
      setTimeout(() => {
        slowDev.opened = true;
        resolve();
      }, 80);
    });

  const res = await probeDeviceConnectable(slowDev, { openTimeoutMs: 25, probeTimeoutMs: 50 });
  assert.equal(res.connectable, false);
  assert.equal(res.reason, 'open_timeout');

  await new Promise((r) => setTimeout(r, 100));
  assert.equal(slowDev.opened, false, 'late-resolving open() must not leak an open HID handle');
  assert.equal(slowDev.calls.close, 1);

  // Also ensure late-rejecting open() after timeout does not cause unhandled rejection
  const slowRejectDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Slow Reject AE64-MAX',
  });
  slowRejectDev.open = () =>
    new Promise((_, reject) => {
      slowRejectDev.calls.open += 1;
      setTimeout(() => reject(new Error('late open failure')), 80);
    });
  const rejRes = await probeDeviceConnectable(slowRejectDev, { openTimeoutMs: 25, probeTimeoutMs: 50 });
  assert.equal(rejRes.connectable, false);
  assert.equal(rejRes.reason, 'open_timeout');
  await new Promise((r) => setTimeout(r, 100));
});

test('F5.9: parseDeviceInfoReport strips 4-byte transport wrapper on 68-byte 0xff00 reports even when bytes[0..1] == [0x01, 0x02]', () => {
  const payload = makeMockReportBuffer({ snDigits: [9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4] });
  const wrapped = new Uint8Array(68);
  // Simulate a 4-byte transport header that happens to begin with [0x01, 0x02]
  wrapped[0] = 0x01;
  wrapped[1] = 0x02;
  wrapped[2] = 0x00;
  wrapped[3] = 0x40;
  wrapped.set(new Uint8Array(payload.buffer), 4);

  const parsed = parseDeviceInfoReport(new DataView(wrapped.buffer), 0xff00);
  assert.ok(parsed);
  assert.equal(parsed.boardId, 42);
  assert.equal(parsed.sn, '987654321234');
});

function snapshotKeyboardServiceState() {
  return {
    connected: keyboardService.connected,
    device: keyboardService.device,
    deviceInfo: keyboardService.deviceInfo,
    deviceProfile: keyboardService.deviceProfile,
    discoveredDevices: keyboardService.discoveredDevices,
    isConnecting: keyboardService.isConnecting,
    isPerformingConnect: keyboardService._isPerformingConnect,
    isResettingRate: keyboardService.isResettingRate,
    disconnectEpoch: keyboardService._disconnectEpoch,
    lastScanDeferred: keyboardService._lastScanDeferred,
    calibrationActive: keyboardService._calibrationActive,
    calibrationEnding: keyboardService._calibrationEnding,
    sdk: keyboardService.sdk,
    activeConnectPromise: keyboardService._activeConnectPromise,
    activeConnectEpoch: keyboardService._activeConnectEpoch,
    activeClosePromise: keyboardService._activeClosePromise,
    connectableScanPromise: keyboardService._connectableScanPromise,
  };
}

function restoreKeyboardServiceState(prevState) {
  keyboardService.connected = prevState.connected;
  keyboardService.device = prevState.device;
  keyboardService.deviceInfo = prevState.deviceInfo;
  keyboardService.deviceProfile = prevState.deviceProfile;
  keyboardService.discoveredDevices = prevState.discoveredDevices;
  keyboardService.isConnecting = prevState.isConnecting;
  keyboardService._isPerformingConnect = prevState.isPerformingConnect;
  keyboardService.isResettingRate = prevState.isResettingRate;
  keyboardService._disconnectEpoch = prevState.disconnectEpoch;
  keyboardService._lastScanDeferred = prevState.lastScanDeferred;
  keyboardService._calibrationActive = prevState.calibrationActive;
  keyboardService._calibrationEnding = prevState.calibrationEnding;
  keyboardService.sdk = prevState.sdk;
  keyboardService._activeConnectPromise = prevState.activeConnectPromise;
  keyboardService._activeConnectEpoch = prevState.activeConnectEpoch;
  keyboardService._activeClosePromise = prevState.activeClosePromise;
  keyboardService._connectableScanPromise = prevState.connectableScanPromise;
}

test('F5.8-regression: queued autoConnect() during pending listConnectableDevices() getDevices() does not trigger isBusy', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  const validDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            timeline.push('getDevices_start');
            await new Promise((r) => setTimeout(r, 25));
            timeline.push('getDevices_end');
            return [validDev];
          },
        },
      },
    });
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._connectableScanPromise = null;
    keyboardService.sdk = {
      deviceBase: { hidService: { hidDevices: {} } },
      async init() {
        timeline.push('sdk_init');
      },
      async getDevicesInfo() {
        return { sn: '123456789123', name: 'Everglide AE64-MAX' };
      },
      async closeDevice() {},
    };

    const scanPromise = keyboardService.listConnectableDevices().then((res) => {
      timeline.push('scan_resolved');
      return res;
    });
    const connectPromise = keyboardService.autoConnect();

    const [scanList, connectResult] = await Promise.all([scanPromise, connectPromise]);
    assert.equal(scanList.length, 1);
    assert.equal(connectResult, true);
    assert.equal(keyboardService.isConnecting, false);
    assert.equal(keyboardService._isPerformingConnect, false);
    assert.ok(
      timeline.indexOf('scan_resolved') < timeline.indexOf('sdk_init'),
      `expected scan_resolved before sdk_init, got timeline: ${timeline.join(' -> ')}`
    );
  } finally {
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5: concurrent listConnectableDevices() deduplicates scan and recovers cleanly after navigator.hid undefined', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  let getDevicesCalls = 0;

  const validDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3] }),
  });

  try {
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._connectableScanPromise = null;

    // 1) Synchronous early return when navigator.hid is undefined must not leak _connectableScanPromise
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {},
    });
    const emptyRes = await keyboardService.listConnectableDevices();
    assert.deepEqual(emptyRes, []);
    assert.equal(keyboardService._connectableScanPromise, null);

    // 2) Restore navigator.hid and verify next scan succeeds & concurrent scans deduplicate
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            getDevicesCalls += 1;
            await new Promise((r) => setTimeout(r, 15));
            return [validDev];
          },
        },
      },
    });

    const [resA, resB] = await Promise.all([
      keyboardService.listConnectableDevices(),
      keyboardService.listConnectableDevices(),
    ]);
    assert.equal(getDevicesCalls, 1);
    assert.equal(resA.length, 1);
    assert.equal(resB.length, 1);
    assert.equal(resA[0].vendorId, 0x1ca6);
    assert.equal(resB[0].productId, 0x300d);
  } finally {
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.8: 3-way interleaving autoConnect(devA) -> listConnectableDevices() -> autoConnect(devB) executes in DAG order without deadlock', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  let releaseDevAInfo;
  const devAInfoGate = new Promise((resolve) => {
    releaseDevAInfo = resolve;
  });

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
  });
  const devB = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'EWEADN ES68',
    replyData: makeMockReportBuffer({ snDigits: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            timeline.push('getDevices');
            return [devA, devB];
          },
        },
      },
    });
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._connectableScanPromise = null;

    let currentInitDevId = null;
    keyboardService.sdk = {
      deviceBase: { hidService: { hidDevices: {} } },
      async init(devId) {
        currentInitDevId = devId;
        timeline.push(`sdk_init_${devId}`);
      },
      async getDevicesInfo() {
        if (String(currentInitDevId).includes(String(0x300d))) {
          timeline.push('devA_getInfo_wait');
          await devAInfoGate;
          return { sn: '111111111111', name: 'Everglide AE64-MAX' };
        }
        timeline.push('devB_getInfo');
        return { sn: '222222222222', name: 'EWEADN ES68' };
      },
      async closeDevice() {},
    };

    const connectAPromise = keyboardService.autoConnect(devA).then((ok) => {
      timeline.push('connectA_done');
      return ok;
    });

    await new Promise((r) => setTimeout(r, 20));
    assert.ok(timeline.includes('devA_getInfo_wait'));

    const scanPromise = keyboardService.listConnectableDevices().then((list) => {
      timeline.push('scan_done');
      return list;
    });
    const connectBPromise = keyboardService.autoConnect(devB).then((ok) => {
      timeline.push('connectB_done');
      return ok;
    });

    releaseDevAInfo();
    const [okA, scanList, okB] = await Promise.all([connectAPromise, scanPromise, connectBPromise]);

    assert.equal(okA, true);
    assert.equal(scanList.length, 2);
    assert.equal(okB, true);
    assert.equal(keyboardService.device, devB);
    assert.equal(keyboardService.isConnecting, false);
    assert.equal(keyboardService._isPerformingConnect, false);
    assert.ok(
      timeline.indexOf('connectA_done') < timeline.indexOf('scan_done') &&
      timeline.indexOf('scan_done') < timeline.indexOf('devB_getInfo'),
      `expected connectA_done -> scan_done -> devB_getInfo, got: ${timeline.join(' -> ')}`
    );
  } finally {
    releaseDevAInfo?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.8: closeDevice() mid-handshake cancels stale _performAutoConnect via _disconnectEpoch and clears _calibrationActive', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();

  let releaseInfo;
  const infoGate = new Promise((resolve) => {
    releaseInfo = resolve;
  });
  let infoReached;
  const infoReachedPromise = new Promise((resolve) => {
    infoReached = resolve;
  });

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [devA];
          },
        },
      },
    });
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._connectableScanPromise = null;
    keyboardService.sdk = {
      deviceBase: { hidService: { hidDevices: {} } },
      async init() {},
      async getDevicesInfo() {
        infoReached();
        await infoGate;
        return { sn: '123456789123', name: 'Everglide AE64-MAX' };
      },
      async closeDevice() {},
    };

    const connectPromise = keyboardService.autoConnect(devA);
    await infoReachedPromise;

    keyboardService._calibrationActive = true;
    const closePromise = keyboardService.closeDevice();
    releaseInfo();

    const [connectOk] = await Promise.all([connectPromise, closePromise]);
    assert.equal(connectOk, false);
    assert.equal(keyboardService.connected, false);
    assert.equal(keyboardService.device, null);
    assert.equal(devA.opened, false);
    assert.equal(keyboardService._calibrationActive, false);
    assert.equal(keyboardService.isConnecting, false);
    assert.equal(keyboardService._isPerformingConnect, false);

    // Subsequent scan must NOT see isBusy: true
    const afterCloseScan = await keyboardService.listConnectableDevices();
    assert.equal(afterCloseScan.length, 1);
  } finally {
    releaseInfo?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.8: isBusy defers standby devices during rate-reset/calibration, handleRateChangeResetSequence recovers isResettingRate in finally, and startCalibration checks disconnect epoch', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();

  const activeDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
  });
  const standbyDev = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'EWEADN ES68',
    replyData: makeMockReportBuffer({ snDigits: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] }),
  });

  let unsub = null;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [activeDev, standbyDev];
          },
        },
      },
    });
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._connectableScanPromise = null;

    // 1) Genuine isResettingRate defers all devices without opening handles
    keyboardService.isResettingRate = true;
    keyboardService._calibrationActive = false;
    const resetScan = await keyboardService.listConnectableDevices();
    assert.deepEqual(resetScan, []);
    assert.equal(keyboardService._lastScanDeferred, true);
    assert.equal(standbyDev.calls.open, 0);

    // 2) _calibrationActive keeps active device via fast-path and defers standby via onDeferred
    keyboardService.isResettingRate = false;
    keyboardService.connected = true;
    keyboardService.device = activeDev;
    keyboardService.deviceInfo = { sn: '123456789123', name: 'Everglide AE64-MAX' };
    keyboardService._calibrationActive = true;
    const calibScan = await keyboardService.listConnectableDevices();
    assert.equal(calibScan.length, 1);
    assert.equal(calibScan[0].vendorId, 0x1ca6);
    assert.equal(calibScan[0].productId, 0x300d);
    assert.equal(keyboardService._lastScanDeferred, true);
    assert.equal(activeDev.calls.open, 0);
    assert.equal(standbyDev.calls.open, 0);

    // 3) startCalibration() clears _calibrationActive if disconnected before calibrationStart resolves
    keyboardService._calibrationActive = false;
    let releaseCalib;
    const calibGate = new Promise((resolve) => { releaseCalib = resolve; });
    keyboardService.sdk = {
      async calibrationStart() {
        await calibGate;
        return true;
      },
      async closeDevice() {},
    };
    const calibStartPromise = keyboardService.startCalibration();
    keyboardService._resetDeviceHandle();
    releaseCalib();
    const calibStarted = await calibStartPromise;
    assert.equal(calibStarted, false);
    assert.equal(keyboardService._calibrationActive, false);

    // 4) handleRateChangeResetSequence() resets isResettingRate = false in finally even if emitChange throws
    unsub = keyboardService.subscribe(() => {
      throw new Error('listener failure during reset');
    });
    await assert.rejects(
      () => keyboardService.handleRateChangeResetSequence(),
      /listener failure during reset/
    );
    assert.equal(keyboardService.isResettingRate, false);

    // 5) App.jsx static verification for isResettingRate and _lastScanDeferred guards
    const appSource = fs.readFileSync(path.join(repoRoot, 'source/src/App.jsx'), 'utf8');
    assert.equal(appSource.includes('!keyboardService.connected && !keyboardService.isResettingRate'), true);
    assert.equal(appSource.includes('if (keyboardService.isResettingRate)'), true);
    assert.equal(appSource.includes('_lastScanDeferred'), true);
  } finally {
    unsub?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.8-close-race: closeDevice() on already-connected devA serializes before immediate autoConnect(devB) without wiping devB', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
  });
  const devB = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'EWEADN ES68',
    replyData: makeMockReportBuffer({ snDigits: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [devA, devB];
          },
        },
      },
    });
    const hs = {
      device: devA,
      hidDevices: { devA: { data: devA, id: 'devA' } },
      isReconnecting: false,
      isInputReportListenerSetup: true,
      inputReportManager: null,
    };
    keyboardService.connected = true;
    keyboardService.device = devA;
    keyboardService.deviceInfo = { sn: '111111111111', name: 'Everglide AE64-MAX' };
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._activeClosePromise = null;
    keyboardService._connectableScanPromise = null;
    keyboardService.sdk = {
      deviceBase: { hidService: hs },
      async init(devId) {
        timeline.push(`sdk_init_${devId}`);
        await new Promise((r) => setTimeout(r, 10));
      },
      async getDevicesInfo() {
        timeline.push('getDevicesInfo_devB');
        return { sn: '222222222222', name: 'EWEADN ES68' };
      },
      async closeDevice() {
        timeline.push('sdk_closeDevice_start');
        await new Promise((r) => setTimeout(r, 30));
        timeline.push('sdk_closeDevice_end');
      },
    };

    const closePromise = keyboardService.closeDevice().then(() => {
      timeline.push('close_done');
    });
    const connectBPromise = keyboardService.autoConnect(devB).then((ok) => {
      timeline.push('connectB_done');
      return ok;
    });

    const [, okB] = await Promise.all([closePromise, connectBPromise]);
    assert.equal(okB, true);
    assert.equal(keyboardService.connected, true);
    assert.equal(keyboardService.device, devB);
    assert.equal(devB.opened, true);
    assert.equal(keyboardService.sdk.deviceBase.hidService.device, devB);
    assert.ok(
      timeline.indexOf('close_done') < timeline.indexOf(`sdk_init_${devB.id}`),
      `expected close_done before sdk_init_${devB.id}, got: ${timeline.join(' -> ')}`
    );
  } finally {
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.8-close-race: autoConnect(devA) mid-handshake -> closeDevice() -> autoConnect(devB) queued executes in order and leaves devB intact', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  let releaseDevAInfo;
  const devAInfoGate = new Promise((resolve) => {
    releaseDevAInfo = resolve;
  });
  let devAInfoReached;
  const devAInfoReachedPromise = new Promise((resolve) => {
    devAInfoReached = resolve;
  });

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
  });
  const devB = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'EWEADN ES68',
    replyData: makeMockReportBuffer({ snDigits: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [devA, devB];
          },
        },
      },
    });
    const hs = {
      device: null,
      hidDevices: {},
      isReconnecting: false,
      isInputReportListenerSetup: false,
      inputReportManager: null,
    };
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._activeClosePromise = null;
    keyboardService._connectableScanPromise = null;

    let currentInitDevId = null;
    keyboardService.sdk = {
      deviceBase: { hidService: hs },
      async init(devId) {
        currentInitDevId = devId;
        timeline.push(`sdk_init_${devId}`);
        if (String(devId).includes(String(0x1c24))) {
          await new Promise((r) => setTimeout(r, 25));
        }
      },
      async getDevicesInfo() {
        if (String(currentInitDevId).includes(String(0x300d))) {
          timeline.push('devA_getInfo_wait');
          devAInfoReached();
          await devAInfoGate;
          return { sn: '111111111111', name: 'Everglide AE64-MAX' };
        }
        timeline.push('devB_getInfo');
        return { sn: '222222222222', name: 'EWEADN ES68' };
      },
      async closeDevice() {
        timeline.push('sdk_closeDevice_start');
        await new Promise((r) => setTimeout(r, 15));
        timeline.push('sdk_closeDevice_end');
      },
    };

    const connectAPromise = keyboardService.autoConnect(devA).then((ok) => {
      timeline.push('connectA_done');
      return ok;
    });
    await devAInfoReachedPromise;

    const closePromise = keyboardService.closeDevice().then(() => {
      timeline.push('close_done');
    });
    const connectBPromise = keyboardService.autoConnect(devB).then((ok) => {
      timeline.push('connectB_done');
      return ok;
    });

    releaseDevAInfo();
    const [okA, , okB] = await Promise.all([connectAPromise, closePromise, connectBPromise]);

    assert.equal(okA, false);
    assert.equal(okB, true);
    assert.equal(keyboardService.connected, true);
    assert.equal(keyboardService.device, devB);
    assert.equal(devB.opened, true);
    assert.equal(keyboardService.sdk.deviceBase.hidService.device, devB);
    assert.ok(
      timeline.indexOf('close_done') < timeline.indexOf(`sdk_init_${devB.id}`),
      `expected close_done before sdk_init_${devB.id}, got: ${timeline.join(' -> ')}`
    );
  } finally {
    releaseDevAInfo?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('F5.8-close-race: concurrent listConnectableDevices() awaits pending closeDevice() and never reports closing handle as connected', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            timeline.push('scan_getDevices');
            return [devA];
          },
        },
      },
    });
    keyboardService.connected = true;
    keyboardService.device = devA;
    keyboardService.deviceInfo = { sn: '111111111111', name: 'Everglide AE64-MAX' };
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._activeClosePromise = null;
    keyboardService._connectableScanPromise = null;
    keyboardService.sdk = {
      deviceBase: { hidService: { device: devA, hidDevices: {} } },
      async closeDevice() {
        timeline.push('sdk_closeDevice_start');
        await new Promise((r) => setTimeout(r, 25));
        timeline.push('sdk_closeDevice_end');
      },
    };

    const closePromise = keyboardService.closeDevice().then(() => {
      timeline.push('close_done');
    });
    const scanPromise = keyboardService.listConnectableDevices().then((list) => {
      timeline.push('scan_done');
      return list;
    });

    const [, scanList] = await Promise.all([closePromise, scanPromise]);
    assert.equal(keyboardService.connected, false);
    assert.equal(keyboardService.device, null);
    assert.equal(scanList.every((d) => d.connected === false), true);
    assert.ok(
      timeline.indexOf('close_done') < timeline.indexOf('scan_getDevices'),
      `expected close_done before scan_getDevices, got: ${timeline.join(' -> ')}`
    );
  } finally {
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});


test('H1: closeDevice() serializes behind queued listConnectableDevices() so active handle is not closed mid-probe', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  let releaseDevBInit;
  const devBInitGate = new Promise((resolve) => {
    releaseDevBInit = resolve;
  });
  let devBInitReached;
  const devBInitReachedPromise = new Promise((resolve) => {
    devBInitReached = resolve;
  });

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    opened: true,
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
    replyDelayMs: 30,
  });
  // Simulate real WebHID: closing a handle suppresses subsequent inputreport delivery
  const devAListeners = new Set();
  devA.addEventListener = (type, fn) => {
    devA.calls.addEventListener += 1;
    if (type === 'inputreport') devAListeners.add(fn);
  };
  devA.removeEventListener = (type, fn) => {
    devA.calls.removeEventListener += 1;
    if (type === 'inputreport') devAListeners.delete(fn);
  };
  devA.sendReport = async () => {
    devA.calls.sendReport += 1;
    timeline.push('devA_probe_sendReport');
    setTimeout(() => {
      if (!devA.opened) return;
      for (const fn of [...devAListeners]) {
        fn({
          data: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
          device: devA,
          reportId: 0,
        });
      }
    }, 30);
  };
  devA.close = async () => {
    devA.calls.close += 1;
    timeline.push('devA_close_start');
    await new Promise((r) => setTimeout(r, 5));
    devA.opened = false;
  };

  const devB = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x1c24,
    productName: 'EWEADN ES68',
    replyData: makeMockReportBuffer({ snDigits: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] }),
    replyDelayMs: 5,
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            timeline.push('scan_getDevices');
            return [devA, devB];
          },
        },
      },
    });
    keyboardService.connected = true;
    keyboardService.device = devA;
    keyboardService.deviceInfo = { sn: '111111111111', name: 'Everglide AE64-MAX' };
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._activeConnectEpoch = null;
    keyboardService._activeClosePromise = null;
    keyboardService._connectableScanPromise = null;
    keyboardService.sdk = {
      deviceBase: { hidService: { device: devA, hidDevices: {} } },
      async init(devId) {
        timeline.push(`init_${devId}`);
        if (String(devId).includes(String(0x1c24))) {
          devBInitReached();
          await devBInitGate;
        }
      },
      async getDevicesInfo() {
        return { sn: '222222222222', name: 'EWEADN ES68' };
      },
      async closeDevice() {
        timeline.push('sdk_close_start');
        await new Promise((r) => setTimeout(r, 5));
        timeline.push('sdk_close_end');
      },
    };

    const connectBPromise = keyboardService.autoConnect(devB).then((ok) => {
      timeline.push('B_done');
      return ok;
    });
    await devBInitReachedPromise;

    const scanPromise = keyboardService.listConnectableDevices().then((list) => {
      timeline.push('scan_done');
      return list;
    });
    const closePromise = keyboardService.closeDevice().then(() => {
      timeline.push('close_done');
    });

    releaseDevBInit();
    const [okB, scanList] = await Promise.all([connectBPromise, scanPromise, closePromise]);

    assert.equal(okB, false);
    assert.equal(scanList.length, 2, `Expected 2 connectable devices, got ${scanList.length} (timeline: ${timeline.join(' -> ')})`);
    assert.equal(devA.opened, false);
    assert.ok(
      timeline.indexOf('scan_done') < timeline.indexOf('close_done'),
      `expected scan_done before close_done, got: ${timeline.join(' -> ')}`
    );
  } finally {
    releaseDevBInit?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});


test('H2: autoConnect() after closeDevice() does not coalesce onto invalidated _activeConnectPromise and queues behind closeDevice()', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  let releaseDevAInit;
  const devAInitGate = new Promise((resolve) => {
    releaseDevAInit = resolve;
  });
  let devAInitReached;
  const devAInitReachedPromise = new Promise((resolve) => {
    devAInitReached = resolve;
  });

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [devA];
          },
        },
      },
    });
    const hs = {
      device: null,
      hidDevices: {},
      isReconnecting: false,
      isInputReportListenerSetup: false,
      inputReportManager: null,
    };
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._activeConnectEpoch = null;
    keyboardService._activeClosePromise = null;
    keyboardService._connectableScanPromise = null;

    let initCallCount = 0;
    keyboardService.sdk = {
      deviceBase: { hidService: hs },
      async init(devId) {
        initCallCount += 1;
        timeline.push(`init_${initCallCount}_${devId}`);
        if (initCallCount === 1) {
          devAInitReached();
          await devAInitGate;
        }
      },
      async getDevicesInfo() {
        return { sn: '111111111111', name: 'Everglide AE64-MAX' };
      },
      async closeDevice() {
        timeline.push('sdk_close_start');
        await new Promise((r) => setTimeout(r, 10));
        timeline.push('sdk_close_end');
      },
    };

    const connectAPromise = keyboardService.autoConnect(devA).then((ok) => {
      timeline.push('A_done');
      return ok;
    });
    await devAInitReachedPromise;

    const closePromise = keyboardService.closeDevice().then(() => {
      timeline.push('close_done');
    });
    const autoNoArgPromise = keyboardService.autoConnect().then((ok) => {
      timeline.push('autoNoArg_done');
      return ok;
    });

    releaseDevAInit();
    const [okA, , okNoArg] = await Promise.all([connectAPromise, closePromise, autoNoArgPromise]);

    assert.equal(okA, false);
    assert.equal(okNoArg, true, `autoConnect() after closeDevice() must queue behind closeDevice() and connect (timeline: ${timeline.join(' -> ')})`);
    assert.equal(keyboardService.connected, true);
    assert.equal(keyboardService.device, devA);
    assert.ok(
      timeline.indexOf('close_done') < timeline.indexOf('autoNoArg_done'),
      `expected close_done before autoNoArg_done, got: ${timeline.join(' -> ')}`
    );
  } finally {
    releaseDevAInit?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

test('H7: autoConnect() after _resetDeviceHandle() does not coalesce onto epoch-invalidated _activeConnectPromise', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevState = snapshotKeyboardServiceState();
  const timeline = [];

  let releaseDevAInit;
  const devAInitGate = new Promise((resolve) => {
    releaseDevAInit = resolve;
  });
  let devAInitReached;
  const devAInitReachedPromise = new Promise((resolve) => {
    devAInitReached = resolve;
  });

  const devA = createFakeHidDevice({
    vendorId: 0x1ca6,
    productId: 0x300d,
    productName: 'Everglide AE64-MAX',
    replyData: makeMockReportBuffer({ snDigits: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }),
  });

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        hid: {
          async getDevices() {
            return [devA];
          },
        },
      },
    });
    const hs = {
      device: null,
      hidDevices: {},
      isReconnecting: false,
      isInputReportListenerSetup: false,
      inputReportManager: null,
    };
    keyboardService.connected = false;
    keyboardService.device = null;
    keyboardService.deviceInfo = null;
    keyboardService.isConnecting = false;
    keyboardService._isPerformingConnect = false;
    keyboardService.isResettingRate = false;
    keyboardService._calibrationActive = false;
    keyboardService._activeConnectPromise = null;
    keyboardService._activeConnectEpoch = null;
    keyboardService._activeClosePromise = null;
    keyboardService._connectableScanPromise = null;

    let initCallCount = 0;
    keyboardService.sdk = {
      deviceBase: { hidService: hs },
      async init(devId) {
        initCallCount += 1;
        timeline.push(`init_${initCallCount}_${devId}`);
        if (initCallCount === 1) {
          devAInitReached();
          await devAInitGate;
        }
      },
      async getDevicesInfo() {
        return { sn: '111111111111', name: 'Everglide AE64-MAX' };
      },
      async closeDevice() {},
    };

    const connectAPromise = keyboardService.autoConnect(devA).then((ok) => {
      timeline.push('A_done');
      return ok;
    });
    await devAInitReachedPromise;

    keyboardService._resetDeviceHandle();
    timeline.push('reset_called');

    const autoNoArgPromise = keyboardService.autoConnect().then((ok) => {
      timeline.push('autoNoArg_done');
      return ok;
    });

    releaseDevAInit();
    const [okA, okNoArg] = await Promise.all([connectAPromise, autoNoArgPromise]);

    assert.equal(okA, false);
    assert.equal(okNoArg, true, `autoConnect() after _resetDeviceHandle() must not reuse doomed promise (timeline: ${timeline.join(' -> ')})`);
    assert.equal(keyboardService.connected, true);
    assert.equal(keyboardService.device, devA);
  } finally {
    releaseDevAInit?.();
    restoreKeyboardServiceState(prevState);
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});