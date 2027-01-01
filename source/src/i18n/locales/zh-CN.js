const __loc = {
  common: {
    confirm: '确认',
    cancel: '取消',
    save: '保存',
    close: '关闭',
    success: '成功',
    warning: '提示',
    error: '错误',
    info: '信息',
    loading: '加载中...',
    comingSoon: '暂未开放',
    underDevelopment: '功能开发中',
    refresh: '刷新',
    copy: '复制',
    copied: '已复制',
    ready: '就绪',
    connected: '已连接',
    disconnected: '未连接',
    back: '返回',
    all: '全部',
    delete: '删除',
    reset: '重置',
    edit: '编辑',
    search: '搜索',
    unknown: '未知',
    enabled: '已开启',
    disabled: '已禁用',
    export: '导出',
    import: '导入',
    previewDisplay: '预览显示：',
    actuationPoint: '触发行程',
    rapidTrigger: '快速触发 (RT)',
    deadzone: '死区',
    selectAll: '全选按键',
    invertSelect: '反选按键',
    selectWASD: 'WASD急停',
    clearSelect: '取消选中',
    restoreDefault: '恢复默认',
    selected: '已选中',
    keysSelected: '{count} 颗按键',
    selectedKey: '选中按键',
    selectedEdit: '选中编辑',
    defaultKey: '默认键位',
    usbConnected: 'USB 已连接',
    waitingUsb: '等待 USB 设备连接',
    pollingRate: '回报率',
    max: '最高',
    appNameSuffix: 'OpenFlux Hub',
  },
  nav: {
    home: '设备主页',
    trigger: '触发配置',
    deadzone: '死区配置',
    switch: '轴体设置',
    lighting: '灯光配置',
    keybinds: '改键配置',
    performance: '性能配置',
    advanced: '高级按键',
    macro: '快捷指令',
    profile: '方案管理',
    settings: '其他设置',
    notifications: '消息通知',
    feedback: '问题反馈',
    updates: '软件更新',
    about: '关于驱动',
  },
  app: {
    hubTitle: 'OpenFlux Hub',
    nearlinkCenter: '外设控制与管理中心',
    communityGroup: '交流群',
    updateAvailable: '更新可用',
    themeToggle: '切换深浅色主题',
    globalSettingsTooltip: '常规设置 / 消息通知 / 软件更新 / 关于',
    minimize: '最小化',
    maximize: '最大化窗口',
    unmaximize: '还原窗口',
    close: '关闭窗口',
    switchLayout: '切换物理键盘配列',
    switchPhysicalLayout: '切换物理键盘配列',
    resetStandardLayout: '恢复入库标准',
    standardProfilePreset: '入库标准',
    profile1: '配置一',
    profile2: '配置二',
    profile3: '配置三',
    profile4: '配置四',
    deviceHome: '设备主页',
    switchDevice: '切换设备:',
    detectedDevices: '检测到外设设备',
    devicesUnit: '台',
    currentTag: '当前',
    scanAuthorizeNew: '+ 扫描 / 授权新设备',
    configGroup: '配置',
    profileManagement: '方案管理',
    profileSlots: '4 槽板载',
    profileNum: '配置{n}',
    fullKeyCalibBtn: '全键消磁校准',
    snPrefix: 'SN',
    snCopyTitle: '点击一键复制完整出厂序列号: {sn}',
    snNotRead: '未读取到出厂 SN',
    snCopySuccess: '已复制出厂 SN 码：{sn}',
    groupCopyTitle: '交流群：1131310645 (点击复制群号并唤起加群)',
    groupCopySuccess: '交流群号已复制：{num}，欢迎加入交流！',
    switchDeviceTitle: '查看已连接设备或添加/手动识别新设备',
    chipInfoTitle: '查看键盘硬件参数与芯片信息',
    pluggedInRate: 'USB 8KHz',
    connectDevice: '接入设备',
    rateHz: '{rate}Hz',
  },
  home: {
    myDevices: '我的设备',
    sparklink: 'OpenFlux Hub',
    subtitleConnected: '已连接 {count} 台方案外设',
    subtitleEmpty: '暂无已连接设备，请插入 USB 线连接键盘',
    scanBtn: '检索连接设备',
    scanningBtn: '正在检索设备...',
    scanBtnTitle: '点击立即重新检索当前电脑连接的所有 USB HID 外设',
    autoListen: '自主监听运行中',
    enterDriver: '进入驱动',
    connectNow: '立即连接',
    connected: '已连接',
    inactive: '未激活',
    addDevice: '添加设备',
    addDeviceTitle: '点击打开添加与识别设备弹窗，扫描 USB HID 外设并可手动在设备库中匹配档案',
    addDeviceDesc: '通过 USB 接入磁轴键盘 / 自制 PCB / 外设生态库手动识别',
    emptyTip: '尚未检测到已授权设备 · 点击「添加设备」并选择你的键盘完成首次配对',
    tipPrefix: '温馨提示：',
    tipContent: '推荐在 Windows / macOS 主流操作系统下使用本开源驱动客户端访问与配置',
    copyright: '个人独立开发者开源项目 · 客制化外设配置工具',
    authorLinkTitle: '查看开发者 乐禾泽 (Kutaze) 主页与软件信息',
    scanToast: '正在自主检索已连接的外设设备...',
    connectingToast: '正在连接 {model} ...',
  },
  calibration: {
    title: '轴体全键校准',
    selectAxisSku: '选择校准轴体 SKU',
    officialV3Mapping: '官方 V3 映射',
    progress: '进度',
    keysUnit: '键',
    collapseInstructions: '收起说明',
    expandInstructions: '校准说明',
    collapseInstructionsTitle: '收起校准说明',
    expandInstructionsTitle: '展开校准说明',
    hwCalibration: '硬件校准',
    restartCalib: '重新校准',
    exitCalib: '退出校准',
    simNotice: '本地按键仿真模式运行中，按压键盘按键可实时呈现霍尔行程曲线与 2D 剖面下压动画。接入 USB 硬件时自动切换至 HID 采样。',
    simReady: '仿真就绪',
    notesTitle: '校准注意事项',
    notesDesc: '白色按钮（红字提示）为未校准；蓝色填充为已有校准记录；绿色填充为当次校准已完成。长按按键触底即可完成校准。',
    uncalibrated: '未校准',
    calibratedSuccess: '校准成功',
    statusPending: '待校准',
    statusPreviouslyCalibrated: '已校准',
    statusCompleted: '已完成',
    legendUncalibrated: '未校准',
    legendUncalibratedDesc: '白色按钮 · 红字提示',
    legendCalibrated: '已校准',
    legendCalibratedDesc: '蓝色填充 · 历史记录',
    legendCompleted: '已完成校准',
    legendCompletedDesc: '绿色填充 · 当次完成',
    totalCalibratedCount: '累计已校准',
    stepsTitle: '校准步骤',
    stepsDesc: '将键盘放置在水平桌面，校准时勿移动；多次长按需要校准的轴体触底变绿。',
    step1Title: '步骤 1',
    step1Desc: '放平勿移动',
    step2Title: '步骤 2',
    step2Desc: '长按触底',
    step3Title: '步骤 3',
    step3Desc: '变绿完成',
    waveformTitle: '实时行程深度波形监控',
    currentKeyLabel: '当前按键:',
    currentDepthLabel: '当前深度:',
    noneKey: '无',
    realtimeMonitor: '按键实时校准监控',
    pressPrompt: '请按压物理键盘按键...',
    calibStatusCalibrated: '已校准',
    calibStatusCalibrating: '正在校准',
    realtimeDepth: '实时行程深度',
    currentHallReading: '当前霍尔读数',
    hallBaseline: '基准',
    completedKeys: '已完成按键',
    overallProgress: '全键校准进度',
    markAllCalibrated: '全部标为已校准',
    markAllTooltip: '快速标记全部按键校准通过',
    maxTravelPrefix: '最大',
  },
  settings: {
    title: '全局设置',
    general: '常规设置',
    notifications: '消息通知',
    feedback: '驱动反馈',
    updates: '软件更新',
    about: '关于驱动',
    
    // 常规
    startup: '启动',
    autoLaunch: '开机自启动',
    launchMinimizeToTray: '启动时最小化到系统托盘',
    whenClose: '关闭面板时',
    exitApp: '退出程序',
    minimizeToTray: '最小化到托盘，不退出程序',
    autoUpdate: '主页更新提醒',
    autoUpdateDesc: '开启后，仅在启动时轻量检查版本并在主页顶部提醒，不会后台自动下载安装包；关闭后仍可随时手动检查',
    showHomeUpdateNotice: '主页显示更新通知',
    showHomeUpdateNoticeDesc: '在主界面顶部显示更新提示徽标；关闭后仅隐藏主页提醒，不影响后台自动准备或手动检查',
    bgReadyBadge: '新版已就绪',
    bgDownloadingBadge: '后台预下载中',
    goInstallReadyUpdate: '前往更新中心一键安装',
    installReadyAppUpdate: '立即覆盖安装（已预下载）',
    launchingReadyUpdate: '检测到安装包已在后台下载就绪，正在启动覆盖安装...',
    toastShowHomeUpdateNoticeOn: '已开启主页更新通知提醒',
    toastShowHomeUpdateNoticeOff: '已隐藏主页更新通知（仍可在设置中随时查看更新）',
    viewHistory: '查看历史版本',
    language: '语言',
    languageDesc: '界面语言切换 / Language',
    uiScale: '界面大小',
    uiScaleDesc: '调整字体及界面比例大小',
    scaleDefault: '默认 (100%)',
    scale110: '放大 (110%)',
    scale125: '高分屏 (125%)',
    keyTest: '按键测试工具',
    keyTestDesc: '实时检测键盘按键响应与按压平滑曲线',
    startTest: '去测试',
    backToHome: '返回主页',
    globalParams: '系统全局参数',
    generalTitle: '常规设置',
    
    // 消息通知
    notificationsTitle: '消息通知',
    notificationsSubtitle: '内置无焦液态玻璃提醒引擎 · 连续切换零延迟堆叠 · 不抢焦点不挤出游戏',
    previewToastBtn: '测试堆叠通知',
    previewOsdBtn: '测试按键 OSD',
    notifyPreviewProfileBody: '已切换为【默认板载 {index}】',
    launchMinimizeToTrayDesc: '开机自启动后自动隐藏到系统托盘，不弹出主窗口',
    notifyFullscreenGuard: '全屏游戏智能避让保护',
    notifyFullscreenShieldBadge: '4:3 独占防挤出',
    notifyFullscreenGuardDesc: '检测到 DirectX 独占全屏或 4:3 非原生分辨率切换时始终强制静默，绝不挤出或切回 16:9 桌面；无边框全屏采用点击穿透无焦悬浮，亦可选择全屏免打扰。',
    notifyFullscreenModeExclusive: '智能避让（仅独占全屏/4:3 静默）',
    notifyFullscreenModeAll: '全屏免打扰（含无边框全屏静默）',
    toastFullscreenExclusiveOnly: '已切换为：独占全屏与 4:3 智能避让',
    toastFullscreenMuteAll: '已切换为：所有全屏应用静默免打扰',
    notifyManualProfile: '手动切换板载通知',
    notifyManualProfileDesc: '支持兼容板载槽位的多品牌设备',
    notifyAutoProfile: '自动切换板载通知',
    notifyAutoProfileDesc: '启用自动切换板载功能后生效',
    notifyLockKeys: '按键切换通知',
    notifyLockKeysDesc: '屏幕底部居中无焦胶囊 OSD 即时提示 Caps / Num / Scroll Lock 状态',
    notifyLowBattery: '键盘低电量通知',
    notifyLowBatteryDesc: '键盘电量低于 10% 时进行提示',
    notifyDisabledTip: '该功能正在系统驱动层对接中，将在后续固件与版本上线',
    notifyLowBatteryLockedTip: '电量检测功能尚未完成，低电量通知暂未开放',
    notifyManualDesktopTitle: '手动切换板载',
    notifyManualDesktopBody: '已切换为【{slot}】',
    toastNotifyManualOn: '已开启手动切换板载通知',
    toastNotifyManualOff: '已关闭手动切换板载通知',
    toastNotifyAutoOn: '已开启自动切换板载通知',
    toastNotifyAutoOff: '已关闭自动切换板载通知',
    toastNotifyLockKeysOn: '已开启按键切换通知 (Caps / Num / Scroll Lock)',
    toastNotifyLockKeysOff: '已关闭按键切换通知',
    notifyAutoNeedMasterHint: '自动切换总开关尚未开启，开启后将按应用规则自动切换并推送通知',
    notifyGoToAutoSwitch: '前往开启自动切换 →',
    notifyLockKeyStateOn: '{key} 已开启',
    notifyLockKeyStateOff: '{key} 已关闭',
    
    // 更新中心
    updateCenterTitle: '软件与适配库更新',
    updateCenterSubtitle: '双通道云端检测：外设适配数据库热更与驱动客户端本体全量升级',
    clientPrefix: '驱动客户端: ',
    libPrefix: '外设适配库: ',
    betaChannelTag: 'Beta 测试通道',
    checkBothBtn: '综合检测两项更新',
    checkingBothBtn: '正在检查两项更新...',
    updateDesc: '支持「差量库秒级热更新」与「本体全量覆盖升级」。新键盘与轴体适配数据即时生效，无需反复重装 100MB 驱动客户端；如遇功能大版本迭代，可一键覆盖安装最新客户端。',
    updateDbTitle: '更新数据库',
    diffChannel: '差量热更新通道',
    dbDesc: '包含各配列键盘键位映射、物理 LED 拓扑、出厂校准以及高精度磁轴行程参数数据库。',
    currentLibVersion: '当前库版本',
    supportedHardware: '已收录硬件档案',
    supportedAxes: '已收录轴体数量',
    keyboardsUnit: '款键盘',
    axesUnit: '款轴体',
    dbUpToDate: '当前外设适配库已是最新版本！',
    checkDbBtn: '检查并更新数据库',
    pullingDb: '正在拉取数据库...',
    offlineImportBtn: '导入离线适配包 (.spkdb)',
    updateAppTitle: '更新软件',
    fullInstallerChannel: '全量安装包通道',
    appDesc: '包含 Electron 驱动客户端核心进程、USB/星闪底层 HID 协议栈与前端操作界面。',
    currentAppVersion: '当前驱动版本',
    releaseChannel: '发行渠道',
    stableRelease: '正式稳定版',
    betaChannelActive: 'Beta 测试版 (已就绪)',
    betaChannelPending: 'Beta 通道 (待升级)',
    backToRelease: '切回正式稳定版',
    giteeConnected: '已连接 CNB / GitHub 官方发行通道，点击下方按钮实时比对',
    giteeBetaConnected: '已连接 CNB / GitHub 官方测试更新通道，点击下方按钮实时比对',
    checkAppBtn: '检查并更新驱动客户端',
    checkBetaAppBtn: '检查并更新 Beta 测试客户端',
    queryingVersion: '正在查询版本...',
    openGiteeReleases: '打开发行版下载页 (Gitee Releases)',
    appUpToDate: '当前驱动客户端已是最新版本',
    newDbFound: '发现新版键盘适配库',
    applyDbUpdate: '一键秒级更新数据库',
    newAppFound: '发现新版本驱动',
    installAppUpdate: '一键覆盖安装',
    browserDownload: '浏览器下载',
    dbSectionTitle: '外设适配数据库 (热更新通道)',
    appSectionTitle: '驱动软件客户端 (安装包发行)',
    applyDbBtn: '一键热更数据库',
    installAppBtn: '一键覆盖安装',
    browserDownloadBtn: '浏览器下载',
    openCnbReleases: '打开发行版下载页 (CNB Releases)',
    openReleasesBtn: '打开发行版下载页 (GitHub Releases)',
    offlineImport: '导入离线适配库包',
    
    // 反馈
    feedbackTitle: '驱动问题反馈与建议',
    githubHosted: 'GitHub Issues 托管',
    githubCenter: 'GitHub Issues 反馈中心',
    recommendedChannel: '推荐渠道',
    githubDesc: '本驱动为开源客制化项目，所有 Bug 缺陷追踪、功能优化建议与键盘硬件适配需求统一在 GitHub Issues 上透明公开跟进。',
    submitIssueBtn: '直接前往提交 Issue (New Issue)',
    viewIssuesProgress: '查看已提交的所有 Issue 进度',
    authorBadge: '作者',
    authorBio: '开源驱动独立开发者 · 交流群: 1131310645',
    joinGroupBtn: '加入交流群',
    openSourceRepo: '开源仓库',
    quickDraft: '快速草拟反馈内容',
    quickDraftTip: '点击提交将自动携带内容前往 GitHub Issue 模板',
    draftPlaceholder: '可在此预先输入您遇到的异常描述、驱动排版问题或新需求，点击下方按钮将自动携带至 GitHub 提交...',
    firmwareNote: '注：键盘硬件固件由各品牌方自行维护，此处仅接收驱动客户端本身的问题',
    submitToGitHub: '前往 GitHub 提交 Issue',
    feedbackDesc: '遇到设备不识别、触发异常或有新功能构想？欢迎向开发者提出',
    feedbackPlaceholder: '请详细描述您遇到的问题、操作复现步骤或适配建议...',
    submitFeedback: '前往 GitHub 提交 Issue',
    
    // 关于
    aboutTitle: '关于 OpenFlux Hub',
    aboutSlogan: '开源通用磁轴与电竞外设管理中心',
    aboutAppDesc: 'OpenFlux Hub 是一款面向客制化外设生态的第三方开源驱动与配置工具。专注于超高回报率电竞级磁轴、RT 极速触发与极简纯净的交互体验。',
    openSourceHome: '开源主页',
    sdkSpecs: '星闪 SDK 规范文档',
    sponsorSupport: '赞助支持',
    deviceFirmware: '当前设备固件',
    connectedFirmware: '已连接 (标准固件)',
    unconnectedDevice: '未连接设备',
    openSourceLicense: '开源协议',
    mitFree: 'MIT License (开源自由)',
    osLabel: '操作系统',
    supportedScheme: '支持方案',
    nearlinkEco: '客制化与现代外设生态',
    checkUpdateCard: '检查更新',
    getLatestLog: '获取驱动客户端最新版本与更新日志',
    currentRunningVer: '当前运行版本',
    latestCloudVer: '云端最新版本',
    buildCode: '构建码: ',
    portableBuild: '开源免安装构建',
    betaExperience: '抢先体验通道',
    versionChangelog: '版本更新记录',
    betaChangelog: 'Beta测试版更新记录',
    latestTag: '(最新)',
    releaseDate: '发布日期：',
    goToUpdateCenter: '前往软件与适配库更新中心',
    locateCurrentLog: '定位当前更新日志',
    openReleasePage: '打开发布页',
    acknowledgments: '鸣谢',
    coreAuthor: '核心独立作者',
    sdkTechSupport: '开源协议与视觉参考支持',
    acknowledgmentsDesc: '感谢开源社区及技术先锋者的公开规范与参考实现，为本项目的底层 HID 通信协议、液态玻璃光学折射与跨设备灯效架构提供了重要支撑。',
    codeContributors: '主要代码与方案贡献者',
    sponsorsList: '赞助者名录',
    sponsorsComingSoon: '爱发电渠道筹备中',
    sponsorsNotice: '爱发电赞助渠道正在配置对接中，赞助者名录将在开通后同步上线展示。\n衷心感谢每一位关注与支持 OpenFlux Hub 开源项目的极客玩家！',
    devAndContact: '开发者与联系',
    officialWebsite: '官方网站',
    contactEmail: '联系邮箱',
    faqTitle: '常见问题解答',
    openSourceNotice: '开源声明',
    mitSelf: 'OpenFlux Hub 自身以 MIT 协议授权',
    totalComponents: '共 48 个组件',
    author: '核心作者',
    license: '开源许可与致谢',
    
    // 日志与故障诊断
    logsTitle: '运行日志与故障排查',
    logsDesc: '自动持久化记录软件运行状态与异常报错，便于故障诊断与排查',
    copyDiagBtn: '复制诊断报告',
    openLogsBtn: '打开日志目录',
    copyDiagSuccess: '已复制运行诊断报告！可直接发送给开发者排查',
    updatesTitle: '软件与适配库更新',
    updatesSubtitle: '双通道云端检测：外设适配数据库热更与驱动客户端本体全量升级',
    driverClient: '驱动客户端: ',
    deviceLib: '外设适配库: ',
    unitsCount: '款',
    ready: '就绪',
    viewReleaseDetails: '打开发布页查看详情',
    downloadOfficialInstaller: '前往下载正式版安装包',
    downloadingPkg: '下载安装包中...',
    copyDiagTooltip: '提取并复制系统环境与近期错误日志',
    openLogsTooltip: '在文件资源管理器中打开日志文件夹',
    techSupportBadge: '接口技术支持',
    authorTitle: 'OpenFlux Hub 独立核心作者',
    openSourceRepoGithub: '开源仓库 (GitHub)',
    nearlinkSdkDoc: '星闪标准 SDK 规范文档',
    bilibili: '哔哩哔哩 (Bilibili)',
    douyin: '抖音主页',
    betaRelease: 'Beta 测试版',
    allAxesWarningTitle: '全轴体库警告',
    allAxesWarningContent: '轴体数据不一定适配当前PCB数据，请谨慎设置。如PCB不支持大磁通量轴体请勿强行设置。',
  },
  faq: {
    q1: '为什么切换回报率后容易不自动连接？',
    a1: '当切换 8KHz / 4KHz / 1KHz 回报率或物理热插拔时，单片机将自动重置底层 PHY 物理层。驱动已内置自动握手守护线程与单片机步进重连机制。如遇 Windows 系统偶发 USB 挂起，拔插一次数据线或在主页点击「重新识别」即可立即恢复高速通讯。',
    q2: '当前驱动客户端支持哪些设备与键盘？',
    a2: 'OpenFlux Hub 采用模块化扩展底座架构，支持已适配公开协议或已安装对应社区扩展包的磁轴键盘、电竞鼠标与外设底座（涵盖 60% / 64 / 68 / 75% / 87 / 98 / 104 等常见配列）。更多外设品类与协议可通过「设置 -> 扩展中心」按需安装扩展包。',
    q3: '如果软件扫描/检测不到键盘应如何处理？',
    a3: '① 基础物理连接排查：请确认键盘已通过原装线缆稳固连接电脑，或无线接收器已插入 USB 接口；机身物理拨档已切换至对应档位（有线/无线）且设备电量充足。若遇 Windows 系统偶发休眠唤醒挂起，可尝试重新插拔一次 USB 连接或在主页点击「重新识别」。\n\n② 设备方案甄别：本驱动专注于低延迟电竞外设生态深度定制，非兼容方案的传统普通键盘暂不支持识别与配置。\n\n③ 新设备同步状态：若您的键盘属于兼容方案但驱动未能检测到，通常是因为该型号为新上市或新批次硬件，数据库与底层协议尚未完成同步。\n\n④ 极速适配通道（硬件探针）：建议加入用户交流群，在群文件中获取专用的「硬件探针工具」，一键读取您当前键盘的 HID 通信描述符与 VID/PID 硬件指纹提供给开发者，将第一时间为您跟进数据库适配与差量更新！',
    q4: '全键消磁校准与 RT (快速触发) 参数是否常驻生效？',
    a4: '是的。在「全键消磁校准」完成行程物理下压后，死区、触发行程与动态 RT 参数将直接烧录存入键盘硬件板载 Flash 芯片。即使彻底退出驱动或更换电脑设备使用，硬件依然保持极速响应。',
  },
  about: {
    groupFramework: '应用框架与运行时',
    groupUI: '界面与前端库',
    groupComm: '设备通讯与系统集成',
    groupFont: '字体与排版资产',
    licenseSummary: 'OpenFlux Hub 以 MIT 协议开源。本软件的发行版本包含下列开源组件，各自按其原始许可证条款分发；完整许可证正文与版权声明见对应项目仓库。',
    trademarkNotice: '本项目为个人与社区独立开源项目，仅基于公开协议与技术文档进行学习与研究，与任何外设品牌厂商及其官方驱动均无任何隶属、合作或授权关系；所有涉及的品牌商标、外设硬件及芯片固件均归各自所有权人并独立维护。本软件仅支持已适配协议或已安装对应社区扩展包的外设硬件。',
    viewSourceCode: '查看本项目源码 (GitHub)',
  },
  betaModal: {
    btnSwitchBeta: '切换至 Beta 测试版',
    warningTitle: '重要警示：切换至 Beta 测试版本渠道',
    warningSub: '请仔细阅读以下测试版风险须知后慎重选择',
    risk1Title: '测试开发版不保证绝对稳定',
    risk1Desc: 'Beta 版包含实验中的最新特性与固件同步协议，可能存在未捕获的 Bug、软件崩溃、配置重置或引起设备运行异常。如您追求日常稳定或有所顾虑，请勿更新此版本；测试版风险需自行承担，若产生软件故障或设备损坏均与开发者无关。',
    risk2Title: '无法在软件内一键降级回正式版',
    risk2Desc: '升级进入 Beta 渠道后，软件内只能继续跟随接收后续 Beta 版本的递进更新，无法直接在软件内一键无损回退到旧正式版。',
    risk3Title: '如何切换回正式版',
    risk3Desc: '若需要返回正式稳定版，请先完全卸载当前的驱动软件，随后前往官网或 GitHub Releases 重新下载正式版安装包覆盖安装。',
    agreeDisclaimer: '我已阅读上述测试须知，同意自行承担Beta版本可能带来的异常风险',
    cancelBtn: '保持当前正式版',
    confirmBtn: '我确认进入 beta 测试版',
    betaChannelActive: '当前已处于 Beta 测试渠道',
    betaChannelActiveDesc: '您正在接收 Beta 测试版更新通道。若需退出 Beta 版，请卸载并重新下载正式版安装包。',
    howToExitBtn: '如何返回正式版？',
    betaTipTitle: '如何退回正式稳定版？',
    betaTipDesc: '由于 Beta 测试版的配置与内核协议向前递进，无法在客户端内直接一键降级。若需要恢复正式版，请先卸载驱动程序，然后前往官网或 GitHub 下载正式版安装包重新安装即可。',
    gotIt: '我知道了',
  },
  disclaimerModal: {
    stableTitle: '欢迎使用：使用前重要须知与免责声明',
    stableSubtitle: '首次启动当前版本，请仔细阅读以下说明后继续使用',
    stableItem1Title: '独立开发与非官方声明',
    stableItem1Desc: '本项目为个人与社区独立开源项目，仅基于公开协议与技术文档进行学习与研究，与任何外设品牌厂商及其官方驱动均无任何隶属、合作或授权关系；本软件仅支持已适配协议或已安装对应社区扩展包的外设硬件。受限于不同电脑系统环境与硬件批次差异，软件运行可能存在偶发性兼容问题。',
    stableItem2Title: '参数调节与操作提示',
    stableItem2Desc: '在修改高级键位参数、灵敏度行程或进行固件相关操作时，请保持设备连接稳定，避免在数据同步过程中拔插数据线或强制关闭软件。',
    stableItem3Title: '免责声明',
    stableItem3Desc: '本软件不作任何绝对稳定性担保。使用本软件纯属个人自愿行为，期间若产生任何软件异常、配置丢失或硬件设备损坏，均由用户自行承担，与开发者无关。',
    stableAgree: '我已阅读上述使用须知，知晓相关风险并同意免责声明（若产生设备异常或损坏与开发者无关）',
    btnStableAccept: '同意并继续',

    betaTitle: '重要警示：欢迎使用 Beta 超前开发测试版',
    betaSubtitle: '当前版本为超前测试构建，请仔细阅读以下风险须知与免责声明后慎重使用',
    betaItem1Title: '独立开发与非官方声明',
    betaItem1Desc: '本项目为个人与社区独立开源项目，仅基于公开协议与技术文档进行学习与研究，与任何外设品牌厂商及其官方驱动均无任何隶属、合作或授权关系；本软件仅支持已适配协议或已安装对应社区扩展包的外设硬件。Beta 版本属于超前开发测试版本，包含正在实验中的最新特性与激进改动，可能存在未捕获的 Bug、偶发性崩溃或配置重置。',
    betaItem1Strong: '如您追求日常稳定或有所担心，请勿使用或更新 Beta 版本。',
    betaItem2Title: '底层协议与硬件异常风险',
    betaItem2Desc1: '测试版包含实验性的底层通信与固件同步协议，在特定环境下',
    betaItem2Strong: '有可能引起软件故障或硬件设备运行异常（如偶发断联、按键触发异常、参数失灵等）',
    betaItem2Desc2: '，不建议在重要竞技比赛或关键工作场景中使用。',
    betaItem3Title: '免责声明与回退说明',
    betaItem3Desc: 'Beta 渠道仅跟随接收后续测试版的递进更新，无法直接在软件内无损降级回旧正式版（若需退回请完全卸载当前驱动后重新安装正式版安装包）。',
    betaItem3Strong: '本软件不作任何绝对稳定性担保，继续使用即代表您自愿承担一切测试风险，因使用 Beta 版本引起的任何软件异常、数据丢失或设备损坏均与开发者无关。',
    betaAgree: '我已了解 Beta 超前开发版的相关风险，知晓若产生软件异常或设备损坏与开发者无关',
    btnBetaAccept: '已知晓风险，同意并继续',

    btnDecline: '拒绝并退出软件',
    declineTip: '拒绝免责条款并立即关闭应用',
  },
  device: {
    scanPrompt: '请连接无线接收器或通过原装 USB 线连接键盘',
    connecting: '正在与设备建立高速握手...',
    connectedMsg: '低延迟握手成功，已同步板载配置',
    noDevice: '未检测到兼容键盘',
    clickToScan: '点击扫描连接',
    pollingRate: '回报率',
    travel: '按键行程',
    deadzone: '死区',
    rapidTrigger: '快速触发 (RT)',
    furyMode: '高性能模式',
    profileName: '当前板载配置',
  },
  trigger: {
    title: '触发行程与RT设置',
    modeTriggerRT: '触发行程与快速重置 (RT)',
    modeDeadzone: '上下极限死区调节',
    modeSwitches: '3D 机械轴体校准指派',
    currentMode: '当前模式',
    setAp: '设置触发行程 (AP)',
    setApDesc: '为所选按键设置物理触发点',
    selectSwitch: '选择轴体:',
    restoreRecommended: '恢复推荐',
    calibrate: '校准',
    travelRange: '行程范围',
    unselectedKeyPreviewTip: '未选按键 (拖动仅手感预览，选中后生效)',
    restoreRecommendedVal: '恢复推荐 ({val}mm)',
    rtDynamicReset: '快速触发 (RT) 动态重置',
    pressSensitivity: '按下灵敏度 (触发点)',
    releaseSensitivity: '抬起灵敏度 (急停重置)',
    continuousRt: '连续快速触发',
    continuousRtDesc: 'RT 行程中也支持连续快速触发',
    continuousRtBadge: '固件 ≥ 0.04',
    rtReadyUnselected: '快速触发 (RT) 就绪 (未选按键)',
    rtEnabledForKeys: '快速触发 (RT) 已生效 ({count}键)',
    rtDisabled: '快速触发 (RT) 已关闭',
    continuousRtOn: '连续RT已开启',
    continuousRtOff: '连续RT已关闭',
    advancedSettings: '高级设置',
    advancedSettingsDesc: '自定义按键的死区与灵敏度精度',
    deadzoneSetting: '死区设置',
    settingBtn: '设置',
    furyModeTitle: '高性能模式',
    furyModeDesc: '开启后提供 0.001mm 极限微行程灵敏度调节。建议更换轴体后执行手动校准',
    rtPressPrecision: 'RT按下精度',
    rtReleasePrecision: 'RT释放精度',
    unlockExtremeHint: '开启高性能模式解锁极限',
    antiGhostSwitch: '防自显优化',
    antiGhostTooltip: '关闭后极限精度下可能会出现按键自显的问题，请谨慎关闭，掉电后会重置为开启状态',
    advancedReady: '高级参数与精度已就绪',
    standardSampling: '标准采样',
    furyActive: '高性能模式激活',
    furyOnToast: '高性能模式已开启 (解锁 0.001mm 极限精度)',
    furyOffToast: '高性能模式已关闭',
    pressAnyKeyTip: '敲击键盘任意键即可在上方结构图查看下压响应。',
  },
  deadzoneTab: {
    initialTitle: '初始死区 (顶部死区)',
    initialDesc: '按键回弹至最高位时的无效过滤行程，避免手指搭在键帽上轻微静压导致误触。',
    topZeroWarning: '顶部死区为 0 时容易误触，请谨慎设置',
    bottomTitle: '触底死区 (底部死区)',
    bottomDesc: '按键猛烈击底时的霍尔波动缓冲死区，防止由于轴芯撞底反弹引起的快速触发抖动。',
    bottomZeroWarning: '触底死区为 0 时容易断触，请谨慎设置',
    quickPreset: '快捷预设',
    extremePreset: '极限 0.00mm',
    recommendedPreset: '推荐 {val}mm',
    extremeModeTitle: '极限模式 (解锁最高0死区)',
    extremeModeDesc: '打开后解锁最高 0.00mm 零死区选项，极致灵敏无延迟。',
    filterTitle: '硬件消抖滤波',
    filterDesc: '芯片数字卡尔曼滤波，抑制桌面震动杂波与温漂。',
    extremeStatusLabel: '极限死区状态：',
    unlockedZero: '已解锁最高零死区',
    standardSafe: '标准安全死区',
    driftSuppressionLabel: '零点温漂抑制：',
    realtimeActive: '实时校准开启',
    syncedRealtime: '死区参数已实时同步生效',
  },
  lighting: {
    title: '灯光设置',
    mainBacklightRgb: '主键盘背光 · 独立RGB',
    underglow: '底灯装饰灯',
    independentRgb: '独立RGB',
    mainKeyboard: '主键盘',
    accentLight1: '装饰灯1',
    spacebar5Leds: '空格5灯独立',
    paintAll: '全键涂色',
    clearPaint: '清空涂色',
    singleColorFineTune: '单色 / 涂色微调',
    clearCustomLight: '消除自定义灯效',
    lightingMode: '灯效模式',
    brightness: '亮度',
    speed: '速度',
    flowDirection: '流动方向',
    fixedStatic: '常亮固定无方向',
    flowForward: '正向流动',
    flowBackward: '反向流动',
    colorPalette: '灯效色彩 (炫彩彩虹):',
    resetPreset: '重置预设',
    fullColorFlow: '全彩流动',
    syncedRealtime: '灯效参数已实时同步生效',
    upperLamp: '上位灯',
    lowerLamp: '下位灯',
    rgbEngineBadge: '星闪双模高速 RGB 渲染引擎',
    rainbowFlowBadge: '炫彩流光模式',
    effectsStripOnly: '灯光效果 (仅 4 种专用灯效)',
    stripProtocol: '贯穿式 ARGB 漫反射硬件控制协议',
    fullSpectrumStatic: '全彩光谱常亮',
    rainbowFlow: '炫彩全彩流动',
    singleColorStatic: '单色常亮',
    pureDynamicFlow: '纯色动态流光',
    singleDynamicMode: '单色动态模式',
    speedAndBrightness: '速度和亮度',
    switchLabel: '开关:',
    stripBrightness: '灯光亮度',
    stripSpeed: '灯光速率',
    rotationDirection: '旋转方向',
    clockwise: '顺时针旋转',
    counterClockwise: '逆时针旋转',
    underglowColor: '底灯色彩',
    effectColor: '灯效色彩',
    fineTuningLeft: '左侧微调中',
    fullSpectrum: '全彩光谱',
    pureDynamic: '纯色动态',
    stripSyncedRealtime: '底灯/灯带参数已实时同步生效',
    tipLighting: '提示：点击鼠标左键修改单键灯光颜色，右键点击取消按键自定义颜色。',
    tipStrip: '提示：鼠标左键点选灯珠修改灯光颜色，右键点击取消涂色；下方可调整灯带专属4大灯效、速度、亮度及旋转方向。',
    indivRgbSingleKey: '独立RGB单键发光',
    effects: {
      L1: '全时恒亮',
      L2: '随波逐流',
      L3: '潮起潮落',
      L4: '涟漪清漾',
      L5: '旋转风暴',
      L6: '幸运彩虹',
      L7: '彩色漩涡',
      L8: '闪耀彩虹',
      L9: '熠熠生辉',
      L10: '移动窗格',
      L11: '行云流水',
      L12: '正弦曲线',
      L13: '斑斓镶嵌',
      L14: '百花争艳',
      L15: '雨落如注',
      L16: '移形换影',
      L17: '踏雪无痕',
      L18: '踏雪寻梅',
      L19: '镭射穿云',
      L20: '水波荡漾',
    },
  },
  keyRemap: {
    title: '按键改键设置',
    tipKeybinds: '提示：在上方点选键位后，点击下方替换键即可瞬间完成映射替换；右键按键可恢复原键。',
    mappedKey: '已替换映射',
    dragOrClickTip: '拖拽下方按键或点击即可即时替换上方选中的目标按键',
    noKeySelectedTip: '提示：尚未在上方选中按键',
    dualSystemTip: '支持 Windows 与 macOS 双系统模式切换 (Cmd ⌘ / Option ⌥)',
    syncedToHardware: '改键映射已实时写入硬件',
    searchKeyPlaceholder: '搜索按键或功能...',
    modifierKeys: '关联按键',
    triggerKey: '触发按键',
    apply: '应用',
    restoreDefaultsToast: '已恢复【{layer}】为出厂默认键位',
    categories: {
      basic: '基础',
      special: '特殊',
      media: '多媒体',
      lighting: '灯效',
      control: '控制',
      combination: '组合键',
      mouse: '鼠标',
      macro: '快捷指令',
    },
  },
  macro: {
    title: '快捷指令与宏编辑器',
    readFromBoard: '从键盘读取板载宏',
    reading: '读取中...',
    chipReady: '板载芯片就绪',
    localStaging: '本地暂存',
    onboardSynced: '板载同步',
    actionsUnit: '动作',
    macroList: '宏列表',
    groupsCount: '共 {count} 组',
    macroRemark: '当前宏备注 / 别名',
    unrecorded: '未录制',
    recorded: '已录制',
    remarkPlaceholder: '可输入备注 (如: 急停滑步)',
    associateInKeys: '支持在按键配置中关联',
    slotHex: '槽位: {hex}',
    macroSettings: '宏设置',
    modesCount: '6种模式',
    clickExecuteRepeat: '点击执行，重复',
    timesNoClickValid: '次，执行期间再次点击无效',
    flashing: '正在烧录...',
    modes: {
      mode1: '点击执行，重复 {n} 次，执行期间再次点击无效',
      mode2: '点击执行，重复 -，执行期间再次点击，重新执行',
      mode3: '点击执行，重复 -，执行期间再次点击，立即停止执行',
      mode4: '点击执行，重复 -，执行期间再次点击，完成本次快捷指令后停止执行',
      mode5: '按住执行，重复次数无限，松开后立即停止执行',
      mode6: '按住执行，重复次数无限，松开后完成本次快捷指令后停止执行',
    },
    repeatTimes: '次',
    recordingTitle: '快捷指令录制',
    startRecord: '开始录制',
    stopRecord: '停止录制',
    clear: '清除',
    save: '保存',
    defaultDelay: '默认延时',
    recordTip: '点击开始录制，开始记录按键动作，最后记得进行保存哦',
    noRecordedActions: '暂无录制动作',
    addKeyboardKey: '添加键盘按键',
    keyDown: '按下',
    keyUp: '抬起',
    delay: '延时',
  },
  deviceSettings: {
    firmwareUpgrade: '键盘硬件固件升级',
    mcuFirmware: '主控固件: {ver}',
    securityNoticeTitle: '固件来源声明与安全通道',
    securityNoticeDesc: '硬件底层固件由品牌原厂维护并数字签名。本开源驱动仅提供云端通道 (api.sparklinkplayjoy.com) 校验与下载，严禁刷入非原厂未知二进制文件以防设备变砖。',
    tipTitle: '温馨建议：',
    tipDesc: '固件更新建议优先前往键盘品牌原厂官网获取并更新，以确保获得针对该型号的最佳稳定性与专属调校特性。',
    modelLabel: '型号:',
    mcuIdLabel: '主板 ID:',
    pcbVerLabel: 'PCB 版本:',
    vidPidLabel: 'VID:PID:',
    checkOfficialFw: '检查硬件固件更新',
    checkingFw: '正在查询固件更新...',
    oemSupportCenter: '硬件原厂固件支持中心:',
    flashWarningTitle: '刷写安全警告：',
    flashWarningDesc: '硬件固件刷写耗时约 1-2 分钟。刷写期间务必保持 USB 有线连接稳固，切勿拔出线缆或关机断电，否则将破坏 Bootloader 导致键盘无法启动。',
    maintenanceTitle: '设备维护与应急重置',
    emergencyResetTitle: '按键无法输入急救 (解除校准锁定 / 恢复触发行程)',
    emergencyResetDesc: '若打字无反应或误入锁死模式，点此一键释放锁定并恢复推荐行程 (0.40mm)',
    emergencyResetBtn: '一键急救恢复',
    emergencyRecovering: '正在急救恢复中...',
    factoryResetTitle: '恢复出厂设置',
    factoryResetDesc: '清空板载 Flash，复位全部性能与映射为出厂原生预设',
    factoryResetBtn: '恢复出厂预设',
    restoring: '正在复位中...',
    softRestartTitle: '软重启键盘主控',
    softRestartDesc: '软复位主控芯片并重新加载 USB 枚举',
    softRestartBtn: '立即软重启',
    restarting: '正在重启...',
    rescueTitle: '重载出厂校准 (救砖复活)',
    rescueDesc: '强制从只读备份区重载磁轴标定参数，恢复按键打字响应',
    rescueBtn: '立即救砖',
    rescuing: '正在重载校准中...',
    rescueSuccessTitle: '救砖指令执行成功',
    rescueSuccessSub: '已成功从键盘芯片出厂备份区重载磁轴标定数据',
    rescueModalPoint1: '磁轴标定基准数据已全量重置为硬件出厂默认值。',
    rescueModalPoint2: '单片机冷重启后即可完全恢复正常按键打字响应。',
    rescueModalPowerCycleTitle: '【关键断电提示】请务必执行物理拔插！',
    rescueModalPowerCycleDesc: '磁轴传感器冷启动需要彻底断电。请立即拔掉键盘 USB 数据线，等待 5 秒（让主板滤波电容完全放电），然后再重新插回电脑，键盘即可彻底复原打字！',
    rescueModalClose: '我已拔插断电，立即测试打字',
    notConnectedRescue: '未连接键盘！请先通过 USB 数据线接入打不了字的键盘。',
    rescueSuccessToast: '【救砖指令已完成】请拔下 USB 数据线，等 5 秒彻底断电后再插回！',
    rescueFailToast: '重载出厂校准失败，亦可长按键盘物理 Fn + Space 3秒执行硬件恢复',
    deviceHardwareParams: '当前设备出厂硬件参数与 SN',
    copySn: '复制 SN',
    snCopied: '已复制',
    snLabel: '硬件 SN:',
    mcuVerLabel: '主控程序版本:',
    pcbHardwareVer: 'PCB 硬件版本:',
    hardwareBoardId: '硬件主板 ID:',
    layoutSpecLabel: '配列规格:',
    commInterfaceLabel: '通信接口:',
    usbSpeedWired: 'USB 极速有线',
    pollingRateMaxLabel: '回报率上限:',
    driverVersion: '驱动版本: {ver} (开源发布版)',
    softwareAndDbUpdate: '软件与适配库更新',
  },
  switches: {
    title: '磁轴数据库与多轴混插',
    brandSelection: '轴体品牌选择',
    searchPlaceholder: '搜索轴体名称、品牌或行程规格...',
    browseAllDbBtn: '浏览软件全轴体库设置',
    closeAllDbBtn: '返回专属轴体库',
    dedicatedTag: '专属适配',
    dedicatedSupportTitle: '专属适配支持 (出厂验证)',
    fullLibraryBrowsingTitle: '全库轴体浏览 (未绑定专属库)',
    noDedicatedFound: '未检测到专属适配轴体库',
    noDedicatedDesc: '当前键盘在数据库中未绑定专属适配轴体库，正在展示通用全量轴体供参考。',
    probeTip: '不同 PCB 霍尔方案差异较大，建议优先设置已知兼容的轴体，或使用【PCB适配探针】拉取硬件数据导入驱动建库适配。',
    authDbTitle: '已核准轴体参数库',
    authDbDesc: '已对轴体库进行校验，收录真实标定参数 (已过滤隐藏未核准轴体)。',
    currentModelLabel: '当前机型:',
    factoryDefaultLabel: '出厂标配:',
    switchesCount: '共 {count} 款',
    noMatchesFound: '当前分类未找到匹配轴体',
    noMatchesDesc: '在当前分类中未搜索到与 “{query}” 相关的轴体',
    viewAllMatches: '查看全库匹配轴体 ({count} 款)',
    unlockSearchPrompt: '解锁【浏览软件全轴体库】继续搜索全部 220+ 款轴体 →',
    unlockedFullBadge: '已解锁全库 (点击锁定本机轴体)',
    currentSwitchLabel: '当前轴体:',
    syncedHardware: '轴体配置已实时同步硬件',
    riskModalTitle: '跨型号轴体库浏览与设置风险警告',
    riskModalSubtitle: '当前键盘硬件已由原厂标定专属适配轴体库（共 {count} 款）',
    fullDbWarning: 'PCB 霍尔与固件不一定适配：全库轴体数据包含行程规格，非专属适配轴体不一定适配当前键盘主控与传感器。',
    fluxWarning: '大磁通量轴体特别警告：大磁通量磁轴在未适配的 PCB 霍尔上极易出现磁饱和、断触或按键无法回弹断开，严重甚至容易烧毁霍尔，若PCB厂商严肃说明不支持高磁通量轴体请不要使用。',
    recoveryGuide: '异常恢复指引：明确告知如遇异常可随时关闭全部轴体数据库切换回标准轴体库数据，并重新校准。',
    iUnderstand: '我已知晓并谨慎配置',
    cancelReturn: '取消返回',
    acknowledgeRiskUnlock: '已知晓风险，解锁全库浏览',
    allBrands: '全部',
    selectKeysFirstTip: '请先在上方键盘选中需要更换轴体的按键，再点击轴体分配！',
    targetKeysCount: '已选 {count} 颗按键',
    noKeysSelectedBadge: '未选按键 (请先在上方点选按键)',
    selectKeysPromptTip: '请先在上方键盘点选一颗或多颗按键',
    readyToApplyToKeys: '点击轴体即可分配至选中的 {count} 颗按键',
  },
  advanced: {
    clickKeyHint: '点按上方键盘直接填充按键',
    advancedKeyBadge: '高级键',
    keyConfiguredMode: '按键已配对应模式',
    chooseConfig: '选择高级功能配置',
    clickForQuickConfig: '点击进入单页快速配置',
    footerHint: '磁轴极速算法 · 板载硬件存储',
    hoverPrincipleHint: '鼠标悬浮高级键查看功能原理',
    configuredKeys: '已配置高级键',
    noConfiguredKeys: '暂无配置高级键',
    noConfiguredKeysDesc: '点击左侧卡片直接为按键配置高级功能',
    restoreDefault: '恢复默认',
    clearAll: '清空',
    keyParamLabel: '按键:',
    editTooltip: '修改配置',
    deleteTooltip: '删除',
    maxRules: '最大支持 20 组硬件并发规则',
    onboardReady: '板载就绪',
    keyTest: '按键测试',
    physicalPressDisplay: '物理按压即显',
    currentlyPressed: '当前按下:',
    waitingPress: '等待按键敲击...',
    releaseTrajectory: '抬起轨迹:',
    noHistory: '暂无历史',
    antiGhostPassed: '按键物理防冲突检验通过',
    editingConfig: '（编辑配置）',
    newConfig: '（新建配置）',
    boundKey: '绑定按键',
    bindType: '绑定类型',
    advancedKeyType: '高级按键类型',
    deleteConfigBtn: '删除配置',
    confirmBtn: '确定',
    cancelBtn: '取消',
    triggerDelay: '触发延迟',
    delayTime: '延迟时间',
    clickToEditDelay: '点击修改触发延迟',
    clickToEditDelayTime: '点击修改延迟时间',
    triggerTime: '触发时间',
    shallowTravel: '浅按行程',
    deepTravel: '深按行程',
    setTravel: '设置行程',
    dksDesc: '配置 DKS 四阶动作触发深度',
    basicKeys: '基本字符',
    extendedKeys: '扩展字符',
    mouseControl: '鼠标控制',
    dragOrClickAssign: '拖拽或点击填入: {key}',
    principleTitleSuffix: '原理说明',
    loadedKeyInto: '已将按键 [{char}] 载入 {name} 配置',
    diffKeyWarning: '请选择不同的按键绑定为对冲互锁组（如 A 和 D）',
    diffKeyRsWarning: '请选择不同的按键绑定为急停互锁组（如 S 和 W）',
    decreaseVal: '减少数值',
    increaseVal: '增加数值',
    clickToInputVal: '点击可直接使用键盘输入精确数值',
    waitingKeySelect: '正在等待按键选择...',
    actionKey: '动作按键',
    fourStageBinding: '4阶功能绑定',
    dksStages: {
      initialPress: '初压',
      deepPress: '深压',
      initialRelease: '初放',
      fullRelease: '全放'
    },
    action: '动作',
    assignedActionToast: '已分配动作键 [{ch}] 到动作 {num}',
    pressDown: '按键下压',
    keyRelease: '按键释放',
    clickToEditShallow: '点击修改按键下压浅行程 (按压起始)',
    clickToEditDeep: '点击修改按键下压深行程 (按压触底)',
    clickToEditReleaseDeep: '点击修改按键释放深行程 (触底抬起)',
    clickToEditReleaseShallow: '点击修改按键释放浅行程 (完全抬起)',
    dksHint: '交互支持：按住鼠标左键左右拖拽可拉出/擦除连线；直接点击方块可连通。',
    selectKey: '请选择按键',
    mptSubDesc: '深入下压此键触发各阶段按键',
    mptTriggerConfig: '分段触发配置 (按压深度递增触发对应阶段按键)',
    depthMustIncrease: '深度值必须递增',
    mmInputSupport: '支持直接用键盘输入精确 mm 数值',
    stage: '阶段',
    mptFooterHint: '· 随着按键深入下压，依次触发对应设定的按键',
    totalTravelRange: '总键程范围: 0.1mm - 4.0mm',
    mtSubDesc: '单击或长按此键以触发右侧配置',
    triggerKeyConfig: '触发按键配置',
    tapTrigger: '单击触发',
    triggerTimeLessThan: '触发时间小于',
    clickToEditTriggerTime: '点击修改触发时间',
    holdTrigger: '长按触发',
    triggerTimeGreaterThan: '触发时间大于',
    endSubDesc: '按下与松开此键以分别触发不同按键',
    pressTrigger: '按下触发',
    pressTriggerDesc: '按下按键时立即触发对应按键',
    releaseTrigger: '松开触发',
    clickToEditTriggerDelay: '点击修改触发延迟',
    key1: '按键1',
    key2: '按键2',
    clickKeyHint: '请点击上方键盘或右侧字符库选择按键',
    tglSubDesc: '点击按键即可切换锁定 / 解除状态',
    tglScenarios: '触发按键配置与应用场景',
    continuousLockTrigger: '持续锁定触发',
    continuousLockDesc: '按下一次该按键，硬件将持续向主机发送按下信号（等同于物理一直按住不放）。',
    clickAgainRelease: '再次点击解除',
    clickAgainReleaseDesc: '再次按下该按键时，硬件立即释放该按键信号，恢复常态。非常适合射击游戏持续开火、大地图自动奔跑等场景。',
    tglFooterHint: '· 适合自动奔跑、持续开火、技能长按等特殊操作',
    noPhysicalHold: '免物理长按',
    dksTravelModalSubtitle: '配置 DKS 四阶动作触发深度',
    dynamicSchematicNotice: '动态示意图仅供参考',
    dragInitialShallow: '拖动调节：按压起始 / 完全抬起',
    dragDeep: '拖动调节：按压触底 / 触底抬起',
    restoreDefault: '恢复默认',
    setInitialPress: '设置（按压起始 / 完全抬起）',
    setDeepPress: '设置（按压触底 / 触底抬起）',
    dksShallowNotice: 'DKS 浅层动作的触发点 (建议 0.20 ~ 2.00mm)',
    dksDeepNotice: 'DKS 深层动作的触发点 (建议 2.00 ~ 3.50mm)',
    travelStage: '行程阶段',
    pressStart: '按压起始',
    pressBottom: '按压触底',
    releaseBottom: '触底抬起',
    releaseFull: '完全抬起',
    currentTravel: '当前行程：',
    finishSetting: '完成设置',
    holdThresholdSetToast: '长按判定阈值已设置为 {val}ms',
    releaseDelaySetToast: '松开触发延迟已设置为 {val}ms',
    delayTimeSetToast: '延迟时间已设置为 {val}ms',
    selectBoundKeyWarning: '请选择绑定按键',
    selectBoundKeyWarningMPT: '请选择绑定按键 (点击上方键盘按键或槽位)',
    depthMustIncreaseWarning: '三个深度值必须递增，每个值必须比前一个值大',
    assignAllStagesWarning: '请为所有三个阶段分配触发按键',
    savedConfigToast: '已保存 {name} 并应用到键盘',
    deletedConfigToast: '已删除该高级键配置并同步键盘',
    clearedConfigToast: '已清空当前设备的高级键配置并同步键盘',
    restoredDefaultToast: '已恢复出厂默认（清空当前设备的高级键配置）',
    assignedKeyToSlotToast: '已将按键 [{ch}] 分配至槽位',
    clickOrDragKeyHint: '点击后在下方按键库或上方键盘选键，也可直接从上方键盘拖拽',
    filledKeyToSlotToast: '已将按键 [{ch}] 填入槽位',
    clickOrDragKeyHint2: '点击后在右侧字符库或上方键盘分配按键，或直接从上方键盘拖拽',
    filledKeyToTargetToast: '已将按键 [{ch}] 填入{label}',
    pleaseSelect: '请选择',
    setAsMainBoundToast: '已将按键 [{ch}] 设为主绑定按键',
    selectedPrefix: '已选: ',
    assign: '分配',
    toBeSelected: '待选',
    mouseKeys: {
      left: '鼠标左键',
      right: '鼠标右键',
      middle: '鼠标中键',
      forward: '前进',
      back: '后退',
      scrollUp: '滚轮上',
      scrollDown: '滚轮下',
    },
    tabs: {
      SOCD: { name: '设定优先 (SOCD)', code: 'SOCD', desc: '智能处理反向指令冲突' },
      RS: { name: '迅洁 (RS)', code: 'RS', desc: '两个按键中会优先触发按下更深的按键' },
      DKS: { name: '动态键程 (DKS)', code: 'DKS', desc: '模拟一个按键按压深度实现4种功能' },
      MPT: { name: '多段触发 (MPT)', code: 'MPT', desc: '单次按压过程中分阶段触发不同指令' },
      MT: { name: '双效点击 (MT)', code: 'MT', desc: '一个按键绑定两种功能，按住为一种功能，单击...' },
      TGL: { name: '火力全开 (TGL)', code: 'TGL', desc: '按键状态持久化' },
      END: { name: '松开触发 (END)', code: 'END', desc: '松开按键时触发指定按键或功能' },
    },
    principles: {
      SOCD: {
        title: '设定优先 (SOCD)',
        principle: '智能处理反向指令冲突',
        features: [
          '按住A键触发A，不松开A键的同时按住B，触发B',
          '按住A键触发A，不松开A键的同时按住B，触发A',
          '按住A键触发A，不松开A键的同时按住B，触发B',
          '按住A键触发A，不松开A键的同时按住B，AB键都是不触发',
        ],
        tip: '部分竞技游戏(CS2等)已禁用设定优先 (SOCD)功能，使用可能导致封号，请谨慎开启。',
      },
      DKS: {
        title: '动态键程 (DKS)',
        principle: '通过四段压力感应实现单键多重操作',
        features: [
          '一个按键，按下到松开的键程过程中，能触发 4 个按键',
        ],
        tip: '在CS2中可实现一键急停一键跳投功能',
      },
      MPT: {
        title: '多段触发 (MPT)',
        principle: '单次按压过程中分阶段触发不同指令',
        features: [
          '按下过程中可以阶段性触发三个按键，松开过程中逐一取消按键触发',
        ],
        tip: '《赛车计划》中：轻压转向微调/中压常规转向/重压急转',
      },
      MT: {
        title: '双效点击 (MT)',
        principle: '通过单击/长按触发两种独立功能',
        features: [
          '“快速”按压一次触发按键A(500ms内)，“长按”触发按键B(大于500ms)',
        ],
        tip: 'MOBA游戏中可设置智能施法',
      },
      TGL: {
        title: '火力全开 (TGL)',
        principle: '按键状态持久化',
        features: [
          '按压按键一次，按键一直触发，再按压一次，按键取消触发',
        ],
        tip: '火力全开 (TGL)功能可能违反“禁止宏”规则，建议在游戏前关闭。',
      },
      END: {
        title: '松开触发 (END)',
        principle: '按键回弹至设定位置时触发指令',
        features: [
          '按压按键时，触发A键，在松开按键时，瞬间触发一次B键',
        ],
        tip: '《osu!》中实现理论极限BPM，敲击后快速回弹触发',
      },
      RS: {
        title: '迅洁 (RS)',
        principle: '通过按压按键快速触发指令',
        features: [
          '当AB两键同时按压时，A键比B键按压更多，触发A键，当AB键同时触底，AB键都触发',
        ],
        tip: '在无畏契约中可实现急停功能',
      },
    },
    socdModes: [
      { title: '最后输入优先级 (后覆盖)', desc: '后按键覆盖前按键，后按键释放时前按键自动恢复' },
      { title: '绝对优先级 (按键1优先)', desc: '按键1按下时始终优先触发，按键2无法响应' },
      { title: '绝对优先级 (按键2优先)', desc: '按键2按下时始终优先触发，按键1无法响应' },
      { title: '中立相抵消', desc: '两键同时按下时互相抵消，不触发任何按键' }
    ],
    rsModes: [
      { title: '相对运动急停（双向互相急停）', desc: '后按键激活瞬间立即复位前按键，急停零延迟' },
      { title: '绝对急停（按键1优先）', desc: '按键1激活时强制中断按键2并复位' },
      { title: '绝对急停（按键2优先）', desc: '按键2激活时强制中断按键1并复位' }
    ]
  },
  performance: {
    sleepSettings: '休眠设置 (分钟)',
    sleepDesc: '设备空闲指定时间后，灯光会自动进入休眠状态',
    neverSleep: '永不休眠',
    pollingRateTitle: '回报率设置 (Hz)',
    pollingRateTooltip: '更高的回报率带来更低的输入延迟。16KHz/32KHz 超高回报率需安装专用 USB 3.0 驱动并在 USB 3.0 接口下运行',
    pollingRateDesc: '较高的键盘回报率，可以减少输入延迟的影响',
    pollingRateDesc32k: '较高的键盘回报率，可以减少输入延迟的影响（16K/32K 档位需专用 USB 3.0 驱动支持）',
    requiresUsb3Toast: '{label} 超高回报率需要专用 USB 3.0 驱动与 USB 3.0 接口支持',
    requiresUsb3BubbleDesc: '超高回报率需要专用 USB 3.0 驱动与 USB 3.0 接口支持。',
    speedPollingRateLabel: '{label} 极速回报率',
    clickToDownloadUsb3: '点击前往下载 USB 3.0 驱动',
    driverRequired: '需驱动',
    max: '最高',
    maxDriverFree: '免驱最高',
    debounceTitle: '按键防抖优化',
    debounceDesc: '减少按键抖动导致的重复触发问题',
    rtStabilityTitle: 'RT稳定性设置',
    rtStabilityDesc: '手动调节 RT 参数的响应激进度。向「极限」调整响应更快，向「稳定」调整按键更稳。',
    extreme: '极限',
    balanced: '平衡',
    stable: '稳定',
    stabilityModeTitle: '稳定性模式 (防误触)',
    stabilityModeDesc: '开启后有效抑制桌面振动或手指微抖导致的误触与断触，提升极限行程下的输入稳定性',
    stabilityActiveBadge: '已开启',
    winLockTitle: 'Win键锁定',
    winLockDesc: '开启后，Win键将被锁定无法使用，防止游戏中误触',
    winLockNotice: '注：此功能为软件级屏蔽锁定，非机身物理【Fn + Win】硬件指示灯效果（不会改变键盘原有灯效）。',
    macModeTitle: '切换为Mac模式',
    macModeDesc: '切换Mac模式后，会将默认层切换到MacOS',
    adaptiveCalibTitle: '自适应动态校准2.0',
    adaptiveCalibDesc: '开启后，在键盘使用过程中会自动进行校准修正，每次触发都会进行修正补偿行程参数',
    deviceLabel: '设备:',
    currentRateLabel: '当前回报率:',
    latencyApprox: '延迟约',
    highestHardwareGear: '最高硬件档位',
    realtimeSynced: '配置实时自动同步生效中',
    rateSwitchedToast: '回报率已切换为 {rate} ({time}ms)，硬件自愈重连中...',
    defaultKeyboard: '星闪外设'
  },
  profileManager: {
    centerTitle: '键盘配置方案中心',
    onboardAndLocal: '板载 Flash + 本地离线库',
    centerDesc: '板载硬件槽位支持免驱离线使用；本地配置库支持无上限存储各款游戏专属参数',
    importConfigBtn: '导入配置文件',
    newLocalBtn: '新建本地方案',
    onboardTitle: '键盘方案',
    onboardSlotsCount: '板载硬件 4 槽位',
    onboardTooltip: '板载配置存储在您的键盘设备硬件 Flash 里，可以在任意计算机上随时生效。若要加载配置到板载里，可直接点击本地配置的“写入键盘”或拖拽到此处的槽位上。',
    onboardSubtitle: '自定义或者选择板载系统方案 (脱离驱动在任意电脑均保持生效)',
    currentActive: '当前激活:',
    saveWrite: '保存写入',
    cancel: '取消',
    rename: '重命名',
    remarkLabel: '备注：{remark}',
    addRemark: '+ 添加备注',
    inputRemarkPlaceholder: '输入备注 (选填)',
    currentConfigBadge: '当前配置',
    dragHint: '提示：可直接拖拽右侧本地方案覆盖到上方槽位',
    onboardFlashReady: '板载 Flash 离线就绪',
    localDbTitle: '本地配置库 (自定义方案)',
    localProfilesCount: '{count} 套方案',
    localDbTooltip: '本地方案存储在驱动软件中，不占用键盘硬件有限的 4 个板载槽位。您可以存储无限套各款游戏的专属方案，并通过“写入键盘”随时切换到当前设备。',
    localDbSubtitle: '先保存在驱动中不占硬件Flash，需要时一键写入或拖拽至板载生效',
    searchPlaceholder: '搜索本地方案...',
    noMatchingProfiles: '暂无符合条件的本地方案',
    clickCreateProfile: '点击新建一个本地配置',
    writeToBoardBtn: '写入板载',
    copyDuplicate: '复制副本',
    deleteFromLocal: '从本地库删除',
    dragToLeftHint: '支持拖拽卡片至左侧写入 · 离线安全保存',
    importExistingBtn: '导入已有配置文件',
    writeModalTitle: '写入方案至键盘板载硬件',
    writeModalDescPrefix: '即将将本地方案',
    writeModalDescSuffix: '写入并覆盖键盘硬件板载槽位：',
    slotReplaceDesc: '当前槽位设置将被「{name}」参数替换',
    confirmWriteBtn: '确认写入硬件并激活',
    slotNamePrefix: '板载槽位 #'
  },
  calibrationReminder: {
    modalTitle: '轴体校准提醒',
    detectedKeys: '检测到待校准按键',
    experienceDesc: '为了更好的磁轴手感与极速触发体验',
    keysCount: '{count} 键待校准',
    detailDesc: '当前键盘有部分按键尚未建立霍尔行程校准基线。建议进行一次快速全键校准，以获取更精准的触发行程、死区补偿与 RT 快速切断响应。',
    laterBtn: '稍后校准',
    calibrateNowBtn: '立即校准'
  },
  usb3Prompt: {
    title: '驱动安装提示',
    desc: '检测到您的设备支持超高回报率硬件方案。若要开启 16KHz 或 32KHz 极速回报率，请下载安装专用的 USB 3.0 驱动，并使用原装或高品质 USB 3.0 数据线。安装后请重新插拔设备即可自动生效。',
    neverRemind: '不再提醒',
    downloadBtn: '下载 USB 3.0 驱动'
  }
};


// ===== 1.1.7 补全：近期新增功能的翻译键（此前只在代码里写死中文兜底，英文/日文界面会显示中文） =====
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
__setPath('advanced.hoverViewPrinciple', '悬停查看原理说明');
__setPath('advanced.rsModes.0.title', '相对运动急停（双向互相急停）');
__setPath('advanced.rsModes.0.desc', '后按键激活瞬间立即复位前按键，急停零延迟');
__setPath('advanced.rsModes.1.title', '绝对急停（按键1优先）');
__setPath('advanced.rsModes.1.desc', '按键1激活时强制中断按键2并复位');
__setPath('advanced.rsModes.2.title', '绝对急停（按键2优先）');
__setPath('advanced.rsModes.2.desc', '按键2激活时强制中断按键1并复位');
__setPath('advanced.socdModes.0.title', '最后输入优先级 (后覆盖)');
__setPath('advanced.socdModes.0.desc', '后按键覆盖前按键，后按键释放时前按键自动恢复');
__setPath('advanced.socdModes.1.title', '绝对优先级（按键1优先）');
__setPath('advanced.socdModes.1.desc', '按键1始终优先于按键2');
__setPath('advanced.socdModes.2.title', '绝对优先级（按键2优先）');
__setPath('advanced.socdModes.2.desc', '按键2始终优先于按键1');
__setPath('advanced.socdModes.3.title', '中立相抵消');
__setPath('advanced.socdModes.3.desc', '两个按键同时按下时互相抵消');
__setPath('betaModal.backToRelease', '切回正式稳定版');
__setPath('calibration.disabledBadge', '校准已关闭 · 待机中');
__setPath('calibration.disabledNotice', '硬件校准已关闭 · 请打开右上角开关进行按键标定与实时曲线采集');
__setPath('calibration.disabledPrompt', '硬件校准未开启');
__setPath('calibration.enableHint', '开启右上角「硬件校准」开关后开始测试');
__setPath('calibration.hwDisabled', '硬件校准已关闭');
__setPath('calibration.restarted', '已重置会话，重新进入硬件校准模式');
__setPath('calibration.restoreError', '恢复出厂标定发生异常，请重试。');
__setPath('calibration.restoreFail', '恢复出厂标定失败，请确认键盘已通过有线连接。');
__setPath('calibration.restoreSuccess', '已成功恢复出厂默认标定！');
__setPath('calibration.startHwSuccess', '已进入硬件校准模式，请将按键逐一按到底完成标定');
__setPath('calibration.startHwFail', '进入硬件校准模式超时或失败，可点击「紧急退出校准」恢复正常按键输入');
__setPath('calibration.emergencyExitBtn', '紧急退出校准 / 恢复按键输入');
__setPath('calibration.spotlightTitle', '开启硬件校准模式');
__setPath('calibration.spotlightDesc', '校准期间键盘会暂停常规打字并进入霍尔采样。请先拨动下方开关开启硬件校准，随后逐一将按键按压触底完成标定。');
__setPath('calibration.spotlightPreviewOnly', '仅查看当前校准状态');
__setPath('calibration.emergencyExitTip', '若出现灯光可调但无法正常打字触发，点此立即强制退出硬件校准态');
__setPath('calibration.emergencyExitDone', '已强制退出硬件校准模式并恢复正常按键输入');
__setPath('common.defaultKeyboard', '客制化键盘');
__setPath('common.disabledForNow', '暂不可调');
__setPath('common.keysUnit', '键');
__setPath('common.manual', '手动');
__setPath('common.reading', '回读中');
__setPath('common.reread', '重新回读');
__setPath('common.unsupported', '暂未部署');
__setPath('deviceSettings.connectFirst', '未连接键盘！请先通过 USB 数据线连接键盘设备。');
__setPath('lighting.clearStrip', '清空灯带');
__setPath('lighting.spacebarWhole', '空格整体');
__setPath('macro.recordingTipActive', '正在实时监听键盘输入，请敲击按键...');
__setPath('settings.appUrlNotConfigured', '云端驱动更新地址未设置');
__setPath('settings.appUrlNotConfiguredTip', '暂未配置驱动更新云端直链。可点击下方「打开发行版下载页」获取最新 Release 安装包。');
__setPath('settings.betaCannotDowngrade', 'Beta 测试版不支持向后回退至正式版');
__setPath('settings.betaCannotDowngradeTip', '当前本地已安装并运行 Beta 测试版，无法直接在线回退至旧正式版本。若需彻底回归正式稳定版，请下载正式版安装包重新安装。');
__setPath('settings.dbError', '数据库检测异常');
__setPath('settings.dbUrlNotConfigured', '云端数据库更新地址未设置');
__setPath('settings.dbUrlNotConfiguredTip', '暂未配置数据库 Manifest 云端直链。可直接点击下方「导入离线适配包」使用社群分发的数据包。');
__setPath('settings.defaultAppChangelog', '包含最新星闪连接稳定性优化与性能提升');
__setPath('settings.defaultDbChangelog', '包含最新星闪方案外设键盘规范与按键行程参数');
__setPath('settings.driverCheckError', '驱动检测异常');
__setPath('settings.isDownloading', '正在下载...');
__setPath('settings.noNewBeta', '暂无更新的 Beta 测试版 (正式版构建更新)');
__setPath('settings.overwritingDb', '正在覆写数据库...');
__setPath('trigger.backToTrigger', '返回');
__setPath('trigger.modeSpaceLayout', '空格分裂 / 整体布局');
__setPath('trigger.spaceLayoutDesc', '选择物理空格作为一个整体设置，还是按三段分裂空格分别设置');
__setPath('trigger.spaceLayoutDesc2', '选择物理空格作为一个整体设置，还是按两段分裂空格分别设置');
__setPath('trigger.spaceLayoutHint', '切换后键盘上方的配列图会立即刷新，按键与硬件电气位重新一一对应；已保存的触发参数按电气位保留，不会丢失。');
__setPath('trigger.spaceLayoutTitle', '空格布局');
__setPath('trigger.spaceLayoutUnsupported', '当前键盘不支持空格布局设置');
__setPath('trigger.spaceLayoutUnsupportedDesc', '只有物理空格由多个独立电气位组成的机型（如 66 配列分裂空格键盘）才需要区分「整空格 / 拆分空格」。');
__setPath('trigger.spaceSplit', '拆分空格');
__setPath('trigger.spaceSplitDesc', '空格拆成 3 个独立按键（左 / 中 / 右），可分别设置行程与 RT，触发互不影响。');
__setPath('trigger.spaceSplit2Desc', '空格拆成 2 个独立按键（左 / 右），可分别设置行程与 RT，触发互不影响。');
__setPath('trigger.spaceWhole', '标准整空格');
__setPath('trigger.spaceWholeDesc', '整个空格作为 1 个按键统一设置行程与 RT；写入时自动覆盖全部 3 个电气位。');
__setPath('trigger.spaceWhole2Desc', '整个空格作为 1 个按键统一设置行程与 RT；写入时自动覆盖全部 2 个电气位。');
__setPath('trigger.rereadTip', '从键盘板载内存重新回读轴体与触发参数（在官网驱动改完后点这里刷新）');

// ===== M4 补全：外观与壁纸中心 / 性能模式 / 子页签与弹窗完整多语言键 =====
__setPath('appearance.openHub', '外观与壁纸中心');
__setPath('appearance.modalAriaLabel', '外观与壁纸设置');
__setPath('appearance.back', '返回');
__setPath('appearance.personalization', '个性化');
__setPath('appearance.wallpapersTab', '壁纸库');
__setPath('appearance.hubTab', 'HUB 外观');
__setPath('appearance.componentsTab', '组件预设');
__setPath('appearance.importTheme', '导入主题');
__setPath('appearance.exportTheme', '导出主题');
__setPath('appearance.resetTheme', '恢复默认主题');
__setPath('appearance.resetDone', '已恢复默认主题');
__setPath('appearance.eyebrow', '属于你的个性空间');
__setPath('appearance.title', 'HUB 外观');
__setPath('appearance.perfConciseBadge', '简洁模式已开启');
__setPath('appearance.perfHighBadge', '高性能毛玻璃');
__setPath('appearance.subtitle', '颜色、字体、样式与壁纸均实时作用于 HUB 界面');
__setPath('appearance.currentBg', '当前背景');
__setPath('appearance.defaultWallpaper', '默认纯色画布');
__setPath('appearance.changeWallpaper', '更换壁纸');
__setPath('appearance.bgBlur', '背景模糊度');
__setPath('appearance.bgBrightness', '背景亮度');
__setPath('appearance.wallpaperReset', '已恢复默认背景');
__setPath('appearance.resetBg', '恢复默认背景');
__setPath('appearance.enableGlass', '切回高性能模式以启用模糊');
__setPath('appearance.interfaceStyle', '界面风格与性能模式');
__setPath('appearance.stylePreset', '材质风格');
__setPath('appearance.styleAppleGlass', 'Apple Glass 毛玻璃');
__setPath('appearance.styleLiquidGlass2', '液态玻璃 2.0（光学折射）');
__setPath('appearance.styleLiquidGlass2Desc', '九宫格光学折射透镜 · 经典全玻璃卡片');
__setPath('appearance.styleLiquidGlass3', '液态玻璃 3.0（原生光学）');
__setPath('appearance.styleLiquidGlass3Desc', '清透折射交互层 · 单层哑光内嵌卡 · 同心圆角与 0.5px 发丝线');
__setPath('appearance.styleSolidCleanDesc', '纯净哑光实色 · 极简发丝边框与高可读对比');
__setPath('appearance.styleCompactProDesc', '紧凑专业高密度布局 · 零模糊疾速响应');
__setPath('appearance.lg3Badge', '3.0 光学');
__setPath('appearance.lg3PrimaryBadge', '首要');
__setPath('appearance.lg3Connected', '已连接');
__setPath('appearance.lg3CopyMetadata', '点击复制版本信息');
__setPath('appearance.lg3CopiedMetadata', '已复制版本信息');
__setPath('appearance.styleSolidClean', 'Solid Clean 纯净实色');
__setPath('appearance.styleCompactPro', 'Compact Pro 紧凑专业');
__setPath('appearance.radiusScale', '圆角体系');
__setPath('appearance.radiusApple', 'Apple 标准圆角');
__setPath('appearance.radiusSharp', 'Sharp 利落硬朗');
__setPath('appearance.radiusPill', 'Pill 柔和胶囊');
__setPath('appearance.glassBlur', '毛玻璃模糊');
__setPath('appearance.glassOpacity', '表面不透明度');
__setPath('appearance.perfModeLabel', '渲染性能模式');
__setPath('appearance.perfHigh', '高性能模式');
__setPath('appearance.perfConcise', '简洁模式');
__setPath('appearance.themeModeTitle', '主题模式与配色');
__setPath('appearance.lightMode', '浅色');
__setPath('appearance.darkMode', '深色');
__setPath('appearance.systemMode', '跟随系统');
__setPath('appearance.presetsTitle', '主题方案');
__setPath('appearance.deleteTheme', '删除自定义主题');
__setPath('appearance.colorLayout', '页面色彩排布');
__setPath('appearance.layoutNeutral', '中性工作室');
__setPath('appearance.layoutTinted', '微醺着色');
__setPath('appearance.layoutHighContrast', '高对比');
__setPath('appearance.textContrast', '文字对比度');
__setPath('appearance.textContrastStandard', '标准');
__setPath('appearance.textContrastEnhanced', '增强');
__setPath('appearance.textContrastHigh', '高对比');
__setPath('appearance.glassOptics', '液态玻璃风格');
__setPath('appearance.glassOpticsBalanced', '平衡清晰');
__setPath('appearance.glassOpticsCrystal', '极致通透');
__setPath('appearance.glassOpticsHint', '平衡清晰兼顾通透与可读性；极致通透呈现更强边缘折射与菲涅耳高光');
__setPath('appearance.glassOverlayMode', '浮层与提示材质');
__setPath('appearance.glassOverlayLiquid', '液态折射');
__setPath('appearance.glassOverlayTranslucent', '轻透柔雾');
__setPath('appearance.glassOverlayFrosted', '稳重磨砂');
__setPath('appearance.glassOverlayHint', '调节下拉菜单、板载快切、按键详情与气泡提示的玻璃材质；觉得全液态偏透时可切至轻透柔雾或稳重磨砂');
__setPath('appearance.accentColor', '主题强调色');
__setPath('appearance.customAccentPlaceholder', '自定义强调色（当前 {hex}）');
__setPath('appearance.applyColor', '应用色值');
__setPath('appearance.invalidHex', '请输入有效的 #RRGGBB 或 rgb/hsl 颜色值');
__setPath('appearance.exportSuccess', '主题配置已导出');
__setPath('appearance.exportFailed', '导出失败');
__setPath('appearance.importInvalid', '主题 JSON 格式无效');
__setPath('appearance.importSuccess', '已导入主题');
__setPath('appearance.importWarningsFixed', '{count} 项字段已安全修正');
__setPath('appearance.importReadFailed', '读取主题文件失败');
__setPath('appearance.wallpaperImported', '已应用本地壁纸');
__setPath('appearance.wallpaperImportFailed', '壁纸导入失败');
__setPath('appearance.typographyTitle', '字体设置');
__setPath('appearance.systemFontTag', '本机系统字体');
__setPath('appearance.searchFontPlaceholder', '搜索内置或本机字体...');
__setPath('appearance.loadingSystemFonts', '正在读取本机字体...');
__setPath('appearance.systemFontsCount', '含 {count} 款本机字体');
__setPath('appearance.refreshSystemFonts', '重新扫描本机系统字体');
__setPath('appearance.uiFont', '界面正文字体');
__setPath('appearance.titleFont', '标题展示字体');
__setPath('appearance.monoFont', '等宽数值字体');
__setPath('appearance.fontScale', '文字缩放');
__setPath('appearance.fontScaleCompact', '紧凑 (94%)');
__setPath('appearance.fontScaleStandard', '标准 (100%)');
__setPath('appearance.fontScaleComfortable', '舒适 (105%)');
__setPath('appearance.fontScaleLarge', '大字号 (110%)');
__setPath('appearance.specimenSubtitle', '磁轴驱动中心');
__setPath('appearance.wpEyebrow', '本地应用内画布');
__setPath('appearance.wpTitle', '壁纸库');
__setPath('appearance.wpSubtitle', '支持导入图片 / 视频 / SVG / WebGL / 交互壁纸，或切换内置工作室底纹（离线 IndexedDB 存储）');
__setPath('appearance.activeWallpaper', 'HUB 当前背景');
__setPath('appearance.wallpaperStats', '模糊 {blur}% · 亮度 {brightness}%');
__setPath('appearance.restoreDefault', '恢复默认');
__setPath('appearance.importLocalImage', '导入壁纸文件');
__setPath('appearance.wpAll', '全部壁纸');
__setPath('appearance.wpBuiltin', '内置画布');
__setPath('appearance.wpMine', '我的导入');
__setPath('appearance.searchWp', '搜索壁纸');
__setPath('appearance.noWallpapers', '暂无匹配的壁纸条目');
__setPath('appearance.wpCustomBadge', '本地导入 · IndexedDB');
__setPath('appearance.wpBuiltinBadge', '内置预设');
__setPath('appearance.deleteWallpaper', '删除自定义壁纸');
__setPath('appearance.compEyebrow', 'Design Tokens & 11 组件外观预设');
__setPath('appearance.compTitle', '自定义组件库');
__setPath('appearance.compSubtitle', '针对按钮、卡片、侧栏、开关、滑块、键帽与页面动效进行精细化预设调整，并可随主题 JSON 导出');
__setPath('appearance.livePreviewStrip', '组件实时预览区');
__setPath('appearance.previewPrimaryBtn', '主按钮');
__setPath('appearance.previewSoftBtn', '柔和按钮');
__setPath('appearance.previewOutlineBtn', '描边按钮');
__setPath('appearance.previewTabTrigger', '触发行程');
__setPath('appearance.previewTabRt', '快速触发');
__setPath('appearance.previewSwitchRt', 'RT 连续模式');
__setPath('appearance.previewInputPlaceholder', '输入配置文件名称');
__setPath('appearance.previewSliderLabel', '死区灵敏度');
__setPath('appearance.compButtonTitle', '按钮样式 (Button)');
__setPath('appearance.compBtnSolid', 'Solid 实色填充');
__setPath('appearance.compBtnSoft', 'Soft 柔和半透');
__setPath('appearance.compBtnOutline', 'Outline 细线描边');
__setPath('appearance.compBtnRadiusInherit', '跟随主题圆角');
__setPath('appearance.compBtnRadiusPill', '胶囊全圆角');
__setPath('appearance.compBtnRadiusSharp', 'Sharp 锐利方角');
__setPath('appearance.compCardPanelTitle', '卡片与面板 (Card / Panel)');
__setPath('appearance.compCardGlass', 'Card: Glass 毛玻璃半透');
__setPath('appearance.compCardFlat', 'Card: Flat 平面实色');
__setPath('appearance.compCardBordered', 'Card: Bordered 极简框线');
__setPath('appearance.compBorderHairline', 'Border: Hairline 微细发丝线');
__setPath('appearance.compBorderSolid', 'Border: Solid 清晰实线');
__setPath('appearance.compBorderNone', 'Border: None 无边框');
__setPath('appearance.compPanelGlass', 'Panel: Glass 毛玻璃容器');
__setPath('appearance.compPanelSolid', 'Panel: Solid 实色容器');
__setPath('appearance.compPanelBordered', 'Panel: Bordered 线框容器');
__setPath('appearance.compSidebarTitle', '侧栏导航 (Sidebar)');
__setPath('appearance.compSidebarPill', 'Pill 卡片高亮');
__setPath('appearance.compSidebarLeftBar', 'Left Bar 左侧竖条');
__setPath('appearance.compSidebarSoftPill', 'Soft Pill 强调胶囊');
__setPath('appearance.compSidebarComfortable', '舒适行距');
__setPath('appearance.compSidebarCompact', '紧凑高密度');
__setPath('appearance.compInputTabsTitle', '输入与选项 (Input / Tabs)');
__setPath('appearance.compInputFilled', 'Filled 填充输入框');
__setPath('appearance.compInputOutlined', 'Outlined 描边输入框');
__setPath('appearance.compTabsPill', 'Pill 分段胶囊');
__setPath('appearance.compTabsUnderline', 'Underline 下划线页签');
__setPath('appearance.compSwitchKeycapTitle', '开关与键帽 (Switch / Keycap)');
__setPath('appearance.compSwitchPill', 'Apple Pill 圆润胶囊');
__setPath('appearance.compSwitchSquare', 'Square Toggle 方正拨片');
__setPath('appearance.compKeycapSoft', 'Apple Soft 柔和键帽');
__setPath('appearance.compKeycapMechanical', 'Mechanical 机械斜角');
__setPath('appearance.compKeycapFlat', 'Flat 扁平极简');
__setPath('appearance.sliderBadgeModalTitle', '滑块、徽章与弹窗 (Slider / Badge / Modal)');
__setPath('appearance.compSliderCircle', 'Slider: Circle 圆形滑块');
__setPath('appearance.compSliderPill', 'Slider: Pill 胶囊滑块');
__setPath('appearance.compBadgeSoft', 'Badge: Soft 柔和底色');
__setPath('appearance.compBadgeOutline', 'Badge: Outline 线框描边');
__setPath('appearance.compBadgeSolid', 'Badge: Solid 高对比实色');
__setPath('appearance.compModalBlur', 'Modal: Blur 景深毛玻璃遮罩');
__setPath('appearance.compModalDim', 'Modal: Dim 纯暗半透遮罩');
__setPath('appearance.motionSectionTitle', '页面与组件动效策略 (Motion)');
__setPath('appearance.motionSlideFade', 'Slide Fade 滑移淡入');
__setPath('appearance.motionCrossfade', 'Crossfade 交叉淡入');
__setPath('appearance.motionNone', 'None 无页面转场');
__setPath('appearance.motionEnabled', '启用界面微动效');
__setPath('appearance.motionEntrance', '组件入场动画');
__setPath('appearance.motionPress', '按钮按压反馈');
__setPath('appearance.motionSidebarSlide', '侧栏滑动过渡');
__setPath('appearance.motionHoverLift', '卡片悬停微抬起');
__setPath('appearance.themes.astraflux-default.name', '液态玻璃 2.0 极简光学');
__setPath('appearance.themes.liquid-glass-3-native.name', '液态玻璃 3.0 · 原生光学');
__setPath('appearance.themes.liquid-glass-3-native.desc', '遵循 Liquid Glass 3.0 光学分层规范：暗色微极光、清透玻璃按钮、单层哑光内嵌卡与高明度柔光语义色。');
__setPath('appearance.themes.bento-white-studio.name', 'Bento Studio 极简白便当');
__setPath('appearance.themes.bento-white-studio.desc', '纯净白底搭配柔和高对比便当卡片与极简下划线页签，清晰锐利。');
__setPath('appearance.themes.rog-20th-anniversary.name', 'ROG 20周年 黑金机甲');
__setPath('appearance.themes.rog-20th-anniversary.desc', '曜石碳黑基底、45° 锐利斜切倒角、香槟金拉丝高光与高清矢量大眼睛水印。');
__setPath('appearance.themes.midnight-slate.name', 'Midnight Slate 深邃石板');
__setPath('appearance.themes.graphite-pro.name', 'Graphite Pro 专业石墨');
__setPath('appearance.themes.warm-paper.name', 'Warm Paper 暖调宣纸');
__setPath('appearance.wallpapers.default', '默认纯色画布');
__setPath('appearance.wallpapers.af-ripple-aurora-mist', '晨雾极光码');
__setPath('appearance.wallpapers.af-ripple-obsidian-flux', '曜石极客流');
__setPath('appearance.wallpapers.af-ripple-glacier-silver', '冰川银曜石');
__setPath('appearance.wallpapers.af-ripple-crimson-pulse', '炽红脉冲波');
__setPath('appearance.wallpapers.af-ripple-sakura-mist', '樱雾浮光');
__setPath('appearance.wallpapers.af-ripple-cyber-8k', '8K 赛博矩阵');
__setPath('appearance.wallpapers.af-svg-frost-liquid', 'OpenFlux Hub · 凝霜液态');
__setPath('appearance.wallpapers.af-svg-obsidian-liquid', 'OpenFlux Hub · 曜石液态');
__setPath('appearance.wallpapers.af-svg-aurora-prism', 'OpenFlux Hub · 极光棱镜');
__setPath('appearance.wallpapers.af-svg-rog-20th', 'ROG 20周年 · 黑金纪元');
__setPath('appearance.wallpapers.af-svg-crimson-orbit', 'OpenFlux Hub · 炽红星轨');
__setPath('appearance.wallpapers.af-gl-silver-prism', '星银棱镜波');
__setPath('appearance.wallpapers.af-gl-midnight-cobalt', '午夜极光折带');
__setPath('appearance.wallpapers.af-gl-crimson-obsidian', '绯红熔光曲幕');

__setPath('appearance.wallpapers.af-gl-spectral-fluted', '折光长虹流韵');
__setPath('appearance.wallpapers.af-logo-silver-crystal', '星银水晶标');
__setPath('appearance.wallpapers.af-logo-midnight-cobalt', '午夜钴蓝徽');
__setPath('appearance.wallpapers.af-logo-crimson-horizon', '绯红地平线');
__setPath('appearance.wallpapers.af-logo-lavender-sheets', '薰衣草薄片');
__setPath('appearance.wallpapers.af-logo-titanium-mercury', '钛银液态印');
__setPath('appearance.wallpapers.af-logo-obsidian-holo', '暗夜全息晶');
__setPath('appearance.wallpapers.af-logo-tilted-porcelain', '凝白微距斜标');
__setPath('appearance.wallpapers.af-logo-tilted-obsidian', '黑曜微距斜标');
__setPath('appearance.wpEngineSvg', 'SVG 动态');
__setPath('appearance.wpEngineWebglOptics', 'WebGL 光学');
__setPath('appearance.wpEngineWebglLogo', 'WebGL Logo');
__setPath('appearance.wpEngineInteractiveHtml', '交互 HTML');
__setPath('appearance.wpEngineVideo', '视频壁纸');
__setPath('appearance.wpVideoControlsTitle', '视频壁纸播放控制');
__setPath('appearance.wpParamVideoSpeed', '播放倍速');
__setPath('appearance.wpParamVideoPlay', '循环播放 / 暂停');
__setPath('appearance.wpEngineCodeRipple', '代码涟漪');
__setPath('appearance.wpParamFontSize', '字符大小');
__setPath('appearance.wpParamContrast', '字符显影对比度');
__setPath('appearance.wpParamRippleStrength', '点击涟漪强度');
__setPath('appearance.wpParamHoverGlow', '鼠标悬停柔焦发散');
__setPath('appearance.wpParamEasterEggs', 'OpenFlux Hub 彩蛋词汇');
__setPath('appearance.wpApplyScopeLabel', '壁纸生效模式');
__setPath('appearance.wpScopeLight', '浅色模式');
__setPath('appearance.wpScopeDark', '深色模式');
__setPath('appearance.wpScopeAll', '全模式');
__setPath('appearance.wpScopeLightBadge', '浅色模式专属');
__setPath('appearance.wpScopeDarkBadge', '深色模式专属');
__setPath('appearance.wpScopeAllBadge', '全模式共用');
__setPath('appearance.wpSyncToAll', '设为全模式');
__setPath('appearance.wpSyncedAllToast', '已将当前壁纸同步应用至深浅全模式');
__setPath('appearance.wpAppliedTo', '已应用至');
__setPath('appearance.wpDynamicParamsTitle', '动态壁纸参数调节');
__setPath('appearance.wpParamReset', '重置参数');
__setPath('appearance.wpParamResetDone', '动态壁纸参数已重置');
__setPath('appearance.wpParamRefractIor', '边缘折射变形 (IOR)');
__setPath('appearance.wpParamLogoRefract', '折射变形 (IOR)');
__setPath('appearance.wpParamDispersion', 'RGB 色散');
__setPath('appearance.wpParamSpeed', '动态流速');
__setPath('appearance.wpParamFlowSpeed', '流动速度');
__setPath('appearance.wpParamParallax', '视差深度');
__setPath('appearance.wpParamLogoSize', 'Logo 尺寸');
__setPath('appearance.wpParamWordmark', '背景品牌字标 (OPENFLUX / GAMING HUB)');
__setPath('appearance.wpParamSvgSpeed', '流动速率');
__setPath('appearance.wpParamSvgPlay', '动态播放 / 暂停');
__setPath('appearance.themesTab', '主题管理');
__setPath('appearance.themeMgrEyebrow', '自定义与官方主题档案库');
__setPath('appearance.themeMgrTitle', '主题管理');
__setPath('appearance.themeMgrSubtitle', '将当前配色、圆角、液态玻璃光学风格、组件预设与壁纸打包保存为独立主题，随时一键切换与导出');
__setPath('appearance.themeMgrSaveTitle', '保存当前配置为新主题');
__setPath('appearance.themeMgrNamePlaceholder', '输入自定义主题名称（例如：我的极简暗夜）');
__setPath('appearance.themeMgrSaveBtn', '保存当前配置');
__setPath('appearance.themeMgrImportBtn', '导入主题 JSON');
__setPath('appearance.themeMgrMyThemes', '我的自定义主题');
__setPath('appearance.themeMgrBuiltinThemes', '官方内置主题');
__setPath('appearance.themeMgrEmptyTitle', '还没有保存过自定义主题');
__setPath('appearance.themeMgrEmptyDesc', '在上方输入名称点击「保存当前配置」，或点击下方官方主题的「创建自定义副本」开始定制');
__setPath('appearance.themeMgrInUse', '使用中');
__setPath('appearance.themeMgrApply', '应用');
__setPath('appearance.themeMgrOverwrite', '覆盖更新');
__setPath('appearance.themeMgrDuplicate', '复制');
__setPath('appearance.themeMgrCreateCopy', '创建自定义副本');
__setPath('appearance.themeMgrExport', '导出');
__setPath('appearance.themeMgrDelete', '删除');
__setPath('appearance.themeMgrRename', '重命名');
__setPath('appearance.themeMgrSaveFromComp', '保存为自定义主题');
__setPath('appearance.themeMgrToastSaved', '已保存自定义主题');
__setPath('appearance.themeMgrToastApplied', '已应用主题');
__setPath('appearance.themeMgrToastUpdated', '已用当前配置覆盖更新主题');
__setPath('appearance.themeMgrToastDuplicated', '已复制主题');
__setPath('appearance.themeMgrToastDeleted', '已删除自定义主题');
__setPath('appearance.themeMgrToastRenamed', '主题名称已更新');
__setPath('appearance.themeMgrCopySuffix', '副本');
__setPath('appearance.fonts.misans-semibold.label', 'MiSans Semibold (默认正文)');
__setPath('appearance.fonts.misans-semibold.category', '无衬线 · 离线内置');
__setPath('appearance.fonts.misans-heavy.label', 'MiSans Heavy (默认标题)');
__setPath('appearance.fonts.misans-heavy.category', '粗标题体 · 离线内置');
__setPath('appearance.fonts.misans-medium.label', 'MiSans Medium (默认数值)');
__setPath('appearance.fonts.misans-medium.category', '清晰数值体 · 离线内置');
__setPath('appearance.fonts.misans.label', '小米兰亭 MiSans');
__setPath('appearance.fonts.misans.category', '无衬线 · 离线内置');
__setPath('appearance.fonts.noto-sans.label', '思源黑体 Noto Sans SC');
__setPath('appearance.fonts.noto-sans.category', '无衬线 · 离线内置');
__setPath('appearance.fonts.smiley-sans.label', '得意黑 Smiley Sans');
__setPath('appearance.fonts.smiley-sans.category', '展示黑体 · 离线内置');
__setPath('appearance.fonts.pangmen.label', '庞门正道标题体');
__setPath('appearance.fonts.pangmen.category', '方正标题体 · 离线内置');
__setPath('appearance.fonts.jetbrains-mono.label', 'JetBrains Mono');
__setPath('appearance.fonts.jetbrains-mono.category', '等宽数值体 · 离线内置');
__setPath('appearance.fonts.system-ui.label', '系统默认字体');
__setPath('appearance.fonts.system-ui.category', 'System UI');
__setPath('appearance.swatches.cobalt', '工作室钴蓝');
__setPath('appearance.swatches.graphite', '极简石墨');
__setPath('appearance.swatches.sky', '冷光天青');
__setPath('appearance.swatches.emerald', '仪器翠绿');
__setPath('appearance.swatches.amber', '精密琥珀');
__setPath('appearance.swatches.crimson', '轴体朱红');

__setPath('settings.performanceMode', '性能与渲染模式');
__setPath('settings.perfConciseLabel', '简洁模式');
__setPath('settings.perfHighLabel', '高性能模式');
__setPath('settings.performanceModeDesc', '高性能模式开启毛玻璃高斯模糊与界面动效；简洁模式关闭 backdrop-filter 模糊并简化高开销动效以降低系统占用。');
__setPath('settings.perfSwitchedHigh', '已切换至高性能模式（毛玻璃与完整动效已启用）');
__setPath('settings.perfHighHint', '开启高斯模糊毛玻璃与过渡动效');
__setPath('settings.perfSwitchedConcise', '已切换至简洁模式（已关闭毛玻璃模糊与空间动效）');
__setPath('settings.perfConciseHint', '关闭高斯模糊与动效，低耗稳态渲染');
__setPath('settings.appearanceHubCardTitle', '外观、主题与壁纸');
__setPath('settings.currentThemeLabel', '当前主题');
__setPath('settings.currentWallpaperLabel', '壁纸');
__setPath('settings.openAppearanceHub', '打开外观与壁纸中心');

__setPath('common.clearSearch', '清空搜索');
__setPath('deadzoneTab.clickToInput', '点击输入死区数值');
__setPath('performance.winLockedLocalToast', 'Win键已锁定 (未连接实机，仅记录偏好)');
__setPath('performance.winUnlockedToast', 'Win键已解锁');
__setPath('performance.winLockedHwToast', 'Win键已锁定，防止游戏中误触');
__setPath('performance.winUnlockedHwToast', 'Win键已解锁，按键功能已恢复');
__setPath('performance.winLockWriteFailToast', '写入键盘板载失败，请检查设备连接');
__setPath('performance.winLockErrorToast', '设置Win键锁定异常: {error}');
__setPath('performance.winLockedBadge', '已锁定');
__setPath('performance.winUnlockedBadge', '未锁定');
__setPath('performance.notDeployedTitle', '该功能尚未实机部署，暂不可调节');
__setPath('performance.rateDesc.32000', '0.031ms · 旗舰极速');
__setPath('performance.rateDesc.16000', '0.063ms · 超高回报');
__setPath('performance.rateDesc.8000', '0.125ms · 极限响应');
__setPath('performance.rateDesc.4000', '0.25ms · 均衡推荐');
__setPath('performance.rateDesc.2000', '0.50ms · 高速低抖');
__setPath('performance.rateDesc.1000', '1.0ms · 标准电竞');
__setPath('performance.rateDesc.500', '2.0ms · 稳定节能');
__setPath('performance.rateDesc.250', '4.0ms · 基础节能');

__setPath('deviceSettings.defaultDevice', '设备');
__setPath('deviceSettings.standardLayout', '标准配列');
__setPath('deviceSettings.fwNewVerToast', '发现官方硬件固件新版本 {ver}');
__setPath('deviceSettings.fwUpToDateToast', '当前键盘硬件固件已是最新版本');
__setPath('deviceSettings.fwQueryFeedbackToast', '官方固件查询反馈: {msg}');
__setPath('deviceSettings.fwCheckErrorToast', '检查固件异常: {error}');
__setPath('deviceSettings.devModeEnteredToast', '已触发开发者模式，正在打开硬件实验室后台...');
__setPath('deviceSettings.devModeCountdownToast', '再点击 {count} 次进入开发者后台');
__setPath('deviceSettings.restoreSuccessToast', '已成功下发出厂复位指令，{name} 所有参数已重置为出厂预设');
__setPath('deviceSettings.restoreWarnToast', '已尝试重置，若无法完全恢复请拔下 USB 重新插上。');
__setPath('deviceSettings.restoreFailToast', '执行恢复出厂失败，请检查设备连接。');
__setPath('deviceSettings.emergencySuccessToast', '急救指令已下发：已强制退出校准挂起状态并恢复按键输入');
__setPath('deviceSettings.emergencyFailToast', '急救执行异常，请重新插拔键盘 USB 线缆。');
__setPath('deviceSettings.restartingToast', '正在软重启 {name} 键盘主控并重新初始化...');
__setPath('deviceSettings.rescueErrorToast', '救砖操作异常: {error}');
__setPath('deviceSettings.emergencyCooldownToast', '急救指令冷却中，请等待 {sec} 秒后再试');
__setPath('deviceSettings.restoreCooldownToast', '出厂复位冷却中，请等待 {sec} 秒后再试');
__setPath('deviceSettings.restartingWaitToast', '正在软重启中，请稍候...');
__setPath('deviceSettings.rescueCooldownToast', '救砖操作冷却中，请等待 {sec} 秒后再试');
__setPath('deviceSettings.commandCooldown', '指令冷却中');
__setPath('deviceSettings.standardVersion', '标准版');
__setPath('deviceSettings.fwCheckDisabledTitle', '固件更新建议优先前往键盘品牌原厂官网获取并更新，不建议在驱动软件内直接刷写');
__setPath('deviceSettings.disabledGoOem', '已禁用 / 请前往原厂官网');
__setPath('deviceSettings.officialQueryResult', '官方查询结果：');
__setPath('deviceSettings.sourcePrefix', '来源:');
__setPath('deviceSettings.foundOfficialFw', '发现官方新固件: {ver}');
__setPath('deviceSettings.downloadOfficialFwBin', '下载官方固件包 (.bin)');
__setPath('deviceSettings.runningFactoryStableFw', '当前主控正在运行出厂稳定版本。若需特殊测试固件，可前往下方品牌原厂支持中心。');
__setPath('deviceSettings.snCopiedToast', '硬件出厂 SN 码已复制到剪贴板');
__setPath('deviceSettings.devLabClickTip', '连续点击 7 次进入硬件实验室后台');
__setPath('deviceSettings.modal.emergencyBadge', '应急救援');
__setPath('deviceSettings.modal.emergencyTitle', '确认执行按键无法输入急救？');
__setPath('deviceSettings.modal.emergencySubtitle', '适用场景与安全说明：');
__setPath('deviceSettings.modal.emergencyP1', '适用场景：键盘此前进入过校准但中途退出、误触进入锁死模式、或打字完全无响应。');
__setPath('deviceSettings.modal.emergencyP2', '执行动作：严格下发官方 calibrationEnd 释放指令，解除键盘硬件的按键上报锁定，并重置推荐行程 (0.40mm)。');
__setPath('deviceSettings.modal.emergencyP3', '安全保证：仅在单片机运行态解除锁定，绝不强刷 Flash 扇区，不会损伤键盘主控。');
__setPath('deviceSettings.modal.emergencyP4', '操作提示：执行期间请保持 USB 数据线稳固连接，执行后即可直接打字测试。');
__setPath('deviceSettings.modal.emergencyConfirm', '确认执行急救');
__setPath('deviceSettings.modal.restoreBadge', '高危清空');
__setPath('deviceSettings.modal.restoreTitle', '危险操作：确认恢复出厂设置？');
__setPath('deviceSettings.modal.restoreSubtitle', '不可逆清空警示：');
__setPath('deviceSettings.modal.restoreP1', '不可逆数据清空：此操作将全量擦除板载 Flash 芯片中的所有用户自定义数据，包括自定义灯效、改键映射、快捷指令（宏）与磁轴 AP/RT 性能参数，全部复位为原厂预设。');
__setPath('deviceSettings.modal.restoreP2', '硬件重置周期：下发指令后单片机需要 200ms 以上时间重写 Flash 扇区，期间严禁拔掉 USB 数据线、关闭驱动或连续狂点。');
__setPath('deviceSettings.modal.restoreP3', '替代建议：若仅是按键无响应，请优先使用【按键无法输入急救】或【重载出厂校准】，无需清空您的全部个性化配置。');
__setPath('deviceSettings.modal.restoreConfirm', '确认清空并恢复出厂');
__setPath('deviceSettings.modal.restartBadge', '设备复位');
__setPath('deviceSettings.modal.restartTitle', '确认软重启键盘主控芯片？');
__setPath('deviceSettings.modal.restartSubtitle', '复位与重连说明：');
__setPath('deviceSettings.modal.restartP1', '适用场景：键盘通信队列卡顿、灯效假死、或切换回报率后未及时重枚举 USB。');
__setPath('deviceSettings.modal.restartP2', '执行动作：驱动将向键盘发送软件复位信号并重新触发操作系统的 USB 描述符枚举与握手。');
__setPath('deviceSettings.modal.restartP3', '短暂闪断：执行时键盘灯效将短暂熄灭 1~2 秒，随后自动重新加载，驱动会自动重新连接。');
__setPath('deviceSettings.modal.restartP4', '操作提示：执行期间请保持数据线平稳连接，无需拔线。');
__setPath('deviceSettings.modal.restartConfirm', '确认软重启');
__setPath('deviceSettings.modal.rescueBadge', '核心救砖');
__setPath('deviceSettings.modal.rescueTitle', '救砖确认：从只读备份区重载出厂标定？');
__setPath('deviceSettings.modal.rescueSubtitle', '传感器零点基准重载说明：');
__setPath('deviceSettings.modal.rescueP1', '适用场景：因第三方工具写入脏零点、校准未完成即被错误烧录 Flash、或设备在官方驱动显示“未知设备”导致全键无响应（全 0 行程）。');
__setPath('deviceSettings.modal.rescueP2', '执行动作：严格调用官方 GFSRestore("Calibration") 接口，从单片机只读备份扇区中恢复出厂传感器零点基准。');
__setPath('deviceSettings.modal.rescueP3', '结果预期：重载后按键敲击将立即复活，此操作耗时极短且具备 5 秒安全冷却保护。');
__setPath('deviceSettings.modal.rescueP4', '关键操作：【必须物理断电】写入完成后，必须拔掉 USB 数据线断电静置 5 秒（等待主板电容彻底放电），再重新插回电脑以完成冷启动。');
__setPath('deviceSettings.modal.rescueConfirm', '确认重载出厂标定');
__setPath('deviceSettings.modal.sdkSafetyNote', '所有指令严格遵循官方 SDK 接口，具备硬件安全防护与冷却互斥。');

__setPath('profileManager.slotAliasUpdatedToast', '板载槽位名称已更新为「{name}」');
__setPath('profileManager.remarkUpdatedToast', '备注已更新为「{remark}」');
__setPath('profileManager.remarkClearedToast', '已清除自定义备注');
__setPath('profileManager.localRenamedToast', '本地配置已改名为「{name}」');
__setPath('profileManager.defaultProfileName', '我的方案 {count}');
__setPath('profileManager.defaultSwitchName', '标准磁轴');
__setPath('profileManager.localCreatedToast', '已成功创建新本地配置「{name}」(已完整同步单键参数与混轴)');
__setPath('profileManager.onboardBackupName', '板载备份 - {slot} ({date})');
__setPath('profileManager.onboardBackupDesc', '备份自硬件板载槽位 {index} ({slot})');
__setPath('profileManager.slotBackedUpToast', '已将板载 {index} 完整备份至本地配置库');
__setPath('profileManager.localDeletedToast', '已删除本地配置「{name}」');
__setPath('profileManager.copyNameSuffix', '{name} (副本)');
__setPath('profileManager.duplicatedToast', '已复制副本「{name}」');
__setPath('profileManager.exportedToast', '配置文件已导出下载: {name}');
__setPath('profileManager.importedToast', '成功导入配置文件「{name}」');
__setPath('profileManager.importFailedToast', '导入失败: {error}');
__setPath('profileManager.notConnectedWriteToast', '键盘未连接，无法写入板载硬件');
__setPath('profileManager.writtenToBoardToast', '已成功将「{name}」写入板载 {index} 槽位并实时生效');
__setPath('profileManager.importConfigTitle', '从本地磁盘导入 .json 配置文件');
__setPath('profileManager.newLocalTitle', '抓取当前键盘所有触发与性能参数另存为本地新方案');
__setPath('profileManager.renameSlotTitle', '重命名此方案并同步写入键盘硬件');
__setPath('profileManager.editRemarkTitle', '修改备注');
__setPath('profileManager.saveRemarkTitle', '保存备注');
__setPath('profileManager.exportSlotTitle', '导出此板载配置为 .sparkconfig.json');
__setPath('profileManager.backupSlotTitle', '将此板载槽位克隆备份到右侧本地配置库');
__setPath('profileManager.dragHintText', '提示：可直接拖拽右侧本地方案覆盖到上方槽位');
__setPath('profileManager.dragCardTitle', '按住此卡片可直接拖拽至左侧板载槽位中激活');
__setPath('profileManager.mixedSwitchBadge', '混轴');
__setPath('profileManager.remappedBadge', '改键');
__setPath('profileManager.clickToEditRemarkTitle', '点击修改备注');
__setPath('profileManager.writeToBoardTitle', '将此本地配置快速写入键盘板载硬件槽位');
__setPath('profileManager.exportLocalTitle', '导出为 .sparkconfig.json 文件');
__setPath('switches.factoryPositionLabel', '出厂定位:');
__setPath('switches.defaultAxisDesc', '{brand} 原厂磁轴，支持 0.001mm 灵敏度响应与全行程自适应标定。');

__setPath('lighting.switchedFullSpectrumToast', '常亮模式已切换为【全彩光谱】');
__setPath('lighting.switchedRainbowToast', '已切换为【炫彩彩虹动态】');
__setPath('lighting.loadedPresetToast', '已载入【预设 #{index}】({hex})，可在左侧调色板实时微调');
__setPath('lighting.stripFullSpectrumToast', '底灯已切换为【全彩光谱常亮】');
__setPath('lighting.stripRainbowToast', '底灯已切换为【炫彩彩虹动态】');
__setPath('lighting.stripLoadedPresetToast', '底灯已载入【预设 #{index}】({hex})，可在左侧调色板实时微调');
__setPath('lighting.presetsResetToast', '已恢复预设颜色为默认色盘');
__setPath('lighting.clearedStripCustomToast', '已清空底灯自定义涂色，恢复动态灯效');
__setPath('lighting.clearedCustomKeysToast', '已清除按键自定义单键涂色，恢复当前动态动效');
__setPath('lighting.space5LedsTip', '当前为独立5灯设置，点击切换为整键联动');
__setPath('lighting.spaceWholeTip', '当前为整键联动，点击展开空格5颗独立灯珠');
__setPath('lighting.paintAllTitle', '将当前调色板颜色应用至全键盘');
__setPath('lighting.clearPaintTitle', '清空当前所有按键的自定义涂色');
__setPath('lighting.bottomLedCountTitle', '底灯数量根据当前键盘硬件配置信息自动识别并适配，无需手动调节');
__setPath('lighting.bottomLedLabel', '底灯:');
__setPath('lighting.ledUnit', '颗');
__setPath('lighting.paintStripAll', '整条同色');
__setPath('lighting.stripQuickPaint', '灯带/底灯 快捷批量涂色');
__setPath('lighting.paintStripAllTitle', '将当前选中的颜色应用到全部灯带 LED');
__setPath('lighting.clearStripTitle', '清空灯带自定义涂色，恢复模式动效');
__setPath('lighting.clearStripCustomPaint', '清空底灯自定义涂色');
__setPath('lighting.linkActive', '上下灯联动已开启');
__setPath('lighting.linkInactive', '上下灯独立控制');
__setPath('lighting.singleColor', '单色');
__setPath('lighting.presetIndex', '预设 #{index}');
__setPath('lighting.rainbowLabel', '彩虹');
__setPath('lighting.decorateModes.L1.name', '常亮模式');
__setPath('lighting.decorateModes.L1.desc', '全灯纯色恒亮/全彩光谱');
__setPath('lighting.decorateModes.L2.name', '随波逐流');
__setPath('lighting.decorateModes.L2.desc', '七彩波浪横向涌动');
__setPath('lighting.decorateModes.L3.name', '呼吸模式');
__setPath('lighting.decorateModes.L3.desc', '全灯带柔和呼吸起伏');
__setPath('lighting.decorateModes.L4.name', '流光漫延');
__setPath('lighting.decorateModes.L4.desc', '柔和多色渐变过渡');
__setPath('lighting.effectsDesc.L1', '全键纯色恒亮或全彩光谱常亮');
__setPath('lighting.effectsDesc.L2', '七彩波浪横向涌动流淌');
__setPath('lighting.effectsDesc.L3', '整行同色上下潮汐般渐变起伏');
__setPath('lighting.effectsDesc.L4', '光波自键盘中心向外层层涟漪扩散');
__setPath('lighting.effectsDesc.L5', '螺旋光弧围绕中心高速回旋风暴');
__setPath('lighting.effectsDesc.L6', '全彩光谱围绕中心绚丽风车旋转');
__setPath('lighting.effectsDesc.L7', '中心向两侧对称扩展流转漩涡');
__setPath('lighting.effectsDesc.L8', '多角星芒单键独立闪烁呼吸');
__setPath('lighting.effectsDesc.L9', '光斑错落滑落闪耀如星雨生辉');
__setPath('lighting.effectsDesc.L10', '色块左右往复扫掠到尽头切换');
__setPath('lighting.effectsDesc.L11', '斜向彩虹色带交错奔涌如行云流水');
__setPath('lighting.effectsDesc.L12', '同轴正弦光环向外波纹扩散');
__setPath('lighting.effectsDesc.L13', '多色气旋色块斑斓交织流转');
__setPath('lighting.effectsDesc.L14', '十字星芒脉冲绽放百花齐放');
__setPath('lighting.effectsDesc.L15', '穹顶光雨由上而下倾泻流转');
__setPath('lighting.effectsDesc.L16', '灵动光斑穿梭游走并实时变幻色彩');
__setPath('lighting.effectsDesc.L17', '全亮背景按压单键熄灭并渐隐恢复');
__setPath('lighting.effectsDesc.L18', '按压单键点亮并绽放柔和光晕渐隐');
__setPath('lighting.effectsDesc.L19', '按压按键向左右两侧横向激光穿透');
__setPath('lighting.effectsDesc.L20', '按压触发同心圆水波向全键波及扩散');
__setPath('lighting.swatches.0', '炫彩彩虹');
__setPath('lighting.swatches.1', '预设红');
__setPath('lighting.swatches.2', '预设黄');
__setPath('lighting.swatches.3', '预设绿');
__setPath('lighting.swatches.4', '预设青');
__setPath('lighting.swatches.5', '预设蓝');
__setPath('lighting.swatches.6', '预设紫');
__setPath('lighting.swatches.7', '预设白');

__setPath('keyRemap.macroItemDesc', '快捷指令 / 硬件宏 {id}');
__setPath('keyRemap.selectTargetKeyFirstToast', '请先在上方键盘图点击选中要配置的目标按键');
__setPath('keyRemap.assignedFunctionToast', '已将功能 [{label}] 分配给按键 [{targets}]');
__setPath('keyRemap.selectTargetKeyToast', '请先在上方键盘图点击选中目标按键');
__setPath('keyRemap.selectModifierOrMainKeyToast', '请至少选择一个修饰键或主键');
__setPath('keyRemap.customComboDesc', '自定义快捷组合: {combo}');
__setPath('keyRemap.appliedComboToast', '已将组合键 [{combo}] 应用给按键 [{targets}]');
__setPath('keyRemap.keyFallbackDesc', '按键 {label}');
__setPath('keyRemap.dragOrClickKeyTitle', '可拖拽至上方键位替换，或点击分配【{tip}】');
__setPath('keyRemap.macroBadge', '宏');
__setPath('keyRemap.selectComboMainKeyTitle', '选择【{key}】作为组合键主键');
__setPath('keyRemap.items.None.label', '空键');
__setPath('keyRemap.items.None.desc', '清空/禁用该按键 (空键)');
__setPath('keyRemap.items.None.tooltip', '空键');
__setPath('keyRemap.items.PassThrough.desc', '穿透键 (透传至基础层)');
__setPath('keyRemap.items.PassThrough.tooltip', '穿透键');
__setPath('keyRemap.items.Fn0.desc', '板载层 0 激活');
__setPath('keyRemap.items.Fn1.desc', '板载层 1 激活');
__setPath('keyRemap.items.Fn2.desc', '板载层 2 激活');
__setPath('keyRemap.items.Fn3.desc', '板载层 3 激活');
__setPath('keyRemap.items.Fn.desc', 'Fn 层切换键');
__setPath('keyRemap.items.BrightnessDown.label', '亮度 -');
__setPath('keyRemap.items.BrightnessDown.desc', '调低屏幕亮度');
__setPath('keyRemap.items.BrightnessUp.label', '亮度 +');
__setPath('keyRemap.items.BrightnessUp.desc', '调高屏幕亮度');
__setPath('keyRemap.items.MediaNext.label', '下一曲');
__setPath('keyRemap.items.MediaNext.desc', '切换到下一首');
__setPath('keyRemap.items.MediaPrev.label', '上一曲');
__setPath('keyRemap.items.MediaPrev.desc', '切换回上一首');
__setPath('keyRemap.items.MediaPlay.label', '播放');
__setPath('keyRemap.items.MediaPlay.desc', '开始播放多媒体');
__setPath('keyRemap.items.MediaPause.label', '暂停');
__setPath('keyRemap.items.MediaPause.desc', '暂停多媒体播放');
__setPath('keyRemap.items.VolumeMute.label', '静音');
__setPath('keyRemap.items.VolumeMute.desc', '系统静音开关');
__setPath('keyRemap.items.VolumeUp.label', '音量 +');
__setPath('keyRemap.items.VolumeUp.desc', '调高系统音量');
__setPath('keyRemap.items.VolumeDown.label', '音量 -');
__setPath('keyRemap.items.VolumeDown.desc', '调低系统音量');
__setPath('keyRemap.items.MediaMusic.label', '音乐');
__setPath('keyRemap.items.MediaMusic.desc', '打开系统音乐播放器');
__setPath('keyRemap.items.Mail.label', '邮件/文档');
__setPath('keyRemap.items.Mail.desc', '打开默认邮件/文档');
__setPath('keyRemap.items.Calculator.label', '计算器');
__setPath('keyRemap.items.Calculator.desc', '呼出 Windows 计算器');
__setPath('keyRemap.items.MyComputer.label', '我的电脑');
__setPath('keyRemap.items.MyComputer.desc', '打开系统资源管理器');
__setPath('keyRemap.items.BrowserHome.label', '浏览器');
__setPath('keyRemap.items.BrowserHome.desc', '打开默认网页浏览器');
__setPath('keyRemap.items.LightToggle.label', '背光开关');
__setPath('keyRemap.items.LightToggle.desc', '开关键盘背光');
__setPath('keyRemap.items.LightModeNext.label', '模式顺切');
__setPath('keyRemap.items.LightModeNext.desc', '切换到下一个灯效模式');
__setPath('keyRemap.items.LightModePrev.label', '模式逆切');
__setPath('keyRemap.items.LightModePrev.desc', '切换到上一个灯效模式');
__setPath('keyRemap.items.LightBrightUp.label', '亮度 +');
__setPath('keyRemap.items.LightBrightUp.desc', '提高按键背光发光亮度');
__setPath('keyRemap.items.LightBrightDown.label', '亮度 -');
__setPath('keyRemap.items.LightBrightDown.desc', '降低按键背光发光亮度');
__setPath('keyRemap.items.LightSpeedUp.label', '速度 +');
__setPath('keyRemap.items.LightSpeedUp.desc', '加快流动与呼吸动效速度');
__setPath('keyRemap.items.LightSpeedDown.label', '速度 -');
__setPath('keyRemap.items.LightSpeedDown.desc', '减慢流动与呼吸动效速度');
__setPath('keyRemap.items.LightColorCycle.label', '色彩切换');
__setPath('keyRemap.items.LightColorCycle.desc', '色相环循环与RGB模式');
__setPath('keyRemap.items.LightDirCycle.label', '方向切换');
__setPath('keyRemap.items.LightDirCycle.desc', '切换波浪/流动方向');
__setPath('keyRemap.items.UnderglowToggle.label', '底灯开关');
__setPath('keyRemap.items.UnderglowToggle.desc', '开启/关闭底板氛围灯');
__setPath('keyRemap.items.UnderglowModeNext.label', '底灯模式+');
__setPath('keyRemap.items.UnderglowModeNext.desc', '底灯动效顺切');
__setPath('keyRemap.items.UnderglowModePrev.label', '底灯模式-');
__setPath('keyRemap.items.UnderglowModePrev.desc', '底灯动效逆切');
__setPath('keyRemap.items.UnderglowBrightUp.label', '底灯亮度+');
__setPath('keyRemap.items.UnderglowBrightUp.desc', '增加底灯发光亮度');
__setPath('keyRemap.items.UnderglowBrightDown.label', '底灯亮度-');
__setPath('keyRemap.items.UnderglowBrightDown.desc', '减少底灯发光亮度');
__setPath('keyRemap.items.UnderglowSpeedUp.label', '底灯速度+');
__setPath('keyRemap.items.UnderglowSpeedUp.desc', '加快底灯变换速度');
__setPath('keyRemap.items.UnderglowSpeedDown.label', '底灯速度-');
__setPath('keyRemap.items.UnderglowSpeedDown.desc', '减慢底灯变换速度');
__setPath('keyRemap.items.UnderglowColor.label', '底灯颜色');
__setPath('keyRemap.items.UnderglowColor.desc', '循环底灯静态色彩');
__setPath('keyRemap.items.SleepDelay.label', '休眠延时');
__setPath('keyRemap.items.SleepDelay.desc', '调整键盘自动休眠时间');
__setPath('keyRemap.items.LightBreathStatic.label', '常亮/呼吸');
__setPath('keyRemap.items.LightBreathStatic.desc', '在常亮与呼吸间切换');
__setPath('keyRemap.items.LightReset.label', '重置灯效');
__setPath('keyRemap.items.LightReset.desc', '恢复默认灯效预设');
__setPath('keyRemap.items.ResetFactory.label', '恢复出厂');
__setPath('keyRemap.items.ResetFactory.desc', '重置所有板载设置为出厂状态');
__setPath('keyRemap.items.SystemWin.label', 'Win 模式');
__setPath('keyRemap.items.SystemWin.desc', '切换至 Windows 键盘映射');
__setPath('keyRemap.items.SystemMac.label', 'Mac 模式');
__setPath('keyRemap.items.SystemMac.desc', '切换至 macOS 快捷键映射 (Cmd/Opt)');
__setPath('keyRemap.items.Profile1.desc', '切换至板载配置层 Profile 1');
__setPath('keyRemap.items.Profile2.desc', '切换至板载配置层 Profile 2');
__setPath('keyRemap.items.Profile3.desc', '切换至板载配置层 Profile 3');
__setPath('keyRemap.items.Profile4.desc', '切换至板载配置层 Profile 4');
__setPath('keyRemap.items.MouseLeft.label', '鼠标左键');
__setPath('keyRemap.items.MouseLeft.desc', '鼠标标准单击左键');
__setPath('keyRemap.items.MouseRight.label', '鼠标右键');
__setPath('keyRemap.items.MouseRight.desc', '鼠标右键上下文菜单');
__setPath('keyRemap.items.MouseMiddle.label', '鼠标中键');
__setPath('keyRemap.items.MouseMiddle.desc', '滚轮向下按键');
__setPath('keyRemap.items.MouseForward.label', '前进键');
__setPath('keyRemap.items.MouseForward.desc', '浏览器/资源管理器前进');
__setPath('keyRemap.items.MouseBackward.label', '后退键');
__setPath('keyRemap.items.MouseBackward.desc', '浏览器/资源管理器后退');
__setPath('keyRemap.items.MouseMoveLeft.label', '左移动');
__setPath('keyRemap.items.MouseMoveLeft.desc', '模拟光标向左移动');
__setPath('keyRemap.items.MouseMoveRight.label', '右移动');
__setPath('keyRemap.items.MouseMoveRight.desc', '模拟光标向右移动');
__setPath('keyRemap.items.MouseMoveUp.label', '上移动');
__setPath('keyRemap.items.MouseMoveUp.desc', '模拟光标向上移动');
__setPath('keyRemap.items.MouseMoveDown.label', '下移动');
__setPath('keyRemap.items.MouseMoveDown.desc', '模拟光标向下移动');
__setPath('keyRemap.items.MouseScrollUp.label', '滚轮上');
__setPath('keyRemap.items.MouseScrollUp.desc', '模拟滚轮向上滚动');
__setPath('keyRemap.items.MouseScrollDown.label', '滚轮下');
__setPath('keyRemap.items.MouseScrollDown.desc', '模拟滚轮向下滚动');

__setPath('advanced.loadedHwConfigsToast', '已从键盘读取到 {count} 组高级键配置');
__setPath('advanced.noHwConfigsToast', '键盘上没有已配置的高级键');
__setPath('advanced.sameKeyWarningToast', '绑定按键2 不能与 按键1 相同');
__setPath('advanced.keyConfiguredToast', '按键 [{char}] 已配置高级功能: {name}');
__setPath('advanced.keySelectedOverviewToast', '已选中按键 [{char}]，点击左侧功能卡片可为其配置高级功能');
__setPath('advanced.assignedKeyToast', '已分配按键 [{char}]');
__setPath('advanced.returnedOverviewToast', '已返回高级配置主界面（未保存更改）');
__setPath('advanced.selectTwoSocdKeysToast', '请完整选择两个互锁绑定的按键（例如 A 和 D）');
__setPath('advanced.bindKeysCannotSameToast', '绑定按键1 与 绑定按键2 不能为同一按键');
__setPath('advanced.selectTwoRsKeysToast', '请完整选择两个互锁绑定的按键（例如 S 和 W）');
__setPath('advanced.bindDksKeyFirstToast', '请先绑定一个按键 (点击上方键盘按键或左上角绑定槽位)');
__setPath('advanced.assignOneDksActionToast', '请至少为一个 DKS 动作分配按键');
__setPath('advanced.dksWrittenHwToast', 'DKS 已成功写入物理键盘 [{key}] (行{row}, 列{col})');
__setPath('advanced.footerHintText', '磁轴极速算法 · 板载硬件存储');
__setPath('advanced.dksHintClean', '交互支持：按住鼠标左键左右拖拽可拉出/擦除连线；直接点击方块可连通');
__setPath('advanced.triggerConditionLabel', '触发条件');
__setPath('advanced.extKeys.volUp', '音量+');
__setPath('advanced.extKeys.volDown', '音量-');
__setPath('advanced.extKeys.mute', '静音');
__setPath('advanced.extKeys.prevTrack', '上一曲');
__setPath('advanced.extKeys.nextTrack', '下一曲');
__setPath('advanced.extKeys.playPause', '播放');
__setPath('advanced.extKeys.calculator', '计算器');

__setPath('macro.connectRequiredToast', '键盘未连接，无法从硬件读取快捷指令');
__setPath('macro.syncSuccessToast', '已成功从键盘单片机同步全部板载快捷指令');
__setPath('macro.syncFailToast', '从硬件读取快捷指令失败，请检查连接');
__setPath('macro.readErrorToast', '读取异常: {err}');
__setPath('macro.saveVerifiedToast', '快捷指令【{name}】已写入硬件并固化至板载闪存，校验包含 {count} 个有效硬件动作');
__setPath('macro.saveFlashToast', '快捷指令【{name}】已写入硬件并固化至板载闪存，包含 {count} 个硬件动作');
__setPath('macro.saveSuccessToast', '快捷指令【{name}】已写入硬件，包含 {count} 个动作');
__setPath('macro.saveOfflineToast', '键盘未连接，快捷指令【{name}】已保存至本地配置（连接键盘后点击保存即可下发板载闪存）');
__setPath('macro.saveErrorToast', '保存快捷指令失败: {err}');
__setPath('macro.clearedToast', '快捷指令【{name}】动作数据已清空并从板载闪存清除');
__setPath('macro.increaseRepeat', '增加重复次数');
__setPath('macro.decreaseRepeat', '减少重复次数');
__setPath('macro.stoppedRecordToast', '已停止录制');
__setPath('macro.startedRecordToast', '正在录制按键操作，敲击键盘即可自动记录轨迹');
__setPath('macro.deleteAction', '删除动作');
__setPath('macro.addKeyboardActionTitle', '添加键盘动作');
__setPath('macro.cancel', '取消');
__setPath('macro.confirmAdd', '确认添加');
__setPath('macro.selectKeyLabel', '选择按键');
__setPath('macro.actionTypeLabel', '动作类型');
__setPath('macro.actionBoth', '按下+抬起');
__setPath('macro.actionDown', '单按下');
__setPath('macro.actionUp', '单抬起');

__setPath('settings.downloadingUpdate', '正在下载新版驱动安装包，下载完成后将自动启动覆盖安装...');
__setPath('settings.browserDownloadOpened', '已为您在浏览器打开最新安装包下载页面！');
__setPath('settings.downloadFailed', '下载安装包失败: {error}');
__setPath('settings.updateAvailable', '检测到可用更新！{lib} {app}');
__setPath('settings.libUpdateAvailable', '【键盘数据库可更新】');
__setPath('settings.appUpdateAvailable', '【驱动客户端有新版】');
__setPath('settings.allUpToDate', '检测完毕：外设数据库与驱动客户端当前均为最新版本！');
__setPath('settings.partialCheckFailed', '检测完成，部分更新通道未配置有效直链');
__setPath('betaModal.switchedToBeta', '已切换至 Beta 测试更新通道！正在查询云端测试版...');
__setPath('betaModal.exitedToRelease', '已退回正式稳定版更新通道');
__setPath('betaModal.keepCurrentRelease', '保持当前正式版');
__setPath('betaModal.requireUninstall', '需卸载后重装正式版');

// ===== GAP-5 补全：GlobalSettingsModal 全量剩余文案与提示词条 =====
__setPath('about.freeCommercial', '免费商用');
__setPath('about.fontPangMen', 'PangMenZhengDao (庞门正道标题体)');
__setPath('about.fontNotoSans', 'Noto Sans SC (思源黑体)');
__setPath('about.fontSmileySans', 'Smiley Sans (得意黑)');

__setPath('settings.toastAutoLaunchOn', '开机自启动已开启');
__setPath('settings.toastAutoLaunchOff', '开机自启动已关闭');
__setPath('settings.toastMinimizeOnStartOn', '启动时最小化到系统托盘已开启');
__setPath('settings.toastMinimizeOnStartOff', '启动时最小化到系统托盘已关闭');
__setPath('settings.toastCloseToTray', '已设置为：关闭面板时最小化到托盘');
__setPath('settings.toastCloseToExit', '已设置为：关闭面板时退出程序');
__setPath('settings.toastAutoUpdateOn', '自动更新已开启');
__setPath('settings.toastAutoUpdateOff', '自动更新已关闭');
__setPath('settings.toastSettingsUpdated', '系统设置已更新并生效');
__setPath('settings.toastUiScaleSet', '界面缩放已设置为 {scale}');
__setPath('settings.toastOpenLogsSuccess', '已打开日志目录: {path}');
__setPath('settings.toastOpenLogsFailed', '打开日志目录失败');
__setPath('settings.toastOpenLogsWebUnsupported', '网页端环境不支持打开本地日志目录');
__setPath('settings.toastOpenLogsError', '打开日志失败: {error}');
__setPath('settings.diagReportHeader', 'OpenFlux Hub 运行诊断报告');
__setPath('settings.diagReportTime', '生成时间: {time}');
__setPath('settings.diagReportVersion', '驱动版本: {version}');
__setPath('settings.diagReportChannel', '运行渠道: {channel}');
__setPath('settings.diagReportBuildCode', '构建时间码: {code}');
__setPath('settings.diagReportNoErrors', '(未检测到异常报错记录，系统运行平稳)');
__setPath('settings.toastClipboardUnavailable', '无法访问剪贴板');
__setPath('settings.toastCopyDiagFailed', '复制诊断日志失败: {error}');
__setPath('settings.urlNotConfigured', '暂未配置有效直链');
__setPath('settings.toastDbUrlNotConfigured', '暂未在开发者后台配置有效的数据库更新链接');
__setPath('settings.toastDbCheckFailed', '检查数据库失败: {error}');
__setPath('settings.toastDbUpdateFound', '发现最新外设数据库 (版本: {version}，共 {count} 款)，可立即热更新！');
__setPath('settings.toastDbCheckError', '检查数据库异常: {error}');
__setPath('settings.dbAxesImportedPart', '与 {count} 款轴体参数');
__setPath('settings.toastDbUpdateSuccess', '数据库更新成功！已无感覆写并生效 {count} 款键盘适配数据{axesPart} (版本: {version})');
__setPath('settings.toastDbUpdateFailed', '更新数据库失败: {error}');
__setPath('settings.toastOfflineValidating', '正在校验并解包离线数据库包 [{name}]...');
__setPath('settings.toastOfflineBundleSuccess', '成功导入外设数据库包 (V{version})！已生效 {count} 款键盘硬件档案');
__setPath('settings.toastOfflineProbeSuccess', '成功导入探针硬件包【{name} ({vid}:{pid})】');
__setPath('settings.toastOfflineLibSuccess', '离线数据库已成功导入并覆写！共生效 {count} 款设备适配 (版本: {version})！');
__setPath('settings.toastOfflineImportFailed', '导入离线包失败: {error}');
__setPath('settings.toastAppUrlNotConfigured', '暂未在开发者后台配置有效的驱动客户端更新链接');
__setPath('settings.toastAppCheckFailed', '检查驱动更新失败: {error}');
__setPath('settings.toastBetaBlockedByOfficial', '当前正式稳定版（构建 {code}）比云端 Beta 版本更新，暂无更新的 Beta 测试版本！');
__setPath('settings.toastBetaCannotDowngrade', '当前本地已安装 Beta 测试版，无法直接回退至旧正式版。若需回到正式稳定版，请下载正式版安装包重新安装。');
__setPath('settings.toastAppBuildPart', '，构建 {code}');
__setPath('settings.toastAppUpdateFound', '发现驱动客户端新版本 ({version}{buildPart})，可一键自动覆盖安装！');
__setPath('settings.toastBetaUpToDate', '当前 Beta 测试客户端已是最新版本！');
__setPath('settings.toastReleaseUpToDate', '当前正式版驱动客户端已是最新版本！');
__setPath('settings.toastAppCheckError', '检查驱动异常: {error}');
__setPath('settings.extLabelLatestInstaller', '最新驱动安装包下载');
__setPath('settings.toastBothCheckError', '综合检测异常: {error}');
__setPath('settings.toastOpeningExternal', '正在打开【{label}】...');
__setPath('settings.issueBodyTemplate', '### 问题/建议描述\n{text}\n\n### 环境信息\n- 驱动版本: {version}\n- 适配库版本: {libVersion}\n- 操作系统: Windows');
__setPath('settings.toastIssueDraftCopied', '已自动为您复制草稿并跳转至 GitHub Issues 页面！');
__setPath('settings.toastKeyTestOpened', '已在浏览器中打开【在线按键测试工具 (KeyCheck.Online)】！');
__setPath('settings.betaBlockedByOfficialDesc', '当前运行的正式稳定版构建时间（{code}）比云端 Beta 版本更新或同等最新。Beta 通道仅支持向更新的实验构建升级，不可倒退回旧 Beta 版本。');
__setPath('settings.extLabelGiteeReleases', 'Gitee Releases 发行版');
__setPath('settings.extLabelGithubIssues', 'GitHub Issues 列表');
__setPath('settings.extLabelQqGroup', 'QQ 交流群');
__setPath('settings.toastQqCopied', '群号 {group} 已复制，正在打开 QQ 交流群...');
__setPath('settings.extLabelGithubRepo', 'GitHub 开源仓库');
__setPath('settings.draftCharCount', '已输入 {count} 字 (提交将自动复制防丢失)');
__setPath('settings.toastDevModeEnabled', '已开启开发者后台！');
__setPath('settings.toastDevModeCountdown', '再点击 {count} 次进入开发者后台');
__setPath('settings.devModeClickTip', '连续点击 7 次进入开发者模式');
__setPath('settings.extLabelGithubProject', 'GitHub 开源项目');
__setPath('settings.extLabelSdkDocs', '星闪 SDK 规范文档');
__setPath('settings.toastSponsorStar', '感谢您对 OpenFlux Hub 的支持！欢迎在 GitHub 为项目点 Star 关注');
__setPath('settings.prevVersion', '上一版本');
__setPath('settings.nextVersion', '下一版本');
__setPath('settings.betaDisclaimerBannerTitle', '测试版免责须知：');
__setPath('settings.betaDisclaimerBannerBody', 'Beta 版包含前沿实验特性与同步协议，可能存在未知 Bug 或配置重置，测试版风险需自行承担，产生软件故障或设备损坏均与开发者无关。');
__setPath('settings.toastLocatedChangelog', '已定位至当前 {channel} 最新更新日志');
__setPath('settings.authorDisplayName', '乐禾泽');
__setPath('settings.nearlinkPeripheralSdk', '星闪外设 SDK');
__setPath('settings.bilibiliAccount', '乐禾泽 (空间: 406295653)');
__setPath('settings.douyinAccount', '乐禾泽 (短视频动态)');
__setPath('settings.clTag.latestBeta', '最新Beta测试版');
__setPath('settings.clTag.latestRelease', '最新稳定版');
__setPath('settings.clTag.stable', '稳定版');
__setPath('settings.clTag.legacyStable', '历史稳定版');
__setPath('settings.clTag.stableVer', '稳定版本');
__setPath('settings.clTag.majorUpdate', '重要更新');
__setPath('settings.clTag.baseVer', '基础版本');
__setPath('settings.clCat.bugfixes', '问题修复');
__setPath('settings.clCat.featuresOpt', '新特性与优化');
__setPath('settings.clCat.betaFeatures', 'Beta专属特性');
__setPath('settings.clCat.packaging', '安装包与构建');
__setPath('settings.clCat.deviceSupport', '机型适配与功能升级');
__setPath('settings.clCat.fixesUx', '问题修复与体验优化');
__setPath('settings.clCat.arch', '体系与架构升级');
__setPath('settings.clCat.interaction', '交互与稳定性修复');
__setPath('settings.clCat.protocol', '问题修复与协议对齐');
__setPath('settings.clCat.security', '安全与合规特性');
__setPath('settings.clCat.newFeatures', '新特性');
__setPath('settings.clCat.uxPerf', '体验与性能');
__setPath('settings.clCat.otaSync', 'OTA与状态同步');
__setPath('settings.clCat.uiI18n', '界面与国际化');
__setPath('settings.clCat.devicePkg', '外设适配与打包');
__setPath('settings.clCat.addedFeatures', '新增特性');
__setPath('settings.clCat.installPkg', '安装与打包');
__setPath('settings.clCat.fixUx', '修复与体验');
__setPath('settings.clCat.channelIso', '通道与隔离');
__setPath('settings.clCat.uxOpt', '体验优化');
__setPath('settings.clCat.coreFeatures', '核心特性');

// ===== M1-Delta 补全：四方磁轴主题配置 & 性能标尺分区 & 标定触底参考 =====
__setPath('appearance.magneticSwitchTitle', '四方磁轴外观样式');
__setPath('appearance.switchStyleCrystal', '冰晶透视版');
__setPath('appearance.switchStyleCrystalDesc', '还原晶透磁轴双层折光质感、银色拉丝磁铁与玻璃高光，浅/深底色均通透锐利。');
__setPath('appearance.switchStyleCad', '精密 CAD 线框');
__setPath('appearance.switchStyleCadDesc', '分级精密结构线、浅冰蓝铺底与科技蓝磁铁高亮，极轻量化扁平工程风格。');
__setPath('appearance.switchStyleGlacier', '冰川蓝磨砂版');
__setPath('appearance.switchStyleGlacierDesc', '透光冰川蓝 PC 上下壳、纯白磨砂防尘方芯与科技蓝磁芯，与驱动配色浑然一体。');
__setPath('appearance.switchShowGrid', '显示点阵参考网格');
__setPath('appearance.switchShowHall', '显示底部霍尔与磁感线');
__setPath('appearance.toastSwitchStyleUpdated', '四方磁轴风格已切换为：{style}');
__setPath('appearance.toastSwitchGridUpdated', '点阵参考网格已更新');
__setPath('appearance.toastSwitchHallUpdated', '底部霍尔与磁感线显示已更新');
__setPath('performance.rtZoneExtreme', '极限');
__setPath('performance.rtZoneBalanced', '平衡');
__setPath('performance.rtZoneStable', '稳定');
__setPath('calibration.bottomOutRef', '标定触底');

// ===== 自动跟随应用切换板载配置 =====
__setPath('autoSwitch.title', '自动切换板载');
__setPath('autoSwitch.shortTitle', '自动配置切换');
__setPath('autoSwitch.manageBtn', '自动跟随应用');
__setPath('autoSwitch.manageTitle', '打开自动切换板载配置管理');
__setPath('autoSwitch.on', 'ON');
__setPath('autoSwitch.off', 'OFF');
__setPath('autoSwitch.enabledStatus', '已开启');
__setPath('autoSwitch.disabledStatus', '未开启');
__setPath('autoSwitch.enableMaster', '自动切换板载');
__setPath('autoSwitch.enableNotify', '切换通知');
__setPath('autoSwitch.fallbackLabel', '未匹配回切');
__setPath('autoSwitch.fallbackDefault', '默认桌面');
__setPath('autoSwitch.fallbackKeep', '保持当前');
__setPath('autoSwitch.tutorialTitle', '使用教程');
__setPath('autoSwitch.tutorialBody', '开启后由原生零轮询监测进程识别前台窗口：切入已关联游戏/应用时瞬间切换对应板载槽位（零 Flash 擦写损耗）；切回桌面或未匹配应用时按回切策略恢复默认桌面槽位或保持当前。');
__setPath('autoSwitch.defaultDesktopTitle', '默认（桌面）');
__setPath('autoSwitch.defaultDesktopDesc', '未命中任何游戏/应用规则时自动切回的默认板载槽位');
__setPath('autoSwitch.addCardTitle', '点击添加游戏/应用');
__setPath('autoSwitch.addCardDesc', '从已安装列表、活跃窗口或本地 .exe 添加关联');
__setPath('autoSwitch.pickerTitle', '添加游戏 / 应用');
__setPath('autoSwitch.tabInstalled', '已安装游戏/应用');
__setPath('autoSwitch.tabActiveRecent', '活跃与最近切换');
__setPath('autoSwitch.searchPlaceholder', '搜索游戏或程序名称 / .exe...');
__setPath('autoSwitch.refreshBtn', '刷新');
__setPath('autoSwitch.scanning', '正在扫描应用列表...');
__setPath('autoSwitch.emptyInstalled', '未扫描到更多已安装游戏/应用，可点击下方「浏览本地 .exe」手动添加');
__setPath('autoSwitch.emptyActive', '暂无活跃或最近切换的前台应用');
__setPath('autoSwitch.switchWindowHint', '切换窗口后将自动识别并出现在上方列表中，方便快速一键添加');
__setPath('autoSwitch.browseExeBtn', '浏览本地 .exe');
__setPath('autoSwitch.manualAddBtn', '手动输入 .exe');
__setPath('autoSwitch.manualNamePlaceholder', '显示名称（如 VALORANT）');
__setPath('autoSwitch.manualExePlaceholder', '程序文件名（如 VALORANT.exe）');
__setPath('autoSwitch.confirmAdd', '添加');
__setPath('autoSwitch.cancel', '取消');
__setPath('autoSwitch.addAction', '添加');
__setPath('autoSwitch.addedBadge', '已添加');
__setPath('autoSwitch.activeNow', '当前命中');
__setPath('autoSwitch.slotLabel', '切换至板载槽位');
__setPath('autoSwitch.unassignedSlot', '未分配槽位');
__setPath('autoSwitch.deleteRuleTitle', '移除此应用规则');
__setPath('autoSwitch.rulesCountBadge', '{count} 条规则');
__setPath('autoSwitch.bannerTitle', '自动跟随前台应用切换板载槽位');
__setPath('autoSwitch.bannerDesc', '原生零轮询识别游戏/软件窗口，毫秒级自动切档，后台零 GPU 占用。');
__setPath('autoSwitch.bannerAction', '配置应用规则');
__setPath('autoSwitch.tooltipRuleActive', '当前命中：{app} -> {slot}');
__setPath('autoSwitch.tooltipDesktopActive', '当前处于默认桌面槽位：{slot}');
__setPath('autoSwitch.tooltipReady', '已开启（{count} 条规则），等待前台切换');
__setPath('autoSwitch.tooltipOff', '已关闭，点击 ON 开启自动切换板载');
__setPath('autoSwitch.toastAdded', '已添加自动切换规则：{name}');
__setPath('autoSwitch.toastRemoved', '已移除规则：{name}');
__setPath('autoSwitch.toastEnabled', '已开启自动跟随应用切换板载');
__setPath('autoSwitch.toastDisabled', '已关闭自动跟随应用切换板载');
__setPath('autoSwitch.notifyTitle', '已自动切换外设板载配置');
__setPath('autoSwitch.notifyRuleBody', '{app} -> {slot}');
__setPath('autoSwitch.notifyFallbackBody', '默认（桌面） -> {slot}');
__setPath('autoSwitch.sourceRunning', '运行中');
__setPath('autoSwitch.sourceRecent', '最近前台');
__setPath('autoSwitch.configuringDevice', '当前配置外设');
__setPath('autoSwitch.configuringDeviceHint', '选择要查看或绑定默认/应用规则的外设（支持键盘/鼠标/耳机/音响/底座）');
__setPath('autoSwitch.targetDeviceLabel', '关联设备');
__setPath('autoSwitch.allDevices', '全部已连接外设');
__setPath('autoSwitch.deviceConnected', '已连接');
__setPath('autoSwitch.deviceOffline', '未连接');
__setPath('autoSwitch.allKeyboardsTab', '全部外设');
__setPath('autoSwitch.deviceCountBadge', '{count} 台外设');
__setPath('autoSwitch.keyboardRuleCount', '{count} 条');
__setPath('autoSwitch.defaultDesktopMultiDesc', '未命中应用规则时，各外设分别恢复对应默认桌面板载槽位');
__setPath('autoSwitch.currentDrivingBadge', '当前驱动');
__setPath('autoSwitch.bindingTargetHint', '新增规则将绑定至：{device}');
__setPath('autoSwitch.deviceManageBtn', '设备管理');
__setPath('autoSwitch.deviceManagerTitle', '自动切换设备管理');
__setPath('autoSwitch.deviceManagerDesc', '管理已连接的多品类外设及保留有板载记录的离线设备；移除离线记录后将不再显示。');
__setPath('autoSwitch.deviceManagerEmpty', '暂无已连接外设或历史板载记录');
__setPath('autoSwitch.deviceOfflineRecordBadge', '离线记录');
__setPath('autoSwitch.deviceDefaultSummary', '{count} 条规则 · 默认：{slot}');
__setPath('autoSwitch.viewDeviceRules', '查看规则');
__setPath('autoSwitch.removeDeviceRecord', '移除记录');
__setPath('autoSwitch.deviceOnlineProtected', '设备在线');
__setPath('autoSwitch.toastDeviceRemoved', '已移除「{name}」的离线板载记录');
__setPath('autoSwitch.noOfflineRecordsNote', '当前所有显示设备均已在线连接，无待清理的离线记录。');
__setPath('autoSwitch.noConnectedDevicesEmpty', '当前未连接支持多配置切换的外设，接入键盘/鼠标/耳机/音响后将自动显示');
__setPath('autoSwitch.noDeviceConnectedBadge', '未连接外设');


// ── 多品牌鼠标工作区 (MCHOSE Mouse) ──
__setPath('mouse.tabDpi', 'DPI 设置');
__setPath('mouse.tabButtons', '按键配置');
__setPath('mouse.tabSensor', '传感器与性能');
__setPath('mouse.tabSettings', '电源与设备');
__setPath('mouse.categoryBadge', '电竞鼠标');
__setPath('mouse.btnLeft', '左键');
__setPath('mouse.btnRight', '右键');
__setPath('mouse.btnMiddle', '中键');
__setPath('mouse.btnForward', '前进侧键');
__setPath('mouse.btnBack', '后退侧键');
__setPath('mouse.btnDpi', 'DPI 键');
__setPath('mouse.dpiStagesTitle', 'DPI 档位数量');
__setPath('mouse.dpiStagesDesc', '已启用 {count} / {max} 档，点击档位卡片即可即时切换');
__setPath('mouse.decreaseStage', '减少 DPI 档位');
__setPath('mouse.increaseStage', '增加 DPI 档位');
__setPath('mouse.xyIndependent', 'X/Y 轴独立 DPI');
__setPath('mouse.xyIndependentDesc', '分别为水平 (X) 与垂直 (Y) 移动设置不同灵敏度');
__setPath('mouse.stageFineTune', '第 {stage} 档 DPI 精调');
__setPath('mouse.indicatorColorFixed', '硬件固定档位灯色');
__setPath('mouse.stepLabel', '步进 {step}');
__setPath('mouse.dpiXAxis', 'X 轴 DPI (水平)');
__setPath('mouse.dpiYAxis', 'Y 轴 DPI (垂直)');
__setPath('mouse.dpiValue', 'DPI 灵敏度');
__setPath('mouse.actionGroupMouse', '鼠标功能');
__setPath('mouse.actionGroupDpi', 'DPI / 板载');
__setPath('mouse.actionGroupMedia', '多媒体');
__setPath('mouse.actionGroupKeyboard', '键盘与组合键');
__setPath('mouse.actionGroupDisable', '禁用');
__setPath('mouse.resetButtons', '恢复默认按键');
__setPath('mouse.editingButton', '正在编辑按键：');
__setPath('mouse.pollingRateTitle', 'USB / 2.4G 回报率');
__setPath('mouse.lodTitle', 'LOD 静默高度');
__setPath('mouse.lodDesc', '鼠标抬起脱离桌面时传感器停止追踪的高度阈值');
__setPath('mouse.debounceTitle', '左右键独立消抖延时');
__setPath('mouse.leftDebounce', '左键消抖 (ms)');
__setPath('mouse.rightDebounce', '右键消抖 (ms)');
__setPath('mouse.sensorModeTitle', '传感器运行模式');
__setPath('mouse.sensorModePerf', '性能模式');
__setPath('mouse.sensorModeEsports', '电竞模式');
__setPath('mouse.sensorModeUltra', '超竞模式');
__setPath('mouse.rotationAngle', '传感器角度修正');
__setPath('mouse.motionSyncDesc', '同步传感器采样与 USB 轮询帧率，提升轨迹平滑度');
__setPath('mouse.angleSnapping', '直线修正');
__setPath('mouse.angleSnappingDesc', '自动修正微小抖动，辅助水平/垂直拉枪');
__setPath('mouse.rippleControl', '波纹控制');
__setPath('mouse.rippleControlDesc', '高 DPI 移动时抑制传感抖动波纹');
__setPath('mouse.glassMode', '玻璃模式');
__setPath('mouse.glassModeDesc', '针对玻璃鼠标垫优化光学追踪（自动切至高 LOD）');
__setPath('mouse.powerAndSleep', '无线电量与休眠策略');
__setPath('mouse.neverSleep', '永不休眠');
__setPath('mouse.neverSleepDesc', '保持传感器常亮待命（将增加无线功耗）');
__setPath('mouse.sleepTimeout', '自动休眠倒计时');
__setPath('mouse.onboardProfiles', '板载配置切换');
__setPath('mouse.onboardProfilesDesc', '参数直接写入鼠标板载芯片，切换后立即生效');
__setPath('mouse.profileSlot', '板载配置 {n}');
__setPath('mouse.deviceFirmwareInfo', '设备固件与通道信息');
__setPath('mouse.mouseFirmware', '鼠标固件版本');
__setPath('mouse.receiverFirmware', '接收器固件版本');
__setPath('mouse.connectionChannel', '当前连接通道');
__setPath('mouse.modeWired', 'USB 有线');
__setPath('mouse.mode24g', '2.4G 无线');
__setPath('mouse.snCompatLabel', '设备连接状态');
__setPath('mouse.noSnCompatible', '硬件直连已就绪');
__setPath('mouse.factoryResetTitle', '恢复鼠标出厂设置');
__setPath('mouse.factoryResetDesc', '重置当前及所有板载槽位的 DPI、按键映射与传感器参数');
__setPath('mouse.factoryResetBtn', '恢复出厂');
__setPath('mouse.factoryResetConfirmTitle', '确认恢复鼠标出厂设置');
__setPath('mouse.factoryResetConfirmBody', '此操作将清除鼠标板载配置并恢复出厂默认值，是否继续？');
__setPath('mouse.syncFromHardware', '从硬件回读');
__setPath('mouse.writeFailed', '写入鼠标硬件失败，请检查连接状态');
__setPath('mouse.pollingRateUpdated', '鼠标回报率已切换至 {rate}Hz');
__setPath('mouse.buttonUpdated', '鼠标按键映射已写入板载');
__setPath('mouse.buttonsResetSuccess', '鼠标按键映射已恢复默认');
__setPath('mouse.profileSwitched', '已切换至鼠标板载配置 {n}');
__setPath('mouse.factoryResetSuccess', '鼠标已恢复出厂设置');
__setPath('mouse.moldSectionTitle', '鼠标展示模具');
__setPath('mouse.moldSectionHint', '实时联动主页卡片与鼠标改键工作台');
__setPath('mouse.moldSwitchedToast', '已切换鼠标模具');
__setPath('mouse.moldClickSelect', '点击选用');
__setPath('mouse.moldGpwName', '圆润对称模 (类 GPW)');
__setPath('mouse.moldGpwShort', '圆润对称模');
__setPath('mouse.moldGpwDesc', '经典圆润穹顶前弧、独立分体左右键与光滑饱满的底部圆弧曲线，通用对称形态。');
__setPath('mouse.moldViperName', '锋锐对称模 (类毒蝰)');
__setPath('mouse.moldViperShort', '锋锐对称模');
__setPath('mouse.moldViperDesc', '标志性居中内凹桥槽、斜切锋锐前肩与均衡收腰，干净利落的低趴对称竞技轮廓。');
__setPath('mouse.unifiedDebounce', '按键防抖延时');
__setPath('mouse.tabDockLighting', '底座灯光');
__setPath('mouse.companionDockBadge', '磁吸底座');
__setPath('mouse.dockConnectFailed', '伴随磁吸底座连接失败，请重试');

// ── 迈从磁轴键盘工作区 (MCHOSE Keyboard) ──
__setPath('mchose.sideSaberLeft', '左侧 10 颗光剑氛围灯');
__setPath('mchose.sideSaberRight', '右侧 10 颗光剑氛围灯');
__setPath('mchose.lightZoneMain', '主键盘背光');
__setPath('mchose.lightZoneSide', '侧翼光剑氛围灯');
__setPath('mchose.customPaintHint', '自定义涂色模式：点击上方按键或侧翼灯珠即可实时上色');
__setPath('mchose.lightEffectList', '灯效模式选择');
__setPath('mchose.lightBrightness', '灯光亮度');
__setPath('mchose.lightSpeed', '灯效速度');
__setPath('mchose.lightDirection', '流动方向');
__setPath('mchose.dirForward', '正向');
__setPath('mchose.dirReverse', '反向');
__setPath('mchose.rainbowMode', '七彩 / 幻彩模式');
__setPath('mchose.rainbowModeDesc', '开启后自动循环全光谱色彩，关闭则使用下方单色');
__setPath('mchose.colorPalette', '单色调色板');
__setPath('mchose.pickCustomColor', '自定义取色');
__setPath('mchose.berserkV3Badge', '狂暴 3.0 · 0.001mm');
__setPath('mchose.actuationPointTitle', '触发键程 (AP)');
__setPath('mchose.topDeadzone', '顶部死区');
__setPath('mchose.bottomDeadzone', '底部死区');
__setPath('mchose.rtModeTitle', '快速触发 (RT)');
__setPath('mchose.rtOff', '关闭');
__setPath('mchose.rtStandard', '标准 RT');
__setPath('mchose.rtContinuous', '连续 RT');
__setPath('mchose.berserkModeV3', '狂暴模式 3.0');
__setPath('mchose.berserkModeV3Desc', '解锁 0.001mm 极限步进精度');
__setPath('mchose.rtSeparate', '按下/抬起分离');
__setPath('mchose.rtPressSensitivity', '按下灵敏度');
__setPath('mchose.rtReleaseSensitivity', '抬起灵敏度');
__setPath('mchose.rtSensitivity', 'RT 触发灵敏度');
__setPath('mchose.switchSelectorTitle', '磁轴轴体选择');
__setPath('mchose.mchoseSwitchLibrary', '迈从专属轴体库');
__setPath('mchose.hallCalibrationTitle', '霍尔轴体校准与实时行程');
__setPath('mchose.liveTravelTest', '实时行程测试');
__setPath('mchose.currentPressTravel', '当前实时按压行程');
__setPath('mchose.startCalibration', '开始全键校准');
__setPath('mchose.finishCalibration', '完成并保存校准');
__setPath('mchose.restartCalibration', '重新校准');
__setPath('mchose.calibratingHint', '请依次按压并松开需要校准的按键到底部');
__setPath('mchose.layerWinDefault', 'Win 默认层');
__setPath('mchose.layerWinFn', 'Win Fn 层');
__setPath('mchose.layerMacDefault', 'Mac 默认层');
__setPath('mchose.layerMacFn', 'Mac Fn 层');
__setPath('mchose.pickKeyOnCanvasHint', '请先在上方键盘点击一个按键');
__setPath('mchose.keyCatBasic', '标准主键');
__setPath('mchose.keyCatCombos', '组合与修饰');
__setPath('mchose.keyCatMedia', '多媒体控制');
__setPath('mchose.keyCatMouse', '鼠标模拟');
__setPath('mchose.advSocd', '对冲急停');
__setPath('mchose.advSocdDesc', '同时按下两个方向键时按优先级裁决，提升急停精度');
__setPath('mchose.advRs', '极速切换');
__setPath('mchose.advRsDesc', '成对按键比较实时按压深度，更深者优先触发');
__setPath('mchose.advLt', '双触发切层');
__setPath('mchose.advLtDesc', '轻触与长按实现双层功能或配对急停');
__setPath('mchose.advDks', '动态键程');
__setPath('mchose.advDksDesc', '单键按压与抬起过程 4 个行程点独立触发不同键值');
__setPath('mchose.advMt', '双作用按键');
__setPath('mchose.advMtDesc', '单击与长按分别触发不同按键');
__setPath('mchose.advTgl', '切换开关');
__setPath('mchose.advTglDesc', '按一下保持按住，再按一下松开');
__setPath('mchose.advClearAll', '清空全部');
__setPath('mchose.advPairKeyLabel', '选择配对按键');
__setPath('mchose.advSocdPriority', 'SOCD 裁决优先级');
__setPath('mchose.socdLastWin', '后按优先');
__setPath('mchose.socdNeutral', '同时抵消');
__setPath('mchose.socdKey1Win', '主键优先');
__setPath('mchose.socdKey2Win', '配对键优先');
__setPath('mchose.advMtHoldTime', '长按判定时间');
__setPath('mchose.advStartTest', '绑定按键测试');
__setPath('mchose.advStopTest', '停止测试');
__setPath('mchose.advAddBinding', '写入高级按键');
__setPath('mchose.advTestWaiting', '请按下实体键盘按键，此处实时显示触发序列...');
__setPath('mchose.advBoundList', '已生效高级按键');
__setPath('mchose.advEmptyTitle', '当前未配置高级按键 (0/40)');
__setPath('mchose.advEmptyDesc', '在上方键盘点选按键并配置后写入，可随时清空至 0 组');
__setPath('mchose.pollingRateTitle', 'USB 回报率');
__setPath('mchose.rate16kUsb3Hint', '16KHz 需接入 USB 3.0 端口并开启高回报率增强模式');
__setPath('mchose.rtStabilityTitle', 'RT 稳定性滤波 (1-15)');
__setPath('mchose.stabilityAndProtection', '防误触与稳定性优化');
__setPath('mchose.antiMistouchDebounce', '防误触 / 防抖增强');
__setPath('mchose.antiMistouchDebounceDesc', '抑制极限触发下的抖动误触');
__setPath('mchose.bottomRtStable', '底部 RT 防断触');
__setPath('mchose.bottomRtStableDesc', '触底保持按压时防止意外断触');
__setPath('mchose.adaptiveCalibV2', '自适应动态校准 2.0');
__setPath('mchose.adaptiveCalibV2Desc', '按压过程中动态追踪环境温漂与磁通变化');
__setPath('mchose.systemAndSleep', '系统锁键与休眠管理');
__setPath('mchose.winLock', '锁定 Win 键');
__setPath('mchose.macMode', 'Mac 键位模式');
__setPath('mchose.sleepTimer', '自动休眠计时');
__setPath('mchose.neverSleep', '永不休眠');
__setPath('mchose.perfAutoSaveHint', '所有性能参数改动均实时写入键盘板载内存，断电或换机依然生效');
__setPath('mchose.settingsChannelAndFw', '协议通道与固件信息');
__setPath('mchose.protocolChannel', 'WebHID 控制通道');
__setPath('mchose.firmwareVersion', '当前固件版本');
__setPath('mchose.usb3HighRateStatus', 'USB 端口速率');
__setPath('mchose.noSnCompatTitle', '设备硬件直连已就绪');
__setPath('mchose.noSnCompatDesc', '当前迈从键盘已与驱动建立稳定硬件通信连接，配置参数将实时写入板载闪存。');
__setPath('mchose.noSnVerifiedBadge', '硬件在线就绪');
__setPath('mchose.onboardProfileLabel', '板载配置');
__setPath('mchose.syncFromHardware', '回读板载');
__setPath('mchose.factoryResetTitle', '恢复键盘出厂设置');
__setPath('mchose.factoryResetDesc', '可单独重置当前板载配置 P{slot} 或一次性恢复全部板载配置');
__setPath('mchose.resetCurrentSlot', '重置 P{slot}');
__setPath('mchose.resetAllSlots', '全部重置');
__setPath('mchose.factoryResetConfirmTitle', '确认恢复迈从键盘出厂设置');
__setPath('mchose.factoryResetSlotBody', '将把当前板载配置 P{slot} 的触发、灯光、改键与高级键恢复为出厂默认值，是否继续？');
__setPath('mchose.factoryResetAllBody', '将把全部板载配置槽位恢复为出厂默认值，是否继续？');
__setPath('mchose.factoryResetSuccess', '迈从键盘已恢复出厂设置');
__setPath('mchose.writeFailed', '写入迈从键盘失败，请确认 USB 连接正常');
__setPath('mchose.berserkEnabledToast', '已开启狂暴模式 3.0 (0.001mm 步进)');
__setPath('mchose.berserkDisabledToast', '已关闭狂暴模式 3.0');
__setPath('mchose.switchUpdatedToast', '已更新选中按键的磁轴轴体');
__setPath('mchose.calibStartedToast', '已进入霍尔轴体校准模式，请逐键按压到底');
__setPath('mchose.calibFinishedToast', '轴体校准已完成并保存至板载');
__setPath('mchose.keybindUpdatedToast', '按键重映射已写入板载');
__setPath('mchose.keybindResetToast', '已恢复按键默认映射');
__setPath('mchose.advSavedToast', '高级按键已写入板载');
__setPath('mchose.advClearedAllToast', '已清空全部高级按键 (0/40)');
__setPath('mchose.pollingRateUpdated', '键盘回报率已切换至 {rate}Hz');
__setPath('mchose.profileSwitchedToast', '已切换至迈从板载配置 P{slot}');
__setPath('mchose.calibModalTitle', '全键消磁与霍尔行程极值校准');
__setPath('mchose.calibModalSubtitle', '逐键按压触底并松开，执行全键磁通量零点与满程极值硬件标定');
__setPath('mchose.calibStatusLabel', '当前校准状态');
__setPath('mchose.calibActiveState', '校准采样进行中');
__setPath('mchose.calibIdleState', '待开始校准');
__setPath('mchose.calibStepGuide', '点击「开始全键校准」后，请将每个需要校准的按键垂直按压到底并完全松开；已标定按键将自动亮起绿色，完成后务必点击「完成并保存校准」。');
__setPath('mchose.calibLegendPending', '待校准');
__setPath('mchose.calibLegendPressed', '按压采样中');
__setPath('mchose.calibLegendDone', '已完成标定');
__setPath('mchose.selectKeysFirstTip', '请先在上方键盘选中需要配置的按键！');
__setPath('mchose.topDeadzoneDesc', '按键未按下时的顶部防误触缓冲区，过滤轻微碰触');
__setPath('mchose.deadzoneRecommendTip', '电竞推荐：0.10mm ~ 0.15mm，兼顾灵敏与防误触');
__setPath('mchose.bottomDeadzoneDesc', '按键按到底部时的防断触缓冲区间，保证按住不松断');
__setPath('mchose.bottomDeadzoneTip', '若触底持续按住出现偶发断触，请适当调大底部死区');
__setPath('mchose.extremeZeroDeadzone', '极限 0.00mm 零死区');
__setPath('mchose.zeroDeadzoneWarn', '开启零死区可实现极限零延迟响应，但对轴体磁通稳定性要求极高；建议在完成全键校准后再启用。');
__setPath('mchose.currentApplyScope', '当前生效按键');
__setPath('mchose.deadzoneStatusSummary', '死区参数摘要');
__setPath('mchose.realtimeWriteChip', '实时写入板载');
__setPath('mchose.backToTrigger', '返回触发配置');
__setPath('mchose.layerSelector', '按键层选择');
__setPath('mchose.spaceMultiLedTitle', 'GT 75 空格 4 颗独立子灯珠（左键涂色 / 右键擦除）');
__setPath('mchose.paintAllDoneToast', '已完成全区涂色写入');
__setPath('mchose.clearPaintDoneToast', '已清除自定义涂色');
__setPath('mchose.standardApMode', '标准触发 (AP)');
__setPath('mchose.switchStageHint', '当前展示各键磁轴配置，选中上方键帽后点击下方轴体卡片即可分配');
__setPath('mchose.lightingStagePaintHint', '左键点击或拖拽按键 / 侧翼灯珠实时涂色 · 右键单键擦除');
__setPath('mchose.keybindsStageHint', '点击上方键帽选择待改按键，再在下方选择目标键值');
__setPath('mchose.selectedKeysLabel', '已选按键');
__setPath('mchose.lightZoneSelector', '灯光区域');
__setPath('mchose.spaceMultiLedBtn', '空格 4 灯独立');
__setPath('mchose.paintAllKeys', '全区涂色');
__setPath('mchose.clearPaint', '清空涂色');
__setPath('mchose.switchCatalogBrowseOnlyToast', '该轴体为迈从通用磁轴库参数参考，当前 GT 75 固件仅支持写入原厂已标定轴体（默认 / 山海 / 极岳泰山）。');
__setPath('mchose.switchBrandTitle', '迈从轴体分类');
__setPath('mchose.switchIsoHint', '源自迈从独立磁通曲线库，提供原厂轴体精准行程校准。');
__setPath('mchose.searchSwitchPlaceholder', '搜索轴体名称、品牌、标签、行程...');
__setPath('mchose.switchApplyTarget', '分配目标:');
__setPath('mchose.noSwitchFound', '未找到匹配的迈从磁轴');
__setPath('mchose.fwSupportedBadge', '原厂支持');
__setPath('mchose.catalogRefBadge', '参考');
__setPath('mchose.openSwitchLibraryTip', '点击进入迈从轴体设置页');
__setPath('mchose.unlockBerserkHint', '开启狂暴模式解锁极限');
__setPath('mchose.lightingSyncEngineMain', '硬件灯效参数实时同步 · 已写入板载');
__setPath('mchose.lightingSyncEngineSide', '硬件灯效参数实时同步 · 侧翼光剑已写入');
__setPath('mchose.advPrimaryKey', '主键');
__setPath('mchose.advKey1Slot', '按键 A (在上方键盘点选)');
__setPath('mchose.advPickingCanvas', '点击上方键盘...');
__setPath('mchose.advPickFromCanvas', '键盘点选');
__setPath('mchose.advQuickPairs', '快捷配对:');
__setPath('mchose.advMtClickKey', '单击触发键值');
__setPath('mchose.advMtHoldKey', '长按触发键值');
__setPath('mchose.advTglTargetKey', '切换锁定目标键值');
__setPath('mchose.dksTargetKeyCol', '绑定目标键 (4组)');
__setPath('mchose.dksNoneOption', '-- 未绑定 --');
__setPath('mchose.calibHistoryCount', '历史已标定');
__setPath('mchose.calibFocusKeySwitch', '焦点键轴体');
__setPath('mchose.calibWaveformTitle', '实时霍尔行程波形 (60 帧)');
__setPath('mchose.calibLegendPrevious', '历史已校准');
__setPath('mchose.macroEmptySlot', '空槽位');
__setPath('mchose.keyCatLighting', '灯效控制');
__setPath('mchose.keyCatSystem', '系统与板载');
__setPath('mchose.keyCatMacro', '快捷指令');
__setPath('mchose.keyCatSpecial', '特殊与组合');
__setPath('mchose.keyCatSelector', '目标键值分类');
__setPath('mchose.searchKeyPlaceholder', '搜索键名/功能...');
__setPath('mchose.searchKeyResults', '搜索结果');
__setPath('mchose.noKeyFound', '未找到匹配键值');
__setPath('mchose.comboBuilderTitle', '自定义组合键:');
__setPath('mchose.applyComboBtn', '写入组合键');
__setPath('mchose.macroSavedToast', '快捷指令已写入迈从板载芯片');
__setPath('mchose.macroClearedToast', '已清空指定快捷指令槽位');
__setPath('mchose.macroModeOnce', '点击执行一次');
__setPath('mchose.macroModeHold', '按住循环松开停');
__setPath('mchose.macroModeToggle', '点击循环再点停');
__setPath('mchose.macroEmptySaveTip', '请先录制或插入至少一个按键动作后再写入板载');
__setPath('mchose.macroPageTitle', '快捷指令 / 硬件宏管理 (M0 ~ M15)');
__setPath('mchose.macroPageDesc', '基于键盘板载 8KB 共享宏区，录制并保存后可在「改键配置 -> 快捷指令」绑定至任意按键');
__setPath('mchose.macroSyncFromHw', '从硬件同步宏');
__setPath('mchose.macroSlotList', '硬件宏槽位');
__setPath('mchose.macroTriggerMode', '宏触发模式');
__setPath('mchose.macroStopRecord', '停止录制');
__setPath('mchose.macroStartRecord', '开始录制');
__setPath('mchose.macroInsertKey', '插入按键');
__setPath('mchose.macroInsertDelay', '插入延时');
__setPath('mchose.macroClearSlot', '清空');
__setPath('mchose.macroSaveToHw', '写入板载');
__setPath('mchose.macroRecordingHint', '正在录制实体键盘按键序列... 按完后请点击「停止录制」并写入板载');
__setPath('mchose.macroEmptyTitle', '当前槽位尚无宏动作');
__setPath('mchose.macroEmptyDesc', '点击上方「开始录制」实时采集键盘按键，或使用「插入按键 / 插入延时」手动编排');
__setPath('mchose.macroDelayLabel', '延时');
__setPath('mchose.macroKeyDown', '按下');
__setPath('mchose.macroKeyUp', '抬起');
__setPath('mchose.macroInsertKeyTitle', '手动插入按键动作');
__setPath('mchose.macroSelectKey', '选择目标按键');
__setPath('mchose.macroActionKind', '动作类型');
__setPath('mchose.macroBothAction', '按下 + 抬起');
__setPath('mchose.macroDefaultDelay', '默认插入延时 (ms，最小 5ms)');
__setPath('mchose.hwSpecOverviewTitle', '硬件规格与能力矩阵');
__setPath('mchose.specModelLayout', '设备型号与配列');
__setPath('mchose.specLightingZones', '灯区与氛围灯');
__setPath('mchose.specLightingGt75', '主背光 + 20 颗侧翼光剑');
__setPath('mchose.specLightingMainOnly', '全键 RGB 主背光');
__setPath('mchose.specPrecision', '磁轴触发精度');
__setPath('mchose.specOnboardStorage', '板载存储与宏区');
__setPath('mchose.usageGuideTitle', '驱动共存与安全操作提示');
__setPath('mchose.usageGuideItem1', '只读回读状态可与官方 M HUB 共存；如需写入修改触发、灯光、改键或宏参数，建议先退出官方 M HUB 避免争抢同一 HID 通道。');
__setPath('mchose.usageGuideItem2', '更换磁轴或开启 0.001mm 狂暴模式 3.0 后，请使用侧栏底部「全键消磁校准」重新标定零点与触底极值。');
__setPath('mchose.usageGuideItem3', '所有参数改动均直接写入键盘板载内存，拔线或更换电脑后依然保持生效。');
__setPath('mchose.calibStudioTitle', '轴体全键校准');
__setPath('mchose.calibProgressLabel', '进度');
__setPath('mchose.calibCumulativeLabel', '累计已校准');
__setPath('mchose.calibCollapseGuide', '收起说明');
__setPath('mchose.calibExpandGuide', '展开说明');
__setPath('mchose.calibExitBtn', '退出校准');
__setPath('mchose.calibNotesDesc', '开启右上角「硬件校准」后逐键按压触底并松开，系统自动记录霍尔零点与满程极值。');
__setPath('mchose.calibStepsDesc', '校准过程中请将键盘平放于桌面切勿晃动，按完所需键位后点击「完成并保存校准」。');
__setPath('mchose.calibRawSampleLabel', '当前采样读数');
__setPath('mchose.sideMultiFuncKeyTip', '点击设置左侧实体多功能键 / RT 键');
__setPath('mchose.sideKeyBadge', '多功能');
__setPath('mchose.calibEmergencyExitToast', '已强制退出硬件校准态并恢复按键输入');
__setPath('mchose.profileRenamedToast', '板载配置名称已写入键盘');
__setPath('mchose.profileImportedToast', '已将 JSON 配置导入并写入当前板载槽');
__setPath('mchose.profileSlotsUnit', '槽板载');
__setPath('mchose.profileSidebarTip', '点击进入方案管理中心，悬浮快捷切换板载槽');
__setPath('mchose.profileQuickSwitchTitle', '快捷切换板载配置');
__setPath('mchose.profileHwInstantBadge', '硬件即时生效');
__setPath('mchose.profileSwitchNow', '切换');
__setPath('mchose.profileOpenCenterBtn', '进入配置方案管理中心');
__setPath('mchose.profileExportedToast', '已导出当前板载配置为 JSON 文件');
__setPath('mchose.profileExportFailToast', '导出配置失败');
__setPath('mchose.profileImportInvalidToast', '无效的迈从配置 JSON 文件');
__setPath('mchose.profileCenterTitle', '迈从板载配置方案管理中心');
__setPath('mchose.profileCenterDesc', '直接读写键盘板载内存槽位与本地配置库，支持一键切换、重命名、导入与导出');
__setPath('mchose.profileImportBtn', '导入 JSON');
__setPath('mchose.profileExportBtn', '导出当前配置');
__setPath('mchose.renameSlotTip', '重命名板载槽位');
__setPath('mchose.profileActiveBadge', '当前生效');
__setPath('mchose.profileSlotIdLabel', '板载通道');
__setPath('mchose.profileSyncedHw', '硬件已激活');
__setPath('mchose.profileStandby', '待机槽位');
__setPath('mchose.profileInUse', '使用中');
__setPath('mchose.profileHwSyncNoteTitle', '硬件实时同步与独立命名存储');
__setPath('mchose.profileHwSyncNoteDesc', '切换板载配置立即写入键盘闪存芯片；槽位自定义名称持久化存储于键盘板载内存，换电脑后依然保留。');
__setPath('mchose.deviceReadyBadge', '硬件在线就绪');
__setPath('mchose.highRateContinueSwitchBtn', '已安装，继续切换 16KHz');
__setPath('mchose.highRateDriverDesktopOnlyToast', '请在桌面客户端中启动驱动安装程序');
__setPath('mchose.highRateDriverLaunchedToast', '已启动 16K USB 3.0 驱动安装程序');
__setPath('mchose.highRateDriverNotFoundToast', '未找到 16k-USB3.0.exe 驱动安装包');
__setPath('mchose.highRateModalDesc', '当前检测到设备尚未处于高回报率增强模式。请先运行内置的 16k-USB3.0.exe 安装驱动并将键盘接入主板 USB 3.0 蓝色接口。');
__setPath('mchose.highRateModalLead', '开启 16KHz 需要 USB 3.0 接口与专用高回报率驱动');
__setPath('mchose.highRateModalTitle', '16KHz 超高回报率 USB 3.0 驱动引导');
__setPath('mchose.highRateReadyBadge', '已就绪');
__setPath('mchose.highRateRunInstallerBtn', '一键启动 16k-USB3.0.exe 安装驱动');
__setPath('mchose.install16kDriverBtn', '安装 16K USB3.0 驱动');
__setPath('mchose.lightStatusOff', '已关闭');
__setPath('mchose.lightingHwDirectHint', '参数实时写入键盘硬件执行 · 点击任意键即可切入单键自定义涂色');
__setPath('mchose.lightingHwStatusMain', '当前硬件灯效');
__setPath('mchose.lightingHwStatusSide', '当前侧翼灯效');
__setPath('mchose.onboardHardwareSlotsBadge', '{count} 槽板载');
__setPath('mchose.onboardSlotShort', '板载槽位 #{slot}');
__setPath('mchose.profileLocalCreatedToast', '已将当前板载参数保存至本地配置库');
__setPath('mchose.profileLocalDeletedToast', '已删除本地方案');
__setPath('mchose.profileLocalImportedToast', '已导入方案至本地配置库');
__setPath('mchose.profileOverrideSlotTip', '导入 JSON 覆盖此板载槽位');
__setPath('mchose.settings16kDriverDesc', '开启 16KHz 超高回报率前，请连接主板 USB 3.0 接口并运行配套驱动安装包（16k-USB3.0.exe）');
__setPath('mchose.settings16kDriverTitle', '16KHz USB 3.0 高回报率驱动工具');
__setPath('mchose.specKeyCountLabel', '物理配列');
__setPath('mchose.writeLocalToSlotDesc', '将本地方案写入所选板载硬件槽位并立即生效：');
__setPath('mchose.writeLocalToSlotTitle', '选择写入目标板载槽位');
__setPath('mchose.writeToBoardBtn', '写入板载');
__setPath('mchose.keyRemappedBadge', '已改键');
__setPath('mchose.hoverKeyGuideTip', '悬停任意键帽可查看单键完整硬件参数');
__setPath('mchose.legendContinuousRt', '连续RT');
__setPath('mchose.defaultSwitchName', '默认选项');
__setPath('mchose.hoverKeyPrefix', '按键');
__setPath('mchose.hoverPillContinuousRt', '连续 RT');
__setPath('mchose.hoverPillRtOn', 'RT 开启');
__setPath('mchose.hoverPillRtOff', 'RT 关闭');
__setPath('mchose.hoverKeyDefaultBadge', '出厂默认');
__setPath('mchose.hoverRowSwitch', '当前轴体');
__setPath('mchose.hoverRowAp', '触发行程 (AP)');
__setPath('mchose.hoverRowRt', '快速触发 (RT)');
__setPath('mchose.hoverRtContinuousLabel', '连续快速触发');
__setPath('mchose.hoverRtEnabledLabel', '已开启');
__setPath('mchose.hoverRtDisabledLabel', '未开启');
__setPath('mchose.hoverRowRtPress', 'RT 按压灵敏度');
__setPath('mchose.hoverRowRtRelease', 'RT 抬起灵敏度');
__setPath('mchose.hoverRowDeadzone', '死区设置 (顶/底)');
__setPath('mchose.hoverDzTopPrefix', '顶');
__setPath('mchose.hoverDzBotPrefix', '底');
__setPath('mchose.hoverRowDebounce', '硬件防抖');
__setPath('mchose.hoverDebounceOn', '已开启');
__setPath('mchose.hoverDebounceOff', '关闭');
__setPath('mchose.hoverRowPollingPrecision', '回报率 / 精度');
__setPath('mchose.hoverPrecisionBerserk', '0.001mm 狂暴精度');
__setPath('mchose.hoverPrecisionStd', '标准精度');
__setPath('mchose.hoverRowLayer', '当前层级');
__setPath('mchose.hoverRowMapped', '当前映射');
__setPath('mchose.hoverRowOriginal', '出厂原键');
__setPath('mchose.connectionAndBatteryLabel', '连接与电量');
__setPath('mchose.specSwitchArchLabel', '轴体类型');
__setPath('mchose.specMechanicalSwitchVal', '机械轴 · 客制化热插拔');
__setPath('mchose.modeBluetooth', '蓝牙无线');
__setPath('mchose.hoverMechKeyBadge', '机械轴键位');
__setPath('mchose.hoverDefaultPrefix', '默认');
__setPath('mchose.hoverRowAdvanced', '高级按键');
__setPath('mchose.hoverAdvancedNone', '无');
__setPath('mchose.hoverRowPollingConn', '回报率 / 连接模式');
__setPath('mchose.specLightingMainAndSide', '全键 RGB 主背光 + 侧灯');
__setPath('mchose.lightZoneSideStrip', '侧面氛围灯带');

// ── 伴随磁吸底座 (MCHOSE MagDock) ──
__setPath('dock.categoryBadge', '磁吸底座');
__setPath('dock.tabLighting', '氛围灯效');
__setPath('dock.tabSettings', '底座设置');
__setPath('dock.lightingModeTitle', '底座氛围灯效');
__setPath('dock.deviceInfoTitle', '底座硬件信息');
__setPath('dock.factoryResetTitle', '恢复出厂设置');
__setPath('dock.factoryResetDesc', '重置底座氛围灯效参数至出厂默认状态');
__setPath('dock.factoryResetConfirmTitle', '确认恢复出厂设置');
__setPath('dock.factoryResetConfirmBody', '此操作会将磁吸底座恢复至出厂默认灯效设置，是否继续？');
__setPath('dock.factoryResetSuccess', '已恢复底座出厂默认设置');
__setPath('dock.ledZoneLabel', '灯珠分区');
__setPath('dock.flowDirection', '灯效流向');
__setPath('dock.directionForward', '顺时针');
__setPath('dock.directionReverse', '逆时针');
__setPath('dock.effectLoop', '循环变色');
__setPath('dock.effectStar', '璀璨星光');
__setPath('dock.effectMusic', '音乐律动');
export default __loc;
