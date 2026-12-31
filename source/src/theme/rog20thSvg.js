/**
 * ROG 20th Anniversary — Precision Pure-Web SVG Vector Assets
 *
 * ViewBox: 0 0 400 212 (exact 1.887:1 aspect ratio of the official ROG 20th Anniversary mark):
 * - Hollow double-lined chamfered "2" and diagonally sliced "0" (uniform geometric stroke)
 * - Signature split 48.5° diagonal blade slash "/"
 * - Condensed "ANNIVERSARY" wordmark aligned beneath the "2"
 * - Sub-pixel smooth quadratic-Bezier ROG Eye ("大眼睛") nestled at lower-right
 *
 * Page Wallpaper (1920x1080):
 * - Faithful to the official Armoury Crate ROG 20th Anniversary matte obsidian backdrop:
 *   ultra-clean charcoal-obsidian canvas (#0E0E0F), full-bleed low-contrast tonal relief
 *   watermark of the 20th Anniversary emblem, and restrained bottom-right champagne-gold
 *   ambient glow with delicate concentric metallic contour arcs.
 */

export const ROG_20TH_VIEWBOX = '0 0 400 212';

/**
 * Hollow chamfered "2" outline polygon (uniform stroke-width ~ 5.2 in 400x212 viewBox).
 */
export const ROG_20TH_DIGIT_2_PATH =
  'M6.2,45.8 L96.8,45.8 L110.2,65.0 L110.2,113.6 L39.4,113.6 L39.4,143.1 L114.6,143.1 L101.4,163.8 L11.4,163.8 L11.4,94.5 L80.1,94.5 L80.1,65.0 L20.2,65.0 Z';

/**
 * Sliced hollow "0" outer & inner open paths meeting the 48.5° diagonal slash cleanly.
 */
export const ROG_20TH_DIGIT_0_OUTER_PATH =
  'M267.1,45.8 L140.2,45.8 L128.0,65.0 L128.0,143.1 L140.2,163.8 L162.9,163.8';

export const ROG_20TH_DIGIT_0_INNER_PATH =
  'M250.1,65.0 L156.0,65.0 L156.0,143.1 L181.2,143.1';

/**
 * Signature split diagonal blade slash "/" (slope dx/dy = -0.8832):
 * Upper blade cuts top-right of "0"; lower blade continues beneath "0" past ANNIVERSARY.
 */
export const ROG_20TH_SLASH_UPPER_PATH = 'M304.9,3.0 L234.2,83.0';
export const ROG_20TH_SLASH_LOWER_PATH = 'M181.2,143.1 L126.4,205.1';

/**
 * Sub-pixel smooth quadratic-Bezier ROG Eye ("大眼睛") — 3 clean closed contours.
 */
export const ROG_20TH_EYE_PATH =
  'M357.7,96.9Q370.4,95.6 374.5,95.6Q378.5,95.6 379.6,96.1Q380.7,96.7 379.4,98.2Q378.1,99.7 364.5,105.0Q350.8,110.3 336.9,117.9Q323.0,125.5 304.1,138.4Q285.2,151.4 272.1,161.7Q258.9,171.9 257.2,174.1Q255.4,176.2 254.8,179.1Q254.1,182.0 256.0,185.3Q257.9,188.6 260.9,192.0Q263.9,195.5 263.8,196.6Q263.7,197.7 261.9,197.4Q260.0,197.1 257.9,195.9Q255.8,194.7 251.1,190.3Q246.3,185.9 244.7,184.3Q243.1,182.7 237.4,174.4Q231.6,166.0 228.4,160.9Q225.2,155.8 224.8,153.9Q224.4,151.9 226.2,152.2Q228.1,152.6 232.4,154.7Q236.7,156.9 242.7,159.1Q248.7,161.4 251.1,161.0Q253.5,160.6 257.0,157.9Q260.5,155.2 265.4,150.1Q270.3,144.9 283.1,133.3Q295.8,121.6 301.6,117.0Q307.4,112.3 311.5,109.7Q315.7,107.0 320.8,105.0Q325.8,103.1 335.4,100.7Q344.9,98.2 357.7,96.9Z' +
  'M387.4,114.8Q391.1,114.4 392.2,114.7Q393.4,115.1 393.9,116.3Q394.5,117.6 393.7,119.2Q392.9,120.8 391.5,122.1Q390.1,123.5 387.1,125.3Q384.2,127.0 382.7,127.3Q381.2,127.5 379.6,128.6Q377.9,129.6 369.2,133.0Q360.4,136.4 337.2,147.9Q314.0,159.3 302.1,166.0Q290.1,172.7 286.5,175.2Q282.8,177.7 282.7,178.7Q282.5,179.6 283.1,180.1Q283.6,180.5 291.6,183.0Q299.6,185.4 305.9,186.7Q312.2,188.1 318.2,188.5Q324.2,188.9 326.7,188.4Q329.3,187.9 331.9,186.4Q334.5,185.0 338.6,181.3Q342.6,177.6 348.1,169.6Q353.6,161.5 354.1,159.2Q354.6,157.0 352.8,156.7Q351.0,156.5 340.1,159.7Q329.1,162.8 325.7,164.2Q322.3,165.6 320.4,165.5Q318.5,165.4 318.8,164.3Q319.0,163.2 322.4,161.2Q325.9,159.2 349.1,149.2Q372.3,139.1 377.6,137.0Q383.0,134.8 383.9,135.3Q384.8,135.8 384.4,138.1Q384.0,140.4 381.0,147.2Q378.0,154.0 371.4,165.4Q364.9,176.8 360.2,182.6Q355.6,188.3 352.5,191.4Q349.5,194.4 344.5,197.4Q339.4,200.4 337.5,200.7Q335.6,201.0 328.1,200.8Q320.7,200.6 310.6,198.6Q300.5,196.5 291.8,193.8Q283.1,191.2 273.8,187.1Q264.6,183.0 263.4,182.2Q262.3,181.4 262.5,179.8Q262.6,178.1 264.6,176.5Q266.5,174.9 284.4,163.3Q302.3,151.7 318.3,142.4Q334.3,133.1 343.7,128.5Q353.2,123.8 361.6,121.0Q370.1,118.2 376.9,116.7Q383.8,115.2 387.4,114.8Z' +
  'M196.3,146.2Q196.8,146.1 199.3,147.9Q201.9,149.6 215.2,161.5Q228.5,173.3 230.3,175.6Q232.1,177.8 232.1,178.5Q232.0,179.3 231.3,179.4Q230.7,179.5 226.1,177.9Q221.5,176.4 214.4,172.7Q207.2,169.0 205.0,166.4Q202.8,163.8 199.5,157.4Q196.1,151.0 195.7,149.3Q195.4,147.7 195.7,147.0Q195.9,146.3 196.3,146.2Z';

// Backwards-compatible combined path reference export
export const ROG_20TH_LOGO_PATH =
  ROG_20TH_DIGIT_2_PATH + ROG_20TH_EYE_PATH;

export function buildRog20thEmblemDefs(uid = 'rog20') {
  return `
    <linearGradient id="${uid}-gold-main" x1="8%" y1="0%" x2="92%" y2="100%">
      <stop offset="0%" stop-color="#F6DF9C" />
      <stop offset="35%" stop-color="#E5C068" />
      <stop offset="72%" stop-color="#CFA244" />
      <stop offset="100%" stop-color="#A87F2E" />
    </linearGradient>
    <linearGradient id="${uid}-relief-tone" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1E1E20" />
      <stop offset="56%" stop-color="#1A1918" />
      <stop offset="100%" stop-color="#24201A" />
    </linearGradient>
    <filter id="${uid}-gold-glow" x="-10%" y="-14%" width="120%" height="128%">
      <feDropShadow dx="0" dy="0" stdDeviation="2.6" flood-color="#DFB96A" flood-opacity="0.32" />
    </filter>
  `;
}

/**
 * Core 400x212 ROG 20th Anniversary "20 / Slash / ANNIVERSARY / ROG Eye" vector emblem group.
 * - `watermark: false`: Metallic champagne-gold emblem (theme manager cards & previews)
 * - `watermark: true`: Ultra-subtle matte obsidian relief tone (matching Armoury Crate 20th backdrop)
 */
export function buildRog20thEmblemGroup(uid = 'rog20', { watermark = false } = {}) {
  const colorRef = watermark ? `url(#${uid}-relief-tone)` : `url(#${uid}-gold-main)`;
  const glowAttr = watermark ? '' : ` filter="url(#${uid}-gold-glow)"`;
  const strokeWidth = watermark ? '5.4' : '5.2';

  return `
    <g id="${uid}-emblem"${glowAttr}>
      <path d="${ROG_20TH_DIGIT_2_PATH}" fill="none" stroke="${colorRef}" stroke-width="${strokeWidth}" stroke-linejoin="miter" stroke-miterlimit="6" />
      <path d="${ROG_20TH_DIGIT_0_OUTER_PATH}" fill="none" stroke="${colorRef}" stroke-width="${strokeWidth}" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="butt" />
      <path d="${ROG_20TH_DIGIT_0_INNER_PATH}" fill="none" stroke="${colorRef}" stroke-width="${strokeWidth}" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="butt" />
      <path d="${ROG_20TH_SLASH_UPPER_PATH}" fill="none" stroke="${colorRef}" stroke-width="${strokeWidth}" stroke-linecap="butt" />
      <path d="${ROG_20TH_SLASH_LOWER_PATH}" fill="none" stroke="${colorRef}" stroke-width="${strokeWidth}" stroke-linecap="butt" />
      <path d="${ROG_20TH_EYE_PATH}" fill="${colorRef}" fill-rule="nonzero" />
      <text
        x="11"
        y="192"
        fill="${colorRef}"
        font-family="Bahnschrift, 'Segoe UI', 'Noto Sans SC', sans-serif"
        font-size="13.8"
        font-weight="700"
        letter-spacing="1.45"
      >ANNIVERSARY</text>
    </g>
  `;
}

/**
 * Full 1920x1080 ROG 20th Anniversary Page Wallpaper (Armoury Crate 20th Anniversary Aesthetic).
 * - Pure matte obsidian charcoal backdrop (#0E0E0F -> #121213)
 * - Monumental full-canvas low-contrast matte charcoal relief of the 20th Anniversary emblem
 * - Restrained warm champagne-gold ambient glow & ultra-thin metallic contour arcs in bottom-right
 * - Zero cluttered HUD text, zero noisy stripes, maximum readability for dark UI panels
 */
export function buildRog20thWallpaperSvg(uid = 'af-rog20') {
  // Subtle concentric metallic contour arcs in the lower-right corner (Armoury Crate 20th signature)
  const brArcs = [220, 300, 385, 475, 570, 670, 775]
    .map(
      (r, idx) =>
        `<ellipse cx="1840" cy="1010" rx="${(r * 1.18).toFixed(0)}" ry="${(r * 0.88).toFixed(0)}" transform="rotate(-18 1840 1010)" stroke="#DFB96A" stroke-opacity="${(
          0.072 - idx * 0.0075
        ).toFixed(3)}" stroke-width="1" fill="none" />`
    )
    .join('\n    ');

  return `<svg id="${uid}-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block;">
  <defs>
    <linearGradient id="${uid}-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0D0D0E" />
      <stop offset="52%" stop-color="#111112" />
      <stop offset="100%" stop-color="#131210" />
    </linearGradient>

    <radialGradient id="${uid}-gold-br" cx="88%" cy="90%" r="48%">
      <stop offset="0%" stop-color="#D8AF5A" stop-opacity="0.095" />
      <stop offset="46%" stop-color="#A67E31" stop-opacity="0.032" />
      <stop offset="100%" stop-color="#0E0E0F" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="${uid}-top-soft" cx="24%" cy="14%" r="46%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.022" />
      <stop offset="100%" stop-color="#0E0E0F" stop-opacity="0" />
    </radialGradient>

    <linearGradient id="${uid}-beam" x1="0%" y1="0%" x2="100%" y2="20%">
      <stop offset="0%" stop-color="#F6E2A8" stop-opacity="0" />
      <stop offset="48%" stop-color="#DFB96A" stop-opacity="0.028" />
      <stop offset="52%" stop-color="#FFF2CC" stop-opacity="0.048" />
      <stop offset="56%" stop-color="#DFB96A" stop-opacity="0.022" />
      <stop offset="100%" stop-color="#F6E2A8" stop-opacity="0" />
    </linearGradient>

    ${buildRog20thEmblemDefs(uid)}
  </defs>

  <!-- 1. Pure Matte Obsidian Charcoal Base -->
  <rect width="1920" height="1080" fill="url(#${uid}-bg)" />

  <!-- 2. Monumental Matte Relief Watermark (exact Armoury Crate 20th composition) -->
  <g transform="translate(235, 118) scale(3.86)">
    ${buildRog20thEmblemGroup(uid, { watermark: true })}
  </g>

  <!-- 3. Restrained Bottom-Right Metallic Contour Arcs -->
  <g>
    ${brArcs}
  </g>

  <!-- 4. Subtle Ambient Champagne-Gold Bottom-Right Wash -->
  <g class="af-wp-ambient">
    <rect width="1920" height="1080" fill="url(#${uid}-top-soft)" />
    <rect width="1920" height="1080" fill="url(#${uid}-gold-br)" />
  </g>

  <!-- 5. Whisper-Quiet Sweeping Gold Sheen (auto-paused in concise / reduced-motion) -->
  <g class="af-wp-sheen">
    <polygon points="820,-120 1180,-120 550,1200 190,1200" fill="url(#${uid}-beam)" />
  </g>
</svg>`;
}
