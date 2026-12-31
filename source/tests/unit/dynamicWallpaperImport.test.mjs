import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DYNAMIC_WALLPAPERS,
  DYNAMIC_WALLPAPER_MAP,
  resolveWebglFragmentSource,
  buildSvgWallpaperMarkup,
} from '../../src/theme/dynamicWallpapers.js';
import {
  DEPRECATED_BUILTIN_WALLPAPER_IDS,
  WALLPAPER_PRESETS,
  normalizeWallpaperMeta,
  parseDynamicWallpaperManifest,
  sanitizeSvgMarkup,
  validateWallpaperFile,
} from '../../src/theme/wallpaperStorage.js';

describe('Dynamic wallpaper pruning and custom SVG/WebGL/HTML import', () => {
  it('removes af-gl-iris-sheets and af-gl-astraflux-lenses and migrates legacy slots safely', () => {
    assert.equal(DYNAMIC_WALLPAPERS.length, 23);
    assert.equal(DYNAMIC_WALLPAPER_MAP['af-gl-iris-sheets'], undefined);
    assert.equal(DYNAMIC_WALLPAPER_MAP['af-gl-astraflux-lenses'], undefined);
    assert.ok(DEPRECATED_BUILTIN_WALLPAPER_IDS.has('af-gl-iris-sheets'));
    assert.ok(DEPRECATED_BUILTIN_WALLPAPER_IDS.has('af-gl-astraflux-lenses'));
    assert.equal(WALLPAPER_PRESETS.some((p) => p.id === 'af-gl-iris-sheets'), false);

    const fallbackLight = normalizeWallpaperMeta({ id: 'af-gl-iris-sheets' }, 'light');
    const fallbackDark = normalizeWallpaperMeta({ id: 'af-gl-astraflux-lenses' }, 'dark');
    assert.equal(fallbackLight.id, 'af-ripple-aurora-mist');
    assert.equal(fallbackDark.id, 'af-ripple-obsidian-flux');
  });

  it('sanitizes SVG markup against XSS vectors while keeping vector geometry intact', () => {
    const dirty =
      '<svg viewBox="0 0 100 100" onload="alert(1)"><script>evil()</script><foreignObject><div>x</div></foreignObject><a href="javascript:alert(2)"><rect width="100" height="100" fill="#123456" onclick="hack()"/></a></svg>';
    const clean = sanitizeSvgMarkup(dirty);
    assert.ok(clean.includes('<svg'));
    assert.ok(clean.includes('<rect width="100" height="100" fill="#123456"'));
    assert.ok(clean.includes('preserveAspectRatio="xMidYMid slice"'));
    assert.equal(/<script|onload|onclick|javascript:|<foreignObject/i.test(clean), false);
    assert.equal(buildSvgWallpaperMarkup({ svgMarkup: clean }), clean);
  });

  it('validates and parses WebGL/SVG/CanvasRipple/InteractiveHTML wallpaper manifests', () => {
    const webgl = parseDynamicWallpaperManifest(
      JSON.stringify({
        name: 'Custom Lens',
        engine: 'webgl-optics',
        mode: 'dark',
        frag: 'void main() { gl_FragColor = vec4(u_mouse, 0.5, 1.0); }',
      })
    );
    assert.equal(webgl.engine, 'webgl-optics');
    assert.match(resolveWebglFragmentSource(webgl.frag), /uniform vec2 u_res/);

    const fullShader = 'precision mediump float;\nuniform vec2 u_res;\nvoid main() { gl_FragColor = vec4(1.0); }';
    assert.equal(resolveWebglFragmentSource(fullShader), fullShader);

    assert.throws(
      () => parseDynamicWallpaperManifest(JSON.stringify({ engine: 'webgl-optics', frag: 'invalid' })),
      /void main/
    );
  });

  it('accepts dynamic wallpaper extensions and rejects invalid files', () => {
    assert.equal(validateWallpaperFile({ name: 'waves.svg', type: 'image/svg+xml', size: 1024 }).valid, true);
    assert.equal(
      validateWallpaperFile({ name: 'prism.af-wallpaper.json', type: 'application/json', size: 2048 }).valid,
      true
    );
    assert.equal(validateWallpaperFile({ name: 'particles.html', type: 'text/html', size: 4096 }).valid, true);
    assert.equal(validateWallpaperFile({ name: 'malware.exe', type: '', size: 100 }).valid, false);
    assert.equal(
      validateWallpaperFile({ name: 'huge.html', type: 'text/html', size: 5 * 1024 * 1024 }).valid,
      false
    );
  });
});
