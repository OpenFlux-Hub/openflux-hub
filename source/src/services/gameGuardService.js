export const GAME_GUARD_STORAGE_KEY = 'openflux_game_guard_config_v1';

export const DEFAULT_GAME_GUARD_PROCESSES = Object.freeze([
  'valorant-win64-shipping.exe',
  'league of legends.exe',
  'cs2.exe',
  'r5apex.exe',
  'r5apex_dx12.exe',
  'tslgame.exe',
  'fortniteclient-win64-shipping.exe',
  'narakabladepoint.exe',
  'rainbowsix.exe',
  'rainbowsix_be.exe',
  'escapefromtarkov.exe',
  'overwatch.exe',
  'cod.exe',
  'crossfire.exe',
  'dnf.exe',
  'deltaforceclient-win64-shipping.exe',
  'faceitservice.exe',
  'easyanticheat.exe',
  'easyanticheat_eos.exe',
  'beservice.exe',
  'beservice_x64.exe',
]);

export const IGNORED_LAUNCHER_PROCESSES = new Set([
  'steam.exe',
  'steamwebhelper.exe',
  'wegame.exe',
  'tgp_daemon.exe',
  'chrome.exe',
  'msedge.exe',
  'firefox.exe',
  'explorer.exe',
  'epicgameslauncher.exe',
  'openflux-hub.exe',
  'openflux.exe',
]);

export const DEFAULT_GAME_GUARD_CONFIG = Object.freeze({
  enabled: true,
  pauseScreenCapture: true,
  lowOverheadMode: true,
  processList: [...DEFAULT_GAME_GUARD_PROCESSES],
  exemptProcesses: [],
  recentTriggers: [],
});

const MAX_RECENT_TRIGGERS = 8;

export function normalizeGuardExe(raw) {
  if (typeof raw !== 'string') return '';
  let clean = raw.trim().replace(/\//g, '\\');
  if (!clean) return '';
  const idx = clean.lastIndexOf('\\');
  if (idx >= 0) clean = clean.slice(idx + 1);
  clean = clean.trim().toLowerCase();
  if (!clean) return '';
  if (!clean.endsWith('.exe')) clean = `${clean}.exe`;
  return clean;
}

function dedupeExeList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const exe = normalizeGuardExe(String(item || ''));
    if (!exe || seen.has(exe)) continue;
    seen.add(exe);
    out.push(exe);
  }
  return out;
}

export function normalizeGameGuardConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const processList = Array.isArray(src.processList)
    ? dedupeExeList(src.processList)
    : [...DEFAULT_GAME_GUARD_PROCESSES];
  const exemptProcesses = Array.isArray(src.exemptProcesses)
    ? dedupeExeList(src.exemptProcesses)
    : [];
  const recentTriggers = [];
  const seenRecent = new Set();
  if (Array.isArray(src.recentTriggers)) {
    for (const item of src.recentTriggers) {
      if (!item || typeof item !== 'object') continue;
      const exe = normalizeGuardExe(String(item.exe || item.exeName || ''));
      if (!exe || seenRecent.has(exe)) continue;
      seenRecent.add(exe);
      recentTriggers.push({
        exe,
        label: String(item.label || exe.replace(/\.exe$/i, '')).trim().slice(0, 48) || exe,
        lastSeenAt: Number(item.lastSeenAt) || Date.now(),
      });
      if (recentTriggers.length >= MAX_RECENT_TRIGGERS) break;
    }
  }
  return {
    enabled: src.enabled !== false,
    pauseScreenCapture: src.pauseScreenCapture !== false,
    lowOverheadMode: src.lowOverheadMode !== false,
    processList,
    exemptProcesses,
    recentTriggers,
  };
}

export function evaluateGameGuardEvent(fgEvent, config) {
  const cfg = normalizeGameGuardConfig(config);
  const exe = normalizeGuardExe(
    fgEvent?.exeName || fgEvent?.exe || fgEvent?.exePath || fgEvent?.path || ''
  );
  if (!cfg.enabled || !exe) {
    return {
      active: false,
      matchedExe: '',
      matchedLabel: '',
      pauseScreenCapture: false,
      lowOverhead: false,
      ignoredLauncher: false,
      exempt: false,
    };
  }
  if (IGNORED_LAUNCHER_PROCESSES.has(exe)) {
    return {
      active: false,
      matchedExe: '',
      matchedLabel: '',
      pauseScreenCapture: false,
      lowOverhead: false,
      ignoredLauncher: true,
      exempt: false,
    };
  }
  if (!cfg.processList.includes(exe)) {
    return {
      active: false,
      matchedExe: '',
      matchedLabel: '',
      pauseScreenCapture: false,
      lowOverhead: false,
      ignoredLauncher: false,
      exempt: false,
    };
  }
  const label = String(fgEvent?.appName || fgEvent?.title || exe.replace(/\.exe$/i, '')).trim().slice(0, 48) || exe;
  if (cfg.exemptProcesses.includes(exe)) {
    return {
      active: false,
      matchedExe: exe,
      matchedLabel: label,
      pauseScreenCapture: false,
      lowOverhead: false,
      ignoredLauncher: false,
      exempt: true,
    };
  }
  return {
    active: true,
    matchedExe: exe,
    matchedLabel: label,
    pauseScreenCapture: Boolean(cfg.pauseScreenCapture),
    lowOverhead: Boolean(cfg.lowOverheadMode),
    ignoredLauncher: false,
    exempt: false,
  };
}

function readPersistedGuardConfig() {
  try {
    if (typeof localStorage === 'undefined') return normalizeGameGuardConfig(null);
    const raw = localStorage.getItem(GAME_GUARD_STORAGE_KEY);
    if (!raw) return normalizeGameGuardConfig(null);
    return normalizeGameGuardConfig(JSON.parse(raw));
  } catch {
    return normalizeGameGuardConfig(null);
  }
}

function writePersistedGuardConfig(cfg) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GAME_GUARD_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

export class GameGuardService {
  constructor() {
    this._config = readPersistedGuardConfig();
    this._runtime = {
      active: false,
      matchedExe: '',
      matchedLabel: '',
      pauseScreenCapture: false,
      lowOverhead: false,
      ignoredLauncher: false,
      exempt: false,
    };
    this._listeners = new Set();
  }

  getConfig() {
    return {
      ...this._config,
      processList: [...this._config.processList],
      exemptProcesses: [...this._config.exemptProcesses],
      recentTriggers: this._config.recentTriggers.map((it) => ({ ...it })),
    };
  }

  getState() {
    return {
      config: this.getConfig(),
      runtime: { ...this._runtime },
    };
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  _emit() {
    const snap = this.getState();
    for (const fn of [...this._listeners]) {
      try {
        fn(snap);
      } catch {
        // isolate listener errors
      }
    }
  }

  updateConfig(patch = {}) {
    this._config = normalizeGameGuardConfig({ ...this._config, ...(patch || {}) });
    if (!this._config.enabled) {
      this._runtime = {
        active: false,
        matchedExe: '',
        matchedLabel: '',
        pauseScreenCapture: false,
        lowOverhead: false,
        ignoredLauncher: false,
        exempt: false,
      };
    } else if (this._runtime.active) {
      this._runtime = {
        ...this._runtime,
        pauseScreenCapture: Boolean(this._config.pauseScreenCapture),
        lowOverhead: Boolean(this._config.lowOverheadMode),
      };
    }
    writePersistedGuardConfig(this._config);
    this._emit();
    return this.getConfig();
  }

  addProcess(rawExe) {
    const exe = normalizeGuardExe(rawExe);
    if (!exe || IGNORED_LAUNCHER_PROCESSES.has(exe)) return false;
    if (this._config.processList.includes(exe)) return false;
    this.updateConfig({ processList: [...this._config.processList, exe] });
    return true;
  }

  removeProcess(rawExe) {
    const exe = normalizeGuardExe(rawExe);
    if (!exe) return false;
    const nextList = this._config.processList.filter((item) => item !== exe);
    if (nextList.length === this._config.processList.length) return false;
    const nextExempt = this._config.exemptProcesses.filter((item) => item !== exe);
    this.updateConfig({ processList: nextList, exemptProcesses: nextExempt });
    return true;
  }

  resetDefaultProcesses() {
    this.updateConfig({ processList: [...DEFAULT_GAME_GUARD_PROCESSES] });
    return this.getConfig();
  }

  setProcessExempt(rawExe, exempt) {
    const exe = normalizeGuardExe(rawExe);
    if (!exe) return false;
    const cur = new Set(this._config.exemptProcesses);
    if (exempt) cur.add(exe);
    else cur.delete(exe);
    this.updateConfig({ exemptProcesses: Array.from(cur) });
    if (this._runtime.matchedExe === exe) {
      this._runtime = {
        ...this._runtime,
        active: !exempt && this._config.enabled && this._config.processList.includes(exe),
        exempt: Boolean(exempt),
        pauseScreenCapture: !exempt && Boolean(this._config.pauseScreenCapture),
        lowOverhead: !exempt && Boolean(this._config.lowOverheadMode),
      };
      this._emit();
    }
    return true;
  }

  handleForegroundEvent(fgEvent) {
    const evalRes = evaluateGameGuardEvent(fgEvent, this._config);
    const prevSig = `${this._runtime.active}|${this._runtime.matchedExe}|${this._runtime.pauseScreenCapture}|${this._runtime.lowOverhead}|${this._runtime.exempt}`;
    const nextSig = `${evalRes.active}|${evalRes.matchedExe}|${evalRes.pauseScreenCapture}|${evalRes.lowOverhead}|${evalRes.exempt}`;
    this._runtime = evalRes;

    let recentChanged = false;
    if (evalRes.active && evalRes.matchedExe) {
      const filtered = this._config.recentTriggers.filter((it) => it.exe !== evalRes.matchedExe);
      const nextRecent = [
        { exe: evalRes.matchedExe, label: evalRes.matchedLabel, lastSeenAt: Date.now() },
        ...filtered,
      ].slice(0, MAX_RECENT_TRIGGERS);
      this._config = { ...this._config, recentTriggers: nextRecent };
      writePersistedGuardConfig(this._config);
      recentChanged = true;
    }

    if (prevSig !== nextSig || recentChanged) {
      this._emit();
    }
    return { ...evalRes };
  }
}

export const gameGuardService = new GameGuardService();
export default gameGuardService;
