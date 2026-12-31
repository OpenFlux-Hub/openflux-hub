const DEFAULT_WINDOW_WIDTH_1080P = 1400;
const DEFAULT_WINDOW_HEIGHT_1080P = 900;
const BASE_WORK_AREA_WIDTH = 1920;
const BASE_WORK_AREA_HEIGHT = 1040;
const MAX_DEFAULT_WINDOW_WIDTH = 1680;
const MAX_DEFAULT_WINDOW_HEIGHT = 1080;
const BASE_MIN_WIDTH = 1024;
const BASE_MIN_HEIGHT = 680;

/**
 * Compute initial BrowserWindow dimensions from the primary display workAreaSize.
 * - 1080p @ 100% (or 4K @ 200%) yields exact 1400 x 900.
 * - Larger logical workspaces scale gently up to 1680 x 1080.
 * - Smaller logical workspaces (e.g. 1080p @ 125%/150%, 1366x768) fit inside 90% of workArea
 *   without overflowing off-screen or clipping behind the taskbar.
 */
function computeInitialWindowBounds(workArea = {}) {
  const rawW = Number(workArea?.width);
  const rawH = Number(workArea?.height);
  const workW = Number.isFinite(rawW) && rawW > 0 ? Math.floor(rawW) : BASE_WORK_AREA_WIDTH;
  const workH = Number.isFinite(rawH) && rawH > 0 ? Math.floor(rawH) : BASE_WORK_AREA_HEIGHT;

  const maxW = Math.max(640, Math.floor(workW * 0.94));
  const maxH = Math.max(480, Math.floor(workH * 0.94));
  const minWidth = Math.min(BASE_MIN_WIDTH, maxW);
  const minHeight = Math.min(BASE_MIN_HEIGHT, maxH);

  let width = DEFAULT_WINDOW_WIDTH_1080P;
  let height = DEFAULT_WINDOW_HEIGHT_1080P;

  const isBase1080p =
    Math.abs(workW - BASE_WORK_AREA_WIDTH) <= 48 && workH >= 960 && workH <= 1080;

  if (!isBase1080p) {
    const rawScaleW = workW / BASE_WORK_AREA_WIDTH;
    const rawScaleH = workH / BASE_WORK_AREA_HEIGHT;
    const upScale = Math.min(rawScaleW, rawScaleH);

    if (upScale > 1.03) {
      const scale = Math.min(1.2, upScale);
      width = Math.min(MAX_DEFAULT_WINDOW_WIDTH, Math.round(DEFAULT_WINDOW_WIDTH_1080P * scale));
      height = Math.min(MAX_DEFAULT_WINDOW_HEIGHT, Math.round(DEFAULT_WINDOW_HEIGHT_1080P * scale));
    } else {
      const maxFitW = Math.floor(workW * 0.90);
      const maxFitH = Math.floor(workH * 0.90);
      width = Math.min(DEFAULT_WINDOW_WIDTH_1080P, maxFitW);
      height = Math.min(DEFAULT_WINDOW_HEIGHT_1080P, maxFitH);
    }
  }

  const finalWidth = Math.max(minWidth, Math.min(Math.min(MAX_DEFAULT_WINDOW_WIDTH, maxW), width));
  const finalHeight = Math.max(minHeight, Math.min(Math.min(MAX_DEFAULT_WINDOW_HEIGHT, maxH), height));

  return {
    width: finalWidth,
    height: finalHeight,
    minWidth,
    minHeight,
  };
}

module.exports = {
  DEFAULT_WINDOW_WIDTH_1080P,
  DEFAULT_WINDOW_HEIGHT_1080P,
  BASE_WORK_AREA_WIDTH,
  BASE_WORK_AREA_HEIGHT,
  MAX_DEFAULT_WINDOW_WIDTH,
  MAX_DEFAULT_WINDOW_HEIGHT,
  computeInitialWindowBounds,
};
