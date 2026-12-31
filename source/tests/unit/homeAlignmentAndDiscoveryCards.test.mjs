import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '../..');

test('DeviceHomeView enforces one unified max-w-[1440px] mx-auto rail across header, discovery, cards, and footer', () => {
  const homeSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/DeviceHomeView.jsx'), 'utf8');
  const bannerSrc = fs.readFileSync(path.join(SOURCE_ROOT, 'src/components/ExtensionDiscoveryBanner.jsx'), 'utf8');

  // Unified master rail appears in header, body, and footer (3 bands)
  const railMatches = homeSrc.match(/max-w-\[1440px\] mx-auto/g) || [];
  assert.ok(railMatches.length >= 3, `expected >= 3 unified max-w-[1440px] mx-auto rails, got ${railMatches.length}`);

  // No mismatched max-w-6xl or max-w-5xl left-aligned drift
  assert.equal(homeSrc.includes('max-w-6xl'), false, 'DeviceHomeView must not use mismatched max-w-6xl');
  assert.equal(homeSrc.includes('max-w-5xl'), false, 'DeviceHomeView must not use mismatched max-w-5xl');

  // Dynamic card deck mode for real/empty home, full-width banner mode for mock preview
  assert.ok(homeSrc.includes("variant={demoMockEnabled ? 'banner' : 'cards'}"), 'DeviceHomeView must switch discovery between cards and banner cleanly');
  assert.ok(bannerSrc.includes("variant === 'cards'"), 'ExtensionDiscoveryBanner must support horizontal scrollable cards variant');
  assert.ok(bannerSrc.includes('data-testid="extension-discovery-cards"'), 'ExtensionDiscoveryBanner cards variant must expose testid');
});
