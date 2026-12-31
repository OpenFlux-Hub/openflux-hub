import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startElectronHarness } from './harness/client.mjs';
import {
  VALID_PNG_BASE64,
  CUSTOM_HW_AE64,
  SECOND_ES68_DEVICE,
  waitConnectedHomeReady,
  enterDeviceView,
  openAppearanceHubOrFail,
  switchLanguageViaUI,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

const UNKNOWN_VID_0XFFB0_PERIPHERAL = {
  id: 'unknown_0xffb0_mouse',
  vendorId: 0x046d, // Logitech VID (not SparkLink)
  productId: 0xc548,
  productName: 'Logi Pro Wireless Receiver',
  sn: '999888777666',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

describe('Tier 5 — Adversarial & Regression Hardening (5 Cases)', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'tier5' });
  });

  after(async () => {
    await client?.close();
  });

  it('T5-E2E-01: Deleting active custom wallpaper in high mode resets cleanly without broken blob URL or crash', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: true },
      clearStorage: true,
      hidScenario: { devices: [CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);
    assert.equal((await client.getRootAttributes()).performanceMode, 'high', 'Test precondition: high performance mode active');

    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);

    // Import custom PNG wallpaper via real file input
    const fileInput = await client.eval(() => Boolean(document.querySelector('input[type="file"][accept*="png"]')));
    assert.equal(fileInput, true, 'Wallpaper file input should exist in Appearance Hub');

    await client.setFileInput('input[type="file"][accept*="png"]', {
      name: 't5-active-wall.png',
      mimeType: 'image/png',
      contentBase64: VALID_PNG_BASE64,
    });
    await client.waitForText(/t5-active-wall/i, { timeoutMs: 5000 });

    // Verify custom wallpaper is actively applied on WallpaperLayer & persisted
    await client.waitFor(
      async () => {
        const vars = await client.getCssVars(['--wallpaper-image']);
        return vars['--wallpaper-image'] && vars['--wallpaper-image'] !== 'none';
      },
      { timeoutMs: 4000, message: 'Uploaded custom wallpaper should apply to --wallpaper-image' }
    );
    const activeState = await client.eval(() => ({
      hasLayer: Boolean(document.querySelector('[data-wallpaper-layer="true"]')),
      metaRaw: localStorage.getItem('astraflux_wallpaper_meta'),
    }));
    assert.equal(activeState.hasLayer, true, 'WallpaperLayer should render active custom wallpaper');
    assert.equal(JSON.parse(activeState.metaRaw || '{}').name, 't5-active-wall');

    // Delete the active custom wallpaper while high-mode crossfade is active
    const deleted = await client.eval(() => {
      const labeledCard = document.querySelector('[role="button"][aria-label*="t5-active-wall"]');
      if (labeledCard) {
        const delBtn = labeledCard.querySelector(
          'button[aria-label*="删除"], button[aria-label*="Delete"], button[aria-label*="削除"]'
        );
        if (delBtn) {
          delBtn.click();
          return true;
        }
      }
      const cards = Array.from(document.querySelectorAll('[role="button"], div')).filter((el) =>
        /t5-active-wall/i.test(el.innerText || '')
      );
      for (let i = cards.length - 1; i >= 0; i--) {
        const delBtn = cards[i].querySelector(
          'button[title*="删除"], button[aria-label*="删除"], button[title*="Delete"], button[aria-label*="Delete"], button[aria-label*="削除"]'
        );
        if (delBtn) {
          delBtn.click();
          return true;
        }
      }
      return false;
    });
    assert.equal(deleted, true, 'Should find and click delete button on active custom wallpaper');

    // Wait >400ms past 300ms crossfade + 400ms delayed blob: URL revoke and ensure clean reset & zero errors
    await new Promise((r) => setTimeout(r, 550));
    const resetVars = await client.getCssVars(['--wallpaper-image']);
    assert.ok(!resetVars['--wallpaper-image'].includes('blob:'), 'Deleting active wallpaper must revoke custom blob URL');
    const afterDelete = await client.eval(() => ({
      hasLayer: Boolean(document.querySelector('[data-wallpaper-layer="true"]')),
      wallpaperActive: document.documentElement.getAttribute('data-wallpaper-active'),
      metaRaw: localStorage.getItem('astraflux_wallpaper_meta'),
      stillListed: Boolean(document.querySelector('[role="button"][aria-label*="t5-active-wall"]')),
    }));
    assert.equal(afterDelete.hasLayer, true, 'Default dynamic wallpaper layer should render after custom wallpaper deletion');
    assert.equal(afterDelete.wallpaperActive, 'true', 'data-wallpaper-active should remain true on default dynamic wallpaper');
    assert.equal(afterDelete.stillListed, false, 'Deleted custom wallpaper card must be removed');
    const resetMeta = JSON.parse(afterDelete.metaRaw || '{}');
    assert.equal(resetMeta.id, 'af-ripple-aurora-mist', 'Wallpaper meta must reset to default af-ripple-aurora-mist');
    assert.equal(resetMeta.isDefault, true, 'Reset wallpaper meta must have isDefault=true');
    const dbSnap = await client.getIndexedDbSnapshot('astraflux_wallpapers_db');
    const remaining = Object.values(dbSnap.stores || {}).reduce((acc, arr) => acc + arr.length, 0);
    assert.equal(remaining, 0, 'Deleted custom wallpaper must be removed from IndexedDB');
    assertNoHarnessErrors(await client.getTelemetry(), 'T5-E2E-01');
  });

  it('T5-E2E-02: Persisted concise performanceMode is not clobbered by slow electronAPI.getAppSettings()', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: true, appSettings: { performanceMode: 'high' } },
      clearStorage: true,
      hidScenario: { devices: [CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    // Allow initial debounced syncAppSettings (250ms) to settle so electronAPI.getAppSettings() returns 'high'
    await new Promise((r) => setTimeout(r, 320));
    const electronBefore = await client.eval(async () => await window.electronAPI?.getAppSettings?.());
    assert.equal(electronBefore?.performanceMode, 'high', 'Precondition: Electron app-settings reports high');

    // Seed persisted concise preference under the real key ('astraflux_perf_mode') and reload
    await client.setLocalStorage('astraflux_perf_mode', 'concise');
    await client.reload();
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    // Wait past hydrateFromElectron() async IPC and debounced sync window
    await new Promise((r) => setTimeout(r, 450));
    const perfState = await client.eval(() => ({
      ls: localStorage.getItem('astraflux_perf_mode'),
      hasConciseClass: document.documentElement.classList.contains('af-concise'),
      attr: document.documentElement.getAttribute('data-performance-mode'),
    }));
    assert.equal(perfState.ls, 'concise', 'Persisted concise mode in localStorage must survive');
    assert.equal(perfState.hasConciseClass, true, 'af-concise class must remain active');
    assert.equal(perfState.attr, 'concise', 'data-performance-mode attribute must remain concise');
    assertNoHarnessErrors(await client.getTelemetry(), 'T5-E2E-02');
  });

  it('T5-E2E-03: GlobalSettingsModal Appearance summary card renders localized theme & wallpaper names in en-US and ja-JP', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: true },
      clearStorage: true,
      hidScenario: { devices: [CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    // Switch to en-US, re-open GlobalSettingsModal cleanly, and inspect Appearance summary card
    await switchLanguageViaUI(client, 'en-US');
    await client.closeModalIfOpen();
    await client.openGlobalSettings('general');

    await client.waitFor(
      async () => await client.eval(() => Boolean(document.querySelector('[data-testid="open-appearance-hub-btn"]'))),
      { timeoutMs: 5000, message: 'Timed out waiting for Appearance summary button in en-US' }
    );
    const summaryEn = await client.eval(() => {
      const btn = document.querySelector('[data-testid="open-appearance-hub-btn"]');
      return btn?.closest('div')?.innerText || '';
    });
    assert.equal(/[\u4e00-\u9fa5]/.test(summaryEn), false, `en-US Appearance summary must not contain Chinese characters: ${summaryEn}`);
    assert.match(summaryEn, /Liquid Glass 2\.0 Minimal Optics/, `en-US Appearance summary must show localized theme name: ${summaryEn}`);
    assert.match(summaryEn, /Aurora Mist Code/, `en-US Appearance summary must show localized wallpaper name: ${summaryEn}`);

    // Close settings, switch to ja-JP, re-open and verify
    await client.closeModalIfOpen();
    await switchLanguageViaUI(client, 'ja-JP');
    await client.closeModalIfOpen();
    await client.openGlobalSettings('general');

    await client.waitFor(
      async () => await client.eval(() => Boolean(document.querySelector('[data-testid="open-appearance-hub-btn"]'))),
      { timeoutMs: 5000, message: 'Timed out waiting for Appearance summary button in ja-JP' }
    );
    const summaryJa = await client.eval(() => {
      const btn = document.querySelector('[data-testid="open-appearance-hub-btn"]');
      return btn?.closest('div')?.innerText || '';
    });
    assert.equal(
      /默认纯色画布|当前主题|打开外观与壁纸中心/.test(summaryJa),
      false,
      `ja-JP Appearance summary must not contain untranslated Chinese: ${summaryJa}`
    );
    assert.match(summaryJa, /外観・テーマ・壁紙/, `ja-JP Appearance summary must show localized title: ${summaryJa}`);
    assert.match(summaryJa, /リキッドグラス 2\.0 ミニマル光学/, `ja-JP Appearance summary must show localized theme name: ${summaryJa}`);
    assert.match(summaryJa, /オーロラミストコード/, `ja-JP Appearance summary must show localized wallpaper name: ${summaryJa}`);
    assertNoHarnessErrors(await client.getTelemetry(), 'T5-E2E-03');
  });

  it('T5-E2E-04: Responding unknown-VID 0xFFB0 peripheral is excluded from Home display list', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: true },
      clearStorage: true,
      hidScenario: { devices: [UNKNOWN_VID_0XFFB0_PERIPHERAL, CUSTOM_HW_AE64] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    const cards = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((el) => el.innerText.trim())
    );
    assert.equal(cards.some((c) => /Logi Pro/i.test(c)), false, 'Unknown VID 0xFFB0 device must NOT appear on Home');
    assert.equal(cards.some((c) => /Custom AE64-MAX Lab Edition/.test(c)), true, 'Supported AE64-MAX must appear on Home');
    assertNoHarnessErrors(await client.getTelemetry(), 'T5-E2E-04');
  });

  it('T5-E2E-05: Multi-device switch between two supported SparkLink keyboards succeeds cleanly', async () => {
    await client.newSession({
      electronState: { disclaimerAccepted: true },
      clearStorage: true,
      hidScenario: { devices: [CUSTOM_HW_AE64, SECOND_ES68_DEVICE] },
    });
    await waitConnectedHomeReady(client, /Custom AE64-MAX Lab Edition/);

    const cards = await client.eval(() =>
      Array.from(document.querySelectorAll('.device-card-name')).map((el) => el.innerText.trim())
    );
    assert.ok(cards.some((c) => /Custom AE64-MAX Lab Edition/.test(c)), 'First device should appear');
    assert.ok(cards.some((c) => /ES68 Pro Lab/.test(c)), 'Second device should appear');

    // Enter Device View on first device, then switch to second device via sidebar switcher (GAP-2)
    await enterDeviceView(client);
    await client.waitFor(
      async () => await client.hasText(/Custom AE64-MAX Lab Edition/, 'aside.sidebar'),
      { timeoutMs: 5000, message: 'Sidebar should display first device before switching' }
    );

    const openedSwitcher = await client.eval(() => {
      const sidebar = document.querySelector('aside.sidebar');
      if (!sidebar) return false;
      const btn = Array.from(sidebar.querySelectorAll('button')).find((b) =>
        /Custom AE64-MAX Lab Edition/.test(b.innerText || '')
      );
      if (!btn) return false;
      btn.click();
      return true;
    });
    assert.equal(openedSwitcher, true, 'Should open sidebar device switcher dropdown');

    await client.waitFor(
      async () =>
        (await client.hasText(/ES68 Pro Lab/, '[role="listbox"]')) ||
        (await client.hasText(/ES68 Pro Lab/, 'aside.sidebar')),
      { timeoutMs: 4000, message: 'Device switcher dropdown should list ES68 Pro Lab' }
    );

    const clickedSecond = await client.eval(() => {
      const option = Array.from(document.querySelectorAll('aside.sidebar button, [role="listbox"] button')).find((b) =>
        /ES68 Pro Lab/.test(b.innerText || '')
      );
      if (!option) return false;
      option.click();
      return true;
    });
    assert.equal(clickedSecond, true, 'Should click second device in sidebar switcher');

    await client.waitFor(
      async () =>
        await client.eval(() => {
          const sidebarText = document.querySelector('aside.sidebar')?.innerText || '';
          const devs = window.__e2eHid?.getDevices?.() || [];
          const first = devs.find((d) => d.id === 'ae64_custom_hw');
          const second = devs.find((d) => d.id === 'es68_second_kb');
          return (
            /ES68 Pro Lab/.test(sidebarText) &&
            first?.opened === false &&
            second?.opened === true
          );
        }),
      { timeoutMs: 8000, message: 'Should switch active device to ES68 Pro Lab and close previous HID handle' }
    );
    assertNoHarnessErrors(await client.getTelemetry(), 'T5-E2E-05');
  });
});
