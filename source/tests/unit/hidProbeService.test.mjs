import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  PROBE_SCHEMA_VERSION,
  generateProbeReportId,
  isPlaceholderSerial,
  sanitizeSerialInfo,
  sanitizeWebDriverMeta,
  stripLocalPaths,
  classifyCollectionChannel,
  inferDeviceRole,
  normalizeHidDescriptor,
  normalizeSerialDescriptor,
  classifyProbeTriage,
  computePacketDiff,
  evaluateProbeSafety,
  createProbeAuditTrail,
  buildAiReadyProbeReport,
  buildWebDriverMockProfile,
  generateWebDriverShimScript,
  buildMockProbeDevices,
} from '../../src/services/hidProbeService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');
const REPO_ROOT = path.resolve(SOURCE_ROOT, '..');

const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const ALLOWED_SYMBOLS = new Set([
  '\u2194', '\u2195', '\u2196', '\u2197', '\u2198', '\u2199',
  '\u2192', '\u2190', '\u2191', '\u2193',
  '\u2713', '\u2714', '\u2717', '\u2718',
  '\u00D7', '\u2122', '\u00A9', '\u00AE',
]);

test('report ID format and serial number redaction protect privacy', () => {
  const id = generateProbeReportId(new Date('2026-12-26T10:00:00Z'));
  assert.match(id, /^OF-20261226-[A-HJ-NP-Z2-9]{4}$/);

  assert.equal(isPlaceholderSerial('0123456789'), true);
  assert.equal(isPlaceholderSerial('00000000'), true);
  assert.equal(isPlaceholderSerial(''), true);
  assert.equal(isPlaceholderSerial(null), true);
  assert.equal(isPlaceholderSerial('AAAAAA'), true);
  assert.equal(isPlaceholderSerial('REAL-SN-12345'), false);

  const realSn = sanitizeSerialInfo('SECRET-HW-SN-8899');
  assert.equal(realSn.present, true);
  assert.equal(realSn.isPlaceholder, false);
  assert.equal(JSON.stringify(realSn).includes('SECRET-HW-SN-8899'), false);

  assert.equal(
    stripLocalPaths('err at C:\\Users\\Alice\\Desktop\\log.txt and /home/alice/test.json'),
    'err at <redacted-path> and <redacted-path>'
  );
});

test('collection classification blocks system input pages and separates VIA/SparkLink/vendor channels', () => {
  assert.equal(classifyCollectionChannel({ usagePage: 0x0001, usage: 0x0006 }).allowed, false);
  assert.equal(classifyCollectionChannel({ usagePage: 0x0001, usage: 0x0006 }).kind, 'system-input');
  assert.equal(classifyCollectionChannel({ usagePage: 0x0001, usage: 0x0002 }).allowed, false);
  assert.equal(classifyCollectionChannel({ usagePage: 0x000c, usage: 0x0001 }).kind, 'media-audio');
  assert.equal(classifyCollectionChannel({ usagePage: 0xff60, usage: 0x0061 }).kind, 'via-raw-hid');
  assert.equal(classifyCollectionChannel({ usagePage: 0xff60, usage: 0x0061 }).allowed, true);
  assert.equal(classifyCollectionChannel({ usagePage: 0xffb0, usage: 0x0001 }).kind, 'sparklink-vendor');
  assert.equal(classifyCollectionChannel({ usagePage: 0x0001, usage: 0x0000 }).allowed, true);
});

test('device role inference and L1/L2/L3 triage work across God 60, dongle, MagDock, VIA, ZMK, L2, K20 GT, and SparkLink', () => {
  const mocks = buildMockProbeDevices();
  assert.equal(mocks.length, 7);

  const byPid = new Map(mocks.map((d) => [d.productId, d]));
  assert.equal(byPid.get(0x3009).deviceRole, 'primary');
  assert.equal(byPid.get(0x3009).triage.tier, 'L1');
  assert.equal(byPid.get(0x3009).triage.matchedProtocol, 'sparklink-v2');
  assert.equal(byPid.get(0x3020).deviceRole, 'primary');
  assert.equal(byPid.get(0x3020).triage.tier, 'L1');
  assert.equal(byPid.get(0x3020).triage.matchedProtocol, 'mchose-glw');

  assert.equal(byPid.get(0x1014).deviceRole, 'dongle');
  assert.equal(byPid.get(0x1014).triage.tier, 'L1');
  assert.equal(byPid.get(0x1014).triage.matchedProtocol, 'mchose-ms-new-v3');

  assert.equal(byPid.get(0x1012).deviceRole, 'companion');
  assert.equal(byPid.get(0x1012).triage.tier, 'L1');
  assert.equal(byPid.get(0x1012).triage.matchedProtocol, 'mchose-magdock');

  assert.equal(byPid.get(0x8104).triage.tier, 'L1');
  assert.equal(byPid.get(0x8104).triage.matchedProtocol, 'via-vial-raw-hid');

  assert.equal(byPid.get(0x0a01).triage.tier, 'L2');
  assert.equal(byPid.get(0x60c6).triage.tier, 'L3');
  assert.equal(byPid.get(0x60c6).deviceRole, 'companion');

  const serial = normalizeSerialDescriptor({ usbVendorId: 0x1d50, usbProductId: 0x615e });
  assert.equal(serial.triage.tier, 'L1');
  assert.equal(serial.triage.matchedProtocol, 'zmk-studio-serial');
  assert.equal(inferDeviceRole({ productName: 'Generic 2.4G Receiver' }), 'dongle');
});

test('packet diff, safety guard, audit trail, and AI-Ready JSON export behave deterministically', () => {
  const diff = computePacketDiff(
    new Uint8Array([0x01, 0x10, 0x20, 0xff]),
    new Uint8Array([0x01, 0x18, 0x20, 0x00])
  );
  assert.equal(diff.changedCount, 2);
  assert.deepEqual(diff.changes, [
    { offset: 1, prevHex: '0x10', nextHex: '0x18', xorHex: '0x08' },
    { offset: 3, prevHex: '0xFF', nextHex: '0x00', xorHex: '0xFF' },
  ]);

  assert.equal(evaluateProbeSafety({ usagePage: 0x0001, usage: 0x0006 }).allowed, false);
  assert.equal(evaluateProbeSafety({ usagePage: 0x0001, usage: 0x0002 }).allowed, false);
  assert.equal(evaluateProbeSafety({ opName: 'enterBootloader' }).allowed, false);
  assert.equal(evaluateProbeSafety({ opName: 'dfuWrite' }).allowed, false);
  assert.equal(evaluateProbeSafety({ opName: 'eraseCalibrationFlash' }).allowed, false);
  assert.equal(evaluateProbeSafety({ payload: new Uint8Array([0x55, 0xaa, 0xdf]) }).allowed, false);
  assert.equal(evaluateProbeSafety({ usagePage: 0xff60, usage: 0x0061, opName: 'readReport' }).allowed, true);

  const trail = createProbeAuditTrail();
  trail.record('scan', 'Scanned C:\\Users\\Bob\\dev');
  trail.record('guard', 'Blocked DFU', { blocked: true });
  assert.equal(trail.getStats().total, 2);
  assert.equal(trail.getStats().blockedCount, 1);

  const dev = normalizeHidDescriptor({
    vendorId: 0x4321,
    productId: 0x0a01,
    productName: 'NovaPad',
    serialNumber: 'TOP-SECRET-SERIAL-XYZ',
    collections: [{ usagePage: 0xffa8, usage: 0x0002, inputReports: [{ reportId: 0, byteLength: 64 }] }],
  });

  const report = buildAiReadyProbeReport({
    appVersion: '1.2.0',
    devices: [dev],
    auditEntries: trail.getEntries(),
    submitterName: '测试玩家 C:\\Users\\Bob',
    hardwareChecklist: { notes: 'log at C:\\Users\\Bob\\trace.json' },
  });
  const text = JSON.stringify(report);
  assert.equal(report.schemaVersion, PROBE_SCHEMA_VERSION);
  assert.match(report.reportId, /^OF-\d{8}-[A-HJ-NP-Z2-9]{4}$/);
  assert.equal(report.submitterName.includes('测试玩家'), true);
  assert.equal(text.includes('TOP-SECRET-SERIAL-XYZ'), false);
  assert.equal(text.includes('C:\\Users\\Bob'), false);
  assert.equal(report.privacyVerification.realSerialStripped, true);
  assert.equal(report.privacyVerification.localPathsStripped, true);
  assert.equal(report.privacyVerification.systemInputSkipped, true);
  assert.equal(classifyProbeTriage(dev).tier, 'L2');
});

test('web driver simulation profile and DevTools shim script preserve HID items and sanitize secrets', () => {
  const safeMeta = sanitizeWebDriverMeta({
    hasOfficialWebDriver: true,
    officialWebDriverUrl: 'https://hub.example.com/driver',
    reportedBrand: 'DemoBrand',
    reportedModel: 'NovaPad 68 HE',
  });
  assert.equal(safeMeta.hasOfficialWebDriver, true);
  assert.equal(safeMeta.officialWebDriverUrl, 'https://hub.example.com/driver');

  const badUrlMeta = sanitizeWebDriverMeta({
    hasOfficialWebDriver: true,
    officialWebDriverUrl: 'javascript:alert(1)',
  });
  assert.equal(badUrlMeta.officialWebDriverUrl, '');

  const dev = normalizeHidDescriptor({
    vendorId: 0x4321,
    productId: 0x0a01,
    productName: 'NovaPad 68 HE',
    serialNumber: 'PRIVATE-SN-7788',
    collections: [
      {
        usagePage: 0xffa8,
        usage: 0x0002,
        inputReports: [{ reportId: 5, items: [{ reportSize: 8, reportCount: 64, usagePage: 0xffa8, usages: [1] }] }],
        outputReports: [{ reportId: 5, byteLength: 64 }],
      },
    ],
  });
  assert.equal(dev.collections[0].inputReports[0].items.length, 1);
  assert.equal(dev.collections[0].inputReports[0].items[0].reportCount, 64);
  assert.equal(dev.collections[0].outputReports[0].items[0].reportCount, 64);

  const mockProfile = buildWebDriverMockProfile(dev, safeMeta);
  assert.equal(mockProfile.virtualHidDevice.vendorId, 0x4321);
  assert.equal(mockProfile.virtualHidDevice.productId, 0x0a01);
  assert.equal(JSON.stringify(mockProfile).includes('PRIVATE-SN-7788'), false);

  const report = buildAiReadyProbeReport({
    devices: [dev],
    webDriverMeta: safeMeta,
  });
  assert.equal(report.webDriverSimulation.hasOfficialWebDriver, true);
  assert.equal(report.webDriverSimulation.virtualHidDevices.length, 1);
  assert.equal(report.reportKind, 'web-driver-sim');
  assert.equal(report.sparklinkDeep, undefined);
  assert.equal(JSON.stringify(report).includes('PRIVATE-SN-7788'), false);

  const spReport = buildAiReadyProbeReport({
    devices: [dev],
    sparklinkDeepData: {
      pcbAdapter: { meta: { snIncluded: false }, matrixLayout: { totalKeys: 68 } },
      axisCatalog: { format: 'sparklink-axis-catalog', meta: { snIncluded: false }, switches: [{ axisId: 1, name: '磁玉 Pro' }] },
    },
  });
  assert.equal(spReport.reportKind, 'sparklink-deep');
  assert.equal(spReport.webDriverSimulation.hasOfficialWebDriver, false);
  assert.equal(spReport.sparklinkDeep.pcbAdapter.matrixLayout.totalKeys, 68);
  assert.equal(spReport.sparklinkDeep.axisCatalog.switches.length, 1);

  const genericReport = buildAiReadyProbeReport({ devices: [dev] });
  assert.equal(genericReport.reportKind, 'generic-hid');
  assert.equal(genericReport.sparklinkDeep, undefined);

  const shim = generateWebDriverShimScript(dev, safeMeta);
  assert.doesNotThrow(() => new vm.Script(shim), 'generated DevTools shim must be valid JS');
  assert.equal(shim.includes('__OPENFLUX_MOCK_LOG__'), true);
  assert.equal(shim.includes('__OPENFLUX_EXPORT_TRACE__'), true);
  assert.equal(shim.includes('sendReport'), true);
  assert.equal(shim.includes('PRIVATE-SN-7788'), false);
});

test('probe service, workspace UI, and offline HTML contain zero emojis and zero blocking dialogs', () => {
  const files = [
    path.join(SOURCE_ROOT, 'src/services/hidProbeService.js'),
    path.join(SOURCE_ROOT, 'src/components/HidProbeWorkspace.jsx'),
    ...(fs.existsSync(path.join(REPO_ROOT, 'tools/ai-adapter-kit/hid-fingerprint.html'))
      ? [path.join(REPO_ROOT, 'tools/ai-adapter-kit/hid-fingerprint.html')]
      : []),
  ];
  const dialogRe = /(?<![\w$.])(?:(?:window|globalThis|self)\s*\.\s*)?(?:alert|confirm|prompt)\s*\(/g;

  for (const fp of files) {
    const content = fs.readFileSync(fp, 'utf8');
    const emojis = [];
    for (const m of content.matchAll(EMOJI_RE)) {
      if (!ALLOWED_SYMBOLS.has(m[0])) emojis.push(m[0]);
    }
    assert.deepEqual(emojis, [], `${fp} must contain zero emojis`);
    dialogRe.lastIndex = 0;
    const dialogs = content.match(dialogRe) || [];
    assert.deepEqual(dialogs, [], `${fp} must not call alert/confirm/prompt`);
  }

  // Raw server upload URL input must stay hidden from user-facing probe UIs
  const wsSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/HidProbeWorkspace.jsx'), 'utf8');
  assert.doesNotMatch(wsSrc, /placeholder="http:\/\/\d{1,3}(?:\.\d{1,3}){3}:3220\/api\/probe-reports"/);
  assert.equal(wsSrc.includes('probe-upload-notice'), true);
  assert.equal(wsSrc.includes('probe-upload-receipt'), true);

  const htmlPath = path.join(REPO_ROOT, 'tools/ai-adapter-kit/hid-fingerprint.html');
  if (fs.existsSync(htmlPath)) {
    const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
    assert.equal(htmlSrc.includes('id="inpUploadUrl"'), false);
    assert.equal(htmlSrc.includes('id="inpSubmitterName"'), true);
  }
});
