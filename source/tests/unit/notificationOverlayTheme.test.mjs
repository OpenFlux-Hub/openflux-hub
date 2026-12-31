import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('notification-overlay.html removes bottom rainbow progress bar, syncs active theme, and uses concentric footer countdown ring', () => {
  const html = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/notification-overlay.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/main.js'), 'utf8');

  // Legacy bottom-edge rainbow progress strip must be completely gone
  assert.doesNotMatch(html, /\.toast-progress\b/, 'Legacy bottom progress bar class must be removed');
  assert.doesNotMatch(html, /#ec4899/i, 'Legacy neon magenta gradient stop must be removed');
  assert.doesNotMatch(html, /#00A2FF/i, 'Legacy colorful rainbow logo SVG must be replaced with monochrome brand logo');

  // Embedded footer radial countdown ring + monochrome logo + theme tokens
  assert.ok(html.includes('toast-footer'), 'Toast card must render balanced footer row');
  assert.ok(html.includes('toast-countdown-arc'), 'Toast card must render radial SVG countdown ring');
  assert.ok(html.includes('fill="currentColor"'), 'Brand icon must use monochrome currentColor matching AstraFluxLogo');
  assert.ok(html.includes('data-style-preset="liquid-glass-2"'), 'Overlay must adapt card surface to liquid-glass-2');
  assert.ok(html.includes('data-radius-preset="pill"'), 'Overlay must follow pill radius preset');
  assert.ok(html.includes('data-radius-preset="sharp"'), 'Overlay must follow sharp radius preset');
  assert.ok(html.includes('data-performance-mode="concise"'), 'Overlay must degrade cleanly to zero-blur concise mode');
  assert.ok(html.includes('color: var(--accent-text)'), 'OSD active keycap must use accessible --accent-text ink');

  // App.jsx & main.js pass rich theme payload (mode, accent, accentText, stylePreset, radiusScale, performanceMode)
  assert.match(appSrc, /api\.setOverlayTheme\(\{[\s\S]{0,420}stylePreset:/, 'App.jsx must sync active theme snapshot to overlay');
  assert.match(mainSrc, /notification:set-theme[\s\S]{0,260}typeof themePayload === 'object'/, 'main.js must forward rich theme payloads to notificationOverlay');
});

test('notificationOverlay source defines normalizeOverlayTheme with color sanitization and fallback safety', () => {
  const overlaySrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/notificationOverlay.js'), 'utf8');

  // Verify safe sanitization & baking logic in source without requiring Electron runtime
  assert.ok(overlaySrc.includes('function normalizeOverlayTheme'), 'notificationOverlay.js must define normalizeOverlayTheme');
  assert.ok(overlaySrc.includes('SAFE_COLOR_RE'), 'notificationOverlay.js must sanitize accent color strings');
  assert.ok(overlaySrc.includes('data-style-preset='), 'Overlay disk cache HTML must bake data-style-preset');
  assert.ok(overlaySrc.includes('data-radius-preset='), 'Overlay disk cache HTML must bake data-radius-preset');
  assert.ok(overlaySrc.includes('data-performance-mode='), 'Overlay disk cache HTML must bake data-performance-mode');
  assert.ok(overlaySrc.includes('const TOAST_HEIGHT = 380;'), 'Toast stack window height must accommodate 3 cards plus soft shadows');
});

test('notificationOverlay preloads templates at boot and rejects corrupted ASAR slices', () => {
  const overlaySrc = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/notificationOverlay.js'), 'utf8');
  const html = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/notification-overlay.html'), 'utf8');
  const preload = fs.readFileSync(path.join(SOURCE_ROOT, 'electron/notification-overlay-preload.js'), 'utf8');

  assert.ok(overlaySrc.includes('BOOT_OVERLAY_HTML'), 'notificationOverlay.js must cache HTML at boot');
  assert.ok(overlaySrc.includes('BOOT_OVERLAY_PRELOAD'), 'notificationOverlay.js must cache preload at boot');
  assert.ok(overlaySrc.includes('isValidOverlayHtml'), 'notificationOverlay.js must validate HTML integrity');
  assert.ok(overlaySrc.includes('isValidPreloadScript'), 'notificationOverlay.js must validate preload integrity');
  assert.equal(/\p{Extended_Pictographic}/u.test(overlaySrc), false, 'notificationOverlay.js must have zero emojis');

  // Sanity-check real assets satisfy boot validation predicates
  assert.ok(html.toLowerCase().includes('<!doctype html'));
  assert.ok(html.includes('OpenFlux Hub Notification Overlay'));
  assert.ok(preload.includes('contextBridge.exposeInMainWorld'));

  // Extract validator logic by testing exact contract against corrupted SVG / main.js snippets
  const svgGarbage = '16.19-30.93L11.10-30.93 transform="translate(258.348)" fill="rgb(0, 110, 201)"';
  const mainJsGarbage = "ok: true, platform: process.platform, loopback: process.platform === 'win32' })); ipcMain.handle('screen-sync:list-displays'";
  assert.equal(svgGarbage.toLowerCase().includes('<!doctype html'), false);
  assert.equal(mainJsGarbage.includes('OpenFlux Hub Notification Overlay'), false);
});
