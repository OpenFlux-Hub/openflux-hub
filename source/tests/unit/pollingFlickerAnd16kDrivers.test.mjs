import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const SRC = path.join(ROOT, 'src');

const bridgeSrc = fs.readFileSync(path.join(SRC, 'modules/mchose-keyboard/ui/LocalHostBridge.jsx'), 'utf8');
const wsSrc = fs.readFileSync(path.join(SRC, 'modules/mchose-keyboard/MchoseKeyboardWorkspace.jsx'), 'utf8');
const mcPerfSrc = fs.readFileSync(path.join(SRC, 'modules/mchose-keyboard/ui/MchosePerformanceTab.jsx'), 'utf8');
const spPerfSrc = fs.readFileSync(path.join(SRC, 'components/PerformanceTab.jsx'), 'utf8');
const usb3ModalSrc = fs.readFileSync(path.join(SRC, 'components/Usb3DriverPromptModal.jsx'), 'utf8');
const floatingTipSrc = fs.readFileSync(path.join(SRC, 'components/ui/FloatingTooltip.jsx'), 'utf8');
const themeEngineSrc = fs.readFileSync(path.join(SRC, 'theme/themeEngine.js'), 'utf8');
const indexCssSrc = fs.readFileSync(path.join(SRC, 'index.css'), 'utf8');
const mainElectronSrc = fs.readFileSync(path.join(ROOT, 'electron/main.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(ROOT, 'electron/preload.js'), 'utf8');
const repackSrc = fs.readFileSync(path.join(ROOT, 'repack.js'), 'utf8');

test('MCHOSE polling rate flicker loop is eliminated via stable hostRef and single-shot hardware sync', () => {
  assert.ok(
    bridgeSrc.includes('const hostRef = useRef(host);') &&
      bridgeSrc.includes('return { locale: getLocale(), t };\n  }, []);') &&
      bridgeSrc.includes('return { addToast };\n  }, []);'),
    'LocalHostBridge must stabilize t and addToast identities via hostRef'
  );
  assert.ok(
    wsSrc.includes('initialSyncedProtocolRef') &&
      wsSrc.includes('if (initialSyncedProtocolRef.current === protocol) return;'),
    'MchoseKeyboardWorkspace must guard auto syncFromHardware so it runs once per protocol instance'
  );
  assert.ok(
    !wsSrc.includes('[protocol, protocolFamily, activeProfile, hasBattery, isMagnetic, allIndices, addToast, t]'),
    'syncFromHardware must not depend on activeProfile, addToast, or t'
  );

  // Verify polling rate SegmentedPills do not dim/flicker via disabled={isBusy}
  const pollingCardIdx = mcPerfSrc.indexOf('mchose-locked-16k-pill');
  assert.ok(pollingCardIdx > 0, 'MchosePerformanceTab polling card must exist');
  const standardRateSlice = mcPerfSrc.slice(pollingCardIdx, pollingCardIdx + 1400);
  assert.ok(
    !standardRateSlice.includes('disabled={isBusy}'),
    'Polling rate SegmentedPill must not bind disabled={isBusy} to prevent opacity flicker'
  );
});

test('Floating tooltips and popovers retain frosted blur, crisp borders, diamond pointer arrows, and layered shadows', () => {
  assert.ok(
    themeEngineSrc.includes(':not(.af-tooltip-surface):not(.af-lg-popover)'),
    'Minimal Optics CSS must exempt .af-tooltip-surface and .af-lg-popover from border removal and nested blur stripping'
  );
  assert.ok(
    indexCssSrc.includes('.af-tooltip-surface:not(.af-global-tooltip)') &&
      indexCssSrc.includes('backdrop-filter: blur(22px) saturate(185%) !important') &&
      indexCssSrc.includes('.af-tooltip-arrow'),
    'index.css must style frosted glass blur, borders, layered elevation shadow, and diamond pointer arrows'
  );
  assert.ok(
    floatingTipSrc.includes('className="af-tooltip-arrow"') &&
      mcPerfSrc.includes('af-tooltip-surface af-lg-popover') &&
      mcPerfSrc.includes('className="af-tooltip-arrow"'),
    'Both FloatingTooltip and InlineHoverPopover must share unified frosted surface and arrow markup'
  );
});

const spExePath = path.join(ROOT, 'public/exe/EnhanceHidUSB_V140.exe');
const mcExePath = path.join(ROOT, 'public/exe/16k-USB3.0.exe');
const HAS_LOCAL_16K_EXES = fs.existsSync(spExePath) && fs.existsSync(mcExePath);

test('Local 16K USB 3.0 installers exist in public/exe when bundled locally', { skip: !HAS_LOCAL_16K_EXES ? 'public/exe installers are gitignored and not included in public repo' : false }, () => {
  assert.ok(fs.existsSync(spExePath), 'SparkLink EnhanceHidUSB_V140.exe must be bundled in public/exe');
  assert.ok(fs.existsSync(mcExePath), 'MCHOSE 16k-USB3.0.exe must be bundled in public/exe');
});

test('SparkLink and MCHOSE bundle separate local 16K USB 3.0 installers and expose hover-tooltip install actions', () => {
  assert.ok(
    spPerfSrc.includes('data-testid="sparklink-tooltip-install-16k"') &&
      usb3ModalSrc.includes('EnhanceHidUSB_V140.exe'),
    'SparkLink PerformanceTab tooltip and modal must integrate local EnhanceHidUSB_V140.exe install'
  );
  assert.ok(
    mcPerfSrc.includes('data-testid="mchose-tooltip-install-16k"') &&
      mcPerfSrc.includes('16k-USB3.0.exe'),
    'MCHOSE PerformanceTab tooltip and modal must integrate local 16k-USB3.0.exe install'
  );
  assert.ok(
    mainElectronSrc.includes("ipcMain.handle('launch-mchose-high-rate-driver'") &&
      mainElectronSrc.includes('EnhanceHidUSB_V140.exe') &&
      mainElectronSrc.includes('16k-USB3.0.exe') &&
      mainElectronSrc.includes('ensureExecutableDriverPath') &&
      preloadSrc.includes('launchMchoseHighRateDriver') &&
      repackSrc.includes("path.join(resDir, 'drivers')"),
    'Electron main, preload, and repack.js must bundle and launch both brand-specific 16K installers'
  );
});
