import React, { useState, useMemo, useRef, useCallback, useLayoutEffect, useEffect } from 'react';
import { 
  Home, 
  Settings2, 
  Bell, 
  MessageSquare, 
  Info, 
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Scale,
  HelpCircle,
  Monitor,
  Volume2,
  RefreshCw,
  Cpu,
  Heart,
  Layers,
  Mail,
  Smartphone,
  ShieldCheck,
  Wifi,
  Users,
  Code,
  UserCheck,
  FileText,
  DownloadCloud,
  Database,
  ArrowUpCircle,
  FolderOpen,
  PackageCheck,
  AlertTriangle,
  BatteryCharging,
  ShieldAlert,
  Save,
  Link as LinkIcon,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  History,
  Sparkles,
  Copy,
  FlaskConical,
  ClipboardList,
  Lightbulb,
  Zap,
  Shirt,
  Puzzle,
  Radio,
  Bug,
  ScanSearch,
  Send,
  X,
  Bot,
  Terminal,
  KeyRound,
  Eye,
  EyeOff,
  Globe,
} from 'lucide-react';
import {
  buildFallbackMcpStatus,
  configureAiMcp,
  getAiMcpStatus,
  subscribeAiMcpStatus,
} from '../services/aiLightingBridge.js';
import ExtensionCenterView from './ExtensionCenterView';
import HidProbeWorkspace from './HidProbeWorkspace.jsx';
import { SegmentedPill } from './ui/SegmentedPill.jsx';
import {
  buildFeedbackReport,
  buildGitHubFeedbackIssueUrl,
  getActiveProbeUploadEndpoint,
  getRoleLabel,
  groupProbedFeedbackDevices,
  normalizeHidDescriptor,
  uploadProbeReport,
} from '../services/hidProbeService.js';
import AstraFluxLogo from './AstraFluxLogo';
import { useToast } from './ToastProvider';
import { useI18n } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import CustomSelect from './CustomSelect';
import { updaterService, CNB_RELEASES_PAGE, GITHUB_RELEASES_PAGE } from '../services/updaterService';
import {
  fetchAfdianSponsors,
  getCachedSponsors,
  getDefaultSponsorState,
} from '../services/sponsorService';
import {
  fetchGithubContributors,
  getCachedContributors,
  getDefaultContributorsState,
  GITHUB_ORG_PAGE_URL,
  GITHUB_PULLS_PAGE_URL,
} from '../services/githubContributorsService';
import { customDeviceRegistry } from '../services/customDeviceRegistry';
import { axisService } from '../services/axisService';
import { Modal } from './ui/Modal';
import { Switch } from './ui/Switch';
import { trayBatteryService, TRAY_BATTERY_REFRESH_OPTIONS, TRAY_DEMO_PREVIEW_PRESETS } from '../services/trayBatteryService.js';
import { gameGuardService } from '../services/gameGuardService.js';
import {
  GlassEffectContainer,
  GlassButton,
  InsetCard,
  HairlineDivider,
  StatusVersionPill,
  LuminousMicroBadge,
} from './ui/LiquidGlass3Primitives.jsx';
import {
  DEFAULT_NOTIFICATION_PREFS,
  normalizeNotificationPrefs,
  mergeHubSettingsWithNotifications,
  readStoredHubSettings,
  writeStoredHubSettings,
} from '../utils/notificationPrefs';
import kutazeAvatar from '../assets/avatar_kutaze.png';

function GithubIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

class ProbeWorkspaceErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '硬件探测面板加载异常',
    };
  }
  componentDidCatch() {
    // Error captured and rendered with safe fallback UI
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          className="mx-auto w-full max-w-3xl p-6 border rounded-[var(--radius-card)] space-y-3"
          style={{
            background: 'var(--surface-card)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="text-sm font-semibold">硬件探测工作台加载失败</div>
          <div className="text-xs text-[var(--text-secondary)]">
            {this.state.errorMessage}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="af-press h-8 px-3 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            重试加载
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function SponsorAvatar({ name, avatar, avatarTone }) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
  }, [avatar]);

  if (avatar && !failed) {
    return (
      <img
        src={avatar}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-7 h-7 rounded-full object-cover border border-[var(--border-hairline)] shrink-0"
      />
    );
  }
  return (
    <div
      className={`w-7 h-7 rounded-full border flex items-center justify-center text-[11px] font-semibold shrink-0 ${avatarTone}`}
    >
      {String(name || 'S').slice(0, 1)}
    </div>
  );
}

function ContributorAvatar({ login, avatarUrl, sizeClass = 'w-8 h-8' }) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={login}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[var(--border-hairline)] shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-primary)] flex items-center justify-center text-[11px] font-semibold uppercase shrink-0`}
    >
      {String(login || '?').slice(0, 1)}
    </div>
  );
}

function BilibiliIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.813 4.653h.854c1.51 0 2.769.84 3.154 2.114.05.17.079.35.079.533v9.4a3.3 3.3 0 01-3.233 3.3H5.333a3.3 3.3 0 01-3.233-3.3v-9.4c0-.183.029-.363.079-.533C2.563 5.493 3.822 4.653 5.333 4.653h.854l-1.6-1.6a1 1 0 111.414-1.414l2.607 2.607a.997.997 0 01.406.407h5.972a.997.997 0 01.406-.407l2.607-2.607a1 1 0 111.414 1.414l-1.6 1.6zm-12.48 3.5a1.3 1.3 0 00-1.3 1.3v8a1.3 1.3 0 001.3 1.3h13.334a1.3 1.3 0 001.3-1.3v-8a1.3 1.3 0 00-1.3-1.3H5.333zM8.5 10.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zm7 0a1.5 1.5 0 110 3 1.5 1.5 0 010-3z" />
    </svg>
  );
}

const getFaqItems = (t) => [
  {
    q: t('faq.q1', '为什么切换回报率后容易不自动连接？'),
    a: t('faq.a1', '当切换 8KHz / 4KHz / 1KHz 回报率或物理热插拔时，单片机将自动重置底层 PHY 物理层。驱动已内置自动握手守护线程与单片机步进重连机制。如遇 Windows 系统偶发 USB 挂起，拔插一次数据线或在主页点击「重新识别」即可立即恢复高速通讯。')
  },
  {
    q: t('faq.q2', '当前驱动客户端支持哪些设备与键盘？'),
    a: t('faq.a2', 'OpenFlux Hub 采用模块化扩展底座架构，支持已适配公开协议或已安装对应社区扩展包的磁轴键盘、电竞鼠标与外设底座（涵盖 60% / 64 / 68 / 75% / 87 / 98 / 104 等常见配列）。更多外设品类与协议可通过「设置 -> 扩展中心」按需安装扩展包。')
  },
  {
    q: t('faq.q3', '如果软件扫描/检测不到键盘应如何处理？'),
    a: t('faq.a3', '① 基础物理连接排查：请确认键盘已通过原装线缆稳固连接电脑，或无线接收器已插入 USB 接口；机身物理拨档已切换至对应档位（有线/无线）且设备电量充足。若遇 Windows 系统偶发休眠唤醒挂起，可尝试重新插拔一次 USB 连接或在主页点击「重新识别」。\n\n② 设备方案甄别：本驱动专注于低延迟电竞外设生态深度定制，非兼容方案的传统普通键盘暂不支持识别与配置。\n\n③ 新设备同步状态：若您的键盘属于兼容方案但驱动未能检测到，通常是因为该型号为新上市或新批次硬件，数据库与底层协议尚未完成同步。\n\n④ 极速适配通道（硬件探针）：建议加入用户交流群，在群文件中获取专用的「硬件探针工具」，一键读取您当前键盘的 HID 通信描述符与 VID/PID 硬件指纹提供给开发者，将第一时间为您跟进数据库适配与差量更新！')
  },
  {
    q: t('faq.q4', '全键消磁校准与 RT (快速触发) 参数是否常驻生效？'),
    a: t('faq.a4', '是的。在「全键消磁校准」完成行程物理下压后，死区、触发行程与动态 RT 参数将直接烧录存入键盘硬件板载 Flash 芯片。即使彻底退出驱动或更换电脑设备使用，硬件依然保持极速响应。')
  }
];

const getLicenseGroups = (t) => [
  {
    category: t('about.groupFramework', '应用框架与运行时'),
    items: [
      { name: 'electron', version: 'Chromium Runtime', license: 'MIT' },
      { name: 'react', version: 'v19.3.0', license: 'MIT' },
      { name: 'react-dom', version: 'v19.3.0', license: 'MIT' },
      { name: 'vite', version: 'v8.3.4', license: 'MIT' },
      { name: '@vitejs/plugin-react', version: 'v6.1.2', license: 'MIT' },
      { name: 'rolldown', version: 'v1.2.13', license: 'MIT' },
    ]
  },
  {
    category: t('about.groupUI', '界面与前端库'),
    items: [
      { name: 'tailwindcss', version: 'v4.3.3', license: 'MIT' },
      { name: 'lightningcss', version: 'v1.33.0', license: 'MPL-2.0' },
      { name: 'lucide-react', version: 'v1.54.0', license: 'ISC' },
      { name: 'clsx', version: 'v2.1.1', license: 'MIT' },
      { name: 'postcss', version: 'v8.5.29', license: 'MIT' },
      { name: 'autoprefixer', version: 'v10.6.1', license: 'MIT' },
    ]
  },
  {
    category: t('about.groupComm', '设备通讯与协议依赖'),
    items: [
      { name: 'WebHID / WebSerial / WebBLE', version: 'W3C Std', license: 'W3C' },
      { name: '@sparklinkplayjoy/sdk-keyboard-v2', version: 'v1.0.29', license: 'MIT' },
      { name: '@sparklinkplayjoy/protocol-keyboard-v2', version: 'v1.0.23', license: 'MIT' },
      { name: '@sparklinkplayjoy/hid', version: 'v1.0.16', license: 'MIT' },
      { name: 'jszip', version: 'v3.10.2', license: 'MIT' },
      { name: 'pako', version: 'v2.2.0', license: 'MIT / Zlib' },
      { name: 'crypto-js', version: 'v4.2.0', license: 'MIT' },
    ]
  },
  {
    category: t('about.groupNative', '原生守护进程 (Rust)'),
    items: [
      { name: 'windows-sys', version: 'v0.52', license: 'MIT / Apache-2.0' },
      { name: 'serde', version: 'v1.0', license: 'MIT / Apache-2.0' },
      { name: 'serde_json', version: 'v1.0', license: 'MIT / Apache-2.0' },
      { name: 'astraflux-watcher', version: 'v1.0.0', license: 'MIT' },
    ]
  },
  {
    category: t('about.groupFont', '字体与排版资产'),
    items: [
      { name: 'MiSans (小米兰亭)', version: 'v4.0', license: t('about.freeCommercial', '免费商用') },
      { name: t('about.fontPangMen', 'PangMenZhengDao (庞门正道标题体)'), version: 'v1.0', license: t('about.freeCommercial', '免费商用') },
      { name: t('about.fontNotoSans', 'Noto Sans SC (思源黑体)'), version: 'v2.0', license: 'OFL-1.1' },
      { name: 'JetBrains Mono', version: 'v2.3', license: 'OFL-1.1' },
      { name: t('about.fontSmileySans', 'Smiley Sans (得意黑)'), version: 'v1.1', license: 'OFL-1.1' },
    ]
  }
];

const CHANGELOG_TAG_KEY_MAP = {
  '最新Beta测试版': 'settings.clTag.latestBeta',
  '最新稳定版': 'settings.clTag.latestRelease',
  '稳定版': 'settings.clTag.stable',
  '历史稳定版': 'settings.clTag.legacyStable',
  '稳定版本': 'settings.clTag.stableVer',
  '重要更新': 'settings.clTag.majorUpdate',
  '基础版本': 'settings.clTag.baseVer',
};

const CHANGELOG_CAT_KEY_MAP = {
  '问题修复': 'settings.clCat.bugfixes',
  '新特性与优化': 'settings.clCat.featuresOpt',
  'Beta专属特性': 'settings.clCat.betaFeatures',
  '安装包与构建': 'settings.clCat.packaging',
  '机型适配与功能升级': 'settings.clCat.deviceSupport',
  '问题修复与体验优化': 'settings.clCat.fixesUx',
  '体系与架构升级': 'settings.clCat.arch',
  '交互与稳定性修复': 'settings.clCat.interaction',
  '问题修复与协议对齐': 'settings.clCat.protocol',
  '安全与合规特性': 'settings.clCat.security',
  '新特性': 'settings.clCat.newFeatures',
  '体验与性能': 'settings.clCat.uxPerf',
  'OTA与状态同步': 'settings.clCat.otaSync',
  '界面与国际化': 'settings.clCat.uiI18n',
  '外设适配与打包': 'settings.clCat.devicePkg',
  '新增特性': 'settings.clCat.addedFeatures',
  '安装与打包': 'settings.clCat.installPkg',
  '修复与体验': 'settings.clCat.fixUx',
  '通道与隔离': 'settings.clCat.channelIso',
  '体验优化': 'settings.clCat.uxOpt',
  '核心特性': 'settings.clCat.coreFeatures',
};

// Beta 测试版专属更新记录
const BETA_CHANGELOG = [
  {
    version: 'beta0.27.01.01',
    buildTimeCode: '27.01.01',
    date: '2027/01/01',
    isCurrent: true,
    channel: 'beta',
    tag: '最新Beta测试版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: 'OpenFlux Hub v1.3.2 候选测试版：新增受控原生 HID 通道 host.nativeHid、修复本地导入 .afext 扩展刷新消失、新增 EXXGamma75 Pro 紧凑 75% 84 键配列、修复 FLASH75 Pro 等星闪键盘 GIF 心电图错位与神光同步两灯不亮、升级组织贡献者聚合源、修复 Beta 通道误降级并补齐官网与 GitHub Releases 入口',
    sections: [
      {
        category: '受控原生 HID 通道与扩展中心修复',
        color: 'text-sky-400',
        items: [
          '【受控原生 HID 通道 host.nativeHid】通过官方 Rust 守护进程 openflux-daemon.exe 安全桥接用户态 HidD_SetFeature / HidD_GetFeature 与 Vendor 通道（零内核驱动、零 WinUSB、强制精确 VID+PID 校验与 <=1200ms 熔断），让雷蛇 Viper V3 Pro 等纯桌面驱动外设无需修改宿主本体即可通过 .afext 插件原生接入',
          '【修复本地 .afext 扩展刷新消失】修复扩展中心执行「刷新源」后本地导入的 .afext 扩展从「我的扩展」列表消失的问题，保留本地安装状态并补全 webserial / webbluetooth / nativeHid 权限声明校验'
        ]
      },
      {
        category: '星闪配列兼容与灯位修复',
        color: 'text-indigo-400',
        items: [
          '【新增 75% 紧凑 84 键配列】支持 EXXGamma75 Pro 等 16+15+15+14+14+10 零门牙 84 键配列，同步接入神光同步几何解析',
          '【修复实时灯效坐标错位】writeLiveRgbFrame 改用 findHwCoords() 真实硬件矩阵坐标，并补齐 5 段分裂空格折叠与 isSpaceLamp 标记，解决 GIF 心电图错位及神光同步 Right Alt / ArrowUp 熄灭'
        ]
      },
      {
        category: '关于驱动、更新通道与文档生态',
        color: 'text-emerald-400',
        items: [
          '【贡献者聚合源与入口补齐】首选单次拉取 api.openflux.work/v1/contributors.json（静默自动同步），维护者账号切换为 @onekuta，新增赞助感谢词、官网与 GitHub Releases 入口',
          '【Beta 防降级与体验精修】修复正式版切 Beta 通道时的误降级提示，左对齐软件更新信息行，新增 AI 一键适配指南、llms.txt 与极简键盘/鼠标 UI 骨架模板'
        ]
      }
    ]
  },
  {
    version: 'beta0.26.12.31',
    buildTimeCode: '26.12.31',
    date: '2026/12/31',
    isCurrent: false,
    channel: 'beta',
    tag: 'Beta测试版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: 'OpenFlux Hub v1.3.1 热修复与架构精修：修复扩展安装 Redirect was cancelled 报错并默认优先腾讯云 CNB 国内高速源，完成主仓与 modules 解耦、补齐 jszip 依赖与云端 CI 兼容，升级 10 项对称开源鸣谢卡并微调 MagDock 间距',
    sections: [
      {
        category: '扩展商店修复与国内直连加速',
        color: 'text-indigo-400',
        items: [
          '【修复 Redirect was cancelled】Electron 主进程改用 net.request 手动逐跳重定向，在保留 Windows 系统代理与 SSRF / 防降级校验的同时修复新用户安装 GitHub / CNB 扩展报错',
          '【CNB 优先直连与镜像查重】扩展市场索引与 .afext 下载默认优先走腾讯云 CNB 国内高速源并自动回退 GitHub；自定义仓库查重覆盖全部内置官方镜像地址'
        ]
      },
      {
        category: '架构解耦、鸣谢墙与体验精修',
        color: 'text-emerald-400',
        items: [
          '【主仓解耦与 CI 兼容】彻底解耦主仓对 source/src/modules/ 的硬依赖，补齐 jszip 依赖并完成全部云端 CI 外部目录兼容修复',
          '【鸣谢与细节精修】升级「关于驱动」10 项对称开源项目与核心依赖鸣谢卡；微调神光同步底部 MagDock 缩略图间距避免压住 L2 徽标；隔离前端 DevLab 内置解锁口令与云端密钥'
        ]
      }
    ]
  },
  {
    version: 'beta0.26.12.30',
    buildTimeCode: '26.12.30',
    date: '2026/12/30',
    isCurrent: false,
    channel: 'beta',
    tag: 'Beta测试版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: 'OpenFlux Hub V1.3.0 生态大版本：Rust 统一原生后台守护进程 Phase 1-5、跨品牌神光同步 GPU 加速与单图层/画布轮播、AI MCP 全软件控灯、雷蛇 Chroma 与局域网灯具可选插件、零内存读取多游戏安全联动（含欧卡 2/美卡）、闲置表盘时钟与无线省电、游戏防护精准策略与响应式 1:1 桌面布局',
    sections: [
      {
        category: '核心架构与生态升级',
        color: 'text-indigo-400',
        items: [
          '【Rust 原生守护进程 Phase 1-5】openflux-daemon.exe 统一接管前台监测、WASAPI 任意设备/按软件 PID 内录、DXGI/GDI 原生屏幕取色、离窗 OpenRGB 推流与无线电量缓存',
          '【生态可选插件扩展】新增 feat-razer-chroma（雷蛇 Chroma 本机 REST 桥接）与 feat-rgb-network（DDP / E1.31 / Govee / Yeelight 局域网灯具），全部默认未安装按需启用',
          '【多游戏安全联动与防护重构】新增欧卡 2 / 美卡官方 HTTP 遥测联动（scs-sdk-plugin）；重构游戏防护默认放行自动切换板载与窗口内按键联动，程序清单默认折叠'
        ]
      }
    ]
  },
  {
    version: 'beta0.26.12.07',
    buildTimeCode: '26.12.07',
    date: '2026/12/07',
    isCurrent: false,
    channel: 'beta',
    tag: 'Beta测试版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: '液态玻璃 2.0 全界面 UI 重塑与外观壁纸中心、5 套内置主题 + 22 套 WebGL/Canvas/SVG 动态壁纸与视频壁纸、Rust 原生跟随应用自动切板载、自研桌面通知与锁定键 OSD、全新物理动效与安全三角交互、独立主页更新按钮及校准/稳定性全面升级',
    sections: [
      {
        category: 'UI 重塑与外观壁纸中心',
        color: 'text-rose-400',
        items: [
          '全界面视觉重塑：升级超椭圆（Squircle）语言与三大材质风格——「液态玻璃 2.0（WebGL 光学折射）」、「Solid Clean 纯净实色」、「Compact Pro 紧凑专业」，支持透明度、模糊度、圆角与精简省资源模式调节',
          '全新「外观与壁纸中心（Appearance Hub）」：内置 5 套精品主题（Bento Studio 极简白便当、ROG 20周年 黑金机甲、Midnight Slate 深邃石板、Graphite Pro 专业石墨、Warm Paper 暖调宣纸）、7 套强调色 + 自定义取色、离线多字体与系统字体枚举，支持主题文件导入/导出',
          '全能动态壁纸引擎：内置 22 套原创动态壁纸（6 套 Canvas 交互代码涟漪、4 套 SVG 动态液态玻璃、4 套 WebGL 光学折射、8 套 WebGL 液态玻璃 Logo），并支持导入本地静态图与 MP4 / WebM / MOV / OGV 动态视频壁纸（深浅模式独立生效、倍速/暂停控制与后台自动省电休眠）'
        ]
      },
      {
        category: '全新核心功能',
        color: 'text-indigo-400',
        items: [
          '跟随软件自动切换板载配置：内置独立轻量 Rust 原生前台监测引擎（astraflux-watcher.exe），支持扫描运行中/已安装程序并提取图标，切入指定游戏/软件秒级切换对应板载槽位，切回桌面可自动回退默认方案，顶栏提供实时快捷胶囊开关',
          '自研无焦液态玻璃通知引擎：新增右下角堆叠通知卡片与底部居中 Caps / Num / Scroll Lock 锁定键 OSD 胶囊，支持 DirectX 独占全屏与 4:3 拉伸游戏防挤出保护与提示键筛选',
          '独立主页更新提醒：升级为独立顶栏胶囊按钮（默认开启、关闭即不再检查和提示，不后台偷跑下载流量），鼠标悬浮展示简写更新日志并可直接在浮窗内一键更新，点击本体跳转完整更新页',
          '性能页升级稳定性模式（0.10mm 隐藏式防误触保底死区）与 RT 稳定性 1~15 级软件复合档位（附 3 大区间与当前档参数明细 Tip，关闭即彻底撤除全部软件介入）'
        ]
      },
      {
        category: '动效与交互体验升级',
        color: 'text-sky-400',
        items: [
          '全新软件物理动效系统：侧边栏与胶囊 Tab 液态滑块跟随、页面交叉淡入、弹窗按点击源坐标（Modal Origin）缩放展开、刻度滑块 0ms 跟手悬浮气泡与数字唤醒动效（WakeupNumber）',
          '全软件悬浮提示（FloatingTooltip）、侧边栏方案悬浮窗与高级键原理卡片统一接入「双向安全三角走廊」与 +8px 扩大悬停热区，斜向移动点击不闪烁、支持 Esc 快关',
          '轴体全键校准页升级毛玻璃聚焦启停引导与 FLIP 飞移顶栏动效，内置「紧急退出校准 / 恢复按键输入」保险丝与超时熔断防卡死'
        ]
      },
      {
        category: '问题修复与工具加固',
        color: 'text-amber-400',
        items: [
          '灯光调色盘重构：精简 2D 色盘高度消除左列溢出滚动条，独立无边框渐变层 + 连续内描边彻底修复色盘边框断层与色相条首尾滑块截断',
          '假开关全面巡检清理：移除死区页无实际硬件下发的「硬件消抖滤波」假开关与静态温漂占位，键帽悬停窗改为展示真实硬件防抖与回报率',
          '开发者后台设备配置库导入新增 VID:PID 自动去重与时间戳冲突二选一弹窗并清理 8 组重复库档案；独立探针全面重塑为 OpenFlux Hub 键盘适配探针（v1.7.0）并精准过滤鼠标/耳机非键盘外设',
          '修复 Win 键锁定改为先实测硬件矩阵、修复在线 OTA 下载落盘竞态与历史版本回退隐患、同步双通道 EXE PE 版本属性'
        ]
      }
    ]
  },
  {
    version: 'beta0.26.11.01.2',
    buildTimeCode: '26.11.01.2',
    date: '2026/11/01',
    isCurrent: false,
    channel: 'beta',
    tag: '历史Beta版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: '液态玻璃自研通知引擎与全屏/4:3 防挤出护航、视频壁纸导入、轴体校准防卡死与毛玻璃聚焦飞移引导、RT 稳定性 1~15 级软件复合档位与配置库去重冲突检测',
    sections: [
      {
        category: '新特性与体验升级',
        color: 'text-rose-400',
        items: [
          '自研无焦液态玻璃通知引擎：右下角堆叠通知卡 + 底部居中 Caps / Num / Scroll Lock 胶囊 OSD，支持 DirectX 独占全屏与 4:3 拉伸防挤出保护，连续切换零延迟',
          '壁纸库新增本地视频壁纸（MP4 / WebM / MOV / OGV），支持播放速率调节、暂停及后台/精简模式自动省电休眠',
          '轴体全键校准页升级毛玻璃聚焦启停引导：进入未开启校准前居中展示开关，开启后以 FLIP 动效飞移停靠顶栏槽位并启动标定，内置「紧急退出校准 / 恢复按键输入」保险丝',
          '性能页升级稳定性模式（0.10mm 隐藏式防误触保底死区）与 RT 稳定性 1~15 级软件复合档位（附悬浮各档位设定 Tip 说明）',
          '开发者后台设备配置库导入新增 VID:PID 去重与时间戳冲突检测弹窗，默认以最新配置为主并支持逐条二选一保留，全面替换原生 confirm 弹窗'
        ]
      },
      {
        category: '核心修复与安全加固',
        color: 'text-amber-400',
        items: [
          '彻底修复轴体校准页与 PCB 适配探针偶发卡死（灯光可调但无法打字）问题，补齐超时熔断、v1/v2 双重退出兜底与卸载强制解锁',
          '新增 Su66 Max (66键分裂空格) 与 SF60 机型支持，对齐星闪官方 20 种内置灯效（L1~L20）',
          '修复 Win 键锁定改为先实测硬件矩阵并取消危险坐标兜底、修复在线 OTA 下载流落盘竞态与版本兜底、清理 8 组重复设备库文件并同步 EXE PE 版本号'
        ]
      }
    ]
  },
  {
    version: 'beta0.26.10.26',
    buildTimeCode: '26.10.26',
    date: '2026/10/26',
    isCurrent: false,
    channel: 'beta',
    tag: '历史Beta版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: '狂暴模式重命名为高性能模式并持久化、配置与轴体解耦防重新校准、全配列轴体标识主题色统一规范、PCB独立适配探针v1.5.6大升级',
    sections: [
      {
        category: '问题修复',
        color: 'text-amber-400',
        items: [
          '键盘性能触发设置修复：狂暴模式修改命名为高性能模式，绑定按键对应实时数据，修复因为重启软件导致性能模式关闭，从而引发单键位RT设置重置',
          '选中按键反向覆盖修复：修复鼠标点选按键时，面板跳回默认值反向冲刷覆盖已保存硬件参数的 Bug；重构选中回填逻辑，确保面板严格跟随按键真实参数只读绑定',
          '多选按键数值连锁篡改修复：修复多选时后选中的按键强制覆盖先选按键数值的逻辑缺陷；严格区分被动回填与手动调节，仅当主动修改数值时才广播应用至全部选中键',
          '配置切换与物理轴体解耦：明确单键触发参数跟随配置槽位切换，而轴体装配与霍尔校准锁定为设备全局物理属性，切换配置方案绝不篡改轴体电气标定，彻底杜绝切配置重复校准',
          '全参数配置文件导入/导出修复：重构配置导出引擎，单键特调（AP、RT、死区、混轴、改键、灯光、高级键）100% 完整随文件保存与还原',
          '校准系统三状态重构：按键全新划分为未校准（白底红字）、已校准（蓝底）、当次完成（绿底），根治页面闪烁与采样迟钝',
          '键盘混轴与轴体库大修：结合最新PCB探针系统，修复WebHID串行写入与防盲猜匹配，做到键盘和对应轴体库数据拉取匹配，确保各硬件方案之间的专属出厂轴体与官方鉴权轴体互不串台、互不污染',
          '方向键轴体显示修复：修复轴体设置页面中上下左右方向键无法正常显示轴体名称徽标的排版问题'
        ]
      },
      {
        category: '新特性与优化',
        color: 'text-rose-400',
        items: [
          '全配列轴体标识主题色统一：废除混轴单独色系，全键盘按键上方的轴体徽标颜色、边框与微透明背景，严格跟随当前按键所设轴体官方主题色，与下方轴体卡片 100% 视觉对齐',
          '杜绝虚假品牌套用：彻底清理被污染的未录入方案中的第三方商业品牌等，没有独立配置文件的硬件统一规范为「客制化方案 / 客制化方案键盘」；弹窗默认直达已专属适配设备',
          '开源项目纯净化：全面去官方化与去过度捆绑，卡片背景水印由 SparkLink 统一升级为 OpenFlux Hub，顶栏移除 SparkLink 徽标胶囊，保留必要的技术接口鸣谢；性能设置开关与文案安全化，本项目和星闪悦动或者其他外设硬件品牌没有直接关系，属于个人开源开发项目',
          'PCB 独立适配探针（v1.5.6）大升级：增加轴体独立探针运行,支持检索键盘对应的轴体库数据，SDK 句柄绑定与 API 参数，清除重复导出错误',
          '多语言国际化深度补齐与无感热切换修复：全面补齐英文、日文与简体中文三语语言包中此前缺失的上百条词条，重构多语言切换实时响应机制与Fallback保护',
          'FN 层改键增加穿透机制：新增按键穿透键（Pass-Through）功能，Fn 层未自定义配置的键位自动透传回退至 Base 物理原键并呈虚线提示'
        ]
      }
    ]
  },
  {
    version: 'beta0.26.10.23',
    buildTimeCode: '26.10.23',
    date: '2026/10/23',
    isCurrent: false,
    channel: 'beta',
    tag: '最新Beta测试版',
    tagColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    summary: '全界面多语言国际化支持，全新高颜值自定义下拉框，Beta独立物理更新通道与风险隔离',
    sections: [
      {
        category: 'Beta专属特性',
        color: 'text-rose-400',
        items: [
          '正式版与 Beta 测试版物理渠道彻底隔离 (software / software(beta))',
          '全软件多语言国际化支持（简体中文、English、日本語），实时动态切换无须重启',
          '全新高颜值圆角阴影自定义下拉框（CustomSelect），全面替代系统原生控件',
          '关于软件检查更新卡片集成可滚动翻页的版本更新记录子视窗',
          '开发者后台全面支持软件、数据库与 Beta 测试版三大 OTA 返链配置'
        ]
      },
      {
        category: '安装包与构建',
        color: 'text-purple-400',
        items: [
          '基于 Inno Setup 6 独立生成 Beta0.26.10.23 安装包向导',
          'LZMA2 深度极限体积压缩至 93.49MB，Gitee Release 极速直连下载',
          '修复云端发布工具拖拽导入与清单文件选择功能'
        ]
      }
    ]
  }
];

// 正式稳定版专属更新记录 (绝不混杂 Beta 版本)
const RELEASE_CHANGELOG = [
  {
    version: 'v1.3.2',
    buildTimeCode: '27.01.01',
    date: '2027/01/01',
    isCurrent: true,
    channel: 'release',
    tag: '最新稳定版',
    tagColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    summary: '受控原生 HID 通道、扩展刷新修复、星闪配列兼容与生态体验升级：新增 host.nativeHid 支持纯桌面驱动外设插件化接入，修复本地 .afext 刷新消失，新增紧凑 75% 84 键配列（EXXGamma75 Pro），修复 FLASH75 Pro 等机型 GIF 心电图错位与神光同步部分按键熄灭，升级组织贡献者聚合源并修复 Beta 通道误降级',
    sections: [
      {
        category: '受控原生 HID 通道与扩展中心修复',
        color: 'text-sky-400',
        items: [
          '【受控原生 HID 通道 host.nativeHid】通过官方 Rust 守护进程 openflux-daemon.exe 安全桥接用户态 HidD_SetFeature / HidD_GetFeature 与 Vendor 通道（零内核驱动、零 WinUSB、强制精确 VID+PID 校验与 <=1200ms 熔断），让雷蛇 Viper V3 Pro 等纯桌面驱动外设无需修改宿主本体即可通过 .afext 插件原生接入',
          '【修复本地 .afext 扩展刷新消失】修复扩展中心执行「刷新源」后本地导入的 .afext 扩展从「我的扩展」列表消失的问题，保留本地安装状态并补全 webserial / webbluetooth / nativeHid 权限声明校验'
        ]
      },
      {
        category: '星闪配列兼容与灯位修复',
        color: 'text-indigo-400',
        items: [
          '【新增 75% 紧凑 84 键配列】新增 LAYOUT_75_84（16+15+15+14+14+10 = 84 键，每行 16U 全对齐），覆盖 EXXGamma75 Pro 等机型并同步注册神光同步几何',
          '【修复实时灯效坐标错位】writeLiveRgbFrame 改用 findHwCoords() 真实硬件矩阵坐标并补全 Space_1..5 跳过与 isSpaceLamp 标记；修复 layoutGeometry.js 分裂空格识别正则至 9 段'
        ]
      },
      {
        category: '关于驱动、更新通道与开发者生态',
        color: 'text-emerald-400',
        items: [
          '【贡献者聚合源与入口补齐】首选单次拉取 Cloudflare Workers 聚合接口（api.openflux.work/v1/contributors.json）并自动回退 GitHub API / 本地缓存；隐藏手动刷新改为自动静默同步，维护者更新为 @onekuta，新增赞助感谢词、官网与 GitHub Releases 并排入口',
          '【Beta 防降级与文档模板】修复正式版切换 Beta 通道的误降级问题，软件更新信息行改为左对齐固定标签列；新增 AI 一键适配指南、llms.txt 与极简键盘/鼠标 UI 工作区骨架模板'
        ]
      }
    ]
  },
  {
    version: 'v1.3.1',
    buildTimeCode: '26.12.31',
    date: '2026/12/31',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版',
    tagColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    summary: '关键热修复与生态精修版本：修复新用户安装扩展报错 Redirect was cancelled，默认优先腾讯云 CNB 国内高速源，完成主仓与扩展模块彻底解耦、补齐 jszip 依赖、升级 10 项开源鸣谢墙并修复 MagDock 徽标间距',
    sections: [
      {
        category: '扩展商店修复与国内直连加速',
        color: 'text-indigo-400',
        items: [
          '【修复 Redirect was cancelled】Electron 主进程改用 net.request 手动逐跳重定向，在完整保留 Windows 系统代理与 SSRF / 防降级校验的同时正确处理 GitHub 与 CNB Releases 的 302 跳转',
          '【CNB 优先直连与镜像查重】扩展市场索引与 .afext 下载默认优先走腾讯云 CNB 国内高速源，异常时自动回退 GitHub；自定义源查重覆盖全部内置官方镜像地址'
        ]
      },
      {
        category: '架构解耦、鸣谢墙与体验精修',
        color: 'text-emerald-400',
        items: [
          '【主仓解耦与 CI 全绿】彻底解耦主仓对 source/src/modules/ 的跨模块依赖，补齐 jszip 运行时依赖与云端 Verify Extension PR 全绿兼容，归档 438 个旧逆向与一次性脚本',
          '【安装包瘦身与细节精修】repack.js 改为纯净直打 app.asar 并清除构建期 node_modules / app.asar.unpacked 残留；升级「关于驱动」10 项对称开源项目与核心依赖鸣谢卡；微调神光同步底部 MagDock 缩略图间距避免压住 L2 徽标；隔离前端 DevLab 内置调试口令与云端管理密钥'
        ]
      }
    ]
  },
  {
    version: 'v1.3.0',
    buildTimeCode: '26.12.30',
    date: '2026/12/30',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版',
    tagColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    summary: '生态与引擎中版本升级：Extension SDK v1 扩展生态（雷蛇 Chroma / 局域网 DDP / E1.31 / Govee / Yeelight / OpenRGB）、神光同步 GPU 加速与单图层/画布轮播、AI MCP 全软件控灯、Rust 统一守护进程 Phase 1-5、零内存多游戏安全联动（含欧卡 2/美卡）、闲置表盘时钟与无线省电、游戏防护精准策略与 1:1 响应式布局',
    sections: [
      {
        category: '跨品牌神光同步与 AI 创作',
        color: 'text-indigo-400',
        items: [
          '【神光同步 GPU 加速与轮播】支持 WebGL 实时渲染、固定矩形单图层轮播、多画布自动轮播（含等待音乐、鼓点切段、±1000ms 延迟校准与 3 秒倒数同步起播）及离线 OFXFX1 分享码',
          '【按键灯效与闲置表盘】主画布蓝框支持自由移动/缩放/旋转与自定义起点拖拽，新增「跟随键位」映射模式；新增闲置表盘时钟与无线设备降频/息灯省电（音乐播放期间不休眠）',
          '【全软件 AI MCP 与生态桥接】扩展至 12 家 AI 客户端预设；新增默认不安装的 feat-razer-chroma 与 feat-rgb-network（DDP / E1.31 / Govee / Yeelight）可选扩展插件'
        ]
      },
      {
        category: 'Rust 统一原生守护进程（Phase 1-5）',
        color: 'text-sky-400',
        items: [
          '【五阶段全面落地】openflux-daemon.exe 统一接管前台监测、WASAPI 任意播放设备与按软件 PID 内录、DXGI Desktop Duplication / GDI 自动回退屏幕取色、离窗 OpenRGB 推流及真实无线电量落盘缓存与滞回告警'
        ]
      },
      {
        category: '多游戏联动、防护与交互精修',
        color: 'text-amber-400',
        items: [
          '【欧卡 2 / 美卡与安全防护重构】游戏安全联动新增 ETS2 / ATS 开源遥测协议（共 6 款零内存官方接口）；重构「游戏防护与性能」独立拆分暂停屏幕取色与 15 FPS 低占用开关，放行自动切换板载与窗口内按键联动，程序清单默认折叠',
          '【1:1 响应式布局与托盘稳定性】默认窗口 1400×900（按工作区比例自适应），严禁等比放大组件；彻底修复托盘菜单周期闪烁与多处面板对齐问题'
        ]
      }
    ]
  },
  {
    version: 'v1.2.0',
    buildTimeCode: '26.12.07',
    date: '2026/12/07',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版',
    tagColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    summary: '里程碑大版本：全界面液态玻璃 2.0 UI 重塑、HUB 外观与壁纸管理中心（5 套主题 + 22 套 WebGL/Canvas/SVG 动态壁纸 + 本地视频/图片壁纸）、Rust 原生跟随软件自动切换板载配置、自研桌面通知与锁定键 OSD、物理动效与安全三角交互升级',
    sections: [
      {
        category: 'UI 重塑与 HUB 外观管理中心',
        color: 'text-indigo-400',
        items: [
          '【全界面 UI 重塑】升级现代超椭圆（Squircle）视觉语言，新增三大材质风格：液态玻璃 2.0（WebGL 光学折射）、Solid Clean 纯净实色、Compact Pro 紧凑专业，支持玻璃透明度、模糊强度、圆角与精简省资源模式自由切换',
          '【多套内置主题】新增「HUB 外观与壁纸中心」，内置 5 套完整主题方案（Bento Studio 极简白便当、ROG 20周年 黑金机甲、Midnight Slate 深邃石板、Graphite Pro 专业石墨、Warm Paper 暖调宣纸），支持 7 套强调色 + 自定义取色、离线多字体与本机字体切换及主题 JSON 导入导出',
          '【动态壁纸全引擎支持】内置 22 套原创动态壁纸（WebGL 光学折射、WebGL 液态玻璃 Logo、Canvas 交互代码涟漪、SVG 流体玻璃），并支持导入本地静态图片与动态视频壁纸（MP4 / WebM / MOV / OGV），支持深浅模式独立壁纸、播放倍速/暂停及后台自动休眠省电'
        ]
      },
      {
        category: '重磅新功能与动效升级',
        color: 'text-sky-400',
        items: [
          '【跟随软件自动切板载】新增独立 Rust 原生前台进程监测引擎（astraflux-watcher.exe），低占用实时识别激活窗口与游戏，自动切换对应键盘板载槽位，切回桌面支持自动还原默认配置，顶栏新增快捷胶囊开关',
          '【自研桌面通知与锁定键 OSD】新增无焦液态玻璃右下角堆叠通知卡与底部居中 Caps / Num / Scroll Lock 锁定键提示胶囊，支持 DirectX 独占全屏与 4:3 拉伸游戏防挤出保护',
          '【全新软件动画引擎】全面重构动效体系：侧边栏与胶囊 Tab 液态滑动指示器、页面交叉淡入、弹窗按点击源点缩放展开、刻度滑块 0ms 跟手数值气泡与数字滚动唤醒动效',
          '【独立主页更新提醒】拆分为独立顶栏胶囊按钮，鼠标悬浮直接展示简写更新日志并可一键发起更新，点击本体跳转完整更新页；默认开启且仅启动时轻量检查清单，绝不后台偷跑下载流量',
          '【安全三角与校准/稳定性】全软件悬浮提示、侧边栏方案浮窗与高级键原理卡片全面接入双向安全三角与 +8px 扩大热区；轴体校准升级毛玻璃聚焦飞移引导与防卡死保险丝；性能页上线 0.10mm 隐藏式防误触死区与 RT 稳定性 1~15 级档位（含详细参数 Tip，关闭零软件介入）'
        ]
      },
      {
        category: '问题修复与底层加固',
        color: 'text-amber-400',
        items: [
          '【灯光调色盘修复】精简 2D 色盘高度消除左列滚动条，彻底修复渐变回绕导致的边框断层与色相条首尾滑块半圆截断问题',
          '【清理假开关】移除死区页无实际硬件下发的「硬件消抖滤波」假开关与静态温漂占位，键帽悬停窗同步改为真实展示硬件防抖与回报率状态',
          '【配置库与独立探针】清理 8 组重复设备库档案，导入配置库新增 VID:PID 自动去重与时间戳冲突二选一弹窗；独立探针重塑为 OpenFlux Hub 键盘适配探针（v1.7.0）并精准过滤鼠标/耳机非键盘外设',
          '【底层稳定性修复】修复 Win 键锁定改为先实测硬件矩阵、修复在线 OTA 下载落盘竞态与历史旧版本回退隐患、修复设备偏好跨机串写问题'
        ]
      }
    ]
  },
  {
    version: 'v1.1.7',
    buildTimeCode: '26.11.01.2',
    date: '2026/11/01',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版',
    tagColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    summary: '新增 Su66 Max (66键分裂空格) 与 SF60 等机型支持、轴体库改为机型配置文件驱动、修正江湾库里南轴品牌与行程、补全英日多语言与真实构建码判定',
    sections: [
      {
        category: '机型适配与功能升级',
        color: 'text-indigo-400',
        items: [
          '【机型适配】新增 66 键分裂空格（Su66 Max）与 SF60 等机型支持：分裂空格可在「整空格 / 拆分空格」间切换，空格五灯独立可控',
          '【轴体库】取消内置品牌轴体库，改为以机型配置文件为准；无配置文件的键盘默认展示全轴体库并给出提示',
          '【多语言】补全近期新增功能的英文与日文文案：空格布局、硬件校准、快捷指令、更新中心等'
        ]
      },
      {
        category: '问题修复与体验优化',
        color: 'text-amber-400',
        items: [
          '【轴体库】修复江湾库里南轴品牌与行程显示异常（曾错误显示为 WuqueStudio / 3.53mm）',
          '【更新中心】修复同版本重打包时误报「发现新版本」的问题，改为读取安装包真实构建码判定',
          '【界面优化】修复键帽文字对比度、空格灯珠圆角、设备卡片排版等多处显示问题',
          '【其他】修复了多处出现的一些 bug（灯光右键取消、快捷指令默认宏、SF60 配列误判等）'
        ]
      }
    ]
  },
  {
    version: 'v1.1.6',
    buildTimeCode: '26.10.29',
    date: '2026/10/29',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版',
    tagColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    summary: '安装包版本与发行渠道硬核物理绑定、触发配置防静默冲刷解耦、校准内核React生命周期与防崩溃优化、无效SN码设备过滤门禁',
    sections: [
      {
        category: '体系与架构升级',
        color: 'text-indigo-400',
        items: [
          '版本号与发行渠道物理绑定：底层驱动完全以物理安装包作为唯一权威事实来源，杜绝浏览器缓存错乱导致的渠道与版本号脱节',
          'Beta测试防降级保护机制：已覆盖安装Beta测试版的用户渠道严格锁定，移除切回按钮防止意外降级；未更新前仍支持随时撤销尝鲜',
          '更新通道判定优化：彻底移除正式版体验Beta时的构建时间无理拦截，支持从正式版无缝下载覆盖最新Beta测试包'
        ]
      },
      {
        category: '交互与稳定性修复',
        color: 'text-amber-400',
        items: [
          '触发配置防冲刷：切除切屏/窗口重获焦点时的静默冲刷探测，切断选键与硬件通信关联，参数面板稳定如初',
          '校准内核生命周期防白屏：根除进入校准页 React Error #310 (Hook执行顺位异常)，确保校准生命周期100%稳定',
          '硬件通讯门禁校验：严格过滤读取不出SN码或SN为全0的异常设备，走不了星闪通讯的设备坚决不误显为已连接'
        ]
      }
    ]
  },
  {
    version: 'v1.1.5',
    buildTimeCode: '26.10.27',
    date: '2026/10/27',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版',
    tagColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    summary: '上线首次启动免责协议门禁、物理配列配置库独立隔离、连续快速触发(RT)底层协议精准映射、触发行程高精度自适应显示、厘清星闪悦动中立性声明',
    sections: [
      {
        category: '问题修复与协议对齐',
        color: 'text-amber-400',
        items: [
          'AE64-MAX等机型连续快速触发与官网驱动协议对齐：修复mode为1(连续RT)与2(区间RT)的映射状态，彻底解决两端开关状态不同步问题',
          '微行程高精度显示优化：触发行程(AP)与死区全面支持3位有效浮点小数自适应显示(如1.216mm、0.301mm)，避免截断丢失精度',
          '配置方案多维硬件物理隔离：本地方案库按机型与物理配列进行完全物理隔离(_lay_${layout})，彻底移除单键特调脏按键串扰'
        ]
      },
      {
        category: '安全与合规特性',
        color: 'text-emerald-400',
        items: [
          '首次启动与大版本更新免责门禁：新增首次运行/重装/更新大版本时的全阻断免责声明模态弹窗，强化个人独立开发与非官方中立声明',
          '星闪悦动中立性规范：全面厘清外设生态与品牌边界，声明本项目仅基于公开SDK进行技术学习与研究，与「星闪悦动」官方无关联',
          '非标轴体写入与探针工具二次确认门禁：上线超前非标开发安全警告SOP，防止误操作与固件异常'
        ]
      }
    ]
  },
  {
    version: 'v1.1.4',
    buildTimeCode: '26.10.26',
    date: '2026/10/26',
    isCurrent: false,
    channel: 'release',
    tag: '历史稳定版',
    tagColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    summary: '狂暴模式重命名为高性能模式并持久化、配置与物理轴体解耦、全参数配置文件导入导出修复、全配列轴体标识主题色统一规范、PCB独立适配探针v1.5.6大升级',
    sections: [
      {
        category: '问题修复',
        color: 'text-amber-400',
        items: [
          '键盘性能触发设置修复：狂暴模式修改命名为高性能模式，绑定按键对应实时数据，修复因为重启软件导致性能模式关闭，从而引发单键位RT设置重置',
          '选中按键反向覆盖修复：修复鼠标点选按键时，面板跳回默认值反向冲刷覆盖已保存硬件参数的 Bug；重构选中回填逻辑，确保面板严格跟随按键真实参数只读绑定',
          '多选按键数值连锁篡改修复：修复多选时后选中的按键强制覆盖先选按键数值的逻辑缺陷；严格区分被动回填与手动调节，仅当主动修改数值时才广播应用至全部选中键',
          '配置切换与物理轴体解耦：明确单键触发参数跟随配置槽位切换，而轴体装配与霍尔校准锁定为设备全局物理属性，切换配置方案绝不篡改轴体电气标定，彻底杜绝切配置重复校准',
          '全参数配置文件导入/导出修复：重构配置导出引擎，单键特调（AP、RT、死区、混轴、改键、灯光、高级键）100% 完整随文件保存与还原',
          '校准系统三状态重构：按键全新划分为未校准（白底红字）、已校准（蓝底）、当次完成（绿底），根治页面闪烁与采样迟钝',
          '键盘混轴与轴体库大修：结合最新PCB探针系统，修复WebHID串行写入与防盲猜匹配，做到键盘和对应轴体库数据拉取匹配，确保各硬件方案之间的专属出厂轴体与官方鉴权轴体互不串台、互不污染，支持向官方云端V3接口免抓包动态接入新设备生态，开放全轴体库支持',
          '方向键轴体显示修复：修复轴体设置页面中上下左右方向键无法正常显示轴体名称徽标的排版问题'
        ]
      },
      {
        category: '新特性',
        color: 'text-emerald-400',
        items: [
          '全配列轴体标识主题色统一：废除混轴单独色系，全键盘按键上方的轴体徽标颜色、边框与微透明背景，严格跟随当前按键所设轴体官方主题色，与下方轴体卡片 100% 视觉对齐',
          '杜绝虚假品牌套用：彻底清理被污染的未录入方案中的第三方商业品牌等，没有独立配置文件的硬件统一规范为「客制化方案 / 客制化方案键盘」；弹窗默认直达已专属适配设备',
          '开源项目纯净化：全面去官方化与去过度捆绑，卡片背景水印由 SparkLink 统一升级为 OpenFlux Hub，顶栏移除 SparkLink 徽标胶囊，保留必要的技术接口鸣谢；性能设置开关与文案安全化，本项目和星闪悦动或者其他外设硬件品牌没有直接关系，属于个人开源开发项目',
          'PCB 独立适配探针（v1.5.6）大升级：增加轴体独立探针运行,支持检索键盘对应的轴体库数据，SDK 句柄绑定与 API 参数，清除重复导出错误',
          '多语言国际化深度补齐与无感热切换修复：全面补齐英文、日文与简体中文三语语言包中此前缺失的上百条词条，重构多语言切换实时响应机制与Fallback容错保护',
          'FN 层改键增加穿透机制：新增按键穿透键（Pass-Through）功能，Fn 层未自定义配置的键位自动透传回退至 Base 物理原键并呈虚线提示'
        ]
      },
      {
        category: '体验与性能',
        color: 'text-purple-400',
        items: [
          '软件数据库结构建立：建立键盘外设与认证轴体双数据库分离架构，设立独立的云端 OTA 分发渠道，保证软件内容与外设数据可实时热更新，彻底脱离驱动本体版本强绑定',
          '精简并加固客户端性能调度：深度优化 WebHID 底层通信管道与多事件调度队列，重构页面渲染生命周期，降低高轮询率下的 CPU 开销，显著提升极端多键连按与高频触发下的数据稳定性'
        ]
      }
    ]
  },
  {
    version: 'v1.1.3',
    buildTimeCode: '26.10.23',
    date: '2026/10/23',
    isCurrent: false,
    channel: 'release',
    tag: '最新稳定版',
    tagColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
    summary: '热更新二次全量校验与首页红点实时消除、版本构建码与防倒退门禁、数据库更新说明动态呈现',
    sections: [
      {
        category: 'OTA与状态同步',
        color: 'text-emerald-400',
        items: [
          '数据库更新后立即在后台执行二次全量扫描，秒级消除首页顶栏“更新可用”按钮与红点',
          '全面绑定构建时间码 (26.10.23)，建立防止从新版正式版倒退安装旧 Beta 版本的门禁拦截机制',
          '数据库更新卡片动态读取并展示云端清单的真实更新说明 (libChangelog)',
          '正式稳定版与 Beta 测试版物理渠道彻底隔离 (software/ 与 software(beta)/)',
          '新增加了Beta版更新渠道，用做最新测试需求'
        ]
      },
      {
        category: '界面与国际化',
        color: 'text-blue-400',
        items: [
          '全软件多语言国际化支持（简体中文、English、日本語），实时动态切换无须重启',
          '全新高颜值圆角阴影自定义下拉框（CustomSelect），全面替代系统原生控件',
          '修复设置页右上角稳定版标签折行挤压，纯净化切换通道按钮图标',
          '关于软件检查更新卡片集成可滚动翻页的版本更新记录子视窗',
          '修复了一些软件UI显示问题'
        ]
      },
      {
        category: '外设适配与打包',
        color: 'text-purple-400',
        items: [
          '修复了一些键盘适配BUG',
          '官方原生 Inno Setup 6 现代安装向导，支持选择安装路径与附加任务引导',
          'LZMA2 深度极限体积压缩至 93.5MB，直接支持 Gitee 官方发行版极速直下'
        ]
      }
    ]
  },
  {
    version: 'v1.1.2',
    buildTimeCode: '26.10.22',
    date: '2026/10/22',
    isCurrent: false,
    channel: 'release',
    tag: '稳定版本',
    tagColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    summary: '多语言国际化全量支持，全新高颜值下拉框，Beta独立渠道与Inno Setup现代安装向导',
    sections: [
      {
        category: '新增特性',
        color: 'text-blue-400',
        items: [
          '全软件多语言国际化支持（简体中文、English、日本語），实时动态切换无须重启',
          '全新高颜值圆角阴影自定义下拉框（CustomSelect），全面替代系统原生单调下拉控件',
          '正式版与 Beta 测试版物理渠道彻底隔离（software / software(beta)）',
          '新增切换 Beta 测试版全屏安全风险警示弹窗与不可回退说明指引'
        ]
      },
      {
        category: '安装与打包',
        color: 'text-purple-400',
        items: [
          '重构为 Inno Setup 6 官方原生现代安装向导，支持多步引导与快捷方式附加任务',
          'LZMA2 深度极限体积压缩至 93.5MB，直接支持 Gitee 附件秒级直连下载',
          '开发者云端发布工具新增专属【Beta测试版发布】管理界面与版本号校验'
        ]
      },
      {
        category: '修复与体验',
        color: 'text-amber-400',
        items: [
          '官方技术交流群直达修复（QQ群：1131310645，支持一键复制与协议唤起）',
          '精简设置卡片界面，移除多余云端返链展示，信息呈现更清爽专业',
          '实验性全局通知等未上线功能增加灰度禁用与暂未开放提示'
        ]
      }
    ]
  },
  {
    version: 'v1.1.1',
    date: '2026/10/21',
    isCurrent: false,
    channel: 'release',
    tag: '重要更新',
    tagColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    summary: '双仓秒级同步、GitHub Issues 直达反馈、外设数据库与软件更新通道物理隔离',
    sections: [
      {
        category: '通道与隔离',
        color: 'text-purple-400',
        items: [
          '彻底解耦 database/ 外设数据库与 software/ 软件更新，避免 OTA 混淆冲突',
          'Gitee 主分支自动纠偏与对齐，全面保障国内网络环境极速 OTA 握手',
          '统一外设数据库格式（.spkdb），支持全量数据集合包导出与导入'
        ]
      },
      {
        category: '体验优化',
        color: 'text-amber-400',
        items: [
          '问题反馈直达 GitHub Issues 官方页面，自动带参预填运行环境与反馈草稿',
          '静默后台增量检查，有新版本才展示徽标红点，无更新时界面极简纯净',
          '软件顶栏右上角新增 QQ 交流群快捷入口与一键复制指引'
        ]
      }
    ]
  },
  {
    version: 'v1.1.0',
    date: '2026/10/21',
    isCurrent: false,
    channel: 'release',
    tag: '基础版本',
    tagColor: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/30',
    summary: 'OpenFlux Hub 基础稳定版首发，星闪 8KHz 极速电竞生态就绪',
    sections: [
      {
        category: '核心特性',
        color: 'text-blue-400',
        items: [
          '星闪 (NearLink) 8KHz 极速回报率无线电竞协议全链路打通',
          '全键磁轴高精行程校准、动态按键死区配置与板载方案实时存储',
          '独立安装向导生成与自动化 OTA 版本检测机制首发就绪'
        ]
      }
    ]
  }
];

export default function GlobalSettingsModal({ 
  isOpen, 
  onClose,
  initialSection = 'general',
  onOpenDevLab = () => {},
  onOpenAppearanceHub = null,
  isConnected = false,
  hardwareInfo = null,
  onUpdateStatusChange = () => {},
  autoSwitchConfig = null,
  onAutoSwitchNotifyChange = null,
  onOpenAutoSwitch = null,
  isTrayBatteryPluginEnabled = false,
  onEnableTrayBatteryPlugin = null,
  notificationSettings = null,
  onNotificationSettingsChange = null,
  initialExtensionSubView = 'installed',
  extensionInstalledState = null,
  registryExtensions = null,
  emptyShellMode = false,
  safeMode = false,
  onToggleEmptyShellMode = null,
  onToggleExtension = null,
  onInstallExtension = null,
  onUninstallExtension = null,
  onImportLocalManifest = null,
  onImportLocalArchive = null,
  onRefreshRegistries = null,
  extensionCustomSources = null,
  onAddCustomSource = null,
  onUpdateCustomSource = null,
  onRemoveCustomSource = null,
  onTestCustomSource = null,
  onExtensionsChanged = null,
  autoOpenLocalImport = false,
  onAutoOpenLocalImportHandled = null,
  presentation = 'modal',
  isRgbSyncPluginEnabled = false,
  onOpenRgbSyncAi = null,
}) {
  const isPage = presentation === 'page';
  const { addToast } = useToast();
  const { colorMode, resolvedColorMode, performanceMode, activeTheme, stylePreset, isLiquidGlass3, wallpaper, presets, wallpaperPresets } = useTheme();
  const { t, language, setLanguage, languages } = useI18n();
  const resolvedStylePreset = stylePreset || activeTheme?.style?.preset || 'liquid-glass-2';
  const isLg3 = Boolean(isLiquidGlass3 || resolvedStylePreset === 'liquid-glass-3');
  const [devClicks, setDevClicks] = useState(0);
  const [trayBatteryState, setTrayBatteryState] = useState(() => trayBatteryService.getState());
  const [isRefreshingBattery, setIsRefreshingBattery] = useState(false);
  const [gameGuardState, setGameGuardState] = useState(() => gameGuardService.getState());
  const [gameGuardExeInput, setGameGuardExeInput] = useState('');
  const [gameGuardListOpen, setGameGuardListOpen] = useState(false);

  const [mcpStatus, setMcpStatus] = useState(() => buildFallbackMcpStatus());
  const [mcpBusy, setMcpBusy] = useState(false);
  const [mcpPortDraft, setMcpPortDraft] = useState('17420');
  const [mcpTokenVisible, setMcpTokenVisible] = useState(false);
  const [activeMcpVendor, setActiveMcpVendor] = useState('antigravity');
  const [mcpCopiedKey, setMcpCopiedKey] = useState('');

  useEffect(() => {
    const unsub = subscribeAiMcpStatus((next) => {
      if (next) {
        setMcpStatus(next);
        if (next.port) setMcpPortDraft(String(next.port));
      }
    });
    getAiMcpStatus()
      .then((next) => {
        if (next) {
          setMcpStatus(next);
          if (next.port) setMcpPortDraft(String(next.port));
        }
      })
      .catch(() => {});
    return unsub;
  }, []);

  const markMcpCopied = useCallback((key) => {
    setMcpCopiedKey(key);
    window.setTimeout(() => {
      setMcpCopiedKey((prev) => (prev === key ? '' : prev));
    }, 1800);
  }, []);

  const handleCopyMcpText = useCallback(
    async (key, text, successMsg) => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        markMcpCopied(key);
        addToast?.({ message: successMsg, type: 'success' });
      } catch {
        const ok = typeof fallbackCopyText === 'function' ? fallbackCopyText(text) : false;
        if (ok) {
          markMcpCopied(key);
          addToast?.({ message: successMsg, type: 'success' });
        } else {
          addToast?.({ message: '剪贴板写入失败，请手动选中复制', type: 'warning' });
        }
      }
    },
    [addToast, markMcpCopied]
  );

  const handleToggleGlobalMcp = useCallback(
    async (nextEnabled) => {
      setMcpBusy(true);
      try {
        const next = await configureAiMcp({ enabled: Boolean(nextEnabled) });
        setMcpStatus(next);
        if (next.port) setMcpPortDraft(String(next.port));
        addToast?.({
          message: next.running
            ? `全软件 MCP 服务已启动（127.0.0.1:${next.port}）`
            : '全软件 MCP 服务已关闭',
          type: next.lastError ? 'error' : 'success',
        });
      } catch (err) {
        addToast?.({ message: err?.message || '切换 MCP 服务状态失败', type: 'error' });
      } finally {
        setMcpBusy(false);
      }
    },
    [addToast]
  );

  const handleApplyMcpPort = useCallback(async () => {
    const parsed = Number(String(mcpPortDraft || '').trim());
    if (!Number.isInteger(parsed) || parsed < 1024 || parsed > 65535) {
      addToast?.({ message: '端口必须是 1024 ~ 65535 之间的整数', type: 'warning' });
      return;
    }
    setMcpBusy(true);
    try {
      const next = await configureAiMcp({ port: parsed });
      setMcpStatus(next);
      setMcpPortDraft(String(next.port || parsed));
      addToast?.({
        message: next.lastError
          ? `端口应用失败：${next.lastError}`
          : `MCP 端口已更新为 ${next.port || parsed}`,
        type: next.lastError ? 'error' : 'success',
      });
    } catch (err) {
      addToast?.({ message: err?.message || '更新端口失败', type: 'error' });
    } finally {
      setMcpBusy(false);
    }
  }, [mcpPortDraft, addToast]);

  const handleRotateGlobalMcpToken = useCallback(async () => {
    setMcpBusy(true);
    try {
      const next = await configureAiMcp({ rotateToken: true });
      setMcpStatus(next);
      addToast?.({ message: '已重置 MCP Bearer 密钥，请重新复制配置给外部 Agent', type: 'success' });
    } catch (err) {
      addToast?.({ message: err?.message || '重置密钥失败', type: 'error' });
    } finally {
      setMcpBusy(false);
    }
  }, [addToast]);

  useEffect(() => {
    const unsub = trayBatteryService.subscribe((next) => setTrayBatteryState(next));
    setTrayBatteryState(trayBatteryService.getState());
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = gameGuardService.subscribe((next) => setGameGuardState(next));
    setGameGuardState(gameGuardService.getState());
    return unsub;
  }, []);

  // 健壮剪贴板复制：优先 Clipboard API，在 Electron 窗口失焦或权限受限时自动回退 execCommand
  const copyTextSafely = React.useCallback(async (text) => {
    const clean = String(text ?? '');
    if (!clean) return false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      if (typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = clean;
        ta.setAttribute('readonly', 'true');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return Boolean(ok);
      }
    } catch {
      return false;
    }
    return false;
  }, []);
  const [activeSection, setActiveSection] = useState(initialSection); // 'general' | 'notifications' | 'feedback' | 'about'
  const [sponsorFeed, setSponsorFeed] = useState(() => getCachedSponsors()?.data || getDefaultSponsorState());
  const [showAllSponsors, setShowAllSponsors] = useState(false);
  const [contributorsFeed, setContributorsFeed] = useState(() => getCachedContributors()?.data || getDefaultContributorsState());
  const [showAllContributors, setShowAllContributors] = useState(false);

  const refreshSponsors = React.useCallback(async (forceRefresh = false, bypassCooldown = false) => {
    const next = await fetchAfdianSponsors({ forceRefresh, bypassCooldown });
    setSponsorFeed(next);
  }, []);

  const refreshContributors = React.useCallback(async (forceRefresh = false, bypassCooldown = false) => {
    const next = await fetchGithubContributors({ forceRefresh, bypassCooldown });
    setContributorsFeed(next);
  }, []);

  useEffect(() => {
    if (isOpen && activeSection === 'about') {
      void refreshSponsors(false, false);
      void refreshContributors(false, false);
    }
  }, [isOpen, activeSection, refreshSponsors, refreshContributors]);

  useEffect(() => {
    const onEndpointUpdated = () => {
      void refreshSponsors(true, true);
    };
    window.addEventListener('openflux-sponsor-endpoint-updated', onEndpointUpdated);
    return () => window.removeEventListener('openflux-sponsor-endpoint-updated', onEndpointUpdated);
  }, [refreshSponsors]);
  const [changelogPageIndex, setChangelogPageIndex] = useState(0);
  const navRef = useRef(null);
  const navPillRef = useRef(null);
  const prevPillRectRef = useRef(null);
  const prevSectionRef = useRef(activeSection);
  const pillAnimRef = useRef(null);
  const [navPillRect, setNavPillRect] = useState(null);

  const sidebarDensity = activeTheme?.components?.sidebar?.density || 'comfortable';
  const sidebarIndicator = activeTheme?.components?.sidebar?.activeIndicator || 'pill';
  const radiusScale = activeTheme?.style?.radiusScale || 'apple';

  const measureNavPill = useCallback(
    (animate = false) => {
      const container = navRef.current;
      if (!container) return;
      const activeEl = container.querySelector('[data-active="true"]');
      if (!activeEl || !activeEl.offsetWidth || !activeEl.offsetHeight) return;

      const next = {
        x: activeEl.offsetLeft,
        y: activeEl.offsetTop,
        w: activeEl.offsetWidth,
        h: activeEl.offsetHeight,
      };
      const prev = prevPillRectRef.current;
      const unchanged =
        prev &&
        Math.abs(next.x - prev.x) <= 1 &&
        Math.abs(next.y - prev.y) <= 1 &&
        Math.abs(next.w - prev.w) <= 1 &&
        Math.abs(next.h - prev.h) <= 1;
      if (!animate && unchanged) {
        return;
      }
      prevPillRectRef.current = next;
      setNavPillRect(next);

      const pillEl = navPillRef.current;
      if (pillAnimRef.current) {
        try {
          pillAnimRef.current.cancel();
        } catch {}
        pillAnimRef.current = null;
      }
      if (
        performanceMode === 'concise' ||
        !animate ||
        !prev ||
        !pillEl ||
        typeof pillEl.animate !== 'function' ||
        (Math.abs(next.x - prev.x) <= 1 && Math.abs(next.y - prev.y) <= 1)
      ) {
        return;
      }
      const dy = next.y - prev.y;
      const extraH = Math.abs(dy) > 8 ? Math.min(18, Math.abs(dy) * 0.24) : 0;
      const midY = prev.y + dy * 0.42;
      try {
        const anim = pillEl.animate(
          [
            {
              width: `${prev.w}px`,
              height: `${prev.h}px`,
              transform: `translate3d(${prev.x}px, ${prev.y}px, 0) scale(1, 1)`,
            },
            {
              width: `${next.w}px`,
              height: `${next.h + extraH}px`,
              transform: `translate3d(${next.x}px, ${midY}px, 0) scaleX(0.94) scaleY(1.16)`,
              offset: 0.35,
            },
            {
              width: `${next.w}px`,
              height: `${next.h}px`,
              transform: `translate3d(${next.x}px, ${next.y}px, 0) scale(1, 1)`,
            },
          ],
          { duration: 320, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
        );
        pillAnimRef.current = anim;
        anim.onfinish = () => {
          if (pillAnimRef.current === anim) pillAnimRef.current = null;
        };
      } catch {}
    },
    [performanceMode]
  );

  useLayoutEffect(() => {
    if (!isOpen) {
      prevPillRectRef.current = null;
      prevSectionRef.current = activeSection;
      setNavPillRect(null);
      return;
    }
    const sectionChanged = prevSectionRef.current !== activeSection;
    prevSectionRef.current = activeSection;
    measureNavPill(sectionChanged && prevPillRectRef.current !== null);
  }, [isOpen, activeSection, language, sidebarDensity, sidebarIndicator, radiusScale, measureNavPill]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let rafId2 = null;
    const rafId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => {
            measureNavPill(false);
            rafId2 = requestAnimationFrame(() => measureNavPill(false));
          })
        : null;
    let ro = null;
    if (typeof ResizeObserver === 'function' && navRef.current) {
      ro = new ResizeObserver(() => measureNavPill(false));
      ro.observe(navRef.current);
      navRef.current.querySelectorAll('button, [data-active]').forEach((el) => ro.observe(el));
    }
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (rafId2 !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId2);
      }
      if (ro) ro.disconnect();
    };
  }, [isOpen, language, sidebarDensity, sidebarIndicator, radiusScale, measureNavPill]);

  const navPillStyle = navPillRect
    ? {
        position: 'absolute',
        top: 0,
        left: 0,
        width: `${navPillRect.w}px`,
        height: `${navPillRect.h}px`,
        transform: `translate3d(${navPillRect.x}px, ${navPillRect.y}px, 0)`,
        opacity: 1,
        pointerEvents: 'none',
      }
    : { opacity: 0, pointerEvents: 'none' };
  
  // 常规设置与通知状态
  const [autoLaunch, setAutoLaunch] = useState(false);
  const [launchMinimizeToTray, setLaunchMinimizeToTray] = useState(false);
  const [closeAction, setCloseAction] = useState('tray'); // 'exit' | 'tray'
  const [autoUpdate, setAutoUpdate] = useState(true);
  const [showHomeUpdateNotice, setShowHomeUpdateNotice] = useState(true);
  const [uiScale, setUiScale] = useState('default');
  const [axisCount, setAxisCount] = useState(axisService.axes?.length || 253);
  const [notifyManualProfile, setNotifyManualProfile] = useState(() =>
    notificationSettings?.notifyManualProfile !== undefined
      ? Boolean(notificationSettings.notifyManualProfile)
      : DEFAULT_NOTIFICATION_PREFS.notifyManualProfile
  );
  const [notifyLockKeys, setNotifyLockKeys] = useState(() =>
    notificationSettings?.notifyLockKeys !== undefined
      ? Boolean(notificationSettings.notifyLockKeys)
      : DEFAULT_NOTIFICATION_PREFS.notifyLockKeys
  );
  const [notifyLockKeyFilter, setNotifyLockKeyFilter] = useState(() => ({
    CapsLock: notificationSettings?.notifyLockKeyFilter?.CapsLock !== false,
    NumLock: notificationSettings?.notifyLockKeyFilter?.NumLock !== false,
    ScrollLock: notificationSettings?.notifyLockKeyFilter?.ScrollLock !== false,
  }));
  const [notifyFullscreenAvoidance, setNotifyFullscreenAvoidance] = useState(() =>
    notificationSettings?.notifyFullscreenAvoidance === 'all' ? 'all' : 'exclusive'
  );
  const previewSeqRef = useRef(0);

  // 当父组件传入的 notificationSettings 更新时同步本地开关状态
  React.useEffect(() => {
    if (!notificationSettings) return;
    if (notificationSettings.notifyManualProfile !== undefined) {
      setNotifyManualProfile(Boolean(notificationSettings.notifyManualProfile));
    }
    if (notificationSettings.notifyLockKeys !== undefined) {
      setNotifyLockKeys(Boolean(notificationSettings.notifyLockKeys));
    }
    if (notificationSettings.notifyLockKeyFilter) {
      setNotifyLockKeyFilter({
        CapsLock: notificationSettings.notifyLockKeyFilter.CapsLock !== false,
        NumLock: notificationSettings.notifyLockKeyFilter.NumLock !== false,
        ScrollLock: notificationSettings.notifyLockKeyFilter.ScrollLock !== false,
      });
    }
    if (notificationSettings.notifyFullscreenAvoidance !== undefined) {
      setNotifyFullscreenAvoidance(
        notificationSettings.notifyFullscreenAvoidance === 'all' ? 'all' : 'exclusive'
      );
    }
  }, [
    notificationSettings?.notifyManualProfile,
    notificationSettings?.notifyLockKeys,
    notificationSettings?.notifyLockKeyFilter,
    notificationSettings?.notifyFullscreenAvoidance,
  ]);

  // 监听轴体库更新与 OTA 状态事件，实时响应轴体数量与版本渠道
  React.useEffect(() => {
    const handleAxesUpdate = () => {
      setAxisCount(axisService.axes?.length || 253);
      setUpdateChannel(updaterService.getUpdateChannel());
    };
    window.addEventListener('sparklink-axes-updated', handleAxesUpdate);
    window.addEventListener('sparklink-update-status-refresh', handleAxesUpdate);
    return () => {
      window.removeEventListener('sparklink-axes-updated', handleAxesUpdate);
      window.removeEventListener('sparklink-update-status-refresh', handleAxesUpdate);
    };
  }, []);

  // 初始化加载已保存的设置
  React.useEffect(() => {
    const applyLoadedSettings = (s) => {
      if (!s) return;
      if (s.autoLaunch !== undefined) setAutoLaunch(!!s.autoLaunch);
      if (s.launchMinimizeToTray !== undefined) setLaunchMinimizeToTray(!!s.launchMinimizeToTray);
      if (s.closeAction !== undefined) setCloseAction(s.closeAction);
      if (s.autoUpdate !== undefined) setAutoUpdate(!!s.autoUpdate);
      if (s.showHomeUpdateNotice !== undefined) setShowHomeUpdateNotice(!!s.showHomeUpdateNotice);
      if (s.notifyManualProfile !== undefined) setNotifyManualProfile(Boolean(s.notifyManualProfile));
      if (s.notifyLockKeys !== undefined) setNotifyLockKeys(Boolean(s.notifyLockKeys));
      if (s.notifyLockKeyFilter && typeof s.notifyLockKeyFilter === 'object') {
        setNotifyLockKeyFilter({
          CapsLock: s.notifyLockKeyFilter.CapsLock !== false,
          NumLock: s.notifyLockKeyFilter.NumLock !== false,
          ScrollLock: s.notifyLockKeyFilter.ScrollLock !== false,
        });
      }
      if (s.notifyFullscreenAvoidance !== undefined) {
        setNotifyFullscreenAvoidance(s.notifyFullscreenAvoidance === 'all' ? 'all' : 'exclusive');
      }
    };

    if (window.electronAPI?.getAppSettings) {
      window.electronAPI.getAppSettings().then((s) => {
        if (s) applyLoadedSettings(s);
      }).catch(() => {});
    }
    try {
      const saved = readStoredHubSettings();
      if (saved) {
        applyLoadedSettings(saved);
      }
      const savedScale = localStorage.getItem('sparklink_hub_ui_scale');
      if (savedScale) {
        setUiScale(savedScale);
        const factorMap = { default: 1.0, '110': 1.1, '125': 1.25 };
        const factor = factorMap[savedScale] || 1.0;
        if (window.electronAPI?.setZoomFactor) {
          window.electronAPI.setZoomFactor(factor);
        }
      }
    } catch (e) {}
  }, []);

  const persistHubSettings = useCallback(
    (partialSettings) => {
      const existing = readStoredHubSettings() || {};
      const merged = mergeHubSettingsWithNotifications(
        {
          ...existing,
          autoLaunch,
          launchMinimizeToTray,
          closeAction,
          autoUpdate,
          showHomeUpdateNotice,
          notifyManualProfile,
          notifyLockKeys,
          notifyLockKeyFilter,
          notifyFullscreenAvoidance,
          ...(partialSettings || {}),
        },
        {
          notifyManualProfile:
            partialSettings?.notifyManualProfile !== undefined
              ? partialSettings.notifyManualProfile
              : notifyManualProfile,
          notifyLockKeys:
            partialSettings?.notifyLockKeys !== undefined
              ? partialSettings.notifyLockKeys
              : notifyLockKeys,
          notifyLockKeyFilter:
            partialSettings?.notifyLockKeyFilter !== undefined
              ? partialSettings.notifyLockKeyFilter
              : notifyLockKeyFilter,
          notifyFullscreenAvoidance:
            partialSettings?.notifyFullscreenAvoidance !== undefined
              ? partialSettings.notifyFullscreenAvoidance
              : notifyFullscreenAvoidance,
          notifyLanguage: partialSettings?.notifyLanguage || language,
        },
        language
      );

      writeStoredHubSettings(merged);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-hub-settings-changed', { detail: merged }));
      }
      if (window.electronAPI?.syncAppSettings) {
        window.electronAPI.syncAppSettings(merged).catch(() => {});
      } else if (window.electronAPI?.saveAppSettings) {
        window.electronAPI.saveAppSettings(merged).catch(() => {});
      }
      return merged;
    },
    [
      autoLaunch,
      autoUpdate,
      showHomeUpdateNotice,
      closeAction,
      language,
      launchMinimizeToTray,
      notifyFullscreenAvoidance,
      notifyLockKeyFilter,
      notifyLockKeys,
      notifyManualProfile,
    ]
  );

  const handleSettingChange = (key, val) => {
    if (key === 'autoLaunch') setAutoLaunch(val);
    if (key === 'launchMinimizeToTray') setLaunchMinimizeToTray(val);
    if (key === 'closeAction') setCloseAction(val);
    if (key === 'autoUpdate') setAutoUpdate(val);
    if (key === 'showHomeUpdateNotice') setShowHomeUpdateNotice(val);

    persistHubSettings({ [key]: val });

    const toastMsgMap = {
      autoLaunch: val
        ? t('settings.toastAutoLaunchOn', '开机自启动已开启')
        : t('settings.toastAutoLaunchOff', '开机自启动已关闭'),
      launchMinimizeToTray: val
        ? t('settings.toastMinimizeOnStartOn', '启动时最小化到系统托盘已开启')
        : t('settings.toastMinimizeOnStartOff', '启动时最小化到系统托盘已关闭'),
      closeAction: val === 'tray'
        ? t('settings.toastCloseToTray', '已设置为：关闭面板时最小化到托盘')
        : t('settings.toastCloseToExit', '已设置为：关闭面板时退出程序'),
      autoUpdate: val
        ? t('settings.toastAutoUpdateOn', '已开启主页更新提醒（启动时轻量检查版本，不自动下载）')
        : t('settings.toastAutoUpdateOff', '已关闭主页更新提醒（已停止启动检查，可随时手动检查）'),
      showHomeUpdateNotice: val
        ? t('settings.toastShowHomeUpdateNoticeOn', '已开启主页更新通知提醒')
        : t('settings.toastShowHomeUpdateNoticeOff', '已隐藏主页更新通知（仍可在设置中随时查看更新）'),
    };

    addToast({
      message: toastMsgMap[key] || t('settings.toastSettingsUpdated', '系统设置已更新并生效'),
      type: 'success',
      duration: 1500,
    });
  };

  const handleNotificationToggle = (key, nextVal) => {
    const enabled = Boolean(nextVal);
    if (key === 'notifyManualProfile') setNotifyManualProfile(enabled);
    if (key === 'notifyLockKeys') setNotifyLockKeys(enabled);

    const nextPrefs = normalizeNotificationPrefs(
      {
        notifyManualProfile: key === 'notifyManualProfile' ? enabled : notifyManualProfile,
        notifyLockKeys: key === 'notifyLockKeys' ? enabled : notifyLockKeys,
        notifyLockKeyFilter,
        notifyFullscreenAvoidance,
        notifyLanguage: language,
      },
      language
    );

    if (typeof onNotificationSettingsChange === 'function') {
      onNotificationSettingsChange(nextPrefs);
    }

    persistHubSettings({
      [key]: enabled,
      notifyLockKeyFilter,
      notifyFullscreenAvoidance,
      notifyLanguage: language,
    });

    const msg =
      key === 'notifyManualProfile'
        ? enabled
          ? t('settings.toastNotifyManualOn', '已开启手动切换板载通知')
          : t('settings.toastNotifyManualOff', '已关闭手动切换板载通知')
        : enabled
          ? t('settings.toastNotifyLockKeysOn', '已开启按键切换通知 (Caps / Num / Scroll Lock)')
          : t('settings.toastNotifyLockKeysOff', '已关闭按键切换通知');

    addToast({
      message: msg,
      type: 'success',
      duration: 1600,
    });
  };

  const handleLockKeyFilterToggle = (lockKey) => {
    const nextFilter = {
      ...notifyLockKeyFilter,
      [lockKey]: !notifyLockKeyFilter[lockKey],
    };
    setNotifyLockKeyFilter(nextFilter);
    const nextPrefs = normalizeNotificationPrefs(
      {
        notifyManualProfile,
        notifyLockKeys,
        notifyLockKeyFilter: nextFilter,
        notifyFullscreenAvoidance,
        notifyLanguage: language,
      },
      language
    );
    if (typeof onNotificationSettingsChange === 'function') {
      onNotificationSettingsChange(nextPrefs);
    }
    persistHubSettings({ notifyLockKeyFilter: nextFilter });
  };

  const handleFullscreenAvoidanceChange = (mode) => {
    const nextMode = mode === 'all' ? 'all' : 'exclusive';
    setNotifyFullscreenAvoidance(nextMode);
    const nextPrefs = normalizeNotificationPrefs(
      {
        notifyManualProfile,
        notifyLockKeys,
        notifyLockKeyFilter,
        notifyFullscreenAvoidance: nextMode,
        notifyLanguage: language,
      },
      language
    );
    if (typeof onNotificationSettingsChange === 'function') {
      onNotificationSettingsChange(nextPrefs);
    }
    persistHubSettings({ notifyFullscreenAvoidance: nextMode });
    addToast({
      message:
        nextMode === 'all'
          ? t('settings.toastFullscreenMuteAll', '已切换为：所有全屏应用静默免打扰')
          : t('settings.toastFullscreenExclusiveOnly', '已切换为：独占全屏与 4:3 智能避让'),
      type: 'success',
      duration: 1600,
    });
  };

  const handlePreviewNotification = (type) => {
    previewSeqRef.current += 1;
    const seq = previewSeqRef.current;
    const api = typeof window !== 'undefined' ? window.electronAPI : null;
    if (type === 'osd') {
      const keys = ['CapsLock', 'NumLock', 'ScrollLock'];
      const key = keys[(seq - 1) % keys.length];
      const active = seq % 2 === 1;
      if (api?.previewNotification) {
        api.previewNotification({ type: 'osd', key, active }).catch(() => {});
        return;
      }
      addToast({
        message: `${key} ${active ? 'ON' : 'OFF'}`,
        type: 'info',
        duration: 1400,
      });
      return;
    }
    const slotNum = ((seq - 1) % 4) + 1;
    const slotTitle = t('settings.notifyManualDesktopTitle', '手动切换板载');
    const slotBody = t('settings.notifyPreviewProfileBody', { index: slotNum });
    if (api?.previewNotification) {
      api
        .previewNotification({
          type: 'toast',
          title: slotTitle,
          body: slotBody,
          badge: `#${slotNum}`,
          subtitle: 'OpenFlux Hub',
        })
        .catch(() => {});
      return;
    }
    addToast({ message: `${slotTitle} · ${slotBody}`, type: 'success', duration: 1800 });
  };

  const handleAutoSwitchNotifyToggle = async (nextVal) => {
    const enabled = Boolean(nextVal);
    if (typeof onAutoSwitchNotifyChange === 'function') {
      await onAutoSwitchNotifyChange(enabled);
    }
    addToast({
      message: enabled
        ? t('settings.toastNotifyAutoOn', '已开启自动切换板载通知')
        : t('settings.toastNotifyAutoOff', '已关闭自动切换板载通知'),
      type: 'success',
      duration: 1600,
    });
  };

  const handleUiScaleChange = (val) => {
    setUiScale(val);
    const factorMap = { default: 1.0, '110': 1.1, '125': 1.25 };
    const factor = factorMap[val] || 1.0;
    if (window.electronAPI?.setZoomFactor) {
      window.electronAPI.setZoomFactor(factor);
    }
    try {
      localStorage.setItem('sparklink_hub_ui_scale', val);
    } catch (e) {}
    addToast({
      message: t('settings.toastUiScaleSet', {
        scale: val === 'default' ? t('settings.scaleDefault', '默认 (100%)') : `${val}%`,
      }),
      type: 'info',
      duration: 1500,
    });
  };

  const handleOpenLogsFolder = async () => {
    try {
      if (window.electronAPI?.openLogsFolder) {
        const res = await window.electronAPI.openLogsFolder();
        if (res?.success) {
          addToast({ message: t('settings.toastOpenLogsSuccess', { path: res.path }), type: 'success' });
        } else {
          addToast({ message: res?.error || t('settings.toastOpenLogsFailed', '打开日志目录失败'), type: 'error' });
        }
      } else {
        addToast({ message: t('settings.toastOpenLogsWebUnsupported', '网页端环境不支持打开本地日志目录'), type: 'warning' });
      }
    } catch (e) {
      addToast({ message: t('settings.toastOpenLogsError', { error: e.message }), type: 'error' });
    }
  };

  const collectDiagnosticReportText = async (maxLines = 120) => {
    let reportText = '';
    try {
      if (window.electronAPI?.getRecentLogs) {
        const res = await window.electronAPI.getRecentLogs(maxLines);
        if (res?.success && res.report) {
          reportText = res.report;
        }
      }
    } catch {
      // fall through to environment summary header
    }
    if (!reportText) {
      const verStr = updaterService.isCurrentVersionBeta()
        ? updaterService.getCurrentAppVersion()
        : `v${updaterService.getCurrentAppVersion()}`;
      reportText = [
        `==================================================`,
        t('settings.diagReportHeader', 'OpenFlux Hub 运行诊断报告'),
        t('settings.diagReportTime', { time: new Date().toLocaleString() }),
        t('settings.diagReportVersion', { version: verStr }),
        t('settings.diagReportChannel', { channel: updateChannel }),
        t('settings.diagReportBuildCode', { code: updaterService.getCurrentAppBuildTimeCode() }),
        `==================================================`,
        t('settings.diagReportNoErrors', '(未检测到异常报错记录，系统运行平稳)'),
      ].join('\n');
    }
    return reportText;
  };

  const handleCopyDiagnostics = async () => {
    try {
      const reportText = await collectDiagnosticReportText(100);
      const copied = await copyTextSafely(reportText);
      if (copied) {
        addToast({ message: t('settings.copyDiagSuccess', '已复制运行诊断报告！可直接发送给开发者排查'), type: 'success', duration: 3000 });
      } else {
        addToast({ message: t('settings.toastClipboardUnavailable', '无法访问剪贴板'), type: 'error' });
      }
    } catch (e) {
      addToast({ message: t('settings.toastCopyDiagFailed', { error: e.message }), type: 'error' });
    }
  };

  // 反馈内容草稿与云端双通道反馈状态
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackCategory, setFeedbackCategory] = useState('driver-ui'); // 'driver-ui' | 'device-bug'
  const [feedbackDeviceModel, setFeedbackDeviceModel] = useState('');
  const [feedbackSubmitter, setFeedbackSubmitter] = useState('');
  const [feedbackProbedGroups, setFeedbackProbedGroups] = useState([]);
  const [feedbackSelectedGroupKeys, setFeedbackSelectedGroupKeys] = useState(() => new Set());
  const [showFeedbackDevicePicker, setShowFeedbackDevicePicker] = useState(false);
  const [feedbackDeviceFilter, setFeedbackDeviceFilter] = useState('');
  const [feedbackAutoFilledModel, setFeedbackAutoFilledModel] = useState('');
  const [feedbackScanning, setFeedbackScanning] = useState(false);
  const [feedbackIncludeLogs, setFeedbackIncludeLogs] = useState(true);
  const [feedbackIncludeMock, setFeedbackIncludeMock] = useState(true);
  const [feedbackConsent, setFeedbackConsent] = useState(true);
  const [feedbackUploading, setFeedbackUploading] = useState(false);
  const [feedbackReceipt, setFeedbackReceipt] = useState(null);
  const [feedbackUploadError, setFeedbackUploadError] = useState('');

  // 同步外部 initialSection
  React.useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
    if (isOpen) {
      setUpdateChannel(updaterService.getUpdateChannel());
    }
  }, [initialSection, isOpen]);

  // 更新中心状态 (数据库更新 & 驱动软件更新)
  const [updateChannel, setUpdateChannel] = useState(() => updaterService.getUpdateChannel());
  const [showBetaWarningModal, setShowBetaWarningModal] = useState(false);
  const [betaAgreementChecked, setBetaAgreementChecked] = useState(false);
  const [showBetaExitTipModal, setShowBetaExitTipModal] = useState(false);

  // 严格隔离：正式版只展示正式版更新记录，Beta 渠道只展示 Beta 测试版更新记录
  const activeChangelogList = useMemo(() => {
    return updateChannel === 'beta' ? BETA_CHANGELOG : RELEASE_CHANGELOG;
  }, [updateChannel]);

  React.useEffect(() => {
    setChangelogPageIndex(0);
  }, [updateChannel]);

  const [libVersion, setLibVersion] = useState(() => updaterService.getCurrentLibVersion());
  const [dbUpdateUrl, setDbUpdateUrl] = useState(() => updaterService.getDbUpdateUrl());
  const [appUpdateUrl, setAppUpdateUrl] = useState(() => updaterService.getAppUpdateUrl());
  
  // 数据库更新状态
  const [isCheckingDb, setIsCheckingDb] = useState(false);
  const [dbCheckResult, setDbCheckResult] = useState(null);
  const [isUpdatingDb, setIsUpdatingDb] = useState(false);

  // 驱动更新状态（含后台预下载就绪态）
  const [isCheckingApp, setIsCheckingApp] = useState(false);
  const [appCheckResult, setAppCheckResult] = useState(null);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [appDownloadProgress, setAppDownloadProgress] = useState(0);
  const [readyAppUpdate, setReadyAppUpdate] = useState(null);
  const [bgUpdateState, setBgUpdateState] = useState(null);

  // 综合更新检测状态
  const [isCheckingBoth, setIsCheckingBoth] = useState(false);

  // 每次打开弹窗或切换至更新中心时重新读取最新直链、版本与已就绪安装包
  React.useEffect(() => {
    if (isOpen) {
      setUpdateChannel(updaterService.getUpdateChannel());
      setLibVersion(updaterService.getCurrentLibVersion());
      setDbUpdateUrl(updaterService.getDbUpdateUrl());
      setAppUpdateUrl(updaterService.getAppUpdateUrl());
      updaterService.getReadyAppUpdate().then((meta) => setReadyAppUpdate(meta)).catch(() => {});
    }
  }, [isOpen, activeSection]);

  // 实时同步后台预下载进度与就绪态
  React.useEffect(() => {
    let active = true;
    updaterService.getReadyAppUpdate().then((meta) => {
      if (active) setReadyAppUpdate(meta);
    }).catch(() => {});

    const onReadyChanged = (ev) => {
      if (!active) return;
      if (ev?.detail?.filePath) setReadyAppUpdate(ev.detail);
    };
    window.addEventListener('sparklink-ready-update-changed', onReadyChanged);

    let unsub = null;
    if (window.electronAPI?.onUpdateDownloadState) {
      unsub = window.electronAPI.onUpdateDownloadState((state) => {
        if (!active || !state) return;
        setBgUpdateState(state);
        if (state.status === 'ready' && state.filePath) {
          setReadyAppUpdate(state);
        }
      });
    }
    return () => {
      active = false;
      window.removeEventListener('sparklink-ready-update-changed', onReadyChanged);
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const isDbConfigured = Boolean(dbUpdateUrl && !dbUpdateUrl.includes('your_account'));
  const isAppConfigured = Boolean(appUpdateUrl && !appUpdateUrl.includes('your_account'));

  const maskUrl = (url) => {
    if (!url || url.includes('your_account')) return t('settings.urlNotConfigured', '暂未配置有效直链');
    if (url.length <= 44) return url;
    return url.slice(0, 24) + '...' + url.slice(-16);
  };

  // 1. 检查并更新数据库 (外设适配库 / 轴体行程数据库)
  const handleCheckAndUpdateDb = async () => {
    setIsCheckingDb(true);
    setDbCheckResult(null);
    const targetDbUrl = updaterService.getDbUpdateUrl();
    setDbUpdateUrl(targetDbUrl);

    try {
      const res = await updaterService.checkBothVersions({
        dbUrl: targetDbUrl,
        appUrl: '',
      });
      setDbCheckResult(res);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: res }));
      }
      if (typeof onUpdateStatusChange === 'function') {
        onUpdateStatusChange(res);
      }

      if (!isDbConfigured) {
        addToast({
          message: t('settings.toastDbUrlNotConfigured', '暂未在开发者后台配置有效的数据库更新链接'),
          type: 'warning',
        });
      } else if (res.libError) {
        addToast({ message: t('settings.toastDbCheckFailed', { error: res.libError }), type: 'error' });
      } else if (res.hasLibUpdate) {
        addToast({
          message: t('settings.toastDbUpdateFound', {
            version: res.cloudLibVersion,
            count: res.cloudLibTotalDevices,
          }),
          type: 'info',
        });
      } else {
        addToast({ message: t('settings.dbUpToDate', '当前外设适配库已是最新版本！'), type: 'success' });
      }
    } catch (err) {
      addToast({ message: t('settings.toastDbCheckError', { error: err.message }), type: 'error' });
    } finally {
      setIsCheckingDb(false);
    }
  };

  // 一键差量热覆写数据库
  const handleApplyDbUpdate = async () => {
    setIsUpdatingDb(true);
    try {
      const downloadUrl = dbCheckResult?.libDownloadUrl || updaterService.getDbUpdateUrl();
      const prefetched = (dbCheckResult?.rawDbData && Array.isArray(dbCheckResult.rawDbData.profiles)) ? dbCheckResult.rawDbData : null;
      const res = await updaterService.performOnlineDbUpdate(downloadUrl, prefetched);
      setLibVersion(updaterService.getCurrentLibVersion());

      // 核心需求：热更新完成后无需重启，立即主动二次全量扫描，确认当前数据库已是最新
      const recheckRes = await updaterService.checkBothVersions({ dbUrl: '', appUrl: '' });
      setDbCheckResult(recheckRes);

      // 实时向首页广播事件，彻底消除首页顶栏的“更新可用”提示与小红点！
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: recheckRes }));
      }
      if (typeof onUpdateStatusChange === 'function') {
        onUpdateStatusChange(recheckRes);
      }

      const axisCountPart = res.importedAxesCount > 0
        ? t('settings.dbAxesImportedPart', { count: res.importedAxesCount })
        : '';
      addToast({
        message: t('settings.toastDbUpdateSuccess', {
          count: res.count,
          axesPart: axisCountPart,
          version: res.libVersion,
        }),
        type: 'success',
        duration: 3500,
      });
    } catch (err) {
      addToast({ message: t('settings.toastDbUpdateFailed', { error: err.message }), type: 'error' });
    } finally {
      setIsUpdatingDb(false);
    }
  };

  // 导入本地离线适配库包
  const handleImportOfflineLib = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const isZip = file.name.endsWith('.spkdb') || file.name.endsWith('.zip');
      if (isZip) {
        addToast({ message: t('settings.toastOfflineValidating', { name: file.name }), type: 'info' });
        const arrayBuf = await file.arrayBuffer();
        const res = await updaterService.importOfflineBundle(arrayBuf, file.name);
        setLibVersion(updaterService.getCurrentLibVersion());
        addToast({
          message: t('settings.toastOfflineBundleSuccess', { version: res.libVersion, count: res.count }),
          type: 'success',
        });
      } else {
        const text = await file.text();
        const res = updaterService.importOfflineLibFile(text);
        setLibVersion(updaterService.getCurrentLibVersion());
        if (res.isSingleProbe) {
          addToast({
            message: t('settings.toastOfflineProbeSuccess', {
              name: res.deviceName,
              vid: res.vHex,
              pid: res.pHex,
            }),
            type: 'success',
          });
        } else {
          addToast({
            message: t('settings.toastOfflineLibSuccess', { count: res.count, version: res.libVersion }),
            type: 'success',
          });
        }
      }

      // 核心需求：导入离线库完成后无需重启，立即主动二次全量扫描，若数据库已为最新则通知首页消除红点
      const recheckRes = await updaterService.checkBothVersions({ dbUrl: '', appUrl: '' });
      setDbCheckResult(recheckRes);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: recheckRes }));
      }
      if (typeof onUpdateStatusChange === 'function') {
        onUpdateStatusChange(recheckRes);
      }
    } catch (err) {
      addToast({ message: t('settings.toastOfflineImportFailed', { error: err.message }), type: 'error' });
    } finally {
      e.target.value = '';
    }
  };

  // 2. 检查并更新驱动软件客户端本体
  const handleCheckAndUpdateApp = async () => {
    setIsCheckingApp(true);
    setAppCheckResult(null);
    const targetAppUrl = updaterService.getAppUpdateUrl();
    setAppUpdateUrl(targetAppUrl);

    try {
      const res = await updaterService.checkBothVersions({
        dbUrl: '',
        appUrl: targetAppUrl,
      });
      setAppCheckResult(res);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: res }));
      }
      if (typeof onUpdateStatusChange === 'function') {
        onUpdateStatusChange(res);
      }

      if (!isAppConfigured) {
        addToast({
          message: t('settings.toastAppUrlNotConfigured', '暂未在开发者后台配置有效的驱动客户端更新链接'),
          type: 'warning',
        });
      } else if (res.appError) {
        addToast({ message: t('settings.toastAppCheckFailed', { error: res.appError }), type: 'error' });
      } else if (res.isBetaBlockedByNewerOfficial) {
        addToast({
          message: res.betaBlockReason || t('settings.toastBetaBlockedByOfficial', {
            code: updaterService.getCurrentAppBuildTimeCode(),
          }),
          type: 'info',
          duration: 4500,
        });
      } else if (res.cannotDowngradeFromBeta) {
        addToast({
          message: t('settings.toastBetaCannotDowngrade', '当前本地已安装 Beta 测试版，无法直接回退至旧正式版。若需回到正式稳定版，请下载正式版安装包重新安装。'),
          type: 'warning',
          duration: 4500,
        });
      } else if (res.hasAppUpdate) {
        const buildPart = res.cloudAppBuildTimeCode
          ? t('settings.toastAppBuildPart', { code: res.cloudAppBuildTimeCode })
          : '';
        addToast({
          message: t('settings.toastAppUpdateFound', {
            version: res.cloudAppVersion,
            buildPart,
          }),
          type: 'info',
        });
      } else {
        addToast({
          message: updateChannel === 'beta'
            ? t('settings.toastBetaUpToDate', '当前 Beta 测试客户端已是最新版本！')
            : t('settings.toastReleaseUpToDate', '当前正式版驱动客户端已是最新版本！'),
          type: 'success'
        });
      }
    } catch (err) {
      addToast({ message: t('settings.toastAppCheckError', { error: err.message }), type: 'error' });
    } finally {
      setIsCheckingApp(false);
    }
  };

  // 一键下载并自动覆盖安装驱动（若后台已预下载就绪则直接启动安装）
  const handleInstallAppUpdate = async () => {
    setIsUpdatingApp(true);
    setAppDownloadProgress(readyAppUpdate ? 100 : 0);
    try {
      const targetUrl = appCheckResult?.appDownloadUrl || readyAppUpdate?.downloadUrl || updaterService.getAppUpdateUrl();
      const targetVer = appCheckResult?.cloudAppVersion || readyAppUpdate?.version || '';
      const isAlreadyReady = Boolean(
        readyAppUpdate &&
        (readyAppUpdate.downloadUrl === targetUrl || (targetVer && readyAppUpdate.version === targetVer))
      );
      addToast({
        message: isAlreadyReady
          ? t('settings.launchingReadyUpdate', '检测到安装包已在后台下载就绪，正在启动覆盖安装...')
          : t('settings.downloadingUpdate', '正在下载新版驱动安装包，下载完成后将自动启动覆盖安装...'),
        type: 'info',
      });
      const res = await updaterService.performOnlineAppUpdate(
        targetUrl,
        (progress) => {
          setAppDownloadProgress(progress.percent || 0);
        },
        targetVer
      );
      // 记录已升级的标准 Beta 版本号
      if (updateChannel === 'beta' && targetVer) {
        updaterService.recordInstalledBetaVersion(targetVer);
      }
      if (res?.browserOpened) {
        addToast({ message: t('settings.browserDownloadOpened', '已为您在浏览器打开最新安装包下载页面！'), type: 'success' });
      } else if (res && res.success === false) {
        addToast({ message: t('settings.downloadFailed', { error: res.error || '未知错误' }), type: 'error' });
      }
    } catch (err) {
      addToast({ message: t('settings.downloadFailed', { error: err.message }), type: 'error' });
    } finally {
      setIsUpdatingApp(false);
    }
  };

  // 直接启动后台已预下载就绪的本地安装包
  const handleInstallReadyAppUpdate = async () => {
    if (!readyAppUpdate?.filePath) return;
    setIsUpdatingApp(true);
    try {
      addToast({
        message: t('settings.launchingReadyUpdate', '正在启动已预下载的新版安装包并重启覆盖安装...'),
        type: 'info',
      });
      if (updateChannel === 'beta' && readyAppUpdate.version) {
        updaterService.recordInstalledBetaVersion(readyAppUpdate.version);
      }
      const res = await updaterService.installReadyAppUpdate(readyAppUpdate.filePath);
      if (res && res.success === false) {
        addToast({ message: t('settings.downloadFailed', { error: res.error || '启动安装包失败' }), type: 'error' });
      }
    } catch (err) {
      addToast({ message: t('settings.downloadFailed', { error: err.message }), type: 'error' });
    } finally {
      setIsUpdatingApp(false);
    }
  };

  // 手动在浏览器打开安装包下载页面
  const handleOpenAppBrowserDownload = () => {
    const url = appCheckResult?.appDownloadUrl || updaterService.getAppUpdateUrl();
    if (url) {
      openExternal(url, t('settings.extLabelLatestInstaller', '最新驱动安装包下载'));
    }
  };

  // 3. 综合比对检查全部更新
  const handleCheckBothUpdates = async () => {
    setIsCheckingBoth(true);
    try {
      const targetDbUrl = updaterService.getDbUpdateUrl();
      const targetAppUrl = updaterService.getAppUpdateUrl();
      setDbUpdateUrl(targetDbUrl);
      setAppUpdateUrl(targetAppUrl);

      const res = await updaterService.checkBothVersions({
        dbUrl: targetDbUrl,
        appUrl: targetAppUrl,
      });
      setDbCheckResult(res);
      setAppCheckResult(res);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sparklink-update-status-refresh', { detail: res }));
      }
      if (typeof onUpdateStatusChange === 'function') {
        onUpdateStatusChange(res);
      }

      if (res.hasLibUpdate || res.hasAppUpdate) {
        addToast({
          message: t('settings.updateAvailable', {
            lib: res.hasLibUpdate ? t('settings.libUpdateAvailable', '【键盘数据库可更新】') : '',
            app: res.hasAppUpdate ? t('settings.appUpdateAvailable', '【驱动客户端有新版】') : '',
          }),
          type: 'info',
        });
      } else if (!res.libError && !res.appError) {
        addToast({ message: t('settings.allUpToDate', '检测完毕：外设数据库与驱动客户端当前均为最新版本！'), type: 'success' });
      } else {
        addToast({ message: t('settings.partialCheckFailed', '检测完成，部分更新通道未配置有效直链'), type: 'warning' });
      }
    } catch (err) {
      addToast({ message: t('settings.toastBothCheckError', { error: err.message }), type: 'error' });
    } finally {
      setIsCheckingBoth(false);
    }
  };

  const [expandedFaq, setExpandedFaq] = useState(1); // 默认展开第2项常见问题「支持哪些星闪设备与键盘」
  const [expandedLicenseGroups, setExpandedLicenseGroups] = useState({ 0: true }); // 默认展开第1类开源组件 (对齐截图)

  const openExternal = (url, label) => {
    try {
      if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
        window.electronAPI.openExternalUrl(url);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      if (label) {
        addToast({ message: t('settings.toastOpeningExternal', { label }), type: 'info', duration: 1500 });
      }
    } catch (e) {
      console.error('openExternal error:', e);
    }
  };

  const getSelectedFeedbackGroups = () =>
    feedbackProbedGroups.filter((g) => feedbackSelectedGroupKeys.has(g.groupKey));

  const getSelectedFeedbackDescriptors = () => {
    if (feedbackCategory !== 'device-bug') return [];
    return getSelectedFeedbackGroups().flatMap((g) => g.interfaces || []);
  };

  const syncFeedbackDeviceModelFromSelection = (nextKeySet, groups) => {
    const canOverwrite =
      feedbackDeviceModel.trim() === '' || feedbackDeviceModel === feedbackAutoFilledModel;
    if (!canOverwrite) return;
    const nextAuto = (groups || [])
      .filter((g) => nextKeySet.has(g.groupKey))
      .map((g) => g.productName)
      .filter(Boolean)
      .slice(0, 2)
      .join(' / ')
      .slice(0, 80);
    setFeedbackDeviceModel(nextAuto);
    setFeedbackAutoFilledModel(nextAuto);
  };

  const handleFeedbackCategoryChange = (nextCat) => {
    setFeedbackCategory(nextCat);
    if (nextCat !== 'device-bug') {
      setShowFeedbackDevicePicker(false);
    }
  };

  const handleToggleFeedbackGroup = (group) => {
    if (!group?.groupKey) return;
    const next = new Set(feedbackSelectedGroupKeys);
    if (next.has(group.groupKey)) {
      next.delete(group.groupKey);
    } else {
      next.add(group.groupKey);
    }
    setFeedbackSelectedGroupKeys(next);
    syncFeedbackDeviceModelFromSelection(next, feedbackProbedGroups);
  };

  const handleClearFeedbackDevices = () => {
    const next = new Set();
    setFeedbackSelectedGroupKeys(next);
    syncFeedbackDeviceModelFromSelection(next, feedbackProbedGroups);
  };

  const handleScanFeedbackDevices = async () => {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      addToast({
        message: '当前浏览器环境不支持 WebHID 扫描，请手动填写设备型号或在桌面客户端内扫描',
        type: 'warning',
      });
      return;
    }
    setFeedbackScanning(true);
    try {
      let picked = [];
      try {
        picked = await navigator.hid.requestDevice({ filters: [] });
      } catch {
        // 用户取消授权框时继续读取已授权列表
      }
      const authorized = await navigator.hid.getDevices();
      const merged = [];
      const seen = new Set();
      for (const raw of [...(picked || []), ...(authorized || [])]) {
        if (!raw) continue;
        const sig = [
          raw.vendorId,
          raw.productId,
          raw.productName || '',
          (raw.collections || []).map((c) => `${c.usagePage}:${c.usage}`).join(','),
        ].join('|');
        if (seen.has(sig)) continue;
        seen.add(sig);
        const norm = normalizeHidDescriptor(raw);
        merged.push({ ...norm, _sig: sig });
      }
      const groups = groupProbedFeedbackDevices(merged);
      setFeedbackProbedGroups(groups);
      setFeedbackDeviceFilter('');
      const validKeys = new Set(groups.map((g) => g.groupKey));
      const kept = new Set(
        Array.from(feedbackSelectedGroupKeys).filter((key) => validKeys.has(key))
      );
      setFeedbackSelectedGroupKeys(kept);
      if (kept.size !== feedbackSelectedGroupKeys.size) {
        syncFeedbackDeviceModelFromSelection(kept, groups);
      }
      if (groups.length > 0) {
        setShowFeedbackDevicePicker(true);
        addToast({
          message: `已识别 ${groups.length} 台设备，请在弹窗中按需勾选要反馈的设备`,
          type: 'success',
        });
      } else {
        addToast({
          message: '未发现已授权 WebHID 设备',
          type: 'info',
        });
      }
    } catch (err) {
      addToast({
        message: `设备扫描受限：${err?.message || String(err)}`,
        type: 'error',
      });
    } finally {
      setFeedbackScanning(false);
    }
  };

  const handleSubmitFeedbackToServer = async () => {
    const desc = (feedbackText || '').trim();
    if (!desc) {
      addToast({ message: '请先填写问题描述或复现步骤', type: 'warning' });
      return;
    }
    if (!feedbackConsent) {
      addToast({ message: '请先勾选同意脱敏上传确认项', type: 'warning' });
      return;
    }
    setFeedbackUploading(true);
    setFeedbackUploadError('');
    try {
      const isDeviceMode = feedbackCategory === 'device-bug';
      const selectedDevices = isDeviceMode ? getSelectedFeedbackDescriptors() : [];
      const diagnosticLogText = feedbackIncludeLogs ? await collectDiagnosticReportText(120) : '';
      const versionStr = updaterService.isCurrentVersionBeta()
        ? updaterService.getCurrentAppVersion()
        : `V${updaterService.getCurrentAppVersion()}`;
      const report = buildFeedbackReport({
        appVersion: versionStr,
        libVersion: updaterService.getCurrentLibVersion(),
        updateChannel,
        feedbackCategory,
        submitterName: feedbackSubmitter,
        deviceModelInput: isDeviceMode ? feedbackDeviceModel : '',
        description: desc,
        probedDevices: selectedDevices,
        includeLogs: feedbackIncludeLogs,
        diagnosticLogText,
        includeVirtualMock: isDeviceMode && feedbackIncludeMock && selectedDevices.length > 0,
      });
      const res = await uploadProbeReport({
        report,
        endpointUrl: getActiveProbeUploadEndpoint(),
        consentConfirmed: feedbackConsent,
      });
      if (!res.ok) {
        setFeedbackUploadError(res.error || '提交失败，请稍后重试或改用 GitHub Issue 提交');
        addToast({ message: res.error || '提交至反馈服务器失败', type: 'warning' });
        return;
      }
      setFeedbackReceipt({
        reportId: res.reportId,
        sizeBytes: res.sizeBytes,
        receivedAt: res.receivedAt,
        category: feedbackCategory,
        deviceModel: report.feedback.deviceModel,
        hasLogs: report.feedback.hasLogs,
        hasVirtualMock: report.feedback.hasVirtualMock,
      });
      addToast({ message: `反馈已提交，单号：${res.reportId}`, type: 'success', duration: 4000 });
    } catch (err) {
      const msg = err?.message || '提交反馈异常';
      setFeedbackUploadError(msg);
      addToast({ message: msg, type: 'error' });
    } finally {
      setFeedbackUploading(false);
    }
  };

  const handleCopyFeedbackReceipt = async () => {
    if (!feedbackReceipt?.reportId) return;
    const parts = [
      `【OpenFlux Bug 反馈】单号：${feedbackReceipt.reportId}`,
      `类型：${feedbackReceipt.category === 'device-bug' ? '设备故障 / 兼容反馈' : '驱动 / 界面反馈'}`,
    ];
    if (feedbackReceipt.deviceModel) parts.push(`设备型号：${feedbackReceipt.deviceModel}`);
    const flags = [];
    if (feedbackReceipt.hasLogs) flags.push('含运行日志');
    if (feedbackReceipt.hasVirtualMock) flags.push('含设备模拟样本');
    if (flags.length > 0) parts.push(`附件：${flags.join('、')}`);
    const ok = await copyTextSafely(parts.join(' | '));
    addToast({
      message: ok ? '已复制反馈单号摘要，可发至交流群跟进' : '复制失败，请手动复制单号',
      type: ok ? 'success' : 'warning',
    });
  };

  const handleOpenGitHubIssue = async (customText = '', overrideReportId = '') => {
    const text = (customText || feedbackText || '').trim();
    const isDeviceMode = feedbackCategory === 'device-bug';
    const selectedDevices = isDeviceMode ? getSelectedFeedbackDescriptors() : [];
    const effectiveDeviceModel = isDeviceMode ? feedbackDeviceModel : '';
    const hasExtraContext =
      Boolean(text) ||
      Boolean(effectiveDeviceModel.trim()) ||
      selectedDevices.length > 0 ||
      Boolean(overrideReportId || feedbackReceipt?.reportId);
    if (!hasExtraContext) {
      openExternal('https://github.com/OpenFlux-Hub/openflux-hub/issues/new', 'GitHub New Issue');
      return;
    }
    const versionStr = updaterService.isCurrentVersionBeta()
      ? updaterService.getCurrentAppVersion()
      : `V${updaterService.getCurrentAppVersion()}`;
    const diagnosticLogText = feedbackIncludeLogs ? await collectDiagnosticReportText(60) : '';
    const issuePayload = buildGitHubFeedbackIssueUrl({
      feedbackCategory,
      description: text,
      deviceModel: effectiveDeviceModel,
      probedDevices: selectedDevices,
      reportId: overrideReportId || feedbackReceipt?.reportId || '',
      appVersion: versionStr,
      libVersion: updaterService.getCurrentLibVersion(),
      diagnosticLogText,
      includeLogs: feedbackIncludeLogs,
      includeVirtualMock: isDeviceMode && feedbackIncludeMock && selectedDevices.length > 0,
    });
    await copyTextSafely(issuePayload.body);
    openExternal(issuePayload.url, 'GitHub New Issue');
    addToast({
      message: issuePayload.truncated
        ? '完整反馈内容（含日志）已复制，跳转 GitHub 后可直接 Ctrl+V 粘贴'
        : isDeviceMode
          ? '已携带设备型号、日志摘要与反馈信息跳转 GitHub Issues'
          : '已携带运行日志摘要与反馈信息跳转 GitHub Issues',
      type: 'success',
      duration: 3800,
    });
  };

  const handleCheckUpdate = () => {
    handleCheckBothUpdates();
  };

  const handleSafeClose = React.useCallback(() => {
    if (showBetaWarningModal) {
      setShowBetaWarningModal(false);
      setBetaAgreementChecked(false);
      return;
    }
    if (showBetaExitTipModal) {
      setShowBetaExitTipModal(false);
      return;
    }
    if (showFeedbackDevicePicker) {
      setShowFeedbackDevicePicker(false);
      return;
    }
    onClose?.();
  }, [showBetaWarningModal, showBetaExitTipModal, showFeedbackDevicePicker, onClose]);

  const currentVersionLabel =
    updateChannel === 'beta'
      ? updaterService.isCurrentVersionBeta()
        ? updaterService.getCurrentAppVersion()
        : `v${updaterService.getCurrentAppVersion()}`
      : `v${updaterService.getCurrentAppVersion()}`;
  const currentBuildCode = updaterService.getCurrentAppBuildTimeCode();
  const hasPendingUpdate = Boolean(appCheckResult?.hasUpdate || dbCheckResult?.hasUpdate);
  const activeSectionTitle =
    activeSection === 'extensions'
      ? t('settings.extensions', '扩展管理')
      : activeSection === 'ai-mcp'
      ? t('settings.aiMcp', 'AI Agent 与 MCP')
      : activeSection === 'probe'
      ? t('settings.hidProbe', '硬件探测')
      : activeSection === 'notifications'
      ? t('settings.notifications', '消息通知')
      : activeSection === 'feedback'
      ? t('settings.feedback', '反馈')
      : activeSection === 'updates'
      ? t('settings.updates', '软件更新')
      : activeSection === 'about'
      ? t('settings.about', '关于')
      : t('settings.general', '常规设置');

  useEffect(() => {
    if (!isPage || !isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (
        event.key === 'Escape' &&
        !showBetaWarningModal &&
        !showBetaExitTipModal &&
        !showFeedbackDevicePicker
      ) {
        event.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPage, isOpen, showBetaWarningModal, showBetaExitTipModal, showFeedbackDevicePicker, handleSafeClose]);

  const settingsContent = (
    <>
        {/* 顶部标题栏 (弹窗模式显示；独立全页模式直接复用宿主顶部通透标题栏) */}
        {!isPage && (isLg3 ? (
          <>
            <div
              data-testid="settings-lg3-header"
              className="lg3-topbar-island !rounded-none px-5 bg-transparent flex items-center justify-between shrink-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onClick={onClose}
                  className="!px-3"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{t('settings.backToHome', '返回主页')}</span>
                </GlassButton>
                <span className="text-[16px] font-semibold font-title text-[var(--text-primary)] truncate">
                  {activeSectionTitle}
                </span>
              </div>

              <GlassEffectContainer spacing={10} className="shrink-0">
                <StatusVersionPill
                  dotColor={hasPendingUpdate ? 'amber' : updateChannel === 'beta' ? 'blue' : 'emerald'}
                >
                  {currentVersionLabel}
                </StatusVersionPill>
                <GlassButton
                  variant="icon"
                  size="sm"
                  onClick={handleSafeClose}
                  aria-label={t('common.close', '关闭')}
                  title={t('common.close', '关闭')}
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} />
                </GlassButton>
              </GlassEffectContainer>
            </div>
            <HairlineDivider inset={false} />
          </>
        ) : (
          <div className="h-14 px-6 bg-transparent flex items-center justify-between shrink-0">
            <button 
              onClick={onClose}
              className="af-press af-lg-capsule inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-[var(--radius-btn)] text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{t('settings.backToHome', '返回主页')}</span>
            </button>

            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono text-[var(--text-secondary)]">{t('settings.globalParams', '系统全局参数')}</span>
            </div>
          </div>
        ))}

        {/* 主体分栏 */}
        <div className={isPage ? 'app-body relative z-10 flex-1 min-h-0 w-full flex overflow-hidden' : 'flex flex-1 min-h-0 overflow-hidden'}>
          
          {/* 左侧菜单导航 (全页模式沿用 OpenFlux Hub 悬浮侧栏；弹窗模式保留透明窄栏) */}
          <aside
            data-glass={isPage ? 'panel' : undefined}
            className={
              isPage
                ? `sidebar af-lg-panel af-squircle rounded-[var(--radius-panel)] sidebar-slide theme-component-layer flex flex-col justify-between ${
                    isLg3 ? 'lg3-sidebar' : ''
                  }`
                : isLg3
                ? 'w-[196px] shrink-0 p-[10px] bg-transparent flex flex-col justify-between theme-component-layer'
                : 'w-[216px] shrink-0 p-5 bg-transparent flex flex-col theme-component-layer'
            }
          >
            <div className={isPage ? 'space-y-4' : ''}>
              {isPage && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleSafeClose}
                    className="af-press inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-in-panel-12)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/75 hover:bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{t('appearance.back', '返回')}</span>
                  </button>
                </div>
              )}
              <div className={isPage ? 'space-y-1.5' : ''}>
                {isPage && (
                  <div className="px-3 pb-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    {t('settings.globalParams', '系统全局参数')}
                  </div>
                )}
                <div
                  ref={navRef}
                  className={`relative flex flex-col ${sidebarDensity === 'compact' ? 'space-y-0.5' : 'space-y-1.5'}`}
                >
              <span
                ref={navPillRef}
                aria-hidden="true"
                data-indicator={sidebarIndicator}
                className="af-liquid-pill"
                style={{
                  ...navPillStyle,
                  borderRadius: 'var(--comp-sidebar-radius, var(--radius-control, 10px))',
                }}
              />
              {[
                { id: 'general', label: t('settings.general', '常规设置'), icon: Settings2 },
                { id: 'extensions', label: t('settings.extensions', '扩展管理'), icon: Puzzle },
                { id: 'ai-mcp', label: t('settings.aiMcp', 'AI 与 MCP'), icon: Bot, liveDot: Boolean(mcpStatus.running) },
                { id: 'probe', label: t('settings.hidProbe', '硬件探测'), icon: Radio },
                { id: 'notifications', label: t('settings.notifications', '消息通知'), icon: Bell },
                { id: 'feedback', label: t('settings.feedback', '反馈'), icon: MessageSquare },
                { id: 'updates', label: t('settings.updates', '软件更新'), icon: DownloadCloud },
                { id: 'about', label: t('settings.about', '关于'), icon: Info },
              ].map(tab => {
                const Icon = tab.icon;
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-active={active ? 'true' : 'false'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      if (e.detail > 0 || e.shiftKey) e.currentTarget.blur();
                      setActiveSection(tab.id);
                    }}
                    className={`af-sidebar-item af-press sidebar-slide relative z-10 w-full flex items-center space-x-2.5 px-3.5 ${
                      sidebarDensity === 'compact' ? 'py-1.5' : 'py-2.5'
                    } text-xs font-semibold transition-colors cursor-pointer !bg-transparent !border-transparent ${
                      active
                        ? 'text-[var(--comp-sidebar-active-text,var(--text-primary))]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-glass-subcard,var(--surface-card))]/50'
                    }`}
                    style={{
                      borderRadius: 'var(--comp-sidebar-radius, var(--radius-control, 10px))',
                    }}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="af-sidebar-leftbar hidden absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--accent-color)]"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 ${
                        active
                          ? sidebarIndicator === 'soft-pill'
                            ? 'text-current'
                            : 'text-[var(--accent-color)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span className="flex-1 text-left truncate">{tab.label}</span>
                    {tab.liveDot && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                        title="本地 MCP 服务运行中"
                      />
                    )}
                  </button>
                );
              })}
                </div>
              </div>
            </div>

            {isLg3 ? (
              <button
                type="button"
                data-testid="settings-lg3-sidebar-footer-card"
                data-lg3-surface="inset"
                data-lg3-focal="true"
                onClick={() => setActiveSection('updates')}
                className="lg3-sidebar-footer-card lg3-focal-inset w-full text-left cursor-pointer mt-3"
                title={t('settings.updates', '软件更新')}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate tabular-nums">
                    {currentVersionLabel}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      hasPendingUpdate ? 'bg-[#FABE52]' : 'bg-[#4CDB90]'
                    }`}
                  />
                </div>
                <div className="text-[10.5px] text-[var(--text-secondary)] truncate mt-0.5 tabular-nums">
                  {hasPendingUpdate
                    ? t('app.updateAvailable', '发现新版本')
                    : updateChannel === 'beta'
                    ? t('settings.betaRelease', 'Beta 测试版')
                    : t('settings.stableRelease', '正式稳定版')}
                </div>
              </button>
            ) : isPage ? (
              <button
                type="button"
                data-testid="settings-sidebar-version-card"
                onClick={() => setActiveSection('updates')}
                className="w-full text-left cursor-pointer mt-3 px-3 py-2.5 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 transition-colors"
                title={t('settings.updates', '软件更新')}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate tabular-nums">
                    {currentVersionLabel}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      hasPendingUpdate ? 'bg-amber-400' : 'bg-emerald-500'
                    }`}
                  />
                </div>
                <div className="text-[10.5px] text-[var(--text-secondary)] truncate mt-0.5 tabular-nums">
                  {hasPendingUpdate
                    ? t('app.updateAvailable', '发现新版本')
                    : updateChannel === 'beta'
                    ? t('settings.betaRelease', 'Beta 测试版')
                    : t('settings.stableRelease', '正式稳定版')}
                </div>
              </button>
            ) : null}
          </aside>

          {/* 右侧详细内容区 (带平滑滚动) */}
          <main className={`flex-1 min-w-0 min-h-0 overflow-y-auto bg-transparent text-[var(--text-primary)] custom-scrollbar theme-page-layer ${isPage ? 'px-6 lg:px-10 py-5' : 'p-6'}`}>
            
            {/* 1. 常规设置 */}
            {activeSection === 'general' && (
              <div className={`mx-auto w-full max-w-3xl xl:max-w-4xl ${isLg3 ? 'space-y-6' : 'space-y-5'} af-page-crossfade`}>
                <div className={`flex items-center justify-between gap-3 ${isLg3 ? 'pb-1' : 'pb-2 border-b border-[var(--border-hairline)]'}`}>
                  <h2 className="text-[20px] leading-[1.35] font-semibold font-title text-[var(--text-primary)]">
                    {t('settings.generalTitle', '常规设置')}
                  </h2>
                  {isLg3 && (
                    <StatusVersionPill dotColor="blue">
                      {t('settings.globalParams', '系统全局参数')}
                    </StatusVersionPill>
                  )}
                </div>
                {isLg3 && <HairlineDivider inset={false} className="!mt-2" />}

                {/* 启动与关闭卡片 (左右分栏) */}
                <div className={`grid grid-cols-2 ${isLg3 ? 'gap-6' : 'gap-4'}`}>
                  {/* 启动卡片 (迈从 + ATK 级联风格：开机自启动 + 自启动时最小化到系统托盘) */}
                  <div
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                  >
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.startup', '启动')}</h4>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--text-primary)] select-none">
                        {t('settings.autoLaunch', '开机自启动')}
                      </span>
                      <div data-testid="settings-autolaunch-switch" data-checked={autoLaunch ? 'true' : 'false'}>
                        <Switch
                          size="sm"
                          checked={autoLaunch}
                          onChange={(checked) => handleSettingChange('autoLaunch', checked)}
                          ariaLabel={t('settings.autoLaunch', '开机自启动')}
                        />
                      </div>
                    </div>

                    {isLg3 && <HairlineDivider inset />}
                    <div
                      className={`${isLg3 ? 'pt-0.5' : 'pt-2.5 border-t border-[var(--border-hairline)]'} flex items-center justify-between gap-3 transition-opacity ${
                        autoLaunch ? 'opacity-100' : 'opacity-45 pointer-events-none'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="text-[11px] text-[var(--text-muted)] leading-none mt-0.5 select-none">└</span>
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--text-primary)] select-none">
                            {t('settings.launchMinimizeToTray', '自启动时最小化到系统托盘')}
                          </div>
                          <p className="text-[10.5px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {t('settings.launchMinimizeToTrayDesc', '开机自启动后自动隐藏到系统托盘，不弹出主窗口')}
                          </p>
                        </div>
                      </div>
                      <div
                        data-testid="settings-minimize-tray-switch"
                        data-checked={launchMinimizeToTray ? 'true' : 'false'}
                        className="shrink-0"
                      >
                        <Switch
                          size="sm"
                          checked={launchMinimizeToTray}
                          onChange={(checked) => handleSettingChange('launchMinimizeToTray', checked)}
                          ariaLabel={t('settings.launchMinimizeToTray', '自启动时最小化到系统托盘')}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 关闭面板时 */}
                  <div
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-2.5 theme-component-layer`}
                  >
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.whenClose', '关闭面板时')}</h4>
                    <label className={`flex items-center gap-2.5 text-xs cursor-pointer select-none transition-colors ${closeAction === 'exit' ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                      <input
                        type="radio"
                        name="closeAction"
                        value="exit"
                        checked={closeAction === 'exit'}
                        onChange={() => handleSettingChange('closeAction', 'exit')}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                          closeAction === 'exit'
                            ? 'border-[var(--accent-color)] bg-[var(--accent-color)] shadow-[0_0_0_2px_var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                        }`}
                      >
                        {closeAction === 'exit' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <span>{t('settings.exitApp', '退出程序')}</span>
                    </label>
                    <label className={`flex items-center gap-2.5 text-xs cursor-pointer select-none transition-colors ${closeAction === 'tray' ? 'text-[var(--accent-color)] font-semibold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
                      <input
                        type="radio"
                        name="closeAction"
                        value="tray"
                        checked={closeAction === 'tray'}
                        onChange={() => handleSettingChange('closeAction', 'tray')}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                          closeAction === 'tray'
                            ? 'border-[var(--accent-color)] bg-[var(--accent-color)] shadow-[0_0_0_2px_var(--accent-soft)]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-card)]'
                        }`}
                      >
                        {closeAction === 'tray' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <span>{t('settings.minimizeToTray', '最小化到托盘，不退出程序')}</span>
                    </label>
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 任务栏电量与刷新（SDK v1 插件：feat-tray-battery） */}
                <div
                  data-testid="settings-tray-battery-card"
                  className={
                    isLg3
                      ? 'py-4 px-1 space-y-3.5'
                      : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle space-y-3.5 theme-component-layer'
                  }
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <BatteryCharging className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          任务栏电量与刷新
                        </h4>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] whitespace-nowrap">
                          插件
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                        插着支持真实电量上报的无线外设时，系统托盘图标动态显示电量数字：30% 以下变橙，15% 以下变红，充电时带闪电角标。右键菜单同步展示各外设电量，纯有线设备不伪造电量。
                      </p>
                    </div>
                    {!isTrayBatteryPluginEnabled && typeof onEnableTrayBatteryPlugin === 'function' && (
                      <button
                        type="button"
                        data-testid="settings-enable-tray-battery-btn"
                        onClick={() => onEnableTrayBatteryPlugin()}
                        className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-[11.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        安装并启用插件
                      </button>
                    )}
                  </div>

                  {isTrayBatteryPluginEnabled ? (
                    <div className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-[var(--text-primary)]">
                            任务栏显示电量
                          </div>
                          <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                            图标被收进系统托盘折叠区「^」时，可在 Windows 设置 → 个性化 → 任务栏 → 其他系统托盘图标 中将 OpenFlux Hub 设为始终显示
                          </p>
                        </div>
                        <Switch
                          data-testid="settings-tray-battery-toggle"
                          checked={trayBatteryState.config?.showTaskbarBattery !== false}
                          onChange={(checked) => trayBatteryService.updateConfig({ showTaskbarBattery: checked })}
                          aria-label="任务栏显示电量"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-[var(--text-primary)]">
                            电量刷新间隔
                          </div>
                          <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5">
                            无线键盘、鼠标电量定时读取周期；电脑休眠或锁屏时自动暂停轮询，托盘右键菜单可随时手动刷新
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <CustomSelect
                            width="w-28"
                            value={trayBatteryState.config?.refreshIntervalMin ?? 2}
                            onChange={(val) => trayBatteryService.updateConfig({ refreshIntervalMin: Number(val) })}
                            options={TRAY_BATTERY_REFRESH_OPTIONS.map((min) => ({
                              value: min,
                              label: `${min} 分钟`,
                            }))}
                          />
                          <button
                            type="button"
                            data-testid="settings-tray-battery-refresh-btn"
                            onClick={async () => {
                              setIsRefreshingBattery(true);
                              try {
                                await trayBatteryService.pollAllBatteriesNow();
                                addToast({ message: '已刷新在线无线外设电量', type: 'success' });
                              } finally {
                                setIsRefreshingBattery(false);
                              }
                            }}
                            className="h-8 px-2.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingBattery ? 'animate-spin' : ''}`} />
                            <span>立即刷新</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-medium text-[var(--text-primary)]">低电量桌面提醒</div>
                            <div className="text-[10px] text-[var(--text-muted)]">低于阈值时弹出应用提示</div>
                          </div>
                          <Switch
                            checked={trayBatteryState.config?.notifyOnLowBattery !== false}
                            onChange={(checked) => trayBatteryService.updateConfig({ notifyOnLowBattery: checked })}
                            aria-label="低电量桌面提醒"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-medium text-[var(--text-primary)]">联动神光同步低电灯效</div>
                            <div className="text-[10px] text-[var(--text-muted)]">触发橙/红低电脉冲提示</div>
                          </div>
                          <Switch
                            checked={trayBatteryState.config?.syncRgbLowBattery !== false}
                            onChange={(checked) => trayBatteryService.updateConfig({ syncRgbLowBattery: checked })}
                            aria-label="联动神光同步低电灯效"
                          />
                        </div>
                      </div>

                      <div
                        data-testid="settings-tray-battery-demo-card"
                        className="px-3 py-2.5 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11.5px] font-medium text-[var(--text-primary)]">托盘电量演示预览</span>
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] whitespace-nowrap">
                                仅预览
                              </span>
                            </div>
                            <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                              模拟无线外设在任务栏图标、悬浮提示与右键菜单中的实时效果（不影响真实低电告警，重启后自动关闭）
                            </p>
                          </div>
                          <Switch
                            data-testid="settings-tray-battery-demo-toggle"
                            checked={Boolean(trayBatteryState.demoPreview?.enabled)}
                            onChange={(checked) => {
                              trayBatteryService.setDemoPreview(checked);
                              addToast({
                                message: checked
                                  ? '已开启托盘电量演示预览，可查看底部任务栏图标与右键菜单'
                                  : '已关闭托盘电量演示预览，已恢复真实设备状态',
                                type: 'info',
                              });
                            }}
                            aria-label="托盘电量演示预览"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {TRAY_DEMO_PREVIEW_PRESETS.map((preset) => {
                            const active =
                              Boolean(trayBatteryState.demoPreview?.enabled) &&
                              trayBatteryState.demoPreview?.preset === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`settings-tray-battery-demo-preset-${preset.id}`}
                                onClick={() => trayBatteryService.setDemoPreview(true, preset.id)}
                                className={`px-2.5 h-6 rounded-full text-[10.5px] border cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-medium'
                                    : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {Array.isArray(trayBatteryState.devices) && trayBatteryState.devices.length > 0 && (
                        <div className="px-3 py-2.5 rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] space-y-1.5">
                          <div className="text-[11px] font-medium text-[var(--text-primary)]">
                            任务栏图标显示设备（支持钉选单设备）
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => trayBatteryService.updateConfig({ pinnedDeviceKey: null })}
                              className={`px-2.5 h-6 rounded-full text-[10.5px] border cursor-pointer transition-colors ${
                                !trayBatteryState.config?.pinnedDeviceKey
                                  ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-medium'
                                  : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              自动（最低电量）
                            </button>
                            {trayBatteryState.devices.map((dev) => {
                              const devKey = dev.deviceKey || dev.id;
                              const isPinned = trayBatteryState.config?.pinnedDeviceKey === devKey;
                              return (
                                <button
                                  key={devKey}
                                  type="button"
                                  onClick={() => trayBatteryService.updateConfig({ pinnedDeviceKey: isPinned ? null : devKey })}
                                  className={`px-2.5 h-6 rounded-full text-[10.5px] border cursor-pointer transition-colors ${
                                    isPinned
                                      ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-medium'
                                      : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {dev.name || devKey} ({dev.batteryPercent}%)
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[10.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
                      当前未启用该可选插件，后台保持零定时器、零轮询开销。系统托盘右键菜单仍已统一为 OpenFlux Hub 主题样式。
                    </div>
                  )}
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 游戏防护与性能（反作弊安全只读守护 + 低占用模式） */}
                <div
                  data-testid="settings-game-guard-card"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-3 px-4 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <ShieldCheck className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          游戏防护与性能
                        </h4>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${
                            gameGuardState.runtime?.active
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/35'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-muted)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {gameGuardState.runtime?.active
                            ? `防护生效中 · ${gameGuardState.runtime.matchedExe}`
                            : '防护待机'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        默认开启。前台运行清单内的强反作弊游戏时，仅按下方策略暂停屏幕取色或降低灯效推流帧率；自动切换板载、官方游戏联动、常驻灯效与音乐律动均正常运行；仅打开 Steam、WeGame 或浏览器不触发防护。
                      </p>
                    </div>
                    <div className="shrink-0 pt-0.5">
                      <Switch
                        data-testid="settings-game-guard-toggle"
                        checked={Boolean(gameGuardState.config?.enabled)}
                        onChange={(checked) => gameGuardService.updateConfig({ enabled: checked })}
                        ariaLabel="开启反作弊游戏自动防护"
                      />
                    </div>
                  </div>

                  {Array.isArray(gameGuardState.config?.recentTriggers) &&
                    gameGuardState.config.recentTriggers.length > 0 && (
                      <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] p-2.5 space-y-1.5">
                        <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                          最近触发过防护的程序
                        </div>
                        <div className="space-y-1.5">
                          {gameGuardState.config.recentTriggers.map((item) => {
                            const isExempt = (gameGuardState.config?.exemptProcesses || []).includes(item.exe);
                            return (
                              <div
                                key={item.exe}
                                className="flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <span className="font-medium text-[var(--text-primary)] truncate block">
                                    {item.label}
                                  </span>
                                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                    {item.exe}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="text-[10.5px] text-[var(--text-secondary)]">不触发防护</span>
                                  <Switch
                                    size="sm"
                                    checked={isExempt}
                                    onChange={(checked) => gameGuardService.setProcessExempt(item.exe, checked)}
                                    ariaLabel={`豁免 ${item.exe}`}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-medium text-[var(--text-primary)]">
                          强反作弊游戏暂停屏幕取色
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">
                          避免后台高频抓屏触发内核级反作弊告警或拖累帧率，切出游戏自动恢复。
                        </div>
                      </div>
                      <Switch
                        size="sm"
                        data-testid="settings-game-guard-pause-screen-toggle"
                        checked={gameGuardState.config?.pauseScreenCapture !== false}
                        onChange={(checked) => gameGuardService.updateConfig({ pauseScreenCapture: checked })}
                        ariaLabel="强反作弊游戏暂停屏幕取色"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-[var(--border-hairline)]">
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-medium text-[var(--text-primary)]">
                          游戏低占用模式（15 FPS）
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">
                          防护生效期间将硬件灯效推流帧率自动收敛至 15 FPS，减少 CPU 与 USB 带宽竞争，保 8K/16K 键鼠稳定。
                        </div>
                      </div>
                      <Switch
                        size="sm"
                        data-testid="settings-game-guard-low-overhead-toggle"
                        checked={gameGuardState.config?.lowOverheadMode !== false}
                        onChange={(checked) => gameGuardService.updateConfig({ lowOverheadMode: checked })}
                        ariaLabel="游戏低占用模式（15 FPS）"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-hairline)]">
                    <button
                      type="button"
                      data-testid="settings-game-guard-list-toggle"
                      aria-expanded={gameGuardListOpen}
                      onClick={() => setGameGuardListOpen((prev) => !prev)}
                      className="w-full flex items-center justify-between gap-2 py-1 text-left cursor-pointer group"
                    >
                      <span className="text-[11px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                        受保护游戏与反作弊程序清单 ({(gameGuardState.config?.processList || []).length})
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0">
                        <span>{gameGuardListOpen ? '收起清单' : '展开管理'}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${
                            gameGuardListOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    {gameGuardListOpen && (
                      <div className="space-y-2 pt-2">
                        <div className="max-h-32 overflow-y-auto custom-scrollbar flex flex-wrap gap-1.5 pr-0.5">
                          {(gameGuardState.config?.processList || []).map((exe) => (
                            <span
                              key={exe}
                              className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10.5px] font-mono text-[var(--text-secondary)]"
                            >
                              <span>{exe}</span>
                              <button
                                type="button"
                                onClick={() => gameGuardService.removeProcess(exe)}
                                aria-label={`移除 ${exe}`}
                                className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <input
                            type="text"
                            data-testid="settings-game-guard-input"
                            value={gameGuardExeInput}
                            onChange={(e) => setGameGuardExeInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && gameGuardExeInput.trim()) {
                                e.preventDefault();
                                const added = gameGuardService.addProcess(gameGuardExeInput);
                                if (added) setGameGuardExeInput('');
                              }
                            }}
                            placeholder="程序名，如 cs2.exe"
                            className="flex-1 min-w-[180px] h-8 px-2.5 text-xs font-mono bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                          />
                          <button
                            type="button"
                            data-testid="settings-game-guard-add-btn"
                            onClick={() => {
                              if (!gameGuardExeInput.trim()) return;
                              const added = gameGuardService.addProcess(gameGuardExeInput);
                              if (added) {
                                setGameGuardExeInput('');
                                addToast?.({ message: '已加入游戏防护清单', type: 'success' });
                              } else {
                                addToast?.({ message: '该程序已在清单中或属于忽略的平台进程', type: 'info' });
                              }
                            }}
                            className="af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/50 text-xs font-medium text-[var(--text-primary)] cursor-pointer transition-colors shrink-0"
                          >
                            添加
                          </button>
                          <button
                            type="button"
                            data-testid="settings-game-guard-reset-btn"
                            onClick={() => {
                              gameGuardService.resetDefaultProcesses();
                              addToast?.({ message: '已恢复默认游戏防护清单', type: 'info' });
                            }}
                            className="af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors shrink-0"
                          >
                            恢复默认
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 去框偏好设置流 (LG3: 直接排布于统一羽化玻璃画布，以 0.5px HairlineDivider 与宽松行距分隔) */}
                <div className={isLg3 ? 'lg3-inset-card overflow-hidden' : 'space-y-5'} data-lg3-surface={isLg3 ? 'inset' : undefined}>
                {/* 外观、主题与壁纸中心入口 (R5 / R6) */}
                <div className={isLg3 ? 'py-4 px-1 flex items-center justify-between gap-4' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle af-hover-card flex items-center justify-between gap-4 theme-component-layer'}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Shirt className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                      <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                        {t('settings.appearanceHubCardTitle', '外观、主题与壁纸')}
                      </h4>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 truncate">
                      {t('settings.currentThemeLabel', '当前主题')}: <span className="font-medium text-[var(--text-secondary)]">{
                        activeTheme?.meta?.id && presets?.some((p) => p.meta.id === activeTheme.meta.id)
                          ? t(`appearance.themes.${activeTheme.meta.id}.name`, activeTheme.meta.name)
                          : (activeTheme?.meta?.name || 'OpenFlux Hub Apple Glass')
                      }</span>
                      {' · '}
                      {resolvedColorMode === 'dark' ? t('appearance.darkMode', '深色') : t('appearance.lightMode', '浅色')}
                      {' · '}
                      {t('settings.currentWallpaperLabel', '壁纸')}: <span className="font-medium text-[var(--text-secondary)]">{
                        wallpaper?.id && wallpaperPresets?.some((w) => w.id === wallpaper.id)
                          ? t(`appearance.wallpapers.${wallpaper.id}`, wallpaper.name)
                          : (wallpaper?.name || t('appearance.defaultWallpaper', '默认'))
                      }</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="open-appearance-hub-btn"
                    onClick={() => onOpenAppearanceHub?.()}
                    className="af-press px-4 py-2 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-[background-color,scale] cursor-pointer shrink-0 flex items-center gap-1.5"
                  >
                    <Shirt className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>{t('settings.openAppearanceHub', '打开外观与壁纸中心')}</span>
                  </button>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}
                {/* 主页更新提醒（仅轻量比对版本清单，不自动后台下载安装包） */}
                <div className={isLg3 ? 'py-4 px-1 flex items-center justify-between gap-4' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle flex items-center justify-between gap-4 theme-component-layer'}>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.autoUpdate', '主页更新提醒')}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t('settings.autoUpdateDesc', '开启后，仅在启动时轻量检查版本并在主页顶部提醒，不会后台自动下载安装包；关闭后仍可随时手动检查')}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveSection('updates')}
                      className="text-[11px] text-[var(--accent-color)] font-semibold hover:underline mt-1 inline-block cursor-pointer"
                    >
                      {t('settings.viewHistory', '查看历史版本')}
                    </button>
                  </div>
                  <div data-testid="settings-autoupdate-switch" data-checked={autoUpdate ? 'true' : 'false'} className="shrink-0">
                    <Switch
                      size="sm"
                      checked={autoUpdate}
                      onChange={(checked) => handleSettingChange('autoUpdate', checked)}
                      ariaLabel={t('settings.autoUpdate', '主页更新提醒')}
                    />
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}
                {/* 语言切换 (优雅自定义下拉框) */}
                <div className={isLg3 ? 'py-4 px-1 flex items-center justify-between' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle flex items-center justify-between theme-component-layer'}>
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.language', '语言')}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t('settings.languageDesc', '语言切换 / Language')}</p>
                  </div>
                  <CustomSelect
                    value={language}
                    onChange={(newLang) => {
                      setLanguage(newLang);
                      persistHubSettings({ notifyLanguage: newLang });
                      const msgMap = {
                        'zh-CN': '界面语言已切换为简体中文',
                        'en-US': 'Interface language switched to English',
                        'ja-JP': '表示言語を日本語に切り替えました',
                      };
                      addToast({
                        message: msgMap[newLang] || 'Language updated',
                        type: 'success',
                        duration: 1500,
                      });
                    }}
                    options={languages.map(l => ({ value: l.value, label: l.label }))}
                    width="w-40"
                  />
                </div>

                {isLg3 && <HairlineDivider inset={false} />}
                {/* 界面大小 (优雅自定义下拉框) */}
                <div className={isLg3 ? 'py-4 px-1 flex items-center justify-between' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle flex items-center justify-between theme-component-layer'}>
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.uiScale', '界面大小')}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t('settings.uiScaleDesc', '调整字体及界面大小')}</p>
                  </div>
                  <CustomSelect
                    value={uiScale}
                    onChange={(newScale) => handleUiScaleChange(newScale)}
                    options={[
                      { value: 'default', label: t('settings.scaleDefault', '默认 (100%)') },
                      { value: '110', label: t('settings.scale110', '放大 (110%)') },
                      { value: '125', label: t('settings.scale125', '高分屏 (125%)') },
                    ]}
                    width="w-40"
                  />
                </div>

                {isLg3 && <HairlineDivider inset={false} />}
                {/* 按键测试工具 */}
                <div className={isLg3 ? 'py-4 px-1 flex items-center justify-between' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle af-hover-card flex items-center justify-between theme-component-layer'}>
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.keyTest', '按键测试工具')}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t('settings.keyTestDesc', '实时检测键盘按键响应与按压平滑曲线')}</p>
                  </div>
                  <button 
                    type="button"
                    onClick={async () => {
                      const targetUrl = language === 'zh-CN' ? 'https://keycheck.online/?lang=zh' : 'https://keycheck.online/?lang=en';
                      try {
                        if (window.electronAPI && typeof window.electronAPI.openExternalUrl === 'function') {
                          await window.electronAPI.openExternalUrl(targetUrl);
                        } else {
                          window.open(targetUrl, '_blank', 'noopener,noreferrer');
                        }
                        addToast({
                          message: t('settings.toastKeyTestOpened', '已在浏览器中打开【在线按键测试工具 (KeyCheck.Online)】！'),
                          type: 'success'
                        });
                      } catch (e) {
                        console.error('open key tester error:', e);
                        window.open(targetUrl, '_blank', 'noopener,noreferrer');
                      }
                    }}
                    className="af-press px-4 py-1.5 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)] text-[var(--accent-color)] transition-[background-color,border-color,scale] cursor-pointer flex items-center gap-1.5"
                  >
                    <span>{t('settings.startTest', '去测试')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}
                {/* 运行日志与故障排查 */}
                <div className={isLg3 ? 'py-4 px-1 flex items-center justify-between gap-3' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle flex items-center justify-between theme-component-layer'}>
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.logsTitle', '运行日志与故障排查')}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t('settings.logsDesc', '自动持久化记录软件运行状态与异常报错，便于故障诊断与排查')}</p>
                  </div>
                  <div className={isLg3 ? 'lg3-glass-group' : 'flex items-center space-x-2'} data-glass-group={isLg3 ? 'true' : undefined}>
                    <button 
                      type="button"
                      onClick={handleCopyDiagnostics}
                      className="af-press px-3.5 py-1.5 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)] text-[var(--text-primary)] transition-[background-color,border-color,scale] cursor-pointer flex items-center gap-1.5"
                      title={t('settings.copyDiagTooltip', '提取并复制系统环境与近期错误日志')}
                    >
                      <Copy className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                      <span>{t('settings.copyDiagBtn', '复制诊断报告')}</span>
                    </button>
                    <button 
                      type="button"
                      onClick={handleOpenLogsFolder}
                      className="af-press px-3.5 py-1.5 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--accent-color)] text-[var(--accent-color)] transition-[background-color,border-color,scale] cursor-pointer flex items-center gap-1.5"
                      title={t('settings.openLogsTooltip', '在文件资源管理器中打开日志文件夹')}
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{t('settings.openLogsBtn', '打开日志目录')}</span>
                    </button>
                  </div>
                </div>
                </div>

              </div>
            )}

            {/* 1.5 扩展管理与扩展仓库 (SDK v1) */}
            {activeSection === 'extensions' && (
              <div className="mx-auto w-full max-w-6xl af-page-crossfade">
                <ExtensionCenterView
                  initialSubView={initialExtensionSubView}
                  registryExtensions={registryExtensions || undefined}
                  installedState={extensionInstalledState || undefined}
                  emptyShellMode={emptyShellMode}
                  safeMode={safeMode}
                  onToggleEmptyShellMode={onToggleEmptyShellMode || undefined}
                  onToggleExtension={onToggleExtension || undefined}
                  onInstallExtension={onInstallExtension || undefined}
                  onUninstallExtension={onUninstallExtension || undefined}
                  onImportLocalManifest={onImportLocalManifest || undefined}
                  onImportLocalArchive={onImportLocalArchive || undefined}
                  onRefreshRegistries={onRefreshRegistries || undefined}
                  customSources={extensionCustomSources || undefined}
                  onAddCustomSource={onAddCustomSource || undefined}
                  onUpdateCustomSource={onUpdateCustomSource || undefined}
                  onRemoveCustomSource={onRemoveCustomSource || undefined}
                  onTestCustomSource={onTestCustomSource || undefined}
                  onExtensionsChanged={onExtensionsChanged || undefined}
                  autoOpenLocalImport={autoOpenLocalImport}
                  onAutoOpenLocalImportHandled={onAutoOpenLocalImportHandled || undefined}
                  sparklinkDbUpdater={{
                    libVersion,
                    deviceCount: customDeviceRegistry.getTotalCount(),
                    axisCount,
                    isDbConfigured,
                    isCheckingDb,
                    isUpdatingDb,
                    dbCheckResult,
                    onCheckDbUpdate: handleCheckAndUpdateDb,
                    onApplyDbUpdate: handleApplyDbUpdate,
                    onImportOfflineLib: handleImportOfflineLib,
                  }}
                  onOpenProbe={() => setActiveSection('probe')}
                  onToast={addToast}
                />
              </div>
            )}

            {/* 1.55 全软件 AI Agent 与本地 MCP 设置页 */}
            {activeSection === 'ai-mcp' && (() => {
              const vendorList = Array.isArray(mcpStatus.vendorConfigs) && mcpStatus.vendorConfigs.length > 0
                ? mcpStatus.vendorConfigs
                : buildFallbackMcpStatus().vendorConfigs;
              const currentVendor = vendorList.find((v) => v.id === activeMcpVendor) || vendorList[0];
              const maskedToken = mcpStatus.token
                ? mcpTokenVisible
                  ? mcpStatus.token
                  : `${mcpStatus.token.slice(0, 10)}${'*'.repeat(Math.max(8, mcpStatus.token.length - 14))}${mcpStatus.token.slice(-4)}`
                : '桌面客户端启用后自动生成';
              const toolGroups = [
                {
                  title: '键盘直控与整机调节',
                  desc: '无需打开神光同步页面即可直接读写已连接键盘颜色与开关',
                  names: ['list_connected_devices', 'set_keyboard_color', 'set_rgb_sync_control'],
                },
                {
                  title: '神光同步与程序化动效',
                  desc: '编排画布叠层、单层声明式动效与提示词规范',
                  names: [
                    'get_lighting_state',
                    'apply_rgb_sync_recipe',
                    'create_custom_layer_effect',
                    'add_or_update_rgb_layer',
                    'remove_rgb_layer',
                    'get_lighting_prompt_guide',
                  ],
                },
                {
                  title: 'GIF 逐键像素帧',
                  desc: '导入或逐帧绘制自定义像素动画（未打开编辑器时自动暂存）',
                  names: ['apply_gif_keyframe_animation', 'paint_gif_frame'],
                },
              ];
              const allTools = Array.isArray(mcpStatus.tools) && mcpStatus.tools.length > 0
                ? mcpStatus.tools
                : buildFallbackMcpStatus().tools;
              const toolDescMap = new Map(allTools.map((item) => [item.name, item.description]));
              return (
                <div
                  data-testid="settings-ai-mcp-page"
                  className={`mx-auto w-full max-w-3xl xl:max-w-4xl ${isLg3 ? 'space-y-6' : 'space-y-5'} af-page-crossfade`}
                >
                  <div className={`flex items-center justify-between gap-3 ${isLg3 ? 'pb-1' : 'pb-2 border-b border-[var(--border-hairline)]'}`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center shrink-0">
                        <Bot className="w-4 h-4" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[20px] leading-[1.3] font-semibold font-title text-[var(--text-primary)] truncate">
                          AI Agent 与 MCP
                        </h2>
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">
                          全软件共享同一本机回环 MCP 服务（openflux-lighting-mcp）
                        </p>
                      </div>
                    </div>
                    <StatusVersionPill dotColor={mcpStatus.running ? 'emerald' : 'amber'}>
                      {mcpStatus.running
                        ? `运行中 · ${mcpStatus.host}:${mcpStatus.port}`
                        : mcpStatus.available === false
                          ? '浏览器预览'
                          : '已停止'}
                    </StatusVersionPill>
                  </div>
                  {isLg3 && <HairlineDivider inset={false} className="!mt-2" />}

                  {/* Card 1: 全软件 MCP 服务总控 */}
                  <div
                    data-testid="settings-mcp-master-card"
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-3 px-4 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3.5 theme-component-layer`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          启用全软件本地 MCP 服务
                        </h4>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          开启后，整个 OpenFlux Hub 共用同一本地回环服务。即使未打开神光同步页面，外部 AI Agent 也可直接调节键盘配色、切换场景、控制多品牌灯效与 GIF 逐键帧；开关与「神光同步 -&gt; AI 创作」实时同步。
                        </p>
                      </div>
                      <div className="shrink-0 pt-0.5">
                        <Switch
                          data-testid="settings-mcp-toggle"
                          checked={Boolean(mcpStatus.running)}
                          disabled={mcpBusy || mcpStatus.available === false}
                          onChange={handleToggleGlobalMcp}
                          ariaLabel="启用全软件本地 MCP 服务"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        <ShieldCheck className="w-3 h-3 text-emerald-500" strokeWidth={1.75} />
                        仅本机回环 127.0.0.1
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        <KeyRound className="w-3 h-3 text-[var(--accent-color)]" strokeWidth={1.75} />
                        Bearer Token 恒定时间鉴权
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        <Cpu className="w-3 h-3 text-[var(--text-muted)]" strokeWidth={1.75} />
                        零固件刷写 / 零 Shell
                      </span>
                    </div>

                    {mcpStatus.lastError && (
                      <div className="flex items-start gap-2 p-2.5 rounded-[var(--radius-in-panel-12)] bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <span className="break-all">{mcpStatus.lastError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[var(--border-hairline)]">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block">
                          本地监听端口（1024 - 65535）
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={mcpPortDraft}
                            onChange={(e) => setMcpPortDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 5))}
                            disabled={mcpBusy || mcpStatus.available === false}
                            placeholder="17420"
                            className="flex-1 min-w-0 h-8 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)] disabled:opacity-50"
                          />
                          <button
                            type="button"
                            onClick={handleApplyMcpPort}
                            disabled={mcpBusy || mcpStatus.available === false}
                            className="af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 cursor-pointer shrink-0 disabled:opacity-45"
                          >
                            应用端口
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-medium text-[var(--text-secondary)] block">
                          访问密钥（Bearer Token）
                        </label>
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 min-w-0 h-8 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center text-[11px] font-mono text-[var(--text-secondary)] truncate">
                            {maskedToken}
                          </div>
                          <button
                            type="button"
                            onClick={() => setMcpTokenVisible((v) => !v)}
                            disabled={!mcpStatus.token}
                            title={mcpTokenVisible ? '隐藏密钥' : '显示密钥'}
                            className="af-press h-8 w-8 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 disabled:opacity-45"
                          >
                            {mcpTokenVisible ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyMcpText(
                                'token',
                                mcpStatus.token,
                                '已复制 MCP Bearer 密钥'
                              )
                            }
                            disabled={!mcpStatus.token}
                            title="复制密钥"
                            className="af-press h-8 w-8 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 disabled:opacity-45"
                          >
                            {mcpCopiedKey === 'token' ? <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
                          </button>
                          <button
                            type="button"
                            onClick={handleRotateGlobalMcpToken}
                            disabled={mcpBusy || mcpStatus.available === false}
                            title="重置密钥"
                            className="af-press h-8 px-2 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer shrink-0 disabled:opacity-45"
                          >
                            重置
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: MCP 厂商一键接入 */}
                  <div
                    data-testid="settings-mcp-vendors-card"
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-3 px-4 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3.5 theme-component-layer`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          MCP 客户端 / 厂商接入配置
                        </h4>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          选择你使用的 AI 客户端，直接复制对应配置 JSON 或 CLI 命令
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="settings-mcp-copy-prompt-btn"
                        onClick={() =>
                          handleCopyMcpText(
                            'ai-prompt',
                            mcpStatus.aiSetupPrompt,
                            mcpStatus.available
                              ? '已复制 AI 自动接入 MCP 提示词（含本机端口与密钥）'
                              : '已复制 MCP 接入提示词模板（请在桌面客户端开启后重复制）'
                          )
                        }
                        className="af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--accent-color)] text-[var(--accent-text)] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-92 shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{mcpCopiedKey === 'ai-prompt' ? '已复制提示词' : '一键复制发给 AI（自动接入）'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
                      {vendorList.map((vendor) => {
                        const selected = currentVendor?.id === vendor.id;
                        return (
                          <button
                            key={vendor.id}
                            type="button"
                            data-testid={`settings-mcp-vendor-${vendor.id}`}
                            onClick={() => setActiveMcpVendor(vendor.id)}
                            className={`af-press px-3 py-2 rounded-[var(--radius-in-panel-12)] border text-left transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/60 text-[var(--text-primary)]'
                                : 'bg-[var(--surface-elevated)]/75 border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[11.5px] font-semibold truncate">{vendor.name}</span>
                              <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                                {vendor.transport}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {currentVendor && (
                      <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/70 border border-[var(--border-hairline)] p-3 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                              {currentVendor.name}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-secondary)] mt-0.5">
                              {currentVendor.note}
                            </div>
                            <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5 break-all">
                              配置位置：{currentVendor.configPath}
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid="settings-mcp-copy-vendor-btn"
                            onClick={() =>
                              handleCopyMcpText(
                                `vendor-${currentVendor.id}`,
                                currentVendor.snippet,
                                `已复制 ${currentVendor.name} 接入配置`
                              )
                            }
                            className="af-press h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {mcpCopiedKey === `vendor-${currentVendor.id}` ? (
                              <Check className="w-3 h-3 text-emerald-500" strokeWidth={1.75} />
                            ) : (
                              <Copy className="w-3 h-3" strokeWidth={1.75} />
                            )}
                            <span>复制 {currentVendor.name} 配置</span>
                          </button>
                        </div>

                        <pre className="p-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] leading-relaxed font-mono text-[var(--text-primary)] max-h-48 overflow-auto custom-scrollbar whitespace-pre-wrap break-all">
                          {currentVendor.snippet}
                        </pre>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyMcpText(
                                'http-generic',
                                mcpStatus.httpConfigJson,
                                '已复制通用 HTTP MCP 配置 JSON'
                              )
                            }
                            disabled={!mcpStatus.httpConfigJson}
                            className="af-press h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                          >
                            <Copy className="w-3 h-3" strokeWidth={1.75} />
                            <span>复制通用 HTTP</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyMcpText(
                                'stdio-generic',
                                mcpStatus.stdioConfigJson,
                                '已复制 Stdio 代理配置 JSON'
                              )
                            }
                            disabled={!mcpStatus.stdioConfigJson}
                            className="af-press h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                          >
                            <Terminal className="w-3 h-3" strokeWidth={1.75} />
                            <span>复制 Stdio 代理</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 3: 全软件 MCP 可控工具清单 */}
                  <div
                    data-testid="settings-mcp-tools-card"
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-3 px-4 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          全软件 MCP 可控能力（{allTools.length} 个工具）
                        </h4>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          覆盖键盘静态配色与逐键高亮、神光同步叠层控制、程序化动效与 GIF 逐键像素帧
                        </p>
                      </div>
                      {isRgbSyncPluginEnabled && typeof onOpenRgbSyncAi === 'function' && (
                        <button
                          type="button"
                          onClick={() => onOpenRgbSyncAi()}
                          className="af-press h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Sparkles className="w-3 h-3 text-[var(--accent-color)]" strokeWidth={1.75} />
                          <span>打开神光同步 AI 创作工坊</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      {toolGroups.map((group) => (
                        <div key={group.title} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[var(--text-primary)]">{group.title}</span>
                            <span className="text-[10px] text-[var(--text-muted)]">{group.desc}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {group.names.map((name) => (
                              <div
                                key={name}
                                className="p-2 rounded-[var(--radius-control)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] space-y-0.5"
                              >
                                <div className="text-[10.5px] font-mono font-semibold text-[var(--accent-color)] truncate">
                                  {name}
                                </div>
                                <div className="text-[10px] text-[var(--text-secondary)] leading-snug line-clamp-2">
                                  {toolDescMap.get(name) || ''}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card 4: Agent 状态联动钩子与最近调用审计 */}
                  <div
                    data-testid="settings-mcp-audit-card"
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-3 px-4 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          Agent 状态钩子与最近调用审计
                        </h4>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          支持工作 / 等待 / 完成 / 出错状态叠加灯效提醒，不覆盖当前主灯效
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyMcpText(
                              'hooks-json',
                              mcpStatus.agentHooks?.claudeCodeHooksJson || '',
                              '已复制 Claude Code Hooks JSON'
                            )
                          }
                          disabled={!mcpStatus.agentHooks?.claudeCodeHooksJson}
                          className="af-press h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 cursor-pointer disabled:opacity-45"
                        >
                          复制 Hooks JSON
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyMcpText(
                              'hooks-curl',
                              mcpStatus.agentHooks?.curlCommand || '',
                              '已复制 Curl 状态上报命令'
                            )
                          }
                          disabled={!mcpStatus.agentHooks?.curlCommand}
                          className="af-press h-7 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[10.5px] text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 cursor-pointer disabled:opacity-45"
                        >
                          复制 Curl 命令
                        </button>
                      </div>
                    </div>

                    {Array.isArray(mcpStatus.recentCalls) && mcpStatus.recentCalls.length > 0 ? (
                      <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] max-h-44 overflow-y-auto custom-scrollbar">
                        {mcpStatus.recentCalls.slice(0, 12).map((call, idx) => (
                          <div
                            key={`${call.at}-${idx}`}
                            className="px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px]"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="font-mono font-semibold text-[var(--text-primary)] shrink-0">
                                {call.tool}
                              </span>
                              <span className="text-[var(--text-muted)] truncate">
                                {call.summary}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-[10px] shrink-0 ${
                                call.ok ? 'text-emerald-500' : 'text-rose-500'
                              }`}
                            >
                              {call.ok ? 'OK' : 'ERR'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-[var(--radius-in-panel-12)] bg-[var(--surface-elevated)]/55 border border-dashed border-[var(--border-hairline)] px-3 py-4 text-center text-[11px] text-[var(--text-muted)]">
                        暂无外部 Agent 调用记录。开启服务并接入任一 MCP 客户端后，实时调用结果将在此处显示。
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 1.6 通用外设与接收器探测 (Stage 5G-1) */}
            {activeSection === 'probe' && (
              <ProbeWorkspaceErrorBoundary>
                <HidProbeWorkspace appVersion={updaterService.getCurrentAppVersion()} />
              </ProbeWorkspaceErrorBoundary>
            )}

            {/* 2. 软件客户端本体更新中心（仅负责 OpenFlux Hub 软件本体更新，外设数据库热更已解耦至「扩展管理」） */}
            {activeSection === 'updates' && (
              <div className={`mx-auto w-full max-w-3xl xl:max-w-4xl ${isLg3 ? 'space-y-5' : 'space-y-3.5'} af-page-crossfade`}>
                
                {/* 顶部标题栏 */}
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${isLg3 ? 'pb-1' : 'pb-2.5 border-b border-[var(--border-hairline)]'}`}>
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] flex items-center justify-center">
                      <DownloadCloud className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-[20px] leading-[1.35] font-semibold font-title text-[var(--text-primary)]">
                        {t('settings.updates', '软件更新')}
                      </h2>
                      <p className="text-[11px] text-[var(--text-tertiary)]">
                        {t('settings.appUpdateOnlySubtitle', 'OpenFlux Hub 客户端程序本体版本检测与全量升级通道')}
                      </p>
                    </div>
                  </div>
                  {isLg3 && (
                    <StatusVersionPill dotColor={updateChannel === 'beta' ? 'blue' : 'emerald'}>
                      {updateChannel === 'beta' ? t('settings.betaRelease', 'Beta 测试版') : t('settings.stableRelease', '正式稳定版')}
                    </StatusVersionPill>
                  )}
                </div>
                {isLg3 && <HairlineDivider inset={false} />}

                {/* 顶部软件版本概览卡片 */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-3.5 af-lg-card rounded-[var(--radius-card)] af-squircle af-hover-card'} space-y-2 theme-component-layer`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] font-semibold border border-[var(--accent-color)]/20 whitespace-nowrap">
                        {t('settings.driverClient', '驱动客户端: ')}{updaterService.isCurrentVersionBeta() ? updaterService.getCurrentAppVersion() : `V${updaterService.getCurrentAppVersion()}`}
                      </span>
                      {updateChannel === 'beta' && (
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-rose-500/15 text-rose-500 font-semibold border border-rose-500/30 whitespace-nowrap inline-flex items-center gap-1">
                          <FlaskConical className="w-3 h-3 shrink-0" />
                          <span>{String(t('settings.betaChannelTag', 'Beta 测试通道'))}</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCheckAndUpdateApp}
                      disabled={isCheckingApp}
                      className="af-press px-3.5 py-1.5 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isCheckingApp ? 'animate-spin' : ''}`} />
                      <span>{isCheckingApp ? t('settings.queryingVersion', '正在查询版本...') : t('settings.checkSoftwareOnlyBtn', '检查软件更新')}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {t('settings.appUpdateOnlyDesc', '此页面仅负责 OpenFlux Hub 底座程序本体更新；各品牌外设驱动包与星闪硬件适配库热更新已独立解耦至「扩展管理」。')}
                  </p>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 单栏全宽：更新软件本体 */}
                <div className="space-y-3.5">

                  {/* 更新软件 (驱动客户端程序本体) */}
                  <div
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} flex flex-col justify-between space-y-3 theme-component-layer`}
                  >
                    <div className="space-y-2.5">
                      {/* 区域标题 */}
                      <div className={`flex items-center justify-between ${isLg3 ? 'pb-1' : 'border-b border-[var(--border-hairline)] pb-2'}`}>
                        <div className="flex items-center space-x-2">
                          <ArrowUpCircle className="w-4 h-4 text-[var(--accent-color)]" />
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">{t('settings.updateAppTitle', '更新软件')}</h3>
                        </div>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20">
                          {t('settings.fullInstallerChannel', '全量安装包通道')}
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        {t('settings.appDesc', '包含 Electron 驱动客户端核心进程、USB/星闪底层 HID 协议栈与前端操作界面。')}
                      </p>

                      {/* 状态徽标展示 */}
                      <div
                        data-testid="updates-version-meta-box"
                        className="p-2.5 rounded-[var(--radius-in-card-10)] bg-[var(--surface-card)]/70 border border-[var(--border-hairline)] space-y-2 text-xs"
                      >
                        <div className="flex items-center gap-4">
                          <span className="min-w-[104px] shrink-0 text-[var(--text-tertiary)]">{t('settings.currentAppVersion', '当前驱动版本')}</span>
                          <span className="font-mono font-semibold text-sky-500">
                            {updaterService.isCurrentVersionBeta() ? updaterService.getCurrentAppVersion() : `v${updaterService.getCurrentAppVersion()}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 flex-wrap">
                          <span className="min-w-[104px] shrink-0 text-[var(--text-tertiary)]">{t('settings.releaseChannel', '发行渠道')}</span>
                          {updaterService.isCurrentInstalledBeta() ? (
                            <div className="flex items-center space-x-2">
                              <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-semibold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 inline-flex items-center gap-1">
                                <FlaskConical className="w-3 h-3 shrink-0" />
                                <span>{String(t('settings.betaChannelActive', 'Beta 测试版 (已就绪/不可回退)'))}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowBetaExitTipModal(true)}
                                className="text-[11px] text-amber-500 hover:underline cursor-pointer"
                              >
                                {t('betaModal.howToExitBtn', '如何返回正式版？')}
                              </button>
                            </div>
                          ) : updateChannel === 'beta' ? (
                            <div className="flex items-center space-x-2">
                              <span className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 inline-flex items-center gap-1">
                                <FlaskConical className="w-3 h-3 shrink-0" />
                                <span>{String(t('settings.betaChannelPending', 'Beta 通道 (待升级)'))}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  updaterService.setUpdateChannel('release');
                                  setUpdateChannel('release');
                                  setChangelogPageIndex(0);
                                  addToast({
                                    message: t('betaModal.exitedToRelease', '已退回正式稳定版更新通道'),
                                    type: 'info',
                                  });
                                  setTimeout(() => handleCheckAndUpdateApp(), 200);
                                }}
                                className="af-press px-2.5 py-0.5 rounded-[var(--radius-control)] text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-400 border border-sky-500/30 transition-colors cursor-pointer flex items-center space-x-1"
                              >
                                <span>{t('betaModal.backToRelease', '切回正式稳定版')}</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center space-x-2">
                              <span className="font-medium text-[var(--text-primary)]">{t('settings.stableRelease', '正式稳定版')}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setBetaAgreementChecked(false);
                                  setShowBetaWarningModal(true);
                                }}
                                className="af-press px-2.5 py-0.5 rounded-[var(--radius-control)] text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30 transition-[background-color,scale] cursor-pointer flex items-center space-x-1"
                              >
                                <span>{t('betaModal.btnSwitchBeta', '切换至 Beta 测试版')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 未配置直链提示框 */}
                      {!isAppConfigured && (
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 space-y-1">
                          <div className="flex items-center space-x-1.5 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('settings.appUrlNotConfigured', '云端驱动更新地址未设置')}</span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                            {t('settings.appUrlNotConfiguredTip', '暂未配置驱动更新云端直链。可点击下方「打开发行版下载页」获取最新 Release 安装包。')}
                          </p>
                        </div>
                      )}

                      {/* 后台已预下载就绪的安装包快速安装提示（无需重复检测或下载） */}
                      {readyAppUpdate?.filePath && !appCheckResult?.hasAppUpdate && (
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>新版驱动 ({readyAppUpdate.version}) 已在后台下载就绪</span>
                            </span>
                            {readyAppUpdate.fileSize > 0 && (
                              <span className="text-[10px] font-mono opacity-80">
                                {(readyAppUpdate.fileSize / 1024 / 1024).toFixed(1)} MB
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                            安装包已缓存至本地，点击下方按钮将立即启动覆盖安装，无需等待下载。
                          </p>
                          <button
                            type="button"
                            onClick={handleInstallReadyAppUpdate}
                            disabled={isUpdatingApp}
                            className="af-press w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1.5 disabled:opacity-60"
                          >
                            <DownloadCloud className="w-3.5 h-3.5" />
                            <span>{isUpdatingApp ? '正在启动安装程序...' : '立即重启并覆盖安装（免重新下载）'}</span>
                          </button>
                        </div>
                      )}

                      {/* 后台正在静默预下载进度展示 */}
                      {bgUpdateState?.status === 'downloading' && !isUpdatingApp && (
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-sky-500/10 border border-sky-500/20 space-y-1.5">
                          <div className="flex justify-between text-xs text-sky-600 dark:text-sky-400 font-semibold font-mono">
                            <span>后台自动预下载新版安装包 ({bgUpdateState.version || '最新版'})...</span>
                            <span>{bgUpdateState.percent || 0}%</span>
                          </div>
                          <div className="w-full bg-[var(--border-hairline)] h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-sky-500 h-full transition-[width] duration-200"
                              style={{ width: `${bgUpdateState.percent || 0}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* 待检测就绪状态展示 */}
                      {!appCheckResult && isAppConfigured && !readyAppUpdate?.filePath && bgUpdateState?.status !== 'downloading' && (
                        <div className="p-2.5 rounded-[var(--radius-subcard)] border border-dashed border-[var(--border-hairline)] bg-[var(--surface-card)]/40 text-[11px] text-[var(--text-secondary)] flex items-center justify-between">
                          <span>{updateChannel === 'beta' ? t('settings.giteeBetaConnected', '已连接 CNB / GitHub 官方测试更新通道，点击下方按钮实时比对') : t('settings.giteeConnected', '已连接 CNB / GitHub 官方发行通道，点击下方按钮实时比对')}</span>
                          <span className="font-mono text-sky-500 font-semibold">{t('settings.ready', '就绪')}</span>
                        </div>
                      )}

                      {/* 检测结果与覆盖安装卡片 */}
                      {appCheckResult && isAppConfigured && (
                        <div className="p-2.5 rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-card)] space-y-2">
                          {appCheckResult.appError ? (
                            <div className="flex items-center space-x-2 text-xs text-rose-500">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              <span>{t('settings.driverCheckError', '驱动检测异常')}: {appCheckResult.appError}</span>
                            </div>
                          ) : appCheckResult.isBetaBlockedByNewerOfficial ? (
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-amber-500/10 border border-amber-500/20 space-y-1.5">
                              <div className="flex items-center space-x-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>{t('settings.noNewBeta', '暂无更新的 Beta 测试版 (正式版构建更新)')}</span>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                {appCheckResult.betaBlockReason || t('settings.betaBlockedByOfficialDesc', {
                                  code: updaterService.getCurrentAppBuildTimeCode(),
                                })}
                              </p>
                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  onClick={handleOpenAppBrowserDownload}
                                  className="af-press w-full py-1.5 border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{t('settings.viewReleaseDetails', '打开发布页查看详情')}</span>
                                </button>
                              </div>
                            </div>
                          ) : appCheckResult.cannotDowngradeFromBeta ? (
                            <div className="p-2.5 rounded-[var(--radius-control)] bg-rose-500/10 border border-rose-500/20 space-y-1.5">
                              <div className="flex items-center space-x-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>{t('settings.betaCannotDowngrade', 'Beta 测试版不支持向后回退至正式版')}</span>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                {t('settings.betaCannotDowngradeTip', '当前本地已安装并运行 Beta 测试版，无法直接在线回退至旧正式版本。若需彻底回归正式稳定版，请下载正式版安装包重新安装。')}
                              </p>
                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  onClick={handleOpenAppBrowserDownload}
                                  className="af-press w-full py-1.5 border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{t('settings.downloadOfficialInstaller', '前往下载正式版安装包')}</span>
                                </button>
                              </div>
                            </div>
                          ) : appCheckResult.hasAppUpdate ? (
                            <div className="p-2 rounded-[var(--radius-control)] bg-sky-500/10 border border-sky-500/20 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <div className="text-xs font-semibold text-sky-600 dark:text-sky-400 flex items-center space-x-1.5">
                                  <ArrowUpCircle className="w-3.5 h-3.5" />
                                  <span>{t('settings.newAppFound', '发现新版本驱动')} ({appCheckResult.cloudAppVersion})</span>
                                  {appCheckResult.cloudAppBuildTimeCode && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-sky-500/20 border border-sky-500/30 text-sky-600 dark:text-sky-300">
                                      {t('settings.buildCode', '构建码: ')}{appCheckResult.cloudAppBuildTimeCode}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                                {appCheckResult.appChangelog || t('settings.defaultAppChangelog', '包含最新星闪连接稳定性优化与性能提升')}
                              </p>

                              {/* 下载进度条 */}
                              {isUpdatingApp && (
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs text-[var(--text-secondary)] font-mono">
                                    <span>{t('settings.downloadingPkg', '下载安装包中...')}</span>
                                    <span>{appDownloadProgress}%</span>
                                  </div>
                                  <div className="w-full bg-[var(--border-hairline)] h-1.5 rounded-full overflow-hidden">
                                    <div
                                      className="bg-[var(--accent-color)] h-full transition-[width] duration-200"
                                      style={{ width: `${appDownloadProgress}%` }}
                                    ></div>
                                  </div>
                                </div>
                              )}

                              <div className="flex items-center space-x-2 pt-1">
                                <button
                                  type="button"
                                  onClick={handleInstallAppUpdate}
                                  disabled={isUpdatingApp}
                                  className="af-press flex-1 py-1.5 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1 disabled:opacity-60"
                                >
                                  <DownloadCloud className="w-3 h-3" />
                                  <span>
                                    {isUpdatingApp
                                      ? t('settings.isDownloading', '正在下载...')
                                      : readyAppUpdate?.filePath &&
                                          (readyAppUpdate.downloadUrl === appCheckResult.appDownloadUrl ||
                                            readyAppUpdate.version === appCheckResult.cloudAppVersion)
                                        ? t('settings.installReadyAppUpdate', '立即覆盖安装（已预下载）')
                                        : t('settings.installAppUpdate', '一键覆盖安装')}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleOpenAppBrowserDownload}
                                  className="af-press px-3 py-1.5 border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] text-[var(--text-secondary)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center space-x-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{t('settings.browserDownload', '浏览器下载')}</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center space-x-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>{t('settings.appUpToDate', '当前驱动客户端已是最新版本')} ({t('settings.buildCode', '构建码: ')}{updaterService.getCurrentAppBuildTimeCode()})</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 按钮操作组 (检查驱动新版本 + 打开发布页) */}
                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={handleCheckAndUpdateApp}
                        disabled={isCheckingApp}
                        className="af-press w-full py-2 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-[var(--accent-text)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isCheckingApp ? 'animate-spin' : ''}`} />
                        <span>{isCheckingApp ? t('settings.queryingVersion', '正在查询版本...') : (updateChannel === 'beta' ? t('settings.checkBetaAppBtn', '检查并更新 Beta 测试客户端') : t('settings.checkAppBtn', '检查并更新驱动客户端'))}</span>
                      </button>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid="updates-open-cnb-releases"
                          onClick={() => openExternal(CNB_RELEASES_PAGE, t('settings.extLabelCnbReleases', 'CNB Releases 发行版'))}
                          className="af-press w-full py-2 px-3 bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                          <span className="truncate">{t('settings.openCnbReleases', '打开发行版下载页 (CNB Releases)')}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="updates-open-github-releases"
                          onClick={() => openExternal(GITHUB_RELEASES_PAGE, t('settings.extLabelGithubReleases', 'GitHub Releases 发行版'))}
                          className="af-press w-full py-2 px-3 bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1.5"
                        >
                          <GithubIcon className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                          <span className="truncate">{t('settings.openReleasesBtn', '打开发行版下载页 (GitHub Releases)')}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 底部解耦引导：前往扩展管理更新星闪数据库与各品牌扩展包 */}
                  <div
                    data-testid="updates-ext-db-handoff"
                    className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Database className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {t('settings.dbMovedToExtensionsTitle', '外设适配数据库与扩展包更新')}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">
                          {t('settings.dbMovedToExtensionsDesc', '星闪硬件适配库热更新与 .spkdb 离线包导入已独立迁移至「扩展管理」')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('extensions')}
                      className="af-press shrink-0 px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/40 text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Puzzle className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                      <span>{t('settings.goToExtensionManager', '前往扩展管理')}</span>
                    </button>
                  </div>

                </div>

              </div>
            )}

            {/* 3. 消息通知 (软件专属液态玻璃堆叠通知 + 无焦点击穿透 OSD + 全屏/4:3 游戏保护) */}
            {activeSection === 'notifications' && (
              <div className={`mx-auto w-full max-w-3xl xl:max-w-4xl ${isLg3 ? 'space-y-5' : 'space-y-4'} af-page-crossfade`}>
                <div className={`flex items-center justify-between gap-3 ${isLg3 ? 'pb-1' : 'pb-2 border-b border-[var(--border-hairline)]'}`}>
                  <div>
                    <h2 className="text-[20px] leading-[1.35] font-semibold font-title text-[var(--text-primary)]">
                      {t('settings.notificationsTitle', '消息通知')}
                    </h2>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t('settings.notificationsSubtitle', '内置无焦液态玻璃提醒引擎 · 连续切换零延迟堆叠 · 不抢焦点不挤出游戏')}
                    </p>
                  </div>
                  <div
                    data-glass-group={isLg3 ? 'true' : undefined}
                    className={`${isLg3 ? 'lg3-glass-group' : 'flex items-center gap-2'} shrink-0`}
                  >
                    <button
                      type="button"
                      data-testid="preview-toast-btn"
                      onClick={() => handlePreviewNotification('toast')}
                      className="af-press px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:bg-[var(--accent-color)]/20 text-[11px] font-semibold text-[var(--accent-color)] border border-[var(--accent-color)]/25 transition-colors cursor-pointer"
                    >
                      {t('settings.previewToastBtn', '测试堆叠通知')}
                    </button>
                    <button
                      type="button"
                      data-testid="preview-osd-btn"
                      onClick={() => handlePreviewNotification('osd')}
                      className="af-press px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[11px] font-semibold text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                    >
                      {t('settings.previewOsdBtn', '测试按键 OSD')}
                    </button>
                  </div>
                </div>
                {isLg3 && <HairlineDivider inset={false} />}

                {/* 1. 手动切换板载通知 */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} flex items-center justify-between gap-4 theme-component-layer`}
                >
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[var(--text-primary)]">
                      {t('settings.notifyManualProfile', '手动切换板载通知')}
                    </h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t('settings.notifyManualProfileDesc', '仅支持星闪磁轴键盘')}
                    </p>
                  </div>
                  <div
                    data-testid="notify-manual-profile-switch"
                    data-checked={notifyManualProfile ? 'true' : 'false'}
                    className="inline-flex shrink-0"
                  >
                    <Switch
                      id="notify-manual-profile-switch-btn"
                      size="sm"
                      checked={notifyManualProfile}
                      onChange={(checked) => handleNotificationToggle('notifyManualProfile', checked)}
                    />
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 2. 自动切换板载通知 (与 AutoSwitchModal 双向同步) */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-2.5 theme-component-layer`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-[var(--text-primary)]">
                        {t('settings.notifyAutoProfile', '自动切换板载通知')}
                      </h4>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {t('settings.notifyAutoProfileDesc', '启用自动切换板载功能后生效')}
                      </p>
                    </div>
                    <div
                      data-testid="notify-auto-profile-switch"
                      data-checked={autoSwitchConfig?.notify !== false ? 'true' : 'false'}
                      className="inline-flex shrink-0"
                    >
                      <Switch
                        id="notify-auto-profile-switch-btn"
                        size="sm"
                        checked={autoSwitchConfig?.notify !== false}
                        onChange={handleAutoSwitchNotifyToggle}
                      />
                    </div>
                  </div>
                  {!autoSwitchConfig?.enabled && typeof onOpenAutoSwitch === 'function' && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3">
                      <span className="text-[11px] text-[var(--text-tertiary)]">
                        {t('settings.notifyAutoNeedMasterHint', '自动切换总开关尚未开启，开启后将按应用规则自动切换并推送通知')}
                      </span>
                      <button
                        type="button"
                        data-testid="settings-open-autoswitch-btn"
                        onClick={onOpenAutoSwitch}
                        className="af-press shrink-0 px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] hover:bg-[var(--accent-color)]/20 text-[11px] font-semibold text-[var(--accent-color)] border border-[var(--accent-color)]/25 transition-colors cursor-pointer"
                      >
                        {t('settings.notifyGoToAutoSwitch', '前往开启自动切换 →')}
                      </button>
                    </div>
                  )}
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 3. 按键切换通知 (支持 ATK 风格分键勾选 Caps / Num / Scroll Lock) */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-[var(--text-primary)]">
                        {t('settings.notifyLockKeys', '按键切换通知')}
                      </h4>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {t('settings.notifyLockKeysDesc', '屏幕底部居中无焦胶囊 OSD 即时提示 Caps / Num / Scroll Lock 状态')}
                      </p>
                    </div>
                    <div
                      data-testid="notify-lock-keys-switch"
                      data-checked={notifyLockKeys ? 'true' : 'false'}
                      className="inline-flex shrink-0"
                    >
                      <Switch
                        id="notify-lock-keys-switch-btn"
                        size="sm"
                        checked={notifyLockKeys}
                        onChange={(checked) => handleNotificationToggle('notifyLockKeys', checked)}
                      />
                    </div>
                  </div>

                  <div
                    className={`pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-4 transition-opacity ${
                      notifyLockKeys ? 'opacity-100' : 'opacity-45 pointer-events-none'
                    }`}
                  >
                    {[
                      { key: 'CapsLock', label: 'Caps Lock' },
                      { key: 'NumLock', label: 'Num Lock' },
                      { key: 'ScrollLock', label: 'Scroll Lock' },
                    ].map((item) => {
                      const checked = notifyLockKeyFilter[item.key] !== false;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          data-testid={`lock-key-filter-${item.key}`}
                          aria-pressed={checked}
                          onClick={() => handleLockKeyFilterToggle(item.key)}
                          className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer select-none group"
                        >
                          <span
                            className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                              checked
                                ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-white'
                                : 'bg-[var(--surface-card)] border-[var(--border-hairline)] text-transparent group-hover:border-[var(--accent-color)]/50'
                            }`}
                          >
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                          <span className="font-medium">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 4. 全屏游戏保护与避让策略 (独占全屏 / 4:3 分辨率强制保护) */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-2.5 theme-component-layer`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-[var(--text-primary)]">
                          {t('settings.notifyFullscreenGuard', '全屏游戏智能避让保护')}
                        </h4>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                          {t('settings.notifyFullscreenShieldBadge', '4:3 独占防挤出')}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                        {t(
                          'settings.notifyFullscreenGuardDesc',
                          '检测到 DirectX 独占全屏或 4:3 非原生分辨率切换时始终强制静默，绝不挤出或切回 16:9 桌面；无边框全屏采用点击穿透无焦悬浮，亦可选择全屏免打扰。'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="fullscreen-mode-exclusive"
                      onClick={() => handleFullscreenAvoidanceChange('exclusive')}
                      className={`af-press px-3 py-1.5 rounded-[var(--radius-control)] text-[11px] font-semibold border transition-colors cursor-pointer ${
                        notifyFullscreenAvoidance !== 'all'
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)] shadow-xs'
                          : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t('settings.notifyFullscreenModeExclusive', '智能避让（仅独占全屏/4:3 静默）')}
                    </button>
                    <button
                      type="button"
                      data-testid="fullscreen-mode-all"
                      onClick={() => handleFullscreenAvoidanceChange('all')}
                      className={`af-press px-3 py-1.5 rounded-[var(--radius-control)] text-[11px] font-semibold border transition-colors cursor-pointer ${
                        notifyFullscreenAvoidance === 'all'
                          ? 'bg-[var(--accent-color)] text-[var(--accent-text)] border-[var(--accent-color)] shadow-xs'
                          : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t('settings.notifyFullscreenModeAll', '全屏免打扰（含无边框全屏静默）')}
                    </button>
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 4. 外设低电量提醒（已正式开放，接入 feat-tray-battery 真实电量监测与无焦通知） */}
                <div
                  data-testid="notify-low-battery-card"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-3 px-2 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <BatteryCharging className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />
                        <h4 className="text-xs font-bold text-[var(--text-primary)]">
                          {t('settings.notifyLowBattery', '外设低电量提醒')}
                        </h4>
                        <span className="px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                          已开放
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                        {isTrayBatteryPluginEnabled
                          ? `实时监测 ${Array.isArray(trayBatteryState.devices) ? trayBatteryState.devices.length : 0} 台在线无线外设真实电量，触发低电时推送无焦液态玻璃提醒（15 分钟冷却 + 5% 回升滞回防打扰）`
                          : '开启「任务栏电量与低电联动」插件后，即可自动监测无线外设真实电量并在低电时推送无焦液态玻璃提醒。纯有线设备不伪造电量。'}
                      </p>
                    </div>
                    {isTrayBatteryPluginEnabled ? (
                      <Switch
                        data-testid="notify-low-battery-toggle"
                        checked={trayBatteryState.config?.notifyOnLowBattery !== false}
                        onChange={(checked) => trayBatteryService.updateConfig({ notifyOnLowBattery: checked })}
                        aria-label="外设低电量提醒"
                      />
                    ) : (
                      typeof onEnableTrayBatteryPlugin === 'function' && (
                        <button
                          type="button"
                          data-testid="notify-enable-tray-battery-btn"
                          onClick={() => onEnableTrayBatteryPlugin()}
                          className="af-press px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          启用电量插件
                        </button>
                      )
                    )}
                  </div>

                  {isTrayBatteryPluginEnabled && (
                    <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                            低电预警阈值
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[15, 20, 25, 30].map((th) => {
                              const active = (trayBatteryState.config?.lowBatteryThreshold ?? 20) === th;
                              return (
                                <button
                                  key={th}
                                  type="button"
                                  onClick={() => trayBatteryService.updateConfig({ lowBatteryThreshold: th })}
                                  className={`px-2.5 h-6 rounded-full text-[10.5px] font-mono border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[var(--text-primary)] text-[var(--surface-card)] border-transparent font-semibold'
                                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {th}%
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10.5px] font-medium text-[var(--text-secondary)]">
                            极低警报阈值
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[5, 10, 15].map((th) => {
                              const active = (trayBatteryState.config?.criticalBatteryThreshold ?? 10) === th;
                              return (
                                <button
                                  key={th}
                                  type="button"
                                  onClick={() => trayBatteryService.updateConfig({ criticalBatteryThreshold: th })}
                                  className={`px-2.5 h-6 rounded-full text-[10.5px] font-mono border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-rose-500 text-white border-transparent font-semibold'
                                      : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {th}%
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10.5px] text-[var(--text-muted)]">
                          托盘悬浮可一次查看多台在线无线外设电量，右键菜单支持钉选单设备。
                        </span>
                        <button
                          type="button"
                          data-testid="notify-low-battery-test-btn"
                          onClick={async () => {
                            const samplePct = trayBatteryState.config?.lowBatteryThreshold ?? 20;
                            const title = '外设电量偏低（测试）';
                            const body = `无线外设当前剩余电量 ${samplePct}%，请及时充电`;
                            addToast({ message: `${title}：${body}`, type: 'warning', duration: 3500 });
                            try {
                              await window.electronAPI?.previewNotificationOverlay?.({
                                type: 'toast',
                                title,
                                body,
                              });
                            } catch {
                              // ignore preview errors in web mode
                            }
                          }}
                          className="h-7 px-3 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          测试低电提醒
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. 反馈：云端直传（带设备探测 + 日志 + 模拟样本） & GitHub Issues 双通道 */}
            {activeSection === 'feedback' && (() => {
              const isDeviceFeedback = feedbackCategory === 'device-bug';
              const selectedGroups = getSelectedFeedbackGroups();
              return (
              <div className={`mx-auto w-full max-w-3xl xl:max-w-4xl ${isLg3 ? 'space-y-5' : 'space-y-4'} af-page-crossfade`}>
                <div className={`flex items-center justify-between gap-2 ${isLg3 ? 'pb-1' : 'pb-2 border-b border-[var(--border-hairline)]'}`}>
                  <h2 className="text-[20px] leading-[1.35] font-semibold font-title text-[var(--text-primary)]">
                    {t('settings.feedbackTitle', '驱动问题反馈与建议')}
                  </h2>
                  {isLg3 ? (
                    <StatusVersionPill dotColor="blue">
                      云端直传 / GitHub 双通道
                    </StatusVersionPill>
                  ) : (
                    <span className="text-[11px] text-[var(--text-tertiary)] flex items-center space-x-1">
                      <Bug className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                      <span>云端直传 / GitHub 双通道</span>
                    </span>
                  )}
                </div>
                {isLg3 && <HairlineDivider inset={false} />}

                {/* 1. 核心卡片：统一反馈表单（支持直传生成单号 + 携带设备与日志跳转 GitHub Issue） */}
                <div
                  data-testid="feedback-submit-card"
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-3 px-2 lg3-inset-card' : 'p-5 af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3.5 theme-component-layer`}
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">反馈分类</span>
                      <div data-testid="feedback-category-switch">
                        <SegmentedPill
                          size="sm"
                          value={feedbackCategory}
                          onChange={handleFeedbackCategoryChange}
                          ariaLabel="选择反馈类型"
                          options={[
                            { value: 'driver-ui', label: '驱动 / 界面问题' },
                            { value: 'device-bug', label: '设备故障 / 兼容问题' },
                          ]}
                        />
                      </div>
                    </div>
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      免 GitHub 账号也可直接提交并生成专属单号
                    </span>
                  </div>

                  {/* 按反馈分类隔离：驱动模式保持精简；设备模式提供型号输入与独立弹窗挑选 */}
                  {!isDeviceFeedback ? (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/75 border border-[var(--border-hairline)]">
                      <input
                        type="text"
                        data-testid="feedback-submitter-input"
                        value={feedbackSubmitter}
                        onChange={(e) => setFeedbackSubmitter(e.target.value)}
                        placeholder="称呼 / 群昵称（可选）"
                        maxLength={32}
                        className="sm:col-span-5 h-8 px-2.5 text-xs bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                      />
                      <p className="sm:col-span-7 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        用于反馈软件界面、交互排版、崩溃报错或功能建议，无需关联硬件设备。
                      </p>
                    </div>
                  ) : (
                    <div
                      data-testid="feedback-device-probe-section"
                      className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)]/85 border border-[var(--border-hairline)] space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          data-testid="feedback-device-model-input"
                          value={feedbackDeviceModel}
                          onChange={(e) => setFeedbackDeviceModel(e.target.value)}
                          placeholder="设备型号（如 GT 75 / ES68）"
                          className="sm:col-span-5 h-8 px-2.5 text-xs bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                        />
                        <input
                          type="text"
                          data-testid="feedback-submitter-input"
                          value={feedbackSubmitter}
                          onChange={(e) => setFeedbackSubmitter(e.target.value)}
                          placeholder="称呼 / 群昵称（可选）"
                          maxLength={32}
                          className="sm:col-span-4 h-8 px-2.5 text-xs bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                        />
                        <button
                          type="button"
                          data-testid="feedback-scan-hid-btn"
                          disabled={feedbackScanning}
                          onClick={handleScanFeedbackDevices}
                          className="sm:col-span-3 af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-[var(--text-primary)] hover:text-[var(--accent-color)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <ScanSearch className="w-3.5 h-3.5 shrink-0" />
                          <span>{feedbackScanning ? '扫描中...' : '扫描并选择设备'}</span>
                        </button>
                      </div>

                      {selectedGroups.length === 0 ? (
                        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[var(--text-secondary)]">
                          <span>未选择设备：点击「扫描并选择设备」按需勾选 1~2 台故障设备，或仅手填型号。</span>
                          {feedbackProbedGroups.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowFeedbackDevicePicker(true)}
                              className="af-press h-6 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-[11px] font-medium text-[var(--accent-color)] cursor-pointer transition-colors shrink-0"
                            >
                              从已扫描的 {feedbackProbedGroups.length} 台设备中挑选
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {selectedGroups.map((group) => (
                            <span
                              key={group.groupKey}
                              className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-[var(--radius-control)] bg-[var(--accent-soft)] border border-[var(--accent-color)]/35 text-[11px] text-[var(--text-primary)] max-w-full"
                            >
                              <Cpu className="w-3 h-3 text-[var(--accent-color)] shrink-0" />
                              <span className="font-medium truncate max-w-[160px]">{group.productName}</span>
                              <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                                {group.vendorIdHex}:{group.productIdHex}
                              </span>
                              <button
                                type="button"
                                aria-label={`移除 ${group.productName}`}
                                onClick={() => handleToggleFeedbackGroup(group)}
                                className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-card)] cursor-pointer shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            onClick={() => setShowFeedbackDevicePicker(true)}
                            className="af-press h-6 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-color)] cursor-pointer transition-colors shrink-0"
                          >
                            调整设备 ({selectedGroups.length}/{feedbackProbedGroups.length})
                          </button>
                          <button
                            type="button"
                            onClick={handleClearFeedbackDevices}
                            className="af-press h-6 px-2 rounded-[var(--radius-control)] text-[11px] text-[var(--text-muted)] hover:text-rose-500 cursor-pointer transition-colors shrink-0"
                          >
                            清空
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 问题描述输入 */}
                  <textarea
                    rows={isDeviceFeedback ? 4 : 5}
                    data-testid="feedback-description-textarea"
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder={
                      isDeviceFeedback
                        ? '请描述设备异常现象、连接方式（有线/2.4G）以及复现步骤，提交时将自动附带所选设备指纹与日志...'
                        : t('settings.draftPlaceholder', '可在此预先输入您遇到的异常描述、驱动排版问题或新需求，点击下方按钮即可直传或携带至 GitHub 提交...')
                    }
                    className="w-full p-3 text-xs bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] rounded-[var(--radius-subcard)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)] transition-[border-color] placeholder:text-[var(--text-tertiary)]"
                  />

                  {/* 附件与脱敏勾选栏 */}
                  <div
                    data-testid="feedback-attachments-bar"
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-[var(--text-secondary)]"
                  >
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={feedbackIncludeLogs}
                        onChange={(e) => setFeedbackIncludeLogs(e.target.checked)}
                        className="accent-[var(--accent-color)]"
                      />
                      <span>附带脱敏运行日志</span>
                    </label>
                    {isDeviceFeedback && (
                      <label
                        className={`inline-flex items-center gap-1.5 ${
                          selectedGroups.length > 0 ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={feedbackIncludeMock}
                          disabled={selectedGroups.length === 0}
                          onChange={(e) => setFeedbackIncludeMock(e.target.checked)}
                          className="accent-[var(--accent-color)]"
                        />
                        <span>
                          附带设备指纹与模拟样本{selectedGroups.length > 0 ? ` (${selectedGroups.length} 台)` : ''}
                        </span>
                      </label>
                    )}
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-muted)]">
                      <input
                        type="checkbox"
                        checked={feedbackConsent}
                        onChange={(e) => setFeedbackConsent(e.target.checked)}
                        className="accent-[var(--accent-color)]"
                      />
                      <span>同意脱敏上传（自动剔除真实序列号与本地路径）</span>
                    </label>
                  </div>

                  {/* 双通道提交按钮行 */}
                  <div className="flex items-center justify-between gap-2.5 flex-wrap pt-1">
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      {feedbackText.length > 0
                        ? t('settings.draftCharCount', { count: feedbackText.length })
                        : '注：键盘硬件固件由各品牌方自行维护'}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        data-testid="feedback-github-submit-btn"
                        onClick={() => handleOpenGitHubIssue(feedbackText)}
                        className="af-press px-3.5 py-2 text-xs font-semibold rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] transition-[background-color,scale] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <GithubIcon className="w-3.5 h-3.5" />
                        <span>{isDeviceFeedback ? '携带设备与日志前往 GitHub Issue' : '携带日志前往 GitHub Issue'}</span>
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </button>
                      <button
                        type="button"
                        data-testid="feedback-cloud-submit-btn"
                        disabled={feedbackUploading || !feedbackConsent}
                        onClick={handleSubmitFeedbackToServer}
                        className="af-press px-4 py-2 text-xs font-semibold bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] rounded-[var(--radius-control)] transition-[background-color,opacity,scale] cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{feedbackUploading ? '正在提交...' : '提交至反馈服务器'}</span>
                      </button>
                    </div>
                  </div>

                  {feedbackUploadError && (
                    <div className="px-3 py-2 rounded-[var(--radius-control)] bg-amber-500/10 border border-amber-500/30 text-[11.5px] text-amber-700 dark:text-amber-300 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{feedbackUploadError}</span>
                    </div>
                  )}

                  {feedbackReceipt?.reportId && (
                    <div
                      data-testid="feedback-receipt-card"
                      className="p-3 rounded-[var(--radius-subcard)] bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 flex-wrap"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            反馈已提交，单号：
                          </span>
                          <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300 select-text">
                            {feedbackReceipt.reportId}
                          </span>
                          {feedbackReceipt.hasLogs && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
                              含运行日志
                            </span>
                          )}
                          {feedbackReceipt.hasVirtualMock && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
                              含模拟样本
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          将上方单号发至交流群即可快速定位，无需手动传输日志或数据包文件。
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyFeedbackReceipt}
                          className="af-press px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>复制单号</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenGitHubIssue(feedbackText, feedbackReceipt.reportId)}
                          className="af-press px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] border border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-color)]/45 cursor-pointer inline-flex items-center gap-1"
                        >
                          <GithubIcon className="w-3 h-3" />
                          <span>补充 Issue</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 2. GitHub Issues 入口与开发者直联信息（精简合并） */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle af-hover-card'} flex items-center justify-between gap-3 flex-wrap theme-component-layer`}
                >
                  <div className="flex items-center space-x-3">
                    <img
                      src={kutazeAvatar}
                      alt={t('settings.authorDisplayName', '乐禾泽')}
                      className="w-10 h-10 rounded-full border border-[var(--accent-color)]/40 object-cover shrink-0"
                    />
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">{t('settings.authorDisplayName', '乐禾泽')}</span>
                        <span className="text-[10px] font-mono text-[var(--text-secondary)]">(@Kutaze)</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded-[var(--radius-pill)] bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold">{t('settings.authorBadge', '作者')}</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {t('settings.authorBio', '开源驱动独立开发者 · 交流群: 1131310645')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openExternal('https://github.com/OpenFlux-Hub/openflux-hub/issues', t('settings.extLabelGithubIssues', 'GitHub Issues 列表'))}
                      className="af-press px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5 cursor-pointer transition-[background-color,scale] shrink-0"
                    >
                      <ClipboardList className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <span>查看 Issues 进度</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const qqGroupNum = '1131310645';
                        const qqUrl = 'https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI';
                        void copyTextSafely(qqGroupNum);
                        openExternal(qqUrl, t('settings.extLabelQqGroup', 'QQ 交流群'));
                        addToast({
                          message: t('settings.toastQqCopied', { group: qqGroupNum }),
                          type: 'success',
                          duration: 3500,
                        });
                      }}
                      className="af-press px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5 cursor-pointer transition-[background-color,scale] shrink-0"
                    >
                      <span>{t('settings.joinGroupBtn', '加入交流群')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openExternal('https://github.com/OpenFlux-Hub', t('settings.extLabelGithubRepo', 'GitHub 仓库'))}
                      className="af-press px-3 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5 cursor-pointer transition-[background-color,scale] shrink-0"
                    >
                      <GithubIcon className="w-3.5 h-3.5" />
                      <span>{t('settings.openSourceRepo', '开源仓库')}</span>
                    </button>
                  </div>
                </div>

                {isLg3 && <HairlineDivider inset={false} />}

                {/* 3. 本地日志与故障诊断提取 */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`${isLg3 ? 'py-2 px-1 lg3-inset-card' : 'p-4 af-lg-card rounded-[var(--radius-card)] af-squircle'} flex items-center justify-between gap-3 flex-wrap theme-component-layer`}
                >
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5">
                      <FileText className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                      <span>{t('settings.logsTitle', '运行日志与故障排查')}</span>
                    </h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t('settings.logsDesc', '自动持久化记录软件运行状态与异常报错，便于故障诊断与排查')}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={handleCopyDiagnostics}
                      className="af-press px-3.5 py-1.5 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] text-[var(--text-primary)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] transition-[background-color,border-color,scale] cursor-pointer flex items-center gap-1.5"
                      title={t('settings.copyDiagTooltip', '提取并复制系统环境与近期错误日志')}
                    >
                      <Copy className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                      <span>{t('settings.copyDiagBtn', '复制诊断报告')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenLogsFolder}
                      className="af-press px-3.5 py-1.5 text-xs font-semibold rounded-[var(--radius-control)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)] text-[var(--accent-color)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] transition-[background-color,border-color,scale] cursor-pointer flex items-center gap-1.5"
                      title={t('settings.openLogsTooltip', '在文件资源管理器中打开日志文件夹')}
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{t('settings.openLogsBtn', '打开日志目录')}</span>
                    </button>
                  </div>
                </div>
              </div>
              );
            })()}

            {/* 4. 关于 (LG3: surfaces.md §4 紧凑头部 <=145pt 聚焦单层卡 + 单行可复制元数据 + 去框下方说明；传统主题保留原双列布局) */}
            {activeSection === 'about' && (
              <div className={`mx-auto w-full max-w-5xl ${isLg3 ? 'space-y-6' : 'space-y-4'} af-page-crossfade`}>
                {isLg3 && (
                  <InsetCard focal padding="p-4" data-testid="about-lg3-compact-header" className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <AstraFluxLogo className="w-[68px] h-[68px] shrink-0" rounded="rounded-[16px]" />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <h3
                              onClick={() => {
                                const next = devClicks + 1;
                                setDevClicks(next);
                                if (next >= 7) {
                                  setDevClicks(0);
                                  addToast({ message: t('settings.toastDevModeEnabled', '已开启开发者后台！'), type: 'info' });
                                  onOpenDevLab();
                                } else if (next >= 3) {
                                  addToast({ message: t('settings.toastDevModeCountdown', { count: 7 - next }), type: 'info' });
                                }
                              }}
                              className="text-[20px] leading-tight font-semibold font-title tracking-tight text-[var(--text-primary)] cursor-pointer select-none truncate"
                              title={t('settings.devModeClickTip', '连续点击 7 次进入开发者模式')}
                            >
                              OpenFlux Hub
                            </h3>
                            <LuminousMicroBadge tone="emerald" className="shrink-0">
                              Ultra 8K
                            </LuminousMicroBadge>
                          </div>
                          <p className="text-[12px] text-[var(--text-secondary)] truncate">
                            {t('settings.aboutSlogan', '开源通用磁轴与电竞外设管理中心')}
                          </p>
                          <button
                            type="button"
                            data-testid="about-lg3-copy-metadata"
                            onClick={() => {
                              const metaText = `${currentVersionLabel} · ${currentBuildCode} · \u00A9 OpenFlux Hub MIT`;
                              void copyTextSafely(metaText);
                              addToast({
                                message: t('appearance.lg3CopiedMetadata', '已复制版本与构建信息'),
                                type: 'success',
                                duration: 1600,
                              });
                            }}
                            title={t('appearance.lg3CopyMetadata', '点击复制版本与构建信息')}
                            className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer max-w-full"
                          >
                            <span className="truncate">
                              {currentVersionLabel} · {currentBuildCode} · &copy; OpenFlux Hub MIT
                            </span>
                            <Copy className="w-3 h-3 shrink-0 opacity-75" />
                          </button>
                        </div>
                      </div>

                      <GlassEffectContainer spacing={8} className="shrink-0 flex-wrap">
                        <GlassButton
                          variant="primary"
                          size="sm"
                          onClick={() => openExternal('https://github.com/OpenFlux-Hub', t('settings.extLabelGithubProject', 'GitHub 开源项目'))}
                        >
                          <GithubIcon className="w-3.5 h-3.5" />
                          <span>{t('settings.openSourceHome', '开源主页')}</span>
                        </GlassButton>
                        <GlassButton
                          variant="secondary"
                          size="sm"
                          onClick={() => openExternal('https://sparklinkplayjoy.github.io/keyboard-docs/', t('settings.extLabelSdkDocs', '星闪 SDK 规范文档'))}
                        >
                          <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{t('settings.sdkSpecs', 'SDK 文档')}</span>
                        </GlassButton>
                        <GlassButton
                          variant="secondary"
                          size="sm"
                          onClick={() => setActiveSection('feedback')}
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                          <span>{t('settings.feedback', '建议反馈')}</span>
                        </GlassButton>
                      </GlassEffectContainer>
                    </div>

                    <HairlineDivider inset />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                      <div className="min-w-0">
                        <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.deviceFirmware', '当前设备固件')}</span>
                        <span className="font-semibold font-mono tabular-nums text-[var(--text-primary)] truncate block">
                          {isConnected
                            ? (hardwareInfo?.firmwareVersion || hardwareInfo?.fwVersion || t('settings.connectedFirmware', '已连接 (标准固件)'))
                            : t('settings.unconnectedDevice', '未连接设备')}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.openSourceLicense', '开源协议')}</span>
                        <span className="font-semibold text-[var(--text-primary)] truncate block">{t('settings.mitFree', 'MIT License')}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.osLabel', '操作系统')}</span>
                        <span className="font-semibold text-[var(--text-primary)] truncate block">Windows 10 / 11 (x64)</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.supportedScheme', '支持方案')}</span>
                        <span className="font-semibold text-[var(--text-primary)] truncate block">{t('settings.nearlinkEco', '客制化与现代外设生态')}</span>
                      </div>
                    </div>
                  </InsetCard>
                )}

                {/* 顶部两卡：产品概览 (7列，非 LG3 时显示) + 检查更新 (LG3 全宽首屏展示 / 非 LG3 为 5列) */}
                {/* 左右独立瀑布双列布局：消除右侧更高卡片将左侧卡片拉出大块空白的问题 */}
                <div className={isLg3 ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'}>
                  <div className={isLg3 ? 'contents' : 'lg:col-span-7 flex flex-col gap-4 min-w-0'}>
                  {/* 左上：产品概览卡 (仅非 LG3 展示；LG3 已收敛至上方 68x68 紧凑头部) */}
                  {!isLg3 && (
                  <div className="p-5 af-lg-card rounded-[var(--radius-card)] af-squircle af-hover-card flex flex-col space-y-3.5 theme-component-layer">
                    <div>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-3.5">
                          <AstraFluxLogo className="w-12 h-12" rounded="rounded-[var(--radius-subcard)]" />
                          <div>
                            <h3 
                              onClick={() => {
                                const next = devClicks + 1;
                                setDevClicks(next);
                                if (next >= 7) {
                                  setDevClicks(0);
                                  addToast({ message: t('settings.toastDevModeEnabled', '已开启开发者后台！'), type: 'info' });
                                  onOpenDevLab();
                                } else if (next >= 3) {
                                  addToast({ message: t('settings.toastDevModeCountdown', { count: 7 - next }), type: 'info' });
                                }
                              }}
                              className="text-xl font-semibold font-title tracking-tight text-[var(--text-primary)] cursor-pointer select-none"
                              title={t('settings.devModeClickTip', '连续点击 7 次进入开发者模式')}
                            >
                              OpenFlux Hub
                            </h3>
                            <p className="text-[11px] font-semibold text-[var(--accent-color)] mt-0.5">
                              {t('settings.aboutSlogan', '开源通用磁轴与电竞外设管理中心')}
                            </p>
                          </div>
                        </div>

                        <span className="text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap shrink-0">
                          Ultra 8K
                        </span>
                      </div>

                      <p className="text-xs text-[var(--text-secondary)] mt-3 leading-relaxed">
                        {t('settings.aboutAppDesc', 'OpenFlux Hub 是一款面向客制化外设生态的第三方开源驱动与配置工具。专注于超高回报率电竞级磁轴、RT 极速触发与极简纯净的交互体验。')}
                      </p>

                      {/* 精炼核心能力微胶囊 */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                          模块化扩展底座
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                          多品牌 HID 协议隔离
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                          跨设备神光同步
                        </span>
                      </div>
                    </div>

                    {/* 快捷动作按钮组 */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => openExternal('https://github.com/OpenFlux-Hub', t('settings.extLabelGithubProject', 'GitHub 开源项目'))}
                        className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-[background-color,scale] flex items-center space-x-1.5 cursor-pointer"
                      >
                        <GithubIcon className="w-3.5 h-3.5" />
                        <span>{t('settings.openSourceHome', '开源主页')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExternal('https://sparklinkplayjoy.github.io/keyboard-docs/', t('settings.extLabelSdkDocs', '星闪 SDK 规范文档'))}
                        className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-medium transition-colors flex items-center space-x-1.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{t('settings.sdkSpecs', '星闪 SDK 规范文档')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveSection('feedback')}
                        className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-medium transition-colors flex items-center space-x-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                        <span>{t('settings.feedback', '建议反馈')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openExternal(
                            sponsorFeed?.creatorUrl || 'https://afdian.com',
                            '爱发电赞助支持'
                          )
                        }
                        className="af-press px-3.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-rose-500/10 border border-[var(--border-hairline)] hover:border-rose-500/30 text-[var(--text-primary)] hover:text-rose-500 text-xs font-medium transition-colors flex items-center space-x-1.5 cursor-pointer"
                      >
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        <span>{t('settings.sponsorSupport', '赞助支持')}</span>
                      </button>
                    </div>

                    {/* 4 项硬件与开源规格微卡片 */}
                    <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-[var(--border-hairline)]">
                      <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/70 border border-[var(--border-hairline)] flex items-center space-x-2.5">
                        <Cpu className="w-4 h-4 text-blue-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-tertiary)]">{t('settings.deviceFirmware', '当前设备固件')}</p>
                          <p className="text-[11px] font-semibold text-[var(--text-primary)] font-mono">
                            {isConnected 
                              ? (hardwareInfo?.firmwareVersion || hardwareInfo?.fwVersion || t('settings.connectedFirmware', '已连接 (标准固件)')) 
                              : t('settings.unconnectedDevice', '未连接设备')
                            }
                          </p>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/70 border border-[var(--border-hairline)] flex items-center space-x-2.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-tertiary)]">{t('settings.openSourceLicense', '开源协议')}</p>
                          <p className="text-[11px] font-semibold text-[var(--text-primary)]">{t('settings.mitFree', 'MIT License (开源自由)')}</p>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/70 border border-[var(--border-hairline)] flex items-center space-x-2.5">
                        <Monitor className="w-4 h-4 text-amber-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-tertiary)]">{t('settings.osLabel', '操作系统')}</p>
                          <p className="text-[11px] font-semibold text-[var(--text-primary)]">Windows 10 / 11 (x64)</p>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/70 border border-[var(--border-hairline)] flex items-center space-x-2.5">
                        <Wifi className="w-4 h-4 text-cyan-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-tertiary)]">{t('settings.supportedScheme', '支持方案')}</p>
                          <p className="text-[11px] font-semibold text-[var(--text-primary)]">{t('settings.nearlinkEco', '客制化与现代外设生态')}</p>
                        </div>
                      </div>
                    </div>

                  </div>
                  )}

                  {/* 左下：鸣谢与爱发电实时赞助者名录卡 */}
                  <div
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`p-5 ${isLg3 ? 'lg3-inset-card order-3' : 'af-lg-card rounded-[var(--radius-card)] af-squircle'} flex flex-col space-y-3.5 theme-component-layer`}
                  >
                    <div className={`flex items-center justify-between ${isLg3 ? 'pb-1' : 'border-b border-[var(--border-hairline)] pb-2.5'}`}>
                      <div className="flex items-center space-x-2">
                        <Users className="w-4 h-4 text-[var(--accent-color)]" />
                        <h4 className="text-sm font-semibold text-[var(--text-primary)]">{t('settings.acknowledgments', '鸣谢')}</h4>
                      </div>
                      <div className="flex items-center space-x-2 text-[11px] font-mono text-[var(--text-tertiary)]">
                        <span>{t('settings.sdkTechSupport', '开源协议、视觉与工具参考')}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      {t('settings.acknowledgmentsDesc', '感谢开源社区及技术先锋者的公开规范与参考实现，为本项目的底层 HID 通信协议、液态玻璃光学折射与跨设备灯效架构提供了重要支撑。')}
                    </p>

                    {/* 开源项目与协议参考（10 项对称 5x2 网格） */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center space-x-1">
                          <BookOpen className="w-3 h-3 text-[var(--accent-color)]" />
                          <span>{t('settings.openSourceRefs', '开源项目与协议参考')}</span>
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                          10 项公开规范与参考
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div 
                          onClick={() => openExternal('https://github.com/Duoasa/QuotaView', 'Duoasa / QuotaView')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-sky-500/15 text-sky-500 border border-sky-500/30 flex items-center justify-center shrink-0">
                                <Sparkles className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">QuotaView</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold shrink-0">光学参考</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">github.com/Duoasa/QuotaView</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-sky-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            液态玻璃 2.0 透镜折射模型与超椭圆视觉表现灵感
                          </p>
                        </div>

                        <div 
                          onClick={() => openExternal('https://github.com/sparklinkplayjoy/keyboard-docs', 'keyboard-docs (SDK v2)')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center justify-center shrink-0">
                                <Zap className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">keyboard-docs</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">协议参考</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">sparklinkplayjoy/keyboard-docs</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-emerald-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            公开 WebHID / HID 键盘矩阵通信协议与接口规范参考
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://gitlab.com/CalcProgrammer1/OpenRGB', 'OpenRGB')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-purple-500/15 text-purple-500 border border-purple-500/30 flex items-center justify-center shrink-0">
                                <Lightbulb className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">OpenRGB</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/15 text-purple-600 dark:text-purple-400 font-semibold shrink-0">GPLv2</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">CalcProgrammer1/OpenRGB</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-purple-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            跨厂商外设 Direct 模式 TCP SDK 协议（保持空壳按需拉取官方包）
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://github.com/vial-kb/vial-gui', 'QMK / VIA / Vial')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 flex items-center justify-center shrink-0">
                                <Layers className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">QMK / VIA / Vial</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold shrink-0">GPLv2</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">vial-kb/vial-gui</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-amber-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            Raw HID (0xFF60:0x0061) 动态改键、宏缓冲、Vial 条目与 LZMA 定义协议
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://github.com/zmkfirmware/zmk', 'ZMK Studio')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-teal-500/15 text-teal-500 border border-teal-500/30 flex items-center justify-center shrink-0">
                                <Radio className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">ZMK Studio</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-600 dark:text-teal-400 font-semibold shrink-0">MIT</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">zmkfirmware/zmk</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-teal-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            无线/分体键盘 WebSerial 与 BLE GATT Protobuf v3 RPC 协议规范
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://github.com/Aircoookie/WLED', 'WLED & DDP / E1.31')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-indigo-500/15 text-indigo-500 border border-indigo-500/30 flex items-center justify-center shrink-0">
                                <Wifi className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">WLED / DDP</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-semibold shrink-0">MIT</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">Aircoookie/WLED</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-indigo-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            DDP / sACN (E1.31) / Govee / Yeelight 局域网灯具推流协议生态
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://github.com/RenCloud/scs-sdk-plugin', 'RenCloud / scs-sdk-plugin')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center justify-center shrink-0">
                                <ShieldCheck className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">scs-sdk-plugin</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">游戏联动</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">RenCloud/scs-sdk-plugin</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-emerald-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            欧卡 2/美卡开源遥测桥接；另自研接入 Valve GSI / Riot / Gaijin / Forza 官方接口（零内存读写）
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://github.com/modelcontextprotocol/specification', 'Model Context Protocol')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-cyan-500/15 text-cyan-500 border border-cyan-500/30 flex items-center justify-center shrink-0">
                                <Bot className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">MCP Protocol</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-semibold shrink-0">MIT</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">modelcontextprotocol</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-cyan-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            本地回环 JSON-RPC 2.0 协议规范，支撑全软件 AI Agent 控灯
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://github.com/s0ng1v/Octans', 'Octans')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-orange-500/15 text-orange-500 border border-orange-500/30 flex items-center justify-center shrink-0">
                                <BatteryCharging className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">Octans</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-orange-500/15 text-orange-600 dark:text-orange-400 font-semibold shrink-0">托盘电量</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">s0ng1v/Octans</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-orange-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            参考其 Windows 系统托盘无线外设多设备电量展示与低电分级视觉思路
                          </p>
                        </div>

                        <div
                          onClick={() => openExternal('https://keycheck.online/', 'KeyCheck')}
                          className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col justify-between gap-1.5 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-violet-500/15 text-violet-500 border border-violet-500/30 flex items-center justify-center shrink-0">
                                <BookOpen className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center space-x-1">
                                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">KeyCheck</span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-violet-500/15 text-violet-600 dark:text-violet-400 font-semibold shrink-0">社区工具</span>
                                </div>
                                <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">keycheck.online</p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-violet-500 shrink-0 transition-colors" />
                          </div>
                          <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                            在线全键触发与按键延迟校验工具参考
                          </p>
                        </div>
                      </div>
                      <p className="mt-2.5 text-[10px] text-[var(--text-tertiary)] leading-relaxed">
                        核心开源依赖与字体：Electron · React · Vite · Tailwind CSS · LightningCSS · Lucide Icons · JSZip · pako · crypto-js · Rust (windows-sys / serde / serde_json) · MiSans · Noto Sans SC · JetBrains Mono · Smiley Sans · PangMenZhengDao
                      </p>
                    </div>

                    {/* 爱发电与多渠道赞助者名录（实时同步 + 微信/手动赞赏热合并） */}
                    <div data-testid="afdian-sponsors-section" className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center space-x-1.5">
                          <Heart className="w-3 h-3 text-rose-500" />
                          <span>{t('settings.sponsorsList', '赞助者名录')}</span>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                              sponsorFeed?.status === 'live'
                                ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                                : 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] border-[var(--border-hairline)]'
                            }`}
                          >
                            {sponsorFeed?.status === 'live'
                              ? (() => {
                                  const afdCount = sponsorFeed.counts?.afdian ?? sponsorFeed.sponsors.filter((s) => (s.channel || 'afdian') === 'afdian').length;
                                  const manCount = sponsorFeed.counts?.manual ?? sponsorFeed.sponsors.filter((s) => s.channel && s.channel !== 'afdian').length;
                                  if (afdCount > 0 && manCount > 0) return `多渠道同步 · ${sponsorFeed.totalCount} 位`;
                                  if (manCount > 0) return `社区赞赏 · ${sponsorFeed.totalCount} 位`;
                                  return `爱发电同步 · ${sponsorFeed.totalCount} 位`;
                                })()
                                : '爱发电支持'}
                          </span>
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              openExternal(
                                sponsorFeed?.creatorUrl || 'https://afdian.com',
                                '前往爱发电赞助'
                              )
                            }
                            className="af-press h-6 px-2.5 rounded-full bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/25 text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>前往爱发电</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      {sponsorFeed?.sponsors?.length > 0 ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(showAllSponsors ? sponsorFeed.sponsors : sponsorFeed.sponsors.slice(0, 12)).map((sp) => {
                              const channel = sp.channel || 'afdian';
                              const avatarTone =
                                channel === 'wechat'
                                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                                  : channel === 'alipay'
                                    ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25'
                                    : channel === 'manual'
                                      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25'
                                      : 'bg-rose-500/12 text-rose-500 border-rose-500/25';
                              const channelBadge =
                                channel === 'wechat'
                                  ? { label: '微信', cls: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25' }
                                  : channel === 'alipay'
                                    ? { label: '支付宝', cls: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25' }
                                    : channel === 'manual'
                                      ? { label: '致谢', cls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25' }
                                      : null;
                              const defaultPlan =
                                channel === 'wechat'
                                  ? '微信赞赏'
                                  : channel === 'alipay'
                                    ? '支付宝赞赏'
                                    : channel === 'manual'
                                      ? '赞赏支持'
                                      : '发电支持';
                              return (
                                <div
                                  key={sp.id}
                                  className="p-2 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] flex items-center justify-between gap-2 min-w-0"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <SponsorAvatar
                                      name={sp.name}
                                      avatar={sp.avatar}
                                      avatarTone={avatarTone}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1 min-w-0">
                                        <span className="text-[11.5px] font-semibold text-[var(--text-primary)] truncate">
                                          {sp.name}
                                        </span>
                                        {channelBadge && (
                                          <span className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-full border shrink-0 ${channelBadge.cls}`}>
                                            {channelBadge.label}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[10px] text-[var(--text-tertiary)] truncate">
                                        {sp.planName || defaultPlan}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                                    {sp.sponsorCount > 1 ? `x${sp.sponsorCount}` : ''}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          {sponsorFeed.sponsors.length > 12 && (
                            <div className="flex justify-center pt-0.5">
                              <button
                                type="button"
                                onClick={() => setShowAllSponsors((prev) => !prev)}
                                className="af-press h-6 px-3 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                {showAllSponsors
                                  ? '收起部分名单'
                                  : `展开全部 ${sponsorFeed.sponsors.length} 位`}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="px-3.5 py-3 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/60 border border-dashed border-[var(--border-hairline)] flex items-center justify-between gap-3 flex-wrap text-left">
                          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                            爱发电赞助同步通道已就绪，支持实时回调更新与本地省流缓存。服务上线并产生赞助记录后，支持者头像与支持方案将自动展示在此。
                          </p>
                        </div>
                      )}

                      <p
                        data-testid="sponsors-thank-you"
                        className="pt-1.5 text-center text-[11px] text-[var(--text-tertiary)] flex items-center justify-center gap-1.5"
                      >
                        <span>感谢每一份支持，OpenFlux Hub 因你们而更好</span>
                        <Heart className="w-3 h-3 text-rose-500 fill-rose-500/80 shrink-0" />
                      </p>
                    </div>
                  </div>

                  {/* 左下新增：开放外设生态与扩展体系卡片（填补与右栏之间的高度差，平衡双栏视觉） */}
                  {!isLg3 && (
                    <div
                      data-testid="about-ecosystem-card"
                      className="p-5 af-lg-card rounded-[var(--radius-card)] af-squircle flex flex-col space-y-3 theme-component-layer"
                    >
                      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                        <div className="flex items-center space-x-2">
                          <Layers className="w-4 h-4 text-[var(--accent-color)]" />
                          <h4 className="text-sm font-semibold text-[var(--text-primary)]">开放外设生态与扩展体系</h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveSection('extensions')}
                          className="af-press h-6 px-2.5 rounded-full bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-color)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>前往扩展中心</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] space-y-0.5">
                          <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">磁轴与客制化键盘</div>
                          <p className="text-[10.5px] text-[var(--text-tertiary)] leading-snug">触发行程、快速重置 (RT)、高级键与板载配置统一调校</p>
                        </div>
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] space-y-0.5">
                          <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">无线鼠标与外设底座</div>
                          <p className="text-[10.5px] text-[var(--text-tertiary)] leading-snug">DPI 档位、传感器校准、回报率与底座灯效联动管理</p>
                        </div>
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] space-y-0.5">
                          <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">模块化社区扩展 (.afext)</div>
                          <p className="text-[10.5px] text-[var(--text-tertiary)] leading-snug">不同协议物理隔离、按需安装热加载，零侵入核心底座</p>
                        </div>
                        <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/75 border border-[var(--border-hairline)] space-y-0.5">
                          <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">跨设备功能插件</div>
                          <p className="text-[10.5px] text-[var(--text-tertiary)] leading-snug">自动切板载、GIF 灯效与多设备 3D 神光同步按需启用</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap pt-1 text-[10px] font-medium text-[var(--text-tertiary)]">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">MIT 开源底座</span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">零私钥防逆向</span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-hairline)]">严禁固件刷写</span>
                      </div>
                    </div>
                  )}
                  </div>

                  {/* 右列：检查更新卡 + 开发者与联系卡 */}
                  <div className={isLg3 ? 'contents' : 'lg:col-span-5 flex flex-col gap-4 min-w-0'}>
                  {/* 右上：检查更新卡 */}
                  <div
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={
                      isLg3
                        ? 'p-4 lg3-inset-card flex flex-col justify-between theme-component-layer'
                        : 'p-4.5 af-lg-card rounded-[var(--radius-card)] af-squircle af-hover-card flex flex-col justify-between theme-component-layer'
                    }
                  >
                    <div className="space-y-2.5">
                      {/* 卡片顶栏：图标标题与状态徽标 */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className={`w-8 h-8 rounded-[var(--radius-control)] shrink-0 flex items-center justify-center ${updateChannel === 'beta' ? 'bg-rose-500/10 text-rose-500' : 'bg-[var(--accent-soft)] text-[var(--accent-color)]'}`}>
                            <RefreshCw className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-[var(--text-primary)] leading-tight">{t('settings.checkUpdateCard', '检查更新')}</h4>
                            <p className="text-[11px] text-[var(--text-tertiary)] truncate">{t('settings.getLatestLog', '获取驱动客户端最新版本与更新日志')}</p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1.5 shrink-0">
                          {updateChannel === 'beta' ? (
                            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-mono font-semibold whitespace-nowrap select-none bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                              {t('settings.betaRelease', 'Beta 测试版')}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-mono font-semibold whitespace-nowrap select-none bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20">
                              {t('settings.stableRelease', '正式稳定版')}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 当前版本 vs 云端版本对比大卡片 (1:1 对齐图五，文字宽敞居中不挤压) */}
                      <div className="grid grid-cols-2 gap-3 mt-1">
                        <div className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] text-center">
                          <span className="text-[10px] text-[var(--text-secondary)] block whitespace-nowrap">{t('settings.currentRunningVer', '当前运行版本')}</span>
                          <span className="text-sm font-semibold text-[var(--text-primary)] font-mono mt-0.5 block truncate">
                            {updateChannel === 'beta'
                              ? (updaterService.isCurrentVersionBeta() ? updaterService.getCurrentAppVersion() : `v${updaterService.getCurrentAppVersion()}`)
                              : `v${updaterService.getCurrentAppVersion()}`
                            }
                          </span>
                          <span className="text-[10px] text-[var(--text-tertiary)] font-mono block mt-0.5 whitespace-nowrap">
                            {t('settings.buildCode', '构建码: ')}{updaterService.getCurrentAppBuildTimeCode()}
                          </span>
                        </div>
                        <div className="p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)] text-center">
                          <span className="text-[10px] text-[var(--text-secondary)] block whitespace-nowrap">{t('settings.latestCloudVer', '云端最新版本')}</span>
                          <span className="text-sm font-semibold text-emerald-500 font-mono mt-0.5 block truncate">
                            {updateChannel === 'beta'
                              ? (appCheckResult?.cloudAppVersion || 'beta0.26.10.23')
                              : (appCheckResult?.cloudAppVersion ? `v${appCheckResult.cloudAppVersion.replace(/^v/i, '')}` : `v${updaterService.getCurrentAppVersion()}`)
                            }
                          </span>
                          <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-mono block mt-0.5">
                            {t('settings.buildCode', '构建码: ')}{updateChannel === 'beta'
                              ? (appCheckResult?.cloudAppBuildTimeCode || '26.10.23')
                              : (appCheckResult?.cloudAppBuildTimeCode || '26.10.22')
                            }
                          </span>
                        </div>
                      </div>

                      {/* 渠道标签栏 (对齐图三与图四) */}
                      <div className="flex items-center justify-center space-x-2 pt-0.5">
                        {updateChannel === 'beta' ? (
                          <>
                            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-semibold bg-rose-500 text-white">
                              {t('settings.betaRelease', 'Beta 测试版')}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/25">
                              {t('settings.betaExperience', '抢先体验通道')}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-semibold bg-[var(--accent-color)] text-[var(--accent-text)]">
                              {t('settings.stableRelease', '正式稳定版')}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-semibold bg-[var(--surface-card)] text-[var(--text-tertiary)] border border-[var(--border-hairline)]">
                              {t('settings.portableBuild', '开源免安装构建')}
                            </span>
                          </>
                        )}
                      </div>

                      {/* 可滚动翻页更新记录子窗口 (严格按渠道隔离：正式版只展示正式版，Beta只展示Beta) */}
                      {(() => {
                        const curChangelog = activeChangelogList[changelogPageIndex] || activeChangelogList[0];
                        return (
                          <div className="bg-[var(--surface-card)]/90 border border-[var(--border-hairline)] rounded-[var(--radius-subcard)] p-2.5 flex flex-col">
                            {/* 子窗口顶栏：标题 + 左右翻页控制器 */}
                            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)]">
                              <div className="flex items-center space-x-1.5 min-w-0">
                                <History className={`w-3.5 h-3.5 shrink-0 ${updateChannel === 'beta' ? 'text-rose-500' : 'text-[var(--accent-color)]'}`} />
                                <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                                  {updateChannel === 'beta' ? t('settings.betaChangelog', 'Beta测试版更新记录') : t('settings.versionChangelog', '版本更新记录')}
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-semibold border whitespace-nowrap shrink-0 ${curChangelog.tagColor}`}>
                                  {curChangelog.version}
                                </span>
                              </div>

                              {/* 左右翻页 */}
                              <div className="flex items-center space-x-1">
                                <span className="text-[10px] text-[var(--text-tertiary)] font-mono mr-1">
                                  {Math.min(changelogPageIndex + 1, activeChangelogList.length)}/{activeChangelogList.length}
                                </span>
                                <button
                                  type="button"
                                  disabled={changelogPageIndex === 0}
                                  onClick={() => setChangelogPageIndex(prev => Math.max(0, prev - 1))}
                                  className="p-0.5 rounded-[var(--radius-control)] hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)] disabled:opacity-25 disabled:cursor-not-allowed transition-[background-color,opacity] cursor-pointer"
                                  title={t('settings.prevVersion', '上一版本')}
                                >
                                  <ChevronLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={changelogPageIndex >= activeChangelogList.length - 1}
                                  onClick={() => setChangelogPageIndex(prev => Math.min(activeChangelogList.length - 1, prev + 1))}
                                  className="p-0.5 rounded-[var(--radius-control)] hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)] disabled:opacity-25 disabled:cursor-not-allowed transition-[background-color,opacity] cursor-pointer"
                                  title={t('settings.nextVersion', '下一版本')}
                                >
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* 快速版本切换小标签 (严格仅展示当前渠道专属版本) */}
                            <div className="flex items-center space-x-1.5 py-1.5 overflow-x-auto no-scrollbar">
                              {activeChangelogList.map((item, idx) => (
                                <button
                                  key={item.version}
                                  type="button"
                                  onClick={() => setChangelogPageIndex(idx)}
                                  className={`px-2 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-mono transition-[background-color,color] cursor-pointer shrink-0 ${
                                    changelogPageIndex === idx
                                      ? (updateChannel === 'beta' ? 'bg-rose-500 text-white font-semibold' : 'bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold')
                                      : 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)]'
                                  }`}
                                >
                                  {item.version} {item.isCurrent ? t('settings.latestTag', '(最新)') : ''}
                                </button>
                              ))}
                            </div>

                            {/* 核心内容区：适中高度 h-28 (112px)，饱满填充空间，鼠标滚轮可自如滑动 */}
                            <div 
                              className="h-28 overflow-y-auto pr-1 space-y-1 text-xs text-[var(--text-secondary)] custom-scrollbar"
                              style={{ scrollbarWidth: 'thin' }}
                            >
                              <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)] font-mono">
                                <span className="whitespace-nowrap">{t('settings.releaseDate', '发布日期：')}{curChangelog.date}</span>
                                <span className={`px-1.5 py-0.2 rounded font-bold border whitespace-nowrap shrink-0 ${curChangelog.tagColor}`}>
                                  {CHANGELOG_TAG_KEY_MAP[curChangelog.tag] ? t(CHANGELOG_TAG_KEY_MAP[curChangelog.tag], curChangelog.tag) : curChangelog.tag}
                                </span>
                              </div>

                              <div className="text-[10.5px] text-[var(--text-primary)] font-medium leading-relaxed bg-[var(--surface-card)]/70 p-1.5 rounded-[var(--radius-control)] border border-[var(--border-hairline)] flex items-start gap-1.5">
                                <Lightbulb className="w-3.5 h-3.5 shrink-0 text-[var(--accent-color)] mt-0.5" />
                                <span>{curChangelog.summary}</span>
                              </div>

                              {updateChannel === 'beta' && (
                                <div className="p-1.5 rounded-[var(--radius-control)] bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-600 dark:text-rose-400 leading-tight flex items-start space-x-1.5">
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                                  <span className="leading-relaxed">
                                    <strong>{t('settings.betaDisclaimerBannerTitle', '测试版免责须知：')}</strong>{t('settings.betaDisclaimerBannerBody', 'Beta 版包含前沿实验特性与同步协议，可能存在未知 Bug 或配置重置，测试版风险需自行承担，产生软件故障或设备损坏均与开发者无关。')}
                                  </span>
                                </div>
                              )}

                              {curChangelog.sections.map((sec, sIdx) => (
                                <div key={sIdx} className="space-y-0.5">
                                  <div className={`text-[10px] font-semibold ${sec.color} flex items-center space-x-1.5`}>
                                    <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                                    <span>{CHANGELOG_CAT_KEY_MAP[sec.category] ? t(CHANGELOG_CAT_KEY_MAP[sec.category], sec.category) : sec.category}</span>
                                  </div>
                                  <ul className="space-y-0.5 pl-1.5">
                                    {sec.items.map((it, iIdx) => (
                                      <li key={iIdx} className="text-[10px] leading-tight flex items-start space-x-1 text-[var(--text-secondary)]">
                                        <span className="text-[var(--text-tertiary)] select-none mt-0.5">•</span>
                                        <span>{it}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="space-y-1.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveSection('updates')}
                        className="af-press w-full py-2 bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] font-semibold text-xs rounded-[var(--radius-control)] transition-[background-color,scale] cursor-pointer flex items-center justify-center space-x-1.5"
                      >
                        <DownloadCloud className="w-3.5 h-3.5" />
                        <span>{t('settings.goToUpdateCenter', '前往软件与适配库更新中心')}</span>
                      </button>

                      <div className="flex items-center justify-between text-xs px-1">
                        <button
                          type="button"
                          onClick={() => {
                            setChangelogPageIndex(0);
                            addToast({
                              message: t('settings.toastLocatedChangelog', {
                                channel: updateChannel === 'beta' ? t('settings.betaRelease', 'Beta 测试版') : t('settings.stableRelease', '正式稳定版'),
                              }),
                              type: 'info',
                              duration: 2500
                            });
                          }}
                          className="text-[var(--text-secondary)] hover:text-[var(--accent-color)] transition-colors flex items-center space-x-1 cursor-pointer text-[10px]"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t('settings.locateCurrentLog', '定位当前更新日志')}</span>
                        </button>

                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => openExternal(CNB_RELEASES_PAGE, 'CNB Releases')}
                            className="text-[var(--text-secondary)] hover:text-[var(--accent-color)] transition-colors flex items-center space-x-1 cursor-pointer text-[10px]"
                          >
                            <span>{t('settings.openReleasePage', '打开发布页')} (CNB)</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openExternal(GITHUB_RELEASES_PAGE, 'GitHub Releases')}
                            className="text-[var(--text-secondary)] hover:text-[var(--accent-color)] transition-colors flex items-center space-x-1 cursor-pointer text-[10px]"
                          >
                            <span>GitHub Releases</span>
                            <GithubIcon className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* 右下：开发者与联系卡 */}
                  <div
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`p-5 ${isLg3 ? 'lg3-inset-card' : 'af-lg-card rounded-[var(--radius-card)] af-squircle'} flex flex-col justify-between space-y-3.5 theme-component-layer`}
                  >
                    <div>
                      <div className={`flex items-center space-x-2 ${isLg3 ? 'pb-1' : 'border-b border-[var(--border-hairline)] pb-2.5'}`}>
                        <UserCheck className="w-4 h-4 text-[var(--accent-color)]" />
                        <h4 className="text-sm font-semibold text-[var(--text-primary)]">{t('settings.devAndContact', '开发者与联系')}</h4>
                      </div>

                      {/* 核心开发者名片 (乐禾泽 Kutaze) */}
                      <div className="flex items-center space-x-3.5 mt-3 p-3 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 border border-[var(--border-hairline)]">
                        <img 
                          src={kutazeAvatar} 
                          alt={t('settings.authorDisplayName', '乐禾泽')} 
                          className="w-12 h-12 rounded-full border border-[var(--accent-color)]/30 object-cover shrink-0" 
                        />
                        <div className="min-w-0">
                          <div className="flex items-center space-x-1.5">
                            <h5 className="text-sm font-semibold text-[var(--text-primary)] truncate">{t('settings.authorDisplayName', '乐禾泽')}</h5>
                            <span className="text-[10px] font-mono font-semibold text-[var(--text-secondary)]">@Kutaze</span>
                          </div>
                          <p className="text-[10px] text-[var(--accent-color)] font-medium">{t('settings.authorTitle', 'OpenFlux Hub 独立核心作者')}</p>
                          <p className="text-[10px] text-[var(--text-tertiary)] truncate mt-0.5">
                            Indie maker & digital tinkerer.
                          </p>
                        </div>
                      </div>

                      {/* 联系通道列表 */}
                      <div className="space-y-1.5 mt-3">
                        <button
                          type="button"
                          data-testid="about-official-website"
                          onClick={() => openExternal('https://openflux.work', t('settings.officialWebsite', '官方网站'))}
                          className="w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)]/60 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <Globe className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.officialWebsite', '官方网站')}</span>
                              <span className="text-[11px] font-medium text-[var(--text-primary)] font-mono truncate block">openflux.work</span>
                            </div>
                          </div>
                          <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-sky-500 shrink-0 ml-1 transition-colors" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openExternal('mailto:time3207486260@outlook.com', t('settings.contactEmail', '联系邮箱'))}
                          className="w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)]/60 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <Mail className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.contactEmail', '联系邮箱')}</span>
                              <span className="text-[11px] font-medium text-[var(--text-primary)] font-mono truncate block">time3207486260@outlook.com</span>
                            </div>
                          </div>
                          <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-[var(--accent-color)] shrink-0 ml-1 transition-colors" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openExternal('https://github.com/OpenFlux-Hub', t('settings.extLabelGithubRepo', 'GitHub 仓库'))}
                          className="w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)]/60 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <GithubIcon className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.openSourceRepoGithub', '开源仓库 (GitHub)')}</span>
                              <span className="text-[11px] font-medium text-[var(--text-primary)] font-mono truncate block">github.com/OpenFlux-Hub</span>
                            </div>
                          </div>
                          <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-[var(--accent-color)] shrink-0 ml-1 transition-colors" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openExternal('https://sparklinkplayjoy.github.io/keyboard-docs/', t('settings.extLabelSdkDocs', '星闪 SDK 标准文档'))}
                          className="w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)]/60 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.nearlinkSdkDoc', '星闪标准 SDK 规范文档')}</span>
                              <span className="text-[11px] font-medium text-[var(--text-primary)] font-mono truncate block">sparklinkplayjoy.github.io/keyboard-docs</span>
                            </div>
                          </div>
                          <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-emerald-500 shrink-0 ml-1 transition-colors" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openExternal('https://space.bilibili.com/406295653?spm_id_from=333.1007.0.0', t('settings.bilibili', '哔哩哔哩 (Bilibili)'))}
                          className="w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)]/60 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <BilibiliIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.bilibili', '哔哩哔哩 (Bilibili)')}</span>
                              <span className="text-[11px] font-medium text-[var(--text-primary)] truncate block">{t('settings.bilibiliAccount', '乐禾泽 (空间: 406295653)')}</span>
                            </div>
                          </div>
                          <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-[var(--accent-color)] shrink-0 ml-1 transition-colors" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openExternal('https://v.douyin.com/vKwJ6o6jas0/', t('settings.douyin', '抖音主页'))}
                          className="w-full px-2.5 py-1.5 rounded-[var(--radius-control)] bg-[var(--surface-card)]/60 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <Smartphone className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] text-[var(--text-tertiary)] block">{t('settings.douyin', '抖音主页')}</span>
                              <span className="text-[11px] font-medium text-[var(--text-primary)] truncate block">{t('settings.douyinAccount', '乐禾泽 (短视频动态)')}</span>
                            </div>
                          </div>
                          <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-[var(--accent-color)] shrink-0 ml-1 transition-colors" />
                        </button>
                      </div>
                    </div>

                    {/* 最底部规格摘要 */}
                    <div className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/60 border border-[var(--border-hairline)] text-[10px] text-[var(--text-tertiary)] space-y-1 font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--accent-color)] font-semibold">&lt;/&gt; OpenFlux Hub</span>
                        <span>MIT License</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>WebHID / SDK v1</span>
                        <span>Windows 10 / 11</span>
                      </div>
                    </div>

                  </div>

                  {/* 右下新增：独立「代码与方案贡献者」卡片（核心成员 + GitHub PR 实时头像墙） */}
                  <div
                    data-testid="about-contributors-card"
                    data-lg3-surface={isLg3 ? 'inset' : undefined}
                    className={`p-5 ${isLg3 ? 'lg3-inset-card' : 'af-lg-card rounded-[var(--radius-card)] af-squircle'} flex flex-col space-y-3.5 theme-component-layer`}
                  >
                    <div className={`flex items-center justify-between gap-2 ${isLg3 ? 'pb-1' : 'border-b border-[var(--border-hairline)] pb-2.5'}`}>
                      <div className="flex items-center space-x-2 min-w-0">
                        <Users className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
                        <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">代码与方案贡献者</h4>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          title={
                            contributorsFeed?.repoCount > 0
                              ? `已聚合 OpenFlux-Hub 下 ${contributorsFeed.repoCount} 个公开仓库`
                              : undefined
                          }
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                            contributorsFeed?.status === 'live' && contributorsFeed.totalCount > 0
                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                              : contributorsFeed?.status === 'cached' && contributorsFeed.totalCount > 0
                                ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25'
                                : 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {contributorsFeed?.status === 'live' && contributorsFeed.totalCount > 0
                            ? `组织同步 · ${contributorsFeed.totalCount} 位`
                            : contributorsFeed?.status === 'cached' && contributorsFeed.totalCount > 0
                              ? `本地缓存 · ${contributorsFeed.totalCount} 位`
                              : '核心维护'}
                        </span>
                      </div>
                    </div>

                    {/* 核心作者与维护者 */}
                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-semibold text-[var(--text-secondary)] block">
                        核心作者与维护者
                      </span>
                      <div
                        onClick={() => openExternal('https://github.com/onekuta', `${t('settings.authorDisplayName', '乐禾泽')} (Kutaze · @onekuta)`)}
                        className="p-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex flex-col gap-1.5 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <img
                              src={kutazeAvatar}
                              alt={t('settings.authorDisplayName', '乐禾泽')}
                              className="w-8 h-8 rounded-full border border-[var(--accent-color)]/40 object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center space-x-1.5">
                                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{t('settings.authorDisplayName', '乐禾泽')}</span>
                                <span className="text-[10.5px] font-medium text-[var(--text-secondary)] shrink-0">Kutaze</span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded-[var(--radius-pill)] bg-[var(--accent-color)] text-[var(--accent-text)] font-semibold shrink-0">{t('settings.authorBadge', '作者')}</span>
                              </div>
                              <p className="text-[10px] text-[var(--text-tertiary)] font-mono truncate">@onekuta</p>
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-[var(--accent-color)] shrink-0 transition-colors" />
                        </div>
                        <p className="text-[10px] text-[var(--text-secondary)] leading-snug">
                          OpenFlux Hub 核心架构、交互设计与多设备扩展底座维护
                        </p>
                      </div>
                    </div>

                    {/* GitHub 组织全仓库 PR / 代码贡献者 */}
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center space-x-1">
                          <Code className="w-3 h-3 text-[var(--accent-color)]" />
                          <span>GitHub 组织代码贡献者</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => openExternal(GITHUB_ORG_PAGE_URL, 'OpenFlux-Hub 组织仓库')}
                          className="af-press h-6 px-2.5 rounded-full bg-[var(--surface-card)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent-color)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>组织仓库</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      {contributorsFeed?.contributors?.length > 0 ? (
                        contributorsFeed.contributors.length <= 6 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {contributorsFeed.contributors.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => openExternal(c.htmlUrl, `@${c.login}`)}
                                title={
                                  c.repoCount > 0
                                    ? `@${c.login} · ${c.contributions} 次提交 · ${c.repoCount} 仓`
                                    : `@${c.login} · ${c.contributions} 次提交`
                                }
                                className="af-press p-2 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/80 hover:bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-left cursor-pointer group min-w-0"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <ContributorAvatar login={c.login} avatarUrl={c.avatarUrl} sizeClass="w-7 h-7" />
                                  <div className="min-w-0">
                                    <span className="text-[11px] font-semibold text-[var(--text-primary)] block truncate">@{c.login}</span>
                                    <span className="text-[9.5px] font-mono text-[var(--text-tertiary)] block truncate">
                                      {c.repoCount > 0 ? `${c.contributions} 次提交 · ${c.repoCount} 仓` : `${c.contributions} 次提交`}
                                    </span>
                                  </div>
                                </div>
                                <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)] group-hover:text-[var(--accent-color)] shrink-0" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-2">
                              {(showAllContributors
                                ? contributorsFeed.contributors
                                : contributorsFeed.contributors.slice(0, 24)
                              ).map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => openExternal(c.htmlUrl, `@${c.login}`)}
                                  title={
                                    c.repoCount > 0
                                      ? `@${c.login} · ${c.contributions} 次提交 · ${c.repoCount} 仓`
                                      : `@${c.login} · ${c.contributions} 次提交`
                                  }
                                  className="rounded-full p-0.5 border border-transparent hover:border-[var(--accent-color)] transition-transform hover:scale-110 cursor-pointer"
                                >
                                  <ContributorAvatar login={c.login} avatarUrl={c.avatarUrl} sizeClass="w-8 h-8" />
                                </button>
                              ))}
                            </div>
                            {contributorsFeed.contributors.length > 24 && (
                              <div className="flex justify-center pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => setShowAllContributors((prev) => !prev)}
                                  className="af-press h-6 px-3 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                                >
                                  {showAllContributors
                                    ? '收起部分头像'
                                    : `展开全部 ${contributorsFeed.contributors.length} 位`}
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      ) : (
                        <div className="px-3 py-2.5 rounded-[var(--radius-subcard)] bg-[var(--surface-card)]/60 border border-dashed border-[var(--border-hairline)] flex flex-col gap-2">
                          <p className="text-[10.5px] text-[var(--text-secondary)] leading-relaxed">
                            {contributorsFeed?.status === 'rate_limited'
                              ? '当前同步接口暂时受限，稍后重新进入本页将自动静默同步；离线时会自动保留本地缓存。'
                              : '来自 OpenFlux-Hub 组织下全部公开仓库（主程序、扩展市场与各驱动插件）的 PR 贡献者头像将自动聚合去重并本地缓存。'}
                          </p>
                          <div>
                            <button
                              type="button"
                              onClick={() => openExternal(GITHUB_PULLS_PAGE_URL, 'OpenFlux Hub Pull Requests')}
                              className="af-press h-6 px-2.5 rounded-full bg-[var(--accent-soft)] hover:bg-[var(--accent-color)] text-[var(--accent-color)] hover:text-[var(--accent-text)] border border-[var(--accent-color)]/25 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <span>提交 PR 参与共建</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  </div>
                </div>

                {/* 5. 常见问题解答 (1:1 学习截图常见问题解答折叠卡片) */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`p-5 ${isLg3 ? 'lg3-inset-card' : 'af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-3 theme-component-layer`}
                >
                  <div className={`flex items-center space-x-2 ${isLg3 ? 'pb-1' : 'border-b border-[var(--border-hairline)] pb-2.5'}`}>
                    <HelpCircle className="w-4 h-4 text-[var(--accent-color)]" />
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">{t('settings.faqTitle', '常见问题解答')}</h4>
                  </div>

                  <div className="space-y-2 pt-1">
                    {getFaqItems(t).map((faq, idx) => {
                      const isExpanded = expandedFaq === idx;
                      return (
                        <div 
                          key={idx}
                          className="rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-card)]/60 overflow-hidden transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedFaq(isExpanded ? null : idx)}
                            className="w-full px-4 py-3 text-left flex items-center justify-between transition-colors hover:bg-[var(--surface-card)] cursor-pointer"
                          >
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {faq.q}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[var(--accent-color)] shrink-0 ml-2" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[var(--text-tertiary)] shrink-0 ml-2" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="px-4 pb-3.5 pt-1.5 text-[11.5px] text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)]/40 whitespace-pre-line">
                              {faq.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6. 开源声明 (1:1 学习截图开源声明与组件库明细) */}
                <div
                  data-lg3-surface={isLg3 ? 'inset' : undefined}
                  className={`p-5 ${isLg3 ? 'lg3-inset-card' : 'af-lg-card rounded-[var(--radius-card)] af-squircle'} space-y-4 theme-component-layer`}
                >
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${isLg3 ? 'pb-1' : 'border-b border-[var(--border-hairline)] pb-3'}`}>
                    <div className="flex items-center space-x-2">
                      <Scale className="w-4 h-4 text-[var(--accent-color)]" />
                      <h4 className="text-sm font-semibold text-[var(--text-primary)]">{t('settings.openSourceNotice', '开源声明')}</h4>
                    </div>

                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent-color)] border border-[var(--accent-color)]/20">
                        {t('settings.mitSelf', 'OpenFlux Hub 自身以 MIT 协议授权')}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                        {t('settings.totalComponents', '共 48 个组件')}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {t('about.licenseSummary', 'OpenFlux Hub 以 MIT 协议开源。本软件的发行版本包含下列开源组件，各自按其原始许可证条款分发；完整许可证正文与版权声明见对应项目仓库。')}
                  </p>

                  {/* 分类折叠组件列表 */}
                  <div className="space-y-2.5">
                    {getLicenseGroups(t).map((group, gIdx) => {
                      const isGroupExpanded = !!expandedLicenseGroups[gIdx];
                      return (
                        <div 
                          key={gIdx}
                          className="rounded-[var(--radius-subcard)] border border-[var(--border-hairline)] bg-[var(--surface-card)]/50 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedLicenseGroups(prev => ({
                                ...prev,
                                [gIdx]: !prev[gIdx]
                              }));
                            }}
                            className="w-full px-4 py-2.5 flex items-center justify-between bg-[var(--surface-card)]/70 hover:bg-[var(--surface-card)] transition-colors cursor-pointer text-left"
                          >
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {group.category}
                            </span>
                            <div className="flex items-center space-x-2">
                              <span className="text-[10.5px] font-mono text-[var(--text-tertiary)]">
                                {group.items.length}
                              </span>
                              {isGroupExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                              )}
                            </div>
                          </button>

                          {isGroupExpanded && (
                            <div className="p-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)]/30">
                              {group.items.map((pkg, pIdx) => (
                                <div 
                                  key={pIdx}
                                  className="p-2 rounded-[var(--radius-control)] bg-[var(--surface-card)]/70 border border-[var(--border-hairline)] flex items-center justify-between text-[11px]"
                                >
                                  <div className="min-w-0 pr-1">
                                    <span className="font-mono font-medium text-[var(--text-primary)] truncate block">
                                      {pkg.name}
                                    </span>
                                    <span className="text-[10px] text-[var(--text-tertiary)] font-mono">
                                      {pkg.version}
                                    </span>
                                  </div>
                                  <span className="text-[9.5px] px-1.5 py-0.2 rounded-[var(--radius-control)] bg-[var(--accent-soft)] text-[var(--accent-color)] font-mono font-semibold shrink-0 border border-[var(--accent-color)]/20">
                                    {pkg.license}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 声明黄色/琥珀色提示框 */}
                  <div className="p-3 rounded-[var(--radius-subcard)] bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
                    {t('about.trademarkNotice', '本项目为个人与社区独立开源项目，仅基于公开协议与技术文档进行学习与研究，与任何外设品牌厂商及其官方驱动均无任何隶属、合作或授权关系；所有涉及的品牌商标、外设硬件及芯片固件均归各自所有权人并独立维护。本软件仅支持已适配协议或已安装对应社区扩展包的外设硬件。')}
                  </div>

                  {/* 底部右侧查看源码按钮 */}
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => openExternal('https://github.com/OpenFlux-Hub', t('settings.extLabelGithubRepo', 'GitHub 开源仓库'))}
                      className="af-press px-4 py-2 rounded-[var(--radius-control)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] flex items-center space-x-1.5 cursor-pointer transition-[background-color,scale]"
                    >
                      <GithubIcon className="w-3.5 h-3.5" />
                      <span>{t('about.viewSourceCode', '查看本项目源码 (GitHub)')}</span>
                      <ExternalLink className="w-3 h-3 text-[var(--text-tertiary)]" />
                    </button>
                  </div>
                </div>

              </div>
            )}

          </main>
        </div>
    </>
  );

  return (
    <>
      {isPage ? (
        <div
          data-testid="global-settings-page"
          data-presentation="page"
          aria-label={t('settings.globalParams', '系统全局参数')}
          className={`flex-1 min-h-0 w-full flex flex-col overflow-hidden af-page-crossfade ${
            isLg3 ? 'lg3-shell lg3-aurora-shell' : ''
          }`}
        >
          {settingsContent}
        </div>
      ) : (
        <Modal
          open={isOpen}
          onClose={handleSafeClose}
          hideHeader
          size="full"
          ariaLabel={t('settings.globalParams', '系统全局参数')}
          closeOnOverlay={!showBetaWarningModal && !showBetaExitTipModal && !showFeedbackDevicePicker}
          className={`!w-[1140px] !max-w-[94vw] !h-[min(86vh,780px)] rounded-[var(--radius-modal)] ${
            isLg3 ? 'lg3-shell lg3-aurora-shell !rounded-[24px]' : ''
          }`}
          bodyClassName="p-0 flex flex-col overflow-hidden"
        >
          {settingsContent}
        </Modal>
      )}

      {/* 设备反馈挑选弹窗（按物理设备合并重复 HID 接口，默认零选中） */}
      {(() => {
        const kw = feedbackDeviceFilter.trim().toLowerCase();
        const filteredGroups = kw
          ? feedbackProbedGroups.filter(
              (g) =>
                g.productName.toLowerCase().includes(kw) ||
                `${g.vendorIdHex}:${g.productIdHex}`.toLowerCase().includes(kw)
            )
          : feedbackProbedGroups;
        return (
          <Modal
            open={showFeedbackDevicePicker}
            onClose={() => setShowFeedbackDevicePicker(false)}
            size="lg"
            title="选择要反馈的设备"
            subtitle="已按物理设备自动合并重复 HID 接口，默认不勾选；建议只选择出现问题的 1~2 台设备"
            data-testid="feedback-device-picker-modal"
            style={{ zIndex: 80 }}
            footer={
              <div className="w-full flex items-center justify-between gap-3 flex-wrap">
                <span className="text-[11px] text-[var(--text-muted)]">
                  勾选后将随反馈附带所选设备的脱敏接口指纹与虚拟模拟样本
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFeedbackDevicePicker(false)}
                    className="af-press h-8 px-3.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    关闭
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackDevicePicker(false)}
                    className="af-press h-8 px-4 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    确认已选 ({feedbackSelectedGroupKeys.size} 台)
                  </button>
                </div>
              </div>
            }
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2.5 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  {feedbackProbedGroups.length > 4 && (
                    <input
                      type="text"
                      value={feedbackDeviceFilter}
                      onChange={(e) => setFeedbackDeviceFilter(e.target.value)}
                      placeholder="按设备名称或 VID:PID 筛选..."
                      className="flex-1 min-w-0 max-w-xs h-8 px-2.5 text-xs bg-[var(--surface-elevated)] border border-[var(--border-hairline)] rounded-[var(--radius-control)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                    />
                  )}
                  <span className="text-[11px] font-medium px-2 py-1 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] shrink-0">
                    已选 {feedbackSelectedGroupKeys.size} / {feedbackProbedGroups.length} 台
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {feedbackSelectedGroupKeys.size > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFeedbackDevices}
                      className="af-press h-8 px-2.5 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer transition-colors"
                    >
                      清空已选
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={feedbackScanning}
                    onClick={handleScanFeedbackDevices}
                    className="af-press h-8 px-3 rounded-[var(--radius-control)] bg-[var(--surface-elevated)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-color)]/45 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-color)] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${feedbackScanning ? 'animate-spin' : ''}`} />
                    <span>{feedbackScanning ? '扫描中...' : '重新扫描'}</span>
                  </button>
                </div>
              </div>

              {filteredGroups.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)] rounded-[var(--radius-subcard)] border border-dashed border-[var(--border-hairline)] bg-[var(--surface-elevated)]/40">
                  {feedbackProbedGroups.length === 0
                    ? '暂无已扫描设备，请点击右上角「重新扫描」。'
                    : '未匹配到符合筛选条件的设备。'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto custom-scrollbar pr-0.5">
                  {filteredGroups.map((group) => {
                    const selected = feedbackSelectedGroupKeys.has(group.groupKey);
                    const tierCls =
                      group.tier === 'L1'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : group.tier === 'L2'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';
                    return (
                      <button
                        key={group.groupKey}
                        type="button"
                        onClick={() => handleToggleFeedbackGroup(group)}
                        className={`af-press w-full text-left p-3 rounded-[var(--radius-control)] border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          selected
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-color)]/60'
                            : 'bg-[var(--surface-card)] border-[var(--border-hairline)] hover:border-[var(--accent-color)]/35 hover:bg-[var(--surface-elevated)]/60'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                            selected
                              ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-[var(--accent-text)]'
                              : 'bg-[var(--surface-elevated)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Cpu className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {group.productName}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                                {group.vendorIdHex}:{group.productIdHex}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                                {group.interfaceCount} 接口
                              </span>
                              {group.isSystemLike && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                                  系统/I2C
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-[var(--text-muted)]">
                                {getRoleLabel(group.deviceRole || 'primary')}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono font-semibold ${tierCls}`}>
                                {group.tier}
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Modal>
        );
      })()}

      {/* Beta 切换高危警示弹窗 (不可软件内回退、需卸载重装正式版) */}
      {showBetaWarningModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('betaModal.warningTitle', '切换至 Beta 测试更新通道')}
          className="af-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{
            background: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
            backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
            WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
          }}
        >
          <div
            className="af-modal-enter af-lg-panel af-squircle w-full max-w-md bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-rose-500/40 rounded-[var(--radius-panel)] p-6 shadow-2xl space-y-4"
            style={{
              borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              backdropFilter: 'var(--glass-backdrop, none)',
              WebkitBackdropFilter: 'var(--glass-backdrop, none)',
            }}
          >
            
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-[var(--radius-subcard)] bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-rose-600 dark:text-rose-400">
                  {t('betaModal.warningTitle', '切换至 Beta 测试更新通道')}
                </h3>
                <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                  {t('betaModal.warningSub', '请仔细阅读以下前沿测试通道使用与回退规则')}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[var(--radius-subcard)] bg-rose-500/10 border border-rose-500/20 text-xs text-[var(--text-secondary)] space-y-2.5 leading-relaxed">
              <div className="flex items-start space-x-2">
                <span className="text-rose-500 font-bold shrink-0">•</span>
                <p>
                  <strong className="text-[var(--text-primary)]">{t('betaModal.risk1Title', '测试开发版不保证绝对稳定')}：</strong>
                  {t('betaModal.risk1Desc', 'Beta 版包含实验中的最新特性与固件同步协议，可能存在未捕获的 Bug、软件崩溃、配置重置或引起设备运行异常。如您追求日常稳定或有所顾虑，请勿更新此版本；测试版风险需自行承担，若产生软件故障或设备损坏均与开发者无关。')}
                </p>
              </div>
              <div className="flex items-start space-x-2">
                <span className="text-rose-500 font-bold shrink-0">•</span>
                <p>
                  <strong className="text-rose-500 font-bold">{t('betaModal.risk2Title', '无法在软件内一键降级回正式版')}：</strong>
                  <span className="underline font-bold text-rose-500">{t('betaModal.risk2Desc', '升级进入 Beta 渠道后，软件内只能继续跟随接收后续 Beta 版本的递进更新，无法直接在软件内一键无损回退到旧正式版。')}</span>
                </p>
              </div>
              <div className="flex items-start space-x-2">
                <span className="text-rose-500 font-bold shrink-0">•</span>
                <p>
                  <strong className="text-[var(--text-primary)]">{t('betaModal.risk3Title', '如何切换回正式版')}：</strong>
                  {t('betaModal.risk3Desc', '若需要返回正式稳定版，请先完全卸载当前的驱动软件，随后前往官网或 GitHub Releases 重新下载正式版安装包覆盖安装。')}
                </p>
              </div>
            </div>

            {/* 勾选框：同意测试版风险 */}
            <label className="flex items-start space-x-2.5 px-1 py-1 cursor-pointer select-none group">
              <input
                type="checkbox"
                checked={betaAgreementChecked}
                onChange={(e) => setBetaAgreementChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-rose-400/50 text-rose-600 focus:ring-rose-500/20 cursor-pointer accent-rose-600 shrink-0 transition-colors"
              />
              <span className="text-xs text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] font-medium leading-relaxed transition-colors">
                {t('betaModal.agreeDisclaimer', '我已阅读上述测试须知，同意自行承担Beta版本可能带来的异常风险')}
              </span>
            </label>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowBetaWarningModal(false);
                  setBetaAgreementChecked(false);
                }}
                className="af-press px-4 py-2 rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)] text-xs font-semibold text-[var(--text-secondary)] transition-colors cursor-pointer"
              >
                {t('betaModal.cancelBtn', '保持当前正式版')}
              </button>
              <button
                type="button"
                disabled={!betaAgreementChecked}
                onClick={() => {
                  if (!betaAgreementChecked) return;
                  updaterService.setUpdateChannel('beta');
                  setUpdateChannel('beta');
                  setChangelogPageIndex(0);
                  setShowBetaWarningModal(false);
                  setBetaAgreementChecked(false);
                  addToast({
                    message: t('betaModal.switchedToBeta', '已切换至 Beta 测试更新通道！正在查询云端测试版...'),
                    type: 'warning',
                    duration: 3000,
                  });
                  setTimeout(() => {
                    handleCheckAndUpdateApp();
                  }, 200);
                }}
                className={`af-press px-4 py-2 rounded-[var(--radius-control)] text-white text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
                  betaAgreementChecked
                    ? 'bg-red-600 hover:bg-red-700 active:bg-red-800 cursor-pointer'
                    : 'bg-red-600/40 text-white/50 cursor-not-allowed opacity-60'
                }`}
              >
                <span>{t('betaModal.confirmBtn', '我确认进入 beta 测试版')}</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Beta 切回正式版指引弹窗 */}
      {showBetaExitTipModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('betaModal.betaTipTitle', '如何退回正式稳定版？')}
          className="af-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{
            background: 'var(--comp-modal-backdrop-bg, rgba(0, 0, 0, 0.55))',
            backdropFilter: 'var(--comp-modal-backdrop-filter, none)',
            WebkitBackdropFilter: 'var(--comp-modal-backdrop-filter, none)',
          }}
        >
          <div
            className="af-modal-enter af-lg-panel af-squircle w-full max-w-md bg-[var(--surface-glass-modal,var(--surface-glass-card))] border border-amber-500/30 rounded-[var(--radius-panel)] p-6 shadow-2xl space-y-4"
            style={{
              borderRadius: 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              '--squircle-radius': 'var(--comp-modal-radius, var(--radius-panel, 24px))',
              backdropFilter: 'var(--glass-backdrop, none)',
              WebkitBackdropFilter: 'var(--glass-backdrop, none)',
            }}
          >
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-[var(--radius-subcard)] bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                <Info className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {updaterService.isCurrentVersionBeta()
                    ? t('betaModal.betaTipTitle', '如何退回正式稳定版？')
                    : t('betaModal.betaTipTitle', '如何退回正式稳定版？')}
                </h3>
                <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                  {updaterService.isCurrentVersionBeta()
                    ? t('betaModal.howToExitBtn', 'Beta 测试版回退指引')
                    : t('betaModal.howToExitBtn', 'Beta 测试版回退指引')}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[var(--radius-subcard)] bg-[var(--surface-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] space-y-2 leading-relaxed">
              <p>
                {t('betaModal.betaTipDesc', '由于 Beta 测试版的配置与内核协议向前递进，无法在客户端内直接一键降级。若需要恢复正式版，请先卸载驱动程序，然后前往官网或 GitHub 下载正式版安装包重新安装即可。')}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              {!updaterService.isCurrentVersionBeta() ? (
                <button
                  type="button"
                  onClick={() => {
                    updaterService.setUpdateChannel('release');
                    setUpdateChannel('release');
                    setChangelogPageIndex(0);
                    setShowBetaExitTipModal(false);
                    addToast({
                      message: t('betaModal.exitedToRelease', '已退回正式稳定版更新通道'),
                      type: 'info',
                    });
                    setTimeout(() => handleCheckAndUpdateApp(), 200);
                  }}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-color)] underline cursor-pointer font-medium"
                >
                  {t('betaModal.keepCurrentRelease', '保持当前正式版')}
                </button>
              ) : (
                <span className="text-[11px] text-[var(--text-tertiary)] opacity-60 select-none">
                  {t('betaModal.requireUninstall', '需卸载后重装正式版')}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowBetaExitTipModal(false)}
                className="af-press px-4 py-2 rounded-[var(--radius-control)] bg-[var(--accent-color)] hover:bg-[var(--accent-hover)] text-[var(--accent-text)] text-xs font-semibold transition-colors cursor-pointer"
              >
                {t('betaModal.gotIt', '我知道了')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
