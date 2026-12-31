/**
 * OpenFlux Hub - 动态任务栏电量图标渲染器（Main Process / CommonJS）
 *
 * 设计要点：
 * - 纯 Node.js（仅依赖内置 zlib）生成标准 32x32 RGBA PNG Buffer，零原生依赖、零 BGRA 通道错位
 * - 硬件真实性铁律：仅选取真实已连接、非模拟且上报合法整数电量 (0..100) 的无线设备
 * - 阈值色彩：充电中绿色（带右上闪电角标），<=15% 红色，<=30% 橙色，>30% 科技蓝/白
 */

const zlib = require('zlib');

const TRAY_BATTERY_THRESHOLDS = Object.freeze({
  warn: 30,
  critical: 15,
});

// 预计算 CRC32 查找表（用于标准 PNG chunk 校验）
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaToPng(rgba, width, height) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type: None
    rgba.copy(raw, rowStart + 1, y * stride, y * stride + stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function resolveBatteryVisualTone(percent, charging = false) {
  const safePct = Number.isFinite(Number(percent))
    ? Math.max(0, Math.min(100, Math.round(Number(percent))))
    : 0;
  if (charging === true) {
    return {
      level: 'charging',
      colorHex: '#22C55E',
      rgb: [34, 197, 94],
      accentRgb: [34, 197, 94],
      bgRgb: [15, 23, 42],
      borderRgb: [34, 197, 94],
    };
  }
  if (safePct <= TRAY_BATTERY_THRESHOLDS.critical) {
    return {
      level: 'critical',
      colorHex: '#EF4444',
      rgb: [239, 68, 68],
      accentRgb: [239, 68, 68],
      bgRgb: [28, 14, 18],
      borderRgb: [239, 68, 68],
    };
  }
  if (safePct <= TRAY_BATTERY_THRESHOLDS.warn) {
    return {
      level: 'warn',
      colorHex: '#F97316',
      rgb: [249, 115, 22],
      accentRgb: [249, 115, 22],
      bgRgb: [30, 20, 12],
      borderRgb: [249, 115, 22],
    };
  }
  return {
    level: 'normal',
    colorHex: '#38BDF8',
    rgb: [248, 250, 252],
    accentRgb: [56, 189, 248],
    bgRgb: [17, 24, 39],
    borderRgb: [71, 85, 105],
  };
}

function selectPrimaryBatteryDevice(devices = [], pinnedDeviceKey = null) {
  if (!Array.isArray(devices) || devices.length === 0) return null;
  const candidates = devices.filter(
    (dev) =>
      dev &&
      (!dev.isMock || dev.isDemoPreview === true) &&
      dev.connected !== false &&
      dev.hasBattery === true &&
      Number.isInteger(dev.batteryPercent) &&
      dev.batteryPercent >= 0 &&
      dev.batteryPercent <= 100
  );
  if (candidates.length === 0) return null;

  if (typeof pinnedDeviceKey === 'string' && pinnedDeviceKey.trim()) {
    const key = pinnedDeviceKey.trim();
    const pinned = candidates.find((d) => d.deviceKey === key || d.id === key);
    if (pinned) return pinned;
  }

  candidates.sort((a, b) => {
    const aCharge = a.charging === true ? 1 : 0;
    const bCharge = b.charging === true ? 1 : 0;
    if (aCharge !== bCharge) return aCharge - bCharge;
    return a.batteryPercent - b.batteryPercent;
  });
  return candidates[0];
}

function formatShortConnTag(dev) {
  const raw = String(dev?.connectionMode || dev?.connectionLabel || '').toLowerCase();
  if (raw.includes('2.4')) return '2.4G';
  if (raw.includes('ble') || raw.includes('bluetooth') || raw.includes('蓝牙')) return 'BLE';
  if (raw.includes('wireless') || raw.includes('无线')) return '无线';
  return '';
}

/**
 * 构建多设备托盘悬浮提示（严格遵守 Windows 127 字符 szTip 上限，借鉴 Octans 思路）
 */
function buildTrayBatteryTooltip(devices = [], pinnedDeviceKey = null) {
  if (!Array.isArray(devices) || devices.length === 0) return 'OpenFlux Hub';
  const candidates = devices.filter(
    (dev) =>
      dev &&
      (!dev.isMock || dev.isDemoPreview === true) &&
      dev.connected !== false &&
      dev.hasBattery === true &&
      Number.isInteger(dev.batteryPercent) &&
      dev.batteryPercent >= 0 &&
      dev.batteryPercent <= 100
  );
  if (candidates.length === 0) return 'OpenFlux Hub';

  const pinKey = typeof pinnedDeviceKey === 'string' && pinnedDeviceKey.trim() ? pinnedDeviceKey.trim() : null;
  candidates.sort((a, b) => {
    const aPin = pinKey && (a.deviceKey === pinKey || a.id === pinKey) ? 0 : 1;
    const bPin = pinKey && (b.deviceKey === pinKey || b.id === pinKey) ? 0 : 1;
    if (aPin !== bPin) return aPin - bPin;
    const aCharge = a.charging === true ? 1 : 0;
    const bCharge = b.charging === true ? 1 : 0;
    if (aCharge !== bCharge) return aCharge - bCharge;
    return a.batteryPercent - b.batteryPercent;
  });

  const maxLines = 4;
  const lines = [];
  for (let i = 0; i < Math.min(candidates.length, maxLines); i += 1) {
    const dev = candidates[i];
    const name = String(dev.name || dev.displayName || '无线外设').slice(0, 18);
    const conn = formatShortConnTag(dev);
    const suffixParts = [];
    if (dev.isDemoPreview === true) suffixParts.push('演示');
    if (dev.charging === true) suffixParts.push('充电中');
    else if (dev.sleeping === true) suffixParts.push('休眠');
    else if (conn) suffixParts.push(conn);
    const suffix = suffixParts.length > 0 ? ` (${suffixParts.join('/')})` : '';
    const line = `${name}: ${dev.batteryPercent}%${suffix}`;
    lines.push(line);
  }
  if (candidates.length > maxLines) {
    lines.push(`等共 ${candidates.length} 台无线外设`);
  }

  let text = lines.join('\n');
  if (text.length > 120) {
    text = `${text.slice(0, 117)}...`;
  }
  return text;
}

// 5x7 清晰像素数字字模（用于常规 1..2 位百分比显示）
const FONT_5X7 = Object.freeze({
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
});

// 3x5 紧凑字模（用于 100 三位显示）
const FONT_3X5 = Object.freeze({
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
});

// 右上角闪电像素图标（充电状态）
const LIGHTNING_5X7 = [
  '00110',
  '01100',
  '11111',
  '00110',
  '01100',
  '11000',
  '10000',
];

function blendPixel(buf, width, height, x, y, rgb, alpha) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= width || iy >= height) return;
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0) return;
  const idx = (iy * width + ix) * 4;
  const dstA = buf[idx + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  buf[idx] = Math.round((rgb[0] * a + buf[idx] * dstA * (1 - a)) / outA);
  buf[idx + 1] = Math.round((rgb[1] * a + buf[idx + 1] * dstA * (1 - a)) / outA);
  buf[idx + 2] = Math.round((rgb[2] * a + buf[idx + 2] * dstA * (1 - a)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function roundedRectSignedDist(px, py, cx, cy, halfW, halfH, r) {
  const qx = Math.abs(px - cx) - (halfW - r);
  const qy = Math.abs(py - cy) - (halfH - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderTrayBatteryPngBuffer({ percent = 100, charging = false, size = 32 } = {}) {
  const s = Math.max(16, Math.min(64, Math.round(Number(size) || 32)));
  const safePct = Number.isFinite(Number(percent))
    ? Math.max(0, Math.min(100, Math.round(Number(percent))))
    : 0;
  const tone = resolveBatteryVisualTone(safePct, Boolean(charging));
  const buf = Buffer.alloc(s * s * 4);
  const scale = s / 32;

  const cx = (s - 1) / 2;
  const cy = (s - 1) / 2;
  const half = s * 0.468;
  const radius = Math.max(3, s * 0.22);
  const borderW = Math.max(1.2, 1.45 * scale);

  // 1. 圆角 Squircle 深色微透底板 + 阈值描边
  for (let y = 0; y < s; y += 1) {
    for (let x = 0; x < s; x += 1) {
      const d = roundedRectSignedDist(x, y, cx, cy, half, half, radius);
      if (d <= 0.75) {
        const outerAlpha = Math.max(0, Math.min(1, 0.75 - d));
        blendPixel(buf, s, s, x, y, tone.bgRgb, outerAlpha * 0.94);
        if (d >= -borderW) {
          const edgeAlpha = Math.min(outerAlpha, Math.max(0, Math.min(1, borderW + d + 0.35)));
          blendPixel(buf, s, s, x, y, tone.borderRgb, edgeAlpha * 0.92);
        }
      }
    }
  }

  // 2. 底部电量进度条（像素级锐利）
  const barX0 = Math.round(4.5 * scale);
  const barX1 = Math.round(s - 4.5 * scale);
  const barY0 = Math.round(24.5 * scale);
  const barY1 = Math.round(28 * scale);
  const barW = Math.max(1, barX1 - barX0);
  const fillW = safePct > 0 ? Math.max(2, Math.round((barW * safePct) / 100)) : 0;

  for (let y = barY0; y < barY1; y += 1) {
    for (let x = barX0; x < barX1; x += 1) {
      const isFilled = x < barX0 + fillW;
      blendPixel(
        buf,
        s,
        s,
        x,
        y,
        isFilled ? tone.accentRgb : [148, 163, 184],
        isFilled ? 0.98 : 0.28
      );
    }
  }

  // 3. 居中百分比数字（两位使用 2x 放大清晰位图，100 使用紧凑 3x5 排布）
  const label = String(safePct);
  const glyphColor = tone.rgb;
  if (label.length === 3) {
    const px = Math.max(1, Math.round(1.6 * scale));
    const charW = 3 * px;
    const gap = Math.max(1, Math.round(2 * scale));
    const totalW = charW * 3 + gap * 2;
    const startX = Math.round((s - totalW) / 2);
    const startY = Math.round(8.5 * scale);
    for (let i = 0; i < label.length; i += 1) {
      const rows = FONT_3X5[label[i]] || FONT_3X5['0'];
      const ox = startX + i * (charW + gap);
      for (let ry = 0; ry < rows.length; ry += 1) {
        for (let rx = 0; rx < rows[ry].length; rx += 1) {
          if (rows[ry][rx] !== '1') continue;
          for (let dy = 0; dy < px; dy += 1) {
            for (let dx = 0; dx < px; dx += 1) {
              blendPixel(buf, s, s, ox + rx * px + dx, startY + ry * px + dy, glyphColor, 1);
            }
          }
        }
      }
    }
  } else {
    const px = Math.max(1, Math.round(2 * scale));
    const charW = 5 * px;
    const charH = 7 * px;
    const gap = label.length > 1 ? Math.max(1, Math.round(2 * scale)) : 0;
    const totalW = label.length * charW + (label.length - 1) * gap;
    const startX = Math.round((s - totalW) / 2);
    const startY = Math.round((23 * scale - charH) / 2) + 1;
    for (let i = 0; i < label.length; i += 1) {
      const rows = FONT_5X7[label[i]] || FONT_5X7['0'];
      const ox = startX + i * (charW + gap);
      for (let ry = 0; ry < rows.length; ry += 1) {
        for (let rx = 0; rx < rows[ry].length; rx += 1) {
          if (rows[ry][rx] !== '1') continue;
          for (let dy = 0; dy < px; dy += 1) {
            for (let dx = 0; dx < px; dx += 1) {
              blendPixel(buf, s, s, ox + rx * px + dx, startY + ry * px + dy, glyphColor, 1);
            }
          }
        }
      }
    }
  }

  // 4. 充电态：右上角高亮闪电角标
  if (charging === true) {
    const bx = Math.round(s - 9 * scale);
    const by = Math.round(2.5 * scale);
    for (let ry = 0; ry < LIGHTNING_5X7.length; ry += 1) {
      for (let rx = 0; rx < LIGHTNING_5X7[ry].length; rx += 1) {
        if (LIGHTNING_5X7[ry][rx] !== '1') continue;
        blendPixel(buf, s, s, bx + rx, by + ry, [254, 240, 138], 1);
        blendPixel(buf, s, s, bx + rx + 1, by + ry, [34, 197, 94], 0.45);
      }
    }
  }

  return encodeRgbaToPng(buf, s, s);
}

module.exports = {
  TRAY_BATTERY_THRESHOLDS,
  resolveBatteryVisualTone,
  selectPrimaryBatteryDevice,
  buildTrayBatteryTooltip,
  renderTrayBatteryPngBuffer,
};
