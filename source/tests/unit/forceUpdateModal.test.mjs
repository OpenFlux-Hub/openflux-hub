import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('ForceUpdateModal enforces non-skippable contract, blocks Escape, and isolates preview mode', () => {
  const modalSrc = fs.readFileSync(
    path.join(SOURCE_ROOT, 'src/components/ForceUpdateModal.jsx'),
    'utf8'
  );

  assert.match(modalSrc, /data-testid="force-update-modal"/);
  assert.match(modalSrc, /role="dialog"/);
  assert.match(modalSrc, /aria-modal="true"/);
  assert.match(modalSrc, /ev\.key === 'Escape'/);
  assert.match(modalSrc, /ev\.preventDefault\(\)/);
  assert.match(modalSrc, /ev\.stopPropagation\(\)/);
  assert.match(modalSrc, /if \(!isOpen \|\| isPreview\) return undefined;/);
  assert.match(modalSrc, /data-testid="force-update-start-btn"/);
  assert.match(modalSrc, /data-testid="force-update-manual-btn"/);
  assert.match(modalSrc, /data-testid="force-update-exit-preview-btn"/);
  assert.equal(/\balert\s*\(|\bconfirm\s*\(|\bprompt\s*\(|\beval\s*\(|new Function/.test(modalSrc), false);
});

test('App.jsx forwards appForceUpdate and mounts ForceUpdateModal with DevLab preview hook', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const devLabSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/DevLabModal.jsx'), 'utf8');

  assert.match(appSrc, /import ForceUpdateModal from '\.\/components\/ForceUpdateModal';/);
  assert.match(appSrc, /appForceUpdate: Boolean\(hasApp && res\.appForceUpdate\)/);
  assert.match(appSrc, /mock_force_update/);
  assert.match(appSrc, /<ForceUpdateModal/);
  assert.match(appSrc, /onPreviewForceUpdate=/);
  assert.match(devLabSrc, /data-testid="devlab-preview-force-update-btn"/);
});
