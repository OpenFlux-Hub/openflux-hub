import {
  BASE_THEME_MANIFEST,
  sanitizePlainText,
  stripPrototypePollution,
  validateAndNormalizeTheme,
} from './themeSchema.js';

export const SAVED_THEMES_STORAGE_KEY = 'astraflux_saved_themes_v1';

let _idCounter = 0;

function getDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

function deepCloneSafe(value) {
  if (value === null || value === undefined) return value;
  try {
    return stripPrototypePollution(JSON.parse(JSON.stringify(value)));
  } catch {
    return null;
  }
}

function generateCustomThemeId() {
  _idCounter = (_idCounter + 1) % 10000;
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  const seq = _idCounter.toString(36);
  return `custom-${ts}-${rand}${seq}`;
}

function normalizeWallpaperId(wallpaperId) {
  if (wallpaperId === null || wallpaperId === undefined) return null;
  if (typeof wallpaperId !== 'string') return null;
  const cleaned = sanitizePlainText(wallpaperId, 80, '');
  return cleaned || null;
}

function normalizeSavedThemeManifest(rawTheme, fallbackName, fallbackDescription, entryId) {
  const cloned = deepCloneSafe(rawTheme) || BASE_THEME_MANIFEST;
  const { manifest } = validateAndNormalizeTheme(cloned, BASE_THEME_MANIFEST);
  const finalName = sanitizePlainText(fallbackName, 48, manifest.meta.name || '未命名主题');
  const finalDesc =
    typeof fallbackDescription === 'string'
      ? sanitizePlainText(fallbackDescription, 180, '')
      : sanitizePlainText(manifest.meta.description, 180, '');

  return {
    ...manifest,
    meta: {
      ...manifest.meta,
      id: entryId,
      name: finalName,
      description: finalDesc,
    },
  };
}

export function createSavedThemeEntry({
  id,
  name,
  description,
  theme,
  wallpaperId = null,
  createdAt,
  updatedAt,
} = {}) {
  const now = Date.now();
  const entryId =
    typeof id === 'string' && /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(id.trim())
      ? id.trim()
      : generateCustomThemeId();

  const rawName = typeof name === 'string' ? name : theme?.meta?.name;
  const resolvedName = sanitizePlainText(rawName, 48, '自定义主题');
  const rawDesc = typeof description === 'string' ? description : theme?.meta?.description || '';
  const resolvedDesc = sanitizePlainText(rawDesc, 180, '');

  const normalizedTheme = normalizeSavedThemeManifest(theme, resolvedName, resolvedDesc, entryId);
  const resolvedCreatedAt = Number.isFinite(Number(createdAt)) ? Number(createdAt) : now;
  const resolvedUpdatedAt = Number.isFinite(Number(updatedAt)) ? Number(updatedAt) : resolvedCreatedAt;

  return {
    id: entryId,
    name: resolvedName,
    description: resolvedDesc,
    wallpaperId: normalizeWallpaperId(wallpaperId),
    theme: normalizedTheme,
    createdAt: resolvedCreatedAt,
    updatedAt: resolvedUpdatedAt,
  };
}

export function loadSavedThemes(storage = getDefaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') {
    return [];
  }
  try {
    const raw = storage.getItem(SAVED_THEMES_STORAGE_KEY);
    if (!raw || typeof raw !== 'string') return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set();
    const out = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      if (!item.theme || typeof item.theme !== 'object') continue;
      const normalized = createSavedThemeEntry({
        id: item.id,
        name: item.name,
        description: item.description,
        theme: item.theme,
        wallpaperId: item.wallpaperId ?? null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      });
      if (seen.has(normalized.id)) continue;
      seen.add(normalized.id);
      out.push(normalized);
    }
    return out;
  } catch {
    return [];
  }
}

export function persistSavedThemes(list, storage = getDefaultStorage()) {
  if (!storage || typeof storage.setItem !== 'function') {
    return false;
  }
  try {
    const safeList = Array.isArray(list) ? list : [];
    storage.setItem(SAVED_THEMES_STORAGE_KEY, JSON.stringify(safeList));
    return true;
  } catch {
    return false;
  }
}

export function upsertSavedTheme(list, entry) {
  const safeList = Array.isArray(list) ? list : [];
  if (!entry || typeof entry !== 'object') return [...safeList];

  const normalized = createSavedThemeEntry(entry);
  const idx = safeList.findIndex((item) => item && item.id === normalized.id);
  if (idx === -1) {
    return [normalized, ...safeList];
  }
  const next = [...safeList];
  next[idx] = {
    ...normalized,
    createdAt: safeList[idx].createdAt ?? normalized.createdAt,
    updatedAt: Date.now(),
  };
  return next;
}

export function overwriteSavedTheme(list, id, patch = {}) {
  const safeList = Array.isArray(list) ? list : [];
  if (!id || typeof id !== 'string') return [...safeList];

  const idx = safeList.findIndex((item) => item && item.id === id);
  if (idx === -1) return [...safeList];

  const existing = safeList[idx];
  const nextName =
    patch.name !== undefined
      ? sanitizePlainText(patch.name, 48, existing.name)
      : existing.name;
  const nextDesc =
    patch.description !== undefined
      ? sanitizePlainText(patch.description, 180, '')
      : existing.description;
  const nextWallpaperId =
    patch.wallpaperId !== undefined
      ? normalizeWallpaperId(patch.wallpaperId)
      : existing.wallpaperId;
  const nextTheme = normalizeSavedThemeManifest(
    patch.theme !== undefined ? patch.theme : existing.theme,
    nextName,
    nextDesc,
    existing.id
  );

  const next = [...safeList];
  next[idx] = {
    ...existing,
    name: nextName,
    description: nextDesc,
    wallpaperId: nextWallpaperId,
    theme: nextTheme,
    updatedAt: Date.now(),
  };
  return next;
}

export function renameSavedTheme(list, id, newName) {
  const safeList = Array.isArray(list) ? list : [];
  if (!id || typeof id !== 'string') return [...safeList];

  const cleaned = sanitizePlainText(newName, 48, '');
  if (!cleaned) return [...safeList];

  const idx = safeList.findIndex((item) => item && item.id === id);
  if (idx === -1) return [...safeList];

  const existing = safeList[idx];
  const next = [...safeList];
  next[idx] = {
    ...existing,
    name: cleaned,
    theme: {
      ...existing.theme,
      meta: {
        ...existing.theme.meta,
        name: cleaned,
      },
    },
    updatedAt: Date.now(),
  };
  return next;
}

export function duplicateSavedTheme(list, id, copyLabel = '副本') {
  const safeList = Array.isArray(list) ? list : [];
  if (!id || typeof id !== 'string') return [...safeList];

  const idx = safeList.findIndex((item) => item && item.id === id);
  if (idx === -1) return [...safeList];

  const source = safeList[idx];
  const suffix = sanitizePlainText(copyLabel, 16, '副本');
  const dupName = sanitizePlainText(`${source.name} (${suffix})`, 48, `${source.name} (2)`);
  const copy = createSavedThemeEntry({
    name: dupName,
    description: source.description,
    theme: source.theme,
    wallpaperId: source.wallpaperId,
  });

  const next = [...safeList];
  next.splice(idx + 1, 0, copy);
  return next;
}

export function deleteSavedTheme(list, id) {
  const safeList = Array.isArray(list) ? list : [];
  if (!id || typeof id !== 'string') return [...safeList];
  return safeList.filter((item) => item && item.id !== id);
}
