/**
 * AstraFlux-HUB Empty Shell Mode State & Registry Transition Utilities
 *
 * Pure ESM helpers (zero DOM/Electron runtime dependency) for toggling between
 * the transitional built-in driver set and the pure 0-driver empty shell hub.
 */

export const EMPTY_SHELL_STORAGE_KEY = 'astraflux_empty_shell_mode_v1';

const DEFAULT_TRANSITIONAL_IDS = Object.freeze([
  'sparklink-keyboard',
  'mchose-keyboard',
  'mchose-mouse',
  'feat-auto-switch',
]);

const EXTERNAL_PACKAGE_SOURCES = new Set([
  'local-dev',
  'unsigned-archive',
  'custom',
  'afext',
  'external',
  'remote',
  'remote-official',
  'archive',
]);

function parseBooleanFlag(raw) {
  if (raw === true) return true;
  if (raw === false) return false;
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === '1' || normalized === 'true') return true;
  if (normalized === '0' || normalized === 'false') return false;
  return null;
}

function parseSearchParams(search) {
  if (typeof search !== 'string' || !search.trim()) {
    return new URLSearchParams('');
  }
  const trimmed = search.trim();
  const qIndex = trimmed.indexOf('?');
  const queryPart = qIndex >= 0 ? trimmed.slice(qIndex + 1) : trimmed;
  try {
    return new URLSearchParams(queryPart);
  } catch {
    return new URLSearchParams('');
  }
}

/**
 * Resolve whether the renderer booted in Safe Mode (`?safe_mode=1` / `?safe_mode=true`).
 * Safe Mode always forces 0-driver pure empty shell mode without overwriting storage.
 */
export function resolveInitialSafeMode({ search = '' } = {}) {
  const params = parseSearchParams(search);
  return parseBooleanFlag(params.get('safe_mode')) === true;
}

/**
 * Resolve initial 0-driver empty shell mode.
 * Priority:
 *   1. Safe Mode URL flag (`?safe_mode=1`) -> always `true`
 *   2. URL query parameter `?empty_shell=1` / `?empty_shell=0`
 *   3. Persistent storage (`astraflux_empty_shell_mode_v1`)
 *   4. Default `false` (lossless transition for existing users)
 *
 * @param {{ search?: string, storage?: { getItem?: (k: string) => string | null } | null }} [options]
 * @returns {boolean}
 */
export function resolveInitialEmptyShellMode({ search = '', storage = null } = {}) {
  if (resolveInitialSafeMode({ search })) {
    return true;
  }

  const params = parseSearchParams(search);
  const queryFlag = parseBooleanFlag(params.get('empty_shell'));
  if (queryFlag !== null) {
    return queryFlag;
  }

  if (storage && typeof storage.getItem === 'function') {
    try {
      const storedFlag = parseBooleanFlag(storage.getItem(EMPTY_SHELL_STORAGE_KEY));
      if (storedFlag !== null) {
        return storedFlag;
      }
    } catch {
      // Ignore storage access errors in restricted sandboxes
    }
  }

  return false;
}

/**
 * Persist empty shell mode flag safely to storage.
 */
export function persistEmptyShellMode(enabled, storage = null) {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(EMPTY_SHELL_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore quota or privacy mode errors
  }
}

/**
 * Return a clean 0-driver installed state map for pure empty shell mode.
 * @returns {Record<string, object>}
 */
export function createEmptyShellInstalledMap() {
  return {};
}

function toIdSet(input) {
  const set = new Set();
  if (!input) return set;
  if (input instanceof Set) {
    for (const id of input) {
      if (typeof id === 'string' && id.trim()) set.add(id.trim());
    }
    return set;
  }
  if (Array.isArray(input)) {
    for (const id of input) {
      if (typeof id === 'string' && id.trim()) set.add(id.trim());
    }
    return set;
  }
  return set;
}

function isExternalInstalledPackage(id, state, mod, transitionalIds, externalIdSet, currentEntry) {
  if (externalIdSet.has(id)) return true;
  if (currentEntry && currentEntry.installed && currentEntry.external === true) return true;
  if (
    currentEntry &&
    currentEntry.installed &&
    typeof currentEntry.source === 'string' &&
    EXTERNAL_PACKAGE_SOURCES.has(currentEntry.source)
  ) {
    return true;
  }
  if (
    mod &&
    (mod.isExternal === true ||
      mod.external === true ||
      mod.manifest?.external === true ||
      (typeof mod.entryUrl === 'string' && mod.entryUrl.toLowerCase().startsWith('af-ext://')))
  ) {
    return true;
  }
  if (state && state.installed) {
    if (typeof state.source === 'string' && EXTERNAL_PACKAGE_SOURCES.has(state.source)) {
      return true;
    }
    if (state.unsigned === true) {
      return true;
    }
    if (!transitionalIds.has(id)) {
      return true;
    }
  }
  return false;
}

function buildInstalledMapEntry(id, state, mod, fallbackEntry = null) {
  const version =
    fallbackEntry?.version ||
    mod?.manifest?.version ||
    '1.0.0';
  const source = state?.source || fallbackEntry?.source || 'official';
  const unsigned = Boolean(
    state?.unsigned ?? fallbackEntry?.unsigned ?? (source !== 'official')
  );
  const verified =
    typeof fallbackEntry?.verified === 'boolean'
      ? fallbackEntry.verified && !unsigned
      : !unsigned;

  return {
    ...(fallbackEntry || {}),
    installed: true,
    enabled: state ? state.enabled !== false : fallbackEntry?.enabled !== false,
    version,
    source,
    verified,
    unsigned,
    ...(fallbackEntry?.external || EXTERNAL_PACKAGE_SOURCES.has(source) ? { external: true } : {}),
  };
}

/**
 * Apply empty shell mode to a ModuleRegistry instance and compute the synchronized installed map.
 *
 * - When `emptyShellEnabled === true`:
 *     Uninstalls in-repo transitional modules that were NOT installed from external `.afext`
 *     packages (`installed: false, enabled: false`) and returns a clean installed map containing
 *     only user-installed external `.afext` packages (or `{}` when none exist).
 * - When `emptyShellEnabled === false`:
 *     Smoothly restores `defaultInstalledMap` transitional modules without overwriting or removing
 *     any user-installed external `.afext` packages.
 *
 * @param {object} registry - ModuleRegistry instance
 * @param {boolean} emptyShellEnabled
 * @param {Record<string, object>} [defaultInstalledMap]
 * @param {{ externalIds?: Set<string> | string[], currentInstalledMap?: Record<string, object> }} [options]
 * @returns {Record<string, object>}
 */
export function applyEmptyShellModeToRegistry(
  registry,
  emptyShellEnabled,
  defaultInstalledMap = {},
  options = {}
) {
  const safeDefaults =
    defaultInstalledMap && typeof defaultInstalledMap === 'object' ? defaultInstalledMap : {};
  const currentMap =
    options?.currentInstalledMap && typeof options.currentInstalledMap === 'object'
      ? options.currentInstalledMap
      : {};
  const externalIdSet = toIdSet(options?.externalIds);

  const transitionalIds = new Set([
    ...DEFAULT_TRANSITIONAL_IDS,
    ...Object.keys(safeDefaults),
  ]);

  const allStates =
    registry && typeof registry.getAllStates === 'function' ? registry.getAllStates() : {};
  const getMod = (id) => (registry && typeof registry.get === 'function' ? registry.get(id) : null);

  // Identify user-installed external .afext packages before mutating transitional modules
  const preservedExternalIds = new Set();
  const candidateIds = new Set([
    ...Object.keys(allStates),
    ...Object.keys(currentMap),
    ...externalIdSet,
  ]);

  for (const id of candidateIds) {
    const state = allStates[id] || null;
    const mod = getMod(id);
    const currentEntry = currentMap[id] || null;
    const isInstalled = Boolean(state?.installed || currentEntry?.installed);
    if (!isInstalled) continue;
    if (isExternalInstalledPackage(id, state, mod, transitionalIds, externalIdSet, currentEntry)) {
      preservedExternalIds.add(id);
    }
  }

  if (emptyShellEnabled) {
    const nextInstalledMap = createEmptyShellInstalledMap();

    for (const id of transitionalIds) {
      if (preservedExternalIds.has(id)) continue;
      if (registry && typeof registry.uninstall === 'function') {
        const hadState = Boolean(registry.getState?.(id));
        if (hadState) {
          registry.uninstall(id);
        } else if (getMod(id) && typeof registry.setEnabled === 'function') {
          registry.setEnabled(id, false);
          registry.uninstall(id);
        }
      }
    }

    for (const extId of preservedExternalIds) {
      const state = registry?.getState?.(extId) || allStates[extId] || null;
      const mod = getMod(extId);
      nextInstalledMap[extId] = buildInstalledMapEntry(extId, state, mod, currentMap[extId]);
    }

    return nextInstalledMap;
  }

  // Closing empty shell mode: smoothly restore default transitional modules while keeping external .afext intact
  const nextInstalledMap = {};

  for (const [id, defaultEntry] of Object.entries(safeDefaults)) {
    if (!defaultEntry || defaultEntry.installed === false) continue;

    if (preservedExternalIds.has(id)) {
      const state = registry?.getState?.(id) || allStates[id] || null;
      const mod = getMod(id);
      nextInstalledMap[id] = buildInstalledMapEntry(id, state, mod, currentMap[id] || defaultEntry);
      continue;
    }

    if (registry && typeof registry.install === 'function') {
      registry.install(id, {
        enabled: defaultEntry.enabled !== false,
        unsigned: Boolean(defaultEntry.unsigned),
        source: defaultEntry.source || 'official',
      });
    }

    nextInstalledMap[id] = {
      ...defaultEntry,
      installed: true,
      enabled: defaultEntry.enabled !== false,
    };
  }

  for (const extId of preservedExternalIds) {
    if (nextInstalledMap[extId]) continue;
    const state = registry?.getState?.(extId) || allStates[extId] || null;
    const mod = getMod(extId);
    nextInstalledMap[extId] = buildInstalledMapEntry(extId, state, mod, currentMap[extId]);
  }

  return nextInstalledMap;
}

export default {
  EMPTY_SHELL_STORAGE_KEY,
  resolveInitialSafeMode,
  resolveInitialEmptyShellMode,
  persistEmptyShellMode,
  createEmptyShellInstalledMap,
  applyEmptyShellModeToRegistry,
};
