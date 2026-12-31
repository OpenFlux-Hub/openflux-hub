/**
 * 设备配置库导入去重与冲突检测工具
 *
 * 职责：
 * 1. 从探针 JSON / 运行时设备档案中提取标准化 VID:PID 与最新时间戳
 * 2. 批量导入时自动对批内重复 VID:PID 去重（默认以时间戳最新、字段更完整的条目为主）
 * 3. 与当前本地设备库比对冲突，计算默认推荐策略（以最新为主）并输出给用户二选一确认
 */

export function parseTimestampMs(raw) {
  if (raw == null || raw === '') return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 1e12 ? raw : (raw > 1e9 ? raw * 1000 : 0);
  }
  const str = String(raw).trim();
  if (!str) return 0;
  // 兼容类似 20261015_1355 或 YYYY-MM-DD / ISO 时间
  const compactMatch = str.match(/^(\d{4})(\d{2})(\d{2})[_-]?(\d{2})(\d{2})(\d{2})?$/);
  if (compactMatch) {
    const [, y, mo, d, h, mi, s = '00'] = compactMatch;
    const ms = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:${s}Z`);
    return Number.isFinite(ms) ? ms : 0;
  }
  const parsed = Date.parse(str);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function extractProfileVidPid(obj) {
  if (!obj || typeof obj !== 'object') return { vendorId: 0, productId: 0, key: '' };
  const hf = obj.hardwareFingerprint || {};
  const dp = obj.deviceProfile || {};
  const parseHexOrDec = (v) => {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const s = String(v).trim();
    if (/^0x[0-9a-f]+$/i.test(s)) return parseInt(s, 16) || 0;
    return Number(s) || 0;
  };
  const vendorId =
    parseHexOrDec(obj.vendorId) ||
    parseHexOrDec(hf.vendorIdDec) ||
    parseHexOrDec(hf.vendorIdHex) ||
    parseHexOrDec(hf.vendorId) ||
    parseHexOrDec(dp.vendorId);
  const productId =
    parseHexOrDec(obj.productId) ||
    parseHexOrDec(hf.productIdDec) ||
    parseHexOrDec(hf.productIdHex) ||
    parseHexOrDec(hf.productId) ||
    parseHexOrDec(dp.productId);
  if (!vendorId || !productId) return { vendorId: 0, productId: 0, key: '' };
  return { vendorId, productId, key: `${vendorId}:${productId}` };
}

export function extractProfileTimestamp(obj, fallbackMs = 0) {
  if (!obj || typeof obj !== 'object') return parseTimestampMs(fallbackMs);
  const candidates = [
    obj.localEditsAt,
    obj.updatedAt,
    obj.importedAt,
    obj.meta?.collectedAt,
    obj.meta?.exportedAt,
    obj.meta?.generatedAt,
    obj.meta?.updatedAt,
    obj.deviceProfile?.updatedAt,
    obj.collectedAt,
    obj.probedAt,
    obj.exportedAt,
    obj.timestamp,
    fallbackMs,
  ];
  let best = 0;
  for (const c of candidates) {
    const ms = parseTimestampMs(c);
    if (ms > best) best = ms;
  }
  return best;
}

export function formatTimestampLabel(ms) {
  if (!ms || !Number.isFinite(ms)) return '无时间戳';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '无时间戳';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function extractProfileSummary(obj, { fileName = '', fallbackMs = 0 } = {}) {
  const { vendorId, productId, key } = extractProfileVidPid(obj);
  const dp = obj?.deviceProfile || {};
  const meta = obj?.meta || {};
  const timestamp = extractProfileTimestamp(obj, fallbackMs);
  const keyCount = Number(
    obj?.matrixLayout?.physicalKeys?.length ||
    obj?.totalKeyCount ||
    obj?.totalKeys ||
    dp?.totalKeyCount ||
    dp?.totalKeys ||
    obj?._hardwareDetails?.totalKeys ||
    0
  );
  const switchCount = Number(
    obj?.supportedSwitches?.length ||
    dp?.supportedSwitches?.length ||
    obj?.axisAndCalibration?.supportedSwitches?.length ||
    obj?.axisAndCalibration?.boardAxisSkuList?.length ||
    0
  );
  const name =
    obj?.name ||
    dp?.name ||
    obj?.model ||
    dp?.model ||
    meta?.model ||
    fileName ||
    (vendorId && productId ? `设备 0x${vendorId.toString(16).toUpperCase()}:0x${productId.toString(16).toUpperCase()}` : '未知设备');
  const brand = obj?.brand || dp?.brand || meta?.brandName || '';
  const model = obj?.model || dp?.model || '';
  return {
    key,
    vendorId,
    productId,
    vidHex: vendorId ? `0x${vendorId.toString(16).toUpperCase().padStart(4, '0')}` : '',
    pidHex: productId ? `0x${productId.toString(16).toUpperCase().padStart(4, '0')}` : '',
    name,
    brand,
    model,
    keyCount,
    switchCount,
    timestamp,
    timestampLabel: formatTimestampLabel(timestamp),
    fileName,
    hasLocalEdits: Boolean(obj?.localEditsAt),
  };
}

function richnessScore(summary) {
  let score = 0;
  if (summary.keyCount > 0) score += 2;
  if (summary.switchCount > 0) score += 2;
  if (summary.brand && !/通用|未知|星闪方案/.test(summary.brand)) score += 1;
  if (summary.hasLocalEdits) score += 1;
  return score;
}

/**
 * 判断候选 B 是否应优先替代候选 A（默认以最新时间戳为主，时间相同则优先信息更完整者）
 */
export function isIncomingPreferred(existingSummary, incomingSummary) {
  const existTs = existingSummary?.timestamp || 0;
  const incTs = incomingSummary?.timestamp || 0;
  if (incTs !== existTs) {
    return incTs > existTs;
  }
  const existScore = richnessScore(existingSummary || {});
  const incScore = richnessScore(incomingSummary || {});
  return incScore >= existScore;
}

/**
 * 对同一批待导入条目按 VID:PID 去重，自动保留最新的一份
 * items: [{ payload, fileName?, lastModified? }]
 */
export function deduplicateIncomingBatch(items = []) {
  const byKey = new Map();
  const passthrough = [];
  const droppedDuplicates = [];

  for (const item of items) {
    const summary = extractProfileSummary(item?.payload, {
      fileName: item?.fileName || '',
      fallbackMs: item?.lastModified || 0,
    });
    if (!summary.key) {
      passthrough.push({ ...item, summary });
      continue;
    }
    const prev = byKey.get(summary.key);
    if (!prev) {
      byKey.set(summary.key, { ...item, summary });
      continue;
    }
    if (isIncomingPreferred(prev.summary, summary)) {
      droppedDuplicates.push({ key: summary.key, kept: summary, dropped: prev.summary });
      byKey.set(summary.key, { ...item, summary });
    } else {
      droppedDuplicates.push({ key: summary.key, kept: prev.summary, dropped: summary });
    }
  }

  return {
    uniqueItems: [...byKey.values(), ...passthrough],
    droppedDuplicates,
  };
}

/**
 * 对比待导入设备与现有数据库，拆分无冲突项与冲突项（每条冲突默认给出以最新为主的推荐选项）
 */
export function detectImportConflicts(incomingItems = [], existingProfileGetter) {
  const { uniqueItems, droppedDuplicates } = deduplicateIncomingBatch(incomingItems);
  const nonConflicting = [];
  const conflicts = [];

  for (const item of uniqueItems) {
    const { vendorId, productId, key } = item.summary;
    const existing = vendorId && productId && typeof existingProfileGetter === 'function'
      ? existingProfileGetter(vendorId, productId)
      : null;

    if (!existing) {
      nonConflicting.push(item);
      continue;
    }

    const existingSummary = extractProfileSummary(existing, { fileName: '当前库内档案' });
    const preferIncoming = isIncomingPreferred(existingSummary, item.summary);
    conflicts.push({
      key,
      existing,
      existingSummary,
      incoming: item,
      incomingSummary: item.summary,
      recommendedChoice: preferIncoming ? 'incoming' : 'existing',
      newerSide:
        item.summary.timestamp > existingSummary.timestamp
          ? 'incoming'
          : existingSummary.timestamp > item.summary.timestamp
            ? 'existing'
            : 'tie',
    });
  }

  return {
    nonConflicting,
    conflicts,
    droppedDuplicates,
  };
}
