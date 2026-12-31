import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import { validateManifest } from '../../src/shell/ModuleRegistry.js';
import {
  ALLOWED_NAV_POSITIONS,
  BASE_THEME_MANIFEST,
  validateAndNormalizeTheme,
} from '../../src/theme/themeSchema.js';
import { applyThemeToDom } from '../../src/theme/themeEngine.js';

const require = createRequire(import.meta.url);
const { validateExtensionManifest } = require('../../electron/extensionManager.js');

test('ModuleRegistry and extensionManager accept headset, speaker, controller, and lighting categories plus optional i18n', () => {
  for (const cat of ['headset', 'speaker', 'controller', 'lighting']) {
    const manifest = {
      id: `acme-${cat}`,
      type: 'device',
      name: `Acme ${cat}`,
      vendor: 'acme',
      category: cat,
      version: '1.0.0',
      sdkApiVersion: 1,
      entry: './entry.mjs',
      hidFilters: [{ vendorId: 0x1234, productId: 0x5678, usagePage: 0xff00 }],
      provides: ['cap:battery.status@1'],
      i18n: { locales: ['zh-CN', 'en-US'], fallback: 'zh-CN' },
      permissions: ['webhid', 'storage', 'notify'],
    };

    const regRes = validateManifest(manifest);
    assert.equal(regRes.valid, true, `ModuleRegistry rejected category=${cat}: ${regRes.errors.join('; ')}`);

    const mgrRes = validateExtensionManifest(manifest);
    assert.equal(mgrRes.valid, true, `extensionManager rejected category=${cat}: ${mgrRes.errors.join('; ')}`);
  }

  // Invalid i18n.locales must fail validation in ModuleRegistry
  const badI18n = validateManifest({
    id: 'acme-headset',
    type: 'device',
    name: 'Acme Headset',
    vendor: 'acme',
    category: 'headset',
    version: '1.0.0',
    sdkApiVersion: 1,
    entry: './entry.mjs',
    i18n: { locales: [''] },
    permissions: ['webhid'],
  });
  assert.equal(badI18n.valid, false);
});

test('themeSchema normalizes layout.navPosition and themeEngine applies data-nav-position attribute', () => {
  assert.deepEqual(ALLOWED_NAV_POSITIONS, ['left', 'bottom', 'top']);
  assert.equal(BASE_THEME_MANIFEST.layout.navPosition, 'left');

  const bottomRes = validateAndNormalizeTheme({
    sdkVersion: '1.0.0',
    meta: { id: 'bottom-dock-test', name: 'Bottom Dock Test' },
    layout: { navPosition: 'bottom' },
  });
  assert.equal(bottomRes.valid, true);
  assert.equal(bottomRes.manifest.layout.navPosition, 'bottom');

  const invalidRes = validateAndNormalizeTheme({
    sdkVersion: '1.0.0',
    meta: { id: 'invalid-pos-test', name: 'Invalid Pos Test' },
    layout: { navPosition: 'floating-mars' },
  });
  assert.equal(invalidRes.valid, true);
  assert.equal(invalidRes.manifest.layout.navPosition, 'left');

  const attrs = new Map();
  const mockRoot = {
    dataset: {},
    style: {
      setProperty() {},
      removeProperty() {},
    },
    setAttribute(k, v) {
      attrs.set(k, v);
    },
    getAttribute(k) {
      return attrs.get(k);
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
  };
  const mockDoc = {
    documentElement: mockRoot,
    getElementById: () => null,
    createElement: () => ({ id: '', textContent: '', setAttribute() {} }),
    head: { appendChild() {} },
  };

  applyThemeToDom(bottomRes.manifest, { resolvedMode: 'light' }, mockDoc);
  assert.equal(attrs.get('data-nav-position'), 'bottom');
  assert.equal(mockRoot.dataset.navPosition, 'bottom');
});
