import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';

import {
  buildExtensionPackage,
  generateRegistryIndex,
} from '../../tools/build-afext.mjs';
import { verifyExtension } from '../../tools/verify-ext.mjs';
import { ModuleRegistry } from '../../src/shell/ModuleRegistry.js';
import {
  HOST_SHARED_RUNTIME_KEY,
  exposeHostSharedRuntime,
  loadInstalledExternalExtensions,
} from '../../src/shell/ExtensionLoader.js';

const require = createRequire(import.meta.url);
const {
  parseZipBuffer,
  ExtensionManager,
} = require('../../electron/extensionManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');
const REPO_ROOT = path.resolve(SOURCE_ROOT, '..');
const MODULES_DIR = path.join(SOURCE_ROOT, 'src', 'modules');

function makeTempDir(prefix = 'afext-pipeline-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createLightweightUiKitMock() {
  const mk = (name) => {
    const Comp = (props) =>
      React.createElement('div', { 'data-mock-uikit': name, ...props }, props?.children ?? null);
    Comp.displayName = name;
    return Comp;
  };
  return {
    DriverWorkspaceShell: mk('DriverWorkspaceShell'),
    SettingGroup: mk('SettingGroup'),
    SettingRow: mk('SettingRow'),
    ToggleSetting: mk('ToggleSetting'),
    OptionChipGroup: mk('OptionChipGroup'),
    BatteryPill: mk('BatteryPill'),
    Card: mk('Card'),
    Panel: mk('Panel'),
    Button: mk('Button'),
    Badge: mk('Badge'),
    Slider: mk('Slider'),
    Switch: mk('Switch'),
    Input: mk('Input'),
    Modal: mk('Modal'),
    Tabs: mk('Tabs'),
    SidebarItem: mk('SidebarItem'),
    Select: mk('Select'),
  };
}

function createLightweightLucideMock() {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined;
        const Icon = (props) =>
          React.createElement('svg', { 'data-mock-icon': prop, ...props });
        Icon.displayName = prop;
        return Icon;
      },
    }
  );
}

// ============================================================================
// 1. Full E2E Pipeline: Compile -> Sign -> Verify 6 Gates -> Install -> Load
// ============================================================================

test('E2E pipeline compiles mchose-keyboard and feat-gif-lighting to signed .afext, passes 6-gate verify, installs with Ed25519, and dynamically loads into ModuleRegistry', async () => {
  const tmpRoot = makeTempDir('afext-e2e-');
  const prevShared = globalThis[HOST_SHARED_RUNTIME_KEY];

  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
    const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

    const distDir = path.join(tmpRoot, 'dist');
    const kbSrcDir = path.join(MODULES_DIR, 'mchose-keyboard');
    const gifSrcDir = path.join(MODULES_DIR, 'feat-gif-lighting');

    // Step 1: Real Vite compile + verify + Ed25519 pack
    const kbPkg = await buildExtensionPackage(kbSrcDir, {
      outDir: distDir,
      privateKeyPem,
    });
    const gifPkg = await buildExtensionPackage(gifSrcDir, {
      outDir: distDir,
      privateKeyPem,
    });

    assert.equal(kbPkg.id, 'mchose-keyboard');
    assert.equal(kbPkg.type, 'device');
    assert.equal(kbPkg.version, '1.0.1');
    assert.match(kbPkg.sha256, /^[a-f0-9]{64}$/);
    assert.ok(kbPkg.sizeBytes > 0);
    assert.ok(typeof kbPkg.sizeLabel === 'string' && kbPkg.sizeLabel.length > 0);
    assert.ok(typeof kbPkg.signature === 'string' && kbPkg.signature.length > 20);
    assert.equal(kbPkg.manifest.entry, './entry.mjs');
    assert.equal(kbPkg.manifest.sdkApiVersion, 1);
    assert.equal(fs.existsSync(kbPkg.archivePath), true);

    assert.equal(gifPkg.id, 'feat-gif-lighting');
    assert.equal(gifPkg.type, 'feature');
    assert.equal(gifPkg.version, '1.0.0');
    assert.match(gifPkg.sha256, /^[a-f0-9]{64}$/);
    assert.ok(gifPkg.sizeBytes > 0);
    assert.ok(typeof gifPkg.signature === 'string' && gifPkg.signature.length > 20);
    assert.equal(gifPkg.manifest.entry, './entry.mjs');
    assert.equal(gifPkg.manifest.sdkApiVersion, 1);
    assert.equal(fs.existsSync(gifPkg.archivePath), true);

    // Step 2: Generate and validate registry.json
    const registryIndex = generateRegistryIndex([kbPkg, gifPkg], {
      downloadBaseUrl: 'https://github.com/AstraFlux-Org/extension-registry/releases/download/ext-v1.0.0',
      mirrorBaseUrl: 'https://gitee.com/AstraFlux-Org/extension-registry/releases/download/ext-v1.0.0',
    });

    const registryPath = path.join(distDir, 'registry.json');
    fs.writeFileSync(registryPath, `${JSON.stringify(registryIndex, null, 2)}\n`, 'utf8');
    const parsedRegistry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));

    assert.equal(parsedRegistry.registryVersion, 1);
    assert.ok(typeof parsedRegistry.updatedAt === 'string' && parsedRegistry.updatedAt.length > 0);
    assert.equal(parsedRegistry.extensions.length, 2);

    const kbReg = parsedRegistry.extensions.find((e) => e.id === 'mchose-keyboard');
    const gifReg = parsedRegistry.extensions.find((e) => e.id === 'feat-gif-lighting');
    assert.ok(kbReg);
    assert.ok(gifReg);
    assert.equal(kbReg.sha256, kbPkg.sha256);
    assert.equal(kbReg.sizeBytes, kbPkg.sizeBytes);
    assert.equal(kbReg.signature, kbPkg.signature);
    assert.equal(kbReg.verified, true);
    assert.ok(kbReg.downloadUrl.endsWith('/mchose-keyboard-1.0.1.afext'));
    assert.ok(kbReg.vidPidHints.some((h) => h.vendorId === 0x3837 && h.productId === 0x302d));
    assert.ok(kbReg.provides.includes('cap:rgb.live-frame@1'));
    assert.deepEqual(kbReg.requires, []);

    assert.equal(gifReg.sha256, gifPkg.sha256);
    assert.equal(gifReg.signature, gifPkg.signature);
    assert.ok(gifReg.requires.includes('cap:rgb.live-frame@1'));
    assert.deepEqual(gifReg.vidPidHints, []);

    // Step 3: Assert single-file entry.mjs never bundles React or keeps bare external imports
    for (const pkg of [kbPkg, gifPkg]) {
      const filesMap = parseZipBuffer(fs.readFileSync(pkg.archivePath));
      const fileKeys = [...filesMap.keys()].sort();
      assert.deepEqual(
        fileKeys,
        ['entry.mjs', 'manifest.json'],
        `${pkg.id} archive should contain only single-file entry.mjs and manifest.json`
      );

      const entryCode = filesMap.get('entry.mjs').toString('utf8');
      assert.equal(
        /\bfrom\s+['"]react(?:\/jsx(?:-dev)?-runtime)?['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must not contain bare react imports`
      );
      assert.equal(
        /\bfrom\s+['"]lucide-react['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must not contain bare lucide-react imports`
      );
      assert.equal(
        /\bfrom\s+['"][^'"]*ui-kit(?:\/index\.js)?['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must not contain external ui-kit imports`
      );
      assert.equal(
        entryCode.includes('__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE'),
        false,
        `${pkg.id} entry.mjs must not bundle React library internals`
      );
      assert.equal(
        entryCode.includes('__ASTRAFLUX_HOST_SHARED__'),
        true,
        `${pkg.id} entry.mjs must read from globalThis.__ASTRAFLUX_HOST_SHARED__`
      );
    }

    // Step 4: Run verify-ext.mjs 6-gate audit directly on BOTH real .afext archives
    for (const pkg of [kbPkg, gifPkg]) {
      const report = await verifyExtension(pkg.archivePath);
      assert.equal(
        report.pass,
        true,
        `${pkg.id} .afext failed verifyExtension: ${report.errors.join('; ')}`
      );
      assert.equal(report.targetKind, 'afext');
      assert.equal(report.checks.length, 6);
      for (const chk of report.checks) {
        assert.equal(chk.pass, true, `${pkg.id} check "${chk.id}" failed: ${chk.details.join('; ')}`);
      }
    }

    // Step 5: Real ExtensionManager.installFromArchive with Ed25519 + SHA-256 & tamper rejection
    const extensionsDir = path.join(tmpRoot, 'installed-extensions');
    const manager = new ExtensionManager({
      extensionsDir,
      trustedPublicKeys: [publicKeyPem],
    });

    // Tampered signature must be strictly rejected
    const badSig = Buffer.from(kbPkg.signature, 'base64');
    badSig[0] ^= 0xff;
    assert.throws(
      () =>
        manager.installFromArchive(kbPkg.archivePath, {
          expectedSha256: kbPkg.sha256,
          signatureBase64: badSig.toString('base64'),
        }),
      /Ed25519 signature verification failed/i
    );

    const installedKb = manager.installFromArchive(kbPkg.archivePath, {
      expectedSha256: kbPkg.sha256,
      signatureBase64: kbPkg.signature,
    });
    const installedGif = manager.installFromArchive(gifPkg.archivePath, {
      expectedSha256: gifPkg.sha256,
      signatureBase64: gifPkg.signature,
    });

    assert.equal(installedKb.id, 'mchose-keyboard');
    assert.equal(installedKb.meta.verified, true);
    assert.equal(installedKb.meta.unsigned, false);
    assert.equal(installedGif.id, 'feat-gif-lighting');
    assert.equal(installedGif.meta.verified, true);
    assert.equal(installedGif.meta.unsigned, false);

    // Step 6: Mount real React + lightweight uiKit + lucideReact on __ASTRAFLUX_HOST_SHARED__
    // and dynamically import extracted entry.mjs via loadInstalledExternalExtensions
    exposeHostSharedRuntime({
      React,
      uiKit: createLightweightUiKitMock(),
      lucideReact: createLightweightLucideMock(),
    });

    const moduleRegistry = new ModuleRegistry({ storage: null });
    const loadResult = await loadInstalledExternalExtensions(moduleRegistry, {
      listInstalled: () => manager.listInstalled(),
      importer: async (entryUrl) => {
        const resolved = manager.resolveProtocolFile(entryUrl);
        const fileUrl = `${pathToFileURL(resolved.filePath).href}?e2e=${Date.now()}`;
        return import(fileUrl);
      },
    });

    assert.deepEqual(loadResult.failed, []);
    assert.equal(loadResult.loaded.length, 2);

    const kbMod = moduleRegistry.get('mchose-keyboard');
    const gifMod = moduleRegistry.get('feat-gif-lighting');
    assert.ok(kbMod, 'mchose-keyboard should be registered');
    assert.ok(gifMod, 'feat-gif-lighting should be registered');

    // Verify mchose-keyboard match(), mockDevices, and WorkspaceComponent
    const gt75Match = kbMod.match({
      vendorId: 0x3837,
      productId: 0x302d,
      productName: 'GT 75',
      collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    });
    assert.equal(gt75Match.matched, true);
    assert.equal(gt75Match.role, 'primary');

    const mouseCrossHit = kbMod.match({
      vendorId: 0x3837,
      productId: 0x1014,
      productName: 'MCHOSE A5 V3 Ultra+',
      collections: [{ usagePage: 0xff01, usage: 0x0001, outputReports: [{ reportId: 0x4d }] }],
    });
    assert.equal(mouseCrossHit.matched, false);

    assert.ok(Array.isArray(kbMod.mockDevices) && kbMod.mockDevices.length > 0);
    assert.equal(kbMod.mockDevices[0].displayName, 'MCHOSE GT 75');
    assert.equal(kbMod.mockDevices[0].hasBattery, false);
    assert.equal(kbMod.mockDevices[0].batteryPercent, null);
    assert.equal(kbMod.mockDevices[0].serialNumber, null);

    assert.equal(typeof kbMod.WorkspaceComponent, 'function');
    const kbElement = kbMod.WorkspaceComponent({ deviceSummary: kbMod.mockDevices[0] });
    assert.equal(React.isValidElement(kbElement), true);
    assert.equal(kbElement.type, React.Suspense);

    // Verify feat-gif-lighting contributes.slots, slotComponents, and cross-plugin slot resolution
    assert.ok(Array.isArray(gifMod.manifest.contributes?.slots));
    assert.equal(gifMod.manifest.contributes.slots.length, 2);
    assert.equal(typeof gifMod.slotComponents['gif-lighting'], 'function');
    assert.equal(typeof gifMod.slotComponents['gif-stream-badge'], 'function');
    assert.equal(React.isValidElement(gifMod.slotComponents['gif-lighting']({})), true);
    assert.equal(React.isValidElement(gifMod.slotComponents['gif-stream-badge']({})), true);
    assert.equal(gifMod.isCompatibleWith(kbMod.mockDevices[0]), true);

    const lightingSubtabs = moduleRegistry.getContributedSlots(
      'device.lighting.subtab',
      kbMod.mockDevices[0]
    );
    assert.equal(lightingSubtabs.length, 1);
    assert.equal(lightingSubtabs[0].extensionId, 'feat-gif-lighting');
    assert.equal(lightingSubtabs[0].slotId, 'gif-lighting');
    assert.equal(typeof lightingSubtabs[0].Component, 'function');
  } finally {
    if (prevShared === undefined) {
      delete globalThis[HOST_SHARED_RUNTIME_KEY];
    } else {
      globalThis[HOST_SHARED_RUNTIME_KEY] = prevShared;
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 2. Build Gate Enforcement & Existing manifest.json + Assets Support
// ============================================================================

test('buildExtensionPackage aborts when verify-ext.mjs gate fails and cleans up staging temp dir', async () => {
  const tmpRoot = makeTempDir('afext-gate-fail-');
  try {
    const badExtDir = path.join(tmpRoot, 'bad-feature');
    fs.mkdirSync(badExtDir, { recursive: true });
    fs.writeFileSync(
      path.join(badExtDir, 'manifest.json'),
      JSON.stringify(
        {
          id: 'feat-bad-eval',
          type: 'feature',
          name: 'Bad Feature',
          version: '1.0.0',
          sdkApiVersion: 1,
          minHubVersion: '1.3.0',
          entry: './index.js',
          permissions: ['storage'],
          author: 'Test',
          license: 'MIT',
        },
        null,
        2
      ),
      'utf8'
    );
    fs.writeFileSync(
      path.join(badExtDir, 'index.js'),
      `export const manifest = { id: 'feat-bad-eval', type: 'feature', name: 'Bad Feature', version: '1.0.0', sdkApiVersion: 1 };
export function run(expr) { return eval(expr); }
export default { manifest, run };
`,
      'utf8'
    );

    const beforeStageDirs = fs
      .readdirSync(os.tmpdir())
      .filter((name) => name.startsWith('afext-stage-'));

    await assert.rejects(
      () =>
        buildExtensionPackage(badExtDir, {
          outDir: path.join(tmpRoot, 'dist'),
        }),
      /failed verify-ext\.mjs gate/i
    );

    const afterStageDirs = fs
      .readdirSync(os.tmpdir())
      .filter((name) => name.startsWith('afext-stage-'));
    assert.equal(
      afterStageDirs.length,
      beforeStageDirs.length,
      'Temporary staging directory must be cleaned up in finally on failure'
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('buildExtensionPackage preserves explicit manifest.json, copies assets/, and executes JSX + @astraflux/ui-kit + lucide-react via host shared runtime', async () => {
  const tmpRoot = makeTempDir('afext-assets-');
  const prevShared = globalThis[HOST_SHARED_RUNTIME_KEY];
  try {
    const extDir = path.join(tmpRoot, 'feat-sample-badge');
    fs.mkdirSync(path.join(extDir, 'assets'), { recursive: true });
    fs.writeFileSync(
      path.join(extDir, 'manifest.json'),
      JSON.stringify(
        {
          id: 'feat-sample-badge',
          type: 'feature',
          name: 'Sample Badge',
          version: '1.2.3',
          sdkApiVersion: 1,
          minHubVersion: '1.3.0',
          entry: './index.jsx',
          requires: ['cap:profile.slot@1'],
          permissions: ['storage'],
          author: 'AstraFlux QA',
          license: 'MIT',
        },
        null,
        2
      ),
      'utf8'
    );
    fs.writeFileSync(
      path.join(extDir, 'index.jsx'),
      `import { Badge } from '@astraflux/ui-kit';
import { Film } from 'lucide-react';

export function BadgeSlot({ label = 'OK' }) {
  return (
    <>
      <Badge data-kind="sample">
        <Film size={14} />
        <span>{label}</span>
      </Badge>
    </>
  );
}
export default { slotComponents: { 'sample-badge': BadgeSlot } };
`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(extDir, 'assets', 'badge.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg>',
      'utf8'
    );

    const pkg = await buildExtensionPackage(extDir, {
      outDir: path.join(tmpRoot, 'dist'),
    });

    assert.equal(pkg.id, 'feat-sample-badge');
    assert.equal(pkg.version, '1.2.3');
    assert.equal(pkg.manifest.entry, './entry.mjs');

    const filesMap = parseZipBuffer(fs.readFileSync(pkg.archivePath));
    assert.equal(filesMap.has('manifest.json'), true);
    assert.equal(filesMap.has('entry.mjs'), true);
    assert.equal(filesMap.has('assets/badge.svg'), true);

    const entryCode = filesMap.get('entry.mjs').toString('utf8');
    assert.equal(/\bfrom\s+['"]@astraflux\/ui-kit['"]/.test(entryCode), false);
    assert.equal(/\bfrom\s+['"]lucide-react['"]/.test(entryCode), false);
    assert.equal(/\bfrom\s+['"]react(?:\/jsx(?:-dev)?-runtime)?['"]/.test(entryCode), false);

    // Execute compiled JSX entry against real host React + uiKit + lucideReact
    const uiKit = createLightweightUiKitMock();
    const lucideReact = createLightweightLucideMock();
    exposeHostSharedRuntime({ React, uiKit, lucideReact });

    const extractedEntry = path.join(tmpRoot, 'extracted-entry.mjs');
    fs.writeFileSync(extractedEntry, filesMap.get('entry.mjs'));
    const loaded = await import(`${pathToFileURL(extractedEntry).href}?jsx=${Date.now()}`);
    const tree = loaded.BadgeSlot({ label: 'LIVE' });
    assert.equal(React.isValidElement(tree), true);
    assert.equal(tree.type, React.Fragment);
    assert.equal(tree.props.children.type, uiKit.Badge);
    assert.equal(tree.props.children.props['data-kind'], 'sample');
    assert.equal(tree.props.children.props.children.length, 2);
    assert.equal(tree.props.children.props.children[0].props.size, 14);
    assert.equal(tree.props.children.props.children[1].props.children, 'LIVE');
  } finally {
    if (prevShared === undefined) {
      delete globalThis[HOST_SHARED_RUNTIME_KEY];
    } else {
      globalThis[HOST_SHARED_RUNTIME_KEY] = prevShared;
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

// ============================================================================
// 3. Zero-Emoji Redline Across All Phase 4 Packager/CI/Docs Files
// ============================================================================

test('all Phase 4 packager, CI workflow, test, and documentation files contain zero Emoji', () => {
  const filesToCheck = [
    path.join(SOURCE_ROOT, 'tools', 'build-afext.mjs'),
    path.join(SOURCE_ROOT, 'tests', 'unit', 'buildAfextPipeline.test.mjs'),
    path.join(REPO_ROOT, '.github', 'workflows', 'verify-extension-pr.yml'),
    path.join(REPO_ROOT, '.github', 'workflows', 'release-extensions.yml'),
    path.join(REPO_ROOT, 'docs', 'COMMUNITY_ORG_GUIDE.md'),
  ];
  const localRoadmapPath = path.join(REPO_ROOT, 'docs', 'ROADMAP_HUB_ARCHITECTURE.md');
  if (fs.existsSync(localRoadmapPath)) {
    filesToCheck.push(localRoadmapPath);
  }

  const allowedSymbols = new Set([
    '\u2194',
    '\u2195',
    '\u2192',
    '\u2190',
    '\u2191',
    '\u2193',
    '\u2713',
    '\u2714',
    '\u2717',
    '\u2718',
    '\u00D7',
    '\u2122',
    '\u00A9',
    '\u00AE',
  ]);
  const emojiRegex = /\p{Extended_Pictographic}/gu;

  for (const filePath of filesToCheck) {
    assert.equal(fs.existsSync(filePath), true, `Expected deliverable to exist: ${filePath}`);
    const content = fs.readFileSync(filePath, 'utf8');
    const hits = [];
    for (const match of content.matchAll(emojiRegex)) {
      if (!allowedSymbols.has(match[0])) {
        hits.push(match[0]);
      }
    }
    assert.deepEqual(hits, [], `File must contain zero Emoji: ${path.relative(REPO_ROOT, filePath)}`);
  }
});
