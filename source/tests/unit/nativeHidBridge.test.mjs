import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { createHostServices, HostPermissionError, ModuleRegistry } from '../../src/shell/index.js';
import { verifyExtension } from '../../tools/verify-ext.mjs';

const require = createRequire(import.meta.url);
const { createNativeDaemonManager } = require('../../electron/nativeDaemonManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');
const DAEMON_EXE = path.join(SOURCE_ROOT, 'electron/bin/openflux-daemon.exe');
const HAS_DAEMON = fs.existsSync(DAEMON_EXE);
const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('HostServices.nativeHid enforces permission, exact VID:PID filters, and byte conversion', async () => {
  const calls = [];
  const fakeBackend = {
    enumerate: async (payload) => {
      calls.push(['enumerate', payload]);
      return { ok: true, devices: [{ path: '\\\\?\\hid#vid_1532&pid_00c0#', vendorId: 0x1532, productId: 0x00c0 }] };
    },
    sendFeature: async (payload) => {
      calls.push(['sendFeature', payload]);
      return { ok: true, written: 91 };
    },
    getFeature: async (payload) => {
      calls.push(['getFeature', payload]);
      return { ok: true, bytes: [0, 2, 0x07, 0x80] };
    },
    exchangeFeature: async (payload) => {
      calls.push(['exchangeFeature', payload]);
      return { ok: true, bytes: [0, 2, 0, 88] };
    },
    sendOutput: async (payload) => {
      calls.push(['sendOutput', payload]);
      return { ok: true, written: 33 };
    },
    readInput: async (payload) => {
      calls.push(['readInput', payload]);
      return { ok: true, bytes: [1, 2, 3] };
    },
  };

  // Without permission
  const deniedHost = createHostServices('demo-mouse', {
    id: 'demo-mouse',
    permissions: ['storage'],
    nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0 }],
  }, { nativeHid: fakeBackend });
  assert.equal(deniedHost.nativeHid.isAvailable(), false);
  await assert.rejects(() => deniedHost.nativeHid.enumerate(), HostPermissionError);

  // With permission but missing exact productId
  const wildcardHost = createHostServices('demo-mouse', {
    id: 'demo-mouse',
    permissions: ['nativeHid'],
    nativeHidFilters: [{ vendorId: 0x1532 }],
  }, { nativeHid: fakeBackend });
  assert.equal(wildcardHost.nativeHid.isAvailable(), false);
  await assert.rejects(() => wildcardHost.nativeHid.enumerate(), /exact VID:PID/);

  // Valid exact policy
  const okHost = createHostServices('razer-mouse', {
    id: 'razer-mouse',
    permissions: ['nativeHid'],
    nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0, usagePage: 0x0001, usage: 0x0002 }],
  }, { nativeHid: fakeBackend });
  assert.equal(okHost.nativeHid.isAvailable(), true);

  const devs = await okHost.nativeHid.enumerate();
  assert.equal(devs.length, 1);
  await okHost.nativeHid.sendFeatureReport(devs[0].path, 0, new Uint8Array([0x00, 0x1f, 0x07]));
  const feat = await okHost.nativeHid.getFeatureReport(devs[0].path, 0, 91);
  assert.ok(feat instanceof Uint8Array);
  assert.equal(feat[3], 0x80);
  const ex = await okHost.nativeHid.exchangeFeatureReport(devs[0].path, 0, new Uint8Array([1, 2]), 25);
  assert.equal(ex[3], 88);
  await okHost.nativeHid.sendOutputReport(devs[0].path, 0, new Uint8Array([9, 8]));
  const inp = await okHost.nativeHid.readInputReport(devs[0].path, 300);
  assert.deepEqual(Array.from(inp), [1, 2, 3]);
  assert.equal(calls.length, 6);
  assert.deepEqual(calls[1][1].bytes, [0x00, 0x1f, 0x07]);
});

test('ModuleRegistry.getAggregatedNativeHidPolicies only collects enabled exact VID:PID modules', () => {
  const registry = new ModuleRegistry();
  registry.register({
    manifest: {
      id: 'razer-mouse',
      type: 'device',
      name: 'Razer Test',
      vendor: 'razer',
      category: 'mouse',
      version: '1.0.0',
      sdkApiVersion: 1,
      entry: './index.js',
      permissions: ['nativeHid'],
      nativeHidFilters: [
        { vendorId: 0x1532, productId: 0x00c0, usagePage: 0x0001, usage: 0x0002 },
        { vendorId: 0x1532 },
        { vendorId: 0x1532, productId: 0x00c0, usagePage: 0x0001, usage: 0x0002 },
      ],
    },
    match: () => ({ matched: false }),
  });
  registry.register({
    manifest: {
      id: 'disabled-mouse',
      type: 'device',
      name: 'Disabled Mouse',
      vendor: 'demo',
      category: 'mouse',
      version: '1.0.0',
      sdkApiVersion: 1,
      entry: './index.js',
      permissions: ['nativeHid'],
      nativeHidFilters: [{ vendorId: 0x046d, productId: 0xc547 }],
    },
    match: () => ({ matched: false }),
  });
  registry.setEnabled('disabled-mouse', false);

  const policies = registry.getAggregatedNativeHidPolicies();
  assert.equal(policies.length, 1);
  assert.equal(policies[0].extensionId, 'razer-mouse');
  assert.equal(policies[0].nativeHidFilters.length, 1);
  assert.equal(policies[0].nativeHidFilters[0].productId, 0x00c0);
});

test('verify-ext accepts pure nativeHid device with exact VID:PID and rejects wildcards or missing perm', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'of-nativehid-'));
  try {
    const writeExt = (manifest) => {
      fs.writeFileSync(path.join(tmpDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
      fs.writeFileSync(
        path.join(tmpDir, 'entry.mjs'),
        `export const manifest = ${JSON.stringify(manifest)};\n` +
        `export function match() { return { matched: false }; }\n` +
        `export const mockDevices = [{ deviceKey: 'razer-mouse:mouse:hid:1532:00c0:Viper', extensionId: 'razer-mouse', vendorName: 'Razer', displayName: 'Viper V3 Pro (Mock)', category: 'mouse', isMock: true, connected: false, hasBattery: false, batteryPercent: null }];\n` +
        `export default { manifest, match, mockDevices };\n`
      );
    };

    writeExt({
      id: 'razer-mouse',
      type: 'device',
      supportMode: 'standalone-driver',
      name: 'Razer Viper Test',
      vendor: 'razer',
      category: 'mouse',
      version: '0.1.0',
      sdkApiVersion: 1,
      entry: './entry.mjs',
      permissions: ['nativeHid'],
      nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0, usagePage: 0x0001, usage: 0x0002 }],
      provides: [],
    });
    const passReport = await verifyExtension(tmpDir);
    assert.equal(passReport.checks.find((c) => c.id === 'hid-filters').pass, true);
    assert.equal(passReport.pass, true);

    writeExt({
      id: 'razer-mouse',
      type: 'device',
      supportMode: 'standalone-driver',
      name: 'Razer Bad Wildcard',
      vendor: 'razer',
      category: 'mouse',
      version: '0.1.0',
      sdkApiVersion: 1,
      entry: './entry.mjs',
      permissions: ['nativeHid'],
      nativeHidFilters: [{ vendorId: 0x1532 }],
      provides: [],
    });
    const badWildcard = await verifyExtension(tmpDir);
    assert.equal(badWildcard.checks.find((c) => c.id === 'hid-filters').pass, false);

    writeExt({
      id: 'razer-mouse',
      type: 'device',
      supportMode: 'standalone-driver',
      name: 'Razer No Perm',
      vendor: 'razer',
      category: 'mouse',
      version: '0.1.0',
      sdkApiVersion: 1,
      entry: './entry.mjs',
      permissions: ['storage'],
      nativeHidFilters: [{ vendorId: 0x1532, productId: 0x00c0 }],
      provides: [],
    });
    const noPerm = await verifyExtension(tmpDir);
    assert.equal(noPerm.checks.find((c) => c.id === 'hid-filters').pass, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('openflux-daemon.exe exposes hid.* capabilities and safely enforces filters/paths', { skip: !HAS_DAEMON ? 'openflux-daemon.exe unavailable' : false }, async () => {
  const manager = createNativeDaemonManager({ daemonPath: DAEMON_EXE });
  try {
    const ping = await manager.request('ping', {}, 3000);
    assert.ok(ping.capabilities.includes('hid.enumerate'));
    assert.ok(ping.capabilities.includes('hid.feature_report'));
    assert.ok(ping.capabilities.includes('hid.vendor_io'));

    const emptyRes = await manager.hidEnumerate({ filters: [] });
    assert.equal(emptyRes.ok, false);

    const enumRes = await manager.hidEnumerate({ filters: [{ vendorId: 0x1532, productId: 0x00c0 }] });
    assert.equal(enumRes.ok, true);
    assert.ok(Array.isArray(enumRes.devices));

    const badPath = await manager.hidSendFeatureReport({
      path: '\\\\?\\usb#invalid',
      reportId: 0,
      bytes: [1, 2, 3],
      allowedFilters: [{ vendorId: 0x1532, productId: 0x00c0 }],
    });
    assert.equal(badPath.ok, false);

    const badRead = await manager.hidReadInputReport({
      path: '\\\\?\\usb#invalid',
      timeoutMs: 100,
      allowedFilters: [{ vendorId: 0x1532, productId: 0x00c0 }],
    });
    assert.equal(badRead.ok, false);
  } finally {
    await manager.dispose();
  }
});

test('hid.rs contains zero Emoji characters', () => {
  const hidSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'native/openflux-daemon/src/hid.rs'), 'utf8');
  assert.equal(EMOJI_RE.test(hidSrc), false);
});
