import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('Software Updates page is decoupled from SparkLink DB update, which is integrated into sparklink-keyboard inside ExtensionCenterView', () => {
  const settingsSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/GlobalSettingsModal.jsx'), 'utf8');
  const extViewSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/ExtensionCenterView.jsx'), 'utf8');

  // Extract activeSection === 'updates' JSX slice
  const updatesStart = settingsSrc.indexOf("{activeSection === 'updates' && (");
  const updatesEnd = settingsSrc.indexOf("{activeSection === 'notifications' && (", updatesStart);
  assert.ok(updatesStart > 0 && updatesEnd > updatesStart, 'updates section must exist before notifications section');
  const updatesBlock = settingsSrc.slice(updatesStart, updatesEnd);

  assert.equal(updatesBlock.includes('handleCheckAndUpdateDb'), false, 'Software Updates page must not render DB update action');
  assert.equal(updatesBlock.includes('handleImportOfflineLib'), false, 'Software Updates page must not render .spkdb offline import');
  assert.equal(updatesBlock.includes('handleCheckBothUpdates'), false, 'Software Updates page must check software only, not both');
  assert.ok(updatesBlock.includes('updates-ext-db-handoff'), 'Software Updates page should link cleanly to Extension Manager');

  // GlobalSettingsModal passes sparklinkDbUpdater into ExtensionCenterView
  assert.ok(settingsSrc.includes('sparklinkDbUpdater={{'), 'GlobalSettingsModal must pass sparklinkDbUpdater to ExtensionCenterView');

  // ExtensionCenterView removes standalone bottom DB banner and integrates DB update & offline import directly into sparklink-keyboard
  assert.equal(extViewSrc.includes('data-testid="ext-sparklink-db-card"'), false, 'Standalone bottom SparkLink DB card must be removed');
  assert.ok(extViewSrc.includes("activeInstalledMap['sparklink-keyboard']"), 'SparkLink DB integration must gate on sparklink-keyboard installation');
  assert.ok(extViewSrc.includes('hasSparklinkDbUpdate'), 'Unified update pipeline must include SparkLink DB updates');
  assert.ok(extViewSrc.includes('data-testid="ext-check-updates-btn"'), 'ExtensionCenterView must expose unified check-updates action');
  assert.ok(extViewSrc.includes('data-testid="ext-import-spkdb-btn"'), 'sparklink-keyboard menu/detail must expose .spkdb offline import');
  assert.ok(extViewSrc.includes('LiquidMenuPortal'), 'Three-dot menu must portal cleanly above sibling card text layers');
});
