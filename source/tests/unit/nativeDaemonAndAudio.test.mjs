import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { rgbSyncEngine } from '../../src/services/rgbSyncEngine.js';

const require = createRequire(import.meta.url);
const { createNativeDaemonManager } = require('../../electron/nativeDaemonManager.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = path.resolve(__dirname, '../..');
const DAEMON_EXE_PATH = path.join(sourceRoot, 'electron/bin/openflux-daemon.exe');
const HAS_LIVE_DAEMON_BINARY = process.platform === 'win32' && fs.existsSync(DAEMON_EXE_PATH);

test('openflux-daemon.exe starts, reports capabilities, enumerates real Windows audio endpoints, and disposes cleanly', { skip: !HAS_LIVE_DAEMON_BINARY ? 'openflux-daemon.exe unavailable on this platform/checkout' : false }, async () => {
  const exePath = DAEMON_EXE_PATH;
  assert.ok(fs.existsSync(exePath), `Missing compiled daemon binary: ${exePath}`);
  const stat = fs.statSync(exePath);
  assert.ok(stat.size > 100 * 1024 && stat.size < 3 * 1024 * 1024, `Unexpected binary size: ${stat.size}`);

  const mgr = createNativeDaemonManager({ daemonPath: exePath });
  try {
    assert.equal(mgr.isAvailable(), true);
    const ping = await mgr.request('ping');
    assert.equal(ping.service, 'openflux-daemon');
    assert.ok(ping.capabilities.includes('watcher.foreground'));
    assert.ok(ping.capabilities.includes('watcher.anticheat'));
    assert.ok(ping.capabilities.includes('audio.render_loopback'));
    assert.ok(ping.capabilities.includes('audio.process_loopback'));
    assert.ok(ping.capabilities.includes('audio.fft16_stereo'));

    const catalog = await mgr.listAudioDevices();
    assert.equal(catalog.ok, true);
    assert.ok(Array.isArray(catalog.outputs));
    assert.ok(Array.isArray(catalog.inputs));
    assert.ok(Array.isArray(catalog.apps));
    assert.equal(typeof catalog.processLoopbackSupported, 'boolean');

    const st = await mgr.getStatus();
    assert.equal(st.running, true);
    assert.equal(st.activeModules.watcher, false);
    assert.equal(st.activeModules.audio, false);
    assert.ok(st.workingSetBytes > 0);
  } finally {
    await mgr.dispose();
  }
});

test('rgbSyncEngine.ingestNativeAudioSpectrum feeds stereo 16-band FFT, beat pulse, and autoMusicBlend', () => {
  const bands = Array.from({ length: 16 }, (_, i) => (i < 4 ? 0.8 : 0.2));
  const left = Array.from({ length: 16 }, () => 0.9);
  const right = Array.from({ length: 16 }, () => 0.1);
  const ok = rgbSyncEngine.ingestNativeAudioSpectrum({
    bands,
    left,
    right,
    energy: 0.45,
    beat: 0.95,
  });
  assert.equal(ok, true);
  assert.equal(rgbSyncEngine._audioBands.length, 16);
  assert.ok(Math.abs(rgbSyncEngine._audioBands[0] - 0.8) < 1e-5);
  assert.ok(Math.abs(rgbSyncEngine._audioBandsLeft[0] - 0.9) < 1e-5);
  assert.ok(Math.abs(rgbSyncEngine._audioBandsRight[0] - 0.1) < 1e-5);
  assert.ok(rgbSyncEngine._audioBeatPulse >= 0.9);
  assert.ok(rgbSyncEngine._autoMusicBlend > 0);
  assert.equal(rgbSyncEngine.ingestNativeAudioSpectrum({}), false);
});

test('Electron IPC, repack.js, and RgbSyncWorkspace wire openflux-daemon with zero emojis and zero competitor leaks', () => {
  const mainSrc = fs.readFileSync(path.join(sourceRoot, 'electron/main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(sourceRoot, 'electron/preload.js'), 'utf8');
  const repackSrc = fs.readFileSync(path.join(sourceRoot, 'repack.js'), 'utf8');
  const wsSrc = fs.readFileSync(path.join(sourceRoot, 'src/components/RgbSyncWorkspace.jsx'), 'utf8');
  const mgrSrc = fs.readFileSync(path.join(sourceRoot, 'electron/nativeDaemonManager.js'), 'utf8');
  const rsMain = fs.readFileSync(path.join(sourceRoot, 'native/openflux-daemon/src/main.rs'), 'utf8');
  const rsAudio = fs.readFileSync(path.join(sourceRoot, 'native/openflux-daemon/src/audio.rs'), 'utf8');
  const rsWatcher = fs.readFileSync(path.join(sourceRoot, 'native/openflux-daemon/src/watcher.rs'), 'utf8');
  const rsFft = fs.readFileSync(path.join(sourceRoot, 'native/openflux-daemon/src/fft.rs'), 'utf8');

  assert.ok(mainSrc.includes('registerNativeDaemonIpc()') && mainSrc.includes('native-daemon:audio-start'));
  assert.ok(preloadSrc.includes('nativeDaemonAudioList') && preloadSrc.includes('onNativeDaemonAudioSpectrum'));
  assert.ok(repackSrc.includes('openflux-daemon.exe'));
  assert.ok(wsSrc.includes('data-testid="rgb-sync-audio-backend-badge"'));
  assert.ok(wsSrc.includes('data-testid="rgb-sync-native-outputs"'));
  assert.ok(wsSrc.includes('data-testid="rgb-sync-native-apps"'));

  const brandTerms = [['lu', 'mo'].join(''), ['lu', 'mofx'].join(''), ['echo', 'rgb'].join('')];
  const brandRe = new RegExp(`\\b(${brandTerms.join('|')})\\b`, 'i');
  for (const [label, txt] of [
    ['nativeDaemonManager.js', mgrSrc],
    ['main.rs', rsMain],
    ['audio.rs', rsAudio],
    ['watcher.rs', rsWatcher],
    ['fft.rs', rsFft],
  ]) {
    assert.equal(/\p{Extended_Pictographic}/u.test(txt), false, `Emoji found in ${label}`);
    assert.equal(brandRe.test(txt), false, `Competitor leak in ${label}`);
  }
});
