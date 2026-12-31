import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('updaterService.getReadyAppUpdate filters out already-installed version and returns newer cached installer', async () => {
  const prevWindow = globalThis.window;
  const { updaterService } = await import('../../src/services/updaterService.js');
  const prevRuntime = updaterService.runtimeInfo;

  try {
    updaterService.runtimeInfo = { version: '1.1.7', channel: 'release', isBeta: false };

    let mockMeta = {
      version: '1.1.7',
      downloadUrl: 'https://gitee.com/Kutaze/astra-flux-hub/releases/download/v1.1.7/AstraFlux-HUB_Setup_v1.1.7.exe',
      filePath: 'C:\\Users\\Test\\AppData\\Roaming\\AstraFlux-HUB\\updates\\AstraFlux-HUB_Setup_1.1.7.exe',
      fileSize: 52428800,
    };

    globalThis.window = {
      electronAPI: {
        getReadyAppUpdate: async () => mockMeta,
      },
      dispatchEvent: () => {},
    };

    // Same version as currently running -> should return null
    assert.equal(await updaterService.getReadyAppUpdate(), null);

    // Newer version -> should return cached metadata
    mockMeta = {
      ...mockMeta,
      version: '1.1.8',
      downloadUrl: 'https://gitee.com/Kutaze/astra-flux-hub/releases/download/v1.1.8/AstraFlux-HUB_Setup_v1.1.8.exe',
    };
    const ready = await updaterService.getReadyAppUpdate();
    assert.equal(ready?.version, '1.1.8');
    assert.equal(ready?.fileSize, 52428800);
  } finally {
    updaterService.runtimeInfo = prevRuntime;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test('updaterService.performOnlineAppUpdate launches already-prefetched installer without redownloading', async () => {
  const prevWindow = globalThis.window;
  const { updaterService } = await import('../../src/services/updaterService.js');
  const prevRuntime = updaterService.runtimeInfo;

  const targetUrl = 'https://gitee.com/Kutaze/astra-flux-hub/releases/download/v1.1.9/AstraFlux-HUB_Setup_v1.1.9.exe';
  const cachedPath = 'C:\\Users\\Test\\AppData\\Roaming\\AstraFlux-HUB\\updates\\AstraFlux-HUB_Setup_1.1.9.exe';
  let redownloadCalled = 0;
  let installedPath = null;
  let lastPercent = 0;

  try {
    updaterService.runtimeInfo = { version: '1.1.7', channel: 'release', isBeta: false };
    globalThis.window = {
      electronAPI: {
        getReadyAppUpdate: async () => ({
          version: '1.1.9',
          downloadUrl: targetUrl,
          filePath: cachedPath,
          fileSize: 60000000,
        }),
        installReadyAppUpdate: async ({ filePath }) => {
          installedPath = filePath;
          return { success: true, filePath };
        },
        downloadAndInstallApp: async () => {
          redownloadCalled += 1;
          return { success: true };
        },
      },
      dispatchEvent: () => {},
    };

    const res = await updaterService.performOnlineAppUpdate(
      targetUrl,
      (p) => {
        lastPercent = p.percent;
      },
      '1.1.9'
    );
    assert.equal(res.success, true);
    assert.equal(installedPath, cachedPath);
    assert.equal(redownloadCalled, 0, 'must reuse prefetched installer instead of downloading again');
    assert.equal(lastPercent, 100);
  } finally {
    updaterService.runtimeInfo = prevRuntime;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test('updaterService.prefetchAppUpdate calls background IPC for .exe URL and skips non-exe URL', async () => {
  const prevWindow = globalThis.window;
  const { updaterService } = await import('../../src/services/updaterService.js');
  const calls = [];

  try {
    globalThis.window = {
      electronAPI: {
        downloadAppUpdateBackground: async (payload) => {
          calls.push(payload);
          return { success: true, filePath: 'C:\\tmp\\setup.exe', ...payload };
        },
      },
      dispatchEvent: () => {},
    };

    const exeUrl = 'https://gitee.com/Kutaze/astra-flux-hub/releases/download/v1.2.0/AstraFlux-HUB_Setup_v1.2.0.exe';
    const res = await updaterService.prefetchAppUpdate({ version: '1.2.0', downloadUrl: exeUrl });
    assert.equal(res.success, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].downloadUrl, exeUrl);
    assert.equal(calls[0].version, '1.2.0');

    const pageRes = await updaterService.prefetchAppUpdate({
      version: '1.2.0',
      downloadUrl: 'https://example.com/changelog.html',
    });
    assert.equal(pageRes.unsupported, true);
    assert.equal(calls.length, 1);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test('App and GlobalSettingsModal enforce lightweight home-only update notice with zero background download or polling', () => {
  const mainSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/main.js'), 'utf8');
  assert.match(mainSrc, /ipcMain\.handle\('download-and-install-app'/);
  assert.match(mainSrc, /fs\.renameSync\(partPath,\s*finalPath\)/);
  assert.match(mainSrc, /安装包路径不在受控更新缓存目录内/);

  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  assert.match(appSrc, /if \(!autoUpdateEnabled \|\| qs\.get\('mock_update'\) === 'true'\) return undefined;/);
  assert.match(appSrc, /autoUpdateEnabled && availableUpdate && availableUpdate\.hasUpdate/);
  assert.match(appSrc, /data-testid="topbar-update-popover"/);
  assert.match(appSrc, /data-testid="topbar-update-quick-action"/);
  assert.match(appSrc, /sparklink-hub-settings-changed/);
  assert.doesNotMatch(appSrc, /prefetchAppUpdate\(/, 'App.jsx must NOT auto-download installers in background');
  // App.jsx only calls performOnlineDbUpdate on explicit user click inside handleQuickUpdateFromPopover
  assert.match(appSrc, /handleQuickUpdateFromPopover/);

  const settingsSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/GlobalSettingsModal.jsx'), 'utf8');
  assert.match(settingsSrc, /settings-autoupdate-switch/);
  assert.match(settingsSrc, /主页更新提醒/);
});
