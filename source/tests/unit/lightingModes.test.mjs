import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zhCN from '../../src/i18n/locales/zh-CN.js';
import enUS from '../../src/i18n/locales/en-US.js';
import jaJP from '../../src/i18n/locales/ja-JP.js';
import { OFFICIAL_LIGHTING_ICONS } from '../../src/constants/officialLightingIcons.js';
import { computeKeyLighting } from '../../src/utils/lightingEffects.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const lightingTabSource = fs.readFileSync(
  path.resolve(__dirname, '../../src/components/LightingTab.jsx'),
  'utf8'
);

const OFFICIAL_ZH_MODES = [
  '全时恒亮',
  '随波逐流',
  '潮起潮落',
  '涟漪清漾',
  '旋转风暴',
  '幸运彩虹',
  '彩色漩涡',
  '闪耀彩虹',
  '熠熠生辉',
  '移动窗格',
  '行云流水',
  '正弦曲线',
  '斑斓镶嵌',
  '百花争艳',
  '雨落如注',
  '移形换影',
  '踏雪无痕',
  '踏雪寻梅',
  '镭射穿云',
  '水波荡漾',
];

test('all 20 official lighting modes (L1..L20) align across LightingTab, locales, icons, and preview engine', () => {
  assert.doesNotMatch(lightingTabSource, /SPARK_LIGHT_MODES\.slice\(0,\s*19\)/);
  assert.doesNotMatch(lightingTabSource, /lighting\.effects\.L7/);

  OFFICIAL_ZH_MODES.forEach((expectedZh, modeIdx) => {
    const label = `L${modeIdx + 1}`;
    assert.equal(zhCN.lighting.effects[label], expectedZh, `zh-CN ${label} mismatch`);
    assert.ok(enUS.lighting.effects[label], `en-US ${label} missing`);
    assert.ok(jaJP.lighting.effects[label], `ja-JP ${label} missing`);
    assert.ok(zhCN.lighting.effectsDesc[label], `zh-CN desc ${label} missing`);
    assert.ok(enUS.lighting.effectsDesc[label], `en-US desc ${label} missing`);
    assert.ok(jaJP.lighting.effectsDesc[label], `ja-JP desc ${label} missing`);
    assert.ok(OFFICIAL_LIGHTING_ICONS[modeIdx]?.inactiveSvg, `icon ${modeIdx} missing`);
    assert.match(lightingTabSource, new RegExp(`mode:\\s*${modeIdx},\\s*label:\\s*'${label}',\\s*name:\\s*'${expectedZh}'`));

    const rendered = computeKeyLighting({
      mode: modeIdx,
      row: 2,
      col: 7,
      tick: 1200,
      speed: 50,
      brightness: 100,
      direction: 0,
      selectStaticColor: 0,
      isOpen: true,
      isPressed: modeIdx >= 16,
      theme: 'light',
    });
    assert.ok(rendered && typeof rendered.bg === 'string', `preview mode ${modeIdx} failed`);
  });
});
