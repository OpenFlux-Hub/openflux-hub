import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_GAME_GUARD_PROCESSES,
  GameGuardService,
  evaluateGameGuardEvent,
  normalizeGuardExe,
} from '../../src/services/gameGuardService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '../..', 'src');

test('evaluateGameGuardEvent matches anti-cheat games, ignores launchers, and respects exemptions', () => {
  assert.equal(normalizeGuardExe('C:\\Games\\cs2.exe'), 'cs2.exe');
  assert.equal(normalizeGuardExe('VALORANT-Win64-Shipping'), 'valorant-win64-shipping.exe');

  const hit = evaluateGameGuardEvent({ exeName: 'CS2.exe', appName: 'Counter-Strike 2' }, {
    enabled: true,
  });
  assert.equal(hit.active, true);
  assert.equal(hit.matchedExe, 'cs2.exe');
  assert.equal(hit.pauseScreenCapture, true, 'pauseScreenCapture must default to true');
  assert.equal(hit.lowOverhead, true, 'lowOverheadMode must default to true');

  const hitCustom = evaluateGameGuardEvent({ exeName: 'CS2.exe', appName: 'Counter-Strike 2' }, {
    enabled: true,
    pauseScreenCapture: false,
    lowOverheadMode: false,
  });
  assert.equal(hitCustom.active, true);
  assert.equal(hitCustom.pauseScreenCapture, false);
  assert.equal(hitCustom.lowOverhead, false);

  // Launchers and browsers must never trigger guard
  for (const launcher of ['steam.exe', 'wegame.exe', 'chrome.exe', 'msedge.exe', 'explorer.exe']) {
    const res = evaluateGameGuardEvent({ exeName: launcher }, { enabled: true, lowOverheadMode: true });
    assert.equal(res.active, false, `${launcher} must not trigger game guard`);
    assert.equal(res.ignoredLauncher, true);
  }

  // Exempted game stays inactive
  const exemptRes = evaluateGameGuardEvent({ exeName: 'tslgame.exe' }, {
    enabled: true,
    lowOverheadMode: true,
    exemptProcesses: ['tslgame.exe'],
  });
  assert.equal(exemptRes.active, false);
  assert.equal(exemptRes.exempt, true);

  // Disabled guard stays inactive
  const offRes = evaluateGameGuardEvent({ exeName: 'cs2.exe' }, { enabled: false });
  assert.equal(offRes.active, false);
});

test('GameGuardService manages custom processes, exemptions, recent triggers, and UI hooks', () => {
  const svc = new GameGuardService();
  svc.resetDefaultProcesses();
  assert.ok(svc.getConfig().processList.length >= DEFAULT_GAME_GUARD_PROCESSES.length);

  assert.equal(svc.addProcess('mygame'), true);
  assert.equal(svc.addProcess('mygame.exe'), false);
  assert.equal(svc.addProcess('steam.exe'), false, 'Ignored launcher must not be added');

  const trig = svc.handleForegroundEvent({ exeName: 'mygame.exe', appName: 'My Game' });
  assert.equal(trig.active, true);
  assert.ok(svc.getConfig().recentTriggers.some((it) => it.exe === 'mygame.exe'));

  svc.setProcessExempt('mygame.exe', true);
  assert.equal(svc.getState().runtime.active, false);
  assert.equal(svc.getState().runtime.exempt, true);

  assert.equal(svc.removeProcess('mygame.exe'), true);
  assert.equal(svc.getConfig().processList.includes('mygame.exe'), false);

  const settingsSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/GlobalSettingsModal.jsx'), 'utf8');
  for (const marker of [
    'data-testid="settings-game-guard-card"',
    'data-testid="settings-game-guard-toggle"',
    'data-testid="settings-game-guard-pause-screen-toggle"',
    'data-testid="settings-game-guard-low-overhead-toggle"',
    'data-testid="settings-game-guard-list-toggle"',
    'const [gameGuardListOpen, setGameGuardListOpen] = useState(false)',
    'data-testid="settings-game-guard-input"',
    'data-testid="settings-game-guard-add-btn"',
    'data-testid="settings-game-guard-reset-btn"',
  ]) {
    assert.ok(settingsSrc.includes(marker), `GlobalSettingsModal missing ${marker}`);
  }
  const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.jsx'), 'utf8');
  assert.equal(
    appSrc.includes('if (guardState.active) return;'),
    false,
    'App.jsx must not block single-shot auto-switch when game guard is active'
  );
  const guardSrc = fs.readFileSync(path.join(SRC_ROOT, 'services/gameGuardService.js'), 'utf8');
  const brandTerms = [['lu', 'mo'].join(''), ['lu', 'mofx'].join(''), ['echo', 'rgb'].join('')];
  const brandRe = new RegExp(`\\b(${brandTerms.join('|')})\\b`, 'i');
  assert.equal(/\p{Extended_Pictographic}/u.test(guardSrc), false, 'gameGuardService must have zero emojis');
  assert.equal(brandRe.test(guardSrc), false, 'gameGuardService must have zero competitor references');
});
