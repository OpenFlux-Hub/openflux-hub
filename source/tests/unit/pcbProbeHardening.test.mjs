import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');
const PROBE_ROOT = path.join(REPO_ROOT, 'pcb-probe');
const HAS_PCB_PROBE = fs.existsSync(path.join(PROBE_ROOT, 'core-src/probe-core.js'));

test('filterKeyboardProbeDevices keeps 0xFFB0 magnetic keyboards and blocks composite mice, headsets, and non-0xFFB0 devices', { skip: !HAS_PCB_PROBE ? 'pcb-probe not included in public repo' : false }, async () => {
  const { filterKeyboardProbeDevices } = await import('../../../pcb-probe/core-src/probe-core.js');

  const rawHidInterfaces = [
    // 1. Real 0xFFB0 magnetic keyboard (Su66 Max) - composite USB with boot keyboard + virtual macro mouse (MI_01&COL04) + 0xFFB0
    {
      vendorId: 0x1ca6,
      productId: 0x3009,
      productName: 'Su66 Max',
      collections: [
        { usagePage: 0x0001, usage: 0x0006 },
        { usagePage: 0x0001, usage: 0x0002 }, // Virtual macro-mouse collection exposed by real SparkLink keyboards
      ],
    },
    {
      vendorId: 0x1ca6,
      productId: 0x3009,
      productName: 'Su66 Max',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
    // 1b. Real 0xFFB0 magnetic keyboard with "Dynamic" in name (must NOT be falsely blocked by \bmic\b)
    {
      vendorId: 0x1ca6,
      productId: 0x300d,
      productName: 'AE64-MAX Dynamic',
      collections: [{ usagePage: 0x0001, usage: 0x0006 }],
    },
    {
      vendorId: 0x1ca6,
      productId: 0x300d,
      productName: 'AE64-MAX Dynamic',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
    // 1c. VGN Dragonfly mouse (VID 0x391D) must stay blocked even if reporting 0xFFB0
    {
      vendorId: 0x391d,
      productId: 0x2002,
      productName: 'Dragonfly F1 Pro',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
    // 2. Composite gaming mouse (Falcon 3 Extreme+): MI_00 pointer + MI_01 vendor 0xFF00
    {
      vendorId: 0x391d,
      productId: 0x1a29,
      productName: 'Falcon 3 Extreme+',
      collections: [{ usagePage: 0x0001, usage: 0x0002 }],
    },
    {
      vendorId: 0x391d,
      productId: 0x1a29,
      productName: 'Falcon 3 Extreme+',
      collections: [{ usagePage: 0xff00, usage: 0x01 }],
    },
    // 3. Unknown composite gaming mouse exposing both pointer AND 0xFFB0 (must still be blocked!)
    {
      vendorId: 0x2222,
      productId: 0x3333,
      productName: 'Pro Gaming Device',
      collections: [{ usagePage: 0x0001, usage: 0x0002 }],
    },
    {
      vendorId: 0x2222,
      productId: 0x3333,
      productName: 'Pro Gaming Device',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
    // 4. Wireless headset (iKF-影刺 Pro)
    {
      vendorId: 0x38b1,
      productId: 0x3418,
      productName: 'iKF-影刺 Pro',
      collections: [{ usagePage: 0xff00, usage: 0x01 }],
    },
    // 5. Random non-0xFFB0 vendor device (0x37D7:0x1001)
    {
      vendorId: 0x37d7,
      productId: 0x1001,
      productName: '',
      collections: [{ usagePage: 0xff10, usage: 0x01 }],
    },
    // 6. Standard non-0xFFB0 keyboard (Fuzzy 63 V2)
    {
      vendorId: 0x373b,
      productId: 0x12a6,
      productName: 'Fuzzy 63 V2',
      collections: [{ usagePage: 0x0001, usage: 0x0006 }],
    },
    // 7. Catalog mouse device (0x195D:0x1038 driver='mouse') even with 0xFFB0
    {
      vendorId: 0x195d,
      productId: 0x1038,
      productName: 'NearLink Device',
      collections: [{ usagePage: 0xffb0, usage: 0x01 }],
    },
  ];

  const result = filterKeyboardProbeDevices(rawHidInterfaces);
  assert.equal(result.length, 2, `Expected Su66 Max and AE64-MAX Dynamic, got: ${result.map((d) => d.resolvedName).join(', ')}`);
  const su66 = result.find((d) => d.vendorId === 0x1ca6 && d.productId === 0x3009);
  const ae64 = result.find((d) => d.vendorId === 0x1ca6 && d.productId === 0x300d);
  assert.ok(su66, 'Composite magnetic keyboard Su66 Max (with virtual macro-mouse HID interface) must be detected');
  assert.equal(su66.resolvedName, 'Su66 Max');
  assert.equal(su66.hasSparklinkVendor, true);
  assert.ok(ae64, 'Real 0xFFB0 keyboard with "Dynamic" in name must not be falsely blocked by mic pattern');
});

test('pcb-probe UI, main.js, axis-probe, and package.json are fully rebranded to AstraFlux-HUB with bugs fixed', { skip: !fs.existsSync(path.join(PROBE_ROOT, '_build/app/main.js')) ? 'pcb-probe build artifacts not included in public repo' : false }, () => {
  const indexHtml = fs.readFileSync(path.join(PROBE_ROOT, 'core-src/index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(PROBE_ROOT, '_build/app/main.js'), 'utf8');
  const preloadJs = fs.readFileSync(path.join(PROBE_ROOT, '_build/app/preload.js'), 'utf8');
  const pkgJson = JSON.parse(fs.readFileSync(path.join(PROBE_ROOT, '_build/package.json'), 'utf8'));
  const buildAxisHtml = fs.readFileSync(path.join(PROBE_ROOT, '_build/app/axis-probe.html'), 'utf8');

  // Zero visible "星闪" brand mentions in probe UI, main process, axis-probe, and package metadata
  assert.equal(indexHtml.includes('星闪'), false, 'index.html must not contain visible "星闪" text');
  assert.equal(mainJs.includes('星闪'), false, 'main.js must not contain visible "星闪" text');
  assert.equal(buildAxisHtml.includes('星闪'), false, 'axis-probe.html must not contain visible "星闪" text');
  assert.equal(JSON.stringify(pkgJson).includes('星闪'), false, '_build/package.json must not contain "星闪"');

  assert.match(pkgJson.productName, /AstraFlux-HUB/);
  assert.match(pkgJson.build.portable.artifactName, /AstraFlux-HUB/);

  // Fixed bugs assertions
  assert.equal(
    buildAxisHtml.includes('./core-src/sdk/sparklink-sdk-bundle.js'),
    false,
    '_build/app/axis-probe.html must not import broken ./core-src/sdk/ path'
  );
  assert.ok(
    buildAxisHtml.includes('./sdk/sparklink-sdk-bundle.js'),
    '_build/app/axis-probe.html must import valid ./sdk/sparklink-sdk-bundle.js'
  );
  assert.match(preloadJs, /setPreferredTarget/);
  assert.match(mainJs, /set-preferred-target/);
  assert.match(indexHtml, /currentAxisProbeResult\.meta\?\.model/);
  assert.match(indexHtml, /--guide-strong:\s*#b45309/);
});
