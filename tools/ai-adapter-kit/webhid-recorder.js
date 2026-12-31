/**
 * OpenFlux Hub WebHID Console Recorder (Zero-Dependency Single-File Script)
 *
 * 用法：打开任意厂商网页驱动 -> 按 F12 打开 Console -> 粘贴整段回车即可在右下角挂载录制胶囊条。
 * 特性：
 * - 无侵入透明拦截 sendReport / sendFeatureReport 与 inputreport，不破坏原厂网页驱动任何正常操作。
 * - 支持 5 个一键切换动作步骤、实时报文计数、暂停/继续、导出 02_action_trace.json 与关闭恢复。
 * - 零 Emoji、零原生 alert/confirm、使用 Shadow DOM 样式隔离。
 */
(function initOpenFluxWebHidRecorder() {
  'use strict';

  const GLOBAL_KEY = '__OPENFLUX_HID_RECORDER__';

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (window[GLOBAL_KEY] && typeof window[GLOBAL_KEY].focus === 'function') {
    window[GLOBAL_KEY].focus();
    return;
  }

  if (typeof HIDDevice === 'undefined' || !HIDDevice.prototype) {
    console.warn('[OpenFlux Hub Recorder] 当前页面不支持 WebHID (HIDDevice 未定义)');
    return;
  }

  const STEPS = [
    { id: 'init', label: '1.初始化' },
    { id: 'polling', label: '2.回报率' },
    { id: 'travel', label: '3.触发行程' },
    { id: 'lighting', label: '4.灯光' },
    { id: 'profile', label: '5.切槽' },
  ];

  const startPerf = performance.now();
  const state = {
    activeStepId: STEPS[0].id,
    paused: false,
    frames: [],
    stepCounts: { init: 0, polling: 0, travel: 0, lighting: 0, profile: 0 },
    dirCounts: { OUT: 0, FEAT: 0, IN: 0 },
    devicesSeen: new Map(),
    seq: 0,
    destroyed: false,
  };

  const hookedDevices = new Set();
  const deviceListeners = new Map();

  // Preserve original WebHID prototype methods for clean restore
  const originals = {
    sendReport: HIDDevice.prototype.sendReport,
    sendFeatureReport: HIDDevice.prototype.sendFeatureReport,
    open: HIDDevice.prototype.open,
    requestDevice: typeof HID !== 'undefined' && HID.prototype ? HID.prototype.requestDevice : null,
    getDevices: typeof HID !== 'undefined' && HID.prototype ? HID.prototype.getDevices : null,
  };

  function toHex4(n) {
    return '0x' + (Number(n) >>> 0).toString(16).toUpperCase().padStart(4, '0');
  }

  function toHex2(n) {
    return '0x' + (Number(n) >>> 0).toString(16).toUpperCase().padStart(2, '0');
  }

  function extractUint8Array(data) {
    if (!data) return new Uint8Array(0);
    if (data instanceof Uint8Array) {
      return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }
    if (ArrayBuffer.isView(data)) {
      return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    }
    if (data instanceof ArrayBuffer) {
      return new Uint8Array(data);
    }
    return new Uint8Array(0);
  }

  function bytesToHexArray(u8) {
    const out = new Array(u8.length);
    for (let i = 0; i < u8.length; i += 1) {
      out[i] = u8[i].toString(16).toUpperCase().padStart(2, '0');
    }
    return out;
  }

  function registerDeviceMeta(dev) {
    if (!dev || typeof dev.vendorId !== 'number') return null;
    const key = dev.vendorId + ':' + dev.productId + ':' + (dev.productName || '');
    if (!state.devicesSeen.has(key)) {
      state.devicesSeen.set(key, {
        vendorId: dev.vendorId,
        vendorIdHex: toHex4(dev.vendorId),
        productId: dev.productId,
        productIdHex: toHex4(dev.productId),
        productName: String(dev.productName || 'Unknown HID Device'),
      });
    }
    return state.devicesSeen.get(key);
  }

  function getActiveStep() {
    for (let i = 0; i < STEPS.length; i += 1) {
      if (STEPS[i].id === state.activeStepId) return STEPS[i];
    }
    return STEPS[0];
  }

  function recordPacket(dir, dev, reportId, bufferSource) {
    if (state.paused || state.destroyed) return;
    try {
      const u8 = extractUint8Array(bufferSource);
      const bytesHex = bytesToHexArray(u8);
      const step = getActiveStep();
      const devMeta = registerDeviceMeta(dev);
      const rid = Number(reportId) || 0;

      state.seq += 1;
      state.stepCounts[step.id] = (state.stepCounts[step.id] || 0) + 1;
      state.dirCounts[dir] = (state.dirCounts[dir] || 0) + 1;

      state.frames.push({
        seq: state.seq,
        tMs: Number((performance.now() - startPerf).toFixed(2)),
        ts: new Date().toISOString(),
        stepId: step.id,
        stepLabel: step.label,
        dir: dir,
        device: devMeta,
        reportId: rid,
        reportIdHex: toHex2(rid),
        length: u8.length,
        bytesHex: bytesHex,
        hex: bytesHex.join(' '),
      });

      scheduleRender();
    } catch (_err) {
      // Never disturb host page driver execution
    }
  }

  function attachInputListener(dev) {
    if (!dev || hookedDevices.has(dev) || typeof dev.addEventListener !== 'function') return;
    hookedDevices.add(dev);
    registerDeviceMeta(dev);
    const handler = function onInputReport(event) {
      if (!event) return;
      recordPacket('IN', event.device || dev, event.reportId, event.data);
    };
    deviceListeners.set(dev, handler);
    try {
      dev.addEventListener('inputreport', handler, { passive: true });
    } catch (_err) {
      dev.addEventListener('inputreport', handler);
    }
  }

  // Patch HIDDevice.prototype methods transparently
  HIDDevice.prototype.sendReport = function patchedSendReport(reportId, data) {
    attachInputListener(this);
    recordPacket('OUT', this, reportId, data);
    return originals.sendReport.apply(this, arguments);
  };

  HIDDevice.prototype.sendFeatureReport = function patchedSendFeatureReport(reportId, data) {
    attachInputListener(this);
    recordPacket('FEAT', this, reportId, data);
    return originals.sendFeatureReport.apply(this, arguments);
  };

  HIDDevice.prototype.open = function patchedOpen() {
    attachInputListener(this);
    return originals.open.apply(this, arguments);
  };

  if (originals.requestDevice && typeof HID !== 'undefined' && HID.prototype) {
    HID.prototype.requestDevice = function patchedRequestDevice() {
      const promise = originals.requestDevice.apply(this, arguments);
      return Promise.resolve(promise).then((devices) => {
        if (Array.isArray(devices)) devices.forEach(attachInputListener);
        return devices;
      });
    };
  }

  if (originals.getDevices && typeof HID !== 'undefined' && HID.prototype) {
    HID.prototype.getDevices = function patchedGetDevices() {
      const promise = originals.getDevices.apply(this, arguments);
      return Promise.resolve(promise).then((devices) => {
        if (Array.isArray(devices)) devices.forEach(attachInputListener);
        return devices;
      });
    };
  }

  // Hook already-authorized devices immediately
  if (navigator.hid && typeof navigator.hid.getDevices === 'function') {
    const getDevs = originals.getDevices || navigator.hid.getDevices;
    Promise.resolve(getDevs.call(navigator.hid)).then((devices) => {
      if (Array.isArray(devices)) devices.forEach(attachInputListener);
    }).catch(() => {});
  }

  // Build isolated Liquid-Glass floating capsule UI in Shadow DOM
  const hostEl = document.createElement('div');
  hostEl.id = 'openflux-hid-recorder-host';
  hostEl.style.cssText =
    'position:fixed;right:18px;bottom:18px;z-index:2147483647;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;user-select:none;';
  const shadow = hostEl.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = `
    :host {
      all: initial;
      font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Segoe UI", system-ui, sans-serif;
    }
    .wrap {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
    }
    .toast {
      opacity: 0;
      transform: translateY(4px);
      pointer-events: none;
      padding: 5px 12px;
      border-radius: 9999px;
      font-size: 11.5px;
      font-weight: 600;
      color: #f8fafc;
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(14px);
      transition: opacity 0.18s ease, transform 0.18s ease;
    }
    .toast.show {
      opacity: 1;
      transform: translateY(0);
    }
    .capsule {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 9px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.80);
      color: rgba(15, 23, 42, 0.94);
      border: 1px solid rgba(15, 23, 42, 0.12);
      box-shadow: 0 12px 34px -10px rgba(15, 23, 42, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(22px) saturate(170%);
      -webkit-backdrop-filter: blur(22px) saturate(170%);
      max-width: calc(100vw - 24px);
      flex-wrap: nowrap;
    }
    @media (prefers-color-scheme: dark) {
      .capsule {
        background: rgba(20, 24, 36, 0.82);
        color: rgba(248, 250, 252, 0.94);
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 14px 36px -10px rgba(0, 0, 0, 0.60), inset 0 1px 0 rgba(255, 255, 255, 0.10);
      }
      .step-btn {
        background: rgba(255, 255, 255, 0.05);
        color: rgba(203, 213, 225, 0.85);
        border-color: rgba(255, 255, 255, 0.09);
      }
      .step-btn:hover {
        background: rgba(255, 255, 255, 0.11);
      }
      .act-btn {
        background: rgba(255, 255, 255, 0.06);
        color: rgba(248, 250, 252, 0.92);
        border-color: rgba(255, 255, 255, 0.12);
      }
      .counter-pill {
        background: rgba(255, 255, 255, 0.07);
        border-color: rgba(255, 255, 255, 0.10);
      }
      .divider {
        background: rgba(255, 255, 255, 0.12);
      }
    }
    .drag-handle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 2px 4px 2px 2px;
      cursor: grab;
      touch-action: none;
    }
    .drag-handle:active {
      cursor: grabbing;
    }
    .brand-label {
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }
    .rec-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 8px #10b981;
      flex-shrink: 0;
    }
    .rec-dot.paused {
      background: #d97706;
      box-shadow: 0 0 6px #d97706;
    }
    .divider {
      width: 1px;
      height: 18px;
      background: rgba(15, 23, 42, 0.12);
      flex-shrink: 0;
    }
    .steps {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .step-btn {
      appearance: none;
      border: 1px solid rgba(15, 23, 42, 0.09);
      background: rgba(15, 23, 42, 0.04);
      color: rgba(51, 65, 85, 0.88);
      height: 26px;
      padding: 0 8px;
      border-radius: 9999px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
      transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }
    .step-btn:hover {
      background: rgba(15, 23, 42, 0.09);
    }
    .step-btn.active {
      background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
      color: #ffffff;
      border-color: transparent;
      box-shadow: 0 4px 12px -4px rgba(59, 118, 246, 0.55);
    }
    .step-cnt {
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 10px;
      opacity: 0.85;
    }
    .counter-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 26px;
      padding: 0 9px;
      border-radius: 9999px;
      background: rgba(15, 23, 42, 0.05);
      border: 1px solid rgba(15, 23, 42, 0.09);
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
    }
    .counter-pill.pulse {
      border-color: #10b981;
    }
    .dir-mini {
      font-size: 10px;
      font-weight: 600;
      opacity: 0.72;
    }
    .act-btn {
      appearance: none;
      border: 1px solid rgba(15, 23, 42, 0.12);
      background: rgba(255, 255, 255, 0.76);
      color: rgba(15, 23, 42, 0.90);
      height: 26px;
      padding: 0 9px;
      border-radius: 9999px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: transform 0.1s ease, filter 0.15s ease;
    }
    .act-btn:active {
      transform: scale(0.96);
    }
    .act-btn.primary {
      background: linear-gradient(135deg, #059669 0%, #10b981 100%);
      color: #ffffff;
      border-color: transparent;
    }
    .act-btn.danger {
      color: #ef4444;
      border-color: rgba(239, 68, 68, 0.30);
    }
  `;

  const wrapEl = document.createElement('div');
  wrapEl.className = 'wrap';

  const toastEl = document.createElement('div');
  toastEl.className = 'toast';

  const capsuleEl = document.createElement('div');
  capsuleEl.className = 'capsule';
  capsuleEl.innerHTML =
    '<div class="drag-handle" id="dragHandle" title="OpenFlux Hub 录制条 · 拖拽移动">' +
      '<svg viewBox="0 0 100 100" width="18" height="18" fill="none">' +
        '<rect x="14" y="28" width="60" height="18" rx="9" fill="currentColor"/>' +
        '<rect x="26" y="54" width="60" height="18" rx="9" fill="currentColor" fill-opacity="0.42"/>' +
      '</svg>' +
      '<span class="brand-label">OpenFlux Hub</span>' +
      '<span class="rec-dot" id="recDot"></span>' +
    '</div>' +
    '<span class="divider"></span>' +
    '<div class="steps" id="stepsWrap"></div>' +
    '<span class="divider"></span>' +
    '<div class="counter-pill" id="counterPill" title="已捕获报文总数 (OUT / FEAT / IN)">0</div>' +
    '<button type="button" class="act-btn" id="btnPause">暂停</button>' +
    '<button type="button" class="act-btn primary" id="btnExport">导出 02_action_trace.json</button>' +
    '<button type="button" class="act-btn danger" id="btnClose">关闭恢复</button>';

  wrapEl.appendChild(toastEl);
  wrapEl.appendChild(capsuleEl);
  shadow.appendChild(styleEl);
  shadow.appendChild(wrapEl);
  document.documentElement.appendChild(hostEl);

  const stepsWrap = shadow.getElementById('stepsWrap');
  const recDot = shadow.getElementById('recDot');
  const counterPill = shadow.getElementById('counterPill');
  const btnPause = shadow.getElementById('btnPause');
  const btnExport = shadow.getElementById('btnExport');
  const btnClose = shadow.getElementById('btnClose');
  const dragHandle = shadow.getElementById('dragHandle');

  let toastTimer = null;
  function showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 2200);
  }

  let renderQueued = false;
  function scheduleRender() {
    if (renderQueued || state.destroyed) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      renderUi();
    });
  }

  function renderUi() {
    if (state.destroyed) return;

    recDot.classList.toggle('paused', state.paused);
    btnPause.textContent = state.paused ? '继续' : '暂停';

    counterPill.innerHTML =
      '<span>' + state.frames.length + '</span>' +
      '<span class="dir-mini">O:' + state.dirCounts.OUT + ' F:' + state.dirCounts.FEAT + ' I:' + state.dirCounts.IN + '</span>';

    stepsWrap.innerHTML = STEPS.map((step) => {
      const cnt = state.stepCounts[step.id] || 0;
      const active = step.id === state.activeStepId ? ' active' : '';
      return (
        '<button type="button" class="step-btn' + active + '" data-step="' + step.id + '">' +
          '<span>' + step.label + '</span>' +
          (cnt > 0 ? '<span class="step-cnt">' + cnt + '</span>' : '') +
        '</button>'
      );
    }).join('');

    stepsWrap.querySelectorAll('.step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeStepId = btn.getAttribute('data-step') || STEPS[0].id;
        renderUi();
        showToast('已切换步骤：' + getActiveStep().label);
      });
    });
  }

  // Draggable positioning
  let dragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  dragHandle.addEventListener('pointerdown', (e) => {
    dragging = true;
    const rect = hostEl.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    hostEl.style.right = 'auto';
    hostEl.style.bottom = 'auto';
    hostEl.style.left = rect.left + 'px';
    hostEl.style.top = rect.top + 'px';
    try {
      dragHandle.setPointerCapture(e.pointerId);
    } catch (_err) {}
  });

  dragHandle.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = hostEl.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
    const nextLeft = Math.min(maxLeft, Math.max(8, e.clientX - dragOffsetX));
    const nextTop = Math.min(maxTop, Math.max(8, e.clientY - dragOffsetY));
    hostEl.style.left = nextLeft + 'px';
    hostEl.style.top = nextTop + 'px';
  });

  function stopDrag(e) {
    if (!dragging) return;
    dragging = false;
    try {
      dragHandle.releasePointerCapture(e.pointerId);
    } catch (_err) {}
  }

  dragHandle.addEventListener('pointerup', stopDrag);
  dragHandle.addEventListener('pointercancel', stopDrag);

  // Actions
  btnPause.addEventListener('click', () => {
    state.paused = !state.paused;
    renderUi();
    showToast(state.paused ? '已暂停录制' : '已继续录制');
  });

  function exportTrace() {
    const payload = {
      schemaVersion: 1,
      brand: 'OpenFlux Hub',
      tool: 'openflux-webhid-recorder',
      pageOrigin: window.location ? window.location.origin : '',
      recordedAt: new Date().toISOString(),
      totalFrames: state.frames.length,
      dirCounts: Object.assign({}, state.dirCounts),
      stepCounts: Object.assign({}, state.stepCounts),
      devicesSeen: Array.from(state.devicesSeen.values()),
      frames: state.frames,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '02_action_trace.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出 02_action_trace.json (' + state.frames.length + ' 条)');
    return payload;
  }

  function destroyAndRestore() {
    if (state.destroyed) return;
    state.destroyed = true;

    // Restore original WebHID prototypes
    HIDDevice.prototype.sendReport = originals.sendReport;
    HIDDevice.prototype.sendFeatureReport = originals.sendFeatureReport;
    HIDDevice.prototype.open = originals.open;
    if (originals.requestDevice && typeof HID !== 'undefined' && HID.prototype) {
      HID.prototype.requestDevice = originals.requestDevice;
    }
    if (originals.getDevices && typeof HID !== 'undefined' && HID.prototype) {
      HID.prototype.getDevices = originals.getDevices;
    }

    // Remove inputreport listeners
    deviceListeners.forEach((handler, dev) => {
      try {
        dev.removeEventListener('inputreport', handler);
      } catch (_err) {}
    });
    deviceListeners.clear();
    hookedDevices.clear();

    hostEl.remove();
    delete window[GLOBAL_KEY];
  }

  btnExport.addEventListener('click', exportTrace);
  btnClose.addEventListener('click', destroyAndRestore);

  window[GLOBAL_KEY] = {
    version: '1.0.0',
    getFrames: () => state.frames.slice(),
    exportTrace,
    destroy: destroyAndRestore,
    focus: () => showToast('OpenFlux Hub 录制条已在运行中'),
  };

  renderUi();
  showToast('OpenFlux Hub 录制条已就绪，请按步骤操作网页驱动');
})();
