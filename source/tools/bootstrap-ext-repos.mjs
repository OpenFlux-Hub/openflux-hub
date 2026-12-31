#!/usr/bin/env node
/**
 * OpenFlux Standalone Multi-Repo Bootstrapper (SDK v1)
 *
 * Generates/syncs 9 completely independent Git repositories under `<repoRoot>/ext-repos/`:
 *   1. ext-sparklink-keyboard  (1st package: SparkLink PlayJoy magnetic-axis keyboard driver)
 *   2. ext-mchose-keyboard     (MCHOSE flagship keyboard driver - 21 models incl. GT 75 & God 60)
 *   3. ext-mchose-mouse        (MCHOSE flagship mouse + MagDock companion driver)
 *   4. ext-via-keyboard        (QMK / VIA / Vial custom keyboard driver)
 *   5. ext-zmk-keyboard        (ZMK Studio wireless/split custom keyboard driver)
 *   6. feat-auto-switch        (Cross-brand foreground app auto profile-slot switcher)
 *   7. feat-gif-lighting       (Cross-brand live GIF/image RGB streaming lighting engine)
 *   8. feat-rgb-sync           (Cross-brand 2D multi-layer RGB and audio sync studio)
 *   9. extension-registry      (Official OpenFlux-Hub/extension-registry index repository)
 *
 * Security & Hygiene Guarantees:
 *   - Never runs `git push` and never registers remotes containing credentials/tokens.
 *   - Configures local git committer strictly as `Estrella Kuta <estrellakuta@users.noreply.github.com>`.
 *   - Zero escaping `../../` imports outside each repository's `src/` directory.
 *   - Zero Emoji and zero plaintext secrets across all generated files.
 *   - Compiles all 8 extension repos via `build-afext.mjs` into an `os.tmpdir()` scratch dir
 *     to verify 6/6 SDK v1 gates and populate real `registry.json` hashes before cleaning up.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  buildExtensionPackage,
  generateRegistryIndex,
  DEFAULT_DOWNLOAD_BASE_URL,
  DEFAULT_MIRROR_BASE_URL,
} from './build-afext.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SOURCE_ROOT, '..');
const MODULES_DIR = path.join(SOURCE_ROOT, 'src', 'modules');
const DEFAULT_EXT_REPOS_DIR = path.join(REPO_ROOT, 'ext-repos');

export const OPENFLUX_ORG = 'OpenFlux-Hub';
export const GIT_COMMITTER_NAME = 'Estrella Kuta';
export const GIT_COMMITTER_EMAIL = 'estrellakuta@users.noreply.github.com';

export const EXTENSION_REPO_SPECS = Object.freeze([
  Object.freeze({
    repoName: 'ext-sparklink-keyboard',
    moduleId: 'sparklink-keyboard',
    packageName: '@openflux/ext-sparklink-keyboard',
    title: 'OpenFlux SparkLink Keyboard Extension',
    description:
      'OpenFlux SDK v1 flagship device extension (1st package) for SparkLink PlayJoy magnetic-axis keyboards.',
    needsDeviceKeyHelper: true,
    deviceKeyHelperRel: 'deviceKeyHelper.js',
    copySparklinkDevices: true,
  }),
  Object.freeze({
    repoName: 'ext-mchose-keyboard',
    moduleId: 'mchose-keyboard',
    packageName: '@openflux/ext-mchose-keyboard',
    title: 'OpenFlux MCHOSE Keyboard Extension',
    description:
      'OpenFlux SDK v1 flagship device extension for MCHOSE GT 75, God 60, Ace 60/68/75, Jet 75, Mix 87, and GLW/QHW keyboards.',
    needsDeviceKeyHelper: true,
    deviceKeyHelperRel: 'utils/deviceKeyHelper.js',
    copySparklinkDevices: false,
  }),
  Object.freeze({
    repoName: 'ext-mchose-mouse',
    moduleId: 'mchose-mouse',
    packageName: '@openflux/ext-mchose-mouse',
    title: 'OpenFlux MCHOSE Mouse Extension',
    description:
      'OpenFlux SDK v1 flagship 8-component device extension for MCHOSE A5 V3 Ultra+ wireless mouse and MagDock companion.',
    needsDeviceKeyHelper: true,
    deviceKeyHelperRel: 'utils/deviceKeyHelper.js',
    copySparklinkDevices: false,
  }),
  Object.freeze({
    repoName: 'ext-via-keyboard',
    moduleId: 'via-keyboard',
    packageName: '@openflux/ext-via-keyboard',
    title: 'OpenFlux VIA / Vial Keyboard Extension',
    description:
      'OpenFlux SDK v1 device extension for QMK / VIA / Vial custom keyboards over WebHID Raw HID (0xFF60:0x0061).',
    needsDeviceKeyHelper: true,
    deviceKeyHelperRel: 'utils/deviceKeyHelper.js',
    copySparklinkDevices: false,
  }),
  Object.freeze({
    repoName: 'ext-zmk-keyboard',
    moduleId: 'zmk-keyboard',
    packageName: '@openflux/ext-zmk-keyboard',
    title: 'OpenFlux ZMK Studio Keyboard Extension',
    description:
      'OpenFlux SDK v1 standalone device extension for ZMK Studio wireless/split keyboards over WebSerial and BLE GATT.',
    needsDeviceKeyHelper: true,
    deviceKeyHelperRel: 'utils/deviceKeyHelper.js',
    copySparklinkDevices: false,
  }),
  Object.freeze({
    repoName: 'feat-auto-switch',
    moduleId: 'feat-auto-switch',
    packageName: '@openflux/feat-auto-switch',
    title: 'OpenFlux Auto Profile Switch Feature Extension',
    description:
      'OpenFlux SDK v1 cross-brand feature extension for automatic onboard profile switching via cap:profile.slot@1.',
    needsDeviceKeyHelper: false,
    deviceKeyHelperRel: null,
    copySparklinkDevices: false,
  }),
  Object.freeze({
    repoName: 'feat-gif-lighting',
    moduleId: 'feat-gif-lighting',
    packageName: '@openflux/feat-gif-lighting',
    title: 'OpenFlux GIF Live Lighting Feature Extension',
    description:
      'OpenFlux SDK v1 cross-brand feature extension for real-time GIF/image RGB frame streaming via cap:rgb.live-frame@1.',
    needsDeviceKeyHelper: false,
    deviceKeyHelperRel: null,
    copySparklinkDevices: false,
  }),
  Object.freeze({
    repoName: 'feat-rgb-sync',
    moduleId: 'feat-rgb-sync',
    packageName: '@openflux/feat-rgb-sync',
    title: 'OpenFlux Multi-Brand RGB Sync Feature Extension',
    description:
      'OpenFlux SDK v1 cross-brand feature extension for 2D multi-layer RGB and audio sync via cap:rgb.live-frame@1.',
    needsDeviceKeyHelper: false,
    deviceKeyHelperRel: null,
    copySparklinkDevices: false,
  }),
]);

export const REGISTRY_REPO_SPEC = Object.freeze({
  repoName: 'extension-registry',
  packageName: '@openflux/extension-registry',
  title: 'OpenFlux Official Extension Registry',
  description:
    'Official OpenFlux-Hub extension registry index (registry.json) and signed .afext release workflow.',
});

const DEVICE_KEY_HELPER_SOURCE = `/**
 * Self-contained collision-resistant deviceKey helper (OpenFlux SDK v1).
 * Prevents USB SerialNumber placeholder collisions (e.g. "0123456789").
 */

export const PLACEHOLDER_SN_SET = new Set([
  '',
  '0123456789',
  '00000000',
  '12345678',
  '123123123',
  '9999',
  'unknown',
]);

/**
 * Determine whether a USB SerialNumber string is a known placeholder / invalid value.
 * @param {string | number | null | undefined} sn
 * @returns {boolean}
 */
export function isPlaceholderSerialNumber(sn) {
  if (sn === null || sn === undefined) return true;
  const normalized = String(sn).trim().toLowerCase();
  if (!normalized) return true;
  return PLACEHOLDER_SN_SET.has(normalized);
}

function formatHex4(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.trunc(value).toString(16).padStart(4, '0').toLowerCase();
  }
  if (typeof value === 'string' && value.trim()) {
    const cleaned = value.trim().replace(/^0x/i, '');
    const parsed = Number.parseInt(cleaned, 16);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed.toString(16).padStart(4, '0').toLowerCase();
    }
  }
  return '0000';
}

function normalizeProductName(productName) {
  if (typeof productName !== 'string') return 'Unknown Device';
  const cleaned = productName
    .replace(/[\\u0000-\\u001F\\u007F]/g, '')
    .replace(/:/g, '-')
    .replace(/\\s+/g, ' ')
    .trim();
  return cleaned || 'Unknown Device';
}

/**
 * Build a collision-resistant stable deviceKey independent of USB SerialNumber.
 * Format: \`<extId>:<category>:<protocolFamily>:<vidHex>:<pidHex>:<normalizedProductName>\`
 */
export function buildStableDeviceKey({
  extensionId = 'unknown',
  category = 'other',
  protocolFamily = 'default',
  vendorId = 0,
  productId = 0,
  productName = 'Unknown Device',
} = {}) {
  const ext = String(extensionId || 'unknown').trim() || 'unknown';
  const cat = String(category || 'other').trim() || 'other';
  const proto = String(protocolFamily || 'default').trim() || 'default';
  const vidHex = formatHex4(vendorId);
  const pidHex = formatHex4(productId);
  const name = normalizeProductName(productName);
  return \`\${ext}:\${cat}:\${proto}:\${vidHex}:\${pidHex}:\${name}\`;
}
`;

function safeRemoveDir(dirPath) {
  if (!fs.existsSync(dirPath)) return;
  try {
    fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  } catch {
    // On Windows, .git pack files may be marked read-only; clear attributes and retry.
    const walkChmod = (current) => {
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        try {
          fs.chmodSync(full, 0o666);
        } catch {
          // ignore
        }
        if (entry.isDirectory()) {
          walkChmod(full);
        }
      }
    };
    walkChmod(dirPath);
    fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
}

function writeTextFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function prepareRepoDirPreservingGit(repoDir) {
  const gitDir = path.join(repoDir, '.git');
  if (fs.existsSync(gitDir)) {
    for (const entry of fs.readdirSync(repoDir)) {
      if (entry === '.git') continue;
      safeRemoveDir(path.join(repoDir, entry));
    }
    return true;
  }
  safeRemoveDir(repoDir);
  fs.mkdirSync(repoDir, { recursive: true });
  return false;
}

function initStandaloneGitRepo(repoDir, initialCommitMessage, syncCommitMessage = initialCommitMessage) {
  const hadGit = fs.existsSync(path.join(repoDir, '.git'));
  if (!hadGit) {
    runGit(repoDir, ['init', '-b', 'main']);
  }
  runGit(repoDir, ['config', 'user.name', GIT_COMMITTER_NAME]);
  runGit(repoDir, ['config', 'user.email', GIT_COMMITTER_EMAIL]);
  runGit(repoDir, ['add', '-A']);
  const pendingStatus = runGit(repoDir, ['status', '--short']);
  if (pendingStatus || !hadGit) {
    runGit(repoDir, ['commit', '-m', hadGit ? syncCommitMessage : initialCommitMessage]);
  }
  const headHash = runGit(repoDir, ['rev-parse', '--short', 'HEAD']);
  const status = runGit(repoDir, ['status', '--short']);
  if (status) {
    throw new Error(`Expected clean git status in "${repoDir}", got:\n${status}`);
  }
  return headHash;
}

function rewriteModuleSource(content, spec, relPosixPath) {
  let next = content;

  // Rewrite any ui-kit relative path import to @openflux/ui-kit
  next = next.replace(
    /(from\s+['"])(?:\.\.\/)+ui-kit(?:\/index\.js)?(['"])/g,
    '$1@openflux/ui-kit$2'
  );

  // Rewrite sparklinkDevices import to local src/sparklinkDevices.js
  if (spec.copySparklinkDevices) {
    next = next.replace(
      /(from\s+['"])(?:\.\.\/)+constants\/sparklinkDevices\.js(['"])/g,
      '$1./sparklinkDevices.js$2'
    );
  }

  // Rewrite DeviceHubManager helper import to local self-contained helper
  if (spec.needsDeviceKeyHelper && spec.deviceKeyHelperRel) {
    const fileDir = path.posix.dirname(relPosixPath);
    let helperImport = path.posix.relative(fileDir, spec.deviceKeyHelperRel);
    if (!helperImport.startsWith('.')) {
      helperImport = `./${helperImport}`;
    }
    next = next.replace(
      /(from\s+['"])(?:\.\.\/)+shell\/DeviceHubManager\.js(['"])/g,
      `$1${helperImport}$2`
    );
  }

  // Align entry field in src/index.js with standalone repo manifest.json
  if (relPosixPath === 'index.js') {
    next = next.replace(/(entry\s*:\s*['"])\.\/index\.js(['"])/, '$1./src/index.js$2');
  }

  return next;
}

function copyAndRewriteSrcTree(srcRootDir, destSrcDir, spec) {
  const walk = (currentDir, relPrefix) => {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = path.join(currentDir, entry.name);
      const relPosix = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      const destPath = path.join(destSrcDir, ...relPosix.split('/'));

      if (entry.isDirectory()) {
        fs.mkdirSync(destPath, { recursive: true });
        walk(srcPath, relPosix);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx'].includes(ext)) {
          const raw = fs.readFileSync(srcPath, 'utf8');
          const rewritten = rewriteModuleSource(raw, spec, relPosix);
          writeTextFile(destPath, rewritten);
        } else {
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.copyFileSync(srcPath, destPath);
        }
      }
    }
  };

  fs.mkdirSync(destSrcDir, { recursive: true });
  walk(srcRootDir, '');
}

function assertZeroEscapingRelativeImports(srcDir, repoName) {
  const absSrc = path.resolve(srcDir);
  const importRe = /\b(?:from|import)\s*\(?\s*['"](\.\.[^'"]+)['"]/g;

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && /\.(?:js|jsx|mjs|cjs|ts|tsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        let match;
        while ((match = importRe.exec(content)) !== null) {
          const specifier = match[1];
          const resolved = path.resolve(path.dirname(full), specifier);
          const rel = path.relative(absSrc, resolved);
          if (rel.startsWith('..') || path.isAbsolute(rel)) {
            throw new Error(
              `[${repoName}] Escaping relative import detected in "${path.relative(absSrc, full)}": "${specifier}"`
            );
          }
        }
      }
    }
  };

  walk(absSrc);
}

function buildExtensionGitignore() {
  return `# Dependencies & local build artifacts
node_modules/
dist/
*.afext
*.log

# OS / Editor files
.DS_Store
Thumbs.db
.vscode/
.idea/
`;
}

function buildExtensionPackageJson(spec, manifest) {
  const pkg = {
    name: spec.packageName,
    version: manifest.version || '1.0.0',
    private: false,
    type: 'module',
    description: spec.description,
    license: manifest.license || 'MIT',
    author: `${GIT_COMMITTER_NAME} <${GIT_COMMITTER_EMAIL}>`,
    repository: {
      type: 'git',
      url: `https://github.com/${OPENFLUX_ORG}/${spec.repoName}.git`,
    },
    main: './src/index.js',
    files: ['manifest.json', 'src', 'README.md'],
    peerDependencies: {
      react: '>=19.0.0',
      'lucide-react': '>=1.0.0',
      '@openflux/ui-kit': '^1.0.0',
    },
    keywords: [
      'openflux',
      'openflux-extension',
      'sdk-v1',
      manifest.type,
      manifest.id,
    ].filter(Boolean),
    scripts: {
      verify: 'echo "Run via OpenFlux host: node source/tools/verify-ext.mjs <this-repo>"',
      pack: 'echo "Run via OpenFlux host: node source/tools/build-afext.mjs <this-repo>"',
    },
  };
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

function buildExtensionReadme(spec, manifest) {
  const capabilitiesLines = [];
  if (Array.isArray(manifest.provides) && manifest.provides.length > 0) {
    capabilitiesLines.push(`- **Provides**: ${manifest.provides.map((c) => `\`${c}\``).join(', ')}`);
  }
  if (Array.isArray(manifest.requires) && manifest.requires.length > 0) {
    capabilitiesLines.push(`- **Requires**: ${manifest.requires.map((c) => `\`${c}\``).join(', ')}`);
  }
  const permissionsText = Array.isArray(manifest.permissions)
    ? manifest.permissions.map((p) => `\`${p}\``).join(', ')
    : 'none';

  return `# ${spec.title}

${spec.description}

## Extension Metadata (OpenFlux SDK v1)

- **Repository**: \`${OPENFLUX_ORG}/${spec.repoName}\`
- **Extension ID**: \`${manifest.id}\`
- **Type**: \`${manifest.type}\`
- **Version**: \`${manifest.version}\`
- **SDK API Version**: \`${manifest.sdkApiVersion}\`
- **Entry**: \`${manifest.entry}\`
- **Permissions**: ${permissionsText}
${capabilitiesLines.join('\n')}

## Self-Contained Architecture

This repository is a standalone Git repository with zero parent-directory (\`../../\`) imports.
Shared host dependencies (\`react\`, \`lucide-react\`, and \`@openflux/ui-kit\`) are externalized by
\`build-afext.mjs\` and resolved at runtime via \`globalThis.__ASTRAFLUX_HOST_SHARED__\`.

## Build & Verify (Local)

From an OpenFlux-HUB workspace:

\`\`\`bash
node source/tools/build-afext.mjs ../ext-repos/${spec.repoName}
\`\`\`

This compiles \`src/index.js\` into a single-file ESM \`entry.mjs\`, runs all 6 \`verify-ext.mjs\`
compliance gates, and packs a signed or unsigned \`.afext\` archive.
`;
}

function buildExtensionCiWorkflow(spec) {
  return `name: OpenFlux Extension CI

on:
  push:
    branches:
      - main
  pull_request:
    branches:
      - main
  workflow_dispatch:

permissions:
  contents: read

jobs:
  validate-manifest-and-hygiene:
    name: Validate SDK v1 Manifest & Hygiene (${spec.repoName})
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Check manifest.json and zero-emoji hygiene
        run: |
          node -e '
            const fs = require("node:fs");
            const path = require("node:path");
            const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
            if (manifest.sdkApiVersion !== 1) throw new Error("sdkApiVersion must be 1");
            if (!manifest.id || !manifest.entry) throw new Error("manifest.id and manifest.entry are required");
            const entryPath = path.resolve(manifest.entry);
            if (!fs.existsSync(entryPath)) throw new Error("Missing entry file: " + manifest.entry);
            const allowed = new Set(["\\u2194","\\u2195","\\u2192","\\u2190","\\u2191","\\u2193","\\u2713","\\u2714","\\u2717","\\u2718","\\u00D7","\\u2122","\\u00A9","\\u00AE"]);
            const re = /\\p{Extended_Pictographic}/gu;
            const walk = (d) => {
              for (const e of fs.readdirSync(d, { withFileTypes: true })) {
                if (e.name === ".git" || e.name === "node_modules") continue;
                const p = path.join(d, e.name);
                if (e.isDirectory()) walk(p);
                else if (/\\.(js|jsx|mjs|json|md|yml|yaml)$/.test(e.name)) {
                  const text = fs.readFileSync(p, "utf8");
                  for (const m of text.matchAll(re)) {
                    if (!allowed.has(m[0])) throw new Error("Forbidden Emoji in " + p);
                  }
                }
              }
            };
            walk(".");
            console.log("Manifest & hygiene check passed for", manifest.id + "@" + manifest.version);
          '
`;
}

function buildRegistryGitignore() {
  return `# Never commit binary .afext archives into git history; publish via GitHub Releases
*.afext
dist/
release-extensions/
node_modules/
*.log

# OS / Editor files
.DS_Store
Thumbs.db
.vscode/
.idea/
`;
}

function buildRegistryPackageJson() {
  const pkg = {
    name: REGISTRY_REPO_SPEC.packageName,
    version: '1.0.0',
    private: false,
    type: 'module',
    description: REGISTRY_REPO_SPEC.description,
    license: 'MIT',
    author: `${GIT_COMMITTER_NAME} <${GIT_COMMITTER_EMAIL}>`,
    repository: {
      type: 'git',
      url: `https://github.com/${OPENFLUX_ORG}/${REGISTRY_REPO_SPEC.repoName}.git`,
    },
    files: ['registry.json', 'README.md'],
    scripts: {
      validate: 'node -e "const r=JSON.parse(require(\'node:fs\').readFileSync(\'registry.json\',\'utf8\')); if(r.registryVersion!==1||!Array.isArray(r.extensions)||r.extensions.length===0) process.exit(1); console.log(\'Valid registry entries:\', r.extensions.length);"',
    },
  };
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

function buildRegistryReadme(registryObj) {
  const rows = (registryObj.extensions || [])
    .map(
      (ext, idx) =>
        `| ${idx + 1} | \`${ext.id}\` | \`${ext.type}\` | \`${ext.version}\` | ${ext.sizeLabel} | \`${ext.sha256.slice(0, 12)}...\` |`
    )
    .join('\n');

  return `# ${REGISTRY_REPO_SPEC.title}

Official SDK v1 extension index for **${OPENFLUX_ORG}**.

## Indexed Extensions

| # | Extension ID | Type | Version | Package Size | SHA-256 Prefix |
| --- | --- | --- | --- | --- | --- |
${rows}

## Policy

- Binary \`.afext\` packages are distributed via GitHub Releases (\`${DEFAULT_DOWNLOAD_BASE_URL}\`), not committed to git history.
- Every package indexed in \`registry.json\` must pass all 6 \`verify-ext.mjs\` compliance gates prior to release.
- Production releases are signed with Ed25519 via CI secret \`AFEXT_PRIVATE_KEY_PEM\` (never stored in repository files).
`;
}

function buildRegistryCiWorkflow() {
  return `name: Validate & Publish OpenFlux Extension Registry

on:
  push:
    branches:
      - main
    tags:
      - 'ext-v*'
  pull_request:
    branches:
      - main
  workflow_dispatch:

permissions:
  contents: read

jobs:
  validate-registry-index:
    name: Validate registry.json Schema & Hashes
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Verify registry.json integrity
        run: |
          node -e '
            const fs = require("node:fs");
            const data = JSON.parse(fs.readFileSync("registry.json", "utf8"));
            if (data.registryVersion !== 1) throw new Error("registryVersion must be 1");
            if (!Array.isArray(data.extensions) || data.extensions.length < 6) {
              throw new Error("Expected at least 6 extensions in registry.json");
            }
            const seen = new Set();
            for (const ext of data.extensions) {
              if (!ext.id || seen.has(ext.id)) throw new Error("Duplicate or empty extension id: " + ext.id);
              seen.add(ext.id);
              if (!/^[a-f0-9]{64}$/.test(ext.sha256 || "")) {
                throw new Error("Invalid sha256 for " + ext.id);
              }
              if (typeof ext.sizeBytes !== "number" || ext.sizeBytes <= 0) {
                throw new Error("Invalid sizeBytes for " + ext.id);
              }
              if (!String(ext.downloadUrl || "").includes("OpenFlux-Hub/extension-registry")) {
                throw new Error("Unexpected downloadUrl for " + ext.id);
              }
            }
            if (data.extensions[0].id !== "sparklink-keyboard") {
              throw new Error("First registry package must be sparklink-keyboard");
            }
            console.log("Validated registry.json with", data.extensions.length, "extensions.");
          '
`;
}

async function loadSourceModuleManifest(moduleId) {
  const entryFile = path.join(MODULES_DIR, moduleId, 'index.js');
  const mod = await import(`${pathToFileURL(entryFile).href}?bootstrap=${Date.now()}`);
  const manifest = mod.manifest || mod.default?.manifest;
  if (!manifest || typeof manifest !== 'object') {
    throw new Error(`Unable to read exported manifest from "${entryFile}"`);
  }
  return JSON.parse(JSON.stringify(manifest));
}

/**
 * Generate all 6 standalone Git repositories under `targetRoot` (default: `<repoRoot>/ext-repos`).
 *
 * @param {{ targetRoot?: string, quiet?: boolean }} [options]
 */
export async function bootstrapExtRepos(options = {}) {
  const targetRoot = path.resolve(options.targetRoot || DEFAULT_EXT_REPOS_DIR);
  const quiet = Boolean(options.quiet);
  fs.mkdirSync(targetRoot, { recursive: true });

  const createdRepos = [];

  // Step 1: Bootstrap/sync the 6 standalone extension repositories (SparkLink 1st!)
  for (const spec of EXTENSION_REPO_SPECS) {
    const srcModuleDir = path.join(MODULES_DIR, spec.moduleId);
    if (!fs.existsSync(srcModuleDir)) {
      throw new Error(`Source module directory not found: ${srcModuleDir}`);
    }

    const repoDir = path.join(targetRoot, spec.repoName);
    const hadGit = prepareRepoDirPreservingGit(repoDir);

    const srcDestDir = path.join(repoDir, 'src');
    copyAndRewriteSrcTree(srcModuleDir, srcDestDir, spec);

    if (spec.copySparklinkDevices) {
      const sparklinkDevicesSrc = path.join(SOURCE_ROOT, 'src', 'constants', 'sparklinkDevices.js');
      const sparklinkDevicesDest = path.join(srcDestDir, 'sparklinkDevices.js');
      fs.copyFileSync(sparklinkDevicesSrc, sparklinkDevicesDest);
    }

    if (spec.needsDeviceKeyHelper && spec.deviceKeyHelperRel) {
      const helperPath = path.join(srcDestDir, ...spec.deviceKeyHelperRel.split('/'));
      writeTextFile(helperPath, DEVICE_KEY_HELPER_SOURCE);
    }

    // Verify zero escaping `../../` imports outside `src/`
    assertZeroEscapingRelativeImports(srcDestDir, spec.repoName);

    // Build synchronized manifest.json from the authoritative module manifest
    const rawManifest = await loadSourceModuleManifest(spec.moduleId);
    const repoManifest = {
      ...rawManifest,
      sdkApiVersion: 1,
      entry: './src/index.js',
      description: spec.description,
    };

    writeTextFile(path.join(repoDir, 'manifest.json'), `${JSON.stringify(repoManifest, null, 2)}\n`);
    writeTextFile(path.join(repoDir, '.gitignore'), buildExtensionGitignore());
    writeTextFile(path.join(repoDir, 'package.json'), buildExtensionPackageJson(spec, repoManifest));
    writeTextFile(path.join(repoDir, 'README.md'), buildExtensionReadme(spec, repoManifest));
    writeTextFile(
      path.join(repoDir, '.github', 'workflows', 'ci.yml'),
      buildExtensionCiWorkflow(spec)
    );

    const commitHash = initStandaloneGitRepo(
      repoDir,
      `chore: initial standalone OpenFlux SDK v1 extension (${spec.moduleId})`,
      `chore: sync ${spec.moduleId} with OpenFlux Hub main repo`
    );

    createdRepos.push({
      repoName: spec.repoName,
      moduleId: spec.moduleId,
      repoDir,
      commitHash,
    });

    if (!quiet) {
      process.stdout.write(
        `[ok] ${hadGit ? 'Synced' : 'Bootstrapped'} ${spec.repoName} (${spec.moduleId}@${repoManifest.version}) @ ${commitHash}\n`
      );
    }
  }

  // Step 2: Compile all 6 standalone extension repos into a temp dir to verify 6/6 gates and build real registry.json
  const tmpBuildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-registry-build-'));
  let builtPackages = [];
  try {
    for (const item of createdRepos) {
      const pkg = await buildExtensionPackage(item.repoDir, {
        outDir: tmpBuildDir,
      });
      builtPackages.push(pkg);
      if (!quiet) {
        process.stdout.write(
          `[verify+pack] ${pkg.id}@${pkg.version} -> ${pkg.sizeLabel} (sha256:${pkg.sha256.slice(0, 12)}...)\n`
        );
      }
    }
  } finally {
    safeRemoveDir(tmpBuildDir);
  }

  // Step 3: Bootstrap/sync the 7th repository: OpenFlux-Hub/extension-registry
  const registryIndex = generateRegistryIndex(builtPackages, {
    downloadBaseUrl: DEFAULT_DOWNLOAD_BASE_URL,
    mirrorBaseUrl: DEFAULT_MIRROR_BASE_URL,
  });

  const registryDir = path.join(targetRoot, REGISTRY_REPO_SPEC.repoName);
  const registryHadGit = prepareRepoDirPreservingGit(registryDir);

  writeTextFile(
    path.join(registryDir, 'registry.json'),
    `${JSON.stringify(registryIndex, null, 2)}\n`
  );
  writeTextFile(path.join(registryDir, '.gitignore'), buildRegistryGitignore());
  writeTextFile(path.join(registryDir, 'package.json'), buildRegistryPackageJson());
  writeTextFile(path.join(registryDir, 'README.md'), buildRegistryReadme(registryIndex));
  writeTextFile(
    path.join(registryDir, '.github', 'workflows', 'ci.yml'),
    buildRegistryCiWorkflow()
  );

  const registryCommit = initStandaloneGitRepo(
    registryDir,
    `chore: initial OpenFlux-Hub extension registry index (${registryIndex.extensions.length} verified SDK v1 packages)`,
    `chore: sync OpenFlux-Hub extension registry index (${registryIndex.extensions.length} verified SDK v1 packages)`
  );

  createdRepos.push({
    repoName: REGISTRY_REPO_SPEC.repoName,
    moduleId: 'extension-registry',
    repoDir: registryDir,
    commitHash: registryCommit,
  });

  if (!quiet) {
    process.stdout.write(
      `[ok] ${registryHadGit ? 'Synced' : 'Bootstrapped'} ${REGISTRY_REPO_SPEC.repoName} (${registryIndex.extensions.length} entries) @ ${registryCommit}\n`
    );
  }

  return {
    targetRoot,
    repos: createdRepos,
    registry: registryIndex,
  };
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

if (isMainModule()) {
  const args = process.argv.slice(2);
  let targetRoot = DEFAULT_EXT_REPOS_DIR;
  let jsonOut = false;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--out-dir' && args[i + 1]) {
      targetRoot = path.resolve(args[i + 1]);
      i += 1;
    } else if (args[i] === '--json') {
      jsonOut = true;
    }
  }

  bootstrapExtRepos({ targetRoot, quiet: jsonOut })
    .then((result) => {
      if (jsonOut) {
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      } else {
        process.stdout.write(
          `\nCompleted: ${result.repos.length} standalone Git repositories created in ${result.targetRoot}\n`
        );
      }
    })
    .catch((err) => {
      process.stderr.write(
        `bootstrap-ext-repos failed: ${err instanceof Error ? err.message : String(err)}\n`
      );
      process.exitCode = 1;
    });
}
