/**
 * AstraFlux-HUB Unified Extension Module Registry (SDK v1)
 *
 * Manages both `type: "device"` and `type: "feature"` extension modules,
 * persists install/enable state and unsigned custom repository sources,
 * aggregates WebHID filters, and resolves UI contribution slots.
 */

export const EXT_STATE_STORAGE_KEY = 'astraflux_ext_state_v1';
export const EXT_CUSTOM_SOURCES_STORAGE_KEY = 'astraflux_ext_custom_sources_v1';

const VALID_EXTENSION_TYPES = new Set(['device', 'feature']);
const VALID_DEVICE_CATEGORIES = new Set([
  'keyboard',
  'mouse',
  'pad',
  'headset',
  'speaker',
  'controller',
  'lighting',
  'other',
]);
const VALID_DEVICE_SUPPORT_MODES = new Set([
  'capability-only',
  'standalone-driver',
  'full-driver',
]);
const SAFE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;

// Permanent WebHID input collection blacklist (standard system mouse & keyboard)
function isBlockedSystemCollection(filter) {
  if (!filter || typeof filter !== 'object') return false;
  return filter.usagePage === 0x0001 && (filter.usage === 0x0002 || filter.usage === 0x0006);
}

function getDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Restricted environment without localStorage
  }
  return null;
}

function readJsonStorage(storage, key, fallback) {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or serialization errors
  }
}

/**
 * Validate core SDK v1 manifest requirements.
 * @param {object} manifest
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['manifest must be a non-null object'] };
  }

  if (typeof manifest.id !== 'string' || !SAFE_ID_PATTERN.test(manifest.id.trim())) {
    errors.push('manifest.id must be a lowercase alphanumeric/hyphen string (2-64 chars)');
  }

  if (!VALID_EXTENSION_TYPES.has(manifest.type)) {
    errors.push('manifest.type must be "device" or "feature"');
  }

  if (typeof manifest.name !== 'string' || !manifest.name.trim()) {
    errors.push('manifest.name must be a non-empty string');
  }

  if (typeof manifest.version !== 'string' || !manifest.version.trim()) {
    errors.push('manifest.version must be a non-empty string');
  }

  if (manifest.sdkApiVersion !== 1) {
    errors.push(`manifest.sdkApiVersion must be 1 (received: ${String(manifest.sdkApiVersion)})`);
  }

  if (manifest.type === 'device') {
    if (typeof manifest.vendor !== 'string' || !manifest.vendor.trim()) {
      errors.push('device manifest.vendor must be a non-empty string');
    }
    if (!VALID_DEVICE_CATEGORIES.has(manifest.category)) {
      errors.push(
        'device manifest.category must be one of keyboard | mouse | pad | headset | speaker | controller | lighting | other'
      );
    }
    if (
      manifest.supportMode !== undefined &&
      !VALID_DEVICE_SUPPORT_MODES.has(manifest.supportMode)
    ) {
      errors.push(
        'device manifest.supportMode must be one of capability-only | standalone-driver | full-driver'
      );
    }
    if (manifest.hidFilters !== undefined && !Array.isArray(manifest.hidFilters)) {
      errors.push('device manifest.hidFilters must be an array');
    }
    if (manifest.companionFilters !== undefined && !Array.isArray(manifest.companionFilters)) {
      errors.push('device manifest.companionFilters must be an array');
    }
  }

  if (manifest.i18n !== undefined) {
    if (!manifest.i18n || typeof manifest.i18n !== 'object' || Array.isArray(manifest.i18n)) {
      errors.push('manifest.i18n must be an object when provided');
    } else if (
      manifest.i18n.locales !== undefined &&
      (!Array.isArray(manifest.i18n.locales) ||
        manifest.i18n.locales.some((loc) => typeof loc !== 'string' || !loc.trim()))
    ) {
      errors.push('manifest.i18n.locales must be an array of non-empty locale strings');
    }
  }

  if (manifest.type === 'feature') {
    if (manifest.requires !== undefined && !Array.isArray(manifest.requires)) {
      errors.push('feature manifest.requires must be an array');
    }
    if (
      manifest.targetExtensions !== undefined &&
      !Array.isArray(manifest.targetExtensions)
    ) {
      errors.push('feature manifest.targetExtensions must be an array');
    }
  }

  if (manifest.permissions !== undefined && !Array.isArray(manifest.permissions)) {
    errors.push('manifest.permissions must be an array');
  }

  return { valid: errors.length === 0, errors };
}

export class ModuleRegistry {
  constructor(options = {}) {
    this._storage = options.storage !== undefined ? options.storage : getDefaultStorage();
    /** @type {Map<string, object>} extensionId -> module object */
    this._modules = new Map();
    /** @type {Record<string, { installed: boolean, enabled: boolean, unsigned: boolean, source: string, updatedAt: number }>} */
    this._states = this._loadStates();
    /** @type {Array<{ id: string, url: string, name: string, unsigned: true, addedAt: number }>} */
    this._customSources = this._loadCustomSources();
    /** @type {Set<Function>} */
    this._listeners = new Set();
  }

  _loadStates() {
    const raw = readJsonStorage(this._storage, EXT_STATE_STORAGE_KEY, {});
    return raw && !Array.isArray(raw) ? { ...raw } : {};
  }

  _saveStates() {
    writeJsonStorage(this._storage, EXT_STATE_STORAGE_KEY, this._states);
  }

  _loadCustomSources() {
    const raw = readJsonStorage(this._storage, EXT_CUSTOM_SOURCES_STORAGE_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && typeof item.url === 'string' && item.url.trim())
      .map((item) => ({
        id: item.id || `src_${item.url.trim()}`,
        url: item.url.trim(),
        name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : item.url.trim(),
        enabled: item.enabled !== false,
        unsigned: true,
        addedAt: typeof item.addedAt === 'number' ? item.addedAt : Date.now(),
      }));
  }

  _saveCustomSources() {
    writeJsonStorage(this._storage, EXT_CUSTOM_SOURCES_STORAGE_KEY, this._customSources);
  }

  _emit(event) {
    for (const listener of [...this._listeners]) {
      try {
        listener(event);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  /**
   * Register a device or feature extension module.
   * Validates manifest fields and `sdkApiVersion === 1`.
   */
  register(moduleDef, options = {}) {
    if (!moduleDef || typeof moduleDef !== 'object') {
      throw new Error('ModuleRegistry.register requires a module definition object');
    }
    const { manifest } = moduleDef;
    const validation = validateManifest(manifest);
    if (!validation.valid) {
      throw new Error(
        `Invalid extension manifest (${manifest?.id || 'unknown'}): ${validation.errors.join('; ')}`
      );
    }

    const id = manifest.id;
    this._modules.set(id, moduleDef);

    const existingState = this._states[id];
    if (!existingState) {
      this._states[id] = {
        installed: options.installed !== undefined ? Boolean(options.installed) : true,
        enabled: options.enabled !== undefined ? Boolean(options.enabled) : true,
        unsigned: Boolean(options.unsigned ?? manifest.unsigned ?? false),
        source: options.source || 'official',
        updatedAt: Date.now(),
      };
      this._saveStates();
    } else if (options.overrideState) {
      this._states[id] = {
        ...existingState,
        installed:
          options.installed !== undefined ? Boolean(options.installed) : existingState.installed,
        enabled:
          options.enabled !== undefined ? Boolean(options.enabled) : existingState.enabled,
        unsigned:
          options.unsigned !== undefined ? Boolean(options.unsigned) : existingState.unsigned,
        source: options.source || existingState.source,
        updatedAt: Date.now(),
      };
      this._saveStates();
    }

    this._emit({ type: 'module-registered', extensionId: id, moduleType: manifest.type });
    return moduleDef;
  }

  unregister(extensionId) {
    if (!this._modules.has(extensionId)) return false;
    this._modules.delete(extensionId);
    this._emit({ type: 'module-unregistered', extensionId });
    return true;
  }

  get(extensionId) {
    return this._modules.get(extensionId) || null;
  }

  getAll() {
    return [...this._modules.values()];
  }

  getState(extensionId) {
    const state = this._states[extensionId];
    return state ? { ...state } : null;
  }

  getAllStates() {
    const copy = {};
    for (const [id, state] of Object.entries(this._states)) {
      copy[id] = { ...state };
    }
    return copy;
  }

  isInstalled(extensionId) {
    return Boolean(this._states[extensionId]?.installed);
  }

  isEnabled(extensionId) {
    const state = this._states[extensionId];
    return Boolean(state && state.installed && state.enabled);
  }

  install(extensionId, options = {}) {
    if (!extensionId || typeof extensionId !== 'string') {
      throw new Error('ModuleRegistry.install requires an extensionId');
    }
    const prev = this._states[extensionId] || {};
    this._states[extensionId] = {
      installed: true,
      enabled: options.enabled !== undefined ? Boolean(options.enabled) : true,
      unsigned: Boolean(options.unsigned ?? prev.unsigned ?? false),
      source: options.source || prev.source || 'official',
      updatedAt: Date.now(),
    };
    this._saveStates();
    this._emit({ type: 'module-installed', extensionId });
    return { ...this._states[extensionId] };
  }

  uninstall(extensionId) {
    const prev = this._states[extensionId];
    if (!prev) return false;
    this._states[extensionId] = {
      ...prev,
      installed: false,
      enabled: false,
      updatedAt: Date.now(),
    };
    this._saveStates();
    this._emit({ type: 'module-uninstalled', extensionId });
    return true;
  }

  setEnabled(extensionId, enabled) {
    const prev = this._states[extensionId];
    if (!prev) {
      this._states[extensionId] = {
        installed: true,
        enabled: Boolean(enabled),
        unsigned: false,
        source: 'official',
        updatedAt: Date.now(),
      };
    } else {
      this._states[extensionId] = {
        ...prev,
        enabled: Boolean(enabled),
        updatedAt: Date.now(),
      };
    }
    this._saveStates();
    this._emit({
      type: enabled ? 'module-enabled' : 'module-disabled',
      extensionId,
      enabled: Boolean(enabled),
    });
    return { ...this._states[extensionId] };
  }

  enable(extensionId) {
    return this.setEnabled(extensionId, true);
  }

  disable(extensionId) {
    return this.setEnabled(extensionId, false);
  }

  /**
   * Return all installed & enabled device extension modules.
   */
  getEnabledDeviceModules() {
    const result = [];
    for (const mod of this._modules.values()) {
      if (mod.manifest.type === 'device' && this.isEnabled(mod.manifest.id)) {
        result.push(mod);
      }
    }
    return result;
  }

  /**
   * Return all installed & enabled feature extension modules.
   */
  getEnabledFeatureModules() {
    const result = [];
    for (const mod of this._modules.values()) {
      if (mod.manifest.type === 'feature' && this.isEnabled(mod.manifest.id)) {
        result.push(mod);
      }
    }
    return result;
  }

  /**
   * Aggregate WebHID filters (`hidFilters` + `companionFilters`) across all enabled
   * device extensions, deduplicated and stripped of permanent system input collections.
   */
  getAggregatedHidFilters() {
    const seen = new Set();
    const filters = [];

    const appendFilter = (raw, extensionId, isCompanion) => {
      if (!raw || typeof raw !== 'object') return;
      if (isBlockedSystemCollection(raw)) return;

      const normalized = {};
      if (typeof raw.vendorId === 'number') normalized.vendorId = raw.vendorId;
      if (typeof raw.productId === 'number') normalized.productId = raw.productId;
      if (typeof raw.usagePage === 'number') normalized.usagePage = raw.usagePage;
      if (typeof raw.usage === 'number') normalized.usage = raw.usage;
      if (raw.role) normalized.role = raw.role;
      else if (isCompanion) normalized.role = 'companion';

      // Reject completely empty wildcard filters
      if (
        normalized.vendorId === undefined &&
        normalized.productId === undefined &&
        normalized.usagePage === undefined &&
        normalized.usage === undefined
      ) {
        return;
      }

      const dedupeKey = [
        normalized.vendorId ?? '*',
        normalized.productId ?? '*',
        normalized.usagePage ?? '*',
        normalized.usage ?? '*',
        normalized.role ?? 'primary',
      ].join(':');

      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      filters.push({ ...normalized, extensionId });
    };

    for (const mod of this.getEnabledDeviceModules()) {
      const extId = mod.manifest.id;
      const hidFilters = Array.isArray(mod.manifest.hidFilters) ? mod.manifest.hidFilters : [];
      const companionFilters = Array.isArray(mod.manifest.companionFilters)
        ? mod.manifest.companionFilters
        : [];
      for (const f of hidFilters) appendFilter(f, extId, false);
      for (const f of companionFilters) appendFilter(f, extId, true);
    }

    return filters;
  }

  /**
   * Aggregate exact native HID policies (`nativeHidFilters`) across enabled modules
   * that explicitly declare `"nativeHid"` in `manifest.permissions`.
   * Both `vendorId` and `productId` must be exact non-zero integers.
   */
  getAggregatedNativeHidPolicies() {
    const policies = [];
    for (const mod of this.getEnabledDeviceModules()) {
      const extId = mod.manifest?.id;
      const perms = Array.isArray(mod.manifest?.permissions) ? mod.manifest.permissions : [];
      if (!extId || !perms.includes('nativeHid')) continue;
      const rawList = Array.isArray(mod.manifest?.nativeHidFilters)
        ? mod.manifest.nativeHidFilters
        : [];
      const cleanFilters = [];
      const seen = new Set();
      for (const raw of rawList) {
        if (!raw || typeof raw !== 'object') continue;
        const vid = raw.vendorId;
        const pid = raw.productId;
        if (!Number.isInteger(vid) || vid <= 0 || vid > 0xffff) continue;
        if (!Number.isInteger(pid) || pid <= 0 || pid > 0xffff) continue;
        const clean = { vendorId: vid, productId: pid };
        if (raw.usagePage !== undefined) {
          if (!Number.isInteger(raw.usagePage) || raw.usagePage < 0 || raw.usagePage > 0xffff) continue;
          clean.usagePage = raw.usagePage;
        }
        if (raw.usage !== undefined) {
          if (!Number.isInteger(raw.usage) || raw.usage < 0 || raw.usage > 0xffff) continue;
          clean.usage = raw.usage;
        }
        if (raw.interfaceNumber !== undefined) {
          if (!Number.isInteger(raw.interfaceNumber) || raw.interfaceNumber < 0 || raw.interfaceNumber > 255) continue;
          clean.interfaceNumber = raw.interfaceNumber;
        }
        const key = `${clean.vendorId}:${clean.productId}:${clean.usagePage ?? '*'}:${clean.usage ?? '*'}:${clean.interfaceNumber ?? '*'}`;
        if (seen.has(key)) continue;
        seen.add(key);
        cleanFilters.push(clean);
      }
      if (cleanFilters.length > 0) {
        policies.push({ extensionId: extId, nativeHidFilters: cleanFilters });
      }
    }
    return policies;
  }

  /**
   * Resolve enabled feature plugin UI slot contributions matching the target slotName
   * and current device capabilities/extensionId, sorted ascending by `order`.
   *
   * @param {string} slotName
   * @param {object | null} deviceSummary
   * @param {object | null} capBus
   * @returns {Array<{ extensionId: string, slotId: string, slot: string, label: string, icon: string | null, order: number, Component: any }>}
   */
  getContributedSlots(slotName, deviceSummary = null, capBus = null) {
    if (!slotName || typeof slotName !== 'string') return [];

    const deviceKey = deviceSummary?.deviceKey || null;
    const deviceExtId = deviceSummary?.extensionId || null;
    const summaryCaps = new Set(
      Array.isArray(deviceSummary?.capabilities) ? deviceSummary.capabilities : []
    );

    const busHasDevice =
      Boolean(capBus && deviceKey && typeof capBus.getCapabilities === 'function') &&
      capBus.getCapabilities(deviceKey).length > 0;

    const deviceHasCap = (capId) => {
      if (capBus && deviceKey && typeof capBus.has === 'function') {
        if (capBus.has(deviceKey, capId)) return true;
        if (busHasDevice) return false;
      }
      return summaryCaps.has(capId);
    };

    const capClient = {
      deviceKey,
      has: deviceHasCap,
      getProvider: (capId) =>
        capBus && deviceKey && typeof capBus.getProvider === 'function'
          ? capBus.getProvider(deviceKey, capId)
          : null,
      listDevicesWithCapability: (capId) =>
        capBus && typeof capBus.listDevicesWithCapability === 'function'
          ? capBus.listDevicesWithCapability(capId)
          : [],
    };

    const items = [];

    for (const mod of this.getEnabledFeatureModules()) {
      const { manifest } = mod;
      const contributedSlots = manifest.contributes?.slots;
      if (!Array.isArray(contributedSlots) || contributedSlots.length === 0) continue;

      const matchingSlots = contributedSlots.filter((s) => s && s.slot === slotName);
      if (matchingSlots.length === 0) continue;

      const requires = Array.isArray(manifest.requires) ? manifest.requires : [];
      const targetExtensions = Array.isArray(manifest.targetExtensions)
        ? manifest.targetExtensions
        : [];
      const matchMode = manifest.matchMode === 'any' ? 'any' : 'all';

      if (slotName !== 'global.tool') {
        const hasRequires = requires.length > 0;
        const hasTargets = targetExtensions.length > 0;

        if (hasTargets) {
          if (!deviceExtId || !targetExtensions.includes(deviceExtId)) {
            continue;
          }
        }

        if (hasRequires) {
          if (!deviceSummary) continue;
          const satisfied =
            matchMode === 'any'
              ? requires.some((capId) => deviceHasCap(capId))
              : requires.every((capId) => deviceHasCap(capId));
          if (!satisfied) continue;
        }
      }

      if (typeof mod.isCompatibleWith === 'function' && deviceSummary) {
        let compatible = false;
        try {
          compatible = Boolean(mod.isCompatibleWith(deviceSummary, capClient));
        } catch {
          compatible = false;
        }
        if (!compatible) continue;
      }

      for (const slotEntry of matchingSlots) {
        const slotId = slotEntry.id || `${manifest.id}:${slotName}`;
        const Component =
          (mod.slotComponents && mod.slotComponents[slotEntry.id]) || null;
        items.push({
          extensionId: manifest.id,
          slotId,
          slot: slotEntry.slot,
          label: slotEntry.label || manifest.name,
          icon: slotEntry.icon || null,
          order: typeof slotEntry.order === 'number' ? slotEntry.order : 100,
          Component,
        });
      }
    }

    items.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      const extCmp = a.extensionId.localeCompare(b.extensionId);
      if (extCmp !== 0) return extCmp;
      return a.slotId.localeCompare(b.slotId);
    });

    return items;
  }

  // --- Custom Repository Sources (explicitly marked `unsigned: true`) ---

  getCustomSources() {
    return this._customSources.map((src) => ({
      ...src,
      enabled: src.enabled !== false,
      unsigned: true,
    }));
  }

  addCustomSource(sourceInput) {
    const url =
      typeof sourceInput === 'string'
        ? sourceInput.trim()
        : typeof sourceInput?.url === 'string'
        ? sourceInput.url.trim()
        : '';

    if (!url || !/^https?:\/\/.+/i.test(url)) {
      throw new Error('Custom repository source URL must start with http:// or https://');
    }

    const name =
      typeof sourceInput === 'object' &&
      typeof sourceInput?.name === 'string' &&
      sourceInput.name.trim()
        ? sourceInput.name.trim()
        : url;

    const enabled =
      typeof sourceInput === 'object' && typeof sourceInput?.enabled === 'boolean'
        ? sourceInput.enabled
        : true;

    const existing = this._customSources.find((s) => s.url === url);
    if (existing) {
      existing.name = name;
      existing.enabled = enabled;
      existing.unsigned = true;
      this._saveCustomSources();
      this._emit({ type: 'custom-sources-changed', sources: this.getCustomSources() });
      return { ...existing };
    }

    const entry = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      url,
      name,
      enabled,
      unsigned: true,
      addedAt: Date.now(),
    };
    this._customSources.push(entry);
    this._saveCustomSources();
    this._emit({ type: 'custom-sources-changed', sources: this.getCustomSources() });
    return { ...entry };
  }

  updateCustomSource(idOrUrl, patch = {}) {
    const target = this._customSources.find((s) => s.id === idOrUrl || s.url === idOrUrl);
    if (!target || !patch || typeof patch !== 'object') return null;
    if (typeof patch.name === 'string' && patch.name.trim()) {
      target.name = patch.name.trim();
    }
    if (typeof patch.enabled === 'boolean') {
      target.enabled = patch.enabled;
    }
    target.unsigned = true;
    this._saveCustomSources();
    this._emit({ type: 'custom-sources-changed', sources: this.getCustomSources() });
    return { ...target };
  }

  removeCustomSource(idOrUrl) {
    const before = this._customSources.length;
    this._customSources = this._customSources.filter(
      (s) => s.id !== idOrUrl && s.url !== idOrUrl
    );
    if (this._customSources.length === before) return false;
    this._saveCustomSources();
    this._emit({ type: 'custom-sources-changed', sources: this.getCustomSources() });
    return true;
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  clear() {
    this._modules.clear();
    this._states = {};
    this._customSources = [];
    this._saveStates();
    this._saveCustomSources();
    this._emit({ type: 'registry-cleared' });
  }
}

export const moduleRegistry = new ModuleRegistry();
export default moduleRegistry;
