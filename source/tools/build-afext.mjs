#!/usr/bin/env node
/**
 * AstraFlux-HUB `.afext` Extension Compiler, Verifier & Packager CLI (SDK v1)
 *
 * Programmatic API:
 *   import { buildExtensionPackage, generateRegistryIndex } from './tools/build-afext.mjs';
 *
 * CLI Usage:
 *   node tools/build-afext.mjs <extDir> [--out <file>] [--out-dir <dir>] [--key <pem>] [--skip-verify] [--json]
 *   node tools/build-afext.mjs --all [--out-dir <dir>] [--key <pem>] [--skip-verify] [--base-url <url>] [--mirror-url <url>] [--json]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build as viteBuild } from 'vite';

import { verifyExtension } from './verify-ext.mjs';

const require = createRequire(import.meta.url);
const { packExtensionDirectory } = require('../electron/extensionManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..');
const DEFAULT_OUT_DIR = path.join(SOURCE_ROOT, 'dist-extensions');
const DEFAULT_MODULES_DIR = path.join(SOURCE_ROOT, 'src', 'modules');

export const DEFAULT_ALL_EXTENSION_IDS = Object.freeze([
  'sparklink-keyboard',
  'mchose-keyboard',
  'mchose-mouse',
  'via-keyboard',
  'zmk-keyboard',
  'feat-auto-switch',
  'feat-gif-lighting',
  'feat-rgb-sync',
]);

export const DEFAULT_DOWNLOAD_BASE_URL =
  'https://github.com/OpenFlux-Hub/extension-registry/releases/latest/download';
export const DEFAULT_MIRROR_BASE_URL =
  'https://cnb.cool/OpenFlux-Hub/extension-registry/-/releases/latest/download';

const VIRTUAL_REACT_ID = '\0astraflux:host-shared/react';
const VIRTUAL_JSX_RUNTIME_ID = '\0astraflux:host-shared/jsx-runtime';
const VIRTUAL_JSX_DEV_RUNTIME_ID = '\0astraflux:host-shared/jsx-dev-runtime';
const VIRTUAL_UIKIT_ID = '\0astraflux:host-shared/ui-kit';
const VIRTUAL_LUCIDE_ID = '\0astraflux:host-shared/lucide-react';

const REACT_HOOK_EXPORTS = [
  'cloneElement',
  'createContext',
  'createElement',
  'createRef',
  'forwardRef',
  'isValidElement',
  'memo',
  'startTransition',
  'use',
  'useActionState',
  'useCallback',
  'useContext',
  'useDebugValue',
  'useDeferredValue',
  'useEffect',
  'useId',
  'useImperativeHandle',
  'useInsertionEffect',
  'useLayoutEffect',
  'useMemo',
  'useOptimistic',
  'useReducer',
  'useRef',
  'useState',
  'useSyncExternalStore',
  'useTransition',
];

const UI_KIT_EXPORTS = [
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
  'DriverWorkspaceShell',
  'SettingGroup',
  'SettingRow',
  'ToggleSetting',
  'OptionChipGroup',
  'BatteryPill',
  'SliderSetting',
  'SegmentedPill',
  'FloatingTooltip',
  'KeyboardMatrixWidget',
  'TravelSliderWidget',
  'ColorPicker2DWidget',
  'PollingRateControl',
  'VerticalTravelSlider',
  'InlineNumberBadge',
  'LiquidMenuPortal',
  'LuminousMicroBadge',
  'HairlineDivider',
  'GlassEffectContainer',
  'GlassButton',
  'HostWorkspaceChromeContext',
  'HostWorkspaceChromeProvider',
  'KeyTravelIndicator',
  'MagneticSwitchVisualizer',
  'AdvancedKeyDemoStage',
  'ADVANCED_KEY_SCENARIOS',
  'SparkKeyPickerDeck',
  'SPARK_FULL_104_COORDINATES',
  'HostOverlayPortal',
];

const SAFE_JS_IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const JS_RESERVED_WORDS = new Set([
  'default',
  'class',
  'function',
  'var',
  'let',
  'const',
  'import',
  'export',
  'return',
  'delete',
  'void',
  'typeof',
  'new',
  'in',
  'instanceof',
  'switch',
  'case',
  'break',
  'continue',
  'for',
  'while',
  'do',
  'if',
  'else',
  'try',
  'catch',
  'finally',
  'throw',
  'with',
  'yield',
  'await',
  'enum',
  'super',
  'this',
  'true',
  'false',
  'null',
]);

let cachedLucideExportNames = null;

async function getLucideExportNames() {
  if (cachedLucideExportNames) return cachedLucideExportNames;
  try {
    const lucideMod = await import('lucide-react');
    cachedLucideExportNames = Object.keys(lucideMod)
      .filter((key) => SAFE_JS_IDENT_RE.test(key) && !JS_RESERVED_WORDS.has(key))
      .sort();
  } catch {
    cachedLucideExportNames = [
      'AlertCircle',
      'AlertTriangle',
      'Check',
      'Copy',
      'Crosshair',
      'Film',
      'FolderOpen',
      'Gauge',
      'Home',
      'Image',
      'Keyboard',
      'Layers',
      'Mouse',
      'Play',
      'Repeat',
      'RotateCcw',
      'Sliders',
      'Sparkles',
      'Square',
      'Sun',
      'Trash2',
      'Upload',
      'Zap',
    ];
  }
  return cachedLucideExportNames;
}

function isUiKitSpecifier(source, importer) {
  if (!source || typeof source !== 'string') return false;
  if (
    source === '@openflux/ui-kit' ||
    source === '@openflux/ui-kit/index.js' ||
    source === '@astraflux/ui-kit' ||
    source === '@astraflux/ui-kit/index.js'
  ) {
    return true;
  }
  const normalized = source.replace(/\\/g, '/');
  if (/(?:^|\/)ui-kit(?:\/index\.(?:js|mjs|jsx|ts|tsx))?$/.test(normalized)) {
    if (importer && normalized.startsWith('.')) {
      const resolved = path.resolve(path.dirname(importer), source).replace(/\\/g, '/');
      if (/(?:^|\/)ui-kit(?:\/index\.(?:js|mjs|jsx|ts|tsx))?$/.test(resolved)) {
        return true;
      }
    }
    return true;
  }
  return false;
}

function buildVirtualReactModule() {
  const hookDecls = REACT_HOOK_EXPORTS.map(
    (name) =>
      `export const ${name} = /*#__PURE__*/ (...args) => _requireReact(${JSON.stringify(name)})[${JSON.stringify(name)}](...args);`
  ).join('\n');

  return `
const _FALLBACK_SYMBOLS = {
  Fragment: Symbol.for('react.fragment'),
  Suspense: Symbol.for('react.suspense'),
  StrictMode: Symbol.for('react.strict_mode'),
  Profiler: Symbol.for('react.profiler'),
};

class _FallbackComponent {
  constructor(props) {
    this.props = props;
    this.state = {};
  }
  setState() {}
  render() {
    return null;
  }
}

function _getReact() {
  const shared = globalThis.__ASTRAFLUX_HOST_SHARED__;
  return shared && shared.React ? shared.React : null;
}

function _requireReact(member) {
  const r = _getReact();
  if (!r) {
    throw new Error('[AstraFlux-HUB] Missing globalThis.__ASTRAFLUX_HOST_SHARED__.React for React.' + member);
  }
  return r;
}

function _fallbackLazy(factory) {
  function DeferredLazyComponent(props) {
    const r = _requireReact('lazy');
    if (!DeferredLazyComponent._inner) {
      DeferredLazyComponent._inner = r.lazy(factory);
    }
    return r.createElement(DeferredLazyComponent._inner, props);
  }
  return DeferredLazyComponent;
}

export const lazy = /*#__PURE__*/ (factory) => {
  const r = _getReact();
  if (r && typeof r.lazy === 'function') {
    return r.lazy(factory);
  }
  return _fallbackLazy(factory);
};

${hookDecls}

export const Fragment = /*#__PURE__*/ (_getReact()?.Fragment ?? _FALLBACK_SYMBOLS.Fragment);
export const Suspense = /*#__PURE__*/ (_getReact()?.Suspense ?? _FALLBACK_SYMBOLS.Suspense);
export const StrictMode = /*#__PURE__*/ (_getReact()?.StrictMode ?? _FALLBACK_SYMBOLS.StrictMode);
export const Profiler = /*#__PURE__*/ (_getReact()?.Profiler ?? _FALLBACK_SYMBOLS.Profiler);
export const Component = /*#__PURE__*/ (_getReact()?.Component ?? _FallbackComponent);
export const PureComponent = /*#__PURE__*/ (_getReact()?.PureComponent ?? _FallbackComponent);
export const Children = /*#__PURE__*/ (_getReact()?.Children ?? {});
export const version = /*#__PURE__*/ (_getReact()?.version ?? '19.0.0');

const _HostReact = new Proxy(
  {},
  {
    get(_target, prop) {
      const r = _getReact();
      if (r && prop in r) {
        return r[prop];
      }
      if (prop === 'Component' || prop === 'PureComponent') return _FallbackComponent;
      if (prop === 'lazy') return _fallbackLazy;
      if (prop in _FALLBACK_SYMBOLS) return _FALLBACK_SYMBOLS[prop];
      return undefined;
    },
    has(_target, prop) {
      const r = _getReact();
      return Boolean(r && prop in r);
    },
  }
);

export default _HostReact;
`;
}

function buildVirtualJsxRuntimeModule() {
  return `
function _getSharedReact() {
  const shared = globalThis.__ASTRAFLUX_HOST_SHARED__;
  const r = shared && shared.React;
  if (!r || typeof r.createElement !== 'function') {
    throw new Error('[AstraFlux-HUB] Missing globalThis.__ASTRAFLUX_HOST_SHARED__.React for JSX runtime');
  }
  return r;
}

function _createJsx(type, config, maybeKey, isStaticChildren) {
  const r = _getSharedReact();
  const src = config && typeof config === 'object' ? config : {};
  const props = {};
  let hasChildren = false;
  let children;

  for (const key in src) {
    if (Object.prototype.hasOwnProperty.call(src, key)) {
      if (key === 'children') {
        hasChildren = true;
        children = src.children;
      } else {
        props[key] = src[key];
      }
    }
  }

  if (maybeKey !== undefined) {
    props.key = '' + maybeKey;
  }

  if (!hasChildren) {
    return r.createElement(type, props);
  }
  if (isStaticChildren && Array.isArray(children)) {
    return r.createElement(type, props, ...children);
  }
  return r.createElement(type, props, children);
}

export function jsx(type, config, maybeKey) {
  return _createJsx(type, config, maybeKey, false);
}

export function jsxs(type, config, maybeKey) {
  return _createJsx(type, config, maybeKey, true);
}

export function jsxDEV(type, config, maybeKey, isStaticChildren) {
  return _createJsx(type, config, maybeKey, Boolean(isStaticChildren));
}

export const Fragment =
  /*#__PURE__*/ (globalThis.__ASTRAFLUX_HOST_SHARED__?.React?.Fragment ??
  Symbol.for('react.fragment'));

export default { jsx, jsxs, jsxDEV, Fragment };
`;
}

function buildVirtualSharedBagModule(bagKey, exportNames) {
  const decls = exportNames
    .map(
      (name) =>
        `export const ${name} = /*#__PURE__*/ _resolveShared(${JSON.stringify(name)});`
    )
    .join('\n');

  return `
function _getBag() {
  const shared = globalThis.__ASTRAFLUX_HOST_SHARED__;
  return shared && shared[${JSON.stringify(bagKey)}] ? shared[${JSON.stringify(bagKey)}] : null;
}

function _resolveShared(name) {
  const bag = _getBag();
  if (bag && bag[name] !== undefined) {
    return bag[name];
  }
  return function DeferredHostSharedComponent(props) {
    const liveBag = _getBag();
    const Comp = liveBag && liveBag[name];
    const r = globalThis.__ASTRAFLUX_HOST_SHARED__ && globalThis.__ASTRAFLUX_HOST_SHARED__.React;
    if (!Comp || !r || typeof r.createElement !== 'function') {
      throw new Error('[AstraFlux-HUB] Missing globalThis.__ASTRAFLUX_HOST_SHARED__.' + ${JSON.stringify(bagKey)} + '.' + name);
    }
    return r.createElement(Comp, props);
  };
}

${decls}

const _HostBagProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      const bag = _getBag();
      return bag ? bag[prop] : undefined;
    },
  }
);

export default _HostBagProxy;
`;
}

export function createHostSharedVitePlugin(lucideExportNames) {
  return {
    name: 'astraflux-host-shared-externals',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === 'react') return VIRTUAL_REACT_ID;
      if (source === 'react/jsx-runtime') return VIRTUAL_JSX_RUNTIME_ID;
      if (source === 'react/jsx-dev-runtime') return VIRTUAL_JSX_DEV_RUNTIME_ID;
      if (source === 'lucide-react') return VIRTUAL_LUCIDE_ID;
      if (isUiKitSpecifier(source, importer)) return VIRTUAL_UIKIT_ID;
      return null;
    },
    load(id) {
      if (id === VIRTUAL_REACT_ID) return buildVirtualReactModule();
      if (id === VIRTUAL_JSX_RUNTIME_ID || id === VIRTUAL_JSX_DEV_RUNTIME_ID) {
        return buildVirtualJsxRuntimeModule();
      }
      if (id === VIRTUAL_UIKIT_ID) {
        return buildVirtualSharedBagModule('uiKit', UI_KIT_EXPORTS);
      }
      if (id === VIRTUAL_LUCIDE_ID) {
        return buildVirtualSharedBagModule('lucideReact', lucideExportNames);
      }
      return null;
    },
  };
}

export function formatSizeLabel(sizeBytes) {
  const bytes = Number(sizeBytes);
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${Math.round(bytes)} B`;
}

function resolveSourceEntry(extDir, diskManifest) {
  const candidates = [];
  if (diskManifest && typeof diskManifest.sourceEntry === 'string' && diskManifest.sourceEntry.trim()) {
    candidates.push(diskManifest.sourceEntry.trim().replace(/^\.\//, ''));
  }
  if (diskManifest && typeof diskManifest.entry === 'string' && diskManifest.entry.trim()) {
    candidates.push(diskManifest.entry.trim().replace(/^\.\//, ''));
  }
  candidates.push('index.js', 'index.mjs', 'index.jsx', 'src/index.js', 'src/index.jsx', 'entry.mjs');

  for (const rel of candidates) {
    const abs = path.resolve(extDir, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return abs;
    }
  }

  throw new Error(
    `Unable to locate extension entry file in "${extDir}" (checked: ${candidates.join(', ')})`
  );
}

function clonePlainJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizePackagedManifest(rawManifest) {
  if (!rawManifest || typeof rawManifest !== 'object' || Array.isArray(rawManifest)) {
    throw new Error('Extension manifest must be a plain JSON object');
  }
  const cloned = clonePlainJson(rawManifest);
  cloned.sdkApiVersion = cloned.sdkApiVersion ?? 1;
  cloned.entry = './entry.mjs';
  if (!Array.isArray(cloned.permissions)) {
    cloned.permissions = cloned.type === 'device' ? ['webhid', 'storage', 'notify'] : ['storage'];
  }
  return cloned;
}

function copyStaticSubdirectories(extDir, stagingDir) {
  const staticFolders = ['assets', 'devices'];
  for (const folder of staticFolders) {
    const srcFolder = path.join(extDir, folder);
    if (fs.existsSync(srcFolder) && fs.statSync(srcFolder).isDirectory()) {
      fs.cpSync(srcFolder, path.join(stagingDir, folder), { recursive: true });
    }
  }
}

function resolvePrivateKeyPem(options = {}) {
  if (options.privateKeyPem) {
    return options.privateKeyPem;
  }
  if (options.privateKeyPath) {
    return fs.readFileSync(path.resolve(options.privateKeyPath), 'utf8');
  }
  if (process.env.AFEXT_PRIVATE_KEY_PEM && process.env.AFEXT_PRIVATE_KEY_PEM.trim()) {
    return process.env.AFEXT_PRIVATE_KEY_PEM;
  }
  if (process.env.AFEXT_PRIVATE_KEY_PATH && process.env.AFEXT_PRIVATE_KEY_PATH.trim()) {
    return fs.readFileSync(path.resolve(process.env.AFEXT_PRIVATE_KEY_PATH), 'utf8');
  }
  return null;
}

function deriveVidPidHints(manifest, mockDevices = []) {
  if (Array.isArray(manifest.vidPidHints) && manifest.vidPidHints.length > 0) {
    return clonePlainJson(manifest.vidPidHints);
  }
  if (manifest.type !== 'device') {
    return [];
  }

  const labelByPair = new Map();
  const collectLabels = (list) => {
    if (!Array.isArray(list)) return;
    for (const dev of list) {
      if (!dev || typeof dev !== 'object') continue;
      if (typeof dev.vendorId === 'number' && typeof dev.productId === 'number') {
        const key = `${dev.vendorId}:${dev.productId}`;
        if (typeof dev.displayName === 'string' && dev.displayName.trim()) {
          labelByPair.set(key, dev.displayName.trim());
        }
      }
      if (Array.isArray(dev.companions)) {
        collectLabels(dev.companions);
      }
    }
  };
  collectLabels(mockDevices);

  const hints = [];
  const seen = new Set();
  const addHint = (vendorId, productId, fallbackLabel) => {
    if (typeof vendorId !== 'number' || typeof productId !== 'number') return;
    const pairKey = `${vendorId}:${productId}`;
    if (seen.has(pairKey)) return;
    seen.add(pairKey);
    const label =
      labelByPair.get(pairKey) ||
      fallbackLabel ||
      `${manifest.name || manifest.id} (0x${vendorId.toString(16).toUpperCase().padStart(4, '0')}:0x${productId.toString(16).toUpperCase().padStart(4, '0')})`;
    hints.push({ vendorId, productId, label });
  };

  for (const filter of Array.isArray(manifest.hidFilters) ? manifest.hidFilters : []) {
    if (filter && typeof filter === 'object') {
      addHint(filter.vendorId, filter.productId, filter.label);
    }
  }
  for (const filter of Array.isArray(manifest.companionFilters) ? manifest.companionFilters : []) {
    if (filter && typeof filter === 'object') {
      addHint(filter.vendorId, filter.productId, filter.label);
    }
  }
  for (const [pairKey, label] of labelByPair.entries()) {
    const [vidStr, pidStr] = pairKey.split(':');
    addHint(Number(vidStr), Number(pidStr), label);
  }

  return hints;
}

/**
 * Compile an extension source directory into a single-file ESM `entry.mjs`,
 * validate it via `verify-ext.mjs` (unless `skipVerify: true`), and pack it into a `.afext` archive.
 *
 * @param {string} extDir
 * @param {{
 *   outFile?: string,
 *   outDir?: string,
 *   privateKeyPem?: string,
 *   privateKeyPath?: string,
 *   skipVerify?: boolean,
 *   minify?: boolean,
 * }} [options]
 * @returns {Promise<{
 *   id: string,
 *   version: string,
 *   type: 'device' | 'feature',
 *   archivePath: string,
 *   sha256: string,
 *   sizeBytes: number,
 *   sizeLabel: string,
 *   signature: string | null,
 *   manifest: object,
 *   vidPidHints: Array<{ vendorId: number, productId: number, label: string }>
 * }>}
 */
export async function buildExtensionPackage(extDir, options = {}) {
  if (!extDir || typeof extDir !== 'string') {
    throw new Error('buildExtensionPackage requires an extension source directory path');
  }

  const resolvedExtDir = path.resolve(extDir);
  if (!fs.existsSync(resolvedExtDir) || !fs.statSync(resolvedExtDir).isDirectory()) {
    throw new Error(`Extension source directory does not exist: ${resolvedExtDir}`);
  }

  const {
    outFile = null,
    outDir = DEFAULT_OUT_DIR,
    skipVerify = false,
    minify = false,
  } = options;

  const privateKeyPem = resolvePrivateKeyPem(options);
  const diskManifestPath = path.join(resolvedExtDir, 'manifest.json');
  let diskManifest = null;
  if (fs.existsSync(diskManifestPath)) {
    try {
      diskManifest = JSON.parse(fs.readFileSync(diskManifestPath, 'utf8'));
    } catch (err) {
      throw new Error(
        `Invalid manifest.json in "${resolvedExtDir}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const sourceEntryPath = resolveSourceEntry(resolvedExtDir, diskManifest);
  const lucideExportNames = await getLucideExportNames();
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'afext-stage-'));

  try {
    await viteBuild({
      configFile: false,
      root: SOURCE_ROOT,
      publicDir: false,
      logLevel: 'silent',
      define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
      },
      resolve: {
        dedupe: ['react', 'lucide-react'],
      },
      plugins: [createHostSharedVitePlugin(lucideExportNames)],
      build: {
        outDir: stagingDir,
        emptyOutDir: true,
        copyPublicDir: false,
        sourcemap: false,
        minify,
        cssCodeSplit: false,
        lib: {
          entry: sourceEntryPath,
          formats: ['es'],
          fileName: () => 'entry.mjs',
        },
        rolldownOptions: {
          output: {
            entryFileNames: 'entry.mjs',
            codeSplitting: false,
          },
        },
      },
    });

    const compiledEntryPath = path.join(stagingDir, 'entry.mjs');
    if (!fs.existsSync(compiledEntryPath)) {
      throw new Error(`Vite build did not produce entry.mjs for "${resolvedExtDir}"`);
    }

    // Load compiled entry once to extract manifest (when manifest.json absent) and mockDevices hints
    let compiledModule = null;
    try {
      const cacheBust = `?afextBuild=${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const ns = await import(`${pathToFileURL(compiledEntryPath).href}${cacheBust}`);
      const defaultObj = ns && ns.default && typeof ns.default === 'object' ? ns.default : null;
      compiledModule = defaultObj ? { ...ns, ...defaultObj } : ns;
    } catch (err) {
      if (!diskManifest) {
        throw new Error(
          `Failed to load compiled entry.mjs to extract manifest from "${resolvedExtDir}": ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }

    const rawManifest = diskManifest || compiledModule?.manifest || null;
    if (!rawManifest) {
      throw new Error(
        `No manifest.json found and entry module did not export "manifest" in "${resolvedExtDir}"`
      );
    }

    const packagedManifest = normalizePackagedManifest(rawManifest);
    fs.writeFileSync(
      path.join(stagingDir, 'manifest.json'),
      `${JSON.stringify(packagedManifest, null, 2)}\n`,
      'utf8'
    );

    copyStaticSubdirectories(resolvedExtDir, stagingDir);

    // Mandatory SDK v1 compliance & security gate prior to packing
    if (!skipVerify) {
      const report = await verifyExtension(stagingDir);
      if (!report.pass) {
        const errSummary = report.errors.join('; ') || 'unknown verification failure';
        throw new Error(
          `Extension "${packagedManifest.id || resolvedExtDir}" failed verify-ext.mjs gate: ${errSummary}`
        );
      }
    }

    const resolvedArchivePath = outFile
      ? path.resolve(outFile)
      : path.resolve(outDir, `${packagedManifest.id}-${packagedManifest.version}.afext`);

    const packed = packExtensionDirectory(stagingDir, resolvedArchivePath, {
      privateKeyPem,
      compress: true,
    });

    const vidPidHints = deriveVidPidHints(packagedManifest, compiledModule?.mockDevices);

    return {
      id: packed.id,
      version: packed.version,
      type: packagedManifest.type,
      archivePath: packed.outPath,
      sha256: packed.sha256,
      sizeBytes: packed.sizeBytes,
      sizeLabel: formatSizeLabel(packed.sizeBytes),
      signature: packed.signature,
      manifest: packagedManifest,
      vidPidHints,
    };
  } finally {
    try {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    } catch {
      // Best-effort staging cleanup
    }
  }
}

/**
 * Generate a standard SDK v1 `registry.json` index object from build package results.
 *
 * @param {Array<object>} packageResults
 * @param {{
 *   downloadBaseUrl?: string,
 *   mirrorBaseUrl?: string,
 *   updatedAt?: string,
 * }} [options]
 */
export function generateRegistryIndex(packageResults, options = {}) {
  const list = Array.isArray(packageResults) ? packageResults : [];
  const nowIso = options.updatedAt || new Date().toISOString();
  const dateOnly = nowIso.slice(0, 10);
  const downloadBase = String(options.downloadBaseUrl || DEFAULT_DOWNLOAD_BASE_URL).replace(/\/+$/, '');
  const mirrorBase = String(options.mirrorBaseUrl || DEFAULT_MIRROR_BASE_URL).replace(/\/+$/, '');

  const extensions = list.map((pkg) => {
    const manifest = pkg.manifest || {};
    const fileName = pkg.archivePath
      ? path.basename(pkg.archivePath)
      : `${pkg.id}-${pkg.version}.afext`;

    const entry = {
      id: pkg.id || manifest.id,
      type: pkg.type || manifest.type,
      name: manifest.name || pkg.id,
      vendor: manifest.vendor || (manifest.type === 'feature' ? 'astraflux' : 'community'),
      category: manifest.category || (manifest.type === 'feature' ? 'feature' : 'other'),
      version: pkg.version || manifest.version,
      sdkApiVersion: manifest.sdkApiVersion ?? 1,
      minHubVersion: manifest.minHubVersion || '1.3.0',
      entry: manifest.entry || './entry.mjs',
      sizeBytes: pkg.sizeBytes,
      sizeLabel: pkg.sizeLabel || formatSizeLabel(pkg.sizeBytes),
      sha256: pkg.sha256,
      signature: pkg.signature || null,
      verified: Boolean(pkg.signature),
      downloadUrl: `${downloadBase}/${fileName}`,
      mirrorUrl: `${mirrorBase}/${fileName}`,
      vidPidHints: Array.isArray(pkg.vidPidHints)
        ? clonePlainJson(pkg.vidPidHints)
        : deriveVidPidHints(manifest),
      provides: Array.isArray(manifest.provides) ? [...manifest.provides] : [],
      requires: Array.isArray(manifest.requires) ? [...manifest.requires] : [],
      permissions: Array.isArray(manifest.permissions) ? [...manifest.permissions] : [],
      author: manifest.author || 'OpenFlux Hub Community',
      license: manifest.license || 'MIT',
      updatedAt: dateOnly,
    };

    if (typeof manifest.supportMode === 'string' && manifest.supportMode.trim()) {
      entry.supportMode = manifest.supportMode.trim();
    }

    if (typeof manifest.description === 'string' && manifest.description.trim()) {
      entry.description = manifest.description.trim();
    }

    return entry;
  });

  return {
    registryVersion: 1,
    updatedAt: nowIso,
    extensions,
  };
}

function parseCliArgs(argv) {
  const opts = {
    help: false,
    all: false,
    extDir: null,
    outFile: null,
    outDir: DEFAULT_OUT_DIR,
    registryOut: null,
    privateKeyPath: null,
    skipVerify: false,
    downloadBaseUrl: DEFAULT_DOWNLOAD_BASE_URL,
    mirrorBaseUrl: DEFAULT_MIRROR_BASE_URL,
    json: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--skip-verify') {
      opts.skipVerify = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else if ((arg === '--out' || arg === '-o') && argv[i + 1]) {
      opts.outFile = argv[i + 1];
      i += 1;
    } else if (arg === '--out-dir' && argv[i + 1]) {
      opts.outDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--registry-out' && argv[i + 1]) {
      opts.registryOut = path.resolve(argv[i + 1]);
      i += 1;
    } else if ((arg === '--key' || arg === '-k') && argv[i + 1]) {
      opts.privateKeyPath = argv[i + 1];
      i += 1;
    } else if (arg === '--base-url' && argv[i + 1]) {
      opts.downloadBaseUrl = argv[i + 1];
      i += 1;
    } else if (arg === '--mirror-url' && argv[i + 1]) {
      opts.mirrorBaseUrl = argv[i + 1];
      i += 1;
    } else if (!arg.startsWith('-') && !opts.extDir) {
      opts.extDir = arg;
    }
  }

  return opts;
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return (
      fs.realpathSync(path.resolve(process.argv[1])) ===
      fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
  }
}

async function runCli(argv) {
  const opts = parseCliArgs(argv);
  if (opts.help || (!opts.all && !opts.extDir)) {
    const usage = [
      'Usage:',
      '  node tools/build-afext.mjs <extDir> [--out <file.afext>] [--out-dir <dir>] [--key <pem>] [--skip-verify] [--json]',
      '  node tools/build-afext.mjs --all [--out-dir <dir>] [--key <pem>] [--skip-verify] [--base-url <url>] [--mirror-url <url>] [--json]',
    ].join('\n');
    if (opts.help) {
      process.stdout.write(`${usage}\n`);
      process.exitCode = 0;
    } else {
      process.stderr.write(`${usage}\n`);
      process.exitCode = 1;
    }
    return;
  }

  if (opts.all) {
    const results = [];
    for (const id of DEFAULT_ALL_EXTENSION_IDS) {
      const targetDir = path.join(DEFAULT_MODULES_DIR, id);
      const res = await buildExtensionPackage(targetDir, {
        outDir: opts.outDir,
        privateKeyPath: opts.privateKeyPath,
        skipVerify: opts.skipVerify,
      });
      results.push(res);
    }

    const registry = generateRegistryIndex(results, {
      downloadBaseUrl: opts.downloadBaseUrl,
      mirrorBaseUrl: opts.mirrorBaseUrl,
    });
    const registryPath = opts.registryOut || path.join(opts.outDir, 'registry.json');
    fs.mkdirSync(path.dirname(registryPath), { recursive: true });
    fs.writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');

    const payload = {
      outDir: opts.outDir,
      registryPath,
      count: results.length,
      packages: results,
    };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }

  const res = await buildExtensionPackage(opts.extDir, {
    outFile: opts.outFile,
    outDir: opts.outDir,
    privateKeyPath: opts.privateKeyPath,
    skipVerify: opts.skipVerify,
  });

  process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
}

if (isMainModule()) {
  runCli(process.argv.slice(2)).catch((err) => {
    process.stderr.write(`build-afext failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  });
}
