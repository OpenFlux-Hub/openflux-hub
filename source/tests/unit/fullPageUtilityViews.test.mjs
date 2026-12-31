import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { computeThemeTokens } from '../../src/theme/themeEngine.js';
import { DEFAULT_THEME_MANIFEST, BUILTIN_THEMES } from '../../src/theme/defaultThemes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('AppearanceHubModal, GlobalSettingsModal, and AutoSwitchModal render as full-bleed workspace pages beneath the persistent multi-tab host titlebar', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const appearanceSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/AppearanceHubModal.jsx'), 'utf8');
  const settingsSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/GlobalSettingsModal.jsx'), 'utf8');
  const autoSwitchSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/AutoSwitchModal.jsx'), 'utf8');

  // App.jsx mounts all three utility views as first-class workspace pages (presentation="page") with multi-tab topbar
  assert.ok(appSrc.includes('data-testid="topbar-open-tabs"'), 'App.jsx must expose multi-tab strip in top titlebar');
  assert.ok(appSrc.includes('host-utility-page-capsule'), 'App.jsx must show utility page context capsule in host titlebar');
  assert.match(appSrc, /<AppearanceHubModal[\s\S]{0,160}presentation="page"/, 'App.jsx must render AppearanceHubModal in full-page workspace mode');
  assert.match(appSrc, /<GlobalSettingsModal[\s\S]{0,160}presentation="page"/, 'App.jsx must render GlobalSettingsModal in full-page workspace mode');
  assert.match(appSrc, /<AutoSwitchModal[\s\S]{0,160}presentation="page"/, 'App.jsx must render AutoSwitchModal in full-page workspace mode');

  // All three components support presentation="page" without wrapping in <Modal>
  assert.ok(appearanceSrc.includes("presentation = 'modal'"), 'AppearanceHubModal must support presentation prop');
  assert.ok(appearanceSrc.includes('data-presentation="page"'), 'AppearanceHubModal must expose full-page workspace container');
  assert.ok(settingsSrc.includes("presentation = 'modal'"), 'GlobalSettingsModal must support presentation prop');
  assert.ok(settingsSrc.includes('data-testid="global-settings-page"'), 'GlobalSettingsModal must expose full-page workspace container');
  assert.ok(autoSwitchSrc.includes("presentation = 'modal'"), 'AutoSwitchModal must support presentation prop');
  assert.ok(autoSwitchSrc.includes('data-testid="auto-switch-page"'), 'AutoSwitchModal must expose full-page workspace container');
});

test('Topbar multi-tab strip uses persistent unified tab items with smooth CSS grid/width expand-squeeze transitions', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');

  assert.ok(appSrc.includes('af-topbar-tab-item'), 'Topbar tabs must render unified persistent af-topbar-tab-item nodes');
  assert.ok(appSrc.includes('af-topbar-tab-extras-wrap'), 'Topbar tabs must animate expandable extras without unmounting');
  assert.match(
    motionCss,
    /\.af-topbar-tab-extras-wrap\s*\{[\s\S]*?grid-template-columns:\s*0fr;[\s\S]*?transition:/,
    'motion.css must smoothly transition topbar tab extras from 0fr to 1fr'
  );
  assert.match(
    motionCss,
    /\.af-topbar-tab-item\s*\{[\s\S]*?transition:[\s\S]*?max-width/,
    'motion.css must smoothly transition topbar tab max-width for sibling squeeze animation'
  );
});

test('Multi-tab back button navigates along tabHistoryRef to previous open tab instead of jumping straight to home', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');

  assert.ok(appSrc.includes('const tabHistoryRef = useRef'), 'App.jsx must maintain a visited-tab history stack');
  assert.ok(appSrc.includes('const returnToPreviousTab = useCallback'), 'App.jsx must define returnToPreviousTab');
  assert.match(
    appSrc,
    /<AppearanceHubModal[\s\S]{0,200}onClose=\{\(\) => returnToPreviousTab\('appearance'\)\}/,
    'AppearanceHubModal Back button must invoke returnToPreviousTab'
  );
  assert.match(
    appSrc,
    /<AutoSwitchModal[\s\S]{0,200}onClose=\{\(\) => returnToPreviousTab\('autoswitch'\)\}/,
    'AutoSwitchModal Back button must invoke returnToPreviousTab'
  );
  assert.match(
    appSrc,
    /<GlobalSettingsModal[\s\S]{0,220}onClose=\{\(\) => returnToPreviousTab\(/,
    'GlobalSettingsModal Back button must invoke returnToPreviousTab'
  );
});

test('Topbar inactive tabs share glass/frosted capsule language and Liquid Glass 2.0 blur & opacity respond live on full-page cards', () => {
  const indexCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/index.css'), 'utf8');

  // Full-page utility views must NOT strip backdrop-filter from top-level cards (only nested descendants)
  assert.doesNotMatch(
    indexCss,
    /\[data-presentation="page"\]\s*:is\(\.af-card,\s*\.af-lg-card,\s*\.af-lg-subcard,\s*\.af-lg-inset\)\s*\{/,
    'Top-level full-page cards must keep backdrop-filter blur'
  );
  assert.match(
    indexCss,
    /\[data-presentation="page"\]\s*:is\(\.sidebar,[\s\S]{0,80}\)\s*:is\(\.af-card,\s*\.af-lg-card,\s*\.af-lg-subcard,\s*\.af-lg-inset\)/,
    'Nested descendants inside already-blurred page containers must suppress double blur'
  );

  // Liquid Glass 2.0 inactive topbar tab uses unified frosted glass capsule styling
  assert.match(
    indexCss,
    /liquid-glass-2[\s\S]{0,120}\.af-topbar-tab\s*\{[\s\S]*?--af-lg2-tab-inactive-bg[\s\S]*?backdrop-filter:\s*blur\(var\(--af-lg2-capsule-blur/,
    'Liquid Glass 2.0 inactive topbar tabs must share frosted capsule optics'
  );

  // Liquid Glass 2.0 opacity tokens scale monotonically from 35% to 100%
  const lg2Low = computeThemeTokens(
    { ...DEFAULT_THEME_MANIFEST, style: { ...DEFAULT_THEME_MANIFEST.style, preset: 'liquid-glass-2', glassOpacity: 0.35, glassBlur: 7 } },
    { resolvedColorMode: 'light', performanceMode: 'high' }
  );
  const lg2High = computeThemeTokens(
    { ...DEFAULT_THEME_MANIFEST, style: { ...DEFAULT_THEME_MANIFEST.style, preset: 'liquid-glass-2', glassOpacity: 1.0, glassBlur: 7 } },
    { resolvedColorMode: 'light', performanceMode: 'high' }
  );
  const parseAlpha = (rgba) => Number.parseFloat(String(rgba).match(/rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\)/)?.[1] || '0');
  assert.ok(
    parseAlpha(lg2High.variables['--af-lg2-card-bg']) > parseAlpha(lg2Low.variables['--af-lg2-card-bg']) + 0.3,
    'LG2 card alpha must rise substantially from 35% to 100% opacity'
  );
  assert.ok(
    parseAlpha(lg2High.variables['--af-lg2-capsule-bg']) > parseAlpha(lg2High.variables['--af-lg2-tab-inactive-bg']),
    'Active capsule must stay brighter than inactive topbar tab'
  );

  // Minimal Optics emits frosted inactive tab variables in high mode and degrades cleanly in concise mode
  const minimalPreset = BUILTIN_THEMES.find((t) => t.meta.id === 'minimal-optics');
  const moHigh = computeThemeTokens(minimalPreset, { resolvedColorMode: 'light', performanceMode: 'high' });
  const moConcise = computeThemeTokens(minimalPreset, { resolvedColorMode: 'light', performanceMode: 'concise' });
  assert.match(moHigh.variables['--mo-tab-inactive-bg'], /color-mix\(/);
  assert.notEqual(moHigh.variables['--mo-tab-inactive-shadow'], 'none');
  assert.equal(moConcise.variables['--mo-tab-inactive-shadow'], 'none');
});

test('Page entrance animations use backwards (never both/forwards) to avoid permanent Chromium Backdrop Roots blocking card blur, and dynamic wallpapers throttle FPS', () => {
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');
  const wallpaperSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/WallpaperLayer.jsx'), 'utf8');

  assert.match(motionCss, /\.af-page-crossfade\s*\{[\s\S]*?animation:[^\n;]*\bbackwards;/, '.af-page-crossfade must use backwards so opacity fill does not trap backdrop-filter');
  assert.match(motionCss, /\.af-page-spring-rise\s*\{[\s\S]*?animation:[^\n;]*\bbackwards;/, '.af-page-spring-rise must use backwards');
  assert.match(motionCss, /af-lg-blur-swap[^\n;]*\bbackwards;/, 'af-lg-blur-swap must use backwards so filter:blur(0) does not trap backdrop-filter');
  assert.doesNotMatch(motionCss, /af-page-fade-only[^\n;]*\b(?:both|forwards)\b/, 'af-page-fade-only must never persist forwards/both Backdrop Root');
  assert.doesNotMatch(motionCss, /af-lg-blur-swap[^\n;]*\b(?:both|forwards)\b/, 'af-lg-blur-swap must never persist forwards/both Backdrop Root');

  // Dynamic wallpapers apply adaptive FPS throttling and skip no-op blur(0px) GPU passes
  assert.ok(wallpaperSrc.includes('minFrameMs'), 'Dynamic wallpaper canvases must throttle frame rate to cap GPU/backdrop recomputation');
  assert.doesNotMatch(wallpaperSrc, /`blur\(\$\{blurPx\}px\) brightness\(\$\{brightness\}\)`\s*;/, 'Canvas wallpaper should avoid redundant blur(0px) brightness(1) GPU filter pass when blurPx === 0');
});
