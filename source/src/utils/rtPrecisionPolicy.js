/**
 * RT 精度档位持久化与切键保护策略 + 高性能模式自动激活防回弹策略（GitHub Issue #5）
 */

export const RT_PRESS_PRECISION_KEY = 'astraflux_rt_press_precision_v1';
export const RT_RELEASE_PRECISION_KEY = 'astraflux_rt_release_precision_v1';

export const ALLOWED_RT_PRECISIONS = ['0.1mm', '0.01mm', '0.005mm', '0.001mm'];
export const DEFAULT_RT_PRECISION = '0.01mm';

const PRECISION_STEP_MAP = {
  '0.1mm': 0.1,
  '0.01mm': 0.01,
  '0.005mm': 0.005,
  '0.001mm': 0.001,
};

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function') return storage;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

export function getPrecisionStorageKey(kind = 'press') {
  return kind === 'release' ? RT_RELEASE_PRECISION_KEY : RT_PRESS_PRECISION_KEY;
}

export function normalizeRtPrecision(value, fallback = DEFAULT_RT_PRECISION) {
  if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(PRECISION_STEP_MAP, value)) {
    return value;
  }
  return Object.prototype.hasOwnProperty.call(PRECISION_STEP_MAP, fallback)
    ? fallback
    : DEFAULT_RT_PRECISION;
}

export function getPrecisionStep(precision) {
  return PRECISION_STEP_MAP[normalizeRtPrecision(precision)];
}

export function isUltraPrecisionTier(precision) {
  return precision === '0.001mm' || precision === '0.005mm';
}

export function loadRtPrecision(kind = 'press', fallback = DEFAULT_RT_PRECISION, storage = null) {
  const safeFallback = normalizeRtPrecision(fallback, DEFAULT_RT_PRECISION);
  const store = resolveStorage(storage);
  if (!store) return safeFallback;
  try {
    const raw = store.getItem(getPrecisionStorageKey(kind));
    if (!raw) return safeFallback;
    return normalizeRtPrecision(raw, safeFallback);
  } catch {
    return safeFallback;
  }
}

export function saveRtPrecision(kind = 'press', precision = DEFAULT_RT_PRECISION, storage = null) {
  const normalized = normalizeRtPrecision(precision, DEFAULT_RT_PRECISION);
  const store = resolveStorage(storage);
  if (!store || typeof store.setItem !== 'function') return normalized;
  try {
    store.setItem(getPrecisionStorageKey(kind), normalized);
  } catch {}
  return normalized;
}

/**
 * 选中按键回填 RT 数值时解析目标精度档位：
 * - 绝不允许把用户当前精度档位变粗/降级（如 0.001mm 选中 0.5mm 或 0.3mm 键后仍保持 0.001mm）
 * - 仅当硬件按键值本身需要比当前档位更细的步长以防止截断时，才向更细档位提升
 */
export function resolvePrecisionOnKeySelect(currentPrecision, keyRtValue) {
  const current = normalizeRtPrecision(currentPrecision, DEFAULT_RT_PRECISION);
  const num = Number(keyRtValue);
  if (!Number.isFinite(num) || num <= 0) {
    return current;
  }

  const um = Math.round(num * 1000);
  if (um <= 0) {
    return current;
  }

  let required = '0.1mm';
  if (um <= 1 || um % 5 !== 0) {
    required = '0.001mm';
  } else if (um <= 5 || um % 10 !== 0) {
    required = '0.005mm';
  } else if (um <= 10 || um % 100 !== 0) {
    required = '0.01mm';
  }

  return getPrecisionStep(required) < getPrecisionStep(current) ? required : current;
}

export function hasUltraPrecisionPerformance(perf) {
  if (!perf || typeof perf !== 'object') return false;
  const rtp = typeof perf.rtPress === 'number' ? perf.rtPress : null;
  const rtr = typeof perf.rtRelease === 'number' ? perf.rtRelease : null;
  const ap =
    typeof perf.rtFirstTouch === 'number'
      ? perf.rtFirstTouch
      : typeof perf.normalPress === 'number'
      ? perf.normalPress
      : null;
  return (
    (rtp !== null && rtp > 0 && rtp <= 0.005) ||
    (rtr !== null && rtr > 0 && rtr <= 0.005) ||
    (ap !== null && ap > 0 && ap < 0.01)
  );
}

/**
 * 判断后台硬件回读是否允许自动激活高性能模式：
 * - 用户显式关闭后（userDisabledFury === true）绝不反弹
 * - 当前设备首次硬件回读已完成（alreadyHydrated === true）后不再反复弹回
 */
export function shouldAutoEnableFuryMode({
  hasUltraPrecision = false,
  currentFuryMode = false,
  userDisabledFury = false,
  alreadyHydrated = false,
} = {}) {
  if (!hasUltraPrecision) return false;
  if (currentFuryMode) return false;
  if (userDisabledFury) return false;
  if (alreadyHydrated) return false;
  return true;
}
