import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from '../../node_modules/vite/dist/node/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');

const M2_JSX_FILES = [
  'theme/ThemeContext.jsx',
  'components/WallpaperLayer.jsx',
  'components/AppearanceHubModal.jsx',
  'components/ui/Button.jsx',
  'components/ui/Card.jsx',
  'components/ui/Panel.jsx',
  'components/ui/Input.jsx',
  'components/ui/Switch.jsx',
  'components/ui/Slider.jsx',
  'components/ui/Badge.jsx',
  'components/ui/Modal.jsx',
  'components/ui/Tabs.jsx',
  'components/ui/SidebarItem.jsx',
  'components/ui/Select.jsx',
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test('All M2 JSX modules compile cleanly with Vite OXC under React 19 automatic JSX runtime', async () => {
  for (const relPath of M2_JSX_FILES) {
    const absPath = path.join(SRC_ROOT, relPath);
    assert.equal(fs.existsSync(absPath), true, `Missing M2 file: ${relPath}`);
    const source = fs.readFileSync(absPath, 'utf8');

    const result = await transformWithOxc(source, absPath, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });
    assert.ok(result.code && result.code.length > 0, `Empty transform output for ${relPath}`);

    // Verify all relative imports resolve on disk
    const importMatches = source.matchAll(/from\s+['"](\.[^'"]+)['"]/g);
    for (const match of importMatches) {
      const target = path.resolve(path.dirname(absPath), match[1]);
      assert.equal(fs.existsSync(target), true, `Broken relative import "${match[1]}" in ${relPath}`);
    }

    // Verify /unslop & i18n constraints
    assert.equal(source.includes('transition-all'), false, `${relPath} must not use transition-all`);
    assert.equal(source.includes('font-black'), false, `${relPath} must not use font-black`);
    assert.equal(source.includes('animate-pulse'), false, `${relPath} must not use animate-pulse`);
    assert.equal(source.includes('animate-ping'), false, `${relPath} must not use animate-ping`);
    assert.equal(EMOJI_RE.test(source), false, `${relPath} must not contain emojis`);
    assert.equal(/\bt\(\s*['"][^'"]+['"]\s*,\s*\{/.test(source), false, `${relPath} must not pass object fallback to t()`);
  }
});

test('M2 modules expose required named exports per PROJECT.md contracts', () => {
  const themeContextSrc = fs.readFileSync(path.join(SRC_ROOT, 'theme/ThemeContext.jsx'), 'utf8');
  assert.match(themeContextSrc, /export\s+function\s+ThemeProvider\b/);
  assert.match(themeContextSrc, /export\s+function\s+useTheme\b/);

  const uiBarrelSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/index.js'), 'utf8');
  const expectedUiExports = [
    'Button',
    'Card',
    'Panel',
    'Input',
    'Switch',
    'Slider',
    'Badge',
    'Modal',
    'Tabs',
    'SidebarItem',
    'Select',
  ];
  for (const sym of expectedUiExports) {
    assert.match(uiBarrelSrc, new RegExp(`export\\s*\\{\\s*${sym}\\s*\\}`), `Missing UI export: ${sym}`);
  }

  const wallpaperSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/WallpaperLayer.jsx'), 'utf8');
  assert.match(wallpaperSrc, /export\s+function\s+WallpaperLayer\b/);

  const hubSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/AppearanceHubModal.jsx'), 'utf8');
  assert.match(hubSrc, /export\s+function\s+AppearanceHubModal\b/);
  assert.equal(hubSrc.includes('currentLang'), false, 'AppearanceHubModal must not reference undeclared currentLang');
});

test('Switch, Slider, Modal, Badge, WallpaperLayer, ThemeContext, and motion.css fix Iteration 2 findings', () => {
  // 1. Switch single-toggle contract (useId + no label onClick)
  const switchSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/Switch.jsx'), 'utf8');
  assert.match(switchSrc, /useId\s*\(\)/);
  assert.match(switchSrc, /id=\{switchId\}/);
  assert.match(switchSrc, /htmlFor=\{switchId\}/);
  assert.equal(/<label[^>]*onClick=/s.test(switchSrc), false, 'Switch <label> must not attach duplicate onClick');

  // 2. WallpaperLayer genuine crossfade + safeCssUrl
  const wallpaperLayerSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/WallpaperLayer.jsx'), 'utf8');
  assert.equal(wallpaperLayerSrc.includes('fadingIn ? 1 : 1'), false, 'Dead opacity ternary must be removed');
  assert.match(wallpaperLayerSrc, /safeCssUrl\(/);
  assert.match(wallpaperLayerSrc, /requestAnimationFrame/);

  // 3. ThemeContext blob URL ref tracking without premature switch revocation
  const themeCtxSrc = fs.readFileSync(path.join(SRC_ROOT, 'theme/ThemeContext.jsx'), 'utf8');
  assert.match(themeCtxSrc, /trackedBlobUrlsRef\s*=\s*useRef\(new Set\(\)\)/);
  assert.equal(themeCtxSrc.includes('replaceActiveBlobUrl'), false, 'Premature replaceActiveBlobUrl must not exist');
  assert.match(themeCtxSrc, /revokeTrackedBlobUrl\(removed\.url\)/);

  // 4. Slider peer-focus-visible ordering & thumb CSS vars
  const sliderSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/Slider.jsx'), 'utf8');
  const inputIdx = sliderSrc.indexOf('<input');
  const focusRingIdx = sliderSrc.indexOf('peer-focus-visible:ring-2');
  assert.ok(inputIdx !== -1 && focusRingIdx !== -1 && inputIdx < focusRingIdx, 'Slider <input className="peer"> must precede focus-visible thumb');
  assert.match(sliderSrc, /--comp-slider-thumb-width/);
  assert.match(sliderSrc, /--comp-slider-thumb-height/);
  assert.match(sliderSrc, /--comp-slider-thumb-radius/);

  // 5. Modal ariaLabel & backdrop tokens
  const modalSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/Modal.jsx'), 'utf8');
  assert.match(modalSrc, /ariaLabel/);
  assert.match(modalSrc, /--comp-modal-backdrop-filter/);
  assert.match(modalSrc, /--comp-modal-backdrop-bg/);

  // 6. Badge data-badge-tone & appearance support
  const badgeSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/Badge.jsx'), 'utf8');
  assert.match(badgeSrc, /data-badge-tone=/);
  assert.match(badgeSrc, /data-badge-appearance=/);

  // 7. motion.css rules for all 4 motion flags + badge styles
  const motionCss = fs.readFileSync(path.join(SRC_ROOT, 'theme/motion.css'), 'utf8');
  assert.match(motionCss, /\[data-motion-entrance="false"\]/);
  assert.match(motionCss, /\[data-motion-press="false"\]/);
  assert.match(motionCss, /\[data-motion-sidebar-slide="false"\]/);
  assert.match(motionCss, /\[data-motion-hover-lift="false"\]/);
  assert.match(motionCss, /\[data-badge-style="outline"\]/);
  assert.match(motionCss, /\[data-badge-style="solid"\]/);

  // 8. AppearanceHubModal accessibility, accentText contrast, & complete SDK controls
  const hubSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/AppearanceHubModal.jsx'), 'utf8');
  assert.match(hubSrc, /computeAccessibleAccentText/);
  assert.match(hubSrc, /safeCssUrl/);
  assert.match(hubSrc, /ariaLabel=\{t\('appearance\.modalAriaLabel'/);
  assert.match(hubSrc, /aria-pressed=\{isActive\}/);
  assert.match(hubSrc, /components:\s*\{\s*panel:\s*\{\s*variant/);
  assert.match(hubSrc, /components:\s*\{\s*slider:\s*\{\s*thumbStyle/);
  assert.match(hubSrc, /components:\s*\{\s*badge:\s*\{\s*variant/);
  assert.match(hubSrc, /components:\s*\{\s*modal:\s*\{\s*backdropStyle/);
  assert.match(hubSrc, /motion:\s*\{\s*componentEntrance/);
  assert.match(hubSrc, /motion:\s*\{\s*pressFeedback/);
  assert.match(hubSrc, /motion:\s*\{\s*sidebarSlide/);
  assert.match(hubSrc, /motion:\s*\{\s*hoverLift/);
});
