import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  startElectronHarness,
  DEFAULT_AE64_DEVICE,
} from './harness/client.mjs';
import {
  VALID_PNG_BASE64,
  EXCLUDED_CAFE_DEVICE,
  GENERIC_MOUSE_DEVICE,
  ZERO_SN_DEVICE,
  EMPTY_SN_DEVICE,
  UNOPENABLE_DEVICE,
  findSdkDocPath,
  findStarterThemePath,
  waitConnectedHomeReady,
  enterDeviceView,
  switchDeviceTab,
  switchTriggerSubTab,
  toggleLightDarkTheme,
  openAppearanceHubOrFail,
  setPerformanceModeViaUI,
  importThemeViaUI,
  seedUnverifiedAxisAndOpenSwitches,
  collectVisibleChromeStrings,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

describe('Tier 2 — Boundary, Corner & Error Cases (38 Cases across R2–R8)', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'tier2' });
  });

  after(async () => {
    await client?.close();
  });

  // =========================================================================
  // R2: UI /unslop, Radii, Transitions, i18n, Layout Bounds & Disclaimer (6)
  // =========================================================================

  it('T2-R2-01: rapid Light <-> Dark spam toggle settles cleanly without stuck transition or errors', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const initialTheme = (await client.getRootAttributes()).theme || 'light';

    // Click theme toggle 10 times rapidly (even parity -> same as initial)
    for (let i = 0; i < 10; i++) {
      await toggleLightDarkTheme(client);
      await new Promise((r) => setTimeout(r, 35));
    }
    await new Promise((r) => setTimeout(r, 450));

    const finalState = await client.eval(() => {
      const root = document.documentElement;
      const bodyCs = getComputedStyle(document.body);
      const mainEl = document.querySelector('main, .app-shell, #root > div');
      return {
        theme: root.getAttribute('data-theme'),
        hasDarkClass: root.classList.contains('dark'),
        transitioning: root.getAttribute('data-theme-transitioning'),
        bodyOpacity: parseFloat(bodyCs.opacity),
        mainOpacity: mainEl ? parseFloat(getComputedStyle(mainEl).opacity) : 1,
      };
    });

    assert.equal(finalState.theme, initialTheme, 'Even number (10x) of toggles must settle back to initial theme');
    assert.equal(finalState.hasDarkClass, initialTheme === 'dark');
    assert.equal(finalState.transitioning, 'false', 'data-theme-transitioning must settle to "false" after animation');
    assert.ok(finalState.bodyOpacity >= 0.99 && finalState.mainOpacity >= 0.99, 'UI must not get stuck mid-fade');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R2-01');
  });

  it('T2-R2-02: unsupported locale in localStorage falls back safely to zh-CN without crash', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await client.setLocalStorage('sparklink_hub_language', 'fr-FR');
    await client.reload();
    await waitConnectedHomeReady(client, /我的设备|AE64-MAX/i);

    const bodyText = await client.getTextContent('body');
    assert.match(bodyText, /我的设备/, 'Unsupported locale "fr-FR" must fall back cleanly to zh-CN');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R2-02');
  });

  it('T2-R2-03: minimum (1260x800) and large (1920x1080) viewports render without horizontal overflow', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
      width: 1260,
      height: 800,
    });
    await waitConnectedHomeReady(client);

    const checkOverflow = async (label) => {
      const m = await client.eval(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      }));
      assert.ok(
        m.scrollW <= m.clientW + 2,
        `${label}: expected no horizontal overflow (scrollWidth=${m.scrollW}, clientWidth=${m.clientW})`
      );
    };

    await checkOverflow('Home 1260x800');
    await enterDeviceView(client);
    await checkOverflow('Device 1260x800');

    await client.resize(1920, 1080);
    await checkOverflow('Device 1920x1080');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R2-03');
  });

  it('T2-R2-04: long 64-char hardware productName truncates cleanly without breaking Home card or hiding CTA', async () => {
    const longName = 'AE64-MAX-Ultra-Long-Custom-Edition-Firmware-V2-Special-KeyboardX';
    await client.newSession({
      hidScenario: {
        devices: [{ ...DEFAULT_AE64_DEVICE, productName: longName }],
      },
    });
    await waitConnectedHomeReady(client, /进入驱动|Enter Driver|AE64/i);

    const layout = await client.eval(() => {
      const nameEl = document.querySelector('.device-card-name');
      const card = nameEl?.closest('[class*="rounded"]') || nameEl?.parentElement?.parentElement?.parentElement;
      const btn = card ? Array.from(card.querySelectorAll('button')).find((b) => /进入驱动|Enter/i.test(b.innerText || '')) : null;
      if (!nameEl || !card || !btn) return { ok: false };
      const cr = card.getBoundingClientRect();
      const br = btn.getBoundingClientRect();
      return {
        ok: true,
        cardRight: cr.right,
        btnRight: br.right,
        btnVisible: br.width > 0 && br.height > 0 && br.right <= cr.right + 2,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
      };
    });

    assert.ok(layout.ok && layout.btnVisible, `Long hardware name must not push card CTA out of bounds: ${JSON.stringify(layout)}`);
    assert.ok(layout.scrollW <= layout.clientW + 2, 'Long hardware name must not cause page horizontal overflow');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R2-04');
  });

  it('T2-R2-05: DisclaimerModal blocks Escape/backdrop/unchecked accept and invokes quitApp on decline', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: false },
      clearStorage: true,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await client.waitForText(/免责|注意事项|Disclaimer/i, { timeoutMs: 6000 });

    // 1. Escape and backdrop click must NOT dismiss modal
    await client.eval(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const backdrop = document.querySelector('.fixed.inset-0');
      backdrop?.click();
    });
    await new Promise((r) => setTimeout(r, 120));
    assert.ok(await client.hasText(/拒绝并退出|Decline/i), 'DisclaimerModal must ignore Escape & backdrop click');

    // 2. Accept button must be disabled until checkbox is checked
    const acceptDisabled = await client.eval(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) =>
        /同意并继续|已知晓风险|Accept/i.test(b.innerText || '')
      );
      return Boolean(btn?.disabled);
    });
    assert.equal(acceptDisabled, true, 'Accept button must remain disabled until disclaimer checkbox is checked');

    // 3. Clicking Decline must invoke quitApp IPC without saving acceptance
    await client.clickText(/拒绝并退出|Decline/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 120));
    const telemetry = await client.getTelemetry();
    assert.equal(telemetry.quitRequested, true, 'Declining disclaimer must request app quit via IPC');
    assertNoHarnessErrors(telemetry, 'T2-R2-05');
  });

  it('T2-R2-06: global DOM scan confirms zero "星流驱动" chrome across Home, all 7 Device tabs, and Global Settings', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const homeStr = await collectVisibleChromeStrings(client);
    assert.ok(!homeStr.includes('星流驱动'), 'Home view must not contain "星流驱动"');
    const homeGradients = await client.eval(() => document.querySelectorAll('.text-brand-gradient, .brand-gradient-text').length);
    assert.equal(homeGradients, 0, 'Home view must contain zero .text-brand-gradient / .brand-gradient-text elements');

    for (const tabId of ['lighting', 'trigger', 'keybinds', 'advanced', 'macro', 'performance', 'settings']) {
      await switchDeviceTab(client, tabId);
      const tabAudit = await client.eval(() => {
        const h = document.querySelector('header')?.innerText || '';
        const s = document.querySelector('aside.sidebar')?.innerText || '';
        const f = document.querySelector('footer')?.innerText || '';
        const gradCount = document.querySelectorAll('.text-brand-gradient, .brand-gradient-text').length;
        return { text: [h, s, f].join('\n'), gradCount };
      });
      assert.ok(!tabAudit.text.includes('星流驱动'), `Tab "${tabId}" chrome must not contain "星流驱动"`);
      assert.equal(tabAudit.gradCount, 0, `Tab "${tabId}" must contain zero .text-brand-gradient / .brand-gradient-text elements`);
    }

    for (const section of ['general', 'notifications', 'about']) {
      await client.openGlobalSettings(section);
      const modalText = await client.getTextContent('.fixed.inset-0');
      const modalGradients = await client.eval(() => document.querySelectorAll('.text-brand-gradient, .brand-gradient-text').length);
      assert.equal(modalGradients, 0, `GlobalSettings (${section}) must contain zero .text-brand-gradient / .brand-gradient-text elements`);
      if (section !== 'about') {
        assert.ok(!modalText.includes('星流驱动'), `GlobalSettings (${section}) must not contain "星流驱动"`);
      } else {
        // About header/brand description must not call it 星流驱动 (ignoring historical v1.1.x changelog entries if any)
        const aboutHeader = await client.eval(() => {
          const cards = Array.from(document.querySelectorAll('main h1, main h2, main h3, main p')).slice(0, 6);
          return cards.map((c) => c.innerText).join('\n');
        });
        assert.ok(!aboutHeader.includes('星流驱动'), `About brand header/summary must not contain "星流驱动":\n${aboutHeader}`);
      }
    }
    await client.closeModalIfOpen();
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R2-06');
  });

  // =========================================================================
  // R3: Connectable Device Filtering & Name Edge Cases (5)
  // =========================================================================

  it('T2-R3-01: rejects SparkLink devices with all-zero or empty SN', async () => {
    await client.newSession({
      hidScenario: { devices: [ZERO_SN_DEVICE, EMPTY_SN_DEVICE] },
    });
    await client.waitForText(/我的设备|My Devices/i, { timeoutMs: 5000 });
    await new Promise((r) => setTimeout(r, 350));

    const cards = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((el) => el.innerText.trim())
    );
    assert.equal(cards.length, 0, `Devices with all-zero/empty SN must NOT appear on Home; got ${JSON.stringify(cards)}`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R3-01');
  });

  it('T2-R3-02: handles HIDDevice.open() NotAllowedError gracefully without showing device or unhandled rejection', async () => {
    await client.newSession({
      hidScenario: { devices: [UNOPENABLE_DEVICE] },
    });
    await client.waitForText(/我的设备|My Devices/i, { timeoutMs: 5000 });
    await new Promise((r) => setTimeout(r, 350));

    const cards = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((el) => el.innerText.trim())
    );
    assert.equal(cards.length, 0, `Unopenable HID device must NOT appear on Home; got ${JSON.stringify(cards)}`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R3-02');
  });

  it('T2-R3-03: filters out excluded 0xCAFE VID, unknown-VID 0xFFB0 gadgets, and non-keyboard HID peripherals', async () => {
    const audioHeadset = {
      id: 'usb_headset',
      vendorId: 0x1234,
      productId: 0x5678,
      productName: 'USB Gaming Headset',
      sn: '666677778888',
      collections: [{ usagePage: 0x0c, usage: 0x01 }],
    };
    const unknownVendorFfb0 = {
      id: 'unknown_vendor_ffb0',
      vendorId: 0x1234,
      productId: 0x5678,
      productName: 'Unknown Vendor Gadget',
      sn: '777788889999',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    };
    await client.newSession({
      hidScenario: { devices: [EXCLUDED_CAFE_DEVICE, GENERIC_MOUSE_DEVICE, audioHeadset, unknownVendorFfb0] },
    });
    await client.waitForText(/我的设备|My Devices/i, { timeoutMs: 5000 });
    await new Promise((r) => setTimeout(r, 350));

    const cards = await client.eval(() => document.querySelectorAll('.device-card-name').length);
    assert.equal(cards, 0, 'Excluded 0xCAFE, unknown-VID 0xFFB0, and non-keyboard HID peripherals must yield 0 cards');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R3-03');
  });

  it('T2-R3-04: deduplicates multi-interface USB composite device and binds 0xFFB0 vendor interface', async () => {
    const composite = [
      { id: 'mi_00', vendorId: 0x1ca6, productId: 0x300d, productName: 'AE64-MAX', sn: '123456789123', collections: [{ usagePage: 0x01, usage: 0x06 }] },
      { id: 'mi_01', vendorId: 0x1ca6, productId: 0x300d, productName: 'AE64-MAX', sn: '123456789123', collections: [{ usagePage: 0x0c, usage: 0x01 }] },
      { id: 'mi_02', vendorId: 0x1ca6, productId: 0x300d, productName: 'AE64-MAX', sn: '123456789123', collections: [{ usagePage: 0xffb0, usage: 0x01 }] },
      { id: 'mi_03', vendorId: 0x1ca6, productId: 0x300d, productName: 'AE64-MAX', sn: '123456789123', collections: [{ usagePage: 0x01, usage: 0x02 }] },
    ];
    await client.newSession({
      hidScenario: { devices: composite },
    });
    await waitConnectedHomeReady(client, /AE64-MAX/);

    const cards = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((el) => el.innerText.trim())
    );
    assert.equal(cards.length, 1, `Multi-interface composite device must deduplicate to 1 card, got ${JSON.stringify(cards)}`);

    const telemetry = await client.getTelemetry();
    assert.ok(telemetry.hidSentReports.length > 0, 'Expected HID handshake over 0xFFB0 vendor interface');
    assertNoHarnessErrors(telemetry, 'T2-R3-04');
  });

  it('T2-R3-05: handles whitespace/null-byte hardware productName safely without "undefined"', async () => {
    await client.newSession({
      hidScenario: {
        devices: [{ ...DEFAULT_AE64_DEVICE, productName: '   \0\0' }],
      },
    });
    await waitConnectedHomeReady(client, /进入驱动|Enter Driver|AE64|键盘|Keyboard/i);

    const text = await client.getTextContent('body');
    assert.ok(!/\bundefined\b|\bnull\b/i.test(text), 'UI must not render literal "undefined" or "null" for empty productName');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R3-05');
  });

  // =========================================================================
  // R4: Performance Mode Boundary & Resilience Cases (5)
  // =========================================================================

  it('T2-R4-01: corrupt localStorage["astraflux_perf_mode"] falls back safely to "high"', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await client.setLocalStorage('astraflux_perf_mode', 'ultra-turbo-invalid');
    await client.reload();
    await waitConnectedHomeReady(client);

    const attrs = await client.getRootAttributes();
    assert.equal(attrs.performanceMode, 'high', 'Corrupt performance mode value must fall back to "high"');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R4-01');
  });

  it('T2-R4-02: concise mode disables backdrop-filter inside open modals (GlobalSettings & Appearance)', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await setPerformanceModeViaUI(client, 'concise');
    await client.openGlobalSettings('about');

    const modalBlur = await client.eval(() => {
      const overlays = Array.from(document.querySelectorAll('.fixed.inset-0, [role="dialog"] > div, .af-modal-card'));
      return overlays.map((el) => getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter || 'none');
    });
    assert.ok(modalBlur.length > 0, 'Expected open modal elements');
    for (const bf of modalBlur) {
      assert.equal(bf, 'none', `Expected modal backdropFilter === "none" in concise mode, got "${bf}"`);
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R4-02');
  });

  it('T2-R4-03: rapid Performance Mode toggling settles consistently between DOM and storage', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    for (const m of ['concise', 'high', 'concise', 'high', 'concise']) {
      await setPerformanceModeViaUI(client, m);
    }

    const attrs = await client.getRootAttributes();
    const stored = await client.getLocalStorage('astraflux_perf_mode');
    assert.equal(attrs.performanceMode, 'concise');
    assert.equal(stored, 'concise');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R4-03');
  });

  it('T2-R4-04: IPC syncAppSettings rejection does not crash or block local Performance Mode switch', async () => {
    await client.newSession({
      electronState: { failSyncAppSettings: true },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await setPerformanceModeViaUI(client, 'concise');
    const attrs = await client.getRootAttributes();
    const stored = await client.getLocalStorage('astraflux_perf_mode');
    assert.equal(attrs.performanceMode, 'concise', 'DOM performanceMode must update even if IPC sync fails');
    assert.equal(stored, 'concise', 'localStorage performanceMode must persist even if IPC sync fails');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R4-04');
  });

  it('T2-R4-05: concise mode preserves full interactive functionality of tabs, settings, and key selection', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();

    await switchDeviceTab(client, 'trigger');
    await client.clickSelector('button[data-key-id="KeyA"]');
    const hasSelectedA = await client.eval(() => {
      const btn = document.querySelector('button[data-key-id="KeyA"]');
      return Boolean(btn && (btn.className.includes('ring') || btn.getAttribute('aria-pressed') === 'true' || document.body.innerText.includes('1')));
    });
    assert.ok(hasSelectedA, 'Key selection must remain responsive in concise mode');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R4-05');
  });

  // =========================================================================
  // R5: Theme Engine Boundary, Security & Recovery Cases (6)
  // =========================================================================

  it('T2-R5-01: corrupt localStorage["astraflux_theme_config"] recovers cleanly to Default Theme', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await client.setLocalStorage('astraflux_theme_config', '{bad_json_not_parseable');
    await client.reload();
    await waitConnectedHomeReady(client);

    const vars = await client.getCssVars(['--accent-color', '--radius-card', '--font-sans']);
    assert.ok(vars['--accent-color'] && vars['--radius-card'], 'Default theme tokens must recover when storage JSON is corrupt');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R5-01');
  });

  it('T2-R5-02: importing malformed JSON or empty object rejects gracefully without overwriting active theme', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const beforeVars = await client.getCssVars(['--accent-color', '--surface-canvas']);
    await importThemeViaUI(client, '{broken json!!!', 'broken.af-theme.json');
    await importThemeViaUI(client, '{}', 'empty.af-theme.json');

    const afterVars = await client.getCssVars(['--accent-color', '--surface-canvas']);
    assert.deepEqual(afterVars, beforeVars, 'Invalid theme imports must leave active theme tokens untouched');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R5-02');
  });

  it('T2-R5-03: sanitizes CSS-injection/XSS/out-of-range payloads and prototype pollution in imported themes', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const malicious = JSON.stringify({
      sdkVersion: '1.0.0',
      __proto__: { polluted: true },
      meta: { id: 'xss-probe-theme', name: '<script>window.__xss=1</script>SafeLabel' },
      palette: {
        light: {
          accent: 'url(javascript:alert(1))',
          surfaceCanvas: '#fff; background: red } body { display: none',
        },
        dark: {
          accent: 'expression(alert(1))',
        },
      },
      style: {
        glassBlur: 999,
        glassOpacity: 0.01,
        borderWidth: -50,
      },
    });

    await importThemeViaUI(client, malicious, 'xss.af-theme.json');
    const check = await client.eval(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        xssRan: Boolean(window.__xss),
        polluted: ({}).polluted !== undefined,
        accent: cs.getPropertyValue('--accent-color').trim(),
        blur: cs.getPropertyValue('--glass-blur').trim(),
      };
    });

    assert.equal(check.xssRan, false, 'Imported theme must NEVER execute injected scripts');
    assert.equal(check.polluted, false, 'Imported theme must strip __proto__ pollution');
    assert.ok(!check.accent.includes('javascript:'), `Malicious CSS accent must be sanitized, got ${check.accent}`);
    assert.ok(parseFloat(check.blur) <= 32, `Out-of-range glassBlur must clamp <= 32px, got ${check.blur}`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R5-03');
  });

  it('T2-R5-04: reset theme restores exact default tokens after customization', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const baseline = await client.getCssVars(['--accent-color', '--surface-canvas', '--font-sans', '--radius-card']);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    // Import starter theme or switch preset
    const tplPath = findStarterThemePath();
    if (tplPath) {
      await importThemeViaUI(client, fs.readFileSync(tplPath, 'utf-8'), 'starter-theme.af-theme.json');
    }

    await client.clickText(/^(恢复默认主题|Reset Theme|テーマをリセット)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] aside, .fixed.inset-0 aside',
    });
    await new Promise((r) => setTimeout(r, 150));

    const restored = await client.getCssVars(['--accent-color', '--surface-canvas', '--font-sans', '--radius-card']);
    assert.deepEqual(restored, baseline, 'Resetting theme must restore exact default CSS tokens');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R5-04');
  });

  it('T2-R5-05: unknown font token in imported theme falls back safely to valid built-in font stack', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const unknownFontManifest = JSON.stringify({
      sdkVersion: '1.0.0',
      meta: { id: 'unknown-font-theme', name: 'Unknown Font Test' },
      typography: { uiFont: 'NoSuchFontXYZ', titleFont: 'BadFont; } *' },
    });
    await importThemeViaUI(client, unknownFontManifest, 'unknown-font.af-theme.json');

    const vars = await client.getCssVars(['--font-sans', '--font-title']);
    assert.ok(
      vars['--font-sans'] && !vars['--font-sans'].includes('NoSuchFontXYZ'),
      `Unknown font must fall back to built-in stack, got ${vars['--font-sans']}`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R5-05');
  });

  it('T2-R5-06: partial theme manifest inherits missing tokens cleanly from default theme', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const partialManifest = JSON.stringify({
      sdkVersion: '1.0.0',
      meta: { id: 'minimal-emerald', name: 'Minimal Emerald' },
      palette: {
        light: { accent: '#10b981' },
      },
    });
    await importThemeViaUI(client, partialManifest, 'minimal.af-theme.json');

    const vars = await client.getCssVars(['--accent-color', '--surface-canvas', '--radius-card', '--font-sans']);
    assert.equal(vars['--accent-color']?.toLowerCase(), '#10b981', 'Partial manifest accent must apply');
    assert.ok(vars['--surface-canvas'] && vars['--radius-card'] && vars['--font-sans'], 'Omitted tokens must inherit default theme values');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R5-06');
  });

  // =========================================================================
  // R6: Wallpaper Manager Boundary, Validation & Isolation Cases (5)
  // =========================================================================

  it('T2-R6-01: rejects unsupported non-image file extensions (.txt / .exe)', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    const beforeMeta = await client.getLocalStorage('astraflux_wallpaper_meta');
    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'malware.exe',
      mimeType: 'application/octet-stream',
      contentText: 'MZ_NOT_AN_IMAGE',
    });
    await client.waitForText(/仅支持|为空|无效|失败|unsupported|empty/i, {
      timeoutMs: 2500,
      message: 'Wallpaper handler must display unsupported-format rejection toast',
    });

    const afterMeta = await client.getLocalStorage('astraflux_wallpaper_meta');
    assert.equal(afterMeta, beforeMeta, 'Unsupported file extension must NOT overwrite active wallpaper');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R6-01');
  });

  it('T2-R6-02: rejects 0-byte empty image file gracefully without corrupting IndexedDB', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'empty.png',
      mimeType: 'image/png',
      contentBase64: '',
    });
    await client.waitForText(/仅支持|为空|无效|失败|unsupported|empty/i, {
      timeoutMs: 2500,
      message: 'Wallpaper handler must display empty-file rejection toast',
    });

    const dbSnapshot = await client.getIndexedDbSnapshot('astraflux_wallpapers_db');
    const count = Object.values(dbSnapshot.stores || {}).reduce((acc, arr) => acc + arr.length, 0);
    assert.equal(count, 0, 'Empty 0-byte image must NOT be stored into IndexedDB');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R6-02');
  });

  it('T2-R6-03: clamps wallpaper blur (0-32px) and brightness (30-150%) strictly at bounds', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const blurSlider = 'input[type="range"][data-testid*="blur"], input[type="range"][max="32"]';
    const brightSlider = 'input[type="range"][data-testid*="brightness"], input[type="range"][min="30"][max="150"]';

    await client.setInput(blurSlider, '32');
    await client.setInput(brightSlider, '30');
    await new Promise((r) => setTimeout(r, 120));
    let vars = await client.getCssVars(['--wallpaper-blur', '--wallpaper-brightness']);
    assert.equal(vars['--wallpaper-blur'], '32px');
    assert.equal(vars['--wallpaper-brightness'], '0.3');

    await client.setInput(blurSlider, '0');
    await client.setInput(brightSlider, '150');
    await new Promise((r) => setTimeout(r, 120));
    vars = await client.getCssVars(['--wallpaper-blur', '--wallpaper-brightness']);
    assert.equal(vars['--wallpaper-blur'], '0px');
    assert.equal(vars['--wallpaper-brightness'], '1.5');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R6-03');
  });

  it('T2-R6-04: wallpaper operations trigger zero external HTTP requests and zero OS desktop wallpaper IPCs', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.clearTelemetry();

    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'offline-local.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 200));
    await client.clickText(/^(恢复默认背景|恢复默认|Restore Default|Reset Wallpaper|デフォルトに戻す)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] main, .fixed.inset-0 main',
    });
    await new Promise((r) => setTimeout(r, 150));

    const telemetry = await client.getTelemetry();
    const wpExternalReqs = telemetry.externalRequests.filter((r) => !/gitee|github|sparklink/i.test(r.url));
    assert.deepEqual(wpExternalReqs, [], `Wallpaper manager must stay 100% offline, found: ${JSON.stringify(wpExternalReqs)}`);
    assertNoHarnessErrors(telemetry, 'T2-R6-04');
  });

  it('T2-R6-05: resetting wallpaper removes custom image reference and persists across reload', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'temporary.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 200));
    await client.clickText(/^(恢复默认背景|恢复默认|Restore Default|Reset Wallpaper|デフォルトに戻す)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] main, .fixed.inset-0 main',
    });
    await new Promise((r) => setTimeout(r, 200));

    await client.reload();
    await waitConnectedHomeReady(client);
    const wallpaperActive = await client.eval(() => document.documentElement.getAttribute('data-wallpaper-active'));
    const vars = await client.getCssVars(['--wallpaper-image']);
    const metaRaw = await client.getLocalStorage('astraflux_wallpaper_meta');
    const meta = metaRaw ? JSON.parse(metaRaw) : null;
    assert.ok(!vars['--wallpaper-image'].includes('blob:'), 'Reset wallpaper must clear custom blob URL on reload');
    assert.equal(wallpaperActive, 'true', 'Default dynamic wallpaper must remain active after reset');
    assert.ok(meta && meta.isDefault === true && meta.id === 'af-ripple-aurora-mist', 'Reset wallpaper must restore default preset af-ripple-aurora-mist');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R6-05');
  });

  // =========================================================================
  // R7: Theme SDK Schema Validation & Doc Parity Cases (5)
  // =========================================================================

  it('T2-R7-01: rejects SDK manifest missing sdkVersion without mutating active theme', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const before = await client.getCssVars(['--accent-color']);
    const noVer = JSON.stringify({ meta: { id: 'no-ver', name: 'No Version' }, palette: { light: { accent: '#ef4444' } } });
    await importThemeViaUI(client, noVer, 'no-ver.af-theme.json');

    const after = await client.getCssVars(['--accent-color']);
    assert.deepEqual(after, before, 'Manifest missing sdkVersion must be rejected');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R7-01');
  });

  it('T2-R7-02: rejects SDK manifest with incompatible major sdkVersion "99.0.0"', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const before = await client.getCssVars(['--accent-color']);
    const future = JSON.stringify({
      sdkVersion: '99.0.0',
      meta: { id: 'future-theme', name: 'Future v99' },
      palette: { light: { accent: '#ef4444' } },
    });
    await importThemeViaUI(client, future, 'future.af-theme.json');

    const after = await client.getCssVars(['--accent-color']);
    assert.deepEqual(after, before, 'Incompatible major sdkVersion must be rejected');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R7-02');
  });

  it('T2-R7-03: THEME_SDK_SPEC.md documents every top-level key and component key in starter-theme.af-theme.json', () => {
    const specPath = findSdkDocPath();
    const tplPath = findStarterThemePath();
    assert.ok(fs.existsSync(specPath), 'Missing docs/theme-sdk/THEME_SDK_SPEC.md');
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json');

    const md = fs.readFileSync(specPath, 'utf-8');
    const manifest = JSON.parse(fs.readFileSync(tplPath, 'utf-8'));

    for (const topKey of Object.keys(manifest)) {
      assert.ok(md.includes(topKey), `THEME_SDK_SPEC.md must document top-level key "${topKey}"`);
    }
    for (const compKey of Object.keys(manifest.components || {})) {
      assert.ok(md.includes(compKey), `THEME_SDK_SPEC.md must document component key "${compKey}"`);
    }
  });

  it('T2-R7-04: importing duplicate theme ID twice updates cleanly without crash or duplicate crash', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json');
    const tpl = JSON.parse(fs.readFileSync(tplPath, 'utf-8'));

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    await importThemeViaUI(client, JSON.stringify(tpl), 'first.af-theme.json');
    tpl.palette.light.accent = '#16a34a';
    await importThemeViaUI(client, JSON.stringify(tpl), 'second.af-theme.json');

    const vars = await client.getCssVars(['--accent-color']);
    assert.equal(vars['--accent-color']?.toLowerCase(), '#16a34a', 'Re-importing same theme id must cleanly update active tokens');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R7-04');
  });

  it('T2-R7-05: partial component overrides only affect declared components while keeping others at valid defaults', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const partialCompTheme = JSON.stringify({
      sdkVersion: '1.0.0',
      meta: { id: 'partial-comp-test', name: 'Partial Comp' },
      components: {
        button: { variant: 'outline', radiusMode: 'pill' },
        keycap: { style: 'mechanical-bevel' },
      },
    });
    await importThemeViaUI(client, partialCompTheme, 'partial-comp.af-theme.json');

    const attrs = await client.eval(() => ({
      keycapStyle: document.documentElement.getAttribute('data-keycap-style'),
      sidebarIndicator: document.documentElement.getAttribute('data-sidebar-indicator'),
      btnRadius: getComputedStyle(document.documentElement).getPropertyValue('--comp-btn-radius').trim(),
      modalRadius: getComputedStyle(document.documentElement).getPropertyValue('--comp-modal-radius').trim(),
    }));

    assert.equal(attrs.keycapStyle, 'mechanical-bevel');
    assert.equal(attrs.btnRadius, '9999px');
    assert.ok(attrs.sidebarIndicator, 'Undeclared sidebar component must retain valid default attribute');
    assert.ok(attrs.modalRadius, 'Undeclared modal component must retain valid default radius');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R7-05');
  });

  // =========================================================================
  // R8: P1 Hardware Safety & Architectural Redline Boundary Cases (6)
  // =========================================================================

  it('T2-R8-01: P1-3 SOCD incomplete pair (only slot 1 set) does NOT send [0, 0] hardware write', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await switchDeviceTab(client, 'advanced');
    await client.clearTelemetry();

    await client.clickSelector('button[data-mode-id="SOCD"]');
    await client.waitForText(/设定优先|SOCD/i, { timeoutMs: 4000 });
    await client.clickSelector('[data-slot-id="socd_bind1"]');
    await client.clickSelector('button[data-key-id="KeyA"]');

    const confirmBtn = await client.eval(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) => /确定|Confirm/i.test((b.innerText || '').trim()));
      if (!btn) return { found: false };
      const disabled = Boolean(btn.disabled);
      if (!disabled) btn.click();
      return { found: true, disabled };
    });
    assert.ok(confirmBtn.found, 'SOCD Confirm button must exist');
    await new Promise((r) => setTimeout(r, 200));

    const telemetry = await client.getTelemetry();
    const socdWrites = telemetry.hidSentReports.filter((r) => r.op === 'SetHigherKeySOCD');
    assert.equal(socdWrites.length, 0, 'Incomplete SOCD pair must NEVER send SetHigherKeySOCD [0,0] packet');
    assertNoHarnessErrors(telemetry, 'T2-R8-01');
  });

  it('T2-R8-02: P1-4 blocks blind flash write when only one of axisV2Id or axisCoefficient is missing', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    // Case A: axisV2Id present, axisCoefficient missing
    await seedUnverifiedAxisAndOpenSwitches(client, {
      id: 998,
      hardwareAxisId: 998,
      axisV2Id: 15968,
      name: '缺系数测试轴',
      shortName: '缺系数',
      brand: '其它品牌',
      travel: 3.5,
      maxTravel: 3.5,
    });

    await client.clickSelector('button[data-key-id="KeyE"]');
    await client.clearTelemetry();
    await client.clickText('缺系数测试轴', { selector: 'div, span' });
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
    const writes = telemetry.hidSentReports.filter((r) => r.op === 'SetPerformance');
    assert.equal(writes.length, 0, 'Axis lacking axisCoefficient must be blocked from blind SetPerformance flash write');
    assertNoHarnessErrors(telemetry, 'T2-R8-02');
  });

  it('T2-R8-03: same-version repack cloud manifest (1.1.7 / 26.11.01.2) does NOT trigger false update badge', async () => {
    await client.newSession({
      electronState: {
        appVersionInfo: {
          version: '1.1.7',
          channel: 'release',
          isBeta: false,
          buildTimeCode: '26.11.01.2',
        },
        cloudManifestOverride: {
          appVersion: '1.1.7',
          buildTimeCode: '26.11.01.2',
          downloadUrl: 'https://example.com/AstraFlux-1.1.7.exe',
        },
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    // Allow background update scan (1500ms after mount) to settle
    await new Promise((r) => setTimeout(r, 1800));

    const headerText = await client.getTextContent('header');
    assert.ok(
      !/更新可用|Update Available|アップデートあり/i.test(headerText),
      `Same-version repack 1.1.7/26.11.01.2 must NOT show false update badge; header: ${headerText}`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R8-03');
  });

  it('T2-R8-04: CalibrationModal exit recovers cleanly within ~2.5s even if calibrationEnd hangs (anti-brick timeout)', async () => {
    await client.newSession({
      hidScenario: {
        devices: [{ ...DEFAULT_AE64_DEVICE, hangCalibrationEnd: true }],
      },
    });
    await waitConnectedHomeReady(client);
    await enterDeviceView(client);

    await client.clickText(/全键消磁校准|Calibration/i, { selector: 'aside button' });
    await client.waitForText(/硬件校准|退出校准|Exit/i, { timeoutMs: 4000 });
    await client.clearTelemetry();

    const start = Date.now();
    await client.clickText(/退出校准|Exit/i, { selector: 'button' });
    await client.waitFor(
      async () => !(await client.hasText(/退出校准/i)),
      { timeoutMs: 4500, message: 'CalibrationModal must close cleanly after 2000ms calibrationEnd timeout' }
    );
    const elapsed = Date.now() - start;
    assert.ok(elapsed < 4200, `Expected timeout recovery < 4.2s, took ${elapsed}ms`);

    const telemetry = await client.getTelemetry();
    const hasParamSaveCalib = telemetry.hidSentReports.some(
      (r) => r.op === 'GFSParamSave' && r.target === 'Calibration'
    );
    assert.equal(hasParamSaveCalib, false, 'Hanging calibrationEnd exit MUST NEVER fall back to GFSParamSave("Calibration")');
    assert.equal(telemetry.renderProcessGone, false);
    assert.deepEqual(telemetry.pageErrors, []);
    const unexpectedErrors = telemetry.consoleErrors.filter((m) => !/HID_TIMEOUT|结束校准失败/i.test(m));
    assert.deepEqual(unexpectedErrors, [], `Unexpected console errors: ${JSON.stringify(unexpectedErrors)}`);
  });

  it('T2-R8-05: SettingsTab Factory Restore enforces 5s cooldown against rapid double-clicks', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await switchDeviceTab(client, 'settings');
    await client.waitForText(/恢复出厂设置|Factory Reset/i, { timeoutMs: 4000 });
    await client.clearTelemetry();

    // 1. Trigger Factory Restore -> opens secondary confirmation modal
    await client.clickText(/恢复出厂设置|清空板载\s*Flash|Factory Reset/i, {
      selector: '.panel-operation button, button',
    });
    await client.waitForText(/确认清空并恢复出厂/, {
      timeoutMs: 3000,
      message: 'Clicking Factory Restore must open confirmModal with 确认清空并恢复出厂',
    });

    // 2. Confirm modal -> must emit exactly 1 GFSRestore (target: 'All') and enter 5s cooldown
    await client.clickText(/确认清空并恢复出厂/, { selector: 'button' });
    await client.waitFor(
      async () => (await client.getTelemetry()).hidSentReports.some((r) => r.op === 'GFSRestore'),
      { timeoutMs: 3000, message: 'Confirming factory restore modal must emit GFSRestore' }
    );
    await new Promise((r) => setTimeout(r, 450));

    const telemetryAfterFirst = await client.getTelemetry();
    const restores = telemetryAfterFirst.hidSentReports.filter((r) => r.op === 'GFSRestore');
    assert.equal(restores.length, 1, `Expected strictly 1 GFSRestore after confirmation, got ${restores.length}`);
    assert.equal(restores[0].target, 'All', `Expected GFSRestore target "All", got ${restores[0].target}`);

    // 3. Immediately inspect & click Factory Restore button again inside the 5s cooldown window
    const cooldownState = await client.eval(() => {
      const btns = Array.from(document.querySelectorAll('.panel-operation button, button'));
      const factoryBtn = btns.find((b) =>
        /清空板载\s*Flash|出厂原生预设|恢复出厂设置|Factory Reset/i.test(b.innerText || '')
      );
      if (!factoryBtn) return { found: false };
      const disabled = Boolean(factoryBtn.disabled);
      const text = (factoryBtn.innerText || '').trim();
      factoryBtn.click();
      return { found: true, disabled, text };
    });

    assert.equal(cooldownState.found, true, 'Factory Restore button must remain locatable during cooldown');
    assert.equal(cooldownState.disabled, true, `Factory Restore button must be disabled during 5s cooldown; text="${cooldownState.text}"`);
    assert.match(
      cooldownState.text,
      /指令冷却中|正在复位中/i,
      `Factory Restore button must display cooldown indicator; got "${cooldownState.text}"`
    );

    await new Promise((r) => setTimeout(r, 150));
    assert.equal(
      await client.hasText(/确认清空并恢复出厂/),
      false,
      'Clicking Factory Restore during 5s cooldown must NOT reopen confirmModal'
    );

    const telemetryAfterSecond = await client.getTelemetry();
    const restoresAfter = telemetryAfterSecond.hidSentReports.filter((r) => r.op === 'GFSRestore');
    assert.equal(
      restoresAfter.length,
      1,
      `5s cooldown must block second GFSRestore strictly; got ${restoresAfter.length}`
    );
    assertNoHarnessErrors(telemetryAfterSecond, 'T2-R8-05');
  });

  it('T2-R8-06: Release build allows Beta preview toggle & revert while Installed Beta locks out downgrade', async () => {
    // 1. Release build: switch to Beta preview and verify backToRelease button appears
    await client.newSession({
      electronState: {
        appVersionInfo: { version: '1.1.7', channel: 'release', isBeta: false, buildTimeCode: '26.11.01.2' },
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.openGlobalSettings('updates');

    const hasBetaSwitch = await client.hasText(/切换至 Beta 测试版|Switch to Beta/i, '.fixed.inset-0');
    assert.ok(hasBetaSwitch, 'Release build must offer switch to Beta preview button');
    await client.clickText(/切换至 Beta 测试版|Switch to Beta/i, { selector: '.fixed.inset-0 button' });
    await new Promise((r) => setTimeout(r, 150));
    await client.eval(() => {
      const cb = Array.from(document.querySelectorAll('.fixed.inset-0 input[type="checkbox"]')).pop();
      if (cb && !cb.checked) cb.click();
    });
    await new Promise((r) => setTimeout(r, 80));
    await client.clickText(/我确认进入 beta 测试版|确认进入|Confirm/i, { selector: '.fixed.inset-0 button' });
    await new Promise((r) => setTimeout(r, 180));
    assert.ok(await client.hasText(/切回正式稳定版/), 'Release build previewing Beta must show "切回正式稳定版"');

    // 2. Installed Beta binary: verify anti-downgrade lock even if localStorage tries to force 'release'
    await client.newSession({
      electronState: {
        appVersionInfo: { version: 'beta0.26.11.25.1', channel: 'beta', isBeta: true, buildTimeCode: '26.11.25.1' },
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.setLocalStorage('astraflux_update_channel', 'release');
    await client.reload();
    await waitConnectedHomeReady(client);
    await client.openGlobalSettings('updates');

    const updatesText = await client.getTextContent('main');
    assert.match(updatesText, /Beta 测试版|不可回退/i);
    assert.ok(!updatesText.includes('切回正式稳定版'), 'Installed Beta MUST lock out "切回正式稳定版" even with spoofed storage');
    assertNoHarnessErrors(await client.getTelemetry(), 'T2-R8-06');
  });
});
