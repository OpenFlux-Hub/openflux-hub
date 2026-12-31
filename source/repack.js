const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const { syncAppDirExeVersions, ensureRenamedAppExe } = require('./tools/patch-exe-version.cjs');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function detectRunningHubProcesses() {
  if (process.platform !== 'win32') return [];
  const candidates = ['OpenFlux-Hub.exe', 'AstraFlux-HUB.exe'];
  const running = [];
  for (const imageName of candidates) {
    try {
      const out = execSync(`tasklist /FI "IMAGENAME eq ${imageName}" /FO CSV /NH`, {
        encoding: 'utf8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      if (out && out.toLowerCase().includes(`"${imageName.toLowerCase()}"`)) {
        running.push(imageName);
      }
    } catch {
      // ignore detection failures
    }
  }
  return running;
}

function atomicReplaceFile(stagedPath, destPath) {
  if (!fs.existsSync(stagedPath)) {
    throw new Error(`暂存文件不存在: ${stagedPath}`);
  }
  const stagedSize = fs.statSync(stagedPath).size;
  if (stagedSize <= 1024 * 100) {
    throw new Error(`暂存文件体积异常 (${stagedSize} bytes): ${stagedPath}`);
  }
  try {
    fs.renameSync(stagedPath, destPath);
  } catch (err) {
    const code = err && err.code;
    if (code === 'EBUSY') {
      throw new Error(
        `目标文件被正在运行的 OpenFlux-Hub.exe 锁定 (EBUSY)，请先从系统托盘彻底退出软件后再重新打包: ${destPath}`
      );
    }
    if (code === 'EPERM' || code === 'EACCES' || code === 'EXDEV') {
      try {
        fs.copyFileSync(stagedPath, destPath);
      } catch (copyErr) {
        if (copyErr && copyErr.code === 'EBUSY') {
          throw new Error(
            `目标文件被正在运行的 OpenFlux-Hub.exe 锁定 (EBUSY)，请先从系统托盘彻底退出软件后再重新打包: ${destPath}`
          );
        }
        throw copyErr;
      } finally {
        try {
          fs.rmSync(stagedPath, { force: true });
        } catch {}
      }
      return;
    }
    throw err;
  }
}

const tempDir = path.join(process.env.TEMP, 'app_asar_unpack_' + Date.now());
const targetAsar = path.resolve('d:/desk/星闪悦动驱动/软件本体/resources/app.asar');
const betaAsar = path.resolve('d:/desk/星闪悦动驱动/软件本体(beta)/resources/app.asar');
const stagedAsar = path.join(path.dirname(targetAsar), `app.asar.staging.${Date.now()}`);
const betaStagedAsar = path.join(path.dirname(betaAsar), `app.asar.staging.${Date.now()}`);
const srcDist = path.resolve(__dirname, 'dist');
const srcElectron = path.resolve(__dirname, 'electron');

try {
  const runningProcs = detectRunningHubProcesses();
  if (runningProcs.length > 0) {
    console.warn(
      `[repack][WARN] 检测到正在运行的进程 (${runningProcs.join(', ')})。Electron 会在内存中缓存 app.asar 字节偏移表，热覆盖可能导致懒加载分包 SyntaxError 或白屏；请务必先从系统托盘彻底退出软件后再启动新版。`
    );
  }

  // 打包前检测并自动将旧主程序 AstraFlux-HUB.exe / OpenFlux.exe 安全重命名为 OpenFlux-Hub.exe（若未被进程锁定）
  const runtimeAppDirs = [
    path.resolve('d:/desk/星闪悦动驱动/软件本体'),
    path.resolve('d:/desk/星闪悦动驱动/软件本体(beta)'),
  ];
  for (const appDir of runtimeAppDirs) {
    if (!fs.existsSync(appDir)) continue;
    const renameRes = ensureRenamedAppExe(appDir);
    if (renameRes.renamed) {
      console.log(`[repack] 已将旧主程序安全重命名为 OpenFlux-Hub.exe: ${renameRes.exePath}`);
    } else if (renameRes.reason === 'locked') {
      console.warn(`[repack] 旧主程序正在运行中 (EBUSY)，暂无法重命名为 OpenFlux-Hub.exe:`, renameRes.exePath);
    }
  }

  console.log('正在组装纯净 asar 暂存目录 (dist + electron + package.json)...');
  fs.mkdirSync(tempDir, { recursive: true });
  fs.cpSync(srcDist, path.join(tempDir, 'dist'), { recursive: true });

  console.log('正在复制最新 electron/main.js 与 preload.js...');
  fs.cpSync(srcElectron, path.join(tempDir, 'electron'), {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(srcElectron, src);
      return rel !== 'bin' && !rel.startsWith(`bin${path.sep}`);
    },
  });

  console.log('正在同步根目录 package.json 到 asar...');
  const srcPkg = path.resolve(__dirname, 'package.json');
  if (fs.existsSync(srcPkg)) {
    fs.copyFileSync(srcPkg, path.join(tempDir, 'package.json'));
  }

  console.log('正在打包至暂存 asar...');
  execSync(`npx --yes asar pack "${tempDir}" "${stagedAsar}"`, { stdio: 'inherit' });
  atomicReplaceFile(stagedAsar, targetAsar);

  // 同步 release 运行目录的 build-info.json 至 source/package.json 版本，避免前端长期停留在旧版本显示
  if (fs.existsSync(srcPkg)) {
    try {
      const pkgData = JSON.parse(fs.readFileSync(srcPkg, 'utf-8'));
      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const releaseBuildInfoPath = path.join(path.dirname(targetAsar), 'build-info.json');
      const releaseBuildInfo = {
        version: pkgData.version || '1.3.0',
        channel: 'release',
        buildTimeCode: `${yy}.${mm}.${dd}`,
        buildDate: `${now.getFullYear()}-${mm}-${dd}`,
        updatedAt: now.toISOString(),
      };
      fs.writeFileSync(releaseBuildInfoPath, JSON.stringify(releaseBuildInfo, null, 2), 'utf-8');
      console.log(`已同步 release build-info.json -> v${releaseBuildInfo.version} (${releaseBuildInfo.buildTimeCode})`);
    } catch (biErr) {
      console.warn('[repack] 同步 build-info.json 失败:', biErr?.message || biErr);
    }
  }

  // 同步更新 软件本体(beta) 中的 app.asar
  if (fs.existsSync(path.dirname(betaAsar))) {
    fs.copyFileSync(targetAsar, betaStagedAsar);
    atomicReplaceFile(betaStagedAsar, betaAsar);
    console.log('已同步更新至 软件本体(beta)/resources/app.asar');
  }

  // 清理历史残留的 app.asar.unpacked（构建期 rolldown / lightningcss 等二进制运行时零依赖）
  for (const unpackedDir of [
    path.join(path.dirname(targetAsar), 'app.asar.unpacked'),
    path.join(path.dirname(betaAsar), 'app.asar.unpacked'),
  ]) {
    if (!fs.existsSync(unpackedDir)) continue;
    try {
      fs.rmSync(unpackedDir, { recursive: true, force: true });
      console.log('已清理历史残留目录:', unpackedDir);
    } catch (cleanErr) {
      if (cleanErr && cleanErr.code === 'EBUSY') {
        console.warn('[repack] 残留目录正被占用，请退出软件后重新打包:', unpackedDir);
      } else {
        console.warn('[repack] 清理残留目录失败:', unpackedDir, cleanErr?.message || cleanErr);
      }
    }
  }

  // 同步原生前台监测组件 astraflux-watcher.exe 与统一轻量化 Rust 守护进程 openflux-daemon.exe 到双绿色运行目录 resources/bin/
  const nativeBins = [
    { name: 'astraflux-watcher.exe', label: '原生监测组件' },
    { name: 'openflux-daemon.exe', label: '统一 Rust 后台守护进程' },
  ];
  for (const binItem of nativeBins) {
    const srcBinExe = path.resolve(__dirname, 'electron/bin', binItem.name);
    if (!fs.existsSync(srcBinExe)) {
      console.warn(`[repack] 未找到 source/electron/bin/${binItem.name}，跳过同步`);
      continue;
    }
    const targetResourceDirs = [
      path.dirname(targetAsar),
      path.dirname(betaAsar),
    ];
    for (const resDir of targetResourceDirs) {
      if (!fs.existsSync(resDir)) continue;
      const binDir = path.join(resDir, 'bin');
      if (!fs.existsSync(binDir)) {
        fs.mkdirSync(binDir, { recursive: true });
      }
      const destExe = path.join(binDir, binItem.name);
      if (fs.existsSync(destExe) && sha256File(srcBinExe) === sha256File(destExe)) {
        console.log(`${binItem.label}已是最新，跳过覆盖:`, destExe);
        continue;
      }
      try {
        fs.copyFileSync(srcBinExe, destExe);
        console.log(`已同步${binItem.label}至:`, destExe);
      } catch (copyErr) {
        if (copyErr && copyErr.code === 'EBUSY') {
          console.warn(`[repack] ${binItem.label}正在运行中无法覆写（请先退出驱动后再同步）:`, destExe);
        } else {
          throw copyErr;
        }
      }
    }
  }

  // 同步双品牌 16K/32K 专用驱动安装包（星闪 EnhanceHidUSB_V140.exe + 迈从 16k-USB3.0.exe）至双绿色运行目录 resources/drivers/
  const srcDriverExeDir = path.resolve(__dirname, 'public/exe');
  if (fs.existsSync(srcDriverExeDir)) {
    const exeFiles = fs.readdirSync(srcDriverExeDir).filter((f) => f.toLowerCase().endsWith('.exe'));
    const targetResourceDirs = [
      path.dirname(targetAsar),
      path.dirname(betaAsar),
    ];
    for (const resDir of targetResourceDirs) {
      if (!fs.existsSync(resDir)) continue;
      const driversDir = path.join(resDir, 'drivers');
      if (!fs.existsSync(driversDir)) {
        fs.mkdirSync(driversDir, { recursive: true });
      }
      for (const exeName of exeFiles) {
        const srcExe = path.join(srcDriverExeDir, exeName);
        const destExe = path.join(driversDir, exeName);
        if (fs.existsSync(destExe) && sha256File(srcExe) === sha256File(destExe)) {
          console.log('内置 16K 驱动包已是最新，跳过覆盖:', destExe);
          continue;
        }
        try {
          fs.copyFileSync(srcExe, destExe);
          console.log('已同步内置 16K 驱动包至:', destExe);
        } catch (copyErr) {
          console.warn('[repack] 同步内置 16K 驱动包失败:', destExe, copyErr?.message || copyErr);
        }
      }
    }
  }

  // 同步双运行目录主程序 OpenFlux-Hub.exe 的 Windows PE 版本元数据
  const peResults = syncAppDirExeVersions();
  for (const r of peResults) {
    if (r.ok) {
      console.log(`已同步 [${r.channel}] OpenFlux-Hub.exe PE 版本 ${r.peVersion} (ProductVersion: ${r.productVersion}): ${r.exePath}`);
    } else if (r.reason === 'locked') {
      console.warn(`[repack] [${r.channel}] OpenFlux-Hub.exe 主程序正在运行中 (EBUSY)，跳过 PE 版本写入:`, r.exePath);
    } else {
      console.warn(`[repack] [${r.channel}] 未找到 OpenFlux-Hub.exe 主程序，跳过 PE 版本同步:`, r.exePath);
    }
  }

  console.log('app.asar 成功更新完成！');
} catch (err) {
  console.error('更新 asar 失败:', err);
  process.exitCode = 1;
} finally {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch (e) {}
  try {
    fs.rmSync(stagedAsar, { force: true });
  } catch (e) {}
  try {
    fs.rmSync(betaStagedAsar, { force: true });
  } catch (e) {}
}
