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

import { DEFAULT_THEME_MANIFEST } from '../../src/theme/defaultThemes.js';
import { computeThemeTokens } from '../../src/theme/themeEngine.js';
import { buildSquircleWorkletSource, initSquircleWorklet } from '../../src/theme/squircleWorklet.js';

const { clampTilt, computeTiltAndSpot } = await import('../../src/components/motion/useGlassTiltSpotlight.js');
const { computeFlipTransform, restoreModalFocus, ModalOriginProvider } = await import('../../src/components/motion/useOriginModalMotion.js');
const { WakeupNumber, formatWakeupValue } = await import('../../src/components/motion/WakeupNumber.jsx');
const ThemeContext = (await import('../../src/theme/ThemeContext.jsx')).default;
const { Modal } = await import('../../src/components/ui/Modal.jsx');
const { Switch } = await import('../../src/components/ui/Switch.jsx');
const { ToastProvider, useToast } = await import('../../src/components/ToastProvider.jsx');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test('M1-R2/R3: computeThemeTokens emits Liquid Glass defaults and concentric Apple radii in high vs concise', () => {
  assert.equal(DEFAULT_THEME_MANIFEST.style.preset, 'liquid-glass-2');
  assert.equal(DEFAULT_THEME_MANIFEST.style.glassOpacity, 1);
  assert.equal(DEFAULT_THEME_MANIFEST.style.glassBlur, 0);

  const wallpaper = {
    id: 'af-logo-silver-crystal',
    name: 'Silver Crystal',
    objectUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
    blurPx: 20,
    brightnessPct: 100,
  };

  const lightHigh = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'light',
    performanceMode: 'high',
    wallpaper,
  });

  assert.equal(lightHigh.variables['--radius-panel'], '22px');
  assert.equal(lightHigh.variables['--radius-card'], '18px');
  assert.equal(lightHigh.variables['--radius-subcard'], '16px');
  assert.equal(lightHigh.variables['--radius-control'], '12px');
  assert.equal(lightHigh.variables['--radius-control-inner'], '8px');
  assert.equal(lightHigh.variables['--radius-stage'], '18px');
  assert.equal(lightHigh.variables['--radius-keycap'], '10px');
  assert.equal(lightHigh.variables['--radius-pill'], '9999px');

  // Verify concentric spacing math: R_panel(22) - 6 = R_subcard(16), R_subcard(16) - 4 = R_control(12), R_control(12) - 4 = R_inner(8)
  const px = (v) => Number.parseInt(v, 10);
  assert.equal(px(lightHigh.variables['--radius-panel']) - px(lightHigh.variables['--radius-subcard']), 6);
  assert.equal(px(lightHigh.variables['--radius-subcard']) - px(lightHigh.variables['--radius-control']), 4);
  assert.equal(px(lightHigh.variables['--radius-control']) - px(lightHigh.variables['--radius-control-inner']), 4);

  assert.equal(lightHigh.variables['--glass-blur'], '0px');
  assert.equal(lightHigh.variables['--glass-capsule-blur'], '0px');
  assert.match(lightHigh.variables['--glass-backdrop'], /blur\(0px\)/);
  assert.match(lightHigh.variables['--surface-glass-modal'], /color-mix\(/);
  assert.match(lightHigh.variables['--surface-glass-subcard'], /color-mix\(/);

  const darkHigh = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'dark',
    performanceMode: 'high',
    wallpaper,
  });
  assert.equal(darkHigh.variables['--surface-glass-subcard'], 'rgba(255, 255, 255, 0.055)');

  const darkConcise = computeThemeTokens(DEFAULT_THEME_MANIFEST, {
    resolvedColorMode: 'dark',
    performanceMode: 'concise',
    wallpaper,
  });
  assert.equal(darkConcise.variables['--glass-blur'], '0px');
  assert.equal(darkConcise.variables['--glass-capsule-blur'], '0px');
  assert.equal(darkConcise.variables['--glass-alpha'], '1');
  assert.equal(darkConcise.variables['--glass-backdrop'], 'none');
  assert.equal(darkConcise.variables['--comp-modal-backdrop-filter'], 'none');
  assert.equal(darkConcise.variables['--motion-duration-page'], '0ms');
  assert.equal(darkConcise.variables['--surface-glass-modal'], DEFAULT_THEME_MANIFEST.palette.dark.surfaceCard);
  assert.equal(darkConcise.variables['--surface-glass-subcard'], DEFAULT_THEME_MANIFEST.palette.dark.surfaceElevated);
});

test('M1-R3: squircleWorklet generates G2 cubic Bezier + arc painters and handles missing CSS.paintWorklet safely', () => {
  const workletSrc = buildSquircleWorkletSource();
  assert.match(workletSrc, /registerPaint\('af-squircle'/);
  assert.match(workletSrc, /registerPaint\('af-squircle-border'/);
  assert.match(workletSrc, /bezierCurveTo/);
  assert.match(workletSrc, /--squircle-rim-color/);

  // In Node (without CSS.paintWorklet), initSquircleWorklet must return false cleanly without throwing
  assert.equal(initSquircleWorklet(), false);
});

test('M1-R5: useGlassTiltSpotlight clamps tilt strictly <= 4deg and attaches zero listeners in concise mode', () => {
  assert.equal(clampTilt(12), 4);
  assert.equal(clampTilt(-12), -4);
  assert.equal(clampTilt(3.2), 3.2);
  assert.equal(clampTilt(6, 10), 4);

  const rect = { left: 100, top: 200, width: 400, height: 300 };
  for (const [cx, cy] of [
    [100, 200],
    [500, 200],
    [100, 500],
    [500, 500],
    [300, 350],
  ]) {
    const res = computeTiltAndSpot(cx, cy, rect, 12);
    assert.ok(Math.abs(res.tiltX) <= 4, `tiltX ${res.tiltX} must be <= 4deg`);
    assert.ok(Math.abs(res.tiltY) <= 4, `tiltY ${res.tiltY} must be <= 4deg`);
    assert.match(res.spotX, /%$/);
    assert.match(res.spotY, /%$/);
  }

  const spotlightSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/motion/useGlassTiltSpotlight.js'), 'utf8');
  assert.match(spotlightSrc, /if\s*\(\s*effectiveDisabled\s*\)/);
  assert.match(spotlightSrc, /return\s+undefined;/);
  assert.match(spotlightSrc, /requestAnimationFrame/);
});

test('M1-R5: useOriginModalMotion FLIP math & focus restoration contract (high and concise)', () => {
  const noOrigin = computeFlipTransform(null, { left: 100, top: 100, width: 500, height: 400 });
  assert.equal(noOrigin.hasOrigin, false);
  assert.equal(noOrigin.dx, 0);
  assert.equal(noOrigin.dy, 0);

  const tinyFlip = computeFlipTransform(
    { left: 10, top: 20, width: 40, height: 24 },
    { left: 200, top: 100, width: 800, height: 600 }
  );
  assert.equal(tinyFlip.hasOrigin, true);
  assert.ok(tinyFlip.sx >= 0.25 && tinyFlip.sx <= 1, 'sx clamped to [0.25, 1]');
  assert.ok(tinyFlip.sy >= 0.25 && tinyFlip.sy <= 1, 'sy clamped to [0.25, 1]');
  assert.equal(tinyFlip.dx, 30 - 600);
  assert.equal(tinyFlip.dy, 32 - 400);

  // Focus restoration unit test with mock DOM nodes
  let focusCalls = [];
  const triggerBtn = {
    isConnected: true,
    focus(opts) {
      focusCalls.push(opts);
    },
  };
  const closingCard = { id: 'closing-card' };
  const closingDialog = {
    contains(node) {
      return node === closingCard;
    },
  };
  const newerDialog = {
    contains() {
      return false;
    },
  };

  // Case 1: Active element is inside the closing dialog -> focus must return to triggerBtn with preventScroll: true
  const restored = restoreModalFocus(triggerBtn, closingCard, {
    activeElement: {
      closest(sel) {
        return sel === '[role="dialog"]' ? closingDialog : null;
      },
    },
  });
  assert.equal(restored, true);
  assert.deepEqual(focusCalls, [{ preventScroll: true }]);

  // Case 2: Active element is inside a newer different dialog -> must NOT steal focus
  focusCalls = [];
  const stolen = restoreModalFocus(triggerBtn, closingCard, {
    activeElement: {
      closest(sel) {
        return sel === '[role="dialog"]' ? newerDialog : null;
      },
    },
  });
  assert.equal(stolen, false);
  assert.equal(focusCalls.length, 0);

  // Case 3: Disconnected trigger -> safe false
  assert.equal(restoreModalFocus({ isConnected: false, focus() {} }, null, {}), false);

  // Verify Modal.jsx forwards ...rest to role="dialog" and applies Liquid Glass + Squircle
  const modalSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/Modal.jsx'), 'utf8');
  assert.match(modalSrc, /\.\.\.rest/);
  assert.match(modalSrc, /role="dialog"[\s\S]*?\{\.\.\.rest\}/);
  assert.match(modalSrc, /af-lg-panel/);
  assert.match(modalSrc, /af-squircle/);
  assert.match(modalSrc, /useOriginModalMotion/);

  // Verify reverse retract fits E2E closeModalIfOpen 150ms window
  const motionHookSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/motion/useOriginModalMotion.js'), 'utf8');
  assert.match(motionHookSrc, /duration:\s*140/);
  assert.match(motionHookSrc, /145\)/);
});

test('M1-R5: WakeupNumber formats values with tabular-nums and renders immediately in concise mode', () => {
  assert.equal(formatWakeupValue(8000, 0), '8000');
  assert.equal(formatWakeupValue(0.125, 3), '0.125');
  assert.equal(formatWakeupValue(1.5, 2), '1.50');

  const prevDocDesc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  try {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        documentElement: {
          getAttribute(name) {
            return name === 'data-performance-mode' ? 'concise' : null;
          },
        },
      },
    });
    const html = renderToStaticMarkup(
      React.createElement(WakeupNumber, { value: 8000, suffix: ' Hz' })
    );
    assert.match(html, /tabular-nums/);
    assert.match(html, />8000 Hz</);
  } finally {
    if (prevDocDesc) {
      Object.defineProperty(globalThis, 'document', prevDocDesc);
    } else {
      delete globalThis.document;
    }
  }
});

test('M1 new modules compile via Vite OXC and uphold smoke & no-pulse/ping constraints', async () => {
  const m1Files = [
    'components/LiquidGlassDefs.jsx',
    'components/motion/useLiquidPill.js',
    'components/motion/useOriginModalMotion.js',
    'components/motion/useGlassTiltSpotlight.js',
    'components/motion/WakeupNumber.jsx',
    'components/motion/index.js',
    'components/CustomSelect.jsx',
    'components/ToastProvider.jsx',
    'theme/squircleWorklet.js',
  ];

  for (const relPath of m1Files) {
    const absPath = path.join(SRC_ROOT, relPath);
    assert.equal(fs.existsSync(absPath), true, `Missing M1 file: ${relPath}`);
    const source = fs.readFileSync(absPath, 'utf8');
    const lang = relPath.endsWith('.jsx') ? 'jsx' : 'js';
    const result = await transformWithOxc(source, absPath, {
      lang,
      jsx: lang === 'jsx' ? { runtime: 'automatic' } : undefined,
    });
    assert.ok(result.code && result.code.length > 0, `Empty OXC output for ${relPath}`);

    const importMatches = source.matchAll(/from\s+['"](\.[^'"]+)['"]/g);
    for (const match of importMatches) {
      const target = path.resolve(path.dirname(absPath), match[1]);
      assert.equal(fs.existsSync(target), true, `Broken relative import "${match[1]}" in ${relPath}`);
    }

    assert.equal(source.includes('transition-all'), false, `${relPath} must not use transition-all`);
    assert.equal(source.includes('font-black'), false, `${relPath} must not use font-black`);
    assert.equal(source.includes('animate-pulse'), false, `${relPath} must not use animate-pulse`);
    assert.equal(source.includes('animate-ping'), false, `${relPath} must not use animate-ping`);
    assert.equal(EMOJI_RE.test(source), false, `${relPath} must not contain emojis`);
  }

  const motionCss = fs.readFileSync(path.join(SRC_ROOT, 'theme/motion.css'), 'utf8');
  assert.equal(/(@keyframes|animation(?:-name)?\s*:)\s*[^\n;]*(pulse|ping)/i.test(motionCss), false, 'motion.css must never define pulse/ping keyframes');
  assert.match(motionCss, /@keyframes af-beam-(?:turn|orbit)/);
});

test('M1-R5 Regression: computeTiltAndSpot and computeFlipTransform reject non-finite and negative rects without NaN', () => {
  const validRect = { left: 100, top: 200, width: 400, height: 300 };

  for (const [cx, cy, r] of [
    [Number.NaN, 250, validRect],
    [250, Number.NaN, validRect],
    [Number.POSITIVE_INFINITY, 250, validRect],
    [250, 250, { left: Number.NaN, top: 0, width: 400, height: 300 }],
    [250, 250, { left: 0, top: 0, width: Number.POSITIVE_INFINITY, height: 300 }],
    [250, 250, { left: 0, top: 0, width: -100, height: 300 }],
    [250, 250, { left: 0, top: 0, width: 100, height: -50 }],
  ]) {
    const spot = computeTiltAndSpot(cx, cy, r, 3.2);
    assert.equal(spot.spotX, '50%');
    assert.equal(spot.spotY, '50%');
    assert.equal(spot.tiltX, 0);
    assert.equal(spot.tiltY, 0);
    assert.equal(Number.isFinite(spot.tiltX), true);
    assert.equal(Number.isFinite(spot.tiltY), true);
  }

  for (const [origin, target] of [
    [{ left: Number.NaN, top: 0, width: 80, height: 32 }, validRect],
    [validRect, { left: Number.NaN, top: 0, width: 400, height: 300 }],
    [{ left: Number.POSITIVE_INFINITY, top: 0, width: Number.POSITIVE_INFINITY, height: 32 }, validRect],
    [{ left: 0, top: 0, width: 0, height: 0 }, validRect],
    [{ left: 0, top: 0, width: -20, height: 30 }, validRect],
    [validRect, { left: 0, top: 0, width: -400, height: 300 }],
  ]) {
    const flip = computeFlipTransform(origin, target);
    assert.equal(flip.hasOrigin, false);
    assert.equal(flip.dx, 0);
    assert.equal(flip.dy, 0);
    assert.equal(flip.sx, 0.94);
    assert.equal(flip.sy, 0.94);
    assert.ok(
      Number.isFinite(flip.dx) && Number.isFinite(flip.dy) && Number.isFinite(flip.sx) && Number.isFinite(flip.sy),
      'computeFlipTransform must never return NaN or Infinity'
    );
  }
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
  ];
  for (const key of keys) {
    prevDescriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  }

  const animateCalls = [];
  const focusCalls = [];

  class MiniNode {
    constructor(nodeType, nodeName) {
      this.nodeType = nodeType;
      this.nodeName = nodeName;
      this.ownerDocument = doc;
      this.parentNode = null;
      this.childNodes = [];
      this._listeners = new Map();
    }
    get firstChild() {
      return this.childNodes[0] || null;
    }
    get lastChild() {
      return this.childNodes[this.childNodes.length - 1] || null;
    }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx >= 0 ? this.parentNode.childNodes[idx + 1] || null : null;
    }
    get previousSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx > 0 ? this.parentNode.childNodes[idx - 1] || null : null;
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
        for (const c of [...child.childNodes]) {
          this.appendChild(c);
        }
        return child;
      }
      if (child.parentNode) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.nodeType === 11) {
        for (const c of [...child.childNodes]) {
          this.insertBefore(c, ref);
        }
        return child;
      }
      if (child.parentNode) {
        child.parentNode.removeChild(child);
      }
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
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    addEventListener(type, listener) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(listener);
    }
    removeEventListener(type, listener) {
      this._listeners.get(type)?.delete(listener);
    }
    dispatchEvent(event) {
      const list = this._listeners.get(event.type);
      if (list) {
        for (const listener of [...list]) listener(event);
      }
      return true;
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
      const rawStyle = {};
      this.style = new Proxy(rawStyle, {
        set(target, prop, val) {
          target[prop] = val;
          return true;
        },
        get(target, prop) {
          if (prop === 'setProperty') return (k, v) => { target[k] = v; };
          if (prop === 'removeProperty') return (k) => { delete target[k]; };
          return target[prop] ?? '';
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
    get className() {
      return this._className;
    }
    set className(val) {
      this._className = String(val || '');
    }
    get textContent() {
      if (this.childNodes.length === 0) return this._textContent;
      return this.childNodes.map((c) => c.textContent ?? c.nodeValue ?? '').join('');
    }
    set textContent(val) {
      this.childNodes = [];
      this._textContent = String(val ?? '');
    }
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
    hasAttribute(name) {
      return this.attributes.has(name);
    }
    matches(selector) {
      if (!selector) return false;
      const parts = selector.split(',').map((s) => s.trim());
      return parts.some((part) => {
        const attrMatch = part.match(/^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/);
        if (attrMatch) return this.getAttribute(attrMatch[1]) === attrMatch[2];
        if (part.startsWith('.')) return this.classList.contains(part.slice(1));
        return this.tagName.toLowerCase() === part.toLowerCase();
      });
    }
    closest(selector) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (cur.matches(selector)) return cur;
        cur = cur.parentNode;
      }
      return null;
    }
    querySelector(selector) {
      for (const child of this.childNodes) {
        if (child.nodeType === 1) {
          if (child.matches(selector)) return child;
          const nested = child.querySelector(selector);
          if (nested) return nested;
        }
      }
      return null;
    }
    querySelectorAll(selector) {
      const out = [];
      const walk = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 1) {
            if (child.matches(selector)) out.push(child);
            walk(child);
          }
        }
      };
      walk(this);
      return out;
    }
    focus(opts) {
      doc.activeElement = this;
      focusCalls.push({ el: this, opts });
    }
    getBoundingClientRect() {
      if (this.classList.contains('af-modal-card')) {
        return { left: 200, top: 120, width: 520, height: 360, right: 720, bottom: 480 };
      }
      return { left: 40, top: 40, width: 120, height: 36, right: 160, bottom: 76 };
    }
    animate(keyframes, options) {
      const anim = {
        el: this,
        keyframes,
        options,
        onfinish: null,
        cancel() {},
        finish() {
          if (typeof this.onfinish === 'function') this.onfinish();
        },
      };
      animateCalls.push(anim);
      return anim;
    }
  }

  class MiniHTMLElement extends MiniElement {}

  const doc = {
    nodeType: 9,
    nodeName: '#document',
    ownerDocument: null,
    defaultView: null,
    _listeners: new Map(),
    documentElement: null,
    body: null,
    activeElement: null,
    createElement(tag) {
      return new MiniHTMLElement(tag);
    },
    createElementNS(_ns, tag) {
      return new MiniHTMLElement(tag);
    },
    createTextNode(text) {
      const node = new MiniNode(3, '#text');
      node.nodeValue = String(text ?? '');
      node.textContent = node.nodeValue;
      return node;
    },
    createComment(text) {
      const node = new MiniNode(8, '#comment');
      node.nodeValue = String(text ?? '');
      return node;
    },
    createDocumentFragment() {
      return new MiniNode(11, '#document-fragment');
    },
    addEventListener(type, listener) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      this._listeners.get(type)?.delete(listener);
    },
    querySelector(sel) {
      return this.body.querySelector(sel);
    },
  };
  doc.documentElement = new MiniHTMLElement('html');
  doc.documentElement.parentNode = doc;
  doc.body = new MiniHTMLElement('body');
  doc.documentElement.appendChild(doc.body);
  doc.activeElement = doc.body;

  class MiniHTMLIFrameElement extends MiniHTMLElement {}

  const win = {
    document: doc,
    HTMLIFrameElement: MiniHTMLIFrameElement,
    HTMLElement: MiniHTMLElement,
    Element: MiniElement,
    Node: MiniNode,
    getComputedStyle: () => ({}),
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    removeEventListener() {},
  };
  doc.defaultView = win;

  Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'node-test' } });
  Object.defineProperty(globalThis, 'Node', { configurable: true, value: MiniNode });
  Object.defineProperty(globalThis, 'Element', { configurable: true, value: MiniElement });
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: MiniHTMLElement });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });

  return Promise.resolve()
    .then(() => fn({ doc, animateCalls, focusCalls }))
    .finally(() => {
      for (const key of keys) {
        const desc = prevDescriptors.get(key);
        if (desc) {
          Object.defineProperty(globalThis, key, desc);
        } else {
          delete globalThis[key];
        }
      }
    });
}

test('M1-R5 Regression: Modal open (false -> true), conditional mount (open={true}), and high-mode focus restoration', async () => {
  await withMiniDom(async ({ doc, animateCalls, focusCalls }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);

    function Harness({ open, performanceMode = 'high', conditional = false }) {
      return React.createElement(
        ThemeContext.Provider,
        { value: { performanceMode } },
        React.createElement(
          ModalOriginProvider,
          null,
          React.createElement(
            'button',
            { type: 'button', 'data-testid': 'open-trigger' },
            'Open Modal'
          ),
          conditional
            ? open
              ? React.createElement(
                  Modal,
                  { open: true, onClose: () => {}, title: 'Conditional Modal' },
                  React.createElement('p', null, 'Body')
                )
              : null
            : React.createElement(
                Modal,
                { open, onClose: () => {}, title: 'Persistent Modal' },
                React.createElement('p', null, 'Body')
              )
        )
      );
    }

    // 1. Mount closed, focus trigger, then transition open: false -> true in high mode
    await React.act(async () => {
      root.render(React.createElement(Harness, { open: false, performanceMode: 'high' }));
    });
    const triggerEl = container.querySelector('button');
    assert.ok(triggerEl, 'trigger button must be mounted');
    triggerEl.focus({ preventScroll: true });
    focusCalls.length = 0;
    animateCalls.length = 0;

    await React.act(async () => {
      root.render(React.createElement(Harness, { open: true, performanceMode: 'high' }));
    });

    assert.equal(animateCalls.length, 1, 'open: false -> true in high mode must invoke cardEl.animate once');
    assert.equal(animateCalls[0].options.duration, 280);
    assert.ok(animateCalls[0].el.classList.contains('af-modal-card'));

    // Toggling performanceMode while already open must NOT replay the entrance animation
    await React.act(async () => {
      root.render(React.createElement(Harness, { open: true, performanceMode: 'concise' }));
    });
    await React.act(async () => {
      root.render(React.createElement(Harness, { open: true, performanceMode: 'high' }));
    });
    assert.equal(animateCalls.length, 1, 'toggling performanceMode while already open must not replay entrance animation');

    // 2. Focus an inner control (the Close button inside [role="dialog"]), then close in high mode
    const dialogEl = container.querySelector('[role="dialog"]');
    assert.ok(dialogEl, 'dialog must be mounted');
    const closeBtn = dialogEl.querySelector('button');
    assert.ok(closeBtn, 'close button inside dialog must exist');
    closeBtn.focus();
    assert.equal(doc.activeElement, closeBtn);
    focusCalls.length = 0;

    await React.act(async () => {
      root.render(React.createElement(Harness, { open: false, performanceMode: 'high' }));
    });

    assert.equal(animateCalls.length, 2, 'close in high mode must invoke cardEl.animate for reverse retract');
    assert.equal(animateCalls[1].options.duration, 140);

    // Wait for finalizeClose timer (145ms) + queueMicrotask focus restoration
    await React.act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 180));
    });

    assert.equal(container.querySelector('[role="dialog"]'), null, 'dialog must unmount after close animation');
    assert.equal(focusCalls.length, 1, 'focus must be restored to triggerEl in high mode');
    assert.equal(focusCalls[0].el, triggerEl);
    assert.deepEqual(focusCalls[0].opts, { preventScroll: true });
    assert.equal(doc.activeElement, triggerEl);

    // 3. Conditionally mounted <Modal open={true} /> must capture trigger, animate on mount, and restore focus on close
    function ConditionalHarness({ mounted, modalOpen }) {
      return React.createElement(
        ThemeContext.Provider,
        { value: { performanceMode: 'high' } },
        React.createElement(
          ModalOriginProvider,
          null,
          React.createElement('button', { type: 'button', 'data-testid': 'cond-trigger' }, 'Open Conditional'),
          mounted
            ? React.createElement(
                Modal,
                { open: modalOpen, onClose: () => {}, title: 'Conditional Modal' },
                React.createElement('p', null, 'Body')
              )
            : null
        )
      );
    }

    await React.act(async () => {
      root.render(React.createElement(ConditionalHarness, { mounted: false, modalOpen: false }));
    });
    const condTrigger = container.querySelector('button');
    condTrigger.focus({ preventScroll: true });
    animateCalls.length = 0;
    focusCalls.length = 0;

    await React.act(async () => {
      root.render(React.createElement(ConditionalHarness, { mounted: true, modalOpen: true }));
    });
    assert.equal(animateCalls.length, 1, 'conditionally mounted <Modal open={true} /> must invoke cardEl.animate');
    assert.equal(animateCalls[0].options.duration, 280);

    const condDialog = container.querySelector('[role="dialog"]');
    const condCloseBtn = condDialog.querySelector('button');
    condCloseBtn.focus();
    focusCalls.length = 0;

    await React.act(async () => {
      root.render(React.createElement(ConditionalHarness, { mounted: true, modalOpen: false }));
    });
    await React.act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 180));
    });
    assert.equal(focusCalls.length, 1, 'conditionally mounted <Modal open={true} /> must restore focus to trigger on close');
    assert.equal(focusCalls[0].el, condTrigger);
    assert.deepEqual(focusCalls[0].opts, { preventScroll: true });

    await React.act(async () => {
      root.unmount();
    });
  });
});

test('M1-R4 Regression: ToastProvider capsule, Select scroll container, and Switch className deduplication', async () => {
  // Switch without label + with description must not duplicate className onto <button role="switch">
  const switchMarkup = renderToStaticMarkup(
    React.createElement(Switch, {
      checked: true,
      description: 'Only description',
      className: 'custom-outer-only',
    })
  );
  const matches = switchMarkup.match(/custom-outer-only/g) || [];
  assert.equal(matches.length, 1, 'Switch className must appear once on wrapper div when description is set without label');

  // Select and CustomSelect must keep overflow-hidden on outer dropdown and scrollable max-h-64 overflow-y-auto inner wrapper
  for (const rel of ['components/ui/Select.jsx', 'components/CustomSelect.jsx']) {
    const src = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf8');
    assert.match(src, /af-select-dropdown[\s\S]*overflow-hidden/);
    assert.match(src, /max-h-64\s+overflow-y-auto\s+p-1/);
  }

  // ToastProvider must use af-lg-capsule WITHOUT af-glass and include max-w / break-words
  const toastSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ToastProvider.jsx'), 'utf8');
  assert.match(toastSrc, /af-lg-capsule\s+af-popover-enter/);
  assert.equal(/\baf-glass\b/.test(toastSrc), false, 'ToastProvider must not combine af-glass with af-lg-capsule');
  assert.match(toastSrc, /max-w-\[calc\(100vw-2rem\)\]/);
  assert.match(toastSrc, /break-words/);

  // Verify mounted ToastProvider DOM classes
  await withMiniDom(async ({ doc }) => {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const root = createRoot(container);
    let triggerToast = null;

    function ToastProbe() {
      const { addToast } = useToast();
      triggerToast = addToast;
      return null;
    }

    await React.act(async () => {
      root.render(
        React.createElement(ToastProvider, null, React.createElement(ToastProbe))
      );
    });
    await React.act(async () => {
      triggerToast({ message: 'A very long toast message', type: 'info', duration: 0 });
    });

    const toastEl = container.querySelector('[role="status"]');
    assert.ok(toastEl, 'toast element must render');
    assert.equal(toastEl.classList.contains('af-lg-capsule'), true);
    assert.equal(toastEl.classList.contains('af-glass'), false);

    await React.act(async () => {
      root.unmount();
    });
  });
});
