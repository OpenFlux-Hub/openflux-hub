import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_NOTIFICATION_PREFS,
  LOW_BATTERY_NOTIFICATION_STATE,
  normalizeNotificationPrefs,
  mergeHubSettingsWithNotifications,
  toggleAutoSwitchNotifyConfig,
  getNotificationPanelStates,
} from '../../src/utils/notificationPrefs.js';
import { DEFAULT_AUTO_SWITCH_CONFIG } from '../../src/services/autoSwitchService.js';

test('normalizeNotificationPrefs applies safe defaults (manual=true, lockKeys=false, fallback language)', () => {
  const defaults = normalizeNotificationPrefs(null, 'en-US');
  assert.equal(defaults.notifyManualProfile, true);
  assert.equal(defaults.notifyLockKeys, false);
  assert.equal(defaults.notifyLanguage, 'en-US');

  assert.equal(DEFAULT_NOTIFICATION_PREFS.notifyManualProfile, true);
  assert.equal(DEFAULT_NOTIFICATION_PREFS.notifyLockKeys, false);

  const custom = normalizeNotificationPrefs(
    { notifyManualProfile: 0, notifyLockKeys: 1, notifyLanguage: 'ja-JP' },
    'zh-CN'
  );
  assert.equal(custom.notifyManualProfile, false);
  assert.equal(custom.notifyLockKeys, true);
  assert.equal(custom.notifyLanguage, 'ja-JP');
});

test('mergeHubSettingsWithNotifications preserves general settings and passes notifyLanguage through', () => {
  const existing = {
    autoLaunch: true,
    launchMinimizeToTray: true,
    closeAction: 'exit',
    autoUpdate: false,
  };

  const merged = mergeHubSettingsWithNotifications(
    existing,
    { notifyManualProfile: false, notifyLockKeys: true, notifyLanguage: 'ja-JP' },
    'zh-CN'
  );

  assert.equal(merged.autoLaunch, true);
  assert.equal(merged.launchMinimizeToTray, true);
  assert.equal(merged.closeAction, 'exit');
  assert.equal(merged.autoUpdate, false);
  assert.equal(merged.notifyManualProfile, false);
  assert.equal(merged.notifyLockKeys, true);
  assert.equal(merged.notifyLanguage, 'ja-JP');
});

test('toggleAutoSwitchNotifyConfig updates autoSwitchConfig.notify bidirectionally without losing rules', () => {
  const base = {
    ...DEFAULT_AUTO_SWITCH_CONFIG,
    enabled: true,
    notify: true,
    rules: [{ id: 'r1', name: 'Valorant', exeName: 'valorant.exe', targetDeviceKey: 'su66', slotsByDevice: { su66: 'Config2' } }],
  };

  const disabledNotify = toggleAutoSwitchNotifyConfig(base, false);
  assert.equal(disabledNotify.notify, false);
  assert.equal(disabledNotify.enabled, true);
  assert.equal(disabledNotify.rules.length, 1);

  const reenabledNotify = toggleAutoSwitchNotifyConfig(disabledNotify, true);
  assert.equal(reenabledNotify.notify, true);
  assert.equal(reenabledNotify.rules.length, 1);
});

test('getNotificationPanelStates keeps low-battery notification permanently locked as comingSoon and disabled', () => {
  assert.equal(LOW_BATTERY_NOTIFICATION_STATE.enabled, false);
  assert.equal(LOW_BATTERY_NOTIFICATION_STATE.disabled, true);
  assert.equal(LOW_BATTERY_NOTIFICATION_STATE.comingSoon, true);

  const states = getNotificationPanelStates(
    { notifyManualProfile: true, notifyLockKeys: true, notifyLowBattery: true },
    { ...DEFAULT_AUTO_SWITCH_CONFIG, enabled: false, notify: true },
    'zh-CN'
  );

  assert.equal(states.manualProfile.enabled, true);
  assert.equal(states.manualProfile.disabled, false);
  assert.equal(states.autoProfile.enabled, true);
  assert.equal(states.autoProfile.masterEnabled, false);
  assert.equal(states.lockKeys.enabled, true);
  assert.equal(states.lockKeys.disabled, false);
  assert.equal(states.lowBattery.enabled, false);
  assert.equal(states.lowBattery.disabled, true);
  assert.equal(states.lowBattery.comingSoon, true);
});
