import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SPARKLINK_USAGE_PAGE,
  buildMockSparklinkDeepProbeResult,
  buildSparklinkAxisCatalog,
  buildSparklinkPcbAdapter,
  fetchSparklinkCloudAxisList,
  inferSparklinkLayoutMeta,
  isSparklinkProbeTarget,
  runSparklinkDeepProbe,
} from '../../src/services/sparklinkDeepProbeService.js';
import { normalizeHidDescriptor, normalizeSerialDescriptor } from '../../src/services/hidProbeService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('isSparklinkProbeTarget accurately distinguishes SparkLink 0xFFB0 from non-SparkLink devices', () => {
  const spDev = normalizeHidDescriptor({
    vendorId: 0x1ca6,
    productId: 0x3009,
    productName: 'Su66 Max',
    collections: [
      { usagePage: 0x0001, usage: 0x0006, inputReports: [{ reportId: 0, byteLength: 8 }] },
      { usagePage: SPARKLINK_USAGE_PAGE, usage: 0x0001, inputReports: [{ reportId: 0, byteLength: 64 }] },
    ],
  });
  assert.equal(isSparklinkProbeTarget(spDev), true);

  const otherVendorWithFfb0 = normalizeHidDescriptor({
    vendorId: 0x2222,
    productId: 0x3333,
    productName: 'Custom HE',
    collections: [{ usagePage: 0xffb0, usage: 0x0001, inputReports: [] }],
  });
  assert.equal(isSparklinkProbeTarget(otherVendorWithFfb0), true);

  const mchose = normalizeHidDescriptor({
    vendorId: 0x3837,
    productId: 0x3020,
    productName: 'MCHOSE God 60',
    collections: [{ usagePage: 0x0001, usage: 0x0000, inputReports: [{ reportId: 0, byteLength: 64 }] }],
  });
  assert.equal(isSparklinkProbeTarget(mchose), false);

  const via = normalizeHidDescriptor({
    vendorId: 0x2f5a,
    productId: 0x8104,
    productName: 'CustomQMK 75',
    collections: [{ usagePage: 0xff60, usage: 0x0061, inputReports: [{ reportId: 0, byteLength: 32 }] }],
  });
  assert.equal(isSparklinkProbeTarget(via), false);

  const serial = normalizeSerialDescriptor({ usbVendorId: 0x1d50, usbProductId: 0x615e });
  assert.equal(isSparklinkProbeTarget(serial), false);
});

test('inferSparklinkLayoutMeta maps key counts to standard layout categories', () => {
  assert.equal(inferSparklinkLayoutMeta(61).layoutCategory, '61keys');
  assert.equal(inferSparklinkLayoutMeta(64).layoutCategory, '64keys');
  assert.equal(inferSparklinkLayoutMeta(68).layoutCategory, '68keys');
  assert.equal(inferSparklinkLayoutMeta(81).layoutCategory, '75keys');
  assert.equal(inferSparklinkLayoutMeta(82).layoutCategory, '75keys');
  assert.equal(inferSparklinkLayoutMeta(84).layoutCategory, '80keys');
  assert.equal(inferSparklinkLayoutMeta(87).layoutCategory, '87keys');
  assert.equal(inferSparklinkLayoutMeta(98).layoutCategory, '98keys');
  assert.equal(inferSparklinkLayoutMeta(104).layoutCategory, '104keys');
  assert.equal(inferSparklinkLayoutMeta(0).layoutCategory, 'generic');
});

test('runSparklinkDeepProbe extracts DevLab-compatible PCB adapter & axis catalog with zero SN leak', async () => {
  let calibrationEndCalled = false;
  const fakeSdk = {
    async getDevicesInfo() {
      return {
        boardId: 0x00303009,
        type: 2,
        subType: 1,
        appVersion: 'v2.5.1',
        pcbVersion: 'revC',
        timestamp: '2026-11-01',
        sn: 'SECRET-CHIP-SN-ABC123',
      };
    },
    async getProtocolVersion() {
      return { mainVersion: 2, subVersion: 1, hardwareVersion: 1, softwareVersion: 2 };
    },
    async getDeviceFeature() {
      return { magneticAxis: true, tripleMode: false, screen: false };
    },
    async getKeyLayoutStyle({ row }) {
      if (row === 0) {
        return {
          keyLayoutStyle: [
            { row: 0, col: 0, ratio: 12, type: 'knob' }, // must be excluded
            { row: 0, col: 0, ratio: 1, type: 'key' },   // empty cell must be excluded
            { row: 1, col: 0, ratio: 1, type: 'key' },
            { row: 1, col: 1.25, ratio: 1, type: 'key' },
          ],
        };
      }
      if (row === 1) {
        return {
          keyLayoutStyle: [
            { row: 2, col: 0, ratio: 1.5, type: 'key' },
            { row: 2, col: 1.5, ratio: 1, type: 'key' },
          ],
        };
      }
      return { keyLayoutStyle: [] };
    },
    async getDefaultKeyLayout({ fn, row }) {
      if (row === 0) return { keyCodes: fn === 0 ? [41, 30] : [58, 59] };
      return { keyCodes: null };
    },
    async getDoubleLighting() {
      return { doubleLighting: 1 };
    },
    async getLightingArea() {
      return { areas: [{ index: 0, areaName: 'Keyboard', rows: 2, cols: 2 }] };
    },
    async getAxisList() {
      return { list: [101, 102] };
    },
    async getDefaultAxis() {
      return { id: 1 };
    },
    async getRateOfReturnList() {
      return { list: [4, 5, 6, 7] };
    },
    async getUSBModeStatus() {
      return { mode: 'wired' };
    },
    async getConfigList() {
      return { total: 4, list: ['Config1', 'Config2', 'Config3', 'Config4'] };
    },
    async getConfig() {
      return { key: 'Config2' };
    },
    async getShakeOptimizationSwitch() {
      return 1;
    },
    async calibrationEnd() {
      calibrationEndCalled = true;
    },
  };

  const fakeFetch = async (url, init) => {
    assert.match(String(url), /api\.sparklinkplayjoy\.com\/api\/v1\/getAxisListV3/);
    assert.equal(init?.headers?.['Xs-API-Key'], '860DE3DB584158536BC89030D8640E29');
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          code: 200,
          data: [
            {
              type_name: '佳达隆',
              list: [
                { axis_id: 101, axis_name: '磁玉 Pro', axis_range_max: 3500, axis_color: '#10b981', aixsDetail: [{ axis_id: 1616, axis_coefficient: 20480 }] },
                { axis_id: 102, axis_name: '磁玉 Gaming', axis_range_max: 3400, axis_color: '#0ea5e9', aixsDetail: [{ axis_id: 1632, axis_coefficient: 21000 }] },
              ],
            },
            {
              type_name: '其它',
              list: [
                // duplicate axis_id 101 must be deduplicated
                { axis_id: 101, axis_name: '磁玉 Pro', axis_range_max: 3500, axis_color: '#10b981', aixsDetail: [{ axis_id: 1616, axis_coefficient: 20480 }] },
              ],
            },
          ],
        };
      },
    };
  };

  const hidDevice = {
    vendorId: 0x1ca6,
    productId: 0x3009,
    productName: 'Su66 Max',
    manufacturerName: 'SparkLink',
    serialNumber: 'SECRET-USB-SN-XYZ999',
    collections: [{ usagePage: 0xffb0, usage: 0x01 }],
  };

  const res = await runSparklinkDeepProbe({
    hidDevice,
    sdkInstance: fakeSdk,
    fetchImpl: fakeFetch,
    brand: 'TestBrand',
    model: 'Su66 Max',
  });

  assert.equal(calibrationEndCalled, false, 'Deep probe must be strictly read-only and never call calibrationEnd');
  assert.equal(res.ok, true);
  assert.equal(res.offlineAxisFallback, false);
  assert.equal(res.summary.keyCount, 4, 'Knob and empty cell must be excluded from physicalKeys');
  assert.equal(res.summary.switchCount, 2, 'Duplicate axis_id must be deduplicated');
  assert.equal(res.pcbAdapter.meta.snIncluded, false);
  assert.equal(res.axisCatalog.format, 'sparklink-axis-catalog');
  assert.equal(res.axisCatalog.meta.snIncluded, false);
  assert.equal(res.pcbAdapter.matrixLayout.rawRowScanDump, undefined, 'Must omit giant rawRowScanDump');
  assert.equal(res.pcbAdapter.lightingTopology.isDoubleLighting, true);
  assert.equal(res.pcbAdapter.performanceSpec.boardConfigSlots.current, 'Config2');
  assert.equal(res.pcbAdapter.axisAndCalibration.defaultAxis.name, '磁玉 Pro');

  const fullText = JSON.stringify(res);
  assert.equal(fullText.includes('SECRET-CHIP-SN-ABC123'), false);
  assert.equal(fullText.includes('SECRET-USB-SN-XYZ999'), false);
});

test('fetchSparklinkCloudAxisList and runSparklinkDeepProbe degrade gracefully when offline', async () => {
  const offlineFetch = async () => {
    throw new Error('ENOTFOUND api.sparklinkplayjoy.com');
  };

  const cloudRes = await fetchSparklinkCloudAxisList({
    boardId: 0x00303009,
    vendorId: 0x1ca6,
    productId: 0x3009,
    fetchImpl: offlineFetch,
  });
  assert.equal(cloudRes.ok, false);
  assert.equal(cloudRes.offline, true);
  assert.deepEqual(cloudRes.switches, []);

  const mockResult = buildMockSparklinkDeepProbeResult({
    vendorId: 0x1ca6,
    productId: 0x3009,
    productName: 'Su66 Max',
  });
  assert.equal(mockResult.ok, true);
  assert.equal(mockResult.pcbAdapter.meta.snIncluded, false);
  assert.equal(mockResult.axisCatalog.format, 'sparklink-axis-catalog');
  assert.equal(JSON.stringify(mockResult).includes('MOCK-MUST-BE-STRIPPED'), false);

  const builtPcb = buildSparklinkPcbAdapter({
    vendorId: 0x1ca6,
    productId: 0x3009,
    chipInfo: { boardId: 123, sn: 'LEAK-CHECK' },
  });
  const builtAxis = buildSparklinkAxisCatalog({
    vendorId: 0x1ca6,
    productId: 0x3009,
    categories: [],
    switches: [],
  });
  assert.equal(JSON.stringify(builtPcb).includes('LEAK-CHECK'), false);
  assert.equal(builtAxis.format, 'sparklink-axis-catalog');
});

test('sparklinkDeepProbeService contains zero emojis and zero native dialogs', () => {
  const fp = path.join(SOURCE_ROOT, 'src/services/sparklinkDeepProbeService.js');
  const content = fs.readFileSync(fp, 'utf8');
  assert.doesNotMatch(content, /\p{Extended_Pictographic}/u);
  assert.doesNotMatch(content, /(?<![\w$.])(?:alert|confirm|prompt)\s*\(/);
});
