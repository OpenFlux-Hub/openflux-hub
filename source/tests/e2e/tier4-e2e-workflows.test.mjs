import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  startElectronHarness,
  DEFAULT_AE64_DEVICE,
  REPO_ROOT,
} from './harness/client.mjs';
import {
  VALID_PNG_BASE64,
  CUSTOM_HW_AE64,
  EXCLUDED_CAFE_DEVICE,
  ZERO_SN_DEVICE,
  findSdkDocPath,
  findStarterThemePath,
  waitConnectedHomeReady,
  enterDeviceView,
  switchDeviceTab,
  switchTriggerSubTab,
  toggleLightDarkTheme,
  openAppearanceHubOrFail,
  setPerformanceModeViaUI,
  switchLanguageViaUI,
  customizeAppearancePaletteAndFont,
  customizeComponentPreset,
  importThemeViaUI,
  exportThemeViaUI,
  seedUnverifiedAxisAndOpenSwitches,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

describe('Tier 4 — Multi-Step Real-World E2E Workflows (7 Cases)', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'tier4' });
  });

  after(async () => {
    await client?.close();
  });

  it('T4-01: First-time user accepts disclaimer, sees filtered real hardware name, clean chrome, and enters Device View', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: false },
      clearStorage: true,
      hidScenario: { devices: [EXCLUDED_CAFE_DEVICE, ZERO_SN_DEVICE, CUSTOM_HW_AE64] },
    });

    await client.waitForText(/免责|注意事项|Disclaimer/i, { timeoutMs: 6000 });
    const accepted = await client.acceptDisclaimer();
    assert.equal(accepted, true, 'User must be able to check box and accept DisclaimerModal');

    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    const homeAudit = await client.eval(() => {
      const cards = Array.from(document.querySelectorAll('.device-card-name')).map((e) => e.innerText.trim());
      const hasDashedAdd = Array.from(document.querySelectorAll('div')).some(
        (d) => /border-dashed/.test(d.className || '') && /添加设备|Add Device/i.test(d.innerText || '')
      );
      const hasWatermark = Array.from(document.querySelectorAll('div, span')).some(
        (el) => (el.innerText || '').trim() === 'AstraFlux' && getComputedStyle(el).position === 'absolute'
      );
      return {
        cards,
        hasDashedAdd,
        hasWatermark,
        hasOldBadge: (document.body?.innerText || '').includes('星流驱动'),
      };
    });

    assert.deepEqual(homeAudit.cards, ['Custom AE64-MAX Lab Edition'], 'Home must show only real connectable device with hardware name');
    assert.equal(homeAudit.hasDashedAdd, false, 'Home must not show dashed Add Device placeholder card');
    assert.equal(homeAudit.hasWatermark, false, 'Home must not show overlapping AstraFlux watermark');
    assert.equal(homeAudit.hasOldBadge, false, 'Home chrome must not contain "星流驱动"');

    await enterDeviceView(client);
    const deviceChrome = await client.eval(() => ({
      header: document.querySelector('header')?.innerText || '',
      sidebar: document.querySelector('aside.sidebar')?.innerText || '',
    }));
    assert.ok(deviceChrome.header.includes('Custom AE64-MAX Lab Edition'));
    assert.ok(deviceChrome.sidebar.includes('Custom AE64-MAX Lab Edition'));
    assert.ok(!deviceChrome.header.includes('星流驱动') && !deviceChrome.sidebar.includes('星流驱动'));
    assertNoHarnessErrors(await client.getTelemetry(), 'T4-01');
  });

  it('T4-02: Theme & Appearance Studio end-to-end lifecycle (Default -> Customize -> Export -> Reset -> Re-import -> Reload)', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    // 1. Default theme tokens active on boot
    const defaultVars = await client.getCssVars(['--radius-card', '--accent-color', '--font-sans']);
    assert.ok(defaultVars['--radius-card'] && defaultVars['--accent-color'] && defaultVars['--font-sans']);

    // 2. Customize palette & typography & component library
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    const paletteRes = await customizeAppearancePaletteAndFont(client, {
      hexColor: '#10b981',
      fontPattern: /Smiley|得意黑|PangMen|庞门|JetBrains/i,
    });
    assert.ok(paletteRes.didColor && paletteRes.didFont, 'Expected palette & font controls in Appearance Hub');

    await openAppearanceHubOrFail(client, /组件|Component/i);
    const compChanged = await customizeComponentPreset(client);
    assert.ok(compChanged, 'Expected component preset customization');

    // 3. Export JSON
    const exportedJson = await exportThemeViaUI(client);
    assert.ok(exportedJson, 'Expected valid exported ThemeManifest JSON');
    const parsedExport = JSON.parse(exportedJson);
    assert.equal(parsedExport.sdkVersion, '1.0.0');

    // 4. Reset to default -> Re-import exported JSON -> Reload -> Verify persistence
    await client.clickText(/^(恢复默认主题|Reset Theme|テーマをリセット)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] aside, .fixed.inset-0 aside',
    });
    await new Promise((r) => setTimeout(r, 150));
    await importThemeViaUI(client, exportedJson, 'studio-roundtrip.af-theme.json');

    await client.reload();
    await waitConnectedHomeReady(client);
    const persisted = await client.getCssVars(['--accent-color']);
    assert.equal(persisted['--accent-color']?.toLowerCase(), '#10b981', 'Re-imported studio theme must survive full reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T4-02');
  });

  it('T4-03: Third-party SDK Theme lifecycle (Validate THEME_SDK_SPEC.md & starter-theme.af-theme.json -> Import -> Verify across views -> Reload)', async () => {
    const specPath = findSdkDocPath();
    const tplPath = findStarterThemePath();
    assert.ok(fs.existsSync(specPath), 'THEME_SDK_SPEC.md must exist');
    assert.ok(tplPath && fs.existsSync(tplPath), 'starter-theme.af-theme.json must exist');

    const tplJson = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(tplJson);
    assert.equal(manifest.sdkVersion, '1.0.0');

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');
    await client.closeModalIfOpen();

    // Verify applied on Home and inside Device View
    const homeThemeId = await client.eval(() => document.documentElement.getAttribute('data-theme-id'));
    assert.equal(homeThemeId, manifest.meta.id);

    await enterDeviceView(client);
    const devAttrs = await client.eval(() => ({
      themeId: document.documentElement.getAttribute('data-theme-id'),
      sidebarIndicator: document.documentElement.getAttribute('data-sidebar-indicator'),
      keycapStyle: document.documentElement.getAttribute('data-keycap-style'),
    }));
    assert.equal(devAttrs.themeId, manifest.meta.id);
    assert.equal(devAttrs.sidebarIndicator, manifest.components.sidebar.activeIndicator);
    assert.equal(devAttrs.keycapStyle, manifest.components.keycap.style);

    await client.reload();
    await waitConnectedHomeReady(client);
    const reloadedThemeId = await client.eval(() => document.documentElement.getAttribute('data-theme-id'));
    assert.equal(reloadedThemeId, manifest.meta.id, 'Imported SDK theme must remain active after reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T4-03');
  });

  it('T4-04: Local Wallpaper + Frosted Glass + Concise Mode degradation & restoration + Reset', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    // 1. Import local PNG wallpaper
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'workflow-bg.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 250));

    // 2. Tune blur=22px, glassBlur=16px & brightness=75%
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await client.setInput('input[type="range"][data-testid="wallpaper-blur-slider"]', '22');
    await client.setInput('input[type="range"][max="32"]:not([data-testid="wallpaper-blur-slider"])', '16');
    await client.setInput('input[type="range"][data-testid*="brightness"], input[type="range"][min="30"][max="150"]', '75');
    await new Promise((r) => setTimeout(r, 120));

    // 3. Switch to Concise mode -> verify backdropFilter: none & motion disabled
    await client.closeModalIfOpen();
    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();

    const conciseCheck = await client.eval(() => {
      const headerBf = getComputedStyle(document.querySelector('header')).backdropFilter || 'none';
      const motionPage = getComputedStyle(document.documentElement).getPropertyValue('--motion-duration-page').trim();
      return { headerBf, motionPage };
    });
    assert.equal(conciseCheck.headerBf, 'none');
    assert.equal(parseFloat(conciseCheck.motionPage), 0);

    // 4. Reload -> verify both wallpaper and concise mode persisted
    await client.reload();
    await waitConnectedHomeReady(client);
    assert.equal((await client.getRootAttributes()).performanceMode, 'concise');
    const dbSnap = await client.getIndexedDbSnapshot('astraflux_wallpapers_db');
    assert.ok(dbSnap.exists);

    // 5. Restore High mode -> verify glass & blur restored -> Reset wallpaper
    await setPerformanceModeViaUI(client, 'high');
    await client.closeModalIfOpen();
    const restoredVars = await client.getCssVars(['--wallpaper-blur', '--glass-blur']);
    assert.equal(restoredVars['--wallpaper-blur'], '22px');
    assert.equal(restoredVars['--glass-blur'], '16px');

    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    await client.clickText(/^(恢复默认背景|恢复默认|Restore Default|Reset Wallpaper|デフォルトに戻す)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] main, .fixed.inset-0 main',
    });
    await new Promise((r) => setTimeout(r, 150));
    const resetVars = await client.getCssVars(['--wallpaper-image']);
    const resetMeta = JSON.parse((await client.getLocalStorage('astraflux_wallpaper_meta')) || '{}');
    const wallpaperActive = await client.eval(() => document.documentElement.getAttribute('data-wallpaper-active'));
    assert.ok(!resetVars['--wallpaper-image'].includes('blob:'), 'Reset wallpaper must clear custom blob URL');
    assert.equal(resetMeta.id, 'af-ripple-aurora-mist', 'Reset wallpaper must restore default preset af-ripple-aurora-mist');
    assert.equal(wallpaperActive, 'true');
    assertNoHarnessErrors(await client.getTelemetry(), 'T4-04');
  });

  it('T4-05: Light <-> Dark dual-layer smooth fade transition across Home, Device View, and Settings Modal', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    // Toggle on Home
    await client.eval(() => {
      window.__t405Events = [];
      const obs = new MutationObserver(() => {
        window.__t405Events.push(document.documentElement.getAttribute('data-theme-transitioning'));
      });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme-transitioning'] });
      window.__t405Obs = obs;
    });
    await toggleLightDarkTheme(client);
    await new Promise((r) => setTimeout(r, 400));

    const afterHomeDark = await client.getRootAttributes();
    const sawTransition1 = await client.eval(() => (window.__t405Events || []).includes('true'));
    assert.equal(afterHomeDark.theme, 'dark');
    assert.ok(sawTransition1, 'Home Light->Dark must trigger data-theme-transitioning="true"');

    // Enter Device View & open GlobalSettingsModal -> toggle back to Light
    await switchDeviceTab(client, 'lighting');
    await client.openGlobalSettings('general');
    await client.closeModalIfOpen();

    await client.eval(() => { window.__t405Events = []; });
    await toggleLightDarkTheme(client);
    await new Promise((r) => setTimeout(r, 400));

    const afterDeviceLight = await client.getRootAttributes();
    const sawTransition2 = await client.eval(() => (window.__t405Events || []).includes('true'));
    assert.equal(afterDeviceLight.theme, 'light');
    assert.ok(sawTransition2, 'Device View Dark->Light must trigger data-theme-transitioning="true"');
    await client.eval(() => window.__t405Obs?.disconnect());
    assertNoHarnessErrors(await client.getTelemetry(), 'T4-05');
  });

  it('T4-06: P1 hardware safety workflow (Anti-silent focus readback + Axis missing-param guard + SOCD real keycodes + Calibration exit)', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    // 1. Trigger tab: wait for initial 64-key GetPerformance load to settle, then verify focus/visibilitychange does NOT poll
    await switchTriggerSubTab(client, 'trigger');
    let lastCount = -1;
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 180));
      const cnt = (await client.getTelemetry()).hidSentReports.length;
      if (cnt === lastCount && i >= 2) break;
      lastCount = cnt;
    }
    await client.clearTelemetry();
    await client.eval(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await new Promise((r) => setTimeout(r, 300));
    let tele = await client.getTelemetry();
    assert.equal(tele.hidSentReports.filter((r) => r.op === 'GetPerformance').length, 0, 'focus must not poll GetPerformance');

    // 2. Switch tab: unverified axis without axisCoefficient must be blocked
    await seedUnverifiedAxisAndOpenSwitches(client, {
      id: 996,
      hardwareAxisId: 996,
      axisV2Id: 15936,
      name: '工作流未标定轴',
      shortName: 'WF未标定',
      brand: '其它品牌',
      travel: 3.5,
      maxTravel: 3.5,
    });
    await client.clickSelector('button[data-key-id="KeyW"]');
    await client.clearTelemetry();
    await client.clickText('工作流未标定轴', { selector: 'div, span' });
    await new Promise((r) => setTimeout(r, 150));
    if (await client.hasText(/强行写入|确认写入|Force Apply/i)) {
      await client.clickText(/强行写入|确认写入|确认|Force/i, { selector: 'button' });
      await new Promise((r) => setTimeout(r, 200));
    }
    await client.waitForText(/缺少官方硬件校验参数|已阻止写入/i, {
      timeoutMs: 2500,
      message: 'Axis guard must render missing-param warning toast',
    });
    tele = await client.getTelemetry();
    assert.equal(tele.hidSentReports.filter((r) => r.op === 'SetPerformance').length, 0, 'Unverified axis must be blocked');

    // 3. Advanced -> SOCD: W + D sends real [0x1a, 0x07], never [0, 0]
    await switchDeviceTab(client, 'advanced');
    await client.clearTelemetry();
    await client.clickSelector('button[data-mode-id="SOCD"]');
    await client.waitForText(/设定优先|SOCD/i, { timeoutMs: 4000 });
    await client.clickSelector('[data-slot-id="socd_bind1"]');
    await client.clickSelector('button[data-key-id="KeyW"]');
    await client.clickSelector('[data-slot-id="socd_bind2"]');
    await client.clickSelector('button[data-key-id="KeyD"]');
    await client.clickText(/确定|Confirm/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 300));
    tele = await client.getTelemetry();
    const socd = tele.hidSentReports.filter((r) => r.op === 'SetHigherKeySOCD');
    assert.ok(socd.some((r) => r.kcs[0] === 0x1a && r.kcs[1] === 0x07), 'SOCD must transmit real HID keycodes [0x1a, 0x07]');

    // 4. Calibration modal exit sends CalibrationEnd and NEVER GFSParamSave('Calibration')
    await client.clearTelemetry();
    await client.clickText(/全键消磁校准|Calibration/i, { selector: 'aside button' });
    await client.waitForText(/退出校准|Exit/i, { timeoutMs: 4000 });
    await client.clickText(/退出校准|Exit/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 250));
    tele = await client.getTelemetry();
    assert.ok(tele.hidSentReports.some((r) => r.op === 'CalibrationEnd'));
    assert.equal(tele.hidSentReports.some((r) => r.op === 'GFSParamSave' && r.target === 'Calibration'), false);
    assertNoHarnessErrors(tele, 'T4-06');
  });

  it('T4-07: Release/Beta version binding, v1.1.7 changelog verification, and 3-locale Chinese switch preservation', async () => {
    // 1. Verify software/更新日志.md & fallback 1.1.7 / 26.11.01.2
    const mdText = fs.readFileSync(path.join(REPO_ROOT, 'software', '更新日志.md'), 'utf-8');
    assert.ok(mdText.includes('V1.1.7') && mdText.includes('26.11.01.2'));

    await client.newSession({
      electronState: { appVersionInfo: null },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.openGlobalSettings('about');
    const aboutText = await client.getTextContent('main');
    assert.ok(aboutText.includes('1.1.7') && aboutText.includes('26.11.01.2'));
    await client.closeModalIfOpen();

    // 2. Switch across en-US and ja-JP, verify Chinese switch names remain preserved
    for (const loc of ['en-US', 'ja-JP']) {
      await switchLanguageViaUI(client, loc);
      await client.closeModalIfOpen();
      await switchTriggerSubTab(client, 'switch');
      const swText = await client.getTextContent('body');
      assert.ok(/磁玉|阿波罗|库里南|神马|天际线/.test(swText), `Chinese switch names must stay preserved in ${loc}`);
    }

    // 3. Reboot under Beta binary -> verify anti-downgrade lock hides "切回正式稳定版"
    await client.newSession({
      electronState: {
        appVersionInfo: { version: 'beta0.26.11.25.1', channel: 'beta', isBeta: true, buildTimeCode: '26.11.25.1' },
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.openGlobalSettings('updates');
    const betaUpdates = await client.getTextContent('main');
    assert.match(betaUpdates, /Beta 测试版|不可回退/i);
    assert.ok(!betaUpdates.includes('切回正式稳定版'));
    assertNoHarnessErrors(await client.getTelemetry(), 'T4-07');
  });
});
