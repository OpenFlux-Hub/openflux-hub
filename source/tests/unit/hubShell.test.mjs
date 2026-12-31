import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EXCLUSIVE_CAPABILITIES,
  CapabilityBus,
  EXT_STATE_STORAGE_KEY,
  EXT_CUSTOM_SOURCES_STORAGE_KEY,
  validateManifest,
  ModuleRegistry,
  PLACEHOLDER_SN_SET,
  isPlaceholderSerialNumber,
  buildStableDeviceKey,
  DeviceHubManager,
  HostPermissionError,
  createHostServices,
} from '../../src/shell/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = path.resolve(__dirname, '..', '..');

function createMockLocalStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return [...store.keys()][index] ?? null;
    },
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(String(k), String(v));
    },
    removeItem(k) {
      store.delete(String(k));
    },
    keys() {
      return [...store.keys()];
    },
    _dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

// ============================================================================
// 1. CapabilityBus: registration, exclusive lease mutex, revoke & restore
// ============================================================================

test('CapabilityBus enforces exclusive single-lease mutex, revokes old owner, and restores hardware lighting on last release', () => {
  const bus = new CapabilityBus();
  const deviceKey = 'mchose-keyboard:keyboard:glw:3837:302d:GT 75';
  let restoreCalls = 0;

  const rgbProvider = {
    getMatrixMeta: () => ({ rows: 6, cols: 16, keyCount: 82 }),
    writeLiveRgbFrame: async () => {},
    restoreHardwareLighting: () => {
      restoreCalls += 1;
    },
  };
  const slotProvider = {
    getSlots: async () => [{ index: 0, name: 'Config 1' }],
    switchSlot: async () => {},
  };

  assert.equal(EXCLUSIVE_CAPABILITIES.has('cap:rgb.live-frame@1'), true);
  assert.equal(EXCLUSIVE_CAPABILITIES.has('cap:screen.frame@1'), true);

  const events = [];
  const unsub = bus.subscribe((evt) => events.push(evt.type));

  bus.registerDeviceCapabilities(deviceKey, {
    'cap:rgb.live-frame@1': rgbProvider,
    'cap:profile.slot@1': slotProvider,
  });

  assert.equal(bus.has(deviceKey, 'cap:rgb.live-frame@1'), true);
  assert.equal(bus.has(deviceKey, 'cap:screen.frame@1'), false);
  assert.equal(bus.getProvider(deviceKey, 'cap:rgb.live-frame@1'), rgbProvider);
  assert.deepEqual(bus.listDevicesWithCapability('cap:rgb.live-frame@1'), [deviceKey]);

  const revokedEvents = [];
  const leaseA = bus.acquireLease(deviceKey, 'cap:rgb.live-frame@1', {
    owner: 'feat-gif-lighting',
    onRevoke: (info) => revokedEvents.push(info),
  });

  assert.equal(leaseA.isActive(), true);
  assert.equal(leaseA.provider, rgbProvider);
  assert.equal(bus.getActiveLease(deviceKey, 'cap:rgb.live-frame@1')?.owner, 'feat-gif-lighting');

  // Preemption by second owner on exclusive capability
  const leaseB = bus.acquireLease(deviceKey, 'cap:rgb.live-frame@1', {
    owner: 'feat-audio-sync',
    onRevoke: () => {},
  });

  assert.equal(revokedEvents.length, 1);
  assert.equal(revokedEvents[0].reason, 'preempted');
  assert.equal(revokedEvents[0].nextOwner, 'feat-audio-sync');
  assert.equal(leaseA.isActive(), false);
  assert.equal(leaseB.isActive(), true);
  assert.equal(restoreCalls, 0);

  // Releasing already-revoked leaseA must be a safe no-op and must NOT restore lighting
  assert.equal(leaseA.release(), false);
  assert.equal(restoreCalls, 0);
  assert.equal(leaseB.isActive(), true);

  // Releasing the last active lease (leaseB) triggers restoreHardwareLighting exactly once
  assert.equal(leaseB.release(), true);
  assert.equal(leaseB.isActive(), false);
  assert.equal(restoreCalls, 1);

  // Double release is idempotent
  assert.equal(leaseB.release(), false);
  assert.equal(restoreCalls, 1);

  // Shared capability allows concurrent owners without revoking
  let sharedRevoked = 0;
  const s1 = bus.acquireLease(deviceKey, 'cap:profile.slot@1', {
    owner: 'feat-auto-switch',
    onRevoke: () => {
      sharedRevoked += 1;
    },
  });
  const s2 = bus.acquireLease(deviceKey, 'cap:profile.slot@1', {
    owner: 'feat-hotkey-bar',
  });
  assert.equal(sharedRevoked, 0);
  assert.equal(s1.isActive(), true);
  assert.equal(s2.isActive(), true);

  // Unregistering device revokes remaining active leases
  bus.unregisterDevice(deviceKey);
  assert.equal(sharedRevoked, 1);
  assert.equal(s1.isActive(), false);
  assert.equal(s2.isActive(), false);
  assert.equal(bus.has(deviceKey, 'cap:rgb.live-frame@1'), false);

  unsub();
  assert.ok(events.includes('device-registered'));
  assert.ok(events.includes('lease-acquired'));
  assert.ok(events.includes('lease-released'));
  assert.ok(events.includes('device-unregistered'));
});

test('CapabilityBus isolates throwing onRevoke / restoreHardwareLighting callbacks and rejects unregistered capabilities', () => {
  const bus = new CapabilityBus();
  const deviceKey = 'lingbao-keyboard:keyboard:screen:1234:5678:Lingbao S1';

  assert.throws(
    () => bus.acquireLease(deviceKey, 'cap:screen.frame@1', { owner: 'feat-screen-studio' }),
    /not registered/
  );

  bus.registerDeviceCapabilities(deviceKey, {
    'cap:screen.frame@1': {
      writeScreenFrames: async () => {},
      restoreHardwareLighting: () => {
        throw new Error('simulated hardware error');
      },
    },
  });

  const lease1 = bus.acquireLease(deviceKey, 'cap:screen.frame@1', {
    owner: 'plugin-a',
    onRevoke: () => {
      throw new Error('buggy plugin revoke');
    },
  });

  const lease2 = bus.acquireLease(deviceKey, 'cap:screen.frame@1', {
    owner: 'plugin-b',
  });

  assert.equal(lease1.isActive(), false);
  assert.equal(lease2.isActive(), true);
  assert.doesNotThrow(() => lease2.release());
  assert.equal(lease2.isActive(), false);
});

// ============================================================================
// 2. ModuleRegistry: validation, persistence, HID filter aggregation, UI Slots
// ============================================================================

test('ModuleRegistry validates manifest, persists enable/disable state and unsigned custom sources, and aggregates HID filters safely', () => {
  const storage = createMockLocalStorage();
  const registry = new ModuleRegistry({ storage });

  // Reject sdkApiVersion !== 1
  assert.equal(
    validateManifest({
      id: 'bad-keyboard',
      type: 'device',
      name: 'Bad',
      version: '1.0.0',
      sdkApiVersion: 2,
      vendor: 'bad',
      category: 'keyboard',
    }).valid,
    false
  );

  assert.throws(
    () =>
      registry.register({
        manifest: {
          id: 'bad-keyboard',
          type: 'device',
          name: 'Bad',
          version: '1.0.0',
          sdkApiVersion: 2,
          vendor: 'bad',
          category: 'keyboard',
        },
      }),
    /sdkApiVersion must be 1/
  );

  const mchoseKb = {
    manifest: {
      id: 'mchose-keyboard',
      type: 'device',
      name: 'MCHOSE Keyboard',
      vendor: 'mchose',
      category: 'keyboard',
      version: '1.0.0',
      sdkApiVersion: 1,
      hidFilters: [
        { vendorId: 0x3837, productId: 0x302d, usagePage: 0x0001, usage: 0x0000 },
        // Standard system keyboard input collection MUST be filtered out by security blacklist
        { vendorId: 0x3837, productId: 0x302d, usagePage: 0x0001, usage: 0x0006 },
      ],
      provides: ['cap:rgb.live-frame@1', 'cap:profile.slot@1'],
    },
  };

  const mchoseMouse = {
    manifest: {
      id: 'mchose-mouse',
      type: 'device',
      name: 'MCHOSE Mouse',
      vendor: 'mchose',
      category: 'mouse',
      version: '1.0.0',
      sdkApiVersion: 1,
      hidFilters: [
        { vendorId: 0x3837, productId: 0x1014, usagePage: 0xff01 },
        // Standard system mouse input collection MUST be filtered out
        { vendorId: 0x3837, productId: 0x1014, usagePage: 0x0001, usage: 0x0002 },
      ],
      companionFilters: [
        { vendorId: 0x3837, productId: 0x1012, usagePage: 0xff00, role: 'dock' },
      ],
      provides: ['cap:rgb.live-frame@1', 'cap:battery.status@1'],
    },
  };

  registry.register(mchoseKb);
  registry.register(mchoseMouse);

  assert.equal(registry.getEnabledDeviceModules().length, 2);
  const filtersAll = registry.getAggregatedHidFilters();
  assert.equal(filtersAll.length, 3);
  assert.ok(
    filtersAll.some((f) => f.usagePage === 0x0001 && f.usage === 0x0000),
    'legal MCHOSE GLW 0x0001:0x0000 must be preserved'
  );
  assert.ok(
    filtersAll.some((f) => f.productId === 0x1012 && f.role === 'dock'),
    'companionFilter must be aggregated'
  );
  assert.ok(
    !filtersAll.some((f) => f.usagePage === 0x0001 && (f.usage === 0x0002 || f.usage === 0x0006)),
    'system mouse/keyboard input collections must be stripped'
  );

  // Disable mouse module -> excluded from enabled devices and HID filters
  registry.disable('mchose-mouse');
  assert.equal(registry.isEnabled('mchose-mouse'), false);
  assert.equal(registry.getEnabledDeviceModules().length, 1);
  assert.equal(registry.getAggregatedHidFilters().length, 1);

  // Verify persistence in localStorage key `astraflux_ext_state_v1`
  const persistedState = JSON.parse(storage.getItem(EXT_STATE_STORAGE_KEY));
  assert.equal(persistedState['mchose-mouse'].enabled, false);
  assert.equal(persistedState['mchose-keyboard'].enabled, true);

  // Custom sources persisted under `astraflux_ext_custom_sources_v1` with unsigned: true
  assert.throws(() => registry.addCustomSource({ url: 'ftp://invalid.example/repo.json' }));
  const added = registry.addCustomSource({
    url: 'https://community.example/astraflux-registry.json',
    name: 'Community Feed',
  });
  assert.equal(added.unsigned, true);

  const persistedSources = JSON.parse(storage.getItem(EXT_CUSTOM_SOURCES_STORAGE_KEY));
  assert.equal(persistedSources.length, 1);
  assert.equal(persistedSources[0].unsigned, true);

  // Reload in a fresh ModuleRegistry instance
  const reloaded = new ModuleRegistry({ storage });
  reloaded.register(mchoseKb);
  reloaded.register(mchoseMouse);
  assert.equal(reloaded.isEnabled('mchose-mouse'), false);
  assert.equal(reloaded.getCustomSources().length, 1);
  assert.equal(reloaded.getCustomSources()[0].unsigned, true);
  assert.equal(reloaded.getCustomSources()[0].enabled, true);

  // Per-source enable/disable toggle & rename persistence
  const updated = reloaded.updateCustomSource(added.id, { name: 'My Mirror', enabled: false });
  assert.equal(updated.name, 'My Mirror');
  assert.equal(updated.enabled, false);
  assert.equal(updated.unsigned, true);
  const reloaded2 = new ModuleRegistry({ storage });
  assert.equal(reloaded2.getCustomSources()[0].name, 'My Mirror');
  assert.equal(reloaded2.getCustomSources()[0].enabled, false);

  assert.equal(reloaded2.removeCustomSource(added.id), true);
  assert.equal(reloaded2.getCustomSources().length, 0);
});

test('ModuleRegistry.getContributedSlots matches requires, targetExtensions, isCompatibleWith, and sorts by order', () => {
  const storage = createMockLocalStorage();
  const registry = new ModuleRegistry({ storage });
  const bus = new CapabilityBus();

  const DummyGif = () => null;
  const DummyAudio = () => null;
  const DummyScreen = () => null;
  const DummyMchoseOnly = () => null;

  registry.register({
    manifest: {
      id: 'feat-gif-lighting',
      type: 'feature',
      name: 'GIF Lighting',
      version: '1.0.0',
      sdkApiVersion: 1,
      requires: ['cap:rgb.live-frame@1'],
      contributes: {
        slots: [
          { slot: 'device.lighting.subtab', id: 'gif-lighting', label: 'GIF 灯效', icon: 'Film', order: 50 },
        ],
      },
    },
    slotComponents: { 'gif-lighting': DummyGif },
  });

  registry.register({
    manifest: {
      id: 'feat-audio-sync',
      type: 'feature',
      name: 'Audio Sync',
      version: '1.0.0',
      sdkApiVersion: 1,
      requires: ['cap:rgb.live-frame@1'],
      contributes: {
        slots: [
          { slot: 'device.lighting.subtab', id: 'audio-sync', label: '音频同步', icon: 'Music', order: 20 },
        ],
      },
    },
    slotComponents: { 'audio-sync': DummyAudio },
  });

  registry.register({
    manifest: {
      id: 'feat-screen-studio',
      type: 'feature',
      name: 'Screen Studio',
      version: '1.0.0',
      sdkApiVersion: 1,
      requires: ['cap:screen.frame@1'],
      contributes: {
        slots: [
          { slot: 'device.tab', id: 'screen-studio', label: '屏幕动画', icon: 'Monitor', order: 40 },
        ],
      },
    },
    slotComponents: { 'screen-studio': DummyScreen },
  });

  registry.register({
    manifest: {
      id: 'feat-mchose-helper',
      type: 'feature',
      name: 'MCHOSE Helper',
      version: '1.0.0',
      sdkApiVersion: 1,
      targetExtensions: ['mchose-keyboard'],
      contributes: {
        slots: [
          { slot: 'device.lighting.subtab', id: 'mchose-tune', label: '迈从调光', icon: 'Sliders', order: 10 },
        ],
      },
    },
    slotComponents: { 'mchose-tune': DummyMchoseOnly },
  });

  const gt75 = {
    deviceKey: 'mchose-keyboard:keyboard:glw:3837:302d:GT 75',
    extensionId: 'mchose-keyboard',
  };
  bus.registerDeviceCapabilities(gt75.deviceKey, {
    'cap:rgb.live-frame@1': { writeLiveRgbFrame: async () => {} },
  });

  const subtabs = registry.getContributedSlots('device.lighting.subtab', gt75, bus);
  assert.deepEqual(
    subtabs.map((s) => ({
      extensionId: s.extensionId,
      slotId: s.slotId,
      order: s.order,
    })),
    [
      { extensionId: 'feat-mchose-helper', slotId: 'mchose-tune', order: 10 },
      { extensionId: 'feat-audio-sync', slotId: 'audio-sync', order: 20 },
      { extensionId: 'feat-gif-lighting', slotId: 'gif-lighting', order: 50 },
    ]
  );
  assert.equal(subtabs[1].Component, DummyAudio);

  // Device does not provide cap:screen.frame@1 -> screen-studio must NOT match
  assert.deepEqual(registry.getContributedSlots('device.tab', gt75, bus), []);

  // Different device extensionId -> targetExtensions excludes feat-mchose-helper
  const es68 = {
    deviceKey: 'sparklink-keyboard:keyboard:v2:1ca6:1c24:ES68',
    extensionId: 'sparklink-keyboard',
  };
  bus.registerDeviceCapabilities(es68.deviceKey, {
    'cap:rgb.live-frame@1': { writeLiveRgbFrame: async () => {} },
  });
  const es68Subtabs = registry.getContributedSlots('device.lighting.subtab', es68, bus);
  assert.deepEqual(
    es68Subtabs.map((s) => s.extensionId),
    ['feat-audio-sync', 'feat-gif-lighting']
  );

  // Disabling feat-audio-sync removes it from slot resolution
  registry.disable('feat-audio-sync');
  const afterDisable = registry.getContributedSlots('device.lighting.subtab', es68, bus);
  assert.deepEqual(
    afterDisable.map((s) => s.extensionId),
    ['feat-gif-lighting']
  );
});

// ============================================================================
// 3. DeviceHubManager: placeholder SN, stable key, static classify, companions
// ============================================================================

test('DeviceHubManager filters placeholder SNs and builds collision-free stable deviceKeys', () => {
  for (const placeholder of [
    '',
    '   ',
    '0123456789',
    '00000000',
    '12345678',
    '123123123',
    '9999',
    'unknown',
    'UNKNOWN',
    null,
    undefined,
  ]) {
    assert.equal(
      isPlaceholderSerialNumber(placeholder),
      true,
      `expected "${String(placeholder)}" to be treated as placeholder SN`
    );
  }
  assert.equal(PLACEHOLDER_SN_SET.has('0123456789'), true);
  assert.equal(isPlaceholderSerialNumber('AF98213K7701'), false);

  const keyGt75 = buildStableDeviceKey({
    extensionId: 'mchose-keyboard',
    category: 'keyboard',
    protocolFamily: 'glw',
    vendorId: 0x3837,
    productId: 0x302d,
    productName: '  GT   75 ',
  });
  assert.equal(keyGt75, 'mchose-keyboard:keyboard:glw:3837:302d:GT 75');

  const keyA5 = buildStableDeviceKey({
    extensionId: 'mchose-mouse',
    category: 'mouse',
    protocolFamily: 'new-v3',
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
  });
  assert.equal(keyA5, 'mchose-mouse:mouse:new-v3:3837:1014:MCHOSE A5 V3 Ultra+');
  assert.notEqual(keyGt75, keyA5);
});

test('DeviceHubManager classifies statically without sending packets, enforces probe timeout, and binds companion MagDock', async () => {
  const manager = new DeviceHubManager({ probeTimeoutMs: 60 });

  const makeRawHid = (props) => {
    const calls = { open: 0, sendReport: 0, sendFeatureReport: 0 };
    return {
      ...props,
      calls,
      async open() {
        calls.open += 1;
      },
      async sendReport() {
        calls.sendReport += 1;
      },
      async sendFeatureReport() {
        calls.sendFeatureReport += 1;
      },
    };
  };

  const rawMouse = makeRawHid({
    vendorId: 0x3837,
    productId: 0x1014,
    productName: 'MCHOSE A5 V3 Ultra+',
    serialNumber: '0123456789',
    collections: [{ usagePage: 0xff01, usage: 0x01, outputReports: [{ reportId: 0x4d }] }],
  });

  const rawMagDock = makeRawHid({
    vendorId: 0x3837,
    productId: 0x1012,
    productName: 'MCHOSE MagDock',
    collections: [{ usagePage: 0xff00, usage: 0x01 }],
  });

  const rawHangingDev = makeRawHid({
    vendorId: 0x9999,
    productId: 0x0001,
    productName: 'Hanging Dev',
    collections: [{ usagePage: 0xff10, usage: 0x01 }],
  });

  const rawUnknownSpeaker = makeRawHid({
    vendorId: 0x3837,
    productId: 0x60c6,
    productName: 'K20 GT Speaker',
    collections: [{ usagePage: 0x000c, usage: 0x01 }],
  });

  const genericLowConfModule = {
    manifest: { id: 'generic-mouse', type: 'device', category: 'mouse', vendor: 'generic' },
    match(dev) {
      if (dev.vendorId === 0x3837 && dev.productId === 0x1014) {
        return { matched: true, role: 'primary', confidence: 0.3, protocolFamily: 'generic' };
      }
      return { matched: false };
    },
    async probe() {
      throw new Error('generic low-confidence module must never win');
    },
  };

  const mchoseMouseModule = {
    manifest: { id: 'mchose-mouse', type: 'device', category: 'mouse', vendor: 'mchose' },
    match(dev) {
      if (dev.vendorId === 0x3837 && dev.productId === 0x1014) {
        return { matched: true, role: 'primary', confidence: 0.98, protocolFamily: 'new-v3' };
      }
      if (dev.vendorId === 0x3837 && dev.productId === 0x1012) {
        return { matched: true, role: 'companion', confidence: 0.95, protocolFamily: 'magdock' };
      }
      return { matched: false };
    },
    async probe(dev) {
      return {
        deviceKey: buildStableDeviceKey({
          extensionId: 'mchose-mouse',
          category: 'mouse',
          protocolFamily: 'new-v3',
          vendorId: dev.vendorId,
          productId: dev.productId,
          productName: dev.productName,
        }),
        extensionId: 'mchose-mouse',
        displayName: dev.productName,
        category: 'mouse',
        connected: true,
        hasBattery: true,
        batteryPercent: 88,
      };
    },
    mockDevices: [
      {
        deviceKey: 'mchose-mouse:mouse:new-v3:3837:1014:MCHOSE A5 V3 Ultra+',
        displayName: 'MCHOSE A5 V3 Ultra+',
        serialNumber: 'LEAKED-SN-SHOULD-BE-STRIPPED',
        hasBattery: true,
        batteryPercent: 85,
      },
    ],
  };

  const hangingModule = {
    manifest: { id: 'hang-keyboard', type: 'device', category: 'keyboard', vendor: 'hang' },
    match(dev) {
      if (dev.vendorId === 0x9999) {
        return { matched: true, role: 'primary', confidence: 0.9, protocolFamily: 'hang' };
      }
      return { matched: false };
    },
    async probe() {
      // Simulate unresponsive hardware exceeding timeout fuse
      await new Promise((resolve) => setTimeout(resolve, 500));
      return { deviceKey: 'never', displayName: 'Never' };
    },
  };

  const modules = [genericLowConfModule, mchoseMouseModule, hangingModule];

  // Static classify selects highest confidence without touching HID transport
  const classifiedMouse = manager.classifyDevice(rawMouse, modules);
  assert.equal(classifiedMouse?.module.manifest.id, 'mchose-mouse');
  assert.equal(classifiedMouse?.match.confidence, 0.98);
  assert.equal(rawMouse.calls.open, 0);
  assert.equal(rawMouse.calls.sendReport, 0);
  assert.equal(rawMouse.calls.sendFeatureReport, 0);

  // Unknown K20 GT speaker returns null
  assert.equal(manager.classifyDevice(rawUnknownSpeaker, modules), null);

  // discoverDevices binds MagDock companion onto mouse and fuses hanging device
  const discovered = await manager.discoverDevices(
    [rawMouse, rawMagDock, rawHangingDev, rawUnknownSpeaker],
    null,
    { deviceModules: modules, probeTimeoutMs: 60 }
  );

  assert.equal(discovered.length, 1, 'companion MagDock & hanging device must not produce standalone primary cards');
  assert.equal(discovered[0].extensionId, 'mchose-mouse');
  assert.equal(discovered[0].companions.length, 1);
  assert.equal(discovered[0].companions[0].productId, 0x1012);
  assert.equal(discovered[0].companions[0].role, 'companion');

  // Mock devices sanitized (strips serialNumber and marks isMock: true)
  const mocks = manager.getMockDevices(modules);
  assert.equal(mocks.length, 1);
  assert.equal(mocks[0].isMock, true);
  assert.equal('serialNumber' in mocks[0], false);
});

// ============================================================================
// 4. HostServices: namespace isolation & permission enforcement
// ============================================================================

test('HostServices isolates storage & blobStorage by extensionId and rejects undeclared permissions', async () => {
  const sharedKv = createMockLocalStorage();
  const sharedBlobs = new Map();
  const bus = new CapabilityBus();
  const toastLog = [];

  sharedKv.setItem('host_global_setting', JSON.stringify({ theme: 'dark' }));

  const hostA = createHostServices(
    'ext-alpha',
    { id: 'ext-alpha', name: 'Alpha', permissions: ['storage', 'blobStorage', 'notify'] },
    {
      storage: sharedKv,
      blobStore: sharedBlobs,
      capabilityBus: bus,
      onToast: (payload) => toastLog.push(payload),
    }
  );

  const hostB = createHostServices(
    'ext-beta',
    { id: 'ext-beta', name: 'Beta', permissions: ['storage', 'blobStorage'] },
    {
      storage: sharedKv,
      blobStore: sharedBlobs,
      capabilityBus: bus,
    }
  );

  const hostRestricted = createHostServices(
    'ext-readonly',
    { id: 'ext-readonly', name: 'ReadOnly', permissions: [] },
    { storage: sharedKv, blobStore: sharedBlobs, capabilityBus: bus }
  );

  // KV storage isolation
  await hostA.storage.set('preset', { speed: 5 });
  await hostB.storage.set('preset', { speed: 99 });

  assert.deepEqual(await hostA.storage.get('preset'), { speed: 5 });
  assert.deepEqual(await hostB.storage.get('preset'), { speed: 99 });
  assert.ok(sharedKv.getItem('ext:ext-alpha:preset'));
  assert.ok(sharedKv.getItem('ext:ext-beta:preset'));

  await hostA.storage.clearAll();
  assert.equal(await hostA.storage.get('preset'), null);
  assert.deepEqual(await hostB.storage.get('preset'), { speed: 99 });
  assert.ok(sharedKv.getItem('host_global_setting'), 'clearAll must never touch host keys');

  // Blob storage isolation
  await hostA.blobStorage.put('frame-0', new Uint8Array([1, 2, 3]));
  await hostB.blobStorage.put('frame-0', new Uint8Array([9, 8, 7]));
  assert.deepEqual(await hostA.blobStorage.listKeys(), ['frame-0']);
  assert.deepEqual(Array.from(await hostA.blobStorage.get('frame-0')), [1, 2, 3]);
  assert.deepEqual(Array.from(await hostB.blobStorage.get('frame-0')), [9, 8, 7]);

  await hostA.blobStorage.clearAll();
  assert.deepEqual(await hostA.blobStorage.listKeys(), []);
  assert.deepEqual(await hostB.blobStorage.listKeys(), ['frame-0']);

  // Permission enforcement
  await assert.rejects(
    () => hostRestricted.storage.get('preset'),
    (err) => err instanceof HostPermissionError && err.permission === 'storage'
  );
  await assert.rejects(
    () => hostRestricted.blobStorage.put('x', 'y'),
    (err) => err instanceof HostPermissionError && err.permission === 'blobStorage'
  );
  assert.throws(
    () => hostB.toast.info('denied'),
    (err) => err instanceof HostPermissionError && err.permission === 'notify'
  );
  assert.throws(
    () => hostA.windowWatcher.subscribe(() => {}),
    (err) => err instanceof HostPermissionError && err.permission === 'windowWatcher'
  );

  // Authorized toast works
  hostA.toast.success('Synced');
  assert.equal(toastLog.length, 1);
  assert.equal(toastLog[0].extensionId, 'ext-alpha');
  assert.equal(toastLog[0].type, 'success');

  // Default-open services (theme, i18n, capabilities) work even with empty permissions
  assert.equal(typeof hostRestricted.theme.getState().mode, 'string');
  hostRestricted.i18n.registerMessages('zh-CN', { hello: '你好' });
  assert.equal(hostRestricted.i18n.t('hello'), '你好');
});

// ============================================================================
// 5. Static Hygiene & UI-Kit Contract Verification
// ============================================================================

test('Shell and UI-Kit source files comply with SDK v1 hygiene gates (zero Emoji, zero alert/eval, zero hardcoded white/black bg)', () => {
  const ownedFiles = [
    'src/shell/CapabilityBus.js',
    'src/shell/ModuleRegistry.js',
    'src/shell/DeviceHubManager.js',
    'src/shell/HostServices.js',
    'src/shell/index.js',
    'src/ui-kit/DriverWorkspaceShell.jsx',
    'src/ui-kit/index.js',
  ];

  const emojiRegex = /\p{Extended_Pictographic}/u;
  const forbiddenApiRegex = /\b(alert|confirm|prompt|eval)\s*\(|new\s+Function\s*\(|\.node\b/;

  for (const rel of ownedFiles) {
    const abs = path.join(sourceRoot, rel);
    assert.ok(fs.existsSync(abs), `expected file to exist: ${rel}`);
    const content = fs.readFileSync(abs, 'utf8');
    assert.equal(emojiRegex.test(content), false, `Emoji found in ${rel}`);
    assert.equal(forbiddenApiRegex.test(content), false, `Forbidden API found in ${rel}`);
  }

  const shellJsx = fs.readFileSync(
    path.join(sourceRoot, 'src/ui-kit/DriverWorkspaceShell.jsx'),
    'utf8'
  );
  assert.equal(
    /bg-(white|black)\b|#ffffff|#000000/i.test(shellJsx),
    false,
    'DriverWorkspaceShell must not hardcode white/black backgrounds'
  );
  assert.ok(
    shellJsx.includes('var(--surface-glass-card)') &&
      shellJsx.includes('var(--text-primary)') &&
      shellJsx.includes('var(--border-hairline)') &&
      shellJsx.includes('var(--accent-color)'),
    'DriverWorkspaceShell must consume theme CSS tokens'
  );

  const uiKitIndex = fs.readFileSync(
    path.join(sourceRoot, 'src/ui-kit/index.js'),
    'utf8'
  );
  for (const symbol of [
    'DriverWorkspaceShell',
    'SettingGroup',
    'SettingRow',
    'ToggleSetting',
    'OptionChipGroup',
    'BatteryPill',
    'Slider',
    'Card',
    'Button',
    'Badge',
    'Switch',
  ]) {
    assert.ok(uiKitIndex.includes(symbol), `ui-kit/index.js must export ${symbol}`);
  }
});
