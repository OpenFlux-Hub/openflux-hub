#!/usr/bin/env node
/**
 * OpenFlux Hub Extension Compliance & Security Verifier CLI (SDK v1)
 *
 * Usage:
 *   node tools/verify-ext.mjs <extDirOrAfext> [--json]
 *
 * Programmatic API:
 *   import { verifyExtension } from './tools/verify-ext.mjs';
 *   const report = await verifyExtension(targetPath, options);
 *
 * Enforces 6 mandatory SDK v1 gates:
 *   1. manifest       - sdkApiVersion === 1, ID format, type, SemVer, permissions whitelist
 *   2. security       - Forbidden binaries, Windows NTFS/Zip-Slip guards, static code & firmware-flash scan
 *   3. hygiene        - Zero alert/confirm/prompt dialogs, zero Emoji (excluding standard arrows/math symbols)
 *   4. hid-filters    - Non-empty hidFilters, no empty wildcard {}, no system input pages (0x0001:0x0002/0x0006)
 *   5. mock-truth     - Non-empty mockDevices, no real serial number leaks, wired devices hasBattery===false & batteryPercent==null
 *   6. anti-collision - Synchronous match(rawDev) against 8 real hardware descriptors (zero I/O, zero async, zero cross-hit)
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { validateManifest } from '../src/shell/ModuleRegistry.js';

const require = createRequire(import.meta.url);
const {
  INSTALL_META_FILENAME,
  validateArchiveEntryPath,
  validateExtensionManifest,
  parseZipBuffer,
  scanExtensionBundleSecurity,
} = require('../electron/extensionManager.js');

export const ALLOWED_PERMISSIONS = Object.freeze([
  'webhid',
  'webserial',
  'webbluetooth',
  'nativeHid',
  'storage',
  'blobStorage',
  'notify',
  'windowWatcher',
  'audioSpectrum',
]);

const ALLOWED_PERMISSION_SET = new Set(ALLOWED_PERMISSIONS);
const DEVICE_ID_REGEX = /^[a-z0-9]+-(keyboard|mouse|pad|headset|speaker|controller|lighting|other)$/;
const FEATURE_ID_REGEX = /^[a-z0-9][a-z0-9-]{2,48}$/;
const SEMVER_REGEX = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SCANNABLE_CODE_EXTS = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx']);
const HYGIENE_TEXT_EXTS = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.css', '.json']);

// Extended_Pictographic characters that are standard typographic/arrow/math/legal marks rather than Emoji
const ALLOWED_NON_EMOJI_SYMBOLS = new Set([
  '\u2194', // ↔
  '\u2195', // ↕
  '\u2196', // ↖
  '\u2197', // ↗
  '\u2198', // ↘
  '\u2199', // ↙
  '\u2192', // →
  '\u2190', // ←
  '\u2191', // ↑
  '\u2193', // ↓
  '\u2713', // CHECK MARK
  '\u2714', // HEAVY CHECK MARK
  '\u2717', // BALLOT X
  '\u2718', // HEAVY BALLOT X
  '\u00D7', // ×
  '\u2122', // ™
  '\u00A9', // ©
  '\u00AE', // ®
]);

const EXTENDED_PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/gu;

const FIRMWARE_FLASH_RULES = [
  {
    id: 'no-firmware-flash',
    pattern:
      /\b(?:enterBootloader|flashFirmware|dfuWrite|enterDfu|enterDfuMode|eraseCalibrationFlash|writeBootloader|flashBootloader|firmwareFlash|writeDfu)\b/i,
    message: 'Forbidden firmware flashing / bootloader / DFU write keyword detected',
  },
];

const EXTRA_TS_SECURITY_RULES = [
  {
    id: 'no-eval',
    pattern:
      /\beval\s*\(|\b(?:globalThis|window|self)\.eval\b|\b(?:globalThis|window|self)\s*\[\s*['"`]eval['"`]\s*\]/,
    message: 'Forbidden dynamic code execution via eval()',
  },
  {
    id: 'no-new-function',
    pattern: /\bnew\s+Function\b|\bFunction\s*\(/,
    message: 'Forbidden dynamic code execution via Function constructor',
  },
  {
    id: 'no-child-process',
    pattern:
      /\brequire\s*\(\s*['"`](?:node:)?child_process['"`]\s*\)|\bfrom\s+['"`](?:node:)?child_process['"`]|\bimport\s*\(\s*['"`](?:node:)?child_process['"`]\s*\)/,
    message: 'Forbidden child_process module access',
  },
  {
    id: 'no-fs',
    pattern:
      /\brequire\s*\(\s*['"`](?:node:)?fs(?:\/promises)?['"`]\s*\)|\bfrom\s+['"`](?:node:)?fs(?:\/promises)?['"`]|\bimport\s*\(\s*['"`](?:node:)?fs(?:\/promises)?['"`]\s*\)/,
    message: 'Forbidden direct fs module access',
  },
  {
    id: 'no-native-node-addon',
    pattern: /['"`][^'"`\r\n]*\.node['"`]|\bprocess\.dlopen\b/i,
    message: 'Forbidden native .node binary addon reference',
  },
];

const BLOCKING_DIALOG_RE =
  /(?<![\w$.])(?:(?:window|globalThis|self)\s*\.\s*)?(?:alert|confirm|prompt)\s*\(/g;

/**
 * 8 real hardware descriptors used as the mandatory anti-collision control matrix.
 * Owned devices may match ONLY their owning extensionId; unowned devices (ownerExtensionId === null)
 * must match ZERO extensions.
 */
export const HARDWARE_CONTROL_MATRIX = Object.freeze([
  Object.freeze({
    id: 'sparklink-es68',
    label: 'SparkLink ES68 (0x1CA6:0x1C24 UP=0xFFB0)',
    ownerExtensionId: 'sparklink-keyboard',
    descriptor: Object.freeze({
      vendorId: 0x1ca6,
      productId: 0x1c24,
      productName: 'EWEADN ES68 Dawn',
      serialNumber: 'ES68-SN-001',
      collections: Object.freeze([Object.freeze({ usagePage: 0xffb0, usage: 0x01 })]),
    }),
  }),
  Object.freeze({
    id: 'sparklink-su66-max',
    label: 'SparkLink Su66 Max (0x1CA6:0x3009 UP=0xFFB0)',
    ownerExtensionId: 'sparklink-keyboard',
    descriptor: Object.freeze({
      vendorId: 0x1ca6,
      productId: 0x3009,
      productName: 'Su66 Max',
      serialNumber: 'SU66-SN-001',
      collections: Object.freeze([Object.freeze({ usagePage: 0xffb0, usage: 0x01 })]),
    }),
  }),
  Object.freeze({
    id: 'mchose-gt75',
    label: 'MCHOSE GT 75 (0x3837:0x302D UP=0x0001 U=0x0000)',
    ownerExtensionId: 'mchose-keyboard',
    descriptor: Object.freeze({
      vendorId: 0x3837,
      productId: 0x302d,
      productName: 'GT 75',
      serialNumber: '0123456789',
      collections: Object.freeze([Object.freeze({ usagePage: 0x0001, usage: 0x0000 })]),
    }),
  }),
  Object.freeze({
    id: 'mchose-a5-v3-ultra-plus',
    label: 'MCHOSE A5 V3 Ultra+ (0x3837:0x1014 UP=0xFF01 RID=0x4D)',
    ownerExtensionId: 'mchose-mouse',
    descriptor: Object.freeze({
      vendorId: 0x3837,
      productId: 0x1014,
      productName: 'MCHOSE A5 V3 Ultra+',
      serialNumber: '0123456789',
      collections: Object.freeze([
        Object.freeze({
          usagePage: 0xff0b,
          usage: 0x00c4,
          outputReports: Object.freeze([Object.freeze({ reportId: 0x2a })]),
        }),
        Object.freeze({
          usagePage: 0xff01,
          usage: 0x0001,
          outputReports: Object.freeze([Object.freeze({ reportId: 0x4d })]),
        }),
      ]),
    }),
  }),
  Object.freeze({
    id: 'mchose-magdock',
    label: 'MCHOSE MagDock (0x3837:0x1012 UP=0xFF00)',
    ownerExtensionId: 'mchose-mouse',
    descriptor: Object.freeze({
      vendorId: 0x3837,
      productId: 0x1012,
      productName: 'MCHOSE MagDock',
      serialNumber: 'MCHOSEMagDoc001',
      collections: Object.freeze([Object.freeze({ usagePage: 0xff00, usage: 0x0001 })]),
    }),
  }),
  Object.freeze({
    id: 'mchose-k20-gt',
    label: 'MCHOSE K20 GT Speaker (0x3837:0x60C6 UP=0x000C)',
    ownerExtensionId: null,
    descriptor: Object.freeze({
      vendorId: 0x3837,
      productId: 0x60c6,
      productName: 'MCHOSE K20 GT',
      serialNumber: '433137323732382E',
      collections: Object.freeze([Object.freeze({ usagePage: 0x000c, usage: 0x0001 })]),
    }),
  }),
  Object.freeze({
    id: 'vgn-dragonfly',
    label: 'VGN Dragonfly Mouse (0x391D:0x1A29)',
    ownerExtensionId: null,
    descriptor: Object.freeze({
      vendorId: 0x391d,
      productId: 0x1a29,
      productName: 'VGN Dragonfly Mouse',
      serialNumber: 'DC6B26A805183968',
      collections: Object.freeze([Object.freeze({ usagePage: 0xff00, usage: 0x0001 })]),
    }),
  }),
  Object.freeze({
    id: 'logitech-mouse',
    label: 'Logitech Mouse (0x046D:0xC547)',
    ownerExtensionId: null,
    descriptor: Object.freeze({
      vendorId: 0x046d,
      productId: 0xc547,
      productName: 'Logitech USB Receiver',
      serialNumber: 'LOGI-001',
      collections: Object.freeze([Object.freeze({ usagePage: 0xff00, usage: 0x0001 })]),
    }),
  }),
]);

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'throw',
  'case',
  'in',
  'instanceof',
  'typeof',
  'void',
  'delete',
  'new',
  'of',
  'yield',
  'await',
  'else',
  'do',
]);

const REGEX_ALLOWING_PUNCT = new Set([
  '(',
  '[',
  '{',
  '}',
  ';',
  ',',
  ':',
  '=',
  '!',
  '?',
  '&',
  '|',
  '^',
  '~',
  '+',
  '-',
  '*',
  '%',
  '<',
  '>',
]);

/**
 * Try to scan a JS regex literal starting at `startIdx` (`source[startIdx] === '/'`).
 * Respects backslash escapes and `[...]` character classes. Returns end index (exclusive)
 * including trailing flags, or -1 if no closing `/` exists on the same line.
 */
function scanJsRegexLiteralEnd(source, startIdx) {
  const len = source.length;
  let j = startIdx + 1;
  let inCharClass = false;

  while (j < len) {
    const c = source[j];
    if (c === '\n' || c === '\r') {
      return -1;
    }
    if (c === '\\') {
      if (j + 1 >= len || source[j + 1] === '\n' || source[j + 1] === '\r') {
        return -1;
      }
      j += 2;
      continue;
    }
    if (inCharClass) {
      if (c === ']') inCharClass = false;
      j += 1;
      continue;
    }
    if (c === '[') {
      inCharClass = true;
      j += 1;
      continue;
    }
    if (c === '/') {
      let end = j + 1;
      while (end < len && /[a-zA-Z]/.test(source[end])) {
        end += 1;
      }
      return end;
    }
    j += 1;
  }

  return -1;
}

/**
 * Strip single-line and multi-line comments from JS/JSX/TS while preserving
 * string literals and regex literals (including `\/`, `/*`, and `[...]` inside regexes).
 */
function stripJsComments(source) {
  let out = '';
  let i = 0;
  const len = source.length;
  let state = 'code'; // 'code' | 'single' | 'double' | 'template' | 'lineComment' | 'blockComment'
  let regexAllowed = true;

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : '';

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'lineComment';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'blockComment';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '/' && regexAllowed) {
        const regexEnd = scanJsRegexLiteralEnd(source, i);
        if (regexEnd > i) {
          out += source.slice(i, regexEnd);
          i = regexEnd;
          regexAllowed = false;
          continue;
        }
      }
      if (ch === "'") {
        state = 'single';
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        state = 'double';
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '`') {
        state = 'template';
        out += ch;
        i += 1;
        continue;
      }
      if (/[A-Za-z_$]/.test(ch)) {
        let end = i + 1;
        while (end < len && /[A-Za-z0-9_$]/.test(source[end])) {
          end += 1;
        }
        const word = source.slice(i, end);
        out += word;
        regexAllowed = REGEX_PRECEDING_KEYWORDS.has(word);
        i = end;
        continue;
      }
      if (/[0-9]/.test(ch)) {
        let end = i + 1;
        while (end < len && /[0-9A-Fa-fxXbBoOeE._n]/.test(source[end])) {
          end += 1;
        }
        out += source.slice(i, end);
        regexAllowed = false;
        i = end;
        continue;
      }
      if (!/\s/.test(ch)) {
        if (ch === ')' || ch === ']') {
          regexAllowed = false;
        } else if (REGEX_ALLOWING_PUNCT.has(ch) || ch === '/') {
          regexAllowed = true;
        }
      }
      out += ch;
      i += 1;
      continue;
    }

    if (state === 'lineComment') {
      if (ch === '\n' || ch === '\r') {
        state = 'code';
        out += ch;
      } else {
        out += ' ';
      }
      i += 1;
      continue;
    }

    if (state === 'blockComment') {
      if (ch === '*' && next === '/') {
        state = 'code';
        out += '  ';
        i += 2;
      } else {
        out += ch === '\n' || ch === '\r' ? ch : ' ';
        i += 1;
      }
      continue;
    }

    // Inside string literal
    if (ch === '\\' && i + 1 < len) {
      out += ch + next;
      i += 2;
      continue;
    }
    if (
      (state === 'single' && ch === "'") ||
      (state === 'double' && ch === '"') ||
      (state === 'template' && ch === '`')
    ) {
      state = 'code';
      regexAllowed = false;
    }
    out += ch;
    i += 1;
  }

  return out;
}

function isBlockedSystemCollection(filter) {
  if (!filter || typeof filter !== 'object') return false;
  return filter.usagePage === 0x0001 && (filter.usage === 0x0002 || filter.usage === 0x0006);
}

function isInsideRoot(rootDir, candidatePath) {
  const absRoot = path.resolve(rootDir);
  const absCandidate = path.resolve(candidatePath);
  const rel = path.relative(absRoot, absCandidate);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/**
 * Walk a local extension directory without crashing on the first security violation.
 * Collects all readable files into filesMap and records any path/binary/symlink violations.
 */
function collectDirectoryForVerification(srcDir) {
  const absRoot = path.resolve(srcDir);
  const realRoot = fs.realpathSync(absRoot);
  const filesMap = new Map();
  const pathViolations = [];

  function walk(currentDir, relPrefix) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const dirent of entries) {
      if (
        dirent.name === '.git' ||
        dirent.name === '.DS_Store' ||
        dirent.name.toLowerCase() === INSTALL_META_FILENAME
      ) {
        continue;
      }
      const absPath = path.join(currentDir, dirent.name);
      const relPosix = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;

      let lstat;
      try {
        lstat = fs.lstatSync(absPath);
      } catch (err) {
        pathViolations.push(`[${relPosix}] Unable to inspect entry: ${err.message}`);
        continue;
      }

      if (lstat.isSymbolicLink()) {
        try {
          const realTarget = fs.realpathSync(absPath);
          if (!isInsideRoot(realRoot, realTarget)) {
            pathViolations.push(`[${relPosix}] Symlink escapes extension root directory`);
            continue;
          }
        } catch (err) {
          pathViolations.push(`[${relPosix}] Broken or unreadable symlink: ${err.message}`);
          continue;
        }
      }

      let stat;
      try {
        stat = fs.statSync(absPath);
      } catch (err) {
        pathViolations.push(`[${relPosix}] Unable to stat entry: ${err.message}`);
        continue;
      }

      if (stat.isDirectory()) {
        try {
          validateArchiveEntryPath(`${relPosix}/`, { allowDirectory: true });
        } catch (err) {
          pathViolations.push(`[${relPosix}/] ${err.message}`);
        }
        walk(absPath, relPosix);
      } else if (stat.isFile()) {
        let normalized = relPosix;
        try {
          const validated = validateArchiveEntryPath(relPosix, { allowDirectory: false });
          normalized = validated.normalized;
        } catch (err) {
          pathViolations.push(`[${relPosix}] ${err.message}`);
        }
        try {
          filesMap.set(normalized, fs.readFileSync(absPath));
        } catch (err) {
          pathViolations.push(`[${relPosix}] Unable to read file: ${err.message}`);
        }
      }
    }
  }

  walk(absRoot, '');
  return { filesMap, pathViolations };
}

function writeFilesMapToTempDir(filesMap) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'afext-verify-'));
  for (const [relPath, buf] of filesMap.entries()) {
    const dest = path.join(tempDir, ...relPath.split('/'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
  }
  return tempDir;
}

function createSpyHidDevice(spec) {
  const ioCalls = { open: 0, sendReport: 0, sendFeatureReport: 0 };
  const collections = Array.isArray(spec.collections)
    ? spec.collections.map((c) => ({
        ...c,
        outputReports: Array.isArray(c.outputReports)
          ? c.outputReports.map((r) => ({ ...r }))
          : undefined,
      }))
    : [];

  return {
    vendorId: spec.vendorId,
    productId: spec.productId,
    productName: spec.productName || '',
    serialNumber: spec.serialNumber ?? '',
    collections,
    opened: false,
    ioCalls,
    open() {
      ioCalls.open += 1;
      throw new Error('match() must never call open()');
    },
    sendReport() {
      ioCalls.sendReport += 1;
      throw new Error('match() must never call sendReport()');
    },
    sendFeatureReport() {
      ioCalls.sendFeatureReport += 1;
      throw new Error('match() must never call sendFeatureReport()');
    },
  };
}

function resolveEntryRelPath(manifest, filesMap) {
  if (manifest && typeof manifest.entry === 'string' && manifest.entry.trim()) {
    const cleaned = manifest.entry.trim().replace(/^\.\//, '');
    if (filesMap.has(cleaned)) {
      return cleaned;
    }
  }
  for (const candidate of ['entry.mjs', 'index.js', 'index.mjs']) {
    if (filesMap.has(candidate)) {
      return candidate;
    }
  }
  return null;
}

function runSecurityCheck(filesMap, initialPathViolations = []) {
  const details = [...initialPathViolations];

  // Reuse extensionManager.js static security scanner
  const scanRes = scanExtensionBundleSecurity(filesMap);
  if (!scanRes.safe) {
    for (const v of scanRes.violations) {
      if (!details.includes(v)) {
        details.push(v);
      }
    }
  }

  for (const [relPath, buf] of filesMap.entries()) {
    const normalized = String(relPath).replace(/\\/g, '/');
    const ext = path.posix.extname(normalized).toLowerCase();
    if (!SCANNABLE_CODE_EXTS.has(ext)) continue;

    const source = buf.toString('utf8');

    // For .ts/.tsx files (not scanned by extensionManager.js), also apply core static security rules
    if (ext === '.ts' || ext === '.tsx') {
      for (const rule of EXTRA_TS_SECURITY_RULES) {
        if (rule.pattern.test(source)) {
          details.push(`[${normalized}] ${rule.id}: ${rule.message}`);
        }
      }
    }

    // Firmware flashing / bootloader / DFU write keyword interception
    for (const rule of FIRMWARE_FLASH_RULES) {
      const match = rule.pattern.exec(source);
      if (match) {
        details.push(`[${normalized}] ${rule.id}: ${rule.message} ("${match[0]}")`);
      }
    }
  }

  return {
    id: 'security',
    title: 'Security & Static Redlines',
    pass: details.length === 0,
    details: details.length > 0 ? details : ['Passed binary, NTFS path, static code, and firmware-flash checks'],
  };
}

function runHygieneCheck(filesMap) {
  const details = [];

  for (const [relPath, buf] of filesMap.entries()) {
    const normalized = String(relPath).replace(/\\/g, '/');
    const ext = path.posix.extname(normalized).toLowerCase();
    if (!HYGIENE_TEXT_EXTS.has(ext)) continue;

    const source = buf.toString('utf8');

    // 1. Check blocking browser dialogs (alert / confirm / prompt) in code files
    if (SCANNABLE_CODE_EXTS.has(ext)) {
      const codeOnly = stripJsComments(source);
      BLOCKING_DIALOG_RE.lastIndex = 0;
      const hitSet = new Set();
      let match;
      while ((match = BLOCKING_DIALOG_RE.exec(codeOnly)) !== null) {
        hitSet.add(match[0].replace(/\s+/g, ' ').trim());
      }
      if (hitSet.size > 0) {
        details.push(
          `[${normalized}] Forbidden native blocking dialog call: ${[...hitSet].join(', ')}`
        );
      }
    }

    // 2. Check Emoji (\p{Extended_Pictographic} excluding standard math/arrow/legal symbols)
    const emojiHits = [];
    const seenEmoji = new Set();
    EXTENDED_PICTOGRAPHIC_RE.lastIndex = 0;
    let em;
    while ((em = EXTENDED_PICTOGRAPHIC_RE.exec(source)) !== null) {
      const ch = em[0];
      if (ALLOWED_NON_EMOJI_SYMBOLS.has(ch)) continue;
      if (!seenEmoji.has(ch)) {
        seenEmoji.add(ch);
        const cp = ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
        emojiHits.push(`${ch} (U+${cp})`);
      }
    }
    if (emojiHits.length > 0) {
      details.push(`[${normalized}] Forbidden Emoji character(s) detected: ${emojiHits.join(', ')}`);
    }
  }

  return {
    id: 'hygiene',
    title: 'UI Hygiene (No alert/confirm/prompt, No Emoji)',
    pass: details.length === 0,
    details: details.length > 0 ? details : ['Zero blocking dialogs and zero Emoji across all extension files'],
  };
}

function runManifestCheck({
  manifest,
  diskManifest,
  moduleManifest,
  filesMap,
  targetKind,
  parseError,
  warnings,
}) {
  const details = [];

  if (parseError) {
    details.push(parseError);
  }

  if (targetKind === 'afext' && !filesMap.has('manifest.json')) {
    details.push('Extension .afext archive is missing required manifest.json');
  }

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    details.push('Extension manifest could not be resolved as a JSON object');
    return {
      id: 'manifest',
      title: 'Manifest & SDK v1 Contract',
      pass: false,
      details,
    };
  }

  // Cross-check with both ModuleRegistry.validateManifest and extensionManager.validateExtensionManifest
  const registryCheck = validateManifest(manifest);
  if (!registryCheck.valid) {
    for (const err of registryCheck.errors) {
      details.push(err);
    }
  }

  const managerCheck = validateExtensionManifest(manifest);
  if (!managerCheck.valid) {
    for (const err of managerCheck.errors) {
      if (!details.includes(err)) {
        details.push(err);
      }
    }
  }

  // Explicit sdkApiVersion === 1
  if (manifest.sdkApiVersion !== 1) {
    const msg = `manifest.sdkApiVersion must be 1 (received: ${String(manifest.sdkApiVersion)})`;
    if (!details.includes(msg)) details.push(msg);
  }

  // Explicit SemVer check
  if (typeof manifest.version !== 'string' || !SEMVER_REGEX.test(manifest.version.trim())) {
    const msg = 'manifest.version must be a valid SemVer string (e.g. "1.0.0")';
    if (!details.includes(msg)) details.push(msg);
  }

  // Explicit ID naming rules
  if (manifest.type === 'device') {
    if (typeof manifest.id !== 'string' || !DEVICE_ID_REGEX.test(manifest.id)) {
      const msg = 'device manifest.id must follow <vendor>-<category> (^[a-z0-9]+-(keyboard|mouse|pad|other)$)';
      if (!details.includes(msg)) details.push(msg);
    } else if (typeof manifest.category === 'string' && !manifest.id.endsWith(`-${manifest.category}`)) {
      details.push(
        `device manifest.id "${manifest.id}" suffix must match manifest.category "${manifest.category}"`
      );
    }
  } else if (manifest.type === 'feature') {
    if (typeof manifest.id !== 'string' || !FEATURE_ID_REGEX.test(manifest.id)) {
      const msg = 'feature manifest.id must match ^[a-z0-9][a-z0-9-]{2,48}$';
      if (!details.includes(msg)) details.push(msg);
    }
  }

  if (typeof manifest.name === 'string' && manifest.name.trim().length > 48) {
    warnings.push(`manifest.name exceeds recommended 48 characters (${manifest.name.trim().length})`);
  }

  // Advisory i18n check (non-blocking: warns if extension omits en-US / ja-JP support)
  const declaredLocales = Array.isArray(manifest.i18n?.locales)
    ? manifest.i18n.locales.map((l) => String(l).trim().toLowerCase())
    : [];
  if (declaredLocales.length === 0) {
    warnings.push(
      'manifest.i18n.locales not declared (host will show a Chinese-only notice under non-zh locales if unlocalized)'
    );
  } else {
    const missingLocales = ['en-us', 'ja-jp'].filter((loc) => !declaredLocales.includes(loc));
    if (missingLocales.length > 0) {
      warnings.push(
        `manifest.i18n.locales missing ${missingLocales.join(', ')} (recommended for global users)`
      );
    }
  }

  // Permissions whitelist (required by SDK v1 section 2.3)
  if (!Array.isArray(manifest.permissions)) {
    details.push('manifest.permissions must be an array of SDK v1 permissions');
  } else {
    const seen = new Set();
    for (const perm of manifest.permissions) {
      if (typeof perm !== 'string' || !ALLOWED_PERMISSION_SET.has(perm)) {
        details.push(
          `Unknown or forbidden permission "${String(perm)}" (allowed: ${ALLOWED_PERMISSIONS.join(', ')})`
        );
      } else if (seen.has(perm)) {
        warnings.push(`Duplicate permission declared in manifest.permissions: "${perm}"`);
      } else {
        seen.add(perm);
      }
    }
  }

  // Entry existence check
  if (managerCheck.entryPath && !filesMap.has(managerCheck.entryPath)) {
    details.push(`manifest.entry target file not found in extension: ${managerCheck.entryPath}`);
  }

  // Consistency check between manifest.json and exported module.manifest when both exist
  if (diskManifest && moduleManifest) {
    for (const key of ['id', 'type', 'version', 'sdkApiVersion']) {
      if (moduleManifest[key] !== undefined && diskManifest[key] !== moduleManifest[key]) {
        details.push(
          `manifest.json.${key} (${String(diskManifest[key])}) disagrees with exported module.manifest.${key} (${String(moduleManifest[key])})`
        );
      }
    }
  }

  return {
    id: 'manifest',
    title: 'Manifest & SDK v1 Contract',
    pass: details.length === 0,
    details:
      details.length > 0
        ? details
        : [`Valid SDK v1 ${manifest.type} manifest: ${manifest.id}@${manifest.version}`],
  };
}

function validateHidFilterArray(filters, fieldName, details, warnings) {
  const validFilterKeys = ['vendorId', 'productId', 'usagePage', 'usage'];

  for (let i = 0; i < filters.length; i += 1) {
    const filter = filters[i];
    const label = `${fieldName}[${i}]`;

    if (!filter || typeof filter !== 'object' || Array.isArray(filter)) {
      details.push(`${label} must be a plain object`);
      continue;
    }

    const presentKeys = validFilterKeys.filter((k) => filter[k] !== undefined);
    if (presentKeys.length === 0) {
      details.push(`${label} must not be an empty wildcard object {}`);
      continue;
    }

    for (const key of presentKeys) {
      const val = filter[key];
      if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 0xffff) {
        details.push(`${label}.${key} must be an integer in 0x0000..0xFFFF (received: ${String(val)})`);
      }
    }

    if (isBlockedSystemCollection(filter)) {
      const usageHex = `0x${filter.usage.toString(16).toUpperCase().padStart(4, '0')}`;
      details.push(
        `${label} requests forbidden system input collection 0x0001:${usageHex} (system mouse/keyboard capture is blocked)`
      );
    }

    if (
      filter.vendorId !== undefined &&
      filter.productId === undefined &&
      filter.usagePage === undefined
    ) {
      warnings.push(
        `${label} specifies only vendorId without productId or usagePage; narrow the filter to avoid cross-device matching`
      );
    }
  }
}

function validateNativeHidFilterArray(filters, fieldName, details, warnings) {
  if (!Array.isArray(filters)) {
    details.push(`device manifest.${fieldName} must be an array`);
    return;
  }
  for (let i = 0; i < filters.length; i += 1) {
    const filter = filters[i];
    const label = `${fieldName}[${i}]`;
    if (!filter || typeof filter !== 'object' || Array.isArray(filter)) {
      details.push(`${label} must be a non-null object`);
      continue;
    }
    const presentKeys = Object.keys(filter);
    if (presentKeys.length === 0) {
      details.push(`${label} must not be an empty wildcard object {}`);
      continue;
    }
    if (
      typeof filter.vendorId !== 'number' ||
      !Number.isInteger(filter.vendorId) ||
      filter.vendorId <= 0 ||
      filter.vendorId > 0xffff
    ) {
      details.push(`${label}.vendorId must be an exact non-zero integer in 0x0001..0xFFFF`);
    }
    if (
      typeof filter.productId !== 'number' ||
      !Number.isInteger(filter.productId) ||
      filter.productId <= 0 ||
      filter.productId > 0xffff
    ) {
      details.push(`${label}.productId must be an exact non-zero integer in 0x0001..0xFFFF`);
    }
    for (const optKey of ['usagePage', 'usage']) {
      if (filter[optKey] !== undefined) {
        const v = filter[optKey];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 0xffff) {
          details.push(`${label}.${optKey} must be an integer in 0x0000..0xFFFF (received: ${String(v)})`);
        }
      }
    }
    if (filter.interfaceNumber !== undefined) {
      const mi = filter.interfaceNumber;
      if (typeof mi !== 'number' || !Number.isInteger(mi) || mi < 0 || mi > 255) {
        details.push(`${label}.interfaceNumber must be an integer in 0..255 (received: ${String(mi)})`);
      }
    }
    if (isBlockedSystemCollection(filter)) {
      warnings.push(
        `${label} targets system input collection 0x0001:0x${filter.usage.toString(16).toUpperCase().padStart(4, '0')}: daemon strictly restricts access to zero-access Feature Reports only (Input capture is hard-blocked)`
      );
    }
  }
}

function runHidFiltersCheck(manifest, warnings) {
  if (!manifest || manifest.type !== 'device') {
    return {
      id: 'hid-filters',
      title: 'WebHID Static Filters',
      pass: true,
      skipped: true,
      details: ['N/A for non-device extension'],
    };
  }

  const details = [];
  const { hidFilters, companionFilters, serialFilters, nativeHidFilters, permissions } = manifest;
  const perms = Array.isArray(permissions) ? permissions : [];
  const hasNativeHidPerm = perms.includes('nativeHid');
  const hasNativeHidFilters = Array.isArray(nativeHidFilters) && nativeHidFilters.length > 0;
  const isWebSerialDevice =
    perms.includes('webserial') &&
    Array.isArray(serialFilters) &&
    serialFilters.length > 0;

  if (nativeHidFilters !== undefined) {
    if (!hasNativeHidPerm && hasNativeHidFilters) {
      details.push('device manifest declares nativeHidFilters without "nativeHid" in manifest.permissions');
    }
    validateNativeHidFilterArray(nativeHidFilters, 'nativeHidFilters', details, warnings);
  }

  if (hasNativeHidPerm && !hasNativeHidFilters) {
    details.push('device manifest with "nativeHid" permission must declare a non-empty nativeHidFilters array');
  }

  if (isWebSerialDevice) {
    for (let i = 0; i < serialFilters.length; i += 1) {
      const sf = serialFilters[i];
      if (!sf || typeof sf !== 'object' || Array.isArray(sf)) {
        details.push(`serialFilters[${i}] must be a non-null object`);
        continue;
      }
      if (typeof sf.usbVendorId !== 'number' || !Number.isInteger(sf.usbVendorId) || sf.usbVendorId <= 0) {
        details.push(`serialFilters[${i}].usbVendorId must be a positive integer`);
      }
      if (
        sf.usbProductId !== undefined &&
        (typeof sf.usbProductId !== 'number' || !Number.isInteger(sf.usbProductId) || sf.usbProductId <= 0)
      ) {
        details.push(`serialFilters[${i}].usbProductId must be a positive integer when provided`);
      }
    }
    if (Array.isArray(hidFilters) && hidFilters.length > 0) {
      validateHidFilterArray(hidFilters, 'hidFilters', details, warnings);
    }
    if (companionFilters !== undefined) {
      if (!Array.isArray(companionFilters)) {
        details.push('device manifest.companionFilters must be an array when provided');
      } else {
        validateHidFilterArray(companionFilters, 'companionFilters', details, warnings);
      }
    }
    return {
      id: 'hid-filters',
      title: 'WebHID / WebSerial Static Filters',
      pass: details.length === 0,
      details:
        details.length > 0
          ? details
          : [`Validated ${serialFilters.length} serialFilter(s) for WebSerial device`],
    };
  }

  if (hasNativeHidPerm) {
    if (Array.isArray(hidFilters) && hidFilters.length > 0) {
      validateHidFilterArray(hidFilters, 'hidFilters', details, warnings);
    }
    if (companionFilters !== undefined) {
      if (!Array.isArray(companionFilters)) {
        details.push('device manifest.companionFilters must be an array when provided');
      } else {
        validateHidFilterArray(companionFilters, 'companionFilters', details, warnings);
      }
    }
    return {
      id: 'hid-filters',
      title: 'WebHID / NativeHID Static Filters',
      pass: details.length === 0,
      details:
        details.length > 0
          ? details
          : [
              `Validated ${nativeHidFilters?.length || 0} exact nativeHidFilter(s)` +
                (Array.isArray(hidFilters) && hidFilters.length > 0
                  ? ` and ${hidFilters.length} hidFilter(s)`
                  : ''),
            ],
    };
  }

  if (!Array.isArray(hidFilters) || hidFilters.length === 0) {
    details.push('device manifest.hidFilters must be a non-empty array');
  } else {
    validateHidFilterArray(hidFilters, 'hidFilters', details, warnings);
  }

  if (companionFilters !== undefined) {
    if (!Array.isArray(companionFilters)) {
      details.push('device manifest.companionFilters must be an array when provided');
    } else {
      validateHidFilterArray(companionFilters, 'companionFilters', details, warnings);
    }
  }

  return {
    id: 'hid-filters',
    title: 'WebHID Static Filters',
    pass: details.length === 0,
    details:
      details.length > 0
        ? details
        : [
            `Validated ${hidFilters.length} hidFilter(s)` +
              (Array.isArray(companionFilters) && companionFilters.length > 0
                ? ` and ${companionFilters.length} companionFilter(s)`
                : ''),
          ],
  };
}

function isLikelyRealSerialNumber(sn) {
  if (sn === null || sn === undefined) return false;
  if (typeof sn === 'number') return String(sn).length >= 6;
  if (typeof sn !== 'string') return true;
  const trimmed = sn.trim();
  if (!trimmed) return false;
  // Explicitly anonymized mock prefix is acceptable only if short, otherwise treat >= 6 chars as SN leak
  if (/^(?:mock|demo)[-_][a-z0-9]{1,8}$/i.test(trimmed)) return false;
  if (trimmed.length >= 6) return true;
  return false;
}

function inspectMockDeviceTruth(dev, label, details, warnings) {
  if (!dev || typeof dev !== 'object' || Array.isArray(dev)) {
    details.push(`${label} must be a plain object`);
    return;
  }

  // Serial number sanitization check
  if (dev.serialNumber !== null && dev.serialNumber !== undefined && dev.serialNumber !== '') {
    if (isLikelyRealSerialNumber(dev.serialNumber)) {
      details.push(
        `${label}.serialNumber leaks a serial number ("${String(dev.serialNumber)}"); mock devices must set serialNumber: null`
      );
    } else {
      warnings.push(
        `${label}.serialNumber should be null for sanitized mockDevices (received: "${String(dev.serialNumber)}")`
      );
    }
  }

  // Battery truth check
  if (typeof dev.hasBattery !== 'boolean') {
    details.push(`${label}.hasBattery must be an explicit boolean (false for pure wired devices)`);
  } else if (dev.hasBattery === false) {
    if (dev.batteryPercent !== null && dev.batteryPercent !== undefined) {
      details.push(
        `${label} has hasBattery === false (wired/battery-less) but fakes batteryPercent=${String(dev.batteryPercent)} (must be null)`
      );
    }
    if (dev.charging === true) {
      details.push(`${label} has hasBattery === false but sets charging === true`);
    }
  } else if (dev.hasBattery === true) {
    if (
      dev.batteryPercent !== null &&
      dev.batteryPercent !== undefined &&
      (typeof dev.batteryPercent !== 'number' ||
        !Number.isFinite(dev.batteryPercent) ||
        dev.batteryPercent < 0 ||
        dev.batteryPercent > 100)
    ) {
      details.push(
        `${label}.batteryPercent must be null or a finite number in 0..100 (received: ${String(dev.batteryPercent)})`
      );
    }
  }

  // Also verify wired-only heuristic if connectionMode is wired without explicit battery
  if (
    dev.connectionMode === 'wired' &&
    dev.hasBattery !== true &&
    dev.batteryPercent !== null &&
    dev.batteryPercent !== undefined
  ) {
    const msg = `${label} is a pure wired device and must set hasBattery === false and batteryPercent == null`;
    if (!details.some((d) => d.includes('fakes batteryPercent'))) {
      details.push(msg);
    }
  }

  // Recursively inspect nested companions (e.g., MagDock)
  if (Array.isArray(dev.companions)) {
    for (let i = 0; i < dev.companions.length; i += 1) {
      inspectMockDeviceTruth(dev.companions[i], `${label}.companions[${i}]`, details, warnings);
    }
  }
}

function runMockTruthCheck({ manifest, loadedModule, loadError, skippedBySecurity, warnings }) {
  if (!manifest || manifest.type !== 'device') {
    return {
      id: 'mock-truth',
      title: 'Mock Devices Hardware Truth',
      pass: true,
      skipped: true,
      details: ['N/A for non-device extension'],
    };
  }

  if (skippedBySecurity) {
    return {
      id: 'mock-truth',
      title: 'Mock Devices Hardware Truth',
      pass: true,
      skipped: true,
      details: ['Skipped runtime module load because static security gate failed'],
    };
  }

  if (loadError || !loadedModule) {
    return {
      id: 'mock-truth',
      title: 'Mock Devices Hardware Truth',
      pass: false,
      details: [loadError || 'Unable to load device extension entry module'],
    };
  }

  const details = [];
  const mockDevices = loadedModule.mockDevices;

  if (!Array.isArray(mockDevices) || mockDevices.length === 0) {
    details.push('device extension must export a non-empty mockDevices array');
  } else {
    for (let i = 0; i < mockDevices.length; i += 1) {
      inspectMockDeviceTruth(mockDevices[i], `mockDevices[${i}]`, details, warnings);
    }
  }

  return {
    id: 'mock-truth',
    title: 'Mock Devices Hardware Truth',
    pass: details.length === 0,
    details:
      details.length > 0
        ? details
        : [`Verified ${mockDevices.length} sanitized mock device(s) with truthful battery fields`],
  };
}

function runAntiCollisionCheck({ manifest, loadedModule, loadError, skippedBySecurity }) {
  if (!manifest || manifest.type !== 'device') {
    return {
      id: 'anti-collision',
      title: '8-Device Anti-Collision Matrix',
      pass: true,
      skipped: true,
      details: ['N/A for non-device extension'],
    };
  }

  if (skippedBySecurity) {
    return {
      id: 'anti-collision',
      title: '8-Device Anti-Collision Matrix',
      pass: true,
      skipped: true,
      details: ['Skipped runtime match() matrix because static security gate failed'],
    };
  }

  if (loadError || !loadedModule) {
    return {
      id: 'anti-collision',
      title: '8-Device Anti-Collision Matrix',
      pass: false,
      details: [loadError || 'Unable to load device extension entry module'],
    };
  }

  const details = [];
  const matchFn = loadedModule.match;
  const extensionId = manifest.id || null;

  if (typeof matchFn !== 'function') {
    return {
      id: 'anti-collision',
      title: '8-Device Anti-Collision Matrix',
      pass: false,
      details: ['device extension must export a synchronous match(rawDev) function'],
    };
  }

  if (matchFn.constructor && matchFn.constructor.name === 'AsyncFunction') {
    return {
      id: 'anti-collision',
      title: '8-Device Anti-Collision Matrix',
      pass: false,
      details: ['match(rawDev) must be strictly synchronous (async function is forbidden)'],
    };
  }

  let ownHits = 0;
  let testedCount = 0;

  for (const row of HARDWARE_CONTROL_MATRIX) {
    testedCount += 1;
    const spyDev = createSpyHidDevice(row.descriptor);
    let result;
    let threwErr = null;
    try {
      result = matchFn(spyDev);
    } catch (err) {
      threwErr = err;
    }

    const didHidIo =
      spyDev.ioCalls.open > 0 ||
      spyDev.ioCalls.sendReport > 0 ||
      spyDev.ioCalls.sendFeatureReport > 0;

    if (didHidIo) {
      details.push(
        `match() performed forbidden HID I/O on "${row.label}" (${JSON.stringify(spyDev.ioCalls)})`
      );
    }

    if (threwErr) {
      details.push(
        `match() threw on "${row.label}": ${threwErr instanceof Error ? threwErr.message : String(threwErr)}`
      );
      continue;
    }

    if (result && (typeof result.then === 'function' || result instanceof Promise)) {
      details.push(`match() returned a Promise on "${row.label}" (must be strictly synchronous)`);
      // Prevent unhandled rejection if the returned promise later rejects
      Promise.resolve(result).catch(() => {});
      continue;
    }

    if (!result || typeof result.matched !== 'boolean') {
      details.push(
        `match() returned invalid result on "${row.label}": expected { matched: boolean }`
      );
      continue;
    }

    if (result.matched) {
      if (row.ownerExtensionId === null) {
        details.push(
          `Collision violation: "${extensionId || 'extension'}" falsely matched unowned control device "${row.label}"`
        );
      } else if (row.ownerExtensionId !== extensionId) {
        details.push(
          `Collision violation: "${extensionId || 'extension'}" falsely matched "${row.label}" (owned by "${row.ownerExtensionId}")`
        );
      } else {
        ownHits += 1;
      }
    }
  }

  return {
    id: 'anti-collision',
    title: '8-Device Anti-Collision Matrix',
    pass: details.length === 0,
    details:
      details.length > 0
        ? details
        : [
            `Tested ${testedCount} real hardware descriptors: ${ownHits} own hit(s), 0 cross-device collision(s), 0 HID I/O`,
          ],
  };
}

/**
 * Run all 6 mandatory SDK v1 compliance & security checks on an extension directory or `.afext` archive.
 *
 * @param {string} targetPath
 * @param {{}} [_options]
 * @returns {Promise<{
 *   pass: boolean,
 *   extensionId: string | null,
 *   type: 'device' | 'feature' | null,
 *   targetPath: string,
 *   targetKind: 'directory' | 'afext' | 'unknown',
 *   checks: Array<{ id: string, title: string, pass: boolean, skipped?: boolean, details: string[] }>,
 *   errors: string[],
 *   warnings: string[]
 * }>}
 */
export async function verifyExtension(targetPath, _options = {}) {
  const resolvedTarget = path.resolve(String(targetPath || ''));
  const warnings = [];
  let tempDir = null;

  if (!targetPath || !fs.existsSync(resolvedTarget)) {
    const missingMsg = `Target path does not exist: ${resolvedTarget}`;
    return {
      pass: false,
      extensionId: null,
      type: null,
      targetPath: resolvedTarget,
      targetKind: 'unknown',
      checks: [
        { id: 'manifest', title: 'Manifest & SDK v1 Contract', pass: false, details: [missingMsg] },
        { id: 'security', title: 'Security & Static Redlines', pass: false, details: [missingMsg] },
        { id: 'hygiene', title: 'UI Hygiene (No alert/confirm/prompt, No Emoji)', pass: true, skipped: true, details: ['Skipped: target not found'] },
        { id: 'hid-filters', title: 'WebHID Static Filters', pass: true, skipped: true, details: ['Skipped: target not found'] },
        { id: 'mock-truth', title: 'Mock Devices Hardware Truth', pass: true, skipped: true, details: ['Skipped: target not found'] },
        { id: 'anti-collision', title: '8-Device Anti-Collision Matrix', pass: true, skipped: true, details: ['Skipped: target not found'] },
      ],
      errors: [missingMsg],
      warnings,
    };
  }

  const stat = fs.statSync(resolvedTarget);
  const targetKind = stat.isDirectory() ? 'directory' : 'afext';

  let filesMap = new Map();
  let pathViolations = [];
  let workingDir = resolvedTarget;
  let archiveUnpackError = null;

  try {
    if (targetKind === 'directory') {
      const collected = collectDirectoryForVerification(resolvedTarget);
      filesMap = collected.filesMap;
      pathViolations = collected.pathViolations;
    } else {
      const archiveBuf = fs.readFileSync(resolvedTarget);
      try {
        filesMap = parseZipBuffer(archiveBuf);
        tempDir = writeFilesMapToTempDir(filesMap);
        workingDir = tempDir;
      } catch (err) {
        archiveUnpackError = err instanceof Error ? err.message : String(err);
        pathViolations.push(`Archive unpack rejected by security guard: ${archiveUnpackError}`);
      }
    }

    // Parse manifest.json if present
    let diskManifest = null;
    let manifestParseError = null;
    if (filesMap.has('manifest.json')) {
      try {
        diskManifest = JSON.parse(filesMap.get('manifest.json').toString('utf8'));
      } catch (err) {
        manifestParseError = `Invalid manifest.json syntax: ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    // Run static gates first (NEVER execute untrusted code that fails security checks!)
    const securityCheck = runSecurityCheck(filesMap, pathViolations);
    const hygieneCheck = runHygieneCheck(filesMap);

    // Dynamically import entry module only if static security passed and archive unpacked cleanly
    let loadedModule = null;
    let moduleManifest = null;
    let loadError = null;
    const skippedBySecurity = !securityCheck.pass || Boolean(archiveUnpackError);

    if (!skippedBySecurity) {
      const entryRelPath = resolveEntryRelPath(diskManifest, filesMap);
      if (entryRelPath) {
        const entryAbsPath = path.join(workingDir, ...entryRelPath.split('/'));
        try {
          const cacheBust = `?afextVerify=${Date.now()}-${Math.random().toString(36).slice(2)}`;
          const ns = await import(`${pathToFileURL(entryAbsPath).href}${cacheBust}`);
          const defaultExport =
            ns && ns.default && typeof ns.default === 'object' ? ns.default : null;
          loadedModule = defaultExport
            ? {
                ...ns,
                ...defaultExport,
                manifest: defaultExport.manifest || ns.manifest,
                match: defaultExport.match || ns.match,
                mockDevices:
                  defaultExport.mockDevices !== undefined
                    ? defaultExport.mockDevices
                    : ns.mockDevices,
              }
            : ns;
          if (loadedModule && loadedModule.manifest && typeof loadedModule.manifest === 'object') {
            moduleManifest = loadedModule.manifest;
          }
        } catch (err) {
          loadError = `Failed to load entry "${entryRelPath}": ${err instanceof Error ? err.message : String(err)}`;
        }
      } else {
        loadError = 'No entry module file (entry.mjs / index.js) found in extension';
      }
    } else if (!diskManifest) {
      warnings.push('Skipped runtime module import because static security checks failed');
    }

    const effectiveManifest = diskManifest || moduleManifest || null;
    const extensionId =
      effectiveManifest && typeof effectiveManifest.id === 'string' && effectiveManifest.id.trim()
        ? effectiveManifest.id.trim()
        : null;
    const extType =
      effectiveManifest && (effectiveManifest.type === 'device' || effectiveManifest.type === 'feature')
        ? effectiveManifest.type
        : null;

    const manifestCheck = runManifestCheck({
      manifest: effectiveManifest,
      diskManifest,
      moduleManifest,
      filesMap,
      targetKind,
      parseError: manifestParseError,
      warnings,
    });

    const hidFiltersCheck = runHidFiltersCheck(effectiveManifest, warnings);
    const mockTruthCheck = runMockTruthCheck({
      manifest: effectiveManifest,
      loadedModule,
      loadError,
      skippedBySecurity,
      warnings,
    });
    const antiCollisionCheck = runAntiCollisionCheck({
      manifest: effectiveManifest,
      loadedModule,
      loadError,
      skippedBySecurity,
    });

    const checks = [
      manifestCheck,
      securityCheck,
      hygieneCheck,
      hidFiltersCheck,
      mockTruthCheck,
      antiCollisionCheck,
    ];

    const errors = [];
    for (const chk of checks) {
      if (!chk.pass) {
        for (const detail of chk.details) {
          errors.push(`[${chk.id}] ${detail}`);
        }
      }
    }

    const pass = checks.every((chk) => chk.pass);

    return {
      pass,
      extensionId,
      type: extType,
      targetPath: resolvedTarget,
      targetKind,
      checks,
      errors,
      warnings,
    };
  } finally {
    if (tempDir) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // Best-effort cleanup of temp unpack directory
      }
    }
  }
}

export function formatVerificationTable(report) {
  const lines = [];
  lines.push('========================================================================');
  lines.push(' OpenFlux Hub Extension Verification Report (SDK v1)');
  lines.push('========================================================================');
  lines.push(` Target      : ${report.targetPath} (${report.targetKind})`);
  lines.push(` Extension   : ${report.extensionId || '<unknown>'} [${report.type || 'unknown'}]`);
  lines.push('------------------------------------------------------------------------');

  for (const chk of report.checks) {
    const badge = chk.skipped ? 'SKIP' : chk.pass ? 'PASS' : 'FAIL';
    const idCol = chk.id.padEnd(15, ' ');
    lines.push(` [${badge}] ${idCol} ${chk.title}`);
    for (const detail of chk.details) {
      lines.push(`        - ${detail}`);
    }
  }

  if (report.warnings.length > 0) {
    lines.push('------------------------------------------------------------------------');
    lines.push(` Warnings (${report.warnings.length}):`);
    for (const w of report.warnings) {
      lines.push(`  ! ${w}`);
    }
  }

  lines.push('------------------------------------------------------------------------');
  lines.push(
    ` RESULT: ${report.pass ? 'PASS' : 'FAIL'} (${report.errors.length} error(s), ${report.warnings.length} warning(s))`
  );
  lines.push('========================================================================');
  return lines.join('\n');
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return (
      fs.realpathSync(path.resolve(process.argv[1])) ===
      fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
  }
}

async function runCli(argv) {
  let targetArg = null;
  let jsonMode = false;
  let showHelp = false;

  for (const arg of argv) {
    if (arg === '--json') {
      jsonMode = true;
    } else if (arg === '--help' || arg === '-h') {
      showHelp = true;
    } else if (!arg.startsWith('-') && !targetArg) {
      targetArg = arg;
    }
  }

  if (showHelp || !targetArg) {
    const usage =
      'Usage: node tools/verify-ext.mjs <extDirOrAfext> [--json]\n' +
      'Verify an OpenFlux Hub SDK v1 extension directory or .afext archive.';
    if (showHelp) {
      process.stdout.write(`${usage}\n`);
      process.exitCode = 0;
    } else {
      process.stderr.write(`${usage}\n`);
      process.exitCode = 1;
    }
    return;
  }

  const report = await verifyExtension(targetArg);
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatVerificationTable(report)}\n`);
  }
  process.exitCode = report.pass ? 0 : 1;
}

if (isMainModule()) {
  runCli(process.argv.slice(2)).catch((err) => {
    process.stderr.write(`verify-ext fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  });
}
