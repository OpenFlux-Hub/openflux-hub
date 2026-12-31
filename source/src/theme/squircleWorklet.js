let workletInitialized = false;
let workletRegisteredPromise = null;

export function buildSquircleWorkletSource() {
  return `
function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function parseLength(propVal, fallback) {
  if (!propVal) return fallback;
  const raw = String(propVal).trim();
  if (!raw) return fallback;
  const num = parseFloat(raw);
  if (!Number.isFinite(num)) return fallback;
  if (raw.endsWith('rem')) return num * 16;
  return num;
}

function parseColor(propVal, fallback) {
  if (!propVal) return fallback;
  const raw = String(propVal).trim();
  return raw || fallback;
}

function traceSquirclePath(ctx, x0, y0, w, h, rawR, smooth) {
  const halfMin = Math.min(w, h) / 2;
  const r = clamp(rawR, 0, halfMin);
  if (r <= 0.5) {
    ctx.beginPath();
    ctx.rect(x0, y0, w, h);
    ctx.closePath();
    return;
  }

  const sMax = Math.max(0, halfMin / r - 1);
  const s = clamp(smooth, 0, Math.min(1, sMax));

  ctx.beginPath();
  if (s <= 0.01) {
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x0 + w - r, y0);
    ctx.arc(x0 + w - r, y0 + r, r, -Math.PI / 2, 0, false);
    ctx.lineTo(x0 + w, y0 + h - r);
    ctx.arc(x0 + w - r, y0 + h - r, r, 0, Math.PI / 2, false);
    ctx.lineTo(x0 + r, y0 + h);
    ctx.arc(x0 + r, y0 + h - r, r, Math.PI / 2, Math.PI, false);
    ctx.lineTo(x0, y0 + r);
    ctx.arc(x0 + r, y0 + r, r, Math.PI, 1.5 * Math.PI, false);
    ctx.closePath();
    return;
  }

  const x1 = x0 + w;
  const y1 = y0 + h;
  const p = Math.min(halfMin, (1 + s) * r);
  const theta = (Math.PI / 4) * s;
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const L2 = r * Math.tan(theta / 2);
  const d12 = (3 * L2 * L2) / (2 * r * sinT);
  const dx3 = r * (1 - sinT);
  const dy3 = r * (1 - cosT);
  const seg = L2 * cosT;

  // Start at top edge after top-left shoulder
  ctx.moveTo(x0 + p, y0);

  // Top-right corner
  ctx.lineTo(x1 - p, y0);
  const trP2x = x1 - dx3 - seg;
  ctx.bezierCurveTo(trP2x - d12, y0, trP2x, y0, x1 - dx3, y0 + dy3);
  ctx.arc(x1 - r, y0 + r, r, -Math.PI / 2 + theta, -theta, false);
  const trQ1y = y0 + dx3 + seg;
  ctx.bezierCurveTo(x1, trQ1y, x1, trQ1y + d12, x1, y0 + p);

  // Bottom-right corner
  ctx.lineTo(x1, y1 - p);
  const brP2y = y1 - dx3 - seg;
  ctx.bezierCurveTo(x1, brP2y - d12, x1, brP2y, x1 - dy3, y1 - dx3);
  ctx.arc(x1 - r, y1 - r, r, theta, Math.PI / 2 - theta, false);
  const brQ1x = x1 - dx3 - seg;
  ctx.bezierCurveTo(brQ1x, y1, brQ1x - d12, y1, x1 - p, y1);

  // Bottom-left corner
  ctx.lineTo(x0 + p, y1);
  const blP2x = x0 + dx3 + seg;
  ctx.bezierCurveTo(blP2x + d12, y1, blP2x, y1, x0 + dx3, y1 - dy3);
  ctx.arc(x0 + r, y1 - r, r, Math.PI / 2 + theta, Math.PI - theta, false);
  const blQ1y = y1 - dx3 - seg;
  ctx.bezierCurveTo(x0, blQ1y, x0, blQ1y - d12, x0, y1 - p);

  // Top-left corner
  ctx.lineTo(x0, y0 + p);
  const tlP2y = y0 + dx3 + seg;
  ctx.bezierCurveTo(x0, tlP2y + d12, x0, tlP2y, x0 + dy3, y0 + dx3);
  ctx.arc(x0 + r, y0 + r, r, Math.PI + theta, 1.5 * Math.PI - theta, false);
  const tlQ1x = x0 + dx3 + seg;
  ctx.bezierCurveTo(tlQ1x, y0, tlQ1x + d12, y0, x0 + p, y0);

  ctx.closePath();
}

registerPaint('af-squircle', class {
  static get inputProperties() {
    return ['--squircle-radius', '--squircle-smooth'];
  }
  paint(ctx, geom, properties) {
    const r = parseLength(properties.get('--squircle-radius'), 24);
    const smooth = clamp(parseLength(properties.get('--squircle-smooth'), 0.6), 0, 1);
    traceSquirclePath(ctx, 0, 0, geom.width, geom.height, r, smooth);
    ctx.fillStyle = '#000';
    ctx.fill();
  }
});

registerPaint('af-squircle-border', class {
  static get inputProperties() {
    return [
      '--squircle-radius',
      '--squircle-smooth',
      '--squircle-border-width',
      '--squircle-border-color',
      '--squircle-rim-color',
    ];
  }
  paint(ctx, geom, properties) {
    const w = geom.width;
    const h = geom.height;
    if (w <= 1 || h <= 1) return;
    const bw = clamp(parseLength(properties.get('--squircle-border-width'), 1), 0, 6);
    if (bw <= 0) return;

    const r = parseLength(properties.get('--squircle-radius'), 24);
    const smooth = clamp(parseLength(properties.get('--squircle-smooth'), 0.6), 0, 1);
    const borderColor = parseColor(properties.get('--squircle-border-color'), 'rgba(255, 255, 255, 0.18)');
    const rimColor = parseColor(properties.get('--squircle-rim-color'), 'transparent');

    const inset = bw / 2;
    traceSquirclePath(
      ctx,
      inset,
      inset,
      Math.max(0, w - bw),
      Math.max(0, h - bw),
      Math.max(0, r - inset),
      smooth
    );
    ctx.lineWidth = bw;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    if (rimColor && rimColor !== 'transparent' && rimColor !== 'none') {
      const grad = ctx.createLinearGradient(0, 0, 0, Math.min(h, Math.max(24, r * 1.4)));
      grad.addColorStop(0, rimColor);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = bw;
      ctx.stroke();
    }
  }
});
`;
}

export function initSquircleWorklet() {
  if (workletInitialized) return workletRegisteredPromise || true;
  if (typeof CSS === 'undefined' || !CSS.paintWorklet || typeof CSS.paintWorklet.addModule !== 'function') {
    return false;
  }
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }

  workletInitialized = true;
  try {
    const blob = new Blob([buildSquircleWorkletSource()], { type: 'application/javascript' });
    const moduleUrl = URL.createObjectURL(blob);
    workletRegisteredPromise = Promise.resolve(CSS.paintWorklet.addModule(moduleUrl))
      .then(() => {
        if (typeof document !== 'undefined' && document.documentElement) {
          document.documentElement.classList.add('af-squircle-ready');
          document.documentElement.dataset.squircleWorklet = 'ready';
        }
        return true;
      })
      .catch(() => false)
      .finally(() => {
        try {
          URL.revokeObjectURL(moduleUrl);
        } catch {}
      });
    return workletRegisteredPromise;
  } catch {
    workletInitialized = false;
    return false;
  }
}
