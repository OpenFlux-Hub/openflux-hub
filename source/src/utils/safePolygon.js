/**
 * 悬浮窗安全三角（Safe Polygon / Safe Triangle）几何判定与定时守卫
 *
 * 原理：
 * 鼠标离开触发器（如 `i` 提示按钮或侧边栏按钮）移向悬浮窗时，
 * 计算「离开点 + 悬浮窗外扩四角」的 2D 凸包（天然形成连接鼠标与悬浮窗最近两角的安全三角通道）。
 * - 鼠标进入安全三角时：窗口保持开启，并启动宽容驻留定时（默认 520ms）；若鼠标始终停在三角空白处超过该时间则自动关闭；
 * - 鼠标进入悬浮窗或返回触发器外扩热区时：立即取消关闭定时，窗口持续保持开启；
 * - 鼠标移出安全三角外部时：经短暂防抖（默认 110ms）后立即关闭，既不误关也不拖沓。
 */

export function isPointInRect(point, rect, buffer = 0) {
  if (!point || !rect) return false;
  return (
    point.x >= rect.left - buffer &&
    point.x <= rect.right + buffer &&
    point.y >= rect.top - buffer &&
    point.y <= rect.bottom + buffer
  );
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/**
 * Andrew 单调链 2D 凸包算法：返回逆时针凸多边形顶点数组
 */
export function computeConvexHull(points) {
  if (!Array.isArray(points) || points.length <= 2) return points || [];
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));

  const lower = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

/**
 * 射线法判定点是否在多边形内部（含边界容差）
 */
export function isPointInPolygon(point, polygon) {
  if (!point || !Array.isArray(polygon) || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    // 边界容差：正好压在边上视为在内部
    const onSegment =
      Math.abs(cross(polygon[i], polygon[j], point)) < 1e-3 &&
      point.x >= Math.min(xi, xj) - 1 &&
      point.x <= Math.max(xi, xj) + 1 &&
      point.y >= Math.min(yi, yj) - 1 &&
      point.y <= Math.max(yi, yj) + 1;
    if (onSegment) return true;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * 构造连接「鼠标离开点」与「目标悬浮窗外扩四角」的安全多边形（安全三角 + 悬浮窗包络）
 */
export function buildSafePolygon(exitPoint, panelRect, buffer = 8) {
  if (!exitPoint || !panelRect) return [];
  const b = Math.max(0, Number(buffer) || 0);
  const cx = (panelRect.left + panelRect.right) / 2;
  const cy = (panelRect.top + panelRect.bottom) / 2;
  // 把离开点沿远离悬浮窗中心的方向微退 buffer 像素，避免刚离开边缘时 1~2px 横向微抖掉出三角
  const vx = exitPoint.x - cx;
  const vy = exitPoint.y - cy;
  const len = Math.hypot(vx, vy) || 1;
  const paddedExit = {
    x: exitPoint.x + (vx / len) * b,
    y: exitPoint.y + (vy / len) * b,
  };

  return computeConvexHull([
    paddedExit,
    { x: panelRect.left - b, y: panelRect.top - b },
    { x: panelRect.right + b, y: panelRect.top - b },
    { x: panelRect.right + b, y: panelRect.bottom + b },
    { x: panelRect.left - b, y: panelRect.bottom + b },
  ]);
}

/**
 * 判定鼠标当前坐标是否处于安全走廊（目标悬浮窗 / 触发器外扩热区 / 安全三角多边形）内
 */
export function isPointInSafeCorridor({ point, exitPoint, triggerRect, panelRect, hitSlop = 8, buffer = 8 }) {
  if (!point) return false;
  if (panelRect && isPointInRect(point, panelRect, buffer)) return true;
  if (triggerRect && isPointInRect(point, triggerRect, hitSlop)) return true;
  if (exitPoint && panelRect) {
    const poly = buildSafePolygon(exitPoint, panelRect, buffer);
    return isPointInPolygon(point, poly);
  }
  return false;
}

/**
 * 启动一次基于安全三角的鼠标离开守卫（支持「触发器 -> 悬浮窗」与「悬浮窗 -> 触发器」双向保护）：
 * - 鼠标留在安全三角（或外扩缓冲走廊）内且不超过 safeDwellMs（默认 550ms）时不关闭；
 * - 鼠标进入目标元素本体（或返回来源元素本体）时自动撤防，交由元素自身 onMouseLeave 接管；
 * - 鼠标移出安全三角外部时经 outsideGraceMs（默认 110ms）后触发 onClose。
 *
 * 注意：仅当鼠标真正进入带 DOM onMouseLeave 监听的目标/来源热区时才撤防，
 * 避免停留在无 DOM 监听的缓冲边缘导致悬浮窗永不关闭。
 */
export function createSafeHoverGuard({
  exitPoint,
  getOriginRect,
  getTargetRect,
  getTriggerRect,
  getPanelRect,
  originHitSlop = 0,
  targetHitSlop = 0,
  hitSlop,
  buffer = 10,
  safeDwellMs = 550,
  outsideGraceMs = 110,
  onClose,
}) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const resolveOriginRect = getOriginRect || getTriggerRect;
  const resolveTargetRect = getTargetRect || getPanelRect;
  const resolvedOriginSlop = typeof hitSlop === 'number' && !originHitSlop ? hitSlop : originHitSlop;

  let active = true;
  let dwellTimer = null;
  let outsideTimer = null;

  const cleanup = () => {
    if (!active) return;
    active = false;
    if (dwellTimer) {
      clearTimeout(dwellTimer);
      dwellTimer = null;
    }
    if (outsideTimer) {
      clearTimeout(outsideTimer);
      outsideTimer = null;
    }
    window.removeEventListener('pointermove', handleMove, true);
    window.removeEventListener('mousemove', handleMove, true);
  };

  const triggerClose = () => {
    cleanup();
    onClose?.();
  };

  const armDwellTimer = () => {
    if (dwellTimer) return;
    dwellTimer = setTimeout(() => {
      dwellTimer = null;
      triggerClose();
    }, safeDwellMs);
  };

  const armOutsideTimer = () => {
    if (outsideTimer) return;
    outsideTimer = setTimeout(() => {
      outsideTimer = null;
      triggerClose();
    }, outsideGraceMs);
  };

  const handleMove = (ev) => {
    if (!active) return;
    const pt = { x: ev.clientX, y: ev.clientY };
    const targetRect = typeof resolveTargetRect === 'function' ? resolveTargetRect() : null;
    const originRect = typeof resolveOriginRect === 'function' ? resolveOriginRect() : null;

    // 1. 已进入真实可触发 onMouseLeave 的目标区域，或回到来源真实热区 -> 撤防并保持打开
    if (
      (targetRect && isPointInRect(pt, targetRect, targetHitSlop)) ||
      (originRect && isPointInRect(pt, originRect, resolvedOriginSlop))
    ) {
      cleanup();
      return;
    }

    // 2. 正在安全三角走廊（或目标外扩缓冲带）内 -> 取消外部快关，维持 safeDwellMs 驻留上限
    if (targetRect) {
      const inBuffer = isPointInRect(pt, targetRect, targetHitSlop + buffer);
      const inTriangle = exitPoint
        ? isPointInPolygon(pt, buildSafePolygon(exitPoint, targetRect, Math.max(buffer, targetHitSlop)))
        : false;
      if (inBuffer || inTriangle) {
        if (outsideTimer) {
          clearTimeout(outsideTimer);
          outsideTimer = null;
        }
        armDwellTimer();
        return;
      }
    }

    // 3. 已离开安全三角 -> 取消驻留计时并启动短暂防抖快关
    if (dwellTimer) {
      clearTimeout(dwellTimer);
      dwellTimer = null;
    }
    armOutsideTimer();
  };

  // 刚离开来源区域时先按 safeDwellMs 驻留上限兜底，防止鼠标移出后静止不动导致浮窗残留
  armDwellTimer();
  window.addEventListener('pointermove', handleMove, true);
  window.addEventListener('mousemove', handleMove, true);

  return cleanup;
}
