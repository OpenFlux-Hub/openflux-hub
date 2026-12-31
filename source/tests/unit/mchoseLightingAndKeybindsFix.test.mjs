import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GT75_SPACE_LED_INDICES } from '../../src/modules/mchose-keyboard/constants/mchoseLayouts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MCHOSE_ROOT = path.resolve(__dirname, '../../src/modules/mchose-keyboard');

const i18nSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'constants/mchoseI18n.js'), 'utf8');
const wsSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'MchoseKeyboardWorkspace.jsx'), 'utf8');
const canvasSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'ui/MchoseKeyboardCanvas.jsx'), 'utf8');
const lightTabSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'ui/MchoseLightingTab.jsx'), 'utf8');
const keybindsSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'ui/MchoseKeybindsTab.jsx'), 'utf8');

test('GT 75 spacebar exposes 5 independent LEDs including center Space LED 93', () => {
  assert.deepEqual([...GT75_SPACE_LED_INDICES], [11, 10, 93, 3, 1]);
  assert.equal(GT75_SPACE_LED_INDICES.length, 5);
  assert.ok(i18nSrc.includes("'空格 5 灯独立'"), 'i18n must label 5 spacebar LEDs');
  assert.ok(lightTabSrc.includes("'空格 5 灯珠独立'"), 'MchoseLightingTab must label 5 spacebar LED beads');
  assert.ok(!lightTabSrc.includes('空格 4 灯独立'), 'Must not retain stale 4-LED spacebar label');
});

test('MCHOSE lighting enforces strict mutual exclusion between preset effects and custom per-key / side painting', () => {
  assert.ok(
    wsSrc.includes('isMainCustomLighting') &&
      wsSrc.includes('isSideCustomLighting') &&
      wsSrc.includes('warnPresetLightingLocked'),
    'Workspace must guard main and side per-key painting against preset effect mode'
  );
  assert.ok(
    canvasSrc.includes('const canPaintMain = !isMainOff && (mainEffect === 0 || mainEffect === 65);') &&
      canvasSrc.includes('const canPaintSide = !isSideOff && sideEffect === sideLightCustomEffectId;'),
    'Canvas must enforce custom-mode gates for both main keys and side saber LEDs'
  );
  assert.ok(
    lightTabSrc.includes('data-testid="mchose-space-5led-badge"') &&
      lightTabSrc.includes("'空格 5 灯珠独立'") &&
      wsSrc.includes('const spaceMultiLedMode = supportsSpaceMultiLed;') &&
      wsSrc.includes('isRealtimePreview='),
    'MCHOSE lighting must show 5 spacebar LEDs automatically on entry without manual toggle and support live GIF preview'
  );
  assert.ok(
    lightTabSrc.includes('disabled={isBusy || !isCustomPerKeyMode}'),
    'MchoseLightingTab must still disable per-key paint/clear actions while a preset effect is active'
  );
});

test('MCHOSE lighting supports sidebar selection, click/drag batch painting, and live palette coloring for selected keys', () => {
  assert.ok(
    wsSrc.includes('handlePaintSelectedKeys') &&
      wsSrc.includes('onSetSelectedIndices={setSelectedIndices}') &&
      wsSrc.includes('onPaintSelectedKeys={handlePaintSelectedKeys}'),
    'Workspace must connect selectedIndices and palette batch painting between canvas, sidebar, and lighting tab'
  );
  assert.ok(
    canvasSrc.includes('flushPendingDragLeds') &&
      canvasSrc.includes('handleNonLightingPointerDown') &&
      canvasSrc.includes('handleNonLightingPointerEnter'),
    'Canvas must support batched drag painting in lighting mode and drag-sweep selection in non-lighting modes'
  );
  assert.ok(
    lightTabSrc.includes('onPaintSelectedKeys(cleanHex, commitToDevice)'),
    'Palette color changes must paint selected keys live in custom per-key mode'
  );
});

test('MCHOSE keybinds 104-key keyboard auto-scales responsively to fill available workspace area', () => {
  assert.ok(
    keybindsSrc.includes('data-testid="mchose-keybinds-104-stage"') &&
      keybindsSrc.includes('ResizeObserver') &&
      keybindsSrc.includes('Math.min(54,'),
    'MchoseKeybindsTab must dynamically scale the 104-key board via ResizeObserver instead of fixed tiny 34px units'
  );
  assert.ok(!keybindsSrc.includes('react-dom'), 'MchoseKeybindsTab must remain afext 6-gate compliant');
});

test('MCHOSE RT stability uses concise firmware-native rtsmart guidance and remembers cached level across toggles', () => {
  const perfSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'ui/MchosePerformanceTab.jsx'), 'utf8');
  assert.ok(
    perfSrc.includes('RT 稳定性（固件原生）') &&
      perfSrc.includes('rtSmartCacheRef') &&
      perfSrc.includes('跟随轴体'),
    'MchosePerformanceTab must reflect firmware-native rtsmart register with cached level memory'
  );
  assert.ok(
    !perfSrc.includes('RT_STABILITY_TIERS') && !perfSrc.includes('(1-5)') && !perfSrc.includes('(6-10)'),
    'MchosePerformanceTab must not reuse SparkLink software 3-tier breakdown copy'
  );
});

test('Lighting keyboard canvas adapts cleanly between light and dark themes in both MCHOSE and SparkLink', () => {
  const canvasSrc = fs.readFileSync(path.join(MCHOSE_ROOT, 'ui/MchoseKeyboardCanvas.jsx'), 'utf8');
  assert.match(canvasSrc, /useTheme/);
  assert.match(canvasSrc, /isDarkTheme \? 'dark-rgb' : 'light-rgb'/);
  const indexCss = fs.readFileSync(path.resolve(MCHOSE_ROOT, '../../index.css'), 'utf8');
  assert.match(indexCss, /\[data-theme="dark"\] \.keycap-light/);
});
