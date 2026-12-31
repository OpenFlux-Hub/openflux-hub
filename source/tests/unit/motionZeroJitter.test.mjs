import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('Theme switch CSS never applies translate or scale jitter to components', () => {
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');
  const indexCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/index.css'), 'utf8');

  // theme-page-fade and theme-component-fade must not shift position or scale
  const pageFadeMatch = motionCss.match(/@keyframes\s+theme-page-fade\s*\{[\s\S]*?\n\}/);
  const compFadeMatch = motionCss.match(/@keyframes\s+theme-component-fade\s*\{[\s\S]*?\n\}/);
  assert.ok(pageFadeMatch, 'theme-page-fade keyframe should exist');
  assert.ok(compFadeMatch, 'theme-component-fade keyframe should exist');
  assert.equal(/translate|transform|scale/.test(pageFadeMatch[0]), false, 'theme-page-fade must not translate/scale');
  assert.equal(/translate|transform|scale/.test(compFadeMatch[0]), false, 'theme-component-fade must not translate/scale');

  // View Transition freeze guard prevents double animation during circular ripple
  assert.ok(motionCss.includes('html[data-view-transition="true"]'), 'must freeze inner transitions during View Transition');
  assert.equal(indexCss.includes('animation: theme-component-fade'), false, 'index.css must not re-animate components on theme switch');
  assert.equal(indexCss.includes('animation: theme-page-fade'), false, 'index.css must not re-animate page layer on theme switch');
});

test('App.jsx toggles data-view-transition cleanly and avoids double-mounting tab transition wrapper', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  assert.ok(appSrc.includes("setAttribute('data-view-transition', 'true')"));
  assert.ok(appSrc.includes("removeAttribute('data-view-transition')"));
  assert.equal(
    appSrc.includes('key={pageKey === activePageKey ? activeTab : pageKey}'),
    false,
    'must not remount inner tab wrapper inside usePageTransitionEngine layer'
  );
});

test('DeviceHomeView outer shell stays anchored without af-page-enter sliding footer', () => {
  const homeSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/DeviceHomeView.jsx'), 'utf8');
  assert.equal(homeSrc.includes('theme-page-layer af-page-enter'), false, 'outer home shell must not slide footer via af-page-enter');
});

test('Card hover classes avoid subpixel transform/translate/3D perspective that blurs ClearType text', () => {
  const motionCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/theme/motion.css'), 'utf8');
  const indexCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/index.css'), 'utf8');
  const homeSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/DeviceHomeView.jsx'), 'utf8');

  const hoverCardMatch = motionCss.match(/\.af-hover-card:hover:not\(:disabled\)\s*\{[^}]*\}/);
  assert.ok(hoverCardMatch, '.af-hover-card:hover rule should exist');
  assert.equal(/transform\s*:|translate\s*:|translateY\(/.test(hoverCardMatch[0]), false, '.af-hover-card:hover must not shift text via transform/translate');

  const spotlightLitMatch = motionCss.match(/\.af-spotlight-card\.is-lit\s*\{[^}]*\}/);
  assert.ok(spotlightLitMatch, '.af-spotlight-card.is-lit rule should exist');
  assert.equal(/perspective\(|rotateX\(|rotateY\(/.test(spotlightLitMatch[0]), false, '.af-spotlight-card.is-lit must not apply 3D perspective tilt');

  const hoverLiftMatch = motionCss.match(/\.af-hover-lift:hover:not\(:disabled\)\s*\{[^}]*\}/);
  assert.ok(hoverLiftMatch, '.af-hover-lift:hover rule should exist');
  assert.equal(/translate\s*:|transform\s*:/.test(hoverLiftMatch[0]), false, '.af-hover-lift:hover must not translate/transform cards');

  const lgInteractiveMatch = indexCss.match(/\.af-lg-interactive:hover:not\(:disabled\)\s*\{[^}]*\}/);
  assert.ok(lgInteractiveMatch, '.af-lg-interactive:hover rule should exist');
  assert.equal(/translate\s*:|transform\s*:/.test(lgInteractiveMatch[0]), false, '.af-lg-interactive:hover must not translate/transform cards');

  const indexHoverLiftMatch = indexCss.match(/\.hover-lift:hover:not\(:disabled\)\s*\{[^}]*\}/);
  assert.ok(indexHoverLiftMatch, '.hover-lift:hover rule should exist');
  assert.equal(/translate\s*:|transform\s*:/.test(indexHoverLiftMatch[0]), false, '.hover-lift:hover must not translate/transform cards');

  const studioCardMatch = homeSrc.match(/\.af-studio-card-interactive:hover\s*\{[^}]*\}/);
  const studioSlotMatch = homeSrc.match(/\.af-studio-slot:hover\s*\{[^}]*\}/);
  assert.ok(studioCardMatch, '.af-studio-card-interactive:hover rule should exist');
  assert.ok(studioSlotMatch, '.af-studio-slot:hover rule should exist');
  assert.equal(/translateY\(/.test(studioCardMatch[0]), false, '.af-studio-card-interactive:hover must not translateY');
  assert.equal(/translateY\(/.test(studioSlotMatch[0]), false, '.af-studio-slot:hover must not translateY');
});
