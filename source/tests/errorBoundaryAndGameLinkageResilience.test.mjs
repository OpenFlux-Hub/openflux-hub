import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { isChunkLoadError, retryImport } from '../src/utils/lazyRetry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourceRoot = path.resolve(__dirname, '..');

test('isChunkLoadError identifies dynamic import and stale ASAR chunk failures accurately', () => {
  assert.equal(
    isChunkLoadError(
      new TypeError('Failed to fetch dynamically imported module: file:///app.asar/dist/assets/GameLinkagePanel-f_bL9pMb.js')
    ),
    true
  );
  assert.equal(isChunkLoadError(new SyntaxError('Invalid or unexpected token')), true);
  assert.equal(isChunkLoadError(new Error('Loading chunk 42 failed')), true);
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true);
  const namedChunkErr = new Error('module unavailable');
  namedChunkErr.name = 'ChunkLoadError';
  assert.equal(isChunkLoadError(namedChunkErr), true);

  assert.equal(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'x')")), false);
  assert.equal(isChunkLoadError(new RangeError('Maximum call stack size exceeded')), false);
  assert.equal(isChunkLoadError(null), false);
});

test('retryImport recovers after one transient failure and rejects after retries are exhausted', async () => {
  let attempts = 0;
  const result = await retryImport(
    async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError('Failed to fetch dynamically imported module');
      }
      return { default: 'ok-module' };
    },
    { retries: 1, delayMs: 5 }
  );
  assert.equal(attempts, 2);
  assert.deepEqual(result, { default: 'ok-module' });

  let failAttempts = 0;
  await assert.rejects(
    retryImport(
      async () => {
        failAttempts += 1;
        throw new SyntaxError('Invalid or unexpected token');
      },
      { retries: 1, delayMs: 5 }
    ),
    /Invalid or unexpected token/
  );
  assert.equal(failAttempts, 2);
});

test('ErrorBoundary, App, RgbSyncWorkspace, and repack enforce fault isolation and atomic repack', () => {
  const errorBoundarySrc = fs.readFileSync(path.join(sourceRoot, 'src/components/ErrorBoundary.jsx'), 'utf8');
  assert.match(errorBoundarySrc, /componentDidUpdate\s*\(prevProps\)/);
  assert.match(errorBoundarySrc, /prevProps\.resetKey !== this\.props\.resetKey/);
  assert.match(errorBoundarySrc, /this\.props\.onError\?\./);
  assert.match(errorBoundarySrc, /variant === 'card'/);
  assert.match(errorBoundarySrc, /flex-1 min-h-0 relative z-10/);
  assert.match(errorBoundarySrc, /isChunkLoadError/);

  const appSrc = fs.readFileSync(path.join(sourceRoot, 'src/App.jsx'), 'utf8');
  assert.match(appSrc, /retryImport\(\(\) => import\('\.\/components\/RgbSyncWorkspace\.jsx'\)\)/);
  assert.match(appSrc, /<ErrorBoundary[\s\S]{0,600}resetKey=/);
  assert.match(appSrc, /<ErrorBoundary[\s\S]{0,900}onError=/);

  const rgbSrc = fs.readFileSync(path.join(sourceRoot, 'src/components/RgbSyncWorkspace.jsx'), 'utf8');
  assert.match(rgbSrc, /const \[gameLinkPanelRetryKey, setGameLinkPanelRetryKey\] = useState\(0\);/);
  assert.match(
    rgbSrc,
    /useMemo\(\s*\(\) => React\.lazy\(\(\) => retryImport\(\(\) => import\('\.\/GameLinkagePanel\.jsx'\)\)\),\s*\[gameLinkPanelRetryKey\]\s*\)/
  );
  assert.match(rgbSrc, /<ErrorBoundary[\s\S]{0,200}variant="card"[\s\S]{0,1200}<LazyGameLinkagePanel/);

  const repackSrc = fs.readFileSync(path.join(sourceRoot, 'repack.js'), 'utf8');
  assert.match(repackSrc, /detectRunningHubProcesses/);
  assert.match(repackSrc, /atomicReplaceFile/);
  assert.match(repackSrc, /app\.asar\.staging\./);
  assert.match(repackSrc, /EBUSY/);
});

test('all touched files contain zero emojis and zero closed-source competitor names', () => {
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const competitorTerms = [['lu', 'mo'].join(''), ['lu', 'mofx'].join(''), ['echo', 'rgb'].join('')];
  const competitorRe = new RegExp(`\\b(${competitorTerms.join('|')})\\b`, 'i');
  const files = [
    'src/utils/lazyRetry.js',
    'src/components/ErrorBoundary.jsx',
    'src/components/RgbSyncWorkspace.jsx',
    'repack.js',
    'tests/errorBoundaryAndGameLinkageResilience.test.mjs',
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(sourceRoot, rel), 'utf8');
    assert.equal(emojiRe.test(content), false, `Found emoji in ${rel}`);
    assert.equal(competitorRe.test(content), false, `Found competitor reference in ${rel}`);
  }
  // Also ensure App.jsx contains zero closed-source competitor references
  const appContent = fs.readFileSync(path.join(sourceRoot, 'src/App.jsx'), 'utf8');
  assert.equal(competitorRe.test(appContent), false, 'Found competitor reference in src/App.jsx');
});
