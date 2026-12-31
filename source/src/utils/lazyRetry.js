import React from 'react';

const CHUNK_LOAD_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /Loading chunk [\w-]+ failed/i,
  /ChunkLoadError/i,
];

const CHUNK_SYNTAX_PATTERN = /Invalid or unexpected token|Unexpected token/i;

/**
 * Determine whether an error represents a dynamic import / stale ASAR chunk failure.
 * @param {unknown} error
 * @returns {boolean}
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  const message =
    typeof error === 'string'
      ? error
      : typeof error?.message === 'string'
        ? error.message
        : String(error);
  const name = typeof error?.name === 'string' ? error.name : '';

  if (CHUNK_LOAD_PATTERNS.some((re) => re.test(message))) {
    return true;
  }
  if (name === 'ChunkLoadError') {
    return true;
  }
  if (name === 'SyntaxError' && CHUNK_SYNTAX_PATTERN.test(message)) {
    return true;
  }
  return false;
}

/**
 * Retry a dynamic import factory once (or specified retries) after a short delay
 * to survive transient file/module fetch hiccups before surfacing an error.
 * @template T
 * @param {() => Promise<T>} importer
 * @param {object} [options]
 * @param {number} [options.retries=1]
 * @param {number} [options.delayMs=150]
 * @returns {Promise<T>}
 */
export async function retryImport(importer, options = {}) {
  const retries = typeof options.retries === 'number' && options.retries >= 0 ? Math.floor(options.retries) : 1;
  const delayMs = typeof options.delayMs === 'number' && options.delayMs >= 0 ? options.delayMs : 150;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await importer();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }
  }
  throw lastError;
}

/**
 * Wrap React.lazy with automatic transient retry support.
 * @template T
 * @param {() => Promise<{ default: T }>} importer
 * @param {object} [options]
 * @returns {React.LazyExoticComponent<T>}
 */
export function createLazyWithRetry(importer, options) {
  return React.lazy(() => retryImport(importer, options));
}
