import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { translateText } from '../../src/i18n/autoI18n.js';
import { V130_DICT, DYNAMIC_PATTERNS } from '../../src/i18n/locales/v130/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const I18N_DIR = path.resolve(__dirname, '../../src/i18n');

test('exact lookups translate v1.3.0 UI strings in en-US and ja-JP and preserve zh-CN', () => {
  assert.equal(translateText('神光同步', 'zh-CN', V130_DICT, DYNAMIC_PATTERNS), '神光同步');
  assert.equal(translateText('神光同步', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'RGB Sync');
  assert.equal(translateText('神光同步', 'ja-JP', V130_DICT, DYNAMIC_PATTERNS), 'RGB 同期');

  assert.equal(translateText('AI 与 MCP', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'AI & MCP');
  assert.equal(translateText('代码与方案贡献者', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Contributors & Maintainers');
  assert.equal(translateText('GitHub 组织代码贡献者', 'ja-JP', V130_DICT, DYNAMIC_PATTERNS), 'GitHub 組織コントリビューター');
  assert.equal(translateText('任务栏显示电量', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Show Battery in Tray');
  assert.equal(translateText('层矩阵与改键', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Keymap & Layers');
  assert.equal(translateText('GIF 实时灯效', 'ja-JP', V130_DICT, DYNAMIC_PATTERNS), 'GIF ライブライティング');
});

test('dynamic regex patterns translate interpolated labels in both languages', () => {
  assert.equal(translateText('组织同步 · 5 位', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Org Sync · 5');
  assert.equal(translateText('组织同步 · 5 位', 'ja-JP', V130_DICT, DYNAMIC_PATTERNS), '組織同期 · 5 名');
  assert.equal(translateText('已选 3/3', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Selected 3/3');
  assert.equal(translateText('画布 2', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Canvas 2');
  assert.equal(translateText('12 次提交 · 2 仓', 'en-US', V130_DICT, DYNAMIC_PATTERNS), '12 commits · 2 repos');
  assert.equal(translateText('休眠 15 分钟', 'ja-JP', V130_DICT, DYNAMIC_PATTERNS), 'スリープ 15 分');
  assert.equal(translateText('共 10 项', 'en-US', V130_DICT, DYNAMIC_PATTERNS), '10 total');
  assert.equal(
    translateText('每 2 分钟刷新 · 提醒 20%/10%', 'en-US', V130_DICT, DYNAMIC_PATTERNS),
    'Every 2m · Alert 20%/10%'
  );
  assert.equal(
    translateText('已聚合 OpenFlux-Hub 下 9 个公开仓库', 'en-US', V130_DICT, DYNAMIC_PATTERNS),
    'Aggregated across 9 public repos in OpenFlux-Hub'
  );
});

test('compound splitting, whitespace preservation, and non-CJK passthrough work cleanly', () => {
  assert.equal(translateText('  神光同步 · 已开启  ', 'en-US', V130_DICT, DYNAMIC_PATTERNS), '  RGB Sync · Enabled  ');
  assert.equal(translateText('画布图层（5/10）', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'Canvas Layers (5/10)');
  assert.equal(translateText('OpenFlux Hub v1.3.0', 'en-US', V130_DICT, DYNAMIC_PATTERNS), 'OpenFlux Hub v1.3.0');
  assert.equal(translateText('8000Hz', 'ja-JP', V130_DICT, DYNAMIC_PATTERNS), '8000Hz');
  assert.equal(translateText('', 'en-US', V130_DICT, DYNAMIC_PATTERNS), '');
});

test('en-US and ja-JP dictionaries share identical keys and contain zero emojis', () => {
  const enKeys = Object.keys(V130_DICT['en-US']).sort();
  const jaKeys = Object.keys(V130_DICT['ja-JP']).sort();
  assert.ok(enKeys.length >= 350, `expected >= 350 dictionary entries, got ${enKeys.length}`);
  assert.deepEqual(enKeys, jaKeys);

  const emojiRe = /[\u2600-\u27BF]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/;
  const filesToCheck = [
    path.join(I18N_DIR, 'autoI18n.js'),
    path.join(I18N_DIR, 'locales/v130/commonAndShell.js'),
    path.join(I18N_DIR, 'locales/v130/rgbAndGame.js'),
    path.join(I18N_DIR, 'locales/v130/settingsAndMcp.js'),
    path.join(I18N_DIR, 'locales/v130/devicesAndExt.js'),
    path.join(I18N_DIR, 'locales/v130/index.js'),
  ];
  for (const fp of filesToCheck) {
    const content = fs.readFileSync(fp, 'utf8');
    assert.equal(emojiRe.test(content), false, `unexpected emoji in ${fp}`);
  }
});
