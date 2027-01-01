/**
 * AstraFlux-HUB - 版本发布打包工具 (规范化三件套标准封包 - 官方 Inno Setup 引擎)
 * 
 * 规范：
 * 1. 自动从 package.json 获取当前发布版本号 (如 1.1.2)；
 * 2. 在根目录创建统一父目录「安装包/」，并在其下按版本新建独立子文件夹「V<Version>/」；
 * 3. 每个版本子文件夹内严格包含「标准三文件」：
 *    - 更新日志 (更新日志.md)
 *    - 软件安装包本体 (AstraFlux-HUB_Setup_v<Version>.exe，由 Inno Setup 官方编译器编译)
 *    - 更新清单 (manifest.json，直接适配云端发布工具与客户端 OTA)
 * 4. 采用 Inno Setup 官方编译器 (ISCC.exe) 与 LZMA2 极限压缩，体积由 144MB 骤降至 93.5MB；
 * 5. 突破平台限制，安装包可直接上传至 Gitee 官方发行版附件；
 * 6. 严守用户确认门禁：打包后提示开发者验收，确认无误后方可推送远端！
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const crypto = require('crypto');
const { patchExeVersion, resolveTargetVersionMetadata } = require('./patch-exe-version.cjs');

const ROOT_DIR = path.resolve(__dirname, '../..');
const PKG_PATH = path.resolve(__dirname, '../package.json');
const APP_DIR = path.resolve(ROOT_DIR, '软件本体');
const ICON_PATH = path.resolve(__dirname, '../electron/icon.ico');

const ISCC_PATHS = [
  path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Inno Setup 6', 'ISCC.exe'),
  'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe',
  'C:\\Program Files\\Inno Setup 6\\ISCC.exe'
];

async function main() {
  console.log('========================================================');
  console.log('    OpenFlux Hub 官方版本发布与 Inno Setup 封包流水线 (SOP)   ');
  console.log('========================================================\n');

  // 1. 读取版本号与渠道参数
  const isBeta = process.argv.includes('--beta');
  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf-8'));
  
  // 允许命令行显式传参: node package-release.cjs --beta --version beta0.26.10.27.2
  const verArgIdx = process.argv.indexOf('--version');
  const explicitVersion = verArgIdx !== -1 && process.argv[verArgIdx + 1] ? process.argv[verArgIdx + 1] : null;

  let version;
  let timeCode;
  let categoryDir;
  let releaseDirName;
  let setupExeName;

  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  if (isBeta) {
    categoryDir = 'beta';
    const releasesParentDir = path.join(ROOT_DIR, 'installers', categoryDir);
    
    if (explicitVersion) {
      version = explicitVersion;
    } else {
      const baseVer = `beta0.${yy}.${mm}.${dd}`;
      // 检测当天是否已有首发版本，如果有，自动递增为 .2, .3... 避免版本号重复与云端更新识别失效
      const baseDir = path.join(releasesParentDir, baseVer);
      if (!fs.existsSync(baseDir)) {
        version = baseVer;
      } else {
        let rev = 2;
        while (fs.existsSync(path.join(releasesParentDir, `${baseVer}.${rev}`))) {
          rev++;
        }
        version = `${baseVer}.${rev}`;
      }
    }
    
    // 从版本号推导构建时间码 (如 beta0.26.10.27.2 -> 26.10.27.2)
    const revMatch = version.match(/beta0\.(\d{2}\.\d{2}\.\d{2})(?:\.(\d+))?/i);
    timeCode = revMatch ? (revMatch[2] ? `${revMatch[1]}.${revMatch[2]}` : revMatch[1]) : `${yy}.${mm}.${dd}`;

    releaseDirName = version;
    setupExeName = `OpenFlux-Hub_Setup_${version}.exe`;
    console.log(`[1/4] 当前发布目标为【Beta 测试版】: ${version} (构建码: ${timeCode})`);
  } else {
    version = explicitVersion || pkg.version || '1.3.1';
    timeCode = `${yy}.${mm}.${dd}`;
    categoryDir = 'release';
    releaseDirName = `V${version}`;
    setupExeName = `OpenFlux-Hub_Setup_v${version}.exe`;
    console.log(`[1/4] 当前发布目标为【正式稳定版】: V${version} (构建码: ${timeCode})`);
  }

  // 统一父目录：根目录「installers/」，分类「release/」与「beta/」
  const releasesParentDir = path.join(ROOT_DIR, 'installers', categoryDir);
  const releaseDirPath = path.join(releasesParentDir, releaseDirName);
  
  if (!fs.existsSync(releasesParentDir)) {
    fs.mkdirSync(releasesParentDir, { recursive: true });
  }
  if (!fs.existsSync(releaseDirPath)) {
    fs.mkdirSync(releaseDirPath, { recursive: true });
    console.log(`      [OK] 已创建新发布文件夹: installers/${categoryDir}/${releaseDirName}/`);
  } else {
    console.log(`      [OK] 目标发布文件夹已就绪: installers/${categoryDir}/${releaseDirName}/`);
  }

  const targetAppDir = isBeta && fs.existsSync(path.resolve(ROOT_DIR, '软件本体(beta)'))
    ? path.resolve(ROOT_DIR, '软件本体(beta)')
    : path.resolve(ROOT_DIR, '软件本体');

  // 写入 build-info.json 到对应软件本体 resources 目录供 Electron 主进程读取版本与渠道
  const buildInfo = {
    version,
    channel: isBeta ? 'beta' : 'release',
    buildTimeCode: timeCode,
    buildDate: `${now.getFullYear()}-${mm}-${dd}`,
    updatedAt: new Date().toISOString()
  };
  const resourcesDir = path.join(targetAppDir, 'resources');
  if (fs.existsSync(resourcesDir)) {
    fs.writeFileSync(path.join(resourcesDir, 'build-info.json'), JSON.stringify(buildInfo, null, 2), 'utf-8');
    console.log(`      [OK] 已向 [${path.basename(targetAppDir)}] resources 注入 build-info.json (渠道: ${buildInfo.channel}, 版本: ${version})`);
  }

  // 同步原生组件（astraflux-watcher.exe 与 openflux-daemon.exe）到双绿色运行目录 resources/bin/
  const requiredBins = ['astraflux-watcher.exe', 'openflux-daemon.exe'];
  const syncResourceDirs = [
    path.resolve(ROOT_DIR, '软件本体', 'resources'),
    path.resolve(ROOT_DIR, '软件本体(beta)', 'resources'),
  ];
  for (const binName of requiredBins) {
    const srcBinExe = path.resolve(__dirname, '../electron/bin', binName);
    if (fs.existsSync(srcBinExe)) {
      const srcHash = crypto.createHash('sha256').update(fs.readFileSync(srcBinExe)).digest('hex');
      for (const resDir of syncResourceDirs) {
        if (!fs.existsSync(resDir)) continue;
        const binDir = path.join(resDir, 'bin');
        if (!fs.existsSync(binDir)) {
          fs.mkdirSync(binDir, { recursive: true });
        }
        const destBin = path.join(binDir, binName);
        if (fs.existsSync(destBin)) {
          const destHash = crypto.createHash('sha256').update(fs.readFileSync(destBin)).digest('hex');
          if (destHash === srcHash) continue;
        }
        try {
          fs.copyFileSync(srcBinExe, destBin);
        } catch (copyErr) {
          if (copyErr && copyErr.code === 'EBUSY') {
            console.warn(`      ! [EBUSY] 原生组件正在运行中，跳过覆盖: ${destBin}`);
          } else {
            throw copyErr;
          }
        }
      }
      console.log(`      [OK] 已同步原生组件 resources/bin/${binName} 到双运行目录`);
    }
    const targetBinExe = path.join(targetAppDir, 'resources', 'bin', binName);
    if (!fs.existsSync(targetBinExe)) {
      throw new Error(`封包前校验失败：缺少原生组件 ${targetBinExe}`);
    }
  }

  // 同步目标 OpenFlux-Hub.exe 的 Windows PE 版本号与品牌元数据
  const peMeta = resolveTargetVersionMetadata({
    channel: isBeta ? 'beta' : 'release',
    explicitVersion: version,
    rootDir: ROOT_DIR,
    pkgPath: PKG_PATH,
  });
  const preferredExe = path.join(targetAppDir, 'OpenFlux-Hub.exe');
  const legacyExe = path.join(targetAppDir, 'AstraFlux-HUB.exe');
  const targetMainExe = fs.existsSync(preferredExe) ? preferredExe : legacyExe;
  const pePatchRes = patchExeVersion(targetMainExe, { ...peMeta, iconPath: ICON_PATH });
  if (pePatchRes.ok) {
    console.log(`      [OK] 已同步主程序 PE 版本 ${peMeta.peVersion} (ProductVersion: ${peMeta.productVersion}) -> ${path.basename(targetAppDir)}/${path.basename(targetMainExe)}`);
  } else if (pePatchRes.reason === 'locked') {
    console.warn(`      ! [EBUSY] 主程序正在运行中，跳过 PE 版本写入: ${targetMainExe}`);
  } else {
    console.warn(`      ! 未找到目标主程序，跳过 PE 版本写入: ${targetMainExe}`);
  }

  // 2. 检查并定位 Inno Setup 编译器
  console.log(`[2/4] 正在检测 Inno Setup 官方编译器环境...`);
  const isccBin = ISCC_PATHS.find(p => fs.existsSync(p));
  if (!isccBin) {
    throw new Error('未检测到 Inno Setup 6 编译器 (ISCC.exe)！请先运行: winget install --id JRSoftware.InnoSetup -e');
  }
  console.log(`      [OK] 成功载入官方 Inno Setup 编译器: ${isccBin}`);

  // 3. 调用 Inno Setup 编译生成官方向导安装包 Setup.exe
  console.log(`[3/4] 正在调用 Inno Setup 编译主流向导式安装包 (LZMA2 压缩)...`);
  const setupExePath = path.join(releaseDirPath, setupExeName);
  const issScriptPath = path.join(__dirname, 'installer.iss');

  if (!fs.existsSync(issScriptPath)) {
    throw new Error(`未能定位 Inno Setup 脚本: ${issScriptPath}`);
  }

  const baseFileName = path.parse(setupExeName).name;
  const isccCmd = `"${isccBin}" /DMyAppVersion=${version} /DMyAppPeVersion=${peMeta.peVersion} /DMyAppSourceDir="${targetAppDir}" /O"${releaseDirPath}" /F"${baseFileName}" "${issScriptPath}"`;
  execSync(isccCmd, { stdio: 'inherit' });

  if (!fs.existsSync(setupExePath)) {
    throw new Error(`Inno Setup 编译完成但未能生成目标文件: ${setupExePath}`);
  }

  const setupSizeBytes = fs.statSync(setupExePath).size;
  const setupSizeMb = (setupSizeBytes / (1024 * 1024)).toFixed(2);
  console.log(`      [OK] [文件 1/3] Inno Setup 官方安装向导已生成: ${setupExeName} (${setupSizeMb} MB)`);

  // 计算安装包的 SHA-256 哈希
  const setupBuffer = fs.readFileSync(setupExePath);
  const setupSha256 = crypto.createHash('sha256').update(setupBuffer).digest('hex');

  // 4. 生成标准三件套中的另外两个文件：更新日志.md 与 manifest.json
  console.log(`[4/4] 正在生成更新日志与云端发布清单 (标准三文件规范)...`);

  // 读取或初始化云端发布配置
  const configPath = path.resolve(ROOT_DIR, '开发者云端发布工具/config.json');
  let publisherConfig = {};
  if (fs.existsSync(configPath)) {
    try {
      publisherConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (e) {}
  }

  const buildDateStr = `${now.getFullYear()}-${mm}-${dd}`;

  const defaultReleaseChangelog =
    `1. 【星闪配列兼容】新增紧凑 75% 84 键配列 LAYOUT_75_84（16+15+15+14+14+10 = 84 键，每行 16U 全对齐），覆盖 EXXGamma75 Pro 等机型并同步注册神光同步几何。\n` +
    `2. 【修复灯位错位与两灯不亮】writeLiveRgbFrame 改用 findHwCoords() 真实硬件矩阵坐标并补全 Space_1..5 跳过与 isSpaceLamp 标记，修复 layoutGeometry.js 分裂空格识别正则至 9 段，解决 FLASH75 Pro 等机型 GIF 心电图错位与神光同步 Right Alt / ArrowUp 熄灭问题。\n` +
    `3. 【关于驱动与更新体验】贡献者首选单次拉取 api.openflux.work/v1/contributors.json（静默自动同步，支持回退 GitHub API 与本地缓存），核心作者更新为 @onekuta，新增赞助感谢词、官网与 GitHub Releases 并排入口，软件更新页信息行改为左对齐固定标签列。\n` +
    `4. 【Beta 防降级与开发者生态】修复正式版切换 Beta 通道的误降级问题；新增 AI 一键适配指南、llms.txt 检索索引与极简键盘/鼠标 UI 工作区骨架模板。\n` +
    `5. 【受控原生 HID 通道与扩展刷新修复】通过官方 Rust 守护进程 openflux-daemon.exe 新增 host.nativeHid（用户态 Feature Report 与 Vendor 通道，零内核驱动、零 WinUSB、精确 VID+PID 校验与 <=1200ms 熔断），支持雷蛇 Viper V3 Pro 等纯桌面驱动外设免改本体插件化接入；同时修复本地导入 .afext 扩展执行「刷新源」后从「我的扩展」列表消失的问题并补全 webserial / webbluetooth / nativeHid 权限声明校验。`;

  const betaChangelogSummary =
    `【OpenFlux Hub Beta ${version.replace(/^beta/i, '')}】\n` +
    `1. 【星闪配列兼容】新增紧凑 75% 84 键配列（EXXGamma75 Pro），同步接入神光同步几何。\n` +
    `2. 【修复灯位错位与两灯不亮】writeLiveRgbFrame 改用 findHwCoords() 真实硬件坐标并支持 5 段分裂空格折叠，修复 FLASH75 Pro GIF 心电图错位与神光同步 Right Alt / ArrowUp 熄灭。\n` +
    `3. 【关于驱动与通道优化】接入 Cloudflare Workers 组织贡献者聚合源（自动同步）、补齐官网与 GitHub Releases 入口、修复 Beta 通道误降级并更新极简 UI 模板。\n` +
    `4. 【受控原生 HID 通道与扩展刷新修复】新增 host.nativeHid 安全桥接纯桌面驱动外设（如雷蛇 Viper V3 Pro），并修复本地导入 .afext 扩展刷新源后从「我的扩展」列表消失的问题。`;

  const changelogText = isBeta ? betaChangelogSummary : defaultReleaseChangelog;

  // 4.1 生成「更新日志.md」
  const betaChangelogMd = `# OpenFlux Hub 测试版更新日志 - ${version}

- **发布版本**：${version} (构建码: ${timeCode})
- **版本渠道**：Beta 测试版专属通道 (channel-beta)
- **发布日期**：${now.toLocaleDateString('zh-CN')}
- **支持架构**：Windows 10 / 11 (x64)
- **安装包架构**：Inno Setup 6 官方原生现代向导 (Setup Wizard)

> **测试版免责须知**：
> Beta 测试版包含实验中的最新特性与同步协议，可能存在未捕获 Bug 或配置重置，若产生软件故障或设备损坏与开发者无关。

---

## 本次改动摘要

1. **【星闪配列兼容】**：新增紧凑 75% 84 键配列 \`LAYOUT_75_84\`（\`16+15+15+14+14+10 = 84\` 键，每行 16U 全对齐），覆盖 \`EXXGamma75 Pro\` 等机型并同步接入神光同步几何。
2. **【修复灯位错位与两灯不亮】**：\`writeLiveRgbFrame\` 改用 \`findHwCoords()\` 真实硬件矩阵坐标并补全 \`Space_1..5\` 跳过与 \`isSpaceLamp\` 标记；\`layoutGeometry.js\` 分裂空格识别正则扩展至 \`space_[1-9]\`，解决 \`FLASH75 Pro\` GIF 心电图错位及神光同步 \`Right Alt\` / \`ArrowUp\` 熄灭。
3. **【贡献者聚合源与界面精修】**：首选单次拉取 \`https://api.openflux.work/v1/contributors.json\`（失败自动回退 GitHub API 与本地缓存），隐藏手动刷新改为静默自动同步；核心维护账号切换为 \`@onekuta\`，新增赞助感谢词、官网与 GitHub Releases 并排入口；软件更新信息行改为左对齐固定标签列。
4. **【Beta 防降级与开发者生态】**：修复正式版切至 Beta 通道时 \`compareAppVersions()\` 误推送降级的问题；新增 \`AI_DEVICE_ADAPTER_GUIDE.md\`、\`docs/llms.txt\` 与极简键盘/鼠标 UI 骨架模板。
5. **【受控原生 HID 通道与扩展刷新修复】**：通过官方 Rust 守护进程 \`openflux-daemon.exe\` 新增 \`host.nativeHid\`（用户态 Feature Report 与 Vendor 通道，零内核驱动、零 WinUSB、精确 VID+PID 校验与 <=1200ms 熔断），支持雷蛇 Viper V3 Pro 等纯桌面驱动外设免改本体插件化接入；同时修复本地导入 \`.afext\` 扩展执行「刷新源」后从「我的扩展」列表消失的问题并补全 \`webserial\` / \`webbluetooth\` / \`nativeHid\` 权限声明校验。

---

## 安装包文件信息
- **文件名称**：\`${setupExeName}\`
- **文件体积**：\`${setupSizeMb} MB\` (\`${setupSizeBytes}\` 字节)
- **构建代码**：\`${timeCode}\`
- **SHA-256 哈希值**：\`${setupSha256}\`
`;

  const releaseChangelogMd = `# OpenFlux Hub 更新日志 - V${version}

- **发布版本**：V${version} (构建码: ${timeCode})
- **发布日期**：${now.toLocaleDateString('zh-CN')}
- **支持架构**：Windows 10 / 11 (x64)
- **安装包架构**：Inno Setup 6 官方原生现代向导 (Setup Wizard)

---

## 本次改动摘要

1. **【星闪配列兼容】**：新增紧凑 75% 84 键配列 \`LAYOUT_75_84\`（\`16+15+15+14+14+10 = 84\` 键，每行 16U 全对齐），覆盖 \`EXXGamma75 Pro\` 等机型并同步注册神光同步几何。
2. **【修复灯位错位与两灯不亮】**：\`writeLiveRgbFrame\` 改用 \`findHwCoords()\` 真实硬件矩阵坐标并补全 \`Space_1..5\` 跳过与 \`isSpaceLamp\` 标记；\`layoutGeometry.js\` 分裂空格识别正则扩展至 \`space_[1-9]\`，解决 \`FLASH75 Pro\` GIF 心电图错位与神光同步 \`Right Alt\` / \`ArrowUp\` 熄灭问题。
3. **【贡献者聚合源与界面精修】**：首选单次拉取 \`https://api.openflux.work/v1/contributors.json\`（失败自动回退 GitHub API 与本地缓存），隐藏手动刷新改为静默自动同步；核心维护账号更新为 \`@onekuta\`，新增赞助感谢词、官网（\`https://openflux.work\`）与 GitHub Releases 并排入口；软件更新页信息行改为左对齐固定标签列。
4. **【Beta 防降级与开发者生态】**：修复正式版切换至 Beta 通道时的误降级问题；新增 \`AI_DEVICE_ADAPTER_GUIDE.md\`、\`docs/llms.txt\` 与极简键盘/鼠标 UI 工作区骨架模板。
5. **【受控原生 HID 通道与扩展刷新修复】**：通过官方 Rust 守护进程 \`openflux-daemon.exe\` 新增 \`host.nativeHid\`（用户态 Feature Report 与 Vendor 通道，零内核驱动、零 WinUSB、精确 VID+PID 校验与 <=1200ms 熔断），支持雷蛇 Viper V3 Pro 等纯桌面驱动外设免改本体插件化接入；同时修复本地导入 \`.afext\` 扩展执行「刷新源」后从「我的扩展」列表消失的问题并补全 \`webserial\` / \`webbluetooth\` / \`nativeHid\` 权限声明校验。

---

## 安装包文件信息
- **文件名称**：\`${setupExeName}\`
- **文件体积**：\`${setupSizeMb} MB\` (\`${setupSizeBytes}\` 字节)
- **构建代码**：\`${timeCode}\`
- **SHA-256 哈希值**：\`${setupSha256}\`
`;

  const changelogMdContent = isBeta ? betaChangelogMd : releaseChangelogMd;

  const changelogFilePath = path.join(releaseDirPath, '更新日志.md');
  fs.writeFileSync(changelogFilePath, changelogMdContent, 'utf-8');
  console.log(`      [OK] [文件 2/3] 更新日志已生成: 更新日志.md`);

  // 4.1.1 写入 SHA256.txt
  fs.writeFileSync(path.join(releaseDirPath, 'SHA256.txt'), setupSha256.toUpperCase(), 'utf-8');

  // 同步复制到根目录下的 software/ 或 software(beta)/（先读取已有 manifest 保留最新 libVersion 与 totalDevices）
  const rootSoftwareDir = isBeta ? path.join(ROOT_DIR, 'software(beta)') : path.join(ROOT_DIR, 'software');
  let existingManifest = {};
  try {
    const existingManifestPath = path.join(rootSoftwareDir, 'manifest.json');
    if (fs.existsSync(existingManifestPath)) {
      existingManifest = JSON.parse(fs.readFileSync(existingManifestPath, 'utf-8'));
    }
  } catch (e) {}

  // 4.2 生成「manifest.json」清单
  const targetTag = isBeta ? version : `v${version}`;
  const manifestData = {
    manifestVersion: '1.4.1',
    appVersion: version,
    buildTimeCode: timeCode,
    buildDate: buildDateStr,
    channel: isBeta ? 'beta' : 'release',
    prerelease: isBeta,
    appDownloadUrl: `https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases/download/${targetTag}/${setupExeName}`,
    cdnDownloadUrl: `https://gh-fast.top/https://github.com/OpenFlux-Hub/openflux-hub/releases/download/${targetTag}/${setupExeName}`,
    githubDownloadUrl: `https://github.com/OpenFlux-Hub/openflux-hub/releases/download/${targetTag}/${setupExeName}`,
    appReleaseUrl: `https://github.com/OpenFlux-Hub/openflux-hub/releases/tag/${targetTag}`,
    appChangelog: changelogText,
    appForceUpdate: false,
    appFileSize: `${setupSizeMb} MB`,
    setupSha256: setupSha256,
    libVersion: existingManifest.libVersion || publisherConfig.dbRelease?.libVersion || '2026.12.07.1',
    libDownloadUrl:
      existingManifest.libDownloadUrl && !existingManifest.libDownloadUrl.includes('gitee.com')
        ? existingManifest.libDownloadUrl
        : 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases/download/database-latest/device_database.spkdb',
    totalDevices: existingManifest.totalDevices || 638,
    updatedAt: new Date().toISOString()
  };

  const manifestFilePath = path.join(releaseDirPath, 'manifest.json');
  fs.writeFileSync(manifestFilePath, JSON.stringify(manifestData, null, 2), 'utf-8');
  console.log(`      [OK] [文件 3/3] 云端发布更新清单已生成: manifest.json`);

  if (!fs.existsSync(rootSoftwareDir)) {
    fs.mkdirSync(rootSoftwareDir, { recursive: true });
  }
  fs.writeFileSync(path.join(rootSoftwareDir, 'manifest.json'), JSON.stringify(manifestData, null, 2), 'utf-8');
  fs.writeFileSync(path.join(rootSoftwareDir, '更新日志.md'), changelogMdContent, 'utf-8');
  console.log(`      [OK] 已同步更新云端目录清单: ${isBeta ? 'software(beta)/' : 'software/'}`);

  // 仅在正式版发布时将最新文件大小写回 开发者云端发布工具/config.json，避免 Beta 覆盖正式通道配置
  if (!isBeta && fs.existsSync(configPath)) {
    try {
      publisherConfig.appRelease = publisherConfig.appRelease || {};
      publisherConfig.appRelease.appVersion = version;
      publisherConfig.appRelease.fileSize = `${setupSizeMb} MB`;
      publisherConfig.appRelease.appDownloadUrl = manifestData.appDownloadUrl;
      fs.writeFileSync(configPath, JSON.stringify(publisherConfig, null, 2), 'utf-8');
    } catch (e) {}
  }

  console.log('\n========================================================');
  console.log(`V${version} 版本发布包已全部封装至「标准三文件」结构 (Inno Setup):`);
  console.log(`文件夹目录: installers/${categoryDir}/${releaseDirName}/`);
  console.log(`   ├── 1. 更新日志.md`);
  console.log(`   ├── 2. ${setupExeName} (${setupSizeMb} MB)`);
  console.log(`   └── 3. manifest.json (可直接上传至云端发布工具)`);
  console.log('========================================================\n');
  console.log('【用户确认门禁】：');
  console.log('请开发者在本地双击测试安装包并核验功能。');
  console.log('在开发者确认没问题之前，严禁直接执行 git push 或推送远端更新！\n');
}

main().catch(err => {
  console.error('[打包流程致命错误]', err);
  process.exit(1);
});
