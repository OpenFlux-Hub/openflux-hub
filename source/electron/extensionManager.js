'use strict';

/**
 * OpenFlux Hub `.afext` Extension Runtime, Security Verifier & Archive Manager
 *
 * Pure Node.js CommonJS module (zero third-party dependencies; uses only fs/path/crypto/zlib).
 * Implements:
 *   - Pure Node ZIP packer/unpacker (Store=0 & Deflate=8) with strict Zip-Slip & binary file rejection
 *   - Static JS/MJS security scanner (blocks eval, new Function, fs, child_process, .node bindings)
 *   - SHA-256 digest & Ed25519 signature verification (custom trustedPublicKeys + official placeholder)
 *   - Atomic `.afext` archive & local dev directory installation, listing, safe uninstall
 *   - `af-ext://<extId>/<relPath>` read-only protocol path resolver with traversal & symlink defense
 */

const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

// Built-in official OpenFlux Hub Ed25519 public key (SPKI PEM).
// Paired private key is kept strictly out-of-repo and in GitHub Actions Secret AFEXT_PRIVATE_KEY_PEM.
const OFFICIAL_ED25519_PUBLIC_KEY_PEM = [
  '-----BEGIN PUBLIC KEY-----',
  'MCowBQYDK2VwAyEA2q3YUubb+njGeiM8YKm/xworihtyDd1/bUKIT/ZiuHc=',
  '-----END PUBLIC KEY-----',
].join('\n');

const INSTALL_META_FILENAME = '.install-meta.json';
const DEVICE_ID_REGEX = /^[a-z0-9]+-(keyboard|mouse|pad|headset|speaker|controller|lighting|other)$/;
const FEATURE_ID_REGEX = /^[a-z0-9][a-z0-9-]{2,48}$/;
const SAFE_EXT_ID_REGEX = /^[a-z0-9][a-z0-9-]{1,63}$/;
const SEMVER_REGEX = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;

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

const FORBIDDEN_EXTENSIONS = new Set([
  '.node',
  '.exe',
  '.dll',
  '.bat',
  '.ps1',
  '.cmd',
  '.com',
  '.msi',
  '.vbs',
  '.scr',
  '.so',
  '.dylib',
]);

const SCANNABLE_CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.jsx']);

const MIME_TYPE_MAP = Object.freeze({
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
});

const ZIP_LOCAL_FILE_HEADER_SIG = 0x04034b50;
const ZIP_CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const ZIP_EOCD_SIG = 0x06054b50;
const ZIP_METHOD_STORE = 0;
const ZIP_METHOD_DEFLATE = 8;
const ZIP_FLAG_UTF8 = 0x0800;
const DEFAULT_MAX_ARCHIVE_BYTES = 16 * 1024 * 1024;
const DEFAULT_MAX_UNCOMPRESSED_BYTES = 32 * 1024 * 1024;
const DEFAULT_MAX_ENTRIES = 512;
const DEFAULT_REGISTRY_TIMEOUT_MS = 15000;
const DEFAULT_MAX_REGISTRY_BYTES = 2 * 1024 * 1024;
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 30000;
const DEFAULT_MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
const DEFAULT_MAX_REDIRECTS = 5;
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

// ---------------------------------------------------------------------------
// CRC-32 (IEEE 802.3)
// ---------------------------------------------------------------------------

let crc32Table = null;

function getCrc32Table() {
  if (crc32Table) return crc32Table;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  crc32Table = table;
  return table;
}

function computeCrc32(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (typeof zlib.crc32 === 'function') {
    return zlib.crc32(buf) >>> 0;
  }
  const table = getCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// Path & Security Guards
// ---------------------------------------------------------------------------

const WINDOWS_RESERVED_DEVICE_REGEX = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

function stripTrailingDotsAndSpaces(value) {
  return String(value || '').replace(/[.\s]+$/, '');
}

function hasForbiddenExtension(relPath) {
  const cleaned = stripTrailingDotsAndSpaces(relPath).toLowerCase();
  const ext = path.posix.extname(cleaned);
  return FORBIDDEN_EXTENSIONS.has(ext);
}

/**
 * Validate and normalize an archive/extension relative POSIX path.
 * Rejects Zip-Slip (`..`), absolute paths, drive letters, NUL bytes, and forbidden binaries.
 *
 * @param {string} rawName
 * @param {{ allowDirectory?: boolean }} [options]
 * @returns {{ normalized: string, isDirectory: boolean }}
 */
function validateArchiveEntryPath(rawName, options = {}) {
  const { allowDirectory = false } = options;
  if (typeof rawName !== 'string' || rawName.length === 0) {
    throw new Error('Invalid archive entry: empty path');
  }
  if (rawName.includes('\0')) {
    throw new Error(`Unsafe archive entry (NUL byte): ${rawName}`);
  }

  // Detect absolute paths, UNC paths, and Windows drive prefixes before normalization
  if (rawName.startsWith('/') || rawName.startsWith('\\')) {
    throw new Error(`Unsafe archive entry (absolute path): ${rawName}`);
  }
  if (/^[a-zA-Z]:/.test(rawName) || rawName.includes(':')) {
    throw new Error(`Unsafe archive entry (drive/colon path): ${rawName}`);
  }

  const slashNormalized = rawName.replace(/\\/g, '/');
  const isDirectory = slashNormalized.endsWith('/');
  const trimmed = isDirectory ? slashNormalized.replace(/\/+$/, '') : slashNormalized;

  if (!trimmed) {
    if (allowDirectory && isDirectory) {
      return { normalized: '', isDirectory: true };
    }
    throw new Error(`Unsafe archive entry (empty relative path): ${rawName}`);
  }

  const segments = trimmed.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') {
      throw new Error(`Unsafe archive entry (path traversal segment "${seg}"): ${rawName}`);
    }
    if (seg.includes(':')) {
      throw new Error(`Unsafe archive entry (colon in segment): ${rawName}`);
    }
    if (/[.\s]$/.test(seg)) {
      throw new Error(
        `Unsafe archive entry (trailing dot or whitespace in segment "${seg}"): ${rawName}`
      );
    }
    if (WINDOWS_RESERVED_DEVICE_REGEX.test(seg)) {
      throw new Error(
        `Unsafe archive entry (reserved Windows device name "${seg}"): ${rawName}`
      );
    }
  }

  const normalized = segments.join('/');
  const resolvedCheck = path.posix.normalize(`/${normalized}`);
  if (resolvedCheck !== `/${normalized}`) {
    throw new Error(`Unsafe archive entry (normalized mismatch): ${rawName}`);
  }

  if (!isDirectory && hasForbiddenExtension(normalized)) {
    throw new Error(`Forbidden binary or script file in extension archive: ${normalized}`);
  }

  return { normalized, isDirectory };
}

function assertSafeExtensionId(extId) {
  if (typeof extId !== 'string' || !SAFE_EXT_ID_REGEX.test(extId)) {
    throw new Error(`Invalid extension ID: ${String(extId)}`);
  }
  if (extId.includes('..') || extId.includes('/') || extId.includes('\\') || extId.includes(':')) {
    throw new Error(`Unsafe extension ID: ${extId}`);
  }
  return extId;
}

function assertPathInsideRoot(rootDir, candidatePath, label = 'path') {
  const absRoot = path.resolve(rootDir);
  const absCandidate = path.resolve(candidatePath);
  const rel = path.relative(absRoot, absCandidate);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path traversal blocked for ${label}: ${candidatePath}`);
  }
  return absCandidate;
}

// ---------------------------------------------------------------------------
// Pure Node ZIP Packer & Unpacker (Store=0 and Deflate=8)
// ---------------------------------------------------------------------------

function normalizeFilesMap(filesMap) {
  const entries = [];
  if (filesMap instanceof Map) {
    for (const [k, v] of filesMap.entries()) {
      entries.push([String(k), Buffer.isBuffer(v) ? v : Buffer.from(v)]);
    }
  } else if (filesMap && typeof filesMap === 'object') {
    for (const [k, v] of Object.entries(filesMap)) {
      entries.push([String(k), Buffer.isBuffer(v) ? v : Buffer.from(v)]);
    }
  } else {
    throw new Error('filesMap must be a Map or plain object');
  }
  return entries;
}

/**
 * Create a standard ZIP buffer (`.afext`) from a Map or object of relative paths to Buffer/string.
 * Supports Store (0) and Deflate (8). Sorted lexicographically for reproducible hashes.
 *
 * @param {Map<string, Buffer|string>|Record<string, Buffer|string>} filesMap
 * @param {{ compress?: boolean, compressionMode?: 'auto'|'store'|'deflate' }} [options]
 * @returns {Buffer}
 */
function createZipBuffer(filesMap, options = {}) {
  const { compress = true, compressionMode = compress ? 'auto' : 'store' } = options;
  const rawEntries = normalizeFilesMap(filesMap);

  const normalizedEntries = [];
  const seenLower = new Set();

  for (const [rawName, dataBuf] of rawEntries) {
    const { normalized, isDirectory } = validateArchiveEntryPath(rawName, {
      allowDirectory: false,
    });
    if (isDirectory) {
      throw new Error(`Directory entry not allowed in file map: ${rawName}`);
    }
    const lowerKey = normalized.toLowerCase();
    if (seenLower.has(lowerKey)) {
      throw new Error(`Duplicate archive entry path: ${normalized}`);
    }
    seenLower.add(lowerKey);
    normalizedEntries.push([normalized, dataBuf]);
  }

  normalizedEntries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [entryName, uncompressed] of normalizedEntries) {
    const nameBuf = Buffer.from(entryName, 'utf8');
    const crc = computeCrc32(uncompressed);

    let method = ZIP_METHOD_STORE;
    let payload = uncompressed;

    if (compressionMode === 'deflate') {
      method = ZIP_METHOD_DEFLATE;
      payload = zlib.deflateRawSync(uncompressed, { level: 6 });
    } else if (compressionMode === 'auto' && uncompressed.length > 0) {
      const deflated = zlib.deflateRawSync(uncompressed, { level: 6 });
      if (deflated.length < uncompressed.length) {
        method = ZIP_METHOD_DEFLATE;
        payload = deflated;
      }
    }

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(ZIP_LOCAL_FILE_HEADER_SIG, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(ZIP_FLAG_UTF8, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(ZIP_CENTRAL_DIR_HEADER_SIG, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(ZIP_FLAG_UTF8, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0, 14); // mod date
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    localParts.push(localHeader, nameBuf, payload);
    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(ZIP_EOCD_SIG, 0);
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // start disk
  eocd.writeUInt16LE(normalizedEntries.length, 8);
  eocd.writeUInt16LE(normalizedEntries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function findZipEocdOffset(zipBuf) {
  const minOffset = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minOffset; i -= 1) {
    if (zipBuf.readUInt32LE(i) === ZIP_EOCD_SIG) {
      const commentLen = zipBuf.readUInt16LE(i + 20);
      if (i + 22 + commentLen === zipBuf.length) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Parse and safely extract a ZIP archive into a Map<relPath, Buffer>.
 * Enforces Zip-Slip checks, forbidden binary extension blocks, Store/Deflate only,
 * CRC-32 integrity checks, and zip-bomb size limits.
 *
 * @param {Buffer|Uint8Array} archiveBuffer
 * @param {{ maxArchiveBytes?: number, maxUncompressedBytes?: number, maxEntries?: number }} [options]
 * @returns {Map<string, Buffer>}
 */
function parseZipBuffer(archiveBuffer, options = {}) {
  const {
    maxArchiveBytes = DEFAULT_MAX_ARCHIVE_BYTES,
    maxUncompressedBytes = DEFAULT_MAX_UNCOMPRESSED_BYTES,
    maxEntries = DEFAULT_MAX_ENTRIES,
  } = options;

  const zipBuf = Buffer.isBuffer(archiveBuffer)
    ? archiveBuffer
    : archiveBuffer instanceof Uint8Array
      ? Buffer.from(archiveBuffer)
      : null;

  if (!zipBuf || zipBuf.length < 22) {
    throw new Error('Invalid ZIP archive: buffer too small');
  }
  if (zipBuf.length > maxArchiveBytes) {
    throw new Error(`Archive exceeds maximum allowed size (${maxArchiveBytes} bytes)`);
  }

  const eocdOffset = findZipEocdOffset(zipBuf);
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP archive: End of Central Directory not found');
  }

  const diskNumber = zipBuf.readUInt16LE(eocdOffset + 4);
  const cdStartDisk = zipBuf.readUInt16LE(eocdOffset + 6);
  const entriesOnDisk = zipBuf.readUInt16LE(eocdOffset + 8);
  const entryCount = zipBuf.readUInt16LE(eocdOffset + 10);
  const centralDirSize = zipBuf.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  if (diskNumber !== 0 || cdStartDisk !== 0 || entriesOnDisk !== entryCount) {
    throw new Error('Invalid ZIP archive: multi-disk archives are not supported');
  }
  if (entryCount > maxEntries) {
    throw new Error(`Archive contains too many entries (${entryCount} > ${maxEntries})`);
  }
  if (centralDirOffset + centralDirSize > eocdOffset) {
    throw new Error('Invalid ZIP archive: Central Directory out of bounds');
  }

  const filesMap = new Map();
  const seenLower = new Set();
  let totalUncompressed = 0;
  let cursor = centralDirOffset;

  for (let idx = 0; idx < entryCount; idx += 1) {
    if (cursor + 46 > centralDirOffset + centralDirSize) {
      throw new Error('Invalid ZIP archive: truncated Central Directory header');
    }
    const sig = zipBuf.readUInt32LE(cursor);
    if (sig !== ZIP_CENTRAL_DIR_HEADER_SIG) {
      throw new Error('Invalid ZIP archive: bad Central Directory signature');
    }

    const method = zipBuf.readUInt16LE(cursor + 10);
    const expectedCrc = zipBuf.readUInt32LE(cursor + 16);
    const compressedSize = zipBuf.readUInt32LE(cursor + 20);
    const uncompressedSize = zipBuf.readUInt32LE(cursor + 24);
    const nameLen = zipBuf.readUInt16LE(cursor + 28);
    const extraLen = zipBuf.readUInt16LE(cursor + 30);
    const commentLen = zipBuf.readUInt16LE(cursor + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(cursor + 42);

    const headerEnd = cursor + 46 + nameLen + extraLen + commentLen;
    if (headerEnd > centralDirOffset + centralDirSize) {
      throw new Error('Invalid ZIP archive: Central Directory entry out of bounds');
    }

    const rawName = zipBuf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    cursor = headerEnd;

    // Validate entry path even for directories to stop Zip-Slip directory entries
    const { normalized, isDirectory } = validateArchiveEntryPath(rawName, {
      allowDirectory: true,
    });
    if (isDirectory) {
      continue;
    }

    const lowerKey = normalized.toLowerCase();
    if (seenLower.has(lowerKey)) {
      throw new Error(`Invalid ZIP archive: duplicate entry "${normalized}"`);
    }
    seenLower.add(lowerKey);

    if (method !== ZIP_METHOD_STORE && method !== ZIP_METHOD_DEFLATE) {
      throw new Error(`Unsupported ZIP compression method (${method}) for "${normalized}"`);
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > maxUncompressedBytes) {
      throw new Error(`Archive exceeds maximum uncompressed size (${maxUncompressedBytes} bytes)`);
    }

    if (localHeaderOffset + 30 > centralDirOffset) {
      throw new Error(`Invalid ZIP archive: local header out of bounds for "${normalized}"`);
    }
    if (zipBuf.readUInt32LE(localHeaderOffset) !== ZIP_LOCAL_FILE_HEADER_SIG) {
      throw new Error(`Invalid ZIP archive: bad local file signature for "${normalized}"`);
    }

    const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const localNameEnd = localHeaderOffset + 30 + localNameLen;
    if (localNameEnd > centralDirOffset) {
      throw new Error(`Invalid ZIP archive: local filename out of bounds for "${normalized}"`);
    }
    const localRawName = zipBuf.subarray(localHeaderOffset + 30, localNameEnd).toString('utf8');
    if (localRawName !== rawName) {
      throw new Error(
        `Invalid ZIP archive: local header filename mismatch for "${normalized}"`
      );
    }
    const dataStart = localNameEnd + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > centralDirOffset) {
      throw new Error(`Invalid ZIP archive: entry payload out of bounds for "${normalized}"`);
    }

    const compressedSlice = zipBuf.subarray(dataStart, dataEnd);
    let contentBuf;

    if (method === ZIP_METHOD_STORE) {
      contentBuf = Buffer.from(compressedSlice);
    } else {
      const remainingBudget = Math.max(0, maxUncompressedBytes - (totalUncompressed - uncompressedSize));
      contentBuf = zlib.inflateRawSync(compressedSlice, {
        maxOutputLength: Math.min(uncompressedSize + 1024, remainingBudget),
      });
    }

    if (contentBuf.length !== uncompressedSize) {
      throw new Error(`Corrupt ZIP entry "${normalized}": uncompressed size mismatch`);
    }

    const actualCrc = computeCrc32(contentBuf);
    if (actualCrc !== expectedCrc) {
      throw new Error(`Corrupt ZIP entry "${normalized}": CRC-32 checksum mismatch`);
    }

    filesMap.set(normalized, contentBuf);
  }

  return filesMap;
}

// ---------------------------------------------------------------------------
// Static Security Scanner
// ---------------------------------------------------------------------------

const STATIC_SECURITY_RULES = [
  {
    id: 'no-eval',
    pattern: /\beval\s*\(|\b(?:globalThis|window|self)\.eval\b|\b(?:globalThis|window|self)\s*\[\s*['"`]eval['"`]\s*\]/,
    message: 'Forbidden dynamic code execution via eval()',
  },
  {
    id: 'no-new-function',
    pattern: /\bnew\s+Function\b|\bFunction\s*\(/,
    message: 'Forbidden dynamic code execution via Function constructor',
  },
  {
    id: 'no-child-process',
    pattern: /\brequire\s*\(\s*['"`](?:node:)?child_process['"`]\s*\)|\bfrom\s+['"`](?:node:)?child_process['"`]|\bimport\s*\(\s*['"`](?:node:)?child_process['"`]\s*\)/,
    message: 'Forbidden child_process module access',
  },
  {
    id: 'no-fs',
    pattern: /\brequire\s*\(\s*['"`](?:node:)?fs(?:\/promises)?['"`]\s*\)|\bfrom\s+['"`](?:node:)?fs(?:\/promises)?['"`]|\bimport\s*\(\s*['"`](?:node:)?fs(?:\/promises)?['"`]\s*\)/,
    message: 'Forbidden direct fs module access',
  },
  {
    id: 'no-native-node-addon',
    pattern: /['"`][^'"`\r\n]*\.node['"`]|\bprocess\.dlopen\b/i,
    message: 'Forbidden native .node binary addon reference',
  },
];

/**
 * Scan extension bundle files for static security violations.
 *
 * @param {Map<string, Buffer|string>|Record<string, Buffer|string>} filesMap
 * @returns {{ safe: boolean, violations: string[] }}
 */
function scanExtensionBundleSecurity(filesMap) {
  const violations = [];
  const entries = normalizeFilesMap(filesMap);

  for (const [relPath, contentBuf] of entries) {
    const normalized = String(relPath).replace(/\\/g, '/');
    if (hasForbiddenExtension(normalized)) {
      violations.push(`[${normalized}] Forbidden binary or script file`);
      continue;
    }

    const cleanedPath = stripTrailingDotsAndSpaces(normalized);
    const ext = path.posix.extname(cleanedPath).toLowerCase();
    if (!SCANNABLE_CODE_EXTENSIONS.has(ext)) {
      continue;
    }

    const source = contentBuf.toString('utf8');
    for (const rule of STATIC_SECURITY_RULES) {
      if (rule.pattern.test(source)) {
        violations.push(`[${normalized}] ${rule.id}: ${rule.message}`);
      }
    }
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

// ---------------------------------------------------------------------------
// Hashing & Ed25519 Signature Verification
// ---------------------------------------------------------------------------

function computeSha256Hex(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function timingSafeHexEquals(hexA, hexB) {
  const a = String(hexA || '').trim().toLowerCase();
  const b = String(hexB || '').trim().toLowerCase();
  if (!SHA256_HEX_REGEX.test(a) || !SHA256_HEX_REGEX.test(b)) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function signBufferEd25519(buffer, privateKeyPem) {
  if (!privateKeyPem) {
    throw new Error('Ed25519 private key PEM is required for signing');
  }
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const sigBuf = crypto.sign(null, buf, privateKeyPem);
  return sigBuf.toString('base64');
}

function verifyBufferEd25519(buffer, signatureBase64, publicKeyPem) {
  if (!signatureBase64 || typeof signatureBase64 !== 'string' || !publicKeyPem) {
    return false;
  }
  const trimmed = signatureBase64.trim();
  if (!trimmed) return false;
  try {
    const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    const sigBuf = Buffer.from(trimmed, 'base64');
    if (sigBuf.length !== 64) {
      return false;
    }
    return crypto.verify(null, buf, publicKeyPem, sigBuf);
  } catch {
    return false;
  }
}

function normalizeTrustedPublicKeys(trustedPublicKeys) {
  if (!trustedPublicKeys) {
    return [OFFICIAL_ED25519_PUBLIC_KEY_PEM];
  }
  if (typeof trustedPublicKeys === 'string') {
    return [trustedPublicKeys];
  }
  if (Array.isArray(trustedPublicKeys)) {
    const filtered = trustedPublicKeys.filter((k) => typeof k === 'string' && k.trim());
    return filtered.length > 0 ? filtered : [OFFICIAL_ED25519_PUBLIC_KEY_PEM];
  }
  if (typeof trustedPublicKeys === 'object') {
    const vals = Object.values(trustedPublicKeys).filter((k) => typeof k === 'string' && k.trim());
    return vals.length > 0 ? vals : [OFFICIAL_ED25519_PUBLIC_KEY_PEM];
  }
  return [OFFICIAL_ED25519_PUBLIC_KEY_PEM];
}

// ---------------------------------------------------------------------------
// Manifest Validation & Directory Collection
// ---------------------------------------------------------------------------

function normalizeEntryRelativePath(rawEntry) {
  const entry = typeof rawEntry === 'string' && rawEntry.trim() ? rawEntry.trim() : './entry.mjs';
  const stripped = entry.replace(/^\.\//, '');
  const { normalized, isDirectory } = validateArchiveEntryPath(stripped, {
    allowDirectory: false,
  });
  if (isDirectory) {
    throw new Error(`Invalid manifest.entry (must be a file): ${rawEntry}`);
  }
  return normalized;
}

/**
 * Validate SDK v1 manifest.json strictly (including sdkApiVersion === 1 & ID regex).
 *
 * @param {object} manifest
 * @returns {{ valid: boolean, errors: string[], entryPath: string | null }}
 */
function validateExtensionManifest(manifest) {
  const errors = [];
  let entryPath = null;

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { valid: false, errors: ['manifest.json must be a JSON object'], entryPath: null };
  }

  if (!VALID_EXTENSION_TYPES.has(manifest.type)) {
    errors.push('manifest.type must be "device" or "feature"');
  }

  if (typeof manifest.id !== 'string' || !SAFE_EXT_ID_REGEX.test(manifest.id)) {
    errors.push('manifest.id must be a safe lowercase alphanumeric/hyphen ID');
  } else if (manifest.type === 'device' && !DEVICE_ID_REGEX.test(manifest.id)) {
    errors.push('device manifest.id must match ^[a-z0-9]+-(keyboard|mouse|pad|other)$');
  } else if (manifest.type === 'feature' && !FEATURE_ID_REGEX.test(manifest.id)) {
    errors.push('feature manifest.id must match ^[a-z0-9][a-z0-9-]{2,48}$');
  }

  if (typeof manifest.name !== 'string' || !manifest.name.trim()) {
    errors.push('manifest.name must be a non-empty string');
  }

  if (typeof manifest.version !== 'string' || !SEMVER_REGEX.test(manifest.version.trim())) {
    errors.push('manifest.version must be a valid SemVer string (e.g. "1.0.0")');
  }

  if (manifest.sdkApiVersion !== 1) {
    errors.push(`manifest.sdkApiVersion must be 1 (received: ${String(manifest.sdkApiVersion)})`);
  }

  try {
    entryPath = normalizeEntryRelativePath(manifest.entry);
  } catch (err) {
    errors.push(err.message);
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
    if (manifest.hidFilters !== undefined && !Array.isArray(manifest.hidFilters)) {
      errors.push('device manifest.hidFilters must be an array');
    }
    if (manifest.nativeHidFilters !== undefined && !Array.isArray(manifest.nativeHidFilters)) {
      errors.push('device manifest.nativeHidFilters must be an array');
    }
    if (manifest.companionFilters !== undefined && !Array.isArray(manifest.companionFilters)) {
      errors.push('device manifest.companionFilters must be an array');
    }
  }

  if (manifest.permissions !== undefined && !Array.isArray(manifest.permissions)) {
    errors.push('manifest.permissions must be an array');
  }

  return {
    valid: errors.length === 0,
    errors,
    entryPath,
  };
}

function collectDirectoryFiles(srcDir) {
  const absRoot = path.resolve(srcDir);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    throw new Error(`Extension source directory does not exist: ${srcDir}`);
  }
  const realRoot = fs.realpathSync(absRoot);
  const filesMap = new Map();

  function walk(currentDir, relPrefix) {
    const dirEntries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const dirent of dirEntries) {
      if (
        dirent.name === '.git' ||
        dirent.name.toLowerCase() === INSTALL_META_FILENAME ||
        dirent.name === '.DS_Store'
      ) {
        continue;
      }
      const absPath = path.join(currentDir, dirent.name);
      const relPosix = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;

      const lstat = fs.lstatSync(absPath);
      if (lstat.isSymbolicLink()) {
        const realTarget = fs.realpathSync(absPath);
        assertPathInsideRoot(realRoot, realTarget, `symlink "${relPosix}"`);
      }

      const stat = fs.statSync(absPath);
      if (stat.isDirectory()) {
        validateArchiveEntryPath(`${relPosix}/`, { allowDirectory: true });
        walk(absPath, relPosix);
      } else if (stat.isFile()) {
        const { normalized } = validateArchiveEntryPath(relPosix, { allowDirectory: false });
        filesMap.set(normalized, fs.readFileSync(absPath));
      }
    }
  }

  walk(absRoot, '');
  return filesMap;
}

function parseAndValidateBundleFiles(filesMap) {
  const manifestBuf = filesMap.get('manifest.json');
  if (!manifestBuf) {
    throw new Error('Extension package is missing required manifest.json');
  }

  let manifest;
  try {
    manifest = JSON.parse(manifestBuf.toString('utf8'));
  } catch (err) {
    throw new Error(`Invalid manifest.json JSON syntax: ${err.message}`);
  }

  const validation = validateExtensionManifest(manifest);
  if (!validation.valid) {
    throw new Error(`Invalid extension manifest: ${validation.errors.join('; ')}`);
  }

  if (!filesMap.has(validation.entryPath)) {
    throw new Error(`Extension manifest entry file not found in package: ${validation.entryPath}`);
  }

  const security = scanExtensionBundleSecurity(filesMap);
  if (!security.safe) {
    throw new Error(`Extension failed static security scan: ${security.violations.join('; ')}`);
  }

  return {
    manifest,
    entryPath: validation.entryPath,
  };
}

// ---------------------------------------------------------------------------
// Pack Extension Directory to `.afext`
// ---------------------------------------------------------------------------

/**
 * Pack an extension directory into a `.afext` ZIP archive, optionally signing with Ed25519.
 *
 * @param {string} srcDir
 * @param {string} [outAfextPath]
 * @param {{ privateKeyPem?: string | crypto.KeyObject, compress?: boolean, compressionMode?: 'auto'|'store'|'deflate' }} [options]
 * @returns {{ outPath: string, id: string, version: string, sizeBytes: number, sha256: string, signature: string | null }}
 */
function packExtensionDirectory(srcDir, outAfextPath, options = {}) {
  const { privateKeyPem = null, compress = true, compressionMode } = options;

  const filesMap = collectDirectoryFiles(srcDir);
  const { manifest } = parseAndValidateBundleFiles(filesMap);

  const zipBuffer = createZipBuffer(filesMap, {
    compress,
    ...(compressionMode ? { compressionMode } : {}),
  });

  const resolvedOutPath = outAfextPath
    ? path.resolve(outAfextPath)
    : path.resolve(path.dirname(path.resolve(srcDir)), `${manifest.id}-${manifest.version}.afext`);

  fs.mkdirSync(path.dirname(resolvedOutPath), { recursive: true });
  fs.writeFileSync(resolvedOutPath, zipBuffer);

  const sha256 = computeSha256Hex(zipBuffer);
  const signature = privateKeyPem ? signBufferEd25519(zipBuffer, privateKeyPem) : null;

  return {
    outPath: resolvedOutPath,
    id: manifest.id,
    version: manifest.version,
    sizeBytes: zipBuffer.length,
    sha256,
    signature,
  };
}

// ---------------------------------------------------------------------------
// Remote Extension URL Validation (SSRF Guard) & Safe Fetch Helpers
// ---------------------------------------------------------------------------

function expandIpv6Groups(rawIpv6) {
  if (typeof rawIpv6 !== 'string' || !rawIpv6 || rawIpv6.includes('%')) {
    return null;
  }
  const lower = rawIpv6.toLowerCase();
  if (!net.isIPv6(lower)) {
    return null;
  }

  let normalized = lower;
  if (normalized.includes('.')) {
    const lastColon = normalized.lastIndexOf(':');
    if (lastColon < 0) return null;
    const ipv4Part = normalized.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split('.').map((n) => Number(n));
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${normalized.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = normalized.split('::');
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];

  let groups;
  if (halves.length === 1) {
    if (left.length !== 8) return null;
    groups = left;
  } else {
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...new Array(missing).fill('0'), ...right];
  }

  if (groups.length !== 8) return null;
  const nums = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    nums.push(parseInt(g, 16));
  }
  return nums;
}

function isBlockedIpv4(ipv4) {
  const parts = ipv4.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8 unspecified
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF protocol / TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast / reserved / broadcast
  return false;
}

function isBlockedIpv6(ipv6) {
  const g = expandIpv6Groups(ipv6);
  if (!g) return true;
  const allZeroPrefix5 = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
  // Unspecified :: and loopback ::1
  if (allZeroPrefix5 && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
  // IPv4-mapped ::ffff:0:0/96
  if (allZeroPrefix5 && g[5] === 0xffff) return true;
  // IPv4-compatible ::/96
  if (allZeroPrefix5 && g[5] === 0) return true;
  // IPv4-translated ::ffff:0:0:0/96
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0xffff && g[5] === 0) {
    return true;
  }
  // NAT64 prefixes 64:ff9b::/96 and 64:ff9b:1::/48
  if (g[0] === 0x0064 && g[1] === 0xff9b && (g[2] === 0 || g[2] === 1)) return true;
  // Discard prefix 100::/64
  if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
  // Unique local private fc00::/7
  if ((g[0] & 0xfe00) === 0xfc00) return true;
  // Link-local fe80::/10
  if ((g[0] & 0xffc0) === 0xfe80) return true;
  // Deprecated site-local fec0::/10
  if ((g[0] & 0xffc0) === 0xfec0) return true;
  // Multicast ff00::/8
  if ((g[0] & 0xff00) === 0xff00) return true;
  // Documentation 2001:db8::/32
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
  return false;
}

/**
 * Validate a remote extension registry or `.afext` download URL with strict SSRF defenses.
 *
 * Rules:
 *   - Only `https:` is allowed for remote hosts.
 *   - `http:` is permitted ONLY when `allowLocalhost` is true AND host is exact canonical
 *     `127.0.0.1`, `localhost`, or `[::1]`.
 *   - Strictly blocks `file:`, `javascript:`, `data:`, `ftp:`, plaintext public `http:`,
 *     obfuscated IP encodings (octal/decimal/hex/shorthand), IPv4-mapped IPv6 (`[::ffff:...]`),
 *     embedded credentials, and private/link-local/reserved IP ranges (10.x, 172.16-31.x,
 *     192.168.x, 169.254.x, 0.0.0.0, fc00::/7, fe80::/10, etc.).
 *
 * @param {string} rawUrl
 * @param {{ allowLocalhost?: boolean }} [options]
 * @returns {{ valid: true, url: string, parsed: URL, isLocalhost: boolean }}
 */
function validateRemoteExtensionUrl(rawUrl, { allowLocalhost = true } = {}) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('Invalid remote extension URL: URL must be a non-empty string');
  }

  const trimmed = rawUrl.trim();
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) {
    throw new Error('Invalid remote extension URL: control characters or whitespace are not allowed');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid remote extension URL format: ${trimmed}`);
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'https:' && protocol !== 'http:') {
    throw new Error(`Unsupported remote extension URL protocol: ${protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error('Remote extension URL must not contain embedded credentials');
  }

  const rawAuthorityMatch = /^https?:\/\/([^/?#]+)/i.exec(trimmed);
  if (!rawAuthorityMatch) {
    throw new Error(`Invalid remote extension URL authority: ${trimmed}`);
  }
  const rawAuthority = rawAuthorityMatch[1];
  if (rawAuthority.includes('\\') || rawAuthority.includes('@')) {
    throw new Error(`Unsafe characters in remote extension URL authority: ${trimmed}`);
  }

  let rawHost;
  if (rawAuthority.startsWith('[')) {
    const v6Match = /^(\[[^\]]+\])(?::(\d*))?$/.exec(rawAuthority);
    if (!v6Match) {
      throw new Error(`Invalid IPv6 host in remote extension URL: ${trimmed}`);
    }
    rawHost = v6Match[1];
  } else {
    const hostMatch = /^([^:]+)(?::(\d*))?$/.exec(rawAuthority);
    if (!hostMatch) {
      throw new Error(`Invalid host in remote extension URL: ${trimmed}`);
    }
    rawHost = hostMatch[1];
  }

  if (parsed.port === '0') {
    throw new Error(`Invalid port 0 in remote extension URL: ${trimmed}`);
  }

  const rawHostLower = rawHost.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new Error(`Missing hostname in remote extension URL: ${trimmed}`);
  }

  const isCanonicalLocalhost =
    (rawHostLower === 'localhost' && hostname === 'localhost') ||
    (rawHostLower === '127.0.0.1' && hostname === '127.0.0.1') ||
    (rawHostLower === '[::1]' && hostname === '[::1]');

  if (net.isIPv4(hostname)) {
    // Reject octal (0177.0.0.1), integer (2130706433), hex (0x7f000001), or shorthand (127.1)
    if (rawHostLower !== hostname) {
      throw new Error(`Obfuscated or non-canonical IPv4 address is blocked: ${rawHost}`);
    }
    if (isCanonicalLocalhost) {
      if (!allowLocalhost) {
        throw new Error(`Localhost URL is blocked when allowLocalhost is false: ${trimmed}`);
      }
    } else if (isBlockedIpv4(hostname)) {
      throw new Error(`Private, loopback, or link-local IPv4 address is blocked: ${hostname}`);
    }
  } else if (hostname.startsWith('[') && hostname.endsWith(']')) {
    const ipv6 = hostname.slice(1, -1);
    if (isCanonicalLocalhost) {
      if (!allowLocalhost) {
        throw new Error(`Localhost URL is blocked when allowLocalhost is false: ${trimmed}`);
      }
    } else if (isBlockedIpv6(ipv6)) {
      throw new Error(`Private, loopback, IPv4-mapped, or reserved IPv6 address is blocked: ${hostname}`);
    }
  } else {
    if (isCanonicalLocalhost) {
      if (!allowLocalhost) {
        throw new Error(`Localhost URL is blocked when allowLocalhost is false: ${trimmed}`);
      }
    } else {
      if (
        hostname === 'localhost.' ||
        hostname.endsWith('.localhost') ||
        hostname.endsWith('.localhost.')
      ) {
        throw new Error(`Localhost alias or subdomain is blocked: ${hostname}`);
      }
      if (/^0x[0-9a-f]+$/i.test(rawHostLower) || /^\d+$/.test(rawHostLower)) {
        throw new Error(`Obfuscated numeric hostname is blocked: ${rawHost}`);
      }
    }
  }

  if (protocol === 'http:' && !(allowLocalhost && isCanonicalLocalhost)) {
    throw new Error(`Plaintext HTTP is not allowed for remote extension URL (HTTPS required): ${trimmed}`);
  }

  return {
    valid: true,
    url: parsed.toString(),
    parsed,
    isLocalhost: isCanonicalLocalhost,
  };
}

function getResponseHeader(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === 'function') {
    return headers.get(name);
  }
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (String(k).toLowerCase() === target) {
      return v == null ? null : String(v);
    }
  }
  return null;
}

function cancelResponseBodyQuietly(response) {
  try {
    if (response && response.body && typeof response.body.cancel === 'function') {
      const maybePromise = response.body.cancel();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    }
  } catch {
    // Ignore stream cancellation error
  }
}

async function readResponseBufferWithLimit(response, maxBytes, controller) {
  const contentLengthHeader = getResponseHeader(response.headers, 'content-length');
  if (contentLengthHeader !== null && contentLengthHeader !== '') {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      cancelResponseBodyQuietly(response);
      if (controller && !controller.signal.aborted) {
        controller.abort();
      }
      throw new Error(
        `Remote response Content-Length (${declaredLength} bytes) exceeds maximum allowed size (${maxBytes} bytes)`
      );
    }
  }

  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const chunkBuf = Buffer.isBuffer(value)
          ? value
          : Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        totalBytes += chunkBuf.length;
        if (totalBytes > maxBytes) {
          try {
            await reader.cancel();
          } catch {
            // Ignore cancel error
          }
          if (controller && !controller.signal.aborted) {
            controller.abort();
          }
          throw new Error(`Remote response body exceeds maximum allowed size (${maxBytes} bytes)`);
        }
        chunks.push(chunkBuf);
      }
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // Ignore releaseLock error
      }
    }
    return Buffer.concat(chunks, totalBytes);
  }

  if (response.body && typeof response.body[Symbol.asyncIterator] === 'function') {
    const chunks = [];
    let totalBytes = 0;
    for await (const chunk of response.body) {
      if (!chunk) continue;
      const chunkBuf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += chunkBuf.length;
      if (totalBytes > maxBytes) {
        cancelResponseBodyQuietly(response);
        if (controller && !controller.signal.aborted) {
          controller.abort();
        }
        throw new Error(`Remote response body exceeds maximum allowed size (${maxBytes} bytes)`);
      }
      chunks.push(chunkBuf);
    }
    return Buffer.concat(chunks, totalBytes);
  }

  if (typeof response.arrayBuffer === 'function') {
    const ab = await response.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length > maxBytes) {
      throw new Error(`Remote response body exceeds maximum allowed size (${maxBytes} bytes)`);
    }
    return buf;
  }

  if (typeof response.text === 'function') {
    const text = await response.text();
    const buf = Buffer.from(text, 'utf8');
    if (buf.length > maxBytes) {
      throw new Error(`Remote response body exceeds maximum allowed size (${maxBytes} bytes)`);
    }
    return buf;
  }

  throw new Error('Unsupported fetch response object: unable to read body');
}

async function fetchBufferWithGuards(rawUrl, options = {}) {
  const {
    allowLocalhost = true,
    timeoutMs = DEFAULT_REGISTRY_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_REGISTRY_BYTES,
    maxRedirects = DEFAULT_MAX_REDIRECTS,
    headers = {},
    fetchImpl = globalThis.fetch,
  } = options;

  if (typeof fetchImpl !== 'function') {
    throw new Error('No fetch implementation available for remote extension request');
  }

  let current = validateRemoteExtensionUrl(rawUrl, { allowLocalhost });
  const initialProtocol = current.parsed.protocol;

  const controller = new AbortController();
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const timeoutErr = new Error(`Remote request timed out after ${timeoutMs}ms`);
      try {
        controller.abort(timeoutErr);
      } catch {
        // Ignore abort error
      }
      reject(timeoutErr);
    }, timeoutMs);
  });

  const execute = async () => {
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const response = await fetchImpl(current.url, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers,
      });

      if (!response || typeof response !== 'object') {
        throw new Error('Remote fetch returned an invalid response');
      }

      // Guard against mock or non-standard fetch implementations that auto-followed redirects
      if (typeof response.url === 'string' && response.url.trim() && response.url !== current.url) {
        const finalCheck = validateRemoteExtensionUrl(response.url, { allowLocalhost });
        if (initialProtocol === 'https:' && finalCheck.parsed.protocol !== 'https:') {
          cancelResponseBodyQuietly(response);
          throw new Error(`HTTPS to HTTP protocol downgrade blocked on redirect: ${response.url}`);
        }
        current = finalCheck;
      }

      const status = typeof response.status === 'number' ? response.status : (response.ok ? 200 : 500);
      if (REDIRECT_STATUS_CODES.has(status)) {
        const location = getResponseHeader(response.headers, 'location');
        cancelResponseBodyQuietly(response);
        if (!location) {
          throw new Error(`Redirect response (HTTP ${status}) is missing Location header`);
        }
        if (hop === maxRedirects) {
          throw new Error(`Too many redirects (exceeded limit of ${maxRedirects})`);
        }
        let nextRawUrl;
        try {
          nextRawUrl = new URL(location, current.url).toString();
        } catch {
          throw new Error(`Invalid redirect Location URL: ${location}`);
        }
        const nextValidated = validateRemoteExtensionUrl(nextRawUrl, { allowLocalhost });
        if (initialProtocol === 'https:' && nextValidated.parsed.protocol !== 'https:') {
          throw new Error(`HTTPS to HTTP protocol downgrade blocked on redirect: ${nextRawUrl}`);
        }
        current = nextValidated;
        continue;
      }

      const isOk = typeof response.ok === 'boolean' ? response.ok : (status >= 200 && status < 300);
      if (!isOk) {
        cancelResponseBodyQuietly(response);
        throw new Error(`Remote request failed with HTTP ${status}`);
      }

      const buffer = await readResponseBufferWithLimit(response, maxBytes, controller);
      return {
        url: current.url,
        buffer,
      };
    }

    throw new Error(`Too many redirects (exceeded limit of ${maxRedirects})`);
  };

  const execPromise = execute();
  execPromise.catch(() => {});

  try {
    return await Promise.race([execPromise, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function createElectronManualRedirectFetch(electronNet, fallbackFetch = globalThis.fetch) {
  if (!electronNet || typeof electronNet.request !== 'function') {
    return fallbackFetch;
  }

  return function electronManualRedirectFetch(rawUrl, init = {}) {
    return new Promise((resolve, reject) => {
      const signal = init?.signal || null;
      if (signal && signal.aborted) {
        return reject(signal.reason || new Error('Request aborted'));
      }

      let req;
      let settled = false;
      let streamClosed = false;
      let onAbort = null;
      let streamController = null;

      const cleanupAbort = () => {
        if (signal && onAbort && typeof signal.removeEventListener === 'function') {
          signal.removeEventListener('abort', onAbort);
          onAbort = null;
        }
      };

      const rejectOnce = (err) => {
        if (settled) return;
        settled = true;
        cleanupAbort();
        reject(err);
      };

      const resolveOnce = (resp, keepAbortForStream = false) => {
        if (settled) return;
        settled = true;
        if (!keepAbortForStream) cleanupAbort();
        resolve(resp);
      };

      const toHeaders = (rawHeaders) => {
        const headers = new Headers();
        if (rawHeaders && typeof rawHeaders === 'object') {
          for (const [k, v] of Object.entries(rawHeaders)) {
            if (v !== undefined && v !== null) {
              headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
            }
          }
        }
        return headers;
      };

      try {
        req = electronNet.request({
          url: rawUrl,
          method: init?.method || 'GET',
          redirect: 'manual',
        });
      } catch (err) {
        return rejectOnce(err);
      }

      if (init?.headers && typeof init.headers === 'object') {
        const entries =
          typeof init.headers.entries === 'function'
            ? Array.from(init.headers.entries())
            : Object.entries(init.headers);
        for (const [k, v] of entries) {
          if (v !== undefined && v !== null) {
            try {
              req.setHeader(k, String(v));
            } catch {
              // Ignore forbidden/invalid header
            }
          }
        }
      }

      if (signal && typeof signal.addEventListener === 'function') {
        onAbort = () => {
          const reason = signal.reason || new Error('Request aborted');
          try {
            req.abort();
          } catch {
            // Ignore abort error
          }
          if (!settled) {
            rejectOnce(reason);
          } else if (!streamClosed) {
            streamClosed = true;
            cleanupAbort();
            try {
              streamController?.error(reason);
            } catch {
              // Already closed or cancelled
            }
          }
        };
        signal.addEventListener('abort', onAbort, { once: true });
      }

      req.on('redirect', (statusCode, _method, redirectUrl, responseHeaders) => {
        const headers = toHeaders(responseHeaders);
        if (redirectUrl) {
          headers.set('location', String(redirectUrl));
        }
        resolveOnce(
          {
            ok: false,
            status: typeof statusCode === 'number' ? statusCode : 302,
            url: rawUrl,
            headers,
            body: null,
          },
          false
        );
        try {
          req.abort();
        } catch {
          // Ignore abort after returning redirect hop
        }
      });

      req.on('response', (res) => {
        const headers = toHeaders(res.headers);
        const status = typeof res.statusCode === 'number' ? res.statusCode : 200;
        const body = new ReadableStream({
          start(controller) {
            streamController = controller;
            res.on('data', (chunk) => {
              if (streamClosed) return;
              try {
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                controller.enqueue(new Uint8Array(buf));
              } catch {
                streamClosed = true;
                cleanupAbort();
              }
            });
            res.on('end', () => {
              if (streamClosed) return;
              streamClosed = true;
              cleanupAbort();
              try {
                controller.close();
              } catch {
                // Already closed or cancelled
              }
            });
            res.on('error', (err) => {
              if (streamClosed) return;
              streamClosed = true;
              cleanupAbort();
              try {
                controller.error(err);
              } catch {
                // Already closed or cancelled
              }
            });
            res.on('aborted', () => {
              if (streamClosed) return;
              streamClosed = true;
              cleanupAbort();
              try {
                controller.error(new Error('Remote response aborted'));
              } catch {
                // Already closed or cancelled
              }
            });
          },
          cancel() {
            streamClosed = true;
            cleanupAbort();
            try {
              req.abort();
            } catch {
              // Ignore abort on stream cancel
            }
          },
        });
        resolveOnce(
          {
            ok: status >= 200 && status < 300,
            status,
            url: rawUrl,
            headers,
            body,
          },
          true
        );
      });

      req.on('error', (err) => {
        if (!settled) {
          rejectOnce(err);
        } else if (!streamClosed) {
          streamClosed = true;
          cleanupAbort();
          try {
            streamController?.error(err);
          } catch {
            // Already closed or cancelled
          }
        }
      });

      req.end();
    });
  };
}

function sanitizeStringArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim());
}

function sanitizeObjectArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
}

function sanitizeRegistryExtensionItem(item, baseUrl) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }

  const rawId = typeof item.id === 'string' ? item.id.trim() : '';
  const rawType = typeof item.type === 'string' ? item.type.trim() : '';
  const rawVersion = typeof item.version === 'string' ? item.version.trim().replace(/^v/i, '') : '';

  if (!rawId || !SAFE_EXT_ID_REGEX.test(rawId)) {
    return null;
  }
  if (!VALID_EXTENSION_TYPES.has(rawType)) {
    return null;
  }
  if (!rawVersion || !SEMVER_REGEX.test(rawVersion)) {
    return null;
  }

  const resolveOptionalUrl = (val) => {
    if (typeof val !== 'string' || !val.trim()) return null;
    const trimmed = val.trim();
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      return trimmed;
    }
    if (baseUrl) {
      try {
        return new URL(trimmed, baseUrl).toString();
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  };

  const downloadUrl = resolveOptionalUrl(item.downloadUrl);
  const mirrorUrl = resolveOptionalUrl(item.mirrorUrl);

  const rawSig =
    typeof item.signature === 'string' && item.signature.trim()
      ? item.signature.trim()
      : typeof item.signatureBase64 === 'string' && item.signatureBase64.trim()
        ? item.signatureBase64.trim()
        : null;

  const clean = {
    id: rawId,
    type: rawType,
    name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : rawId,
    version: rawVersion,
    sdkApiVersion: typeof item.sdkApiVersion === 'number' ? item.sdkApiVersion : 1,
    entry: typeof item.entry === 'string' && item.entry.trim() ? item.entry.trim() : './entry.mjs',
    provides: sanitizeStringArray(item.provides),
    requires: sanitizeStringArray(item.requires),
    permissions: sanitizeStringArray(item.permissions),
    vidPidHints: sanitizeObjectArray(item.vidPidHints),
    hidFilters: sanitizeObjectArray(item.hidFilters),
    nativeHidFilters: sanitizeObjectArray(item.nativeHidFilters),
  };

  if (typeof item.vendor === 'string' && item.vendor.trim()) clean.vendor = item.vendor.trim();
  if (typeof item.vendorLabel === 'string' && item.vendorLabel.trim()) {
    clean.vendorLabel = item.vendorLabel.trim();
  }
  if (typeof item.category === 'string' && item.category.trim()) clean.category = item.category.trim();
  if (typeof item.minHubVersion === 'string' && item.minHubVersion.trim()) {
    clean.minHubVersion = item.minHubVersion.trim();
  }
  if (typeof item.description === 'string' && item.description.trim()) {
    clean.description = item.description.trim();
  }
  if (typeof item.sizeLabel === 'string' && item.sizeLabel.trim()) clean.sizeLabel = item.sizeLabel.trim();
  if (typeof item.sizeBytes === 'number' && Number.isFinite(item.sizeBytes) && item.sizeBytes >= 0) {
    clean.sizeBytes = item.sizeBytes;
  }
  if (typeof item.sha256 === 'string' && item.sha256.trim()) {
    clean.sha256 = item.sha256.trim().toLowerCase();
  }
  if (rawSig) {
    clean.signature = rawSig;
    clean.signatureBase64 = rawSig;
  }
  if (downloadUrl) {
    clean.downloadUrl = downloadUrl;
  }
  if (mirrorUrl) {
    clean.mirrorUrl = mirrorUrl;
  }
  if (typeof item.verified === 'boolean') clean.verified = item.verified;
  if (typeof item.unsigned === 'boolean') clean.unsigned = item.unsigned;
  if (typeof item.updatedAt === 'string' && item.updatedAt.trim()) clean.updatedAt = item.updatedAt.trim();
  if (typeof item.author === 'string' && item.author.trim()) clean.author = item.author.trim();
  if (typeof item.license === 'string' && item.license.trim()) clean.license = item.license.trim();
  if (typeof item.defaultInstalled === 'boolean') clean.defaultInstalled = item.defaultInstalled;

  return clean;
}

/**
 * Fetch and validate a remote `registry.json` extension catalog.
 *
 * @param {string} registryUrl
 * @param {{ allowLocalhost?: boolean, timeoutMs?: number, maxBytes?: number, maxRedirects?: number, fetchImpl?: Function }} [options]
 * @returns {Promise<{ url: string, registryVersion: number, updatedAt: string | null, extensions: object[], fetchedAt: string }>}
 */
async function fetchRegistryIndex(registryUrl, options = {}) {
  const {
    allowLocalhost = true,
    timeoutMs = DEFAULT_REGISTRY_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_REGISTRY_BYTES,
    maxRedirects = DEFAULT_MAX_REDIRECTS,
    fetchImpl = globalThis.fetch,
  } = options;

  const { url: finalUrl, buffer } = await fetchBufferWithGuards(registryUrl, {
    allowLocalhost,
    timeoutMs,
    maxBytes,
    maxRedirects,
    headers: {
      Accept: 'application/json',
    },
    fetchImpl,
  });

  let parsed;
  try {
    parsed = JSON.parse(buffer.toString('utf8'));
  } catch (err) {
    throw new Error(`Invalid extension registry JSON: ${err.message}`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid extension registry payload: expected a JSON object');
  }
  if (parsed.registryVersion !== 1) {
    throw new Error(
      `Unsupported extension registryVersion: ${String(parsed.registryVersion)} (expected 1)`
    );
  }
  if (!Array.isArray(parsed.extensions)) {
    throw new Error('Invalid extension registry payload: "extensions" must be an array');
  }

  const seenIds = new Set();
  const extensions = [];
  for (const rawItem of parsed.extensions) {
    const sanitized = sanitizeRegistryExtensionItem(rawItem, finalUrl);
    if (!sanitized || seenIds.has(sanitized.id)) {
      continue;
    }
    seenIds.add(sanitized.id);
    extensions.push(sanitized);
  }

  return {
    url: finalUrl,
    registryVersion: 1,
    updatedAt: typeof parsed.updatedAt === 'string' && parsed.updatedAt.trim()
      ? parsed.updatedAt.trim()
      : null,
    extensions,
    fetchedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// ExtensionManager
// ---------------------------------------------------------------------------

function getDefaultExtensionsDir() {
  const baseAppData =
    process.env.APPDATA ||
    (process.platform === 'darwin'
      ? path.join(process.env.HOME || '', 'Library', 'Application Support')
      : path.join(process.env.HOME || process.cwd(), '.config'));
  return path.join(baseAppData, 'AstraFlux-HUB', 'extensions');
}

class ExtensionManager {
  /**
   * @param {{ extensionsDir?: string, trustedPublicKeys?: string | string[] | Record<string, string> }} [options]
   */
  constructor(options = {}) {
    this.extensionsDir = path.resolve(options.extensionsDir || getDefaultExtensionsDir());
    this.trustedPublicKeys = normalizeTrustedPublicKeys(options.trustedPublicKeys);
  }

  _verifySignatureWithTrustedKeys(buffer, signatureBase64) {
    for (const pubKey of this.trustedPublicKeys) {
      if (verifyBufferEd25519(buffer, signatureBase64, pubKey)) {
        return true;
      }
    }
    return false;
  }

  _atomicWriteExtension(extId, filesMap, installMeta) {
    assertSafeExtensionId(extId);
    fs.mkdirSync(this.extensionsDir, { recursive: true });

    const targetDir = assertPathInsideRoot(
      this.extensionsDir,
      path.join(this.extensionsDir, extId),
      'extension target directory'
    );

    const token = crypto.randomBytes(6).toString('hex');
    const stagingDir = path.join(this.extensionsDir, `.staging-${extId}-${token}`);
    const backupDir = path.join(this.extensionsDir, `.backup-${extId}-${token}`);

    let movedExistingToBackup = false;

    try {
      fs.mkdirSync(stagingDir, { recursive: true });

      for (const [relPath, buf] of filesMap.entries()) {
        const destFile = assertPathInsideRoot(
          stagingDir,
          path.join(stagingDir, ...relPath.split('/')),
          `staged file "${relPath}"`
        );
        fs.mkdirSync(path.dirname(destFile), { recursive: true });
        fs.writeFileSync(destFile, buf);
      }

      const metaPath = path.join(stagingDir, INSTALL_META_FILENAME);
      fs.writeFileSync(metaPath, JSON.stringify(installMeta, null, 2), 'utf8');

      if (fs.existsSync(targetDir)) {
        fs.renameSync(targetDir, backupDir);
        movedExistingToBackup = true;
      }

      fs.renameSync(stagingDir, targetDir);

      if (movedExistingToBackup) {
        fs.rmSync(backupDir, { recursive: true, force: true });
      }
    } catch (err) {
      try {
        fs.rmSync(stagingDir, { recursive: true, force: true });
      } catch {
        // Ignore staging cleanup error
      }
      if (movedExistingToBackup && !fs.existsSync(targetDir) && fs.existsSync(backupDir)) {
        try {
          fs.renameSync(backupDir, targetDir);
        } catch {
          // Ignore rollback error
        }
      }
      throw err;
    }

    return targetDir;
  }

  /**
   * Verify SHA-256 / Ed25519 signature, safely unpack `.afext`, validate manifest & security,
   * and atomically install to `<extensionsDir>/<id>/`.
   *
   * @param {string|Buffer|Uint8Array} archivePathOrBuffer
   * @param {{ expectedSha256?: string, signatureBase64?: string, allowUnsignedDev?: boolean, source?: string }} [options]
   */
  installFromArchive(archivePathOrBuffer, options = {}) {
    const {
      expectedSha256,
      signatureBase64,
      allowUnsignedDev = false,
      source,
    } = options;

    let archiveBuf;
    if (typeof archivePathOrBuffer === 'string') {
      archiveBuf = fs.readFileSync(archivePathOrBuffer);
    } else if (Buffer.isBuffer(archivePathOrBuffer)) {
      archiveBuf = archivePathOrBuffer;
    } else if (archivePathOrBuffer instanceof Uint8Array) {
      archiveBuf = Buffer.from(archivePathOrBuffer);
    } else {
      throw new Error('archivePathOrBuffer must be a file path string or Buffer');
    }

    const actualSha256 = computeSha256Hex(archiveBuf);
    if (expectedSha256 !== undefined && expectedSha256 !== null && expectedSha256 !== '') {
      if (!timingSafeHexEquals(actualSha256, expectedSha256)) {
        throw new Error(
          `SHA-256 digest mismatch for extension archive (expected ${expectedSha256}, got ${actualSha256})`
        );
      }
    }

    let verified = false;
    let unsigned = false;

    if (signatureBase64 !== undefined && signatureBase64 !== null && String(signatureBase64).trim() !== '') {
      const ok = this._verifySignatureWithTrustedKeys(archiveBuf, String(signatureBase64));
      if (!ok) {
        throw new Error('Ed25519 signature verification failed for extension archive');
      }
      verified = true;
      unsigned = false;
    } else if (allowUnsignedDev === true) {
      verified = false;
      unsigned = true;
    } else {
      throw new Error(
        'Missing Ed25519 signature for extension archive (pass allowUnsignedDev: true for local dev packages)'
      );
    }

    const filesMap = parseZipBuffer(archiveBuf);
    const { manifest, entryPath } = parseAndValidateBundleFiles(filesMap);

    const installMeta = {
      id: manifest.id,
      version: manifest.version,
      verified,
      unsigned,
      sha256: actualSha256,
      source: source || (verified ? 'official' : 'unsigned-archive'),
      installedAt: new Date().toISOString(),
    };

    const installDir = this._atomicWriteExtension(manifest.id, filesMap, installMeta);

    return {
      id: manifest.id,
      manifest,
      meta: installMeta,
      entryUrl: `af-ext://${manifest.id}/${entryPath}`,
      installDir,
    };
  }

  /**
   * Download a remote `.afext` package with SSRF, timeout, and size guards,
   * write to a temporary file, run full SHA-256 + Ed25519 + archive/static security verification
   * via `installFromArchive`, and guarantee temporary file cleanup in `finally`.
   *
   * @param {string} downloadUrl
   * @param {{
   *   expectedSha256?: string,
   *   signatureBase64?: string,
   *   signature?: string,
   *   allowUnsignedDev?: boolean,
   *   source?: string,
   *   allowLocalhost?: boolean,
   *   timeoutMs?: number,
   *   maxBytes?: number,
   *   maxRedirects?: number,
   *   tempDir?: string,
   *   fetchImpl?: Function
   * }} [options]
   */
  async installFromUrl(downloadUrl, options = {}) {
    const {
      expectedSha256,
      signatureBase64,
      signature,
      allowUnsignedDev = false,
      source,
      allowLocalhost = true,
      timeoutMs = DEFAULT_DOWNLOAD_TIMEOUT_MS,
      maxBytes = DEFAULT_MAX_DOWNLOAD_BYTES,
      maxRedirects = DEFAULT_MAX_REDIRECTS,
      tempDir,
      fetchImpl = globalThis.fetch,
    } = options;

    validateRemoteExtensionUrl(downloadUrl, { allowLocalhost });

    const effectiveSig =
      signatureBase64 !== undefined && signatureBase64 !== null
        ? String(signatureBase64).trim()
        : signature !== undefined && signature !== null
          ? String(signature).trim()
          : '';

    const effectiveSha256 =
      expectedSha256 !== undefined && expectedSha256 !== null
        ? String(expectedSha256).trim().toLowerCase()
        : '';

    // Official sources strictly require both SHA-256 digest and Ed25519 signature
    if (!allowUnsignedDev) {
      if (!effectiveSha256 || !SHA256_HEX_REGEX.test(effectiveSha256)) {
        throw new Error(
          'Official remote extension installation requires a valid 64-char hex expectedSha256'
        );
      }
      if (!effectiveSig) {
        throw new Error(
          'Official remote extension installation requires a valid Ed25519 signatureBase64'
        );
      }
    }

    const { buffer } = await fetchBufferWithGuards(downloadUrl, {
      allowLocalhost,
      timeoutMs,
      maxBytes,
      maxRedirects,
      headers: {
        Accept: 'application/octet-stream, application/zip, */*',
      },
      fetchImpl,
    });

    const tmpBaseDir = tempDir ? path.resolve(tempDir) : os.tmpdir();
    fs.mkdirSync(tmpBaseDir, { recursive: true });
    const tmpFilePath = path.join(
      tmpBaseDir,
      `afext-download-${crypto.randomBytes(8).toString('hex')}.afext`
    );

    const effectiveSource =
      typeof source === 'string' && source.trim()
        ? source.trim()
        : allowUnsignedDev
          ? 'custom-remote'
          : 'official';

    try {
      fs.writeFileSync(tmpFilePath, buffer);
      return this.installFromArchive(tmpFilePath, {
        expectedSha256: effectiveSha256 || undefined,
        signatureBase64: effectiveSig || undefined,
        allowUnsignedDev: Boolean(allowUnsignedDev),
        source: effectiveSource,
      });
    } finally {
      try {
        fs.rmSync(tmpFilePath, { force: true });
      } catch {
        // Ignore temporary download cleanup error
      }
    }
  }

  /**
   * Validate and install a local developer extension directory.
   * Always marks `verified: false, unsigned: true`.
   *
   * @param {string} srcDir
   * @param {{ allowUnsignedDev?: boolean }} [options]
   */
  installFromDirectory(srcDir, options = {}) {
    const { allowUnsignedDev = true } = options;
    if (!allowUnsignedDev) {
      throw new Error('Local directory installation requires allowUnsignedDev: true');
    }

    const filesMap = collectDirectoryFiles(srcDir);
    const { manifest, entryPath } = parseAndValidateBundleFiles(filesMap);

    const deterministicArchive = createZipBuffer(filesMap, { compressionMode: 'store' });
    const sha256 = computeSha256Hex(deterministicArchive);

    const installMeta = {
      id: manifest.id,
      version: manifest.version,
      verified: false,
      unsigned: true,
      sha256,
      source: 'local-dev',
      installedAt: new Date().toISOString(),
    };

    const installDir = this._atomicWriteExtension(manifest.id, filesMap, installMeta);

    return {
      id: manifest.id,
      manifest,
      meta: installMeta,
      entryUrl: `af-ext://${manifest.id}/${entryPath}`,
      installDir,
    };
  }

  /**
   * Safely remove `<extensionsDir>/<extId>`.
   * Validates `extId` to prevent path traversal.
   *
   * @param {string} extId
   * @returns {{ removed: boolean, id: string }}
   */
  uninstall(extId) {
    assertSafeExtensionId(extId);
    const targetDir = assertPathInsideRoot(
      this.extensionsDir,
      path.join(this.extensionsDir, extId),
      'uninstall target'
    );

    if (!fs.existsSync(targetDir)) {
      return { removed: false, id: extId };
    }

    fs.rmSync(targetDir, { recursive: true, force: true });
    return { removed: true, id: extId };
  }

  /**
   * List all installed extensions with manifest & install metadata.
   *
   * @returns {Array<{ id: string, manifest: object, meta: object, entryUrl: string, installDir: string }>}
   */
  listInstalled() {
    if (!fs.existsSync(this.extensionsDir)) {
      return [];
    }

    const results = [];
    const entries = fs.readdirSync(this.extensionsDir, { withFileTypes: true });

    for (const dirent of entries) {
      if (!dirent.isDirectory() || dirent.name.startsWith('.')) {
        continue;
      }
      if (!SAFE_EXT_ID_REGEX.test(dirent.name)) {
        continue;
      }

      const installDir = path.join(this.extensionsDir, dirent.name);
      const manifestPath = path.join(installDir, 'manifest.json');
      if (!fs.existsSync(manifestPath)) {
        continue;
      }

      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        const validation = validateExtensionManifest(manifest);
        if (!validation.valid || manifest.id !== dirent.name) {
          continue;
        }

        let meta = {
          id: manifest.id,
          version: manifest.version,
          verified: false,
          unsigned: true,
          sha256: null,
          source: 'unknown',
          installedAt: null,
        };

        const metaPath = path.join(installDir, INSTALL_META_FILENAME);
        if (fs.existsSync(metaPath)) {
          try {
            const parsedMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            if (parsedMeta && typeof parsedMeta === 'object') {
              meta = { ...meta, ...parsedMeta };
            }
          } catch {
            // Keep default unsigned metadata if .install-meta.json is unreadable
          }
        }

        results.push({
          id: manifest.id,
          manifest,
          meta,
          entryUrl: `af-ext://${manifest.id}/${validation.entryPath}`,
          installDir,
        });
      } catch {
        // Ignore broken extension directories during listing
      }
    }

    results.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return results;
  }

  /**
   * Resolve a read-only `af-ext://<extId>/<relPath>` URL to a local file inside `<extensionsDir>/<extId>`.
   * Strictly rejects path traversal (`..`, `%2e%2e`, backslashes, drive letters, symlinks escaping root)
   * and forbidden binary/script extensions.
   *
   * @param {string} requestUrl
   * @returns {{ filePath: string, mimeType: string, extId: string, relPath: string }}
   */
  resolveProtocolFile(requestUrl) {
    if (typeof requestUrl !== 'string' || !requestUrl) {
      throw new Error('Invalid af-ext protocol URL: empty input');
    }
    if (requestUrl.includes('\0')) {
      throw new Error('Unsafe af-ext protocol URL: NUL byte detected');
    }

    const schemeMatch = /^af-ext:\/\/([^/?#]+)(\/[^?#]*)?(?:[?#].*)?$/i.exec(requestUrl);
    if (!schemeMatch) {
      throw new Error(`Invalid af-ext protocol URL format: ${requestUrl}`);
    }

    const rawHost = schemeMatch[1];
    const rawPathPart = schemeMatch[2] || '';

    let decodedHost;
    let decodedPath;
    try {
      decodedHost = decodeURIComponent(rawHost);
      decodedPath = decodeURIComponent(rawPathPart);
    } catch {
      throw new Error(`Malformed percent-encoding in af-ext URL: ${requestUrl}`);
    }

    const extId = assertSafeExtensionId(decodedHost);

    // Reject raw or decoded traversal sequences before any path normalization
    if (
      rawPathPart.includes('\\') ||
      decodedPath.includes('\\') ||
      decodedPath.includes('\0') ||
      decodedPath.includes(':')
    ) {
      throw new Error(`Unsafe af-ext protocol path: ${requestUrl}`);
    }

    const rawRel = decodedPath.replace(/^\/+/, '');
    if (!rawRel) {
      throw new Error(`Missing file path in af-ext protocol URL: ${requestUrl}`);
    }

    const { normalized: relPath, isDirectory } = validateArchiveEntryPath(rawRel, {
      allowDirectory: false,
    });
    if (isDirectory) {
      throw new Error(`Directory access is not allowed via af-ext protocol: ${requestUrl}`);
    }
    if (relPath.toLowerCase() === INSTALL_META_FILENAME) {
      throw new Error('Access to internal install metadata is forbidden');
    }

    const extRoot = assertPathInsideRoot(
      this.extensionsDir,
      path.join(this.extensionsDir, extId),
      'extension root'
    );
    const candidatePath = assertPathInsideRoot(
      extRoot,
      path.join(extRoot, ...relPath.split('/')),
      'protocol file'
    );

    if (!fs.existsSync(candidatePath)) {
      throw new Error(`Extension resource not found: af-ext://${extId}/${relPath}`);
    }

    const stat = fs.statSync(candidatePath);
    if (!stat.isFile()) {
      throw new Error(`Extension resource is not a file: af-ext://${extId}/${relPath}`);
    }

    // Symlink escape defense via realpath verification
    const realExtRoot = fs.realpathSync(extRoot);
    const realFilePath = fs.realpathSync(candidatePath);
    assertPathInsideRoot(realExtRoot, realFilePath, 'protocol symlink target');

    if (path.basename(realFilePath).toLowerCase() === INSTALL_META_FILENAME) {
      throw new Error('Access to internal install metadata is forbidden');
    }

    const ext = path.extname(realFilePath).toLowerCase();
    if (FORBIDDEN_EXTENSIONS.has(ext)) {
      throw new Error(`Forbidden file type blocked by af-ext protocol: ${relPath}`);
    }

    const mimeType = MIME_TYPE_MAP[ext] || 'application/octet-stream';

    return {
      filePath: realFilePath,
      mimeType,
      extId,
      relPath,
    };
  }
}

module.exports = {
  OFFICIAL_ED25519_PUBLIC_KEY_PEM,
  INSTALL_META_FILENAME,
  FORBIDDEN_EXTENSIONS,
  MIME_TYPE_MAP,
  DEFAULT_REGISTRY_TIMEOUT_MS,
  DEFAULT_MAX_REGISTRY_BYTES,
  DEFAULT_DOWNLOAD_TIMEOUT_MS,
  DEFAULT_MAX_DOWNLOAD_BYTES,
  computeCrc32,
  computeSha256Hex,
  signBufferEd25519,
  verifyBufferEd25519,
  validateArchiveEntryPath,
  validateExtensionManifest,
  validateRemoteExtensionUrl,
  createElectronManualRedirectFetch,
  fetchRegistryIndex,
  createZipBuffer,
  parseZipBuffer,
  scanExtensionBundleSecurity,
  packExtensionDirectory,
  ExtensionManager,
};
