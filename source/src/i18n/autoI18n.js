/**
 * OpenFlux Hub — 轻量级增量多语言兜底与实时 DOM 翻译引擎（zh-CN / en-US / ja-JP）
 *
 * 设计原则：
 * - 中文默认零开销：切换至 zh-CN 时立即断开 MutationObserver 并从 WeakMap 还原全部已改写节点
 * - 英文 / 日文按需懒加载 v130/ 分模块词典，无损兼容 React 19、独立 .afext 扩展沙盒与动态参数
 * - 严格防死循环：MutationObserver 回调内批量微任务处理 + isApplying 守卫 + takeRecords() 清空
 * - 跳过输入内容与代码块：script / style / noscript / input / textarea / contenteditable / [data-i18n-ignore] / pre
 *   （仍会翻译 placeholder / title / aria-label 属性）
 */

const CJK_RE = /[\u4e00-\u9fff]/;
const WS_WRAP_RE = /^(\s*)([\s\S]*?)(\s*)$/;
const SKIP_TEXT_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'PRE',
  'OPTION',
]);
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'];

const PAREN_ZH_RE = /^([^（）]+?)（([^（）]+)）$/;
const PAREN_EN_RE = /^([^()]+?)\(([^()]+)\)$/;

const COMPOUND_SEPARATORS = [' · ', ' / ', '：', ': ', ' - ', '｜', ' | '];

const origTextMap = new WeakMap();
const origAttrMap = new WeakMap();

let activeLang = 'zh-CN';
let loadedPack = null;
let loadPromise = null;
let observer = null;
let isApplying = false;
let pendingRoots = new Set();
let flushScheduled = false;

function tryMatchPatterns(str, lang, patterns) {
  if (!Array.isArray(patterns) || patterns.length === 0) return null;
  for (const p of patterns) {
    if (!p || !p.re) continue;
    const m = str.match(p.re);
    if (!m) continue;
    const fn = p[lang];
    if (typeof fn === 'function') {
      const out = fn(m);
      if (typeof out === 'string' && out !== str) return out;
    } else if (typeof fn === 'string') {
      return str.replace(p.re, fn);
    }
  }
  return null;
}

function translateSegment(seg, lang, langDict, patterns) {
  const trimmed = seg.trim();
  if (!trimmed || !CJK_RE.test(trimmed)) return seg;
  const hit = langDict && Object.prototype.hasOwnProperty.call(langDict, trimmed)
    ? langDict[trimmed]
    : null;
  if (typeof hit === 'string') {
    const [, lead, , trail] = seg.match(WS_WRAP_RE) || ['', '', trimmed, ''];
    return `${lead}${hit}${trail}`;
  }
  const patHit = tryMatchPatterns(trimmed, lang, patterns);
  if (patHit !== null) {
    const [, lead, , trail] = seg.match(WS_WRAP_RE) || ['', '', trimmed, ''];
    return `${lead}${patHit}${trail}`;
  }
  return null;
}

/**
 * 纯函数：翻译单段文本（保留首尾空白，精确 -> 正则模板 -> 复合分隔符/括号拆分）
 */
export function translateText(raw, lang, dictByLang, patterns = []) {
  if (raw == null) return raw;
  const str = String(raw);
  if (!str || lang === 'zh-CN' || !CJK_RE.test(str)) return str;

  const langDict = dictByLang?.[lang];
  if (!langDict && (!patterns || patterns.length === 0)) return str;

  const wrap = str.match(WS_WRAP_RE);
  const lead = wrap ? wrap[1] : '';
  const core = wrap ? wrap[2] : str;
  const trail = wrap ? wrap[3] : '';

  if (!core || !CJK_RE.test(core)) return str;

  // Stage 1: 精确匹配
  if (langDict && Object.prototype.hasOwnProperty.call(langDict, core)) {
    return `${lead}${langDict[core]}${trail}`;
  }

  // Stage 2: 动态参数正则模板
  const patHit = tryMatchPatterns(core, lang, patterns);
  if (patHit !== null) {
    return `${lead}${patHit}${trail}`;
  }

  // Stage 3a: 括号复合拆分
  const pMatch = core.match(PAREN_ZH_RE) || core.match(PAREN_EN_RE);
  if (pMatch) {
    const left = pMatch[1].trim();
    const inner = pMatch[2].trim();
    const leftT = translateText(left, lang, dictByLang, patterns);
    const innerT = translateText(inner, lang, dictByLang, patterns);
    if (leftT !== left || innerT !== inner) {
      const open = lang === 'ja-JP' ? '（' : ' (';
      const close = lang === 'ja-JP' ? '）' : ')';
      return `${lead}${leftT}${open}${innerT}${close}${trail}`;
    }
  }

  // Stage 3b: 常见分隔符复合拆分
  for (const sep of COMPOUND_SEPARATORS) {
    if (!core.includes(sep)) continue;
    const parts = core.split(sep);
    if (parts.length < 2) continue;
    let changed = false;
    const outParts = parts.map((part) => {
      const t = translateSegment(part, lang, langDict, patterns);
      if (t !== null) {
        if (t !== part) changed = true;
        return t;
      }
      // 允许递归处理嵌套括号/分隔符
      const rec = translateText(part, lang, dictByLang, patterns);
      if (rec !== part) changed = true;
      return rec;
    });
    if (changed) {
      const outSep = sep === '：' && lang === 'en-US' ? ': ' : sep;
      return `${lead}${outParts.join(outSep)}${trail}`;
    }
  }

  return str;
}

function shouldSkipTextNode(node) {
  const parent = node?.parentElement;
  if (!parent) return true;
  if (SKIP_TEXT_TAGS.has(parent.tagName)) return true;
  if (parent.isContentEditable) return true;
  if (parent.closest?.('[data-i18n-ignore], [contenteditable="true"], code[data-raw], pre')) {
    return true;
  }
  return false;
}

function shouldSkipAttrElement(el) {
  if (!el || el.nodeType !== 1) return true;
  if (el.closest?.('[data-i18n-ignore]')) return true;
  return false;
}

function processTextNode(node, lang, pack) {
  if (!node || node.nodeType !== 3) return;
  if (lang === 'zh-CN') {
    if (origTextMap.has(node)) {
      const orig = origTextMap.get(node);
      if (node.nodeValue !== orig) {
        node.nodeValue = orig;
      }
    }
    return;
  }
  if (shouldSkipTextNode(node)) return;

  const current = node.nodeValue || '';
  if (CJK_RE.test(current)) {
    // 当前文本是中文（初次扫描或 React 更新了新中文内容），记录为权威原文
    origTextMap.set(node, current);
  }
  const sourceText = origTextMap.get(node);
  if (!sourceText || !CJK_RE.test(sourceText)) return;

  const translated = translateText(sourceText, lang, pack.dict, pack.patterns);
  if (translated !== current) {
    node.nodeValue = translated;
  }
}

function processElementAttrs(el, lang, pack) {
  if (shouldSkipAttrElement(el)) return;
  let map = origAttrMap.get(el);

  if (lang === 'zh-CN') {
    if (!map) return;
    for (const attr of TRANSLATABLE_ATTRS) {
      if (map.has(attr)) {
        const orig = map.get(attr);
        if (el.getAttribute(attr) !== orig) {
          el.setAttribute(attr, orig);
        }
      }
    }
    return;
  }

  for (const attr of TRANSLATABLE_ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const current = el.getAttribute(attr) || '';
    if (CJK_RE.test(current)) {
      if (!map) {
        map = new Map();
        origAttrMap.set(el, map);
      }
      map.set(attr, current);
    }
    const sourceText = map?.get(attr);
    if (!sourceText || !CJK_RE.test(sourceText)) continue;
    const translated = translateText(sourceText, lang, pack.dict, pack.patterns);
    if (translated !== current) {
      el.setAttribute(attr, translated);
    }
  }
}

function walkAndApply(root, lang, pack) {
  if (!root || typeof document === 'undefined') return;
  if (root.nodeType === 3) {
    processTextNode(root, lang, pack);
    return;
  }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;

  if (root.nodeType === 1) {
    processElementAttrs(root, lang, pack);
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === 3) {
      processTextNode(node, lang, pack);
    } else if (node.nodeType === 1) {
      processElementAttrs(node, lang, pack);
    }
    node = walker.nextNode();
  }
}

function flushMutations() {
  flushScheduled = false;
  if (activeLang === 'zh-CN' || !loadedPack || isApplying) {
    pendingRoots.clear();
    return;
  }
  const roots = Array.from(pendingRoots);
  pendingRoots.clear();
  isApplying = true;
  try {
    for (const root of roots) {
      if (root && (root.isConnected || root === document.body)) {
        walkAndApply(root, activeLang, loadedPack);
      }
    }
    observer?.takeRecords();
  } finally {
    isApplying = false;
  }
}

function scheduleFlush() {
  if (flushScheduled) return;
  flushScheduled = true;
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(flushMutations);
  } else {
    Promise.resolve().then(flushMutations);
  }
}

function ensureObserver() {
  if (observer || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  observer = new MutationObserver((mutations) => {
    if (isApplying || activeLang === 'zh-CN' || !loadedPack) return;
    for (const m of mutations) {
      if (m.type === 'characterData' && m.target) {
        pendingRoots.add(m.target);
      } else if (m.type === 'attributes' && m.target) {
        pendingRoots.add(m.target);
      } else if (m.type === 'childList' && m.addedNodes?.length) {
        for (const n of m.addedNodes) {
          pendingRoots.add(n);
        }
      }
    }
    if (pendingRoots.size > 0) {
      scheduleFlush();
    }
  });

  if (document.body) {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATABLE_ATTRS,
    });
  }
}

export function stopAutoI18n() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  pendingRoots.clear();
  flushScheduled = false;
}

async function ensurePackLoaded() {
  if (loadedPack) return loadedPack;
  if (!loadPromise) {
    loadPromise = import('./locales/v130/index.js')
      .then((mod) => {
        loadedPack = {
          dict: mod.V130_DICT || { 'en-US': {}, 'ja-JP': {} },
          patterns: mod.DYNAMIC_PATTERNS || [],
        };
        return loadedPack;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

export function applyAutoI18nLanguage(language) {
  const nextLang = language === 'en-US' || language === 'ja-JP' ? language : 'zh-CN';
  activeLang = nextLang;

  if (typeof document === 'undefined' || !document.body) return;

  if (nextLang === 'zh-CN') {
    stopAutoI18n();
    if (loadedPack) {
      isApplying = true;
      try {
        walkAndApply(document.body, 'zh-CN', loadedPack);
      } finally {
        isApplying = false;
      }
    }
    return;
  }

  void ensurePackLoaded()
    .then((pack) => {
      if (activeLang !== nextLang || !document.body) return;
      isApplying = true;
      try {
        walkAndApply(document.body, nextLang, pack);
      } finally {
        isApplying = false;
      }
      ensureObserver();
      observer?.takeRecords();
    })
    .catch(() => {
      // 懒加载失败时静默保持原样，避免影响界面渲染
    });
}
