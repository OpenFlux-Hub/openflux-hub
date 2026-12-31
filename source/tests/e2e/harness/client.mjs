import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, '../../../..');
export const SOURCE_DIR = path.resolve(__dirname, '../../..');
export const ELECTRON_EXE = path.resolve(SOURCE_DIR, 'tools/electron-bin/electron.exe');
export const RUNNER_SCRIPT = path.resolve(__dirname, 'electron-runner.cjs');
export const DIST_HTML = path.resolve(SOURCE_DIR, 'dist/index.html');

export const DEFAULT_AE64_DEVICE = {
  id: 'ae64_max_1ca6_300d',
  vendorId: 0x1ca6,
  productId: 0x300d,
  productName: 'AE64-MAX',
  sn: '123456789123',
  collections: [{ usagePage: 0xffb0, usage: 0x01 }],
};

export class HarnessClient {
  constructor({ child, port, userDataDir, tmpRoot }) {
    this.child = child;
    this.port = port;
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.userDataDir = userDataDir;
    this.tmpRoot = tmpRoot;
    this._closed = false;
    this._caseCounter = 0;
  }

  async _request(method, endpoint, body) {
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    if (!res.ok) {
      const msg = parsed?.error || `HTTP ${res.status} on ${method} ${endpoint}`;
      throw new Error(msg);
    }
    return parsed;
  }

  nextPartition(prefix = 'case') {
    this._caseCounter += 1;
    return `persist:${prefix}-${Date.now()}-${this._caseCounter}`;
  }

  async newSession(opts = {}) {
    const partition = opts.partition || this.nextPartition('session');
    return await this._request('POST', '/session/new', {
      ...opts,
      partition,
    });
  }

  async reload(opts = {}) {
    return await this._request('POST', '/session/reload', opts);
  }

  async resize(width, height) {
    return await this._request('POST', '/session/resize', { width, height });
  }

  async eval(fnOrScript, ...args) {
    let script;
    if (typeof fnOrScript === 'function') {
      script = `(${fnOrScript.toString()})(...${JSON.stringify(args)})`;
    } else {
      script = String(fnOrScript);
    }
    const res = await this._request('POST', '/session/eval', { script });
    return res?.value;
  }

  async waitFor(predicateFn, { timeoutMs = 8000, intervalMs = 60, message = 'Condition timed out' } = {}) {
    const deadline = Date.now() + timeoutMs;
    let lastErr = null;
    while (Date.now() < deadline) {
      try {
        const result = await predicateFn();
        if (result) return result;
      } catch (err) {
        lastErr = err;
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    throw new Error(lastErr ? `${message}: ${lastErr.message}` : message);
  }

  async waitForText(pattern, opts = {}) {
    const isRegex = pattern instanceof RegExp;
    const source = isRegex ? pattern.source : String(pattern);
    const flags = isRegex ? pattern.flags.replace('g', '') : '';
    return await this.waitFor(
      async () =>
        await this.eval(
          (src, flg, reMode) => {
            const text = document.body?.innerText || '';
            if (reMode) return new RegExp(src, flg).test(text);
            return text.includes(src);
          },
          source,
          flags,
          isRegex
        ),
      { ...opts, message: opts.message || `Timed out waiting for text: ${pattern}` }
    );
  }

  async getTextContent(selector = 'body') {
    return await this.eval((sel) => {
      const el = document.querySelector(sel);
      return el ? el.innerText || el.textContent || '' : '';
    }, selector);
  }

  async hasText(pattern, selector = 'body') {
    const isRegex = pattern instanceof RegExp;
    return await this.eval(
      (sel, src, flg, reMode) => {
        const el = document.querySelector(sel);
        const text = el ? el.innerText || el.textContent || '' : '';
        return reMode ? new RegExp(src, flg).test(text) : text.includes(src);
      },
      selector,
      isRegex ? pattern.source : String(pattern),
      isRegex ? pattern.flags.replace('g', '') : '',
      isRegex
    );
  }

  async clickText(pattern, { selector = 'button, a, [role="button"], [role="tab"], label, div, span', index = 0, exact = false, rootSelector = 'body' } = {}) {
    const isRegex = pattern instanceof RegExp;
    const res = await this.eval(
      (rootSel, sel, src, flg, reMode, idx, isExact) => {
        let root = document.body;
        if (rootSel && rootSel !== 'body') {
          const roots = Array.from(document.querySelectorAll(rootSel));
          root = roots[roots.length - 1] || null;
          if (!root) return { ok: false, count: 0 };
        }
        const nodes = Array.from(root.querySelectorAll(sel));
        const re = reMode ? new RegExp(src, flg) : null;
        const matches = nodes.filter((el) => {
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const txt = (el.innerText || el.textContent || '').trim();
          if (!txt) return false;
          if (re) return isExact ? re.test(txt) && txt.replace(re, '').trim() === '' : re.test(txt);
          return isExact ? txt === src : txt.includes(src);
        });
        // Prefer deepest / most specific clickable element
        const clickable = matches.filter((el) => {
          const tag = el.tagName.toLowerCase();
          return tag === 'button' || tag === 'a' || tag === 'label' || el.getAttribute('role') === 'button' || el.getAttribute('role') === 'tab' || matches.every((other) => other === el || !el.contains(other));
        });
        const list = clickable.length > 0 ? clickable : matches;
        const target = list[idx];
        if (!target) return { ok: false, count: list.length };
        target.scrollIntoView({ block: 'center', inline: 'center' });
        target.click();
        return { ok: true, text: (target.innerText || target.textContent || '').trim() };
      },
      rootSelector,
      selector,
      isRegex ? pattern.source : String(pattern),
      isRegex ? pattern.flags.replace('g', '') : '',
      isRegex,
      index,
      exact
    );
    if (!res?.ok) {
      throw new Error(`clickText(${pattern}) failed: no matching visible element found`);
    }
    return res;
  }

  async clickSelector(selector, { index = 0 } = {}) {
    const res = await this.eval(
      (sel, idx) => {
        const list = Array.from(document.querySelectorAll(sel));
        const target = list[idx];
        if (!target) return { ok: false, count: list.length };
        target.scrollIntoView({ block: 'center', inline: 'center' });
        target.click();
        return { ok: true };
      },
      selector,
      index
    );
    if (!res?.ok) {
      throw new Error(`clickSelector(${selector}) failed: found ${res?.count ?? 0}`);
    }
    return res;
  }

  async setInput(selector, value, { index = 0 } = {}) {
    const res = await this.eval(
      (sel, val, idx) => {
        const list = Array.from(document.querySelectorAll(sel));
        const el = list[idx];
        if (!el) return { ok: false };
        const proto =
          el.tagName === 'TEXTAREA'
            ? HTMLTextAreaElement.prototype
            : el.tagName === 'SELECT'
              ? HTMLSelectElement.prototype
              : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, String(val));
        else el.value = String(val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { ok: true, value: el.value };
      },
      selector,
      value,
      index
    );
    if (!res?.ok) {
      throw new Error(`setInput(${selector}) failed: element not found`);
    }
    return res;
  }

  async setFileInput(selector, { name, mimeType = 'application/octet-stream', contentBase64, contentText, index = 0 } = {}) {
    const b64 =
      contentBase64 !== undefined
        ? contentBase64
        : Buffer.from(String(contentText || ''), 'utf-8').toString('base64');
    const res = await this.eval(
      (sel, fileName, type, base64Data, idx) => {
        const list = Array.from(document.querySelectorAll(sel));
        const input = list[idx];
        if (!input) return { ok: false, reason: 'input not found' };
        const binStr = atob(base64Data);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const file = new File([bytes], fileName, { type });
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return { ok: true, size: file.size };
      },
      selector,
      name,
      mimeType,
      b64,
      index
    );
    if (!res?.ok) {
      throw new Error(`setFileInput(${selector}) failed: ${res?.reason || 'unknown'}`);
    }
    return res;
  }

  async getComputedStyle(selector, props = ['borderRadius', 'backdropFilter', 'fontFamily', 'backgroundColor', 'color']) {
    return await this.eval(
      (sel, propList) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        const out = {};
        for (const p of propList) {
          out[p] = cs[p] ?? cs.getPropertyValue(p);
        }
        return out;
      },
      selector,
      props
    );
  }

  async getRootAttributes() {
    return await this.eval(() => {
      const root = document.documentElement;
      return {
        theme: root.getAttribute('data-theme'),
        performanceMode: root.getAttribute('data-performance-mode'),
        themeStyle: root.getAttribute('data-theme-style'),
        themeTransitioning: root.getAttribute('data-theme-transitioning'),
        classList: Array.from(root.classList),
      };
    });
  }

  async getCssVars(names) {
    return await this.eval((varNames) => {
      const cs = getComputedStyle(document.documentElement);
      const out = {};
      for (const n of varNames) {
        out[n] = cs.getPropertyValue(n).trim();
      }
      return out;
    }, names);
  }

  async getLocalStorage(key) {
    return await this.eval((k) => window.localStorage.getItem(k), key);
  }

  async setLocalStorage(key, value) {
    return await this.eval((k, v) => {
      if (v === null || v === undefined) window.localStorage.removeItem(k);
      else window.localStorage.setItem(k, String(v));
    }, key, value);
  }

  async getIndexedDbSnapshot(dbName) {
    return await this.eval(async (name) => {
      if (typeof indexedDB === 'undefined') return { exists: false, stores: {} };
      const dbs = indexedDB.databases ? await indexedDB.databases() : [];
      const found = dbs.some((d) => d.name === name);
      if (!found && dbs.length > 0) return { exists: false, stores: {} };
      return await new Promise((resolve) => {
        const req = indexedDB.open(name);
        req.onerror = () => resolve({ exists: false, stores: {} });
        req.onsuccess = () => {
          const db = req.result;
          const storeNames = Array.from(db.objectStoreNames);
          if (storeNames.length === 0) {
            db.close();
            resolve({ exists: found, stores: {} });
            return;
          }
          const stores = {};
          const tx = db.transaction(storeNames, 'readonly');
          let pending = storeNames.length;
          for (const sn of storeNames) {
            const getAllReq = tx.objectStore(sn).getAll();
            getAllReq.onsuccess = () => {
              stores[sn] = (getAllReq.result || []).map((rec) => {
                if (rec && typeof rec === 'object') {
                  const copy = { ...rec };
                  for (const k of Object.keys(copy)) {
                    if (copy[k] instanceof Blob) {
                      copy[k] = { __blob: true, size: copy[k].size, type: copy[k].type };
                    }
                  }
                  return copy;
                }
                return rec;
              });
              if (--pending === 0) {
                db.close();
                resolve({ exists: true, stores });
              }
            };
            getAllReq.onerror = () => {
              stores[sn] = [];
              if (--pending === 0) {
                db.close();
                resolve({ exists: true, stores });
              }
            };
          }
        };
      });
    }, dbName);
  }

  async mockHid(update) {
    return await this._request('POST', '/session/hid', update);
  }

  async updateElectron(electronState, clearTelemetry = false) {
    return await this._request('POST', '/session/electron', { electronState, clearTelemetry });
  }

  async getTelemetry() {
    return await this._request('GET', '/session/telemetry');
  }

  async clearTelemetry() {
    return await this._request('POST', '/session/electron', { clearTelemetry: true });
  }

  async screenshot(outPath) {
    return await this._request('POST', '/session/screenshot', outPath ? { outPath } : {});
  }

  async acceptDisclaimer() {
    const hasDisclaimer = await this.hasText(/免责声明|Disclaimer|同意并继续|已知晓风险/i);
    if (!hasDisclaimer) return false;
    await this.eval(() => {
      const cb = document.querySelector('input[type="checkbox"]');
      if (cb && !cb.checked) cb.click();
    });
    await new Promise((r) => setTimeout(r, 60));
    await this.clickText(/同意并继续|已知晓风险|Accept|Continue/i, { selector: 'button' });
    await new Promise((r) => setTimeout(r, 150));
    return true;
  }

  async openGlobalSettings(section = 'general') {
    const alreadyOpen = await this.hasText(/常规设置|General Settings|一般設定|全体設定|返回主页|Back to Home|ホームに戻る/i, '.fixed.inset-0:not(.pointer-events-none)');
    if (!alreadyOpen) {
      const clicked = await this.eval(() => {
        const btn = Array.from(document.querySelectorAll('header button')).find((b) => {
          const t = (b.getAttribute('title') || '') + ' ' + (b.getAttribute('aria-label') || '');
          return (
            /常规设置|全局设置|Global Settings|Settings|設定|一般設定|アップデート|アバウト/i.test(t) ||
            b.querySelector('svg.lucide-settings-2, svg.lucide-settings')
          );
        });
        if (!btn) return false;
        btn.click();
        return true;
      });
      if (!clicked) {
        await this.clickText(/关于|About|ドライバー情報/i, { selector: 'aside button, button' });
      }
      await this.waitFor(() => this.eval(() => Boolean(document.querySelector('.fixed.inset-0 aside button, [role="dialog"] aside button'))), { timeoutMs: 2500 });
      await new Promise((r) => setTimeout(r, 150));
    }

    const sectionRegexes = {
      general: /常规设置|General|一般設定|基本設定/i,
      notifications: /消息通知|Notifications|通知設定/i,
      feedback: /反馈|Feedback|フィードバック/i,
      updates: /软件更新|Updates|更新センター|ソフトウェア更新/i,
      about: /关于|About|ドライバー情報/i,
    };
    const rx = sectionRegexes[section];
    if (rx) {
      await this.clickText(rx, {
        selector: '.fixed.inset-0 aside button, [role="dialog"] aside button',
      });
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  async closeModalIfOpen() {
    const hadModal = await this.eval(() => {
      const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).filter((m) => {
        const cs = getComputedStyle(m);
        return cs.display !== 'none' && cs.visibility !== 'hidden';
      });
      if (modals.length === 0) return false;
      const topModal = modals[modals.length - 1];
      const buttons = Array.from(topModal.querySelectorAll('button'));
      const closeBtn = buttons.find((b) => {
        if (b.closest('header.app-titlebar')) return false;
        const t = (b.getAttribute('title') || '') + ' ' + (b.getAttribute('aria-label') || '');
        const txt = (b.innerText || '').trim();
        return (
          /返回主页|Back to Home|ホームに戻る|关闭|Close|閉じる/i.test(t) ||
          /^(返回主页|Back to Home|ホームに戻る|返回|Back|戻る|关闭|Close|\u2715|×)$/i.test(txt)
        );
      });
      if (closeBtn) {
        closeBtn.click();
        return true;
      }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    });
    if (hadModal) {
      await this.waitFor(
        () => this.eval(() => !document.querySelector('[role="dialog"]')),
        { timeoutMs: 1200 }
      ).catch(() => {});
    }
    await new Promise((r) => setTimeout(r, 80));
  }

  async openAppearanceHub() {
    const isAppearanceHubOpen = async () =>
      await this.eval(() => {
        const byTestId = document.querySelector('[data-testid="appearance-hub-modal"]');
        if (byTestId) {
          const cs = getComputedStyle(byTestId);
          if (cs.display !== 'none' && cs.visibility !== 'hidden') return true;
        }
        const dialogs = Array.from(document.querySelectorAll('[role="dialog"], .af-modal-backdrop'));
        return dialogs.some((d) => {
          const cs = getComputedStyle(d);
          if (cs.display === 'none' || cs.visibility === 'hidden') return false;
          const hasAsideMain = Boolean(d.querySelector('aside') && d.querySelector('main'));
          return hasAsideMain && /壁纸|Wallpaper|壁紙|HUB\s*外观|Appearance|组件|Component/i.test(d.innerText || '');
        });
      });

    // Idempotent return if AppearanceHubModal is already open
    if (await isAppearanceHubOpen()) {
      return true;
    }

    // Multi-strategy opaque-box lookup for M2/M3 Appearance / Theme / Wallpaper entry
    const directClicked = await this.eval(() => {
      const includeRe = /外观|主题管理|主题与壁纸|壁纸|HUB\s*外观|Appearance|Theme\s*(?:Manager|Studio|Settings|Hub|&)|Wallpaper|外観|テーマ管理|壁紙/i;
      const excludeRe = /切换深浅色|深浅色|Toggle\s*(?:Dark|Light|theme)|Dark\s*\/\s*Light|Light\s*\/\s*Dark|ダーク\s*\/\s*ライト|ライト\s*\/\s*ダーク|テーマ切替|语言|Language|言語/i;
      const candidates = [
        document.querySelector('[data-testid="appearance-hub-btn"]'),
        document.querySelector('[data-testid="theme-manager-btn"]'),
        ...Array.from(document.querySelectorAll('header button, aside button, button')).filter((b) => {
          const text = (b.innerText || '') + ' ' + (b.getAttribute('title') || '') + ' ' + (b.getAttribute('aria-label') || '');
          return includeRe.test(text) && !excludeRe.test(text);
        }),
      ].filter(Boolean);
      if (candidates.length === 0) return false;
      candidates[0].click();
      return true;
    });
    if (directClicked) {
      const opened = await this.waitFor(isAppearanceHubOpen, { timeoutMs: 500 }).catch(() => false);
      if (opened) {
        return true;
      }
    }

    // Fallback: check inside GlobalSettingsModal for Appearance / Theme section or button
    await this.openGlobalSettings('general');
    const inSettingsClicked = await this.eval(() => {
      const includeRe = /外观|主题管理|主题与壁纸|壁纸|HUB\s*外观|Appearance|Theme\s*(?:Manager|Studio|Settings|Hub|&)|Wallpaper|外観|テーマ管理|壁紙/i;
      const excludeRe = /切换深浅色|深浅色|Toggle\s*(?:Dark|Light|theme)|Dark\s*\/\s*Light|Light\s*\/\s*Dark|ダーク\s*\/\s*ライト|ライト\s*\/\s*ダーク|テーマ切替|语言|Language|言語/i;
      const modals = Array.from(document.querySelectorAll('.fixed.inset-0, [role="dialog"]'));
      const modal = modals[modals.length - 1];
      if (!modal) return false;
      const btns = Array.from(modal.querySelectorAll('button')).filter((b) => {
        const text = (b.innerText || '') + ' ' + (b.getAttribute('title') || '') + ' ' + (b.getAttribute('aria-label') || '');
        return includeRe.test(text) && !excludeRe.test(text);
      });
      if (btns.length === 0) return false;
      btns[0].click();
      return true;
    });
    if (inSettingsClicked) {
      const opened = await this.waitFor(isAppearanceHubOpen, { timeoutMs: 500 }).catch(() => false);
      if (opened) {
        return true;
      }
    }

    throw new Error('Appearance / Theme / Wallpaper Hub entry point did not open AppearanceHubModal (M2/M3 unimplemented)');
  }

  async close() {
    if (this._closed) return;
    this._closed = true;
    try {
      await Promise.race([
        this._request('POST', '/shutdown'),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } catch {}

    if (this.child && this.child.exitCode === null) {
      await Promise.race([
        new Promise((resolve) => this.child.once('exit', resolve)),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
      if (this.child.exitCode === null) {
        try { this.child.kill('SIGKILL'); } catch {}
      }
    }

    if (this.userDataDir && fs.existsSync(this.userDataDir)) {
      for (let i = 0; i < 5; i++) {
        try {
          fs.rmSync(this.userDataDir, { recursive: true, force: true });
          break;
        } catch {
          await new Promise((r) => setTimeout(r, 120));
        }
      }
    }

    if (this.tmpRoot && fs.existsSync(this.tmpRoot)) {
      try {
        if (fs.readdirSync(this.tmpRoot).length === 0) {
          fs.rmdirSync(this.tmpRoot);
        }
      } catch {}
    }
  }
}

export async function startElectronHarness({ name = 'e2e', timeoutMs = 15000 } = {}) {
  if (!fs.existsSync(ELECTRON_EXE)) {
    throw new Error(`Electron binary not found at ${ELECTRON_EXE}`);
  }
  if (!fs.existsSync(DIST_HTML)) {
    throw new Error(`Built dist/index.html not found at ${DIST_HTML}`);
  }

  const tmpRoot = path.resolve(__dirname, '../.tmp');
  fs.mkdirSync(tmpRoot, { recursive: true });
  const userDataDir = fs.mkdtempSync(path.join(tmpRoot, `${name}-`));

  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;

  const child = spawn(
    ELECTRON_EXE,
    [RUNNER_SCRIPT, `--user-data-dir=${userDataDir}`],
    {
      cwd: SOURCE_DIR,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  let stdoutBuf = '';
  let stderrBuf = '';

  const readyInfo = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      reject(new Error(`Electron harness timed out after ${timeoutMs}ms.\nSTDOUT:\n${stdoutBuf}\nSTDERR:\n${stderrBuf}`));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf-8');
      const lines = stdoutBuf.split(/\r?\n/);
      for (const line of lines) {
        if (line.startsWith('E2E_READY ')) {
          clearTimeout(timer);
          try {
            const payload = JSON.parse(line.slice('E2E_READY '.length));
            resolve(payload);
          } catch (e) {
            reject(new Error(`Invalid E2E_READY payload: ${line}`));
          }
          return;
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf-8');
    });

    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`Electron exited prematurely (code=${code}, signal=${signal}).\nSTDOUT:\n${stdoutBuf}\nSTDERR:\n${stderrBuf}`));
    });
  });

  return new HarnessClient({
    child,
    port: readyInfo.port,
    userDataDir,
    tmpRoot,
  });
}
