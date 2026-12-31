import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  inferDefaultMoldForMouse,
  resolveMouseVisual,
} from '../../src/modules/mchose-mouse/constants/mouseMolds.js';
import mchoseMouseModule from '../../src/modules/mchose-mouse/index.js';
import featGifLightingModule from '../../src/modules/feat-gif-lighting/index.js';
import { CapabilityBus } from '../../src/shell/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '../../src');

test('Mouse model-to-mold resolution maps GPW-like and Viper-like MCHOSE models accurately', () => {
  assert.equal(inferDefaultMoldForMouse({ productName: 'MCHOSE A5 V3 Ultra+' })?.moldId, 'gpw');
  assert.equal(inferDefaultMoldForMouse({ productId: 0x1014 })?.moldId, 'gpw');
  assert.equal(inferDefaultMoldForMouse({ productName: 'MCHOSE A7 V3 Pro' })?.moldId, 'gpw');
  assert.equal(inferDefaultMoldForMouse({ productName: 'MCHOSE G3 V3' })?.moldId, 'gpw');

  assert.equal(inferDefaultMoldForMouse({ productName: 'MCHOSE K7 V2 Ultra+' })?.moldId, 'viper');
  assert.equal(inferDefaultMoldForMouse({ productId: 0x4028 })?.moldId, 'viper');
  assert.equal(inferDefaultMoldForMouse({ productName: 'MCHOSE R7 Ultra' })?.moldId, 'viper');
  assert.equal(inferDefaultMoldForMouse({ productName: 'MCHOSE K5 V2' })?.moldId, 'viper');

  // Explicit user selection always wins over model default
  const overridden = resolveMouseVisual({
    productName: 'MCHOSE A5 V3 Ultra+',
    selectedMoldId: 'viper',
  });
  assert.equal(overridden.moldId, 'viper');
  assert.equal(overridden.modelDefaultMoldId, 'gpw');
});

test('MCHOSE mouse & MagDock do NOT expose fake cap:rgb.live-frame@1 (blocks GIF dynamic tab injection)', () => {
  assert.equal(mchoseMouseModule.manifest.provides.includes('cap:rgb.live-frame@1'), false);
  assert.equal(mchoseMouseModule.manifest.provides.includes('cap:profile.slot@1'), true);
  assert.equal(mchoseMouseModule.manifest.provides.includes('cap:battery.status@1'), true);

  const a5Mock = mchoseMouseModule.mockDevices[0];
  assert.equal(a5Mock.capabilities.includes('cap:rgb.live-frame@1'), false);

  const providers = mchoseMouseModule.createCapabilityProviders({
    deviceSummary: a5Mock,
    companions: a5Mock.companions,
  });
  assert.equal('cap:rgb.live-frame@1' in providers, false);
  assert.equal('cap:profile.slot@1' in providers, true);
  assert.equal('cap:battery.status@1' in providers, true);

  const capBus = new CapabilityBus();
  capBus.registerDeviceCapabilities(a5Mock.deviceKey, providers);
  assert.equal(featGifLightingModule.isCompatibleWith(a5Mock, capBus), false);
});

test('Home card, DeviceEnterTransition, and Mouse workspace share sculpted mouse SVG and hero target anchor', () => {
  const homeSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/DeviceHomeView.jsx'), 'utf8');
  const transitionSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/DeviceEnterTransition.jsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
  const stageSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseDriverWorkspace.jsx'),
    'utf8'
  );
  const canvasSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseVisualCanvas.jsx'),
    'utf8'
  );
  const workspaceSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/MchoseMouseWorkspace.jsx'),
    'utf8'
  );

  // Home card uses unified MiniMouseSvg and drops old crude wireframe rectangle
  const miniMouseSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/MiniMouseSvg.jsx'), 'utf8');
  assert.match(homeSrc, /<MiniMouseSvg\b/);
  assert.doesNotMatch(homeSrc, /<rect x="54" y="14" width="72" height="92"/);
  assert.match(homeSrc, /hasDock/);
  assert.doesNotMatch(miniMouseSrc, /MiniDockSvg/, 'Home mouse preview should display only the mouse body without dock graphic');

  // Enter transition supports mouse hero zoom targeting [data-mouse-hero-target="true"]
  assert.match(appSrc, /summary\.category === 'keyboard' \|\| summary\.category === 'mouse'/);
  assert.match(transitionSrc, /category === 'mouse'/);
  assert.match(transitionSrc, /data-mouse-hero-target="true"/);
  assert.match(transitionSrc, /<MiniMouseSvg\b/);

  // Mouse workspace renders flagship sidebar + split layout + hero target anchors
  assert.match(stageSrc, /data-mouse-hero-target="true"/);
  assert.match(canvasSrc, /data-mouse-hero-target="true"/);
  assert.match(workspaceSrc, /data-testid="mchose-mouse-workspace"/);
  assert.match(workspaceSrc, /className="sidebar af-lg-panel af-squircle/);
  assert.doesNotMatch(workspaceSrc, /#(?:ffffff|000000)\b/i);
  assert.doesNotMatch(workspaceSrc, /transition-all/);
});

test('Mouse workspace aligns main container with sidebar, removes tinted glow leaks, uses sculpted dock and single profile capsule with popover', () => {
  const workspaceSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/MchoseMouseWorkspace.jsx'),
    'utf8'
  );
  const stageSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseDriverWorkspace.jsx'),
    'utf8'
  );
  const canvasSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseVisualCanvas.jsx'),
    'utf8'
  );
  const miniMouseSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/MiniMouseSvg.jsx'),
    'utf8'
  );
  const miniDockSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MiniDockSvg.jsx'),
    'utf8'
  );
  const profileTabSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseProfileManagerTab.jsx'),
    'utf8'
  );
  const bridgeSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/ui/LocalHostBridge.jsx'),
    'utf8'
  );

  // 1. Main container uses app-content (matching sidebar margins/padding) with unclipped shadows instead of undefined main-content
  assert.match(workspaceSrc, /<main className="app-content">/);
  assert.doesNotMatch(workspaceSrc, /className="main-content\b/);

  // 2. Single profile management capsule + LiquidMenuPortal hover popover + full-page profiles tab
  assert.match(workspaceSrc, /data-testid="mouse-profile-sidebar-btn"/);
  assert.match(workspaceSrc, /data-testid="mouse-profile-popover"/);
  assert.match(workspaceSrc, /<LiquidMenuPortal\b/);
  assert.doesNotMatch(workspaceSrc, /mouse-topbar-profile-switcher/);
  assert.match(workspaceSrc, /initialSyncedProtocolRef/);
  assert.match(stageSrc, /activeTab === 'profiles'/);
  assert.match(profileTabSrc, /data-testid="mouse-profile-manager-tab"/);
  assert.match(bridgeSrc, /export const LiquidMenuPortal/);
  assert.doesNotMatch(workspaceSrc, /from ['"]react-dom['"]/);
  assert.doesNotMatch(bridgeSrc, /from ['"]react-dom['"]/);
  assert.doesNotMatch(profileTabSrc, /from ['"]react-dom['"]/);

  // 3. Stage header drops duplicate refresh button
  assert.doesNotMatch(stageSrc, /<RefreshCw\b/);

  // 4. Sculpted dock model + zero tinted blur glow leak spans or yellow #eab308 contacts
  assert.match(miniDockSrc, /data-dock-variant=\{variant\}/);
  assert.match(miniDockSrc, /filterUnits="userSpaceOnUse"/);
  assert.doesNotMatch(miniDockSrc, /#eab308/i);
  assert.doesNotMatch(miniDockSrc, /blur-xl|blur-2xl|blur-3xl/);
  assert.doesNotMatch(miniMouseSrc, /blur-xl|blur-2xl|blur-3xl/);
  assert.doesNotMatch(stageSrc, /blur-xl|blur-2xl|blur-3xl/);
  assert.doesNotMatch(canvasSrc, /blur-xl|blur-2xl|blur-3xl/);
  assert.match(stageSrc, /variant="compact"/);
});

test('Mouse workspace adopts M HUB visual demos (rotation dial, dual-mode LOD), real top-down MagDock, and capability-gated ATK advanced tab', () => {
  const rotationSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseRotationDial.jsx'),
    'utf8'
  );
  const lodSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseLodVisual.jsx'),
    'utf8'
  );
  const advSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseAdvancedTab.jsx'),
    'utf8'
  );
  const sensorSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseSensorTab.jsx'),
    'utf8'
  );
  const dpiSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/components/MouseDpiTab.jsx'),
    'utf8'
  );
  const workspaceSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'modules/mchose-mouse/MchoseMouseWorkspace.jsx'),
    'utf8'
  );

  // Live rotation dial with SVG silhouette rotation
  assert.match(rotationSrc, /data-testid="mouse-rotation-dial"/);
  assert.match(rotationSrc, /rotate\(\$\{clamped\}/);

  // Dual-mode LOD (discrete & stepless) with live side-view lift SVG
  assert.match(lodSrc, /data-testid="mouse-lod-visual"/);
  assert.match(lodSrc, /lodMode === 'stepless'/);
  assert.match(lodSrc, /translate\(0, \$\{-liftPx\.toFixed\(1\)\}\)/);

  // Capability-gated ATK advanced tab covers all 4 features without faking on MCHOSE
  assert.match(advSrc, /virtualOffset/);
  assert.match(advSrc, /sensorRotation/);
  assert.match(advSrc, /dynamicDpi/);
  assert.match(advSrc, /bhopGuard/);
  assert.match(workspaceSrc, /hasAdvancedFeatures/);
  assert.match(workspaceSrc, /useState\('buttons'\)/);

  // M HUB 2x2 sensor bento and inline DPI slider cards
  assert.match(sensorSrc, /<MouseRotationDial\b/);
  assert.match(sensorSrc, /<MouseLodVisual\b/);
  assert.match(dpiSrc, /data-testid="mouse-dpi-count-selector"/);
});
