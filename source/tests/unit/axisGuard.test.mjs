import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateAxisHardwareParams } from '../../src/utils/axisGuard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

test('F4: validateAxisHardwareParams rejects missing, zero, negative, or NaN axisV2Id / axisCoefficient without guessing', () => {
  assert.equal(validateAxisHardwareParams(null).valid, false);

  const missingV2 = validateAxisHardwareParams({ id: 257, name: '未标定轴', axisCoefficient: 22800 });
  assert.equal(missingV2.valid, false);
  assert.ok(missingV2.missingFields.includes('axisV2Id'));

  const zeroV2 = validateAxisHardwareParams({ id: 257, name: '零ID轴', axisV2Id: 0, axisCoefficient: 22800 });
  assert.equal(zeroV2.valid, false);
  assert.ok(zeroV2.missingFields.includes('axisV2Id'));

  const missingCoeff = validateAxisHardwareParams({ id: 257, name: '缺系数轴', axisV2Id: 4112 });
  assert.equal(missingCoeff.valid, false);
  assert.ok(missingCoeff.missingFields.includes('axisCoefficient'));

  const nanCoeff = validateAxisHardwareParams({ id: 257, name: 'NaN系数轴', axisV2Id: 4112, axisCoefficient: 'abc' });
  assert.equal(nanCoeff.valid, false);
  assert.ok(nanCoeff.missingFields.includes('axisCoefficient'));

  const missingBoth = validateAxisHardwareParams({ id: 10, name: '导入未知轴', maxTravel: 3.5 });
  assert.equal(missingBoth.valid, false);
  assert.deepEqual(missingBoth.missingFields, ['axisV2Id', 'axisCoefficient']);
});

test('F4: validateAxisHardwareParams accepts valid switch params and builds exact hardware overrides', () => {
  const res = validateAxisHardwareParams({
    id: 257,
    hardwareAxisId: 257,
    axisV2Id: 4112,
    axisRangeMax: 3430,
    axisCoefficient: 22800,
    maxTravel: 3.43,
    name: '磁玉轴',
  });
  assert.equal(res.valid, true);
  assert.deepEqual(res.missingFields, []);
  assert.deepEqual(res.params, {
    axis: 257,
    axisV2Id: 4112,
    axisRangeMax: 3430,
    axisCoefficient: 22800,
  });
});

test('F4: 100% of officialAxisCache.json, ae64AxisListV3.json, and babaoAxisListV3.json pass validateAxisHardwareParams', () => {
  const official = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'source/src/constants/officialAxisCache.json'), 'utf8'));
  const axes = Array.isArray(official.axes) ? official.axes : [];
  assert.ok(axes.length > 0);
  for (const sw of axes) {
    const check = validateAxisHardwareParams(sw);
    assert.equal(check.valid, true, `officialAxisCache switch failed: ${sw.name} (${check.reason})`);
  }

  for (const fileName of ['ae64AxisListV3.json', 'babaoAxisListV3.json']) {
    const groups = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'source/src/constants', fileName), 'utf8'));
    assert.ok(Array.isArray(groups) && groups.length > 0);
    for (const grp of groups) {
      for (const item of grp.list || []) {
        const detail = Array.isArray(item.aixsDetail) ? item.aixsDetail[0] : null;
        const normalized = {
          id: item.axis_id,
          hardwareAxisId: item.axis_id,
          name: item.axis_name,
          axisV2Id: detail?.axis_id,
          axisRangeMax: detail?.axis_range_max || item.axis_range_max,
          axisCoefficient: detail?.axis_coefficient,
        };
        const check = validateAxisHardwareParams(normalized);
        assert.equal(check.valid, true, `${fileName} switch failed: ${item.axis_name} (${check.reason})`);
      }
    }
  }
});

test('F4: App.jsx executeApplyAxisToKeys guards missing axis params and does not guess id << 4 or 20000', () => {
  const appSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/App.jsx'), 'utf8');
  const start = appSrc.indexOf('const executeApplyAxisToKeys');
  const end = appSrc.indexOf('const handleConfirmNonFactorySwitch');
  assert.ok(start > -1 && end > start);
  const block = appSrc.slice(start, end);
  assert.match(block, /validateAxisHardwareParams/);
  assert.doesNotMatch(block, /<<\s*4/);
  assert.doesNotMatch(block, /\|\|\s*20000/);
});

test('F4.1: validateAxisHardwareParams rejects boolean, array, and non-numeric inputs for axisV2Id / axisCoefficient', () => {
  const boolV2 = validateAxisHardwareParams({ id: 10, axisV2Id: true, axisCoefficient: 20000 });
  assert.equal(boolV2.valid, false);
  assert.ok(boolV2.missingFields.includes('axisV2Id'));

  const boolCoeff = validateAxisHardwareParams({ id: 10, axisV2Id: 4112, axisCoefficient: true });
  assert.equal(boolCoeff.valid, false);
  assert.ok(boolCoeff.missingFields.includes('axisCoefficient'));

  const arrV2 = validateAxisHardwareParams({ id: 10, axisV2Id: [4112], axisCoefficient: [20000] });
  assert.equal(arrV2.valid, false);
  assert.deepEqual(arrV2.missingFields, ['axisV2Id', 'axisCoefficient']);

  const blankStr = validateAxisHardwareParams({ id: 10, axisV2Id: '   ', axisCoefficient: '' });
  assert.equal(blankStr.valid, false);
  assert.deepEqual(blankStr.missingFields, ['axisV2Id', 'axisCoefficient']);

  assert.equal(validateAxisHardwareParams([]).valid, false);
});
