; Script generated for Inno Setup 6
#define MyAppName "OpenFlux Hub"
#ifndef MyAppVersion
#define MyAppVersion "1.3.0"
#endif
#ifndef MyAppPeVersion
#define MyAppPeVersion "1.3.0.0"
#endif
#define MyAppPublisher "Kutaze"
#define MyAppURL "https://github.com/OpenFlux-Hub/openflux-hub"
#define MyAppExeName "OpenFlux-Hub.exe"
#ifndef MyAppSourceDir
  #define MyAppSourceDir "..\..\软件本体"
#endif
#ifndef MyOutputDir
  #define MyOutputDir "..\..\installers\release\V1.3.0"
#endif
; 输出文件名可自定义（Beta 通道为 OpenFlux-Hub_Setup_beta0.YY.MM.DD）
#ifndef MyOutputBaseName
  #define MyOutputBaseName "OpenFlux-Hub_Setup_v" + MyAppVersion
#endif

[Setup]
; NOTE: The value of AppId uniquely identifies this application.
AppId={{E6B5D71C-6B3A-4F91-9F95-3129486260B1}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
VersionInfoVersion={#MyAppPeVersion}
VersionInfoTextVersion={#MyAppVersion}
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppPeVersion}
VersionInfoProductTextVersion={#MyAppVersion}
VersionInfoCompany=OpenFlux Hub
VersionInfoCopyright=Copyright (C) 2026 OpenFlux Hub
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\{#MyAppName}
DisableProgramGroupPage=yes
OutputDir={#MyOutputDir}
OutputBaseFilename={#MyOutputBaseName}
SetupIconFile=..\electron\icon.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
CloseApplications=force
UninstallDisplayIcon={app}\{#MyAppExeName}
PrivilegesRequiredOverridesAllowed=commandline dialog

[Languages]
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "startmenuicon"; Description: "创建开始菜单快捷方式(&S)"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#MyAppSourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "locales\*,_dedupe_backup_*,_dedupe_backup_*\*,*.bak,*.log"
Source: "{#MyAppSourceDir}\resources\bin\astraflux-watcher.exe"; DestDir: "{app}\resources\bin"; Flags: ignoreversion
Source: "{#MyAppSourceDir}\resources\bin\openflux-daemon.exe"; DestDir: "{app}\resources\bin"; Flags: ignoreversion
Source: "{#MyAppSourceDir}\locales\zh-CN.pak"; DestDir: "{app}\locales"; Flags: ignoreversion
Source: "{#MyAppSourceDir}\locales\zh-TW.pak"; DestDir: "{app}\locales"; Flags: ignoreversion
Source: "{#MyAppSourceDir}\locales\en-US.pak"; DestDir: "{app}\locales"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: startmenuicon
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[UninstallDelete]
Type: filesandordirs; Name: "{userappdata}\{#MyAppName}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
