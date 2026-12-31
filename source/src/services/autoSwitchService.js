export const AUTO_SWITCH_STORAGE_KEY = 'astraflux_auto_switch_config_v1';
export const AUTO_SWITCH_META_KEY = 'astraflux_auto_switch_meta_v1';
export const VALID_BOARD_SLOTS = ['Config1', 'Config2', 'Config3', 'Config4'];
export const ALL_DEVICES_SCOPE = '__all__';

export const SYSTEM_NOISE_EXES = new Set([
  'searchhost.exe',
  'searchui.exe',
  'searchapp.exe',
  'startmenuexperiencehost.exe',
  'shellexperiencehost.exe',
  'lockapp.exe',
  'textinputhost.exe',
  'shellhost.exe',
  'openflux-hub.exe',
  'openflux.exe',
  'astraflux-hub.exe',
  'electron.exe',
  'applicationframehost.exe',
  'dwm.exe',
]);

export const DEFAULT_AUTO_SWITCH_CONFIG = Object.freeze({
  enabled: false,
  notify: true,
  fallbackMode: 'default',
  defaultSlotsByDevice: {},
  deviceLabels: {},
  rules: [],
});

export function isValidBoardSlot(slotKey) {
  return typeof slotKey === 'string' && VALID_BOARD_SLOTS.includes(slotKey);
}

export function normalizeExePath(rawPath) {
  if (typeof rawPath !== 'string') return '';
  return rawPath
    .trim()
    .replace(/\//g, '\\')
    .replace(/\\+/g, '\\')
    .toLowerCase();
}

export function normalizeExeName(rawExeOrPath) {
  if (typeof rawExeOrPath !== 'string') return '';
  const cleaned = rawExeOrPath.trim().replace(/\//g, '\\');
  if (!cleaned) return '';
  const idx = cleaned.lastIndexOf('\\');
  const base = idx >= 0 ? cleaned.slice(idx + 1) : cleaned;
  return base.trim().toLowerCase();
}

export function isSystemNoiseProcess(fgEvent) {
  if (!fgEvent || typeof fgEvent !== 'object') return false;
  const exe = normalizeExeName(
    fgEvent.exeName || fgEvent.exe || fgEvent.exePath || fgEvent.path || ''
  );
  if (!exe) return false;
  return SYSTEM_NOISE_EXES.has(exe);
}

/**
 * Derive a rule's effective targetDeviceKey ('__all__' or a concrete device key).
 * Backward compatible with legacy rules lacking targetDeviceKey:
 *   - If slotsByDevice has exactly 1 concrete key and no '__all__', bind to that key.
 *   - Otherwise default to ALL_DEVICES_SCOPE ('__all__').
 */
export function getRuleTargetDeviceKey(rule) {
  if (rule && typeof rule.targetDeviceKey === 'string' && rule.targetDeviceKey.trim()) {
    return rule.targetDeviceKey.trim();
  }
  const slotsMap = rule?.slotsByDevice;
  if (slotsMap && typeof slotsMap === 'object') {
    const validKeys = Object.entries(slotsMap)
      .filter(([k, v]) => typeof k === 'string' && k.trim() && isValidBoardSlot(v))
      .map(([k]) => k.trim());
    if (!validKeys.includes(ALL_DEVICES_SCOPE) && validKeys.length === 1) {
      return validKeys[0];
    }
  }
  return ALL_DEVICES_SCOPE;
}

/**
 * Resolve the display/effective board slot for a rule given an optional fallback device key.
 */
export function getRuleEffectiveSlot(rule, fallbackDeviceKey = 'default') {
  const slotsMap = rule?.slotsByDevice;
  if (!slotsMap || typeof slotsMap !== 'object') return '';
  const target = getRuleTargetDeviceKey(rule);

  if (target !== ALL_DEVICES_SCOPE) {
    if (isValidBoardSlot(slotsMap[target])) return slotsMap[target];
    if (fallbackDeviceKey && isValidBoardSlot(slotsMap[fallbackDeviceKey])) return slotsMap[fallbackDeviceKey];
    if (isValidBoardSlot(slotsMap[ALL_DEVICES_SCOPE])) return slotsMap[ALL_DEVICES_SCOPE];
  } else {
    if (fallbackDeviceKey && isValidBoardSlot(slotsMap[fallbackDeviceKey])) return slotsMap[fallbackDeviceKey];
    if (isValidBoardSlot(slotsMap[ALL_DEVICES_SCOPE])) return slotsMap[ALL_DEVICES_SCOPE];
  }

  for (const val of Object.values(slotsMap)) {
    if (isValidBoardSlot(val)) return val;
  }
  return '';
}

export function normalizeRule(item, idx = 0) {
  if (!item || typeof item !== 'object') return null;
  const exePath = typeof item.exePath === 'string' ? item.exePath.trim() : '';
  const exeName = normalizeExeName(item.exeName || exePath);
  if (!exeName && !exePath) return null;

  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `rule_${exeName}_${idx}`;
  const slotsByDevice = {};
  if (item.slotsByDevice && typeof item.slotsByDevice === 'object') {
    for (const [devKey, slotVal] of Object.entries(item.slotsByDevice)) {
      if (typeof devKey === 'string' && devKey.trim() && isValidBoardSlot(slotVal)) {
        slotsByDevice[devKey.trim()] = slotVal;
      }
    }
  }

  const displayName =
    typeof item.name === 'string' && item.name.trim()
      ? item.name.trim()
      : exeName.replace(/\.exe$/i, '') || exeName;

  const targetDeviceKey = getRuleTargetDeviceKey({
    targetDeviceKey: item.targetDeviceKey,
    slotsByDevice,
  });

  return {
    id,
    name: displayName,
    exeName,
    exePath,
    iconDataUrl: typeof item.iconDataUrl === 'string' && item.iconDataUrl ? item.iconDataUrl : undefined,
    enabled: item.enabled !== false,
    targetDeviceKey,
    slotsByDevice,
  };
}

export function normalizeAutoSwitchConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const fallbackMode = src.fallbackMode === 'keep' ? 'keep' : 'default';

  const defaultSlotsByDevice = {};
  if (src.defaultSlotsByDevice && typeof src.defaultSlotsByDevice === 'object') {
    for (const [devKey, slotVal] of Object.entries(src.defaultSlotsByDevice)) {
      if (typeof devKey === 'string' && devKey.trim() && isValidBoardSlot(slotVal)) {
        defaultSlotsByDevice[devKey.trim()] = slotVal;
      }
    }
  }

  const deviceLabels = {};
  if (src.deviceLabels && typeof src.deviceLabels === 'object' && !Array.isArray(src.deviceLabels)) {
    for (const [devKey, label] of Object.entries(src.deviceLabels)) {
      if (typeof devKey === 'string' && devKey.trim() && typeof label === 'string' && label.trim()) {
        deviceLabels[devKey.trim()] = label.trim();
      }
    }
  }

  const seenIds = new Set();
  const rules = [];
  if (Array.isArray(src.rules)) {
    for (let i = 0; i < src.rules.length; i += 1) {
      const normalized = normalizeRule(src.rules[i], i);
      if (!normalized) continue;
      let id = normalized.id;
      if (seenIds.has(id)) {
        id = `${id}_${i}`;
      }
      seenIds.add(id);
      rules.push(id === normalized.id ? normalized : { ...normalized, id });
    }
  }

  return {
    enabled: Boolean(src.enabled),
    notify: src.notify !== false,
    fallbackMode,
    defaultSlotsByDevice,
    deviceLabels,
    rules,
  };
}

function isRuleEligibleForDevice(rule, activeDeviceScope) {
  const target = getRuleTargetDeviceKey(rule);
  return target === ALL_DEVICES_SCOPE || target === activeDeviceScope;
}

function findBestProcessMatch(list, fgPath, fgExe) {
  if (!Array.isArray(list) || list.length === 0) return null;
  if (fgPath) {
    const byPath = list.find((r) => {
      const rulePath = normalizeExePath(r.exePath);
      return Boolean(rulePath) && rulePath === fgPath;
    });
    if (byPath) return byPath;
  }
  if (fgExe) {
    return list.find((r) => normalizeExeName(r.exeName || r.exePath) === fgExe) || null;
  }
  return null;
}

/**
 * Pure rule matching engine with strict two-tier device isolation:
 *   1. Filter out disabled rules & rules bound to a different concrete targetDeviceKey.
 *   2. Priority: concrete targetDeviceKey === activeDeviceKey (exact path > exeName)
 *      > wildcard targetDeviceKey === '__all__' (exact path > exeName).
 *   3. Unmatched fallback: 'default' -> defaultSlotsByDevice[deviceKey] || 'Config1'; 'keep' -> no-op.
 * Ignores system noise overlays & performs idempotency check against currentActiveSlot.
 */
export function resolveAutoSwitchTarget(config, fgEvent, deviceKey = 'default', currentActiveSlot = null) {
  const normalized = normalizeAutoSwitchConfig(config);
  if (!normalized.enabled) {
    return {
      matched: false,
      shouldSwitch: false,
      reason: 'disabled',
      targetSlot: null,
      rule: null,
      isFallback: false,
    };
  }

  if (!fgEvent || typeof fgEvent !== 'object') {
    return {
      matched: false,
      shouldSwitch: false,
      reason: 'invalid_event',
      targetSlot: null,
      rule: null,
      isFallback: false,
    };
  }

  const fgPath = normalizeExePath(fgEvent.exePath || fgEvent.path || '');
  const fgExe = normalizeExeName(fgEvent.exeName || fgEvent.exe || fgPath);

  if (!fgExe && !fgPath) {
    return {
      matched: false,
      shouldSwitch: false,
      reason: 'invalid_event',
      targetSlot: null,
      rule: null,
      isFallback: false,
    };
  }

  if (SYSTEM_NOISE_EXES.has(fgExe)) {
    return {
      matched: false,
      shouldSwitch: false,
      reason: 'system_noise',
      targetSlot: null,
      rule: null,
      isFallback: false,
    };
  }

  const scope = typeof deviceKey === 'string' && deviceKey.trim() ? deviceKey.trim() : 'default';
  const activeRules = normalized.rules.filter((r) => r.enabled !== false);
  const eligibleRules = activeRules.filter((r) => isRuleEligibleForDevice(r, scope));

  const deviceSpecificRules = eligibleRules.filter((r) => getRuleTargetDeviceKey(r) === scope);
  const wildcardRules = eligibleRules.filter((r) => getRuleTargetDeviceKey(r) === ALL_DEVICES_SCOPE);

  const matchedRule =
    findBestProcessMatch(deviceSpecificRules, fgPath, fgExe) ||
    findBestProcessMatch(wildcardRules, fgPath, fgExe) ||
    null;

  if (matchedRule) {
    const matchedTarget = getRuleTargetDeviceKey(matchedRule);
    const slot =
      matchedTarget === ALL_DEVICES_SCOPE
        ? isValidBoardSlot(matchedRule.slotsByDevice?.[scope])
          ? matchedRule.slotsByDevice[scope]
          : matchedRule.slotsByDevice?.[ALL_DEVICES_SCOPE]
        : matchedRule.slotsByDevice?.[scope];

    if (!isValidBoardSlot(slot)) {
      return {
        matched: true,
        shouldSwitch: false,
        reason: 'unassigned_device',
        targetSlot: null,
        rule: matchedRule,
        isFallback: false,
      };
    }

    if (currentActiveSlot && slot === currentActiveSlot) {
      return {
        matched: true,
        shouldSwitch: false,
        reason: 'already_active',
        targetSlot: slot,
        rule: matchedRule,
        isFallback: false,
      };
    }

    return {
      matched: true,
      shouldSwitch: true,
      reason: 'rule_match',
      targetSlot: slot,
      rule: matchedRule,
      isFallback: false,
    };
  }

  if (normalized.fallbackMode === 'keep') {
    return {
      matched: false,
      shouldSwitch: false,
      reason: 'fallback_keep',
      targetSlot: null,
      rule: null,
      isFallback: true,
    };
  }

  const defaultSlot = isValidBoardSlot(normalized.defaultSlotsByDevice?.[scope])
    ? normalized.defaultSlotsByDevice[scope]
    : 'Config1';

  if (currentActiveSlot && defaultSlot === currentActiveSlot) {
    return {
      matched: false,
      shouldSwitch: false,
      reason: 'already_active',
      targetSlot: defaultSlot,
      rule: null,
      isFallback: true,
    };
  }

  return {
    matched: false,
    shouldSwitch: true,
    reason: 'fallback_default',
    targetSlot: defaultSlot,
    rule: null,
    isFallback: true,
  };
}

export function upsertAutoSwitchRule(
  config,
  appItem,
  deviceKey = 'default',
  defaultSlot = 'Config1',
  targetDeviceKey
) {
  const current = normalizeAutoSwitchConfig(config);
  const explicitTarget =
    typeof targetDeviceKey === 'string' && targetDeviceKey.trim() ? targetDeviceKey.trim() : null;
  const scope =
    explicitTarget || (typeof deviceKey === 'string' && deviceKey.trim() ? deviceKey.trim() : ALL_DEVICES_SCOPE);
  const slot = isValidBoardSlot(defaultSlot) ? defaultSlot : 'Config1';

  const rawPath = typeof appItem?.exePath === 'string' ? appItem.exePath.trim() : '';
  const normPath = normalizeExePath(rawPath);
  const rawExe = normalizeExeName(appItem?.exeName || appItem?.exe || rawPath);
  if (!rawExe && !normPath) return current;

  const matchesProcess = (r) => {
    const rPath = normalizeExePath(r.exePath);
    if (normPath && rPath) return rPath === normPath;
    return normalizeExeName(r.exeName || r.exePath) === rawExe;
  };

  // When explicitTarget is given, deduplicate by (process + targetDeviceKey) so different keyboards maintain independent rules
  const existingIdx = explicitTarget
    ? current.rules.findIndex((r) => matchesProcess(r) && getRuleTargetDeviceKey(r) === explicitTarget)
    : current.rules.findIndex((r) => matchesProcess(r));

  if (existingIdx >= 0) {
    const prev = current.rules[existingIdx];
    const prevTarget = getRuleTargetDeviceKey(prev);
    let nextTarget = prevTarget;
    if (explicitTarget) {
      nextTarget = explicitTarget;
    } else if (prevTarget !== ALL_DEVICES_SCOPE && prevTarget !== scope) {
      // Multi-device legacy 4-arg upsert promotes rule to wildcard so both devices stay active
      nextTarget = ALL_DEVICES_SCOPE;
    }

    const nextRule = {
      ...prev,
      name: typeof appItem?.name === 'string' && appItem.name.trim() ? appItem.name.trim() : prev.name,
      exePath: rawPath || prev.exePath,
      iconDataUrl: appItem?.iconDataUrl || prev.iconDataUrl,
      enabled: true,
      targetDeviceKey: nextTarget,
      slotsByDevice: {
        ...prev.slotsByDevice,
        [scope]: prev.slotsByDevice?.[scope] || slot,
      },
    };
    const nextRules = [...current.rules];
    nextRules[existingIdx] = nextRule;
    return { ...current, rules: nextRules };
  }

  const displayName =
    typeof appItem?.name === 'string' && appItem.name.trim()
      ? appItem.name.trim()
      : rawExe.replace(/\.exe$/i, '') || rawExe;

  const newRule = {
    id: `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: displayName,
    exeName: rawExe,
    exePath: rawPath,
    iconDataUrl: typeof appItem?.iconDataUrl === 'string' && appItem.iconDataUrl ? appItem.iconDataUrl : undefined,
    enabled: true,
    targetDeviceKey: scope,
    slotsByDevice: {
      [scope]: slot,
    },
  };

  return {
    ...current,
    rules: [...current.rules, newRule],
  };
}

export function removeAutoSwitchRule(config, ruleId) {
  const current = normalizeAutoSwitchConfig(config);
  return {
    ...current,
    rules: current.rules.filter((r) => r.id !== ruleId),
  };
}

export function updateRuleTargetDevice(config, ruleId, nextDeviceKey, fallbackSlot = 'Config1') {
  const current = normalizeAutoSwitchConfig(config);
  const nextTarget =
    typeof nextDeviceKey === 'string' && nextDeviceKey.trim()
      ? nextDeviceKey.trim()
      : ALL_DEVICES_SCOPE;
  const safeFallback = isValidBoardSlot(fallbackSlot) ? fallbackSlot : 'Config1';

  const targetRule = current.rules.find((r) => r.id === ruleId);
  if (!targetRule) return current;

  const targetPath = normalizeExePath(targetRule.exePath);
  const targetExe = normalizeExeName(targetRule.exeName || targetRule.exePath);
  const isSameProcess = (r) => {
    const rPath = normalizeExePath(r.exePath);
    if (targetPath && rPath) return rPath === targetPath;
    return normalizeExeName(r.exeName || r.exePath) === targetExe;
  };

  // Detect any existing rule for the same process already bound to nextTarget so we merge cleanly without duplicates
  const conflictRule = current.rules.find(
    (r) => r.id !== ruleId && getRuleTargetDeviceKey(r) === nextTarget && isSameProcess(r)
  );

  const existingOnTarget = conflictRule?.slotsByDevice?.[nextTarget] || targetRule.slotsByDevice?.[nextTarget];
  const preservedSlot = isValidBoardSlot(existingOnTarget)
    ? existingOnTarget
    : getRuleEffectiveSlot(targetRule, nextTarget) || safeFallback;

  const nextRules = [];
  for (const r of current.rules) {
    if (conflictRule && r.id === conflictRule.id) {
      continue;
    }
    if (r.id === ruleId) {
      nextRules.push({
        ...r,
        enabled: conflictRule ? Boolean(r.enabled || conflictRule.enabled) : r.enabled,
        targetDeviceKey: nextTarget,
        slotsByDevice: {
          ...(conflictRule?.slotsByDevice || {}),
          ...r.slotsByDevice,
          [nextTarget]: preservedSlot,
        },
      });
    } else {
      nextRules.push(r);
    }
  }

  return {
    ...current,
    rules: nextRules,
  };
}

/**
 * Filter rules belonging to a keyboard view scope:
 *   - ALL_DEVICES_SCOPE -> returns all rules.
 *   - Concrete device scope -> dedicated rules first, followed by ALL_DEVICES_SCOPE wildcard rules.
 */
export function getRulesForKeyboardScope(rules, scopeKey) {
  if (!Array.isArray(rules)) return [];
  if (!scopeKey || scopeKey === ALL_DEVICES_SCOPE) {
    return [...rules];
  }
  const dedicated = [];
  const wildcard = [];
  for (const r of rules) {
    const target = getRuleTargetDeviceKey(r);
    if (target === scopeKey) {
      dedicated.push(r);
    } else if (target === ALL_DEVICES_SCOPE) {
      wildcard.push(r);
    }
  }
  return [...dedicated, ...wildcard];
}

/**
 * Resolve target onboard slots across multiple keyboards concurrently for a foreground event.
 */
export function resolveMultiKeyboardTargets(config, fgEvent, devicesWithSlot = []) {
  const out = {};
  if (!Array.isArray(devicesWithSlot)) return out;
  for (const item of devicesWithSlot) {
    const devKey = typeof item === 'string' ? item : item?.deviceKey;
    if (typeof devKey !== 'string' || !devKey.trim()) continue;
    const curSlot = typeof item === 'object' && item !== null ? item.currentActiveSlot || null : null;
    out[devKey] = resolveAutoSwitchTarget(config, fgEvent, devKey, curSlot);
  }
  return out;
}

export function updateRuleSlot(config, ruleId, deviceKey = 'default', slotKey = 'Config1') {
  const current = normalizeAutoSwitchConfig(config);
  if (!isValidBoardSlot(slotKey)) return current;
  const scope = typeof deviceKey === 'string' && deviceKey.trim() ? deviceKey.trim() : ALL_DEVICES_SCOPE;

  return {
    ...current,
    rules: current.rules.map((r) => {
      if (r.id !== ruleId) return r;
      const target = getRuleTargetDeviceKey(r);
      const nextSlots = { ...r.slotsByDevice };
      if (target === ALL_DEVICES_SCOPE) {
        nextSlots[ALL_DEVICES_SCOPE] = slotKey;
        if (scope && scope !== 'default' && scope !== ALL_DEVICES_SCOPE) {
          nextSlots[scope] = slotKey;
        }
      } else {
        nextSlots[target] = slotKey;
      }
      return {
        ...r,
        slotsByDevice: nextSlots,
      };
    }),
  };
}

export const updateRuleSlotForDevice = updateRuleSlot;

export function toggleRuleEnabled(config, ruleId, enabled) {
  const current = normalizeAutoSwitchConfig(config);
  return {
    ...current,
    rules: current.rules.map((r) => (r.id === ruleId ? { ...r, enabled: Boolean(enabled) } : r)),
  };
}

export function setDefaultSlotForDevice(config, deviceKey = 'default', slotKey = 'Config1') {
  const current = normalizeAutoSwitchConfig(config);
  if (!isValidBoardSlot(slotKey)) return current;
  const scope = typeof deviceKey === 'string' && deviceKey.trim() ? deviceKey.trim() : 'default';
  return {
    ...current,
    defaultSlotsByDevice: {
      ...current.defaultSlotsByDevice,
      [scope]: slotKey,
    },
  };
}

/**
 * Determine whether a device has meaningful user-persisted auto-switch records.
 * Note: an unchanged default 'Config1' slot with zero rules is only a factory placeholder,
 * not a user-configured record, so offline devices with nothing else stay hidden.
 */
export function hasDevicePersistedRecords(config, deviceKey) {
  const key = typeof deviceKey === 'string' ? deviceKey.trim() : '';
  if (!key || key === 'default' || key === ALL_DEVICES_SCOPE) return false;
  const current = normalizeAutoSwitchConfig(config);

  const hasDedicatedRule = current.rules.some((r) => getRuleTargetDeviceKey(r) === key);
  if (hasDedicatedRule) return true;

  const hasRuleSlotMapping = current.rules.some(
    (r) => r?.slotsByDevice && isValidBoardSlot(r.slotsByDevice[key])
  );
  if (hasRuleSlotMapping) return true;

  const defaultSlot = current.defaultSlotsByDevice?.[key];
  if (isValidBoardSlot(defaultSlot) && defaultSlot !== 'Config1') {
    return true;
  }

  return false;
}

/**
 * Completely remove an offline/historical keyboard's persisted auto-switch records:
 * - removes defaultSlotsByDevice[deviceKey]
 * - removes deviceLabels[deviceKey]
 * - deletes dedicated rules bound to deviceKey
 * - strips deviceKey slot overrides inside wildcard ALL_DEVICES_SCOPE rules
 */
export function removeDeviceFromAutoSwitchConfig(config, deviceKey) {
  const current = normalizeAutoSwitchConfig(config);
  const key = typeof deviceKey === 'string' ? deviceKey.trim() : '';
  if (!key || key === 'default' || key === ALL_DEVICES_SCOPE) return current;

  const nextDefaults = { ...current.defaultSlotsByDevice };
  delete nextDefaults[key];

  const nextLabels = { ...(current.deviceLabels || {}) };
  delete nextLabels[key];

  const nextRules = [];
  for (const rule of current.rules) {
    if (getRuleTargetDeviceKey(rule) === key) {
      continue;
    }
    const slots = rule?.slotsByDevice && typeof rule.slotsByDevice === 'object' ? { ...rule.slotsByDevice } : {};
    if (Object.prototype.hasOwnProperty.call(slots, key)) {
      delete slots[key];
    }
    nextRules.push({
      ...rule,
      slotsByDevice: slots,
    });
  }

  return normalizeAutoSwitchConfig({
    ...current,
    defaultSlotsByDevice: nextDefaults,
    deviceLabels: nextLabels,
    rules: nextRules,
  });
}

/**
 * When a secondary keyboard is plugged in via WebHID without a handshake SN yet
 * (producing baseScope like "profile_su66_max_lay_66"), resolve its unique
 * recorded "..._sn_<SN>" sibling key if and only if exactly 1 matching SN exists
 * in knownKeys. When 0 or >=2 matching SN siblings exist, return null to avoid ambiguity.
 */
export function resolveUniqueSnSiblingKey(baseScope, knownKeys = []) {
  const base = typeof baseScope === 'string' ? baseScope.trim() : '';
  if (!base || base.includes('_sn_')) return null;

  const prefix = `${base}_sn_`;
  const matches = new Set();
  for (const candidate of knownKeys || []) {
    if (typeof candidate !== 'string') continue;
    const clean = candidate.trim();
    if (clean.startsWith(prefix) && clean.length > prefix.length) {
      matches.add(clean);
    }
  }
  if (matches.size === 1) {
    return Array.from(matches)[0];
  }
  return null;
}

function readLocalFallback() {
  if (typeof localStorage === 'undefined') return normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG);
  try {
    const raw = localStorage.getItem(AUTO_SWITCH_STORAGE_KEY);
    if (!raw) return normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG);
    return normalizeAutoSwitchConfig(JSON.parse(raw));
  } catch {
    return normalizeAutoSwitchConfig(DEFAULT_AUTO_SWITCH_CONFIG);
  }
}

function writeLocalFallback(config) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(AUTO_SWITCH_STORAGE_KEY, JSON.stringify(config));
  } catch {}
}

function readLocalMeta() {
  if (typeof localStorage === 'undefined') return { ruleTargetDevices: {}, deviceLabels: {} };
  try {
    const raw = localStorage.getItem(AUTO_SWITCH_META_KEY);
    if (!raw) return { ruleTargetDevices: {}, deviceLabels: {} };
    const parsed = JSON.parse(raw);
    return {
      ruleTargetDevices:
        parsed?.ruleTargetDevices && typeof parsed.ruleTargetDevices === 'object'
          ? parsed.ruleTargetDevices
          : {},
      deviceLabels:
        parsed?.deviceLabels && typeof parsed.deviceLabels === 'object' ? parsed.deviceLabels : {},
    };
  } catch {
    return { ruleTargetDevices: {}, deviceLabels: {} };
  }
}

function writeLocalMeta(config) {
  if (typeof localStorage === 'undefined' || !config || typeof config !== 'object') return;
  try {
    const prev = readLocalMeta();
    const ruleTargetDevices = {};
    if (Array.isArray(config.rules)) {
      for (const r of config.rules) {
        if (r?.id) {
          ruleTargetDevices[r.id] = getRuleTargetDeviceKey(r);
        }
      }
    }
    const deviceLabels = {
      ...prev.deviceLabels,
      ...(config.deviceLabels && typeof config.deviceLabels === 'object' ? config.deviceLabels : {}),
    };
    localStorage.setItem(
      AUTO_SWITCH_META_KEY,
      JSON.stringify({ ruleTargetDevices, deviceLabels })
    );
  } catch {}
}

function mergeLocalMeta(rawConfig) {
  const meta = readLocalMeta();
  const src = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const mergedRules = Array.isArray(src.rules)
    ? src.rules.map((r) => {
        if (!r || typeof r !== 'object') return r;
        const hasExplicitTarget = typeof r.targetDeviceKey === 'string' && r.targetDeviceKey.trim();
        const savedTarget = r.id ? meta.ruleTargetDevices[r.id] : null;
        if (!hasExplicitTarget && typeof savedTarget === 'string' && savedTarget.trim()) {
          return { ...r, targetDeviceKey: savedTarget.trim() };
        }
        return r;
      })
    : [];
  const mergedLabels = {
    ...meta.deviceLabels,
    ...(src.deviceLabels && typeof src.deviceLabels === 'object' ? src.deviceLabels : {}),
  };
  return normalizeAutoSwitchConfig({
    ...src,
    deviceLabels: mergedLabels,
    rules: mergedRules,
  });
}

function getApi() {
  if (typeof window === 'undefined') return null;
  return window.electronAPI || null;
}

export const autoSwitchService = {
  isElectronAvailable() {
    const api = getApi();
    return Boolean(api && typeof api.getAutoSwitchConfig === 'function');
  },

  mergeLocalMeta(rawConfig) {
    return mergeLocalMeta(rawConfig);
  },

  loadDeviceLabels() {
    return readLocalMeta().deviceLabels;
  },

  saveDeviceLabels(labelsMap) {
    if (typeof localStorage === 'undefined' || !labelsMap || typeof labelsMap !== 'object') return;
    try {
      const prev = readLocalMeta();
      const nextLabels = { ...prev.deviceLabels };
      let changed = false;
      for (const [k, v] of Object.entries(labelsMap)) {
        if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
          if (nextLabels[k.trim()] !== v.trim()) {
            nextLabels[k.trim()] = v.trim();
            changed = true;
          }
        }
      }
      if (changed) {
        localStorage.setItem(
          AUTO_SWITCH_META_KEY,
          JSON.stringify({ ruleTargetDevices: prev.ruleTargetDevices, deviceLabels: nextLabels })
        );
      }
    } catch {}
  },

  removeDeviceLabel(deviceKey) {
    const key = typeof deviceKey === 'string' ? deviceKey.trim() : '';
    if (!key || typeof localStorage === 'undefined') return;
    try {
      const prev = readLocalMeta();
      if (Object.prototype.hasOwnProperty.call(prev.deviceLabels, key)) {
        const nextLabels = { ...prev.deviceLabels };
        delete nextLabels[key];
        localStorage.setItem(
          AUTO_SWITCH_META_KEY,
          JSON.stringify({ ruleTargetDevices: prev.ruleTargetDevices, deviceLabels: nextLabels })
        );
      }
    } catch {}
  },

  async loadConfig() {
    const api = getApi();
    if (api && typeof api.getAutoSwitchConfig === 'function') {
      try {
        const res = await api.getAutoSwitchConfig();
        const synced = mergeLocalMeta(res);
        writeLocalFallback(synced);
        return synced;
      } catch {
        return mergeLocalMeta(readLocalFallback());
      }
    }
    return mergeLocalMeta(readLocalFallback());
  },

  async saveConfig(nextConfig) {
    const normalized = normalizeAutoSwitchConfig(nextConfig);
    writeLocalMeta(normalized);
    writeLocalFallback(normalized);
    const api = getApi();
    if (api && typeof api.saveAutoSwitchConfig === 'function') {
      try {
        const res = await api.saveAutoSwitchConfig(normalized);
        if (res && res.config) {
          const synced = mergeLocalMeta({
            ...res.config,
            deviceLabels: normalized.deviceLabels,
          });
          writeLocalFallback(synced);
          return synced;
        }
      } catch {}
    }
    return normalized;
  },

  async setEnabled(enabled) {
    const nextEnabled = Boolean(enabled);
    const api = getApi();
    if (api && typeof api.setAutoSwitchEnabled === 'function') {
      try {
        await api.setAutoSwitchEnabled(nextEnabled);
      } catch {}
    }
    const local = mergeLocalMeta(readLocalFallback());
    const updated = { ...local, enabled: nextEnabled };
    writeLocalFallback(updated);
    return updated;
  },

  async scanRunningApps(includeSystem = false) {
    const api = getApi();
    if (api && typeof api.scanRunningApps === 'function') {
      try {
        const list = await api.scanRunningApps(Boolean(includeSystem));
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    }
    return [];
  },

  async scanInstalledApps() {
    const api = getApi();
    if (api && typeof api.scanInstalledApps === 'function') {
      try {
        const list = await api.scanInstalledApps();
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    }
    return [];
  },

  async selectExeFile() {
    const api = getApi();
    if (api && typeof api.selectExeFile === 'function') {
      try {
        const res = await api.selectExeFile();
        return res || { canceled: true };
      } catch {
        return { canceled: true };
      }
    }
    return { canceled: true, unsupported: true };
  },

  async getFileIcon(exePath) {
    const api = getApi();
    if (api && typeof api.getFileIcon === 'function' && exePath) {
      try {
        return (await api.getFileIcon(exePath)) || null;
      } catch {
        return null;
      }
    }
    return null;
  },

  async getRecentForegroundApps() {
    const api = getApi();
    if (api && typeof api.getRecentForegroundApps === 'function') {
      try {
        const list = await api.getRecentForegroundApps();
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    }
    return [];
  },

  notifySwitch(title, body, extra = {}) {
    const api = getApi();
    if (api && typeof api.notifyAutoSwitchResult === 'function') {
      try {
        api.notifyAutoSwitchResult({ title, body, ...(extra && typeof extra === 'object' ? extra : {}) });
      } catch {}
    }
  },
};

export const AUTO_SWITCH_DEVICE_CATEGORIES = Object.freeze({
  keyboard: '键盘',
  mouse: '鼠标',
  headset: '耳机',
  speaker: '音响',
  dock: '底座',
  peripheral: '外设',
});

export function inferAutoSwitchDeviceCategory(dev = {}) {
  const rawCat = String(dev?.category || dev?.deviceType || dev?.kind || '').trim().toLowerCase();
  if (rawCat && AUTO_SWITCH_DEVICE_CATEGORIES[rawCat]) return rawCat;
  const hay = `${dev?.extensionId || ''} ${dev?.name || ''} ${dev?.displayName || ''} ${dev?.model || ''} ${dev?.productName || ''}`.toLowerCase();
  if (/\b(mouse|mice)\b|鼠标/.test(hay)) return 'mouse';
  if (/\b(headset|headphone|earphone|earbud)\b|耳机|耳麦/.test(hay)) return 'headset';
  if (/\b(speaker|soundbar|subwoofer|audio)\b|音响|音箱/.test(hay)) return 'speaker';
  if (/\b(dock|magdock|receiver|hub)\b|底座|接收器/.test(hay)) return 'dock';
  if (/\b(keyboard|kbd|via|zmk)\b|键盘|磁轴/.test(hay)) return 'keyboard';
  if (dev?.isSparklink || String(dev?.key || '').startsWith('profile_')) return 'keyboard';
  return 'peripheral';
}

export function getAutoSwitchCategoryLabel(category) {
  return AUTO_SWITCH_DEVICE_CATEGORIES[category] || AUTO_SWITCH_DEVICE_CATEGORIES.peripheral;
}

export function slotKeyToIndex(slotKey) {
  if (typeof slotKey === 'number' && Number.isFinite(slotKey)) {
    return Math.max(0, Math.min(3, Math.trunc(slotKey)));
  }
  const m = String(slotKey || '').match(/(\d+)/);
  if (m) {
    return Math.max(0, Math.min(3, Number(m[1]) - 1));
  }
  return 0;
}

/**
 * Multi-device parallel auto-switch dispatcher (keyboards, mice, headsets, speakers, docks).
 * Isolates per-device errors and enforces a hard timeout per device switch.
 */
export async function dispatchMultiDeviceAutoSwitch({
  config,
  fgEvent,
  devices = [],
  activeSlotsByDevice = {},
  switchDeviceSlot,
  timeoutMs = 1200,
} = {}) {
  const connected = (Array.isArray(devices) ? devices : []).filter(
    (d) => d && d.connected !== false && d.key && d.key !== ALL_DEVICES_SCOPE
  );
  let matchedRule = null;
  let isFallback = false;
  const tasks = [];

  for (const dev of connected) {
    const curSlot = activeSlotsByDevice[dev.key] || 'Config1';
    const decision = resolveAutoSwitchTarget(config, fgEvent, dev.key, curSlot);
    if (decision.matched && decision.rule && !matchedRule) {
      matchedRule = decision.rule;
    }
    if (decision.isFallback) {
      isFallback = true;
    }
    if (!decision.shouldSwitch || !decision.targetSlot || typeof switchDeviceSlot !== 'function') {
      continue;
    }
    const targetSlot = decision.targetSlot;
    const slotIndex = slotKeyToIndex(targetSlot);
    tasks.push(
      Promise.race([
        Promise.resolve()
          .then(() => switchDeviceSlot(dev, targetSlot, slotIndex))
          .then((ok) => ({
            key: dev.key,
            name: dev.name || dev.key,
            category: dev.category || inferAutoSwitchDeviceCategory(dev),
            targetSlot,
            ok: ok !== false,
          }))
          .catch((err) => ({
            key: dev.key,
            name: dev.name || dev.key,
            category: dev.category || inferAutoSwitchDeviceCategory(dev),
            targetSlot,
            ok: false,
            error: err?.message || String(err),
          })),
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                key: dev.key,
                name: dev.name || dev.key,
                category: dev.category || inferAutoSwitchDeviceCategory(dev),
                targetSlot,
                ok: false,
                error: 'timeout',
              }),
            Math.max(200, Number(timeoutMs) || 1200)
          )
        ),
      ])
    );
  }

  const switched = tasks.length > 0 ? await Promise.all(tasks) : [];
  return {
    matchedRule,
    isFallback,
    switched,
    evaluatedCount: connected.length,
  };
}

export default autoSwitchService;
