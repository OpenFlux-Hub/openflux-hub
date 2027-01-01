const __loc = {
  common: {
    confirm: '確認',
    cancel: 'キャンセル',
    save: '保存',
    close: '閉じる',
    success: '成功',
    warning: '注意',
    error: 'エラー',
    info: '情報',
    loading: '読み込み中...',
    comingSoon: '近日公開',
    underDevelopment: '開発中',
    refresh: '更新',
    copy: 'コピー',
    copied: 'コピーしました',
    ready: '準備完了',
    connected: '接続済み',
    disconnected: '未接続',
    back: '戻る',
    all: 'すべて',
    delete: '削除',
    reset: 'リセット',
    edit: '編集',
    search: '検索',
    unknown: '不明',
    enabled: '有効',
    disabled: '無効',
    export: 'エクスポート',
    import: 'インポート',
    previewDisplay: 'プレビュー：',
    actuationPoint: 'アクチュエーション',
    rapidTrigger: 'ラピッドトリガー (RT)',
    deadzone: 'デッドゾーン',
    selectAll: 'すべて選択',
    invertSelect: '選択を反転',
    selectWASD: 'WASD ストップ',
    clearSelect: '選択解除',
    restoreDefault: 'デフォルトに戻す',
    selected: '選択中',
    keysSelected: '{count} キー',
    selectedKey: '選択中のキー',
    selectedEdit: '選択して編集',
    defaultKey: '標準キー',
    usbConnected: 'USB 接続済み',
    waitingUsb: 'USB 接続待機中',
    pollingRate: 'ポーリングレート',
    max: '最大',
    appNameSuffix: 'OpenFlux Hub',
  },
  nav: {
    home: 'デバイスホーム',
    trigger: 'トリガー設定',
    deadzone: 'デッドゾーン',
    switch: 'キースイッチ',
    lighting: 'ライティング',
    keybinds: 'キー割り当て',
    performance: 'パフォーマンス',
    advanced: '高度な機能',
    macro: 'マクロ管理',
    profile: 'プロファイル',
    settings: '基本設定',
    notifications: '通知設定',
    feedback: 'フィードバック',
    updates: 'ソフトウェア更新',
    about: 'ドライバー情報',
  },
  app: {
    hubTitle: 'OpenFlux Hub',
    nearlinkCenter: 'デバイス接続管理センター',
    communityGroup: 'コミュニティ',
    updateAvailable: 'アップデートあり',
    themeToggle: 'ダーク / ライトテーマ切替',
    globalSettingsTooltip: '一般設定 / 通知 / アップデート / アバウト',
    minimize: '最小化',
    maximize: '最大化',
    unmaximize: '元に戻す',
    close: '閉じる',
    switchLayout: '物理キー配列切替',
    switchPhysicalLayout: '物理キー配列切替',
    resetStandardLayout: '標準配列に戻す',
    standardProfilePreset: '標準プロファイル',
    profile1: 'プロファイル 1',
    profile2: 'プロファイル 2',
    profile3: 'プロファイル 3',
    profile4: 'プロファイル 4',
    deviceHome: 'デバイスホーム',
    switchDevice: 'デバイス切替:',
    detectedDevices: '検出されたデバイス',
    devicesUnit: '台',
    currentTag: '現在',
    scanAuthorizeNew: '+ 新しいデバイスをスキャン / 認識',
    configGroup: '設定',
    profileManagement: 'プロファイル管理',
    profileSlots: '4 スロットオンボード',
    profileNum: 'プロファイル {n}',
    fullKeyCalibBtn: '全キーキャリブレーション',
    snPrefix: 'SN',
    snCopyTitle: 'クリックしてシリアル番号をコピー: {sn}',
    snNotRead: 'SN 未取得',
    snCopySuccess: '工場出荷時 SN をコピーしました：{sn}',
    groupCopyTitle: 'コミュニティ QQ：1131310645 (クリックでコピー)',
    groupCopySuccess: 'コミュニティ番号をコピーしました：{num}',
    switchDeviceTitle: '接続済みデバイスの確認または追加/手動認識',
    chipInfoTitle: 'ハードウェア仕様およびチップ情報の確認',
    pluggedInRate: 'USB 8KHz',
    connectDevice: '接続する',
    rateHz: '{rate}Hz',
  },
  home: {
    myDevices: 'マイデバイス',
    sparklink: 'OpenFlux Hub',
    subtitleConnected: '{count} 台のデバイスが接続中',
    subtitleEmpty: 'デバイスが未接続です。USB ケーブルを挿入してください',
    scanBtn: 'デバイスを検索',
    scanningBtn: '検索中...',
    scanBtnTitle: '接続されているすべての USB HID デバイスを再検索',
    autoListen: '自動検出が動作中',
    enterDriver: '設定画面へ',
    connectNow: '接続する',
    connected: '接続中',
    inactive: '未アクティブ',
    addDevice: 'デバイスを追加',
    addDeviceTitle: 'デバイス追加画面を開き、USB HID デバイスをスキャンまたは手動認識',
    addDeviceDesc: 'USB 経由で磁気軸キーボード / 自作基板 / データベース手動認識',
    emptyTip: '認識されたデバイスがありません ·「デバイスを追加」からキーボードをペアリングしてください',
    tipPrefix: 'ヒント：',
    tipContent: '最適な安定性と体験のために、Windows / macOS でのご利用を推奨します',
    copyright: '個人開発者オープンソースプロジェクト · カスタム周辺機器ツール',
    authorLinkTitle: '開発者 乐禾泽 (Kutaze) のホームページと情報を見る',
    scanToast: '接続中のデバイスを自動検索しています...',
    connectingToast: '{model} に接続中...',
  },
  calibration: {
    title: 'キースイッチ全キーキャリブレーション',
    selectAxisSku: '校正対象の軸モデル SKU を選択',
    officialV3Mapping: '公式 V3 マッピング',
    progress: '進捗',
    keysUnit: 'キー',
    collapseInstructions: '説明を閉じる',
    expandInstructions: '校正の説明',
    collapseInstructionsTitle: '校正の説明を折りたたむ',
    expandInstructionsTitle: '校正の説明を展開する',
    hwCalibration: 'ハードウェア校正',
    restartCalib: '再キャリブレーション',
    exitCalib: '校正を終了',
    simNotice: 'ローカルシミュレーションモードで実行中。キーを押すとリアルタイムのホールストローク波形と断面アニメーションが表示されます。USB 接続時は自動的にハードウェアへ切り替わります。',
    simReady: 'シミュレーション準備完了',
    notesTitle: '校正時の注意事項',
    notesDesc: '白色キー（赤文字）は未校正、青色塗りは過去の校正履歴あり、緑色塗りは今回の校正完了を示します。キーを底まで押し込むと校正完了します。',
    uncalibrated: '未校正',
    calibratedSuccess: '校正完了',
    statusPending: '未校正',
    statusPreviouslyCalibrated: '校正済み',
    statusCompleted: '完了',
    legendUncalibrated: '未校正',
    legendUncalibratedDesc: '白色キー・赤文字表示',
    legendCalibrated: '校正済み',
    legendCalibratedDesc: '青色塗り・履歴あり',
    legendCompleted: '校正完了',
    legendCompletedDesc: '緑色塗り・今回完了',
    totalCalibratedCount: '累計校正済み',
    stepsTitle: '校正手順',
    stepsDesc: 'キーボードを水平な机に置き、動かさないでください。対象のキーを底まで長押しして緑色に変われば完了です。',
    step1Title: 'ステップ 1',
    step1Desc: '水平にして動かさない',
    step2Title: 'ステップ 2',
    step2Desc: '底まで長押し',
    step3Title: 'ステップ 3',
    step3Desc: '緑色で完了',
    waveformTitle: 'ストローク深度リアルタイム波形モニター',
    currentKeyLabel: '現在のキー:',
    currentDepthLabel: '現在の深度:',
    noneKey: 'なし',
    realtimeMonitor: 'キーリアルタイム校正モニター',
    pressPrompt: '物理キーボードのキーを押してください...',
    calibStatusCalibrated: '校正済み',
    calibStatusCalibrating: '校正中',
    realtimeDepth: 'リアルタイムストローク',
    currentHallReading: '現在のホール値',
    hallBaseline: '基準',
    completedKeys: '完了したキー',
    overallProgress: '全キー校正進捗',
    markAllCalibrated: 'すべて校正済みにする',
    markAllTooltip: '全キーを校正済みとして一括マーク',
    maxTravelPrefix: '最大',
  },
  settings: {
    title: '全体設定',
    general: '一般設定',
    notifications: '通知設定',
    feedback: 'フィードバック',
    updates: '更新センター',
    about: 'ドライバー情報',

    // 一般
    startup: '起動設定',
    autoLaunch: 'システム起動時に自動実行',
    launchMinimizeToTray: '起動時にトレイへ最小化',
    whenClose: 'ウィンドウを閉じる時',
    exitApp: 'アプリを完全に終了',
    minimizeToTray: 'トレイに最小化し、バックグラウンドを維持',
    autoUpdate: 'ホーム更新通知',
    autoUpdateDesc: '起動時に軽量なバージョン情報のみを確認し、トップバーに更新バッジを表示します（バックグラウンド自動ダウンロードは行いません）',
    showHomeUpdateNotice: 'ホーム画面に更新通知を表示',
    showHomeUpdateNoticeDesc: 'トップバーに更新バッジを表示します。オフにしてもバックグラウンド準備や手動確認には影響しません',
    bgReadyBadge: '準備完了',
    bgDownloadingBadge: 'バックグラウンド取得中',
    goInstallReadyUpdate: '更新センターで今すぐインストール',
    installReadyAppUpdate: '今すぐ上書きインストール（取得済み）',
    launchingReadyUpdate: '事前ダウンロード済みのインストーラーを起動しています...',
    toastShowHomeUpdateNoticeOn: 'ホームの更新通知バッジを表示します',
    toastShowHomeUpdateNoticeOff: 'ホームの更新通知バッジを非表示にしました（設定画面からいつでも確認可能）',
    viewHistory: 'バージョン履歴を表示',
    language: '言語設定',
    languageDesc: 'インターフェース言語の切り替え / Language',
    uiScale: 'UI スケール',
    uiScaleDesc: 'フォントおよび画面全体の表示倍率を調整',
    scaleDefault: '標準 (100%)',
    scale110: '拡大 (110%)',
    scale125: '高精細 (125%)',
    keyTest: 'キーテストツール',
    keyTestDesc: 'キー応答速度とストローク曲線をリアルタイムにテスト',
    startTest: 'テストを開始',
    backToHome: 'ホームに戻る',
    globalParams: 'システム全体設定',
    generalTitle: '一般設定',

    // 通知
    notificationsTitle: '通知設定',
    notificationsSubtitle: 'アプリ内蔵のリキッドガラス HUD · 連続切替を遅延なくスタック表示 · ゲーム画面を邪魔しません',
    previewToastBtn: 'スタック通知テスト',
    previewOsdBtn: 'キー OSD テスト',
    notifyPreviewProfileBody: '【オンボード {index}】に切り替えました',
    launchMinimizeToTrayDesc: '自動起動時にメインウィンドウを開かずシステムトレイへ最小化します',
    notifyFullscreenGuard: 'フルスクリーンゲーム回避保護',
    notifyFullscreenShieldBadge: '4:3 排他保護',
    notifyFullscreenGuardDesc: 'DirectX 排他フルスクリーンや 4:3 解像度切替時は自動で完全サイレント化し、16:9 デスクトップへの強制最小化を防止します。ボーダレス環境ではクリック透過 OSD を表示します。',
    notifyFullscreenModeExclusive: 'スマート保護（排他 / 4:3 のみサイレント）',
    notifyFullscreenModeAll: '全フルスクリーンで通知をミュート',
    toastFullscreenExclusiveOnly: 'スマート保護（排他 / 4:3 フルスクリーン回避）に切り替えました',
    toastFullscreenMuteAll: '全フルスクリーンアプリのサイレント通知に切り替えました',
    notifyManualProfile: '手動プロファイル切替通知',
    notifyManualProfileDesc: 'NearLink 磁気軸キーボード対応',
    notifyAutoProfile: '自動プロファイル切替通知',
    notifyAutoProfileDesc: '自動プロファイル切替を有効にしている場合に動作',
    notifyLockKeys: 'ロックスイッチ切替通知',
    notifyLockKeysDesc: '画面下部の非フォーカス OSD で Caps / Num / Scroll Lock 状態を即時表示',
    notifyLowBattery: '低バッテリー通知',
    notifyLowBatteryDesc: 'バッテリー残量が 10% 未満になった際に警告',
    notifyDisabledTip: 'この機能はドライバー層と統合中であり、今後のファームウェア更新で提供されます',
    notifyLowBatteryLockedTip: 'バッテリー残量検出機能は開発中のため、低バッテリー通知はまだ公開されていません',
    notifyManualDesktopTitle: '手動プロファイル切替',
    notifyManualDesktopBody: '【{slot}】に切り替えました',
    toastNotifyManualOn: '手動プロファイル切替通知を有効にしました',
    toastNotifyManualOff: '手動プロファイル切替通知を無効にしました',
    toastNotifyAutoOn: '自動プロファイル切替通知を有効にしました',
    toastNotifyAutoOff: '自動プロファイル切替通知を無効にしました',
    toastNotifyLockKeysOn: 'ロックスイッチ切替通知を有効にしました (Caps / Num / Scroll Lock)',
    toastNotifyLockKeysOff: 'ロックスイッチ切替通知を無効にしました',
    notifyAutoNeedMasterHint: '自動切替のマスタースイッチは現在オフです。有効にするとルール切替と通知が動作します。',
    notifyGoToAutoSwitch: '自動切替を開く →',
    notifyLockKeyStateOn: '{key} オン',
    notifyLockKeyStateOff: '{key} オフ',

    // 更新
    updateCenterTitle: 'ソフトウェアおよびデバイスライブラリの更新',
    updateCenterSubtitle: 'デュアルクラウド更新：周辺機器データベースのホットパッチ＆アプリ本体の更新',
    clientPrefix: 'クライアント: ',
    libPrefix: 'デバイスライブラリ: ',
    betaChannelTag: 'Beta チャンネル',
    checkBothBtn: 'すべての更新を確認',
    checkingBothBtn: '更新を確認中...',
    updateDesc: '「差分データベースの即時ホット更新」と「本体フルインストーラー更新」に対応。100MB の再インストールなしで新機種・スイッチデータを即座に反映できます。',
    updateDbTitle: 'データベース更新',
    diffChannel: 'ホット更新チャンネル',
    dbDesc: '各配列のキーマップ、LED トポロジ、工場出荷校正値、高精度磁気スイッチのストロークデータを含みます。',
    currentLibVersion: '現在のローカルライブラリ',
    supportedHardware: '収録ハードウェア数',
    supportedAxes: '収録スイッチ数',
    keyboardsUnit: '機種',
    axesUnit: '種類',
    dbUpToDate: 'デバイスライブラリは最新です！',
    checkDbBtn: 'データベース更新を確認',
    pullingDb: 'データベースを取得中...',
    offlineImportBtn: 'オフラインパッケージをインポート (.spkdb)',
    updateAppTitle: 'ソフトウェア更新',
    fullInstallerChannel: 'フルインストーラーチャンネル',
    appDesc: 'Electron クライアント本体、USB/NearLink 低層 HID プロトコルスタック、フロントエンド UI を含みます。',
    currentAppVersion: '現在のドライバーバージョン',
    releaseChannel: 'リリースチャンネル',
    stableRelease: '公式安定版',
    betaChannelActive: 'Beta テスト版 (稼働中)',
    betaChannelPending: 'Beta チャンネル (更新待機)',
    backToRelease: '公式安定版に戻す',
    giteeConnected: 'CNB / GitHub 公式リリースチャンネルに接続済み。下のボタンで照合します',
    giteeBetaConnected: 'CNB / GitHub 公式テストチャンネルに接続済み。下のボタンで照合します',
    checkAppBtn: 'ドライバー更新を確認',
    checkBetaAppBtn: 'Beta 版の更新を確認',
    queryingVersion: 'バージョン照会中...',
    openGiteeReleases: 'リリースページを開く (Gitee Releases)',
    appUpToDate: 'ドライバー本体は最新です',
    newDbFound: '新しいデバイスライブラリがあります',
    applyDbUpdate: 'データベースを即時更新',
    newAppFound: '新しいバージョンのドライバーがあります',
    installAppUpdate: '今すぐ上書きインストール',
    browserDownload: 'ブラウザでダウンロード',
    dbSectionTitle: '周辺機器データベース (ホット更新)',
    appSectionTitle: 'ドライバー本体 (公式リリース)',
    applyDbBtn: 'データベースを即時更新',
    installAppBtn: '今すぐアップデート',
    browserDownloadBtn: 'ブラウザでダウンロード',
    openCnbReleases: 'CNB Releases を開く',
    openReleasesBtn: 'GitHub Releases を開く',
    offlineImport: 'オフラインライブラリをインポート',

    // フィードバック
    feedbackTitle: 'フィードバックおよび不具合報告',
    githubHosted: 'GitHub Issues ホスト',
    githubCenter: 'GitHub Issues フィードバックセンター',
    recommendedChannel: '推奨チャンネル',
    githubDesc: '本ドライバーはオープンソースプロジェクトです。バグ追跡、機能提案、新機種対応のリクエストは GitHub Issues で公開管理されています。',
    submitIssueBtn: '新しい Issue を投稿 (New Issue)',
    viewIssuesProgress: '投稿済み Issue の進捗を見る',
    authorBadge: '作者',
    authorBio: '個人オープンソース開発者 · コミュニティ: 1131310645',
    joinGroupBtn: 'コミュニティに参加',
    openSourceRepo: 'オープンソースリポジトリ',
    quickDraft: 'フィードバック内容の下書き',
    quickDraftTip: '送信すると入力内容が GitHub Issue テンプレートへ自動反映されます',
    draftPlaceholder: '不具合の状況、UI の表示問題、または新機能のご要望を入力してください。送信ボタンで GitHub Issue 画面へ引き継がれます...',
    firmwareNote: '注：キーボード本体のファームウェアは各メーカーが管理しています。こちらはドライバー本体に関するご報告専用です',
    submitToGitHub: 'GitHub Issues へ送信',
    feedbackDesc: '認識の不具合や新機能のご提案がございましたら、開発チームへお気軽にお寄せください',
    feedbackPlaceholder: '発生した問題、再現手順、またはご要望を詳しくご記入ください...',
    submitFeedback: 'フィードバックを送信 (GitHub Issues を開く)',

    // 情報
    aboutTitle: 'OpenFlux Hub について',
    aboutSlogan: 'オープンソース磁気軸・ゲーミングデバイス管理センター',
    aboutAppDesc: 'OpenFlux Hub はカスタム周辺機器向けのサードパーティ製オープンソースドライバー＆設定ツールです。超高ポーリングレート磁気スイッチ、ラピッドトリガー (RT)、シンプルで洗練された操作体験に特化しています。',
    openSourceHome: 'GitHub ホーム',
    sdkSpecs: 'SparkLink SDK 仕様書',
    sponsorSupport: 'スポンサー支援',
    deviceFirmware: 'デバイスファームウェア',
    connectedFirmware: '接続済み (標準ファームウェア)',
    unconnectedDevice: 'デバイス未接続',
    openSourceLicense: 'オープンソースライセンス',
    mitFree: 'MIT License (オープンソース)',
    osLabel: 'OS 環境',
    supportedScheme: '対応エコシステム',
    nearlinkEco: 'カスタム＆次世代ゲーミング周辺機器エコシステム',
    checkUpdateCard: 'アップデート確認',
    getLatestLog: '最新バージョンと更新履歴を取得',
    currentRunningVer: '現在実行中のバージョン',
    latestCloudVer: 'クラウド最新版',
    buildCode: 'ビルド番号: ',
    portableBuild: 'オープンソースポータブル版',
    betaExperience: '先行体験チャンネル',
    versionChangelog: 'バージョン更新履歴',
    betaChangelog: 'Beta 版更新履歴',
    latestTag: '(最新)',
    releaseDate: '公開日：',
    goToUpdateCenter: '更新センターへ移動',
    locateCurrentLog: '現在の更新履歴を表示',
    openReleasePage: 'リリースページを開く',
    acknowledgments: '謝辞',
    coreAuthor: 'コア開発者',
    sdkTechSupport: 'SparkLink SDK 技術サポート',
    acknowledgmentsDesc: 'オープンソースコミュニティおよび SparkLink 技術エコシステムによる通信プロトコルと SDK 仕様の提供に感謝いたします。',
    codeContributors: '主なコード＆設計貢献者',
    sponsorsList: 'スポンサー一覧',
    sponsorsComingSoon: '支援チャンネル準備中',
    sponsorsNotice: 'スポンサー支援チャンネルを準備中です。開設後、支援者リストをこちらに掲載いたします。\nOpenFlux Hub を応援してくださるすべてのユーザーの皆様に心より感謝申し上げます！',
    devAndContact: '開発者・連絡先',
    officialWebsite: '公式サイト',
    contactEmail: '連絡先メール',
    faqTitle: 'よくある質問 (FAQ)',
    openSourceNotice: 'オープンソース表記',
    mitSelf: 'OpenFlux Hub 本体は MIT ライセンスで提供されています',
    totalComponents: '全 48 コンポーネント',
    author: '開発者',
    license: 'ライセンスと謝辞',

    // ログと診断
    logsTitle: '動作ログとトラブルシューティング',
    logsDesc: '動作状態やエラーを自動的にファイルへ保存し、障害調査を容易にします',
    copyDiagBtn: '診断ログをコピー',
    openLogsBtn: 'ログフォルダを開く',
    copyDiagSuccess: '診断レポートをクリップボードにコピーしました！',
    updatesTitle: 'ソフトウェア＆ライブラリ更新',
    updatesSubtitle: 'デュアルクラウド更新：周辺機器データベースのホットパッチ＆アプリ本体の更新',
    driverClient: 'クライアント: ',
    deviceLib: 'デバイスライブラリ: ',
    unitsCount: '種',
    ready: '準備完了',
    viewReleaseDetails: 'リリースページで詳細を見る',
    downloadOfficialInstaller: '公式安定版インストーラーを取得',
    downloadingPkg: 'インストーラーをダウンロード中...',
    copyDiagTooltip: 'システム環境と最近のエラーログを抽出してコピーします',
    openLogsTooltip: 'エクスプローラーでログフォルダを開きます',
    techSupportBadge: 'インターフェース支援',
    authorTitle: 'OpenFlux Hub 個人コア開発者',
    openSourceRepoGithub: 'GitHub リポジトリ',
    nearlinkSdkDoc: 'SparkLink 標準 SDK ドキュメント',
    bilibili: 'Bilibili',
    douyin: 'Douyin',
    betaRelease: 'Beta テスト版',
    allAxesWarningTitle: '全スイッチライブラリ警告',
    allAxesWarningContent: 'スイッチデータは現在の PCB に適合するとは限りません。高磁束スイッチに非対応の PCB では無理に設定しないでください。',
  },
  faq: {
    q1: 'ポーリングレート変更後に自動再接続されないことがあるのはなぜですか？',
    a1: '8KHz / 4KHz / 1KHz への切り替えやケーブルの抜き差し時、MCU は PHY 物理層を自動リセットします。本ドライバーは自動ハンドシェイク監視とステップ再接続機構を備えています。Windows の USB サスペンドが発生した場合は、ケーブルを一度抜き差しするか、ホーム画面の「デバイスを検索」をクリックしてください。',
    q2: 'どのデバイスやキーボードに対応していますか？',
    a2: '高ポーリングレート対応の磁気スイッチキーボードおよびカスタム周辺機器エコシステム（60% / 64 / 68 / 75% / 87 / 98 / 104 配列など）に対応しています。非互換の従来型汎用キーボードは接続・設定の対象外です。',
    q3: 'ソフトウェアがキーボードを検出しない場合はどうすればよいですか？',
    a3: '① 物理接続の確認：純正ケーブルやワイヤレスレシーバーが確実に接続され、切替スイッチが正しいモードでバッテリー残量があるかご確認ください。\n\n② ソリューションの確認：本ドライバーは低遅延ゲーミング磁気軸ソリューション専用であり、一般的な非対応キーボードは検出されません。\n\n③ 新機種の同期：対応チップ搭載機でも未登録の新型・新ロットの場合は、コミュニティの「ハードウェアプローブツール」で HID 記述子と VID/PID を取得して共有いただければ、迅速にデータベースを更新します。',
    q4: '全キーキャリブレーションと RT（ラピッドトリガー）設定は本体に保存されますか？',
    a4: 'はい。キャリブレーションおよびデッドゾーン・AP・RT パラメータはキーボード本体のオンボード Flash に直接書き込まれます。ソフトウェアを終了したり別の PC に接続したりしても設定は維持されます。',
  },
  about: {
    groupFramework: 'アプリケーションフレームワーク＆ランタイム',
    groupUI: 'UI・フロントエンドライブラリ',
    groupComm: 'デバイス通信＆システム統合',
    groupFont: 'フォント＆タイポグラフィ資産',
    licenseSummary: 'OpenFlux Hub は MIT ライセンスのもとでオープンソース公開されています。配布パッケージには以下のオープンソースコンポーネントが含まれており、各リポジトリのライセンス条項に従って提供されています。',
    trademarkNotice: '本プロジェクトは個人およびコミュニティによる独立オープンソース開発であり、公開プロトコルと SDK ドキュメントに基づく技術学習・研究を目的としています。各周辺機器メーカー（SparkLink、MCHOSE、ATK など）の公式ドライバーおよびブランドとは一切関係ありません。各商標・ハードウェア・ファームウェアはそれぞれのメーカーに帰属し、独自に管理されています。',
    viewSourceCode: 'ソースコードを見る (GitHub)',
  },
  betaModal: {
    btnSwitchBeta: 'Beta テスト版に切り替え',
    warningTitle: '重要警告：Beta テスト版チャンネルへの切り替え',
    warningSub: '以下の注意事項およびリスクをよくご確認の上、選択してください',
    risk1Title: 'テスト開発版の安定性は保証されません',
    risk1Desc: 'Beta 版には実験中の最新機能や同期プロトコルが含まれており、未修正のバグ、クラッシュ、設定初期化、または機器の動作異常が発生する可能性があります。日常の安定性を重視される場合は更新をお控えください。テスト版のリスクはお客様自身の責任となり、ソフトウェア障害や機器破損について開発者は一切の責任を負いません。',
    risk2Title: 'アプリ内での正式版へのワンクリックダウングレードは非対応です',
    risk2Desc: 'Beta チャンネルへ切り替えた後は、以降の Beta 版アップデートを受信し続けます。アプリ内で直接以前の正式版へ戻すことはできません。',
    risk3Title: '正式版に戻す方法',
    risk3Desc: '正式安定版へ戻す場合は、現在のドライバーをアンインストールし、公式サイトまたは GitHub Releases から正式版インストーラーを再インストールしてください。',
    agreeDisclaimer: '上記テスト注意事項を読み、Beta版に伴うリスクを自己責任で負うことに同意します',
    cancelBtn: '現在の正式版を維持',
    confirmBtn: '確認して Beta テスト版に参加',
    betaChannelActive: '現在 Beta テストチャンネルを利用中',
    betaChannelActiveDesc: 'Beta アップデートチャンネルを受信しています。正式版に戻す場合は、アンインストールして正式版を再インストールしてください。',
    howToExitBtn: '正式版に戻すには？',
    betaTipTitle: '正式版に戻す手順',
    betaTipDesc: 'Beta 版の設定およびカーネル構造が進んでいるため、アプリ内での直接ダウングレードは行えません。正式版に戻すには、ドライバーを一度アンインストールし、公式サイトから正式版インストーラーをダウンロードしてインストールしてください。',
    gotIt: '理解しました',
  },
  disclaimerModal: {
    stableTitle: 'ご利用にあたって：重要な注意事項および免責事項',
    stableSubtitle: '本バージョンの初回起動です。以下の注意事項をご確認の上、ご利用ください',
    stableItem1Title: '個人開発および非公式声明',
    stableItem1Desc: '本プロジェクトは個人およびコミュニティによる独立オープンソース開発であり、公開プロトコルと技術ドキュメントに基づく学習・研究を目的としています。いかなる周辺機器メーカーおよび公式ドライバーとも提携・関係はなく、対応プロトコルまたは拡張パッケージ導入済みの機器のみをサポートします。',
    stableItem2Title: 'パラメータ設定と操作に関するご注意',
    stableItem2Desc: '高度なキー設定、ストローク感度の調整、ファームウェア通信を行う際は、接続を安定させ、同期中のケーブル抜去や強制終了はお控えください。',
    stableItem3Title: '免責事項',
    stableItem3Desc: '本ソフトウェアは完全な動作保証を行いません。ご利用は自己責任となり、ソフトウェア異常、設定消失、機器破損等について開発者は一切の責任を負いません。',
    stableAgree: '上記注意事項を読み、リスクを理解した上で免責事項に同意します（機器破損等について開発者は責任を負いません）',
    btnStableAccept: '同意して続行',

    betaTitle: '重要警告：Beta 先行開発テスト版へようこそ',
    betaSubtitle: '本ビルドは先行テストバージョンです。以下のリスクと免責事項を慎重にご確認ください',
    betaItem1Title: '個人開発および非公式声明',
    betaItem1Desc: '本プロジェクトは個人およびコミュニティによる独立オープンソース開発であり、公開プロトコルと技術ドキュメントに基づく学習・研究を目的としています。いかなる周辺機器メーカーおよび公式ドライバーとも提携・関係はなく、対応プロトコルまたは拡張パッケージ導入済みの機器のみをサポートします。Beta 版には実験的な最新機能が含まれており、不具合や設定初期化が発生する可能性があります。',
    betaItem1Strong: '日常の安定運用をお求めの方は、Beta 版の利用や更新をお控えください。',
    betaItem2Title: '低層プロトコルおよびハードウェア異常のリスク',
    betaItem2Desc1: 'テスト版には実験的な通信・ファームウェア同期プロトコルが含まれており、特定環境下において',
    betaItem2Strong: 'ソフトウェア障害や機器の動作異常（切断、入力抜け、パラメータ不具合等）を引き起こす可能性',
    betaItem2Desc2: 'があります。大会や重要な業務での使用は推奨されません。',
    betaItem3Title: '免責事項および復旧手順',
    betaItem3Desc: 'Beta チャンネルは後続のテスト版更新のみを受信し、アプリ内での直接ダウングレードは行えません（復帰する場合はアンインストール後に正式版を再インストールしてください）。',
    betaItem3Strong: '本ソフトウェアは完全な動作保証を行いません。使用を継続することはすべてのテストリスクを自己責任で負うことに同意したものとみなされ、ソフトウェア障害や機器破損について開発者は一切責任を負いません。',
    betaAgree: 'Beta 先行開発版のリスクを理解し、ソフトウェア異常や機器破損について開発者は責任を負わないことに同意します',
    btnBetaAccept: 'リスクを理解した上で、同意して続行',

    btnDecline: '拒否してアプリを終了',
    declineTip: '免責事項に同意せずアプリケーションを直ちに終了します',
  },
  device: {
    scanPrompt: 'NearLink ワイヤレスレシーバーまたは USB ケーブルを接続してください',
    connecting: 'デバイスと高速通信を確立中...',
    connectedMsg: '低遅延通信に成功しました。オンボード設定を同期しました',
    noDevice: '対応キーボードが検出されません',
    clickToScan: 'スキャンして接続',
    pollingRate: 'ポーリングレート',
    travel: 'キーストローク',
    deadzone: 'デッドゾーン',
    rapidTrigger: 'ラピッドトリガー (RT)',
    furyMode: '高性能モード',
    profileName: '現在のプロファイル',
  },
  trigger: {
    title: 'アクチュエーション & RT 設定',
    modeTriggerRT: 'アクチュエーションポイント & RT',
    modeDeadzone: 'トップ／ボトム デッドゾーン & デバウンス',
    modeSwitches: '3D 磁気スイッチ校正・割当',
    currentMode: '現在のモード',
    setAp: 'アクチュエーション設定 (AP)',
    setApDesc: '選択したキーの物理的な反応点（作動点）を設定します',
    selectSwitch: 'スイッチ選択:',
    restoreRecommended: '推奨値に戻す',
    calibrate: 'キャリブレーション',
    travelRange: 'ストローク範囲',
    unselectedKeyPreviewTip: 'キー未選択（ドラッグで打鍵感をプレビュー、キー選択後に反映）',
    restoreRecommendedVal: '推奨値に戻す ({val}mm)',
    rtDynamicReset: 'ラピッドトリガー (RT) 動的リセット',
    pressSensitivity: '押下感度（作動点）',
    releaseSensitivity: '離上感度（リセット点）',
    continuousRt: '連続ラピッドトリガー',
    continuousRtDesc: 'RT ストローク内でも連続的な高速連打リセットを有効にします',
    continuousRtBadge: 'FW ≥ 0.04',
    rtReadyUnselected: 'ラピッドトリガー (RT) 待機中（キー未選択）',
    rtEnabledForKeys: 'ラピッドトリガー (RT) 有効 ({count} キー)',
    rtDisabled: 'ラピッドトリガー (RT) 無効',
    continuousRtOn: '連続 RT 有効',
    continuousRtOff: '連続 RT 無効',
    advancedSettings: '詳細設定',
    advancedSettingsDesc: 'キーごとのデッドゾーンと感度精度をカスタマイズ',
    deadzoneSetting: 'デッドゾーン設定',
    settingBtn: '設定',
    furyModeTitle: '高性能モード',
    furyModeDesc: '有効にすると 0.001mm 単位の極限感度調整が可能になります。スイッチ交換後は手動校正を推奨します',
    rtPressPrecision: 'RT 押下精度',
    rtReleasePrecision: 'RT 離上精度',
    unlockExtremeHint: '高性能モードを有効にして極限精度を解放',
    antiGhostSwitch: '誤入力防止最適化',
    antiGhostTooltip: '極限精度でオフにすると自己反応（チャタリング）が起きる場合があります。電源オフで自動的にオンへ戻ります',
    advancedReady: '詳細パラメータと精度設定の準備完了',
    standardSampling: '標準サンプリング',
    furyActive: '高性能モード稼働中',
    furyOnToast: '高性能モードを有効にしました（0.001mm 精度解放）',
    furyOffToast: '高性能モードを無効にしました',
    pressAnyKeyTip: 'キーボードの任意のキーを押すと、上の図でリアルタイムにストロークを確認できます。',
  },
  deadzoneTab: {
    initialTitle: '初期デッドゾーン（トップデッドゾーン）',
    initialDesc: 'キーが最上部へ戻る際の無効ストローク。指を置いた際の誤入力を防止します。',
    topZeroWarning: 'トップデッドゾーン 0 は誤入力しやすいため慎重に設定してください',
    bottomTitle: 'ボトムデッドゾーン（底打ちデッドゾーン）',
    bottomDesc: '底打ち時のホール波形ブレを吸収するバッファ領域。バウンスによる誤リセットを防ぎます。',
    bottomZeroWarning: 'ボトムデッドゾーン 0 は入力途切れの原因になるため慎重に設定してください',
    quickPreset: 'クイックプリセット',
    extremePreset: '極限 0.00mm',
    recommendedPreset: '推奨 {val}mm',
    extremeModeTitle: 'エクストリームモード（0.00mm デッドゾーン解放）',
    extremeModeDesc: '有効にすると最小 0.00mm のゼロデッドゾーン設定が解放されます。',
    filterTitle: 'ハードウェアデバウンスフィルター',
    filterDesc: 'チップ内蔵デジタルカルマンフィルターで机の振動や温度ドリフトを抑制します。',
    extremeStatusLabel: '極限デッドゾーン状態：',
    unlockedZero: 'ゼロデッドゾーン解放済み',
    standardSafe: '標準セーフデッドゾーン',
    driftSuppressionLabel: 'ゼロ点温度ドリフト抑制：',
    realtimeActive: 'リアルタイム校正有効',
    syncedRealtime: 'デッドゾーン設定がリアルタイムで同期されました',
  },
  lighting: {
    title: 'ライティング設定',
    mainBacklightRgb: 'メインバックライト · キー別 RGB',
    underglow: 'アンダーグロー装飾ライト',
    independentRgb: '独立 RGB',
    mainKeyboard: 'メインキーボード',
    accentLight1: '装飾ライト 1',
    spacebar5Leds: 'スペース 5LED 独立',
    paintAll: '全キー配色',
    clearPaint: '配色クリア',
    singleColorFineTune: '単色 / 配色微調整',
    clearCustomLight: 'カスタム配色を消去',
    lightingMode: '発光エフェクト',
    brightness: '明るさ',
    speed: '速度',
    flowDirection: '流れる方向',
    fixedStatic: '固定点灯（方向なし）',
    flowForward: '順方向フロー',
    flowBackward: '逆方向フロー',
    colorPalette: 'エフェクトカラー（レインボー）:',
    resetPreset: 'プリセット初期化',
    fullColorFlow: 'フルカラーフロー',
    syncedRealtime: 'ライティング設定がリアルタイムで同期されました',
    upperLamp: '北向き LED',
    lowerLamp: '南向き LED',
    rgbEngineBadge: 'デュアル高速 RGB レンダリングエンジン',
    rainbowFlowBadge: 'レインボーストリームモード',
    effectsStripOnly: 'ライト効果（4種の専用ストリップモード）',
    stripProtocol: 'ARGB 拡散制御プロトコル',
    fullSpectrumStatic: 'フルスペクトラム点灯',
    rainbowFlow: 'レインボーフロー',
    singleColorStatic: '単色常時点灯',
    pureDynamicFlow: '単色ダイナミックフロー',
    singleDynamicMode: '単色ダイナミックモード',
    speedAndBrightness: '速度と明るさ',
    switchLabel: '電源:',
    stripBrightness: 'ストリップ明るさ',
    stripSpeed: 'ストリップ速度',
    rotationDirection: '回転方向',
    clockwise: '時計回り',
    counterClockwise: '反時計回り',
    underglowColor: 'アンダーグロー色',
    effectColor: 'エフェクトカラー',
    fineTuningLeft: '左側で微調整中',
    fullSpectrum: 'フルスペクトラム',
    pureDynamic: '単色ダイナミック',
    stripSyncedRealtime: 'ストリップライティングがリアルタイムで同期されました',
    tipLighting: 'ヒント：左クリックで個別キーの色を変更、右クリックでカスタム色を解除できます。',
    tipStrip: 'ヒント：左クリックで LED の色を変更、右クリックでクリア。下でストリップ専用モードや速度を調整できます。',
    indivRgbSingleKey: '独立 RGB キー別発光',
    effects: {
      L1: '常時点灯',
      L2: '随波逐流',
      L3: '潮起潮落',
      L4: 'リップル',
      L5: '回転ストーム',
      L6: 'ラッキーレインボー',
      L7: 'カラーボルテックス',
      L8: 'シャイニング虹彩',
      L9: 'スパークルグロウ',
      L10: 'ムービングペイン',
      L11: 'フローイング',
      L12: 'サインウェーブ',
      L13: 'モザイク',
      L14: 'ブロッサム',
      L15: 'レインフォール',
      L16: 'シェイプシフト',
      L17: 'スノートレイル',
      L18: 'スノープラム',
      L19: 'レーザービーム',
      L20: 'ウォーターリップル',
    },
  },
  keyRemap: {
    title: 'キーリマップ設定',
    tipKeybinds: 'ヒント：上で対象キーを選択し、下の置換キーをクリックすると即座に割り当てられます。右クリックで元に戻します。',
    mappedKey: '割り当て済み',
    dragOrClickTip: '下のキーをドラッグまたはクリックして、上の選択キーを即座に置き換えます',
    noKeySelectedTip: 'ヒント：上のキーボードでまだキーが選択されていません',
    dualSystemTip: 'Windows と macOS のデュアル配列切替に対応 (Cmd ⌘ / Option ⌥)',
    syncedToHardware: 'キー割り当てがハードウェアにリアルタイム反映されました',
    searchKeyPlaceholder: 'キーや機能を検索...',
    modifierKeys: '修飾キー',
    triggerKey: 'メインキー',
    apply: '適用',
    restoreDefaultsToast: '[{layer}] を工場出荷時のキー割り当てに戻しました',
    categories: {
      basic: '基本',
      special: '特殊',
      media: 'メディア',
      lighting: 'ライト',
      control: '制御',
      combination: '組合せ',
      mouse: 'マウス',
      macro: 'マクロ',
    },
  },
  macro: {
    title: 'ショートカット & マクロエディタ',
    readFromBoard: '本体からマクロ読込',
    reading: '読み込み中...',
    chipReady: 'オンボードチップ準備完了',
    localStaging: 'ローカル一時保存',
    onboardSynced: 'オンボード同期済み',
    actionsUnit: 'アクション',
    macroList: 'マクロ一覧',
    groupsCount: '全 {count} グループ',
    macroRemark: 'マクロメモ / 別名',
    unrecorded: '未記録',
    recorded: '記録済み',
    remarkPlaceholder: 'メモを入力（例：ストッピング）',
    associateInKeys: 'キー割り当て画面から関連付け可能',
    slotHex: 'スロット: {hex}',
    macroSettings: 'マクロ動作設定',
    modesCount: '6 モード',
    clickExecuteRepeat: 'クリックで実行、繰り返し',
    timesNoClickValid: '回（実行中の再クリック無効）',
    flashing: '書き込み中...',
    modes: {
      mode1: 'クリックで実行し {n} 回繰り返す（実行中の再クリック無効）',
      mode2: 'クリックで実行し、実行中に再クリックすると最初から再実行',
      mode3: 'クリックで実行し、実行中に再クリックすると即座に停止',
      mode4: 'クリックで実行し、実行中に再クリックすると今回のサイクル終了後に停止',
      mode5: '押し続けて連続実行、離すと即座に停止',
      mode6: '押し続けて連続実行、離すと今回のサイクル終了後に停止',
    },
    repeatTimes: '回',
    recordingTitle: 'マクロ記録',
    startRecord: '記録開始',
    stopRecord: '記録停止',
    clear: 'クリア',
    save: '保存',
    defaultDelay: '標準遅延',
    recordTip: '「記録開始」を押してキー入力を記録し、最後に「保存」してください',
    noRecordedActions: '記録されたアクションはありません',
    addKeyboardKey: 'キーアクションを追加',
    keyDown: '押下',
    keyUp: '離上',
    delay: '遅延',
  },
  deviceSettings: {
    firmwareUpgrade: 'キーボードファームウェア更新',
    mcuFirmware: 'MCU ファームウェア: {ver}',
    securityNoticeTitle: 'ファームウェア提供元とセキュリティ説明',
    securityNoticeDesc: 'ハードウェアファームウェアは各メーカーが署名・保守しています。本ドライバーは公式クラウドチャネル (api.sparklinkplayjoy.com) の検証・案内のみを行い、非正規バイナリの書き込みは禁止しています。',
    tipTitle: '推奨事項：',
    tipDesc: '最高の安定性と専用チューニングを得るため、ファームウェア更新は各メーカー公式サイトからの入手・適用を推奨します。',
    modelLabel: 'モデル:',
    mcuIdLabel: 'ボード ID:',
    pcbVerLabel: 'PCB バージョン:',
    vidPidLabel: 'VID:PID:',
    checkOfficialFw: '公式ファームウェアを確認',
    checkingFw: 'ファームウェアを確認中...',
    oemSupportCenter: 'メーカー公式サポートセンター:',
    flashWarningTitle: '書き込み時の安全警告：',
    flashWarningDesc: 'ファームウェア書き込みには 1〜2 分かかります。ブートローダー破損を防ぐため、書き込み中は USB ケーブルを抜いたり電源を切ったりしないでください。',
    maintenanceTitle: 'デバイス保守と緊急リセット',
    emergencyResetTitle: 'キー入力不能の緊急復旧（校正ロック解除 / 作動点復元）',
    emergencyResetDesc: '文字入力が反応しない場合やロック状態になった場合、ロックを解除して推奨作動点 (0.40mm) を復元します',
    emergencyResetBtn: '緊急復旧を実行',
    emergencyRecovering: '緊急復旧を実行中...',
    factoryResetTitle: '工場出荷時設定に初期化',
    factoryResetDesc: 'オンボード Flash を消去し、すべての設定とキーマップを初期状態へ戻します',
    factoryResetBtn: '工場出荷時設定に戻す',
    restoring: '初期化中...',
    softRestartTitle: 'キーボード MCU ソフト再起動',
    softRestartDesc: 'MCU チップをソフトリセットし USB 列挙を再実行します',
    softRestartBtn: '今すぐソフト再起動',
    restarting: '再起動中...',
    rescueTitle: '工場出荷時キャリブレーション再読込（文鎮復旧）',
    rescueDesc: '読み取り専用バックアップ領域から磁気スイッチ基準値を強制再読込し入力を復旧します',
    rescueBtn: '今すぐ復旧',
    rescuing: '校正データを再読込中...',
    rescueSuccessTitle: '復旧コマンドの実行に成功しました',
    rescueSuccessSub: 'キーボード本体の工場出荷バックアップ領域から基準データを再読み込みしました',
    rescueModalPoint1: '磁気スイッチの基準データが工場出荷時のデフォルト値にリセットされました。',
    rescueModalPoint2: 'MCU のコールド再起動後、通常のキー入力が完全に復旧します。',
    rescueModalPowerCycleTitle: '【重要】必ず USB ケーブルを物理的に抜き差ししてください！',
    rescueModalPowerCycleDesc: '磁気センサーのコールドスタートには完全放電が必要です。今すぐ USB ケーブルを抜き、5 秒間待ってから再接続してください。',
    rescueModalClose: '抜き差し完了・入力をテストする',
    notConnectedRescue: 'キーボード未接続です！USB ケーブルで対象のキーボードを接続してください。',
    rescueSuccessToast: '【復旧コマンド完了】USB を抜いて 5 秒待機したあと、再接続してください！',
    rescueFailToast: '校正の再読込に失敗しました。キーボードの物理 Fn + Space を 3 秒長押ししてハードウェア復元もお試しいただけます',
    deviceHardwareParams: 'デバイスハードウェア仕様と SN',
    copySn: 'SN をコピー',
    snCopied: 'コピー済み',
    snLabel: 'ハードウェア SN:',
    mcuVerLabel: 'MCU ファームウェア版:',
    pcbHardwareVer: 'PCB ハードウェア版:',
    hardwareBoardId: 'ハードウェアボード ID:',
    layoutSpecLabel: '配列仕様:',
    commInterfaceLabel: '通信インターフェース:',
    usbSpeedWired: 'USB 高速有線',
    pollingRateMaxLabel: '最大ポーリングレート:',
    driverVersion: 'ドライバーバージョン: {ver} (オープンソース版)',
    softwareAndDbUpdate: 'ソフトウェア & ライブラリ更新',
  },
  switches: {
    title: '磁気スイッチデータベース & 混在設定',
    brandSelection: 'スイッチメーカー選択',
    searchPlaceholder: 'スイッチ名、メーカー、ストローク仕様を検索...',
    browseAllDbBtn: '全スイッチデータベースを閲覧',
    closeAllDbBtn: '専用スイッチライブラリに戻る',
    dedicatedTag: '専用対応',
    dedicatedSupportTitle: '専用最適化サポート（工場検証済み）',
    fullLibraryBrowsingTitle: '全スイッチライブラリ閲覧（専用未紐付）',
    noDedicatedFound: '専用スイッチライブラリが未登録です',
    noDedicatedDesc: '現在のキーボードには専用スイッチライブラリが紐付いていないため、汎用ライブラリを表示しています。',
    probeTip: 'PCB ごとにホールセンサー設計が異なります。検証済みスイッチの選択、または PCB 適応プローブのご利用を推奨します。',
    authDbTitle: '検証済みスイッチパラメータライブラリ',
    authDbDesc: '実測キャリブレーションパラメータで検証済みのスイッチのみを表示しています。',
    currentModelLabel: '現在の機種:',
    factoryDefaultLabel: '工場出荷時:',
    switchesCount: '全 {count} 種類',
    noMatchesFound: '該当するスイッチが見つかりません',
    noMatchesDesc: '現在のカテゴリで「{query}」に一致するスイッチはありません',
    viewAllMatches: '全ライブラリで一致を表示 ({count} 件)',
    unlockSearchPrompt: '【全スイッチデータベースを閲覧】を解除して 220 種類以上を検索 →',
    unlockedFullBadge: '全ライブラリ解放中（クリックで専用ロック）',
    currentSwitchLabel: '現在のスイッチ:',
    syncedHardware: 'スイッチ設定がハードウェアに同期されました',
    riskModalTitle: '他機種向けスイッチライブラリ閲覧のリスク警告',
    riskModalSubtitle: 'このキーボードには工場検証済みの専用スイッチ（{count} 種）が設定されています',
    fullDbWarning: 'PCB ホールセンサーおよびファームウェアとの適合性：専用以外のスイッチは現在の基板・センサーに適合しない場合があります。',
    fluxWarning: '高磁束スイッチ特別警告：非対応の PCB に高磁束スイッチを装着すると、磁気飽和、入力途切れ、復帰不良などが起きる恐れがあります。',
    recoveryGuide: '異常時の復旧手順：問題が生じた場合はいつでも専用ライブラリへ戻し、全キーキャリブレーションを再実行してください。',
    iUnderstand: '理解した上で慎重に設定します',
    cancelReturn: 'キャンセルして戻る',
    acknowledgeRiskUnlock: 'リスクを理解し、全ライブラリを解放する',
    allBrands: 'すべて',
    selectKeysFirstTip: '上のキーボードでスイッチを変更したいキーを選択してからスイッチをクリックしてください！',
    targetKeysCount: '{count} キー選択中',
    noKeysSelectedBadge: 'キー未選択（上のキーをクリックしてください）',
    selectKeysPromptTip: '先に上のキーボードから 1 つ以上のキーを選択してください',
    readyToApplyToKeys: 'スイッチをクリックすると選択中の {count} キーに割り当てます',
  },
  advanced: {
    clickKeyHint: '上のキーボードまたは右のパレットをクリックしてキーを選択',
    advancedKeyBadge: '拡張キー',
    keyConfiguredMode: '設定済みモード',
    chooseConfig: '高度な機能を選択',
    clickForQuickConfig: 'クリックして個別設定へ進む',
    footerHint: '磁気軸高速アルゴリズム · オンボードメモリ',
    hoverPrincipleHint: 'カードにホバーすると仕組みを確認できます',
    configuredKeys: '設定済みの拡張キー',
    noConfiguredKeys: '設定済みの拡張キーはありません',
    noConfiguredKeysDesc: '左のカードをクリックしてキーに高度な機能を割り当ててください',
    restoreDefault: 'デフォルトに戻す',
    clearAll: 'すべて消去',
    keyParamLabel: 'キー:',
    editTooltip: '設定を編集',
    deleteTooltip: '削除',
    maxRules: '最大 20 組のハードウェア同時ルールに対応',
    onboardReady: 'オンボード準備完了',
    keyTest: 'キーテスト',
    physicalPressDisplay: '物理入力リアルタイム表示',
    currentlyPressed: '押下中:',
    waitingPress: 'キー入力待機中...',
    releaseTrajectory: '離上履歴:',
    noHistory: '履歴なし',
    antiGhostPassed: '物理アンチゴースト検証済み',
    editingConfig: '（設定編集中）',
    newConfig: '（新規設定）',
    boundKey: 'バインドキー',
    bindType: 'バインド種別',
    advancedKeyType: '拡張キー種別',
    deleteConfigBtn: '設定を削除',
    confirmBtn: '確定',
    cancelBtn: 'キャンセル',
    triggerDelay: 'トリガー遅延',
    delayTime: '遅延時間',
    clickToEditDelay: 'クリックしてトリガー遅延を編集',
    clickToEditDelayTime: 'クリックして遅延時間を編集',
    triggerTime: '判定時間',
    shallowTravel: '浅押しストローク',
    deepTravel: '深押しストローク',
    setTravel: 'ストローク設定',
    dksDesc: 'DKS 4段階アクションの作動深度を設定',
    basicKeys: '基本文字キー',
    extendedKeys: '拡張キー',
    mouseControl: 'マウス制御',
    dragOrClickAssign: 'ドラッグまたはクリックで割当: {key}',
    principleTitleSuffix: '仕組みの説明',
    loadedKeyInto: 'キー [{char}] を {name} 設定に読み込みました',
    diffKeyWarning: '対向ロック用に異なる 2 つのキーを選択してください（例：A と D）',
    diffKeyRsWarning: 'ラピッドスナップ用に異なる 2 つのキーを選択してください（例：S と W）',
    decreaseVal: '値を減らす',
    increaseVal: '値を増やす',
    clickToInputVal: 'クリックして正確な数値を直接入力',
    waitingKeySelect: 'キー選択を待機中...',
    actionKey: 'アクションキー',
    fourStageBinding: '4段階バインド',
    dksStages: {
      initialPress: '浅押し',
      deepPress: '深押し',
      initialRelease: '浅戻し',
      fullRelease: '全戻し',
    },
    action: 'アクション',
    assignedActionToast: 'アクションキー [{ch}] をアクション {num} に割り当てました',
    pressDown: 'キー押下',
    keyRelease: 'キー離上',
    clickToEditShallow: 'クリックして押下開始の浅ストロークを編集',
    clickToEditDeep: 'クリックして底打ちの深ストロークを編集',
    clickToEditReleaseDeep: 'クリックして離上開始の深ストロークを編集',
    clickToEditReleaseShallow: 'クリックして完全離上の浅ストロークを編集',
    dksHint: 'ヒント：左ドラッグでライン描画／消去、セルをクリックで直接接続できます。',
    selectKey: 'キーを選択してください',
    mptSubDesc: 'このキーを深く押し込むにつれて各段階のキーを順次作動させます',
    mptTriggerConfig: '多段トリガー設定（押下深度に応じて各段階のキーが作動）',
    depthMustIncrease: '深度値は昇順である必要があります',
    mmInputSupport: 'キーボードから直接 mm 数値を入力可能',
    stage: '段階',
    mptFooterHint: '· キーの押し込み深さに応じて設定したキーを順次トリガーします',
    totalTravelRange: '総ストローク範囲: 0.1mm - 4.0mm',
    mtSubDesc: '短押し（タップ）と長押し（ホールド）で別のキーを割り当てます',
    triggerKeyConfig: 'トリガーキー設定',
    tapTrigger: '短押しトリガー',
    triggerTimeLessThan: '判定時間未満',
    clickToEditTriggerTime: 'クリックして判定時間を編集',
    holdTrigger: '長押しトリガー',
    triggerTimeGreaterThan: '判定時間超過',
    endSubDesc: '押下時と離上時でそれぞれ異なるアクションを実行します',
    pressTrigger: '押下トリガー',
    pressTriggerDesc: 'キーを押した瞬間に即座に指定キーを送信します',
    releaseTrigger: '離上トリガー',
    clickToEditTriggerDelay: 'クリックしてトリガー遅延を編集',
    key1: 'キー 1',
    key2: 'キー 2',
    tglSubDesc: 'キーを押すたびに押下ロック／解除を切り替えます',
    tglScenarios: 'トリガーキー設定と活用シーン',
    continuousLockTrigger: '連続ロックトリガー',
    continuousLockDesc: '1 回押すと、物理的に押し続けているのと同様に押下信号を送信し続けます。',
    clickAgainRelease: '再押下で解除',
    clickAgainReleaseDesc: 'もう一度押すと信号を即座に解除します。オートランや連射維持などに最適です。',
    tglFooterHint: '· オートスプリント、継続射撃、スキル長押しなどに最適',
    noPhysicalHold: '物理長押し不要',
    dksTravelModalSubtitle: 'DKS 4段階ストローク作動深度を設定',
    dynamicSchematicNotice: '動的模式図は参考表示です',
    dragInitialShallow: 'ドラッグ調整：押下開始 / 完全離上',
    dragDeep: 'ドラッグ調整：底打ち / 離上開始',
    restoreDefault: 'デフォルトに戻す',
    setInitialPress: '設定（押下開始 / 完全離上）',
    setDeepPress: '設定（底打ち / 離上開始）',
    dksShallowNotice: 'DKS 浅層アクションの作動点（推奨 0.20 ~ 2.00mm）',
    dksDeepNotice: 'DKS 深層アクションの作動点（推奨 2.00 ~ 3.50mm）',
    travelStage: 'ストローク段階',
    pressStart: '押下開始',
    pressBottom: '底打ち',
    releaseBottom: '離上開始',
    releaseFull: '完全離上',
    currentTravel: '現在の位置：',
    finishSetting: '設定完了',
    holdThresholdSetToast: '長押し判定しきい値を {val}ms に設定しました',
    releaseDelaySetToast: '離上トリガー遅延を {val}ms に設定しました',
    delayTimeSetToast: '遅延時間を {val}ms に設定しました',
    selectBoundKeyWarning: 'バインドキーを選択してください',
    selectBoundKeyWarningMPT: 'バインドキーを選択してください（上のキーボードまたはスロットをクリック）',
    depthMustIncreaseWarning: '3つの深度値は必ず前の値より大きくなるよう昇順で設定してください',
    assignAllStagesWarning: '3つの段階すべてにトリガーキーを割り当ててください',
    savedConfigToast: '{name} を保存しキーボードに適用しました',
    deletedConfigToast: '拡張キー設定を削除しキーボードへ同期しました',
    clearedConfigToast: '現在のデバイスの拡張キー設定をすべて消去しました',
    restoredDefaultToast: '工場出荷時に戻しました（拡張キー設定を消去）',
    assignedKeyToSlotToast: 'キー [{ch}] をスロットに割り当てました',
    clickOrDragKeyHint: 'クリック後、下のキー一覧や上のキーボードから選択、または直接ドラッグできます',
    filledKeyToSlotToast: 'キー [{ch}] をスロットに入力しました',
    clickOrDragKeyHint2: 'クリック後、右のパレットや上のキーボードから選択、または直接ドラッグできます',
    filledKeyToTargetToast: 'キー [{ch}] を {label} に入力しました',
    pleaseSelect: '選択してください',
    setAsMainBoundToast: 'キー [{ch}] をメインバインドキーに設定しました',
    selectedPrefix: '選択中: ',
    assign: '割当',
    toBeSelected: '未選択',
    mouseKeys: {
      left: '左クリック',
      right: '右クリック',
      middle: '中クリック',
      forward: '進む',
      back: '戻る',
      scrollUp: '上スクロール',
      scrollDown: '下スクロール',
    },
    tabs: {
      SOCD: { name: '後勝ち優先 (SOCD)', code: 'SOCD', desc: '逆方向入力の競合をインテリジェントに制御' },
      RS: { name: 'ラピッドスナップ (RS)', code: 'RS', desc: '2キーのうちより深く押された方を優先入力' },
      DKS: { name: 'ダイナミックキー (DKS)', code: 'DKS', desc: '1キーの押し込み深度で最大4機能を制御' },
      MPT: { name: '多段トリガー (MPT)', code: 'MPT', desc: '1回の押下で深度に応じて複数コマンドを順次発動' },
      MT: { name: 'モッドタップ (MT)', code: 'MT', desc: '1キーに短押しと長押しの2機能を割り当て' },
      TGL: { name: 'トグル (TGL)', code: 'TGL', desc: 'キーの押下状態を維持・解除切替' },
      END: { name: '離上トリガー (END)', code: 'END', desc: 'キーを離した瞬間に指定キー・機能を発動' },
    },
    principles: {
      SOCD: {
        title: '後勝ち優先 (SOCD)',
        principle: '逆方向入力の競合をインテリジェントに制御',
        features: [
          'A を押し続けたまま B を押すと B を優先出力',
          'A を押し続けたまま B を押しても A を優先出力',
          'A を押し続けたまま B を押すと B を優先出力',
          'A と B を同時に押すと相互にキャンセルして両方出力しない',
        ],
        tip: '一部の競技ゲーム (CS2 等) では SOCD が制限される場合があります。規定をご確認の上ご利用ください。',
      },
      DKS: {
        title: 'ダイナミックキー (DKS)',
        principle: '4段階のストローク検出で単一キーから多重操作を実現',
        features: [
          '1つのキーを押してから離すまでの間に最大4つのアクションを発動可能',
        ],
        tip: 'CS2 でのワンキー・カウンターストレイフやジャンプ投げに活用できます。',
      },
      MPT: {
        title: '多段トリガー (MPT)',
        principle: '1回の押下中に深度段階ごとに異なるコマンドを発動',
        features: [
          '押し込みながら3つのキーを順番に作動させ、戻す際に順番に解除します',
        ],
        tip: 'レースゲームで浅押し微調整／中押し通常／深押し急旋回などに活用できます。',
      },
      MT: {
        title: 'モッドタップ (MT)',
        principle: '短押しと長押しで2つの独立した機能を発動',
        features: [
          '素早いタップでキーA（しきい値未満）、長押しでキーB（しきい値超過）を発動',
        ],
        tip: 'MOBA ゲームでスマートキャストと通常キャストの使い分けに便利です。',
      },
      TGL: {
        title: 'トグル (TGL)',
        principle: 'キーの押下状態をロック・切り替え',
        features: [
          '1回押すと押下状態を維持し、もう一度押すと解除します',
        ],
        tip: '大会の「マクロ禁止」ルールに抵触する可能性があるため、試合前はオフを推奨します。',
      },
      END: {
        title: '離上トリガー (END)',
        principle: 'キーが設定位置まで戻った瞬間にコマンドを発動',
        features: [
          '押下時にキーA、離上した瞬間にキーBを1回発動します',
        ],
        tip: 'osu! などの音ゲーで高速連打の理論限界 BPM 入力に活用できます。',
      },
      RS: {
        title: 'ラピッドスナップ (RS)',
        principle: '相対的な押下深度に基づいて入力を優先制御',
        features: [
          'A・B同時押し時により深く押されたキーを優先。両方底打ち時は両方出力',
        ],
        tip: 'Valorant や CS2 での高速ストッピングに最適です。',
      },
    },
    socdModes: [
      { title: '最後の入力優先（後勝ち）', desc: '後から押したキーが優先し、離すと前のキーが復帰' },
      { title: '絶対優先（キー1優先）', desc: 'キー1は常にキー2より優先' },
      { title: '絶対優先（キー2優先）', desc: 'キー2は常にキー1より優先' },
      { title: 'ニュートラル（相互キャンセル）', desc: '同時押しで相互にキャンセル' },
    ],
    rsModes: [
      { title: '相対動作ストップ（双方向）', desc: '後から押したキーが前のキーを即座にリセット、ゼロ遅延で停止' },
      { title: '絶対ストップ（キー1優先）', desc: 'キー1の入力でキー2を強制中断しリセット' },
      { title: '絶対ストップ（キー2優先）', desc: 'キー2の入力でキー1を強制中断しリセット' },
    ],
  },
  performance: {
    sleepSettings: 'スリープタイマー（分）',
    sleepDesc: '指定時間操作がない場合、ライトは自動的にスリープ状態に入ります',
    neverSleep: 'スリープしない',
    pollingRateTitle: 'ポーリングレート (Hz)',
    pollingRateTooltip: '高いポーリングレートは入力遅延を低減します。16KHz/32KHz 超高レートは専用 USB 3.0 ドライバーと USB 3.0 ポートが必要です',
    pollingRateDesc: 'ポーリングレートを上げることで入力遅延を最小限に抑えます',
    pollingRateDesc32k: 'ポーリングレートを上げることで入力遅延を低減します（16K/32K は USB 3.0 ドライバー必須）',
    requiresUsb3Toast: '{label} 超高ポーリングレートには専用 USB 3.0 ドライバーと USB 3.0 ポートが必要です',
    requiresUsb3BubbleDesc: '超高ポーリングレートには専用 USB 3.0 ドライバーと USB 3.0 ポートが必要です。',
    speedPollingRateLabel: '{label} 超高速ポーリング',
    clickToDownloadUsb3: 'クリックして USB 3.0 ドライバーをダウンロード',
    driverRequired: 'ドライバー必要',
    max: '最大',
    maxDriverFree: 'ドライバー不要最大',
    debounceTitle: 'キーデバウンス最適化',
    debounceDesc: '接点チャタリングによる重複入力を低減します',
    rtStabilityTitle: 'RT 安定性設定',
    rtStabilityDesc: 'RT 応答の積極度を調整します。「極限」側でより高速に、「安定」側で誤作動を抑えます。',
    extreme: '極限',
    balanced: 'バランス',
    stable: '安定',
    stabilityModeTitle: '安定性モード（誤作動防止）',
    stabilityModeDesc: '机の振動や指の微動による誤入力・途切れを抑え、極限感度時の安定性を高めます',
    stabilityActiveBadge: '有効',
    winLockTitle: 'Win キーロック',
    winLockDesc: 'ゲーム中の誤爆を防ぐため Windows キーを無効化します',
    winLockNotice: '注：ソフトウェア制御のロックであり、本体の物理 Fn+Win インジケーターは変更されません。',
    macModeTitle: 'Mac モードに切替',
    macModeDesc: 'デフォルトレイヤーを macOS 配列 (Option/Command 入替) に切り替えます',
    adaptiveCalibTitle: '適応型動的キャリブレーション 2.0',
    adaptiveCalibDesc: '使用中にセンサー基準値のドリフトを自動で補正・最適化します',
    deviceLabel: 'デバイス:',
    currentRateLabel: '現在のレート:',
    latencyApprox: '理論遅延',
    highestHardwareGear: 'ハードウェア最高ランク',
    realtimeSynced: '設定はリアルタイムで自動同期中',
    rateSwitchedToast: 'ポーリングレートを {rate} ({time}ms) に変更しました。再接続中...',
    defaultKeyboard: 'NearLink デバイス',
  },
  profileManager: {
    centerTitle: 'キーボードプロファイル管理センター',
    onboardAndLocal: 'オンボード Flash + ローカルライブラリ',
    centerDesc: 'オンボードスロットはドライバー不要で動作し、ローカルライブラリには無制限にゲーム設定を保存できます',
    importConfigBtn: '設定をインポート',
    newLocalBtn: '新規ローカル保存',
    onboardTitle: 'キーボードプロファイル',
    onboardSlotsCount: 'オンボード 4 スロット',
    onboardTooltip: 'オンボード設定はキーボード本体のフラッシュメモリに保存され、どの PC でもそのまま動作します。',
    onboardSubtitle: 'オンボードスロットの選択・編集（ドライバーなしでも設定が維持されます）',
    currentActive: '現在有効:',
    saveWrite: '保存書込',
    cancel: 'キャンセル',
    rename: '名前変更',
    remarkLabel: '備考：{remark}',
    addRemark: '+ 備考を追加',
    inputRemarkPlaceholder: '備考を入力（任意）',
    currentConfigBadge: '現在の設定',
    dragHint: 'ヒント：右側のローカルプロファイルを上のスロットへドラッグして上書きできます',
    onboardFlashReady: 'オンボード Flash 準備完了',
    localDbTitle: 'ローカル設定ライブラリ（カスタム）',
    localProfilesCount: '{count} 件',
    localDbTooltip: 'ローカル設定は PC 側のアプリに保存され、本体の4スロット枠を消費しません。',
    localDbSubtitle: 'アプリに無制限保存し、必要な時にオンボードへ書き込み・ドラッグ適用できます',
    searchPlaceholder: 'ローカル設定を検索...',
    noMatchingProfiles: '条件に一致するローカル設定がありません',
    clickCreateProfile: 'クリックして新規ローカル設定を作成',
    writeToBoardBtn: '本体へ書込',
    copyDuplicate: '複製',
    deleteFromLocal: 'ローカルから削除',
    dragToLeftHint: '左スロットへドラッグして書込可能 · オフライン安全保存',
    importExistingBtn: '既存の設定ファイルをインポート',
    writeModalTitle: 'キーボード本体へプロファイルを書き込む',
    writeModalDescPrefix: 'ローカル設定',
    writeModalDescSuffix: 'を以下のオンボードスロットへ上書き保存します：',
    slotReplaceDesc: '現在のスロット設定は「{name}」に置き換わります',
    confirmWriteBtn: '書き込んで有効化',
    slotNamePrefix: 'オンボードスロット #',
  },
  calibrationReminder: {
    modalTitle: 'キースイッチ校正のお知らせ',
    detectedKeys: '未校正のキーが検出されました',
    experienceDesc: '最適な磁気スイッチの打鍵感と超高速応答のために',
    keysCount: '{count} キーが未校正',
    detailDesc: '一部のキーでホールセンサーの基準校正が未完了です。正確なアクチュエーションと RT 切断のため、全キーキャリブレーションをおすすめします。',
    laterBtn: '後で行う',
    calibrateNowBtn: '今すぐ校正する',
  },
  usb3Prompt: {
    title: 'ドライバー導入のご案内',
    desc: 'このデバイスは超高ポーリングレートに対応しています。16KHz / 32KHz を利用するには専用の USB 3.0 ドライバーをインストールし、高品質な USB 3.0 ケーブルとポートをご使用ください。',
    neverRemind: '今後表示しない',
    downloadBtn: 'USB 3.0 ドライバーを取得',
  },
};

// ===== 1.1.7 補完 =====
function __setPath(path, value) {
  const parts = path.split('.');
  let cur = __loc;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const k = parts[i];
    const nextIsIndex = /^\d+$/.test(parts[i + 1]);
    if (cur[k] === undefined || cur[k] === null) cur[k] = nextIsIndex ? [] : {};
    cur = cur[k];
  }
  cur[parts[parts.length - 1]] = value;
}

__setPath('advanced.hoverViewPrinciple', 'ホバーで仕組みを表示');
__setPath('advanced.rsModes.0.title', '相対動作ストップ（双方向）');
__setPath('advanced.rsModes.0.desc', '後から押したキーが前のキーを即座にリセット、ゼロ遅延で停止');
__setPath('advanced.rsModes.1.title', '絶対ストップ（キー1優先）');
__setPath('advanced.rsModes.1.desc', 'キー1の入力でキー2を強制中断しリセット');
__setPath('advanced.rsModes.2.title', '絶対ストップ（キー2優先）');
__setPath('advanced.rsModes.2.desc', 'キー2の入力でキー1を強制中断しリセット');
__setPath('advanced.socdModes.0.title', '最後の入力優先（後勝ち）');
__setPath('advanced.socdModes.0.desc', '後から押したキーが優先し、離すと前のキーが復帰');
__setPath('advanced.socdModes.1.title', '絶対優先（キー1優先）');
__setPath('advanced.socdModes.1.desc', 'キー1は常にキー2より優先');
__setPath('advanced.socdModes.2.title', '絶対優先（キー2優先）');
__setPath('advanced.socdModes.2.desc', 'キー2は常にキー1より優先');
__setPath('advanced.socdModes.3.title', 'ニュートラル（相互キャンセル）');
__setPath('advanced.socdModes.3.desc', '同時押しで相互にキャンセル');
__setPath('betaModal.backToRelease', '安定版に戻す');
__setPath('calibration.disabledBadge', 'キャリブレーション無効 · 待機中');
__setPath('calibration.disabledNotice', 'ハードウェアキャリブレーションは無効です。右上のスイッチを入れてキー校正とリアルタイム曲線を取得してください。');
__setPath('calibration.disabledPrompt', 'ハードウェアキャリブレーション未開始');
__setPath('calibration.enableHint', '右上の「ハードウェアキャリブレーション」をオンにして開始');
__setPath('calibration.hwDisabled', 'ハードウェアキャリブレーション無効');
__setPath('calibration.restarted', 'セッションをリセットし、校正モードに入り直しました');
__setPath('calibration.restoreError', '工場出荷校正の復元中にエラーが発生しました。再試行してください。');
__setPath('calibration.restoreFail', '工場出荷校正の復元に失敗しました。キーボードが有線接続されているか確認してください。');
__setPath('calibration.restoreSuccess', '工場出荷時の校正に復元しました！');
__setPath('calibration.startHwSuccess', '校正モードに入りました。各キーを最後まで押し込んで校正してください');
__setPath('calibration.startHwFail', 'ハードウェア校正モードの開始がタイムアウトまたは失敗しました。「緊急校正終了」をクリックして通常入力を復元してください');
__setPath('calibration.emergencyExitBtn', '緊急校正終了 / キー入力を復元');
__setPath('calibration.spotlightTitle', 'ハードウェア校正を開始');
__setPath('calibration.spotlightDesc', '校正中は通常入力が一時停止されホールセンサー計測モードになります。下のスイッチをオンにしてから各キーを底まで押し込んでください。');
__setPath('calibration.spotlightPreviewOnly', '校正状態のみ確認');
__setPath('calibration.emergencyExitTip', 'ライト設定は変更できるのにキー入力が反応しない場合、ここをクリックしてハードウェア校正モードを強制終了します');
__setPath('calibration.emergencyExitDone', 'ハードウェア校正モードを強制終了し、通常のキー入力を復元しました');
__setPath('common.defaultKeyboard', 'カスタムキーボード');
__setPath('common.disabledForNow', '調整不可');
__setPath('common.keysUnit', 'キー');
__setPath('common.manual', '手動');
__setPath('common.reading', '読み取り中');
__setPath('common.reread', '再読み込み');
__setPath('common.unsupported', '未対応');
__setPath('deviceSettings.connectFirst', 'キーボード未接続です。USB ケーブルで接続してください。');
__setPath('lighting.clearStrip', 'ストリップ消去');
__setPath('lighting.spacebarWhole', 'スペース全体');
__setPath('macro.recordingTipActive', 'キー入力を監視中です。キーを押してください');
__setPath('settings.appUrlNotConfigured', 'アプリ更新URLが未設定');
__setPath('settings.appUrlNotConfiguredTip', 'アプリ更新の直リンクが未設定です。下の「リリースページを開く」から最新版を取得してください。');
__setPath('settings.betaCannotDowngrade', 'Beta版から安定版へのダウングレードはできません');
__setPath('settings.betaCannotDowngradeTip', '現在Beta版を実行中です。オンラインでの安定版へのロールバックはできません。安定版を再インストールしてください。');
__setPath('settings.dbError', 'データベース検査エラー');
__setPath('settings.dbUrlNotConfigured', 'データベース更新URLが未設定');
__setPath('settings.dbUrlNotConfiguredTip', 'データベースManifestの直リンクが未設定です。下の「オフラインパッケージをインポート」から配布パッケージを利用できます。');
__setPath('settings.defaultAppChangelog', '最新のNearLink接続安定性と性能向上を含みます');
__setPath('settings.defaultDbChangelog', '最新のキーボード仕様とキーストローク設定を含みます');
__setPath('settings.driverCheckError', 'ドライバ検査エラー');
__setPath('settings.isDownloading', 'ダウンロード中…');
__setPath('settings.noNewBeta', '新しいBeta版はありません（安定版が最新）');
__setPath('settings.overwritingDb', 'データベースを上書き中…');
__setPath('trigger.backToTrigger', '戻る');
__setPath('trigger.modeSpaceLayout', 'スペース分割 / 一体型レイアウト');
__setPath('trigger.spaceLayoutDesc', 'スペースバーを一体で設定するか、3分割で個別設定するかを選択します。');
__setPath('trigger.spaceLayoutDesc2', 'スペースバーを一体で設定するか、2分割で個別設定するかを選択します。');
__setPath('trigger.spaceLayoutHint', '切り替えると上のレイアウトが即座に更新され、キーとハードウェア位置が再対応します。保存済みのパラメータは保持されます。');
__setPath('trigger.spaceLayoutTitle', 'スペースレイアウト');
__setPath('trigger.spaceLayoutUnsupported', 'このキーボードはスペースレイアウト設定に対応していません');
__setPath('trigger.spaceLayoutUnsupportedDesc', 'スペースバーが複数の独立した電気位置を持つ機種（66キー分割スペースなど）のみ必要です。');
__setPath('trigger.spaceSplit', 'スペース分割');
__setPath('trigger.spaceSplitDesc', 'スペースを3つの独立キー（左/中央/右）に分割し、ストロークとRTを個別設定できます。');
__setPath('trigger.spaceSplit2Desc', 'スペースを2つの独立キー（左/右）に分割し、ストロークとRTを個別設定できます。');
__setPath('trigger.spaceWhole', '標準一体型スペース');
__setPath('trigger.spaceWholeDesc', 'スペース全体を1キーとして扱い、書き込み時は3つの電気位置すべてに適用します。');
__setPath('trigger.spaceWhole2Desc', 'スペース全体を1キーとして扱い、書き込み時は2つの電気位置すべてに適用します。');
__setPath('trigger.rereadTip', 'キーボード本体のメモリからスイッチとトリガーパラメータを再読み込みします（公式ドライバで変更した後に押してください）。');

// ===== M4 補完：外観・壁紙・パフォーマンスモード・各サブタブ＆モーダル =====
__setPath('appearance.openHub', '外観と壁紙');
__setPath('appearance.modalAriaLabel', '外観と壁紙の設定');
__setPath('appearance.back', '戻る');
__setPath('appearance.personalization', 'パーソナライズ');
__setPath('appearance.wallpapersTab', '壁紙ライブラリ');
__setPath('appearance.hubTab', 'HUB 外観');
__setPath('appearance.componentsTab', 'コンポーネント');
__setPath('appearance.importTheme', 'テーマ読込');
__setPath('appearance.exportTheme', 'テーマ書出');
__setPath('appearance.resetTheme', 'テーマをリセット');
__setPath('appearance.resetDone', 'デフォルトテーマに戻しました');
__setPath('appearance.eyebrow', 'パーソナルワークスペース');
__setPath('appearance.title', 'HUB 外観');
__setPath('appearance.perfConciseBadge', 'シンプルモード有効');
__setPath('appearance.perfHighBadge', '高性能グラス効果');
__setPath('appearance.subtitle', 'カラー、フォント、スタイル、壁紙がリアルタイムに反映されます');
__setPath('appearance.currentBg', '現在の背景');
__setPath('appearance.defaultWallpaper', 'デフォルトキャンバス');
__setPath('appearance.changeWallpaper', '壁紙を変更');
__setPath('appearance.bgBlur', '背景ぼかし');
__setPath('appearance.bgBrightness', '背景の明るさ');
__setPath('appearance.wallpaperReset', 'デフォルト背景に戻しました');
__setPath('appearance.resetBg', 'デフォルトに戻す');
__setPath('appearance.enableGlass', 'ぼかしを使うには高性能モードへ切替');
__setPath('appearance.interfaceStyle', 'インターフェーススタイル & パフォーマンス');
__setPath('appearance.stylePreset', 'マテリアルスタイル');
__setPath('appearance.styleAppleGlass', 'Apple Glass (ガラス)');
__setPath('appearance.styleLiquidGlass2', 'リキッドグラス 2.0（光学屈折）');
__setPath('appearance.styleLiquidGlass2Desc', '9スライス光学屈折レンズ・クラシックガラスカード');
__setPath('appearance.styleLiquidGlass3', 'リキッドグラス 3.0（ネイティブ光学）');
__setPath('appearance.styleLiquidGlass3Desc', 'クリア光学コントロール・単層マットカード・同心角丸と 0.5px ヘアライン');
__setPath('appearance.styleSolidCleanDesc', 'クリーンなマット仕上げ・極細ボーダーと高視認性');
__setPath('appearance.styleCompactProDesc', '高密度プロレイアウト・ブラーなしの高速応答');
__setPath('appearance.lg3Badge', '3.0 光学');
__setPath('appearance.lg3PrimaryBadge', 'プライマリ');
__setPath('appearance.lg3Connected', '接続済み');
__setPath('appearance.lg3CopyMetadata', 'クリックしてバージョン情報をコピー');
__setPath('appearance.lg3CopiedMetadata', 'バージョン情報をコピーしました');
__setPath('appearance.styleSolidClean', 'Solid Clean (ソリッド)');
__setPath('appearance.styleCompactPro', 'Compact Pro (コンパクト)');
__setPath('appearance.radiusScale', '角丸スタイル');
__setPath('appearance.radiusApple', 'Apple 標準');
__setPath('appearance.radiusSharp', 'Sharp (シャープ)');
__setPath('appearance.radiusPill', 'Pill (ピル)');
__setPath('appearance.glassBlur', 'ガラスぼかし');
__setPath('appearance.glassOpacity', 'サーフェス不透明度');
__setPath('appearance.perfModeLabel', 'レンダリング性能モード');
__setPath('appearance.perfHigh', '高性能モード');
__setPath('appearance.perfConcise', 'シンプルモード');
__setPath('appearance.themeModeTitle', 'テーマモード & 配色');
__setPath('appearance.lightMode', 'ライト');
__setPath('appearance.darkMode', 'ダーク');
__setPath('appearance.systemMode', 'システム連動');
__setPath('appearance.presetsTitle', 'テーマプリセット');
__setPath('appearance.deleteTheme', 'カスタムテーマを削除');
__setPath('appearance.colorLayout', 'カラーレイアウト');
__setPath('appearance.layoutNeutral', 'ニュートラル');
__setPath('appearance.layoutTinted', 'ティント');
__setPath('appearance.layoutHighContrast', 'ハイコントラスト');
__setPath('appearance.textContrast', '文字コントラスト');
__setPath('appearance.textContrastStandard', '標準');
__setPath('appearance.textContrastEnhanced', '強調');
__setPath('appearance.textContrastHigh', '高');
__setPath('appearance.glassOptics', 'リキッドグラス光学');
__setPath('appearance.glassOpticsBalanced', 'バランス');
__setPath('appearance.glassOpticsCrystal', 'クリスタル');
__setPath('appearance.glassOpticsHint', 'バランスは明瞭さと視認性を両立、クリスタルはエッジ屈折とフレネル光沢を強調します');
__setPath('appearance.glassOverlayMode', 'ポップオーバー材質');
__setPath('appearance.glassOverlayLiquid', 'リキッド屈折');
__setPath('appearance.glassOverlayTranslucent', 'ソフト透過');
__setPath('appearance.glassOverlayFrosted', '高不透明フロスト');
__setPath('appearance.glassOverlayHint', 'ドロップダウン、プロファイル切替、キー詳細、ツールチップのガラス質感を調整します。透過が強すぎる場合はソフト透過やフロストに切替可能です。');
__setPath('appearance.accentColor', 'アクセントカラー');
__setPath('appearance.customAccentPlaceholder', 'カスタムカラー Hex ({hex})');
__setPath('appearance.applyColor', 'Apply / 適用');
__setPath('appearance.invalidHex', '有効な #RRGGBB または rgb/hsl カラーコードを入力してください');
__setPath('appearance.exportSuccess', 'テーマ設定をエクスポートしました');
__setPath('appearance.exportFailed', 'エクスポートに失敗しました');
__setPath('appearance.importInvalid', 'テーマ JSON 形式が無効です');
__setPath('appearance.importSuccess', 'テーマをインポートしました');
__setPath('appearance.importWarningsFixed', '{count} 件の項目を自動補正しました');
__setPath('appearance.importReadFailed', 'テーマファイルの読み込みに失敗しました');
__setPath('appearance.wallpaperImported', 'ローカル壁紙を適用しました');
__setPath('appearance.wallpaperImportFailed', '壁紙のインポートに失敗しました');
__setPath('appearance.typographyTitle', 'タイポグラフィ');
__setPath('appearance.systemFontTag', 'ローカルシステムフォント');
__setPath('appearance.searchFontPlaceholder', '内蔵・ローカルフォントを検索...');
__setPath('appearance.loadingSystemFonts', 'ローカルフォントを読込中...');
__setPath('appearance.systemFontsCount', 'ローカル {count} 書体');
__setPath('appearance.refreshSystemFonts', 'ローカルフォントを再スキャン');
__setPath('appearance.uiFont', 'UI 本文フォント');
__setPath('appearance.titleFont', '見出しフォント');
__setPath('appearance.monoFont', '等幅数値フォント');
__setPath('appearance.fontScale', '文字サイズ倍率');
__setPath('appearance.fontScaleCompact', 'コンパクト (94%)');
__setPath('appearance.fontScaleStandard', '標準 (100%)');
__setPath('appearance.fontScaleComfortable', '快適 (105%)');
__setPath('appearance.fontScaleLarge', '大きめ (110%)');
__setPath('appearance.specimenSubtitle', '磁気軸ドライバーハブ');
__setPath('appearance.wpEyebrow', 'ローカルアプリ内キャンバス');
__setPath('appearance.wpTitle', '壁紙ライブラリ');
__setPath('appearance.wpSubtitle', '画像 / 動画 (MP4・WebM・MOV) / SVG / WebGL / インタラクティブ壁紙の読込や内蔵背景を選択（IndexedDB 保存）');
__setPath('appearance.activeWallpaper', '現在の HUB 背景');
__setPath('appearance.wallpaperStats', 'ぼかし {blur}% · 明るさ {brightness}%');
__setPath('appearance.restoreDefault', 'デフォルトに戻す');
__setPath('appearance.importLocalImage', '壁紙ファイルを読込');
__setPath('appearance.wpAll', 'すべて');
__setPath('appearance.wpBuiltin', '内蔵');
__setPath('appearance.wpMine', 'インポート済み');
__setPath('appearance.searchWp', '壁紙を検索');
__setPath('appearance.noWallpapers', '一致する壁紙がありません');
__setPath('appearance.wpCustomBadge', 'ローカル読込 · IndexedDB');
__setPath('appearance.wpBuiltinBadge', '内蔵プリセット');
__setPath('appearance.deleteWallpaper', 'カスタム壁紙を削除');
__setPath('appearance.compEyebrow', 'Design Tokens & 11 コンポーネントプリセット');
__setPath('appearance.compTitle', 'コンポーネントライブラリ');
__setPath('appearance.compSubtitle', 'ボタン、カード、サイドバー、スイッチ、スライダー、キーキャップ、モーションを細かく調整してテーマ JSON に保存できます');
__setPath('appearance.livePreviewStrip', 'コンポーネントリアルタイムプレビュー');
__setPath('appearance.previewPrimaryBtn', 'メインボタン');
__setPath('appearance.previewSoftBtn', 'ソフト');
__setPath('appearance.previewOutlineBtn', 'アウトライン');
__setPath('appearance.previewTabTrigger', '作動点');
__setPath('appearance.previewTabRt', 'ラピッドトリガー');
__setPath('appearance.previewSwitchRt', '連続 RT モード');
__setPath('appearance.previewInputPlaceholder', 'プロファイル名を入力');
__setPath('appearance.previewSliderLabel', 'デッドゾーン感度');
__setPath('appearance.compButtonTitle', 'ボタンスタイル');
__setPath('appearance.compBtnSolid', 'Solid (塗りつぶし)');
__setPath('appearance.compBtnSoft', 'Soft (ソフト)');
__setPath('appearance.compBtnOutline', 'Outline (アウトライン)');
__setPath('appearance.compBtnRadiusInherit', 'テーマ角丸を継承');
__setPath('appearance.compBtnRadiusPill', 'Pill (ピル)');
__setPath('appearance.compBtnRadiusSharp', 'Sharp (シャープ)');
__setPath('appearance.compCardPanelTitle', 'カード & パネル');
__setPath('appearance.compCardGlass', 'Card: Glass (ガラス)');
__setPath('appearance.compCardFlat', 'Card: Flat (フラット)');
__setPath('appearance.compCardBordered', 'Card: Bordered (枠線)');
__setPath('appearance.compBorderHairline', 'Border: Hairline (極細線)');
__setPath('appearance.compBorderSolid', 'Border: Solid (実線)');
__setPath('appearance.compBorderNone', 'Border: None (枠なし)');
__setPath('appearance.compPanelGlass', 'Panel: Glass (ガラス)');
__setPath('appearance.compPanelSolid', 'Panel: Solid (ソリッド)');
__setPath('appearance.compPanelBordered', 'Panel: Bordered (枠線)');
__setPath('appearance.compSidebarTitle', 'サイドバー');
__setPath('appearance.compSidebarPill', 'Pill ハイライト');
__setPath('appearance.compSidebarLeftBar', 'Left Bar (左バー)');
__setPath('appearance.compSidebarSoftPill', 'Soft Pill (ソフト)');
__setPath('appearance.compSidebarComfortable', '標準行間');
__setPath('appearance.compSidebarCompact', 'Compact (高密度)');
__setPath('appearance.compInputTabsTitle', '入力欄 & タブ');
__setPath('appearance.compInputFilled', 'Filled (塗りつぶし)');
__setPath('appearance.compInputOutlined', 'Outlined (枠線)');
__setPath('appearance.compTabsPill', 'Pill (ピル)');
__setPath('appearance.compTabsUnderline', 'Underline (下線)');
__setPath('appearance.compSwitchKeycapTitle', 'スイッチ & キーキャップ');
__setPath('appearance.compSwitchPill', 'Apple Pill (ピル)');
__setPath('appearance.compSwitchSquare', 'Square Toggle (角型)');
__setPath('appearance.compKeycapSoft', 'Apple Soft (ソフト)');
__setPath('appearance.compKeycapMechanical', 'Mechanical (メカニカル)');
__setPath('appearance.compKeycapFlat', 'Flat (フラット)');
__setPath('appearance.sliderBadgeModalTitle', 'スライダー・バッジ・モーダル');
__setPath('appearance.compSliderCircle', 'Slider: Circle (丸型)');
__setPath('appearance.compSliderPill', 'Slider: Pill (ピル)');
__setPath('appearance.compBadgeSoft', 'Badge: Soft (ソフト)');
__setPath('appearance.compBadgeOutline', 'Badge: Outline (枠線)');
__setPath('appearance.compBadgeSolid', 'Badge: Solid (ソリッド)');
__setPath('appearance.compModalBlur', 'Modal: Blur (ブラー)');
__setPath('appearance.compModalDim', 'Modal: Dim (ダーク)');
__setPath('appearance.motionSectionTitle', 'ページ & コンポーネントモーション');
__setPath('appearance.motionSlideFade', 'Slide Fade (スライド)');
__setPath('appearance.motionCrossfade', 'Crossfade (フェード)');
__setPath('appearance.motionNone', 'None (なし)');
__setPath('appearance.motionEnabled', 'マイクロモーション有効');
__setPath('appearance.motionEntrance', '登場アニメーション');
__setPath('appearance.motionPress', '押下フィードバック');
__setPath('appearance.motionSidebarSlide', 'サイドバースライド');
__setPath('appearance.motionHoverLift', 'カードホバーリフト');
__setPath('appearance.themes.astraflux-default.name', 'リキッドグラス 2.0 ミニマル光学');
__setPath('appearance.themes.liquid-glass-3-native.name', 'リキッドグラス 3.0・ネイティブ光学');
__setPath('appearance.themes.liquid-glass-3-native.desc', 'Liquid Glass 3.0 光学仕様準拠：ダークマイクロオーロラ、クリアガラスボタン、単層マットカード、柔光セマンティックカラー。');
__setPath('appearance.themes.bento-white-studio.name', 'Bento Studio ホワイト');
__setPath('appearance.themes.bento-white-studio.desc', 'クリーンな白基調のボーダードベントーカードとアンダーラインタブによる高視認性テーマ。');
__setPath('appearance.themes.rog-20th-anniversary.name', 'ROG 20周年 ブラックゴールド');
__setPath('appearance.themes.rog-20th-anniversary.desc', '漆黒のオブシディアンカーボン、45°斜切ベベル、シャンパンゴールドと高精細ベクターエンブレム。');
__setPath('appearance.themes.midnight-slate.name', 'Midnight Slate (ミッドナイト)');
__setPath('appearance.themes.graphite-pro.name', 'Graphite Pro (グラファイト)');
__setPath('appearance.themes.warm-paper.name', 'Warm Paper (ウォームペーパー)');
__setPath('appearance.wallpapers.default', 'デフォルトキャンバス');
__setPath('appearance.wallpapers.af-ripple-aurora-mist', 'オーロラミストコード');
__setPath('appearance.wallpapers.af-ripple-obsidian-flux', 'オブシディアンギーク流');
__setPath('appearance.wallpapers.af-ripple-glacier-silver', 'グレイシャーシルバー');
__setPath('appearance.wallpapers.af-ripple-crimson-pulse', 'クリムゾンパルス波');
__setPath('appearance.wallpapers.af-ripple-sakura-mist', 'サクラミスト');
__setPath('appearance.wallpapers.af-ripple-cyber-8k', 'サイバー 8K マトリクス');
__setPath('appearance.wallpapers.af-svg-frost-liquid', 'OpenFlux Hub・フロストリキッド');
__setPath('appearance.wallpapers.af-svg-obsidian-liquid', 'OpenFlux Hub・オブシディアンリキッド');
__setPath('appearance.wallpapers.af-svg-aurora-prism', 'OpenFlux Hub・オーロラプリズム');
__setPath('appearance.wallpapers.af-svg-crimson-orbit', 'OpenFlux Hub・クリムゾンオービット');
__setPath('appearance.wallpapers.af-svg-rog-20th', 'ROG 20周年・黒金紀元');
__setPath('appearance.wallpapers.af-gl-silver-prism', 'シルバープリズムウェーブ');
__setPath('appearance.wallpapers.af-gl-midnight-cobalt', 'ミッドナイトオーロラ');
__setPath('appearance.wallpapers.af-gl-crimson-obsidian', 'クリムゾンメルトベール');

__setPath('appearance.wallpapers.af-gl-spectral-fluted', 'スペクトルフルートガラス');
__setPath('appearance.wallpapers.af-logo-silver-crystal', 'シルバークリスタル紋章');
__setPath('appearance.wallpapers.af-logo-midnight-cobalt', 'ミッドナイトコバルト紋章');
__setPath('appearance.wallpapers.af-logo-crimson-horizon', 'クリムゾンホライゾン');
__setPath('appearance.wallpapers.af-logo-lavender-sheets', 'ラベンダーシート');
__setPath('appearance.wallpapers.af-logo-titanium-mercury', 'チタンマーキュリー');
__setPath('appearance.wallpapers.af-logo-obsidian-holo', 'オブシディアンホロ結晶');
__setPath('appearance.wallpapers.af-logo-tilted-porcelain', 'ポーセレン斜めエンブレム');
__setPath('appearance.wallpapers.af-logo-tilted-obsidian', 'オブシディアン斜めエンブレム');
__setPath('appearance.wpEngineSvg', 'SVG 動的');
__setPath('appearance.wpEngineWebglOptics', 'WebGL 光学');
__setPath('appearance.wpEngineWebglLogo', 'WebGL ロゴ');
__setPath('appearance.wpEngineInteractiveHtml', '対話 HTML');
__setPath('appearance.wpEngineVideo', '動画壁紙');
__setPath('appearance.wpVideoControlsTitle', '動画壁紙の再生設定');
__setPath('appearance.wpParamVideoSpeed', '再生速度');
__setPath('appearance.wpParamVideoPlay', 'ループ再生 / 一時停止');
__setPath('appearance.wpEngineCodeRipple', 'コード波紋');
__setPath('appearance.wpParamFontSize', '文字サイズ');
__setPath('appearance.wpParamContrast', '文字コントラスト');
__setPath('appearance.wpParamRippleStrength', 'クリック波紋強度');
__setPath('appearance.wpParamHoverGlow', 'ホバーソフト発光');
__setPath('appearance.wpParamEasterEggs', 'ブランド隠しワード');
__setPath('appearance.wpApplyScopeLabel', '壁紙の適用モード');
__setPath('appearance.wpScopeLight', 'ライト');
__setPath('appearance.wpScopeDark', 'ダーク');
__setPath('appearance.wpScopeAll', '全モード');
__setPath('appearance.wpScopeLightBadge', 'ライト専用');
__setPath('appearance.wpScopeDarkBadge', 'ダーク専用');
__setPath('appearance.wpScopeAllBadge', '全モード共通');
__setPath('appearance.wpSyncToAll', '全モードへ適用');
__setPath('appearance.wpSyncedAllToast', '現在の壁紙をライト・ダーク両方に適用しました');
__setPath('appearance.wpAppliedTo', '適用先: ');
__setPath('appearance.wpDynamicParamsTitle', 'ダイナミック壁紙パラメータ');
__setPath('appearance.wpParamReset', 'パラメータをリセット');
__setPath('appearance.wpParamResetDone', 'ダイナミック壁紙パラメータをリセットしました');
__setPath('appearance.wpParamRefractIor', 'エッジ屈折 (IOR)');
__setPath('appearance.wpParamLogoRefract', '屈折 (IOR)');
__setPath('appearance.wpParamDispersion', 'RGB 色収差');
__setPath('appearance.wpParamSpeed', 'フロー速度');
__setPath('appearance.wpParamFlowSpeed', 'フロー速度');
__setPath('appearance.wpParamParallax', 'パララックス深度');
__setPath('appearance.wpParamLogoSize', 'ロゴサイズ');
__setPath('appearance.wpParamWordmark', '背景ブランドロゴ (OPENFLUX / GAMING HUB)');
__setPath('appearance.wpParamSvgSpeed', 'モーション速度');
__setPath('appearance.wpParamSvgPlay', 'アニメーション再生 / 一時停止');
__setPath('appearance.themesTab', 'テーマ管理');
__setPath('appearance.themeMgrEyebrow', 'カスタム・公式テーマライブラリ');
__setPath('appearance.themeMgrTitle', 'テーマ管理');
__setPath('appearance.themeMgrSubtitle', '配色・角丸・リキッドグラス・コンポーネント設定・壁紙をテーマとして保存し、いつでも切り替え・出力できます');
__setPath('appearance.themeMgrSaveTitle', '現在の設定を新規テーマとして保存');
__setPath('appearance.themeMgrNamePlaceholder', 'テーマ名を入力（例：マイ・ダークグラス）');
__setPath('appearance.themeMgrSaveBtn', '現在の設定を保存');
__setPath('appearance.themeMgrImportBtn', 'テーマ JSON をインポート');
__setPath('appearance.themeMgrMyThemes', 'マイカスタムテーマ');
__setPath('appearance.themeMgrBuiltinThemes', '公式プリセットテーマ');
__setPath('appearance.themeMgrEmptyTitle', 'カスタムテーマは未保存です');
__setPath('appearance.themeMgrEmptyDesc', '上で名前を入力して現在の設定を保存するか、下の公式テーマから複製して作成できます');
__setPath('appearance.themeMgrInUse', '使用中');
__setPath('appearance.themeMgrApply', '適用');
__setPath('appearance.themeMgrOverwrite', '上書き保存');
__setPath('appearance.themeMgrDuplicate', '複製');
__setPath('appearance.themeMgrCreateCopy', 'カスタム複製');
__setPath('appearance.themeMgrExport', '出力');
__setPath('appearance.themeMgrDelete', '削除');
__setPath('appearance.themeMgrRename', '名前変更');
__setPath('appearance.themeMgrSaveFromComp', 'カスタムテーマとして保存');
__setPath('appearance.themeMgrToastSaved', 'カスタムテーマを保存しました');
__setPath('appearance.themeMgrToastApplied', 'テーマを適用しました');
__setPath('appearance.themeMgrToastUpdated', '現在の設定でテーマを上書き更新しました');
__setPath('appearance.themeMgrToastDuplicated', 'テーマを複製しました');
__setPath('appearance.themeMgrToastDeleted', 'カスタムテーマを削除しました');
__setPath('appearance.themeMgrToastRenamed', 'テーマ名を変更しました');
__setPath('appearance.themeMgrCopySuffix', 'コピー');
__setPath('appearance.fonts.misans-semibold.label', 'MiSans Semibold（標準本文）');
__setPath('appearance.fonts.misans-semibold.category', 'ゴシック体 · 内蔵');
__setPath('appearance.fonts.misans-heavy.label', 'MiSans Heavy（標準見出し）');
__setPath('appearance.fonts.misans-heavy.category', '極太見出し · 内蔵');
__setPath('appearance.fonts.misans-medium.label', 'MiSans Medium（標準数値）');
__setPath('appearance.fonts.misans-medium.category', 'クリア数値 · 内蔵');
__setPath('appearance.fonts.misans.label', 'MiSans');
__setPath('appearance.fonts.misans.category', 'ゴシック体 · 内蔵');
__setPath('appearance.fonts.noto-sans.label', 'Noto Sans SC');
__setPath('appearance.fonts.noto-sans.category', 'ゴシック体 · 内蔵');
__setPath('appearance.fonts.smiley-sans.label', 'Smiley Sans');
__setPath('appearance.fonts.smiley-sans.category', 'ディスプレイ · 内蔵');
__setPath('appearance.fonts.pangmen.label', 'PangMen タイトル体');
__setPath('appearance.fonts.pangmen.category', 'タイトル書体 · 内蔵');
__setPath('appearance.fonts.jetbrains-mono.label', 'JetBrains Mono');
__setPath('appearance.fonts.jetbrains-mono.category', '等幅数値 · 内蔵');
__setPath('appearance.fonts.system-ui.label', 'System 標準フォント');
__setPath('appearance.fonts.system-ui.category', 'System UI');
__setPath('appearance.swatches.cobalt', 'スタジオコバルト');
__setPath('appearance.swatches.graphite', 'ミニマルグラファイト');
__setPath('appearance.swatches.sky', 'フロストシアン');
__setPath('appearance.swatches.emerald', 'エメラルド');
__setPath('appearance.swatches.amber', 'アンバー');
__setPath('appearance.swatches.crimson', 'クリムゾン');

__setPath('settings.performanceMode', 'パフォーマンス & 描画モード');
__setPath('settings.perfConciseLabel', 'シンプルモード');
__setPath('settings.perfHighLabel', '高性能モード');
__setPath('settings.performanceModeDesc', '高性能モードではすりガラスぼかしとアニメーションを有効にします。シンプルモードでは backdrop-filter と高負荷演出を無効化し省電力で動作します。');
__setPath('settings.perfSwitchedHigh', '高性能モードに切り替えました（すりガラス＆フルアニメーション有効）');
__setPath('settings.perfHighHint', 'すりガラスぼかしと滑らかなトランジションを有効化');
__setPath('settings.perfSwitchedConcise', 'シンプルモードに切り替えました（ぼかし＆空間アニメーション無効）');
__setPath('settings.perfConciseHint', 'ぼかしと演出をオフにして低負荷で描画');
__setPath('settings.appearanceHubCardTitle', '外観・テーマ・壁紙');
__setPath('settings.currentThemeLabel', 'テーマ');
__setPath('settings.currentWallpaperLabel', '壁紙');
__setPath('settings.openAppearanceHub', '外観と壁紙を開く');

__setPath('common.clearSearch', '検索をクリア');
__setPath('deadzoneTab.clickToInput', 'クリックしてデッドゾーン値を入力');
__setPath('performance.winLockedLocalToast', 'Winキーをロックしました（未接続のため設定のみ保存）');
__setPath('performance.winUnlockedToast', 'Winキーのロックを解除しました');
__setPath('performance.winLockedHwToast', 'ゲーム中の誤操作防止のためWinキーをロックしました');
__setPath('performance.winUnlockedHwToast', 'Winキーのロックを解除し、キー機能を復元しました');
__setPath('performance.winLockWriteFailToast', 'キーボード本体への書き込みに失敗しました。接続を確認してください');
__setPath('performance.winLockErrorToast', 'Winキーロック設定エラー: {error}');
__setPath('performance.winLockedBadge', 'ロック中');
__setPath('performance.winUnlockedBadge', '未ロック');
__setPath('performance.notDeployedTitle', 'ハードウェア未実装のため調整不可');
__setPath('performance.rateDesc.32000', '0.031ms · フラッグシップ超高速');
__setPath('performance.rateDesc.16000', '0.063ms · 超高ポーリング');
__setPath('performance.rateDesc.8000', '0.125ms · 極限レスポンス');
__setPath('performance.rateDesc.4000', '0.25ms · 推奨バランス');
__setPath('performance.rateDesc.2000', '0.50ms · 高速・低ジッター');
__setPath('performance.rateDesc.1000', '1.0ms · 標準eスポーツ');
__setPath('performance.rateDesc.500', '2.0ms · 安定・省電力');
__setPath('performance.rateDesc.250', '4.0ms · 基本省電力');

__setPath('deviceSettings.defaultDevice', 'デバイス');
__setPath('deviceSettings.standardLayout', '標準配列');
__setPath('deviceSettings.fwNewVerToast', '公式ファームウェアの新バージョン {ver} が見つかりました');
__setPath('deviceSettings.fwUpToDateToast', '現在のキーボードファームウェアは最新です');
__setPath('deviceSettings.fwQueryFeedbackToast', '公式ファームウェア確認結果: {msg}');
__setPath('deviceSettings.fwCheckErrorToast', 'ファームウェア確認エラー: {error}');
__setPath('deviceSettings.devModeEnteredToast', '開発者モードが有効になりました。ハードウェアラボを開いています...');
__setPath('deviceSettings.devModeCountdownToast', 'あと {count} 回クリックすると開発者ラボを開きます');
__setPath('deviceSettings.restoreSuccessToast', '工場出荷時リセットを送信しました。{name} の全パラメータを初期化しました');
__setPath('deviceSettings.restoreWarnToast', 'リセットを試行しました。完全に復元されない場合はUSBを抜き差ししてください。');
__setPath('deviceSettings.restoreFailToast', '工場出荷時リセットに失敗しました。デバイス接続を確認してください。');
__setPath('deviceSettings.emergencySuccessToast', '緊急復旧コマンドを送信しました：キャリブレーション待機を解除しキー入力を復元しました');
__setPath('deviceSettings.emergencyFailToast', '緊急復旧エラーです。キーボードのUSBケーブルを抜き差ししてください。');
__setPath('deviceSettings.restartingToast', '{name} のMCUをソフト再起動して再初期化しています...');
__setPath('deviceSettings.rescueErrorToast', 'キャリブレーション復旧エラー: {error}');
__setPath('deviceSettings.emergencyCooldownToast', '緊急コマンドクールダウン中、{sec}秒後に再試行してください');
__setPath('deviceSettings.restoreCooldownToast', '初期化クールダウン中、{sec}秒後に再試行してください');
__setPath('deviceSettings.restartingWaitToast', 'ソフト再起動中です。お待ちください...');
__setPath('deviceSettings.rescueCooldownToast', '復旧コマンドクールダウン中、{sec}秒後に再試行してください');
__setPath('deviceSettings.commandCooldown', 'コマンドクールダウン中');
__setPath('deviceSettings.standardVersion', '標準版');
__setPath('deviceSettings.fwCheckDisabledTitle', 'ファームウェア更新は各メーカー公式サイトからの入手・更新を推奨します');
__setPath('deviceSettings.disabledGoOem', '無効 / 公式サイトへ');
__setPath('deviceSettings.officialQueryResult', '公式照会結果：');
__setPath('deviceSettings.sourcePrefix', 'ソース:');
__setPath('deviceSettings.foundOfficialFw', '公式新ファームウェア: {ver}');
__setPath('deviceSettings.downloadOfficialFwBin', '公式ファームウェアをダウンロード (.bin)');
__setPath('deviceSettings.runningFactoryStableFw', 'MCUは出荷時安定版で動作中です。テスト版が必要な場合は下のメーカーサポートをご確認ください。');
__setPath('deviceSettings.snCopiedToast', 'ハードウェアSNをクリップボードにコピーしました');
__setPath('deviceSettings.devLabClickTip', '7回連続クリックでハードウェアラボを開く');
__setPath('deviceSettings.modal.emergencyBadge', '緊急復旧');
__setPath('deviceSettings.modal.emergencyTitle', 'キー入力不能の緊急復旧を実行しますか？');
__setPath('deviceSettings.modal.emergencySubtitle', '適用シーンと安全上の説明：');
__setPath('deviceSettings.modal.emergencyP1', '適用シーン：キャリブレーション中断やロック状態により入力が反応しない場合。');
__setPath('deviceSettings.modal.emergencyP2', '実行内容：公式calibrationEndコマンドでロックを解除し、推奨アクチュエーション(0.40mm)へリセットします。');
__setPath('deviceSettings.modal.emergencyP3', '安全性：ランタイムのロック解除のみを行い、Flashセクタへの強制書き込みは行いません。');
__setPath('deviceSettings.modal.emergencyP4', 'ヒント：実行中はUSB接続を維持し、完了後すぐに入力テストを行ってください。');
__setPath('deviceSettings.modal.emergencyConfirm', '緊急復旧を実行');
__setPath('deviceSettings.modal.restoreBadge', '高リスク初期化');
__setPath('deviceSettings.modal.restoreTitle', '危険な操作：工場出荷時設定に戻しますか？');
__setPath('deviceSettings.modal.restoreSubtitle', '復元不可のデータ消去警告：');
__setPath('deviceSettings.modal.restoreP1', '復元不可の消去：ライティング、キーマップ、マクロ、AP/RT設定を含む本体Flash上の全ユーザーデータが初期値に戻ります。');
__setPath('deviceSettings.modal.restoreP2', 'リセット時間：Flash書き換えに200ms以上かかります。USBケーブルを抜いたりアプリを閉じたりしないでください。');
__setPath('deviceSettings.modal.restoreP3', '代替案：キーが反応しないだけの場合は、全消去の前に「緊急復旧」や「出荷時キャリブレーション再読込」をお試しください。');
__setPath('deviceSettings.modal.restoreConfirm', '全消去して工場出荷時に戻す');
__setPath('deviceSettings.modal.restartBadge', 'デバイスリセット');
__setPath('deviceSettings.modal.restartTitle', 'キーボードMCUをソフト再起動しますか？');
__setPath('deviceSettings.modal.restartSubtitle', 'リセットと再接続の説明：');
__setPath('deviceSettings.modal.restartP1', '適用シーン：通信停滞、ライティングフリーズ、ポーリングレート変更後のUSB再認識遅延。');
__setPath('deviceSettings.modal.restartP2', '実行内容：ソフトリセット信号を送信し、OSのUSB再列挙とハンドシェイクを実行します。');
__setPath('deviceSettings.modal.restartP3', '一時的な消灯：ライトが1〜2秒消灯した後、自動的に再接続されます。');
__setPath('deviceSettings.modal.restartP4', 'ヒント：実行中はケーブルを接続したままにしてください。');
__setPath('deviceSettings.modal.restartConfirm', 'ソフト再起動を確認');
__setPath('deviceSettings.modal.rescueBadge', 'コア復旧');
__setPath('deviceSettings.modal.rescueTitle', '読み取り専用バックアップから工場出荷時キャリブレーションを再読込しますか？');
__setPath('deviceSettings.modal.rescueSubtitle', 'センサー基準点リロード説明：');
__setPath('deviceSettings.modal.rescueP1', '適用シーン：不正なゼロ点書き込みや不完全なキャリブレーションにより全キーが反応しない場合。');
__setPath('deviceSettings.modal.rescueP2', '実行内容：公式GFSRestore("Calibration")を呼び出し、読み取り専用領域から出荷時基準を復元します。');
__setPath('deviceSettings.modal.rescueP3', '結果：キー入力が即座に復旧します。5秒のクールダウン保護付きで短時間で完了します。');
__setPath('deviceSettings.modal.rescueP4', '重要：完了後は必ずUSBケーブルを5秒間抜いて完全に放電し、再接続してコールドブートしてください。');
__setPath('deviceSettings.modal.rescueConfirm', '出荷時キャリブレーション再読込を実行');
__setPath('deviceSettings.modal.sdkSafetyNote', 'すべてのコマンドは公式SDKに準拠し、ハードウェア保護とクールダウン制御を備えています。');

__setPath('profileManager.slotAliasUpdatedToast', 'オンボードスロット名を「{name}」に更新しました');
__setPath('profileManager.remarkUpdatedToast', '備考を「{remark}」に更新しました');
__setPath('profileManager.remarkClearedToast', 'カスタム備考をクリアしました');
__setPath('profileManager.localRenamedToast', 'ローカルプロファイル名を「{name}」に変更しました');
__setPath('profileManager.defaultProfileName', 'マイプロファイル {count}');
__setPath('profileManager.defaultSwitchName', '標準磁気スイッチ');
__setPath('profileManager.localCreatedToast', 'ローカルプロファイル「{name}」を作成しました（キー別設定・混在スイッチ同期済み）');
__setPath('profileManager.onboardBackupName', 'オンボードバックアップ - {slot} ({date})');
__setPath('profileManager.onboardBackupDesc', 'ハードウェアスロット {index} ({slot}) からバックアップ');
__setPath('profileManager.slotBackedUpToast', 'オンボードスロット {index} をローカルライブラリへバックアップしました');
__setPath('profileManager.localDeletedToast', 'ローカルプロファイル「{name}」を削除しました');
__setPath('profileManager.copyNameSuffix', '{name} (コピー)');
__setPath('profileManager.duplicatedToast', 'コピー「{name}」を作成しました');
__setPath('profileManager.exportedToast', 'プロファイルをエクスポートしました: {name}');
__setPath('profileManager.importedToast', 'プロファイル「{name}」をインポートしました');
__setPath('profileManager.importFailedToast', 'インポートに失敗しました: {error}');
__setPath('profileManager.notConnectedWriteToast', 'キーボード未接続のためオンボードへ書き込めません');
__setPath('profileManager.writtenToBoardToast', '「{name}」をオンボードスロット {index} に書き込み有効化しました');
__setPath('profileManager.importConfigTitle', 'ローカルディスクから .json 設定ファイルをインポート');
__setPath('profileManager.newLocalTitle', '現在のトリガー・パフォーマンス設定を新規ローカルプロファイルとして保存');
__setPath('profileManager.renameSlotTitle', 'プロファイル名を変更しハードウェアへ同期');
__setPath('profileManager.editRemarkTitle', '備考を編集');
__setPath('profileManager.saveRemarkTitle', '備考を保存');
__setPath('profileManager.exportSlotTitle', 'オンボード設定を .sparkconfig.json としてエクスポート');
__setPath('profileManager.backupSlotTitle', 'このオンボードスロットを右側のローカルライブラリへ複製');
__setPath('profileManager.dragHintText', 'ヒント：右側のローカルプロファイルを上のスロットへドラッグして上書きできます');
__setPath('profileManager.dragCardTitle', 'このカードを左側のオンボードスロットへドラッグして適用');
__setPath('profileManager.mixedSwitchBadge', '混在軸');
__setPath('profileManager.remappedBadge', 'リマップ');
__setPath('profileManager.clickToEditRemarkTitle', 'クリックして備考を編集');
__setPath('profileManager.writeToBoardTitle', 'このローカル設定をオンボードスロットへ書き込む');
__setPath('profileManager.exportLocalTitle', '.sparkconfig.json ファイルとしてエクスポート');
__setPath('switches.factoryPositionLabel', '出荷時区分:');
__setPath('switches.defaultAxisDesc', '{brand} 純正磁気スイッチ。0.001mm感度応答と全ストローク自動キャリブレーション対応。');

__setPath('lighting.switchedFullSpectrumToast', '点灯モードを「フルスペクトラム」に切り替えました');
__setPath('lighting.switchedRainbowToast', '「ダイナミックレインボー」に切り替えました');
__setPath('lighting.loadedPresetToast', 'プリセット #{index}（{hex}）を読み込みました。左のパレットで微調整できます');
__setPath('lighting.stripFullSpectrumToast', 'アンダーグローを「フルスペクトラム点灯」に切り替えました');
__setPath('lighting.stripRainbowToast', 'アンダーグローを「ダイナミックレインボー」に切り替えました');
__setPath('lighting.stripLoadedPresetToast', 'アンダーグローにプリセット #{index}（{hex}）を読み込みました。左のパレットで微調整できます');
__setPath('lighting.presetsResetToast', 'プリセットカラーをデフォルトに戻しました');
__setPath('lighting.clearedStripCustomToast', 'アンダーグローのカスタム配色をクリアし、動的ライティングに戻しました');
__setPath('lighting.clearedCustomKeysToast', 'キーごとのカスタム配色をクリアし、現在のライティング効果に戻しました');
__setPath('lighting.space5LedsTip', '独立5LED設定中です。クリックでスペースキー全体連動に切り替えます');
__setPath('lighting.spaceWholeTip', 'スペースキー全体連動中です。クリックで5個の独立LEDを展開します');
__setPath('lighting.paintAllTitle', '現在のパレットカラーを全キーに適用');
__setPath('lighting.clearPaintTitle', 'すべてのキーのカスタム配色をクリア');
__setPath('lighting.bottomLedCountTitle', 'アンダーグローLED数はキーボードのハードウェア情報から自動検出されます');
__setPath('lighting.bottomLedLabel', 'アンダーグロー:');
__setPath('lighting.ledUnit', '個');
__setPath('lighting.paintStripAll', 'ストリップ一括');
__setPath('lighting.stripQuickPaint', 'アンダーグローストリップ一括配色');
__setPath('lighting.paintStripAllTitle', '選択中の色をすべてのアンダーグローLEDに適用');
__setPath('lighting.clearStripTitle', 'ストリップのカスタム配色をクリアしてモード効果に戻す');
__setPath('lighting.clearStripCustomPaint', 'アンダーグロー配色をクリア');
__setPath('lighting.linkActive', '上下ライト連動中');
__setPath('lighting.linkInactive', '上下ライト独立制御');
__setPath('lighting.singleColor', '単色');
__setPath('lighting.presetIndex', 'プリセット #{index}');
__setPath('lighting.rainbowLabel', 'レインボー');
__setPath('lighting.decorateModes.L1.name', '常時点灯');
__setPath('lighting.decorateModes.L1.desc', '全LED単色常時点灯／フルスペクトラム');
__setPath('lighting.decorateModes.L2.name', 'ウェーブ');
__setPath('lighting.decorateModes.L2.desc', '虹色の波が横に流れます');
__setPath('lighting.decorateModes.L3.name', 'ブリージング');
__setPath('lighting.decorateModes.L3.desc', 'ストリップ全体が穏やかに明滅します');
__setPath('lighting.decorateModes.L4.name', 'グラデーション');
__setPath('lighting.decorateModes.L4.desc', '滑らかなマルチカラーグラデーション');
__setPath('lighting.effectsDesc.L1', '全キー単色点灯／フルスペクトラム常時点灯');
__setPath('lighting.effectsDesc.L2', '虹色の波が横に流れます');
__setPath('lighting.effectsDesc.L3', '行ごとに潮の満ち引きのように滑らかに変化');
__setPath('lighting.effectsDesc.L4', '中央から波紋のように光が広がります');
__setPath('lighting.effectsDesc.L5', '螺旋状の光の弧が中央を高速回転');
__setPath('lighting.effectsDesc.L6', '中央を軸にフルスペクトラムが回転');
__setPath('lighting.effectsDesc.L7', '中央から両側へ対称に広がる渦');
__setPath('lighting.effectsDesc.L8', '星のように独立してきらめきます');
__setPath('lighting.effectsDesc.L9', '光の粒が流星のように降り注ぎます');
__setPath('lighting.effectsDesc.L10', '左右に往復して端で色が切り替わります');
__setPath('lighting.effectsDesc.L11', '斜め方向に虹色の帯が滑らかに流れます');
__setPath('lighting.effectsDesc.L12', '同心円状の正弦波が外へ広がります');
__setPath('lighting.effectsDesc.L13', '鮮やかな色彩がモザイク状に回転');
__setPath('lighting.effectsDesc.L14', '十字の閃光パルスが花のように綻びます');
__setPath('lighting.effectsDesc.L15', '光の雨が降り注ぐように流れます');
__setPath('lighting.effectsDesc.L16', '光の玉が駆け巡りながら色が変化します');
__setPath('lighting.effectsDesc.L17', '押したキーが消灯し徐々にフェード復帰します');
__setPath('lighting.effectsDesc.L18', '押したキーが柔らかく光り徐々に消えます');
__setPath('lighting.effectsDesc.L19', '押下時に左右へレーザー光が広がります');
__setPath('lighting.effectsDesc.L20', '押下時に同心円状の水波紋が広がります');
__setPath('lighting.swatches.0', 'レインボー');
__setPath('lighting.swatches.1', 'プリセット赤');
__setPath('lighting.swatches.2', 'プリセット黄');
__setPath('lighting.swatches.3', 'プリセット緑');
__setPath('lighting.swatches.4', 'プリセットシアン');
__setPath('lighting.swatches.5', 'プリセット青');
__setPath('lighting.swatches.6', 'プリセット紫');
__setPath('lighting.swatches.7', 'プリセット白');

__setPath('keyRemap.macroItemDesc', 'クイックマクロ / ハードウェアマクロ {id}');
__setPath('keyRemap.selectTargetKeyFirstToast', '上のキーボード図から設定するキーを先に選択してください');
__setPath('keyRemap.assignedFunctionToast', '機能「{label}」をキー「{targets}」に割り当てました');
__setPath('keyRemap.selectTargetKeyToast', '上のキーボード図から対象キーを選択してください');
__setPath('keyRemap.selectModifierOrMainKeyToast', '修飾キーまたはメインキーを1つ以上選択してください');
__setPath('keyRemap.customComboDesc', 'カスタムショートカット: {combo}');
__setPath('keyRemap.appliedComboToast', 'コンビネーション「{combo}」をキー「{targets}」に適用しました');
__setPath('keyRemap.keyFallbackDesc', 'キー {label}');
__setPath('keyRemap.dragOrClickKeyTitle', '上のキーへドラッグするかクリックで「{tip}」を割り当て');
__setPath('keyRemap.macroBadge', 'M');
__setPath('keyRemap.selectComboMainKeyTitle', '「{key}」をコンビネーションのメインキーに選択');
__setPath('keyRemap.items.None.label', '無効');
__setPath('keyRemap.items.None.desc', 'このキーを無効化／クリア');
__setPath('keyRemap.items.None.tooltip', '無効');
__setPath('keyRemap.items.PassThrough.desc', '透過（ベースレイヤーへ透過）');
__setPath('keyRemap.items.PassThrough.tooltip', '透過');
__setPath('keyRemap.items.Fn0.desc', 'オンボードレイヤー 0 を有効化');
__setPath('keyRemap.items.Fn1.desc', 'オンボードレイヤー 1 を有効化');
__setPath('keyRemap.items.Fn2.desc', 'オンボードレイヤー 2 を有効化');
__setPath('keyRemap.items.Fn3.desc', 'オンボードレイヤー 3 を有効化');
__setPath('keyRemap.items.Fn.desc', 'Fn レイヤー切替キー');
__setPath('keyRemap.items.BrightnessDown.label', '輝度 -');
__setPath('keyRemap.items.BrightnessDown.desc', '画面の輝度を下げる');
__setPath('keyRemap.items.BrightnessUp.label', '輝度 +');
__setPath('keyRemap.items.BrightnessUp.desc', '画面の輝度を上げる');
__setPath('keyRemap.items.MediaNext.label', '次の曲');
__setPath('keyRemap.items.MediaNext.desc', '次のトラックへ');
__setPath('keyRemap.items.MediaPrev.label', '前の曲');
__setPath('keyRemap.items.MediaPrev.desc', '前のトラックへ');
__setPath('keyRemap.items.MediaPlay.label', '再生');
__setPath('keyRemap.items.MediaPlay.desc', 'メディアを再生');
__setPath('keyRemap.items.MediaPause.label', '一時停止');
__setPath('keyRemap.items.MediaPause.desc', 'メディアを一時停止');
__setPath('keyRemap.items.VolumeMute.label', '消音');
__setPath('keyRemap.items.VolumeMute.desc', 'システム消音切替');
__setPath('keyRemap.items.VolumeUp.label', '音量 +');
__setPath('keyRemap.items.VolumeUp.desc', '音量を上げる');
__setPath('keyRemap.items.VolumeDown.label', '音量 -');
__setPath('keyRemap.items.VolumeDown.desc', '音量を下げる');
__setPath('keyRemap.items.MediaMusic.label', '音楽');
__setPath('keyRemap.items.MediaMusic.desc', '音楽プレーヤーを開く');
__setPath('keyRemap.items.Mail.label', 'メール');
__setPath('keyRemap.items.Mail.desc', 'メールアプリを開く');
__setPath('keyRemap.items.Calculator.label', '電卓');
__setPath('keyRemap.items.Calculator.desc', '電卓を起動');
__setPath('keyRemap.items.MyComputer.label', 'PC');
__setPath('keyRemap.items.MyComputer.desc', 'エクスプローラーを開く');
__setPath('keyRemap.items.BrowserHome.label', 'ブラウザ');
__setPath('keyRemap.items.BrowserHome.desc', 'ブラウザを開く');
__setPath('keyRemap.items.LightToggle.label', 'ライト切替');
__setPath('keyRemap.items.LightToggle.desc', 'キーボードバックライトのオン/オフ');
__setPath('keyRemap.items.LightModeNext.label', 'モード+');
__setPath('keyRemap.items.LightModeNext.desc', '次のライティングモードへ');
__setPath('keyRemap.items.LightModePrev.label', 'モード-');
__setPath('keyRemap.items.LightModePrev.desc', '前のライティングモードへ');
__setPath('keyRemap.items.LightBrightUp.label', '輝度+');
__setPath('keyRemap.items.LightBrightUp.desc', 'バックライトの明るさを上げる');
__setPath('keyRemap.items.LightBrightDown.label', '輝度-');
__setPath('keyRemap.items.LightBrightDown.desc', 'バックライトの明るさを下げる');
__setPath('keyRemap.items.LightSpeedUp.label', '速度+');
__setPath('keyRemap.items.LightSpeedUp.desc', 'エフェクト速度を上げる');
__setPath('keyRemap.items.LightSpeedDown.label', '速度-');
__setPath('keyRemap.items.LightSpeedDown.desc', 'エフェクト速度を下げる');
__setPath('keyRemap.items.LightColorCycle.label', '色切替');
__setPath('keyRemap.items.LightColorCycle.desc', '色相環・RGBカラーを切り替え');
__setPath('keyRemap.items.LightDirCycle.label', '方向切替');
__setPath('keyRemap.items.LightDirCycle.desc', 'ウェーブ／フロー方向を切り替え');
__setPath('keyRemap.items.UnderglowToggle.label', '底灯切替');
__setPath('keyRemap.items.UnderglowToggle.desc', 'アンダーグローのオン/オフ');
__setPath('keyRemap.items.UnderglowModeNext.label', '底灯M+');
__setPath('keyRemap.items.UnderglowModeNext.desc', '次のアンダーグローモードへ');
__setPath('keyRemap.items.UnderglowModePrev.label', '底灯M-');
__setPath('keyRemap.items.UnderglowModePrev.desc', '前のアンダーグローモードへ');
__setPath('keyRemap.items.UnderglowBrightUp.label', '底灯輝度+');
__setPath('keyRemap.items.UnderglowBrightUp.desc', 'アンダーグローの明るさを上げる');
__setPath('keyRemap.items.UnderglowBrightDown.label', '底灯輝度-');
__setPath('keyRemap.items.UnderglowBrightDown.desc', 'アンダーグローの明るさを下げる');
__setPath('keyRemap.items.UnderglowSpeedUp.label', '底灯速度+');
__setPath('keyRemap.items.UnderglowSpeedUp.desc', 'アンダーグローの速度を上げる');
__setPath('keyRemap.items.UnderglowSpeedDown.label', '底灯速度-');
__setPath('keyRemap.items.UnderglowSpeedDown.desc', 'アンダーグローの速度を下げる');
__setPath('keyRemap.items.UnderglowColor.label', '底灯色');
__setPath('keyRemap.items.UnderglowColor.desc', 'アンダーグローの静的色を切り替え');
__setPath('keyRemap.items.SleepDelay.label', 'スリープ');
__setPath('keyRemap.items.SleepDelay.desc', '自動スリープ時間を調整');
__setPath('keyRemap.items.LightBreathStatic.label', '点灯/呼吸');
__setPath('keyRemap.items.LightBreathStatic.desc', '常時点灯とブリージングを切り替え');
__setPath('keyRemap.items.LightReset.label', 'ライト初期化');
__setPath('keyRemap.items.LightReset.desc', 'ライティング設定をデフォルトに戻す');
__setPath('keyRemap.items.ResetFactory.label', '工場出荷戻し');
__setPath('keyRemap.items.ResetFactory.desc', 'すべてのオンボード設定を工場出荷時へリセット');
__setPath('keyRemap.items.SystemWin.label', 'Winモード');
__setPath('keyRemap.items.SystemWin.desc', 'Windows キー配列へ切り替え');
__setPath('keyRemap.items.SystemMac.label', 'Macモード');
__setPath('keyRemap.items.SystemMac.desc', 'macOS ショートカット配列 (Cmd/Opt) へ切り替え');
__setPath('keyRemap.items.Profile1.desc', 'オンボードプロファイル 1 へ切り替え');
__setPath('keyRemap.items.Profile2.desc', 'オンボードプロファイル 2 へ切り替え');
__setPath('keyRemap.items.Profile3.desc', 'オンボードプロファイル 3 へ切り替え');
__setPath('keyRemap.items.Profile4.desc', 'オンボードプロファイル 4 へ切り替え');
__setPath('keyRemap.items.MouseLeft.label', '左クリック');
__setPath('keyRemap.items.MouseLeft.desc', 'マウス標準の左クリック');
__setPath('keyRemap.items.MouseRight.label', '右クリック');
__setPath('keyRemap.items.MouseRight.desc', 'マウスコンテキストの右クリック');
__setPath('keyRemap.items.MouseMiddle.label', '中クリック');
__setPath('keyRemap.items.MouseMiddle.desc', 'マウスホイールの中クリック');
__setPath('keyRemap.items.MouseForward.label', '進む');
__setPath('keyRemap.items.MouseForward.desc', 'ブラウザ／エクスプローラーの進む');
__setPath('keyRemap.items.MouseBackward.label', '戻る');
__setPath('keyRemap.items.MouseBackward.desc', 'ブラウザ／エクスプローラーの戻る');
__setPath('keyRemap.items.MouseMoveLeft.label', '左移動');
__setPath('keyRemap.items.MouseMoveLeft.desc', 'カーソルを左へ移動');
__setPath('keyRemap.items.MouseMoveRight.label', '右移動');
__setPath('keyRemap.items.MouseMoveRight.desc', 'カーソルを右へ移動');
__setPath('keyRemap.items.MouseMoveUp.label', '上移動');
__setPath('keyRemap.items.MouseMoveUp.desc', 'カーソルを上へ移動');
__setPath('keyRemap.items.MouseMoveDown.label', '下移動');
__setPath('keyRemap.items.MouseMoveDown.desc', 'カーソルを下へ移動');
__setPath('keyRemap.items.MouseScrollUp.label', '上スクロール');
__setPath('keyRemap.items.MouseScrollUp.desc', 'ホイールを上へスクロール');
__setPath('keyRemap.items.MouseScrollDown.label', '下スクロール');
__setPath('keyRemap.items.MouseScrollDown.desc', 'ホイールを下へスクロール');

__setPath('advanced.loadedHwConfigsToast', 'キーボードから {count} 件の拡張キー設定を読み込みました');
__setPath('advanced.noHwConfigsToast', 'キーボードに設定済みの拡張キーはありません');
__setPath('advanced.sameKeyWarningToast', 'バインドキー2をキー1と同じにすることはできません');
__setPath('advanced.keyConfiguredToast', 'キー「{char}」に拡張機能「{name}」を設定しました');
__setPath('advanced.keySelectedOverviewToast', 'キー「{char}」を選択しました。左の機能カードをクリックして設定してください');
__setPath('advanced.assignedKeyToast', 'キー「{char}」を割り当てました');
__setPath('advanced.returnedOverviewToast', '拡張設定のトップ画面に戻りました（未保存）');
__setPath('advanced.selectTwoSocdKeysToast', '連動する2つのキーを選択してください（例：A と D）');
__setPath('advanced.bindKeysCannotSameToast', 'バインドキー1とキー2は同じキーにできません');
__setPath('advanced.selectTwoRsKeysToast', '連動する2つのキーを選択してください（例：S と W）');
__setPath('advanced.bindDksKeyFirstToast', '先にキーをバインドしてください（上のキーボードまたは左上のスロットをクリック）');
__setPath('advanced.assignOneDksActionToast', '少なくとも1つの DKS アクションにキーを割り当ててください');
__setPath('advanced.dksWrittenHwToast', 'DKS をキーボードのキー「{key}」（行{row}・列{col}）に書き込みました');
__setPath('advanced.footerHintText', '磁気軸高速アルゴリズム · オンボードメモリ');
__setPath('advanced.dksHintClean', 'ヒント：左ドラッグでライン描画／消去、セルをクリックで直接接続できます');
__setPath('advanced.triggerConditionLabel', 'トリガー条件');
__setPath('advanced.extKeys.volUp', '音量+');
__setPath('advanced.extKeys.volDown', '音量-');
__setPath('advanced.extKeys.mute', '消音');
__setPath('advanced.extKeys.prevTrack', '前の曲');
__setPath('advanced.extKeys.nextTrack', '次の曲');
__setPath('advanced.extKeys.playPause', '再生/一時停止');
__setPath('advanced.extKeys.calculator', '電卓');

__setPath('macro.connectRequiredToast', 'キーボード未接続のためハードウェアからマクロを読み込めません');
__setPath('macro.syncSuccessToast', 'キーボードからすべてのオンボードマクロを同期しました');
__setPath('macro.syncFailToast', 'ハードウェアからのマクロ読み込みに失敗しました。接続を確認してください');
__setPath('macro.readErrorToast', '読み込みエラー: {err}');
__setPath('macro.saveVerifiedToast', 'マクロ「{name}」をオンボードフラッシュに保存・検証しました（{count} 個のアクション）');
__setPath('macro.saveFlashToast', 'マクロ「{name}」をオンボードフラッシュに保存しました（{count} 個のアクション）');
__setPath('macro.saveSuccessToast', 'マクロ「{name}」をハードウェアに書き込みました（{count} 個のアクション）');
__setPath('macro.saveOfflineToast', 'キーボード未接続のためマクロ「{name}」をローカル保存しました（接続後に保存で書き込み可能）');
__setPath('macro.saveErrorToast', 'マクロの保存に失敗しました: {err}');
__setPath('macro.clearedToast', 'マクロ「{name}」のデータを消去し、オンボードフラッシュから削除しました');
__setPath('macro.increaseRepeat', '繰り返し回数を増やす');
__setPath('macro.decreaseRepeat', '繰り返し回数を減らす');
__setPath('macro.stoppedRecordToast', '記録を停止しました');
__setPath('macro.startedRecordToast', 'キー操作を記録中です。キーを押すと自動で記録されます');
__setPath('macro.deleteAction', 'アクションを削除');
__setPath('macro.addKeyboardActionTitle', 'キーボードアクションを追加');
__setPath('macro.cancel', 'キャンセル');
__setPath('macro.confirmAdd', '追加する');
__setPath('macro.selectKeyLabel', 'キーを選択');
__setPath('macro.actionTypeLabel', 'アクション種別');
__setPath('macro.actionBoth', '押下＋離上');
__setPath('macro.actionDown', '押下のみ');
__setPath('macro.actionUp', '離上のみ');

__setPath('settings.downloadingUpdate', '最新インストーラーをダウンロード中、完了後に自動で起動します...');
__setPath('settings.browserDownloadOpened', 'ブラウザで最新インストーラーのダウンロードページを開きました！');
__setPath('settings.downloadFailed', 'インストーラーのダウンロードに失敗しました: {error}');
__setPath('settings.updateAvailable', '利用可能なアップデートがあります！{lib} {app}');
__setPath('settings.libUpdateAvailable', '【デバイスDB更新あり】');
__setPath('settings.appUpdateAvailable', '【クライアント新版あり】');
__setPath('settings.allUpToDate', '確認完了：デバイスデータベースとクライアントは最新です！');
__setPath('settings.partialCheckFailed', '確認完了（一部の更新チャンネルに有効な直リンクがありません）');
__setPath('betaModal.switchedToBeta', 'Betaテストチャンネルに切り替えました！クラウド版を確認中...');
__setPath('betaModal.exitedToRelease', '安定版（Release）チャンネルに戻りました');
__setPath('betaModal.keepCurrentRelease', '現在の安定版を維持');
__setPath('betaModal.requireUninstall', '安定版に戻すにはアンインストール後の再インストールが必要です');

// ===== GAP-5 補完：GlobalSettingsModal 残余 UI 文言・トースト翻訳 =====
__setPath('about.freeCommercial', '商用利用可');
__setPath('about.fontPangMen', 'PangMenZhengDao タイトル体');
__setPath('about.fontNotoSans', 'Noto Sans SC (源ノ角ゴシック)');
__setPath('about.fontSmileySans', 'Smiley Sans');

__setPath('settings.toastAutoLaunchOn', 'システム起動時の自動実行を有効にしました');
__setPath('settings.toastAutoLaunchOff', 'システム起動時の自動実行を無効にしました');
__setPath('settings.toastMinimizeOnStartOn', '起動時にトレイへ最小化を有効にしました');
__setPath('settings.toastMinimizeOnStartOff', '起動時にトレイへ最小化を無効にしました');
__setPath('settings.toastCloseToTray', '閉じる動作を「トレイへ最小化」に設定しました');
__setPath('settings.toastCloseToExit', '閉じる動作を「アプリを終了」に設定しました');
__setPath('settings.toastAutoUpdateOn', '自動更新を有効にしました');
__setPath('settings.toastAutoUpdateOff', '自動更新を無効にしました');
__setPath('settings.toastSettingsUpdated', 'システム設定を更新しました');
__setPath('settings.toastUiScaleSet', 'UI スケールを {scale} に設定しました');
__setPath('settings.toastOpenLogsSuccess', 'ログフォルダを開きました: {path}');
__setPath('settings.toastOpenLogsFailed', 'ログフォルダを開けませんでした');
__setPath('settings.toastOpenLogsWebUnsupported', 'ブラウザ環境ではローカルのログフォルダを開けません');
__setPath('settings.toastOpenLogsError', 'ログの展開に失敗しました: {error}');
__setPath('settings.diagReportHeader', 'OpenFlux Hub 動作診断レポート');
__setPath('settings.diagReportTime', '生成日時: {time}');
__setPath('settings.diagReportVersion', 'ドライバーバージョン: {version}');
__setPath('settings.diagReportChannel', 'リリースチャンネル: {channel}');
__setPath('settings.diagReportBuildCode', 'ビルド番号: {code}');
__setPath('settings.diagReportNoErrors', '(エラーログは検出されませんでした。システムは安定動作中です)');
__setPath('settings.toastClipboardUnavailable', 'クリップボードにアクセスできません');
__setPath('settings.toastCopyDiagFailed', '診断ログのコピーに失敗しました: {error}');
__setPath('settings.urlNotConfigured', '有効な直リンクが未設定です');
__setPath('settings.toastDbUrlNotConfigured', '開発者ラボに有効なデータベース更新リンクが設定されていません');
__setPath('settings.toastDbCheckFailed', 'データベース確認に失敗しました: {error}');
__setPath('settings.toastDbUpdateFound', '最新のデバイスデータベースが見つかりました (v{version}、{count} 機種)、即時ホット更新が可能です！');
__setPath('settings.toastDbCheckError', 'データベース確認エラー: {error}');
__setPath('settings.dbAxesImportedPart', '・{count} 種類のスイッチデータ');
__setPath('settings.toastDbUpdateSuccess', 'データベースを更新しました！{count} 機種の対応データ{axesPart}を反映しました (v{version})');
__setPath('settings.toastDbUpdateFailed', 'データベース更新に失敗しました: {error}');
__setPath('settings.toastOfflineValidating', 'オフラインパッケージ [{name}] を検証・展開中...');
__setPath('settings.toastOfflineBundleSuccess', 'デバイスデータベースをインポートしました (V{version})！{count} 機種が有効になりました');
__setPath('settings.toastOfflineProbeSuccess', 'プローブハードウェアパッケージ【{name} ({vid}:{pid})】をインポートしました');
__setPath('settings.toastOfflineLibSuccess', 'オフラインデータベースをインポートしました！{count} 機種が有効になりました (v{version})');
__setPath('settings.toastOfflineImportFailed', 'オフラインパッケージのインポートに失敗しました: {error}');
__setPath('settings.toastAppUrlNotConfigured', '開発者ラボに有効なクライアント更新リンクが設定されていません');
__setPath('settings.toastAppCheckFailed', 'ドライバー更新の確認に失敗しました: {error}');
__setPath('settings.toastBetaBlockedByOfficial', '現在の安定版（ビルド {code}）がクラウドの Beta 版より新しいため、更新可能な Beta 版はありません！');
__setPath('settings.toastBetaCannotDowngrade', '現在 Beta 版がインストールされているため、旧安定版へ直接ダウングレードできません。安定版に戻す場合は安定版インストーラーを再インストールしてください。');
__setPath('settings.toastAppBuildPart', '、ビルド {code}');
__setPath('settings.toastAppUpdateFound', 'ドライバーの新バージョン ({version}{buildPart}) が見つかりました。ワンクリックで上書きインストールできます！');
__setPath('settings.toastBetaUpToDate', 'Beta テスト版クライアントは最新です！');
__setPath('settings.toastReleaseUpToDate', '公式安定版ドライバークライアントは最新です！');
__setPath('settings.toastAppCheckError', 'ドライバー更新確認エラー: {error}');
__setPath('settings.extLabelLatestInstaller', '最新ドライバーインストーラー');
__setPath('settings.toastBothCheckError', '一括更新チェックエラー: {error}');
__setPath('settings.toastOpeningExternal', '【{label}】を開いています...');
__setPath('settings.issueBodyTemplate', '### 問題・ご要望の詳細\n{text}\n\n### 環境情報\n- ドライバーバージョン: {version}\n- デバイスDB: {libVersion}\n- OS: Windows');
__setPath('settings.toastIssueDraftCopied', '下書きをコピーし、GitHub Issues ページを開きました！');
__setPath('settings.toastKeyTestOpened', 'ブラウザでオンラインキーテストツール (KeyCheck.Online) を開きました！');
__setPath('settings.betaBlockedByOfficialDesc', '現在実行中の公式安定版（ビルド {code}）はクラウドの Beta 版より新しいか同等です。Beta チャンネルではより新しい実験ビルドへのアップグレードのみ許可され、古い Beta 版へのダウングレードはできません。');
__setPath('settings.extLabelGiteeReleases', 'Gitee Releases');
__setPath('settings.extLabelGithubIssues', 'GitHub Issues 一覧');
__setPath('settings.extLabelQqGroup', 'QQ コミュニティグループ');
__setPath('settings.toastQqCopied', 'グループ番号 {group} をコピーしました。QQ グループを開いています...');
__setPath('settings.extLabelGithubRepo', 'GitHub リポジトリ');
__setPath('settings.draftCharCount', '{count} 文字入力済み（送信時に自動コピーされます）');
__setPath('settings.toastDevModeEnabled', '開発者ラボを有効にしました！');
__setPath('settings.toastDevModeCountdown', 'あと {count} 回クリックで開発者ラボを開きます');
__setPath('settings.devModeClickTip', '7回連続クリックで開発者モードに入ります');
__setPath('settings.extLabelGithubProject', 'GitHub オープンソースプロジェクト');
__setPath('settings.extLabelSdkDocs', 'SparkLink SDK 仕様書');
__setPath('settings.toastSponsorStar', 'OpenFlux Hub の応援ありがとうございます！GitHub での Star もよろしくお願いします');
__setPath('settings.prevVersion', '前のバージョン');
__setPath('settings.nextVersion', '次のバージョン');
__setPath('settings.betaDisclaimerBannerTitle', 'Beta 版免責事項：');
__setPath('settings.betaDisclaimerBannerBody', 'Beta 版には実験的な機能や同期プロトコルが含まれており、未知のバグや設定リセットが生じる場合があります。自己責任でご利用ください。ソフトウェア障害や機器破損について開発者は責任を負いません。');
__setPath('settings.toastLocatedChangelog', '{channel} の最新更新履歴を表示しました');
__setPath('settings.authorDisplayName', 'Kutaze');
__setPath('settings.nearlinkPeripheralSdk', 'SparkLink 周辺機器 SDK');
__setPath('settings.bilibiliAccount', 'Kutaze (ID: 406295653)');
__setPath('settings.douyinAccount', 'Kutaze (Douyin)');
__setPath('settings.clTag.latestBeta', '最新 Beta 版');
__setPath('settings.clTag.latestRelease', '最新安定版');
__setPath('settings.clTag.stable', '安定版');
__setPath('settings.clTag.legacyStable', '過去の安定版');
__setPath('settings.clTag.stableVer', '安定版リリース');
__setPath('settings.clTag.majorUpdate', '重要アップデート');
__setPath('settings.clTag.baseVer', '初期リリース');
__setPath('settings.clCat.bugfixes', '不具合修正');
__setPath('settings.clCat.featuresOpt', '新機能・最適化');
__setPath('settings.clCat.betaFeatures', 'Beta 専用機能');
__setPath('settings.clCat.packaging', 'インストーラー・ビルド');
__setPath('settings.clCat.deviceSupport', '対応機種・機能強化');
__setPath('settings.clCat.fixesUx', '不具合修正・UX 改善');
__setPath('settings.clCat.arch', 'アーキテクチャ強化');
__setPath('settings.clCat.interaction', '操作・安定性修正');
__setPath('settings.clCat.protocol', '修正・プロトコル整合');
__setPath('settings.clCat.security', 'セキュリティ・準拠');
__setPath('settings.clCat.newFeatures', '新機能');
__setPath('settings.clCat.uxPerf', '体験・パフォーマンス');
__setPath('settings.clCat.otaSync', 'OTA・状態同期');
__setPath('settings.clCat.uiI18n', 'UI・多言語対応');
__setPath('settings.clCat.devicePkg', '機種対応・パッケージング');
__setPath('settings.clCat.addedFeatures', '追加機能');
__setPath('settings.clCat.installPkg', 'インストール・パッケージング');
__setPath('settings.clCat.fixUx', '修正・体験向上');
__setPath('settings.clCat.channelIso', 'チャンネル分離');
__setPath('settings.clCat.uxOpt', 'UX 最適化');
__setPath('settings.clCat.coreFeatures', 'コア機能');

// ===== M1-Delta: 磁気スイッチ外観・RT安定ゾーン・底打ち基準 =====
__setPath('appearance.magneticSwitchTitle', '磁気スイッチ外観スタイル');
__setPath('appearance.switchStyleCrystal', 'アイスクリスタル');
__setPath('appearance.switchStyleCrystalDesc', '透明ポリカーボネート二重構造とヘアライン磁石、鮮明なガラス反射を忠実に再現。');
__setPath('appearance.switchStyleCad', '精密 CAD ワイヤーフレーム');
__setPath('appearance.switchStyleCadDesc', '階層化された精密設計ラインと淡い氷青ベース、軽量フラットなエンジニアリング表現。');
__setPath('appearance.switchStyleGlacier', 'グレーシャーブルー');
__setPath('appearance.switchStyleGlacierDesc', '透光アイスブルー外装と純白フロストステム、コバルト磁石コアによる統一デザイン。');
__setPath('appearance.switchShowGrid', 'ドット参照グリッドを表示');
__setPath('appearance.switchShowHall', '底部ホール素子・磁力線を表示');
__setPath('appearance.toastSwitchStyleUpdated', '磁気スイッチ外観を「{style}」に切り替えました');
__setPath('appearance.toastSwitchGridUpdated', 'ドット参照グリッド設定を更新しました');
__setPath('appearance.toastSwitchHallUpdated', '底部ホール素子・磁力線の表示を更新しました');
__setPath('performance.rtZoneExtreme', '極限');
__setPath('performance.rtZoneBalanced', 'バランス');
__setPath('performance.rtZoneStable', '安定');
__setPath('calibration.bottomOutRef', '底打ち基準');

// ===== フォアグラウンドアプリ連動オンボード自動切替 =====
__setPath('autoSwitch.title', 'オンボード自動切替');
__setPath('autoSwitch.shortTitle', '自動プロファイル切替');
__setPath('autoSwitch.manageBtn', 'アプリ連動切替');
__setPath('autoSwitch.manageTitle', 'フォアグラウンドアプリ連動切替を管理');
__setPath('autoSwitch.on', 'ON');
__setPath('autoSwitch.off', 'OFF');
__setPath('autoSwitch.enabledStatus', '有効');
__setPath('autoSwitch.disabledStatus', '停止中');
__setPath('autoSwitch.enableMaster', 'オンボード自動切替');
__setPath('autoSwitch.enableNotify', '切替通知');
__setPath('autoSwitch.fallbackLabel', '未一致時の動作');
__setPath('autoSwitch.fallbackDefault', 'デフォルトに戻す');
__setPath('autoSwitch.fallbackKeep', '現在を維持');
__setPath('autoSwitch.tutorialTitle', '使い方ガイド');
__setPath('autoSwitch.tutorialBody', 'ゼロポーリングのネイティブ監視プロセスが前面ウィンドウを検知し、対応するオンボードスロットへ即座に切り替えます（Flash 書き込み摩耗なし）。未登録アプリでは設定した動作に従います。');
__setPath('autoSwitch.defaultDesktopTitle', 'デフォルト（デスクトップ）');
__setPath('autoSwitch.defaultDesktopDesc', 'どのアプリルールにも一致しない場合に切り替える標準スロット');
__setPath('autoSwitch.addCardTitle', 'ゲーム / アプリを追加');
__setPath('autoSwitch.addCardDesc', 'インストール済み、実行中ウィンドウ、または .exe から追加');
__setPath('autoSwitch.pickerTitle', 'ゲーム / アプリを追加');
__setPath('autoSwitch.tabInstalled', 'インストール済み');
__setPath('autoSwitch.tabActiveRecent', '実行中・最近の切替');
__setPath('autoSwitch.searchPlaceholder', 'ゲーム名・アプリ名・.exe で検索...');
__setPath('autoSwitch.refreshBtn', '更新');
__setPath('autoSwitch.scanning', 'アプリをスキャン中...');
__setPath('autoSwitch.emptyInstalled', '追加可能なインストール済みアプリが見つかりません。下の「ローカル .exe を参照」から追加してください。');
__setPath('autoSwitch.emptyActive', '実行中または最近の前面アプリがまだありません');
__setPath('autoSwitch.switchWindowHint', '別ウィンドウへ切り替えると自動検知され、上のリストからワンクリックで追加できます');
__setPath('autoSwitch.browseExeBtn', 'ローカル .exe を参照');
__setPath('autoSwitch.manualAddBtn', '.exe を手動入力');
__setPath('autoSwitch.manualNamePlaceholder', '表示名（例: VALORANT）');
__setPath('autoSwitch.manualExePlaceholder', '実行ファイル名（例: VALORANT.exe）');
__setPath('autoSwitch.confirmAdd', '追加');
__setPath('autoSwitch.cancel', 'キャンセル');
__setPath('autoSwitch.addAction', '追加');
__setPath('autoSwitch.addedBadge', '追加済み');
__setPath('autoSwitch.activeNow', '適用中');
__setPath('autoSwitch.slotLabel', '切替先オンボードスロット');
__setPath('autoSwitch.unassignedSlot', '未割り当て');
__setPath('autoSwitch.deleteRuleTitle', 'このルールを削除');
__setPath('autoSwitch.rulesCountBadge', '{count} 件');
__setPath('autoSwitch.bannerTitle', '前面アプリに合わせてオンボードを自動切替');
__setPath('autoSwitch.bannerDesc', 'ゼロポーリング監視で瞬時にプロファイルを切り替え、バックグラウンド GPU 負荷ゼロを実現。');
__setPath('autoSwitch.bannerAction', 'ルールを設定');
__setPath('autoSwitch.tooltipRuleActive', '適用中：{app} -> {slot}');
__setPath('autoSwitch.tooltipDesktopActive', 'デフォルトスロット：{slot}');
__setPath('autoSwitch.tooltipReady', '有効（{count} 件のルール）、前面ウィンドウを待機中');
__setPath('autoSwitch.tooltipOff', 'オフ — ON をクリックして自動切替を有効化');
__setPath('autoSwitch.toastAdded', '自動切替ルールを追加しました：{name}');
__setPath('autoSwitch.toastRemoved', 'ルールを削除しました：{name}');
__setPath('autoSwitch.toastEnabled', 'アプリ連動オンボード自動切替を有効にしました');
__setPath('autoSwitch.toastDisabled', 'アプリ連動オンボード自動切替をオフにしました');
__setPath('autoSwitch.notifyTitle', 'オンボードプロファイルを自動切替しました');
__setPath('autoSwitch.notifyRuleBody', '{app} -> {slot}');
__setPath('autoSwitch.notifyFallbackBody', 'デフォルト（デスクトップ） -> {slot}');
__setPath('autoSwitch.sourceRunning', '実行中');
__setPath('autoSwitch.sourceRecent', '最近使用');
__setPath('autoSwitch.configuringDevice', '対象キーボード');
__setPath('autoSwitch.configuringDeviceHint', 'デフォルト設定と新規アプリルールを紐付けるキーボードを選択');
__setPath('autoSwitch.targetDeviceLabel', '対象デバイス');
__setPath('autoSwitch.allDevices', '接続中の全デバイス');
__setPath('autoSwitch.deviceConnected', '接続中');
__setPath('autoSwitch.deviceOffline', '未接続');
__setPath('autoSwitch.allKeyboardsTab', '全キーボード');
__setPath('autoSwitch.deviceCountBadge', '{count} 台');
__setPath('autoSwitch.keyboardRuleCount', '{count} 件');
__setPath('autoSwitch.defaultDesktopMultiDesc', 'アプリルール未一致時、各キーボードは個別の標準スロットへ戻ります');
__setPath('autoSwitch.currentDrivingBadge', '操作中');
__setPath('autoSwitch.bindingTargetHint', '追加先デバイス：{device}');
__setPath('autoSwitch.deviceManageBtn', 'デバイス管理');
__setPath('autoSwitch.deviceManagerTitle', '自動切替デバイス管理');
__setPath('autoSwitch.deviceManagerDesc', '接続中のキーボードとルール保存済みのオフライン履歴を管理します。履歴を削除すると一覧から非表示になります。');
__setPath('autoSwitch.deviceManagerEmpty', '接続中のキーボードまたは保存済み履歴はありません');
__setPath('autoSwitch.deviceOfflineRecordBadge', 'オフライン履歴');
__setPath('autoSwitch.deviceDefaultSummary', '{count} 件のルール · 標準：{slot}');
__setPath('autoSwitch.viewDeviceRules', 'ルールを表示');
__setPath('autoSwitch.removeDeviceRecord', '履歴を削除');
__setPath('autoSwitch.deviceOnlineProtected', '接続中');
__setPath('autoSwitch.toastDeviceRemoved', '「{name}」のオフライン履歴を削除しました');
__setPath('autoSwitch.noOfflineRecordsNote', '表示中のデバイスはすべて接続済みで、不要なオフライン履歴はありません。');
__setPath('autoSwitch.noConnectedDevicesEmpty', 'キーボードが未接続です。接続すると各キーボードのデフォルトスロットを設定できます。');
__setPath('autoSwitch.noDeviceConnectedBadge', '未接続');


// ── マルチブランド マウスワークスペース (MCHOSE Mouse) ──
__setPath('mouse.tabDpi', 'DPI 設定');
__setPath('mouse.tabButtons', 'ボタン割り当て');
__setPath('mouse.tabSensor', 'センサー・性能');
__setPath('mouse.tabSettings', '電源・デバイス');
__setPath('mouse.categoryBadge', 'ゲーミングマウス');
__setPath('mouse.btnLeft', '左クリック');
__setPath('mouse.btnRight', '右クリック');
__setPath('mouse.btnMiddle', '中ボタン');
__setPath('mouse.btnForward', '進むボタン');
__setPath('mouse.btnBack', '戻るボタン');
__setPath('mouse.btnDpi', 'DPI ボタン');
__setPath('mouse.dpiStagesTitle', 'DPI ステージ数');
__setPath('mouse.dpiStagesDesc', '{count} / {max} 段階が有効です。カードをクリックして即時切替できます');
__setPath('mouse.decreaseStage', 'DPI ステージを減らす');
__setPath('mouse.increaseStage', 'DPI ステージを増やす');
__setPath('mouse.xyIndependent', 'X/Y 軸独立 DPI');
__setPath('mouse.xyIndependentDesc', '水平 (X) と垂直 (Y) の感度を個別に設定します');
__setPath('mouse.stageFineTune', 'ステージ {stage} DPI 微調整');
__setPath('mouse.indicatorColorFixed', '本体固定インジケーター色');
__setPath('mouse.stepLabel', 'ステップ {step}');
__setPath('mouse.dpiXAxis', 'X 軸 DPI (水平)');
__setPath('mouse.dpiYAxis', 'Y 軸 DPI (垂直)');
__setPath('mouse.dpiValue', 'DPI 感度');
__setPath('mouse.actionGroupMouse', 'マウス操作');
__setPath('mouse.actionGroupDpi', 'DPI / プロファイル');
__setPath('mouse.actionGroupMedia', 'メディア');
__setPath('mouse.actionGroupKeyboard', 'キーボード・組合せ');
__setPath('mouse.actionGroupDisable', '無効化');
__setPath('mouse.resetButtons', 'ボタンを初期化');
__setPath('mouse.editingButton', '編集中のボタン：');
__setPath('mouse.pollingRateTitle', 'USB / 2.4G ポーリングレート');
__setPath('mouse.lodTitle', 'リフトオフディスタンス (LOD)');
__setPath('mouse.lodDesc', 'マウスを持ち上げた際にトラッキングを停止する高さ');
__setPath('mouse.debounceTitle', '左右独立デバウンス遅延');
__setPath('mouse.leftDebounce', '左ボタン遅延 (ms)');
__setPath('mouse.rightDebounce', '右ボタン遅延 (ms)');
__setPath('mouse.sensorModeTitle', 'センサー動作モード');
__setPath('mouse.sensorModePerf', 'パフォーマンス');
__setPath('mouse.sensorModeEsports', 'eスポーツ');
__setPath('mouse.sensorModeUltra', 'ウルトラ');
__setPath('mouse.rotationAngle', 'センサー角度補正');
__setPath('mouse.motionSyncDesc', 'センサー読み取りと USB ポーリングを同期し滑らかな軌跡を実現');
__setPath('mouse.angleSnapping', '直線補正');
__setPath('mouse.angleSnappingDesc', '水平・垂直移動時の微細なブレを自動補正');
__setPath('mouse.rippleControl', 'リップル制御');
__setPath('mouse.rippleControlDesc', '高 DPI 時のセンサーノイズを抑制');
__setPath('mouse.glassMode', 'ガラスモード');
__setPath('mouse.glassModeDesc', 'ガラスマウスパッド向けに最適化（LOD を最大へ切替）');
__setPath('mouse.powerAndSleep', 'バッテリーとスリープ設定');
__setPath('mouse.neverSleep', 'スリープしない');
__setPath('mouse.neverSleepDesc', '常時待機を維持します（ワイヤレス消費電力が増加）');
__setPath('mouse.sleepTimeout', '自動スリープ時間');
__setPath('mouse.onboardProfiles', 'オンボードプロファイル');
__setPath('mouse.onboardProfilesDesc', 'マウス本体メモリに直接保存されます');
__setPath('mouse.profileSlot', 'プロファイル {n}');
__setPath('mouse.deviceFirmwareInfo', 'ファームウェア・通信情報');
__setPath('mouse.mouseFirmware', 'マウス FW');
__setPath('mouse.receiverFirmware', 'レシーバー FW');
__setPath('mouse.connectionChannel', '接続チャネル');
__setPath('mouse.modeWired', 'USB 有線');
__setPath('mouse.mode24g', '2.4G ワイヤレス');
__setPath('mouse.snCompatLabel', '接続状態');
__setPath('mouse.noSnCompatible', 'ハードウェア接続済');
__setPath('mouse.factoryResetTitle', 'マウスを工場出荷状態へ戻す');
__setPath('mouse.factoryResetDesc', 'DPI、ボタン割り当て、センサー設定を初期値に戻します');
__setPath('mouse.factoryResetBtn', '初期化');
__setPath('mouse.factoryResetConfirmTitle', 'マウスの工場出荷初期化を確認');
__setPath('mouse.factoryResetConfirmBody', 'オンボード設定をすべて初期化します。続行しますか？');
__setPath('mouse.syncFromHardware', '本体から同期');
__setPath('mouse.writeFailed', 'マウス本体への書き込みに失敗しました');
__setPath('mouse.pollingRateUpdated', 'ポーリングレートを {rate}Hz に変更しました');
__setPath('mouse.buttonUpdated', 'ボタン割り当てを本体に保存しました');
__setPath('mouse.buttonsResetSuccess', 'ボタン割り当てを初期化しました');
__setPath('mouse.profileSwitched', 'オンボードプロファイル {n} に切り替えました');
__setPath('mouse.factoryResetSuccess', 'マウスを工場出荷状態に戻しました');
__setPath('mouse.moldSectionTitle', 'マウス表示モデル');
__setPath('mouse.moldSectionHint', 'ホームカードとマウス割当ワークベンチに即時連動');
__setPath('mouse.moldSwitchedToast', 'マウスモデルを切替えました');
__setPath('mouse.moldClickSelect', '選択');
__setPath('mouse.moldGpwName', 'ラウンド対称型 (GPW系)');
__setPath('mouse.moldGpwShort', 'ラウンド対称');
__setPath('mouse.moldGpwDesc', '丸みのあるフロントアーチとセパレートボタンを備えた汎用対称シルエット。');
__setPath('mouse.moldViperName', 'シャープ対称型 (Viper系)');
__setPath('mouse.moldViperShort', 'シャープ対称');
__setPath('mouse.moldViperDesc', '中央ブリッジ溝とシャープなエッジを備えた低重心競技向け対称フォルム。');
__setPath('mouse.unifiedDebounce', 'デバウンス遅延');
__setPath('mouse.tabDockLighting', 'ドックライト');
__setPath('mouse.companionDockBadge', 'マグネットドック');
__setPath('mouse.dockConnectFailed', '付属マグネットドックの接続に失敗しました');

// ── MCHOSE 磁気軸キーボードワークスペース ──
__setPath('mchose.sideSaberLeft', '左サイド 10 LED ライトバー');
__setPath('mchose.sideSaberRight', '右サイド 10 LED ライトバー');
__setPath('mchose.lightZoneMain', 'メインバックライト');
__setPath('mchose.lightZoneSide', 'サイドライトバー');
__setPath('mchose.customPaintHint', 'カスタムモード：上のキーまたはサイド LED をクリックして配色');
__setPath('mchose.lightEffectList', 'ライティングエフェクト');
__setPath('mchose.lightBrightness', '輝度');
__setPath('mchose.lightSpeed', '速度');
__setPath('mchose.lightDirection', '方向');
__setPath('mchose.dirForward', '順方向');
__setPath('mchose.dirReverse', '逆方向');
__setPath('mchose.rainbowMode', 'レインボーモード');
__setPath('mchose.rainbowModeDesc', '有効でフルスペクトル循環、無効で単色を使用');
__setPath('mchose.colorPalette', 'カラーパレット');
__setPath('mchose.pickCustomColor', 'カスタム色');
__setPath('mchose.berserkV3Badge', 'バーサーク 3.0 · 0.001mm');
__setPath('mchose.actuationPointTitle', 'アクチュエーション (AP)');
__setPath('mchose.topDeadzone', 'トップデッドゾーン');
__setPath('mchose.bottomDeadzone', 'ボトムデッドゾーン');
__setPath('mchose.rtModeTitle', 'ラピッドトリガー (RT)');
__setPath('mchose.rtOff', 'オフ');
__setPath('mchose.rtStandard', '標準 RT');
__setPath('mchose.rtContinuous', '連続 RT');
__setPath('mchose.berserkModeV3', 'バーサークモード 3.0');
__setPath('mchose.berserkModeV3Desc', '0.001mm 極限精度ステップを解放');
__setPath('mchose.rtSeparate', '押下・離鍵を分離');
__setPath('mchose.rtPressSensitivity', '押下感度');
__setPath('mchose.rtReleaseSensitivity', '離鍵感度');
__setPath('mchose.rtSensitivity', 'RT 感度');
__setPath('mchose.switchSelectorTitle', '磁気スイッチ選択');
__setPath('mchose.mchoseSwitchLibrary', 'MCHOSE 専用スイッチ庫');
__setPath('mchose.hallCalibrationTitle', 'ホール校正・リアルタイム行程');
__setPath('mchose.liveTravelTest', 'リアルタイム行程');
__setPath('mchose.currentPressTravel', '現在の押下行程');
__setPath('mchose.startCalibration', '校正を開始');
__setPath('mchose.finishCalibration', '校正を完了・保存');
__setPath('mchose.restartCalibration', '再校正');
__setPath('mchose.calibratingHint', '対象キーを底まで押してから離してください');
__setPath('mchose.layerWinDefault', 'Win 標準層');
__setPath('mchose.layerWinFn', 'Win Fn 層');
__setPath('mchose.layerMacDefault', 'Mac 標準層');
__setPath('mchose.layerMacFn', 'Mac Fn 層');
__setPath('mchose.pickKeyOnCanvasHint', '上のキーボードからキーを選択してください');
__setPath('mchose.keyCatBasic', '標準キー');
__setPath('mchose.keyCatCombos', '組合せ・修飾');
__setPath('mchose.keyCatMedia', 'メディア');
__setPath('mchose.keyCatMouse', 'マウス機能');
__setPath('mchose.advSocd', 'SOCD');
__setPath('mchose.advSocdDesc', '逆方向キー同時押し時の優先ルールを設定');
__setPath('mchose.advRs', 'ラピッドシフト');
__setPath('mchose.advRsDesc', 'ペアキーの押下深度を比較し深い方を優先');
__setPath('mchose.advLt', 'デュアルトリガー');
__setPath('mchose.advLtDesc', '短押しと長押しでレイヤーや機能を切替');
__setPath('mchose.advDks', 'ダイナミックキー');
__setPath('mchose.advDksDesc', '1 キーの 4 行程ポイントで独立した入力を割り当て');
__setPath('mchose.advMt', 'モッドタップ');
__setPath('mchose.advMtDesc', 'タップとホールドで別キーを出力');
__setPath('mchose.advTgl', 'トグル');
__setPath('mchose.advTglDesc', '1 回押下で維持、再押下で解除');
__setPath('mchose.advClearAll', 'すべてクリア');
__setPath('mchose.advPairKeyLabel', 'ペアキーを選択');
__setPath('mchose.advSocdPriority', 'SOCD 優先モード');
__setPath('mchose.socdLastWin', '後押し優先');
__setPath('mchose.socdNeutral', 'ニュートラル');
__setPath('mchose.socdKey1Win', '主キー優先');
__setPath('mchose.socdKey2Win', 'ペアキー優先');
__setPath('mchose.advMtHoldTime', '長押し判定時間');
__setPath('mchose.advStartTest', 'キー入力テスト');
__setPath('mchose.advStopTest', 'テスト停止');
__setPath('mchose.advAddBinding', '高度な機能を追加');
__setPath('mchose.advTestWaiting', 'キーボードを押すとリアルタイムでイベントを表示します...');
__setPath('mchose.advBoundList', '設定済みの高度な機能');
__setPath('mchose.advEmptyTitle', '高度な機能は未設定です (0/40)');
__setPath('mchose.advEmptyDesc', '上のキーを選択して追加できます。0 件まで全削除可能です');
__setPath('mchose.pollingRateTitle', 'USB ポーリングレート');
__setPath('mchose.rate16kUsb3Hint', '16KHz には USB 3.0 ポートと高レート拡張モードが必要です');
__setPath('mchose.rtStabilityTitle', 'RT 安定性フィルタ (1-15)');
__setPath('mchose.stabilityAndProtection', '誤入力防止・安定性');
__setPath('mchose.antiMistouchDebounce', '誤入力防止・デバウンス');
__setPath('mchose.antiMistouchDebounceDesc', '極小アクチュエーション時のチャタリングを抑制');
__setPath('mchose.bottomRtStable', 'ボトム RT 安定化');
__setPath('mchose.bottomRtStableDesc', '底打ち維持時の意図しない解除を防止');
__setPath('mchose.adaptiveCalibV2', '適応動的校正 2.0');
__setPath('mchose.adaptiveCalibV2Desc', '温度や磁束の変化をリアルタイム補正');
__setPath('mchose.systemAndSleep', 'システムロック・スリープ');
__setPath('mchose.winLock', 'Win キーロック');
__setPath('mchose.macMode', 'Mac 配列モード');
__setPath('mchose.sleepTimer', '自動スリープ');
__setPath('mchose.neverSleep', 'スリープしない');
__setPath('mchose.perfAutoSaveHint', 'すべての性能設定はキーボード本体メモリへ即時保存され、PC を変更しても保持されます');
__setPath('mchose.settingsChannelAndFw', 'プロトコルチャネル・ファームウェア');
__setPath('mchose.protocolChannel', 'WebHID チャネル');
__setPath('mchose.firmwareVersion', 'ファームウェア');
__setPath('mchose.usb3HighRateStatus', 'USB ポート速度');
__setPath('mchose.noSnCompatTitle', 'ダイレクトハードウェア接続済');
__setPath('mchose.noSnCompatDesc', 'MCHOSE キーボードと安定接続されており、設定変更は本体メモリへ即時書き込まれます。');
__setPath('mchose.noSnVerifiedBadge', '接続準備完了');
__setPath('mchose.onboardProfileLabel', 'オンボードスロット');
__setPath('mchose.syncFromHardware', '本体から同期');
__setPath('mchose.factoryResetTitle', 'キーボード工場出荷初期化');
__setPath('mchose.factoryResetDesc', '現在のスロット P{slot} のみ、または全スロットを初期化します');
__setPath('mchose.resetCurrentSlot', 'P{slot} 初期化');
__setPath('mchose.resetAllSlots', 'すべて初期化');
__setPath('mchose.factoryResetConfirmTitle', 'MCHOSE キーボードの初期化確認');
__setPath('mchose.factoryResetSlotBody', '現在のオンボードスロット P{slot} を工場出荷状態に戻しますか？');
__setPath('mchose.factoryResetAllBody', 'すべてのオンボードスロットを工場出荷状態に戻しますか？');
__setPath('mchose.factoryResetSuccess', 'MCHOSE キーボードを工場出荷状態に戻しました');
__setPath('mchose.writeFailed', 'MCHOSE キーボードへの書き込みに失敗しました');
__setPath('mchose.berserkEnabledToast', 'バーサークモード 3.0 (0.001mm) を有効にしました');
__setPath('mchose.berserkDisabledToast', 'バーサークモード 3.0 を無効にしました');
__setPath('mchose.switchUpdatedToast', '選択キーの磁気スイッチを更新しました');
__setPath('mchose.calibStartedToast', '校正を開始しました — キーを底まで押して離してください');
__setPath('mchose.calibFinishedToast', '校正を完了し本体に保存しました');
__setPath('mchose.keybindUpdatedToast', 'キー割り当てを本体に保存しました');
__setPath('mchose.keybindResetToast', 'キーを標準割り当てに戻しました');
__setPath('mchose.advSavedToast', '高度な機能を本体に保存しました');
__setPath('mchose.advClearedAllToast', '高度な機能をすべてクリアしました (0/40)');
__setPath('mchose.pollingRateUpdated', 'ポーリングレートを {rate}Hz に変更しました');
__setPath('mchose.profileSwitchedToast', 'オンボードプロファイル P{slot} に切り替えました');
__setPath('mchose.calibModalTitle', '全キー消磁・ホールストローク校正');
__setPath('mchose.calibModalSubtitle', '各キーを底打ちまで押して離し、全キーの零点とフルストローク極値を校正します');
__setPath('mchose.calibStatusLabel', '校正ステータス');
__setPath('mchose.calibActiveState', 'サンプリング中');
__setPath('mchose.calibIdleState', '校正待機中');
__setPath('mchose.calibStepGuide', '「全キー校正を開始」を押した後、各キーを底まで垂直に押して離してください。校正済みキーは緑色に点灯します。完了後は必ず保存してください。');
__setPath('mchose.calibLegendPending', '未校正');
__setPath('mchose.calibLegendPressed', '押下中');
__setPath('mchose.calibLegendDone', '校正完了');
__setPath('mchose.selectKeysFirstTip', '先に上部のキーボードで設定するキーを選択してください。');
__setPath('mchose.topDeadzoneDesc', '入力開始前の誤作動を防ぐ上部バッファ領域');
__setPath('mchose.deadzoneRecommendTip', 'eスポーツ推奨：0.10mm〜0.15mm（反応と安定性のバランス）');
__setPath('mchose.bottomDeadzoneDesc', '底打ち時の入力途切れを防ぐ下部バッファ領域');
__setPath('mchose.bottomDeadzoneTip', '長押し時に底打ちで途切れる場合は下部デッドゾーンを増やしてください');
__setPath('mchose.extremeZeroDeadzone', '極限 0.00mm ゼロデッドゾーン');
__setPath('mchose.zeroDeadzoneWarn', 'ゼロデッドゾーンは最小遅延を実現しますが、事前の全キー校正を推奨します。');
__setPath('mchose.currentApplyScope', '適用対象キー');
__setPath('mchose.deadzoneStatusSummary', 'デッドゾーン概要');
__setPath('mchose.realtimeWriteChip', 'オンボード即時保存');
__setPath('mchose.backToTrigger', 'トリガー設定へ戻る');
__setPath('mchose.layerSelector', 'レイヤー選択');
__setPath('mchose.spaceMultiLedTitle', 'GT 75 スペースキー独立 4 LED（左クリックで塗色 / 右クリックで消去）');
__setPath('mchose.paintAllDoneToast', '選択エリアの全LEDを着色しました');
__setPath('mchose.clearPaintDoneToast', 'カスタム着色をクリアしました');
__setPath('mchose.standardApMode', '標準トリガー (AP)');
__setPath('mchose.switchStageHint', '各キーの磁気スイッチを表示中 — 上部でキーを選び下のカードをクリックして割り当てます');
__setPath('mchose.lightingStagePaintHint', '左クリックまたはドラッグで塗色 · 右クリックで単キー消去');
__setPath('mchose.keybindsStageHint', '上部のキーを選択し、下部のキーコードから割り当て先を選んでください');
__setPath('mchose.selectedKeysLabel', '選択中キー');
__setPath('mchose.lightZoneSelector', 'ライティング領域');
__setPath('mchose.spaceMultiLedBtn', 'スペース4灯独立');
__setPath('mchose.paintAllKeys', 'エリア全塗色');
__setPath('mchose.clearPaint', '塗色クリア');
__setPath('mchose.switchCatalogBrowseOnlyToast', 'MCHOSE 汎用スイッチ庫の参考データです。GT 75 ファームウェアは純正対応スイッチ（標準 / 山海 / 泰山）のみ書き込み可能です。');
__setPath('mchose.switchBrandTitle', 'MCHOSE スイッチ分類');
__setPath('mchose.switchIsoHint', 'MCHOSE 磁気スイッチ専用カーブライブラリにより高精度なストローク校正を提供します。');
__setPath('mchose.searchSwitchPlaceholder', 'スイッチ名・ブランド・ストロークで検索...');
__setPath('mchose.switchApplyTarget', '適用対象:');
__setPath('mchose.noSwitchFound', '一致する MCHOSE 磁気スイッチが見つかりません');
__setPath('mchose.fwSupportedBadge', '純正対応');
__setPath('mchose.catalogRefBadge', '参考');
__setPath('mchose.openSwitchLibraryTip', 'MCHOSE スイッチ設定を開く');
__setPath('mchose.unlockBerserkHint', 'バーサークモードで解放');
__setPath('mchose.lightingSyncEngineMain', 'ハードウェアライティング同期済 · 本体保存完了');
__setPath('mchose.lightingSyncEngineSide', 'ハードウェアライティング同期 · サイドライト保存済');
__setPath('mchose.advPrimaryKey', '主キー');
__setPath('mchose.advKey1Slot', 'キー A (上部キーボードで選択)');
__setPath('mchose.advPickingCanvas', '上部キーをクリック...');
__setPath('mchose.advPickFromCanvas', 'キー選択');
__setPath('mchose.advQuickPairs', 'クイックペア:');
__setPath('mchose.advMtClickKey', '短押しキー');
__setPath('mchose.advMtHoldKey', '長押しキー');
__setPath('mchose.advTglTargetKey', 'トグル対象キー');
__setPath('mchose.dksTargetKeyCol', '割り当てキー (4枠)');
__setPath('mchose.dksNoneOption', '-- 未設定 --');
__setPath('mchose.calibHistoryCount', '既校正キー数');
__setPath('mchose.calibFocusKeySwitch', '選択キースイッチ');
__setPath('mchose.calibWaveformTitle', 'リアルタイム波形 (60 フレーム)');
__setPath('mchose.calibLegendPrevious', '既校正');
__setPath('mchose.macroEmptySlot', '空スロット');
__setPath('mchose.keyCatLighting', 'ライティング');
__setPath('mchose.keyCatSystem', 'システム/槽');
__setPath('mchose.keyCatMacro', 'マクロ');
__setPath('mchose.keyCatSpecial', '特殊/組合せ');
__setPath('mchose.keyCatSelector', 'キー分類');
__setPath('mchose.searchKeyPlaceholder', 'キー名・機能を検索...');
__setPath('mchose.searchKeyResults', '検索結果');
__setPath('mchose.noKeyFound', '一致するキーが見つかりません');
__setPath('mchose.comboBuilderTitle', 'カスタム組合せ:');
__setPath('mchose.applyComboBtn', '組合せ書込');
__setPath('mchose.macroSavedToast', 'マクロをオンボードメモリに保存しました');
__setPath('mchose.macroClearedToast', 'マクロスロットをクリアしました');
__setPath('mchose.macroModeOnce', '1回実行');
__setPath('mchose.macroModeHold', '押下中ループ');
__setPath('mchose.macroModeToggle', '切替ループ');
__setPath('mchose.macroEmptySaveTip', '保存前に少なくとも1つのアクションを記録または挿入してください');
__setPath('mchose.macroPageTitle', 'クイックマクロ管理 (M0 ~ M15)');
__setPath('mchose.macroPageDesc', 'オンボード 8KB 共有マクロ領域 — 保存後「キー割当 -> マクロ」から任意のキーへ設定できます');
__setPath('mchose.macroSyncFromHw', '本体から読込');
__setPath('mchose.macroSlotList', 'マクロスロット');
__setPath('mchose.macroTriggerMode', '再生モード');
__setPath('mchose.macroStopRecord', '録音停止');
__setPath('mchose.macroStartRecord', '録音開始');
__setPath('mchose.macroInsertKey', 'キー挿入');
__setPath('mchose.macroInsertDelay', '遅延挿入');
__setPath('mchose.macroClearSlot', 'クリア');
__setPath('mchose.macroSaveToHw', '本体に保存');
__setPath('mchose.macroRecordingHint', 'キーボード入力を録音中... 完了後「録音停止」を押して本体に保存してください');
__setPath('mchose.macroEmptyTitle', 'このスロットにはまだアクションがありません');
__setPath('mchose.macroEmptyDesc', '「録音開始」または「キー挿入 / 遅延挿入」でマクロを作成できます');
__setPath('mchose.macroDelayLabel', '遅延');
__setPath('mchose.macroKeyDown', '押下');
__setPath('mchose.macroKeyUp', '離上');
__setPath('mchose.macroInsertKeyTitle', 'キーアクションを手動挿入');
__setPath('mchose.macroSelectKey', '対象キーを選択');
__setPath('mchose.macroActionKind', 'アクション種別');
__setPath('mchose.macroBothAction', '押下 + 離上');
__setPath('mchose.macroDefaultDelay', '標準遅延 (ms、最小 5ms)');
__setPath('mchose.hwSpecOverviewTitle', 'ハードウェア仕様と機能');
__setPath('mchose.specModelLayout', 'モデル・配列');
__setPath('mchose.specLightingZones', 'ライティング構成');
__setPath('mchose.specLightingGt75', 'メインRGB + 20灯サイドライト');
__setPath('mchose.specLightingMainOnly', '全キーRGBバックライト');
__setPath('mchose.specPrecision', '磁気軸精度');
__setPath('mchose.specOnboardStorage', 'オンボード記憶');
__setPath('mchose.usageGuideTitle', '共存と安全操作ガイド');
__setPath('mchose.usageGuideItem1', '読み取り専用表示は公式 M HUB と共存可能です。設定を書き込む際は公式 M HUB を終了してください。');
__setPath('mchose.usageGuideItem2', '磁気スイッチ交換や 0.001mm バーサーク 3.0 有効化後は「全キー消磁校正」を実行してください。');
__setPath('mchose.usageGuideItem3', 'すべての設定変更はキーボード本体メモリへ直接保存され、PC を変更してもそのまま維持されます。');
__setPath('mchose.calibStudioTitle', '磁気スイッチ全キー校正');
__setPath('mchose.calibProgressLabel', '進捗');
__setPath('mchose.calibCumulativeLabel', '累計校正済');
__setPath('mchose.calibCollapseGuide', '手順を閉じる');
__setPath('mchose.calibExpandGuide', '手順を開く');
__setPath('mchose.calibExitBtn', '終了');
__setPath('mchose.calibNotesDesc', '右上の「ハードウェア校正」をオンにし、各キーを底まで押し込んで離してください。');
__setPath('mchose.calibStepsDesc', '校正中はキーボードを平らに置き、完了後「校正完了・保存」をクリックしてください。');
__setPath('mchose.calibRawSampleLabel', '生サンプル値');
__setPath('mchose.sideMultiFuncKeyTip', '左側面マルチファンクション / RT キーを設定');
__setPath('mchose.sideKeyBadge', '多機能');
__setPath('mchose.calibEmergencyExitToast', '校正モードを強制終了し通常入力を復元しました');
__setPath('mchose.profileRenamedToast', 'プロファイル名を本体に保存しました');
__setPath('mchose.profileImportedToast', 'JSON 設定を現在のスロットへインポートしました');
__setPath('mchose.profileSlotsUnit', 'スロット');
__setPath('mchose.profileSidebarTip', 'クリックで管理センター、ホバーでクイック切替');
__setPath('mchose.profileQuickSwitchTitle', 'オンボード設定クイック切替');
__setPath('mchose.profileHwInstantBadge', '本体即時反映');
__setPath('mchose.profileSwitchNow', '切替');
__setPath('mchose.profileOpenCenterBtn', 'プロファイル管理センターを開く');
__setPath('mchose.profileExportedToast', '現在の設定を JSON 出力しました');
__setPath('mchose.profileExportFailToast', '設定のエクスポートに失敗しました');
__setPath('mchose.profileImportInvalidToast', '無効な MCHOSE 設定 JSON ファイルです');
__setPath('mchose.profileCenterTitle', 'MCHOSE オンボードプロファイル管理');
__setPath('mchose.profileCenterDesc', '本体オンボードスロットとローカルプロファイル庫を一括管理し、切替・改名・入出力に対応');
__setPath('mchose.profileImportBtn', 'JSON 読込');
__setPath('mchose.profileExportBtn', '現在の設定を出力');
__setPath('mchose.renameSlotTip', 'スロット名を変更');
__setPath('mchose.profileActiveBadge', '使用中');
__setPath('mchose.profileSlotIdLabel', 'オンボード枠');
__setPath('mchose.profileSyncedHw', '本体アクティブ');
__setPath('mchose.profileStandby', '待機スロット');
__setPath('mchose.profileInUse', '適用中');
__setPath('mchose.profileHwSyncNoteTitle', 'ハードウェア即時同期と名称永続化');
__setPath('mchose.profileHwSyncNoteDesc', '切替はキーボード本体メモリへ即時反映され、カスタムスロット名も本体に永続保存されます。');
__setPath('mchose.deviceReadyBadge', '接続準備完了');
__setPath('mchose.highRateContinueSwitchBtn', '導入済・16KHz へ切替');
__setPath('mchose.highRateDriverDesktopOnlyToast', 'デスクトップ版クライアントからドライバを起動してください');
__setPath('mchose.highRateDriverLaunchedToast', '16K USB 3.0 ドライバインストーラを起動しました');
__setPath('mchose.highRateDriverNotFoundToast', '16k-USB3.0.exe が見つかりませんでした');
__setPath('mchose.highRateModalDesc', '高ポーリング拡張モードがまだ有効になっていません。内蔵の 16k-USB3.0.exe を実行し、キーボードを USB 3.0 ポートへ接続してください。');
__setPath('mchose.highRateModalLead', '16KHz の利用には USB 3.0 ポートと専用ドライバが必要です');
__setPath('mchose.highRateModalTitle', '16KHz USB 3.0 高ポーリングドライバ案内');
__setPath('mchose.highRateReadyBadge', '準備完了');
__setPath('mchose.highRateRunInstallerBtn', '16k-USB3.0.exe を起動して導入');
__setPath('mchose.install16kDriverBtn', '16K USB3.0 ドライバ導入');
__setPath('mchose.lightStatusOff', 'オフ');
__setPath('mchose.lightingHwDirectHint', '設定はキーボード本体へ即時反映 · キーをクリックすると単キー塗色モードへ切替');
__setPath('mchose.lightingHwStatusMain', '現在の本体ライティング');
__setPath('mchose.lightingHwStatusSide', '現在のサイドライト');
__setPath('mchose.onboardHardwareSlotsBadge', '{count} オンボード枠');
__setPath('mchose.onboardSlotShort', 'オンボード #{slot}');
__setPath('mchose.profileLocalCreatedToast', '現在の設定をローカルライブラリに保存しました');
__setPath('mchose.profileLocalDeletedToast', 'ローカルプロファイルを削除しました');
__setPath('mchose.profileLocalImportedToast', 'ローカルライブラリにインポートしました');
__setPath('mchose.profileOverrideSlotTip', 'JSON でこのスロットを上書き');
__setPath('mchose.settings16kDriverDesc', '16KHz を有効にする前に USB 3.0 ポートへ接続し、付属の 16k-USB3.0.exe を実行してください');
__setPath('mchose.settings16kDriverTitle', '16KHz USB 3.0 高ポーリングドライバツール');
__setPath('mchose.specKeyCountLabel', '物理配列');
__setPath('mchose.writeLocalToSlotDesc', '書き込み先の本体オンボードスロットを選択してください：');
__setPath('mchose.writeLocalToSlotTitle', '本体スロットへ書き込み');
__setPath('mchose.writeToBoardBtn', '本体へ書込');
__setPath('mchose.keyRemappedBadge', '割当済');
__setPath('mchose.hoverKeyGuideTip', '任意のキーにホバーすると詳細パラメータを表示します');
__setPath('mchose.legendContinuousRt', '連続RT');
__setPath('mchose.defaultSwitchName', 'デフォルト軸');
__setPath('mchose.hoverKeyPrefix', 'キー');
__setPath('mchose.hoverPillContinuousRt', '連続 RT');
__setPath('mchose.hoverPillRtOn', 'RT オン');
__setPath('mchose.hoverPillRtOff', 'RT オフ');
__setPath('mchose.hoverKeyDefaultBadge', '標準設定');
__setPath('mchose.hoverRowSwitch', '使用スイッチ');
__setPath('mchose.hoverRowAp', 'アクチュエーション (AP)');
__setPath('mchose.hoverRowRt', 'ラピッドトリガー (RT)');
__setPath('mchose.hoverRtContinuousLabel', '連続ラピッドトリガー');
__setPath('mchose.hoverRtEnabledLabel', '有効');
__setPath('mchose.hoverRtDisabledLabel', '無効');
__setPath('mchose.hoverRowRtPress', 'RT 押下感度');
__setPath('mchose.hoverRowRtRelease', 'RT 離上感度');
__setPath('mchose.hoverRowDeadzone', 'デッドゾーン (上/下)');
__setPath('mchose.hoverDzTopPrefix', '上');
__setPath('mchose.hoverDzBotPrefix', '下');
__setPath('mchose.hoverRowDebounce', 'デバウンス最適化');
__setPath('mchose.hoverDebounceOn', '有効');
__setPath('mchose.hoverDebounceOff', 'オフ');
__setPath('mchose.hoverRowPollingPrecision', 'ポーリング / 精度');
__setPath('mchose.hoverPrecisionBerserk', '0.001mm 狂暴精度');
__setPath('mchose.hoverPrecisionStd', '標準精度');
__setPath('mchose.hoverRowLayer', '現在のレイヤー');
__setPath('mchose.hoverRowMapped', '現在の割当');
__setPath('mchose.hoverRowOriginal', '初期キー');
__setPath('mchose.connectionAndBatteryLabel', '接続とバッテリー');
__setPath('mchose.specSwitchArchLabel', 'スイッチ種別');
__setPath('mchose.specMechanicalSwitchVal', 'メカニカル軸 · ホットスワップ');
__setPath('mchose.modeBluetooth', 'Bluetooth 接続');
__setPath('mchose.hoverMechKeyBadge', 'メカニカルキー');
__setPath('mchose.hoverDefaultPrefix', '標準');
__setPath('mchose.hoverRowAdvanced', '拡張キー');
__setPath('mchose.hoverAdvancedNone', 'なし');
__setPath('mchose.hoverRowPollingConn', 'ポーリング / 接続');
__setPath('mchose.specLightingMainAndSide', '全キー RGB + サイドライト');
__setPath('mchose.lightZoneSideStrip', 'サイドアンビエント');

// ── 付属マグネットドック (MCHOSE MagDock) ──
__setPath('dock.categoryBadge', 'マグネットドック');
__setPath('dock.tabLighting', 'アンビエントライト');
__setPath('dock.tabSettings', 'ドック設定');
__setPath('dock.lightingModeTitle', 'ドックアンビエントライト');
__setPath('dock.deviceInfoTitle', 'ドックハードウェア情報');
__setPath('dock.factoryResetTitle', '工場出荷状態にリセット');
__setPath('dock.factoryResetDesc', 'ドックのライティング設定を初期状態に戻します');
__setPath('dock.factoryResetConfirmTitle', '工場出荷リセットの確認');
__setPath('dock.factoryResetConfirmBody', 'マグネットドックのライティングを工場出荷設定に戻します。続行しますか？');
__setPath('dock.factoryResetSuccess', 'ドックを工場出荷設定にリセットしました');
__setPath('dock.ledZoneLabel', 'LED ゾーン');
__setPath('dock.flowDirection', 'フロー方向');
__setPath('dock.directionForward', '時計回り');
__setPath('dock.directionReverse', '反時計回り');
__setPath('dock.effectLoop', 'カラーループ');
__setPath('dock.effectStar', 'スターライト');
__setPath('dock.effectMusic', '音楽連動');
export default __loc;
