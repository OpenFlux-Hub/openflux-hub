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
  ALLOWED_STYLE_PRESETS,
  BASE_THEME_MANIFEST,
  exportThemeJson,
  importThemeJson,
  validateAndNormalizeTheme,
} from '../../src/theme/themeSchema.js';
import {
  BUILTIN_THEMES,
  DEFAULT_THEME_MANIFEST,
  getBuiltinThemeById,
} from '../../src/theme/defaultThemes.js';
import { applyThemeToDom, computeThemeTokens } from '../../src/theme/themeEngine.js';
import zhCN from '../../src/i18n/locales/zh-CN.js';
import enUS from '../../src/i18n/locales/en-US.js';
import jaJP from '../../src/i18n/locales/ja-JP.js';

const LiquidGlass3PrimitivesModule = await import(
  '../../src/components/ui/LiquidGlass3Primitives.jsx'
);
const {
  GlassEffectContainer,
  GlassButton,
  InsetCard,
  HairlineDivider,
  StatusVersionPill,
  LuminousMicroBadge,
  VisualChoiceTile,
} = LiquidGlass3PrimitivesModule;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');

function readSrc(relPath) {
  return fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');
}

function flattenKeys(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flattenKeys(v, p));
    } else {
      out[p] = v;
    }
  }
  return out;
}

test('LG3 Removal & Migration: liquid-glass-3 removed from schema/presets and migrates cleanly to liquid-glass-2', () => {
  assert.equal(ALLOWED_STYLE_PRESETS.includes('liquid-glass-3'), false);
  assert.ok(ALLOWED_STYLE_PRESETS.includes('liquid-glass-2'));
  assert.ok(ALLOWED_STYLE_PRESETS.includes('minimal-optics'));
  assert.equal(getBuiltinThemeById('liquid-glass-3-native'), null);
  assert.equal(
    BUILTIN_THEMES.some((t) => t.style?.preset === 'liquid-glass-3'),
    false
  );

  // Legacy saved/imported LG3 JSON migrates transparently to liquid-glass-2 without failing validation
  const legacyLg3 = {
    ...BASE_THEME_MANIFEST,
    meta: { ...BASE_THEME_MANIFEST.meta, id: 'legacy-lg3', name: 'Legacy LG3' },
    style: { ...BASE_THEME_MANIFEST.style, preset: 'liquid-glass-3' },
  };
  const migrated = validateAndNormalizeTheme(legacyLg3, DEFAULT_THEME_MANIFEST, { strict: true });
  assert.equal(migrated.valid, true);
  assert.equal(migrated.manifest.style.preset, 'liquid-glass-2');

  const roundTrip = importThemeJson(exportThemeJson(migrated.manifest));
  assert.equal(roundTrip.valid, true);
  assert.equal(roundTrip.manifest.style.preset, 'liquid-glass-2');
});

test('LG3 CSS & Overlay Cleanup: index.css drops liquidGlass3.css and overlay runs only for liquid-glass-2', () => {
  const indexCss = readSrc('index.css');
  assert.doesNotMatch(indexCss, /@import\s+["']\.\/styles\/liquidGlass3\.css["'];/);

  const overlaySrc = readSrc('components/LiquidGlassWebglOverlay.jsx');
  assert.match(overlaySrc, /stylePreset === 'liquid-glass-2'/);
  assert.match(overlaySrc, /prefers-reduced-transparency/);

  const appearanceSrc = readSrc('components/AppearanceHubModal.jsx');
  assert.doesNotMatch(appearanceSrc, /value:\s*['"]liquid-glass-3['"]/);
});

test('Primitives Compatibility: shared glass primitives remain exported cleanly for extensions', () => {
  const html = renderToStaticMarkup(
    React.createElement(
      GlassEffectContainer,
      null,
      React.createElement(GlassButton, null, 'OK'),
      React.createElement(InsetCard, null, 'Card'),
      React.createElement(HairlineDivider, null),
      React.createElement(StatusVersionPill, null, 'v1.2'),
      React.createElement(LuminousMicroBadge, null, 'Live'),
      React.createElement(VisualChoiceTile, { title: 'Choice' })
    )
  );
  assert.ok(html.includes('OK'));
  assert.ok(html.includes('Choice'));
});

test('i18n Parity: exact 3-locale key parity across zh-CN, en-US, and ja-JP', () => {
  const zhKeys = Object.keys(flattenKeys(zhCN)).sort();
  const enKeys = Object.keys(flattenKeys(enUS)).sort();
  const jaKeys = Object.keys(flattenKeys(jaJP)).sort();
  assert.deepEqual(enKeys, zhKeys);
  assert.deepEqual(jaKeys, zhKeys);
});

test('Regression Guard: Slider.jsx and VerticalTravelSlider.jsx remain untouched', () => {
  const sliderSrc = readSrc('components/ui/Slider.jsx');
  const verticalSrc = readSrc('components/VerticalTravelSlider.jsx');
  assert.doesNotMatch(sliderSrc, /lg3-/);
  assert.doesNotMatch(verticalSrc, /lg3-/);
});
