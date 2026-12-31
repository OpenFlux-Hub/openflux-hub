import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_VIDEO_WALLPAPER_BYTES,
  validateWallpaperFile,
} from '../../src/theme/wallpaperStorage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const indexCss = fs.readFileSync(path.resolve(__dirname, '../../src/index.css'), 'utf8');

test('validateWallpaperFile accepts valid MP4 / WebM / MOV / OGV videos and enforces MIME & 120MB cap', () => {
  assert.equal(
    validateWallpaperFile({ name: 'cyber-loop.mp4', type: 'video/mp4', size: 12 * 1024 * 1024 }).valid,
    true
  );
  assert.equal(
    validateWallpaperFile({ name: 'nebula.webm', type: 'video/webm', size: 35 * 1024 * 1024 }).valid,
    true
  );
  assert.equal(
    validateWallpaperFile({ name: 'aurora.mov', type: 'video/quicktime', size: 8 * 1024 * 1024 }).valid,
    true
  );
  assert.equal(
    validateWallpaperFile({ name: 'wave.ogv', type: 'video/ogg', size: 4 * 1024 * 1024 }).valid,
    true
  );
  // Extension / MIME spoofing must be blocked
  assert.equal(
    validateWallpaperFile({ name: 'spoof.mp4', type: 'image/png', size: 1024 }).valid,
    false
  );
  assert.equal(
    validateWallpaperFile({ name: 'spoof.png', type: 'video/mp4', size: 1024 }).valid,
    false
  );
  // Exceeding 120MB video cap must be rejected
  assert.equal(
    validateWallpaperFile({ name: 'huge.mp4', type: 'video/mp4', size: MAX_VIDEO_WALLPAPER_BYTES + 1 }).valid,
    false
  );
});

test('sidebar .nav-item uses non-clipping inset focus ring and keeps container unscaled during long-press', () => {
  assert.match(indexCss, /\.nav-item:focus-visible\s*\{[\s\S]*?outline:\s*none;[\s\S]*?box-shadow:\s*inset/);
  assert.match(indexCss, /\.sidebar-scroll\s+\.nav-item\.af-press:active:not\(:disabled\)[\s\S]*?scale:\s*1;/);
});
