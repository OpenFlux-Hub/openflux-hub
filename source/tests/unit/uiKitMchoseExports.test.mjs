import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_ROOT = path.resolve(__dirname, '..', '..');
const REPO_ROOT = path.resolve(SOURCE_ROOT, '..');
const UI_KIT_INDEX_PATH = path.join(SOURCE_ROOT, 'src', 'ui-kit', 'index.js');

const EMOJI_RE = /\p{Extended_Pictographic}/u;

const ORIGINAL_UI_KIT_EXPORTS = [
  'Button',
  'Card',
  'Panel',
  'Input',
  'Switch',
  'Slider',
  'Badge',
  'Modal',
  'Tabs',
  'SidebarItem',
  'Select',
  'DriverWorkspaceShell',
  'SettingGroup',
  'SettingRow',
  'ToggleSetting',
  'OptionChipGroup',
  'BatteryPill',
];

const NEW_MCHOSE_UI_KIT_EXPORTS = [
  {
    name: 'VerticalTravelSlider',
    from: '../components/VerticalTravelSlider.jsx',
    kind: 'default-as',
  },
  {
    name: 'InlineNumberBadge',
    from: '../components/InlineNumberBadge.jsx',
    kind: 'default-as',
  },
  {
    name: 'SegmentedPill',
    from: '../components/ui/SegmentedPill.jsx',
    kind: 'named',
  },
  {
    name: 'LiquidMenuPortal',
    from: '../components/LiquidMenuPortal.jsx',
    kind: 'named',
  },
  {
    name: 'LuminousMicroBadge',
    from: '../components/ui/LiquidGlass3Primitives.jsx',
    kind: 'named',
  },
  {
    name: 'HairlineDivider',
    from: '../components/ui/LiquidGlass3Primitives.jsx',
    kind: 'named',
  },
  {
    name: 'GlassEffectContainer',
    from: '../components/ui/LiquidGlass3Primitives.jsx',
    kind: 'named',
  },
  {
    name: 'GlassButton',
    from: '../components/ui/LiquidGlass3Primitives.jsx',
    kind: 'named',
  },
];

function collectExportedNames(source) {
  const names = new Set();
  const blockRe = /export\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g;
  let match;
  while ((match = blockRe.exec(source)) !== null) {
    const specifiers = match[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const fromPath = match[2];
    for (const spec of specifiers) {
      const aliasMatch = spec.match(/^(\w+)\s+as\s+(\w+)$/);
      if (aliasMatch) {
        names.add(`${aliasMatch[2]}::${aliasMatch[1]}::${fromPath}`);
      } else {
        names.add(`${spec}::${spec}::${fromPath}`);
      }
    }
  }
  return names;
}

test('ui-kit/index.js preserves all original exports and re-exports all higher-order primitives', () => {
  const src = fs.readFileSync(UI_KIT_INDEX_PATH, 'utf8');
  const entries = [...collectExportedNames(src)];
  const exportedNames = new Set(entries.map((entry) => entry.split('::')[0]));

  for (const name of ORIGINAL_UI_KIT_EXPORTS) {
    assert.ok(exportedNames.has(name), `Missing original ui-kit export: ${name}`);
  }

  for (const spec of NEW_MCHOSE_UI_KIT_EXPORTS) {
    const expectedKey =
      spec.kind === 'default-as'
        ? `${spec.name}::default::${spec.from}`
        : `${spec.name}::${spec.name}::${spec.from}`;
    assert.ok(
      entries.includes(expectedKey),
      `ui-kit/index.js must re-export ${spec.name} (${spec.kind}) from ${spec.from}`,
    );

    const targetPath = path.resolve(path.dirname(UI_KIT_INDEX_PATH), spec.from);
    assert.ok(fs.existsSync(targetPath), `Target component file does not exist: ${targetPath}`);
    const targetSrc = fs.readFileSync(targetPath, 'utf8');
    if (spec.kind === 'default-as') {
      assert.match(
        targetSrc,
        new RegExp(`export\\s+default\\s+(?:function\\s+)?${spec.name}\\b`),
        `${spec.from} should default-export ${spec.name}`,
      );
    } else {
      assert.match(
        targetSrc,
        new RegExp(`export\\s+(?:function|const|class)\\s+${spec.name}\\b`),
        `${spec.from} should named-export ${spec.name}`,
      );
    }
  }
});

test('Slider.jsx and VerticalTravelSlider.jsx remain untouched', () => {
  const protectedPaths = [
    path.join(SOURCE_ROOT, 'src', 'components', 'ui', 'Slider.jsx'),
    path.join(SOURCE_ROOT, 'src', 'components', 'VerticalTravelSlider.jsx'),
  ];
  for (const filePath of protectedPaths) {
    assert.ok(fs.existsSync(filePath), `Protected component missing: ${filePath}`);
  }

  let gitOutput = '';
  try {
    gitOutput = execFileSync(
      'git',
      ['status', '--porcelain', '--', 'source/src/components/ui/Slider.jsx', 'source/src/components/VerticalTravelSlider.jsx'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    ).trim();
  } catch {
    // Non-git environment fallback: file existence check above still holds
    return;
  }

  assert.equal(
    gitOutput,
    '',
    `Slider.jsx and VerticalTravelSlider.jsx must not be modified, got git status:\n${gitOutput}`,
  );
});

const CORE_MCHOSE_KEYS = [
  'actuationPointTitle',
  'topDeadzone',
  'bottomDeadzone',
  'rtModeTitle',
  'rtOff',
  'rtStandard',
  'rtContinuous',
  'berserkModeV3',
  'lightZoneMain',
  'lightZoneSide',
  'switchSelectorTitle',
  'hallCalibrationTitle',
  'calibModalTitle',
  'advSocd',
  'advDks',
  'advMt',
  'advTgl',
  'pollingRateTitle',
  'macroPageTitle',
  'profileCenterTitle',
  'factoryResetTitle',
];

const CORE_MOUSE_KEYS = [
  'tabDpi',
  'tabButtons',
  'tabSensor',
  'tabSettings',
  'categoryBadge',
  'dpiStagesTitle',
  'xyIndependent',
  'pollingRateTitle',
  'lodTitle',
  'debounceTitle',
  'sensorModeTitle',
  'powerAndSleep',
  'onboardProfiles',
  'deviceFirmwareInfo',
  'factoryResetTitle',
  'moldSectionTitle',
  'tabDockLighting',
];

const CORE_DOCK_KEYS = [
  'categoryBadge',
  'tabLighting',
  'tabSettings',
  'lightingModeTitle',
  'deviceInfoTitle',
  'factoryResetTitle',
  'ledZoneLabel',
];

test('zh-CN, en-US, and ja-JP locales are valid modules with complete mchose/mouse/dock keys and zero Emoji', async () => {
  const localeNames = ['zh-CN', 'en-US', 'ja-JP'];
  const loaded = {};

  for (const name of localeNames) {
    const filePath = path.join(SOURCE_ROOT, 'src', 'i18n', 'locales', `${name}.js`);
    const mod = await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`);
    const loc = mod.default;
    assert.ok(loc && typeof loc === 'object', `${name}.js must default-export an object`);

    // Existing host namespaces remain intact
    assert.ok(loc.common && typeof loc.common === 'object', `${name} missing existing common namespace`);
    assert.ok(loc.autoSwitch && typeof loc.autoSwitch === 'object', `${name} missing existing autoSwitch namespace`);
    assert.ok(loc.trigger && typeof loc.trigger === 'object', `${name} missing existing trigger namespace`);

    // Merged namespaces exist
    assert.ok(loc.mchose && typeof loc.mchose === 'object', `${name} missing mchose namespace`);
    assert.ok(loc.mouse && typeof loc.mouse === 'object', `${name} missing mouse namespace`);
    assert.ok(loc.dock && typeof loc.dock === 'object', `${name} missing dock namespace`);

    for (const key of CORE_MCHOSE_KEYS) {
      assert.equal(typeof loc.mchose[key], 'string', `${name} missing mchose.${key}`);
      assert.ok(loc.mchose[key].trim().length > 0, `${name} empty mchose.${key}`);
    }
    for (const key of CORE_MOUSE_KEYS) {
      assert.equal(typeof loc.mouse[key], 'string', `${name} missing mouse.${key}`);
      assert.ok(loc.mouse[key].trim().length > 0, `${name} empty mouse.${key}`);
    }
    for (const key of CORE_DOCK_KEYS) {
      assert.equal(typeof loc.dock[key], 'string', `${name} missing dock.${key}`);
      assert.ok(loc.dock[key].trim().length > 0, `${name} empty dock.${key}`);
    }

    // Zero Emoji in all merged mchose / mouse / dock entries
    for (const ns of ['mchose', 'mouse', 'dock']) {
      for (const [k, v] of Object.entries(loc[ns])) {
        assert.equal(typeof v, 'string', `${name}.${ns}.${k} must be a string`);
        assert.equal(
          EMOJI_RE.test(v),
          false,
          `${name}.${ns}.${k} must not contain Emoji, got: ${v}`,
        );
      }
    }

    loaded[name] = loc;
  }

  // Exact key parity across zh-CN, en-US, ja-JP for mchose, mouse, dock
  for (const ns of ['mchose', 'mouse', 'dock']) {
    const baseKeys = Object.keys(loaded['zh-CN'][ns]).sort();
    assert.ok(baseKeys.length > 0, `zh-CN.${ns} should be non-empty`);
    for (const other of ['en-US', 'ja-JP']) {
      const otherKeys = Object.keys(loaded[other][ns]).sort();
      assert.deepEqual(otherKeys, baseKeys, `${other}.${ns} keys must match zh-CN.${ns}`);
    }
  }
});
