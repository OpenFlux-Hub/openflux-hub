import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('resolveRtStabilityPreset maps 1..15 into 3 monotonic tiers with clamping', async () => {
  const { resolveRtStabilityPreset, RT_STABILITY_TIER_GUIDE } = await import('../../src/utils/rtStability.js');

  assert.equal(RT_STABILITY_TIER_GUIDE.length, 3);
  assert.equal(resolveRtStabilityPreset(0).level, 1);
  assert.equal(resolveRtStabilityPreset(99).level, 15);

  let prevDz = 0;
  let prevRt = 0;
  for (let lv = 1; lv <= 15; lv += 1) {
    const p = resolveRtStabilityPreset(lv);
    assert.equal(p.level, lv);
    assert.ok(p.deadzoneFloor >= prevDz, `deadzoneFloor must be monotonic at level ${lv}`);
    assert.ok(p.minRtFloor >= prevRt, `minRtFloor must be monotonic at level ${lv}`);
    prevDz = p.deadzoneFloor;
    prevRt = p.minRtFloor;

    if (lv <= 5) {
      assert.equal(p.tier, 'extreme');
      assert.equal(p.shakeOptimization, false);
    } else if (lv <= 10) {
      assert.equal(p.tier, 'balanced');
      assert.equal(p.shakeOptimization, true);
    } else {
      assert.equal(p.tier, 'stable');
      assert.equal(p.shakeOptimization, true);
    }
  }
});

test('keyboardService combines hidden stability deadzone floor and RT stability composite floor on hardware writes', async () => {
  const { keyboardService } = await import('../../src/services/keyboardService.js');
  const { resolveRtStabilityPreset } = await import('../../src/utils/rtStability.js');

  const prev = {
    sdk: keyboardService.sdk,
    connected: keyboardService.connected,
    floor: keyboardService.getHiddenDeadzoneFloor(),
    rtProfile: keyboardService.getRtStabilityProfile(),
  };
  const sent = [];
  try {
    keyboardService.connected = true;
    keyboardService.sdk = {
      getPerformance: async () => ({
        normalPress: 0.4,
        rtFirstTouch: 0.4,
        rtPress: 0.01,
        rtRelease: 0.01,
        pressDeadStroke: 0,
        releaseDeadStroke: 0,
        mode: 1,
        calibrate: 1,
      }),
      setPerformance: async (payload) => {
        sent.push(payload);
        return true;
      },
      GFSParamSave: async () => true,
    };

    // Stability mode 0.10mm + RT stability level 15 (0.18mm dz / 0.08mm RT) -> uses max(0.10, 0.18) = 0.18mm and 0.08mm RT
    const p15 = resolveRtStabilityPreset(15);
    keyboardService.setHiddenDeadzoneFloor(0.10);
    keyboardService.setRtStabilityProfile({ enabled: true, ...p15 });
    await keyboardService.writePerformanceBatch([
      { row: 0, col: 0, overrides: { mode: 1, pressDeadStroke: 0.00, releaseDeadStroke: 0.00, rtPress: 0.01, rtRelease: 0.01 } },
      { row: 0, col: 1, overrides: { mode: 0, pressDeadStroke: 0.00, releaseDeadStroke: 0.00, rtPress: 0.01, rtRelease: 0.01 } },
    ]);
    assert.equal(sent[0].pressDeadStroke, 0.18);
    assert.equal(sent[0].releaseDeadStroke, 0.18);
    assert.equal(sent[0].rtPress, 0.08);
    assert.equal(sent[0].rtRelease, 0.08);
    // Non-RT key (mode 0) still gets deadzone floor, does not override rtPress/rtRelease
    assert.equal(sent[1].pressDeadStroke, 0.18);
    assert.equal(sent[1].rtPress, 0.01);

    // RT stability OFF while stability mode ON -> ONLY stability mode 0.10mm deadzone applies, ZERO RT floor
    keyboardService.setHiddenDeadzoneFloor(0.10);
    keyboardService.setRtStabilityProfile(null);
    await keyboardService.writePerformanceBatch([
      { row: 0, col: 0, overrides: { mode: 1, pressDeadStroke: 0.00, releaseDeadStroke: 0.00, rtPress: 0.005, rtRelease: 0.005 } },
    ]);
    assert.equal(sent[2].pressDeadStroke, 0.10);
    assert.equal(sent[2].releaseDeadStroke, 0.10);
    assert.equal(sent[2].rtPress, 0.005);
    assert.equal(sent[2].rtRelease, 0.005);

    // Clear both -> exact logical values written (ZERO software deadzone / RT floor)
    keyboardService.setHiddenDeadzoneFloor(0);
    keyboardService.setRtStabilityProfile(null);
    await keyboardService.writePerformanceBatch([
      { row: 0, col: 0, overrides: { mode: 1, pressDeadStroke: 0.00, releaseDeadStroke: 0.00, rtPress: 0.005, rtRelease: 0.005 } },
    ]);
    assert.equal(sent[3].pressDeadStroke, 0);
    assert.equal(sent[3].releaseDeadStroke, 0);
    assert.equal(sent[3].rtPress, 0.005);
    assert.equal(sent[3].rtRelease, 0.005);
  } finally {
    keyboardService.sdk = prev.sdk;
    keyboardService.connected = prev.connected;
    keyboardService.setHiddenDeadzoneFloor(prev.floor);
    keyboardService.setRtStabilityProfile(prev.rtProfile);
  }
});

test('PerformanceTab keeps top toast concise while showing clear tier specs inside RT Stability Tip', () => {
  const perfSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/PerformanceTab.jsx'), 'utf8');
  assert.match(perfSrc, /RT 稳定性已设为 \$\{preset\.level\} 档（\$\{preset\.tierLabel\}）/);
  assert.match(perfSrc, /隐式死区 \{item\.deadzoneRange\}/);
  assert.match(perfSrc, /RT 下限 \{item\.rtRange\}/);
  assert.match(perfSrc, /\{item\.shakeText\}/);
  assert.match(perfSrc, /不注入任何 RT 稳定性死区与灵敏度限幅/);
});

test('deviceImportDedup deduplicates batch by latest timestamp and recommends newer file on conflict', async () => {
  const { deduplicateIncomingBatch, detectImportConflicts } = await import('../../src/utils/deviceImportDedup.js');

  const olderIncoming = {
    payload: {
      vendorId: 0x1ca6,
      productId: 0x300d,
      name: 'AE64 Old',
      meta: { collectedAt: '2026-10-14T10:00:00.000Z' },
    },
    fileName: 'ae64_old.json',
  };
  const newerIncoming = {
    payload: {
      vendorId: 0x1ca6,
      productId: 0x300d,
      name: 'AE64 New',
      meta: { collectedAt: '2026-11-01T10:00:00.000Z' },
    },
    fileName: 'ae64_new.json',
  };
  const brandNew = {
    payload: {
      vendorId: 0x1ca6,
      productId: 0x9999,
      name: 'New Custom Board',
      meta: { collectedAt: '2026-11-02T10:00:00.000Z' },
    },
    fileName: 'new_board.json',
  };

  const batchRes = deduplicateIncomingBatch([olderIncoming, newerIncoming, brandNew]);
  assert.equal(batchRes.uniqueItems.length, 2);
  assert.equal(batchRes.droppedDuplicates.length, 1);
  assert.equal(batchRes.uniqueItems.find((i) => i.summary.key === `${0x1ca6}:${0x300d}`).summary.name, 'AE64 New');

  // Existing is older than newerIncoming -> recommends 'incoming'
  const existingOlder = {
    vendorId: 0x1ca6,
    productId: 0x300d,
    name: 'AE64 Existing Older',
    updatedAt: '2026-10-20T10:00:00.000Z',
  };
  const conflict1 = detectImportConflicts([olderIncoming, newerIncoming, brandNew], (v, p) =>
    v === 0x1ca6 && p === 0x300d ? existingOlder : null
  );
  assert.equal(conflict1.nonConflicting.length, 1);
  assert.equal(conflict1.conflicts.length, 1);
  assert.equal(conflict1.conflicts[0].recommendedChoice, 'incoming');
  assert.equal(conflict1.conflicts[0].newerSide, 'incoming');

  // Existing is newer than incoming -> recommends 'existing'
  const existingNewer = {
    vendorId: 0x1ca6,
    productId: 0x300d,
    name: 'AE64 Existing Newer',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
  const conflict2 = detectImportConflicts([newerIncoming], (v, p) =>
    v === 0x1ca6 && p === 0x300d ? existingNewer : null
  );
  assert.equal(conflict2.conflicts.length, 1);
  assert.equal(conflict2.conflicts[0].recommendedChoice, 'existing');
  assert.equal(conflict2.conflicts[0].newerSide, 'existing');
});

test('source/device_database has zero duplicate VID:PID files', { skip: !fs.existsSync(path.join(SOURCE_ROOT, 'device_database')) ? 'source/device_database not included in public repo' : false }, () => {
  const dbDir = path.join(SOURCE_ROOT, 'device_database');
  const files = fs.readdirSync(dbDir).filter((f) => f.endsWith('.json'));
  const seen = new Map();
  const dups = [];
  for (const f of files) {
    const m = f.match(/0x([0-9a-f]{4})_0x([0-9a-f]{4})/i);
    if (!m) continue;
    const key = `${m[1]}:${m[2]}`.toUpperCase();
    if (seen.has(key)) {
      dups.push([key, seen.get(key), f]);
    } else {
      seen.set(key, f);
    }
  }
  assert.deepEqual(dups, [], `Duplicate VID:PID files found in source/device_database: ${JSON.stringify(dups)}`);
});

test('DevLabModal replaces blocking window.confirm and has no hooks after early return; Beta changelog is updated', () => {
  const devLabSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/DevLabModal.jsx'), 'utf8');
  const globalSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/GlobalSettingsModal.jsx'), 'utf8');

  assert.equal(/(?<![.\w])confirm\s*\(/.test(devLabSrc), false, 'DevLabModal must not call native window.confirm()');
  assert.match(devLabSrc, /data-testid="devlab-confirm-modal"/);
  assert.match(devLabSrc, /data-testid="devlab-import-conflict-modal"/);

  const earlyIdx = devLabSrc.indexOf('if (!shouldRender) return null;');
  if (earlyIdx > 0) {
    const after = devLabSrc.slice(earlyIdx);
    assert.equal(/\buse(State|Effect|Callback|Memo|Ref)\s*\(/.test(after), false, 'DevLabModal must not call hooks after early return');
  }

  const betaSectionMatch = globalSrc.match(/const BETA_CHANGELOG = \[([\s\S]*?)\n\];/);
  assert.ok(betaSectionMatch, 'BETA_CHANGELOG must exist');
  assert.match(betaSectionMatch[1], /version:\s*'beta0\.26\.11\.01\.2'/);
  const currentMatches = betaSectionMatch[1].match(/isCurrent:\s*true/g) || [];
  assert.equal(currentMatches.length, 1, 'BETA_CHANGELOG must have exactly one isCurrent: true entry');
});
