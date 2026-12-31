import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');

const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
const lightingTabSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/LightingTab.jsx'), 'utf8');
const mchoseWsSrc = fs.readFileSync(
  path.join(SRC_ROOT, 'modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx'),
  'utf8'
);
const mchoseLightSrc = fs.readFileSync(
  path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseLightingTab.jsx'),
  'utf8'
);
const segmentedPillSrc = fs.readFileSync(
  path.join(SRC_ROOT, 'components/ui/SegmentedPill.jsx'),
  'utf8'
);
const indexCssSrc = fs.readFileSync(path.join(SRC_ROOT, 'index.css'), 'utf8');

test('SparkLink upper keyboard stage header no longer renders onboard/GIF lighting switch buttons', () => {
  const stageBadgeIdx = appSrc.indexOf('hdr-badge-lighting-');
  assert.ok(stageBadgeIdx > 0, 'Stage header lighting badge must exist');
  const stageHeaderSlice = appSrc.slice(stageBadgeIdx, stageBadgeIdx + 1600);

  assert.ok(
    !stageHeaderSlice.includes("setSparklinkLightingSubTab('onboard')"),
    'Stage header must not contain onboard lighting toggle button'
  );
  assert.ok(
    !stageHeaderSlice.includes('>板载灯效<') && !stageHeaderSlice.includes('\n                          板载灯效'),
    'Stage header must not render 板载灯效 button'
  );
  assert.ok(
    stageHeaderSlice.includes('实时光效引擎'),
    'Stage header badge should dynamically display active extension engine status'
  );
});

test('SparkLink LightingTab unifies onboard zones and extension sub-tabs in bottom horizontal scrollable strip', () => {
  assert.ok(
    appSrc.includes('lightingSubTabs={sparklinkLightingSubTabs}') &&
      appSrc.includes('activeLightingSubTab={sparklinkLightingSubTab}') &&
      appSrc.includes('renderLightingSubTab={'),
    'App.jsx must pass lightingSubTabs and renderLightingSubTab into LightingTab so top strip stays mounted'
  );

  assert.ok(
    lightingTabSrc.includes('data-testid="lighting-subtab-strip"') &&
      lightingTabSrc.includes('overflow-x-auto no-scrollbar') &&
      lightingTabSrc.includes('onWheel={handleTopStripWheel}'),
    'LightingTab must wrap SegmentedPill in a horizontal scrollable strip with wheel support'
  );
  assert.ok(
    lightingTabSrc.includes("value: 'onboard:Keyboard'") &&
      lightingTabSrc.includes("value: `ext:${subId}`") &&
      lightingTabSrc.includes('renderLightingSubTab(activeExtensionSubTab)'),
    'LightingTab must merge onboard zones and device.lighting.subtab extensions into one unified strip'
  );
});

test('MCHOSE lighting eliminates duplicate outer sub-tab bar and unifies zones + extensions in MchoseLightingTab', () => {
  assert.ok(
    !mchoseWsSrc.includes('ariaLabel="灯光功能分区"'),
    'MchoseKeyboardWorkspace must not render a duplicate outer 板载灯效/GIF灯效 strip'
  );
  assert.ok(
    mchoseWsSrc.includes("const pageTransitionKey = `${activeTab}:${activeTab === 'trigger' ? triggerSubTab : ''}`;"),
    'MchoseKeyboardWorkspace pageTransitionKey must keep MchoseLightingTab mounted across lighting sub-tabs'
  );
  assert.ok(
    mchoseWsSrc.includes('lightingSubTabs={injectedLightingSubTabs}') &&
      mchoseWsSrc.includes('renderLightingSubTab={'),
    'MchoseKeyboardWorkspace must delegate lightingSubTabs rendering to MchoseLightingTab'
  );

  assert.ok(
    mchoseLightSrc.includes('data-testid="mchose-lighting-subtab-strip"') &&
      mchoseLightSrc.includes('overflow-x-auto no-scrollbar') &&
      mchoseLightSrc.includes('onWheel={handleTopStripWheel}'),
    'MchoseLightingTab must use a horizontal scrollable SegmentedPill strip'
  );
  assert.ok(
    mchoseLightSrc.includes("value: 'onboard:main'") &&
      mchoseLightSrc.includes("value: `ext:${subId}`") &&
      mchoseLightSrc.includes('renderLightingSubTab(activeExtensionSubTab)'),
    'MchoseLightingTab must unify main/side onboard zones and live lighting extensions'
  );
  assert.ok(
    !mchoseLightSrc.includes('react-dom'),
    'MchoseLightingTab must never import react-dom (afext 6-gate compliance)'
  );
});

test('SegmentedPill and global stylesheet support smooth horizontal scrolling without visible scrollbar clutter', () => {
  assert.ok(
    indexCssSrc.includes('.no-scrollbar') && indexCssSrc.includes('scrollbar-width: none'),
    'index.css must define .no-scrollbar utility'
  );
  assert.ok(
    segmentedPillSrc.includes('scrollIntoView') && segmentedPillSrc.includes("inline: 'nearest'"),
    'SegmentedPill must scroll clicked option into view horizontally when inside overflow-x strip'
  );
});
