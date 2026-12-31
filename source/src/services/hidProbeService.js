/**
 * OpenFlux Hub Generic HID / Dongle / WebSerial Probe Service (Stage 5G-1)
 *
 * Pure ESM module with zero React/DOM dependency so it is 100% testable in Node.
 * Provides:
 * - Multi-transport descriptor normalization (WebHID collections + WebSerial ZMK candidates)
 * - Dongle / Companion / Primary role inference
 * - L1 / L2 / L3 triage classification (SparkLink, MCHOSE, VIA/Vial, ZMK, Custom WebHID, Audio/Other)
 * - Safe read-only inputreport byte-diff analysis
 * - Mandatory safety guard blocking system input pages (0x0001:0x0002 / 0x0006) & DFU/flash ops
 * - Immutable append-only audit trail
 * - Desensitized AI-Ready JSON report builder aligned with tools/ai-adapter-kit/
 */

import { detectMchoseSpecialControlsFromMatrix } from '../constants/mchoseLayouts.js';

export const PROBE_SCHEMA_VERSION = 'openflux-probe-v1';
export const DEFAULT_PROBE_UPLOAD_ENDPOINT = 'https://api.openflux.work/api/probe-reports';
export const PROBE_UPLOAD_MAX_BYTES = 512 * 1024;
const PROBE_ENDPOINT_STORAGE_KEY = 'openflux_probe_upload_endpoint_v1';

export const BLOCKED_SYSTEM_INPUT_PAGES = Object.freeze([
  Object.freeze({ usagePage: 0x0001, usage: 0x0002, label: '系统标准鼠标输入页' }),
  Object.freeze({ usagePage: 0x0001, usage: 0x0006, label: '系统标准键盘输入页' }),
]);

const REPORT_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const PLACEHOLDER_SERIALS = new Set([
  '0123456789',
  '00000000',
  '12345678',
  '123123123',
  '9999',
  'unknown',
  'null',
  'none',
  'n/a',
  'default',
]);

const MCHOSE_VID = 0x3837;
const SPARKLINK_VID = 0x1ca6;

const MCHOSE_DONGLE_PIDS = new Set([0x1014, 0x1015, 0x1016, 0x1018, 0x101c, 0x101d, 0x3033]);
const MCHOSE_COMPANION_PIDS = new Set([0x1012, 0x60c6]);
const MCHOSE_AUDIO_PIDS = new Set([0x60c6]);
const MCHOSE_KB_GLW_PIDS = new Set([
  0x302d, 0x3020, 0x301d, 0x303c, 0x3007, 0x3026, 0x3028, 0x3024,
  0x300a, 0x3003, 0x3040, 0x3002, 0x3008, 0x300d, 0x2021, 0x2015,
  0x200e, 0x2020, 0x3033,
]);
const MCHOSE_KB_QHW_PIDS = new Set([0x2025, 0x2023, 0x2029, 0x1015]);
const MCHOSE_MS_PIDS = new Set([
  0x1014, 0x1018, 0x101c, 0x1016, 0x101d,
  0x4026, 0x4034, 0x4042, 0x4035, 0x403b, 0x4027, 0x403c, 0x4028,
  0x4030, 0x4031, 0x4032, 0x403d, 0x4033, 0x403a, 0x403f, 0x4040,
  0x4037, 0x4038, 0x4036, 0x402a, 0x403e, 0x4029, 0x4041,
]);

const FORBIDDEN_OP_RE = /bootloader|dfu|flash.*firmware|firmware.*flash|erase.*cal|write.*boot|chip.*erase/i;
const DONGLE_NAME_RE = /2\.4g|dongle|receiver|接收器|无线/i;
const COMPANION_NAME_RE = /dock|底座|speaker|音箱|headset|audio|耳机|麦克风/i;
const WINDOWS_PATH_RE = /[A-Za-z]:\\[^\s"'<>|]+/g;
const POSIX_PATH_RE = /\/(?:Users|home|root|var|tmp)\/[^\s"'<>|]+/g;

export function formatHex4(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return '0x0000';
  return `0x${(Math.trunc(n) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

export function formatHex2(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return '0x00';
  return `0x${(Math.trunc(n) & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

export function formatBytesHex(bytes, maxLen = 64) {
  if (!bytes) return '';
  const view =
    bytes instanceof Uint8Array
      ? bytes
      : ArrayBuffer.isView(bytes)
        ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        : Uint8Array.from(Array.isArray(bytes) ? bytes : []);
  const slice = view.subarray(0, Math.max(0, maxLen));
  return Array.from(slice, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function generateProbeReportId(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    const idx = Math.floor(Math.random() * REPORT_ID_ALPHABET.length);
    suffix += REPORT_ID_ALPHABET[idx];
  }
  return `OF-${yyyy}${mm}${dd}-${suffix}`;
}

export function isPlaceholderSerial(sn) {
  if (sn === null || sn === undefined) return true;
  const norm = String(sn).trim().toLowerCase();
  if (!norm) return true;
  if (PLACEHOLDER_SERIALS.has(norm)) return true;
  if (norm.length >= 4 && /^(.)\1+$/.test(norm)) return true;
  return false;
}

export function sanitizeSerialInfo(rawSn) {
  if (rawSn === null || rawSn === undefined || String(rawSn).trim() === '') {
    return {
      present: false,
      isPlaceholder: true,
      redactedLabel: '无序列号（建议按 VID:PID:名称 构造稳定键）',
    };
  }
  const placeholder = isPlaceholderSerial(rawSn);
  if (placeholder) {
    return {
      present: true,
      isPlaceholder: true,
      redactedLabel: '检测到占位序列号（已脱敏，严禁用于设备唯一键）',
    };
  }
  return {
    present: true,
    isPlaceholder: false,
    redactedLabel: '已检测到硬件序列号（导出时已脱敏剔除）',
  };
}

export function stripLocalPaths(input) {
  if (typeof input !== 'string') return input;
  return input
    .replace(WINDOWS_PATH_RE, '<redacted-path>')
    .replace(POSIX_PATH_RE, '<redacted-path>');
}

function deepSanitizeStrings(value) {
  if (typeof value === 'string') return stripLocalPaths(value);
  if (Array.isArray(value)) return value.map((item) => deepSanitizeStrings(item));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === 'serialNumber' || k === 'rawSerial' || k === 'rawSerialNumber') {
        continue;
      }
      out[k] = deepSanitizeStrings(v);
    }
    return out;
  }
  return value;
}

function computeReportByteLength(report) {
  if (typeof report?.byteLength === 'number' && Number.isFinite(report.byteLength)) {
    return Math.max(0, Math.trunc(report.byteLength));
  }
  const items = Array.isArray(report?.items) ? report.items : [];
  let totalBits = 0;
  for (const item of items) {
    const size = Number(item?.reportSize) || 0;
    const count = Number(item?.reportCount) || 0;
    totalBits += size * count;
  }
  return totalBits > 0 ? Math.ceil(totalBits / 8) : 0;
}

function normalizeReportItem(item) {
  const out = {
    reportSize: Number(item?.reportSize) || 0,
    reportCount: Number(item?.reportCount) || 0,
    usagePage: Number(item?.usagePage) || 0,
  };
  if (Array.isArray(item?.usages)) {
    out.usages = item.usages.map((u) => Number(u) || 0);
  } else {
    out.usages = [];
  }
  if (typeof item?.usageMinimum === 'number') out.usageMinimum = item.usageMinimum;
  if (typeof item?.usageMaximum === 'number') out.usageMaximum = item.usageMaximum;
  if (typeof item?.logicalMinimum === 'number') out.logicalMinimum = item.logicalMinimum;
  if (typeof item?.logicalMaximum === 'number') out.logicalMaximum = item.logicalMaximum;
  return out;
}

function normalizeReports(list) {
  if (!Array.isArray(list)) return [];
  return list.map((r) => {
    const reportId = Number(r?.reportId) || 0;
    const byteLength = computeReportByteLength(r);
    const rawItems = Array.isArray(r?.items) ? r.items : [];
    const items =
      rawItems.length > 0
        ? rawItems.map(normalizeReportItem)
        : byteLength > 0
          ? [{ reportSize: 8, reportCount: byteLength, usagePage: 0, usages: [] }]
          : [];
    return {
      reportId,
      reportIdHex: formatHex2(reportId),
      byteLength,
      itemCount: items.length,
      items,
    };
  });
}

export function classifyCollectionChannel(col = {}) {
  const usagePage = Number(col.usagePage) || 0;
  const usage = Number(col.usage) || 0;

  if (usagePage === 0x0001 && (usage === 0x0002 || usage === 0x0006)) {
    return {
      kind: 'system-input',
      allowed: false,
      label: usage === 0x0006 ? '系统键盘输入页（已隔离）' : '系统鼠标输入页（已隔离）',
    };
  }
  if (usagePage === 0x000c || usagePage === 0x000b) {
    return {
      kind: 'media-audio',
      allowed: false,
      label: '媒体/音频控制页',
    };
  }
  if (usagePage === 0xff60 && usage === 0x0061) {
    return {
      kind: 'via-raw-hid',
      allowed: true,
      label: 'VIA / Vial Raw HID 通道',
    };
  }
  if (usagePage === 0xffb0) {
    return {
      kind: 'sparklink-vendor',
      allowed: true,
      label: 'SparkLink 私有控制通道',
    };
  }
  if (usagePage >= 0xff00 || (usagePage === 0x0001 && usage === 0x0000)) {
    return {
      kind: 'vendor-control',
      allowed: true,
      label: '厂商私有控制通道',
    };
  }
  return {
    kind: 'other',
    allowed: false,
    label: '其他标准集合',
  };
}

export function inferDeviceRole({ vendorId = 0, productId = 0, productName = '', collections = [] } = {}) {
  const vid = Number(vendorId) || 0;
  const pid = Number(productId) || 0;
  const name = String(productName || '');

  if (vid === MCHOSE_VID && MCHOSE_COMPANION_PIDS.has(pid)) return 'companion';
  if (COMPANION_NAME_RE.test(name)) return 'companion';
  if (vid === MCHOSE_VID && MCHOSE_DONGLE_PIDS.has(pid)) return 'dongle';
  if (DONGLE_NAME_RE.test(name)) return 'dongle';

  const hasOnlyAudio =
    Array.isArray(collections) &&
    collections.length > 0 &&
    collections.every((c) => {
      const up = Number(c?.usagePage) || 0;
      return up === 0x000c || up === 0x000b;
    });
  if (hasOnlyAudio) return 'companion';

  return 'primary';
}

export function getRoleLabel(role) {
  if (role === 'dongle') return '2.4G 接收器';
  if (role === 'companion') return '伴随配件';
  return '主设备';
}

export function normalizeHidDescriptor(rawDev = {}) {
  const vendorId = Number(rawDev.vendorId) || 0;
  const productId = Number(rawDev.productId) || 0;
  const productName = stripLocalPaths(String(rawDev.productName || 'Unknown HID Device').trim());
  const rawCols = Array.isArray(rawDev.collections) ? rawDev.collections : [];

  const collections = rawCols.map((col, idx) => {
    const usagePage = Number(col?.usagePage) || 0;
    const usage = Number(col?.usage) || 0;
    const channel = classifyCollectionChannel({ usagePage, usage });
    return {
      index: idx,
      type: Number(col?.type ?? 1),
      usagePage,
      usagePageHex: formatHex4(usagePage),
      usage,
      usageHex: formatHex4(usage),
      channelKind: channel.kind,
      channelLabel: channel.label,
      allowed: channel.allowed,
      inputReports: normalizeReports(col?.inputReports),
      outputReports: normalizeReports(col?.outputReports),
      featureReports: normalizeReports(col?.featureReports),
    };
  });

  const usableChannels = collections.filter((c) => c.allowed);
  const blockedChannels = collections.filter((c) => !c.allowed);
  const hasSystemInputOnly =
    collections.length > 0 &&
    collections.every((c) => c.channelKind === 'system-input');

  const deviceRole = inferDeviceRole({
    vendorId,
    productId,
    productName,
    collections,
  });

  const serialInfo = sanitizeSerialInfo(rawDev.serialNumber);

  const descriptor = {
    transport: 'webhid',
    vendorId,
    vendorIdHex: formatHex4(vendorId),
    productId,
    productIdHex: formatHex4(productId),
    productName,
    deviceRole,
    deviceRoleLabel: getRoleLabel(deviceRole),
    serialInfo,
    collections,
    usableChannels,
    blockedChannels,
    hasSystemInputOnly,
    recommendedHidFilters: usableChannels.map((c) => ({
      vendorId,
      productId,
      usagePage: c.usagePage,
      usage: c.usage,
    })),
    isMock: Boolean(rawDev.isMock),
  };

  descriptor.triage = classifyProbeTriage(descriptor);
  return descriptor;
}

export function normalizeSerialDescriptor(portInfo = {}) {
  const vendorId = Number(portInfo.usbVendorId ?? portInfo.vendorId) || 0;
  const productId = Number(portInfo.usbProductId ?? portInfo.productId) || 0;
  const descriptor = {
    transport: 'webserial',
    vendorId,
    vendorIdHex: formatHex4(vendorId),
    productId,
    productIdHex: formatHex4(productId),
    productName: stripLocalPaths(
      String(portInfo.productName || `USB Serial (${formatHex4(vendorId)}:${formatHex4(productId)})`).trim()
    ),
    deviceRole: 'primary',
    deviceRoleLabel: '串口外设 (ZMK 候选)',
    isZmkCandidate: true,
    collections: [],
    usableChannels: [],
    blockedChannels: [],
    serialInfo: {
      present: false,
      isPlaceholder: true,
      redactedLabel: 'WebSerial 不直接暴露硬件序列号',
    },
  };
  descriptor.triage = classifyProbeTriage(descriptor);
  return descriptor;
}

export function classifyProbeTriage(descriptor = {}) {
  if (descriptor.transport === 'webserial' || descriptor.isZmkCandidate) {
    return {
      tier: 'L1',
      label: '已知方案 / 开源标准固件',
      matchedProtocol: 'zmk-studio-serial',
      recommendedMode: 'Mode B / C (zmk-keyboard)',
      summary: '检测到 USB CDC 串口设备，疑似 ZMK Studio 开源固件外设。',
      nextAction: '导出报告并对照 https://github.com/OpenFlux-Hub/openflux-hub/blob/main/docs/VIAL_VIA_ROADMAP.md 第 6 节接入 Protobuf v3 通信。',
    };
  }

  const vid = Number(descriptor.vendorId) || 0;
  const pid = Number(descriptor.productId) || 0;
  const cols = Array.isArray(descriptor.collections) ? descriptor.collections : [];
  const usable = Array.isArray(descriptor.usableChannels)
    ? descriptor.usableChannels
    : cols.filter((c) => classifyCollectionChannel(c).allowed);
  const hasVia = cols.some((c) => c.usagePage === 0xff60 && c.usage === 0x0061);
  const hasSparklink = cols.some((c) => c.usagePage === 0xffb0);
  const hasGlw = cols.some((c) => c.usagePage === 0x0001 && c.usage === 0x0000);
  const hasQhw = cols.some((c) => c.usagePage === 0xff80);
  const hasMagDock = cols.some((c) => c.usagePage === 0xff00);
  const hasMsNewV3 = cols.some(
    (c) =>
      c.usagePage === 0xff01 &&
      Array.isArray(c.outputReports) &&
      c.outputReports.some((r) => Number(r?.reportId) === 0x4d)
  );
  const hasOnlyAudio =
    cols.length > 0 &&
    usable.length === 0 &&
    cols.every((c) => c.usagePage === 0x000c || c.usagePage === 0x000b || c.channelKind === 'media-audio');

  if (vid === MCHOSE_VID && (MCHOSE_AUDIO_PIDS.has(pid) || (pid >= 0x6000 && pid <= 0x60ff))) {
    return {
      tier: 'L3',
      label: '非纯 WebHID / 需抓包逆向',
      matchedProtocol: 'audio-only',
      recommendedMode: null,
      summary: '命中已知音频/音箱外设 PID，无可用键鼠 WebHID 私有控制通道。',
      nextAction: '在设备扩展 match() 中保持显式排除，避免抢占或误识别。',
    };
  }

  if (vid === SPARKLINK_VID || hasSparklink) {
    return {
      tier: 'L1',
      label: '已知方案 / 开源标准固件',
      matchedProtocol: 'sparklink-v2',
      recommendedMode: 'Mode C (sparklink-keyboard)',
      summary: '命中 SparkLink 星闪私有控制页 (0xFFB0)。',
      nextAction: '核对机型 PID 与配列映射，增量补录即可完成适配。',
    };
  }

  if (vid === MCHOSE_VID) {
    if (pid === 0x1012 && hasMagDock) {
      return {
        tier: 'L1',
        label: '已知方案 / 开源标准固件',
        matchedProtocol: 'mchose-magdock',
        recommendedMode: 'Companion (mchose-mouse)',
        summary: '命中 MCHOSE MagDock 磁吸灯效底座 (0xFF00)。',
        nextAction: '归属 mchose-mouse companionFilters 伴随配件通道，不占首页独立卡片。',
      };
    }
    if (MCHOSE_KB_GLW_PIDS.has(pid) || hasGlw) {
      return {
        tier: 'L1',
        label: '已知方案 / 开源标准固件',
        matchedProtocol: 'mchose-glw',
        recommendedMode: 'Mode C (mchose-keyboard)',
        summary: '命中 MCHOSE KB-GLW 协议族 (0x0001:0x0000)。',
        nextAction: '在 mchoseLayouts.js 登记 PID 与键位/灯带元数据即可接入。',
      };
    }
    if (MCHOSE_KB_QHW_PIDS.has(pid) || hasQhw) {
      return {
        tier: 'L1',
        label: '已知方案 / 开源标准固件',
        matchedProtocol: 'mchose-qhw',
        recommendedMode: 'Mode C (mchose-keyboard)',
        summary: '命中 MCHOSE KB-QHW 协议族 (0xFF80)。',
        nextAction: '在 mchose-keyboard 增量补录 QHW 机型参数。',
      };
    }
    if (MCHOSE_MS_PIDS.has(pid) || hasMsNewV3) {
      return {
        tier: 'L1',
        label: '已知方案 / 开源标准固件',
        matchedProtocol: 'mchose-ms-new-v3',
        recommendedMode: 'Mode C (mchose-mouse)',
        summary: '命中 MCHOSE MS-NewV3 鼠标/接收器协议族 (0xFF01 / RID 0x4D)。',
        nextAction: '归属 mchose-mouse 扩展包管理，接收器请保持独立休眠重连容错。',
      };
    }
  }

  if (hasVia) {
    return {
      tier: 'L1',
      label: '已知方案 / 开源标准固件',
      matchedProtocol: 'via-vial-raw-hid',
      recommendedMode: 'Mode A / C (via-keyboard)',
      summary: '检测到标准 VIA / Vial Raw HID 控制页 (0xFF60:0x0061)。',
      nextAction: '可直接对接 Stage 6 via-keyboard 扩展包完成键位与灯效读取。',
    };
  }

  if (usable.length > 0) {
    return {
      tier: 'L2',
      label: 'WebHID 私有通道新品牌',
      matchedProtocol: 'custom-webhid',
      recommendedMode: 'Mode A / B / C (独立新扩展)',
      summary: `发现 ${usable.length} 个可用私有控制通道，暂无内置匹配协议。`,
      nextAction: '请导出脱敏报告，并使用 https://github.com/OpenFlux-Hub/openflux-hub/blob/main/tools/ai-adapter-kit/webhid-recorder.js 在原厂网页驱动录包后适配。',
    };
  }

  if (hasOnlyAudio) {
    return {
      tier: 'L3',
      label: '非纯 WebHID / 需抓包逆向',
      matchedProtocol: 'audio-only',
      recommendedMode: null,
      summary: '仅包含媒体/音频控制集合，无可用私有 WebHID 控制通道。',
      nextAction: '确认是否为音频外设或需通过桌面端抓包工具进一步逆向分析。',
    };
  }

  return {
    tier: 'L3',
    label: '非纯 WebHID / 需抓包逆向',
    matchedProtocol: null,
    recommendedMode: null,
    summary: '仅发现系统标准输入页或未识别集合，无法通过纯 WebHID 安全控灯/改键。',
    nextAction: '确认设备是否具备官方网页驱动或另行提交 USBPcap 抓包供评估。',
  };
}

export function computePacketDiff(prevBytes, nextBytes) {
  const prev =
    prevBytes instanceof Uint8Array
      ? prevBytes
      : Uint8Array.from(Array.isArray(prevBytes) ? prevBytes : []);
  const next =
    nextBytes instanceof Uint8Array
      ? nextBytes
      : Uint8Array.from(Array.isArray(nextBytes) ? nextBytes : []);
  const byteLength = Math.max(prev.length, next.length);
  const changes = [];
  for (let i = 0; i < byteLength; i += 1) {
    const p = prev[i] ?? 0;
    const n = next[i] ?? 0;
    if (p !== n) {
      changes.push({
        offset: i,
        prevHex: formatHex2(p),
        nextHex: formatHex2(n),
        xorHex: formatHex2(p ^ n),
      });
    }
  }
  return {
    changedCount: changes.length,
    byteLength,
    changes,
    prevHex: formatBytesHex(prev),
    nextHex: formatBytesHex(next),
  };
}

export function evaluateProbeSafety({ usagePage = null, usage = null, opName = '', payload = null } = {}) {
  const up = usagePage === null || usagePage === undefined ? null : Number(usagePage);
  const u = usage === null || usage === undefined ? null : Number(usage);

  if (up === 0x0001 && (u === 0x0002 || u === 0x0006)) {
    return {
      allowed: false,
      ruleId: 'block-system-input-page',
      reason: `禁止打开或监听系统标准输入页 (${formatHex4(up)}:${formatHex4(u)})，防止窃听键盘/鼠标常规输入。`,
    };
  }

  const op = String(opName || '').trim();
  if (op && FORBIDDEN_OP_RE.test(op)) {
    return {
      allowed: false,
      ruleId: 'block-dangerous-operation',
      reason: `已拦截高危操作 "${op}"：探针严禁执行 DFU、Bootloader、固件刷写或校准擦除指令。`,
    };
  }

  if (payload) {
    const bytes =
      payload instanceof Uint8Array
        ? payload
        : ArrayBuffer.isView(payload)
          ? new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength)
          : Array.isArray(payload)
            ? Uint8Array.from(payload)
            : null;
    if (bytes && bytes.length >= 3 && bytes[0] === 0x55 && bytes[1] === 0xaa && bytes[2] === 0xdf) {
      return {
        allowed: false,
        ruleId: 'block-bootloader-magic-prefix',
        reason: '已拦截疑似 Bootloader 魔法帧前缀 (55 AA DF)。',
      };
    }
  }

  return {
    allowed: true,
    ruleId: 'safe-read-only',
    reason: '符合只读安全策略。',
  };
}

export function createProbeAuditTrail() {
  const entries = [];

  return {
    record(type, summary, options = {}) {
      const entry = Object.freeze({
        id: entries.length + 1,
        timestamp: new Date().toISOString(),
        type: String(type || 'info'),
        summary: stripLocalPaths(String(summary || '')),
        blocked: Boolean(options.blocked),
        details: options.details ? deepSanitizeStrings(options.details) : null,
      });
      entries.push(entry);
      return entry;
    },
    getEntries() {
      return entries.slice();
    },
    getStats() {
      let blockedCount = 0;
      for (const e of entries) {
        if (e.blocked) blockedCount += 1;
      }
      return {
        total: entries.length,
        blockedCount,
      };
    },
    clear() {
      entries.length = 0;
    },
  };
}

export function sanitizeWebDriverMeta(raw = {}) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const hasOfficialWebDriver = Boolean(obj.hasOfficialWebDriver);
  const rawUrl = stripLocalPaths(String(obj.officialWebDriverUrl || '').trim());
  const officialWebDriverUrl = /^https?:\/\/\S+/i.test(rawUrl) ? rawUrl : '';
  const reportedBrand = stripLocalPaths(String(obj.reportedBrand || '').trim());
  const reportedModel = stripLocalPaths(String(obj.reportedModel || '').trim());
  return {
    hasOfficialWebDriver,
    officialWebDriverUrl,
    reportedBrand,
    reportedModel,
  };
}

export function buildWebDriverMockProfile(device = {}, webDriverMeta = {}) {
  const safeMeta = sanitizeWebDriverMeta(webDriverMeta);
  const cols = Array.isArray(device.collections) ? device.collections : [];
  const virtualHidDevice = {
    vendorId: Number(device.vendorId) || 0,
    productId: Number(device.productId) || 0,
    productName: stripLocalPaths(String(device.productName || 'Virtual HID Device').trim()),
    collections: cols.map((c) => ({
      usagePage: Number(c.usagePage) || 0,
      usage: Number(c.usage) || 0,
      type: Number(c.type ?? 1),
      children: [],
      inputReports: (Array.isArray(c.inputReports) ? c.inputReports : []).map((r) => ({
        reportId: Number(r.reportId) || 0,
        items: Array.isArray(r.items) ? r.items.map(normalizeReportItem) : [],
      })),
      outputReports: (Array.isArray(c.outputReports) ? c.outputReports : []).map((r) => ({
        reportId: Number(r.reportId) || 0,
        items: Array.isArray(r.items) ? r.items.map(normalizeReportItem) : [],
      })),
      featureReports: (Array.isArray(c.featureReports) ? c.featureReports : []).map((r) => ({
        reportId: Number(r.reportId) || 0,
        items: Array.isArray(r.items) ? r.items.map(normalizeReportItem) : [],
      })),
    })),
  };
  return {
    webDriverMeta: safeMeta,
    virtualHidDevice,
  };
}

export function generateWebDriverShimScript(device = {}, webDriverMeta = {}) {
  const { webDriverMeta: meta, virtualHidDevice } = buildWebDriverMockProfile(device, webDriverMeta);
  const embeddedJson = JSON.stringify(virtualHidDevice, null, 2);
  const metaJson = JSON.stringify(meta);

  return `// OpenFlux Hub Virtual WebHID Shim (for DevTools Console reverse-engineering)
// Usage: Open the target official web driver page in Chrome/Edge, paste into DevTools Console,
// then click "Connect" on the website. All TX reports are logged to window.__OPENFLUX_MOCK_LOG__.
(() => {
  const META = ${metaJson};
  const DESCRIPTOR = ${embeddedJson};
  const log = (window.__OPENFLUX_MOCK_LOG__ = []);
  const listeners = new Map();

  function toHex(viewOrArr) {
    const bytes = viewOrArr instanceof Uint8Array
      ? viewOrArr
      : ArrayBuffer.isView(viewOrArr)
        ? new Uint8Array(viewOrArr.buffer, viewOrArr.byteOffset, viewOrArr.byteLength)
        : new Uint8Array(viewOrArr || []);
    return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  }

  function fromHex(hexStr) {
    const clean = String(hexStr || '').replace(/[^0-9a-fA-F]/g, '');
    const out = new Uint8Array(Math.floor(clean.length / 2));
    for (let i = 0; i < out.length; i += 1) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function emit(type, event) {
    const set = listeners.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(event);
      } catch (err) {
        console.warn('[OpenFlux Mock HID] listener error:', err);
      }
    }
  }

  const virtualDevice = {
    vendorId: DESCRIPTOR.vendorId,
    productId: DESCRIPTOR.productId,
    productName: DESCRIPTOR.productName,
    collections: DESCRIPTOR.collections,
    opened: false,
    async open() {
      this.opened = true;
      log.push({ ts: new Date().toISOString(), dir: 'SYS', op: 'open' });
    },
    async close() {
      this.opened = false;
      log.push({ ts: new Date().toISOString(), dir: 'SYS', op: 'close' });
    },
    async forget() {
      this.opened = false;
      log.push({ ts: new Date().toISOString(), dir: 'SYS', op: 'forget' });
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      const set = listeners.get(type);
      if (set) set.delete(fn);
    },
    async sendReport(reportId, data) {
      const hex = toHex(data);
      const byteLength = hex ? hex.split(' ').length : 0;
      log.push({ ts: new Date().toISOString(), dir: 'TX', op: 'sendReport', reportId, byteLength, hex });
      console.log('[Mock TX sendReport]', 'RID=0x' + Number(reportId).toString(16).padStart(2, '0'), byteLength + 'B', hex);
    },
    async sendFeatureReport(reportId, data) {
      const hex = toHex(data);
      const byteLength = hex ? hex.split(' ').length : 0;
      log.push({ ts: new Date().toISOString(), dir: 'TX', op: 'sendFeatureReport', reportId, byteLength, hex });
      console.log('[Mock TX sendFeatureReport]', 'RID=0x' + Number(reportId).toString(16).padStart(2, '0'), byteLength + 'B', hex);
    },
    async receiveFeatureReport(reportId) {
      const buf = new ArrayBuffer(64);
      log.push({ ts: new Date().toISOString(), dir: 'RX', op: 'receiveFeatureReport', reportId, byteLength: 64 });
      return new DataView(buf);
    },
  };

  const mockHid = {
    async requestDevice() {
      return [virtualDevice];
    },
    async getDevices() {
      return [virtualDevice];
    },
    addEventListener() {},
    removeEventListener() {},
  };

  Object.defineProperty(navigator, 'hid', {
    configurable: true,
    value: mockHid,
  });

  window.__OPENFLUX_MOCK_DEVICE__ = virtualDevice;
  window.__OPENFLUX_INJECT_IN__ = (reportId, hexStr) => {
    const bytes = fromHex(hexStr);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    log.push({ ts: new Date().toISOString(), dir: 'RX', op: 'injectInputReport', reportId, byteLength: bytes.length, hex: toHex(bytes) });
    emit('inputreport', { device: virtualDevice, reportId: Number(reportId) || 0, data: dv });
  };
  window.__OPENFLUX_EXPORT_TRACE__ = () => {
    const payload = { meta: META, descriptor: DESCRIPTOR, traceCount: log.length, traces: log };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'openflux-mock-trace-' + DESCRIPTOR.vendorId.toString(16) + '-' + DESCRIPTOR.productId.toString(16) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  console.info('[OpenFlux Hub] Virtual WebHID ready:', DESCRIPTOR.productName, 'VID=' + DESCRIPTOR.vendorId.toString(16), 'PID=' + DESCRIPTOR.productId.toString(16));
})();
`;
}

export function buildAiReadyProbeReport({
  reportId = generateProbeReportId(),
  appVersion = '1.3.0',
  devices = [],
  serialPorts = [],
  diffTraces = [],
  hardwareChecklist = null,
  auditEntries = [],
  webDriverMeta = null,
  sparklinkDeepData = null,
  mchoseSpecialProbe = null,
  specialHardwareDeclaration = null,
  submitterName = '',
  compact = false,
} = {}) {
  const safeDevices = Array.isArray(devices) ? devices : [];
  const safeSerial = Array.isArray(serialPorts) ? serialPorts : [];
  const safeWebMeta = sanitizeWebDriverMeta(webDriverMeta || {});
  const hasSparklinkDeep = Boolean(
    sparklinkDeepData &&
      typeof sparklinkDeepData === 'object' &&
      (sparklinkDeepData.pcbAdapter || sparklinkDeepData.axisCatalog)
  );
  const reportKind = hasSparklinkDeep
    ? 'sparklink-deep'
    : safeWebMeta.hasOfficialWebDriver
      ? 'web-driver-sim'
      : 'generic-hid';
  const safeSubmitterName = stripLocalPaths(String(submitterName || '').trim()).slice(0, 32);
  const counts = { L1: 0, L2: 0, L3: 0 };

  const fingerprintDevices = safeDevices.map((d) => {
    const tier = d?.triage?.tier || 'L3';
    if (counts[tier] !== undefined) counts[tier] += 1;
    const base = {
      vendorId: d.vendorId,
      vendorIdHex: d.vendorIdHex,
      productId: d.productId,
      productIdHex: d.productIdHex,
      productName: stripLocalPaths(d.productName || ''),
      deviceRole: d.deviceRole || 'primary',
      placeholderSerialDetected: Boolean(d?.serialInfo?.isPlaceholder),
      triage: {
        tier,
        matchedProtocol: d?.triage?.matchedProtocol || null,
        recommendedMode: d?.triage?.recommendedMode || null,
        nextAction: stripLocalPaths(d?.triage?.nextAction || ''),
      },
      recommendedHidFilters: Array.isArray(d.recommendedHidFilters) ? d.recommendedHidFilters : [],
      collections: (Array.isArray(d.collections) ? d.collections : []).map((c) =>
        compact
          ? {
              up: c.usagePageHex,
              u: c.usageHex,
              kind: c.channelKind,
              allowed: Boolean(c.allowed),
              in: (c.inputReports || []).map((r) => `${r.reportIdHex}:${r.byteLength}B`),
              out: (c.outputReports || []).map((r) => `${r.reportIdHex}:${r.byteLength}B`),
              feat: (c.featureReports || []).map((r) => `${r.reportIdHex}:${r.byteLength}B`),
            }
          : {
              usagePage: c.usagePage,
              usagePageHex: c.usagePageHex,
              usage: c.usage,
              usageHex: c.usageHex,
              channelKind: c.channelKind,
              allowed: Boolean(c.allowed),
              inputReports: c.inputReports || [],
              outputReports: c.outputReports || [],
              featureReports: c.featureReports || [],
            }
      ),
    };
    return base;
  });

  const safeReport = {
    schemaVersion: PROBE_SCHEMA_VERSION,
    reportKind,
    reportId: String(reportId || generateProbeReportId()),
    submitterName: safeSubmitterName,
    generatedAt: new Date().toISOString(),
    appVersion: stripLocalPaths(String(appVersion || 'unknown')),
    readOnly: true,
    triageSummary: {
      totalDevices: safeDevices.length + safeSerial.length,
      webhidCount: safeDevices.length,
      serialCount: safeSerial.length,
      ...counts,
    },
    fingerprint: {
      brand: 'OpenFlux Hub',
      tool: 'openflux-probe-5g1',
      devices: fingerprintDevices,
    },
    serialPorts: deepSanitizeStrings(
      safeSerial.map((p) => ({
        vendorId: p.vendorId,
        vendorIdHex: p.vendorIdHex,
        productId: p.productId,
        productIdHex: p.productIdHex,
        productName: p.productName,
        isZmkCandidate: Boolean(p.isZmkCandidate),
      }))
    ),
    actionTraces: deepSanitizeStrings(Array.isArray(diffTraces) ? diffTraces.slice(-50) : []),
    hardwareChecklist: hardwareChecklist ? deepSanitizeStrings(hardwareChecklist) : null,
    webDriverSimulation: {
      hasOfficialWebDriver: reportKind === 'sparklink-deep' ? false : safeWebMeta.hasOfficialWebDriver,
      officialWebDriverUrl: reportKind === 'sparklink-deep' ? '' : safeWebMeta.officialWebDriverUrl,
      reportedBrand: safeWebMeta.reportedBrand,
      reportedModel: safeWebMeta.reportedModel,
      virtualHidDevices:
        reportKind !== 'sparklink-deep' && safeWebMeta.hasOfficialWebDriver
          ? safeDevices.map((d) => buildWebDriverMockProfile(d, safeWebMeta).virtualHidDevice)
          : [],
    },
    ...(hasSparklinkDeep
      ? {
          sparklinkDeep: {
            pcbAdapter: sparklinkDeepData.pcbAdapter || null,
            axisCatalog: sparklinkDeepData.axisCatalog || null,
          },
        }
      : {}),
    ...(() => {
      const hasProbe = Boolean(mchoseSpecialProbe && typeof mchoseSpecialProbe === 'object');
      const declTypes = Array.isArray(specialHardwareDeclaration?.controlTypes)
        ? specialHardwareDeclaration.controlTypes
            .map((v) => stripLocalPaths(String(v || '').trim()).slice(0, 48))
            .filter(Boolean)
            .slice(0, 8)
        : [];
      const declNote = stripLocalPaths(
        String(specialHardwareDeclaration?.locationNote || '').trim()
      ).slice(0, 300);
      const hasDecl = declTypes.length > 0 || Boolean(declNote);
      if (!hasProbe && !hasDecl) return {};
      return {
        specialHardwareControls: {
          autoProbe: hasProbe ? deepSanitizeStrings(mchoseSpecialProbe) : null,
          userDeclaration: hasDecl
            ? {
                hasSpecialControls: true,
                controlTypes: declTypes,
                locationNote: declNote,
              }
            : null,
        },
      };
    })(),
    auditTrail: deepSanitizeStrings(
      (Array.isArray(auditEntries) ? auditEntries : []).slice(compact ? -20 : -100)
    ),
    privacyVerification: {
      realSerialStripped: true,
      localPathsStripped: true,
      systemInputSkipped: true,
    },
  };

  return deepSanitizeStrings(safeReport);
}

export function buildMockProbeDevices() {
  const samples = [
    {
      vendorId: 0x3837,
      productId: 0x3020,
      productName: 'MCHOSE God 60',
      serialNumber: '0123456789',
      isMock: true,
      collections: [
        {
          usagePage: 0x0001,
          usage: 0x0006,
          inputReports: [{ reportId: 0x00, byteLength: 8 }],
          outputReports: [{ reportId: 0x00, byteLength: 1 }],
          featureReports: [],
        },
        {
          usagePage: 0x0001,
          usage: 0x0000,
          inputReports: [{ reportId: 0x00, byteLength: 64 }],
          outputReports: [{ reportId: 0x00, byteLength: 64 }],
          featureReports: [{ reportId: 0x00, byteLength: 64 }],
        },
      ],
    },
    {
      vendorId: 0x3837,
      productId: 0x1014,
      productName: 'MCHOSE 8K 2.4G Receiver (A5 V3 Ultra+)',
      serialNumber: '0123456789',
      isMock: true,
      collections: [
        {
          usagePage: 0x0001,
          usage: 0x0002,
          inputReports: [{ reportId: 0x01, byteLength: 8 }],
          outputReports: [],
          featureReports: [],
        },
        {
          usagePage: 0xff01,
          usage: 0x0001,
          inputReports: [{ reportId: 0x4d, byteLength: 64 }],
          outputReports: [{ reportId: 0x4d, byteLength: 64 }],
          featureReports: [],
        },
      ],
    },
    {
      vendorId: 0x3837,
      productId: 0x1012,
      productName: 'MCHOSE MagDock',
      serialNumber: 'REAL-SECRET-SN-999',
      isMock: true,
      collections: [
        {
          usagePage: 0xff00,
          usage: 0x0001,
          inputReports: [{ reportId: 0x00, byteLength: 64 }],
          outputReports: [{ reportId: 0x00, byteLength: 64 }],
          featureReports: [],
        },
      ],
    },
    {
      vendorId: 0x2f5a,
      productId: 0x8104,
      productName: 'CustomQMK 75 (VIA Sample)',
      serialNumber: null,
      isMock: true,
      collections: [
        {
          usagePage: 0x0001,
          usage: 0x0006,
          inputReports: [{ reportId: 0x00, byteLength: 8 }],
          outputReports: [],
          featureReports: [],
        },
        {
          usagePage: 0xff60,
          usage: 0x0061,
          inputReports: [{ reportId: 0x00, byteLength: 32 }],
          outputReports: [{ reportId: 0x00, byteLength: 32 }],
          featureReports: [],
        },
      ],
    },
    {
      vendorId: 0x4321,
      productId: 0x0a01,
      productName: 'NovaPad 68 HE (L2 Sample)',
      serialNumber: 'NV-2026-00081',
      isMock: true,
      collections: [
        {
          usagePage: 0x0001,
          usage: 0x0006,
          inputReports: [{ reportId: 0x00, byteLength: 8 }],
          outputReports: [],
          featureReports: [],
        },
        {
          usagePage: 0xffa8,
          usage: 0x0002,
          inputReports: [{ reportId: 0x05, byteLength: 64 }],
          outputReports: [{ reportId: 0x05, byteLength: 64 }],
          featureReports: [],
        },
      ],
    },
    {
      vendorId: 0x3837,
      productId: 0x60c6,
      productName: 'MCHOSE K20 GT Speaker',
      serialNumber: '00000000',
      isMock: true,
      collections: [
        {
          usagePage: 0x000c,
          usage: 0x0001,
          inputReports: [{ reportId: 0x01, byteLength: 2 }],
          outputReports: [],
          featureReports: [],
        },
      ],
    },
    {
      vendorId: 0x1ca6,
      productId: 0x3009,
      productName: 'Su66 Max',
      serialNumber: 'REAL-SPARKLINK-SN-SECRET',
      isMock: true,
      collections: [
        {
          usagePage: 0x0001,
          usage: 0x0006,
          inputReports: [{ reportId: 0x00, byteLength: 8 }],
          outputReports: [],
          featureReports: [],
        },
        {
          usagePage: 0xffb0,
          usage: 0x0001,
          inputReports: [{ reportId: 0x00, byteLength: 64 }],
          outputReports: [{ reportId: 0x00, byteLength: 64 }],
          featureReports: [{ reportId: 0x00, byteLength: 64 }],
        },
      ],
    },
  ];

  return samples.map((item) => normalizeHidDescriptor(item));
}

export function deriveProbeUploadEndpointFromSponsor(sponsorEndpoint = '') {
  const clean = String(sponsorEndpoint || '').trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return DEFAULT_PROBE_UPLOAD_ENDPOINT;
  if (/\/api\/sponsors\/?(?:\?.*)?$/i.test(clean)) {
    return clean.replace(/\/api\/sponsors\/?(?:\?.*)?$/i, '/api/probe-reports');
  }
  return DEFAULT_PROBE_UPLOAD_ENDPOINT;
}

export function deriveProbeHealthUrl(endpointUrl = DEFAULT_PROBE_UPLOAD_ENDPOINT) {
  const fallback = DEFAULT_PROBE_UPLOAD_ENDPOINT.replace(/\/api\/probe-reports\/?(?:\?.*)?$/i, '/api/health');
  const clean = String(endpointUrl || '').trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return fallback;
  if (/\/api\/probe-reports\/?(?:\?.*)?$/i.test(clean)) {
    return clean.replace(/\/api\/probe-reports\/?(?:\?.*)?$/i, '/api/health');
  }
  return `${clean.replace(/\/+$/, '')}/api/health`;
}

function isPrivateOrLoopbackIpv4(hostname = '') {
  const m = String(hostname || '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export function isLegacyPublicProbeIpEndpoint(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'http:') return false;
    if (u.port !== '3220') return false;
    if (!/\/api\/probe-reports\/?$/i.test(u.pathname)) return false;
    const isIpv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(u.hostname);
    return isIpv4 && !isPrivateOrLoopbackIpv4(u.hostname);
  } catch {
    return false;
  }
}

export function getActiveProbeUploadEndpoint() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = String(localStorage.getItem(PROBE_ENDPOINT_STORAGE_KEY) || '').trim();
      if (isLegacyPublicProbeIpEndpoint(saved)) {
        localStorage.removeItem(PROBE_ENDPOINT_STORAGE_KEY);
        return DEFAULT_PROBE_UPLOAD_ENDPOINT;
      }
      if (/^https?:\/\/\S+/i.test(saved)) return saved;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PROBE_UPLOAD_ENDPOINT;
}

export function setCustomProbeUploadEndpoint(url = '') {
  try {
    if (typeof localStorage === 'undefined') return;
    const clean = String(url || '').trim();
    if (!clean) {
      localStorage.removeItem(PROBE_ENDPOINT_STORAGE_KEY);
    } else if (/^https?:\/\/\S+/i.test(clean)) {
      localStorage.setItem(PROBE_ENDPOINT_STORAGE_KEY, clean);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Upload a sanitized openflux-probe-v1 JSON report to the lightweight cloud server.
 * Requires explicit user consent (opt-in) and enforces 512 KB max payload & timeout.
 */
export async function uploadProbeReport({
  report,
  endpointUrl = DEFAULT_PROBE_UPLOAD_ENDPOINT,
  consentConfirmed = false,
  fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
} = {}) {
  if (!consentConfirmed) {
    return {
      ok: false,
      status: 0,
      error: '请先勾选同意脱敏回传确认项',
    };
  }
  const cleanUrl = String(endpointUrl || '').trim();
  if (!/^https?:\/\/\S+/i.test(cleanUrl)) {
    return {
      ok: false,
      status: 0,
      error: '回传地址必须以 http:// 或 https:// 开头',
    };
  }
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      status: 0,
      error: '当前运行环境不支持网络上传',
    };
  }

  const sanitized = deepSanitizeStrings(report || {});
  const bodyText = JSON.stringify(sanitized);
  const byteLength = new TextEncoder().encode(bodyText).length;
  if (byteLength > PROBE_UPLOAD_MAX_BYTES) {
    return {
      ok: false,
      status: 413,
      error: '诊断包超过 512 KB 上限，请减少监听记录后重试',
    };
  }

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetchImpl(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyText,
      signal: controller?.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok || json?.ok === false) {
      return {
        ok: false,
        status: res.status,
        error: json?.error || `上传失败 (HTTP ${res.status})`,
        retryAfterSec: json?.retryAfterSec || null,
      };
    }
    return {
      ok: true,
      status: res.status,
      reportId: json?.reportId || sanitized.reportId || '',
      receivedAt: json?.receivedAt || new Date().toISOString(),
      sizeBytes: Number(json?.sizeBytes || byteLength),
    };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      error: isAbort ? '上传超时，请检查网络或服务器状态' : err?.message || String(err),
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const FEEDBACK_DESC_MAX_CHARS = 4000;
const FEEDBACK_LOG_MAX_CHARS = 48 * 1024;
const GITHUB_ISSUE_URL_MAX_LEN = 5500;
const GITHUB_LOG_EXCERPT_MAX_CHARS = 1800;

function trimTailWithNotice(text, maxChars, notice) {
  const str = String(text || '');
  if (str.length <= maxChars) return str;
  const keep = Math.max(0, maxChars - notice.length);
  return `${notice}${str.slice(str.length - keep)}`;
}

const TIER_RANK = { L1: 0, L2: 1, L3: 2 };
const ROLE_RANK = { primary: 0, receiver: 1, secondary: 2, unknown: 3 };

/**
 * 将原始 WebHID 接口描述符按物理设备（VID:PID + 名称）去重合并，供反馈弹窗按设备挑选
 */
export function groupProbedFeedbackDevices(descriptors = []) {
  const safeList = Array.isArray(descriptors) ? descriptors.filter(Boolean) : [];
  const map = new Map();

  for (const d of safeList) {
    const vendorId = Number(d.vendorId) || 0;
    const productId = Number(d.productId) || 0;
    const vendorIdHex = d.vendorIdHex || formatHex4(vendorId);
    const productIdHex = d.productIdHex || formatHex4(productId);
    const productName = String(d.productName || '').trim() || '未命名 HID 设备';
    const groupKey = `${vendorIdHex}:${productIdHex}:${productName.toLowerCase()}`;

    let group = map.get(groupKey);
    if (!group) {
      group = {
        groupKey,
        productName,
        vendorId,
        productId,
        vendorIdHex,
        productIdHex,
        interfaces: [],
        interfaceCount: 0,
        tier: 'L3',
        deviceRole: 'unknown',
        isSystemLike: false,
      };
      map.set(groupKey, group);
    }

    group.interfaces.push(d);
    group.interfaceCount = group.interfaces.length;

    const itemTier = d?.triage?.tier || 'L3';
    const curTierRank = TIER_RANK[group.tier] ?? 2;
    const nextTierRank = TIER_RANK[itemTier] ?? 2;
    if (nextTierRank < curTierRank) {
      group.tier = itemTier;
    }

    const itemRole = d.deviceRole || 'unknown';
    const curRoleRank = ROLE_RANK[group.deviceRole] ?? 3;
    const nextRoleRank = ROLE_RANK[itemRole] ?? 3;
    if (nextRoleRank < curRoleRank) {
      group.deviceRole = itemRole;
    }
  }

  const groups = Array.from(map.values()).map((g) => {
    const resolvedRole = g.deviceRole === 'unknown' ? 'primary' : g.deviceRole;
    const isSystemLike =
      g.interfaces.every((it) => Boolean(it.hasSystemInputOnly)) ||
      /^HIDI2C\b/i.test(g.productName);
    return {
      ...g,
      deviceRole: resolvedRole,
      isSystemLike,
    };
  });

  groups.sort((a, b) => {
    if (a.isSystemLike !== b.isSystemLike) return a.isSystemLike ? 1 : -1;
    const tierDiff = (TIER_RANK[a.tier] ?? 2) - (TIER_RANK[b.tier] ?? 2);
    if (tierDiff !== 0) return tierDiff;
    if (b.interfaceCount !== a.interfaceCount) return b.interfaceCount - a.interfaceCount;
    return a.productName.localeCompare(b.productName, 'zh-CN');
  });

  return groups;
}

/**
 * 构造脱敏 Bug / 设备反馈数据包（复用 openflux-probe-v1 结构，支持直传反馈服务器与模拟脚本自动生成）
 */
export function buildFeedbackReport({
  reportId = generateProbeReportId(),
  appVersion = '1.3.0',
  libVersion = '',
  updateChannel = 'release',
  feedbackCategory = 'driver-ui',
  submitterName = '',
  deviceModelInput = '',
  description = '',
  probedDevices = [],
  includeLogs = true,
  diagnosticLogText = '',
  includeVirtualMock = true,
} = {}) {
  const normalizedCategory = feedbackCategory === 'device-bug' ? 'device-bug' : 'driver-ui';
  const categoryLabel =
    normalizedCategory === 'device-bug' ? '设备故障 / 兼容反馈' : '驱动 / 界面反馈';
  const safeDevices = Array.isArray(probedDevices) ? probedDevices.filter(Boolean) : [];
  const safeSubmitterName = stripLocalPaths(String(submitterName || '').trim()).slice(0, 32);
  const safeDescription = stripLocalPaths(String(description || '').trim()).slice(
    0,
    FEEDBACK_DESC_MAX_CHARS
  );
  const rawLogs = includeLogs ? stripLocalPaths(String(diagnosticLogText || '').trim()) : '';
  const safeLogs = rawLogs
    ? trimTailWithNotice(rawLogs, FEEDBACK_LOG_MAX_CHARS, '[...earlier logs truncated...]\n')
    : '';
  const reportedModel = stripLocalPaths(
    String(deviceModelInput || safeDevices[0]?.productName || '').trim()
  ).slice(0, 80);
  const attachMock = Boolean(includeVirtualMock && safeDevices.length > 0);

  const counts = { L1: 0, L2: 0, L3: 0 };
  const fingerprintDevices = safeDevices.map((d) => {
    const tier = d?.triage?.tier || 'L3';
    if (counts[tier] !== undefined) counts[tier] += 1;
    return {
      vendorId: d.vendorId,
      vendorIdHex: d.vendorIdHex,
      productId: d.productId,
      productIdHex: d.productIdHex,
      productName: stripLocalPaths(d.productName || ''),
      deviceRole: d.deviceRole || 'primary',
      placeholderSerialDetected: Boolean(d?.serialInfo?.isPlaceholder),
      triage: {
        tier,
        matchedProtocol: d?.triage?.matchedProtocol || null,
        recommendedMode: d?.triage?.recommendedMode || null,
        nextAction: stripLocalPaths(d?.triage?.nextAction || ''),
      },
      recommendedHidFilters: Array.isArray(d.recommendedHidFilters) ? d.recommendedHidFilters : [],
      collections: (Array.isArray(d.collections) ? d.collections : []).map((c) => ({
        up: c.usagePageHex,
        u: c.usageHex,
        kind: c.channelKind,
        allowed: Boolean(c.allowed),
        in: (c.inputReports || []).map((r) => `${r.reportIdHex}:${r.byteLength}B`),
        out: (c.outputReports || []).map((r) => `${r.reportIdHex}:${r.byteLength}B`),
        feat: (c.featureReports || []).map((r) => `${r.reportIdHex}:${r.byteLength}B`),
      })),
    };
  });

  const report = {
    schemaVersion: PROBE_SCHEMA_VERSION,
    reportKind: 'bug-feedback',
    reportId: String(reportId || generateProbeReportId()),
    submitterName: safeSubmitterName,
    generatedAt: new Date().toISOString(),
    appVersion: stripLocalPaths(String(appVersion || 'unknown')),
    readOnly: true,
    feedback: {
      category: normalizedCategory,
      categoryLabel,
      description: safeDescription,
      deviceModel: reportedModel,
      hasLogs: Boolean(safeLogs),
      hasVirtualMock: attachMock,
      updateChannel: String(updateChannel || 'release').slice(0, 24),
      libVersion: stripLocalPaths(String(libVersion || '')).slice(0, 48),
    },
    triageSummary: {
      totalDevices: safeDevices.length,
      webhidCount: safeDevices.length,
      serialCount: 0,
      ...counts,
    },
    fingerprint: {
      brand: 'OpenFlux Hub',
      tool: 'openflux-feedback-v1',
      devices: fingerprintDevices,
    },
    webDriverSimulation: {
      hasOfficialWebDriver: false,
      officialWebDriverUrl: '',
      reportedBrand: '',
      reportedModel,
      virtualHidDevices: attachMock
        ? safeDevices.map((d) =>
            buildWebDriverMockProfile(d, { reportedModel }).virtualHidDevice
          )
        : [],
    },
    diagnosticLogs: safeLogs,
    privacyVerification: {
      realSerialStripped: true,
      localPathsStripped: true,
      systemInputSkipped: true,
    },
  };

  return deepSanitizeStrings(report);
}

/**
 * 构造结构化 GitHub Issue 跳转链接与完整 Markdown 正文（自动携带设备型号、探测表、反馈单号与日志摘要）
 */
export function buildGitHubFeedbackIssueUrl({
  repoIssuesNewUrl = 'https://github.com/OpenFlux-Hub/openflux-hub/issues/new',
  feedbackCategory = 'driver-ui',
  description = '',
  deviceModel = '',
  probedDevices = [],
  reportId = '',
  appVersion = '',
  libVersion = '',
  diagnosticLogText = '',
  includeLogs = true,
  includeVirtualMock = false,
} = {}) {
  const isDeviceBug = feedbackCategory === 'device-bug';
  const safeDevices = Array.isArray(probedDevices) ? probedDevices.filter(Boolean) : [];
  const cleanDesc = stripLocalPaths(String(description || '').trim());
  const resolvedModel = stripLocalPaths(
    String(deviceModel || safeDevices[0]?.productName || '').trim()
  );
  const shortDesc = (cleanDesc.replace(/\s+/g, ' ').slice(0, 32) || (isDeviceBug ? '设备兼容异常' : '客户端问题反馈'));
  const title = isDeviceBug
    ? `[设备反馈] ${resolvedModel ? `${resolvedModel} - ` : ''}${shortDesc}`
    : `[驱动反馈] ${shortDesc}`;

  const sections = [];
  sections.push(`### 反馈类型\n${isDeviceBug ? '设备故障 / 兼容问题' : '驱动 / 界面问题'}`);

  if (reportId) {
    sections.push(
      `### 云端反馈单号\n\`${reportId}\`（完整脱敏设备指纹、模拟档案与运行日志已同步至反馈服务器）`
    );
  }

  const envLines = [];
  if (appVersion) envLines.push(`- 客户端版本: ${stripLocalPaths(String(appVersion))}`);
  if (libVersion) envLines.push(`- 外设库版本: ${stripLocalPaths(String(libVersion))}`);
  if (envLines.length > 0) {
    sections.push(`### 环境信息\n${envLines.join('\n')}`);
  }

  if (resolvedModel || safeDevices.length > 0) {
    const devLines = [];
    if (resolvedModel) devLines.push(`- 设备型号: ${resolvedModel}`);
    if (safeDevices.length > 0) {
      devLines.push('');
      devLines.push('| 型号 | VID:PID | 角色 | 分级 | 协议 |');
      devLines.push('| :--- | :--- | :--- | :--- | :--- |');
      for (const d of safeDevices.slice(0, 10)) {
        const vp = `${d.vendorIdHex || '0x0000'}:${d.productIdHex || '0x0000'}`;
        const role = getRoleLabel(d.deviceRole || 'primary');
        const tier = d?.triage?.tier || 'L3';
        const proto = d?.triage?.matchedProtocol || '-';
        devLines.push(`| ${stripLocalPaths(d.productName || '-')} | ${vp} | ${role} | ${tier} | ${proto} |`);
      }
      if (includeVirtualMock) {
        devLines.push('');
        devLines.push('> 已勾选附带虚拟模拟档案，请结合上方反馈单号或补充粘贴脱敏诊断包进行无真机复现。');
      }
    }
    sections.push(`### 关联设备信息\n${devLines.join('\n')}`);
  }

  sections.push(`### 问题描述\n${cleanDesc || '（请在此补充复现步骤与现象）'}`);

  let fullLogBlock = '';
  if (includeLogs && diagnosticLogText) {
    const cleanLogs = stripLocalPaths(String(diagnosticLogText).trim());
    if (cleanLogs) {
      const tailLines = cleanLogs.split(/\r?\n/).slice(-25).join('\n');
      const excerpt = trimTailWithNotice(
        tailLines,
        GITHUB_LOG_EXCERPT_MAX_CHARS,
        '[...earlier lines omitted...]\n'
      );
      fullLogBlock = `### 运行日志摘要\n\`\`\`text\n${excerpt}\n\`\`\``;
      sections.push(fullLogBlock);
    }
  }

  const body = sections.join('\n\n');
  const encodedTitle = encodeURIComponent(title);
  const basePrefix = `${repoIssuesNewUrl}?title=${encodedTitle}&body=`;
  let urlBody = body;
  let truncated = false;
  let url = `${basePrefix}${encodeURIComponent(urlBody)}`;

  if (url.length > GITHUB_ISSUE_URL_MAX_LEN) {
    truncated = true;
    const withoutLogs = fullLogBlock
      ? sections
          .filter((s) => s !== fullLogBlock)
          .concat(['### 运行日志摘要\n> 日志较长，已自动复制到剪贴板，请直接 Ctrl+V 粘贴至此处。'])
          .join('\n\n')
      : body;
    urlBody = withoutLogs;
    url = `${basePrefix}${encodeURIComponent(urlBody)}`;
    if (url.length > GITHUB_ISSUE_URL_MAX_LEN) {
      const notice = '\n\n> 正文过长，完整内容已复制到剪贴板，请 Ctrl+V 粘贴覆盖。';
      const maxBodyEncodedLen = Math.max(0, GITHUB_ISSUE_URL_MAX_LEN - basePrefix.length);
      if (encodeURIComponent(notice).length >= maxBodyEncodedLen) {
        urlBody = '';
        url = `${basePrefix}`;
      } else {
        let low = 0;
        let high = withoutLogs.length;
        while (low < high) {
          const mid = Math.ceil((low + high) / 2);
          let end = mid;
          const prev = withoutLogs.charCodeAt(end - 1);
          if (prev >= 0xd800 && prev <= 0xdbff) end -= 1;
          const candidate = `${withoutLogs.slice(0, end)}${notice}`;
          if (encodeURIComponent(candidate).length <= maxBodyEncodedLen) {
            low = mid;
          } else {
            high = mid - 1;
          }
        }
        let safeEnd = low;
        if (safeEnd > 0) {
          const prev = withoutLogs.charCodeAt(safeEnd - 1);
          if (prev >= 0xd800 && prev <= 0xdbff) safeEnd -= 1;
        }
        urlBody = `${withoutLogs.slice(0, safeEnd)}${notice}`;
        url = `${basePrefix}${encodeURIComponent(urlBody)}`;
      }
    }
  }

  return { url, title, body, truncated };
}

/**
 * 判断设备是否为迈从 (MCHOSE) 键盘探测目标（支持 GLW 键阵直读或 QHW 人工申报）
 */
export function isMchoseKeyboardProbeTarget(device) {
  if (!device || typeof device !== 'object') return false;
  const proto = String(device?.triage?.matchedProtocol || '').toLowerCase();
  if (proto === 'mchose-glw' || proto === 'mchose-qhw') return true;
  const vid = Number(device.vendorId) || 0;
  const pid = Number(device.productId) || 0;
  if (vid === MCHOSE_VID && (MCHOSE_KB_GLW_PIDS.has(pid) || MCHOSE_KB_QHW_PIDS.has(pid))) {
    return true;
  }
  const name = String(device.productName || '').toLowerCase();
  return (vid === MCHOSE_VID && !name.includes('mouse') && !name.includes('receiver') && !name.includes('dock'))
    && /mchose|gt\s*75|god\s*60|ace\s*6|ace\s*7|jet\s*75|zero\s*75|mix\s*87|g87|k87|g98|k99/.test(name);
}

function formatTripletHex(bytes, idx) {
  const offset = idx * 3;
  if (!bytes || offset + 2 >= bytes.length) return '00-00-00';
  return [bytes[offset], bytes[offset + 1], bytes[offset + 2]]
    .map((b) => (b & 0xff).toString(16).padStart(2, '0').toUpperCase())
    .join('-');
}

function extractMchoseSpecialSlots(defaultMatrixRaw, userMatrixRaw, detectedControls = []) {
  const slots = [];
  const totalSlots = Math.min(128, Math.floor((defaultMatrixRaw?.length || 0) / 3));
  const controlIndexSet = new Set();
  for (const ctrl of detectedControls || []) {
    if (typeof ctrl?.keyIndex === 'number') controlIndexSet.add(ctrl.keyIndex);
    for (const s of ctrl?.specialControl?.slots || []) {
      if (typeof s?.keyIndex === 'number') controlIndexSet.add(s.keyIndex);
    }
  }
  let activeCount = 0;
  let maxKeyIndex = -1;
  for (let i = 0; i < totalSlots; i += 1) {
    const dt = defaultMatrixRaw[i * 3] & 0xff;
    const dc1 = defaultMatrixRaw[i * 3 + 1] & 0xff;
    const dc2 = defaultMatrixRaw[i * 3 + 2] & 0xff;
    const hasDef = dt !== 0 || dc1 !== 0 || dc2 !== 0;
    if (hasDef) {
      activeCount += 1;
      if (i > maxKeyIndex) maxKeyIndex = i;
    }
    const isSpecialType = dt === 0xf0 || dt === 0x30 || dt === 0x42 || dt === 0x14;
    if (hasDef && (isSpecialType || controlIndexSet.has(i) || i >= 95)) {
      const defHex = formatTripletHex(defaultMatrixRaw, i);
      const userHex = userMatrixRaw && userMatrixRaw.length > i * 3 + 2
        ? formatTripletHex(userMatrixRaw, i)
        : defHex;
      slots.push({
        keyIndex: i,
        defaultTripletHex: defHex,
        userTripletHex: userHex,
        isModified: userHex !== defHex,
        typeHex: `0x${dt.toString(16).padStart(2, '0').toUpperCase()}`,
      });
    }
  }
  return {
    totalActiveSlots: activeCount,
    maxKeyIndex,
    specialSlots: slots.slice(0, 48),
  };
}

/**
 * 模拟迈从特殊物理按键 / 双槽多功能键 / 旋钮键阵探测样本（用于演示与单测）
 */
export function buildMockMchoseSpecialKeyProbeResult(device = {}) {
  const isQhw = String(device?.triage?.matchedProtocol || '').toLowerCase() === 'mchose-qhw';
  if (isQhw) {
    return {
      supported: false,
      protocolFamily: 'qhw',
      readOnly: true,
      capturedAt: new Date().toISOString(),
      reason: 'QHW 机型暂不支持免驱动键阵直读，请在下方人工申报补充滚轮/侧键位置与行为。',
      detectedControls: [],
      specialSlots: [],
      totalActiveSlots: 0,
      maxKeyIndex: -1,
    };
  }
  return {
    supported: true,
    protocolFamily: 'glw',
    readOnly: true,
    isMock: true,
    capturedAt: new Date().toISOString(),
    totalActiveSlots: 84,
    maxKeyIndex: 98,
    detectedControls: [
      {
        id: 'AutoMultiFunc_97',
        kind: 'dual-click',
        title: '探测多功能键 (#97)',
        slots: [
          { id: 'single', label: '单击时', keyIndex: 97, defaultFunctionLabel: '切换板载配置' },
          { id: 'double', label: '双击时', keyIndex: 98, defaultFunctionLabel: '打开 OpenFlux Hub' },
        ],
      },
      {
        id: 'AutoMute_96',
        kind: 'roller-button',
        title: '探测滚轮/静音键 (#96)',
        slots: [
          { id: 'press', label: '按下时', keyIndex: 96, defaultFunctionLabel: '静音' },
        ],
      },
    ],
    specialSlots: [
      { keyIndex: 96, defaultTripletHex: '30-E2-00', userTripletHex: '30-E2-00', isModified: false, typeHex: '0x30' },
      { keyIndex: 97, defaultTripletHex: 'F0-FA-00', userTripletHex: 'F0-FA-00', isModified: false, typeHex: '0xF0' },
      { keyIndex: 98, defaultTripletHex: 'F0-56-00', userTripletHex: 'F0-56-00', isModified: false, typeHex: '0xF0' },
    ],
  };
}

/**
 * 迈从 (MCHOSE) 键盘特殊物理按键 / 旋钮键阵只读探测（单次超时 <= 1200ms，严禁写指令）
 */
export async function runMchoseSpecialKeyProbe({
  hidDevice,
  protocolFamily = 'glw',
  onProgress = null,
} = {}) {
  const family = String(protocolFamily || 'glw').toLowerCase();
  if (family === 'qhw') {
    onProgress?.(100, 'QHW 机型已切换至人工申报模式');
    return {
      supported: false,
      protocolFamily: 'qhw',
      readOnly: true,
      capturedAt: new Date().toISOString(),
      reason: 'QHW 机型暂不支持免驱动键阵直读，请在下方人工申报补充旋钮/侧键位置与行为。',
      detectedControls: [],
      specialSlots: [],
      totalActiveSlots: 0,
      maxKeyIndex: -1,
    };
  }
  if (!hidDevice) {
    throw new Error('未找到真实 WebHID 设备句柄');
  }

  onProgress?.(15, '正在初始化迈从只读协议通道...');
  const MchoseKeyboardProtocol = globalThis.__OPENFLUX_VENDOR_PROBE_ADAPTERS__?.mchose?.MchoseKeyboardProtocol;
  if (typeof MchoseKeyboardProtocol !== 'function') {
    onProgress?.(100, '未检测到迈从键盘扩展协议适配器');
    return {
      supported: false,
      protocolFamily: family,
      readOnly: true,
      capturedAt: new Date().toISOString(),
      reason: '请先在扩展中心安装并启用「迈从键盘驱动」扩展后再执行免驱动键阵直读。',
      detectedControls: [],
      specialSlots: [],
      totalActiveSlots: 0,
      maxKeyIndex: -1,
    };
  }
  const proto = new MchoseKeyboardProtocol(hidDevice, { protocolFamily: family, timeoutMs: 1200 });
  try {
    onProgress?.(35, '正在执行只读握手...');
    await proto.probeHandshake({ timeoutMs: 1200 });
    onProgress?.(60, '正在读取出厂默认键阵 (0x07)...');
    const defaultMatrix = await proto.readDefaultKeyMatrix(0, 0, 128);
    onProgress?.(82, '正在读取当前用户键阵 (0x08)...');
    let userMatrix = new Uint8Array(0);
    try {
      userMatrix = await proto.readUserKeyMatrix(0, 0, 128);
    } catch {
      // 忽略部分固件用户键阵读取异常，保留出厂键阵结果
    }
    const detected = detectMchoseSpecialControlsFromMatrix(defaultMatrix, [], new Set());
    const slotStats = extractMchoseSpecialSlots(defaultMatrix, userMatrix, detected);
    onProgress?.(100, `键阵只读探测完成，识别到 ${detected.length} 组候选特殊键`);
    return {
      supported: true,
      protocolFamily: family,
      readOnly: true,
      capturedAt: new Date().toISOString(),
      ...slotStats,
      detectedControls: detected.map((d) => ({
        id: d.id,
        kind: d.specialControl?.kind || 'single-function',
        title: d.specialControl?.title || d.displayName || d.label,
        slots: (d.specialControl?.slots || []).map((s) => ({
          id: s.id,
          label: s.label,
          keyIndex: s.keyIndex,
          defaultFunctionLabel: s.defaultFunctionLabel,
        })),
      })),
    };
  } finally {
    try {
      proto.detach();
    } catch {
      // ignore cleanup error
    }
  }
}
