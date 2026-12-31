/**
 * OpenRGB 运行环境管理模块（Main Process / CommonJS）
 *
 * 职责：
 * 1. 本机自动探测已有 OpenRGB.exe（自定义路径 -> 应用托管目录 -> 常见 Windows 安装/下载目录）
 * 2. 官方便携包一键下载与静默解压（Codeberg v1.1 主源 + v1.0 / v0.9 回退，可选动态抓取官网最新发布）
 * 3. 安全拉起 OpenRGB SDK Server（普通后台静默模式 + 管理员 UAC 提权首次扫描模式）
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { spawn, execFile } = require('child_process');

const OPENRGB_OFFICIAL_RELEASES_URL = 'https://openrgb.org/releases.html';
const OPENRGB_RECOMMENDED_VERSION = '1.1';
const OPENRGB_ALLOWED_HOSTS = new Set(['codeberg.org', 'openrgb.org', 'gitlab.com']);

const OPENRGB_DOWNLOAD_CANDIDATES = Object.freeze([
  Object.freeze({
    version: '1.1',
    url: 'https://codeberg.org/OpenRGB/OpenRGB/releases/download/release_1.1/OpenRGB_1.1_Windows_64_8e16de2.zip',
  }),
  Object.freeze({
    version: '1.0',
    url: 'https://codeberg.org/OpenRGB/OpenRGB/releases/download/release_1.0/OpenRGB_1.0_Windows_64_81bbe18.zip',
  }),
  Object.freeze({
    version: '0.9',
    url: 'https://codeberg.org/OpenRGB/OpenRGB/releases/download/release_0.9/OpenRGB_0.9_Windows_64_b5f46e3.zip',
  }),
]);

function isAllowedOpenRgbDownloadUrl(rawUrl, options = {}) {
  const allowLoopback = Boolean(options.allowLoopback);
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (allowLoopback && parsed.protocol === 'http:' && (host === '127.0.0.1' || host === 'localhost')) {
    return true;
  }
  if (parsed.protocol !== 'https:') return false;
  return OPENRGB_ALLOWED_HOSTS.has(host);
}

function deriveVersionFromUrl(url) {
  const m = String(url || '').match(/OpenRGB_([0-9]+(?:\.[0-9]+)*(?:rc[0-9.a-z]*)?)_Windows_64/i);
  return m ? m[1] : OPENRGB_RECOMMENDED_VERSION;
}

function parseOfficialReleasesHtml(html) {
  if (!html || typeof html !== 'string') return [];
  const matches = html.match(/https?:\/\/[^"'\s<>]+Windows_64[^"'\s<>]*\.zip/gi) || [];
  const seen = new Set();
  const out = [];
  for (const url of matches) {
    if (seen.has(url)) continue;
    if (!isAllowedOpenRgbDownloadUrl(url)) continue;
    // 跳过测试版 rc 包，优先正式稳定版
    if (/release_candidate|_rc|rc[0-9]/i.test(url)) continue;
    seen.add(url);
    out.push({ version: deriveVersionFromUrl(url), url });
  }
  return out;
}

function isValidOpenRgbExePath(exePath) {
  if (!exePath || typeof exePath !== 'string') return false;
  const trimmed = exePath.trim();
  if (!trimmed) return false;
  if (path.basename(trimmed).toLowerCase() !== 'openrgb.exe') return false;
  try {
    return fs.existsSync(trimmed) && fs.statSync(trimmed).isFile();
  } catch {
    return false;
  }
}

function buildOpenRgbLaunchArgs(options = {}) {
  const rawPort = Number(options.port ?? 6742);
  const port = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 6742;
  const minimized = options.minimized !== false;
  const args = ['--server', '--server-port', String(port)];
  if (minimized) {
    args.push('--startminimized');
  }
  return args;
}

function findOpenRgbExeInDir(rootDir, maxDepth = 2) {
  if (!rootDir || typeof rootDir !== 'string') return null;
  let rootStat;
  try {
    rootStat = fs.statSync(rootDir);
  } catch {
    return null;
  }
  if (!rootStat.isDirectory()) return null;

  const walk = (dir, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const entry of entries) {
      if (entry.isFile() && entry.name.toLowerCase() === 'openrgb.exe') {
        const candidate = path.join(dir, entry.name);
        if (isValidOpenRgbExePath(candidate)) return candidate;
      }
    }
    if (depth >= maxDepth) return null;
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const found = walk(path.join(dir, entry.name), depth + 1);
        if (found) return found;
      }
    }
    return null;
  };

  return walk(rootDir, 0);
}

function getManagedOpenRgbDir(userDataDir) {
  return path.join(String(userDataDir || ''), 'tools', 'openrgb');
}

function getPortableOpenRgbDir(installBaseDir) {
  return path.join(path.resolve(String(installBaseDir)), 'extensions-runtime', 'openrgb');
}

function isDirWritableOrCreatable(targetDir) {
  if (!targetDir) return false;
  try {
    const existed = fs.existsSync(targetDir);
    if (!existed) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const probeFile = path.join(targetDir, `.of-write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probeFile, 'ok', 'utf8');
    fs.unlinkSync(probeFile);
    return true;
  } catch {
    return false;
  }
}

/**
 * 解析 OpenRGB 托管目录：
 * - 优先使用软件同目录 `<installBaseDir>/extensions-runtime/openrgb`（避免默认写入 C 盘 AppData）
 * - 仅当软件目录只读（如受限系统目录）或未传 installBaseDir 时，才回退到 userData 目录
 */
function resolveManagedOpenRgbDir({ installBaseDir = '', userDataDir = '' } = {}) {
  if (installBaseDir && typeof installBaseDir === 'string' && installBaseDir.trim()) {
    const portableDir = getPortableOpenRgbDir(installBaseDir.trim());
    if (isDirWritableOrCreatable(portableDir)) {
      return { managedDir: portableDir, storageLocation: 'portable' };
    }
  }
  const fallbackDir = getManagedOpenRgbDir(userDataDir);
  return { managedDir: fallbackDir, storageLocation: 'appdata' };
}

function getCustomPathFile(dirOrUserData, isDirectDir = false) {
  const dir = isDirectDir ? dirOrUserData : getManagedOpenRgbDir(dirOrUserData);
  return path.join(dir, 'custom-path.json');
}

function getManagedMetaFile(dirOrUserData, isDirectDir = false) {
  const dir = isDirectDir ? dirOrUserData : getManagedOpenRgbDir(dirOrUserData);
  return path.join(dir, 'meta.json');
}

function readCustomOpenRgbPathFromDir(targetDir) {
  try {
    const filePath = getCustomPathFile(targetDir, true);
    if (!fs.existsSync(filePath)) return null;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (isValidOpenRgbExePath(data?.exePath)) return data.exePath;
    return null;
  } catch {
    return null;
  }
}

function readCustomOpenRgbPath(userDataDir, installBaseDir = '') {
  if (installBaseDir) {
    const fromPortable = readCustomOpenRgbPathFromDir(getPortableOpenRgbDir(installBaseDir));
    if (fromPortable) return fromPortable;
  }
  return readCustomOpenRgbPathFromDir(getManagedOpenRgbDir(userDataDir));
}

function saveCustomOpenRgbPath(userDataDir, exePath, installBaseDir = '') {
  if (!isValidOpenRgbExePath(exePath)) {
    throw new Error('所选文件不是有效的 OpenRGB.exe');
  }
  const { managedDir } = resolveManagedOpenRgbDir({ installBaseDir, userDataDir });
  fs.mkdirSync(managedDir, { recursive: true });
  const payload = {
    exePath: path.resolve(exePath),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(getCustomPathFile(managedDir, true), JSON.stringify(payload, null, 2), 'utf8');
  return payload.exePath;
}

function readManagedMetaFromDir(targetDir) {
  try {
    const filePath = getManagedMetaFile(targetDir, true);
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function readManagedMeta(userDataDir, installBaseDir = '') {
  if (installBaseDir) {
    const fromPortable = readManagedMetaFromDir(getPortableOpenRgbDir(installBaseDir));
    if (fromPortable) return fromPortable;
  }
  return readManagedMetaFromDir(getManagedOpenRgbDir(userDataDir));
}

function buildSystemSearchDirs(extraSearchPaths = []) {
  const dirs = [];
  const pf = process.env.ProgramFiles;
  const pf86 = process.env['ProgramFiles(x86)'];
  const localAppData = process.env.LOCALAPPDATA;
  const userProfile = process.env.USERPROFILE;

  if (pf) dirs.push(path.join(pf, 'OpenRGB'));
  if (pf86) dirs.push(path.join(pf86, 'OpenRGB'));
  if (localAppData) dirs.push(path.join(localAppData, 'Programs', 'OpenRGB'));
  if (userProfile) {
    dirs.push(path.join(userProfile, 'Downloads'));
    dirs.push(path.join(userProfile, 'Desktop'));
  }
  dirs.push('C:\\OpenRGB', 'D:\\OpenRGB', 'D:\\Apps\\OpenRGB');
  if (Array.isArray(extraSearchPaths)) {
    for (const p of extraSearchPaths) {
      if (p && typeof p === 'string') dirs.push(p);
    }
  }
  return dirs;
}

function detectInstalledOpenRgb(options = {}) {
  const userDataDir = options.userDataDir || '';
  const installBaseDir = options.installBaseDir || '';
  const preferred = resolveManagedOpenRgbDir({ installBaseDir, userDataDir });
  const managedDir = preferred.managedDir;
  const legacyDir = getManagedOpenRgbDir(userDataDir);
  const baseResult = {
    installed: false,
    exePath: null,
    installDir: null,
    source: null,
    storageLocation: preferred.storageLocation,
    managedDir,
    installedVersion: null,
    recommendedVersion: OPENRGB_RECOMMENDED_VERSION,
    officialUrl: OPENRGB_OFFICIAL_RELEASES_URL,
  };

  // 1. 用户手动指定的路径（优先检查同目录配置，兼容旧 AppData 配置）
  const customCandidate = options.customPath || readCustomOpenRgbPath(userDataDir, installBaseDir);
  if (isValidOpenRgbExePath(customCandidate)) {
    const resolved = path.resolve(customCandidate);
    return {
      ...baseResult,
      installed: true,
      exePath: resolved,
      installDir: path.dirname(resolved),
      source: 'custom',
      storageLocation: 'custom',
    };
  }

  // 2. OpenFlux 软件同目录托管位置 (<exeDir>/extensions-runtime/openrgb)
  if (installBaseDir) {
    const portableDir = getPortableOpenRgbDir(installBaseDir);
    const portableExe = findOpenRgbExeInDir(portableDir, 2);
    if (portableExe) {
      const meta = readManagedMetaFromDir(portableDir);
      return {
        ...baseResult,
        installed: true,
        exePath: portableExe,
        installDir: path.dirname(portableExe),
        source: 'managed',
        storageLocation: 'portable',
        installedVersion: meta?.version || null,
      };
    }
  }

  // 3. 兼容旧版 AppData 托管目录
  if (userDataDir) {
    const legacyExe = findOpenRgbExeInDir(legacyDir, 2);
    if (legacyExe) {
      const meta = readManagedMetaFromDir(legacyDir);
      return {
        ...baseResult,
        installed: true,
        exePath: legacyExe,
        installDir: path.dirname(legacyExe),
        source: 'managed',
        storageLocation: 'appdata',
        installedVersion: meta?.version || null,
      };
    }
  }

  // 4. 常见 Windows 系统安装/下载目录
  const searchDirs = buildSystemSearchDirs(options.extraSearchPaths);
  for (const dir of searchDirs) {
    const maxDepth = /Downloads|Desktop/i.test(dir) ? 2 : 1;
    const found = findOpenRgbExeInDir(dir, maxDepth);
    if (found) {
      return {
        ...baseResult,
        installed: true,
        exePath: found,
        installDir: path.dirname(found),
        source: 'system',
        storageLocation: 'system',
      };
    }
  }

  return baseResult;
}

function removeManagedOpenRgbRuntime({ installBaseDir = '', userDataDir = '', clearCustomOnly = false } = {}) {
  const dirsToCheck = [];
  if (installBaseDir) dirsToCheck.push(getPortableOpenRgbDir(installBaseDir));
  if (userDataDir) dirsToCheck.push(getManagedOpenRgbDir(userDataDir));

  let clearedCustom = false;
  let removedManaged = false;

  for (const dir of dirsToCheck) {
    const customFile = getCustomPathFile(dir, true);
    if (fs.existsSync(customFile)) {
      try {
        fs.unlinkSync(customFile);
        clearedCustom = true;
      } catch {
        // ignore
      }
    }
    if (!clearCustomOnly && fs.existsSync(dir)) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
        removedManaged = true;
      } catch {
        // ignore locked files
      }
    }
  }

  return { ok: true, removedManaged, clearedCustom };
}

function fetchTextWithTimeout(url, timeoutMs = 3500) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      return reject(err);
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      parsed,
      {
        headers: { 'User-Agent': 'OpenFlux-Hub/1.2' },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          if (body.length < 256 * 1024) body += chunk;
        });
        res.on('end', () => resolve(body));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('请求超时'));
    });
    req.on('error', reject);
  });
}

function downloadFileStream(targetUrl, destPartPath, options = {}, redirectCount = 0) {
  const { allowLoopback = false, onChunkProgress, timeoutMs = 20000 } = options;
  return new Promise((resolve, reject) => {
    if (redirectCount > 6) {
      return reject(new Error('下载重定向次数过多'));
    }
    if (!isAllowedOpenRgbDownloadUrl(targetUrl, { allowLoopback })) {
      return reject(new Error(`不被允许的 OpenRGB 下载来源: ${targetUrl}`));
    }
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return reject(new Error(`无效的下载地址: ${targetUrl}`));
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      parsed,
      {
        headers: { 'User-Agent': 'OpenFlux-Hub/1.2' },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          let nextUrl;
          try {
            nextUrl = new URL(res.headers.location, parsed).toString();
          } catch {
            return reject(new Error('重定向地址无效'));
          }
          return downloadFileStream(nextUrl, destPartPath, options, redirectCount + 1).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`下载失败: HTTP ${res.statusCode}`));
        }
        const totalBytes = Math.max(0, Number(res.headers['content-length']) || 0);
        let downloadedBytes = 0;
        let lastEmitAt = 0;
        const out = fs.createWriteStream(destPartPath);

        res.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          if (typeof onChunkProgress === 'function') {
            const now = Date.now();
            if (now - lastEmitAt >= 120 || (totalBytes > 0 && downloadedBytes >= totalBytes)) {
              lastEmitAt = now;
              onChunkProgress(downloadedBytes, totalBytes);
            }
          }
        });

        out.on('error', (err) => {
          res.destroy();
          reject(err);
        });
        out.on('finish', () => {
          out.close(() => resolve({ downloadedBytes, totalBytes }));
        });
        res.on('error', (err) => {
          out.destroy();
          reject(err);
        });
        res.pipe(out);
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('下载连接超时'));
    });
    req.on('error', reject);
  });
}

function hasZipMagicHeader(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, buf, 0, 4, 0);
    return (
      bytesRead === 4 &&
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07) &&
      (buf[3] === 0x04 || buf[3] === 0x06 || buf[3] === 0x08)
    );
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

function execFilePromise(file, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, ...options }, (err, stdout, stderr) => {
      if (err) {
        const msg = String(stderr || stdout || err.message || err).trim();
        return reject(new Error(msg || err.message));
      }
      resolve({ stdout, stderr });
    });
  });
}

async function extractZipArchive(zipPath, destDir) {
  if (process.platform === 'win32') {
    try {
      await execFilePromise('tar.exe', ['-xf', zipPath, '-C', destDir]);
      return;
    } catch {
      // 回退至 PowerShell Expand-Archive
    }
    await execFilePromise(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Expand-Archive -LiteralPath $env:OF_ZIP_PATH -DestinationPath $env:OF_DEST_DIR -Force',
      ],
      {
        env: {
          ...process.env,
          OF_ZIP_PATH: zipPath,
          OF_DEST_DIR: destDir,
        },
      }
    );
    return;
  }
  await execFilePromise('unzip', ['-o', zipPath, '-d', destDir]);
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore
  }
}

async function downloadAndInstallOpenRgb(options = {}) {
  const userDataDir = options.userDataDir || '';
  const installBaseDir = options.installBaseDir || '';
  if (!userDataDir && !installBaseDir) {
    throw new Error('缺少安装目录参数，无法创建 OpenRGB 托管目录');
  }
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};
  const minZipBytes = Number.isFinite(Number(options.minZipBytes)) ? Number(options.minZipBytes) : 1024 * 1024;
  const allowLoopback = Boolean(options.allowLoopback);
  const { managedDir, storageLocation } = resolveManagedOpenRgbDir({ installBaseDir, userDataDir });
  fs.mkdirSync(managedDir, { recursive: true });

  let candidateList = [];
  if (Array.isArray(options.candidates) && options.candidates.length > 0) {
    candidateList = options.candidates.map((c) => ({
      version: c.version || deriveVersionFromUrl(c.url),
      url: c.url,
    }));
  } else {
    if (!options.skipDynamicLookup) {
      try {
        const html = await fetchTextWithTimeout(OPENRGB_OFFICIAL_RELEASES_URL, 3500);
        const discovered = parseOfficialReleasesHtml(html);
        for (const item of discovered) {
          if (!candidateList.some((c) => c.url === item.url)) {
            candidateList.push(item);
          }
        }
      } catch {
        // 官网探测失败时直接走内置稳定直链列表
      }
    }
    for (const item of OPENRGB_DOWNLOAD_CANDIDATES) {
      if (!candidateList.some((c) => c.url === item.url)) {
        candidateList.push({ ...item });
      }
    }
  }

  const partPath = path.join(managedDir, 'openrgb-download.zip.part');
  const zipPath = path.join(managedDir, 'openrgb-download.zip');
  const errors = [];

  for (const cand of candidateList) {
    safeUnlink(partPath);
    safeUnlink(zipPath);
    try {
      onProgress({
        phase: 'downloading',
        percent: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        version: cand.version,
        url: cand.url,
        error: null,
      });

      const { downloadedBytes, totalBytes } = await downloadFileStream(cand.url, partPath, {
        allowLoopback,
        onChunkProgress: (dl, total) => {
          const pct = total > 0 ? Math.min(92, Math.round((dl / total) * 92)) : 0;
          onProgress({
            phase: 'downloading',
            percent: pct,
            downloadedBytes: dl,
            totalBytes: total,
            version: cand.version,
            url: cand.url,
            error: null,
          });
        },
      });

      if (downloadedBytes < minZipBytes || !hasZipMagicHeader(partPath)) {
        throw new Error('下载文件校验失败（体积异常或非有效 ZIP 压缩包）');
      }

      fs.renameSync(partPath, zipPath);
      onProgress({
        phase: 'extracting',
        percent: 95,
        downloadedBytes,
        totalBytes: totalBytes || downloadedBytes,
        version: cand.version,
        url: cand.url,
        error: null,
      });

      await extractZipArchive(zipPath, managedDir);
      const exePath = findOpenRgbExeInDir(managedDir, 2);
      if (!exePath) {
        throw new Error('解压完成但未找到 OpenRGB.exe');
      }
      safeUnlink(zipPath);

      const meta = {
        version: cand.version,
        url: cand.url,
        exePath,
        storageLocation,
        installedAt: new Date().toISOString(),
      };
      fs.writeFileSync(getManagedMetaFile(managedDir, true), JSON.stringify(meta, null, 2), 'utf8');

      const result = {
        ok: true,
        exePath,
        installDir: path.dirname(exePath),
        version: cand.version,
        source: 'managed',
        storageLocation,
      };
      onProgress({
        phase: 'ready',
        percent: 100,
        downloadedBytes,
        totalBytes: totalBytes || downloadedBytes,
        version: cand.version,
        url: cand.url,
        exePath,
        installDir: result.installDir,
        error: null,
      });
      return result;
    } catch (err) {
      safeUnlink(partPath);
      safeUnlink(zipPath);
      errors.push(`[v${cand.version}] ${err?.message || String(err)}`);
    }
  }

  const finalError = `自动下载 OpenRGB 失败，请点击「打开官网下载」手动获取 Windows 64 位便携版 (${OPENRGB_OFFICIAL_RELEASES_URL})。详情: ${errors.join(' | ')}`;
  onProgress({
    phase: 'error',
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    version: '',
    error: finalError,
  });
  throw new Error(finalError);
}

async function launchOpenRgbServer(options = {}) {
  const { exePath, port = 6742, asAdmin = false, minimized = true } = options;
  if (!isValidOpenRgbExePath(exePath)) {
    throw new Error('无效的 OpenRGB.exe 路径，请重新检测或指定正确程序');
  }
  const resolvedExe = path.resolve(exePath);
  const args = buildOpenRgbLaunchArgs({ port, minimized });

  if (asAdmin && process.platform === 'win32') {
    await execFilePromise(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '$argList = ConvertFrom-Json $env:OF_OPENRGB_ARGS; Start-Process -FilePath $env:OF_OPENRGB_EXE -ArgumentList $argList -WorkingDirectory ([System.IO.Path]::GetDirectoryName($env:OF_OPENRGB_EXE)) -Verb RunAs',
      ],
      {
        env: {
          ...process.env,
          OF_OPENRGB_EXE: resolvedExe,
          OF_OPENRGB_ARGS: JSON.stringify(args),
        },
      }
    );
    return { ok: true, exePath: resolvedExe, port: Number(args[2]), asAdmin: true, args };
  }

  const child = spawn(resolvedExe, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    cwd: path.dirname(resolvedExe),
  });
  child.on('error', () => {
    // 交由端口轮询阶段统一提示启动异常
  });
  child.unref();
  return { ok: true, exePath: resolvedExe, port: Number(args[2]), asAdmin: false, args };
}

module.exports = {
  OPENRGB_OFFICIAL_RELEASES_URL,
  OPENRGB_RECOMMENDED_VERSION,
  OPENRGB_ALLOWED_HOSTS,
  OPENRGB_DOWNLOAD_CANDIDATES,
  isAllowedOpenRgbDownloadUrl,
  parseOfficialReleasesHtml,
  isValidOpenRgbExePath,
  buildOpenRgbLaunchArgs,
  findOpenRgbExeInDir,
  getManagedOpenRgbDir,
  getPortableOpenRgbDir,
  resolveManagedOpenRgbDir,
  readCustomOpenRgbPath,
  saveCustomOpenRgbPath,
  readManagedMeta,
  detectInstalledOpenRgb,
  removeManagedOpenRgbRuntime,
  downloadAndInstallOpenRgb,
  launchOpenRgbServer,
};
