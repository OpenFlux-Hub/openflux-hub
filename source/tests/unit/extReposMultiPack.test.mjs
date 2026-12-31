import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';

import {
  buildExtensionPackage,
  generateRegistryIndex,
} from '../../tools/build-afext.mjs';
import { verifyExtension } from '../../tools/verify-ext.mjs';
import { ModuleRegistry } from '../../src/shell/ModuleRegistry.js';
import { CapabilityBus } from '../../src/shell/CapabilityBus.js';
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
const EXT_REPOS_DIR = path.join(REPO_ROOT, 'ext-repos');
const PUBLISH_SCRIPT_PATH = path.join(SOURCE_ROOT, 'tools', 'publish-openflux-org.mjs');
const HAS_EXT_REPOS = fs.existsSync(EXT_REPOS_DIR);
const HAS_PUBLISH_SCRIPT = fs.existsSync(PUBLISH_SCRIPT_PATH);

const ALL_NINE_REPOS = Object.freeze([
  'ext-sparklink-keyboard',
  'ext-mchose-keyboard',
  'ext-mchose-mouse',
  'ext-via-keyboard',
  'ext-zmk-keyboard',
  'feat-auto-switch',
  'feat-gif-lighting',
  'feat-rgb-sync',
  'extension-registry',
]);

const EIGHT_EXTENSION_REPOS = Object.freeze([
  { dir: 'ext-sparklink-keyboard', expectedId: 'sparklink-keyboard', usesHostShared: false },
  { dir: 'ext-mchose-keyboard', expectedId: 'mchose-keyboard', usesHostShared: true },
  { dir: 'ext-mchose-mouse', expectedId: 'mchose-mouse', usesHostShared: true },
  { dir: 'ext-via-keyboard', expectedId: 'via-keyboard', usesHostShared: true },
  { dir: 'ext-zmk-keyboard', expectedId: 'zmk-keyboard', usesHostShared: true },
  { dir: 'feat-auto-switch', expectedId: 'feat-auto-switch', usesHostShared: true },
  { dir: 'feat-gif-lighting', expectedId: 'feat-gif-lighting', usesHostShared: true },
  { dir: 'feat-rgb-sync', expectedId: 'feat-rgb-sync', usesHostShared: false },
]);

const ALLOWED_NON_EMOJI_SYMBOLS = new Set([
  '\u2194',
  '\u2195',
  '\u2196',
  '\u2197',
  '\u2198',
  '\u2199',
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

const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const TOKEN_PREFIXES = [
  ['ghp', '_'].join(''),
  ['github', '_pat_'].join(''),
  ['gho', '_'].join(''),
  ['ghs', '_'].join(''),
  ['ghu', '_'].join(''),
];
const TOKEN_LEAK_RE = new RegExp(
  `(?:${TOKEN_PREFIXES.join('|')})[A-Za-z0-9_]*`,
  'g'
);

const SCANNABLE_TEXT_EXTS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.tsx',
  '.json',
  '.md',
  '.yml',
  '.yaml',
  '.css',
  '.txt',
  '.gitignore',
]);

function makeTempDir(prefix = 'openflux-p5c-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createLightweightUiKitMock() {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== 'string') return undefined;
        const Comp = (props) =>
          React.createElement('div', { 'data-mock-uikit': prop, ...props }, props?.children ?? null);
        Comp.displayName = prop;
        return Comp;
      },
    }
  );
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

function collectTextFiles(rootDir) {
  const results = [];
  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const dirent of entries) {
      if (dirent.name === '.git' || dirent.name === 'node_modules') {
        continue;
      }
      const absPath = path.join(currentDir, dirent.name);
      if (dirent.isDirectory()) {
        walk(absPath);
      } else if (dirent.isFile()) {
        const ext = path.extname(dirent.name).toLowerCase();
        if (SCANNABLE_TEXT_EXTS.has(ext) || dirent.name === '.gitignore' || dirent.name === 'LICENSE') {
          results.push(absPath);
        }
      }
    }
  }
  walk(rootDir);
  return results;
}

function findEmojis(text) {
  const hits = [];
  for (const match of text.matchAll(EMOJI_RE)) {
    if (!ALLOWED_NON_EMOJI_SYMBOLS.has(match[0])) {
      hits.push(match[0]);
    }
  }
  return hits;
}

// ============================================================================
// Case 1: Main repo .gitignore isolation + 6 independent .git sub-repos check
// ============================================================================

test('Case 1: main repo .gitignore blocks ext-repos/ and all 6 independent .git sub-repos are clean, committed, zero-Emoji, and token-free', { skip: !HAS_EXT_REPOS ? 'ext-repos not included in public repo' : false }, () => {
  // 1. Verify main repo .gitignore explicitly ignores ext-repos/ext-sparklink-keyboard
  const checkIgnoreRes = spawnSync(
    'git',
    ['check-ignore', '-v', 'ext-repos/ext-sparklink-keyboard'],
    { cwd: REPO_ROOT, encoding: 'utf8' }
  );
  assert.equal(
    checkIgnoreRes.status,
    0,
    `git check-ignore failed for ext-repos/ext-sparklink-keyboard: ${checkIgnoreRes.stderr || checkIgnoreRes.stdout}`
  );
  assert.match(checkIgnoreRes.stdout, /\.gitignore:/);
  assert.match(checkIgnoreRes.stdout, /ext-repos\/ext-sparklink-keyboard/);

  // 2. Verify all 7 independent sub-repositories under ext-repos/
  assert.equal(fs.existsSync(EXT_REPOS_DIR), true, 'ext-repos/ directory must exist');

  for (const repoName of ALL_NINE_REPOS) {
    const repoDir = path.join(EXT_REPOS_DIR, repoName);
    assert.equal(fs.existsSync(repoDir), true, `Missing independent repo: ext-repos/${repoName}`);

    const gitDir = path.join(repoDir, '.git');
    assert.equal(
      fs.existsSync(gitDir) && fs.statSync(gitDir).isDirectory(),
      true,
      `ext-repos/${repoName} must have its own independent .git directory`
    );

    const statusOut = execFileSync('git', ['-C', repoDir, 'status', '--short'], {
      encoding: 'utf8',
    }).trim();
    assert.equal(
      statusOut,
      '',
      `ext-repos/${repoName} must have a clean working tree, got:\n${statusOut}`
    );

    const commitCountRaw = execFileSync('git', ['-C', repoDir, 'rev-list', '--count', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
    const commitCount = Number.parseInt(commitCountRaw, 10);
    assert.ok(
      Number.isInteger(commitCount) && commitCount >= 1,
      `ext-repos/${repoName} must have at least 1 commit`
    );

    const logOneLine = execFileSync('git', ['-C', repoDir, 'log', '-1', '--oneline'], {
      encoding: 'utf8',
    }).trim();
    assert.ok(logOneLine.length > 0, `ext-repos/${repoName} must return a non-empty git log`);

    // Scan every text file inside the sub-repo for zero Emoji and zero plaintext tokens
    const textFiles = collectTextFiles(repoDir);
    assert.ok(textFiles.length > 0, `ext-repos/${repoName} should contain source/config files`);

    for (const filePath of textFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const rel = path.relative(REPO_ROOT, filePath);

      const emojis = findEmojis(content);
      assert.deepEqual(emojis, [], `${rel} must contain zero Emoji`);

      TOKEN_LEAK_RE.lastIndex = 0;
      const tokenMatches = content.match(TOKEN_LEAK_RE) || [];
      assert.deepEqual(
        tokenMatches,
        [],
        `${rel} must not contain plaintext GitHub/Gitee token patterns`
      );
    }
  }
});

// ============================================================================
// Case 2: Compile all 5 independent sub-repos -> real .afext + 6/6 verify + Ed25519
// ============================================================================

test('Case 2: all 5 independent extension repos compile to real signed .afext, pass 6-gate verify-ext, externalize shared deps, and generate merged registry.json', { skip: !HAS_EXT_REPOS ? 'ext-repos not included in public repo' : false }, async () => {
  const tmpOut = makeTempDir('openflux-p5c-build-');

  try {
    const { privateKey } = crypto.generateKeyPairSync('ed25519');
    const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

    const builtPackages = [];

    for (const spec of EIGHT_EXTENSION_REPOS) {
      const repoDir = path.join(EXT_REPOS_DIR, spec.dir);
      const pkg = await buildExtensionPackage(repoDir, {
        outDir: tmpOut,
        privateKeyPem,
      });

      assert.equal(pkg.id, spec.expectedId);
      assert.equal(pkg.manifest.sdkApiVersion, 1);
      assert.equal(pkg.manifest.entry, './entry.mjs');
      assert.match(pkg.sha256, /^[a-f0-9]{64}$/);
      assert.ok(pkg.sizeBytes > 0);
      assert.ok(typeof pkg.signature === 'string' && pkg.signature.length > 20);
      assert.equal(fs.existsSync(pkg.archivePath), true);

      // Inspect compiled entry.mjs inside the real .afext ZIP
      const filesMap = parseZipBuffer(fs.readFileSync(pkg.archivePath));
      assert.equal(filesMap.has('manifest.json'), true, `${pkg.id} must include manifest.json`);
      assert.equal(filesMap.has('entry.mjs'), true, `${pkg.id} must include entry.mjs`);

      const entryCode = filesMap.get('entry.mjs').toString('utf8');
      assert.equal(
        /\bfrom\s+['"]react(?:\/jsx(?:-dev)?-runtime)?['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must have zero bare react imports`
      );
      assert.equal(
        /\bfrom\s+['"]lucide-react['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must have zero bare lucide-react imports`
      );
      assert.equal(
        /\bfrom\s+['"]@(?:openflux|astraflux)\/ui-kit(?:\/index\.js)?['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must have zero bare @openflux/ui-kit imports`
      );
      assert.equal(
        /\bfrom\s+['"][^'"]*ui-kit(?:\/index\.js)?['"]/.test(entryCode),
        false,
        `${pkg.id} entry.mjs must have zero relative ui-kit imports`
      );
      assert.equal(
        entryCode.includes('__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE'),
        false,
        `${pkg.id} entry.mjs must never bundle React internals`
      );

      if (spec.usesHostShared) {
        assert.equal(
          entryCode.includes('__ASTRAFLUX_HOST_SHARED__'),
          true,
          `${pkg.id} entry.mjs must read shared runtime from globalThis.__ASTRAFLUX_HOST_SHARED__`
        );
      }

      // Run 6-gate verify-ext directly on the compiled .afext archive
      const report = await verifyExtension(pkg.archivePath);
      assert.equal(
        report.pass,
        true,
        `${pkg.id} failed verifyExtension: ${report.errors.join('; ')}`
      );
      assert.deepEqual(report.errors, []);
      assert.equal(report.targetKind, 'afext');
      assert.equal(report.checks.length, 6);
      for (const chk of report.checks) {
        assert.equal(
          chk.pass,
          true,
          `${pkg.id} verify check "${chk.id}" failed: ${chk.details.join('; ')}`
        );
      }

      builtPackages.push(pkg);
    }

    // Generate merged registry.json and verify metadata + sparklink-keyboard 1st package
    const registryIndex = generateRegistryIndex(builtPackages);
    const registryPath = path.join(tmpOut, 'registry.json');
    fs.writeFileSync(registryPath, `${JSON.stringify(registryIndex, null, 2)}\n`, 'utf8');
    const parsedRegistry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));

    assert.equal(parsedRegistry.registryVersion, 1);
    assert.equal(parsedRegistry.extensions.length, 8);
    assert.equal(
      parsedRegistry.extensions[0].id,
      'sparklink-keyboard',
      'sparklink-keyboard must be the 1st package in registry.json'
    );

    for (const pkg of builtPackages) {
      const regEntry = parsedRegistry.extensions.find((item) => item.id === pkg.id);
      assert.ok(regEntry, `registry.json must include ${pkg.id}`);
      assert.equal(regEntry.sha256, pkg.sha256);
      assert.equal(regEntry.signature, pkg.signature);
      assert.equal(regEntry.sizeBytes, pkg.sizeBytes);
      assert.equal(regEntry.verified, true);
      assert.ok(
        regEntry.downloadUrl.startsWith(
          'https://github.com/OpenFlux-Hub/extension-registry/releases/latest/download/'
        ),
        `${pkg.id} downloadUrl must point to OpenFlux-Hub/extension-registry`
      );
    }
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

// ============================================================================
// Case 3: Pure 0-driver empty shell -> hot-install 4 .afext -> cross-brand -> uninstall back to 0
// ============================================================================

test('Case 3: pure 0-driver empty shell hot-installs sparklink-keyboard, mchose-keyboard, mchose-mouse, and feat-gif-lighting, verifies isolation & cross-brand CapabilityBus, then uninstalls back to 0', { skip: !HAS_EXT_REPOS ? 'ext-repos not included in public repo' : false }, async () => {
  const tmpRoot = makeTempDir('openflux-p5c-shell-');
  const prevShared = globalThis[HOST_SHARED_RUNTIME_KEY];

  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
    const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

    const distDir = path.join(tmpRoot, 'dist');
    const extensionsDir = path.join(tmpRoot, 'installed-extensions');

    // Step 1: Start from a true 0-driver empty shell
    const moduleRegistry = new ModuleRegistry({ storage: null });
    const manager = new ExtensionManager({
      extensionsDir,
      trustedPublicKeys: [publicKeyPem],
    });
    const capBus = new CapabilityBus();

    assert.equal(moduleRegistry.getAll().length, 0);
    assert.equal(moduleRegistry.getEnabledDeviceModules().length, 0);
    assert.equal(moduleRegistry.getEnabledFeatureModules().length, 0);
    assert.equal(moduleRegistry.getAggregatedHidFilters().length, 0);
    assert.equal(manager.listInstalled().length, 0);

    // Step 2: Compile the 4 independent .afext packages from ext-repos/
    const targetRepoDirs = [
      'ext-sparklink-keyboard',
      'ext-mchose-keyboard',
      'ext-mchose-mouse',
      'feat-gif-lighting',
    ];
    const pkgs = [];
    for (const dirName of targetRepoDirs) {
      const pkg = await buildExtensionPackage(path.join(EXT_REPOS_DIR, dirName), {
        outDir: distDir,
        privateKeyPem,
      });
      pkgs.push(pkg);
    }

    // Step 3: Install all 4 archives with real Ed25519 + SHA-256 verification
    for (const pkg of pkgs) {
      const installed = manager.installFromArchive(pkg.archivePath, {
        expectedSha256: pkg.sha256,
        signatureBase64: pkg.signature,
      });
      assert.equal(installed.id, pkg.id);
      assert.equal(installed.meta.verified, true);
      assert.equal(installed.meta.unsigned, false);
    }
    assert.equal(manager.listInstalled().length, 4);

    // Step 4: Expose host shared runtime and dynamically import all 4 extracted entry.mjs modules
    exposeHostSharedRuntime({
      React,
      uiKit: createLightweightUiKitMock(),
      lucideReact: createLightweightLucideMock(),
    });

    const loadResult = await loadInstalledExternalExtensions(moduleRegistry, {
      listInstalled: () => manager.listInstalled(),
      importer: async (entryUrl) => {
        const resolved = manager.resolveProtocolFile(entryUrl);
        const fileUrl = `${pathToFileURL(resolved.filePath).href}?p5c=${Date.now()}-${Math.random().toString(36).slice(2)}`;
        return import(fileUrl);
      },
    });

    assert.deepEqual(loadResult.failed, []);
    assert.equal(loadResult.loaded.length, 4);
    assert.equal(moduleRegistry.getEnabledDeviceModules().length, 3);
    assert.equal(moduleRegistry.getEnabledFeatureModules().length, 1);

    const spKb = moduleRegistry.get('sparklink-keyboard');
    const mcKb = moduleRegistry.get('mchose-keyboard');
    const mcMouse = moduleRegistry.get('mchose-mouse');
    const gifFeat = moduleRegistry.get('feat-gif-lighting');
    assert.ok(spKb && mcKb && mcMouse && gifFeat);

    // Step 5: Verify strict hardware matching and cross-brand anti-collision
    const es68Dev = {
      vendorId: 0x1ca6,
      productId: 0x1c24,
      productName: 'EWEADN ES68 Dawn',
      serialNumber: 'ES68-SN-001',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    };
    const gt75Dev = {
      vendorId: 0x3837,
      productId: 0x302d,
      productName: 'GT 75',
      serialNumber: '0123456789',
      collections: [{ usagePage: 0x0001, usage: 0x0000 }],
    };
    const a5V3Dev = {
      vendorId: 0x3837,
      productId: 0x1014,
      productName: 'MCHOSE A5 V3 Ultra+',
      serialNumber: '0123456789',
      collections: [
        { usagePage: 0xff0b, usage: 0x00c4, outputReports: [{ reportId: 0x2a }] },
        { usagePage: 0xff01, usage: 0x0001, outputReports: [{ reportId: 0x4d }] },
      ],
    };
    const magDockDev = {
      vendorId: 0x3837,
      productId: 0x1012,
      productName: 'MCHOSE MagDock',
      serialNumber: 'MCHOSEMagDoc001',
      collections: [{ usagePage: 0xff00, usage: 0x0001 }],
    };
    const k20GtSpeaker = {
      vendorId: 0x3837,
      productId: 0x60c6,
      productName: 'MCHOSE K20 GT',
      serialNumber: '433137323732382E',
      collections: [{ usagePage: 0x000c, usage: 0x0001 }],
    };
    const logitechMouse = {
      vendorId: 0x046d,
      productId: 0xc547,
      productName: 'Logitech USB Receiver',
      serialNumber: 'LOGI-001',
      collections: [{ usagePage: 0xff00, usage: 0x0001 }],
    };

    // sparklink-keyboard hits ES68 only, never steals GT 75 or Logitech mouse
    const spHitEs68 = spKb.match(es68Dev);
    assert.equal(spHitEs68.matched, true);
    assert.equal(spHitEs68.role, 'primary');
    assert.equal(spKb.match(gt75Dev).matched, false);
    assert.equal(spKb.match(logitechMouse).matched, false);

    // mchose-keyboard hits GT 75 only, never steals A5 V3 or K20 GT speaker
    const mcKbHitGt75 = mcKb.match(gt75Dev);
    assert.equal(mcKbHitGt75.matched, true);
    assert.equal(mcKbHitGt75.role, 'primary');
    assert.equal(mcKb.match(a5V3Dev).matched, false);
    assert.equal(mcKb.match(k20GtSpeaker).matched, false);

    // mchose-mouse hits A5 V3 (primary) and MagDock (companion), never steals GT 75 or K20 GT
    const mcMouseHitA5 = mcMouse.match(a5V3Dev);
    assert.equal(mcMouseHitA5.matched, true);
    assert.equal(mcMouseHitA5.role, 'primary');
    const mcMouseHitDock = mcMouse.match(magDockDev);
    assert.equal(mcMouseHitDock.matched, true);
    assert.equal(mcMouseHitDock.role, 'companion');
    assert.equal(mcMouse.match(gt75Dev).matched, false);
    assert.equal(mcMouse.match(k20GtSpeaker).matched, false);

    // Step 6: Cross-brand CapabilityBus resolution for feat-gif-lighting
    const spSummary = spKb.mockDevices[0];
    const mcKbSummary = mcKb.mockDevices[0];
    let spRestored = false;
    let mcRestored = false;

    capBus.registerDeviceCapabilities(
      spSummary.deviceKey,
      spKb.createCapabilityProviders({
        deviceSummary: spSummary,
        onRestoreHardwareLighting: () => {
          spRestored = true;
        },
      })
    );
    capBus.registerDeviceCapabilities(
      mcKbSummary.deviceKey,
      mcKb.createCapabilityProviders({
        deviceSummary: mcKbSummary,
        onRestoreHardwareLighting: () => {
          mcRestored = true;
        },
      })
    );

    const spLightingSlots = moduleRegistry.getContributedSlots(
      'device.lighting.subtab',
      spSummary,
      capBus
    );
    const mcLightingSlots = moduleRegistry.getContributedSlots(
      'device.lighting.subtab',
      mcKbSummary,
      capBus
    );

    assert.equal(spLightingSlots.length, 1);
    assert.equal(spLightingSlots[0].extensionId, 'feat-gif-lighting');
    assert.equal(spLightingSlots[0].slotId, 'gif-lighting');
    assert.equal(typeof spLightingSlots[0].Component, 'function');

    assert.equal(mcLightingSlots.length, 1);
    assert.equal(mcLightingSlots[0].extensionId, 'feat-gif-lighting');
    assert.equal(mcLightingSlots[0].slotId, 'gif-lighting');
    assert.equal(typeof mcLightingSlots[0].Component, 'function');

    // Verify live RGB lease round-trip on both brands
    const spLease = capBus.acquireLease(spSummary.deviceKey, 'cap:rgb.live-frame@1', {
      owner: 'feat-gif-lighting',
    });
    const mcLease = capBus.acquireLease(mcKbSummary.deviceKey, 'cap:rgb.live-frame@1', {
      owner: 'feat-gif-lighting',
    });
    await spLease.provider.writeLiveRgbFrame(new Uint8Array(68 * 3));
    await mcLease.provider.writeLiveRgbFrame(new Uint8Array(82 * 3));
    spLease.release();
    mcLease.release();
    assert.equal(spRestored, true);
    assert.equal(mcRestored, true);

    // Step 7: Uninstall all 4 extensions and verify complete return to 0-driver empty shell
    capBus.unregisterDevice(spSummary.deviceKey);
    capBus.unregisterDevice(mcKbSummary.deviceKey);

    for (const extId of ['sparklink-keyboard', 'mchose-keyboard', 'mchose-mouse', 'feat-gif-lighting']) {
      moduleRegistry.uninstall(extId);
      moduleRegistry.unregister(extId);
      const removed = manager.uninstall(extId);
      assert.equal(removed.removed, true, `manager.uninstall(${extId}) must remove installed files`);
    }

    assert.equal(manager.listInstalled().length, 0);
    assert.deepEqual(fs.readdirSync(extensionsDir), []);
    assert.equal(moduleRegistry.getAll().length, 0);
    assert.equal(moduleRegistry.getEnabledDeviceModules().length, 0);
    assert.equal(moduleRegistry.getEnabledFeatureModules().length, 0);
    assert.equal(moduleRegistry.getAggregatedHidFilters().length, 0);
  } finally {
    if (prevShared === undefined) {
      delete globalThis[HOST_SHARED_RUNTIME_KEY];
    } else {
      globalThis[HOST_SHARED_RUNTIME_KEY] = prevShared;
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    assert.equal(fs.existsSync(tmpRoot), false, 'Temporary E2E directory must be completely removed');
  }
});

// ============================================================================
// Case 4: publish-openflux-org.mjs security redline verification
// ============================================================================

test('Case 4: publish-openflux-org.mjs defaults to --dry-run (exit 0), strictly targets OpenFlux-Hub & estrellakuta, excludes onekuta, and holds zero hardcoded secrets', { skip: !HAS_PUBLISH_SCRIPT ? 'publish-openflux-org.mjs archived locally' : false }, () => {
  assert.equal(fs.existsSync(PUBLISH_SCRIPT_PATH), true, 'publish-openflux-org.mjs must exist');
  const scriptSource = fs.readFileSync(PUBLISH_SCRIPT_PATH, 'utf8');

  // Static security & identity redlines
  assert.equal(scriptSource.includes('OpenFlux-Hub'), true);
  assert.equal(scriptSource.includes('estrellakuta'), true);
  assert.equal(/onekuta/i.test(scriptSource), false, 'publish-openflux-org.mjs must never reference onekuta');
  assert.deepEqual(findEmojis(scriptSource), [], 'publish-openflux-org.mjs must contain zero Emoji');

  TOKEN_LEAK_RE.lastIndex = 0;
  assert.deepEqual(
    scriptSource.match(TOKEN_LEAK_RE) || [],
    [],
    'publish-openflux-org.mjs must not hardcode GitHub/Gitee tokens'
  );
  assert.equal(
    /['"`]Bearer\s+[A-Za-z0-9._-]{16,}['"`]/i.test(scriptSource),
    false,
    'publish-openflux-org.mjs must not hardcode Bearer tokens'
  );
  assert.equal(
    /(?:password|secret|token)\s*[:=]\s*['"`][A-Za-z0-9_!@#$%^&*.-]{8,}['"`]/i.test(scriptSource),
    false,
    'publish-openflux-org.mjs must not hardcode plaintext credentials'
  );

  // Runtime check 1: Default invocation (implicit --dry-run) must exit 0 with zero network calls
  const defaultRun = spawnSync(process.execPath, [PUBLISH_SCRIPT_PATH], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, OPENFLUX_GITHUB_TOKEN: '' },
  });
  assert.equal(
    defaultRun.status,
    0,
    `Default dry-run failed with code ${defaultRun.status}: ${defaultRun.stderr}`
  );
  assert.match(defaultRun.stdout, /DRY-RUN/i);
  assert.match(defaultRun.stdout, /OpenFlux-Hub/);
  assert.match(defaultRun.stdout, /estrellakuta/);
  assert.equal(/onekuta/i.test(defaultRun.stdout), false);

  // Runtime check 2: --json dry-run outputs exact structured plan for all 7 OpenFlux-Hub repos
  const jsonRun = spawnSync(process.execPath, [PUBLISH_SCRIPT_PATH, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, OPENFLUX_GITHUB_TOKEN: '' },
  });
  assert.equal(jsonRun.status, 0, `Dry-run --json failed: ${jsonRun.stderr}`);
  const plan = JSON.parse(jsonRun.stdout);
  assert.equal(plan.mode, 'dry-run');
  assert.equal(plan.org, 'OpenFlux-Hub');
  assert.equal(plan.maintainer, 'estrellakuta');
  assert.equal(plan.tokenEnvVar, 'OPENFLUX_GITHUB_TOKEN');
  assert.equal(plan.repositories.length, 9);
  for (const repoName of ALL_NINE_REPOS) {
    const entry = plan.repositories.find((r) => r.name === repoName);
    assert.ok(entry, `Dry-run plan must include ${repoName}`);
    assert.equal(entry.fullName, `OpenFlux-Hub/${repoName}`);
    assert.equal(entry.localExists, true);
  }

  // Runtime check 3: --execute without OPENFLUX_GITHUB_TOKEN must refuse safely (exit 1)
  const missingTokenRun = spawnSync(process.execPath, [PUBLISH_SCRIPT_PATH, '--execute'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, OPENFLUX_GITHUB_TOKEN: '' },
  });
  assert.equal(missingTokenRun.status, 1);
  assert.match(missingTokenRun.stderr, /OPENFLUX_GITHUB_TOKEN/);
});
