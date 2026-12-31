import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TIER_FILES = {
  1: path.join(__dirname, 'tier1-feature-coverage.test.mjs'),
  2: path.join(__dirname, 'tier2-boundary-corner.test.mjs'),
  3: path.join(__dirname, 'tier3-pairwise-combinations.test.mjs'),
  4: path.join(__dirname, 'tier4-e2e-workflows.test.mjs'),
  5: path.join(__dirname, 'tier5-adversarial.test.mjs'),
};

function parseSelectedTiers(argv) {
  const tierArg = argv.find((a) => a.startsWith('--tier='));
  if (!tierArg) return [1, 2, 3, 4, 5];
  const raw = tierArg.slice('--tier='.length);
  const tiers = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => TIER_FILES[n]);
  if (tiers.length === 0) {
    console.error(`Invalid --tier argument: "${raw}". Valid tiers: 1, 2, 3, 4`);
    process.exit(2);
  }
  return [...new Set(tiers)].sort((a, b) => a - b);
}

function runTier(tierNum, filePath) {
  return new Promise((resolve) => {
    const start = Date.now();
    console.log(`\n=== Running Tier ${tierNum}: ${path.basename(filePath)} ===`);
    const child = spawn(
      process.execPath,
      ['--test', '--test-reporter=spec', filePath],
      {
        cwd: path.resolve(__dirname, '../../..'),
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    let output = '';
    child.stdout.on('data', (chunk) => {
      const s = chunk.toString('utf-8');
      output += s;
      process.stdout.write(s);
    });
    child.stderr.on('data', (chunk) => {
      const s = chunk.toString('utf-8');
      output += s;
      process.stderr.write(s);
    });

    child.on('close', (code) => {
      const durationMs = Date.now() - start;
      const getStat = (label) => {
        const m = output.match(new RegExp(`^[ℹ#]\\s+${label}\\s+(\\d+)`, 'm'));
        return m ? Number(m[1]) : 0;
      };
      resolve({
        tier: tierNum,
        file: path.basename(filePath),
        exitCode: code ?? 1,
        tests: getStat('tests'),
        pass: getStat('pass'),
        fail: getStat('fail'),
        skipped: getStat('skipped'),
        durationMs,
      });
    });
  });
}

async function main() {
  const tiers = parseSelectedTiers(process.argv.slice(2));
  const results = [];
  const totalStart = Date.now();

  for (const t of tiers) {
    results.push(await runTier(t, TIER_FILES[t]));
  }

  const totalDurationMs = Date.now() - totalStart;
  console.log('\n================ E2E Suite Summary ================');
  let sumTests = 0;
  let sumPass = 0;
  let sumFail = 0;
  let anyFailure = false;

  for (const r of results) {
    sumTests += r.tests;
    sumPass += r.pass;
    sumFail += r.fail;
    if (r.exitCode !== 0 || r.fail > 0) anyFailure = true;
    console.log(
      `Tier ${r.tier} (${r.file}): total=${r.tests}, pass=${r.pass}, fail=${r.fail}, skipped=${r.skipped}, duration=${(r.durationMs / 1000).toFixed(2)}s, exit=${r.exitCode}`
    );
  }
  console.log('---------------------------------------------------');
  console.log(
    `TOTAL: tests=${sumTests}, pass=${sumPass}, fail=${sumFail}, duration=${(totalDurationMs / 1000).toFixed(2)}s`
  );
  console.log('===================================================');

  process.exit(anyFailure ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
