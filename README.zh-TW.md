<div align="center">
  <img src="docs/assets/readme-banner.png" alt="OpenFlux Hub — 開源跨品牌模組化週邊驅動底座" width="100%" />

  <p>
    <a href="https://openflux.work/">官方網站</a> ·
    <a href="https://docs.openflux.work/">開發者文件</a> ·
    <a href="#介面預覽">介面預覽</a> ·
    <a href="#核心特色">核心特色</a> ·
    <a href="#架構總覽">架構總覽</a> ·
    <a href="#擴充生態與多倉結構">擴充生態</a> ·
    <a href="#下載與安裝">下載與安裝</a> ·
    <a href="#社群交流">社群交流</a> ·
    <a href="#贊助與支持">贊助與支持</a>
  </p>

  <p>
    <a href="https://github.com/OpenFlux-Hub/openflux-hub/releases/latest"><img src="https://img.shields.io/github/v/release/OpenFlux-Hub/openflux-hub?style=flat-square&color=111318&label=Release" height="20" alt="Latest Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-16a34a?style=flat-square" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows_10_%7C_11-475569?style=flat-square" height="20" alt="Windows 10 | 11" />
    <img src="https://img.shields.io/badge/Hardware-WebHID_%7C_NativeHID-0284c7?style=flat-square" height="20" alt="WebHID and NativeHID" />
    <a href="docs/extension-sdk/EXTENSION_SDK_V1.md"><img src="https://img.shields.io/badge/Extension_SDK-v1-0d9488?style=flat-square" height="20" alt="Extension SDK v1" /></a>
    <a href="https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI"><img src="https://img.shields.io/badge/QQ群-1131310645-12b7f5?style=flat-square" height="20" alt="QQ 群 1131310645" /></a>
  </p>

  <p>專為多品牌磁軸鍵盤與電競週邊打造的輕量開源桌面基座：裝置驅動與進階功能全面外掛化按需分發，即裝即用、獨立啟停、移除零殘留。</p>

  <p>
    <a href="README.md">简体中文</a> ·
    <strong>繁體中文</strong> ·
    <a href="README.en.md">English</a> ·
    <a href="README.ja.md">日本語</a>
  </p>

  <p>
    <img src="docs/assets/readme-hero-poster.png" alt="OpenFlux Hub 實機介面宣傳海報（擴充套件市集 / 磁軸觸發 / 多品牌燈光同步）" width="100%" />
  </p>
</div>

> [!TIP]
> **純淨底座 · 零冗餘套件**：OpenFlux Hub 主程式僅作為 **「0 內建驅動」輕量底座**，專注於執行環境、主題渲染、安全驗簽與主程式更新；所有品牌的硬體支援與跨品牌進階功能皆以獨立 `.afext` 擴充套件按需分發——接上什麼裝置就裝什麼套件，即裝即用、獨立啟停、移除零殘留。

---

## 介面預覽

<table>
  <tr>
    <th width="50%">主介面（淺色液態玻璃）</th>
    <th width="50%">主介面（深色曜石極客）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-home-light.png" alt="OpenFlux Hub 淺色液態玻璃主介面" width="100%" />
      <p>預設淺色液態玻璃 2.0 光學材質，呈現純淨底座空態引導、已掛載裝置概覽與全域狀態列。</p>
    </td>
    <td>
      <img src="docs/assets/v2-home-dark.png" alt="OpenFlux Hub 深色曜石極客主介面" width="100%" />
      <p>深淺雙模主題與動態桌布獨立連動切換，兼顧低光暗場沉浸調校與清晰可讀性。</p>
    </td>
  </tr>
  <tr>
    <th>擴充市集 · 按需一鍵安裝</th>
    <th>擴充管理 · 綠色插拔與獨立啟停</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-ext-market.png" alt="OpenFlux Hub 擴充市集一鍵安裝" width="100%" />
      <p>從官方已驗簽市集按需發掘並安裝裝置擴充與功能擴充，支援鏡像加速與安全簽章驗證。</p>
    </td>
    <td>
      <img src="docs/assets/v2-ext-center.png" alt="OpenFlux Hub 擴充管理與啟停控制" width="100%" />
      <p>集中管理已安裝的 `.afext` 擴充套件，支援個別啟用、停用、移除與本機開發包匯入。</p>
    </td>
  </tr>
  <tr>
    <th>多品牌燈光同步（淺色畫布）</th>
    <th>多品牌燈光同步（深色暗場）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-rgb-sync-light.png" alt="多品牌燈光同步無限畫布淺色介面" width="100%" />
      <p>透過功能擴充提供多圖層無限畫布，跨品牌統一編排週邊燈效、螢幕取色與音訊律動。</p>
    </td>
    <td>
      <img src="docs/assets/v2-rgb-sync-dark.png" alt="多品牌燈光同步無限畫布深色介面" width="100%" />
      <p>按需啟停且停用即釋放硬體租約與擷取串流，背景零常駐效能負擔。</p>
    </td>
  </tr>
  <tr>
    <th>裝置擴充實景 · 磁軸鍵盤</th>
    <th>裝置擴充實景 · 無線滑鼠與磁吸底座</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-trigger-light.png" alt="磁軸鍵盤裝置擴充實景" width="100%" />
      <p>裝置擴充接入統一語意元件與主題引擎，即時呈現精細行程標定與工作區互動。</p>
    </td>
    <td>
      <img src="docs/assets/v2-mouse-light.png" alt="無線滑鼠與磁吸底座裝置擴充實景" width="100%" />
      <p>支援鍵鼠與伴隨底座等多品類擴充隔離掛載，彼此獨立升級、互不干擾。</p>
    </td>
  </tr>
</table>

---

## 核心特色

| 特色 | 說明 |
| :--- | :--- |
| **0 內建驅動純淨底座** | 主程式輕量化迭代，與具體週邊協定徹底解耦，硬體支援統一透過 `.afext` 擴充套件按需分發與熱載入 |
| **雙類型外掛與能力匯流排** | 裝置擴充（`ext-*`）與跨品牌功能擴充（`feat-*`）透過 Capability Bus 互通，獨佔串流通道由單一租約互斥仲裁避免衝突 |
| **嚴格安全門檻與簽章驗證** | 官方擴充強制 `SHA-256 + Ed25519` 驗簽，通過 6 項 `verify-ext` 安全門檻，嚴禁 `.node` 原生二進位與刷韌體指令 |
| **液態玻璃 2.0 與外觀中心** | 超橢圓光學材質、深淺雙模自動切換與動態/影片桌布庫，UI 語意與佈景引擎解耦（`@openflux/ui-kit`） |
| **WebHID / NativeHID 直連與真實性原則** | 免裝系統核心驅動，拒絕虛構電量、假開關與虛假品牌套用，異常逾時自動熔斷 |
| **社群 AI 協同適配流程** | 配套免安裝硬體指紋探針與 5 步 AI 適配規範，降低社群新增週邊擴充的開發門檻 |

---

## 架構總覽

OpenFlux Hub 將**硬體協定**、**跨品牌功能**與**桌面底座執行環境**徹底解耦，並透過能力匯流排實現按需協同：

```mermaid
flowchart LR
  HW["週邊硬體 (WebHID / NativeHID)"] <--> EXT["裝置擴充 (ext-*)"]
  EXT <-->|"註冊/暴露能力"| BUS["Capability Bus 能力匯流排"]
  BUS <-->|"單租約互斥仲裁"| FEAT["功能擴充 (feat-*)"]

  subgraph HOST["OpenFlux Hub 純淨底座 (0 內建驅動)"]
    UI["@openflux/ui-kit 與主題引擎"]
    RT["af-ext:// 唯讀沙盒與 Ed25519 驗簽"]
  end

  EXT -.-> HOST
  FEAT -.-> HOST

  DIST["分發層：GitHub Releases · 騰訊雲 CNB · 輕量 JSON 快取"] -->|"按需拉取 .afext"| RT
```

**安全與硬體真實性底線：**
- **簽章與 6 項門檻**：官方擴充強制 `SHA-256 + Ed25519` 公鑰驗簽，入庫前必須通過 `verify-ext.mjs` 全量 6 項安全與防混包檢查。
- **純淨執行環境邊界**：SDK v1 嚴禁打包 `.node` / `.exe` / `.dll` 原生二進位，嚴禁包含韌體刷寫與出廠校準指令。
- **硬體真實性原則**：純有線裝置絕不偽造電量或無線狀態，未接入真實協定的選項絕不渲染假開關。
- **故障隔離**：所有裝置工作區與功能擴充掛載槽皆由獨立 `ErrorBoundary` 包覆，單一擴充異常不會影響主程式穩定性。

---

## 擴充生態與多倉結構

OpenFlux Hub 採用**核心底座 + 獨立擴充分倉**拓撲，各品牌裝置與跨品牌功能擴充皆於 `OpenFlux-Hub` 組織下獨立維護：

| 倉庫 | 類型 | 職責說明 |
| :--- | :--- | :--- |
| [`openflux-hub`](https://github.com/OpenFlux-Hub/openflux-hub) | 核心底座 | 0 內建驅動桌面主程式、主題引擎、`af-ext://` 執行環境與 Ed25519 驗簽 |
| [`extension-registry`](https://github.com/OpenFlux-Hub/extension-registry) | 擴充市集索引 | 官方已驗簽 `registry.json` 與 `.afext` 擴充套件分發清單 |
| [`ext-sparklink-keyboard`](https://github.com/OpenFlux-Hub/ext-sparklink-keyboard) | 裝置擴充 | 星閃悅動（SparkLink）方案磁軸鍵盤 WebHID 驅動外掛 |
| [`ext-mchose-keyboard`](https://github.com/OpenFlux-Hub/ext-mchose-keyboard) | 裝置擴充 | 邁從（MCHOSE）系列鍵盤 WebHID 驅動外掛 |
| [`ext-mchose-mouse`](https://github.com/OpenFlux-Hub/ext-mchose-mouse) | 裝置擴充 | 邁從（MCHOSE）無線滑鼠與磁吸底座 WebHID 驅動外掛 |
| [`feat-auto-switch`](https://github.com/OpenFlux-Hub/feat-auto-switch) | 功能擴充 | 跨品牌跟隨前景軟體自動切換板載設定檔外掛 |
| [`feat-gif-lighting`](https://github.com/OpenFlux-Hub/feat-gif-lighting) | 功能擴充 | 跨品牌 GIF / 圖像即時燈效推流外掛 |
| [`feat-rgb-sync`](https://github.com/OpenFlux-Hub/feat-rgb-sync) | 功能擴充 | 多品牌燈光同步無限畫布、螢幕取色與 WASAPI 音訊律動外掛 |

> 相關文件：[組織分倉與社群發包指南](docs/COMMUNITY_ORG_GUIDE.md) · [Extension SDK v1 規範](docs/extension-sdk/EXTENSION_SDK_V1.md) · [AI 一鍵適配新裝置手冊](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)

---

## 下載與安裝

主程式底座安裝檔與完整更新日誌皆統一發布至 **Releases** 頁面。

| 分發通道 | 適用環境 | 說明 |
| :--- | :--- | :--- |
| **[GitHub Releases（Latest）](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest)** | 全球網路 | 官方正式版主程式底座安裝檔與完整版本更新日誌 |
| **中國大陸高速鏡像（騰訊雲 CNB）** | 中國大陸網路 | [CNB 主程式鏡像](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) · [CNB 擴充套件鏡像](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) — 安裝檔與 `.afext` 擴充套件經由 **騰訊雲 CNB（`cnb.cool`）** 分發，輕量 JSON 索引透過邊緣快取加速 |

### 1. 安裝主程式底座（Windows 10 / 11）

#### 方式一：使用安裝精靈（推薦）
1. 前往 [GitHub Releases](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest) 或 [CNB 主程式鏡像](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) 下載最新正式版安裝檔（`OpenFlux-Hub_Setup_v*.exe`）。
2. 雙擊執行安裝精靈，依提示選擇安裝目錄並完成安裝。
3. 啟動 **OpenFlux Hub**，即可進入「0 內建驅動」純淨底座主介面。

#### 方式二：使用免安裝可攜版
1. 於 Releases 頁面下載對應的可攜版 `.zip` 壓縮檔（若有提供）。
2. 解壓縮至本機任意目錄（建議避開具特殊權限限制的 `C:\Program Files\`）。
3. 直接雙擊執行 `OpenFlux Hub.exe`，無須安裝步驟，刪除目錄即可移除主程式。

> [!NOTE]
> **Windows SmartScreen 提示**：本專案為個人／社群開源建置，暫未購買商業程式碼簽章憑證。首次執行時若出現「Windows 已保護您的電腦」，請點擊**「其他資訊」→「仍要執行」**；所有正式發布檔皆附有 `SHA-256` 校驗雜湊可供核對完整性。

---

### 2. 安裝裝置與功能擴充套件（`.afext`）

#### 方式一：應用內「擴充市集」一鍵安裝（推薦）
1. 開啟 **OpenFlux Hub**，點擊導覽列中的**「擴充市集」**（或接上週邊後依首頁提示一鍵跳轉）。
2. 依據手邊的週邊或所需的進階功能，點擊對應的裝置擴充（`ext-*`）或功能擴充（`feat-*`）安裝按鈕。
3. 底座將自動完成下載、**`SHA-256 + Ed25519` 公鑰驗簽**並熱載入生效，**無須重新啟動主程式**。

#### 方式二：離線匯入本機 `.afext` 擴充套件
1. 從 [extension-registry Releases](https://github.com/OpenFlux-Hub/extension-registry/releases) 或 [CNB 擴充套件鏡像](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) 下載所需的 `.afext` 檔案。
2. 開啟主程式**「擴充管理」**，點擊**「匯入本機擴充」**並選取已下載的 `.afext` 檔案即可完成離線安裝。

> [!TIP]
> **綠色插拔與零殘留**：所有擴充皆支援個別啟用、停用與移除。停用功能擴充後會立即釋放硬體租約與背景擷取串流，零常駐效能耗損。來自官方市集以外的本機／自訂來源擴充會明確標示未簽章風險，請僅安裝來源可信的擴充套件。

---

### 3. 更新與純淨移除

- **分離式更新**：主程式底座與各 `.afext` 擴充套件互不耦合、各自獨立更新。頂列更新膠囊僅在你主動點擊或檢查時查詢新版本，**零背景靜默下載**。
- **純淨移除**：
  - 安裝版可於 Windows「設定 → 應用程式 → 已安裝的應用程式」找到 **OpenFlux Hub** 一鍵移除；
  - 可攜版直接刪除解壓目錄即可；
  - 單一週邊驅動或功能擴充無須重裝主程式，於「擴充管理」內隨時一鍵移除。

---

## 開發者指南

> 以下內容面向開發者、擴充作者或希望自行由原始碼編譯與驗證的使用者。完整線上文件請造訪 [docs.openflux.work](https://docs.openflux.work/)。

### 目錄結構

```text
source/
  electron/            Electron 主程序、af-ext:// 沙盒協定、Ed25519 驗簽、IPC 與 OpenRGB / MCP 橋接
  src/                 React 19 + Tailwind CSS v4 前端工作台、主題引擎、UI-Kit 與裝置能力匯流排
    modules/           各品牌裝置協定與跨品牌功能擴充模組原始碼及範本 (_template)
  native/              Rust 輕量化原生常駐程序 (openflux-daemon) 與前景視窗監聽器 (astraflux-watcher)
  tests/               550+ 項單元與主題回歸測試 (tests/unit/*.test.mjs & tests/theme/*.test.mjs)
  tools/               擴充 6 項安全檢查 (verify-ext.mjs)、.afext 打包、推送前自檢與安裝腳本
docs/                  Extension SDK v1、Theme SDK、Rust 常駐程序架構、MCP 指南與社群分倉規範
tools/ai-adapter-kit/  免安裝 WebHID 裝置指紋探針與非開發者 5 步 AI 協同適配提示詞
software/              正式版 OTA 更新清單 (manifest.json) 與版本更新日誌
release-links/         多通路下載連結與 SHA-256 雜湊彙整索引
```

### 由原始碼建置與執行測試

前置環境：`Windows 10 / 11 (x64)`、`Node.js 22+`（選用：編譯原生常駐程序需 `Rust stable` 工具鏈；打包安裝精靈需 `Inno Setup 6`）。

```powershell
# 1. 進入主程式原始碼目錄並安裝相依套件
cd source
npm install

# 2. 啟動前端開發伺服器 / 正式建置
npm run dev
npm run build

# 3. 執行 550+ 項單元與主題回歸測試（與 GitHub Actions CI 一致）
npm test
```

```powershell
# 對單一擴充原始碼目錄或 .afext 封存檔執行 6 項安全與防混包門檻檢查
npm run verify:ext -- src/modules/mchose-keyboard

# 編譯單一擴充為單檔 ESM 並打包為 .afext（預設啟用 verify-ext 門檻）
node tools/build-afext.mjs src/modules/mchose-keyboard

# 選用：啟用本機 pre-push 安全自檢掛鉤（於倉庫根目錄執行）
git config --local core.hooksPath .githooks
```

<details>
<summary><b>選用：由原始碼編譯 Rust 原生常駐程序</b></summary>

```powershell
# 首次編譯需連網拉取 Cargo 相依套件（產物位於 target/release/openflux-daemon.exe）
cd source/native/openflux-daemon
cargo build --release

# 若本機已有離線 crate 快取，亦可執行一鍵編譯並同步至 source/electron/bin/
node source/tools/build-native-daemon.mjs
```

</details>

### 專題規範與貢獻入口

| 專題文件 | 適用對象與內容概要 |
| :--- | :--- |
| **[貢獻指南](CONTRIBUTING.md)** | 社群分倉協作、分支與 PR 流程、程式碼自檢與提交紅線 |
| **[安全政策](SECURITY.md)** | 安全漏洞私密回報管道、版本支援範圍與沙盒安全邊界 |
| **[AI 一鍵適配新裝置手冊](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)** | 端到端 6 步適配閉環、無硬體 Mock 聯調、一鍵總提示詞與最小範例 |
| **[多模組驗收清單與視覺規範](docs/extension-sdk/DEVICE_ACCEPTANCE_CHECKLIST.md)** | 雙向回讀真寫入驗證、同協定多陣列偵測、前後端解耦與自訂裝置外觀規範 |
| **[AI 檢索索引 (`docs/llms.txt`)](docs/llms.txt)** | 面向 AI 程式助手的精簡文件地圖、CLI 指令與安全紅線 |
| **[Extension SDK v1 規範](docs/extension-sdk/EXTENSION_SDK_V1.md)** | 擴充清單、Capability Bus 能力匯流排、UI Slots 與生命週期契約 |
| **[組織分倉與社群發包指南](docs/COMMUNITY_ORG_GUIDE.md)** | 多倉協作拓撲、PR 6 項門檻與騰訊雲 CNB 簽章發包流程 |
| **[AI 協同適配工具箱](tools/ai-adapter-kit/README.md)** | 免安裝硬體指紋探針與非開發者 5 步 AI 協同適配流程 |
| **[Theme SDK 規範](docs/theme-sdk/THEME_SDK_SPEC.md)** | 語意元件與外觀解耦、主題權杖及 `.af-theme.json` 規範 |
| **[Rust 原生常駐程序架構](docs/NATIVE_DAEMON_ARCHITECTURE.md)** | 前景偵測、WASAPI 內錄、螢幕取色與低開銷本機通訊分層 |
| **[AI MCP 接入指南](docs/MCP_INTEGRATION_GUIDE.md)** | 12 家 AI 用戶端預設設定與離線安全控燈協定說明 |

---

## 社群交流

- **QQ 交流群**：**`1131310645`**（[點擊一鍵喚起 QQ 加群](https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI)）
- **社群討論與想法徵集**：[GitHub Discussions](https://github.com/OpenFlux-Hub/openflux-hub/discussions)
- **問題回報與功能建議**：[GitHub Issues](https://github.com/OpenFlux-Hub/openflux-hub/issues)
- **官方聯絡信箱（商務合作 / 安全回報 / 組織聯絡）**：[`contact@openflux.work`](mailto:contact@openflux.work)

---

## 贊助與支持

如果 **OpenFlux Hub** 為你帶來了純淨高效的週邊使用體驗，歡迎支持專案持續維護與生態擴展：

<div align="center">

| 微信贊賞 | 愛發電 (Afdian) |
| :---: | :---: |
| <img src="logo/wechat_sponsor.png" alt="微信贊賞碼" width="200" /> | <a href="https://afdian.com/a/Kutaze" target="_blank" rel="noopener noreferrer"><img src="docs/assets/afdian-card-kutaze.png" alt="愛發電官方創作者卡片 - Kutaze" width="256" /></a> |
| **一分錢也是愛 · 樂禾澤** | [點擊卡片前往愛發電主頁 (`afdian.com/a/Kutaze`)](https://afdian.com/a/Kutaze) |

</div>

> 本專案為純粹的開源非營利社群專案，無須購買任何啟用碼。官方交流管道僅為上述 **QQ 群（1131310645）**、GitHub Issues / Discussions 與官方信箱 **`contact@openflux.work`**，請留意辨識。

### 贊助致謝

感謝每一位支持 OpenFlux Hub 持續維護的贊助者，點擊下方頭像牆前往官網檢視[完整贊助者名錄](https://openflux.work/zh-hans/#/sponsor)。

<div align="center">
  <a href="https://openflux.work/zh-hans/#/sponsor" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/sponsors.svg" alt="OpenFlux Hub Sponsors" />
  </a>
</div>

---

## 鳴謝與授權條款

- **協定與視覺參考**：[sparklinkplayjoy/keyboard-docs](https://github.com/sparklinkplayjoy/keyboard-docs) · [Octans](https://github.com/s0ng1v/Octans) · [OpenRGB](https://gitlab.com/CalcProgrammer1/OpenRGB) · [Duoasa/QuotaView](https://github.com/Duoasa/QuotaView)
- **基礎技術堆疊與工具**：React · Vite · Electron · Rust · Tailwind CSS · Lucide Icons · [KeyCheck](https://keycheck.online/)
- **開源授權**：本專案採用 [MIT License](LICENSE) 授權。
- **品牌與視覺說明**：專案名稱 `OpenFlux Hub`、Logo 與品牌視覺資產歸屬專案維護團隊；社群二次分發或衍生建置請使用獨立名稱與圖示，避免與官方發行版混淆。
- **免責聲明**：本專案為第三方社群開源專案，與任何週邊商業品牌或聯盟皆無官方隸屬或授權關係；文中品牌與商標僅用於客觀相容性描述，請於硬體額定規格內合理使用。

---

## Star History

<div align="center">
  <a href="https://star-history.com/#OpenFlux-Hub/openflux-hub&Date" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=OpenFlux-Hub/openflux-hub&type=Date" />
    </picture>
  </a>
</div>

---

## 程式碼貢獻者 (Contributors)

感謝每一位向 [OpenFlux-Hub](https://github.com/OpenFlux-Hub) 全組織倉庫貢獻程式碼的開發者。

<div align="center">
  <a href="https://github.com/OpenFlux-Hub" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/contributors.svg" alt="OpenFlux-Hub Organization Contributors" />
  </a>
</div>
