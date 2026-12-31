import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ALLOWED_GLASS_OVERLAY_MODES,
  THEME_SDK_VERSION,
  exportThemeJson,
  importThemeJson,
  safeDeepMergeTheme,
  sanitizeCssColor,
  sanitizeFontToken,
  sanitizeNumber,
  sanitizePlainText,
  stripPrototypePollution,
  validateAndNormalizeTheme,
} from '../../src/theme/themeSchema.js';
import { BUILTIN_THEMES, DEFAULT_THEME_ID, DEFAULT_THEME_MANIFEST, getBuiltinThemeById } from '../../src/theme/defaultThemes.js';
import {
  applyThemeToDom,
  computeAccessibleAccentText,
  computeThemeTokens,
  safeCssUrl,
} from '../../src/theme/themeEngine.js';
import {
  SAVED_THEMES_STORAGE_KEY,
  createSavedThemeEntry,
  deleteSavedTheme,
  duplicateSavedTheme,
  loadSavedThemes,
  overwriteSavedTheme,
  persistSavedThemes,
  renameSavedTheme,
  upsertSavedTheme,
} from '../../src/theme/savedThemeStorage.js';
import {
  DEFAULT_DYNAMIC_WALLPAPER_PARAMS,
  normalizeDynamicWallpaperParams,
} from '../../src/theme/dynamicWallpapers.js';
import {
  DEPRECATED_BUILTIN_WALLPAPER_IDS,
  DEFAULT_DARK_WALLPAPER_META,
  DEFAULT_WALLPAPER_META,
  MAX_WALLPAPER_BYTES,
  WALLPAPER_PRESETS,
  clampWallpaperBlur,
  clampWallpaperBrightness,
  normalizeWallpaperMeta,
  normalizeWallpaperSlots,
  validateWallpaperFile,
} from '../../src/theme/wallpaperStorage.js';
import { DYNAMIC_WALLPAPERS } from '../../src/theme/dynamicWallpapers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STARTER_THEME_PATH = path.resolve(__dirname, '../../src/theme/templates/starter-theme.af-theme.json');

test('THEME_SDK_VERSION and BUILTIN_THEMES are valid', () => {
  assert.equal(THEME_SDK_VERSION, '1.0.0');
  assert.equal(DEFAULT_THEME_ID, 'astraflux-default');
  assert.ok(BUILTIN_THEMES.length >= 4);
  for (const theme of BUILTIN_THEMES) {
    const res = validateAndNormalizeTheme(theme, DEFAULT_THEME_MANIFEST, { strict: true });
    assert.equal(res.valid, true, `Builtin theme ${theme.meta.id} should be valid`);
    assert.equal(res.errors.length, 0);
  }
});

test('starter-theme.af-theme.json imports cleanly and round-trips through exportThemeJson', () => {
  const rawJson = fs.readFileSync(STARTER_THEME_PATH, 'utf8');
  const imported = importThemeJson(rawJson);
  assert.equal(imported.valid, true);
  assert.deepEqual(imported.errors, []);
  assert.deepEqual(imported.warnings, []);
  assert.equal(imported.manifest.meta.id, 'studio-cobalt');
  assert.equal(imported.manifest.typography.titleFont, 'pangmen');
  assert.equal(imported.manifest.components.keycap.style, 'mechanical-bevel');
  assert.equal(imported.manifest.components.sidebar.activeIndicator, 'left-bar');

  const exportedJson = exportThemeJson(imported.manifest);
  const reimported = importThemeJson(exportedJson);
  assert.equal(reimported.valid, true);
  assert.deepEqual(reimported.manifest, imported.manifest);
});

test('themeSchema sanitizes CSS-injection payloads and blocks prototype pollution', () => {
  const maliciousPayloads = [
    '#fff; background: red',
    '#fff } body { display: none',
    'url(javascript:alert(1))',
    'expression(alert(1))',
    '</style><script>alert(1)</script>',
    '@import url("https://evil.example/x.css")',
    '#123456\\0027',
  ];

  for (const payload of maliciousPayloads) {
    const sanitized = sanitizeCssColor(payload, '#3C61F2');
    assert.equal(sanitized, '#3C61F2', `Payload should be rejected: ${payload}`);
  }

  assert.equal(sanitizeFontToken('noto-sans; } body{', 'noto-sans'), 'noto-sans');
  assert.equal(sanitizeFontToken('expression(1)', 'noto-sans'), 'noto-sans');
  assert.equal(sanitizeNumber('999', 0, 32, 18), 32);
  assert.equal(sanitizeNumber('not-a-number', 0, 32, 18), 18);
  assert.equal(sanitizePlainText('<script>bad</script>\u0007Name', 32, 'fallback'), 'scriptbad/scriptName');

  const pollutedInput = JSON.parse(
    `{
      "sdkVersion": "1.0.0",
      "__proto__": { "polluted": true },
      "constructor": { "prototype": { "hacked": true } },
      "meta": { "id": "safe-id", "name": "Safe Name" },
      "palette": {
        "light": {
          "accent": "url(javascript:alert(1))",
          "surfaceCanvas": "#fff; color: red"
        },
        "dark": {
          "accent": "expression(1)",
          "surfaceCanvas": "</style><script>"
        }
      },
      "typography": {
        "uiFont": "Comic Sans; } *"
      }
    }`
  );

  const stripped = stripPrototypePollution(pollutedInput);
  assert.equal(Object.prototype.hasOwnProperty.call(stripped, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(stripped, 'constructor'), false);
  assert.equal(({}).polluted, undefined);

  const result = importThemeJson(JSON.stringify(pollutedInput));
  assert.equal(result.valid, true);
  assert.ok(result.warnings.length >= 4);
  assert.equal(result.manifest.palette.light.accent, DEFAULT_THEME_MANIFEST.palette.light.accent);
  assert.equal(result.manifest.palette.light.surfaceCanvas, DEFAULT_THEME_MANIFEST.palette.light.surfaceCanvas);
  assert.equal(result.manifest.palette.dark.accent, DEFAULT_THEME_MANIFEST.palette.dark.accent);
  assert.equal(result.manifest.typography.uiFont, DEFAULT_THEME_MANIFEST.typography.uiFont);
});

test('importThemeJson rejects invalid JSON and unsupported sdkVersion major', () => {
  const badJson = importThemeJson('{invalid json');
  assert.equal(badJson.valid, false);
  assert.ok(badJson.errors.length > 0);

  const badVer = importThemeJson(
    JSON.stringify({
      sdkVersion: '2.0.0',
      meta: { id: 'future-theme', name: 'Future' },
    })
  );
  assert.equal(badVer.valid, false);
  assert.ok(badVer.errors.some((e) => e.includes('sdkVersion')));
});

test('safeDeepMergeTheme merges partial updates while preserving untouched tokens', () => {
  const merged = safeDeepMergeTheme(DEFAULT_THEME_MANIFEST, {
    typography: { titleFont: 'pangmen' },
    components: { keycap: { style: 'mechanical-bevel' } },
  });
  assert.equal(merged.typography.titleFont, 'pangmen');
  assert.equal(merged.typography.uiFont, DEFAULT_THEME_MANIFEST.typography.uiFont);
  assert.equal(merged.components.keycap.style, 'mechanical-bevel');
  assert.equal(merged.components.button.variant, DEFAULT_THEME_MANIFEST.components.button.variant);
});

test('computeThemeTokens resolves Light vs Dark palettes and High vs Concise performance mode', () => {
  const wallpaper = {
    id: 'af-logo-silver-crystal',
    name: 'Silver Crystal',
    objectUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
    blurPx: 20,
    brightnessPct: 80,
  };

  const lightHigh = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
    wallpaper,
    isTransitioning: true,
  });

  assert.equal(lightHigh.attributes['data-theme'], 'light');
  assert.equal(lightHigh.attributes['data-performance-mode'], 'high');
  assert.equal(lightHigh.attributes['data-theme-transitioning'], 'true');
  assert.equal(lightHigh.attributes['data-wallpaper-active'], 'true');
  assert.equal(lightHigh.variables['--surface-canvas'], DEFAULT_THEME_MANIFEST.palette.light.surfaceCanvas);
  assert.equal(lightHigh.variables['--glass-blur'], '0px');
  assert.equal(lightHigh.variables['--wallpaper-blur'], '20px');
  assert.equal(lightHigh.variables['--wallpaper-brightness'], '0.8');
  assert.equal(lightHigh.variables['--motion-duration-page'], '440ms');
  assert.equal(lightHigh.variables['--motion-distance-page'], '24px');

  const darkConcise = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'dark',
    performanceMode: 'concise',
    wallpaper,
    isTransitioning: true,
  });

  assert.equal(darkConcise.attributes['data-theme'], 'dark');
  assert.equal(darkConcise.attributes['data-performance-mode'], 'concise');
  assert.equal(darkConcise.attributes['data-theme-transitioning'], 'false');
  assert.equal(darkConcise.variables['--surface-canvas'], DEFAULT_THEME_MANIFEST.palette.dark.surfaceCanvas);
  assert.equal(darkConcise.variables['--text-primary'], '#FFFFFF');
  assert.equal(darkConcise.variables['--glass-blur'], '0px');
  assert.equal(darkConcise.variables['--glass-alpha'], '1');
  assert.equal(darkConcise.variables['--glass-backdrop'], 'none');
  assert.equal(darkConcise.variables['--wallpaper-blur'], '0px');
  assert.equal(darkConcise.variables['--window-background-alpha'], '1');
  assert.equal(darkConcise.variables['--motion-duration-press'], '0ms');
  assert.equal(darkConcise.variables['--motion-duration-page'], '0ms');
  assert.equal(darkConcise.variables['--motion-distance-page'], '0px');
  assert.equal(darkConcise.variables['--comp-card-bg'], DEFAULT_THEME_MANIFEST.palette.dark.surfaceCard);
});

test('applyThemeToDom safely handles Node without document and updates mock documentElement', () => {
  const noDom = applyThemeToDom(DEFAULT_THEME_MANIFEST, { resolvedColorMode: 'dark' }, null);
  assert.equal(noDom.attributes['data-theme'], 'dark');

  const attrs = new Map();
  const styles = new Map();
  const classes = new Set();
  const mockDoc = {
    documentElement: {
      setAttribute(k, v) {
        attrs.set(k, v);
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
          styles.set(k, v);
        },
      },
    },
  };

  applyThemeToDom(DEFAULT_THEME_MANIFEST, { resolvedColorMode: 'dark', performanceMode: 'concise' }, mockDoc);
  assert.equal(attrs.get('data-theme'), 'dark');
  assert.equal(attrs.get('data-performance-mode'), 'concise');
  assert.equal(classes.has('dark'), true);
  assert.equal(mockDoc.documentElement.style.colorScheme, 'dark');
  assert.equal(styles.get('--glass-blur'), '0px');
});

test('wallpaperStorage presets, clamping, metadata normalization, and file validation', () => {
  assert.equal(WALLPAPER_PRESETS.length, 24);
  assert.equal(DYNAMIC_WALLPAPERS.length, 23);
  assert.equal(WALLPAPER_PRESETS[0].id, 'default');
  assert.ok(BUILTIN_THEMES.some((t) => t.meta.id === 'rog-20th-anniversary'), 'Missing ROG 20th Anniversary built-in theme');
  const rogWp = DYNAMIC_WALLPAPERS.find((w) => w.id === 'af-svg-rog-20th');
  assert.ok(rogWp && rogWp.engine === 'svg' && typeof rogWp.svgBuilder === 'function', 'Missing ROG 20th SVG wallpaper preset');
  const rogSvg = rogWp.svgBuilder('test-rog20');
  assert.ok(rogSvg.includes('<svg') && rogSvg.includes('ANNIVERSARY') && rogSvg.includes('#DFB96A'), 'ROG 20th SVG wallpaper markup invalid');
  for (const dyn of DYNAMIC_WALLPAPERS) {
    assert.ok(WALLPAPER_PRESETS.some((p) => p.id === dyn.id), `Missing dynamic wallpaper ${dyn.id}`);
  }
  for (const oldId of DEPRECATED_BUILTIN_WALLPAPER_IDS) {
    assert.equal(WALLPAPER_PRESETS.some((p) => p.id === oldId), false, `Deprecated wallpaper ${oldId} must be removed`);
  }
  assert.equal(clampWallpaperBlur(-5), 0);
  assert.equal(clampWallpaperBlur(99), 32);
  assert.equal(clampWallpaperBrightness(10), 30);
  assert.equal(clampWallpaperBrightness(200), 150);

  const meta = normalizeWallpaperMeta({ id: 'af-svg-frost-liquid', blurPx: 45, brightnessPct: 10 });
  assert.equal(meta.id, 'af-svg-frost-liquid');
  assert.equal(meta.isDefault, false);
  assert.equal(meta.blurPx, 32);
  assert.equal(meta.brightnessPct, 30);

  const legacyMeta = normalizeWallpaperMeta({ id: 'mesh-studio', blurPx: 8, brightnessPct: 90 });
  assert.equal(legacyMeta.id, 'af-ripple-aurora-mist');
  assert.equal(legacyMeta.isDefault, true);

  assert.equal(validateWallpaperFile({ name: 'bg.png', type: 'image/png', size: 1024 }).valid, true);
  assert.equal(validateWallpaperFile({ name: 'clipboard', type: 'image/webp', size: 512 }).valid, true);
  assert.equal(validateWallpaperFile({ name: 'bad.exe', type: 'application/octet-stream', size: 100 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'malware.exe', type: 'image/png', size: 1024 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'xss.svg', type: 'image/png', size: 1024 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'page.html', type: 'image/webp', size: 1024 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'bad.png', type: 'image/svg+xml', size: 1024 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'empty.png', type: 'image/png', size: 0 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'neg.png', type: 'image/png', size: -10 }).valid, false);
  assert.equal(validateWallpaperFile({ name: 'nan.png', type: 'image/png', size: Number.NaN }).valid, false);
  assert.equal(
    validateWallpaperFile({ name: 'huge.png', type: 'image/png', size: MAX_WALLPAPER_BYTES + 1 }).valid,
    false
  );
});

test('themeSchema validates sdkVersion strictly, accepts 1.0 alpha, guards sanitizeNumber, and warns on unknown fonts', () => {
  const injectedVer = importThemeJson(
    JSON.stringify({
      sdkVersion: '1.0.0; alert(1)',
      meta: { id: 'tricky-ver', name: 'TrickyVer' },
    })
  );
  assert.equal(injectedVer.valid, false);
  assert.ok(injectedVer.errors.some((e) => e.includes('sdkVersion')));

  const evilVer = importThemeJson(
    JSON.stringify({
      sdkVersion: '1.evil',
      meta: { id: 'evil-ver', name: 'EvilVer' },
    })
  );
  assert.equal(evilVer.valid, false);

  const validPatchVer = importThemeJson(
    JSON.stringify({
      sdkVersion: '1.2.3',
      meta: { id: 'patch-ver', name: 'PatchVer' },
    })
  );
  assert.equal(validPatchVer.valid, true);

  assert.equal(sanitizeCssColor('rgba(255, 255, 255, 1.0)', null), 'rgba(255, 255, 255, 1.0)');
  assert.equal(sanitizeCssColor('hsla(120, 50%, 50%, 1.0)', null), 'hsla(120, 50%, 50%, 1.0)');
  assert.equal(sanitizeCssColor('rgba(0, 0, 0, .5)', null), 'rgba(0, 0, 0, .5)');
  assert.equal(sanitizeCssColor('rgba(0, 0, 0, 1.5)', null), null);

  assert.equal(sanitizeNumber(true, 0, 32, 18), 18);
  assert.equal(sanitizeNumber(false, 0, 32, 18), 18);
  assert.equal(sanitizeNumber('   ', 0, 32, 18), 18);
  assert.equal(sanitizeNumber([], 0, 32, 18), 18);
  assert.equal(sanitizeNumber({}, 0, 32, 18), 18);

  const fontWarnings = [];
  assert.equal(sanitizeFontToken('Arial', 'noto-sans', (m) => fontWarnings.push(m)), 'noto-sans');
  assert.equal(fontWarnings.length, 1);

  const unknownFontImport = importThemeJson(
    JSON.stringify({
      sdkVersion: '1.0.0',
      meta: { id: 'arial-test', name: 'Arial Test' },
      typography: { uiFont: 'Arial' },
    })
  );
  assert.equal(unknownFontImport.valid, true);
  assert.equal(unknownFontImport.manifest.typography.uiFont, 'noto-sans');
  assert.ok(unknownFontImport.warnings.some((w) => w.includes('typography.uiFont') && w.includes('Arial')));
});

test('safeCssUrl prevents backslash-quote breakout and control char injection', () => {
  const breakout = 'data:image/png;base64,AAA\\");background:red;//';
  const cssVal = safeCssUrl(breakout);
  assert.ok(cssVal.startsWith('url("') && cssVal.endsWith('")'));
  // Backslash must be escaped before quote so the inner quote remains escaped (\\\")
  assert.equal(cssVal, 'url("data:image/png;base64,AAA\\\\\\");background:red;//")');

  assert.equal(safeCssUrl('data:image/png;base64,AAA\nbackground:red'), 'none');
  assert.equal(safeCssUrl('data:image/png;base64,AAA\n'), 'none');
  assert.equal(safeCssUrl('data:image/png;base64,AAA\r'), 'none');
  assert.equal(safeCssUrl('data:image/png;base64,AAA\0'), 'none');
  assert.equal(safeCssUrl('https://evil.example/bg.png'), 'none');
  assert.equal(safeCssUrl('javascript:alert(1)'), 'none');
  assert.equal(safeCssUrl('blob:file:///1234-5678'), 'url("blob:file:///1234-5678")');
});

test('computeThemeTokens emits 1:1 SDK slider, badge, modal, motion tokens and matches THEME_SDK_SPEC.md', () => {
  const graphitePro = getBuiltinThemeById('graphite-pro');
  const highTokens = computeThemeTokens(graphitePro, {
    resolvedColorMode: 'dark',
    performanceMode: 'high',
  });

  assert.equal(highTokens.attributes['data-slider-thumb'], 'pill');
  assert.equal(highTokens.variables['--comp-slider-thumb-width'], '18px');
  assert.equal(highTokens.variables['--comp-slider-thumb-height'], '12px');
  assert.equal(highTokens.variables['--comp-slider-thumb-radius'], '9999px');
  assert.equal(highTokens.attributes['data-badge-style'], 'solid');
  assert.equal(highTokens.attributes['data-modal-backdrop'], 'dim');
  assert.equal(highTokens.variables['--comp-modal-backdrop-filter'], 'none');
  assert.equal(highTokens.attributes['data-motion-enabled'], 'true');
  assert.equal(highTokens.attributes['data-motion-entrance'], 'false');
  assert.equal(highTokens.attributes['data-motion-press'], 'true');
  assert.equal(highTokens.attributes['data-motion-sidebar-slide'], 'true');
  assert.equal(highTokens.attributes['data-motion-hover-lift'], 'false');

  const defaultHigh = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
  });
  assert.equal(defaultHigh.attributes['data-slider-thumb'], 'circle');
  assert.equal(defaultHigh.variables['--comp-slider-thumb-width'], '14px');
  assert.equal(defaultHigh.variables['--comp-slider-thumb-height'], '14px');
  assert.equal(defaultHigh.attributes['data-badge-style'], 'soft');
  assert.equal(defaultHigh.attributes['data-modal-backdrop'], 'blur');
  assert.notEqual(defaultHigh.variables['--comp-modal-backdrop-filter'], 'none');

  const defaultConcise = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'light',
    performanceMode: 'concise',
  });
  assert.equal(defaultConcise.variables['--comp-modal-backdrop-filter'], 'none');
  assert.equal(defaultConcise.attributes['data-motion-enabled'], 'false');

  const specPath = path.resolve(__dirname, '../../../docs/theme-sdk/THEME_SDK_SPEC.md');
  const specText = fs.readFileSync(specPath, 'utf8');
  for (const attr of Object.keys(defaultHigh.attributes)) {
    assert.equal(specText.includes(`\`${attr}\``), true, `THEME_SDK_SPEC.md missing attribute ${attr}`);
  }
  for (const cssVar of Object.keys(defaultHigh.variables)) {
    assert.equal(specText.includes(`\`${cssVar}\``), true, `THEME_SDK_SPEC.md missing CSS var ${cssVar}`);
  }
});

test('computeAccessibleAccentText guarantees high-contrast foreground for light and dark accents', () => {
  assert.equal(computeAccessibleAccentText('#FACC15'), '#111827');
  assert.equal(computeAccessibleAccentText('#FFFFFF'), '#111827');
  assert.equal(computeAccessibleAccentText('rgb(250, 204, 21)'), '#111827');
  assert.equal(computeAccessibleAccentText('hsl(48, 96%, 53%)'), '#111827');
  assert.equal(computeAccessibleAccentText('#3C61F2'), '#FFFFFF');
  assert.equal(computeAccessibleAccentText('#111827'), '#FFFFFF');
});

test('typography.textContrast validates, falls back to enhanced, persists, and emits contrast tokens', () => {
  const legacy = {
    ...DEFAULT_THEME_MANIFEST,
    typography: {
      uiFont: 'noto-sans',
      titleFont: 'noto-sans',
      monoFont: 'jetbrains-mono',
      baseSizeScale: 1.0,
    },
  };
  const normLegacy = validateAndNormalizeTheme(legacy, DEFAULT_THEME_MANIFEST);
  assert.equal(normLegacy.valid, true);
  assert.equal(normLegacy.warnings.length, 0);
  assert.equal(normLegacy.manifest.typography.textContrast, 'enhanced');

  const invalidContrast = {
    ...DEFAULT_THEME_MANIFEST,
    typography: { ...DEFAULT_THEME_MANIFEST.typography, textContrast: 'ultra-bogus' },
  };
  const normInvalid = validateAndNormalizeTheme(invalidContrast, DEFAULT_THEME_MANIFEST);
  assert.equal(normInvalid.manifest.typography.textContrast, 'enhanced');
  assert.ok(normInvalid.warnings.some((w) => w.includes('typography.textContrast')));

  const highManifest = {
    ...DEFAULT_THEME_MANIFEST,
    typography: { ...DEFAULT_THEME_MANIFEST.typography, textContrast: 'high' },
  };
  const exported = exportThemeJson(highManifest);
  const reimported = importThemeJson(exported);
  assert.equal(reimported.valid, true);
  assert.equal(reimported.manifest.typography.textContrast, 'high');

  const lightStd = computeThemeTokens(
    { ...DEFAULT_THEME_MANIFEST, typography: { ...DEFAULT_THEME_MANIFEST.typography, textContrast: 'standard' } },
    { resolvedColorMode: 'light' }
  );
  const lightEnh = computeThemeTokens(highManifest, { resolvedColorMode: 'light' });
  const darkHigh = computeThemeTokens(highManifest, { resolvedColorMode: 'dark' });
  assert.equal(lightStd.variables['--text-primary'], '#0F172A');
  assert.equal(lightEnh.variables['--text-primary'], '#020617');
  assert.equal(darkHigh.variables['--text-primary'], '#FFFFFF');
  assert.equal(darkHigh.variables['--text-secondary'], '#F1F5F9');

  const fakeProps = new Map();
  const fakeAttrs = new Map();
  const fakeDoc = {
    documentElement: {
      dataset: {},
      style: { colorScheme: '', setProperty: (k, v) => fakeProps.set(k, v) },
      setAttribute: (k, v) => fakeAttrs.set(k, v),
      classList: { add() {}, remove() {} },
    },
  };
  applyThemeToDom(highManifest, { resolvedColorMode: 'light' }, fakeDoc);
  assert.equal(fakeDoc.documentElement.dataset.textContrast, 'high');
  assert.equal(fakeProps.get('--text-primary'), '#020617');
});

test('surfaces.glassOptics (balanced/crystal) and Apple concentric radii emit expected tokens', () => {
  const normMissing = validateAndNormalizeTheme({ ...DEFAULT_THEME_MANIFEST }, DEFAULT_THEME_MANIFEST);
  assert.equal(normMissing.valid, true);
  assert.equal(normMissing.warnings.length, 0);
  assert.equal(normMissing.manifest.surfaces.glassOptics, 'balanced');

  const appleBalancedManifest = {
    ...DEFAULT_THEME_MANIFEST,
    style: { ...DEFAULT_THEME_MANIFEST.style, preset: 'apple-glass', glassBlur: 20, glassOpacity: 0.66 },
    surfaces: { glassOptics: 'balanced' },
  };
  const crystalManifest = {
    ...appleBalancedManifest,
    surfaces: { glassOptics: 'crystal' },
  };
  const balancedTokens = computeThemeTokens(appleBalancedManifest, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
  });
  const crystalTokens = computeThemeTokens(crystalManifest, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
  });

  assert.equal(balancedTokens.variables['--radius-panel'], '22px');
  assert.equal(balancedTokens.variables['--radius-card'], '18px');
  assert.equal(balancedTokens.variables['--radius-control'], '12px');
  assert.match(balancedTokens.variables['--glass-backdrop'], /saturate\(200%\)/);
  assert.match(crystalTokens.variables['--glass-backdrop'], /saturate\(225%\)/);
  assert.ok(Number(crystalTokens.variables['--glass-alpha']) < Number(balancedTokens.variables['--glass-alpha']));

  const fakeProps = new Map();
  const fakeDoc = {
    documentElement: {
      dataset: {},
      style: { colorScheme: '', setProperty: (k, v) => fakeProps.set(k, v) },
      setAttribute() {},
      classList: { add() {}, remove() {} },
    },
  };
  applyThemeToDom(crystalManifest, { resolvedColorMode: 'light', performanceMode: 'high' }, fakeDoc);
  assert.equal(fakeDoc.documentElement.dataset.glassOptics, 'crystal');
  assert.equal(fakeProps.get('--radius-modal'), '28px');
});

test('radius presets (sharp / apple / pill) propagate full semantic matrix without circular card clipping', () => {
  const px = (v) => Number.parseInt(String(v), 10);

  // 1. Apple (default)
  const appleTokens = computeThemeTokens(
    { ...DEFAULT_THEME_MANIFEST, style: { ...DEFAULT_THEME_MANIFEST.style, radiusScale: 'apple' } },
    { resolvedColorMode: 'light', performanceMode: 'high' }
  );
  assert.equal(appleTokens.attributes['data-radius-preset'], 'apple');
  assert.equal(appleTokens.variables['--radius-modal'], '28px');
  assert.equal(appleTokens.variables['--radius-panel'], '22px');
  assert.equal(appleTokens.variables['--radius-card'], '18px');
  assert.equal(appleTokens.variables['--radius-subcard'], '16px');
  assert.equal(appleTokens.variables['--radius-control'], '12px');
  assert.equal(appleTokens.variables['--radius-control-inner'], '8px');
  assert.equal(appleTokens.variables['--radius-btn'], '12px');
  assert.equal(appleTokens.variables['--radius-input'], '12px');
  assert.equal(appleTokens.variables['--radius-keycap'], '10px');

  // 2. Sharp
  const sharpManifest = {
    ...DEFAULT_THEME_MANIFEST,
    style: { ...DEFAULT_THEME_MANIFEST.style, radiusScale: 'sharp' },
  };
  const sharpTokens = computeThemeTokens(sharpManifest, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
  });
  assert.equal(sharpTokens.attributes['data-radius-preset'], 'sharp');
  assert.ok(px(sharpTokens.variables['--radius-modal']) <= 10, 'sharp modal radius must be <= 10px');
  assert.ok(px(sharpTokens.variables['--radius-card']) <= 8, 'sharp card radius must be <= 8px');
  assert.equal(sharpTokens.variables['--radius-modal'], '8px');
  assert.equal(sharpTokens.variables['--radius-panel'], '6px');
  assert.equal(sharpTokens.variables['--radius-card'], '6px');
  assert.equal(sharpTokens.variables['--radius-subcard'], '4px');
  assert.equal(sharpTokens.variables['--radius-control'], '4px');
  assert.equal(sharpTokens.variables['--radius-control-inner'], '3px');
  assert.equal(sharpTokens.variables['--radius-btn'], '6px');
  assert.equal(sharpTokens.variables['--radius-input'], '6px');
  assert.equal(sharpTokens.variables['--radius-keycap'], '4px');

  // 3. Pill (never clips rectangular cards/controls into circles)
  const pillManifest = {
    ...DEFAULT_THEME_MANIFEST,
    style: { ...DEFAULT_THEME_MANIFEST.style, radiusScale: 'pill' },
  };
  const pillTokens = computeThemeTokens(pillManifest, {
    resolvedColorMode: 'dark',
    performanceMode: 'high',
  });
  assert.equal(pillTokens.attributes['data-radius-preset'], 'pill');
  assert.ok(px(pillTokens.variables['--radius-card']) <= 28, 'pill card radius must be <= 28px (never 999px)');
  assert.ok(px(pillTokens.variables['--radius-control']) <= 20, 'pill control radius must be <= 20px (never 9999px)');
  assert.equal(pillTokens.variables['--radius-modal'], '32px');
  assert.equal(pillTokens.variables['--radius-panel'], '26px');
  assert.equal(pillTokens.variables['--radius-card'], '24px');
  assert.equal(pillTokens.variables['--radius-subcard'], '20px');
  assert.equal(pillTokens.variables['--radius-control'], '16px');
  assert.equal(pillTokens.variables['--radius-control-inner'], '12px');
  assert.equal(pillTokens.variables['--radius-btn'], '999px');
  assert.equal(pillTokens.variables['--radius-input'], '999px');
  assert.equal(pillTokens.variables['--radius-keycap'], '14px');
  assert.equal(pillTokens.variables['--comp-btn-radius'], '999px');
  assert.equal(pillTokens.variables['--comp-input-radius'], '999px');
  assert.equal(pillTokens.variables['--comp-modal-radius'], '32px');

  // 4. applyThemeToDom propagates dataset.radiusPreset and CSS custom properties
  const fakeProps = new Map();
  const fakeAttrs = new Map();
  const fakeDoc = {
    documentElement: {
      dataset: {},
      style: { colorScheme: '', setProperty: (k, v) => fakeProps.set(k, v) },
      setAttribute: (k, v) => fakeAttrs.set(k, v),
      classList: { add() {}, remove() {} },
    },
  };
  applyThemeToDom(sharpManifest, { resolvedColorMode: 'light', performanceMode: 'high' }, fakeDoc);
  assert.equal(fakeDoc.documentElement.dataset.radiusPreset, 'sharp');
  assert.equal(fakeAttrs.get('data-radius-preset'), 'sharp');
  assert.equal(fakeProps.get('--radius-modal'), '8px');
  assert.equal(fakeProps.get('--radius-btn'), '6px');

  applyThemeToDom(pillManifest, { resolvedColorMode: 'dark', performanceMode: 'high' }, fakeDoc);
  assert.equal(fakeDoc.documentElement.dataset.radiusPreset, 'pill');
  assert.equal(fakeProps.get('--radius-modal'), '32px');
  assert.equal(fakeProps.get('--radius-card'), '24px');
  assert.equal(fakeProps.get('--radius-btn'), '999px');
});

test('savedThemeStorage preserves full theme/component/optics/contrast/radius/wallpaper and supports CRUD + corrupted storage fallback', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  // Corrupted & non-array storage gracefully falls back to []
  store.set(SAVED_THEMES_STORAGE_KEY, '{not valid json!!!');
  assert.deepEqual(loadSavedThemes(mockStorage), []);
  store.set(SAVED_THEMES_STORAGE_KEY, JSON.stringify({ nope: true }));
  assert.deepEqual(loadSavedThemes(mockStorage), []);
  assert.deepEqual(loadSavedThemes(null), []);

  const customSource = {
    ...DEFAULT_THEME_MANIFEST,
    colorMode: 'dark',
    typography: {
      ...DEFAULT_THEME_MANIFEST.typography,
      uiFont: 'smiley-sans',
      textContrast: 'high',
    },
    style: {
      ...DEFAULT_THEME_MANIFEST.style,
      radiusScale: 'sharp',
      glassBlur: 16,
    },
    surfaces: {
      glassOptics: 'crystal',
    },
    components: {
      ...DEFAULT_THEME_MANIFEST.components,
      button: { variant: 'outline', radiusMode: 'pill' },
      card: { elevation: 'bordered', borderStyle: 'solid' },
      sidebar: { activeIndicator: 'left-bar', density: 'compact' },
      switch: { trackStyle: 'square-toggle' },
      slider: { thumbStyle: 'pill' },
      badge: { variant: 'solid' },
      modal: { backdropStyle: 'dim' },
      tabs: { variant: 'underline' },
      keycap: { style: 'mechanical-bevel' },
    },
    switchSvgStyle: 'cad',
    switchDotGrid: false,
    switchMagneticLines: false,
  };

  const entry = createSavedThemeEntry({
    name: '电竞暗黑晶透',
    description: '高对比 + CAD 轴体 + 利落圆角',
    theme: customSource,
    wallpaperId: 'af-logo-silver-crystal',
  });

  // Verify ID format & full field preservation
  assert.match(entry.id, /^custom-[a-z0-9]+-[a-z0-9]+$/);
  assert.equal(entry.name, '电竞暗黑晶透');
  assert.equal(entry.wallpaperId, 'af-logo-silver-crystal');
  assert.equal(entry.theme.meta.id, entry.id);
  assert.equal(entry.theme.meta.name, '电竞暗黑晶透');
  assert.equal(entry.theme.typography.textContrast, 'high');
  assert.equal(entry.theme.style.radiusScale, 'sharp');
  assert.equal(entry.theme.surfaces.glassOptics, 'crystal');
  assert.equal(entry.theme.components.button.variant, 'outline');
  assert.equal(entry.theme.components.button.radiusMode, 'pill');
  assert.equal(entry.theme.components.keycap.style, 'mechanical-bevel');
  assert.equal(entry.theme.switchSvgStyle, 'cad');
  assert.equal(entry.theme.switchDotGrid, false);
  assert.equal(entry.theme.switchMagneticLines, false);

  // Verify deep clone isolation (mutating source does not affect entry)
  customSource.components.button.variant = 'solid';
  assert.equal(entry.theme.components.button.variant, 'outline');

  // Persist & reload roundtrip
  let list = upsertSavedTheme([], entry);
  assert.equal(persistSavedThemes(list, mockStorage), true);
  const reloaded = loadSavedThemes(mockStorage);
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].id, entry.id);
  assert.equal(reloaded[0].wallpaperId, 'af-logo-silver-crystal');
  assert.equal(reloaded[0].theme.surfaces.glassOptics, 'crystal');
  assert.equal(reloaded[0].theme.style.radiusScale, 'sharp');
  assert.equal(reloaded[0].theme.components.button.variant, 'outline');

  // Rename
  list = renameSavedTheme(reloaded, entry.id, '我的主力配置');
  assert.equal(list[0].name, '我的主力配置');
  assert.equal(list[0].theme.meta.name, '我的主力配置');

  // Overwrite
  const updatedTheme = {
    ...list[0].theme,
    style: { ...list[0].theme.style, radiusScale: 'pill' },
    switchSvgStyle: 'glacier',
  };
  list = overwriteSavedTheme(list, entry.id, {
    theme: updatedTheme,
    wallpaperId: 'af-logo-aurora-silk',
  });
  assert.equal(list[0].theme.style.radiusScale, 'pill');
  assert.equal(list[0].theme.switchSvgStyle, 'glacier');
  assert.equal(list[0].wallpaperId, 'af-logo-aurora-silk');

  // Duplicate
  list = duplicateSavedTheme(list, entry.id, 'Copy');
  assert.equal(list.length, 2);
  assert.notEqual(list[0].id, list[1].id);
  assert.equal(list[1].name, '我的主力配置 (Copy)');
  assert.equal(list[1].wallpaperId, 'af-logo-aurora-silk');
  assert.equal(list[1].theme.style.radiusScale, 'pill');

  // Delete
  list = deleteSavedTheme(list, entry.id);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, '我的主力配置 (Copy)');
});

test('applyThemeToDom emits all 14 comp* dataset hooks and matching --comp-* CSS variables', () => {
  const customCompManifest = {
    ...DEFAULT_THEME_MANIFEST,
    components: {
      button: { variant: 'outline', radiusMode: 'sharp' },
      card: { elevation: 'flat', borderStyle: 'none' },
      panel: { variant: 'solid' },
      sidebar: { activeIndicator: 'left-bar', density: 'compact' },
      input: { variant: 'outlined' },
      switch: { trackStyle: 'square-toggle' },
      slider: { thumbStyle: 'pill' },
      badge: { variant: 'solid' },
      modal: { backdropStyle: 'dim' },
      tabs: { variant: 'underline' },
      keycap: { style: 'mechanical-bevel' },
    },
  };

  const fakeProps = new Map();
  const fakeDoc = {
    documentElement: {
      dataset: {},
      style: { colorScheme: '', setProperty: (k, v) => fakeProps.set(k, v) },
      setAttribute() {},
      classList: { add() {}, remove() {} },
    },
  };

  applyThemeToDom(customCompManifest, { resolvedColorMode: 'light', performanceMode: 'high' }, fakeDoc);
  const ds = fakeDoc.documentElement.dataset;

  assert.equal(ds.compButtonVariant, 'outline');
  assert.equal(ds.compButtonRadius, 'sharp');
  assert.equal(ds.compCardVariant, 'flat');
  assert.equal(ds.compCardBorder, 'none');
  assert.equal(ds.compPanelVariant, 'solid');
  assert.equal(ds.compSidebarActive, 'left-bar');
  assert.equal(ds.compSidebarDensity, 'compact');
  assert.equal(ds.compInputVariant, 'outlined');
  assert.equal(ds.compTabsVariant, 'underline');
  assert.equal(ds.compSwitchVariant, 'square-toggle');
  assert.equal(ds.compKeycapVariant, 'mechanical-bevel');
  assert.equal(ds.compSliderThumb, 'pill');
  assert.equal(ds.compBadgeVariant, 'solid');
  assert.equal(ds.compModalBackdrop, 'dim');

  assert.equal(fakeProps.get('--comp-btn-radius'), '6px');
  assert.equal(fakeProps.get('--comp-btn-bg'), 'transparent');
  assert.equal(fakeProps.get('--comp-card-border'), '0px solid transparent');
  assert.equal(fakeProps.get('--comp-card-shadow'), 'none');
  assert.equal(fakeProps.get('--comp-input-bg'), 'transparent');
  assert.equal(fakeProps.get('--comp-switch-radius'), '6px');
  assert.equal(fakeProps.get('--comp-modal-backdrop-filter'), 'none');
});

test('liquid-glass-2 preset emits 2.0 optical tokens, glass-aware surfaces, and degrades cleanly in concise mode', () => {
  const lg2Manifest = {
    ...DEFAULT_THEME_MANIFEST,
    style: {
      ...DEFAULT_THEME_MANIFEST.style,
      preset: 'liquid-glass-2',
      glassBlur: 16,
    },
  };

  const validated = validateAndNormalizeTheme(lg2Manifest);
  assert.equal(validated.manifest.style.preset, 'liquid-glass-2');

  const highTokens = computeThemeTokens(lg2Manifest, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
  });
  assert.equal(highTokens.attributes['data-theme-style'], 'liquid-glass-2');
  assert.match(highTokens.variables['--glass-backdrop'], /blur\(16px\)/);
  assert.equal(highTokens.variables['--glass-blur'], '16px');
  assert.equal(highTokens.variables['--glass-capsule-blur'], '12px');
  assert.match(highTokens.variables['--glass-backdrop'], /saturate\(185%\)/);
  assert.match(highTokens.variables['--glass-backdrop'], /brightness\(1\.04\)/);
  assert.match(highTokens.variables['--surface-card'], /color-mix\(/);
  assert.equal(highTokens.variables['--surface-solid-secondary'], DEFAULT_THEME_MANIFEST.palette.light.surfaceCard);
  assert.equal(highTokens.variables['--motion-duration-page'], '440ms');

  const conciseTokens = computeThemeTokens(lg2Manifest, {
    resolvedColorMode: 'light',
    performanceMode: 'concise',
  });
  assert.equal(conciseTokens.variables['--glass-blur'], '0px');
  assert.equal(conciseTokens.variables['--glass-backdrop'], 'none');
  assert.equal(conciseTokens.variables['--surface-card'], DEFAULT_THEME_MANIFEST.palette.light.surfaceCard);
});

test('dynamic wallpaper params normalize safely and persist through normalizeWallpaperMeta', () => {
  const defaults = normalizeDynamicWallpaperParams(null);
  assert.deepEqual(defaults, DEFAULT_DYNAMIC_WALLPAPER_PARAMS);

  const clamped = normalizeDynamicWallpaperParams({
    refract: 99,
    dispersion: -5,
    speed: '2.5',
    parallax: NaN,
    logoSize: 0.2,
    wordmark: true,
    paused: 1,
  });
  assert.equal(clamped.refract, 2.5);
  assert.equal(clamped.dispersion, 0);
  assert.equal(clamped.speed, 2.5);
  assert.equal(clamped.parallax, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.parallax);
  assert.equal(clamped.logoSize, 0.5);
  assert.equal(clamped.wordmark, true);
  assert.equal(clamped.paused, true);

  const meta = normalizeWallpaperMeta({
    id: 'af-logo-silver-crystal',
    blurPx: 8,
    brightnessPct: 95,
    dynamicParams: { refract: 1.4, wordmark: false, paused: true },
  });
  assert.equal(meta.dynamicParams.refract, 1.4);
  assert.equal(meta.dynamicParams.wordmark, false);
  assert.equal(meta.dynamicParams.paused, true);
  assert.equal(meta.dynamicParams.logoSize, DEFAULT_DYNAMIC_WALLPAPER_PARAMS.logoSize);
});

test('dual-mode wallpaper slots provide distinct Light/Dark defaults and migrate legacy storage cleanly', () => {
  const defaults = normalizeWallpaperSlots(null, null);
  assert.equal(defaults.light.id, DEFAULT_WALLPAPER_META.id);
  assert.equal(defaults.dark.id, DEFAULT_DARK_WALLPAPER_META.id);
  assert.equal(defaults.light.id, 'af-ripple-aurora-mist');
  assert.equal(defaults.dark.id, 'af-ripple-obsidian-flux');

  // Legacy custom wallpaper migrates to both slots
  const customMigrated = normalizeWallpaperSlots(null, { id: 'custom-123', name: 'My Photo', blurPx: 6, brightnessPct: 92 });
  assert.equal(customMigrated.light.id, 'custom-123');
  assert.equal(customMigrated.dark.id, 'custom-123');

  // Explicit dual slots preserve independent light and dark configurations
  const customDual = normalizeWallpaperSlots({
    light: { id: 'af-ripple-glacier-silver', blurPx: 4, brightnessPct: 98 },
    dark: { id: 'af-ripple-cyber-8k', blurPx: 10, brightnessPct: 88 },
  });
  assert.equal(customDual.light.id, 'af-ripple-glacier-silver');
  assert.equal(customDual.light.blurPx, 4);
  assert.equal(customDual.dark.id, 'af-ripple-cyber-8k');
  assert.equal(customDual.dark.blurPx, 10);
});

test('surfaces.glassOverlayMode normalizes safely and writes data-glass-overlay to DOM root', () => {
  assert.deepEqual(ALLOWED_GLASS_OVERLAY_MODES, ['liquid', 'translucent', 'frosted']);
  assert.equal(DEFAULT_THEME_MANIFEST.surfaces.glassOverlayMode, 'liquid');

  // Legacy manifest missing surfaces.glassOverlayMode upgrades silently with zero errors/warnings
  const legacyManifest = structuredClone(DEFAULT_THEME_MANIFEST);
  delete legacyManifest.surfaces.glassOverlayMode;
  const normLegacy = validateAndNormalizeTheme(legacyManifest, DEFAULT_THEME_MANIFEST, { strict: true });
  assert.equal(normLegacy.valid, true);
  assert.equal(normLegacy.errors.length, 0);
  assert.equal(normLegacy.warnings.length, 0);
  assert.equal(normLegacy.manifest.surfaces.glassOverlayMode, 'liquid');

  const importedLegacy = importThemeJson(JSON.stringify(legacyManifest));
  assert.equal(importedLegacy.valid, true);
  assert.equal(importedLegacy.errors.length, 0);
  assert.equal(importedLegacy.manifest.surfaces.glassOverlayMode, 'liquid');

  // All allowed modes pass cleanly and emit data-glass-overlay via applyThemeToDom
  for (const mode of ALLOWED_GLASS_OVERLAY_MODES) {
    const merged = safeDeepMergeTheme(DEFAULT_THEME_MANIFEST, {
      surfaces: { glassOverlayMode: mode },
    });
    assert.equal(merged.surfaces.glassOverlayMode, mode);
    assert.equal(merged.surfaces.glassOptics, DEFAULT_THEME_MANIFEST.surfaces.glassOptics);

    const fakeAttrs = new Map();
    const fakeDoc = {
      documentElement: {
        dataset: {},
        style: { colorScheme: '', setProperty() {} },
        setAttribute: (k, v) => fakeAttrs.set(k, v),
        classList: { add() {}, remove() {} },
      },
    };
    applyThemeToDom(merged, { resolvedColorMode: 'light', performanceMode: 'high' }, fakeDoc);
    assert.equal(fakeAttrs.get('data-glass-overlay'), mode);
    assert.equal(fakeDoc.documentElement.dataset.glassOverlay, mode);
  }

  // Invalid values fall back safely to 'liquid' without failing validation
  for (const badVal of ['opaque', '', null, 123]) {
    const normBad = validateAndNormalizeTheme(
      {
        ...DEFAULT_THEME_MANIFEST,
        surfaces: { ...DEFAULT_THEME_MANIFEST.surfaces, glassOverlayMode: badVal },
      },
      DEFAULT_THEME_MANIFEST,
      { strict: true }
    );
    assert.equal(normBad.valid, true);
    assert.equal(normBad.errors.length, 0);
    assert.ok(normBad.warnings.some((w) => w.includes('surfaces.glassOverlayMode')));
    assert.equal(normBad.manifest.surfaces.glassOverlayMode, 'liquid');

    const fakeAttrs = new Map();
    const fakeDoc = {
      documentElement: {
        dataset: {},
        style: { colorScheme: '', setProperty() {} },
        setAttribute: (k, v) => fakeAttrs.set(k, v),
        classList: { add() {}, remove() {} },
      },
    };
    applyThemeToDom(
      { ...DEFAULT_THEME_MANIFEST, surfaces: { glassOverlayMode: badVal } },
      { resolvedColorMode: 'dark', performanceMode: 'high' },
      fakeDoc
    );
    assert.equal(fakeAttrs.get('data-glass-overlay'), 'liquid');
    assert.equal(fakeDoc.documentElement.dataset.glassOverlay, 'liquid');
  }
});

test('system:<FontFamily> local fonts validate safely, reject injection, and resolve CSS stacks', () => {
  const warnings = [];
  assert.equal(sanitizeFontToken('system:Microsoft YaHei UI', 'noto-sans', (m) => warnings.push(m)), 'system:Microsoft YaHei UI');
  assert.equal(sanitizeFontToken('system:微软雅黑', 'noto-sans', (m) => warnings.push(m)), 'system:微软雅黑');
  assert.equal(sanitizeFontToken('system:Cascadia Code', 'jetbrains-mono', (m) => warnings.push(m)), 'system:Cascadia Code');
  assert.equal(warnings.length, 0);

  // Bare unknown font without system: prefix still falls back cleanly
  assert.equal(sanitizeFontToken('Arial', 'noto-sans', (m) => warnings.push(m)), 'noto-sans');
  // Injection attempt inside system: prefix is rejected
  assert.equal(sanitizeFontToken('system:Arial; } body { color: red', 'noto-sans', (m) => warnings.push(m)), 'noto-sans');
  assert.equal(sanitizeFontToken('system:url(https://evil.test/f.woff)', 'noto-sans', (m) => warnings.push(m)), 'noto-sans');
  assert.ok(warnings.length >= 3);

  const tokens = computeThemeTokens(
    {
      ...DEFAULT_THEME_MANIFEST,
      typography: {
        ...DEFAULT_THEME_MANIFEST.typography,
        uiFont: 'system:Microsoft YaHei UI',
        titleFont: 'system:HarmonyOS Sans SC',
        monoFont: 'system:Cascadia Code',
      },
    },
    { resolvedColorMode: 'dark' }
  );
  assert.ok(tokens.variables['--font-sans'].startsWith('"Microsoft YaHei UI",'));
  assert.ok(tokens.variables['--font-title'].startsWith('"HarmonyOS Sans SC",'));
  assert.ok(tokens.variables['--font-mono'].startsWith('"Cascadia Code",'));
});

test('all-in-one single-file theme bundle (preview, bundledWallpaper, customCss) sanitizes, round-trips, and scopes DOM style', () => {
  const samplePath = path.resolve(__dirname, '../../../主题开发文档/examples/cyber-gold-chamfer.af-theme.json');
  if (!fs.existsSync(samplePath)) {
    return;
  }
  const sampleRaw = fs.readFileSync(samplePath, 'utf8');
  const imported = importThemeJson(sampleRaw);
  assert.equal(imported.valid, true, `Sample bundle errors: ${imported.errors.join('; ')}`);
  assert.equal(imported.errors.length, 0);
  assert.equal(imported.warnings.length, 0, `Sample bundle warnings: ${imported.warnings.join('; ')}`);
  assert.equal(imported.manifest.meta.id, 'cyber-gold-chamfer');
  assert.equal(imported.manifest.typography.uiFont, 'system:Microsoft YaHei UI');
  assert.ok(imported.manifest.preview?.bannerSvg?.includes('<svg'));
  assert.ok(imported.manifest.bundledWallpaper?.svgMarkup?.includes('<svg'));
  assert.ok(imported.manifest.customCss?.includes('{{THEME_ROOT}}'));

  // Round-trip export -> import preserves preview, bundledWallpaper, and customCss
  const reExported = exportThemeJson(imported.manifest);
  const reImported = importThemeJson(reExported);
  assert.equal(reImported.valid, true);
  assert.equal(reImported.manifest.preview?.tagline, 'CYBER // GOLD');
  assert.equal(reImported.manifest.bundledWallpaper?.name, '赛博黑金切角战术网格');
  assert.ok(reImported.manifest.customCss?.includes('clip-path'));

  // XSS & external URL sanitization in preview SVG, bundledWallpaper SVG, and customCss
  const hostileBundle = importThemeJson(
    JSON.stringify({
      sdkVersion: '1.0.0',
      meta: { id: 'hostile-bundle', name: 'Hostile Bundle' },
      preview: {
        bannerSvg: '<svg viewBox="0 0 100 32" onload="alert(1)"><script>alert(1)</script><rect width="100" height="32" fill="#000"/></svg>',
      },
      bundledWallpaper: {
        svgMarkup: '<svg viewBox="0 0 100 100"><foreignObject><div>xss</div></foreignObject><rect width="100" height="100"/></svg>',
      },
      customCss: '@import url("https://evil.test/a.css"); {{THEME_ROOT}} .af-lg-card { background: url("https://evil.test/x.png"); border-radius: 2px; } </style><script>alert(1)</script>',
    })
  );
  assert.equal(hostileBundle.valid, true);
  assert.ok(!hostileBundle.manifest.preview.bannerSvg.includes('<script'));
  assert.ok(!hostileBundle.manifest.preview.bannerSvg.includes('onload'));
  assert.ok(!hostileBundle.manifest.bundledWallpaper.svgMarkup.includes('foreignObject'));
  assert.ok(!hostileBundle.manifest.customCss.includes('@import'));
  assert.ok(!hostileBundle.manifest.customCss.includes('https://evil.test'));
  assert.ok(!hostileBundle.manifest.customCss.includes('</style'));
  assert.ok(!hostileBundle.manifest.customCss.includes('<script'));

  // applyThemeToDom injects expanded {{THEME_ROOT}} CSS and clears it when switching away
  const styleNodes = new Map();
  const fakeDoc = {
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
      dataset: {},
      style: { colorScheme: '', setProperty() {} },
      setAttribute() {},
      classList: { add() {}, remove() {} },
    },
  };
  applyThemeToDom(imported.manifest, { resolvedColorMode: 'dark' }, fakeDoc);
  const injectedStyle = styleNodes.get('af-theme-custom-css');
  assert.ok(injectedStyle, 'af-theme-custom-css style node should be created');
  assert.ok(injectedStyle.textContent.includes('html[data-theme-id="cyber-gold-chamfer"]'));
  assert.ok(!injectedStyle.textContent.includes('{{THEME_ROOT}}'));

  // Switching back to default theme clears injected custom CSS immediately
  applyThemeToDom(DEFAULT_THEME_MANIFEST, { resolvedColorMode: 'light' }, fakeDoc);
  assert.equal(injectedStyle.textContent, '');
});
