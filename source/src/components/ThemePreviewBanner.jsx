import React, { useMemo } from 'react';
import Rog20thEmblem from './Rog20thEmblem.jsx';
import { sanitizeThemeDataImageUrl, sanitizeThemeSvgMarkup } from '../theme/themeSchema.js';
import { GlassEffectContainer, GlassButton } from './ui/LiquidGlass3Primitives.jsx';

const OFFICIAL_BANNER_META = {
  'minimal-optics': {
    tagline: 'MINIMAL OPTICS',
    mode: 'auto',
    canvasLight:
      'linear-gradient(135deg, #F4F5F7 0%, #FFFFFF 55%, #EBEEF3 100%)',
    canvasDark:
      'linear-gradient(135deg, #111318 0%, #191C22 55%, #21252D 100%)',
  },
  'astraflux-default': {
    tagline: 'GLASS 2.0',
    mode: 'auto',
    canvasLight:
      'radial-gradient(circle at 18% 24%, rgba(96, 165, 250, 0.42), transparent 52%), radial-gradient(circle at 82% 78%, rgba(167, 139, 250, 0.34), transparent 54%), linear-gradient(135deg, #E2ECFF 0%, #EEF2FA 52%, #E5DEFF 100%)',
    canvasDark:
      'radial-gradient(circle at 18% 24%, rgba(79, 116, 255, 0.38), transparent 52%), radial-gradient(circle at 84% 76%, rgba(129, 140, 248, 0.28), transparent 54%), linear-gradient(135deg, #0A1224 0%, #101B33 55%, #171535 100%)',
  },
  'bento-white-studio': {
    tagline: 'BENTO STUDIO',
    mode: 'light',
    canvasLight: 'linear-gradient(135deg, #EEF2F7 0%, #F8FAFC 55%, #E7ECF4 100%)',
    canvasDark: 'linear-gradient(135deg, #EEF2F7 0%, #F8FAFC 55%, #E7ECF4 100%)',
  },
  'midnight-slate': {
    tagline: 'MIDNIGHT SLATE',
    mode: 'dark',
    canvasLight:
      'radial-gradient(circle at 22% 20%, rgba(56, 189, 248, 0.26), transparent 55%), linear-gradient(135deg, #090F1D 0%, #111C31 60%, #17253D 100%)',
    canvasDark:
      'radial-gradient(circle at 22% 20%, rgba(56, 189, 248, 0.26), transparent 55%), linear-gradient(135deg, #090F1D 0%, #111C31 60%, #17253D 100%)',
  },
  'graphite-pro': {
    tagline: 'GRAPHITE PRO',
    mode: 'dark',
    canvasLight:
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 14px), linear-gradient(135deg, #0E0F12 0%, #181A1F 65%, #201C14 100%)',
    canvasDark:
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 14px), linear-gradient(135deg, #0E0F12 0%, #181A1F 65%, #201C14 100%)',
  },
  'warm-paper': {
    tagline: 'WARM PAPER',
    mode: 'light',
    canvasLight:
      'radial-gradient(circle at 82% 25%, rgba(217, 119, 6, 0.16), transparent 52%), linear-gradient(135deg, #F6F1E7 0%, #EFE8DC 60%, #EAE0D0 100%)',
    canvasDark:
      'radial-gradient(circle at 82% 25%, rgba(217, 119, 6, 0.16), transparent 52%), linear-gradient(135deg, #F6F1E7 0%, #EFE8DC 60%, #EAE0D0 100%)',
  },
};

function getThemeRadiusPx(radiusScale) {
  if (radiusScale === 'sharp') return { outer: 4, window: 3, key: 2, pill: 3 };
  if (radiusScale === 'pill') return { outer: 14, window: 10, key: 5, pill: 999 };
  return { outer: 10, window: 7, key: 4, pill: 999 };
}

export default function ThemePreviewBanner({
  theme,
  resolvedColorMode = 'dark',
  className = '',
  onApply = null,
  onCancel = null,
  applyLabel = '应用',
  cancelLabel = '取消',
}) {
  const themeId = theme?.meta?.id || '';
  const radiusScale = theme?.style?.radiusScale || 'apple';
  const radii = getThemeRadiusPx(radiusScale);

  const safeCustomSvg = useMemo(
    () => (theme?.preview?.bannerSvg ? sanitizeThemeSvgMarkup(theme.preview.bannerSvg) : ''),
    [theme?.preview?.bannerSvg]
  );

  const safeCustomDataUrl = useMemo(
    () => (theme?.preview?.bannerDataUrl ? sanitizeThemeDataImageUrl(theme.preview.bannerDataUrl) : ''),
    [theme?.preview?.bannerDataUrl]
  );

  // Priority 1: Developer-supplied custom SVG or image preview banner inside .af-theme.json
  if (safeCustomSvg || safeCustomDataUrl) {
    const tagline = theme?.preview?.tagline || '';
    const badge = theme?.preview?.badge || '';
    const svgHasOwnText = Boolean(safeCustomSvg && /<text\b/i.test(safeCustomSvg));
    const showOverlayLabels = !svgHasOwnText && (tagline || badge);
    return (
      <div
        className={`relative h-16 overflow-hidden border border-[var(--border-hairline)] select-none ${className}`}
        style={{ borderRadius: `${radii.outer}px` }}
        data-theme-preview-banner={themeId}
        data-theme-preview-source={safeCustomSvg ? 'custom-svg' : 'custom-image'}
      >
        {safeCustomSvg ? (
          <div
            className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block [&>svg]:object-cover"
            dangerouslySetInnerHTML={{ __html: safeCustomSvg }}
          />
        ) : (
          <img
            src={safeCustomDataUrl}
            alt={theme?.meta?.name || 'Theme preview'}
            className="w-full h-full object-cover block"
          />
        )}
        {showOverlayLabels && (
          <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 flex items-center justify-end gap-1.5 bg-gradient-to-t from-black/55 to-transparent pointer-events-none">
            {badge && (
              <span className="px-1.5 py-0.5 text-[9px] font-mono tracking-wider uppercase bg-black/50 text-white/90 border border-white/20 rounded-sm">
                {badge}
              </span>
            )}
            {tagline && (
              <span className="text-[10px] font-mono tracking-[0.18em] text-white/90 uppercase drop-shadow">
                {tagline}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // Priority 2: ROG 20th Anniversary Bespoke Chamfered Black-Gold Banner
  if (themeId === 'rog-20th-anniversary') {
    return (
      <div
        className={`relative h-16 px-3 flex items-center justify-between overflow-hidden border border-[#DFB96A]/40 select-none ${className}`}
        style={{
          background:
            'radial-gradient(circle at 88% 92%, rgba(216,175,90,0.16), transparent 54%), linear-gradient(135deg, #0D0D0E 0%, #121213 62%, #181612 100%)',
          clipPath:
            'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
        }}
        data-theme-preview-banner={themeId}
        data-theme-preview-source="builtin-rog"
      >
        <div
          className="pointer-events-none absolute top-0 right-0 w-3 h-3 border-t border-r border-[#DFB96A]/65"
          aria-hidden="true"
        />
        <Rog20thEmblem className="w-24 h-12 shrink-0" />
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[10px] font-mono tracking-[0.22em] text-[#DFB96A]/90 uppercase">
            20TH // MECH
          </span>
          <span className="text-[9px] font-mono tracking-[0.14em] text-[#A89A78]/70 uppercase">
            OBSIDIAN GOLD
          </span>
        </div>
      </div>
    );
  }

  // Priority 3: High-craft miniature UI preview tailored to each official or custom theme
  const officialMeta = OFFICIAL_BANNER_META[themeId] || null;
  const previewMode =
    officialMeta?.mode === 'light' || officialMeta?.mode === 'dark'
      ? officialMeta.mode
      : theme?.colorMode === 'light' || theme?.colorMode === 'dark'
      ? theme.colorMode
      : resolvedColorMode === 'dark'
      ? 'dark'
      : 'light';

  const isDarkPreview = previewMode === 'dark';
  const pal = (isDarkPreview ? theme?.palette?.dark : theme?.palette?.light) || theme?.palette?.light || {};
  const accent = pal.accent || '#3C61F2';
  const accentText = pal.accentText || '#FFFFFF';
  const surfaceCanvas = pal.surfaceCanvas || (isDarkPreview ? '#141416' : '#EBEDF0');
  const surfaceCard = pal.surfaceCard || (isDarkPreview ? '#1C1C1F' : '#FFFFFF');
  const surfaceElevated = pal.surfaceElevated || (isDarkPreview ? '#26262A' : '#F5F6F8');
  const textPrimary = pal.textPrimary || (isDarkPreview ? '#EDEDEF' : '#1A1C1F');
  const textMuted = pal.textMuted || (isDarkPreview ? '#8E93A0' : '#6B7280');
  const borderHairline = pal.borderHairline || (isDarkPreview ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)');

  const stylePreset = theme?.style?.preset || 'liquid-glass-2';
  const isLiquidGlass3 = stylePreset === 'liquid-glass-3';
  const isGlass = isLiquidGlass3 || stylePreset === 'liquid-glass-2' || stylePreset === 'apple-glass';
  const sidebarIndicator = theme?.components?.sidebar?.activeIndicator || 'pill';
  const keycapStyle = theme?.components?.keycap?.style || 'apple-soft';
  const tabsVariant = theme?.components?.tabs?.variant || 'pill';
  const effectiveRadii = isLiquidGlass3
    ? { outer: 14, window: 10, key: 4, pill: 999 }
    : radii;

  const canvasBackground = officialMeta
    ? isDarkPreview
      ? officialMeta.canvasDark
      : officialMeta.canvasLight
    : isGlass
    ? `radial-gradient(circle at 20% 25%, ${accent}38, transparent 58%), radial-gradient(circle at 82% 78%, ${accent}22, transparent 55%), linear-gradient(135deg, ${surfaceCanvas} 0%, ${surfaceElevated} 100%)`
    : `linear-gradient(135deg, ${surfaceCanvas} 0%, ${surfaceElevated} 100%)`;

  const cardBg = isLiquidGlass3
    ? isDarkPreview
      ? 'rgba(0, 0, 0, 0.22)'
      : 'rgba(255, 255, 255, 0.72)'
    : isGlass
    ? isDarkPreview
      ? `color-mix(in srgb, ${surfaceCard} 76%, transparent)`
      : `color-mix(in srgb, ${surfaceCard} 78%, transparent)`
    : surfaceCard;

  const tagline =
    theme?.preview?.tagline ||
    officialMeta?.tagline ||
    (stylePreset === 'liquid-glass-3'
      ? 'GLASS 3.0'
      : stylePreset === 'liquid-glass-2'
      ? 'GLASS 2.0'
      : stylePreset === 'compact-pro'
      ? 'COMPACT PRO'
      : stylePreset === 'solid-clean'
      ? 'SOLID STUDIO'
      : 'APPLE GLASS');

  const subTag =
    theme?.preview?.badge ||
    `${radiusScale.toUpperCase()} · ${isDarkPreview ? 'DARK' : 'LIGHT'}`;
  const hasActionButtons = typeof onApply === 'function' || typeof onCancel === 'function';

  return (
    <div
      className={`relative h-16 px-2.5 py-2 flex items-center justify-between gap-2.5 overflow-hidden select-none ${className}`}
      style={{
        background: canvasBackground,
        borderRadius: `${effectiveRadii.outer}px`,
        border: isLiquidGlass3
          ? isDarkPreview
            ? '0.75px solid rgba(255,255,255,0.16)'
            : '0.75px solid rgba(15,23,42,0.10)'
          : `1px solid ${borderHairline}`,
      }}
      data-theme-preview-banner={themeId || 'custom'}
      data-theme-preview-source={officialMeta ? 'builtin-ui' : 'dynamic-ui'}
      data-theme-style-preset={stylePreset}
    >
      {/* Subtle glass top specular edge */}
      {isGlass && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
          style={{
            background: isDarkPreview
              ? isLiquidGlass3
                ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.38), transparent)'
                : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.32), transparent)'
              : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.85), transparent)',
          }}
        />
      )}

      {/* Miniature HUB Window UI Preview */}
      <div
        data-lg3-surface={isLiquidGlass3 ? 'inset' : undefined}
        className="relative flex items-stretch gap-1.5 w-[58%] h-full p-1.5 shrink-0"
        style={{
          background: cardBg,
          borderRadius: `${effectiveRadii.window}px`,
          border: isLiquidGlass3
            ? isDarkPreview
              ? '0.5px solid rgba(255,255,255,0.09)'
              : '0.5px solid rgba(15,23,42,0.08)'
            : `1px solid ${borderHairline}`,
          boxShadow: isLiquidGlass3
            ? 'none'
            : isGlass
            ? isDarkPreview
              ? 'inset 0 1px 0 rgba(255,255,255,0.14), 0 4px 12px -4px rgba(0,0,0,0.45)'
              : 'inset 0 1px 0 rgba(255,255,255,0.85), 0 4px 12px -4px rgba(15,23,42,0.12)'
            : isDarkPreview
            ? '0 2px 6px rgba(0,0,0,0.35)'
            : '0 2px 6px rgba(15,23,42,0.06)',
        }}
      >
        {/* Mini Sidebar */}
        <div
          className="w-7 flex flex-col justify-center gap-1 pr-1"
          style={{ borderRight: `1px solid ${borderHairline}` }}
        >
          <div
            className="relative h-2 w-full flex items-center"
            style={{
              background:
                sidebarIndicator === 'left-bar'
                  ? `color-mix(in srgb, ${accent} 22%, transparent)`
                  : sidebarIndicator === 'soft-pill'
                  ? `color-mix(in srgb, ${accent} 26%, transparent)`
                  : accent,
              borderRadius: `${sidebarIndicator === 'left-bar' ? 2 : Math.min(radii.pill, 4)}px`,
            }}
          >
            {sidebarIndicator === 'left-bar' && (
              <span
                className="w-[2px] h-full rounded-full"
                style={{ backgroundColor: accent }}
              />
            )}
          </div>
          <div
            className="h-1.5 w-4/5 rounded-sm opacity-45"
            style={{ backgroundColor: textMuted }}
          />
          <div
            className="h-1.5 w-3/5 rounded-sm opacity-30"
            style={{ backgroundColor: textMuted }}
          />
        </div>

        {/* Mini Main Stage (Header Tab + 4 Keycaps + Accent Bar) */}
        <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
          {/* Mini Header / Tab */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <span
                className="h-1.5 w-5 block"
                style={{
                  backgroundColor: tabsVariant === 'underline' ? textPrimary : accent,
                  borderRadius: `${tabsVariant === 'underline' ? 1 : radii.pill}px`,
                  borderBottom: tabsVariant === 'underline' ? `1.5px solid ${accent}` : 'none',
                }}
              />
              <span
                className="h-1.5 w-3.5 block opacity-35"
                style={{
                  backgroundColor: textMuted,
                  borderRadius: `${Math.min(radii.pill, 3)}px`,
                }}
              />
            </div>
            <span
              className="w-2.5 h-1.5 block shrink-0"
              style={{
                backgroundColor: accent,
                borderRadius: `${radii.pill}px`,
              }}
            />
          </div>

          {/* Mini 4-Key Row */}
          <div className="grid grid-cols-4 gap-1">
            {[0, 1, 2, 3].map((idx) => {
              const activeKey = idx === 1;
              return (
                <div
                  key={idx}
                  className="h-3.5 flex items-center justify-center text-[6px] font-mono font-bold leading-none"
                  style={{
                    backgroundColor: activeKey ? accent : surfaceElevated,
                    color: activeKey ? accentText : textPrimary,
                    borderRadius: `${radii.key}px`,
                    border: `1px solid ${activeKey ? accent : borderHairline}`,
                    boxShadow:
                      keycapStyle === 'mechanical-bevel'
                        ? isDarkPreview
                          ? '0 1.5px 0 rgba(0,0,0,0.65)'
                          : '0 1.5px 0 rgba(15,23,42,0.18)'
                        : 'none',
                  }}
                >
                  {['W', 'A', 'S', 'D'][idx]}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Identity Tagline + Palette Swatches (or LG3 Apply/Cancel GlassEffectContainer) */}
      <div className="flex-1 min-w-0 flex flex-col items-end justify-center gap-1">
        {hasActionButtons ? (
          <GlassEffectContainer spacing={8} className="shrink-0">
            {typeof onCancel === 'function' && (
              <GlassButton
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancel();
                }}
              >
                {cancelLabel}
              </GlassButton>
            )}
            {typeof onApply === 'function' && (
              <GlassButton
                variant="primary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onApply();
                }}
              >
                {applyLabel}
              </GlassButton>
            )}
          </GlassEffectContainer>
        ) : (
          <>
            <span
              className={`text-[10px] font-mono font-semibold tracking-[0.14em] uppercase truncate max-w-full ${
                isLiquidGlass3 ? 'lg3-glass-text-shadow' : ''
              }`}
              style={{ color: textPrimary }}
            >
              {tagline}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className="text-[8.5px] font-mono tracking-wider uppercase truncate opacity-75"
                style={{ color: textMuted }}
              >
                {subTag}
              </span>
              {isLiquidGlass3 ? (
                <GlassEffectContainer spacing={4} className="shrink-0">
                  <span
                    className="h-2.5 w-4 rounded-full"
                    style={{
                      background: isDarkPreview ? 'rgba(255,255,255,0.92)' : accent,
                      boxShadow: isDarkPreview
                        ? '0 0 6px rgba(255,255,255,0.28)'
                        : `0 0 6px ${accent}44`,
                    }}
                  />
                  <span
                    className="h-2.5 w-3 rounded-full"
                    style={{
                      background: isDarkPreview ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.72)',
                      border: isDarkPreview
                        ? '0.5px solid rgba(255,255,255,0.24)'
                        : '0.5px solid rgba(15,23,42,0.14)',
                    }}
                  />
                </GlassEffectContainer>
              ) : (
                <div className="flex items-center gap-0.5 shrink-0">
                  <span
                    className="w-2 h-2 rounded-full border border-black/15"
                    style={{ backgroundColor: accent }}
                  />
                  <span
                    className="w-2 h-2 rounded-full border border-black/15"
                    style={{ backgroundColor: surfaceCard }}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
