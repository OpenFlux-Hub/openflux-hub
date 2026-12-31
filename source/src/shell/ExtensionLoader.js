/**
 * AstraFlux-HUB External `.afext` Extension Loader & Plug-and-Play Recommender (SDK v1)
 *
 * Responsibilities:
 *   1. Expose the single shared host runtime (`React`, `@astraflux/ui-kit`, `lucide-react`) on
 *      `globalThis.__ASTRAFLUX_HOST_SHARED__` so external `.afext` bundles never duplicate React.
 *   2. Dynamically import installed external extensions via `af-ext://<id>/<entry>` with strict
 *      per-extension error isolation and `sdkApiVersion === 1` enforcement.
 *   3. Pure read-only matching of scanned HID devices against `registryExtensions[*].vidPidHints`
 *      to suggest uninstalled device extension packages without ever issuing HID writes.
 */

export const HOST_SHARED_RUNTIME_KEY = '__ASTRAFLUX_HOST_SHARED__';

const SAFE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;

/**
 * Mount the unique host shared runtime object on `globalThis.__ASTRAFLUX_HOST_SHARED__`.
 * Prevents external `.afext` packages from bundling duplicate React instances and breaking Hooks.
 *
 * @param {{ React?: object, uiKit?: object, lucideReact?: object }} sharedDeps
 * @returns {Readonly<{ sdkApiVersion: 1, React: object|null, uiKit: object|null, lucideReact: object|null, exposedAt: number }>}
 */
export function exposeHostSharedRuntime({ React = null, uiKit = null, lucideReact = null } = {}) {
  const sharedRuntime = Object.freeze({
    sdkApiVersion: 1,
    React,
    uiKit,
    lucideReact,
    exposedAt: Date.now(),
  });
  globalThis[HOST_SHARED_RUNTIME_KEY] = sharedRuntime;
  return sharedRuntime;
}

/**
 * Read the mounted host shared runtime object if present.
 */
export function getHostSharedRuntime() {
  return globalThis[HOST_SHARED_RUNTIME_KEY] || null;
}

function normalizeEntryUrl(extId, rawEntry, explicitEntryUrl) {
  let candidateRel = '';
  if (typeof explicitEntryUrl === 'string' && explicitEntryUrl.trim()) {
    const trimmed = explicitEntryUrl.trim();
    const expectedPrefix = `af-ext://${extId}/`;
    if (!trimmed.toLowerCase().startsWith(expectedPrefix.toLowerCase())) {
      throw new Error(
        `Unsafe extension entryUrl "${trimmed}": must start with "${expectedPrefix}"`
      );
    }
    candidateRel = trimmed.slice(expectedPrefix.length);
  } else {
    const entryStr =
      typeof rawEntry === 'string' && rawEntry.trim() ? rawEntry.trim() : './entry.mjs';
    candidateRel = entryStr.replace(/^\.\//, '').replace(/^\/+/, '');
  }

  let decodedRel;
  try {
    decodedRel = decodeURIComponent(candidateRel);
  } catch {
    throw new Error(`Malformed extension entry path for "${extId}"`);
  }

  if (
    !decodedRel ||
    decodedRel.includes('\0') ||
    decodedRel.includes('\\') ||
    decodedRel.includes(':') ||
    decodedRel.split('/').some((seg) => !seg || seg === '.' || seg === '..')
  ) {
    throw new Error(`Invalid extension entry path "${candidateRel}" for "${extId}"`);
  }

  return `af-ext://${extId}/${decodedRel}`;
}

async function resolveInstalledList(listInstalled) {
  if (typeof listInstalled === 'function') {
    const res = await listInstalled();
    return Array.isArray(res) ? res : [];
  }
  const electronApi = globalThis?.window?.electronAPI || globalThis?.electronAPI;
  if (electronApi && typeof electronApi.listInstalledExtensions === 'function') {
    const res = await electronApi.listInstalledExtensions();
    return Array.isArray(res) ? res : [];
  }
  return [];
}

/**
 * Dynamically load all installed external `.afext` extensions and register them into `registry`.
 * Every extension is strictly isolated: one broken or incompatible package never blocks others.
 *
 * @param {import('./ModuleRegistry.js').ModuleRegistry} registry
 * @param {{
 *   listInstalled?: () => Promise<Array<object>> | Array<object>,
 *   importer?: (entryUrl: string, item: object) => Promise<object>
 * }} [options]
 * @returns {Promise<{ loaded: Array<object>, failed: Array<object> }>}
 */
export async function loadInstalledExternalExtensions(registry, options = {}) {
  if (!registry || typeof registry.register !== 'function') {
    throw new Error('loadInstalledExternalExtensions requires a valid ModuleRegistry instance');
  }

  const { listInstalled, importer } = options;
  const loaded = [];
  const failed = [];

  let installedItems = [];
  try {
    installedItems = await resolveInstalledList(listInstalled);
  } catch (err) {
    failed.push({
      id: '__loader__',
      entryUrl: null,
      error: err instanceof Error ? err.message : String(err),
    });
    return { loaded, failed };
  }

  const loadModule =
    typeof importer === 'function'
      ? importer
      : (url) => import(/* @vite-ignore */ url);

  for (const item of installedItems) {
    const itemManifest = item && typeof item.manifest === 'object' ? item.manifest : item;
    const itemMeta = item && typeof item.meta === 'object' ? item.meta : {};
    const declaredId =
      (itemManifest && typeof itemManifest.id === 'string' && itemManifest.id.trim()) ||
      (item && typeof item.id === 'string' && item.id.trim()) ||
      'unknown';

    let entryUrl = null;

    try {
      if (!SAFE_ID_PATTERN.test(declaredId)) {
        throw new Error(`Invalid extension ID: ${declaredId}`);
      }

      if (itemManifest && itemManifest.sdkApiVersion !== undefined && itemManifest.sdkApiVersion !== 1) {
        throw new Error(
          `Incompatible sdkApiVersion (${String(itemManifest.sdkApiVersion)}), expected 1`
        );
      }

      entryUrl = normalizeEntryUrl(declaredId, itemManifest?.entry || item?.entry, item?.entryUrl);

      const importedNs = await loadModule(entryUrl, item);
      const rawModule =
        importedNs && typeof importedNs.default === 'object' && importedNs.default !== null
          ? importedNs.default
          : importedNs;

      if (!rawModule || typeof rawModule !== 'object') {
        throw new Error('Extension entry did not export a valid module definition object');
      }

      const effectiveManifest = rawModule.manifest || itemManifest;
      if (!effectiveManifest || typeof effectiveManifest !== 'object') {
        throw new Error('Extension module is missing manifest metadata');
      }
      if (effectiveManifest.sdkApiVersion !== 1) {
        throw new Error(
          `Extension module sdkApiVersion must be 1 (received: ${String(effectiveManifest.sdkApiVersion)})`
        );
      }
      if (effectiveManifest.id !== declaredId) {
        throw new Error(
          `Extension manifest ID mismatch: expected "${declaredId}", received "${String(effectiveManifest.id)}"`
        );
      }

      const moduleDef = rawModule.manifest
        ? rawModule
        : { ...rawModule, manifest: effectiveManifest };

      const verified = Boolean(itemMeta.verified);
      const unsigned = itemMeta.unsigned !== undefined ? Boolean(itemMeta.unsigned) : !verified;

      registry.register(moduleDef, {
        installed: true,
        enabled: itemMeta.enabled !== undefined ? Boolean(itemMeta.enabled) : true,
        unsigned,
        source: itemMeta.source || (verified ? 'official' : 'local-dev'),
        overrideState: false,
      });

      loaded.push({
        id: effectiveManifest.id,
        version: effectiveManifest.version,
        type: effectiveManifest.type,
        entryUrl,
        verified,
        unsigned,
      });
    } catch (err) {
      failed.push({
        id: declaredId,
        entryUrl,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { loaded, failed };
}

function parseUsbId(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffff) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = /^0x/i.test(trimmed) ? Number.parseInt(trimmed, 16) : Number.parseInt(trimmed, 10);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 0xffff) {
      return parsed;
    }
  }
  return null;
}

function isExtensionInstalled(extId, installedMap) {
  if (!installedMap || !extId) return false;
  if (installedMap instanceof Set) {
    return installedMap.has(extId);
  }
  if (installedMap instanceof Map) {
    const entry = installedMap.get(extId);
    if (typeof entry === 'boolean') return entry;
    if (entry && typeof entry === 'object') {
      return entry.installed !== undefined ? Boolean(entry.installed) : true;
    }
    return false;
  }
  if (Array.isArray(installedMap)) {
    return installedMap.some((item) => {
      if (typeof item === 'string') return item === extId;
      if (item && typeof item === 'object') {
        const id = item.id || item.manifest?.id;
        return id === extId && (item.installed !== undefined ? Boolean(item.installed) : true);
      }
      return false;
    });
  }
  if (typeof installedMap === 'object') {
    if (!Object.prototype.hasOwnProperty.call(installedMap, extId)) return false;
    const entry = installedMap[extId];
    if (typeof entry === 'boolean') return entry;
    if (entry && typeof entry === 'object') {
      return entry.installed !== undefined ? Boolean(entry.installed) : true;
    }
    return Boolean(entry);
  }
  return false;
}

/**
 * Pure read-only matcher comparing scanned HID devices against `registryExtensions[*].vidPidHints`.
 * Returns deduplicated recommendations for plugged-in devices whose extension is not yet installed.
 * Strictly read-only: never invokes HID `open()`, `sendReport()`, or `sendFeatureReport()`.
 *
 * @param {Array<{ vendorId: number|string, productId: number|string, productName?: string }>} scannedHidDevices
 * @param {Array<object> | { extensions: Array<object> }} registryExtensions
 * @param {Map<string, any> | Set<string> | Record<string, any> | Array<any>} [installedMap]
 * @returns {Array<{
 *   extensionId: string,
 *   name: string,
 *   vendor: string,
 *   category: string,
 *   version: string,
 *   sizeBytes: number | null,
 *   matchedLabel: string,
 *   matchedHints: Array<{ vendorId: number, productId: number, label: string }>,
 *   matchedDevices: Array<{ vendorId: number, productId: number, productName: string }>,
 *   extension: object
 * }>}
 */
export function detectRecommendedExtensions(
  scannedHidDevices = [],
  registryExtensions = [],
  installedMap = null
) {
  if (!Array.isArray(scannedHidDevices) || scannedHidDevices.length === 0) {
    return [];
  }

  const extList = Array.isArray(registryExtensions)
    ? registryExtensions
    : Array.isArray(registryExtensions?.extensions)
      ? registryExtensions.extensions
      : [];

  if (extList.length === 0) {
    return [];
  }

  // Normalize scanned HID devices once into pure immutable VID:PID records (read-only property reads)
  const scannedByPair = new Map();
  for (const rawDev of scannedHidDevices) {
    if (!rawDev || typeof rawDev !== 'object') continue;
    const vendorId = parseUsbId(rawDev.vendorId);
    const productId = parseUsbId(rawDev.productId);
    if (vendorId === null || productId === null) continue;

    const pairKey = `${vendorId}:${productId}`;
    const productName =
      typeof rawDev.productName === 'string' && rawDev.productName.trim()
        ? rawDev.productName.trim()
        : '';

    if (!scannedByPair.has(pairKey)) {
      scannedByPair.set(pairKey, { vendorId, productId, productName });
    } else if (productName && !scannedByPair.get(pairKey).productName) {
      scannedByPair.set(pairKey, { vendorId, productId, productName });
    }
  }

  if (scannedByPair.size === 0) {
    return [];
  }

  const recommendations = [];
  const seenExtIds = new Set();

  for (const ext of extList) {
    if (!ext || typeof ext !== 'object' || typeof ext.id !== 'string' || !ext.id.trim()) {
      continue;
    }
    const extId = ext.id.trim();
    if (seenExtIds.has(extId)) continue;
    if (isExtensionInstalled(extId, installedMap)) continue;

    const hints = Array.isArray(ext.vidPidHints) ? ext.vidPidHints : [];
    if (hints.length === 0) continue;

    const matchedHints = [];
    const matchedDevices = [];
    const seenPairsForExt = new Set();

    for (const hint of hints) {
      if (!hint || typeof hint !== 'object') continue;
      const hintVid = parseUsbId(hint.vendorId);
      const hintPid = parseUsbId(hint.productId);
      if (hintVid === null || hintPid === null) continue;

      const pairKey = `${hintVid}:${hintPid}`;
      if (seenPairsForExt.has(pairKey)) continue;

      const matchedDev = scannedByPair.get(pairKey);
      if (!matchedDev) continue;

      seenPairsForExt.add(pairKey);
      const label =
        typeof hint.label === 'string' && hint.label.trim()
          ? hint.label.trim()
          : matchedDev.productName || ext.name || extId;

      matchedHints.push({
        vendorId: hintVid,
        productId: hintPid,
        label,
      });
      matchedDevices.push({ ...matchedDev });
    }

    if (matchedHints.length === 0) continue;

    seenExtIds.add(extId);
    recommendations.push({
      extensionId: extId,
      name: typeof ext.name === 'string' ? ext.name : extId,
      vendor: typeof ext.vendor === 'string' ? ext.vendor : '',
      category: typeof ext.category === 'string' ? ext.category : 'other',
      version: typeof ext.version === 'string' ? ext.version : '',
      sizeBytes: typeof ext.sizeBytes === 'number' ? ext.sizeBytes : null,
      vendorId: matchedHints[0].vendorId,
      productId: matchedHints[0].productId,
      matchedLabel: matchedHints[0].label,
      matchedHint: matchedHints[0],
      matchedHints,
      matchedDevices,
      extension: ext,
    });
  }

  return recommendations;
}
