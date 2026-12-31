import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { transformWithOxc } from '../../node_modules/vite/dist/node/index.js';

const viteEntryUrl = new URL('../../node_modules/vite/dist/node/index.js', import.meta.url).href;
const jsxLoaderCode = `
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
let transformOxc;
export async function initialize({ viteEntryUrl: entry }) {
  ({ transformWithOxc: transformOxc } = await import(entry));
}
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !path.extname(specifier) && context.parentURL?.startsWith('file:')) {
    const baseDir = path.dirname(fileURLToPath(context.parentURL));
    for (const ext of ['.js', '.jsx']) {
      const candidate = path.resolve(baseDir, specifier + ext);
      if (fs.existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }
  return nextResolve(specifier, context);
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
  BASE_THEME_MANIFEST,
  exportThemeJson,
  importThemeJson,
  safeDeepMergeTheme,
  validateAndNormalizeTheme,
} from '../../src/theme/themeSchema.js';
import { DEFAULT_THEME_MANIFEST } from '../../src/theme/defaultThemes.js';
import { applyThemeToDom, computeThemeTokens } from '../../src/theme/themeEngine.js';
import zhCN from '../../src/i18n/locales/zh-CN.js';
import enUS from '../../src/i18n/locales/en-US.js';
import jaJP from '../../src/i18n/locales/ja-JP.js';

const ThemeContext = (await import('../../src/theme/ThemeContext.jsx')).default;
const { Slider } = await import('../../src/components/ui/Slider.jsx');
const { ToastProvider, useToast } = await import('../../src/components/ToastProvider.jsx');
const {
  default: MagneticSwitchVisualizer,
  BOXY_GEOM,
  computeBoxSpringPaths,
  computeMagneticFlux,
  normalizeSwitchSvgStyle,
} = await import('../../src/components/MagneticSwitchVisualizer.jsx');
const { default: KeyTravelIndicator } = await import('../../src/components/KeyTravelIndicator.jsx');
const { default: VerticalTravelSlider } = await import('../../src/components/VerticalTravelSlider.jsx');
const {
  usePageTransitionEngine,
  computeTransitionDirection,
  useGlassTiltSpotlight,
  useLiquidPill,
} = await import('../../src/components/motion/index.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function getByPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), obj);
}

test('M1-Delta Schema: switchSvgStyle/switchDotGrid/switchMagneticLines defaults, aliases & legacy compatibility', () => {
  assert.equal(BASE_THEME_MANIFEST.switchSvgStyle, 'crystal');
  assert.equal(BASE_THEME_MANIFEST.switchDotGrid, false);
  assert.equal(BASE_THEME_MANIFEST.switchMagneticLines, false);

  // Alias normalization
  for (const [legacyAlias, expected] of [
    ['ice-crystal', 'crystal'],
    ['tech-blueprint', 'cad'],
    ['glacier-edition', 'glacier'],
  ]) {
    const res = importThemeJson(
      JSON.stringify({
        sdkVersion: '1.0.0',
        meta: { id: `alias-${expected}`, name: `Alias ${expected}` },
        switchSvgStyle: legacyAlias,
        switchDotGrid: false,
        switchMagneticLines: false,
      })
    );
    assert.equal(res.valid, true);
    assert.deepEqual(res.warnings, []);
    assert.equal(res.manifest.switchSvgStyle, expected);
    assert.equal(res.manifest.switchDotGrid, false);
    assert.equal(res.manifest.switchMagneticLines, false);

    const exported = exportThemeJson(res.manifest);
    const reimported = importThemeJson(exported);
    assert.equal(reimported.manifest.switchSvgStyle, expected);
    assert.equal(reimported.manifest.switchDotGrid, false);
    assert.equal(reimported.manifest.switchMagneticLines, false);
  }

  // Legacy .af-theme.json omitting switch fields must import cleanly with zero warnings
  const legacyRes = importThemeJson(
    JSON.stringify({
      sdkVersion: '1.0.0',
      meta: { id: 'legacy-pack', name: 'Legacy Pack' },
    })
  );
  assert.equal(legacyRes.valid, true);
  assert.deepEqual(legacyRes.errors, []);
  assert.deepEqual(legacyRes.warnings, []);
  assert.equal(legacyRes.manifest.switchSvgStyle, 'crystal');
  assert.equal(legacyRes.manifest.switchDotGrid, false);
  assert.equal(legacyRes.manifest.switchMagneticLines, false);

  // safeDeepMergeTheme updates switch fields cleanly
  const merged = safeDeepMergeTheme(DEFAULT_THEME_MANIFEST, {
    switchSvgStyle: 'cad',
    switchDotGrid: true,
  });
  assert.equal(merged.switchSvgStyle, 'cad');
  assert.equal(merged.switchDotGrid, true);
  assert.equal(merged.switchMagneticLines, false);
});

test('M1-Delta Engine & SDK Parity: emits switch DOM attributes, CSS vars & matches THEME_SDK_SPEC.md', () => {
  const custom = safeDeepMergeTheme(DEFAULT_THEME_MANIFEST, {
    switchSvgStyle: 'glacier',
    switchDotGrid: false,
    switchMagneticLines: true,
  });
  const tokens = computeThemeTokens(custom, { resolvedColorMode: 'dark', performanceMode: 'high' });
  assert.equal(tokens.attributes['data-switch-svg-style'], 'glacier');
  assert.equal(tokens.attributes['data-switch-dot-grid'], 'false');
  assert.equal(tokens.attributes['data-switch-magnetic-lines'], 'true');
  assert.equal(tokens.variables['--switch-svg-style'], 'glacier');
  assert.equal(tokens.variables['--switch-dot-grid'], '0');
  assert.equal(tokens.variables['--switch-magnetic-lines'], '1');

  const attrs = new Map();
  const vars = new Map();
  applyThemeToDom(custom, { resolvedColorMode: 'light', performanceMode: 'high' }, {
    documentElement: {
      setAttribute: (k, v) => attrs.set(k, v),
      classList: { add() {}, remove() {} },
      style: { colorScheme: '', setProperty: (k, v) => vars.set(k, v) },
    },
  });
  assert.equal(attrs.get('data-switch-svg-style'), 'glacier');
  assert.equal(vars.get('--switch-svg-style'), 'glacier');

  const specPath = path.resolve(__dirname, '../../../docs/theme-sdk/THEME_SDK_SPEC.md');
  const specText = fs.readFileSync(specPath, 'utf8');
  for (const attr of ['data-switch-svg-style', 'data-switch-dot-grid', 'data-switch-magnetic-lines']) {
    assert.equal(specText.includes(`\`${attr}\``), true, `Missing \`${attr}\` in THEME_SDK_SPEC.md`);
  }
  for (const cssVar of ['--switch-svg-style', '--switch-dot-grid', '--switch-magnetic-lines']) {
    assert.equal(specText.includes(`\`${cssVar}\``), true, `Missing \`${cssVar}\` in THEME_SDK_SPEC.md`);
  }
});

test('M1-Delta Trilingual i18n parity across zh-CN, en-US, ja-JP', () => {
  const requiredKeys = [
    'appearance.magneticSwitchTitle',
    'appearance.switchStyleCrystal',
    'appearance.switchStyleCrystalDesc',
    'appearance.switchStyleCad',
    'appearance.switchStyleCadDesc',
    'appearance.switchStyleGlacier',
    'appearance.switchStyleGlacierDesc',
    'appearance.switchShowGrid',
    'appearance.switchShowHall',
    'performance.rtZoneExtreme',
    'performance.rtZoneBalanced',
    'performance.rtZoneStable',
    'calibration.bottomOutRef',
  ];
  for (const key of requiredKeys) {
    for (const [localeName, loc] of [
      ['zh-CN', zhCN],
      ['en-US', enUS],
      ['ja-JP', jaJP],
    ]) {
      const val = getByPath(loc, key);
      assert.equal(typeof val, 'string', `${localeName} missing string key: ${key}`);
      assert.ok(val.trim().length > 0, `${localeName} has empty string key: ${key}`);
    }
  }
});

test('M1-Delta MagneticSwitchVisualizer: 3 styles, 7-turn zero-scaleY spring, unique useId() defs, and dual wrappers', () => {
  assert.equal(normalizeSwitchSvgStyle('ice-crystal'), 'crystal');
  assert.equal(normalizeSwitchSvgStyle('tech-blueprint'), 'cad');
  assert.equal(normalizeSwitchSvgStyle('glacier-edition'), 'glacier');

  const springRest = computeBoxSpringPaths(0);
  const springFull = computeBoxSpringPaths(BOXY_GEOM.MAX_OFFSET_Y);
  assert.equal((springRest.frontD.match(/M /g) || []).length, 8); // 1 top + 7 turns
  assert.equal((springRest.backD.match(/M /g) || []).length, 8);  // 7 turns + 1 bottom
  assert.notEqual(springRest.frontD, springFull.frontD);

  const fluxRest = computeMagneticFlux(0);
  const fluxFull = computeMagneticFlux(BOXY_GEOM.MAX_OFFSET_Y);
  assert.match(fluxRest.outerArc, /^M 73/);
  assert.match(fluxFull.centerAxis, /^M 80/);

  // Render two instances together and assert gradient IDs do not collide
  const dualHtml = renderToStaticMarkup(
    React.createElement(
      'div',
      null,
      React.createElement(MagneticSwitchVisualizer, { styleId: 'crystal', travel: 0.5, showGrid: true, showHall: true }),
      React.createElement(MagneticSwitchVisualizer, { styleId: 'cad', travel: 2.0, showGrid: false, showHall: false }),
      React.createElement(MagneticSwitchVisualizer, { styleId: 'glacier', travel: 3.42, calState: 'calibrated' })
    )
  );
  assert.match(dualHtml, /data-switch-style="crystal"/);
  assert.match(dualHtml, /data-switch-style="cad"/);
  assert.match(dualHtml, /data-switch-style="glacier"/);
  assert.match(dualHtml, /data-switch-grid="false"/);
  assert.match(dualHtml, /data-switch-hall="false"/);
  assert.doesNotMatch(dualHtml, /scaleY\(/);

  const housingIds = [...dualHtml.matchAll(/id="([^"]*-housing-bg)"/g)].map((m) => m[1]);
  assert.equal(housingIds.length, 3);
  assert.equal(new Set(housingIds).size, 3, 'Multiple MagneticSwitchVisualizer instances must have unique defs IDs');

  // Backward-compatible wrappers: KeyTravelIndicator & VerticalTravelSlider
  const ktiHtml = renderToStaticMarkup(
    React.createElement(KeyTravelIndicator, {
      travel: 1.58,
      maxTravel: 3.5,
      activeKeyLabel: 'W',
      hallValue: 2122,
      isCalibrated: false,
      compact: 'medium',
      showExtraMetrics: false,
    })
  );
  assert.match(ktiHtml, /1\.58/);
  assert.match(ktiHtml, /AD:\s*2122/);
  assert.match(ktiHtml, /viewBox="0 0 160 190"/);

  const vtsHtml = renderToStaticMarkup(
    React.createElement(VerticalTravelSlider, {
      value: 2.0,
      max: 3.5,
      min: 0.001,
      step: 0.001,
      height: 116,
      showSwitchIllustration: true,
      ariaLabel: 'Trigger AP',
    })
  );
  assert.match(vtsHtml, /role="slider"/);
  assert.match(vtsHtml, /2\.000/);
  assert.match(vtsHtml, /viewBox="0 0 160 190"/);
});

test('M1-Delta Slider: hybrid capsule + 1-15 ruler mode + <input type="range"> + concise degradation', () => {
  const hybridHtml = renderToStaticMarkup(
    React.createElement(
      ThemeContext.Provider,
      { value: { performanceMode: 'high' } },
      React.createElement(Slider, {
        value: 1.88,
        min: 0.01,
        max: 3.5,
        step: 0.01,
        tone: 'amber',
        label: 'Press',
        valueDisplay: '1.88mm',
        'data-testid': 'rt-press-slider',
      })
    )
  );
  assert.match(hybridHtml, /type="range"/);
  assert.match(hybridHtml, /data-testid="rt-press-slider"/);
  assert.match(hybridHtml, /af-fill-amber/);
  assert.match(hybridHtml, /data-slider-variant="hybrid"/);

  const rulerHtml = renderToStaticMarkup(
    React.createElement(
      ThemeContext.Provider,
      { value: { performanceMode: 'concise' } },
      React.createElement(Slider, {
        value: 3,
        min: 1,
        max: 15,
        step: 1,
        precisionRuler: true,
        zones: [
          { label: 'Extreme', active: true },
          { label: 'Balanced', active: false },
          { label: 'Stable', active: false },
        ],
      })
    )
  );
  assert.match(rulerHtml, /data-slider-variant="ruler"/);
  assert.match(rulerHtml, /data-slider-tone="obsidian"/);
  assert.match(rulerHtml, /data-performance-mode="concise"/);
  assert.match(rulerHtml, /data-lens-active="false"/);
  assert.match(rulerHtml, /af-ruler-scale/);
  assert.match(rulerHtml, /af-ruler-tip/);
  assert.match(rulerHtml, />15</);
  assert.match(rulerHtml, /Extreme/);
});

function withMiniDom(fn) {
  const prevDescriptors = new Map();
  const keys = [
    'window',
    'document',
    'navigator',
    'Node',
    'Element',
    'HTMLElement',
    'IS_REACT_ACT_ENVIRONMENT',
    'requestAnimationFrame',
    'cancelAnimationFrame',
  ];
  for (const key of keys) prevDescriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));

  class MiniNode {
    constructor(nodeType, nodeName) {
      this.nodeType = nodeType;
      this.nodeName = nodeName;
      this.ownerDocument = doc;
      this.parentNode = null;
      this.childNodes = [];
      this._listeners = new Map();
    }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx >= 0 ? this.parentNode.childNodes[idx + 1] || null : null;
    }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === doc || cur === doc.documentElement) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    appendChild(child) {
      if (child.nodeType === 11) {
        for (const c of [...child.childNodes]) this.appendChild(c);
        return child;
      }
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.parentNode) child.parentNode.removeChild(child);
      const idx = this.childNodes.indexOf(ref);
      if (idx === -1) return this.appendChild(child);
      child.parentNode = this;
      this.childNodes.splice(idx, 0, child);
      return child;
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx !== -1) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, listener) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(listener);
    }
    removeEventListener(type, listener) {
      this._listeners.get(type)?.delete(listener);
    }
    dispatchEvent(event) {
      if (!event.target) event.target = this;
      let stopped = false;
      const origStop = event.stopPropagation;
      event.stopPropagation = () => {
        stopped = true;
        if (typeof origStop === 'function') origStop.call(event);
      };
      let cur = this;
      while (cur && !stopped) {
        event.currentTarget = cur;
        const list = cur._listeners?.get(event.type);
        if (list) for (const l of [...list]) l(event);
        if (event.bubbles === false) break;
        cur = cur.parentNode;
      }
      return !event.defaultPrevented;
    }
  }

  class MiniElement extends MiniNode {
    constructor(tagName) {
      const upper = String(tagName).toUpperCase();
      super(1, upper);
      this.tagName = upper;
      this.namespaceURI = 'http://www.w3.org/1999/xhtml';
      this.attributes = new Map();
      this._className = '';
      this._textContent = '';
      this.offsetHeight = 100;
      const rawStyle = {};
      this.style = new Proxy(rawStyle, {
        set(t, p, v) { t[p] = v; return true; },
        get(t, p) {
          if (p === 'setProperty') return (k, v) => { t[k] = v; };
          if (p === 'removeProperty') return (k) => { delete t[k]; };
          return t[p] ?? '';
        },
      });
      this.classList = {
        add: (...cls) => {
          const set = new Set(this._className.split(/\s+/).filter(Boolean));
          for (const c of cls) set.add(c);
          this._className = [...set].join(' ');
        },
        remove: (...cls) => {
          const set = new Set(this._className.split(/\s+/).filter(Boolean));
          for (const c of cls) set.delete(c);
          this._className = [...set].join(' ');
        },
        contains: (c) => this._className.split(/\s+/).includes(c),
      };
    }
    get className() { return this._className; }
    set className(v) { this._className = String(v || ''); }
    get textContent() {
      if (this.childNodes.length === 0) return this._textContent;
      return this.childNodes.map((c) => c.textContent ?? c.nodeValue ?? '').join('');
    }
    set textContent(v) { this.childNodes = []; this._textContent = String(v ?? ''); }
    setAttribute(name, value) {
      const str = String(value);
      if (name === 'class') this._className = str;
      this.attributes.set(name, str);
    }
    getAttribute(name) {
      if (name === 'class') return this._className;
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }
    removeAttribute(name) {
      if (name === 'class') this._className = '';
      this.attributes.delete(name);
    }
    matches(selector) {
      return selector.split(',').map((s) => s.trim()).some((part) => {
        const attrMatch = part.match(/^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/);
        if (attrMatch) return this.getAttribute(attrMatch[1]) === attrMatch[2];
        if (part.startsWith('.')) return this.classList.contains(part.slice(1));
        return this.tagName.toLowerCase() === part.toLowerCase();
      });
    }
    querySelectorAll(selector) {
      const out = [];
      const walk = (n) => {
        for (const c of n.childNodes) {
          if (c.nodeType === 1) {
            if (c.matches(selector)) out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    getBoundingClientRect() {
      return { left: 100, top: 50, width: 200, height: 120, right: 300, bottom: 170 };
    }
  }

  class MiniHTMLElement extends MiniElement {}
  const doc = {
    nodeType: 9,
    nodeName: '#document',
    _listeners: new Map(),
    documentElement: null,
    body: null,
    createElement: (tag) => new MiniHTMLElement(tag),
    createElementNS: (_ns, tag) => new MiniHTMLElement(tag),
    createTextNode: (t) => { const n = new MiniNode(3, '#text'); n.nodeValue = String(t ?? ''); return n; },
    createComment: (t) => { const n = new MiniNode(8, '#comment'); n.nodeValue = String(t ?? ''); return n; },
    createDocumentFragment: () => new MiniNode(11, '#document-fragment'),
    addEventListener(type, listener) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      this._listeners.get(type)?.delete(listener);
    },
  };
  doc.documentElement = new MiniHTMLElement('html');
  doc.documentElement.parentNode = doc;
  doc.body = new MiniHTMLElement('body');
  doc.documentElement.appendChild(doc.body);
  doc.activeElement = doc.body;

  class MiniHTMLIFrameElement extends MiniHTMLElement {}

  const winListeners = new Map();
  let rafSeq = 0;
  const rafTimers = new Map();
  const raf = (cb) => {
    const id = ++rafSeq;
    const handle = setTimeout(() => {
      rafTimers.delete(id);
      cb(Date.now());
    }, 8);
    rafTimers.set(id, handle);
    return id;
  };
  const cancelRaf = (id) => {
    const handle = rafTimers.get(id);
    if (handle) {
      clearTimeout(handle);
      rafTimers.delete(id);
    }
  };

  const win = {
    document: doc,
    HTMLIFrameElement: MiniHTMLIFrameElement,
    HTMLElement: MiniHTMLElement,
    Element: MiniElement,
    Node: MiniNode,
    getComputedStyle: () => ({}),
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: raf,
    cancelAnimationFrame: cancelRaf,
    addEventListener(type, listener) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      winListeners.get(type)?.delete(listener);
    },
    dispatchEvent(event) {
      const list = winListeners.get(event.type);
      if (list) for (const l of [...list]) l(event);
      return true;
    },
  };
  doc.defaultView = win;

  Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'node-test' } });
  Object.defineProperty(globalThis, 'Node', { configurable: true, value: MiniNode });
  Object.defineProperty(globalThis, 'Element', { configurable: true, value: MiniElement });
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: MiniHTMLElement });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: raf });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { configurable: true, value: cancelRaf });

  return Promise.resolve()
    .then(() => fn({ doc, win }))
    .finally(() => {
      for (const handle of rafTimers.values()) clearTimeout(handle);
      rafTimers.clear();
      for (const key of keys) {
        const desc = prevDescriptors.get(key);
        if (desc) Object.defineProperty(globalThis, key, desc);
        else delete globalThis[key];
      }
    });
}

test('M1-Delta ToastProvider: stacked queue + collapsing exit in high mode & instant removal in concise mode', async () => {
  await withMiniDom(async ({ doc }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);
    let api = null;

    function Probe() {
      api = useToast();
      return null;
    }

    // High mode: collapsing transition
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(ToastProvider, null, React.createElement(Probe))
        )
      );
    });

    await React.act(async () => {
      api.addToast('Saved profile', 'success', 40);
      api.addToast({ message: 'Synced hardware', type: 'info', duration: 0 });
    });

    const statuses = container.querySelectorAll('[role="status"]');
    assert.equal(statuses.length, 2);

    // Wait >40ms so first toast enters collapsing state in high mode (280ms collapse)
    await React.act(async () => {
      await new Promise((r) => setTimeout(r, 75));
    });
    const collapsing = container.querySelectorAll('[data-closing="true"]');
    assert.equal(collapsing.length, 1, 'high mode must enter collapsing state before removal');

    // Wait >280ms so collapsed toast is removed from DOM
    await React.act(async () => {
      await new Promise((r) => setTimeout(r, 310));
    });
    assert.equal(container.querySelectorAll('[role="status"]').length, 1);

    // Concise mode: immediate removal
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'concise' } },
          React.createElement(ToastProvider, null, React.createElement(Probe))
        )
      );
    });

    await React.act(async () => {
      api.addToast('Concise notice', 'warning', 40);
    });
    assert.ok(container.querySelectorAll('[role="status"]').length >= 1);

    await React.act(async () => {
      await new Promise((r) => setTimeout(r, 80));
    });
    const remainingTexts = container.querySelectorAll('[role="status"]').map((el) => el.textContent);
    assert.equal(remainingTexts.some((txt) => txt.includes('Concise notice')), false);

    await React.act(async () => {
      root.unmount();
    });
  });
});

test('M1-Delta Motion Hooks: usePageTransitionEngine, useGlassTiltSpotlight (--mx/--my), useLiquidPill', async () => {
  assert.equal(computeTransitionDirection('home', 'performance', ['home', 'trigger', 'performance']), 1);
  assert.equal(computeTransitionDirection('performance', 'home', ['home', 'trigger', 'performance']), -1);

  await withMiniDom(async ({ doc }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);

    const cardEl = doc.createElement('div');
    const cardRef = { current: cardEl };
    const layerA = doc.createElement('div');
    const layerB = doc.createElement('div');
    const layerRefs = { current: { a: layerA, b: layerB } };

    function MotionProbe({ page, perfMode }) {
      useGlassTiltSpotlight({ externalRef: cardRef, maxTilt: 3.0 });
      usePageTransitionEngine({
        activePage: page,
        layerRefs,
        pageOrder: ['a', 'b'],
        duration: 60,
      });
      return React.createElement('div', null, `${page}:${perfMode}`);
    }

    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(MotionProbe, { page: 'a', perfMode: 'high' })
        )
      );
    });
    assert.equal(layerA.classList.contains('is-current'), true);

    // Concise mode instant layer swap
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'concise' } },
          React.createElement(MotionProbe, { page: 'b', perfMode: 'concise' })
        )
      );
    });
    assert.equal(layerA.classList.contains('is-current'), false);
    assert.equal(layerB.classList.contains('is-current'), true);
    assert.equal(cardEl.style['--mx'], '50%');
    assert.equal(cardEl.style['--my'], '50%');

    await React.act(async () => {
      root.unmount();
    });
  });

  const spotlightSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/motion/useGlassTiltSpotlight.js'), 'utf8');
  assert.match(spotlightSrc, /setProperty\('--mx'/);
  assert.match(spotlightSrc, /setProperty\('--my'/);

  const pillSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/motion/useLiquidPill.js'), 'utf8');
  assert.match(pillSrc, /Math\.min\(maxStretch,/);
  assert.equal(typeof useLiquidPill, 'function');
});

test('M1-Delta Static Redlines: zero pulse/ping keyframes or classes, zero border-2/transition-all/font-black/emojis', async () => {
  const motionCss = fs.readFileSync(path.join(SRC_ROOT, 'theme/motion.css'), 'utf8');
  assert.equal(/(@keyframes|animation(?:-name)?\s*:)\s*[^\n;]*(pulse|ping)/i.test(motionCss), false);
  assert.match(motionCss, /@keyframes af-breathe-glow/);
  assert.match(motionCss, /\.af-status-breathe-dot/);
  assert.match(motionCss, /\.af-bento-card/);
  assert.match(motionCss, /\.af-page-stage/);
  assert.match(motionCss, /\.af-page-layer/);
  assert.match(motionCss, /\.af-segmented-capsule/);
  assert.match(motionCss, /\.af-hybrid-slider/);

  const filesToCheck = [
    'components/ui/Slider.jsx',
    'components/ToastProvider.jsx',
    'components/MagneticSwitchVisualizer.jsx',
    'components/KeyTravelIndicator.jsx',
    'components/VerticalTravelSlider.jsx',
    'components/motion/usePageTransitionEngine.js',
    'components/motion/useLiquidPill.js',
    'components/motion/useGlassTiltSpotlight.js',
  ];

  for (const rel of filesToCheck) {
    const abs = path.join(SRC_ROOT, rel);
    const src = fs.readFileSync(abs, 'utf8');
    const lang = rel.endsWith('.jsx') ? 'jsx' : 'js';
    const compiled = await transformWithOxc(src, abs, {
      lang,
      jsx: lang === 'jsx' ? { runtime: 'automatic' } : undefined,
    });
    assert.ok(compiled.code && compiled.code.length > 0, `OXC compile failed for ${rel}`);
    assert.equal(src.includes('transition-all'), false, `${rel} must not contain transition-all`);
    assert.equal(src.includes('font-black'), false, `${rel} must not contain font-black`);
    assert.equal(src.includes('animate-pulse'), false, `${rel} must not contain animate-pulse`);
    assert.equal(src.includes('animate-ping'), false, `${rel} must not contain animate-ping`);
    assert.equal(/\bborder-2\b/.test(src), false, `${rel} must not contain border-2`);
    assert.equal(EMOJI_RE.test(src), false, `${rel} must not contain emojis`);
  }
});

test('M1-Delta Regression (Slider): ruler clearance/nesting, window pointerup cleanup, NaN physics guard, min===max & empty value', async () => {
  await withMiniDom(async ({ doc, win }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);

    // 1. Ruler layout nesting, top clearance, focus ring on .af-hybrid-thumb, outside pointerup & NaN pointermove
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(Slider, {
            variant: 'ruler',
            min: 1,
            max: 15,
            step: 1,
            value: 3,
            label: 'RT Stability',
            'data-testid': 'reg-ruler',
          })
        )
      );
    });

    const rulerWrapper = container.querySelector('.pt-11');
    assert.ok(rulerWrapper, 'Ruler variant must reserve pt-11 (44px) top clearance above ruler');

    const hybridSlider = container.querySelector('.af-hybrid-slider');
    assert.ok(hybridSlider, 'Must render .af-hybrid-slider');
    assert.ok(
      hybridSlider.querySelector('.af-ruler-tip-anchor'),
      '.af-ruler-tip-anchor must sit inside .af-hybrid-slider so bottom: calc(100% + 12px) clears .af-ruler-scale'
    );
    assert.ok(
      hybridSlider.querySelector('.af-ruler-scale'),
      '.af-ruler-scale must sit inside .af-hybrid-slider below .af-ruler-tip-anchor'
    );

    const thumb = container.querySelector('.af-hybrid-thumb');
    assert.ok(thumb, 'Must render .af-hybrid-thumb');
    assert.equal(thumb.classList.contains('peer-focus-visible:ring-2'), true, 'Focus ring must target visible .af-hybrid-thumb');
    assert.equal(thumb.getAttribute('data-lens-active'), 'false');

    // Start drag on .af-hybrid-slider
    await React.act(async () => {
      hybridSlider.dispatchEvent({ type: 'pointerdown', clientX: 120, pointerId: 1, bubbles: true });
    });
    assert.equal(thumb.getAttribute('data-lens-active'), 'true');

    // Pointermove with non-finite clientX must NOT produce NaN CSS variables
    await React.act(async () => {
      hybridSlider.dispatchEvent({ type: 'pointermove', clientX: Number.NaN, pointerId: 1, bubbles: true });
      await new Promise((r) => setTimeout(r, 30));
    });
    assert.equal(String(thumb.style['--sx']).includes('NaN'), false);
    assert.equal(String(thumb.style['--sy']).includes('NaN'), false);
    assert.equal(String(thumb.style['--rot']).includes('NaN'), false);
    const tip = container.querySelector('.af-ruler-tip');
    assert.equal(String(tip.style['--tip-tilt']).includes('NaN'), false);

    // Release outside on window must clear data-lens-active back to false
    await React.act(async () => {
      win.dispatchEvent({ type: 'pointerup', pointerId: 1 });
    });
    assert.equal(thumb.getAttribute('data-lens-active'), 'false');

    // 2. min === max ruler must emit single valid tick (no out-of-range ticks)
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(Slider, {
            variant: 'ruler',
            min: 5,
            max: 5,
            step: 1,
            value: 5,
          })
        )
      );
    });
    const tickLabels = container.querySelectorAll('.af-ruler-num').map((el) => el.textContent);
    assert.deepEqual(tickLabels, ['5']);

    // 3. value="" with min=1 must fall back to min (1), never coerce to 0
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(Slider, {
            min: 1,
            max: 15,
            value: '',
            'data-testid': 'empty-val-slider',
          })
        )
      );
    });
    const rangeInput = container.querySelector('[data-testid="empty-val-slider"]');
    assert.equal(Number(rangeInput.value ?? rangeInput.getAttribute('value')), 1);

    await React.act(async () => {
      root.unmount();
    });
  });
});

test('M1-Delta Regression (KeyTravelIndicator): compact="medium" fits CalibrationModal height & aligns right padding', () => {
  const html = renderToStaticMarkup(
    React.createElement(KeyTravelIndicator, {
      travel: 1.2,
      maxTravel: 3.5,
      hallValue: 2200,
      isCalibrated: false,
      showExtraMetrics: false,
      compact: 'medium',
    })
  );
  assert.match(html, /height:94px/);
  assert.match(html, /width:80px/);
  assert.match(html, /h-\[90px\]/);
  assert.match(html, /pr-20/);
});

test('M1-Delta Regression (usePageTransitionEngine): mid-transition switch to concise with unchanged activePage cleans up immediately', async () => {
  await withMiniDom(async ({ doc }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);

    const layerA = doc.createElement('div');
    const layerC = doc.createElement('div');
    const layerRefs = { current: { a: layerA, c: layerC } };
    let lastState = null;

    function Probe({ page }) {
      lastState = usePageTransitionEngine({
        activePage: page,
        layerRefs,
        pageOrder: ['a', 'c'],
        duration: 500,
      });
      return null;
    }

    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(Probe, { page: 'c' })
        )
      );
    });
    assert.equal(layerC.classList.contains('is-current'), true);

    // Start transition c -> a in high mode
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(Probe, { page: 'a' })
        )
      );
    });
    assert.equal(layerC.classList.contains('is-exiting'), true);
    assert.equal(layerA.classList.contains('is-entering'), true);
    assert.equal(lastState.isTransitioning, true);

    // Flip to concise mid-transition with activePage unchanged ('a')
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'concise' } },
          React.createElement(Probe, { page: 'a' })
        )
      );
    });
    assert.equal(layerC.classList.contains('is-exiting'), false);
    assert.equal(layerA.classList.contains('is-entering'), false);
    assert.equal(layerA.classList.contains('is-current'), true);
    assert.equal(lastState.isTransitioning, false);

    await React.act(async () => {
      root.unmount();
    });
  });
});

test('M1-Delta Regression (VerticalTravelSlider): 3-decimal ARIA precision, keyboard adjustments, and disabled pencil button', async () => {
  await withMiniDom(async ({ doc }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);
    const emitted = [];

    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(VerticalTravelSlider, {
            value: 0.001,
            min: 0.001,
            max: 3.5,
            step: 0.001,
            height: 116,
            onChange: (v) => emitted.push(v),
          })
        )
      );
    });

    const sliderEl = container.querySelector('[role="slider"]');
    assert.ok(sliderEl);
    const ariaMin = Number(sliderEl.getAttribute('aria-valuemin'));
    const ariaNow = Number(sliderEl.getAttribute('aria-valuenow'));
    assert.equal(ariaMin, 0.001);
    assert.equal(ariaNow, 0.001);
    assert.ok(ariaNow >= ariaMin);

    let prevented = false;
    await React.act(async () => {
      sliderEl.dispatchEvent({
        type: 'keydown',
        key: 'ArrowUp',
        bubbles: true,
        preventDefault() { prevented = true; },
      });
    });
    assert.equal(prevented, true);
    assert.equal(emitted[0], 0.002);

    await React.act(async () => {
      sliderEl.dispatchEvent({
        type: 'keydown',
        key: 'End',
        bubbles: true,
        preventDefault() {},
      });
    });
    assert.equal(emitted[1], 3.5);

    // Disabled state disables pencil edit button and ignores ArrowUp
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(VerticalTravelSlider, {
            value: 1.0,
            min: 0.001,
            max: 3.5,
            step: 0.001,
            disabled: true,
            onChange: (v) => emitted.push(v),
          })
        )
      );
    });
    const pencilBtn = container.querySelector('.vtravel-pencil-btn');
    assert.ok(pencilBtn);
    assert.equal(Boolean(pencilBtn.disabled || pencilBtn.getAttribute('disabled') !== null), true);

    const prevLen = emitted.length;
    await React.act(async () => {
      container.querySelector('[role="slider"]').dispatchEvent({
        type: 'keydown',
        key: 'ArrowUp',
        bubbles: true,
        preventDefault() {},
      });
    });
    assert.equal(emitted.length, prevLen);

    await React.act(async () => {
      root.unmount();
    });
  });
});

test('M1-Delta Regression (ToastProvider): switching to concise mid-collapse immediately purges closing toasts', async () => {
  await withMiniDom(async ({ doc }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);
    let api = null;

    function Probe() {
      api = useToast();
      return null;
    }

    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'high' } },
          React.createElement(ToastProvider, null, React.createElement(Probe))
        )
      );
    });

    await React.act(async () => {
      api.addToast('Transient alert', 'info', 25);
    });
    await React.act(async () => {
      await new Promise((r) => setTimeout(r, 55));
    });
    assert.equal(container.querySelectorAll('[data-closing="true"]').length, 1);

    // Switch to concise mid-collapse; must purge immediately without waiting 280ms
    await React.act(async () => {
      root.render(
        React.createElement(
          ThemeContext.Provider,
          { value: { performanceMode: 'concise' } },
          React.createElement(ToastProvider, null, React.createElement(Probe))
        )
      );
    });
    assert.equal(container.querySelectorAll('[data-closing="true"]').length, 0);
    assert.equal(container.querySelectorAll('[role="status"]').length, 0);

    await React.act(async () => {
      root.unmount();
    });
  });
});

test('M1-Delta Regression (MagneticSwitchVisualizer & motion.css): NaN helper guards & translate: 0 -4px', () => {
  const springNaN = computeBoxSpringPaths(Number.NaN);
  assert.equal(springNaN.backD.includes('NaN'), false);
  assert.equal(springNaN.frontD.includes('NaN'), false);

  const fluxNaN = computeMagneticFlux(Number.NaN);
  assert.equal(fluxNaN.outerArc.includes('NaN'), false);
  assert.equal(fluxNaN.innerArc.includes('NaN'), false);
  assert.equal(fluxNaN.centerAxis.includes('NaN'), false);

  const motionCss = fs.readFileSync(path.join(SRC_ROOT, 'theme/motion.css'), 'utf8');
  const bentoHoverMatch = motionCss.match(/\.af-bento-card:hover\s*\{[^}]*\}/);
  assert.ok(bentoHoverMatch, 'motion.css must define .af-bento-card:hover');
  assert.match(bentoHoverMatch[0], /translate:\s*0\s+-4px/);
  assert.equal(bentoHoverMatch[0].includes('transform:'), false);
});
