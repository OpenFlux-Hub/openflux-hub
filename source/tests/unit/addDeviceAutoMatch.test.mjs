import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('AddDeviceModal is refactored to independent modal with plugin auto-matching, dual view, and zero 624-item manual binding catalog', () => {
  const modalSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/AddDeviceModal.jsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');

  // Remains independent modal dialog (not full-page)
  assert.ok(modalSrc.includes('role="dialog"'), 'AddDeviceModal must remain an independent modal dialog');
  assert.ok(modalSrc.includes('data-testid="add-device-modal"'), 'AddDeviceModal must expose add-device-modal testid');

  // Removes old 624-item manual binding catalog and emojis
  assert.equal(modalSrc.includes('绑定并进入驱动'), false, 'must remove legacy manual binding button');
  assert.equal(modalSrc.includes('SPARKLINK_ECOSYSTEM_PRODUCTS'), false, 'must not dump 624 SparkLink product cards');
  assert.equal(/\p{Extended_Pictographic}/u.test(modalSrc), false, 'AddDeviceModal must contain zero emojis');

  // Dual-view switcher (Smart Match Detail | Installed Plugins Overview)
  assert.ok(modalSrc.includes('智能匹配详情'), 'must include Smart Match Detail tab');
  assert.ok(modalSrc.includes('已装插件能力总览'), 'must include Installed Plugins Overview tab');
  assert.ok(modalSrc.includes('data-testid="add-device-plugins-overview"'), 'must render plugins overview container');
  assert.ok(modalSrc.includes('resolveDetectedDeviceStatus'), 'must use multi-brand auto-match resolver');
  assert.ok(modalSrc.includes('deviceHubManager.classifyDevice'), 'must delegate to DeviceHubManager.classifyDevice');

  // App.jsx passes extension ecosystem props into AddDeviceModal
  assert.ok(appSrc.includes('onConnectSpecific={async (dev) => {'), 'App.jsx must pass onConnectSpecific to AddDeviceModal');
  assert.match(appSrc, /<AddDeviceModal[\s\S]{0,420}extensionInstalledState=\{extensionInstalledMap\}/);
});
