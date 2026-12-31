import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('Concentric radius derivation tokens and dual-path G2 squircle engine exist in index.css and squircleWorklet.js', () => {
  const indexCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/index.css'), 'utf8');
  const workletSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/squircleWorklet.js'), 'utf8');

  // Strict mathematical concentric derived tokens
  for (const token of [
    '--radius-in-modal-12',
    '--radius-in-panel-12',
    '--radius-in-card-10',
    '--radius-in-card-6',
    '--radius-in-subcard-8',
    '--radius-in-control-4',
    '--radius-capsule-track',
    '--radius-capsule-item',
  ]) {
    assert.ok(indexCss.includes(token), `index.css must define concentric token ${token}`);
  }

  // Readiness guard prevents blank masks before Houdini registration or in unsupported browsers
  assert.ok(workletSrc.includes("classList.add('af-squircle-ready')"), 'squircleWorklet must add af-squircle-ready on load');
  assert.ok(indexCss.includes('html.af-squircle-ready'), 'index.css must gate Houdini paint(af-squircle) on html.af-squircle-ready');
  assert.ok(indexCss.includes('@supports (corner-shape: squircle)'), 'index.css must include native corner-shape: squircle progressive enhancement');
  assert.ok(indexCss.includes('corner-shape: round'), 'full pills must preserve corner-shape: round');
});

test('Topbar pill capsules enforce uniform 4px concentric rim and full-pill inner items', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');

  assert.ok(appSrc.includes('data-testid="topbar-utility-capsule"'), 'topbar utility capsule must exist');
  assert.match(
    appSrc,
    /data-testid="topbar-utility-capsule"[\s\S]{0,160}h-\[38px\] p-\[3px\] rounded-\[var\(--radius-capsule-track\)\]/,
    'topbar utility capsule must use uniform 3px inner padding (+ 1px border = 4px concentric rim) with 38px height'
  );
  assert.match(
    appSrc,
    /data-testid="topbar-appearance-btn"[\s\S]{0,420}rounded-\[var\(--radius-capsule-item\)\]/,
    'topbar icon buttons inside pill capsules must use concentric capsule-item radius, never square --radius-btn'
  );
  assert.match(
    appSrc,
    /data-testid="topbar-auto-switch-manage"[\s\S]{0,760}rounded-\[var\(--radius-capsule-item\)\]/,
    'auto-switch manage icon button inside capsule must use concentric capsule-item radius'
  );
  assert.match(motionCss, /\.af-segmented-capsule\s*\{[\s\S]*?padding:\s*4px;/, 'segmented capsule must use integer 4px concentric padding');
});

test('Card, AppearanceHub, GlobalSettings, and CustomSelect follow strictly shrinking concentric corner hierarchy', () => {
  const cardSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/ui/Card.jsx'), 'utf8');
  const appearanceSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/AppearanceHubModal.jsx'), 'utf8');
  const selectSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/CustomSelect.jsx'), 'utf8');

  // Card.jsx must never invert elevated cards down to 12px while nested elements use 16px
  assert.equal(
    cardSrc.includes("isElevated\n    ? 'var(--radius-control, 12px)'"),
    false,
    'Card.jsx must keep elevated section cards at --radius-card (18px) so nested boxes stay smaller'
  );
  assert.ok(appearanceSrc.includes('--radius-in-card-10'), 'AppearanceHub preview must use concentric inner card radius');
  assert.ok(appearanceSrc.includes('--radius-in-panel-12'), 'AppearanceHub sidebar controls must use concentric panel radius');
  assert.ok(selectSrc.includes('--radius-in-control-4'), 'CustomSelect dropdown options must use concentric inner control radius (12px - 4px = 8px)');
});

test('VisualChoiceTile styles, Minimal Optics zero-double-border guard, and constant-speed SVG border beam exist', () => {
  const indexCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/index.css'), 'utf8');
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');

  // VisualChoiceTile (light / dark / system 3-up cards) must have standalone styles in index.css
  assert.match(indexCss, /\.lg3-visual-tile-preview\s*\{[\s\S]*?height:\s*54px;/, 'VisualChoiceTile preview must enforce explicit 54px height so 50/50 system split never collapses');
  assert.ok(indexCss.includes('--radius-choice-outer'), 'VisualChoiceTile must define concentric outer radius token');
  assert.ok(indexCss.includes('--radius-choice-inner'), 'VisualChoiceTile must define concentric inner radius token');

  // Houdini squircle mask must exclude minimal-optics & af-border-beam so double borders and corner chopping never occur
  assert.ok(
    indexCss.includes(':not([data-theme-style="minimal-optics"]) .af-squircle:not(.\\!overflow-visible):not(.af-border-beam)'),
    'Houdini af-squircle must exclude minimal-optics and af-border-beam to prevent double borders and shadow/beam clipping'
  );

  // Constant arc-length border beam must use SVG pathLength="100" + af-beam-orbit (no conic-gradient corner acceleration, no straight offset-path)
  const beamSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/motion/CardBorderBeam.jsx'), 'utf8');
  assert.match(motionCss, /@keyframes af-beam-orbit/, 'Border beam must animate via constant arc-length af-beam-orbit');
  assert.match(motionCss, /\.af-beam-seg\s*\{[\s\S]*?animation:\s*af-beam-orbit/, 'Border beam SVG segments must drive stroke-dashoffset linearly');
  assert.ok(beamSrc.includes('pathLength="100"'), 'CardBorderBeam must parameterize rounded rect by normalized arc-length (pathLength=100)');
  assert.doesNotMatch(motionCss, /\.af-beam-ring[\s\S]{0,400}conic-gradient\(/, 'Border beam must not use angular conic-gradient that speeds up at rectangle corners');
  assert.equal(motionCss.includes('offset-path: rect('), false, 'Border beam must not use rigid straight offset-path bar that chops at corners');

  // Keyboard stage container must keep overflow: visible so outer card elevation shadows are never chopped
  assert.match(indexCss, /\.keyboard-section-top\s*\{[\s\S]*?overflow:\s*visible\s*!important;/, '.keyboard-section-top must not clip panel shadows');

  // MCHOSE SV color palette must use borderless outer + over-scanned gradient layer + inset shadow border (zero border-box wrap seam)
  const mchoseLightingSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/modules/mchose-keyboard/ui/MchoseLightingTab.jsx'), 'utf8');
  assert.ok(mchoseLightingSrc.includes('-inset-[1px]'), 'MCHOSE SV color palette must over-scan gradient layer by 1px to prevent subpixel seam');
  assert.doesNotMatch(mchoseLightingSrc, /ref=\{svBoxRef\}[\s\S]{0,360}border border-\[var\(--border-hairline\)\]/, 'MCHOSE SV box must not put border directly on gradient container');

  // Advanced key grid scroll containers must reserve vertical/horizontal breathing padding so hovering cards never clip at top edge
  const mchoseAdvSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/modules/mchose-keyboard/ui/MchoseAdvancedTab.jsx'), 'utf8');
  const sparkAdvSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/AdvancedTab.jsx'), 'utf8');
  assert.ok(mchoseAdvSrc.includes('pt-1 pb-1.5 px-1 -mx-1'), 'MCHOSE advanced grid must reserve hover lift clearance');
  assert.ok(sparkAdvSrc.includes('pt-1 pb-1.5 px-1 -mx-1'), 'SparkLink advanced grid must reserve hover lift clearance');
});

test('Border beam eliminates double-layer head & right-edge thinning, and DeviceEnterTransition eliminates enter/exit flash', () => {
  const beamSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/motion/CardBorderBeam.jsx'), 'utf8');
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const transitionSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/DeviceEnterTransition.jsx'), 'utf8');

  // 1. Border beam: single hue, uniform stroke width, zero per-segment animationDelay, safe inset >= 1.4, integer layout size
  assert.match(beamSrc, /STROKE_INSET = 1\.5/);
  assert.match(beamSrc, /ringEl\.clientWidth/);
  assert.match(beamSrc, /ringEl\.clientHeight/);
  assert.match(beamSrc, /preserveAspectRatio="none"/);
  assert.doesNotMatch(beamSrc, /animationDelay:/);
  assert.doesNotMatch(beamSrc, /--beam-head/);
  assert.match(motionCss, /--beam-start,\s*0/);
  assert.match(motionCss, /--beam-end,\s*-100/);
  assert.match(motionCss, /\.af-beam-ring\s*\{[\s\S]*?overflow:\s*visible;/);

  // 2. App.jsx must NOT toggle af-page-crossfade when enterTransition completes (causes whole-page flash)
  assert.doesNotMatch(appSrc, /enterTransition\s*\?\s*''\s*:\s*'af-page-crossfade'/);
  assert.match(appSrc, /import\('\.\/modules\/mchose-keyboard\/MchoseKeyboardWorkspace\.jsx'\)/);
  assert.match(appSrc, /import\('\.\/modules\/mchose-mouse\/MchoseMouseWorkspace\.jsx'\)/);

  // 3. DeviceEnterTransition mounts frosted veil immediately and clears blur before dropping backdropFilter
  assert.match(transitionSrc, /opacity:\s*0\.65/);
  assert.match(transitionSrc, /backdropFilter:\s*'blur\(12px\) saturate\(112%\)'/);
  assert.match(transitionSrc, /shouldDropFilter\s*=\s*u\s*>=\s*0\.94/);

  // 4. Smooth 26-layer exponential border beam & zero shadow-clipping margins on topbar tabs, perf/profile pages, and page stage
  assert.match(beamSrc, /const SEG_COUNT = 26;/);
  assert.match(beamSrc, /function buildSmoothBeamSegments/);
  assert.ok(
    appSrc.includes('af-topbar-tabs flex items-center gap-1.5 min-w-0 overflow-x-auto -my-3 py-3 -mx-2 px-2'),
    'topbar-open-tabs must reserve vertical & horizontal shadow clearance'
  );
  const mcPerfSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/modules/mchose-keyboard/ui/MchosePerformanceTab.jsx'), 'utf8');
  const spPerfSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/PerformanceTab.jsx'), 'utf8');
  const mcProfSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/modules/mchose-keyboard/ui/MchoseProfileManagerTab.jsx'), 'utf8');
  assert.ok(mcPerfSrc.includes('-mx-2.5 -my-2 px-2.5 py-2'), 'MchosePerformanceTab must reserve card shadow clearance');
  assert.ok(spPerfSrc.includes('-mx-2.5 -my-2 px-2.5 py-2'), 'PerformanceTab must reserve card shadow clearance');
  assert.ok(mcProfSrc.includes('-mx-2.5 -my-2 px-2.5 py-2'), 'MchoseProfileManagerTab must reserve card shadow clearance');
  assert.match(motionCss, /\.af-page-stage\s*\{[\s\S]*?overflow:\s*visible;/, '.af-page-stage must not clip outer card shadows');
});
