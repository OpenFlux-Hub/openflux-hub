/**
 * AstraFlux-HUB Bidirectional Capability Bus & Exclusive Lease Mutex (SDK v1)
 *
 * Bridges Device Extensions (`provides`) and Feature Extensions (`requires`),
 * enforcing single-owner leases for exclusive real-time streaming capabilities
 * such as live RGB frames and OLED screen frames.
 */

export const EXCLUSIVE_CAPABILITIES = new Set([
  'cap:rgb.live-frame@1',
  'cap:screen.frame@1',
]);

function safeInvoke(fn, ...args) {
  if (typeof fn !== 'function') return undefined;
  try {
    const result = fn(...args);
    if (result && typeof result.catch === 'function') {
      result.catch(() => {});
    }
    return result;
  } catch {
    return undefined;
  }
}

export class CapabilityBus {
  constructor(options = {}) {
    const extraExclusive = Array.isArray(options.exclusiveCapabilities)
      ? options.exclusiveCapabilities
      : [];
    this._exclusiveCapabilities = new Set([
      ...EXCLUSIVE_CAPABILITIES,
      ...extraExclusive,
    ]);
    /** @type {Map<string, Map<string, object>>} deviceKey -> (capabilityId -> provider) */
    this._devices = new Map();
    /** @type {Map<string, object>} `${deviceKey}::${capabilityId}` -> active exclusive lease record */
    this._exclusiveLeases = new Map();
    /** @type {Map<string, Set<object>>} `${deviceKey}::${capabilityId}` -> active shared lease records */
    this._sharedLeases = new Map();
    /** @type {Set<Function>} */
    this._listeners = new Set();
    this._leaseSeq = 0;
  }

  _leaseKey(deviceKey, capabilityId) {
    return `${deviceKey}::${capabilityId}`;
  }

  _emit(event) {
    for (const listener of [...this._listeners]) {
      try {
        listener(event);
      } catch {
        // Isolate subscriber errors from bus operations
      }
    }
  }

  isExclusiveCapability(capabilityId) {
    return this._exclusiveCapabilities.has(capabilityId);
  }

  /**
   * Register (or replace) capability providers for a physical/virtual device.
   * @param {string} deviceKey
   * @param {Record<string, object> | Map<string, object>} providersMap
   */
  registerDeviceCapabilities(deviceKey, providersMap) {
    if (!deviceKey || typeof deviceKey !== 'string') {
      throw new Error('CapabilityBus.registerDeviceCapabilities requires a non-empty deviceKey');
    }
    const nextMap = new Map();
    if (providersMap instanceof Map) {
      for (const [capId, provider] of providersMap.entries()) {
        if (capId && provider && typeof provider === 'object') {
          nextMap.set(capId, provider);
        }
      }
    } else if (providersMap && typeof providersMap === 'object') {
      for (const [capId, provider] of Object.entries(providersMap)) {
        if (capId && provider && typeof provider === 'object') {
          nextMap.set(capId, provider);
        }
      }
    }

    // Revoke leases for any capability removed during re-registration
    const prevMap = this._devices.get(deviceKey);
    if (prevMap) {
      for (const prevCapId of prevMap.keys()) {
        if (!nextMap.has(prevCapId)) {
          this._revokeLeasesForKey(deviceKey, prevCapId, 'capability-removed');
        }
      }
    }

    this._devices.set(deviceKey, nextMap);
    const capabilities = [...nextMap.keys()];
    this._emit({
      type: 'device-registered',
      deviceKey,
      capabilities,
    });
    return capabilities;
  }

  /**
   * Unregister a device and revoke any active leases held on its capabilities.
   * @param {string} deviceKey
   */
  unregisterDevice(deviceKey) {
    if (!deviceKey || !this._devices.has(deviceKey)) {
      return false;
    }
    const capMap = this._devices.get(deviceKey);
    for (const capId of capMap.keys()) {
      this._revokeLeasesForKey(deviceKey, capId, 'device-unregistered');
    }
    this._devices.delete(deviceKey);
    this._emit({
      type: 'device-unregistered',
      deviceKey,
    });
    return true;
  }

  _revokeLeasesForKey(deviceKey, capabilityId, reason) {
    const key = this._leaseKey(deviceKey, capabilityId);
    const exclusive = this._exclusiveLeases.get(key);
    if (exclusive) {
      exclusive.active = false;
      this._exclusiveLeases.delete(key);
      safeInvoke(exclusive.onRevoke, {
        reason,
        deviceKey,
        capabilityId,
        owner: exclusive.owner,
      });
    }
    const sharedSet = this._sharedLeases.get(key);
    if (sharedSet && sharedSet.size > 0) {
      const snapshot = [...sharedSet];
      sharedSet.clear();
      this._sharedLeases.delete(key);
      for (const rec of snapshot) {
        rec.active = false;
        safeInvoke(rec.onRevoke, {
          reason,
          deviceKey,
          capabilityId,
          owner: rec.owner,
        });
      }
    }
  }

  /**
   * Check whether a device currently exposes a given capability ID.
   */
  has(deviceKey, capabilityId) {
    const capMap = this._devices.get(deviceKey);
    return Boolean(capMap && capMap.has(capabilityId));
  }

  /**
   * Return all capability IDs registered for a device.
   */
  getCapabilities(deviceKey) {
    const capMap = this._devices.get(deviceKey);
    return capMap ? [...capMap.keys()] : [];
  }

  /**
   * Retrieve the capability provider object for a device.
   */
  getProvider(deviceKey, capabilityId) {
    const capMap = this._devices.get(deviceKey);
    return capMap ? capMap.get(capabilityId) || null : null;
  }

  /**
   * List all deviceKeys currently providing the specified capabilityId.
   */
  listDevicesWithCapability(capabilityId) {
    const matched = [];
    for (const [deviceKey, capMap] of this._devices.entries()) {
      if (capMap.has(capabilityId)) {
        matched.push(deviceKey);
      }
    }
    return matched;
  }

  /**
   * Inspect current active exclusive lease holder for a device capability.
   */
  getActiveLease(deviceKey, capabilityId) {
    const key = this._leaseKey(deviceKey, capabilityId);
    const record = this._exclusiveLeases.get(key);
    if (!record || !record.active) return null;
    return {
      owner: record.owner,
      deviceKey: record.deviceKey,
      capabilityId: record.capabilityId,
      acquiredAt: record.acquiredAt,
    };
  }

  /**
   * Acquire a lease on a device capability.
   * For exclusive capabilities (`cap:rgb.live-frame@1`, `cap:screen.frame@1`),
   * acquiring a new lease automatically revokes the previous owner via `onRevoke()`.
   * Releasing the last active lease safely calls `provider.restoreHardwareLighting()`
   * when defined.
   *
   * @param {string} deviceKey
   * @param {string} capabilityId
   * @param {{ owner: string, onRevoke?: Function }} options
   * @returns {{ release: () => boolean, isActive: () => boolean, provider: object, owner: string, deviceKey: string, capabilityId: string }}
   */
  acquireLease(deviceKey, capabilityId, options = {}) {
    const provider = this.getProvider(deviceKey, capabilityId);
    if (!provider) {
      throw new Error(
        `Capability "${capabilityId}" is not registered for device "${deviceKey}"`
      );
    }

    const owner =
      typeof options?.owner === 'string' && options.owner.trim()
        ? options.owner.trim()
        : 'anonymous';
    const onRevoke = typeof options?.onRevoke === 'function' ? options.onRevoke : null;
    const key = this._leaseKey(deviceKey, capabilityId);
    const isExclusive = this.isExclusiveCapability(capabilityId);

    if (isExclusive) {
      const previous = this._exclusiveLeases.get(key);
      if (previous && previous.active) {
        previous.active = false;
        this._exclusiveLeases.delete(key);
        safeInvoke(previous.onRevoke, {
          reason: 'preempted',
          deviceKey,
          capabilityId,
          previousOwner: previous.owner,
          nextOwner: owner,
        });
      }

      const record = {
        id: ++this._leaseSeq,
        deviceKey,
        capabilityId,
        owner,
        onRevoke,
        active: true,
        acquiredAt: Date.now(),
      };
      this._exclusiveLeases.set(key, record);

      this._emit({
        type: 'lease-acquired',
        exclusive: true,
        deviceKey,
        capabilityId,
        owner,
      });

      return {
        deviceKey,
        capabilityId,
        owner,
        provider,
        isActive: () =>
          Boolean(record.active && this._exclusiveLeases.get(key) === record),
        release: () => {
          if (!record.active) return false;
          record.active = false;
          if (this._exclusiveLeases.get(key) === record) {
            this._exclusiveLeases.delete(key);
            if (typeof provider.restoreHardwareLighting === 'function') {
              safeInvoke(() => provider.restoreHardwareLighting());
            }
            this._emit({
              type: 'lease-released',
              exclusive: true,
              deviceKey,
              capabilityId,
              owner,
            });
            return true;
          }
          return false;
        },
      };
    }

    // Shared (non-exclusive) capability lease
    let set = this._sharedLeases.get(key);
    if (!set) {
      set = new Set();
      this._sharedLeases.set(key, set);
    }
    const record = {
      id: ++this._leaseSeq,
      deviceKey,
      capabilityId,
      owner,
      onRevoke,
      active: true,
      acquiredAt: Date.now(),
    };
    set.add(record);

    this._emit({
      type: 'lease-acquired',
      exclusive: false,
      deviceKey,
      capabilityId,
      owner,
    });

    return {
      deviceKey,
      capabilityId,
      owner,
      provider,
      isActive: () => {
        const currentSet = this._sharedLeases.get(key);
        return Boolean(record.active && currentSet && currentSet.has(record));
      },
      release: () => {
        if (!record.active) return false;
        record.active = false;
        const currentSet = this._sharedLeases.get(key);
        if (currentSet && currentSet.delete(record)) {
          if (currentSet.size === 0) {
            this._sharedLeases.delete(key);
            if (typeof provider.restoreHardwareLighting === 'function') {
              safeInvoke(() => provider.restoreHardwareLighting());
            }
          }
          this._emit({
            type: 'lease-released',
            exclusive: false,
            deviceKey,
            capabilityId,
            owner,
          });
          return true;
        }
        return false;
      },
    };
  }

  /**
   * Create a device-scoped capability client (used by feature plugins' `isCompatibleWith`).
   */
  createDeviceClient(deviceKey) {
    return {
      deviceKey,
      has: (capabilityId) => this.has(deviceKey, capabilityId),
      getProvider: (capabilityId) => this.getProvider(deviceKey, capabilityId),
      getCapabilities: () => this.getCapabilities(deviceKey),
      listDevicesWithCapability: (capabilityId) =>
        this.listDevicesWithCapability(capabilityId),
      acquireLease: (capabilityId, opts) =>
        this.acquireLease(deviceKey, capabilityId, opts),
    };
  }

  /**
   * Subscribe to bus state changes (device register/unregister, lease acquire/release).
   * @param {(event: object) => void} listener
   * @returns {() => void} unsubscribe
   */
  subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  /**
   * Clear all registered devices and active leases (primarily for tests/reset).
   */
  clear() {
    for (const deviceKey of [...this._devices.keys()]) {
      this.unregisterDevice(deviceKey);
    }
    this._exclusiveLeases.clear();
    this._sharedLeases.clear();
  }
}

export const capabilityBus = new CapabilityBus();
export default capabilityBus;
