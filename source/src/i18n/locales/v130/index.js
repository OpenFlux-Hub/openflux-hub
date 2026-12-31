import { COMMON_AND_SHELL_ENTRIES } from './commonAndShell.js';
import { RGB_AND_GAME_ENTRIES } from './rgbAndGame.js';
import { SETTINGS_AND_MCP_ENTRIES } from './settingsAndMcp.js';
import { DEVICES_AND_EXT_ENTRIES } from './devicesAndExt.js';

function compileDict(groups) {
  const en = {};
  const ja = {};
  for (const entries of groups) {
    for (const row of entries) {
      if (!Array.isArray(row) || row.length < 3) continue;
      const [zh, enText, jaText] = row;
      if (zh && typeof enText === 'string') en[zh] = enText;
      if (zh && typeof jaText === 'string') ja[zh] = jaText;
    }
  }
  return { 'en-US': en, 'ja-JP': ja };
}

export const V130_DICT = compileDict([
  COMMON_AND_SHELL_ENTRIES,
  RGB_AND_GAME_ENTRIES,
  SETTINGS_AND_MCP_ENTRIES,
  DEVICES_AND_EXT_ENTRIES,
]);

export const DYNAMIC_PATTERNS = [
  {
    re: /^组织同步\s*[·•]\s*(\d+)\s*位$/,
    'en-US': (m) => `Org Sync · ${m[1]}`,
    'ja-JP': (m) => `組織同期 · ${m[1]} 名`,
  },
  {
    re: /^本地缓存\s*[·•]\s*(\d+)\s*位$/,
    'en-US': (m) => `Cached · ${m[1]}`,
    'ja-JP': (m) => `キャッシュ · ${m[1]} 名`,
  },
  {
    re: /^已聚合\s+OpenFlux-Hub\s+下\s*(\d+)\s*个公开仓库$/,
    'en-US': (m) => `Aggregated across ${m[1]} public repos in OpenFlux-Hub`,
    'ja-JP': (m) => `OpenFlux-Hub の公開 ${m[1]} リポジトリを集計済み`,
  },
  {
    re: /^(\d+)\s*次提交\s*[·•]\s*(\d+)\s*仓$/,
    'en-US': (m) => `${m[1]} commits · ${m[2]} repos`,
    'ja-JP': (m) => `${m[1]} コミット · ${m[2]} リポジトリ`,
  },
  {
    re: /^(\d+)\s*次提交$/,
    'en-US': (m) => `${m[1]} commits`,
    'ja-JP': (m) => `${m[1]} コミット`,
  },
  {
    re: /^展开全部\s*(\d+)\s*位$/,
    'en-US': (m) => `Show All (${m[1]})`,
    'ja-JP': (m) => `全 ${m[1]} 名を表示`,
  },
  {
    re: /^已选\s*(\d+)\s*\/\s*(\d+)$/,
    'en-US': (m) => `Selected ${m[1]}/${m[2]}`,
    'ja-JP': (m) => `選択 ${m[1]}/${m[2]}`,
  },
  {
    re: /^已选按键\s*(\d+)\s*\/\s*(\d+)$/,
    'en-US': (m) => `Keys ${m[1]}/${m[2]}`,
    'ja-JP': (m) => `選択キー ${m[1]}/${m[2]}`,
  },
  {
    re: /^画布\s*(\d+)$/,
    'en-US': (m) => `Canvas ${m[1]}`,
    'ja-JP': (m) => `キャンバス ${m[1]}`,
  },
  {
    re: /^(\d+)\s*\/\s*(\d+)\s*台$/,
    'en-US': (m) => `${m[1]}/${m[2]}`,
    'ja-JP': (m) => `${m[1]}/${m[2]} 台`,
  },
  {
    re: /^当前层[:：]\s*(.+)$/,
    'en-US': (m) => `Active: ${m[1]}`,
    'ja-JP': (m) => `選択中: ${m[1]}`,
  },
  {
    re: /^(\d+)\s*档$/,
    'en-US': (m) => `Lv.${m[1]}`,
    'ja-JP': (m) => `${m[1]} 段`,
  },
  {
    re: /^每\s*(\d+)\s*分钟刷新\s*[·•]\s*提醒\s*(\d+)%\/(\d+)%$/,
    'en-US': (m) => `Every ${m[1]}m · Alert ${m[2]}%/${m[3]}%`,
    'ja-JP': (m) => `${m[1]} 分間隔 · 通知 ${m[2]}%/${m[3]}%`,
  },
  {
    re: /^(\d+)\s*在线$/,
    'en-US': (m) => `${m[1]} online`,
    'ja-JP': (m) => `${m[1]} オンライン`,
  },
  {
    re: /^(\d+)\s*槽板载$/,
    'en-US': (m) => `${m[1]} onboard slots`,
    'ja-JP': (m) => `${m[1]} スロット`,
  },
  {
    re: /^板载槽位\s*#?(\d+)$/,
    'en-US': (m) => `Onboard Slot #${m[1]}`,
    'ja-JP': (m) => `スロット #${m[1]}`,
  },
  {
    re: /^休眠\s*(\d+)\s*分钟$/,
    'en-US': (m) => `Sleep ${m[1]}m`,
    'ja-JP': (m) => `スリープ ${m[1]} 分`,
  },
  {
    re: /^共\s*(\d+)\s*(?:项|个|位|款)$/,
    'en-US': (m) => `${m[1]} total`,
    'ja-JP': (m) => `合計 ${m[1]}`,
  },
  {
    re: /^模拟「(.+)」一局\s*\((\d+)s\)$/,
    'en-US': (m) => `Simulate "${m[1]}" (${m[2]}s)`,
    'ja-JP': (m) => `「${m[1]}」をシミュレート (${m[2]}s)`,
  },
  {
    re: /^已连接\s*(\d+)\s*台设备$/,
    'en-US': (m) => `${m[1]} connected`,
    'ja-JP': (m) => `${m[1]} 台接続中`,
  },
];
