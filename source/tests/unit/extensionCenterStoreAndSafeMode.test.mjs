import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import {
  resolveInitialSafeMode,
  resolveInitialEmptyShellMode,
  EMPTY_SHELL_STORAGE_KEY,
} from '../../src/shell/emptyShellState.js';
import {
  SDK_ACCESS_MODES,
  SDK_ARCHITECTURE_PRINCIPLES,
  SDK_VERIFY_COMMAND,
  SDK_VERIFY_GATES,
  SDK_MANIFEST_TEMPLATE,
  SDK_AI_PROMPTS,
} from '../../src/constants/extensionSdkDocs.js';
import { validateLocalExtensionManifest } from '../../src/constants/extensionRegistrySeed.js';

const require = createRequire(import.meta.url);
const {
  shouldStartInSafeMode,
  buildSafeModeRelaunchArgs,
} = require('../../electron/notificationPolicy.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS_PATH = path.resolve(__dirname, '../../src/constants/extensionSdkDocs.js');
const VIEW_PATH = path.resolve(__dirname, '../../src/components/ExtensionCenterView.jsx');
const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('shouldStartInSafeMode and buildSafeModeRelaunchArgs handle CLI args safely', () => {
  assert.equal(shouldStartInSafeMode(['app.exe']), false);
  assert.equal(shouldStartInSafeMode(['app.exe', '--autostart']), false);
  assert.equal(shouldStartInSafeMode(['app.exe', '--safe-mode']), true);
  assert.equal(shouldStartInSafeMode(['app.exe', '  --SAFE-MODE  ']), true);

  const enterArgs = buildSafeModeRelaunchArgs(
    ['app.exe', '--autostart', '--minimize-to-tray', '--hidden', '--foo=bar'],
    true
  );
  assert.deepEqual(enterArgs, ['--foo=bar', '--safe-mode']);

  const exitArgs = buildSafeModeRelaunchArgs(
    ['app.exe', '--safe-mode', '--hidden', '--foo=bar'],
    false
  );
  assert.deepEqual(exitArgs, ['--foo=bar']);
});

test('resolveInitialSafeMode overrides persisted empty-shell storage without mutation', () => {
  const storage = {
    getItem(k) {
      return k === EMPTY_SHELL_STORAGE_KEY ? '0' : null;
    },
  };

  assert.equal(resolveInitialSafeMode({ search: '' }), false);
  assert.equal(resolveInitialSafeMode({ search: '?safe_mode=1' }), true);
  assert.equal(resolveInitialSafeMode({ search: '?safe_mode=true' }), true);
  assert.equal(resolveInitialSafeMode({ search: '?safe_mode=0' }), false);

  assert.equal(resolveInitialEmptyShellMode({ search: '?safe_mode=1', storage }), true);
  assert.equal(
    resolveInitialEmptyShellMode({ search: '?safe_mode=1&empty_shell=0', storage }),
    true
  );
  assert.equal(resolveInitialEmptyShellMode({ search: '', storage }), false);
});

test('extensionSdkDocs exposes valid modes, 6 verify gates, parseable manifest template, and zero emoji', () => {
  assert.deepEqual(
    SDK_ACCESS_MODES.map((m) => m.id),
    ['capability-only', 'standalone-driver', 'full-driver']
  );
  assert.ok(SDK_ARCHITECTURE_PRINCIPLES.length >= 4);
  assert.equal(SDK_VERIFY_GATES.length, 6);
  assert.ok(SDK_VERIFY_COMMAND.includes('verify-ext.mjs'));
  assert.ok(SDK_AI_PROMPTS.length >= 4);

  const parsedTemplate = JSON.parse(SDK_MANIFEST_TEMPLATE);
  const validation = validateLocalExtensionManifest(parsedTemplate);
  assert.equal(validation.valid, true, `Template errors: ${validation.errors.join('; ')}`);

  for (const [label, content] of [
    ['extensionSdkDocs.js', fs.readFileSync(DOCS_PATH, 'utf8')],
    ['ExtensionCenterView.jsx', fs.readFileSync(VIEW_PATH, 'utf8')],
  ]) {
    assert.equal(EMOJI_RE.test(content), false, `${label} must have zero emojis`);
    assert.doesNotMatch(content, /\b(?:alert|confirm|prompt)\s*\(/);
  }

  const viewText = fs.readFileSync(VIEW_PATH, 'utf8');
  assert.ok(viewText.includes('xl:grid-cols-3'));
  assert.ok(viewText.includes('ext-overview-strip'));
  assert.ok(viewText.includes('ext-sdk-docs-view'));
  assert.ok(viewText.includes('ext-safe-mode-banner'));
  assert.ok(viewText.includes('ext-safe-mode-btn'));
  assert.doesNotMatch(viewText, /#(?:fff|ffffff|000|000000)\b/i);
});
