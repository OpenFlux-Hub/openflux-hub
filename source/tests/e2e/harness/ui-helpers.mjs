import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './client.mjs';

// Valid 1x1 blue PNG (68 bytes)
export const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCC';

export const CUSTOM_HW_AE64 = {
  id: 'ae64_custom_hw',
  vendorId: 0x1ca6,
  productId: 0x1c24, // DB preset is ES68 Dawn, so hardware name priority (R3/F6) is directly testable!
  productName: 'Custom AE64-MAX Lab Edition',
  sn: '123456789123',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export const SECOND_ES68_DEVICE = {
  id: 'es68_second_kb',
  vendorId: 0x1ca6,
  productId: 0x1c25,
  productName: 'ES68 Pro Lab',
  sn: '987654321987',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export const EXCLUDED_CAFE_DEVICE = {
  id: 'excluded_cafe',
  vendorId: 0xcafe,
  productId: 0x0001,
  productName: 'Excluded CAFE Keyboard',
  sn: '111122223333',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export const GENERIC_MOUSE_DEVICE = {
  id: 'generic_mouse',
  vendorId: 0x046d,
  productId: 0xc077,
  productName: 'Generic USB Mouse',
  sn: '444455556666',
  collections: [{ usagePage: 0x01, usage: 0x02 }],
};

export const ZERO_SN_DEVICE = {
  id: 'zero_sn_kb',
  vendorId: 0x1ca6,
  productId: 0x300e,
  productName: 'Broken Zero-SN Keyboard',
  sn: '000000000000',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export const EMPTY_SN_DEVICE = {
  id: 'empty_sn_kb',
  vendorId: 0x1ca6,
  productId: 0x3010,
  productName: 'Empty-SN Keyboard',
  sn: '',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export const UNOPENABLE_DEVICE = {
  id: 'unopenable_kb',
  vendorId: 0x1ca6,
  productId: 0x300f,
  productName: 'Locked Interface Keyboard',
  sn: '555566667777',
  failOpen: true,
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export function findSdkDocPath() {
  const candidates = [
    path.join(REPO_ROOT, 'docs', 'theme-sdk', 'THEME_SDK_SPEC.md'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

export function findStarterThemePath() {
  const candidates = [
    path.join(REPO_ROOT, 'source', 'src', 'theme', 'templates', 'starter-theme.af-theme.json'),
    path.join(REPO_ROOT, 'docs', 'theme-sdk', 'starter-theme.af-theme.json'),
    path.join(REPO_ROOT, 'docs', 'theme-sdk', 'examples', 'starter-theme.af-theme.json'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

export async function waitConnectedHomeReady(
  client,
  expectedNameRegex = /AE64|ES68|Lab|进入驱动|Open Driver|Enter Driver|設定画面へ|マイデバイス|My Devices|我的设备/i
) {
  await client.waitForText(expectedNameRegex, {
    timeoutMs: 8000,
    message: `Expected Home view to show device matching ${expectedNameRegex}`,
  });
}

export async function enterDeviceView(client) {
  const inDeviceAlready = await client.eval(() => !!document.querySelector('aside.sidebar button.nav-item'));
  if (inDeviceAlready) return;
  await client.waitForText(/进入驱动|Open Driver|Enter Driver|設定画面へ|ドライバー/i, { timeoutMs: 8000 });
  await client.clickText(/进入驱动|Open Driver|Enter Driver|設定画面へ|ドライバー/i, { selector: 'button' });
  await client.waitFor(
    async () => await client.eval(() => !!document.querySelector('aside.sidebar button.nav-item')),
    { timeoutMs: 6000, message: 'Timed out entering Device View' }
  );
}

export async function switchDeviceTab(client, tabId) {
  await enterDeviceView(client);
  await client.clickSelector(`button.nav-item[data-tab="${tabId}"]`);
  await new Promise((r) => setTimeout(r, 150));
}

export async function switchTriggerSubTab(client, subtabId) {
  await switchDeviceTab(client, 'trigger');
  await client.clickSelector(`button[data-subtab="${subtabId}"]`);
  await new Promise((r) => setTimeout(r, 150));
}

export async function toggleLightDarkTheme(client) {
  const clicked = await client.eval(() => {
    const byTestId = document.querySelector('[data-testid="theme-toggle-btn"]');
    if (byTestId) {
      byTestId.click();
      return true;
    }
    const includeRe = /切换深浅色|深浅色|Toggle\s*(?:Dark\s*\/\s*Light|Light\s*\/\s*Dark)|Dark\s*\/\s*Light|Light\s*\/\s*Dark|ダーク\s*\/\s*ライト|ライト\s*\/\s*ダーク|テーマ切替|主题|Theme|テーマ|Light|Dark/i;
    const excludeRe = /外观|壁纸|主题管理|Theme\s*(?:Manager|Studio|Hub)|Appearance|Wallpaper|HUB\s*外观|外観|壁紙/i;
    const btn = Array.from(document.querySelectorAll('header button')).find((b) => {
      const tid = b.getAttribute('data-testid') || '';
      if (tid === 'appearance-hub-btn' || tid === 'theme-manager-btn') return false;
      const t = (b.getAttribute('title') || '') + ' ' + (b.getAttribute('aria-label') || '');
      return includeRe.test(t) && !excludeRe.test(t);
    });
    if (!btn) return false;
    btn.click();
    return true;
  });
  assert.ok(clicked, 'Topbar Light/Dark theme toggle button must exist');
}

export async function openAppearanceHubOrFail(client, subTabPattern = null) {
  // Close any unrelated modal (e.g. GlobalSettingsModal) before opening/targeting AppearanceHubModal
  const hasNonAppearanceModal = await client.eval(() => {
    const modals = Array.from(document.querySelectorAll('.fixed.inset-0, [role="dialog"]')).filter((m) => {
      const cs = getComputedStyle(m);
      return cs.display !== 'none' && cs.visibility !== 'hidden';
    });
    if (modals.length === 0) return false;
    const hasAppearance = modals.some((m) =>
      m.matches('[data-testid="appearance-hub-modal"]') ||
      (m.getAttribute('role') === 'dialog' && m.querySelector('aside') && m.querySelector('main') &&
        /壁纸|Wallpaper|壁紙|HUB\s*外观|Appearance|组件|Component/i.test(m.innerText || ''))
    );
    return !hasAppearance;
  });
  if (hasNonAppearanceModal) {
    await client.closeModalIfOpen();
  }

  let opened = false;
  try {
    opened = await client.openAppearanceHub();
  } catch (err) {
    assert.fail(err.message);
  }
  assert.ok(opened, 'Appearance / Theme / Wallpaper Hub must open');
  if (subTabPattern) {
    const switched = await client.eval(
      (src, flg) => {
        const re = new RegExp(src, flg);
        const byTestId = document.querySelector('[data-testid="appearance-hub-modal"]');
        const dialogs = Array.from(document.querySelectorAll('[role="dialog"], .af-modal-backdrop')).filter((m) => {
          const cs = getComputedStyle(m);
          return cs.display !== 'none' && cs.visibility !== 'hidden' && m.querySelector('aside') && m.querySelector('main') &&
            /壁纸|Wallpaper|壁紙|HUB\s*外观|Appearance|组件|Component/i.test(m.innerText || '');
        });
        const modal = byTestId || dialogs[dialogs.length - 1];
        if (!modal) return false;
        const btns = Array.from(modal.querySelectorAll('aside button, button, [role="tab"]'));
        const hit = btns.find((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && re.test((b.innerText || '').trim());
        });
        if (!hit) return false;
        hit.click();
        return true;
      },
      subTabPattern.source,
      subTabPattern.flags.replace('g', '')
    );
    assert.ok(switched, `Appearance Hub subtab matching ${subTabPattern} must exist`);
    await new Promise((r) => setTimeout(r, 150));
  }
}

export async function setPerformanceModeViaUI(client, mode) {
  assert.ok(mode === 'high' || mode === 'concise', 'mode must be high or concise');
  await openAppearanceHubOrFail(client, /HUB\s*外观|外观|Appearance/i);

  const labelPattern =
    mode === 'concise'
      ? /简洁模式|简洁|Concise|Simple|Lite|省電|シンプル/i
      : /高性能模式|高性能|High Performance|High/i;

  const pickInModal = async () =>
    await client.eval(
      (targetMode, src, flg) => {
        const byTestId =
          document.querySelector(`[data-testid="perf-mode-${targetMode}"]`) ||
          document.querySelector(`[data-performance-mode-option="${targetMode}"]`);
        if (byTestId) {
          byTestId.click();
          return true;
        }
        const re = new RegExp(src, flg);
        const modals = Array.from(document.querySelectorAll('.fixed.inset-0, [role="dialog"]'));
        const root = modals[modals.length - 1] || document.body;
        const btns = Array.from(root.querySelectorAll('button, [role="tab"], [role="radio"], label'));
        const hit = btns.find((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && re.test((el.innerText || '').trim());
        });
        if (hit) {
          hit.click();
          return true;
        }
        const sel = root.querySelector('select[data-testid*="perf"], select[aria-label*="性能"], select[aria-label*="Performance"]');
        if (sel) {
          sel.value = targetMode;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
        return false;
      },
      mode,
      labelPattern.source,
      labelPattern.flags.replace('g', '')
    );

  const switched = await pickInModal();
  assert.ok(switched, `Performance Mode control for "${mode}" must exist in Appearance Hub`);
  await new Promise((r) => setTimeout(r, 150));
}

export async function switchLanguageViaUI(client, targetLocale) {
  const labelMap = {
    'zh-CN': /简体中文/,
    'en-US': /English/,
    'ja-JP': /日本語/,
  };
  await client.openGlobalSettings('general');
  // Click CustomSelect showing current language inside Global Settings modal
  const openedDropdown = await client.eval(() => {
    const modals = Array.from(document.querySelectorAll('.fixed.inset-0, [role="dialog"]'));
    const modal = modals[modals.length - 1] || document;
    const btns = Array.from(modal.querySelectorAll('main button'));
    const langBtn = btns.find((b) => /^(简体中文|English(\s*\(US\))?|日本語)$/i.test((b.innerText || '').trim()));
    if (!langBtn) return false;
    langBtn.click();
    return true;
  });
  assert.ok(openedDropdown, 'Language dropdown must exist in Global Settings -> General');
  await new Promise((r) => setTimeout(r, 120));

  const rx = labelMap[targetLocale];
  const picked = await client.eval((src, flg) => {
    const re = new RegExp(src, flg);
    const modals = Array.from(document.querySelectorAll('.fixed.inset-0, [role="dialog"]'));
    const modal = modals[modals.length - 1] || document;
    // Target actual dropdown option buttons/options inside portal or modal floating menu
    const items = Array.from(
      document.querySelectorAll('[role="listbox"] button, [role="listbox"] [role="option"]')
    );
    const modalItems = items.length > 0
      ? items
      : Array.from(modal.querySelectorAll('main div.z-50 button, main [role="option"]'));
    const fallbackItems = modalItems.length > 0 ? modalItems : Array.from(modal.querySelectorAll('main button'));
    const matches = fallbackItems.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const txt = (el.innerText || '').trim();
      return re.test(txt) && txt.length < 40;
    });
    const match = matches[matches.length - 1];
    if (!match) return false;
    match.click();
    return true;
  }, rx.source, rx.flags.replace('g', ''));
  assert.ok(picked, `Language option for ${targetLocale} must be selectable`);
  await new Promise((r) => setTimeout(r, 180));
}

export async function customizeAppearancePaletteAndFont(client, { hexColor = '#e11d48', fontPattern = /Smiley|得意黑|PangMen|庞门|JetBrains/i } = {}) {
  return await client.eval(
    async (hex, fontSrc, fontFlg) => {
      let didColor = false;
      let didFont = false;

      // Strategy 1: Native color input
      const colorInput = document.querySelector('input[type="color"]');
      if (colorInput) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(colorInput, hex);
        colorInput.dispatchEvent(new Event('input', { bubbles: true }));
        colorInput.dispatchEvent(new Event('change', { bubbles: true }));
        didColor = true;
      } else {
        // Strategy 2: AppearanceHubModal custom hex input + "应用色值" button
        const hexInput = Array.from(document.querySelectorAll('input[type="text"], input:not([type])')).find((inp) =>
          /强调色|Hex|Color|#/i.test(inp.getAttribute('placeholder') || '')
        );
        const applyBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          /应用色值|Apply Color|Apply/i.test((b.innerText || '').trim())
        );
        if (hexInput && applyBtn) {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(hexInput, hex);
          hexInput.dispatchEvent(new Event('input', { bubbles: true }));
          hexInput.dispatchEvent(new Event('change', { bubbles: true }));
          await new Promise((r) => setTimeout(r, 40));
          applyBtn.click();
          didColor = true;
        } else {
          // Strategy 3: Swatch button
          const swatch = Array.from(document.querySelectorAll('button[title]')).find((b) =>
            /珊瑚|玫瑰|琥珀|极光|翠|Rose|Coral|Amber|Cyan/i.test(b.getAttribute('title') || '')
          );
          if (swatch) {
            swatch.click();
            didColor = true;
          }
        }
      }

      // Font Strategy 1: Native <select>
      const fontRe = new RegExp(fontSrc, fontFlg);
      const nativeSelect = Array.from(document.querySelectorAll('select')).find((s) =>
        Array.from(s.options).some((o) => fontRe.test(o.text + o.value))
      );
      if (nativeSelect) {
        const opt = Array.from(nativeSelect.options).find((o) => fontRe.test(o.text + o.value)) || nativeSelect.options[1];
        if (opt) {
          nativeSelect.value = opt.value;
          nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
          didFont = true;
        }
      } else {
        // Font Strategy 2: Custom Select [aria-haspopup="listbox"]
        const triggers = Array.from(document.querySelectorAll('button[aria-haspopup="listbox"]')).filter((b) =>
          /思源|Noto|Smiley|得意黑|庞门|JetBrains|系统默认|System/i.test((b.innerText || '').trim())
        );
        if (triggers.length > 0) {
          triggers[0].click();
          await new Promise((r) => setTimeout(r, 80));
          const options = Array.from(document.querySelectorAll('[role="option"]'));
          const opt = options.find((o) => fontRe.test(o.innerText || '')) || options[1];
          if (opt) {
            opt.click();
            didFont = true;
          }
        }
      }
      return { didColor, didFont };
    },
    hexColor,
    fontPattern.source,
    fontPattern.flags.replace('g', '')
  );
}

export async function customizeAppearanceStyle(client) {
  return await client.eval(async () => {
    const modal =
      document.querySelector('[data-testid="appearance-hub-modal"] main') ||
      Array.from(document.querySelectorAll('[role="dialog"] main, .fixed.inset-0 main')).pop() ||
      document;
    const triggers = Array.from(modal.querySelectorAll('button[aria-haspopup="listbox"]'));
    let didStyle = false;
    let didRadius = false;

    const styleTrig = triggers.find((b) => /Apple Glass|Solid Clean|Compact Pro/i.test((b.innerText || '').trim()));
    if (styleTrig) {
      const prev = (styleTrig.innerText || '').trim();
      styleTrig.click();
      await new Promise((r) => setTimeout(r, 60));
      const opts = Array.from(document.querySelectorAll('[role="option"]'));
      const alt = opts.find((o) => /Solid Clean|Compact Pro/i.test((o.innerText || '').trim()) && (o.innerText || '').trim() !== prev);
      if (alt) {
        alt.click();
        didStyle = true;
        await new Promise((r) => setTimeout(r, 60));
      }
    }

    const radiusTrig = triggers.find((b) => /Apple 标准圆角|Sharp|Pill/i.test((b.innerText || '').trim()));
    if (radiusTrig) {
      const prev = (radiusTrig.innerText || '').trim();
      radiusTrig.click();
      await new Promise((r) => setTimeout(r, 60));
      const opts = Array.from(document.querySelectorAll('[role="option"]'));
      const alt = opts.find((o) => /Sharp|Pill/i.test((o.innerText || '').trim()) && (o.innerText || '').trim() !== prev);
      if (alt) {
        alt.click();
        didRadius = true;
      }
    }
    return { didStyle, didRadius };
  });
}

export async function customizeComponentPreset(client) {
  return await client.eval(async () => {
    const optionPattern = /药丸|胶囊|Pill|Soft|Outline|Sharp|Flat|Mechanical|Left Bar|左|紧凑|Compact|Outlined/i;
    const modal =
      document.querySelector('[data-testid="appearance-hub-modal"]') ||
      Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).pop() ||
      document;
    // Try custom Select dropdowns first (scoped to open modal)
    const triggers = Array.from(modal.querySelectorAll('button[aria-haspopup="listbox"]'));
    for (const trig of triggers) {
      const prevText = (trig.innerText || '').trim();
      trig.click();
      await new Promise((r) => setTimeout(r, 60));
      const options = Array.from(document.querySelectorAll('[role="option"]'));
      const alt = options.find((o) => {
        const txt = (o.innerText || '').trim();
        return txt && txt !== prevText && optionPattern.test(txt);
      }) || options.find((o) => (o.innerText || '').trim() !== prevText);
      if (alt) {
        alt.click();
        return true;
      }
    }
    // Fallback: direct buttons
    const direct = Array.from(modal.querySelectorAll('[data-comp-preset], [data-testid^="comp-"], button')).find((b) =>
      optionPattern.test((b.innerText || '').trim())
    );
    if (direct) {
      direct.click();
      return true;
    }
    return false;
  });
}

export async function importThemeViaUI(client, jsonText, fileName = 'theme.af-theme.json') {
  const hasFileInput = await client.eval(
    () => !!document.querySelector('input[type="file"][accept*="json"], input[type="file"][accept*="af-theme"]')
  );
  if (hasFileInput) {
    await client.setFileInput('input[type="file"][accept*="json"], input[type="file"][accept*="af-theme"]', {
      name: fileName,
      mimeType: 'application/json',
      contentText: jsonText,
    });
  } else {
    await client.setInput('textarea', jsonText);
    await client.clickText(/导入|Import|应用|Apply/i, { selector: 'button' });
  }
  await new Promise((r) => setTimeout(r, 200));
}

export async function exportThemeViaUI(client) {
  return await client.eval(async () => {
    window.__e2eExportedBlobText = null;
    const origCreateObjUrl = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
      if (blob instanceof Blob) {
        blob.text().then((t) => {
          window.__e2eExportedBlobText = t;
        });
      }
      return origCreateObjUrl.call(URL, blob);
    };
    const exportBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      /导出|Export/i.test((b.innerText || '').trim())
    );
    if (!exportBtn) {
      URL.createObjectURL = origCreateObjUrl;
      return null;
    }
    exportBtn.click();
    await new Promise((r) => setTimeout(r, 150));
    const captured = window.__e2eExportedBlobText || document.querySelector('textarea')?.value || null;
    URL.createObjectURL = origCreateObjUrl;
    return captured;
  });
}

export async function seedUnverifiedAxisAndOpenSwitches(client, axisObj) {
  // 1. Open Trigger -> Switch once so axisService populates SPARKLINK_FULL_AXES_DATABASE_CACHE_V2 (v:5, >=250 axes)
  await switchTriggerSubTab(client, 'switch');
  await new Promise((r) => setTimeout(r, 200));

  // 2. Inject unverified axis into the populated cache preserving `v` and >= 250 count
  const injected = await client.eval((ax) => {
    const key = 'SPARKLINK_FULL_AXES_DATABASE_CACHE_V2';
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : { v: 5, axes: [] };
    const axes = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.axes) ? parsed.axes : []);
    const filtered = axes.filter((a) => a && a.name !== ax.name);
    filtered.unshift(ax);
    const payload = Array.isArray(parsed) ? filtered : { ...parsed, v: parsed.v || 5, axes: filtered };
    localStorage.setItem(key, JSON.stringify(payload));
    return filtered.length;
  }, axisObj);
  assert.ok(injected >= 1, 'Expected unverified axis injected into axis cache');

  // 3. Reload so axisService reads the updated cache, then navigate to Switch tab & unlock full library
  await client.reload();
  await waitConnectedHomeReady(client);
  await switchTriggerSubTab(client, 'switch');

  const hasUnlockBtn = await client.hasText(/浏览软件全轴体库|Browse Full/i);
  if (hasUnlockBtn) {
    await client.clickText(/浏览软件全轴体库|Browse Full/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 120));
    const hasConfirm = await client.hasText(/已知晓风险|解锁全库|解锁浏览|确认解锁|Unlock/i);
    if (hasConfirm) {
      await client.clickText(/已知晓风险|解锁全库|解锁浏览|确认解锁|Unlock/i, { selector: 'button' });
      await new Promise((r) => setTimeout(r, 150));
    }
  }
}

export async function collectVisibleChromeStrings(client) {
  return await client.eval(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const hits = [];
    let node;
    while ((node = walker.nextNode())) {
      const val = (node.nodeValue || '').trim();
      if (!val) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const cs = getComputedStyle(parent);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      hits.push(val);
    }
    return hits.join('\n');
  });
}

export function assertNoHarnessErrors(telemetry, label = 'session') {
  assert.equal(telemetry.renderProcessGone, false, `${label}: render process must not crash`);
  assert.deepEqual(telemetry.pageErrors, [], `${label}: expected zero uncaught page errors`);
  assert.deepEqual(telemetry.consoleErrors, [], `${label}: expected zero console errors`);
}
