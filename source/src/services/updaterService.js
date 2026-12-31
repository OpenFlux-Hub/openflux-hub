/**
 * AstraFlux-HUB 云端更新与离线库升级服务 (只读客户端模式)
 * 安全原则：
 * 客户端严禁存储任何云端写操作 Token 或密钥！只执行公开的只读 HTTP GET 检查。
 * 数据库更新与软件本体更新物理隔离：
 * - 数据库更新专属目录：database/ (database/manifest.json, database/device_database.spkdb)
 * - 软件本体更新专属目录：software/ (software/manifest.json)
 */

import { customDeviceRegistry } from './customDeviceRegistry.js';
import { axisService } from './axisService.js';
import JSZip from 'jszip';
import {
  FALLBACK_APP_VERSION,
  FALLBACK_BUILD_TIMECODE as DEFAULT_FALLBACK_BUILD_TIMECODE,
  FALLBACK_BETA_VERSION,
  FALLBACK_BETA_TIMECODE,
  getFormattedBetaVersion,
  parseTimeCode,
  formatTimeCode,
  compareAppVersions as compareAppVersionsPure,
} from '../utils/appVersion.js';

export { getFormattedBetaVersion, parseTimeCode, formatTimeCode };

const UPDATER_SETTINGS_KEY = 'SPARKLINK_OTA_UPDATER_SETTINGS_V2';

// 默认腾讯 CNB 仓库与仓库根目录 Raw 清单（主通道；滚动 Release 作为二级回退）
export const CNB_DEFAULT_REPO_SLUG = 'OpenFlux-Hub/openflux-hub';

export function buildCnbChannelUrls(repoSlug = CNB_DEFAULT_REPO_SLUG) {
  const clean = String(repoSlug || CNB_DEFAULT_REPO_SLUG)
    .trim()
    .replace(/^https?:\/\/cnb\.cool\//i, '')
    .replace(/\/+$/g, '')
    .replace(/^\/+/g, '');
  const slug = clean || CNB_DEFAULT_REPO_SLUG;
  return {
    repoSlug: slug,
    dbUrl: `https://cnb.cool/${slug}/-/git/raw/main/database/manifest.json`,
    appUrl: `https://cnb.cool/${slug}/-/git/raw/main/software/manifest.json`,
    betaAppUrl: `https://cnb.cool/${slug}/-/git/raw/main/software(beta)/manifest.json`,
    releasesPage: `https://cnb.cool/${slug}/-/releases`,
  };
}

const DEFAULT_CNB_URLS = buildCnbChannelUrls(CNB_DEFAULT_REPO_SLUG);

// 主默认通道：腾讯 CNB 仓库根目录清单（直接推送 main 即可生效，无需改发布页）
export const DEFAULT_DB_URL = DEFAULT_CNB_URLS.dbUrl;
export const DEFAULT_APP_URL = DEFAULT_CNB_URLS.appUrl;
export const DEFAULT_BETA_APP_URL = DEFAULT_CNB_URLS.betaAppUrl;
export const CNB_RELEASES_PAGE = DEFAULT_CNB_URLS.releasesPage;
const DEFAULT_MANIFEST_URL = DEFAULT_CNB_URLS.appUrl;

// 二级回退：腾讯 CNB 滚动 Release 通道（兼容旧版发版工具产物）
export const CNB_RELEASE_FALLBACK_DB_URL = 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases/download/database-latest/manifest.json';
export const CNB_RELEASE_FALLBACK_APP_URL = 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases/download/channel-software/manifest.json';
export const CNB_RELEASE_FALLBACK_BETA_APP_URL = 'https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases/download/channel-beta/manifest.json';

// 镜像与旧源兜底（过渡期保障老版本用户与极端网络容灾）
export const GITHUB_FALLBACK_DB_URL = 'https://raw.githubusercontent.com/OpenFlux-Hub/openflux-hub/main/database/manifest.json';
export const GITHUB_FALLBACK_APP_URL = 'https://raw.githubusercontent.com/OpenFlux-Hub/openflux-hub/main/software/manifest.json';
export const GITHUB_FALLBACK_BETA_APP_URL = 'https://raw.githubusercontent.com/OpenFlux-Hub/openflux-hub/main/software(beta)/manifest.json';
export const GITHUB_RELEASES_PAGE = 'https://github.com/OpenFlux-Hub/openflux-hub/releases';

export const LEGACY_GITEE_DB_URL = 'https://gitee.com/Kutaze/astra-flux-hub/raw/main/database/manifest.json';
export const LEGACY_GITEE_APP_URL = 'https://gitee.com/Kutaze/astra-flux-hub/raw/main/software/manifest.json';
export const LEGACY_GITEE_BETA_APP_URL = 'https://gitee.com/Kutaze/astra-flux-hub/raw/main/software(beta)/manifest.json';
export const LEGACY_GITEE_RELEASES_PAGE = 'https://gitee.com/Kutaze/astra-flux-hub/releases';

const OFFICIAL_DB_DEFAULT_SET = new Set([
  DEFAULT_DB_URL,
  CNB_RELEASE_FALLBACK_DB_URL,
  GITHUB_FALLBACK_DB_URL,
  LEGACY_GITEE_DB_URL,
]);
const OFFICIAL_APP_DEFAULT_SET = new Set([
  DEFAULT_APP_URL,
  CNB_RELEASE_FALLBACK_APP_URL,
  GITHUB_FALLBACK_APP_URL,
  LEGACY_GITEE_APP_URL,
]);
const OFFICIAL_BETA_DEFAULT_SET = new Set([
  DEFAULT_BETA_APP_URL,
  CNB_RELEASE_FALLBACK_BETA_APP_URL,
  GITHUB_FALLBACK_BETA_APP_URL,
  LEGACY_GITEE_BETA_APP_URL,
]);

function isLegacyCnbReleaseDefaultUrl(url, kind) {
  const clean = String(url || '').trim();
  if (kind === 'db') return clean === CNB_RELEASE_FALLBACK_DB_URL;
  if (kind === 'beta') return clean === CNB_RELEASE_FALLBACK_BETA_APP_URL;
  if (kind === 'app') return clean === CNB_RELEASE_FALLBACK_APP_URL;
  return false;
}

function isLegacyGiteeDefaultUrl(url, kind) {
  const clean = String(url || '').trim();
  if (!/^https?:\/\/gitee\.com\/kutaze\/astra-flux-hub\/raw\/(main|master)\//i.test(clean)) {
    return false;
  }
  const lower = clean.toLowerCase();
  if (kind === 'db') return lower.includes('/database/manifest.json');
  if (kind === 'beta') return lower.includes('/software(beta)/manifest.json');
  if (kind === 'app') return lower.includes('/software/manifest.json');
  return false;
}

export function buildManifestCandidates(primaryUrl, kind = 'app') {
  const clean = String(primaryUrl || '').trim();
  const defaults =
    kind === 'db'
      ? [DEFAULT_DB_URL, CNB_RELEASE_FALLBACK_DB_URL, GITHUB_FALLBACK_DB_URL, LEGACY_GITEE_DB_URL]
      : kind === 'beta'
        ? [DEFAULT_BETA_APP_URL, CNB_RELEASE_FALLBACK_BETA_APP_URL, GITHUB_FALLBACK_BETA_APP_URL, LEGACY_GITEE_BETA_APP_URL]
        : [DEFAULT_APP_URL, CNB_RELEASE_FALLBACK_APP_URL, GITHUB_FALLBACK_APP_URL, LEGACY_GITEE_APP_URL];
  const officialSet =
    kind === 'db'
      ? OFFICIAL_DB_DEFAULT_SET
      : kind === 'beta'
        ? OFFICIAL_BETA_DEFAULT_SET
        : OFFICIAL_APP_DEFAULT_SET;

  if (!clean) return [...defaults];
  // 开发者自定义的私有地址：只请求该地址，不越权回退到官方仓库
  if (!officialSet.has(clean) && !isLegacyGiteeDefaultUrl(clean, kind)) {
    return [clean];
  }
  return Array.from(new Set([clean, ...defaults]));
}

export async function fetchJsonWithFallback(urls, fetchImpl = fetch) {
  const candidates = Array.from(
    new Set((Array.isArray(urls) ? urls : [urls]).map((u) => String(u || '').trim()).filter(Boolean))
  );
  let lastError = null;
  for (const baseUrl of candidates) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    try {
      const resp = await fetchImpl(`${baseUrl}${sep}_t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) {
        lastError = new Error(`HTTP ${resp.status} (${baseUrl})`);
        continue;
      }
      const json = await resp.json();
      return { json, sourceUrl: baseUrl };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError || new Error('所有更新源均不可用');
}

const CURRENT_APP_VERSION = FALLBACK_APP_VERSION;
// 兜底用的构建时间码（仅在拿不到 resources/build-info.json 时使用）
const FALLBACK_BUILD_TIMECODE = DEFAULT_FALLBACK_BUILD_TIMECODE;
// * 运行时从 build-info.json 注入的真实构建码。之前比较版本时直接用硬编码常量，
//   导致「同版本重打包」（1.1.7 构建码 26.11.01.2）永远被判为有更新。
let RUNTIME_BUILD_TIMECODE = '';
const getLocalBuildTimeCode = () => RUNTIME_BUILD_TIMECODE || FALLBACK_BUILD_TIMECODE;
const CURRENT_APP_BUILD_TIMECODE = FALLBACK_BUILD_TIMECODE;
const DEFAULT_LIB_VERSION = '2026.11.01.1';

// 版本更新可用性判定：根据当前渠道 (release 或 beta) 判定是否有新版本，严格防止倒退与回退
export function compareAppVersions(cloudVer, localVer, channel = 'release', cloudManifest = null, localTimeCode = null) {
  const isLocalBeta = String(localVer || '').trim().toLowerCase().startsWith('beta');
  const effectiveLocalTimeCode = localTimeCode || (isLocalBeta && parseTimeCode(localVer) ? null : getLocalBuildTimeCode());
  return compareAppVersionsPure(cloudVer, localVer, channel, cloudManifest, effectiveLocalTimeCode);
}

// 保持向下兼容的老函数名
function compareVersions(cloudVer, localVer, channel = 'release', cloudManifest = null, localTimeCode = CURRENT_APP_BUILD_TIMECODE) {
  return compareAppVersions(cloudVer, localVer, channel, cloudManifest, localTimeCode).hasUpdate;
}

class UpdaterService {
  constructor() {
    this.runtimeInfo = null;
    this.cleanOutdatedBeta();
    this.settings = this.loadSettings();
    this.initRuntimeVersion();
  }

  // 初始化从 Electron 底层只读获取真实生效的打包版本与渠道 (build-info.json 权威数据)
  initRuntimeVersion() {
    if (typeof window !== 'undefined' && window.electronAPI?.getAppVersion) {
      window.electronAPI.getAppVersion().then((info) => {
        if (info && info.version) {
          this.setRuntimeVersionInfo(info);
        }
      }).catch(() => {});
    }
  }

  // 运行时注入生效版本信息（由 App.jsx 启动或 Electron IPC 提供）
  setRuntimeVersionInfo(info) {
    if (!info || !info.version) return;
    const versionStr = String(info.version).trim();
    const isBetaVer = !!(info.isBeta || /beta|alpha|rc/i.test(versionStr));
    const channelStr = info.channel || (isBetaVer ? 'beta' : 'release');

    // * 记录安装包自带的构建时间码，供版本比较使用（同版本热修复构建靠它区分）
    const buildCode = String(info.buildTimeCode || '').trim();
    if (buildCode) RUNTIME_BUILD_TIMECODE = buildCode;

    this.runtimeInfo = {
      version: versionStr,
      channel: channelStr,
      isBeta: isBetaVer,
      buildTimeCode: buildCode || undefined,
    };

    if (isBetaVer) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('sparklink_hub_channel', 'beta');
          window.localStorage.setItem('sparklink_hub_installed_beta_version', versionStr);
        }
      } catch {}
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', {
        detail: { type: 'app', version: versionStr, channel: channelStr }
      }));
    }
  }

  // 判断当前物理安装包是否本身就是 Beta 测试版（与安装包硬绑定）
  isCurrentInstalledBeta() {
    if (this.runtimeInfo) {
      return !!this.runtimeInfo.isBeta || String(this.runtimeInfo.version).toLowerCase().startsWith('beta') || this.runtimeInfo.channel === 'beta';
    }
    return false;
  }

  // 自动清理低于或等于当前正式构建时间码的过期 Beta 缓存
  cleanOutdatedBeta() {
    if (this.isCurrentInstalledBeta()) return;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem('sparklink_hub_installed_beta_version');
        if (saved) {
          const betaCode = parseTimeCode(saved);
          const curCode = parseTimeCode(getLocalBuildTimeCode());
          if (curCode > betaCode) {
            window.localStorage.removeItem('sparklink_hub_installed_beta_version');
            window.localStorage.setItem('sparklink_hub_channel', 'release');
          }
        }
      }
    } catch {}
  }

  loadSettings() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem(UPDATER_SETTINGS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          // 自动纠偏旧版缓存中残留的 /raw/master/ 分支链接至 /raw/main/
          if (parsed.manifestUrl?.includes('/raw/master/')) {
            parsed.manifestUrl = parsed.manifestUrl.replace('/raw/master/', '/raw/main/');
          }
          if (parsed.dbUpdateUrl?.includes('/raw/master/')) {
            parsed.dbUpdateUrl = parsed.dbUpdateUrl.replace('/raw/master/', '/raw/main/');
          }
          if (parsed.appUpdateUrl?.includes('/raw/master/')) {
            parsed.appUpdateUrl = parsed.appUpdateUrl.replace('/raw/master/', '/raw/main/');
          }

          // 纠偏：将历史未修改的默认 Gitee 地址自动迁移至腾讯 CNB 主通道；用户自定义私有地址原样保留
          const rawAppUrl = (parsed.appUpdateUrl || '').trim();
          const rawDbUrl = (parsed.dbUpdateUrl || '').trim();
          const rawBetaUrl = (parsed.betaAppUpdateUrl || '').trim();

          const cleanAppUrl = (!rawAppUrl || rawAppUrl.includes('your_account') || rawAppUrl.endsWith('/raw/main/manifest.json') || isLegacyGiteeDefaultUrl(rawAppUrl, 'app') || isLegacyCnbReleaseDefaultUrl(rawAppUrl, 'app'))
            ? DEFAULT_APP_URL
            : rawAppUrl;

          const cleanDbUrl = (!rawDbUrl || rawDbUrl.includes('your_account') || rawDbUrl.endsWith('/raw/main/manifest.json') || isLegacyGiteeDefaultUrl(rawDbUrl, 'db') || isLegacyCnbReleaseDefaultUrl(rawDbUrl, 'db'))
            ? DEFAULT_DB_URL
            : rawDbUrl;

          const cleanBetaAppUrl = (!rawBetaUrl || rawBetaUrl.includes('your_account') || isLegacyGiteeDefaultUrl(rawBetaUrl, 'beta') || isLegacyCnbReleaseDefaultUrl(rawBetaUrl, 'beta'))
            ? DEFAULT_BETA_APP_URL
            : rawBetaUrl;

          return {
            manifestUrl: DEFAULT_MANIFEST_URL,
            dbUpdateUrl: cleanDbUrl,
            appUpdateUrl: cleanAppUrl,
            betaAppUpdateUrl: cleanBetaAppUrl,
            currentLibVersion: DEFAULT_LIB_VERSION,
            currentAppVersion: CURRENT_APP_VERSION,
            ...parsed,
            dbUpdateUrl: cleanDbUrl,
            appUpdateUrl: cleanAppUrl,
            betaAppUpdateUrl: cleanBetaAppUrl,
          };
        }
      }
    } catch (e) {}

    return {
      manifestUrl: DEFAULT_MANIFEST_URL,
      dbUpdateUrl: DEFAULT_DB_URL,
      appUpdateUrl: DEFAULT_APP_URL,
      betaAppUpdateUrl: DEFAULT_BETA_APP_URL,
      currentLibVersion: DEFAULT_LIB_VERSION,
      currentAppVersion: CURRENT_APP_VERSION,
    };
  }

  saveSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(UPDATER_SETTINGS_KEY, JSON.stringify(this.settings));
      }
    } catch (e) {
      console.error('[Updater] 保存更新配置失败:', e);
    }
  }

  getManifestUrl() {
    return this.settings.manifestUrl || DEFAULT_MANIFEST_URL;
  }

  setManifestUrl(url) {
    this.saveSettings({ manifestUrl: url ? url.trim() : '' });
  }

  getDbUpdateUrl() {
    const url = (this.settings.dbUpdateUrl || '').trim();
    if (!url || url.includes('your_account') || url.endsWith('/raw/main/manifest.json')) {
      return DEFAULT_DB_URL;
    }
    return url;
  }

  setDbUpdateUrl(url) {
    this.saveSettings({ dbUpdateUrl: url ? url.trim() : '' });
  }

  getUpdateChannel() {
    // 核心物理规则：如果当前物理安装包是 Beta 测试版（已更新覆盖安装），渠道绝对物理锁定为 'beta'，永不可退回正式版！
    if (this.isCurrentInstalledBeta()) {
      return 'beta';
    }
    // 物理安装包为正式版时，用户尚未更新覆盖安装，允许在前端选择 'beta' 尝鲜通道或保留 'release'
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem('sparklink_hub_channel') || 'release';
      }
    } catch {}
    return 'release';
  }

  setUpdateChannel(channel) {
    // 核心物理规则：如果当前物理安装包是 Beta 测试版，严禁退回正式稳定版渠道！
    if (this.isCurrentInstalledBeta()) {
      console.warn('[Updater] 当前已覆盖安装 Beta 测试版，严禁退回正式稳定版渠道！');
      return false;
    }
    if (channel === 'beta' || channel === 'release') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('sparklink_hub_channel', channel);
        }
      } catch {}
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', {
          detail: { channel }
        }));
      }
      return true;
    }
    return false;
  }

  getAppUpdateUrl() {
    const channel = this.getUpdateChannel();
    if (channel === 'beta') {
      return this.getBetaAppUpdateUrl();
    }
    const url = (this.settings.appUpdateUrl || '').trim();
    if (!url || url.includes('your_account') || url.endsWith('/raw/main/manifest.json')) {
      return DEFAULT_APP_URL;
    }
    return url;
  }

  setAppUpdateUrl(url) {
    this.saveSettings({ appUpdateUrl: url ? url.trim() : '' });
  }

  getBetaAppUpdateUrl() {
    const url = (this.settings.betaAppUpdateUrl || '').trim();
    if (!url || url.includes('your_account')) {
      return DEFAULT_BETA_APP_URL;
    }
    return url;
  }

  setBetaAppUpdateUrl(url) {
    this.saveSettings({ betaAppUpdateUrl: url ? url.trim() : '' });
  }

  applyCnbRepoPreset(repoSlug = CNB_DEFAULT_REPO_SLUG) {
    const urls = buildCnbChannelUrls(repoSlug);
    this.saveSettings({
      manifestUrl: urls.appUrl,
      dbUpdateUrl: urls.dbUrl,
      appUpdateUrl: urls.appUrl,
      betaAppUpdateUrl: urls.betaAppUrl,
    });
    return urls;
  }

  getCurrentAppVersion() {
    // 1. 若 Electron 提供了真实打包生效的版本号，以安装包物理二进制文件为最高且唯一事实来源！
    if (this.runtimeInfo?.version) {
      return this.runtimeInfo.version;
    }
    // 2. 检查当前是否为 Beta 测试版
    if (this.isCurrentInstalledBeta()) {
      return FALLBACK_BETA_VERSION;
    }
    return CURRENT_APP_VERSION;
  }

  // 获取当前运行客户端的构建时间码 (如 "26.10.22" 或 "26.11.01.2")
  getCurrentAppBuildTimeCode() {
    const ver = this.getCurrentAppVersion();
    if (this.isCurrentVersionBeta() || String(ver).toLowerCase().startsWith('beta')) {
      const code = formatTimeCode(ver);
      return code || FALLBACK_BETA_TIMECODE;
    }
    return getLocalBuildTimeCode();
  }

  // 判定当前运行的本地客户端是否已是标准 Beta 版本 (按安装后的版本号标准判定)
  isCurrentVersionBeta() {
    if (this.runtimeInfo?.isBeta) return true;
    const ver = this.getCurrentAppVersion();
    return String(ver).toLowerCase().startsWith('beta');
  }

  // 记录已安装的标准 Beta 版本号
  recordInstalledBetaVersion(version) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('sparklink_hub_installed_beta_version', version || getFormattedBetaVersion());
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: { type: 'app', version } }));
      }
    } catch {}
  }

  // 清除 Beta 版本记录 (卸载重装正式版或彻底还原时)
  clearInstalledBetaVersion() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('sparklink_hub_installed_beta_version');
      }
    } catch {}
  }

  getCurrentLibVersion() {
    return this.settings.currentLibVersion || customDeviceRegistry.currentLibVersion || DEFAULT_LIB_VERSION;
  }

  // 1. 综合比对检测：对【数据库更新链接 (database/)】与【驱动更新链接 (software/)】分别进行严格独立比对
  async checkBothVersions(options = {}) {
    const dbUrl = (options.dbUrl || this.getDbUpdateUrl() || '').trim();
    const appUrl = (options.appUrl || this.getAppUpdateUrl() || '').trim();

    const currentLib = this.getCurrentLibVersion();
    const currentApp = this.getCurrentAppVersion();
    const currentBuildTime = this.getCurrentAppBuildTimeCode();

    const result = {
      configured: true,
      currentLibVersion: currentLib,
      cloudLibVersion: null,
      cloudLibTotalDevices: null,
      hasLibUpdate: false,
      libDownloadUrl: null,
      libChangelog: null,
      libError: null,

      currentAppVersion: currentApp,
      currentAppBuildTimeCode: currentBuildTime,
      cloudAppVersion: null,
      cloudAppBuildTimeCode: null,
      hasAppUpdate: false,
      isBetaBlockedByNewerOfficial: false,
      betaBlockReason: null,
      cannotDowngradeFromBeta: false,
      appDownloadUrl: null,
      appChangelog: null,
      appFileSize: null,
      appForceUpdate: false,
      appError: null,

      rawDbData: null,
      rawManifest: null,
    };

    // ----------------------------------------------------
    // 1. 独立检查【外设适配库更新】(CNB 主源 -> GitHub 镜像 -> Legacy Gitee)
    // ----------------------------------------------------
    const targetDbUrl = dbUrl || DEFAULT_DB_URL;
    if (targetDbUrl && !targetDbUrl.includes('your_account')) {
      try {
        if (targetDbUrl.endsWith('.json')) {
          const { json, sourceUrl } = await fetchJsonWithFallback(buildManifestCandidates(targetDbUrl, 'db'));
          result.libSourceUrl = sourceUrl;
          if (Array.isArray(json.profiles)) {
            result.rawDbData = json;
            result.cloudLibVersion = json.libVersion;
            result.cloudLibTotalDevices = json.totalDevices || json.profiles.length;
            result.libChangelog = json.libChangelog || json.changelog || `收录 ${result.cloudLibTotalDevices} 款星闪方案外设 PCB`;
            result.hasLibUpdate = !!(result.cloudLibVersion && result.cloudLibVersion > currentLib);
          } else {
            result.rawManifest = json;
            result.rawDbData = null;
            if (json.libVersion) {
              result.cloudLibVersion = json.libVersion;
              result.cloudLibTotalDevices = json.totalDevices || json.profiles?.length || 0;
              result.cloudLibTotalAxes = json.totalAxes || null;
              result.libDownloadUrl =
                json.libDownloadUrl ||
                json.cnbDownloadUrl ||
                sourceUrl.replace(/manifest\.json.*$/, 'device_database.spkdb');
              result.libFallbackDownloadUrl = json.githubDownloadUrl || null;
              result.axisDownloadUrl =
                json.axisDownloadUrl ||
                json.cnbAxisDownloadUrl ||
                sourceUrl.replace(/manifest\.json.*$/, 'axis_database.json');
              result.libChangelog = json.libChangelog || json.changelog || `新增适配 ${result.cloudLibTotalDevices} 款星闪方案外设 PCB，同步收录 ${result.cloudLibTotalAxes || 222} 款轴体`;
              result.hasLibUpdate = !!(result.cloudLibVersion && result.cloudLibVersion > currentLib);
            }
          }
        } else if (targetDbUrl.endsWith('.spkdb') || targetDbUrl.endsWith('.zip')) {
          result.libDownloadUrl = targetDbUrl;
          result.libSourceUrl = targetDbUrl;
          const match = targetDbUrl.match(/V?(\d{4}\.\d{2}\.\d{1,2}(?:\.\d+)?)/i);
          result.cloudLibVersion = match ? match[1] : '最新版';
          result.hasLibUpdate = match ? match[1] > currentLib : true;
        }
      } catch (e) {
        result.libError = e.message;
      }
    }

    // ----------------------------------------------------
    // 2. 独立检查【驱动软件客户端更新】(CNB 主源 -> GitHub 镜像 -> Legacy Gitee)
    // ----------------------------------------------------
    const channel = this.getUpdateChannel();
    const targetAppUrl = appUrl || (channel === 'beta' ? DEFAULT_BETA_APP_URL : DEFAULT_APP_URL);
    let appCheckedSuccess = false;
    result.channel = channel;

    if (targetAppUrl && !targetAppUrl.includes('your_account')) {
      try {
        if (targetAppUrl.endsWith('.json')) {
          const { json, sourceUrl } = await fetchJsonWithFallback(
            buildManifestCandidates(targetAppUrl, channel === 'beta' ? 'beta' : 'app')
          );
          result.rawManifest = json;
          result.appSourceUrl = sourceUrl;
          if (json.appVersion) {
            result.cloudAppVersion = json.appVersion;
            result.appChangelog = json.appChangelog || '';
            result.appFileSize = json.appFileSize || '';
            result.appForceUpdate = !!json.appForceUpdate;

            // 提取云端与本地时间码
            const cloudBuildTime = json.buildTimeCode || formatTimeCode(json.buildDate) || formatTimeCode(json.appVersion) || formatTimeCode(json.updatedAt) || (channel === 'beta' ? '26.10.23' : '26.10.22');
            result.cloudAppBuildTimeCode = cloudBuildTime;
            result.currentAppBuildTimeCode = currentBuildTime;

            // 智能计算/解析下载直链：优先用清单内提供的直链，若无或为通用链接，按 CNB 发行版资产格式拼装
            let download = json.appDownloadUrl || '';
            if (!download || (!download.toLowerCase().includes('.exe') && download.includes('/releases'))) {
              const tagPrefix = json.appVersion.startsWith('v') || json.appVersion.startsWith('beta') ? '' : 'v';
              download = `https://cnb.cool/${CNB_DEFAULT_REPO_SLUG}/-/releases/download/${tagPrefix}${json.appVersion}/OpenFlux-Hub_Setup_${tagPrefix}${json.appVersion}.exe`;
            }
            result.appDownloadUrl = download;

            // 执行多维度时间码与防回退判定
            const comp = compareAppVersions(result.cloudAppVersion, currentApp, channel, json, currentBuildTime);
            result.hasAppUpdate = comp.hasUpdate;
            result.isBetaBlockedByNewerOfficial = !!comp.isBlockedByNewerOfficial;
            result.betaBlockReason = comp.blockReason || null;
            result.cannotDowngradeFromBeta = !!comp.cannotDowngradeFromBeta;
            appCheckedSuccess = true;
          }
        } else if (targetAppUrl.endsWith('.exe')) {
          result.appDownloadUrl = targetAppUrl;
          result.appSourceUrl = targetAppUrl;
          const match = targetAppUrl.match(/(?:v|beta0\.)?(\d+\.\d+\.\d+)/i);
          result.cloudAppVersion = match ? match[0] : '最新版';
          const cloudBuildTime = formatTimeCode(result.cloudAppVersion) || (channel === 'beta' ? '26.10.23' : '26.10.22');
          result.cloudAppBuildTimeCode = cloudBuildTime;
          result.currentAppBuildTimeCode = currentBuildTime;
          const comp = compareAppVersions(result.cloudAppVersion, currentApp, channel, null, currentBuildTime);
          result.hasAppUpdate = comp.hasUpdate;
          result.isBetaBlockedByNewerOfficial = !!comp.isBlockedByNewerOfficial;
          result.betaBlockReason = comp.blockReason || null;
          result.cannotDowngradeFromBeta = !!comp.cannotDowngradeFromBeta;
          appCheckedSuccess = true;
        }
      } catch (e) {
        result.appError = e.message;
      }
    }

    // ----------------------------------------------------
    // 3. 兜底回退：若主通道与镜像清单均未抓到，尝试 GitHub Releases API -> Legacy Gitee Releases API
    // ----------------------------------------------------
    if (!appCheckedSuccess && channel === 'release') {
      const releaseApis = [
        {
          url: 'https://api.github.com/repos/OpenFlux-Hub/openflux-hub/releases/latest',
          buildFallbackExe: (tagVer) =>
            `https://github.com/OpenFlux-Hub/openflux-hub/releases/download/v${tagVer}/OpenFlux-Hub_Setup_v${tagVer}.exe`,
        },
        {
          url: 'https://gitee.com/api/v5/repos/kutaze/astra-flux-hub/releases/latest',
          buildFallbackExe: (tagVer) =>
            `https://gitee.com/Kutaze/astra-flux-hub/releases/download/v${tagVer}/AstraFlux-HUB_Setup_v${tagVer}.exe`,
        },
      ];
      for (const api of releaseApis) {
        try {
          const rResp = await fetch(`${api.url}?_t=${Date.now()}`, { cache: 'no-store' });
          if (!rResp.ok) continue;
          const relJson = await rResp.json();
          const tagVer = (relJson.tag_name || '').replace(/^[vV]/, '');
          if (!tagVer) continue;
          result.cloudAppVersion = tagVer;
          result.appChangelog = relJson.body || '';
          const exeAsset = relJson.assets?.find((a) => a.name?.endsWith('.exe'));
          result.appDownloadUrl = exeAsset?.browser_download_url || api.buildFallbackExe(tagVer);
          result.appSourceUrl = api.url;
          const cloudBuildTime = formatTimeCode(relJson.published_at || relJson.created_at) || '26.10.22';
          result.cloudAppBuildTimeCode = cloudBuildTime;
          result.currentAppBuildTimeCode = currentBuildTime;
          const comp = compareAppVersions(result.cloudAppVersion, currentApp, channel, { updatedAt: relJson.published_at }, currentBuildTime);
          result.hasAppUpdate = comp.hasUpdate;
          result.isBetaBlockedByNewerOfficial = !!comp.isBlockedByNewerOfficial;
          result.betaBlockReason = comp.blockReason || null;
          result.cannotDowngradeFromBeta = !!comp.cannotDowngradeFromBeta;
          result.appError = null;
          break;
        } catch (err2) {}
      }
    }

    // 默认保底下载链接
    if (!result.appDownloadUrl) {
      result.appDownloadUrl = CNB_RELEASES_PAGE;
    }

    return result;
  }

  // 2. 检查云端更新（兼顾 SettingsTab 既有调用）
  async checkForUpdates() {
    const res = await this.checkBothVersions();
    return {
      configured: true,
      hasLibUpdate: res.hasLibUpdate,
      hasAppUpdate: res.hasAppUpdate,
      manifest: {
        libVersion: res.cloudLibVersion,
        libDownloadUrl: res.libDownloadUrl,
        totalDevices: res.cloudLibTotalDevices,
        appVersion: res.cloudAppVersion,
        appDownloadUrl: res.appDownloadUrl,
        appChangelog: res.appChangelog,
      },
      currentAppVersion: res.currentAppVersion,
      currentLibVersion: res.currentLibVersion,
      error: res.libError && res.appError ? `${res.libError}; ${res.appError}` : (res.libError || res.appError),
    };
  }

  // 3. 执行【键盘数据库在线热更新】(自动下载云端 .spkdb 集合包并解包覆写本地，无需重装驱动)
  async performOnlineDbUpdate(customDbUrl = null, prefetchedDb = null) {
    let dbObj = prefetchedDb;

    if (!dbObj) {
      let targetUrl = (customDbUrl || this.getDbUpdateUrl()).trim();
      if (!targetUrl || targetUrl.includes('your_account')) {
        targetUrl = DEFAULT_DB_URL;
      }

      // 如果 targetUrl 是 manifest.json 清单，先走多源容灾拉取清单获取真实的 libDownloadUrl
      let finalLibUrl = targetUrl;
      let manifestData = null;
      if (targetUrl.endsWith('.json') || targetUrl.includes('manifest')) {
        const { json: mJson } = await fetchJsonWithFallback(buildManifestCandidates(targetUrl, 'db'));
        manifestData = mJson;
        if (mJson.libDownloadUrl || mJson.cnbDownloadUrl) {
          finalLibUrl = mJson.libDownloadUrl || mJson.cnbDownloadUrl;
        } else if (Array.isArray(mJson.profiles)) {
          dbObj = mJson;
        }
      }

      // 数据库更新清单的时候也同时把轴体库数据下载下来（CNB 失败自动回退 GitHub 镜像）
      let importedAxesCount = 0;
      const axisCandidates = Array.from(
        new Set([
          manifestData?.axisDownloadUrl,
          manifestData?.cnbAxisDownloadUrl,
          manifestData?.githubAxisDownloadUrl,
          finalLibUrl && finalLibUrl.includes('database')
            ? finalLibUrl.replace('device_database.spkdb', 'axis_database.json')
            : null,
        ].filter(Boolean))
      );
      if (axisCandidates.length > 0) {
        try {
          const { json: aJson } = await fetchJsonWithFallback(axisCandidates);
          if (aJson.format === 'sparklink-axis-catalog' || aJson.categories || aJson.switches || Array.isArray(aJson.axes)) {
            const axisRes = axisService.importAxisCatalog(aJson);
            importedAxesCount = axisRes.totalSwitches || axisRes.switchNames?.length || 0;
            console.log(`[UpdaterService] 已同步拉取并更新云端轴体库: ${importedAxesCount} 款轴体`);
          }
        } catch (axisErr) {
          console.warn('[UpdaterService] 同步拉取云端轴体库略过:', axisErr);
        }
      }

      // 下载 finalLibUrl 对应的实体文件 (.spkdb / .json)，失败时回退 githubDownloadUrl
      if (!dbObj) {
        const libCandidates = Array.from(
          new Set([finalLibUrl, manifestData?.githubDownloadUrl].filter(Boolean))
        );
        let resp = null;
        let usedLibUrl = finalLibUrl;
        let lastErr = null;
        for (const candidateUrl of libCandidates) {
          try {
            const tryResp = await fetch(`${candidateUrl}${candidateUrl.includes('?') ? '&' : '?'}_t=${Date.now()}`, { cache: 'no-store' });
            if (tryResp.ok) {
              resp = tryResp;
              usedLibUrl = candidateUrl;
              break;
            }
            lastErr = new Error(`HTTP ${tryResp.status}`);
          } catch (fetchErr) {
            lastErr = fetchErr;
          }
        }
        if (!resp) throw new Error(`下载外设数据库文件失败: ${lastErr?.message || '未知错误'}`);

        const arrayBuf = await resp.arrayBuffer();
        const u8 = new Uint8Array(arrayBuf);
        const isZip = (u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4B) || usedLibUrl.endsWith('.spkdb') || usedLibUrl.endsWith('.zip');

        if (isZip) {
          const res = await this.importOfflineBundle(arrayBuf, 'device_database.spkdb');
          return {
            success: true,
            count: res.count,
            importedCount: res.importedCount,
            importedAxesCount,
            libVersion: res.libVersion || manifestData?.libVersion || this.getCurrentLibVersion(),
          };
        } else {
          const text = new TextDecoder('utf-8').decode(arrayBuf);
          dbObj = JSON.parse(text);
        }
      }
    }

    const result = customDeviceRegistry.importFullDatabase(dbObj);
    if (dbObj.libVersion) {
      this.saveSettings({ currentLibVersion: dbObj.libVersion });
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: { type: 'db', libVersion: dbObj.libVersion } }));
    }
    return {
      success: true,
      count: result.count,
      importedCount: result.importedCount,
      importedAxesCount: typeof importedAxesCount !== 'undefined' ? importedAxesCount : 0,
      libVersion: dbObj.libVersion || this.getCurrentLibVersion(),
    };
  }

  // 4. 解析软件本体真实 .exe 下载直链（绝不用本地旧版本号拼接）
  async resolveAppExeDownloadUrl(customAppUrl = null) {
    let finalDownloadUrl = (customAppUrl || this.getAppUpdateUrl()).trim();

    if (!finalDownloadUrl || finalDownloadUrl.includes('your_account')) {
      finalDownloadUrl = DEFAULT_APP_URL;
    }

    const channelKind = this.getUpdateChannel() === 'beta' ? 'beta' : 'app';
    const resolveFromManifestUrl = async (manifestUrl) => {
      try {
        const { json } = await fetchJsonWithFallback(buildManifestCandidates(manifestUrl, channelKind));
        if (json.appDownloadUrl) {
          return json.appDownloadUrl;
        }
        if (json.appVersion) {
          const tag = String(json.appVersion).startsWith('beta') || String(json.appVersion).startsWith('v')
            ? json.appVersion
            : `v${json.appVersion}`;
          const fileVer = String(json.appVersion).startsWith('beta')
            ? json.appVersion
            : `v${String(json.appVersion).replace(/^v/i, '')}`;
          return `https://cnb.cool/${CNB_DEFAULT_REPO_SLUG}/-/releases/download/${tag}/OpenFlux-Hub_Setup_${fileVer}.exe`;
        }
      } catch (e) {}
      return null;
    };

    if (finalDownloadUrl.endsWith('.json')) {
      const resolved = await resolveFromManifestUrl(finalDownloadUrl);
      if (resolved) finalDownloadUrl = resolved;
    }

    if (
      !finalDownloadUrl.toLowerCase().includes('.exe') &&
      (finalDownloadUrl.includes('/releases') ||
        finalDownloadUrl === CNB_RELEASES_PAGE ||
        finalDownloadUrl === GITHUB_RELEASES_PAGE ||
        finalDownloadUrl === LEGACY_GITEE_RELEASES_PAGE)
    ) {
      const channelManifest = this.getAppUpdateUrl();
      const manifestCandidate = channelManifest && channelManifest.endsWith('.json') ? channelManifest : DEFAULT_APP_URL;
      const resolved = await resolveFromManifestUrl(manifestCandidate);
      if (resolved) {
        finalDownloadUrl = resolved;
      }
    }

    return finalDownloadUrl;
  }

  // 查询本地是否已有后台预下载就绪的安装包
  async getReadyAppUpdate() {
    if (typeof window === 'undefined' || !window.electronAPI?.getReadyAppUpdate) {
      return null;
    }
    try {
      const meta = await window.electronAPI.getReadyAppUpdate();
      if (!meta || !meta.filePath) return null;
      // 若当前运行版本已经追平或超过缓存包版本，则视为已安装过，不再提示
      const curVer = String(this.getCurrentAppVersion() || '').trim();
      const readyVer = String(meta.version || '').trim();
      if (readyVer && curVer && readyVer.replace(/^v/i, '') === curVer.replace(/^v/i, '')) {
        return null;
      }
      return meta;
    } catch (e) {
      return null;
    }
  }

  // 后台静默预下载新版安装包到本地缓存目录（不退出、不打断用户）
  async prefetchAppUpdate({ version = '', downloadUrl = null } = {}) {
    if (typeof window === 'undefined' || !window.electronAPI?.downloadAppUpdateBackground) {
      return { success: false, unsupported: true };
    }
    const finalDownloadUrl = await this.resolveAppExeDownloadUrl(downloadUrl);
    const cleanUrlPath = finalDownloadUrl.split('?')[0].toLowerCase();
    if (!cleanUrlPath.endsWith('.exe')) {
      return { success: false, unsupported: true, downloadUrl: finalDownloadUrl };
    }
    const res = await window.electronAPI.downloadAppUpdateBackground({
      downloadUrl: finalDownloadUrl,
      version,
    });
    if (res?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sparklink-ready-update-changed', { detail: res }));
    }
    return res;
  }

  // 立即启动本地已预下载就绪的安装包并退出当前进程
  async installReadyAppUpdate(filePath = null) {
    if (typeof window === 'undefined' || !window.electronAPI?.installReadyAppUpdate) {
      return { success: false, error: '当前运行环境不支持直接启动本地安装包' };
    }
    return await window.electronAPI.installReadyAppUpdate(filePath ? { filePath } : undefined);
  }

  // 5. 执行【驱动软件本体在线更新】(若后台已预下载就绪则直接秒装，否则实时下载并启动覆盖安装)
  async performOnlineAppUpdate(customAppUrl = null, onProgress = null, version = '') {
    const finalDownloadUrl = await this.resolveAppExeDownloadUrl(customAppUrl);
    const cleanUrlPath = finalDownloadUrl.split('?')[0].toLowerCase();

    if (window.electronAPI?.downloadAndInstallApp && cleanUrlPath.endsWith('.exe')) {
      // 若同版本或同直链安装包已在后台下载就绪，直接触发安装无需重新下载
      const readyMeta = await this.getReadyAppUpdate();
      if (
        readyMeta &&
        (readyMeta.downloadUrl === finalDownloadUrl ||
          (version && readyMeta.version && readyMeta.version === version))
      ) {
        if (typeof onProgress === 'function') {
          onProgress({ percent: 100, receivedBytes: readyMeta.fileSize || 0, totalBytes: readyMeta.fileSize || 0 });
        }
        return await this.installReadyAppUpdate(readyMeta.filePath);
      }

      let unsubscribeProgress = null;
      if (onProgress && window.electronAPI.onDownloadProgress) {
        unsubscribeProgress = window.electronAPI.onDownloadProgress(onProgress);
      }
      try {
        return await window.electronAPI.downloadAndInstallApp({
          downloadUrl: finalDownloadUrl,
          version,
        });
      } finally {
        if (typeof unsubscribeProgress === 'function') {
          unsubscribeProgress();
        }
      }
    } else {
      if (window.electronAPI?.openExternalUrl) {
        await window.electronAPI.openExternalUrl(finalDownloadUrl);
      } else {
        window.open(finalDownloadUrl, '_blank');
      }
      return { browserOpened: true, downloadUrl: finalDownloadUrl };
    }
  }

  // 5. 核心：导入单文件离线集合包 (.spkdb / .zip) 或单机探针/数据库 JSON
  async importOfflineBundle(fileOrBuffer, fileName = '') {
    const isZipLike =
      fileName.endsWith('.spkdb') ||
      fileName.endsWith('.zip') ||
      fileOrBuffer instanceof ArrayBuffer ||
      fileOrBuffer instanceof Uint8Array;

    if (isZipLike) {
      try {
        const zip = await JSZip.loadAsync(fileOrBuffer);
        let fullDb = null;
        let manifest = null;
        const filesMap = {};

        if (zip.file('manifest.json')) {
          try {
            manifest = JSON.parse(await zip.file('manifest.json').async('string'));
          } catch (e) {}
        }

        if (zip.file('device_db.json')) {
          const content = await zip.file('device_db.json').async('string');
          fullDb = JSON.parse(content);
        } else {
          const profiles = [];
          const files = Object.keys(zip.files);
          for (const f of files) {
            if (f.endsWith('.json') && !f.includes('manifest.json')) {
              try {
                const content = await zip.files[f].async('string');
                const parsed = JSON.parse(content);
                if (Array.isArray(parsed.profiles)) {
                  fullDb = parsed;
                  break;
                } else if (parsed.hardwareFingerprint || parsed.matrixLayout || parsed.meta) {
                  profiles.push(parsed);
                }
              } catch (e) {}
            }
          }
          if (!fullDb && profiles.length > 0) {
            fullDb = {
              libVersion: manifest?.libVersion || '2026.10.20.1',
              totalDevices: profiles.length,
              profiles,
            };
          }
        }

        if (!fullDb) {
          throw new Error('未能在集合包中找到合法的设备数据库档案 (device_db.json 或 device_database/*.json)');
        }

        const zipFileKeys = Object.keys(zip.files);
        for (const k of zipFileKeys) {
          if (k.startsWith('device_database/') && k.endsWith('.json')) {
            try {
              filesMap[k.replace('device_database/', '')] = await zip.files[k].async('string');
            } catch (e) {}
          }
        }

        if (zip.file('axis_database.json')) {
          try {
            const axisContent = await zip.file('axis_database.json').async('string');
            const aJson = JSON.parse(axisContent);
            axisService.importAxisCatalog(aJson);
          } catch (e) {}
        }

        const importRes = customDeviceRegistry.importFullDatabase(fullDb);
        const effectiveVer = fullDb.libVersion || manifest?.libVersion || this.getCurrentLibVersion();
        this.saveSettings({ currentLibVersion: effectiveVer });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: { type: 'db', libVersion: effectiveVer } }));
        }

        if (typeof window !== 'undefined' && window.electronAPI?.saveDeviceDatabaseBundle) {
          try {
            let bufferArray = null;
            if (fileOrBuffer instanceof ArrayBuffer) {
              bufferArray = Array.from(new Uint8Array(fileOrBuffer));
            } else if (fileOrBuffer instanceof Uint8Array) {
              bufferArray = Array.from(fileOrBuffer);
            }
            window.electronAPI.saveDeviceDatabaseBundle({
              fullDb,
              filesMap,
              zipBuffer: bufferArray,
            });
          } catch (e) {
            console.warn('[Updater] 保存物理集合包文件失败:', e);
          }
        }

        return {
          success: true,
          isBundle: true,
          count: importRes.count,
          importedCount: importRes.importedCount,
          libVersion: effectiveVer,
          manifest,
        };
      } catch (err) {
        if (typeof fileOrBuffer === 'string') {
          return this.importOfflineLibFile(fileOrBuffer);
        }
        throw new Error(`集合包解包失败: ${err.message}`);
      }
    }

    return this.importOfflineLibFile(fileOrBuffer);
  }

  // 6. 导入离线库文件
  importOfflineLibFile(fileContent) {
    const rawObj = typeof fileContent === 'string' ? JSON.parse(fileContent) : fileContent;
    const result = customDeviceRegistry.importFullDatabase(rawObj);

    if (rawObj.libVersion) {
      this.saveSettings({ currentLibVersion: rawObj.libVersion });
    }
    return {
      ...result,
      isSingleProbe: !!result.isSingleProbe,
      profile: result.device || null,
      deviceName: result.device?.name || result.device?.model || null,
      vHex: result.device?.vendorIdHex || null,
      pHex: result.device?.productIdHex || null,
      totalKeys: result.device?.totalKeyCount || 64,
      totalLeds: result.device?.lighting?.totalLeds || 64,
      libVersion: this.getCurrentLibVersion(),
    };
  }

  async applyLibUpdate(manifest) {
    return await this.performOnlineDbUpdate(manifest.libDownloadUrl);
  }

  async installAppUpdate(manifest, onProgress) {
    return await this.performOnlineAppUpdate(manifest.appDownloadUrl, onProgress);
  }
}

export const updaterService = new UpdaterService();
