import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startElectronHarness } from './harness/client.mjs';
import { waitConnectedHomeReady, assertNoHarnessErrors } from './harness/ui-helpers.mjs';

describe('Notifications & Startup Settings UI E2E Smoke', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'notif-smoke' });
  });

  after(async () => {
    await client?.close();
  });

  it('opens Global Settings -> General (Startup) & Notifications cleanly without ErrorBoundary', async () => {
    await client.newSession({ partition: client.nextPartition('notif-ui') });
    await waitConnectedHomeReady(client);

    const opened = await client.eval(() => {
      const btns = Array.from(document.querySelectorAll('header button'));
      const target = btns.find((b) =>
        /设置|Settings|設定/.test(b.getAttribute('title') || b.getAttribute('aria-label') || b.textContent || '')
      );
      if (!target) return false;
      target.click();
      return true;
    });
    assert.equal(opened, true, 'should open GlobalSettingsModal');

    await client.waitFor(
      () => client.eval(() => !!document.querySelector('[data-testid="settings-autolaunch-switch"]')),
      { timeoutMs: 6000, message: 'auto-launch switch should render' }
    );

    const startupState = await client.eval(() => ({
      hasAutoLaunch: !!document.querySelector('[data-testid="settings-autolaunch-switch"]'),
      hasMinimizeTray: !!document.querySelector('[data-testid="settings-minimize-tray-switch"]'),
    }));
    assert.equal(startupState.hasAutoLaunch, true);
    assert.equal(startupState.hasMinimizeTray, true);

    const switched = await client.eval(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const target = btns.find((b) => /消息通知|Notifications|通知設定/.test(b.textContent || ''));
      if (!target) return false;
      target.click();
      return true;
    });
    assert.equal(switched, true, 'should switch to Notifications section');

    await client.waitFor(
      () => client.eval(() => !!document.querySelector('[data-testid="preview-toast-btn"]')),
      { timeoutMs: 6000, message: 'Notifications panel should render without ReferenceError' }
    );

    const notifState = await client.eval(() => ({
      hasErrorBoundary: /驱动功能视图遇到了临时异常|ReferenceError/.test(document.body.innerText),
      hasPreviewToast: !!document.querySelector('[data-testid="preview-toast-btn"]'),
      hasPreviewOsd: !!document.querySelector('[data-testid="preview-osd-btn"]'),
      hasCapsFilter: !!document.querySelector('[data-testid="lock-key-filter-CapsLock"]'),
      hasNumFilter: !!document.querySelector('[data-testid="lock-key-filter-NumLock"]'),
      hasScrollFilter: !!document.querySelector('[data-testid="lock-key-filter-ScrollLock"]'),
      hasFsExclusive: !!document.querySelector('[data-testid="fullscreen-mode-exclusive"]'),
      hasFsAll: !!document.querySelector('[data-testid="fullscreen-mode-all"]'),
      hasLowBatteryLocked: !!document.querySelector('[data-testid="notify-low-battery-card"]'),
    }));

    assert.equal(notifState.hasErrorBoundary, false, 'ErrorBoundary must NOT appear');
    assert.equal(notifState.hasPreviewToast, true, 'preview-toast-btn visible');
    assert.equal(notifState.hasPreviewOsd, true, 'preview-osd-btn visible');
    assert.equal(notifState.hasCapsFilter, true, 'CapsLock filter checkbox visible');
    assert.equal(notifState.hasNumFilter, true, 'NumLock filter checkbox visible');
    assert.equal(notifState.hasScrollFilter, true, 'ScrollLock filter checkbox visible');
    assert.equal(notifState.hasFsExclusive, true, 'fullscreen-mode-exclusive button visible');
    assert.equal(notifState.hasFsAll, true, 'fullscreen-mode-all button visible');
    assert.equal(notifState.hasLowBatteryLocked, true, 'low battery card remains locked');

    await client.eval(() => {
      document.querySelector('[data-testid="preview-toast-btn"]')?.click();
      document.querySelector('[data-testid="preview-osd-btn"]')?.click();
      document.querySelector('[data-testid="fullscreen-mode-all"]')?.click();
      document.querySelector('[data-testid="fullscreen-mode-exclusive"]')?.click();
    });
    await new Promise((r) => setTimeout(r, 350));

    const afterErr = await client.eval(() =>
      /驱动功能视图遇到了临时异常|ReferenceError/.test(document.body.innerText)
    );
    assert.equal(afterErr, false, 'Zero errors after interacting with all notification controls');
    const harnessState = await client.getTelemetry();
    assertNoHarnessErrors(harnessState, 'notifications-ui');
  });
});
