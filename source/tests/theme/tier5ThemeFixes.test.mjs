import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateWallpaperFile } from '../../src/theme/wallpaperStorage.js';
import { safeCssUrl } from '../../src/theme/themeEngine.js';
import { importThemeJson } from '../../src/theme/themeSchema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('T5-T1: validateWallpaperFile rejects adversarial filename suffixes and handles MIME parameters/image/jpg', () => {
  // Adversarial filenames masquerading with image/png MIME
  for (const evilName of [
    'evil.svg.',
    'evil.png.',
    'evil.png..',
    'evil.svg .',
    'evil.png;foo',
    'evil.svg+xml',
    'evil.png.exe',
    'evil.exe?1',
    'evil.html#x',
    'evil.png\0.exe',
  ]) {
    assert.equal(
      validateWallpaperFile({ name: evilName, type: 'image/png', size: 1024 }).valid,
      false,
      `${evilName} must be rejected even with image/png MIME`
    );
  }

  // Legitimate MIME with charset parameter, image/jpg alias, and extensionless clipboard paste
  assert.equal(
    validateWallpaperFile({ name: 'wall.png', type: 'image/png; charset=utf-8', size: 2048 }).valid,
    true,
    'image/png; charset=utf-8 must be accepted'
  );
  assert.equal(
    validateWallpaperFile({ name: 'photo.jpg', type: 'image/jpg', size: 2048 }).valid,
    true,
    'image/jpg alias must be accepted'
  );
  assert.equal(
    validateWallpaperFile({ name: 'clipboard', type: 'image/webp', size: 512 }).valid,
    true,
    'extensionless clipboard paste with valid MIME must remain accepted'
  );
});

test('T5-T2: safeCssUrl enforces strict MIME subtype boundary and blob: origin validation', () => {
  // Malicious payloads must return 'none'
  assert.equal(safeCssUrl('data:image/pnghtml,<script>alert(1)</script>'), 'none');
  assert.equal(safeCssUrl('blob:javascript:alert(1)'), 'none');
  assert.equal(safeCssUrl('blob:data:text/html,xss'), 'none');
  assert.equal(safeCssUrl('blob:https://evil.example/123'), 'none', 'third-party blob origin must be rejected');
  assert.equal(
    safeCssUrl('blob:https://evil.example/123"); background: url("javascript:alert(1)'),
    'none',
    'CSS breakout inside blob URL must be rejected'
  );

  // Valid data: and local/Electron blob: URLs must be preserved
  const validData = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(safeCssUrl(validData), `url("${validData}")`);

  const validBlobHttps = 'blob:https://localhost:5173/1234-5678';
  assert.equal(safeCssUrl(validBlobHttps), `url("${validBlobHttps}")`);

  const validBlobFile = 'blob:file:///1234-5678';
  assert.equal(safeCssUrl(validBlobFile), `url("${validBlobFile}")`);

  const validBlobNull = 'blob:null/550e8400-e29b-41d4-a716-446655440000';
  assert.equal(safeCssUrl(validBlobNull), `url("${validBlobNull}")`);

  // Verify window.location.origin enforcement when window is present
  const prevWinDesc = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { location: { origin: 'https://app.sparklink.local', protocol: 'https:' } },
    });
    assert.equal(
      safeCssUrl('blob:https://app.sparklink.local/1234-5678'),
      'url("blob:https://app.sparklink.local/1234-5678")'
    );
    assert.equal(safeCssUrl('blob:https://localhost:5173/1234-5678'), 'none');
    assert.equal(safeCssUrl('blob:https://evil.example/123'), 'none');
    assert.equal(safeCssUrl(validBlobNull), 'none');

    // Packaged Electron file:// window where origin === 'null'
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { location: { origin: 'null', protocol: 'file:' } },
    });
    assert.equal(safeCssUrl(validBlobNull), `url("${validBlobNull}")`);
    assert.equal(safeCssUrl(validBlobFile), `url("${validBlobFile}")`);
    assert.equal(safeCssUrl('blob:https://evil.example/123'), 'none');
  } finally {
    if (prevWinDesc) {
      Object.defineProperty(globalThis, 'window', prevWinDesc);
    } else {
      delete globalThis.window;
    }
  }
});

test('T5-T3: importThemeJson enforces 512KB limit by UTF-8 byteLength rather than UTF-16 codepoints', () => {
  // 200,000 CJK chars = 200,000 UTF-16 codepoints (< 512K) but 600,000 UTF-8 bytes (> 512KB)
  const bigCjkString = '中'.repeat(200000);
  const jsonPayload = JSON.stringify({ meta: { name: bigCjkString } });
  const res = importThemeJson(jsonPayload);
  assert.equal(res.valid, false, '600KB UTF-8 CJK theme JSON must be rejected');
  assert.match(res.errors[0] || '', /512KB/i);
});

test('T5-T4: Slider.jsx does not retain hardcoded border-2 class', () => {
  const sliderPath = path.join(SOURCE_ROOT, 'src/components/ui/Slider.jsx');
  const code = fs.readFileSync(sliderPath, 'utf8');
  assert.equal(/\bborder-2\b/.test(code), false, 'Slider.jsx must not use hardcoded border-2');
});
