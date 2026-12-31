'use strict';

const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Synchronously fetch initial harness state before ES modules run
const initState = ipcRenderer.sendSync('e2e-get-init-state') || {
  hidScenario: { devices: [] },
  electronState: {},
};

// Track renderer page errors & unhandled rejections cleanly
webFrame.executeJavaScript(
  `(() => {
    window.__e2ePageErrors = [];
    window.addEventListener('error', (ev) => {
      const msg = ev?.error?.stack || ev?.message || String(ev);
      window.__e2ePageErrors.push(msg);
      window.postMessage({ __e2eBridge: 'pageError', message: msg }, '*');
    });
    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev?.reason;
      const msg = reason?.stack || reason?.message || String(reason);
      window.__e2ePageErrors.push('UnhandledRejection: ' + msg);
      window.postMessage({ __e2eBridge: 'pageError', message: 'UnhandledRejection: ' + msg }, '*');
    });
  })();`,
  true
);

// Relay page errors & HID reports from main world to main process via isolated preload
window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data || typeof event.data !== 'object') return;
  if (event.data.__e2eBridge === 'pageError') {
    ipcRenderer.send('e2e-page-error', event.data.message);
  } else if (event.data.__e2eBridge === 'hidReport') {
    ipcRenderer.send('e2e-hid-report', event.data.report);
  }
});

// Inject WebHID mock onto Navigator.prototype BEFORE <script type="module"> runs
const hidBootstrapScript = `(() => {
  const initialScenario = ${JSON.stringify(initState.hidScenario || { devices: [] })};

  const u16 = (lo, hi) => ((hi & 0xff) << 8) | (lo & 0xff);

  // Standard 64-key AE64 row/col matrix keycodes (Row 0..4, 21 cols)
  const DEFAULT_ROW_KEYCODES = [
    // Row 0: Esc, 1..0, -, =, Backspace
    [0x29, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x2d, 0x2e, 0x2a, 0, 0, 0, 0, 0, 0, 0],
    // Row 1: Tab, Q, W, E, R, T, Y, U, I, O, P, [, ], backslash
    [0x2b, 0x14, 0x1a, 0x08, 0x15, 0x17, 0x1c, 0x18, 0x0c, 0x12, 0x13, 0x2f, 0x30, 0x31, 0, 0, 0, 0, 0, 0, 0],
    // Row 2: Caps, A, S, D, F, G, H, J, K, L, ;, ', Enter
    [0x39, 0x04, 0x16, 0x07, 0x09, 0x0a, 0x0b, 0x0d, 0x0e, 0x0f, 0x33, 0x34, 0x28, 0, 0, 0, 0, 0, 0, 0, 0],
    // Row 3: LShift, Z, X, C, V, B, N, M, ,, ., /, RShift, Up, Del
    [0xe1, 0x1d, 0x1b, 0x06, 0x19, 0x05, 0x11, 0x10, 0x36, 0x37, 0x38, 0xe5, 0x52, 0x4c, 0, 0, 0, 0, 0, 0, 0],
    // Row 4: LCtrl, LWin, LAlt, Space, RAlt, Fn, Left, Down, Right
    [0xe0, 0xe3, 0xe2, 0x2c, 0xe6, 0xb0, 0x50, 0x51, 0x4f, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ];

  // Key layout style widths (quarter-U units: 4 = 1U, 6 = 1.5U, 7 = 1.75U, 8 = 2U, 9 = 2.25U, 25 = 6.25U)
  const DEFAULT_ROW_RATIOS = [
    [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 8],
    [6, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 6],
    [7, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 9],
    [9, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 7, 4, 4],
    [5, 5, 5, 25, 4, 4, 4, 4, 4],
  ];

  const SPARKLINK_COMPAT_VIDS = new Set([
    0x17ef, 0x195d, 0x1ca6, 0x2dc8, 0x3151, 0x3233, 0x32ca, 0x36b5,
    0x371c, 0x38a6, 0x38ee, 0x391d, 0x3973, 0x39a5, 0x3ca2, 0x3ca3,
    0x7968, 0x1a86, 0x3806, 0x31e3,
  ]);

  const PARAM_SAVE_NAMES = {
    0x00: 'All',
    0x01: 'Calibration',
    0x02: 'Performance',
    0x03: 'Lighting',
    0x04: 'Layout',
    0x05: 'HigherKey',
    0x06: 'Macro',
    0x07: 'Axis',
    0x0f: 'HighPollingRateReset',
  };

  const RESTORE_NAMES = {
    0x00: 'All',
    0x01: 'Calibration',
    0x02: 'Performance',
    0x03: 'Lighting',
    0x04: 'Layout',
    0x05: 'HigherKey',
    0x06: 'Macro',
    0x07: 'Axis',
  };

  const state = {
    devices: [],
    sentReports: [],
    listeners: { connect: new Set(), disconnect: new Set() },
  };

  function recordReport(dev, bytes) {
    const cmd = bytes[0];
    const sub = bytes[1];
    const decoded = {
      timestamp: Date.now(),
      vendorId: dev.vendorId,
      productId: dev.productId,
      productName: dev.productName,
      cmd,
      sub,
      rawHead: Array.from(bytes.slice(0, 28)),
    };

    if (cmd === 0x02 && sub === 0x02) {
      decoded.op = 'GFSParamSave';
      decoded.target = PARAM_SAVE_NAMES[bytes[2]] || ('0x' + bytes[2].toString(16));
    } else if (cmd === 0x02 && sub === 0x01) {
      decoded.op = 'GFSRestore';
      decoded.target = RESTORE_NAMES[bytes[2]] || ('0x' + bytes[2].toString(16));
    } else if (cmd === 0x02 && sub === 0x06) {
      decoded.op = bytes[2] === 0 ? 'CalibrationStart' : 'CalibrationEnd';
    } else if (cmd === 0x04 && sub === 0x01) {
      decoded.op = 'GetPerformance';
      decoded.row = bytes[2];
      decoded.col = bytes[3];
    } else if (cmd === 0x04 && sub === 0x02) {
      decoded.op = 'SetPerformance';
      decoded.row = bytes[2];
      decoded.col = bytes[3];
      decoded.mode = bytes[4];
      decoded.normalPress = u16(bytes[5], bytes[6]) / 1000;
      decoded.axis = bytes[19];
      decoded.calibrate = bytes[20];
      decoded.axisV2Id = u16(bytes[21], bytes[22]);
      decoded.axisRangeMax = u16(bytes[23], bytes[24]);
      decoded.axisCoefficient = u16(bytes[25], bytes[26]);
    } else if (cmd === 0x06 && sub === 0x02) {
      decoded.modeByte = bytes[4];
      if (bytes[4] === 6) {
        decoded.op = 'SetHigherKeySOCD';
        decoded.row = bytes[2];
        decoded.col = bytes[3];
        decoded.row2 = bytes[5];
        decoded.col2 = bytes[6];
        decoded.kcs = [u16(bytes[7], bytes[8]), u16(bytes[9], bytes[10])];
        decoded.delay = u16(bytes[11], bytes[12]);
        decoded.socdMode = bytes[13];
      } else {
        decoded.op = 'SetHigherKey';
        decoded.row = bytes[2];
        decoded.col = bytes[3];
      }
    }

    state.sentReports.push(decoded);
    window.postMessage({ __e2eBridge: 'hidReport', report: decoded }, '*');
  }

  class MockHIDDevice {
    constructor(cfg, idx = 0) {
      this.id = cfg.id || ('mock_' + (cfg.vendorId || 0).toString(16) + '_' + (cfg.productId || 0).toString(16) + '_' + idx);
      this.vendorId = cfg.vendorId ?? 0x1ca6;
      this.productId = cfg.productId ?? 0x300d;
      this.productName = cfg.productName !== undefined ? cfg.productName : 'AE64-MAX';
      this.serialNumber = cfg.serialNumber !== undefined ? cfg.serialNumber : '';
      this.opened = !!cfg.opened;
      this.collections = Array.isArray(cfg.collections) && cfg.collections.length > 0
        ? cfg.collections
        : [{ usagePage: cfg.usagePage ?? 0xffb0, usage: cfg.usage ?? 0x01, inputReports: [], outputReports: [], featureReports: [] }];
      this._cfg = cfg;
      this._listeners = { inputreport: new Set() };
      this._perfStore = new Map();
    }

    addEventListener(type, fn) {
      if (!this._listeners[type]) this._listeners[type] = new Set();
      this._listeners[type].add(fn);
    }

    removeEventListener(type, fn) {
      this._listeners[type]?.delete(fn);
    }

    dispatchEvent(ev) {
      const set = this._listeners[ev?.type];
      if (!set) return true;
      for (const fn of [...set]) {
        try {
          if (typeof fn === 'function') fn(ev);
          else if (fn && typeof fn.handleEvent === 'function') fn.handleEvent(ev);
        } catch (err) {
          console.error('[MockHID] listener error:', err);
        }
      }
      return true;
    }

    async open() {
      if (this._cfg.failOpen) {
        const err = new DOMException(this._cfg.failOpenMessage || 'Failed to open the device.', 'NotAllowedError');
        throw err;
      }
      this.opened = true;
    }

    async close() {
      this.opened = false;
    }

    async sendFeatureReport() {
      return undefined;
    }

    async receiveFeatureReport() {
      return new DataView(new Uint8Array(64).buffer);
    }

    async sendReport(reportId, data) {
      if (!this.opened) {
        throw new DOMException('Device is not opened', 'InvalidStateError');
      }
      const bytes = data instanceof Uint8Array
        ? data
        : new Uint8Array(data?.buffer || data || []);
      const req = new Uint8Array(64);
      req.set(bytes.slice(0, 64));

      recordReport(this, req);

      const cmd = req[0];
      const sub = req[1];

      // Allow tests to simulate hanging commands (e.g., CalibrationEnd timeout anti-brick)
      if (this._cfg.hangCalibrationEnd && cmd === 0x02 && sub === 0x06 && req[2] === 1) {
        return;
      }
      if (Array.isArray(this._cfg.hangCommands) && this._cfg.hangCommands.some((h) => h.cmd === cmd && (h.sub === undefined || h.sub === sub))) {
        return;
      }

      const resp = this._buildResponse(req);
      if (!resp) return;

      const delay = typeof this._cfg.replyDelayMs === 'number' ? this._cfg.replyDelayMs : 2;
      setTimeout(() => {
        if (!this.opened && !this._cfg.replyWhenClosed) return;
        const ev = new Event('inputreport');
        ev.device = this;
        ev.reportId = reportId || 0;
        ev.data = new DataView(resp.buffer);
        this.dispatchEvent(ev);
      }, delay);
    }

    _buildResponse(req) {
      const hasVendorCol = this.collections.some(
        (c) => c && (c.usagePage === 0xffb0 || (c.usagePage >= 0xff00 && c.usagePage <= 0xffff))
      );
      if (this._cfg.speakSparklink === false) {
        return null;
      }
      if (this._cfg.speakSparklink !== true) {
        if (!hasVendorCol || this.vendorId === 0xcafe || !SPARKLINK_COMPAT_VIDS.has(this.vendorId)) {
          return null;
        }
      }
      const resp = new Uint8Array(64);
      const cmd = req[0];
      const sub = req[1];
      resp[0] = cmd;
      resp[1] = sub;

      if (cmd === 0x01) {
        if (sub === 0x01) {
          resp[2] = 1; resp[3] = 2; resp[4] = 1; resp[5] = 0;
          return resp;
        }
        if (sub === 0x02) {
          if (this._cfg.noDeviceInfoResponse) return null;
          // DeviceInfo
          resp[2] = 0x01; // Keyboard
          resp[3] = 0x00; // MagneticAxisWired
          const boardId = this._cfg.boardId ?? 0x01020304;
          resp[4] = (boardId >>> 24) & 0xff;
          resp[5] = (boardId >>> 16) & 0xff;
          resp[6] = (boardId >>> 8) & 0xff;
          resp[7] = boardId & 0xff;
          resp[8] = 1; resp[9] = 2; resp[10] = 0; resp[11] = 0; // appVersion 1.2.0.0
          resp[12] = 1; resp[13] = 0; resp[14] = 0; resp[15] = 0; // pcbVersion 1-0-0-0
          resp[16] = 1; // runModeVersion
          const snStr = this._cfg.sn !== undefined ? String(this._cfg.sn) : '123456789123';
          if (snStr === '') {
            // Empty SN: leave bytes 17..28 as 0 only if requested? Wait: [0..0].join('') is '000000000000' which is all zeros!
            // Both '' and '000000000000' fail isValidSparkLinkSN!
            for (let i = 0; i < 12; i++) resp[17 + i] = 0;
          } else {
            for (let i = 0; i < 12; i++) {
              const ch = snStr[i];
              const d = ch !== undefined ? parseInt(ch, 10) : 0;
              resp[17 + i] = Number.isFinite(d) ? d : 0;
            }
          }
          const ts = new TextEncoder().encode('2026-11-01');
          resp.set(ts.slice(0, 12), 29);
          return resp;
        }
        if (sub === 0x03) {
          resp[2] = 0x02; // magnetic
          resp[3] = 0x09; // usb + usb3
          resp[4] = 0x01; // rgbLighting
          resp[5] = 0x00;
          return resp;
        }
      }

      if (cmd === 0x02) {
        if (sub === 0x01 || sub === 0x02 || sub === 0x06) {
          resp[2] = req[2];
          resp[3] = req[2];
          return resp;
        }
        if (sub === 0x03) {
          if (req[2] === 0) {
            resp[3] = 4;
          } else if (req[2] === 1) {
            resp[3] = 0;
          } else if (req[2] === 3) {
            const name = new TextEncoder().encode('Config' + ((req[3] || 0) + 1));
            resp.set(name.slice(0, 32), 4);
          } else {
            resp[3] = req[3] || 0;
          }
          return resp;
        }
        if (sub === 0x04) {
          resp[3] = 0; // WIN
          return resp;
        }
        if (sub === 0x05) {
          if (req[2] === 0) {
            resp[3] = 5;
            resp[4] = 0; resp[5] = 1; resp[6] = 3; resp[7] = 4; resp[8] = 5;
          } else {
            resp[3] = 0; // 8KHz
          }
          return resp;
        }
        if (sub === 0x07) {
          // AxisLibraryQuery: 2 axes (id 1, 2)
          resp[3] = 2;
          resp[4] = 1; resp[5] = 0;
          resp[6] = 2; resp[7] = 0;
          return resp;
        }
        if (sub === 0x08) {
          // EffectAreaQuery: 1 area
          resp[3] = 1;
          resp[4] = 0; resp[5] = 19; resp[6] = 5; resp[7] = 14;
          return resp;
        }
        if (sub === 0x09) {
          resp[3] = 1;
          return resp;
        }
        if (sub === 0x0a || sub === 0x0b) {
          resp[3] = 0;
          return resp;
        }
        if (sub === 0x0c) {
          resp[3] = 10; // 0.01mm RT precision
          return resp;
        }
        if (sub === 0x0d) {
          resp[3] = 0x2c; resp[4] = 0x01; // 300s
          return resp;
        }
        if (sub === 0x0e) {
          resp[3] = 0; resp[4] = 0; resp[5] = 0;
          return resp;
        }
        if (sub === 0x10) {
          resp[3] = 1;
          return resp;
        }
      }

      if (cmd === 0x12) {
        if (sub === 0x01) {
          resp[2] = 0x01; // USB3_0_8K
          resp[3] = 0x01; // driver installed
          resp[4] = this.vendorId & 0xff; resp[5] = (this.vendorId >> 8) & 0xff;
          resp[6] = this.productId & 0xff; resp[7] = (this.productId >> 8) & 0xff;
          resp[12] = 0;
          return resp;
        }
        if (sub === 0x02) {
          resp[2] = 0x01; resp[3] = 0x00;
          return resp;
        }
        if (sub === 0x03) {
          resp[1] = 0x03;
          return resp;
        }
      }

      if (cmd === 0x03) {
        const row = req[2] || 0;
        if (sub === 0x05) {
          // GetKeyLayoutStyle
          resp[2] = row;
          const ratios = DEFAULT_ROW_RATIOS[row] || [];
          for (let col = 0; col < ratios.length && col < 21; col++) {
            const packed = ((row * 4) << 11) | ((col * 4) << 4) | (ratios[col] & 0x0f);
            resp[3 + col * 2] = packed & 0xff;
            resp[4 + col * 2] = (packed >> 8) & 0xff;
          }
          return resp;
        }
        if (sub === 0x01 || sub === 0x06) {
          const rIdx = sub === 0x06 ? (req[3] || 0) : (req[3] || 0);
          resp[2] = req[2];
          resp[3] = rIdx;
          const kcs = DEFAULT_ROW_KEYCODES[rIdx] || [];
          for (let col = 0; col < 21; col++) {
            const kc = kcs[col] || 0;
            resp[4 + col * 2] = kc & 0xff;
            resp[5 + col * 2] = (kc >> 8) & 0xff;
          }
          return resp;
        }
        return resp;
      }

      if (cmd === 0x04) {
        if (sub === 0x01) {
          // GetPerformance
          const key = req[2] + '_' + req[3];
          const stored = this._perfStore.get(key);
          if (stored) {
            resp.set(stored.slice(0, 64));
            resp[0] = 0x04;
            resp[1] = 0x01;
            return resp;
          }
          resp[2] = req[2]; resp[3] = req[3];
          resp[4] = 0x00; // Normal mode
          // normalPress = 400 (0.40mm)
          resp[5] = 400 & 0xff; resp[6] = (400 >> 8) & 0xff;
          // normalRelease = 400
          resp[7] = 400 & 0xff; resp[8] = (400 >> 8) & 0xff;
          // rtFirstTouch = 400
          resp[9] = 400 & 0xff; resp[10] = (400 >> 8) & 0xff;
          // rtPress = 100
          resp[11] = 100 & 0xff; resp[12] = (100 >> 8) & 0xff;
          // rtRelease = 100
          resp[13] = 100 & 0xff; resp[14] = (100 >> 8) & 0xff;
          // pressDeadStroke = 40
          resp[15] = 40; resp[16] = 0;
          // releaseDeadStroke = 50
          resp[17] = 50; resp[18] = 0;
          resp[19] = 1; // axis
          resp[20] = 1; // calibrate
          resp[21] = 16; resp[22] = 0; // axisV2Id
          resp[23] = 3500 & 0xff; resp[24] = (3500 >> 8) & 0xff; // axisRangeMax
          resp[25] = 20000 & 0xff; resp[26] = (20000 >> 8) & 0xff; // axisCoefficient
          return resp;
        }
        if (sub === 0x02) {
          const key = req[2] + '_' + req[3];
          this._perfStore.set(key, new Uint8Array(req));
          resp.set(req);
          return resp;
        }
        if (sub === 0x03) {
          // AxisData: ADC / Route / Calibrate / KeyStatus
          const dataType = req[2];
          resp[2] = dataType;
          resp[3] = req[3];
          for (let col = 0; col < 21; col++) {
            const val = dataType === 0 ? 2700 : (dataType === 2 || dataType === 3 ? 1 : 0);
            resp[4 + col * 2] = val & 0xff;
            resp[5 + col * 2] = (val >> 8) & 0xff;
          }
          return resp;
        }
      }

      if (cmd === 0x05) {
        resp[2] = req[2];
        resp[3] = req[3];
        if (sub === 0x01 || sub === 0x03) {
          resp[4] = 1; // open
          resp[5] = 1; // mode
          resp[6] = 80; // luminance
          resp[7] = 50; // speed
          resp[8] = 0; // dir
          resp[9] = 0; // static color
        }
        return resp;
      }

      if (cmd === 0x06) {
        resp[2] = req[2];
        resp[3] = req[3];
        if (sub === 0x01) {
          resp[4] = 0; // NONE
        } else {
          resp.set(req);
        }
        return resp;
      }

      resp.set(req);
      return resp;
    }
  }

  function applyScenario(scenario) {
    const cfgs = Array.isArray(scenario?.devices) ? scenario.devices : [];
    const oldDevices = state.devices;
    const newDevices = cfgs.map((c, idx) => new MockHIDDevice(c, idx));
    state.devices = newDevices;

    if (scenario?.emitEvents) {
      const oldIds = new Set(oldDevices.map((d) => d.id));
      const newIds = new Set(newDevices.map((d) => d.id));
      for (const od of oldDevices) {
        if (!newIds.has(od.id)) {
          od.opened = false;
          const ev = new Event('disconnect');
          ev.device = od;
          for (const fn of [...state.listeners.disconnect]) {
            try { fn(ev); } catch (e) {}
          }
        }
      }
      for (const nd of newDevices) {
        if (!oldIds.has(nd.id)) {
          const ev = new Event('connect');
          ev.device = nd;
          for (const fn of [...state.listeners.connect]) {
            try { fn(ev); } catch (e) {}
          }
        }
      }
    }
  }

  applyScenario(initialScenario);

  const hidApi = {
    async getDevices() {
      return [...state.devices];
    },
    async requestDevice(opts) {
      const filters = Array.isArray(opts?.filters) ? opts.filters : [];
      const matches = state.devices.filter((d) => {
        if (d.vendorId === 0xcafe) return false;
        if (filters.length === 0) return true;
        return filters.some((f) => {
          if (f.vendorId !== undefined && f.vendorId !== d.vendorId) return false;
          if (f.productId !== undefined && f.productId !== d.productId) return false;
          if (f.usagePage !== undefined && !d.collections.some((c) => c.usagePage === f.usagePage)) return false;
          return true;
        });
      });
      return matches;
    },
    addEventListener(type, fn) {
      if (!state.listeners[type]) state.listeners[type] = new Set();
      state.listeners[type].add(fn);
    },
    removeEventListener(type, fn) {
      state.listeners[type]?.delete(fn);
    },
  };

  Object.defineProperty(Navigator.prototype, 'hid', {
    configurable: true,
    enumerable: true,
    get() {
      return hidApi;
    },
  });

  window.__e2eHid = {
    getDevices: () => state.devices,
    getSentReports: () => [...state.sentReports],
    clearSentReports: () => { state.sentReports.length = 0; },
    applyScenario,
  };

  let cloudManifestOverride = ${JSON.stringify(initState.electronState?.cloudManifestOverride || null)};
  const origFetch = window.fetch.bind(window);
  window.__e2eSetCloudManifest = (obj) => {
    cloudManifestOverride = obj || null;
  };
  window.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
    if (cloudManifestOverride && /manifest\.json/i.test(urlStr)) {
      return new Response(JSON.stringify(cloudManifestOverride), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return origFetch(input, init);
  };
})();`;

webFrame.executeJavaScript(hidBootstrapScript, true);

// Expose complete window.electronAPI matching source/electron/preload.js
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true,
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  quitApp: () => ipcRenderer.send('quit-app'),
  setZoomFactor: (factor) => {
    try {
      webFrame.setZoomFactor(factor);
    } catch (e) {}
  },
  onMaximizeChange: (callback) => {
    const handler = (event, isMax) => callback(isMax);
    ipcRenderer.on('window-maximize-change', handler);
    return () => ipcRenderer.removeListener('window-maximize-change', handler);
  },
  onShowDevice: (callback) => {
    const handler = (event, devId) => callback(devId);
    ipcRenderer.on('tray-show-device', handler);
    return () => ipcRenderer.removeListener('tray-show-device', handler);
  },
  checkUsb3Driver: () => ipcRenderer.invoke('check-usb3-driver'),
  installUsb3Driver: (customPath) => ipcRenderer.invoke('install-usb3-driver', customPath),
  selectDriverFile: () => ipcRenderer.invoke('select-driver-file'),
  openExternalUrl: (url) => ipcRenderer.invoke('open-external-url', url),
  saveAppSettings: (settings) => ipcRenderer.invoke('sync-app-settings', settings),
  syncAppSettings: (settings) => ipcRenderer.invoke('sync-app-settings', settings),
  getAppSettings: () => ipcRenderer.invoke('get-app-settings'),
  updateTrayDevices: (devices) => ipcRenderer.send('update-tray-devices', devices),
  getScannedHidDevices: () => ipcRenderer.invoke('get-scanned-hid-devices'),
  onHidDevicesScanned: (callback) => {
    const handler = (event, list) => callback(list);
    ipcRenderer.on('hid-devices-scanned', handler);
    return () => ipcRenderer.removeListener('hid-devices-scanned', handler);
  },
  selectJsonFile: () => ipcRenderer.invoke('select-json-file'),
  saveDeviceDatabase: (dbData) => ipcRenderer.invoke('save-device-database', dbData),
  saveDeviceDatabaseBundle: (bundlePayload) => ipcRenderer.invoke('save-device-database-bundle', bundlePayload),
  loadDeviceDatabase: () => ipcRenderer.invoke('load-device-database'),
  exportGreenPatch: (dbObj) => ipcRenderer.invoke('export-green-patch', dbObj),
  downloadAndInstallApp: (url) => ipcRenderer.invoke('download-and-install-app', url),
  onDownloadProgress: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('download-progress', handler);
    return () => ipcRenderer.removeListener('download-progress', handler);
  },
  openLogsFolder: () => ipcRenderer.invoke('open-logs-folder'),
  getRecentLogs: (maxLines) => ipcRenderer.invoke('get-recent-logs', maxLines),
  getLogsPath: () => ipcRenderer.invoke('get-logs-path'),
  logError: (payload) => ipcRenderer.invoke('log-error', payload),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getDisclaimerStatus: () => ipcRenderer.invoke('get-disclaimer-status'),
  setDisclaimerAccepted: (payload) => ipcRenderer.invoke('set-disclaimer-accepted', payload),
});
