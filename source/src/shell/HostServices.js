/**
 * AstraFlux-HUB Permission-Scoped Host Services Factory (SDK v1)
 *
 * Creates an isolated `host` services facade for each extension, enforcing
 * `manifest.permissions` and strict `ext:<extensionId>` storage/blob namespaces.
 */

import { capabilityBus as defaultCapabilityBus } from './CapabilityBus.js';

const BLOB_DB_NAME = 'astraflux_ext_blobs_v1';
const BLOB_STORE_NAME = 'blobs';

// Shared in-memory fallbacks for non-browser / Node unit-test environments
const fallbackKvStore = new Map();
const fallbackBlobStore = new Map();

export class HostPermissionError extends Error {
  constructor(extensionId, permission) {
    super(
      `Extension "${extensionId}" lacks required permission "${permission}"`
    );
    this.name = 'HostPermissionError';
    this.code = 'E_HOST_PERMISSION_DENIED';
    this.extensionId = extensionId;
    this.permission = permission;
  }
}

function createKvAdapter(customStorage) {
  if (customStorage && typeof customStorage.getItem === 'function') {
    return {
      getItem: (k) => customStorage.getItem(k),
      setItem: (k, v) => customStorage.setItem(k, v),
      removeItem: (k) => customStorage.removeItem(k),
      keys: () => {
        if (typeof customStorage.keys === 'function') {
          return [...customStorage.keys()];
        }
        const out = [];
        for (let i = 0; i < (customStorage.length || 0); i += 1) {
          const key = customStorage.key?.(i);
          if (typeof key === 'string') out.push(key);
        }
        return out;
      },
    };
  }

  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      const ls = globalThis.localStorage;
      return {
        getItem: (k) => ls.getItem(k),
        setItem: (k, v) => ls.setItem(k, v),
        removeItem: (k) => ls.removeItem(k),
        keys: () => {
          const out = [];
          for (let i = 0; i < ls.length; i += 1) {
            const key = ls.key(i);
            if (typeof key === 'string') out.push(key);
          }
          return out;
        },
      };
    }
  } catch {
    // Fallback to in-memory Map
  }

  return {
    getItem: (k) => (fallbackKvStore.has(k) ? fallbackKvStore.get(k) : null),
    setItem: (k, v) => {
      fallbackKvStore.set(k, String(v));
    },
    removeItem: (k) => {
      fallbackKvStore.delete(k);
    },
    keys: () => [...fallbackKvStore.keys()],
  };
}

function openBlobDatabase() {
  return new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(BLOB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BLOB_STORE_NAME)) {
        db.createObjectStore(BLOB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open blob IndexedDB'));
  });
}

function createBlobBackend(runtimeDeps) {
  if (runtimeDeps?.blobStore instanceof Map) {
    const map = runtimeDeps.blobStore;
    return {
      async put(fullKey, value) {
        map.set(fullKey, value);
      },
      async get(fullKey) {
        return map.has(fullKey) ? map.get(fullKey) : null;
      },
      async delete(fullKey) {
        map.delete(fullKey);
      },
      async keys() {
        return [...map.keys()];
      },
    };
  }

  const canUseIdb =
    !runtimeDeps?.useMemoryBlobStorage &&
    typeof globalThis !== 'undefined' &&
    typeof globalThis.indexedDB !== 'undefined' &&
    typeof globalThis.indexedDB.open === 'function';

  if (canUseIdb) {
    let dbPromise = null;
    const getDb = () => {
      if (!dbPromise) {
        dbPromise = openBlobDatabase();
      }
      return dbPromise;
    };

    const runTx = async (mode, executor) => {
      const db = await getDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(BLOB_STORE_NAME, mode);
        const store = tx.objectStore(BLOB_STORE_NAME);
        let result;
        try {
          result = executor(store);
        } catch (err) {
          reject(err);
          return;
        }
        if (result && typeof result.onsuccess !== 'undefined') {
          result.onsuccess = () => resolve(result.result);
          result.onerror = () => reject(result.error);
        } else {
          tx.oncomplete = () => resolve(result);
          tx.onerror = () => reject(tx.error);
        }
      });
    };

    return {
      async put(fullKey, value) {
        await runTx('readwrite', (store) => store.put(value, fullKey));
      },
      async get(fullKey) {
        const val = await runTx('readonly', (store) => store.get(fullKey));
        return val === undefined ? null : val;
      },
      async delete(fullKey) {
        await runTx('readwrite', (store) => store.delete(fullKey));
      },
      async keys() {
        const allKeys = await runTx('readonly', (store) => store.getAllKeys());
        return Array.isArray(allKeys) ? allKeys.map(String) : [];
      },
    };
  }

  return {
    async put(fullKey, value) {
      fallbackBlobStore.set(fullKey, value);
    },
    async get(fullKey) {
      return fallbackBlobStore.has(fullKey) ? fallbackBlobStore.get(fullKey) : null;
    },
    async delete(fullKey) {
      fallbackBlobStore.delete(fullKey);
    },
    async keys() {
      return [...fallbackBlobStore.keys()];
    },
  };
}

/**
 * Create permission-enforced, namespace-isolated HostServices for an extension.
 *
 * @param {string} extensionId
 * @param {object} manifest
 * @param {object} [runtimeDeps]
 */
export function createHostServices(extensionId, manifest, runtimeDeps = {}) {
  const resolvedId =
    typeof extensionId === 'string' && extensionId.trim()
      ? extensionId.trim()
      : manifest?.id || '';

  if (!resolvedId) {
    throw new Error('createHostServices requires a valid extensionId');
  }

  const permissions = new Set(
    Array.isArray(manifest?.permissions) ? manifest.permissions : []
  );

  function requirePerm(perm) {
    if (!permissions.has(perm)) {
      throw new HostPermissionError(resolvedId, perm);
    }
    return true;
  }

  // --- 1. Isolated KV storage (`ext:<extensionId>:*`) ---
  const kvPrefix = `ext:${resolvedId}:`;
  const kvAdapter = createKvAdapter(runtimeDeps.storage);

  const storage = {
    async get(key, defaultValue = null) {
      requirePerm('storage');
      const raw = kvAdapter.getItem(`${kvPrefix}${key}`);
      if (raw === null || raw === undefined) return defaultValue;
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    },
    async set(key, value) {
      requirePerm('storage');
      kvAdapter.setItem(`${kvPrefix}${key}`, JSON.stringify(value));
    },
    async remove(key) {
      requirePerm('storage');
      kvAdapter.removeItem(`${kvPrefix}${key}`);
    },
    async clearAll() {
      requirePerm('storage');
      const keys = kvAdapter.keys();
      for (const k of keys) {
        if (typeof k === 'string' && k.startsWith(kvPrefix)) {
          kvAdapter.removeItem(k);
        }
      }
    },
  };

  // --- 2. Isolated Blob Storage (IndexedDB or Memory fallback, `ext:<extensionId>`) ---
  const blobNamespace = `ext:${resolvedId}`;
  const blobPrefix = `${blobNamespace}:`;
  const blobBackend = createBlobBackend(runtimeDeps);

  const blobStorage = {
    namespace: blobNamespace,
    async put(key, value) {
      requirePerm('blobStorage');
      await blobBackend.put(`${blobPrefix}${key}`, value);
    },
    async get(key) {
      requirePerm('blobStorage');
      return blobBackend.get(`${blobPrefix}${key}`);
    },
    async delete(key) {
      requirePerm('blobStorage');
      await blobBackend.delete(`${blobPrefix}${key}`);
    },
    async listKeys() {
      requirePerm('blobStorage');
      const allKeys = await blobBackend.keys();
      return allKeys
        .filter((k) => typeof k === 'string' && k.startsWith(blobPrefix))
        .map((k) => k.slice(blobPrefix.length));
    },
    async clearAll() {
      requirePerm('blobStorage');
      const keys = await blobStorage.listKeys();
      for (const k of keys) {
        await blobBackend.delete(`${blobPrefix}${k}`);
      }
    },
  };

  // --- 3. Toast & Notify (requires `notify`) ---
  const dispatchToast = (type, message, opts = {}) => {
    requirePerm('notify');
    let resolvedMessage = message;
    let resolvedType = type || 'info';
    let extraOpts = opts && typeof opts === 'object' ? { ...opts } : {};

    // Unwrap object-style calls like host.toast({ message: '...', type: 'error', duration: 3000 })
    while (resolvedMessage && typeof resolvedMessage === 'object') {
      const obj = resolvedMessage;
      if (obj.type && !extraOpts.type) {
        resolvedType = obj.type;
      }
      extraOpts = { ...obj, ...extraOpts };
      resolvedMessage = obj.message ?? obj.text ?? obj.body ?? '';
    }
    if (extraOpts.type) {
      resolvedType = extraOpts.type;
    }
    const textMessage =
      typeof resolvedMessage === 'string'
        ? resolvedMessage
        : resolvedMessage == null
          ? ''
          : String(resolvedMessage);
    const payload = { ...extraOpts, extensionId: resolvedId, type: resolvedType, message: textMessage };
    if (typeof runtimeDeps.toast === 'function') {
      return runtimeDeps.toast(payload);
    }
    if (runtimeDeps.toast && typeof runtimeDeps.toast[resolvedType] === 'function') {
      return runtimeDeps.toast[resolvedType](textMessage, extraOpts);
    }
    if (runtimeDeps.toast && typeof runtimeDeps.toast.show === 'function') {
      return runtimeDeps.toast.show(payload);
    }
    if (typeof runtimeDeps.onToast === 'function') {
      return runtimeDeps.onToast(payload);
    }
    return payload;
  };

  const toast = Object.assign(
    (message, opts) => dispatchToast(opts?.type || 'info', message, opts),
    {
      show: (message, opts) => dispatchToast(opts?.type || 'info', message, opts),
      info: (message, opts) => dispatchToast('info', message, opts),
      success: (message, opts) => dispatchToast('success', message, opts),
      warning: (message, opts) => dispatchToast('warning', message, opts),
      error: (message, opts) => dispatchToast('error', message, opts),
    }
  );

  const dispatchNotify = (payload = {}) => {
    requirePerm('notify');
    const normalized =
      typeof payload === 'string'
        ? { title: manifest?.name || resolvedId, body: payload }
        : { title: manifest?.name || resolvedId, ...payload };
    const enriched = { ...normalized, extensionId: resolvedId };
    if (typeof runtimeDeps.notify === 'function') {
      return runtimeDeps.notify(enriched);
    }
    if (runtimeDeps.notify && typeof runtimeDeps.notify.send === 'function') {
      return runtimeDeps.notify.send(enriched);
    }
    if (typeof runtimeDeps.onNotify === 'function') {
      return runtimeDeps.onNotify(enriched);
    }
    return enriched;
  };

  const notify = Object.assign((payload) => dispatchNotify(payload), {
    send: (payload) => dispatchNotify(payload),
    show: (payload) => dispatchNotify(payload),
  });

  // --- 4. Theme (default open, read-only) ---
  const defaultThemeState = {
    mode: 'light',
    material: 'minimal-optics',
    accent: '#1B1C1D',
    wallpaperActive: false,
  };
  const theme = {
    getState() {
      if (typeof runtimeDeps.theme?.getState === 'function') {
        return { ...defaultThemeState, ...runtimeDeps.theme.getState() };
      }
      return { ...defaultThemeState };
    },
    subscribe(listener) {
      if (typeof runtimeDeps.theme?.subscribe === 'function') {
        return runtimeDeps.theme.subscribe(listener);
      }
      return () => {};
    },
  };

  // --- 5. i18n (default open) ---
  const localMessages = new Map();
  const i18n = {
    getLocale() {
      if (typeof runtimeDeps.i18n?.getLocale === 'function') {
        return runtimeDeps.i18n.getLocale();
      }
      return runtimeDeps.locale || 'zh-CN';
    },
    registerMessages(locale, dict) {
      if (!locale || !dict || typeof dict !== 'object') return;
      const existing = localMessages.get(locale) || {};
      localMessages.set(locale, { ...existing, ...dict });
    },
    t(key, fallback) {
      const locale = i18n.getLocale();
      const localDict = localMessages.get(locale);
      if (localDict && Object.prototype.hasOwnProperty.call(localDict, key)) {
        return localDict[key];
      }
      if (typeof runtimeDeps.i18n?.t === 'function') {
        const res = runtimeDeps.i18n.t(key, fallback);
        if (res !== undefined && res !== null) return res;
      }
      return fallback !== undefined ? fallback : key;
    },
  };

  // --- 6. Capabilities client (default open) ---
  const bus = runtimeDeps.capabilityBus || defaultCapabilityBus;
  const capabilities = {
    has: (deviceKey, capabilityId) => bus.has(deviceKey, capabilityId),
    getCapabilities: (deviceKey) => bus.getCapabilities(deviceKey),
    getProvider: (deviceKey, capabilityId) => bus.getProvider(deviceKey, capabilityId),
    listDevicesWithCapability: (capabilityId) =>
      bus.listDevicesWithCapability(capabilityId),
    getActiveLease: (deviceKey, capabilityId) =>
      bus.getActiveLease(deviceKey, capabilityId),
    acquireLease: (deviceKey, capabilityId, opts = {}) =>
      bus.acquireLease(deviceKey, capabilityId, {
        ...opts,
        owner: opts?.owner || resolvedId,
      }),
    subscribe: (listener) => bus.subscribe(listener),
  };

  // --- 7. Navigation (default open) ---
  const navigation = {
    goHome: () => runtimeDeps.navigation?.goHome?.(),
    openExtensionManager: (subView) =>
      runtimeDeps.navigation?.openExtensionManager?.(subView),
    openExtensionStore: () => runtimeDeps.navigation?.openExtensionStore?.(),
    openDevice: (deviceKey) => runtimeDeps.navigation?.openDevice?.(deviceKey),
  };

  // --- 8. WindowWatcher (requires `windowWatcher`) ---
  const windowWatcher = {
    subscribe(listener) {
      requirePerm('windowWatcher');
      if (typeof runtimeDeps.windowWatcher?.subscribe === 'function') {
        return runtimeDeps.windowWatcher.subscribe(listener);
      }
      return () => {};
    },
    async getInstalledApps() {
      requirePerm('windowWatcher');
      if (typeof runtimeDeps.windowWatcher?.getInstalledApps === 'function') {
        return runtimeDeps.windowWatcher.getInstalledApps();
      }
      return [];
    },
    async getForegroundProcess() {
      requirePerm('windowWatcher');
      if (typeof runtimeDeps.windowWatcher?.getForegroundProcess === 'function') {
        return runtimeDeps.windowWatcher.getForegroundProcess();
      }
      return null;
    },
  };

  // --- 9. Controlled Native HID Bridge (requires `nativeHid` + exact VID:PID nativeHidFilters) ---
  const approvedNativeHidFilters = (Array.isArray(manifest?.nativeHidFilters) ? manifest.nativeHidFilters : [])
    .filter(
      (f) =>
        f &&
        typeof f === 'object' &&
        Number.isInteger(f.vendorId) &&
        f.vendorId > 0 &&
        f.vendorId <= 0xffff &&
        Number.isInteger(f.productId) &&
        f.productId > 0 &&
        f.productId <= 0xffff
    );

  const resolveNativeHidBackend = () => {
    if (runtimeDeps.nativeHid && typeof runtimeDeps.nativeHid === 'object') {
      return runtimeDeps.nativeHid;
    }
    const api = typeof globalThis !== 'undefined' ? globalThis.window?.electronAPI : null;
    if (api && typeof api.nativeHidEnumerate === 'function') {
      return {
        enumerate: (payload) => api.nativeHidEnumerate(payload),
        sendFeature: (payload) => api.nativeHidSendFeature(payload),
        getFeature: (payload) => api.nativeHidGetFeature(payload),
        exchangeFeature: (payload) => api.nativeHidExchangeFeature(payload),
        sendOutput: (payload) => api.nativeHidSendOutput(payload),
        readInput: (payload) => api.nativeHidReadInput(payload),
      };
    }
    return null;
  };

  const toByteArray = (data) => {
    if (data instanceof Uint8Array) return Array.from(data);
    if (ArrayBuffer.isView(data)) {
      return Array.from(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    }
    if (Array.isArray(data)) return data.map((v) => Number(v) & 0xff);
    return [];
  };

  const assertNativeHidReady = () => {
    requirePerm('nativeHid');
    if (approvedNativeHidFilters.length === 0) {
      throw new Error(
        `Extension "${resolvedId}" must declare at least one exact VID:PID entry in manifest.nativeHidFilters`
      );
    }
    const backend = resolveNativeHidBackend();
    if (!backend) {
      throw new Error('Native HID bridge is unavailable in the current environment');
    }
    return backend;
  };

  const nativeHid = {
    isAvailable() {
      return Boolean(
        permissions.has('nativeHid') &&
          approvedNativeHidFilters.length > 0 &&
          resolveNativeHidBackend()
      );
    },
    async enumerate(filters) {
      const backend = assertNativeHidReady();
      const res = await backend.enumerate({
        extensionId: resolvedId,
        filters: Array.isArray(filters) && filters.length > 0 ? filters : approvedNativeHidFilters,
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Native HID enumerate failed');
      }
      return Array.isArray(res.devices) ? res.devices : [];
    },
    async sendFeatureReport(devicePath, reportId = 0, data = []) {
      const backend = assertNativeHidReady();
      const res = await backend.sendFeature({
        extensionId: resolvedId,
        path: String(devicePath || ''),
        reportId: Number(reportId) || 0,
        bytes: toByteArray(data),
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Native HID sendFeatureReport failed');
      }
      return res;
    },
    async getFeatureReport(devicePath, reportId = 0, length = null) {
      const backend = assertNativeHidReady();
      const res = await backend.getFeature({
        extensionId: resolvedId,
        path: String(devicePath || ''),
        reportId: Number(reportId) || 0,
        length: length != null ? Number(length) : null,
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Native HID getFeatureReport failed');
      }
      return new Uint8Array(Array.isArray(res.bytes) ? res.bytes : []);
    },
    async exchangeFeatureReport(devicePath, reportId = 0, data = [], delayMs = 10) {
      const backend = assertNativeHidReady();
      const res = await backend.exchangeFeature({
        extensionId: resolvedId,
        path: String(devicePath || ''),
        reportId: Number(reportId) || 0,
        bytes: toByteArray(data),
        delayMs: Math.max(0, Math.min(150, Number(delayMs) || 0)),
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Native HID exchangeFeatureReport failed');
      }
      return new Uint8Array(Array.isArray(res.bytes) ? res.bytes : []);
    },
    async sendOutputReport(devicePath, reportId = 0, data = [], timeoutMs = 500) {
      const backend = assertNativeHidReady();
      const res = await backend.sendOutput({
        extensionId: resolvedId,
        path: String(devicePath || ''),
        reportId: Number(reportId) || 0,
        bytes: toByteArray(data),
        timeoutMs: Math.max(50, Math.min(1200, Number(timeoutMs) || 500)),
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Native HID sendOutputReport failed');
      }
      return res;
    },
    async readInputReport(devicePath, timeoutMs = 500) {
      const backend = assertNativeHidReady();
      const res = await backend.readInput({
        extensionId: resolvedId,
        path: String(devicePath || ''),
        timeoutMs: Math.max(50, Math.min(1200, Number(timeoutMs) || 500)),
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Native HID readInputReport failed');
      }
      return new Uint8Array(Array.isArray(res.bytes) ? res.bytes : []);
    },
  };

  return {
    extensionId: resolvedId,
    requirePerm,
    storage,
    blobStorage,
    toast,
    notify,
    theme,
    i18n,
    capabilities,
    navigation,
    windowWatcher,
    nativeHid,
  };
}

export default createHostServices;
