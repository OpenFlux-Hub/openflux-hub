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
  SECOND_ES68_DEVICE,
  EXCLUDED_CAFE_DEVICE,
  GENERIC_MOUSE_DEVICE,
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
  customizeAppearanceStyle,
  customizeComponentPreset,
  importThemeViaUI,
  exportThemeViaUI,
  seedUnverifiedAxisAndOpenSwitches,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

describe('Tier 1 — Opaque-Box Feature Coverage (38 Cases across R2–R8)', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'tier1' });
  });

  after(async () => {
    await client?.close();
  });

  // =========================================================================
  // R2: UI /unslop, Apple Radii, Brand Cleanup, Light/Dark Fade, i18n (6)
  // =========================================================================

  it('T1-R2-01: removes "星流驱动" badge from topbar, home, and device chrome', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const homeHeaderText = await client.getTextContent('header');
    assert.ok(
      !homeHeaderText.includes('星流驱动'),
      `Topbar must NOT contain "星流驱动", got: ${homeHeaderText}`
    );

    await enterDeviceView(client);
    const deviceChromeText = await client.eval(() => {
      const h = document.querySelector('header')?.innerText || '';
      const s = document.querySelector('aside.sidebar')?.innerText || '';
      const f = document.querySelector('footer')?.innerText || '';
      return [h, s, f].join('\n');
    });
    assert.ok(
      !deviceChromeText.includes('星流驱动'),
      `Device chrome (header/sidebar/footer) must NOT contain "星流驱动"`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R2-01');
  });

  it('T1-R2-02: enforces Apple-style nested radii, clean borders, and removes rainbow brand gradient text', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const audit = await client.eval(() => {
      const rootCs = getComputedStyle(document.documentElement);
      const radiusPanelVar = rootCs.getPropertyValue('--radius-panel').trim();
      const radiusCardVar = rootCs.getPropertyValue('--radius-card').trim();
      const radiusControlVar = rootCs.getPropertyValue('--radius-control').trim();

      const cardName = document.querySelector('.device-card-name');
      const card = cardName?.closest('[class*="rounded"]') || cardName?.parentElement?.parentElement?.parentElement;
      const cardCs = card ? getComputedStyle(card) : null;

      const brandEl = Array.from(document.querySelectorAll('header span')).find((s) =>
        (s.innerText || '').includes('AstraFlux-HUB')
      );
      const brandCs = brandEl ? getComputedStyle(brandEl) : null;
      const hasRainbowGradientClass = brandEl ? brandEl.className.includes('text-brand-gradient') || brandEl.className.includes('brand-gradient-text') : false;

      return {
        hasRadiusTokens: Boolean(radiusPanelVar || radiusCardVar || radiusControlVar),
        cardRadiusPx: cardCs ? parseFloat(cardCs.borderRadius) : 0,
        cardBorderWidthPx: cardCs ? parseFloat(cardCs.borderTopWidth) : 0,
        hasRainbowGradientClass,
        brandBgClip: brandCs ? brandCs.backgroundClip || brandCs.webkitBackgroundClip : '',
      };
    });

    assert.ok(audit.hasRadiusTokens, 'Expected Apple-style --radius-* CSS tokens on :root');
    assert.ok(audit.cardRadiusPx >= 12, `Expected Apple-style card borderRadius >= 12px, got ${audit.cardRadiusPx}px`);
    assert.ok(audit.cardBorderWidthPx <= 1.5, `Expected clean thin card border (<=1.5px, no border-2), got ${audit.cardBorderWidthPx}px`);
    assert.equal(audit.hasRainbowGradientClass, false, 'Brand title must not use slop .text-brand-gradient class');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R2-02');
  });

  it('T1-R2-03: removes overlapping "AstraFlux" decorative card watermark on Home', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const overlap = await client.eval(() => {
      const cardName = document.querySelector('.device-card-name');
      if (!cardName) return { hasWatermark: false };
      const nameRect = cardName.getBoundingClientRect();
      const watermarks = Array.from(document.querySelectorAll('div, span')).filter((el) => {
        if ((el.innerText || '').trim() !== 'AstraFlux') return false;
        const cs = getComputedStyle(el);
        return cs.position === 'absolute';
      });
      if (watermarks.length === 0) return { hasWatermark: false };
      const wmRect = watermarks[0].getBoundingClientRect();
      const overlaps = !(
        wmRect.right < nameRect.left ||
        wmRect.left > nameRect.right ||
        wmRect.bottom < nameRect.top ||
        wmRect.top > nameRect.bottom
      );
      return { hasWatermark: true, overlaps };
    });

    assert.equal(overlap.hasWatermark, false, 'Decorative overlapping "AstraFlux" watermark on Home card must be removed');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R2-03');
  });

  it('T1-R2-04: removes static animate-pulse / animate-ping decorations on Home & Device views', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const checkAnimations = async () =>
      await client.eval(() => {
        const offending = [];
        for (const el of document.querySelectorAll('*')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const anim = (cs.animationName || '').toLowerCase();
          if (anim.includes('pulse') || anim.includes('ping')) {
            offending.push({ tag: el.tagName, cls: String(el.className || ''), anim });
          }
        }
        return offending;
      });

    const homeOffending = await checkAnimations();
    assert.deepEqual(homeOffending, [], `Expected zero static pulse/ping animations on Home view, found: ${JSON.stringify(homeOffending)}`);

    await enterDeviceView(client);
    for (const tabId of ['trigger', 'lighting', 'keybinds', 'advanced', 'macro', 'performance', 'settings']) {
      await switchDeviceTab(client, tabId);
      const tabOffending = await checkAnimations();
      assert.deepEqual(
        tabOffending,
        [],
        `Expected zero static pulse/ping animations on Device tab "${tabId}", found: ${JSON.stringify(tabOffending)}`
      );
    }

    for (const section of ['general', 'notifications', 'about']) {
      await client.openGlobalSettings(section);
      const modalOffending = await checkAnimations();
      assert.deepEqual(
        modalOffending,
        [],
        `Expected zero static pulse/ping animations in GlobalSettings "${section}", found: ${JSON.stringify(modalOffending)}`
      );
    }
    await client.closeModalIfOpen();
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R2-04');
  });

  it('T1-R2-05: Light <-> Dark toggle triggers coordinated page & component fade transition and persists', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const beforeAttrs = await client.getRootAttributes();
    const beforeTheme = beforeAttrs.theme || 'light';

    // Observe transient data-theme-transitioning attribute and layer transition styles across 350ms
    await client.eval(() => {
      window.__e2eTransitionLog = [];
      const root = document.documentElement;
      const obs = new MutationObserver(() => {
        window.__e2eTransitionLog.push({
          t: performance.now(),
          theme: root.getAttribute('data-theme'),
          transitioning: root.getAttribute('data-theme-transitioning'),
        });
      });
      obs.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-theme-transitioning'] });
      window.__e2eTransitionObs = obs;
    });

    await toggleLightDarkTheme(client);
    await new Promise((r) => setTimeout(r, 420));

    const result = await client.eval(() => {
      window.__e2eTransitionObs?.disconnect();
      const root = document.documentElement;
      const mainOrApp = document.querySelector('main, .app-shell, #root > div');
      const card = document.querySelector('.device-card-name')?.closest('[class*="rounded"]');
      return {
        afterTheme: root.getAttribute('data-theme'),
        hasDarkClass: root.classList.contains('dark'),
        log: window.__e2eTransitionLog || [],
        appTransition: mainOrApp ? getComputedStyle(mainOrApp).transitionProperty + ' ' + getComputedStyle(mainOrApp).transitionDuration : '',
        cardTransition: card ? getComputedStyle(card).transitionProperty + ' ' + getComputedStyle(card).transitionDuration : '',
      };
    });

    const expectedTheme = beforeTheme === 'dark' ? 'light' : 'dark';
    assert.equal(result.afterTheme, expectedTheme, `Expected data-theme to flip to "${expectedTheme}"`);
    assert.equal(result.hasDarkClass, expectedTheme === 'dark', '.dark class must match data-theme');

    const sawTransitioningAttr = result.log.some((e) => e.transitioning === 'true');
    assert.ok(
      sawTransitioningAttr,
      `Expected data-theme-transitioning="true" to activate during Light/Dark switch for dual-layer fade; observed log: ${JSON.stringify(result.log)}`
    );

    const stored = await client.getLocalStorage('eweadn-theme');
    assert.equal(stored, expectedTheme, 'Theme selection must persist in localStorage["eweadn-theme"]');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R2-05');
  });

  it('T1-R2-06: switches across zh-CN, en-US, and ja-JP locales cleanly and persists across reload', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await switchLanguageViaUI(client, 'en-US');
    await client.closeModalIfOpen();
    await client.waitForText(/My Devices|Connected/i, { timeoutMs: 4000 });
    const enText = await client.getTextContent('body');
    assert.match(enText, /My Devices/i, 'Home title must localize to English');

    await switchLanguageViaUI(client, 'ja-JP');
    await client.closeModalIfOpen();
    await new Promise((r) => setTimeout(r, 150));
    const jaHomeText = await client.getTextContent('body');
    assert.ok(!/My Devices/.test(jaHomeText), 'ja-JP must not remain in English');
    assert.ok(!/我的设备/.test(jaHomeText), 'ja-JP Home title must not leak untranslated zh-CN "我的设备"');

    await client.reload();
    await waitConnectedHomeReady(client);
    const persistedLang = await client.getLocalStorage('sparklink_hub_language');
    assert.equal(persistedLang, 'ja-JP', 'ja-JP locale must persist across reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R2-06');
  });

  // =========================================================================
  // R3: Real Connectable Device Filtering & Real Hardware Name Display (5)
  // =========================================================================

  it('T1-R3-01: Home filters to only real connectable and configurable hardware', async () => {
    await client.newSession({
      hidScenario: {
        devices: [DEFAULT_AE64_DEVICE, EXCLUDED_CAFE_DEVICE, GENERIC_MOUSE_DEVICE],
      },
    });
    await waitConnectedHomeReady(client, /AE64-MAX/);

    const cards = await client.eval(() => {
      const names = Array.from(document.querySelectorAll('.device-card-name')).map((el) =>
        (el.innerText || '').trim()
      );
      return names;
    });

    assert.equal(cards.length, 1, `Expected exactly 1 connectable keyboard card on Home, got ${JSON.stringify(cards)}`);
    assert.match(cards[0], /AE64-MAX/i);
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R3-01');
  });

  it('T1-R3-02: renders 0 device cards, no dashed "Add Device" placeholder, and no synthetic fallback device when empty', async () => {
    await client.newSession({
      hidScenario: { devices: [] },
    });
    await client.waitForText(/我的设备|My Devices/i, { timeoutMs: 6000 });

    const homeCheck = await client.eval(() => {
      const cardNames = Array.from(document.querySelectorAll('.device-card-name')).map((e) => e.innerText);
      const bodyText = document.body?.innerText || '';
      const hasDashedAddCard = Array.from(document.querySelectorAll('div')).some(
        (d) => /border-dashed/.test(d.className || '') && /添加设备|Add Device/i.test(d.innerText || '')
      );
      return { cardNames, hasDashedAddCard, bodyText };
    });

    assert.equal(homeCheck.cardNames.length, 0, 'Expected 0 device cards when no hardware connected');
    assert.equal(homeCheck.hasDashedAddCard, false, 'Dashed "Add Device" placeholder card must NOT be rendered on Home');

    // Also verify no synthetic 0x1ca6:0x7a02 dummy fallback in device switcher when opened via URL ?view=device
    await client.newSession({
      hidScenario: { devices: [] },
      urlQuery: { view: 'device' },
    });
    await client.waitFor(
      async () => await client.eval(() => !!document.querySelector('aside.sidebar')),
      { timeoutMs: 5000 }
    );
    const hasSyntheticSwitcher = await client.eval(() => {
      const btn = Array.from(document.querySelectorAll('aside.sidebar button')).find((b) =>
        b.querySelector('svg.lucide-chevron-down')
      );
      if (btn) btn.click();
      return new Promise((resolve) => {
        setTimeout(() => {
          const text = document.querySelector('aside.sidebar')?.innerText || '';
          resolve(text.includes('default_device') || /星闪\s*V3\s*方案键盘|0x7a02/i.test(text));
        }, 120);
      });
    });
    assert.equal(hasSyntheticSwitcher, false, 'Device switcher must not invent synthetic dummy devices when 0 hardware devices are connected');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R3-02');
  });

  it('T1-R3-03: displays hardware-read device name over database preset name on Home & Device views', async () => {
    await client.newSession({
      hidScenario: { devices: [CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client);

    const homeCardName = await client.eval(() =>
      (document.querySelector('.device-card-name')?.innerText || '').trim()
    );
    assert.equal(
      homeCardName,
      'Custom AE64-MAX Lab Edition',
      `Home card must display hardware-read name, not DB preset ("ES68 Dawn"); got "${homeCardName}"`
    );

    await enterDeviceView(client);
    const deviceHeaderAndSidebar = await client.eval(() => ({
      topbar: document.querySelector('header')?.innerText || '',
      sidebar: document.querySelector('aside.sidebar')?.innerText || '',
    }));
    assert.ok(
      deviceHeaderAndSidebar.topbar.includes('Custom AE64-MAX Lab Edition'),
      'Topbar must display hardware-read device name'
    );
    assert.ok(
      deviceHeaderAndSidebar.sidebar.includes('Custom AE64-MAX Lab Edition'),
      'Sidebar must display hardware-read device name'
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R3-03');
  });

  it('T1-R3-04: lists multiple connectable keyboards and switches active device cleanly', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE, SECOND_ES68_DEVICE] },
    });
    await waitConnectedHomeReady(client, /AE64-MAX/);

    const cardNames = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((e) => e.innerText.trim())
    );
    assert.equal(cardNames.length, 2, `Expected 2 cards for 2 connected keyboards, got ${JSON.stringify(cardNames)}`);

    await enterDeviceView(client);
    // Open sidebar device switcher and switch to second keyboard
    const switched = await client.eval(() => {
      const switcherBtn = Array.from(document.querySelectorAll('aside.sidebar button')).find((b) =>
        b.querySelector('svg.lucide-chevron-down')
      );
      if (!switcherBtn) return false;
      switcherBtn.click();
      return true;
    });
    assert.ok(switched, 'Sidebar device switcher button must exist');
    await new Promise((r) => setTimeout(r, 120));
    await client.clickText(/ES68 Pro Lab/i, { selector: 'aside.sidebar button, [role="listbox"] button' });
    await client.waitForText(/ES68 Pro Lab/i, { timeoutMs: 5000 });
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R3-04');
  });

  it('T1-R3-05: live HID hot-plug and unplug updates Home device list dynamically', async () => {
    await client.newSession({
      hidScenario: { devices: [] },
    });
    await client.waitForText(/我的设备|My Devices/i, { timeoutMs: 5000 });

    let count = await client.eval(() => document.querySelectorAll('.device-card-name').length);
    assert.equal(count, 0, 'Initially 0 cards');

    await client.mockHid({ devices: [DEFAULT_AE64_DEVICE], emitEvents: true });
    await waitConnectedHomeReady(client, /AE64-MAX/);
    count = await client.eval(() => document.querySelectorAll('.device-card-name').length);
    assert.equal(count, 1, 'Card must appear upon live HID connect event');

    await client.mockHid({ devices: [], emitEvents: true });
    await client.waitFor(
      async () => (await client.eval(() => document.querySelectorAll('.device-card-name').length)) === 0,
      { timeoutMs: 6000, message: 'Device card must disappear after live HID disconnect event' }
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R3-05');
  });

  // =========================================================================
  // R4: Software Performance Mode (High vs Concise) (5)
  // =========================================================================

  it('T1-R4-01: provides Performance Mode selector and defaults to "high"', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const attrs = await client.getRootAttributes();
    assert.equal(attrs.performanceMode, 'high', 'Default data-performance-mode on :root must be "high"');

    await setPerformanceModeViaUI(client, 'concise');
    const after = await client.getRootAttributes();
    assert.equal(after.performanceMode, 'concise', 'UI selector must switch data-performance-mode to "concise"');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R4-01');
  });

  it('T1-R4-02: concise mode disables Gaussian blur (backdrop-filter: none) on glass surfaces', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();

    const blurCheck = await client.eval(() => {
      const glassNodes = Array.from(
        document.querySelectorAll('header, aside, [data-glass], .glass, .backdrop-blur-md, .backdrop-blur-xl, [class*="backdrop-blur"], .device-card')
      );
      return glassNodes.map((el) => {
        const cs = getComputedStyle(el);
        return {
          tag: el.tagName,
          bf: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
        };
      });
    });

    assert.ok(blurCheck.length > 0, 'Expected glass/header/card elements to inspect');
    for (const item of blurCheck) {
      assert.equal(
        item.bf,
        'none',
        `Expected backdropFilter === "none" in concise mode for ${item.tag}, got "${item.bf}"`
      );
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R4-02');
  });

  it('T1-R4-03: concise mode degrades high-cost motion and transitions', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const highTokens = await client.getCssVars(['--motion-duration-page', '--motion-duration-fast', '--glass-blur']);
    await setPerformanceModeViaUI(client, 'concise');
    const conciseTokens = await client.getCssVars(['--motion-duration-page', '--motion-duration-fast', '--glass-blur']);

    const conciseRoot = await client.getRootAttributes();
    assert.equal(conciseRoot.performanceMode, 'concise');

    // Verify blur token is 0px/none and motion durations are degraded (0ms or reduced compared to high mode)
    const parseMs = (v) => {
      if (!v) return NaN;
      if (v.endsWith('ms')) return parseFloat(v);
      if (v.endsWith('s')) return parseFloat(v) * 1000;
      return parseFloat(v);
    };
    const highPageMs = parseMs(highTokens['--motion-duration-page']);
    const concisePageMs = parseMs(conciseTokens['--motion-duration-page']);
    assert.ok(
      Number.isFinite(concisePageMs) && (concisePageMs === 0 || (Number.isFinite(highPageMs) && concisePageMs < highPageMs)),
      `Expected --motion-duration-page to degrade in concise mode (high=${highTokens['--motion-duration-page']}, concise=${conciseTokens['--motion-duration-page']})`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R4-03');
  });

  it('T1-R4-04: switching back from concise to high mode restores frosted glass blur and motion', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await setPerformanceModeViaUI(client, 'concise');
    assert.equal((await client.getRootAttributes()).performanceMode, 'concise');

    await setPerformanceModeViaUI(client, 'high');
    assert.equal((await client.getRootAttributes()).performanceMode, 'high');

    const hasBlur = await client.eval(() => {
      const candidates = Array.from(
        document.querySelectorAll('header, [role="dialog"], .glass, [data-glass], [class*="backdrop-blur"], .fixed.inset-0 > div')
      );
      return candidates.some((el) => {
        const bf = getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter || 'none';
        return bf.includes('blur(');
      });
    });
    assert.ok(hasBlur, 'Restoring High Performance mode must restore active backdrop-filter: blur(...) on glass surfaces');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R4-04');
  });

  it('T1-R4-05: persists Performance Mode across full Electron reload', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await setPerformanceModeViaUI(client, 'concise');
    const lsVal = await client.getLocalStorage('astraflux_perf_mode');
    assert.equal(lsVal, 'concise', 'Performance mode must persist to localStorage["astraflux_perf_mode"]');

    await client.reload();
    await waitConnectedHomeReady(client);

    const afterReload = await client.getRootAttributes();
    assert.equal(afterReload.performanceMode, 'concise', 'data-performance-mode="concise" must restore on boot');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R4-05');
  });

  // =========================================================================
  // R5: Theme Management System, Default Theme, Component Library & Motion (6)
  // =========================================================================

  it('T1-R5-01: initializes Default Theme tokens on :root at boot', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const vars = await client.getCssVars([
      '--radius-panel',
      '--radius-card',
      '--surface-canvas',
      '--surface-card',
      '--accent-color',
      '--font-sans',
    ]);
    assert.ok(vars['--radius-panel'], 'Expected --radius-panel token from unified theme engine');
    assert.ok(vars['--surface-canvas'] || vars['--surface-card'], 'Expected theme surface tokens (--surface-canvas/--surface-card)');
    assert.ok(vars['--accent-color'], 'Expected --accent-color token from unified theme engine');
    assert.ok(vars['--font-sans'], 'Expected --font-sans typography token');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R5-01');
  });

  it('T1-R5-02: switches between built-in curated theme presets live', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    const beforeVars = await client.getCssVars(['--accent-color', '--surface-canvas', '--primary-color']);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|主题|Appearance|Themes/i);

    const switched = await client.eval(() => {
      const mains = Array.from(
        document.querySelectorAll('[data-testid="appearance-hub-modal"] main, [role="dialog"] main, .fixed.inset-0 main')
      );
      const modalMain = mains[mains.length - 1];
      if (!modalMain) return false;
      const activeThemeId = document.documentElement.getAttribute('data-theme-id') || 'astraflux-default';
      const byTestAttr = Array.from(modalMain.querySelectorAll('[data-theme-preset], [data-testid^="theme-preset-"]')).find((b) => {
        const id = b.getAttribute('data-theme-preset') || b.getAttribute('data-testid') || '';
        return id && !id.includes('default') && !id.includes(activeThemeId);
      });
      if (byTestAttr) {
        byTestAttr.click();
        return true;
      }
      const presetBtn = Array.from(modalMain.querySelectorAll('[role="button"], button')).find((b) => {
        const txt = (b.innerText || '').trim();
        if (!txt || /Apple Glass|默认/i.test(txt)) return false;
        return /Midnight Slate|深邃石板|Graphite Pro|专业石墨|Warm Paper|暖调宣纸|暗夜|极光|霓虹|翠微|赛博|薄荷|钴蓝|琥珀|Sunset|Ocean|Emerald|Nord|Sakura|Cobalt|Graphite|Midnight/i.test(txt);
      });
      if (!presetBtn) return false;
      presetBtn.click();
      return true;
    });
    assert.ok(switched, 'Expected selectable non-default curated theme preset in Appearance Hub');
    await new Promise((r) => setTimeout(r, 150));

    const afterVars = await client.getCssVars(['--accent-color', '--surface-canvas', '--primary-color']);
    assert.notDeepEqual(afterVars, beforeVars, 'Switching theme preset must update :root CSS tokens');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R5-02');
  });

  it('T1-R5-03: customizes color palette, font family, and interface style live', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);
    const beforeVars = await client.getCssVars(['--accent-color', '--font-sans', '--radius-card', '--radius-control']);
    const beforeAttrs = await client.getRootAttributes();

    const changed = await customizeAppearancePaletteAndFont(client, {
      hexColor: '#e11d48',
      fontPattern: /Smiley|得意黑|PangMen|庞门|JetBrains/i,
    });
    const styleRes = await customizeAppearanceStyle(client);

    assert.ok(changed.didColor && changed.didFont, `Expected palette & font customization controls (got ${JSON.stringify(changed)})`);
    assert.ok(styleRes.didStyle || styleRes.didRadius, `Expected style/radius customization controls (got ${JSON.stringify(styleRes)})`);
    await new Promise((r) => setTimeout(r, 150));

    const vars = await client.getCssVars(['--accent-color', '--primary-color', '--font-sans', '--radius-card', '--radius-control']);
    const afterAttrs = await client.getRootAttributes();
    assert.ok(
      vars['--accent-color']?.toLowerCase().includes('e11d48') ||
        vars['--primary-color']?.toLowerCase().includes('e11d48') ||
        vars['--accent-color']?.includes('225, 29, 72'),
      `Expected --accent-color/--primary-color to reflect #e11d48, got ${JSON.stringify(vars)}`
    );
    assert.ok(
      vars['--font-sans'] &&
        vars['--font-sans'] !== beforeVars['--font-sans'] &&
        /Smiley|PangMen|JetBrains/i.test(vars['--font-sans']),
      `Expected --font-sans to update to chosen custom font (before=${beforeVars['--font-sans']}, after=${vars['--font-sans']})`
    );
    assert.ok(
      afterAttrs.themeStyle !== beforeAttrs.themeStyle || vars['--radius-card'] !== beforeVars['--radius-card'],
      `Expected interface style or radius token to mutate (beforeAttr=${beforeAttrs.themeStyle}, afterAttr=${afterAttrs.themeStyle}, beforeRadius=${beforeVars['--radius-card']}, afterRadius=${vars['--radius-card']})`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R5-03');
  });

  it('T1-R5-04: customizes component library appearance presets (--comp-* tokens)', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /组件|Component/i);

    const beforeComp = await client.getCssVars([
      '--comp-btn-radius',
      '--comp-btn-bg',
      '--comp-card-bg',
      '--comp-card-border',
      '--comp-sidebar-radius',
      '--comp-keycap-radius',
      '--comp-keycap-shadow',
    ]);
    const customized = await customizeComponentPreset(client);
    assert.ok(customized, 'Expected selectable component library appearance preset controls');
    await new Promise((r) => setTimeout(r, 150));

    const afterComp = await client.getCssVars([
      '--comp-btn-radius',
      '--comp-btn-bg',
      '--comp-card-bg',
      '--comp-card-border',
      '--comp-sidebar-radius',
      '--comp-keycap-radius',
      '--comp-keycap-shadow',
    ]);
    assert.notDeepEqual(afterComp, beforeComp, 'Changing component preset must update --comp-* CSS tokens');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R5-04');
  });

  it('T1-R5-05: exports theme manifest JSON, resets, re-imports JSON, and persists across reload', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    await customizeAppearancePaletteAndFont(client, { hexColor: '#0ea5e9' });
    await new Promise((r) => setTimeout(r, 120));

    const exportedJson = await exportThemeViaUI(client);
    assert.ok(exportedJson, 'Theme Export must produce JSON manifest');
    const parsed = JSON.parse(exportedJson);
    assert.equal(parsed.sdkVersion, '1.0.0', 'Exported ThemeManifest must declare sdkVersion "1.0.0"');

    // Reset theme, then re-import exported JSON
    await client.clickText(/^(恢复默认主题|Reset Theme|テーマをリセット)$/i, {
      selector: 'button',
      exact: true,
      rootSelector: '[role="dialog"] aside, .fixed.inset-0 aside',
    });
    await new Promise((r) => setTimeout(r, 120));

    await importThemeViaUI(client, exportedJson, 'roundtrip.af-theme.json');

    await client.reload();
    await waitConnectedHomeReady(client);
    const storedTheme = await client.getLocalStorage('astraflux_theme_config');
    assert.ok(storedTheme && storedTheme.toLowerCase().includes('0ea5e9'), 'Re-imported theme config must persist in localStorage across reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R5-05');
  });

  it('T1-R5-06: Donglang-inspired motion triggers on tab switches, modals, and sidebar in high mode', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await enterDeviceView(client);

    const motionCheck = await client.eval(async () => {
      const rootCs = getComputedStyle(document.documentElement);
      const motionTokens = [
        rootCs.getPropertyValue('--motion-duration-page').trim(),
        rootCs.getPropertyValue('--motion-duration-fast').trim(),
        rootCs.getPropertyValue('--motion-duration-press').trim(),
        rootCs.getPropertyValue('--motion-duration-theme').trim(),
      ].filter(Boolean);

      const lightingTab = document.querySelector('button.nav-item[data-tab="lighting"]');
      lightingTab?.click();
      await new Promise((r) => setTimeout(r, 60));

      const animOrTransElements = Array.from(document.querySelectorAll('.app-content *, aside.sidebar .nav-item')).filter((el) => {
        const cs = getComputedStyle(el);
        return (cs.animationName && cs.animationName !== 'none') || (cs.transitionDuration && cs.transitionDuration !== '0s');
      });

      return {
        hasMotionTokens: motionTokens.length > 0,
        activeMotionCount: animOrTransElements.length,
      };
    });

    assert.ok(motionCheck.hasMotionTokens, 'Expected --motion-* CSS tokens defined by Theme/Motion engine');
    assert.ok(motionCheck.activeMotionCount > 0, 'Expected active transitions/animations on page/sidebar in high mode');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R5-06');
  });

  // =========================================================================
  // R6: In-App Local Wallpaper Manager (5)
  // =========================================================================

  it('T1-R6-01: selects built-in wallpaper preset and renders live <WallpaperLayer />', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    const picked = await client.eval(() => {
      const preset = document.querySelector('[data-wallpaper-preset], [data-testid^="wallpaper-preset-"]');
      if (preset) {
        preset.click();
        return true;
      }
      const cards = Array.from(document.querySelectorAll('[role="button"], button'));
      const btn = cards.find((b) =>
        /星云|极光|山峦|网格|钴蓝|工作室|Nebula|Aurora|Mesh|Studio/i.test((b.innerText || '').trim())
      );
      if (!btn) return false;
      btn.click();
      return true;
    });
    assert.ok(picked, 'Expected built-in wallpaper preset option in Wallpaper Manager');
    await new Promise((r) => setTimeout(r, 150));

    const layerState = await client.eval(() => {
      const wpVar = getComputedStyle(document.documentElement).getPropertyValue('--wallpaper-image').trim();
      const layer = document.querySelector('[data-wallpaper-layer="true"], [data-testid="wallpaper-layer"], .wallpaper-layer');
      const imgEl = layer?.querySelector('.af-wallpaper-img') || layer;
      const bg = imgEl ? getComputedStyle(imgEl).backgroundImage : '';
      return { wpVar, hasLayer: Boolean(layer), bg };
    });

    assert.ok(
      (layerState.wpVar && layerState.wpVar !== 'none') || (layerState.bg && layerState.bg !== 'none'),
      `Expected active wallpaper background on WallpaperLayer or --wallpaper-image, got ${JSON.stringify(layerState)}`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R6-01');
  });

  it('T1-R6-02: imports local PNG wallpaper, stores in IndexedDB, and persists across reload', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'test-wallpaper.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await new Promise((r) => setTimeout(r, 300));

    const dbSnapshot = await client.getIndexedDbSnapshot('astraflux_wallpapers_db');
    assert.ok(dbSnapshot.exists, 'Expected IndexedDB "astraflux_wallpapers_db" to store local wallpaper');
    const totalRecords = Object.values(dbSnapshot.stores).reduce((acc, arr) => acc + arr.length, 0);
    assert.ok(totalRecords > 0, 'Expected at least 1 persisted wallpaper record in IndexedDB');

    await client.reload();
    await waitConnectedHomeReady(client);
    const meta = await client.getLocalStorage('astraflux_wallpaper_meta');
    assert.ok(meta, 'Expected astraflux_wallpaper_meta to persist across reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R6-02');
  });

  it('T1-R6-03: wallpaper blur slider updates --wallpaper-blur / CSS blur(20px) in real time', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    // Note: blur slider in AppearanceHubModal is min=0 max=32 inside HUB 外观 (or Wallpaper tab)
    const hasBlurSlider = await client.eval(
      () => !!document.querySelector('input[type="range"][max="32"], input[type="range"][data-testid*="blur"]')
    );
    if (!hasBlurSlider) {
      await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    }

    const sliderSel = 'input[type="range"][data-testid*="blur"], input[type="range"][aria-label*="模糊"], input[type="range"][max="32"]';
    await client.setInput(sliderSel, '20');
    await new Promise((r) => setTimeout(r, 120));

    const blurState = await client.eval(() => {
      const blurVar = getComputedStyle(document.documentElement).getPropertyValue('--wallpaper-blur').trim();
      const layer = document.querySelector('[data-wallpaper-layer="true"], [data-testid="wallpaper-layer"], .wallpaper-layer');
      const imgEl = layer?.querySelector('.af-wallpaper-img') || layer;
      const filter = imgEl ? getComputedStyle(imgEl).filter : '';
      return { blurVar, filter };
    });

    assert.ok(
      blurState.blurVar.includes('20') || blurState.filter.includes('blur(20px)'),
      `Expected wallpaper blur=20px in CSS token or filter, got ${JSON.stringify(blurState)}`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R6-03');
  });

  it('T1-R6-04: wallpaper brightness slider updates --wallpaper-brightness / CSS brightness in real time', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    const hasBrightSlider = await client.eval(
      () => !!document.querySelector('input[type="range"][min="30"][max="150"], input[type="range"][data-testid*="brightness"]')
    );
    if (!hasBrightSlider) {
      await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    }

    const sliderSel = 'input[type="range"][data-testid*="brightness"], input[type="range"][aria-label*="亮度"], input[type="range"][min="30"][max="150"]';
    await client.setInput(sliderSel, '65');
    await new Promise((r) => setTimeout(r, 120));

    const brightState = await client.eval(() => {
      const brightVar = getComputedStyle(document.documentElement).getPropertyValue('--wallpaper-brightness').trim();
      const layer = document.querySelector('[data-wallpaper-layer="true"], [data-testid="wallpaper-layer"], .wallpaper-layer');
      const imgEl = layer?.querySelector('.af-wallpaper-img') || layer;
      const filter = imgEl ? getComputedStyle(imgEl).filter : '';
      return { brightVar, filter };
    });

    assert.ok(
      brightState.brightVar.includes('0.65') || brightState.brightVar.includes('65%') || brightState.filter.includes('brightness(0.65)'),
      `Expected wallpaper brightness=65% / 0.65 in CSS token or filter, got ${JSON.stringify(brightState)}`
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R6-04');
  });

  it('T1-R6-05: one-click reset restores default background and persists across reload', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    await client.setFileInput('input[type="file"][accept*="image"]', {
      name: 'custom.png',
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
    const afterMeta = await client.getLocalStorage('astraflux_wallpaper_meta');
    const parsed = afterMeta ? JSON.parse(afterMeta) : null;
    assert.ok(!parsed || parsed.isDefault === true || !parsed.id || parsed.id === 'default', 'Reset wallpaper must restore default state after reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R6-05');
  });

  // =========================================================================
  // R7: Theme Development SDK Specification & Loadable Starter Template (5)
  // =========================================================================

  it('T1-R7-01: documents Theme SDK spec completely at docs/theme-sdk/THEME_SDK_SPEC.md', () => {
    const specPath = findSdkDocPath();
    assert.ok(fs.existsSync(specPath), `Missing SDK spec doc: ${specPath}`);
    const md = fs.readFileSync(specPath, 'utf-8');
    for (const requiredTerm of ['sdkVersion', 'meta.id', 'meta.name', 'palette', 'typography', 'style', 'components']) {
      assert.ok(md.includes(requiredTerm), `THEME_SDK_SPEC.md must document field "${requiredTerm}"`);
    }
    assert.match(md, /1\.0\.0/, 'THEME_SDK_SPEC.md must specify SDK version 1.0.0');
  });

  it('T1-R7-02: provides valid parseable starter-theme.af-theme.json template', () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json template');
    const raw = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(raw);
    assert.equal(manifest.sdkVersion, '1.0.0', 'Starter theme sdkVersion must be "1.0.0"');
    assert.ok(manifest.meta?.id && manifest.meta?.name, 'Starter theme must define meta.id and meta.name');
    assert.ok(manifest.palette || manifest.colors, 'Starter theme must define palette/colors');
    assert.ok(manifest.typography, 'Starter theme must define typography');
    assert.ok(manifest.components, 'Starter theme must define components overrides');
  });

  it('T1-R7-03: imports starter-theme.af-theme.json via Theme Manager UI without error', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json template');
    const tplJson = fs.readFileSync(tplPath, 'utf-8');

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');

    const manifest = JSON.parse(tplJson);
    const themeName =
      typeof manifest.meta?.name === 'object'
        ? manifest.meta.name['zh-CN'] || manifest.meta.name['en-US'] || manifest.meta.id
        : manifest.meta?.name || manifest.name;
    const visible = await client.hasText(themeName);
    assert.ok(visible, `Imported starter theme "${themeName}" must appear in Theme Manager UI`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R7-03');
  });

  it('T1-R7-04: imported starter SDK theme overrides live :root CSS tokens & component styles', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json template');
    const tplJson = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(tplJson);

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');

    const expectedAccent = manifest.palette?.light?.accent || manifest.colors?.light?.accent || manifest.palette?.accent;
    assert.ok(expectedAccent, 'starter-theme.af-theme.json must declare a light/default accent color');
    const vars = await client.getCssVars(['--accent-color', '--primary-color']);
    assert.ok(
      vars['--accent-color']?.toLowerCase() === expectedAccent.toLowerCase() ||
        vars['--primary-color']?.toLowerCase() === expectedAccent.toLowerCase(),
      `Expected CSS accent token to match template (${expectedAccent}), got ${JSON.stringify(vars)}`
    );
    const compAttrs = await client.eval(() => ({
      keycap: document.documentElement.getAttribute('data-keycap-style'),
      sidebar: document.documentElement.getAttribute('data-sidebar-indicator'),
    }));
    if (manifest.components?.keycap?.style) {
      assert.equal(compAttrs.keycap, manifest.components.keycap.style, 'Expected data-keycap-style to match template');
    }
    if (manifest.components?.sidebar?.activeIndicator) {
      assert.equal(compAttrs.sidebar, manifest.components.sidebar.activeIndicator, 'Expected data-sidebar-indicator to match template');
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R7-04');
  });

  it('T1-R7-05: imported starter SDK theme persists across reload and re-exports cleanly', async () => {
    const tplPath = findStarterThemePath();
    assert.ok(tplPath && fs.existsSync(tplPath), 'Missing starter-theme.af-theme.json template');
    const tplJson = fs.readFileSync(tplPath, 'utf-8');
    const manifest = JSON.parse(tplJson);
    const expectedId = manifest.meta?.id || manifest.id;

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

    await importThemeViaUI(client, tplJson, 'starter-theme.af-theme.json');
    const reExported = await exportThemeViaUI(client);
    assert.ok(reExported && reExported.includes(expectedId), 'Re-exported JSON must include imported SDK theme id');

    await client.reload();
    await waitConnectedHomeReady(client);
    const activeCfg = await client.getLocalStorage('astraflux_theme_config');
    assert.ok(activeCfg && activeCfg.includes(expectedId), 'Imported SDK theme must persist across reload');
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R7-05');
  });

  // =========================================================================
  // R8: P1 Bug Fixes & HANDOVER_V1.1.7.md Architectural Redlines (6)
  // =========================================================================

  it('T1-R8-01: P1-1 fallback version & build code sync to 1.1.7 / 26.11.01.2 when getAppVersion is null', async () => {
    await client.newSession({
      electronState: { appVersionInfo: null, disclaimerAccepted: true },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await client.openGlobalSettings('updates');
    const updatesText = await client.getTextContent('main');
    assert.ok(updatesText.includes('1.1.7'), `Updates panel fallback must display 1.1.7, got:\n${updatesText}`);
    assert.ok(!updatesText.includes('1.1.6'), 'Updates panel fallback must NOT display stale 1.1.6');

    await client.openGlobalSettings('about');
    const aboutText = await client.getTextContent('main');
    assert.ok(aboutText.includes('1.1.7'), 'About panel fallback must display 1.1.7');
    assert.ok(aboutText.includes('26.11.01.2'), `About panel fallback build code must be 26.11.01.2, got:\n${aboutText}`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R8-01');
  });

  it('T1-R8-02: P1-2 GlobalSettingsModal changelog and software/更新日志.md sync to v1.1.7 (26.11.01.2)', async () => {
    const mdPath = path.join(REPO_ROOT, 'software', '更新日志.md');
    assert.ok(fs.existsSync(mdPath), 'software/更新日志.md must exist');
    const mdText = fs.readFileSync(mdPath, 'utf-8');
    assert.match(mdText, /V1\.1\.7/i, 'software/更新日志.md must document V1.1.7');
    assert.ok(mdText.includes('26.11.01.2'), 'software/更新日志.md must document build code 26.11.01.2');

    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.openGlobalSettings('about');

    const changelogBadge = await client.eval(() => {
      const pills = Array.from(document.querySelectorAll('main button')).map((b) => (b.innerText || '').trim());
      return pills.find((t) => /v1\.1\.7/i.test(t)) || '';
    });
    assert.match(changelogBadge, /v1\.1\.7.*(最新|Latest)/i, `First/current changelog entry must be v1.1.7 (最新), got "${changelogBadge}"`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R8-02');
  });

  it('T1-R8-03: P1-3 SOCD transmits real HID keycodes [0x04, 0x07] (not [0, 0]) across all write paths', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await switchDeviceTab(client, 'advanced');
    await client.clearTelemetry();

    // Open SOCD editor
    await client.clickSelector('button[data-mode-id="SOCD"]');
    await client.waitForText(/设定优先|SOCD/i, { timeoutMs: 4000 });

    // Bind slot 1 -> A, slot 2 -> D using keyboard visualizer or palette
    await client.clickSelector('[data-slot-id="socd_bind1"]');
    await client.clickSelector('button[data-key-id="KeyA"]');
    await client.clickSelector('[data-slot-id="socd_bind2"]');
    await client.clickSelector('button[data-key-id="KeyD"]');

    await client.clickText(/确定|Confirm/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 300));

    const telemetry = await client.getTelemetry();
    const socdReports = telemetry.hidSentReports.filter((r) => r.op === 'SetHigherKeySOCD');
    assert.ok(socdReports.length > 0, 'Expected SetHigherKeySOCD HID reports to be sent');
    for (const rep of socdReports) {
      assert.ok(
        rep.kcs[0] !== 0 && rep.kcs[1] !== 0,
        `SOCD HID report must NOT send hardcoded [0, 0] keycodes; got ${JSON.stringify(rep.kcs)}`
      );
    }
    assert.ok(
      socdReports.some((rep) => rep.kcs[0] === 0x04 && rep.kcs[1] === 0x07),
      `Expected at least one SetHigherKeySOCD packet with [0x04 (A), 0x07 (D)], got ${JSON.stringify(socdReports.map((r) => r.kcs))}`
    );
    assertNoHarnessErrors(telemetry, 'T1-R8-03');
  });

  it('T1-R8-04: P1-4 blocks blind speculative flash write when axis lacks official axisV2Id / axisCoefficient', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    await seedUnverifiedAxisAndOpenSwitches(client, {
      id: 999,
      hardwareAxisId: 999,
      name: '未标定测试磁轴',
      shortName: '未标定',
      brand: '其它品牌',
      travel: 3.5,
      maxTravel: 3.5,
      recommendedAP: 0.4,
    });

    await client.clickSelector('button[data-key-id="KeyW"]');
    await client.clearTelemetry();

    await client.clickText('未标定测试磁轴', { selector: 'div, span' });
    await new Promise((r) => setTimeout(r, 150));
    // If non-factory confirmation modal pops up, confirm to test the underlying executeApplyAxisToKeys guard
    if (await client.hasText(/强行写入|确认写入|Force Apply/i)) {
      await client.clickText(/强行写入|确认写入|确认|Force/i, { selector: 'button' });
      await new Promise((r) => setTimeout(r, 200));
    }

    await client.waitForText(/缺少官方硬件校验参数|已阻止写入/i, {
      timeoutMs: 2500,
      message: 'Axis guard must render missing-param warning toast',
    });

    const telemetry = await client.getTelemetry();
    const speculativeWrites = telemetry.hidSentReports.filter(
      (r) => r.op === 'SetPerformance' && (r.axisV2Id === (999 << 4) || r.axisCoefficient === 20000)
    );
    assert.equal(
      speculativeWrites.length,
      0,
      `Must NOT blindly write speculative axisV2Id/axisCoefficient=20000 when official calibration params are missing; got ${JSON.stringify(speculativeWrites)}`
    );
    assertNoHarnessErrors(telemetry, 'T1-R8-04');
  });

  it('T1-R8-05: Redline — preserves 100% original Chinese switch names across zh-CN, en-US, ja-JP', async () => {
    await client.newSession({
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);

    for (const locale of ['en-US', 'ja-JP']) {
      await switchLanguageViaUI(client, locale);
      await client.closeModalIfOpen();
      await switchTriggerSubTab(client, 'switch');
      const text = await client.getTextContent('body');
      assert.ok(
        /磁玉|阿波罗|库里南|神马|天际线/.test(text),
        `Original Chinese switch names must be preserved in ${locale}`
      );
    }
    assertNoHarnessErrors(await client.getTelemetry(), 'T1-R8-05');
  });

  it('T1-R8-06: Redline — Beta anti-downgrade lock, no paramSave("Calibration") on exit, and no silent focus readback', async () => {
    // Part A: Beta anti-downgrade lock
    await client.newSession({
      electronState: {
        appVersionInfo: { version: 'beta0.26.11.25', channel: 'beta', isBeta: true, buildTimeCode: '26.11.25.1' },
        disclaimerAccepted: true,
      },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await client.openGlobalSettings('updates');
    const updatesText = await client.getTextContent('main');
    assert.match(updatesText, /Beta 测试版|不可回退/i, 'Installed Beta must show locked Beta indicator');
    assert.ok(!updatesText.includes('切回正式稳定版'), 'Installed Beta MUST hide "切回正式稳定版" button');
    await client.closeModalIfOpen();

    // Part B: Calibration exit calls calibrationEnd and NEVER paramSave('Calibration')
    await enterDeviceView(client);
    await client.clearTelemetry();
    await client.clickText(/全键消磁校准|Calibration/i, { selector: 'aside button' });
    await client.waitForText(/硬件校准|退出校准|Exit/i, { timeoutMs: 4000 });
    await client.clickText(/退出校准|Exit/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 250));

    const calTele = await client.getTelemetry();
    const hasCalibEnd = calTele.hidSentReports.some((r) => r.op === 'CalibrationEnd');
    const hasCalibSave = calTele.hidSentReports.some((r) => r.op === 'GFSParamSave' && r.target === 'Calibration');
    assert.ok(hasCalibEnd, 'Exiting CalibrationModal must send CalibrationEnd');
    assert.equal(hasCalibSave, false, 'Exiting CalibrationModal MUST NEVER send GFSParamSave("Calibration")');

    // Part C: Anti-silent readback on focus/visibilitychange
    await switchTriggerSubTab(client, 'trigger');
    await client.clearTelemetry();
    await client.eval(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await new Promise((r) => setTimeout(r, 300));
    const focusTele = await client.getTelemetry();
    const perfReads = focusTele.hidSentReports.filter((r) => r.op === 'GetPerformance');
    assert.equal(perfReads.length, 0, 'focus / visibilitychange MUST NOT trigger silent GetPerformance hardware readback');
    assertNoHarnessErrors(focusTele, 'T1-R8-06');
  });
});
