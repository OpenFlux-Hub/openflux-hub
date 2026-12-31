import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALL_DEVICES_SCOPE,
  DEFAULT_AUTO_SWITCH_CONFIG,
  dispatchMultiDeviceAutoSwitch,
  getAutoSwitchCategoryLabel,
  getRuleEffectiveSlot,
  getRulesForKeyboardScope,
  getRuleTargetDeviceKey,
  hasDevicePersistedRecords,
  inferAutoSwitchDeviceCategory,
  isSystemNoiseProcess,
  normalizeAutoSwitchConfig,
  normalizeExeName,
  normalizeExePath,
  normalizeRule,
  removeAutoSwitchRule,
  removeDeviceFromAutoSwitchConfig,
  resolveAutoSwitchTarget,
  resolveMultiKeyboardTargets,
  resolveUniqueSnSiblingKey,
  setDefaultSlotForDevice,
  slotKeyToIndex,
  toggleRuleEnabled,
  updateRuleSlot,
  updateRuleSlotForDevice,
  updateRuleTargetDevice,
  upsertAutoSwitchRule,
} from '../../src/services/autoSwitchService.js';

test('normalizeAutoSwitchConfig produces safe defaults and strips invalid slots/rules', () => {
  const cfg = normalizeAutoSwitchConfig({
    enabled: 1,
    notify: false,
    fallbackMode: 'invalid',
    defaultSlotsByDevice: { devA: 'Config2', devBad: 'Config99' },
    deviceLabels: { devA: 'Su66 Max', empty: '   ' },
    rules: [
      { id: 'r1', name: 'Valorant', exeName: 'VALORANT.EXE', exePath: 'C:/Riot/VALORANT.exe', slotsByDevice: { devA: 'Config3', devBad: 'Hack' } },
      { id: 'empty', name: 'NoExe' },
    ],
  });

  assert.equal(cfg.enabled, true);
  assert.equal(cfg.notify, false);
  assert.equal(cfg.fallbackMode, 'default');
  assert.deepEqual(cfg.defaultSlotsByDevice, { devA: 'Config2' });
  assert.deepEqual(cfg.deviceLabels, { devA: 'Su66 Max' });
  assert.equal(cfg.rules.length, 1);
  assert.equal(cfg.rules[0].exeName, 'valorant.exe');
  assert.equal(cfg.rules[0].targetDeviceKey, 'devA');
  assert.deepEqual(cfg.rules[0].slotsByDevice, { devA: 'Config3' });
});

test('resolveAutoSwitchTarget prioritizes exact normalized exePath over exeName', () => {
  const config = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { ae64: 'Config1' },
    rules: [
      {
        id: 'generic',
        name: 'Game (Any)',
        exeName: 'game.exe',
        exePath: '',
        enabled: true,
        targetDeviceKey: 'ae64',
        slotsByDevice: { ae64: 'Config2' },
      },
      {
        id: 'exact',
        name: 'Game (Steam)',
        exeName: 'game.exe',
        exePath: 'D:\\SteamLibrary\\steamapps\\common\\MyGame\\game.exe',
        enabled: true,
        targetDeviceKey: 'ae64',
        slotsByDevice: { ae64: 'Config4' },
      },
    ],
  };

  // Forward slashes + mixed case still hit exact path priority
  const resExact = resolveAutoSwitchTarget(
    config,
    { exeName: 'GAME.EXE', exePath: 'd:/steamlibrary//steamapps/common/mygame/GAME.EXE' },
    'ae64',
    'Config1'
  );
  assert.equal(resExact.matched, true);
  assert.equal(resExact.shouldSwitch, true);
  assert.equal(resExact.targetSlot, 'Config4');
  assert.equal(resExact.rule.id, 'exact');

  // Different path falls back to lowercase exeName match
  const resName = resolveAutoSwitchTarget(
    config,
    { exeName: 'GAME.EXE', exePath: 'C:\\Other\\game.exe' },
    'ae64',
    'Config1'
  );
  assert.equal(resName.matched, true);
  assert.equal(resName.shouldSwitch, true);
  assert.equal(resName.targetSlot, 'Config2');
  assert.equal(resName.rule.id, 'generic');
});

test('Strict device isolation: rule with specific targetDeviceKey only triggers on that device and never leaks to others', () => {
  const config = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { su66: 'Config1', ae64: 'Config2' },
    rules: [
      {
        id: 'val-su66',
        name: 'VALORANT',
        exeName: 'valorant.exe',
        enabled: true,
        targetDeviceKey: 'su66',
        slotsByDevice: { su66: 'Config4', ae64: 'Config3' },
      },
    ],
  };

  // Target keyboard matches rule -> switches to Config4
  const resSu66 = resolveAutoSwitchTarget(config, { exeName: 'valorant.exe' }, 'su66', 'Config1');
  assert.equal(resSu66.matched, true);
  assert.equal(resSu66.shouldSwitch, true);
  assert.equal(resSu66.targetSlot, 'Config4');

  // Different connected keyboard skips su66-bound rule and falls back to ae64's default Config2 (not Config3)
  const resAe64 = resolveAutoSwitchTarget(config, { exeName: 'valorant.exe' }, 'ae64', 'Config1');
  assert.equal(resAe64.matched, false);
  assert.equal(resAe64.isFallback, true);
  assert.equal(resAe64.shouldSwitch, true);
  assert.equal(resAe64.targetSlot, 'Config2');
});

test('Wildcard targetDeviceKey (__all__) applies to any keyboard and yields priority to device-specific rule', () => {
  const config = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { su66: 'Config1', ae64: 'Config1' },
    rules: [
      {
        id: 'cs2-all',
        name: 'CS2 (All)',
        exeName: 'cs2.exe',
        enabled: true,
        targetDeviceKey: ALL_DEVICES_SCOPE,
        slotsByDevice: { [ALL_DEVICES_SCOPE]: 'Config2', ae64: 'Config3' },
      },
      {
        id: 'cs2-su66-only',
        name: 'CS2 (Su66 Special)',
        exeName: 'cs2.exe',
        enabled: true,
        targetDeviceKey: 'su66',
        slotsByDevice: { su66: 'Config4' },
      },
    ],
  };

  // Device with dedicated rule matches dedicated rule first (Config4 over __all__ Config2)
  const resSu66 = resolveAutoSwitchTarget(config, { exeName: 'cs2.exe' }, 'su66', 'Config1');
  assert.equal(resSu66.matched, true);
  assert.equal(resSu66.targetSlot, 'Config4');
  assert.equal(resSu66.rule.id, 'cs2-su66-only');

  // ae64 skips su66-only rule, hits __all__ rule preferring slotsByDevice.ae64 ('Config3')
  const resAe64 = resolveAutoSwitchTarget(config, { exeName: 'cs2.exe' }, 'ae64', 'Config1');
  assert.equal(resAe64.matched, true);
  assert.equal(resAe64.targetSlot, 'Config3');
  assert.equal(resAe64.rule.id, 'cs2-all');

  // Unseen keyboard mk60 falls back to slotsByDevice.__all__ ('Config2')
  const resMk60 = resolveAutoSwitchTarget(config, { exeName: 'cs2.exe' }, 'mk60', 'Config1');
  assert.equal(resMk60.matched, true);
  assert.equal(resMk60.targetSlot, 'Config2');
  assert.equal(resMk60.rule.id, 'cs2-all');
});

test('Legacy rules without targetDeviceKey remain backward compatible', () => {
  const legacySingle = normalizeRule({
    id: 'legacy-single',
    name: 'Apex',
    exeName: 'r5apex.exe',
    slotsByDevice: { ae64: 'Config3' },
  });
  assert.equal(legacySingle.targetDeviceKey, 'ae64');
  assert.equal(getRuleTargetDeviceKey(legacySingle), 'ae64');

  const legacyMulti = normalizeRule({
    id: 'legacy-multi',
    name: 'CS2',
    exeName: 'cs2.exe',
    slotsByDevice: { devA: 'Config3', devB: 'Config4' },
  });
  assert.equal(legacyMulti.targetDeviceKey, ALL_DEVICES_SCOPE);

  const cfg = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { devA: 'Config1', devB: 'Config2' },
    rules: [legacyMulti],
  };
  assert.equal(resolveAutoSwitchTarget(cfg, { exe: 'cs2.exe' }, 'devA', 'Config1').targetSlot, 'Config3');
  assert.equal(resolveAutoSwitchTarget(cfg, { exe: 'cs2.exe' }, 'devB', 'Config2').targetSlot, 'Config4');
  assert.equal(resolveAutoSwitchTarget(cfg, { exe: 'cs2.exe' }, 'devC', 'Config1').reason, 'unassigned_device');
});

test('updateRuleTargetDevice migrates slot cleanly without losing user selection or affecting other rules', () => {
  let cfg = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { su66: 'Config1', ae64: 'Config1' },
    rules: [
      {
        id: 'r-val',
        name: 'VALORANT',
        exeName: 'valorant.exe',
        enabled: true,
        targetDeviceKey: 'su66',
        slotsByDevice: { su66: 'Config3' },
      },
      {
        id: 'r-lol',
        name: 'League',
        exeName: 'league.exe',
        enabled: true,
        targetDeviceKey: ALL_DEVICES_SCOPE,
        slotsByDevice: { [ALL_DEVICES_SCOPE]: 'Config2' },
      },
    ],
  };

  // Switch r-val from su66 to ae64: preserves Config3 onto ae64
  cfg = updateRuleTargetDevice(cfg, 'r-val', 'ae64', 'Config1');
  const updatedVal = cfg.rules.find((r) => r.id === 'r-val');
  assert.equal(updatedVal.targetDeviceKey, 'ae64');
  assert.equal(updatedVal.slotsByDevice.ae64, 'Config3');
  assert.equal(getRuleEffectiveSlot(updatedVal, 'ae64'), 'Config3');

  // Unrelated rule r-lol stays untouched
  const untouchedLol = cfg.rules.find((r) => r.id === 'r-lol');
  assert.equal(untouchedLol.targetDeviceKey, ALL_DEVICES_SCOPE);
  assert.equal(untouchedLol.slotsByDevice[ALL_DEVICES_SCOPE], 'Config2');

  // Switch r-val to __all__: preserves Config3 onto __all__
  cfg = updateRuleTargetDevice(cfg, 'r-val', ALL_DEVICES_SCOPE, 'Config1');
  assert.equal(cfg.rules[0].targetDeviceKey, ALL_DEVICES_SCOPE);
  assert.equal(cfg.rules[0].slotsByDevice[ALL_DEVICES_SCOPE], 'Config3');

  // updateRuleSlot updates both __all__ and active scope cleanly
  cfg = updateRuleSlot(cfg, 'r-val', 'su66', 'Config4');
  assert.equal(cfg.rules[0].slotsByDevice[ALL_DEVICES_SCOPE], 'Config4');
  assert.equal(cfg.rules[0].slotsByDevice.su66, 'Config4');
});

test('resolveAutoSwitchTarget honors fallbackMode default vs keep and idempotent deduplication', () => {
  const baseConfig = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { ae64: 'Config2' },
    rules: [
      {
        id: 'val',
        name: 'Valorant',
        exeName: 'valorant.exe',
        enabled: true,
        targetDeviceKey: 'ae64',
        slotsByDevice: { ae64: 'Config3' },
      },
    ],
  };

  const resDefault = resolveAutoSwitchTarget(baseConfig, { exeName: 'explorer.exe' }, 'ae64', 'Config3');
  assert.equal(resDefault.matched, false);
  assert.equal(resDefault.isFallback, true);
  assert.equal(resDefault.shouldSwitch, true);
  assert.equal(resDefault.targetSlot, 'Config2');

  const resIdemFallback = resolveAutoSwitchTarget(baseConfig, { exeName: 'explorer.exe' }, 'ae64', 'Config2');
  assert.equal(resIdemFallback.shouldSwitch, false);
  assert.equal(resIdemFallback.reason, 'already_active');

  const resIdemRule = resolveAutoSwitchTarget(baseConfig, { exeName: 'valorant.exe' }, 'ae64', 'Config3');
  assert.equal(resIdemRule.matched, true);
  assert.equal(resIdemRule.shouldSwitch, false);
  assert.equal(resIdemRule.reason, 'already_active');

  const keepConfig = { ...baseConfig, fallbackMode: 'keep' };
  const resKeep = resolveAutoSwitchTarget(keepConfig, { exeName: 'notepad.exe' }, 'ae64', 'Config3');
  assert.equal(resKeep.shouldSwitch, false);
  assert.equal(resKeep.reason, 'fallback_keep');
  assert.equal(resKeep.targetSlot, null);
});

test('resolveAutoSwitchTarget filters system noise overlays and disabled config/rules', () => {
  const config = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: { ae64: 'Config1' },
    rules: [
      {
        id: 'apex',
        name: 'Apex Legends',
        exeName: 'r5apex.exe',
        enabled: false,
        targetDeviceKey: 'ae64',
        slotsByDevice: { ae64: 'Config4' },
      },
    ],
  };

  for (const noiseExe of ['SearchHost.exe', 'StartMenuExperienceHost.exe', 'LockApp.exe', 'AstraFlux-HUB.exe', 'electron.exe']) {
    assert.equal(isSystemNoiseProcess({ exeName: noiseExe }), true);
    const res = resolveAutoSwitchTarget(config, { exeName: noiseExe }, 'ae64', 'Config3');
    assert.equal(res.shouldSwitch, false);
    assert.equal(res.reason, 'system_noise');
  }

  const resDisabledRule = resolveAutoSwitchTarget(config, { exeName: 'r5apex.exe' }, 'ae64', 'Config3');
  assert.equal(resDisabledRule.matched, false);
  assert.equal(resDisabledRule.shouldSwitch, true);
  assert.equal(resDisabledRule.targetSlot, 'Config1');

  const resDisabledAll = resolveAutoSwitchTarget({ ...config, enabled: false }, { exeName: 'r5apex.exe' }, 'ae64', 'Config3');
  assert.equal(resDisabledAll.shouldSwitch, false);
  assert.equal(resDisabledAll.reason, 'disabled');
});

test('Pure config mutation helpers upsert, update slot, toggle, set default, and remove cleanly', () => {
  let cfg = normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG);
  cfg = setDefaultSlotForDevice(cfg, 'ae64', 'Config2');
  assert.equal(cfg.defaultSlotsByDevice.ae64, 'Config2');

  cfg = upsertAutoSwitchRule(cfg, { name: 'CS2', exeName: 'cs2.exe', exePath: 'C:\\Steam\\cs2.exe' }, 'ae64', 'Config3', 'ae64');
  assert.equal(cfg.rules.length, 1);
  const id = cfg.rules[0].id;
  assert.equal(cfg.rules[0].targetDeviceKey, 'ae64');
  assert.equal(cfg.rules[0].slotsByDevice.ae64, 'Config3');

  cfg = upsertAutoSwitchRule(cfg, { name: 'Counter-Strike 2', exeName: 'cs2.exe', exePath: 'C:\\Steam\\cs2.exe' }, 'su66', 'Config4');
  assert.equal(cfg.rules.length, 1);
  assert.equal(cfg.rules[0].name, 'Counter-Strike 2');
  assert.equal(cfg.rules[0].targetDeviceKey, ALL_DEVICES_SCOPE);
  assert.equal(cfg.rules[0].slotsByDevice.ae64, 'Config3');
  assert.equal(cfg.rules[0].slotsByDevice.su66, 'Config4');

  cfg = updateRuleSlotForDevice(cfg, id, 'ae64', 'Config1');
  assert.equal(cfg.rules[0].slotsByDevice.ae64, 'Config1');

  cfg = toggleRuleEnabled(cfg, id, false);
  assert.equal(cfg.rules[0].enabled, false);

  cfg = removeAutoSwitchRule(cfg, id);
  assert.equal(cfg.rules.length, 0);

  assert.equal(normalizeExePath('C://Games//CS2.EXE'), 'c:\\games\\cs2.exe');
  assert.equal(normalizeExeName('C:\\Games\\CS2.EXE'), 'cs2.exe');
});

test('Multi-keyboard concurrent binding allows independent slots for the same app on different keyboards', () => {
  let cfg = normalizeAutoSwitchConfig({ ...DEFAULT_AUTO_SWITCH_CONFIG, enabled: true });
  const valorant = { name: 'Valorant', exeName: 'valorant.exe', exePath: 'C:\\Riot Games\\VALORANT\\valorant.exe' };

  cfg = upsertAutoSwitchRule(cfg, valorant, 'su66', 'Config2', 'su66');
  cfg = upsertAutoSwitchRule(cfg, valorant, 'ae64', 'Config4', 'ae64');

  assert.equal(cfg.rules.length, 2);
  assert.equal(cfg.rules[0].targetDeviceKey, 'su66');
  assert.equal(cfg.rules[0].slotsByDevice.su66, 'Config2');
  assert.equal(cfg.rules[1].targetDeviceKey, 'ae64');
  assert.equal(cfg.rules[1].slotsByDevice.ae64, 'Config4');

  const resolved = resolveMultiKeyboardTargets(
    cfg,
    { exeName: 'valorant.exe', exePath: 'C:\\Riot Games\\VALORANT\\valorant.exe' },
    [
      { deviceKey: 'su66', currentSlot: 'Config1' },
      { deviceKey: 'ae64', currentSlot: 'Config1' },
    ],
  );

  assert.equal(resolved.su66.matched, true);
  assert.equal(resolved.su66.targetSlot, 'Config2');
  assert.equal(resolved.su66.shouldSwitch, true);
  assert.equal(resolved.ae64.matched, true);
  assert.equal(resolved.ae64.targetSlot, 'Config4');
  assert.equal(resolved.ae64.shouldSwitch, true);
});

test('Multi-keyboard concurrent resolution isolates distinct apps and independent default desktop fallbacks', () => {
  let cfg = normalizeAutoSwitchConfig({ ...DEFAULT_AUTO_SWITCH_CONFIG, enabled: true });
  cfg = setDefaultSlotForDevice(cfg, 'su66', 'Config1');
  cfg = setDefaultSlotForDevice(cfg, 'ae64', 'Config2');
  cfg = upsertAutoSwitchRule(cfg, { name: 'CS2', exeName: 'cs2.exe' }, 'su66', 'Config3', 'su66');
  cfg = upsertAutoSwitchRule(cfg, { name: 'Apex', exeName: 'r5apex.exe' }, 'ae64', 'Config4', 'ae64');

  const onCs2 = resolveMultiKeyboardTargets(
    cfg,
    { exeName: 'cs2.exe' },
    [
      { deviceKey: 'su66', currentSlot: 'Config1' },
      { deviceKey: 'ae64', currentSlot: 'Config4' },
    ],
  );

  assert.equal(onCs2.su66.matched, true);
  assert.equal(onCs2.su66.targetSlot, 'Config3');
  assert.equal(onCs2.su66.shouldSwitch, true);
  assert.equal(onCs2.ae64.matched, false);
  assert.equal(onCs2.ae64.isFallback, true);
  assert.equal(onCs2.ae64.targetSlot, 'Config2');
  assert.equal(onCs2.ae64.shouldSwitch, true);
});

test('getRulesForKeyboardScope returns all rules for ALL_DEVICES_SCOPE and scoped + wildcard rules ordered for concrete keyboard', () => {
  let cfg = normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG);
  cfg = upsertAutoSwitchRule(cfg, { name: 'GlobalApp', exeName: 'global.exe' }, 'su66', 'Config2', ALL_DEVICES_SCOPE);
  cfg = upsertAutoSwitchRule(cfg, { name: 'Su66App', exeName: 'cs2.exe' }, 'su66', 'Config3', 'su66');
  cfg = upsertAutoSwitchRule(cfg, { name: 'Ae64App', exeName: 'r5apex.exe' }, 'ae64', 'Config4', 'ae64');

  const allScoped = getRulesForKeyboardScope(cfg.rules, ALL_DEVICES_SCOPE);
  assert.equal(allScoped.length, 3);

  const su66Scoped = getRulesForKeyboardScope(cfg.rules, 'su66');
  assert.equal(su66Scoped.length, 2);
  assert.equal(su66Scoped[0].exeName, 'cs2.exe');
  assert.equal(su66Scoped[1].exeName, 'global.exe');
});

test('updateRuleTargetDevice merges colliding rules cleanly when retargeting onto an occupied keyboard', () => {
  let cfg = normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG);
  const valorant = { name: 'Valorant', exeName: 'valorant.exe', exePath: 'C:\\Riot Games\\VALORANT\\valorant.exe' };
  cfg = upsertAutoSwitchRule(cfg, valorant, 'su66', 'Config2', 'su66');
  cfg = upsertAutoSwitchRule(cfg, valorant, 'ae64', 'Config4', 'ae64');

  const ae64RuleId = cfg.rules.find((r) => r.targetDeviceKey === 'ae64').id;
  cfg = updateRuleTargetDevice(cfg, ae64RuleId, 'su66', 'Config1');

  assert.equal(cfg.rules.length, 1);
  assert.equal(cfg.rules[0].targetDeviceKey, 'su66');
  assert.equal(cfg.rules[0].slotsByDevice.su66, 'Config2');
});

test('hasDevicePersistedRecords ignores 0-rule Config1 defaults and detects dedicated rules or custom default slots', () => {
  let cfg = normalizeAutoSwitchConfig({
    ...DEFAULT_AUTO_SWITCH_CONFIG,
    defaultSlotsByDevice: {
      phantomKb: 'Config1',
      customDefaultKb: 'Config3',
    },
    rules: [
      {
        id: 'r_global',
        name: 'Global',
        exeName: 'global.exe',
        targetDeviceKey: ALL_DEVICES_SCOPE,
        slotsByDevice: { [ALL_DEVICES_SCOPE]: 'Config2', mappedKb: 'Config4' },
      },
      {
        id: 'r_dedicated',
        name: 'CS2',
        exeName: 'cs2.exe',
        targetDeviceKey: 'dedicatedKb',
        slotsByDevice: { dedicatedKb: 'Config2' },
      },
    ],
  });

  assert.equal(hasDevicePersistedRecords(cfg, 'phantomKb'), false);
  assert.equal(hasDevicePersistedRecords(cfg, 'unknownKb'), false);
  assert.equal(hasDevicePersistedRecords(cfg, 'customDefaultKb'), true);
  assert.equal(hasDevicePersistedRecords(cfg, 'mappedKb'), true);
  assert.equal(hasDevicePersistedRecords(cfg, 'dedicatedKb'), true);
});

test('removeDeviceFromAutoSwitchConfig clears offline device defaults, labels, dedicated rules, and wildcard slots without touching others', () => {
  let cfg = normalizeAutoSwitchConfig({
    ...DEFAULT_AUTO_SWITCH_CONFIG,
    defaultSlotsByDevice: { su66: 'Config2', ae64: 'Config3' },
    deviceLabels: { su66: 'Su66 Max', ae64: 'AE64-MAX' },
    rules: [
      {
        id: 'r_su66',
        name: 'Valorant',
        exeName: 'valorant.exe',
        targetDeviceKey: 'su66',
        slotsByDevice: { su66: 'Config2' },
      },
      {
        id: 'r_ae64',
        name: 'Valorant',
        exeName: 'valorant.exe',
        targetDeviceKey: 'ae64',
        slotsByDevice: { ae64: 'Config4' },
      },
      {
        id: 'r_all',
        name: 'OBS',
        exeName: 'obs64.exe',
        targetDeviceKey: ALL_DEVICES_SCOPE,
        slotsByDevice: { [ALL_DEVICES_SCOPE]: 'Config1', su66: 'Config3', ae64: 'Config2' },
      },
    ],
  });

  const cleaned = removeDeviceFromAutoSwitchConfig(cfg, 'su66');

  assert.equal(cleaned.defaultSlotsByDevice.su66, undefined);
  assert.equal(cleaned.defaultSlotsByDevice.ae64, 'Config3');
  assert.equal(cleaned.deviceLabels.su66, undefined);
  assert.equal(cleaned.deviceLabels.ae64, 'AE64-MAX');
  assert.equal(cleaned.rules.length, 2);
  assert.equal(cleaned.rules.some((r) => r.id === 'r_su66'), false);
  const allRule = cleaned.rules.find((r) => r.id === 'r_all');
  assert.equal(allRule.slotsByDevice.su66, undefined);
  assert.equal(allRule.slotsByDevice.ae64, 'Config2');
});

test('resolveUniqueSnSiblingKey merges only when exactly one SN sibling exists for an unhandshaked baseScope', () => {
  assert.equal(
    resolveUniqueSnSiblingKey('profile_su66_max_lay_66', ['profile_su66_max_lay_66_sn_574901', 'profile_ae64_lay_64_sn_111']),
    'profile_su66_max_lay_66_sn_574901'
  );
  assert.equal(
    resolveUniqueSnSiblingKey('profile_su66_max_lay_66', ['profile_su66_max_lay_66_sn_111', 'profile_su66_max_lay_66_sn_222']),
    null
  );
  assert.equal(
    resolveUniqueSnSiblingKey('profile_su66_max_lay_66', ['profile_ae64_lay_64_sn_111']),
    null
  );
  assert.equal(
    resolveUniqueSnSiblingKey('profile_su66_max_lay_66_sn_111', ['profile_su66_max_lay_66_sn_111']),
    null
  );
});

test('multi-category device inference and parallel fault-isolated auto-switch dispatch', async () => {
  assert.equal(inferAutoSwitchDeviceCategory({ name: 'MCHOSE GT 75', extensionId: 'mchose-keyboard' }), 'keyboard');
  assert.equal(inferAutoSwitchDeviceCategory({ name: 'A5 V3 Ultra+', extensionId: 'mchose-mouse' }), 'mouse');
  assert.equal(inferAutoSwitchDeviceCategory({ name: 'Pro Wireless Headset' }), 'headset');
  assert.equal(inferAutoSwitchDeviceCategory({ name: 'Desktop Soundbar' }), 'speaker');
  assert.equal(inferAutoSwitchDeviceCategory({ name: 'MagDock Hub' }), 'dock');
  assert.equal(getAutoSwitchCategoryLabel('speaker'), '音响');
  assert.equal(slotKeyToIndex('Config1'), 0);
  assert.equal(slotKeyToIndex('Config4'), 3);

  const devices = [
    { key: 'kb-1', name: 'GT 75', category: 'keyboard', connected: true },
    { key: 'ms-1', name: 'A5 V3', category: 'mouse', connected: true },
    { key: 'hs-1', name: 'V9 Pro', category: 'headset', connected: true },
    { key: 'sp-1', name: 'Soundbar', category: 'speaker', connected: true },
  ];
  const cfg = {
    enabled: true,
    fallbackMode: 'default',
    defaultSlotsByDevice: {},
    rules: [
      {
        id: 'cs2',
        name: 'CS2',
        exeName: 'cs2.exe',
        enabled: true,
        targetDeviceKey: ALL_DEVICES_SCOPE,
        slotsByDevice: {
          'kb-1': 'Config2',
          'ms-1': 'Config3',
          'hs-1': 'Config4',
          'sp-1': 'Config2',
        },
      },
    ],
  };

  const calls = [];
  const res = await dispatchMultiDeviceAutoSwitch({
    config: cfg,
    fgEvent: { exeName: 'cs2.exe' },
    devices,
    activeSlotsByDevice: { 'kb-1': 'Config1', 'ms-1': 'Config1', 'hs-1': 'Config1', 'sp-1': 'Config1' },
    switchDeviceSlot: async (dev, slotKey, slotIndex) => {
      calls.push({ key: dev.key, slotKey, slotIndex });
      if (dev.key === 'hs-1') throw new Error('headset busy');
      return true;
    },
  });

  assert.equal(res.evaluatedCount, 4);
  assert.equal(res.switched.length, 4);
  assert.equal(res.switched.filter((s) => s.ok).length, 3);
  assert.equal(res.switched.find((s) => s.key === 'hs-1').ok, false);
  assert.deepEqual(
    calls.map((c) => [c.key, c.slotIndex]).sort(),
    [
      ['hs-1', 3],
      ['kb-1', 1],
      ['ms-1', 2],
      ['sp-1', 1],
    ]
  );
});
