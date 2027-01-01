// 纯 ESM 版本与构建时间码比较工具 (不依赖浏览器/Electron，供 updaterService / App / Node 单元测试共用)

export const FALLBACK_APP_VERSION = '1.3.2';
export const FALLBACK_BUILD_TIMECODE = '27.01.01';
export const FALLBACK_BETA_VERSION = 'beta0.27.01.01';
export const FALLBACK_BETA_TIMECODE = '27.01.01';

// 计算当前日期的默认 Beta 版本号格式：beta0.YY.MM.DD
export function getFormattedBetaVersion(date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `beta0.${yy}.${mm}.${dd}`;
}

// 解析任意版本字符串或日期格式为整数时间码 (如 "26.10.23" -> 26102301, "beta0.26.11.01.2" -> 26110102)
// 引入 8 位时间码：前 6 位为年月日 (YYMMDD)，后 2 位为同日构建序号 (01-99)
export function parseTimeCode(val) {
  if (!val) return 0;
  const s = String(val).trim();
  // 1. beta0.YY.MM.DD 或 beta0.YY.MM.DD.X
  const betaM = s.match(/beta\d*[\.-](\d{2})\.(\d{1,2})\.(\d{1,2})(?:\.(\d+))?/i);
  if (betaM) {
    const yy = parseInt(betaM[1], 10);
    const mm = parseInt(betaM[2], 10);
    const dd = parseInt(betaM[3], 10);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const rev = betaM[4] ? parseInt(betaM[4], 10) : 1;
      const base = yy * 10000 + mm * 100 + dd;
      return base * 100 + Math.min(99, Math.max(1, rev));
    }
  }
  // 2. YY.MM.DD 或 YY.MM.DD.X (仅匹配合法年份>=20与合法月日，避免将 10.1.7 等两位数主版本号误判为时间码)
  const dotM = s.match(/(?:^|[^\d.])(?:20)?(\d{2})\.(\d{1,2})\.(\d{1,2})(?:\.(\d+))?(?:$|[^\d.])/);
  if (dotM) {
    const yy = parseInt(dotM[1], 10);
    const mm = parseInt(dotM[2], 10);
    const dd = parseInt(dotM[3], 10);
    if (yy >= 20 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const rev = dotM[4] ? parseInt(dotM[4], 10) : 1;
      const base = yy * 10000 + mm * 100 + dd;
      return base * 100 + Math.min(99, Math.max(1, rev));
    }
  }
  // 3. 20YY-MM-DD 或 ISO 字符串
  const dashM = s.match(/(?:20)?(\d{2})-(\d{1,2})-(\d{1,2})/);
  if (dashM) {
    const yy = parseInt(dashM[1], 10);
    const mm = parseInt(dashM[2], 10);
    const dd = parseInt(dashM[3], 10);
    if (yy >= 20 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const base = yy * 10000 + mm * 100 + dd;
      return base * 100 + 1;
    }
  }
  return 0;
}

// 将整数时间码或日期还原为标准 YY.MM.DD 或 YY.MM.DD.X 显示格式
export function formatTimeCode(val) {
  if (!val) return '';
  const num = typeof val === 'number' ? val : parseTimeCode(val);
  if (!num) return String(val);
  const s = String(num).padStart(8, '0');
  const yy = s.slice(0, 2);
  const mm = s.slice(2, 4);
  const dd = s.slice(4, 6);
  const rev = parseInt(s.slice(6, 8), 10);
  return rev > 1 ? `${yy}.${mm}.${dd}.${rev}` : `${yy}.${mm}.${dd}`;
}

// 语义化版本号比对工具 (v1.1.7 > v1.1.6)
export function compareSemver(v1, v2) {
  if (!v1 || !v2) return 0;
  const clean1 = (String(v1).trim().replace(/^[vV]/, '')).split('.').map(n => parseInt(n, 10) || 0);
  const clean2 = (String(v2).trim().replace(/^[vV]/, '')).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(clean1.length, clean2.length); i++) {
    const num1 = clean1[i] || 0;
    const num2 = clean2[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

// 版本更新可用性判定：根据当前渠道 (release 或 beta) 判定是否有新版本，严格防止倒退与降级
export function compareAppVersions(cloudVer, localVer, channel = 'release', cloudManifest = null, localTimeCode = null) {
  if (!cloudVer) {
    return { hasUpdate: false, reason: 'no_cloud_version' };
  }
  const sCloud = String(cloudVer).trim();
  const sLocal = String(localVer || '').trim();
  const isLocalBeta = sLocal.toLowerCase().startsWith('beta');

  // 提取云端与本地的时间码 (整数，可直接比大小)
  // 当本地为 Beta 版且未显式传入 localTimeCode 时，优先从 sLocal 解析时间码，再回退 FALLBACK_BUILD_TIMECODE
  const cloudTimeCodeRaw = cloudManifest?.buildTimeCode || cloudManifest?.buildDate || sCloud;
  const cloudTimeNum = parseTimeCode(cloudTimeCodeRaw) || parseTimeCode(cloudManifest?.updatedAt);
  const explicitLocalTimeNum = parseTimeCode(localTimeCode);
  const localTimeNum =
    explicitLocalTimeNum ||
    (isLocalBeta ? parseTimeCode(sLocal) : 0) ||
    parseTimeCode(FALLBACK_BUILD_TIMECODE);
  const isCloudBeta = sCloud.toLowerCase().startsWith('beta');

  if (channel === 'beta') {
    // 场景 A：本地当前运行的是【正式稳定版】
    if (!isLocalBeta) {
      if (!isCloudBeta) {
        // 云端 Beta 清单指向非 beta0.* 版本（例如占位指向正式版）：仅严格更高版本或同版更新构建码才允许更新
        const semverDiff = compareSemver(sCloud, sLocal);
        if (semverDiff > 0) {
          return {
            hasUpdate: true,
            cloudTimeCode: formatTimeCode(cloudTimeNum),
            localTimeCode: formatTimeCode(localTimeNum),
            isBetaUpgradeFromOfficial: true,
          };
        }
        if (semverDiff === 0 && cloudTimeNum > localTimeNum) {
          return {
            hasUpdate: true,
            isHotfix: true,
            cloudTimeCode: formatTimeCode(cloudTimeNum),
            localTimeCode: formatTimeCode(localTimeNum),
            isBetaUpgradeFromOfficial: true,
          };
        }
        return {
          hasUpdate: false,
          isBlockedByNewerOfficial: true,
          reason: 'no_newer_beta',
          blockReason: '当前已是最新，暂无更新的 Beta 测试版',
          cloudTimeCode: formatTimeCode(cloudTimeNum),
          localTimeCode: formatTimeCode(localTimeNum),
        };
      }

      // 云端是 beta0.* 版本：仅当 Beta 构建时间码严格大于本地正式版时间码时才提示升级到 Beta
      if (cloudTimeNum > localTimeNum) {
        return {
          hasUpdate: true,
          cloudTimeCode: formatTimeCode(cloudTimeNum),
          localTimeCode: formatTimeCode(localTimeNum),
          isBetaUpgradeFromOfficial: true,
        };
      }
      return {
        hasUpdate: false,
        isBlockedByNewerOfficial: true,
        reason: 'no_newer_beta',
        blockReason: '当前已是最新，暂无更新的 Beta 测试版',
        cloudTimeCode: formatTimeCode(cloudTimeNum),
        localTimeCode: formatTimeCode(localTimeNum),
      };
    }

    // 场景 B：本地运行的已经是【Beta 测试版】
    if (cloudTimeNum > localTimeNum) {
      return {
        hasUpdate: true,
        cloudTimeCode: formatTimeCode(cloudTimeNum),
        localTimeCode: formatTimeCode(localTimeNum),
      };
    }
    if (cloudTimeNum === localTimeNum && isCloudBeta && sCloud !== sLocal && compareSemver(sCloud, sLocal) > 0) {
      return {
        hasUpdate: true,
        cloudTimeCode: formatTimeCode(cloudTimeNum),
        localTimeCode: formatTimeCode(localTimeNum),
      };
    }
    return {
      hasUpdate: false,
      reason: 'already_latest_beta',
      cloudTimeCode: formatTimeCode(cloudTimeNum),
      localTimeCode: formatTimeCode(localTimeNum),
    };
  }

  // 正式版渠道 (release)
  if (isLocalBeta) {
    // Beta 防降级锁定：仅当正式版构建时间码严格大于本地 Beta 构建时间码时才允许升级，禁止使用 compareSemver 拿 1.x 与 beta0.* 比对
    if (cloudTimeNum > localTimeNum) {
      return {
        hasUpdate: true,
        cloudTimeCode: formatTimeCode(cloudTimeNum),
        localTimeCode: formatTimeCode(localTimeNum),
      };
    }
    return {
      hasUpdate: false,
      cannotDowngradeFromBeta: true,
      reason: 'beta_cannot_downgrade_to_older_release',
      cloudTimeCode: formatTimeCode(cloudTimeNum),
      localTimeCode: formatTimeCode(localTimeNum),
    };
  }

  // 本地是正式版，云端是正式版：优先语义化版本号，若版本号相同则比对构建时间码
  const semverDiff = compareSemver(sCloud, sLocal);
  if (semverDiff > 0) {
    return {
      hasUpdate: true,
      cloudTimeCode: formatTimeCode(cloudTimeNum),
      localTimeCode: formatTimeCode(localTimeNum),
    };
  } else if (semverDiff === 0 && cloudTimeNum > localTimeNum) {
    return {
      hasUpdate: true,
      isHotfix: true,
      cloudTimeCode: formatTimeCode(cloudTimeNum),
      localTimeCode: formatTimeCode(localTimeNum),
    };
  }

  return {
    hasUpdate: false,
    reason: 'already_latest_release',
    cloudTimeCode: formatTimeCode(cloudTimeNum),
    localTimeCode: formatTimeCode(localTimeNum),
  };
}
