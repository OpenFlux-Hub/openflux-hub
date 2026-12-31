import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const viteEntryUrl = new URL('../../node_modules/vite/dist/node/index.js', import.meta.url).href;
const jsxLoaderCode = `
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
let transformOxc;
export async function initialize({ viteEntryUrl: entry }) {
  ({ transformWithOxc: transformOxc } = await import(entry));
}
export async function load(url, context, nextLoad) {
  if (url.endsWith('.css')) {
    return { format: 'module', shortCircuit: true, source: '' };
  }
  if (url.endsWith('.jsx')) {
    const filePath = fileURLToPath(url);
    const source = fs.readFileSync(filePath, 'utf8');
    const result = await transformOxc(source, filePath, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });
    return { format: 'module', shortCircuit: true, source: result.code };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript,${encodeURIComponent(jsxLoaderCode)}`, {
  parentURL: import.meta.url,
  data: { viteEntryUrl },
});

import {
  ALL_BUILTIN_WALLPAPERS,
  DEFAULT_SOLID_DARK_WALLPAPER_ID,
  DEFAULT_SOLID_LIGHT_WALLPAPER_ID,
  DYNAMIC_WALLPAPERS,
  SOLID_WALLPAPERS,
  SOLID_WALLPAPER_MAP,
  getBuiltinWallpaperById,
} from '../../src/theme/dynamicWallpapers.js';
import {
  ALLOWED_STYLE_PRESETS,
  BASE_THEME_MANIFEST,
  exportThemeJson,
  importThemeJson,
  sanitizeCssColor,
  validateAndNormalizeTheme,
} from '../../src/theme/themeSchema.js';
import {
  ACCENT_SWATCHES,
  BUILTIN_THEMES,
  DEFAULT_THEME_MANIFEST,
  FRESH_INSTALL_THEME_ID,
  MINIMAL_OPTICS_THEME_ID,
  MINIMAL_OPTICS_THEME_MANIFEST,
  getBuiltinThemeById,
} from '../../src/theme/defaultThemes.js';
import { applyThemeToDom, computeThemeTokens } from '../../src/theme/themeEngine.js';
import { normalizeWallpaperSlots } from '../../src/theme/wallpaperStorage.js';

const ThemeContext = (await import('../../src/theme/ThemeContext.jsx')).default;
const { WallpaperLayer } = await import('../../src/components/WallpaperLayer.jsx');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function createMockDocument() {
  const attrs = new Map();
  const styles = new Map();
  const classes = new Set();
  const styleNodes = new Map();
  const dataset = {};
  return {
    attrs,
    styles,
    classes,
    styleNodes,
    head: {
      appendChild(el) {
        styleNodes.set(el.id, el);
      },
    },
    getElementById(id) {
      return styleNodes.get(id) || null;
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), id: '', textContent: '' };
    },
    documentElement: {
      dataset,
      setAttribute(name, val) {
        attrs.set(name, String(val));
      },
      getAttribute(name) {
        return attrs.has(name) ? attrs.get(name) : null;
      },
      classList: {
        add(c) {
          classes.add(c);
        },
        remove(c) {
          classes.delete(c);
        },
      },
      style: {
        colorScheme: '',
        setProperty(k, v) {
          styles.set(k, String(v));
        },
        removeProperty(k) {
          styles.delete(k);
        },
      },
    },
  };
}

test('Solid wallpapers: 4 zero-GPU presets exist with engine="solid", valid hex colors, and lead ALL_BUILTIN_WALLPAPERS', () => {
  assert.equal(SOLID_WALLPAPERS.length, 4);
  assert.equal(DEFAULT_SOLID_LIGHT_WALLPAPER_ID, 'solid-pure-white');
  assert.equal(DEFAULT_SOLID_DARK_WALLPAPER_ID, 'solid-deep-charcoal');

  const expected = [
    { id: 'solid-pure-white', name: '极简素白', tone: 'light', color: '#F4F5F7' },
    { id: 'solid-warm-stone', name: '暖砂浅灰', tone: 'light', color: '#F2F1EE' },
    { id: 'solid-deep-charcoal', name: '深邃素炭', tone: 'dark', color: '#111318' },
    { id: 'solid-obsidian-matte', name: '石墨夜黑', tone: 'dark', color: '#16181D' },
  ];

  for (let i = 0; i < expected.length; i += 1) {
    const spec = expected[i];
    const wp = SOLID_WALLPAPER_MAP[spec.id];
    assert.ok(wp, `Missing solid wallpaper ${spec.id}`);
    assert.equal(wp.name, spec.name);
    assert.equal(wp.engine, 'solid');
    assert.equal(wp.tone, spec.tone);
    assert.equal(wp.mode, spec.tone);
    assert.equal(wp.color, spec.color);
    assert.equal(wp.bgHex, spec.color);
    assert.equal(sanitizeCssColor(wp.color, null), spec.color);
    assert.equal(ALL_BUILTIN_WALLPAPERS[i].id, spec.id);
    assert.equal(getBuiltinWallpaperById(spec.id)?.id, spec.id);
  }
});

test('WallpaperLayer: engine="solid" renders static zero-GPU background without <canvas>, <svg>, or rAF', () => {
  for (const wp of SOLID_WALLPAPERS) {
    const htmlHigh = renderToStaticMarkup(
      React.createElement(
        ThemeContext.Provider,
        {
          value: {
            wallpaper: { id: wp.id, name: wp.name, engine: 'solid', color: wp.color, brightnessPct: 100 },
            resolvedColorMode: wp.tone,
            performanceMode: 'high',
          },
        },
        React.createElement(WallpaperLayer)
      )
    );
    assert.match(htmlHigh, /data-wallpaper-engine="solid"/);
    assert.match(htmlHigh, new RegExp(`data-wallpaper-id="${wp.id}"`));
    assert.match(htmlHigh, /background-color:#/i);
    assert.match(htmlHigh, /transition:background-color 280ms ease/i);
    assert.doesNotMatch(htmlHigh, /<canvas\b/i, 'Solid wallpaper must never mount <canvas>');
    assert.doesNotMatch(htmlHigh, /<svg\b/i, 'Solid wallpaper must never mount <svg>');
    assert.doesNotMatch(htmlHigh, /<iframe\b/i, 'Solid wallpaper must never mount <iframe>');
  }

  const htmlConcise = renderToStaticMarkup(
    React.createElement(
      ThemeContext.Provider,
      {
        value: {
          wallpaper: { id: 'solid-pure-white', name: '极简素白', engine: 'solid', color: '#F4F5F7', brightnessPct: 100 },
          resolvedColorMode: 'light',
          performanceMode: 'concise',
        },
      },
      React.createElement(WallpaperLayer)
    )
  );
  assert.match(htmlConcise, /transition:none/i);
  assert.doesNotMatch(htmlConcise, /<canvas\b/i);

  const wallpaperLayerSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/WallpaperLayer.jsx'), 'utf8');
  assert.match(
    wallpaperLayerSrc,
    /<SolidWallpaperCanvas[\s\S]*?key=\{activeSolidPreset\?\.tone \|\| resolvedColorMode\}/,
    'SolidWallpaperCanvas must key on tone/resolvedColorMode so View Transitions capture target color immediately on light/dark switch'
  );
});

test('Minimal Optics theme: strict normalization, light/dark 3-tier luminance tokens, low-GPU card surfaces, and clean teardown', () => {
  assert.ok(ALLOWED_STYLE_PRESETS.includes('minimal-optics'));
  assert.equal(MINIMAL_OPTICS_THEME_ID, 'minimal-optics');
  assert.equal(FRESH_INSTALL_THEME_ID, 'minimal-optics');

  const preset = getBuiltinThemeById('minimal-optics');
  assert.ok(preset, 'minimal-optics must exist in BUILTIN_THEMES');
  assert.equal(preset.meta.id, MINIMAL_OPTICS_THEME_MANIFEST.meta.id);
  assert.equal(preset.colorMode, 'light');
  assert.equal(preset.style.preset, 'minimal-optics');

  const validated = validateAndNormalizeTheme(preset, BASE_THEME_MANIFEST, { strict: true });
  assert.equal(validated.valid, true);
  assert.deepEqual(validated.errors, []);
  assert.deepEqual(validated.warnings, []);

  const roundTrip = importThemeJson(exportThemeJson(validated.manifest));
  assert.equal(roundTrip.valid, true);
  assert.equal(roundTrip.manifest.style.preset, 'minimal-optics');

  // Light mode 3-tier luminance + ink-black primary control + subtle capsule micro-frost
  const lightTokens = computeThemeTokens(preset, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
    wallpaper: SOLID_WALLPAPER_MAP['solid-pure-white'],
  });
  assert.equal(lightTokens.attributes['data-theme'], 'light');
  assert.equal(lightTokens.attributes['data-theme-style'], 'minimal-optics');
  assert.equal(lightTokens.attributes['data-wallpaper-active'], 'false');
  assert.equal(lightTokens.variables['--surface-canvas'], '#F4F5F7');
  assert.equal(lightTokens.variables['--surface-card'], '#FFFFFF');
  assert.equal(lightTokens.variables['--surface-elevated'], '#F1F3F5');
  assert.equal(lightTokens.variables['--mo-surface-l0'], '#F4F5F7');
  assert.equal(lightTokens.variables['--mo-surface-l1'], '#FFFFFF');
  assert.equal(lightTokens.variables['--mo-surface-l2'], '#F1F3F5');
  assert.equal(lightTokens.variables['--border-hairline'], 'rgba(0, 0, 0, 0.07)');
  assert.match(lightTokens.variables['--comp-card-shadow'], /0 0 0 1px rgba\(15, 23, 42, 0\.08\)/);
  assert.match(lightTokens.variables['--comp-card-shadow'], /0 10px 26px -10px rgba\(15, 23, 42, 0\.12\)/);
  assert.equal(lightTokens.variables['--accent-color'], '#1B1C1D');
  assert.equal(lightTokens.variables['--accent-text'], '#FFFFFF');
  assert.equal(lightTokens.variables['--text-primary'], '#141518');
  assert.equal(lightTokens.variables['--text-secondary'], '#525866');
  assert.equal(lightTokens.variables['--text-muted'], '#8A909E');
  assert.equal(lightTokens.variables['--glass-blur'], '12px');
  assert.equal(lightTokens.variables['--glass-backdrop'], 'none');
  assert.equal(lightTokens.variables['--glass-capsule-blur'], '11px');
  assert.match(lightTokens.variables['--mo-capsule-backdrop'], /^blur\(11px\) saturate\(\d+%\)$/);
  assert.match(lightTokens.variables['--mo-frosted-backdrop'], /^blur\(12px\) saturate\(\d+%\)$/);
  assert.match(lightTokens.variables['--mo-frosted-bg'], /^linear-gradient\(180deg,.*84%.*76%.*\)$/);

  // Sliders (glassBlur 0..32px and glassOpacity 35%..100%) drive --mo-frosted-* live with zero hard clamp
  const zeroBlurTokens = computeThemeTokens(
    { ...preset, style: { ...preset.style, glassBlur: 0, glassOpacity: 0.55 } },
    { resolvedColorMode: 'light', performanceMode: 'high' }
  );
  assert.equal(zeroBlurTokens.variables['--glass-blur'], '0px');
  assert.equal(zeroBlurTokens.variables['--mo-frosted-backdrop'], 'none');
  assert.equal(zeroBlurTokens.variables['--mo-capsule-backdrop'], 'none');
  assert.match(zeroBlurTokens.variables['--mo-frosted-bg'], /59%.*51%/);

  const strongBlurTokens = computeThemeTokens(
    { ...preset, style: { ...preset.style, glassBlur: 28, glassOpacity: 0.92 } },
    { resolvedColorMode: 'light', performanceMode: 'high' }
  );
  assert.equal(strongBlurTokens.variables['--glass-blur'], '28px');
  assert.match(strongBlurTokens.variables['--mo-frosted-backdrop'], /^blur\(28px\) saturate\(\d+%\)$/);
  assert.match(strongBlurTokens.variables['--mo-frosted-bg'], /96%.*88%/);

  // Warm stone solid wallpaper updates L0 canvas seamlessly
  const warmStoneTokens = computeThemeTokens(preset, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
    wallpaper: SOLID_WALLPAPER_MAP['solid-warm-stone'],
  });
  assert.equal(warmStoneTokens.variables['--surface-canvas'], '#F2F1EE');
  assert.equal(warmStoneTokens.variables['--mo-surface-l0'], '#F2F1EE');
  assert.equal(warmStoneTokens.attributes['data-wallpaper-active'], 'false');

  // Dark mode 3-tier luminance + mist-white primary control
  const darkTokens = computeThemeTokens(preset, {
    resolvedColorMode: 'dark',
    performanceMode: 'high',
    wallpaper: SOLID_WALLPAPER_MAP['solid-deep-charcoal'],
  });
  assert.equal(darkTokens.attributes['data-theme'], 'dark');
  assert.equal(darkTokens.variables['--surface-canvas'], '#111318');
  assert.equal(darkTokens.variables['--surface-card'], '#191C22');
  assert.equal(darkTokens.variables['--surface-elevated'], '#21252D');
  assert.equal(darkTokens.variables['--mo-surface-l0'], '#111318');
  assert.equal(darkTokens.variables['--mo-surface-l1'], '#191C22');
  assert.equal(darkTokens.variables['--mo-surface-l2'], '#21252D');
  assert.equal(darkTokens.variables['--border-hairline'], 'rgba(255, 255, 255, 0.08)');
  assert.match(darkTokens.variables['--comp-card-shadow'], /0 0 0 1px rgba\(255, 255, 255, 0\.105\)/);
  assert.match(darkTokens.variables['--comp-card-shadow'], /0 14px 32px -10px rgba\(0, 0, 0, 0\.60\)/);
  assert.equal(darkTokens.variables['--accent-color'], '#F4F5F7');
  assert.equal(darkTokens.variables['--accent-text'], '#111318');
  assert.equal(darkTokens.variables['--glass-backdrop'], 'none');
  assert.match(darkTokens.variables['--mo-capsule-backdrop'], /^blur\(11px\) saturate\(\d+%\)$/);
  assert.match(darkTokens.variables['--mo-frosted-backdrop'], /^blur\(12px\) saturate\(\d+%\)$/);
  assert.match(darkTokens.variables['--mo-frosted-bg'], /^linear-gradient\(180deg,/);

  // Concise mode strips frosted blur and card shadows cleanly
  const conciseTokens = computeThemeTokens(preset, {
    resolvedColorMode: 'light',
    performanceMode: 'concise',
  });
  assert.equal(conciseTokens.variables['--comp-card-shadow'], 'none');
  assert.equal(conciseTokens.variables['--glass-blur'], '0px');
  assert.equal(conciseTokens.variables['--glass-capsule-blur'], '0px');
  assert.equal(conciseTokens.variables['--mo-capsule-backdrop'], 'none');
  assert.equal(conciseTokens.variables['--mo-frosted-backdrop'], 'none');

  // applyThemeToDom injects scoped style and cleans up when switching back to LG2
  const doc = createMockDocument();
  applyThemeToDom(preset, { resolvedColorMode: 'light', performanceMode: 'high' }, doc);
  assert.equal(doc.attrs.get('data-style-preset'), 'minimal-optics');
  assert.equal(doc.styles.get('--mo-surface-l1'), '#FFFFFF');
  assert.ok(doc.styleNodes.get('af-minimal-optics-style')?.textContent.includes('backdrop-filter: none'));

  const lg2Preset = getBuiltinThemeById('astraflux-default');
  applyThemeToDom(lg2Preset, { resolvedColorMode: 'dark', performanceMode: 'high' }, doc);
  assert.equal(doc.attrs.get('data-style-preset'), 'liquid-glass-2');
  assert.equal(doc.styles.has('--mo-surface-l1'), false, 'Switching away from minimal-optics must clear --mo-* vars');
  assert.equal(doc.styleNodes.get('af-minimal-optics-style')?.textContent, '');
});

test('Zero regression: liquid-glass-2 preserved, liquid-glass-3 removed, accent swatches, all 23 dynamic wallpapers, and zero emojis', () => {
  // Built-in themes preserved (LG3.0 removed for performance)
  assert.ok(BUILTIN_THEMES.some((t) => t.meta.id === 'minimal-optics'));
  assert.ok(BUILTIN_THEMES.some((t) => t.meta.id === 'astraflux-default'));
  assert.equal(BUILTIN_THEMES.some((t) => t.meta.id === 'liquid-glass-3-native'), false);
  assert.equal(DEFAULT_THEME_MANIFEST.style.preset, 'liquid-glass-2');

  // Accent swatches preserve ink-black default plus indigo/teal/violet/amber/rose options
  const swatchIds = new Set(ACCENT_SWATCHES.map((s) => s.id));
  for (const id of ['ink-black', 'indigo', 'teal', 'violet', 'amber', 'rose']) {
    assert.ok(swatchIds.has(id), `ACCENT_SWATCHES must include ${id}`);
  }

  // All 23 dynamic wallpapers (22 core + ROG 20th) remain intact with zero regression
  assert.equal(DYNAMIC_WALLPAPERS.length, 23);
  const engineCounts = DYNAMIC_WALLPAPERS.reduce((acc, wp) => {
    acc[wp.engine] = (acc[wp.engine] || 0) + 1;
    return acc;
  }, {});
  assert.equal(engineCounts['canvas-ripple'], 6);
  assert.equal(engineCounts['svg'], 5);
  assert.equal(engineCounts['webgl-optics'], 4);
  assert.equal(engineCounts['webgl-logo'], 8);

  // AppearanceHubModal groups solid wallpapers before dynamic wallpapers
  const hubSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/AppearanceHubModal.jsx'), 'utf8');
  const solidIdx = hubSrc.indexOf('data-testid="solid-wallpapers-section"');
  const dynIdx = hubSrc.indexOf('data-testid="dynamic-wallpapers-section"');
  assert.ok(solidIdx > 0 && dynIdx > solidIdx, 'Solid wallpapers section must precede dynamic wallpapers section');
  assert.match(hubSrc, /value:\s*['"]minimal-optics['"]/);

  // Zero emojis across all 7 edited theme/wallpaper files
  const filesToAudit = [
    'theme/dynamicWallpapers.js',
    'theme/themeSchema.js',
    'theme/defaultThemes.js',
    'theme/themeEngine.js',
    'theme/ThemeContext.jsx',
    'components/WallpaperLayer.jsx',
    'components/AppearanceHubModal.jsx',
  ];
  for (const rel of filesToAudit) {
    const src = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf8');
    assert.equal(EMOJI_RE.test(src), false, `${rel} must contain zero emojis`);
  }
});

test('Solid wallpaper single-slot migration preserves light/dark pairing (never leaks light canvas into dark mode)', () => {
  const fromLight = normalizeWallpaperSlots(null, { id: 'solid-pure-white', name: '极简素白' });
  assert.equal(fromLight.light.id, 'solid-pure-white');
  assert.equal(fromLight.dark.id, 'solid-deep-charcoal');

  const fromDark = normalizeWallpaperSlots(null, { id: 'solid-deep-charcoal', name: '深邃素炭' });
  assert.equal(fromDark.light.id, 'solid-pure-white');
  assert.equal(fromDark.dark.id, 'solid-deep-charcoal');
});

test('View Transition preserves continuous border beam animation and Minimal Optics applies subtle vertical gradients + bottom shadows', () => {
  const motionCss = fs.readFileSync(path.join(SRC_ROOT, 'theme/motion.css'), 'utf8');
  assert.ok(
    motionCss.includes('html[data-view-transition="true"] *:not(.af-beam-ring):not(.af-beam-svg):not(.af-beam-seg)'),
    'View Transition animation freeze must exempt .af-beam-seg so border beams never stall or restart on light/dark toggle'
  );

  const preset = getBuiltinThemeById('minimal-optics');
  const lightTokens = computeThemeTokens(preset, { resolvedColorMode: 'light', performanceMode: 'high' });
  assert.match(lightTokens.variables['--mo-capsule-bg'], /^linear-gradient\(180deg,/);
  assert.match(lightTokens.variables['--mo-tab-inactive-bg'], /^linear-gradient\(180deg,/);
  assert.match(lightTokens.variables['--mo-frosted-bg'], /84%, #CBD5E1/);
  assert.match(lightTokens.variables['--comp-card-shadow'], /0 15px 30px -12px/);
  assert.match(lightTokens.variables['--comp-card-shadow'], /inset 0 -1px 0/);
});
