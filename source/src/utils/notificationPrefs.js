import { normalizeAutoSwitchConfig } from '../services/autoSwitchService.js';

export const HUB_SETTINGS_STORAGE_KEY = 'sparklink_hub_settings';

export const DEFAULT_LOCK_KEY_FILTER = Object.freeze({
  CapsLock: true,
  NumLock: true,
  ScrollLock: true,
});

export const DEFAULT_NOTIFICATION_PREFS = Object.freeze({
  notifyManualProfile: true,
  notifyLockKeys: false,
  notifyLockKeyFilter: DEFAULT_LOCK_KEY_FILTER,
  notifyFullscreenAvoidance: 'exclusive',
  notifyLanguage: 'zh-CN',
});

export const LOW_BATTERY_NOTIFICATION_STATE = Object.freeze({
  key: 'notifyLowBattery',
  enabled: false,
  disabled: true,
  comingSoon: true,
});

export const LOCK_KEY_DISPLAY_LABELS = Object.freeze({
  CapsLock: 'Caps Lock',
  NumLock: 'Num Lock',
  ScrollLock: 'Scroll Lock',
});

export function normalizeLockKeyFilter(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_LOCK_KEY_FILTER };
  }
  return {
    CapsLock: raw.CapsLock !== undefined ? Boolean(raw.CapsLock) : true,
    NumLock: raw.NumLock !== undefined ? Boolean(raw.NumLock) : true,
    ScrollLock: raw.ScrollLock !== undefined ? Boolean(raw.ScrollLock) : true,
  };
}

/**
 * Normalize notification preferences with safe defaults.
 * Manual profile switch defaults to enabled (true); lock key watch defaults to disabled (false).
 */
export function normalizeNotificationPrefs(raw, fallbackLanguage = 'zh-CN') {
  const safeLang =
    typeof raw?.notifyLanguage === 'string' && raw.notifyLanguage.trim()
      ? raw.notifyLanguage.trim()
      : typeof fallbackLanguage === 'string' && fallbackLanguage.trim()
        ? fallbackLanguage.trim()
        : DEFAULT_NOTIFICATION_PREFS.notifyLanguage;

  const avoidance = raw?.notifyFullscreenAvoidance === 'all' ? 'all' : 'exclusive';

  return {
    notifyManualProfile:
      raw?.notifyManualProfile !== undefined
        ? Boolean(raw.notifyManualProfile)
        : DEFAULT_NOTIFICATION_PREFS.notifyManualProfile,
    notifyLockKeys:
      raw?.notifyLockKeys !== undefined
        ? Boolean(raw.notifyLockKeys)
        : DEFAULT_NOTIFICATION_PREFS.notifyLockKeys,
    notifyLockKeyFilter: normalizeLockKeyFilter(raw?.notifyLockKeyFilter),
    notifyFullscreenAvoidance: avoidance,
    notifyLanguage: safeLang,
  };
}

/**
 * Merge notification preferences into an existing hub settings payload without dropping
 * unrelated general settings fields (autoLaunch, launchMinimizeToTray, closeAction, autoUpdate).
 */
export function mergeHubSettingsWithNotifications(existingRaw, notifPrefs, fallbackLanguage = 'zh-CN') {
  const base = existingRaw && typeof existingRaw === 'object' ? { ...existingRaw } : {};
  const normalized = normalizeNotificationPrefs(
    { ...base, ...(notifPrefs && typeof notifPrefs === 'object' ? notifPrefs : {}) },
    fallbackLanguage
  );
  return {
    ...base,
    ...normalized,
  };
}

/**
 * Toggle auto-switch notification flag cleanly and return normalized config.
 */
export function toggleAutoSwitchNotifyConfig(autoSwitchConfig, checked) {
  const normalized = normalizeAutoSwitchConfig(autoSwitchConfig);
  return {
    ...normalized,
    notify: Boolean(checked),
  };
}

/**
 * Return structured feature-state descriptors for the Notifications panel.
 * Low battery notification is explicitly locked as comingSoon / disabled until hardware telemetry lands.
 */
export function getNotificationPanelStates(notifPrefs, autoSwitchConfig, fallbackLanguage = 'zh-CN') {
  const prefs = normalizeNotificationPrefs(notifPrefs, fallbackLanguage);
  const autoCfg = normalizeAutoSwitchConfig(autoSwitchConfig);

  return {
    manualProfile: {
      key: 'notifyManualProfile',
      enabled: prefs.notifyManualProfile,
      disabled: false,
      comingSoon: false,
    },
    autoProfile: {
      key: 'notifyAutoProfile',
      enabled: autoCfg.notify !== false,
      masterEnabled: Boolean(autoCfg.enabled),
      disabled: false,
      comingSoon: false,
    },
    lockKeys: {
      key: 'notifyLockKeys',
      enabled: prefs.notifyLockKeys,
      disabled: false,
      comingSoon: false,
    },
    lowBattery: { ...LOW_BATTERY_NOTIFICATION_STATE },
  };
}

/**
 * Read raw hub settings from localStorage safely (returns null outside browser or on parse failure).
 */
export function readStoredHubSettings() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(HUB_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persist merged hub settings to localStorage safely.
 */
export function writeStoredHubSettings(payload) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(HUB_SETTINGS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
