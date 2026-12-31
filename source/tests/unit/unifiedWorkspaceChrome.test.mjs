import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('Host transparent titlebar integrates extension workspaces and suppresses duplicate DriverWorkspaceShell header', () => {
  const appSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/App.jsx'), 'utf8');
  const shellSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/ui-kit/DriverWorkspaceShell.jsx'), 'utf8');
  const uiKitSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/ui-kit/index.js'), 'utf8');

  assert.ok(appSrc.includes('isExtensionDeviceView'), 'App.jsx must handle extension device view in single transparent titlebar');
  assert.ok(appSrc.includes('host-ext-device-capsule'), 'App.jsx must render extension device capsule in host titlebar');
  assert.ok(appSrc.includes('HostWorkspaceChromeProvider integratedTopbar={true}'), 'App.jsx must wrap extension workspace in HostWorkspaceChromeProvider');

  assert.ok(shellSrc.includes('HostWorkspaceChromeContext'), 'DriverWorkspaceShell must read HostWorkspaceChromeContext');
  assert.ok(shellSrc.includes('shouldHideHeader'), 'DriverWorkspaceShell must suppress duplicate header when integrated');
  assert.ok(shellSrc.includes('isFullPassthroughLayout'), 'DriverWorkspaceShell must pass through full-layout workspaces without extra chrome');
  assert.ok(uiKitSrc.includes('HostWorkspaceChromeProvider'), 'ui-kit/index.js must export HostWorkspaceChromeProvider');
});

test('Extension keyboard lower panels fill 100% of lower split instead of double-halving to 25%', () => {
  const indexCss = fs.readFileSync(path.join(SOURCE_ROOT, 'src/index.css'), 'utf8');
  assert.ok(
    indexCss.includes('.af-page-spring-rise > :is(.panel-operation, .panel-operation-bottom'),
    'index.css must let .panel-operation-bottom fill 100% inside .af-page-spring-rise'
  );
});
