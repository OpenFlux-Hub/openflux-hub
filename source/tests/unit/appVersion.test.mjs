import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FALLBACK_APP_VERSION,
  FALLBACK_BUILD_TIMECODE,
  FALLBACK_BETA_VERSION,
  FALLBACK_BETA_TIMECODE,
  parseTimeCode,
  formatTimeCode,
  compareSemver,
  compareAppVersions,
} from '../../src/utils/appVersion.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

test('F1: fallback version constants match V1.3.1 (26.12.31)', () => {
  assert.equal(FALLBACK_APP_VERSION, '1.3.1');
  assert.equal(FALLBACK_BUILD_TIMECODE, '26.12.31');
  assert.equal(FALLBACK_BETA_VERSION, 'beta0.26.12.31');
  assert.equal(FALLBACK_BETA_TIMECODE, '26.12.31');
});

test('F1: parseTimeCode and formatTimeCode handle 2-part and revision build codes', () => {
  assert.equal(parseTimeCode('26.11.01.2'), 26110102);
  assert.equal(parseTimeCode('beta0.26.11.01.2'), 26110102);
  assert.equal(parseTimeCode('2026-11-01'), 26110101);
  assert.equal(formatTimeCode(26110102), '26.11.01.2');
  assert.equal(formatTimeCode(26110101), '26.11.01');
  assert.equal(parseTimeCode(''), 0);
});

test('F1: compareSemver orders semantic versions accurately', () => {
  assert.equal(compareSemver('1.1.7', '1.1.6'), 1);
  assert.equal(compareSemver('v1.1.7', '1.1.7'), 0);
  assert.equal(compareSemver('1.1.6', '1.1.7'), -1);
});

test('F1: compareAppVersions blocks same-build repack false-positive updates on 1.1.7 / 26.11.01.2', () => {
  const res = compareAppVersions(
    '1.1.7',
    '1.1.7',
    'release',
    { appVersion: '1.1.7', buildTimeCode: '26.11.01.2' },
    '26.11.01.2'
  );
  assert.equal(res.hasUpdate, false);
  assert.equal(res.reason, 'already_latest_release');
});

test('F1: compareAppVersions detects same-version hotfix build when cloud timecode is newer', () => {
  const res = compareAppVersions(
    '1.1.7',
    '1.1.7',
    'release',
    { appVersion: '1.1.7', buildTimeCode: '26.11.01.3' },
    '26.11.01.2'
  );
  assert.equal(res.hasUpdate, true);
  assert.equal(res.isHotfix, true);
});

test('F1: compareAppVersions enforces beta anti-downgrade lock when switching back to older release', () => {
  const blocked = compareAppVersions(
    '1.1.7',
    'beta0.26.11.02.1',
    'release',
    { appVersion: '1.1.7', buildTimeCode: '26.11.01.2' },
    '26.11.02.1'
  );
  assert.equal(blocked.hasUpdate, false);
  assert.equal(blocked.cannotDowngradeFromBeta, true);

  const officialToBeta = compareAppVersions(
    'beta0.26.11.01.2',
    '1.1.7',
    'beta',
    { appVersion: 'beta0.26.11.01.2', buildTimeCode: '26.11.01.2' },
    '26.11.01.2'
  );
  assert.equal(officialToBeta.hasUpdate, true);
  assert.equal(officialToBeta.isBetaUpgradeFromOfficial, true);
});

test('F1 & F2: updaterService, App.jsx, GlobalSettingsModal, and software/更新日志.md are synced to 1.3.1 / 26.12.31', () => {
  const updaterSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/services/updaterService.js'), 'utf8');
  assert.doesNotMatch(updaterSrc, /CURRENT_APP_VERSION\s*=\s*'1\.1\.6'/);
  assert.doesNotMatch(updaterSrc, /26\.10\.29\.(1|3)/);
  assert.match(updaterSrc, /appVersion\.js/);

  const appSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/App.jsx'), 'utf8');
  assert.doesNotMatch(appSrc, /useState\(\{\s*version:\s*'1\.1\.6'/);
  assert.doesNotMatch(appSrc, /let\s+ver\s*=\s*'1\.1\.6'/);

  const modalSrc = fs.readFileSync(path.join(REPO_ROOT, 'source/src/components/GlobalSettingsModal.jsx'), 'utf8');
  const v131Idx = modalSrc.indexOf("version: 'v1.3.1'");
  const v130Idx = modalSrc.indexOf("version: 'v1.3.0'");
  const v120Idx = modalSrc.indexOf("version: 'v1.2.0'");
  assert.ok(v131Idx > -1 && v130Idx > -1 && v120Idx > -1 && v131Idx < v130Idx && v130Idx < v120Idx, 'v1.3.1 must precede v1.3.0 and v1.2.0 in RELEASE_CHANGELOG');
  const v131Block = modalSrc.slice(v131Idx, v130Idx);
  assert.match(v131Block, /isCurrent:\s*true/);
  assert.match(v131Block, /26\.12\.31/);
  const v130Block = modalSrc.slice(v130Idx, v120Idx);
  assert.match(v130Block, /isCurrent:\s*false/);
  assert.match(modalSrc, /version:\s*'beta0\.26\.12\.31'/);

  const changelogMd = fs.readFileSync(path.join(REPO_ROOT, 'software/更新日志.md'), 'utf8');
  assert.match(changelogMd, /V1\.3\.1/);
  const manifestPath = path.join(REPO_ROOT, 'software/manifest.json');
  const expectedBuildCode = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')).buildTimeCode
    : '26.12.31';
  assert.ok(
    changelogMd.includes(expectedBuildCode),
    `software/更新日志.md must include canonical buildTimeCode ${expectedBuildCode}`
  );
});

test('F1.A: compareAppVersions blocks release downgrade from beta with identical buildTimeCode', () => {
  const res = compareAppVersions(
    '1.1.7',
    'beta0.26.11.01.2',
    'release',
    { buildTimeCode: '26.11.01.2' },
    '26.11.01.2'
  );
  assert.equal(res.hasUpdate, false);
  assert.equal(res.cannotDowngradeFromBeta, true);
});

test('F1.B: compareAppVersions extracts beta localTimeCode from localVer when localTimeCode arg is omitted', async () => {
  const pureRes = compareAppVersions(
    '1.1.7',
    'beta0.26.11.05.1',
    'release',
    { buildTimeCode: '26.11.03.1' }
  );
  assert.equal(pureRes.hasUpdate, false);
  assert.equal(pureRes.cannotDowngradeFromBeta, true);
  assert.equal(pureRes.localTimeCode, '26.11.05');

  const { compareAppVersions: serviceCompare } = await import('../../src/services/updaterService.js');
  const svcRes = serviceCompare(
    '1.1.7',
    'beta0.26.11.05.1',
    'release',
    { buildTimeCode: '26.11.03.1' }
  );
  assert.equal(svcRes.hasUpdate, false);
  assert.equal(svcRes.cannotDowngradeFromBeta, true);
  assert.equal(svcRes.localTimeCode, '26.11.05');

  // Verify newer official release (strictly greater buildTimeCode) still allows upgrade from beta
  const newerRelease = compareAppVersions(
    '1.2.0',
    'beta0.26.11.01.2',
    'release',
    { buildTimeCode: '26.11.10.1' }
  );
  assert.equal(newerRelease.hasUpdate, true);
});

test('F1.C: parseTimeCode does not misinterpret 2-digit major semver like 10.1.7 as a YY.MM.DD build timecode', () => {
  assert.equal(parseTimeCode('10.1.7'), 0);
  assert.equal(parseTimeCode('20.0.1'), 0);
  assert.equal(parseTimeCode('2026.10.20.1'), 26102001);
});
