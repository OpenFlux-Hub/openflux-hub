import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cleanHardwareString,
  isGenericDevicePlaceholder,
  resolveHardwareNameOnly,
  resolveHardwareDeviceName,
  resolveHomeCardModelName,
} from '../../src/utils/deviceName.js';

test('F6: cleanHardwareString strips null bytes and trims whitespace', () => {
  assert.equal(cleanHardwareString('  Everglide AE64-MAX\0\0  '), 'Everglide AE64-MAX');
  assert.equal(cleanHardwareString('\0\0   '), '');
  assert.equal(cleanHardwareString(null), '');
});

test('F6: isGenericDevicePlaceholder identifies generic/fallback names vs real hardware names', () => {
  assert.equal(isGenericDevicePlaceholder(''), true);
  assert.equal(isGenericDevicePlaceholder('客制化方案键盘'), true);
  assert.equal(isGenericDevicePlaceholder('星闪 V3 方案键盘'), true);
  assert.equal(isGenericDevicePlaceholder('未录入键盘 (0x1CA6:0x300D)'), true);
  assert.equal(isGenericDevicePlaceholder('Custom_KB'), true);
  assert.equal(isGenericDevicePlaceholder('Everglide AE64-MAX'), false);
  assert.equal(isGenericDevicePlaceholder('江湾 AE64-MAX'), false);
});

test('F6: resolveHardwareDeviceName prioritizes real hardware USB/chip name over database preset model/name', () => {
  const name = resolveHardwareDeviceName({
    hardwareInfo: { sn: '123456789012', boardId: 42 },
    device: { productName: 'Everglide AE64-MAX\0\0', vendorId: 0x1ca6, productId: 0x300d },
    profile: { id: 'ae64', name: 'AE64 Preset Name', model: '客制化方案键盘' },
    matchedProduct: { name: 'DB Preset AE64', model: 'DB-AE64-MODEL' },
  });
  assert.equal(name, 'Everglide AE64-MAX');
});

test('F6: resolveHardwareDeviceName prioritizes hardwareInfo.name/model/deviceName over USB productName', () => {
  const name = resolveHardwareDeviceName({
    hardwareInfo: { name: 'AE64-MAX Real\0', sn: '998877665544' },
    device: { productName: 'USB Gaming Keyboard' },
    profile: { name: 'Database Name', model: 'DB Model' },
  });
  assert.equal(name, 'AE64-MAX Real');
});

test('F6: resolveHardwareNameOnly returns empty string when only generic placeholders exist', () => {
  const onlyPlaceholder = resolveHardwareNameOnly({
    hardwareInfo: { name: '客制化方案键盘' },
    device: { productName: '未录入键盘 (0x1CA6:0x300D)' },
  });
  assert.equal(onlyPlaceholder, '');
});

test('F6: resolveHardwareNameOnly does not treat DB-synthesized productName as hardware name when usbProductName is empty', () => {
  const res = resolveHardwareNameOnly({
    hardwareInfo: null,
    device: {
      usbProductName: '',
      hardwareName: '',
      productName: 'VICTKONG DV63 磁轴键盘',
    },
    hidDevice: { productName: '' },
  });
  assert.equal(res, '');
});

test('F6: resolveHomeCardModelName displays real hardware name intact even when DB model/brand fields are populated', () => {
  const devCard = {
    id: '7334:12301',
    vendorId: 0x1ca6,
    productId: 0x300d,
    hardwareName: '江湾 Everglide AE64-MAX',
    productName: '江湾 Everglide AE64-MAX',
    displayName: '江湾 Everglide AE64-MAX',
    brand: '江湾 Everglide',
    model: '客制化方案键盘',
    profile: { model: 'DB_AE64_PRESET', shortName: 'AE64' },
    connected: true,
  };
  const cardTitle = resolveHomeCardModelName(devCard, {
    hardwareInfo: { sn: '123456789012' },
    activeDevice: { vendorId: 0x1ca6, productId: 0x300d },
    isConnected: true,
  });
  assert.equal(cardTitle, '江湾 Everglide AE64-MAX');
});

test('F6: resolveHardwareDeviceName falls back cleanly to profile/fallback only when hardware name is absent', () => {
  const fallbackName = resolveHardwareDeviceName({
    hardwareInfo: null,
    device: { productName: '' },
    profile: { name: 'VICTKONG DV63 磁轴键盘', model: 'DV63' },
    matchedProduct: { name: 'Matched DV63' },
  });
  assert.equal(fallbackName, 'Matched DV63');

  const ultimateFallback = resolveHardwareDeviceName({
    hardwareInfo: null,
    device: null,
    profile: null,
    fallback: '客制化方案键盘',
  });
  assert.equal(ultimateFallback, '客制化方案键盘');
});
