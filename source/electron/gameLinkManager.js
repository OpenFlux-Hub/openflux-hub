/**
 * OpenFlux Hub — 多游戏安全联动后端模块（Main Process / CommonJS）
 *
 * 安全红线：
 * - 100% 零内存读取、零内存写入、零 DLL 注入、零 DMA、零进程挂钩
 * - 全部监听与轮询严格限定在 127.0.0.1 本机回环地址
 * - 默认全部关闭，仅在用户显式开启对应游戏开关后才启动监听或轮询
 *
 * 已接入 5 款官方公开接口（支持任意多款同时开启）：
 * 1) CS2                — Valve Game State Integration (GSI) 本地 HTTP POST
 * 2) Dota 2             — Valve Game State Integration (GSI) 本地 HTTP POST
 * 3) 英雄联盟 / 云顶之弈 — Riot 官方 Live Client Data API (127.0.0.1:2999 HTTPS)
 * 4) 战争雷霆            — Gaijin 官方本地遥测 Web 服务 (127.0.0.1:8111 HTTP)
 * 5) 极限竞速 Forza      — 官方内置 UDP Data Out 单向遥测流 (127.0.0.1:17423 UDP)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const dgram = require('dgram');

const LOOPBACK_HOST = '127.0.0.1';
const CS2_GSI_HOST = LOOPBACK_HOST;
const CS2_GSI_PORT = 17421;
const CS2_GSI_FILENAME = 'gamestate_integration_openflux.cfg';

const DOTA2_GSI_PORT = 17422;
const DOTA2_GSI_FILENAME = 'gamestate_integration_openflux.cfg';

const LOL_LIVE_API_URL = 'https://127.0.0.1:2999/liveclientdata/allgamedata';
const WARTHUNDER_DEFAULT_PORT = 8111;
const FORZA_DEFAULT_UDP_PORT = 17423;
const ETS2_DEFAULT_PORT = 25555;

function sanitizePort(val, fallback) {
  const n = Number(val);
  if (Number.isInteger(n) && n >= 1024 && n <= 65535) return n;
  return fallback;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function parseSteamLibraryVdf(vdfText) {
  if (!vdfText || typeof vdfText !== 'string') return [];
  const results = [];
  const seen = new Set();
  const re = /"path"\s+"([^"]+)"/gi;
  let m;
  while ((m = re.exec(vdfText)) !== null) {
    const clean = m[1].replace(/\\\\/g, '\\').trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      results.push(clean);
    }
  }
  return results;
}

function collectSteamRoots(extraSteamRoots = []) {
  const roots = [
    process.env['ProgramFiles(x86)'] ? path.join(process.env['ProgramFiles(x86)'], 'Steam') : null,
    process.env.ProgramFiles ? path.join(process.env.ProgramFiles, 'Steam') : null,
    'C:\\Steam',
    'D:\\Steam',
    'D:\\SteamLibrary',
    'E:\\Steam',
    'E:\\SteamLibrary',
    'F:\\SteamLibrary',
    ...(Array.isArray(extraSteamRoots) ? extraSteamRoots : []),
  ].filter(Boolean);

  const expandedRoots = [];
  const seen = new Set();
  const addRoot = (r) => {
    const norm = path.resolve(r);
    const key = norm.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      expandedRoots.push(norm);
    }
  };

  for (const r of roots) {
    addRoot(r);
    try {
      const vdfPath = path.join(r, 'steamapps', 'libraryfolders.vdf');
      if (fs.existsSync(vdfPath)) {
        const libs = parseSteamLibraryVdf(fs.readFileSync(vdfPath, 'utf8'));
        for (const lib of libs) addRoot(lib);
      }
    } catch {
      // ignore unreadable root
    }
  }
  return expandedRoots;
}

function detectCs2CfgDir(extraSteamRoots = []) {
  const roots = collectSteamRoots(extraSteamRoots);
  for (const root of roots) {
    const cfgDir = path.join(
      root,
      'steamapps',
      'common',
      'Counter-Strike Global Offensive',
      'game',
      'csgo',
      'cfg'
    );
    try {
      if (fs.existsSync(cfgDir) && fs.statSync(cfgDir).isDirectory()) {
        return cfgDir;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function detectDota2CfgDir(extraSteamRoots = []) {
  const roots = collectSteamRoots(extraSteamRoots);
  for (const root of roots) {
    const gsiDir = path.join(
      root,
      'steamapps',
      'common',
      'dota 2 beta',
      'game',
      'dota',
      'cfg',
      'gamestate_integration'
    );
    const cfgDir = path.join(root, 'steamapps', 'common', 'dota 2 beta', 'game', 'dota', 'cfg');
    try {
      if (fs.existsSync(gsiDir) && fs.statSync(gsiDir).isDirectory()) {
        return gsiDir;
      }
      if (fs.existsSync(cfgDir) && fs.statSync(cfgDir).isDirectory()) {
        return cfgDir;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function buildCs2GsiConfigText(port = CS2_GSI_PORT) {
  const safePort = sanitizePort(port, CS2_GSI_PORT);
  return `"OpenFlux Hub CS2 RGB Sync"
{
  "uri" "http://${CS2_GSI_HOST}:${safePort}/gsi/cs2"
  "timeout" "5.0"
  "buffer"  "0.1"
  "throttle" "0.1"
  "heartbeat" "30.0"
  "data"
  {
    "provider"            "1"
    "map"                 "1"
    "round"               "1"
    "player_id"           "1"
    "player_state"        "1"
    "player_weapons"      "1"
    "player_match_stats"  "1"
  }
}
`;
}

function buildDota2GsiConfigText(port = DOTA2_GSI_PORT) {
  const safePort = sanitizePort(port, DOTA2_GSI_PORT);
  return `"OpenFlux Hub Dota 2 RGB Sync"
{
  "uri" "http://${LOOPBACK_HOST}:${safePort}/gsi/dota2"
  "timeout" "5.0"
  "buffer"  "0.1"
  "throttle" "0.1"
  "heartbeat" "30.0"
  "data"
  {
    "provider"  "1"
    "map"       "1"
    "player"    "1"
    "hero"      "1"
    "abilities" "1"
    "items"     "1"
  }
}
`;
}

function installCs2GsiConfig({ cfgDir, port = CS2_GSI_PORT } = {}) {
  const targetDir = cfgDir || detectCs2CfgDir();
  if (!targetDir || !fs.existsSync(targetDir)) {
    return {
      ok: false,
      error: '未自动找到 CS2 配置目录 (game/csgo/cfg)，请确认已通过 Steam 安装 CS2',
    };
  }
  const targetFile = path.join(targetDir, CS2_GSI_FILENAME);
  fs.writeFileSync(targetFile, buildCs2GsiConfigText(port), 'utf8');
  return { ok: true, cfgDir: targetDir, filePath: targetFile };
}

function removeCs2GsiConfig({ cfgDir } = {}) {
  const targetDir = cfgDir || detectCs2CfgDir();
  if (!targetDir) return { ok: true, removed: false };
  const targetFile = path.join(targetDir, CS2_GSI_FILENAME);
  if (fs.existsSync(targetFile)) {
    fs.unlinkSync(targetFile);
    return { ok: true, removed: true, filePath: targetFile };
  }
  return { ok: true, removed: false, filePath: targetFile };
}

function resolveDota2GsiFolder(cfgDir) {
  if (!cfgDir) return null;
  const base = path.basename(cfgDir).toLowerCase();
  if (base === 'gamestate_integration') return cfgDir;
  return path.join(cfgDir, 'gamestate_integration');
}

function installDota2GsiConfig({ cfgDir, port = DOTA2_GSI_PORT } = {}) {
  const baseDir = cfgDir || detectDota2CfgDir();
  if (!baseDir || !fs.existsSync(baseDir)) {
    return {
      ok: false,
      error: '未自动找到 Dota 2 配置目录 (game/dota/cfg)，请确认已通过 Steam 安装 Dota 2',
    };
  }
  const gsiDir = resolveDota2GsiFolder(baseDir);
  if (!fs.existsSync(gsiDir)) {
    fs.mkdirSync(gsiDir, { recursive: true });
  }
  const targetFile = path.join(gsiDir, DOTA2_GSI_FILENAME);
  fs.writeFileSync(targetFile, buildDota2GsiConfigText(port), 'utf8');
  return { ok: true, cfgDir: gsiDir, filePath: targetFile };
}

function removeDota2GsiConfig({ cfgDir } = {}) {
  const baseDir = cfgDir || detectDota2CfgDir();
  if (!baseDir) return { ok: true, removed: false };
  const gsiDir = resolveDota2GsiFolder(baseDir);
  const targetFile = path.join(gsiDir, DOTA2_GSI_FILENAME);
  if (fs.existsSync(targetFile)) {
    fs.unlinkSync(targetFile);
    return { ok: true, removed: true, filePath: targetFile };
  }
  return { ok: true, removed: false, filePath: targetFile };
}

function normalizeCs2GsiPayload(payload = {}, prevKills = 0) {
  const st = payload?.player?.state || {};
  const stats = payload?.player?.match_stats || {};
  const hp = Number.isFinite(Number(st.health)) ? clamp(Number(st.health), 0, 100) : null;
  const flashed = Number.isFinite(Number(st.flashed)) ? clamp(Number(st.flashed) / 255, 0, 1) : 0;
  const burning = Number(st.burning || 0) > 0;
  const kills = Number.isFinite(Number(stats.kills)) ? Number(stats.kills) : prevKills;
  const bombState = payload?.round?.bomb || null;
  const dead = hp !== null && hp <= 0;
  const state = {
    game: 'cs2',
    hp,
    flashed,
    burning,
    dead,
    bombState: bombState === 'planted' || bombState === 'exploded' || bombState === 'defused' ? bombState : null,
    kills,
    killTriggered: kills > prevKills,
  };
  if (state.killTriggered) {
    state.killBornAt = Date.now();
  }
  return state;
}

function normalizeDota2GsiPayload(payload = {}, prevKills = 0) {
  const hero = payload?.hero || {};
  const player = payload?.player || {};
  const map = payload?.map || {};
  const hp = Number.isFinite(Number(hero.health_percent))
    ? clamp(Number(hero.health_percent), 0, 100)
    : null;
  const mana = Number.isFinite(Number(hero.mana_percent))
    ? clamp(Number(hero.mana_percent), 0, 100)
    : null;
  const dead = hero.alive === false || (hp !== null && hp <= 0);
  const respawnTimer = Math.max(0, Number(hero.respawn_seconds) || 0);
  const kills = Number.isFinite(Number(player.kills)) ? Number(player.kills) : prevKills;
  const state = {
    game: 'dota2',
    hp: hp !== null ? Math.round(hp) : null,
    mana: mana !== null ? Math.round(mana) : null,
    dead,
    respawnTimer: Number(respawnTimer.toFixed(1)),
    kills,
    killTriggered: kills > prevKills,
    daytime: map.daytime !== false,
    roshanState: typeof map.roshan_state === 'string' ? map.roshan_state : null,
  };
  if (state.killTriggered) {
    state.killBornAt = Date.now();
  }
  return state;
}

function normalizeLolLivePayload(payload = {}) {
  const active = payload?.activePlayer || {};
  const stats = active?.championStats || {};
  const maxHp = Math.max(1, Number(stats.maxHealth) || 1);
  const hp = clamp(((Number(stats.currentHealth) || 0) / maxHp) * 100, 0, 100);
  const maxMana = Number(stats.resourceMax) || 0;
  const mana = maxMana > 0 ? clamp(((Number(stats.resourceValue) || 0) / maxMana) * 100, 0, 100) : null;

  let dead = hp <= 0.1;
  let respawnTimer = 0;
  const allPlayers = Array.isArray(payload?.allPlayers) ? payload.allPlayers : [];
  const name = active?.riotIdGameName || active?.summonerName || '';
  if (name) {
    const me = allPlayers.find((p) => p?.riotIdGameName === name || p?.summonerName === name);
    if (me) {
      dead = Boolean(me.isDead);
      respawnTimer = Math.max(0, Number(me.respawnTimer) || 0);
    }
  }
  return {
    game: 'lol',
    hp: Math.round(hp),
    mana: mana !== null ? Math.round(mana) : null,
    dead,
    respawnTimer: Number(respawnTimer.toFixed(1)),
  };
}

function normalizeWarThunderPayload(statePayload = {}, indicatorsPayload = {}) {
  if (!statePayload || typeof statePayload !== 'object' || statePayload.valid === false) {
    return null;
  }
  const throttle = Number.isFinite(Number(statePayload['throttle 1, %']))
    ? Number(statePayload['throttle 1, %'])
    : Number.isFinite(Number(indicatorsPayload?.throttle))
      ? Number(indicatorsPayload.throttle) * 100
      : 0;
  const rpm = Number.isFinite(Number(statePayload['RPM 1']))
    ? Number(statePayload['RPM 1'])
    : Number(indicatorsPayload?.rpm) || 0;
  const speedKmh = Math.max(
    0,
    Math.round(Number(statePayload['IAS, km/h'] ?? statePayload['TAS, km/h'] ?? 0) || 0)
  );
  const waterTemp = Number(statePayload['water temp 1, C'] ?? 0) || 0;
  const oilTemp = Number(statePayload['oil temp 1, C'] ?? 0) || 0;
  const overheat = waterTemp > 108 || oilTemp > 118;
  const afterburner = throttle >= 102;
  const rpmRatio = rpm > 0
    ? clamp(rpm / 3500, 0, 1)
    : clamp(throttle / 110, 0, 1);

  return {
    game: 'warthunder',
    throttle: Math.round(clamp(throttle, 0, 110)),
    rpmRatio: Number(rpmRatio.toFixed(3)),
    speedKmh,
    waterTemp: Math.round(waterTemp),
    oilTemp: Math.round(oilTemp),
    overheat,
    afterburner,
    dead: false,
  };
}

/**
 * 解析 Forza Horizon 4/5 与 Forza Motorsport 官方 UDP Data Out 数据包（零内存读取）
 */
function parseForzaUdpPacket(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 232) return null;
  const isRaceOn = buf.readInt32LE(0);
  if (isRaceOn === 0) return null;
  const maxRpm = buf.readFloatLE(8);
  const idleRpm = buf.readFloatLE(12);
  const currentRpm = buf.readFloatLE(16);
  const rpmRatio = maxRpm > 100 ? clamp(currentRpm / maxRpm, 0, 1) : 0;

  let speedMs = 0;
  let accel = 0;
  let brake = 0;
  let gear = 0;

  if (buf.length >= 324) {
    // Forza Horizon 4 / 5 Dash 格式（Sled 232B + 12B 扩展 + Dash 字段）
    speedMs = buf.readFloatLE(256);
    accel = buf.readUInt8(315);
    brake = buf.readUInt8(316);
    gear = buf.readUInt8(319);
  } else if (buf.length >= 311) {
    // Forza Motorsport 7 / 8 Dash 格式
    speedMs = buf.readFloatLE(244);
    accel = buf.readUInt8(303);
    brake = buf.readUInt8(304);
    gear = buf.readUInt8(307);
  }

  return {
    game: 'forza',
    rpmRatio: Number(rpmRatio.toFixed(3)),
    idleRpm: Math.round(Math.max(0, idleRpm)),
    currentRpm: Math.round(Math.max(0, currentRpm)),
    maxRpm: Math.round(Math.max(0, maxRpm)),
    speedKmh: Math.round(Math.max(0, Number.isFinite(speedMs) ? speedMs * 3.6 : 0)),
    accel,
    brake,
    gear,
    redline: rpmRatio >= 0.88,
    dead: false,
  };
}

/**
 * 解析欧卡 2 / 美卡（ETS2 / ATS）开源 scs-sdk-plugin + ets2-telemetry-server 本地 HTTP 遥测数据
 * （默认仅访问 http://127.0.0.1:25555/api/ets2/telemetry，100% 零内存读写）
 */
function normalizeEts2TelemetryPayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const truck = raw.truck;
  if (!truck || typeof truck !== 'object') return null;
  if (raw.game && raw.game.connected === false) return null;
  const maxRpm = Math.max(0, Number(truck.engineRpmMax) || 2500);
  const rpm = Math.max(0, Number(truck.engineRpm) || 0);
  const fuelCap = Math.max(0, Number(truck.fuelCapacity) || 0);
  const fuel = Math.max(0, Number(truck.fuel) || 0);
  const fuelRatio = fuelCap > 0 ? clamp(fuel / fuelCap, 0, 1) : 1;
  return {
    game: 'ets2',
    speedKmh: Math.round(Math.abs(Number(truck.speed) || 0)),
    rpmRatio: Number(clamp(maxRpm > 0 ? rpm / maxRpm : 0, 0, 1).toFixed(3)),
    blinkerLeft: Boolean(truck.blinkerLeftOn),
    blinkerRight: Boolean(truck.blinkerRightOn),
    brake: Boolean(truck.lightsBrakeOn),
    lowFuel: Boolean(truck.fuelWarningOn || (fuelCap > 0 && fuelRatio <= 0.15)),
    fuelRatio: Number(fuelRatio.toFixed(3)),
    cruiseControl: Boolean(truck.cruiseControlOn),
    wearEngine: Number(clamp(Number(truck.wearEngine) || 0, 0, 1).toFixed(3)),
    dead: false,
  };
}

function fetchLolLocalApi() {
  return new Promise((resolve, reject) => {
    const req = https.get(
      LOL_LIVE_API_URL,
      { rejectUnauthorized: false, timeout: 1200 },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          if (data.length < 512 * 1024) data += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

function fetchLocalHttpJson(port, urlPath) {
  const safePort = sanitizePort(port, WARTHUNDER_DEFAULT_PORT);
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: LOOPBACK_HOST, port: safePort, path: urlPath, timeout: 1000 },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          if (data.length < 256 * 1024) data += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

function createLoopbackGsiServer(port, routePrefix, onPayload) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      if (req.method === 'POST' && (req.url || '').startsWith(routePrefix)) {
        const chunks = [];
        let total = 0;
        req.on('data', (c) => {
          total += c.length;
          if (total <= 256 * 1024) chunks.push(c);
        });
        req.on('end', () => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('{"ok":true}');
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
            onPayload(parsed);
          } catch {
            // ignore malformed payload
          }
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });
    srv.on('error', reject);
    srv.listen(port, LOOPBACK_HOST, () => {
      const addr = srv.address();
      resolve({
        server: srv,
        port: typeof addr === 'object' && addr ? addr.port : port,
      });
    });
  });
}

function createGameLinkManager(options = {}) {
  const {
    onGameState = () => {},
    onStatusChange = () => {},
    cs2Port = CS2_GSI_PORT,
    dota2Port = DOTA2_GSI_PORT,
    warthunderPort = WARTHUNDER_DEFAULT_PORT,
    forzaPort = FORZA_DEFAULT_UDP_PORT,
    ets2Port = ETS2_DEFAULT_PORT,
  } = options;

  let cs2Enabled = false;
  let cs2Server = null;
  let cs2Running = false;
  let cs2TargetPort = cs2Port === 0 ? 0 : sanitizePort(cs2Port, CS2_GSI_PORT);
  let cs2BoundPort = cs2TargetPort;
  let cs2LastKills = 0;
  let cs2LastSeenAt = 0;

  let dota2Enabled = false;
  let dota2Server = null;
  let dota2Running = false;
  let dota2TargetPort = dota2Port === 0 ? 0 : sanitizePort(dota2Port, DOTA2_GSI_PORT);
  let dota2BoundPort = dota2TargetPort;
  let dota2LastKills = 0;
  let dota2LastSeenAt = 0;

  let lolEnabled = false;
  let lolTimer = null;
  let lolConnected = false;
  let lolPollMs = 1000;

  let wtEnabled = false;
  let wtTimer = null;
  let wtConnected = false;
  let wtTargetPort = sanitizePort(warthunderPort, WARTHUNDER_DEFAULT_PORT);

  let forzaEnabled = false;
  let forzaSocket = null;
  let forzaRunning = false;
  let forzaTargetPort = forzaPort === 0 ? 0 : sanitizePort(forzaPort, FORZA_DEFAULT_UDP_PORT);
  let forzaBoundPort = forzaTargetPort;
  let forzaLastSeenAt = 0;

  let ets2Enabled = false;
  let ets2Timer = null;
  let ets2Connected = false;
  let ets2TargetPort = sanitizePort(ets2Port, ETS2_DEFAULT_PORT);

  const getCs2InstallInfo = () => {
    const cfgDir = detectCs2CfgDir();
    const installed = Boolean(cfgDir && fs.existsSync(path.join(cfgDir, CS2_GSI_FILENAME)));
    return { cfgDir, installed };
  };

  const getDota2InstallInfo = () => {
    const cfgDir = detectDota2CfgDir();
    const gsiDir = resolveDota2GsiFolder(cfgDir);
    const installed = Boolean(gsiDir && fs.existsSync(path.join(gsiDir, DOTA2_GSI_FILENAME)));
    return { cfgDir: gsiDir || cfgDir, installed };
  };

  const getStatus = () => {
    const now = Date.now();
    const cs2Info = getCs2InstallInfo();
    const dota2Info = getDota2InstallInfo();
    return {
      cs2: {
        enabled: cs2Enabled,
        running: cs2Running,
        port: cs2BoundPort,
        cfgDir: cs2Info.cfgDir,
        installed: cs2Info.installed,
        active: cs2LastSeenAt > 0 && now - cs2LastSeenAt < 8000,
      },
      dota2: {
        enabled: dota2Enabled,
        running: dota2Running,
        port: dota2BoundPort,
        cfgDir: dota2Info.cfgDir,
        installed: dota2Info.installed,
        active: dota2LastSeenAt > 0 && now - dota2LastSeenAt < 8000,
      },
      lol: {
        enabled: lolEnabled,
        connected: lolConnected,
        pollMs: lolPollMs,
      },
      warthunder: {
        enabled: wtEnabled,
        connected: wtConnected,
        port: wtTargetPort,
      },
      forza: {
        enabled: forzaEnabled,
        running: forzaRunning,
        port: forzaBoundPort,
        active: forzaLastSeenAt > 0 && now - forzaLastSeenAt < 4000,
      },
      ets2: {
        enabled: ets2Enabled,
        connected: ets2Connected,
        port: ets2TargetPort,
      },
    };
  };

  const emitStatus = () => {
    try {
      onStatusChange(getStatus());
    } catch {
      // isolate listener error
    }
  };

  const stopCs2Server = async () => {
    if (!cs2Server) {
      cs2Running = false;
      return;
    }
    const srv = cs2Server;
    cs2Server = null;
    cs2Running = false;
    await new Promise((resolve) => srv.close(() => resolve()));
  };

  const startCs2Server = async () => {
    if (cs2Running && cs2Server) return;
    const { server, port } = await createLoopbackGsiServer(cs2TargetPort, '/gsi/cs2', (parsed) => {
      cs2LastSeenAt = Date.now();
      const nextState = normalizeCs2GsiPayload(parsed, cs2LastKills);
      cs2LastKills = nextState.kills;
      onGameState(nextState);
    });
    cs2Server = server;
    cs2Running = true;
    cs2BoundPort = port;
  };

  const stopDota2Server = async () => {
    if (!dota2Server) {
      dota2Running = false;
      return;
    }
    const srv = dota2Server;
    dota2Server = null;
    dota2Running = false;
    await new Promise((resolve) => srv.close(() => resolve()));
  };

  const startDota2Server = async () => {
    if (dota2Running && dota2Server) return;
    const { server, port } = await createLoopbackGsiServer(
      dota2TargetPort,
      '/gsi/dota2',
      (parsed) => {
        dota2LastSeenAt = Date.now();
        const nextState = normalizeDota2GsiPayload(parsed, dota2LastKills);
        dota2LastKills = nextState.kills;
        onGameState(nextState);
      }
    );
    dota2Server = server;
    dota2Running = true;
    dota2BoundPort = port;
  };

  const stopLolPoller = () => {
    if (lolTimer) {
      clearInterval(lolTimer);
      lolTimer = null;
    }
    if (lolConnected) {
      lolConnected = false;
      onGameState(null);
    }
  };

  const startLolPoller = () => {
    stopLolPoller();
    const tick = async () => {
      if (!lolEnabled) return;
      try {
        const raw = await fetchLolLocalApi();
        lolConnected = true;
        onGameState(normalizeLolLivePayload(raw));
      } catch {
        if (lolConnected) {
          lolConnected = false;
          onGameState(null);
        }
      }
      emitStatus();
    };
    tick();
    lolTimer = setInterval(tick, lolPollMs);
  };

  const stopWtPoller = () => {
    if (wtTimer) {
      clearInterval(wtTimer);
      wtTimer = null;
    }
    if (wtConnected) {
      wtConnected = false;
      onGameState(null);
    }
  };

  const startWtPoller = () => {
    stopWtPoller();
    const tick = async () => {
      if (!wtEnabled) return;
      try {
        const stateData = await fetchLocalHttpJson(wtTargetPort, '/state');
        const normalized = normalizeWarThunderPayload(stateData);
        if (normalized) {
          wtConnected = true;
          onGameState(normalized);
        } else if (wtConnected) {
          wtConnected = false;
          onGameState(null);
        }
      } catch {
        if (wtConnected) {
          wtConnected = false;
          onGameState(null);
        }
      }
      emitStatus();
    };
    tick();
    wtTimer = setInterval(tick, 400);
  };

  const stopEts2Poller = () => {
    if (ets2Timer) {
      clearInterval(ets2Timer);
      ets2Timer = null;
    }
    if (ets2Connected) {
      ets2Connected = false;
      onGameState(null);
    }
  };

  const startEts2Poller = () => {
    stopEts2Poller();
    const tick = async () => {
      if (!ets2Enabled) return;
      try {
        const data = await fetchLocalHttpJson(ets2TargetPort, '/api/ets2/telemetry');
        const normalized = normalizeEts2TelemetryPayload(data);
        if (normalized) {
          ets2Connected = true;
          onGameState(normalized);
        } else if (ets2Connected) {
          ets2Connected = false;
          onGameState(null);
        }
      } catch {
        if (ets2Connected) {
          ets2Connected = false;
          onGameState(null);
        }
      }
      emitStatus();
    };
    tick();
    ets2Timer = setInterval(tick, 500);
  };

  const stopForzaSocket = async () => {
    if (!forzaSocket) {
      forzaRunning = false;
      return;
    }
    const sock = forzaSocket;
    forzaSocket = null;
    forzaRunning = false;
    await new Promise((resolve) => {
      try {
        sock.close(() => resolve());
      } catch {
        resolve();
      }
    });
  };

  const startForzaSocket = async () => {
    if (forzaRunning && forzaSocket) return;
    await new Promise((resolve, reject) => {
      const sock = dgram.createSocket('udp4');
      sock.on('error', (err) => {
        if (!forzaRunning) {
          try { sock.close(); } catch { /* ignore */ }
          reject(err);
        }
      });
      sock.on('message', (msg) => {
        const parsed = parseForzaUdpPacket(msg);
        if (!parsed) return;
        forzaLastSeenAt = Date.now();
        onGameState(parsed);
      });
      sock.bind(forzaTargetPort, LOOPBACK_HOST, () => {
        const addr = sock.address();
        forzaSocket = sock;
        forzaRunning = true;
        forzaBoundPort = typeof addr === 'object' && addr ? addr.port : forzaTargetPort;
        resolve();
      });
    });
  };

  const configure = async (patch = {}) => {
    if (patch.cs2Port !== undefined) {
      const nextPort = sanitizePort(patch.cs2Port, CS2_GSI_PORT);
      if (nextPort !== cs2TargetPort) {
        cs2TargetPort = nextPort;
        cs2BoundPort = nextPort;
        if (cs2Running) {
          await stopCs2Server();
          try { await startCs2Server(); } catch { cs2Enabled = false; }
        }
      }
    }
    if (typeof patch.cs2Enabled === 'boolean') {
      cs2Enabled = patch.cs2Enabled;
      if (cs2Enabled) {
        try { await startCs2Server(); } catch { cs2Enabled = false; }
      } else {
        await stopCs2Server();
        onGameState(null);
      }
    }

    if (patch.dota2Port !== undefined) {
      const nextPort = sanitizePort(patch.dota2Port, DOTA2_GSI_PORT);
      if (nextPort !== dota2TargetPort) {
        dota2TargetPort = nextPort;
        dota2BoundPort = nextPort;
        if (dota2Running) {
          await stopDota2Server();
          try { await startDota2Server(); } catch { dota2Enabled = false; }
        }
      }
    }
    if (typeof patch.dota2Enabled === 'boolean') {
      dota2Enabled = patch.dota2Enabled;
      if (dota2Enabled) {
        try { await startDota2Server(); } catch { dota2Enabled = false; }
      } else {
        await stopDota2Server();
        onGameState(null);
      }
    }

    if (patch.lolPollMs !== undefined) {
      const n = Number(patch.lolPollMs);
      if ([500, 1000, 1500].includes(n)) {
        lolPollMs = n;
        if (lolEnabled) startLolPoller();
      }
    }
    if (typeof patch.lolEnabled === 'boolean') {
      lolEnabled = patch.lolEnabled;
      if (lolEnabled) startLolPoller();
      else stopLolPoller();
    }

    if (patch.warthunderPort !== undefined) {
      wtTargetPort = sanitizePort(patch.warthunderPort, WARTHUNDER_DEFAULT_PORT);
      if (wtEnabled) startWtPoller();
    }
    if (typeof patch.warthunderEnabled === 'boolean') {
      wtEnabled = patch.warthunderEnabled;
      if (wtEnabled) startWtPoller();
      else stopWtPoller();
    }

    if (patch.forzaPort !== undefined) {
      const nextPort = sanitizePort(patch.forzaPort, FORZA_DEFAULT_UDP_PORT);
      if (nextPort !== forzaTargetPort) {
        forzaTargetPort = nextPort;
        forzaBoundPort = nextPort;
        if (forzaRunning) {
          await stopForzaSocket();
          try { await startForzaSocket(); } catch { forzaEnabled = false; }
        }
      }
    }
    if (typeof patch.forzaEnabled === 'boolean') {
      forzaEnabled = patch.forzaEnabled;
      if (forzaEnabled) {
        try { await startForzaSocket(); } catch { forzaEnabled = false; }
      } else {
        await stopForzaSocket();
        onGameState(null);
      }
    }

    if (patch.ets2Port !== undefined) {
      ets2TargetPort = sanitizePort(patch.ets2Port, ETS2_DEFAULT_PORT);
      if (ets2Enabled) startEts2Poller();
    }
    if (typeof patch.ets2Enabled === 'boolean') {
      ets2Enabled = patch.ets2Enabled;
      if (ets2Enabled) startEts2Poller();
      else stopEts2Poller();
    }

    emitStatus();
    return getStatus();
  };

  const dispose = async () => {
    lolEnabled = false;
    wtEnabled = false;
    ets2Enabled = false;
    stopLolPoller();
    stopWtPoller();
    stopEts2Poller();
    await stopCs2Server();
    await stopDota2Server();
    await stopForzaSocket();
  };

  return {
    getStatus,
    configure,
    installCs2: (customDir) => {
      const res = installCs2GsiConfig({ cfgDir: customDir, port: cs2BoundPort || cs2TargetPort });
      emitStatus();
      return { ...res, status: getStatus() };
    },
    removeCs2: (customDir) => {
      const res = removeCs2GsiConfig({ cfgDir: customDir });
      emitStatus();
      return { ...res, status: getStatus() };
    },
    installDota2: (customDir) => {
      const res = installDota2GsiConfig({
        cfgDir: customDir,
        port: dota2BoundPort || dota2TargetPort,
      });
      emitStatus();
      return { ...res, status: getStatus() };
    },
    removeDota2: (customDir) => {
      const res = removeDota2GsiConfig({ cfgDir: customDir });
      emitStatus();
      return { ...res, status: getStatus() };
    },
    dispose,
  };
}

module.exports = {
  LOOPBACK_HOST,
  CS2_GSI_HOST,
  CS2_GSI_PORT,
  CS2_GSI_FILENAME,
  DOTA2_GSI_PORT,
  DOTA2_GSI_FILENAME,
  LOL_LIVE_API_URL,
  WARTHUNDER_DEFAULT_PORT,
  FORZA_DEFAULT_UDP_PORT,
  ETS2_DEFAULT_PORT,
  parseSteamLibraryVdf,
  detectCs2CfgDir,
  detectDota2CfgDir,
  buildCs2GsiConfigText,
  buildDota2GsiConfigText,
  installCs2GsiConfig,
  removeCs2GsiConfig,
  installDota2GsiConfig,
  removeDota2GsiConfig,
  normalizeCs2GsiPayload,
  normalizeDota2GsiPayload,
  normalizeLolLivePayload,
  normalizeWarThunderPayload,
  parseForzaUdpPacket,
  normalizeEts2TelemetryPayload,
  createGameLinkManager,
};
