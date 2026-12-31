import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../../src');

test('Sidebar focus protection: global focus-visible stays inside @layer base and sidebar buttons prevent pointer focus on Shift+click', () => {
  const indexCss = fs.readFileSync(path.join(SRC_ROOT, 'index.css'), 'utf8');
  const sidebarItemSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/SidebarItem.jsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
  const mchoseKbSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx'),
    'utf8'
  );
  const mchoseMouseSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/MchoseMouseWorkspace.jsx'),
    'utf8'
  );
  const settingsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');

  // Unlayered button:focus-visible must never override layered .nav-item:focus-visible
  assert.match(
    indexCss,
    /@layer base\s*\{[\s\S]*?button:not\(\.nav-item\):not\(\.af-sidebar-item\):focus-visible/,
    'Global button:focus-visible must live inside @layer base and exclude sidebar nav buttons'
  );
  assert.match(
    indexCss,
    /\.nav-item:focus-visible\s*\{[\s\S]*?outline:\s*none;/,
    'Sidebar nav items must suppress focus-visible outer outline'
  );

  for (const [label, src] of [
    ['SidebarItem.jsx', sidebarItemSrc],
    ['App.jsx', appSrc],
    ['MchoseKeyboardWorkspace.jsx', mchoseKbSrc],
    ['MchoseMouseWorkspace.jsx', mchoseMouseSrc],
    ['GlobalSettingsModal.jsx', settingsSrc],
  ]) {
    assert.ok(
      src.includes('onMouseDown={(e) => e.preventDefault()}'),
      `${label} must suppress pointer-down focus on sidebar buttons so Shift+click never triggers focus outline`
    );
    assert.ok(
      src.includes('if (e.detail > 0 || e.shiftKey) e.currentTarget.blur()'),
      `${label} must blur sidebar buttons on pointer/Shift click so Chromium never leaves a focus border`
    );
  }
  assert.match(
    indexCss,
    /\.sidebar \.nav-item:focus,\s*\.sidebar \.nav-item:focus-visible,\s*\.sidebar \.af-sidebar-item:focus,\s*\.sidebar \.af-sidebar-item:focus-visible\s*\{[\s\S]*?outline:\s*none !important;/,
    'Unlayered sidebar focus rule must enforce outline: none !important'
  );
});

test('SparkLink & MCHOSE AdvancedTab share 3-column overview + single-page editor + live key test with blur cleanup', () => {
  const sparkAdv = fs.readFileSync(path.join(SRC_ROOT, 'components/AdvancedTab.jsx'), 'utf8');
  const mchoseAdv = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseAdvancedTab.jsx'),
    'utf8'
  );

  // SparkLink blur cleanup prevents stuck modifier keys in key tester
  assert.ok(sparkAdv.includes("window.addEventListener('blur', handleBlur)"), 'SparkLink AdvancedTab must clear pressedKeys on window blur');
  assert.ok(sparkAdv.includes('content-start'), 'SparkLink AdvancedTab card grid must anchor to top with content-start');

  // MCHOSE AdvancedTab mirrors SparkLink 3-column overview + editor workflow
  assert.ok(mchoseAdv.includes('data-testid="mchose-advanced-overview"'), 'MchoseAdvancedTab must render 3-column overview');
  assert.ok(mchoseAdv.includes('data-testid="mchose-advanced-editor"'), 'MchoseAdvancedTab must support single-page editor view');
  assert.ok(mchoseAdv.includes('lg:col-span-5') && mchoseAdv.includes('lg:col-span-4') && mchoseAdv.includes('lg:col-span-3'), 'MchoseAdvancedTab overview must match SparkLink 5-4-3 column grid');
  assert.ok(mchoseAdv.includes("window.addEventListener('blur', handleBlur)"), 'MchoseAdvancedTab key tester must clear pressedKeys on blur');
  assert.ok(mchoseAdv.includes('af-lg-popover'), 'MchoseAdvancedTab must provide hover principle popover matching SparkLink');
  assert.equal(mchoseAdv.includes("from 'react-dom'"), false, 'MchoseAdvancedTab must not import react-dom so .afext stays lean');

  // MCHOSE internal editor parity with SparkLink: right Basic Key Palette + centered Confirm/Cancel + DKS track matrix & Travel Modal
  assert.ok(mchoseAdv.includes('data-testid="mchose-basic-key-palette"'), 'MchoseAdvancedTab editor must render right-side Basic Key Palette drawer');
  assert.ok(mchoseAdv.includes('grid grid-cols-9 gap-1.5'), 'MchoseAdvancedTab basic key palette must use 9-column SparkLink matrix');
  assert.ok(mchoseAdv.includes('data-testid="mchose-adv-confirm-btn"') && mchoseAdv.includes('data-testid="mchose-adv-cancel-btn"'), 'MchoseAdvancedTab editor must use centered Confirm / Cancel footer actions');
  assert.ok(mchoseAdv.includes('data-testid="mchose-dks-travel-btn"') && mchoseAdv.includes('data-testid="mchose-dks-travel-modal"'), 'MchoseAdvancedTab DKS must expose Setting Travel button and 3-column Travel Modal');
  assert.ok(mchoseAdv.includes('DksSwitchPreviewSvg'), 'MchoseAdvancedTab DKS Travel Modal must render live 2D switch preview without external host coupling');
});

test('SparkLink & MCHOSE MacroTab share 3-column 4x4 matrix architecture and avoid duplicate plus sign', () => {
  const sparkMacro = fs.readFileSync(path.join(SRC_ROOT, 'components/MacroTab.jsx'), 'utf8');
  const mchoseMacro = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchoseMacroTab.jsx'),
    'utf8'
  );
  const zhLocale = fs.readFileSync(path.join(SRC_ROOT, 'i18n/locales/zh-CN.js'), 'utf8');

  assert.equal(zhLocale.includes("addKeyboardKey: '+ 添加键盘按键'"), false, 'zh-CN addKeyboardKey must not duplicate the Plus icon');
  assert.ok(sparkMacro.includes("replace(/^\\+\\s*/, '')"), 'MacroTab must defensively strip leading + next to Plus icon');
  assert.ok(mchoseMacro.includes('data-testid="mchose-macro-workbench"'), 'MchoseMacroTab must render standalone macro workbench');
  assert.ok(mchoseMacro.includes('data-testid="mchose-macro-library-list"'), 'MchoseMacroTab must render left macro library column');
  assert.ok(mchoseMacro.includes('MACRO_LIB_LIMIT'), 'MchoseMacroTab must enforce macro library capacity limit');
  assert.ok(mchoseMacro.includes('icon={<Plus className="w-3.5 h-3.5" />}'), 'MchoseMacroTab must use Lucide Plus icon without duplicate + prefix');
});

test('MchosePerformanceTab mirrors SparkLink style: 16K install inside info popover + locked 16K click-to-download + compact RT ruler spacing', () => {
  const mchosePerf = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-keyboard/ui/MchosePerformanceTab.jsx'),
    'utf8'
  );

  // Must NOT render the clunky standalone header install button
  assert.equal(
    mchosePerf.includes("t('mchose.install16kDriverBtn'"),
    false,
    'MchosePerformanceTab must move 16K driver install into the info popover instead of a standalone header button'
  );
  // Must provide interactive info popover + locked 16K pill clicking into download modal
  assert.ok(mchosePerf.includes('data-testid="mchose-tooltip-install-16k"'), '16K install link must live inside the polling-rate info popover');
  assert.ok(mchosePerf.includes('data-testid="mchose-locked-16k-pill"'), 'Locked 16KHz pill must open download modal when clicked without driver');
  // RT Stability card must match SparkLink description + -mt-9 ruler offset (no blank top gap)
  assert.ok(mchosePerf.includes('performance.rtStabilityDesc'), 'RT Stability card must display description matching SparkLink');
  assert.ok(mchosePerf.includes('-mt-9'), 'RT Stability ruler slider must use -mt-9 to eliminate excess top blank space');
  assert.ok(mchosePerf.includes('variant="ruler"') && mchosePerf.includes('bubbleMode="drag"'), 'RT Stability slider must use ruler + drag bubble mode matching SparkLink');
  assert.equal(mchosePerf.includes("from 'react-dom'"), false, 'MchosePerformanceTab must not import react-dom so .afext stays lean');
});
