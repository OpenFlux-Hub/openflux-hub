export function normalizeTooltipText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * 立刻将原生 HTML title 迁移为 data-tooltip，防止 Chromium / Windows 弹出不协调的原生黑框提示，
 * 同时按无障碍规范保留纯图标按钮的 aria-label。
 */
export function migrateNativeTitle(el) {
  if (!el || typeof el.getAttribute !== 'function') return '';
  if (el.hasAttribute('data-tooltip-disabled')) return '';

  if (el.hasAttribute('title')) {
    const rawTitle = normalizeTooltipText(el.getAttribute('title'));
    el.removeAttribute('title');
    if (rawTitle) {
      el.setAttribute('data-tooltip', rawTitle);
      if (!el.getAttribute('aria-label') && !normalizeTooltipText(el.textContent)) {
        el.setAttribute('aria-label', rawTitle);
      }
      return rawTitle;
    }
    el.removeAttribute('data-tooltip');
    return '';
  }

  return normalizeTooltipText(el.getAttribute('data-tooltip'));
}

export function findTooltipTrigger(node) {
  if (!node || typeof node.closest !== 'function') return null;
  let cursor = node;
  while (cursor && cursor !== document.body && cursor !== document.documentElement) {
    if (cursor.hasAttribute?.('data-tooltip-disabled')) return null;
    if (cursor.hasAttribute?.('title') || cursor.hasAttribute?.('data-tooltip')) {
      const text = migrateNativeTitle(cursor);
      if (text) return { element: cursor, text };
    }
    cursor = cursor.parentElement;
  }
  return null;
}

export function getAccessibleName(el) {
  if (!el) return '';
  const ariaLabel = normalizeTooltipText(el.getAttribute('aria-label'));
  if (ariaLabel) return ariaLabel;
  return normalizeTooltipText(el.textContent);
}
