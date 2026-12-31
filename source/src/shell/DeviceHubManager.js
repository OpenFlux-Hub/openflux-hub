/**
 * AstraFlux-HUB Device Discovery, Static Classification & Companion Binding (SDK v1)
 *
 * Guarantees:
 * - Zero cross-device probe packet leaks (`classifyDevice` is strictly synchronous/read-only)
 * - Placeholder USB SerialNumber rejection (prevents `"0123456789"` collisions)
 * - Deterministic 1200ms timeout fuse on `module.probe(rawDev, host)`
 * - Companion accessories (`role === 'companion'`, e.g., MagDock) attach to their
 *   parent primary device's `companions` list instead of spawning standalone cards
 */

export const DEFAULT_PROBE_TIMEOUT_MS = 1200;

export const PLACEHOLDER_SN_SET = new Set([
  '',
  '0123456789',
  '00000000',
  '12345678',
  '123123123',
  '9999',
  'unknown',
]);

/**
 * Determine whether a USB SerialNumber string is a known placeholder / invalid value.
 * @param {string | number | null | undefined} sn
 * @returns {boolean}
 */
export function isPlaceholderSerialNumber(sn) {
  if (sn === null || sn === undefined) return true;
  const normalized = String(sn).trim().toLowerCase();
  if (!normalized) return true;
  return PLACEHOLDER_SN_SET.has(normalized);
}

function formatHex4(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.trunc(value).toString(16).padStart(4, '0').toLowerCase();
  }
  if (typeof value === 'string' && value.trim()) {
    const cleaned = value.trim().replace(/^0x/i, '');
    const parsed = Number.parseInt(cleaned, 16);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed.toString(16).padStart(4, '0').toLowerCase();
    }
  }
  return '0000';
}

function normalizeProductName(productName) {
  if (typeof productName !== 'string') return 'Unknown Device';
  const cleaned = productName
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/:/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Unknown Device';
}

/**
 * Build a collision-resistant stable deviceKey independent of USB SerialNumber.
 * Format: `<extId>:<category>:<protocolFamily>:<vidHex>:<pidHex>:<normalizedProductName>`
 */
export function buildStableDeviceKey({
  extensionId = 'unknown',
  category = 'other',
  protocolFamily = 'default',
  vendorId = 0,
  productId = 0,
  productName = 'Unknown Device',
} = {}) {
  const ext = String(extensionId || 'unknown').trim() || 'unknown';
  const cat = String(category || 'other').trim() || 'other';
  const proto = String(protocolFamily || 'default').trim() || 'default';
  const vidHex = formatHex4(vendorId);
  const pidHex = formatHex4(productId);
  const name = normalizeProductName(productName);
  return `${ext}:${cat}:${proto}:${vidHex}:${pidHex}:${name}`;
}

function runWithTimeout(promiseFactory, timeoutMs) {
  let timerId = null;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`Device probe timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  let taskPromise;
  try {
    taskPromise = Promise.resolve(promiseFactory());
  } catch (err) {
    clearTimeout(timerId);
    return Promise.reject(err);
  }

  return Promise.race([taskPromise, timeoutPromise]).finally(() => {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  });
}

export class DeviceHubManager {
  constructor(options = {}) {
    this._registry = options.registry || null;
    this._probeTimeoutMs =
      typeof options.probeTimeoutMs === 'number' && options.probeTimeoutMs > 0
        ? options.probeTimeoutMs
        : DEFAULT_PROBE_TIMEOUT_MS;
  }

  /**
   * Purely static, synchronous classification of a raw HIDDevice against enabled
   * device modules. Selects the single highest-confidence match without sending
   * any HID packets.
   *
   * @param {object} rawHidDevice
   * @param {Array<object>} [deviceModules]
   * @returns {{ module: object, match: { matched: true, role: 'primary' | 'companion', confidence: number, protocolFamily: string } } | null}
   */
  classifyDevice(rawHidDevice, deviceModules) {
    if (!rawHidDevice || typeof rawHidDevice !== 'object') return null;

    const modules = Array.isArray(deviceModules)
      ? deviceModules
      : this._registry?.getEnabledDeviceModules?.() || [];

    const candidates = [];

    for (let i = 0; i < modules.length; i += 1) {
      const mod = modules[i];
      if (!mod || typeof mod.match !== 'function') continue;

      let result;
      try {
        result = mod.match(rawHidDevice);
      } catch {
        continue;
      }

      // Guard against async match() violations: static match must be synchronous
      if (!result || typeof result !== 'object' || typeof result.then === 'function') {
        continue;
      }

      if (result.matched !== true) continue;

      const confidence =
        typeof result.confidence === 'number' && Number.isFinite(result.confidence)
          ? result.confidence
          : 0.5;
      const role = result.role === 'companion' ? 'companion' : 'primary';
      const protocolFamily =
        typeof result.protocolFamily === 'string' && result.protocolFamily.trim()
          ? result.protocolFamily.trim()
          : 'default';

      candidates.push({
        index: i,
        module: mod,
        match: {
          ...result,
          matched: true,
          role,
          confidence,
          protocolFamily,
        },
      });
    }

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
      if (b.match.confidence !== a.match.confidence) {
        return b.match.confidence - a.match.confidence;
      }
      return a.index - b.index;
    });

    const winner = candidates[0];
    return {
      module: winner.module,
      match: winner.match,
    };
  }

  /**
   * Discover connected primary devices and bind companion accessories (e.g. MagDock)
   * onto their matching primary devices by `extensionId`.
   *
   * @param {Array<object>} rawHidDevices
   * @param {(extensionId: string, manifest: object) => object} [hostFactory]
   * @param {{ deviceModules?: Array<object>, probeTimeoutMs?: number }} [options]
   * @returns {Promise<Array<object>>}
   */
  async discoverDevices(rawHidDevices = [], hostFactory = null, options = {}) {
    if (!Array.isArray(rawHidDevices) || rawHidDevices.length === 0) {
      return [];
    }

    const modules = Array.isArray(options.deviceModules)
      ? options.deviceModules
      : this._registry?.getEnabledDeviceModules?.() || [];
    const probeTimeoutMs =
      typeof options.probeTimeoutMs === 'number' && options.probeTimeoutMs > 0
        ? options.probeTimeoutMs
        : this._probeTimeoutMs;

    const primaryEntries = [];
    const companionEntries = [];

    for (const rawDev of rawHidDevices) {
      const classified = this.classifyDevice(rawDev, modules);
      if (!classified) continue;
      if (classified.match.role === 'companion') {
        companionEntries.push({ rawDev, ...classified });
      } else {
        primaryEntries.push({ rawDev, ...classified });
      }
    }

    // Probe primary devices with timeout fuse
    const probedByExt = new Map();

    await Promise.all(
      primaryEntries.map(async ({ rawDev, module: mod, match }) => {
        const extId = mod.manifest?.id || 'unknown';
        const host =
          typeof hostFactory === 'function'
            ? hostFactory(extId, mod.manifest)
            : hostFactory || null;

        let summary = null;
        if (typeof mod.probe === 'function') {
          try {
            summary = await runWithTimeout(
              () => mod.probe(rawDev, host),
              probeTimeoutMs
            );
          } catch {
            summary = null;
          }
        } else {
          summary = {
            deviceKey: buildStableDeviceKey({
              extensionId: extId,
              category: mod.manifest?.category || 'other',
              protocolFamily: match.protocolFamily,
              vendorId: rawDev.vendorId,
              productId: rawDev.productId,
              productName: rawDev.productName,
            }),
            extensionId: extId,
            vendorName: mod.manifest?.vendor || '',
            displayName: rawDev.productName || mod.manifest?.name || 'Unknown Device',
            category: mod.manifest?.category || 'other',
            connected: true,
            hasBattery: false,
            batteryPercent: null,
            capabilities: Array.isArray(mod.manifest?.provides)
              ? [...mod.manifest.provides]
              : [],
          };
        }

        if (!summary || typeof summary !== 'object') return;

        const baseKey =
          typeof summary.deviceKey === 'string' && summary.deviceKey.trim()
            ? summary.deviceKey.trim()
            : buildStableDeviceKey({
                extensionId: extId,
                category: summary.category || mod.manifest?.category || 'other',
                protocolFamily: match.protocolFamily,
                vendorId: rawDev.vendorId,
                productId: rawDev.productId,
                productName: summary.displayName || rawDev.productName,
              });

        const normalized = {
          ...summary,
          deviceKey: baseKey,
          extensionId: summary.extensionId || extId,
          category: summary.category || mod.manifest?.category || 'other',
          companions: Array.isArray(summary.companions) ? [...summary.companions] : [],
          rawDevice: rawDev,
          module: mod,
          match,
        };

        if (!probedByExt.has(extId)) {
          probedByExt.set(extId, { mod, items: [] });
        }
        probedByExt.get(extId).items.push(normalized);
      })
    );

    // Optional per-module deduplication (e.g., dual-mode wired + 2.4G)
    const discovered = [];
    for (const { mod, items } of probedByExt.values()) {
      let resolved = items;
      if (typeof mod.dedupeDevices === 'function') {
        try {
          const deduped = mod.dedupeDevices(items);
          if (Array.isArray(deduped)) {
            resolved = deduped;
          }
        } catch {
          resolved = items;
        }
      }
      discovered.push(...resolved);
    }

    // Disambiguate identical deviceKeys when multiple physical units of the same model are connected
    const keyCounts = new Map();
    for (const item of discovered) {
      const count = (keyCounts.get(item.deviceKey) || 0) + 1;
      keyCounts.set(item.deviceKey, count);
      if (count > 1) {
        item.deviceKey = `${item.deviceKey}#${count}`;
      }
    }

    // Build companion descriptors and attach to primary devices of the same extensionId
    for (const { rawDev, module: mod, match } of companionEntries) {
      const extId = mod.manifest?.id || 'unknown';
      const hosts = discovered.filter((d) => d.extensionId === extId);
      if (hosts.length === 0) continue;

      let companionInfo = null;
      if (typeof mod.probeCompanion === 'function') {
        const host =
          typeof hostFactory === 'function'
            ? hostFactory(extId, mod.manifest)
            : hostFactory || null;
        try {
          companionInfo = await runWithTimeout(
            () => mod.probeCompanion(rawDev, host),
            probeTimeoutMs
          );
        } catch {
          companionInfo = null;
        }
      }

      const descriptor = {
        deviceKey: buildStableDeviceKey({
          extensionId: extId,
          category: mod.manifest?.category || 'other',
          protocolFamily: match.protocolFamily || 'companion',
          vendorId: rawDev.vendorId,
          productId: rawDev.productId,
          productName: rawDev.productName || 'Companion',
        }),
        extensionId: extId,
        role: 'companion',
        displayName: rawDev.productName || 'Companion Accessory',
        vendorId: rawDev.vendorId,
        productId: rawDev.productId,
        protocolFamily: match.protocolFamily,
        connected: true,
        ...(companionInfo && typeof companionInfo === 'object' ? companionInfo : {}),
        rawDevice: rawDev,
        match,
      };

      for (const primary of hosts) {
        primary.companions.push({ ...descriptor });
      }
    }

    return discovered;
  }

  /**
   * Collect sanitized mock devices declared by enabled device modules
   * for hardware-free UI preview and capability testing.
   *
   * @param {Array<object>} [deviceModules]
   * @returns {Array<object>}
   */
  getMockDevices(deviceModules) {
    const modules = Array.isArray(deviceModules)
      ? deviceModules
      : this._registry?.getEnabledDeviceModules?.() || [];

    const result = [];
    for (const mod of modules) {
      if (!mod || !Array.isArray(mod.mockDevices)) continue;
      const extId = mod.manifest?.id || 'unknown';
      for (const rawMock of mod.mockDevices) {
        if (!rawMock || typeof rawMock !== 'object') continue;
        const { serialNumber: _strippedSn, ...sanitized } = rawMock;
        result.push({
          ...sanitized,
          extensionId: sanitized.extensionId || extId,
          category: sanitized.category || mod.manifest?.category || 'other',
          isMock: true,
          companions: Array.isArray(sanitized.companions)
            ? sanitized.companions.map((c) => ({ ...c }))
            : [],
          module: mod,
        });
      }
    }
    return result;
  }
}

export const deviceHubManager = new DeviceHubManager();
export default deviceHubManager;
