import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(sourceRoot, '..');
const require = createRequire(import.meta.url);
const { computeInitialWindowBounds } = require('../../electron/windowBounds.js');

test('electron/main.js removes forced resize proportional zoom and adapts initial window bounds by resolution/DPI', () => {
  const mainSrc = fs.readFileSync(path.join(sourceRoot, 'electron/main.js'), 'utf8');
  assert.equal(mainSrc.includes('function updateWindowZoom'), false, 'forced updateWindowZoom must be removed');
  assert.equal(
    mainSrc.includes("mainWindow.on('resize', updateWindowZoom)"),
    false,
    'resize must not invoke setZoomFactor'
  );
  assert.equal(
    /mainWindow\.webContents\.setZoomFactor\s*\(/.test(mainSrc),
    false,
    'main.js must keep 1:1 physical component sizing on window resize/maximize'
  );
  assert.ok(mainSrc.includes("require('./windowBounds')"), 'main.js must require ./windowBounds');
  assert.ok(mainSrc.includes('computeInitialWindowBounds('), 'main.js must compute initial bounds from display workArea');

  // 1080p @ 100% (Win10/Win11 taskbars) and 4K @ 200% -> exact 1400 x 900
  const b1080Win10 = computeInitialWindowBounds({ width: 1920, height: 1040 });
  assert.deepEqual(b1080Win10, { width: 1400, height: 900, minWidth: 1024, minHeight: 680 });
  const b1080Win11 = computeInitialWindowBounds({ width: 1920, height: 1032 });
  assert.deepEqual(b1080Win11, { width: 1400, height: 900, minWidth: 1024, minHeight: 680 });

  // 1080p @ 125% (1536 x 816 logical workArea) -> fits screen without clipping, keeps standard desktop width
  const b1080_125 = computeInitialWindowBounds({ width: 1536, height: 816 });
  assert.ok(b1080_125.width <= 1536 && b1080_125.height <= 816);
  assert.ok(b1080_125.width >= 1180);

  // 1080p @ 150% (1280 x 680 logical workArea) -> fits inside workArea and relaxes minHeight below 680
  const b1080_150 = computeInitialWindowBounds({ width: 1280, height: 680 });
  assert.ok(b1080_150.width <= 1280 && b1080_150.height <= 680);
  assert.ok(b1080_150.minHeight < 680);

  // 2K @ 125% (2048 x 1112) -> scales gently above 1400x900 and below 1680x1080
  const b2k_125 = computeInitialWindowBounds({ width: 2048, height: 1112 });
  assert.ok(b2k_125.width > 1400 && b2k_125.width < 1680);
  assert.ok(b2k_125.height > 900 && b2k_125.height < 1080);

  // 2K @ 100% / 4K @ 150% (2560 x 1400) and 4K @ 125% (3072 x 1688) -> cap cleanly at 1680 x 1080
  const b2k_100 = computeInitialWindowBounds({ width: 2560, height: 1400 });
  assert.deepEqual(b2k_100, { width: 1680, height: 1080, minWidth: 1024, minHeight: 680 });
  const b4k_125 = computeInitialWindowBounds({ width: 3072, height: 1688 });
  assert.deepEqual(b4k_125, { width: 1680, height: 1080, minWidth: 1024, minHeight: 680 });
});

test('CSS breakpoints, responsive workspaces, and AGENTS.md rule 1.6 are wired cleanly', () => {
  const cssSrc = fs.readFileSync(path.join(sourceRoot, 'src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('@media (min-height: 980px)'));
  assert.ok(cssSrc.includes('@media (max-width: 1180px)'));
  assert.ok(cssSrc.includes('.af-topbar-collapse-label'));
  assert.ok(cssSrc.includes('.af-stage-max-width'));

  const homeSrc = fs.readFileSync(path.join(sourceRoot, 'src/components/DeviceHomeView.jsx'), 'utf8');
  assert.ok(homeSrc.includes('max-w-[1440px]'));
  assert.ok(homeSrc.includes('2xl:grid-cols-4'));

  const rgbSrc = fs.readFileSync(path.join(sourceRoot, 'src/components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.ok(rgbSrc.includes('!w-[216px] xl:!w-[244px] 2xl:!w-[260px]'));
  assert.ok(rgbSrc.includes('w-[288px] xl:w-[324px] 2xl:w-[348px]'));

  const appSrc = fs.readFileSync(path.join(sourceRoot, 'src/App.jsx'), 'utf8');
  assert.ok((appSrc.match(/af-topbar-collapse-label/g) || []).length >= 4);
  assert.ok(appSrc.includes('af-stage-max-width'));

  const mchoseSrc = fs.readFileSync(
    path.join(sourceRoot, 'src/modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx'),
    'utf8'
  );
  assert.ok(mchoseSrc.includes('af-stage-max-width'));

  const agentsPath = path.join(repoRoot, 'AGENTS.md');
  if (fs.existsSync(agentsPath)) {
    const agentsSrc = fs.readFileSync(agentsPath, 'utf8');
    assert.ok(agentsSrc.includes('### 1.6 响应式桌面布局规范'));
    assert.equal(/\p{Extended_Pictographic}/u.test(agentsSrc), false, 'AGENTS.md must remain zero-emoji');
  }
});

test('all keyboard workspaces start with zero pre-selected keys on entry', () => {
  const mchoseSrc = fs.readFileSync(
    path.join(sourceRoot, 'src/modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx'),
    'utf8'
  );
  assert.ok(
    mchoseSrc.includes('const [selectedIndices, setSelectedIndices] = useState([]);'),
    'MchoseKeyboardWorkspace must not pre-select WASD on entry'
  );
  assert.ok(
    mchoseSrc.includes('const initialSelected = [];'),
    'MchoseKeyboardWorkspace must reset selection to empty when switching devices'
  );

  const appSrc = fs.readFileSync(path.join(sourceRoot, 'src/App.jsx'), 'utf8');
  assert.ok(
    appSrc.includes('const [selectedKeys, setSelectedKeys] = useState(new Set());'),
    'SparkLink App.jsx must start with empty selectedKeys'
  );

  const viaSrc = fs.readFileSync(
    path.join(sourceRoot, 'src/modules/via-keyboard/ViaKeyboardWorkspace.jsx'),
    'utf8'
  );
  assert.ok(
    viaSrc.includes('const [selectedCell, setSelectedCell] = useState(null);'),
    'ViaKeyboardWorkspace must start with no selected cell'
  );

  const zmkSrc = fs.readFileSync(
    path.join(sourceRoot, 'src/modules/zmk-keyboard/ZmkKeyboardWorkspace.jsx'),
    'utf8'
  );
  assert.ok(
    zmkSrc.includes('const [selectedKeyPos, setSelectedKeyPos] = useState(null);'),
    'ZmkKeyboardWorkspace must start with no selected key'
  );
});

test('padded page workspaces neutralize .sidebar default margins with !m-0 for flush top/bottom alignment', () => {
  const autoSwitchSrc = fs.readFileSync(
    path.join(sourceRoot, 'src/components/AutoSwitchModal.jsx'),
    'utf8'
  );
  assert.ok(
    autoSwitchSrc.includes('className="sidebar af-lg-panel af-squircle !m-0 w-[220px]'),
    'AutoSwitchModal page sidebar must use !m-0 to stay flush with main panel'
  );

  const rgbSrc = fs.readFileSync(
    path.join(sourceRoot, 'src/components/RgbSyncWorkspace.jsx'),
    'utf8'
  );
  assert.ok(
    rgbSrc.includes('className="sidebar af-lg-panel af-squircle !m-0'),
    'RgbSyncWorkspace sidebar must use !m-0 to stay flush with center stage and right inspector'
  );
});
