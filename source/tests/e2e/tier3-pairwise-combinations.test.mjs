import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  startElectronHarness,
  DEFAULT_AE64_DEVICE,
} from './harness/client.mjs';
import {
  VALID_PNG_BASE64,
  CUSTOM_HW_AE64,
  EXCLUDED_CAFE_DEVICE,
  ZERO_SN_DEVICE,
  findStarterThemePath,
  waitConnectedHomeReady,
  enterDeviceView,
  switchDeviceTab,
  switchTriggerSubTab,
  toggleLightDarkTheme,
  openAppearanceHubOrFail,
  setPerformanceModeViaUI,
  switchLanguageViaUI,
  customizeComponentPreset,
  importThemeViaUI,
  exportThemeViaUI,
  seedUnverifiedAxisAndOpenSwitches,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

describe('Tier 3 — Pairwise Cross-Feature Combinations (16 Cases across F1–F15)', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'tier3' });
  });

  after(async () => {
    await client?.close();
  });

  it('T3-01 (F8 x F12): custom PNG wallpaper + 24px blur + concise mode degrades glass blur then restores on high', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'pair-wp.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 200));

    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await client.setInput('input[type="range"][data-testid="wallpaper-blur-slider"]', '24');
    await client.setInput('input[type="range"][max="32"]:not([data-testid="wallpaper-blur-slider"])', '18');
    await new Promise((r) => setTimeout(r, 120));

    await client.closeModalIfOpen();
    await setPerformanceModeViaUI(client, 'concise');
    const conciseVars = await client.getCssVars(['--glass-blur', '--wallpaper-blur', '--wallpaper-image']);
    assert.equal(conciseVars['--glass-blur'], '0px', 'Concise mode must zero --glass-blur even with active wallpaper');
    assert.equal(conciseVars['--wallpaper-blur'], '0px', 'Concise mode must zero --wallpaper-blur');
    assert.notEqual(conciseVars['--wallpaper-image'], 'none', 'Wallpaper image itself must remain preserved in concise mode');

    await setPerformanceModeViaUI(client, 'high');
    const highVars = await client.getCssVars(['--glass-blur', '--wallpaper-blur']);
    assert.equal(highVars['--glass-blur'], '18px', 'Restoring high mode must restore 18px --glass-blur');
    assert.equal(highVars['--wallpaper-blur'], '24px', 'Restoring high mode must restore 24px wallpaper blur');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-01');
  });

  it('T3-02 (F9 x F14): custom SDK theme + Light <-> Dark fade transition preserves active theme', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json');
    const tplJson = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(tplJson);

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');
    await client.closeModalIfOpen();

    await client.eval(() => {
      window.__t302ObsLog = [];
      const obs = new MutationObserver(() => {
        window.__t302ObsLog.push(document.documentElement.getAttribute('data-theme-transitioning'));
      });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme-transitioning'] });
      window.__t302Obs = obs;
    });

    await toggleLightDarkTheme(client);
    await new Promise((r) => setTimeout(r, 380));

    const res = await client.eval(() => {
      window.__t302Obs?.disconnect();
      return {
        theme: document.documentElement.getAttribute('data-theme'),
        themeId: document.documentElement.getAttribute('data-theme-id'),
        accent: getComputedStyle(document.documentElement).getPropertyValue('--accent-color').trim(),
        sawFade: (window.__t302ObsLog || []).includes('true'),
      };
    });

    assert.equal(res.themeId, manifest.meta.id, 'Custom theme ID must remain active across Light/Dark toggle');
    assert.ok(res.sawFade, 'Dual-layer data-theme-transitioning fade must fire with custom theme active');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-02');
  });

  it('T3-03 (F12 x F14): wallpaper at 50% brightness + Light -> Dark switch keeps readability & persists', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'dark-pair.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 180));

    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await client.setInput('input[type="range"][data-testid*="brightness"], input[type="range"][min="30"][max="150"]', '50');
    await client.closeModalIfOpen();

    await toggleLightDarkTheme(client);
    await new Promise((r) => setTimeout(r, 350));

    const darkAttrs = await client.getRootAttributes();
    const darkVars = await client.getCssVars(['--wallpaper-brightness', '--wallpaper-image', '--text-primary']);
    assert.equal(darkAttrs.theme, 'dark');
    assert.equal(darkVars['--wallpaper-brightness'], '0.97', 'Dark mode must load its independent default slot brightness');
    assert.notEqual(darkVars['--wallpaper-image'], 'none');
    assert.ok(darkVars['--text-primary']);

    // Switch back to Light -> independent Light slot must restore 50% brightness
    await toggleLightDarkTheme(client);
    await new Promise((r) => setTimeout(r, 350));
    const lightAttrs = await client.getRootAttributes();
    const lightVars = await client.getCssVars(['--wallpaper-brightness', '--wallpaper-image']);
    assert.equal(lightAttrs.theme, 'light');
    assert.equal(lightVars['--wallpaper-brightness'], '0.5', 'Switching back to Light must restore Light slot 50% brightness');
    assert.notEqual(lightVars['--wallpaper-image'], 'none');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-03');
  });

  it('T3-04 (F13 x F8): imported SDK theme + concise mode persists across full reload', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json');
    const tplJson = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(tplJson);

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');
    await client.closeModalIfOpen();

    await setPerformanceModeViaUI(client, 'concise');
    await client.reload();
    await waitConnectedHomeReady(client);

    const state = await client.eval(() => ({
      perf: document.documentElement.getAttribute('data-performance-mode'),
      themeId: document.documentElement.getAttribute('data-theme-id'),
      glassBlur: getComputedStyle(document.documentElement).getPropertyValue('--glass-blur').trim(),
    }));
    assert.equal(state.perf, 'concise');
    assert.equal(state.themeId, manifest.meta.id);
    assert.equal(state.glassBlur, '0px');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-04');
  });

  it('T3-05 (F5 x F6): mixed valid + 0xCAFE + zero-SN HID devices show only real hardware name on Home', async () => {
    await client.newSession({
      hidScenario: { devices: [EXCLUDED_CAFE_DEVICE, ZERO_SN_DEVICE, CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    const cards = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((el) => el.innerText.trim())
    );
    assert.deepEqual(cards, ['Custom AE64-MAX Lab Edition']);
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-05');
  });

  it('T3-06 (F6 x F15): real hardware device name remains intact across zh-CN -> en-US -> ja-JP switches', async () => {
    await client.newSession({
      hidScenario: { devices: [CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    for (const loc of ['en-US', 'ja-JP', 'zh-CN']) {
      await switchLanguageViaUI(client, loc);
      await client.closeModalIfOpen();
      const cardName = await client.eval(() => (document.querySelector('.device-card-name')?.innerText || '').trim());
      assert.equal(cardName, 'Custom AE64-MAX Lab Edition', `Hardware name must stay intact in locale ${loc}`);
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-06');
  });

  it('T3-07 (F10 x F9): component library overrides + theme export/re-import stay consistent', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /组件|Component/i);

    const compKeys = [
      '--comp-btn-bg',
      '--comp-btn-text',
      '--comp-btn-border',
      '--comp-btn-radius',
      '--comp-card-bg',
      '--comp-keycap-shadow',
    ];
    const baselineComp = await client.getCssVars(compKeys);

    const changed = await customizeComponentPreset(client);
    assert.ok(changed, 'Expected component preset customization control');
    await new Promise((r) => setTimeout(r, 120));

    const mutatedComp = await client.getCssVars(compKeys);
    assert.notDeepEqual(mutatedComp, baselineComp, 'Component preset override must genuinely mutate --comp-* CSS tokens');
    assert.notEqual(
      mutatedComp['--comp-btn-bg'],
      baselineComp['--comp-btn-bg'],
      `Expected --comp-btn-bg to mutate from baseline (${baselineComp['--comp-btn-bg']}), got ${mutatedComp['--comp-btn-bg']}`
    );

    const exportedJson = await exportThemeViaUI(client);
    assert.ok(exportedJson, 'Expected exported JSON manifest with component overrides');
    const parsed = JSON.parse(exportedJson);
    assert.equal(parsed.sdkVersion, '1.0.0');
    assert.ok(
      parsed.components?.button?.variant && parsed.components.button.variant !== 'solid',
      `Exported manifest must capture mutated button.variant, got ${JSON.stringify(parsed.components?.button)}`
    );

    await client.clickText(/^(恢复默认主题|Reset Theme|テーマをリセット)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] aside, .fixed.inset-0 aside',
    });
    await new Promise((r) => setTimeout(r, 150));
    const resetComp = await client.getCssVars(compKeys);
    assert.equal(
      resetComp['--comp-btn-bg'],
      baselineComp['--comp-btn-bg'],
      'Resetting theme must revert --comp-btn-bg to baseline before re-import'
    );

    await importThemeViaUI(client, exportedJson, 'comp-roundtrip.af-theme.json');
    const reimportedComp = await client.getCssVars(compKeys);
    assert.deepEqual(reimportedComp, mutatedComp, 'Re-imported JSON must restore mutated component tokens');

    await client.reload();
    await waitConnectedHomeReady(client);
    const afterReloadComp = await client.getCssVars(compKeys);
    assert.deepEqual(afterReloadComp, mutatedComp, 'Component library overrides must persist across reload');
    assert.notDeepEqual(afterReloadComp, baselineComp, 'Reloaded component tokens must remain mutated relative to baseline');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-07');
  });

  it('T3-08 (F11 x F8): Donglang-inspired motion durations are active in high mode and zeroed in concise mode', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const highMotion = await client.getCssVars(['--motion-duration-page', '--motion-duration-fast', '--motion-duration-press']);
    assert.ok(parseFloat(highMotion['--motion-duration-page']) > 0, `Expected >0ms page motion in high mode, got ${JSON.stringify(highMotion)}`);

    await setPerformanceModeViaUI(client, 'concise');
    const conciseMotion = await client.getCssVars(['--motion-duration-page', '--motion-duration-fast', '--motion-duration-press']);
    assert.equal(parseFloat(conciseMotion['--motion-duration-page']), 0, 'Expected 0ms page motion in concise mode');
    assert.equal(parseFloat(conciseMotion['--motion-duration-fast']), 0, 'Expected 0ms fast motion in concise mode');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-08');
  });

  it('T3-09 (F3 x F5): connected valid hardware sends real SOCD W/E keycodes [0x1a, 0x08] only to active device', async () => {
    await client.newSession({
      hidScenario: { devices: [EXCLUDED_CAFE_DEVICE, DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client, /AE64-MAX/);
    await switchDeviceTab(client, 'advanced');
    await client.clearTelemetry();

    await client.clickSelector('button[data-mode-id="SOCD"]');
    await client.waitForText(/设定优先|SOCD/i, { timeoutMs: 4000 });
    await client.clickSelector('[data-slot-id="socd_bind1"]');
    await client.clickSelector('button[data-key-id="KeyW"]');
    await client.clickSelector('[data-slot-id="socd_bind2"]');
    await client.clickSelector('button[data-key-id="KeyE"]');
    await client.clickText(/确定|Confirm/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 300));

    const telemetry = await client.getTelemetry();
    const socdReports = telemetry.hidSentReports.filter((r) => r.op === 'SetHigherKeySOCD');
    assert.ok(socdReports.length > 0, 'Expected SetHigherKeySOCD HID report');
    assert.ok(
      socdReports.every((r) => r.vendorId === 0x1ca6 && r.kcs[0] !== 0 && r.kcs[1] !== 0),
      'SOCD must target valid 0x1ca6 device with non-zero keycodes'
    );
    assert.ok(
      socdReports.some((r) => r.kcs[0] === 0x1a && r.kcs[1] === 0x08),
      `Expected [0x1a (W), 0x08 (E)] in SOCD packets, got ${JSON.stringify(socdReports.map((r) => r.kcs))}`
    );
    assertNoHarnessErrors(telemetry, 'T3-09');
  });

  it('T3-10 (F4 x Redline): en-US locale preserves Chinese axis names while blocking unverified axis flash write', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await switchLanguageViaUI(client, 'en-US');
    await client.closeModalIfOpen();

    await seedUnverifiedAxisAndOpenSwitches(client, {
      id: 997,
      hardwareAxisId: 997,
      name: '未标定英文测试轴',
      shortName: '未标定EN',
      brand: '其它品牌',
      travel: 3.5,
      maxTravel: 3.5,
    });

    const bodyText = await client.getTextContent('body');
    assert.ok(/磁玉|阿波罗|库里南|神马|天际线/.test(bodyText), 'Chinese switch names must remain untranslated in en-US');

    await client.clickSelector('button[data-key-id="KeyA"]');
    await client.clearTelemetry();
    await client.clickText('未标定英文测试轴', { selector: 'div, span' });
    await new Promise((r) => setTimeout(r, 150));
    if (await client.hasText(/强行写入|确认写入|Force Apply/i)) {
      await client.clickText(/强行写入|确认写入|确认|Force/i, { selector: 'button' });
      await new Promise((r) => setTimeout(r, 200));
    }

    await client.waitForText(/缺少官方硬件校验参数|已阻止写入/i, {
      timeoutMs: 2500,
      message: 'Axis guard must render missing-param warning toast',
    });

    const telemetry = await client.getTelemetry();
    assert.equal(telemetry.hidSentReports.filter((r) => r.op === 'SetPerformance').length, 0);
    assertNoHarnessErrors(telemetry, 'T3-10');
  });

  it('T3-11 (F1 x F2): version fallback 1.1.7 / 26.11.01.2 matches v1.1.7 changelog and suppresses false update on cloud match', async () => {
    await client.newSession({
      electronState: {
        appVersionInfo: null,
        cloudManifestOverride: { appVersion: '1.1.7', buildTimeCode: '26.11.01.2' },
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await new Promise((r) => setTimeout(r, 1700));

    const headerText = await client.getTextContent('header');
    assert.ok(!/更新可用|Update Available/i.test(headerText), 'Matching fallback 1.1.7/26.11.01.2 must not trigger false update');

    await client.openGlobalSettings('about');
    const aboutText = await client.getTextContent('main');
    assert.ok(aboutText.includes('1.1.7') && aboutText.includes('26.11.01.2'));
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-11');
  });

  it('T3-12 (F7 x F14): "星流驱动" cleanup + Apple radii applied consistently across Home and GlobalSettings', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const homeAudit = await client.eval(() => {
      const card = document.querySelector('.device-card-name')?.closest('[class*="rounded"]');
      return {
        hasOldBadge: (document.body?.innerText || '').includes('星流驱动'),
        cardRadius: card ? parseFloat(getComputedStyle(card).borderRadius) : 0,
      };
    });
    assert.equal(homeAudit.hasOldBadge, false);
    assert.ok(homeAudit.cardRadius >= 12, `Expected Apple card radius >= 12px, got ${homeAudit.cardRadius}px`);

    await client.openGlobalSettings('about');
    const modalRadius = await client.eval(() => {
      const card = document.querySelector('.fixed.inset-0 > div');
      return card ? parseFloat(getComputedStyle(card).borderRadius) : 0;
    });
    assert.ok(modalRadius >= 14, `Expected Apple modal radius >= 14px, got ${modalRadius}px`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-12');
  });

  it('T3-13 (F12 x F9): resetting wallpaper keeps custom theme active; resetting theme restores default independently', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json');
    const tplJson = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(tplJson);

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'indep.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 200));

    // Reset wallpaper only -> custom theme must remain
    await client.clickText(/^(恢复默认背景|恢复默认|Restore Default|Reset Wallpaper|デフォルトに戻す)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] main, .fixed.inset-0 main',
    });
    await new Promise((r) => setTimeout(r, 150));
    assert.equal((await client.eval(() => document.documentElement.getAttribute('data-theme-id'))), manifest.meta.id);

    // Now reset theme -> default theme restored
    await client.clickText(/^(恢复默认主题|Reset Theme|テーマをリセット)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] aside, .fixed.inset-0 aside',
    });
    await new Promise((r) => setTimeout(r, 150));
    assert.equal((await client.eval(() => document.documentElement.getAttribute('data-theme-id'))), 'astraflux-default');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-13');
  });

  it('T3-14 (F15 x F12): Wallpaper Manager UI renders localized strings without raw key leaks in en-US and ja-JP', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    for (const loc of ['en-US', 'ja-JP']) {
      await switchLanguageViaUI(client, loc);
      await client.closeModalIfOpen();
      await openAppearanceHubOrFail(client, /壁纸|Wallpaper|壁紙/i);
      const modalText = await client.getTextContent('.fixed.inset-0');
      assert.ok(
        !/\bappearance\.[a-zA-Z0-9_]+\b|\bwallpaper\.[a-zA-Z0-9_]+\b/.test(modalText),
        `Wallpaper Manager in ${loc} must not leak raw i18n keys`
      );
      await client.closeModalIfOpen();
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-14');
  });

  it('T3-15 (F15 x F10): Appearance Hub & Component Presets render cleanly in en-US and ja-JP without raw key paths', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    for (const loc of ['en-US', 'ja-JP']) {
      await switchLanguageViaUI(client, loc);
      await client.closeModalIfOpen();
      await openAppearanceHubOrFail(client, /组件|Component|コンポーネント/i);
      const modalText = await client.getTextContent('.fixed.inset-0');
      assert.ok(
        !/\bappearance\.[a-zA-Z0-9_]+\b|\bsettings\.[a-zA-Z0-9_]+\b/.test(modalText),
        `Component Presets in ${loc} must not leak raw i18n keys`
      );
      await client.closeModalIfOpen();
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-15');
  });

  it('T3-16 (F2 x Beta Lock): installed Beta channel hides downgrade button AND isolates Beta changelog from release entries', async () => {
    await client.newSession({
      electronState: {
        appVersionInfo: {
          version: 'beta0.26.11.25.1',
          channel: 'beta',
          isBeta: true,
          buildTimeCode: '26.11.25.1',
        },
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await client.openGlobalSettings('updates');
    const updatesText = await client.getTextContent('main');
    assert.ok(!updatesText.includes('切回正式稳定版'), 'Beta install must hide backToRelease');

    await client.openGlobalSettings('about');
    const aboutText = await client.getTextContent('main');
    assert.match(aboutText, /Beta/i, 'About changelog in Beta install must display Beta changelog');
    assert.ok(!/v1\.1\.7\s*\(最新/.test(aboutText), 'Beta changelog must stay isolated from Release v1.1.7 current marker');
    assertNoHarnessErrors(await client.getTelemetry(), 'T3-16');
  });
});
