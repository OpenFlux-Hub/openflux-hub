<div align="center">
  <img src="docs/assets/readme-banner.png" alt="OpenFlux Hub — オープンソース・モジュール式ゲーミング周辺機器ハブ" width="100%" />

  <p>
    <a href="https://openflux.work/en/">公式サイト</a> ·
    <a href="https://docs.openflux.work/">開発者ドキュメント</a> ·
    <a href="#スクリーンショット">スクリーンショット</a> ·
    <a href="#主な機能">主な機能</a> ·
    <a href="#アーキテクチャ">アーキテクチャ</a> ·
    <a href="#拡張機能エコシステム">エコシステム</a> ·
    <a href="#ダウンロードとインストール">ダウンロード</a> ·
    <a href="#コミュニティ">コミュニティ</a> ·
    <a href="#サポートとスポンサー">スポンサー</a>
  </p>

  <p>
    <a href="https://github.com/OpenFlux-Hub/openflux-hub/releases/latest"><img src="https://img.shields.io/github/v/release/OpenFlux-Hub/openflux-hub?style=flat-square&color=111318&label=Release" height="20" alt="Latest Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-16a34a?style=flat-square" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows_10_%7C_11-475569?style=flat-square" height="20" alt="Windows 10 | 11" />
    <img src="https://img.shields.io/badge/Hardware-WebHID_%7C_NativeHID-0284c7?style=flat-square" height="20" alt="WebHID and NativeHID" />
    <a href="docs/extension-sdk/EXTENSION_SDK_V1.md"><img src="https://img.shields.io/badge/Extension_SDK-v1-0d9488?style=flat-square" height="20" alt="Extension SDK v1" /></a>
    <a href="https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI"><img src="https://img.shields.io/badge/QQグループ-1131310645-12b7f5?style=flat-square" height="20" alt="QQ グループ 1131310645" /></a>
  </p>

  <p>複数ブランドの磁気スイッチキーボード・ゲーミングデバイスを統合管理する、軽量・オフラインファーストのオープンソースデスクトップ基盤。ドライバと追加機能はすべてサンドボックス化プラグインとして必要なものだけ導入できます。</p>

  <p>
    <a href="README.md">简体中文</a> ·
    <a href="README.zh-TW.md">繁體中文</a> ·
    <a href="README.en.md">English</a> ·
    <strong>日本語</strong>
  </p>

  <p>
    <img src="docs/assets/readme-hero-poster.png" alt="OpenFlux Hub 実機UIショーケース（拡張機能ストア / ラピッドトリガー設定 / マルチブランドRGB同期）" width="100%" />
  </p>
</div>

> [!TIP]
> **内蔵ドライバゼロの純粋なホスト基盤**：OpenFlux Hub 本体は **「内蔵ドライバ 0」の軽量ベース** として、サンドボックス実行環境・テーマエンジン・署名検証・本体アップデートに専念します。各ブランドの実機プロトコルや高度な連携機能は独立した `.afext` 拡張パッケージとして提供され、使いたい機器の拡張だけを即導入・個別 ON/OFF・完全アンインストールできます。

---

## スクリーンショット

<table>
  <tr>
    <th width="50%">ホーム画面（ライト・リキッドガラス）</th>
    <th width="50%">ホーム画面（ダーク・オブシディアン）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-home-light.png" alt="OpenFlux Hub ライトテーマ ホーム画面" width="100%" />
      <p>デフォルトの Liquid Glass 2.0 光学マテリアル。シンプルな導入ガイド、接続デバイス一覧、グローバルドックを備えています。</p>
    </td>
    <td>
      <img src="docs/assets/v2-home-dark.png" alt="OpenFlux Hub ダークテーマ ホーム画面" width="100%" />
      <p>ライト／ダークモードとライブ壁紙を連動切替でき、暗所環境での視認性と集中力を高めます。</p>
    </td>
  </tr>
  <tr>
    <th>拡張機能ストア・ワンクリック導入</th>
    <th>拡張機能管理・個別 ON/OFF と導入</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-ext-market.png" alt="OpenFlux Hub 拡張機能ストア" width="100%" />
      <p>公式署名済みカタログからデバイス／機能拡張を検索・導入。CDN ミラーと署名検証に標準対応。</p>
    </td>
    <td>
      <img src="docs/assets/v2-ext-center.png" alt="OpenFlux Hub 拡張機能管理" width="100%" />
      <p>導入済み `.afext` の有効化・無効化・削除やローカル開発パッケージの読み込みを一元管理できます。</p>
    </td>
  </tr>
  <tr>
    <th>マルチブランド RGB 同期（ライト）</th>
    <th>マルチブランド RGB 同期（ダーク）</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-rgb-sync-light.png" alt="マルチブランド RGB 同期 ライトキャンバス" width="100%" />
      <p>複数レイヤーの無限キャンバスで、ブランドを跨いだライティング・画面カラー取得・オーディオ連動を統合。</p>
    </td>
    <td>
      <img src="docs/assets/v2-rgb-sync-dark.png" alt="マルチブランド RGB 同期 ダークキャンバス" width="100%" />
      <p>無効化すると即座にハードウェアリースとキャプチャストリームを解放し、常駐負荷はゼロです。</p>
    </td>
  </tr>
  <tr>
    <th>デバイス拡張・磁気スイッチキーボード</th>
    <th>デバイス拡張・ワイヤレスマウス＆ドック</th>
  </tr>
  <tr>
    <td>
      <img src="docs/assets/v2-trigger-light.png" alt="磁気スイッチキーボード拡張画面" width="100%" />
      <p>統一コンポーネントとテーマトークン上で、精密なアクチュエーションおよびラピッドトリガー調整が可能。</p>
    </td>
    <td>
      <img src="docs/assets/v2-mouse-light.png" alt="ワイヤレスマウス＆充電ドック拡張画面" width="100%" />
      <p>キーボード・マウス・充電ドックなどの拡張を隔離してマウントし、個別にアップデートできます。</p>
    </td>
  </tr>
</table>

---

## 主な機能

| 機能 | 概要 |
| :--- | :--- |
| **内蔵ドライバ 0 の軽量ベース** | 本体をブランド固有プロトコルから完全に分離し、`.afext` 拡張パッケージとしてホットロード |
| **2 層プラグイン＆Capability Bus** | デバイス拡張（`ext-*`）と機能拡張（`feat-*`）を型付きバスで連携し、排他チャネルは単一リースで調停 |
| **厳格な署名・6 項目セキュリティ検証** | 公式拡張は `SHA-256 + Ed25519` 署名と `verify-ext` 6 項目ゲートが必須。`.node` バイナリやファームウェア書換を禁止 |
| **Liquid Glass 2.0 ＆ 外観センター** | 光学マテリアル、ライト／ダーク自動切替、動画壁紙に対応し、`@openflux/ui-kit` で UI とテーマを分離 |
| **WebHID / NativeHID 直結＆誠実設計** | カーネルドライバ不要。偽のバッテリー残量やダミースイッチを表示せず、`<=1200ms` タイムアウト保護を内蔵 |
| **AI 協調デバイス対応ワークフロー** | インストール不要の WebHID 指紋プローブと AI 対応手順書により、新デバイスの追加開発を支援 |

---

## アーキテクチャ

OpenFlux Hub は **ハードウェアプロトコル**・**ブランド横断機能**・**デスクトップ実行基盤** を明確に分離します：

```mermaid
flowchart LR
  HW["周辺機器 (WebHID / NativeHID)"] <--> EXT["デバイス拡張 (ext-*)"]
  EXT <-->|"機能登録・公開"| BUS["Capability Bus"]
  BUS <-->|"単一リース排他制御"| FEAT["機能拡張 (feat-*)"]

  subgraph HOST["OpenFlux Hub 最小ホスト (内蔵ドライバ 0)"]
    UI["@openflux/ui-kit とテーマエンジン"]
    RT["af-ext:// 読取専用サンドボックス＆Ed25519検証"]
  end

  EXT -.-> HOST
  FEAT -.-> HOST

  DIST["配信層：GitHub Releases · Tencent CNB · 軽量 JSON キャッシュ"] -->|"オンデマンド取得 .afext"| RT
```

**セキュリティおよびハードウェア整合性：**
- **署名と 6 項目ゲート**：公式拡張は `SHA-256 + Ed25519` 公開鍵検証および `verify-ext.mjs` 通過が必須です。
- **サンドボックス境界**：SDK v1 では `.node` / `.exe` / `.dll` の同梱、ファームウェア更新、工場キャリブレーション消去コマンドを禁止します。
- **偽装ゼロ方針**：有線専用機器で仮想バッテリー残量を表示することはなく、未対応機能のダミートグルもレンダリングしません。
- **障害隔離**：各拡張スロットは独立した `ErrorBoundary` で保護され、単一プラグインの不具合で本体が落ちることはありません。

---

## 拡張機能エコシステム

OpenFlux Hub は `OpenFlux-Hub` 組織配下で **コアホスト + 独立拡張リポジトリ** の構成を採用しています：

| リポジトリ | 種別 | 役割 |
| :--- | :--- | :--- |
| [`openflux-hub`](https://github.com/OpenFlux-Hub/openflux-hub) | コアホスト | 内蔵ドライバ 0 の本体、テーマエンジン、`af-ext://` ランタイム、Ed25519 検証 |
| [`extension-registry`](https://github.com/OpenFlux-Hub/extension-registry) | ストア索引 | 公式署名済み `registry.json` と `.afext` 拡張パッケージ配信 |
| [`ext-sparklink-keyboard`](https://github.com/OpenFlux-Hub/ext-sparklink-keyboard) | デバイス拡張 | SparkLink 系磁気スイッチキーボード WebHID ドライバ |
| [`ext-mchose-keyboard`](https://github.com/OpenFlux-Hub/ext-mchose-keyboard) | デバイス拡張 | MCHOSE キーボードシリーズ WebHID ドライバ |
| [`ext-mchose-mouse`](https://github.com/OpenFlux-Hub/ext-mchose-mouse) | デバイス拡張 | MCHOSE ワイヤレスマウス＆マグネットドック WebHID ドライバ |
| [`feat-auto-switch`](https://github.com/OpenFlux-Hub/feat-auto-switch) | 機能拡張 | アクティブアプリ連動でオンボードプロファイルを自動切替 |
| [`feat-gif-lighting`](https://github.com/OpenFlux-Hub/feat-gif-lighting) | 機能拡張 | ブランド横断 GIF／画像リアルタイムライティング配信 |
| [`feat-rgb-sync`](https://github.com/OpenFlux-Hub/feat-rgb-sync) | 機能拡張 | マルチブランド RGB 同期無限キャンバス、画面カラー取得、WASAPI オーディオ連動 |

> 関連ドキュメント：[組織分倉・公開ガイド](docs/COMMUNITY_ORG_GUIDE.md) · [Extension SDK v1](docs/extension-sdk/EXTENSION_SDK_V1.md) · [AI 新デバイス対応ガイド](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)

---

## ダウンロードとインストール

本体インストーラーとリリースノートは **Releases** ページで配布しています。

| 配信チャネル | 推奨環境 | 内容 |
| :--- | :--- | :--- |
| **[GitHub Releases (Latest)](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest)** | グローバル | 公式 Windows インストーラーおよびリリースノート |
| **中国本土向け高速ミラー（Tencent CNB）** | 中国本土 | [CNB 本体ミラー](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) · [CNB 拡張ミラー](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) — 大容量ファイルと `.afext` を **Tencent Cloud CNB** から高速配信 |

### 1. 本体のインストール（Windows 10 / 11）

#### 方法 A：セットアップウィザード（推奨）
1. [GitHub Releases](https://github.com/OpenFlux-Hub/openflux-hub/releases/latest) または [CNB 本体ミラー](https://cnb.cool/OpenFlux-Hub/openflux-hub/-/releases) から最新の `OpenFlux-Hub_Setup_v*.exe` をダウンロードします。
2. インストーラーを起動し、案内に従ってインストールを完了します。
3. **OpenFlux Hub** を起動すると、内蔵ドライバ 0 のクリーンなベース画面が開きます。

#### 方法 B：ポータブル版
1. Releases ページに配布されているポータブル `.zip` をダウンロードします（提供時）。
2. 任意のフォルダに展開します（`C:\Program Files\` 配下は非推奨）。
3. `OpenFlux Hub.exe` を直接起動します。削除時はフォルダを消すだけです。

> [!NOTE]
> **Windows SmartScreen の表示について**：本プロジェクトは個人・コミュニティによるオープンソースビルドであり、商用コード署名証明書は未購入です。「Windows によって PC が保護されました」と表示された場合は **「詳細情報」→「実行」** を選択してください。すべての公式リリースには検証用 `SHA-256` ハッシュを添付しています。

---

### 2. 拡張パッケージ（`.afext`）の導入

#### 方法 A：アプリ内「拡張機能ストア」からワンクリック導入（推奨）
1. **OpenFlux Hub** を開き、**「拡張機能ストア」** へ移動します（対応デバイス接続時の案内からも開けます）。
2. 必要なデバイス拡張（`ext-*`）または機能拡張（`feat-*`）のインストールボタンを押します。
3. **`SHA-256 + Ed25519` 署名検証** の後にホットロードされ、**アプリ再起動なし**ですぐ利用できます。

#### 方法 B：ローカル `.afext` のオフライン導入
1. [extension-registry Releases](https://github.com/OpenFlux-Hub/extension-registry/releases) または [CNB 拡張ミラー](https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases) から `.afext` を取得します。
2. 本体の **「拡張機能管理」→「ローカル拡張を読み込む」** から `.afext` ファイルを選択します。

> [!TIP]
> **残骸ゼロ**：すべての拡張は個別に有効化・無効化・削除できます。無効化するとハードウェアリースとバックグラウンド取得を即時解放します。公式ストア以外の未署名パッケージには警告が表示されるため、信頼できる提供元のものだけを導入してください。

---

### 3. アップデートとアンインストール

- **分離アップデート**：本体と各 `.afext` 拡張は独立して更新され、**バックグラウンドでの無断ダウンロードは行いません**。
- **クリーンアンインストール**：本体は Windows の **「設定 → アプリ → インストールされているアプリ」** から削除（ポータブル版はフォルダ削除）でき、拡張単体はアプリ内の **「拡張機能管理」** からいつでも削除できます。

---

## 開発者ガイド

> 開発者・拡張機能作者・ソースビルド希望者向けのご案内です。詳細は [docs.openflux.work](https://docs.openflux.work/) をご覧ください。

### ディレクトリ構成

```text
source/
  electron/            Electron メインプロセス、af-ext:// サンドボックス、Ed25519 検証、IPC / OpenRGB / MCP 連携
  src/                 React 19 + Tailwind CSS v4 UI、テーマエンジン、UI-Kit、Capability Bus
    modules/           各ブランドプロトコル・機能拡張ソースおよびテンプレート (_template)
  native/              軽量 Rust デーモン (openflux-daemon) およびウィンドウ監視 (astraflux-watcher)
  tests/               550+ 件のユニット／テーマ回帰テスト (tests/unit/*.test.mjs &amp; tests/theme/*.test.mjs)
  tools/               verify-ext.mjs (6項目ゲート)、.afext ビルド、プッシュ前チェック等のツール
docs/                  Extension SDK v1、Theme SDK、Rust デーモン設計、MCP ガイド、組織運用規約
tools/ai-adapter-kit/  インストール不要の WebHID 指紋プローブと 5 ステップ AI 対応プロンプト
software/              正式版 OTA マニフェスト (manifest.json) と更新履歴
release-links/         各チャネルのダウンロードリンクと SHA-256 一覧
```

### ソースからのビルドとテスト

必要環境：`Windows 10 / 11 (x64)`、`Node.js 22+`（任意：ネイティブデーモン用に `Rust stable`、インストーラー作成用に `Inno Setup 6`）。

```powershell
# 1. 依存関係のインストール
cd source
npm install

# 2. 開発サーバー起動 / 本番ビルド
npm run dev
npm run build

# 3. 550+ 件のユニット・テーマ回帰テストを実行（GitHub Actions CI と同等）
npm test
```

```powershell
# 単一拡張ディレクトリまたは .afext に 6 項目セキュリティ検証を実行
npm run verify:ext -- src/modules/mchose-keyboard

# 単一拡張を ESM バンドル＆ .afext パッケージ化
node tools/build-afext.mjs src/modules/mchose-keyboard

# 任意：ローカル pre-push チェックフックを有効化（リポジトリルートで実行）
git config --local core.hooksPath .githooks
```

<details>
<summary><b>任意：Rust ネイティブデーモンのビルド</b></summary>

```powershell
cd source/native/openflux-daemon
cargo build --release

# 補助スクリプトでビルド＆ source/electron/bin/ へ同期することも可能です
node source/tools/build-native-daemon.mjs
```

</details>

### 仕様書・コントリビューション窓口

| ドキュメント | 内容 |
| :--- | :--- |
| **[コントリビュートガイド](CONTRIBUTING.md)** | マルチリポジトリ連携、PR 手順、コードチェックとルール |
| **[セキュリティポリシー](SECURITY.md)** | 脆弱性の非公開報告窓口、サポート対象バージョン、サンドボックス境界 |
| **[AI 新デバイス対応ガイド](docs/extension-sdk/AI_DEVICE_ADAPTER_GUIDE.md)** | 6 ステップ対応ループ、実機レス Mock 検証、開始プロンプトと最小例 |
| **[受入チェックリスト＆UI 仕様](docs/extension-sdk/DEVICE_ACCEPTANCE_CHECKLIST.md)** | リードバック書込検証、複数配列検出、UI/バックエンド分離原則 |
| **[AI 向け索引 (`docs/llms.txt`)](docs/llms.txt)** | AI コーディングツール向けのドキュメントマップ・CLI・安全基準 |
| **[Extension SDK v1](docs/extension-sdk/EXTENSION_SDK_V1.md)** | マニフェスト、Capability Bus、UI Slots、ライフサイクル契約 |
| **[組織運用・パッケージ公開ガイド](docs/COMMUNITY_ORG_GUIDE.md)** | 分倉構成、PR 6 項目ゲート、Tencent CNB 署名リリース手順 |
| **[AI アダプターキット](tools/ai-adapter-kit/README.md)** | インストール不要 WebHID 指紋プローブと 5 ステップ対応手順 |
| **[Theme SDK 仕様](docs/theme-sdk/THEME_SDK_SPEC.md)** | コンポーネント分離、デザイントークン、`.af-theme.json` 仕様 |
| **[Rust ネイティブデーモン設計](docs/NATIVE_DAEMON_ARCHITECTURE.md)** | アクティブ監視、WASAPI ループバック、画面サンプリングとローカル IPC |
| **[AI MCP 連携ガイド](docs/MCP_INTEGRATION_GUIDE.md)** | 12 種の AI クライアント設定例とオフライン安全ライティング制御 |

---

## コミュニティ

- **QQ グループ**：**`1131310645`**（[QQ で参加する](https://qm.qq.com/cgi-bin/qm/qr?k=7RG3iDSoQvmEPAic1ZzNYVLRObp4GZOK&jump_from=webapi&authKey=Xlf2ahwjHImCM02F6DctGvq6spka6sqGE3qLI/msv6ZsqKgaiOh5ol1IHVI0LmBI)）
- **ディスカッション・アイデア投稿**：[GitHub Discussions](https://github.com/OpenFlux-Hub/openflux-hub/discussions)
- **不具合報告・機能要望**：[GitHub Issues](https://github.com/OpenFlux-Hub/openflux-hub/issues)
- **公式連絡メール（提携・セキュリティ・組織窓口）**：[`contact@openflux.work`](mailto:contact@openflux.work)

---

## サポートとスポンサー

**OpenFlux Hub** がデスクトップ環境の整理に役立ちましたら、継続開発と検証用実機の確保をご支援いただけると幸いです：

<div align="center">

| WeChat チップ | Afdian |
| :---: | :---: |
| <img src="logo/wechat_sponsor.png" alt="WeChat Tip QR Code" width="200" /> | <a href="https://afdian.com/a/Kutaze" target="_blank" rel="noopener noreferrer"><img src="docs/assets/afdian-card-kutaze.png" alt="Afdian Creator Card - Kutaze" width="256" /></a> |
| **Kutaze (WeChat)** | [Afdian ページへ (`afdian.com/a/Kutaze`)](https://afdian.com/a/Kutaze) |

</div>

> 本プロジェクトは完全無料の非営利オープンソースプロジェクトであり、ライセンスキー等は不要です。公式窓口は **QQ グループ（`1131310645`）**、GitHub Issues / Discussions、および **`contact@openflux.work`** のみです。

### スポンサーの皆様

OpenFlux Hub をご支援くださる皆さまに感謝いたします。下記アバターウォールをクリックすると、[公式サイトのスポンサー一覧](https://openflux.work/en/#/sponsor)へ移動します。

<div align="center">
  <a href="https://openflux.work/en/#/sponsor" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/sponsors.svg" alt="OpenFlux Hub Sponsors" />
  </a>
</div>

---

## 謝辞とライセンス

- **プロトコル・デザイン参考**：[sparklinkplayjoy/keyboard-docs](https://github.com/sparklinkplayjoy/keyboard-docs) · [Octans](https://github.com/s0ng1v/Octans) · [OpenRGB](https://gitlab.com/CalcProgrammer1/OpenRGB) · [Duoasa/QuotaView](https://github.com/Duoasa/QuotaView)
- **主要技術スタック**：React · Vite · Electron · Rust · Tailwind CSS · Lucide Icons · [KeyCheck](https://keycheck.online/)
- **ライセンス**：[MIT License](LICENSE) の下で公開されています。
- **ブランドについて**：`OpenFlux Hub` の名称・ロゴ・ビジュアル資産はメンテナーに帰属します。フォークや再配布時は別名称・別アイコンをご使用ください。
- **免責事項**：本プロジェクトは独立したコミュニティ製オープンソースソフトウェアであり、いかなる周辺機器メーカーとも公式な提携関係はありません。各商標は互換性説明の目的でのみ記載されています。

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

## コントリビューター (Contributors)

[OpenFlux-Hub](https://github.com/OpenFlux-Hub) 配下の全リポジトリに貢献いただいた開発者の皆さまに感謝いたします。

<div align="center">
  <a href="https://github.com/OpenFlux-Hub" target="_blank" rel="noopener noreferrer">
    <img src="https://api.openflux.work/v1/contributors.svg" alt="OpenFlux-Hub Organization Contributors" />
  </a>
</div>
