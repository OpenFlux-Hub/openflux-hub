const __loc = {
  common: {
    confirm: 'Confirm',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    success: 'Success',
    warning: 'Warning',
    error: 'Error',
    info: 'Information',
    loading: 'Loading...',
    comingSoon: 'Coming Soon',
    underDevelopment: 'Under Development',
    refresh: 'Refresh',
    copy: 'Copy',
    copied: 'Copied',
    ready: 'Ready',
    connected: 'Connected',
    disconnected: 'Disconnected',
    back: 'Back',
    all: 'All',
    delete: 'Delete',
    reset: 'Reset',
    edit: 'Edit',
    search: 'Search',
    unknown: 'Unknown',
    enabled: 'Enabled',
    disabled: 'Disabled',
    export: 'Export',
    import: 'Import',
    previewDisplay: 'Preview:',
    actuationPoint: 'Travel',
    rapidTrigger: 'Rapid Trigger (RT)',
    deadzone: 'Deadzone',
    selectAll: 'Select All',
    invertSelect: 'Invert',
    selectWASD: 'WASD Stop',
    clearSelect: 'Clear Selection',
    restoreDefault: 'Restore Defaults',
    selected: 'Selected',
    keysSelected: '{count} Keys',
    selectedKey: 'Selected Key',
    selectedEdit: 'Selected for Edit',
    defaultKey: 'Default Key',
    usbConnected: 'USB Connected',
    waitingUsb: 'Waiting for USB Connection',
    pollingRate: 'Polling Rate',
    max: 'Max',
    appNameSuffix: 'OpenFlux Hub',
  },
  nav: {
    home: 'Device Home',
    trigger: 'Trigger',
    deadzone: 'Deadzone',
    switch: 'Switches',
    lighting: 'Lighting',
    keybinds: 'Key Remap',
    performance: 'Performance',
    advanced: 'Advanced',
    macro: 'Macros',
    profile: 'Profiles',
    settings: 'Settings',
    notifications: 'Notifications',
    feedback: 'Feedback',
    updates: 'Updates',
    about: 'About',
  },
  app: {
    hubTitle: 'OpenFlux Hub',
    nearlinkCenter: 'Device Management Center',
    communityGroup: 'Community',
    updateAvailable: 'Update Available',
    themeToggle: 'Toggle Dark/Light Theme',
    globalSettingsTooltip: 'General Settings / Notifications / Updates / About',
    minimize: 'Minimize',
    maximize: 'Maximize Window',
    unmaximize: 'Restore Window',
    close: 'Close Window',
    switchLayout: 'Switch Physical Layout',
    switchPhysicalLayout: 'Switch Physical Layout',
    resetStandardLayout: 'Reset to Standard',
    standardProfilePreset: 'Profile Standard',
    profile1: 'Profile 1',
    profile2: 'Profile 2',
    profile3: 'Profile 3',
    profile4: 'Profile 4',
    deviceHome: 'Device Home',
    switchDevice: 'Switch Device:',
    detectedDevices: 'Detected Devices',
    devicesUnit: '',
    currentTag: 'Active',
    scanAuthorizeNew: '+ Scan / Authorize New Device',
    configGroup: 'CONFIGURATION',
    profileManagement: 'PROFILE MANAGEMENT',
    profileSlots: '4 Onboard Slots',
    profileNum: 'Profile {n}',
    fullKeyCalibBtn: 'Full-Key Calibration',
    snPrefix: 'SN',
    snCopyTitle: 'Click to copy full serial number: {sn}',
    snNotRead: 'SN Not Available',
    snCopySuccess: 'Copied factory SN: {sn}',
    groupCopyTitle: 'Community QQ: 1131310645 (Click to copy & join)',
    groupCopySuccess: 'Community group number copied: {num}',
    switchDeviceTitle: 'View connected devices or add/identify a new device',
    chipInfoTitle: 'View factory hardware specs and chip info',
    pluggedInRate: 'USB 8KHz',
    connectDevice: 'Connect Device',
    rateHz: '{rate}Hz',
  },
  home: {
    myDevices: 'My Devices',
    sparklink: 'OpenFlux Hub',
    subtitleConnected: '{count} device(s) connected',
    subtitleEmpty: 'No device connected, please plug in USB cable',
    scanBtn: 'Scan Devices',
    scanningBtn: 'Scanning...',
    scanBtnTitle: 'Scan and enumerate all connected USB HID devices',
    autoListen: 'Auto-detect Active',
    enterDriver: 'Open Driver',
    connectNow: 'Connect Now',
    connected: 'Connected',
    inactive: 'Inactive',
    addDevice: 'Add Device',
    addDeviceTitle: 'Open Add/Identify Device modal to scan USB HID devices or match from database',
    addDeviceDesc: 'Connect magnetic switch keyboard via USB / Custom PCB / Manual database match',
    emptyTip: 'No authorized devices found · Click "Add Device" to pair your keyboard',
    tipPrefix: 'Notice:',
    tipContent: 'Recommended to run on Windows / macOS operating systems for optimal performance',
    copyright: 'Personal open-source project · Custom peripheral configuration tool',
    authorLinkTitle: 'View developer Kutaze\'s homepage and project repository',
    scanToast: 'Searching for connected peripherals...',
    connectingToast: 'Connecting to {model} ...',
  },
  calibration: {
    title: 'Full Key Hall Calibration',
    selectAxisSku: 'Select Switch Model SKU',
    officialV3Mapping: 'Official V3 Mapping',
    progress: 'Progress:',
    keysUnit: 'keys',
    collapseInstructions: 'Hide Guide',
    expandInstructions: 'Calibration Guide',
    collapseInstructionsTitle: 'Hide calibration instructions',
    expandInstructionsTitle: 'Show calibration instructions',
    hwCalibration: 'HW Calibration',
    restartCalib: 'Restart',
    exitCalib: 'Exit',
    simNotice: 'Simulation mode active. Press keys to preview Hall travel waveforms and 2D cross-section animation. Automatically switches to real HID when plugged in.',
    simReady: 'Sim Ready',
    notesTitle: 'Calibration Instructions',
    notesDesc: 'White keys (with red prompt) are uncalibrated; blue filled keys have previous calibration records; green filled keys are calibrated in this session. Bottom out keys to calibrate.',
    uncalibrated: 'Uncalibrated',
    calibratedSuccess: 'Calibrated',
    statusPending: 'Pending',
    statusPreviouslyCalibrated: 'Calibrated',
    statusCompleted: 'Done',
    legendUncalibrated: 'Uncalibrated',
    legendUncalibratedDesc: 'White key · Red prompt',
    legendCalibrated: 'Calibrated',
    legendCalibratedDesc: 'Blue filled · History record',
    legendCompleted: 'Completed',
    legendCompletedDesc: 'Green filled · Session done',
    totalCalibratedCount: 'Total Calibrated',
    stepsTitle: 'Steps',
    stepsDesc: 'Place keyboard flat on desk without moving. Press keys down completely until they turn green.',
    step1Title: 'Step 1',
    step1Desc: 'Keep Flat',
    step2Title: 'Step 2',
    step2Desc: 'Bottom Out',
    step3Title: 'Step 3',
    step3Desc: 'Turns Green',
    waveformTitle: 'Real-time Travel Waveform Monitor',
    currentKeyLabel: 'Current Key:',
    currentDepthLabel: 'Current Depth:',
    noneKey: 'None',
    realtimeMonitor: 'Real-time Key Monitor',
    pressPrompt: 'Press physical keyboard keys...',
    calibStatusCalibrated: 'Calibrated',
    calibStatusCalibrating: 'Calibrating',
    realtimeDepth: 'Real-time Travel',
    currentHallReading: 'Current Hall ADC',
    hallBaseline: 'Baseline',
    completedKeys: 'Completed Keys',
    overallProgress: 'Full-Key Progress',
    markAllCalibrated: 'Mark All Calibrated',
    markAllTooltip: 'Quickly mark all keys as successfully calibrated',
    maxTravelPrefix: 'Max',
  },
  settings: {
    title: 'Global Settings',
    general: 'General',
    notifications: 'Notifications',
    feedback: 'Feedback',
    updates: 'Updates',
    about: 'About',
    
    // General
    startup: 'Startup',
    autoLaunch: 'Start with Windows',
    launchMinimizeToTray: 'Start minimized to system tray',
    whenClose: 'When Closing Window',
    exitApp: 'Exit application',
    minimizeToTray: 'Minimize to tray, keep running in background',
    autoUpdate: 'Home Update Notice',
    autoUpdateDesc: 'Check lightweight version manifest on startup and show a top-bar update badge without downloading installers in the background',
    showHomeUpdateNotice: 'Show Update Badge on Home Bar',
    showHomeUpdateNoticeDesc: 'Display an update indicator in the top bar; turning this off only hides the home badge without stopping background prep or manual checks',
    bgReadyBadge: 'Update Ready',
    bgDownloadingBadge: 'Downloading',
    goInstallReadyUpdate: 'Go to Updates to Install Now',
    installReadyAppUpdate: 'Install Now (Pre-downloaded)',
    launchingReadyUpdate: 'Update package is ready in cache, launching installer...',
    toastShowHomeUpdateNoticeOn: 'Home update notification badge enabled',
    toastShowHomeUpdateNoticeOff: 'Home update notification badge hidden (you can still check in Settings)',
    viewHistory: 'Changelog / Release History',
    language: 'Language',
    languageDesc: 'Switch interface language / 语言切换',
    uiScale: 'UI Scaling',
    uiScaleDesc: 'Adjust font size and layout proportions',
    scaleDefault: 'Default (100%)',
    scale110: 'Enlarged (110%)',
    scale125: 'High DPI (125%)',
    keyTest: 'Key Tester',
    keyTestDesc: 'Test keyboard key response and stroke actuation curves in real time',
    startTest: 'Launch Test',
    backToHome: 'Back to Home',
    globalParams: 'Global System Settings',
    generalTitle: 'General Settings',
    
    // Notifications
    notificationsTitle: 'Notifications',
    notificationsSubtitle: 'Built-in focusless Liquid Glass HUD · Instant stacking · Never disrupts fullscreen games',
    previewToastBtn: 'Test Toast Stack',
    previewOsdBtn: 'Test Lock OSD',
    notifyPreviewProfileBody: 'Switched to [Onboard Profile {index}]',
    launchMinimizeToTrayDesc: 'Automatically hide to the system tray on startup without popping up the main window',
    notifyFullscreenGuard: 'Fullscreen Game Safe-Avoidance',
    notifyFullscreenShieldBadge: '4:3 FSE Safe',
    notifyFullscreenGuardDesc: 'Always suppresses overlays during DirectX Exclusive Fullscreen or 4:3 non-native resolution switches so games are never minimized back to 16:9 desktop. Borderless windows use click-through focusless HUD or can be muted completely.',
    notifyFullscreenModeExclusive: 'Smart Guard (Mute Exclusive / 4:3)',
    notifyFullscreenModeAll: 'Mute All Fullscreen Apps',
    toastFullscreenExclusiveOnly: 'Switched to Smart Guard (Exclusive & 4:3 protection)',
    toastFullscreenMuteAll: 'Switched to Mute All Fullscreen Apps',
    notifyManualProfile: 'Manual profile switch notification',
    notifyManualProfileDesc: 'Supported on SparkLink magnetic keyboards',
    notifyAutoProfile: 'Automatic profile switch notification',
    notifyAutoProfileDesc: 'Effective when auto profile switching is enabled',
    notifyLockKeys: 'Lock keys toggle notification',
    notifyLockKeysDesc: 'Instant focusless pill OSD at screen bottom for Caps / Num / Scroll Lock',
    notifyLowBattery: 'Low battery notification',
    notifyLowBatteryDesc: 'Alert when battery level falls below 10%',
    notifyDisabledTip: 'This feature is undergoing firmware driver integration and will be available soon',
    notifyLowBatteryLockedTip: 'Battery level telemetry is not ready yet; low battery notifications are not open yet',
    notifyManualDesktopTitle: 'Manual Profile Switch',
    notifyManualDesktopBody: 'Switched to [{slot}]',
    toastNotifyManualOn: 'Manual profile switch notifications enabled',
    toastNotifyManualOff: 'Manual profile switch notifications disabled',
    toastNotifyAutoOn: 'Auto profile switch notifications enabled',
    toastNotifyAutoOff: 'Auto profile switch notifications disabled',
    toastNotifyLockKeysOn: 'Lock key toggle notifications enabled (Caps / Num / Scroll Lock)',
    toastNotifyLockKeysOff: 'Lock key toggle notifications disabled',
    notifyAutoNeedMasterHint: 'Auto-switch is currently off. Enable it to apply app rules and show switch notifications.',
    notifyGoToAutoSwitch: 'Go to Auto-Switch →',
    notifyLockKeyStateOn: '{key} On',
    notifyLockKeyStateOff: '{key} Off',
    
    // Updates
    updateCenterTitle: 'Software & Database Updates',
    updateCenterSubtitle: 'Dual-channel cloud updates: Peripheral database hot-reload & client installer upgrades',
    clientPrefix: 'Client App: ',
    libPrefix: 'Device Database: ',
    betaChannelTag: 'Beta Channel',
    checkBothBtn: 'Check All Updates',
    checkingBothBtn: 'Checking updates...',
    updateDesc: 'Supports instant database hot-reload and full app upgrades. New keyboard and switch adaptation profiles take effect immediately without reinstalling the 100MB app.',
    updateDbTitle: 'Update Database',
    diffChannel: 'Hot-Reload Channel',
    dbDesc: 'Contains key mappings, physical LED topologies, factory calibration, and high-precision magnetic switch profile database.',
    currentLibVersion: 'Current Database Version',
    supportedHardware: 'Supported Hardware Profiles',
    supportedAxes: 'Supported Switch Profiles',
    keyboardsUnit: 'Keyboards',
    axesUnit: 'Switches',
    dbUpToDate: 'Database is up to date!',
    checkDbBtn: 'Check & Update Database',
    pullingDb: 'Pulling database...',
    offlineImportBtn: 'Import Offline Database (.spkdb)',
    updateAppTitle: 'Update Software',
    fullInstallerChannel: 'Full Installer Channel',
    appDesc: 'Contains Electron client core processes, USB/NearLink low-level HID stack, and frontend UI.',
    currentAppVersion: 'Current Client Version',
    releaseChannel: 'Release Channel',
    stableRelease: 'Official Stable',
    betaChannelActive: 'Beta Release (Active)',
    betaChannelPending: 'Beta Channel (Pending)',
    backToRelease: 'Switch to Stable Release',
    giteeConnected: 'Connected to official CNB / GitHub release channel. Click below to check.',
    giteeBetaConnected: 'Connected to official CNB / GitHub beta channel. Click below to check.',
    checkAppBtn: 'Check & Update Client',
    checkBetaAppBtn: 'Check & Update Beta Client',
    queryingVersion: 'Querying version...',
    openGiteeReleases: 'Open Gitee Releases Page',
    appUpToDate: 'Driver client is up to date',
    newDbFound: 'New Database Available',
    applyDbUpdate: 'Update Database Now',
    newAppFound: 'New Client App Available',
    installAppUpdate: 'Install Update Now',
    browserDownload: 'Download via Browser',
    dbSectionTitle: 'Device Database (Hot-update Channel)',
    appSectionTitle: 'Driver Client Application (Release Channel)',
    applyDbBtn: 'Apply Hot-update',
    installAppBtn: 'Install Update Now',
    browserDownloadBtn: 'Download via Browser',
    openCnbReleases: 'Open Releases Page (CNB)',
    openReleasesBtn: 'Open Releases Page (GitHub)',
    offlineImport: 'Import Offline Database Package',
    
    // Feedback
    feedbackTitle: 'Driver Feedback & Suggestions',
    githubHosted: 'GitHub Issues',
    githubCenter: 'GitHub Issues Feedback Center',
    recommendedChannel: 'Recommended',
    githubDesc: 'This driver is an open-source project. All bug tracking, feature proposals, and hardware adaptations are openly managed via GitHub Issues.',
    submitIssueBtn: 'Submit New Issue (New Issue)',
    viewIssuesProgress: 'View All Issues Progress',
    authorBadge: 'Author',
    authorBio: 'Indie Open-Source Developer · Community: 1131310645',
    joinGroupBtn: 'Join QQ Group',
    openSourceRepo: 'GitHub Repo',
    quickDraft: 'Draft Feedback Content',
    quickDraftTip: 'Clicking submit will carry this content directly to the GitHub Issue template',
    draftPlaceholder: 'Briefly describe your issue, layout problem, or feature request here. Clicking submit will automatically prefill your GitHub issue...',
    firmwareNote: 'Note: Keyboard hardware firmwares are maintained by their respective manufacturers. This feedback channel is for the driver client itself.',
    submitToGitHub: 'Submit to GitHub Issues',
    feedbackDesc: 'Experiencing connection issues or have feature suggestions? Feel free to submit them to the developer',
    feedbackPlaceholder: 'Please describe the issue, reproduction steps, or requested feature in detail...',
    submitFeedback: 'Submit to GitHub Issues',
    
    // About
    aboutTitle: 'About OpenFlux Hub',
    aboutSlogan: 'Open-Source Hub for Magnetic Keyboards & Esports Peripherals',
    aboutAppDesc: 'OpenFlux Hub is a third-party open-source driver and configuration tool for custom peripherals. Focused on ultra-high polling rate esports magnetic switches, RT rapid trigger, and clean interaction.',
    openSourceHome: 'GitHub Home',
    sdkSpecs: 'SparkLink SDK Docs',
    sponsorSupport: 'Sponsor & Support',
    deviceFirmware: 'Device Firmware',
    connectedFirmware: 'Connected (Standard Firmware)',
    unconnectedDevice: 'Device Not Connected',
    openSourceLicense: 'Open-Source License',
    mitFree: 'MIT License (Open Source)',
    osLabel: 'Operating System',
    supportedScheme: 'Supported Ecosystem',
    nearlinkEco: 'Custom & Wireless Peripheral Ecosystem',
    checkUpdateCard: 'Check Updates',
    getLatestLog: 'Get latest client releases and changelogs',
    currentRunningVer: 'Current Version',
    latestCloudVer: 'Latest Cloud Version',
    buildCode: 'Build: ',
    portableBuild: 'Portable Build',
    betaExperience: 'Preview Channel',
    versionChangelog: 'Release Changelog',
    betaChangelog: 'Beta Release Changelog',
    latestTag: '(Latest)',
    releaseDate: 'Release Date: ',
    goToUpdateCenter: 'Go to Software & Database Updates',
    locateCurrentLog: 'Jump to Current Log',
    openReleasePage: 'Open Releases',
    acknowledgments: 'Acknowledgments',
    coreAuthor: 'Core Creator',
    sdkTechSupport: 'SparkLink SDK Interface Support',
    acknowledgmentsDesc: 'Special thanks to the open-source community and SparkLink technical ecosystem for peripheral SDK interface specifications and protocol support.',
    codeContributors: 'Core Contributors',
    sponsorsList: 'Sponsors & Backers',
    sponsorsComingSoon: 'Channel in preparation',
    sponsorsNotice: 'Sponsorship channels are being configured. Sponsor acknowledgments will be listed here.\nHeartfelt thanks to every geek and player supporting the OpenFlux Hub project!',
    devAndContact: 'Developer & Contact',
    officialWebsite: 'Official Website',
    contactEmail: 'Contact Email',
    faqTitle: 'Frequently Asked Questions',
    openSourceNotice: 'Open-Source Notice',
    mitSelf: 'OpenFlux Hub itself is licensed under MIT',
    totalComponents: '48 Components Total',
    author: 'Author',
    license: 'License & Acknowledgements',
    
    // Logs & Diagnostics
    logsTitle: 'Runtime Logs & Diagnostics',
    logsDesc: 'Automatically logs software runtime events and errors for troubleshooting',
    copyDiagBtn: 'Copy Diagnostics',
    openLogsBtn: 'Open Logs Folder',
    copyDiagSuccess: 'Diagnostic report copied to clipboard!',
    updatesTitle: 'Software & Database Updates',
    updatesSubtitle: 'Dual-channel cloud check: hot-reload database & full client upgrade',
    driverClient: 'Driver Client: ',
    deviceLib: 'Device Database: ',
    unitsCount: ' items',
    ready: 'Ready',
    viewReleaseDetails: 'View Details on Releases Page',
    downloadOfficialInstaller: 'Download Official Release Installer',
    downloadingPkg: 'Downloading installer...',
    copyDiagTooltip: 'Extract and copy system environment and recent error logs',
    openLogsTooltip: 'Open log folder in File Explorer',
    techSupportBadge: 'Interface Support',
    authorTitle: 'OpenFlux Hub Independent Core Creator',
    openSourceRepoGithub: 'Open-Source Repo (GitHub)',
    nearlinkSdkDoc: 'SparkLink Standard SDK Documentation',
    bilibili: 'Bilibili Space',
    douyin: 'Douyin / TikTok',
    betaRelease: 'Beta Preview',
    allAxesWarningTitle: 'Full Switch Library Warning',
    allAxesWarningContent: 'Switch specs may not fully match this PCB. Use caution. Do NOT force high magnetic flux switches on unadapted PCBs.',
  },
  faq: {
    q1: 'Why does it sometimes not reconnect automatically after switching polling rates?',
    a1: 'When switching polling rates (8KHz / 4KHz / 1KHz) or hot-plugging, the MCU automatically resets its PHY physical layer. The driver features an auto-handshake watchdog thread. If Windows encounters a transient USB sleep state, replug the cable or click "Rediscover" on the home page.',
    q2: 'Which devices and peripherals are supported?',
    a2: 'OpenFlux Hub uses a modular extension architecture supporting magnetic keyboards, gaming mice, and peripheral docks whose open protocols or community extension packages are installed (covering common 60% / 64 / 68 / 75% / 87 / 98 / 104 layouts). Additional devices can be added on demand via Settings -> Extensions.',
    q3: 'What should I do if the software does not detect my keyboard?',
    a3: '① Physical Connection Check: Ensure the cable or NearLink dongle is securely plugged in, the mode switch is set correctly, and the battery is charged. Try replugging the USB or clicking "Rediscover".\n\n② Ecosystem Verification: This driver focuses exclusively on NearLink low-latency esports devices; standard non-NearLink keyboards are not supported.\n\n③ New Hardware Sync: If your keyboard is NearLink but unrecognized, it might be a new batch or model whose profiles have not yet been synced to the database.\n\n④ Fast Adaptation Channel: Join our community and use the dedicated "Hardware Probe Tool" to capture your keyboard\'s HID descriptor and VID/PID. The dev team will promptly roll out hot-reload updates!',
    q4: 'Do all-key degaussing calibration and RT (Rapid Trigger) settings persist onboard?',
    a4: 'Yes. Once calibration and travel settings are saved, the deadzones, trigger points, and RT parameters are written directly to the keyboard onboard Flash chip. Even if you exit the software or switch computers, your settings remain active.',
  },
  about: {
    groupFramework: 'Application Framework & Runtime',
    groupUI: 'UI & Frontend Libraries',
    groupComm: 'Device Communication & System Integration',
    groupFont: 'Fonts & Typography Assets',
    licenseSummary: 'OpenFlux Hub is open-sourced under the MIT License. The release package includes the following open-source components distributed under their respective licenses; full texts and notices can be viewed in their repositories.',
    trademarkNotice: 'This project is independently developed by individuals and the open-source community for technical learning and research based solely on public protocols and documentation. It has no affiliation, partnership, or authorization from any peripheral manufacturer or official driver brand. All trademarks, hardware devices, and firmwares remain the property of their respective owners.',
    viewSourceCode: 'View Project Source (GitHub)',
  },
  betaModal: {
    btnSwitchBeta: 'Switch to Beta Channel',
    warningTitle: 'Important Notice: Switch to Beta Channel',
    warningSub: 'Please read the following risks carefully before switching',
    risk1Title: 'Beta development releases do not guarantee stability',
    risk1Desc: 'Beta versions contain experimental features and firmware sync protocols that may contain uncaught bugs, software crashes, configuration resets, or cause abnormal device behavior. If you prioritize daily stability, please do not update to this version; Beta risks are borne solely by the user, and developers are not liable for software failure or hardware damage.',
    risk2Title: 'In-app downgrading to Release is not supported',
    risk2Desc: 'Once switched to Beta, you will continue receiving subsequent Beta updates. Direct one-click rollback to Release is not available inside the app.',
    risk3Title: 'How to return to Release version',
    risk3Desc: 'To switch back to the stable Release version, completely uninstall the current driver and download the Release installer from the official website or GitHub Releases.',
    agreeDisclaimer: 'I have read the test notice above and agree to bear the potential risks of the Beta version.',
    cancelBtn: 'Stay on Stable Release',
    confirmBtn: 'I Understand, Switch to Beta',
    betaChannelActive: 'Currently on Beta Channel',
    betaChannelActiveDesc: 'You are receiving Beta testing updates. To return to the Release version, please uninstall and reinstall the stable package.',
    howToExitBtn: 'How to exit Beta?',
    betaTipTitle: 'How to return to Release version?',
    betaTipDesc: 'Because Beta configurations and driver protocols move forward, direct in-app downgrades are disallowed. To return to Release, simply uninstall the app, then download and install the official Release installer.',
    gotIt: 'Got It',
  },
  disclaimerModal: {
    stableTitle: 'Welcome: Important Notices & Disclaimer Before Use',
    stableSubtitle: 'First run of current version. Please review the following terms before proceeding.',
    stableItem1Title: 'Independent Development & Non-Official Statement',
    stableItem1Desc: 'This project is independently developed by individuals and the open-source community based on public protocols and documentation, with no affiliation, partnership, or authorization from any peripheral manufacturer or official driver brand. It only supports peripherals with adapted protocols or installed community extension packages.',
    stableItem2Title: 'Parameter Adjustment & Operation Guidelines',
    stableItem2Desc: 'When altering advanced keys, stroke sensitivity, or running firmware operations, keep cable connection steady. Do not disconnect or force close during synchronization.',
    stableItem3Title: 'Disclaimer of Warranties',
    stableItem3Desc: 'This software does not provide any warranty of absolute stability. Use is strictly voluntary; developers bear no liability for profile loss or hardware damage.',
    stableAgree: 'I have read the notices above, understand the risks, and agree to the disclaimer (developers bear no liability for hardware damage).',
    btnStableAccept: 'Agree & Continue',

    betaTitle: 'Important Warning: Welcome to Beta Bleeding-Edge Build',
    betaSubtitle: 'This build contains bleeding-edge changes. Please read risks and disclaimers carefully before use.',
    betaItem1Title: 'Independent Development & Non-Official Statement',
    betaItem1Desc: 'This project is independently developed by individuals and the open-source community based on public protocols and documentation, with no affiliation, partnership, or authorization from any peripheral manufacturer or official driver brand. Beta versions contain experimental features and aggressive revisions that may harbor uncaught bugs, crashes, or profile resets.',
    betaItem1Strong: 'If you prioritize daily stability, please do not use or update to Beta versions.',
    betaItem2Title: 'Low-level Protocol & Hardware Risk',
    betaItem2Desc1: 'Beta builds feature experimental low-level protocols which in rare conditions',
    betaItem2Strong: 'may cause software exceptions or abnormal hardware behavior (disconnects, missed triggers, parameter glitches)',
    betaItem2Desc2: ', and are not recommended for tournament or critical work scenarios.',
    betaItem3Title: 'Disclaimer & Downgrade Instructions',
    betaItem3Desc: 'Beta channel only receives progressive Beta updates and cannot directly downgrade within the app (to revert, uninstall completely and run the official Release installer).',
    betaItem3Strong: 'This software does not provide any warranty of absolute stability. Proceeding confirms voluntary assumption of all testing risks; developers are not liable for any software failure or hardware damage.',
    betaAgree: 'I understand the risks of Beta bleeding-edge builds, and acknowledge developers bear no liability for software or hardware failure.',
    btnBetaAccept: 'Risks Acknowledged, Agree & Continue',

    btnDecline: 'Decline & Quit Application',
    declineTip: 'Decline disclaimer and exit application immediately',
  },
  device: {
    scanPrompt: 'Please connect the NearLink wireless dongle or USB cable',
    connecting: 'Establishing high-speed handshake with SparkLink device...',
    connectedMsg: 'Handshake successful, onboard profiles synchronized',
    noDevice: 'No SparkLink keyboard detected',
    clickToScan: 'Click to scan and connect',
    pollingRate: 'Polling Rate',
    travel: 'Travel',
    deadzone: 'Deadzone',
    rapidTrigger: 'Rapid Trigger (RT)',
    furyMode: 'High Performance Mode',
    profileName: 'Active Profile',
  },
  trigger: {
    title: 'Actuation & Rapid Trigger Settings',
    modeTriggerRT: 'Actuation Point & Rapid Trigger (RT)',
    modeDeadzone: 'Top/Bottom Deadzone & Debounce',
    modeSwitches: '3D Magnetic Switch Assignment',
    currentMode: 'Current Mode',
    setAp: 'Set Actuation Point (AP)',
    setApDesc: 'Set physical actuation point for selected keys',
    selectSwitch: 'Switch:',
    restoreRecommended: 'Recommended',
    calibrate: 'Calibrate',
    travelRange: 'Travel Range',
    unselectedKeyPreviewTip: 'No key selected (drag to preview, applies on selection)',
    restoreRecommendedVal: 'Reset to Recommended ({val}mm)',
    rtDynamicReset: 'Rapid Trigger (RT) Dynamic Reset',
    pressSensitivity: 'Press Sensitivity (Actuation)',
    releaseSensitivity: 'Release Sensitivity (Reset)',
    continuousRt: 'Continuous Rapid Trigger',
    continuousRtDesc: 'Allows continuous rapid triggering within RT travel',
    continuousRtBadge: 'Firmware ≥ 0.04',
    rtReadyUnselected: 'Rapid Trigger (RT) Ready (No key selected)',
    rtEnabledForKeys: 'Rapid Trigger (RT) Active ({count} keys)',
    rtDisabled: 'Rapid Trigger (RT) Disabled',
    continuousRtOn: 'Continuous RT Enabled',
    continuousRtOff: 'Continuous RT Disabled',
    advancedSettings: 'Advanced Settings',
    advancedSettingsDesc: 'Customize deadzone & sensitivity precision',
    deadzoneSetting: 'Deadzone Settings',
    settingBtn: 'Settings',
    furyModeTitle: 'High Performance Mode',
    furyModeDesc: 'Enables 0.001mm extreme sensitivity tuning. Recalibration recommended after switch replacement',
    rtPressPrecision: 'RT Press Precision',
    rtReleasePrecision: 'RT Release Precision',
    unlockExtremeHint: 'Enable High Performance Mode to unlock',
    antiGhostSwitch: 'Anti-Ghosting Optimization',
    antiGhostTooltip: 'Turning off this optimization under extreme sensitivity may cause key self-triggering (ghosting). Please turn off with caution; it resets to enabled after power loss.',
    advancedReady: 'Advanced Params & Precision Ready',
    standardSampling: 'Standard Sampling',
    furyActive: 'High Performance Mode Active',
    furyOnToast: 'High Performance Mode Enabled (0.001mm unlocked)',
    furyOffToast: 'High Performance Mode Disabled',
    pressAnyKeyTip: 'Press any key on physical keyboard to view real-time travel response.',
  },
  deadzoneTab: {
    initialTitle: 'Initial Deadzone (Top Deadzone)',
    initialDesc: 'Dead travel when key returns to highest point, preventing accidental triggers from resting fingers.',
    topZeroWarning: 'Top deadzone at 0 may cause accidental actuation. Set with caution.',
    bottomTitle: 'Bottom Deadzone',
    bottomDesc: 'Buffer deadzone when slamming key to bottom, preventing bounce-back jitter on bottom-out.',
    bottomZeroWarning: 'Bottom deadzone at 0 may drop input strokes. Set with caution.',
    quickPreset: 'Presets',
    extremePreset: 'Extreme 0.00mm',
    recommendedPreset: 'Rec. {val}mm',
    extremeModeTitle: 'Extreme Mode (Unlock 0.00mm)',
    extremeModeDesc: 'Unlocks 0.00mm zero deadzone option for instant response with zero latency.',
    filterTitle: 'Hardware Debounce Filter',
    filterDesc: 'MCU digital Kalman filter to suppress desk vibration and temperature drift.',
    extremeStatusLabel: 'Extreme Deadzone:',
    unlockedZero: 'Zero Deadzone Unlocked',
    standardSafe: 'Standard Safe Deadzone',
    driftSuppressionLabel: 'Drift Suppression:',
    realtimeActive: 'Real-time Active',
    syncedRealtime: 'Deadzone parameters synced in real time',
  },
  lighting: {
    title: 'Lighting Settings',
    mainBacklightRgb: 'Main Backlight · Per-Key RGB',
    underglow: 'Underglow Accent',
    independentRgb: 'Per-Key RGB',
    mainKeyboard: 'Main Keyboard',
    accentLight1: 'Accent Light 1',
    spacebar5Leds: 'Spacebar 5-LED Independent',
    paintAll: 'Paint All Keys',
    clearPaint: 'Clear Paint',
    singleColorFineTune: 'Solid Color / Paint Tuning',
    clearCustomLight: 'Clear Custom Lighting',
    lightingMode: 'Lighting Effect',
    brightness: 'Brightness',
    speed: 'Speed',
    flowDirection: 'Direction',
    fixedStatic: 'Static (No Direction)',
    flowForward: 'Forward',
    flowBackward: 'Backward',
    colorPalette: 'Color Palette (Rainbow):',
    resetPreset: 'Reset Preset',
    fullColorFlow: 'Full Color Flow',
    syncedRealtime: 'Lighting parameters synced in real time',
    upperLamp: 'North-Facing',
    lowerLamp: 'South-Facing',
    rgbEngineBadge: 'NearLink Dual-Mode High-Speed RGB Engine',
    rainbowFlowBadge: 'Rainbow Stream Mode',
    effectsStripOnly: 'Lighting Effects (4 Strip Modes)',
    stripProtocol: 'ARGB Diffuse Hardware Control Protocol',
    fullSpectrumStatic: 'Full-Spectrum Static',
    rainbowFlow: 'Rainbow Stream Flow',
    singleColorStatic: 'Single Color Static',
    pureDynamicFlow: 'Solid Dynamic Stream',
    singleDynamicMode: 'Single Color Dynamic',
    speedAndBrightness: 'Speed & Brightness',
    switchLabel: 'Power:',
    stripBrightness: 'Lightstrip Brightness',
    stripSpeed: 'Lightstrip Speed',
    rotationDirection: 'Rotation Direction',
    clockwise: 'Clockwise',
    counterClockwise: 'Counter-Clockwise',
    underglowColor: 'Underglow Color',
    effectColor: 'Lighting Color',
    fineTuningLeft: 'Tuning on Left',
    fullSpectrum: 'Full Spectrum',
    pureDynamic: 'Solid Dynamic',
    stripSyncedRealtime: 'Strip lighting synced in real time',
    tipLighting: 'Tip: Left-click to change key LED color, right-click to clear custom color.',
    tipStrip: 'Tip: Left-click LEDs to paint colors, right-click to clear. Adjust lightstrip effects, speed, brightness and direction below.',
    indivRgbSingleKey: 'Per-Key Independent RGB',
    effects: {
      L1: 'Constant',
      L2: 'Drifting Wave',
      L3: 'Ebb & Flow',
      L4: 'Clear Ripple',
      L5: 'Spinning Storm',
      L6: 'Lucky Rainbow',
      L7: 'Colorful Vortex',
      L8: 'Shining Rainbow',
      L9: 'Sparkling Glow',
      L10: 'Moving Pane',
      L11: 'Flowing Clouds',
      L12: 'Sine Wave',
      L13: 'Colorful Mosaic',
      L14: 'Blooming Flowers',
      L15: 'Pouring Rain',
      L16: 'Shape Shifting',
      L17: 'Snowy Trail',
      L18: 'Plum Blossom',
      L19: 'Laser Beam',
      L20: 'Water Ripples',
    },
  },
  keyRemap: {
    title: 'Key Remapping',
    tipKeybinds: 'Tip: Select a key above, then click a replacement key below to remap; right-click to restore.',
    mappedKey: 'Remapped Key',
    dragOrClickTip: 'Drag or click a key below to instantly replace the selected target key above',
    noKeySelectedTip: 'Tip: No key selected above yet',
    dualSystemTip: 'Supports Windows & macOS dual system switching (Cmd ⌘ / Option ⌥)',
    syncedToHardware: 'Key mappings written to hardware in real time',
    searchKeyPlaceholder: 'Search keys or functions...',
    modifierKeys: 'Modifiers',
    triggerKey: 'Trigger Key',
    apply: 'Apply',
    restoreDefaultsToast: 'Restored [{layer}] to factory default keybindings',
    categories: {
      basic: 'Basic',
      special: 'Special',
      media: 'Media',
      lighting: 'Lighting',
      control: 'Control',
      combination: 'Combos',
      mouse: 'Mouse',
      macro: 'Macros',
    },
  },
  macro: {
    title: 'Shortcuts & Macro Editor',
    readFromBoard: 'Read Onboard Macros',
    reading: 'Reading...',
    chipReady: 'Onboard Chip Ready',
    localStaging: 'Local Cache',
    onboardSynced: 'Onboard Synced',
    actionsUnit: 'Actions',
    macroList: 'Macro List',
    groupsCount: '{count} Sets Total',
    macroRemark: 'Macro Note / Alias',
    unrecorded: 'Unrecorded',
    recorded: 'Recorded',
    remarkPlaceholder: 'Enter note (e.g. Counter-Strafe)',
    associateInKeys: 'Can be assigned in Key Remapping',
    slotHex: 'Slot: {hex}',
    macroSettings: 'Macro Settings',
    modesCount: '6 Modes',
    clickExecuteRepeat: 'Click to run, repeat',
    timesNoClickValid: 'time(s); clicks during run ignored',
    flashing: 'Flashing...',
    modes: {
      mode1: 'Click to execute, repeat {n} time(s); clicks during execution ignored',
      mode2: 'Click to execute, repeat -; click again to re-execute',
      mode3: 'Click to execute, repeat -; click again to stop immediately',
      mode4: 'Click to execute, repeat -; click again to stop after current cycle',
      mode5: 'Hold to execute continuously; release to stop immediately',
      mode6: 'Hold to execute continuously; release to stop after current cycle',
    },
    repeatTimes: 'times',
    recordingTitle: 'Action Recording',
    startRecord: 'Record',
    stopRecord: 'Stop',
    clear: 'Clear',
    save: 'Save',
    defaultDelay: 'Default Delay',
    recordTip: 'Click Record to capture keystrokes, and remember to save when done',
    noRecordedActions: 'No recorded actions yet',
    addKeyboardKey: 'Add Key Action',
    keyDown: 'Down',
    keyUp: 'Up',
    delay: 'Delay',
  },
  deviceSettings: {
    firmwareUpgrade: 'Keyboard Firmware Update',
    mcuFirmware: 'MCU Firmware: {ver}',
    securityNoticeTitle: 'Firmware Source & Security Notice',
    securityNoticeDesc: 'Firmware is maintained and digitally signed by brand OEMs and NearLink official teams. This open-source driver only provides verification and downloads via official cloud channels (api.sparklinkplayjoy.com). Do not flash untrusted binaries.',
    tipTitle: 'Recommendation: ',
    tipDesc: 'We recommend checking the official manufacturer website or support center for updates to ensure optimal stability and tailored tuning.',
    modelLabel: 'Model:',
    mcuIdLabel: 'Board ID:',
    pcbVerLabel: 'PCB Version:',
    vidPidLabel: 'VID:PID:',
    checkOfficialFw: 'Check Official Firmware',
    checkingFw: 'Checking Official Firmware...',
    oemSupportCenter: 'OEM Official Support Centers:',
    flashWarningTitle: 'Flashing Safety Warning: ',
    flashWarningDesc: 'Flashing takes 1-2 minutes. Keep USB connected securely and do not unplug or power off during flashing to avoid damaging Bootloader.',
    maintenanceTitle: 'Device Maintenance & Emergency Reset',
    emergencyResetTitle: 'Key Input Emergency Recovery (Unlock Calibration / Reset Travel)',
    emergencyResetDesc: 'If typing stops responding or locked in error, click here to release lock and restore travel (0.40mm)',
    emergencyResetBtn: 'Emergency Recovery',
    emergencyRecovering: 'Recovering in progress...',
    factoryResetTitle: 'Factory Reset',
    factoryResetDesc: 'Erase onboard Flash and reset all performance & key mappings to factory defaults',
    factoryResetBtn: 'Reset to Defaults',
    restoring: 'Resetting in progress...',
    softRestartTitle: 'Soft Reboot Keyboard MCU',
    softRestartDesc: 'Soft reset MCU chip and re-enumerate USB device',
    softRestartBtn: 'Reboot Now',
    restarting: 'Rebooting in progress...',
    rescueTitle: 'Reload Factory Calibration (Unbrick)',
    rescueDesc: 'Force reload Hall effect baseline from ROM backup to fix unresponsive typing',
    rescueBtn: 'Unbrick Now',
    rescuing: 'Reloading calibration...',
    rescueSuccessTitle: 'Unbrick Command Executed Successfully',
    rescueSuccessSub: 'Factory calibration data successfully restored from hardware backup ROM',
    rescueModalPoint1: 'Magnetic switch calibration baselines have been fully reset to factory defaults.',
    rescueModalPoint2: 'Key input will fully recover once the MCU cold restarts.',
    rescueModalPowerCycleTitle: 'Important: You must physically replug the USB cable!',
    rescueModalPowerCycleDesc: 'Cold restart requires complete power discharge. Please unplug the keyboard USB cable, wait 5 seconds (let onboard capacitors fully drain), and plug it back in to completely restore typing.',
    rescueModalClose: 'I Have Replugged, Test Typing Now',
    notConnectedRescue: 'Keyboard not connected! Please connect the keyboard via USB cable first.',
    rescueSuccessToast: 'Rescue command executed! Please unplug USB, wait 5 seconds, and replug.',
    rescueFailToast: 'Failed to reload calibration. You can also hold physical Fn + Space for 3 seconds.',
    deviceHardwareParams: 'Hardware Specifications & Serial Number',
    copySn: 'Copy SN',
    snCopied: 'Copied',
    snLabel: 'Hardware SN:',
    mcuVerLabel: 'MCU Firmware Version:',
    pcbHardwareVer: 'PCB Hardware Version:',
    hardwareBoardId: 'Hardware Board ID:',
    layoutSpecLabel: 'Layout Specs:',
    commInterfaceLabel: 'Connection:',
    usbSpeedWired: 'USB Ultra-Fast Wired',
    pollingRateMaxLabel: 'Max Polling Rate:',
    driverVersion: 'Driver Version: {ver} (Open Source)',
    softwareAndDbUpdate: 'Software & DB Updates',
  },
  switches: {
    title: 'Magnetic Switch Database & Hybrid Layout',
    brandSelection: 'Switch Brands',
    searchPlaceholder: 'Search switch name, brand, or travel specs...',
    browseAllDbBtn: 'Browse All Switches in Database',
    closeAllDbBtn: 'Back to Dedicated Switch Library',
    dedicatedTag: 'Dedicated',
    dedicatedSupportTitle: 'Dedicated Profile (Factory Validated)',
    fullLibraryBrowsingTitle: 'Full Switch Library (Unbound)',
    noDedicatedFound: 'No Dedicated Switch Profile Found',
    noDedicatedDesc: 'This keyboard is not bound to a dedicated switch library in the database. Showing universal library for reference.',
    probeTip: 'Hall sensor designs vary across PCBs. We recommend using verified switches or using the calibration probe to extract PCB profiles.',
    authDbTitle: 'Official Verified Switch Library',
    authDbDesc: 'Switch library verified with authentic factory parameters (unapproved/experimental switches filtered).',
    currentModelLabel: 'Current Model:',
    factoryDefaultLabel: 'Factory Default:',
    switchesCount: '{count} switches total',
    noMatchesFound: 'No matching switches found in this category',
    noMatchesDesc: 'No switches matching "{query}" found in current category',
    viewAllMatches: 'View all matches in library ({count})',
    unlockSearchPrompt: 'Unlock [Browse Full Library] to search all 220+ switches →',
    unlockedFullBadge: 'Full Library Unlocked (Click to Lock)',
    currentSwitchLabel: 'Current Switch:',
    syncedHardware: 'Switch profile synced to hardware',
    riskModalTitle: 'Cross-Model Switch Library Risk Warning',
    riskModalSubtitle: 'This keyboard is factory-calibrated for dedicated switches ({count} models)',
    fullDbWarning: 'PCB Hall sensor & firmware may not match: Full database switch profiles contain travel specs that may not be calibrated for this keyboard MCU and sensors.',
    fluxWarning: 'High-flux switch warning: High magnetic flux switches on unadapted PCB hall sensors may cause magnetic saturation, disconnected strokes, or failure to release. Do not use if PCB vendor warns against high-flux switches.',
    recoveryGuide: 'Recovery guide: If you encounter any anomalies, you can switch back to the dedicated switch library at any time and perform recalibration.',
    iUnderstand: 'I understand and will proceed with caution',
    cancelReturn: 'Cancel',
    acknowledgeRiskUnlock: 'I understand risks, unlock full library',
    allBrands: 'All',
    selectKeysFirstTip: 'Please select target keys on the keyboard above before assigning a switch!',
    targetKeysCount: '{count} keys selected',
    noKeysSelectedBadge: 'No keys selected (Select keys above first)',
    selectKeysPromptTip: 'Please select one or more keys on the keyboard above first',
    readyToApplyToKeys: 'Click any switch to apply to {count} selected keys',
  },
  advanced: {
    clickKeyHint: 'Click key above to fill slot',
    advancedKeyBadge: 'ADV',
    keyConfiguredMode: 'Keys configured with modes',
    chooseConfig: 'Advanced Feature Presets',
    clickForQuickConfig: 'Click to configure directly',
    footerHint: 'NearLink Hall Effect Ultra-Fast Algorithm · Onboard Storage',
    hoverPrincipleHint: 'Hover over advanced keys to view principles',
    configuredKeys: 'Configured Advanced Keys',
    noConfiguredKeys: 'No Advanced Keys Configured',
    noConfiguredKeysDesc: 'Click a card on the left to configure advanced features',
    restoreDefault: 'Reset Defaults',
    clearAll: 'Clear',
    keyParamLabel: 'Keys:',
    editTooltip: 'Edit Config',
    deleteTooltip: 'Delete',
    maxRules: 'Up to 20 hardware concurrent rules supported',
    onboardReady: 'Onboard Ready',
    keyTest: 'Key Test',
    physicalPressDisplay: 'Live Physical Press',
    currentlyPressed: 'Pressed:',
    waitingPress: 'Waiting for keystroke...',
    releaseTrajectory: 'Release History:',
    noHistory: 'No history',
    antiGhostPassed: 'Physical Anti-Ghosting Verified',
    editingConfig: '(Edit Config)',
    newConfig: '(New Config)',
    boundKey: 'Bound Key',
    bindType: 'Binding Type',
    advancedKeyType: 'Advanced Key Type',
    deleteConfigBtn: 'Delete Config',
    confirmBtn: 'Confirm',
    cancelBtn: 'Cancel',
    triggerDelay: 'Trigger Delay',
    delayTime: 'Delay Time',
    clickToEditDelay: 'Click to edit trigger delay',
    clickToEditDelayTime: 'Click to edit delay time',
    triggerTime: 'Trigger Time',
    shallowTravel: 'Shallow Travel',
    deepTravel: 'Deep Travel',
    setTravel: 'Set Travel',
    dksDesc: 'Configure DKS 4-stage trigger depths',
    basicKeys: 'Basic Characters',
    extendedKeys: 'Extended Characters',
    mouseControl: 'Mouse Controls',
    dragOrClickAssign: 'Drag or click to assign: {key}',
    principleTitleSuffix: 'Principle Guide',
    loadedKeyInto: 'Loaded key [{char}] into {name}',
    diffKeyWarning: 'Please choose different keys for opposing group (e.g. A and D)',
    diffKeyRsWarning: 'Please choose different keys for rapid stop group (e.g. S and W)',
    decreaseVal: 'Decrease value',
    increaseVal: 'Increase value',
    clickToInputVal: 'Click to type exact value with keyboard',
    waitingKeySelect: 'Waiting for key selection...',
    actionKey: 'Action Keys',
    fourStageBinding: '4-Stage Binding',
    dksStages: {
      initialPress: 'Init Press',
      deepPress: 'Deep Press',
      initialRelease: 'Init Rel.',
      fullRelease: 'Full Rel.'
    },
    action: 'Action',
    assignedActionToast: 'Action key [{ch}] assigned to Action {num}',
    pressDown: 'Key Press',
    keyRelease: 'Key Release',
    clickToEditShallow: 'Click to edit shallow press travel (Press Start)',
    clickToEditDeep: 'Click to edit deep press travel (Bottom Out)',
    clickToEditReleaseDeep: 'Click to edit deep release travel (Release Start)',
    clickToEditReleaseShallow: 'Click to edit shallow release travel (Full Release)',
    dksHint: 'Interaction: Left-click and drag horizontally to draw/erase connections; click boxes directly to connect.',
    selectKey: 'Select a key',
    mptSubDesc: 'Press this key progressively to trigger stage actions',
    mptTriggerConfig: 'Multi-Stage Trigger (Triggers stage keys as depth increases)',
    depthMustIncrease: 'Depth values must strictly increase',
    mmInputSupport: 'Direct mm input supported',
    stage: 'Stage',
    mptFooterHint: '· Triggers assigned stage keys sequentially as the key is pressed deeper',
    totalTravelRange: 'Total travel range: 0.1mm - 4.0mm',
    mtSubDesc: 'Tap or hold this key to trigger actions configured on the right',
    triggerKeyConfig: 'Trigger Key Configuration',
    tapTrigger: 'Tap Trigger',
    triggerTimeLessThan: 'Trigger time less than',
    clickToEditTriggerTime: 'Click to edit trigger time',
    holdTrigger: 'Hold Trigger',
    triggerTimeGreaterThan: 'Trigger time greater than',
    endSubDesc: 'Press and release this key to trigger different actions',
    pressTrigger: 'Press Trigger',
    pressTriggerDesc: 'Immediately triggers the assigned key when pressed down',
    releaseTrigger: 'Release Trigger',
    clickToEditTriggerDelay: 'Click to edit trigger delay',
    key1: 'Key 1',
    key2: 'Key 2',
    clickKeyHint: 'Click keyboard above or key palette on the right to select keys',
    tglSubDesc: 'Click key to toggle locked / released state',
    tglScenarios: 'Key Configuration & Scenarios',
    continuousLockTrigger: 'Continuous Lock Trigger',
    continuousLockDesc: 'Press once, the hardware continuously sends the pressed signal to the host (equivalent to physically holding down).',
    clickAgainRelease: 'Click Again to Release',
    clickAgainReleaseDesc: 'Pressing the key again releases the signal immediately. Perfect for auto-run, continuous fire, or sustained skills.',
    tglFooterHint: '· Ideal for auto-sprint, continuous fire, sustained abilities',
    noPhysicalHold: 'No Physical Holding Required',
    dksTravelModalSubtitle: 'Configure DKS 4-Stage Travel Actuation Depths',
    dynamicSchematicNotice: 'Dynamic schematic for reference only',
    dragInitialShallow: 'Drag to adjust: Initial Press / Full Release',
    dragDeep: 'Drag to adjust: Bottom Out / Release Start',
    restoreDefault: 'Reset to Default',
    setInitialPress: 'Setting (Initial Press / Full Release)',
    setDeepPress: 'Setting (Bottom Press / Bottom Release)',
    dksShallowNotice: 'DKS Shallow actuation point (Recommended 0.20 ~ 2.00mm)',
    dksDeepNotice: 'DKS Deep actuation point (Recommended 2.00 ~ 3.50mm)',
    travelStage: 'Stage',
    pressStart: 'Press Start',
    pressBottom: 'Bottom Out',
    releaseBottom: 'Release Start',
    releaseFull: 'Full Release',
    currentTravel: 'Current Travel: ',
    finishSetting: 'Done',
    holdThresholdSetToast: 'Hold threshold set to {val}ms',
    releaseDelaySetToast: 'Release trigger delay set to {val}ms',
    delayTimeSetToast: 'Delay time set to {val}ms',
    selectBoundKeyWarning: 'Please select a bound key',
    selectBoundKeyWarningMPT: 'Please select a bound key (Click keyboard or slot above)',
    depthMustIncreaseWarning: 'The 3 depth values must strictly increase',
    assignAllStagesWarning: 'Please assign trigger keys for all three stages',
    savedConfigToast: 'Saved {name} and applied to keyboard',
    deletedConfigToast: 'Deleted advanced key config and synced to keyboard',
    clearedConfigToast: 'Cleared advanced key configs and synced to keyboard',
    restoredDefaultToast: 'Restored factory default (cleared advanced configs)',
    assignedKeyToSlotToast: 'Assigned key [{ch}] to slot',
    clickOrDragKeyHint: 'Click to select from palette or keyboard, or drag directly',
    filledKeyToSlotToast: 'Filled key [{ch}] into slot',
    clickOrDragKeyHint2: 'Click to select from right palette or keyboard, or drag directly',
    filledKeyToTargetToast: 'Filled key [{ch}] into {label}',
    pleaseSelect: 'Please select ',
    setAsMainBoundToast: 'Set key [{ch}] as main bound key',
    selectedPrefix: 'Selected: ',
    assign: 'Assign',
    toBeSelected: 'Select',
    mouseKeys: {
      left: 'Left Click',
      right: 'Right Click',
      middle: 'Middle Click',
      forward: 'Forward',
      back: 'Back',
      scrollUp: 'Scroll Up',
      scrollDown: 'Scroll Down',
    },
    tabs: {
      SOCD: { name: 'Simultaneous Opposing (SOCD)', code: 'SOCD', desc: 'Intelligently resolves opposing directional conflicts' },
      RS: { name: 'Rapid Snap (RS)', code: 'RS', desc: 'Prioritizes whichever key is pressed deeper' },
      DKS: { name: 'Dynamic Key Stroke (DKS)', code: 'DKS', desc: 'Binds 4 different actions based on press travel' },
      MPT: { name: 'Multi-Point Trigger (MPT)', code: 'MPT', desc: 'Triggers commands across multiple distinct press depths' },
      MT: { name: 'Mod-Tap (MT)', code: 'MT', desc: 'Dual-action: tap for one key, hold for another' },
      TGL: { name: 'Toggle (TGL)', code: 'TGL', desc: 'Toggle key states on and off persistently' },
      END: { name: 'Release Trigger (END)', code: 'END', desc: 'Triggers a key or action upon releasing the key' },
    },
    principles: {
      SOCD: {
        title: 'Simultaneous Opposing (SOCD)',
        principle: 'Intelligently resolves opposing directional conflicts',
        features: [
          'Hold key A to trigger A; while holding A, pressing B triggers B',
          'Hold key A to trigger A; while holding A, pressing B keeps triggering A',
          'Hold key A to trigger A; while holding A, pressing B triggers B',
          'Hold key A to trigger A; while holding A, pressing B cancels both triggers',
        ],
        tip: 'Some competitive games (e.g. CS2) prohibit SOCD. Using it may result in penalties; please use with discretion.',
      },
      DKS: {
        title: 'Dynamic Key Stroke (DKS)',
        principle: 'Execute multiple actions in a single keystroke via four travel points',
        features: [
          'A single keystroke can trigger up to 4 different key actions from press to release',
        ],
        tip: 'In CS2, single-key counter-strafe or jump-throw can be achieved.',
      },
      MPT: {
        title: 'Multi-Point Trigger (MPT)',
        principle: 'Trigger distinct commands across progressive travel depths in a single press',
        features: [
          'Triggers three keys sequentially during depression, and releases them in reverse order during release',
        ],
        tip: 'In racing games: light press for steering micro-adjust / medium press for normal turn / deep press for sharp turn.',
      },
      MT: {
        title: 'Mod-Tap (MT)',
        principle: 'Dual independent actions via tap vs. hold',
        features: [
          'Quick tap triggers key A (under threshold); holding triggers key B (over threshold)',
        ],
        tip: 'Useful in MOBA games for quick cast vs. self cast.',
      },
      TGL: {
        title: 'Toggle (TGL)',
        principle: 'Lock and toggle key activation states',
        features: [
          'Press once to latch key state; press again to release and cancel',
        ],
        tip: 'Toggle functions may conflict with "No Macro" tournament rules; disable before official matches.',
      },
      END: {
        title: 'Release Trigger (END)',
        principle: 'Triggers a command as soon as the key resets past the trigger point',
        features: [
          'Triggers key A on press; triggers key B instantly upon release',
        ],
        tip: 'In osu!, achieves theoretical maximum BPM through instant rebound triggering.',
      },
      RS: {
        title: 'Rapid Snap (RS)',
        principle: 'Prioritize key actuation based on relative physical press depth',
        features: [
          'When both keys are pressed, the deeper key triggers; when both bottom out, both keys trigger',
        ],
        tip: 'Enables instant counter-strafing in Valorant and CS2.',
      },
    },
    socdModes: [
      { title: 'Last Input Priority (Override)', desc: 'Last pressed key overrides earlier key; earlier key resumes when last is released' },
      { title: 'Absolute Priority (Key 1 Priority)', desc: 'Key 1 always takes precedence; Key 2 will not trigger' },
      { title: 'Absolute Priority (Key 2 Priority)', desc: 'Key 2 always takes precedence; Key 1 will not trigger' },
      { title: 'Neutral (Cancel Each Other)', desc: 'When both keys are pressed simultaneously, neither triggers' }
    ],
    rsModes: [
      { title: 'Relative Rapid Stop (Bi-directional)', desc: 'The moment second key activates, first key resets instantly with zero delay' },
      { title: 'Absolute Rapid Stop (Key 1 Priority)', desc: 'Interrupts and resets Key 2 whenever Key 1 is active' },
      { title: 'Absolute Rapid Stop (Key 2 Priority)', desc: 'Interrupts and resets Key 1 whenever Key 2 is active' }
    ]
  },
  performance: {
    sleepSettings: 'Sleep Timer (Minutes)',
    sleepDesc: 'Lighting will automatically enter sleep mode after the specified idle duration',
    neverSleep: 'Never Sleep',
    pollingRateTitle: 'Polling Rate (Hz)',
    pollingRateTooltip: 'Higher polling rates reduce input latency. 16KHz/32KHz ultra-high rates require dedicated USB 3.0 driver and USB 3.0 port',
    pollingRateDesc: 'Higher keyboard polling rate reduces input latency',
    pollingRateDesc32k: 'Higher keyboard polling rate reduces input latency (16K/32K modes require USB 3.0 driver)',
    requiresUsb3Toast: '{label} ultra-high polling rate requires dedicated USB 3.0 driver and USB 3.0 port',
    requiresUsb3BubbleDesc: 'Ultra-high polling rate requires dedicated USB 3.0 driver and USB 3.0 port.',
    speedPollingRateLabel: '{label} Ultra Polling Rate',
    clickToDownloadUsb3: 'Click to download USB 3.0 driver',
    driverRequired: 'Driver Needed',
    max: 'Max',
    maxDriverFree: 'Max Driver-Free',
    debounceTitle: 'Key Debounce Optimization',
    debounceDesc: 'Reduces repeat triggers caused by contact jitter',
    rtStabilityTitle: 'Rapid Trigger Stability',
    rtStabilityDesc: 'Adjust RT responsiveness. Sliding towards Extreme yields faster cutoffs; sliding towards Stable prevents accidental cuts.',
    extreme: 'Extreme',
    balanced: 'Balanced',
    stable: 'Stable',
    stabilityModeTitle: 'Stability Mode (Anti-Misfire)',
    stabilityModeDesc: 'Suppresses accidental triggers and input drops caused by desk vibrations or finger tremors',
    stabilityActiveBadge: 'On',
    winLockTitle: 'Lock Windows Key',
    winLockDesc: 'Locks the Windows key to prevent accidental switches during gaming',
    winLockNotice: 'Note: Software-level lock; does not toggle keyboard physical Fn+Win hardware LED.',
    macModeTitle: 'Switch to Mac Mode',
    macModeDesc: 'Switches the default layer layout to macOS (Option/Command swap)',
    adaptiveCalibTitle: 'Adaptive Dynamic Calibration 2.0',
    adaptiveCalibDesc: 'Automatically recalibrates sensor baseline drift in real time during typing and gaming',
    deviceLabel: 'Device:',
    currentRateLabel: 'Current Polling Rate:',
    latencyApprox: 'Latency approx',
    highestHardwareGear: 'Max Hardware Tier',
    realtimeSynced: 'Settings synced in real time',
    rateSwitchedToast: 'Polling rate switched to {rate} ({time}ms), reconnecting...',
    defaultKeyboard: 'NearLink Device'
  },
  profileManager: {
    centerTitle: 'Keyboard Profile Center',
    onboardAndLocal: 'Onboard Flash + Local Offline Library',
    centerDesc: 'Onboard slots work driver-free anywhere; local library stores unlimited profiles for games',
    importConfigBtn: 'Import Profile',
    newLocalBtn: 'New Local Profile',
    onboardTitle: 'Keyboard Profiles',
    onboardSlotsCount: '4 Onboard Hardware Slots',
    onboardTooltip: 'Onboard profiles are stored in keyboard flash memory and take effect anywhere without drivers.',
    onboardSubtitle: 'Customize or select onboard profiles (remains active on any computer without driver)',
    currentActive: 'Currently Active:',
    saveWrite: 'Save',
    cancel: 'Cancel',
    rename: 'Rename',
    remarkLabel: 'Note: {remark}',
    addRemark: '+ Add Note',
    inputRemarkPlaceholder: 'Enter note (optional)',
    currentConfigBadge: 'Active',
    dragHint: 'Tip: Drag profiles from right column onto slots to overwrite',
    onboardFlashReady: 'Onboard Flash Ready',
    localDbTitle: 'Local Profiles (Custom)',
    localProfilesCount: '{count} profiles',
    localDbTooltip: 'Local profiles are saved in software and do not take up onboard flash memory.',
    localDbSubtitle: 'Saved in driver software; write or drag to onboard slots when needed',
    searchPlaceholder: 'Search profiles...',
    noMatchingProfiles: 'No matching local profiles found',
    clickCreateProfile: 'Click to create a new profile',
    writeToBoardBtn: 'Write to Board',
    copyDuplicate: 'Duplicate',
    deleteFromLocal: 'Delete',
    dragToLeftHint: 'Drag cards to left slots · Offline safe storage',
    importExistingBtn: 'Import Profile File',
    writeModalTitle: 'Write Profile to Onboard Flash',
    writeModalDescPrefix: 'About to write profile',
    writeModalDescSuffix: 'and overwrite onboard slot:',
    slotReplaceDesc: 'Slot settings will be overwritten by "{name}"',
    confirmWriteBtn: 'Confirm Write & Activate',
    slotNamePrefix: 'Onboard Slot #'
  },
  calibrationReminder: {
    modalTitle: 'Switch Calibration Notice',
    detectedKeys: 'Uncalibrated Keys Detected',
    experienceDesc: 'For optimal Hall sensor accuracy and ultra-fast trigger feel',
    keysCount: '{count} keys pending calibration',
    detailDesc: 'Some keys on this keyboard have not established Hall sensor baseline calibration. A quick full calibration is recommended for accurate actuation and RT cutoff.',
    laterBtn: 'Later',
    calibrateNowBtn: 'Calibrate Now'
  },
  usb3Prompt: {
    title: 'Driver Installation Notice',
    desc: 'Your device supports ultra-high polling rate hardware. To enable 16KHz or 32KHz polling rates, please install the dedicated USB 3.0 driver and use a quality USB 3.0 cable. Reconnect device after installation.',
    neverRemind: 'Do Not Remind',
    downloadBtn: 'Download USB 3.0 Driver'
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
__setPath('advanced.hoverViewPrinciple', 'Hover to view how it works');
__setPath('advanced.rsModes.0.title', 'Relative-motion Stop (bidirectional)');
__setPath('advanced.rsModes.0.desc', 'Activating the second key instantly releases the first — zero-latency stop');
__setPath('advanced.rsModes.1.title', 'Absolute Stop (Key 1 priority)');
__setPath('advanced.rsModes.1.desc', 'Activating Key 1 interrupts and resets Key 2');
__setPath('advanced.rsModes.2.title', 'Absolute Stop (Key 2 priority)');
__setPath('advanced.rsModes.2.desc', 'Activating Key 2 interrupts and resets Key 1');
__setPath('advanced.socdModes.0.title', 'Last Input Priority (SOCD)');
__setPath('advanced.socdModes.0.desc', 'The later key overrides the earlier one and restores it on release');
__setPath('advanced.socdModes.1.title', 'Absolute Priority (Key 1)');
__setPath('advanced.socdModes.1.desc', 'Key 1 always takes priority over Key 2');
__setPath('advanced.socdModes.2.title', 'Absolute Priority (Key 2)');
__setPath('advanced.socdModes.2.desc', 'Key 2 always takes priority over Key 1');
__setPath('advanced.socdModes.3.title', 'Neutral (both cancel)');
__setPath('advanced.socdModes.3.desc', 'Both keys cancel out when pressed together');
__setPath('betaModal.backToRelease', 'Switch back to stable release');
__setPath('calibration.disabledBadge', 'Calibration off · Standby');
__setPath('calibration.disabledNotice', 'Hardware calibration is off. Turn on the switch at the top right to calibrate keys and capture live curves.');
__setPath('calibration.disabledPrompt', 'Hardware calibration is off');
__setPath('calibration.enableHint', 'Turn on the "Hardware Calibration" switch at the top right to start');
__setPath('calibration.hwDisabled', 'Hardware calibration disabled');
__setPath('calibration.restarted', 'Session reset. Hardware calibration mode restarted.');
__setPath('calibration.restoreError', 'An error occurred while restoring factory calibration. Please retry.');
__setPath('calibration.restoreFail', 'Failed to restore factory calibration. Make sure the keyboard is connected by cable.');
__setPath('calibration.restoreSuccess', 'Factory calibration restored successfully!');
__setPath('calibration.startHwSuccess', 'Hardware calibration mode enabled. Press each key fully to calibrate.');
__setPath('calibration.startHwFail', 'Timed out or failed to enter hardware calibration mode. Click "Emergency Exit Calibration" to restore normal typing.');
__setPath('calibration.emergencyExitBtn', 'Emergency Exit Calibration / Restore Input');
__setPath('calibration.spotlightTitle', 'Enable Hardware Calibration');
__setPath('calibration.spotlightDesc', 'Normal typing is paused during Hall sensor calibration. Flip the switch below to start calibration, then press each key all the way down.');
__setPath('calibration.spotlightPreviewOnly', 'Preview Status Only');
__setPath('calibration.emergencyExitTip', 'If lighting still works but keys do not register, click here to force exit hardware calibration mode.');
__setPath('calibration.emergencyExitDone', 'Forced exit from hardware calibration mode and restored normal key input.');
__setPath('common.defaultKeyboard', 'Custom Keyboard');
__setPath('common.disabledForNow', 'Not adjustable');
__setPath('common.keysUnit', 'keys');
__setPath('common.manual', 'Manual');
__setPath('common.reading', 'Reading');
__setPath('common.reread', 'Re-read');
__setPath('common.unsupported', 'Not available');
__setPath('deviceSettings.connectFirst', 'Keyboard not connected. Please connect it with a USB cable first.');
__setPath('lighting.clearStrip', 'Clear strip');
__setPath('lighting.spacebarWhole', 'Whole Spacebar');
__setPath('macro.recordingTipActive', 'Listening for keyboard input — press the keys now...');
__setPath('settings.appUrlNotConfigured', 'App update URL not configured');
__setPath('settings.appUrlNotConfiguredTip', 'No direct link is configured for app updates yet. Use "Open Release Page" below to download the latest installer.');
__setPath('settings.betaCannotDowngrade', 'Beta builds cannot roll back to a stable release');
__setPath('settings.betaCannotDowngradeTip', 'A Beta build is currently running, so online rollback to an older stable release is not supported. Download and install the stable release to return.');
__setPath('settings.dbError', 'Database check error');
__setPath('settings.dbUrlNotConfigured', 'Database update URL not configured');
__setPath('settings.dbUrlNotConfiguredTip', 'No direct link is configured for the database manifest. Use "Import offline package" below to load a community-shared package.');
__setPath('settings.defaultAppChangelog', 'Includes the latest NearLink connection stability and performance improvements');
__setPath('settings.defaultDbChangelog', 'Includes the latest keyboard specs and key travel parameters');
__setPath('settings.driverCheckError', 'Driver check error');
__setPath('settings.isDownloading', 'Downloading...');
__setPath('settings.noNewBeta', 'No newer Beta build (stable build is up to date)');
__setPath('settings.overwritingDb', 'Overwriting database...');
__setPath('trigger.backToTrigger', 'Back');
__setPath('trigger.modeSpaceLayout', 'Split Space / Whole Space');
__setPath('trigger.spaceLayoutDesc', 'Choose whether the physical spacebar is configured as a whole or split into three segments.');
__setPath('trigger.spaceLayoutDesc2', 'Choose whether the physical spacebar is configured as a whole or split into two segments.');
__setPath('trigger.spaceLayoutHint', 'The layout above refreshes immediately after switching and keys re-map to hardware positions. Saved trigger parameters are kept per electrical position.');
__setPath('trigger.spaceLayoutTitle', 'Space Layout');
__setPath('trigger.spaceLayoutUnsupported', 'This keyboard does not support space layout settings');
__setPath('trigger.spaceLayoutUnsupportedDesc', 'Only keyboards whose spacebar has multiple independent electrical positions (e.g. 66-key split-space boards) need this setting.');
__setPath('trigger.spaceSplit', 'Split Spacebar');
__setPath('trigger.spaceSplitDesc', 'Split the spacebar into three independent keys (left / center / right) with separate travel and RT.');
__setPath('trigger.spaceSplit2Desc', 'Split the spacebar into two independent keys (left / right) with separate travel and RT.');
__setPath('trigger.spaceWhole', 'Standard Whole Space');
__setPath('trigger.spaceWholeDesc', 'The whole spacebar acts as a single key with unified travel and RT; writes cover all three electrical positions.');
__setPath('trigger.spaceWhole2Desc', 'The whole spacebar acts as a single key with unified travel and RT; writes cover both electrical positions.');
__setPath('trigger.rereadTip', 'Re-read switch and trigger parameters from the keyboard onboard memory (refresh after changing settings in the official driver).');

// ===== M4 Additions: Appearance Hub / Performance Mode / Subtabs & Modals =====
__setPath('appearance.openHub', 'Appearance & Wallpapers');
__setPath('appearance.modalAriaLabel', 'Appearance & Wallpaper Settings');
__setPath('appearance.back', 'Back');
__setPath('appearance.personalization', 'Personalization');
__setPath('appearance.wallpapersTab', 'Wallpapers');
__setPath('appearance.hubTab', 'HUB Appearance');
__setPath('appearance.componentsTab', 'Components');
__setPath('appearance.importTheme', 'Import Theme');
__setPath('appearance.exportTheme', 'Export Theme');
__setPath('appearance.resetTheme', 'Reset Theme');
__setPath('appearance.resetDone', 'Theme reset to default');
__setPath('appearance.eyebrow', 'Your Personal Workspace');
__setPath('appearance.title', 'HUB Appearance');
__setPath('appearance.perfConciseBadge', 'Concise Mode Active');
__setPath('appearance.perfHighBadge', 'High Performance Glass');
__setPath('appearance.subtitle', 'Colors, typography, styles, and wallpapers update the HUB live');
__setPath('appearance.currentBg', 'Current Background');
__setPath('appearance.defaultWallpaper', 'Default Canvas');
__setPath('appearance.changeWallpaper', 'Change Wallpaper');
__setPath('appearance.bgBlur', 'Background Blur');
__setPath('appearance.bgBrightness', 'Background Brightness');
__setPath('appearance.wallpaperReset', 'Wallpaper reset to default');
__setPath('appearance.resetBg', 'Reset Wallpaper');
__setPath('appearance.enableGlass', 'Switch to High Mode for blur');
__setPath('appearance.interfaceStyle', 'Interface Style & Performance');
__setPath('appearance.stylePreset', 'Material Style');
__setPath('appearance.styleAppleGlass', 'Apple Glass');
__setPath('appearance.styleLiquidGlass2', 'Liquid Glass 2.0 (Optical)');
__setPath('appearance.styleLiquidGlass2Desc', '9-slice optical refraction lens · Classic glass cards');
__setPath('appearance.styleLiquidGlass3', 'Liquid Glass 3.0 (Native Optics)');
__setPath('appearance.styleLiquidGlass3Desc', 'Clear optical controls · Matte inset cards · Concentric radii & 0.5px hairlines');
__setPath('appearance.styleSolidCleanDesc', 'Clean studio matte surfaces · Crisp hairline borders');
__setPath('appearance.styleCompactProDesc', 'High-density pro layout · Zero blur instant response');
__setPath('appearance.lg3Badge', '3.0 Optics');
__setPath('appearance.lg3PrimaryBadge', 'Primary');
__setPath('appearance.lg3Connected', 'Connected');
__setPath('appearance.lg3CopyMetadata', 'Click to copy build info');
__setPath('appearance.lg3CopiedMetadata', 'Build info copied');
__setPath('appearance.styleSolidClean', 'Solid Clean');
__setPath('appearance.styleCompactPro', 'Compact Pro');
__setPath('appearance.radiusScale', 'Radius Scale');
__setPath('appearance.radiusApple', 'Apple Standard');
__setPath('appearance.radiusSharp', 'Sharp');
__setPath('appearance.radiusPill', 'Pill');
__setPath('appearance.glassBlur', 'Glass Blur');
__setPath('appearance.glassOpacity', 'Surface Opacity');
__setPath('appearance.perfModeLabel', 'Render Performance Mode');
__setPath('appearance.perfHigh', 'High Performance');
__setPath('appearance.perfConcise', 'Concise');
__setPath('appearance.themeModeTitle', 'Theme Mode & Palette');
__setPath('appearance.lightMode', 'Light');
__setPath('appearance.darkMode', 'Dark');
__setPath('appearance.systemMode', 'System');
__setPath('appearance.presetsTitle', 'Theme Presets');
__setPath('appearance.deleteTheme', 'Delete custom theme');
__setPath('appearance.colorLayout', 'Color Layout');
__setPath('appearance.layoutNeutral', 'Neutral Studio');
__setPath('appearance.layoutTinted', 'Tinted');
__setPath('appearance.layoutHighContrast', 'High Contrast');
__setPath('appearance.textContrast', 'Text Contrast');
__setPath('appearance.textContrastStandard', 'Standard');
__setPath('appearance.textContrastEnhanced', 'Enhanced');
__setPath('appearance.textContrastHigh', 'High');
__setPath('appearance.glassOptics', 'Liquid Glass Optics');
__setPath('appearance.glassOpticsBalanced', 'Balanced');
__setPath('appearance.glassOpticsCrystal', 'Crystal Clear');
__setPath('appearance.glassOpticsHint', 'Balanced optimizes clarity & readability; Crystal Clear boosts edge refraction & Fresnel highlights');
__setPath('appearance.glassOverlayMode', 'Floating Overlay Glass');
__setPath('appearance.glassOverlayLiquid', 'Liquid Glass');
__setPath('appearance.glassOverlayTranslucent', 'Soft Glass');
__setPath('appearance.glassOverlayFrosted', 'High Frost');
__setPath('appearance.glassOverlayHint', 'Adjust glass clarity for dropdowns, quick profile popovers, key details, and tooltips; switch to Soft Glass or High Frost if full liquid feels too transparent.');
__setPath('appearance.accentColor', 'Accent Color');
__setPath('appearance.customAccentPlaceholder', 'Custom Accent Color (Current {hex})');
__setPath('appearance.applyColor', 'Apply Color');
__setPath('appearance.invalidHex', 'Enter a valid #RRGGBB or rgb/hsl color value');
__setPath('appearance.exportSuccess', 'Theme configuration exported');
__setPath('appearance.exportFailed', 'Export failed');
__setPath('appearance.importInvalid', 'Invalid theme JSON format');
__setPath('appearance.importSuccess', 'Imported theme');
__setPath('appearance.importWarningsFixed', '{count} field(s) safely normalized');
__setPath('appearance.importReadFailed', 'Failed to read theme file');
__setPath('appearance.wallpaperImported', 'Local wallpaper applied');
__setPath('appearance.wallpaperImportFailed', 'Failed to import wallpaper');
__setPath('appearance.typographyTitle', 'Typography');
__setPath('appearance.systemFontTag', 'Local System Font');
__setPath('appearance.searchFontPlaceholder', 'Search built-in or local fonts...');
__setPath('appearance.loadingSystemFonts', 'Scanning local fonts...');
__setPath('appearance.systemFontsCount', '{count} local fonts');
__setPath('appearance.refreshSystemFonts', 'Rescan local system fonts');
__setPath('appearance.uiFont', 'UI Body Font');
__setPath('appearance.titleFont', 'Display Title Font');
__setPath('appearance.monoFont', 'Monospace Numeric Font');
__setPath('appearance.fontScale', 'Font Scale');
__setPath('appearance.fontScaleCompact', 'Compact (94%)');
__setPath('appearance.fontScaleStandard', 'Standard (100%)');
__setPath('appearance.fontScaleComfortable', 'Comfortable (105%)');
__setPath('appearance.fontScaleLarge', 'Large (110%)');
__setPath('appearance.specimenSubtitle', 'Magnetic Switch Driver Hub');
__setPath('appearance.wpEyebrow', 'Local In-App Canvas');
__setPath('appearance.wpTitle', 'Wallpaper Library');
__setPath('appearance.wpSubtitle', 'Import image, video (MP4/WebM/MOV), SVG, WebGL shader, or interactive HTML wallpapers, or choose a built-in backdrop (offline IndexedDB)');
__setPath('appearance.activeWallpaper', 'Active HUB Background');
__setPath('appearance.wallpaperStats', 'Blur {blur}% · Brightness {brightness}%');
__setPath('appearance.restoreDefault', 'Restore Default');
__setPath('appearance.importLocalImage', 'Import Wallpaper');
__setPath('appearance.wpAll', 'All Wallpapers');
__setPath('appearance.wpBuiltin', 'Built-in');
__setPath('appearance.wpMine', 'My Imports');
__setPath('appearance.searchWp', 'Search wallpapers');
__setPath('appearance.noWallpapers', 'No matching wallpapers found');
__setPath('appearance.wpCustomBadge', 'Local Import · IndexedDB');
__setPath('appearance.wpBuiltinBadge', 'Built-in Preset');
__setPath('appearance.deleteWallpaper', 'Delete custom wallpaper');
__setPath('appearance.compEyebrow', 'Design Tokens & 11 Component Presets');
__setPath('appearance.compTitle', 'Component Library');
__setPath('appearance.compSubtitle', 'Fine-tune presets for buttons, cards, sidebar, switches, sliders, keycaps, and motion; exported with theme JSON');
__setPath('appearance.livePreviewStrip', 'Live Component Preview');
__setPath('appearance.previewPrimaryBtn', 'Primary');
__setPath('appearance.previewSoftBtn', 'Soft');
__setPath('appearance.previewOutlineBtn', 'Outline');
__setPath('appearance.previewTabTrigger', 'Actuation');
__setPath('appearance.previewTabRt', 'Rapid Trigger');
__setPath('appearance.previewSwitchRt', 'Continuous RT');
__setPath('appearance.previewInputPlaceholder', 'Enter profile name');
__setPath('appearance.previewSliderLabel', 'Deadzone Sensitivity');
__setPath('appearance.compButtonTitle', 'Button Style');
__setPath('appearance.compBtnSolid', 'Solid');
__setPath('appearance.compBtnSoft', 'Soft');
__setPath('appearance.compBtnOutline', 'Outline');
__setPath('appearance.compBtnRadiusInherit', 'Inherit Theme Radius');
__setPath('appearance.compBtnRadiusPill', 'Pill');
__setPath('appearance.compBtnRadiusSharp', 'Sharp');
__setPath('appearance.compCardPanelTitle', 'Card & Panel');
__setPath('appearance.compCardGlass', 'Card: Glass');
__setPath('appearance.compCardFlat', 'Card: Flat');
__setPath('appearance.compCardBordered', 'Card: Bordered');
__setPath('appearance.compBorderHairline', 'Border: Hairline');
__setPath('appearance.compBorderSolid', 'Border: Solid');
__setPath('appearance.compBorderNone', 'Border: None');
__setPath('appearance.compPanelGlass', 'Panel: Glass');
__setPath('appearance.compPanelSolid', 'Panel: Solid');
__setPath('appearance.compPanelBordered', 'Panel: Bordered');
__setPath('appearance.compSidebarTitle', 'Sidebar Navigation');
__setPath('appearance.compSidebarPill', 'Pill Highlight');
__setPath('appearance.compSidebarLeftBar', 'Left Bar');
__setPath('appearance.compSidebarSoftPill', 'Soft Pill');
__setPath('appearance.compSidebarComfortable', 'Comfortable');
__setPath('appearance.compSidebarCompact', 'Compact');
__setPath('appearance.compInputTabsTitle', 'Input & Tabs');
__setPath('appearance.compInputFilled', 'Filled');
__setPath('appearance.compInputOutlined', 'Outlined');
__setPath('appearance.compTabsPill', 'Pill');
__setPath('appearance.compTabsUnderline', 'Underline');
__setPath('appearance.compSwitchKeycapTitle', 'Switch & Keycap');
__setPath('appearance.compSwitchPill', 'Apple Pill');
__setPath('appearance.compSwitchSquare', 'Square Toggle');
__setPath('appearance.compKeycapSoft', 'Apple Soft');
__setPath('appearance.compKeycapMechanical', 'Mechanical Bevel');
__setPath('appearance.compKeycapFlat', 'Flat');
__setPath('appearance.sliderBadgeModalTitle', 'Slider, Badge & Modal');
__setPath('appearance.compSliderCircle', 'Slider: Circle');
__setPath('appearance.compSliderPill', 'Slider: Pill');
__setPath('appearance.compBadgeSoft', 'Badge: Soft');
__setPath('appearance.compBadgeOutline', 'Badge: Outline');
__setPath('appearance.compBadgeSolid', 'Badge: Solid');
__setPath('appearance.compModalBlur', 'Modal: Blur');
__setPath('appearance.compModalDim', 'Modal: Dim');
__setPath('appearance.motionSectionTitle', 'Page & Component Motion');
__setPath('appearance.motionSlideFade', 'Slide Fade');
__setPath('appearance.motionCrossfade', 'Crossfade');
__setPath('appearance.motionNone', 'None');
__setPath('appearance.motionEnabled', 'Enable Micro-Motion');
__setPath('appearance.motionEntrance', 'Component Entrance');
__setPath('appearance.motionPress', 'Press Feedback');
__setPath('appearance.motionSidebarSlide', 'Sidebar Slide');
__setPath('appearance.motionHoverLift', 'Card Hover Lift');
__setPath('appearance.themes.astraflux-default.name', 'Liquid Glass 2.0 Minimal Optics');
__setPath('appearance.themes.liquid-glass-3-native.name', 'Liquid Glass 3.0 · Native Optics');
__setPath('appearance.themes.liquid-glass-3-native.desc', 'Built on the Liquid Glass 3.0 optical spec: dark micro-aurora, clear glass controls, matte inset cards, and luminous pastel accents.');
__setPath('appearance.themes.bento-white-studio.name', 'Bento Studio White');
__setPath('appearance.themes.bento-white-studio.desc', 'Crisp pure-white canvas with structured bordered bento cards and clean underline tabs.');
__setPath('appearance.themes.rog-20th-anniversary.name', 'ROG 20th Black-Gold Mech');
__setPath('appearance.themes.rog-20th-anniversary.desc', 'Stealth obsidian carbon matte, 45° chamfered bevels, brushed champagne gold, and vector cyber-eye emblem.');
__setPath('appearance.themes.midnight-slate.name', 'Midnight Slate');
__setPath('appearance.themes.graphite-pro.name', 'Graphite Pro');
__setPath('appearance.themes.warm-paper.name', 'Warm Paper');
__setPath('appearance.wallpapers.default', 'Default Canvas');
__setPath('appearance.wallpapers.af-ripple-aurora-mist', 'Aurora Mist Code');
__setPath('appearance.wallpapers.af-ripple-obsidian-flux', 'Obsidian Geek Flux');
__setPath('appearance.wallpapers.af-ripple-glacier-silver', 'Glacier Silver Ripple');
__setPath('appearance.wallpapers.af-ripple-crimson-pulse', 'Crimson Pulse Wave');
__setPath('appearance.wallpapers.af-ripple-sakura-mist', 'Sakura Mist Drift');
__setPath('appearance.wallpapers.af-ripple-cyber-8k', 'Cyber 8K Matrix');
__setPath('appearance.wallpapers.af-svg-frost-liquid', 'OpenFlux Hub · Frost Liquid');
__setPath('appearance.wallpapers.af-svg-obsidian-liquid', 'OpenFlux Hub · Obsidian Liquid');
__setPath('appearance.wallpapers.af-svg-aurora-prism', 'OpenFlux Hub · Aurora Prism');
__setPath('appearance.wallpapers.af-svg-rog-20th', 'ROG 20th · Obsidian Gold');
__setPath('appearance.wallpapers.af-svg-crimson-orbit', 'OpenFlux Hub · Crimson Orbit');
__setPath('appearance.wallpapers.af-gl-silver-prism', 'Silver Prism Wave');
__setPath('appearance.wallpapers.af-gl-midnight-cobalt', 'Midnight Aurora Ribbon');
__setPath('appearance.wallpapers.af-gl-crimson-obsidian', 'Crimson Molten Veil');

__setPath('appearance.wallpapers.af-gl-spectral-fluted', 'Spectral Fluted Glass');
__setPath('appearance.wallpapers.af-logo-silver-crystal', 'Silver Crystal Emblem');
__setPath('appearance.wallpapers.af-logo-midnight-cobalt', 'Midnight Cobalt Crest');
__setPath('appearance.wallpapers.af-logo-crimson-horizon', 'Crimson Horizon');
__setPath('appearance.wallpapers.af-logo-lavender-sheets', 'Lavender Sheets');
__setPath('appearance.wallpapers.af-logo-titanium-mercury', 'Titanium Mercury Seal');
__setPath('appearance.wallpapers.af-logo-obsidian-holo', 'Obsidian Holo Crystal');
__setPath('appearance.wallpapers.af-logo-tilted-porcelain', 'Porcelain Macro Emblem');
__setPath('appearance.wallpapers.af-logo-tilted-obsidian', 'Obsidian Macro Emblem');
__setPath('appearance.wpEngineSvg', 'SVG Dynamic');
__setPath('appearance.wpEngineWebglOptics', 'WebGL Optics');
__setPath('appearance.wpEngineWebglLogo', 'WebGL Logo');
__setPath('appearance.wpEngineInteractiveHtml', 'Interactive HTML');
__setPath('appearance.wpEngineVideo', 'Video');
__setPath('appearance.wpVideoControlsTitle', 'Video Wallpaper Playback');
__setPath('appearance.wpParamVideoSpeed', 'Playback Speed');
__setPath('appearance.wpParamVideoPlay', 'Loop Play / Pause');
__setPath('appearance.wpEngineCodeRipple', 'Code Ripple');
__setPath('appearance.wpParamFontSize', 'Glyph Size');
__setPath('appearance.wpParamContrast', 'Glyph Contrast');
__setPath('appearance.wpParamRippleStrength', 'Click Ripple Power');
__setPath('appearance.wpParamHoverGlow', 'Hover Soft-Focus Halo');
__setPath('appearance.wpParamEasterEggs', 'OpenFlux Hub Easter Words');
__setPath('appearance.wpApplyScopeLabel', 'Wallpaper Scope');
__setPath('appearance.wpScopeLight', 'Light Mode');
__setPath('appearance.wpScopeDark', 'Dark Mode');
__setPath('appearance.wpScopeAll', 'All Modes');
__setPath('appearance.wpScopeLightBadge', 'Light Only');
__setPath('appearance.wpScopeDarkBadge', 'Dark Only');
__setPath('appearance.wpScopeAllBadge', 'Shared (Light & Dark)');
__setPath('appearance.wpSyncToAll', 'Apply to All');
__setPath('appearance.wpSyncedAllToast', 'Synced current wallpaper to both Light & Dark modes');
__setPath('appearance.wpAppliedTo', 'Applied to ');
__setPath('appearance.wpDynamicParamsTitle', 'Dynamic Wallpaper Controls');
__setPath('appearance.wpParamReset', 'Reset Params');
__setPath('appearance.wpParamResetDone', 'Dynamic wallpaper parameters reset');
__setPath('appearance.wpParamRefractIor', 'Edge Refraction (IOR)');
__setPath('appearance.wpParamLogoRefract', 'Refraction (IOR)');
__setPath('appearance.wpParamDispersion', 'RGB Dispersion');
__setPath('appearance.wpParamSpeed', 'Flow Speed');
__setPath('appearance.wpParamFlowSpeed', 'Flow Speed');
__setPath('appearance.wpParamParallax', 'Parallax Depth');
__setPath('appearance.wpParamLogoSize', 'Logo Scale');
__setPath('appearance.wpParamWordmark', 'Background Wordmark (OPENFLUX / GAMING HUB)');
__setPath('appearance.wpParamSvgSpeed', 'Motion Speed');
__setPath('appearance.wpParamSvgPlay', 'Animation Play / Pause');
__setPath('appearance.themesTab', 'Theme Manager');
__setPath('appearance.themeMgrEyebrow', 'Custom & Official Theme Library');
__setPath('appearance.themeMgrTitle', 'Theme Manager');
__setPath('appearance.themeMgrSubtitle', 'Save your current palette, radii, Liquid Glass optics, component presets, and wallpaper as reusable themes');
__setPath('appearance.themeMgrSaveTitle', 'Save Current Setup as Theme');
__setPath('appearance.themeMgrNamePlaceholder', 'Enter theme name (e.g. My Midnight Glass)');
__setPath('appearance.themeMgrSaveBtn', 'Save Current');
__setPath('appearance.themeMgrImportBtn', 'Import Theme JSON');
__setPath('appearance.themeMgrMyThemes', 'My Custom Themes');
__setPath('appearance.themeMgrBuiltinThemes', 'Official Built-in Themes');
__setPath('appearance.themeMgrEmptyTitle', 'No custom themes saved yet');
__setPath('appearance.themeMgrEmptyDesc', 'Enter a name above to save your current configuration, or duplicate an official theme below');
__setPath('appearance.themeMgrInUse', 'Active');
__setPath('appearance.themeMgrApply', 'Apply');
__setPath('appearance.themeMgrOverwrite', 'Update');
__setPath('appearance.themeMgrDuplicate', 'Duplicate');
__setPath('appearance.themeMgrCreateCopy', 'Create Custom Copy');
__setPath('appearance.themeMgrExport', 'Export');
__setPath('appearance.themeMgrDelete', 'Delete');
__setPath('appearance.themeMgrRename', 'Rename');
__setPath('appearance.themeMgrSaveFromComp', 'Save as Custom Theme');
__setPath('appearance.themeMgrToastSaved', 'Custom theme saved');
__setPath('appearance.themeMgrToastApplied', 'Theme applied');
__setPath('appearance.themeMgrToastUpdated', 'Theme updated with current configuration');
__setPath('appearance.themeMgrToastDuplicated', 'Theme duplicated');
__setPath('appearance.themeMgrToastDeleted', 'Custom theme deleted');
__setPath('appearance.themeMgrToastRenamed', 'Theme renamed');
__setPath('appearance.themeMgrCopySuffix', 'Copy');
__setPath('appearance.fonts.misans-semibold.label', 'MiSans Semibold (Default UI)');
__setPath('appearance.fonts.misans-semibold.category', 'Sans-serif · Built-in');
__setPath('appearance.fonts.misans-heavy.label', 'MiSans Heavy (Default Title)');
__setPath('appearance.fonts.misans-heavy.category', 'Heavy Display · Built-in');
__setPath('appearance.fonts.misans-medium.label', 'MiSans Medium (Default Numeric)');
__setPath('appearance.fonts.misans-medium.category', 'Crisp Numeric · Built-in');
__setPath('appearance.fonts.misans.label', 'MiSans');
__setPath('appearance.fonts.misans.category', 'Sans-serif · Built-in');
__setPath('appearance.fonts.noto-sans.label', 'Noto Sans SC');
__setPath('appearance.fonts.noto-sans.category', 'Sans-serif · Built-in');
__setPath('appearance.fonts.smiley-sans.label', 'Smiley Sans');
__setPath('appearance.fonts.smiley-sans.category', 'Display · Built-in');
__setPath('appearance.fonts.pangmen.label', 'PangMen ZhengDao');
__setPath('appearance.fonts.pangmen.category', 'Title Display · Built-in');
__setPath('appearance.fonts.jetbrains-mono.label', 'JetBrains Mono');
__setPath('appearance.fonts.jetbrains-mono.category', 'Monospace · Built-in');
__setPath('appearance.fonts.system-ui.label', 'System Default');
__setPath('appearance.fonts.system-ui.category', 'System UI');
__setPath('appearance.swatches.cobalt', 'Studio Cobalt');
__setPath('appearance.swatches.graphite', 'Minimal Graphite');
__setPath('appearance.swatches.sky', 'Frost Cyan');
__setPath('appearance.swatches.emerald', 'Instrument Emerald');
__setPath('appearance.swatches.amber', 'Precision Amber');
__setPath('appearance.swatches.crimson', 'Switch Crimson');

__setPath('settings.performanceMode', 'Performance & Render Mode');
__setPath('settings.perfConciseLabel', 'Concise Mode');
__setPath('settings.perfHighLabel', 'High Performance');
__setPath('settings.performanceModeDesc', 'High Performance enables Gaussian glass blur and transitions; Concise Mode disables backdrop-filter blur and heavy motion to minimize overhead.');
__setPath('settings.perfSwitchedHigh', 'Switched to High Performance Mode (glass blur & full motion enabled)');
__setPath('settings.perfHighHint', 'Enable Gaussian glass blur and smooth transitions');
__setPath('settings.perfSwitchedConcise', 'Switched to Concise Mode (blur & spatial motion disabled)');
__setPath('settings.perfConciseHint', 'Disable blur & motion for lightweight rendering');
__setPath('settings.appearanceHubCardTitle', 'Appearance, Themes & Wallpapers');
__setPath('settings.currentThemeLabel', 'Theme');
__setPath('settings.currentWallpaperLabel', 'Wallpaper');
__setPath('settings.openAppearanceHub', 'Open Appearance Hub');

__setPath('common.clearSearch', 'Clear search');
__setPath('deadzoneTab.clickToInput', 'Click to enter deadzone value');
__setPath('performance.winLockedLocalToast', 'Win key locked (device offline, preference saved)');
__setPath('performance.winUnlockedToast', 'Win key unlocked');
__setPath('performance.winLockedHwToast', 'Win key locked to prevent accidental presses in game');
__setPath('performance.winUnlockedHwToast', 'Win key unlocked, key function restored');
__setPath('performance.winLockWriteFailToast', 'Failed to write to onboard memory, check connection');
__setPath('performance.winLockErrorToast', 'Failed to toggle Win lock: {error}');
__setPath('performance.winLockedBadge', 'Locked');
__setPath('performance.winUnlockedBadge', 'Unlocked');
__setPath('performance.notDeployedTitle', 'Not yet deployed on hardware, unavailable');
__setPath('performance.rateDesc.32000', '0.031ms · Flagship Ultra');
__setPath('performance.rateDesc.16000', '0.063ms · Ultra High');
__setPath('performance.rateDesc.8000', '0.125ms · Extreme');
__setPath('performance.rateDesc.4000', '0.25ms · Recommended');
__setPath('performance.rateDesc.2000', '0.50ms · High Speed');
__setPath('performance.rateDesc.1000', '1.0ms · Standard Esports');
__setPath('performance.rateDesc.500', '2.0ms · Balanced Power');
__setPath('performance.rateDesc.250', '4.0ms · Power Saver');

__setPath('deviceSettings.defaultDevice', 'Device');
__setPath('deviceSettings.standardLayout', 'Standard Layout');
__setPath('deviceSettings.fwNewVerToast', 'New official firmware version {ver} available');
__setPath('deviceSettings.fwUpToDateToast', 'Keyboard firmware is already up to date');
__setPath('deviceSettings.fwQueryFeedbackToast', 'Official firmware check: {msg}');
__setPath('deviceSettings.fwCheckErrorToast', 'Firmware check error: {error}');
__setPath('deviceSettings.devModeEnteredToast', 'Developer mode activated, opening Hardware Lab...');
__setPath('deviceSettings.devModeCountdownToast', 'Click {count} more times to open Dev Lab');
__setPath('deviceSettings.restoreSuccessToast', 'Factory reset sent; all parameters on {name} restored to defaults');
__setPath('deviceSettings.restoreWarnToast', 'Reset attempted. If incomplete, unplug and replug the USB cable.');
__setPath('deviceSettings.restoreFailToast', 'Factory reset failed, please check device connection.');
__setPath('deviceSettings.emergencySuccessToast', 'Emergency recovery sent: exited calibration hang and restored key input');
__setPath('deviceSettings.emergencyFailToast', 'Emergency recovery error, please replug the USB cable.');
__setPath('deviceSettings.restartingToast', 'Soft-restarting {name} MCU and re-initializing...');
__setPath('deviceSettings.rescueErrorToast', 'Calibration rescue error: {error}');
__setPath('deviceSettings.emergencyCooldownToast', 'Emergency command cooling down, wait {sec}s');
__setPath('deviceSettings.restoreCooldownToast', 'Factory reset cooling down, wait {sec}s');
__setPath('deviceSettings.restartingWaitToast', 'Soft-restarting, please wait...');
__setPath('deviceSettings.rescueCooldownToast', 'Rescue command cooling down, wait {sec}s');
__setPath('deviceSettings.commandCooldown', 'Command cooldown');
__setPath('deviceSettings.standardVersion', 'Standard');
__setPath('deviceSettings.fwCheckDisabledTitle', 'Please obtain firmware updates from your keyboard vendor official website instead of flashing directly here');
__setPath('deviceSettings.disabledGoOem', 'Disabled / Visit OEM Site');
__setPath('deviceSettings.officialQueryResult', 'Official Query Result:');
__setPath('deviceSettings.sourcePrefix', 'Source:');
__setPath('deviceSettings.foundOfficialFw', 'New Official Firmware: {ver}');
__setPath('deviceSettings.downloadOfficialFwBin', 'Download Official Firmware (.bin)');
__setPath('deviceSettings.runningFactoryStableFw', 'MCU is running the factory stable version. Visit the OEM support center below for special builds.');
__setPath('deviceSettings.snCopiedToast', 'Hardware serial number copied to clipboard');
__setPath('deviceSettings.devLabClickTip', 'Click 7 times to enter Hardware Lab');
__setPath('deviceSettings.modal.emergencyBadge', 'Recovery');
__setPath('deviceSettings.modal.emergencyTitle', 'Run emergency key-input recovery?');
__setPath('deviceSettings.modal.emergencySubtitle', 'Use Cases & Safety Notes:');
__setPath('deviceSettings.modal.emergencyP1', 'Use case: Keyboard stuck in calibration mode or completely unresponsive to typing.');
__setPath('deviceSettings.modal.emergencyP2', 'Action: Sends official calibrationEnd to release key-report lock and reset recommended travel (0.40mm).');
__setPath('deviceSettings.modal.emergencyP3', 'Safety: Clears runtime lock only without flashing MCU sectors.');
__setPath('deviceSettings.modal.emergencyP4', 'Tip: Keep USB cable firmly connected during execution, then test typing right away.');
__setPath('deviceSettings.modal.emergencyConfirm', 'Confirm Recovery');
__setPath('deviceSettings.modal.restoreBadge', 'High Risk');
__setPath('deviceSettings.modal.restoreTitle', 'Dangerous Action: Confirm Factory Reset?');
__setPath('deviceSettings.modal.restoreSubtitle', 'Irreversible Wipe Warning:');
__setPath('deviceSettings.modal.restoreP1', 'Irreversible wipe: Erases all onboard Flash user data including lighting, keymaps, macros, and AP/RT parameters back to factory defaults.');
__setPath('deviceSettings.modal.restoreP2', 'Reset cycle: MCU requires >200ms to rewrite Flash sectors. Do not unplug USB or close the app.');
__setPath('deviceSettings.modal.restoreP3', 'Alternative: If keys only stopped responding, try Emergency Recovery or Reload Factory Calibration first.');
__setPath('deviceSettings.modal.restoreConfirm', 'Confirm Wipe & Factory Reset');
__setPath('deviceSettings.modal.restartBadge', 'Device Reset');
__setPath('deviceSettings.modal.restartTitle', 'Confirm soft-restarting keyboard MCU?');
__setPath('deviceSettings.modal.restartSubtitle', 'Reset & Reconnect Notes:');
__setPath('deviceSettings.modal.restartP1', 'Use case: Communication queue stall, frozen lighting, or stalled USB re-enumeration after polling rate switch.');
__setPath('deviceSettings.modal.restartP2', 'Action: Sends software reset signal and triggers OS USB descriptor re-enumeration.');
__setPath('deviceSettings.modal.restartP3', 'Brief flicker: Lighting turns off for 1-2s and automatically reconnects.');
__setPath('deviceSettings.modal.restartP4', 'Tip: Keep the USB cable connected; no need to unplug.');
__setPath('deviceSettings.modal.restartConfirm', 'Confirm Soft Restart');
__setPath('deviceSettings.modal.rescueBadge', 'Core Rescue');
__setPath('deviceSettings.modal.rescueTitle', 'Confirm reloading factory calibration from read-only backup?');
__setPath('deviceSettings.modal.rescueSubtitle', 'Sensor Zero-Point Reload Notes:');
__setPath('deviceSettings.modal.rescueP1', 'Use case: Corrupted zero-point data, incomplete calibration flash, or zero-travel unresponsive keys.');
__setPath('deviceSettings.modal.rescueP2', 'Action: Calls official GFSRestore("Calibration") to restore factory sensor baselines from read-only backup.');
__setPath('deviceSettings.modal.rescueP3', 'Result: Keys recover immediately. Fast operation with 5s cooldown guard.');
__setPath('deviceSettings.modal.rescueP4', 'CRITICAL: After completion, unplug USB for 5s to discharge capacitors, then replug for a cold boot.');
__setPath('deviceSettings.modal.rescueConfirm', 'Confirm Reload Calibration');
__setPath('deviceSettings.modal.sdkSafetyNote', 'All commands strictly follow official SDK APIs with hardware safety & cooldown guards.');

__setPath('profileManager.slotAliasUpdatedToast', 'Onboard slot renamed to "{name}"');
__setPath('profileManager.remarkUpdatedToast', 'Remark updated to "{remark}"');
__setPath('profileManager.remarkClearedToast', 'Custom remark cleared');
__setPath('profileManager.localRenamedToast', 'Local profile renamed to "{name}"');
__setPath('profileManager.defaultProfileName', 'My Profile {count}');
__setPath('profileManager.defaultSwitchName', 'Standard Magnetic Switch');
__setPath('profileManager.localCreatedToast', 'Created local profile "{name}" (synced per-key settings & switches)');
__setPath('profileManager.onboardBackupName', 'Onboard Backup - {slot} ({date})');
__setPath('profileManager.onboardBackupDesc', 'Backed up from onboard slot {index} ({slot})');
__setPath('profileManager.slotBackedUpToast', 'Backed up onboard slot {index} to local library');
__setPath('profileManager.localDeletedToast', 'Deleted local profile "{name}"');
__setPath('profileManager.copyNameSuffix', '{name} (Copy)');
__setPath('profileManager.duplicatedToast', 'Duplicated as "{name}"');
__setPath('profileManager.exportedToast', 'Profile exported: {name}');
__setPath('profileManager.importedToast', 'Imported profile "{name}"');
__setPath('profileManager.importFailedToast', 'Import failed: {error}');
__setPath('profileManager.notConnectedWriteToast', 'Keyboard not connected; cannot write to onboard hardware');
__setPath('profileManager.writtenToBoardToast', 'Written "{name}" to onboard slot {index} and activated');
__setPath('profileManager.importConfigTitle', 'Import .json profile from disk');
__setPath('profileManager.newLocalTitle', 'Save current keyboard trigger & performance settings as a new local profile');
__setPath('profileManager.renameSlotTitle', 'Rename this slot and sync to keyboard hardware');
__setPath('profileManager.editRemarkTitle', 'Edit remark');
__setPath('profileManager.saveRemarkTitle', 'Save remark');
__setPath('profileManager.exportSlotTitle', 'Export onboard profile as .sparkconfig.json');
__setPath('profileManager.backupSlotTitle', 'Clone onboard slot to local library');
__setPath('profileManager.dragHintText', 'Tip: Drag a local profile from the right to overwrite any slot above');
__setPath('profileManager.dragCardTitle', 'Drag this card to an onboard slot on the left to activate');
__setPath('profileManager.mixedSwitchBadge', 'Mixed');
__setPath('profileManager.remappedBadge', 'Remap');
__setPath('profileManager.clickToEditRemarkTitle', 'Click to edit remark');
__setPath('profileManager.writeToBoardTitle', 'Write this local profile to an onboard slot');
__setPath('profileManager.exportLocalTitle', 'Export as .sparkconfig.json');
__setPath('switches.factoryPositionLabel', 'Factory Tier:');
__setPath('switches.defaultAxisDesc', '{brand} magnetic switch with 0.001mm sensitivity and full-travel adaptive calibration.');

__setPath('lighting.switchedFullSpectrumToast', 'Static mode switched to Full Spectrum');
__setPath('lighting.switchedRainbowToast', 'Switched to Dynamic Rainbow effect');
__setPath('lighting.loadedPresetToast', 'Loaded Preset #{index} ({hex}); fine-tune on the left palette');
__setPath('lighting.stripFullSpectrumToast', 'Underglow switched to Static Full Spectrum');
__setPath('lighting.stripRainbowToast', 'Underglow switched to Dynamic Rainbow');
__setPath('lighting.stripLoadedPresetToast', 'Underglow loaded Preset #{index} ({hex}); fine-tune on the left palette');
__setPath('lighting.presetsResetToast', 'Preset colors reset to default palette');
__setPath('lighting.clearedStripCustomToast', 'Cleared custom underglow colors and restored dynamic lighting');
__setPath('lighting.clearedCustomKeysToast', 'Cleared per-key custom colors and restored current lighting effect');
__setPath('lighting.space5LedsTip', 'Independent 5-LED mode; click to link the whole spacebar');
__setPath('lighting.spaceWholeTip', 'Whole spacebar linked; click to expand 5 individual LEDs');
__setPath('lighting.paintAllTitle', 'Apply current palette color to all keys');
__setPath('lighting.clearPaintTitle', 'Clear custom colors from all keys');
__setPath('lighting.bottomLedCountTitle', 'Underglow LED count is auto-detected from keyboard hardware');
__setPath('lighting.bottomLedLabel', 'Underglow:');
__setPath('lighting.ledUnit', 'LEDs');
__setPath('lighting.paintStripAll', 'Fill Strip');
__setPath('lighting.stripQuickPaint', 'Quick Batch Paint for Underglow Strip');
__setPath('lighting.paintStripAllTitle', 'Apply selected color to all underglow LEDs');
__setPath('lighting.clearStripTitle', 'Clear custom strip colors and restore mode effect');
__setPath('lighting.clearStripCustomPaint', 'Clear Custom Underglow');
__setPath('lighting.linkActive', 'Top & Underglow Linked');
__setPath('lighting.linkInactive', 'Independent Control');
__setPath('lighting.singleColor', 'Solid');
__setPath('lighting.presetIndex', 'Preset #{index}');
__setPath('lighting.rainbowLabel', 'Rainbow');
__setPath('lighting.decorateModes.L1.name', 'Static');
__setPath('lighting.decorateModes.L1.desc', 'Uniform solid color or full spectrum');
__setPath('lighting.decorateModes.L2.name', 'Wave Flow');
__setPath('lighting.decorateModes.L2.desc', 'Rainbow wave flowing horizontally');
__setPath('lighting.decorateModes.L3.name', 'Breathing');
__setPath('lighting.decorateModes.L3.desc', 'Gentle pulsing breath across the strip');
__setPath('lighting.decorateModes.L4.name', 'Spectrum Drift');
__setPath('lighting.decorateModes.L4.desc', 'Smooth multi-color gradient transition');
__setPath('lighting.effectsDesc.L1', 'Uniform solid color or full spectrum');
__setPath('lighting.effectsDesc.L2', 'Rainbow wave flowing horizontally');
__setPath('lighting.effectsDesc.L3', 'Smooth tidal gradient surging row by row');
__setPath('lighting.effectsDesc.L4', 'Clear light ripples expanding from center');
__setPath('lighting.effectsDesc.L5', 'Spinning spiral arcs swirling around center');
__setPath('lighting.effectsDesc.L6', 'Full-spectrum rainbow pinwheel rotation');
__setPath('lighting.effectsDesc.L7', 'Symmetric vortex radiating outward from center');
__setPath('lighting.effectsDesc.L8', 'Independent twinkling starlight shimmer');
__setPath('lighting.effectsDesc.L9', 'Cascading sparkling raindrop trails');
__setPath('lighting.effectsDesc.L10', 'Color panes sweeping back and forth');
__setPath('lighting.effectsDesc.L11', 'Diagonal rainbow ribbons flowing smoothly');
__setPath('lighting.effectsDesc.L12', 'Concentric sine-wave rings radiating outward');
__setPath('lighting.effectsDesc.L13', 'Swirling multi-color mosaic cyclone');
__setPath('lighting.effectsDesc.L14', 'Blooming crosshair starlight pulses');
__setPath('lighting.effectsDesc.L15', 'Pouring light rain flowing across keys');
__setPath('lighting.effectsDesc.L16', 'Shifting color orbs darting across keys');
__setPath('lighting.effectsDesc.L17', 'Lit keys dim on press and fade back smoothly');
__setPath('lighting.effectsDesc.L18', 'Pressed keys bloom with a soft fading glow');
__setPath('lighting.effectsDesc.L19', 'Horizontal laser beams sweep on keypress');
__setPath('lighting.effectsDesc.L20', 'Concentric water ripples expand on keypress');
__setPath('lighting.swatches.0', 'Rainbow');
__setPath('lighting.swatches.1', 'Preset Red');
__setPath('lighting.swatches.2', 'Preset Yellow');
__setPath('lighting.swatches.3', 'Preset Green');
__setPath('lighting.swatches.4', 'Preset Cyan');
__setPath('lighting.swatches.5', 'Preset Blue');
__setPath('lighting.swatches.6', 'Preset Purple');
__setPath('lighting.swatches.7', 'Preset White');

__setPath('keyRemap.macroItemDesc', 'Quick Macro / Hardware Macro {id}');
__setPath('keyRemap.selectTargetKeyFirstToast', 'Select a target key on the keyboard above first');
__setPath('keyRemap.assignedFunctionToast', 'Assigned [{label}] to key [{targets}]');
__setPath('keyRemap.selectTargetKeyToast', 'Select a target key on the keyboard above first');
__setPath('keyRemap.selectModifierOrMainKeyToast', 'Select at least one modifier or main key');
__setPath('keyRemap.customComboDesc', 'Custom shortcut combo: {combo}');
__setPath('keyRemap.appliedComboToast', 'Applied combo [{combo}] to key [{targets}]');
__setPath('keyRemap.keyFallbackDesc', 'Key {label}');
__setPath('keyRemap.dragOrClickKeyTitle', 'Drag onto a key above or click to assign [{tip}]');
__setPath('keyRemap.macroBadge', 'M');
__setPath('keyRemap.selectComboMainKeyTitle', 'Select [{key}] as combo main key');
__setPath('keyRemap.items.None.label', 'None');
__setPath('keyRemap.items.None.desc', 'Disable / clear this key');
__setPath('keyRemap.items.None.tooltip', 'None');
__setPath('keyRemap.items.PassThrough.desc', 'Transparent (pass through to base layer)');
__setPath('keyRemap.items.PassThrough.tooltip', 'Transparent');
__setPath('keyRemap.items.Fn0.desc', 'Activate onboard layer 0');
__setPath('keyRemap.items.Fn1.desc', 'Activate onboard layer 1');
__setPath('keyRemap.items.Fn2.desc', 'Activate onboard layer 2');
__setPath('keyRemap.items.Fn3.desc', 'Activate onboard layer 3');
__setPath('keyRemap.items.Fn.desc', 'Fn layer switch key');
__setPath('keyRemap.items.BrightnessDown.label', 'Bright -');
__setPath('keyRemap.items.BrightnessDown.desc', 'Decrease screen brightness');
__setPath('keyRemap.items.BrightnessUp.label', 'Bright +');
__setPath('keyRemap.items.BrightnessUp.desc', 'Increase screen brightness');
__setPath('keyRemap.items.MediaNext.label', 'Next');
__setPath('keyRemap.items.MediaNext.desc', 'Next track');
__setPath('keyRemap.items.MediaPrev.label', 'Prev');
__setPath('keyRemap.items.MediaPrev.desc', 'Previous track');
__setPath('keyRemap.items.MediaPlay.label', 'Play');
__setPath('keyRemap.items.MediaPlay.desc', 'Play media');
__setPath('keyRemap.items.MediaPause.label', 'Pause');
__setPath('keyRemap.items.MediaPause.desc', 'Pause media');
__setPath('keyRemap.items.VolumeMute.label', 'Mute');
__setPath('keyRemap.items.VolumeMute.desc', 'Mute system audio');
__setPath('keyRemap.items.VolumeUp.label', 'Vol +');
__setPath('keyRemap.items.VolumeUp.desc', 'Increase volume');
__setPath('keyRemap.items.VolumeDown.label', 'Vol -');
__setPath('keyRemap.items.VolumeDown.desc', 'Decrease volume');
__setPath('keyRemap.items.MediaMusic.label', 'Music');
__setPath('keyRemap.items.MediaMusic.desc', 'Open music player');
__setPath('keyRemap.items.Mail.label', 'Mail');
__setPath('keyRemap.items.Mail.desc', 'Open default mail app');
__setPath('keyRemap.items.Calculator.label', 'Calc');
__setPath('keyRemap.items.Calculator.desc', 'Open calculator');
__setPath('keyRemap.items.MyComputer.label', 'My PC');
__setPath('keyRemap.items.MyComputer.desc', 'Open file explorer');
__setPath('keyRemap.items.BrowserHome.label', 'Browser');
__setPath('keyRemap.items.BrowserHome.desc', 'Open web browser');
__setPath('keyRemap.items.LightToggle.label', 'BL Toggle');
__setPath('keyRemap.items.LightToggle.desc', 'Toggle keyboard backlight');
__setPath('keyRemap.items.LightModeNext.label', 'Mode +');
__setPath('keyRemap.items.LightModeNext.desc', 'Next lighting effect');
__setPath('keyRemap.items.LightModePrev.label', 'Mode -');
__setPath('keyRemap.items.LightModePrev.desc', 'Previous lighting effect');
__setPath('keyRemap.items.LightBrightUp.label', 'BL +');
__setPath('keyRemap.items.LightBrightUp.desc', 'Increase backlight brightness');
__setPath('keyRemap.items.LightBrightDown.label', 'BL -');
__setPath('keyRemap.items.LightBrightDown.desc', 'Decrease backlight brightness');
__setPath('keyRemap.items.LightSpeedUp.label', 'Speed +');
__setPath('keyRemap.items.LightSpeedUp.desc', 'Increase effect speed');
__setPath('keyRemap.items.LightSpeedDown.label', 'Speed -');
__setPath('keyRemap.items.LightSpeedDown.desc', 'Decrease effect speed');
__setPath('keyRemap.items.LightColorCycle.label', 'Color');
__setPath('keyRemap.items.LightColorCycle.desc', 'Cycle hue and RGB color');
__setPath('keyRemap.items.LightDirCycle.label', 'Direction');
__setPath('keyRemap.items.LightDirCycle.desc', 'Switch wave/flow direction');
__setPath('keyRemap.items.UnderglowToggle.label', 'UG Toggle');
__setPath('keyRemap.items.UnderglowToggle.desc', 'Toggle underglow lightstrip');
__setPath('keyRemap.items.UnderglowModeNext.label', 'UG Mode+');
__setPath('keyRemap.items.UnderglowModeNext.desc', 'Next underglow effect');
__setPath('keyRemap.items.UnderglowModePrev.label', 'UG Mode-');
__setPath('keyRemap.items.UnderglowModePrev.desc', 'Previous underglow effect');
__setPath('keyRemap.items.UnderglowBrightUp.label', 'UG +');
__setPath('keyRemap.items.UnderglowBrightUp.desc', 'Increase underglow brightness');
__setPath('keyRemap.items.UnderglowBrightDown.label', 'UG -');
__setPath('keyRemap.items.UnderglowBrightDown.desc', 'Decrease underglow brightness');
__setPath('keyRemap.items.UnderglowSpeedUp.label', 'UG Spd+');
__setPath('keyRemap.items.UnderglowSpeedUp.desc', 'Increase underglow speed');
__setPath('keyRemap.items.UnderglowSpeedDown.label', 'UG Spd-');
__setPath('keyRemap.items.UnderglowSpeedDown.desc', 'Decrease underglow speed');
__setPath('keyRemap.items.UnderglowColor.label', 'UG Color');
__setPath('keyRemap.items.UnderglowColor.desc', 'Cycle underglow static color');
__setPath('keyRemap.items.SleepDelay.label', 'Sleep');
__setPath('keyRemap.items.SleepDelay.desc', 'Adjust auto-sleep timeout');
__setPath('keyRemap.items.LightBreathStatic.label', 'Breath');
__setPath('keyRemap.items.LightBreathStatic.desc', 'Switch between static and breathing');
__setPath('keyRemap.items.LightReset.label', 'Reset BL');
__setPath('keyRemap.items.LightReset.desc', 'Restore default lighting');
__setPath('keyRemap.items.ResetFactory.label', 'Factory Reset');
__setPath('keyRemap.items.ResetFactory.desc', 'Reset all onboard settings to factory');
__setPath('keyRemap.items.SystemWin.label', 'Win Mode');
__setPath('keyRemap.items.SystemWin.desc', 'Switch to Windows keymap');
__setPath('keyRemap.items.SystemMac.label', 'Mac Mode');
__setPath('keyRemap.items.SystemMac.desc', 'Switch to macOS shortcuts (Cmd/Opt)');
__setPath('keyRemap.items.Profile1.desc', 'Switch to onboard Profile 1');
__setPath('keyRemap.items.Profile2.desc', 'Switch to onboard Profile 2');
__setPath('keyRemap.items.Profile3.desc', 'Switch to onboard Profile 3');
__setPath('keyRemap.items.Profile4.desc', 'Switch to onboard Profile 4');
__setPath('keyRemap.items.MouseLeft.label', 'Left Click');
__setPath('keyRemap.items.MouseLeft.desc', 'Mouse primary left click');
__setPath('keyRemap.items.MouseRight.label', 'Right Click');
__setPath('keyRemap.items.MouseRight.desc', 'Mouse context right click');
__setPath('keyRemap.items.MouseMiddle.label', 'Middle Click');
__setPath('keyRemap.items.MouseMiddle.desc', 'Mouse middle wheel click');
__setPath('keyRemap.items.MouseForward.label', 'Forward');
__setPath('keyRemap.items.MouseForward.desc', 'Browser/Explorer forward');
__setPath('keyRemap.items.MouseBackward.label', 'Back');
__setPath('keyRemap.items.MouseBackward.desc', 'Browser/Explorer back');
__setPath('keyRemap.items.MouseMoveLeft.label', 'Move L');
__setPath('keyRemap.items.MouseMoveLeft.desc', 'Move cursor left');
__setPath('keyRemap.items.MouseMoveRight.label', 'Move R');
__setPath('keyRemap.items.MouseMoveRight.desc', 'Move cursor right');
__setPath('keyRemap.items.MouseMoveUp.label', 'Move U');
__setPath('keyRemap.items.MouseMoveUp.desc', 'Move cursor up');
__setPath('keyRemap.items.MouseMoveDown.label', 'Move D');
__setPath('keyRemap.items.MouseMoveDown.desc', 'Move cursor down');
__setPath('keyRemap.items.MouseScrollUp.label', 'Scroll Up');
__setPath('keyRemap.items.MouseScrollUp.desc', 'Scroll wheel up');
__setPath('keyRemap.items.MouseScrollDown.label', 'Scroll Dn');
__setPath('keyRemap.items.MouseScrollDown.desc', 'Scroll wheel down');

__setPath('advanced.loadedHwConfigsToast', 'Loaded {count} advanced key configs from keyboard');
__setPath('advanced.noHwConfigsToast', 'No advanced key configs found on keyboard');
__setPath('advanced.sameKeyWarningToast', 'Bound key 2 cannot be the same as key 1');
__setPath('advanced.keyConfiguredToast', 'Key [{char}] configured with {name}');
__setPath('advanced.keySelectedOverviewToast', 'Selected key [{char}]; click a function card on the left to configure');
__setPath('advanced.assignedKeyToast', 'Assigned key [{char}]');
__setPath('advanced.returnedOverviewToast', 'Returned to advanced overview (changes unsaved)');
__setPath('advanced.selectTwoSocdKeysToast', 'Please select both interlocked keys (e.g. A and D)');
__setPath('advanced.bindKeysCannotSameToast', 'Bound key 1 and key 2 cannot be the same');
__setPath('advanced.selectTwoRsKeysToast', 'Please select both interlocked keys (e.g. S and W)');
__setPath('advanced.bindDksKeyFirstToast', 'Bind a key first (click a key above or the top-left slot)');
__setPath('advanced.assignOneDksActionToast', 'Assign a key to at least one DKS action');
__setPath('advanced.dksWrittenHwToast', 'DKS written to keyboard key [{key}] (Row {row}, Col {col})');
__setPath('advanced.footerHintText', 'Magnetic Axis Engine · Onboard Memory');
__setPath('advanced.dksHintClean', 'Tip: Hold left mouse button and drag horizontally to draw/erase lines, or click cells to toggle');
__setPath('advanced.triggerConditionLabel', 'Trigger Conditions');
__setPath('advanced.extKeys.volUp', 'Vol +');
__setPath('advanced.extKeys.volDown', 'Vol -');
__setPath('advanced.extKeys.mute', 'Mute');
__setPath('advanced.extKeys.prevTrack', 'Prev');
__setPath('advanced.extKeys.nextTrack', 'Next');
__setPath('advanced.extKeys.playPause', 'Play/Pause');
__setPath('advanced.extKeys.calculator', 'Calc');

__setPath('macro.connectRequiredToast', 'Keyboard disconnected; cannot read macros from hardware');
__setPath('macro.syncSuccessToast', 'Synced all onboard macros from keyboard MCU');
__setPath('macro.syncFailToast', 'Failed to read macros from hardware; check connection');
__setPath('macro.readErrorToast', 'Read error: {err}');
__setPath('macro.saveVerifiedToast', 'Macro [{name}] saved & verified in onboard flash ({count} hardware actions)');
__setPath('macro.saveFlashToast', 'Macro [{name}] saved to onboard flash ({count} hardware actions)');
__setPath('macro.saveSuccessToast', 'Macro [{name}] written to hardware ({count} actions)');
__setPath('macro.saveOfflineToast', 'Keyboard offline; macro [{name}] saved locally (click Save once connected to flash)');
__setPath('macro.saveErrorToast', 'Failed to save macro: {err}');
__setPath('macro.clearedToast', 'Macro [{name}] cleared from local state and onboard flash');
__setPath('macro.increaseRepeat', 'Increase repeat count');
__setPath('macro.decreaseRepeat', 'Decrease repeat count');
__setPath('macro.stoppedRecordToast', 'Recording stopped');
__setPath('macro.startedRecordToast', 'Recording keystrokes; press keys to capture sequence');
__setPath('macro.deleteAction', 'Delete action');
__setPath('macro.addKeyboardActionTitle', 'Add Keyboard Action');
__setPath('macro.cancel', 'Cancel');
__setPath('macro.confirmAdd', 'Add Action');
__setPath('macro.selectKeyLabel', 'Select Key');
__setPath('macro.actionTypeLabel', 'Action Type');
__setPath('macro.actionBoth', 'Press & Release');
__setPath('macro.actionDown', 'Press Down');
__setPath('macro.actionUp', 'Release Up');

__setPath('settings.downloadingUpdate', 'Downloading driver installer, will launch automatically when complete...');
__setPath('settings.browserDownloadOpened', 'Opened the latest installer download page in your browser!');
__setPath('settings.downloadFailed', 'Failed to download installer: {error}');
__setPath('settings.updateAvailable', 'Updates available! {lib} {app}');
__setPath('settings.libUpdateAvailable', '[Device Database Update]');
__setPath('settings.appUpdateAvailable', '[Driver Client Update]');
__setPath('settings.allUpToDate', 'Check complete: Device database and driver client are both up to date!');
__setPath('settings.partialCheckFailed', 'Check complete, some update channels have no valid direct link');
__setPath('betaModal.switchedToBeta', 'Switched to Beta channel! Checking cloud beta releases...');
__setPath('betaModal.exitedToRelease', 'Switched back to stable Release update channel');
__setPath('betaModal.keepCurrentRelease', 'Keep Current Release');
__setPath('betaModal.requireUninstall', 'Uninstall required to reinstall Release');

// ===== GAP-5 Completion: Remaining GlobalSettingsModal UI Strings & Toasts =====
__setPath('about.freeCommercial', 'Free Commercial');
__setPath('about.fontPangMen', 'PangMenZhengDao Title');
__setPath('about.fontNotoSans', 'Noto Sans SC');
__setPath('about.fontSmileySans', 'Smiley Sans');

__setPath('settings.toastAutoLaunchOn', 'Start with Windows enabled');
__setPath('settings.toastAutoLaunchOff', 'Start with Windows disabled');
__setPath('settings.toastMinimizeOnStartOn', 'Start minimized to tray enabled');
__setPath('settings.toastMinimizeOnStartOff', 'Start minimized to tray disabled');
__setPath('settings.toastCloseToTray', 'Close behavior set to: Minimize to tray');
__setPath('settings.toastCloseToExit', 'Close behavior set to: Exit application');
__setPath('settings.toastAutoUpdateOn', 'Automatic updates enabled');
__setPath('settings.toastAutoUpdateOff', 'Automatic updates disabled');
__setPath('settings.toastSettingsUpdated', 'System settings updated');
__setPath('settings.toastUiScaleSet', 'UI scaling set to {scale}');
__setPath('settings.toastOpenLogsSuccess', 'Opened logs folder: {path}');
__setPath('settings.toastOpenLogsFailed', 'Failed to open logs folder');
__setPath('settings.toastOpenLogsWebUnsupported', 'Opening local logs folder is not supported in browser mode');
__setPath('settings.toastOpenLogsError', 'Failed to open logs: {error}');
__setPath('settings.diagReportHeader', 'OpenFlux Hub Runtime Diagnostic Report');
__setPath('settings.diagReportTime', 'Generated At: {time}');
__setPath('settings.diagReportVersion', 'Driver Version: {version}');
__setPath('settings.diagReportChannel', 'Release Channel: {channel}');
__setPath('settings.diagReportBuildCode', 'Build Code: {code}');
__setPath('settings.diagReportNoErrors', '(No error logs detected; system running smoothly)');
__setPath('settings.toastClipboardUnavailable', 'Clipboard access unavailable');
__setPath('settings.toastCopyDiagFailed', 'Failed to copy diagnostic logs: {error}');
__setPath('settings.urlNotConfigured', 'No valid direct link configured');
__setPath('settings.toastDbUrlNotConfigured', 'No valid database update URL configured in Developer Lab');
__setPath('settings.toastDbCheckFailed', 'Database check failed: {error}');
__setPath('settings.toastDbUpdateFound', 'New device database available (v{version}, {count} devices), ready for hot-reload!');
__setPath('settings.toastDbCheckError', 'Database check error: {error}');
__setPath('settings.dbAxesImportedPart', ' and {count} switch profiles');
__setPath('settings.toastDbUpdateSuccess', 'Database updated! Hot-reloaded {count} keyboard profiles{axesPart} (v{version})');
__setPath('settings.toastDbUpdateFailed', 'Failed to update database: {error}');
__setPath('settings.toastOfflineValidating', 'Validating and unpacking offline package [{name}]...');
__setPath('settings.toastOfflineBundleSuccess', 'Imported device database bundle (V{version})! {count} hardware profiles active');
__setPath('settings.toastOfflineProbeSuccess', 'Imported probe hardware package [{name} ({vid}:{pid})]');
__setPath('settings.toastOfflineLibSuccess', 'Offline database imported and applied! {count} device profiles active (v{version})');
__setPath('settings.toastOfflineImportFailed', 'Failed to import offline package: {error}');
__setPath('settings.toastAppUrlNotConfigured', 'No valid driver client update URL configured in Developer Lab');
__setPath('settings.toastAppCheckFailed', 'Client update check failed: {error}');
__setPath('settings.toastBetaBlockedByOfficial', 'Current stable release (Build {code}) is newer than the cloud Beta. No newer Beta test build available!');
__setPath('settings.toastBetaCannotDowngrade', 'A Beta build is currently installed and cannot downgrade directly to Release. Please download and reinstall the Release installer.');
__setPath('settings.toastAppBuildPart', ', Build {code}');
__setPath('settings.toastAppUpdateFound', 'New driver client available ({version}{buildPart}), ready for one-click install!');
__setPath('settings.toastBetaUpToDate', 'Beta client is already up to date!');
__setPath('settings.toastReleaseUpToDate', 'Stable driver client is already up to date!');
__setPath('settings.toastAppCheckError', 'Client update check error: {error}');
__setPath('settings.extLabelLatestInstaller', 'Latest Driver Installer Download');
__setPath('settings.toastBothCheckError', 'Update check error: {error}');
__setPath('settings.toastOpeningExternal', 'Opening [{label}]...');
__setPath('settings.issueBodyTemplate', '### Issue / Suggestion Description\n{text}\n\n### Environment\n- Driver Version: {version}\n- Device Database: {libVersion}\n- OS: Windows');
__setPath('settings.toastIssueDraftCopied', 'Draft copied to clipboard and redirecting to GitHub Issues!');
__setPath('settings.toastKeyTestOpened', 'Opened KeyCheck.Online in default browser!');
__setPath('settings.betaBlockedByOfficialDesc', 'Your running stable release build ({code}) is newer than or equal to the cloud Beta build. The Beta channel only upgrades to newer experimental builds and will not downgrade to older Betas.');
__setPath('settings.extLabelGiteeReleases', 'Gitee Releases');
__setPath('settings.extLabelGithubIssues', 'GitHub Issues');
__setPath('settings.extLabelQqGroup', 'QQ Community Group');
__setPath('settings.toastQqCopied', 'Group ID {group} copied, opening QQ community group...');
__setPath('settings.extLabelGithubRepo', 'GitHub Repository');
__setPath('settings.draftCharCount', '{count} chars entered (auto-copied on submit)');
__setPath('settings.toastDevModeEnabled', 'Developer Lab enabled!');
__setPath('settings.toastDevModeCountdown', 'Click {count} more time(s) to enter Developer Lab');
__setPath('settings.devModeClickTip', 'Click 7 times to enter Developer Mode');
__setPath('settings.extLabelGithubProject', 'GitHub Open-Source Project');
__setPath('settings.extLabelSdkDocs', 'SparkLink SDK Documentation');
__setPath('settings.toastSponsorStar', 'Thank you for supporting OpenFlux Hub! Feel free to star the project on GitHub');
__setPath('settings.prevVersion', 'Previous Version');
__setPath('settings.nextVersion', 'Next Version');
__setPath('settings.betaDisclaimerBannerTitle', 'Beta Disclaimer: ');
__setPath('settings.betaDisclaimerBannerBody', 'Beta builds contain experimental features and sync protocols that may cause uncaught bugs or configuration resets. Use at your own risk; developers are not liable for software issues or device damage.');
__setPath('settings.toastLocatedChangelog', 'Located latest changelog for {channel}');
__setPath('settings.authorDisplayName', 'Kutaze');
__setPath('settings.nearlinkPeripheralSdk', 'SparkLink Peripheral SDK');
__setPath('settings.bilibiliAccount', 'Kutaze (UID: 406295653)');
__setPath('settings.douyinAccount', 'Kutaze (Douyin Feed)');
__setPath('settings.clTag.latestBeta', 'Latest Beta');
__setPath('settings.clTag.latestRelease', 'Latest Stable');
__setPath('settings.clTag.stable', 'Stable');
__setPath('settings.clTag.legacyStable', 'Archive Stable');
__setPath('settings.clTag.stableVer', 'Stable Release');
__setPath('settings.clTag.majorUpdate', 'Major Update');
__setPath('settings.clTag.baseVer', 'Initial Release');
__setPath('settings.clCat.bugfixes', 'Bug Fixes');
__setPath('settings.clCat.featuresOpt', 'New Features & Optimizations');
__setPath('settings.clCat.betaFeatures', 'Beta Exclusive Features');
__setPath('settings.clCat.packaging', 'Installer & Build');
__setPath('settings.clCat.deviceSupport', 'Device Support & Upgrades');
__setPath('settings.clCat.fixesUx', 'Bug Fixes & UX Improvements');
__setPath('settings.clCat.arch', 'Architecture & Channel');
__setPath('settings.clCat.interaction', 'Interaction & Stability');
__setPath('settings.clCat.protocol', 'Fixes & Protocol Alignment');
__setPath('settings.clCat.security', 'Security & Compliance');
__setPath('settings.clCat.newFeatures', 'New Features');
__setPath('settings.clCat.uxPerf', 'UX & Performance');
__setPath('settings.clCat.otaSync', 'OTA & State Sync');
__setPath('settings.clCat.uiI18n', 'UI & Internationalization');
__setPath('settings.clCat.devicePkg', 'Device Support & Packaging');
__setPath('settings.clCat.addedFeatures', 'Added Features');
__setPath('settings.clCat.installPkg', 'Installer & Packaging');
__setPath('settings.clCat.fixUx', 'Fixes & Experience');
__setPath('settings.clCat.channelIso', 'Channel Isolation');
__setPath('settings.clCat.uxOpt', 'UX Optimizations');
__setPath('settings.clCat.coreFeatures', 'Core Features');

// ===== M1-Delta: Magnetic Switch Theme Visuals, RT Stability Zones & Bottom-Out Ref =====
__setPath('appearance.magneticSwitchTitle', 'Magnetic Switch Visuals');
__setPath('appearance.switchStyleCrystal', 'Ice Crystal');
__setPath('appearance.switchStyleCrystalDesc', 'Dual-layer translucent polycarbonate housing with brushed silver magnet and crisp glass highlights.');
__setPath('appearance.switchStyleCad', 'Precision CAD');
__setPath('appearance.switchStyleCadDesc', 'Tiered engineering wireframe strokes with pale ice tint and blueprint magnetic accents.');
__setPath('appearance.switchStyleGlacier', 'Glacier Frosted');
__setPath('appearance.switchStyleGlacierDesc', 'Glacier blue translucent housing paired with frosted white stem and cobalt magnetic core.');
__setPath('appearance.switchShowGrid', 'Show Dot Reference Grid');
__setPath('appearance.switchShowHall', 'Show Hall Sensor & Flux');
__setPath('appearance.toastSwitchStyleUpdated', 'Magnetic switch style switched to: {style}');
__setPath('appearance.toastSwitchGridUpdated', 'Dot reference grid setting updated');
__setPath('appearance.toastSwitchHallUpdated', 'Hall sensor & flux lines setting updated');
__setPath('performance.rtZoneExtreme', 'Extreme');
__setPath('performance.rtZoneBalanced', 'Balanced');
__setPath('performance.rtZoneStable', 'Stable');
__setPath('calibration.bottomOutRef', 'Calibrated Bottom');

// ===== Auto-Switch Onboard Profile by Foreground App =====
__setPath('autoSwitch.title', 'Auto-Switch Onboard');
__setPath('autoSwitch.shortTitle', 'Auto Profile Switch');
__setPath('autoSwitch.manageBtn', 'App Auto-Switch');
__setPath('autoSwitch.manageTitle', 'Manage Automatic Foreground App Switching');
__setPath('autoSwitch.on', 'ON');
__setPath('autoSwitch.off', 'OFF');
__setPath('autoSwitch.enabledStatus', 'Active');
__setPath('autoSwitch.disabledStatus', 'Off');
__setPath('autoSwitch.enableMaster', 'Auto-Switch Onboard');
__setPath('autoSwitch.enableNotify', 'Switch Toast');
__setPath('autoSwitch.fallbackLabel', 'Fallback');
__setPath('autoSwitch.fallbackDefault', 'Default Desktop');
__setPath('autoSwitch.fallbackKeep', 'Keep Current');
__setPath('autoSwitch.tutorialTitle', 'How it works');
__setPath('autoSwitch.tutorialBody', 'Uses a zero-polling native Windows event watcher to detect foreground windows and switch your keyboard onboard slot instantaneously (zero Flash wear). Unmatched windows follow your Fallback policy.');
__setPath('autoSwitch.defaultDesktopTitle', 'Default (Desktop)');
__setPath('autoSwitch.defaultDesktopDesc', 'Onboard slot restored when no game or app rule matches');
__setPath('autoSwitch.addCardTitle', 'Add Game / App');
__setPath('autoSwitch.addCardDesc', 'Pick from installed apps, active windows, or a local .exe');
__setPath('autoSwitch.pickerTitle', 'Add Game / Application');
__setPath('autoSwitch.tabInstalled', 'Installed Apps');
__setPath('autoSwitch.tabActiveRecent', 'Active & Recent');
__setPath('autoSwitch.searchPlaceholder', 'Search game, app name, or .exe...');
__setPath('autoSwitch.refreshBtn', 'Refresh');
__setPath('autoSwitch.scanning', 'Scanning applications...');
__setPath('autoSwitch.emptyInstalled', 'No additional installed apps found. Use "Browse .exe" below to add manually.');
__setPath('autoSwitch.emptyActive', 'No active or recent foreground apps captured yet');
__setPath('autoSwitch.switchWindowHint', 'Switch to any window to capture it automatically in the list above for one-click adding');
__setPath('autoSwitch.browseExeBtn', 'Browse Local .exe');
__setPath('autoSwitch.manualAddBtn', 'Enter .exe Manually');
__setPath('autoSwitch.manualNamePlaceholder', 'Display name (e.g. VALORANT)');
__setPath('autoSwitch.manualExePlaceholder', 'Executable name (e.g. VALORANT.exe)');
__setPath('autoSwitch.confirmAdd', 'Add');
__setPath('autoSwitch.cancel', 'Cancel');
__setPath('autoSwitch.addAction', 'Add');
__setPath('autoSwitch.addedBadge', 'Added');
__setPath('autoSwitch.activeNow', 'Active');
__setPath('autoSwitch.slotLabel', 'Target Onboard Slot');
__setPath('autoSwitch.unassignedSlot', 'Unassigned');
__setPath('autoSwitch.deleteRuleTitle', 'Remove app rule');
__setPath('autoSwitch.rulesCountBadge', '{count} rules');
__setPath('autoSwitch.bannerTitle', 'Auto-Switch Onboard Slot by Foreground App');
__setPath('autoSwitch.bannerDesc', 'Zero-polling native window watcher with instant RAM slot switching and zero background GPU load.');
__setPath('autoSwitch.bannerAction', 'Configure Rules');
__setPath('autoSwitch.tooltipRuleActive', 'Matched: {app} -> {slot}');
__setPath('autoSwitch.tooltipDesktopActive', 'Default Desktop slot: {slot}');
__setPath('autoSwitch.tooltipReady', 'Enabled ({count} rules), watching foreground window');
__setPath('autoSwitch.tooltipOff', 'Disabled — click ON to enable auto profile switching');
__setPath('autoSwitch.toastAdded', 'Added auto-switch rule: {name}');
__setPath('autoSwitch.toastRemoved', 'Removed rule: {name}');
__setPath('autoSwitch.toastEnabled', 'Automatic app profile switching enabled');
__setPath('autoSwitch.toastDisabled', 'Automatic app profile switching disabled');
__setPath('autoSwitch.notifyTitle', 'Onboard Profile Switched');
__setPath('autoSwitch.notifyRuleBody', '{app} -> {slot}');
__setPath('autoSwitch.notifyFallbackBody', 'Default (Desktop) -> {slot}');
__setPath('autoSwitch.sourceRunning', 'Running');
__setPath('autoSwitch.sourceRecent', 'Recent');
__setPath('autoSwitch.configuringDevice', 'Target Keyboard');
__setPath('autoSwitch.configuringDeviceHint', 'Select keyboard to configure desktop default and new app bindings');
__setPath('autoSwitch.targetDeviceLabel', 'Linked Device');
__setPath('autoSwitch.allDevices', 'All Connected Devices');
__setPath('autoSwitch.deviceConnected', 'Connected');
__setPath('autoSwitch.deviceOffline', 'Offline');
__setPath('autoSwitch.allKeyboardsTab', 'All Keyboards');
__setPath('autoSwitch.deviceCountBadge', '{count} Keyboards');
__setPath('autoSwitch.keyboardRuleCount', '{count}');
__setPath('autoSwitch.defaultDesktopMultiDesc', 'Each keyboard restores its own desktop onboard slot when no app rule matches');
__setPath('autoSwitch.currentDrivingBadge', 'Active');
__setPath('autoSwitch.bindingTargetHint', 'New apps will bind to: {device}');
__setPath('autoSwitch.deviceManageBtn', 'Manage Devices');
__setPath('autoSwitch.deviceManagerTitle', 'Auto-Switch Device Manager');
__setPath('autoSwitch.deviceManagerDesc', 'Manage connected keyboards and offline keyboards with saved rules; removing offline records hides them.');
__setPath('autoSwitch.deviceManagerEmpty', 'No connected keyboards or saved device records');
__setPath('autoSwitch.deviceOfflineRecordBadge', 'Saved Offline');
__setPath('autoSwitch.deviceDefaultSummary', '{count} rules · Default: {slot}');
__setPath('autoSwitch.viewDeviceRules', 'View Rules');
__setPath('autoSwitch.removeDeviceRecord', 'Remove Record');
__setPath('autoSwitch.deviceOnlineProtected', 'Connected');
__setPath('autoSwitch.toastDeviceRemoved', 'Removed saved records for "{name}"');
__setPath('autoSwitch.noOfflineRecordsNote', 'All listed keyboards are currently connected with no stale offline records.');
__setPath('autoSwitch.noConnectedDevicesEmpty', 'No keyboard connected. Connect a keyboard to configure its default desktop slot.');
__setPath('autoSwitch.noDeviceConnectedBadge', 'No Keyboard Connected');


// ── Multi-Vendor Mouse Workspace (MCHOSE Mouse) ──
__setPath('mouse.tabDpi', 'DPI Settings');
__setPath('mouse.tabButtons', 'Button Mapping');
__setPath('mouse.tabSensor', 'Sensor & Performance');
__setPath('mouse.tabSettings', 'Power & Device');
__setPath('mouse.categoryBadge', 'Gaming Mouse');
__setPath('mouse.btnLeft', 'Left Click');
__setPath('mouse.btnRight', 'Right Click');
__setPath('mouse.btnMiddle', 'Middle');
__setPath('mouse.btnForward', 'Forward');
__setPath('mouse.btnBack', 'Back');
__setPath('mouse.btnDpi', 'DPI Button');
__setPath('mouse.dpiStagesTitle', 'DPI Stages');
__setPath('mouse.dpiStagesDesc', '{count} / {max} stages enabled. Click any stage card to activate.');
__setPath('mouse.decreaseStage', 'Decrease DPI stage count');
__setPath('mouse.increaseStage', 'Increase DPI stage count');
__setPath('mouse.xyIndependent', 'Independent X/Y DPI');
__setPath('mouse.xyIndependentDesc', 'Set horizontal (X) and vertical (Y) sensitivity separately');
__setPath('mouse.stageFineTune', 'Stage {stage} Fine-Tuning');
__setPath('mouse.indicatorColorFixed', 'Fixed Hardware LED Color');
__setPath('mouse.stepLabel', 'Step {step}');
__setPath('mouse.dpiXAxis', 'X-Axis DPI (Horizontal)');
__setPath('mouse.dpiYAxis', 'Y-Axis DPI (Vertical)');
__setPath('mouse.dpiValue', 'DPI Sensitivity');
__setPath('mouse.actionGroupMouse', 'Mouse');
__setPath('mouse.actionGroupDpi', 'DPI / Profile');
__setPath('mouse.actionGroupMedia', 'Media');
__setPath('mouse.actionGroupKeyboard', 'Keyboard & Combos');
__setPath('mouse.actionGroupDisable', 'Disable');
__setPath('mouse.resetButtons', 'Reset Buttons');
__setPath('mouse.editingButton', 'Editing Button:');
__setPath('mouse.pollingRateTitle', 'USB / 2.4G Polling Rate');
__setPath('mouse.lodTitle', 'Lift-Off Distance (LOD)');
__setPath('mouse.lodDesc', 'Height threshold at which the sensor stops tracking when lifted');
__setPath('mouse.debounceTitle', 'Independent Left/Right Debounce');
__setPath('mouse.leftDebounce', 'Left Debounce (ms)');
__setPath('mouse.rightDebounce', 'Right Debounce (ms)');
__setPath('mouse.sensorModeTitle', 'Sensor Performance Mode');
__setPath('mouse.sensorModePerf', 'Performance');
__setPath('mouse.sensorModeEsports', 'Esports');
__setPath('mouse.sensorModeUltra', 'Ultra');
__setPath('mouse.rotationAngle', 'Sensor Angle Rotation');
__setPath('mouse.motionSyncDesc', 'Sync sensor reads with USB polling for smoother tracking');
__setPath('mouse.angleSnapping', 'Angle Snapping');
__setPath('mouse.angleSnappingDesc', 'Smooth micro-jitter along straight horizontal or vertical strokes');
__setPath('mouse.rippleControl', 'Ripple Control');
__setPath('mouse.rippleControlDesc', 'Suppress optical jitter ripple at high DPI levels');
__setPath('mouse.glassMode', 'Glass Mode');
__setPath('mouse.glassModeDesc', 'Optimize tracking for glass mousepads (switches LOD to highest)');
__setPath('mouse.powerAndSleep', 'Battery & Sleep Policy');
__setPath('mouse.neverSleep', 'Never Sleep');
__setPath('mouse.neverSleepDesc', 'Keep sensor active continuously (increases wireless battery draw)');
__setPath('mouse.sleepTimeout', 'Auto-Sleep Countdown');
__setPath('mouse.onboardProfiles', 'Onboard Profiles');
__setPath('mouse.onboardProfilesDesc', 'Stored directly on the mouse onboard memory');
__setPath('mouse.profileSlot', 'Profile {n}');
__setPath('mouse.deviceFirmwareInfo', 'Firmware & Channel Info');
__setPath('mouse.mouseFirmware', 'Mouse Firmware');
__setPath('mouse.receiverFirmware', 'Receiver Firmware');
__setPath('mouse.connectionChannel', 'Connection Channel');
__setPath('mouse.modeWired', 'USB Wired');
__setPath('mouse.mode24g', '2.4G Wireless');
__setPath('mouse.snCompatLabel', 'Connection Status');
__setPath('mouse.noSnCompatible', 'Hardware Ready');
__setPath('mouse.factoryResetTitle', 'Mouse Factory Reset');
__setPath('mouse.factoryResetDesc', 'Reset DPI stages, button bindings, and sensor settings to factory defaults');
__setPath('mouse.factoryResetBtn', 'Factory Reset');
__setPath('mouse.factoryResetConfirmTitle', 'Confirm Mouse Factory Reset');
__setPath('mouse.factoryResetConfirmBody', 'This will reset onboard mouse profiles to factory defaults. Continue?');
__setPath('mouse.syncFromHardware', 'Sync Hardware');
__setPath('mouse.writeFailed', 'Failed to write to mouse hardware');
__setPath('mouse.pollingRateUpdated', 'Mouse polling rate set to {rate}Hz');
__setPath('mouse.buttonUpdated', 'Mouse button mapping saved to onboard memory');
__setPath('mouse.buttonsResetSuccess', 'Mouse button mappings restored to defaults');
__setPath('mouse.profileSwitched', 'Switched to mouse onboard Profile {n}');
__setPath('mouse.factoryResetSuccess', 'Mouse restored to factory defaults');
__setPath('mouse.moldSectionTitle', 'Mouse Display Mold');
__setPath('mouse.moldSectionHint', 'Syncs live across Home cards and Mouse Remapping workbench');
__setPath('mouse.moldSwitchedToast', 'Switched mouse mold');
__setPath('mouse.moldClickSelect', 'Select');
__setPath('mouse.moldGpwName', 'Rounded Symmetric (GPW-Style)');
__setPath('mouse.moldGpwShort', 'Rounded Sym');
__setPath('mouse.moldGpwDesc', 'Classic rounded front arch, split main buttons and smooth symmetric rear curve.');
__setPath('mouse.moldViperName', 'Sharp Symmetric (Viper-Style)');
__setPath('mouse.moldViperShort', 'Sharp Sym');
__setPath('mouse.moldViperDesc', 'Signature recessed center bridge, sharp angled front shoulders and balanced esports waist.');
__setPath('mouse.unifiedDebounce', 'Button Debounce Time');
__setPath('mouse.tabDockLighting', 'Dock Lighting');
__setPath('mouse.companionDockBadge', 'MagDock');
__setPath('mouse.dockConnectFailed', 'Failed to connect companion MagDock, please retry');

// ── MCHOSE Magnetic Keyboard Workspace ──
__setPath('mchose.sideSaberLeft', 'Left 10-LED Saber Strip');
__setPath('mchose.sideSaberRight', 'Right 10-LED Saber Strip');
__setPath('mchose.lightZoneMain', 'Main Backlight');
__setPath('mchose.lightZoneSide', 'Side Saber Ambient');
__setPath('mchose.customPaintHint', 'Custom Mode: click any key or side LED above to paint color');
__setPath('mchose.lightEffectList', 'Lighting Effects');
__setPath('mchose.lightBrightness', 'Brightness');
__setPath('mchose.lightSpeed', 'Effect Speed');
__setPath('mchose.lightDirection', 'Direction');
__setPath('mchose.dirForward', 'Forward');
__setPath('mchose.dirReverse', 'Reverse');
__setPath('mchose.rainbowMode', 'Rainbow / Spectrum');
__setPath('mchose.rainbowModeDesc', 'Cycle full RGB spectrum automatically, or disable for single color');
__setPath('mchose.colorPalette', 'Color Palette');
__setPath('mchose.pickCustomColor', 'Custom Color');
__setPath('mchose.berserkV3Badge', 'Berserk 3.0 · 0.001mm');
__setPath('mchose.actuationPointTitle', 'Actuation Point (AP)');
__setPath('mchose.topDeadzone', 'Top Deadzone');
__setPath('mchose.bottomDeadzone', 'Bottom Deadzone');
__setPath('mchose.rtModeTitle', 'Rapid Trigger (RT)');
__setPath('mchose.rtOff', 'Off');
__setPath('mchose.rtStandard', 'Standard RT');
__setPath('mchose.rtContinuous', 'Continuous RT');
__setPath('mchose.berserkModeV3', 'Berserk Mode 3.0');
__setPath('mchose.berserkModeV3Desc', 'Unlock 0.001mm ultra-fine RT step precision');
__setPath('mchose.rtSeparate', 'Separate Press/Release');
__setPath('mchose.rtPressSensitivity', 'Press Sensitivity');
__setPath('mchose.rtReleaseSensitivity', 'Release Sensitivity');
__setPath('mchose.rtSensitivity', 'RT Sensitivity');
__setPath('mchose.switchSelectorTitle', 'Magnetic Switch Selection');
__setPath('mchose.mchoseSwitchLibrary', 'MCHOSE Switch Library');
__setPath('mchose.hallCalibrationTitle', 'Hall Calibration & Live Travel');
__setPath('mchose.liveTravelTest', 'Live Travel Test');
__setPath('mchose.currentPressTravel', 'Current Press Travel');
__setPath('mchose.startCalibration', 'Start Calibration');
__setPath('mchose.finishCalibration', 'Finish & Save');
__setPath('mchose.restartCalibration', 'Restart');
__setPath('mchose.calibratingHint', 'Press and release keys fully to bottom out');
__setPath('mchose.layerWinDefault', 'Win Default');
__setPath('mchose.layerWinFn', 'Win Fn');
__setPath('mchose.layerMacDefault', 'Mac Default');
__setPath('mchose.layerMacFn', 'Mac Fn');
__setPath('mchose.pickKeyOnCanvasHint', 'Select a key on the keyboard above');
__setPath('mchose.keyCatBasic', 'Standard Keys');
__setPath('mchose.keyCatCombos', 'Combos & Modifiers');
__setPath('mchose.keyCatMedia', 'Media');
__setPath('mchose.keyCatMouse', 'Mouse Emulation');
__setPath('mchose.advSocd', 'SOCD');
__setPath('mchose.advSocdDesc', 'Resolve opposing directional inputs by priority for instant counter-strafing');
__setPath('mchose.advRs', 'Rapid Shift');
__setPath('mchose.advRsDesc', 'Compare real-time depth of paired keys; deeper press wins');
__setPath('mchose.advLt', 'Layer / Dual Trigger');
__setPath('mchose.advLtDesc', 'Paired dual-trigger or hold layer switching');
__setPath('mchose.advDks', 'Dynamic Keystroke');
__setPath('mchose.advDksDesc', 'Trigger up to 4 actions at distinct press/release travel points');
__setPath('mchose.advMt', 'Mod-Tap');
__setPath('mchose.advMtDesc', 'Different outputs for tap vs hold');
__setPath('mchose.advTgl', 'Toggle Switch');
__setPath('mchose.advTglDesc', 'Tap once to hold continuously, tap again to release');
__setPath('mchose.advClearAll', 'Clear All');
__setPath('mchose.advPairKeyLabel', 'Paired Key');
__setPath('mchose.advSocdPriority', 'SOCD Priority');
__setPath('mchose.socdLastWin', 'Last Input Wins');
__setPath('mchose.socdNeutral', 'Neutral');
__setPath('mchose.socdKey1Win', 'Primary Key Wins');
__setPath('mchose.socdKey2Win', 'Paired Key Wins');
__setPath('mchose.advMtHoldTime', 'Hold Threshold');
__setPath('mchose.advStartTest', 'Test Binding');
__setPath('mchose.advStopTest', 'Stop Test');
__setPath('mchose.advAddBinding', 'Save Advanced Key');
__setPath('mchose.advTestWaiting', 'Press keys on your keyboard to observe live events...');
__setPath('mchose.advBoundList', 'Active Advanced Keys');
__setPath('mchose.advEmptyTitle', 'No Advanced Keys Configured (0/40)');
__setPath('mchose.advEmptyDesc', 'Pick a key above to add bindings, or clear all down to 0');
__setPath('mchose.pollingRateTitle', 'USB Polling Rate');
__setPath('mchose.rate16kUsb3Hint', '16KHz requires a USB 3.0 port and enhanced high-rate mode');
__setPath('mchose.rtStabilityTitle', 'RT Stability Filter (1-15)');
__setPath('mchose.stabilityAndProtection', 'Stability & Protection');
__setPath('mchose.antiMistouchDebounce', 'Anti-Mistouch / Debounce');
__setPath('mchose.antiMistouchDebounceDesc', 'Suppress accidental triggers under ultra-sensitive actuation');
__setPath('mchose.bottomRtStable', 'Bottom RT Stabilization');
__setPath('mchose.bottomRtStableDesc', 'Prevent unintended release while holding a key bottomed out');
__setPath('mchose.adaptiveCalibV2', 'Adaptive Calibration 2.0');
__setPath('mchose.adaptiveCalibV2Desc', 'Continuously compensate magnetic flux and thermal drift');
__setPath('mchose.systemAndSleep', 'System Locks & Sleep');
__setPath('mchose.winLock', 'Win Key Lock');
__setPath('mchose.macMode', 'Mac Layout Mode');
__setPath('mchose.sleepTimer', 'Auto-Sleep Timer');
__setPath('mchose.neverSleep', 'Never Sleep');
__setPath('mchose.perfAutoSaveHint', 'All performance changes write directly to onboard keyboard memory and persist across PCs');
__setPath('mchose.settingsChannelAndFw', 'Protocol Channel & Firmware');
__setPath('mchose.protocolChannel', 'WebHID Channel');
__setPath('mchose.firmwareVersion', 'Firmware Version');
__setPath('mchose.usb3HighRateStatus', 'USB Port Speed');
__setPath('mchose.noSnCompatTitle', 'Direct Hardware Link Ready');
__setPath('mchose.noSnCompatDesc', 'Your MCHOSE keyboard is connected with live hardware sync to onboard flash memory.');
__setPath('mchose.noSnVerifiedBadge', 'Hardware Ready');
__setPath('mchose.onboardProfileLabel', 'Onboard Slot');
__setPath('mchose.syncFromHardware', 'Sync Hardware');
__setPath('mchose.factoryResetTitle', 'Keyboard Factory Reset');
__setPath('mchose.factoryResetDesc', 'Reset current onboard slot P{slot} or restore all onboard slots');
__setPath('mchose.resetCurrentSlot', 'Reset P{slot}');
__setPath('mchose.resetAllSlots', 'Reset All');
__setPath('mchose.factoryResetConfirmTitle', 'Confirm MCHOSE Keyboard Factory Reset');
__setPath('mchose.factoryResetSlotBody', 'Reset onboard slot P{slot} trigger, lighting, keybinds, and advanced keys to factory defaults?');
__setPath('mchose.factoryResetAllBody', 'Reset all onboard profile slots to factory defaults?');
__setPath('mchose.factoryResetSuccess', 'MCHOSE keyboard restored to factory defaults');
__setPath('mchose.writeFailed', 'Failed to write to MCHOSE keyboard');
__setPath('mchose.berserkEnabledToast', 'Berserk Mode 3.0 enabled (0.001mm step)');
__setPath('mchose.berserkDisabledToast', 'Berserk Mode 3.0 disabled');
__setPath('mchose.switchUpdatedToast', 'Magnetic switch updated for selected keys');
__setPath('mchose.calibStartedToast', 'Calibration started — press and release keys to bottom out');
__setPath('mchose.calibFinishedToast', 'Calibration completed and saved');
__setPath('mchose.keybindUpdatedToast', 'Key remap written to onboard memory');
__setPath('mchose.keybindResetToast', 'Key restored to default mapping');
__setPath('mchose.advSavedToast', 'Advanced key saved to onboard memory');
__setPath('mchose.advClearedAllToast', 'Cleared all advanced keys (0/40)');
__setPath('mchose.pollingRateUpdated', 'Keyboard polling rate set to {rate}Hz');
__setPath('mchose.profileSwitchedToast', 'Switched to MCHOSE onboard Profile P{slot}');
__setPath('mchose.calibModalTitle', 'Full-Key Demagnetization & Hall Calibration');
__setPath('mchose.calibModalSubtitle', 'Press each key to bottom-out and release to calibrate Hall zero-point and full travel');
__setPath('mchose.calibStatusLabel', 'Calibration Status');
__setPath('mchose.calibActiveState', 'Sampling Active');
__setPath('mchose.calibIdleState', 'Ready to Calibrate');
__setPath('mchose.calibStepGuide', 'Click Start Calibration, press each key fully to bottom out and release; calibrated keys turn green. Click Finish & Save when done.');
__setPath('mchose.calibLegendPending', 'Pending');
__setPath('mchose.calibLegendPressed', 'Pressing');
__setPath('mchose.calibLegendDone', 'Calibrated');
__setPath('mchose.selectKeysFirstTip', 'Select keys on the keyboard canvas above first.');
__setPath('mchose.topDeadzoneDesc', 'Top anti-mistouch buffer zone before actuation begins');
__setPath('mchose.deadzoneRecommendTip', 'Esports recommendation: 0.10mm ~ 0.15mm for crisp yet stable actuation');
__setPath('mchose.bottomDeadzoneDesc', 'Bottom hold buffer zone to prevent accidental release at bottom-out');
__setPath('mchose.bottomDeadzoneTip', 'Increase bottom deadzone if held keys drop input at bottom-out');
__setPath('mchose.extremeZeroDeadzone', 'Extreme 0.00mm Zero Deadzone');
__setPath('mchose.zeroDeadzoneWarn', 'Zero deadzone delivers minimal latency but requires stable Hall calibration. Run full-key calibration first.');
__setPath('mchose.currentApplyScope', 'Target Keys');
__setPath('mchose.deadzoneStatusSummary', 'Deadzone Summary');
__setPath('mchose.realtimeWriteChip', 'Synced to Onboard');
__setPath('mchose.backToTrigger', 'Back to Trigger');
__setPath('mchose.layerSelector', 'Keymap Layer');
__setPath('mchose.spaceMultiLedTitle', 'GT 75 4 Independent Spacebar LEDs (Left-click paint / Right-click erase)');
__setPath('mchose.paintAllDoneToast', 'Painted all LEDs in active zone');
__setPath('mchose.clearPaintDoneToast', 'Cleared custom per-key colors');
__setPath('mchose.standardApMode', 'Standard Trigger (AP)');
__setPath('mchose.switchStageHint', 'Showing per-key switch assignments — select keys above and pick a switch below');
__setPath('mchose.lightingStagePaintHint', 'Left-click or drag keys / side LEDs to paint · Right-click to erase');
__setPath('mchose.keybindsStageHint', 'Click a keycap above to select, then pick a target keycode below');
__setPath('mchose.selectedKeysLabel', 'Selected Keys');
__setPath('mchose.lightZoneSelector', 'Lighting Zone');
__setPath('mchose.spaceMultiLedBtn', 'Space 4-LED');
__setPath('mchose.paintAllKeys', 'Paint Zone');
__setPath('mchose.clearPaint', 'Clear Paint');
__setPath('mchose.switchCatalogBrowseOnlyToast', 'Reference entry in MCHOSE switch library; GT 75 firmware writes factory calibrated switches only (Default / Shanhai / Taishan).');
__setPath('mchose.switchBrandTitle', 'MCHOSE Switch Brands');
__setPath('mchose.switchIsoHint', 'Built-in MCHOSE Hall switch travel curve library for accurate actuation calibration.');
__setPath('mchose.searchSwitchPlaceholder', 'Search switch name, brand, tag, travel...');
__setPath('mchose.switchApplyTarget', 'Target:');
__setPath('mchose.noSwitchFound', 'No matching MCHOSE magnetic switches found');
__setPath('mchose.fwSupportedBadge', 'Supported');
__setPath('mchose.catalogRefBadge', 'Reference');
__setPath('mchose.openSwitchLibraryTip', 'Open MCHOSE switch library tab');
__setPath('mchose.unlockBerserkHint', 'Enable Berserk Mode to unlock');
__setPath('mchose.lightingSyncEngineMain', 'Hardware Lighting Sync Active · Saved Onboard');
__setPath('mchose.lightingSyncEngineSide', 'Hardware Lighting Sync · Side Saber Saved');
__setPath('mchose.advPrimaryKey', 'Primary');
__setPath('mchose.advKey1Slot', 'Key A (Pick on keyboard above)');
__setPath('mchose.advPickingCanvas', 'Click key above...');
__setPath('mchose.advPickFromCanvas', 'Pick Key');
__setPath('mchose.advQuickPairs', 'Quick Pairs:');
__setPath('mchose.advMtClickKey', 'Tap Key');
__setPath('mchose.advMtHoldKey', 'Hold Key');
__setPath('mchose.advTglTargetKey', 'Toggle Target Key');
__setPath('mchose.dksTargetKeyCol', 'Target Keys (4 Slots)');
__setPath('mchose.dksNoneOption', '-- Unbound --');
__setPath('mchose.calibHistoryCount', 'Previously Calibrated');
__setPath('mchose.calibFocusKeySwitch', 'Focused Key Switch');
__setPath('mchose.calibWaveformTitle', 'Live Hall Travel Waveform (60 Frames)');
__setPath('mchose.calibLegendPrevious', 'Previously Calibrated');
__setPath('mchose.macroEmptySlot', 'Empty');
__setPath('mchose.keyCatLighting', 'Lighting');
__setPath('mchose.keyCatSystem', 'System & Slots');
__setPath('mchose.keyCatMacro', 'Macros');
__setPath('mchose.keyCatSpecial', 'Special & Combos');
__setPath('mchose.keyCatSelector', 'Target Key Category');
__setPath('mchose.searchKeyPlaceholder', 'Search key or action...');
__setPath('mchose.searchKeyResults', 'Results');
__setPath('mchose.noKeyFound', 'No matching keys found');
__setPath('mchose.comboBuilderTitle', 'Custom Combo:');
__setPath('mchose.applyComboBtn', 'Write Combo');
__setPath('mchose.macroSavedToast', 'Macro written to MCHOSE onboard memory');
__setPath('mchose.macroClearedToast', 'Macro slot cleared');
__setPath('mchose.macroModeOnce', 'Run Once');
__setPath('mchose.macroModeHold', 'Loop While Held');
__setPath('mchose.macroModeToggle', 'Toggle Loop');
__setPath('mchose.macroEmptySaveTip', 'Record or insert at least one action before saving');
__setPath('mchose.macroPageTitle', 'Macros / Quick Commands (M0 ~ M15)');
__setPath('mchose.macroPageDesc', 'Shared 8KB onboard macro memory — save and bind any macro under Keybinds -> Macros');
__setPath('mchose.macroSyncFromHw', 'Sync Macros');
__setPath('mchose.macroSlotList', 'Macro Slots');
__setPath('mchose.macroTriggerMode', 'Trigger Mode');
__setPath('mchose.macroStopRecord', 'Stop');
__setPath('mchose.macroStartRecord', 'Record');
__setPath('mchose.macroInsertKey', 'Insert Key');
__setPath('mchose.macroInsertDelay', 'Insert Delay');
__setPath('mchose.macroClearSlot', 'Clear');
__setPath('mchose.macroSaveToHw', 'Save to Device');
__setPath('mchose.macroRecordingHint', 'Recording physical keyboard input... Click Stop and Save to Device when done.');
__setPath('mchose.macroEmptyTitle', 'No macro steps in this slot');
__setPath('mchose.macroEmptyDesc', 'Click Record to capture keystrokes or manually insert keys and delays.');
__setPath('mchose.macroDelayLabel', 'Delay');
__setPath('mchose.macroKeyDown', 'Key Down');
__setPath('mchose.macroKeyUp', 'Key Up');
__setPath('mchose.macroInsertKeyTitle', 'Insert Key Action');
__setPath('mchose.macroSelectKey', 'Select Target Key');
__setPath('mchose.macroActionKind', 'Action Type');
__setPath('mchose.macroBothAction', 'Press + Release');
__setPath('mchose.macroDefaultDelay', 'Default Delay (ms, min 5ms)');
__setPath('mchose.hwSpecOverviewTitle', 'Hardware Specs & Capabilities');
__setPath('mchose.specModelLayout', 'Model & Layout');
__setPath('mchose.specLightingZones', 'Lighting Zones');
__setPath('mchose.specLightingGt75', 'Main RGB + 20 Side Saber LEDs');
__setPath('mchose.specLightingMainOnly', 'Per-Key RGB Backlight');
__setPath('mchose.specPrecision', 'Magnetic Resolution');
__setPath('mchose.specOnboardStorage', 'Onboard Storage');
__setPath('mchose.usageGuideTitle', 'Coexistence & Safety Guide');
__setPath('mchose.usageGuideItem1', 'Read-only inspection coexists with official M HUB; close official M HUB before writing parameters to avoid HID contention.');
__setPath('mchose.usageGuideItem2', 'Run Full-Key Calibration after swapping magnetic switches or enabling 0.001mm Berserk Mode 3.0.');
__setPath('mchose.usageGuideItem3', 'All configuration changes save directly to onboard keyboard memory and persist across PCs.');
__setPath('mchose.calibStudioTitle', 'Full-Key Magnetic Switch Calibration');
__setPath('mchose.calibProgressLabel', 'Progress');
__setPath('mchose.calibCumulativeLabel', 'Cumulative');
__setPath('mchose.calibCollapseGuide', 'Hide Guide');
__setPath('mchose.calibExpandGuide', 'Show Guide');
__setPath('mchose.calibExitBtn', 'Exit');
__setPath('mchose.calibNotesDesc', 'Toggle Hardware Calibration above, then press each key fully to bottom out and release.');
__setPath('mchose.calibStepsDesc', 'Keep keyboard flat during calibration. Click Finish & Save when all required keys turn green.');
__setPath('mchose.calibRawSampleLabel', 'Raw Sample');
__setPath('mchose.sideMultiFuncKeyTip', 'Click to configure left-edge multifunction / RT key');
__setPath('mchose.sideKeyBadge', 'Multi');
__setPath('mchose.calibEmergencyExitToast', 'Forced exit from calibration mode and restored typing input');
__setPath('mchose.profileRenamedToast', 'Onboard profile name saved to keyboard');
__setPath('mchose.profileImportedToast', 'JSON profile imported and written to active slot');
__setPath('mchose.profileSlotsUnit', 'Onboard Slots');
__setPath('mchose.profileSidebarTip', 'Click for Profile Center, hover for quick slot switch');
__setPath('mchose.profileQuickSwitchTitle', 'Quick Switch Onboard Profile');
__setPath('mchose.profileHwInstantBadge', 'Hardware Instant');
__setPath('mchose.profileSwitchNow', 'Switch');
__setPath('mchose.profileOpenCenterBtn', 'Open Profile Management Center');
__setPath('mchose.profileExportedToast', 'Exported active onboard profile to JSON');
__setPath('mchose.profileExportFailToast', 'Failed to export profile');
__setPath('mchose.profileImportInvalidToast', 'Invalid MCHOSE profile JSON file');
__setPath('mchose.profileCenterTitle', 'MCHOSE Onboard Profile Center');
__setPath('mchose.profileCenterDesc', 'Manage onboard hardware slots and local custom profiles with instant switch, rename, import and export');
__setPath('mchose.profileImportBtn', 'Import JSON');
__setPath('mchose.profileExportBtn', 'Export Active');
__setPath('mchose.renameSlotTip', 'Rename onboard slot');
__setPath('mchose.profileActiveBadge', 'Active');
__setPath('mchose.profileSlotIdLabel', 'Onboard Channel');
__setPath('mchose.profileSyncedHw', 'Active on Device');
__setPath('mchose.profileStandby', 'Standby Slot');
__setPath('mchose.profileInUse', 'In Use');
__setPath('mchose.profileHwSyncNoteTitle', 'Hardware Sync & Onboard Name Storage');
__setPath('mchose.profileHwSyncNoteDesc', 'Switching writes immediately to onboard flash; custom slot names persist in keyboard memory across PCs.');
__setPath('mchose.deviceReadyBadge', 'Hardware Ready');
__setPath('mchose.highRateContinueSwitchBtn', 'Installed, Switch to 16KHz');
__setPath('mchose.highRateDriverDesktopOnlyToast', 'Please launch the driver installer from the desktop app');
__setPath('mchose.highRateDriverLaunchedToast', 'Launched 16K USB 3.0 driver installer');
__setPath('mchose.highRateDriverNotFoundToast', '16k-USB3.0.exe driver installer not found');
__setPath('mchose.highRateModalDesc', 'High-rate enhanced mode is not yet active. Please run the bundled 16k-USB3.0.exe driver installer and plug your keyboard into a motherboard USB 3.0 port.');
__setPath('mchose.highRateModalLead', '16KHz requires a USB 3.0 port and the dedicated high-rate driver');
__setPath('mchose.highRateModalTitle', '16KHz USB 3.0 Driver Setup Guide');
__setPath('mchose.highRateReadyBadge', 'Ready');
__setPath('mchose.highRateRunInstallerBtn', 'Run 16k-USB3.0.exe Installer');
__setPath('mchose.install16kDriverBtn', 'Install 16K USB3.0 Driver');
__setPath('mchose.lightStatusOff', 'Off');
__setPath('mchose.lightingHwDirectHint', 'Parameters sync live to hardware · Click any key to enter custom per-key paint mode');
__setPath('mchose.lightingHwStatusMain', 'Active Lighting');
__setPath('mchose.lightingHwStatusSide', 'Side Saber Lighting');
__setPath('mchose.onboardHardwareSlotsBadge', '{count} Onboard Slots');
__setPath('mchose.onboardSlotShort', 'Onboard Slot #{slot}');
__setPath('mchose.profileLocalCreatedToast', 'Saved active board configuration to Local Library');
__setPath('mchose.profileLocalDeletedToast', 'Deleted local profile');
__setPath('mchose.profileLocalImportedToast', 'Imported profile into Local Library');
__setPath('mchose.profileOverrideSlotTip', 'Import JSON to overwrite this onboard slot');
__setPath('mchose.settings16kDriverDesc', 'Before enabling 16KHz polling, connect to a motherboard USB 3.0 port and run the bundled 16k-USB3.0.exe installer');
__setPath('mchose.settings16kDriverTitle', '16KHz USB 3.0 High-Rate Driver Utility');
__setPath('mchose.specKeyCountLabel', 'Layout');
__setPath('mchose.writeLocalToSlotDesc', 'Choose a target onboard hardware slot to apply this local profile:');
__setPath('mchose.writeLocalToSlotTitle', 'Write to Onboard Slot');
__setPath('mchose.writeToBoardBtn', 'Write to Board');
__setPath('mchose.keyRemappedBadge', 'Mapped');
__setPath('mchose.hoverKeyGuideTip', 'Hover any keycap to inspect its full hardware parameters');
__setPath('mchose.legendContinuousRt', 'Continuous RT');
__setPath('mchose.defaultSwitchName', 'Default Switch');
__setPath('mchose.hoverKeyPrefix', 'Key');
__setPath('mchose.hoverPillContinuousRt', 'Continuous RT');
__setPath('mchose.hoverPillRtOn', 'RT On');
__setPath('mchose.hoverPillRtOff', 'RT Off');
__setPath('mchose.hoverKeyDefaultBadge', 'Default');
__setPath('mchose.hoverRowSwitch', 'Switch');
__setPath('mchose.hoverRowAp', 'Actuation (AP)');
__setPath('mchose.hoverRowRt', 'Rapid Trigger (RT)');
__setPath('mchose.hoverRtContinuousLabel', 'Continuous RT');
__setPath('mchose.hoverRtEnabledLabel', 'Enabled');
__setPath('mchose.hoverRtDisabledLabel', 'Disabled');
__setPath('mchose.hoverRowRtPress', 'RT Press');
__setPath('mchose.hoverRowRtRelease', 'RT Release');
__setPath('mchose.hoverRowDeadzone', 'Deadzone (Top/Bot)');
__setPath('mchose.hoverDzTopPrefix', 'Top');
__setPath('mchose.hoverDzBotPrefix', 'Bot');
__setPath('mchose.hoverRowDebounce', 'Hardware Debounce');
__setPath('mchose.hoverDebounceOn', 'Enabled');
__setPath('mchose.hoverDebounceOff', 'Off');
__setPath('mchose.hoverRowPollingPrecision', 'Polling / Precision');
__setPath('mchose.hoverPrecisionBerserk', '0.001mm Fury');
__setPath('mchose.hoverPrecisionStd', 'Standard');
__setPath('mchose.hoverRowLayer', 'Active Layer');
__setPath('mchose.hoverRowMapped', 'Mapped Action');
__setPath('mchose.hoverRowOriginal', 'Factory Key');
__setPath('mchose.connectionAndBatteryLabel', 'Connection & Battery');
__setPath('mchose.specSwitchArchLabel', 'Switch Type');
__setPath('mchose.specMechanicalSwitchVal', 'Mechanical · Hot-Swappable');
__setPath('mchose.modeBluetooth', 'Bluetooth');
__setPath('mchose.hoverMechKeyBadge', 'Mechanical Key');
__setPath('mchose.hoverDefaultPrefix', 'Default');
__setPath('mchose.hoverRowAdvanced', 'Advanced Key');
__setPath('mchose.hoverAdvancedNone', 'None');
__setPath('mchose.hoverRowPollingConn', 'Polling / Connection');
__setPath('mchose.specLightingMainAndSide', 'Per-Key RGB + Side Strip');
__setPath('mchose.lightZoneSideStrip', 'Side Ambient Strip');

// ── Companion Magnetic Dock (MCHOSE MagDock) ──
__setPath('dock.categoryBadge', 'Magnetic Dock');
__setPath('dock.tabLighting', 'Ambient Lighting');
__setPath('dock.tabSettings', 'Dock Settings');
__setPath('dock.lightingModeTitle', 'Dock Ambient Lighting');
__setPath('dock.deviceInfoTitle', 'Dock Hardware Info');
__setPath('dock.factoryResetTitle', 'Factory Reset');
__setPath('dock.factoryResetDesc', 'Restore dock ambient lighting settings to factory defaults');
__setPath('dock.factoryResetConfirmTitle', 'Confirm Factory Reset');
__setPath('dock.factoryResetConfirmBody', 'This will restore the magnetic dock lighting to factory defaults. Continue?');
__setPath('dock.factoryResetSuccess', 'Magnetic dock restored to factory defaults');
__setPath('dock.ledZoneLabel', 'LED Zones');
__setPath('dock.flowDirection', 'Flow Direction');
__setPath('dock.directionForward', 'Clockwise');
__setPath('dock.directionReverse', 'Counter-CW');
__setPath('dock.effectLoop', 'Color Loop');
__setPath('dock.effectStar', 'Starlight');
__setPath('dock.effectMusic', 'Music Sync');
export default __loc;
