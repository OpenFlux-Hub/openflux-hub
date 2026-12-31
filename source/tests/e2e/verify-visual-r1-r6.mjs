import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  startElectronHarness,
  DEFAULT_AE64_DEVICE,
  SOURCE_DIR,
} from './harness/client.mjs';
import {
  VALID_PNG_BASE64,
  waitConnectedHomeReady,
  enterDeviceView,
  switchDeviceTab,
  switchTriggerSubTab,
  toggleLightDarkTheme,
  openAppearanceHubOrFail,
  setPerformanceModeViaUI,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

function resolveSafeOutDir() {
  const raw =
    process.argv[2] ||
    process.env.E2E_SCREENSHOT_DIR ||
    path.join(os.tmpdir(), 'astraflux-visual-r1-r6');
  const resolved = path.resolve(raw);
  const rel = path.relative(SOURCE_DIR, resolved);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    throw new Error(
      `Refusing to write binary PNG screenshots inside source/ directory: ${resolved}`
    );
  }
  fs.mkdirSync(resolved, { recursive: true });
  return resolved;
}

async function waitSettle(client, ms = 320) {
  await client.eval(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve(true));
        });
      })
  );
  await new Promise((r) => setTimeout(r, ms));
}

async function ensureTheme(client, targetTheme) {
  const current = (await client.getRootAttributes()).theme || 'light';
  if (current !== targetTheme) {
    await toggleLightDarkTheme(client);
    await client.waitFor(
      async () => ((await client.getRootAttributes()).theme || 'light') === targetTheme,
      { timeoutMs: 3000, message: `Timed out switching theme to ${targetTheme}` }
    );
    await waitSettle(client, 380);
  }
}

async function applySampleWallpaper(client) {
  await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
  await client.setFileInput('input[type="file"][accept*="image"]', {
    name: 'r1-r6-visual-qa.png',
    mimeType: 'image/png',
    contentBase64: VALID_PNG_BASE64,
  });
  await client.waitFor(
    async () =>
      await client.eval(
        () => document.documentElement.getAttribute('data-wallpaper-active') === 'true'
      ),
    { timeoutMs: 4000, message: 'Timed out waiting for data-wallpaper-active="true"' }
  );
  await client.closeModalIfOpen();
  await waitSettle(client, 280);
}

async function captureAndVerify(client, outDir, fileName) {
  await waitSettle(client, 300);
  const outPath = path.join(outDir, fileName);
  const res = await client.screenshot(outPath);
  assert.equal(res?.ok, true, `Screenshot capture failed for ${fileName}`);
  assert.ok(
    Number(res?.bytes) > 10000,
    `Expected ${fileName} PNG > 10000 bytes, got ${res?.bytes}`
  );
  const stat = fs.statSync(outPath);
  assert.ok(
    stat.size > 10000,
    `Expected written file ${outPath} > 10000 bytes, got ${stat.size}`
  );
  return { file: fileName, path: outPath, bytes: stat.size };
}

async function main() {
  const outDir = resolveSafeOutDir();
  const client = await startElectronHarness({ name: 'visual-r1-r6' });
  const captured = [];

  try {
    await client.newSession({
      clearStorage: true,
      width: 1380,
      height: 880,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applySampleWallpaper(client);

    // 01: Home (high + wallpaper + light)
    await ensureTheme(client, 'light');
    captured.push(await captureAndVerify(client, outDir, '01-home-high-wallpaper-light.png'));

    // 02: Home (high + wallpaper + dark)
    await ensureTheme(client, 'dark');
    captured.push(await captureAndVerify(client, outDir, '02-home-high-wallpaper-dark.png'));

    // 03: Home (concise + wallpaper + dark)
    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();
    await ensureTheme(client, 'dark');
    captured.push(await captureAndVerify(client, outDir, '03-home-concise-wallpaper-dark.png'));

    // Restore high mode before device & modal captures
    await setPerformanceModeViaUI(client, 'high');
    await client.closeModalIfOpen();

    // 04: Device Trigger (high)
    await enterDeviceView(client);
    await switchTriggerSubTab(client, 'trigger');
    captured.push(await captureAndVerify(client, outDir, '04-device-trigger-high.png'));

    // 05: Device Performance (high)
    await switchDeviceTab(client, 'performance');
    captured.push(await captureAndVerify(client, outDir, '05-device-performance-high.png'));

    // 06: Global Settings Modal (high)
    await client.openGlobalSettings('general');
    captured.push(await captureAndVerify(client, outDir, '06-modal-global-settings-high.png'));
    await client.closeModalIfOpen();

    // 07: Appearance Hub Modal (high)
    await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
    captured.push(await captureAndVerify(client, outDir, '07-modal-appearance-hub-high.png'));
    await client.closeModalIfOpen();

    assertNoHarnessErrors(await client.getTelemetry(), 'verify-visual-r1-r6');

    console.log(
      JSON.stringify(
        {
          ok: true,
          outDir,
          count: captured.length,
          files: captured,
        },
        null,
        2
      )
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
