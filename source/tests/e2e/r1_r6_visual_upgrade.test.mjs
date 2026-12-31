import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  startElectronHarness,
  DEFAULT_AE64_DEVICE,
  SOURCE_DIR,
} from './harness/client.mjs';
import {
  VALID_PNG_BASE64,
  waitConnectedHomeReady,
  enterDeviceView,
  switchDeviceTab,
  switchTriggerSubTab,
  toggleLightDarkTheme,
  openAppearanceHubOrFail,
  setPerformanceModeViaUI,
  assertNoHarnessErrors,
} from './harness/ui-helpers.mjs';

const SU66_MAX_DEVICE = {
  id: 'su66_max_1ca6_3009',
  vendorId: 0x1ca6,
  productId: 0x3009,
  productName: 'Su66 Max',
  sn: '123456789123',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

function resolveOptionalScreenshotDir() {
  const raw = process.env.E2E_SCREENSHOT_DIR;
  if (!raw) return null;
  const resolved = path.resolve(raw);
  const rel = path.relative(SOURCE_DIR, resolved);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    throw new Error(`E2E_SCREENSHOT_DIR must be outside source/: ${resolved}`);
  }
  fs.mkdirSync(resolved, { recursive: true });
  return resolved;
}

const OPTIONAL_SCREENSHOT_DIR = resolveOptionalScreenshotDir();

async function waitFrames(client, settleMs = 180) {
  await client.eval(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve(true));
        });
      })
  );
  if (settleMs > 0) {
    await new Promise((r) => setTimeout(r, settleMs));
  }
}

async function maybeCapture(client, fileName) {
  if (!OPTIONAL_SCREENSHOT_DIR) return;
  await waitFrames(client, 220);
  const outPath = path.join(OPTIONAL_SCREENSHOT_DIR, fileName);
  const res = await client.screenshot(outPath);
  assert.equal(res?.ok, true, `Optional screenshot failed for ${fileName}`);
  assert.ok(Number(res?.bytes) > 10000, `Optional screenshot ${fileName} too small (${res?.bytes}B)`);
}

async function applyTestWallpaper(client) {
  await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
  await client.setFileInput('input[type="file"][accept*="image"]', {
    name: 'r1-r6-test-wallpaper.png',
    mimeType: 'image/png',
    contentBase64: VALID_PNG_BASE64,
  });
  await client.waitFor(
    async () =>
      await client.eval(
        () => document.documentElement.getAttribute('data-wallpaper-active') === 'true'
      ),
    { timeoutMs: 4000, message: 'Expected data-wallpaper-active="true" after wallpaper upload' }
  );
  await client.closeModalIfOpen();
  await waitFrames(client, 200);
}

async function setThemeMode(client, targetTheme) {
  const cur = (await client.getRootAttributes()).theme || 'light';
  if (cur !== targetTheme) {
    await toggleLightDarkTheme(client);
    await client.waitFor(
      async () => ((await client.getRootAttributes()).theme || 'light') === targetTheme,
      { timeoutMs: 3000, message: `Timed out switching theme to ${targetTheme}` }
    );
    await waitFrames(client, 360);
  }
}

async function verifyModalGlassSurface(client, label) {
  const inspection = await client.eval(() => {
    const parseAlpha = (bg) => {
      if (!bg) return 0;
      const s = String(bg).trim().toLowerCase();
      if (!s || s === 'transparent') return 0;
      const parseAlphaToken = (tok) => {
        if (tok === undefined || tok === null || tok === '') return 1;
        const t = String(tok).trim();
        if (t.endsWith('%')) {
          const n = parseFloat(t.slice(0, -1));
          return Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : 1;
        }
        const n = parseFloat(t);
        return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
      };
      const slashMatch = s.match(
        /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([^)]*\/\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?)\s*\)$/i
      );
      if (slashMatch) return parseAlphaToken(slashMatch[1]);
      const legacyAlpha = s.match(
        /^(?:rgba|hsla)\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?)\s*\)$/i
      );
      if (legacyAlpha) return parseAlphaToken(legacyAlpha[1]);
      if (/^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/i.test(s)) return 1;
      return 1;
    };

    const isBackdrop = (el) =>
      !el ||
      el.classList.contains('af-modal-backdrop') ||
      (el.classList.contains('fixed') && el.classList.contains('inset-0'));

    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 50 && r.height > 50;
    });
    if (dialogs.length === 0) return { found: false };
    const topDialog = dialogs[dialogs.length - 1];

    // Exclude .af-modal-backdrop / inset-0 overlays; pick actual modal card shell(s)
    const rawCandidates = [
      !isBackdrop(topDialog) &&
      (topDialog.classList.contains('af-modal-card') || topDialog.classList.contains('af-lg-panel'))
        ? topDialog
        : null,
      topDialog.querySelector('.af-modal-card'),
      topDialog.querySelector('.af-lg-panel'),
      ...Array.from(topDialog.children).filter((c) => c.tagName === 'DIV' && !isBackdrop(c)),
      !isBackdrop(topDialog) ? topDialog : null,
    ].filter((el) => el && !isBackdrop(el));

    const seen = new Set();
    const candidates = [];
    for (const el of rawCandidates) {
      if (seen.has(el)) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 50 && r.height > 50) {
        candidates.push(el);
      }
    }

    const details = candidates.map((el) => {
      const cs = getComputedStyle(el);
      const bf = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
      const bg = cs.backgroundColor || '';
      const alpha = parseAlpha(bg);
      return {
        cls: String(el.className || ''),
        bf,
        bg,
        alpha,
        isOpaqueSlab: alpha >= 0.99,
      };
    });

    const primaryCard = details[0] || null;

    // Inspect large inner <main> panes (e.g. AppearanceHubModal <main>, GlobalSettingsModal <main>)
    const mainPanes = Array.from(topDialog.querySelectorAll('main'))
      .filter((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 120 && r.height > 120;
      })
      .map((el) => {
        const cs = getComputedStyle(el);
        const bf = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
        const bg = cs.backgroundColor || '';
        const alpha = parseAlpha(bg);
        return {
          cls: String(el.className || ''),
          bf,
          bg,
          alpha,
          isOpaqueSlab: alpha >= 0.99,
        };
      });

    return {
      found: true,
      hasCardShell: Boolean(primaryCard),
      cardGlassOk: Boolean(
        primaryCard &&
          primaryCard.bf.includes('blur(') &&
          primaryCard.alpha > 0 &&
          primaryCard.alpha < 0.99
      ),
      hasOpaqueSlab: details.some((d) => d.isOpaqueSlab),
      hasOpaqueMainPane: mainPanes.some((m) => m.isOpaqueSlab),
      details,
      mainPanes,
    };
  });

  assert.equal(inspection.found, true, `${label}: expected open [role="dialog"]`);
  assert.equal(
    inspection.hasCardShell,
    true,
    `${label}: expected non-backdrop modal card shell inside [role="dialog"]`
  );
  assert.equal(
    inspection.hasOpaqueSlab,
    false,
    `${label}: modal card shell must not render opaque slab (alpha >= 0.99): ${JSON.stringify(inspection.details)}`
  );
  assert.equal(
    inspection.hasOpaqueMainPane,
    false,
    `${label}: modal inner <main> pane must not render opaque slab (alpha >= 0.99): ${JSON.stringify(inspection.mainPanes)}`
  );
  assert.ok(
    inspection.cardGlassOk,
    `${label}: expected modal card shell to compute backdropFilter blur(...) and alpha < 1: ${JSON.stringify(inspection.details)}`
  );
}

describe('R1–R6 Visual Quality & Interactive Motion E2E Suite (Opaque-Box)', () => {
  let client;

  before(async () => {
    client = await startElectronHarness({ name: 'r1-r6-visual' });
  });

  after(async () => {
    await client?.close();
  });

  // =========================================================================
  // R1 + Follow-up 1: Full-Window Wallpaper, Zero Cut Bars, Grouped Capsules
  // =========================================================================

  it('R1-01: full-window wallpaper spans 0..window at 1380x880 & 1260x800 with zero cut bars on topbar, sidebar & bottombar', async () => {
    await client.newSession({
      clearStorage: true,
      width: 1380,
      height: 880,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    const checkViewportAndRails = async (label, inDeviceView = false) => {
      const audit = await client.eval((checkSidebar) => {
        const root = document.documentElement;
        const wpActive = root.getAttribute('data-wallpaper-active');
        const wpLayer = document.querySelector('[data-wallpaper-layer="true"]');
        const wpRect = wpLayer ? wpLayer.getBoundingClientRect() : null;

        const header = document.querySelector('header.app-titlebar');
        const headerCs = header ? getComputedStyle(header) : null;

        const parseAlpha = (bg) => {
          if (!bg) return 0;
          const s = String(bg).trim().toLowerCase();
          if (!s || s === 'transparent') return 0;
          const parseAlphaToken = (tok) => {
            if (tok === undefined || tok === null || tok === '') return 1;
            const t = String(tok).trim();
            if (t.endsWith('%')) {
              const n = parseFloat(t.slice(0, -1));
              return Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : 1;
            }
            const n = parseFloat(t);
            return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
          };
          const slashMatch = s.match(
            /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([^)]*\/\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?)\s*\)$/i
          );
          if (slashMatch) return parseAlphaToken(slashMatch[1]);
          const legacyAlpha = s.match(
            /^(?:rgba|hsla)\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?)\s*\)$/i
          );
          if (legacyAlpha) return parseAlphaToken(legacyAlpha[1]);
          if (/^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/i.test(s)) return 1;
          return 1;
        };

        const footers = Array.from(document.querySelectorAll('footer, [data-testid="bottom-bar"], .af-bottom-bar'));
        const solidFullWidthFooter = footers.some((f) => {
          const r = f.getBoundingClientRect();
          if (r.width < window.innerWidth * 0.85 || r.height === 0) return false;
          const cs = getComputedStyle(f);
          const hasBorderTop = parseFloat(cs.borderTopWidth) > 0;
          const bg = cs.backgroundColor || '';
          const isOpaque = parseAlpha(bg) >= 0.99;
          return hasBorderTop || isOpaque;
        });

        const sidebar = checkSidebar ? document.querySelector('aside.sidebar') : null;
        const sidebarCs = sidebar ? getComputedStyle(sidebar) : null;

        return {
          wpActive,
          hasWpLayer: Boolean(wpLayer),
          wpRect: wpRect
            ? { top: wpRect.top, left: wpRect.left, bottom: wpRect.bottom, right: wpRect.right }
            : null,
          winW: window.innerWidth,
          winH: window.innerHeight,
          headerBg: headerCs ? headerCs.backgroundColor : null,
          headerBorderBottom: headerCs ? headerCs.borderBottomWidth : null,
          solidFullWidthFooter,
          sidebarBorderRight: sidebarCs ? sidebarCs.borderRightWidth : null,
        };
      }, inDeviceView);

      assert.equal(audit.wpActive, 'true', `${label}: data-wallpaper-active must be "true"`);
      assert.ok(audit.hasWpLayer && audit.wpRect, `${label}: [data-wallpaper-layer="true"] must exist`);
      assert.ok(
        audit.wpRect.top <= 0 &&
          audit.wpRect.left <= 0 &&
          audit.wpRect.bottom >= audit.winH - 1 &&
          audit.wpRect.right >= audit.winW - 1,
        `${label}: wallpaper must span entire viewport (got ${JSON.stringify(audit.wpRect)} vs ${audit.winW}x${audit.winH})`
      );
      assert.ok(
        audit.headerBg === 'rgba(0, 0, 0, 0)' || audit.headerBg === 'transparent',
        `${label}: header.app-titlebar background must be transparent, got ${audit.headerBg}`
      );
      assert.equal(
        parseFloat(audit.headerBorderBottom),
        0,
        `${label}: header.app-titlebar must have 0px borderBottomWidth, got ${audit.headerBorderBottom}`
      );
      assert.equal(
        audit.solidFullWidthFooter,
        false,
        `${label}: full-width footer with border-top or opaque slab must be removed`
      );
      if (inDeviceView) {
        assert.equal(
          parseFloat(audit.sidebarBorderRight),
          0,
          `${label}: aside.sidebar must have 0px borderRightWidth, got ${audit.sidebarBorderRight}`
        );
      }
    };

    await checkViewportAndRails('Home 1380x880', false);
    await maybeCapture(client, 'r1-home-1380x880.png');

    await client.resize(1260, 800);
    await waitFrames(client, 200);
    await checkViewportAndRails('Home 1260x800', false);

    await enterDeviceView(client);
    await waitFrames(client, 200);
    await checkViewportAndRails('Device 1260x800', true);

    await client.resize(1380, 880);
    await waitFrames(client, 200);
    await checkViewportAndRails('Device 1380x880', true);

    assertNoHarnessErrors(await client.getTelemetry(), 'R1-01');
  });

  it('R1-02: topbar houses >=3 grouped Liquid Glass capsules + 3 circular window buttons, and bottombar pills have compact glass backing', async () => {
    await client.newSession({
      clearStorage: true,
      width: 1380,
      height: 880,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    const topbarAndBottombar = await client.eval(() => {
      const header = document.querySelector('header.app-titlebar');
      if (!header) return { ok: false, reason: 'missing header.app-titlebar' };

      // Grouped Liquid Glass capsules inside header (exclude the 3 individual window buttons if they share .af-lg-capsule)
      const capsuleEls = Array.from(header.querySelectorAll('.af-lg-capsule, [data-glass="capsule"], [data-glass="true"]')).filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        // Exclude tiny circular window buttons (< 40px wide single icon button) when counting grouped capsules
        const isSingleWindowBtn = r.width <= 38 && Math.abs(r.width - r.height) <= 2 && el.tagName === 'BUTTON';
        return !isSingleWindowBtn;
      });

      // Deduplicate nested capsules by distinct bounding rects
      const distinctRects = [];
      for (const el of capsuleEls) {
        const r = el.getBoundingClientRect();
        const key = `${Math.round(r.left)}:${Math.round(r.top)}:${Math.round(r.width)}:${Math.round(r.height)}`;
        if (!distinctRects.some((d) => d.key === key)) {
          distinctRects.push({
            key,
            left: r.left,
            right: r.right,
            width: r.width,
            height: r.height,
            bf: getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter || 'none',
          });
        }
      }

      // 3 circular window control buttons (rightmost 3 buttons in header)
      const headerButtons = Array.from(header.querySelectorAll('button')).filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      headerButtons.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      const winBtns = headerButtons.slice(-3).map((b) => {
        const r = b.getBoundingClientRect();
        const cs = getComputedStyle(b);
        return {
          w: r.width,
          h: r.height,
          borderRadius: parseFloat(cs.borderRadius) || 0,
        };
      });

      // Bottombar compact pills on Home view (ignore avatar <img>, <svg>, and tiny < 16px status dots)
      const bottomZone = document.querySelector('footer, [data-testid="bottom-bar"], .af-bottom-bar');
      const bottomPills = bottomZone
        ? Array.from(
            bottomZone.querySelectorAll(
              '.af-lg-capsule, [data-glass="capsule"], [data-glass="true"], [class*="rounded-full"], [class*="rounded-[var(--radius-pill)]"]'
            )
          )
            .filter((el) => {
              const tag = el.tagName.toUpperCase();
              if (tag === 'IMG' || tag === 'SVG' || el.closest('svg')) return false;
              const r = el.getBoundingClientRect();
              return r.width >= 16 && r.height >= 16;
            })
            .map((el) => {
              const r = el.getBoundingClientRect();
              const cs = getComputedStyle(el);
              return {
                tag: el.tagName,
                cls: String(el.className || ''),
                w: r.width,
                h: r.height,
                bg: cs.backgroundColor,
                bf: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
                borderRadius: parseFloat(cs.borderRadius) || 0,
              };
            })
        : [];

      return {
        ok: true,
        capsuleCount: distinctRects.length,
        distinctRects,
        winBtns,
        bottomPills,
        winW: window.innerWidth,
      };
    });

    assert.equal(topbarAndBottombar.ok, true, topbarAndBottombar.reason || 'Topbar inspection failed');
    assert.ok(
      topbarAndBottombar.capsuleCount >= 3,
      `Expected >= 3 grouped Liquid Glass capsules in topbar, got ${topbarAndBottombar.capsuleCount}: ${JSON.stringify(topbarAndBottombar.distinctRects)}`
    );
    assert.equal(topbarAndBottombar.winBtns.length, 3, 'Expected 3 window control buttons in topbar');
    for (const btn of topbarAndBottombar.winBtns) {
      assert.ok(
        Math.abs(btn.w - btn.h) <= 1.5 && btn.borderRadius >= btn.w / 2 - 1,
        `Expected circular window control button (w≈h, radius>=w/2-1), got ${JSON.stringify(btn)}`
      );
    }
    assert.ok(
      topbarAndBottombar.bottomPills.length >= 1,
      'Expected compact glass/pill containers in bottombar'
    );
    for (const pill of topbarAndBottombar.bottomPills) {
      assert.ok(
        pill.w > 0 && pill.w < topbarAndBottombar.winW * 0.65,
        `Bottombar pill must stay compact (<65% window width), got ${JSON.stringify(pill)}`
      );
      assert.ok(
        pill.bf.includes('blur(') || (pill.bg && pill.bg !== 'rgba(0, 0, 0, 0)'),
        `Bottombar pill must have translucent glass/contrast backing, got ${JSON.stringify(pill)}`
      );
    }

    assertNoHarnessErrors(await client.getTelemetry(), 'R1-02');
  });

  // =========================================================================
  // R2: Apple Liquid Glass 3-Layer Materials & high vs concise Gating
  // =========================================================================

  it('R2-01 & R2-02: high mode mounts #af-lg-capsule/#af-lg-surface + blur/rim; concise unmounts SVG defs & strips blur; high restores all', async () => {
    await client.newSession({
      clearStorage: true,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    // 1. High mode checks on Home
    const highHome = await client.eval(() => {
      const hasCapsuleDef = Boolean(document.getElementById('af-lg-capsule'));
      const hasSurfaceDef = Boolean(document.getElementById('af-lg-surface'));
      const capsules = Array.from(document.querySelectorAll('header .af-lg-capsule, header [data-glass="capsule"]')).map((el) => {
        const cs = getComputedStyle(el);
        const afterCs = getComputedStyle(el, '::after');
        return {
          bf: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
          boxShadow: cs.boxShadow,
          afterContent: afterCs.content,
          afterBoxShadow: afterCs.boxShadow,
        };
      });
      const cards = Array.from(document.querySelectorAll('.home-device-card, .device-card')).map((el) => {
        const cs = getComputedStyle(el);
        return {
          bf: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
          boxShadow: cs.boxShadow,
        };
      });
      return { hasCapsuleDef, hasSurfaceDef, capsules, cards };
    });

    assert.equal(highHome.hasCapsuleDef, true, 'High mode must mount SVG filter #af-lg-capsule');
    assert.equal(highHome.hasSurfaceDef, true, 'High mode must mount SVG filter #af-lg-surface');
    assert.ok(highHome.capsules.length > 0, 'Expected .af-lg-capsule elements in header');
    for (const c of highHome.capsules) {
      assert.ok(c.bf.includes('blur('), `Capsule must compute backdropFilter blur(, got "${c.bf}"`);
      assert.ok(c.bf.includes('#af-lg-capsule'), `Capsule must reference url(#af-lg-capsule), got "${c.bf}"`);
      assert.ok(
        c.boxShadow !== 'none' || c.afterBoxShadow !== 'none',
        `Capsule must render specular rim boxShadow, got ${JSON.stringify(c)}`
      );
    }
    assert.ok(highHome.cards.length > 0, 'Expected .home-device-card / .device-card elements');
    for (const card of highHome.cards) {
      assert.ok(card.bf.includes('blur('), `Card in high mode must compute blur(, got "${card.bf}"`);
    }

    // 2. Switch to concise mode
    await setPerformanceModeViaUI(client, 'concise');

    // Check open modal in concise mode has zero backdropFilter
    const conciseModalBlur = await client.eval(() => {
      const nodes = Array.from(
        document.querySelectorAll(
          '[role="dialog"], [role="dialog"] > div, .af-modal-card, .af-modal-backdrop, .fixed.inset-0, .af-lg-panel, .af-lg-subcard'
        )
      );
      return nodes.map((el) => ({
        cls: String(el.className || ''),
        bf: getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter || 'none',
      }));
    });
    for (const item of conciseModalBlur) {
      assert.equal(item.bf, 'none', `Concise mode modal surface must have backdropFilter === "none", got ${JSON.stringify(item)}`);
    }

    await client.closeModalIfOpen();
    await waitFrames(client, 150);

    const conciseHome = await client.eval(() => {
      const hasCapsuleDef = Boolean(document.getElementById('af-lg-capsule'));
      const glassNodes = Array.from(
        document.querySelectorAll(
          'header, aside, [data-glass], [data-glass="capsule"], .glass, .af-lg-capsule, .af-lg-panel, .af-lg-subcard, .af-modal-backdrop, .fixed.inset-0, .device-card, .home-device-card'
        )
      ).map((el) => ({
        tag: el.tagName,
        cls: String(el.className || ''),
        bf: getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter || 'none',
      }));
      return { hasCapsuleDef, glassNodes };
    });

    assert.equal(conciseHome.hasCapsuleDef, false, 'Concise mode must unmount/deactivate #af-lg-capsule');
    for (const n of conciseHome.glassNodes) {
      assert.equal(n.bf, 'none', `Concise mode must compute backdropFilter === "none" on ${n.tag}.${n.cls}, got "${n.bf}"`);
    }

    // Check sidebar in concise mode too
    await enterDeviceView(client);
    const conciseSidebarBf = await client.eval(() => {
      const s = document.querySelector('aside.sidebar');
      return s ? getComputedStyle(s).backdropFilter || getComputedStyle(s).webkitBackdropFilter || 'none' : null;
    });
    assert.equal(conciseSidebarBf, 'none', `Sidebar in concise mode must have backdropFilter === "none", got "${conciseSidebarBf}"`);

    // 3. Switch back to high mode and verify full restoration
    await setPerformanceModeViaUI(client, 'high');
    await client.closeModalIfOpen();
    await waitFrames(client, 200);

    const restoredHigh = await client.eval(() => {
      const hasCapsuleDef = Boolean(document.getElementById('af-lg-capsule'));
      const hasSurfaceDef = Boolean(document.getElementById('af-lg-surface'));
      const sidebar = document.querySelector('aside.sidebar');
      const sidebarBf = sidebar ? getComputedStyle(sidebar).backdropFilter || getComputedStyle(sidebar).webkitBackdropFilter || 'none' : 'none';
      const capsule = document.querySelector('header .af-lg-capsule, header [data-glass="capsule"]');
      const capsuleBf = capsule ? getComputedStyle(capsule).backdropFilter || getComputedStyle(capsule).webkitBackdropFilter || 'none' : 'none';
      return { hasCapsuleDef, hasSurfaceDef, sidebarBf, capsuleBf };
    });

    assert.equal(restoredHigh.hasCapsuleDef, true, 'Switching back to high must restore #af-lg-capsule');
    assert.equal(restoredHigh.hasSurfaceDef, true, 'Switching back to high must restore #af-lg-surface');
    assert.ok(restoredHigh.sidebarBf.includes('blur('), `Sidebar blur must restore in high mode, got "${restoredHigh.sidebarBf}"`);
    assert.ok(restoredHigh.capsuleBf.includes('blur('), `Header capsule blur must restore in high mode, got "${restoredHigh.capsuleBf}"`);

    assertNoHarnessErrors(await client.getTelemetry(), 'R2-01/R2-02');
  });

  // =========================================================================
  // R3: Apple Squircle (G2/G3) & Concentric Radii
  // =========================================================================

  it('R3-01: registers CSS.paintWorklet, renders .af-squircle mask/corner-shape, preserves >=12px card radius, and obeys concentric radii', async () => {
    await client.newSession({
      clearStorage: true,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    const homeAudit = await client.eval(() => {
      const hasPaintWorklet = typeof CSS !== 'undefined' && 'paintWorklet' in CSS;
      const supportsCornerShape =
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('corner-shape', 'squircle');

      const squircles = Array.from(document.querySelectorAll('.af-squircle'))
        .filter((el) => {
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
        })
        .map((el) => {
          const cs = getComputedStyle(el);
          const mask = cs.maskImage || cs.webkitMaskImage || '';
          const cornerShape = cs.getPropertyValue('corner-shape').trim();
          const isOverflowVisible = el.classList.contains('!overflow-visible');
          const hasCornerShape =
            cornerShape === 'squircle' || /^superellipse\(/i.test(cornerShape);
          const hasMask = mask.includes('paint(af-squircle)');
          const exemptFromMask = !supportsCornerShape && isOverflowVisible;
          return {
            cls: String(el.className || ''),
            mask,
            cornerShape,
            isOverflowVisible,
            exemptFromMask,
            valid: hasCornerShape || hasMask || exemptFromMask,
          };
        });

      const cardName = document.querySelector('.device-card-name');
      const card = cardName?.closest('[class*="rounded"]') || document.querySelector('.home-device-card');
      const cardCs = card ? getComputedStyle(card) : null;

      // Edge-hugging nested stage inside .home-device-card (skip absolute overlays like .af-spotlight-glow / .af-beam-ring)
      const findConcentricInner = (outerEl, minHeight = 40) => {
        if (!outerEl) return null;
        return (
          Array.from(outerEl.children).find((c) => {
            if (c.classList.contains('af-spotlight-glow') || c.classList.contains('af-beam-ring')) {
              return false;
            }
            const cs = getComputedStyle(c);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
            if (cs.position === 'absolute' || cs.position === 'fixed') return false;
            const r = c.getBoundingClientRect();
            if (r.width <= 0 || r.height < minHeight) return false;
            const rIn = parseFloat(cs.borderRadius) || 0;
            return rIn > 0;
          }) || null
        );
      };

      const innerStage = findConcentricInner(card, 40);
      let concentricHome = null;
      if (card && innerStage) {
        const pRect = card.getBoundingClientRect();
        const cRect = innerStage.getBoundingClientRect();
        const rOut = parseFloat(getComputedStyle(card).borderRadius) || 0;
        const rIn = parseFloat(getComputedStyle(innerStage).borderRadius) || 0;
        const gap = Math.max(0, cRect.left - pRect.left);
        concentricHome = { rOut, rIn, gap, diff: Math.abs((rOut - rIn) - gap) };
      }

      return {
        hasPaintWorklet,
        supportsCornerShape,
        squircles,
        cardRadius: cardCs ? parseFloat(cardCs.borderRadius) : 0,
        cardBorderTopWidth: cardCs ? parseFloat(cardCs.borderTopWidth) : 99,
        concentricHome,
      };
    });

    assert.equal(homeAudit.hasPaintWorklet, true, 'Chromium 126 must support CSS.paintWorklet');
    assert.ok(homeAudit.squircles.length > 0, 'Expected .af-squircle elements in active UI');
    for (const sq of homeAudit.squircles) {
      assert.ok(
        sq.valid,
        `.af-squircle element must apply paint(af-squircle) or corner-shape: squircle/superellipse(), got ${JSON.stringify(sq)}`
      );
    }
    assert.ok(homeAudit.cardRadius >= 12, `Expected card borderRadius >= 12px, got ${homeAudit.cardRadius}px`);
    assert.ok(homeAudit.cardBorderTopWidth <= 1.5, `Expected card borderTopWidth <= 1.5px, got ${homeAudit.cardBorderTopWidth}px`);

    const vars = await client.getCssVars([
      '--radius-panel',
      '--radius-card',
      '--radius-subcard',
      '--radius-control',
    ]);
    const rPanel = parseFloat(vars['--radius-panel']);
    const rCard = parseFloat(vars['--radius-card']);
    const rSubcard = parseFloat(vars['--radius-subcard']);
    const rControl = parseFloat(vars['--radius-control']);
    assert.ok(rPanel >= 20, `Expected --radius-panel >= 20px, got ${vars['--radius-panel']}`);
    assert.ok(rCard >= 18, `Expected --radius-card >= 18px, got ${vars['--radius-card']}`);
    assert.ok(rSubcard < rCard, `Expected --radius-subcard (${rSubcard}) < --radius-card (${rCard})`);
    assert.ok(rControl < rSubcard, `Expected --radius-control (${rControl}) < --radius-subcard (${rSubcard})`);

    if (homeAudit.concentricHome) {
      const { rIn, rOut, gap } = homeAudit.concentricHome;
      const concentricOk = rIn > 0 && (gap >= 4 ? Math.abs((rOut - rIn) - gap) <= 2 : rIn <= rOut - gap + 2);
      assert.ok(
        concentricOk,
        `Home card concentric radii violation: ${JSON.stringify(homeAudit.concentricHome)}`
      );
    }

    // Check Device View stage concentric radii too
    await enterDeviceView(client);
    const deviceConcentric = await client.eval(() => {
      const outer = document.querySelector('.panel-keyboard-stage');
      if (!outer) return null;
      const inner = Array.from(outer.children).find((c) => {
        if (c.classList.contains('af-spotlight-glow') || c.classList.contains('af-beam-ring')) {
          return false;
        }
        const cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        if (cs.position === 'absolute' || cs.position === 'fixed') return false;
        const r = parseFloat(cs.borderRadius) || 0;
        return r > 0 && c.getBoundingClientRect().height > 120;
      });
      if (!inner) return null;
      const pRect = outer.getBoundingClientRect();
      const cRect = inner.getBoundingClientRect();
      const rOut = parseFloat(getComputedStyle(outer).borderRadius) || 0;
      const rIn = parseFloat(getComputedStyle(inner).borderRadius) || 0;
      const gap = Math.max(0, cRect.left - pRect.left);
      return { rOut, rIn, gap, diff: Math.abs((rOut - rIn) - gap) };
    });

    if (deviceConcentric) {
      const { rIn, rOut, gap } = deviceConcentric;
      const concentricOk = rIn > 0 && (gap >= 4 ? Math.abs((rOut - rIn) - gap) <= 2 : rIn <= rOut - gap + 2);
      assert.ok(
        concentricOk,
        `Device keyboard stage concentric radii violation: ${JSON.stringify(deviceConcentric)}`
      );
    }

    assertNoHarnessErrors(await client.getTelemetry(), 'R3-01');
  });

  // =========================================================================
  // R4 + Follow-up 2: All Modals & 11 Keyboard Subpages Follow Theme Glass
  // =========================================================================

  it('R4-01: all standalone modals follow translucent theme glass in both light and dark modes (Calibration exits safely)', async () => {
    await client.newSession({
      clearStorage: true,
      electronState: { disclaimerAccepted: false },
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await client.waitForText(/免责|注意事项|Disclaimer/i, { timeoutMs: 6000 });
    await waitFrames(client, 150);
    await verifyModalGlassSurface(client, 'DisclaimerModal [light]');
    const acceptedDisclaimer = await client.acceptDisclaimer();
    assert.equal(acceptedDisclaimer, true, 'DisclaimerModal must close via accept checkbox + button');

    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    for (const theme of ['light', 'dark']) {
      await setThemeMode(client, theme);

      // 1. GlobalSettingsModal (general, notifications, about)
      for (const sec of ['general', 'notifications', 'about']) {
        await client.openGlobalSettings(sec);
        await waitFrames(client, 150);
        await verifyModalGlassSurface(client, `GlobalSettingsModal(${sec}) [${theme}]`);
      }
      await client.closeModalIfOpen();

      // 2. AppearanceHubModal ([data-testid="appearance-hub-modal"])
      await openAppearanceHubOrFail(client, /壁纸|Wallpaper/i);
      const hasHubTestId = await client.eval(
        () => Boolean(document.querySelector('[data-testid="appearance-hub-modal"]'))
      );
      assert.equal(hasHubTestId, true, 'AppearanceHubModal must expose [data-testid="appearance-hub-modal"]');
      await verifyModalGlassSurface(client, `AppearanceHubModal [${theme}]`);
      await client.closeModalIfOpen();

      // 3. AddDeviceModal
      await client.eval(() => {
        const btn = Array.from(document.querySelectorAll('header button, button')).find((b) =>
          /添加设备|Add Device|切换设备|Switch Device|已插电|Plugged/i.test((b.innerText || '') + ' ' + (b.getAttribute('title') || ''))
        );
        btn?.click();
      });
      await waitFrames(client, 160);
      await verifyModalGlassSurface(client, `AddDeviceModal [${theme}]`);
      await client.closeModalIfOpen();

      // 4. DevLabModal (open via Ctrl+Alt+Shift+D)
      await client.eval(() => {
        window.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'D', ctrlKey: true, altKey: true, shiftKey: true, bubbles: true })
        );
      });
      await waitFrames(client, 160);
      await verifyModalGlassSurface(client, `DevLabModal [${theme}]`);
      await client.closeModalIfOpen();

      // Enter Device View for HardwareParams, Calibration, Usb3DriverPrompt
      await enterDeviceView(client);

      // 5. HardwareParamsModal (click sidebar chip button)
      const clickedHw = await client.eval(() => {
        const card = document.querySelector('aside.sidebar .device-card');
        if (!card) return false;
        const btn = Array.from(card.querySelectorAll('button')).find((b) =>
          /芯片|硬件参数|Hardware|Chip|Specs/i.test(b.getAttribute('title') || '') || b.querySelector('svg.lucide-cpu')
        );
        if (!btn) return false;
        btn.click();
        return true;
      });
      assert.equal(clickedHw, true, `HardwareParamsModal trigger button must exist [${theme}]`);
      await waitFrames(client, 160);
      await verifyModalGlassSurface(client, `HardwareParamsModal [${theme}]`);
      await client.closeModalIfOpen();

      // 6. CalibrationModal (REDLINE: exit strictly via /退出校准|Exit/i)
      await client.clickText(/全键消磁校准|Calibration/i, { selector: 'aside.sidebar button' });
      await waitFrames(client, 200);
      await verifyModalGlassSurface(client, `CalibrationModal [${theme}]`);
      await client.clickText(/退出校准|Exit/i, { selector: '[role="dialog"] button, button' });
      await client.waitFor(
        async () => await client.eval(() => !document.querySelector('[role="dialog"]')),
        { timeoutMs: 4000, message: 'CalibrationModal must close after clicking Exit' }
      );

      // 7. Usb3DriverPromptModal
      const openedUsb3 = await client.eval(() => {
        if (typeof window.__triggerUsb3Prompt === 'function') {
          window.__triggerUsb3Prompt();
          return true;
        }
        return false;
      });
      assert.equal(openedUsb3, true, `Usb3DriverPromptModal trigger must exist [${theme}]`);
      await waitFrames(client, 160);
      await verifyModalGlassSurface(client, `Usb3DriverPromptModal [${theme}]`);
      await client.closeModalIfOpen();

      // Return Home for next theme iteration cleanly
      await client.eval(() => {
        const homeBtn = Array.from(document.querySelectorAll('header button')).find((b) =>
          /设备主页|Home|ホーム/i.test(b.innerText || '')
        );
        homeBtn?.click();
      });
      await waitConnectedHomeReady(client);
    }

    const telemetry = await client.getTelemetry();
    const calibSaves = (telemetry.hidSentReports || []).filter(
      (r) => r?.op === 'GFSParamSave' && /calibration/i.test(String(r?.target || ''))
    );
    assert.equal(calibSaves.length, 0, 'Calibration exit MUST NEVER invoke paramSave("Calibration")');
    assertNoHarnessErrors(telemetry, 'R4-01');
  });

  it('R4-02: all 11 keyboard config subpages follow translucent theme glass in light & dark (preserving #0b0f19 Lighting stage)', async () => {
    await client.newSession({
      clearStorage: true,
      hidScenario: { devices: [SU66_MAX_DEVICE] },
    });
    await waitConnectedHomeReady(client, /Su66|进入驱动|Enter Driver/i);
    await applyTestWallpaper(client);
    await enterDeviceView(client);

    const verifySubpageGlass = async (label, { isLighting = false } = {}) => {
      const check = await client.eval((lightingMode) => {
        const parseAlpha = (bg) => {
          if (!bg) return 0;
          const s = String(bg).trim().toLowerCase();
          if (!s || s === 'transparent') return 0;
          const parseAlphaToken = (tok) => {
            if (tok === undefined || tok === null || tok === '') return 1;
            const t = String(tok).trim();
            if (t.endsWith('%')) {
              const n = parseFloat(t.slice(0, -1));
              return Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : 1;
            }
            const n = parseFloat(t);
            return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
          };
          const slashMatch = s.match(
            /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([^)]*\/\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?)\s*\)$/i
          );
          if (slashMatch) return parseAlphaToken(slashMatch[1]);
          const legacyAlpha = s.match(
            /^(?:rgba|hsla)\(\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?%?)\s*\)$/i
          );
          if (legacyAlpha) return parseAlphaToken(legacyAlpha[1]);
          if (/^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/i.test(s)) return 1;
          return 1;
        };

        // 1. Inspect aside.sidebar independently
        const sidebarEl = document.querySelector('aside.sidebar');
        let sidebarInfo = null;
        if (sidebarEl) {
          const cs = getComputedStyle(sidebarEl);
          const r = sidebarEl.getBoundingClientRect();
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 50 && r.height > 80) {
            const bf = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
            const bg = cs.backgroundColor || '';
            const alpha = parseAlpha(bg);
            sidebarInfo = { cls: String(sidebarEl.className || ''), bf, bg, alpha };
          }
        }

        // 2. Inspect subpage-local content containers inside main.app-content separately
        const localSelectors = [
          'main.app-content .panel-operation',
          'main.app-content .af-lg-panel',
          'main.app-content .af-lg-card',
          'main.app-content .panel-keyboard-stage',
          'main.app-content > div',
        ];
        const localRaw = Array.from(document.querySelectorAll(localSelectors.join(', '))).filter((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 120 && r.height > 80;
        });

        const localPanels = localRaw.map((el) => {
          const cs = getComputedStyle(el);
          const bf = cs.backdropFilter || cs.webkitBackdropFilter || 'none';
          const bg = cs.backgroundColor || '';
          const alpha = parseAlpha(bg);
          const isExemptDarkStage =
            lightingMode &&
            (el.classList.contains('panel-keyboard--dark') ||
              String(el.className || '').includes('0b0f19') ||
              bg.includes('11, 15, 25'));
          return {
            cls: String(el.className || ''),
            bf,
            bg,
            alpha,
            isExemptDarkStage,
          };
        });

        const nonExemptLocal = localPanels.filter((p) => !p.isExemptDarkStage);
        const hasBlurredLocalPanel = nonExemptLocal.some(
          (p) => p.bf.includes('blur(') && p.alpha > 0 && p.alpha < 0.99
        );
        const hasOpaqueLocalPanel = nonExemptLocal.some((p) => p.alpha >= 0.99);

        let lightingDarkStageOk = true;
        let lightingStageBg = null;
        let lightingStageIsDark = false;
        if (lightingMode) {
          const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
          lightingStageIsDark = isDark;
          const stageEl = document.querySelector('.panel-keyboard--dark');
          lightingStageBg = stageEl ? getComputedStyle(stageEl).backgroundColor : null;
          if (stageEl && lightingStageBg) {
            if (isDark) {
              lightingDarkStageOk = lightingStageBg === 'rgb(11, 15, 25)';
            } else {
              const m = lightingStageBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
              const lum = m ? (Number(m[1]) * 299 + Number(m[2]) * 587 + Number(m[3]) * 114) / 1000 : 0;
              lightingDarkStageOk = lightingStageBg !== 'rgb(11, 15, 25)' && lum >= 190;
            }
          } else {
            lightingDarkStageOk = false;
          }
        }

        return {
          sidebarInfo,
          sidebarGlassOk: Boolean(
            sidebarInfo &&
              sidebarInfo.bf.includes('blur(') &&
              sidebarInfo.alpha > 0 &&
              sidebarInfo.alpha < 0.99
          ),
          localPanelCount: nonExemptLocal.length,
          hasBlurredLocalPanel,
          hasOpaqueLocalPanel,
          lightingDarkStageOk,
          lightingStageBg,
          lightingStageIsDark,
          sample: nonExemptLocal.slice(0, 6),
        };
      }, isLighting);

      assert.ok(check.sidebarInfo, `${label}: expected visible aside.sidebar`);
      assert.ok(
        check.sidebarGlassOk,
        `${label}: aside.sidebar must compute blur(...) and translucent alpha < 1: ${JSON.stringify(check.sidebarInfo)}`
      );
      assert.ok(check.localPanelCount > 0, `${label}: expected visible subpage-local content panels`);
      assert.equal(
        check.hasOpaqueLocalPanel,
        false,
        `${label}: subpage-local panels must not render opaque solid slab (alpha >= 0.99): ${JSON.stringify(check.sample)}`
      );
      assert.ok(
        check.hasBlurredLocalPanel,
        `${label}: expected translucent blurred subpage-local glass panel, got ${JSON.stringify(check.sample)}`
      );
      if (isLighting) {
        assert.equal(
          check.lightingDarkStageOk,
          true,
          `${label}: lighting keyboard stage must adapt to ${check.lightingStageIsDark ? 'dark (rgb(11, 15, 25))' : 'light (lum >= 190, non-dark)'}, got ${check.lightingStageBg}`
        );
      }
    };

    for (const theme of ['light', 'dark']) {
      await setThemeMode(client, theme);

      // 1-3: trigger, deadzone, switch
      for (const sub of ['trigger', 'deadzone', 'switch']) {
        await switchTriggerSubTab(client, sub);
        await waitFrames(client, 150);
        await verifySubpageGlass(`subtab:${sub} [${theme}]`);
      }

      // 4: spaceLayout (switch back to trigger, ensure 66 layout if needed, click 空格布局)
      await switchTriggerSubTab(client, 'trigger');
      let clickedSpaceLayout = await client.eval(() => {
        const hit = Array.from(document.querySelectorAll('div[title], button')).find((el) =>
          /空格布局|Space\s*Layout/i.test((el.getAttribute('title') || '') + ' ' + (el.innerText || ''))
        );
        if (!hit) return false;
        hit.click();
        return true;
      });
      if (!clickedSpaceLayout) {
        // Switch topbar physical layout dropdown to 66 配列 so isSplitSpaceDevice becomes true
        await client.eval(() => {
          const layoutBtn = Array.from(document.querySelectorAll('header button')).find((b) =>
            /配列|Layout/i.test((b.getAttribute('title') || '') + ' ' + (b.innerText || ''))
          );
          layoutBtn?.click();
        });
        await waitFrames(client, 120);
        await client.eval(() => {
          const opt66 = Array.from(document.querySelectorAll('header button')).find((b) =>
            /66/.test(b.innerText || '') && !/64|68|75|87|98|104/.test(b.innerText || '')
          );
          opt66?.click();
        });
        await waitFrames(client, 180);
        clickedSpaceLayout = await client.eval(() => {
          const hit = Array.from(document.querySelectorAll('div[title], button')).find((el) =>
            /空格布局|Space\s*Layout/i.test((el.getAttribute('title') || '') + ' ' + (el.innerText || ''))
          );
          if (!hit) return false;
          hit.click();
          return true;
        });
      }
      if (!clickedSpaceLayout) {
        await client.eval(() => {
          const u = new URL(window.location.href);
          u.searchParams.set('view', 'device');
          u.searchParams.set('tab', 'trigger');
          u.searchParams.set('subtab', 'spaceLayout');
          window.location.href = u.toString();
        });
        await client.waitFor(
          async () => await client.eval(() => Boolean(document.querySelector('aside.sidebar'))),
          { timeoutMs: 6000, message: 'Timed out waiting for Device view after navigating to spaceLayout' }
        );
      }
      await waitFrames(client, 180);
      await verifySubpageGlass(`subtab:spaceLayout [${theme}]`);

      // 5-11: lighting, keybinds, advanced, macro, performance, settings, profiles
      for (const tab of ['lighting', 'keybinds', 'advanced', 'macro', 'performance', 'settings', 'profiles']) {
        await switchDeviceTab(client, tab);
        await waitFrames(client, 180);
        await verifySubpageGlass(`tab:${tab} [${theme}]`, { isLighting: tab === 'lighting' });
      }
    }

    assertNoHarnessErrors(await client.getTelemetry(), 'R4-02');
  });

  // =========================================================================
  // R5: 5+1 Motion System, Focus Restoration & Zero pulse/ping
  // =========================================================================

  it('R5-01: Liquid pill glides across tabs/subtabs, and modal Escape restores focus to trigger in BOTH high and concise modes', async () => {
    await client.newSession({
      clearStorage: true,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    const assertFocusRestoration = async (btnSelector, label) => {
      const opened = await client.eval((sel) => {
        const btn = document.querySelector(sel);
        if (!btn) return false;
        btn.focus();
        btn.click();
        return true;
      }, btnSelector);
      assert.equal(opened, true, `${label}: trigger button ${btnSelector} must exist`);

      await client.waitFor(
        async () => await client.eval(() => Boolean(document.querySelector('[role="dialog"]'))),
        { timeoutMs: 3000, message: `${label}: [role="dialog"] must open` }
      );
      await waitFrames(client, 180);

      await client.eval(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      await new Promise((r) => setTimeout(r, 380));

      const focusResult = await client.eval((sel) => {
        const dialogStillOpen = Array.from(document.querySelectorAll('[role="dialog"]')).some((d) => {
          const cs = getComputedStyle(d);
          return cs.display !== 'none' && cs.visibility !== 'hidden' && d.getBoundingClientRect().height > 0;
        });
        const trigger = document.querySelector(sel);
        const active = document.activeElement;
        return {
          dialogStillOpen,
          restored: Boolean(trigger && active === trigger),
          activeTag: active?.tagName || null,
          activeTestId: active?.getAttribute?.('data-testid') || null,
        };
      }, btnSelector);

      assert.equal(focusResult.dialogStillOpen, false, `${label}: Escape must close modal`);
      assert.equal(
        focusResult.restored,
        true,
        `${label}: Escape close must restore focus to ${btnSelector}, got ${JSON.stringify(focusResult)}`
      );
    };

    // High mode focus restoration
    await assertFocusRestoration('[data-testid="topbar-settings-btn"]', 'High SettingsModal');
    await assertFocusRestoration('[data-testid="topbar-appearance-btn"]', 'High AppearanceHubModal');

    // Liquid pill displacement in Device View
    await enterDeviceView(client);
    await switchDeviceTab(client, 'trigger');
    await waitFrames(client, 200);

    const pillTrigger = await client.eval(() => {
      const sidebar = document.querySelector('aside.sidebar');
      const pill = sidebar?.querySelector('.af-liquid-pill');
      const tab = sidebar?.querySelector('button.nav-item[data-tab="trigger"]');
      return pill && tab
        ? { pillTop: pill.getBoundingClientRect().top, tabTop: tab.getBoundingClientRect().top }
        : null;
    });
    assert.ok(pillTrigger, 'Expected .af-liquid-pill inside aside.sidebar on trigger tab');

    await switchDeviceTab(client, 'performance');
    await waitFrames(client, 320);

    const pillPerf = await client.eval(() => {
      const sidebar = document.querySelector('aside.sidebar');
      const pill = sidebar?.querySelector('.af-liquid-pill');
      const tab = sidebar?.querySelector('button.nav-item[data-tab="performance"]');
      return pill && tab
        ? { pillTop: pill.getBoundingClientRect().top, tabTop: tab.getBoundingClientRect().top }
        : null;
    });
    assert.ok(pillPerf, 'Expected .af-liquid-pill inside aside.sidebar on performance tab');
    assert.ok(
      pillPerf.pillTop > pillTrigger.pillTop + 40 && Math.abs(pillPerf.pillTop - pillPerf.tabTop) <= 12,
      `Liquid pill must move to performance tab: trigger=${JSON.stringify(pillTrigger)}, perf=${JSON.stringify(pillPerf)}`
    );

    // Trigger subtab liquid pill displacement
    await switchTriggerSubTab(client, 'trigger');
    await waitFrames(client, 200);
    const subPill1 = await client.eval(() => {
      const subBtn = document.querySelector('button[data-subtab="trigger"]');
      const group = subBtn?.parentElement;
      const pill = group?.querySelector('.af-liquid-pill');
      return pill && subBtn ? { pillLeft: pill.getBoundingClientRect().left, tabLeft: subBtn.getBoundingClientRect().left } : null;
    });
    await switchTriggerSubTab(client, 'switch');
    await waitFrames(client, 320);
    const subPill2 = await client.eval(() => {
      const subBtn = document.querySelector('button[data-subtab="switch"]');
      const group = subBtn?.parentElement;
      const pill = group?.querySelector('.af-liquid-pill');
      return pill && subBtn ? { pillLeft: pill.getBoundingClientRect().left, tabLeft: subBtn.getBoundingClientRect().left } : null;
    });
    assert.ok(subPill1 && subPill2, 'Expected .af-liquid-pill inside trigger subtab bar');
    assert.ok(
      subPill2.pillLeft > subPill1.pillLeft + 30 && Math.abs(subPill2.pillLeft - subPill2.tabLeft) <= 12,
      `Trigger subtab liquid pill must move: ${JSON.stringify({ subPill1, subPill2 })}`
    );

    // Concise mode focus restoration
    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();
    await waitFrames(client, 150);

    await assertFocusRestoration('[data-testid="topbar-settings-btn"]', 'Concise SettingsModal');
    await assertFocusRestoration('[data-testid="topbar-appearance-btn"]', 'Concise AppearanceHubModal');

    assertNoHarnessErrors(await client.getTelemetry(), 'R5-01');
  });

  it('R5-02: pointermove activates spotlight (--spot-x/--spot-y) and <=4deg 3D tilt in high mode, disabled in concise mode', async () => {
    await client.newSession({
      clearStorage: true,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    const probeSpotlightTilt = async (rx = 0.85, ry = 0.15, settleMs = 340) => {
      const result = await client.eval(
        (ratioX, ratioY, waitMs) =>
          new Promise((resolve) => {
            const card = document.querySelector('.af-spotlight-card, .home-device-card');
            if (!card) return resolve({ found: false });
            const r = card.getBoundingClientRect();
            const ev = new PointerEvent('pointermove', {
              bubbles: true,
              clientX: r.left + r.width * ratioX,
              clientY: r.top + r.height * ratioY,
            });
            card.dispatchEvent(ev);
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                setTimeout(() => {
                  const cs = getComputedStyle(card);
                  const spotX = card.style.getPropertyValue('--spot-x') || cs.getPropertyValue('--spot-x');
                  const spotY = card.style.getPropertyValue('--spot-y') || cs.getPropertyValue('--spot-y');
                  const transform = cs.transform || 'none';

                  let tiltRxDeg = 0;
                  let tiltRyDeg = 0;
                  if (transform.startsWith('matrix3d(')) {
                    const nums = transform
                      .slice('matrix3d('.length, -1)
                      .split(',')
                      .map((n) => parseFloat(n.trim()));
                    if (nums.length === 16) {
                      // perspective(d) * rotateX(ax) * rotateY(ay) in column-major 4x4:
                      // m11 = nums[5] = cos(ax), m21 = nums[6] = sin(ax)
                      // m00 = nums[0] = cos(ay), m02 = nums[8] = sin(ay)
                      tiltRxDeg = Math.abs((Math.atan2(nums[6], nums[5]) * 180) / Math.PI);
                      tiltRyDeg = Math.abs((Math.atan2(nums[8], nums[0]) * 180) / Math.PI);
                    }
                  }
                  resolve({
                    found: true,
                    spotX: spotX.trim(),
                    spotY: spotY.trim(),
                    isLit: card.classList.contains('is-lit'),
                    transform,
                    rx: tiltRxDeg,
                    ry: tiltRyDeg,
                  });
                }, waitMs);
              });
            });
          }),
        rx,
        ry,
        settleMs
      );
      return result;
    };

    // High mode check (wait >= 320ms for 280ms transform transition to settle)
    const highProbe = await probeSpotlightTilt(0.85, 0.15, 340);
    assert.equal(highProbe.found, true, 'Expected .af-spotlight-card or .home-device-card');
    assert.ok(highProbe.spotX && highProbe.spotY, `Expected --spot-x / --spot-y updated in high mode, got ${JSON.stringify(highProbe)}`);
    assert.ok(
      highProbe.rx <= 4.1 && highProbe.ry <= 4.1 && Math.max(highProbe.rx, highProbe.ry) > 0.05,
      `Expected per-axis tilt rx<=4.1deg, ry<=4.1deg, max>0.05deg in high mode, got ${JSON.stringify(highProbe)}`
    );

    // Concise mode check: capture reset --spot-x/--spot-y first, then dispatch pointermove and verify no tracking/tilt/is-lit
    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();
    await waitFrames(client, 150);

    const conciseBefore = await client.eval(() => {
      const card = document.querySelector('.af-spotlight-card, .home-device-card');
      if (!card) return null;
      const cs = getComputedStyle(card);
      return {
        spotX: (card.style.getPropertyValue('--spot-x') || cs.getPropertyValue('--spot-x')).trim(),
        spotY: (card.style.getPropertyValue('--spot-y') || cs.getPropertyValue('--spot-y')).trim(),
      };
    });
    assert.ok(conciseBefore, 'Expected spotlight card before concise pointermove');

    const conciseProbe = await probeSpotlightTilt(0.15, 0.85, 60);
    assert.equal(conciseProbe.found, true);
    assert.equal(
      conciseProbe.transform,
      'none',
      `Expected transform === "none" on pointermove in concise mode, got ${JSON.stringify(conciseProbe)}`
    );
    assert.equal(
      conciseProbe.isLit,
      false,
      `Expected card not to have .is-lit in concise mode, got ${JSON.stringify(conciseProbe)}`
    );
    assert.equal(
      conciseProbe.spotX,
      conciseBefore.spotX,
      `Expected --spot-x unchanged in concise mode (before=${conciseBefore.spotX}, after=${conciseProbe.spotX})`
    );
    assert.equal(
      conciseProbe.spotY,
      conciseBefore.spotY,
      `Expected --spot-y unchanged in concise mode (before=${conciseBefore.spotY}, after=${conciseProbe.spotY})`
    );

    assertNoHarnessErrors(await client.getTelemetry(), 'R5-02');
  });

  it('R5-03: Border Beam focal cap <=2 in high & hidden in concise, Data Wake-up KPI settles, zero pulse/ping anywhere', async () => {
    await client.newSession({
      clearStorage: true,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    // 1. Border Beam <= 2 in high mode on Home & Device views (.af-beam-ring visible & .af-beam-ring > i animated)
    const homeBeams = await client.eval(() => {
      const hosts = Array.from(document.querySelectorAll('.af-border-beam')).filter((el) => {
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
      });
      const rings = hosts.flatMap((host) =>
        Array.from(host.querySelectorAll('.af-beam-ring')).map((ring) => {
          const cs = getComputedStyle(ring);
          const spinner = ring.querySelector('.af-beam-seg, :scope > i');
          const spinnerCs = spinner ? getComputedStyle(spinner) : null;
          return {
            display: cs.display,
            visibility: cs.visibility,
            spinnerAnim: spinnerCs ? spinnerCs.animationName : 'none',
          };
        })
      );
      return { hostCount: hosts.length, rings };
    });
    assert.ok(homeBeams.hostCount <= 2, `Expected <= 2 visible .af-border-beam on Home, got ${homeBeams.hostCount}`);
    for (const ring of homeBeams.rings) {
      assert.notEqual(
        ring.display,
        'none',
        `Expected .af-border-beam .af-beam-ring visible in high mode, got ${JSON.stringify(ring)}`
      );
      assert.notEqual(
        ring.spinnerAnim,
        'none',
        `Expected .af-beam-ring > i animation active in high mode, got ${JSON.stringify(ring)}`
      );
    }

    // 2. Scan zero pulse/ping across Home, Device tabs & GlobalSettings
    const assertZeroPulsePing = async (label) => {
      const hits = await client.eval(() => {
        const bad = [];
        for (const el of document.querySelectorAll('*')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const anim = (cs.animationName || '').toLowerCase();
          if (anim.includes('pulse') || anim.includes('ping')) {
            bad.push({ tag: el.tagName, cls: String(el.className || ''), anim });
          }
        }
        return bad;
      });
      assert.deepEqual(hits, [], `${label}: zero visible elements may use pulse/ping animationName`);
    };

    await assertZeroPulsePing('Home high');

    await enterDeviceView(client);
    await switchDeviceTab(client, 'performance');
    await waitFrames(client, 550);

    // Check Data Wake-up KPI presence & Border Beam cap
    const perfCheck = await client.eval(() => {
      const beams = Array.from(document.querySelectorAll('.af-border-beam')).filter((el) => {
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
      });
      const rings = beams.flatMap((host) =>
        Array.from(host.querySelectorAll('.af-beam-ring')).map((ring) => {
          const cs = getComputedStyle(ring);
          const spinner = ring.querySelector('.af-beam-seg, :scope > i');
          const spinnerCs = spinner ? getComputedStyle(spinner) : null;
          return {
            display: cs.display,
            spinnerAnim: spinnerCs ? spinnerCs.animationName : 'none',
          };
        })
      );
      const wakeupNodes = Array.from(
        document.querySelectorAll('.tabular-nums, [data-wakeup-number="true"], .af-wakeup-number')
      );
      return {
        beamCount: beams.length,
        rings,
        wakeupTexts: wakeupNodes.map((n) => (n.innerText || '').trim()).filter(Boolean),
      };
    });
    assert.ok(perfCheck.beamCount <= 2, `Expected <= 2 visible .af-border-beam in PerformanceTab, got ${perfCheck.beamCount}`);
    for (const ring of perfCheck.rings) {
      assert.notEqual(
        ring.display,
        'none',
        `Expected .af-border-beam .af-beam-ring visible in PerformanceTab high mode, got ${JSON.stringify(ring)}`
      );
      assert.notEqual(
        ring.spinnerAnim,
        'none',
        `Expected .af-beam-ring > i animation active in PerformanceTab high mode, got ${JSON.stringify(ring)}`
      );
    }
    const kpiReadouts = perfCheck.wakeupTexts.filter((t) => /\d+(\.\d+)?\s*(Hz|ms|KHz)/i.test(t));
    assert.ok(
      kpiReadouts.length > 0,
      `Expected active Data Wake-up KPI numeric readout matching /\\d+(\\.\\d+)?\\s*(Hz|ms|KHz)/i in PerformanceTab, got ${JSON.stringify(perfCheck.wakeupTexts)}`
    );

    for (const tab of ['trigger', 'lighting', 'performance']) {
      await switchDeviceTab(client, tab);
      await assertZeroPulsePing(`Device tab:${tab}`);
    }

    await client.openGlobalSettings('general');
    await assertZeroPulsePing('GlobalSettingsModal');
    await client.closeModalIfOpen();

    // 3. Concise mode hides .af-border-beam .af-beam-ring (display === 'none')
    await setPerformanceModeViaUI(client, 'concise');
    await client.closeModalIfOpen();
    await waitFrames(client, 150);

    const conciseVisibleRings = await client.eval(() => {
      return Array.from(document.querySelectorAll('.af-border-beam .af-beam-ring'))
        .filter((ring) => getComputedStyle(ring).display !== 'none')
        .map((ring) => ({
          cls: String(ring.className || ''),
          display: getComputedStyle(ring).display,
        }));
    });
    assert.equal(
      conciseVisibleRings.length,
      0,
      `Concise mode must hide .af-border-beam .af-beam-ring (display === "none"), found ${JSON.stringify(conciseVisibleRings)}`
    );

    assertNoHarnessErrors(await client.getTelemetry(), 'R5-03');
  });

  // =========================================================================
  // R6: DeviceHomeView Copy Simplification & Responsive Cleanliness
  // =========================================================================

  it('R6-01: DeviceHomeView removes verbose footer/auto-listen/inline VID:PID clutter while keeping core info & zero overflow', async () => {
    await client.newSession({
      clearStorage: true,
      width: 1380,
      height: 880,
      hidScenario: { devices: [DEFAULT_AE64_DEVICE] },
    });
    await waitConnectedHomeReady(client);
    await applyTestWallpaper(client);

    const inspectHome = async (label) => {
      const audit = await client.eval(() => {
        const bodyText = document.body?.innerText || '';
        const card = document.querySelector('.home-device-card');
        const cardText = card?.innerText || '';
        const nameEl = document.querySelector('.device-card-name');
        const enterBtn = card
          ? Array.from(card.querySelectorAll('button')).find((b) =>
              /进入驱动|Open Driver|Enter Driver|設定画面へ/i.test(b.innerText || '')
            )
          : null;

        return {
          bodyText,
          cardText,
          hasName: Boolean(nameEl && nameEl.getBoundingClientRect().width > 0),
          hasStatus: /已连接|Connected|接続済み/i.test(cardText),
          hasRate: /Hz/i.test(cardText),
          hasEnterBtn: Boolean(enterBtn && enterBtn.getBoundingClientRect().width > 0),
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
        };
      });

      assert.equal(
        audit.bodyText.includes('您可在 Windows 与 macOS'),
        false,
        `${label}: verbose cross-platform footer sentence must be removed`
      );
      assert.equal(
        audit.bodyText.includes('自主监听运行中'),
        false,
        `${label}: cluttered inline "自主监听运行中" badge must be removed`
      );
      assert.equal(
        /0x1ca6\s*:\s*0x300d/i.test(audit.cardText),
        false,
        `${label}: raw inline VID:PID hex "0x1ca6:0x300d" must not clutter Home card body`
      );
      assert.equal(audit.hasName, true, `${label}: .device-card-name must remain visible`);
      assert.equal(audit.hasStatus, true, `${label}: connection status must remain visible`);
      assert.equal(audit.hasRate, true, `${label}: polling rate (Hz) must remain visible`);
      assert.equal(audit.hasEnterBtn, true, `${label}: Enter Driver CTA button must remain visible`);
      assert.ok(
        audit.scrollW <= audit.clientW + 2,
        `${label}: expected zero horizontal overflow (scrollWidth=${audit.scrollW}, clientWidth=${audit.clientW})`
      );
    };

    await inspectHome('Home 1380x880');
    await client.resize(1260, 800);
    await waitFrames(client, 180);
    await inspectHome('Home 1260x800');

    assertNoHarnessErrors(await client.getTelemetry(), 'R6-01');
  });
});
