/**
 * Windows PE Version & Metadata Sync Helper for OpenFlux-Hub.exe
 * Uses local `rcedit` binary to synchronize FileVersion, ProductVersion,
 * FileDescription, ProductName, CompanyName, LegalCopyright,
 * OriginalFilename, and InternalName.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DEFAULT_ROOT_DIR = path.resolve(__dirname, '../..');
const DEFAULT_PKG_PATH = path.resolve(__dirname, '../package.json');
const TARGET_EXE_NAME = 'OpenFlux-Hub.exe';
const LEGACY_EXE_NAME = 'AstraFlux-HUB.exe';
const LEGACY_EXE_NAMES = ['AstraFlux-HUB.exe', 'OpenFlux.exe'];

function clampUint16(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(65535, n);
}

/**
 * Normalize a release or beta version string into a valid 4-part Windows PE numeric
 * version (`major.minor.build.revision`, uint16 each) and a clean ProductVersion string.
 *
 * Examples:
 * - "1.1.7"             -> { peVersion: "1.1.7.0", productVersion: "1.1.7" }
 * - "v1.1.7"            -> { peVersion: "1.1.7.0", productVersion: "1.1.7" }
 * - "beta0.26.11.01.2"  -> { peVersion: "0.26.1101.2", productVersion: "beta0.26.11.01.2" }
 * - "beta0.26.12.06"    -> { peVersion: "0.26.1206.0", productVersion: "beta0.26.12.06" }
 */
function normalizePeVersion(rawVersion) {
  const raw = String(rawVersion || '').trim();
  if (!raw) {
    return {
      peVersion: '1.0.0.0',
      productVersion: '1.0.0',
      channelHint: 'release',
      valid: false,
    };
  }

  // Beta format: beta0.YY.MM.DD or beta0.YY.MM.DD.R
  const betaMatch = raw.match(/^beta(\d+)\.(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?(?:[-+].*)?$/i);
  if (betaMatch) {
    const major = clampUint16(betaMatch[1]);
    const minor = clampUint16(betaMatch[2]);
    const month = clampUint16(betaMatch[3]);
    const day = clampUint16(betaMatch[4]);
    const build = clampUint16(month * 100 + day);
    const rev = betaMatch[5] !== undefined ? clampUint16(betaMatch[5]) : 0;
    return {
      peVersion: `${major}.${minor}.${build}.${rev}`,
      productVersion: raw,
      channelHint: 'beta',
      valid: true,
    };
  }

  // Standard / semver release format (strip optional leading v/V for both PE & display)
  const stripped = raw.replace(/^v(?=\d)/i, '');
  const numericCore = stripped.split(/[-+]/)[0];
  const parts = numericCore
    .split('.')
    .filter((segment) => segment.length > 0 && /^\d+$/.test(segment))
    .map(clampUint16);

  if (parts.length === 0) {
    return {
      peVersion: '1.0.0.0',
      productVersion: stripped || '1.0.0',
      channelHint: /^beta/i.test(raw) ? 'beta' : 'release',
      valid: false,
    };
  }

  // If 5+ numeric dots ever occur without "beta" prefix, fold last two if small, else take 4
  let peParts;
  if (parts.length >= 5) {
    const folded = parts[2] * 100 + parts[3];
    peParts = [parts[0], parts[1], clampUint16(folded), parts[4]];
  } else {
    peParts = [
      parts[0] ?? 0,
      parts[1] ?? 0,
      parts[2] ?? 0,
      parts[3] ?? 0,
    ];
  }

  return {
    peVersion: peParts.join('.'),
    productVersion: stripped,
    channelHint: /^beta/i.test(raw) ? 'beta' : 'release',
    valid: true,
  };
}

function readJsonSafe(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * Resolve target PE metadata for a channel ('release' | 'beta').
 */
function resolveTargetVersionMetadata({
  channel = 'release',
  explicitVersion = null,
  rootDir = DEFAULT_ROOT_DIR,
  pkgPath = DEFAULT_PKG_PATH,
} = {}) {
  const pkg = readJsonSafe(pkgPath) || {};
  const isBeta = channel === 'beta';

  const appDirName = isBeta ? '软件本体(beta)' : '软件本体';
  const manifestDirName = isBeta ? 'software(beta)' : 'software';
  const buildInfo = readJsonSafe(path.join(rootDir, appDirName, 'resources', 'build-info.json'));
  const manifest = readJsonSafe(path.join(rootDir, manifestDirName, 'manifest.json'));

  let rawVersion = explicitVersion;
  if (!rawVersion) {
    if (isBeta) {
      rawVersion = buildInfo?.version || manifest?.appVersion || pkg.version || '1.0.0';
    } else {
      rawVersion = pkg.version || buildInfo?.version || manifest?.appVersion || '1.0.0';
    }
  }

  const normalized = normalizePeVersion(rawVersion);
  const year = new Date().getFullYear();
  const productName = pkg.productName || 'OpenFlux Hub';

  return {
    channel: isBeta ? 'beta' : 'release',
    version: rawVersion,
    peVersion: normalized.peVersion,
    productVersion: normalized.productVersion,
    fileDescription: productName,
    productName,
    companyName: 'OpenFlux Hub',
    legalCopyright: `Copyright © ${year} OpenFlux Hub`,
    originalFilename: TARGET_EXE_NAME,
    internalName: productName,
  };
}

function resolveRceditBinary() {
  const binName = process.arch === 'ia32' ? 'rcedit.exe' : 'rcedit-x64.exe';
  const localPath = path.resolve(__dirname, '../node_modules/rcedit/bin', binName);
  if (fs.existsSync(localPath)) return localPath;
  const fallbackPath = path.resolve(__dirname, '../node_modules/rcedit/bin/rcedit.exe');
  if (fs.existsSync(fallbackPath)) return fallbackPath;
  throw new Error(`rcedit binary not found under ${path.dirname(localPath)}`);
}

function isBusyLockError(err) {
  const msg = `${err?.code || ''} ${err?.message || ''} ${err?.stderr?.toString?.() || ''}`.toLowerCase();
  return (
    msg.includes('ebusy') ||
    msg.includes('eperm') ||
    msg.includes('sharing violation') ||
    msg.includes('being used by another process') ||
    msg.includes('unable to open') ||
    msg.includes('cannot open') ||
    msg.includes('unable to commit changes')
  );
}

/**
 * Patch PE version fields and string table on a Windows executable via rcedit.
 */
function patchExeVersion(exePath, options = {}) {
  const resolvedExe = path.resolve(exePath);
  if (!fs.existsSync(resolvedExe)) {
    return { ok: false, skipped: true, reason: 'missing', exePath: resolvedExe };
  }

  const normalized = normalizePeVersion(options.version || options.productVersion || '1.0.0');
  const peVersion = options.peVersion || normalized.peVersion;
  const productVersion = options.productVersion || normalized.productVersion;
  const fileDescription = options.fileDescription || 'OpenFlux Hub';
  const productName = options.productName || 'OpenFlux Hub';
  const companyName = options.companyName || 'OpenFlux Hub';
  const legalCopyright = options.legalCopyright || `Copyright © ${new Date().getFullYear()} OpenFlux Hub`;
  const originalFilename = options.originalFilename || TARGET_EXE_NAME;
  const internalName = options.internalName || productName;

  const rceditBin = resolveRceditBinary();
  const args = [
    resolvedExe,
    '--set-file-version', peVersion,
    '--set-product-version', peVersion,
    '--set-version-string', 'FileVersion', peVersion,
    '--set-version-string', 'ProductVersion', productVersion,
    '--set-version-string', 'FileDescription', fileDescription,
    '--set-version-string', 'ProductName', productName,
    '--set-version-string', 'CompanyName', companyName,
    '--set-version-string', 'LegalCopyright', legalCopyright,
    '--set-version-string', 'OriginalFilename', originalFilename,
    '--set-version-string', 'InternalName', internalName,
  ];
  if (options.iconPath && fs.existsSync(options.iconPath)) {
    args.push('--set-icon', path.resolve(options.iconPath));
  }

  try {
    execFileSync(rceditBin, args, { stdio: 'pipe' });
    return {
      ok: true,
      skipped: false,
      exePath: resolvedExe,
      peVersion,
      productVersion,
      fileDescription,
      productName,
      companyName,
      legalCopyright,
      originalFilename,
      internalName,
    };
  } catch (err) {
    if (isBusyLockError(err)) {
      return {
        ok: false,
        skipped: true,
        reason: 'locked',
        exePath: resolvedExe,
        message: err?.message || 'Executable is currently in use',
      };
    }
    throw err;
  }
}

/**
 * Safely migrate legacy `AstraFlux-HUB.exe` or `OpenFlux.exe` -> `OpenFlux-Hub.exe`
 * in an app runtime directory when `OpenFlux-Hub.exe` does not yet exist
 * and the legacy executable is not locked by a running process.
 */
function ensureRenamedAppExe(appDir) {
  const resolvedDir = path.resolve(appDir);
  const targetPath = path.join(resolvedDir, TARGET_EXE_NAME);

  if (fs.existsSync(targetPath)) {
    return { ok: true, renamed: false, skipped: false, exePath: targetPath };
  }

  let legacyPath = null;
  for (const name of LEGACY_EXE_NAMES) {
    const candidate = path.join(resolvedDir, name);
    if (fs.existsSync(candidate)) {
      legacyPath = candidate;
      break;
    }
  }

  if (!legacyPath) {
    return { ok: false, renamed: false, skipped: true, reason: 'missing', exePath: targetPath };
  }

  // Probe write-lock first so we never rename a currently running Windows executable out from under itself
  let fd;
  try {
    fd = fs.openSync(legacyPath, 'r+');
  } catch (err) {
    if (isBusyLockError(err)) {
      return {
        ok: false,
        renamed: false,
        skipped: true,
        reason: 'locked',
        exePath: legacyPath,
        targetPath,
        message: err?.message || 'Executable is currently in use',
      };
    }
    throw err;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
  }

  try {
    fs.renameSync(legacyPath, targetPath);
    return {
      ok: true,
      renamed: true,
      skipped: false,
      fromPath: legacyPath,
      exePath: targetPath,
    };
  } catch (err) {
    if (isBusyLockError(err)) {
      return {
        ok: false,
        renamed: false,
        skipped: true,
        reason: 'locked',
        exePath: legacyPath,
        targetPath,
        message: err?.message || 'Executable is currently in use',
      };
    }
    throw err;
  }
}

/**
 * Synchronize PE version metadata across release and/or beta runtime executables (`OpenFlux-Hub.exe`).
 */
function syncAppDirExeVersions({
  rootDir = DEFAULT_ROOT_DIR,
  pkgPath = DEFAULT_PKG_PATH,
  channels = ['release', 'beta'],
  explicitVersions = {},
  iconPath = path.resolve(__dirname, '../electron/icon.ico'),
} = {}) {
  const results = [];
  for (const channel of channels) {
    const dirName = channel === 'beta' ? '软件本体(beta)' : '软件本体';
    const appDir = path.join(rootDir, dirName);
    const meta = resolveTargetVersionMetadata({
      channel,
      explicitVersion: explicitVersions[channel] || null,
      rootDir,
      pkgPath,
    });
    const renameRes = ensureRenamedAppExe(appDir);
    if (!renameRes.ok) {
      results.push({ channel, ...meta, ...renameRes });
      continue;
    }
    const res = patchExeVersion(renameRes.exePath, { ...meta, iconPath });
    results.push({
      channel,
      ...meta,
      ...res,
      renamed: renameRes.renamed,
      ...(renameRes.fromPath ? { renamedFrom: renameRes.fromPath } : {}),
    });
  }
  return results;
}

function runCli(argv = process.argv.slice(2)) {
  const args = new Set(argv);
  const channels = [];
  if (args.has('--release') || (!args.has('--beta') && !args.has('--exe'))) channels.push('release');
  if (args.has('--beta') || (!args.has('--release') && !args.has('--exe'))) channels.push('beta');

  const getArg = (flag) => {
    const idx = argv.indexOf(flag);
    return idx !== -1 && argv[idx + 1] ? argv[idx + 1] : null;
  };

  const explicitExe = getArg('--exe');
  const explicitVersion = getArg('--version');

  if (explicitExe) {
    const meta = resolveTargetVersionMetadata({
      channel: args.has('--beta') ? 'beta' : 'release',
      explicitVersion,
    });
    const res = patchExeVersion(explicitExe, meta);
    console.log(JSON.stringify(res));
    return res.ok || res.reason === 'locked' ? 0 : 1;
  }

  const explicitVersions = {};
  if (explicitVersion) {
    for (const ch of channels) explicitVersions[ch] = explicitVersion;
  }

  const results = syncAppDirExeVersions({ channels, explicitVersions });
  for (const r of results) {
    if (r.ok) {
      console.log(`[patch-exe-version] [${r.channel}] 已同步 PE 版本 ${r.peVersion} (ProductVersion: ${r.productVersion}) -> ${r.exePath}`);
    } else if (r.reason === 'locked') {
      console.warn(`[patch-exe-version] [${r.channel}] 目标程序正在运行被占用 (EBUSY)，跳过本次 PE 版本写入: ${r.exePath}`);
    } else {
      console.warn(`[patch-exe-version] [${r.channel}] 未找到可执行文件，跳过: ${r.exePath}`);
    }
  }
  return 0;
}

if (require.main === module) {
  process.exit(runCli());
}

module.exports = {
  TARGET_EXE_NAME,
  LEGACY_EXE_NAME,
  LEGACY_EXE_NAMES,
  clampUint16,
  normalizePeVersion,
  resolveTargetVersionMetadata,
  resolveRceditBinary,
  isBusyLockError,
  ensureRenamedAppExe,
  patchExeVersion,
  syncAppDirExeVersions,
};
