import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  TARGET_EXE_NAME,
  LEGACY_EXE_NAME,
  normalizePeVersion,
  resolveTargetVersionMetadata,
  isBusyLockError,
  ensureRenamedAppExe,
  patchExeVersion,
} = require('../../tools/patch-exe-version.cjs');

const SOURCE_DIR = path.resolve(import.meta.dirname, '../..');
const ROOT_DIR = path.resolve(SOURCE_DIR, '..');

describe('Windows PE Version Sync & Packaging Alignment', () => {
  it('normalizes release and semver strings to 4-part uint16 PE versions', () => {
    assert.deepEqual(normalizePeVersion('1.1.7'), {
      peVersion: '1.1.7.0',
      productVersion: '1.1.7',
      channelHint: 'release',
      valid: true,
    });
    assert.deepEqual(normalizePeVersion('v2.4.1-rc.1'), {
      peVersion: '2.4.1.0',
      productVersion: '2.4.1-rc.1',
      channelHint: 'release',
      valid: true,
    });
    assert.deepEqual(normalizePeVersion('1.2.99999.4'), {
      peVersion: '1.2.65535.4',
      productVersion: '1.2.99999.4',
      channelHint: 'release',
      valid: true,
    });
  });

  it('normalizes beta date-coded versions to valid 4-part PE versions while keeping exact ProductVersion', () => {
    assert.deepEqual(normalizePeVersion('beta0.26.11.01.2'), {
      peVersion: '0.26.1101.2',
      productVersion: 'beta0.26.11.01.2',
      channelHint: 'beta',
      valid: true,
    });
    assert.deepEqual(normalizePeVersion('beta0.26.12.06'), {
      peVersion: '0.26.1206.0',
      productVersion: 'beta0.26.12.06',
      channelHint: 'beta',
      valid: true,
    });
  });

  it('falls back safely on empty or invalid version strings', () => {
    const empty = normalizePeVersion('');
    assert.equal(empty.peVersion, '1.0.0.0');
    assert.equal(empty.valid, false);
  });

  it('resolves release and beta channel metadata from package.json / build-info / manifest for OpenFlux Hub', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(SOURCE_DIR, 'package.json'), 'utf-8'));
    const releaseMeta = resolveTargetVersionMetadata({ channel: 'release' });
    assert.equal(releaseMeta.productVersion, pkg.version);
    assert.equal(releaseMeta.peVersion, normalizePeVersion(pkg.version).peVersion);
    assert.equal(releaseMeta.fileDescription, 'OpenFlux Hub');
    assert.equal(releaseMeta.productName, 'OpenFlux Hub');
    assert.equal(releaseMeta.companyName, 'OpenFlux Hub');
    assert.match(releaseMeta.legalCopyright, /^Copyright © \d{4} OpenFlux Hub$/);
    assert.equal(releaseMeta.originalFilename, 'OpenFlux-Hub.exe');
    assert.equal(releaseMeta.internalName, 'OpenFlux Hub');

    const betaMeta = resolveTargetVersionMetadata({
      channel: 'beta',
      explicitVersion: 'beta0.26.11.01.2',
    });
    assert.equal(betaMeta.peVersion, '0.26.1101.2');
    assert.equal(betaMeta.productVersion, 'beta0.26.11.01.2');
    assert.equal(betaMeta.productName, 'OpenFlux Hub');
    assert.equal(betaMeta.originalFilename, 'OpenFlux-Hub.exe');
  });

  it('auto-renames legacy AstraFlux-HUB.exe and OpenFlux.exe to OpenFlux-Hub.exe safely when target does not exist', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openflux-exe-rename-'));
    try {
      const legacyPath = path.join(tmpDir, LEGACY_EXE_NAME);
      const targetPath = path.join(tmpDir, TARGET_EXE_NAME);
      fs.writeFileSync(legacyPath, 'MZ-stub', 'utf-8');

      const renamed = ensureRenamedAppExe(tmpDir);
      assert.equal(renamed.ok, true);
      assert.equal(renamed.renamed, true);
      assert.equal(renamed.exePath, targetPath);
      assert.equal(fs.existsSync(targetPath), true);
      assert.equal(fs.existsSync(legacyPath), false);

      // Idempotent second call when OpenFlux-Hub.exe already exists
      const already = ensureRenamedAppExe(tmpDir);
      assert.equal(already.ok, true);
      assert.equal(already.renamed, false);
      assert.equal(already.exePath, targetPath);

      // Also migrates intermediate OpenFlux.exe -> OpenFlux-Hub.exe
      const midDir = path.join(tmpDir, 'mid');
      fs.mkdirSync(midDir, { recursive: true });
      const midLegacy = path.join(midDir, 'OpenFlux.exe');
      const midTarget = path.join(midDir, TARGET_EXE_NAME);
      fs.writeFileSync(midLegacy, 'MZ-stub', 'utf-8');
      const midRenamed = ensureRenamedAppExe(midDir);
      assert.equal(midRenamed.ok, true);
      assert.equal(midRenamed.renamed, true);
      assert.equal(midRenamed.exePath, midTarget);
      assert.equal(fs.existsSync(midTarget), true);
      assert.equal(fs.existsSync(midLegacy), false);

      // Missing directory / no exe returns missing
      const emptyDir = path.join(tmpDir, 'empty');
      fs.mkdirSync(emptyDir, { recursive: true });
      const missing = ensureRenamedAppExe(emptyDir);
      assert.equal(missing.ok, false);
      assert.equal(missing.reason, 'missing');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('detects EBUSY / Windows sharing-violation lock errors and skips missing EXEs cleanly', () => {
    assert.equal(isBusyLockError({ code: 'EBUSY', message: 'resource busy' }), true);
    assert.equal(isBusyLockError({ message: 'Unable to open file for writing (sharing violation)' }), true);
    assert.equal(isBusyLockError({ stderr: 'Fatal error: Unable to commit changes' }), true);
    assert.equal(isBusyLockError({ message: 'unexpected syntax error' }), false);

    const missingRes = patchExeVersion(path.join(ROOT_DIR, 'nonexistent_exe_for_test.exe'), { version: '1.1.7' });
    assert.equal(missingRes.ok, false);
    assert.equal(missingRes.skipped, true);
    assert.equal(missingRes.reason, 'missing');
  });

  it('wires OpenFlux-Hub.exe PE sync & watcher binary staging into repack.js, patch-exe-version.cjs, package-release.cjs, installer.iss, and cleans package.json metadata', () => {
    const repackSrc = fs.readFileSync(path.join(SOURCE_DIR, 'repack.js'), 'utf-8');
    const patchExeSrc = fs.readFileSync(path.join(SOURCE_DIR, 'tools', 'patch-exe-version.cjs'), 'utf-8');
    const pkgReleaseSrc = fs.readFileSync(path.join(SOURCE_DIR, 'tools', 'package-release.cjs'), 'utf-8');
    const issSrc = fs.readFileSync(path.join(SOURCE_DIR, 'tools', 'installer.iss'), 'utf-8');
    const pkgJson = JSON.parse(fs.readFileSync(path.join(SOURCE_DIR, 'package.json'), 'utf-8'));

    assert.match(repackSrc, /patch-exe-version\.cjs/);
    assert.match(repackSrc, /ensureRenamedAppExe/);
    assert.match(repackSrc, /syncAppDirExeVersions/);
    assert.match(repackSrc, /OpenFlux-Hub\.exe/);
    assert.match(patchExeSrc, /'OriginalFilename'/);
    assert.match(patchExeSrc, /'InternalName'/);
    assert.match(patchExeSrc, /OpenFlux-Hub\.exe/);
    assert.match(pkgReleaseSrc, /patch-exe-version\.cjs/);
    assert.match(pkgReleaseSrc, /patchExeVersion/);
    assert.match(pkgReleaseSrc, /astraflux-watcher\.exe/);
    assert.match(issSrc, /VersionInfoVersion=\{#MyAppPeVersion\}/);
    assert.match(issSrc, /resources\\bin\\astraflux-watcher\.exe/);
    assert.equal(pkgJson.name, 'astraflux-hub');
    assert.equal(pkgJson.productName, 'OpenFlux Hub');
    assert.equal(pkgJson.author, 'Kutaze');
    assert.match(pkgJson.description, /OpenFlux Hub/);
    assert.doesNotMatch(pkgJson.description, /星流驱动|AstraFlux/);
  });
});
